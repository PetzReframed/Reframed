import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

const make=()=>createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
test('snapshot probes neither issue pointer numbers nor retain freed allocations',()=>{
 const memory=make(),other=make(),host=memory.hostServices;
 const raw=host.allocateNativePetConstruction(128),untouched=host.allocateNativePetConstruction(16);
 assert.deepEqual(memory.heldPointerTokens(raw,8,16),[]);
 const a=memory.token(memory.bytes(raw,24,4));
 memory.token(memory.bytes(raw,25,4));
 const b=memory.token(memory.bytes(raw,8,4));
 assert.equal(a,0x80000000);
 const read=()=>memory.heldPointerTokens(raw,8,16);
 assert.deepEqual(read(),[a,b]);
 assert.deepEqual(other.heldPointerTokens(raw,8,16),[]);
 assert.deepEqual(memory.heldPointerTokens(untouched,8,16),[]);
 assert.equal(memory.token(untouched),b+1);
 host.freeNativePetConstruction(raw);
 assert.deepEqual(read(),[]);
});

test('draw storage tracks current holds and refuses released and foreign allocations',()=>{
 const heap=make(),guard=heap.createDrawStorageGuard();
 const a=heap.hostServices.allocateNativePetConstruction(24),other=make();
 const link={field4:null,field8:null,fieldc:null};
 assert.equal(guard.add(other.registerStaticStorage(new Uint8Array(16))),false);
 assert.equal(guard.add(heap.bytes(a,4,4)),false);
 heap.writePointer(a,0,link);
 assert.equal(guard.add(a),true);
 assert.equal(guard.stable(),false);
 heap.writePointer(a,4,link);heap.writePointer(a,0,null);
 assert.equal(guard.stable(),false);
 heap.writePointer(a,4,null);
 assert.equal(guard.stable(),true);
 heap.hostServices.freeNativePetConstruction(a);
 assert.equal(guard.stable(),false);
 assert.equal(heap.createDrawStorageGuard().add(a),false);
});

test('gameplay snapshots decline inputs whose length can change after learning',()=>{
 const heap=make();
 for(const Type of [ArrayBuffer,SharedArrayBuffer]){
  const buffer=new Type(16,{maxByteLength:32});
  if(!buffer.resizable&&!buffer.growable)continue;
  const raw=new Uint8Array(buffer),guard=heap.createDrawStorageGuard();
  assert.equal(guard.add(raw,true),false);
  heap.registerStaticStorage(raw);
  assert.equal(guard.add(raw,false),false);
 }
});

test('a loose draw input must remain unregistered and heap access must stay direct',()=>{
 const heap=make(),guard=heap.createDrawStorageGuard(),raw=new Uint8Array(16);
 assert.equal(guard.add(raw,true),true);
 assert.equal(guard.stable(),true);
 const write=heap.writePointer;
 heap.writePointer=(...args)=>write(...args);
 assert.equal(guard.stable(),false);
 heap.writePointer=write;
 assert.equal(guard.stable(),true);
 heap.registerStaticStorage(raw);
 assert.equal(guard.stable(),false);
});

test('a snapshot follows a reallocated handle without changing locks or the last error',()=>{
 const memory=make(),host=memory.hostServices;
 const movable=host.globalAlloc(2,16),fixed=host.globalAlloc(0,16);
 const first=host.globalLock(movable);
 host.globalLock({});
 const last=host.getLastError();
 assert.equal(last,6);
 assert.equal(memory.peekMovableBlock(movable),first);
 assert.equal(memory.peekMovableBlock(movable,true),null);
 assert.equal(memory.peekMovableBlock(fixed),null);
 assert.equal(memory.diagnostics().globalLocks,1);
 assert.equal(host.getLastError(),last);
 host.globalUnlock(movable);
 assert.equal(memory.peekMovableBlock(movable,true),first);
 assert.equal(host.globalReAlloc(movable,32,2),movable);
 const next=memory.peekMovableBlock(movable,true);
 assert.notEqual(next,first);
 assert.equal(next.length,32);
 assert.equal(memory.diagnostics().globalLocks,0);
 host.globalFree(movable);
 assert.equal(memory.peekMovableBlock(movable),null);
 assert.equal(host.getLastError(),0);
});