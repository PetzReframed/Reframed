import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE, NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from '../../web/petz/native-reference-link.js';
import { createNativeRelationshipManager } from '../../web/petz/native-relationship-manager.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePersonalityStartup, copyNativePersonalityDataValue } from '../../web/petz/native-personality-startup.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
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

test('Personality destruction detaches the live reference without clearing target or freeing receiver',()=>{
 const f=fixture();f.api.construct(f.raw,{fieldc:f.actor});
 f.api.destroy(f.raw);
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
 assert.equal(f.raw.field8.field4,f.raw.field8);assert.equal(f.raw.field8.field8,f.raw.field8);
 assert.equal(f.raw.field8.field0.address,0x5a76ac);
 assert.equal(f.raw.field8.fieldc,f.actor);assert.equal(f.raw.field14,f.actor);
 assert.equal(f.raw.field0,1234);f.heap.bytes(f.raw);
});

test('RelationshipManager destroys populated owned index vectors, scalars and reference head in native order',()=>{
 const f=fixture(),freed=[];Object.assign(f.world,f.heap.hostServices);
 f.world.freeNativePetConstruction=p=>{freed.push(p);f.heap.hostServices.freeNativePetConstruction(p);};
 const c=createNativeHeapRecordViews(f.heap,f.manager),manager=c.record(0,0x48);
 manager.field4=manager;manager.field8=manager;
 for(const offset of [12,24,36,48,60]) {
  manager[`field${offset.toString(16)}`]=f.alloc(0);
  manager[`field${(offset+4).toString(16)}`]=0;manager[`field${(offset+8).toString(16)}`]=0;
 }
 const api=createNativeRelationshipManager(f.world),reference={fieldc:{}};
 reference.field4=reference;reference.field8=reference;
 api.add(manager,reference,20000,7,{isPet:()=>false,identifier:()=>42});
 const identity=manager.fieldc,category=manager.field18;
 const expected=[manager.field3c,manager.field30,manager.field24,
   f.heap.readPointer(category,4),category,f.heap.readPointer(identity,4),identity];
 freed.length=0;
 api.destroy(manager);
 assert.deepEqual(freed,expected);
 assert.equal(manager.field4,manager);assert.equal(manager.field8,manager);
 assert.equal(manager.field0.address,0x5a76ac);
 assert.equal(manager.field10,1);assert.equal(manager.field1c,1);
 f.heap.bytes(manager);
});

test('RelationshipManager native row exception unwinds earlier members but retains active vector',()=>{
 for(const native of [false,true]) {
  const f=fixture(),freed=[];Object.assign(f.world,f.heap.hostServices);
  f.world.freeNativePetConstruction=p=>{freed.push(p);f.heap.hostServices.freeNativePetConstruction(p);};
  const c=createNativeHeapRecordViews(f.heap,f.manager),manager=c.record(0,0x48);
  manager.field4=manager;manager.field8=manager;
  for(const offset of [12,24,36,48,60]) {
   manager[`field${offset.toString(16)}`]=f.alloc(offset===24?20:0);
   manager[`field${(offset+4).toString(16)}`]=offset===24?1:0;
  }
  const identities=manager.fieldc,categories=manager.field18;
  const completed=[manager.field3c,manager.field30,manager.field24];
  const error=Object.assign(new Error('row'),native?{nativeCode:3}:{});
  f.world.destroyNativeRelationshipRow=()=>{throw error;};
  assert.throws(()=>createNativeRelationshipManager(f.world).destroy(manager),e=>e===error);
  assert.deepEqual(freed,native?[...completed,identities]:completed);
  assert.equal(manager.field18,categories);f.heap.bytes(categories);
  assert.equal(manager.field0.address,native?0x5a76ac:0x5bf454);
 }
});

function linkedManagerFixture() {
 const f=fixture(),freed=[];Object.assign(f.world,f.heap.hostServices);
 f.world.freeNativePetConstruction=p=>{freed.push(p);f.heap.hostServices.freeNativePetConstruction(p);};
 const c=createNativeHeapRecordViews(f.heap,f.manager),manager=c.record(0,0x48);
 manager.field4=manager;manager.field8=manager;
 for(const offset of [12,24,36,48,60]) {
  manager[`field${offset.toString(16)}`]=f.alloc(0);
  manager[`field${(offset+4).toString(16)}`]=0;
  manager[`field${(offset+8).toString(16)}`]=0;
 }
 const links=createNativeReferenceLink(f.world);
 function attach(table) {
  const reference={field0:table,fieldc:manager};
  reference.field4=reference;reference.field8=reference;
  links.link(reference,manager);
  return reference;
 }
 return {...f,manager,freed,links,attach,api:createNativeRelationshipManager(f.world)};
}

