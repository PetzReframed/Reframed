import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeInt32,nativeRuntimeOptionalOwner} from '../../web/shared/native-runtime-memory.js';

test('optional snapshot lookup respects heap identity and allocation lifetime',()=>{
 const create=()=>createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const heap=create(),other=create(),raw=heap.hostServices.allocateNativePetConstruction(16);
 const view=heap.bytes(raw,4,8);
 assert.equal(nativeRuntimeOptionalOwner(heap,new Uint8Array(16)),null);
 assert.equal(nativeRuntimeOptionalOwner(other,raw),null);
 assert.equal(nativeRuntimeOptionalOwner(heap,view),raw);
 heap.hostServices.freeNativePetConstruction(raw);
 assert.equal(nativeRuntimeOptionalOwner(heap,view),null);
 assert.equal(nativeRuntimeOptionalOwner(heap,raw),null);
 assert.throws(()=>heap.owner(raw),/not been freed/);
});

// The base-alignment optimization must keep the intrinsic view's current
// bounds and lifetime. An unaligned view becomes aligned on detach/shrink,
// so its failure must change from alignment to bounds, then back on regrow.
test('pointer access retains alignment, bounds and lifetime across fixed-base detachment',()=>{
 for(const offset of [0,1,4]){
  const buffer=new ArrayBuffer(32),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(buffer,offset,n)}),raw=heap.hostServices.allocateNativePetConstruction(16);
  if(offset===1)assert.throws(()=>heap.readPointer(raw,0),/DWORD-aligned/);
  else{heap.writePointer(raw,0,123);assert.equal(heap.readPointer(raw,0),123);assert.throws(()=>heap.readPointer(raw,1),/DWORD-aligned/);assert.throws(()=>heap.readPointer(raw,16),/in-bounds/);}
  structuredClone(buffer,{transfer:[buffer]});
  assert.throws(()=>heap.readPointer(raw,0),/in-bounds/);
  assert.throws(()=>heap.writePointer(raw,0,null),/in-bounds/);
 }
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(16);
 heap.writePointer(raw,4,321);assert.equal(heap.readPointer(heap.bytes(raw,4,8),0),321);
 assert.throws(()=>heap.readPointer(heap.bytes(raw,1,8),0),/DWORD-aligned/);
 heap.hostServices.freeNativePetConstruction(raw);assert.throws(()=>heap.readPointer(raw,0),/not been freed/);
});

test('resizable base pointers keep dynamic alignment and bounds after shrink and regrow',()=>{
 for(const offset of [0,1,4]){
  const buffer=new ArrayBuffer(32,{maxByteLength:64}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(buffer,offset,n)}),raw=heap.hostServices.allocateNativePetConstruction(16);
  if(offset===1)assert.throws(()=>heap.writePointer(raw,0,77),/DWORD-aligned/);
  else{heap.writePointer(raw,0,77);assert.equal(heap.readPointer(raw,0),77);}
  buffer.resize(0);assert.throws(()=>heap.readPointer(raw,0),/in-bounds/);
  buffer.resize(64);
  if(offset===1)assert.throws(()=>heap.readPointer(raw,0),/DWORD-aligned/);
  else{assert.equal(heap.readPointer(raw,0),null);heap.writePointer(raw,12,99);assert.equal(heap.readPointer(raw,12),99);assert.throws(()=>heap.readPointer(raw,16),/in-bounds/);}
 }
});

