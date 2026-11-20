import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';

// Toss states entered through Pet+714 (Plan98 tossSpriteWithPet):
// State79 toss 5bdeec (4fb250..4fb388), State80 wait 5bdefc (4fb430..4fb52d)
// and State81 catch 5bdf0c (4fb5d0..4fb6f9). 79 throws: on its first completed
// script it pauses, mouths the +4b1c sprite with ball20 and requests 0x204/
// 0x206; the second sends the pet to 80. 80 watches the partner (+4b2c) and,
// once that partner is latched in 79 with four stacked frames left, catches
// (81). 81 takes the sprite on its second update, hands it +274(pet) and on a
// completed script either ends the goal with3 (15%) or throws again (79).
export function createNativePetStateToss(world){
 const fail=name=>{throw Error(`Native toss states require ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeTossStateVirtual!==undefined)return call('invokeNativeTossStateVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x8b4)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if([0x3a0,0x3ac,0x4a0,0xdc].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
  }
  if(slot===0x274&&(nativeFamilyRoomToyKind(table)||isNativeEnchantedBoxTable(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&[0x274,0x220,0x2a8].includes(slot))return slot===0x274?createNativeToyUse(world,invoke).use(actor,...args):slot===0x220?setNativeAlpoHolder(actor,world,...args):undefined; //State81 on a Mouse: MouseSprite 5b7124 keeps AlpoSprite::SetUsed 4a88f0, SetGrabbing 4a86e0 and the pets' RET 8 PlayFoleySound 519180
  return call('invokeUnknownNativeTossStateVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function stateId(pet){
  const machine=pet.execution.field3d00,table=machine.field0;
  if(world.invokeNativeTossStateMachineVirtual!==undefined)return call('invokeNativeTossStateMachineVirtual',pet,machine,table,8);
  if(isNativeBreedStateVtable(table)||[0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address))return machine.field4;
  return call('invokeUnknownNativeTossStateMachineVirtual',pet,machine,table,8);
 }
 const end=(actor,phase)=>{const manager=actor.execution.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
 const next=(actor,id)=>resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(id));
 // The mouth grab shared by 79 and 81: +e8(0x14) cleans one argument, so +394
 // receives the pre-pushed (0,-1,0,1,0) after the target and ball.
 function grab(actor){const target=actor.execution.field4b1c,ball=child(actor,0xe8,0x14);child(actor,0x394,target,ball,0,-1,0,1,0);return target;}
 function* toss(actor,enter,exit){
  const s=actor.execution;
  if(low(enter)){
   const current=s.field302c;
   if(current===child(actor,0x8b4,0x1a)){s.flag4b6c=1;child(actor,0x8b8,0x206);}
   else{s.flag4b6c=0;createNativeActionTransitions(actor,world).pushTransitionToAction(child(actor,0x8b4,1));}
  }
  if(low(exit))return;
  const status={field0:0};if(low(child(actor,0x4a0,status))||!(status.field0&1))return;
  if(low(s.flag4b6c)){child(actor,0x3a0,-1,0x29a);yield* next(actor,80);return;}
  s.flag4b6c=1;child(actor,0x3a0,-1,0x29a);grab(actor);
  child(actor,0x8b8,0x204);child(actor,0x8b8,0x206);child(actor,0x4a0,{field0:0});
 }
 function* wait(actor,enter,exit){
  const s=actor.execution;
  if(low(enter)){s.flag4b6c=0;child(actor,0xdc,1,s.field4b1c,1,2500,0);child(actor,0x8b8,0x1b);}
  if(low(exit))return;
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  const partner=s.field4b2c,partnerState=stateId(partner);
  if(low(s.flag4b6c)&&partnerState===0x4f&&low(partner.execution.flag4b6c)){
   child(actor,0x3ac);
   if(createNativeStackScheduling(partner,world).getStackRemaining()===4){yield* next(actor,81);return;}
  }
  if(!(status.field0&1))return;
  s.flag4b6c=1;child(actor,0x8b8,0x1b);child(actor,0x4a0,status);
 }
 function* catchState(actor,enter,exit){
  const s=actor.execution;
  if(low(enter)){s.field4b68=0;child(actor,0x84,2,5);child(actor,0xbc);child(actor,0x8b8,0x207);child(actor,0x8b8,0x205);}
  if(low(exit))return;
  s.field4b68=(s.field4b68+1)|0;
  if(s.field4b68===2){
   child(actor,0x3ac);const partner=s.field4b2c;invoke(partner,partner.execution.field0,0x3a0,-1,0x29a);
   const target=grab(actor);invoke(target,target.execution.field0,0x274,actor);
  }
  const status={field0:0};if(low(child(actor,0x4a0,status))||!(status.field0&1))return;
  if(draw()%100<15){yield* end(actor,3);return;}
  yield* next(actor,79);
 }
 const bodies={79:toss,80:wait,81:catchState};
 function* executeTask(actor,enter,exit,id){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const body=bodies[id];if(!body)fail(`toss state ${id}`);
  yield* body(actor,enter,exit);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
