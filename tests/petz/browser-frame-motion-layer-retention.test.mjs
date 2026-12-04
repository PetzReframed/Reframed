// Actor slide metadata must not retain consumed/discarded BGR payloads.
// Real capture/composition over 4x3 padded bitmaps; no GC, browser or assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';

function fixture(topDown=true){
 const width=4,height=3,stride=13,items=new Map(),rect={field0:0,field4:0,field8:width,fieldc:height};
 const surface={bitmapForSurface:destination=>destination.handle,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:handle=>({bitsPerPixel:24,width,height:items.get(handle).height??height,stride,topDown}),bitmapPixels:handle=>items.get(handle).pixels};
 const capture=createBrowserFrameMotionCapture({surface,wasm:null}),row=y=>(topDown?y:height-1-y)*stride;
 function make(){const handle={},item={handle,destination:{handle},canvas:{},actor:{},pixels:new Uint8Array(stride*height).fill(77)};items.set(handle,item);return item;}
 function paint(item,x,value,clip=rect){
  let layer;const original=WeakMap.prototype.set;
  WeakMap.prototype.set=function(key,data){if(key===item.actor&&data?.mask instanceof Uint8Array&&data?.color instanceof Uint8Array&&data?.under instanceof Uint8Array)layer=data;return original.call(this,key,data);};
  try{
   capture.before(item.actor,item.destination,clip);
   for(let y=clip.field4;y<clip.fieldc;y++)item.pixels.fill(value,row(y)+clip.field0*3,row(y)+clip.field8*3);
   capture.after(item.actor,item.destination,clip,{field0:x,field4:0,field8:x+width,fieldc:height});
   capture.display(item.canvas,{source:item.handle,x:0,y:0,sourceX:0,sourceY:0});
  }finally{WeakMap.prototype.set=original;}
  return layer;
 }
 function base(item){const out=new Uint8ClampedArray(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const at=row(y)+x*3;out.set([item.pixels[at+2],item.pixels[at+1],item.pixels[at],255],(y*width+x)*4);}return out;}
 return{capture,make,paint,base};
}
const released=layer=>assert.deepEqual([layer.mask,layer.color,layer.under],[null,null,null],'actor slide lookup no longer roots layer pixels');
const retained=layer=>{for(const name of ['mask','color','under'])assert.ok(layer[name] instanceof Uint8Array,`${name} remains needed before publication`);};

test('static captures clear depth without replacing or filtering their empty layer queue',{concurrency:false},()=>{
 const f=fixture(),item=f.make();let state;
 const set=Map.prototype.set;
 try{
  Map.prototype.set=function(key,value){if(key===item.handle&&value&&Object.hasOwn(value,'owner'))state=value;return set.call(this,key,value);};
  f.paint(item,0,11);
 }finally{Map.prototype.set=set;}
 const queue=state.layers;let filters=0;
 Object.defineProperty(queue,'filter',{value(...args){filters++;return Array.prototype.filter.apply(this,args);}});
 for(const value of [11,17]){
  if(value===17)f.paint(item,0,value);
  assert.equal(state.depth,1);assert.ok(state.owner.every(z=>z===1));
  assert.equal(f.capture.take(item.canvas),null);
  assert.equal(state.layers,queue);assert.equal(filters,0);
  assert.equal(state.depth,0);assert.ok(state.owner.every(z=>z===0));
 }
 f.paint(item,1,22);
 const patch=f.capture.take(item.canvas),base=f.base(item);
 assert.deepEqual(patch.layers.map(l=>l.z),[1]);assert.ok(patch.owner.every(z=>z===1));
 assert.ok(patch.layers[0].mask.every(v=>v===1));
 const expected=base.slice();for(let y=0;y<3;y++)expected.set([17,17,17,255],(y*4+3)*4);
 assert.deepEqual(composeBrowserFrameMotion(patch,base,0),expected);assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base);
 assert.deepEqual(f.capture.slide(item.actor),{dx:-1,dy:0});
 assert.equal(f.capture.take(item.canvas),null);assert.equal(f.capture.slide(item.actor),null);
});

