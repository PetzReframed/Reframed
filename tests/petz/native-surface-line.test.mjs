import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeByteDataView} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeDrawRecordSpan} from '../../web/petz/native-draw-spans.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeSurfaceLine} from '../../web/petz/native-surface-line.js';
import {rasterNativeLine,NativeLineFuzzLookup} from '../../web/shared/line-surface.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},alloc=n=>{const p=world.allocateNativePetConstruction(n);heap.bytes(p).fill(0);return p;},record=(n,pointers=[])=>{const p=alloc(n),v=createNativeHeapRecordViews(heap,p);for(const o of pointers)v.pointers.add(o);return v.record(0,n);};
 const scan=createNativeLineScanlines(world);scan.constructGlobals(alloc(12),alloc(96));
 const surface=record(0xac,[0,0x94]),pixels=alloc(32*96),pen=record(60,[0x10]);surface.field0={address:0x5aa34c};surface.field14=32;surface.field18=32;surface.field1c=96;surface.field94=pixels;
 Object.assign(pen,{field0:0,field4:12,field8:-1,fieldc:0,field10:null,field1c:3,field20:4,field24:8,field28:4,field2c:3,field30:3,field34:-1,field38:-1});
 world.global663388=Uint8Array.from({length:256},(_,i)=>i);world.global662cd8=new Uint8Array(1024);world.global662cd8.set([11,22,33,0],12*4);world.getNativeSurfaceLineStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const api=createNativeSurfaceLine(world);return {heap,world,scan,record,surface,pixels,pen,api,run:()=>api.draw(surface,pen)};
}
test('shared bottom-up24-bit line pixels match existing native polygon raster at zero fuzz',()=>{
 const f=fixture();f.run();const reference=rasterNativeLine({a:{x:4,y:5},b:{x:9,y:5},startRadius:2,endRadius:2,startWidth:1,endWidth:1,color:'#21160b',lookup:new NativeLineFuzzLookup(()=>{throw Error('no RNG');}),viewport:{left:0,top:0,right:32,bottom:32}});
 const expected=new Uint8Array(32*96);for(let y=0;y<reference.height;y++)for(let x=0;x<reference.width;x++){const at=(y*reference.width+x)*4;if(reference.data[at+3])expected.set([11,22,33],(31-(5+reference.offsetY+y))*96+(4+reference.offsetX+x)*3);}
 assert.deepEqual(f.heap.bytes(f.pixels),expected);assert.equal(f.world.global665620,3);
});
// The line routine 4684a0 indexes the colour table (663388) with its whole fill colour, as the circles do: a colour
// outside 0..255 draws the byte the original reads beside the table (native-palette-spans.js nativeColorTableByte), the
// same pixels as an index inside the table that holds that byte.
test('a line whose colour is outside 0..255 draws the byte the original reads beside the colour table',()=>{
 for(const [color,byte] of [[-1,0],[-3,0x20],[-4,0xc1],[256,0]]){
  const draw=(fill,inside)=>{const f=fixture();f.world.global662cd8.set([44,55,66,0],byte*4);if(inside)f.world.global663388[200]=byte;f.pen.field4=fill;f.run();return f.heap.bytes(f.pixels).slice();};
  const outside=draw(color,false);
  assert.deepEqual(outside,draw(200,true),`colour ${color}`);assert.ok(outside.includes(44),`colour ${color}: the line is drawn`);
 }
});
test('a line follows texture replacements at both bounds checks and at unlock',()=>{
 const f=fixture(),textures=[0,1,2].map(()=>f.record(0x144,[0]));
 for(const texture of textures)texture.field0={address:0x123456};
 f.pen.field10=textures[0];
 const events=[],tile=new Uint8Array(1024).fill(12);
 f.world.invokeNativeSurfaceLineVirtual=(receiver,table,slot,out)=>{
  const index=textures.indexOf(receiver);events.push([index,slot]);
  if(events.length<=2)f.pen.field10=textures[events.length];
  if(slot===4){f.pen.field10=textures[0];return tile;}
  if(slot===12){Object.assign(out,{field0:0,field4:0,field8:32,fieldc:32});return out;}
  if(slot===16)return 32;
  assert.equal(slot,8);
 };
 f.run();
 assert.deepEqual(events,[[0,12],[1,12],[2,4],[2,16],[2,12],[2,12],[2,16],[0,8]]);
 assert.ok(f.heap.bytes(f.pixels).some(n=>n===33));
});

