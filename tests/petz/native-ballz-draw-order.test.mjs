import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createNativeBallFrameStorage} from '../../web/petz/native-ball-frame-construction.js';
import {createNativeBallzDrawOrder} from '../../web/petz/native-ballz-draw-order.js';
import {allocateNativeAutomaticBytes,createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {decodeRawFrameDirectory} from '../../web/petz/raw-frame-directory.js';
function fixture(z,shared=false) {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(shared?new SharedArrayBuffer(n):n)}), raw=heap.hostServices.allocateNativePetConstruction(0xb220), ballz=prepareNativeBallzStorage(heap,raw);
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

test('four native draw-order passes share one private inverse map and retain fresh-zero behavior',()=>{
 function run(provider){
  const api=createNativeBallzDrawOrder({getNativeBallzDrawOrderStackBytes:provider});
  const actors=Array.from({length:4},()=>fixture([0,1,2,3]));
  for(const f of actors)Object.assign(f.ballz.field184,{field874:2,field8a4:0,field8a0:1,
   field880:3,field88c:0,field884:1,field888:2,flag89d:1,flag89e:1});
  // The final actor addresses foot 3, absent from its inverse-map writes.
  // The original zero stack supplies position 0 for that foot.
  actors[3].ballz.field150=3;
  const Original=Uint8Array,View=DataView,map=Array.prototype.map;
  let allocations=0,inverseViews=0,footMaps=0;
  globalThis.Uint8Array=new Proxy(Original,{construct(target,args){
   if(args[0]===0x828)allocations++;
   return Reflect.construct(target,args);
  }});
  globalThis.DataView=new Proxy(View,{construct(target,args){
   if(args[2]===0x828)inverseViews++;
   return Reflect.construct(target,args);
  }});
  Array.prototype.map=function(fn,...args){
   if(this.length===4&&fn.name==='integer')footMaps++;
   return map.call(this,fn,...args);
  };
  try{for(const f of actors)api.sort(f.ballz,f.frame,4);}
  finally{globalThis.Uint8Array=Original;globalThis.DataView=View;Array.prototype.map=map;}
  return {allocations,inverseViews,footMaps,orders:actors.map(f=>[...f.ballz.field9a20.slice(0,4)])};
 }
 const checked=run(n=>new Uint8Array(n)),privateDraw=run(allocateNativeAutomaticBytes);
 assert.deepEqual(privateDraw.orders,checked.orders);
 assert.equal(checked.allocations,4);
 assert.equal(privateDraw.allocations,1);
 assert.deepEqual([privateDraw.inverseViews,privateDraw.footMaps],[1,0]);
});

test('nested native draw-order passes keep separate inverse maps during eye and foot constraints',()=>{
 function run(provider){
  const api=createNativeBallzDrawOrder({getNativeBallzDrawOrderStackBytes:provider});
  const outer=fixture([0,1,2,3]),inner=fixture([4,3,2,1]);
  for(const f of [outer,inner])Object.assign(f.ballz.field184,{field874:2,field8a4:0,field8a0:1,
   field880:3,field88c:0,field884:1,field888:2,flag89d:1,flag89e:1});
  inner.ballz.field9a20.set([3,2,1,0]);
  let nested=0;
  Object.defineProperty(outer.ballz.field184,'flag89e',{get(){
   api.sort(inner.ballz,inner.frame,4);nested++;return 1;
  }});
  api.sort(outer.ballz,outer.frame,4);
  assert.equal(nested,1);
  return [outer,inner].map(f=>[...f.ballz.field9a20.slice(0,4)]);
 }
 assert.deepEqual(run(allocateNativeAutomaticBytes),run(n=>new Uint8Array(n)));
});

