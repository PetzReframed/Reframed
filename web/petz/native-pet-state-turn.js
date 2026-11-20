import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
// State6/table5bf150, complete5277f0..5278d2, 226 bytes.
// 7c2d85b465511cebb62cb1b9175423d403aadd0101bf3155574e9ea274b02cf0.
export function createNativePetStateTurn(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native turn state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native turn state requires synchronous ${n}.`);return r;};
 function child(actor,table,slot,...args){if(world.invokeNativeTurnStateVirtual!==undefined)return call('invokeNativeTurnStateVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args);if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);}if(world.invokeUnknownNativeTurnStateVirtual===undefined)throw Error(`Native turn state requires owner+${slot.toString(16)} for table0x${Number(table?.address).toString(16)}.`);return call('invokeUnknownNativeTurnStateVirtual',actor,table,slot,...args);}
 function* executeTask(input,enter,exit){const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native turn state requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(4)),status=createNativeHeapRecordViews(heap,raw).record(0,4);heap.writePointer(raw,0,input);
  try{
   if(low(enter)){let magnitude=s.field4b94;if(magnitude<0)magnitude=(-magnitude)|0;const action=(magnitude>64?40:39)-(s.field4b94>0?2:0),duration=s.field4b90,table=s.field0;child(actor,table,0x90,0x40000039,0,1000,0x4000003a,0,duration,0x40000063);child(actor,s.field0,0x8b8,action);}
   if(low(exit))createNativeFudgerSetup(actor,world).resetStackFudger(0x1e0);
   else if(!low(child(actor,s.field0,0x4a0,status))&&(status.field0&1)){s.flag4b88=0;(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(4)));}
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask};
}
