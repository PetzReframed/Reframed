import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

// The two options the pose drawing replica makes its heap with (browser-ballz-pose-replica.js). A heap made
// without them, as the game's is, numbers and resolves as before.
const make=options=>createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size),...options});

test('a heap without the options numbers from 0x80000000 and returns an unknown word as it is',()=>{
 const heap=make(),a=heap.hostServices.allocateNativePetConstruction(8),b=heap.hostServices.allocateNativePetConstruction(8);
 assert.equal(heap.token(a),0x80000000);assert.equal(heap.token(b),0x80000001);
 assert.equal(heap.resolvePointer(0x80000001),b);assert.equal(heap.resolvePointer(0),null);
 assert.equal(heap.resolvePointer(0x1234),0x1234);assert.equal(heap.resolvePointer(0xffffffff),0xffffffff);
 heap.hostServices.freeNativePetConstruction(b);
 assert.throws(()=>heap.resolvePointer(0x80000001),/has not been freed/);
});

test('firstToken numbers the heap\'s own references from there, and released ones stay released',()=>{
 const heap=make({firstToken:0xc0000000}),a=heap.hostServices.allocateNativePetConstruction(8),b=heap.hostServices.allocateNativePetConstruction(8);
 assert.equal(heap.token(a),0xc0000000);assert.equal(heap.token(b),0xc0000001);assert.equal(heap.resolvePointer(0xc0000001),b);
 heap.hostServices.freeNativePetConstruction(b);
 assert.throws(()=>heap.resolvePointer(0xc0000001),/has not been freed/);
 const c=heap.hostServices.allocateNativePetConstruction(8);assert.equal(heap.token(c),0xc0000002,'a released number is not issued again');
 assert.equal(heap.resolvePointer(0x80000005),0x80000005,'a word below the first token is a number here');
});

test('unresolvedPointer answers for every word the heap holds no reference for, and only for those',()=>{
 const asked=[],heap=make({firstToken:0xc0000000,unresolvedPointer:word=>{asked.push(word);if(word===0x80000007)throw Error('missing '+word.toString(16));return word===0x5ab550?'a table':word;}});
 const a=heap.hostServices.allocateNativePetConstruction(8);
 assert.equal(heap.resolvePointer(heap.token(a)),a);assert.equal(heap.resolvePointer(0),null);assert.deepEqual(asked,[]);
 assert.equal(heap.resolvePointer(0xffffffff),0xffffffff);assert.equal(heap.resolvePointer(0x5ab550),'a table');
 assert.throws(()=>heap.resolvePointer(0x80000007),/missing 80000007/);
 assert.deepEqual(asked,[0xffffffff,0x5ab550,0x80000007]);
 // A pointer word read out of storage goes the same way.
 const bytes=heap.hostServices.allocateNativePetConstruction(8);new DataView(bytes.buffer).setUint32(4,0x80000007,true);
 assert.throws(()=>heap.readPointer(bytes,4),/missing 80000007/);
});

test('a value named with another heap\'s token resolves by it, and the heap\'s own numbers stay apart',()=>{
 const heap=make({firstToken:0xc0000000,unresolvedPointer:word=>{throw Error('missing '+word.toString(16));}});
 const copy=heap.registerStaticStorage(new Uint8Array(16)),view=heap.bytes(copy,8,4),handle={};
 for(const [value,token] of [[copy,0x80000123],[view,0x80000456],[handle,0x80000789]]){Object.defineProperty(value,'address',{value:token});assert.equal(heap.token(value),token);}
 assert.equal(heap.resolvePointer(0x80000123),copy);assert.equal(heap.resolvePointer(0x80000456),view);assert.equal(heap.resolvePointer(0x80000789),handle);
 const holder=heap.registerStaticStorage(new Uint8Array(8));heap.writePointer(holder,0,view);
 assert.equal(new DataView(holder.buffer).getUint32(0,true),0x80000456,'the copied word is written back as it was');
 const own=heap.registerStaticStorage(new Uint8Array(4));assert.equal(heap.token(own),0xc0000000);
});
