import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {randomSample} from './goal-selection.js';
// State7/table5bf140: StateTripAndSkid527960..527a68.
export function createNativePetStateTripAndSkid(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native trip-and-skid state requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native trip-and-skid state requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const child=(a,t,slot,...args)=>world.invokeNativeTripAndSkidStateVirtual===undefined?createNativePetState13(world).invoke(a,t,slot,...args):call('invokeNativeTripAndSkidStateVirtual',a,t,slot,...args);
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeTripAndSkidStateStackBytes',actor,4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native trip-and-skid state requires shared actor and4 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),out=createNativeHeapRecordViews(heap,raw).record(0,4),s=actor.execution;heap.writePointer(raw,0,input);
  const drift=value=>createNativeFudgerControls(actor,world).setDriftTarget(0x1e0,value),v=(slot,...args)=>child(actor,s.field0,slot,...args);
  try{
   if(low(enter)){const table=s.field0;s.flag4b6c=0;child(actor,table,0x8b8,22);}
   if(low(exit)){drift(0);s.flag214=1;}
   else if(!low(v(0x4a0,out))){
    if(s.field3068&(1<<12)){const random=world.nextRandom;if(typeof random!=='function')throw Error('Native trip-and-skid state requires nextRandom.');const sample=()=>randomSample(()=>random.call(world))>>2;if(sample()%100<15){const table=s.field0,angle=child(actor,table,0x374,actor);child(actor,table,0x3a0,10,angle);}s.flag214=0;drift(sample()%8-4);}
    if(out.field0&1){if(!low(s.flag4b6c)){drift(0);s.flag214=1;}if(world.newNativeTripAndSkidState===undefined)(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(4)));else (yield* resolveNativeTaskResultTask(call('newNativeTripAndSkidState',actor,4)));}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask};
}
