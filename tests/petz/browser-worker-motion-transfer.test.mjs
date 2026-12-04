import {browserFrameTransfers,packBrowserWorkerMotionLayers} from '../../web/petz/browser-worker-bridge.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';
import {createNativeWasmKernels} from '../../web/petz/native-wasm-kernels.js';

function rainyMotion(){
 const width=66,height=7,owner=new Uint16Array(width*height);
 const layers=Array.from({length:32},(_,i)=>{
  const z=i+1,left=2*i;
  for(let y=1;y<=5;y++)owner[y*width+left]=z;
  return{z,left,top:1,width:1,height:5,dx:1,dy:-1,moving:true,
   mask:Uint8Array.of(1,0,1,1,1),color:new Uint8Array(15).fill(i+5),under:new Uint8Array(15).fill(i+60)};
 });
 return{base:new Uint8ClampedArray(width*height*4).fill(255),patch:{x:0,y:0,width,height,owner,layers}};
}

test('worker rain planes transfer once with identical interpolated pixels and disjoint writable views',()=>{
 const original=rainyMotion(),motion=rainyMotion(),bitmap=new ArrayBuffer(1);
 packBrowserWorkerMotionLayers(motion.patch.layers,motion.patch.owner);
 const transfers=browserFrameTransfers(bitmap,motion);
 assert.equal(transfers.length,4);
 const received=structuredClone({bitmap,motion},{transfer:transfers}).motion;
 assert.deepEqual(received,original);
 for(const phase of [0,1/3,2/3,1]){
  assert.deepEqual(composeBrowserFrameMotion(received.patch,received.base,phase),
   composeBrowserFrameMotion(original.patch,original.base,phase));
 }
 let offset=0;
 for(const [i,l] of received.patch.layers.entries()){
  for(const key of ['mask','color','under']){
   assert.equal(motion.patch.layers[i][key].byteLength,0);
   assert.equal(l[key].buffer,received.patch.layers[0].mask.buffer);
   assert.equal(l[key].byteOffset,offset);offset+=l[key].length;
  }
 }
 assert.equal(offset,received.patch.layers[0].mask.buffer.byteLength);
});

test('worker packing leaves small frames, partial views and existing aliases intact',()=>{
 for(const example of ['small','subview','alias','owner','large alias']){
  const {layers,owner}=rainyMotion().patch;
  if(example==='small')layers.pop();
  if(example==='subview')layers[0].color=new Uint8Array(17).subarray(1,16);
  if(example==='alias')layers.at(-1).under=layers[0].color;
  if(example==='owner')layers[0].mask=new Uint8Array(owner.buffer,0,5);
  if(example==='large alias')layers.push({...layers[0],width:16});
  const before=layers.map(l=>[l.mask,l.color,l.under]);
  packBrowserWorkerMotionLayers(layers,owner);
  for(const [i,l] of layers.entries()){
   assert.equal(l.mask,before[i][0]);assert.equal(l.color,before[i][1]);assert.equal(l.under,before[i][2]);
  }
 }
});

