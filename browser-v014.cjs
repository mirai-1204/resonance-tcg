const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {chromium}=require('playwright');
const file=pathToFileURL(path.join(__dirname,'dist/Resonance-TCG-v0.14.html')).href;
const enemy=p=>p.locator('.enemy .leader');
const unit=(p,id)=>p.locator('[data-uid="'+id+'"]');
const hand=(p,i=0)=>p.locator('#hand .card').nth(i);
const auto=p=>p.getByRole('button',{name:'印を自動で使う'});
const arena=p=>p.locator('.own .lineup');
const state=p=>p.evaluate(()=>({hp:scene.p.map(x=>x.hp),echo:scene.p[0].echo,hand:scene.p[0].hand.length,log:scene.log[0]}));
async function center(locator,dx=0,dy=0){const b=await locator.boundingBox(); assert.ok(b); return {x:b.x+b.width/2+dx,y:b.y+b.height/2+dy};}
async function mouse(p,source,target,{dx=0,dy=0,during}={}){
 const a=await center(source),b=await center(target,dx,dy);await p.mouse.move(a.x,a.y);await p.mouse.down();
 await p.mouse.move(b.x,b.y,{steps:10});await during?.();await p.mouse.up();
}
async function touch(p,cdp,source,target,{dx=0,dy=0}={}){
 const a=await center(source),b=await center(target,dx,dy);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
 for(let i=1;i<=10;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/10,y:a.y+(b.y-a.y)*i/10}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
async function fixture(p,setup){
 await p.evaluate((options)=>{
  const u=(id,uid,hp,ready=false)=>({id,uid,hp,ready,buff:0});
  Object.assign(scene.p[0],{hand:options.hand??[13],echo:options.echo??'B',hp:options.hp??8,mana:8,max:8,board:[u(1,41,1,true)]});
  Object.assign(scene.p[1],{board:options.guard?[u(12,51,1),u(14,52,4)]:options.en?[u(14,51,4),u(14,52,4)]:[],hp:15});
  scene.uid=60;scene.trial=false;scene.autoEcho[0]=false;select=null;pump();
 },setup??{});
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 const p=await browser.newPage({viewport:{width:1280,height:950}});
 let errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(file);
 assert.equal(await p.evaluate(()=>Object.keys(ART).length),20);
 if(!process.env.ALLOW_MISSING_ART)assert.equal(await p.evaluate(()=>Object.keys(LEADER_ART).length),3);
 await p.locator('#leaderSkin').selectOption('0');await p.reload();
 assert.equal(await p.locator('#leaderSkin').inputValue(),'0','skin persisted across reload');
 await p.locator('#challengeReclaim').click();
 assert.equal(await p.locator('.own .leader').getAttribute('data-skin'),'0');
 assert.equal(await enemy(p).getAttribute('data-skin'),'1');
 if(!process.env.ALLOW_MISSING_ART)assert.ok(await p.locator('.own .leader').evaluate(x=>getComputedStyle(x,'::before').backgroundImage.startsWith('url(')));
 await fixture(p,{hand:[19,7,6]});
 await p.evaluate(()=>{scene.p[0].mana=2;pump();});
 const giant=p.locator('#hand [data-signature="19"]');
 assert.equal(await giant.locator('.mana').textContent(),'6');
 assert.equal(await giant.locator('.type-chip').textContent(),'ユニット');
 assert.equal(await giant.locator('.title').textContent(),'反響の巨人');
 assert.match(await giant.locator('.desc').textContent(),/共鳴/);
 await giant.focus();
 assert.match(await p.locator('#inspectState').textContent(),/マナが 4 足りない/);
 assert.ok((await p.locator('#inspectArt').getAttribute('src')).startsWith('data:image/jpeg'));
 assert.ok((await p.locator('#inspectArt').boundingBox()).height>=180,'desktop shows large inspect art');
 await p.keyboard.press('Enter');
 assert.equal((await state(p)).hand,3);
 assert.match(await p.locator('#hint').textContent(),/マナが 4 足りない/);
 if(!process.env.ALLOW_MISSING_ART)assert.equal(await p.evaluate(()=>Object.keys(FULL_ART).length),4);
 await fixture(p,{guard:true});
 const box=await enemy(p).boundingBox();assert.ok(box.width>=150&&box.height>=65,'leader has large drop hitbox');
 await mouse(p,unit(p,41),enemy(p),{dx:50,dy:-20,during:async()=>{
  assert.ok(!(await enemy(p).evaluate(x=>x.classList.contains('drop-ok'))));
  assert.ok(await unit(p,51).evaluate(x=>x.classList.contains('drop-ok')));
 }});
 assert.equal((await state(p)).hp[1],15,'Guard blocks portrait hits');
 await fixture(p);
 await mouse(p,unit(p,41),enemy(p),{dx:50,dy:-20,during:async()=>assert.ok(await enemy(p).evaluate(x=>x.classList.contains('drop-over')))});
 assert.equal((await state(p)).hp[1],14,'portrait edge accepts attack');
 await fixture(p);
 assert.equal(await auto(p).getAttribute('aria-pressed'),'false');
 await mouse(p,hand(p),arena(p));
 assert.deepEqual(await state(p),{hp:[8,15],echo:'B',hand:0,log:'あなた：音叉の使い手。'});
 assert.equal(await p.locator('#choices button').count(),0);
 await fixture(p);
 await auto(p).click();
 assert.equal(await auto(p).getAttribute('aria-pressed'),'true');
 await mouse(p,hand(p),arena(p));
 assert.deepEqual(await state(p),{hp:[10,15],echo:'',hand:0,log:'あなた：音叉の使い手（鐘の共鳴）。'});
 assert.equal(await p.locator('#choices button').count(),0);
 await fixture(p,{hand:[2],echo:'F'});await auto(p).click();
 await mouse(p,hand(p),arena(p));
 assert.equal((await state(p)).echo,'F','no enemy target: leave the Fire mark untouched');
 assert.equal((await state(p)).hand,0,'the unit itself is still summoned');
 await fixture(p,{hand:[17],echo:'F',en:true});await auto(p).click();
 await mouse(p,hand(p),unit(p,51));
 assert.equal(await p.locator('#choices button').count(),0);
 assert.equal((await state(p)).echo,'F','bonus targeting has not consumed the mark yet');
 await p.keyboard.press('Escape');
 assert.equal((await state(p)).hand,1,'cancelling an ambiguous cast preserves the card');
 assert.equal((await state(p)).echo,'F','cancelling an ambiguous cast preserves the mark');
 await mouse(p,hand(p),unit(p,51));
 await mouse(p,hand(p),unit(p,52));
 assert.equal((await state(p)).echo,'');
 assert.equal(await p.evaluate(()=>scene.p[1].board[0].hp),1);
 assert.equal(await p.evaluate(()=>scene.p[1].board[1].hp),3);
 const m=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 m.on('pageerror',e=>errors.push(e.message));
 await m.goto(file);await m.locator('#challengeReclaim').tap();await fixture(m);
 await m.evaluate(()=>scrollTo(0,0));
 assert.ok(await m.evaluate(()=>{const end=document.querySelector('#hand').getBoundingClientRect(),top=document.querySelector('.enemy .leader').getBoundingClientRect();return end.bottom<=innerHeight&&top.top>=0&&document.documentElement.scrollWidth<=innerWidth;}));
 const cdp=await m.context().newCDPSession(m);
 await m.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await m.locator('.skin-motif').first().evaluate(x=>getComputedStyle(x).animationName),'none');
 await touch(m,cdp,unit(m,41),enemy(m),{dx:32,dy:-17});
 assert.equal((await state(m)).hp[1],14,'touch drop near portrait edge');
 await auto(m).tap();
 await touch(m,cdp,hand(m),arena(m));
 assert.equal((await state(m)).echo,'');
 assert.equal((await state(m)).hp[0],10);
 assert.deepEqual(errors,[]);
 console.log('v0.14 browser: persistent skins, generous portrait hitbox, Guard, mouse and touch, auto-resonance on/off, missing target and two-stage targeting passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
