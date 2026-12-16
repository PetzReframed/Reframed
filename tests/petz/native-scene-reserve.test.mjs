import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimePointerSlots,nativeRuntimeSpan,tryClearNativePointerTail} from '../../web/shared/native-runtime-memory.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';

function primed(allocateBytes=n=>new Uint8Array(n)){
 const heap=createNativeRuntimeMemory({allocateBytes}),raw=heap.hostServices.allocateNativePetConstruction(96);
 raw.fill(0xa5);
 const slots=nativeRuntimePointerSlots(raw);
 heap.writePointer(raw,0,0);
 return {heap,raw,slots};
}

test('reserve clears only initialized pointer prefix, including aliases',()=>{
 const {raw}=primed(),alias=new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength);
 assert.equal(tryClearNativePointerTail(raw,16),true);
 assert.ok(alias.slice(0,64).every(v=>v===0));
 assert.ok(alias.slice(64).every(v=>v===0xa5));
});

test('reserve guard defers replaced methods, slot accessors, held references and shared storage',()=>{
 const {heap,raw,slots}=primed(),data=nativeRuntimeSpan(raw).data;
 let calls=0;
 Object.defineProperty(slots,'count',{configurable:true,get(){calls++;return 24;}});
 assert.equal(tryClearNativePointerTail(raw,16),false);assert.equal(calls,0);
 Object.defineProperty(slots,'count',{value:24});
 data.setUint32=DataView.prototype.setUint32;
 assert.equal(tryClearNativePointerTail(raw,16),false);delete data.setUint32;
 const write=heap.writePointer;
 Object.defineProperty(heap,'writePointer',{configurable:true,get(){calls++;return write;}});
 assert.equal(tryClearNativePointerTail(raw,16),false);assert.equal(calls,0);
 Object.defineProperty(heap,'writePointer',{value:write});
 const ref={field0:{address:0x5b5000},fieldc:{}};ref.field4=ref;ref.field8=ref;
 heap.writePointer(raw,4,ref);
 const token=data.getUint32(4,true);
 assert.equal(tryClearNativePointerTail(raw,16),false);assert.equal(heap.resolvePointer(token),ref);
 heap.writePointer(raw,4,0);
 assert.throws(()=>heap.resolvePointer(token),/still held/);
 const shared=primed(n=>new Uint8Array(new SharedArrayBuffer(n)));
 assert.equal(tryClearNativePointerTail(shared.raw,16),false);
 assert.equal(tryClearNativePointerTail(raw.subarray(4),16),false);
 heap.hostServices.freeNativePetConstruction(raw);
 assert.equal(tryClearNativePointerTail(raw,16),false);
});

test('short native reserve writes its available prefix before raising the original slot error',()=>{
 const {heap,raw}=primed(),old=heap.hostServices.allocateNativePetConstruction(96);
 const api=createNativeSceneMembership({allocateNativePetConstruction:()=>raw});
 const vector={field0:old,field4:25,field8:25};
 assert.throws(()=>api.enumerateFlat({field114:1},vector,()=>0),/allocated pointer slot/);
 assert.equal(vector.field0,raw);assert.equal(vector.field8,50);
 assert.ok(raw.every(v=>v===0));
});

test('reserve clears the captured allocation then reloads count and destination for copy',()=>{
 const {heap,raw}=primed(),old=heap.hostServices.allocateNativePetConstruction(64),
  redirect=heap.hostServices.allocateNativePetConstruction(96),target={},events=[];
 heap.writePointer(old,0,target);
 const api=createNativeSceneMembership({allocateNativePetConstruction(){events.push('allocate');return raw;},
  freeNativePetConstruction(ptr){assert.equal(ptr,old);events.push('free');}});
 let published=false;
 const vector={
  get field0(){return published?redirect:old;},
  set field0(value){assert.equal(value,raw);events.push('publish');published=true;},
  get field4(){
   if(!published)return 16;
   assert.ok(raw.slice(0,64).every(v=>v===0));assert.ok(raw.slice(64).every(v=>v===0xa5));
   events.push('count');return 1;
  },field8:16,
 };
 api.enumerateFlat({field114:1,flag109:0,field110:[null]},vector,()=>false);
 assert.deepEqual(events.slice(0,4),['allocate','publish','count','free']);
 assert.equal(heap.readPointer(redirect,0),target);
});

test('reserve calls a replacement slot writer for every clear and every copied slot',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=heap.hostServices.allocateNativePetConstruction;
 const old=allocate(64),events=[];
 const api=createNativeSceneMembership({
  allocateNativePetConstruction(n){
   const raw=allocate(n),slots=nativeRuntimePointerSlots(raw),write=slots.write;
   slots.write=(at,pointer)=>{events.push([at,pointer]);write(at,pointer);};
   return raw;
  },
  freeNativePetConstruction:heap.hostServices.freeNativePetConstruction,
 });
 const vector={field0:old,field4:16,field8:16};
 api.enumerateFlat({field114:1,flag109:0,field110:[null]},vector,()=>false);
 const offsets=Array.from({length:16},(_,i)=>i*4);
 assert.deepEqual(events,[...offsets.map(at=>[at,0]),...offsets.map(at=>[at,null])]);
});
