import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
// Plan22 dropZone/table5beac8,558a10..558b9f; nine-way table558ba0.
// Incoming owner argument reused for saved Plan ID.
export function createNativePlanDropZone(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native drop-zone plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native drop-zone plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeDropZonePlanVirtual===undefined?base.ownerVirtualTask(a,t,slot,...args):call('invokeNativeDropZonePlanVirtual',a,t,slot,...args));}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeDropZonePlanStackBytes',4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native drop-zone plan requires shared actor and4 argument bytes.');
  const raw=heap.registerStackStorage(bytes),saved=createNativeHeapRecordViews(heap,raw).record(0,4),s=actor.execution,status=plan.field34;saved.field0=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50,t=r.field0;return world.invokeNativeDropZonePlanManagerVirtual===undefined?base.managerVirtual(actor,r,t,slot,...args):call('invokeNativeDropZonePlanManagerVirtual',actor,r,t,slot,...args);},mTask=function*(slot,...args){const r=s.field3d50,t=r.field0;return yield* resolveNativeTaskResultTask(world.invokeNativeDropZonePlanManagerVirtual===undefined?base.managerVirtualTask(actor,r,t,slot,...args):call('invokeNativeDropZonePlanManagerVirtual',actor,r,t,slot,...args));},jump=function*(n){return yield* mTask(0x68,plan,n);};
  function* body(){if(status===0){const mode=plan.field28;plan.field34=1;if(mode===1){(yield* jump(4));return;}}
   switch(plan.field38){
    case 0:{plan.field4c=8;v(0x740);const size=s.field3e04,y=s.field4b74,x=s.field4b70;s.field3d5c=Math.trunc(size/3)|0;const table=s.field0;s.flag3d71=0;(yield* ownerTask(actor,table,0x6b4,x,y));break;}
    case 1:if(v(0x33c,plan.field14)!==actor){(yield* mTask(0x58));return;}if(plan.field40>=10){(yield* jump(4));return;}break;
    case 4:plan.field4c=8;if(!low(v(0x36c,plan.field14))){(yield* mTask(0x58));return;}(yield* vTask(0x678,78,0));break;
    case 8:{const current=(yield* mTask(0xc)),target=current.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));return;}
   }
   if(saved.field0!==plan.field4)return;const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