test('disabling motion releases the depth map until a changed paint needs a fresh one',()=>{
 const f=fixture(),item=f.make(),set=Map.prototype.set;let state;
 try{
  Map.prototype.set=function(key,value){if(key===item.handle&&value&&Object.hasOwn(value,'owner'))state=value;return set.call(this,key,value);};
  f.paint(item,0,11);
 }finally{Map.prototype.set=set;}
 const original=state.owner;assert.ok(original.every(z=>z===1));
 f.capture.setActive(false);assert.equal(state.owner,null);
 f.capture.setActive(true);f.paint(item,0,11);assert.equal(state.owner,null);
 const dot={field0:1,field4:1,field8:2,fieldc:2};
 f.paint(item,1,99,dot);
 assert.notEqual(state.owner,original);
 const patch=f.capture.take(item.canvas);
 assert.deepEqual([...patch.owner],[0,2]);assert.deepEqual(f.capture.slide(item.actor),{dx:-1,dy:0});
});

test('moving layer selection is published in paint order without intermediate result arrays',{concurrency:false},()=>{
 const f=fixture(),item=f.make(),first=item.actor,second={};
 let state;const set=Map.prototype.set;
 try{
  Map.prototype.set=function(key,value){if(key===item.handle&&value&&Object.hasOwn(value,'owner'))state=value;return set.call(this,key,value);};
  f.paint(item,0,11);
 }finally{Map.prototype.set=set;}
 item.actor=second;f.paint(item,0,17);
 item.actor=first;const back=f.paint(item,1,22);
 item.actor=second;const front=f.paint(item,2,33);
 const queue=state.layers,patch=f.capture.take(item.canvas);
 assert.equal(patch.layers,queue,'publish the detached paint queue');
 assert.notEqual(state.layers,queue,'the next frame owns a fresh queue');
 assert.deepEqual(patch.layers.map(l=>[l.z,l.dx]),[[back.z,-1],[front.z,-2]]);
 assert.notEqual(patch.layers[0],back);assert.notEqual(patch.layers[1],front);released(back);released(front);
 const base=f.base(item),actual=composeBrowserFrameMotion(patch,base,0),expected=[];
 for(let y=0;y<3;y++)for(const gray of [33,33,22,22])expected.push(gray,gray,gray,255);
 assert.deepEqual(actual,Uint8ClampedArray.from(expected));assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base);
});

for(const topDown of [true,false])test(`publication releases internal pixel roots while copied patch and slide remain exact (${topDown?'top-down':'bottom-up'})`,{concurrency:false},()=>{
 const f=fixture(topDown),item=f.make();f.paint(item,0,11);const layer=f.paint(item,1,22);retained(layer);
 const native=item.pixels.slice(),patch=f.capture.take(item.canvas),copy=structuredClone(patch),base=f.base(item);
 assert.notEqual(patch.layers[0],layer);assert.deepEqual(f.capture.slide(item.actor),{dx:-1,dy:0});
 for(const phase of [0,0.5,1]){
  const actual=composeBrowserFrameMotion(patch,base,phase),expected=base.slice();
  if(phase===0)for(let y=0;y<3;y++)expected.set([11,11,11,255],(y*4+3)*4);
  assert.deepEqual(actual,expected);
 }
 assert.deepEqual(patch,copy);assert.deepEqual(item.pixels,native);released(layer);
 assert.equal(f.capture.take(item.canvas),null);assert.equal(f.capture.slide(item.actor),null,'next take expires the old slide metadata');assert.deepEqual(patch,copy);
});

test('resizing the same motion bitmap releases unpublished layer planes held by a different actor',()=>{
 const f=fixture(),item=f.make(),first=item.actor;
 f.paint(item,0,11);f.capture.take(item.canvas);
 f.paint(item,1,22);const published=f.capture.take(item.canvas),copy=structuredClone(published);
 const pending=f.paint(item,2,33);retained(pending);
 item.actor={};item.height=4;item.pixels=new Uint8Array(13*item.height);
 f.paint(item,0,44);
 assert.equal(f.capture.take(item.canvas),null);
 assert.equal(f.capture.slide(first),null);
 released(pending);assert.deepEqual(published,copy);
});

