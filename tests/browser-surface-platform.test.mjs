import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createBrowserSurfacePlatform,UnsupportedBrowserSurfaceError} from '../web/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {createNativeSurfaceFill} from '../web/native-surface-fill.js';
import {createNativeSurfaceBlit} from '../web/native-surface-blit.js';
function setup(options){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0x77)}),api=createBrowserSurfacePlatform(memory,options),alloc=n=>memory.hostServices.allocateNativePetConstruction(n);
 const info=alloc(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,info.length);d.setUint32(0,40,true);d.setUint16(12,1,true);
 const output=alloc(4),surface=alloc(0xac);surface.fill(0);
 const ctx={frames:[],createImageData(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4)};},putImageData(image,x,y){this.frames.push({image,x,y});}};
 function dib(width,height,bits=24,colors=0){d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(14,bits,true);d.setUint32(32,colors,true);const handle=api.hostServices.createDIBSection(null,info,0,output,null,123);if(handle)memory.writePointer(surface,0x9c,handle);return handle;}
 return {memory,api,alloc,info,d,output,surface,ctx,dib};
}
test('24-bit DIB owns actual output pointer and publishes bottom-up BGR rows ignoring padding',()=>{
 const f=setup(),handle=f.dib(1,2),pixels=f.memory.readPointer(f.output,0);
 assert.equal(pixels,f.api.bitmapPixels(handle));assert.deepEqual(f.api.describeBitmap(handle),{width:1,height:2,bitsPerPixel:24,stride:4,topDown:false,kind:'DIB',paletteEntries:0});
 pixels.set([255,0,0,19,0,0,255,29]);const image=f.api.present(f.surface,f.ctx,{x:3,y:4});
 assert.deepEqual([...image.data],[255,0,0,255,0,0,255,255]);assert.equal(f.ctx.frames[0].x,3);assert.equal(f.ctx.frames[0].y,4);
 pixels[6]=50;assert.equal(f.api.present(f.surface,f.ctx).data[0],50);
});
test('top-down rows retain order and RGBQUAD reserved bytes never become transparency',()=>{
 const f=setup();f.info.set([0,0,255,42,255,0,0,99],40);const h=f.dib(2,-2,8,2),p=f.api.bitmapPixels(h);p.set([0,1,99,99,1,0,99,99]);
 f.info.fill(0,40,48);const image=f.api.present(f.surface,f.ctx);
 assert.deepEqual([...image.data],[255,0,0,255,0,0,255,255,0,0,255,255,255,0,0,255]);
 f.api.setBitmapPalette(h,0,new Uint8Array([0,255,0,0]));assert.deepEqual([...f.api.present(f.surface,f.ctx).data.subarray(0,4)],[0,255,0,255]);
 p[0]=2;assert.throws(()=>f.api.present(f.surface,f.ctx),/undefined palette entry/);assert.equal(f.ctx.frames.length,2);
});
test('compatible bitmap format comes from owned display context and deletion releases backing once',()=>{
 const f=setup(),dc=f.api.createDisplayContext(),h=f.api.hostServices.createCompatibleBitmap(dc,3,2),p=f.api.bitmapPixels(h);
 f.memory.writePointer(f.surface,0x9c,h);assert.equal(p.length,24);assert.equal(f.api.describeBitmap(h).kind,'compatible');
 assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:1,ownedBytes:24});assert.equal(f.api.hostServices.deleteObject(h),true);assert.equal(f.api.hostServices.deleteObject(h),false);
 assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:0,ownedBytes:0});assert.throws(()=>f.memory.bytes(p),/freed/);assert.throws(()=>f.api.present(f.surface,f.ctx),/live owned bitmap/);
 assert.throws(()=>f.api.hostServices.createCompatibleBitmap({},3,2),UnsupportedBrowserSurfaceError);
 assert.throws(()=>f.api.hostServices.createCompatibleBitmap(dc,0,2),/monochrome/);
});
test('invalid and oversized DIBs null the actual output pointer; unsupported formats fail explicitly',()=>{
 const f=setup({maxPixelBytes:16});f.memory.writePointer(f.output,0,f.info);
 assert.equal(f.dib(0,1),null);assert.equal(f.memory.readPointer(f.output,0),null);assert.equal(f.api.hostServices.getLastError(),87);
 assert.equal(f.dib(3,2),null);assert.equal(f.api.hostServices.getLastError(),8);assert.equal(f.api.diagnostics().ownedBitmaps,0);
 assert.throws(()=>f.dib(1,1,16),/16-bit/);assert.equal(f.memory.readPointer(f.output,0),null);
 f.d.setUint32(16,1,true);assert.throws(()=>f.dib(1,1),/compressed/);
});
test('native surface acquisition composes with browser storage and publishes its real primary bitmap',()=>{
 const f=setup(),world={...f.memory.hostServices,...f.api.hostServices,global662cb0:f.info,global6626b4:f.api.createDisplayContext(),getShell:()=>({field298:24})};
 const surfaces=createNativeWorldRendererSurfaces(world),surface=surfaces.constructSurface(f.alloc(0xac));
 surfaces.initializeSurface(surface,{field0:0,field4:0,field8:2,fieldc:1},24,0,1,1);
 assert.equal(surface.field94,f.api.bitmapPixels(surface.field9c));assert.equal(surface.fielda0,surface.field9c);assert.equal(surface.field1c,8);
 surface.field94.set([3,2,1,6,5,4,99,99]);assert.deepEqual([...f.api.present(surface,f.ctx).data],[1,2,3,255,4,5,6,255]);
});

