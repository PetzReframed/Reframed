import {createNativePlanRunAround} from './native-plan-run-around.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanInvestigateSprite} from './native-plan-investigate-sprite.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {randomSample} from './goal-selection.js';
//Plan29 FollowSprite55a3e0..55a690. No automatic owners or EH frame.
export function createNativePlanFollowSprite(world){
 const low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativePlanInvestigateSprite(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native follow plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native follow plan requires synchronous ${n}.`);return r;};
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeFollowPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeFollowPlanOwnerVirtual',a,t,slot,...args));if(known(t)&&(slot===0x6d4||slot===0x6d8))return yield* createNativePlanRunAround(world).ownerVirtualTask(a,t,slot,...args);if(known(t)&&(slot===0x26c||slot===0x414))return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);return yield* fallback.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 const manager=(a,m,t,slot,...args)=>world.invokeNativeFollowPlanManagerVirtual===undefined?fallback.managerVirtual(a,m,t,slot,...args):call('invokeNativeFollowPlanManagerVirtual',a,m,t,slot,...args);
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeFollowPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeFollowPlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const object=s.field3d50;return manager(actor,object,object.field0,slot,...args);},mTask=function*(slot,...args){const object=s.field3d50;return yield* managerTask(actor,object,object.field0,slot,...args);},sample=()=>randomSample(()=>call('nextRandom'))>>2;
  function* complete(){const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* mTask(0x54));}
  if(status===0){const mode=plan.field30;plan.field34=1;if(mode===1){const target=plan.field14,table=target.execution.field0;owner(target,table,0x790,32,empty(),actor);}plan.field50=10+sample()%11;}
  switch(plan.field38){
   case 0:{v(0x740);s.field3d68=32;const distance=plan.field28;if(distance!==-1)s.field3d5c=distance;if(plan.field2c===463){s.field3d80=25;s.flag3d70=0;}else{s.flag3d70=Number(plan.field3c===0&&sample()%100<50);}const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6b8,target));break;}
   case 4:{const action=plan.field2c;plan.field4c=0;const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x720,target,action,1));break;}
   case 5:if((Number(v(0x540,plan.field14))&255)!==1){(yield* mTask(0x68,plan,0));return;}break;
   case 6:{if(low(v(0x26c,plan.field14))){const target=plan.field14,object=target.execution.field3d50,current=(yield* managerTask(target,object,object.field0,0xc));if(current.field44===plan.field4&&Math.trunc(current.field78/4)+1===Math.trunc(plan.field38/4)+1){(yield* complete());return;}}const count=plan.field40,object=s.field3d50,table=object.field0;if(count>5){const goal=(yield* managerTask(actor,object,table,0xc)),target=goal.field14,root=s.field0;owner(actor,root,0x8a8,target,empty(),1,0);(yield* mTask(0x54));}else (yield* managerTask(actor,object,table,0x68,plan,4));return;}
  }
  if(id!==plan.field4)return;
  if(plan.field38%4===1){if(low(v(0x358,plan.field14))){const target=plan.field14;if(!low(owner(target,target.execution.field0,0x260))){(yield* mTask(0x58));return;}}const elapsed=plan.field3c,limit=plan.field50;if(elapsed>=limit){(yield* complete());return;}}
  const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
