
const el=id=>document.getElementById(id), decks=[new Array(20).fill(0),new Array(20).fill(0)];
let deckCount=decks[0], viewer=0, openingPlayer=null, handoffTo=null;
function initReview(){scene.history=[...scene.log].reverse();scene.notes=new Map();}
const skins=['灰炉の守り手','月鐘の守り手','葬鐘の守り手'];
const defaultEnemySkin=deck=>deck==='灰の炉'?0:deck==='葬鐘の回廊'?2:1;
function preferredSkin(){
 try{const v=localStorage.getItem('resonance-skin');return /^[012]$/.test(v??'')?v:'auto';}catch{return 'auto';}
}
const skinPicker=el('leaderSkin');
if(skinPicker){
 skinPicker.value=String(preferredSkin());
 skinPicker.addEventListener('change',()=>{
  if(!/^(auto|[012])$/.test(skinPicker.value))return;
  try{localStorage.setItem('resonance-skin',skinPicker.value);}catch{}
  if(scene&&!scene.local){scene.skins[0]=skinPicker.value==='auto'?(scene.p[0].leaderClass??1):Number(skinPicker.value);if(!el('game').hidden)drawView();}
 });
}
function parseClass(value,fallback){return /^[012]$/.test(value??'')?Number(value):fallback;}
function abilityOf(id){return typeof LEADERS==='undefined'||id===null||id===undefined?null:LEADERS[id]??null;}
function setMatchOptions(opponent){
 const ownClass=parseClass(el('playerLeader')?.value,0),cpuClass=parseClass(el('cpuLeader')?.value,defaultEnemySkin(opponent));
 if(!scene.trial&&typeof setLeaderClasses==='function')setLeaderClasses(scene,[ownClass,cpuClass]);
 scene.skins=[parseClass(skinPicker?.value,scene.p[0].leaderClass??1),scene.p[1].leaderClass??defaultEnemySkin(opponent)];
 scene.autoEcho=[false,false];
}
function showLeaderSetup(){
 const box=el('leaderSetupHint');if(!box)return;
 const chosen=abilityOf(parseClass(el('playerLeader')?.value,0));
 box.textContent=chosen?chosen.name+'（'+chosen.cost+'マナ） '+chosen.desc+' 第3ラウンドから、対戦中に1回だけ。':'デッキとリーダーは別々に選べます。';
}
for(const id of ['playerLeader','cpuLeader','opponent'])el(id)?.addEventListener('change',showLeaderSetup);
showLeaderSetup();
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
  clearPointer();handoffTo=i;viewer=null;select=null;concealNote();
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
function btn(text,fn,cls){
 const b=document.createElement('button');b.type='button';b.textContent=text;if(cls)b.className=cls;
 let touch=null, recentTouch=0;
 b.addEventListener('pointerdown',e=>{recentTouch=0;if(e.pointerType==='touch')touch={id:e.pointerId,x:e.clientX,y:e.clientY};});
 b.addEventListener('pointercancel',()=>{touch=null;});
 b.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||touch?.id!==e.pointerId)return;
  const still=Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<7;touch=null;
  if(!still||pointer?.started||b.disabled)return;
  recentTouch=Date.now();
  // The click following a touch may land on a replacement button after redraw.
  suppressClick=recentTouch+400;
  fn(e);
 });
 b.addEventListener('click',e=>{if(e.detail===0||Date.now()-recentTouch>400)fn(e);});
 return b;
}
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
function deckView(){const chosen=codeDeck(deckCount);
 for(const b of document.querySelectorAll('[data-starter]')){
  const counts=new Array(20).fill(0);
  starter(b.dataset.starter).forEach(i=>counts[i]++);
  b.setAttribute('aria-pressed',String(Boolean(chosen&&chosen===codeDeck(counts))));
 }
 const sum=deckCount.reduce((a,b)=>a+b,0);el('deckcount').textContent='デッキ編集｜'+sum+'/20枚';el('start').disabled=expand(decks[0]).length!==20;el('local').disabled=decks.some(d=>expand(d).length!==20);const items=C.map((c,i)=>{const row=document.createElement('div');row.className='deck-row';const info=document.createElement('div');const name=document.createElement('strong');name.textContent=c.c+'｜'+c.name+(c.h?' '+c.a+'/'+c.h:'');const desc=document.createElement('small');desc.textContent=' '+(label(i)||'効果なし');if(ART[i]){const img=document.createElement('img');img.src=ART[i];img.alt='';img.className='deck-thumb';info.append(img);}info.append(name,desc);
 const controls=document.createElement('span');const less=btn('−',()=>{deckCount[i]--;deckView()});less.disabled=deckCount[i]===0;less.setAttribute('aria-label',c.name+'を1枚減らす');const more=btn('＋',()=>{deckCount[i]++;deckView()});more.disabled=deckCount[i]>=2||sum>=20;more.setAttribute('aria-label',c.name+'を1枚増やす');controls.append(less,document.createTextNode(' '+deckCount[i]+' '),more);row.append(info,controls);return row;});el('deck').replaceChildren(...items);}
