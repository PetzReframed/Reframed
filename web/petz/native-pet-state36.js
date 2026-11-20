import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetEatFood} from './native-pet-eat-food.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';

// State36 descriptor5be01c (eat a captured sprite): complete4fde60..4fdf7c.
// Entered through Pet+67c (Plan23 eatCapturedSprite). Entry clears +4b6c and
// requests action0x9f; exit calls +600. While bit2 of +3068 is set and the
// mouth (+3310) is not ball3, the +4b1c target is attached to ball3 (+394).
// Once +4b6c latches or +330c holds a sprite, bit0 eats it (+4d4) and ends
// the goal with3; a completed script otherwise ends it with4.
export function createNativePetState36(world){
 const fail=name=>{throw Error(`Native state36 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState36Virtual!==undefined)return call('invokeNativeState36Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if(slot===0x4d4)return createNativePetEatFood(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeState36Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 const bit=(s,n)=>((s.field3068>>>n)&1)!==0; //47e620: live bit test
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,end=phase=>{const manager=s.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
  if(low(enter)){s.flag4b6c=0;child(actor,0x8b8,0x9f);}
  if(low(exit)){child(actor,0x600);return;}
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(bit(s,2)){const mouth=s.field3310;if(mouth!==child(actor,0xe8,3)){const target=s.field4b1c;child(actor,0x394,target,child(actor,0xe8,3),0,-1,0,1,0);}}
  if(!low(s.flag4b6c)&&nil(s.field330c))return yield* end(4);
  if(bit(s,0)){s.flag4b6c=1;child(actor,0x4d4,s.field330c);s.flag3ea0=1;return yield* end(3);}
  if(status.field0&1)return yield* end(4);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
