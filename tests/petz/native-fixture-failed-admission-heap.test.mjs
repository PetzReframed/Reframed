import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {captureFixtureFailedAdmissionHeap} from './native-fixture-failed-admission-heap.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),queue={shutdownFlags:0},world={...heap.hostServices,getNativeResourceLibraryModuleQueue:()=>queue,registerNativeExitHandler:()=>{},freeLibrary:()=>true},api=createNativeModuleUnloading(world);api.initialize();return{heap,queue,world,api};}
test('actual original first append and flush retain exactly one DWORD; existing capacity needs no allowance',()=>{
 const f=fixture(),before=captureFixtureFailedAdmissionHeap(f.heap,f.queue),old=f.queue.field0;
 f.api.append(()=>({}));f.api.flush();assert.throws(()=>f.heap.bytes(old),/freed/);assert.deepEqual(before.verify(),{retainedQueueBytes:4});
 const warm=captureFixtureFailedAdmissionHeap(f.heap,f.queue),same=f.queue.field0;f.api.append(()=>({}));f.api.flush();assert.equal(f.queue.field0,same);assert.deepEqual(warm.verify(),{retainedQueueBytes:0});f.api.destroy();assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('unrelated four-byte allocation is not accepted as queue capacity',()=>{
 const f=fixture(),before=captureFixtureFailedAdmissionHeap(f.heap,f.queue),leak=f.world.allocateNativePetConstruction(4);
 assert.throws(()=>before.verify(),/non-queue bytes/);f.world.freeNativePetConstruction(leak);f.api.destroy();
});
test('real queue growth plus another retained owner still fails exact totals',()=>{
 const f=fixture(),before=captureFixtureFailedAdmissionHeap(f.heap,f.queue);f.api.append(()=>({}));f.api.flush();const leak=f.world.allocateNativePetConstruction(4);
 assert.throws(()=>before.verify(),/non-queue bytes/);f.world.freeNativePetConstruction(leak);f.api.destroy();
});
test('replaced queue with unfreed old backing cannot consume the allowance',()=>{
 const f=fixture(),before=captureFixtureFailedAdmissionHeap(f.heap,f.queue),old=f.queue.field0;
 f.queue.field0=f.world.allocateNativePetConstruction(4);f.queue.field8=1;
 assert.throws(()=>before.verify(),/previous queue backing/);f.world.freeNativePetConstruction(old);f.api.destroy();
});
test('multiple queued modules and unflushed activity are outside the one-admission allowance',()=>{
 const f=fixture(),before=captureFixtureFailedAdmissionHeap(f.heap,f.queue);f.api.append(()=>({}));assert.throws(()=>before.verify(),/completed its deferred unload/);
 f.api.append(()=>({}));f.api.flush();assert.throws(()=>before.verify(),/exactly one queue slot/);f.api.destroy();
});
test('capacity scalar mutation without matching backing fails',()=>{
 const f=fixture(),before=captureFixtureFailedAdmissionHeap(f.heap,f.queue);f.queue.field8=1;assert.throws(()=>before.verify(),/unchanged backing/);f.queue.field8=0;f.api.destroy();
});