test('validated whole byte views follow a bound object when its backing changes',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const allocate=heap.hostServices.allocateNativePetConstruction,raw=allocate(40),other=allocate(40);
 const inner=raw.subarray(3,23),sibling=raw.subarray(12,19),foreign=other.subarray(0,4);
 let source=inner,reads=0;
 const view={get backing(){reads++;return source;}};
 heap.bindView(view,raw);
 for(const bytes of [inner,inner,sibling,sibling,raw]){
  source=bytes;const before=reads;
  assert.equal(heap.bytes(view),bytes);
  assert.equal(reads,before+1);
 }
 const foreignOwner={backing:foreign};heap.bindView(foreignOwner,other);
 assert.equal(heap.bytes(foreignOwner),foreign);
 source=foreign;assert.throws(()=>heap.bytes(view),/within owned allocation/);
 source=inner;assert.throws(()=>heap.bytes(view,17,5),/in-bounds byte view/);
 heap.hostServices.freeNativePetConstruction(raw);
 const before=reads;assert.throws(()=>heap.bytes(view),/not been freed/);assert.equal(reads,before);
});
test('a cached projection follows fixed detachment and resizable slice bounds',()=>{
 for(const resizable of [false,true]){
  const buffer=resizable?new ArrayBuffer(64,{maxByteLength:128}):new ArrayBuffer(64);
  const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(buffer,8,n)});
  const raw=memory.hostServices.allocateNativePetConstruction(32),slice=raw.subarray(4,17),projection={backing:slice};
  memory.bindView(projection,raw);
  for(let i=0;i<3;i++)assert.equal(memory.bytes(projection),slice);
  if(resizable)buffer.resize(14);else structuredClone(buffer,{transfer:[buffer]});
  assert.equal(memory.bytes(projection).length,0);
  assert.throws(()=>memory.bytes(projection,0,1),/in-bounds/);
  if(resizable){
   buffer.resize(64);assert.equal(memory.bytes(projection),slice);assert.equal(slice.length,13);
   // Only the base allocation goes out of range at this length.
   buffer.resize(28);assert.throws(()=>memory.bytes(projection),/within owned allocation/);
  }
 }
});

test('pointer reads through a whole slice recheck storage lifetime, alignment and range', () => {
  const buffer = new ArrayBuffer(64);
  const memory = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(buffer, 8, size)});
  const base = memory.hostServices.allocateNativePetConstruction(32);
  for (const view of [memory.bytes(base, 4, 12), base.subarray(4, 16)]) {
    memory.writePointer(view, 4, 72);
    for (let i = 0; i < 3; i++) {
      assert.equal(memory.readPointer(base, 8), 72);
      assert.equal(memory.readPointer(view, 4), 72);
      assert.equal(memory.bytes(view), view);
    }
    assert.throws(() => memory.readPointer(view, 12), /in-bounds/);
    assert.throws(() => memory.readPointer(view, 1), /DWORD-aligned/);
  }
  const view = memory.bytes(base, 8, 4);
  assert.equal(memory.readPointer(view, 0), 72);
  structuredClone(buffer, {transfer: [buffer]});
  assert.throws(() => memory.readPointer(view, 0), /in-bounds/);
  memory.hostServices.freeNativePetConstruction(base);
  assert.throws(() => memory.bytes(view), /not been freed/);
});

test('an interior slice still checks its owner when a resizable buffer shrinks', () => {
  const buffer = new ArrayBuffer(64, {maxByteLength: 128});
  Object.defineProperty(buffer, 'resizable', {value: false});
  const memory = createNativeRuntimeMemory({allocateBytes: size => new Uint8Array(buffer, 8, size)});
  const base = memory.hostServices.allocateNativePetConstruction(32);
  const slice = memory.bytes(base, 4, 8);
  memory.writePointer(slice, 0, 27);
  assert.equal(memory.readPointer(slice, 0), 27);
  buffer.resize(28);
  assert.throws(() => memory.bytes(slice), /within owned allocation/);
  assert.throws(() => memory.readPointer(slice, 0), /within owned allocation/);
  buffer.resize(64);
  assert.equal(memory.readPointer(slice, 0), 27);
});

test('temporary holds follow the allocation slot through overlapping byte views and nested writes', () => {
  const memory = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(new ArrayBuffer(n + 4), 4, n)});
  const raw = memory.hostServices.allocateNativePetConstruction(24);
  const left = memory.bytes(raw, 4, 12), right = memory.bytes(raw, 8, 12);
  const ref = {field4: null, field8: null, fieldc: null, get address() {
    memory.writePointer(raw, 20, 99);
    return undefined;
  }};
  memory.writePointer(left, 4, ref);
  const token = new DataView(raw.buffer, raw.byteOffset).getUint32(8, true);
  assert.equal(memory.readPointer(right, 0), ref);
  memory.writePointer(right, 4, ref);
  memory.writePointer(raw, 8, null);
  assert.equal(memory.resolvePointer(token), ref);
  memory.writePointer(left, 8, null);
  assert.throws(() => memory.resolvePointer(token), /temporary reference/);
  assert.equal(memory.readPointer(raw, 20), 99);
});

