import test from 'node:test';
import assert from 'node:assert/strict';
import {leadConfig, validateLead, submitLead, consumeReceipt, signReceipt, verifyReceipt} from '../lib/leads-server.mjs';

const env={WEBAPP_URL:'https://script.google.com/a/macros/example.com/s/mock-deployment/exec',LEADS_SHARED_SECRET:'test-only-secret-not-real-1234567890123456'};
const lead={leadId:'12345678-abcd-1234-abcd-123456789012',name:'Test User',email:'test@example.invalid',phone:'9876543210',looking:'East Facing Villa',utm_source:'test'};
const request=(body=lead,headers={})=>new Request('https://example.com/api/leads',{method:'POST',headers:{origin:'https://example.com','content-type':'application/json',...headers},body:JSON.stringify(body)});
const confirm=(cookie)=>new Request('https://example.com/api/leads/confirmation',{method:'POST',headers:{origin:'https://example.com',cookie}});

test('accepts existing env names and both Google deployment URL formats',()=>{
  assert.equal(leadConfig(env).url,env.WEBAPP_URL);
  assert.ok(leadConfig({...env,WEBAPP_URL:'https://script.google.com/macros/s/mock/exec'}));
  for(const url of ['https://evil.example/macros/s/mock/exec','https://script.google.com/macros/s/mock/dev','http://script.google.com/macros/s/mock/exec']) assert.throws(()=>leadConfig({...env,WEBAPP_URL:url}));
  assert.throws(()=>leadConfig({WEBAPP_URL:env.WEBAPP_URL}));
});

test('validates inputs and strips unknown fields and client-supplied secrets',()=>{
  const result=validateLead({...lead,secret:'attacker',extra:'unused'});
  assert.equal(result.secret,undefined);assert.equal(result.extra,undefined);
  assert.equal(result.source,'Enquiry Modal');
  assert.equal(validateLead({...lead,source:'Sticky Bar',email:''}).email,'');
  for(const changes of [{name:''},{phone:'123'},{email:''},{email:'invalid'},{looking:'anything'},{leadId:'bad'},{name:[]},{utm_source:'x'.repeat(1001)}]) assert.throws(()=>validateLead({...lead,...changes}));
});

test('confirmed upstream save issues signed HttpOnly receipt and preserves UTM',async()=>{
  let forwarded;
  const response=await submitLead(request({...lead,secret:'attacker'}),{env,fetcher:async(url,options)=>{
    assert.equal(url,env.WEBAPP_URL);forwarded=JSON.parse(options.body);
    assert.equal(forwarded.secret,env.LEADS_SHARED_SECRET);
    return Response.json({ok:true,leadId:lead.leadId});
  }});
  assert.equal(response.status,200);assert.equal(forwarded.utm_source,'test');
  assert.equal(response.headers.get('cache-control'),'no-store');
  const cookie=response.headers.get('set-cookie');
  assert.match(cookie,/HttpOnly/);assert.match(cookie,/Secure/);
  assert.equal((await response.text()).includes(env.LEADS_SHARED_SECRET),false);
  const consumed=consumeReceipt(confirm(cookie.split(';')[0]),env);
  assert.deepEqual(await consumed.json(),{ok:true,leadId:lead.leadId});
  assert.match(consumed.headers.get('set-cookie'),/Max-Age=0/);
  assert.deepEqual(await consumeReceipt(confirm(''),env).json(),{ok:false});
});

test('failed, rejected, malformed, or mismatched upstream saves never issue receipts',async()=>{
  for(const fetcher of [async()=>{throw Error('timeout');},async()=>new Response('error',{status:500}),async()=>Response.json({ok:false,error:'unauthorized'}),async()=>Response.json({ok:true,leadId:'wrong'}),async()=>new Response('<html>login</html>')]) {
    const response=await submitLead(request(),{env,fetcher});
    assert.equal(response.status,502);assert.equal(response.headers.get('set-cookie'),null);
    assert.equal((await response.json()).ok,false);
  }
});

test('invalid, oversized, cross-origin and unconfigured requests never contact Google',async()=>{
  const fetcher=()=>{throw Error('Unexpected external call');};
  assert.equal((await submitLead(request(lead,{origin:'https://evil.example'}),{env,fetcher})).status,403);
  assert.equal((await submitLead(request({...lead,phone:'123'}),{env,fetcher})).status,400);
  assert.equal((await submitLead(request({...lead,extra:'x'.repeat(17000)}),{env,fetcher})).status,400);
  assert.equal((await submitLead(request(),{env:{},fetcher})).status,503);
});

test('forged, expired and malformed receipts cannot count conversions',()=>{
  const token=signReceipt(lead.leadId,env.LEADS_SHARED_SECRET,1000);
  assert.equal(verifyReceipt(token,env.LEADS_SHARED_SECRET,2000),lead.leadId);
  for(const value of [token+'x','not-a-token',undefined]) assert.equal(verifyReceipt(value,env.LEADS_SHARED_SECRET,2000),null);
  assert.equal(verifyReceipt(token,'wrong-secret',2000),null);
  assert.equal(verifyReceipt(token,env.LEADS_SHARED_SECRET,601000),null);
});
