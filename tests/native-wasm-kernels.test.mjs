import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeWasmKernels,nativeWasmKernels,nativeWasmKernelsLoaded} from '../web/native-wasm-kernels.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';
import {createBrowserFrameMotionCapture} from '../web/browser-frame-motion.js';

const simd=await createNativeWasmKernels(),scalar=await createNativeWasmKernels({simd:false});
// Each path: the SIMD module, the scalar module and the JS loops (null).
// The SIMD entry counts its kernel calls so the tests see that path ran.
const calls={bgrToRgba:0,motionMask:0},counted={...simd,bgrToRgba:(...a)=>{calls.bgrToRgba++;return simd.bgrToRgba(...a);},motionMask:(...a)=>{calls.motionMask++;return simd.motionMask(...a);}};
const paths=[['simd',counted],['scalar',scalar],['js',null]];
const random=seed=>()=>(seed=(Math.imul(seed,1103515245)+12345)>>>0)>>>24;

test('this host loads both committed modules and the shared instance becomes the SIMD one',async()=>{
 assert.equal(simd.simd,true);assert.equal(scalar.simd,false);
 assert.equal(await nativeWasmKernelsLoaded!==null,true);assert.equal(nativeWasmKernels.ready,true);assert.equal(nativeWasmKernels.simd,true);
});

test('callers given kernels that are not ready yet run the JS loops',()=>{
 const pending={ready:false,simd:false,reserve:null,bgrToRgba:null,motionMask:null};
 assert.deepEqual(displayFrames(pending,7,-5,[[0,0,7,5,0,0]],9),displayFrames(null,7,-5,[[0,0,7,5,0,0]],9));
 assert.deepEqual(motionTakes(pending),motionTakes(null));
});

test('bgrToRgba gives R,G,B,255 for every pixel count, including the SIMD tail',()=>{
 const next=random(3);
 for(const k of [simd,scalar])for(const n of [0,1,2,3,4,5,7,8,9,15,16,17,33,640]){
  const {u8}=k.reserve(n*7+64),at=n*3+16;u8.fill(0xaa,0,at+n*4+16);
  const input=Uint8Array.from({length:n*3},next);u8.set(input,0);k.bgrToRgba(0,at,n);
  const expected=new Uint8Array(n*4);for(let i=0;i<n;i++)expected.set([input[i*3+2],input[i*3+1],input[i*3],255],i*4);
  assert.deepEqual(u8.slice(at,at+n*4),expected,`${k.simd} n=${n}`);
  assert.ok(u8.subarray(at+n*4,at+n*4+16).every(v=>v===0xaa),'nothing written after the output');
 }
});

test('motionMask marks differing pixels, writes z only there and reports any',()=>{
 const next=random(11);
 for(const k of [simd,scalar])for(const n of [1,3,4,5,8,13,64,301])for(const changed of [0,0.4,1]){
  const current=Uint8Array.from({length:n*3},next),previous=current.slice(),owner=Uint16Array.from({length:n},(_,i)=>i*7);
  for(let i=0;i<n;i++)if(next()/256<changed)previous[i*3+next()%3]^=1+next()%255;
  const prev=n*3+16,mask=prev+n*3+16,own=(mask+n+1)>>1,{u8,u16}=k.reserve(own*2+n*2+16);
  u8.fill(9,mask,mask+n);u8.set(current,0);u8.set(previous,prev);u16.set(owner,own);
  const any=k.motionMask(0,prev,mask,own*2,n,0x1234)!==0;
  const expectedMask=new Uint8Array(n),expectedOwner=owner.slice();let expectedAny=false;
  for(let i=0;i<n;i++)if(current[i*3]!==previous[i*3]||current[i*3+1]!==previous[i*3+1]||current[i*3+2]!==previous[i*3+2]){expectedMask[i]=1;expectedOwner[i]=0x1234;expectedAny=true;}
  assert.equal(any,expectedAny);assert.deepEqual(u8.slice(mask,mask+n),expectedMask);assert.deepEqual(u16.slice(own,own+n),expectedOwner,`${k.simd} n=${n}`);
 }
});

test('reserve grows the scratch and returns views over the new buffer',async()=>{
 const k=await createNativeWasmKernels(),before=k.reserve(16).u8,size=before.length+70000,after=k.reserve(size);
 assert.ok(after.u8.length>=size);assert.equal(before.length,0,'the old buffer is detached');assert.equal(after.clamped.buffer,after.u8.buffer);
});

