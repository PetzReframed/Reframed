import test from 'node:test';import assert from 'node:assert/strict';
test('whisker raster preserves aliased palette reads and a partial last pixel on failure',()=>{
 const f=setup(),surface=f.view(f.alloc(0xac),0xac,[0,0x94]),pixels=f.alloc(15);
 Object.assign(surface,{field0:{address:0x5aa34c},fieldc:0,field10:0,field14:6,field18:1,field1c:18,field94:pixels});
 const palette=pixels;palette.set([3,5,7],4);f.world.global662cd8=palette;
 f.api.raster(surface,{field0:0,field4:0},{field0:3,field4:0},1);
 assert.deepEqual([...pixels.slice(0,12)],[3,5,7,3,5,7,5,7,5,5,7,5]);
 const short=f.alloc(17);surface.field94=short;
 assert.throws(()=>f.api.raster(surface,{field0:4,field4:0},{field0:5,field4:0},1),RangeError);
 assert.deepEqual([...short.slice(12)],[5,7,5,5,7]);
});

test('diagonal whiskers advance DIB addresses across octants without multiplying each pixel',()=>{
 const f=setup(),surface=f.view(f.alloc(0xac),0xac,[0,0x94]),stride=105;
 const pixels=f.alloc(stride*35),palette=f.alloc(1024),ink=[53,97,181];
 Object.assign(surface,{field0:{address:0x5aa34c},fieldc:0,field10:0,field14:34,field18:35,field1c:stride,field94:pixels});
 palette.set(ink,20);f.world.global662cd8=palette;
 for(const [dx,dy] of [[13,5],[5,13],[-13,5],[-5,13],[13,-5],[5,-13],[-13,-5],[-5,-13]]){
  const expected=pixels.slice();expected.fill(0x71);pixels.fill(0x71);
  const steps=Math.max(Math.abs(dx),Math.abs(dy));
  for(let n=0;n<=steps;n++){
   const x=16+Math.sign(dx)*Math.round(n*Math.abs(dx)/steps),y=16+Math.sign(dy)*Math.round(n*Math.abs(dy)/steps);
   expected.set(ink,(34-y)*stride+x*3);
  }
  const imul=Math.imul;let rowProducts=0;
  Math.imul=(a,b)=>{if(b===stride)rowProducts++;return imul(a,b);};
  try{f.api.raster(surface,{field0:16,field4:16},{field0:16+dx,field4:16+dy},5);}
  finally{Math.imul=imul;}
  assert.deepEqual(pixels,expected);assert.ok(rowProducts<=1,`observed ${rowProducts} row address products`);
 }
});
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';import {createNativeBallzWhiskers} from '../../web/petz/native-ballz-whiskers.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeBallzWhiskersStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeWhiskerLineStackBytes:n=>new Uint8Array(n).fill(0xa5)},alloc=n=>world.allocateNativePetConstruction(n),view=(raw,n,pointers=[])=>{const v=createNativeHeapRecordViews(heap,raw);for(const o of pointers)v.pointers.add(o);return v.record(0,n);},d=p=>{const b=heap.bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};return {heap,world,alloc,view,d,api:createNativeBallzWhiskers(world)};}
test('whisker list visits original bytes backwards and reloads model after each draw',()=>{const f=setup(),model=f.alloc(0x11000),next=f.alloc(0x11000),ballz=f.view(f.alloc(0x188),0x188,[0x184]),state=f.alloc(8),points=f.alloc(30),frame={field544:points};ballz.field184=model;f.d(state).setInt32(4,7,true);f.d(model).setInt32(0x100d4,2,true);model[0x100d8]=0;model[0x100d9]=1;next[0x100d8]=0;for(const [m,id,target,color] of [[model,1,1,21],[next,0,2,31]]){f.d(m).setInt32(0x10018+id*12,target,true);f.d(m).setInt32(0x1001c+id*12,color,true);}f.d(points).setInt16(10,4,true);f.d(points).setInt16(20,8,true);const calls=[];f.world.drawNativeWhiskerLine467e50=(_s,p)=>{calls.push([p.field0,p.field4,p.field8,p.fieldc,p.field10,p.field14]);ballz.field184=next;};f.api.draw({},ballz,{},state,frame,0,{field0:3,field4:5});assert.deepEqual(calls,[[7,3,5,7,5,21],[7,3,5,11,5,31]]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('jitter draws once per sixth phase, uses one CRT sample and displaces only far endpoint perpendicular',()=>{const f=setup(),surface=f.alloc(0xac),events=[];let calls=0;f.world.nextRandom=()=>{calls++;return 20;};f.world.drawNativeWhiskerRaster467bf0=(_s,a,b,c)=>events.push([a.field0,a.field4,b.field0,b.field4,c]);f.api.line(surface,{field0:0,field4:2,field8:3,fieldc:12,field10:3,field14:25});assert.deepEqual(events,[[2,3,12,2,25]]);assert.equal(calls,1);f.api.line(surface,{field0:1,field4:2,field8:3,fieldc:12,field10:3,field14:26});assert.equal(calls,1);f.api.line(surface,{field0:0,field4:2,field8:3,fieldc:2,field10:3,field14:26});assert.equal(calls,1);assert.equal(events.length,2);});
test('raster emits inclusive native BGR Bresenham pixels and rejects either outside endpoint before locking',()=>{const f=setup(),surface=f.view(f.alloc(0xac),0xac,[0,0x94]),pixels=f.alloc(8*8*3),palette=f.alloc(1024);Object.assign(surface,{field0:{address:0x5aa34c},fieldc:0,field10:0,field14:8,field18:8,field1c:24,field94:pixels});palette.set([11,22,33],7*4);f.world.global662cd8=palette;f.api.raster(surface,{field0:1,field4:1},{field0:5,field4:3},263);const actual=[];for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(pixels[(7-y)*24+x*3])actual.push([x,y]);assert.deepEqual(actual,[[1,1],[2,2],[3,2],[4,3],[5,3]]);assert.deepEqual(Array.from(pixels.subarray(6*24+3,6*24+6)),[11,22,33]);pixels.fill(0);f.api.raster(surface,{field0:-1,field4:1},{field0:5,field4:3},7);assert.ok(pixels.every(v=>v===0));});

test('whisker unlock sees a surface table replaced during palette lookup',()=>{
 for(const checked of [false,true]){
  const f=setup(),surface=f.view(f.alloc(0xac),0xac,[0,0x94]),pixels=f.alloc(48),palette=f.alloc(1024);
  const table={address:1},slots=[];
  Object.assign(surface,{field0:{address:0x5aa34c},fieldc:0,field10:0,field14:4,field18:4,field1c:12,field94:pixels});
  if(checked){const bytes=f.heap.bytes;f.heap.bytes=(...args)=>bytes(...args);}
  palette.set([11,22,33],7*4);
  f.world.getNativeBitmapDibPalette=()=>{surface.field0=table;return palette;};
  f.world.invokeNativeWhiskerSurfaceVirtual=(receiver,current,slot)=>{
   assert.equal(receiver,surface);assert.equal(current,table);slots.push(slot);
  };
  f.api.raster(surface,{field0:0,field4:3},{field0:1,field4:3},7);
  assert.deepEqual(slots,[8]);assert.deepEqual([...pixels.slice(0,6)],[11,22,33,11,22,33]);
 }
});
