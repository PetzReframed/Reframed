import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeTextureDib} from '../../web/petz/native-texture-dib.js';
import {createNativeWorldBackdrop} from '../../web/petz/native-world-backdrop.js';
import {createNativeSurfaceDestruction} from '../../web/petz/native-surface-destruction.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0x77)}),platform=createBrowserSurfacePlatform(heap),error={};
 const world={...heap.hostServices,...platform.hostServices,getShell:()=>({field298:24}),getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic(){}};
 const info=heap.registerStaticStorage(new Uint8Array(1064)),header=new DataView(info.buffer);header.setUint32(0,40,true);header.setUint16(12,1,true);
 world.global662cb0=info;world.global6626b4=platform.createMemoryContext();
 const renderer=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world),api=createNativeWorldBackdrop(world);
 const bitmap={fieldc:2,field11c:{field0:2,field4:2,field8:24,field20:1,fieldc:Uint8Array.from([1,2,3,4,5,6,11,12,13,14,15,16])}};
 return{heap,world,platform,renderer,api,bitmap,error};
}
test('actual backdrop owns a 24-bit DIB with native row padding and replaces all previous surface owners',()=>{
 const f=fixture(),baseline=f.heap.diagnostics();f.renderer.flag10=0;f.api.set(f.renderer,f.bitmap);
 const old=f.renderer.field4,handle=f.platform.bitmapForSurface(old),pixels=f.platform.bitmapPixels(handle);
 assert.deepEqual([...pixels],[1,2,3,4,5,6,0x77,0x77,11,12,13,14,15,16,0x77,0x77]);assert.equal(f.renderer.flag10,1);
 assert.equal(old.field9c,old.fielda0);assert.equal(old.field8,24);assert.equal(old.field1c,8);
 f.bitmap.field11c.fieldc[0]=91;f.api.set(f.renderer,f.bitmap);
 assert.equal(f.platform.bitmapPixels(f.platform.bitmapForSurface(f.renderer.field4))[0],91);
 assert.throws(()=>f.heap.bytes(old),/not been freed/);assert.throws(()=>f.platform.bitmapPixels(handle),/live owned bitmap/);assert.equal(f.platform.diagnostics().ownedBitmaps,1);
 f.api.clear(f.renderer);assert.equal(f.renderer.field4,null);assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.platform.diagnostics().ownedBitmaps,0);
});
test('indexed backdrop uses current global BGR palette and preserves original transparent index250 bytes',()=>{
 const f=fixture(),palette=new Uint8Array(1024);palette.set([3,5,7,0],4);palette.set([11,13,17,0],8);f.world.getNativeBitmapDibPalette=()=>palette;
 Object.assign(f.bitmap.field11c,{field8:8,fieldc:Uint8Array.from([1,250,2,1])});f.api.set(f.renderer,f.bitmap);
 const pixels=f.platform.bitmapPixels(f.platform.bitmapForSurface(f.renderer.field4));
 assert.deepEqual([...pixels],[3,5,7,0x77,0x77,0x77,0x77,0x77,11,13,17,3,5,7,0x77,0x77]);f.api.clear(f.renderer);
});
test('an indexed room loaded as an area backdrop keeps its own palette, row order and opaque colours',()=>{
 const f=fixture(),width=3,height=2,offset=54+256*4;
 const bitmap=new Uint8Array(offset+8),header=new DataView(bitmap.buffer);
 bitmap.set([0x42,0x4d]);
 for(const [at,value] of [[2,bitmap.length],[10,offset],[14,40],[18,width],[22,height],[34,8]])header.setUint32(at,value,true);
 header.setUint16(26,1,true);header.setUint16(28,8,true);
 const red=[0,0,192],green=[0,137,0],blue=[233,0,0];
 for(const [index,bgr] of [[1,red],[250,green],[253,blue]])bitmap.set(bgr,54+index*4);
 bitmap.set([250,253,1,0xaa,1,250,253,0xbb],offset);
 const dib=f.bitmap.field11c;dib.fieldc=null;
 // Area activation loads a room BMP with both conversion flags set.
 assert.equal(createNativeTextureDib(f.world).load(dib,bitmap,1,1),true);
 f.api.set(f.renderer,f.bitmap);
 const pixels=f.platform.bitmapPixels(f.platform.bitmapForSurface(f.renderer.field4));
 assert.deepEqual([...pixels],[...green,...blue,...red,0x77,0x77,0x77,...red,...green,...blue,0x77,0x77,0x77]);
 f.api.clear(f.renderer);f.world.freeNativePetConstruction(dib.fieldc);
});
test('native surface constructor failure frees completed vectors and outer owner after retiring previous backdrop',()=>{
 const f=fixture();const baseline=f.heap.diagnostics();f.api.set(f.renderer,f.bitmap);const old=f.renderer.field4,allocate=f.world.allocateNativePetConstruction;let calls=0;
 f.world.allocateNativePetConstruction=n=>++calls===4?null:allocate(n);
 assert.throws(()=>f.api.set(f.renderer,f.bitmap),e=>e.nativeCode===1);
 assert.equal(f.renderer.field4,null);assert.throws(()=>f.heap.bytes(old),/not been freed/);assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.platform.diagnostics().ownedBitmaps,0);
});
test('DIB acquisition failure preserves the newly published owner until explicit cleanup',()=>{
 const f=fixture(),baseline=f.heap.diagnostics();f.renderer.flag10=0;f.world.createDIBSection=()=>null;
 assert.throws(()=>f.api.set(f.renderer,f.bitmap),e=>e.nativeCode===2);assert.equal(f.error.parameter,'CreateDIBSection');
 assert.ok(f.renderer.field4);assert.equal(f.renderer.flag10,0);assert.equal(f.renderer.field4.field14,2);
 f.api.clear(f.renderer);assert.deepEqual(f.heap.diagnostics(),baseline);
});
test('ordinary surface deletion captures DeleteObject, reloads primary handle and releases vectors on native error',()=>{
 const f=fixture();f.api.set(f.renderer,f.bitmap);const s=f.renderer.field4,primary=s.field9c,secondary={kind:'secondary'},replacement={kind:'replacement'},calls=[];
 s.fielda0=secondary;f.world.deleteObject=handle=>{calls.push(handle);if(handle===secondary){s.field9c=replacement;f.world.deleteObject=()=>assert.fail('captured import must be retained');}};
 createNativeSurfaceDestruction(f.world).invoke(s,s.field0,0,0);assert.deepEqual(calls,[secondary,replacement]);assert.equal(s.field0.address,0x5a8a84);assert.equal(s.field9c,null);assert.equal(s.fielda0,null);
 f.platform.hostServices.deleteObject(primary);f.world.freeNativePetConstruction(s);
 const g=fixture();g.api.set(g.renderer,g.bitmap);const owner=g.renderer.field4,bitmapOwner=owner.field9c,before=g.heap.diagnostics().heapAllocations,error=Object.assign(Error('platform'),{nativeCode:23});
 g.world.deleteObject=()=>{throw error;};assert.throws(()=>g.api.clear(g.renderer),e=>e===error);
 assert.equal(g.renderer.field4,owner);assert.equal(owner.field0.address,0x5a8a84);assert.equal(g.heap.diagnostics().heapAllocations,before-8,'native member unwind destroys eight vectors');
 g.platform.hostServices.deleteObject(bitmapOwner);g.world.freeNativePetConstruction(owner);
});
