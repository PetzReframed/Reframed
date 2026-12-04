import assert from 'node:assert/strict';
import test from 'node:test';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

const make=()=>createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
test('fixed slices of a displaced allocation keep their relative token until detachment',()=>{
 const heap=make(),buffer=new ArrayBuffer(96),base=heap.registerStaticStorage(new Uint8Array(buffer,12,64));
 const slice=heap.bytes(base,20,12),empty=heap.bytes(base,20,0);
 const start=heap.token(base),middle=heap.token(slice);
 assert.notEqual(start,middle);
 assert.equal(heap.token(empty),middle);
 assert.equal(heap.token(heap.bytes(base,0,8)),start);
 Object.defineProperty(slice,'byteOffset',{get(){throw Error('typed offset shadow');}});
 structuredClone(buffer,{transfer:[buffer]});
 assert.equal(heap.token(slice),start);
 assert.equal(heap.token(empty),start);
});
test('bound token delegates reload backing with the original receiver on every token and slot write',()=>{
 const heap=make(),base=heap.registerStaticStorage(new Uint8Array(64)),a=heap.bytes(base,8,4),b=heap.bytes(base,16,4);
 const first=heap.token(a),second=heap.token(b),start=heap.token(base);
 let current=a,reads=0;
 const delegate=heap.bindView({get backing(){assert.equal(this,delegate);reads++;return current;}},base);
 assert.equal(heap.token(delegate),first);
 current=b;heap.writePointer(base,0,delegate);assert.equal(heap.readPointer(base,0),b);
 current={};assert.equal(heap.token(delegate),start);
 current=new DataView(base.buffer,8,4);
 Object.defineProperty(current,'byteOffset',{get(){throw Error('observable DataView offset');}});
 assert.throws(()=>heap.token(delegate),/observable DataView offset/);
 assert.equal(reads,4);
 assert.notEqual(first,second);
});
test('token lookup preserves foreign and released owners, malformed pointers and DataView offset access',()=>{
 const heap=make(),foreign=make(),frame=heap.registerStackStorage(new Uint8Array(48)),slice=heap.bytes(frame,8,12);
 assert.throws(()=>foreign.token(slice),/owned allocation/);
 assert.throws(()=>heap.token('bad'),/explicit pointer reference/);
 Object.setPrototypeOf(slice,DataView.prototype);
 assert.throws(()=>heap.token(slice),TypeError);
 Object.defineProperty(slice,'byteOffset',{get(){return 0;}});
 assert.equal(heap.token(slice),heap.token(frame));
 heap.releaseStackStorage(frame);
 assert.throws(()=>heap.token(frame),/has not been freed/);
 assert.throws(()=>heap.token(slice),/has not been freed/);
});
test('an unbound delegate can change backing between locating its owner and measuring its offset',()=>{
 const heap=make(),base=heap.registerStaticStorage(new Uint8Array(new ArrayBuffer(80),8,48));
 const wanted=heap.token(heap.bytes(base,12,4));
 const differentBuffer=new Uint8Array(new ArrayBuffer(64),20,4);
 let reads=0;
 const alias={get backing(){return ++reads===4?differentBuffer:base;}};
 assert.equal(heap.token(alias),wanted);
 assert.equal(reads,4);
});
