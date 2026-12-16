import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage, createNativeFixedLink, createNativeHeapRecordViews, nativeActorStorageExecution, nativeHeapRecordHasDirectFields, nativeActorDwords, nativePlainHeapRecord } from "../../web/petz/native-actor-storage.js";
import { createNativeAlpoConstruction } from "../../web/petz/native-alpo-construction.js";
import { createNativeScriptSpriteConstruction } from "../../web/petz/native-script-sprite-construction.js";
import { createNativeSpriteConstruction } from "../../web/petz/native-sprite-construction.js";
import { createNativeFudgerControls } from "../../web/petz/native-fudger-controls.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";

test("Actor and physics links keep live pointers, heap overrides and storage lifetimes", () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const raw = heap.hostServices.allocateNativePetConstruction(0x4be4);
  const s = createNativeActorStorage(heap, raw, "pet").execution;
  const stack = heap.registerStackStorage(new Uint8Array(0x1f4));
  const views = createNativeHeapRecordViews(heap, stack);
  const peer = createNativeFixedLink(views, 0x174);
  assert.equal(createNativeFixedLink(views, 0x174), peer);
  const { readPointer, writePointer } = heap, first = {}, second = {};
  for (const [storage, offset, ref] of [
    [raw, 0x3074, s.field3074], [raw, 0x3b7c, s.field3b7c],
    [raw, 0x48c0, s.field48c0], [raw, 0x3eac, s.field3ea4.field8],
    [raw, 0x3ebc, s.field3ea4.field18], [stack, 0x174, peer],
  ]) {
    for (const [key, at] of [["field0", 0], ["field4", 4], ["field8", 8], ["fieldc", 12]]) {
      ref[key] = first;
      assert.equal(readPointer(storage, offset + at), first);
      new DataView(storage.buffer, storage.byteOffset).setUint32(offset + at, heap.token(second), true);
      assert.equal(ref[key], second);
      ref[key] = null;
      assert.equal(ref[key], null);
    }
    const calls = [];
    heap.writePointer = (bytes, at, value) => calls.push([bytes === storage, at, value]);
    heap.readPointer = (bytes, at) => { calls.push([bytes === storage, at]); return second; };
    ref.field4 = first;
    assert.equal(ref.field8, second);
    assert.deepEqual(calls, [[true, offset + 4, first], [true, offset + 8]]);
    Object.assign(heap, { readPointer, writePointer });
    assert.throws(() => ref.field10, /allocated field10 backing/);
  }
  const rect = views.record(8, 16);
  rect.field4 = -7;
  assert.equal(rect.field4, -7);
  s.field364c.fieldc = -2;
  assert.equal(s.field364c.fieldc, -2);
  const saved = s.field3b7c;
  heap.releaseStackStorage(stack);
  heap.hostServices.freeNativePetConstruction(raw);
  for (const ref of [peer, saved]) {
    assert.throws(() => ref.field4, /freed/);
    assert.throws(() => { ref.field8 = first; }, /freed/);
  }
});

test('four Ballz draw stacks project plain native fields without classifying fresh empty type lists',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const owners=Array.from({length:4},()=>memory.hostServices.allocateNativePetConstruction(0x294));
 const arrays=new Set(),check=Array.isArray;
 for(const [i,owner] of owners.entries()){
  const views=createNativeHeapRecordViews(memory,owner);
  const pen=views.record(0x40,0x40,{bytes:[0x18]});
  pen.flag18=0x81;
  try{
   Array.isArray=function(value){const array=check(value);if(array&&value.length===0)arrays.add(value);return array;};
   for(const [offset,size] of [[0x60,16],[0x2c,8],[0x1c,8],[0x84,16]]){
    const rect=views.record(offset,size);rect.field0=-(i+offset);
    assert.equal(new DataView(owner.buffer,owner.byteOffset).getInt32(offset,true),-(i+offset));
   }
  }finally{Array.isArray=check;}
  assert.equal(owner[0x58],0x81);
 }
 assert.equal(arrays.size,0);
});

