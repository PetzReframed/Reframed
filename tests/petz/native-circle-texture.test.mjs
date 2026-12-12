import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeCircleTexture} from '../../web/petz/native-circle-texture.js';
import {texturePlacement} from '../../web/shared/texture-placement.js';
function fixture(width=32,height=64){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeCircleTextureStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n),view=(raw,length,pointers=[])=>{const v=createNativeHeapRecordViews(heap,raw);for(const offset of pointers)v.pointers.add(offset);return v.record(0,length);};
 const s=createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac));s.field1c=300;
 const pixels=alloc(65536),texture=view(alloc(0x138),0x138,[0,0x134]),source=view(alloc(0x184),0x184),pen=view(alloc(64),64,[0x10,0x30]),angles=view(alloc(8),8),out=view(alloc(4),4),table={address:123};
 const period=size=>256%size===0&&256/size>=2?size*Math.trunc(256/size/2):128;
 source.field17c=period(width);source.field180=period(height);texture.field134=source;texture.field0=table;pen.field10=texture;pen.field30=angles;
 const calls=[];world.invokeNativeTextureSurfaceVirtual=(receiver,captured,slot,rect)=>{assert.equal(receiver,texture);assert.equal(captured,table);calls.push(slot);if(slot===4)return pixels;if(slot===0x10)return 256;if(slot===0xc){Object.assign(rect,{field0:0,field4:0,field8:256,fieldc:256});return rect;}assert.fail(`unexpected slot ${slot}`);};
 return {heap,world,alloc,view,s,pixels,texture,source,pen,angles,out,calls,api:createNativeCircleTexture(world)};
}
test('texture preparation agrees with independent wrapping and angle rebasing across source periods',()=>{
 for(const [width,height] of [[32,64],[85,100],[256,256],[1,1]]){
  const f=fixture(width,height);
  for(const [size,fuzz,x,y] of [[1,0,0,0],[30,5,60,-90],[120,7,300,-257],[15,7,-500,380],[80,1,32767,-32767]]){
   f.pen.fieldc=fuzz;f.angles.field0=x;f.angles.field4=y;
   const expected=texturePlacement(width,height,size+fuzz,x,y),result=f.api.prepare(f.s,f.pen,size,f.out);
   assert.equal(result.buffer,f.pixels.buffer);assert.equal(result.byteOffset-f.pixels.byteOffset,expected.y*256+expected.x);
   assert.deepEqual([f.angles.field0,f.angles.field4],[expected.horizontal,expected.vertical]);assert.equal(f.out.field0,156);
  }
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
test('zero-angle path locks captured texture and reads bounds twice without rebasing',()=>{
 const f=fixture();f.pen.field30=null;f.pen.fieldc=3;
 const result=f.api.prepare(f.s,f.pen,20,f.out);assert.equal(result.byteOffset-f.pixels.byteOffset,116*256+116);
 assert.deepEqual(f.calls,[4,0x10,0xc,0xc,0x10]);assert.equal(f.out.field0,156);
});
test('captured texture survives lock mutation while wrap writes use the current pen angle pointer',()=>{
 const f=fixture(),replacement=f.alloc(4),newAngles=f.view(f.alloc(8),8),original=f.world.invokeNativeTextureSurfaceVirtual;
 f.angles.field0=1024;f.angles.field4=1;let bounds=0;
 f.world.invokeNativeTextureSurfaceVirtual=(owner,table,slot,rect)=>{
  const result=original(owner,table,slot,rect);
  if(slot===4)f.pen.field10=replacement;
  if(slot===0xc&&++bounds===3)f.pen.field30=newAngles;
  return result;
 };
 const expected=texturePlacement(32,64,100,1024,1);f.api.prepare(f.s,f.pen,100,f.out);
 assert.deepEqual([newAngles.field0,newAngles.field4],[expected.horizontal,expected.vertical]);assert.deepEqual([f.angles.field0,f.angles.field4],[1024,1]);
 assert.equal(f.pen.field10,replacement);assert.ok(bounds>3);
});


test('shared adapters across factories retain live scalar bytes, embedded offsets and pointer replacement',()=>{
 const f=fixture(),storage=f.alloc(32),views=createNativeHeapRecordViews(f.heap,storage),a=views.record(8,8),b=views.record(20,8);
 f.pen.field30=a;a.field0=0;a.field4=0;f.api.prepare(f.s,f.pen,20,f.out);
 const cases=[[a,300,-257,80,2],[b,-500,380,15,7],[a,60,-90,30,5]];
 for(const [angles,x,y,size,fuzz] of cases){
  f.pen.field30=angles;f.pen.fieldc=fuzz;angles.field0=x;angles.field4=y;f.s.field1c=303;
  const expected=texturePlacement(32,64,size+fuzz,x,y),result=createNativeCircleTexture(f.world).prepare(f.s,f.pen,size,f.out);
  assert.equal(result.byteOffset-f.pixels.byteOffset,expected.y*256+expected.x);assert.deepEqual([angles.field0,angles.field4],[expected.horizontal,expected.vertical]);assert.equal(f.out.field0,155);
 }
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('texture short table and long owner layouts remain separate and owner pointer stays live',()=>{
 const f=fixture();f.angles.field0=1024;f.angles.field4=1;f.api.prepare(f.s,f.pen,100,f.out);
 const source=f.view(f.alloc(0x184),0x184);source.field17c=64;source.field180=128;f.texture.field134=source;f.angles.field0=1024;f.angles.field4=1;
 const result=createNativeCircleTexture(f.world).prepare(f.s,f.pen,100,f.out),expected=texturePlacement(128,256,100,1024,1);
 assert.equal(result.byteOffset-f.pixels.byteOffset,expected.y*256+expected.x);assert.deepEqual([f.angles.field0,f.angles.field4],[expected.horizontal,expected.vertical]);
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('cached owners cannot revive after free and replacement storage does not reuse adapters',()=>{
 const f=fixture();f.api.prepare(f.s,f.pen,20,f.out);const old=f.angles;f.world.freeNativePetConstruction(f.heap.owner(old));
 const next=f.view(f.alloc(8),8);next.field0=60;next.field4=-90;f.pen.field30=next;
 const expected=texturePlacement(32,64,30,60,-90),result=createNativeCircleTexture(f.world).prepare(f.s,f.pen,30,f.out);
 assert.equal(result.byteOffset-f.pixels.byteOffset,expected.y*256+expected.x);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 f.world.freeNativePetConstruction(f.heap.owner(f.pen));assert.throws(()=>createNativeCircleTexture(f.world).prepare(f.s,f.pen,20,f.out),/has not been freed/);
});

test('warm cached adapters preserve native callback failure prefix and automatic cleanup',()=>{
 const f=fixture();f.api.prepare(f.s,f.pen,20,f.out);const error=Object.assign(Error('native texture failure'),{nativeCode:7}),original=f.world.invokeNativeTextureSurfaceVirtual;f.calls.length=0;
 f.world.invokeNativeTextureSurfaceVirtual=(owner,table,slot,...args)=>{if(slot===0xc){f.calls.push(slot);throw error;}return original(owner,table,slot,...args);};
 assert.throws(()=>createNativeCircleTexture(f.world).prepare(f.s,f.pen,20,f.out),e=>e===error);assert.deepEqual(f.calls,[4,0x10,0xc]);assert.equal(f.out.field0,156);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