test('native indexed primary and24-bit secondary retain distinct storage and publication formats',()=>{
 const f=setup();f.info.set([0,0,255,0,255,0,0,0],40);
 const world={...f.memory.hostServices,...f.api.hostServices,global662cb0:f.info,global6626b4:f.api.createDisplayContext(),getShell:()=>({field298:24})};
 const operations=createNativeWorldRendererSurfaces(world),s=operations.constructSurface(f.alloc(0xac));
 operations.initializeSurface(s,{field0:0,field4:0,field8:2,fieldc:1},8,0,1,1);
 assert.notEqual(s.field9c,s.fielda0);assert.equal(f.api.describeBitmap(s.field9c).stride,4);assert.equal(f.api.describeBitmap(s.fielda0).stride,8);
 s.field94.set([0,1,99,99]);s.field98.set([0,255,0,255,255,255,99,99]);
 assert.deepEqual([...f.api.present(s,f.ctx).data],[255,0,0,255,0,0,255,255]);
 assert.deepEqual([...f.api.present(s,f.ctx,{secondary:true}).data],[0,255,0,255,255,255,255,255]);
 assert.equal(f.api.hostServices.deleteObject(s.field9c),true);assert.equal(f.api.diagnostics().ownedBitmaps,1);
 assert.equal(f.api.hostServices.deleteObject(s.fielda0),true);assert.equal(f.api.diagnostics().ownedBitmaps,0);
});

test('memory contexts preserve selection ownership and reject deletion until objects are restored',()=>{
 const f=setup(),h=f.api.hostServices,b=f.dib(2,2),one=f.api.createMemoryContext(),two=f.api.createMemoryContext();
 const old=h.selectObject(one,b);assert.ok(old);assert.equal(h.selectObject(two,b),null);assert.equal(h.deleteObject(b),false);
 assert.equal(h.selectObject(one,old),b);const oldTwo=h.selectObject(two,b);assert.ok(oldTwo);
 const brush=h.createSolidBrush(0x123456),oldBrush=h.selectObject(two,brush);
 assert.equal(h.deleteObject(brush),false);h.selectObject(two,oldBrush);assert.equal(h.deleteObject(brush),true);
 assert.equal(h.selectObject(two,brush),null);assert.equal(h.deleteObject(brush),false);
 h.selectObject(two,oldTwo);assert.equal(h.deleteObject(b),true);assert.equal(h.selectObject(one,b),null);
 assert.throws(()=>h.selectObject(f.api.createDisplayContext(),old),/memory context/);
});

