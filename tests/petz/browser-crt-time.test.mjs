import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

function fixture(now){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),api=createBrowserCrtTime(heap,{now}),time=heap.registerStaticStorage(new Uint8Array(8).fill(0xa5));return{heap,api,time,stamp:new DataView(heap.bytes(time).buffer,heap.bytes(time).byteOffset,8)};}
test('32-bit time samples once, writes caller storage and wraps modulo 2^32 past the 2038 boundary',()=>{
 let calls=0,milliseconds=1709251199987;const f=fixture(()=>{calls++;return milliseconds;});assert.equal(f.api.nextUnixTime(f.time),1709251199);assert.equal(calls,1);assert.equal(f.stamp.getInt32(0,true),1709251199);assert.equal(f.stamp.getUint32(4,true),0xa5a5a5a5);
 for(const [value,result]of [[-1,-1],[0,0],[2147483647999,2147483647],[2147483648000,-2147483648],[4294967296000,0]]){milliseconds=value;assert.equal(f.api.nextUnixTime(f.time),result);assert.equal(f.stamp.getInt32(0,true),result);}
 milliseconds=NaN;assert.throws(()=>f.api.nextUnixTime(f.time),/milliseconds/);assert.equal(f.stamp.getInt32(0,true),0);
});
test('localtime shares its tm storage, counts leap day and preserves bytes on negative input',()=>{
 const previous=process.env.TZ;process.env.TZ='UTC';try{
  const f=fixture(()=>0),read=p=>Array.from(new Int32Array(f.heap.bytes(p).buffer,f.heap.bytes(p).byteOffset,9));f.stamp.setInt32(0,1709251199,true);const first=f.api.localtime(f.time);assert.deepEqual(read(first),[59,59,23,29,1,124,4,59,0]);
  f.stamp.setInt32(0,0,true);assert.equal(f.api.localtime(f.time),first);assert.deepEqual(read(first),[0,0,0,1,0,70,4,0,0]);f.stamp.setInt32(0,-1,true);assert.equal(f.api.localtime(f.time),null);assert.deepEqual(read(first),[0,0,0,1,0,70,4,0,0]);
 }finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}
});
test('localtime uses the client calendar and follows a daylight-saving transition',()=>{
 const previous=process.env.TZ;process.env.TZ='America/New_York';try{
  const f=fixture(()=>0),read=()=>{const p=f.api.localtime(f.time),b=f.heap.bytes(p);return Array.from(new Int32Array(b.buffer,b.byteOffset,9));};f.stamp.setInt32(0,1710053999,true);assert.deepEqual(read(),[59,59,1,10,2,124,0,69,0]);f.stamp.setInt32(0,1710054000,true);assert.deepEqual(read(),[0,0,3,10,2,124,0,69,1]);
 }finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}
});
