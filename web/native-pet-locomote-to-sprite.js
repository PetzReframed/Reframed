import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetState} from './native-pet-state.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
// LocomoteToSprite4f4990..4f49fd (complete109 bytes):
// bdf4fd9765ce00ad827bacc2c8890c26dc85a26f7b77a54cf936a05a5569e711.
export function createNativePetLocomoteToSprite(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native locomote-to-sprite requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native locomote-to-sprite requires synchronous ${name}.`);return result;};
 function reset(actor,table,flag){
  if(world.invokeNativeLocomoteToSpriteOwnerVirtual!==undefined)call('invokeNativeLocomoteToSpriteOwnerVirtual',actor,table,0x84,flag,5);
  else if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
   if(world.resetStack===undefined)createNativeStackReset(actor,world).resetStack(flag,5);else call('resetStack',actor,flag,5);
  }else call('invokeUnknownNativeLocomoteToSpriteOwnerVirtual',actor,table,0x84,flag,5);
 }
 function* executeTask(actor,target){
  createNativeReferenceLink(world).assign(actor.execution.field3dc8,target===0?null:target);
  reset(actor,actor.execution.field0,0);
  yield* createNativePetState(actor,world).newStateTask(3);
 }
 // Complete action-entry bodies4f3bc0/4f3cb0/4f4c10/4f50f0/4f48b0.
 function* actionTask(actor,slot,...args){
  const s=actor.execution,links=createNativeReferenceLink(world);
  const target=args[slot===0x6b0?1:0];links.assign(s.field4b10,target===0?null:target);
  if(slot===0x654)links.assign(s.field4b20,args[0]===0?null:args[0]);
  if(slot===0x6d0){links.assign(s.field4b20,args[2]===0?null:args[2]);const table=s.field0;s.field4b30=args[1];s.flag4b88=args[3]&255;reset(actor,table,0);}
  else reset(actor,s.field0,slot===0x64c?1:0);
  if(slot===0x654)s.field3c7c=args[1];
  yield* createNativePetState(actor,world).newStateTask(({0x64c:18,0x654:19,0x6d0:24,0x6e8:32,0x6b0:29})[slot]);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 const action=(...args)=>runNativeSynchronousTask(actionTask(...args));
 return{execute,executeTask,action,actionTask};
}
