import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
// Plan11 CatFight5558b0..555aad; Plan109 WrestlePet56d9f0..56dbf4.
// Pet+6644f3ed0..4f3f4e; +7244f59f0..4f5a6e. No escaping scratch.
export function createNativePlanPeerCombat(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native peer combat plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native peer combat plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanPickUpSprite(world);
 function owner(actor,table,slot,...args){
  if(world.invokeNativePeerCombatPlanVirtual!==undefined)return call('invokeNativePeerCombatPlanVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b4)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x330)return createNativePetTargetMotion(world).invoke(actor,table,slot,...args);
   if(slot===0x664||slot===0x724){const s=actor.execution;createNativeReferenceLink(world).assign(s.field4b10,args[0]===0?null:args[0]);const root=s.field0;s.flag4b6c=0;owner(actor,root,0x84,0,5);const state=(slot===0x664?83:74)-Number(low(args[1]));return createNativePetState(actor,world).newState(state);}
  }
  return base.ownerVirtual(actor,table,slot,...args);
 }
 function* ownerTask(actor,table,slot,...args){
  if(world.invokeNativePeerCombatPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePeerCombatPlanVirtual',actor,table,slot,...args));
  if(known(table)){
   if(slot===0x8b4)return yield* resolveNativeTaskResultTask(createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args));
   if(slot===0x330)return yield* resolveNativeTaskResultTask(createNativePetTargetMotion(world).invoke(actor,table,slot,...args));
   if(slot===0x664||slot===0x724){const s=actor.execution;createNativeReferenceLink(world).assign(s.field4b10,args[0]===0?null:args[0]);const root=s.field0;s.flag4b6c=0;owner(actor,root,0x84,0,5);const state=(slot===0x664?83:74)-Number(low(args[1]));return yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(state));}
  }
  return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(actor,table,slot,...args));
 }
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* managerTask(actor,slot,...args){const m=actor.execution.field3d50,t=m.field0;return yield* resolveNativeTaskResultTask(world.invokeNativePeerCombatPlanManagerVirtual===undefined?base.managerVirtualTask(actor,m,t,slot,...args):call('invokeNativePeerCombatPlanManagerVirtual',actor,m,t,slot,...args));}
 function* executeTask(input,plan,id){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  if(id!==11&&id!==109)throw Error('Native peer combat plan requires Plan11 or Plan109.');
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,saved=plan.field4,cat=id===11,flag=cat?'flag4998':'flag4985',slot=cat?0x664:0x724,v=(n,...args)=>owner(actor,s.field0,n,...args),m=(n,...args)=>managerTask(actor,n,...args);
  if(status===0){plan.field34=1;s[flag]=1;if(plan.field28===0){(yield* resolveNativeTaskResultTask(m(0x68,plan,40)));return;}}
  switch(plan.field38){
   case 0:{const table=s.field0,frame=s.field302c;if(frame!==owner(actor,table,0x8b4,16)){(yield* resolveNativeTaskResultTask(m(0x58)));return;}if(!low(s[flag])){(yield* resolveNativeTaskResultTask(m(0x68,plan,4)));return;}
    plan.field4c=0;const target=plan.field24,targetTable=target.execution.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(target,targetTable,0x790,cat?41:40,empty,actor);const liveTarget=plan.field24,root=s.field0;yield* ownerTask(actor,root,slot,liveTarget,1);break;
   }
   case 40:if(!low(s[flag])){(yield* resolveNativeTaskResultTask(m(0x68,plan,44)));return;}if(!cat)plan.field4c=40;{const target=plan.field24,table=s.field0;yield* ownerTask(actor,table,slot,target,0);}break;
   case 4:case 44:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){if(low(v(0x358,plan.field24))||low(v(0x330,plan.field24))||low(plan.field24.execution.flag3e0c)){(yield* resolveNativeTaskResultTask(m(0x58)));return;}}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
