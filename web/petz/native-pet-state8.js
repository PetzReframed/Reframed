import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
// State8/table5bf130,527af0..527c46. Eight automatic bytes plus the
// four-byte incoming actor argument reused as the script-result output.
export function createNativePetState8(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native state8 requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native state8 requires synchronous ${n}.`);return r;};
 function invoke(a,t,slot,...args){if(world.invokeNativeState8Virtual!==undefined)return call('invokeNativeState8Virtual',a,t,slot,...args);if(known(t)){if(slot===0x84)return createNativePlanPickUpSprite(world).ownerVirtual(a,t,slot,...args);if(slot===0x3b0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);}return createNativePetStateLocomotion(world).invoke(a,t,slot,...args);}
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeState8StackBytes',12);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native state8 requires shared actor and8 automatic plus4 argument bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,point=views.record(0,8),result=views.record(8,4);heap.writePointer(raw,8,input);
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args);
  function* bodyTask(){
   if(low(enter)){v(0x8b8,1);v(0x56c,0);s.field4b8c=0;}
   if(low(exit))return;
   v(0x318,point,s.field3dd4);const area=world.global66a820,table=area.field0,floor=world.invokeNativeState8AreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,table,point):call('invokeNativeState8AreaVirtual',area,table,0xbc,point);
   if(floor<point.field4){v(0x84,0,5);(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(4)));return;}
   if(low(v(0x4a0,result))||!(result.flag0&1))return;
   const age=s.field4b8c,random=world.nextRandom;s.field4b8c=(age+1)|0;
   const percent=()=>randomSample(()=>{if(typeof random!=='function')throw Error('Native state8 requires captured RNG.');return random.call(world);})>>2;
   if(age>2&&percent()%100<25){const m=s.field3d50;if(world.invokeNativeState8ManagerVirtual!==undefined)(yield* resolveNativeTaskResultTask(call('invokeNativeState8ManagerVirtual',m,m.field0,0x5c,4)));else (yield* resolveNativeTaskResultTask(createNativePetStateEnterDoor(world).managerVirtualTask(m,0x5c,4)));return;}
   v(0x8b8,1);if(percent()%100<50)v(0x56c,0);else v(0x3b0);v(0x4a0,result);
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
