import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';

// InitDramaManager4bc160 and its32-byte-entry vector append4bc290.
// The initial temporary and every constructed entry own malloc(0). Growth
// deep-copies only id, integer vector and period; fields18/1c are zeroed anew.
const fail = detail => { throw new Error(`Native pet Drama startup requires ${detail}.`); };
const record = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const signed = value => { if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD'); return value; };
const nil = value => value === null || value === 0;
const table = Object.freeze({ address: 0x5b6824 }), views = new WeakMap();
function rowAt(storage, index) {
  const heap = nativeRuntimeMemoryFor(storage);
  if (!heap) return record(storage?.[index]);
  let context = views.get(storage);
  if (!context) { context = createNativeHeapRecordViews(heap, storage); views.set(storage, context); }
  const offset = index * 32;
  context.pointers.add(offset); context.pointers.add(offset + 8);
  const row = context.record(offset, 32);
  context.embed(row, 'field8', context.record(offset + 8, 12));
  return row;
}
function ints(storage) {
  if (storage instanceof Uint8Array) {
    const heap = nativeRuntimeMemoryFor(storage); if (heap) heap.bytes(storage);
    return new DataView(storage.buffer, storage.byteOffset, storage.byteLength);
  }
  if (Array.isArray(storage) || storage instanceof Int32Array) return storage;
  fail('integer vector backing');
}
function read(storage, i) { const data=ints(storage); return signed(data instanceof DataView ? data.getInt32(i*4,true) : data[i]); }
function write(storage,i,value) { const data=ints(storage); if(data instanceof DataView)data.setInt32(i*4,value,true);else data[i]=value; }

export function createNativePetDramaStartup(actor, world) {
  function call(name,...args) {
    if(typeof world?.[name]!=='function')fail(name);
    const value=world[name].call(world,...args);
    if(value && typeof value.then==='function')fail(`synchronous ${name}`);
    return value;
  }
  const allocate = size => call('allocateNativePetConstruction', size >>> 0);
  const free = pointer => call('freeNativePetConstruction', pointer);
  function constructRows(storage,start,count) {
    if (count === 0) return;
    const heap=nativeRuntimeMemoryFor(storage);
    if(heap)heap.bytes(storage).fill(0,start*32,(start+count)*32);
    else {
      if(!Array.isArray(storage))fail('Drama row allocation');
      for(let i=start;i<start+count;i++)storage[i]={field0:null,field4:0,
        field8:{field0:null,field4:0,field8:0},field14:0,field18:0,field1c:0};
    }
    for(let i=start;i<start+count;i++) {
      const row=rowAt(storage,i), vector=row.field8;
      vector.field0=null;vector.field4=0;vector.field8=0;
      vector.field0=allocate(0); row.field0=table;row.field4=-1;
      vector.field4=0;row.field14=60;
    }
  }
  function copyIntegers(destination,source) {
    const count=signed(source.field4);
    if(count>signed(destination.field8)) {
      const capacity=Math.max(count,Math.max(1,signed(destination.field8)<<1));
      const previous=destination.field0;
      destination.field8=capacity;
      destination.field0=allocate(capacity<<2);
      for(let i=0,n=signed(destination.field4);i<n;i++)write(destination.field0,i,0);
      for(let i=0,n=signed(destination.field4);i<n;i++)write(destination.field0,i,read(previous,i));
      if(!nil(previous))free(previous);
    }
    for(let i=signed(destination.field4);i<count;i++)write(destination.field0,i,0);
    destination.field4=count;
    // Captured source/destination pointers, forward DWORD copies.
    const input=source.field0, output=destination.field0;
    for(let i=0;i<count;i++)write(output,i,read(input,i));
  }
  function destroy(row) {
    if(row.field0?.address!==0x5b6824) {
      call('deletePetStartupDramaEntry',actor,row,row.field0,0);return;
    }
    row.field0=table;const pointer=row.field8.field0;
    if(!nil(pointer)){free(pointer);row.field8.field0=null;}
  }
  function append(vector) {
    const required=(signed(vector.field4)+1)|0;
    if(required>signed(vector.field8)) {
      const capacity=Math.max(required,Math.max(1,signed(vector.field8)<<1));
      const previous=vector.field0;
      vector.field8=capacity;vector.field0=allocate(capacity<<5);
      constructRows(vector.field0,0,signed(vector.field4));
      const count=signed(vector.field4), output=vector.field0;
      for(let i=0;i<count;i++) {
        const source=rowAt(previous,i), destination=rowAt(output,i);
        destination.field4=source.field4;
        copyIntegers(destination.field8,source.field8);
        destination.field14=source.field14;
      }
      for(let i=0,n=signed(vector.field4);i<n;i++)destroy(rowAt(previous,i));
      if(!nil(previous))free(previous);
    }
    const index=signed(vector.field4), output=vector.field0;
    vector.field4=(index+1)|0;
    constructRows(output,index,1);
    return rowAt(output,index);
  }
  function initialize() {
    const temporary={field0:table,field4:-1,field8:{field0:null,field4:0,field8:0},field14:60};
    temporary.field8.field0=allocate(0);
    try {
    const vector=record(record(actor?.execution).field4bc0);
    for(let i=0;i<3;i++) {
      temporary.field8.field4=0;temporary.field14=60;temporary.field4=i;
      const entry=append(vector);entry.field4=temporary.field4;
      copyIntegers(entry.field8,temporary.field8);entry.field14=temporary.field14;
    }
    for(const [index,offset,value] of [[0,0x14,30],[0,0x18,1],[0,0x1c,4],
      [1,0x14,240],[1,0x18,5],[1,0x1c,8],[2,0x14,60],[2,0x18,0],[2,0x1c,1]]) {
      rowAt(vector.field0,index)[`field${offset.toString(16)}`]=value;
    }
    } catch(error) {
      //599958 invokes the completed temporary's destructor on native unwind;
      // ordinary JavaScript contract failures have no fabricated native SEH.
      if(Number.isInteger(error?.nativeCode))destroy(temporary);
      throw error;
    }
    temporary.field0=table;
    if(!nil(temporary.field8.field0))free(temporary.field8.field0);
  }
  //42de20, reached by PetSprite4d067a; count and allocation captured once.
  function destroyVector(vector = record(record(actor?.execution).field4bc0)) {
    const count=signed(vector.field4)>>>0, storage=vector.field0;
    for(let i=0;i<count;i++)destroy(rowAt(storage,i));
    if(!nil(vector.field0)){free(vector.field0);vector.field0=null;}
  }
  return {initialize,append,destroyVector};
}
