import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture} from '../../web/petz/browser-frame-motion.js';
import {createNativeWasmKernels,nativeWasmKernels,nativeWasmKernelsLoaded} from '../../web/petz/native-wasm-kernels.js';

function streaks(wasm,topDown){
 const width=20,height=14,stride=64;
 const info={width,height,stride,topDown,bitsPerPixel:24},pixels=new Uint8Array(height*stride);
 const canvas={},bitmap={},actors=[{},{},{}];
 const capture=createBrowserFrameMotionCapture({wasm,surface:{
  bitmapForSurface:()=>bitmap,describeBitmap:()=>info,bitmapOriginForSurface:()=>({x:0,y:0}),bitmapPixels:()=>pixels,
 }});
 capture.display(canvas,{source:bitmap,sourceX:0,sourceY:0,x:0,y:0});
 return tick=>{
  for(let i=0;i<actors.length;i++){
   const left=i<2?6+(tick%2):7,top=2+i,w=i===2?4:1,h=i===2?3:5;
   const rect={field0:left,field4:top,field8:left+w,fieldc:top+h};
   capture.before(actors[i],bitmap,rect);
   if(tick!==3)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if((x+y+i)%4===0)continue;
    const offset=(topDown?top+y:height-1-top-y)*stride+3*(left+x);
    pixels.set([51+tick,71+i,48+x+y],offset);
   }
   capture.after(actors[i],bitmap,rect,rect);
  }
  return capture.take(canvas);
 };
}
test('narrow rain masks, previous colours and occlusion match real scalar and SIMD captures',async()=>{
 assert.ok(await nativeWasmKernelsLoaded);
 const scalar=await createNativeWasmKernels({simd:false});
 for(const topDown of [true,false]){
  const native=streaks(nativeWasmKernels,topDown),reference=streaks(scalar,topDown);
  assert.ok(scalar);
  for(let t=0;t<8;t++){
   const actual=native(t);
   assert.deepEqual(actual,reference(t));
   if(t===1){
    assert.equal(actual.layers.length,2);
    assert.ok(actual.layers.every(l=>l.width===1&&l.height===5&&l.mask.some(v=>v===0)));
    assert.ok(actual.owner.includes(3),'the stationary foreground retains depth');
   }
   if(t===3)assert.equal(actual,null,'unchanged input must not produce a moving layer');
  }
 }
});
test('a replacement kernel still receives the small clips and their actual receiver',async()=>{
 assert.ok(await nativeWasmKernelsLoaded);
 const original=nativeWasmKernels.motionMask,calls=[];
 try{
  nativeWasmKernels.motionMask=function(...args){
   assert.equal(this,nativeWasmKernels);
   calls.push(args[4]);
   return original(...args);
  };
  streaks(nativeWasmKernels,true)(0);
  assert.deepEqual(calls,[5,5,12]);
 }finally{nativeWasmKernels.motionMask=original;}
});
