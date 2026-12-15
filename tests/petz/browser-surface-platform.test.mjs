import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createBrowserSurfacePlatform,registerBrowserWorkerDisplayContext,UnsupportedBrowserSurfaceError} from '../../web/petz/browser-surface-platform.js';
import {isBrowserBitmapDescription} from '../../web/petz/browser-bitmap-description.js';
import {createBrowserShellBitmapPlatform} from '../../web/petz/browser-shell-bitmap-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeSurfaceFill} from '../../web/petz/native-surface-fill.js';
import {createNativeSurfaceBlit} from '../../web/petz/native-surface-blit.js';
import {clearPetPortraitBackdrop} from '../../web/petz/browser-pet-portrait.js';
function setup(options,makePlatform=createBrowserSurfacePlatform,allocateBytes=n=>new Uint8Array(n).fill(0x77)){
 const memory=createNativeRuntimeMemory({allocateBytes}),api=makePlatform(memory,options),alloc=n=>memory.hostServices.allocateNativePetConstruction(n);
 const info=alloc(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,info.length);d.setUint32(0,40,true);d.setUint16(12,1,true);
 const output=alloc(4),surface=alloc(0xac);surface.fill(0);
 const ctx={frames:[],createImageData(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4)};},putImageData(image,x,y){this.frames.push({image,x,y});}};
 function dib(width,height,bits=24,colors=0){d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(14,bits,true);d.setUint32(32,colors,true);const handle=api.hostServices.createDIBSection(null,info,0,output,null,123);if(handle)memory.writePointer(surface,0x9c,handle);return handle;}
 return {memory,api,alloc,info,d,output,surface,ctx,dib};
}

test('repeated clipped bitmap and display rows stay live across moves and copy hooks',()=>{
 for(const sign of [-1,1]){
  const u8=new Uint8Array(65536),clamped=new Uint8ClampedArray(u8.buffer);
  const wasm={ready:true,reserve:()=>({u8,clamped}),bgrToRgba(from,to,n){
   for(let i=0;i<n;i++,from+=3,to+=4)u8.set([u8[from+2],u8[from+1],u8[from],255],to);
  }};
  const f=setup({wasm}),h=f.api.hostServices,window={};
  f.ctx.canvas={width:80,height:64};f.api.bindWindow(window,f.ctx);
  const source=f.api.createMemoryContext(),target=f.api.createMemoryContext(),display=h.getDC(window);
  const src=f.dib(81,sign*64),dst=f.dib(80,-64);
  h.selectObject(source,src);h.selectObject(target,dst);
  const input=f.api.bitmapPixels(src),out=f.api.bitmapPixels(dst),stride=f.api.describeBitmap(src).stride;
  const copy=left=>{
   input[0]++;
   for(let i=1;i<input.length;i++)input[i]=(i*31+input[0])&255;
   assert.equal(h.bitBlt(target,-1,0,18,43,source,left,3,0xcc0020),true);
   assert.equal(h.bitBlt(display,-1,0,18,43,source,left,3,0xcc0020),true);
   const image=f.ctx.frames.at(-1).image;
   for(let y=0;y<43;y++){
    const from=(sign<0?y+3:60-y)*stride+(left+1)*3;
    for(let x=0;x<17;x++){
     const i=from+x*3,p=(y*80+x)*3,q=(y*17+x)*4;
     for(let c=0;c<3;c++){
      assert.equal(out[p+c],input[i+c]);
      assert.equal(image.data[q+c],input[i+2-c]);
     }
     assert.equal(image.data[q+3],255);
    }
   }
  };
  for(const left of [2,2,2,11,11,11])copy(left);
  let reads=0;
  input.subarray=function(...args){reads++;return Uint8Array.prototype.subarray.apply(this,args);};
  copy(11);
  // With an override the bitmap takes one view per row and the display uploads the entire band.
  assert.equal(reads,43+1);
 }
});

