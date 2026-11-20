import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
// Plan0 actNeglected/table5bec28. Complete5525b0..552774 with explicit phase
// compares (0, 4, 8; no table). Phase4 copies banner 16/17 (490a00 parity) from
// the cursor's (4b3c80 -> 66a240) +3650 records into the shared 576-byte banner
// 647d28 before requesting action 501. The remainder-1 test precedes the
// saved-plan check and completes when +72c(self,7) is below PetzInfo +1c.
export function createNativePlanActNeglected(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native actNeglected plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native actNeglected plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const route=(a,t,slot,args)=>{if(!known(t))return null;if(slot===0x3c4)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};return null;};
 function owner(a,t,slot,...args){if(world.invokeNativeActNeglectedPlanVirtual!==undefined)return call('invokeNativeActNeglectedPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeActNeglectedPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeActNeglectedPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function copyBanner(index){
  const banner=world.global66a240,storage=banner.execution.field3650,heap=nativeRuntimeMemoryFor(storage);
  if(world.global647d28===undefined)throw Error('Native actNeglected plan requires global647d28 banner storage.');
  const source=heap.bytes(storage,Math.imul(index,576),576),destination=heap.bytes(world.global647d28,0,576);
  for(let i=0;i<144;i++)destination.set(source.subarray(i*4,i*4+4),i*4);
 }
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeActNeglectedPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeActNeglectedPlanManagerVirtual',receiver,t,slot,...args));};
  function* complete(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  if(phase===0){
   v(0x3c4);let angle=v(0x374,actor);if(angle<0)angle=(-angle)|0;
   if(angle<0x60){yield* m(0x68,plan,4);return;}
   const target=plan.field14,table=s.field0,action=(draw()%100>=50?1:0)+0x42;
   yield* ownerTask(actor,table,0x6e0,action,0,target,target,1);
  }else if(phase===4){
   const index=draw()%2===0?16:17;copyBanner(index);
   const target=plan.field14;yield* ownerTask(actor,s.field0,0x6e0,0x1f5,0,target,target,1);
  }else if(phase===8){yield* complete();return;}
  if(plan.field38%4===1){
   const info=s.field4b64;
   if(v(0x72c,actor,7)<info.field1c){v(0x84,0,5);yield* complete();return;}
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
