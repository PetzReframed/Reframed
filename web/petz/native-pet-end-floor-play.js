import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
// Pet+62057cf70..57cfb3; GoalManager+2c51bf10..51bf59.
export function createNativePetEndFloorPlay(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native end floor play requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native end floor play requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),byte=n=>Number(n)&255;
 function* managerVirtualTask(actor,manager,table,slot,...args){
  if(world.invokeNativeEndFloorPlayManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeEndFloorPlayManagerVirtual',manager,table,slot,...args));
  if(world.callNativePetManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,slot,...args));
  if(table?.address===0x5bf1ec){
   if(slot===0x2c)return yield* enableTask(manager,args[0],actor);
   if(slot===0x24)return createNativePettingCleanup(actor,world).deleteGoal(manager,...args);
   if(slot===0x14)return yield* createNativePettingCleanup(actor,world).updateGoalsTask(manager);
   if(slot===0x5c){manager.field14[0].field74=args[0];return yield* managerVirtualTask(actor,manager,manager.field0,0x14);}
  }
  return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeEndFloorPlayManagerVirtual',manager,table,slot,...args));
 }
 function* enableTask(manager,value,actor=manager.field10){
  const flag=byte(value);if(flag===byte(manager.flag20))return;
  manager.flag20=flag;if(flag===0)return;
  const goal=manager.field14[0];
  if(byte(goal.flag138)!==0){yield* managerVirtualTask(actor,manager,manager.field0,0x24,0,1);return yield* managerVirtualTask(actor,manager,manager.field0,0x14);}
  if(goal.field4!==-1)return yield* managerVirtualTask(actor,manager,manager.field0,0x5c,2);
 }
 function* invokeTask(actor,slot,...args){
  const s=actor.execution,table=s.field0;
  if(!known(table)||slot!==0x620)return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeEndFloorPlayOwnerVirtual',actor,table,slot,...args));
  if(byte(s.flag496c)===0)return;
  const flag=byte(args[0]);s.flag496c=0;s.field3cb4=-1;if(flag===0)return;
  const root=s.field0;
  if(world.invokeNativeEndFloorPlayOwnerVirtual!==undefined)call('invokeNativeEndFloorPlayOwnerVirtual',actor,root,0x84,0,5);
  else if(!known(root))call('invokeUnknownNativeEndFloorPlayOwnerVirtual',actor,root,0x84,0,5);
  else if(world.resetStack!==undefined)call('resetStack',actor,0,5);
  else createNativeStackReset(actor,world).resetStack(0,5);
  const manager=s.field3d50;return yield* managerVirtualTask(actor,manager,manager.field0,0x2c,1);
 }
 const invoke=(...args)=>runNativeSynchronousTask(invokeTask(...args)),managerVirtual=(...args)=>runNativeSynchronousTask(managerVirtualTask(...args)),enable=(...args)=>runNativeSynchronousTask(enableTask(...args));
 return{invoke,invokeTask,managerVirtual,managerVirtualTask,enable,enableTask};
}
