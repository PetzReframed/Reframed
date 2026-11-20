import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeDownloadAreaConstruction } from '../../web/petz/native-download-area-construction.js';
import { createNativeDownloadAreaLoading } from '../../web/petz/native-download-area-loading.js';
import { createBorrowedNativeResourceLibrary } from '../../web/petz/native-resource-library.js';

function fixture() {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}), module={}, calls=[];
  const world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:0}),
    getNativeDownloadAreaLoadingScratch:()=>heap.registerStackStorage(new Uint8Array(52).fill(0xcd)),
    loadNativeDownloadAreaString:(owner,id,destination,capacity)=>{assert.equal(owner,module);assert.equal(id,1002);assert.equal(capacity,50);destination.set([65,100,112,116,0]);return 4;},
    invokeNativeDownloadAreaLoadingVirtual:(...args)=>calls.push(args)};
  const area=createNativeDownloadAreaConstruction(world).construct(world.allocateNativePetConstruction(0xc78));
  const info=world.allocateNativePetConstruction(0x430); for(let i=0;i<info.length;i++)info[i]=i&255;
  const library=createBorrowedNativeResourceLibrary([module]);
  const text=offset=>{const bytes=heap.bytes(area).subarray(offset);return String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));};
  return {heap,world,area,info,library,module,calls,text,api:createNativeDownloadAreaLoading(world)};
}

test('loading owns only unregistered automatic storage and retains host failure frames',()=>{for(const outcome of ['ok','native','host']){const f=fixture(),error=Object.assign(Error(outcome),outcome==='native'?{nativeCode:7}:{});f.world.getNativeDownloadAreaLoadingScratch=()=>new Uint8Array(52).fill(0xcd);if(outcome!=='ok')f.world.invokeNativeDownloadAreaLoadingVirtual=()=>{throw error;};if(outcome==='ok')f.api.initialize(f.area,f.info,f.library);else assert.throws(()=>f.api.initialize(f.area,f.info,f.library),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,outcome==='host'?1:0);assert.equal(f.area.fieldaec,f.library);}const f=fixture();f.api.initialize(f.area,f.info,f.library);assert.equal(f.heap.stackDiagnostics().frames,1);});
test('DoInitDownload borrows library, copies descriptor and builds enabled native paths before real-init dispatch',()=>{
  const f=fixture();f.heap.bytes(f.area)[0x694]=1;f.heap.bytes(f.area)[0x6a9]=1;
  f.api.initialize(f.area,f.info,f.library);
  assert.equal(f.area.fieldaec,f.library);assert.deepEqual(f.heap.bytes(f.area).subarray(0x228,0x658),f.info);
  assert.equal(f.text(0x6aa),'\\Art\\Sprites\\Area\\Adpt\\Adpt.bmp');
  assert.equal(f.text(0x7ae),'\\Art\\Sprites\\Area\\Adpt\\Adptn.bmp');
  assert.equal(f.text(0x8b2),'\\Art\\Sprites\\Area\\Adpt\\Adptr.bmp');
  assert.deepEqual(f.calls,[[f.area,f.area.field0,0x30]]);
});
test('missing name and disabled variants retain untouched storage, using live null-library fallback',()=>{
  const f=fixture();f.world.global663324=[f.module];f.heap.bytes(f.area)[0x694]=0;f.heap.bytes(f.area)[0x6a9]=0;
  const before=f.heap.bytes(f.area).slice(0x7ae,0x9b6);
  f.world.loadNativeDownloadAreaString=()=>0;
  f.api.initialize(f.area,f.info,null);
  assert.equal(f.text(0x6aa),'\\Art\\Sprites\\Area\\\\.bmp');
  assert.deepEqual(f.heap.bytes(f.area).subarray(0x7ae,0x9b6),before);
});
test('forward DWORD descriptor copy preserves overlapping native source behavior',()=>{
  const f=fixture(), bytes=f.heap.bytes(f.area); bytes.set([1,2,3,4],0x224);
  const source=f.heap.bytes(f.area,0x224,0x430);
  f.api.initialize(f.area,source,f.library);
  for(let i=0x228;i<0x658;i+=4)assert.deepEqual([...bytes.subarray(i,i+4)],[1,2,3,4]);
});
test('load string host failure retains borrowed pointer and copied descriptor without later dispatch',()=>{
  const f=fixture(); f.world.loadNativeDownloadAreaString=()=>{throw new Error('missing platform');};
  assert.throws(()=>f.api.initialize(f.area,f.info,f.library),/missing platform/);
  assert.equal(f.area.fieldaec,f.library);assert.deepEqual(f.heap.bytes(f.area).subarray(0x228,0x658),f.info);assert.equal(f.calls.length,0);
});

test('entry captures secondary table while final RealInitArea dispatch reloads root after the string callback',()=>{
  const f=fixture(), captured=f.area.fieldae8.field0, root={}, changedSecondary={};
  const original=f.world.loadNativeDownloadAreaString;
  f.world.loadNativeDownloadAreaString=(...args)=>{f.area.field0=root;f.area.fieldae8.field0=changedSecondary;return original(...args);};
  f.api.initialize(f.area,f.info,f.library);
  assert.deepEqual(f.calls,[[f.area,root,0x30]]);
  assert.notEqual(captured,changedSecondary);
  f.world.invokeUnknownNativeDownloadVirtual=(...args)=>{assert.deepEqual(args,[f.area.fieldae8,changedSecondary,4,f.info,f.library]);return 73;};
  assert.equal(f.api.initialize(f.area,f.info,f.library),73);
});