function textSpan(cls,text){const e=document.createElement('span');e.className=cls;e.textContent=text;return e;}
const signature=[6,8,9,19];
function cardArt(id){return (typeof FULL_ART!=='undefined'&&FULL_ART[id])||ART[id];}
function mkCard(id,onClick,stat,selected){
 const c=C[id],unit=!!c.h,b=btn('',onClick,'card'+(selected?' selected':''));
 b.dataset.cardId=id;b.dataset.type=unit?'unit':'spell';
 b.setAttribute('aria-label',c.name+'、'+c.c+'マナ、'+(stat||(unit?c.a+'攻撃 '+c.h+'体力':'呪文'))+'。'+(label(id)||'効果なし'));
 if(signature.includes(id))b.dataset.signature=id;
 if(cardArt(id)){b.classList.add('art');b.style.backgroundImage='url('+cardArt(id)+')';}
 const top=textSpan('card-top',''),bottom=textSpan('card-bottom','');
 const cost=textSpan('mana',c.c);cost.setAttribute('aria-label','コスト '+c.c);
 top.append(cost,textSpan('type-chip',unit?'ユニット':'呪文'));
 bottom.append(textSpan('title',c.name),textSpan('desc',label(id)||'効果なし'));
 if(unit){
  const [a,h]=stat?stat.split('/').map(Number):[c.a,c.h];
  const combat=textSpan('combat-stats','');combat.append(textSpan('atk','⚔ '+a),textSpan('hp','♥ '+h));bottom.append(combat);
 }
 b.append(top,bottom);return b;
}
function inspect(id,condition='',stats=''){
 if(!el('inspectName'))return;
 const artNode=el('inspectArt');
 if(artNode){
  const src=id===null?null:cardArt(id);
  artNode.hidden=!src;
  if(src&&artNode.getAttribute('src')!==src)artNode.src=src;
  if(id!==null&&signature.includes(id))artNode.parentElement.dataset.signature=id;else delete artNode.parentElement.dataset.signature;
 }
 if(id===null){
  el('inspectName').textContent='カード詳細';el('inspectMeta').textContent='手札を自分の場へ。攻撃は相手のカードかリーダーへ。';
  el('inspectText').textContent='カードに触れると、効果と使える条件を表示します。';
 }else{
  const c=C[id];
  el('inspectName').textContent=c.name;
  el('inspectMeta').textContent=c.c+' マナ｜'+(c.h?'ユニット '+(stats||c.a+'/'+c.h):'呪文')+(c.tag==='g'?'｜守護':c.tag==='r'?'｜速攻':'');
  el('inspectText').textContent=label(id)||'追加効果なし';
 }
 el('inspectState').hidden=!condition;el('inspectState').textContent=condition;
}
function inspectCard(node,id,condition,stats){
 const show=()=>inspect(id,condition,stats);
 node.addEventListener('focus',show);node.addEventListener('pointerenter',e=>{if(!pointer&&e.pointerType!=='touch')show();});return show;
}
function abilityWhy(s,p,ability,legal){
 if(p.leaderUsed)return '使用済み';
 if(s.win!==null)return '対戦終了';
 if(s.pending.length)return '残響選択中';
 if(Math.floor(s.t/2)+1<3)return '第3ラウンドから';
 if(s.cur!==viewer)return '相手のターン';
 if(p.mana<ability.cost)return 'マナ不足';
 if(legal)return '使用可能';
 return p.leaderClass===0?'出せる対象なし':p.leaderClass===1?'味方がいない':'使える効果なし';
}
function inspectLeader(ability,why){
 if(!el('inspectName'))return;inspect(null);
 const artNode=el('inspectArt'),portrait=typeof LEADER_ART!=='undefined'?LEADER_ART[scene?.skins?.[viewer]]:null;
 if(artNode&&portrait){artNode.src=portrait;artNode.hidden=false;}
 el('inspectName').textContent=ability.name;
 el('inspectMeta').textContent=ability.className+'｜'+ability.cost+' マナ｜対戦中に1回';
 el('inspectText').textContent=ability.desc;
 el('inspectState').hidden=false;el('inspectState').textContent=why;
}
function handWhy(s,p,card,playable){
 if(s.win!==null)return '対戦終了';
 if(s.pending.length)return '先に残響を選択';
 if(s.cur!==viewer)return '相手のターン';
 if(card.c>p.mana)return 'マナが '+(card.c-p.mana)+' 足りない';
 if(card.h&&p.board.length>=5)return '自分の場が満員（5体）';
 if(!playable)return card.fx==='buff'?'対象の味方がいない':'対象の敵がいない';
 if(['arrow','bolt','pin'].includes(card.fx))return '使える：敵ユニットへ';
 if(card.fx==='buff')return '使える：味方ユニットへ';
 return '使える：自分の場へ';
}
function description(a){const p=scene.p[viewer], q=scene.p[1-viewer],n=(board,id)=>board.find(x=>x.uid===id);
 if(a.k==='hit'){
  if(a.target===-1)return '攻撃 → 相手リーダー';
  const u=n(p.board,a.uid),v=n(q.board,a.target),preview=attackPreview(scene,a);
  let label='攻撃 → '+C[v.id].name;
  if(preview?.mine)label+='｜自分の'+C[u.id].name+'が倒れる'+(preview.myMark?'（印：'+markName[preview.myMark]+'）':'');
  if(preview?.theirs)label+='｜相手が倒れる'+(preview.theirMark?'（相手の印：'+markName[preview.theirMark]+'）':'');
  return label;
 }
 const c=C[p.hand[a.h]];let s='使用';if(a.target>=0){const b=c.fx==='buff'?p.board:q.board;s+=' → '+C[n(b,a.target).id].name+' #'+a.target;}
 if(a.e){s+='｜'+markName[a.e]+'の共鳴';if(a.et>=0)s+=' → '+C[n(q.board,a.et).id].name+' #'+a.et;}return s;
}
let pointer=null, hoverId=null;
function fx(method,...args){try{return typeof FX==='undefined'?undefined:FX[method]?.(...args);}catch{return undefined;}}
function apply(a){
 const frame=fx('capture',scene,viewer);
 if(!use(scene,a))return;
 select=null;pump();fx('play',frame,scene,viewer,a);
 if(!el('game').hidden)el('status').focus?.({preventScroll:true});
}
function finishMark(s,mark){
 const frame=fx('capture',s,viewer);
 if(!chooseMark(s,mark))return;
 if(s===scene&&s.local&&s.win===null&&viewer!==(s.pending[0]?.i??s.cur))pump();else drawView();
 fx('mark',frame,s,viewer);
 if(!s.local&&s.cur===1&&!s.pending.length)pump();
}
const sound=el('sound');
if(sound&&typeof FX!=='undefined'){
 const showSound=()=>{const on=!fx('isMuted');sound.hidden=false;sound.textContent=on?'効果音 ON':'効果音 OFF';sound.setAttribute('aria-pressed',String(on));};
 sound.addEventListener('click',()=>{fx('setMuted',!fx('isMuted'));fx('unlock');showSound();});showSound();
}
document.addEventListener?.('pointerdown',()=>fx('unlock'),{capture:true,passive:true});
document.addEventListener?.('keydown',()=>fx('unlock'),{capture:true});
function optionsFor(source){
 if(!source||!scene||viewer===null)return [];
 if(source.kind==='bonus')return actions(scene,viewer).filter(a=>source.options.some(z=>JSON.stringify(z)===JSON.stringify(a)));
 return actions(scene,viewer).filter(a=>a.k===source.kind&&(a.k==='play'?a.h:a.uid)===source.id);
}
function matches(a,zone,source){
 if(!zone||!a)return false;
 const {zone:kind,owner,uid}=zone.dataset;
 if(source?.kind==='bonus')return kind==='unit'&&Number(owner)===1-viewer&&Number(uid)===a.et;
 if(a.k==='hit')return Number(owner)===1-viewer&&(a.target===-1?kind==='leader':kind==='unit'&&Number(uid)===a.target);
 const c=C[scene.p[viewer].hand[a.h]];
 if(a.target<0)return (kind==='field'||kind==='unit')&&Number(owner)===viewer;
 return kind==='unit'&&Number(owner)===(c.fx==='buff'?viewer:1-viewer)&&Number(uid)===a.target;
}
function eachZone(cb){document.querySelectorAll('[data-zone]').forEach(z=>{if(z.dataset.zone)cb(z);});}
function markZones(source,over=null){
 const available=optionsFor(source);
 eachZone(z=>{
  const ok=available.some(a=>matches(a,z,source));
  z.classList.toggle('drop-ok',ok);
  z.classList.toggle('drop-over',ok&&z===over);
 });
}
function aimHint(source,target){
 if(!source||!target)return '';
 const legal=optionsFor(source).some(a=>matches(a,target,source));
 if(legal)return source.kind==='hit'?'離して攻撃':source.kind==='bonus'?'離して火の共鳴':'離して使用';
 if(source.kind==='hit'&&Number(target.dataset.owner)===1-viewer
   &&scene.p[1-viewer].board.some(u=>C[u.id].tag==='g'))return '守護を先に攻撃';
 if(source.kind==='hit')return '敵ユニットか敵リーダーへ';
 if(source.kind==='bonus')return '光っている敵ユニットへ';
 return handWhy(scene,scene.p[viewer],C[scene.p[viewer].hand[source.id]],true).replace('使える：','');
}
function clearPointer(){
 if(!pointer)return;
 pointer.ghost?.remove();pointer.node.classList.remove('dragging-source');
 pointer=null;hoverId=null;
}
function chooseSource(source,event){
 const previous=select;
 select=previous?.kind===source.kind&&previous.id===source.id?null:source;
 drawView();
 if(select&&event?.detail===0)document.querySelector?.(".drop-ok")?.focus();
}
function resolveDrop(source,zone){
 const available=optionsFor(source).filter(a=>matches(a,zone,source));
 if(!available.length)return false;
 if(source.kind==='hit'||source.kind==='bonus'){apply(available[0]);return true;}
 const standard=available.find(a=>!a.e), echo=available.filter(a=>a.e);
 if(!scene.autoEcho[viewer]||!echo.length){
  if(standard){apply(standard);return true;}
  return false;
 }
 if(echo.length===1){apply(echo[0]);return true;}
 select={kind:'bonus',id:source.id,options:echo};drawView();
 // Keyboard users stay in the board rather than scrolling to a menu.
 if(!pointer)document.querySelector('.enemy .drop-ok')?.focus({preventScroll:true});
 return true;
}
function clickUnit(source,zone,event){
 if(select&&resolveDrop(select,zone))return;
 if(select&&select.kind==='hit'&&Number(zone.dataset.owner)!==viewer){el('hint').textContent=aimHint(select,zone);return;}
 if(select?.kind==='bonus'||select?.kind==='leader')return;
 if(source)chooseSource(source,event);
}
function updatePreview(source,zone){
 if(source.kind!=='hit'||!zone)return;
 const a=optionsFor(source).find(a=>matches(a,zone));
 if(!a)return;
 const hint=el('markHint');hint.hidden=false;if(el('contextRow')){el('contextRow').hidden=false;if(pointer)el('contextRow').classList.add('gesture-preview');}
 const preview=attackPreview(scene,a), echo=scene.p[viewer].echo;
 const reclaim=echo&&preview?.mine&&(preview.myMark===echo||preview.myMark==='X')
  &&actions(scene,viewer).some(a=>a.k==='play'&&a.e===echo);
 hint.textContent=description(a)+(reclaim?'｜先に印を使うとこの攻撃で拾い直せます。':'');
}
function beginPointer(e,node,source){
 if(pointer||e.button!==0||e.isPrimary===false||!optionsFor(source).length)return;
 pointer={id:e.pointerId,node,source,x:e.clientX,y:e.clientY,started:false};
}
function dropAt(x,y){return document.elementFromPoint(x,y)?.closest('[data-zone]')??null;}
document.addEventListener?.('pointermove',e=>{
 const p=pointer;if(!p||p.id!==e.pointerId)return;
 if(!p.started){
  if(Math.hypot(e.clientX-p.x,e.clientY-p.y)<7)return;
  p.started=true;select=null;el('choices').replaceChildren();
  p.ghost=p.node.cloneNode(true);p.ghost.classList.add('drag-ghost');p.ghost.removeAttribute('id');p.ghost.setAttribute('aria-hidden','true');p.ghost.tabIndex=-1;
  p.node.classList.add('dragging-source');document.body.append(p.ghost);
 }
 if(e.cancelable)e.preventDefault();
 p.ghost.style.setProperty('left',e.clientX+'px','important');p.ghost.style.setProperty('top',e.clientY+'px','important');
 const target=dropAt(e.clientX,e.clientY);
 markZones(p.source,target);
 if(target!==hoverId){
  hoverId=target;
  const hint=aimHint(p.source,target);
  if(hint)el('hint').textContent=hint;
  if(target?.classList.contains('drop-ok')&&p.source.kind==='hit'&&target.dataset.zone==='unit')updatePreview(p.source,target);
  else if(el('contextRow')?.classList.contains('gesture-preview')){el('contextRow').hidden=true;el('contextRow').classList.remove('gesture-preview');el('markHint').hidden=true;}
 }
},{passive:false});
document.addEventListener?.('pointerup',e=>{
 const p=pointer;if(!p||p.id!==e.pointerId)return;
 const candidate=p.started?dropAt(e.clientX,e.clientY):null;
 clearPointer();
 if(!p.started)return;
 if(e.cancelable)e.preventDefault();
 // A pointer drag must not also trigger a compatibility click. Mark this
 // pointer-originated event only; keyboard and subsequent clicks still work.
 suppressClick=Date.now()+350;
 if(!resolveDrop(p.source,candidate)){const why=aimHint(p.source,candidate);select=p.source.kind==='bonus'?p.source:null;drawView();if(why)el('hint').textContent=why;}
});
let suppressClick=0;
document.addEventListener?.('pointerdown',()=>{suppressClick=0;},{capture:true});
document.addEventListener?.('click',e=>{
 if(e.detail>0&&Date.now()<suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=0;}
},{capture:true});
document.addEventListener?.('pointercancel',()=>{if(pointer){clearPointer();select=null;drawView();}});
document.addEventListener?.('keydown',e=>{if(e.key==='Escape'&&(select||pointer)){clearPointer();select=null;drawView();}});
function drawView(){
 if(!scene||viewer===null)return;const s=scene,p=s.p[viewer],d=s.pending[0],entries=actions(s,viewer);
 const status=el('status');status.dataset.turn=s.win!==null?'end':s.cur===viewer?'own':'enemy';status.textContent=s.win!==null?(s.trial==='reclaim'?(s.win===0?'課題クリア':'課題失敗'):s.local?who(s,s.win)+'の勝利':s.win===0?'勝利':'敗北'):'第'+(1+Math.floor(s.t/2))+'ラウンド｜'+(who(s,s.cur)+'のターン');
 const goal=s.trial==='reclaim'?'課題 C：このターン中に体力を1から5まで回復。':s.trial==='spend'?'課題 B：このターン中に敵リーダーを倒す。':s.trial?'課題 A：次の自ターン終了までに勝つ。敵の次の手は火の粉→門番。':'';
 el('hint').textContent=s.win!==null?'':d?.i===viewer?'倒れたユニットの残響を選んでください。':select?.kind==='leader'?'光っている手札を選ぶと、このターン速攻。Escで取消。':select?.kind==='bonus'?'火の共鳴：光った相手ユニットを選択。':select?'光っている場やカードを選択。':goal|| (s.cur!==viewer?'相手がプレイ中…':'');
 el('board').replaceChildren(...[1-viewer,viewer].map(i=>{
  const o=s.p[i], own=viewer===i, box=document.createElement('section');box.className='field '+(own?'own':'enemy');box.dataset.owner=i;
  const head=document.createElement('div');head.className='field-head';
  const skin=s.skins[i],hp=Math.max(0,o.hp),side=own?'あなた':'相手',ability=abilityOf(o.leaderClass);
  const title=btn('',()=>{if(select&&!resolveDrop(select,title)){const why=aimHint(select,title);if(why)el('hint').textContent=why;}},'leader');
  title.dataset.zone='leader';title.dataset.owner=i;title.dataset.skin=skin;
  title.setAttribute('aria-label',side+'のリーダー '+skins[skin]+'、体力 '+hp);
  if(typeof LEADER_ART!=='undefined'&&LEADER_ART[skin])title.style.setProperty('--portrait','url('+LEADER_ART[skin]+')');
  const leaderName=document.createElement('span');leaderName.className='leader-name';leaderName.textContent=s.local?who(s,i)+(own?'（あなた）':''):side;
  if(ability)leaderName.append(textSpan('leader-class',ability.className));
  const leaderHP=document.createElement('span');leaderHP.className='leader-hp';leaderHP.textContent='♡ '+hp;
  const fxSkin=textSpan('skin-motif','');fxSkin.setAttribute('aria-hidden','true');
  const meter=textSpan('leader-meter','');meter.setAttribute('aria-hidden','true');meter.style.setProperty('--hp-percent',Math.min(hp*5,100)+'%');meter.append(document.createElement('i'));
  title.append(fxSkin,meter,leaderName,leaderHP);
  const meta=document.createElement('span');meta.className='muted match-meta';
  meta.append(textSpan('mana-line','マナ '+o.mana+'/'+o.max));
  const crystals=textSpan('mana-crystals','');crystals.setAttribute('aria-hidden','true');
  for(let j=0;j<Math.max(o.max,o.mana);j++){
   const orb=document.createElement('i');orb.dataset.lit=j<o.mana;orb.dataset.extra=j>=o.max;crystals.append(orb);
  }
  meta.append(crystals,textSpan('deck-line','山札 '+o.draw.length+'｜手札 '+o.hand.length));
  const markCell=document.createElement('div');markCell.className='mark-cell';
  const badge=document.createElement('span');badge.className='badge';badge.dataset.mark=o.echo;
  badge.textContent=o.echo?'印：'+markName[o.echo]:'印なし';markCell.append(badge);
  if(own){
   const toggle=btn(s.autoEcho[i]?'印を使う':'印を温存',()=>{
    s.autoEcho[i]=!s.autoEcho[i];select=null;drawView();document.querySelector('.echo-toggle')?.focus({preventScroll:true});
   },'echo-toggle');
   toggle.title='初期設定：印を温存。押して切替。効果に有効な対象がない場合は消費しません。';toggle.setAttribute('aria-label','印を自動で使う');toggle.setAttribute('aria-pressed',String(s.autoEcho[i]));markCell.append(toggle);
  }
  if(ability){
   if(own){
    const legal=entries.filter(a=>a.k==='leader'), selecting=select?.kind==='leader';
    const why=abilityWhy(s,o,ability,legal.length>0);
    const button=btn(selecting?'選択を取消':o.leaderUsed?'能力 使用済':ability.name+' '+ability.cost,()=>{
     if(selecting){select=null;drawView();document.querySelector('.own .leader-ability')?.focus({preventScroll:true});return;}
     if(!legal.length){inspectLeader(ability,why);el('hint').textContent=ability.name+'：'+(typeof leaderUnavailable==='function'?leaderUnavailable(s,i)||why:why);return;}
     if(legal.some(a=>Number.isInteger(a.h))){
      select={kind:'leader'};drawView();document.querySelector('#hand [data-leader-target]')?.focus({preventScroll:true});return;
     }
     apply(legal[0]);
    },'leader-ability');
    button.dataset.owner=i;button.setAttribute('aria-pressed',String(selecting));button.dataset.available=String(legal.length>0);button.dataset.active=String(selecting);
    button.title=ability.name+'：'+ability.desc;button.setAttribute('aria-label',ability.name+'、'+ability.cost+'マナ、'+why);
    if(!legal.length)button.setAttribute('aria-disabled','true');
    button.addEventListener('focus',()=>inspectLeader(ability,why));
    button.addEventListener('pointerenter',e=>{if(!pointer&&e.pointerType!=='touch')inspectLeader(ability,why);});
    markCell.append(button,textSpan('leader-ability-state',selecting?'手札に付与':why));
   }else{
    const foe=textSpan('leader-ability-state',o.leaderUsed?'能力 使用済':'能力 未使用');
    foe.title=ability.name+'：'+ability.desc;foe.setAttribute('aria-label',foe.title+'、'+foe.textContent);markCell.append(foe);
   }
  }
  head.append(markCell,title,meta);
  const line=document.createElement('div');line.className='lineup';line.dataset.owner=i;
  if(own){line.dataset.zone='field';line.tabIndex=0;line.setAttribute('role','region');line.setAttribute('aria-label','自分の場に召喚・使用');
   line.addEventListener('click',e=>{if(e.target!==line&&!e.target?.classList?.contains('empty'))return;if(select)resolveDrop(select,line);});
   line.addEventListener('keydown',e=>{if(e.target===line&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(select)resolveDrop(select,line);}});
  }
  const slots=textSpan('slot-pill',o.board.length+'/5');slots.setAttribute('aria-label','場 '+o.board.length+'/5体');line.append(slots);
  if(!o.board.length){const empty=document.createElement('p');empty.className='empty';empty.textContent=own?'ここに手札を置く':'相手のユニットなし';line.append(empty);}
  for(const u of o.board){
   const source=own&&entries.some(a=>a.k==='hit'&&a.uid===u.uid)?{kind:'hit',id:u.uid}:null;
   const stats=(C[u.id].a+u.buff)+'/'+u.hp,guard=C[u.id].tag==='g';
   const condition=own?(source?'攻撃できる':s.win!==null?'対戦終了':s.pending.length?'先に残響を選択':s.cur!==viewer?'相手のターン':'このターンは攻撃不可'):(guard?'守護：このユニットを先に攻撃':'敵ユニット');
   const card=mkCard(u.id,e=>{show();clickUnit(source,card,e);},stats,select?.kind==='hit'&&select.id===u.uid);
   const show=inspectCard(card,u.id,condition,stats);
   if(guard||source)card.querySelector?.('.card-top')?.append(textSpan('unit-state',guard?'守護':'攻撃可'));
   card.dataset.guard=String(guard);card.dataset.ready=String(!!source);
   card.dataset.zone='unit';card.dataset.owner=i;card.dataset.uid=u.uid;
   if(source&&select?.kind!=='leader'){card.dataset.source='hit';card.classList.add('active-source');card.addEventListener('pointerdown',e=>beginPointer(e,card,source));}
   card.addEventListener('pointerenter',()=>{if(!pointer&&select?.kind==='hit')updatePreview(select,card);});line.append(card);
  }
  box.append(head,line);return box;
 }));
 if(el('handCount'))el('handCount').textContent=p.hand.length+' 枚';
 el('hand').replaceChildren(...(p.hand.length?p.hand.map((id,index)=>{
  const source=select?.kind==='bonus'&&select.id===index?select:{kind:'play',id:index}, playable=entries.some(a=>a.k==='play'&&a.h===index);
  const leaderTarget=select?.kind==='leader'?entries.find(a=>a.k==='leader'&&a.h===index):null;
  const granted=p.rushHand===index;
  const why=leaderTarget?'能力の対象：選ぶとこのターン速攻':select?.kind==='leader'?'このカードは能力の対象外':handWhy(s,p,C[id],playable)+(granted?'｜このターン速攻':'');
  const card=mkCard(id,e=>{show();if(leaderTarget){apply(leaderTarget);return;}if(select?.kind==='leader'){el('hint').textContent=why;return;}if(playable)chooseSource(source,e);else el('hint').textContent=why;},'',(select?.kind==='play'||select?.kind==='bonus')&&select.id===index), offset=index-(p.hand.length-1)/2;
  const show=inspectCard(card,id,why);
  card.classList.add('hand-card');card.dataset.playable=String(playable);card.dataset.handIndex=index;
  if(leaderTarget)card.dataset.leaderTarget='true';
  if(granted){card.dataset.grantedRush='true';const tag=card.querySelector?.('.type-chip');if(tag)tag.textContent='速攻付与';}
  if(!playable&&!leaderTarget)card.querySelector?.('.card-bottom')?.append(textSpan('disabled-note',why));
  const span=offset/Math.max(1,(p.hand.length-1)/2);
  card.style.setProperty?.('--fan-fraction',String(.5+span*Math.min(.5,.18*(p.hand.length-1))));
  card.style.setProperty?.('--fan-drop',(12*span*span)+'px');
  card.style.setProperty?.('--angle',(span*9)+'deg');
  card.style.setProperty?.('--layer',String(index+1));
  if(playable&&select?.kind!=='leader'){card.dataset.source='play';card.addEventListener('pointerdown',e=>beginPointer(e,card,source));}return card;
 }):[textSpan('hand-empty','手札なし')]));
 const choices=el('choices'),markHint=el('markHint');choices.replaceChildren();
 markHint.hidden=true;markHint.textContent='';if(el('contextRow'))el('contextRow').classList.remove('gesture-preview');
 if(d?.i===viewer&&s.win===null){
  markHint.hidden=false;
  markHint.textContent=d.name+'が倒れました。'+(p.echo?'いまの印は「'+markName[p.echo]+'」。印は1枠です。':'印の枠は空いています。');
  const marks=d.mark==='X'?['F','B']:[d.mark];
  for(const e of marks){
   const message=p.echo===e?markName[e]+'のまま（増えない）':p.echo?markName[p.echo]+' → '+markName[e]+'に上書き':markName[e]+'の印を保存';
   choices.append(btn(message,()=>finishMark(s,e),'primary'));
  }
  choices.append(btn(p.echo?'新しい印を取らない':'印を取らない',()=>finishMark(s,'')));
 }else if(select?.kind==='bonus'){
  markZones(select);
  markHint.hidden=false;
  markHint.textContent='火の共鳴：光った相手ユニットに札を重ねるか、対象を選択。Escで取り消し。';
 }else if(select?.kind==='leader'){
  if(el('inspectName'))inspectLeader(abilityOf(p.leaderClass),'対象の手札を選んでください。');
 }else if(select){
  markZones(select);
  if(select.kind==='hit'){
   const again=p.echo&&optionsFor(select).some(a=>{const q=attackPreview(s,a);return q?.myMark&&(q.myMark===p.echo||q.myMark==='X');});
   if(again&&entries.some(a=>a.k==='play'&&a.e===p.echo)){markHint.hidden=false;markHint.textContent='先に印を使うと、この攻撃で拾い直せる場合があります。';}
  }
 }
 if(el('contextRow'))el('contextRow').hidden=markHint.hidden&&!choices.childElementCount;
 if(el('lastAction'))el('lastAction').textContent=s.log[0]??'対戦開始';
 if(!select)inspect(null);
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
 let markFrame;
 while(s.win===null&&s.pending[0]?.i===1){const d=s.pending[0],p=s.p[1];markFrame??=fx('capture',s,viewer);chooseMark(s,d.mark==='X'?(p.hp<=14?'B':'F'):p.echo==='F'&&d.mark==='B'&&p.hp>15?'':d.mark);}
 drawView();
 if(markFrame)fx('mark',markFrame,s,viewer);
 if(s.win!==null||s.pending.length||s.cur===0)return;
 setTimeout(()=>{
  if(gen!==generation||s!==scene||s.cur!==1||s.pending.length||s.win!==null)return;
  const a=pick(s),frame=fx('capture',s,viewer);
  if(a){if(!use(s,a))return;drawView();fx('play',frame,s,viewer,a);}
  else{if(!end(s))return;drawView();fx('turn',frame,s,viewer);}
  pump();
 },180);
}
document.querySelectorAll('[data-starter]').forEach(x=>x.addEventListener('click',()=>preset(x.dataset.starter)));
el('editor').addEventListener('change',()=>{deckCount=decks[Number(el('editor').value)];showShare('');deckView();});
function collapseSetup(){if(el('setup'))el('setup').open=false;document.body?.classList.add('match-open');}
function newGame(local){
 const me=expand(decks[0]),other=local?expand(decks[1]):starter(el('opponent').value);
 if(me.length!==20||other.length!==20)return;collapseSetup();
 clearPointer();select=null;generation++;selected.clear();scene=create(me,other,Number(el('first').value));scene.local=local;setMatchOptions(el('opponent').value);initReview();concealNote();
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
el('end').addEventListener('click',()=>{const frame=fx('capture',scene,viewer);if(end(scene)){select=null;pump();fx('turn',frame,scene,viewer);}});
function openTrial(mode){collapseSetup();clearPointer();select=null;generation++;scene=challenge(mode);setMatchOptions('月の鐘楼');initReview();concealNote();viewer=0;openingPlayer=null;handoffTo=null;el('handoff').hidden=true;el('opening').hidden=true;el('builder').open=false;el('game').hidden=false;pump();}
el('challenge').addEventListener('click',()=>openTrial('save'));
el('challengeSpend').addEventListener('click',()=>openTrial('spend'));
el('challengeReclaim').addEventListener('click',()=>openTrial('reclaim'));
function matchText(withNotes){
 if(!scene||withNotes&&scene.win===null)return null;
 const lines=['残響 TCG v0.15',scene.local?'同じ端末で2人対戦':scene.trial?'練習問題':'CPU対戦',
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

