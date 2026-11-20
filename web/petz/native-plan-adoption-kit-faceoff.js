import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan1/table5bec18,5527c0..5529d6; tables5529d8/5529f0.
// Eight automatic point bytes plus the incoming owner argument reused for ID.
export function createNativePlanAdoptionKitFaceoff(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native adoption-kit faceoff requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native adoption-kit faceoff requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanPickUpSprite(world),links=createNativeReferenceLink(world);
 function owner(a,t,slot,...args){if(world.invokeNativeAdoptionKitFaceoffVirtual!==undefined)return call('invokeNativeAdoptionKitFaceoffVirtual',a,t,slot,...args);if(slot===0x6c0&&known(t))return createNativePetAlertActions(world).invoke(a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeAdoptionKitFaceoffVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeAdoptionKitFaceoffVirtual',a,t,slot,...args));if(slot===0x6c0&&known(t))return yield* resolveNativeTaskResultTask(createNativePetAlertActions(world).invoke(a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeAdoptionKitFaceoffPlanStackBytes',12);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native adoption-kit faceoff requires shared actor and12 scratch bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),saved=views.record(8,4),s=actor.execution,status=plan.field34;saved.field0=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const manager=s.field3d50,table=manager.field0;return world.invokeNativeAdoptionKitFaceoffManagerVirtual===undefined?base.managerVirtualTask(actor,manager,table,slot,...args):call('invokeNativeAdoptionKitFaceoffManagerVirtual',actor,manager,table,slot,...args);};
  function* body(){
   if(status===0){plan.field34=1;plan.field58=0;}
   switch(plan.field38){
    case 0:{v(0x740);const target=plan.field24,table=s.field0;owner(actor,table,0x318,point,target);const x=point.field0,y=point.field4,ref=s.field3dd8;s.field3d68=128;const watched=plan.field24,previous=ref.fieldc;point.field0=(x+200)|0;point.field4=(y+100)|0;if(watched!==previous){if(ref.field4!==ref)links.detach(ref);ref.fieldc=watched;if(watched!==null&&watched!==0){const resourceBase=watched.field130,referenceTable=ref.field0,adjusted=(resourceBase.field4+0x130)|0;if([NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_REFERENCE_LINK_VTABLE].includes(referenceTable))links.link(ref,call('resolveReferenceLinkHead',watched,adjusted));else call('linkBallStateResource',ref,referenceTable,watched,adjusted);}}const vertical=point.field4,horizontal=point.field0,root=s.field0;(yield* ownerTask(actor,root,0x6b4,horizontal,vertical));if(saved.field0!==plan.field4)return;const liveTarget=plan.field24,liveTable=s.field0;owner(actor,liveTable,0x6c0,liveTarget);break;}
    case 4:{v(0x740);const table=s.field0;s.field3d68=64;const target=plan.field24;(yield* ownerTask(actor,table,0x6b8,target));break;}
    case 8:{const target=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6e0,609,0,target,target,1));break;}
    case 10:if((randomSample(()=>call('nextRandom'))>>2)%100<75){(yield* resolveNativeTaskResultTask(m(0x68,plan,8)));return;}break;
    case 12:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
   }
   if(saved.field0!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
