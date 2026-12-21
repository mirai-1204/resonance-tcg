
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const timers=[];
class E{
 constructor(tag=""){this.tag=tag;this.children=[];this.events={};this.style={};this.hidden=false;this.disabled=false;this.value="";this.dataset={};this.classList={add:()=>{}};}
 append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}
 setAttribute(k,x){if(k==='aria-label')this.name=x;}
 addEventListener(k,v){(this.events[k]??=[]).push(v);}
 click(){if(!this.disabled)for(const fn of this.events.click??[])fn({stopImmediatePropagation(){}});}
}
const ids=Object.fromEntries(['opponent','first','deckcount','deck','start','builder','status','hint','game','board','hand','choices','coin','end','log','opening','initialHand','keep','challenge','challengeSpend','challengeReclaim','logDownload','openingWho','local','editor','handoff','handoffWho','handoffGo','noteInput','notePanel','reviewDownload','reviewHint','deckCode','shareStatus','makeCode','loadCode','markHint'].map(x=>[x,new E(x)]));
ids.opponent.value='月の鐘楼';ids.first.value='0';const s=[new E(),new E(),new E()];s[0].dataset.starter='灰の炉';s[1].dataset.starter='月の鐘楼';s[2].dataset.starter='葬鐘の回廊';
const doc={getElementById:x=>ids[x],createElement:t=>new E(t),createTextNode:x=>x,querySelectorAll:()=>s};
let html=fs.readFileSync('Resonance-TCG-v0.11.html','utf8');
const ctx=vm.createContext({document:doc,structuredClone,setTimeout:x=>timers.push(x),Math:Object.assign(Object.create(Math),{random:()=>.999}),console});
for(const js of Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)))vm.runInContext(js[1],ctx);
assert.equal(vm.runInContext('Object.keys(ART).length',ctx),5);
assert.match(ids.deckcount.textContent,/20\/20/);assert.equal(ids.deck.children.length,20);
ids.deck.children[0].children[1].children[0].click();assert.equal(ids.start.disabled,true);
ids.deck.children[10].children[1].children[2].click();assert.equal(ids.start.disabled,false);
ids.start.click();assert.equal(ids.opening.hidden,false);ids.initialHand.children[1].click();ids.initialHand.children[2].click();ids.initialHand.children[0].click();assert.match(ids.keep.textContent,/2枚/);ids.keep.click();assert.equal(ids.game.hidden,false);assert.match(ids.status.textContent,/あなたのターン/);
ids.hand.children.find(x=>!x.disabled).click();ids.choices.children[0].click();assert.match(ids.log.children[0].textContent,/あなた/);
ids.end.click();for(let n=0;timers.length&&n<30;n++)timers.shift()();assert.match(ids.status.textContent,/あなたのターン/);assert.equal(ids.hand.children.length,3);
ids.first.value="1";ids.start.click();ids.keep.click();for(let n=0;timers.length&&n<30;n++)timers.shift()();assert.match(ids.status.textContent,/あなたのターン/);assert.equal(ids.coin.hidden,false);ids.coin.click();assert.equal(ids.coin.hidden,true);
console.log('HTML event smoke: five art assets and selectable mulligan, mixed deck 20-card rule, play, CPU turn, second-player coin all pass');


ids.challenge.click();assert.equal(ids.opening.hidden,true);assert.match(ids.hint.textContent,/課題/);assert.match(ids.status.textContent,/第4/);console.log('Puzzle opens, deck builder and standard CPU still work');
ids.challengeSpend.click();assert.match(ids.hint.textContent,/課題 B/);assert.equal(ids.hand.children.length,1);ids.hand.children[0].click();ids.choices.children[1].click();assert.match(ids.log.children[0].textContent,/火の共鳴/);console.log('Puzzle B opens and Fire action is selectable from hand');

ids.local.click(); assert.equal(ids.handoff.hidden,false); assert.equal(ids.opening.hidden,true);
ids.handoffGo.click();assert.match(ids.openingWho.textContent,/P1/);ids.keep.click();assert.equal(ids.initialHand.children.length,0);
ids.handoffGo.click();assert.match(ids.openingWho.textContent,/P2/);ids.keep.click();
assert.equal(ids.handoff.hidden,true);assert.match(ids.status.textContent,/P2のターン/);
assert.equal(ids.hand.children.length,3);
ids.end.click();assert.equal(ids.game.hidden,true);assert.equal(ids.hand.children.length,0);assert.equal(ids.handoff.hidden,false);
ids.handoffGo.click();assert.match(ids.status.textContent,/P1のターン/);assert.equal(timers.length,0);
vm.runInContext("Object.assign(scene.p[1],{board:[{id:0,uid:70,hp:1,ready:false,buff:0}]});Object.assign(scene.p[0],{board:[{id:3,uid:71,hp:5,ready:true,buff:0}]});pump()",ctx);
ids.board.children[1].children[2].children[0].click();ids.choices.children[1].click();
assert.equal(ids.handoff.hidden,false);assert.match(ids.handoffWho.textContent,/2/);assert.equal(ids.hand.children.length,0);
ids.handoffGo.click();assert.match(ids.choices.children[0].textContent,/火の印/);ids.choices.children[0].click();
assert.equal(ids.game.hidden,true);assert.match(ids.handoffWho.textContent,/1/);ids.handoffGo.click();
assert.match(ids.status.textContent,/P1のターン/);assert.equal(vm.runInContext('scene.p[1].echo',ctx),'F');
console.log('Local: hidden hands at opening/turn transfers, independent mulligans, death mark owner and return worked');

