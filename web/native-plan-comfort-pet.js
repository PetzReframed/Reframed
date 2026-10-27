import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan19 comfortPet/table5beaf8. Complete557670..557981; byte map5579b4 sends
// phases0..52 to twelve handlers (table557984). No automatic frame. Role0 posts
// event31 to the peer (table captured before the Empty accessor) and jumps to40.
const PHASES=new Map([[0,0],[2,1],[4,2],[8,0],[10,3],[12,4],[40,5],[44,6],[45,7],[46,8],[48,9],[50,10],[52,4]]);
export function createNativePlanComfortPet(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native comfortPet plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native comfortPet plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const route=(a,t,slot,args)=>{if(!known(t))return null;if(slot===0x3c4)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};if(slot===0x330||slot===0xf8)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};return null;};
 function owner(a,t,slot,...args){if(world.invokeNativeComfortPetPlanVirtual!==undefined)return call('invokeNativeComfortPetPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeComfortPetPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeComfortPetPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args);
  const managerTask=(receiver,slot,...args)=>{const t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeComfortPetPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeComfortPetPlanManagerVirtual',receiver,t,slot,...args));};
  const m=(slot,...args)=>managerTask(s.field3d50,slot,...args),jump=n=>m(0x68,plan,n);
  if(plan.field34===0){
   plan.field34=1;
   if(plan.field28===0){const peer=plan.field24,table=peer.execution.field0;yield* ownerTask(peer,table,0x790,0x1f,empty(),actor);yield* jump(0x28);return;}
  }
  const peer=()=>plan.field24;
  switch(plan.field38>>>0<=0x34?PHASES.get(plan.field38)??11:11){
   case 0:yield* ownerTask(actor,s.field0,0x720,peer(),1,0);break;
   case 1:if(draw()%100<50){yield* jump(0);return;}break;
   case 2:{v(0x740);s.flag3d71=0;s.field3d5c=Math.trunc(s.field3e04/2)|0;s.field3d68=0x20;yield* ownerTask(actor,s.field0,0x6b8,peer());break;}
   case 3:if(draw()%100<50){yield* jump(8);return;}break;
   case 4:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   case 5:yield* ownerTask(actor,s.field0,0x6e0,1,0,plan.field14,peer(),1);v(0x3c4);break;
   case 6:yield* ownerTask(actor,s.field0,0x6e0,0x1e1,0,plan.field14,peer(),1);break;
   case 7:if(v(0x314,peer())<s.field3e04){v(0x84,0,5);yield* jump(0x30);return;}break;
   case 8:yield* jump(0x2c);return;
   case 9:yield* ownerTask(actor,s.field0,0x720,peer(),0x1f8,0);break;
   case 10:if(draw()%100<50){yield* jump(0x30);return;}break;
  }
  if(saved!==plan.field4)return;
  const phase=plan.field38;
  if(phase%4===1){
   const target=plan.field24;
   if(low(v(0x358,target))||low(v(0x330,target))||low(target.execution.flag3e0c)){yield* m(0x58);return;}
   if(phase<=0x24||phase>=0x2c){const goal=yield* managerTask(target.execution.field3d50,0xc);if(goal.field44!==plan.field4){yield* m(0x58);return;}}
  }
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
