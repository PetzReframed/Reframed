import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanSwatSprite} from './native-plan-swat-sprite.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan58 naughtyMakeAMess570c00..57115d;73 phase entries and32-byte frame.
export function createNativePlanNaughtyMakeAMess(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,fallback=createNativePlanSwatSprite(world),managers=createNativePlanLonely(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native naughty mess plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native naughty mess plan requires synchronous ${n}.`);return r;};
 function owner(a,t,slot,...args){if(world.invokeNativeNaughtyMessPlanOwnerVirtual!==undefined)return call('invokeNativeNaughtyMessPlanOwnerVirtual',a,t,slot,...args);if(known(t)){if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);if(slot===0x35c)return createNativePetTargetGate(world).invoke(a,t,slot,...args);}return fallback.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeNaughtyMessPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNaughtyMessPlanOwnerVirtual',a,t,slot,...args));if(known(t)){if(slot===0x384)return yield* resolveNativeTaskResultTask(createNativePetSocialObjects(world).query(a,...args));if(slot===0x35c)return yield* resolveNativeTaskResultTask(createNativePetTargetGate(world).invoke(a,t,slot,...args));}return yield* resolveNativeTaskResultTask(fallback.ownerVirtualTask(a,t,slot,...args));}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 const managerTask=function*(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeNaughtyMessPlanManagerVirtual===undefined?managers.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeNaughtyMessPlanManagerVirtual',a,m,t,slot,...args));};
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}
const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeNaughtyMessPlanStackBytes',32);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native naughty mess plan requires shared actor and32 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,status=plan.field34,id=plan.field4,links=createNativeReferenceLink(world),references=createNativePetStartupWorldReferences(world);let active=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50;return managerTask(actor,r,r.field0,slot,...args);},jump=p=>m(0x68,plan,p),shell=()=>call('getShlGlobals');
  function ref(at){for(const n of [0,4,8,12])views.pointers.add(at+n);return references.caseReference(views.record(at,16));}
  function retire(r,inline){const next=r.field4;active=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r){if(inline){next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}else links.detach(r);}}
  function selected(index){return heap.readPointer(s.field48e0.field0,Math.imul(index,16)+12);}
  function* dockTask(){v(0x744);const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x654,target,-1));}
  function* body(){
   if(status===0){plan.field34=1;if(!nil(shell())&&low(shell().flag2b)){(yield* resolveNativeTaskResultTask(m(0x58)));return;}const r=ref(16),target=r.fieldc,table=s.field0,vector=s.field48e0;active=r;const inCase=owner(actor,table,0x384,0,target,vector,1,0);retire(r,false);const root=s.field0,total=owner(actor,root,0x384,0,0,vector,0,0);const mode=inCase<5&&((total-inCase)|0)>10?1:shell().field274===0?1:0;plan.field28=mode;if(mode===1){plan.field50=total;plan.field58=0;}}
   switch(plan.field38){
    case 0:{if(!low(v(0x350))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}if(plan.field28===1){const target=selected(plan.field58);links.assign(plan.field8,target);if(!nil(plan.field14)){(yield* resolveNativeTaskResultTask(jump(16)));return;}(yield* resolveNativeTaskResultTask(m(0x58)));return;}
     const r=ref(0),target=r.fieldc,table=s.field0,vector=s.field48e0;active=r;plan.field50=owner(actor,table,0x384,0,target,vector,1,0);retire(r,true);if(plan.field50<=0){(yield* resolveNativeTaskResultTask(jump(72)));return;}plan.field58=0;links.assign(plan.field8,selected(0));(yield* resolveNativeTaskResultTask(jump(4)));return;}
    case 4:{v(0x740);const height=s.field3e04,table=s.field0;s.field3d5c=Math.trunc(height/2);(yield* ownerTask(actor,table,0x6b8,plan.field14));break;}
    case 8:plan.field4c=4;(yield* dockTask());break;
    case 11:(yield* resolveNativeTaskResultTask(jump(4)));return;
    case 12:case 24:(yield* vTask(0x70c,plan.field14));break;
    case 13:if(v(0x314,plan.field14)>s.field3e04){(yield* resolveNativeTaskResultTask(jump(4)));return;}break;
    case 14:if(low(v(0x348,plan.field14))){(yield* resolveNativeTaskResultTask(jump(4)));return;}break;
    case 16:{v(0x740);const height=s.field3e04;s.flag3d74=1;s.field3d5c=Math.trunc(height/2);const random=(randomSample(()=>call('nextRandom'))>>2)%100,table=s.field0;s.flag3d70=Number(random<20);(yield* ownerTask(actor,table,0x6b8,plan.field14));break;}
    case 18:if(v(0x324,plan.field14)>0){(yield* resolveNativeTaskResultTask(jump(68)));return;}break;
    case 20:plan.field4c=16;(yield* dockTask());break;
    case 23:case 27:(yield* resolveNativeTaskResultTask(jump(16)));return;
    case 25:if(v(0x314,plan.field14)>s.field3e04){(yield* resolveNativeTaskResultTask(jump(16)));return;}break;
    case 26:(yield* resolveNativeTaskResultTask(jump(68)));return;
    case 68:{const count=(plan.field58+1)|0,limit=plan.field50;plan.field58=count;(yield* resolveNativeTaskResultTask(jump(count<limit?0:72)));return;}
    case 72:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
   }
   if(id!==plan.field4)return;
   if(plan.field38%4===1){const holder=v(0x33c,plan.field14),phase=plan.field38;if(phase>=4&&phase<68&&((!nil(holder)&&holder!==actor)||low(v(0x35c,plan.field14)))){(yield* resolveNativeTaskResultTask(jump(68)));return;}}
   const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw e;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
