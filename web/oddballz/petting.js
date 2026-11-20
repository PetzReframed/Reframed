import {queueOddballzEvent,resetNullLook,setOddballzGlobal,setupOddballzTargetAction} from './states.js';
import {oddballzCreaturePetRegion} from './creature.js';
import {clearOddballzScript,lookAtPoint,playOddballzAction,playOddballzEmotionAnimation,stepOddballzScript} from './script.js';
import {oddballzCursorIdle} from './cursor.js';
import {refreshOddballzPettingSound} from './cat-sound.js';
const signedWord=value=>(value<<16)>>16;

// 1160:022b..0306. 11d8:4672 and 4676 are FLOAT 30 and 5.
export function initializeOddballzActivePetting(w){
 const {cat}=w;
 cat.field93a3=0;cat.field93fd=-1;cat.field93ff=-1;
 cat.field9453=10;
 cat.field9453=(Math.trunc((30-cat.field9453)/30*5)+1)*2;
 cat.field93e7=0;cat.field973f=-1;
 if(w.random.next()%101<30){
  const choices=[0x27,0x26,0x13];
  playOddballzEmotionAnimation(cat,choices[w.random.next()%3]);
 }
 cat.field94e1=0;cat.field94df=1;
}

// +464, 1160:1b41. -1 in the saved x alone is the initial sentinel.
export function oddballzPettingDistance(w){
 const {cat}=w;
 if(cat.field93fd===-1)return 1;
 const point=w.resolveSprite(5).middle;
 const dx=signedWord(point.x-cat.field93fd),dy=signedWord(point.y-cat.field93ff);
 return signedWord(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
}

// +46c, 1160:1ef0. The first cursor point and Cat rectangle are snapshots.
// The distance virtual then independently resolves the Cursor, before button history.
export function oddballzPettingContactBroken(w){
 const {left,top,right,bottom}=w.cat.being.rect;
 const {x,y}=w.resolveSprite(5).middle;
 const distance=oddballzPettingDistance(w);
 let held=false;
 for(let i=0;i<4;i++)held=held||w.shell.left[i]!==0;
 return !distance||!held||x<signedWord(left-10)||x>signedWord(right+10)||y<signedWord(top-10)||y>signedWord(bottom+10);
}
// Cat +448, 1160:1787. The later petting states read the same 40 words.
function recordContact(cat,value){
 cat.pettingHistory.copyWithin(1,0,39);cat.pettingHistory[0]=value;
}
// +458, 1160:1905. Slider 3 sets the number of recent responses to compare.
function repeatedPettingContact(w){
 const history=w.cat.pettingHistory;
 const count=4+Math.trunc(w.cat.sliders[3].value*6/100);
 for(let i=1;i<count;i++)if(history[i]!==history[i-1])return false;
 return history[0]!==5||w.random.next()%101<5;
}

// 1160:0336..0537. The second emotion chance is read only if the first
// response did not play. Long sessions can also queue event 17 or enter global 8.
function activePettingEmotion(w,changeGlobal){
 const {cat}=w,draw=()=>w.random.next(),roll=()=>draw()%101;
 let played=false;
 if(w.shell.left[0]){
  const contact=cat.pettingHistory[0];
  if(contact>=2&&contact<=5&&roll()<(contact===2?10:contact===3?20:30)){
   const emotions=contact===2?[16]:contact===3?[16,46]:contact===4?[16,46,47]:[46,47];
   playOddballzEmotionAnimation(cat,emotions.length===1?16:emotions[draw()%emotions.length]);played=true;
   if((contact===4&&cat.field94e3>560)||(contact===5&&cat.field94e3>630)){
    if(roll()<(contact===4?1:20)&&w.shell.left[0])queueOddballzEvent(cat,17);
    else if(roll()<(contact===4?1:10)){cat.field9455=1;changeGlobal(8);return true;}
   }
  }
 }
 if(!played&&roll()<2)playOddballzEmotionAnimation(cat,[19,6,27][draw()%3]);
 return false;
}

function varyPettingGaze(w){
 const {cat}=w,{sprite,body}=cat.being,banks=sprite.fudgers;
 const level=cat.field9453,roll=()=>w.random.next()%101;
 const eyes=target=>{banks[7].setTarget(target);banks[6].setTarget(target);};
 const rate=value=>{banks[7].setRate(value);banks[6].setRate(value);};
 if(roll()<level*2){eyes(50);banks[9].setTarget(level);banks[8].setTarget(level);}
 else if(roll()<level&&cat.pettingHistory[0]!==2)eyes(100);
 else if(roll()<level)eyes(20);
 else if(roll()<level&&repeatedPettingContact(w)){
  if(roll()<level*2)resetNullLook(sprite,body);
  else if(roll()<level*2)lookOddballzForward(cat);
  else lookAtPettingCursor(w,2000);
 }else if(roll()<level&&cat.pettingHistory[5]!==0){
  resetNullLook(sprite,body);
  const x=w.random.next()%(w.shell.width||1),y=w.random.next()%(w.shell.height||1);
  lookAtPoint(sprite,body,{x,y});
 }else if(roll()<level)rate(10000);
 else if(roll()<level)rate(4000);
}

// Local 0x30, Cat +434 = 1160:021d. The cursor sample near the end of an
// action waits until fewer than five interpreter words remain.
export function stepOddballzActivePetting(w,enter,leave,changeLocal,changeGlobal=next=>setOddballzGlobal(w,next)){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter)initializeOddballzActivePetting(w);
 if(leave)return;
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 cat.field94e1=signedWord(cat.field94e1+1);cat.field94e3=signedWord(cat.field94e3+1);
 if(activePettingEmotion(w,changeGlobal))return;
 varyPettingGaze(w);
 const stack=sprite.levels[sprite.level];
 if(signedWord(stack.top-stack.pos)<5&&cat.field93a3===1){
  const {x,y}=w.resolveSprite(5).middle;
  cat.field93fd=x;cat.field93ff=y;cat.field93a3=0;
 }
 if(oddballzCursorIdle(w.hand)&&cat.field973f!==-1&&!oddballzPettingContactBroken(w))w.cursorRun(cat.field973f,1);
 if(!(answer&1))return;
 const distance=oddballzPettingDistance(w),region=oddballzCreaturePetRegion(cat.being,w.shell);
 if(cat.pettingHistory[3])refreshOddballzPettingSound(w);
 if(cat.pettingHistory[0]===2&&w.random.next()%101<30&&
    (region===1||region===2||region===5||region===6||region===7)&&respondOddballzPettingRegion(w,region,changeLocal))return;
 const broken=oddballzPettingContactBroken(w);
 if(broken&&w.random.next()%101<20){changeLocal(0x31);return;}
 continueActivePetting(w,region,distance,broken,changeLocal,changeGlobal);
}

