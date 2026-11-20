import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeGenomeValues} from './native-genome-startup.js';
import {copyNativePersonalityDataValue} from './native-personality-startup.js';
import {createNativeDataValueComparison} from './native-data-value-comparison.js';

// Personality530a80..530afb compares a COPY of the selected attitude. Unlike
// assignment530350, this resets the modifier/duration and does not decay source.
export function createNativePersonalityTraitScoring(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native personality trait scoring requires ${name}.`);const result=world[name].call(world,...args);if(result?.then)throw Error(`Native personality trait scoring requires synchronous ${name}.`);return result;};
 const pointer=(value,offset)=>{const heap=nativeRuntimeMemoryFor(value);return heap?heap.readPointer(value,offset):value[`field${offset.toString(16)}`];};
 function trait(personality,comparison,index){
  const heap=nativeRuntimeMemoryFor(personality);if(!heap)throw Error('Native personality trait scoring requires shared personality.');
  const bytes=call('getNativePersonalityTraitScoringStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native personality trait scoring requires exact32-byte scratch.');
  const raw=heap.registerStackStorage(bytes),local=createNativeHeapRecordViews(heap,raw).record(0,32,{unsigned:[0x1c]});let active=false;
  try{
   const owner=pointer(personality,0x14),attitudes=owner.execution.field4b64.field5bb84,values=pointer(attitudes,4);
   copyNativePersonalityDataValue(local,nativeGenomeValues(values,32)[index]);active=true;
   const result=world.compareNativePersonalityDataValue4be290===undefined?createNativeDataValueComparison(world).compare(local,comparison):call('compareNativePersonalityDataValue4be290',local,comparison);
   active=false;local.field0=0x5b6888;heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)local.field0=0x5b6888;heap.releaseStackStorage(raw);}throw error;}
 }
 return{trait,hostServices:{evaluateNativeSocialGoalTrait530a80:trait}};
}
