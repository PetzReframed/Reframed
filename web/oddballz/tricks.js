import {playOddballzAction,stepOddballzScript} from './script.js';
import {lookAtOddballzSprite,lookOddballzForward} from './petting.js';

const s16=value=>value<<16>>16;

// 1198:044e. The global emotional handler uses membership as well as the
// mapped action. The switch's default action within local 99 is 0x391.
export function learnedTrickAction(id){
 if(id<252||id>281||!Number.isInteger(id))return undefined;
 return id<=261?0x391+id-252:0x3c3+id-262;
}

// 1198:00be, eCatState_doTricks.
export function stepOddballzTrick(w,enter,leave,{changeLocal,changeGlobal,ageResistance,resetControllers,positionClass,queueEvent}){
 const {cat}=w,{sprite,body,model}=cat.being;
 if(enter){
  const grub=w.resolveSprite(cat.targetType);
  const matching=grub.field7f71===cat.field9225;
  lookAtOddballzSprite(w,cat.targetType,3000);
  if(matching){
   const roll=s16(w.random.next())%101;
   playOddballzAction(sprite,0x3a7,roll<ageResistance(cat)?0:-1,body);
   changeGlobal(5);return;
  }
  playOddballzAction(sprite,learnedTrickAction(cat.field9273)??0x391,-1,body);
  w.resolveSprite(30).showTip(0x2367);
 }
 if(leave){
  model.field7881=0;resetControllers(sprite.fudgers);return;
 }
 const result=stepOddballzScript(sprite,body);w.afterScript();
 if(sprite.cues&(1<<17))model.field7881=1;
 else if(sprite.cues&(1<<16))model.field7881=0;
 if((sprite.cues&1)&&s16(w.random.next())%101<75)lookOddballzForward(cat);
 if(!(result&1))return;
 w.brain.weakenResponse(cat.responsePacket,model.learningRate,cat.field921f);
 const point={...cat.middle},target=w.resolveSprite(cat.targetType).middle;
 const dx=s16(point.x-target.x),dy=s16(point.y-target.y);
 const distance=s16(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
 if(distance<=300&&positionClass(w,8)===1){
  if(cat.targetType>=9&&cat.targetType<=11)queueEvent(cat,25+(cat.targetType-9)*5);
  return;
 }
 cat.field94b5=cat.targetType;cat.field94bb=1;changeLocal(24);
}
