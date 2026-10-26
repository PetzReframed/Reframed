import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePlanStalkAttackSprite} from './native-plan-stalk-attack-sprite.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
// Plan83/table5bef78, complete568a50..568c25, tables568c28/568c40.
// No escaping automatic storage; saved plan ID remains a register scalar.
export function createNativePlanSnagHangFromSprite(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native snag plan requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native snag plan requires synchronous ${name}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanPickUpSprite(world);
 function owner(actor,table,slot,...args){
  if(world.invokeNativeSnagPlanVirtual!==undefined)return call('invokeNativeSnagPlanVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x330)return createNativePetTargetMotion(world).invoke(actor,table,slot,...args);
   if(slot===0x66c)return createNativePlanStalkAttackSprite(world).ownerVirtual(actor,table,slot,...args);
   // Pet+7004f5490..4f54fd: retain target before live-table reset/state33.
   if(slot===0x700){createNativeReferenceLink(world).assign(actor.execution.field4b10,args[0]);owner(actor,actor.execution.field0,0x84,0,5);return createNativePetState(actor,world).newState(33);}
  }
  return base.ownerVirtual(actor,table,slot,...args);
 }
 function* ownerTask(actor,table,slot,...args){
  if(world.invokeNativeSnagPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSnagPlanVirtual',actor,table,slot,...args));
  if(known(table)){
   if(slot===0x330)return yield* resolveNativeTaskResultTask(createNativePetTargetMotion(world).invoke(actor,table,slot,...args));
   if(slot===0x66c)return yield* resolveNativeTaskResultTask(createNativePlanStalkAttackSprite(world).ownerVirtualTask(actor,table,slot,...args));
   // Pet+7004f5490..4f54fd: retain target before live-table reset/state33.
   if(slot===0x700){createNativeReferenceLink(world).assign(actor.execution.field4b10,args[0]);owner(actor,actor.execution.field0,0x84,0,5);return yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(33));}
  }
  return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(actor,table,slot,...args));
 }
 const manager=(...args)=>runNativeSynchronousTask(managerTask(...args));
 function* managerTask(actor,receiver,table,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeSnagPlanManagerVirtual===undefined?base.managerVirtualTask(actor,receiver,table,slot,...args):call('invokeNativeSnagPlanManagerVirtual',actor,receiver,table,slot,...args));}
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4,v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50;return managerTask(actor,receiver,receiver.field0,slot,...args);};
  if(status===0)plan.field34=1;
  switch(plan.field38){
   case 0:{v(0x740);const distance=s.field3e04,table=s.field0;s.field3d5c=distance<<1;if(owner(actor,table,0x18c,1)===1)s.field3d68=32;const sample=randomSample(()=>call('nextRandom'))>>2,last=s.field0;s.flag3d70=Number(sample%100<50);(yield* ownerTask(actor,last,0x6b8,plan.field14));break;}
   case 1:case 5:if(!low(v(0x330,plan.field14))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}break;
   case 4:if(v(0x18c,1)===1){(yield* resolveNativeTaskResultTask(m(0x68,plan,8)));return;}(yield* vTask(0x66c,plan.field14));break;
   case 8:plan.field4c=0;(yield* vTask(0x700,plan.field14));break;
   case 12:{const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
  }
  if(id!==plan.field4)return;
  if(plan.field38%4===1&&low(v(0x358,plan.field14))){(yield* resolveNativeTaskResultTask(m(0x58)));return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
