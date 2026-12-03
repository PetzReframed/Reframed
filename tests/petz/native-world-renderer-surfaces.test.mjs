import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeSurfaceBlit} from '../../web/petz/native-surface-blit.js';
import {invokeNativeFramePublicationVirtual} from '../../web/petz/native-surface-virtuals.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},r=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world),raw=world.allocateNativePetConstruction(0x800),shell=createNativeHeapRecordViews(heap,raw).record(0,0x800);Object.assign(shell,{field288:10,field28c:20,field290:110,field294:70,field274:0,field298:16});world.getShell=()=>shell;world.global668e20=4;return{heap,world,r,shell,ops:createNativeWorldRendererSurfaces(world)};}
test('actual surfaces own zeroed empty vectors and expose native dimension stores before platform calls',()=>{
 const f=fixture(),calls=[];
 f.world.initializeNativeSurfacePlatform43d970=(s,...args)=>{calls.push([s,...args]);assert.equal(s.field0.address,0x5aa34c);};f.world.initializeNativeScreenSurface464790=s=>calls.push(['screen',s]);
 f.ops.initialize(f.r,1,1);
 assert.deepEqual(calls.map(a=>a.slice(1)),[[0,1,1],[1,1,1],[f.r.fieldc]]);
 assert.deepEqual([f.r.field8.field14,f.r.field8.field18,f.r.field8.field1c,f.r.field8.field20],[100,50,300,15000]);
 assert.deepEqual([f.r.fieldc.field14,f.r.fieldc.field18,f.r.fieldc.field1c],[108,58,324]);
 for(let i=0;i<8;i++){const p=f.heap.readPointer(f.r.field8,0x2c+i*12);assert.deepEqual(Array.from(f.heap.bytes(p)),[0]);}
});
test('Ballz screen DIBs have whole-pixel rows while their logical bounds and the front buffer keep the monitor width',()=>{
 for(const width of [1364,1365,1366,1367]){
  const f=fixture(),dibs=[];
  f.shell.field290=f.shell.field288+width;
  f.shell.field298=24;
  f.world.global6626b4={};
  f.world.global662cb0=f.world.allocateNativePetConstruction(40);
  f.world.createDIBSection=(_dc,info,_usage,out)=>{
   const header=new DataView(f.heap.bytes(info).buffer,f.heap.bytes(info).byteOffset,40);
   const w=header.getInt32(4,true),h=header.getInt32(8,true),stride=(w*3+3)&~3;
   out.field0=f.world.allocateNativePetConstruction(stride*h);
   dibs.push({w,h,stride});return {};
  };
  f.world.initializeNativeScreenSurface464790=()=>{};
  f.ops.initialize(f.r,1,1);
  const [buffer,screen]=dibs,logicalWidth=width+2*f.world.global668e20;
  assert.equal(buffer.w,width);
  assert.equal(screen.w,Math.ceil(logicalWidth/4)*4);
  const bounds={};
  invokeNativeFramePublicationVirtual(f.world,f.r.fieldc,f.r.fieldc.field0,0xc,bounds);
  assert.equal(bounds.field8,logicalWidth);
  assert.equal(f.r.fieldc.field1c,screen.stride);
  assert.equal(screen.stride%3,0);
  assert.equal(f.r.fieldc.field20,screen.stride*screen.h);
  assert.equal(f.heap.bytes(f.r.fieldc.field94).length,f.r.fieldc.field20);
 }
});

test('platform failure keeps published surface with completed geometry and prevents later screen destruction',()=>{
 const f=fixture(),old={field0:{address:88}};f.r.fieldc=old;
 f.world.initializeNativeSurfacePlatform43d970=()=>{throw new Error('platform acquisition failed');};
 assert.throws(()=>f.ops.initialize(f.r,1,1),/platform acquisition failed/);
 assert.equal(f.r.field8.field20,15000);assert.equal(f.r.fieldc,old);
});
test('surface disposal captures table and clears owner after return; disabled setup still marks dirty',()=>{
 const f=fixture(),old={field0:{address:77}},calls=[];f.r.field8=old;f.r.flag10=0;
 f.world.invokeNativeRendererSurfaceVirtual=(s,t,slot,flags)=>{calls.push([s,t,slot,flags]);assert.equal(f.r.field8,old);};
 f.ops.initialize(f.r,0,0);assert.deepEqual(calls,[[old,old.field0,0,1]]);assert.equal(f.r.field8,null);assert.equal(f.r.flag10,1);
});
test('special shell mode uses live display depth and native surface flags',()=>{
 const f=fixture(),args=[];f.shell.field274=5;f.world.initializeNativeSurfacePlatform43d970=(s,...a)=>args.push(a);
 f.ops.initialize(f.r,1,0);assert.equal(f.r.field8.field8,16);assert.deepEqual(args,[[0,0,0]]);
});