test('private Ballz inverse map clears only written DWORDs between draws',()=>{
 const f=fixture(Array(67).fill(0)),api=createNativeBallzDrawOrder({getNativeBallzDrawOrderStackBytes:allocateNativeAutomaticBytes});
 Object.assign(f.ballz.field184,{field874:2,field8a4:0,field8a0:1,field880:3,flag89e:0});
 api.sort(f.ballz,f.frame,4);
 const fill=Uint8Array.prototype.fill,ranges=[];
 try{
  Uint8Array.prototype.fill=function(value,start,end){
   if(this.length===0x828)ranges.push([start,end]);
   return fill.call(this,value,start,end);
  };
  f.ballz.field150=1;
  // Addresses at both ends of the native stack are reachable with one
  // ordered entry; neither is in the ordinary 67-ball inverse prefix.
  for(const ball of [-10,511,0]){
   f.ballz.field9a20[0]=ball;
   api.sort(f.ballz,f.frame,4);
  }
 }finally{Uint8Array.prototype.fill=fill;}
 assert.deepEqual(ranges,[[0x28,0x28+67*4],[0,4],[0x824,0x828]]);
});

test('failed draw-order constraint retains native failure and the next provider receives its own stack',()=>{
 const f=fixture([0,1,2,3]),world={getNativeBallzDrawOrderStackBytes:allocateNativeAutomaticBytes};
 const api=createNativeBallzDrawOrder(world),model=f.ballz.field184;
 Object.assign(model,{field874:2,field8a4:0,field8a0:1,field880:3,flag89d:0});
 const error=new Error('foot flag');
 Object.defineProperty(model,'flag89e',{configurable:true,get(){throw error;}});
 assert.throws(()=>api.sort(f.ballz,f.frame,4),e=>e===error);
 Object.defineProperty(model,'flag89e',{value:0});
 const retained=[];
 world.getNativeBallzDrawOrderStackBytes=function(size){
  assert.equal(this,world);
  const bytes=new Uint8Array(size).fill(0xa5);retained.push(bytes);return bytes;
 };
 api.sort(f.ballz,f.frame,4);
 const previous=retained[0].slice();
 api.sort(f.ballz,f.frame,4);
 assert.equal(retained.length,2);
 assert.notEqual(retained[0],retained[1]);assert.deepEqual(retained[0],previous);
 assert.equal(retained[1][0x824],0xa5);
});


// Differential check of the validated exchange and shading loops: a decorated
// BallFrameEx over heap Cartesian points takes them. The reference side is
// built the same way, but its heap's bytes method is a pass-through wrapper,
// which keeps the checked loops. Both must leave the same order, shading,
// hysteresis and inverse-map bytes, and fail with the same errors.
import {nativeBallzFrameStorage} from '../../web/petz/native-ballz-storage.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
function sides(z,shared=false){
 const build=fast=>{
  const f=fixture(z,shared),heap=nativeRuntimeMemoryFor(f.frame.field544),frame=nativeBallzFrameStorage(heap.hostServices.allocateNativePetConstruction(0x550));
  frame.field12c=f.frame.field12c;frame.field544=f.frame.field544;f.frame=frame;
  if(!fast){const bytes=heap.bytes;heap.bytes=function(...args){return bytes.apply(this,args);};}
  return f;
 };
 return [build(true),build(false)];
}
const result=(f,run)=>{let error=null;try{run();}catch(e){error=`${e.constructor.name}: ${e.message}`;}
 return {error,order:[...f.ballz.field9a20],shade:[...f.ballz.fielda220],previous:[...f.ballz.fieldaa20],stack:[...f.stack]};};