test('native palette fill paints primary and secondary pixels with original NULL_PEN edges and clipping',()=>{
 const f=setup();f.info.set([0,0,0,0,7,11,23,0],40);
 const world={...f.memory.hostServices,...f.api.hostServices,global662cb0:f.info,global6626b4:f.api.createMemoryContext(),global6626b8:f.api.createMemoryContext(),getShell:()=>({field298:24}),getNativeSurfaceFillStackBytes:n=>new Uint8Array(n)};
 const construction=createNativeWorldRendererSurfaces(world),s=construction.constructSurface(f.alloc(0xac));
 construction.initializeSurface(s,{field0:0,field4:0,field8:4,fieldc:3},8,0,1,1);s.fielda8=f.info;
 f.api.bitmapPixels(s.field9c).fill(0);f.api.bitmapPixels(s.fielda0).fill(0);
 const fill=createNativeSurfaceFill(world);fill.fill(s,{field0:1,field4:0,field8:3,fieldc:2},1);
 assert.deepEqual([...f.api.bitmapPixels(s.field9c)],[0,0,0,0,0,1,1,0,0,1,1,0]);
 const expected=[0,0,0,255,23,11,7,255,23,11,7,255,0,0,0,255,0,0,0,255,23,11,7,255,23,11,7,255,0,0,0,255,...new Array(4).fill([0,0,0,255]).flat()];
 assert.deepEqual([...f.api.present(s,f.ctx).data],expected);assert.deepEqual([...f.api.present(s,f.ctx,{secondary:true}).data],expected);
 fill.fill(s,{field0:-2,field4:-2,field8:1,fieldc:1},1);assert.equal(f.api.present(s,f.ctx).data[0],23);
 assert.equal(f.api.hostServices.deleteObject(s.field9c),true);assert.equal(f.api.hostServices.deleteObject(s.fielda0),true);
 assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
});

test('rectangle requires exact palette color and the recovered NULL_PEN drawing mode',()=>{
 const f=setup();f.info.set([0,0,0,0,7,11,23,0],40);const b=f.dib(2,2,8,2),h=f.api.hostServices,dc=f.api.createMemoryContext();
 h.selectObject(dc,b);h.selectObject(dc,h.createSolidBrush(0xff0000));
 assert.throws(()=>h.rectangle(dc,0,0,2,2),/outlines/);h.selectObject(dc,h.getStockObject(8));
 assert.throws(()=>h.rectangle(dc,0,0,2,2),/absent/);assert.deepEqual([...f.api.bitmapPixels(b)],new Array(8).fill(0x77));
 assert.throws(()=>h.createSolidBrush(0x01000001),/palette-index/);
});

test('native surface blit converts indexed pixels into a direct-color destination and restores both contexts',()=>{
 const f=setup();f.info.set([0,0,0,0,0,0,255,0,0,255,0,0],40);
 const world={...f.memory.hostServices,...f.api.hostServices,global662cb0:f.info,global6626b4:f.api.createMemoryContext(),global6626b8:f.api.createMemoryContext(),getShell:()=>({field298:24}),getNativeSurfaceBlitStackBytes:n=>new Uint8Array(n)};
 const construction=createNativeWorldRendererSurfaces(world),source=construction.constructSurface(f.alloc(0xac)),destination=construction.constructSurface(f.alloc(0xac));
 construction.initializeSurface(source,{field0:0,field4:0,field8:2,fieldc:2},8,0,1,0);
 construction.initializeSurface(destination,{field0:0,field4:0,field8:3,fieldc:3},24,0,1,0);
 source.field94.set([2,1,99,99,1,2,99,99]);destination.field94.fill(0);
 createNativeSurfaceBlit(world).blit(source,destination,{field0:0,field4:0,field8:2,fieldc:2},{field0:1,field4:1,field8:3,fieldc:3},0);
 const pixels=[...f.api.present(destination,f.ctx).data],black=[0,0,0,255],red=[255,0,0,255],green=[0,255,0,255];
 assert.deepEqual(pixels,[black,black,black,black,red,green,black,green,red].flat());
 assert.equal(f.memory.stackDiagnostics().frames,0);assert.equal(f.api.hostServices.deleteObject(source.field9c),true);assert.equal(f.api.hostServices.deleteObject(destination.field9c),true);
});

test('unscaled bitmap copies retain duplicate palette indices, snapshot overlap and reject unimplemented operations',()=>{
 const f=setup();f.info.set([0,0,0,0,7,11,23,0,7,11,23,0,255,255,255,0],40);
 const b=f.dib(4,-1,8,4),h=f.api.hostServices,dc=f.api.createMemoryContext(),p=f.api.bitmapPixels(b);h.selectObject(dc,b);p.set([0,1,2,3]);
 h.stretchBlt(dc,1,0,3,1,dc,0,0,3,1,0xcc0020);assert.deepEqual([...p],[0,0,1,2]);
 const before=p.slice();assert.throws(()=>h.stretchBlt(dc,0,0,4,1,dc,0,0,3,1,0xcc0020),/scaled/);
 assert.throws(()=>h.stretchBlt(dc,0,0,3,1,dc,0,0,3,1,0x8800c6),/SRCCOPY/);assert.deepEqual(p,before);
});