test('link holds survive replacement, slot reuse and promotion to a larger vector', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const raw = heap.hostServices.allocateNativePetConstruction(24);
  const view = heap.bytes(raw, 4, 20), words = new DataView(raw.buffer);
  const link = () => ({field4: null, field8: null, fieldc: null});
  const a = link(), b = link(), c = link();
  const store = (i, ref) => {
    heap.writePointer(view, i * 4, ref);
    return words.getUint32(4 + i * 4, true);
  };
  const first = store(0, a);
  assert.equal(store(1, a), first);
  const second = store(0, b);
  store(1, null);
  assert.throws(() => heap.resolvePointer(first), /temporary reference/);
  const reused = store(2, a);
  assert.notEqual(reused, first);
  const third = store(3, c);
  assert.equal(store(4, b), second);
  heap.writePointer(raw, 4, null);
  assert.equal(heap.resolvePointer(second), b);
  assert.equal(heap.resolvePointer(reused), a);
  assert.equal(heap.resolvePointer(third), c);
  heap.hostServices.freeNativePetConstruction(raw);
  for (const id of [second, reused, third]) assert.throws(() => heap.resolvePointer(id), /temporary reference/);
});

test('a raw overwrite never drops a different temporary on the next tracked store', () => {
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const raw = heap.hostServices.allocateNativePetConstruction(8), words = new DataView(raw.buffer);
  const a = {field4: null, field8: null, fieldc: null}, b = {...a};
  heap.writePointer(raw, 0, a);
  heap.writePointer(raw, 4, b);
  const first = words.getUint32(0, true), second = words.getUint32(4, true);
  words.setUint32(0, second, true);
  heap.writePointer(raw, 0, null);
  assert.equal(heap.resolvePointer(first), a);
  assert.equal(heap.resolvePointer(second), b);
  heap.writePointer(raw, 4, null);
  assert.throws(() => heap.resolvePointer(second), /temporary reference/);
  heap.hostServices.freeNativePetConstruction(raw);
});

test('creating a temporary still checks a holder freed during token creation', () => {
  const memory = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n)});
  const raw = memory.hostServices.allocateNativePetConstruction(8);
  const ref = {field4: null, field8: null, fieldc: null, get address() {
    if (!this.released) {
      this.released = true;
      memory.hostServices.freeNativePetConstruction(raw);
    }
    return undefined;
  }};
  assert.throws(() => memory.writePointer(raw, 0, ref), /not been freed/);
});

test('signed scalar reads respect each allocation offset, extent and lifetime',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(new ArrayBuffer(n+3),3,n)});
 const raw=heap.hostServices.allocateNativePetConstruction(20);
 new DataView(raw.buffer,raw.byteOffset).setInt32(5,-76543,true);
 assert.equal(nativeRuntimeInt32(raw,5),-76543);
 const slice=heap.bytes(raw,4,8);
 assert.equal(nativeRuntimeInt32(slice,1),-76543);
 assert.throws(()=>nativeRuntimeInt32(slice,5),/in-bounds byte view/);
 assert.throws(()=>nativeRuntimeInt32(raw,17),/in-bounds byte view/);
 assert.equal(nativeRuntimeInt32({},0),undefined);
 const bytes=heap.bytes;let lookups=0;
 Object.defineProperty(heap,'bytes',{get(){lookups++;return bytes;},configurable:true});
 assert.equal(nativeRuntimeInt32(raw,5),-76543);assert.equal(lookups,1);
 Object.defineProperty(heap,'bytes',{value:bytes,writable:true,configurable:true});
 heap.hostServices.freeNativePetConstruction(raw);
 assert.throws(()=>nativeRuntimeInt32(raw,5),/not been freed/);
});
