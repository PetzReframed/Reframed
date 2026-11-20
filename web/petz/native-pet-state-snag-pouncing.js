import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStatePouncing} from './native-pet-state-pouncing.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
// State33/table5bdd80, complete4f73a0..4f750e. POINT8 plus reused actor argument4.
export function createNativePetStateSnagPouncing(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native snag-pouncing requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native snag-pouncing requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePetStatePouncing(world);
 const invoke=(a,t,slot,...args)=>world.invokeNativeSnagPouncingVirtual===undefined?base.invoke(a,t,slot,...args):call('invokeNativeSnagPouncingVirtual',a,t,slot,...args);
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSnagPouncingStackBytes',actor,12);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native snag-pouncing requires shared actor and12 scratch bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),status=views.record(8,4),s=actor.execution,v=(slot,...args)=>invoke(actor,s.field0,slot,...args),transition=n=>world.pushNativeSnagPouncingTransition===undefined?createNativeActionTransitions(actor,world).pushTransitionToNeutralPos(n):call('pushNativeSnagPouncingTransition',actor,n);
  heap.writePointer(raw,8,actor);
  try{
   if(low(enter)){
    v(0x4a8);const target=s.field4b1c,table=s.field0;invoke(actor,table,0x318,point,target);
    const captured=s.field0,frame=s.field302c;if(frame===invoke(actor,captured,0x8b4,14))transition(v(0x8b4,1));
    const ball=v(0xe8,v(0x18c,1)===0?20:3),y=point.field4,root=s.field0,x=point.field0;invoke(actor,root,0x90,0x40000004,ball,x,y,0x40000063);
    transition(v(0x8b4,14));v(0x8dc,5,1);
   }
   if(!low(exit)&&!low(v(0x4a0,status))&&(status.field0&1)){
    const ball=v(0xe8,v(0x18c,1)===0?20:3),target=s.field4b1c,table=s.field0;
    if(low(invoke(actor,table,0x38c,target,ball,30))){if(world.newNativeSnagPouncingState===undefined)(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(34)));else call('newNativeSnagPouncingState',actor,34);}
    else{const manager=s.field3d50,table=manager.field0;if(world.invokeNativeSnagPouncingManagerVirtual!==undefined)(yield* resolveNativeTaskResultTask(call('invokeNativeSnagPouncingManagerVirtual',manager,table,0x5c,4)));else if(table?.address===0x5bf1ec){manager.field14[0].field74=4;if(manager.field0?.address===0x5bf1ec)(yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14)));}else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,4)));}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
