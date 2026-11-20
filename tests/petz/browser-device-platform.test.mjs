import test from 'node:test';import assert from 'node:assert/strict';
import {createBrowserDevicePlatform} from '../../web/petz/browser-device-platform.js';
import {createNativeDeviceControl} from '../../web/petz/native-device-control.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
test('real native MMouse initializer observes unsupported browser namespace and retains no handle',()=>{
 const messages=[],platform=createBrowserDevicePlatform({debug:m=>messages.push(m)}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0x20),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const owner=views.record(0,0x20);owner.field4=7;
 const api=createNativeDeviceControl(platform.hostServices);assert.equal(api.initialize(owner,0),0);assert.equal(owner.field0,null);assert.equal(owner.field4,7);assert.equal(platform.hostServices.getLastError(),50);assert.equal(messages.length,1);assert.match(messages[0],/not support DeviceIoControl/);assert.equal(api.setRate(owner,.5),0);assert.equal(api.command7(owner),0);assert.throws(()=>platform.hostServices.deviceIoControl({}),/no acquired device handles/);
});
test('ordinary file requests retain explicit filesystem ownership and set the shared slot only through it',()=>{const calls=[],handle={},lastError={value:0},p=createBrowserDevicePlatform({fallback:{createFileA:(...a)=>{calls.push(a);lastError.value=2;return handle;}},lastError});assert.equal(p.hostServices.createFileA('\\\\.\\MMouse.VxD',0,0,null,1,0x4000000,null),0xffffffff);assert.equal(lastError.value,50);assert.equal(p.hostServices.createFileA('C:\\Petz\\data.bin',1,0,null,3,0,null),handle);assert.deepEqual(calls[0],['C:\\Petz\\data.bin',1,0,null,3,0,null]);assert.equal(p.hostServices.getLastError(),2);});
