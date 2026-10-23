import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePersonalityGoalScoring} from './native-personality-goal-scoring.js';
import {createNativePersonalityWillingness} from './native-personality-willingness.js';
//52fb70 wrapper and52fba0..52fcce raw affinity. Time(NULL) precedes target
// inspection; nonpet temporary attitudes are destroyed before live owner lookup.
export function createNativePersonalityAffinity(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native personality affinity requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native personality affinity requires synchronous ${name}.`);return result;};
 const nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 const pointer=(owner,offset)=>{const h=nativeRuntimeMemoryFor(owner);return h?h.readPointer(owner,offset):owner[`field${offset.toString(16)}`];};
 function stack(heap,size){const bytes=call('getNativePersonalityAffinityStackBytes',size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error(`Native personality affinity requires exact${size}-byte scratch.`);return heap.registerStackStorage(bytes);}
 function isPet(target){const table=target.execution.field0;if(world.invokeNativePersonalityGoalTargetVirtual!==undefined)return call('invokeNativePersonalityGoalTargetVirtual',target,table,0x26c,target);if(known(table))return true;return call('invokeUnknownNativePersonalityGoalTargetVirtual',target,table,0x26c,target);}
 function affinityAt(personality,reference,time){
  const heap=nativeRuntimeMemoryFor(personality);if(!heap)throw Error('Native personality affinity requires shared personality.');
  const raw=stack(heap,20),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(8);const temporary=views.record(4,16),scoring=createNativePersonalityGoalScoring(world);let owned=false;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  try{
   const target=reference.fieldc;if(target===empty()||nil(target))return finish(50);
   let base=50;
   if((Number(isPet(target))&255)===0){scoring.spriteAttitudes(temporary,reference);owned=true;const owner=pointer(personality,20);base=createNativePersonalityWillingness(world).compare(owner.execution.field4b64.field5bb80,temporary);owned=false;scoring.destroyAttitudes(temporary);}
   const owner=pointer(personality,20),adjustment=scoring.lookup(owner.execution.field4b64.field5bb7c,reference,time),result=(adjustment+base)|0;
   return finish(Math.max(0,Math.min(100,result)));
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(owned)scoring.destroyAttitudes(temporary);heap.releaseStackStorage(raw);}throw error;}
 }
 function affinity(personality,reference){
  const heap=nativeRuntimeMemoryFor(personality);if(!heap)throw Error('Native personality affinity requires shared personality.');const raw=stack(heap,4),time=createNativeHeapRecordViews(heap,raw).record(0,4);
  try{time.field0=call('nextUnixTime',null);const result=affinityAt(personality,reference,time);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{affinity,affinityAt};
}
