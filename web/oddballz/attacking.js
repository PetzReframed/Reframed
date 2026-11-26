import {ODDBALLZ_OPCODES as OP,clearOddballzScript,oddballzLayerHasFrame,playOddballzAction,playOddballzEmotionAnimation,playOddballzLayeredAction,pushOddballzScript,stepOddballzScript,transitionOddballzScript} from './script.js';
import {alignOddballzCreaturePickup,oddballzCreaturePickupDiameter} from './creature.js';
import {lookAtOddballzSprite,resetOddballzCatEyelids} from './petting.js';
import {groupedCatPredicate,redirectOddballzOutsideStage,resetNullLook,setupOddballzTargetAction,targetPositionClass} from './states.js';
import {oddballzAngleOf,ODDBALLZ_COS,ODDBALLZ_SIN} from './ballz.js';
import {attachOddballzCatTarget,trackOddballzCatTarget,detachOddballzCatTarget} from './cat-attachment.js';
import {oddballzFoodTargetHeld} from './food-targets.js';
import {hideOddballzPhysicalOwner,playOddballzPhysicalSound,setOddballzPhysicalHolder} from './physical-owner.js';
import {returnOddballzEatenGrub,returnOddballzEye} from './food.js';
import {playOddballzCatSound} from './cat-sound.js';
import {recordOddballzSwallowedTarget} from './eating-object.js';
import {applyOddballzActivityCost} from './playing.js';
import {pushOddballzSprite} from './egg.js';
import {playOddballzMagnetContact} from './magnet.js';
import {oddballzCanLickLocopop,oddballzSeismoBallHasRider,oddballzToyInUseByAnotherCat} from './toy-copies.js';

const word=n=>n<<16>>16;
const roll=w=>word(w.random.next())%101;

// 10c8:0043. A loose chase target goes straight onto the walking controller.
export function stepOddballzChasing(w,enter,local,global){
 if(!enter)return;
 const {cat}=w,type=cat.targetType,holder=w.resolveSprite(type).holder;
 cat.field9737=15;cat.field9739=15;cat.field973b=15;
 if(holder!=null&&holder===w.resolveSprite(4)){global(5);return;}
 if(type===1||(holder!=null&&(holder===w.resolveSprite(1)||holder===w.resolveSprite(3)))){global(15);return;}
 cat.field94b5=type;cat.field94bb=1;local(24);
}

// 1090:1daf offsets the approach point for moving Food; a pointer-held
// Grub or eye keeps its actual middle as the alignment target.
function offsetLooseFoodPoint(cat,target){
 if(target.type<9||target.type>13||target.field8235===5)return;
 const i=128+target.state[9];
 cat.field93a5=word(cat.field93a5-Math.trunc(ODDBALLZ_SIN[i]*50/256));
 cat.field93a7=word(cat.field93a7+Math.trunc(ODDBALLZ_COS[i]*50/256));
}
// Local 4 at 10c8:02db tests the catch on the attacking animation's cue.
export function stepOddballzCatchMagnet(w,enter,leave,local,global){
 const {cat}=w,{sprite,body,model}=cat.being,type=cat.targetType;
 const eye=type===12||type===13;
 if(enter){
  const target=w.resolveSprite(type);
  cat.field93a5=target.middle.x;cat.field93a7=target.middle.y;cat.field94df=0;
  if(roll(w)<50)playOddballzAction(sprite,224,-1,body);
  offsetLooseFoodPoint(cat,target);
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,66,cat.field93a5,cat.field93a7],body);
  let action;
  // 10c8:02db always draws the attack roll. Starter Kit then selects
  // action 505 directly, without drawing the retail action variant.
  if(roll(w)<20||type===5||!w.retail)action=w.retail&&roll(w)<50?610:505;
  else if((roll(w)<50||model.swatType===1)&&!eye)action=133;
  else action=roll(w)<50?110:263;
  playOddballzAction(sprite,action,-1,body);
  applyOddballzActivityCost(w,5,1);
 }
 if(leave){
  if(oddballzAttackPredicate(w,1))playOddballzAction(sprite,224,-1,body);
  else resetOddballzCatEyelids(sprite.fudgers);
  if(!oddballzFoodTargetHeld(w,type)&&(cat.sm.next===5||cat.sm.next===6))return;
  detachOddballzCatTarget(w);return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if((sprite.cues&4)&&w.retail&&oddballzPounceContact(w)){
  const holder=w.resolveSprite(type).holder;
  if(holder==null||(holder!==w.resolveSprite(1)&&holder!==w.resolveSprite(3))){
   attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
  }
 }
 if(!(result&1))return;
 // 10c8:02db, completed catch. The hand goes back to its approach;
 // 07ad changes the global state after +dc and +3ec(5,147,1).
 if(w.retail&&cat.attachedType!==0&&type===5){
  detachOddballzCatTarget(w);setupOddballzTargetAction(w,5,147,1);global(7);return;
 }
 if(w.retail&&cat.attachedType!==0){local(sprite.current===173?6:5);return;}
 if((cat.sliders[14].value===0&&roll(w)<75)||roll(w)<cat.sliders[1].value||roll(w)<cat.sliders[1].value||eye){
  cat.field94b5=type;local(24);
 }else global(5);
}