test('horizontal body lines update row extrema independently of their pixel length',()=>{
 function paint(endX,reverse){
  const f=fixture(),start=reverse?endX:3,end=reverse?3:endX;
  Object.assign(f.pen,{field1c:start,field24:end});
  const storage=f.world.global663488.buffer,get=DataView.prototype.getInt32;
  let reads=0;
  DataView.prototype.getInt32=function(...args){
   if(this.buffer===storage)reads++;
   return Reflect.apply(get,this,args);
  };
  try{f.run();}finally{DataView.prototype.getInt32=get;}
  const expected=new Uint8Array(32*96);
  for(let y=3;y<=5;y++)for(let x=3;x<=endX;x++)expected.set([11,22,33],(31-y)*96+x*3);
  assert.deepEqual(f.heap.bytes(f.pixels),expected);
  return reads;
 }
 for(const reverse of [false,true])assert.equal(paint(27,reverse),paint(7,reverse));
});

for(const mode of ['shared','delegated'])test('horizontal record raster retains intermediate extrema on '+mode+' rows',t=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(
  mode==='shared'?new SharedArrayBuffer(n):new ArrayBuffer(n))});
 const rows=heap.hostServices.allocateNativePetConstruction(24),view=nativeRuntimeByteDataView(rows);
 const world={global663488:rows,global66348c:3,global663490:3};
 const scan=createNativeLineScanlines(world),writes=[],write=DataView.prototype.setInt32;
 // Observe the shared row through its prototype so the view retains its
 // ordinary shape. The delegated case installs the writer on the view itself.
 t.mock.method(mode==='shared'?DataView.prototype:view,'setInt32',function(at,value,little){
  if(this===view&&at===20)writes.push(value);
  return write.call(this,at,value,little);
 });
 const polygon={field0:2,field4:0,field8:8,fieldc:0,field10:6,field14:2,field18:3,field1c:2,field30:0};
 assert.ok(scan.bounds(polygon));scan.raster(polygon);
 assert.deepEqual([0,8,16].map(at=>[view.getInt32(at,true),view.getInt32(at+4,true)]),[[2,8],[3,7],[3,6]]);
 assert.deepEqual(writes,[-32768,3,4,5,6]);
});

