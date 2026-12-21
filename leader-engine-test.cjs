'use strict';
const assert=require('node:assert/strict');
const {C,LEADERS,create,challenge,starter,setLeaderClasses,leaderUnavailable,actions,use,end,pick}=require('./engine');
const light=(id,uid,hp=C[id].h,ready=true,buff=0)=>({id,uid,hp,ready,buff});
const abilities=(s,i=s.cur)=>actions(s,i).filter(a=>a.k==='leader');
const action=(s,test)=>{const a=actions(s).find(test);assert.ok(a);assert.ok(use(s,a));return a;};
function start(classes,first=0){
 const a=starter('灰の炉'), b=starter('月の鐘楼');
 const s=create(a,b,first,()=>.4);
 assert.ok(setLeaderClasses(s,classes));
 assert.deepEqual(s.p.map(p=>p.leaderClass),classes);
 return s;
}
function fixture(classes,turn=4,first=0){
 const s=start(classes,first);
 s.t=turn;s.cur=(first+turn)%2;s.uid=12;
 for(const p of s.p)Object.assign(p,{hp:16,coin:false,mana:5,max:5,hand:[0,3],board:[],echo:''});
 return s;
}
// Opt-in only, even when a deck is a different archetype or a challenge.
{
 const s=create(starter('灰の炉'),starter('月の鐘楼'),0,()=>.4);
 const decks=structuredClone(s.p.map(p=>[p.hand,p.draw]));
 assert.deepEqual(s.p.map(p=>p.leaderClass),[null,null]);
 assert.equal(setLeaderClasses(s,[0,3]),false);
 assert.equal(setLeaderClasses(s,[0]),false);
 assert.equal(setLeaderClasses(s,Array(2)),false);
 assert.equal(setLeaderClasses(s,['1',2]),false);
 assert.ok(setLeaderClasses(s,[2,0]));
 assert.deepEqual(s.p.map(p=>[p.hand,p.draw]),decks,'class selection must not mutate decks');
 for(const q of ['save','spend','reclaim']){
  const board=challenge(q);assert.equal(setLeaderClasses(board,[0,1]),false);
  assert.deepEqual(board.p.map(p=>p.leaderClass),[null,null]);
  assert.deepEqual(abilities(board),[]);
 }
 assert.deepEqual(LEADERS.map(x=>x.cost),[1,2,2]);
}
for(const first of [0,1]){
 for(let t=0;t<=5;t++){
  const s=fixture([0,0],t,first);
  assert.equal(abilities(s).length,t<4?0:2,'round-3 gate is seat-independent');
  assert.equal(abilities(s,1-s.cur).length,0);
 }
}
// Rush: legality, exact original hand position even with duplicates, card cost,
// temporary status, no accidental spell/Rush bonus and no replay.
{
 const s=fixture([0,1]);const p=s.p[0];
 p.hand=[11,0,0,1,14];s.p[1].board=[light(12,7,3)];
 p.mana=3;
 assert.deepEqual(abilities(s),[{k:'leader',h:1},{k:'leader',h:2}]);
 const invalid={k:'leader',h:4};
 const orig=structuredClone(s);
 assert.equal(use(s,invalid,[invalid]),false);
 assert.deepEqual(s,orig);
 action(s,a=>a.k==='leader'&&a.h===2);
 assert.equal(p.mana,2);assert.equal(p.rushHand,2);assert.ok(p.leaderUsed);
 action(s,a=>a.k==='play'&&a.h===0&&a.target===7);
 assert.equal(p.rushHand,1,'a removed earlier hand slot shifts the buffed instance');
 p.mana=3;
 action(s,a=>a.k==='play'&&a.h===0);
 assert.equal(p.rushHand,0);assert.equal(p.board[0].ready,false,'identical unbuffed copy is not ready');
 action(s,a=>a.k==='play'&&a.h===0);
 assert.equal(p.rushHand,null);assert.equal(p.board[1].ready,true);
 assert.deepEqual(actions(s).filter(a=>a.k==='hit'),[{k:'hit',uid:p.board[1].uid,target:7}],'added Rush still respects Guard');
 assert.equal(use(s,{k:'leader',h:1},[{k:'leader',h:1}]),false);
 assert.match(s.log.join('\n'),/先駆の火.*速攻/);
}
{
 const s=fixture([0,1]),p=s.p[0];
 p.board=[1,2,3,4,5].map(uid=>light(0,uid));assert.equal(abilities(s).length,0);
 p.board=[];p.hand=[11,1];assert.equal(abilities(s).length,0,'not a spell nor native Rush');
 p.hand=[0];p.mana=1;assert.equal(abilities(s).length,0);
 p.mana=2;action(s,a=>a.k==='leader');
 assert.ok(end(s));assert.ok(end(s));
 assert.equal(p.rushHand,null);assert.ok(p.leaderUsed);
 action(s,a=>a.k==='play'&&a.h===0);
 assert.equal(p.board[0].ready,false,'a missed Rush expires at end turn');
}
// Mid: +1/+1 health, not heal-to-full, retained across turns/damage, no attack change.
{
 const s=fixture([1,2]),p=s.p[0],q=s.p[1];
 assert.equal(abilities(s).length,0,'empty team cannot spend ability');
 p.board=[light(12,1,1),light(19,2,5,false)];q.board=[light(0,3)];
 p.mana=1;assert.equal(abilities(s).length,0);p.mana=5;
 action(s,a=>a.k==='leader');
 assert.deepEqual(p.board.map(u=>[u.hp,u.maxHp,u.ready]),[[2,4,true],[6,6,false]]);
 assert.equal(q.board[0].hp,1);assert.equal(p.mana,3);assert.ok(p.leaderUsed);
 action(s,a=>a.k==='play'&&a.h===0);
 assert.equal(p.board[2].hp,1,'new units do not inherit leader buff');
 assert.ok(end(s));assert.ok(end(s));
 assert.deepEqual(p.board.slice(0,2).map(u=>[u.hp,u.maxHp]),[[2,4],[6,6]]);
 assert.equal(abilities(s).length,0);
}
// Control: transparent capped healing, conditional no-loss draw with held Bell.
for(const [hp,echo,draw,expectedHP,expectedCards] of [
 [15,'',[],17,0],[19,'F',[0],20,0],[19,'B',[],20,0],
 [20,'B',[9],20,1],[14,'B',[11],16,1]
]){
 const s=fixture([2,0]),p=s.p[0];
 Object.assign(p,{hp,echo,draw:[...draw]});
 const count=p.hand.length;
 action(s,a=>a.k==='leader');
 assert.equal(p.hp,expectedHP);assert.equal(p.echo,echo);
 assert.equal(p.hand.length-count,expectedCards);assert.equal(p.draw.length,draw.length-expectedCards);
 assert.equal(s.win,null);assert.equal(p.mana,3);
 assert.ok(p.leaderUsed);assert.equal(abilities(s).length,0);
}
{
 const s=fixture([2,1]),p=s.p[0];
 p.hp=20;p.echo='B';p.draw=[];assert.equal(abilities(s).length,0);
 p.hp=18;s.pending.push({i:0,mark:'B'});assert.equal(abilities(s).length,0);
 s.pending=[];s.win=1;assert.equal(abilities(s).length,0);
}
// Real CPU decisions: look ahead to added Rush for lethal, do not waste on
// a target with no worthwhile attack, use useful team buff and low-life heal.
{
 const s=fixture([1,0],4,1),p=s.p[1];
 p.hand=[3];p.mana=3;s.p[0].hp=3;
 assert.deepEqual(pick(s),{k:'leader',h:0});
 assert.ok(use(s,pick(s)));
 assert.equal(pick(s).k,'play');assert.ok(use(s,pick(s)));
 assert.equal(pick(s).target,-1);assert.ok(use(s,pick(s)));assert.equal(s.win,1);
}
{
 const s=fixture([1,0],4,1),p=s.p[1];
 p.hand=[0];p.mana=2;s.p[0].board=[light(12,1)];s.p[1].hp=20;
 assert.equal(pick(s).k,'play','does not pay for a losing Rush collision');
}
{
 const s=fixture([0,1],4,1),p=s.p[1];
 p.hand=[];p.board=[light(0,2,1,false),light(0,3,1,false)];
 assert.deepEqual(pick(s),{k:'leader'});
}
{
 const s=fixture([0,2],4,1),p=s.p[1];
 p.hand=[];p.hp=6;p.echo='B';p.draw=[1];
 assert.deepEqual(pick(s),{k:'leader'});
}
console.log('Leaders: independent class and deck; round 3 and once-per-match gating; exact temporary hand Rush; permanent team HP; Bell-held draw and no deck-out; CPU decisions for all three; challenges stay unconfigured.');
