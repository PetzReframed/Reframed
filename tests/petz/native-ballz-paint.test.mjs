import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {preparePaintballRendering} from '../../web/petz/paintball-surface.js';
import {nativePaintballGeometry} from '../../web/shared/paintball-geometry.js';
import {createNativeBallzPaint} from '../../web/petz/native-ballz-paint.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeBallzPaintStackBytes:n=>new Uint8Array(n).fill(0xa5)},alloc=n=>world.allocateNativePetConstruction(n);
 const view=(raw,n,pointers=[])=>{const v=createNativeHeapRecordViews(heap,raw);for(const p of pointers)v.pointers.add(p);return v.record(0,n);};
 const paint=alloc(0x90),d=new DataView(paint.buffer,paint.byteOffset,paint.length);d.setFloat64(16,-1,true);d.setInt32(0x18,50,true);d.setInt32(0x1c,-1,true);d.setInt32(0x34,-1,true);d.setInt32(0x38,24,true);d.setInt32(0x48,-1,true);
 return {heap,world,alloc,view,paint,d,api:createNativeBallzPaint(world)};
}
test('PaintBall caches normalized integer position by parent size and refreshes live pen aliases',()=>{
 const f=fixture(),point={};const pen=f.api.prepare(f.paint,10,point);assert.deepEqual(point,{field0:0,field4:0,field8:-5});assert.deepEqual([pen.field20,pen.field24,pen.field28,pen.field2c],[0,0,6,6]);assert.equal(pen.field4,24);assert.equal(f.heap.bytes(pen).byteOffset-f.paint.byteOffset,0x4c);
 f.d.setFloat64(0,1,true);f.d.setInt32(0x38,31,true);f.api.prepare(f.paint,10,point);assert.equal(point.field0,0);assert.equal(pen.field4,31);
 f.api.prepare(f.paint,12,point);assert.deepEqual(point,{field0:4,field4:0,field8:-4});assert.equal(f.d.getInt32(0x20,true),6);
});
test('opposed age normals reach the native signed offset sentinel and cull the neutral projected mark',()=>{
 const {api,paint,d}=fixture(),point={};
 for(const offset of [0,8,16])d.setFloat64(offset,NaN,true);
 d.setUint8(0x44,1);
 api.prepare(paint,20,point);
 assert.deepEqual(point,{field0:-2147483648,field4:-2147483648,field8:-2147483648});
 assert.equal(api.place(paint,point,{field0:-10,field4:-10,field8:11,fieldc:11}),false);
 const mark={parentExtent:21,sizePercent:50,direction:[0,0,-1],project:true};
 assert.ok(nativePaintballGeometry(mark));
 assert.equal(nativePaintballGeometry({...mark,cancelledDirection:true}),null);
});
test('unprojected paint carries the clipped signed rectangle between poses until the parent changes size',()=>{
 const {api,paint,d}=fixture(),point={};
 for(const offset of [0,8,16])d.setFloat64(offset,NaN,true);
 const radii=[10,10,10,10,11,11],admitted=radii.map((_,i)=>[i!==1]);
 const expected=radii.map((r,i)=>{
  if(!admitted[i][0])return null;
  api.prepare(paint,2*r-1,point);
  const parent={field0:0,field4:0,field8:2*r,fieldc:2*r};
  assert.ok(api.place(paint,point,parent));
  const bounds=[0x6c,0x70,0x74,0x78].map(offset=>d.getInt32(offset,true)-r);
  return bounds[2]<-r?null:bounds;
 });
 assert.deepEqual(expected,[null,null,[-5,-5,5,5],null,null,[-5,-5,6,6]]);
 const mark={ball:0,sizePercent:50,direction:[0,0,-1],cancelledDirection:true,project:false,
  color:'#ffffff',colorIndex:24,texture:-1,outline:-1,outlineColor:null,fuzz:0};
 const render=(sizes,admission,history=null)=>{
  const model={balls:[{visible:true,fuzz:0}],paintballs:[mark],frameRadii:sizes.map(r=>[r]),frameRotations:sizes.map(()=>[[0,0,0]])};
  return preparePaintballRendering(model,new Map(),new Map(),0,admission,history).frames.map(([state])=>
   state?Object.values(state.geometry.bounds):null);
 };
 assert.deepEqual(render(radii,admitted),expected);
 const history=[];
 assert.deepEqual(radii.flatMap((r,i)=>render([r],[admitted[i]],history)),expected);
});
test('placement rejects projected back face before rectangle writes and retains center prefix on front-axis rejection',()=>{
 const f=fixture(),point={};f.api.prepare(f.paint,10,point);const parent={field0:10,field4:20,field8:30,fieldc:40};
 f.d.setUint8(0x44,1);assert.equal(f.api.place(f.paint,{field0:1,field4:2,field8:0},parent),false);assert.equal(f.d.getInt32(0x6c,true),0);
 assert.equal(f.api.place(f.paint,{field0:1,field4:2,field8:-4},parent),true);assert.deepEqual([0x6c,0x70,0x74,0x78].map(o=>f.d.getInt32(o,true)),[19,30,24,35]);
 f.d.setUint8(0x44,0);assert.equal(f.api.place(f.paint,{field0:0,field4:0,field8:1},parent),false);assert.deepEqual([0x6c,0x70].map(o=>f.d.getInt32(o,true)),[18,28]);
});
test('PaintBall draw publishes actual parent pointer and only clears it after successful circle return',()=>{
 const f=fixture(),point={},parent=f.view(f.alloc(64),64,[0x30]),surface={};Object.assign(parent,{field20:0,field24:0,field28:20,field2c:20});f.api.prepare(f.paint,10,point);
 f.world.drawNativeSurfaceCircle467500=(s,p)=>{assert.equal(s,surface);assert.equal(p.field3c,parent);assert.equal(f.heap.readPointer(f.paint,0x88),parent);};f.api.drawPaint(f.paint,surface,point,parent);assert.equal(f.heap.readPointer(f.paint,0x88),null);
 f.world.drawNativeSurfaceCircle467500=()=>{throw new Error('renderer');};assert.throws(()=>f.api.drawPaint(f.paint,surface,point,parent),/renderer/);assert.equal(f.heap.readPointer(f.paint,0x88),parent);
});
test('repeated PaintBall draws observe circle overrides installed and removed between draws',()=>{
 const f=fixture(),surface=f.alloc(0x1c),parent=f.view(f.alloc(64),64,[0x30]);
 Object.assign(parent,{field20:0,field24:0,field28:20,field2c:20});
 const point={},pen=f.api.prepare(f.paint,10,point),events=[];
 pen.field0=1;
 f.world.drawNativeSurfaceEllipse43f8e0=(_surface,rect)=>events.push([rect.field0,rect.field4,rect.field8,rect.fieldc]);
 f.api.drawPaint(f.paint,surface,point,parent);
 f.world.drawNativeSurfaceCircle467500=()=>events.push('override');
 f.api.drawPaint(f.paint,surface,point,parent);
 delete f.world.drawNativeSurfaceCircle467500;
 f.api.drawPaint(f.paint,surface,point,parent);
 assert.deepEqual(events,[[7,7,13,13],'override',[7,7,13,13]]);
 assert.equal(f.heap.readPointer(f.paint,0x88),null);
});
test('actual paint vector traverses backwards, uses live model after draw and shades source colors',()=>{
 const f=fixture(),model=f.alloc(0x2000),ballz=f.view(f.alloc(0xb000),0xb000,[0x184]),state=f.alloc(0x80),frame={field544:f.alloc(10)},parent=f.view(f.alloc(64),64,[0x30]),rows=f.alloc(0x120);Object.assign(ballz,{field184:model,field150:1});Object.assign(parent,{field20:0,field24:0,field28:11,field2c:11});
 rows.set(f.paint);rows.set(f.paint,0x90);const rd=new DataView(rows.buffer,rows.byteOffset,rows.length);rd.setInt32(0x90+0x38,35,true);f.heap.writePointer(model,0x8e4,rows);new DataView(model.buffer,model.byteOffset,model.length).setInt32(0x8e8,2,true);f.heap.bytes(ballz).set(new Uint8Array(4),0xa220);
 const nextModel=f.alloc(0x2000),nextRows=f.alloc(0x120);nextRows.set(rows);new DataView(nextRows.buffer,nextRows.byteOffset,nextRows.length).setInt32(0x38,44,true);f.heap.writePointer(nextModel,0x8e4,nextRows);new DataView(f.heap.bytes(ballz).buffer,f.heap.bytes(ballz).byteOffset).setInt32(0xa220,3,true);
 const events=[];f.world.drawNativeSurfaceCircle467500=(_s,p)=>{events.push(p.field4);ballz.field184=nextModel;};f.api.draw({},ballz,{},0,parent,state,frame);assert.deepEqual(events,[38,47]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('zero-length paint direction centers unprojected marks while culling projected horizon marks',()=>{
 const f=fixture(),point={};f.d.setFloat64(16,0,true);f.api.prepare(f.paint,10,point);
 assert.deepEqual(point,{field0:0,field4:0,field8:0});
 const parent={field0:0,field4:0,field8:11,fieldc:11};
 f.d.setUint8(0x44,1);assert.equal(f.api.place(f.paint,point,parent),false);
 f.d.setUint8(0x44,0);assert.equal(f.api.place(f.paint,point,parent),true);
 assert.deepEqual([0x6c,0x70,0x74,0x78].map(o=>f.d.getInt32(o,true)),[2,2,8,8]);
 // Layered centered eye markings (42% white, 70% black pupil, 20% white eyeshine) also prepare cleanly in preview geometry.
 const model={
  balls:[{visible:true,fuzz:0}],
  paintballs:[
   {ball:0,sizePercent:20,direction:[0,-0,0],project:false,color:'#ffffff',colorIndex:245,texture:-1,outline:-1,outlineColor:null,fuzz:0},
   {ball:0,sizePercent:70,direction:[0,0,0],project:false,color:'#000000',colorIndex:244,texture:-1,outline:-1,outlineColor:null,fuzz:0},
   {ball:0,sizePercent:42,direction:[0,-0,0],project:false,color:'#ffffff',colorIndex:245,texture:-1,outline:-1,outlineColor:null,fuzz:0},
  ],
  frameRadii:[[10]],
  frameRotations:[[[15,-20,30]]],
 };
 const prepared=preparePaintballRendering(model,new Map(),new Map(),45);
 assert.deepEqual(prepared.frames[0].map(s=>s.geometry.center),[[0,0],[0,0],[0,0]]);
 assert.deepEqual(prepared.frames[0].map(s=>s.geometry.diameter),[3,13,7]);
});

test('resizing a paint ball preserves the sign and order of all three authored offsets',()=>{
 const {d,paint,api}=fixture(),point={};
 d.setFloat64(0,-2,true);d.setFloat64(8,3,true);d.setFloat64(16,-6,true);
 api.prepare(paint,15,point);
 assert.deepEqual(point,{field0:-2,field4:3,field8:-6});
 api.prepare(paint,28,point);
 assert.deepEqual(point,{field0:-4,field4:6,field8:-12});
});

test('fixed-colour Bunny paint retains texture75 and mapped119 with distinct shades; out-of-band185 disables it',()=>{
 const f=fixture(),model=f.alloc(0x2000),ballz=f.view(f.alloc(0xb000),0xb000,[0x184]),state=f.alloc(0x80),frame={field544:f.alloc(10)},parent=f.view(f.alloc(64),64,[0x30]),textures=f.alloc(12),texture=f.alloc(0x144);
 Object.assign(ballz,{field184:model,field150:1});Object.assign(parent,{field20:0,field24:0,field28:11,field2c:11});
 f.heap.writePointer(model,0x8e4,f.paint);f.heap.writePointer(model,0x8cc,textures);f.heap.writePointer(textures,8,texture);
 new DataView(model.buffer,model.byteOffset,model.length).setInt32(0x8e8,1,true);f.d.setInt32(0x34,2,true);
 const td=new DataView(texture.buffer,texture.byteOffset,texture.length);td.setUint8(0x11c,0);td.setInt32(0x120,-1,true);
 const bd=new DataView(f.heap.bytes(ballz).buffer,f.heap.bytes(ballz).byteOffset);let seen;
 f.world.drawNativeSurfaceCircle467500=(_surface,pen)=>{seen={color:pen.field4,texture:f.heap.readPointer(pen,0x10),band:pen.field14};};
 for(const [color,shade,expected]of[[75,0,75],[119,0,119],[75,-20,70],[75,20,79],[185,0,185],[75,0,75]]){
  f.d.setInt32(0x38,color,true);bd.setInt32(0xa220,shade,true);f.api.draw({},ballz,{},0,parent,state,frame);
  assert.equal(seen.color,expected);assert.equal(seen.texture,color===185?null:texture);
  if(color===185)assert.equal(seen.band,0);
  else{assert.equal(td.getInt32(0x140,true),0,'mode0 keeps original bitmap colours');assert.equal(td.getInt32(0x13c,true),(expected-10)%10,'palette remapping can change texture shade even without dropping it');}
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
