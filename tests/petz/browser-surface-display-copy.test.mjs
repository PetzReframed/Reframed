import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserWorkerCanvases} from '../../web/petz/browser-worker-canvas.js';

// Differential check of the display copy in stretchBlt: the RGBA words written
// on little-endian hosts must equal the byte-by-byte conversion, which also
// runs when the ImageData's bytes are not word aligned.
const rng=seed=>()=>((seed=Math.imul(seed^(seed>>>15),0x2c1b3c6d)+0x6d2b79f5|0)>>>0)/4294967296;
function run(seed,aligned){
 const r=rng(seed),int=n=>Math.floor(r()*n);
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0x77)}),api=createBrowserSurfacePlatform(memory),h=api.hostServices,alloc=n=>memory.hostServices.allocateNativePetConstruction(n);
 const info=alloc(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,info.length);d.setUint32(0,40,true);d.setUint16(12,1,true);
 const width=1+int(17),height=1+int(9),bits=int(3)?24:8,colors=bits===8?256:0;
 d.setInt32(4,width,true);d.setInt32(8,int(2)?height:-height,true);d.setUint16(14,bits,true);d.setUint32(32,colors,true);
 for(let i=0;i<colors*4;i++)info[40+i]=int(256);
 const output=alloc(4),handle=h.createDIBSection(null,info,0,output,null,123),pixels=api.bitmapPixels(handle);
 for(let i=0;i<pixels.length;i++)pixels[i]=int(256);
 const frames=[],ctx={canvas:{width:1+int(20),height:1+int(12)},
  createImageData(w,hh){const n=w*hh*4,data=aligned?new Uint8ClampedArray(n):new Uint8ClampedArray(new ArrayBuffer(n+4),1+int(3),n);return {width:w,height:hh,data};},
  putImageData(image,x,y){frames.push({x,y,width:image.width,height:image.height,data:[...image.data]});}};
 const hwnd={};api.bindWindow(hwnd,ctx);const dc=h.getDC(hwnd),source=h.createCompatibleDC(dc);h.selectObject(source,handle);
 const w=1+int(width),hh=1+int(height),sx=int(width-w+1),sy=int(height-hh+1);
 const result=h.stretchBlt(dc,int(24)-4,int(14)-3,w,hh,source,sx,sy,w,hh,0xcc0020);
 return {result,frames};
}
test('display stretchBlt writes the same RGBA bytes through words and bytes',()=>{
 let written=0;
 for(let seed=1;seed<=1500;seed++){
  const a=run(seed,true),b=run(seed,false);
  assert.deepEqual(a,b,`seed ${seed}`);written+=a.frames.length;
 }
 assert.ok(written>400,`frames ${written}`);
});

