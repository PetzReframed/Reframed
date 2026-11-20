import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeAreaStorage } from '../../web/petz/native-area-construction.js';
import { createNativeDownloadAreaConstruction, NATIVE_DOWNLOAD_AREA_TABLES as T,
  isNativeAdoptionAreaTable } from '../../web/petz/native-download-area-construction.js';
import { constructNativeAdoptionReference } from '../../web/petz/native-adoption-sprite-construction.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...heap.hostServices, getNativeAreaConstructionScratch: () => new Uint8Array(0x34).fill(0x7d),
    getScriptCallbackGlobals: () => ({ field4fc: 3 }) };
  constructNativeAdoptionReference(heap, heap.registerStaticStorage(new Uint8Array(16)), world);
  return { heap, world, api: createNativeDownloadAreaConstruction(world) };
}
test('DownloadArea constructs real Area base and displaced head, embedded SoundAble and Banner vector', () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(0xc78), area = f.api.construct(raw);
  assert.equal(castNativeStartupArea(area,{}),area); assert.equal(area.field0, T.root); assert.equal(area.field4, T.vb);
  assert.equal(area.fieldc6c.field0, T.head); assert.equal(area.fieldc6c.field4, area.fieldc6c);
  assert.equal(area.fieldae8.field0, T.download); assert.equal(area.fieldae8.field4, null);
  assert.equal(area.fieldae8.field8, 100); assert.equal(area.fieldc18.field0, T.banner);
  assert.equal(f.heap.bytes(area.fieldc1c).length, 1); assert.equal(area.fieldc1c[0], 0);
  assert.equal(area.fieldc20, 0); assert.equal(area.fieldc24, 0);
  assert.equal(area.field66c, 31); assert.equal(area.field674, 0);
  assert.equal(area.fieldc30, 1); assert.equal(area.fieldc34, 2); assert.equal(area.fieldc44, 5); assert.equal(area.fieldc5c, 3);
  assert.equal(raw[0xb15], 0xa5); //unwritten SoundAble padding
  assert.equal(f.heap.stackDiagnostics().frames, 0);
});
test('ENV derived Area uses explicit0xc84 layout and opaque module-owned tables', () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(0xc84);
  const module = { container: 'Area/Adoption Center.env', sha256: '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6' };
  const area = f.api.constructAdoption(raw, module);
  assert.equal(area.field0.rva, 0x5cc0); assert.equal(area.field0.address, undefined);
  assert.equal(isNativeAdoptionAreaTable(area.field0), true);
  assert.equal(castNativeStartupArea(area,{}),area);assert.throws(()=>castNativeStartupArea({field0:{module,rva:0x5cc0}},{}),/unknown Host RTTI/);
  assert.equal(isNativeAdoptionAreaTable({ module, rva: 0x5cc0 }), false);
  assert.equal(area.fieldc78.field0.rva, 0x5c94); assert.equal(area.fieldc78.field4, area.fieldc78);
  assert.equal(area.fieldc74, null); assert.equal(f.world.global66aacc, null);
  for (const offset of [0x694,0x6a9,0x9bc,0x9bd]) assert.equal(raw[offset], 1);
});
test('ordinary Area storage never infers derived layout from allocation size', () => {
  const f = fixture();
  assert.throws(() => createNativeAreaStorage(f.heap, f.world.allocateNativePetConstruction(0xc78)), /explicit Area layout/);
});
test('PetzNew zero/null failure diagnoses then unwinds completed SoundAble, Area vectors and virtual head', () => {
  for (const failure of [0, null]) {
    const f = fixture(), raw = f.world.allocateNativePetConstruction(0xc78), original = f.world.allocateNativePetConstruction;
    const state = {}, events = []; let oneByte = 0;
    f.world.allocateNativePetConstruction = n => n === 1 && ++oneByte === 2 ? failure : original(n);
    f.world.getRawMemoryErrorState = () => state;
    f.world.reportRawMemoryDiagnostic = (...args) => events.push(args);
    assert.throws(() => f.api.construct(raw), error => error.nativeCode === 1 && error.parameter === '0');
    assert.deepEqual(events, [[0x63ac58,0x640a98,0x16f,1]]);
    assert.equal(f.heap.diagnostics().heapAllocations, 1); //caller owns root allocation
    assert.equal(f.heap.stackDiagnostics().frames, 0);
    const area = createNativeAreaStorage(f.heap, raw, 'download');
    assert.equal(area.fieldae8.field0.address, 0x5aa31c);
    assert.equal(area.fieldc6c.field0.address, 0x5a76ac);
    assert.equal(area.fieldc6c.field4, area.fieldc6c);
  }
});
