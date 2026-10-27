import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';

// State66 descriptor5bf614: complete575f00..575fc9. Entered through Pet+644
// (Plan63 painted). Action377/378 depends on +4912; each completed script
// repeats action378 until the third, which ends the goal with3.
export function createNativePetState66(world){
 const fail=name=>{throw Error(`Native state66 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState66Virtual!==undefined)return call('invokeNativeState66Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeState66Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  if(low(enter)){child(actor,0x8b8,low(s.flag4912)?377:378);s.field4b68=0;}
  if(low(exit))return;
  if(low(s.flag4912)){child(actor,0x84,0,5);child(actor,0x8b8,377);}
  const status={field0:0};if(low(child(actor,0x4a0,status))||!(status.field0&1))return;
  s.field4b68=(s.field4b68+1)|0;
  if(s.field4b68>2){const manager=s.field3d50;return yield* createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,3);}
  child(actor,0x8b8,378);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
