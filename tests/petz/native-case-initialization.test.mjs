import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';import {createNativeCaseInitialization} from '../../web/petz/native-case-initialization.js';import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
function setup(base){const heap=base?.heap??createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],world=Object.assign(base?.world??{...heap.hostServices},{nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getNativeCaseInitializationStackBytes:n=>new Uint8Array(n).fill(0xa5),regOpenKeyExA:()=>2}),actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));world.global6658d0=world.allocateNativePetConstruction(0x3000);createNativeOptionStorage(world).initialize(world.global6658d0);world.invokeNativeCaseInitializationVirtual=(a,t,slot,...args)=>{calls.push([t,slot,...args]);if(slot===0x190)a.execution[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];};return{heap,world,actor,calls,api:createNativeCaseInitialization(world)};}
test('Case initialization captures root before LoadInfo ID mapping, reloads for adjectives and releases stack on allocation error',()=>{const f=setup(),foreign={address:123},error=Object.assign(Error('allocation'),{nativeCode:5}),allocate=f.world.allocateNativePetConstruction;f.world.mapNativeLoadInfoId=id=>{f.actor.execution.field0=foreign;return id;};f.world.allocateNativePetConstruction=n=>{if(n===0x150)throw error;return allocate(n);};const before=f.heap.diagnostics().heapAllocations;assert.throws(()=>f.api.initialize(f.actor,1000),e=>e===error);assert.equal(f.calls[0][0],NATIVE_CASE_TABLES.root);assert.equal(f.calls[0][1],0x1f4);assert.equal(f.calls[0][3],4);assert.ok(f.calls.slice(1).every(row=>row[0]===foreign));assert.deepEqual(f.calls.slice(1).map(row=>row.slice(2)),[[6,4],[7,8],[8,100],[9,100],[10,70],[22,20]]);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('failed selected skin retries original default and preserves completed Filmstrip on later native error',()=>{const f=setup(),error=Object.assign(Error('skin'),{nativeCode:6}),paths=[];f.world.regOpenKeyExA=(a,b,c,d,h)=>{h.field0=1;return 0;};f.world.regCloseKey=()=>0;f.world.regQueryValueExA=(h,name,z,t,bytes)=>{if(name!=='Case SkinName')return 2;bytes.set(new TextEncoder().encode('\\Skinz\\custom.bmp\0'));return 0;};f.world.loadNativeCaseSkin=(strip,path)=>{paths.push(new TextDecoder().decode(path.subarray(0,path.indexOf(0))));assert.equal(strip,f.actor.execution.field3c24);if(paths.length===1)return false;throw error;};assert.throws(()=>f.api.initialize(f.actor,1000),e=>e===error);assert.deepEqual(paths,['\\Skinz\\custom.bmp','\\Skinz\\default.bmp']);assert.equal(f.heap.bytes(f.actor.execution.field3c24).length,0x150);assert.equal(f.heap.stackDiagnostics().frames,0);});

for(const code of [14,1,6])test(`selected skin native error ${code} only recovers a missing resource`,()=>{
 const f=setup(),missing=Object.assign(Error('selected skin'),{nativeCode:code}),later=Object.assign(Error('default skin'),{nativeCode:5}),paths=[];
 f.world.regOpenKeyExA=(a,b,c,d,h)=>{h.field0=1;return 0;};f.world.regCloseKey=()=>0;
 f.world.regQueryValueExA=(h,name,z,t,bytes)=>{if(name!=='Case SkinName')return 2;bytes.set(new TextEncoder().encode('\\Skinz\\custom.bmp\0'));return 0;};
 const state={code,previousCode:0};f.world.getRawMemoryErrorState=()=>state;
 f.world.loadNativeCaseSkin=(strip,path)=>{paths.push(new TextDecoder().decode(path.subarray(0,path.indexOf(0))));throw paths.length===1?missing:later;};
 assert.throws(()=>f.api.initialize(f.actor,1000),e=>e===(code===14?later:missing));
 assert.deepEqual(paths,code===14?['\\Skinz\\custom.bmp','\\Skinz\\default.bmp']:['\\Skinz\\custom.bmp']);
 if(code===14){assert.equal(state.code,0);assert.equal(state.previousCode,14);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('missing bundled default skin remains a startup error',()=>{
 const f=setup(),error=Object.assign(Error('default skin'),{nativeCode:14}),paths=[];
 f.world.loadNativeCaseSkin=(strip,path)=>{paths.push(new TextDecoder().decode(path.subarray(0,path.indexOf(0))));throw error;};
 assert.throws(()=>f.api.initialize(f.actor,1000),e=>e===error);
 assert.deepEqual(paths,['\\Skinz\\default.bmp']);assert.equal(f.heap.stackDiagnostics().frames,0);
});

import {setupCaseSkin} from './fixtures/case-skin-raster.mjs';
import {createNativeCaseSkinLoading} from '../../web/petz/native-case-skin-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';

test('missing persisted skin releases failed load and builds default frames before startup continues',async()=>{
 const raster=await setupCaseSkin(),f=setup(raster),state={code:0,previousCode:0},later=Object.assign(Error('sound startup'),{nativeCode:5}),diagnostics=[];
 Object.assign(f.world,{
  getShlGlobals:()=>({flag18:1,field38:'C:\\Petz',field518:null,field520:0}),
  getRawMemoryErrorState:()=>state,reportRawMemoryDiagnostic:(...args)=>diagnostics.push(args),
  findResource:()=>null,getLastError:()=>0,
  regOpenKeyExA:(a,b,c,d,h)=>{h.field0=1;return 0;},regCloseKey:()=>0,
  regQueryValueExA:(h,name,z,t,bytes)=>{if(name!=='Case SkinName')return 2;bytes.set(new TextEncoder().encode('\\Skinz\\missing.bmp\0'));return 0;},
  loadNativeCaseSounds:()=>{throw later;}
 });
 // Exercise the actual filesystem/resource failure, then recovery in the caller.
 assert.throws(()=>createNativeCaseSkinLoading(f.world).load(raster.strip,'\\Skinz\\missing.bmp'),error=>error.nativeCode===14);
 assert.equal(f.heap.stackDiagnostics().frames,0);state.code=0;
 assert.throws(()=>f.api.initialize(f.actor,1000),error=>error===later);
 const skin=f.actor.execution.field3c24,frames=createNativeFilmstripFrames(f.world);
 assert.equal(skin.field14c,47);assert.ok(frames.find(skin,'SizeAA')>=0);assert.ok(frames.find(skin,'ToyzA')>=0);
 const path=f.heap.bytes(f.actor).subarray(0x3e48,0x3f4c);
 assert.equal(new TextDecoder().decode(path.subarray(0,path.indexOf(0))),'\\Skinz\\default.bmp');
 assert.equal(state.code,0);assert.equal(state.previousCode,14);
 assert.equal(raster.files.diagnostics().openFiles,0);assert.equal(f.heap.diagnostics().globalAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.ok(diagnostics.some(row=>row.at(-1)===14));
});
