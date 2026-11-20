import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeDeviceControl} from '../../web/petz/native-device-control.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),raw=heap.hostServices.allocateNativePetConstruction(32),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);const controller=v.record(0,32),world={},api=createNativeDeviceControl(world);return{heap,raw,controller,world,api};}
const rateBits=bits=>{const b=new Uint8Array(4);new DataView(b.buffer).setUint32(0,bits,true);return b;};
test('null controller handle returns before touching rate or requiring a device backend',()=>{const f=fixture();f.controller.field0=null;const before=f.raw.slice();assert.equal(f.api.setRate(f.controller,undefined),0);assert.equal(f.api.command7(f.controller),0);assert.deepEqual(f.raw,before);});
test('rate request captures handle, rounds product at native53-bit precision and publishes only inverted failure state',()=>{
 const f=fixture(),handle={};f.controller.field0=handle;f.controller.fieldc=0xff000001;f.controller.field1c=0x3f800000;
 const input=rateBits(0x3f7fffff);let calls=0;
 f.world.deviceIoControl=(h,code,b,n,out,outN,returned,overlap)=>{assert.equal(h,handle);assert.deepEqual([code,n,out,outN,returned,overlap],[3,4,null,0,null,null]);assert.equal(new DataView(b.buffer).getUint32(0,true),4278189826);calls++;f.controller.field0=null;return 1;};
 assert.equal(f.api.setRate(f.controller,input),0);assert.equal(f.api.readRate(f.controller),1);assert.equal(calls,1);
 f.controller.field0=handle;f.world.deviceIoControl=()=>{new DataView(input.buffer).setUint32(0,0x7fc12345,true);return 0;};
 assert.equal(f.api.setRate(f.controller,input),1);assert.equal(f.controller.field1c>>>0,0x7fc12345);assert.ok(Number.isNaN(f.api.readRate(f.controller)));
});
test('greater-than-one bypasses IOCTL but uses prior status; unordered and negative overflow issue native low-word zero',()=>{
 const f=fixture();f.controller.field0={};f.controller.field4=1;f.controller.fieldc=-1;
 assert.equal(f.api.setRate(f.controller,2),1);assert.equal(f.api.readRate(f.controller),2);
 const words=[];f.world.deviceIoControl=(_h,_c,b)=>{words.push(new DataView(b.buffer).getUint32(0,true));return 0;};
 f.api.setRate(f.controller,NaN);f.api.setRate(f.controller,-Infinity);f.api.setRate(f.controller,-3.4e38);
 assert.deepEqual(words,[0,0,0]);
});
test('command7 passes only captured handle and command, without changing controller fields',()=>{const f=fixture(),h={};f.controller.field0=h;const before=f.raw.slice();f.world.deviceIoControl=(...args)=>{assert.deepEqual(args,[h,7,null,0,null,0,null,null]);return 17;};assert.equal(f.api.command7(f.controller),17);assert.deepEqual(f.raw,before);});
test('driver initialization writes actual output storage and preserves failed-open prefix/debug order',()=>{
 const f=fixture(),h={},events=[];f.world.createFileA=(...args)=>{assert.deepEqual(args,['\\\\.\\MMouse.VxD',0,0,null,1,0x4000000,null]);return h;};
 f.world.deviceIoControl=(handle,code,input,inSize,out,outSize,returned,overlap)=>{assert.equal(handle,h);assert.deepEqual([code,input,inSize,outSize,overlap],[1,null,0,4,null]);assert.equal(returned.length,4);new DataView(out.buffer,out.byteOffset,4).setUint32(0,123,true);return 1;};
 assert.equal(f.api.initialize(f.controller),0);assert.equal(f.controller.field8,123);assert.equal(f.controller.field0,h);
 f.controller.field4=9;f.world.createFileA=()=>-1;let i=0;f.world.getLastError=()=>[0x32,2][i++];f.world.outputDebugStringA=s=>events.push(s);
 assert.equal(f.api.initialize(f.controller),0);assert.equal(f.controller.field0,null);assert.equal(f.controller.field4,9);assert.equal(events.length,2);assert.match(events[0],/not support DeviceIoControl/);assert.match(events[1],/File Not Found/);
});
