import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeHighlightCircle} from '../../web/petz/native-highlight-circle.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeHighlightCircleStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const alloc=n=>world.allocateNativePetConstruction(n),s=createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac)),p=createNativeHeapRecordViews(heap,alloc(96)).record(16,64);
 Object.assign(p,{field20:40,field24:60,field28:168,field2c:188});return {heap,world,s,p,api:createNativeHighlightCircle(world)};
}
test('highlight layers retain native shrinking, grayscale sequence and untouched pen padding',()=>{
 const f=fixture(),seen=[];f.world.drawNativeSurfaceCircle467500=(s,p)=>{
  assert.equal(s,f.s);assert.equal(p.field0,0);assert.equal(p.fieldc,0);assert.equal(p.field1c,-1);assert.equal(p.field10,0);assert.equal(p.field30,0);assert.equal(p.field3c,0);
  assert.deepEqual([...p.backing.subarray(0x19,0x1c)],[0xa5,0xa5,0xa5]);assert.equal(p.field4,p.field8);
  seen.push([p.field20,p.field24,p.field28,p.field2c,p.field4]);
 };
 f.api.draw(f.s,f.p);
 const expected=[[40,60,168,188,244]];let left=40,top=60,extent=128;
 let shift=Math.trunc(extent/10),inset=Math.trunc(extent/5);left+=inset-shift;top+=inset-shift;extent-=2*inset;
 for(const color of [27,20,19,17,14,12,10]){shift=Math.trunc(extent/12);inset=Math.trunc(extent/6);left+=inset-shift;top+=inset-shift;extent-=2*inset;if(extent>1)expected.push([left,top,left+extent,top+extent,color]);}
 assert.deepEqual(seen,expected);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.p.field20,40);assert.equal(f.p.field28,168);
});
test('highlight uses the live nested-dispatch rectangle and retains failure prefixes',()=>{
 const f=fixture(),seen=[];let stack;f.world.getNativeHighlightCircleStackBytes=n=>(stack=new Uint8Array(n).fill(0xa5));
 f.world.drawNativeSurfaceCircle467500=(s,p)=>{seen.push(p.field4);if(seen.length===1){p.field20=1;p.field24=2;p.field28=2;p.field2c=3;}return false;};
 f.api.draw(f.s,f.p);assert.deepEqual(seen,[244]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const error=Object.assign(new Error('native failure'),{nativeCode:2});f.world.drawNativeSurfaceCircle467500=()=>{throw error;};
 assert.throws(()=>f.api.draw(f.s,f.p),e=>e===error);assert.throws(()=>f.heap.bytes(stack),/freed/);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
