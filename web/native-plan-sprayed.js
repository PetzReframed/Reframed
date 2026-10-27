import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
// Plan88 sprayed/table5befc8. Complete569eb0..56a022; no phase table: phase0
// enters Pet+648, phase4 releases the goal target and completes.
export function createNativePlanSprayed(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sprayed plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sprayed plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // Pet+2ec 4cfde0 personality; Pet+648 4f3b40: retarget +4b10, store +4b30 and
 // byte +4b88, then state64 (no +84 reset).
 function* route(a,t,slot,args){
  if(!known(t))return null;
  if(slot===0x2ec)return{value:a.execution.field3d44};
  if(slot===0x648){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,args[0]===0?null:args[0]);s.field4b30=args[1];s.flag4b88=Number(args[2])&0xff;yield* createNativePetState(a,world).newStateTask(64);return{value:undefined};}
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeSprayedPlanVirtual!==undefined)return call('invokeNativeSprayedPlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(route(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSprayedPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSprayedPlanVirtual',a,t,slot,...args));const r=yield* route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 // 4bdc90 AllelePickState: -1 stays -1, otherwise the lowest set bit.
 function pickState(bits){if(bits===-1)return -1;if((bits|0)===0)throw Error('Native sprayed plan 4bdc90 zero bitset does not terminate.');let state=0;while(!(bits&(1<<state)))state++;return state;}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSprayedPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSprayedPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0){
   plan.field34=1;
   // 4be090 DataValue local; 5303e0 learned attitude37; 4be1e0 retires it.
   const value={field0:0x5b68a0,field4:-1,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0};
   s.flag3e35=0;
   try{
    const personality=v(0x2ec);
    if(world.readNativeSprayedAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(personality,37,value);else call('readNativeSprayedAttitude5303e0',personality,37,value);
    if(pickState(value.field4)===2)s.flag3e35=1;
   }finally{value.field0=0x5b6888;}
  }
  const phase=plan.field38;
  if(phase===4){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  if(phase===0){const flag=Number(plan.field2c!==0),value=plan.field28,target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x648,target,value,flag);}
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
