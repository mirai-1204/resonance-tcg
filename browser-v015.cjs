'use strict';
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');
const file=pathToFileURL(path.join(__dirname,'dist/Resonance-TCG-v0.15.html')).href;
const unit=(p,uid)=>p.locator('[data-uid="'+uid+'"]');
const hand=(p,i)=>p.locator('#hand [data-hand-index="'+i+'"]');
const ability=p=>p.locator('.own .leader-ability');
async function state(p){return p.evaluate(()=>({c:scene.p[0].leaderClass,opp:scene.p[1].leaderClass,used:scene.p[0].leaderUsed,rush:scene.p[0].rushHand,mana:scene.p[0].mana,echo:scene.p[0].echo,hp:scene.p[0].hp,hand:scene.p[0].hand.slice(),board:scene.p[0].board.map(u=>({uid:u.uid,hp:u.hp,ready:u.ready,maxHp:u.maxHp}))}));}
async function start(p,own,other){
 await p.goto(file);
 await p.locator('[data-starter="灰の炉"]').click();
 await p.locator('#opponent').selectOption('葬鐘の回廊');
 await p.locator('#playerLeader').selectOption(String(own));
 await p.locator('#cpuLeader').selectOption(String(other));
 await p.locator('#start').click();
 await p.locator('#keep').click();
 assert.equal((await state(p)).c,own);
 assert.equal((await state(p)).opp,other);
 assert.equal(await p.locator('.own .leader').getAttribute('data-skin'),String(own));
 assert.equal(await p.locator('.enemy .leader').getAttribute('data-skin'),String(other));
 assert.equal(await p.evaluate(()=>expand(decks[0]).join()===starter('灰の炉').join()),true);
 assert.equal(await p.evaluate(()=>scene.p[1].draw.concat(scene.p[1].hand).sort().join()===starter('葬鐘の回廊').sort().join()),true);
}
async function fixture(p,echo=''){
 await p.evaluate(echo=>{
  const u=(id,uid,hp,ready)=>({id,uid,hp,ready,buff:0});
  scene.t=4;scene.cur=0;scene.uid=40;
  Object.assign(scene.p[0],{hp:15,hand:[0,1,4],mana:5,max:5,echo,draw:[7,8],
   board:[u(3,21,1,true),u(5,22,1,false)]});
  Object.assign(scene.p[1],{board:[u(12,30,3,false)],hp:20});
  pump();
 },echo);
}
async function center(l){
 const x=await l.boundingBox();assert.ok(x);return {x:x.x+x.width/2,y:x.y+x.height/2};
}
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const p=await b.newPage({viewport:{width:1280,height:900}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await start(p,0,2);
 assert.equal(await ability(p).getAttribute('data-available'),'false');
 assert.match(await ability(p).getAttribute('aria-label'),/第3ラウンドから/);
 await fixture(p);
 await ability(p).focus();await p.keyboard.press('Enter');
 assert.equal(await hand(p,0).getAttribute('data-leader-target'),'true');
 assert.equal(await hand(p,1).getAttribute('data-leader-target'),null,'already Rush does not qualify');
 assert.equal(await hand(p,2).getAttribute('data-leader-target'),null,'spell does not qualify');
 await p.keyboard.press('Escape');
 assert.equal((await state(p)).used,false);assert.equal((await state(p)).mana,5);
 await ability(p).click();
 await hand(p,2).click();
 assert.equal((await state(p)).used,false,'clicking invalid target cannot consume ability');
 await hand(p,0).focus();await p.keyboard.press('Enter');
 assert.equal((await state(p)).used,true);assert.equal((await state(p)).mana,4);
 assert.equal(await hand(p,0).getAttribute('data-granted-rush'),'true');
 assert.match(await ability(p).textContent(),/使用済/);
 await hand(p,0).click();await p.locator('.own .lineup').focus();await p.keyboard.press('Enter');
 assert.equal((await state(p)).rush,null);
 assert.ok((await state(p)).board.some(u=>u.uid>40&&u.ready),'granted card can attack after summoning');
 await start(p,1,0);await fixture(p);
 await ability(p).click();
 const mid=await state(p);assert.equal(mid.mana,3);assert.equal(mid.used,true);
 assert.deepEqual(mid.board.map(u=>[u.hp,u.maxHp]),[[2,2],[2,3]]);
 await start(p,2,1);await fixture(p,'B');
 await ability(p).click();const ctrl=await state(p);
 assert.equal(ctrl.hp,17);assert.equal(ctrl.echo,'B');assert.deepEqual(ctrl.hand,[0,1,4,7]);assert.equal(ctrl.used,true);
 await p.locator('#setup>summary').click();await p.locator('#challengeSpend').click();
 assert.equal(await p.locator('.leader-ability').count(),0,'original puzzle has no ability UI');
 const m=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 m.on('pageerror',e=>errors.push(e.message));
 await start(m,0,1);await fixture(m);
 await m.evaluate(()=>scrollTo(0,0));await ability(m).tap();await hand(m,0).tap();
 assert.equal((await state(m)).used,true);
 const startTouch=await center(hand(m,0)),stopTouch=await center(m.locator('.own .lineup'));
 const cdp=await m.context().newCDPSession(m);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[startTouch]});
 for(let i=1;i<=10;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:startTouch.x+(stopTouch.x-startTouch.x)*i/10,y:startTouch.y+(stopTouch.y-startTouch.y)*i/10}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 assert.ok((await state(m)).board.some(u=>u.uid>40&&u.ready),'touch selects and summons granted Rush');
 assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth===innerWidth&&document.querySelector('#hand').getBoundingClientRect().bottom<=innerHeight));
 assert.deepEqual(errors,[]);
 console.log('v0.15 browser: independent deck/leader, round lock, Aggro target validation and cancellation, Mid/Control, touch Rush, unchanged Challenge B, no overflow.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
