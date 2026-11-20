import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {randomSample} from './goal-selection.js';
// Plan80/table5bef48. Complete567cb0..5680b6;13 targets5680b8/map5680ec.
// No locals: incoming owner argument is reused for saved plan ID/table.
export function createNativePlanSleepOnSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sleep-on-sprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sleep-on-sprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function owner(a,t,slot,...args){if(world.invokeNativeSleepOnSpritePlanVirtual!==undefined)return call('invokeNativeSleepOnSpritePlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x3d0)return createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args);if(known(t)&&slot===0x26c)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSleepOnSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSleepOnSpritePlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x3d0)return yield* resolveNativeTaskResultTask(createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args));if(known(t)&&slot===0x26c)return yield* resolveNativeTaskResultTask(createNativeGoalTargetTypes(world).invoke(a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSleepOnSpritePlanStackBytes',4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native sleep-on-sprite plan requires shared actor and4 argument bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),saved=views.record(0,4),s=actor.execution,status=plan.field34; saved.field0=plan.field4;
  const links=createNativeReferenceLink(world),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return world.invokeNativeSleepOnSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSleepOnSpritePlanManagerVirtual',receiver,t,slot,...args);},jump=n=>m(0x68,plan,n);
  function* targetCallTask(slot,...args){const target=plan.field14,t=s.field0;return yield* ownerTask(actor,t,slot,target,...args);}
  function targetCall(slot,...args){const target=plan.field14,t=s.field0;return owner(actor,t,slot,target,...args);}
  function* body(){
   if(status===0){plan.field34=1;if(!nil(targetCall(0x33c))){(yield* resolveNativeTaskResultTask(jump(4)));return;}if(plan.field30===1){(yield* resolveNativeTaskResultTask(jump(12)));return;}}
   switch(plan.field38){
    case 0:yield* targetCallTask(0x720,1,0);v(0x3d0);break;
    case 2:if(!nil(targetCall(0x33c))){if(plan.field40>10)(yield* resolveNativeTaskResultTask(m(0x58)));else (yield* resolveNativeTaskResultTask(jump(0)));return;}break;
    case 4:{v(0x740);const draw=randomSample(()=>call('nextRandom'))>>2,table=s.field0;s.flag3d70=Number(draw%100<10);const target=plan.field14;(yield* ownerTask(actor,table,0x6b8,target));break;}
    case 8:{plan.field4c=0;const target=plan.field14,old=s.field3b88,ref=s.field3b7c;if(target!==old){if(ref.field4!==ref)links.detach(ref);ref.fieldc=target;if(!nil(target)){const head=target.field130,table=ref.field0,offset=(head.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',ref,table,target,offset);}}
     const table=s.field0;s.field3b8c=nil(target)?-1:3;owner(actor,table,0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);const ball=v(0xe8,27),root=s.field0;s.field3cb0=ball;s.field3c80=owner(actor,root,0x374,actor);targetCall(0x654,-1);break;}
    case 11:(yield* resolveNativeTaskResultTask(jump(4)));return;
    case 12:{const draw=randomSample(()=>call('nextRandom'))>>2;if(draw%100<50&&plan.field2c===0||low(targetCall(0x26c))){(yield* resolveNativeTaskResultTask(jump(16)));return;}plan.field4c=0;const second=plan.field24,first=plan.field14,t=s.field0;(yield* ownerTask(actor,t,0x6e0,441,0,first,second,1));break;}
    case 14:if(plan.field2c===1){(yield* resolveNativeTaskResultTask(jump(20)));return;}break;
    case 16:{plan.field4c=0;const second=plan.field24,first=plan.field14,t=s.field0,action=plan.field28;(yield* ownerTask(actor,t,0x6e0,action,0,first,second,1));break;}
    case 13:case 17:if(!nil(targetCall(0x33c))){(yield* resolveNativeTaskResultTask(jump(24)));return;}break;
    case 20:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),table=s.field0,target=goal.field14;views.pointers.add(0);saved.field0=table;const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,saved.field0,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
    case 24:{const old=s.field3b88,ref=s.field3b7c;if(!nil(old)){const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}ref.fieldc=null;}const table=s.field0;s.field3b8c=-1;owner(actor,table,0x84,2,5);v(0xbc);const second=plan.field24,first=plan.field14,root=s.field0;(yield* ownerTask(actor,root,0x6e0,510,0,first,second,1));break;}
    case 26:(yield* resolveNativeTaskResultTask(jump(0)));return;
   }
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1){if(low(targetCall(0x358))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}if(!nil(targetCall(0x33c))){const phase=plan.field38;if(phase>=4&&phase<12){(yield* resolveNativeTaskResultTask(jump(0)));return;}}}
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