// Global 2 (1198:0596). The entry +23c compares the type against the three
// regular Grubs and both results enter local 9. On exit it gates the reset.
export function stepOddballzCarrying(w,enter,leave,local,global){
 const {cat}=w;
 if(enter){
  if(w.retail)local(9);else global(5);
 }else if(leave){
  detachOddballzCatTarget(w);
  if(cat.targetType>=9&&cat.targetType<=11){
   const grub=w.resolveSprite(cat.targetType);
   if(grub.field8235===8)grub.field8235=0;
  }
 }
}

// Local 9 (1198:06f8) lets the preceding carry animation finish before
// choosing the next point. Local 24 publishes that point to Utility.
export function stepOddballzCarryToPoint(w,enter,leave,local,global){
 if(enter&&!w.retail){global(5);return;}
 if(leave)return;
 const {sprite,body}=w.cat.being;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){
  selectOddballzStalkingPoint(w,0);
  w.cat.field94b5=0;
  local(24);
 }
}

// 10b0:1289, local 10. The Cat aims at the Cursor's stage sprite while
// the player holds the target. Only local 11 attempts to grab it.
export function stepOddballzSnagPounce(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail||sprite.current!==24){changeGlobal(5);return;}
  const point=w.resolveSprite(5).middle;
  cat.field93a5=point.x;cat.field93a7=point.y;
  pushOddballzScript(sprite,[OP.alignBallToPtSetup,66,cat.field93a5,cat.field93a7],body);
  playOddballzAction(sprite,340,-1,body);applyOddballzActivityCost(w,5,1);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(!(result&1))return;
 const point=w.resolveSprite(5).middle;
 if(point.x===cat.field93a5&&point.y===cat.field93a7){changeLocal(11);return;}
 cat.field94b5=cat.targetType;cat.field94bb=1;changeLocal(24);
}

// The physical target's +120. Slime Food (1158:af09) and Robo Pogo
// (1158:9021) pass four consecutive sound IDs to 1090:1fd1.
function playTargetContact(target,w){
 if(target.type===16)playOddballzPhysicalSound(target,103,w.shell); // 1158:1afd, RG_EMPT1.WAV
 else if(target.type===17){
  // 1158:34a5 calls 1090:1f6d(2,3). Only signed remainder +1 selects slot 3.
  playOddballzPhysicalSound(target,word(w.random.next())%2===1?3:2,w.shell);
 }
 else if(target.type===18)playOddballzMagnetContact(target,w);
 else if(target.type===22)playOddballzPhysicalSound(target,49,w.shell); // 1158:9873, FE_SPRA1.WAV
 else if(target.type===25)playOddballzPhysicalSound(target,95,w.shell); // Lollipop +120, 1158:bcc3.
 else if(target.type===23){
  // Dropper +120, 1158:9ff5. 1090:1f9a keeps its first slot for a negative remainder.
  playOddballzPhysicalSound(target,24+Math.max(0,word(w.random.next())%3),w.shell);
 }
 else if(target.type===19){
  // Molecule +120 (1158:572c) calls 1090:1fd1 with these four slots.
  const index=Math.max(0,word(w.random.next())%4);
  playOddballzPhysicalSound(target,[78,80,77,79][index],w.shell);
 }
 else if(target.type===20){
  // Jack +120, 1158:7953. A signed odd negative draw keeps the first cue.
  playOddballzPhysicalSound(target,word(w.random.next())%2===1?57:56,w.shell);
 }
 else if(target.type===21||target.type===24){
  const first=target.type===21?142:111;
  playOddballzPhysicalSound(target,first+Math.max(0,word(w.random.next())%4),w.shell);
 }
}

