import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeCarpetSceneQuery} from '../../web/petz/native-carpet-scene-query.js';
const data=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
function fixture(count=2,existing=0){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],sizes=[],error={},diagnostics=[];
 const world={...heap.hostServices,getNativeCarpetStackBytes:(_owner,n)=>{const b=new Uint8Array(n).fill(0xa5);frames.push(b);return b;},getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:(...args)=>diagnostics.push(args)};
 const alloc=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;
 const record=(n,pointers=[])=>{const raw=alloc(n);heap.bytes(raw).fill(0);const v=createNativeHeapRecordViews(heap,raw);for(const p of pointers)v.pointers.add(p);return{raw,view:v.record(0,n)};};
 const host=record(0x11c,[0x110]),output=record(12,[0]),actors=Array.from({length:count+existing+1},()=>alloc(4));
 host.view.field110=alloc(Math.max(1,count*4));host.view.field114=count;host.view.field118=count;
 for(let i=0;i<count;i++)heap.writePointer(host.view.field110,i*4,actors[i]);
 output.view.field0=alloc(Math.max(1,existing*4));output.view.field4=output.view.field8=existing;
 for(let i=0;i<existing;i++)heap.writePointer(output.view.field0,i*4,actors[count+i]);
 world.allocateNativePetConstruction=n=>{sizes.push(n);return alloc(n);};
 world.invokeNativeSceneCandidatePredicate=(_p,_t,slot,actor)=>{assert.equal(slot,0xc);assert.equal(heap.stackDiagnostics().frames,1);return actor;};
 const predicate={field0:{custom:true}},query=flags=>createNativeCarpetSceneQuery(world).query(host.view,output.view,predicate,flags);
 const values=()=>Array.from({length:output.view.field4},(_,i)=>heap.readPointer(output.view.field0,i*4));
 const close=()=>{free(output.view.field0);free(output.raw);free(host.view.field110);free(host.raw);for(const actor of actors)free(actor);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(heap.diagnostics().heapAllocations,0);};
 return{heap,world,frames,sizes,error,diagnostics,host:host.view,out:output.view,actors,alloc,free,query,values,close};
}
test('actual Host snapshot appends borrowed actors using a native 16-byte frame and retains normal retired token',()=>{
 const f=fixture(2,1);assert.equal(f.query(0),2);assert.deepEqual(f.values(),[f.actors[2],f.actors[0],f.actors[1]]);assert.deepEqual(f.frames.map(b=>b.length),[16]);assert.equal(data(f.frames[0]).getInt32(0,true),1);assert.notEqual(data(f.frames[0]).getUint32(4,true),0);assert.deepEqual(f.sizes,[1,8,12]);for(const actor of f.actors)assert.equal(f.heap.bytes(actor).length,4);f.close();
});
test('reset flag clears only logical output before enumeration and reports the new count',()=>{const f=fixture(2,1);assert.equal(f.query(16),2);assert.deepEqual(f.values(),f.actors.slice(0,2));assert.equal(data(f.frames[0]).getInt32(0,true),0);f.close();});
test('typed predicate failure clears the temporary pointer and leaves output and borrowed actors intact',()=>{
 const f=fixture(2,1),error={nativeCode:29};f.world.invokeNativeSceneCandidatePredicate=()=>{throw error;};assert.throws(()=>f.query(),e=>e===error);assert.equal(data(f.frames[0]).getUint32(4,true),0);assert.deepEqual(f.values(),[f.actors[2]]);f.close();
});
test('initial zero-sized calloc failure reports size zero but requests one byte and retires automatic storage',()=>{
 const f=fixture();f.world.allocateNativePetConstruction=n=>{assert.equal(n,1);return null;};assert.throws(()=>f.query(),e=>e.nativeCode===1);assert.deepEqual(f.error,{parameter:'0',code:1});assert.deepEqual(f.diagnostics,[[0x63ac58,0x640a98,0x16f,1]]);assert.equal(data(f.frames[0]).getUint32(4,true),0);f.close();
});
test('failed output reservation preserves old backing/count and unwinds only the temporary vector',()=>{
 const f=fixture(2,1),old=f.out.field0;let calls=0;f.world.allocateNativePetConstruction=n=>++calls===3?null:f.alloc(n);assert.throws(()=>f.query(),e=>e.nativeCode===1);assert.equal(f.out.field0,old);assert.equal(f.out.field4,1);assert.equal(f.out.field8,3);assert.equal(data(f.frames[0]).getUint32(4,true),0);assert.deepEqual(f.values(),[f.actors[2]]);f.close();
});
test('fallback growth owns its exact 8-byte frame and appends the actor captured before allocation callbacks',()=>{
 const f=fixture(1);let calls=0;f.world.allocateNativePetConstruction=n=>{calls++;if(calls===3)f.out.field8=0;if(calls===4){assert.equal(f.heap.stackDiagnostics().frames,1);const token=data(f.frames[0]).getUint32(4,true),backing=f.heap.resolvePointer(token);f.heap.writePointer(backing,0,f.actors[1]);}return f.alloc(n);};
 assert.equal(f.query(),1);assert.deepEqual(f.values(),[f.actors[0]]);assert.deepEqual(f.frames.map(b=>b.length),[16,8]);assert.equal(data(f.frames[1]).getInt32(0,true),1);assert.equal(data(f.frames[1]).getInt32(4,true),0);f.close();
});
test('normal final free retires EH ownership before a native failure and never frees its pointer twice',()=>{
 const f=fixture(0),error={nativeCode:31};let frees=0;f.world.freeNativePetConstruction=p=>{frees++;f.free(p);throw error;};assert.throws(()=>f.query(),e=>e===error);assert.equal(frees,1);assert.notEqual(data(f.frames[0]).getUint32(4,true),0);f.close();
});
test('foreign predicate failure preserves native frame and vector for failure diagnostics',()=>{
 const f=fixture(),error=Error('foreign');f.world.invokeNativeSceneCandidatePredicate=()=>{throw error;};assert.throws(()=>f.query(),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,1);assert.notEqual(data(f.frames[0]).getUint32(4,true),0);
});