test('stationary actor snapshots reuse released BGR storage while moving frames transfer independently',()=>{
 const f=fixture(false),item=f.make(),full={field0:0,field4:0,field8:4,fieldc:3};
 const narrow={...full,field8:3},allocations=[],Bytes=Uint8Array;
 function draw(x,ink,clip=full){
  let made=0;
  globalThis.Uint8Array=new Proxy(Bytes,{construct(target,args){made++;return Reflect.construct(target,args);}});
  try{f.capture.before(item.actor,item.destination,clip);}
  finally{globalThis.Uint8Array=Bytes;}
  allocations.push(made);
  for(let y=0;y<3;y++)item.pixels.fill(ink,13*y,13*y+clip.field8*3);
  f.capture.after(item.actor,item.destination,clip,{field0:x,field4:0,field8:x+4,fieldc:3});
  f.capture.display(item.canvas,{source:item.handle,x:0,y:0,sourceX:0,sourceY:0});
  return f.capture.take(item.canvas);
 }
 for(const ink of [11,11,22])assert.equal(draw(0,ink),null);
 const moved=draw(1,33),under=moved.layers[0].under;
 assert.deepEqual([...under],Array(36).fill(22));
 const received=structuredClone(moved,{transfer:[under.buffer]});
 assert.equal(under.byteLength,0);
 assert.equal(draw(1,44),null);
 assert.equal(draw(1,55),null);
 assert.deepEqual([...received.layers[0].under],Array(36).fill(22));
 assert.equal(draw(1,66,narrow),null);
 assert.equal(draw(1,77,narrow),null);
 f.capture.setActive(false);f.capture.setActive(true);
 assert.equal(draw(1,88,narrow),null);
 f.capture.retireBitmap(item.handle);
 assert.equal(draw(1,99,narrow),null);
 assert.deepEqual(allocations,[1,0,0,0,1,0,1,0,1,1]);
});

test('abandoned observations and short source rows preserve a moving snapshot’s original bytes',()=>{
 const f=fixture(),item=f.make(),other=f.make(),rect={field0:0,field4:0,field8:4,fieldc:3};
 f.paint(item,0,11);f.capture.take(item.canvas);
 f.capture.before(item.actor,item.destination,rect);
 f.capture.before(other.actor,other.destination,rect);
 f.capture.after(item.actor,item.destination,rect,rect);
 f.capture.after(other.actor,other.destination,rect,rect);
 assert.equal(f.capture.take(item.canvas),null);
 f.paint(item,0,12);f.capture.take(item.canvas);
 const full=item.pixels;item.pixels=full.subarray(0,15);
 f.capture.before(item.actor,item.destination,rect);
 item.pixels=full;full.fill(44);
 f.capture.after(item.actor,item.destination,rect,{...rect,field0:1,field8:5});
 const under=f.capture.take(item.canvas).layers[0].under;
 assert.deepEqual([...under],[...Array(14).fill(12),...Array(22).fill(0)]);
});

test('narrow captures preserve BGR rows, padding and delegated reads in either orientation',()=>{
 const rect={field0:1,field4:0,field8:3,fieldc:3};
 for(const topDown of [true,false])for(const delegated of [false,true]){
  const f=fixture(topDown),item=f.make(),{actor,pixels,destination,canvas}=item;
  f.paint(item,0,1,rect);f.capture.take(canvas);
  pixels.forEach((_,i)=>{pixels[i]=i+10;});
  const expected=[],reads=[];
  for(let y=0;y<3;y++){
   const at=(topDown?y:2-y)*13+3;
   for(let i=0;i<6;i++)expected.push(delegated?pixels[at+i]^63:pixels[at+i]);
  }
  if(delegated)pixels.subarray=function(start,end){
   reads.push([start,end]);
   return Uint8Array.prototype.subarray.call(this,start,end).map(value=>value^63);
  };
  f.capture.before(actor,destination,rect);
  if(delegated)delete pixels.subarray;
  pixels.fill(222);
  f.capture.after(actor,destination,rect,{...rect,field0:2,field8:4});
  const patch=f.capture.take(canvas);
  assert.deepEqual([...patch.layers[0].under],expected);
  assert.deepEqual(reads,delegated?(topDown?[[3,9],[16,22],[29,35]]:[[29,35],[16,22],[3,9]]):[]);
 }
});

