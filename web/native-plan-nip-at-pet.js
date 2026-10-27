import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
// Plan60 nipAtPet/table5bee08. Complete561990..561b37; byte map561b48 routes
// phases0..44 into the four-entry table561b38 (0, 4/44 complete, 40, tail).
// No automatic frame: the saved plan ID is EBP. Remainder-1 checks plan+24.
export function createNativePlanNipAtPet(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native nipAtPet plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native nipAtPet plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // Pet+6cc 4f4b90: retarget +4b10, clear +4b6c, +84(0,5), state76 (flag) or77.
 function* nipTask(a,target,flag){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,target===0?null:target);s.flag4b6c=0;owner(a,s.field0,0x84,0,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(low(flag)?76:77));}
 function owner(a,t,slot,...args){if(world.invokeNativeNipAtPetPlanVirtual!==undefined)return call('invokeNativeNipAtPetPlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x6cc)return runNativeSynchronousTask(nipTask(a,...args));if(known(t)&&slot===0x330)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeNipAtPetPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNipAtPetPlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x6cc)return yield* nipTask(a,...args);if(known(t)&&slot===0x330)return createNativePetCaseZSort(world).invoke(a,t,slot,...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeNipAtPetPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeNipAtPetPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0){plan.field34=1;s.flag498c=1;if(plan.field28===0){yield* m(0x68,plan,40);return;}}
  const phase=plan.field38,handler=phase>>>0<=44?({0:0,4:1,40:2,44:1})[phase]??3:3;
  if(handler===0){if(!low(s.flag498c)){yield* m(0x68,plan,4);return;}plan.field4c=0;yield* ownerTask(actor,s.field0,0x6cc,plan.field24,1);}
  else if(handler===2){if(!low(s.flag498c)){yield* m(0x68,plan,44);return;}plan.field4c=0x28;yield* ownerTask(actor,s.field0,0x6cc,plan.field24,0);}
  else if(handler===1){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  if(saved!==plan.field4)return;
  const target=plan.field24;
  if(plan.field38%4===1&&(low(v(0x358,target))||low(v(0x330,target))||low(target.execution.flag3e0c))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
