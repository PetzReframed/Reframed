import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
// Plan66/table5bee68, complete5647b0..56491b. Saved ID is a register;
// there are no automatic outputs, owned temporaries or random draws.
export function createNativePlanPlayWithCapturedSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native captured-sprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native captured-sprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanPickUpSprite(world);
 const owner=(a,t,slot,...args)=>world.invokeNativeCapturedSpritePlanVirtual===undefined?base.ownerVirtual(a,t,slot,...args):call('invokeNativeCapturedSpritePlanVirtual',a,t,slot,...args);
 function* ownerTask(a,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeCapturedSpritePlanVirtual===undefined?base.ownerVirtualTask(a,t,slot,...args):call('invokeNativeCapturedSpritePlanVirtual',a,t,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const manager=s.field3d50,table=manager.field0;return world.invokeNativeCapturedSpritePlanManagerVirtual===undefined?base.managerVirtualTask(actor,manager,table,slot,...args):call('invokeNativeCapturedSpritePlanManagerVirtual',actor,manager,table,slot,...args);};
  if(status===0){plan.field34=1;const table=s.field0,ball=s.field3310;if(ball===owner(actor,table,0xe8,20)){(yield* resolveNativeTaskResultTask(m(0x68,plan,4)));return;}}
  switch(plan.field38){
   case 0:{v(0x748);const ball=v(0xe8,20),table=s.field0;s.field3cc0=ball;(yield* ownerTask(actor,table,0x6d0,plan.field14,92,0,0));break;}
   case 4:{const second=plan.field24,first=plan.field14,table=s.field0,action=plan.field28;(yield* ownerTask(actor,table,0x6e0,action,0,first,second,1));break;}
   case 8:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
  }
  if(id!==plan.field4)return;
  if(plan.field38%4===1&&!(Number(v(0x36c,plan.field14))&255)){(yield* resolveNativeTaskResultTask(m(0x58)));return;}
  const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
