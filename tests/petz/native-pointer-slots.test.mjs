import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimePointerSlots,readNativeRuntimePointerWord,tryWriteNativeRuntimePointerWord} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';

// Gate for nativeRuntimePointerSlots (scene vector slots) and for
// pointerToken's single owner lookup: slot reads equal readPointer, every
// storage the fast path cannot vouch for yields null, and pointer tokens of
// records, raw allocations, freed and foreign storage behave as before.
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const outcome=f=>{try{return{value:f()};}catch(error){return{error:error.message};}};
test('fixed pose slots follow writes, raw token changes and the backing lifetime',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const buffer=new ArrayBuffer(96),base=heap.registerStackStorage(new Uint8Array(buffer,12,64));
 const words=heap.pointerWords(base,20,4),first={},second={};
 words[2]=first;
 assert.equal(heap.readPointer(base,28),first);
 heap.writePointer(base,28,second);
 assert.equal(words[2],second);
 new DataView(buffer).setUint32(40,heap.token(first),true);
 assert.equal(words[2],first);
 heap.releaseStackStorage(base);
 assert.throws(()=>words[2],/has not been freed/);
 const raw=heap.registerStaticStorage(new Uint8Array(32)),slots=heap.pointerWords(raw,4,4);
 structuredClone(raw.buffer,{transfer:[raw.buffer]});
 assert.throws(()=>slots[0],/in-bounds pointer access/);
});

test('scene slots can write first and release a temporary only after its last alias',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n+8).subarray(4,4+n)});
 const raw=heap.hostServices.allocateNativePetConstruction(10),slots=nativeRuntimePointerSlots(raw);
 const ref={field4:null,field8:null,fieldc:null};
 slots.write(4,ref);
 const token=new DataView(raw.buffer).getUint32(8,true);
 assert.equal(heap.readPointer(raw,4),ref);
 slots.write(0,ref);
 slots.write(4,null);
 assert.equal(heap.resolvePointer(token),ref);
 assert.equal(slots.read(0),ref);
 slots.write(0,0);
 assert.throws(()=>heap.resolvePointer(token),/temporary reference/);
 for(const i of [1,8,-1])assert.deepEqual(outcome(()=>slots.write(i,ref)),outcome(()=>heap.writePointer(raw,i,ref)));
 heap.hostServices.freeNativePetConstruction(raw);
 assert.throws(()=>slots.write(0,0),/has not been freed/);
});

test('slot reads equal readPointer over seeded vectors',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),random=rng(3),targets=[];
 for(let i=0;i<20;i++)targets.push(heap.hostServices.allocateNativePetConstruction(8));
 for(let round=0;round<200;round++){
  const count=Math.floor(random()*12),vector=heap.hostServices.allocateNativePetConstruction(count*4+(random()<0.2?2:0));
  for(let i=0;i<count;i++)heap.writePointer(vector,i*4,random()<0.3?null:targets[Math.floor(random()*targets.length)]);
  const slots=nativeRuntimePointerSlots(vector);
  assert.ok(slots);assert.equal(slots.count,heap.pointerWordCount(vector));assert.equal(slots.memory,heap);
  const word=i=>readNativeRuntimePointerWord(heap,heap.pointerWords,vector,i);
  for(let i=0;i<count;i++){
   assert.equal(slots.read(i*4),heap.readPointer(vector,i*4));
   assert.equal(word(i),heap.readPointer(vector,i*4));
  }
  if(random()<0.3){const freed=targets.splice(Math.floor(random()*targets.length),1)[0];heap.hostServices.freeNativePetConstruction(freed);
   for(let i=0;i<count;i++){
    assert.deepEqual(outcome(()=>slots.read(i*4)),outcome(()=>heap.readPointer(vector,i*4)));
    assert.deepEqual(outcome(()=>word(i)),outcome(()=>heap.readPointer(vector,i*4)));
   }
   targets.push(heap.hostServices.allocateNativePetConstruction(8));}
  heap.hostServices.freeNativePetConstruction(vector);
  assert.equal(nativeRuntimePointerSlots(vector),null);
 }
});
test('storage the slots cannot vouch for gives null',()=>{
 const shared=new Uint8Array(64),heap=createNativeRuntimeMemory({allocateBytes:n=>n===6?shared.subarray(2,8):new Uint8Array(n)});
 const base=heap.hostServices.allocateNativePetConstruction(16);
 assert.equal(nativeRuntimePointerSlots(heap.bytes(base,4,8)),null,'interior view');
 assert.equal(nativeRuntimePointerSlots(createNativeHeapRecordViews(heap,base).record(0,16)),null,'record');
 assert.equal(nativeRuntimePointerSlots(new Uint8Array(8)),null,'unowned');
 assert.equal(nativeRuntimePointerSlots(null),null);assert.equal(nativeRuntimePointerSlots(0),null);
 assert.equal(nativeRuntimePointerSlots(heap.hostServices.allocateNativePetConstruction(6)),null,'misaligned');
 for(const name of['bytes','pointerWords','readPointer','writePointer']){
  const original=heap[name];heap[name]=(...a)=>original.apply(heap,a);
  assert.equal(nativeRuntimePointerSlots(base),null,name+' replaced');heap[name]=original;
 }
 assert.ok(nativeRuntimePointerSlots(base));
});
test('single slot writes preserve aliases and temporary retirement and decline unsupported slots',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const raw=heap.hostServices.allocateNativePetConstruction(10),words=heap.pointerWords(raw);
 const write=(vector,index,value)=>tryWriteNativeRuntimePointerWord(heap,heap.pointerWords,vector,index,value);
 const temporary={field4:null,field8:null,fieldc:null};
 assert.equal(write(raw,1,temporary),true);
 assert.equal(words[1],temporary);
 const token=new DataView(raw.buffer,raw.byteOffset).getUint32(4,true);
 for(const i of [-1,0.5,2])assert.equal(write(raw,i,null),false);
 assert.equal(write(heap.bytes(raw,4,4),0,null),false);
 assert.equal(tryWriteNativeRuntimePointerWord(heap,()=>words,raw,1,null),false);
 assert.equal(words[1],temporary);
 assert.equal(write(raw,1,null),true);
 assert.equal(words[1],null);
 assert.throws(()=>heap.resolvePointer(token),/temporary reference/);
 heap.hostServices.freeNativePetConstruction(raw);
 assert.equal(write(raw,0,null),false);
});
test('pointer tokens keep their owner checks',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),other=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const slot=heap.hostServices.allocateNativePetConstruction(16),target=heap.hostServices.allocateNativePetConstruction(32),record=createNativeHeapRecordViews(heap,target).record(8,8);
 heap.writePointer(slot,0,target);heap.writePointer(slot,4,record);
 assert.equal(heap.readPointer(slot,0),target);assert.equal(heap.token(record),heap.token(record));
 assert.notEqual(heap.token(record),heap.token(target));
 const foreign=other.hostServices.allocateNativePetConstruction(8);
 assert.deepEqual(outcome(()=>heap.writePointer(slot,8,foreign)),{error:'Native runtime memory requires owned allocation.'});
 const freed=heap.hostServices.allocateNativePetConstruction(8);heap.hostServices.freeNativePetConstruction(freed);
 assert.deepEqual(outcome(()=>heap.writePointer(slot,8,freed)),{error:'Native runtime memory requires allocation that has not been freed.'});
 heap.hostServices.freeNativePetConstruction(target);
 assert.deepEqual(outcome(()=>heap.token(record)),{error:'Native runtime memory requires allocation that has not been freed.'});
});