test('capture packs only its own published planes, preserving drawing storage and subsequent frames',()=>{
 const width=66,height=10,stride=width*3,pixels=new Uint8Array(stride*height),bitmap={},canvas={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const actors=Array.from({length:32},()=>({}));
 for(const [wasm,packMotionLayers,expected] of [[null,null,97],[null,packBrowserWorkerMotionLayers,2],[{ready:false},packBrowserWorkerMotionLayers,97]]){
  const capture=createBrowserFrameMotionCapture({surface,wasm,packMotionLayers});
  for(let frame=0;frame<3;frame++){
   pixels.fill(0);
   for(let i=0;i<actors.length;i++){
    const x=2*i,y=1+frame,r={field0:x,field4:y,field8:x+1,fieldc:y+5};
    capture.before(actors[i],bitmap,r);
    for(let row=y;row<y+5;row++)pixels[row*stride+3*x]=i+1;
    capture.after(actors[i],bitmap,r,r);
   }
   capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
   const patch=capture.take(canvas);
   if(!frame){assert.equal(patch,null);continue;}
   assert.equal(patch.layers.length,32);
   const b=new ArrayBuffer(1),transfers=browserFrameTransfers(b,{patch});
   assert.equal(transfers.length,1+expected);
   const received=structuredClone({b,patch},{transfer:transfers});
   assert.equal(received.patch.layers.at(-1).color[0],32);
   assert.deepEqual(capture.slide(actors[0]),{dx:0,dy:-1});
   assert.equal(pixels.byteLength,stride*height);
  }
 }
});

test('native-rate bitmap-only worker frames transfer independently without allocating motion deduplication sets',()=>{
 const bitmaps=Array.from({length:4},(_,i)=>Uint8Array.of(i+1).buffer);
 const SetType=globalThis.Set,lists=[];let sets=0;
 try{
  globalThis.Set=class extends SetType{constructor(...args){super(...args);sets++;}};
  for(const bitmap of bitmaps)lists.push(browserFrameTransfers(bitmap,null));
 }finally{globalThis.Set=SetType;}
 for(let i=0;i<bitmaps.length;i++){
  assert.deepEqual(lists[i],[bitmaps[i]]);
  const moved=structuredClone(bitmaps[i],{transfer:lists[i]});
  assert.equal(bitmaps[i].byteLength,0);
  assert.deepEqual([...new Uint8Array(moved)],[i+1]);
 }
 assert.equal(sets,0,'a native bitmap is the only transferable on these frames');
});

test('small motion transfers deduplicate shared views and larger frames index their planes once',()=>{
 for(const layerCount of [1,4]){
  const bitmap=new ArrayBuffer(1),base=Uint8Array.of(10),owner=Uint16Array.of(20);
  const layers=Array.from({length:layerCount},(_,i)=>({
   mask:Uint8Array.of(i),color:Uint8Array.of(i+1),under:i===0?base.subarray():Uint8Array.of(i+2),
  }));
  const motion={base,patch:{owner,layers}};
  const NativeSet=globalThis.Set;
  let allocations=0,transfers;
  try{
   globalThis.Set=class extends NativeSet{constructor(values){super(values);allocations++;}};
   transfers=browserFrameTransfers(bitmap,motion);
  }finally{globalThis.Set=NativeSet;}
  const expected=[bitmap,base.buffer,owner.buffer,...layers.flatMap(l=>[l.mask.buffer,l.color.buffer,l.under.buffer])];
  assert.deepEqual(transfers,[...new NativeSet(expected)]);
  assert.equal(allocations,layerCount===1?0:1);
  const cloned=structuredClone(motion,{transfer:transfers});
  assert.equal(cloned.base.buffer,cloned.patch.layers[0].under.buffer);
  assert.equal(cloned.patch.layers.at(-1).color[0],layerCount);
 }
});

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
 for(let frame=0;frame<4;frame++){
  pixels.fill(0);const r=rect(2+frame*2,4);capture.before(moving,bitmap,r);paint(r.field0,4,[0,0,200]);capture.after(moving,bitmap,r,r);
  const s=rect(3,2);capture.before(fixed,bitmap,s);paint(3,2,[200,0,0]);capture.after(fixed,bitmap,s,s);
  capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});const patch=capture.take(canvas);
  if(!frame){assert.equal(patch,null);continue;}
  assert.equal(patch.layers.length,1);assert.equal(patch.layers[0].moving,true);
  assert.deepEqual(capture.slide(moving),{dx:-2,dy:0});assert.equal(capture.slide(fixed),null);
  const full=rgba(),base=new Uint8ClampedArray(patch.width*patch.height*4);
  for(let y=0;y<patch.height;y++)base.set(full.subarray(((patch.y+y)*width+patch.x)*4,((patch.y+y)*width+patch.x+patch.width)*4),y*patch.width*4);
  for(const phase of [0,0.5,1]){const composed=composeBrowserFrameMotion(patch,base,phase);for(let y=1;y<3;y++)for(let x=Math.max(3,patch.x);x<Math.min(5,patch.x+patch.width);x++){const i=((y-patch.y)*patch.width+x-patch.x)*4;assert.deepEqual([...composed.subarray(i,i+4)],[0,0,200,255]);}}
  const bitmapTransfer=new ArrayBuffer(1),motion={patch,base};
  const received=structuredClone({bitmap:bitmapTransfer,motion},{transfer:browserFrameTransfers(bitmapTransfer,motion)});
  assert.equal(base.byteLength,0);assert.equal(patch.owner.byteLength,0);
  assert.equal(received.motion.base.length,patch.width*patch.height*4);
  assert.equal(pixels.byteLength,stride*height,'native surface must remain attached');
  assert.deepEqual(capture.slide(moving),{dx:-2,dy:0},'overlay delta survives transfer');
  if(wasm){const next=wasm.reserve(32);assert.ok(next.u8.byteLength>=32,'WASM scratch remains attached');}
  assert.equal(received.motion.patch.layers.reduce((n,l)=>n+l.mask.byteLength+l.color.byteLength+l.under.byteLength,0),4*2*7);
 }
});


