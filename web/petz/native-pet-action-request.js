import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {randomSample} from './goal-selection.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetState} from './native-pet-state.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
//Pet virtual6e0,4f4f80..4f5051. No EH: failures retain reached stores and
//reference mutations. The reset table is loaded only after both assignments.
export function createNativePetActionRequest(world){
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Pet action request requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native Pet action request requires synchronous ${name}.`);return value;};
 function* requestTask(actor,action,flag,first,second,reset){
  const s=actor.execution,links=createNativeReferenceLink(world);
  s.field4b30=action;
  links.assign(s.field4b10,first);links.assign(s.field4b20,second);
  s.flag4b88=flag&255;
  if(reset&255){const table=s.field0;
   if(world.invokeNativePetActionRequestVirtual!==undefined)call('invokeNativePetActionRequestVirtual',actor,table,0x84,0,5);
   else if(known(table)){
    if(world.resetStack===undefined)createNativeStackReset(actor,world).resetStack(0,5);
    else call('resetStack',actor,0,5);
   }else call('invokeUnknownNativePetActionRequestVirtual',actor,table,0x84,0,5);
  }
  yield* createNativePetState(actor,world).newStateTask(1);
 }
 // Pet+7204f58e0..4f59e5; +7284f5c60..4f5c6d.
 function* targetRequestTask(actor,target,action,flag){
  const s=actor.execution,links=createNativeReferenceLink(world);
  function child(slot,...args){const table=s.field0;if(world.invokeNativePetActionRequestVirtual!==undefined)return call('invokeNativePetActionRequestVirtual',actor,table,slot,...args);if(!known(table))return call('invokeUnknownNativePetActionRequestVirtual',actor,table,slot,...args);if(slot===0x2b8)return (randomSample(()=>call('nextRandom'))>>2)%100<args[0];if(slot===0x84)return world.resetStack===undefined?createNativeStackReset(actor,world).resetStack(...args):call('resetStack',actor,...args);return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);}
  const cursor=('global66a338'in world)?world.global66a338:call('getNativeCursorSprite4ba5a0');
  if(target===cursor&&(Number(child(0x2b8,90))&255))child(0x3b0);
  else child(0xdc,1,target,0,2500,0);
  s.field4b30=action;links.assign(s.field4b10,target);links.assign(s.field4b20,target);
  // The reset root is captured before the original BYTE store.
  const table=s.field0;s.flag4b88=Number(flag)&255;
  if(world.invokeNativePetActionRequestVirtual!==undefined)call('invokeNativePetActionRequestVirtual',actor,table,0x84,0,5);
  else if(known(table)){if(world.resetStack===undefined)createNativeStackReset(actor,world).resetStack(0,5);else call('resetStack',actor,0,5);}
  else call('invokeUnknownNativePetActionRequestVirtual',actor,table,0x84,0,5);
  return yield* createNativePetState(actor,world).newStateTask(1);
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x720)return targetRequest(actor,...args);if(known(table)&&slot===0x728)return args[0].execution.field3d04;if(known(table)&&slot===0x6e0)return request(actor,...args);return call('invokeUnknownNativePetActionRequestVirtual',actor,table,slot,...args);}
 function* invokeTask(actor,table,slot,...args){if(known(table)&&slot===0x720)return yield* targetRequestTask(actor,...args);if(known(table)&&slot===0x728)return args[0].execution.field3d04;if(known(table)&&slot===0x6e0)return yield* requestTask(actor,...args);return yield* resolveNativeTaskResultTask(call('invokeUnknownNativePetActionRequestVirtual',actor,table,slot,...args));}
 const request=(...args)=>runNativeSynchronousTask(requestTask(...args));
 const targetRequest=(...args)=>runNativeSynchronousTask(targetRequestTask(...args));
 return{request,requestTask,targetRequest,targetRequestTask,invoke,invokeTask};
}
