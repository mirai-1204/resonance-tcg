const fs=require('node:fs'),vm=require('node:vm'),a=require('node:assert/strict');
class El{
 constructor(){this.children=[];this.events={};this.style={};this.hidden=false;this.disabled=false;this.value='';this.dataset={};this.classList={add(){}};}
 append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}
 setAttribute(k,v){this[k]=v;}
 addEventListener(k,v){(this.events[k]??=[]).push(v);}
 click(){if(!this.disabled)for(const f of this.events.click??[])f({stopImmediatePropagation(){}});}
}
const html=fs.readFileSync('Resonance-TCG-v0.11.html','utf8'), ids={};
for(const [, id] of html.matchAll(/\bid="([^"]+)"/g))ids[id]=new El();
const starts=['灰の炉','月の鐘楼','葬鐘の回廊'].map(starter=>Object.assign(new El(),{dataset:{starter}}));
ids.opponent.value='葬鐘の回廊';ids.editor.value='0';
let seed=0;
const clockMath=Object.assign(Object.create(Math),{random:()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)});
const ctx=vm.createContext({Math:clockMath,structuredClone,setTimeout:()=>{throw Error('No CPU timer is allowed in local')},document:{getElementById:x=>ids[x],createElement:()=>new El(),createTextNode:x=>x,querySelectorAll:()=>starts},console});
for(const [, js] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))vm.runInContext(js,ctx);
const get=x=>vm.runInContext(x,ctx);
let wins=[0,0], privateHandoffs=0, actions=0;
for(let game=0;game<12;game++){
 seed=32781+Math.imul(game+13,314159);
 ids.first.value=String(game%2);
 ids.editor.value='0';ids.editor.events.change[0]();starts[0].click();
 ids.editor.value='1';ids.editor.events.change[0]();starts[2].click();
 ids.local.click();
 for(let k=0;k<600;k++){
  if(!ids.handoff.hidden){a.equal(ids.initialHand.children.length,0);a.equal(ids.hand.children.length,0);a.equal(ids.choices.children.length,0);ids.handoffGo.click();privateHandoffs++;continue;}
  if(!ids.opening.hidden){ids.keep.click();continue;}
  if(get('scene.win')!==null){wins[get('scene.win')]++;a.match(ids.status.textContent,/P[12]の勝利/);break;}
  if(get('scene.pending.length')){a.ok(ids.choices.children.length>=2);ids.choices.children[0].click();continue;}
  const view=get('viewer'),ac=get('pick(scene)');
  a.equal(view,get('scene.cur'));
  if(!ac){ids.end.click();continue;}
  if(ac.k==='coin')ids.coin.click();
  else{
   const key=ac.k==='play'?ac.h:ac.uid;
   const index=get('scene.p[viewer].board.map(u=>u.uid)').indexOf(key);
   const card=ac.k==='play'?ids.hand.children[ac.h]:ids.board.children[1].children[2].children[index];
   a.ok(card);card.click();
   const options=get('actions(scene,viewer)').filter(x=>x.k===ac.k&&(x.k==='play'?x.h:x.uid)===key);
   const selected=options.findIndex(x=>JSON.stringify(x)===JSON.stringify(ac));
   a.ok(selected>=0);a.equal(ids.choices.children.length,options.length);ids.choices.children[selected].click();
  }
  actions++;
 }
 a.notEqual(get('scene.win'),null,'The game must reach victory via UI controls');
}
console.log({games:wins.reduce((a,b)=>a+b),wins,privateHandoffs,actions});
