'use strict';
const assert=require('node:assert/strict');
const {actions,challenge,chooseMark,end,use}=require('./engine');
const initial=challenge('spend');
const wins=[];
let total=0;
function allMoves(s,trail=[]){
  total++;
  if(s.win!==null){
    if(s.win===0)wins.push(trail);
    return;
  }
  assert.equal(s.cur,0,'Challenge B must finish on the starting turn');
  if(s.pending.length){
    const {i,mark}=s.pending[0];
    for(const choice of mark==='X'?['','F','B']:['',mark]){
      const next=structuredClone(s);
      assert.ok(chooseMark(next,choice));
      allMoves(next,[...trail,{k:'mark',i,choice}]);
    }
    return;
  }
  // Ending the turn is legal at each live, unblocked node, but always loses.
  const earlyEnd=structuredClone(s);
  assert.ok(end(earlyEnd));
  assert.equal(earlyEnd.win,1);
  for(const move of actions(s)){
    const next=structuredClone(s);
    assert.ok(use(next,move,[move]));
    allMoves(next,[...trail,move.k==='play'?{...move,card:s.p[0].hand[move.h]}:move]);
  }
}
allMoves(initial);
assert.equal(wins.length,8);
for(const trail of wins){
  const [first,reclaim,mark,third,...strikes]=trail;
  assert.equal(trail.length,6);
  assert.ok(first.k==='play'&&first.e==='F');
  assert.deepEqual(new Set([first.card,third.card]),new Set([2,7]));
  assert.ok(reclaim.k==='hit'&&reclaim.uid===1&&[5,6].includes(reclaim.target));
  assert.deepEqual(mark,{k:'mark',i:0,choice:'F'});
  assert.equal(third.e,'F');
  for(const act of [first,third]){
    if(act.card===2)assert.equal(act.et,4,'shoot the 1-HP guard, not the decoy');
    if(act.card===7)assert.ok([5,6].includes(act.target)&&act.target!==reclaim.target);
  }
  assert.deepEqual(new Set(strikes.map(x=>x.uid)),new Set([2,3]));
  assert.ok(strikes.every(x=>x.k==='hit'&&x.target===-1));
}
for(const trial of ['save','reclaim']){
  const state=challenge(trial);
  assert.equal(state.trial,trial);
  assert.equal(state.p[1].hp,trial==='save'?4:20);
}
console.log('Challenge B: '+total.toLocaleString('en-US')+' legal action nodes excluding immediate turn-end losses; 8 winning sequences. Every win requires spending, reclaiming and spending Fire again.');
