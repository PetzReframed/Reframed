import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {randomSample} from './goal-selection.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
// Plan63 painted/table5bee38. Complete562780..5628ef; direct nine-entry table
// 5628f0 for phases0..8. No automatic frame. 490bc0 is rand2(lo,hi): no draw
// when hi<=lo. Status0 only becomes1; there is no entry jump.
export function createNativePlanPainted(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native painted plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native painted plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 // Pet+6c0 4f4a30 look.
 function route(a,t,slot,args){if(!known(t))return null;if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};return null;}
 // Pet+644 4f3ad0: retarget +4b10, +84(0,5), then state66.
 function* paintedTask(a,target){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,target===0?null:target);owner(a,s.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(66);}
 function owner(a,t,slot,...args){if(world.invokeNativePaintedPlanVirtual!==undefined)return call('invokeNativePaintedPlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x644)return runNativeSynchronousTask(paintedTask(a,args[0]));const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativePaintedPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePaintedPlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x644)return yield* paintedTask(a,args[0]);const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativePaintedPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativePaintedPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  switch(phase>>>0<=8?phase:-1){
   case 0:{const heading=v(0x374,actor),angle=heading<0?rand2(-70,-50):rand2(50,70);let difference=(angle-heading)|0;if(difference<0)difference=(-difference)|0;
    if(difference<25){yield* m(0x68,plan,4);return;}
    const table=s.field0;yield* ownerTask(actor,table,0x65c,angle);if(saved!==plan.field4)return;v(0x6c0,plan.field14);break;}
   case 3:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,0);return;
   case 4:{const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x644,target);break;}
   case 8:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
