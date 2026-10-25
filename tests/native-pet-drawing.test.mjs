import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetDrawing} from '../web/native-pet-drawing.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,createNativeActorRetainedStorage} from '../web/native-actor-storage.js';
import {constructNativeSpriteReference} from '../web/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},allocate=world.allocateNativePetConstruction;
 const raw=allocate(0x4be4);raw.fill(0);const actor=createNativeActorStorage(heap,raw,'pet'),s=actor.execution;s.field0={address:0x5b7e28};
 const c=createNativeHeapRecordViews(heap,raw);for(const n of [0x160,0x16c,0x194,0x1a0])c.pointers.add(n);
 const region=(offset,width,values)=>{const v=c.record(offset,12);v.field0=allocate(Math.max(1,values.length*4));v.field4=values.length*4/width;v.field8=v.field4;const p=heap.bytes(v.field0),d=new DataView(p.buffer,p.byteOffset,p.length);values.forEach((n,i)=>d.setInt32(i*4,n,true));return v;};
 return {heap,world,actor,s,raw,region,api:createNativePetDrawing(world),allocate};
}
test('Pet draw suppression is exact; live bounds and BallState reach real draw boundary without clip substitution',()=>{
 const f=fixture(),clip={},bounds={},surface={},ballz={};f.s.field3080=ballz;f.s.field3d04=14;
 f.api.invoke(f.actor,f.s.field0,0x74,clip,bounds,surface,0);
 f.s.flag4918=1;assert.throws(()=>f.api.invoke(f.actor,f.s.field0,0x74,clip,bounds,surface,0),/actual Ballz receiver/);
 let seen;f.world.drawNativeBallz459140=(actor,node,destination,rectangle,state)=>{seen=[actor,node,destination,rectangle];state.field0=72;return 123;};
 assert.equal(f.api.invoke(f.actor,f.s.field0,0x74,clip,bounds,surface,9),123);
 assert.deepEqual(seen,[f.actor,ballz,surface,bounds]);assert.equal(f.s.field31b8,72);
});
test('AfterDraw copies rectangle and area vectors, retires current counts/bounds, and preserves delegate ownership',()=>{
 const f=fixture();f.region(0x160,16,[1,2,3,4,5,6,7,8]);f.region(0x16c,4,[21,22]);const rectangles=f.region(0x194,16,[99,98,97,96]),areas=f.region(0x1a0,4,[]),old=rectangles.field0;
 Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40,field178:7,field17c:1,field180:2,field184:3,field188:4,flag137:1,flag13c:1});
 f.api.afterDrawRegions(f.actor);
 assert.deepEqual([f.s.field150,f.s.field154,f.s.field158,f.s.field15c],[10,20,30,40]);
 assert.deepEqual([...new Int32Array(f.heap.bytes(rectangles.field0).buffer)],[1,2,3,4,5,6,7,8]);assert.equal(areas.field4,2);
 assert.deepEqual([f.s.field164,f.s.field170,f.s.field17c,f.s.field180,f.s.field184,f.s.field188],[0,0,0,0,0,0]);assert.equal(f.s.flag137,0);assert.equal(f.s.flag13c,0);
 const d=new DataView(f.raw.buffer);assert.deepEqual([0x1ac,0x1b0,0x1b4,0x1b8,0x1bc].map(n=>d.getInt32(n,true)),[7,1,2,3,4]);assert.throws(()=>f.heap.bytes(old),/freed/);
});
test('AfterDraw failure retains native capacity publication and preceding flags/rectangle stores',()=>{
 const f=fixture();f.region(0x160,16,[1,2,3,4]);const dst=f.region(0x194,16,[]),old=dst.field0;f.s.flag137=1;f.s.field140=17;
 const error={};f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.api.afterDrawRegions(f.actor),e=>e.nativeCode===1);assert.equal(dst.field8,1);assert.equal(dst.field0,old);assert.equal(f.s.field150,17);assert.equal(f.s.flag137,0);assert.equal(f.s.field164,1);
});
test('completion performs actual BallState advance only after region retirement',()=>{
 const f=fixture();for(const n of [0x160,0x194])f.region(n,16,[]);for(const n of [0x16c,0x1a0])f.region(n,4,[]);
 for(const offset of [0x3168,0x329c]){const retained=createNativeActorRetainedStorage(f.heap,f.allocate(28));retained.field0=f.allocate(1);retained.field4=0;retained.field8=0;constructNativeSpriteReference(retained.fieldc);f.s['field'+offset.toString(16)]=retained;}
 f.s.field31bc=20;f.s.field31b8=91;f.api.invoke(f.actor,f.s.field0,0x50);
 assert.equal(f.s.field3084,91);assert.equal(f.s.field3088,20);assert.equal(f.s.field31bc,21);assert.equal(f.s.flag2d49,1);
});

import {createNativeAdoptionDoorDrawing} from '../web/native-adoption-door-drawing.js';
test('Door child Pet wrapper passes actual live bounds through inherited70 and Pet74',()=>{const f=fixture(),destination={};f.s.field3080={};f.s.field140=13;f.s.field144=17;f.s.field148=31;f.s.field14c=43;let reached=false;f.world.drawNativeBallz459140=(actor,node,out,bounds)=>{reached=true;assert.equal(actor,f.actor);assert.equal(out,destination);assert.deepEqual([bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],[13,17,31,43]);bounds.field0=19;};createNativeAdoptionDoorDrawing(f.world).invoke(f.actor,f.s.field0,0x70,destination,0);assert.equal(reached,true);assert.equal(f.s.field140,19);});
