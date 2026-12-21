/* Offline combat feedback. The engine remains the authority for committed actions. */
const FX=(()=>{
 'use strict';
 const themes=[
  ['charge','#ffb65d',68],['bell','#ffe2a5',83],['arrow','#ff9747',74],['blade','#96f6e0',81],
  ['buff','#ffd477',76],['beast','#ff774d',52],['heal','#9debc9',79],['bolt','#ffce58',71],
  ['blade','#ff824a',65],['beast','#fba658',47],['bell','#eaddb5',74],['needle','#d9f2ff',94],
  ['guard','#85bbff',56],['bell','#a8efff',88],['beast','#b9b2cc',48],['area','#ffc36e',63],
  ['guard','#b9d6ff',51],['arrow','#ffc175',70],['bell','#c4d9ff',69],['guard','#9ae4ff',44]
 ].map(([kind,color,note],id)=>({id,kind,color,note}));
 const plain={kind:'charge',color:'#ffdd8a',note:65};
 const fire={kind:'fire',color:'#ff8e43',note:75};
 const bell={kind:'bell',color:'#afe8ff',note:83};
 const leaderThemes=[fire,{kind:'guard',color:'#b2d8ff',note:64},{kind:'heal',color:'#cbd9a6',note:82}];
 const style=id=>themes[id]||plain;
 const rules=()=>typeof C!=='undefined'?C:typeof require==='function'?require('./engine').C:[];
 const freeze=s=>({cur:s.cur,p:s.p.map(p=>({hp:p.hp,echo:p.echo,hand:[...p.hand],
  leaderClass:p.leaderClass,leaderUsed:p.leaderUsed,rushHand:p.rushHand,
  board:p.board.map(u=>({id:u.id,uid:u.uid,hp:u.hp,buff:u.buff||0}))}))});
 const key=(i,u)=>i+':'+u;
 const unit=(s,i,uid)=>s.p[i].board.find(x=>x.uid===uid);
 // Derive confirmed damage from state, not log wording. For a unit removed on
 // death, reconstruct attempted damage from this single committed action.
 function plan(before,scene,a,cards=rules()){
  const result={events:[], theme:plain};
  if(!a||!before?.p||!scene?.p)return result;
  const i=before.cur,j=1-i,p=before.p[i];
  const estimate=new Map();
  const add=(owner,uid,n)=>{const k=key(owner,uid);estimate.set(k,(estimate.get(k)||0)+n);};
  const event=(kind,owner,uid,extra={})=>result.events.push({kind,owner,uid,...extra});
  let phase=0;
  if(a.k==='hit'){
   const from=unit(before,i,a.uid),to=a.target>=0?unit(before,j,a.target):null;
   if(!from)return result;
   result.theme=style(from.id);
   event('lunge',i,from.uid,{toOwner:j,toUid:a.target});
   if(to){add(j,to.uid,cards[from.id].a+from.buff); add(i,from.uid,cards[to.id].a+to.buff);}
   phase=105;
  }else if(a.k==='play'){
   const id=p.hand[a.h],c=cards[id];
   if(!c)return result;
   result.theme=style(id);
   const born=scene.p[i].board.find(u=>u.id===id&&!unit(before,i,u.uid));
   if(born)event('summon',i,born.uid,{card:id});
   if(c.fx==='buff'){
    const u=unit(before,i,a.target),v=unit(scene,i,a.target);
    if(v&&u&&v.buff>u.buff)event('buff',i,u.uid,{amount:v.buff-u.buff,fromHand:a.h});
   }
   const base={pin:1,bolt:2,arrow:3}[c.fx];
   if(base){add(j,a.target,base);event('projectile',i,-2,{toOwner:j,toUid:a.target,fromHand:a.h});phase=72;}
   if(c.fx==='sweep'){
    for(const n of [i,j])for(const u of before.p[n].board)add(n,u.uid,1);
    event('area',j,-2,{fromHand:a.h});phase=55;
   }
   if(a.e&&p.echo===a.e&&scene.p[i].echo!==p.echo){
    const ri=a.e==='F'?j:i,ru=a.e==='F'?(c.fx==='bolt'?-1:a.et):-1;
    event('resonate',ri,ru,{fromMark:i,flavor:a.e,delay:34});
    if(a.e==='F'&&a.et>=0)add(j,a.et,1);
    phase=Math.max(phase,90);
   }
  }else if(a.k==='leader'){
   if(p.leaderUsed||!scene.p[i].leaderUsed)return result;
   result.theme=leaderThemes[p.leaderClass]||plain;
   event('leader',i,-1);
   if(p.leaderClass===0&&scene.p[i].rushHand===a.h)event('leaderRush',i,-2,{hand:a.h,delay:45});
   if(p.leaderClass===1)for(const u of p.board){
    const v=unit(scene,i,u.uid);if(v?.hp>u.hp)event('leaderHealth',i,u.uid,{amount:v.hp-u.hp,delay:45});
   }
   if(p.leaderClass===2&&scene.p[i].hand.length>p.hand.length)event('leaderDraw',i,-2,{delay:60});
   phase=65;
  }else if(a.k==='coin'){event('coin',i,-1);return result;}else return result;
  for(const n of [j,i]){
   const hp=before.p[n].hp-scene.p[n].hp;
   if(hp>0)event('damage',n,-1,{amount:hp,delay:phase,leader:true});
   if(hp<0)event('heal',n,-1,{amount:-hp,delay:phase});
   for(const u of before.p[n].board){
    const v=unit(scene,n,u.uid),attempted=estimate.get(key(n,u.uid))||0;
    const amount=v?u.hp-v.hp:Math.max(u.hp,attempted);
    if(amount>0)event('damage',n,u.uid,{amount,delay:phase,dead:!v,recoil:a.k==='hit'&&n===i});
   }
  }
  return result;
 }
 const doc=()=>typeof document==='undefined'?null:document;
 const stableRect=e=>{
  if(!e)return null;
  const r=e.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height};
 };
 const query=(sel)=>doc()?.querySelector(sel);
 const all=(sel)=>Array.from(doc()?.querySelectorAll(sel)||[]);
 const rects=()=>({
  units:new Map(all('.lineup .card[data-uid]').map(e=>[Number(e.dataset.uid),stableRect(e)])),
  leaders:new Map(all('.leader[data-owner]').map(e=>[Number(e.dataset.owner),stableRect(e)])),
  fields:new Map(all('.lineup[data-owner]').map(e=>[Number(e.dataset.owner),stableRect(e)])),
  hand:new Map(all('#hand .card[data-hand-index]').map(e=>[Number(e.dataset.handIndex),stableRect(e)])),
  marks:new Map(all('.leader[data-owner]').map(e=>[Number(e.dataset.owner),stableRect(e.parentElement?.querySelector('.badge'))]))
 });
 function capture(scene,viewer){
  if(!scene?.p||!doc())return null;
  const nodes=new Map(all('.lineup .card[data-uid]').map(e=>[Number(e.dataset.uid),e]));
  return {before:freeze(scene),g:rects(),nodes,viewer};
 }
 const reduce=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 function layer(){
  let e=query('.fx-layer');
  if(!e){e=doc().createElement('div');e.className='fx-layer';e.setAttribute('aria-hidden','true');doc().body.append(e);}
  return e;
 }
 function spawn(cls,pos,life,theme,delay=0){
  if(!pos||!Number.isFinite(pos.x)||!doc())return null;
  const e=doc().createElement('div');e.className='fx-at '+cls;
  e.style.setProperty('--fx-x',pos.x+'px');e.style.setProperty('--fx-y',pos.y+'px');
  e.style.setProperty('--fx-w',Math.max(24,pos.w||40)+'px');e.style.setProperty('--fx-h',Math.max(24,pos.h||40)+'px');
  e.style.setProperty('--fx-delay',delay+'ms');e.style.setProperty('--fx-color',theme.color);
  layer().append(e);setTimeout(()=>e.remove(),life+delay);
  return e;
 }
 function travel(e,start,target){
  const dx=target.x-start.x,dy=target.y-start.y;
  e.style.setProperty('--fx-dx',dx+'px');e.style.setProperty('--fx-dy',dy+'px');
  e.style.setProperty('--fx-angle',Math.atan2(dy,dx)+'rad');return e;
 }
 let context=null,master=null,muted=false;
 try{muted=localStorage.getItem('resonance-se-muted')==='1';}catch(_){}
 function isMuted(){return muted;}
 function setMuted(value){muted=!!value;if(master)master.gain.value=muted?0:1;try{localStorage.setItem('resonance-se-muted',muted?'1':'0');}catch(_){}}
 function unlock(){
  if(muted)return;
  try{
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!context&&AC){context=new AC();master=context.createGain();master.connect(context.destination);master.gain.value=muted?0:1;}
   if(context?.state==='suspended'||context?.state==='interrupted')context.resume().catch(()=>{});
  }catch(_){}
 }
 const hz=n=>440*2**((n-69)/12);
 // Short low-level synth motifs; each card has its own pitch/color within its family.
 function synthesize(ac,dest,name,now,theme=plain){
  const tone=(note,type,start,duration,vol,fall=0)=>{
   const f=hz(note),osc=ac.createOscillator(),g=ac.createGain(),at=now+start;
   osc.type=type;
   osc.frequency.setValueAtTime(f,at);osc.frequency.exponentialRampToValueAtTime(hz(note+fall),at+duration);
   g.gain.setValueAtTime(.0001,at);
   g.gain.exponentialRampToValueAtTime(vol,at+.006);
   g.gain.exponentialRampToValueAtTime(.0001,at+duration);
   osc.connect(g);g.connect(dest);osc.start(at);osc.stop(at+duration+.008);
  };
  const n=theme.note;
  if(name==='impact'){tone(49,'triangle',0,.11,.055,-14);tone(76,'triangle',.002,.04,.018,-6);}
  else if(name==='attack'){tone(n-8,'sawtooth',0,.09,.021,6);tone(n,'triangle',.029,.08,.022,-12);}
  else if(name==='mark'||name==='resonate'){tone(n,'sine',0,.18,.047,0);tone(n+7,'triangle',.032,.16,.026,0);}
  else if(name==='heal'){tone(n-5,'sine',0,.15,.035);tone(n+2,'sine',.035,.17,.044);tone(n+7,'sine',.074,.17,.023);}
  else if(name==='coin'){tone(82,'triangle',0,.08,.026);tone(89,'sine',.037,.13,.027);}
  else if(['bell','heal','buff'].includes(theme.kind)){tone(n,'sine',0,.20,.043);tone(n+5,'triangle',.026,.16,.023);}
  else if(['blade','arrow','needle','bolt'].includes(theme.kind)){tone(n,'triangle',0,.11,.04,-8);tone(n+12,'sawtooth',.015,.055,.013,-5);}
  else if(theme.kind==='area'){tone(n,'triangle',0,.18,.048,-12);tone(n+11,'sawtooth',.016,.105,.018,-4);}
  else{tone(n,'triangle',0,.13,.047,-5);tone(n+7,'triangle',.019,.065,.024,-7);}
 }
 let lastImpact=-1;
 function sound(name,theme,delay=0){
  if(muted||context?.state!=='running')return;
  try{
   const at=context.currentTime+delay/1000;
   if(name==='impact'&&at-lastImpact<.064)return;
   if(name==='impact')lastImpact=at;
   synthesize(context,master,name,at,theme);
  }catch(_){}
 }
 function textEffect(type,pos,theme,delay,text,extra=''){
  const e=spawn('fx-float fx-'+type+' '+extra,pos,reduce()?460:610,theme,delay);
  if(e)e.textContent=text;
  return e;
 }
 function play(frame,scene,viewer,action){
  if(action===undefined){action=viewer;viewer=frame?.viewer;}
  if(!frame||!action)return;
  const {before,g,nodes}=frame,after=rects(),{events,theme}=plan(before,scene,action);
  const get=(geo,i,u)=>u===-1?geo.leaders.get(i):u===-2?geo.fields.get(i):geo.units.get(u);
  const target=(i,u)=>get(g,i,u)||get(after,i,u)||get(after,i,-2);
  const fromHand=(i,h)=>viewer===i?g.hand.get(h)||get(g,i,-2):get(g,i,-1)||get(g,i,-2);
  const quick=reduce();
  sound(action.k==='hit'?'attack':action.k==='coin'?'coin':'play',theme);
  if(events.some(e=>e.kind==='damage'))sound('impact',theme,quick?0:(events.find(e=>e.kind==='damage').delay||0));
  if(events.some(e=>e.kind==='heal'))sound('heal',bell,60);
  const res=events.find(e=>e.kind==='resonate');
  if(res)sound('resonate',res.flavor==='F'?fire:bell,35);
  for(const ev of events){
   const {owner:i,uid:u}=ev,pos=target(i,u),d=quick?0:ev.delay||0;
   if(ev.kind==='lunge'){
    const to=target(ev.toOwner,ev.toUid),node=nodes.get(u);
    if(!quick&&pos&&to&&node){
     const box=travel(spawn('fx-lunge',pos,235,theme),pos,to);
     const ghost=node.cloneNode(true);ghost.removeAttribute('id');ghost.removeAttribute('data-uid');ghost.tabIndex=-1;
     ghost.className='fx-ghost-card';ghost.disabled=true;box?.append(ghost);
    }
   }else if(ev.kind==='damage'){
    const impact=ev.recoil?{...theme,color:'#ffbcae'}:theme;
    spawn('fx-impact'+(ev.leader?' fx-hit-leader':'')+(ev.dead?' fx-lethal':''),pos,265,impact,d);
    textEffect('damage',pos,impact,d,'−'+ev.amount,ev.leader?'fx-large':'');
   }else if(ev.kind==='heal'||ev.kind==='buff'){
    const special=ev.kind==='heal'?bell:theme;
    spawn('fx-ring',pos,370,special,d);textEffect(ev.kind,pos,special,d,'+'+ev.amount,ev.kind==='heal'?'fx-large':'');
   }else if(ev.kind==='projectile'){
    const start=fromHand(i,ev.fromHand),to=target(ev.toOwner,ev.toUid);
    if(!quick&&start&&to)travel(spawn('fx-projectile fx-projectile-'+theme.kind,start,160,theme),start,to);
   }else if(ev.kind==='summon'){
    const at=get(after,i,u)||target(i,-2);
    spawn('fx-ring fx-summon fx-'+theme.kind,at,395,theme);
   }else if(ev.kind==='area'){
    for(const n of [0,1])spawn('fx-wave',target(n,-2),345,theme);
   }else if(ev.kind==='resonate'){
    const flavor=ev.flavor==='F'?fire:bell;
    spawn('fx-ring fx-resonate',pos,330,flavor,d);
    spawn('fx-mark',g.marks.get(ev.fromMark)||after.marks.get(ev.fromMark),270,flavor,d);
    const mark=g.marks.get(ev.fromMark);
    if(!quick&&mark&&pos&&ev.flavor==='F')travel(spawn('fx-projectile fx-projectile-fire',mark,170,flavor,25),mark,pos);
   }else if(ev.kind==='leader'){
    spawn('fx-ring fx-resonate',pos,365,theme);spawn('fx-mark',pos,290,theme);
   }else if(ev.kind==='leaderRush'){
    const targetCard=viewer===i?(after.hand.get(ev.hand)||g.hand.get(ev.hand)):null;
    spawn('fx-ring',targetCard||pos,395,theme,d);
    if(targetCard)textEffect('buff',targetCard,theme,d,'速攻');
   }else if(ev.kind==='leaderHealth'){
    spawn('fx-ring',pos,340,theme,d);textEffect('buff',pos,theme,d,'体力+'+ev.amount);
   }else if(ev.kind==='leaderDraw'){
    textEffect('buff',pos,theme,d,'1枚ドロー');
   }else if(ev.kind==='coin'){spawn('fx-ring',pos,350,theme);}
  }
 }
 function mark(frame,scene){
  if(!frame?.before)return;
  for(let i=0;i<2;i++){
   const e=scene.p[i].echo;
   if(e&&e!==frame.before.p[i].echo){
    const flavor=e==='F'?fire:bell;
    spawn('fx-mark',frame.g.marks.get(i)||rects().marks.get(i),395,flavor);
    sound('mark',flavor);
   }
  }
 }
 return {capture,play,mark,playMark:mark,isMuted,setMuted,unlock,plan,freeze,themes,synthesize};
})();
if(typeof module!=='undefined')module.exports=FX;
