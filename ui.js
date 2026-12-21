
const el=id=>document.getElementById(id), decks=[new Array(20).fill(0),new Array(20).fill(0)];
let deckCount=decks[0], viewer=0, openingPlayer=null, handoffTo=null;
function initReview(){scene.history=[...scene.log].reverse();scene.notes=new Map();}
const noteKey=()=>viewer+':'+scene.t;
function noteAllowed(){
 return scene&&viewer!==null&&scene.win===null&&scene.cur===viewer&&!scene.pending.length&&!el('game').hidden;
}
el('noteInput').addEventListener('input',()=>{
 if(!noteAllowed())return;
 const note=el('noteInput').value.trim().slice(0,160),key=noteKey();
 if(note)scene.notes.set(key,{i:viewer,t:scene.t,note});
 else scene.notes.delete(key);
});
function concealNote(){el('noteInput').value='';el('notePanel').open=false;el('notePanel').hidden=true;}

const expand=deck=>deck.flatMap((n,i)=>Array(n).fill(i));
function cover(i){
  handoffTo=i;viewer=null;select=null;concealNote();
  el('opening').hidden=true;el('game').hidden=true;
  for(const id of ['hand','initialHand','choices','board'])el(id).replaceChildren();
  el('handoffWho').textContent='プレイヤー'+(i+1)+'に交代';
  el('handoff').hidden=false;
  el('handoffGo').focus?.();
}
el('handoffGo').addEventListener('click',()=>{
 if(handoffTo===null)return;
 viewer=handoffTo;handoffTo=null;el('handoff').hidden=true;
 if(openingPlayer!==null){el('opening').hidden=false;drawOpening();}
 else {el('game').hidden=false;pump();}
});

let scene=null,select=null,generation=0, selected=new Set();
function drawOpening(){
 const p=scene.p[openingPlayer];el('openingWho').textContent=(scene.local?'P'+(openingPlayer+1)+'｜':'')+'初手交換';el('initialHand').replaceChildren(...p.hand.map((id,j)=>mkCard(id,()=>{if(selected.has(j))selected.delete(j);else if(selected.size<2)selected.add(j);drawOpening();},'',selected.has(j))));
 el('keep').textContent=selected.size?'選んだ'+selected.size+'枚を交換して開始':'交換せずに開始';
}
function preset(n){deckCount.fill(0);for(const x of starter(n))deckCount[x]++;deckView();}
function btn(text,fn,cls){const b=document.createElement('button');b.type='button';b.textContent=text;if(cls)b.className=cls;b.addEventListener('click',fn);return b;}
function showShare(s){el('shareStatus').textContent=s;}
el('makeCode').addEventListener('click',()=>{
 const c=codeDeck(deckCount);
 if(!c){showShare('20枚にするとコードを作れます。');return;}
 el('deckCode').value=c;el('deckCode').focus?.();el('deckCode').select?.();
 showShare('コードを選択しました。そのままコピーできます。');
});
el('loadCode').addEventListener('click',()=>{
 const counts=deckFromCode(el('deckCode').value);
 if(!counts){showShare('読み込めません。R1-から始まるコードを確認してください。デッキは変更していません。');return;}
 for(let j=0;j<20;j++)deckCount[j]=counts[j];
 deckView();showShare('P'+(deckCount===decks[0]?'1':'2')+'に20枚を読み込みました。進行中の対戦には影響しません。');
});
function deckView(){const sum=deckCount.reduce((a,b)=>a+b,0);el('deckcount').textContent='デッキ編集｜'+sum+'/20枚';el('start').disabled=expand(decks[0]).length!==20;el('local').disabled=decks.some(d=>expand(d).length!==20);const items=C.map((c,i)=>{const row=document.createElement('div');row.className='deck-row';const info=document.createElement('div');const name=document.createElement('strong');name.textContent=c.c+'｜'+c.name+(c.h?' '+c.a+'/'+c.h:'');const desc=document.createElement('small');desc.textContent=' '+(label(i)||'効果なし');info.append(name,desc);
 const controls=document.createElement('span');const less=btn('−',()=>{deckCount[i]--;deckView()});less.disabled=deckCount[i]===0;less.setAttribute('aria-label',c.name+'を1枚減らす');const more=btn('＋',()=>{deckCount[i]++;deckView()});more.disabled=deckCount[i]>=2||sum>=20;more.setAttribute('aria-label',c.name+'を1枚増やす');controls.append(less,document.createTextNode(' '+deckCount[i]+' '),more);row.append(info,controls);return row;});el('deck').replaceChildren(...items);}