// 10b0:1480, local 11. Grubs and both eyes use the diagnostic +120
// (10c0:5af8); the eye vtable is DGROUP:24f4. Their held flag is read after each step.
export function stepOddballzHangFromTarget(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,c=cat.being,{sprite,body}=c,type=cat.targetType;
 const diameter=oddballzCreaturePickupDiameter(c,22),banks=sprite.fudgers;
 const resolve=()=>w.resolveSprite(type);
 if(enter){
  if(!w.retail){changeGlobal(5);return;}
  pushOddballzScript(sprite,[OP.enableSwing,type],body);banks[0].enableAim();
  const target=resolve();
  playTargetContact(target,w);
 }
 if(leave){
  pushOddballzScript(sprite,[OP.throwMe],body);
  banks[2].stop();banks[1].stop();banks[0].setDrift(0);banks[0].disableAim();
  // 10b0:1627..1648. Holding and the tube's feeding transition inherit the attachment.
  if(!oddballzFoodTargetHeld(w,type)&&(cat.sm.next===5||cat.sm.next===12))return;
  detachOddballzCatTarget(w);return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(type!==5&&!oddballzFoodTargetHeld(w,type)&&type!==1&&
    (resolve().holder==null||(resolve().holder!==w.resolveSprite(1)&&resolve().holder!==w.resolveSprite(3)))){
  // The native transfer assumes its paw attachment can succeed. In a
  // shared playpen a licker can already own this Locopop at hand release.
  if((type===25&&!oddballzCanLickLocopop(w,resolve()))||(type===17&&oddballzSeismoBallHasRider(w,resolve()))||
    (type===19&&oddballzToyInUseByAnotherCat(w,resolve()))){changeGlobal(5);return;}
  clearOddballzScript(sprite,2,body);
  attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
  if(!cat.field93e5&&type===24){transitionOddballzScript(sprite,12,body);changeLocal(12);}
  else changeLocal(5);
  return;
 }
 if(result&1){
  if(roll(w)<10){clearOddballzScript(sprite,2,body);changeLocal(36);return;}
  banks[0].setDrift(word(w.random.next())%8-4);playOddballzAction(sprite,342,-1,body);
  stepOddballzScript(sprite,body);w.afterScript();
 }
 alignOddballzCreaturePickup(c,{y:w.shell.y[0],x:w.shell.x[0]},diameter,22);
}

// Cat +330, 10b0:1ae8. The Grub's +1f4 (1108:23a4) checks the
// manual Jar option and open Shelf before the Cat draws against slider 14.
export function stepOddballzGrubJarInteraction(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being;
 const jar=()=>w.resolveSprite(15).middle;
 if(enter){
  if(!w.retail){global(5);return;}
  lookAtOddballzSprite(w,cat.targetType,3000);
  if(oddballzAttackPredicate(w,1)&&w.shell.field436===0&&w.resolveSprite(1).field7f73&&roll(w)<cat.sliders[14].value){
   const point=w.resolveSprite(cat.targetType).middle;
   cat.field93a5=word(point.x+Math.trunc(cat.baseSize.width/4));
   cat.field93a7=word(point.y+Math.trunc(cat.baseSize.height/4));
   cat.field93a9=64;
   playOddballzAction(sprite,292,-1,body);
   pushOddballzScript(sprite,[OP.alignFudgeBallToPtSetup,0,64],body);
   pushOddballzScript(sprite,[OP.alignBallToPtSetup,22,cat.field93a5,cat.field93a7],body);
   for(const action of [404,294,605])playOddballzAction(sprite,action,-1,body);
   cat.field93a3=1;
   const middle=jar();cat.field94d3=middle.x;cat.field94d5=middle.y;
  }else{
   cat.field93a3=0;playOddballzAction(sprite,586,-1,body);
  }
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(cat.field93a3){
  const middle=jar();
  if(middle.x!==cat.field94d3||middle.y!==cat.field94d5)clearOddballzScript(sprite,1,body);
  else if(!(result&1))return;
 }else if(!(result&1))return;
 setupOddballzTargetAction(w,5,147,0);global(7);
}

// 10c8:24b8. Detach first, then throw the saved actor at strength 100.
function releaseHeldFood(w){
 const {cat}=w,type=cat.field94d1,ball=type===19?w.resolveSprite(19):null;
 if(ball&&oddballzToyInUseByAnotherCat(w,ball))return;
 detachOddballzCatTarget(w);
 const i=word(w.random.next())%256;
 const dx=-Math.trunc(100*ODDBALLZ_SIN[i]/256),dy=Math.trunc(100*ODDBALLZ_COS[i]/256);
 pushOddballzSprite(ball??w.resolveSprite(type),dx,dy);
}

// 10c8:0963, local 5 holds a target captured by a pounce or snag.
export function stepOddballzHoldFood(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body,model}=cat.being,type=cat.targetType;
 const target=()=>w.resolveSprite(type);
 const step=()=>{const result=stepOddballzScript(sprite,body);w.afterScript();return result;};
 if(enter){
  if(!w.retail||type===1||(target().holder!=null&&
     (target().holder===w.resolveSprite(1)||target().holder===w.resolveSprite(3)))||
     (target().holder!=null&&target().holder===w.resolveSprite(4))){changeGlobal(5);return;}
  attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
  resetOddballzCatEyelids(sprite.fudgers);cat.field93a3=0;cat.field94cf=0;
  if(type>=9&&type<=13)target().sliders[1].setValue(100);
  cat.field94d1=type;
 }
 if(leave){
  if(!cat.field94cf)releaseHeldFood(w);
  if(!oddballzFoodTargetHeld(w,type)&&(cat.gs.next===2||[80,7,8,6].includes(cat.sm.next)))return;
  detachOddballzCatTarget(w);return;
 }
 const result=step();
 if((sprite.cues&128)&&roll(w)<75){
  playTargetContact(target(),w);
 }
 if(roll(w)<Math.trunc(cat.sliders[10].value/5)){
  const choice=Math.max(0,word(w.random.next())%4);
  playOddballzEmotionAnimation(cat,[16,22,43,26][choice],w);
 }
 if(!(result&1)||redirectOddballzOutsideStage(w,()=>w.debugWord,changeGlobal))return;
 if(cat.field94cf&&type!==1&&(target().holder==null||
    (target().holder!==w.resolveSprite(1)&&target().holder!==w.resolveSprite(3)))){
  if(type>=9&&type<=13)target().field8235=8;
  attachOddballzCatTarget(w,type,7);trackOddballzCatTarget(w,1);
  playOddballzAction(sprite,541,-1,body);changeGlobal(2);return;
 }
 if(cat.field93a3&&roll(w)<Math.trunc(cat.sliders[0].value/3)){
  transitionOddballzScript(sprite,43,body);cat.field94cf=1;step();return;
 }
 if(roll(w)>=90){setupOddballzTargetAction(w,5,147,0);changeGlobal(7);return;}
 cat.field93a3=1;
 if(type===12||type===13){changeLocal(80);return;}
 if(model.swatType!==1&&(roll(w)<Math.trunc(cat.sliders[0].value/2)||roll(w)<10)){
  changeLocal(8);return;
 }
 if(type<9||type>13){
  if(roll(w)<10){changeLocal(7);return;}
  // Molecule also wrestles in pose 84, after consuming the second draw.
  if(roll(w)<25||(type===19&&sprite.current===84)){changeLocal(6);return;}
  playOddballzAction(sprite,type===19?503:500,-1,body);step();return;
 }
 const n=cat.field921d,favourite=n>=1&&n<=3?n+8:0;
 if(roll(w)<90&&favourite!==type){changeLocal(7);return;}
 if(groupedCatPredicate(w,17)&&roll(w)<50){changeLocal(6);return;}
 playOddballzAction(sprite,499,-1,body);step();
}

// 10c8:22e6. The left eye's primary state selects which eye goes back.
export function stepOddballzReturnEye(w,enter,leave,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  attachOddballzCatTarget(w,cat.targetType,66);trackOddballzCatTarget(w,1);
  playOddballzAction(sprite,715,-1,body);
 }
 if(leave){detachOddballzCatTarget(w);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&1){
  const type=w.resolveSprite(12).sm.state===1?13:12;
  detachOddballzCatTarget(w);playOddballzCatSound(w,95);
  returnOddballzEye(w.resolveSprite(type),w);
 }
 if(result&1){setupOddballzTargetAction(w,5,147,0);changeGlobal(7);}
}


