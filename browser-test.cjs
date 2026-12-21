const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const { pathToFileURL }=require('node:url');
const {chromium}=require('playwright');
const file=pathToFileURL(path.join(__dirname,'dist/Resonance-TCG-v0.12.html')).href;
const center=async locator=>{
 const b=await locator.boundingBox();
 assert.ok(b,'expected visible drop target');
 return {x:b.x+b.width/2,y:b.y+b.height/2};
};
const drag=async (page,from,to,during)=>{
 await to.scrollIntoViewIfNeeded();await from.scrollIntoViewIfNeeded();
 const p=await center(from),q=await center(to);
 await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(q.x,q.y,{steps:12});
 await during?.();await page.mouse.up();
};
const unit=(p,i)=>p.locator('[data-uid="'+i+'"]');
const wait=async (p,matcher)=>assert.match(await p.locator('#status').textContent(),matcher);
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
 const p=await b.newPage({viewport:{width:1280,height:950}});
 let errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(file);
 const art=await p.evaluate(()=>Object.keys(ART).length);
 assert.ok(process.env.ALLOW_MISSING_ART==='1'||art===20,'all cards should have art');
 assert.equal(await p.locator('#local').isVisible(),false);
 assert.match(await p.locator('[data-starter="灰の炉"]').textContent(),/アグロ/);
 assert.match(await p.locator('[data-starter="月の鐘楼"]').textContent(),/ミッドレンジ/);
 assert.match(await p.locator('[data-starter="葬鐘の回廊"]').textContent(),/コントロール/);
 await p.locator('#challengeSpend').click();
 const leader=p.locator('.enemy .leader');
 await drag(p,unit(p,1),leader,async()=>{
  assert.ok(await unit(p,2).evaluate(x=>x.classList.contains('drop-ok')));
  assert.ok(!(await leader.evaluate(x=>x.classList.contains('drop-ok'))));
 });
 assert.match(await leader.textContent(),/2$/);
 assert.equal(await p.locator('#choices button').count(),0);
 await drag(p,p.locator('#hand .card').first(),p.locator('.own .lineup'));
 assert.equal(await p.locator('#hand .card').count(),1,'resonance choice is noncommittal');
 await p.getByRole('button',{name:'火で共鳴して出す'}).click();
 assert.equal(await unit(p,2).count(),0,'resonance kills guard');
 await drag(p,unit(p,1),leader);
 assert.match(await leader.textContent(),/1$/);
 await drag(p,unit(p,3),leader);
 await wait(p,/勝利/);
 await p.locator('#setup>summary').click();await p.locator('#challengeSpend').click();
 // In an otherwise live puzzle, make both UI targeting constraints observable.
 await p.evaluate(()=>{
  Object.assign(scene.p[0],{hand:[17,11],mana:5,echo:'F'});
  scene.p[1].board.push({id:14,uid:4,hp:4,ready:false,buff:0});
  pump();
 });
 const arrow=p.locator('#hand .card').first();
 await drag(p,arrow,p.locator('.own .lineup'));
 assert.equal(await p.locator('#hand .card').count(),2,'targeted spell cannot drop on field');
 await drag(p,arrow,unit(p,4));
 await p.getByRole('button',{name:'火で共鳴：対象を選ぶ'}).click();
 await unit(p,2).click();
 assert.equal(await unit(p,2).count(),0,'secondary target programmed on current board');
 assert.match(await unit(p,4).getAttribute('aria-label'),/2\/1/);
 assert.equal(await p.locator('#choices button').count(),0);
 await p.locator('#setup>summary').click();await p.locator('#challengeReclaim').click();
 if(process.env.SCREENSHOTS){fs.mkdirSync(process.env.SCREENSHOTS,{recursive:true});await p.screenshot({path:path.join(process.env.SCREENSHOTS,'resonance-desktop.png')});}
 await p.locator('#hand .card').first().focus();await p.keyboard.press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('drop-ok')),true);
 await p.keyboard.press('Enter');
 await p.getByRole('button',{name:'鐘で共鳴して出す'}).click();
 assert.match(await p.locator('.own .leader').textContent(),/3$/);
 await drag(p,unit(p,1),unit(p,2),async()=>assert.match(await p.locator('#markHint').textContent(),/自分の鐘鳴らしの小鬼が倒れる/));
 await p.getByRole('button',{name:'鐘の印を保存'}).click();
 await drag(p,p.locator('#hand .card').first(),p.locator('.own .lineup'));
 await p.getByRole('button',{name:'鐘で共鳴して出す'}).click();
 await wait(p,/課題クリア/);
 await p.locator('#setup>summary').click();await p.locator('#start').click();await p.locator('#keep').click();await wait(p,/あなたのターン/);
 await p.locator('#end').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('あなたのターン'));
 const mobile=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 mobile.on('pageerror',e=>errors.push(e.message));await mobile.goto(file);
 await mobile.locator('#challengeSpend').tap();
 for(const test of [p,mobile]){
  await test.evaluate(()=>window.scrollTo(0,0));
  assert.equal(await test.evaluate(()=>{
   const hand=document.querySelector('#hand').getBoundingClientRect(), enemy=document.querySelector('.enemy .leader').getBoundingClientRect();
   return hand.bottom<=innerHeight&&enemy.top>=0;
  }),true,'main board and hand should fit a viewport');
 }

 if(process.env.SCREENSHOTS)await mobile.screenshot({path:path.join(process.env.SCREENSHOTS,'resonance-mobile.png')});
 const touch=await mobile.context().newCDPSession(mobile);
 const touchDrag=async(from,to)=>{
  await mobile.evaluate(()=>window.scrollTo(0,0));
  const z=await center(from),q=await center(to);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[z]});
  for(let i=1;i<=12;i++){const f=i/12;await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:z.x+(q.x-z.x)*f,y:z.y+(q.y-z.y)*f}]});}
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 await touchDrag(mobile.locator('#hand .card').first(),mobile.locator('.own .lineup'));
 await mobile.getByRole('button',{name:'火で共鳴して出す'}).tap();
 await unit(mobile,2).waitFor({state:'detached',timeout:3000});
 await touchDrag(unit(mobile,1),mobile.locator('.enemy .leader'));
 assert.match(await mobile.locator('.enemy .leader').textContent(),/1$/);
 await touchDrag(unit(mobile,3),mobile.locator('.enemy .leader'));
 await wait(mobile,/勝利/);
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('Browser: mouse and mobile touch summon/attack, forced Guard, keyboard play, resonance and reclaim puzzle, CPU turn and layout passed. Assets: '+art);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
