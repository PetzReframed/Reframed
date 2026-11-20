import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetMatePoint} from './native-pet-mate-point.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetSleepTogetherGeometry} from './native-pet-sleep-together-geometry.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan54 mothering/table5beda8. Complete5606c0..560a79; byte map560a9c sends
// phases0..16 to seven handlers (table560a7c). 32-byte automatic frame for the
// points; plain records stand in for it. Phase4's +374 cleans only the peer, so
// +3e0 receives the pre-pushed (0, role or10, 0) after the mate point and angle.
const PHASES=new Map([[0,0],[1,1],[4,2],[5,1],[8,3],[11,4],[12,5],[16,6]]);
export function createNativePlanMothering(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native mothering plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native mothering plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const route=(a,t,slot,args)=>{if(!known(t))return null;if(slot===0x330||slot===0xf8)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};if(slot===0x3e0)return{value:createNativePetSleepTogetherGeometry(world).invoke(a,t,slot,...args)};return null;};
 function owner(a,t,slot,...args){if(world.invokeNativeMotheringPlanVirtual!==undefined)return call('invokeNativeMotheringPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;if(known(t)&&slot===0x8f4)return createNativePetMatePoint(world).point(a,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeMotheringPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMotheringPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;if(known(t)&&slot===0x8f4)return createNativePetMatePoint(world).point(a,...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function helperPoint(helper,x,y){if(world.invokeNativeMotheringPlanVirtual!==undefined)return call('invokeNativeMotheringPlanVirtual',helper,helper.execution.field0,0x38,{},x,y);return createNativePetStateVirtuals(world).target(helper,0x38,{},x,y);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeMotheringPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeMotheringPlanManagerVirtual',receiver,t,slot,...args));};
  function* complete(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0)plan.field34=1;
  switch(plan.field38>>>0<=16?PHASES.get(plan.field38)??7:7){
   case 0:{v(0x740);s.field3d68=0x20;createNativeReferenceLink(world).assign(s.field3dd8,nil(plan.field24)?null:plan.field24);yield* ownerTask(actor,s.field0,0x6b8,plan.field24);break;}
   case 1:if(plan.field40>10){const chance=v(0x410,2,3,8);if(draw()%100<chance){yield* complete();return;}}break;
   case 2:{
    v(0x3a0,-1,0x29a);const peer=plan.field24,mate=owner(peer,peer.execution.field0,0x8f4,{});
    const forward=plan.field28===-2?10:plan.field28,angle=v(0x374,peer),stand=v(0x3e0,{},mate.field0,mate.field4,angle,0,forward,0);
    const x=stand.field0,y=stand.field4;helperPoint(s.field4aec,x,y);
    v(0x740);s.field3d68=0x20;s.flag3d71=0;s.field3d80=5;yield* ownerTask(actor,s.field0,0x6b8,s.field4aec);s.field303c=4;break;
   }
   case 3:{
    v(0x3ac);v(0x68c,plan.field24);v(0x744);const ball=v(0xe8,0xa);s.field3cb0=ball;s.field3c78=ball;
    if(plan.field28===-2){
     const peer=plan.field24,peerTable=peer.execution.field0,peerBall=owner(peer,peerTable,0xe8,0x10),point=owner(peer,peerTable,0xf8,{},peerBall);
     let x;if(v(0x374,peer)>0){s.field3c80=0x28;x=(point.field0+0xf)|0;}else{s.field3c80=-40;x=(point.field0-0xf)|0;}
     helperPoint(s.field4aec,x,point.field4);
     const target=plan.field24;createNativeReferenceLink(world).assign(s.field3b7c,nil(target)?null:target);s.field3b8c=nil(target)?-1:3;
    }else s.field3c80=rand2(0x78,0x88);
    s.field3c70=0x14;const table=s.field0,peer=plan.field24,ball29=v(0xe8,0x1d);yield* ownerTask(actor,table,0x654,peer,ball29);break;
   }
   case 4:yield* m(0x68,plan,0);return;
   case 5:yield* ownerTask(actor,s.field0,0x6e0,0x1b0,0,plan.field14,plan.field24,1);break;
   case 6:yield* complete();return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&plan.field3c>10){yield* complete();return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