test('solid span lines allocate stack record views only for delegated polygons',t=>{
 const f=fixture(),pixels=f.heap.bytes(f.pixels);
 f.run();
 const expected=pixels.slice();
 assert.ok(expected.some(n=>n===33));
 const allocate=f.world.getNativeSurfaceLineStackBytes,construct=Reflect.construct;
 let stack;
 const records=[];
 f.world.getNativeSurfaceLineStackBytes=size=>(stack=allocate(size));
 t.mock.method(Reflect,'construct',(target,args,newTarget=target)=>{
  const value=construct(target,args,newTarget);
  if(stack&&args[0]?.backing===stack)records.push(value);
  return value;
 });
 pixels.fill(0);f.run();
 assert.deepEqual(pixels,expected);
 assert.deepEqual(records,[]);
 let delegated;
 f.world.drawNativeSurfacePolygon43f670=(surface,polygon,fill,outline)=>{
  assert.equal(surface,f.surface);
  assert.deepEqual([polygon.field0,polygon.field4,fill,outline],[3,5,12,-1]);
  delegated=polygon;
 };
 f.pen.field0=1;
 f.run();
 assert.equal(records.length,1);
 assert.equal(records[0],delegated);
});
test('canonical texture bounds write directly to the line stack and delegated slots receive exact arguments',t=>{
 const f=fixture(),texture=f.record(0x144,[0]),table={address:0x5ab550};
 Object.assign(texture,{field0:table,field4:3,field8:5,fieldc:4,field10:37});
 f.pen.field10=texture;
 const allocate=f.world.getNativeSurfaceLineStackBytes,construct=Reflect.construct,records=[];
 let stack;
 f.world.getNativeSurfaceLineStackBytes=size=>(stack=allocate(size));
 t.mock.method(Reflect,'construct',(target,args,newTarget=target)=>{
  const value=construct(target,args,newTarget);
  if(stack&&args[0]?.backing===stack)records.push(value);
  return value;
 });
 f.run(); // The one-pixel-wide texture rejects the polygon at the first bounds check.
 const bounds=new DataView(stack.buffer,stack.byteOffset+0x74,16);
 assert.deepEqual([0,4,8,12].map(i=>bounds.getInt32(i,true)),[3,5,4,37]);
 assert.ok(f.heap.bytes(f.pixels).every(n=>n===0));
 const directRecords=records.length;
 const slots=[],tile=new Uint8Array(1024).fill(12);
 f.world.invokeNativeTextureSurfaceVirtual=function(receiver,vtable,slot,...args){
  assert.equal(receiver,texture);assert.deepEqual(vtable,table);
  assert.equal(args.length,slot===12?1:0);slots.push(slot);
  if(slot===12){
   assert.ok(records.includes(args[0]),'delegated bounds use the live stack record');
   return Object.assign(args[0],{field0:0,field4:0,field8:32,fieldc:32});
  }
  if(slot===4)return tile;
  if(slot===16)return 32;
  assert.equal(slot,8);
 };
 f.run();
 assert.deepEqual(slots,[12,12,4,16,12,12,16,8]);
 assert.ok(f.heap.bytes(f.pixels).some(n=>n===33));
 assert.equal(directRecords,0);
});
test('ordinary solid and textured surface lines draw without per-line receiver maps',()=>{
 const f=fixture(),texture=f.record(0x144,[0]),tile=new Uint8Array(32*32).fill(12);
 texture.field0={address:0x123456};
 const slots=[];
 f.world.invokeNativeSurfaceLineVirtual=(receiver,table,slot,out)=>{
  assert.equal(receiver,texture);slots.push(slot);
  if(slot===12){Object.assign(out,{field0:0,field4:0,field8:32,fieldc:32});return out;}
  if(slot===4)return tile;
  if(slot===16)return 32;
  assert.equal(slot,8);
 };
 f.run();
 const pixels=f.heap.bytes(f.pixels),expected=pixels.slice();
 assert.ok(expected.some(n=>n===33));
 const OriginalMap=globalThis.Map,allocations=[];
 globalThis.Map=new Proxy(OriginalMap,{construct(target,args,newTarget){
  const caller=new Error().stack.split('\n')[2];
  if(caller?.includes('native-surface-line.js:'))allocations.push(caller.trim());
  return Reflect.construct(target,args,newTarget);
 }});
 try{
  for(const owner of [null,texture,null,texture]){
   pixels.fill(0);f.pen.field10=owner;f.run();
   assert.deepEqual(pixels,expected);
  }
 }finally{globalThis.Map=OriginalMap;}
 assert.deepEqual(slots,[12,12,4,16,12,12,16,8,12,12,4,16,12,12,16,8]);
 assert.deepEqual(allocations,[]);
});
test('surface lines follow replaced scanline storage without rebuilding vector accessors per draw',()=>{
 const f=fixture(),pixels=f.heap.bytes(f.pixels);
 f.run();const expected=pixels.slice();assert.ok(expected.some(n=>n===33));
 const oldRows=f.world.global663488,rows=f.world.allocateNativePetConstruction(1024);
 f.world.global663488=rows;
 oldRows.fill(0x66);rows.fill(0x88);
 const define=Object.defineProperty;
 let vectorFields=0;
 Object.defineProperty=function(receiver,key,descriptor){
  if(typeof descriptor.get==='function'&&typeof descriptor.set==='function'&&
     ['field0','field4','field8'].includes(key)&&!('configurable' in descriptor))vectorFields++;
  return define(receiver,key,descriptor);
 };
 try{for(let i=0;i<2;i++){pixels.fill(0);f.run();assert.deepEqual(pixels,expected);}}
 finally{Object.defineProperty=define;}
 assert.ok(oldRows.every(n=>n===0x66));assert.ok(rows.slice(0,24).some(n=>n!==0x88));
 assert.equal(vectorFields,0);
});
test('scanline passes follow backing changes at row publication and during fuzz generation',()=>{
 for(const useSpan of [false,true]){
  const {heap,world,record,scan}=fixture(),polygon=record(0x34);
  Object.assign(polygon,{field0:2,field4:0,field8:6,fieldc:0,field10:6,field14:1,field18:2,field1c:1,field2c:2,field30:2});
  const initial=world.global663488,edges=world.allocateNativePetConstruction(16),fuzzy=world.allocateNativePetConstruction(16);
  const values=p=>new Int32Array(heap.bytes(p).buffer,heap.bytes(p).byteOffset,4);
  const clear=[32767,-32768,32767,-32768];
  values(edges).set(clear);values(fuzzy).set([10,20,30,40]);
  Object.defineProperty(world,'global665620',{set(height){assert.equal(height,2);world.global663488=edges;}});
  let draws=0;
  world.nextRandom=()=>{world.global663488=fuzzy;return draws++===0?8:0;};
  if(useSpan)scan.rasterAt(nativeDrawRecordSpan(polygon,0x34),0);else scan.raster(polygon);
  assert.equal(draws,2);assert.deepEqual([...values(initial)],clear);
  assert.deepEqual([...values(edges)],[2,6,2,6]);assert.deepEqual([...values(fuzzy)],[11,21,29,39]);
 }
});
test('fuzz draws only on lazy vector growth and reuses previous shared offsets',()=>{
 const f=fixture();f.pen.fieldc=2;let draws=0;f.world.nextRandom=()=>{draws++;return 12;};f.run();assert.equal(draws,3);f.run();assert.equal(draws,3);
 f.pen.field2c=5;f.pen.field30=5;f.run();assert.equal(draws,6);assert.equal(f.world.global66348c,6);
});
test('unsupported texture acquisition remains explicit after scanline writes, before destination pixels',()=>{
 const f=fixture(),texture=f.record(0x144,[0]);texture.field0={address:0x123456};f.pen.field10=texture;
 f.world.invokeNativeSurfaceLineVirtual=(receiver,table,slot,out)=>{assert.equal(receiver,texture);assert.equal(table.address,0x123456);if(slot===0xc){Object.assign(out,{field0:0,field4:0,field8:256,fieldc:256});return out;}throw Error('texture lock');};
 assert.throws(f.run,/texture lock/);assert.equal(f.world.global665620,3);assert.ok(f.heap.bytes(f.pixels).every(n=>n===0));
});


