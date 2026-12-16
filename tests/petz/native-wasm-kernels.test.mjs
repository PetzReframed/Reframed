import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeDrawSnapshots,nativeDrawInputsEqual,nativeDrawBytesEqual,createNativeWasmKernels,nativeWasmKernels,nativeWasmKernelsLoaded,nativeDisplayOutput} from '../../web/petz/native-wasm-kernels.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserFrameMotionCapture} from '../../web/petz/browser-frame-motion.js';

const simd=await createNativeWasmKernels(),scalar=await createNativeWasmKernels({simd:false});
// Each path: the SIMD module, the scalar module and the JS loops (null).
// The SIMD entry counts its kernel calls so the tests see that path ran.
const calls={bgrToRgba:0,motionMask:0},counted={...simd,bgrToRgba:(...a)=>{calls.bgrToRgba++;return simd.bgrToRgba(...a);},motionMask:(...a)=>{calls.motionMask++;return simd.motionMask(...a);}};
const paths=[['simd',counted],['scalar',scalar],['js',null]];
test('bitmap and texture scans check each vector lane and only the exact byte ranges',()=>{
 for(const suffix of ['','-scalar']){
  const url=new URL('../../web/petz/native-wasm-kernels'+suffix+'.wasm',import.meta.url);
  const k=new WebAssembly.Instance(new WebAssembly.Module(readFileSync(url))).exports;
  const base=k.scratchBase()+1,other=base+257,bytes=new Uint8Array(k.memory.buffer);
  for(const n of [0,1,15,16,63,64,65,127,128,131]){
   bytes.fill(0);
   bytes.fill(254,base,base+n);
   bytes.fill(254,other,other+n+1);
   assert.equal(k.sameByte(base,n,254),1);
   assert.equal(k.equalBytes(base,other,n),1);
   for(let i=0;i<n;i++){
    bytes[base+i]^=1;
    assert.equal(k.sameByte(base,n,254),0);
    assert.equal(k.equalBytes(base,other,n),0);
    bytes[base+i]^=1;
   }
  }
 }
});

test('packed draw checks compare every byte except the cleared scanlines and unused input capacity',async()=>{
 await nativeWasmKernelsLoaded;
 const sizes=[4097,11,8385],total=sizes.reduce((a,b)=>a+b);
 const input=new SharedArrayBuffer(total+29),bytes=new Uint8Array(input);
 const layout=new Int32Array(12),views=[];
 let at=0;
 for(let i=0;i<sizes.length;i++){
  layout.set([i+1,at,0,sizes[i]],4*i);
  const view=new Uint8Array(sizes[i]+1).subarray(1).fill(37+i);
  views.push(view);bytes.set(view,at);at+=view.length;
 }
 const compare=()=>nativeDrawInputsEqual(input,views,layout,total,2);
 bytes.fill(99,total);views[1].fill(0);
 assert.equal(compare(),true);
 for(const i of [0,2])for(const index of [0,16,sizes[i]-1]){
  views[i][index]^=1;assert.equal(compare(),false);
  views[i][index]^=1;assert.equal(compare(),true);
 }
 assert.equal(nativeDrawInputsEqual(input,views,layout,total,4),null);
 assert.equal(nativeDrawInputsEqual(input,views,layout,input.byteLength+1,2),null);
 views[2]=views[2].subarray(1);
 assert.equal(compare(),null);
});

test('draw comparisons handle unaligned textures and leave display scratch intact',async()=>{
 const {reserve}=await nativeWasmKernelsLoaded;
 const display=reserve(1024).u8;
 display.fill(23);
 for(const n of [4096,8385,16770,65536]){
  const raw=new Uint8Array(n+1).subarray(1);
  for(let i=0;i<n;i++)raw[i]=i;
  const copy=raw.slice();
  assert.equal(nativeDrawBytesEqual(raw,copy),true);
  raw[n-1]^=1;
  assert.equal(nativeDrawBytesEqual(raw,copy),false);
  raw[n-1]^=1;
  assert.equal(nativeDrawBytesEqual(raw,copy),true);
  assert.equal(nativeDrawBytesEqual(raw,copy.subarray(1)),false);
 }
 const oversized=new Uint8Array(1<<20);
 assert.equal(nativeDrawBytesEqual(oversized,oversized),null);
 assert.ok(display.length>=1024&&display.every(byte=>byte===23));
});

