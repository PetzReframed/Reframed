import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';
import {createNativeWasmKernels} from '../../web/petz/native-wasm-kernels.js';

test('WASM motion masks skip prior owner row copies for horizontally disjoint actor clips',async()=>{
 const wasm=await createNativeWasmKernels({simd:false});assert.ok(wasm.ready);
 const scratch=wasm.reserve(8192).u16.buffer;
 const width=64,height=32,stride=width*3,pixels=new Uint8Array(stride*height);
 const bitmap={},canvas={},actor={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function paint(who,x,w,inkX,inkWidth){
  const rect={field0:x,field4:3,field8:x+w,fieldc:27};
  capture.before(who,bitmap,rect);
  for(let y=3;y<27;y++)pixels.fill(9,y*stride+inkX*3,y*stride+(inkX+inkWidth)*3);
  capture.after(who,bitmap,rect,rect);
 }
 paint(actor,6,12,6,1);assert.equal(capture.take(canvas),null);
 pixels.fill(0);paint({},4,12,4,12);
 const set=Uint16Array.prototype.set;let copiedWords=0;
 try{
  Uint16Array.prototype.set=function(source,...args){
   if(this.buffer===scratch)copiedWords+=source.length;
   return set.call(this,source,...args);
  };
  paint(actor,36,12,36,1);
 }finally{Uint16Array.prototype.set=set;}
 paint({},35,5,39,1);
 const patch=capture.take(canvas);
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[6,3,42,24]);
 const expected=new Uint16Array(42*24);
 for(let y=0;y<24;y++){expected.fill(1,y*42,y*42+10);expected[y*42+30]=2;expected[y*42+33]=3;}
 assert.deepEqual(patch.owner,expected,'the overlapping third actor preserves prior ownership under its unchanged pixels');
 assert.equal(copiedWords,0,'no screen-depth row copies for the disjoint second actor');
});

for(const mode of ['js','scalar','simd'])test(`packed BGR clips copy their rows in one span per capture pass (${mode})`,async()=>{
 const wasm=mode==='js'?null:await createNativeWasmKernels({simd:mode==='simd'});
 if(wasm)assert.ok(wasm.ready);
 for(const [topDown,stride,left,custom] of [[true,12,0,false],[true,13,0,false],[false,12,0,false],[true,12,1,false],[true,12,0,true],[false,12,0,'reader'],[true,12,0,'reader']]){
  const width=4,height=5,pixels=new Uint8Array(stride*height),handle={},actor={},canvas={};
  // A delegated row reader need not expose a backing buffer.
  const source=custom==='reader'?Object.assign(Object.create({__proto__:pixels,get buffer(){throw Error('row reader buffer access');}}),
   {subarray:(a,b)=>pixels.subarray(a,b)}):pixels;
  const surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),
   describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown}),bitmapPixels:()=>source};
  const capture=createBrowserFrameMotionCapture({surface,wasm});
  const r={field0:left,field4:1,field8:4,fieldc:4},bounds={...r};
  const row=y=>stride*(topDown?y:height-1-y)+left*3,bytes=3*(4-left);
  if(custom===true)pixels.subarray=(a,b)=>Uint8Array.prototype.subarray.call(pixels,a,b);
  function paint(offset){
   capture.before(actor,handle,r);
   for(let y=1;y<=3;y++)pixels.fill(offset+y,row(y),row(y)+bytes);
   capture.after(actor,handle,r,bounds);
  }
  capture.display(canvas,{source:handle,x:0,y:0,sourceX:0,sourceY:0});
  paint(10);assert.equal(capture.take(canvas),null);
  const sizes=[],set=Uint8Array.prototype.set;
  try{
   Uint8Array.prototype.set=function(source,...rest){
    if(source.buffer===pixels.buffer)sizes.push(source.length);
    return set.call(this,source,...rest);
   };
   bounds.field0++;bounds.field8++;paint(20);
  }finally{Uint8Array.prototype.set=set;}
  const [layer]=capture.take(canvas).layers;
  assert.deepEqual([...layer.under],Array.from({length:3*bytes},(_,i)=>11+Math.floor(i/bytes)));
  assert.deepEqual([...layer.color],Array.from({length:3*bytes},(_,i)=>21+Math.floor(i/bytes)));
  const expected=topDown&&stride===bytes&&!custom?[3*bytes,3*bytes]:Array(6).fill(bytes);
  assert.deepEqual(sizes,expected);
 }
});