// The display StretchBlt on a 24-bit DIB in both row orders, clipped and
// partial rectangles: every path publishes the same ImageData.
function displayFrames(wasm,width,height,blits,seed){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),api=createBrowserSurfacePlatform(memory,{wasm}),h=api.hostServices;
 const info=memory.hostServices.allocateNativePetConstruction(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,info.length);d.setUint32(0,40,true);d.setUint16(12,1,true);
 d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(14,24,true);
 const output=memory.hostServices.allocateNativePetConstruction(4),bitmap=h.createDIBSection(null,info,0,output,null,0);
 const pixels=api.bitmapPixels(bitmap),next=random(seed);for(let i=0;i<pixels.length;i++)pixels[i]=next();
 const frames=[],ctx={canvas:{width:50,height:40},createImageData:(w,hh)=>({width:w,height:hh,data:new Uint8ClampedArray(w*hh*4)}),putImageData:(image,x,y)=>frames.push({x,y,width:image.width,height:image.height,data:[...image.data]})};
 const hwnd={};api.bindWindow(hwnd,ctx);const dc=h.getDC(hwnd),source=api.createMemoryContext();h.selectObject(source,bitmap);
 for(const [x,y,w,hh,sx,sy] of blits)assert.equal(h.bitBlt(dc,x,y,w,hh,source,sx,sy,0xcc0020),true);
 return frames;
}
test('display StretchBlt publishes identical RGBA through the SIMD, scalar and JS paths',()=>{
 const blits=[[0,0,37,23,0,0],[3,2,13,9,5,4],[-4,-3,30,30,0,0],[10,7,1,1,36,22],[0,0,37,23,-5,-2],[45,30,20,20,0,0]];
 for(const height of [23,-23]){
  const [first,...rest]=paths.map(([,wasm])=>displayFrames(wasm,37,height,blits,height+100));
  assert.equal(first.length,blits.length);assert.ok(calls.bgrToRgba>0);for(const frames of rest)assert.deepEqual(frames,first,`height ${height}`);
 }
});

// Frame-motion capture over random paints: every path takes the same patches.
function motionTakes(wasm,origin={x:0,y:0},topDown=false){
 const width=41+origin.x,height=17+origin.y,handle={},pixels=new Uint8Array(width*height*3),info={width,height,bitsPerPixel:24,stride:width*3,topDown};
 const capture=createBrowserFrameMotionCapture({surface:{bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>origin,describeBitmap:()=>info,bitmapPixels:()=>pixels},wasm}),canvas={},next=random(5),takes=[];
 const actors=[{},{},{}];
 for(let frame=0;frame<8;frame++){
  actors.forEach((actor,i)=>{
   const l=(frame*3+i*7)%30-2,t=(i*4+frame)%10-1,rect={field0:l,field4:t,field8:l+5+i*4,fieldc:t+3+i*2};
   capture.before(actor,{},rect);
   for(let k=0;k<20+i*15;k++){const x=Math.max(0,l+origin.x)+next()%(5+i*4),y=Math.max(0,t+origin.y)+next()%(3+i*2);if(x<width&&y<height)pixels[(((topDown?y:height-1-y)*width+x)*3)+next()%3]=next()%4;}
   capture.after(actor,{},rect,rect);
  });
  capture.display(canvas,{source:handle,x:3,y:2,sourceX:origin.x,sourceY:origin.y,width,height});
  const patch=capture.take(canvas);takes.push(patch&&{...patch,owner:[...patch.owner],layers:patch.layers.map(l=>({...l,mask:[...l.mask],color:[...l.color],under:[...l.under]}))});
 }
 return takes;
}
test('frame-motion capture takes identical patches through the SIMD, scalar and JS paths',()=>{
 const [first,...rest]=paths.map(([,wasm])=>motionTakes(wasm));
 assert.ok(first.some(Boolean),'the scene has motion');assert.ok(calls.motionMask>0);for(const takes of rest)assert.deepEqual(takes,first);
});

test('nonzero-origin capture has identical SIMD, scalar and JS masks in both row orientations',()=>{
 for(const topDown of[true,false]){const[first,...rest]=paths.map(([,wasm])=>motionTakes(wasm,{x:128,y:128},topDown));assert.ok(first.some(Boolean));for(const result of rest)assert.deepEqual(result,first);}
});
