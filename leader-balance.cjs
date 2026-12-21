'use strict';
// Repeatable CPU-vs-CPU smoke test. Not a balance estimate for human play.
const E=require('./engine');
const decks=['灰の炉','月の鐘楼','葬鐘の回廊'];
const configs=decks.flatMap((deck,d)=>[0,1,2].map(c=>({deck,d,c,ids:E.starter(deck)})));
const seeds=Number(process.env.SEEDS||12), withLeaders=process.env.NO_LEADERS!=='1';
const visits=new Uint32Array(3),games=new Uint32Array(3), outcome=Array.from({length:9},()=>new Uint32Array(2));
let total=0,firstWins=0,draws=0;
const rfn=(seed)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
function battle(a,b,first,seed){
 const rng=rfn(seed),s=E.create(a.ids,b.ids,first,rng);
 if(withLeaders)E.setLeaderClasses(s,[a.c,b.c]);
 for(let i=0;i<2;i++)E.mulligan(s,i,s.p[i].hand.map((id,j)=>[E.C[id],j]).filter(([c])=>!c.h||c.c>=4).slice(0,2).map(([,j])=>j),rng);
 for(let turn=0;s.win===null&&turn<41;turn++){
  let steps=0;
  while(s.win===null&&steps++<50){
   const move=E.pick(s);
   if(!move)break;
   if(!E.use(s,move))throw new Error('CPU attempted an illegal move');
   E.drain(s);
  }
  if(steps>=50)throw new Error('Turn limit exceeded');
  if(s.win===null)E.end(s);
 }
 return s;
}
for(let i=0;i<configs.length;i++)for(let j=i;j<configs.length;j++){
 for (const pair of i===j?[[i,j]]:[[i,j],[j,i]]) {
 for(let seed=1;seed<=seeds;seed++)for(let first=0;first<2;first++){
  const s=battle(configs[pair[0]],configs[pair[1]],first,41+7919*seed);total++;
  if(s.win===first)firstWins++;
  if(s.win===null)draws++;
  for(let n=0;n<2;n++){
   const idx=pair[n],conf=configs[idx];
   games[conf.c]++;if(s.p[n].leaderUsed)visits[conf.c]++;
   outcome[idx][1]++;if(s.win===n)outcome[idx][0]++;
  }
 }
 }
}
console.log(JSON.stringify({withLeaders,seeds,total,firstWins,draws,leaders:Array.from(visits,(used,c)=>({c,used,N:games[c]})),
 matchups:configs.map(({deck,c},i)=>({deck,leader:c,wins:outcome[i][0],games:outcome[i][1]}))},null,2));