test('vertical sprite motion publishes only potentially painted depth rows of a strided patch',()=>{
 for(const [oldY,newY,resize] of [[8,28,false],[28,8,false],[28,8,true]]){
  const bitmap={},canvas={},actor={};
  let width=resize?48:64,height=resize?40:48,stride=width*3,pixels=new Uint8Array(height*stride);
  const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
   describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
  const capture=createBrowserFrameMotionCapture({surface,wasm:null});
  capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
  function paint(who,top,rows,gray){
   const r={field0:8,field4:top,field8:24,fieldc:top+rows};
   capture.before(who,bitmap,r);
   for(let y=top;y<top+rows;y++)pixels.fill(gray,y*stride+24,y*stride+72);
   capture.after(who,bitmap,r,r);
  }
  paint(actor,oldY,4,51);capture.take(canvas);
  if(resize){width=64;height=48;stride=width*3;pixels=new Uint8Array(height*stride);}
  else pixels.fill(0);
  paint(actor,newY,4,93);paint({},18,1,201);
  const original=Uint16Array.prototype.set;
  let patch,copied=0;
  try{
   Uint16Array.prototype.set=function(src,...rest){copied+=src.length;return original.call(this,src,...rest);};
   patch=capture.take(canvas);
  }finally{Uint16Array.prototype.set=original;}
  assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[8,8,16,24]);
  const expected=Uint16Array.from({length:384},(_,i)=>{
   const y=8+Math.floor(i/16);return y===18?2:y>=newY&&y<newY+4?1:0;
  });
  assert.deepEqual(patch.owner,expected);
  const rgba=Uint8ClampedArray.from({length:384*4},(_,i)=>{
   if(i%4===3)return 255;
   return [0,93,201][expected[Math.floor(i/4)]];
  });
  const middle=composeBrowserFrameMotion(patch,rgba,0.5);
  for(let i=0;i<384;i++){
   const y=8+Math.floor(i/16),gray=y===18?201:y>18&&y<22?93:0;
   assert.deepEqual([...middle.subarray(i*4,i*4+4)],[gray,gray,gray,255]);
  }
  assert.equal(copied,16*(Math.max(newY+4,19)-Math.min(newY,18)));
 }
});

test('tiny packed vertical sweeps retain the one-slice depth copy',()=>{
 const bitmap={},canvas={},actor={},pixels=new Uint8Array(48);
 const capture=createBrowserFrameMotionCapture({wasm:null,surface:{
  bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width:4,height:4,stride:12,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels}});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function draw(y){
  const r={field0:0,field4:y,field8:4,fieldc:y+1};
  capture.before(actor,bitmap,r);pixels.fill(77,12*y,12*(y+1));capture.after(actor,bitmap,r,r);
 }
 draw(0);capture.take(canvas);pixels.fill(0);draw(3);
 let views=0,patch;
 const subarray=Uint16Array.prototype.subarray;
 try{
  Uint16Array.prototype.subarray=function(...args){views++;return subarray.apply(this,args);};
  patch=capture.take(canvas);
 }finally{Uint16Array.prototype.subarray=subarray;}
 assert.deepEqual([...patch.owner],[0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1]);
 assert.equal(views,0);
});

test('room-wide sprite motion copies only the painted interval of the packed depth map',()=>{
 const width=128,height=40;
 for(const [from,to] of [[2,34],[34,2]]){
  const bitmap={},canvas={},leftActor={},rightActor={},post={},stride=width*3;
  const pixels=new Uint8Array(height*stride);
  const capture=createBrowserFrameMotionCapture({wasm:null,surface:{
   bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
   describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels}});
  capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
  function paint(actor,x,y,w,h,gray){
   const rect={field0:x,field4:y,field8:x+w,fieldc:y+h};
   capture.before(actor,bitmap,rect);
   for(let row=y;row<y+h;row++)pixels.fill(gray,row*stride+x*3,row*stride+(x+w)*3);
   capture.after(actor,bitmap,rect,rect);
  }
  function toys(top){paint(leftActor,0,top,4,4,70);paint(rightActor,width-4,top,4,4,120);}
  toys(from);capture.take(canvas);pixels.fill(0);
  toys(to);paint(post,1,19,2,1,200);
  const slice=Uint16Array.prototype.slice,set=Uint16Array.prototype.set;
  let copied=0,patch;
  try{
   Uint16Array.prototype.slice=function(...args){const copy=slice.apply(this,args);copied+=copy.length;return copy;};
   Uint16Array.prototype.set=function(source,...args){copied+=source.length;return set.call(this,source,...args);};
   patch=capture.take(canvas);
  }finally{Uint16Array.prototype.slice=slice;Uint16Array.prototype.set=set;}
  assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[0,2,width,36]);
  const base=new Uint8ClampedArray(width*36*4),expected=base.slice(),depth=new Uint16Array(width*36);
  const shades=[0,70,120,200];
  for(let i=0;i<depth.length;i++){
   const x=i%width,y=2+Math.floor(i/width),edge=x<4?1:x>=width-4?2:0,foreground=y===19&&x>=1&&x<3;
   depth[i]=foreground?3:y>=to&&y<to+4?edge:0;
   const intermediate=foreground?3:y>=18&&y<22?edge:0;
   base.fill(shades[depth[i]],4*i,4*i+3);base[i*4+3]=255;
   expected.fill(shades[intermediate],4*i,4*i+3);expected[i*4+3]=255;
  }
  assert.deepEqual(patch.owner,depth);
  assert.deepEqual(composeBrowserFrameMotion(patch,base,0.5),expected);
  const first=Math.min(to*width,19*width+1),end=Math.max((to+4)*width,19*width+3);
  assert.equal(copied,end-first,'copy only the linear interval that can contain a depth');
 }
});

