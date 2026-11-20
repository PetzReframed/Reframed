import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetTerritory} from './native-pet-territory.js';
import {createNativeActionResets} from './native-action-resets.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetGoalDispatch} from './native-pet-goal-dispatch.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetActionRequest} from './native-pet-action-request.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalManagerPlanControl} from './native-goal-manager-plan-control.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';

// Plan51 markTerritory55f680..55f97d, tables55f980/55f998.
export function createNativePlanMarkTerritory(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native markTerritory plan requires ${n}.`);const value=world[n](...args);if(value?.then)throw Error(`Native markTerritory plan requires synchronous ${n}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function edge(object,offset){const heap=nativeRuntimeMemoryFor(object);if(heap){const raw=heap.bytes(object,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}return object['field'+offset.toString(16)];}
 function sample(){const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)throw Error('Native markTerritory plan requires CRT random sample.');return value>>2;}
 function range(lo,hi){const span=(hi-lo)|0;return span<=0?lo:(lo+sample()%((span+1)|0))|0;}
 function* ownerTask(actor,table,slot,...args){
  if(world.invokeNativeMarkTerritoryOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMarkTerritoryOwnerVirtual',actor,table,slot,...args));
  if(world.callNativePetGoalOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('callNativePetGoalOwnerVirtual',actor,slot,...args));
  if(known(table)){
   if(slot===0x3e8||slot===0x3ec)return yield* resolveNativeTaskResultTask(createNativePetTerritory(world).invoke(actor,table,slot,...args));
   if(slot===0x740)return yield* resolveNativeTaskResultTask(createNativeActionResets(actor,world).resetLocomoteVariables());
   if(slot===0x3ac)return yield* resolveNativeTaskResultTask(createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args));
   if(slot===0x6b4)return yield* resolveNativeTaskResultTask(createNativePetGoalDispatch(world).locomoteToPointTask(actor,...args));
   if(slot===0x318)return yield* resolveNativeTaskResultTask(createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args));
   if(slot===0x6e0)return yield* resolveNativeTaskResultTask(createNativePetActionRequest(world).invokeTask(actor,table,slot,...args));
   if(slot===0x8a8)return yield* resolveNativeTaskResultTask(createNativePetGoalNotification(world).invoke(actor,table,slot,...args));
  }
  return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeMarkTerritoryOwnerVirtual',actor,table,slot,...args));
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* managerTask(actor,object,table,slot,...args){if(world.invokeNativeMarkTerritoryManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeMarkTerritoryManagerVirtual',actor,object,table,slot,...args));if(table?.address===0x5bf1ec&&slot===0x68&&world.callNativePetManagerVirtual===undefined)return yield* createNativeGoalManagerPlanControl(world).jumpTask(object,...args);return yield* createNativePlanCatMoment(world).managerVirtualTask(actor,object,table,slot,...args);}
 function* executeTask(input,plan){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalOwnerToPet',input),heap=nativeRuntimeMemoryFor(actor);if(!heap||nativeRuntimeMemoryFor(plan)!==heap)throw Error('Native markTerritory plan requires shared actor and plan.');
  const raw=heap.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8),state=plan.field34,id=plan.field4;
  const vTask=(slot,...args)=>ownerTask(actor,actor.execution.field0,slot,...args),v=(s,...args)=>owner(actor,actor.execution.field0,s,...args),m=(s,...args)=>{const object=actor.execution.field3d50;return managerTask(actor,object,object.field0,s,...args);};
  function* body(){
   if(state===0){
    plan.field34=1;const allocation=heap.owner(plan),destination=createNativeHeapRecordViews(heap,allocation).record(heap.bytes(plan).byteOffset-allocation.byteOffset+0x78,8);
    if(!(Number(v(0x3e8,destination))&255)){
     const horizontal=shell();let large=(edge(horizontal,0x2b4)-edge(horizontal,0x2ac)|0)>=200;
     if(large){const vertical=shell();large=(edge(vertical,0x2b8)-edge(vertical,0x2b0)|0)>=200;}
     if(large){const x=shell();plan.field78=range(100,(edge(x,0x2b4)-edge(x,0x2ac)-100)|0);const y=shell();plan.field7c=range(100,(edge(y,0x2b8)-edge(y,0x2b0)-100)|0);}
     else{const half=x=>((x-(x>>31))|0)>>1,first=shell(),second=shell();plan.field78=(half((edge(first,0x2b4)-edge(first,0x2ac))|0)+edge(second,0x2ac))|0;const third=shell(),fourth=shell();plan.field7c=(half((edge(third,0x2b8)-edge(third,0x2b0))|0)+edge(fourth,0x2b0))|0;}
    }
   }
   switch(plan.field38){
    case 0:{v(0x740);const random=sample();actor.execution.field3d84=4;const table=actor.execution.field0;actor.execution.flag3d71=0;actor.execution.flag3d70=Number(random%100<25);owner(actor,table,0x3ac);const y=plan.field7c,x=plan.field78;(yield* vTask(0x6b4,x,y));break;}
    case 4:{plan.field44=0;plan.field64=range(1,10);v(0x740);const table=actor.execution.field0;actor.execution.field3d84=4;actor.execution.flag3d71=0;actor.execution.field3d78=-1;const y=plan.field7c,x=plan.field78;(yield* ownerTask(actor,table,0x6b4,x,y));break;}
    case 5:if(plan.field3c>=plan.field64){yield* m(0x68,plan,8);return;}break;
    case 8:{const table=actor.execution.field0,result=owner(actor,table,0x318,point,actor),y=result.field4,x=result.field0;owner(actor,table,0x3ec,x,y,100);const second=plan.field24,first=plan.field14;(yield* vTask(0x6e0,417,1,first,second,1));break;}
    case 12:{const goal=yield* m(0xc),target=goal.field14,table=actor.execution.field0,other='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,other,1,0);yield* m(0x54);return;}
   }
   if(id!==plan.field4)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* m(0x50,plan);}else if(phase===3)yield* m(0x58);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:(...args)=>runNativeSynchronousTask(managerTask(...args)),managerVirtualTask:managerTask};
}
