import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetState21} from './native-pet-state21.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';

// State69 descriptor5bdebc: complete4fa960..4fab2b, entered through Pet+6c8
// (Plan55 mountSprite). Entry requests action372; the first completed update
// attaches the target (+394, ball20 to ball3 or49 by the target's +18c(1));
// the second snapshots its +318 point; afterwards a target back within15 of
// that snapshot (+3d8) stands the pet up and ends the goal with4.
export function createNativePetState69(world){
 const fail=name=>{throw Error(`Native state69 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState69Virtual!==undefined)return call('invokeNativeState69Virtual',actor,table,slot,...args);
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0x4a0||slot===0x3a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x3d8)return createNativePetState21(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeState69Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* complete(actor,phase){const manager=actor.execution.field3d50;return yield* createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);}
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  if(low(enter)){s.field4b68=0;s.flag4b6c=0;child(actor,0x8b8,372);}
  if(low(exit)){s.flag49a0=0;child(actor,0x3a0,-1,666);child(actor,0x600);return;}
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(s.field4b68===1){
   const target=s.field4b1c,kind=invoke(target,target.execution.field0,0x18c,1),ball=kind===0?3:49;
   //+e8 cleans its one argument; the remaining pushes become +394's tail.
   child(actor,0x394,s.field4b1c,child(actor,0xe8,20),0,ball,0,1,0);
  }
  if(s.field4b68===2){const p=child(actor,0x318,{},s.field4b1c);s.field49a4=p.field0;s.field49a8=p.field4;}
  const q=child(actor,0x318,{},s.field4b1c);
  if(s.field4b68>=2&&low(child(actor,0x3d8,q.field0,q.field4,s.field49a4,s.field49a8,15))){child(actor,0x84,1,5);return yield* complete(actor,4);}
  s.field4b68=(s.field4b68+1)|0;
  if((s.field3068&1)!==0)s.flag4b6c=1; //47e620(0): live bit0 test of +3068
  if(status.field0&1){child(actor,0x3a0,-1,666);return yield* complete(actor,3);}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
