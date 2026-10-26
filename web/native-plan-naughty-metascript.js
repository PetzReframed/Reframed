import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanLonely} from './native-plan-lonely.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
// Plan57 naughtyMetascript571230..5713ec; no automatic frame or EH.
export function createNativePlanNaughtyMetascript(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativePlanLonely(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native naughty metascript plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native naughty metascript plan requires synchronous ${n}.`);return r;};
 function owner(a,t,slot,...args){if(world.invokeNativeNaughtyMetascriptPlanOwnerVirtual!==undefined)return call('invokeNativeNaughtyMetascriptPlanOwnerVirtual',a,t,slot,...args);if(known(t)&&slot===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(a,t,slot,...args);return fallback.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeNaughtyMetascriptPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNaughtyMetascriptPlanOwnerVirtual',a,t,slot,...args));if(known(t)&&slot===0x3a0)return yield* resolveNativeTaskResultTask(createNativeScriptSpriteAttachment(world).invoke(a,t,slot,...args));return yield* resolveNativeTaskResultTask(fallback.ownerVirtualTask(a,t,slot,...args));}
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 const managerTask=function*(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeNaughtyMetascriptPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeNaughtyMetascriptPlanManagerVirtual',a,m,t,slot,...args));};
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}
const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50;return managerTask(actor,r,r.field0,slot,...args);};
  if(status===0){const action=plan.field28;plan.field34=1;if(action===575||action===576){(yield* resolveNativeTaskResultTask(m(0x68,plan,4)));return;}if(action!==577&&action!==578){(yield* resolveNativeTaskResultTask(m(0x58)));return;}v(0x3a0,-1,666);const live=plan.field28,lower=live===577?30:-32,upper=live===577?50:32,angle=v(0x374,actor);plan.field50=angle;if(angle<lower)plan.field50=lower;else if(angle<=upper){(yield* resolveNativeTaskResultTask(m(0x68,plan,4)));return;}else plan.field50=upper;}
  switch(plan.field38){
   case 0:v(0x3b0);{const angle=plan.field50,table=s.field0;(yield* ownerTask(actor,table,0x65c,angle));}break;
   case 4:{const second=plan.field24,first=plan.field14,table=s.field0,action=plan.field28;(yield* ownerTask(actor,table,0x6e0,action,0,first,second,1));break;}
   case 8:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
  }
  if(id!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(phase===3)(yield* resolveNativeTaskResultTask(m(0x58)));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