test('depth reset clears only potentially painted words and skips already clean frames',()=>{
 const width=64,height=48,stride=width*3,pixels=new Uint8Array(stride*height),bitmap={},canvas={},actor={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function paint(left,value){
  const r={field0:left,field4:10,field8:left+4,fieldc:12};
  capture.before(actor,bitmap,r);
  pixels.fill(value,10*stride+left*3,10*stride+(left+4)*3);
  capture.after(actor,bitmap,r,r);
 }
 function take(maxWords){
  const original=Uint16Array.prototype.fill;let writes=0,patch;
  try{
   Uint16Array.prototype.fill=function(value,start=0,end=this.length){
    if(this.length===width*height)writes+=end-start;
    return original.call(this,value,start,end);
   };
   patch=capture.take(canvas);
  }finally{Uint16Array.prototype.fill=original;}
  assert.ok(writes<=maxWords,`cleared ${writes} words, expected at most ${maxWords}`);
  return patch;
 }
 paint(3,40);assert.equal(take(width+4),null); // static paint still writes depth
 paint(6,80);const patch=take(width+4);
 assert.deepEqual([...patch.owner],[0,0,0,1,1,1,1,0,0,0,0,0,0,0]);
 assert.equal(take(0),null);
});

for(const mode of ['js','scalar'])test('narrow sprite depth resets skip untouched columns across scanlines ('+mode+')',async()=>{
 const wasm=mode==='js'?null:await createNativeWasmKernels({simd:false});
 if(wasm)assert.ok(wasm.ready);
 const width=512,height=48,stride=width*3,pixels=new Uint8Array(stride*height),canvas={},bitmap={},actor={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function paint(who,left,top,right,bottom,ink){
  const r={field0:left,field4:top,field8:right,fieldc:bottom};
  capture.before(who,bitmap,r);
  for(let y=top;y<bottom;y++)pixels.fill(ink,y*stride+left*3,y*stride+right*3);
  capture.after(who,bitmap,r,r);
 }
 paint(actor,10,4,18,36,35);paint({},14,8,21,36,53);
 const fill=Uint16Array.prototype.fill;let words=0;
 try{
  Uint16Array.prototype.fill=function(value,start=0,end=this.length){
   if(this.length===width*height)words+=end-start;
   return fill.call(this,value,start,end);
  };
  assert.equal(capture.take(canvas),null);
 }finally{Uint16Array.prototype.fill=fill;}
 paint(actor,21,4,29,36,81);
 const set=Uint16Array.prototype.set;let copied=0,patch;
 try{
  Uint16Array.prototype.set=function(source,offset){
   copied+=source.length;return set.call(this,source,offset);
  };
  patch=capture.take(canvas);
 }finally{Uint16Array.prototype.set=set;}
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[10,4,19,32]);
 const owner=Uint16Array.from({length:19*32},(_,i)=>i%19>=11?1:0);
 assert.deepEqual(patch.owner,owner,'previous actor and foreground depths were cleared');
 assert.equal(copied,8*32,'only current paint columns need copying into the independently owned motion patch');
 assert.ok(words<=11*32,`cleared ${words} depth words for an 11×32 painted region`);
});

test('depth reset covers both layouts when a live bitmap changes stride at the same pixel count',()=>{
 let width=128,height=32;
 const bitmap={},canvas={},actor={},pixels=new Uint8Array(width*height*3);
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride:width*3,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function paint(who,x,y){
  const r={field0:x,field4:y,field8:x+4,fieldc:y+2};
  capture.before(who,bitmap,r);
  for(let row=y;row<y+2;row++)pixels.fill(100,(row*width+x)*3,(row*width+x+4)*3);
  capture.after(who,bitmap,r,r);
 }
 paint({},8,3); // Old row 3 maps to new row 1, columns 136..139.
 width=256;height=16;paint({},8,1);
 assert.equal(capture.take(canvas),null);
 paint(actor,134,1);capture.take(canvas);
 paint(actor,140,1);
 const patch=capture.take(canvas);
 assert.deepEqual([patch.x,patch.width],[134,10]);
 const firstDepth=Uint16Array.from({length:20},(_,i)=>i%10>=6?1:0);
 assert.deepEqual(patch.owner,firstDepth);
 pixels.fill(0);width=128;height=32;paint({},8,3);
 width=256;height=16;paint(actor,132,1);
 const mixed=capture.take(canvas);
 assert.deepEqual([mixed.x,mixed.width],[132,12]);
 assert.deepEqual(mixed.owner,Uint16Array.from({length:24},(_,i)=>i%12<4?2:i>=4&&i<8?1:0));
 assert.deepEqual(patch.owner,firstDepth,'later paints and clears do not own the published patch');
});

test('static sprite clips clear depth only across changed rows in JS motion capture',()=>{
 const width=64,height=48,stride=width*3,pixels=new Uint8Array(stride*height),bitmap={},canvas={},actor={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function paint(left,rows,value,owner=actor){
  const rect={field0:left,field4:4,field8:left+8,fieldc:44};
  capture.before(owner,bitmap,rect);
  for(const row of rows)pixels.fill(value,row*stride+left*3,row*stride+(left+8)*3);
  capture.after(owner,bitmap,rect,rect);
 }
 paint(3,[25],10);
 const fill=Uint16Array.prototype.fill;let words=0;
 try{
  Uint16Array.prototype.fill=function(value,start=0,end=this.length){
   if(this.length===width*height)words+=end-start;
   return fill.call(this,value,start,end);
  };
  assert.equal(capture.take(canvas),null);
 }finally{Uint16Array.prototype.fill=fill;}
 assert.equal(words,8);
 paint(5,[20,30],20);
 paint(10,[20,39],40,{}); // static foreground extends beyond the moving patch on the right
 const patch=capture.take(canvas);
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[3,4,10,40]);
 const expected=new Uint16Array(patch.width*patch.height);
 for(const y of [20,30])expected.fill(1,(y-4)*10+2,(y-4)*10+10);
 for(const y of [20,39])expected.fill(2,(y-4)*10+7,(y-4)*10+10);
 assert.deepEqual(patch.owner,expected,'the cropped depth map includes both paints, their overlap and the untouched rows');
});

test('CPU motion capture allocates a moving mask only when a changed pixel needs a layer',()=>{
 const bitmap={},canvas={},actor={},width=8,height=4,stride=24;
 const pixels=new Uint8Array(stride*height);
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width,height,stride,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function tick(x,change){
  const rect={field0:x,field4:1,field8:x+3,fieldc:3};
  capture.before(actor,bitmap,rect);
  if(change)pixels.set([5,9,13],2*stride+(x+2)*3);
  const sizes=[],native=globalThis.Uint8Array;
  try{
   globalThis.Uint8Array=new Proxy(native,{construct(target,args){
    sizes.push(args[0]);return Reflect.construct(target,args);
   }});
   capture.after(actor,bitmap,rect,rect);
  }finally{globalThis.Uint8Array=native;}
  return {sizes,patch:capture.take(canvas)};
 }
 assert.deepEqual(tick(0,false),{sizes:[],patch:null});
 assert.deepEqual(tick(1,false),{sizes:[],patch:null});
 const {sizes,patch}=tick(2,true),[layer]=patch.layers;
 assert.deepEqual(sizes,[6,18]);assert.deepEqual(capture.slide(actor),{dx:-1,dy:0});
 assert.deepEqual([...layer.mask],[0,0,0,0,0,1]);assert.deepEqual([...layer.color.slice(-3)],[5,9,13]);
 assert.deepEqual([...layer.under],Array(18).fill(0));
 assert.deepEqual([...patch.owner],[0,0,0,0,0,0,0,1]);
});

test('switching presentation off between paint and publication retires the old foreground depth',()=>{
 const pixels=new Uint8Array(9),bitmap={},canvas={},actor={},foreground={};
 const surface={bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>({width:3,height:1,stride:9,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null});
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 function paint(who,x,red){
  const rect={field0:x,field4:0,field8:x+1,fieldc:1};
  capture.before(who,bitmap,rect);pixels[x*3+2]=red;capture.after(who,bitmap,rect,rect);
 }
 paint(actor,0,80);paint(foreground,0,120);
 capture.setActive(false);capture.setActive(true);
 pixels.fill(0);paint(actor,2,80);
 const patch=capture.take(canvas);
 const base=Uint8ClampedArray.of(0,0,0,255,0,0,0,255,80,0,0,255);
 assert.deepEqual([...patch.owner],[0,0,1]);
 assert.deepEqual([...composeBrowserFrameMotion(patch,base,0)],[80,0,0,255,0,0,0,255,0,0,0,255]);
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
