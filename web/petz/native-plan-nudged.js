import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
// Plan61/table5bee18, complete561bc0..561db0; nine phase entries561db0.
// Saved ID and angle difference are registers; no automatic outputs or RNG.
export function createNativePlanNudged(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native nudged plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native nudged plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeNudgedPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNudgedPlanVirtual',a,t,slot,...args));if(known(t)){if(slot===0xbc)return createNativeStoredActions(a,world).suppressNextAutoTransition();if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x6c0)return createNativePetAlertActions(world).invoke(a,t,slot,...args);}return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4,v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,table=receiver.field0;return world.invokeNativeNudgedPlanManagerVirtual===undefined?base.managerVirtual(actor,receiver,table,slot,...args):call('invokeNativeNudgedPlanManagerVirtual',actor,receiver,table,slot,...args);},mTask=function*(slot,...args){const receiver=s.field3d50,table=receiver.field0;return yield* resolveNativeTaskResultTask(world.invokeNativeNudgedPlanManagerVirtual===undefined?base.managerVirtualTask(actor,receiver,table,slot,...args):call('invokeNativeNudgedPlanManagerVirtual',actor,receiver,table,slot,...args));};
  if(status===0)plan.field34=1;
  switch(plan.field38){
   case 0:{const table=s.field0,frame=s.field3310;if(frame!==owner(actor,table,0xe8,3))v(0x3a0,-1,666);v(0x84,2,5);v(0xbc);const target=plan.field24,root=s.field0,angle=owner(actor,root,0x374,target),difference=(angle-v(0x374,actor))|0,action=difference>-32&&difference<32?492:difference>-96&&difference<-32?494:difference>32&&difference<96?495:493;const peer=plan.field24,last=s.field0;(yield* ownerTask(actor,last,0x6e0,action,0,peer,peer,1));if(v(0x18c,1)===0){if(id!==plan.field4)return;const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6c0,peer));}break;}
   case 2:if(v(0x18c,1)===0){(yield* mTask(0x68,plan,8));return;}break;
   case 4:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6c0,peer));const target=plan.field24,last=s.field0;(yield* ownerTask(actor,last,0x6e0,496,0,target,target,1));break;}
   case 8:{const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));return;}
  }
  if(id!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
