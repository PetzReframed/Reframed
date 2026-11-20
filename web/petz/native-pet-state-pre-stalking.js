import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
// State30/table5bdd50, complete4f6650..4f67cd. The incoming actor and
// enter argument cells are reused as script output and distance conversion.
export function createNativePetStatePreStalking(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pre-stalking requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pre-stalking requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(a,t,slot,...args){if(world.invokeNativePreStalkingVirtual!==undefined)return call('invokeNativePreStalkingVirtual',a,t,slot,...args);if([0xdc,0x8b8,0x318].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x8c0)return createNativePetStateLedgeJump(world).invoke(a,t,slot,...args);return createNativePetState13(world).invoke(a,t,slot,...args);}
 function* executeTask(input,enter,exit){const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),h=nativeRuntimeMemoryFor(actor),bytes=call('getNativePreStalkingStateStackBytes',actor,24);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native pre-stalking requires shared storage and24 stack bytes.');const raw=h.registerStackStorage(bytes),c=createNativeHeapRecordViews(h,raw),s=actor.execution,status=c.record(16,4),temporary=c.record(20,4),first=c.record(0,8),second=c.record(8,8),v=(slot,...a)=>child(actor,s.field0,slot,...a);h.writePointer(raw,16,input);temporary.field0=Number(enter)|0;
  try{if(low(enter)){const target=s.field4b1c,t=s.field0;child(actor,t,0xdc,1,target,0,2500,0);v(0x8b8,97);v(0x8c0,314);}if(!low(exit)&&!low(v(0x4a0,status))){v(0x318,first,actor);const target=s.field4b1c,t=s.field0;child(actor,t,0x318,second,target);const x=(first.field0-second.field0)|0,y=(first.field4-second.field4)|0;temporary.field0=(Math.imul(x,x)+Math.imul(y,y))|0;const square=temporary.field0,root=Math.sqrt(square);if(root!==0)temporary.field0=Math.trunc(root)|0;const distance=nativeRoundedPointDistance({x:first.field0,y:first.field4},{x:second.field0,y:second.field4});if(distance<Math.imul(s.field3e04,3))v(0x84,1,5);if(status.field0&1){const manager=s.field3d50,t=manager.field0;if(world.invokeNativePreStalkingManagerVirtual!==undefined)(yield* resolveNativeTaskResultTask(call('invokeNativePreStalkingManagerVirtual',actor,manager,t,0x5c,3)));else (yield* resolveNativeTaskResultTask(createNativePlanCatMoment(world).managerVirtualTask(actor,manager,t,0x5c,3)));}}h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask};
}
