import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {setupCaseGeometry as setup} from './native-case-geometry-fixture.mjs';
test('public Case +28 returns fresh own field accessors over the same signed bounds',()=>{
 const f=setup(),a=f.api.invoke(f.actor,f.s.field0,0x28),b=f.api.invoke(f.actor,f.s.field0,0x28);
 assert.notEqual(a,b);
 for(const key of ['field0','field4','field8','fieldc']){
  const one=Object.getOwnPropertyDescriptor(a,key),two=Object.getOwnPropertyDescriptor(b,key);
  assert.equal(Object.getPrototypeOf(a),Object.prototype);
  assert.equal(one.enumerable,false);assert.equal(one.configurable,false);
  assert.notEqual(one.get,two.get);assert.notEqual(one.set,two.set);
 }
 a.field0=0xffffffff;assert.equal(b.field0,-1);assert.equal(f.dv.getInt32(0x140,true),-1);
});
test('clean Case validates all scratch and bounds views before calling the vector allocator',()=>{
 const f=setup(),reads=[],bytes=f.heap.bytes,allocate=f.world.allocateNativePetConstruction,owner=f.heap.owner(f.s);
 let scratch;
 f.s.flag3bcc=0;
 f.world.getNativeCaseGeometryStackBytes=n=>(scratch=new Uint8Array(n));
 f.heap.bytes=function(raw,...args){
  if(scratch)reads.push(raw===scratch?'scratch':raw===owner?'owner':'other');
  return bytes.call(this,raw,...args);
 };
 f.world.allocateNativePetConstruction=function(n){
  assert.deepEqual(reads.slice(-4),['scratch','scratch','scratch','owner']);
  return allocate.call(this,n);
 };
 f.api.update(f.actor,0);
});
test('Door virtual receives a fresh retained own-property rectangle for each dirty update',()=>{
 const f=setup(),door={execution:{field0:{address:123},field3c24:f.s.field3c24}},seen=[];
 f.s.field3dc4=door;
 f.world.invokeUnknownNativeCaseVirtual=(actor,table,slot,rect)=>{
  assert.equal(actor,door);
  if(slot===0x1ac)return;
  assert.equal(slot,0x2c);assert.equal(Object.getPrototypeOf(rect),Object.prototype);
  const descriptor=Object.getOwnPropertyDescriptor(rect,'field4');
  assert.equal(typeof descriptor.set,'function');assert.equal(descriptor.enumerable,false);
  seen.push(rect);
 };
 f.api.update(f.actor,1);f.api.update(f.actor,1);
 assert.equal(seen.length,2);assert.notEqual(seen[0],seen[1]);
 seen[0].field4=-4917;assert.notEqual(seen[1].field4,-4917);
});
test('Case geometry updates ten buttons, nine grid cells and shared auxiliary bounds without geometry stubs',()=>{const f=setup(),before=f.heap.diagnostics();f.api.update(f.actor,0);assert.equal(f.s.flag3bcc,0);assert.deepEqual([f.s.field3c74,f.s.field3c78,f.s.field3c7c,f.s.field3c80],[89,320,889,440]);assert.deepEqual([f.s.field3de8,f.s.field3dec,f.s.field3df0,f.s.field3df4],[100,200,300,320]);const d=new DataView(f.heap.bytes(f.s.field3e0c).buffer,f.heap.bytes(f.s.field3e0c).byteOffset);assert.deepEqual([0,4,8,12].map(o=>d.getInt32(8*16+o,true)),[200,260,250,290]);assert.deepEqual([0,4,8,12].map(o=>f.dv.getInt32(0x3bb0+o,true)),[160,200,240,225]);assert.equal(f.heap.diagnostics().heapAllocations,before.heapAllocations);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('clean closed Case still recomputes narrow bounds and leaves button bytes untouched',()=>{const f=setup();f.raw[0x3bcc]=0;f.s.field3c60=2;f.s.field3c74=987;f.api.update(f.actor,0);assert.equal(f.s.field3c74,987);assert.deepEqual([0,4,8,12].map(o=>f.dv.getInt32(0x3bb0+o,true)),[100,247,122,273]);});
test('Host toy filtering preserves null positions and native child callback failure frees temporary vector and scratch',()=>{const f=setup(),target={execution:{field0:{address:123},flag1c8:0}},host=f.s.field3430,slots=f.world.allocateNativePetConstruction(36);f.heap.bytes(slots).fill(0);f.heap.writePointer(slots,4,target);host.field110=slots;host.field114=9;host.flag8=1;host.flag109=1;f.world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>{assert.equal(slot,0x68);return 0;};f.world.invokeUnknownNativeGoalTargetTypes=(a,t,slot)=>{assert.equal(slot,0x20);return 1;};const error=Object.assign(Error('position'),{nativeCode:8}),before=f.heap.diagnostics().heapAllocations;f.world.invokeUnknownNativeCaseVirtual=(a,t,slot,z,rect,point)=>{assert.equal(a,target);assert.equal(slot,0x2cc);assert.equal(z,2);assert.deepEqual([rect.field0,rect.field4],[100,230]);assert.equal(point.field4,-6);throw error;};assert.throws(()=>f.api.update(f.actor,0),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('closed Case captures first height before second rectangle callback mutates it',()=>{const f=setup(),first={field0:0,field4:10,field8:100,fieldc:110};f.s.field3c60=2;let reads=0;f.world.invokeNativeCaseVirtual=(a,t,slot)=>{if(slot===0x238)return 0;assert.equal(slot,0x28);if(++reads===1)return first;first.fieldc=1000;return{field0:40,field4:60,field8:240,fieldc:260};};f.api.update(f.actor,0);assert.equal(reads,2);assert.deepEqual([0,4,8,12].map(o=>f.dv.getInt32(0x3bb0+o,true)),[40,97,62,223]);});

test('actual Door in the tenth Case Host slot is excluded by original toy predicate without a foreign callback',()=>{const f=setup(),door=createNativeAdoptionDoor(f.world).construct(f.world.allocateNativePetConstruction(0x3ca4)),host=f.s.field3430,slots=f.world.allocateNativePetConstruction(40);f.heap.bytes(slots).fill(0);f.heap.writePointer(slots,36,door);host.field110=slots;host.field114=10;host.flag8=1;host.flag109=1;const before=f.heap.diagnostics().heapAllocations;f.api.update(f.actor,0);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);});