// 1160:0b78..0fbd: the initial positive response (history word 2).
function choosePettingAction(w,region,distance,play,changeGlobal){
 const {cat}=w,roll=()=>w.random.next()%101;
 const threshold=signedWord(cat.field9453*5),pose=cat.being.sprite.current;
 const short=distance<10;
 if(!region)play(0xd8);
 else if(cat.field93e7<5&&w.retail&&[0x79,0x40,0x77,0x18].includes(pose)){
  if(pose===0x18)play(0xef);
  else{
   const pair=pose===0x79?[0xbd,0xbb]:pose===0x40?[0xc8,0xc7]:[0xc0,0xbf];
   play(pair[short?0:1]);if(!short)cat.field973f=12;
  }
 }else if(region===3&&roll()<threshold&&w.retail){
  cat.field973f=12;play(short?0x10e:0x10d);
 }else if(region===4&&roll()<threshold){
  cat.field973f=15;play(short?0xd3:0xd2);
 }else if(region===9&&w.retail&&roll()<threshold)play(short?0x27a:0xe7);
 else if(roll()<10){play(w.retail?0x253:699);cat.field973f=12;}
 else if(distance<31||!w.retail){
  if(distance>=11&&roll()<threshold){cat.field973f=12;play(0xca);}
  else play(0xcb);
 }else{
  cat.field973f=12;
  if(roll()<Math.trunc(cat.sliders[2].value/5)){
   const disposition=pettingDisposition(cat,w.random);
   if(disposition===2){cat.targetType=5;changeGlobal(17);return true;}
   if(disposition===3){play(0xe0);lookAtPettingCursor(w,2500);play(w.random.next()%2===0?0x6d:0x261);}
   if(disposition===4){playOddballzEmotionAnimation(cat,8);play(0xce);}
  }else play(roll()<50?0x33:0x32);
 }
 return false;
}

