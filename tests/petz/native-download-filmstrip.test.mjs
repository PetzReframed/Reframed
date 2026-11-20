import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeDownloadFilmstrip} from '../../web/petz/native-download-filmstrip.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],error={code:0,previousCode:0},library={},clone={},strip={field0:{},field4:clone};let allocation;
 const world={...heap.hostServices,getNativeDownloadFilmstripStackBytes:n=>new Uint8Array(n).fill(0xcd),getRawMemoryErrorState:()=>error,
 constructNativeDownloadFilmstrip:(raw,l)=>{allocation=raw;assert.equal(l,library);assert.ok(heap.bytes(raw).every(x=>x===0));events.push('construct');return strip;},
 loadNativeDownloadFilmstrip:(s,p)=>{assert.equal(s,strip);assert.equal(new TextDecoder().decode(p.subarray(0,p.indexOf(0))),'\\Art\\Sprites\\Toyz\\CLOC_C1\\CLOC_C1_Away.spr');events.push('load');},
 deleteNativeDownloadFilmstripLibrary:(l,flags)=>{assert.equal(flags,1);events.push(l===clone?'clone':'input');},
 destroyNativeDownloadFilmstrip:(s,flags)=>{assert.equal(s,strip);assert.equal(flags,1);events.push('destroy');heap.hostServices.freeNativePetConstruction(allocation);},
 };return{heap,world,events,error,library,clone,strip,api:createNativeDownloadFilmstrip(world,heap),allocation:()=>allocation};}
test('GetFilmstrip consumes input library after loaded clone release and retains canonical cast identity',()=>{
 const f=setup(),result=f.api.load('XXXXXXXCLOC_C1',f.library);assert.equal(result,f.strip);assert.equal(result.field4,null);assert.deepEqual(f.events,['construct','load','clone','input']);assert.equal(f.api.cast(result),result);assert.equal(f.api.cast(null),null);assert.equal(f.heap.stackDiagnostics().frames,0);
 result.field0={};assert.throws(()=>f.api.cast(result),/UnknownNativeCaseFilmstripDownload/);f.heap.hostServices.freeNativePetConstruction(f.allocation());
});
test('native load failure destroys published strip, transfers error code and still consumes input owner',()=>{
 const f=setup();f.world.loadNativeDownloadFilmstrip=()=>{f.error.code=7;throw Object.assign(Error('native'),{nativeCode:7});};assert.equal(f.api.load('XXXXXXXCLOC_C1',f.library),null);assert.deepEqual(f.events,['construct','destroy','input']);assert.deepEqual(f.error,{code:0,previousCode:7});assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native constructor failure frees unpublished allocation before input library deletion',()=>{
 const f=setup();f.world.constructNativeDownloadFilmstrip=()=>{f.error.code=8;throw Object.assign(Error('native ctor'),{nativeCode:8});};assert.equal(f.api.load('XXXXXXXCLOC_C1',f.library),null);assert.deepEqual(f.events,['input']);assert.equal(f.error.previousCode,8);assert.equal(f.heap.stackDiagnostics().frames,0);
});
