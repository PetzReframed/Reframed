import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
// Pet57ead0; Bunny module19c0 and Pig module2070. All return borrowed
// original Filmstrip pointers: no allocation, ownership transfer or fallback.
export function createNativeAdoptionPetIcons(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Adoption pet icon requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Adoption pet icon requires synchronous ${name}.`);return r;};
 const known=t=>getNativeBreedVtableEvidence(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function species(actor,table){if(world.invokeNativeAdoptionPetIconVirtual!==undefined)return call('invokeNativeAdoptionPetIconVirtual',actor,table,0x14);const evidence=getNativeBreedVtableEvidence(table);if(evidence)return evidence.kind==='bunny'||evidence.kind==='pig'?0:evidence.name.endsWith('.cat')?1:0;if(table?.address===0x5b88c0)return 1;if(table?.address===0x5b92d8)return 0;return call('invokeNativeAdoptionPetIconVirtual',actor,table,0x14);}
 function get(value,capturedTable=value.execution?.field0){if(!known(capturedTable))return call('invokeNativeAdoptionPetIconVirtual',value,capturedTable,0x478);const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'pet'),s=actor.execution,evidence=getNativeBreedVtableEvidence(capturedTable);
  if(evidence?.kind==='bunny'||evidence?.kind==='pig'){const info=s.field4b64,sex=heap.bytes(info,0x5bbb0,1)[0],base=evidence.kind==='bunny'?0x4be4:0x4bfc;return heap.readPointer(actor,base+(sex?0:4));}
  const cat=Number(species(actor,s.field0))&255,info=s.field4b64,sex=heap.bytes(info,0x5bbb0,1)[0],adoption=world.global66aacc;
  if(adoption===undefined)throw Error('Native Adoption pet icon requires global66aacc.');return heap.readPointer(adoption,(cat?0x3d08:0x3d10)+(sex?0:4));
 }
 return{get};
}