test('default acquisition and blit compose through the actual surface and shared pixel pointer to GDI providers',()=>{
 const f=fixture();f.shell.field298=24;
 f.world.global6626b0={};f.world.global6626b4={};f.world.global6626b8={};
 f.world.global662cb0=f.heap.registerStaticStorage(new Uint8Array(40));
 const header=new DataView(f.world.global662cb0.buffer);header.setUint32(0,40,true);header.setUint16(12,1,true);
 const bitmap={},pixels=f.world.allocateNativePetConstruction(15000),calls=[];
 f.world.createDIBSection=(dc,info,usage,output,section,offset)=>{
  assert.equal(dc,f.world.global6626b4);assert.equal(info,f.world.global662cb0);
  assert.deepEqual([usage,section,offset],[0,null,0]);
  assert.deepEqual([header.getInt32(4,true),header.getInt32(8,true),header.getUint16(14,true)],[100,50,24]);
  output.field0=pixels;return bitmap;
 };
 f.ops.initialize(f.r,1,0);
 assert.ok(f.r.field8.field94===pixels,'primary pixel pointer shares the actual allocation');
 assert.equal(f.r.field8.field98,null); //same-depth path aliases only the bitmap handle
 assert.equal(f.r.field8.field9c,bitmap);assert.equal(f.r.field8.fielda0,bitmap);
 f.world.getNativeSurfaceBlitStackBytes=n=>new Uint8Array(n);
 f.world.selectObject=(...args)=>{calls.push(['select',...args]);return null;};
 f.world.stretchBlt=(...args)=>{calls.push(['stretch',...args]);return 1;};
 const rect={field0:0,field4:0,field8:20,fieldc:10};
 createNativeSurfaceBlit(f.world).blit(f.r.field8,f.r.field8,rect,rect,0);
 assert.deepEqual(calls.find(row=>row[0]==='stretch'),['stretch',f.world.global6626b8,0,0,20,10,f.world.global6626b4,0,0,20,10,0xcc0020]);
 assert.equal(f.heap.bytes(pixels).length,15000);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('real surface bounds and origin virtuals preserve numeric offsets and captured dimensions under aliasing',()=>{
 const f=fixture();f.world.initializeNativeSurfacePlatform43d970=()=>{};f.ops.initialize(f.r,1,0);
 const s=f.r.field8,table=s.field0,views=createNativeHeapRecordViews(f.heap,s),output=views.record(0x14,16);
 invokeNativeFramePublicationVirtual(f.world,s,table,0x20,-7,9);
 assert.deepEqual([s.fieldc,s.field10],[-7,9]);
 assert.equal(invokeNativeFramePublicationVirtual(f.world,s,table,0xc,output),output);
 assert.deepEqual([output.field0,output.field4,output.field8,output.fieldc],[0,0,100,50]);
 assert.deepEqual([s.fieldc,s.field10],[-7,9]);
});

test('surface virtual overrides retain captured table and fill failures propagate',()=>{
 const f=fixture();f.world.initializeNativeSurfacePlatform43d970=()=>{};f.ops.initialize(f.r,1,0);
 const s=f.r.field8,table=s.field0;
 f.world.fillNativeSurface43f230=()=>{throw new Error('fill failed');};
 assert.throws(()=>invokeNativeFramePublicationVirtual(f.world,s,table,0x18,{},244),/fill failed/);
 f.world.invokeNativeFramePublicationVirtual=(...args)=>args;
 const changed={address:1};s.field0=changed;
 assert.deepEqual(invokeNativeFramePublicationVirtual(f.world,s,table,0x20,3,4),[s,table,0x20,3,4]);
 assert.deepEqual([s.fieldc,s.field10],[0,0]);
});