test('embedded native line pen stays in its owner allocation and mutates its actual fuzz cell',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(64);raw.set(f.heap.bytes(f.pen),4);const pen=createNativeHeapRecordViews(f.heap,raw).record(4,60);pen.fieldc=-9;
 f.api.draw(f.surface,pen);assert.equal(new DataView(raw.buffer).getInt32(16,true),0);assert.ok(f.heap.bytes(f.pixels).some(n=>n!==0));
});
for(const [a,b]of [[{x:9,y:5},{x:4,y:5}],[{x:5,y:4},{x:5,y:14}],[{x:5,y:14},{x:5,y:4}],[{x:4,y:5},{x:17,y:18}],[{x:17,y:5},{x:4,y:18}],[{x:1,y:1},{x:19,y:12}]])test(`native scanlines match tapered polygon reference ${a.x},${a.y} to ${b.x},${b.y}`,()=>{
 const f=fixture();Object.assign(f.pen,{field1c:a.x-1,field20:a.y-1,field24:b.x-1,field28:b.y-1,field2c:3,field30:5});f.run();
 const ref=rasterNativeLine({a,b,startRadius:2,endRadius:3,startWidth:1,endWidth:1,color:'#21160b',lookup:new NativeLineFuzzLookup(()=>{throw Error('no RNG');}),viewport:{left:0,top:0,right:32,bottom:32}}),expected=new Uint8Array(32*96);
 for(let y=0;y<ref.height;y++)for(let x=0;x<ref.width;x++)if(ref.data[(y*ref.width+x)*4+3])expected.set([11,22,33],(31-(a.y+ref.offsetY+y))*96+(a.x+ref.offsetX+x)*3);
 assert.deepEqual(f.heap.bytes(f.pixels),expected);
});
test('texture line uses centered indexed rows, selective band shifting and one balanced lease',()=>{
 const f=fixture(),texture=f.record(0x144,[0]),tile=new Uint8Array(1024);texture.field0={address:0x123456};tile.fill(9);f.pen.field10=texture;f.pen.field14=10;f.pen.flag18=1;f.world.global662cd8.set([4,5,6,0],19*4);let locks=0;const events=[];
 f.world.invokeNativeSurfaceLineVirtual=(receiver,table,slot,out)=>{events.push(slot);if(slot===0xc){Object.assign(out,{field0:0,field4:0,field8:32,fieldc:32});return out;}if(slot===4){locks++;return tile;}if(slot===0x10)return 32;if(slot===8){locks--;return;}assert.fail('unexpected slot');};f.run();
 assert.equal(locks,0);assert.deepEqual(events,[12,12,4,16,12,12,16,8]);assert.deepEqual([...new Set(f.heap.bytes(f.pixels))].sort((a,b)=>a-b),[0,4,5,6]);
});
test('failed scanline growth publishes native capacity first without replacing old storage or count',()=>{
 const f=fixture(),polygon=f.record(52);Object.assign(polygon,{field0:0,field4:0,field8:3,fieldc:0,field10:3,field14:128,field18:0,field1c:128,field30:0});f.scan.bounds(polygon);const old=f.world.global663488,error={};
 f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.scan.raster(polygon),e=>e.nativeCode===1);assert.equal(f.world.global663490,256);assert.equal(f.world.global66348c,0);assert.equal(f.world.global663488,old);
});

test('fuzzy scanlines reuse one pointer layout across record and span draws',()=>{
 const {world,record,scan}=fixture(),polygon=record(0x34);
 Object.assign(polygon,{field0:2,field4:0,field8:6,fieldc:0,field10:6,field14:1,field18:2,field1c:1,field2c:2,field30:2});
 const span=nativeDrawRecordSpan(polygon,0x34);
 let samples=0;world.nextRandom=()=>{samples++;return 4;};
 const original=WeakMap.prototype.get,layouts=[];
 WeakMap.prototype.get=function(key){
  if(Array.isArray(key)&&Object.isFrozen(key)&&key.length===1&&key[0]===0)layouts.push(key);
  return original.call(this,key);
 };
 try{scan.raster(polygon);scan.rasterAt(span,0);scan.raster(polygon);}
 finally{WeakMap.prototype.get=original;}
 assert.ok(layouts.length>=3);
 assert.equal(new Set(layouts).size,1);
 assert.equal(samples,2);
 assert.deepEqual([...new Int32Array(world.global663488.buffer,world.global663488.byteOffset,4)],[2,6,2,6]);
});
