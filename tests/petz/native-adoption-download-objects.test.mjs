import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionDownloadObjects} from '../../web/petz/native-adoption-download-objects.js';
const module=()=>({container:'Area/Adoption Center.env',sha256:'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},info=world.allocateNativePetConstruction(0x430);return{heap,world,info,api:createNativeAdoptionDownloadObjects(world)};}
test('all four auxiliary selectors construct actual eight-byte XDownload and retain supplied library identity',()=>{
 const f=fixture(),owner=module(),library={};let first;
 for(const selector of [1,2,3,4]){new DataView(f.info.buffer).setUint32(0x308,selector,true);const target=f.api.getSprite(owner,f.info,library);assert.equal(f.heap.bytes(target).length,8);assert.equal(target.field4,library);assert.equal(target.field0.rva,0x6114);assert.equal(target.field0.address,undefined);first??=target.field0;assert.equal(target.field0,first);}
});
test('same RVA in different canonical module owners remains distinct; forged table dispatch stays explicit',()=>{
 const f=fixture();new DataView(f.info.buffer).setUint32(0x308,1,true);
 const a=f.api.getSprite(module(),f.info,null),b=f.api.getSprite(module(),f.info,null);assert.notEqual(a.field0,b.field0);
 const forged={module:a.field0.module,rva:0x6114};a.field0=forged;f.world.invokeUnknownNativeDownloadVirtual=(...args)=>{assert.deepEqual(args,[a,forged,4,f.info,null]);return 7;};assert.equal(f.api.initialize(a,f.info,null),7);
});
test('deleting destructor restores base table, deletes library before clearing pointer and frees only after success',()=>{
 const f=fixture(),library={};new DataView(f.info.buffer).setUint32(0x308,4,true);const target=f.api.getSprite(module(),f.info,library);
 f.world.deleteNativeAdoptionDownloadLibrary=(value,flags)=>{assert.equal(value,library);assert.equal(flags,1);assert.equal(target.field0.address,0x5aa31c);assert.equal(target.field4,library);};
 f.api.destroy(target,1);assert.throws(()=>f.heap.bytes(target),/live|released|freed/);
});