// 1160:0a3d..11b6: admit another contact, update the real slider and
// action stacks, then publish the next animation frame synchronously.
function continueActivePetting(w,region,distance,broken,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being,roll=()=>w.random.next()%101;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 cat.field93a3=1;cat.sliders[11].add(3);
 if(repeatedPettingContact(w)&&w.retail){
  recordContact(cat,signedWord(cat.pettingHistory[0]+1));
  if(!w.legacyCreatureStage)w.resolveSprite(30).showTip(0x2365);
 }else recordContact(cat,cat.pettingHistory[0]);
 cat.field973f=7;
 switch(cat.pettingHistory[0]){
  case 2:
   if(choosePettingAction(w,region,distance,play,changeGlobal))return;
   break;
  case 3:
   if(broken)play(0x70);
   else if(distance<10)play(0xc8);
   else if(distance<30){cat.field973f=12;play(0xc7);}
   break;
  case 4:case 5:
   if(broken)play(0xea);
   else if(distance<10){
    if(roll()<10)cat.field94df=Number(!cat.field94df);
    if(cat.field94df)play(0x35f);
    if(roll()<50)play(0xe4);
    else play(cat.pettingHistory[0]===5?0x9b:0xe3);
   }else if(distance<30){cat.field973f=12;play(0x35f);cat.field94df=1;}
   break;
  case 6:cat.field973f=12;changeLocal(0x32);return;
 }
 w.cursorReset(1);if(!broken)w.cursorRun(cat.field973f,1);
 cat.field93e7=signedWord(cat.field93e7+1);
 stepOddballzScript(sprite,body);w.afterScript();
}
// Cat +408(1), 10b8:0973. The final draw can replace any of the three outcomes.
function pettingDisposition(cat,random){
 const slider=i=>cat.sliders[i].value;
 let result=2;
 if(slider(7)<50){
  result=3;
  if((slider(2)<50||slider(3)<50)&&random.next()%101>=10)result=4;
 }
 if(random.next()%101<10)result=random.next()%3+2;
 return result;
}

// Cat +468, 1160:1bc5. Returns whether a local transition was issued.
const upsetActions={1:0xd7,2:0xf1,5:0x252,6:0x138};
export function respondOddballzPettingRegion(w,region,changeLocal){
 const {cat,random}=w,{sprite,body}=cat.being;
 if(!w.retail)region=8;
 const play=action=>playOddballzAction(sprite,action,-1,body);
 if(region===7||upsetActions[region]!==undefined){
  recordContact(cat,1);clearOddballzScript(sprite,1,body);
  if(region!==7)play(upsetActions[region]);
  else{
   const disposition=pettingDisposition(cat,random);
   if(disposition===2){play(0xdd);play(random.next()%2===1?0xb9:8);}
   else if(disposition===3)play(0x6d);
   else if(disposition===4){playOddballzEmotionAnimation(cat,0x18);play(0xd8);}
  }
  changeLocal(0x33);return 1;
 }
 if(cat.sm.state!==0x2f)return 0;
 if(cat.field9457)recordContact(cat,3);
 else{
  recordContact(cat,2);
  if([0x85,0xab,0xa9].includes(sprite.current))play(0xf3);
 }
 cat.field9457=0;changeLocal(0x30);return 1;
}

export function resetOddballzCatEyelids(banks){
 for(const i of [6,7,8,9])banks[i].reset();
 banks[7].setTarget(20);banks[6].setTarget(20);banks[9].setTarget(0);banks[8].setTarget(0);
}

// 1068:845d, +c0(1,5,rate). The tracked owner is read at the tail of each
// interpreter update after the current frame has been selected.
function lookAtPettingCursor(w,rate){
 lookAtOddballzSprite(w,5,rate);
}

export function lookAtOddballzSprite(w,type,rate,resolve=null){
 const {sprite,body}=w.cat.being;
 sprite.acuteness=sprite.acutenessDefault;body.state[0x2f]=1;body.state[0x20]=0;
 sprite.trackMode=0;sprite.fudgers[3].setRate(rate);sprite.fudgers[4].setRate(rate);
 sprite.lookSprite=resolve?resolve(type):w.resolveSprite(type);
}

// +454, 1160:18a0.
export function lookOddballzForward(cat){
 const {sprite,body}=cat.being;
 resetNullLook(sprite,body);
 sprite.fudgers[3].setTarget(signedWord(-body.state[9]));sprite.fudgers[4].setTarget(0);
}

function pettingReleaseEmotion(w){
 const {cat}=w;
 if(cat.sliders[11].value<50||w.random.next()%101>=cat.sliders[11].value-50)return false;
 cat.field9273=0xf8;cat.field9295=-1;
 return true;
}

