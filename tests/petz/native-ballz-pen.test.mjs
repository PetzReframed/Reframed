import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeBallzPen} from '../../web/petz/native-ballz-pen.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeBallzPenStackBytes:n=>new Uint8Array(n).fill(0xa5)},alloc=world.allocateNativePetConstruction,record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),pen=record(64),state=record(0x134),texture=record(0x144),points=alloc(10),frame={field544:points};ballz.field184=model;ballz.field150=1;ballz.field10dc=alloc(4);pen.field4=18;
 const raw=heap.bytes(ballz),d=new DataView(raw.buffer,raw.byteOffset,raw.length);for(let j=0;j<9;j++)d.setInt32(0x10f8+j*4,j%4===0?256:0,true);
 return {heap,world,ballz,model,pen,state,texture,points,frame,d,api:createNativeBallzPen(world),run:()=>createNativeBallzPen(world).prepare({},ballz,pen,state,frame,0)};
}
test('no texture clears only original three fields, retaining prior orientation pointer cell',()=>{
 const f=fixture();f.pen.field30=0x1234;f.pen.field10=9;f.pen.field14=19;f.pen.flag18=1;f.run();assert.deepEqual([f.pen.field10,f.pen.field14,f.pen.flag18,f.pen.field30],[0,0,0,0x1234]);
});
test('nonrotating texture updates actual band metadata and clears orientation pointer',()=>{
 const f=fixture();f.heap.writePointer(f.ballz.field10dc,0,f.texture);f.texture.flag11c=1;f.texture.field120=-1;f.pen.field30=17;f.run();assert.equal(f.heap.readPointer(f.pen,0x10),f.texture);assert.equal(f.texture.field13c,8);assert.equal(f.pen.field14,0);assert.equal(f.pen.field30,0);
});
test('rotating texture accumulates angles, copies basis and publishes live Ballz orientation address',()=>{
 const f=fixture();f.heap.writePointer(f.ballz.field10dc,0,f.texture);f.texture.flag11c=1;f.texture.field120=-1;f.heap.bytes(f.model)[0x8e0]=1;f.points[7]=32;
 f.run();assert.equal(f.d.getInt32(0x10e8,true),32);assert.equal(f.d.getInt32(0x10f0,true),32);const output=f.heap.readPointer(f.pen,0x30);assert.equal(output.field0,32);output.field4=7;assert.equal(f.d.getInt32(0x10f4,true),7);
 f.run();assert.equal(f.d.getInt32(0x10e8,true),0);assert.equal(f.d.getInt32(0x10f0,true),32);assert.equal(f.d.getInt32(0x10f4,true),7);
});

test('fixed-colour Bunny ear texture survives colour33 and its shade band; former palette185 disables it',()=>{
 const f=fixture();f.heap.writePointer(f.ballz.field10dc,0,f.texture);f.texture.flag11c=0;f.texture.field120=-1;
 for(const color of[30,33,39,185,33]){
  f.pen.field4=color;f.run();
  if(color===185){assert.equal(f.heap.readPointer(f.pen,0x10),null);assert.equal(f.pen.field14,0);}
  else{assert.equal(f.heap.readPointer(f.pen,0x10),f.texture);assert.equal(f.texture.field140,0,'mode0 retains the bitmap colours');assert.equal(f.texture.field13c,(color-10)%10);}
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
