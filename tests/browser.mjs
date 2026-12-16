import {chromium, expect} from '@playwright/test';
import fs from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {verifyVillaPlans} from './villa-plans-browser.mjs';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(process.env.SRIVARI_SOURCE_DIR || path.join(root,'../Srivarimeadows_web/public_html'));
const output=path.join(root,'test-results');
await fs.mkdir(output,{recursive:true});
const vendors=JSON.parse(await fs.readFile(path.join(root,'scripts/vendor-manifest.json'),'utf8'));
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf'};
const reference=http.createServer(async(req,res)=>{
  try {
    let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(name.includes('..') || name.startsWith('/.')) {res.writeHead(404);return res.end();}
    if(name==='/' || /^\/[a-z-]+\/?$/.test(name)) name='/index.html';
    const base=name.startsWith('/vendor/')?path.join(root,'public'):source;
    const file=path.join(base,name);
    const data=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(data);
  } catch {res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{reference.once('error',reject);reference.listen(3017,'127.0.0.1',resolve);});
const next=spawn(process.execPath,['--import','./tests/mock-google.mjs','node_modules/next/dist/bin/next','start','-p','3016','-H','127.0.0.1'],{
  cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],
  env:{...process.env,GOOGLE_APPS_SCRIPT_URL:'https://script.google.com/macros/s/local-test-only/exec',LEADS_SHARED_SECRET:'browser-test-secret-not-real-1234567890'}
});
let log=''; next.stdout.on('data',d=>log+=d);next.stderr.on('data',d=>log+=d);
const results=[], errors=[], submissions=[];
let browser;
async function context(width=1440,height=900) {
  const ctx=await browser.newContext({viewport:{width,height}});
  ctx.setDefaultTimeout(12000);
  await ctx.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(['127.0.0.1','localhost'].includes(url.hostname)) {
      if(url.pathname==='/api/leads' && route.request().method()==='POST') submissions.push(JSON.parse(route.request().postData()));
      return route.continue();
    }
    // Cached CSS uses /vendor font URLs. On the original site those resolve
    // against the CDN origin, so serve the same font bytes there as locally.
    if(/^\/vendor\/[a-f0-9]{16}\.(woff2?|ttf|bin)$/.test(url.pathname))
      return route.fulfill({path:path.join(root,'public',url.pathname),contentType:types[path.extname(url.pathname)]||'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'}});
    if(url.hostname==='script.google.com' && route.request().method()==='POST') {
      submissions.push(JSON.parse(route.request().postData()));
      return route.fulfill({status:200,body:'{"ok":true}',contentType:'text/plain'});
    }
    const dep=vendors[url.href];
    if(dep) return route.fulfill({path:path.join(root,'public',dep.path),contentType:dep.contentType});
    // Never send Ads conversions or real leads; maps/media are blank in both views.
    return route.fulfill({status:200,body:'',contentType:route.request().resourceType()==='script'?'text/javascript':'text/html'});
  });
  return ctx;
}
async function ads(page, expectedLeadId=null) {
  await page.waitForFunction(()=>window.__srivariAdsStarted);
  if(new URL(page.url()).pathname==='/thankyou.html') await page.evaluate(()=>window.__srivariConfirmation);
  const commands=await page.evaluate(()=>window.dataLayer.filter(x=>typeof x.length==='number').map(x=>Array.from(x)));
  assert.equal(commands.filter(x=>x[0]==='config'&&x[1]==='AW-18615233400').length,1);
  const events=commands.filter(x=>x[0]==='event'&&x[1]==='conversion');
  assert.equal(events.length,expectedLeadId?1:0);
  if(events.length) assert.deepEqual(events[0][2],{send_to:'AW-18615233400/o6mtCPnp1sUdEPjWt6xF',value:1,currency:'INR',transaction_id:expectedLeadId});
  await expect(page.locator('script[src*="gtag/js?id=AW-18615233400"]')).toHaveCount(1);
  await expect(page.locator('script[src*="googletagmanager.com/gtm.js"], iframe[src*="googletagmanager.com/ns.html"]')).toHaveCount(0);
  assert.equal(commands.filter(x=>x[0]==='config').length,1);
}
async function ready(page,url) {
  const res=await page.goto(url,{waitUntil:'load'});assert.equal(res.status(),200,url);
  if(new URL(url).port==='3016') {
    await page.waitForFunction(()=>window.__srivariReady);
    await ads(page);
  } else {
    await page.evaluate(()=>document.fonts.ready);
    if(new URL(url).pathname==='/') await page.waitForFunction(()=>document.querySelector('.gal-swiper')?.swiper);
  }
}
async function normalise(page) {
  await page.bringToFront();
  await page.addStyleTag({content:'html{scroll-behavior:auto!important}*,*::before,*::after{animation-duration:0.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;caret-color:transparent!important}'});
  await page.evaluate(async()=>{
    // This section was intentionally redesigned; compare the unchanged site.
    document.querySelector('#floor-plans')?.remove();
    await document.fonts.ready;
    document.querySelectorAll('.swiper').forEach(el=>{
      el.swiper?.autoplay?.stop();
      el.swiper?.slideToLoop(0,0,false);
    });
    await new Promise(r=>setTimeout(r,150));
    for(let y=0;y<document.documentElement.scrollHeight;y+=innerHeight/2) {
      window.scrollTo({top:y,behavior:'instant'});
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    }
    window.scrollTo({top:0,behavior:'instant'});
    await new Promise(r=>setTimeout(r,100));
    await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
  });
  await page.addStyleTag({content:'html{scroll-behavior:auto!important}*,*::before,*::after{animation-duration:0.001s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;caret-color:transparent!important}'});
  await page.waitForTimeout(100);
}
async function snapshot(page) {
  return page.evaluate(()=>{
    const copy=document.body.cloneNode(true);copy.querySelectorAll('script,noscript,style').forEach(n=>n.remove());
    return {title:document.title,text:copy.textContent.replace(/\s+/g,' ').trim(),width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
      images:[...document.images].map(i=>({src:new URL(i.src).pathname,loaded:i.complete&&i.naturalWidth>0})).sort((a,b)=>a.src.localeCompare(b.src))};
  });
}
try {
  let live=false;
  for(let i=0;i<100;i++) {
    if(next.exitCode!==null) throw new Error(log);
    try {if((await fetch('http://127.0.0.1:3016')).ok) {live=true;break;}} catch {}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(live,'Next server ready');
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  for(const [width,height] of [[320,568],[360,640],[390,844],[430,932],[768,1024],[844,390],[1024,768],[1280,800],[1440,900],[1920,1080],[2560,1440]]) {
    const ctx=await context(width,height), page=await ctx.newPage();
    page.on('pageerror', e=>errors.push(e.message));
    await ready(page,'http://127.0.0.1:3016/floor-plans');
    await verifyVillaPlans(page,width,output);
    await ctx.close();
  }
  const hasReference=existsSync(path.join(source,'index.html'));
  if(!hasReference) console.log('Original source folder unavailable: migration pixel comparison skipped. Current UI and all interaction tests still run.');
  if(hasReference) for(const width of [390,768,1440]) {
    const ctx=await context(width);const original=await ctx.newPage(), migrated=await ctx.newPage();
    migrated.on('pageerror',e=>errors.push(e.message));
    for(const route of ['/','/privacy-policy.html','/thankyou.html']) {
      await Promise.all([ready(original,'http://127.0.0.1:3017'+route),ready(migrated,'http://127.0.0.1:3016'+route)]);
      await normalise(original);
      await normalise(migrated);
      const [before,after]=await Promise.all([snapshot(original),snapshot(migrated)]);
      assert.equal(after.title,before.title,`${width} ${route} title`);
      assert.equal(after.text,before.text,`${width} ${route} copy`);
      assert.deepEqual(after.images,before.images,`${width} ${route} images`);
      assert.equal(after.width,before.width,`${width} ${route} width`);
      const name=`${width}-${route.replace(/[^a-z0-9]+/gi,'-')}`;
      const [a,b]=await Promise.all([
        original.screenshot({fullPage:true,animations:'disabled',path:path.join(output,name+'-original.png')}),
        migrated.screenshot({fullPage:true,animations:'disabled',path:path.join(output,name+'-next.png')})]);
      const x=PNG.sync.read(a), y=PNG.sync.read(b);
      let difference=null;
      if(x.width===y.width&&x.height===y.height) {
        const diff=new PNG({width:x.width,height:x.height});
        difference=pixelmatch(x.data,y.data,diff.data,x.width,x.height,{threshold:0.15})/(x.width*x.height);
        if(difference>0.001) await fs.writeFile(path.join(output,name+'-diff.png'),PNG.sync.write(diff));
      }
      results.push({width,route,originalHeight:before.height,migratedHeight:after.height,pixelDifference:difference});
      console.log(`Compared ${width}px ${route}: height ${before.height}/${after.height}; difference ${difference===null?'size mismatch':(difference*100).toFixed(3)+'%'}`);
    }
    await ctx.close();
  }
  // Run interactions with real animations; only outbound network is mocked.
  const ctx=await context();const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  const utm='?utm_source=local-test&utm_medium=test&utm_network=search&utm_campaign=migration&utm_adgroup=group&utm_ad=ad&utm_term=villas&utm_search=meadows';
  await ready(page,'http://127.0.0.1:3016/'+utm);
  await page.locator('.nav-cta [data-bs-target="#enquireModal"]').click();
  await expect(page.locator('#enquireModal')).toBeVisible();
  await page.locator('#enquireForm [type="submit"]').click();
  await expect(page.locator('#m_name')).toHaveClass(/is-invalid/);
  await ads(page);
  await page.locator('#m_name').fill('Migration Test');
  await page.locator('#m_email').fill('test@example.com');
  await page.locator('#m_phone').fill('1234567890');
  await page.locator('#m_subject').selectOption({label:'East Facing Villa'});
  await page.locator('#enquireForm [type="submit"]').click();
  await expect(page.locator('#m_phone')).toHaveClass(/is-invalid/);
  assert.equal(submissions.length,0);
  await page.locator('#m_phone').fill('9876543210');
  await page.locator('#enquireForm [type="submit"]').click();
  await expect(page.locator('#enquireForm .submission-error')).toBeVisible();
  await expect(page.locator('#enquireForm [type="submit"]')).toBeEnabled();
  assert.equal(new URL(page.url()).pathname,'/');await ads(page);
  assert.equal(submissions.length,1);
  await page.locator('#enquireForm [type="submit"]').click();
  await page.waitForURL('**/thankyou.html');await ads(page,submissions[0].leadId);
  assert.equal(submissions.length,2);assert.equal(submissions[0].leadId,submissions[1].leadId);
  const {leadId,...submitted}=submissions[0];assert.ok(leadId);
  assert.deepEqual(submitted,{name:'Migration Test',email:'test@example.com',phone:'9876543210',looking:'East Facing Villa',utm_source:'local-test',utm_medium:'test',utm_network:'search',utm_campaign:'migration',utm_adgroup:'group',utm_ad:'ad',utm_term:'villas',utm_search:'meadows'});
  await page.reload();await ads(page); // Consumed receipt: reload must not convert.

  await ready(page,'http://127.0.0.1:3016/'+utm);
  await page.locator('[name="seb_name"]').fill('Sticky Test');
  await page.locator('[name="seb_phone"]').fill('abc1234567890');
  // Native maxlength truncates the typed string before the digit-only handler.
  await expect(page.locator('[name="seb_phone"]')).toHaveValue('1234567');
  await page.locator('.seb-submit').click();
  await expect(page.locator('.seb-phone-error')).toBeVisible();
  await page.locator('[name="seb_phone"]').fill('9876543210');
  await page.locator('[name="seb_looking"]').selectOption({label:'West Facing Villa'});
  await page.locator('.seb-submit').click();
  await expect(page.locator('#stickyEnquireForm .submission-error')).toBeVisible();
  await expect(page.locator('.seb-submit')).toBeEnabled();
  assert.equal(new URL(page.url()).pathname,'/');await ads(page);
  await page.locator('.seb-submit').click();
  await page.waitForURL('**/thankyou.html');await ads(page,submissions[2].leadId);
  assert.equal(submissions.length,4);assert.equal(submissions[2].leadId,submissions[3].leadId);
  assert.equal(submissions[2].source,'Sticky Bar');assert.equal(submissions[2].email,'');assert.equal(submissions[2].utm_source,'local-test');
  await page.reload();await ads(page);

  await ready(page,'http://127.0.0.1:3016/');
  await page.getByRole('tab',{name:/West Villa/}).click();
  await expect(page.locator('#villa-plan-panel')).toHaveAttribute('aria-labelledby','villa-tab-west');
  await page.locator('[data-bs-target="#sp2"]').click();
  await expect(page.locator('#sp2')).toHaveClass(/show/);
  await page.locator('#master-plan .glightbox').click();
  await expect(page.locator('.glightbox-container')).toBeVisible();
  await page.locator('.gclose').click();
  await page.evaluate(()=>document.querySelector('.gal-swiper').swiper.autoplay.stop());
  const initial=await page.evaluate(()=>document.querySelector('.gal-swiper').swiper.realIndex);
  await page.locator('.gal-next').click();
  await expect.poll(()=>page.evaluate(()=>document.querySelector('.gal-swiper').swiper.realIndex)).not.toBe(initial);
  await ready(page,'http://127.0.0.1:3016/gallery');
  await expect.poll(()=>page.evaluate(()=>Math.abs(document.getElementById('gallery').getBoundingClientRect().top-70))).toBeLessThan(5);
  await page.locator('#backToTop').click();
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeLessThan(5);
  await ctx.close();

  const mobileCtx=await context(390), mobile=await mobileCtx.newPage();mobile.on('pageerror',e=>errors.push(e.message));
  await ready(mobile,'http://127.0.0.1:3016/');
  await mobile.locator('#menuBtn').click();await expect(mobile.locator('#mobileMenu')).toHaveClass(/open/);
  await mobile.locator('#mobileMenu a[href="#features"]').click();
  await expect(mobile.locator('#mobileMenu')).not.toHaveClass(/open/);
  await mobile.waitForURL('**/features');await mobile.reload();await mobile.waitForFunction(()=>window.__srivariReady);
  await expect.poll(()=>mobile.evaluate(()=>Math.abs(document.getElementById('features').getBoundingClientRect().top-70))).toBeLessThan(5);
  await ready(mobile,'http://127.0.0.1:3016/privacy-policy.html');
  await mobile.locator('#menuBtn').click();await expect(mobile.locator('#mobileMenu')).toHaveClass(/open/);
  await mobile.locator('#menuBtn').click();await expect(mobile.locator('#mobileMenu')).not.toHaveClass(/open/);
  await mobileCtx.close();
  assert.deepEqual(errors,[],'No migrated browser errors');
  for(const r of results) {assert.equal(r.originalHeight,r.migratedHeight);assert.ok(r.pixelDifference!==null&&r.pixelDifference<0.001,`Visual match ${r.width} ${r.route}`);}
  console.log('Gallery, lightbox, tabs, accordion, menus, section routes, forms, UTM and tracking passed. No live leads/conversions sent.');
} finally {
  await fs.writeFile(path.join(output,'comparison.json'),JSON.stringify({results,errors},null,2));
  await fs.writeFile(path.join(output,'server.log'),log);
  await browser?.close();next.kill();await new Promise(r=>reference.close(r));
}
