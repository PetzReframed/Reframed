import { createNativeRelationshipManager } from '../web/native-relationship-manager.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePersonalityStartup, copyNativePersonalityDataValue } from '../web/native-personality-startup.js';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../web/native-actor-storage.js';
function fixture() {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const alloc=heap.hostServices.allocateNativePetConstruction;
 const raw=alloc(24), attitudes=alloc(12), values=alloc(11*32), manager=alloc(0x48);
 const source=createNativeHeapRecordViews(heap,values).record(10*32,32,{unsigned:[0x1c]});
 Object.assign(source,{field4:61,field8:7,fieldc:100,flag10:1,flag11:0,flag12:0,field14:39,field18:8,field1c:123456});
 heap.writePointer(attitudes,4,values);
 new DataView(manager.buffer).setInt32(0x10,0,true);
 const actor={field130:{field4:8},execution:{field0:{address:0x5b88c0},field3692:42,field4b64:{field5bb84:attitudes,field5bb7c:manager},field39b4:new Uint8Array(16)}};
 const head={};head.field4=head;head.field8=head;
 const world={nextUnixTime(arg){assert.equal(arg,null);return 1234;},resolveReferenceLinkHead(target,offset){assert.equal(target,actor);assert.equal(offset,0x138);return head;}};
 return {heap,alloc,raw,source,actor,head,world,manager,api:createNativePersonalityStartup(world)};
}
test('constructor preserves allocation identity and links raw reference; copied modifier cannot decay source',()=>{
 const f=fixture(); const result=f.api.construct(f.raw,{fieldc:f.actor});
 assert.equal(result,f.raw); assert.equal(f.raw.field0,1234);assert.equal(f.raw.field4,71);
 assert.equal(f.raw.field14,f.actor);assert.equal(f.heap.readPointer(f.raw,20),f.actor);
 assert.equal(f.head.field4,f.raw.field8);assert.equal(f.raw.field8.field8,f.head);
 assert.equal(f.source.field14,39);assert.equal(f.source.field1c,123456);assert.equal(f.source.flag12,0);
 assert.equal(f.api.knows(f.raw,{fieldc:f.actor}),false);
});
test('copy constructor resets period/modifier, copies unsigned stamp, and skips masked field8',()=>{
 const f=fixture(), local={field8:91}; f.source.flag12=1;f.source.field1c=0xffffffff;
 copyNativePersonalityDataValue(local,f.source);
 assert.equal(local.field8,91);assert.equal(local.field14,0);assert.equal(local.field18,60);assert.equal(local.field1c,0xffffffff);
 assert.equal(local.field0,0x5b68a0);
});
test('native constructor exceptions unwind reference; host exceptions retain published failure prefix',()=>{
 for(const native of [true,false]) {
  const f=fixture(); const error=Object.assign(new Error('source unavailable'),native?{nativeCode:7}:{});
  Object.defineProperty(f.actor.execution,'field4b64',{get(){throw error;}});
  assert.throws(()=>f.api.construct(f.raw,{fieldc:f.actor}),e=>e===error);
  assert.equal(f.raw.field0,1234);assert.equal(f.raw.field4,0xa5a5a5a5|0);
  assert.equal(f.head.field4,native?f.head:f.raw.field8);
  assert.equal(f.raw.field14,f.actor);
 }
});
test('clock failure occurs before reference construction and makes no implicit clock fallback',()=>{
 const f=fixture();delete f.world.nextUnixTime;
 assert.throws(()=>f.api.construct(f.raw,{fieldc:f.actor}),/nextUnixTime/);
 assert.deepEqual([...f.raw],Array(24).fill(0xa5));
});
test('knows traverses actual36-byte rows and calls UUID comparison with live actor GUID',()=>{
 const f=fixture();f.api.construct(f.raw,{fieldc:f.actor});
 const rows=f.alloc(72); f.heap.writePointer(f.manager,12,rows); new DataView(f.manager.buffer).setInt32(16,2,true);
 rows.fill(7,16,32);rows.fill(9,52,68); let calls=0;
 f.world.uuidEqual=(a,b,status)=>{assert.equal(a,f.actor.execution.field39b4);assert.equal(typeof status,'object');calls++;return b[0]===9?1:0;};
 assert.equal(f.api.knows(f.raw,{fieldc:f.actor}),true);assert.equal(calls,2);
 assert.equal(f.api.knows(f.raw,{fieldc:null}),false);
});
test('nonpet comparison captures row WORD before virtual188 and reloads count after callback',()=>{
 const f=fixture();f.api.construct(f.raw,{fieldc:f.actor});
 const rows=f.alloc(36);f.heap.writePointer(f.manager,12,rows);const d=new DataView(rows.buffer);d.setInt16(32,42,true);
 new DataView(f.manager.buffer).setInt32(16,1,true);
 f.world.isPersonalityRelationshipPet=()=>false;
 f.world.getPersonalityRelationshipId=()=>{d.setInt16(32,43,true);return 42;};
 assert.equal(f.api.knows(f.raw,{fieldc:f.actor}),true);
});
test('learning constructs a real GoalToken and owned relationship/index/value/time vectors, then knows skips it',()=>{
 const f=fixture();Object.assign(f.world,f.heap.hostServices);
 const d=new DataView(f.manager.buffer);
 for(const offset of [12,24,36,48]) {
  f.heap.writePointer(f.manager,offset,f.alloc(0));d.setInt32(offset+4,0,true);d.setInt32(offset+8,0,true);
 }
 f.api.construct(f.raw,{fieldc:f.actor});
 let scratches=0;
 f.world.getNativeNullSprite=()=>({});
 f.world.getPersonalityLearningScratch=()=>{scratches++;return new Uint8Array(0x170).fill(0xa5);};
 f.world.uuidEqual=(a,b)=>a.every((v,i)=>v===b[i])?1:0;
 f.api.learn(f.raw,{fieldc:f.actor});
 assert.equal(d.getInt32(16,true),1);assert.equal(d.getInt32(28,true),1);
 assert.equal(d.getInt32(40,true),1);assert.equal(d.getInt32(52,true),1);
 const rows=f.heap.readPointer(f.manager,12),rd=new DataView(rows.buffer);
 assert.equal(rows.length,36);assert.equal(rd.getInt16(32,true),42);
 assert.equal(rd.getInt32(8,true),1);assert.equal(rd.getInt32(12,true),1);
 const indices=f.heap.readPointer(rows,4);assert.equal(new DataView(indices.buffer).getInt32(0,true),0);
 const categories=f.heap.readPointer(f.manager,24);assert.equal(new DataView(categories.buffer).getInt16(16,true),20000);
 assert.equal(new DataView(f.heap.readPointer(f.manager,36).buffer).getInt32(0,true),0);
 assert.equal(new DataView(f.heap.readPointer(f.manager,48).buffer).getInt32(0,true),1234);
 assert.equal(f.api.knows(f.raw,{fieldc:f.actor}),true);
 assert.equal(f.head.field4,f.raw.field8);assert.equal(f.head.field8,f.raw.field8);
 f.api.learn(f.raw,{fieldc:f.actor});assert.equal(scratches,1);
});
test('native failure during by-value GoalToken reference construction unwinds references and borrowed storage',()=>{
 for(const failAt of [2,3,4,5,6,7,8,9]) {
  const f=fixture();Object.assign(f.world,f.heap.hostServices);
  f.api.construct(f.raw,{fieldc:f.actor});
  f.world.getNativeNullSprite=()=>({});
  let scratch;
  f.world.getPersonalityLearningScratch=()=>scratch=new Uint8Array(0x170).fill(0xa5);
  let calls=1;const original=f.world.resolveReferenceLinkHead;
  f.world.resolveReferenceLinkHead=(...args)=>{if(++calls===failAt)throw Object.assign(new Error('native link failure'),{nativeCode:9});return original(...args);};
  assert.throws(()=>f.api.learn(f.raw,{fieldc:f.actor}),/native link failure/);
  assert.equal(f.head.field4,f.raw.field8);assert.equal(f.head.field8,f.raw.field8);
  assert.throws(()=>f.heap.bytes(scratch),/released|freed/);
 }
});
test('relationship row growth deep-copies owned indices and common entries clamp and timestamp in place',()=>{
 const f=fixture();Object.assign(f.world,f.heap.hostServices);
 const d=new DataView(f.manager.buffer);
 for(const offset of [12,24,36,48]) {
  f.heap.writePointer(f.manager,offset,f.alloc(0));d.setInt32(offset+4,0,true);d.setInt32(offset+8,0,true);
 }
 const api=createNativeRelationshipManager(f.world),dispatch={isPet:()=>true,identifier:t=>t.id,guid:t=>t.guid,equal:(a,b)=>a.every((v,i)=>v===b[i])};
 const target={id:42,guid:new Uint8Array(16).fill(1)},other={id:43,guid:new Uint8Array(16).fill(2)};
 function add(t,category,value) {
  const reference={fieldc:t};reference.field4=reference;reference.field8=reference;
  api.add(f.manager,reference,category,value,dispatch);
 }
 add(target,20000,80);
 const old=f.heap.readPointer(f.manager,12),oldIndex=f.heap.readPointer(old,4);
 add(other,20000,-200);
 assert.throws(()=>f.heap.bytes(old),/released|freed/);assert.throws(()=>f.heap.bytes(oldIndex),/released|freed/);
 const rows=f.heap.readPointer(f.manager,12);assert.equal(rows.length,72);
 assert.notEqual(f.heap.readPointer(rows,4),oldIndex);
 add(target,20000,80);
 const values=f.heap.readPointer(f.manager,36);assert.equal(new DataView(values.buffer).getInt32(0,true),100);
 assert.equal(new DataView(values.buffer).getInt32(4,true),-100);
 assert.equal(d.getInt32(40,true),2);
 add(target,20001,30);
 assert.equal(d.getInt32(28,true),2);assert.equal(d.getInt32(40,true),3);
 const firstIndices=f.heap.readPointer(f.heap.readPointer(f.manager,12),4);
 assert.deepEqual([...new Int32Array(firstIndices.buffer,firstIndices.byteOffset,2)],[0,2]);
});
test('relationship allocation failure preserves published capacity and unwinds only native references',()=>{
 const f=fixture();Object.assign(f.world,f.heap.hostServices);
 const d=new DataView(f.manager.buffer);
 for(const offset of [12,24,36,48]) {
  f.heap.writePointer(f.manager,offset,f.alloc(0));d.setInt32(offset+4,0,true);d.setInt32(offset+8,0,true);
 }
 const old=f.heap.readPointer(f.manager,12),api=createNativeRelationshipManager(f.world);
 const target={};const head={};const reference={fieldc:target,field4:head,field8:head};head.field4=reference;head.field8=reference;
 const allocate=f.world.allocateNativePetConstruction;let temp;
 f.world.allocateNativePetConstruction=n=>{if(n===36)throw Object.assign(new Error('native allocation'),{nativeCode:3});return temp=allocate(n);};
 assert.throws(()=>api.add(f.manager,reference,20000,0,{isPet:()=>false,identifier:()=>3}),/native allocation/);
 assert.equal(d.getInt32(20,true),1);assert.equal(d.getInt32(16,true),0);assert.equal(f.heap.readPointer(f.manager,12),old);
 assert.throws(()=>f.heap.bytes(temp),/released|freed/);
 assert.equal(head.field4,head);assert.equal(head.field8,head);
});