test('window DCs report the explicitly bound display dimensions and balance acquisitions',()=>{
 const f=setup(),h=f.api.hostServices,hwnd={},other={};f.ctx.canvas={width:1024,height:768};
 const dc=f.api.bindWindow(hwnd,f.ctx);f.api.setDesktopWindow(hwnd);assert.equal(h.getDC(other),null);assert.throws(()=>h.getDeviceCaps(dc,12),/acquired/);
 assert.equal(h.getDC(hwnd),dc);assert.equal(h.getDC(hwnd),dc);assert.deepEqual([8,10,12,14].map(i=>h.getDeviceCaps(dc,i)),[1024,768,24,1]);
 f.ctx.canvas.width=1280;assert.equal(h.getDeviceCaps(dc,8),1280);assert.equal(h.releaseDC(other,dc),0);assert.equal(h.releaseDC(hwnd,dc),1);
 assert.throws(()=>f.api.unbindWindow(hwnd),/acquired/);const compatible=h.createCompatibleDC(dc),bitmap=f.dib(1,1);h.selectObject(compatible,bitmap);
 assert.equal(h.deleteObject(bitmap),false);assert.equal(h.deleteDC(compatible),true);assert.equal(h.deleteObject(bitmap),true);assert.equal(h.deleteDC(compatible),false);assert.equal(h.deleteDC(dc),false);
 assert.equal(h.releaseDC(hwnd,dc),1);assert.equal(h.releaseDC(hwnd,dc),0);assert.equal(f.api.unbindWindow(hwnd),true);assert.deepEqual(f.api.displayDiagnostics(),{windows:0,leases:0});
});

test('native screen publication selects NULL display bitmap and writes clipped Canvas pixels',()=>{
 const f=setup(),h=f.api.hostServices,hwnd={};f.ctx.canvas={width:3,height:3};f.api.bindWindow(hwnd,f.ctx);const dc=h.getDC(hwnd);
 const world={...f.memory.hostServices,...h,global662cb0:f.info,global6626b0:dc,global6626b4:h.createCompatibleDC(dc),global6626b8:h.createCompatibleDC(dc),getShell:()=>({field298:24}),getNativeSurfaceBlitStackBytes:n=>new Uint8Array(n)};
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(f.alloc(0xac)),display=surfaces.constructSurface(f.alloc(0xac));
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:2,fieldc:2},24,0,1,0);source.field94.set([255,0,0,255,255,255,99,99,0,0,255,0,255,0,99,99]);
 display.flag4=1;display.field14=3;display.field18=3;assert.equal(display.field9c,null);
 createNativeSurfaceBlit(world).blit(source,display,{field0:0,field4:0,field8:2,fieldc:2},{field0:-1,field4:1,field8:1,fieldc:3},0);
 assert.equal(f.ctx.frames.length,1);const frame=f.ctx.frames[0];assert.equal(frame.x,0);assert.equal(frame.y,1);assert.equal(frame.image.width,1);assert.equal(frame.image.height,2);
 assert.deepEqual([...frame.image.data],[0,255,0,255,255,255,255,255]);assert.equal(f.memory.stackDiagnostics().frames,0);
 assert.equal(h.deleteObject(source.field9c),true);h.deleteDC(world.global6626b4);h.deleteDC(world.global6626b8);h.releaseDC(hwnd,dc);f.api.unbindWindow(hwnd);
 assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
});

test('contained desktop leases are distinct from window leases; DISPLAY information contexts own their lifetime',()=>{
 const f=setup(),h=f.api.hostServices,hwnd={};f.ctx.canvas={width:1024,height:768};f.api.bindWindow(hwnd,f.ctx);
 assert.equal(h.getDC(null),null);f.api.setDesktopWindow(hwnd);const window=h.getDC(hwnd),desktop=h.getDC(null);assert.notEqual(window,desktop);
 assert.equal(h.releaseDC(null,window),0);assert.equal(h.releaseDC(hwnd,desktop),0);assert.equal(h.getDeviceCaps(desktop,8),1024);
 assert.equal(h.releaseDC(hwnd,window),1);assert.throws(()=>f.api.unbindWindow(hwnd),/desktop still/);assert.equal(h.releaseDC(0,desktop),1);
 const info=h.createIC('DISPLAY',null,null,null);assert.equal(h.getDeviceCaps(info,12),24);assert.equal(h.getDeviceCaps(info,14),1);assert.equal(h.deleteDC(info),true);assert.throws(()=>h.getDeviceCaps(info,12),/owned context/);
 assert.equal(f.api.unbindWindow(hwnd),true);assert.equal(h.getDC(null),null);assert.deepEqual(f.api.displayDiagnostics(),{windows:0,leases:0});
});

