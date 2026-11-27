import {clearOddballzScript,ODDBALLZ_OPCODES as OP,playOddballzAction,playOddballzEmotionAnimation,pushOddballzScript,stepOddballzScript,transitionOddballzScript} from './script.js';
import {oddballzLollipopDistance,alignOddballzLollipop,aimOddballzLollipopAtHand,poseOddballzSucklingLollipop} from './lollipop-geometry.js';
import {queueOddballzEvent} from './states.js';
import {requestOddballzCatAttachment} from './cat-attachment.js';
import {oddballzCanLickLocopop} from './toy-copies.js';
import {oddballzUnits} from './units.js';

const roll=(w,modulus)=>(w.random.next()<<16>>16)%modulus;

// An approaching Cat can raise the toy without owning its use. Lower the
// actual sprite it raised once no other Cat is approaching or licking it.
export function presentOddballzLocopop(w,lolly){
 const {cat}=w,previous=cat.presentedLocopop;
 if(previous===lolly)return;
 cat.presentedLocopop=lolly;
 const others=oddballzUnits(w).filter(unit=>unit.cat!==cat);
 if(previous){
  if(!others.some(unit=>unit.cat.lickingLocopop===previous))previous.model.drawOmitted.fill(0,2,9);
  if(!others.some(unit=>unit.cat.presentedLocopop===previous||unit.cat.lickingLocopop===previous))previous.z=0;
 }
 if(lolly&&!others.some(unit=>unit.cat.lickingLocopop===lolly))lolly.z=5000;
}

function beginLocopopLick(w,lolly){
 if(!oddballzCanLickLocopop(w,lolly))return false;
 w.cat.lickingLocopop=lolly;
 presentOddballzLocopop(w,lolly);
 return true;
}

// 1190:073f/1087 call Cat +d4 (1068:4b28) with the Lollipop and ball 65, or
// with type zero on leaving: the mouth takes the toy in 1068:437d, through
// 10c0:38da, once the two rectangles overlap.
function mouthAttachment(w,lolly,attached){
 const {cat}=w;
 requestOddballzCatAttachment(w,attached?25:0,65);
 cat.being.ballz.field14ea=attached?0:1;lolly.model.drawOmitted.fill(attached?1:0,2,9);
}

function saveCoat(w){
 const {cat}=w;if(cat.field9211)return;
 cat.field9211=1;w.saveCatPaint();cat.field9465=28;cat.field94e3=12;
}

function restoreCoat(w){
 if(w.cat.field9211){w.restoreCatPaint();w.cat.field9211=0;}
}

function sucklingSound(w){
 const {cat,shell}=w;
 const pan=Math.max(-100,Math.min(100,Math.trunc((cat.middle.x<<16>>16)*200/shell.width)-100));
 w.random.next();
 if(!cat.sound)return;
 const defaults=cat.sound.requestDefaults;
 cat.sound.admit({loop:defaults.field3a,pan,pitch:defaults.field40,volume:defaults.field44,id:95,filenameFlag:0},shell);
}

// 1190:1712..18ec. Cue 5 changes nutrition independently of the taste
// reaction. The Brain receives the live flavour on the first and tenth repeats.
export function applyOddballzSucklingCue(w){
 const {cat}=w,slider=cat.sliders[9],before=slider.value;
 if(roll(w,101)<25)slider.add(1);
 if(slider.value>=75&&before<75)queueOddballzEvent(cat,173);
 if(roll(w,101)<5){
  if(w.resolveSprite(25).field7f71===cat.field9223)playOddballzEmotionAnimation(cat,7,w);
  else if(cat.field94e3<5)playOddballzEmotionAnimation(cat,27,w);
  else if(cat.field94e3<10)playOddballzEmotionAnimation(cat,16,w);
 }
 const count=cat.field94e1;
 if(count%10===0){
  const event=count===0?95:96;
  queueOddballzEvent(cat,event);w.brain.recordEvent(event,w.resolveSprite(25).field7f71);
 }
 cat.field94e1=(count+1)<<16>>16;
}