test('presentation frames sort live point depths and fall back after a pointer override',()=>{
 const z=[1,2,3,4,5,6,7,8],fast=fixture(z),checked=fixture(z);
 const points=fast.frame.field544,heap=nativeRuntimeMemoryFor(points);
 const bytes=heap.registerStaticStorage(new Uint8Array(0x550));
 fast.frame=createNativeBallFrameStorage(bytes);
 heap.bindView(fast.frame,bytes);
 fast.frame.field12c=100;
 fast.frame.field544=points;
 for(const f of [fast,checked])Object.assign(f.ballz.field184,{field878:1,field894:2});
 for(const tolerance of [0,4]){
  const a=countedSort(fast,tolerance),b=countedSort(checked,tolerance);
  assert.equal(a.actual.error,null);
  assert.deepEqual(a.actual,b.actual);
  assert.ok(a.reads<b.reads);
  for(const f of [fast,checked]){
   const p=f.frame.field544;
   new DataView(p.buffer,p.byteOffset,p.byteLength).setInt16(4,100,true);
  }
 }
 let reads=0;
 Object.defineProperty(fast.frame,'field544',{get(){reads++;return points;}});
 fast.api.sort(fast.ballz,fast.frame,0);
 assert.ok(reads>=z.length,'live accessor read for midpoint and every comparison');
});
test('a private presentation slice sorts only its captured points, including at an interior offset',()=>{
 const z=Array.from({length:67},(_,i)=>130-i*2);
 for(const start of [0,12]){
  const f=fixture(z),checked=fixture(z),heap=nativeRuntimeMemoryFor(f.frame.field544);
  const raw=heap.registerStaticStorage(new Uint8Array(z.length*10+32).fill(0xa5));
  const points=heap.bytes(raw,start,z.length*10);
  points.set(f.frame.field544);
  f.frame=createNativeBallFrameStorage(heap.registerStaticStorage(new Uint8Array(0x550)));
  f.frame.field12c=100;f.frame.field544=points;
  const {actual,reads}=countedSort(f,0);
  assert.deepEqual(actual,result(checked,()=>checked.api.sort(checked.ballz,checked.frame,0)));
  assert.equal(reads,z.length);
  // The spare bytes contain another depth, but the draw never supplied that point.
  for(const g of [f,checked])g.ballz.field9a20[z.length-1]=z.length;
  const bad=countedSort(f,0).actual;
  assert.match(bad.error,/RangeError/);
  assert.deepEqual(bad,result(checked,()=>checked.api.sort(checked.ballz,checked.frame,0)));
 }
});
function countedSort(f,tolerance){
 const points=f.frame.field544,read=DataView.prototype.getInt16;
 let reads=0,actual;
 DataView.prototype.getInt16=function(...args){
  if(this.buffer===points.buffer&&this.byteOffset===points.byteOffset&&this.byteLength===points.byteLength)reads++;
  return read.apply(this,args);
 };
 try{actual=result(f,()=>f.api.sort(f.ballz,f.frame,tolerance));}
 finally{DataView.prototype.getInt16=read;}
 return{actual,reads};
}
test('disabled Ballz shading skips private base-ball reads and still checks every extra',()=>{
 const count=67,z=Array(count+2).fill(0);
 for(const shared of [false,true]){
  const [fast,checked]=sides(z,shared);
  for(const f of [fast,checked]){
   f.ballz.field150=count;f.ballz.field10c0=2;
   let extras=0;
   Object.defineProperty(f.ballz,'field9cc',{get(){
    if(++extras===2)throw new Error('second active cell');
    return [0,1];
   }});
  }
  const read=DataView.prototype.getInt32;
  const reads=new Map([[fast.raw.buffer,0],[checked.raw.buffer,0]]);
  let actual,expected;
  try{
   DataView.prototype.getInt32=function(offset,...args){
    if(offset===0x150&&reads.has(this.buffer))reads.set(this.buffer,reads.get(this.buffer)+1);
    return read.call(this,offset,...args);
   };
   actual=result(fast,()=>fast.api.sort(fast.ballz,fast.frame,4));
   expected=result(checked,()=>checked.api.sort(checked.ballz,checked.frame,4));
  }finally{DataView.prototype.getInt32=read;}
  assert.deepEqual(actual,expected);
  assert.match(actual.error,/second active cell/);
  assert.equal(reads.get(checked.raw.buffer),count+3);
  assert.equal(reads.get(fast.raw.buffer),shared?count+3:4);
 }
});
test('four native pet draw orders reread live eye and shading depths without rebuilding their Cartesian views',()=>{
 const actors=Array.from({length:4},()=>sides([0,1,2,3]));
 for(const pair of actors)for(const f of pair){
  Object.assign(f.ballz.field184,{field878:0,field894:3,field874:2,field8a4:0,field8a0:1,field880:3,flag89d:0,flag89e:0});
  f.api.sort(f.ballz,f.frame,4);
  const p=f.frame.field544;
  new DataView(p.buffer,p.byteOffset,p.byteLength).setInt16(4,32,true);
 }
 const Original=globalThis.DataView,pointBuffers=new Set(actors.map(([f])=>f.frame.field544.buffer));
 const expected=actors.map(([,f])=>result(f,()=>f.api.sort(f.ballz,f.frame,4)));
 let views=0;
 try{
  globalThis.DataView=new Proxy(Original,{construct(target,args){
   if(pointBuffers.has(args[0]))views++;
   return Reflect.construct(target,args);
  }});
  for(const [i,[f]] of actors.entries()){
   const actual=result(f,()=>f.api.sort(f.ballz,f.frame,4));
   assert.equal(actual.error,null);assert.deepEqual(actual,expected[i]);
  }
 }finally{globalThis.DataView=Original;}
 assert.equal(views,0);
});
for(const [name,shared,expected] of [
 ['private Ballz depth sort reads a settled 67-ball pose once per ball',false,67],
 ['shared Ballz depth sort rereads each adjacent pair',true,132],
])test(name,()=>{
 const z=Array.from({length:67},(_,i)=>60-i*2),[fast,slow]=sides(z,shared);
 const reference=result(slow,()=>slow.api.sort(slow.ballz,slow.frame,4));
 const {actual,reads}=countedSort(fast,4);
 assert.deepEqual(actual,reference);
 assert.deepEqual(actual.order.slice(0,67),z.map((_,i)=>i));
 assert.equal(reads,expected);
});
test('private dirty Ballz sort skips the settled suffix after the last exchange',()=>{
 for(const kind of ['front pair','reverse','ties']){
  const n=67,z=Array.from({length:n},(_,i)=>kind==='reverse'?i:kind==='ties'?i%4:n-i);
  if(kind==='front pair')[z[0],z[1]]=[z[1],z[0]];
  const [fast,slow]=sides(z),expected=result(slow,()=>slow.api.sort(slow.ballz,slow.frame,0));
  const {actual,reads}=countedSort(fast,0);
  assert.deepEqual(actual,expected,kind);
  if(kind==='front pair')assert.equal(reads,n);
  if(kind==='reverse')assert.equal(reads,(n*(n+1))/2-1);
 }
});
test('private live-tolerance ordering skips unchanged leading pairs in a 67-ball Pig pose',t=>{
 const sources=['DOG.bhd','DOG0.bdt'].map(name=>new URL('../../resources/petz/species/dogz/animations/'+name,import.meta.url));
 if(!sources.every(existsSync)){t.skip('requires the original Dog animation used by Pig');return;}
 const [header,frames]=sources.map(path=>readFileSync(path)),first=header.readUInt32LE(header.readUInt16LE(0));
 const z=Array.from({length:67},(_,i)=>frames.readInt16LE(first+14+i*10+4));
 // Real projected depths with a directed late inversion in the prior draw order.
 const order=z.map((_,i)=>i).sort((a,b)=>z[b]-z[a]);
 const from=order.findLastIndex((id,i)=>i<50&&z[id]-z[order.at(-1)]>4);
 assert.ok(from>=0);const [moved]=order.splice(from,1);order.push(moved);
 const [fast,slow]=sides(z);
 for(const f of [fast,slow])f.ballz.field9a20.set(order);
 const reference=result(slow,()=>slow.api.sort(slow.ballz,slow.frame,4));
 const {actual,reads}=countedSort(fast,4);
 assert.equal(actual.error,null);assert.deepEqual(actual,reference);
 const position=actual.order.indexOf(moved);
 assert.ok(position<66,'native four-unit tolerance exchanges the displaced ball');
 // One full pass, followed by passes starting one pair before the preceding
 // exchange. The final pass still verifies all potentially changed pairs.
 let expected=67;
 for(let k=65;k>=position;k--)expected+=67-Math.max(0,k-1);
 assert.equal(reads,expected);
});
for(const [label,start] of [['frames 0–8',0],['walking action 17 frames 3397–3405',3397]])
test(`consecutive stock Dog frames used by Pig carry native live draw order across eight transitions (${label})`,t=>{
 const asset=path=>new URL('../../resources/petz/'+path,import.meta.url),header=asset('species/dogz/animations/DOG.bhd');
 if(!existsSync(header)){t.skip('requires original Dog animation');return;}
 if(start===3397){
  // Native Dog locomotion slot +8b4(9) maps to action 17. Pig supplies no
  // override. The first DOG action-17 script includes sequence2(3397,3405).
  for(const [path,species] of [['breeds/pigz/Pig/scripts/PG.scp',false],['species/dogz/scripts/DOG.scp',true]]){
   const file=asset(path);if(!existsSync(file)){t.skip('requires original Pig and Dog scripts');return;}
   const script=readFileSync(file),count=script.readUInt32LE(78);
   let row=82;while(row<82+32*count&&script.readUInt32LE(row)!==17)row+=32;
   assert.equal(row<82+32*count,species);
   if(species){
    const body=86+32*count+4*script.readUInt32LE(row+28);
    assert.deepEqual([16,17,18].map(i=>script.readUInt32LE(body+4*i)),[0x40000033,start,start+8]);
   }
  }
 }
 const directory=decodeRawFrameDirectory(readFileSync(header)),group=directory.groupEnds.findIndex(end=>end>start);
 assert.ok(group>=0&&directory.groupEnds[group]>start+8);
 const file=asset(`species/dogz/animations/DOG${group}.bdt`);
 if(!existsSync(file)){t.skip('requires original Dog frame data');return;}
 const data=readFileSync(file),offsets=directory.frameOffsets.slice(start,start+9),n=directory.ballCount;
 assert.equal(offsets.length,9);assert.equal(n,67);assert.equal(directory.fixedFrameHeaderSize,14);
 const depthsAt=base=>Array.from({length:n},(_,i)=>data.readInt16LE(base+14+i*10+4));
 const [fast,checked]=sides(depthsAt(offsets[0]));
 for(const f of [fast,checked])f.api.sort(f.ballz,f.frame,0);
 const counts=[];
 for(const offset of offsets.slice(1)){
  const z=depthsAt(offset),prior=[...checked.ballz.field9a20.slice(0,n)];
  // Before leading pairs were skipped, the validated private path read each
  // depth once per full pass, including the final pass without an exchange.
  let changed,previousReads=0;
  do{
   changed=false;previousReads+=n;
   for(let i=0;i<n-1;i++)if(z[prior[i+1]]-z[prior[i]]>4){
    [prior[i],prior[i+1]]=[prior[i+1],prior[i]];changed=true;
   }
  }while(changed);
  for(const f of [fast,checked]){
   const p=f.frame.field544,d=new DataView(p.buffer,p.byteOffset,p.byteLength);
   for(let i=0;i<n;i++)d.setInt16(i*10+4,z[i],true);
  }
  const expected=result(checked,()=>checked.api.sort(checked.ballz,checked.frame,4));
  const {actual,reads}=countedSort(fast,4);
  assert.equal(actual.error,null);assert.deepEqual(actual,expected);assert.deepEqual(actual.order.slice(0,n),prior);
  assert.ok(reads<=previousReads);counts.push([previousReads,reads]);
 }
 t.diagnostic(`DOG${group} ${label}, previous/current Cartesian depth reads per transition: ${JSON.stringify(counts)}`);
});
test('successive private sorts preserve separated exchanges, ties and tolerance boundaries',()=>{
 const z=[24,21,21,18,15,12,9,6,3,0,-3,-6],pair=sides(z);
 const steps=[
  [4,[[2,12],[8,20]]], // separated inversions on both sides of a tie
  [0,[[4,21],[10,18]]], // dirty pass following the settled pass
  [4,[[1,17],[11,16]]], // a four-unit difference can remain in either order
  [7,[[9,24],[0,6]]],
 ];
 for(const [tolerance,updates] of steps){
  for(const f of pair){
   const p=f.frame.field544,d=new DataView(p.buffer,p.byteOffset,p.byteLength);
   for(const [ball,value] of updates)d.setInt16(ball*10+4,value,true);
  }
  const states=pair.map(f=>result(f,()=>f.api.sort(f.ballz,f.frame,tolerance)));
  assert.equal(states[0].error,null);assert.deepEqual(states[0],states[1]);
 }
});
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
