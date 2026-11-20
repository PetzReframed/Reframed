import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
// Plan50 MaltoScript55f560..55f63f; Pet+6e4 action setup4f5060..4f50e6.
export function createNativePlanMaltoScript(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native malto-script plan requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native malto-script plan requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanCatMoment(world);
 function owner(actor,table,slot,...args){
  if(world.invokeNativeMaltoScriptOwnerVirtual!==undefined)return call('invokeNativeMaltoScriptOwnerVirtual',actor,table,slot,...args);
  if(world.callNativePetGoalOwnerVirtual!==undefined)return call('callNativePetGoalOwnerVirtual',actor,slot,...args);
  if(known(table)&&slot===0x6e4){const s=actor.execution;s.field3e7c=args[1];s.field3e78=args[0];createNativeReferenceLink(world).assign(s.field4b20,args[3]);const captured=s.field0;s.flag4b88=Number(args[2])&255;owner(actor,captured,0x84,0,5);return createNativePetState(actor,world).newState(2);}
  return base.ownerVirtual(actor,table,slot,...args);
 }
 function* ownerTask(actor,table,slot,...args){
  if(world.invokeNativeMaltoScriptOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMaltoScriptOwnerVirtual',actor,table,slot,...args));
  if(world.callNativePetGoalOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('callNativePetGoalOwnerVirtual',actor,slot,...args));
  if(known(table)&&slot===0x6e4){const s=actor.execution;s.field3e7c=args[1];s.field3e78=args[0];createNativeReferenceLink(world).assign(s.field4b20,args[3]);const captured=s.field0;s.flag4b88=Number(args[2])&255;owner(actor,captured,0x84,0,5);return yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(2));}
  return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(actor,table,slot,...args));
 }
 function* executeTask(input,plan){
  function* vTask(slot,...args){return yield* ownerTask(actor,s.field0,slot,...args);}

  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,status=plan.field34,id=plan.field4,m=(slot,...args)=>{const manager=s.field3d50;return base.managerVirtualTask(actor,manager,manager.field0,slot,...args);};
  if(status===0)plan.field34=1;
  const phase=plan.field38;
  if(phase===4){const goal=(yield* resolveNativeTaskResultTask(m(0xc))),target=goal.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* resolveNativeTaskResultTask(m(0x54)));return;}
  if(phase===0){const paired=plan.field30,target=plan.field24,table=s.field0,second=plan.field2c,first=plan.field28;(yield* ownerTask(actor,table,0x6e4,first,second,((paired&0xffffff00)|Number(paired!==0))|0,target));}
  if(id!==plan.field4)return;const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* resolveNativeTaskResultTask(m(0x50,plan)));}else if(remainder===3)(yield* resolveNativeTaskResultTask(m(0x58)));
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,owner,ownerVirtualTask:ownerTask};
}