const random=seed=>()=>(seed=(Math.imul(seed,1103515245)+12345)>>>0)>>>24;

test('this host loads both committed modules and the shared instance becomes the SIMD one',async()=>{
 assert.equal(simd.simd,true);assert.equal(scalar.simd,false);
 assert.equal(await nativeWasmKernelsLoaded!==null,true);assert.equal(nativeWasmKernels.ready,true);assert.equal(nativeWasmKernels.simd,true);
});

test('draw snapshots fit the retention budget and stop at the fixed scratch boundary',async()=>{
 await nativeWasmKernelsLoaded;
 assert.equal(createNativeDrawSnapshots(0),null);
 const store=createNativeDrawSnapshots(8<<20);
 assert.equal(createNativeDrawSnapshots(store.size-1),null);
 const first=new Uint8Array(8386).subarray(1).fill(18),saved=store.save(first);
 assert.ok(saved);
 assert.equal(store.save(new Uint8Array(65537)),null);
 const page=new Uint8Array(65536).fill(72);
 let count=0,last,next;
 while((next=store.save(page))){
  assert.ok(++count*page.length<store.size);
  last=next;
 }
 assert.ok(count>0);
 assert.equal(last.matches(page),true);
 assert.equal(saved.matches(first.subarray(1)),false);
 assert.equal(saved.matches(first),true);
 first[0]++;
 assert.equal(saved.matches(first),false);
 saved.copy().fill(0);
 first[0]--;
 assert.deepEqual(saved.copy(),first);
 assert.equal(last.matches(page),true);
});

