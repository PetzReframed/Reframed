import { createNativeHeapRecordViews, nativeActorRetainedView } from '../../web/petz/native-actor-storage.js';
import { NATIVE_REFERENCE_LINK_VTABLE } from '../../web/petz/native-reference-link.js';
import { constructNativePetzInfo } from '../../web/petz/native-petz-info-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeLnzStorage } from '../../web/petz/native-lnz-storage.js';
import { createNativeLnzConstruction, NATIVE_LNZ_VTABLES } from '../../web/petz/native-lnz-construction.js';
import { createNativeLnzDestruction } from '../../web/petz/native-lnz-destruction.js';
import { createNativeReferenceLink } from '../../web/petz/native-reference-link.js';
function fixture() {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),freed=[];
 const world={...heap.hostServices,freeNativePetConstruction:p=>{freed.push(heap.owner(p));heap.hostServices.freeNativePetConstruction(p);}};
 const raw=world.allocateNativePetConstruction(0x1e274),lnz=createNativeLnzStorage(heap,raw);
 createNativeLnzConstruction(world).construct(lnz,null);
 return {heap,world,raw,lnz,freed,api:createNativeLnzDestruction(world)};
}
test('complete constructed LnZ destruction releases real section, retained and512 row allocations in native order',()=>{
 const f=fixture(),section=f.lnz.field8b0,retained=f.heap.resolvePointer(f.lnz.field30dc.fielde4);
 const rows=f.lnz.field8dc.map(row=>row.field8.field0),owned=f.lnz.field8cc.field0;
 const sectionOwners=[section.field198.field0,section.field17c.field0,section.field170.field0,section];
 const retainedBacking=f.heap.readPointer(retained,0);
 const expected=[...sectionOwners,retainedBacking,retained,...rows.reverse(),owned].map(p=>f.heap.owner(p));
 f.api.destroy(f.lnz);
 assert.deepEqual(f.freed,expected);
 assert.equal(f.lnz.field0,NATIVE_LNZ_VTABLES.base);assert.equal(f.lnz.field30dc.fielde4,0);
 assert.equal(f.heap.diagnostics().heapAllocations,1);f.heap.bytes(f.raw);
 assert.ok(f.lnz.field8dc.every(row=>row.field8.field0===null));
});
test('stream cleanup freezes original buffer but reloads replaced stream before deletion',()=>{
 const f=fixture(),first={},second={},buffer={},calls=[];f.lnz.field8b4=first;
 Object.assign(f.world,{
  getNativeLnzOutputStreamBuffer(value){assert.equal(value,first);calls.push('buffer');return buffer;},
  freezeNativeLnzOutputStreamBuffer(value,flag){assert.equal(value,buffer);assert.equal(flag,0);calls.push('freeze');f.lnz.field8b4=second;},
  deleteNativeLnzOutputStream(value,flag){assert.equal(value,second);assert.equal(flag,1);calls.push('delete');}
 });
 f.api.destroy(f.lnz);assert.deepEqual(calls,['buffer','freeze','delete']);assert.equal(f.lnz.field8b4,null);
});
test('non-null counted Ballz release detaches actual reference before last-resource deletion',()=>{
 const f=fixture(),head={};head.field4=head;head.field8=head;
 const resource={field168:head,field174:1};f.lnz.field8bc.fieldc=resource;
 createNativeReferenceLink(f.world).link(f.lnz.field8bc,head);
 let calls=0;f.world.destroyNativeLnzReferenceResource=(value,flag)=>{
  calls++;assert.equal(value,resource);assert.equal(flag,1);
  assert.equal(value.field174,0);assert.equal(head.field4,head);assert.equal(f.lnz.field8bc.fieldc,null);
 };
 f.api.destroy(f.lnz);assert.equal(calls,1);assert.equal(f.heap.diagnostics().heapAllocations,1);
});
test('missing stream boundary preserves prefix; native stream failure unwinds embedded members only',()=>{
 for(const native of [false,true]) {
  const f=fixture(),stream={};f.lnz.field8b4=stream;
  const error=Object.assign(new Error('stream'),native?{nativeCode:7}:{});
  f.world.getNativeLnzOutputStreamBuffer=()=>{throw error;};
  assert.throws(()=>f.api.destroy(f.lnz),e=>e===error);
  assert.equal(f.lnz.field8b0,null);assert.equal(f.lnz.field8b4,stream);
  assert.equal(f.lnz.field0,native?NATIVE_LNZ_VTABLES.base:NATIVE_LNZ_VTABLES.root);
  assert.equal(f.lnz.field30dc.fielde4===0,native);
  assert.equal(f.lnz.field8dc.every(row=>row.field8.field0===null),native);
  if(native)assert.equal(f.heap.diagnostics().heapAllocations,1);
 }
});

