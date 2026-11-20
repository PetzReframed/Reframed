import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativePetState} from './native-pet-state.js';
// Plan72 rideOnSprite/table5beec8. Complete565880..565a66; direct nine-entry
// table565a68 for phases0..8. No automatic frame: the saved plan ID is EBP.
// Phase0 is the only writer of locomotion mode +3d84=3 (moving-target lead).
export function createNativePlanRideOnSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native rideOnSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native rideOnSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // Pet+6f4 4f5240: +84(1,5) first, then retarget +4b10 and enter state28.
 function* rideTask(a,target){const s=a.execution;owner(a,s.field0,0x84,1,5);createNativeReferenceLink(world).assign(s.field4b10,target===0?null:target);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(28));}
 function* routeTask(a,t,slot,args){if(!known(t))return null;if(slot===0x6f4){yield* rideTask(a,args[0]);return{value:undefined};}return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeRideOnSpritePlanVirtual!==undefined)return call('invokeNativeRideOnSpritePlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x6f4)return runNativeSynchronousTask(rideTask(a,args[0]));return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeRideOnSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRideOnSpritePlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeRideOnSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeRideOnSpritePlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0){plan.field34=1;plan.field58=0;}
  const phase=plan.field38;
  switch(phase>>>0<=8?phase:-1){
   case 0:{v(0x740);const table=s.field0;s.field3d84=3;s.field3d78=-1;yield* ownerTask(actor,table,0x6b8,plan.field14);break;}
   case 1:if(s.field3d8c!==-1){yield* m(0x68,plan,4);return;}if(v(0x324,plan.field14)<5){yield* m(0x58);return;}break;
   case 2:yield* m(0x58);return;
   case 4:{plan.field4c=0;const table=s.field0;yield* ownerTask(actor,table,0x6f4,plan.field14);break;}
   case 7:{plan.field58=(plan.field58+1)|0;if(plan.field58>=2&&(randomSample(()=>call('nextRandom'))>>2)%100<50){yield* m(0x58);return;}yield* m(0x68,plan,0);return;}
   case 8:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&(low(v(0x358,plan.field14))||!nil(v(0x33c,plan.field14)))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
