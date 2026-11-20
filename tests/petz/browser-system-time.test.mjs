import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserSystemTime,createBrowserPerformanceCounter} from '../../web/shared/browser-system-time.js';
test('GetLocalTime samples once, writes local SYSTEMTIME and respects the output view',()=>{
 const date=new Date(2024,1,29,23,59,58,987);let calls=0;const api=createBrowserSystemTime({now:()=>{calls++;return date.getTime();}}),buffer=new Uint8Array(20).fill(0xa5);
 api.getLocalTime(buffer.subarray(2,18));const d=new DataView(buffer.buffer,2,16);
 assert.deepEqual(Array.from({length:8},(_,i)=>d.getUint16(i*2,true)),[2024,2,date.getDay(),29,23,59,58,987]);assert.equal(calls,1);assert.deepEqual([...buffer.slice(0,2),...buffer.slice(18)],[165,165,165,165]);
});
test('invalid clock output does not partially mutate SYSTEMTIME',()=>{
 const bytes=new Uint8Array(16).fill(0xa5);for(const value of [NaN,Infinity,1e30,Promise.resolve(0)]){assert.throws(()=>createBrowserSystemTime({now:()=>value}).getLocalTime(bytes));assert.ok(bytes.every(x=>x===0xa5));}
});


test('GetSystemTime samples the same injected clock once and writes UTC calendar fields',()=>{
 let calls=0;const bytes=new Uint8Array(20).fill(0xa5),api=createBrowserSystemTime({now:()=>{calls++;return Date.UTC(2026,9,23,17,18,19,20);}});
 api.getSystemTime(bytes);assert.equal(calls,1);assert.deepEqual([...new Uint16Array(bytes.buffer,0,8)],[2026,10,5,23,17,18,19,20]);assert.deepEqual([...bytes.subarray(16)],[165,165,165,165]);
});


test('performance counter writes full little-endian monotonic microseconds with DWORD rollover',()=>{const bytes=new Uint8Array(12).fill(0xa5),api=createBrowserPerformanceCounter({now:()=>4294967.297});assert.equal(api.queryPerformanceCounter(bytes.subarray(2,10)),true);const d=new DataView(bytes.buffer,2,8);assert.equal(d.getUint32(0,true),1);assert.equal(d.getUint32(4,true),1);assert.deepEqual([...bytes.subarray(0,2),...bytes.subarray(10)],[165,165,165,165]);});