test('display FillRect reads and uploads only the visible native brush rectangle',async t=>{
 class Context{
  canvas={width:640,height:480};
  reads=[];writes=[];
  createImageData(width,height){return {width,height,data:new Uint8ClampedArray(width*height*4).fill(19)};}
  getImageData(x,y,w,h){this.reads.push([x,y,w,h]);if(this.readError)throw this.readError;return this.createImageData(w,h);}
  putImageData(image,x,y){this.writes.push({image,x,y});}
 }
 const key='CanvasRenderingContext2D',previous=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,value:Context});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
 const {createBrowserSurfacePlatform}=await import('../../web/petz/browser-surface-platform.js?display-fill');
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),notifications=[];
 const api=createBrowserSurfacePlatform(memory,{wasm:null,onDisplayWrite:canvas=>notifications.push(canvas)});
 const h=api.hostServices,hwnd={},context=new Context();api.bindWindow(hwnd,context);
 const dc=h.getDC(hwnd),brush=h.createSolidBrush(0x785634),rect=memory.hostServices.allocateNativePetConstruction(16);
 const view=new DataView(rect.buffer,rect.byteOffset,16);
 function fill(...coords){coords.forEach((v,i)=>view.setInt32(i*4,v,true));assert.equal(h.fillRect(dc,rect,brush),1);}
 h.setWindowOrgEx(dc,10,20,null);fill(8,30,18,38);
 assert.deepEqual(context.reads,[[0,10,8,8]]);
 const first=context.writes[0];assert.deepEqual([first.x,first.y,first.image.width,first.image.height],[0,10,8,8]);
 assert.deepEqual([...first.image.data],Array.from({length:64},()=>[0x34,0x56,0x78,255]).flat());
 context.putImageData=Context.prototype.putImageData;
 fill(8,30,18,38);
 assert.deepEqual(context.reads[1],[0,0,640,480]);
 const full=context.writes[1].image.data;
 for(let row=0;row<8;row++)assert.deepEqual(full.slice((10+row)*640*4,((10+row)*640+8)*4),first.image.data.slice(row*32,(row+1)*32));
 assert.equal(full[((10+2)*640+8)*4],19);
 assert.deepEqual(notifications,[context.canvas,context.canvas]);

 for(const [x0,y0,x1,y1] of [[7,40,95,40],[95,40,7,40],[20,18,20,60],[20,60,20,18]]){
  for(const width of [1,2,3]){
   const pen=h.createPen(0,width,0x785634),old=h.selectObject(dc,pen);
   const line=()=>{h.moveToEx(dc,x0,y0,null);assert.equal(h.lineTo(dc,x1,y1),true);};
   delete context.putImageData;line();
   const {image,x,y}=context.writes.at(-1);
   assert.ok(image.data.length<=3*92*4);
   context.putImageData=Context.prototype.putImageData;line();
   const reference=context.writes.at(-1).image;
   for(let row=0;row<image.height;row++){
    const index=((y+row)*640+x)*4;
    assert.deepEqual(image.data.slice(row*image.width*4,(row+1)*image.width*4),reference.data.slice(index,index+image.width*4));
   }
   const painted=pixels=>pixels.reduce((n,value,index)=>n+Number(index%4===3&&value===255),0);
   assert.equal(painted(image.data),painted(reference.data));
   h.selectObject(dc,old);h.deleteObject(pen);
  }
 }
 delete context.putImageData;
 const pen=h.createPen(0,3,0x785634),old=h.selectObject(dc,pen);
 const before=notifications.length;
 fill(700,30,730,38);
 fill(80,60,75,90);
 h.moveToEx(dc,100,-10,null);assert.equal(h.lineTo(dc,110,-10),true);
 for(const {image,x,y} of context.writes.slice(-3)){
  assert.deepEqual([x,y,image.width,image.height],[0,0,1,1]);
  assert.deepEqual([...image.data],[19,19,19,19]);
 }
 assert.deepEqual(context.reads.slice(-3),Array.from({length:3},()=>[0,0,1,1]));
 assert.equal(notifications.length,before+3);
 context.readError=Error('tainted offscreen read');
 assert.throws(()=>fill(700,30,730,38),e=>e===context.readError);
 assert.equal(notifications.length,before+3);
 delete context.readError;h.selectObject(dc,old);h.deleteObject(pen);
 const originalRead=Context.prototype.getImageData;
 Context.prototype.getImageData=function(...args){return originalRead.apply(this,args);};
 fill(8,30,18,38);
 assert.deepEqual(context.reads.at(-1),[0,0,640,480],'a replaced native prototype reader gets its original full display');
});

test('native portrait crop draws the source rectangle without a second ImageData',async t=>{
 class Context{
  canvas={width:640,height:480};allocations=[];writes=[];
  createImageData(width,height){this.allocations.push([width,height]);return {width,height,data:new Uint8ClampedArray(width*height*4)};}
  putImageData(image,x,y,l=0,top=0,w=image.width,h=image.height){
   const shown=[];
   for(let j=0;j<h;j++){const start=((j+top)*image.width+l)*4;shown.push(image.data.slice(start,start+w*4));}
   this.writes.push({x:x+l,y:y+top,shown,args:[...arguments].slice(1)});
  }
 }
 const key='CanvasRenderingContext2D',previous=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,value:Context});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
 const module=await import('../../web/petz/browser-surface-platform.js?portrait-crop');
 const api=module.createBrowserSurfacePlatform(createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}));
 const ctx=new Context(),h=api.hostServices,hwnd={};api.bindWindow(hwnd,ctx);
 const dc=h.getDC(hwnd),bitmap=h.createCompatibleBitmap(dc,128,128),pixels=api.bitmapPixels(bitmap);
 for(let i=0;i<pixels.length;i++)pixels[i]=i%251;
 h.setWindowOrgEx(dc,2,10,null);
 const draw=()=>api.drawPetPortrait(dc,bitmap,10,20,96,80);
 draw();assert.deepEqual(ctx.allocations,[[128,128]]);
 assert.deepEqual(ctx.writes[0].args,[-8,-14,16,24,96,80]);
 ctx.allocations.length=0;ctx.putImageData=Context.prototype.putImageData;draw();
 assert.deepEqual(ctx.allocations,[[128,128],[96,80]]);
 assert.deepEqual(ctx.writes[1].args,[8,10]);
 assert.deepEqual(ctx.writes.map(({x,y})=>[x,y]),[[8,10],[8,10]]);
 assert.deepEqual(ctx.writes[0].shown,ctx.writes[1].shown);
 delete ctx.putImageData;ctx.allocations.length=0;pixels.fill(73);draw();
 assert.deepEqual(ctx.allocations,[]);
 assert.deepEqual([...ctx.writes[2].shown[0].slice(0,4)],[73,73,73,255]);
 assert.notDeepEqual(ctx.writes[0].shown[0],ctx.writes[2].shown[0]);
});

