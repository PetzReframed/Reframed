import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanSleepOnSprite} from './native-plan-sleep-on-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {randomSample} from './goal-selection.js';
// Plan13 catNap/table5beb58. Complete555c40..556127; 14 targets556128/map556160.
// Sixteen locals hold the phase-1 tail's temporary empty-sprite reference; the
// incoming owner argument (bytes16..19 here) is reused for the saved plan ID.
export function createNativePlanCatNap(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native catNap plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native catNap plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanSleepOnSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 function owner(a,t,slot,...args){if(world.invokeNativeCatNapPlanVirtual!==undefined)return call('invokeNativeCatNapPlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x340)return createNativeSpriteHolderQuery(world).invoke(a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeCatNapPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCatNapPlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x340)return yield* resolveNativeTaskResultTask(createNativeSpriteHolderQuery(world).invoke(a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCatNapPlanStackBytes',20);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native catNap plan requires shared actor and20 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),saved=views.record(16,4),s=actor.execution,status=plan.field34;saved.field0=plan.field4;let temporary=null;
  const links=createNativeReferenceLink(world),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return world.invokeNativeCatNapPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeCatNapPlanManagerVirtual',receiver,t,slot,...args);},jump=n=>m(0x68,plan,n);
  const targetCall=(slot,...args)=>{const target=plan.field14,t=s.field0;return owner(actor,t,slot,target,...args);};
  // 555d0c/555dc9/556082: plan+8 retargets to the Empty sprite, then phase8.
  function* releaseTarget(){const next=empty();if(next!==plan.field14)links.assign(plan.field8,nil(next)?null:next);return yield* resolveNativeTaskResultTask(jump(8));}
  function differsFromEmpty(){const value=empty();for(const n of[0,4,8,12])views.pointers.add(n);temporary=constructNativeSpriteReference(views.record(0,16));if(!nil(value))links.assign(temporary,value);const differs=plan.field14!==temporary.fieldc,r=temporary;temporary=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);return differs;}
  function* body(){
   if(status===0){plan.field34=1;if(plan.field28!==-1){(yield* resolveNativeTaskResultTask(jump(plan.field28)));return;}}
   switch(plan.field38){
    case 0:{v(0x740);const draw=randomSample(()=>call('nextRandom'))>>2,table=s.field0;s.flag3d70=Number(draw%100<10);const target=plan.field14;(yield* ownerTask(actor,table,0x6b8,target));break;}
    case 1:if(plan.field40>=8){yield* releaseTarget();return;}break;
    case 4:{plan.field4c=0;const target=plan.field14,old=s.field3b88,ref=s.field3b7c;if(target!==old){if(ref.field4!==ref)links.detach(ref);ref.fieldc=target;if(!nil(target)){const head=target.field130,table=ref.field0,offset=(head.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',ref,table,target,offset);}}
     const table=s.field0;s.field3b8c=nil(target)?-1:3;owner(actor,table,0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);const ball=v(0xe8,27),root=s.field0;s.field3cb0=ball;s.field3c80=owner(actor,root,0x374,actor);targetCall(0x654,-1);break;}
    case 5:if(plan.field40>=8){yield* releaseTarget();return;}break;
    case 7:(yield* resolveNativeTaskResultTask(jump(0)));return;
    case 8:{plan.field4c=0;const second=plan.field24,first=plan.field14,t=s.field0;(yield* ownerTask(actor,t,0x6e0,441,0,first,second,1));break;}
    case 9:case 13:{const target=plan.field14;if(!nil(target)&&!nil(targetCall(0x33c))&&v(0x340,actor)!==target){(yield* resolveNativeTaskResultTask(jump(20)));return;}break;}
    case 12:{plan.field4c=0;const second=plan.field24,first=plan.field14,t=s.field0;(yield* ownerTask(actor,t,0x6e0,454,0,first,second,1));break;}
    case 16:case 38:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
    case 20:{const old=s.field3b88,ref=s.field3b7c;if(!nil(old)){if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}const table=s.field0;s.field3b8c=-1;owner(actor,table,0x84,2,5);v(0xbc);const second=plan.field24,first=plan.field14,root=s.field0;(yield* ownerTask(actor,root,0x6e0,510,0,first,second,1));break;}
    case 22:(yield* resolveNativeTaskResultTask(m(0x58)));return;
    case 36:{const second=plan.field24,first=plan.field14,t=s.field0,action=plan.field2c;(yield* ownerTask(actor,t,0x6e0,action,0,first,second,1));break;}
   }
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1&&!nil(plan.field14)&&differsFromEmpty()&&low(targetCall(0x358))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}
   const phase=plan.field38;
   if(phase%4===1&&phase<8&&plan.field3c>=20){yield* releaseTarget();return;}
   const remainder=phase%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(temporary)links.destroy(temporary,0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
