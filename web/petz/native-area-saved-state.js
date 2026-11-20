import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';

// CRT initializers4acd20/4acdc0 and guarded destructors4acd60/4ace00.
// The supplied0x40-byte global span starts at66a0dc. Both vectors begin with
// capacity8 and128 calloc bytes, but no constructed references until appended.
// Their shared guard byte and neighboring unwritten bytes remain caller-owned.
export function createNativeAreaSavedState(world,storage){
 const fail=n=>{throw Error(`Native Area saved state requires ${n}.`);},nil=x=>x===null||x===0;
 const heap=nativeRuntimeMemoryFor(storage);if(!heap||heap.bytes(storage).length!==0x40)fail('shared0x40-byte globals');
 const owner=heap.owner(storage),offset=heap.bytes(storage).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);
 views.pointers.add(offset+0xc);views.pointers.add(offset+0x34);
 const guard=views.record(offset,1),pets=views.record(offset+0xc,12),objects=views.record(offset+0x34,12),links=createNativeReferenceLink(world);
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...args);if(result?.then)fail(`synchronous ${n}`);return result;};
 function initialize(vector,exit){
  vector.field0=null;vector.field4=0;vector.field8=8;
  const allocation=call('allocateNativePetConstruction',128);
  if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='128';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Area snapshot allocation failed.'),{nativeCode:e.code});}
  heap.bytes(allocation).fill(0);vector.field0=allocation;call('registerNativeExitHandler',exit);return vector;
 }
 function exit(vector,bit){
  const flag=guard.flag0;if(flag&bit)return;
  let allocation=vector.field0;const count=vector.field4>>>0;guard.flag0=flag|bit;
  if(count){
   const rows=nativeOberonSceneReferences(allocation);
   for(let i=0;i<count;i++){
    const row=rows[i];if(!row)fail('captured reference backing');const table=row.field0;
    if(table===NATIVE_SPRITE_REFERENCE_LINK_VTABLE)links.destroy(row,0);
    else call('invokeNativeAreaSavedReferenceVirtual',row,table,8,0);
   }
   allocation=vector.field0;
  }
  if(!nil(allocation)){call('freeNativePetConstruction',allocation);vector.field0=null;}
 }
 const exitPets=()=>exit(pets,1),exitObjects=()=>exit(objects,2);
 const initializePets=()=>initialize(pets,exitPets),initializeObjects=()=>initialize(objects,exitObjects);
 const hostServices={getNativeAreaSavedPetsVector:()=>pets,getNativeAreaSavedObjectsVector:()=>objects};
 function bind(){
  Object.defineProperty(world,'global66a0dc',{configurable:true,enumerable:true,get:()=>guard.flag0,set:value=>{guard.flag0=value;}});
  for(const [vector,address]of[[pets,0x66a0e8],[objects,0x66a110]])for(const delta of [0,4,8])Object.defineProperty(world,`global${(address+delta).toString(16)}`,{configurable:true,enumerable:true,get:()=>vector[`field${delta.toString(16)}`],set:value=>{vector[`field${delta.toString(16)}`]=value;}});
  Object.assign(world,hostServices);
 }
 return{pets,objects,initializePets,initializeObjects,exitPets,exitObjects,hostServices,bind};
}