test('detaching a fixed vector or resizing a length-tracking vector rechecks accessible words',()=>{
 const fixed=setup(new ArrayBuffer(16)), slots=nativeRuntimePointerSlots(fixed.raw);
 assert.equal(slots.count,4);
 structuredClone(fixed.raw.buffer,{transfer:[fixed.raw.buffer]});
 assert.equal(nativeRuntimePointerSlots(fixed.raw),null);
 assert.throws(()=>fixed.heap.readPointer(fixed.raw,0),/in-bounds/);
 assert.throws(()=>slots.write(0,0),/in-bounds/);
 const variable=setup(new ArrayBuffer(16,{maxByteLength:32})), {heap,raw}=variable;
 const dynamic=nativeRuntimePointerSlots(raw);
 assert.equal(dynamic.count,4);
 heap.writePointer(raw,12,15);
 raw.buffer.resize(32);
 dynamic.write(28,44);
 assert.equal(heap.readPointer(raw,28),44);
 assert.equal(dynamic.count,8);assert.equal(dynamic.read(28),44);
 raw.buffer.resize(4);
 assert.equal(dynamic.count,1);
 assert.throws(()=>dynamic.write(4,0),/in-bounds/);
 assert.throws(()=>heap.readPointer(raw,4),/in-bounds/);
 heap.writePointer(raw,0,16);
 assert.equal(heap.readPointer(raw,0),16);
 function setup(buffer){
  const heap=createNativeRuntimeMemory({allocateBytes:()=>new Uint8Array(buffer)});
  return {heap,raw:heap.hostServices.allocateNativePetConstruction(16)};
 }
});

test('a temporarily out-of-bounds vector rechecks alignment after its buffer grows',()=>{
 const buffer=new ArrayBuffer(20,{maxByteLength:24});
 const heap=createNativeRuntimeMemory({allocateBytes:()=>new Uint8Array(buffer,1,12)});
 const raw=heap.hostServices.allocateNativePetConstruction(12);
 assert.equal(nativeRuntimePointerSlots(raw),null);
 buffer.resize(0);
 const empty=nativeRuntimePointerSlots(raw);
 assert.equal(empty.count,0);
 buffer.resize(20);
 assert.equal(raw.byteOffset,1);
 assert.equal(nativeRuntimePointerSlots(raw),null);
});

test('a fresh BallState can promote its lone pointer to a multi-slot layout and clear it again',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const allocate=heap.hostServices.allocateNativePetConstruction;
 const actor=allocate(0x4be4),value=allocate(4),high=0x329c,low=0x31b8;
 const views=createNativeHeapRecordViews(heap,actor),state=views.record(low,0x134);
 heap.writePointer(actor,high,value);heap.writePointer(actor,low,value);
 const token=heap.token(value)|0,slots=views.pointers;
 assert.equal(state.fielde4,token);
 slots.add(high).add(high);assert.equal(state.fielde4,value);assert.equal(state.field0,token);
 slots.add(low);assert.equal(state.field0,value);assert.equal(state.fielde4,value);
 assert.equal(slots.delete(high),true);assert.equal(state.fielde4,token);
 slots.clear();slots.add(high);assert.equal(state.field0,token);assert.equal(state.fielde4,value);
 slots.delete(high);assert.equal(state.fielde4,token);
});
