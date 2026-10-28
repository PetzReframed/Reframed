import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeBallzDrawOrder} from '../web/native-ballz-draw-order.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {prepareNativeBallzStorage} from '../web/native-ballz-storage.js';
function fixture(z) {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}), raw=heap.hostServices.allocateNativePetConstruction(0xb220), ballz=prepareNativeBallzStorage(heap,raw);
 const points=heap.hostServices.allocateNativePetConstruction(z.length*10), d=new DataView(points.buffer,points.byteOffset,points.byteLength);z.forEach((v,i)=>d.setInt16(i*10+4,v,true));
 ballz.field150=z.length;ballz.field10c0=0;ballz.field9a20.set(z.map((_,i)=>i));ballz.field184={field878:-1,field894:-1,field3230:0,field874:-1};
 const frame={field12c:100,field544:points},stack=new Uint8Array(0x828).fill(0xa5),api=createNativeBallzDrawOrder({getNativeBallzDrawOrderStackBytes:n=>{assert.equal(n,stack.length);return stack;}});
 return {ballz,frame,api,raw,stack};
}
test('actual shared Ballz order uses repeated adjacent tolerance swaps and preserves close-depth order',()=>{
 const f=fixture([0,3,7,7]);f.api.sort(f.ballz,f.frame,4);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[0,1,2,3]);
 f.api.sort(f.ballz,f.frame,0);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[2,3,1,0]);assert.equal(new DataView(f.raw.buffer).getInt32(0x9a20,true),2);
});
test('shading preserves ten-unit hysteresis, inactive extras, and clamps both signs',()=>{
 const f=fixture([-100,100,10,11,-11]);Object.assign(f.ballz.field184,{field878:0,field894:1});f.ballz.field150=4;f.ballz.field10c0=1;f.ballz.field9cc[0]=0;f.ballz.fielda220.fill(123);
 f.api.sort(f.ballz,f.frame,0);assert.deepEqual([...f.ballz.fielda220.slice(0,5)],[-6,6,123,1,123]);assert.deepEqual([...f.ballz.fieldaa20.slice(0,5)],[-100,100,0,11,0]);
 f.ballz.field9cc[0]=1;f.api.sort(f.ballz,f.frame,0);assert.equal(f.ballz.fielda220[4],-1);assert.equal(f.ballz.fieldaa20[4],-11);
});
test('iris constraints exchange shared order and inverse map even when tolerance kept iris ahead',()=>{
 const f=fixture([0,1,2,3]);Object.assign(f.ballz.field184,{field874:2,field8a4:0,field8a0:1,field880:3,flag89d:0,flag89e:0});
 f.api.sort(f.ballz,f.frame,4);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[2,1,0,3]);const d=new DataView(f.stack.buffer);assert.deepEqual([0,1,2,3].map(i=>d.getInt32(0x28+i*4,true)),[2,1,0,3]);
});
test('foot constraints retain original bounded forward passes, not a general sorting shortcut',()=>{
 const f=fixture([0,0,0,0]);Object.assign(f.ballz.field184,{field874:0,field8a4:1,field8a0:2,field880:3,field88c:2,field884:1,field888:0,flag89d:1,flag89e:1});
 f.api.sort(f.ballz,f.frame,0);assert.deepEqual([...f.ballz.field9a20.slice(0,4)],[1,3,2,0]);
});


// Differential check of the validated exchange and shading loops: a decorated
// BallFrameEx over heap Cartesian points takes them. The reference side is
// built the same way, but its heap's bytes method is a pass-through wrapper,
// which keeps the checked loops. Both must leave the same order, shading,
// hysteresis and inverse-map bytes, and fail with the same errors.
import {nativeBallzFrameStorage} from '../web/native-ballz-storage.js';
import {nativeRuntimeMemoryFor} from '../web/native-runtime-memory.js';
function sides(z){
 const build=fast=>{
  const f=fixture(z),heap=nativeRuntimeMemoryFor(f.frame.field544),frame=nativeBallzFrameStorage(heap.hostServices.allocateNativePetConstruction(0x550));
  frame.field12c=f.frame.field12c;frame.field544=f.frame.field544;f.frame=frame;
  if(!fast){const bytes=heap.bytes;heap.bytes=function(...args){return bytes.apply(this,args);};}
  return f;
 };
 return [build(true),build(false)];
}
const result=(f,run)=>{let error=null;try{run();}catch(e){error=`${e.constructor.name}: ${e.message}`;}
 return {error,order:[...f.ballz.field9a20],shade:[...f.ballz.fielda220],previous:[...f.ballz.fieldaa20],stack:[...f.stack]};};