// Local 0x31, Cat +438 = 1160:11f4. The source remembers the initial
// history word while the most recent contact count winds down on each completion.
export function stepOddballzMayEndPetting(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  cat.field9451=cat.pettingHistory[0];lookAtPettingCursor(w,3000);
  sprite.fudgers[7].setTarget(0);sprite.fudgers[6].setTarget(0);
 }
 if(leave){resetNullLook(sprite,body);return;}
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(w.random.next()%101<6){
  const emotion=[0x13,1,4][w.random.next()%3]??0x13;
  playOddballzEmotionAnimation(cat,emotion);
 }
 if(!(answer&1))return;
 const distance=cat.field93fd===-1||cat.field93ff===-1?0:oddballzPettingDistance(w);
 const region=oddballzCreaturePetRegion(cat.being,w.shell);
 if(region&&distance&&w.shell.left[0]){
  if(respondOddballzPettingRegion(w,region,changeLocal))return;
  if(cat.pettingHistory[0]===1)recordContact(cat,2);
  clearOddballzScript(sprite,1,body);changeLocal(0x30);return;
 }
 if(cat.pettingHistory[0]>1){
  recordContact(cat,cat.pettingHistory[0]-1);
  const action=[0xd8,0x70,0xea,0xea,0xea][cat.field9451-2];
  if(action!==undefined)playOddballzAction(sprite,action,-1,body);
  stepOddballzScript(sprite,body);w.afterScript();return;
 }
 const emotional=pettingReleaseEmotion(w);
 if(!emotional)setupOddballzTargetAction(w,5,0x93,0);
 const next=emotional?26:7;
 if(changeGlobal)changeGlobal(next);else setOddballzGlobal(w,next);
}

// Local 0x32, Cat +43c = 1160:1564. Mode zero lets the interrupted
// action finish up to an authored interruption point before action 217.
export function stepOddballzAfterPetting(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being,global=changeGlobal??(id=>setOddballzGlobal(w,id));
 if(enter){
  clearOddballzScript(sprite,0,body);
  if(w.random.next()%101<50&&w.retail){cat.field9455=1;global(8);return;}
  playOddballzAction(sprite,0xd9,-1,body);
 }
 if(leave){resetOddballzCatEyelids(sprite.fudgers);return;}
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(answer&1)global(pettingReleaseEmotion(w)?26:w.random.next()%101<50?13:5);
}

// Local 0x33, Cat +440 = 1160:16bc. Contact has already queued the upset animation.
export function stepOddballzUpsetPetting(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 if(leave){resetOddballzCatEyelids(sprite.fudgers);return;}
 const answer=stepOddballzScript(sprite,body);w.afterScript();
 if(!(answer&1))return;
 if(cat.pettingHistory[0]>2)changeLocal(0x30);
 else if(changeGlobal)changeGlobal(5);
 else setOddballzGlobal(w,5);
}

// Global 6, Cat +278 = 1160:0000. The local begin handler runs synchronously
// after the trait, TextTips, slider and contact history have been published.
export function stepOddballzGlobalPetting(w,enter,leave,changeLocal){
 if(enter){
  const {cat}=w;
  cat.field9739=15;
  if(!w.legacyCreatureStage)w.resolveSprite(30).showTip(0x2358);
  cat.sliders[11].add(20);
  cat.pettingHistory??=new Int16Array(40);cat.pettingHistory.fill(0);
  cat.field94e3=0;
  changeLocal(0x2f);
 }else if(leave){
  w.cursorReset(0);w.cursorGo(0);
  const {model,sprite,body}=w.cat.being;
  model.extraFuzz.fill(0,0,67);
  resetOddballzCatEyelids(sprite.fudgers);
  resetNullLook(sprite,body);
 }
}

// Local 0x2f, Cat +430 = 1160:0129. Both entry and ordinary updates
// publish the interpreter's body before sampling the current mouse contact.
export function stepOddballzBeginPetting(w,enter,leave,changeLocal,changeGlobal){
 if(leave)return;
 const being=w.cat.being;
 const answer=stepOddballzScript(being.sprite,being.body);
 w.afterScript();
 if(!(answer&1))return;
 const region=oddballzCreaturePetRegion(being,w.shell);
 if(region){
  respondOddballzPettingRegion(w,region,changeLocal);
  return;
 }
 setupOddballzTargetAction(w,5,0x93,0);
 if(changeGlobal)changeGlobal(7);
 else setOddballzGlobal(w,7);
}
