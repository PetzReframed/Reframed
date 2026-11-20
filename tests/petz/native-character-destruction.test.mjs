import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoConstruction} from '../../web/petz/native-alpo-construction.js';
import {NATIVE_PET_VBTABLE,NATIVE_PET_UPDATE_VBTABLE,NATIVE_PET_CONSTRUCTION_VTABLES as T} from '../../web/petz/native-pet-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeCharacterDestruction} from '../../web/petz/native-character-destruction.js';
import {createNativeReferenceHeadDestruction} from '../../web/petz/native-reference-head-destruction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,
  global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1})};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 // The enclosing Pet constructor owns these virtual-base slots before Alpo(0).
 s.field130=NATIVE_PET_VBTABLE;s.field3434=NATIVE_PET_UPDATE_VBTABLE;
 const head=s.field4bd8;head.field4=head;head.field8=head;head.field0=T.linkHead;
 createNativeAlpoConstruction(actor,world).construct(0);
 const ref=s.field3cd0;ref.field0=T.reference3cd0;ref.field4=ref;ref.field8=ref;ref.fieldc=null;
 return{heap,world,actor,s,api:createNativeCharacterDestruction(world)};
}

test('Character reference is detached before base destruction, preserving referenced owner and payload',()=>{
 const f=fixture(),ref=f.s.field3cd0,head={};head.field4=head;head.field8=head;ref.fieldc=head;
 createNativeReferenceLink(f.world).link(ref,head);
 let calls=0;
 f.world.destroyNativeCharacterAlpo=actor=>{
  calls++;assert.equal(actor,f.actor);
  assert.deepEqual([f.s.field0,f.s.field3430.field0,f.s.field364c.field0,f.s.field4bd8.field0],
   [T.intermediateRoot,T.intermediateUpdate,T.intermediate364c,T.intermediateHead]);
  assert.equal(ref.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(ref.fieldc,head);
  assert.equal(ref.field4,ref);assert.equal(ref.field8,ref);assert.equal(head.field4,head);assert.equal(head.field8,head);
 };
 f.api.destroy(f.actor);assert.equal(calls,1);assert.equal(f.heap.bytes(f.actor).length,0x4be4);
});

test('default Character tail call releases actual constructed Alpo owners without deleting enclosing pet storage',()=>{
 const f=fixture();assert.ok(f.heap.diagnostics().heapAllocations>1);
 const storage=f.world.allocateNativePetConstruction(16),views=createNativeHeapRecordViews(f.heap,storage);
 for(const offset of [0,4,8,12])views.pointers.add(offset);
 const external=views.record(0,16);external.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
 external.field4=external;external.field8=external;external.fieldc=f.actor;
 createNativeReferenceLink(f.world).link(external,f.s.field4bd8);
 f.api.destroy(f.actor);
 assert.equal(f.s.field0.address,0x5aa31c);assert.equal(f.s.field3cd0.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);
 assert.equal(f.s.field3ba0,null);assert.equal(f.s.field3c18,null);
 assert.equal(f.heap.diagnostics().heapAllocations,2);assert.equal(external.fieldc,f.actor,'virtual-head stage belongs to enclosing owner');
 createNativeReferenceHeadDestruction(f.world).destroy(f.s.field4bd8);
 assert.equal(external.fieldc,null);assert.equal(external.field4,external);assert.equal(external.field8,external);
 f.world.freeNativePetConstruction(f.actor);assert.equal(f.heap.bytes(external).length,16);
 f.world.freeNativePetConstruction(external);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('base failure retains completed unlink and enclosing storage with no fabricated Character unwind',()=>{
 for(const native of [false,true]){
  const f=fixture(),failure=Object.assign(Error('base failure'),native?{nativeCode:9}:{});
  f.world.destroyNativeCharacterAlpo=()=>{throw failure;};const before=f.heap.diagnostics().heapAllocations;
  assert.throws(()=>f.api.destroy(f.actor),error=>error===failure);
  assert.equal(f.s.field3cd0.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);
  assert.equal(f.s.field0,T.intermediateRoot);assert.equal(f.heap.diagnostics().heapAllocations,before);
 }
});
