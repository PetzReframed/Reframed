import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeTextureSurfaceVirtuals} from '../../web/petz/native-texture-surface-virtuals.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {createNativeTextureImages,createNativeTextureDataStorage} from '../../web/petz/native-texture-images.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>null},alloc=world.allocateNativePetConstruction,texture=createNativeTextureStorage(alloc(0x144));texture.field0=NATIVE_TEXTURE_VTABLE;return {heap,world,texture,alloc,api:createNativeTextureSurfaceVirtuals(world)};}
test('canonical texture virtuals use actual cold variant pixels and balanced XMemory leases',()=>{
 const f=fixture();Object.assign(f.texture,{field8:0,fieldc:7,field10:1,field14:7,field13c:0,field140:0,field11c:0,field120:-1});
 const images=createNativeTextureImages(f.world),source=createNativeTextureDataStorage(f.alloc(0x184));images.constructData(source,null,f.texture.field4);f.texture.field134=source;
 const raw=createNativeRawMemory(f.world);raw.allocate(source.field134,7,2);raw.lock(source.field134,0,0).set([9,10,19,20,149,150,255]);raw.unlock(source.field134);
 const output=f.api.invoke(f.texture,NATIVE_TEXTURE_VTABLE,4);assert.deepEqual([...output],[9,10,12,20,142,150,255]);assert.equal(source.field134.fieldc,0);assert.equal(source.field154[0].fieldc,1);
 f.api.invoke(f.texture,NATIVE_TEXTURE_VTABLE,8);assert.equal(source.field154[0].fieldc,0);assert.equal(f.api.invoke(f.texture,NATIVE_TEXTURE_VTABLE,0x10),7);
});
test('bounds preserves native aliasing stores and dispatch honors captured table',()=>{
 const f=fixture(),raw=f.heap.bytes(f.texture),d=new DataView(raw.buffer,raw.byteOffset,raw.length);[1,2,3,4].forEach((v,i)=>d.setInt32(4+i*4,v,true));
 const out=createNativeHeapRecordViews(f.heap,f.heap.owner(f.texture)).record(8,16);assert.equal(f.api.invoke(f.texture,NATIVE_TEXTURE_VTABLE,0xc,out),out);assert.deepEqual([out.field0,out.field4,out.field8,out.fieldc],[1,1,1,1]);
 const foreign={address:123};f.world.invokeUnknownNativeTextureSurfaceVirtual=(receiver,table,slot)=>{assert.equal(table,foreign);return 91;};assert.equal(f.api.invoke(f.texture,foreign,0x10),91);
});