test('CreateDIBitmap snapshots indexed or direct-color pixels into display-format ownership in both row orientations',()=>{
 for(const bits of [8,24])for(const height of [2,-2]){
  const f=setup(),h=f.api.hostServices,dc=f.api.createDisplayContext();f.d.setInt32(4,2,true);f.d.setInt32(8,height,true);f.d.setUint16(14,bits,true);f.d.setUint32(32,2,true);f.info.set([3,7,11,0,17,23,29,0],40);
  const pixels=f.alloc(bits===8?8:16);pixels.set(bits===8?[0,1,99,99,1,0,99,99]:[3,7,11,17,23,29,99,99,17,23,29,3,7,11,99,99]);
  const bitmap=h.createDIBitmap(dc,f.info,4,pixels,f.info,0);assert.ok(bitmap);f.memory.writePointer(f.surface,0x9c,bitmap);
  assert.equal(f.api.describeBitmap(bitmap).bitsPerPixel,24);f.info.fill(0,40);f.memory.hostServices.freeNativePetConstruction(pixels);
  const a=[11,7,3,255],b=[29,23,17,255];assert.deepEqual([...f.api.present(f.surface,f.ctx).data],(height<0?[a,b,b,a]:[b,a,a,b]).flat());
  assert.equal(h.deleteObject(bitmap),true);assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
 }
});

test('CreateDIBitmap rejects truncated source or undefined palette before allocating output',()=>{
 const f=setup(),h=f.api.hostServices,dc=f.api.createDisplayContext();f.d.setInt32(4,2,true);f.d.setInt32(8,2,true);f.d.setUint16(14,8,true);f.d.setUint32(32,2,true);
 const pixels=f.alloc(8);pixels.fill(0);assert.equal(h.createDIBitmap(dc,f.info,4,pixels.subarray(0,7),f.info,0),null);pixels[0]=2;
 assert.equal(h.createDIBitmap(dc,f.info,4,pixels,f.info,0),null);assert.equal(f.api.diagnostics().ownedBitmaps,0);assert.throws(()=>h.createDIBitmap(dc,f.info,0,pixels,f.info,0),/CBM_INIT/);
});

test('window and compatible memory DC capabilities use desktop resolution rather than client dimensions',()=>{const f=setup(),h=f.api.hostServices,desktop={},child={};f.ctx.canvas={width:1024,height:768};f.api.bindWindow(desktop,f.ctx);f.api.setDesktopWindow(desktop);const client={canvas:{width:200,height:100},createImageData:f.ctx.createImageData,putImageData:f.ctx.putImageData};f.api.bindWindow(child,client);const dc=h.getDC(child),memory=h.createCompatibleDC(dc);assert.deepEqual([h.getDeviceCaps(dc,8),h.getDeviceCaps(dc,10),h.getDeviceCaps(memory,8)],[1024,768,1024]);client.canvas.width=300;assert.equal(h.getDeviceCaps(dc,8),1024);h.deleteDC(memory);h.releaseDC(child,dc);f.api.unbindWindow(child);f.api.unbindWindow(desktop);});

test('SRCCOPY BitBlt clips source extents like Windows GDI and retains uncovered destination bytes',()=>{
 const f=setup(),h=f.api.hostServices,source=f.dib(2,-2),destination=f.dib(4,-3),s=h.createCompatibleDC(null),d=h.createCompatibleDC(null),oldS=h.selectObject(s,source),oldD=h.selectObject(d,destination);
 f.api.bitmapPixels(source).set([1,2,3,4,5,6,0,0,7,8,9,10,11,12,0,0]);
 const cases=[[[0,0],[1,2,3,4,5,6,99,99,99,99,99,99,7,8,9,10,11,12,99,99,99,99,99,99,99,99,99,99,99,99,99,99,99,99,99,99]],[[-1,-1],[99,99,99,99,99,99,99,99,99,99,99,99,99,99,99,1,2,3,4,5,6,99,99,99,99,99,99,7,8,9,10,11,12,99,99,99]],[[3,0],new Array(36).fill(99)]];
 for(const [[x,y],expected]of cases){f.api.bitmapPixels(destination).fill(99);assert.equal(h.bitBlt(d,0,0,4,3,s,x,y,0xcc0020),true);assert.deepEqual([...f.api.bitmapPixels(destination)],expected);}
 assert.throws(()=>h.stretchBlt(d,0,0,4,3,s,0,0,4,3,0xcc0020),/out-of-bounds/);h.selectObject(s,oldS);h.selectObject(d,oldD);h.deleteObject(source);h.deleteObject(destination);h.deleteDC(s);h.deleteDC(d);
});


