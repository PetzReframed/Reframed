import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeBallzDrawOrder} from '../web/native-ballz-draw-order.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {prepareNativeBallzStorage} from '../web/native-ballz-storage.js';
function fixture(z) {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}), raw=heap.hostServices.allocateNativePetConstruction(0xb220), ballz=prepareNativeBallzStorage(heap,raw);
 const points=heap.hostServices.allocateNativePetConstruction(z.length*10), d=new DataView(points.buffer,points.byteOffset,points.byteLength);z.forEach((v,i)=>d.setInt16(i*10+4,v,true));
 ballz.field150=z.length;ballz.field10c0=0;ballz.field9a20.set(z.map((_,i)=>i));ballz.field184={field878:-1,field894:-1,field3230:0,field874:-1};
 const frame={field12c:100,field544:points},stack=new Uint8Array(0x828).fill(0xa5),api=createNativeBallzDrawOrder({getNativeBallzDrawOrderStackBytes:n=>{assert.equal(n,stack.length);return stack;}});
 return {ballz,frame,api,raw,stack};
}
test('actual shared Ballz order uses repeated adjacent tolerance swaps and preserves close-depth order',()=>{
 const f=fixture([0,3,7,7]);f.api.sort(f.ballz,f.frame,4);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[0,1,2,3]);
 f.api.sort(f.ballz,f.frame,0);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[2,3,1,0]);assert.equal(new DataView(f.raw.buffer).getInt32(0x9a20,true),2);
});
test('shading preserves ten-unit hysteresis, inactive extras, and clamps both signs',()=>{
 const f=fixture([-100,100,10,11,-11]);Object.assign(f.ballz.field184,{field878:0,field894:1});f.ballz.field150=4;f.ballz.field10c0=1;f.ballz.field9cc[0]=0;f.ballz.fielda220.fill(123);
 f.api.sort(f.ballz,f.frame,0);assert.deepEqual([...f.ballz.fielda220.slice(0,5)],[-6,6,123,1,123]);assert.deepEqual([...f.ballz.fieldaa20.slice(0,5)],[-100,100,0,11,0]);
 f.ballz.field9cc[0]=1;f.api.sort(f.ballz,f.frame,0);assert.equal(f.ballz.fielda220[4],-1);assert.equal(f.ballz.fieldaa20[4],-11);
});
test('iris constraints exchange shared order and inverse map even when tolerance kept iris ahead',()=>{
 const f=fixture([0,1,2,3]);Object.assign(f.ballz.field184,{field874:2,field8a4:0,field8a0:1,field880:3,flag89d:0,flag89e:0});
 f.api.sort(f.ballz,f.frame,4);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[2,1,0,3]);const d=new DataView(f.stack.buffer);assert.deepEqual([0,1,2,3].map(i=>d.getInt32(0x28+i*4,true)),[2,1,0,3]);
});
test('foot constraints retain original bounded forward passes, not a general sorting shortcut',()=>{
 const f=fixture([0,0,0,0]);Object.assign(f.ballz.field184,{field874:0,field8a4:1,field8a0:2,field880:3,field88c:2,field884:1,field888:0,flag89d:1,flag89e:1});
 f.api.sort(f.ballz,f.frame,0);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[1,3,2,0]);
});

