import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativeWorldRenderer,NATIVE_WORLD_RENDERER_VTABLE} from '../../web/petz/native-world-renderer-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),raw=heap.hostServices.allocateNativePetConstruction(0xbc),events=[];const world={allocateNativePetConstruction:n=>{events.push(['allocate',n]);return heap.hostServices.allocateNativePetConstruction(n);},freeNativePetConstruction:p=>{events.push(['free',heap.bytes(p).length]);heap.hostServices.freeNativePetConstruction(p);}};return{heap,raw,world,events};}
test('real renderer ctor owns six allocations and preserves untouched padding and third bounds',()=>{
 const f=fixture(),r=constructNativeWorldRenderer(f.raw,f.world),d=new DataView(f.heap.bytes(f.raw).buffer);
 assert.equal(r.field0,NATIVE_WORLD_RENDERER_VTABLE);assert.deepEqual([r.field4,r.field8,r.fieldc],[null,null,null]);
 assert.deepEqual(f.events.map(e=>e[1]),[800,200,800,200,800,200]);
 for(const offset of [0x14,0x48,0x7c]){const region=r[`field${offset.toString(16)}`];assert.equal(region.field8,50);assert.equal(region.field14,50);assert.equal(region.field18,2000);assert.equal(region.field2c,null);assert.equal(region.field30,-1);assert.equal(f.heap.bytes(region.field0).length,800);assert.equal(f.heap.bytes(region.fieldc).length,200);assert.ok(f.heap.bytes(region.field0).every(b=>b===0));assert.ok(f.heap.bytes(region.fieldc).every(b=>b===0));}
 assert.equal(d.getInt32(0x14+0x1c,true),0);assert.equal(d.getInt32(0x48+0x1c,true),0);assert.equal(d.getUint32(0x7c+0x1c,true),0xa5a5a5a5);
 assert.equal(d.getUint8(0x12),0xa5);assert.equal(d.getUint8(0xb5),0xa5);assert.equal(d.getFloat32(0xb8,true),1);assert.equal(r.fieldb0,244);
});
test('each native allocation exception unwinds exactly constructed region owners in reverse order',()=>{
 for(let failAt=1;failAt<=6;failAt++){
  const f=fixture(),allocate=f.world.allocateNativePetConstruction;let n=0;const error=Object.assign(new Error('native allocation'),{nativeCode:1});
  f.world.allocateNativePetConstruction=size=>{if(++n===failAt)throw error;return allocate(size);};
  assert.throws(()=>constructNativeWorldRenderer(f.raw,f.world),e=>e===error);
  assert.deepEqual(f.events.filter(e=>e[0]==='free').map(e=>e[1]),[800,200,800,200,800,200].slice(0,failAt-1).reverse());
  assert.equal(f.heap.bytes(f.raw).length,0xbc); //placement constructor never deletes its own allocation
 }
});
test('platform contract failure preserves completed allocations without fabricated native unwind',()=>{
 const f=fixture(),allocate=f.world.allocateNativePetConstruction;let n=0;f.world.allocateNativePetConstruction=size=>{if(++n===4)throw new Error('host missing');return allocate(size);};
 assert.throws(()=>constructNativeWorldRenderer(f.raw,f.world),/host missing/);assert.equal(f.events.filter(e=>e[0]==='free').length,0);
});

test('PetzNew null allocation formats native error before unwinding prior region storage',()=>{
 const f=fixture(),allocate=f.world.allocateNativePetConstruction,state={};let calls=0;
 f.world.allocateNativePetConstruction=n=>++calls===2?null:allocate(n);
 f.world.getRawMemoryErrorState=()=>state;
 f.world.reportRawMemoryDiagnostic=(...args)=>{assert.deepEqual(args,[0x63ac58,0x640a98,0x16f,1]);assert.deepEqual(state,{parameter:'200',code:1});state.code=9;};
 assert.throws(()=>constructNativeWorldRenderer(f.raw,f.world),e=>e.nativeCode===9&&e.parameter==='200');
 assert.deepEqual(f.events,[['allocate',800],['free',800]]);
});
