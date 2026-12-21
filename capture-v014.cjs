'use strict';
// Screenshot the shipped offline file with a deterministic demonstration game, not a rendering mockup.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');

const root = __dirname;
const release = process.env.GAME_VERSION || 'v0.14';
const out = path.resolve(process.env.CAPTURE_DIR || path.join(root, 'dist', 'screenshots'));
const url = pathToFileURL(path.join(root, 'dist', 'Resonance-TCG-' + release + '.html')).href;
const screenshot = (p,n) => p.screenshot({path:path.join(out,n), caret:'hide'});
async function mid(locator) {
 const b=await locator.boundingBox();
 assert.ok(b, 'visible screenshot control');
 return [b.x+b.width/2,b.y+b.height/2];
}
async function drag(p,source,target,finish) {
 const a=await mid(source), b=await mid(target);
 await p.mouse.move(...a);
 await p.mouse.down();
 await p.mouse.move(...b,{steps:9});
 if(finish)await p.mouse.up();
}
async function fixture(p) {
 await p.evaluate(() => {
  // Keep this independent from the puzzle definitions; operate the visible controls to capture.
  const u=(id,uid,hp,ready)=>({id,uid,hp,ready,buff:0});
  scene.trial=null;scene.cur=0;scene.t=10;scene.uid=60;scene.win=null;scene.pending=[];
  Object.assign(scene.p[0], {hand:[4,8,6,19,9,17],echo:'F',hp:18,mana:6,max:6,coin:false,board:[u(14,41,4,true),u(10,42,2,true),u(16,43,4,false)]});
  Object.assign(scene.p[1], {echo:'B',hp:14,mana:5,max:6,coin:false,board:[u(16,51,4,false),u(6,52,3,false),u(18,53,5,false)]});
  scene.skins=[0,1];scene.autoEcho[0]=false;select=null;pump();
 });
}
(async()=>{
 mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});
  const errors=[];page.on('pageerror', e=>errors.push(e.message));
  await page.goto(url);
  await page.locator('#start').click();
  await page.locator('#keep').click();
  await fixture(page);
  await page.evaluate(()=>scrollTo(0,0));
  await page.locator('[data-uid="41"]').click();
  assert.ok(await page.locator('[data-uid="51"].drop-ok').count());
  await screenshot(page,'01-board.png');
  await page.keyboard.press('Escape');

  const signature=page.locator('#hand .card').nth(3);
  await signature.hover();
  await page.waitForTimeout(200);
  assert.match(await signature.textContent(),/反響の巨人/);
  await page.waitForFunction(()=>document.querySelector('#inspectName')?.textContent==='反響の巨人');
  await screenshot(page,'02-signature.png');

  await page.keyboard.press('Escape');
  await fixture(page);
  const from=page.locator('[data-uid="41"]'), to=page.locator('[data-uid="51"]');
  await drag(page,from,to,true);
  assert.equal(await page.evaluate(()=>scene.p[1].board.find(u=>u.uid===51).hp),2);
  await page.waitForTimeout(Number(process.env.CAPTURE_HIT_DELAY || 180));
  assert.ok(await page.locator('.fx-float.fx-damage').count(), 'live damage overlay rendered');
  await screenshot(page,'03-impact.png');
  assert.deepEqual(errors,[]);
  console.log('Captured three ' + release + ' board screenshots.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