// 10c8:12ff, local 6 with the captured Grub or toy.
export function stepOddballzWrestleHeldTarget(w,enter,leave,local,global){
 const {cat}=w,{sprite,body,model}=cat.being,type=cat.targetType;
 // Cat +58c includes both loose eyes as well as the three Jar Grubs.
 const food=type>=9&&type<=13;
 const target=()=>w.resolveSprite(type);
 if(enter){
  // 10c8:12ff..1487. The Shelf itself (type 1) idles before any holder is read, as in local 5.
  if(!w.retail||type===1||(target().holder!=null&&(target().holder===w.resolveSprite(1)||target().holder===w.resolveSprite(3)))||
     (target().holder!=null&&target().holder===w.resolveSprite(4))){global(5);return;}
  attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);resetOddballzCatEyelids(sprite.fudgers);
  if(food)target().sliders[1].setValue(100);
  cat.field93a3=0;cat.field94d1=type;
 }
 if(leave){
  releaseHeldFood(w);
  if(!oddballzFoodTargetHeld(w,type)&&cat.sm.next===5)return;
  detachOddballzCatTarget(w);return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if((sprite.cues&128)&&roll(w)<75)playTargetContact(target(),w);
 if(roll(w)<Math.trunc(cat.sliders[10].value/5))
  playOddballzEmotionAnimation(cat,word(w.random.next())%2===1?26:43,w);
 if(!(result&1)||redirectOddballzOutsideStage(w,()=>w.debugWord,global))return;
 if(roll(w)>=90){setupOddballzTargetAction(w,5,147,0);global(7);return;}
 if(roll(w)<25&&cat.field93a3&&model.swatType!==1){local(5);return;}
 const playful=groupedCatPredicate(w,9)&&roll(w)<25;
 playOddballzAction(sprite,playful||food?581:540,-1,body);
 stepOddballzScript(sprite,body);w.afterScript();
}
export {stepOddballzWrestleHeldTarget as stepOddballzWrestleMagnet};