test('main-thread display blits reuse same-size native RGBA uploads and isolate custom writers',async t=>{
 const frames=[];
 let allocations=0;
 class Context{
  canvas={width:4,height:2};
  createImageData(width,height){allocations++;return {width,height,data:new Uint8ClampedArray(width*height*4)};}
  putImageData(image,x,y){frames.push({x,y,pixels:[...image.data]});}
 }
 const key='CanvasRenderingContext2D',previous=Object.getOwnPropertyDescriptor(globalThis,key);
 Object.defineProperty(globalThis,key,{configurable:true,value:Context});
 t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
 const {createBrowserSurfacePlatform}=await import('../../web/petz/browser-surface-platform.js?main-display-upload');
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const api=createBrowserSurfacePlatform(memory,{wasm:null}),h=api.hostServices,hwnd={},ctx=new Context();
 api.bindWindow(hwnd,ctx);
 const dc=h.getDC(hwnd),source=h.createCompatibleDC(dc),bitmap=h.createCompatibleBitmap(dc,2,1);
 h.selectObject(source,bitmap);
 const pixels=api.bitmapPixels(bitmap),blit=(x,w)=>h.bitBlt(dc,x,0,w,1,source,0,0,0xcc0020);
 pixels.set([3,2,1,6,5,4]);blit(0,2);
 pixels.set([9,8,7,12,11,10]);blit(2,2);
 assert.deepEqual(frames,[
  {x:0,y:0,pixels:[1,2,3,255,4,5,6,255]},
  {x:2,y:0,pixels:[7,8,9,255,10,11,12,255]},
 ]);
 assert.equal(allocations,1);
 blit(3,2);blit(3,2);
 assert.deepEqual(frames.at(-1),{x:3,y:0,pixels:[7,8,9,255]});
 assert.equal(allocations,2);
 const retained=[];
 ctx.putImageData=image=>retained.push(image);
 blit(3,2);pixels.set([15,14,13]);blit(3,2);
 assert.notEqual(retained[0],retained[1]);
 assert.deepEqual(retained.map(image=>[...image.data]),[[7,8,9,255],[13,14,15,255]]);
 assert.equal(allocations,4);
 delete ctx.putImageData;
 blit(3,2);
 assert.deepEqual(frames.at(-1),{x:3,y:0,pixels:[13,14,15,255]});
 assert.equal(allocations,4);
});

