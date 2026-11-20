import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzSaveWriting} from '../../web/petz/native-lnz-save-writing.js';

test('live modifier serialization initializes18 descriptors and copies both row families in native order',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),modifier=alloc(24),descriptor=alloc(0xdd8),first=alloc(0x220),second=alloc(0x128);
 const set=(p,n,v)=>{const b=heap.bytes(p,n,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
 heap.writePointer(modifier,0,first);set(modifier,4,2);heap.writePointer(modifier,12,second);set(modifier,16,1);
 heap.bytes(first,4,0xc4).fill(1);set(first,4,3);heap.bytes(first,0x114,0xc4).fill(2);set(first,0x114,7);heap.bytes(second,4,0xc4).fill(3);set(second,4,3);
 const before=heap.diagnostics();createNativeLnzSaveWriting(world).writeModifiers(modifier,descriptor);
 assert.deepEqual(heap.bytes(descriptor,3*0xc4,0xc4),heap.bytes(second,4,0xc4));assert.deepEqual(heap.bytes(descriptor,7*0xc4,0xc4),heap.bytes(first,0x114,0xc4));
 for(let i=0;i<18;i++)if(i!==3&&i!==7)assert.ok(heap.bytes(descriptor,i*0xc4,0xc4).every(x=>x===0));
 assert.ok(heap.bytes(descriptor,0xdc8,16).every(x=>x===0xa5));assert.deepEqual(heap.diagnostics(),before);
});

test('invalid live modifier row retains initialized descriptors and preceding copied rows',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),modifier=alloc(24),descriptor=alloc(0xdc8),rows=alloc(0x220);
 const set=(p,n,v)=>{const b=heap.bytes(p,n,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};heap.bytes(descriptor).fill(0xa5);heap.writePointer(modifier,0,rows);set(modifier,4,2);set(rows,4,1);set(rows,8,123);set(rows,0x114,18);
 assert.throws(()=>createNativeLnzSaveWriting(world).writeModifiers(modifier,descriptor));assert.deepEqual(heap.bytes(descriptor,0xc4,0xc4),heap.bytes(rows,4,0xc4));assert.ok(heap.bytes(descriptor,0,0xc4).every(x=>x===0));
});
