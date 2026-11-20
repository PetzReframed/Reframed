import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
// Plan96 swatSprite,56be60..56c15f. Nine entries share a live signed-phase tail.
export function createNativePlanSwatSprite(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native swat plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native swat plan requires synchronous ${n}.`);return r;},fallback=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeSwatPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSwatPlanOwnerVirtual',a,t,slot,...args));
  if(known(t)){
   if(slot===0x490)return yield* resolveNativeTaskResultTask(getNativeBreedVtableEvidence(t)?.name==='Labrador.dog'&&low(args[0])?60:30); //4cfe60 RET4, verified breed imports.
   if(slot===0x348)return yield* resolveNativeTaskResultTask(createNativePetStateVirtuals(world).invoke(a,t,slot,...args));
   if(slot===0x328||slot===0x270)return yield* resolveNativeTaskResultTask(createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args));
   if(slot===0x70c){owner(a,a.execution.field0,0x84,0,5);createNativeReferenceLink(world).assign(a.execution.field4b10,args[0]);return yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(getNativeBreedVtableEvidence(t)?.name==='Pig.dog'?a.execution.field4be0:62));}
  }
  return yield* resolveNativeTaskResultTask(fallback.ownerVirtualTask(a,t,slot,...args));
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const heap=nativeRuntimeMemoryFor(input),bytes=call('getNativeSwatPlanStackBytes',40);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==40)throw Error('Native swat plan requires40 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);let retained=null;
  try{
   const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,id=plan.field4;
   const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=function*(slot,...args){const gm=s.field3d50;return world.invokeNativeSwatPlanManagerVirtual===undefined?yield* fallback.managerVirtualTask(actor,gm,gm.field0,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativeSwatPlanManagerVirtual',actor,gm,gm.field0,slot,...args));};
   const sample=()=>randomSample(()=>call('nextRandom'))>>2,range=(a,b)=>a+sample()%(b-a+1);
   let speed=v(0x490,0);
   if(plan.field34===0){plan.field34=1;plan.flag6c=0;if(low(v(0x358,plan.field14))){plan.field50=range(20,30);speed=v(0x490,1);}else{const upper=sample()%100<50?15:30;plan.field50=range(10,upper);}}
   let returned=false;
   const complete=function*(){const goal=yield* m(0xc),target=goal.field14,table=s.field0,empty=world.global66acf8===undefined?call('getNativeNullSprite'):world.global66acf8;owner(actor,table,0x8a8,target,empty,1,0);yield* m(0x54);};
   switch(plan.field38){
    case 0:{v(0x740);const distance=s.field3e04;s.field3d68=speed;s.field3d5c=Math.trunc(distance/2);if(low(v(0x350))&&low(v(0x348,plan.field14))){
     for(const n of[8,12,16,20])views.pointers.add(n);retained=createNativePetStartupWorldReferences(world).caseReference(views.record(8,16));const target=retained.fieldc,table=s.field0,bottom=owner(actor,table,0x328,views.record(24,16),target).field4;
     const ref=retained,next=ref.field4;retained=null;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}
     const targetPoint=views.record(0,8);v(0x318,targetPoint,plan.field14);if(((targetPoint.field4-bottom)|0)<100)s.field3d5c=s.field3e04;
    }s.flag3d74=plan.flag6c;plan.flag6c=0;const table=s.field0;s.field3d6c=2;(yield* ownerTask(actor,table,0x6b8,plan.field14));break;}
    case 4:plan.field4c=0;(yield* vTask(0x70c,plan.field14));break;
    case 5:if(!low(v(0x358,plan.field14))&&v(0x314,plan.field14)>s.field3e04){plan.flag6c=1;yield* m(0x68,plan,0);returned=true;}break;
    case 8:yield* complete();returned=true;break;
   }
   if(!returned&&id===plan.field4){let finish=true;if(plan.field38%4===1){if(plan.field3c>plan.field50){yield* complete();finish=false;}else if(low(v(0x270,plan.field14))&&low(v(0x358,plan.field14))){yield* m(0x58);finish=false;}}
    if(finish){const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* m(0x50,plan);}else if(phase===3)yield* m(0x58);}}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}
  heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
