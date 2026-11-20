import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';

// State57 descriptor5bf7b4 (steal a held toy): complete57c6f0..57c8a6.
// Entered through Pet+704 (Plan93 stealToy). Entry references the peer's held
// sprite (+4b1c's +330c) at +4ab0; without one the goal ends with4, otherwise
// the pet gazes at it, sets +303c to4 and requests action0xd6. Updates end
// with4 once the peer no longer holds it. A completed script grabs it within
// 30 of ball3 (+390): the peer pauses (+3a0(-1,666)), the toy attaches to
// ball3 (+394), is notified (+274), the peer gets event42 and the pet enters
// state58; otherwise the goal ends with4. Exit does nothing.
export function createNativePetState57(world){
 const fail=name=>{throw Error(`Native state57 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState57Virtual!==undefined)return call('invokeNativeState57Virtual',actor,table,slot,...args);
  if((nativeFamilyRoomToyKind(table)||isNativeEnchantedBoxTable(table))&&slot===0x274)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x274,0x220,0x2a8].includes(slot))return slot===0x274?createNativeToyUse(world,invoke).use(actor,...args):slot===0x220?setNativeAlpoHolder(actor,world,...args):undefined; //a stolen Mouse: MouseSprite 5b7124 keeps AlpoSprite::SetUsed 4a88f0, SetGrabbing 4a86e0 and the pets' RET 8 PlayFoleySound 519180
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0||slot===0x3a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x390||slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);
   if(slot===0x790)return createNativePetEventInsertion(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeState57Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){
   const held=s.field4b1c.execution.field330c;
   if(held!==s.field4ab0.fieldc)createNativeReferenceLink(world).assign(s.field4ab0,nil(held)?null:held);
   if(nil(s.field4ab0.fieldc))return yield* end(4);
   child(actor,0xdc,1,s.field4ab0.fieldc,1,2500,0);s.field303c=4;child(actor,0x8b8,0xd6);
  }
  if(low(exit))return;
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  const toy=s.field4ab0.fieldc;
  if(s.field4b1c.execution.field330c!==toy)return yield* end(4);
  if(!(status.field0&1))return;
  if(!low(child(actor,0x390,toy,child(actor,0xe8,3),0x1e)))return yield* end(4);
  child(s.field4b1c,0x3a0,-1,0x29a);
  const target=s.field4b1c,stolen=s.field4ab0.fieldc;child(actor,0x394,stolen,child(actor,0xe8,3),1,-1,target,1,0);
  child(s.field4ab0.fieldc,0x274,actor);
  child(s.field4b1c,0x790,0x2a,s.field4ab0.fieldc,actor);
  yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(58));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
