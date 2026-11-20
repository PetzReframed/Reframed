import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
// Plan4 BattEyes553320..55374e. 332-byte frame and by-value argument owners.
export function createNativePlanBatEyes(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,fallback=createNativePlanLonely(world),links=createNativeReferenceLink(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native bat-eyes plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native bat-eyes plan requires synchronous ${n}.`);return r;},empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function owner(a,t,slot,...args){if(world.invokeNativeBatEyesPlanOwnerVirtual!==undefined)return call('invokeNativeBatEyesPlanOwnerVirtual',a,t,slot,...args);if(known(t)&&slot===0x690){owner(a,a.execution.field0,0x84,0,5);return createNativePetState(a,world).newState(11);}return fallback.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeBatEyesPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBatEyesPlanOwnerVirtual',a,t,slot,...args));if(known(t)&&slot===0x690){owner(a,a.execution.field0,0x84,0,5);return yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(11));}return yield* resolveNativeTaskResultTask(fallback.ownerVirtualTask(a,t,slot,...args));}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* managerTask(a,m,t,slot,...args){if(world.invokeNativeBatEyesPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBatEyesPlanManagerVirtual',a,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* resolveNativeTaskResultTask(createNativeGoalInsertion(a,world).addGoalTask(m,...args));return yield* resolveNativeTaskResultTask(fallback.managerVirtualTask(a,m,t,slot,...args));}
 function retire(r){const next=r.field4;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}
 function interaction(t){t.field0={address:0x5b87c8};retire(t.field18);retire(t.field8);}
 function full(t){t.field0={address:0x5b8830};const p=t.field40;p.field0={address:0x5b8824};p.fielde4.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(p.fielde4,0);retire(p.fieldd0);p.fieldc0.field0={address:0x5b5a3c};links.destroy(p.fieldc0,0);p.field0={address:0x5b87c8};p.field18.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(p.field18,0);p.field8.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(p.field8,0);t.field0={address:0x5b87c8};links.destroy(t.field18,0);links.destroy(t.field8,0);}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeBatEyesPlanStackBytes',332);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==332)throw Error('Native bat-eyes plan requires shared actor and332 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,status=plan.field34,id=plan.field4;
  let stage=-1,token=null,argRaw=null,retained=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50;return managerTask(actor,r,r.field0,slot,...args);};
  function argument(ref,target){ref.field8=ref;ref.field4=ref;try{ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;if(!nil(target)){ref.fieldc=target;const base=target.execution.field130;links.link(ref,call('resolveReferenceLinkHead',target,(base.field4+0x130)|0));}}catch(e){if(Number.isInteger(e?.nativeCode))links.destroy(ref,0);throw e;}}
  function* paired(){const own=s.field3d50,target=plan.field24,table=own.field0,other=target.execution.field3d50,current=manager(actor,own,table,0xc);
   argRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argRaw);for(let n=0;n<32;n+=4)av.pointers.add(n);retained=av.record(16,16);argument(retained,actor);stage=0;const first=av.record(0,16);argument(first,empty());const priority=current.field38,goalId=current.field4;token=createNativePetGoalNotification(world).projectGoal(views,12);stage=-1;
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,goalId,priority,first,retained,1,0,0);heap.releaseStackStorage(argRaw);argRaw=null;stage=1;yield* managerTask(actor,other,other.field0,0x10,token);
   token.field0={address:0x5b8830};stage=2;const p=token.field40;p.field0={address:0x5b8824};stage=3;retire(p.fielde4);retire(p.fieldd0);retire(p.fieldc0);stage=2;p.field0={address:0x5b883c};interaction(p);stage=-1;token.field0={address:0x5b883c};interaction(token);plan.field38=0;
  }
  function* body(){
   if(status===0){const pairedMode=plan.field28;plan.field34=1;if(pairedMode===1){if(plan.field2c===1)yield* paired();else plan.field38=24;}else plan.field38=0;}
   switch(plan.field38){
    case 0:{v(0x740);const distance=s.field3e04,table=s.field0;s.field3d68=32;s.flag3d71=0;s.flag3d70=0;s.field3d5c=(distance<<1)|0;s.field3d80=5;const target=plan.field24;(yield* ownerTask(actor,table,0x6b8,target));break;}
    case 4:(yield* vTask(0x690));break;
    case 6:if(plan.field28===1&&plan.field2c===1){(yield* resolveNativeTaskResultTask(m(0x68,plan,20)));return;}(yield* resolveNativeTaskResultTask(m(0x68,plan,8)));return;
    case 8:case 12:{const target=plan.field24,table=s.field0;owner(actor,table,0x6c0,target);const second=plan.field24,first=plan.field14,live=s.field0;(yield* ownerTask(actor,live,0x6e0,471,0,first,second,1));break;}
    case 16:{if(plan.field28===1&&plan.field2c===1){const other=plan.field24;owner(other,other.execution.field0,0x84,0,5);}const goal=(yield* resolveNativeTaskResultTask(m(0xc))),first=goal.field14,table=s.field0;owner(actor,table,0x8a8,first,empty(),1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
    case 20:{plan.field4c=0;const other=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,other,27,1));break;}
    case 21:{const other=plan.field24,r=other.execution.field3d50,current=manager(actor,r,r.field0,0xc),otherId=current.field44,currentId=plan.field4;if(otherId===currentId){(yield* resolveNativeTaskResultTask(m(0x68,plan,8)));return;}if(plan.field40>8){(yield* resolveNativeTaskResultTask(m(0x68,plan,16)));return;}break;}
    case 24:{plan.field4c=24;const other=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x720,other,27,1));break;}
    case 25:{const other=plan.field24,r=other.execution.field3d50,current=manager(actor,r,r.field0,0xc),otherId=current.field44,currentId=plan.field4;if(otherId===currentId&&current.field78>=8){(yield* resolveNativeTaskResultTask(m(0x68,plan,8)));return;}if(plan.field40>10){(yield* resolveNativeTaskResultTask(m(0x68,plan,16)));return;}break;}
    case 26:(yield* resolveNativeTaskResultTask(m(0x68,plan,24)));return;
   }
   if(id!==plan.field4)return;
   if(plan.field38%4===1&&plan.field28===1){const other=plan.field24,r=other.execution.field3d50,current=manager(actor,r,r.field0,0xc),otherId=current.field44,currentId=plan.field4;if(otherId!==currentId){const fresh=plan.field24;owner(fresh,fresh.execution.field0,0x84,0,5);(yield* resolveNativeTaskResultTask(m(0x58)));return;}}
   const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===0)links.destroy(retained,0);if(stage===1)full(token);if(stage===3)interaction(token.field40);if(stage>=2)interaction(token);if(argRaw)heap.releaseStackStorage(argRaw);heap.releaseStackStorage(raw);}throw e;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