test('game display JavaScript SRCCOPY reads packed BGR inside each clipped row',()=>{
 for(const sign of [-1,1]){
  const f=setup({wasm:null}),h=f.api.hostServices,window={},width=9,height=4;
  f.ctx.canvas={width,height};f.api.bindWindow(window,f.ctx);
  const output=h.getDC(window),source=f.api.createMemoryContext(),bitmap=f.dib(11,sign*height);
  h.selectObject(source,bitmap);
  const pixels=f.api.bitmapPixels(bitmap),stride=f.api.describeBitmap(bitmap).stride;
  for(let i=0;i<pixels.length;i++)pixels[i]=(i*29+17)&255;
  const reads=[],expected=[];
  for(let y=0;y<height;y++)for(let x=2;x<11;x++){
   const i=(sign<0?y:height-1-y)*stride+x*3;
   expected.push(pixels[i+2],pixels[i+1],pixels[i],255);
  }
  const get=DataView.prototype.getUint32;
  try{
   DataView.prototype.getUint32=function(at,little){
    if(this.buffer===pixels.buffer&&little===false)reads.push(this.byteOffset-pixels.byteOffset+at);
    return get.call(this,at,little);
   };
   assert.equal(h.stretchBlt(output,-1,0,width+1,height,source,1,0,width+1,height,0xcc0020),true);
  }finally{DataView.prototype.getUint32=get;}
  assert.deepEqual([...f.ctx.frames.at(-1).image.data],expected);
  assert.equal(reads.length,(width-1)*height);
  assert.ok(reads.every(at=>at%stride>=6&&at%stride+3<33));
 }
});
test('maskless headshots clear isolated exact navy and preserve neighbouring shades',()=>{
 const data=Uint8ClampedArray.of(0,0,127,255, 0,0,128,255, 0,0,129,255, 0,1,128,255);
 assert.equal(clearPetPortraitBackdrop({data}),true);
 assert.deepEqual([...data],[0,0,127,255, 0,0,128,0, 0,0,129,255, 0,1,128,255]);
 assert.equal(clearPetPortraitBackdrop({data}),false);
});
test('automatic Profile headshots clear enclosed navy and preserve the saved DIB',()=>{
 const f=setup(),hwnd={},bitmap=f.dib(5,5),raw=f.api.bitmapPixels(bitmap);
 const navy=[128,0,0],coat=[18,54,90];
 for(let y=0;y<5;y++)for(let x=0;x<5;x++){
  const backdrop=x===0||y===0||x===4||y===4;
  raw.set(backdrop||x===2&&y===2?navy:coat,(4-y)*16+x*3);
 }
 const before=raw.slice();f.ctx.canvas={width:40,height:40};
 let copiedRows=0;
 const allocate=f.ctx.createImageData;
 f.ctx.createImageData=(width,height)=>{
  const image=allocate(width,height);
  image.data.set=function(row,offset){copiedRows++;return Uint8ClampedArray.prototype.set.call(this,row,offset);};
  return image;
 };
 f.api.bindWindow(hwnd,f.ctx);const dc=f.api.hostServices.getDC(hwnd);
 f.api.drawPetPortrait(dc,bitmap,10,9,9,7);
 let {x,y,image}=f.ctx.frames[0];
 assert.deepEqual([x,y,image.width,image.height],[12,10,5,5]);
 const pixel=(x,y)=>Array.from(image.data.slice((y*image.width+x)*4,(y*image.width+x)*4+4));
 assert.equal(pixel(4,4)[3],0);assert.equal(pixel(0,2)[3],0);
 assert.deepEqual(pixel(2,2),[0,0,128,0]);assert.deepEqual(pixel(3,2),[90,54,18,255]);
 assert.equal(copiedRows,0,'a full portrait is decoded directly into the displayed ImageData');
 f.api.drawPetPortrait(dc,bitmap,0,0,3,3);image=f.ctx.frames[1].image;
 assert.deepEqual([image.width,image.height],[3,3]);assert.deepEqual(pixel(1,1),[0,0,128,0]);
 assert.deepEqual(raw,before);assert.equal(f.api.hostServices.releaseDC(hwnd,dc),1);
});
test('24-bit DIB owns actual output pointer and publishes bottom-up BGR rows ignoring padding',()=>{
 const f=setup(),handle=f.dib(1,2),pixels=f.memory.readPointer(f.output,0);
 assert.equal(pixels,f.api.bitmapPixels(handle));assert.deepEqual(f.api.describeBitmap(handle),{width:1,height:2,bitsPerPixel:24,stride:4,topDown:false,kind:'DIB',paletteEntries:0});
 assert.equal(isBrowserBitmapDescription(f.api.describeBitmap(handle)),true);
 assert.equal(isBrowserBitmapDescription(new Proxy(f.api.describeBitmap(handle),{})),false);
 pixels.set([255,0,0,19,0,0,255,29]);const image=f.api.present(f.surface,f.ctx,{x:3,y:4});
 assert.deepEqual([...image.data],[255,0,0,255,0,0,255,255]);assert.equal(f.ctx.frames[0].x,3);assert.equal(f.ctx.frames[0].y,4);
 pixels[6]=50;assert.equal(f.api.present(f.surface,f.ctx).data[0],50);
});
test('top-down rows retain order and RGBQUAD reserved bytes never become transparency',()=>{
 const f=setup();f.info.set([0,0,255,42,255,0,0,99],40);const h=f.dib(2,-2,8,2),p=f.api.bitmapPixels(h);p.set([0,1,99,99,1,0,99,99]);
 const description=f.api.describeBitmap(h);
 assert.deepEqual(description,{width:2,height:2,bitsPerPixel:8,stride:4,topDown:true,kind:'DIB',paletteEntries:2});
 assert.ok(Object.isFrozen(description));
 f.info.fill(0,40,48);const image=f.api.present(f.surface,f.ctx);
 assert.deepEqual([...image.data],[255,0,0,255,0,0,255,255,0,0,255,255,255,0,0,255]);
 f.api.setBitmapPalette(h,0,new Uint8Array([0,255,0,0]));assert.deepEqual([...f.api.present(f.surface,f.ctx).data.subarray(0,4)],[0,255,0,255]);
 assert.equal(f.api.describeBitmap(h),description);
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

test('native palette fill repeats solid scanlines in bulk on indexed and BGR surfaces',async()=>{
 const copy=Uint8Array.prototype.copyWithin,bulk=new Map();
 const observed=function(to,from,end){
  if(bulk.has(this))bulk.set(this,bulk.get(this)+end-from);
  return copy.call(this,to,from,end);
 };
 Uint8Array.prototype.copyWithin=observed;
 try{
  const {createBrowserSurfacePlatform:makePlatform}=await import('../../web/petz/browser-surface-platform.js?solid-scanlines');
  const f=setup(undefined,makePlatform);f.info.set([0,0,0,0,7,11,23,0],40);
  const world={...f.memory.hostServices,...f.api.hostServices,global662cb0:f.info,global6626b4:f.api.createMemoryContext(),global6626b8:f.api.createMemoryContext(),getShell:()=>({field298:24}),getNativeSurfaceFillStackBytes:n=>new Uint8Array(n)};
  const construction=createNativeWorldRendererSurfaces(world),s=construction.constructSurface(f.alloc(0xac)),w=65,h=48;
  construction.initializeSurface(s,{field0:0,field4:0,field8:w,fieldc:h},8,0,1,1);s.fielda8=f.info;
  const planes=[s.field9c,s.fielda0].map(handle=>{
   const pixels=f.api.bitmapPixels(handle),info=f.api.describeBitmap(handle);
   pixels.fill(0x73);bulk.set(pixels,0);return {pixels,info};
  });
  createNativeSurfaceFill(world).fill(s,{field0:2,field4:3,field8:61,fieldc:39},1);
  for(const {pixels,info} of planes){
   const channels=info.bitsPerPixel/8,expected=new Uint8Array(pixels.length).fill(0x73);
   for(let y=3;y<39;y++)for(let x=2;x<61;x++){
    const at=(info.topDown?y:h-1-y)*info.stride+x*channels;
    if(channels===1)expected[at]=1;else expected.set([7,11,23],at);
   }
   assert.deepEqual(pixels,expected);
   assert.equal(bulk.get(pixels),35*59*channels,'only the first of 36 identical scanlines needs scalar pixel assignments');
  }
 }finally{Uint8Array.prototype.copyWithin=copy;}
});

test('solid Rectangle clips top-down padded DIBs and leaves shared or narrow scans on the scalar path',async()=>{
 const copy=Uint8Array.prototype.copyWithin;let tracked=null,bulkBytes=0;
 Uint8Array.prototype.copyWithin=function(to,from,end){
  if(this===tracked)bulkBytes+=end-from;
  return copy.call(this,to,from,end);
 };
 try{
  const {createBrowserSurfacePlatform:makePlatform}=await import('../../web/petz/browser-surface-platform.js?solid-clipping');
  for(const [shared,left,right,first,last,expectedBulk] of [
   [false,-4,15,0,14,5*14*3],[true,-4,15,0,14,0],[false,14,100,14,19,0],
  ]){
   const f=setup(undefined,makePlatform,n=>new Uint8Array(shared?new SharedArrayBuffer(n):new ArrayBuffer(n)));
   const bitmap=f.dib(19,-8),h=f.api.hostServices,dc=f.api.createMemoryContext(),pixels=f.api.bitmapPixels(bitmap);
   assert.equal(pixels.buffer instanceof SharedArrayBuffer,shared);
   h.selectObject(dc,bitmap);h.selectObject(dc,h.createSolidBrush(0x070b17));h.selectObject(dc,h.getStockObject(8));
   pixels.fill(0x55);tracked=pixels;bulkBytes=0;
   assert.equal(h.rectangle(dc,left,2,right,20),true);
   const expected=new Uint8Array(60*8).fill(0x55);
   for(let y=2;y<8;y++)for(let x=first;x<last;x++)expected.set([7,11,23],60*y+3*x);
   assert.deepEqual(pixels,expected);assert.equal(bulkBytes,expectedBulk);
  }
 }finally{Uint8Array.prototype.copyWithin=copy;}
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

test('native indexed screen publication snapshots indices before Canvas allocation can edit the palette or pixels',()=>{
 const f=setup(),h=f.api.hostServices,hwnd={},w=320,height=200;
 f.ctx.canvas={width:324,height:204};f.api.bindWindow(hwnd,f.ctx);const dc=h.getDC(hwnd);
 const world={...f.memory.hostServices,...h,global662cb0:f.info,global6626b0:dc,global6626b4:h.createCompatibleDC(dc),getShell:()=>({field298:24}),getNativeSurfaceBlitStackBytes:n=>new Uint8Array(n)};
 const surfaces=createNativeWorldRendererSurfaces(world),source=surfaces.constructSurface(f.alloc(0xac)),display=surfaces.constructSurface(f.alloc(0xac));
 for(let i=0;i<256;i++)f.info.set([i^93,255-i,i,77],40+4*i);
 surfaces.initializeSurface(source,{field0:0,field4:0,field8:323,fieldc:201},8,0,1,0);
 display.flag4=1;display.field14=324;display.field18=204;
 const info=f.api.describeBitmap(source.field9c),expected=new Uint8ClampedArray(w*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<w;x++){
  const i=(x+y*7)&255,row=info.topDown?y+1:199-y;
  source.field94[row*info.stride+x+3]=i;expected.set([i,255-i,i^93,255],(y*w+x)*4);
 }
 f.ctx.createImageData=(width,height)=>{
  source.field94.fill(0);f.api.setBitmapPalette(source.field9c,0,new Uint8Array(1024));
  return {width,height,data:new Uint8ClampedArray(width*height*4)};
 };
 const Bytes=Uint8Array,Words=Uint32Array,sizes=[];
 const measured=type=>new Proxy(type,{construct(target,args){
  if(typeof args[0]==='number')sizes.push([type.BYTES_PER_ELEMENT,args[0]]);
  return Reflect.construct(target,args);
 }});
 try{
  globalThis.Uint8Array=measured(Bytes);globalThis.Uint32Array=measured(Words);
  createNativeSurfaceBlit(world).blit(source,display,{field0:3,field4:1,field8:323,fieldc:201},{field0:2,field4:3,field8:322,fieldc:203},0);
 }finally{globalThis.Uint8Array=Bytes;globalThis.Uint32Array=Words;}
 assert.deepEqual(sizes.filter(([unit,n])=>n>=w*height||unit===4),[[1,w*height],[4,256]]);
 const frame=f.ctx.frames[0];assert.deepEqual([frame.x,frame.y],[2,3]);assert.deepEqual(frame.image.data,expected);
 h.releaseDC(hwnd,dc);
});

test('1024x768 native indexed primary expands a dirty rectangle into its display-depth secondary',()=>{
 const f=setup(),h=f.api.hostServices;
 for(let i=0;i<256;i++)f.info.set([i^171,255-i,i,231],40+i*4);
 const world={...f.memory.hostServices,...h,global662cb0:f.info,global6626b4:f.api.createDisplayContext(),getShell:()=>({field298:24})};
 const surfaces=createNativeWorldRendererSurfaces(world),surface=surfaces.constructSurface(f.alloc(0xac));
 surfaces.initializeSurface(surface,{field0:0,field4:0,field8:1024,fieldc:768},8,0,1,1);
 const source=f.api.describeBitmap(surface.field9c),dest=f.api.describeBitmap(surface.fielda0);
 assert.deepEqual([source.bitsPerPixel,source.stride,dest.bitsPerPixel,dest.stride],[8,1024,24,3072]);
 const at=(dib,x,y)=>(dib.topDown?y:767-y)*dib.stride+x*(dib.bitsPerPixel/8);
 const x=741,y=605,w=64,height=4;
 for(let j=0;j<height;j++)for(let i=0;i<w;i++)surface.field94[at(source,x+i,y+j)]=j*w+i;
 const input=f.api.createMemoryContext(),output=f.api.createMemoryContext();
 h.selectObject(input,surface.field9c);h.selectObject(output,surface.fielda0);
 const srcBuffer=surface.field94.buffer,dstBuffer=surface.field98.buffer;
 const get=DataView.prototype.getUint32,set=DataView.prototype.setUint32;
 let inputLoads=0,outputStores=0;
 try{
  DataView.prototype.getUint32=function(...args){if(this.buffer===srcBuffer)inputLoads++;return get.apply(this,args);};
  DataView.prototype.setUint32=function(...args){if(this.buffer===dstBuffer)outputStores++;return set.apply(this,args);};
  assert.equal(h.stretchBlt(output,x,y,w,height,input,x,y,w,height,0xcc0020),true);
 }finally{DataView.prototype.getUint32=get;DataView.prototype.setUint32=set;}
 assert.deepEqual([inputLoads,outputStores],[64,192]);
 for(let j=-1;j<=height;j++)for(let i=-1;i<=w;i++){
  const pos=at(dest,x+i,y+j),v=j*w+i,inside=i>=0&&i<w&&j>=0&&j<height;
  assert.deepEqual([...surface.field98.subarray(pos,pos+3)],inside?[v^171,255-v,v]:[119,119,119]);
 }
});

test('full-palette native surface copies expand directly into clipped BGR rows',()=>{
 const NativeBytes=Uint8Array,rop=0xcc0020;
 for(const sign of [1,-1]){
  const f=setup();
  for(let i=0;i<256;i++)f.info.set([255-i,i^73,i,211],40+i*4);
  const src=f.dib(21,sign*12,8),dst=f.dib(19,-sign*10),h=f.api.hostServices;
  const s=f.api.createMemoryContext(),d=f.api.createMemoryContext();h.selectObject(s,src);h.selectObject(d,dst);
  const input=f.api.bitmapPixels(src),output=f.api.bitmapPixels(dst),expected=output.slice();
  for(let i=0;i<input.length;i++)input[i]=(i*29)&255;
  // Destination x=-2 clips the first two source columns; y=1 leaves nine rows.
  for(let y=0;y<9;y++)for(let x=0;x<15;x++){
   const v=input[(sign<0?y+2:9-y)*24+x+3];
   expected.set([255-v,v^73,v],(sign>0?y+1:8-y)*60+x*3);
  }
  let staging=0;
  globalThis.Uint8Array=new Proxy(NativeBytes,{construct(type,args){
   if(args.length===1&&args[0]===15*9*3)staging++;
   return Reflect.construct(type,args);
  }});
  try{assert.equal(h.bitBlt(d,-2,1,17,10,s,1,2,rop),true);}
  finally{globalThis.Uint8Array=NativeBytes;}
  assert.deepEqual(output,expected);
  assert.equal(staging,0);
 }
});

test('scaled window previews sample each distinct source row once before Canvas upload',()=>{
 for(const bits of [8,24])for(const topDown of [true,false]){
  const f=setup({wasm:null}),h=f.api.hostServices,hwnd={},w=128,height=96;
  f.ctx.canvas={width:w,height};f.api.bindWindow(hwnd,f.ctx);const dc=h.getDC(hwnd),s=f.api.createMemoryContext();
  for(let i=0;i<256;i++)f.info.set([i^43,i^93,i,0],40+i*4);
  const bitmap=f.dib(17,topDown?-13:13,bits),pixels=f.api.bitmapPixels(bitmap),stride=f.api.describeBitmap(bitmap).stride;
  h.selectObject(s,bitmap);
  for(let y=0;y<13;y++)for(let x=0;x<17;x++){
   const value=(17*y+x)&255,offset=(topDown?y:12-y)*stride+x*(bits/8);
   if(bits===8)pixels[offset]=value;else pixels.set([value^43,value^93,value],offset);
  }
  const floor=Math.floor,expected=new Uint8ClampedArray(w*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<w;x++){
   const v=(17*(1+floor(y*12/height))+1+floor(x*16/w))&255;expected.set([v,v^93,v^43,255],(y*w+x)*4);
  }
  let samples=0;
  try{
   Math.floor=value=>{samples++;return floor(value);};
   assert.equal(h.stretchBlt(dc,0,0,w,height,s,1,1,16,12,0xcc0020),true);
  }finally{Math.floor=floor;}
  assert.equal(samples,height+12*w);assert.deepEqual(f.ctx.frames[0].image.data,expected);
  h.releaseDC(hwnd,dc);
 }
});

test('indexed window blit validates partial palettes after clipping and before Canvas allocation',()=>{
 const f=setup(),h=f.api.hostServices,hwnd={},w=128,height=8;
 f.ctx.canvas={width:w,height};f.api.bindWindow(hwnd,f.ctx);
 const target=h.getDC(hwnd),source=f.api.createMemoryContext();
 f.info.set([3,5,7,81,11,13,17,82],40);
 const bitmap=f.dib(w+1,-height,8,2),pixels=f.api.bitmapPixels(bitmap),stride=f.api.describeBitmap(bitmap).stride;
 h.selectObject(source,bitmap);pixels.fill(239); // Includes the clipped left column and DIB padding.
 const expected=new Uint8ClampedArray(w*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<w;x++){
  const index=(x+y)&1;pixels[y*stride+x+1]=index;
  expected.set(index?[17,13,11,255]:[7,5,3,255],(y*w+x)*4);
 }
 const allocations=[],Bytes=Uint8Array,Words=Uint32Array;
 f.ctx.createImageData=(width,height)=>{
  allocations.push([width,height]);pixels.fill(0);f.api.setBitmapPalette(bitmap,0,Bytes.of(0,0,0,0,0,0,0,0));
  return {width,height,data:new Uint8ClampedArray(width*height*4)};
 };
 const blit=()=>h.bitBlt(target,-1,0,w+1,height,source,0,0,0xcc0020);
 const last=(height-1)*stride+w,original=pixels[last];pixels[last]=2;
 assert.throws(blit,/undefined palette entry/);
 assert.deepEqual(allocations,[]);assert.deepEqual(f.ctx.frames,[]);
 pixels[last]=original;
 const sizes=[];
 const measure=type=>new Proxy(type,{construct(target,args){
  if(typeof args[0]==='number')sizes.push([type.BYTES_PER_ELEMENT,args[0]]);
  return Reflect.construct(target,args);
 }});
 try{
  globalThis.Uint8Array=measure(Bytes);globalThis.Uint32Array=measure(Words);
  assert.equal(blit(),true);
 }finally{globalThis.Uint8Array=Bytes;globalThis.Uint32Array=Words;}
 assert.deepEqual(sizes,[[1,w*height],[4,2]]);
 assert.deepEqual(allocations,[[w,height]]);assert.deepEqual(f.ctx.frames[0].image.data,expected);
 h.releaseDC(hwnd,target);
});

test('indexed conversion stages partial palettes and delegated destination writes',()=>{
 const f=setup();
 f.info.set([1,2,3,0,4,5,6,0],40);
 const limited=f.dib(2,-2,8,2),full=f.dib(2,-2,8),dst=f.dib(2,-2);
 const s=f.api.createMemoryContext(),d=f.api.createMemoryContext(),h=f.api.hostServices;
 h.selectObject(s,limited);h.selectObject(d,dst);
 f.api.bitmapPixels(limited).set([0,1,0,0,0,2]);
 const output=f.api.bitmapPixels(dst),before=output.slice();
 const blit=()=>h.bitBlt(d,0,0,2,2,s,0,0,0xcc0020);
 assert.throws(blit,/undefined palette entry/);assert.deepEqual(output,before);
 h.selectObject(s,full);const input=f.api.bitmapPixels(full);input.set([0,1,0,0,1,0]);
 let writes=0;
 output.set=function(row,offset){if(++writes===1)input.fill(0);Uint8Array.prototype.set.call(this,row,offset);};
 try{assert.equal(blit(),true);}finally{delete output.set;}
 assert.equal(writes,2);
 assert.deepEqual([...output],[1,2,3,4,5,6,0x77,0x77,4,5,6,1,2,3,0x77,0x77]);
});

test('unscaled bitmap copies retain duplicate palette indices, snapshot overlap and reject unimplemented operations',()=>{
 const f=setup();f.info.set([0,0,0,0,7,11,23,0,7,11,23,0,255,255,255,0],40);
 const b=f.dib(4,-1,8,4),h=f.api.hostServices,dc=f.api.createMemoryContext(),p=f.api.bitmapPixels(b);h.selectObject(dc,b);p.set([0,1,2,3]);
 h.stretchBlt(dc,1,0,3,1,dc,0,0,3,1,0xcc0020);assert.deepEqual([...p],[0,0,1,2]);
 const before=p.slice();assert.throws(()=>h.stretchBlt(dc,0,0,4,1,dc,0,0,3,1,0xcc0020),/scaled/);
 assert.throws(()=>h.stretchBlt(dc,0,0,3,1,dc,0,0,3,1,0x8800c6),/SRCCOPY/);assert.deepEqual(p,before);
});

test('overlapping same-DIB SRCCOPY moves padded rows without staging the rectangle',()=>{
 const NativeBytes=Uint8Array;
 for(const sign of [-1,1])for(const down of [false,true]){
  const f=setup(),handle=f.dib(31,sign*24),pixels=f.api.bitmapPixels(handle),stride=f.api.describeBitmap(handle).stride;
  const h=f.api.hostServices,dc=f.api.createMemoryContext();h.selectObject(dc,handle);
  for(let i=0;i<pixels.length;i++)pixels[i]=(i*43+Math.floor(i/stride)*19)&255;
  const before=pixels.slice(),expected=before.slice(),sy=down?1:4,dy=down?4:1;
  const at=(x,y)=>(sign<0?y:23-y)*stride+x*3;
  for(let y=0;y<18;y++)expected.set(before.subarray(at(1,sy+y),at(28,sy+y)),at(3,dy+y));
  const allocations=[];
  globalThis.Uint8Array=new Proxy(NativeBytes,{construct(type,args){
   if(args.length===1&&typeof args[0]==='number')allocations.push(args[0]);
   return Reflect.construct(type,args);
  }});
  try{assert.equal(h.bitBlt(dc,3,dy,27,18,dc,1,sy,0xcc0020),true);}
  finally{globalThis.Uint8Array=NativeBytes;}
  assert.deepEqual(pixels,expected);
  assert.deepEqual(allocations.filter(n=>n===27*18*3),[]);
 }
});

test('same-DIB SRCCOPY moves a full-width clipped band with one overlapping copy',async()=>{
 const original=Uint8Array.prototype.copyWithin,descriptor=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'copyWithin');
 let watched,moves;
 try{
  Uint8Array.prototype.copyWithin=function(to,from,end){
   if(this===watched)moves.push(end-from);
   return original.call(this,to,from,end);
  };
  const {createBrowserSurfacePlatform:make}=await import('../../web/petz/browser-surface-platform.js?packedSelfCopy');
  for(const bits of [8,24])for(const sign of [-1,1])for(const down of [false,true]){
   const f=setup(undefined,make),h=f.api.hostServices,w=32,height=10;
   const bitmap=f.dib(w,sign*height,bits),dc=f.api.createMemoryContext();h.selectObject(dc,bitmap);
   watched=f.api.bitmapPixels(bitmap);moves=[];
   const stride=w*bits/8,sy=down?-1:2,dy=down?2:-1;
   for(let i=0;i<watched.length;i++)watched[i]=(i*29+Math.floor(i/stride)*37)&255;
   const before=watched.slice(),expected=before.slice();
   for(let i=1;i<8;i++){
    const from=(sign<0?sy+i:height-1-sy-i)*stride,to=(sign<0?dy+i:height-1-dy-i)*stride;
    expected.set(before.subarray(from,from+stride),to);
   }
   assert.equal(h.bitBlt(dc,0,dy,w,8,dc,0,sy,0xcc0020),true);
   assert.deepEqual(watched,expected);
   assert.deepEqual(moves,[7*stride]);
  }
 }finally{
  if(descriptor)Object.defineProperty(Uint8Array.prototype,'copyWithin',descriptor);
  else delete Uint8Array.prototype.copyWithin;
 }
});
test('same-DIB SRCCOPY finishes delegated source reads before any destination write',()=>{
 const f=setup(),bitmap=f.dib(5,-4),pixels=f.api.bitmapPixels(bitmap),h=f.api.hostServices,dc=f.api.createMemoryContext();
 h.selectObject(dc,bitmap);for(let i=0;i<pixels.length;i++)pixels[i]=i;
 const before=pixels.slice(),failure=Error('source row unavailable'),reads=[];
 pixels.subarray=function(start,end){
  reads.push([start,end]);if(reads.length===2)throw failure;
  return Uint8Array.prototype.subarray.call(this,start,end);
 };
 try{assert.throws(()=>h.bitBlt(dc,1,1,3,3,dc,0,0,0xcc0020),e=>e===failure);}
 finally{delete pixels.subarray;}
 assert.deepEqual(reads,[[0,9],[16,25]]);assert.deepEqual(pixels,before);
});

test('scaled DIB snapshots only visible samples before overlapping writes',()=>{
 for(const sign of [-1,1]){
  const f=setup(),h=f.api.hostServices,bitmap=f.dib(7,sign*5),dc=f.api.createMemoryContext();
  h.selectObject(dc,bitmap);
  const pixels=f.api.bitmapPixels(bitmap),stride=f.api.describeBitmap(bitmap).stride;
  for(let i=0;i<pixels.length;i++)pixels[i]=(i*43+17)&255;
  const original=pixels.slice(),expected=pixels.slice(),at=(x,y)=>(sign<0?y:4-y)*stride+x*3;
  // The first destination pixel is also an input to the third output row.
  for(let y=0;y<3;y++)for(let x=0;x<4;x++){
   const src=at(2+Math.floor(x*5/10),1+Math.floor(y*4/8));
   expected.set(original.subarray(src,src+3),at(3+x,2+y));
  }
  const sizes=[],Bytes=Uint8Array;
  globalThis.Uint8Array=new Proxy(Bytes,{construct(target,args){
   if(typeof args[0]==='number')sizes.push(args[0]);
   return Reflect.construct(target,args);
  }});
  try{assert.equal(h.stretchBlt(dc,3,2,10,8,dc,2,1,5,4,0xcc0020),true);}
  finally{globalThis.Uint8Array=Bytes;}
  assert.deepEqual(pixels,expected);
  assert.ok(sizes.includes(36));assert.ok(!sizes.includes(240));
 }
});

test('scaled copies between separate DIBs write visible samples without a staging allocation',()=>{
 for(const bits of [8,24])for(const sourceSign of [-1,1])for(const targetSign of [-1,1]){
  const f=setup(),h=f.api.hostServices;
  const palette=Uint8Array.from({length:1024},(_,i)=>(i*13+(i>>2)*3)&255);
  f.info.set(palette,40);
  const source=f.dib(7,sourceSign*5,bits),target=f.dib(7,targetSign*5);
  const sourcePitch=f.api.describeBitmap(source).stride;
  const src=f.api.bitmapPixels(source),dst=f.api.bitmapPixels(target),pitch=f.api.describeBitmap(target).stride;
  const a=f.api.createMemoryContext(),b=f.api.createMemoryContext();
  h.selectObject(a,source);h.selectObject(b,target);
  for(let i=0;i<src.length;i++)src[i]=(i*47+9)&255;
  dst.fill(0xde);const expected=dst.slice();
  for(let y=0;y<3;y++)for(let x=0;x<4;x++){
   const sx=2+Math.floor((x+6)*5/10),sy=1+Math.floor(y*4/8);
   const from=(sourceSign<0?sy:4-sy)*sourcePitch+sx*(bits/8),to=(targetSign<0?y+2:2-y)*pitch+x*3;
   const color=src[from]*4;
   expected.set(bits===8?palette.subarray(color,color+3):src.subarray(from,from+3),to);
  }
  const Bytes=Uint8Array,sizes=[];
  globalThis.Uint8Array=new Proxy(Bytes,{construct(type,args){
   if(typeof args[0]==='number')sizes.push(args[0]);
   return Reflect.construct(type,args);
  }});
  try{assert.equal(h.stretchBlt(b,-6,2,10,8,a,2,1,5,4,0xcc0020),true);}
  finally{globalThis.Uint8Array=Bytes;}
  assert.deepEqual(dst,expected);assert.deepEqual(sizes,[]);
 }
});

test('short indexed palette stretches preserve missing colors without a staging allocation',()=>{
 const f=setup(),h=f.api.hostServices;
 f.info.set([7,8,9,0,41,42,43,0],40);
 const source=f.dib(3,-1,8,2),target=f.dib(5,2),a=f.api.createMemoryContext(),b=f.api.createMemoryContext();
 h.selectObject(a,source);h.selectObject(b,target);
 f.api.bitmapPixels(source).set([1,9,0,0xff]);
 const pixels=f.api.bitmapPixels(target);pixels.fill(0xdd);
 const sizes=[],Bytes=Uint8Array;
 globalThis.Uint8Array=new Proxy(Bytes,{construct(type,args){
  if(typeof args[0]==='number')sizes.push(args[0]);
  return Reflect.construct(type,args);
 }});
 try{assert.equal(h.stretchBlt(b,-1,-2,6,4,a,0,0,3,1,0xcc0020),true);}
 finally{globalThis.Uint8Array=Bytes;}
 const row=[41,42,43,0,0,0,0,0,0,7,8,9,7,8,9,0xdd];
 assert.deepEqual([...pixels],[...row,...row]);assert.deepEqual(sizes,[]);
});

test('shell StretchBlt samples each visible vertical interval once and preserves original scaled DIB pixels',()=>{
 // The original scalar loop computed both sampling intervals anew for each pixel.
 const interval=(p,src,dst)=>dst>=src?[Math.floor((p+.5)*src/dst),Math.floor((p+.5)*src/dst)+1]:
  [p===0?0:Math.floor((p-.5)*src/dst)+1,Math.floor((p+.5)*src/dst)+1];
 for(const topDown of [false,true])for(const shared of [false,true])for(const [x,y,width,height] of [[1,1,17,19],[-2,-1,8,7],[16,18,8,15],[21,1,17,19]]){
  const f=setup(),shell=createBrowserShellBitmapPlatform(f.memory,f.api,{hostServices:{}}).hostServices;
  const source=f.dib(19,topDown?-21:21),dest=shared?source:f.dib(19,topDown?21:-21);
  const src=f.api.bitmapPixels(source),dst=f.api.bitmapPixels(dest),a=f.api.describeBitmap(source),b=f.api.describeBitmap(dest);
  for(let i=0;i<src.length;i++)src[i]=(i*57+(i>>4)*13)&255;
  if(!shared)dst.fill(0xab);
  const input=src.slice(),expected=dst.slice(),sw=12,sh=10,sx=1,sy=1;
  const offset=(info,col,row)=>(info.topDown?row:info.height-1-row)*info.stride+col*3;
  for(let row=Math.max(0,-y);row<Math.min(height,b.height-y);row++)for(let col=Math.max(0,-x);col<Math.min(width,b.width-x);col++){
   const [left,right]=interval(col,sw,width),[top,bottom]=interval(row,sh,height),rgb=[255,255,255];
   for(let yy=top;yy<bottom;yy++)for(let xx=left;xx<right;xx++){
    const at=offset(a,sx+xx,sy+yy);for(let ch=0;ch<3;ch++)rgb[ch]&=input[at+ch];
   }
   expected.set(rgb,offset(b,x+col,y+row));
  }
  const sourceDC=f.api.createMemoryContext(),destDC=shared?sourceDC:f.api.createMemoryContext();
  shell.selectObject(sourceDC,source);if(!shared)shell.selectObject(destDC,dest);
  const floor=Math.floor;let floors=0;
  try{
   Math.floor=n=>{floors++;return floor(n);};
   assert.equal(shell.stretchBlt(destDC,x,y,width,height,sourceDC,sx,sy,sw,sh,0xcc0020),true);
  }finally{Math.floor=floor;}
  assert.deepEqual(dst,expected);if(!shared)assert.deepEqual(src,input);
  if(x===1)assert.equal(floors,2*height*(width+1));
  if(x===21)assert.equal(floors,0);
 }
});

test('shell thumbnail scaling uses one private BGR colour row per blit and keeps delegated writes independent',()=>{
  const original=Uint8Array.prototype.set,source=readFileSync(new URL('../../web/petz/browser-shell-bitmap-platform.js',import.meta.url),'utf8');
  const triple='[255,255,255]';assert.equal(source.split(triple).length,2);
  let seen=[];
  const make=new Function('allocated',source.replace('export function','function').replace(triple,`allocated(${triple})`)+';return createBrowserShellBitmapPlatform;')(value=>{seen.push(value);return value;});
  const f=setup(),shell=make(f.memory,f.api,{hostServices:{}}).hostServices;
  const a=f.dib(2,-2),b=f.dib(5,6),input=f.api.bitmapPixels(a),output=f.api.bitmapPixels(b);
  input.set([1,2,3,4,5,6,90,90,7,8,9,10,11,12,90,90]);
  const s=f.api.createMemoryContext(),d=f.api.createMemoryContext();shell.selectObject(s,a);shell.selectObject(d,b);
  const expect=output.slice();for(let y=0;y<6;y++)for(let x=0;x<5;x++){
   const from=Math.floor((y+0.5)*2/6)*8+Math.floor((x+0.5)*2/5)*3;
   expect.set(input.subarray(from,from+3),(5-y)*16+x*3);
  }
  assert.equal(shell.stretchBlt(d,0,0,5,6,s,0,0,2,2,0xcc0020),true);
  assert.deepEqual(output,expect);assert.equal(seen.length,1);
  seen=[];const retained=[];
  output.set=function(value,offset){retained.push(value);return original.call(this,value,offset);};
  shell.stretchBlt(d,0,0,5,6,s,0,0,2,2,0xcc0020);
  assert.equal(seen.length,30);assert.equal(new Set(retained).size,30);assert.deepEqual(retained[0],[1,2,3]);assert.deepEqual(retained.at(-1),[10,11,12]);
  assert.deepEqual([...output],[...expect]);
});

test('shell thumbnail scaling invokes a native writer returned by a getter without reading its call property',()=>{
 const f=setup(),shell=createBrowserShellBitmapPlatform(f.memory,f.api,{hostServices:{}}).hostServices;
 const a=f.dib(2,-1),b=f.dib(4,-1),s=f.api.createMemoryContext(),d=f.api.createMemoryContext();
 shell.selectObject(s,a);shell.selectObject(d,b);f.api.bitmapPixels(a).set([1,2,3,4,5,6]);
 const output=f.api.bitmapPixels(b),writer=output.set,oldCall=Object.getOwnPropertyDescriptor(writer,'call');
 let reads=0;
 Object.defineProperty(output,'set',{configurable:true,get(){
  if(++reads===1)Object.defineProperty(writer,'call',{configurable:true,get(){throw Error('unexpected writer.call lookup');}});
  return writer;
 }});
 try{shell.stretchBlt(d,0,0,4,1,s,0,0,2,1,0xcc0020);}
 finally{if(oldCall)Object.defineProperty(writer,'call',oldCall);else delete writer.call;delete output.set;}
 assert.equal(reads,4);assert.deepEqual([...output],[1,2,3,1,2,3,4,5,6,4,5,6]);
});

test('shell thumbnail scaling isolates values given to writers installed before module load',async()=>{
 for(const [name,proto] of [['byte',Uint8Array.prototype],['typed',Object.getPrototypeOf(Uint8Array.prototype)]]){
  const descriptor=Object.getOwnPropertyDescriptor(proto,'set'),original=proto.set,values=[];let watched;
  try{
   proto.set=function(value,...rest){if(this===watched)values.push(value);return original.call(this,value,...rest);};
   const {createBrowserShellBitmapPlatform:make}=await import(`../../web/petz/browser-shell-bitmap-platform.js?before-${name}-writer`);
   const f=setup(),shell=make(f.memory,f.api,{hostServices:{}}).hostServices;
   const a=f.dib(2,-1),b=f.dib(4,-1),s=f.api.createMemoryContext(),d=f.api.createMemoryContext();
   shell.selectObject(s,a);shell.selectObject(d,b);f.api.bitmapPixels(a).set([1,2,3,4,5,6]);watched=f.api.bitmapPixels(b);
   shell.stretchBlt(d,0,0,4,1,s,0,0,2,1,0xcc0020);
   assert.equal(new Set(values).size,4);assert.deepEqual(values,[[1,2,3],[1,2,3],[4,5,6],[4,5,6]]);
  }finally{if(descriptor)Object.defineProperty(proto,'set',descriptor);else delete proto.set;}
 }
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

test('display-to-display BitBlt snapshots only the requested pixels before overlapping presentation',()=>{
 const saved=Object.getOwnPropertyDescriptor(globalThis,'CanvasRenderingContext2D'),reads=[];
 class Context{
  constructor(){this.canvas={width:640,height:480};this.frame=null;}
  createImageData(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4)};}
  getImageData(x,y,w,h){
   reads.push([x,y,w,h]);
   const image=this.createImageData(w,h);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)image.data.set([x+i,y+j,90,27],4*(j*w+i));
   return image;
  }
  putImageData(image,x,y){this.frame={image,x,y};}
 }
 Object.defineProperty(globalThis,'CanvasRenderingContext2D',{configurable:true,value:Context});
 try{
  const writes=[],f=setup({onDisplayWrite:(...args)=>writes.push(args)}),hwnd={},ctx=new Context(),h=f.api.hostServices;
  f.api.bindWindow(hwnd,ctx);const dc=h.getDC(hwnd);
  const world={...f.memory.hostServices,...h,global6626b0:dc,getNativeSurfaceBlitStackBytes:n=>new Uint8Array(n)};
  const display=createNativeWorldRendererSurfaces(world).constructSurface(f.alloc(0xac));
  display.flag4=1;display.field14=640;display.field18=480;
  createNativeSurfaceBlit(world).blit(display,display,{field0:12,field4:15,field8:14,fieldc:17},{field0:13,field4:16,field8:15,fieldc:18},0);
  assert.deepEqual(writes,[[ctx.canvas,undefined]]);
  assert.deepEqual(reads,[[12,15,2,2]]);
  assert.deepEqual([ctx.frame.x,ctx.frame.y],[13,16]);
  assert.deepEqual([...ctx.frame.image.data],[12,15,90,255,13,15,90,255,12,16,90,255,13,16,90,255]);
  // Clip the left edge of the source and the top edge of the destination.
  // The surviving source and destination still share three pixels on row 2.
  reads.length=0;writes.length=0;
  createNativeSurfaceBlit(world).blit(display,display,{field0:-1,field4:1,field8:4,fieldc:5},{field0:0,field4:-1,field8:5,fieldc:3},0);
  assert.deepEqual(reads,[[0,2,4,3]]);
  assert.deepEqual([ctx.frame.x,ctx.frame.y,ctx.frame.image.width,ctx.frame.image.height],[1,0,4,3]);
  const clipped=[];
  for(let y=2;y<5;y++)for(let x=0;x<4;x++)clipped.push(x,y,90,255);
  assert.deepEqual([...ctx.frame.image.data],clipped);
  assert.deepEqual(writes,[[ctx.canvas,undefined]]);
  h.releaseDC(hwnd,dc);
 }finally{
  if(saved)Object.defineProperty(globalThis,'CanvasRenderingContext2D',saved);else delete globalThis.CanvasRenderingContext2D;
 }
});

test('native background photo SRCCOPY reads only the selected desktop and overlapping child pixels',()=>{
 const saved=Object.getOwnPropertyDescriptor(globalThis,'CanvasRenderingContext2D'),offscreen=Object.getOwnPropertyDescriptor(globalThis,'OffscreenCanvasRenderingContext2D'),reads=[];
 class Context{
  constructor(id,width,height){this.id=id;this.canvas={width,height};}
  createImageData(){} putImageData(){}
  getImageData(x,y,w,h){
   reads.push([this.id,x,y,w,h]);const data=new Uint8ClampedArray(w*h*4);
   for(let j=0;j<h;j++)for(let i=0;i<w;i++)data.set([this.id,x+i,y+j,0],(j*w+i)*4);
   return {data};
  }
 }
 class OffscreenContext extends Context{}
 Object.defineProperty(globalThis,'CanvasRenderingContext2D',{configurable:true,value:Context});
 Object.defineProperty(globalThis,'OffscreenCanvasRenderingContext2D',{configurable:true,value:OffscreenContext});
 try{
  const desktop={},first={},front={},disjoint={};
  const positions=new Map([[first,{x:9,y:2}],[front,{x:12,y:4}],[disjoint,{x:18,y:9}]]);
  const f=setup({screenWindow:hwnd=>positions.get(hwnd)}),h=f.api.hostServices;
  const native=new OffscreenContext(1,20,12);
  const wrapper={canvas:native.canvas,getImageData:native.getImageData.bind(native),createImageData:native.createImageData.bind(native),putImageData:native.putImageData.bind(native)};
  registerBrowserWorkerDisplayContext(wrapper,native);f.api.bindWindow(desktop,wrapper);
  for(const [hwnd,id,w,height] of [[first,2,4,5],[front,3,3,2],[disjoint,4,5,6]])f.api.bindWindow(hwnd,new Context(id,w,height));
  f.api.setDesktopWindow(desktop);
  const source=h.getDC(null),dest=f.api.createMemoryContext(),picture=f.dib(5,4),pixels=f.api.bitmapPixels(picture);
  h.selectObject(dest,picture);pixels.fill(0x77);
  assert.equal(h.stretchBlt(dest,0,0,5,4,source,10,3,5,4,0xcc0020),true);
  const expected=new Uint8Array(64).fill(0x77);
  for(let y=3;y<7;y++)for(let x=10;x<15;x++){
   const bgr=x>=12&&y>=4&&y<6?[y-4,x-12,3]:x<13?[y-2,x-9,2]:[y,x,1];
   expected.set(bgr,(6-y)*16+(x-10)*3);
  }
  assert.deepEqual(pixels,expected);
  assert.deepEqual(reads,[[1,10,3,5,4],[2,1,1,3,4],[3,0,0,3,2],[4,0,0,1,1]]);
  // Shrinking a screen copy samples this same composed region at x=0,1,3 and y=0,2.
  pixels.fill(0x77);reads.length=0;
  assert.equal(h.stretchBlt(dest,1,1,3,2,source,10,3,5,4,0xcc0020),true);
  const scaled=new Uint8Array(64).fill(0x77);
  for(let y=0;y<2;y++)for(let x=0;x<3;x++){
   const from=(3-2*y)*16+[0,1,3][x]*3;
   scaled.set(expected.subarray(from,from+3),(2-y)*16+(x+1)*3);
  }
  assert.deepEqual(pixels,scaled);
  assert.deepEqual(reads,[[1,10,3,5,4],[2,1,1,3,4],[3,0,0,3,2],[4,0,0,1,1]]);
  pixels.fill(0x77);reads.length=0;
  const clipped=new Uint8Array(64).fill(0x77);
  for(let y=0;y<3;y++)for(let x=0;x<4;x++){
   const from=(3-Math.floor((y+5)/2))*16+Math.floor((x+6)/2)*3;
   clipped.set(expected.subarray(from,from+3),(3-y)*16+x*3);
  }
  const allocs=[],Bytes=Uint8Array;
  globalThis.Uint8Array=new Proxy(Bytes,{construct(target,args){
   if(typeof args[0]==='number')allocs.push(args[0]);
   return Reflect.construct(target,args);
  }});
  try{assert.equal(h.stretchBlt(dest,-6,-5,10,8,source,10,3,5,4,0xcc0020),true);}
  finally{globalThis.Uint8Array=Bytes;}
  assert.deepEqual(pixels,clipped);
  assert.deepEqual(allocs,[5*4*3]); // Only the composited source snapshot.
  assert.deepEqual(reads,[[1,10,3,5,4],[2,1,1,3,4],[3,0,0,3,2],[4,0,0,1,1]]);
  pixels.fill(0x77);
  // A custom late-bound child keeps the original full reads on every context.
  const custom=new Context(5,7,8),extra={};custom.getImageData=custom.getImageData.bind(custom);
  positions.set(extra,{x:19,y:11});f.api.bindWindow(extra,custom);reads.length=0;
  assert.equal(h.stretchBlt(dest,0,0,5,4,source,10,3,5,4,0xcc0020),true);
  assert.deepEqual(pixels,expected);assert.deepEqual(reads,[[1,0,0,20,12],[2,0,0,4,5],[3,0,0,3,2],[4,0,0,5,6],[5,0,0,7,8]]);
 }finally{
  if(saved)Object.defineProperty(globalThis,'CanvasRenderingContext2D',saved);else delete globalThis.CanvasRenderingContext2D;
  if(offscreen)Object.defineProperty(globalThis,'OffscreenCanvasRenderingContext2D',offscreen);else delete globalThis.OffscreenCanvasRenderingContext2D;
 }
});

test('packed adoption bitmap import and postcard readback copy matching scanlines as one range',async()=>{
 const original=Uint8Array.prototype.set,descriptor=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'set');
 let watched=null,copies=[];
 Uint8Array.prototype.set=function(data,...args){
  if(watched&&data.buffer===watched)copies.push(data.byteLength);
  return Reflect.apply(original,this,[data,...args]);
 };
 try{
  const {createBrowserSurfacePlatform:make}=await import('../../web/petz/browser-surface-platform.js?packedDibScanlines');
  const f=setup(undefined,make),h=f.api.hostServices,dc=f.api.createDisplayContext();
  const width=16,height=5,rowBytes=width*3;
  f.d.setInt32(4,width,true);f.d.setInt32(8,height,true);f.d.setUint16(14,24,true);
  const input=f.alloc(height*rowBytes+3);
  for(let i=0;i<input.length;i++)input[i]=(i*7+5)%251;
  watched=input.buffer;const handle=h.createDIBitmap(dc,f.info,4,input,f.info,0);watched=null;
  const imported=copies;const stored=f.api.bitmapPixels(handle);
  assert.deepEqual([...stored],[...input.subarray(0,height*rowBytes)]);
  for(const sign of [1,-1]){
   f.d.setInt32(8,sign*height,true);const out=f.alloc(3*rowBytes+3);out.fill(191);
   copies=[];watched=stored.buffer;assert.equal(h.getDIBits(dc,handle,1,3,out,f.info,0),3);watched=null;
   const expected=new Uint8Array(out.length).fill(191);
   for(let i=0;i<3;i++){const row=sign===1?i+1:3-i;expected.set(input.subarray(row*rowBytes,(row+1)*rowBytes),i*rowBytes);}
   assert.deepEqual([...out],[...expected]);
   if(sign===1)assert.deepEqual(copies,[3*rowBytes]);else assert.deepEqual(copies,[rowBytes,rowBytes,rowBytes]);
  }
  assert.deepEqual(imported,[height*rowBytes]);
  const top=f.dib(width,-height),topPixels=f.api.bitmapPixels(top),partial=f.alloc(2*rowBytes);
  topPixels.set(input.subarray(0,height*rowBytes));copies=[];watched=topPixels.buffer;
  assert.equal(h.getDIBits(dc,top,0,2,partial,f.info,0),2);watched=null;
  assert.deepEqual([...partial],[...input.subarray(3*rowBytes,5*rowBytes)]);
  assert.deepEqual(copies,[2*rowBytes]);
 }finally{if(descriptor)Object.defineProperty(Uint8Array.prototype,'set',descriptor);else delete Uint8Array.prototype.set;}
});

test('24-bit adoption bitmap import preserves padding and readback batches contiguous rows',async()=>{
 const original=Uint8Array.prototype.set,descriptor=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'set');
 let watched=null,copies=[];
 Uint8Array.prototype.set=function(data,...args){
  if(watched&&data.buffer===watched)copies.push(data.byteLength);
  return Reflect.apply(original,this,[data,...args]);
 };
 try{
  const {createBrowserSurfacePlatform:make}=await import('../../web/petz/browser-surface-platform.js?dibScanlines');
  for(const sign of [1,-1]){
   const f=setup(undefined,make),h=f.api.hostServices,dc=f.api.createDisplayContext();
   const width=17,height=4,stride=52,rowBytes=51;
   f.d.setInt32(4,width,true);f.d.setInt32(8,sign*height,true);f.d.setUint16(14,24,true);
   const input=f.alloc(stride*height);for(let i=0;i<input.length;i++)input[i]=(i*7+5)%251;
   watched=input.buffer;copies=[];const handle=h.createDIBitmap(dc,f.info,4,input,f.info,0);watched=null;
   const stored=f.api.bitmapPixels(handle),expected=new Uint8Array(stride*height).fill(0x77);
   for(let y=0;y<height;y++){
    const at=(sign>0?y:height-1-y)*stride;expected.set(input.subarray(at,at+rowBytes),y*stride);
   }
   assert.deepEqual([...stored],[...expected]);assert.deepEqual(copies,[51,51,51,51]);
   const out=f.alloc(stride*2+3);out.fill(191);
   f.d.setInt32(8,-sign*height,true);watched=stored.buffer;copies=[];
   assert.equal(h.getDIBits(dc,handle,1,2,out,f.info,0),2);watched=null;
   const want=new Uint8Array(out.length).fill(191);
   for(let y=0;y<2;y++){
    const at=(sign>0?2-y:1+y)*stride;want.set(expected.subarray(at,at+rowBytes),y*stride);want[y*stride+rowBytes]=0;
   }
   assert.deepEqual([...out],[...want]);assert.deepEqual(copies,sign>0?[rowBytes,rowBytes]:[2*stride]);
  }
 }finally{if(descriptor)Object.defineProperty(Uint8Array.prototype,'set',descriptor);else delete Uint8Array.prototype.set;}
});

