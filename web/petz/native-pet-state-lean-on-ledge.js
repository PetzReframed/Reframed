import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {randomSample} from './goal-selection.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';

// State29 StateLeanOnLedge (descriptor5bdfec, execute4fdaa0..4fdcdb), entered
// only through Pet+6b0 LeanOnLedge2 (4f48b0), which Plan CaptureSprite (554e7e)
// and Plan PickUpSprite (563372) call in phase44. Entry looks forward and plays
// 0x355. Cue2 grabs the target with the mouth (ball3) when +38c finds it within
// 70. The first completed script tests ball3's box (x±10, y-30..y+70) against
// the target's +328 rectangle: a hit latches +4b88 and plays 0x63f, a miss
// plays 0x63e. After that a hit ends the goal with3 (target in the mouth +330c)
// or4; a miss ends with4 on a 20% roll, otherwise plays 0x63e (80%) or 0x63d.
export function createNativePetStateLeanOnLedge(world){
 const fail=name=>{throw Error(`Native lean-on-ledge state requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const toy=table=>nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table));
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeLeanOnLedgeVirtual!==undefined)return call('invokeNativeLeanOnLedgeVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x3ac||slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x8c4)return createNativePetStateLedgeJump(world).invoke(actor,table,slot,...args);
   if([0xe8,0xf8,0x328,0x38c,0x394].includes(slot))return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
  }
  if(slot===0x274&&(toy(table)||isNativeEnchantedBoxTable(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x274,0x220,0x2a8].includes(slot))return slot===0x274?createNativeToyUse(world,invoke).use(actor,...args):slot===0x220?setNativeAlpoHolder(actor,world,...args):undefined; //a Mouse taken from a ledge: MouseSprite 5b7124 keeps AlpoSprite::SetUsed 4a88f0, SetGrabbing 4a86e0 and the pets' RET 8 PlayFoleySound 519180
  return call('invokeUnknownNativeLeanOnLedgeVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 const percent=()=>(randomSample(()=>call('nextRandom'))>>2)%100;
 function* complete(actor,phase){const manager=actor.execution.field3d50;return yield* createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);}
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution;
  if(low(enter)){s.flag4b6c=0;child(actor,0x3ac);child(actor,0x8c4,0x355);}
  if(low(exit))return;
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if((s.field3068&4)!==0){ //47e620(2)
   //+e8 cleans its one argument; the remaining pushes become the next call's tail.
   const target=s.field4b1c;
   if(low(child(actor,0x38c,target,child(actor,0xe8,3),0x46))){
    child(actor,0x394,s.field4b1c,child(actor,0xe8,3),0,-1,0,1,0);
    const held=s.field4b1c;invoke(held,held.execution.field0,0x274,actor);
   }
  }
  if(!(status.field0&1))return;
  if(s.flag4b6c===0){
   s.flag4b6c=1;const p=child(actor,0xf8,{},child(actor,0xe8,3));
   const left=(p.field0-10)|0,right=(p.field0+10)|0,top=(p.field4-30)|0,bottom=(p.field4+70)|0,r=child(actor,0x328,{},s.field4b1c);
   if(left<r.field8&&top<r.fieldc&&right>r.field0&&bottom>r.field4){child(actor,0x3ac);s.flag4b88=1;child(actor,0x8c4,0x63f);}
   else{s.flag4b88=0;child(actor,0x8c4,0x63e);}
  }else{
   if(s.flag4b88!==0)return yield* complete(actor,s.field330c!==s.field4b1c?4:3);
   if(percent()>=80)return yield* complete(actor,4);
   child(actor,0x8c4,percent()<80?0x63e:0x63d);
  }
  child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
