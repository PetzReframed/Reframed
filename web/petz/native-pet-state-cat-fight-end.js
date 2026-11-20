import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetCatFightHelpers} from './native-pet-cat-fight-helpers.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {randomSample} from './goal-selection.js';
// State84 CatFightEnd/table5bde6c, complete4fa360..4fa425.
// Animation status reuses the incoming owner argument; no local outputs.
export function createNativePetStateCatFightEnd(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native cat-fight end requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native cat-fight end requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,helpers=createNativePetCatFightHelpers(world);
 function invoke(a,t,slot,...args){if(world.invokeNativeCatFightEndVirtual!==undefined)return call('invokeNativeCatFightEndVirtual',a,t,slot,...args);if(known(t)&&slot===0xb4)return createNativeLayeredActions(a,world).resetLayeredAction(...args);return helpers.invoke(a,t,slot,...args);}
 function* invokeTask(a,t,slot,...args){if(world.invokeNativeCatFightEndVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCatFightEndVirtual',a,t,slot,...args));return yield* helpers.invokeTask(a,t,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatFightEndStateStackBytes',actor,4);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native cat-fight end requires shared actor and4 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),status=createNativeHeapRecordViews(heap,raw).record(0,4);heap.writePointer(raw,0,input);
  const v=(slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
  function* body(){
   if(low(enter)){v(0x3a0,-1,666);v(0x84,2,5);v(0xbc);v(0x8b8,273);v(0xb4,0);const table=actor.execution.field0,choice=(randomSample(()=>call('nextRandom'))>>2)%2===1?24:32;invoke(actor,table,0x820,choice);}
   if(low(exit)){yield* invokeTask(actor,actor.execution.field0,0x4c0,1);return;}
   if(!low(v(0x4a0,status))&&(status.flag0&1))yield* invokeTask(actor,actor.execution.field0,0x4c0,1);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,invoke};
}
