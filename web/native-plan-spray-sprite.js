import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan89 spraySprite/table5befd8. Complete56a070..56a277; byte map56a290 routes
// phases0..12 into the six-entry table56a278 (0, 4, 7, 8, 12, tail). Phase4
// parks the +4aec utility sprite beside the target and faces it with ball10.
export function createNativePlanSpraySprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native spraySprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native spraySprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 // Utility sprite +38 is the Alpo draw point.
 function owner(a,t,slot,...args){if(world.invokeNativeSpraySpritePlanVirtual!==undefined)return call('invokeNativeSpraySpritePlanVirtual',a,t,slot,...args);if(slot===0x38&&!known(t))return createNativePetStateVirtuals(world).target(a,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSpraySpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSpraySpritePlanVirtual',a,t,slot,...args));if(slot===0x38&&!known(t))return createNativePetStateVirtuals(world).target(a,slot,...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSpraySpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSpraySpritePlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38,handler=phase>>>0<=12?({0:0,4:1,7:2,8:3,12:4})[phase]??5:5;
  switch(handler){
   case 0:{v(0x740);const table=s.field0;s.field3d68=0x40;yield* ownerTask(actor,table,0x6b8,plan.field24);break;}
   case 1:{
    plan.field4c=0;const point=v(0x318,{},plan.field24),x=(point.field0+s.field3e04)|0,y=point.field4,helper=s.field4aec;
    owner(helper,helper.execution.field0,0x38,{},x,y);v(0x744);s.field3cb0=v(0xe8,10);s.field3c80=rand2(0x20,0x40);s.field3c70=0x14;v(0x654,s.field4aec,-1);break;
   }
   case 2:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,4);return;
   case 3:plan.field4c=0;yield* ownerTask(actor,s.field0,0x678,0x4e,0);break;
   case 4:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&plan.field38<8&&!low(v(0x36c,plan.field14))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
