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
