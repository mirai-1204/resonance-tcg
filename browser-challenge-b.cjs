'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=pathToFileURL(path.join(__dirname,'dist',`Resonance-TCG-${process.env.GAME_VERSION||'v0.13'}.html`)).href;
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:950}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const unit=id=>p.locator(`[data-uid="${id}"]`);
  const hand=i=>p.locator('#hand .card').nth(i);
  const portrait=p.locator('.enemy .leader');
  async function pos(locator,offset=0){
   const b=await locator.boundingBox();assert.ok(b);
   return {x:b.x+b.width/2+offset,y:b.y+b.height/2};
  }
  async function drag(from,to,offset=0){
   const a=await pos(from),b=await pos(to,offset);
   await p.mouse.move(a.x,a.y);await p.mouse.down();
   await p.mouse.move(b.x,b.y,{steps:12});await p.mouse.up();
  }
  await p.goto(file);
  await p.getByRole('button',{name:/課題B.*火をつなぐ/}).click();
  assert.match(await p.locator('#hint').textContent(),/このターン中に敵リーダーを倒す/);
  await drag(unit(2),portrait,40);
  assert.match(await portrait.textContent(),/5$/);
  await p.getByRole('button',{name:'印を自動で使う'}).click();
  await drag(hand(0),p.locator('.own .lineup'));
  await drag(hand(0),unit(4));
  assert.equal(await unit(4).count(),0);
  await drag(unit(1),unit(5));
  await p.getByRole('button',{name:'火の印を保存'}).click();
  await drag(hand(0),unit(6));
  assert.equal(await unit(6).count(),0);
  assert.equal(await unit(7).count(),1,'the non-Guard decoy need not be defeated');
  assert.match(await portrait.textContent(),/4$/);
  await drag(unit(2),portrait,40);
  assert.match(await portrait.textContent(),/1$/);
  await drag(unit(3),portrait,-40);
  assert.match(await p.locator('#status').textContent(),/勝利/);
  assert.deepEqual(errors,[]);
  console.log('Chromium: Challenge B opens and wins through actual drag input, valid Fire reuses, and full portrait target. Guard blocks an early face attack.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
