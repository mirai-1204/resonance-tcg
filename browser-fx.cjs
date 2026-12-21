'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=pathToFileURL(path.join(__dirname,'dist',`Resonance-TCG-${process.env.GAME_VERSION||'v0.14'}.html`)).href;
const center=async locator=>{
 const box=await locator.boundingBox();assert.ok(box);return{x:box.x+box.width/2,y:box.y+box.height/2};
};
async function mouse(p,from,to){
 const a=await center(from),b=await center(to);
 await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:10});await p.mouse.up();
}
async function touch(p,from,to){
 const a=await center(from),b=await center(to);const cdp=await p.context().newCDPSession(p);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
 for(let j=1;j<=10;j++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*j/10,y:a.y+(b.y-a.y)*j/10}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
}
const unit=(p,uid)=>p.locator(`.lineup [data-uid="${uid}"]`);
const countTone=p=>p.evaluate(()=>window.fxOsc);
async function visit(p){
 await p.addInitScript(()=>{
  window.fxCtx=0;window.fxOsc=0;
  const Original=window.AudioContext;
  window.AudioContext=class extends Original{
   constructor(...args){super(...args);window.fxCtx++;}
   createOscillator(){window.fxOsc++;return super.createOscillator();}
  };
 });
 await p.goto(file);
 assert.equal(await p.evaluate(()=>window.fxCtx),0,'no context before user gesture');
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:950}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await visit(p);
  const samples=await p.evaluate(async()=>{
   const results=[];
   for(const t of FX.themes){
    const off=new OfflineAudioContext(1,24000,48000);
    FX.synthesize(off,off.destination,'play',.025,t);
    const b=(await off.startRendering()).getChannelData(0);
    let sum=0,peak=0,cross=0;
    for(let i=0;i<b.length;i++){const v=b[i];sum+=v*v;peak=Math.max(peak,Math.abs(v));if(i>1260&&i<4400&&v*b[i-1]<0)cross++;}
    results.push([Math.sqrt(sum/b.length),peak,cross]);
   }
   return results;
  });
  assert.equal(samples.length,20);
  assert.ok(samples.every(([rms,peak])=>rms>.0003&&peak<.15));
  assert.ok(new Set(samples.map(x=>x[2])).size>=12,'sounds have audible pitch variation');
  await p.locator('#challengeSpend').click();
  await p.waitForFunction(()=>window.fxCtx===1);
  await mouse(p,unit(p,2),unit(p,4));
  assert.deepEqual((await p.locator('.fx-float.fx-damage').allTextContents()).sort(),['−1','−3']);
  assert.equal(await p.locator('.fx-lunge').count(),1);
  const motion=await p.locator('.fx-lunge').evaluate(e=>e.getAnimations()[0]?.effect.getKeyframes());
  assert.ok(motion?.length>=3&&motion[0].transform!==motion[1].transform,'the lunge actually animates its transform');
  assert.equal(await p.locator('.fx-layer').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  assert.ok(await countTone(p)>0,'actual attack created audio voices after gesture');
  await p.waitForFunction(()=>!document.querySelector('.fx-layer').children.length);
  await p.locator('#sound').click();
  assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');
  await p.reload();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');
  await p.locator('#challengeSpend').click();await mouse(p,unit(p,2),unit(p,4));
  assert.equal(await countTone(p),0,'muted game does not create notes');

  const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  m.on('pageerror',e=>errors.push(e.message));
  await visit(m);await m.locator('#challengeSpend').tap();
  await touch(m,unit(m,2),unit(m,4));
  assert.equal(await m.locator('.fx-lunge').count(),0,'reduced motion omits travel');
  assert.equal(await m.locator('.fx-float.fx-damage').count(),2,'reduced motion preserves damage feedback');
  assert.equal(await m.locator('.fx-float.fx-damage').first().evaluate(e=>getComputedStyle(e).animationName),'fx-static');
  await m.waitForFunction(()=>!document.querySelector('.fx-layer').children.length);
  await m.evaluate(()=>{
   scene.trial=false;scene.pending=[];scene.win=null;scene.cur=1;
   scene.p[0].board=[];scene.p[0].hp=20;
   scene.p[1].hand=[];scene.p[1].coin=false;
   scene.p[1].board=[{id:3,uid:88,hp:1,ready:true,buff:0}];
   pump();
  });
  await m.locator('.fx-float.fx-damage').filter({hasText:'−3'}).waitFor();
  assert.equal(await m.evaluate(()=>scene.p[0].hp),17,'CPU damage invokes the same effect path');
  assert.deepEqual(errors,[]);
  console.log('Chromium FX: 20 non-clipping rendered synth profiles; gesture gating, sound and persistent mute; accurate overkill floaters, CPU feedback, lunges, touch, reduced motion, no blocking and no leaked overlay nodes.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