test('matching-format row copies preserve clipped pixels, both row orientations, padding and two-axis overlap',()=>{
 for(const bits of [8,24])for(const sourceSign of [-1,1])for(const destinationSign of [-1,1])for(const shared of [false,true]){
  if(shared&&sourceSign!==destinationSign)continue;
  const f=setup(),h=f.api.hostServices,channels=bits/8;
  f.info.set([0,0,0,0,3,5,7,11,3,5,7,19,13,17,23,0],40);
  const source=f.dib(5,sourceSign*4,bits,4),destination=shared?source:f.dib(5,destinationSign*4,bits,4);
  const sourceDC=f.api.createMemoryContext(),destinationDC=shared?sourceDC:f.api.createMemoryContext();
  const oldSource=h.selectObject(sourceDC,source),oldDestination=shared?null:h.selectObject(destinationDC,destination);
  const a=f.api.describeBitmap(source),b=f.api.describeBitmap(destination),input=f.api.bitmapPixels(source),output=f.api.bitmapPixels(destination);
  for(const [x,y,sx,sy,width,height]of [[1,1,0,0,4,3],[-1,-1,0,0,5,4],[0,0,-1,-1,7,6],[2,-1,-1,1,6,4],[-2,1,1,-1,6,5],[6,0,0,0,3,2]]){
   input.fill(201);output.fill(202);
   for(let row=0;row<4;row++)for(let col=0;col<5;col++)for(let c=0;c<channels;c++)input[(sourceSign<0?row:3-row)*a.stride+col*channels+c]=bits===8?(row*5+col)%4:row*31+col*5+c;
   const snapshot=input.slice(),expected=output.slice();
   for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const dx=x+col,dy=y+row,rx=sx+col,ry=sy+row;
    if(dx<0||dx>=5||dy<0||dy>=4||rx<0||rx>=5||ry<0||ry>=4)continue;
    for(let c=0;c<channels;c++)expected[(destinationSign<0?dy:3-dy)*b.stride+dx*channels+c]=snapshot[(sourceSign<0?ry:3-ry)*a.stride+rx*channels+c];
   }
   assert.equal(h.bitBlt(destinationDC,x,y,width,height,sourceDC,sx,sy,0xcc0020),true);
   assert.deepEqual(output,expected,JSON.stringify({bits,sourceSign,destinationSign,shared,x,y,sx,sy}));
  }
  h.selectObject(sourceDC,oldSource);if(!shared)h.selectObject(destinationDC,oldDestination);
  h.deleteObject(source);h.deleteDC(sourceDC);if(!shared){h.deleteObject(destination);h.deleteDC(destinationDC);}
  assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
 }
});

test('indexed copies recheck live palettes and use color conversion when they diverge',()=>{
 const f=setup(),h=f.api.hostServices;
 f.info.set([3,5,7,0,13,17,23,0],40);
 const source=f.dib(2,-1,8,2),destination=f.dib(2,-1,8,2),s=f.api.createMemoryContext(),d=f.api.createMemoryContext();
 const oldS=h.selectObject(s,source),oldD=h.selectObject(d,destination),input=f.api.bitmapPixels(source),output=f.api.bitmapPixels(destination);input.set([0,1,201,202]);output.fill(203);
 h.bitBlt(d,0,0,2,1,s,0,0,0xcc0020);assert.deepEqual([...output],[0,1,203,203]);
 f.api.setBitmapPalette(destination,0,new Uint8Array([13,17,23,99,3,5,7,101]));
 h.bitBlt(d,0,0,2,1,s,0,0,0xcc0020);assert.deepEqual([...output],[1,0,203,203]);
 f.api.setBitmapPalette(source,0,new Uint8Array([13,17,23,17,3,5,7,19]));
 h.bitBlt(d,0,0,2,1,s,0,0,0xcc0020);assert.deepEqual([...output],[0,1,203,203]);
 h.selectObject(s,oldS);h.selectObject(d,oldD);h.deleteObject(source);h.deleteObject(destination);h.deleteDC(s);h.deleteDC(d);
});
