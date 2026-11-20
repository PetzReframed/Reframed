import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';

// State18 descriptor5bdf3c: complete4fb880..4fba7c (508 bytes).
// The eight local bytes hold the entry point. PopPetScript's output reuses
// the caller's owner argument at local+12; enter/exit retain their low bytes.
// No target reference is changed merely by entering this state.
export function createNativePetStatePickup(world){
 const fail=name=>{throw Error(`Native pickup state requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePickupStateVirtual!==undefined)return call('invokeNativePickupStateVirtual',actor,table,slot,...args);
  if((nativeFamilyRoomToyKind(table)||isNativeEnchantedBoxTable(table))&&[0x18c,0x274].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //Both boxes inherit GetAdjValue; their own SetUsed is ret4.
  if((nativeAdoptionBallKind(table)||nativeStarterToyKind(table))&&slot===0x274)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //4fba0b: the picked-up toy's class +274 (SetUsed 4a88f0, Sprite_Chew 495aa0 or the Plush body)
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x274,0x220,0x2a8].includes(slot))return slot===0x274?createNativeToyUse(world,invoke).use(actor,...args):slot===0x220?setNativeAlpoHolder(actor,world,...args):undefined; //4fba0b on a Mouse: MouseSprite 5b7124 keeps AlpoSprite::SetUsed 4a88f0, SetGrabbing 4a86e0 and the pets' RET 8 PlayFoleySound 519180
  if(known(table)){
   if([0x38c,0x390,0x394,0x738].includes(slot))return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x8b4)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x8c8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if(slot===0x18c)return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
  }
  if(typeof world.invokeUnknownNativePickupStateVirtual!=='function')fail(`invokeUnknownNativePickupStateVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return call('invokeUnknownNativePickupStateVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* completeTask(actor,phase){
  const manager=actor.execution.field3d50,table=manager.field0;
  if(world.callNativePetManagerVirtual!==undefined||table?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,phase)));
  manager.field14[0].field74=phase;
  if(manager.field0?.address===0x5bf1ec)(yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14)));
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePickupStateStackBytes',actor,24);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==24)fail('shared actor and24 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution;
  heap.writePointer(raw,12,actor);const words=new DataView(bytes.buffer,bytes.byteOffset,24);words.setInt32(16,Number(enter),true);words.setInt32(20,Number(exit),true);
  function* body(){
   if(low(enter)){
    const point=child(actor,0x318,views.record(0,8),s.field4b1c);
    s.field3cc4=point.field0;const y=point.field4,flag=s.flag3c74;s.field3cc8=y;
    if(flag!==0)child(actor,0x8c8,521,1,0);
    const action=child(actor,0x8b4,1);
    if(world.pushNativePickupStateTransition===undefined)createNativeActionTransitions(actor,world).pushTransitionToAction(action);else call('pushNativePickupStateTransition',actor,action);
   }
   if(low(exit))return;
   const status=views.record(12,4);if(low(child(actor,0x4a0,status)))return;
   const nearby=()=>{const mouth=s.field3cb0,target=s.field4b1c,table=s.field0;return low(invoke(actor,table,0x38c,target,mouth,30));};
   if(s.flag3c74!==0&&((status.field0&1)||(s.field3068&4)||(s.field306c&4))&&nearby()){
    if(low(child(actor,0x26c,s.field4b1c))){
     const species=child(s.field4b1c,0x18c,1),target=s.field4b1c,table=s.field0;
     invoke(actor,table,0x394,target,s.field3cb0,0,species===0?36:54,0,1,0);
     child(actor,0x738,s.field4b1c);
    }else{
     const mouth=s.field3cb0,target=s.field4b1c,table=s.field0;
     invoke(actor,table,0x394,target,mouth,0,-1,0,1,0);
     child(s.field4b1c,0x274,actor);
    }
   }
   if(!(status.field0&1))return;
   if(!nil(s.field330c)){(yield* resolveNativeTaskResultTask(completeTask(actor,3)));return;}
   const target=s.field4b1c;
   if(s.field3ef4===target){(yield* resolveNativeTaskResultTask(completeTask(actor,3)));return;}
   if(s.flag3c74===0&&low(child(actor,0x390,target,s.field3cb0,30))){(yield* resolveNativeTaskResultTask(completeTask(actor,3)));return;}
   (yield* resolveNativeTaskResultTask(completeTask(actor,4)));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
