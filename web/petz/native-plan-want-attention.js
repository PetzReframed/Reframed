import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanInvestigateSprite} from './native-plan-investigate-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan107 wantAttention56d4f0..56d75c, 13-entry jump table56d760, no automatic
// storage. GoalAffectionToCursor536e40 selects it for a dog (adjective1=1).
export function createNativePlanWantAttention(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativePlanInvestigateSprite(world);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native want-attention plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native want-attention plan requires synchronous ${n}.`);return r;};
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeWantAttentionPlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeWantAttentionPlanOwnerVirtual',a,t,slot,...args));if(known(t)&&slot===0x3b0)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);return yield* fallback.ownerVirtualTask(a,t,slot,...args);}
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeWantAttentionPlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeWantAttentionPlanManagerVirtual',a,m,t,slot,...args));}
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite')),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* executeTask(input,plan){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,id=plan.field4;
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const m=(slot,...args)=>{const r=s.field3d50;return managerTask(actor,r,r.field0,slot,...args);},jump=phase=>m(0x68,plan,phase);
  if(plan.field34===0){plan.field34=1;plan.field58=0;}
  switch(plan.field38){
   case 0:{const target=cursor();createNativeReferenceLink(world).assign(plan.field8,target);(yield* vTask(0x740));s.field3d68=64;(yield* vTask(0x6b8,plan.field14));break;}
   case 4:{plan.field4c=0;(yield* vTask(0x3b0));(yield* vTask(0x744));s.field3cb0=(yield* vTask(0xe8,0x11));const angle=(yield* vTask(0x374,actor));s.field3c80=angle;s.field3c80=angle< -128||angle>0?64:-64;(yield* vTask(0x654,plan.field14,-1));break;}
   case 7:(yield* jump(8));return;
   case 8:{const count=(plan.field58+1)|0;plan.field58=count;if(count>2){(yield* jump(12));return;}(yield* vTask(0x3ac));const target=plan.field14;(yield* vTask(0x6e0,0xc9,0,target,target,1));break;}
   case 9:if((yield* vTask(0x314,plan.field14))>s.field3e04){(yield* vTask(0x84,0,5));(yield* jump(0));return;}break;
   case 10:if(plan.field40<10||(randomSample(()=>call('nextRandom'))>>2)%100<50){(yield* jump(8));return;}break;
   case 12:{const goal=(yield* m(0xc)),target=goal.field14,table=s.field0;(yield* ownerTask(actor,table,0x8a8,target,empty(),1,0));(yield* m(0x54));return;}
  }
  if(id!==plan.field4)return;
  const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* m(0x50,plan));}else if(phase===3)(yield* m(0x58));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask};
}
