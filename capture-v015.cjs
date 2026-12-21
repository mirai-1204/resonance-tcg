'use strict';
// Captures actual shipped UI and committed actions in arranged CPU battle states.
const assert=require('node:assert/strict'), {mkdirSync}=require('node:fs'), path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const version=process.env.GAME_VERSION||'v0.15';
const out=path.join(__dirname,'dist','leader-screenshots');
const view=(page,name)=>page.screenshot({path:path.join(out,name),caret:'hide'});
const ownButton=p=>p.locator('.own .leader-ability');
const hand=p=>p.locator('#hand .card');
const open=async p=>{await p.locator('#start').click();await p.locator('#keep').click();};
async function demo(p){
 await p.evaluate(()=>{
  const u=(id,uid,hp,ready)=>({id,uid,hp,ready,buff:0});
  scene.trial=null;scene.cur=0;scene.t=10;scene.uid=60;scene.win=null;scene.pending=[];
  Object.assign(scene.p[0],{hand:[4,8,6,19,9,17],echo:'B',hp:11,mana:7,max:7,coin:false,board:[u(14,41,4,true),u(10,42,2,true),u(16,43,4,false)]});
  Object.assign(scene.p[1],{echo:'F',hp:18,mana:6,max:6,coin:false,board:[u(16,51,4,false),u(6,52,3,false),u(18,53,5,false)]});
  select=null;pump();
 });
}
(async()=>{
 mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:870}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.join(__dirname,'dist','Resonance-TCG-'+version+'.html')).href);
  await p.locator('[data-starter="灰の炉"]').click();
  await p.locator('#playerLeader').selectOption('2');
  await p.locator('#setup').screenshot({path:path.join(out,'01-classes.png')});
  await open(p);await demo(p);
  assert.equal(await p.evaluate(()=>scene.p[0].leaderClass),2);
  await ownButton(p).click();
  assert.deepEqual(await p.evaluate(()=>[scene.p[0].hp,scene.p[0].hand.length,scene.p[0].echo,scene.p[0].leaderUsed]),[13,7,'B',true]);
  await p.waitForTimeout(160);
  await view(p,'03-bell.png');

  await p.reload();
  await p.locator('#playerLeader').selectOption('0');
  await open(p);await demo(p);
  await ownButton(p).click();
  await p.locator('#hand .card[data-leader-target]').first().hover();
  assert.ok(await p.locator('#hand .card[data-leader-target]').count());
  await view(p,'02-rush.png');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>scene.p[0].leaderUsed),false);
  assert.deepEqual(errors,[]);
  console.log('Captured 3 real scenes; verified that the control activation kept the Bell mark.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
