import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
// Plan15 chaseSprite/table5beb38 (constructor556510). Complete556550..5567d3;
// direct thirteen-entry table5567d4 for phases0..12. No automatic frame: the
// incoming owner argument slot holds the saved plan ID.
export function createNativePlanChaseSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native chaseSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native chaseSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
  // Pet+6c0 4f4a30 look and +8b8 mapped action request.
 function route(a,t,slot,args){if(!known(t))return null;if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};if(slot===0x8b8)return{value:createNativePetActionMapping(world).invoke(a,t,slot,...args)};return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeChaseSpritePlanVirtual!==undefined)return call('invokeNativeChaseSpritePlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeChaseSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeChaseSpritePlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 // 556689: the chased sprite's own current goal through its manager+c.
 function currentGoal(manager){if(world.invokeNativeChaseSpritePlanManagerVirtual!==undefined)return call('invokeNativeChaseSpritePlanManagerVirtual',manager,manager.field0,0xc);return manager.field0?.address===0x5bf1ec?nativePetTokenArray(manager.field14,'goal')[0]:call('invokeUnknownNativeChaseSpritePlanManagerVirtual',manager,manager.field0,0xc);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeChaseSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeChaseSpritePlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0){plan.field34=1;yield* m(0x68,plan,low(v(0x26c,plan.field14))&&plan.field28===1?0:4);return;}
  const phase=plan.field38;
  switch(phase>>>0<=12?phase:-1){
   case 0:{const target=plan.field14;owner(target,target.execution.field0,0x790,0x22,empty(),actor);v(0x6c0,plan.field14);const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,463,0,first,second,1);break;}
   case 1:{const target=plan.field14;if(currentGoal(target.execution.field3d50).field4!==81)break;v(0x84,1,5);yield* m(0x68,plan,4);return;}
   case 2:if(plan.field40<=5){yield* m(0x68,plan,0);return;}yield* m(0x58);return;
   case 4:{v(0x740);s.field3d68=32;s.flag3d72=1;s.flag3d74=1;s.field3d80=25;const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6b8,target);v(0x8b8,97);break;}
   case 8:{const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,463,0,first,second,1);if(saved!==plan.field4)return;v(0x6c0,plan.field14);break;}
   case 9:if(v(0x314,plan.field14)<plan.field28){yield* m(0x58);return;}break;
   case 12:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