// 10c8:1822, local 8. An interrupted throw uses +358's random angle.
// Cue 5 resolves the saved target and dispatches its +184 along the Cat's yaw.
export function stepOddballzThrowHeldTarget(w,enter,leave,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail){global(5);return;}
  attachOddballzCatTarget(w,cat.targetType,23);trackOddballzCatTarget(w,1);
  resetOddballzCatEyelids(sprite.fudgers);cat.field93a3=0;cat.field94d1=cat.targetType;
  for(const action of [814,147,147])playOddballzAction(sprite,action,-1,body);
 }
 if(leave){if(cat.attachedType)releaseHeldFood(w);return;}
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&32){
  const ball=cat.field94d1===19?w.resolveSprite(19):null;
  if(ball&&oddballzToyInUseByAnotherCat(w,ball)){global(5);return;}
  detachOddballzCatTarget(w);
  const angle=128+body.state[9],dx=-Math.trunc(100*ODDBALLZ_SIN[angle]/256),dy=Math.trunc(100*ODDBALLZ_COS[angle]/256);
  pushOddballzSprite(ball??w.resolveSprite(cat.field94d1),dx,dy);
  lookAtOddballzSprite(w,cat.field94d1,3000);
 }
 if(result&1)global(5);
}
export {stepOddballzThrowHeldTarget as stepOddballzThrowMagnet};

