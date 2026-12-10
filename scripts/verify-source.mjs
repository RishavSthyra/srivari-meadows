import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(root,'../Srivarimeadows_web/public_html');
const hashes=JSON.parse(await fs.readFile(path.join(root,'scripts/source-checksums.json'),'utf8'));
const digest=async p=>createHash('sha256').update(await fs.readFile(p)).digest('hex');
let assets=0;
for(const [file,expected] of Object.entries(hashes)) {
  assert.equal(await digest(path.join(source,file)),expected,`Source changed: ${file}`);
  // Browser JS now uses confirmed server-side lead delivery; visuals stay exact.
  if(/^(images|css)\//.test(file)) {
    assert.equal(await digest(path.join(root,'public',file)),expected,`Asset changed: ${file}`);
    assets++;
  }
}
console.log(`All ${Object.keys(hashes).length} source files untouched; ${assets} migrated assets match byte-for-byte.`);
