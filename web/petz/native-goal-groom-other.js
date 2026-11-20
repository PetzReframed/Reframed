import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeGoalTugExecution} from './native-goal-tug-execution.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// GoalGroomOther53fe00..53fe40; shared Pet+80c551770..551850.
export function createNativeGoalGroomOther(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native groom-other goal requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native groom-other goal requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 function child(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGroomOtherVirtual!==undefined)return call('invokeNativeGroomOtherVirtual',actor,table,slot,...args);if(slot===0x2ec&&known(table))return actor.execution.field3d44;return createNativeGoalTugExecution(world).child(actor,table,slot,...args);}
 function* childTask(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGroomOtherVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeGroomOtherVirtual',actor,table,slot,...args));return yield* createNativeGoalTugExecution(world).childTask(actor,table,slot,...args);}
 function* executeTask(input,token){const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);token.flag139=1;return yield* childTask(actor,0x804,token,341,342,-2);}
 function coordinatePair(actor,token,first,second){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeGroomOtherStackBytes',actor,8);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native groom-other goal requires shared actor and8 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),pair=createNativeHeapRecordViews(heap,raw).record(0,8);
  try{
   const reference=token.field18,initial=child(actor,0x2ec),knows=world.knowsNativeGroomOtherTarget===undefined?createNativePersonalityStartup(world).knows(initial,reference):call('knowsNativeGroomOtherTarget',initial,reference);
   if(!low(knows))child(actor,0x764,token.field24);
   pair.field0=1;pair.field4=0;
   const peer=token.field24,guid=heap.bytes(peer,0x39b4,16),personality=child(actor,0x2ec),found=world.queryNativeGroomOtherPair===undefined?createNativePetGoalTargetInfo(world).pair(personality,guid,pair):call('queryNativeGroomOtherPair',personality,guid,pair);
   if(!low(found))child(actor,0x764,token.field24);
   const initiator=token.field28;token.field44=50;
   if(initiator!==0){token.field68=first;token.field6c=second;}
   else{const manager=token.field24.execution.field3d50,current=world.invokeNativeTugGoalManagerVirtual!==undefined?call('invokeNativeTugGoalManagerVirtual',manager,manager.field0,0xc):manager.field0?.address===0x5bf1ec?manager.field14[0]:call('invokeUnknownNativeTugGoalManagerVirtual',manager,manager.field0,0xc);token.field68=current.field68;token.field6c=current.field6c;}
   token.field70=0;token.flag138=1;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,coordinatePair};
}
