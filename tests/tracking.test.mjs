import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeTracking, ADS_ID, GTM_ID, CONVERSION} from '../lib/tracking.mjs';
const browser=pathname=>({location:{pathname}});
const commands=w=>w.dataLayer.filter(x=>typeof x.length==='number').map(x=>Array.from(x));
test('same Ads ID and conversion label; original Srivari GTM retained',()=>{
  assert.equal(ADS_ID,'AW-18615233400');
  assert.equal(GTM_ID,'GTM-PKZPFWBT');
  assert.deepEqual(CONVERSION,{send_to:'AW-18615233400/o6mtCPnp1sUdEPjWt6xF',value:1,currency:'INR'});
});
test('initialize once per document and preserve existing dataLayer',()=>{
  const w=browser('/'); const existing={event:'existing'}; w.dataLayer=[existing];
  initializeTracking(w); initializeTracking(w);
  assert.equal(w.dataLayer[0],existing);
  assert.equal(w.dataLayer.filter(x=>x.event==='gtm.js').length,1);
  assert.equal(commands(w).filter(x=>x[0]==='config').length,1);
  assert.equal(commands(w).filter(x=>x[0]==='event').length,0);
});
test('thankyou conversion once and only after config',()=>{
  const w=browser('/thankyou.html'); initializeTracking(w); initializeTracking(w);
  assert.deepEqual(commands(w).map(x=>x[0]),['js','config','event']);
  assert.deepEqual(commands(w)[2],['event','conversion',CONVERSION]);
});
test('normal pages and section URLs do not fire a conversion',()=>{
  for(const p of ['/','/index.html','/privacy-policy.html','/gallery','/location']) {
    const w=browser(p); initializeTracking(w);
    assert.equal(commands(w).filter(x=>x[0]==='event').length,0);
  }
});