const privateText='次の門番は騎士で抜けたい';
ids.noteInput.value=privateText;ids.noteInput.events.input[0]();
assert.equal(vm.runInContext('scene.notes.size',ctx),1);
assert.equal(ids.reviewDownload.hidden,true);assert.equal(vm.runInContext('matchText(true)',ctx),null);
ids.end.click();assert.equal(ids.noteInput.value,'');ids.handoffGo.click();assert.equal(ids.noteInput.value,'');
ids.noteInput.value='小鬼を守りたい';ids.noteInput.events.input[0]();
vm.runInContext('scene.win=1;pump()',ctx);assert.equal(ids.reviewDownload.hidden,false);
assert.ok(!vm.runInContext('matchText(false)',ctx).includes(privateText));assert.match(vm.runInContext('matchText(true)',ctx),/次の門番は騎士で抜けたい[\s\S]*小鬼を守りたい/);
vm.runInContext("for(let n=0;n<60;n++)log(scene,'テスト'+n)",ctx);
assert.equal(vm.runInContext('scene.log.length',ctx),48);assert.match(vm.runInContext('matchText(false)',ctx),/テスト0[\s\S]*テスト59/);
ids.challenge.click();assert.equal(vm.runInContext('scene.notes.size',ctx),0);
console.log('Review: per-player notes concealed, no notes in public export, both after finish, full history and reset verified');

s[2].click();assert.equal(vm.runInContext('decks[0][6]',ctx),2);assert.equal(vm.runInContext('decks[0][5]',ctx),0);
assert.match(ids.deckcount.textContent,/20\/20/);ids.opponent.value='葬鐘の回廊';ids.first.value='0';
ids.start.click();assert.equal(vm.runInContext('scene.p[1].hand.includes(1)',ctx),true);ids.keep.click();
assert.equal(vm.runInContext('scene.p[1].hand.length+scene.p[1].draw.length',ctx),20);
console.log('Third 20-card starter works as player preset and CPU opponent');

ids.makeCode.click();assert.match(ids.deckCode.value,/^R1-[012]{20}$/);
const exported=ids.deckCode.value, running=vm.runInContext('JSON.stringify(scene.p[0].draw)',ctx);
ids.editor.value='1';ids.editor.events.change[0]();
const before=vm.runInContext('decks[1].join("")',ctx);
ids.deckCode.value='R1-22222222222222222222';ids.loadCode.click();
assert.equal(vm.runInContext('decks[1].join("")',ctx),before);
ids.deckCode.value=' '+exported.toLowerCase()+' ';ids.loadCode.click();
assert.equal(vm.runInContext('codeDeck(decks[1])',ctx),exported);
assert.equal(vm.runInContext('JSON.stringify(scene.p[0].draw)',ctx),running);
assert.match(ids.shareStatus.textContent,/P2/);
console.log('Deck-code export, case/whitespace handling, wrong counts rejection, P2 import and active game isolation pass');

vm.runInContext("scene=challenge();initReview();viewer=0;scene.p[0].echo='B';scene.p[0].hand=[13];pump()",ctx);
ids.board.children[1].children[2].children[0].click();
assert.match(ids.markHint.textContent,/先に共鳴で使ってから拾い直す/);
assert.match(ids.choices.children[0].textContent,/自分.*倒れる.*印：鐘.*相手が倒れる/);
ids.choices.children[0].click();assert.match(ids.choices.children[0].textContent,/増えない/);
ids.choices.children[0].click();assert.equal(ids.markHint.hidden,true);
vm.runInContext("scene=challenge();initReview();viewer=0;scene.p[0].hand=[13];pump()",ctx);
ids.board.children[1].children[2].children[0].click();
assert.equal(ids.markHint.hidden,true);ids.choices.children[0].click();assert.match(ids.choices.children[0].textContent,/火 → 鐘に上書き/);
assert.match(ids.choices.children[1].textContent,/取らない/);
console.log('Mark occupancy, exact combat preview, same-mark timing note and overwrite choices pass');

ids.challengeReclaim.click();assert.match(ids.hint.textContent,/体力を1から5/);
ids.board.children[1].children[2].children[0].click();
assert.match(ids.markHint.textContent,/先に共鳴/);
ids.hand.children[0].click();ids.choices.children[1].click();
ids.board.children[1].children[2].children[0].click();ids.choices.children[1].click();
assert.match(ids.choices.children[0].textContent,/鐘の印を保存/);ids.choices.children[0].click();
ids.hand.children[0].click();ids.choices.children[1].click();
assert.match(ids.status.textContent,/課題クリア/);
console.log('Puzzle C controls guide using, regaining, and reusing a single Bell');
