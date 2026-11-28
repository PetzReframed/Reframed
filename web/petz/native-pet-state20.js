import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {randomSample} from './goal-selection.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';

// State20 descriptor5bdf7c: complete4fc7c0..4fc9c5. Entered through Pet+6fc
// (Plan65 playFetch chase). Entry queues primary 04 to +3cc4/+3cc8 with ball
// +3cb0, requests +4b30, then decides the catch flag +4b88 from +414(self,5),
// +72c(self,8) against 4db2b0's constant30 and rand (action0x39 only). A set
// flag requests action0x3a; +418 (4b8d20 RET12) still consumes rand2(1,3).
// Updates pick the target up on +3068 bit2 when +38c says it is in reach.
export function createNativePetState20(world){
 const fail=name=>{throw Error(`Native state20 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,roll=()=>draw()%100;
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState20Virtual!==undefined)return call('invokeNativeState20Virtual',actor,table,slot,...args);
  // The caught toy's SetUsed +274, routed as State81 (native-pet-state-toss.js) routes it: the fetched toy is any light
  // toy the play selection offers, so the toy router answers every toy class: Family Room toys, both Boxes, the ball
  // modules (the balls and both Flying Disks import AlpoSprite::SetUsed 4a88f0), the starter toys and the Picture Frames.
  if(slot===0x274&&(nativeFamilyRoomToyKind(table)||isNativeEnchantedBoxTable(table)||nativeAdoptionBallKind(table)||nativeStarterToyKind(table)||isNativePictureFrameTable(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x274,0x220,0x2a8].includes(slot))return slot===0x274?createNativeToyUse(world,invoke).use(actor,...args):slot===0x220?setNativeAlpoHolder(actor,world,...args):undefined; //a caught Mouse: MouseSprite 5b7124 keeps AlpoSprite::SetUsed 4a88f0, SetGrabbing 4a86e0 and the pets' RET 8 PlayFoleySound 519180
  if(known(table)){
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x414)return createNativeTraitMapping(actor,world).value(args[1],args[0]);
   if(slot===0x418)return; //4b8d20 RET12
   if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x38c||slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeState20Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){
   child(actor,0x90,[0x40000004,s.field3cb0,s.field3cc4,s.field3cc8,0x40000063]);
   child(actor,0x8b8,s.field4b30);
   const trait=child(actor,0x414,actor,5)|0,level=child(actor,0x72c,actor,8)|0,eager=level<30&&trait<0x4b;
   let flag=false;
   if(s.field4b30===0x39){
    if(roll()<10)flag=true;
    else if(trait>=20)flag=eager;
    else flag=roll()<90||eager;
   }
   s.flag4b88=Number(flag);
   if(flag&&trait>25){const chance=child(actor,0x410,5,100,0)|0;s.flag4b88=Number(roll()<chance);}
   if(low(s.flag4b88)){child(actor,0x8b8,0x3a);if(eager)child(actor,0x418,actor,5,rand2(1,3));}
  }
  if(low(exit))return;
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if((s.field3068&4)!==0){ //47e620(2): live bit test
   const target=s.field4b1c;
   if(low(child(actor,0x38c,target,s.field3cb0,50))&&!low(s.flag4b88)){
    child(actor,0x394,s.field4b1c,s.field3cb0,0,-1,0,1,0);
    const caught=s.field4b1c;invoke(caught,caught.execution.field0,0x274,actor);
    return yield* end(3);
   }
  }
  if(status.field0&1)return yield* end(4);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
