import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {nativeCircleRows} from '../../web/shared/ball-surface.js';
function fixture(memoryOptions={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5),...memoryOptions}),world={...heap.hostServices};
 const alloc=n=>world.allocateNativePetConstruction(n);world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
 let draws=0;world.nextRandom=()=>{draws++;return (draws*97)&32767;};
 const api=createNativeScreenSurface(world);api.constructGlobals(world.global663328);
 const vectors=createNativeHeapRecordViews(heap,world.global663328);for(let i=0;i<8;i++)vectors.pointers.add(i*12);
 const vector=i=>vectors.record(i*12,12);
 const surface=createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac));surface.field1c=300;
 return {heap,world,api,vector,surface,draws:()=>draws};
}
test('actual tables consume seven CRT samples per entry and expand to shared WORD deltas only once',()=>{
 const f=fixture();f.api.initializeNativeScreenSurface464790(f.surface);assert.equal(f.world.global66561c,1);assert.equal(f.draws(),8385*7);
 const views=createNativeHeapRecordViews(f.heap,f.surface);for(let i=0;i<8;i++)views.pointers.add(0x2c+i*12);
 for(let variant=0;variant<8;variant++){
  const source=f.heap.bytes(f.vector(variant).field0),v=views.record(0x2c+variant*12,12),b=f.heap.bytes(v.field0),d=new DataView(b.buffer,b.byteOffset,b.length);assert.equal(v.field4,8385);assert.equal(v.field8,8385);
  let k=0;for(let size=1;size<=129;size++)for(let row=1;row<=size;row++,k++){
   const signed=n=>(n<<24)>>24;assert.equal(d.getInt16(k*2,true),row===1?signed(source[k]):signed(source[k])+100-signed(source[k-1]));
  }
 }
 const base=f.heap.bytes(f.vector(0).field0),mask=f.heap.bytes(f.world.global663530);let k=0;
 for(let size=1;size<=129;size++){const start=k,reference=nativeCircleRows(size);for(let row=0;row<size;row++,k++){assert.equal(base[k],reference[row].start,`size ${size}, row ${row}`);assert.equal(base[k],base[start+size-row-1]);assert.equal(mask[k],size-2*base[k]);}}
 f.surface.field1c=303;f.api.initializeNativeScreenSurface464790(f.surface);assert.equal(f.draws(),8385*7);
});
test('surface offsets use the stride and source pointers set by the virtual callback',()=>{
 const f=fixture();
 f.api.initializeNativeScreenSurface464790(f.surface);
 const replacement=f.world.allocateNativePetConstruction(8385);
 replacement.set([255,127,128]);
 f.surface.field0=0x123456;
 f.world.invokeNativeScreenSurfaceVirtual=()=>{
  f.vector(0).field0=replacement;
  return 123120;
 };
 f.api.initializeNativeScreenSurface464790(f.surface);
 const views=createNativeHeapRecordViews(f.heap,f.surface);views.pointers.add(0x2c);
 const result=f.heap.bytes(views.record(0x2c,12).field0);
 const words=new DataView(result.buffer,result.byteOffset,result.byteLength);
 assert.deepEqual([0,2,4].map(i=>words.getInt16(i,true)),[-1,127,-24751]);
 assert.equal(f.draws(),8385*7);
});

test('a short source preserves the completed writes before its first missing row',()=>{
 const f=fixture();
 f.api.initializeNativeScreenSurface464790(f.surface);
 f.vector(1).field0=f.world.allocateNativePetConstruction(1);
 f.heap.bytes(f.vector(1).field0)[0]=45;
 const views=createNativeHeapRecordViews(f.heap,f.surface);
 function words(i){
  const offset=0x2c+i*12;views.pointers.add(offset);
  const b=f.heap.bytes(views.record(offset,12).field0);b.fill(0x55);
  return new DataView(b.buffer,b.byteOffset,b.byteLength);
 }
 const first=words(0),second=words(1),last=words(7);
 assert.throws(()=>f.api.initializeNativeScreenSurface464790(f.surface),RangeError);
 assert.equal(second.getInt16(0,true),45);
 assert.equal(first.getInt16(2,true),f.heap.bytes(f.vector(0).field0)[1]);
 assert.equal(second.getInt16(2,true),0x5555);
 assert.equal(last.getInt16(2,true),0x5555);
});

test('an unknown pointer is resolved only when its row is reached',()=>{
 let calls=0,first;
 const f=fixture({unresolvedPointer:word=>{
  calls++;
  assert.equal(word,0x1234);
  assert.equal(first.getInt16(0,true),0);
  throw new Error('unknown screen table');
 }});
 f.api.initializeNativeScreenSurface464790(f.surface);
 const views=createNativeHeapRecordViews(f.heap,f.surface);views.pointers.add(0x2c);
 const output=f.heap.bytes(views.record(0x2c,12).field0);
 first=new DataView(output.buffer,output.byteOffset,output.byteLength);first.setInt16(0,123,true);
 const header=f.heap.bytes(f.world.global663328);
 new DataView(header.buffer,header.byteOffset,header.byteLength).setUint32(12,0x1234,true);
 assert.throws(()=>f.api.initializeNativeScreenSurface464790(f.surface),/unknown screen table/);
 assert.equal(calls,1);
});

test('a truncated vector header fails after writing the first reachable variant',()=>{
 const f=fixture();
 f.api.initializeNativeScreenSurface464790(f.surface);
 const views=createNativeHeapRecordViews(f.heap,f.surface);views.pointers.add(0x2c);
 const a=f.heap.bytes(views.record(0x2c,12).field0);
 const first=new DataView(a.buffer,a.byteOffset,a.byteLength);first.setInt16(0,123,true);
 f.world.global663328=f.heap.bytes(f.world.global663328,0,12);
 assert.throws(()=>f.api.initializeNativeScreenSurface464790(f.surface),/allocated receiver backing/);
 assert.equal(first.getInt16(0,true),0);
});

test('WORD resize preserves prefix, clears regrowth, frees old allocation and keeps capacity on shrink',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(4);new DataView(raw.buffer,raw.byteOffset,4).setUint32(0,0x1234abcd,true);
 const v={field0:raw,field4:2,field8:2};f.api.resizeWords(v,5);assert.equal(v.field8,5);assert.equal(new DataView(v.field0.buffer,v.field0.byteOffset).getUint32(0,true),0x1234abcd);assert.deepEqual([...v.field0.subarray(4)],Array(6).fill(0));assert.throws(()=>f.heap.bytes(raw),/freed/);
 f.api.resizeWords(v,1);assert.equal(v.field8,5);f.api.resizeWords(v,3);assert.deepEqual([...v.field0.subarray(2,6)],[0,0,0,0]);
});
test('failed allocation leaves capacity changed and old pointer/count live; one-time flag stays clear',()=>{
 const f=fixture(),old=f.vector(0).field0,error={};f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=()=>{};f.world.allocateNativePetConstruction=()=>null;
 assert.throws(()=>f.api.initializeNativeScreenSurface464790(f.surface),e=>e.nativeCode===1);assert.equal(f.world.global66561c,0);assert.equal(f.vector(0).field0,old);assert.equal(f.vector(0).field4,0);assert.equal(f.vector(0).field8,8385);assert.equal(f.draws(),0);
});
