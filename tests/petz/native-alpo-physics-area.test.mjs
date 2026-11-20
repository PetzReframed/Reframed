import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAlpoPhysicsArea} from '../../web/petz/native-alpo-physics-area.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAlpoPhysicsAreaStackBytes:(_a,n)=>new Uint8Array(n)};
 heap.token(Object.freeze({address:0x5b5a3c})); // Already published by another native constructor.
 const record=(n,p=[])=>{const v=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(n));for(const o of p)v.pointers.add(o);return v.record(0,n);};
 const area=record(0x664,[0x658]),vector=record(12,[0]);vector.field0=world.allocateNativePetConstruction(1);vector.field4=0;vector.field8=0;
 const ledges=[0,1,1].map(flag=>{const r=record(48,[0,4,8]);r.field0={address:0x5b6ffc};r.field4=r;r.field8=r;r.flag29=flag;return r;});
 area.field658=world.allocateNativePetConstruction(12);area.field65c=3;ledges.forEach((r,i)=>heap.pointerWords(area.field658)[i]=r);
 const api=createNativeAlpoPhysicsArea(world),rows=()=>Array.from({length:vector.field4},(_,i)=>{const v=createNativeHeapRecordViews(heap,vector.field0);for(const o of[0,4,8,12])v.pointers.add(i*16+o);return v.record(i*16,16);});return{heap,world,area,vector,ledges,api,rows};}
test('ledge enumeration filters flags, preserves retained rows through growth, and appends on repeat',()=>{const f=setup();f.api.ledges(f.area,f.vector,0,0);assert.deepEqual(f.rows().map(r=>r.fieldc),f.ledges.slice(1));assert.equal(f.vector.field8,2);f.api.ledges(f.area,f.vector,0,1);assert.deepEqual(f.rows().map(r=>r.fieldc),[...f.ledges.slice(1),...f.ledges]);assert.equal(f.vector.field8,8);
 for(const ledge of f.ledges){let cursor=ledge.field4,count=0;while(cursor!==ledge){assert.equal(cursor.fieldc,ledge);assert.equal(cursor.field4.field8,cursor);cursor=cursor.field4;assert.ok(++count<=5);}assert.equal(count,ledge===f.ledges[0]?1:2);}
 for(const row of f.rows())f.api.destroy(row);for(const ledge of f.ledges){assert.equal(ledge.field4,ledge);assert.equal(ledge.field8,ledge);}assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('ledge growth allocation failure leaves original live ring and unwinds temporary reference',()=>{const f=setup();f.api.ledges(f.area,f.vector,0,0);const before=f.rows().map(r=>r.fieldc),allocate=f.world.allocateNativePetConstruction,state={};f.world.allocateNativePetConstruction=n=>n===64?null:allocate(n);f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=()=>{};assert.throws(()=>f.api.ledges(f.area,f.vector,0,1),e=>e.nativeCode===1);assert.deepEqual(f.rows().map(r=>r.fieldc),before);assert.equal(f.vector.field8,4);assert.equal(f.ledges[0].field4,f.ledges[0]);assert.equal(f.heap.stackDiagnostics().frames,0);});
