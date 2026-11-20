import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeSurfacePlatform} from '../../web/petz/native-surface-platform.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},s=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac)),info=world.allocateNativePetConstruction(1064),shell={field298:24};world.global662cb0=info;world.global6626b0={compatibleDC:true};world.global6626b4={dibDC:true};world.getShell=()=>shell;s.field14=13;s.field18=7;s.field8=24;const ops=createNativeSurfacePlatform(world);return{heap,world,s,info,shell,d:new DataView(heap.bytes(info).buffer),run:(b,c)=>ops.initializeNativeSurfacePlatform43d970(s,0,b,c)};}
test('compatible bitmap uses actual returned handle and native zero pixel-pointer path',()=>{
 const f=fixture(),handle={bitmap:true};f.world.createCompatibleBitmap=(dc,w,h)=>{assert.equal(dc,f.world.global6626b0);assert.deepEqual([w,h],[13,7]);return handle;};
 f.run(0,0);assert.equal(f.s.field9c,handle);assert.equal(f.s.fielda0,null);assert.equal(f.s.field94,null);assert.equal(f.s.field1c,40);assert.equal(f.d.getInt32(8,true),7);
});
test('DIB branch writes real pixel pointer and uses captured provider for secondary format',()=>{
 const f=fixture(),calls=[],pixels1={},pixels2={},first={},second={};f.s.field8=8;
 const callback=(dc,info,usage,out,section,offset)=>{
  assert.equal(info,f.info);assert.deepEqual([usage,section,offset],[0,null,0]);calls.push(f.d.getUint16(14,true));out.field0=calls.length===1?pixels1:pixels2;
  f.world.createDIBSection=()=>{throw new Error('wrong reloaded import');};return calls.length===1?first:second;
 };f.world.createDIBSection=callback;f.run(1,1);
 assert.deepEqual(calls,[8,24]);assert.equal(f.s.field94,pixels1);assert.equal(f.s.field98,pixels2);assert.equal(f.s.field9c,first);assert.equal(f.s.fielda0,second);assert.equal(f.s.field1c,40);
});
test('failed first DIB records native error after GetLastError and preserves stores without invented cleanup',()=>{
 const f=fixture(),events=[],state={};f.s.field1c=99;
 f.world.createDIBSection=()=>null;f.world.getLastError=()=>events.push('lastError');f.world.getRawMemoryErrorState=()=>state;
 f.world.reportRawMemoryDiagnostic=(...args)=>{events.push(args);state.code=7;};
 assert.throws(()=>f.run(1,0),e=>e.nativeCode===7&&e.parameter==='CreateDIBSection');
 assert.deepEqual(events,['lastError',[0x63ac58,0x63e49c,0x9c,2]]);assert.equal(f.s.field9c,null);assert.equal(f.s.field1c,99);assert.equal(f.s.field8c,13);
});
test('same format aliases secondary handle and final stride uses callback-mutated BITMAPINFO',()=>{
 const f=fixture(),handle={};f.world.createDIBSection=(dc,info,usage,out)=>{out.field0={pixels:true};f.d.setInt32(4,20,true);return handle;};
 f.run(1,0);assert.equal(f.s.fielda0,handle);assert.equal(f.s.field1c,60);
});