// 1190:1087, Cat +4ac, local 43 (sucklingUser).
export function stepOddballzSucklingUser(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being,lolly=cat.lickingLocopop??w.resolveSprite(25);
 const push=(...words)=>pushOddballzScript(sprite,words,body);
 const action=id=>playOddballzAction(sprite,id,-1,body);
 const transition=()=>transitionOddballzScript(sprite,sprite.library.actions[116].start,body);
 if(enter){
  if(!beginLocopopLick(w,lolly)){changeLocal(45);return;}
  cat.field93a3=0;
  mouthAttachment(w,lolly,true);
  push(OP.lookAtSprite,5);push(OP.setHeadTrackAcuteness,2);
  transition();push(OP.cueCode,0);
  saveCoat(w);
 }
 if(leave){
  if(!cat.lickingLocopop)return;
  restoreCoat(w);
  if(cat.sm.next!==44&&!w.debugWord)queueOddballzEvent(cat,97);
  for(const i of [1,2])lolly.sprite.fudgers[i].reset();
  push(OP.resetFudger,76,OP.resetFudger,5);
  for(const i of [5,6,7])sprite.fudgers[i].reset();
  mouthAttachment(w,lolly,false);
  if(cat.sm.next!==44)cat.lickingLocopop=null;
  return;
 }
 if(lolly.holder!=null){changeGlobal(5);return;}
 const distance=oddballzLollipopDistance(w);
 if(distance>=101){
  clearOddballzScript(sprite,1,body);
  if(sprite.current===161)action(124);
  sucklingSound(w);
  cat.field94b5=25;cat.targetType=25;changeLocal(38);return;
 }
 if((roll(w,200)===0||distance>25)&&cat.field93a3){
  cat.field93a3=0;clearOddballzScript(sprite,1,body);push(OP.resetFudger,76);
  push(OP.targetSprite,5,200,200,4);action(175);
  transition();push(OP.cueCode,0);push(OP.targetSprite,0,0,0,0);
 }
 if(!lolly.held){clearOddballzScript(sprite,1,body);changeLocal(44);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 alignOddballzLollipop(w,55);aimOddballzLollipopAtHand(w);
 if(sprite.cues&1)cat.field93a3=1;
 if(sprite.cues&32)applyOddballzSucklingCue(w);
 if(!(result&1))return;
 if(roll(w,101)>97&&cat.sliders[4].value>49&&cat.field93a3){changeGlobal(5);return;}
 const count=roll(w,3)+4;
 for(let i=0;i<count;i++){
  if(w.shell.right?.[0]&&w.shell.shift)break;
  action(116);push(OP.cueCode,5);
 }
 if(roll(w,4)===0)push(OP.setFudgerTarget,76,100);
 else if(roll(w,4)===0)push(OP.resetFudger,76);
 if(roll(w,2)===0)push(OP.setFudgerTarget,5,30-roll(w,61));
}

// 1190:073f, Cat +4b0, local 44 (sucklingSelf). Entry checks the
// Cat's own type and holder. The regular tick checks the Lollipop's holder.
export function stepOddballzSucklingSelf(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being,lolly=cat.lickingLocopop??w.resolveSprite(25);
 const push=(...words)=>pushOddballzScript(sprite,words,body);
 const onShelf=owner=>owner.holder!=null&&(owner.holder===w.resolveSprite(1)||owner.holder===w.resolveSprite(3));
 if(enter){
  cat.field94cd=1;
  if(cat.type===1||onShelf(w.resolveSprite(cat.type))){changeGlobal(5);return;}
  if(!beginLocopopLick(w,lolly)){changeLocal(45);return;}
  mouthAttachment(w,lolly,true);push(OP.lookFoward);
  const count=roll(w,40)+20;
  for(let i=0;i<count;i++){
   if(w.shell.right?.[0]&&w.shell.shift)break;
   playOddballzAction(sprite,123,-1,body);push(OP.cueCode,5);
  }
  push(OP.cueCode,4);playOddballzAction(sprite,127,-1,body);
  saveCoat(w);
 }
 if(leave){
  if(!cat.lickingLocopop)return;
  restoreCoat(w);
  if(!w.debugWord)queueOddballzEvent(cat,97);
  for(const i of [1,2])lolly.sprite.fudgers[i].reset();
  mouthAttachment(w,lolly,false);
  if(cat.sm.next!==43)cat.lickingLocopop=null;
  return;
 }
 if(lolly.holder!=null){clearOddballzScript(sprite,1,body);changeGlobal(5);return;}
 if(lolly.held){clearOddballzScript(sprite,1,body);changeLocal(43);return;}
 alignOddballzLollipop(w,cat.field94cd?55:65);poseOddballzSucklingLollipop(w);
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&16)sucklingSound(w);
 if(sprite.cues&32)applyOddballzSucklingCue(w);
 if(result&1)changeGlobal(5);
}