test('24-bit DIB readback preserves sequential writes when output aliases the bitmap',()=>{
 const f=setup(),dc=f.api.createDisplayContext(),handle=f.dib(2,2),pixels=f.api.bitmapPixels(handle);
 for(let i=0;i<pixels.length;i++)pixels[i]=i+1;
 const dst=f.memory.bytes(pixels,3,8);
 assert.equal(f.api.hostServices.getDIBits(dc,handle,0,1,dst,f.info,0),1);
 assert.deepEqual([...pixels],[1,2,3,1,2,3,1,2,3,0,0,12,13,14,15,16]);
});

test('padded matching DIB scanlines export through a single source view and clear padding',async()=>{
 const old=Uint8Array.prototype.subarray,descriptor=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'subarray');
 let watched=null,views=0;
 Uint8Array.prototype.subarray=function(...args){if(this===watched)views++;return old.apply(this,args);};
 try{
  const {createBrowserSurfacePlatform:make}=await import('../../web/petz/browser-surface-platform.js?dibScanlinePadding');
  for(const height of [32,-32]){
   const f=setup(undefined,make),h=f.api.hostServices,dc=f.api.createMemoryContext(),w=63,lines=26,stride=192;
   const handle=f.dib(w,height),raw=f.api.bitmapPixels(handle);
   for(let i=0;i<raw.length;i++)raw[i]=1+i%251;
   const out=f.alloc(stride*lines+3),ref=f.alloc(out.length);ref.set=Uint8Array.prototype.set;
   assert.equal(h.getDIBits(dc,handle,2,lines,ref,f.info,0),lines);
   watched=raw;views=0;
   assert.equal(h.getDIBits(dc,handle,2,lines,out,f.info,0),lines);
   watched=null;assert.equal(views,1);assert.deepEqual([...out],[...ref]);
   for(let y=0;y<lines;y++)assert.deepEqual([...out.slice(y*stride+w*3,(y+1)*stride)],[0,0,0]);
   assert.deepEqual([...out.slice(-3)],[0x77,0x77,0x77]);
  }
 }finally{
  if(descriptor)Object.defineProperty(Uint8Array.prototype,'subarray',descriptor);else delete Uint8Array.prototype.subarray;
 }
});
test('indexed and monochrome DIB readback copies BGR triples without per-pixel palette views',async()=>{
 const old=Uint8Array.prototype.subarray,descriptor=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'subarray');
 let watching=false,views=0;
 Uint8Array.prototype.subarray=function(start,end){
  if(watching&&end-start===3)views++;
  return old.apply(this,arguments);
 };
 try{
  const {createBrowserSurfacePlatform:make}=await import('../../web/petz/browser-surface-platform.js?dibPaletteTriples');
  for(const bits of [1,8]){
   const f=setup(undefined,make),h=f.api.hostServices,dc=f.api.createDisplayContext(),w=63,height=32,stride=192;
   f.info.set([1,2,3,97,11,12,13,98,21,22,23,99,31,32,33,100],40);
   const bitmap=bits===1?h.createBitmap(w,height,1,1,null):f.dib(w,height,8,4);
   const raw=f.api.bitmapPixels(bitmap);
   for(let i=0;i<raw.length;i++)raw[i]=bits===1?(i*37)&255:i%4;
   f.d.setInt32(4,w,true);f.d.setInt32(8,-height,true);f.d.setUint16(14,24,true);
   const lines=30,bytes=stride*lines,fast=f.alloc(bytes+3),reference=f.alloc(bytes+3);
   // A writer installed by an adapter keeps the delegated RGB-triple calls.
   reference.set=Uint8Array.prototype.set;
   watching=true;views=0;
   assert.equal(h.getDIBits(dc,bitmap,1,lines,reference,f.info,0),lines);
   assert.equal(views,w*lines);views=0;
   assert.equal(h.getDIBits(dc,bitmap,1,lines,fast,f.info,0),lines);
   assert.equal(views,0);watching=false;
   assert.deepEqual([...fast],[...reference]);
   for(let y=0;y<lines;y++)assert.deepEqual([...fast.subarray(y*stride+w*3,(y+1)*stride)],[0,0,0]);
   assert.deepEqual([...fast.subarray(bytes)],[119,119,119]);
  }
 }finally{
  if(descriptor)Object.defineProperty(Uint8Array.prototype,'subarray',descriptor);
  else delete Uint8Array.prototype.subarray;
 }
});

