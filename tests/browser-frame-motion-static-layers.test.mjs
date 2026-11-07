import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion} from '../web/browser-frame-motion.js';
import {createNativeWasmKernels} from '../web/native-wasm-kernels.js';

// Static paint owns pixels even though it needs no transported layer buffers.
for(const mode of ['js','scalar','simd'])test(`static foreground retains occlusion without layer payload (${mode})`,async()=>{
 const wasm=mode==='js'?null:await createNativeWasmKernels({simd:mode==='simd'});
 if(mode!=='js')assert.ok(wasm.ready);
 const width=12,height=4,stride=40,pixels=new Uint8Array(stride*height),bitmap={},canvas={},moving={},fixed={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:false}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm});
 const rect=(x,w)=>({field0:x,field4:1,field8:x+w,fieldc:3});
 const paint=(x,w,bgr)=>{for(let y=1;y<3;y++)for(let i=x;i<x+w;i++)pixels.set(bgr,(height-1-y)*stride+i*3);};
 const rgba=()=>{const out=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(height-1-y)*stride+x*3;out.set([pixels[i+2],pixels[i+1],pixels[i],255],(y*width+x)*4);}return out;};
 for(let frame=0;frame<2;frame++){
  pixels.fill(0);const r=rect(frame?4:2,4);capture.before(moving,bitmap,r);paint(r.field0,4,[0,0,200]);capture.after(moving,bitmap,r,r);
  const s=rect(3,2);capture.before(fixed,bitmap,s);paint(3,2,[200,0,0]);capture.after(fixed,bitmap,s,s);
  capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});const patch=capture.take(canvas);
  if(!frame){assert.equal(patch,null);continue;}
  assert.equal(patch.layers.length,1);assert.equal(patch.layers[0].moving,true);
  assert.deepEqual(capture.slide(moving),{dx:-2,dy:0});assert.equal(capture.slide(fixed),null);
  const full=rgba(),base=new Uint8ClampedArray(patch.width*patch.height*4);
  for(let y=0;y<patch.height;y++)base.set(full.subarray(((patch.y+y)*width+patch.x)*4,((patch.y+y)*width+patch.x+patch.width)*4),y*patch.width*4);
  for(const phase of [0,0.5,1]){const composed=composeBrowserFrameMotion(patch,base,phase);for(let y=1;y<3;y++)for(let x=3;x<5;x++){const i=((y-patch.y)*patch.width+x-patch.x)*4;assert.deepEqual([...composed.subarray(i,i+4)],[0,0,200,255]);}}
  assert.equal(patch.layers.reduce((n,l)=>n+l.mask.byteLength+l.color.byteLength+l.under.byteLength,0),4*2*7);
 }
});
