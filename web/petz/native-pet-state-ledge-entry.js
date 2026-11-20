import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {randomSample} from './goal-selection.js';
// State43/table5bf2c4 complete5215e0..521791; angle bounds524460..52454e.
export function createNativePetStateLedgeEntry(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native ledge-entry state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native ledge-entry state requires synchronous ${n}.`);return r;};
 function bounds(actor,min,max,next){const direction=actor.execution.field4958,values={1:[14,114,64,44],2:[-114,-14,-64,44],5:[-50,50,0,44],6:[-114,-14,-64,47],7:[14,114,64,47]}[direction];if(values){min.field0=values[0];max.field0=values[1];actor.execution.field3ccc=values[2];next.field0=values[3];}}
 function child(actor,table,slot,...args){if(world.invokeNativeLedgeEntryVirtual!==undefined)return call('invokeNativeLedgeEntryVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x528)return bounds(actor,...args);if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);if(slot===0xdc||slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x8c0||slot===0x8c4){const species=slot===0x8c0?0:1;if(child(actor,actor.execution.field0,0x18c,1)!==species)return;let action=args[0],s=actor.execution;if(!(action>=0&&action<s.field339c)&&!(action>=100000&&action<((s.field33b0+100000)|0)))action=species===0?210:305;return child(actor,s.field0,0xac,action,-1,0);}if([0x18c,0x8b8,0xac].includes(slot))return createNativePetActionMapping(world).invoke(actor,table,slot,...args);}return call('invokeUnknownNativeLedgeEntryVirtual',actor,table,slot,...args);}
 function* executeTask(input,enter,exit){const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native ledge-entry state requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(20)),views=createNativeHeapRecordViews(heap,raw),max=views.record(0,4),next=views.record(4,4),status=views.record(8,4),min=views.record(16,4);heap.writePointer(raw,16,input);next.field0=0;const v=(slot,...args)=>child(actor,s.field0,slot,...args),outside=()=>v(0x374,actor)<min.field0||v(0x374,actor)>max.field0;
  try{
   if(low(enter)){v(0xdc,1,s.field4aec,0,2500,0);if(!low(s.flag4b88)){v(0x528,min,max,next);if(outside()&&v(0x18c,1)===0){const direction=s.field4958;if([1,2,6,7].includes(direction)){let angle=v(0x374,actor);if(angle<0)angle=(-angle)|0;v(0x8c0,322+Number(direction===1||direction===7?angle<64:angle>=64));}}if((randomSample(()=>call('nextRandom'))>>2)%100<50)v(0x8b8,1);}}
   if(!low(exit)&&!low(v(0x4a0,status))&&(status.field0&1)){v(0x528,min,max,next);if(!outside())yield* createNativePetState(actor,world).newStateTask(next.field0);else{const m=s.field3d50,t=m.field0;if(world.invokeNativeLedgeEntryManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeLedgeEntryManagerVirtual',actor,m,t,0x5c,4));else if(t?.address===0x5bf1ec){m.field14[0].field74=4;if(m.field0?.address===0x5bf1ec)yield* createNativePettingCleanup(actor,world).updateGoalsTask(m);else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14));}else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x5c,4));}}
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,bounds,invoke:child};
}