test('DIB fast paths preserve hooked source length reads and bitmap ownership',()=>{
 const f=setup(),h=f.api.hostServices,dc=f.api.createDisplayContext();
 f.d.setInt32(4,2,true);f.d.setInt32(8,1,true);f.d.setUint16(14,24,true);
 const src=f.alloc(8);src.set([1,2,3,4,5,6,97,98]);let imports=0;
 Object.defineProperty(src,'length',{get(){if(++imports>1)throw Error('unexpected second import length read');return 8;}});
 const bitmap=h.createDIBitmap(dc,f.info,4,src,f.info,0);assert.ok(bitmap);
 assert.equal(imports,1);assert.equal(f.api.diagnostics().ownedBitmaps,1);
 const pixels=f.api.bitmapPixels(bitmap),out=f.alloc(8);let reads=0;
 Object.defineProperty(pixels,'length',{get(){reads++;throw Error('unexpected readback length read');}});
 assert.equal(h.getDIBits(dc,bitmap,0,0,out,f.info,0),0);assert.equal(reads,0);
 assert.deepEqual([...out],new Array(8).fill(0x77));
 assert.equal(h.getDIBits(dc,bitmap,0,1,out,f.info,0),1);assert.equal(reads,0);
 assert.deepEqual([...out],[1,2,3,4,5,6,0,0]);
 assert.equal(h.deleteObject(bitmap),true);assert.deepEqual(f.api.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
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

test('indexed same-bitmap scrolling skips a full palette scan on every blit',async()=>{
 const proto=Uint8Array.prototype,original=proto.every,descriptor=Object.getOwnPropertyDescriptor(proto,'every');
 let visits=0;
 proto.every=function(fn,thisArg){return original.call(this,(value,i,array)=>{
  if(array.length===1024)visits++;return fn.call(thisArg,value,i,array);
 });};
 try{
  const {createBrowserSurfacePlatform:make}=await import('../../web/petz/browser-surface-platform.js?scrollPalette');
  const f=setup(undefined,make),h=f.api.hostServices,dc=f.api.createMemoryContext();
  const bitmap=f.dib(8,3,8,256),other=f.dib(8,3,8,256),otherDC=f.api.createMemoryContext();
  h.selectObject(dc,bitmap);h.selectObject(otherDC,other);
  const pixels=f.api.bitmapPixels(bitmap);for(let i=0;i<pixels.length;i++)pixels[i]=i;
  const want=pixels.slice();
  for(const [x,y,sx,sy] of [[1,0,0,0],[0,1,1,0],[0,0,0,1]]){
   const old=want.slice();for(let j=0;j<2;j++)for(let i=0;i<7;i++)want[(2-y-j)*8+x+i]=old[(2-sy-j)*8+sx+i];
   assert.ok(h.bitBlt(dc,x,y,7,2,dc,sx,sy,0xcc0020));assert.deepEqual(pixels,want);
  }
  assert.equal(visits,0,'three 256-colour self blits need no RGBQUAD comparisons');
  h.bitBlt(otherDC,0,0,8,3,dc,0,0,0xcc0020);
  assert.equal(visits,1024,'independent equal palettes still compare every entry');
  assert.deepEqual(f.api.bitmapPixels(other),want);
 }finally{if(descriptor)Object.defineProperty(proto,'every',descriptor);else delete proto.every;}
});

test('same-bitmap scrolling honors a delegated palette comparison',()=>{
 const f=setup(),h=f.api.hostServices,dc=f.api.createMemoryContext();let comparisons=0;
 f.info.slice=function(start,end){const palette=Uint8Array.prototype.slice.call(this,start,end);
  palette.every=()=>{comparisons++;return false;};return palette;
 };
 const bitmap=f.dib(4,-1,8,2);h.selectObject(dc,bitmap);
 const pixels=f.api.bitmapPixels(bitmap);pixels.set([1,1,1,1]);
 assert.ok(h.bitBlt(dc,1,0,3,1,dc,0,0,0xcc0020));
 assert.equal(comparisons,1);assert.deepEqual([...pixels],[1,0,0,0],'the delegated mismatch remaps duplicate colours to the first index');
});

test('same-bitmap scrolling compares distinct palette views returned by one descriptor',()=>{
 const f=setup(),h=f.api.hostServices,dc=f.api.createMemoryContext();
 // The public allocator makes a private descriptor. Capture that descriptor
 // at registration to exercise the accessor boundary through a real BitBlt.
 const set=WeakMap.prototype.set;let descriptor,bitmap;
 try{
  WeakMap.prototype.set=function(key,value){
   if(key?.kind==='browser-bitmap'&&value?.bitsPerPixel===8)descriptor=value;
   return set.call(this,key,value);
  };
  bitmap=f.dib(4,-1,8,3);
 }finally{WeakMap.prototype.set=set;}
 h.selectObject(dc,bitmap);
 const a=descriptor.palette,b=a.slice();b[8]=9;let reads=0;
 Object.defineProperty(descriptor,'palette',{get(){++reads;return reads===1||reads===3?a:b;}});
 const pixels=f.api.bitmapPixels(bitmap);pixels.set([1,1,1,1]);
 assert.ok(h.bitBlt(dc,1,0,3,1,dc,0,0,0xcc0020));
 assert.deepEqual([...pixels],[1,0,0,0],'different tables remap duplicate colours to the first index');
});

test('same-bitmap scrolling preserves a detached palette failure before moving pixels',()=>{
 const f=setup(),h=f.api.hostServices,dc=f.api.createMemoryContext();let palette;
 f.info.slice=function(start,end){return palette=Uint8Array.prototype.slice.call(this,start,end);};
 const bitmap=f.dib(4,-1,8,2);h.selectObject(dc,bitmap);
 const pixels=f.api.bitmapPixels(bitmap);pixels.set([1,0,1,0]);
 structuredClone(palette.buffer,{transfer:[palette.buffer]});
 assert.throws(()=>h.bitBlt(dc,1,0,3,1,dc,0,0,0xcc0020),TypeError);
 assert.deepEqual([...pixels],[1,0,1,0]);
});

test('SRCCOPY transfers full-width packed memory bitmap bands in one write',()=>{
 for(const bits of [8,24])for(const sign of [-1,1]){
  const f=setup(),h=f.api.hostServices,w=32,rows=9,bytes=w*(bits/8);
  const a=f.dib(w,sign*rows,bits),b=f.dib(w,sign*rows,bits);
  const src=f.api.createMemoryContext(),dst=f.api.createMemoryContext();
  h.selectObject(src,a);h.selectObject(dst,b);
  const input=f.api.bitmapPixels(a),output=f.api.bitmapPixels(b);
  for(let i=0;i<input.length;i++)input[i]=(i*23+(i>>>4))&255;
  output.fill(211);
  const expected=output.slice(),writes=[],set=Uint8Array.prototype.set;
  for(let y=0;y<6;y++){
   const from=(sign<0?y+2:rows-3-y)*bytes,to=(sign<0?y+1:rows-2-y)*bytes;
   expected.set(input.subarray(from,from+bytes),to);
  }
  try{
   Uint8Array.prototype.set=function(values,...args){
    if(this===output)writes.push(values.length);
    return set.call(this,values,...args);
   };
   assert.equal(h.bitBlt(dst,0,1,w,6,src,0,2,0xcc0020),true);
  }finally{Uint8Array.prototype.set=set;}
  assert.deepEqual(output,expected);
  assert.deepEqual(writes,[6*bytes]);
  const offsets=[];
  input.subarray=function(start,end){offsets.push(start);return Uint8Array.prototype.subarray.call(this,start,end);};
  try{
   output.fill(211);
   assert.equal(h.bitBlt(dst,0,1,w,6,src,0,2,0xcc0020),true);
   assert.deepEqual(output,expected);
   assert.deepEqual(offsets,Array.from({length:6},(_,y)=>(sign<0?y+2:rows-3-y)*bytes));
  }finally{delete input.subarray;}
 }
});

test('Adoption Pledge paints a centred cropped portrait over the certificate and preserves saved pixels',()=>{
 const f=setup(),hwnd={},bitmap=f.dib(7,5),raw=f.api.bitmapPixels(bitmap);
 for(let y=0;y<5;y++)for(let x=0;x<7;x++){
  const transparent=x===0||x===6||y===0||y===4||(x===1&&y===1);
  raw.set(transparent||(x===3&&y===2)?[128,0,0]:[18,54,90],(4-y)*24+x*3);
 }
 const saved=raw.slice(),paper=[211,183,131,255],back=new Uint8ClampedArray(5*3*4);
 for(let i=0;i<15;i++)back.set(paper,i*4);
 f.ctx.canvas={width:40,height:40};
 f.ctx.getImageData=(...rect)=>{assert.deepEqual(rect,[10,11,5,3]);return {data:back};};
 f.api.bindWindow(hwnd,f.ctx);const dc=f.api.hostServices.getDC(hwnd);
 f.api.drawPetPortrait(dc,bitmap,10,11,5,3,true);
 const {image,x,y}=f.ctx.frames[0];
 assert.deepEqual([x,y,image.width,image.height],[10,11,5,3]);
 const pixel=(x,y)=>[...image.data.slice((y*5+x)*4,(y*5+x+1)*4)];
 assert.deepEqual(pixel(0,0),paper);
 assert.deepEqual(pixel(1,0),[90,54,18,255]);
 assert.deepEqual(pixel(2,1),paper);
 assert.deepEqual(raw,saved);f.api.hostServices.releaseDC(hwnd,dc);
});

test('Adoption Pledge reads certificate pixels only for transparent pixels in the visible crop',()=>{
 const f=setup(),hwnd={},bitmap=f.dib(5,3),raw=f.api.bitmapPixels(bitmap);
 raw.fill(0);
 const paper=[143,111,79,255],reads=[];
 f.ctx.canvas={width:40,height:40};
 f.ctx.getImageData=(...rect)=>{
  reads.push(rect);
  return {data:Uint8ClampedArray.from([...paper,...paper,...paper])};
 };
 f.api.bindWindow(hwnd,f.ctx);const dc=f.api.hostServices.getDC(hwnd);
 const paint=()=>{
  f.api.drawPetPortrait(dc,bitmap,10,11,3,1,true);
  return [...f.ctx.frames.at(-1).image.data];
 };
 const black=[0,0,0,255],opaque=[...black,...black,...black];
 assert.deepEqual(paint(),opaque);
 raw.set([128,0,0],16); // Navy left border on the middle row, outside the crop.
 assert.deepEqual(paint(),opaque);
 assert.deepEqual(reads,[]);
 raw.set([128,0,0],19); // Extend the same connected border into view.
 assert.deepEqual(paint(),[...paper,...black,...black]);
 assert.deepEqual(reads,[[10,11,3,1]]);
 f.api.hostServices.releaseDC(hwnd,dc);
});

test('Profile and Adoption Pledge use the same coverage for navy foreground at the photo edge',async()=>{
 const {bindNativePetPortraitCoverage}=await import('../../web/petz/native-pet-portrait-coverage.js');
 const f=setup(),hwnd={},bitmap=f.dib(3,1),raw=f.api.bitmapPixels(bitmap);
 for(let p=0;p<9;p+=3)raw.set([128,0,0],p);
 const before=raw.slice();
 bindNativePetPortraitCoverage(bitmap,Uint8Array.of(5));
 f.ctx.canvas={width:40,height:40};
 const gold=[221,201,100,255];
 f.ctx.getImageData=()=>({data:Uint8ClampedArray.from([...gold,...gold,...gold])});
 f.api.bindWindow(hwnd,f.ctx);
 const dc=f.api.hostServices.getDC(hwnd);
 for(const over of [false,true]){
  f.api.drawPetPortrait(dc,bitmap,0,0,3,1,over);
  const {data}=f.ctx.frames.at(-1).image;
  assert.deepEqual([...data],[0,0,128,255,...(over?gold:[0,0,128,0]),0,0,128,255]);
 }
 assert.deepEqual(raw,before);
 f.api.hostServices.releaseDC(hwnd,dc);
});

test('Desktop clears the backdrop during upload and preserves identical colors in other rooms',()=>{
 const f=setup({wasm:null}),h=f.api.hostServices,hwnd={};
 f.ctx.canvas={width:2,height:1};
 f.api.bindWindow(hwnd,f.ctx);
 f.api.setDesktopWindow(hwnd);
 const source=f.api.createMemoryContext(),bitmap=f.dib(2,-1);
 h.selectObject(source,bitmap);
 f.api.bitmapPixels(bitmap).set([3,254,1,4,254,1]);
 for(const active of [false,true,false]){
  f.api.setDesktopTransparency(active);
  for(const window of [hwnd,null]){
   const dc=h.getDC(window);
   h.bitBlt(dc,0,0,2,1,source,0,0,0xcc0020);
   const pixels=f.ctx.frames.at(-1).image.data;
   assert.deepEqual([...pixels],active?[0,0,0,0,1,254,4,255]:[1,254,3,255,1,254,4,255]);
   h.releaseDC(window,dc);
  }
 }
});