test('worker display blits reuse one same-size RGBA image without sharing an active upload',t=>{
 const frames=[];
 let allocations=0,nested=null;
 class Context{
  constructor(canvas){this.canvas=canvas;}
  createImageData(width,height){allocations++;return {width,height,data:new Uint8ClampedArray(width*height*4)};}
  putImageData(image,x,y){
   if(nested){const invoke=nested;nested=null;invoke();}
   frames.push({x,y,pixels:[...image.data]});
  }
 }
 class Canvas{
  constructor(width,height){this.width=width;this.height=height;this.context=new Context(this);}
  getContext(){return this.context;}
 }
 for(const [key,value] of Object.entries({OffscreenCanvas:Canvas,OffscreenCanvasRenderingContext2D:Context})){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,value});
  t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});
 }
 const canvas=createBrowserWorkerCanvases({send:()=>assert.fail('detached backing published')}).wrap({});
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const writes=[],api=createBrowserSurfacePlatform(memory,{wasm:null,onDisplayWrite:(_canvas,rect)=>writes.push(rect.width)});
 const h=api.hostServices,hwnd={};api.bindWindow(hwnd,canvas);
 let dc=h.getDC(hwnd);
 const source=h.createCompatibleDC(dc),bitmap=h.createCompatibleBitmap(dc,2,1);
 h.selectObject(source,bitmap);
 const pixels=api.bitmapPixels(bitmap);
 const blit=(x,w)=>h.bitBlt(dc,x,0,w,1,source,0,0,0xcc0020);
 pixels.set([3,2,1,6,5,4]);blit(0,2);
 pixels.set([9,8,7,12,11,10]);blit(4,2);
 assert.deepEqual(frames,[
  {x:0,y:0,pixels:[1,2,3,255,4,5,6,255]},
  {x:4,y:0,pixels:[7,8,9,255,10,11,12,255]}
 ]);
 assert.equal(allocations,1);
 nested=()=>{pixels.fill(99);blit(8,2);};blit(6,2);
 assert.deepEqual(frames.slice(-2),[
  {x:8,y:0,pixels:[99,99,99,255,99,99,99,255]},
  {x:6,y:0,pixels:[7,8,9,255,10,11,12,255]}
 ]);
 assert.equal(allocations,2);
 const allocate=memory.hostServices.allocateNativePetConstruction;
 const info=allocate(48),header=new DataView(info.buffer,info.byteOffset,info.byteLength);
 header.setUint32(0,40,true);header.setInt32(4,2,true);header.setInt32(8,1,true);
 header.setUint16(12,1,true);header.setUint16(14,8,true);header.setUint32(32,2,true);
 info.set([1,2,3,0,4,5,6,0],40);
 const indexed=h.createDIBSection(null,info,0,allocate(4),null,0);
 api.bitmapPixels(indexed).set([1,0]);h.selectObject(source,indexed);blit(3,2);
 assert.deepEqual(frames.at(-1),{x:3,y:0,pixels:[6,5,4,255,3,2,1,255]});
 assert.equal(allocations,2);
 blit(0,1);blit(0,1);assert.equal(allocations,3);
 h.releaseDC(hwnd,dc);api.unbindWindow(hwnd);
 api.bindWindow(hwnd,canvas);dc=h.getDC(hwnd);blit(0,1);
 assert.equal(allocations,4);
 assert.deepEqual(writes,[2,2,2,2,2,1,1,1]);
 api.setDesktopWindow(hwnd);
 const windowDC=dc,desktop=h.getDC(null);
 dc=desktop;blit(1,1);dc=windowDC;blit(2,1);
 assert.equal(allocations,4,'window and desktop aliases share the bound display upload');
 nested=()=>{api.bitmapPixels(indexed)[0]=0;dc=windowDC;blit(4,1);};
 dc=desktop;blit(3,1);
 assert.deepEqual(frames.slice(-2),[
  {x:4,y:0,pixels:[3,2,1,255]},
  {x:3,y:0,pixels:[6,5,4,255]}
 ]);
 assert.equal(allocations,5);
 h.releaseDC(null,desktop);
 const nextHwnd={},nextCanvas=createBrowserWorkerCanvases({send:()=>assert.fail('detached backing published')}).wrap({});
 api.bindWindow(nextHwnd,nextCanvas);api.setDesktopWindow(nextHwnd);
 dc=h.getDC(null);blit(0,1);h.releaseDC(null,dc);
 dc=h.getDC(nextHwnd);blit(1,1);h.releaseDC(nextHwnd,dc);
 assert.equal(allocations,6,'the replacement desktop shares only its own window upload');
 api.unbindWindow(nextHwnd);assert.equal(h.getDC(null),null);
 api.setDesktopWindow(hwnd);dc=h.getDC(null);blit(2,1);h.releaseDC(null,dc);
 assert.equal(allocations,6,'the original bound window retained its own upload');
 api.bitmapPixels(indexed)[0]=1;
 // Custom receivers can retain images, even when they otherwise resemble a worker context.
 const custom=new Context({width:2,height:1}),held=[];
 custom.putImageData=image=>held.push(image);
 const customHwnd={};api.bindWindow(customHwnd,custom);dc=h.getDC(customHwnd);
 blit(0,1);api.bitmapPixels(indexed)[0]=0;blit(0,1);
 assert.notEqual(held[0],held[1]);
 assert.deepEqual([...held[0].data],[6,5,4,255]);
});
