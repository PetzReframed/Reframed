import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeFamilyRoomConstruction,nativeFamilyRoomTables,isNativeFamilyRoomAreaTable,NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
function fixture(){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
  const world={...heap.hostServices,getNativeAreaConstructionScratch:()=>new Uint8Array(0x34).fill(0x7d),getScriptCallbackGlobals:()=>({field4fc:3})};
  const module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256};
  return {heap,world,module,api:createNativeFamilyRoomConstruction(world)};
}
test('Family Room constructs actual DownloadArea ownership with displaced head and original flags',()=>{
  const f=fixture(),raw=f.world.allocateNativePetConstruction(0xc8c),area=f.api.construct(raw,f.module),t=nativeFamilyRoomTables(f.module);
  assert.equal(area.field0,t.root);assert.equal(area.fieldae8.field0,t.download);assert.equal(area.fieldc18.field0,t.banner);
  assert.equal(area.field4,t.vb);assert.equal(area.fieldc80.field0,t.head);
  assert.equal(area.fieldc80.field4,area.fieldc80);assert.equal(area.fieldc80.field8,area.fieldc80);
  for(const offset of [0xc74,0xc78,0xc7c])assert.equal(area[`field${offset.toString(16)}`],null);
  for(const offset of [0x694,0x6a9,0x9bc,0x9bd,0x9be,0x9bf])assert.equal(raw[offset],1);
  assert.equal(area.field66c,31);assert.equal(f.heap.bytes(area.fieldc1c).length,1);
  assert.equal(raw[0xb15],0xa5);assert.equal(f.heap.stackDiagnostics().frames,0);
  const other={...f.module};assert.notEqual(nativeFamilyRoomTables(other).root,t.root);
  assert.equal(t.root.module,f.module);assert.equal(t.root.address,undefined);
  assert.equal(isNativeFamilyRoomAreaTable(t.root),true);assert.equal(isNativeFamilyRoomAreaTable({...t.root}),false);
  assert.throws(()=>nativeFamilyRoomTables({...f.module,sha256:'bad'}),/verified original/);
});
test('Family Room native base failure retires displaced head and retains only caller root allocation',()=>{
  const f=fixture(),raw=f.world.allocateNativePetConstruction(0xc8c),allocate=f.world.allocateNativePetConstruction;
  let ones=0;const state={};
  f.world.allocateNativePetConstruction=n=>n===1&&++ones===2?null:allocate(n);
  f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=()=>{};
  assert.throws(()=>f.api.construct(raw,f.module),e=>e.nativeCode===1);
  const area=createNativeAreaStorage(f.heap,raw,'familyRoom');
  assert.equal(area.fieldc80.field0.address,0x5a76ac);assert.equal(area.fieldc80.field4,area.fieldc80);
  assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
