import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';

function fixture(notify=true){
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];let capture;
 const surface=createBrowserSurfacePlatform(memory,{wasm:null,...(notify?{onBitmapDelete(handle){
  assert.throws(()=>surface.bitmapPixels(handle),/live owned bitmap/,'notification follows successful deletion');
  events.push({handle,...surface.diagnostics()});capture?.retireBitmap?.(handle);
 }}:{})});
 capture=createBrowserFrameMotionCapture({surface,wasm:null});
 const dc=surface.createDisplayContext(),make=()=>{
  const handle=surface.hostServices.createCompatibleBitmap(dc,4,3),destination=memory.hostServices.allocateNativePetConstruction(0xac);destination.fill(0);memory.writePointer(destination,0x9c,handle);
  return {handle,destination,canvas:{},actor:{},pixels:surface.bitmapPixels(handle)};
 };
 const rect={field0:0,field4:0,field8:4,fieldc:3};
 function observe(item,x,value){capture.before(item.actor,item.destination,rect);item.pixels.fill(value);capture.after(item.actor,item.destination,rect,{field0:x,field4:0,field8:x+2,fieldc:3});capture.display(item.canvas,{source:item.handle,x:10,y:20,sourceX:0,sourceY:0});}
 return {memory,surface,capture,events,make,observe,rect};
}

test('successful native bitmap deletion releases only its queued motion owners', {concurrency:false},()=>{
 const f=fixture(),retired=f.make(),live=f.make(),original=Map.prototype.set;let held;
 Map.prototype.set=function(key,value){if(key===retired.handle&&Object.hasOwn(value,'owner'))held=this;return original.call(this,key,value);};
 try{
  f.observe(retired,0,11);f.observe(retired,1,22);f.observe(live,0,33);f.observe(live,1,44);
  assert.ok(held);assert.equal(held.size,2);assert.ok(held.get(retired.handle).owner instanceof Uint16Array);const liveBytes=live.pixels.slice();
  assert.equal(f.surface.hostServices.deleteObject(retired.handle),true);
  assert.equal(held.has(retired.handle),false,'the retired handle no longer roots its owner map or queued snapshots');assert.equal(held.has(live.handle),true);
  assert.equal(f.capture.offset(retired.canvas),null);assert.equal(f.capture.take(retired.canvas),null,'queued publication does not inspect a deleted bitmap');
  const patch=f.capture.take(live.canvas);assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[10,20,4,3]);assert.equal(patch.layers.length,1);
  assert.deepEqual(patch.layers[0].color,new Uint8Array(36).fill(44));assert.deepEqual(patch.layers[0].under,new Uint8Array(36).fill(33));assert.deepEqual(live.pixels,liveBytes);
 }finally{Map.prototype.set=original;}
});

test('a replacement bitmap starts partial actor depth clean and the stationary foreground still occludes its movement',()=>{
 const f=fixture(),old=f.make(),next=f.make(),canvas=old.canvas,moving={},foreground={};
 const bind=item=>f.capture.display(canvas,{source:item.handle,x:0,y:0,sourceX:0,sourceY:0});
 function dot(item,actor,x,red){
  const rect={field0:x,field4:1,field8:x+1,fieldc:2};
  f.capture.before(actor,item.destination,rect);
  item.pixels[12+x*3+2]=red;
  f.capture.after(actor,item.destination,rect,rect);
 }
 old.pixels.fill(0);next.pixels.fill(0);
 bind(old);dot(old,moving,0,80);dot(old,foreground,0,120);dot(old,{},1,90);
 assert.equal(f.surface.hostServices.deleteObject(old.handle),true);
 assert.equal(f.capture.take(canvas),null);
 bind(next);dot(next,moving,2,80);dot(next,foreground,0,120);
 const patch=f.capture.take(canvas);
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[0,1,3,1]);
 assert.deepEqual([...patch.owner],[2,0,1]);assert.equal(patch.layers.length,1);
 const base=Uint8ClampedArray.of(120,0,0,255,0,0,0,255,80,0,0,255);
 for(const [phase,reds] of [[0,[120,0,0]],[0.5,[120,80,0]],[1,[120,0,80]]]){
  const pixels=composeBrowserFrameMotion(patch,base,phase);
  assert.deepEqual([...pixels],reds.flatMap(red=>[red,0,0,255]));
 }
});

