import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeGenomeValues} from './native-genome-startup.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';

// Personality5303e0..530408 assigns the learned attitude at PetzInfo+5bb80.
// Assignment decays the source and retains the destination table/timestamp.
export function createNativePersonalityTraitDescriptor(world){
 const pointer=(value,offset)=>{const heap=nativeRuntimeMemoryFor(value);return heap?heap.readPointer(value,offset):value[`field${offset.toString(16)}`];};
 function read(personality,index,destination){
  const owner=pointer(personality,20),attitudes=owner.execution.field4b64.field5bb80,values=pointer(attitudes,4);
  return createNativeTraitMapping(null,world).assign(destination,nativeGenomeValues(values,32)[index]);
 }
 return{read};
}
