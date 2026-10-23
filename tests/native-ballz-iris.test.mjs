import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeBallzIris} from '../web/native-ballz-iris.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeBallzIrisStackBytes:n=>new Uint8Array(n).fill(0xa5)},alloc=n=>world.allocateNativePetConstruction(n),view=(p,n,ptrs=[])=>{const v=createNativeHeapRecordViews(heap,p);for(const o of ptrs)v.pointers.add(o);return v.record(0,n);},data=p=>{const b=heap.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 const model=alloc(0x20000),ballz=view(alloc(0x200),0x200,[0x184]),state=alloc(0x100),frame=view(alloc(0x548),0x548,[0x544]),parent=view(alloc(64),64),points=alloc(40);
 ballz.field184=model;ballz.field150=4;frame.field544=points;for(const [o,v] of [[0x8a0,0],[0x8a4,1],[0x8a8,2],[0x8ac,3],[0xd7dc,23],[0xe7dc,24]])if(Number.isInteger(o))data(model).setInt32(o,v,true);
 data(model).setInt32(0xefdc,-1,true);data(model).setInt32(0x35c0,31,true);data(frame).setInt16(0x148,2,true);Object.assign(parent,{field20:10,field24:20,field28:30,field2c:40});
 const calls=[];world.drawNativeSurfaceCircle467500=(_s,p)=>calls.push({pen:p,color:p.field4,mode:p.field1c,parent:p.field3c,rect:[p.field20,p.field24,p.field28,p.field2c],closure:p.field38,angle:p.field34});
 const draw=()=>createNativeBallzIris(world).draw({},ballz,{},frame,state,0,parent,10,{field0:20,field4:30});return {heap,world,model,ballz,state,frame,parent,points,data,calls,draw};
}
test('open iris clamps animated offset and publishes original parent without eyelid draw',()=>{
 const f=fixture();f.data(f.points).setInt16(20,30,true);f.data(f.points).setInt16(22,40,true);f.draw();assert.equal(f.calls.length,1);assert.deepEqual(f.calls[0].rect,[24,36,28,40]);assert.equal(f.calls[0].parent,f.parent);assert.equal(f.calls[0].color,23);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('closed iris reuses actual pen and reloads parent rectangle and model after iris draw',()=>{
 const f=fixture();f.data(f.state).setInt32(0x70,50,true);const original=f.world.drawNativeSurfaceCircle467500;f.world.drawNativeSurfaceCircle467500=(s,p)=>{original(s,p);if(f.calls.length===1){f.parent.field20=13;f.data(f.model).setInt32(0x35c0,44,true);}};f.draw();assert.equal(f.calls.length,2);assert.equal(f.calls[0].pen,f.calls[1].pen);assert.equal(f.calls[1].mode,-4);assert.equal(f.calls[1].color,44);assert.equal(f.calls[1].parent,null);assert.deepEqual(f.calls[1].rect,[13,20,30,40]);assert.equal(f.calls[1].closure,10);assert.equal(f.calls[1].angle,0);
});
test('host renderer failure retains reached local pen and scratch ownership',()=>{const f=fixture();f.world.drawNativeSurfaceCircle467500=()=>{throw Error('renderer');};assert.throws(f.draw,/renderer/);assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:0xac});});


test('eyelid row count is captured pixel height, not percent or a callback-mutated rectangle',()=>{
 for(const [extent,closure,expected] of [[14,100,14],[20,50,10],[42,25,10]]){
  const f=fixture();f.parent.field2c=20+extent;f.data(f.state).setInt32(0x70,closure,true);
  const record=f.world.drawNativeSurfaceCircle467500;f.world.drawNativeSurfaceCircle467500=(surface,pen)=>{record(surface,pen);if(f.calls.length===1)f.parent.field2c=120;};
  f.draw();assert.equal(f.calls[1].closure,expected);assert.equal(f.calls[1].rect[3],120);
 }
});
