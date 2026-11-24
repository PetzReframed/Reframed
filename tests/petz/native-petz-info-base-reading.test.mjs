import test from 'node:test';
import {builtPetBytes,BUILT_PET_REQUIRED} from './native-built-pet-fixture.js';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {NATIVE_PETZ_INFO_VTABLES as T} from '../../web/petz/native-petz-info-construction.js';
import {createNativeLoadInfoReading} from '../../web/petz/native-load-info-reading.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetzInfoBaseReading} from '../../web/petz/native-petz-info-base-reading.js';
function fixture(bytes){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xcc)};
 const info=prepareNativePetzInfoStorage(heap,world.allocateNativePetConstruction(0x5bc88)),raw=world.allocateNativePetConstruction(0x18c);
 info.field9b0.field0=raw;for(const t of nativePetzInfoTraits(raw))t.field0=T.trait;
 const stream={bytes,position:0,failed:false},calls=[];
 world.readNativePetSaveStream=(s,out,n)=>{calls.push(n);if(s.failed)return;const available=Math.min(n,s.bytes.length-s.position);out.set(s.bytes.subarray(s.position,s.position+available));s.position+=available;if(available<n)s.failed=true;};
 return{heap,world,info,raw,stream,calls,api:createNativePetzInfoBaseReading(world)};
}
// The save of the built male cat.
const saved=await builtPetBytes('maleCat');
test('base reader restores the native state/traits/appearance of a built male cat without changing save bytes or untouched padding',{skip:saved?false:BUILT_PET_REQUIRED},()=>{
 const bytes=saved.slice(),digest=crypto.createHash('sha256').update(bytes).digest('hex');
 assert.ok(bytes.length>0x330);
 const f=fixture(bytes);f.stream=createNativePetSaveInput(bytes);Object.assign(f.world,nativePetSaveInputHostServices);const header=f.world.allocateNativePetConstruction(0x430);Object.assign(f.world,{global66a598:null,global66a59c:0});createNativeLoadInfoReading(f.world).read(header,f.stream);assert.equal(f.stream.position,0x330);assert.deepEqual(header.subarray(0,0x330),bytes.subarray(0,0x330));f.api.readBase(f.info,f.stream);
 assert.equal(f.stream.failed,false);assert.equal(f.heap.bytes(f.info)[5],0xa5);assert.equal(f.heap.bytes(f.info)[0x20],0xa5);
 assert.deepEqual(f.heap.bytes(f.info,0x50,0x960),bytes.subarray(0x330+83,0x330+83+0x960));
 for(let i=0;i<9;i++)assert.equal(nativePetzInfoTraits(f.raw)[i].field4,new DataView(bytes.buffer).getInt32(0x330+83+0x960+i*4,true));
 assert.equal(f.stream.position,0x330+83+0x960+36+4+1+1+4+4+512+4+60+4+2048);
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),digest);
 assert.ok(bytes.length-f.stream.position>0,'remaining serialized owners retained for the next reader');
});
test('captured base stream callback survives replacement; trait and appearance reads resolve the current callback',()=>{
 const f=fixture(new Uint8Array(4000)),old=f.world.readNativePetSaveStream;let replacementCalls=0,changed=false;
 f.world.readNativePetSaveStream=(s,out,n)=>{old(s,out,n);if(!changed){changed=true;f.world.readNativePetSaveStream=(...args)=>{replacementCalls++;old(...args);};}};
 f.api.readBase(f.info,f.stream);assert.equal(replacementCalls,15);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('appearance signed counts control exact writes and short input preserves prior destination bytes',()=>{
 const bytes=new Uint8Array(18);const d=new DataView(bytes.buffer);bytes[0]=1;bytes[1]=2;d.setInt32(6,-1,true);d.setInt32(10,0,true);d.setInt32(14,-2,true);
 const f=fixture(bytes),appearance=f.heap.bytes(f.info,0x9c0,0xa44);f.api.readAppearance(appearance,f.stream);
 assert.deepEqual(f.calls,[1,1,4,4,4,4]);assert.equal(appearance[8],0xa5);assert.equal(f.stream.position,18);
 const g=fixture(Uint8Array.of(7));g.api.readTrait(nativePetzInfoTraits(g.raw)[0],g.stream);assert.deepEqual([...g.heap.bytes(g.raw,4,4)],[7,0xa5,0xa5,0xa5]);assert.equal(g.stream.failed,true);
});

test('base reader reloads actual trait-array pointer after each trait virtual call',()=>{
 const f=fixture(new Uint8Array(4000)),other=f.world.allocateNativePetConstruction(0x18c);for(const t of nativePetzInfoTraits(other))t.field0=T.trait;
 const old=f.world.readNativePetSaveStream;f.world.readNativePetSaveStream=(s,out,n)=>{old(s,out,n);if(out.buffer===f.raw.buffer&&out.byteOffset===f.raw.byteOffset+4)f.info.field9b0.field0=other;};
 f.api.readBase(f.info,f.stream);assert.equal(nativePetzInfoTraits(f.raw)[0].field4,0);assert.equal(nativePetzInfoTraits(f.raw)[1].field4,-1515870811);assert.equal(nativePetzInfoTraits(other)[0].field4,-1515870811);assert.equal(nativePetzInfoTraits(other)[1].field4,0);assert.equal(nativePetzInfoTraits(other)[8].field4,0);
});