function mkCard(id,onClick,stat,selected,isPlayable=true){
 const c=C[id],b=btn('',onClick,'card'+(selected?' selected':''));b.disabled=!isPlayable;
 if(ART[id]){b.classList.add('art');b.style.backgroundImage='url('+ART[id]+')';}
 const cost=document.createElement('span');cost.className='mana';cost.textContent=c.c+'マナ'+(stat?'｜'+stat:c.h?'｜'+c.a+'/'+c.h:'｜呪文');
 const name=document.createElement('span');name.textContent=c.name;name.className='title';
 const desc=document.createElement('span');desc.className='desc';desc.textContent=label(id)||'効果なし';b.append(cost,name,desc);return b;
}
function description(a){const p=scene.p[viewer], q=scene.p[1-viewer],n=(board,id)=>board.find(x=>x.uid===id);
 if(a.k==='hit'){
  if(a.target===-1)return '攻撃 → 相手リーダー';
  const u=n(p.board,a.uid),v=n(q.board,a.target),preview=attackPreview(scene,a);
  let label='攻撃 → '+C[v.id].name+' #'+a.target;
  if(preview?.mine)label+='｜自分の'+C[u.id].name+'が倒れる'+(preview.myMark?'（印：'+markName[preview.myMark]+'）':'');
  if(preview?.theirs)label+='｜相手が倒れる'+(preview.theirMark?'（相手の印：'+markName[preview.theirMark]+'）':'');
  return label;
 }
 const c=C[p.hand[a.h]];let s='使用';if(a.target>=0){const b=c.fx==='buff'?p.board:q.board;s+=' → '+C[n(b,a.target).id].name+' #'+a.target;}
 if(a.e){s+='｜'+markName[a.e]+'の共鳴';if(a.et>=0)s+=' → '+C[n(q.board,a.et).id].name+' #'+a.et;}return s;
}
function apply(a){if(!use(scene,a))return;select=null;pump();}
function drawView(){
 if(!scene)return;const s=scene,p=s.p[viewer],d=s.pending[0],entries=actions(s,viewer);
 el('status').textContent=s.win!==null?(s.trial==='reclaim'?(s.win===0?'課題クリア':'課題失敗'):s.local?who(s,s.win)+'の勝利':s.win===0?'勝利':'敗北'):'第'+(1+Math.floor(s.t/2))+'ラウンド｜'+(who(s,s.cur)+'のターン');
 el('hint').textContent=s.trial==='reclaim'&&s.win===null?'課題 C：このターン中に体力を1から5まで回復。':s.trial&&s.win===null?'課題 '+(s.trial==='spend'?'B':'A')+'：次の自ターン終了までに勝つ。敵の次の手は火の粉→門番。':d?.i===viewer?'残響を選んでください。':select?'下のボタンから対象を選択。':'';
 el('board').replaceChildren(...[1-viewer,viewer].map(i=>{const o=s.p[i], box=document.createElement('section');box.className='panel';const title=document.createElement('h2');title.textContent=(s.local?who(s,i)+(i===viewer?'（あなた）':''):i?'相手':'あなた')+'｜体力 '+Math.max(0,o.hp)+'　マナ '+o.mana+'/'+o.max;
  const meta=document.createElement('p');meta.className='muted';meta.textContent='残響：'+markName[o.echo]+'／山札 '+o.draw.length+'／手札 '+o.hand.length;
  const cards=document.createElement('div');cards.className='cards';if(!o.board.length){const e=document.createElement('p');e.className='empty';e.textContent='ユニットなし';cards.append(e);}
  for(const u of o.board){const can=entries.some(a=>a.k==='hit'&&a.uid===u.uid);let card=mkCard(u.id,()=>{select={kind:'hit',id:u.uid};drawView()},(C[u.id].a+u.buff)+'/'+u.hp+' #'+u.uid,select?.kind==='hit'&&select.id===u.uid,can);if(!can){card.disabled=false;card.setAttribute('aria-disabled','true');card.onclick=e=>e.stopImmediatePropagation();card.addEventListener('click',()=>{if(!can){select=null;drawView();}});}cards.append(card);}
  const slot=document.createElement('span');slot.className='badge';
  slot.textContent=o.echo?'印 1/1｜'+markName[o.echo]:'印 0/1｜空き';
  meta.textContent='山札 '+o.draw.length+'／手札 '+o.hand.length+'　';meta.append(slot);
  box.append(title,meta,cards);return box;}));
 el('hand').replaceChildren(...p.hand.map((id,index)=>mkCard(id,()=>{select={kind:'play',id:index};drawView()},'',select?.kind==='play'&&select.id===index,entries.some(a=>a.k==='play'&&a.h===index))));
 const choices=el('choices'),markHint=el('markHint');choices.replaceChildren();
 markHint.hidden=true;markHint.textContent='';
 if(d?.i===viewer&&s.win===null){
  markHint.hidden=false;
  markHint.textContent=d.name+'が倒れました。'+(p.echo?'いまの印は「'+markName[p.echo]+'」。印は1枠です。':'印の枠は空いています。');
  const marks=d.mark==='X'?['F','B']:[d.mark];
  for(const e of marks){
   const message=p.echo===e?markName[e]+'のまま（増えない）':p.echo?markName[p.echo]+' → '+markName[e]+'に上書き':markName[e]+'の印を保存';
   choices.append(btn(message,()=>{chooseMark(s,e);pump();},'primary'));
  }
  choices.append(btn(p.echo?'新しい印を取らない':'印を取らない',()=>{chooseMark(s,'');pump();}));
 }else if(select){
  const available=entries.filter(a=>select.kind===a.k&&(a.k==='play'?a.h:a.uid)===select.id);
  const again=p.echo&&available.map(a=>attackPreview(s,a)).some(a=>a?.myMark&&(a.myMark===p.echo||a.myMark==='X'));
  if(again&&entries.some(a=>a.k==='play'&&a.e===p.echo)){
   markHint.hidden=false;
   markHint.textContent='この攻撃で自分の札が倒れると、同じ印を拾える対象があります。印は1枠なので、先に共鳴で使ってから拾い直すこともできます。';
  }
  for(const a of available)choices.append(btn(description(a),()=>apply(a)));
 }
 el('coin').hidden=!p.coin;el('coin').disabled=!entries.some(a=>a.k==='coin');el('end').disabled=s.cur!==viewer||s.win!==null||!!d;
 if(noteAllowed()){el('notePanel').hidden=false;el('noteInput').value=s.notes.get(noteKey())?.note??'';}
 else concealNote();
 const finishedWithNotes=s.win!==null&&s.notes.size>0;
 el('reviewDownload').hidden=!finishedWithNotes;
 el('reviewHint').hidden=!finishedWithNotes;
 el('log').replaceChildren(...s.log.map(t=>{const p=document.createElement('p');p.textContent=t;return p;}));
}
function pump(){
 const s=scene,gen=generation;
 if(s.local){
   const next=s.pending[0]?.i??s.cur;
   if(s.win===null&&viewer!==next){if(handoffTo!==next)cover(next);return;}
   drawView();return;
 }
 while(s.win===null&&s.pending[0]?.i===1){const d=s.pending[0],p=s.p[1];chooseMark(s,d.mark==='X'?(p.hp<=14?'B':'F'):p.echo==='F'&&d.mark==='B'&&p.hp>15?'':d.mark);}
 drawView();
 if(s.win!==null||s.pending.length||s.cur===0)return;
 setTimeout(()=>{if(gen!==generation||s!==scene||s.cur!==1||s.pending.length||s.win!==null)return;const a=pick(s);if(a)use(s,a);else end(s);pump();},180);
}
document.querySelectorAll('[data-starter]').forEach(x=>x.addEventListener('click',()=>preset(x.dataset.starter)));
el('editor').addEventListener('change',()=>{deckCount=decks[Number(el('editor').value)];showShare('');deckView();});
function newGame(local){
 const me=expand(decks[0]),other=local?expand(decks[1]):starter(el('opponent').value);
 if(me.length!==20||other.length!==20)return;
 select=null;generation++;selected.clear();scene=create(me,other,Number(el('first').value));scene.local=local;initReview();concealNote();
 el('builder').open=false;el('game').hidden=true;el('handoff').hidden=true;handoffTo=null;viewer=0;openingPlayer=0;
 if(local)cover(0);else {el('opening').hidden=false;drawOpening();}
}
el('start').addEventListener('click',()=>newGame(false));
el('local').addEventListener('click',()=>newGame(true));
el('keep').addEventListener('click',()=>{
 if(!scene||el('opening').hidden||openingPlayer===null)return;
 mulligan(scene,openingPlayer,[...selected]);selected.clear();
 if(scene.local&&openingPlayer===0){openingPlayer=1;cover(1);return;}
 if(!scene.local){
  const opponentName=el('opponent').value, cpu=scene.p[1].hand.map((id,index)=>({id,index})).filter(({id})=>!(C[id].h>0&&C[id].c<=2)&&!(opponentName!=='灰の炉'&&id===11)).sort((a,b)=>C[b.id].c-C[a.id].c).slice(0,2).map(x=>x.index);
  mulligan(scene,1,cpu);
 }
 openingPlayer=null;el('opening').hidden=true;el('initialHand').replaceChildren();el('game').hidden=false;pump();
});
el('coin').addEventListener('click',()=>{const a=actions(scene).find(x=>x.k==='coin');if(a)apply(a);});
el('end').addEventListener('click',()=>{if(end(scene)){select=null;pump();}});
function openTrial(mode){select=null;generation++;scene=challenge(mode);initReview();concealNote();viewer=0;openingPlayer=null;handoffTo=null;el('handoff').hidden=true;el('opening').hidden=true;el('builder').open=false;el('game').hidden=false;pump();}
el('challenge').addEventListener('click',()=>openTrial('save'));
el('challengeSpend').addEventListener('click',()=>openTrial('spend'));
el('challengeReclaim').addEventListener('click',()=>openTrial('reclaim'));
function matchText(withNotes){
 if(!scene||withNotes&&scene.win===null)return null;
 const lines=['残響 TCG v0.11',scene.local?'同じ端末で2人対戦':scene.trial?'練習問題':'CPU対戦',
   scene.win===null?'進行中':who(scene,scene.win)+'の勝利','',...scene.history];
 if(withNotes)lines.push('','【対戦後の判断メモ】',...[...scene.notes.values()].map(({i,t,note})=>'R'+(1+Math.floor(t/2))+'・'+who(scene,i)+'：'+note));
 return lines.join('\n')+'\n';
}
function download(withNotes){
 const content=matchText(withNotes);if(content===null)return;
 const u=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');
 a.href=u;a.download=withNotes?'resonance-review.txt':'resonance-match.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
el('logDownload').addEventListener('click',()=>download(false));
el('reviewDownload').addEventListener('click',()=>download(true));
deckCount=decks[1];preset('月の鐘楼');deckCount=decks[0];preset('灰の炉');

