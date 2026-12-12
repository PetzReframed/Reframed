import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeSurfaceCircle} from '../../web/petz/native-surface-circle.js';
import {createNativeSurfaceLine} from '../../web/petz/native-surface-line.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {NativeFuzzLookup} from '../../web/shared/ball-surface.js';
import {NativeLineFuzzLookup,rasterNativeLine} from '../../web/shared/line-surface.js';

test('native balls and their connecting lines occupy the same screen pixels at all four monitor-width residues',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserSurfacePlatform(heap);
 const alloc=n=>heap.hostServices.allocateNativePetConstruction(n);
 const record=(size,pointers=[])=>{
  const views=createNativeHeapRecordViews(heap,alloc(size));
  for(const pointer of pointers)views.pointers.add(pointer);
  return views.record(0,size);
 };
 const shell=record(0x800),info=alloc(1064),header=new DataView(info.buffer,info.byteOffset,info.byteLength);
 header.setUint32(0,40,true);header.setUint16(12,1,true);
 const margin=128,height=48;
 Object.assign(shell,{field298:24,field294:height});
 const world={...heap.hostServices,...platform.hostServices,getShell:()=>shell,global662cb0:info,global6626b4:platform.createDisplayContext(),
  global668e20:margin,global663328:alloc(96),global663530:alloc(8385),global66561c:0,nextRandom:()=>0,
  global663388:Uint8Array.from({length:256},(_,i)=>i),global662cd8:new Uint8Array(1024),
  getNativeFilledCircleStackBytes:n=>new Uint8Array(n),getNativeSurfaceLineStackBytes:n=>new Uint8Array(n)};
 createNativeScreenSurface(world).constructGlobals(world.global663328);
 createNativeLineScanlines(world).constructGlobals(alloc(12),alloc(96));
 const ballBgr=[17,83,211],lineBgr=[11,22,33];
 world.global662cd8.set(ballBgr,2*4);world.global662cd8.set(lineBgr,12*4);
 const circle=createNativeSurfaceCircle(world),line=createNativeSurfaceLine(world);
 const pen=record(64,[0x10,0x3c]),connector=record(60,[0x10]);
 Object.assign(pen,{field4:2,field1c:-1});
 Object.assign(connector,{field4:12,field8:-1,field2c:3,field30:3,field34:-1,field38:-1});
 const ballRows=new NativeFuzzLookup(()=>0).rows(7,0);
 const link=rasterNativeLine({a:{x:4,y:5},b:{x:9,y:5},startRadius:2,endRadius:2,startWidth:1,endWidth:1,
  color:'#21160b',lookup:new NativeLineFuzzLookup(()=>0),viewport:{left:0,top:0,right:32,bottom:32}});

 for(const width of [1364,1365,1366,1367]){
  shell.field290=width;
  const renderer=constructNativeWorldRenderer(alloc(0xbc),world);
  createNativeWorldRendererSurfaces(world).initialize(renderer,false,true);
  const surface=renderer.fieldc;
  surface.fieldc=surface.field10=margin;
  // Read the bitmap's physical pitch independently of the native draw port.
  const {stride,height:rows}=platform.describeBitmap(surface.field9c),pixels=platform.bitmapPixels(surface.field9c);
  const expected=new Uint8Array(pixels.length);
  const offset=(x,y)=>(rows-1-margin-y)*stride+(margin+x)*3;
  for(const x of [4,width-14]){
   const y=15;
   Object.assign(connector,{field1c:x+3,field20:y+4,field24:x+8,field28:y+4});
   line.draw(surface,connector);
   for(let ly=0;ly<link.height;ly++)for(let lx=0;lx<link.width;lx++){
    if(link.data[(ly*link.width+lx)*4+3])expected.set(lineBgr,offset(x+4+link.offsetX+lx,y+5+link.offsetY+ly));
   }
   Object.assign(pen,{field20:x+6,field24:y+2,field28:x+14,field2c:y+10});
   assert.equal(circle.draw(surface,pen),true);
   // Native circle spans run bottom-up, while the line reference is top-down.
   for(const [row,span] of ballRows.entries())for(let col=span.start;col<span.end;col++)
    expected.set(ballBgr,offset(x+6+col,y+8-row));
   const center=offset(x+9,y+5);
   assert.deepEqual([...pixels.subarray(center,center+3)],ballBgr,`ball center at monitor width ${width}, x=${x+9}`);
  }
  // Compare the full DIB, including both stage margins and row padding. A
  // shifted or channel-scrambled write outside either actor must also fail.
  const mismatch=pixels.findIndex((byte,i)=>byte!==expected[i]);
  assert.equal(mismatch,-1,`screen backing at monitor width ${width}, first differing byte ${mismatch}`);
 }
});