// 10c8:1abe, local 7. The cue checks consume the
// previous animation update before this tick advances the Cat script.
export function stepOddballzEatingTarget(w,enter,leave,changeGlobal){
 const {cat}=w,{sprite,body}=cat.being,type=cat.targetType;
 const grub=type>=9&&type<=11;
 const resolve=()=>w.resolveSprite(type);
 const unavailable=()=>(resolve().holder!=null&&
  (resolve().holder===w.resolveSprite(1)||resolve().holder===w.resolveSprite(3)||
   (resolve().holder!=null&&resolve().holder===w.resolveSprite(4))))||
  ((type===19||type===24)&&oddballzToyInUseByAnotherCat(w,resolve()));
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(enter){
  if(type===1||unavailable()){changeGlobal(5);return;}
  attachOddballzCatTarget(w,type,66);trackOddballzCatTarget(w,1);
  if(redirectOddballzOutsideStage(w,()=>w.debugWord,changeGlobal))return;
  if(resolve().field7f71===cat.field9225){
   lookAtOddballzSprite(w,type,3000);
   pushOddballzScript(sprite,[OP.lookFoward],body);play(457);changeGlobal(5);return;
  }
  if(cat.field93e5!==0||type===12||type===13){play(134);changeGlobal(5);return;}
  pushOddballzScript(sprite,[OP.lookFoward],body);
  if(sprite.current!==123)play(717);
  if(roll(w)<Math.trunc(cat.sliders[1].value/2))play(718);
  play(719);transitionOddballzScript(sprite,133,body);
  pushOddballzScript(sprite,[OP.cueCode,4],body);play(152);
  if(grub){resolve().sliders[1].setValue(100);resolve().field8235=8;}
 }
 if(leave){detachOddballzCatTarget(w);sprite.reverseTrack=0;return;}
 if(sprite.cues&4){
  if(type===1||unavailable()){changeGlobal(5);return;}
  attachOddballzCatTarget(w,type,7);trackOddballzCatTarget(w,1);
 }
 if(sprite.cues&1){
  const toy=type===19||type===24?resolve():null;
  if(toy&&oddballzToyInUseByAnotherCat(w,toy)){changeGlobal(5);return;}
  detachOddballzCatTarget(w);hideOddballzPhysicalOwner(toy??resolve());
  if(grub)returnOddballzEatenGrub(resolve(),w);
  else if(type===24){toy.field7f73=0;toy.field7f75=1;}
  else setOddballzPhysicalHolder(toy??resolve(),w.resolveSprite(8),w);
 }
 if(sprite.cues&16)recordOddballzSwallowedTarget(w,type);
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(result&1){setupOddballzTargetAction(w,5,147,0);changeGlobal(7);}
}
export {stepOddballzEatingTarget as stepOddballzGrubEating};

// 10b0:1e32. Both hands use the same published rectangle even when their
// positions are projected separately from the current Ballz state.
export function oddballzPounceContact(w){
 const {cat}=w,type=cat.targetType,being=cat.being;
 if(type>=9&&type<=13&&w.resolveSprite(type).sm.state===1)return false;
 const rect={...cat.rect};
 const project=ball=>{
  const pose=being.poseOf(being.state);
  return {x:word(pose.positions[3*ball]+word(rect.left-pose.bounds.left)),
   y:word(pose.positions[3*ball+1]+word(rect.top-pose.bounds.top))};
 };
 const one=being.model.swatType===1;
 const a=project(one?7:22),b=one?a:project(23);
 const target=w.resolveSprite(type).rect;
 return Math.max(word(Math.min(a.x,b.x)-70),target.left)<Math.min(word(Math.max(a.x,b.x)+70),target.right)&&
  Math.max(word(Math.min(a.y,b.y)-40),target.top)<Math.min(word(Math.max(a.y,b.y)+40),target.bottom);
}