test('frame transfer list deduplicates views and excludes retained pose data',()=>{
 const bitmap=new ArrayBuffer(1),shared=new ArrayBuffer(32),retained=new Uint8Array(8);
 const motion={base:new Uint8Array(shared),patch:{owner:new Uint16Array(shared),layers:[{mask:new Uint8Array(shared),color:new Uint8Array(shared),under:new Uint8Array(shared)}]},poses:{under:retained}};
 assert.deepEqual(browserFrameTransfers(bitmap,motion),[bitmap,shared]);
 structuredClone({bitmap,motion},{transfer:browserFrameTransfers(bitmap,motion)});
 assert.equal(shared.byteLength,0);assert.equal(retained.byteLength,8);
});

test('out-of-order worker snapshots transfer only delivered motion and keep Case overlay deltas',async()=>{
 const oldCanvas=globalThis.OffscreenCanvas,oldBitmap=globalThis.createImageBitmap,pending=[],sent=[];
 globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return{getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})};}};
 globalThis.createImageBitmap=()=>new Promise(resolve=>{const bitmap=new ArrayBuffer(1);bitmap.close=()=>{bitmap.closed=true;};pending.push({bitmap,resolve:()=>resolve(bitmap)});});
 const {createBrowserWorkerCanvases}=await import('../../web/petz/browser-worker-canvas.js');
 const canvases=createBrowserWorkerCanvases({send:(_canvas,bitmap,motion,frame,overlays)=>{const cloned=structuredClone({bitmap,motion,frame,overlays},{transfer:browserFrameTransfers(bitmap,motion)});sent.push(cloned);}});
 const backing=canvases.wrap({}),visible=canvases.wrap({}),presenter=canvases.presenter({publishOnBind:false,interpolation:'translation'});
 const pixels=new Uint8Array(12*4*3),handle={},actor={};
 const capture=presenter.motion({bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>({width:12,height:4,stride:36,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels});
 try{
  presenter.bind(backing,visible);
  for(let frame=0;frame<3;frame++){
   pixels.fill(0);const x=frame*2,r={field0:x,field4:0,field8:x+2,fieldc:2};capture.before(actor,handle,r);pixels.fill(100,x*3,(x+2)*3);capture.after(actor,handle,r,r);
   presenter.overlay(backing,{actor,seq:frame,element:{},x:0,y:0,styles:[]});
   presenter.invalidate(backing,{source:handle,x:0,y:0,sourceX:0,sourceY:0});await Promise.resolve();
  }
  assert.equal(pending.length,3);
  pending[2].resolve();await Promise.resolve();assert.equal(sent.length,1);assert.equal(sent[0].frame,3);
  assert.equal(sent[0].motion.patch.layers.length,1);assert.equal(sent[0].overlays.at(-1).dx,-2);
  assert.deepEqual(capture.slide(actor),{dx:-2,dy:0});assert.equal(pixels.byteLength,144);
  pending[1].resolve();pending[0].resolve();await Promise.resolve();assert.equal(sent.length,1);
  assert.equal(pending[1].bitmap.closed,true);assert.equal(pending[1].bitmap.byteLength,1,'discarded frame was never transferred');
 }finally{presenter.unbind(backing);globalThis.OffscreenCanvas=oldCanvas;globalThis.createImageBitmap=oldBitmap;}
});