function alternatingClips(width,height){
 const handle={},actor={},canvas={},stride=width*3,pixels=new Uint8Array(stride*height);
 const info={bitsPerPixel:24,width,height,stride,topDown:true};
 const capture=createBrowserFrameMotionCapture({wasm:null,surface:{
  bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>info,bitmapPixels:()=>pixels,
 }});
 const allocations=[],Bytes=Uint8Array;
 function draw(clipWidth,value,anchor=0){
  const clip={field0:0,field4:0,field8:clipWidth,fieldc:height};
  globalThis.Uint8Array=new Proxy(Bytes,{construct(target,args){
   allocations.push(args[0]);return Reflect.construct(target,args);
  }});
  try{capture.before(actor,handle,clip);}
  finally{globalThis.Uint8Array=Bytes;}
  for(let y=0;y<height;y++)pixels.fill(value,y*stride,y*stride+clipWidth*3);
  capture.after(actor,handle,clip,{...clip,field0:anchor,field8:anchor+width});
  capture.display(canvas,{source:handle,x:0,y:0,sourceX:0,sourceY:0});
  return capture.take(canvas);
 }
 return {draw,allocations,capture,handle};
}

test('alternating stationary clips reuse both exact snapshots and a transferred moving clip stays independent',()=>{
 const f=alternatingClips(128,64);
 for(let i=0;i<12;i++)assert.equal(f.draw(i%2?96:64,i+1),null);
 assert.deepEqual(f.allocations,[12288,18432]);
 const moved=f.draw(64,13,1),under=moved.layers[0].under;
 assert.equal(under.byteLength,12288);
 const saved=structuredClone(under,{transfer:[under.buffer]});
 assert.equal(under.byteLength,0);
 assert.equal(f.draw(96,14,1),null);
 assert.equal(f.draw(64,15,1),null);
 assert.deepEqual(f.allocations,[12288,18432,12288]);
 assert.ok(saved.every(v=>v===12));
 f.capture.retireBitmap(f.handle);
 f.draw(96,16,1);f.draw(64,17,1);
 assert.deepEqual(f.allocations.slice(-2),[18432,12288]);
});

test('alternating large stationary clips keep only one snapshot',()=>{
 const f=alternatingClips(512,256);
 for(const [i,w] of [512,400,512,512].entries())assert.equal(f.draw(w,i+1),null);
 assert.deepEqual(f.allocations,[393216,307200,393216]);
});

test('motion patches copy contiguous depth rows without per-row views and preserve partial strides',()=>{
 for(const [clip,expected,views] of [
  [{field0:0,field4:1,field8:4,fieldc:3},[1,1,1,1,1,1,1,1],0],
  [{field0:2,field4:1,field8:3,fieldc:2},[0,1],0],
  [{field0:2,field4:0,field8:3,fieldc:3},[0,1,0,1,0,1],0],
 ]){
  const f=fixture(),item=f.make();f.paint(item,0,11,clip);f.capture.take(item.canvas);f.paint(item,1,22,clip);
  const subarray=Uint16Array.prototype.subarray;let rowViews=0,patch;
  try{
   Uint16Array.prototype.subarray=function(...args){rowViews++;return subarray.apply(this,args);};
   patch=f.capture.take(item.canvas);
  }finally{Uint16Array.prototype.subarray=subarray;}
  assert.deepEqual([...patch.owner],expected);
  assert.equal(rowViews,views);
  f.paint(item,2,33,clip);f.capture.take(item.canvas);
  assert.deepEqual([...patch.owner],expected,'the published depth map survives the next frame');
 }
});

test('moving layer display-edge reads stay constant across disjoint pose exclusions',()=>{
 function publish(count){
  const f=fixture(),item=f.make();
  f.paint(item,0,11);f.capture.take(item.canvas);f.paint(item,1,22);
  const offset=f.capture.offset(item.canvas),reads={dx:0,dy:0};
  for(const key of Object.keys(reads)){
   const value=offset[key];
   Object.defineProperty(offset,key,{get(){reads[key]++;return value;}});
  }
  // Touching the lower edge is disjoint and reaches all four comparisons.
  const exclude=Array(count*2),visited=[];
  for(let i=0;i<count;i++)exclude[2*i]={index:i,area:{x:0,y:3,width:4,height:2}};
  const patch=f.capture.take(item.canvas,exclude,entry=>{visited.push(entry.index);return entry.area;});
  assert.deepEqual(visited,Array.from({length:count},(_,i)=>i));
  assert.deepEqual(f.capture.slide(item.actor),{dx:-1,dy:0});
  assert.deepEqual([patch.x,patch.y,patch.width,patch.height,patch.layers.length],[0,0,4,3,1]);
  return {patch,reads};
 }
 const one=publish(1),many=publish(8);
 assert.deepEqual(many.patch,one.patch);
 assert.deepEqual(many.reads,one.reads);
});

