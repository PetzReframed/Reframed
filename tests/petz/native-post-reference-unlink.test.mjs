import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeReferenceHeadDestruction} from '../../web/petz/native-reference-head-destruction.js';

function fixture(name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const module=inventory.find(m=>m.container===`Toyz/${name} Scratching Post.toy`);
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);
 const post=actor.execution.field3c68,links=createNativeReferenceLink(world);
 function head(){const raw=world.allocateNativePetConstruction(12),v=createNativeHeapRecordViews(heap,raw);for(const i of [0,4,8])v.pointers.add(i);const h=v.record(0,12);h.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;h.field4=h;h.field8=h;return h;}
 return {heap,world,actor,post,links,head,api:createNativeReferenceHeadDestruction(world)};
}
for(const name of ['Wool','Burlap']){
 test(`${name} canonical 12-byte post head detaches when another owner is retired`,()=>{
  const f=fixture(name),owner=f.head(),table=f.post.field0,allocations=f.heap.diagnostics().heapAllocations;
  f.links.link(f.post,owner);f.api.destroy(owner);
  assert.equal(f.post.field0,table);assert.equal(f.post.field4,f.post);assert.equal(f.post.field8,f.post);
  assert.equal(owner.field4,owner);assert.equal(owner.field8,owner);
  assert.equal(f.heap.diagnostics().heapAllocations,allocations);assert.equal(f.heap.stackDiagnostics().frames,0);
  assert.equal(f.actor.execution.field0.module,table.module);
 });
 test(`${name} canonical head transfers rings through original base Detach`,()=>{
  const f=fixture(name),first=f.head(),second=f.head();f.links.link(f.post,first);f.links.link(f.post,second);
  assert.equal(first.field4,first);assert.equal(first.field8,first);assert.equal(second.field4,f.post);
  f.api.destroy(second);assert.equal(f.post.field4,f.post);
 });
}
test('copied module and RVA do not authenticate a post head',()=>{
 const f=fixture('Wool'),owner=f.head();f.post.field0=Object.freeze({...f.post.field0});f.links.link(f.post,owner);
 assert.throws(()=>f.api.destroy(owner),/unknown virtual unlink/);
});
