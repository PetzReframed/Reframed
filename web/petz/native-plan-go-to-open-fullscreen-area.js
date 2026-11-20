import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
// Plan33 goToOpenFullscreenArea/table5bec58. Complete55baf0..55bc7a, no jump
// table or automatic frame. Status0 only becomes1; the phase still runs.
export function createNativePlanGoToOpenFullscreenArea(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native goToOpenFullscreenArea plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native goToOpenFullscreenArea plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
 // Pet+2e8 emotion level, +3b0 LookAtUser and +3b8 eye/slant aims.
 const state=new Set([0x2e8,0x3b0,0x3b8]);
 function owner(a,t,slot,...args){if(world.invokeNativeGoToOpenFullscreenAreaPlanVirtual!==undefined)return call('invokeNativeGoToOpenFullscreenAreaPlanVirtual',a,t,slot,...args);if(known(t)&&state.has(slot))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeGoToOpenFullscreenAreaPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeGoToOpenFullscreenAreaPlanVirtual',a,t,slot,...args));if(known(t)&&state.has(slot))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeGoToOpenFullscreenAreaPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeGoToOpenFullscreenAreaPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  if(phase===0){v(0x740);s.field3d60=-64;s.field3d64=64;s.flag3d72=1;const x=plan.field28,y=plan.field2c,table=s.field0;yield* ownerTask(actor,table,0x6b4,x,y);}
  else if(phase===4){
   // 55bb75: emotion6 at most50, emotion1 at least50 and a 25% roll stretch (action505).
   if(v(0x2e8,6)<=50&&v(0x2e8,1)>=50&&(randomSample(()=>call('nextRandom'))>>2)%100<25){const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,505,0,first,second,1);v(0x3b0);v(0x3b8);}
   else{const table=s.field0,target=cursor();owner(actor,table,0x720,target,1,0);}
  }
  else if(phase===8){const goal=yield* m(0xc),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
