import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
//Plan46 lonely55e5c0..55ea93. The temporary character reference and owner's
//selected peer retain native links; phase completion uses signed remainder.
export function createNativePlanLonely(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native lonely plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native lonely plan requires synchronous ${n}.`);return r;},fallback=createNativePlanGoToSprite(world);
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite')),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeLonelyPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeLonelyPlanOwnerVirtual',a,t,slot,...args));
  if(known(t)){if(slot===0x424)return createNativeScriptSpriteSelection(world).invoke(a,t,slot,...args);if([0x3ac,0x3b0,0x3b8,0x3c4].includes(slot))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x6c0)return createNativePetAlertActions(world).invoke(a,t,slot,...args);}
  return yield* fallback.ownerVirtualTask(a,t,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 const manager=(a,m,t,slot,...args)=>world.invokeNativeLonelyPlanManagerVirtual===undefined?fallback.managerVirtual(a,m,t,slot,...args):call('invokeNativeLonelyPlanManagerVirtual',a,m,t,slot,...args);
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeLonelyPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeLonelyPlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeLonelyPlanStackBytes',16);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native lonely plan requires shared actor and16 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),s=actor.execution,status=plan.field34,id=plan.field4;let retained=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const object=s.field3d50;return manager(actor,object,object.field0,slot,...args);},mTask=function*(slot,...args){const object=s.field3d50;return yield* resolveNativeTaskResultTask(managerTask(actor,object,object.field0,slot,...args));},jump=function*(phase){return yield* mTask(0x68,plan,phase);},sample=()=>randomSample(()=>call('nextRandom'))>>2;
  function select(){for(const n of[0,4,8,12])views.pointers.add(n);const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;retained=ref;return low(v(0x424,ref,-1));}
  function retire(disarm){const ref=retained,next=ref.field4;if(disarm)retained=null;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref)links.detach(ref);retained=null;}
  function* finish(){if(id!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));}
  function* body(){
   if(status===0){plan.field34=1;plan.field58=0;const found=select();links.assign(s.field4ba0,found?retained.fieldc:null);retire(true);}
   switch(plan.field38){
    case 0:{const angle=-10+sample()%21,current=v(0x374,actor),delta=(angle-current)|0,distance=delta<0?(-delta)|0:delta;if(distance<25){(yield* jump(4));return;}(yield* vTask(0x65c,angle));v(0x3ac);break;}
    case 3:if(plan.field40>10)(yield* mTask(0x58));else (yield* jump(0));return;
    case 4:{const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,502,0,first,second,1));v(0x3c4);break;}
    case 5:
     if(cursor().execution.field3cbc<10){links.assign(plan.field8,cursor());v(0x84,1,5);(yield* jump(8));return;}
     if(nil(s.field4bac)){if(select()){links.assign(plan.field8,retained.fieldc);v(0x84,1,5);(yield* jump(8));retire(false);return;}retire(true);}break;
    case 6:{const count=(plan.field58+1)|0;plan.field58=count;if(count<3||sample()%100<75)(yield* jump(4));else (yield* mTask(0x58));return;}
    case 8:{const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,505,0,first,second,1));const target=plan.field14,current=cursor();if(target===current){v(0x3b0);v(0x3b8);}else{if(id!==plan.field4)return;(yield* vTask(0x6c0,target));v(0x3b8);}break;}
    case 12:{const goal=(yield* mTask(0xc)),selected=plan.field14;links.assign(goal.field8,selected);const current=(yield* mTask(0xc)),target=current.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);(yield* mTask(0x54));return;}
   }(yield* finish());
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
