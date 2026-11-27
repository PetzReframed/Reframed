import {detachOddballzCatTarget} from './cat-attachment.js';
import {markOddballzGatheringTargetVisited} from './gathering.js';
import {applyOddballzBite} from './food-reaction-globals.js';
import {oddballzFoodTargetHeld} from './food-targets.js';
import {lookAtOddballzSprite,lookOddballzForward} from './petting.js';
import {hideOddballzPhysicalOwner,setOddballzPhysicalHolder} from './physical-owner.js';
import {ODDBALLZ_OPCODES as OP,playOddballzAction,playOddballzLayeredAction,pushOddballzScript,stepOddballzScript,transitionOddballzScript} from './script.js';
import {resetNullLook,setupOddballzTargetAction} from './states.js';
import {oddballzToyInUseByAnotherCat} from './toy-copies.js';

const roll=w=>(w.random.next()<<16>>16)%101;
const toyEvents={16:62,17:73,18:83,19:106,20:115,22:146,23:157,24:52,25:94};

// Cat +4a8, 10d0:1fdc. The event is queued before the Brain records it.
export function recordOddballzSwallowedTarget(w,type){
 if(type>=9&&type<=11){
  const event=24+5*(type-9);
  w.event(event);
  w.brain.recordEvent(event,w.resolveSprite(type).field7f71);
  applyOddballzBite(w);
  return;
 }
 let event=toyEvents[type];
 if(type===21){
  const charge=w.resolveSprite(type).field7f73;
  event=charge<1?127:charge<42?128:129;
 }
 if(event!==undefined){w.event(event);w.brain.recordEvent(event,-1);}
}

// Local 40, 10d0:0dcd. The two cues below are read from this tick's VM step.
export function stepOddballzEatingObject(w,enter,leave,local,global){
 const {cat}=w,{sprite,body}=cat.being;
 const play=id=>playOddballzAction(sprite,id,-1,body);
 if(enter){
  if(!w.retail){global(5);return;}
  const owner=w.resolveSprite(cat.field94b5),moved=owner.field7e67;
  if((cat.field94b5===18||cat.field94b5===19||cat.field94b5===24)&&oddballzToyInUseByAnotherCat(w,owner)){
   global(cat.field94b5===24?3:5);return;
  }
  owner.field7e67=0;
  if(moved||oddballzFoodTargetHeld(w,cat.field94b5)){global(3);return;}
  cat.field94f1=0;play(441);
  if(roll(w)<90)play(645);
  transitionOddballzScript(sprite,133,body);
  pushOddballzScript(sprite,[OP.cueCode,4],body);play(152);
 }
 if(leave)return;
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&1){
  const type=cat.targetType,toy=type===18||type===19||type===24?w.resolveSprite(type):null;
  if(toy&&oddballzToyInUseByAnotherCat(w,toy)){global(type===24?3:5);return;}
  if(roll(w)<20)lookAtOddballzSprite(w,5,2500);
  else if(roll(w)<20)lookOddballzForward(cat);
  else if(roll(w)<20)resetNullLook(sprite,body);
  detachOddballzCatTarget(w);
  hideOddballzPhysicalOwner(toy??w.resolveSprite(cat.targetType));
  if(type===24){
   toy.field7f73=0;toy.field7f75=1;
  }else setOddballzPhysicalHolder(toy??w.resolveSprite(cat.targetType),w.resolveSprite(8),w);
 }
 if(sprite.cues&16)recordOddballzSwallowedTarget(w,cat.targetType);
 if(!(result&1))return;
 if(cat.gs.state===32){
  markOddballzGatheringTargetVisited(cat);
  local(69);return;
 }
 setupOddballzTargetAction(w,5,147,0);
 if(w.retail){
  if(roll(w)<25)playOddballzLayeredAction(sprite,701,-1,1,0,body);
  if(roll(w)<25)play(587);
 }
 global(7);
}