test('motion capture reuses one immutable bitmap description across paints and publication',()=>{
 const f=fixture(),item=f.make(),descriptions=[],describe=f.surface.describeBitmap;
 f.surface.describeBitmap=handle=>{
  const result=describe(handle);descriptions.push(result);return result;
 };
 f.observe(item,0,11);assert.equal(f.capture.take(item.canvas),null);
 f.observe(item,1,22);const patch=f.capture.take(item.canvas);
 assert.equal(descriptions.length,5,'two before/after pairs and one moving publication');
 assert.equal(new Set(descriptions).size,1);
 assert.ok(Object.isFrozen(descriptions[0]));
 assert.deepEqual(descriptions[0],{width:4,height:3,bitsPerPixel:24,stride:12,topDown:false,kind:'compatible',paletteEntries:0});
 assert.deepEqual(patch.layers[0].under,new Uint8Array(36).fill(11));
 assert.deepEqual(patch.layers[0].color,new Uint8Array(36).fill(22));
 assert.equal(f.surface.hostServices.deleteObject(item.handle),true);
 assert.throws(()=>describe(item.handle),/live owned bitmap/);
});

test('selected and repeated bitmap deletions do not notify retirement',()=>{
 const f=fixture(),item=f.make(),h=f.surface.hostServices,dc=f.surface.createMemoryContext(),old=h.selectObject(dc,item.handle);
 f.observe(item,0,11);f.observe(item,1,22);
 assert.equal(h.deleteObject(item.handle),false);assert.deepEqual(f.events,[]);assert.equal(f.capture.offset(item.canvas).source,item.handle);
 assert.equal(h.selectObject(dc,old),item.handle);assert.equal(h.deleteObject(item.handle),true);
 assert.deepEqual(f.events,[{handle:item.handle,ownedBitmaps:0,ownedBytes:0}]);assert.equal(h.deleteObject(item.handle),false);assert.equal(f.events.length,1);assert.equal(f.capture.offset(item.canvas),null);
 assert.equal(h.deleteDC(dc),true);
});

test('retiring the bitmap between capture before and after drops its pending copy',()=>{
 const f=fixture(),retired=f.make(),live=f.make();
 f.capture.before(retired.actor,retired.destination,f.rect);assert.equal(f.surface.hostServices.deleteObject(retired.handle),true);
 assert.doesNotThrow(()=>f.capture.after(retired.actor,retired.destination,f.rect,f.rect),'an already retired pending destination is not read');
 f.observe(live,0,11);f.observe(live,1,22);assert.ok(f.capture.take(live.canvas));
});

test('retirement preserves an independently published motion patch and another pending capture',()=>{
 const f=fixture(),retired=f.make(),live=f.make();f.observe(retired,0,11);f.observe(retired,1,22);
 const patch=f.capture.take(retired.canvas),before=structuredClone(patch);
 f.observe(live,0,33);f.capture.before(live.actor,live.destination,f.rect);live.pixels.fill(44);
 assert.equal(f.surface.hostServices.deleteObject(retired.handle),true);assert.equal(f.capture.offset(retired.canvas),null);assert.deepEqual(patch,before,'published arrays remain owned by their frame');
 f.capture.after(live.actor,live.destination,f.rect,{field0:1,field4:0,field8:3,fieldc:3});assert.ok(f.capture.take(live.canvas),'retiring another bitmap preserves this pending observation');
 assert.deepEqual(patch,before);
});

test('application surface retirement forwards to its current motion owner only',()=>{
 const source=readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8'),marker='surface=createBrowserSurfacePlatform(heap,',start=source.indexOf(marker)+marker.length,end=source.indexOf(' /*the screen copy',start);
 assert.ok(start>=marker.length&&end>start);
 // Execute the production options object, with inert unrelated platform seams.
 const world={},options=new Function('world','presenter','lastError',`return (${source.slice(start,end)});`)(world,{invalidate(){}},{}),first=[],second=[],handle={};
 options.onBitmapDelete?.(handle);world.nativeFrameMotion={retireBitmap:value=>first.push(value)};options.onBitmapDelete?.(handle);
 world.nativeFrameMotion={retireBitmap:value=>second.push(value)};options.onBitmapDelete?.(handle);world.nativeFrameMotion=null;options.onBitmapDelete?.(handle);
 assert.deepEqual(first,[handle]);assert.deepEqual(second,[handle]);
});

test('native bitmap deletion remains valid without a motion retirement consumer',()=>{
 const f=fixture(false),item=f.make();assert.equal(f.surface.hostServices.deleteObject(item.handle),true);assert.deepEqual(f.surface.diagnostics(),{ownedBitmaps:0,ownedBytes:0});assert.deepEqual(f.events,[]);
});