test('all 59 Fudger records share native widths and retain each actor allocation lifetime', () => {
  const first = fixture("alpo", 0x3c6c), second = fixture("alpo", 0x3c6c);
  for (const [i, f] of [first, second].entries()) {
    for (let channel = 0; channel < 59; channel++) {
      const offset = 0x1e0 + channel * 0xb8;
      const record = f.actor.fudgers[`0x${offset.toString(16)}`];
      record.field4 = 0x146 + i;
      record.field8 = -1 - channel;
      record.fieldb4 = 0xffffffff - channel;
      assert.equal(f.data.getUint32(offset + 4, true), 0xa5a5a546 + i);
      assert.equal(record.field8, -1 - channel);
      assert.equal(record.fieldb4, 0xffffffff - channel);
    }
  }
  first.world.freeNativePetConstruction(first.raw);
  assert.throws(() => first.actor.fudgers["0x1e0"].fieldb4, /freed/);
  assert.equal(second.actor.fudgers["0x1e0"].field4, 0x47);
});

test('record projection preserves first and overflow identities during native binding',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const raw=memory.hostServices.allocateNativePetConstruction(32),bind=memory.bindView;
 let views;
 const seen=[];
 memory.bindView=(record,allocation)=>{
  const offset=record.backing.byteOffset-raw.byteOffset;
  assert.equal(views.record(offset,4),record);
  seen.push(offset);
  if(offset===0)views.record(8,4);
  return bind(record,allocation);
 };
 views=createNativeHeapRecordViews(memory,raw);
 const first=views.record(0,8),second=views.record(8,4),third=views.record(16,4);
 assert.equal(views.record(-0,4),first);
 assert.equal(views.record(8,8),second);assert.equal(views.record(16,4),third);
 assert.throws(()=>views.record(0,33),/allocated receiver backing/);
 assert.deepEqual(seen,[0,8,16]);
});

test('failed record binding retains its projected bytes and respects native lifetime',()=>{
 for(const offset of [0,8]){
  const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const raw=memory.hostServices.allocateNativePetConstruction(32);
  const views=createNativeHeapRecordViews(memory,raw);
  if(offset)views.record(0,4);
  let failed;
  memory.bindView=record=>{failed=record;throw Error('bind failure');};
  assert.throws(()=>views.record(offset,4),/bind failure/);
  assert.equal(views.record(offset,4),failed);
  failed.field0=0x12345678;
  assert.deepEqual([...raw.subarray(offset,offset+4)],[0x78,0x56,0x34,0x12]);
  memory.hostServices.freeNativePetConstruction(raw);
  assert.throws(()=>failed.field0,/freed/);
 }
});

function fixture(kind, size) {
  const allocations = [];
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    const raw = new Uint8Array(size).fill(0xa5); allocations.push(raw); return raw;
  } });
  const world = memory.hostServices, raw = world.allocateNativePetConstruction(size);
  const actor = createNativeActorStorage(memory, raw, kind);
  return { memory, world, raw, actor, allocations, data: new DataView(raw.buffer) };
}

test("actual Sprite, ScriptSprite and Alpo constructors use one size-agnostic byte allocator", () => {
  for (const [kind, size, factory, table] of [["sprite", 0x1d8, createNativeSpriteConstruction, 0x5ab3bc],
    ["script", 0x343c, createNativeScriptSpriteConstruction, 0x5aa794],
    ["alpo", 0x3c6c, createNativeAlpoConstruction, 0x5b5510]]) {
    const f = fixture(kind, size);
    assert.equal(factory(f.actor, f.world).construct(1), f.actor);
    assert.equal(f.actor.execution.field0.address, table);
    assert.equal(f.data.getUint32(0, true), table);
    assert.equal(f.memory.owner(f.actor), f.raw);
    assert.ok(f.allocations.every(raw => raw instanceof Uint8Array));
    assert.equal(f.raw[0x13e], 0xa5, "unwritten Sprite padding survives");
    if (kind !== "sprite") {
      const retained = f.actor.execution.field3168;
      assert.equal(f.memory.owner(retained).length, 0x1c);
      assert.equal(retained.fieldc.field4, retained.fieldc);
      assert.equal(retained.fieldc.field8, retained.fieldc);
      assert.equal(retained.fieldc.fieldc, null);
      assert.equal(f.memory.readPointer(f.raw, 0x3168), retained);
    }
    if (kind === "alpo") {
      assert.deepEqual([...nativeActorDwords(f.actor.execution.field3c18)], Array(20).fill(0));
      assert.ok(nativeActorDwords(f.actor.execution.field3ba0).every(word => word === (0xa5a5a5a5 | 0)));
      assert.equal(f.raw[0x3439], 0); assert.equal(f.raw[0x343a], 0xa5);
      assert.equal(f.raw[0x354c], 0); assert.equal(f.raw[0x354d], 0xa5);
      assert.equal(f.data.getInt16(0x3694, true), -1);
      assert.ok(f.raw.subarray(0x3696, 0x3796).every(byte => byte === 0));
    }
  }
});

