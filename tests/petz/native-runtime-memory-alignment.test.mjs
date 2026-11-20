import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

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
