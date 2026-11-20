import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeBallzLineDrawing} from '../../web/petz/native-ballz-line-drawing.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),frame=record(0x550),points=record(20),flags=record(512),shell=record(8),offset={field0:10,field4:20};
 ballz.field184=model;ballz.field150=2;Object.defineProperty(frame,'field544',{value:points});
 const write=(p,o,v,size=4)=>{const a=heap.bytes(p),d=new DataView(a.buffer,a.byteOffset,a.length);if(size===4)d.setInt32(o,v,true);else if(size===2)d.setInt16(o,v,true);else d.setUint8(o,v);};
 for(const [o,v]of [[0x37d4,0],[0x37d8,1],[0x37e0,100],[0x37e4,50],[0x37e8,18]])write(model,o,v);
 write(frame,0x144,100,2);write(frame,0x146,3,2);write(points,10,4,2);write(points,12,5,2);
 world.getShell=()=>shell;world.getNativeBallzLineDrawingStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const api=createNativeBallzLineDrawing(world);return {heap,world,ballz,model,frame,flags,shell,write,api,run:()=>api.line({},ballz,{},null,frame,0,offset),list:()=>api.lines({},ballz,{},null,frame,flags,0,offset)};
}
test('native line endpoints use minus-one origin, diameters cap at127 and percentages truncate',()=>{
 const f=fixture();f.ballz.fielda220[0]=5;f.ballz.fielda220[1]=6;let seen;
 f.world.drawNativeSurfaceLine4684a0=(surface,p)=>{seen=[p.field1c,p.field20,p.field24,p.field28,p.field2c,p.field30,p.field4];};f.run();assert.deepEqual(seen,[9,19,13,24,127,2,19]);
});
test('reverse traversal marks skipped inactive line, but not a line whose raster throws',()=>{
 const f=fixture();f.write(f.model,0x87d4,1);f.write(f.model,0x87d8,0,1);f.world.drawNativeSurfaceLine4684a0=()=>{throw new Error('raster failure');};assert.throws(f.list,/raster failure/);assert.equal(f.heap.bytes(f.flags)[0],0);
 f.write(f.frame,0x144,0,2);f.list();assert.equal(f.heap.bytes(f.flags)[0],1);
});
test('both endpoint drawn flags are required by deferred-line flag; shell disable returns before list reads',()=>{
 const f=fixture();f.write(f.model,0x87d4,1);f.write(f.model,0x87d8,0,1);f.write(f.model,0x37f8,1,1);f.list();assert.equal(f.heap.bytes(f.flags)[0],0);
 f.write(f.ballz,0x9014,1,1);f.write(f.ballz,0x9015,1,1);let calls=0;f.world.drawNativeSurfaceLine4684a0=()=>calls++;f.list();assert.equal(calls,1);assert.equal(f.heap.bytes(f.flags)[0],1);
 f.write(f.shell,5,1,1);f.ballz.field184=null;f.list();
});
test('492360 updates live texture band/shade, preserving non-color parameters',()=>{
 const f=fixture(),texture=f.heap.hostServices.allocateNativePetConstruction(0x144),d=new DataView(texture.buffer);f.write(texture,0x11c,1,1);f.write(texture,0x120,-1);
 f.api.recolor(texture,137);assert.equal(d.getInt32(0x140,true),12);assert.equal(d.getInt32(0x13c,true),7);assert.equal(d.getInt32(0x120,true),-1);
 f.write(texture,0x11c,0,1);f.api.recolor(texture,137);assert.equal(d.getInt32(0x140,true),0);f.api.recolor(texture,150);assert.equal(d.getInt32(0x140,true),-1);assert.equal(d.getInt32(0x13c,true),-1);
});

test('Bunny ear connector inherits fixed-colour texture from first endpoint33, but loses it at former palette185',()=>{
 const f=fixture(),texture=f.world.allocateNativePetConstruction(0x144);f.ballz.field10dc=f.world.allocateNativePetConstruction(8);f.heap.writePointer(f.ballz.field10dc,0,texture);f.write(texture,0x11c,0,1);f.write(texture,0x120,-1);f.write(f.model,0x37e8,-1);
 let seen;f.world.drawNativeSurfaceLine4684a0=(_surface,pen)=>{seen={color:pen.field4,texture:f.heap.readPointer(pen,0x10)};};
 for(const [color,shade,expected]of[[33,0,33],[33,-20,30],[33,20,39],[185,0,185]]){
  f.write(f.model,0xd7d4,color);f.ballz.fielda220[0]=shade;f.ballz.fielda220[1]=shade;f.run();
  assert.equal(seen.color,expected);assert.equal(seen.texture,color===185?null:texture);
  if(color===33)assert.equal(new DataView(texture.buffer,texture.byteOffset,texture.byteLength).getInt32(0x140,true),0,'mode0 keeps original bitmap colours');
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