test("Fudgers, reference links and action-stack aliases observe the same raw bytes", () => {
  const f = fixture("alpo", 0x3c6c); createNativeAlpoConstruction(f.actor, f.world).construct(1);
  createNativeFudgerControls(f.actor, f.world).setFudgerNow(0x1e0, -123);
  assert.equal(f.data.getInt32(0x200, true), -123);
  assert.equal(f.actor.execution.field200, -123);
  assert.equal(f.raw[0x1e4], 1); assert.equal(f.raw[0x1e5], 0xa5);
  assert.equal(f.actor.fudgers["0x1e0"].fieldb0, 0x9999999a);
  f.data.setInt32(0x200, 456, true); assert.equal(f.actor.fudgers["0x1e0"].field20, 456);
  const target = {};
  f.actor.stackReset.stackSlots[2] = target;
  assert.equal(f.actor.execution.field3408, target);
  assert.equal(f.memory.readPointer(f.raw, 0x3408), target);
  f.actor.execution.field3408 = null; assert.equal(f.actor.stackReset.stackSlots[2], null);
  f.actor.execution.field3b58.fieldc = target;
  assert.equal(f.actor.execution.field3b64, target);
  assert.equal(f.memory.readPointer(f.raw, 0x3b64), target);
});

test("view creation preserves allocation bytes and caller-owned root identity", () => {
  const f = fixture("utility", 0x3c6c);
  assert.ok(f.raw.every(value => value === 0xa5));
  assert.equal(createNativeActorStorage(f.memory, f.raw, "utility"), f.actor);
  assert.equal(f.actor.execution.field3694, -23131);
  f.world.freeNativePetConstruction(f.actor);
  assert.equal(f.memory.diagnostics().heapAllocations, 0);
  assert.throws(() => f.actor.execution.field3694, /freed/);
  assert.throws(() => f.world.freeNativePetConstruction(f.raw), /freed/);
});

test("fresh projections decode copied pointer bytes before any constructor writes", () => {
  const f = fixture("pet", 0x4be4), target = {};
  const raw = f.world.allocateNativePetConstruction(0x4be4);
  for (const offset of [0x20, 0x130, 0x3168, 0x33f8, 0x3540, 0x3b64, 0x3d48, 0x4adc]) {
    f.memory.writePointer(f.raw, offset, target);
  }
  raw.set(f.raw);
  const copy = createNativeActorStorage(f.memory, raw, "pet");
  for (const offset of [0x20, 0x130, 0x3168, 0x33f8, 0x3540, 0x3b64, 0x3d48, 0x4adc]) {
    assert.equal(copy.execution[`field${offset.toString(16)}`], target);
  }
  assert.equal(copy.execution.field4ad0.fieldc, target);
  new DataView(raw.buffer).setUint32(0x4adc, 0, true);
  assert.equal(copy.execution.field4ad0.fieldc, null);
});

test("real outer PetSprite preserves raw initialization before its reached PetzInfo constructor", () => {
  const f = fixture("pet", 0x4be4), boundary = new Error("PetzInfo backing provider");
  Object.assign(f.world, {
    nextUnixTime: () => 123, nextRandom: () => 20, getNativeNullSprite: () => null,
    constructNativePetzInfo(allocation) {
      assert.equal(allocation.byteLength, 0x5bc88); throw boundary;
    },
  });
  assert.throws(() => createNativePetConstruction(f.actor, f.world).construct(1), error => error === boundary);
  assert.equal(f.data.getUint32(0, true), 0x5b7e28);
  assert.equal(f.data.getUint32(0x3d00, true), 0x5b7dc0);
  assert.equal(f.data.getInt32(0x3d08, true), 0xa5a5a5a5 | 0, "requested state remains allocator bytes");
  assert.equal(f.data.getInt32(0x3d34, true), 0xa5a5a5a5 | 0, "timestamp remains allocator bytes");
  assert.equal(f.raw[0x3e14], 0);
  assert.equal(f.data.getInt16(0x3e16, true), -1);
  assert.equal(f.memory.readPointer(f.raw, 0x4adc), null);
  assert.equal(f.actor.execution.field2c.byteOffset, f.raw.byteOffset + 0x2c);
});