test('native reverse-row failure destroys only earlier rows before outer member unwind',()=>{
 for(const native of [false,true]) {
  const f=fixture(),blocked=f.lnz.field8dc[300].field8.field0;
  const error=Object.assign(new Error('row free'),native?{nativeCode:3}:{}),free=f.world.freeNativePetConstruction;
  f.world.freeNativePetConstruction=p=>{if(p===blocked)throw error;free(p);};
  assert.throws(()=>f.api.destroy(f.lnz),e=>e===error);
  assert.equal(f.lnz.field8dc[300].field8.field0,blocked);f.heap.bytes(blocked);
  assert.ok(f.lnz.field8dc.slice(301).every(row=>row.field8.field0===null));
  assert.equal(f.lnz.field8dc.slice(0,300).every(row=>row.field8.field0===null),native);
  assert.equal(f.lnz.field8cc.field0===null,native);
  assert.equal(f.lnz.field0,native?NATIVE_LNZ_VTABLES.base:NATIVE_LNZ_VTABLES.root);
  if(native)assert.equal(f.heap.diagnostics().heapAllocations,2); // root and failing allocation
 }
});
test('native last Ballz deletion failure completes base reference and LnZ tables without freeing root',()=>{
 const f=fixture(),head={};head.field4=head;head.field8=head;
 const resource={field168:head,field174:1};f.lnz.field8bc.fieldc=resource;
 createNativeReferenceLink(f.world).link(f.lnz.field8bc,head);
 const error=Object.assign(new Error('Ballz delete'),{nativeCode:7});
 f.world.destroyNativeLnzReferenceResource=()=>{throw error;};
 assert.throws(()=>f.api.destroy(f.lnz),e=>e===error);
 assert.equal(f.lnz.field8bc.fieldc,null);assert.equal(resource.field174,0);
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.equal(f.lnz.field8bc.field0.address,0x5a76ac);assert.equal(f.lnz.field0,NATIVE_LNZ_VTABLES.base);
 assert.equal(f.heap.diagnostics().heapAllocations,1);
});

function aggregateFixture() {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),freed=[];
 const world={...heap.hostServices,freeNativePetConstruction:p=>{freed.push(heap.owner(p));heap.hostServices.freeNativePetConstruction(p);}};
 const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);
 return {heap,world,info,aggregate:info.field1414,freed,api:createNativeLnzDestruction(world)};
}
test('real PetzInfo aggregate releases descriptor rows then third, second, first LnZ with root ownership intact',()=>{
 const f=aggregateFixture(),aggregate=f.aggregate,descriptor=aggregate.field5a760,vector=descriptor.fielddcc;
 const row0=f.world.allocateNativePetConstruction(3),row1=f.world.allocateNativePetConstruction(7);
 const words=f.heap.pointerWords(vector.field0);words[1]=row0;words[3]=row1;vector.field4=2;
 const owners=[aggregate.field3c4e8,aggregate.field1e274,aggregate].map(lnz=>lnz.field8cc.field0);
 const outer=vector.field0;
 f.api.destroyAggregate(aggregate);
 assert.deepEqual(f.freed.slice(0,4),[row0,row1,outer,descriptor]);
 assert.ok(f.freed.indexOf(owners[0])<f.freed.indexOf(owners[1]));
 assert.ok(f.freed.indexOf(owners[1])<f.freed.indexOf(owners[2]));
 assert.equal(aggregate.field5a760,null);
 for(const lnz of [aggregate,aggregate.field1e274,aggregate.field3c4e8])assert.equal(lnz.field0,NATIVE_LNZ_VTABLES.base);
 assert.equal(f.heap.diagnostics().heapAllocations,6); // PetzInfo root, traits and four outer vectors
 f.heap.bytes(f.info);
});
test('aggregate reloads descriptor library after row frees and before deleting descriptor storage',()=>{
 const f=aggregateFixture(),descriptor=f.aggregate.field5a760,vector=descriptor.fielddcc;
 const row=f.world.allocateNativePetConstruction(4),first={},replacement={},calls=[];
 descriptor.fielddc8=first;f.heap.pointerWords(vector.field0)[1]=row;vector.field4=1;
 f.world.deleteRawMemoryLibrary=(library,flags)=>{assert.equal(flags,1);calls.push(library);};
 const free=f.world.freeNativePetConstruction;
 f.world.freeNativePetConstruction=p=>{free(p);if(p===row)descriptor.fielddc8=replacement;};
 f.api.destroyAggregate(f.aggregate);assert.deepEqual(calls,[first,replacement]);
 assert.equal(f.heap.diagnostics().heapAllocations,6);
});
test('aggregate native failure in third LnZ still destroys second and first while host failure preserves them',()=>{
 for(const native of [false,true]) {
  const f=aggregateFixture(),third=f.aggregate.field3c4e8,stream={};third.field8b4=stream;
  const error=Object.assign(new Error('third stream'),native?{nativeCode:9}:{});
  f.world.getNativeLnzOutputStreamBuffer=()=>{throw error;};
  assert.throws(()=>f.api.destroyAggregate(f.aggregate),e=>e===error);
  assert.equal(f.aggregate.field5a760,null);assert.equal(third.field8b4,stream);
  for(const lnz of [third,f.aggregate.field1e274,f.aggregate])assert.equal(lnz.field0,native?NATIVE_LNZ_VTABLES.base:NATIVE_LNZ_VTABLES.root);
  if(native)assert.equal(f.heap.diagnostics().heapAllocations,6);
 }
});

test('LnZ BallState destruction releases populated shared retained references through real link destructors',()=>{
 const f=fixture(),raw=f.heap.resolvePointer(f.lnz.field30dc.fielde4),retained=nativeActorRetainedView(raw);
 f.world.freeNativePetConstruction(retained.field0);f.freed.length=0;
 const backing=f.world.allocateNativePetConstruction(32),c=createNativeHeapRecordViews(f.heap,backing);
 const head={};head.field4=head;head.field8=head;const target={};
 const links=createNativeReferenceLink(f.world),refs=[];
 for(let i=0;i<2;i++) {
  for(let k=0;k<16;k+=4)c.pointers.add(i*16+k);
  const ref=c.record(i*16,16);ref.field0=NATIVE_REFERENCE_LINK_VTABLE;
  ref.field4=ref;ref.field8=ref;ref.fieldc=target;links.link(ref,head);refs.push(ref);
 }
 const retainedOwner=f.heap.owner(raw);
 retained.field0=backing;retained.field4=2;retained.field8=2;
 f.api.destroy(f.lnz);
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.ok(f.freed.indexOf(backing)<f.freed.indexOf(retainedOwner));
 assert.equal(f.heap.diagnostics().heapAllocations,1);
});
