import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {randomSample} from './goal-selection.js';
// State23/table5bdf8c, full4fca70..4fcb79. The incoming actor DWORD
// is reused as +4a0 output; there are no automatic local allocations or EH owners.
export function createNativePetStateTurningToAngle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native turning-to-angle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native turning-to-angle requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePetStateBounceDock(world);
 const invoke=(a,t,slot,...args)=>world.invokeNativeTurningToAngleVirtual===undefined?base.invoke(a,t,slot,...args):call('invokeNativeTurningToAngleVirtual',a,t,slot,...args);
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeTurningToAngleStackBytes',actor,4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native turning-to-angle requires shared actor and4 argument bytes.');
  const raw=heap.registerStackStorage(bytes),status=createNativeHeapRecordViews(heap,raw).record(0,4),s=actor.execution,v=(slot,...args)=>invoke(actor,s.field0,slot,...args);heap.writePointer(raw,0,input);
  try{
   if(low(enter)){
    const angle=s.field3ccc,table=s.field0;invoke(actor,table,0x90,0x40000039,0,2000,0x4000003a,0,angle,0x40000063);
    const shell=call(world.getShlGlobals===undefined?'getShell':'getShlGlobals'),mode=shell.field30;
    s.field4b30=mode!==null&&mode!==0&&(low(v(0x488))||(randomSample(()=>call('nextRandom'))>>2)%100>=50)?69:70;
    const action=s.field4b30,root=s.field0;invoke(actor,root,0x8b8,action);
   }
   if(low(exit))createNativeFudgerSetup(actor,world).resetStackFudger(0x1e0);
   else if(!low(v(0x4a0,status))&&(status.field0&1)){
    const current=s.field31f8,target=s.field3ccc,manager=s.field3d50,result=current===target?3:4,table=manager.field0;
    if(world.invokeNativeTurningToAngleManagerVirtual!==undefined)(yield* resolveNativeTaskResultTask(call('invokeNativeTurningToAngleManagerVirtual',manager,table,0x5c,result)));
    else (yield* resolveNativeTaskResultTask(createNativePlanCatMoment(world).managerVirtualTask(actor,manager,table,0x5c,result)));
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