test('native display uploads borrow only a live exact converted range from the original WASM adapter',async()=>{
 const adapter=await createNativeWasmKernels(),{clamped}=adapter.reserve(256),out=clamped.subarray(32,48);
 assert.equal(nativeDisplayOutput(adapter,clamped,out,32,16),true);
 assert.equal(nativeDisplayOutput(adapter,clamped,out,31,16),false);
 assert.equal(nativeDisplayOutput(adapter,clamped,out,32,15),false);
 assert.equal(nativeDisplayOutput(adapter,clamped,out.slice(),32,16),false);
 assert.equal(nativeDisplayOutput({...adapter},clamped,out,32,16),false);
 for(const key of ['bgrToRgba','reserve','aliasedCapacity']){
  const saved=adapter[key];adapter[key]=(...args)=>saved(...args);
  assert.equal(nativeDisplayOutput(adapter,clamped,out,32,16),false);
  adapter[key]=saved;
 }
 adapter.reserve(clamped.length+65536);
 assert.equal(nativeDisplayOutput(adapter,clamped,out,32,16),false);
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
function displayFrames(wasm,width,height,blits,seed,{allocateBytes=n=>new Uint8Array(n),canvasHeight=40,imageBytes=n=>new Uint8ClampedArray(n)}={}){
 const memory=createNativeRuntimeMemory({allocateBytes}),api=createBrowserSurfacePlatform(memory,{wasm}),h=api.hostServices;
 const info=memory.hostServices.allocateNativePetConstruction(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,info.length);d.setUint32(0,40,true);d.setUint16(12,1,true);
 d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(14,24,true);
 const output=memory.hostServices.allocateNativePetConstruction(4),bitmap=h.createDIBSection(null,info,0,output,null,0);
 const pixels=api.bitmapPixels(bitmap),next=random(seed);for(let i=0;i<pixels.length;i++)pixels[i]=next();
 const frames=[],ctx={canvas:{width:50,height:canvasHeight},createImageData:(w,hh)=>({width:w,height:hh,data:imageBytes(w*hh*4)}),putImageData:(image,x,y)=>frames.push({x,y,width:image.width,height:image.height,data:[...image.data]})};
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

test('native display uploads only clipped BGR rows for narrow dirty rectangles',()=>{
 for(const height of [40,-40])for(const kernel of [simd,scalar]){
  const uploads=[];
  const observed={...kernel,reserve(size){
   const scratch=kernel.reserve(size);
   return {...scratch,u8:{buffer:scratch.u8.buffer,set(bytes,at){uploads.push(bytes.length);scratch.u8.set(bytes,at);}}};
  }};
  const blits=[[0,0,32,32,317,2]];
  for(const sourceWidth of [640,641]){
   assert.deepEqual(displayFrames(observed,sourceWidth,height,blits,73),displayFrames(null,sourceWidth,height,blits,73));
   assert.equal(uploads.reduce((sum,length)=>sum+length,0),32*32*3);
   uploads.length=0;
  }
  const full=[[0,0,48,32,0,1]];
  assert.deepEqual(displayFrames(observed,48,height,full,19),displayFrames(null,48,height,full,19));
  assert.deepEqual(uploads,[48*32*3]);
 }
});

test('packed dirty rectangles convert across row boundaries in one WASM call',()=>{
 for(const kernel of [simd,scalar])for(const height of [-32,32]){
  const conversions=[],observed={...kernel,bgrToRgba(input,output,pixels){
   conversions.push(pixels);return kernel.bgrToRgba(input,output,pixels);
  }};
  // A clipped, odd-width rectangle straddles the SIMD group boundary on
  // every row. Both source orientations finish in top-down scratch order.
  const blits=[[-2,1,13,17,5,3]];
  assert.deepEqual(displayFrames(observed,641,height,blits,77),displayFrames(null,641,height,blits,77));
  assert.deepEqual(conversions,[11*17]);
 }
});

test('native display batches bottom-up and padded rows across the actual WASM boundary',async()=>{
 const original=WebAssembly.instantiate;
 for(const simdMode of [true,false]){
  const crossings=[];let kernel;
  WebAssembly.instantiate=async function(...args){
   const {instance}=await original.apply(this,args),exports={...instance.exports};
   for(const name of ['bgrToRgba','bgrRowsToRgba']){
    const f=exports[name];if(f)exports[name]=(...xs)=>{crossings.push([name,...xs.slice(2)]);return f(...xs);};
   }
   return {instance:{exports}};
  };
  try{kernel=await createNativeWasmKernels({simd:simdMode});}finally{WebAssembly.instantiate=original;}
  for(const [height,sign] of [[32,-1],[-32,1]]){
   const blits=[[0,0,47,32,0,0],[3,-2,31,9,5,3],[1,2,40,7,-2,-1]];
   crossings.length=0;
   assert.deepEqual(displayFrames(kernel,47,height,blits,83),displayFrames(null,47,height,blits,83));
   assert.deepEqual(crossings,[['bgrRowsToRgba',47,32,sign*144],['bgrRowsToRgba',31,7,sign*144],['bgrRowsToRgba',38,6,sign*144]]);
   let rows=0;const wrapped={...kernel,bgrToRgba(...args){assert.equal(this,wrapped);rows++;return kernel.bgrToRgba(...args);}};
   assert.deepEqual(displayFrames(wrapped,47,height,blits,83),displayFrames(null,47,height,blits,83));
   assert.equal(rows,45);
  }
 }
});

test('sparse display reserves clipped scratch and avoids an unnecessary WASM page growth',async()=>{
 const k=await createNativeWasmKernels(),initial=k.reserve(0).u8,reserved=[];
 const observed={...k,reserve(size){reserved.push(size);return k.reserve(size);}};
 const height=Math.ceil(initial.length/1920)+2,blits=[[0,0,11,height,0,0]],options={canvasHeight:height};
 const expected=displayFrames(null,640,-height,blits,90,options);
 assert.deepEqual(displayFrames(observed,640,-height,blits,90,options),expected);
 assert.deepEqual(reserved.filter(n=>n>0),[((33*height+19)&~3)+44*height]);
 assert.ok(initial.byteLength>0,'the original WASM view remains attached');
});

test('WASM display keeps aliased DIB and output views live at its grow boundary',async()=>{
 for(const mode of ['fits','source','output','both']){
  const k=await createNativeWasmKernels(),scratch=k.reserve(0).u8,width=96;
  const height=mode==='fits'?12:Math.floor(scratch.length/(3*width)),size=3*width*height;
  const blits=[[0,0,17,height,4,0]],calls=[];
  const observed={...k,bgrToRgba(...args){calls.push(args);return k.bgrToRgba(...args);}};
  const options={canvasHeight:height,allocateBytes:n=>n===size&&mode!=='output'?scratch.subarray(0,n):new Uint8Array(n),
   imageBytes:n=>mode==='output'||mode==='both'?new Uint8ClampedArray(scratch.buffer,scratch.byteOffset,n):new Uint8ClampedArray(n)};
  const expected=displayFrames(null,width,height,blits,47,{canvasHeight:height});
  assert.deepEqual(displayFrames(observed,width,height,blits,47,options),expected,mode);
  assert.ok(scratch.byteLength>0,mode);
  if(mode==='fits')assert.equal(calls.length,height,'retain the overlapping whole-span copy and row conversion when it fits');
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
test('WASM motion capture imports only painted depth for disjoint and full-width clips',()=>{
 const width=6,height=5,handle={},canvas={},pixels=new Uint8Array(width*height*3);
 const surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),bitmapPixels:()=>pixels,
  describeBitmap:()=>({width,height,bitsPerPixel:24,stride:width*3,topDown:true})};
 let scratch;
 const wasm={...simd,reserve(bytes){const views=simd.reserve(bytes);scratch=views.u16.buffer;return views;}};
 const capture=createBrowserFrameMotionCapture({surface,wasm});
 const actors=[{},{},{},{}],rects=[[0,0,6,2],[0,0,6,2],[1,3,4,5],[2,3,5,5]];
 capture.display(canvas,{source:handle,x:0,y:0,sourceX:0,sourceY:0});
 function paint(moving){
  for(let i=0;i<actors.length;i++){
   const [l,t,r,b]=rects[i],rect={field0:l,field4:t,field8:r,fieldc:b};
   capture.before(actors[i],{},rect);
   if(moving)pixels[(t*width+l+(i===1?1:0))*3]=42;
   capture.after(actors[i],{},rect,{...rect,field0:l+Number(moving),field8:r+Number(moving)});
  }
  return capture.take(canvas);
 }
 paint(false);
 const set=Uint16Array.prototype.set;let reads=0,writes=0;
 Uint16Array.prototype.set=function(source,offset){
  if(this.buffer===scratch)reads++;
  if(source.buffer===scratch)writes++;
  return set.call(this,source,offset);
 };
 let patch;try{patch=paint(true);}finally{Uint16Array.prototype.set=set;}
 const expected=new Uint16Array(width*height);
 expected[0]=1;expected[1]=2;expected[3*width+1]=3;expected[3*width+2]=4;
 assert.deepEqual(patch.owner,expected);
 assert.deepEqual({reads,writes},{reads:3,writes:6});
});

test('frame-motion capture takes identical patches through the SIMD, scalar and JS paths',()=>{
 const [first,...rest]=paths.map(([,wasm])=>motionTakes(wasm));
 assert.ok(first.some(Boolean),'the scene has motion');assert.ok(calls.motionMask>0);for(const takes of rest)assert.deepEqual(takes,first);
});

test('nonzero-origin capture has identical SIMD, scalar and JS masks in both row orientations',()=>{
 for(const topDown of[true,false]){const[first,...rest]=paths.map(([,wasm])=>motionTakes(wasm,{x:128,y:128},topDown));assert.ok(first.some(Boolean));for(const result of rest)assert.deepEqual(result,first);}
});