test('pose-excluded moving layers release pixel roots even when take returns no patch',{concurrency:false},()=>{
 const f=fixture(),item=f.make();f.paint(item,0,11);const layer=f.paint(item,1,22),native=item.pixels.slice();retained(layer);
 assert.equal(f.capture.take(item.canvas,[{x:0,y:0,width:4,height:3}]),null);assert.equal(f.capture.slide(item.actor),null);assert.deepEqual(item.pixels,native);released(layer);
});

test('moving layers consult planned pose rectangles in order through the first intersection',{concurrency:false},()=>{
 const f=fixture(),item=f.make(),outside={area:{x:4,y:0,width:1,height:1}},inside={area:{x:3,y:2,width:1,height:1}};
 const visited=[],areaOf=plan=>{visited.push(plan);return plan.area;};
 f.paint(item,0,11);f.capture.take(item.canvas,[inside],areaOf);assert.deepEqual(visited,[]);
 f.paint(item,1,22);const patch=f.capture.take(item.canvas,[outside],areaOf);
 assert.ok(patch);assert.deepEqual(f.capture.slide(item.actor),{dx:-1,dy:0});assert.deepEqual(visited,[outside]);
 visited.length=0;
 const layer=f.paint(item,2,33),native=item.pixels.slice();
 assert.equal(f.capture.take(item.canvas,[outside,inside,outside],areaOf),null);
 assert.deepEqual(visited,[outside,inside]);assert.equal(f.capture.slide(item.actor),null);
 assert.deepEqual(item.pixels,native);released(layer);
});

test('retiring queued bitmap layers releases only their actor payloads and preserves a published patch',{concurrency:false},()=>{
 const f=fixture(),retired=f.make(),live=f.make();f.paint(retired,0,11);f.paint(retired,1,22);
 const patch=f.capture.take(retired.canvas),before=structuredClone(patch),queued=f.paint(retired,2,33);
 f.paint(live,0,44);const other=f.paint(live,1,55);retained(queued);retained(other);
 f.capture.retireBitmap(retired.handle);assert.equal(f.capture.offset(retired.canvas),null);assert.equal(f.capture.take(retired.canvas),null);retained(other);
 const livePatch=f.capture.take(live.canvas);assert.equal(livePatch.layers.length,1);assert.deepEqual(livePatch.layers[0].color,new Uint8Array(36).fill(55));assert.deepEqual(patch,before);released(queued);released(other);
});

test('capture deactivation drops queued payload roots without changing published arrays or future capture',{concurrency:false},()=>{
 const f=fixture(),item=f.make();f.paint(item,0,11);f.paint(item,1,22);const patch=f.capture.take(item.canvas),before=structuredClone(patch),queued=f.paint(item,2,33);retained(queued);
 f.capture.setActive(false);assert.equal(f.capture.take(item.canvas),null);assert.deepEqual(patch,before);released(queued);
 f.capture.setActive(true);const next=f.paint(item,3,44);retained(next);const fresh=f.capture.take(item.canvas);assert.equal(fresh.layers.length,1);assert.deepEqual(fresh.layers[0].under,new Uint8Array(36).fill(33));released(next);assert.deepEqual(patch,before);
});


test('repeated interpolated blits reuse their offset until a caller borrows it',()=>{
 const {capture,make}=fixture(),item=make();
 const blit={source:item.handle,x:9,y:8,sourceX:1,sourceY:2};
 const set=Map.prototype.set;
 let records=0,borrowed;
 try{
  Map.prototype.set=function(key,value){
   if(key===item.canvas&&value.source===item.handle)records++;
   return set.call(this,key,value);
  };
  for(let tick=0;tick<20;tick++)capture.display(item.canvas,blit);
  assert.equal(records,1);
  borrowed=capture.offset(item.canvas);
  capture.display(item.canvas,blit);
  assert.equal(records,2);
 }finally{Map.prototype.set=set;}
 const current=capture.offset(item.canvas);
 assert.notEqual(current,borrowed);
 borrowed.dx=-100;
 assert.deepEqual(current,{source:item.handle,dx:8,dy:6});
});