// 10b0:21a3 (+33c). The script aligns to the predicted point, while the
// animation choice uses the current centre of the target.
export function queueOddballzPounce(w){
 const {cat}=w,{sprite,body,model}=cat.being;
 const point={...cat.middle},target=w.resolveSprite(cat.targetType).middle;
 const dx=word(point.x-target.x),dy=word(point.y-target.y);
 const distance=word(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
 const heading=Math.abs(dx===0&&dy===0?129:oddballzAngleOf(dy,dx));
 const yaw=Math.abs(body.state[9]);
 const side=w.retail&&yaw>32&&yaw<96&&heading>32&&heading<96;
 const one=model.swatType===1;
 pushOddballzScript(sprite,[OP.alignBallToPtSetup,one?7:22,cat.field93a5,cat.field93a7],body);
 let action=791;
 if(!one){
  if(distance<200)action=roll(w)<50||!w.retail?464:476;
  else action=side?614:53;
 }
 playOddballzAction(sprite,action,-1,body);
}

// 10b0:0ca1, local 3. The authored animation emits cue 2 at contact.
export function stepOddballzPouncing(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body,model}=cat.being;
 const type=cat.targetType,resolve=()=>w.resolveSprite(type);
 if(enter){
  if(sprite.current!==24){changeGlobal(5);return;}
  const point=resolve().middle;cat.field93a5=point.x;cat.field93a7=point.y;
  if(roll(w)<50)playOddballzAction(sprite,224,-1,body);
  offsetLooseFoodPoint(cat,resolve());
  queueOddballzPounce(w);applyOddballzActivityCost(w,5,1);
 }
 if(leave){
  if(oddballzAttackPredicate(w,1))playOddballzAction(sprite,224,-1,body);
  else resetOddballzCatEyelids(sprite.fudgers);
  if(!oddballzFoodTargetHeld(w,type)&&(cat.sm.next===5||cat.sm.next===7))return;
  detachOddballzCatTarget(w);return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if((sprite.cues&4)&&type!==5&&oddballzPounceContact(w)&&type!==1){
  if(resolve().holder==null||(resolve().holder!==w.resolveSprite(1)&&resolve().holder!==w.resolveSprite(3))){
   attachOddballzCatTarget(w,type,model.swatType===1?7:66);
   trackOddballzCatTarget(w,1);
  }
 }
 if(!(result&1))return;
 if(cat.attachedType!==0){
  if(type===5){detachOddballzCatTarget(w);setupOddballzTargetAction(w,5,147,1);changeGlobal(7);return;}
  const n=cat.field921d,favourite=n>=1&&n<=3?n+8:0;
  changeLocal((w.retail&&(model.swatType!==1||favourite===type))||type===12||type===13?5:7);
  return;
 }
 if((cat.sliders[14].value===0&&roll(w)<75)||(w.retail&&roll(w)<cat.sliders[1].value)||
    roll(w)<cat.sliders[1].value||type===12||type===13){
  cat.field94b5=type;changeLocal(24);
 }else changeGlobal(5);
}

// 10e8:3c92. Select the opposite corner, preserving separate lookups for
// the target's x and y. A zero target instead draws both decisions.
export function selectOddballzStalkingPoint(w,type){
 const {cat,stage}=w;
 const left=type===0?roll(w)<50:w.resolveSprite(type).middle.x<Math.trunc(word(stage.width)/2);
 const top=type===0?roll(w)<50:w.resolveSprite(type).middle.y<Math.trunc(word(stage.height)/2);
 const x=Math.trunc(word(cat.baseSize.width)/2),y=2*Math.trunc(word(cat.baseSize.height)/2);
 cat.field93a5=word(left?stage.width-x:x);
 cat.field93a7=word(top?stage.height-y:y);
 cat.field94bf=1+Number(left)+2*Number(top);
 cat.field929f=roll(w)<50?(top?128:0):(left?64:-64);
}

// 10b8:021b..0304 computes both results even when the caller asks for 1.
export function oddballzAttackPredicate(w,selector){
 const s=w.cat.sliders;
 const first=(s[0].value>=50&&s[2].value>=50&&s[3].value>=50)||roll(w)<10;
 const eighth=first||(roll(w)<word(100-s[7].value)&&roll(w)<Math.trunc(word(100-s[4].value)/2));
 return selector===1?first:eighth;
}

// 10b0:0043. Movement and capture advance through local states. The
// global itself performs no work on steady updates.
export function stepOddballzGlobalAttacking(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w;
 if(!enter){
  if(leave){
   const {sprite,body}=cat.being;
   resetOddballzCatEyelids(sprite.fudgers);resetNullLook(sprite,body);
  }
  return;
 }
 cat.field9737=15;cat.field9739=15;cat.field973b=15;
 const resolve=id=>w.resolveSprite(id),holder=()=>resolve(cat.targetType).holder;
 if(holder()!=null&&holder()===resolve(4)){changeGlobal(5);return;}
 if(cat.targetType===1||(holder()!=null&&(holder()===resolve(1)||holder()===resolve(3)))){
  changeGlobal(15);return;
 }
 if(cat.targetType===15){
  cat.field94b5=cat.targetType;cat.field94b1=0;
 }else{
  const point={...cat.middle},target=resolve(cat.targetType).middle;
  const dx=word(point.x-target.x),dy=word(point.y-target.y);
  if(word(Math.trunc(Math.sqrt(dx*dx+dy*dy)))<600){changeLocal(2);return;}
  cat.field94b1=0;
  if(oddballzAttackPredicate(w,1)&&roll(w)<cat.sliders[14].value){
   const {sprite,body}=cat.being;playOddballzAction(sprite,224,-1,body);
   const target=cat.targetType;
   const canStalk=target>=9&&target<=13?resolve(target).field8235!==5:target===5;
   if(roll(w)<90&&canStalk){
    cat.field94b1=1;selectOddballzStalkingPoint(w,cat.targetType);
   }
  }
  cat.field94bb=1;cat.field94b5=cat.targetType;
 }
 changeLocal(24);
}

// 10b0:04bd. On reaching a stalking point, watch the live target. A
// target coming close interrupts the prelude after the current frame.
export function stepOddballzStalkingPrelude(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 if(enter){
  if(!w.retail){global(5);return;}
  lookAtOddballzSprite(w,cat.targetType,3000);
  if(oddballzAttackPredicate(w,1))playOddballzAction(sprite,224,-1,body);
  playOddballzAction(sprite,318,-1,body);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 const {x,y}=cat.middle,target=w.resolveSprite(cat.targetType).middle;
 const dx=word(x-target.x),dy=word(y-target.y);
 if(word(Math.trunc(Math.sqrt(dx*dx+dy*dy)))<600)clearOddballzScript(sprite,1,body);
 if(result&1)local(2);
}

// 10b0:063b, local 2 stalking. A completed movement script looks at the
// live target again before choosing a pounce, a new gait or local 24.
export function stepOddballzStalking(w,enter,leave,changeLocal,changeGlobal){
 const {cat}=w,{sprite,body,model}=cat.being,banks=sprite.fudgers;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 const step=()=>{const result=stepOddballzScript(sprite,body);w.afterScript();return result;};
 if(enter){
  lookAtOddballzSprite(w,cat.targetType,3000);
  if(oddballzAttackPredicate(w,1))play(224);
  transitionOddballzScript(sprite,24,body);
  cat.field94c9=-1;banks[4].min=0;
 }
 if(leave){banks[0].reset();banks[4].min=model.headLimits.tilt[0];return;}
 if(!(step()&1))return;
 const point={...cat.middle},target=w.resolveSprite(cat.targetType).middle;
 const dx=word(point.x-target.x),dy=word(point.y-target.y);
 const heading=dx===0&&dy===0?129:oddballzAngleOf(dy,dx);
 const delta=word(heading-body.state[9]);
 const relative=delta>128?word(delta-256):delta< -128?word(-delta-256):delta;
 const distance=word(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
 if(distance>600&&cat.sliders[3].value<50){
  resetOddballzCatEyelids(banks);
  cat.field94b5=cat.targetType;changeLocal(24);return;
 }
 if(relative>100||relative< -100){play(261);play(1032);step();return;}
 if(targetPositionClass(w,cat.targetType)!==3&&((relative> -40&&relative<40&&distance<600)||distance<200)){
  if(cat.sliders[7].value>=50&&roll(w)<20)play(260);
  else{
   const held=cat.targetType===5||(w.resolveSprite(cat.targetType).field5b&&w.resolveSprite(cat.targetType).held);
   changeLocal(held&&roll(w)<Math.trunc(75*cat.sliders[14].value/100)?10:3);return;
  }
 }
 if(targetPositionClass(w,8)===3){
  cat.field94b1=1;selectOddballzStalkingPoint(w,cat.targetType);
  cat.field94b5=cat.targetType;changeLocal(24);return;
 }
 if(cat.targetType===9&&roll(w)<25&&w.retail&&oddballzAttackPredicate(w,1)){
  const index=word(w.random.next())%4;
  playOddballzLayeredAction(sprite,0x29b+Math.max(index,0),-1,1,0,body);
 }else{
  // +418(0,0,132,24), then +418(3,0,132,24). The first layer
  // action can occupy the slot before the second call reads it.
  for(const kind of [0,3]){
   const eligible=sprite.current===132||sprite.current===24;
   if(oddballzLayerHasFrame(sprite,1))continue;
   const draw=roll(w),threshold=kind===0?20:cat.sliders[7].value;
   if(draw<threshold&&eligible&&groupedCatPredicate(w,kind===0?17:20)){
    playOddballzLayeredAction(sprite,kind===0?414:567,-1,1,1,body);
   }
  }
 }
 if(roll(w)<90){
  if(roll(w)<80){
   if(cat.field94c9===-1)cat.field94c9=word(w.random.next())%4<=0?106:335;
   pushOddballzScript(sprite,[OP.setFudgerRate,0,100,OP.setFudgerTarget,0,heading],body);
   play(cat.field94c9);pushOddballzScript(sprite,[OP.resetFudger,0],body);
  }else{cat.field94c9=-1;play(delta<0?177:176);}
  applyOddballzActivityCost(w,1,1);
 }else{
  play(21);cat.field94c9=-1;
  if(cat.sliders[0].value<10&&roll(w)<10){play(537);changeGlobal(5);return;}
 }
 step();
}
