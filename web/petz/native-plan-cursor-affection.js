import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanInvestigateSprite} from './native-plan-investigate-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan2 cursor affection552a40..552df5, 23 phase entries and24 automatic bytes.
export function createNativePlanCursorAffection(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativePlanInvestigateSprite(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native cursor-affection plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native cursor-affection plan requires synchronous ${n}.`);return r;};
 const owner=(a,t,slot,...args)=>world.invokeNativeCursorAffectionPlanOwnerVirtual===undefined?fallback.ownerVirtual(a,t,slot,...args):call('invokeNativeCursorAffectionPlanOwnerVirtual',a,t,slot,...args);
 function* ownerTask(a,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeCursorAffectionPlanOwnerVirtual===undefined?fallback.ownerVirtualTask(a,t,slot,...args):call('invokeNativeCursorAffectionPlanOwnerVirtual',a,t,slot,...args));}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 const managerTask=function*(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeCursorAffectionPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeCursorAffectionPlanManagerVirtual',a,m,t,slot,...args));};
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite')),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCursorAffectionPlanStackBytes',24);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native cursor-affection plan requires shared actor and24 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,status=plan.field34,id=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50;return managerTask(actor,r,r.field0,slot,...args);},jump=phase=>m(0x68,plan,phase);
  function point(offset){const target=plan.field24,table=s.field0;return owner(actor,table,0x318,views.record(offset,8),target);}
  function* actionTask(id){const target=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6e0,id,0,target,target,1));}
  function* body(){
   if(status===0){plan.field34=1;plan.field58=0;}
   switch(plan.field38){
    case 0:{const target=cursor();createNativeReferenceLink(world).assign(plan.field18,target);v(0x740);const table=s.field0;s.field3d68=64;(yield* ownerTask(actor,table,0x6b8,plan.field24));break;}
    case 2:{const p=point(0);plan.field70=p.field0;plan.field74=p.field4;break;}
    case 4:{plan.field4c=0;v(0x3ac);(yield* vTask(0x68c,plan.field24));v(0x744);const ball=v(0xe8,10),table=s.field0;s.field3cb0=ball;const angle=owner(actor,table,0x374,actor);s.field3c80=angle;if(angle< -64)s.field3c80=-64;if(s.field3c80>64)s.field3c80=64;(yield* vTask(0x654,plan.field24,-1));break;}
    case 5:{const p=point(8);if(plan.field70!==p.field0||plan.field74!==p.field4){(yield* resolveNativeTaskResultTask(jump(20)));return;}break;}
    case 7:if(plan.field40>10)(yield* resolveNativeTaskResultTask(m(0x58)));else (yield* resolveNativeTaskResultTask(jump(4)));return;
    case 8:{const count=(plan.field58+1)|0;plan.field58=count;if(count>2){(yield* resolveNativeTaskResultTask(jump(12)));return;}v(0x3ac);(yield* vTask(0x68c,plan.field24));(yield* actionTask(384));break;}
    case 9:{const p=point(16);if(plan.field70!==p.field0||plan.field74!==p.field4){v(0x84,0,5);(yield* resolveNativeTaskResultTask(jump(20)));return;}break;}
    case 10:if(plan.field40<10||(randomSample(()=>call('nextRandom'))>>2)%100<50){(yield* resolveNativeTaskResultTask(jump(8)));return;}break;
    case 12:if(call('getShlGlobals').field30===0){(yield* resolveNativeTaskResultTask(jump(16)));return;}(yield* actionTask(479));break;
    case 20:if(call('getShlGlobals').field30===0){(yield* resolveNativeTaskResultTask(jump(16)));return;}(yield* actionTask(385));break;
    case 16:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
    case 22:(yield* resolveNativeTaskResultTask(jump(16)));return;
   }
   if(id!==plan.field4)return;
   const phase=plan.field38%4;if(phase===1&&plan.field3c>30)(yield* resolveNativeTaskResultTask(m(0x58)));else if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
