import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetState} from './native-pet-state.js';
// Plan40 InBasket55cdb0..55d076;8 automatic bytes, no owned EH objects.
export function createNativePlanInBasket(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native basket plan requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native basket plan requires synchronous ${name}.`);return r;};
 const fallback=createNativePlanLonely(world),links=createNativeReferenceLink(world),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* managerTask(a,m,t,slot,...args){
  if(world.invokeNativeBasketPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBasketPlanManagerVirtual',a,m,t,slot,...args));
  if(slot===0x28&&t?.address===0x5bf1ec)return yield* resolveNativeTaskResultTask(createNativeGoalInsertion(a,world).printGoals(m));
  return yield* resolveNativeTaskResultTask(fallback.managerVirtualTask(a,m,t,slot,...args));
 }
 function owner(a,t,slot,...args){
  if(world.invokeNativeBasketPlanOwnerVirtual!==undefined)return call('invokeNativeBasketPlanOwnerVirtual',a,t,slot,...args);
  if(known(t)){
   if(slot===0x360){const[first,second]=args;if(nil(first)||nil(second))return 0;return Number(low(createNativeAlpoDropTargets(world).invoke(first,first.execution.field0,0x1bc,second)));}
   if(slot===0x694){
    const m=()=>a.execution.field3d50;let current=m();manager(a,current,current.field0,0xc).field38=100;current=m();manager(a,current,current.field0,0x28);
    links.assign(a.execution.field4b10,args[0]);owner(a,a.execution.field0,0x84,0,5);
    const state=low(args[2])?41:low(args[1])?39:a.execution.field3e84===1?40:41;
    return createNativePetState(a,world).newState(state);
   }
  }
  return fallback.ownerVirtual(a,t,slot,...args);
 }
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeBasketPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBasketPlanOwnerVirtual',a,t,slot,...args));
  if(known(t)){
   if(slot===0x360){const[first,second]=args;if(nil(first)||nil(second))return yield* resolveNativeTaskResultTask(0);return yield* resolveNativeTaskResultTask(Number(low(createNativeAlpoDropTargets(world).invoke(first,first.execution.field0,0x1bc,second))));}
   if(slot===0x694){
    const m=()=>a.execution.field3d50;let current=m();manager(a,current,current.field0,0xc).field38=100;current=m();manager(a,current,current.field0,0x28);
    links.assign(a.execution.field4b10,args[0]);owner(a,a.execution.field0,0x84,0,5);
    const state=low(args[2])?41:low(args[1])?39:a.execution.field3e84===1?40:41;
    return yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(state));
   }
  }
  return yield* resolveNativeTaskResultTask(fallback.ownerVirtualTask(a,t,slot,...args));
 }
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeBasketPlanStackBytes',8);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native basket plan requires shared actor and8 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),point=createNativeHeapRecordViews(heap,raw).record(0,8),s=actor.execution,status=plan.field34,id=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const current=s.field3d50;return managerTask(actor,current,current.field0,slot,...args);};
  function* body(){
   if(status===0){
    plan.field34=1;const target=plan.field14,table=s.field0,result=Number(owner(actor,table,0x360,actor,target))&255;plan.flag6c=result;
    if(result){(yield* resolveNativeTaskResultTask(m(0x68,plan,8)));return;}if(!nil(v(0x33c,plan.field14))){(yield* resolveNativeTaskResultTask(m(0x68,plan,4)));return;}
   }
   switch(plan.field38){
    case 0:{const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x720,target,1,0));break;}
    case 2:if(!nil(v(0x33c,plan.field14))){const count=plan.field40,current=s.field3d50;(yield* resolveNativeTaskResultTask(managerTask(actor,current,current.field0,count>10?0x58:0x68,...(count>10?[]:[plan,0]))));return;}break;
    case 4:{v(0x740);const target=plan.field14,table=s.field0;owner(actor,table,0x318,point,target);const y=point.field4,reference=s.field3dd8;s.field3d68=128;const attached=plan.field14,previous=reference.fieldc;point.field4=(y-200)|0;if(attached!==previous){links.detach(reference);reference.fieldc=attached;if(!nil(attached)){const base=attached.field130,table=reference.field0,offset=(base.field4+0x130)|0;if(table===NATIVE_SPRITE_REFERENCE_LINK_VTABLE)links.link(reference,call('resolveReferenceLinkHead',attached,offset));else call('linkBallStateResource',reference,table,attached,offset);}}const nextY=point.field4,x=point.field0,live=s.field0;(yield* ownerTask(actor,live,0x6b4,x,nextY));if(id!==plan.field4)return;const watched=plan.field14,root=s.field0;owner(actor,root,0x6c0,watched);break;}
    case 8:{const mode=plan.field28,table=s.field0,enter=Number(!low(plan.flag6c)),target=plan.field14;(yield* ownerTask(actor,table,0x694,target,enter,Number(mode===1)));break;}
    case 12:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
   }
   if(id!==plan.field4)return;
   if(plan.field38%4===1){
    const target=plan.field14,table=s.field0;if(low(owner(actor,table,0x358,target))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}
    if(!nil(v(0x33c,plan.field14))){const phase=plan.field38;if(phase>=4&&phase<8){(yield* resolveNativeTaskResultTask(m(0x68,plan,0)));return;}}
   }
   const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
