import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetPickupApproach} from './native-pet-pickup-approach.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
// Pet+8f4,57e050..57e0f0. Temporary POINT followed by the native return
// address hole and live incoming output pointer. No native EH restores snapshot.
export function createNativePetMatePoint(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native mate point requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native mate point requires synchronous ${name}.`);return result;};
 function point(actor,out){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetMatePointStackBytes',actor,16);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native mate point requires shared actor and16 automatic/argument bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),temporary=views.record(0,8),state=actor.execution,fallback=createNativePetStateBounceDock(world),snapshot=createNativePetPickupApproach(world);heap.writePointer(raw,12,out);
  const invoke=(table,slot,...args)=>world.invokeNativePetMatePointVirtual===undefined?fallback.invoke(actor,table,slot,...args):call('invokeNativePetMatePointVirtual',actor,table,slot,...args),pop=()=>world.popNativePetMatePointScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativePetMatePointScript',actor);
  try{snapshot.save(actor,0);invoke(state.field0,0xdc,0,0,0,2500,0);const resetTable=state.field0;state.field320c=0;state.field3210=0;state.field3214=0;invoke(resetTable,0x84,2,5);invoke(state.field0,0xbc);invoke(state.field0,0x8b8,1);pop();pop();const table=state.field0,ball=invoke(table,0xe8,10);invoke(table,0xf8,temporary,ball);snapshot.restore(actor);const destination=heap.readPointer(raw,12),x=temporary.field0,y=temporary.field4;let output=destination;if(destination instanceof Uint8Array){const owner=heap.owner(destination),offset=heap.bytes(destination).byteOffset-heap.bytes(owner).byteOffset;output=createNativeHeapRecordViews(heap,owner).record(offset,8);}output.field0=x;output.field4=y;heap.releaseStackStorage(raw);return destination;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{point};
}