test('RelationshipManager clears an actual mixed reference ring and then frees its receiver',()=>{
 const f=linkedManagerFixture(),base=f.attach(NATIVE_REFERENCE_LINK_BASE_VTABLE),
  sprite=f.attach(NATIVE_SPRITE_REFERENCE_LINK_VTABLE);
 assert.equal(f.manager.field4,sprite);assert.equal(sprite.field4,base);
 assert.equal(base.field4,f.manager);assert.equal(f.manager.field8,base);
 const expected=[f.manager.field3c,f.manager.field30,f.manager.field24,f.manager.field18,f.manager.fieldc,f.manager];
 assert.equal(f.api.deleteManager(f.manager,1),f.manager);
 assert.deepEqual(f.freed,expected);
 for(const link of [sprite,base]) {
  assert.equal(link.field4,link);assert.equal(link.field8,link);
 }
 assert.equal(sprite.fieldc,null);
 assert.equal(base.fieldc,f.manager); // base virtual0 only detaches
 assert.throws(()=>f.heap.bytes(f.manager),/released|freed/);
});

test('head unlink failure uses real detach-before-release and only native exceptions detach the manager',()=>{
 for(const native of [false,true]) {
  const f=linkedManagerFixture(),survivor=f.attach(NATIVE_SPRITE_REFERENCE_LINK_VTABLE),
   customTable={address:0x123456},failing=f.attach(customTable);
  const expected=[f.manager.field3c,f.manager.field30,f.manager.field24,f.manager.field18,f.manager.fieldc];
  const error=Object.assign(new Error('release'),native?{nativeCode:7}:{}),calls=[];
  f.world.unlinkReferenceLink=(link,table)=>{
   assert.equal(link,failing);assert.equal(table,customTable);
   calls.push('unlink');f.links.unlink(link);
  };
  f.world.releaseReferenceLink=(link,table)=>{
   assert.equal(link,failing);assert.equal(table,customTable);
   assert.equal(link.field4,link);assert.equal(link.field8,link);
   assert.equal(f.manager.field4,survivor);
   calls.push('release');throw error;
  };
  assert.throws(()=>f.api.deleteManager(f.manager,1),e=>e===error);
  assert.deepEqual(calls,['unlink','release']);assert.deepEqual(f.freed,expected);
  assert.equal(failing.fieldc,f.manager);assert.equal(survivor.fieldc,f.manager);
  assert.equal(failing.field4,failing);assert.equal(failing.field8,failing);
  assert.equal(f.manager.field0.address,native?0x5a76ac:0x5a76d0);
  assert.equal(f.manager.field4,native?f.manager:survivor);
  assert.equal(f.manager.field8,native?f.manager:survivor);
  assert.equal(survivor.field4,native?survivor:f.manager);
  assert.equal(survivor.field8,native?survivor:f.manager);
  f.heap.bytes(f.manager); // failing scalar-delete never frees the receiver
 }
});

import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
test('530170 learns a constructed Mouse through its actual non-Pet identity and deduplicates later sightings',()=>{
 const f=fixture();Object.assign(f.world,f.heap.hostServices);const d=new DataView(f.manager.buffer);for(const offset of[12,24,36,48]){f.heap.writePointer(f.manager,offset,f.alloc(0));d.setInt32(offset+4,0,true);d.setInt32(offset+8,0,true);}f.api.construct(f.raw,{fieldc:f.actor});
 const mouse=createNativeMouseSpriteConstruction(f.world).construct(f.alloc(0x3dd4));mouse.execution.field3692=999;const resolve=f.world.resolveReferenceLinkHead;f.world.resolveReferenceLinkHead=(a,o)=>a===f.actor?resolve(a,o):(a.execution??a)['field'+o.toString(16)];f.world.getNativeNullSprite=()=>null;let frames=0;f.world.getPersonalityLearningScratch=()=>{frames++;return new Uint8Array(0x170).fill(0xa5);};
 f.api.learn(f.raw,{fieldc:mouse});assert.equal(d.getInt32(16,true),1);const rows=f.heap.readPointer(f.manager,12);assert.equal(new DataView(rows.buffer,rows.byteOffset).getInt16(32,true),300,'Mouse class identity, not instance word');assert.equal(f.api.knows(f.raw,{fieldc:mouse}),true);const before=f.heap.diagnostics();f.api.learn(f.raw,{fieldc:mouse});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(frames,1);assert.equal(mouse.execution.field3dd0.field4,mouse.execution.field3dd0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('known-target guard rejects unknown virtual tables without inventing a class ID',()=>{const f=fixture();f.api.construct(f.raw,{fieldc:f.actor});const rows=f.alloc(36);f.heap.writePointer(f.manager,12,rows);new DataView(f.manager.buffer).setInt32(16,1,true);assert.throws(()=>f.api.knows(f.raw,{fieldc:{execution:{field0:{address:123}}}}),/invokeUnknownNativeGoalTargetTypes/);});
