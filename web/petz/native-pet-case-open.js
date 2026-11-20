import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
//Pet+34c4b58b0..4b590b. The caller's350 predicate precedes a fresh case
//reference; its forward link is captured before the case state DWORD read.
export function createNativePetCaseOpen(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native case-open query requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native case-open query requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function test(actor){
  const table=actor.execution.field0,here=world.invokeNativeGoalCandidateOwnerVirtual===undefined?createNativePetStartupWorldReferences(world).shelfHere():call('invokeNativeGoalCandidateOwnerVirtual',actor,table,0x350);
  if(!(Number(here)&255))return false;
  const heap=nativeRuntimeMemoryFor(actor);let raw=null,destination;
  if(heap){const bytes=world.getNativePetCaseOpenStackBytes===undefined?new Uint8Array(16):call('getNativePetCaseOpenStackBytes',16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native case-open query requires16-byte shared scratch.');raw=heap.registerStackStorage(bytes);const views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);destination=views.record(0,16);}
  try{const reference=createNativePetStartupWorldReferences(world).caseReference(destination),target=reference.fieldc,next=reference.field4,state=target.execution.field3c60,result=state===0||state===null;
   if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;}
   if(raw)heap.releaseStackStorage(raw);return result;
  }catch(error){if(raw&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot,...args){if((known(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root)&&slot===0x34c)return test(actor);return call('invokeUnknownNativeCaseOpenVirtual',actor,table,slot,...args);}
 return{test,invoke};
}
