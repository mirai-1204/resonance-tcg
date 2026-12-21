
const C=[
['突撃手',1,2,1,'F','','','灰の炉'],['鐘鳴らしの小鬼',1,1,1,'B','r','','灰の炉'],['残り火の射手',2,2,2,'','','fire','灰の炉'],['風切りの双剣士',2,3,1,'F','','','灰の炉'],['共鳴の号令',2,0,0,'','','buff','灰の炉'],['焼け跡の番犬',3,2,2,'F','r','','灰の炉'],['鐘の巫女',3,2,3,'','','priest','灰の炉'],['火花の連射',3,0,0,'','','bolt','灰の炉'],['残響を継ぐ騎士',4,4,3,'','r','fire','灰の炉'],['終鐘の翼竜',5,5,4,'X','','','灰の炉'],
['鐘守り',1,1,2,'B','','','月の鐘楼'],['針の一撃',1,0,0,'','','pin','月の鐘楼'],['門番',2,1,3,'','g','','月の鐘楼'],['音叉の使い手',2,2,2,'','','echo','月の鐘楼'],['灰の獣',3,2,4,'F','','','月の鐘楼'],['火の粉',3,0,0,'','','sweep','月の鐘楼'],['塔の盾役',4,3,4,'','g','','月の鐘楼'],['残火の矢',4,0,0,'','','arrow','月の鐘楼'],['葬送の獣',5,4,5,'B','','','月の鐘楼'],['反響の巨人',6,5,5,'','','echo','月の鐘楼']
].map(([name,c,a,h,mark,tag,fx,set])=>({name,c,a,h,mark,tag,fx,set}));
const LEADERS=[
 {className:'アグロ',name:'先駆の火',cost:1,desc:'手札の速攻を持たないユニット1枚に、このターンだけ速攻を付与。付与と召喚のマナが必要。'},
 {className:'ミッドレンジ',name:'鐘楼の庇護',cost:2,desc:'場の味方ユニット全員の最大体力と現在体力を1増やす。'},
 {className:'コントロール',name:'余韻の祈り',cost:2,desc:'自分のリーダーを2回復。鐘の印があり山札が残っていれば、印を消費せずに1枚引く。'}
];
const markName={F:'火',B:'鐘',X:'火または鐘','':'なし'};
const effects={fire:'共鳴・火：敵ユニットに1点。',buff:'味方1体にこのターン+2攻撃。共鳴・鐘：2回復。',priest:'共鳴・鐘：2回復し、1枚引く。',bolt:'敵ユニットに2点。共鳴・火：敵リーダーに1点。',pin:'敵ユニットに1点。',sweep:'全ユニットに1点。',echo:'共鳴・火：敵ユニットに1点。鐘：2回復。',arrow:'敵ユニットに3点。共鳴・火：敵ユニットに1点。鐘：2回復。'};
function label(i){let c=C[i];return [c.tag==='r'?'速攻':c.tag==='g'?'守護':'',c.mark?'死亡：'+markName[c.mark]+'の印。':'',effects[c.fx]||''].filter(Boolean).join(' ');}
const starter=set=>set==='葬鐘の回廊'?[1,6,10,11,12,13,15,16,18,19].flatMap(i=>[i,i]):C.flatMap((c,i)=>c.set===set?[i,i]:[]);
// R1 freezes the first 20 card IDs. Counts, not draw order, are shared.
function codeDeck(counts){
 if(!Array.isArray(counts)||counts.length!==20||Array.from(counts).some(n=>!Number.isInteger(n)||n<0||n>2)||counts.reduce((a,b)=>a+b,0)!==20)return null;
 return 'R1-'+counts.join('');
}
function deckFromCode(text){
 if(typeof text!=='string')return null;
 const s=text.trim().toUpperCase();
 if(!/^R1-[012]{20}$/.test(s))return null;
 const counts=[...s.slice(3)].map(Number);
 return codeDeck(counts)?counts:null;
}
const cap=x=>Math.min(20,x);
function shuffled(a,r=Math.random){let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
function create(d0,d1,first,r=Math.random){
 const s={first,t:0,cur:first,uid:0,p:[d0,d1].map((d,i)=>({hp:20,draw:shuffled(d,r),hand:[],board:[],echo:'',coin:i!==first,mana:0,max:0,leaderClass:null,leaderUsed:false,rushHand:null})),win:null,log:[],pending:[]};
 for(const p of s.p)p.hand=p.draw.splice(0,3);turnStart(s);return s;
}
function setLeaderClasses(s,classes){
 if(!s||s.trial||s.t!==0||!Array.isArray(classes)||classes.length!==2
    ||[0,1].some(i=>classes[i]!==null&&(!Number.isInteger(classes[i])||!LEADERS[classes[i]]))
    ||s.p.some(p=>p.leaderUsed))return false;
 for(let i=0;i<2;i++)s.p[i].leaderClass=classes[i];
 return true;
}
function rushTargets(p,mana=p.mana){
 if(p.board.length>=5)return [];
 return p.hand.flatMap((id,h)=>{
  const c=C[id];
  return c.h&&c.tag!=='r'&&c.c+LEADERS[0].cost<=mana?[h]:[];
 });
}
function leaderUnavailable(s,i=s.cur){
 const p=s.p[i],type=p.leaderClass,leader=LEADERS[type];
 if(s.trial||!leader)return 'この対戦では使用できません';
 if(p.leaderUsed)return 'この対戦では使用済み';
 if(s.win!==null||s.cur!==i)return '自分のターンに使用できます';
 if(s.pending.length)return '残響の印を先に選択';
 if(s.t<4)return '第3ラウンドから使用可能';
 if(p.mana<leader.cost)return '必要マナ：'+leader.cost;
 if(type===0&&!rushTargets(p).length)return p.board.length>=5?'自分の場が満員です':'今ターンに召喚できる速攻なしのユニットがありません';
 if(type===1&&!p.board.length)return '自分の場にユニットがいません';
 if(type===2&&p.hp>=20&&!(p.echo==='B'&&p.draw.length))return '回復もドローもできません';
 return null;
}
function leaderActions(s,i){
 if(leaderUnavailable(s,i))return [];
 return s.p[i].leaderClass===0?rushTargets(s.p[i]).map(h=>({k:'leader',h})):[{k:'leader'}];
}
function mulligan(s,i,indices,r=Math.random){
 if(s.t!==0||s.mull?.[i]||!Array.isArray(indices)||indices.length>2||new Set(indices).size!==indices.length||indices.some(j=>!Number.isInteger(j)||j<0||j>=s.p[i].hand.length))return false;
 s.mull??=[false,false];s.mull[i]=true;
 const p=s.p[i], pocket=p.hand.filter((_,j)=>indices.includes(j));
 if(pocket.length){p.hand=p.hand.filter((_,j)=>!indices.includes(j));p.draw=shuffled([...p.draw,...pocket],r);p.hand.push(...p.draw.splice(0,pocket.length));}
 return true;
}
function who(s,i){return s.local?'P'+(i+1):(i?'CPU':'あなた');}
function log(s,x){
 s.log.unshift(x);s.log=s.log.slice(0,48);
 if(s.history)s.history.push('[R'+(1+Math.floor(s.t/2))+'・'+who(s,s.cur)+'] '+x);
}
function draw(s,i){let p=s.p[i];if(!p.draw.length){s.win=1-i;log(s,who(s,i)+'の山札切れ。');}else p.hand.push(p.draw.shift());}
function turnStart(s){const p=s.p[s.cur];p.max=Math.min(10,p.max+1);p.mana=p.max;p.board.forEach(x=>x.ready=true);if(s.t)draw(s,s.cur);}
function end(s){if(s.win!==null||s.pending.length)return false;if(s.trial==='spend'&&s.cur===0){s.win=1;log(s,'課題B：このターン中に敵リーダーを倒せませんでした。');return true;}if(s.trial==='reclaim'&&s.cur===0){s.win=1;log(s,'課題：体力を5まで回復できませんでした。');return true;}if(s.trial&&s.cur===0&&s.t>=9){s.win=1;log(s,'課題：次の自ターン終了までに決着できませんでした。');return true;}s.p[s.cur].board.forEach(x=>x.buff=0);s.p[s.cur].rushHand=null;s.cur=1-s.cur;s.t++;turnStart(s);return true;}
function dead(s){ for(let i=0;i<2;i++){let p=s.p[i];for(const u of p.board)if(u.hp<=0&&C[u.id].mark)s.pending.push({i,mark:C[u.id].mark,name:C[u.id].name});p.board=p.board.filter(x=>x.hp>0);}}
function challenge(mode="save"){
 const s=create(starter('灰の炉'),starter('月の鐘楼'),1,()=>.9);
 s.cur=0;s.t=7;s.uid=2;s.trial=true;s.log=['課題：次の自分のターン終了までに敵の体力4を削り切る。敵の次の手は、火の粉→門番。'];
 Object.assign(s.p[0],{hp:9,hand:[2,8],draw:[9,4,5],mana:2,max:4,echo:'F',coin:false,board:[{id:1,uid:1,hp:1,ready:true,buff:0}]});
 Object.assign(s.p[1],{hp:4,hand:[15,12],draw:[19,18,11],mana:0,max:4,echo:'',coin:false,board:[{id:12,uid:2,hp:1,ready:false,buff:0}]});
 if(mode==='spend'){
   const unit=(id,uid,hp,ready=false)=>({id,uid,hp,ready,buff:0});
   s.uid=7;
   Object.assign(s.p[0],{hand:[2,7,15],mana:5,max:5,
     board:[unit(0,1,1,true),unit(3,2,1,true),unit(12,3,3,true)]});
   Object.assign(s.p[1],{hp:5,hand:[],board:[unit(12,4,1),unit(12,5,2),unit(16,6,2),unit(14,7,1)]});
 }
 if(mode==='reclaim'){
   Object.assign(s.p[0],{hp:1,hand:[13,6],draw:[10,16,18],mana:5,max:5,echo:'B',board:[{id:1,uid:1,hp:1,ready:true,buff:0}]});
   Object.assign(s.p[1],{hp:20,hand:[],board:[{id:1,uid:2,hp:1,ready:false,buff:0}]});
 }
 s.trial=mode;
 s.log=['課題「火を残すとき」：次の自ターン終了までに敵の体力'+s.p[1].hp+'を削り切る。敵の次の手は、火の粉→門番。'];
 if(mode==='spend')s.log=['課題B：このターン中に、敵リーダーの体力5を削り切る。'];
 if(mode==='reclaim')s.log=['課題C：このターン中に、あなたの体力を1から5まで回復する。'];
 return s;
}
function chooseMark(s,which){let d=s.pending[0];if(!d||!['','F','B'].includes(which)||(which&&d.mark!=='X'&&which!==d.mark))return false;s.pending.shift();if(which){s.p[d.i].echo=which;log(s,d.name+'から「'+markName[which]+'」の印を保存。');}
else if(s.history&&s.p[d.i].echo)log(s,who(s,d.i)+'：'+d.name+'の印は取らず、「'+markName[s.p[d.i].echo]+'」を維持。');
return true;}
function echoOK(c,e){return e==='F'?['fire','bolt','arrow','echo'].includes(c.fx):e==='B'?['buff','priest','arrow','echo'].includes(c.fx):false;}
function actions(s,i=s.cur){
 if(s.win!==null||s.pending.length||i!==s.cur)return [];
 const p=s.p[i],q=s.p[1-i], en=q.board.map(x=>x.uid), ally=p.board.map(x=>x.uid);const guard=q.board.filter(x=>C[x.id].tag==='g').map(x=>x.uid), a=[];
 for(const x of p.board)if(x.ready)for(const target of guard.length?guard:[-1,...en])a.push({k:'hit',uid:x.uid,target});
 p.hand.forEach((id,h)=>{
  const c=C[id];if(c.c>p.mana||(c.h&&p.board.length>=5))return;
  const targets=['pin','arrow','bolt'].includes(c.fx)?en:c.fx==='buff'?ally:[-1];
  for(const target of targets){
   a.push({k:'play',h,target,e:'',et:-1});
   const e=p.echo;if(!echoOK(c,e))continue;
   const et=e==='F'&&c.fx!=='bolt'?en:[-1];
   for(const z of et)a.push({k:'play',h,target,e,et:z});
  }
 });
 if(p.coin)a.push({k:'coin'});return a.concat(leaderActions(s,i));
}
function attackPreview(s,a){
 if(a.k!=='hit'||a.target<0)return null;
 const u=s.p[s.cur].board.find(x=>x.uid===a.uid),v=s.p[1-s.cur].board.find(x=>x.uid===a.target);
 if(!u||!v)return null;
 const mine=u.hp<=C[v.id].a+v.buff,theirs=v.hp<=C[u.id].a+u.buff;
 return {mine,theirs,myMark:mine?C[u.id].mark:'',theirMark:theirs?C[v.id].mark:''};
}
function use(s,ac,legal=actions(s)){
 if(!legal.some(a=>JSON.stringify(a)===JSON.stringify(ac)))return false;
 const i=s.cur,p=s.p[i],q=s.p[1-i], name=who(s,i);
 if(ac.k==='leader'){
  // The optional prefiltered legal list used by simulations may be stale; never re-use an ability.
  if(!leaderActions(s,i).some(a=>JSON.stringify(a)===JSON.stringify(ac)))return false;
  const type=p.leaderClass,leader=LEADERS[type];
  p.mana-=leader.cost;p.leaderUsed=true;
  if(type===0){
   p.rushHand=ac.h;
   log(s,name+'：'+leader.name+'。'+C[p.hand[ac.h]].name+'はこのターン速攻。');
  }else if(type===1){
   for(const u of p.board){u.maxHp=(u.maxHp??C[u.id].h)+1;u.hp++;}
   log(s,name+'：'+leader.name+'。味方'+p.board.length+'体の体力を1ずつ増やした。');
  }else{
   const health=p.hp;p.hp=cap(p.hp+2);
   const bellDraw=p.echo==='B'&&p.draw.length>0;
   if(bellDraw)draw(s,i);
   log(s,name+'：'+leader.name+'。'+(p.hp>health?(p.hp-health)+'回復。':'')+(bellDraw?'鐘を残して1枚引いた。':''));
  }
  return true;
 }
 if(ac.k==='coin'){p.coin=false;p.mana++;log(s,name+'：後攻コインを使用。');return true;}
 if(ac.k==='hit'){
  const u=p.board.find(x=>x.uid===ac.uid), dmg=C[u.id].a+u.buff;
  u.ready=false;
  if(ac.target===-1){q.hp-=dmg;log(s,C[u.id].name+' → リーダーに'+dmg+'点。');}
  else {const v=q.board.find(x=>x.uid===ac.target);v.hp-=dmg;u.hp-=C[v.id].a+v.buff;log(s,C[u.id].name+' ↔ '+C[v.id].name+'。');}
 }else{
  const rush=p.rushHand===ac.h;
  if(rush)p.rushHand=null;
  else if(Number.isInteger(p.rushHand)&&p.rushHand>ac.h)p.rushHand--;
  const id=p.hand.splice(ac.h,1)[0], c=C[id];p.mana-=c.c;
  if(ac.e)p.echo='';
  log(s,name+'：'+c.name+(ac.e?'（'+markName[ac.e]+'の共鳴）':'')+(rush?'（先駆の火：速攻）':'')+'。');
  if(c.h)p.board.push({id,uid:++s.uid,hp:c.h,ready:c.tag==='r'||rush,buff:0});
  const v=q.board.find(x=>x.uid===ac.target);
  if(c.fx==='buff')p.board.find(x=>x.uid===ac.target).buff+=2;
  if(c.fx==='pin')v.hp--;
  if(c.fx==='bolt')v.hp-=2;
  if(c.fx==='arrow')v.hp-=3;
  if(c.fx==='sweep')for(const u of [...p.board,...q.board])u.hp--;
  if(ac.e==='F'){if(c.fx==='bolt')q.hp--;else q.board.find(x=>x.uid===ac.et).hp--;}
  if(ac.e==='B'){p.hp=cap(p.hp+2);if(c.fx==='priest')draw(s,i);}
 }
 dead(s);if(q.hp<=0)s.win=i;if(s.trial==='reclaim'&&i===0&&p.hp>=5){s.win=0;log(s,'課題クリア：鐘を拾い直して4回復。');}return true;
}
function drain(s){while(s.pending.length){const d=s.pending[0],p=s.p[d.i];chooseMark(s,d.mark==='X'?(p.hp<=14?'B':'F'):p.echo==='F'&&d.mark==='B'&&p.hp>15?'':d.mark);}}
function value(s,i){if(s.win!==null)return s.win===i?1e4:-1e4;const total=o=>o.hp*.48+Math.min(o.hp,8)*.18+o.hand.length*.38+(o.echo?.36:0)+o.board.reduce((v,u)=>v+(C[u.id].a+u.buff)*.65+u.hp*.42+(C[u.id].tag==='g'?.33:0),0);return total(s.p[i])-total(s.p[1-i]);}
// Evaluate attack value after casting a Rush-marked unit; treating the ability
// as a one-step stat change would hide its benefit from the CPU.
function rushCastValue(b,i){
 const cast=value(b,i);
 let attack=cast;
 for(const h of actions(b,i).filter(x=>x.k==='hit'&&x.uid===b.uid)){
  const z=structuredClone(b);use(z,h,[h]);drain(z);
  attack=Math.max(attack,value(z,i));
 }
 return {cast,attack};
}
function pick(s,allow=()=>true){const i=s.cur,p=s.p[i],a=actions(s).filter(allow);
 if(s.trial&&i===1)return a.find(x=>x.k==='play'&&p.hand[x.h]===15)||a.find(x=>x.k==='play'&&p.hand[x.h]===12)||null;
 const base=value(s,i);let best=null,score=base+.015;
 for(const x of a){
  if(x.k==='coin'&&!p.hand.some(id=>C[id].c===p.mana+1))continue;
  const b=structuredClone(s);use(b,x,[x]);drain(b);
  let z=value(b,i)+(x.k==='coin'?.1:0)-(x.e?.02:0);
  if(x.k==='leader'){
   if(p.leaderClass===0){
    z=-Infinity;
    for(const cast of actions(b,i).filter(q=>q.k==='play'&&q.h===x.h)){
     const t=structuredClone(b);use(t,cast,[cast]);drain(t);
     const v=rushCastValue(t,i);
     if(v.attack>v.cast+.27)z=Math.max(z,v.attack-.10);
    }
   }else if(p.leaderClass===1){
    z-=p.board.length===1?.55:.10;
   }else{
    z-=(p.hp>=18&&p.echo!=='B')?.56:.24;
   }
  }else if(x.k==='play'&&x.h===p.rushHand){
   z=Math.max(z,rushCastValue(b,i).attack-.03);
  }
  if(z>score){score=z;best=x;}
 }
 return best;
}
if(typeof module!=='undefined')module.exports={C,LEADERS,setLeaderClasses,leaderUnavailable,starter,create,end,actions,use,chooseMark,drain,pick,label,mulligan,challenge,codeDeck,deckFromCode,attackPreview};

