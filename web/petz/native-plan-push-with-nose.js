import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetStateLocomotion} from './native-pet-state-locomotion.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan69/table5bee98:564bf0..565032; tables565034/565064; EH5a3af8.
export function createNativePlanPushWithNose(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native push-with-nose plan requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native push-with-nose plan requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,base=createNativePlanPickUpSprite(world),links=createNativeReferenceLink(world);
 function owner(a,t,slot,...args){if(world.invokeNativePushWithNoseVirtual!==undefined)return call('invokeNativePushWithNoseVirtual',a,t,slot,...args);if(slot===0x27c)return createNativePetStateLocomotion(world).invoke(a,t,slot,...args);if(known(t)){if(slot===0xdc||slot===0x3ac)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x6c0)return createNativePetAlertActions(world).invoke(a,t,slot,...args);}return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativePushWithNoseVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePushWithNoseVirtual',a,t,slot,...args));if(slot===0x27c)return yield* resolveNativeTaskResultTask(createNativePetStateLocomotion(world).invoke(a,t,slot,...args));if(known(t)){if(slot===0xdc||slot===0x3ac)return yield* resolveNativeTaskResultTask(createNativePetStateVirtuals(world).invoke(a,t,slot,...args));if(slot===0x6c0)return yield* resolveNativeTaskResultTask(createNativePetAlertActions(world).invoke(a,t,slot,...args));}return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePushWithNosePlanStackBytes',36);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==36)throw Error('Native push-with-nose plan requires shared actor and36 scratch bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),out=views.record(8,8),ref=views.record(16,16),saved=views.record(32,4),s=actor.execution,status=plan.field34;saved.field0=plan.field4;for(const at of[16,20,24,28])views.pointers.add(at);let active=false;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const manager=s.field3d50;return world.invokeNativePushWithNoseManagerVirtual===undefined?base.managerVirtualTask(actor,manager,manager.field0,slot,...args):call('invokeNativePushWithNoseManagerVirtual',actor,manager,manager.field0,slot,...args);},jump=phase=>m(0x68,plan,phase),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),sample=()=>randomSample(()=>call('nextRandom'))>>2;
  function* body(){
   if(status===0){plan.field34=1;s.field4b94=0;const target=plan.field14;if(owner(target,target.execution.field0,0x18c,8)===100){(yield* resolveNativeTaskResultTask(m(0x58)));return;}}
   switch(plan.field38){
    case 0:v(0x3a0,-1,666);v(0x740);{const table=s.field0;s.field3da4=1;s.field3d68=32;(yield* ownerTask(actor,table,0x6b8,plan.field14));}break;
    case 4:{plan.field4c=0;v(0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);const target=plan.field14,helper=s.field4aec,table=s.field0,helperTable=helper.execution.field0,p=owner(actor,table,0x318,point,target),y=p.field4,x=p.field0;owner(helper,helperTable,0x38,out,x,y);s.field3cb0=v(0xe8,24);const watched=plan.field14,root=s.field0;owner(actor,root,0xdc,1,watched,1,2500,0);(yield* vTask(0x654,s.field4aec,-1));break;}
    case 6:s.field4b94=0;break;
    case 7:{const old=s.field4b94;if(old>=3){(yield* resolveNativeTaskResultTask(jump(24)));return;}s.field4b94=(old+1)|0;(yield* resolveNativeTaskResultTask(jump(0)));return;}
    case 8:{const table=s.field0;s.flag4b8a=1;owner(actor,table,0x3ac);const distance=v(0x314,plan.field14);if(distance>s.field3e04){(yield* resolveNativeTaskResultTask(jump(24)));return;}const second=plan.field24,first=plan.field14,root=s.field0;(yield* ownerTask(actor,root,0x6e0,86,0,first,second,1));plan.field58=(plan.field58+1)|0;break;}
    case 12:{v(0x6c0,plan.field14);const target=plan.field14,table=s.field0,action=[27,2][sample()%2];(yield* ownerTask(actor,table,0x720,target,action,1));break;}
    case 13:{const target=plan.field14,speed=owner(target,target.execution.field0,0x27c);if(speed===0||Number.isNaN(speed)){(yield* resolveNativeTaskResultTask(jump(16)));return;}if(plan.field40>=10){(yield* resolveNativeTaskResultTask(jump(24)));return;}break;}
    case 14:(yield* resolveNativeTaskResultTask(jump(12)));return;
    case 16:{s.flag4b8a=0;if(!nil(plan.field24)){const target=empty();constructNativeSpriteReference(ref);active=true;links.assign(ref,target);const next=ref.field4,previous=ref.fieldc,equal=plan.field24===previous;active=false;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}if(!equal)break;}const count=plan.field58;if(count<4){const threshold=Math.imul((16-count)|0,5);if(sample()%100<threshold){(yield* resolveNativeTaskResultTask(jump(0)));return;}}break;}
    case 20:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),table=s.field0,target=goal.field14,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
    case 24:(yield* resolveNativeTaskResultTask(m(0x58)));return;
   }
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1){const target=plan.field14;if(!nil(target)&&(!nil(v(0x33c,target))||low(v(0x358,plan.field14)))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}}
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
