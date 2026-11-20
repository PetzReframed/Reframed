import { NATIVE_LNZ_VTABLES } from './native-lnz-construction.js';
import { createNativeLnzClothingConstruction, nativeLnzClothingPointerView } from './native-lnz-clothing-construction.js';
import { nativeLnzAdjustmentAllocationOwner } from './native-lnz-clothing-loading.js';
import { createNativeLnzFurLifecycle } from './native-lnz-fur-lifecycle.js';
import { createNativeLnzClothingResources } from './native-lnz-clothing-resources.js';
import { createNativeTextureOwnership } from './native-texture-ownership.js';
import { createNativeResourceLibrary } from './native-resource-library.js';
import { createNativeLnzCopy } from './native-lnz-copy.js';
import { createNativeBallStateConstruction } from './native-ball-state-construction.js';
import { createNativeRetainedDestruction } from './native-retained-destruction.js';
import { createNativeHeapRecordViews, nativeActorRetainedView } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { nativeLnzSectionView } from './native-lnz-storage.js';
import * as references from './native-reference-link.js';

// LnZ46dc30..46ddf1; row46dc10; native states596600..596648.
// destroy does NOT free the LnZ receiver. All writes/allocations remain live.
// The reverse512-row vector destructor unwinds remaining earlier rows after a
// native exception. Host contract failures preserve only the reached prefix.
// Existing shared heap, texture, clothing, fur, section, BallState and counted
// Ballz implementations provide defaults. Non-null CRT output streams require
// getNativeLnzOutputStreamBuffer, freezeNativeLnzOutputStreamBuffer(buffer,0),
// deleteNativeLnzOutputStream(stream,1), matching native-lnz-copy's ABI.
// Non-null libraries use native-resource-library or deleteRawMemoryLibrary;
// last Ballz release needs destroyNativeLnzReferenceResource(resource,1).
// Optional destroy/freeBallStateRetained and destroyRetainedReference override
// the recovered shared-heap defaults; unknown retained tables require dispatch.
// destroyAggregate implements4c7200: descriptor owned library/vector first,
// then third/second/first embedded LnZ. It does not release the aggregate/root
// PetzInfo allocation. Descriptor +dcc rows are8 bytes with owned pointer+4.
// Unknown resource virtuals remain actual required host dispatch boundaries.
const fail=detail=>{throw new Error(`Native LnZ destruction requires ${detail}.`);};
const nil=value=>value===null||value===0;
const native=error=>Number.isInteger(error?.nativeCode);
const ptr=value=>{if(value===undefined||typeof value==='boolean')fail('explicit pointer');return value;};
const count=value=>{if(!Number.isInteger(value)||value < -0x80000000||value>0x7fffffff)fail('signed count');return value>>>0;};
const refArrays=new WeakMap();
function referenceArray(raw) {
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||Array.isArray(raw))return raw;
 // Pointer resolution may return the first16-byte element's canonical view;
 // the vector owns its full allocation, not that first receiver's byte span.
 raw=heap.owner(raw);
 if(refArrays.has(raw))return refArrays.get(raw);
 const c=createNativeHeapRecordViews(heap,raw),bytes=heap.bytes(raw);
 if(bytes.length%16)fail('whole retained reference allocation');
 const array=Array.from({length:bytes.length/16},(_,i)=>{
  for(let offset=0;offset<16;offset+=4)c.pointers.add(i*16+offset);
  return c.record(i*16,16);
 });
 heap.bindView(array,raw);refArrays.set(raw,array);return array;
}
export function createNativeLnzDestruction(world) {
 function call(name,...args) {
  if(typeof world?.[name]!=='function')fail(name);
  const value=world[name].call(world,...args);
  if(value&&typeof value.then==='function')fail(`synchronous ${name}`);
  return value;
 }
 const free=value=>call('freeNativePetConstruction',value);
 const links=references.createNativeReferenceLink(world),copy=createNativeLnzCopy(world);
 const textures=createNativeTextureOwnership(world),clothing=createNativeLnzClothingConstruction(world);
 const fur=createNativeLnzFurLifecycle(world),sections=createNativeLnzClothingResources(world);
 const libraries=createNativeResourceLibrary(world);
 function release(vector) {const p=ptr(vector.field0);if(!nil(p)){free(p);vector.field0=null;}}
 function owned(vector,freeBacking) {
  const n=count(vector.field4),storage=nativeLnzClothingPointerView(vector.field0);
  for(let i=0;i<n;i++) {
   const value=ptr(storage?.[i]);if(nil(value))continue;
   if(world?.destroyNativeLnzOwnedEntry===undefined)textures.destroy(value,1);
   else call('destroyNativeLnzOwnedEntry',value,1);
   storage[i]=null;
  }
  if(freeBacking)release(vector);
 }
 function destroyRows(lnz) {
  const rows=lnz.field8dc;
  if(!Array.isArray(rows)||rows.length<512)fail('512 live row records');
  let i=511;
  try {for(;i>=0;i--)release(rows[i].field8);}
  catch(error) {
   if(native(error))for(i--;i>=0;i--)release(rows[i].field8);
   throw error;
  }
 }
 function retained(token,lnz) {
  const heap=nativeRuntimeMemoryFor(lnz);
  const raw=world?.getBallStateRetained!==undefined?call('getBallStateRetained',token)
   :heap?heap.resolvePointer(token):call('resolveRawMemoryPointer',token);
  return nativeActorRetainedView(raw);
 }
 function destroyPose(lnz) {
  const bridge={
   destroyBallStateRetained(token) {
    if(world?.destroyBallStateRetained!==undefined)return call('destroyBallStateRetained',token);
    const list=retained(token,lnz);
    const view={get field0(){return referenceArray(list.field0);},set field0(value){list.field0=value;},
     get field4(){return list.field4;},get fieldc(){return list.fieldc;}};
    createNativeRetainedDestruction({
     freeRetainedReferences:free,
     destroyRetainedReference(value,flags) {
      if(world?.destroyRetainedReference!==undefined)return call('destroyRetainedReference',value,flags);
      if([references.NATIVE_REFERENCE_LINK_VTABLE,references.NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
       references.NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,references.NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,
       references.NATIVE_TEXTURE_CACHE_LINK_VTABLE].includes(value.field0))links.destroy(value,flags);
      else call('destroyRetainedReference',value,flags);
     }
    }).destroy(view);
   },
   freeBallStateRetained(token) {
    if(world?.freeBallStateRetained!==undefined)return call('freeBallStateRetained',token);
    free(retained(token,lnz));
   }
  };
  createNativeBallStateConstruction(bridge).destroy(lnz.field30dc);
 }
 function destroyReference(reference) {
  reference.field0=NATIVE_LNZ_VTABLES.reference;
  try {
   const resource=ptr(reference.fieldc);
   if(!nil(resource)) {
    if(reference.field4!==reference) {
     resource.field174=((count(resource.field174)|0)-1)|0;links.detach(reference);
    }
    reference.fieldc=null;
    if((count(resource.field174)|0)<=0)call('destroyNativeLnzReferenceResource',resource,1);
   }
  } catch(error) {if(native(error))links.destroy(reference,0);throw error;}
  links.destroy(reference,0);
 }
 function destroy(lnz) {
  let state=4;
  lnz.field0=NATIVE_LNZ_VTABLES.root;
  try {
   for(const [offset,operation] of [[0x3218,value=>clothing.destroy(value,1)],
    [0x3210,value=>free(nativeLnzAdjustmentAllocationOwner(value))],[0x3214,value=>fur.delete(value,1)]]) {
    const name=`field${offset.toString(16)}`,value=ptr(lnz[name]);
    if(!nil(value)){operation(value);lnz[name]=null;}
   }
   owned(lnz.field8cc,false);lnz.field8cc.field4=0;lnz.field8d8=0;
   const library=ptr(lnz.field8b8);
   if(!nil(library)) {
    if(world?.deleteRawMemoryLibrary===undefined)libraries.deleteLibrary(library,1);
    else call('deleteRawMemoryLibrary',library,1);
    lnz.field8b8=null;
   }
   const section=ptr(lnz.field8b0);
   if(!nil(section)){sections.destroySection(nativeLnzSectionView(section));free(section);lnz.field8b0=null;}
   const stream=ptr(lnz.field8b4);
   if(!nil(stream)) {
    const buffer=ptr(call('getNativeLnzOutputStreamBuffer',stream));
    if(!nil(buffer))call('freezeNativeLnzOutputStreamBuffer',buffer,0);
   }
   const current=ptr(lnz.field8b4);
   if(!nil(current)){call('deleteNativeLnzOutputStream',current,1);lnz.field8b4=null;}
   state=3;destroyPose(lnz);
   state=2;destroyRows(lnz);
   state=1;owned(lnz.field8cc,true);
   const reference=lnz.field8bc;reference.field0=NATIVE_LNZ_VTABLES.reference;
   state=5;copy.assignBallz(reference,null);
   state=0;links.destroy(reference,0);
   lnz.field0=NATIVE_LNZ_VTABLES.base;
  } catch(error) {
   if(native(error)) {
    if(state===5)links.destroy(lnz.field8bc,0);
    else {
     if(state>=4)destroyPose(lnz);
     if(state>=3)destroyRows(lnz);
     if(state>=2)owned(lnz.field8cc,true);
     if(state>=1)destroyReference(lnz.field8bc);
    }
    lnz.field0=NATIVE_LNZ_VTABLES.base;
   }
   throw error;
  }
 }
 function descriptorLibrary(descriptors) {
  const library=ptr(descriptors.fielddc8);
  if(nil(library))return;
  if(world?.deleteRawMemoryLibrary===undefined)libraries.deleteLibrary(library,1);
  else call('deleteRawMemoryLibrary',library,1);
  descriptors.fielddc8=null;
 }
 function descriptorVector(descriptors) {
  const vector=descriptors.fielddcc,n=count(vector.field4),storage=vector.field0;
  const heap=nativeRuntimeMemoryFor(storage),words=heap?heap.pointerWords(heap.owner(storage)):null;
  for(let i=0;i<n;i++) {
   const value=ptr(words?words[i*2+1]:storage?.[i]?.field4);
   if(!nil(value)) {
    free(value);
    if(words)words[i*2+1]=null;else storage[i].field4=null;
   }
  }
  release(vector);
 }
 function destroyAggregate(aggregate) {
  let state=0;
  const descriptors=ptr(aggregate.field5a760);
  try {
   if(!nil(descriptors)) {
    state=4;descriptorLibrary(descriptors);
    state=3;descriptorVector(descriptors);
    // The second library read/delete is intentional: callbacks can replace it.
    state=2;descriptorLibrary(descriptors);
    free(descriptors);aggregate.field5a760=null;
   }
   state=1;destroy(aggregate.field3c4e8);
   state=0;destroy(aggregate.field1e274);
   state=-1;destroy(aggregate);
  } catch(error) {
   if(native(error)) {
    if(state>=4)descriptorVector(descriptors);
    if(state>=3)descriptorLibrary(descriptors);
    if(state>=2)destroy(aggregate.field3c4e8);
    if(state>=1)destroy(aggregate.field1e274);
    if(state>=0)destroy(aggregate);
   }
   throw error;
  }
 }
 return {destroy,destroyAggregate};
}
