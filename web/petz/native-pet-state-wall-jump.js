import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetState} from './native-pet-state.js';
// State44/table5bf2d4, complete521840..521a42 (514 bytes).
export function createNativePetStateWallJump(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native wall-jump state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native wall-jump state requires synchronous ${n}.`);return r;},fallback=createNativePetStateLedgeJump(world);
 function child(actor,table,slot,...args){if(world.invokeNativeWallJumpVirtual!==undefined)return call('invokeNativeWallJumpVirtual',actor,table,slot,...args);if(known(table)&&slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);return fallback.invoke(actor,table,slot,...args);}
 function scalar(shell,index){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,0x2ac+index*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const r=shell.field2ac;return typeof r==='object'?(r[['field0','field4','field8','fieldc'][index]]??r[['left','top','right','bottom'][index]]):shell[`field${(0x2ac+index*4).toString(16)}`];}
 function* executeTask(input,enter,exit){const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native wall-jump state requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(36)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,point=views.record(0,8),status=views.record(28,4),v=(slot,...args)=>child(actor,s.field0,slot,...args);heap.writePointer(raw,28,input);views.record(32,4).field0=Number(enter)|0;
  try{
   if(low(enter)){const table=s.field0;s.flag4b6c=0;const ball=child(actor,table,0xe8,6);v(0x3d4,ball,views.record(16,8),s.field4aec,point,views.record(32,4),views.record(8,8));if(v(0x18c,1)===0)v(0x8c0,302);const rotation=s.field3ccc;v(0x90,0x40000007,0,rotation,0x40000063);if(s.field4958!==5)v(0x90,0x40000004,ball,point.field0,point.field4,0x40000063);if(v(0x18c,1)===0)v(0x8c0,936);else v(0x8c4,196);v(0x8dc,2,1);const shell=call('getShlGlobals');s.field4b78=scalar(shell,0);s.field4b80=scalar(shell,2);s.field4b7c=scalar(shell,1);s.field4b84=scalar(shell,3);}
   if(!low(exit)){if(!low(s.flag4b6c)){const shell=call('getShlGlobals');if((s.field4b78!==scalar(shell,0)||s.field4b7c!==scalar(shell,1)||s.field4b80!==scalar(shell,2)||s.field4b84!==scalar(shell,3))&&s.field4958!==1){v(0x820,32);const table=s.field0;s.flag4b6c=1;child(actor,table,0x84,0,5);const m=s.field3d50,t=m.field0;if(world.invokeNativeWallJumpManagerVirtual!==undefined)(yield* resolveNativeTaskResultTask(call('invokeNativeWallJumpManagerVirtual',actor,m,t,0x5c,4)));else if(t?.address===0x5bf1ec){m.field14[0].field74=4;if(m.field0?.address===0x5bf1ec)(yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(m)));else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14)));}else (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x5c,4)));heap.releaseStackStorage(raw);return;}}
    if(!low(v(0x4a0,status))&&(status.field0&1))(yield* resolveNativeTaskResultTask(createNativePetState(actor,world).newStateTask(45)));
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask};
}