test('petting mode history aliases its original40 DWORDs without initializing neighbouring state',()=>{
 const f=fixture('pet',0x4be4);assert.equal(f.actor.pettingModes.length,40);assert.equal(f.actor.pettingModes[0],0xa5a5a5a5|0);
 f.actor.pettingModes.fill(0);for(let i=0;i<40;i++)assert.equal(f.data.getInt32(0x49ac+i*4,true),0);
 assert.equal(f.data.getUint32(0x49a8,true),0xa5a5a5a5);assert.equal(f.data.getUint32(0x4a4c,true),0xa5a5a5a5);
 f.actor.pettingModes[39]=7;assert.equal(f.actor.execution.field4a48,7);f.actor.execution.field49ac=-9;assert.equal(f.actor.pettingModes[0],-9);
});


test("repeated field spellings preserve live width, pointer promotion, raw overwrites and freed-owner checks", () => {
  const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=memory.hostServices.allocateNativePetConstruction(16);
  const views=createNativeHeapRecordViews(memory,raw),a=views.record(0,8),b=views.record(8,8,{words:[0]});
  a.field0=0x12345678;b.field0=-2;
  assert.equal(a.field0,0x12345678);assert.equal(b.field0,-2);
  const data=new DataView(raw.buffer);data.setInt32(0,91,true);assert.equal(a.field0,91);
  const pointer={};a.field0=pointer;assert.equal(a.field0,pointer);
  memory.writePointer(raw,0,null);assert.equal(a.field0,null);
  a.flag4=255;assert.equal(a.flag4,255);assert.equal(a.field4,255);
  Object.defineProperty(a,'field4',{value:17,writable:true});assert.equal(a.field4,17);assert.equal(data.getInt32(4,true),255);
  assert.throws(()=>a.field8,/backing/);
  memory.hostServices.freeNativePetConstruction(raw);
  assert.throws(()=>a.field0,/freed/);assert.throws(()=>{b.field0=1;},/freed/);
});


test("pure-loop guards accept only original direct records and retain scalar pointer promotion",()=>{
 const f=fixture('alpo',0x3c6c),s=f.actor.execution;
 assert.equal(nativeActorStorageExecution(f.actor),s);
 assert.equal(nativeActorStorageExecution({execution:s}),null);
 Object.defineProperty(f.actor,'backing',{configurable:true,get(){throw Error('guard must not invoke pointer alias');}});
 assert.equal(nativeActorStorageExecution(f.actor),null);delete f.actor.backing;
 assert.equal(nativeHeapRecordHasDirectFields(s,['field140','flag3b78'],true),true);
 assert.equal(nativeHeapRecordHasDirectFields(s,['field0'],true),false);
 assert.equal(nativeHeapRecordHasDirectFields(s,['field0']),true);
 s.field140={};assert.equal(nativeHeapRecordHasDirectFields(s,['field140'],true),false);
 s.field140=null;assert.equal(nativeHeapRecordHasDirectFields(s,['field140'],true),false);
 Object.defineProperty(s,'field144',{get(){throw Error('guard must not invoke alias');}});
 assert.equal(nativeHeapRecordHasDirectFields(s,['field144'],true),false);
 assert.equal(nativeHeapRecordHasDirectFields(s,['field3c6c'],true),false);
 Object.defineProperty(f.actor,'execution',{get(){throw Error('guard must not invoke receiver getter');}});
 assert.equal(nativeActorStorageExecution(f.actor),null);
});
test("plain record reuse matches fresh projections and rebuilds after shape changes", () => {
 const f = fixture("sprite", 0x1d8), m = f.memory, fresh = (o, n, p = []) => { const v = createNativeHeapRecordViews(m, f.raw); for (const x of p) v.pointers.add(o + x); return v.record(o, n); };
 const a = nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]), other = { address: 0x5aa34c };
 assert.equal(nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]), a);
 assert.notEqual(nativePlainHeapRecord(m, f.raw, 0x20, 16, []), a);
 assert.notEqual(nativePlainHeapRecord(m, f.raw, 0x20, 12, [4]), a);
 a.field4 = other; a.field8 = 7; f.data.setInt32(0x2c, -9, true);
 const live = fresh(0x20, 16, [4]);
 for (const name of ["field0", "field4", "field8", "fieldc"]) assert.equal(a[name], live[name]);
 // A pointer stored into a scalar slot changes this proxy's classification.
 a.field0 = other; const grown = nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]);
 assert.notEqual(grown, a); assert.equal(a.field0, other); assert.equal(typeof grown.field0, "number");
 assert.equal(grown.field0, fresh(0x20, 16, [4]).field0);
 Object.defineProperty(grown, "field8", { configurable: true, get: () => 1 });
 const plain = nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]);
 assert.notEqual(plain, grown); assert.equal(plain.field8, 7);
 assert.equal(nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]), plain);
 // Backing rebinding, deletion and freezing each retire the reused projection.
 plain.backing = new Uint8Array(16); const rebound = nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]);
 assert.notEqual(rebound, plain); assert.equal(rebound.backing.byteOffset, 0x20);
 Object.freeze(rebound); const thawed = nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]);
 assert.notEqual(thawed, rebound); assert.ok(Object.isExtensible(thawed));
 delete thawed.backing; assert.notEqual(nativePlainHeapRecord(m, f.raw, 0x20, 16, [4]), thawed);
 const rejected = nativePlainHeapRecord(m, f.raw, 0x30, 8);
 f.world.freeNativePetConstruction(f.raw);
 assert.throws(() => rejected.field0, /not been freed/);
 assert.throws(() => nativePlainHeapRecord(m, f.raw, 0x30, 8).field0, /not been freed/);
 assert.throws(() => createNativeHeapRecordViews(m, f.raw), /not been freed/);
});


