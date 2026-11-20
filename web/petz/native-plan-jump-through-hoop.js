import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan43 jumpThroughHoop/table5becf8. Complete55df50..55e3eb; byte map55e414
// sends phases0..16 to nine handlers (table55e3ec). 32-byte automatic frame for
// the +318 points; plain records stand in for it. Phase4 turns +/-64 away by the
// sign of +374 and pins ball10/22; phases8 and9 attach +3b7c with mirrored
// +3b8c codes (2/1 versus 1/2) by whether +3c80 is exactly64.
const PHASES=new Map([[0,0],[2,1],[4,2],[5,3],[7,4],[8,5],[9,6],[12,7],[16,8]]);
export function createNativePlanJumpThroughHoop(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native jumpThroughHoop plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native jumpThroughHoop plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const route=(a,t,slot,args)=>{if(!known(t))return null;if(slot===0x330||slot===0xf8)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};return null;};
 function owner(a,t,slot,...args){if(world.invokeNativeJumpThroughHoopPlanVirtual!==undefined)return call('invokeNativeJumpThroughHoopPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeJumpThroughHoopPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeJumpThroughHoopPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function helperPoint(helper,x,y){if(world.invokeNativeJumpThroughHoopPlanVirtual!==undefined)return call('invokeNativeJumpThroughHoopPlanVirtual',helper,helper.execution.field0,0x38,{},x,y);return createNativePetStateVirtuals(world).target(helper,0x38,{},x,y);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeJumpThroughHoopPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeJumpThroughHoopPlanManagerVirtual',receiver,t,slot,...args));};
  const attach=(within,without)=>{const target=plan.field14;createNativeReferenceLink(world).assign(s.field3b7c,nil(target)?null:target);s.field3b8c=nil(target)?-1:s.field3c80===0x40?within:without;s.flag3b78=1;};
  if(plan.field34===0){plan.field58=0;plan.field34=1;}
  switch(plan.field38>>>0<=16?PHASES.get(plan.field38)??9:9){
   case 0:{v(0x740);s.field3d68=0x40;s.field3d5c=Math.trunc(s.field3e04/2)|0;yield* ownerTask(actor,s.field0,0x6b8,plan.field14);break;}
   case 1:{const point=v(0x318,{},plan.field14);plan.field70=point.field0;plan.field74=point.field4;break;}
   case 2:{
    plan.field4c=0;v(0x3ac);v(0x68c,plan.field14);v(0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);
    const angle=v(0x374,actor);let ball;
    if(angle>0){s.field3c80=(rand2(-10,10)+0x40)|0;ball=v(0xe8,0xa);}else{const turn=(rand2(-10,10)-0x40)|0;s.field3c80=turn;ball=v(0xe8,0x16);}
    s.field3cb0=ball;
    const point=v(0x318,{},plan.field14),helper=s.field4aec;helperPoint(helper,point.field0,(point.field4+0x19)|0);
    yield* ownerTask(actor,s.field0,0x654,s.field4aec,-1);break;
   }
   case 3:{
    const point=v(0x318,{},plan.field14);
    if(point.field0===plan.field70&&point.field4===plan.field74)break;
    if(plan.field58<=2&&draw()%100>=0x46){plan.field58=(plan.field58+1)|0;yield* m(0x68,plan,0);return;}
    yield* m(0x68,plan,0x10);return;
   }
   case 4:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,4);return;
   case 5:plan.field58=0;attach(2,1);yield* ownerTask(actor,s.field0,0x6e0,0x20e,0,plan.field14,plan.field24,1);break;
   case 6:plan.field58=(plan.field58+1)|0;if(plan.field58>2)attach(1,2);break;
   case 7:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   case 8:yield* m(0x58);return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&!low(v(0x330,plan.field14))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
