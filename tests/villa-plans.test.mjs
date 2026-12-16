import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { villaPlans } from '../lib/villa-plans.mjs';

test('villa options use distinct brochure plans and matching dimensions', () => {
  assert.deepEqual(villaPlans.map(({name,plot,area,placeholder}) => ({name,plot,area,placeholder})), [
    {name:'East Villa',plot:'300',area:'4,254',placeholder:false},
    {name:'East Premium Villa',plot:'350',area:'5,000',placeholder:false},
    {name:'West Villa',plot:'300',area:'4,264',placeholder:false},
  ]);
  assert.equal(new Set(villaPlans.map(villa=>villa.image)).size,3);
  for (const villa of villaPlans) {
    assert.ok(villa.image.endsWith('.avif'));
    for (const suffix of ['', '-900', '-1800']) {
      const file=new URL('../public'+villa.image.replace('.avif',suffix+'.avif'),import.meta.url);
      assert.ok(fs.existsSync(file));
      assert.ok(fs.statSync(file).size<250*1024, 'each AVIF stays below 250 KiB');
    }
  }
});
