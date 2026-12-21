'use strict';
const assert=require('node:assert/strict');
const {C,challenge,actions,use,chooseMark}=require('./engine');
const FX=require('./fx');
const unit=(id,uid,hp,ready=true,buff=0)=>({id,uid,hp,ready,buff});
function arena(id,e='',side=0){
 const s=challenge('spend');s.cur=side;s.uid=4;s.trial=false;
 Object.assign(s.p[side],{hp:18,echo:e,mana:10,hand:[id],board:[unit(0,1,1)]});
 Object.assign(s.p[1-side],{hp:20,echo:'',mana:0,hand:[],board:[unit(5,2,2),unit(16,3,1)]});
 return s;
}
function act(s,f){
 const a=actions(s).find(f);assert.ok(a);const before=FX.freeze(s);
 assert.ok(use(s,a));return FX.plan(before,s,a);
}
const get=(r,kind)=>r.events.filter(x=>x.kind===kind);
const totals=r=>get(r,'damage').map(e=>[e.owner,e.uid,e.amount,!!e.dead]).sort((a,b)=>a[1]-b[1]);
assert.equal(FX.themes.length,C.length);
assert.equal(new Set(FX.themes.map(t=>[t.kind,t.color,t.note].join(':'))).size,C.length);
for(const [id,c] of C.entries()){
 const s=arena(id),r=act(s,a=>a.k==='play'&&([4].includes(id)?a.target===1:['pin','bolt','arrow'].includes(c.fx)?a.target===2:true));
 assert.equal(r.theme.id,id,`card ${id} applies its own look and sound`);
 if(c.h){
  assert.equal(get(r,'summon').length,1);
  const fight=arena(id,'',id%2);fight.p[fight.cur].board=[unit(id,1,1,true,1)];
  const attacked=act(fight,a=>a.k==='hit'&&a.target===3);
  assert.equal(attacked.theme.id,id);
  assert.equal(get(attacked,'lunge').length,1);
  assert.deepEqual(totals(attacked),[[fight.cur,1,3,true],[1-fight.cur,3,c.a+1,true]]);
 }else{
  assert.equal(get(r,'summon').length,0);
  if(c.fx==='buff')assert.equal(get(r,'buff')[0].amount,2);
  if(c.fx==='pin')assert.deepEqual(totals(r),[[1,2,1,false]]);
  if(c.fx==='bolt')assert.deepEqual(totals(r),[[1,2,2,true]]);
  if(c.fx==='arrow')assert.deepEqual(totals(r),[[1,2,3,true]]);
  if(c.fx==='sweep')assert.deepEqual(totals(r),[[0,1,1,true],[1,2,1,false],[1,3,1,true]]);
 }
}
for(const id of [2,7,8,13,17,19]){
 const s=arena(id,'F'),r=act(s,a=>a.k==='play'&&a.e==='F'&&
   (id===7?a.target===2:id===17?a.target===2&&a.et===2:a.et===3));
 assert.equal(get(r,'resonate')[0].flavor,'F');
 assert.equal(s.p[0].echo,'');
 assert.ok(get(r,'damage').length);
 if(id===7)assert.deepEqual(totals(r),[[1,-1,1,false],[1,2,2,true]]);
 if(id===17)assert.deepEqual(totals(r),[[1,2,4,true]],'combined Flame and base damage stay one distinct impact');
}
for(const id of [4,6,13,17,19]){
 const s=arena(id,'B'),r=act(s,a=>a.k==='play'&&a.e==='B'&&(id===17?a.target===2:true));
 assert.equal(get(r,'resonate')[0].flavor,'B');
 assert.equal(get(r,'heal')[0].amount,2);assert.equal(s.p[0].hp,20);
}
const capped=arena(6,'B');capped.p[0].hp=19;
assert.equal(get(act(capped,a=>a.k==='play'&&a.e==='B'),'heal')[0].amount,1);
const lethal=arena(1);lethal.p[1].board=[];lethal.p[1].hp=1;lethal.p[0].board[0].buff=2;
assert.deepEqual(totals(act(lethal,a=>a.k==='hit'&&a.target===-1)),[[1,-1,4,false]]);
const mark=arena(1);mark.p[0].echo='F';
const hit=act(mark,a=>a.k==='hit'&&a.target===3);
assert.equal(get(hit,'damage').length,2);assert.ok(chooseMark(mark,'F'));
console.log('FX: mapped 20/20 card styles and sounds; verified both actor sides, simultaneous death, exact overkill, Fire/Bell, combined damage, sweep, buffs, capped heals and leader hits.');
const {create,setLeaderClasses,starter}=require('./engine');
for(const klass of [0,1,2]){
 const s=create(starter('灰の炉'),starter('月の鐘楼'),0,()=>.5);
 setLeaderClasses(s,[klass,1]);s.t=4;s.uid=5;
 Object.assign(s.p[0],{hand:[19,1],mana:8,hp:12,echo:'B',board:[unit(0,1,1),unit(12,2,2)]});
 const r=act(s,a=>a.k==='leader');
 assert.equal(get(r,'leader').length,1);
 assert.equal(get(r,'damage').length,0);
 if(klass===0)assert.equal(get(r,'leaderRush')[0].hand,0);
 if(klass===1)assert.deepEqual(get(r,'leaderHealth').map(x=>[x.uid,x.amount]),[[1,1],[2,1]]);
 if(klass===2){
  assert.equal(get(r,'leaderDraw').length,1);
  assert.equal(get(r,'heal')[0].amount,2);
  assert.equal(s.p[0].echo,'B');
 }
}
console.log('FX: verified all three leader effects, non-damage indicators and non-consuming Bell draw.');
