import {expect} from '@playwright/test';
import assert from 'node:assert/strict';
import path from 'node:path';

export async function verifyVillaPlans(page,width,output) {
  const section=page.locator('#floor-plans');
  await section.scrollIntoViewIfNeeded();
  await expect(section.getByRole('tab')).toHaveCount(3);
  await expect(section.getByRole('button',{name:'Enlarge plan'}).locator('[data-site-icon="arrow-up-right"] svg')).toHaveCount(1);
  await expect(section.getByText(/^Type [12]$/)).toHaveCount(0);
  const indicator=section.locator('[data-tab-indicator]');
  await expect(indicator).toHaveCount(1);
  const originalIndicator=await indicator.elementHandle();
  for(const [name,plot,area] of [
    ['East Villa','300','4,254'],['East Premium Villa','350','5,000'],['West Villa','300','4,264']
  ]) {
    const tab=section.getByRole('tab',{name:new RegExp(name)});
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected','true');
    await expect.poll(()=>tab.evaluate(el=>{
      const pill=el.parentElement.querySelector('[data-tab-indicator]').getBoundingClientRect();
      const target=el.getBoundingClientRect();
      return Math.abs(pill.x-target.x)<1.1 && Math.abs(pill.width-target.width)<1.1 && Math.abs(pill.height-target.height)<1.1;
    })).toBe(true);
    assert.ok(await originalIndicator.evaluate(el=>el===document.querySelector('#floor-plans [data-tab-indicator]')), 'same pill persists across selections');
    const panel=section.getByRole('tabpanel');
    await expect(panel).toHaveAttribute('aria-labelledby',await tab.getAttribute('id'));
    await expect(panel.locator('dl')).toContainText(plot);
    await expect(panel.locator('dl')).toContainText(area);
    await expect(section.locator('#villa-plan-note')).toHaveCount(0);
    await expect.poll(()=>panel.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    assert.ok(await panel.locator('img').evaluate(img=>img.currentSrc.endsWith('.avif')), 'preview uses AVIF');
    await expect(panel.locator('img')).toHaveAttribute('alt',new RegExp(name));
  }
  if(width===1440) {
    // Observe a real intermediate frame, not just matching start/end screenshots.
    const motion=await section.evaluate(async el=>{
      const pill=el.querySelector('[data-tab-indicator]');
      const target=el.querySelectorAll('[role=tab]')[1];
      const start=pill.getBoundingClientRect();
      target.click();
      await new Promise(resolve=>setTimeout(resolve,80));
      const midway=pill.getBoundingClientRect();
      const end=target.getBoundingClientRect();
      return {moving:midway.x<start.x && midway.x>end.x, resizing:midway.width!==start.width, transitions:getComputedStyle(pill).transitionProperty};
    });
    assert.ok(motion.moving, 'pill slides through an intermediate position');
    assert.ok(motion.resizing, 'pill changes width during the slide');
    assert.ok(motion.transitions.includes('width'), 'pill resizes with the selected label');
    await section.evaluate(async el=>{
      const buttons=el.querySelectorAll('[role=tab]');
      for(const index of [2,0,1,2,1]) {
        buttons[index].click();
        await new Promise(resolve=>setTimeout(resolve,35));
      }
    });
    await expect.poll(()=>indicator.evaluate(el=>{
      const pill=el.getBoundingClientRect();
      const tab=el.parentElement.querySelector('[aria-selected=true]').getBoundingClientRect();
      return Math.abs(pill.x-tab.x)<1.1 && Math.abs(pill.width-tab.width)<1.1;
    })).toBe(true);
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect.poll(()=>indicator.evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
  await originalIndicator.dispose();
  await section.getByRole('tab',{name:/West Villa/}).press('Home');
  await expect(section.getByRole('tab',{name:/East Villa/})).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(section.getByRole('tab',{name:/East Premium Villa/})).toHaveAttribute('aria-selected','true');
  await section.getByRole('button',{name:'Enlarge plan'}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#plan-viewer-note')).toHaveCount(0);
  assert.ok(await dialog.evaluate(el=>{
    const box=el.getBoundingClientRect();
    const close=el.querySelector('[aria-label="Close plan viewer"]').getBoundingClientRect();
    return box.left>=0 && box.right<=innerWidth+1 && box.top>=0 && box.bottom<=innerHeight+1 && close.top>=0 && close.bottom<=innerHeight;
  }), 'viewer and close control stay within viewport');
  await expect.poll(()=>dialog.locator('img').evaluate(img=>img.complete&&img.naturalWidth===3506)).toBe(true);
  await expect(dialog.locator('img')).toHaveAttribute('src',/east-premium-villa-350-sqyd-floor-plans\.avif$/);
  await expect(dialog.locator('[data-site-icon="plus"] svg')).toHaveCount(1);
  await expect(dialog.locator('[data-site-icon="minus"] svg')).toHaveCount(1);
  await expect(dialog.locator('[data-site-icon="close"] svg')).toHaveCount(1);
  await expect(dialog.getByRole('button',{name:'Close plan viewer'})).toBeFocused();
  const frame=dialog.getByLabel('Floor plan image. Scroll to explore when zoomed.');
  await expect.poll(()=>frame.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1)).toBe(true);
  await dialog.getByRole('button',{name:'Zoom in',exact:true}).click();
  await expect(dialog.locator('output')).toHaveText('150%');
  await dialog.getByRole('button',{name:'Reset zoom to fit',exact:true}).click();
  await expect(dialog.locator('output')).toHaveText('100%');
  await expect.poll(()=>frame.evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1)).toBe(true);
  await page.screenshot({path:path.join(output,`villa-viewer-${width}.png`)});
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(section.getByRole('button',{name:'Enlarge plan'})).toBeFocused();
  await section.getByRole('tab',{name:/East Villa/}).click();
  // Hide existing floating site controls only for an unobscured section image.
  const screenshotStyle=await page.addStyleTag({content:'#mainNav,.sticky-enquire,#stickyEnquireBar,#backToTop,.cursor-dot,.cursor-ring{visibility:hidden!important}'});
  await section.screenshot({path:path.join(output,`villa-plans-${width}.png`),animations:'disabled'});
  await screenshotStyle.evaluate(el=>el.remove());
  const geometry=await section.evaluate(el=>{
    const result={section:el.scrollWidth,client:el.clientWidth,viewport:innerWidth,body:document.documentElement.scrollWidth};
    const previous=el.style.display; el.style.display='none';
    result.withoutSection=document.documentElement.scrollWidth;
    el.style.display=previous; return result;
  });
  assert.ok(geometry.section<=geometry.client+1,`section fits at ${width}px`);
  assert.ok(geometry.body<=geometry.viewport+1,`page has no horizontal overflow at ${width}px`);
  console.log(`Villa selector, AVIF plans, keyboard, zoom and responsive layout passed at ${width}x${page.viewportSize().height}.`);
}
