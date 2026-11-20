import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetHistoryReading} from '../../web/petz/native-pet-history-reading.js';
const encode=words=>{const bytes=new Uint8Array(words.length*4),d=new DataView(bytes.buffer);words.forEach((v,i)=>d.setInt32(i*4,v,true));return bytes;};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),calls=[],world={...heap.hostServices,...nativePetSaveInputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),nextUnixTime(arg){assert.equal(arg,null);calls.push('time');return 123;}},api=createNativePetHistoryReading(world),history=api.construct();return{heap,world,api,history,calls};}
test('saved history builds real rows and timestamp vectors before overwriting constructor timestamps',()=>{
 const f=fixture(),input=createNativePetSaveInput(encode([1,0x504c4159,30,2,9,10,2,100,101,1,...Array.from({length:9},(_,i)=>i+2),456]));f.api.read(f.history,input);assert.equal(input.failed,false);assert.equal(input.position,input.length);
 const first=f.heap.readPointer(f.heap.readPointer(f.history,0),0),second=f.heap.readPointer(f.heap.readPointer(f.history,12),0);assert.equal(new DataView(f.heap.bytes(first).buffer,f.heap.bytes(first).byteOffset).getInt32(0,true),0x504c4159);
 assert.deepEqual([...new Int32Array(f.heap.bytes(f.heap.readPointer(first,8)).buffer)],[9,10]);assert.deepEqual([...new Int32Array(f.heap.bytes(f.heap.readPointer(first,20)).buffer)],[100,101]);const raw=f.heap.bytes(second);assert.equal(new DataView(raw.buffer,raw.byteOffset).getInt32(0,true),456);assert.equal(f.calls.length,3);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('timestamp vector growth constructs old-count temporaries, copies old values then frees original storage',()=>{
 const f=fixture(),row=f.api.constructRow(),input=createNativePetSaveInput(encode([1,30,1,77,0]));f.api.readRow(row,input);const vector=f.heap.bytes(row,8,12),old=f.heap.readPointer(vector,0),before=f.calls.length;f.api.resize(vector,4,true);assert.equal(f.calls.length,before+1);assert.notEqual(f.heap.readPointer(vector,0),old);assert.equal(new DataView(f.heap.bytes(f.heap.readPointer(vector,0)).buffer).getInt32(0,true),77);
});

test('timestamp re-expansion zeros every reused row before the first constructor clock',()=>{
 const f=fixture(),row=f.api.constructRow();
 f.api.readRow(row,createNativePetSaveInput(encode([1,30,3,10,20,30,0])));
 f.api.readRow(row,createNativePetSaveInput(encode([1,30,1,77,0])));
 const storage=f.heap.readPointer(row,8),bytes=f.heap.bytes(storage),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let calls=0;
 f.world.nextUnixTime=()=>{assert.equal(data.getInt32(4,true),calls===0?0:123);assert.equal(data.getInt32(8,true),0);calls++;return 123;};
 f.api.readRow(row,createNativePetSaveInput(encode([1,30,3,7,8,9,0])));
 assert.equal(calls,2);assert.equal(f.heap.readPointer(row,8),storage);assert.deepEqual([0,4,8].map(i=>data.getInt32(i,true)),[7,8,9]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