test('pure-loop raw allocation alias requires the exact canonical data execution and live base owner',()=>{
 const f=fixture('alpo',0x3c6c),s=f.actor.execution;
 const alias=value=>Object.defineProperty(f.raw,'execution',{value,configurable:true});alias(s);
 assert.ok(nativeActorStorageExecution(f.raw)===s);
 const slice=f.memory.bytes(f.raw,4,16);Object.defineProperty(slice,'execution',{value:s});
 assert.equal(nativeActorStorageExecution(slice),null);
 alias(fixture('alpo',0x3c6c).actor.execution);assert.equal(nativeActorStorageExecution(f.raw),null);alias(s);
 Object.defineProperty(f.raw,'execution',{configurable:true,get(){throw Error('alias getter must not run');}});
 assert.equal(nativeActorStorageExecution(f.raw),null);alias(s);
 Object.defineProperty(f.actor,'backing',{configurable:true,get(){throw Error('canonical backing getter must not run');}});
 assert.equal(nativeActorStorageExecution(f.raw),null);delete f.actor.backing;
 Object.defineProperty(f.raw,'backing',{configurable:true,get(){throw Error('raw backing getter must not run');}});
 assert.equal(nativeActorStorageExecution(f.raw),null);delete f.raw.backing;
 Object.defineProperty(f.actor,'execution',{configurable:true,get(){throw Error('canonical execution getter must not run');}});
 assert.equal(nativeActorStorageExecution(f.raw),null);
 Object.defineProperty(f.actor,'execution',{value:s,configurable:true});
 assert.ok(nativeActorStorageExecution(f.raw)===s);
 f.world.freeNativePetConstruction(f.raw);assert.throws(()=>nativeActorStorageExecution(f.raw),/freed/);
});

test("record pointer writes preserve temporary holds across embedded offsets and public writes", () => {
  const memory = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(new ArrayBuffer(n + 4), 4, n)});
  const raw = memory.hostServices.allocateNativePetConstruction(48);
  const record = createNativeHeapRecordViews(memory, raw).record(16, 16);
  const ref = {field4: null, field8: null, fieldc: null};
  record.field4 = ref;
  const token = new DataView(raw.buffer, raw.byteOffset).getUint32(20, true);
  assert.equal(memory.readPointer(raw, 20), ref);
  memory.writePointer(raw, 24, ref);
  record.field4 = null;
  assert.equal(memory.resolvePointer(token), ref);
  record.field8 = null;
  assert.throws(() => memory.resolvePointer(token), /temporary reference/);
});

test("a pointer-set hook can replace the writer, detach storage or free the record before the store", () => {
  for (const action of ["replace", "detach", "free"]) {
    const memory = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
    const raw = memory.hostServices.allocateNativePetConstruction(32);
    const views = createNativeHeapRecordViews(memory, raw), record = views.record(8, 16);
    const target = {}, calls = [];
    views.pointers.add = offset => {
      assert.equal(offset, 12);
      if (action === "detach") structuredClone(raw.buffer, {transfer: [raw.buffer]});
      if (action === "free") memory.hostServices.freeNativePetConstruction(raw);
      if (action === "replace") memory.writePointer = function (...args) { calls.push([this, ...args]); };
    };
    if (action === "replace") {
      record.field4 = target;
      assert.deepEqual(calls, [[memory, raw, 12, target]]);
    } else assert.throws(() => { record.field4 = target; }, action === "free" ? /freed/ : /in-bounds/);
  }
});
