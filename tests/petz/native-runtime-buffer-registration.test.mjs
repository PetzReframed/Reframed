import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory, nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';

function frames() {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  return {heap, register:heap.registerStackStorage, release:heap.releaseStackStorage};
}

test('pooled stack ranges retain still-live neighbours and direct aliases of retired frames',()=>{
  for (const seal of [false,true]) {
    const a=frames(), b=frames(), buffer=new ArrayBuffer(48);
    if (seal) Object.preventExtensions(buffer);
    const view=(offset,size)=>new Uint8Array(buffer,offset,size);
    const left=a.register(view(0,8)), right=a.register(view(24,12));
    const oldView=a.heap.bytes(left,2,3);
    a.release(left);
    const middle=b.register(view(4,12));
    assert.equal(nativeRuntimeMemoryFor(view(1,2)),a.heap);
    assert.throws(()=>a.heap.bytes(view(1,2)),/not been freed/);
    assert.equal(nativeRuntimeMemoryFor(view(5,2)),b.heap);
    assert.throws(()=>b.register(view(14,13)),/nonoverlapping/);
    assert.equal(a.heap.owner(view(25,2)),right);
    b.release(middle);
    const replacement=b.register(view(0,24));
    assert.equal(b.heap.owner(view(1,2)),replacement);
    assert.equal(b.heap.owner(view(6,2)),replacement);
    assert.throws(()=>a.heap.bytes(oldView),/not been freed/);
    assert.equal(a.heap.owner(view(25,2)),right);
    assert.equal(nativeRuntimeMemoryFor(view(0,32)),null);
    b.release(replacement);
    assert.throws(()=>b.heap.bytes(view(3,4)),/not been freed/);
    a.release(right);
  }
});

test('superseding a retired frame leaves zero-size boundary ownership with the newest matching range',()=>{
  const a=frames(), b=frames(), slab=new Uint8Array(16);
  const left=a.register(slab.subarray(0,8)), right=b.register(slab.subarray(8));
  const retired=a.heap.bytes(left,7,1);
  assert.equal(nativeRuntimeMemoryFor(slab.subarray(8,8)),b.heap);
  a.release(left);
  const newLeft=a.register(slab.subarray(0,8));
  assert.equal(nativeRuntimeMemoryFor(slab.subarray(8,8)),a.heap);
  assert.throws(()=>a.heap.bytes(retired),/not been freed/);
  assert.equal(b.heap.owner(slab.subarray(9,11)),right);
  a.release(newLeft);b.release(right);
});

test('resizable shared storage preserves old ranges when their views regain length',()=>{
  const a=frames(), b=frames(), buffer=new ArrayBuffer(32,{maxByteLength:64});
  const old=a.register(new Uint8Array(buffer,8,16));
  a.release(old);
  buffer.resize(0);
  b.register(new Uint8Array(buffer,0,0));
  buffer.resize(32);
  assert.equal(nativeRuntimeMemoryFor(new Uint8Array(buffer,10,5)),a.heap);
  assert.throws(()=>a.heap.bytes(new Uint8Array(buffer,10,5)),/not been freed/);
});