test('validated draw-order loops match the checked loops for random depths, shading and failures',()=>{
 let seed=11;const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
 for(let round=0;round<60;round++){
  const n=2+Math.floor(rand()*90),z=Array.from({length:n},()=>Math.floor(rand()*400)-200),tolerance=[0,4,7][round%3];
  const [fast,slow]=sides(z);
  for(const f of [fast,slow]){
   Object.assign(f.ballz.field184,{field878:Math.floor(rand()*n),field894:round%5?Math.floor(rand()*n):-1,field3230:round});
   f.ballz.field10c0=round%4;f.ballz.field150=n-f.ballz.field10c0;f.ballz.field9cc.fill(1);f.ballz.field9cc[0]=round%2;
   f.ballz.fieldaa20.fill(round*3);f.ballz.fielda220.fill(7);seed-=0;
  }
  // Both sides see the same random choices: re-seed by copying fast's settings.
  for(const key of ['field878','field894','field3230'])slow.ballz.field184[key]=fast.ballz.field184[key];
  assert.deepEqual(result(fast,()=>fast.api.sort(fast.ballz,fast.frame,tolerance)),result(slow,()=>slow.api.sort(slow.ballz,slow.frame,tolerance)),`round ${round}`);
  assert.deepEqual(result(fast,()=>fast.api.sort(fast.ballz,fast.frame,tolerance)),result(slow,()=>slow.api.sort(slow.ballz,slow.frame,tolerance)),`repeat ${round}`);
 }
});
test('validated draw-order loops raise the checked errors at the same point',()=>{
 const cases=[
  // An order entry beyond the Cartesian points: RangeError after earlier exchanges.
  f=>{f.ballz.field9a20[3]=500;},
  // A negative order entry.
  f=>{f.ballz.field9a20[1]=-1;},
  // Shading reaches an extra ball whose +9cc cell is past the 445 cells.
  f=>{Object.assign(f.ballz.field184,{field878:0,field894:1});f.ballz.field10c0=0;f.ballz.field150=-500;},
  // Shading conversion of a non-finite value (zero denominator is excluded natively; use a huge factor).
  f=>{Object.assign(f.ballz.field184,{field878:0,field894:1,field3230:2**31});f.ballz.fieldaa20.fill(-30000);},
 ];
 for(const [index,mutate] of cases.entries()){
  const [fast,slow]=sides([5,-3,9,1,40,-60,2,8]);
  for(const f of [fast,slow])mutate(f);
  for(const key of ['field878','field894','field3230'])slow.ballz.field184[key]=fast.ballz.field184[key];
  const a=result(fast,()=>fast.api.sort(fast.ballz,fast.frame,0)),b=result(slow,()=>slow.api.sort(slow.ballz,slow.frame,0));
  assert.deepEqual(a,b,`case ${index}`);
  if(index<2)assert.match(a.error,/RangeError/,`case ${index}`);
 }
 // Freed points fail through the checked loop with the heap's freed failure.
 const [fast,slow]=sides([3,2,1]);
 for(const f of [fast,slow])nativeRuntimeMemoryFor(f.frame.field544).hostServices.freeNativePetConstruction(f.frame.field544);
 assert.deepEqual(result(fast,()=>fast.api.sort(fast.ballz,fast.frame,0)).error,result(slow,()=>slow.api.sort(slow.ballz,slow.frame,0)).error);
 // A replaced decorated accessor or heap method keeps the checked loops.
 const [other]=sides([1,2,3]);let reads=0;const heap=nativeRuntimeMemoryFor(other.frame),readPointer=heap.readPointer;
 heap.readPointer=function(...args){reads++;return readPointer.apply(this,args);};
 other.api.sort(other.ballz,other.frame,0);assert.ok(reads>=2,'checked loop reads the frame pointer per comparison');
});
