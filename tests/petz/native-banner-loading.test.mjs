import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativeBannerLoading } from '../../web/petz/native-banner-loading.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const actor = createNativeActorStorage(heap, heap.hostServices.allocateNativePetConstruction(0x4be4), 'pet');
  const member = actor.execution.field364c, table = { address: 0x5b7de4 };
  member.field0 = table;
  const output = heap.bytes(actor, 0x3650, 12), module = {}, resource = {}, lease = {};
  const shell = { flag18: 0, field38: '', field518: module, field520: 0 };
  const source = new TextEncoder().encode('banner\r\n');
  const error = { code: 0, previousCode: 0, parameter: '' }, diagnostics = [];
  let loads = 0;
  const world = { ...heap.hostServices,
    getShlGlobals: () => shell, updateInitGasGuage() {},
    getNativeBannerLoadScratch: size => new Uint8Array(size).fill(0xa5),
    getRawMemoryErrorState: () => error,
    reportRawMemoryDiagnostic: (...args) => diagnostics.push(args),
    findResource(owner, name, type) {
      assert.equal(owner, module); assert.equal(name, 'BEvent_cat_AC'); assert.equal(type, 'txt'); return resource;
    },
    sizeofResource: () => source.length,
    loadResource() { loads++; return lease; },
    lockResource: () => source,
    freeResource(value) { assert.equal(value, lease); loads--; },
    fopen: () => null,
  };
  const run = () => createNativeBannerLoading(world).loadNativeBreedBanner(actor, member, table,
    '\\PtzFiles\\cat\\ac\\BEvent_cat_AC.txt', output);
  return { heap, actor, member, table, output, world, run, diagnostics, loads: () => loads };
}

test('native TXT loader parses locked copied bytes into the actual actor vector and releases temporary owners', () => {
  const f = fixture(), baseline = f.heap.diagnostics();
  f.world.parseNativeBannerText = (text, vector) => {
    assert.equal(new TextDecoder().decode(text), 'banner\n\0');
    assert.equal(f.heap.diagnostics().globalLocks, 1);
    assert.equal(f.loads(), 0);
    vector.field4 = 3;
    assert.equal(new DataView(f.output.buffer, f.output.byteOffset).getInt32(4, true), 3);
  };
  f.run();
  assert.equal(f.loads(), 0); assert.deepEqual(f.heap.diagnostics(), baseline);
  assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

test('missing banner file logs native diagnostic without clearing or parsing the existing vector', () => {
  const f = fixture(), data = new DataView(f.output.buffer, f.output.byteOffset, 12);
  data.setInt32(4, 2, true);
  f.world.findResource = () => null;
  f.world.parseNativeBannerText = () => assert.fail('missing resource must not parse');
  f.run();
  assert.ok(f.diagnostics.some(args => args[0] === 0x647f68));
  assert.equal(data.getInt32(4, true), 2);
  assert.equal(f.heap.diagnostics().globalAllocations, 0);
  assert.equal(f.heap.stackDiagnostics().frames, 0);
});

test('native parser exception destroys its locked temporary, while a host contract error retains the reached prefix', () => {
  for (const native of [true, false]) {
    const f = fixture(), failure = new Error('parser');
    if (native) failure.nativeCode = 8;
    f.world.parseNativeBannerText = (_text, vector) => { vector.field4 = 1; throw failure; };
    assert.throws(f.run, error => error === failure);
    assert.equal(new DataView(f.output.buffer, f.output.byteOffset).getInt32(4, true), 1);
    assert.equal(f.heap.diagnostics().globalAllocations, native ? 0 : 1);
    assert.equal(f.heap.diagnostics().globalLocks, native ? 0 : 1);
    assert.equal(f.heap.stackDiagnostics().frames, native ? 0 : 1);
  }
});

test('captured loader dispatch reloads live member table for the library virtual', () => {
  const f = fixture(), changed = {};
  f.member.field0 = changed;
  f.world.invokeUnknownNativeBannerVirtual = (actor, member, table, slot) => {
    assert.equal(actor, f.actor); assert.equal(member, f.member); assert.equal(table, changed); assert.equal(slot, 4);
    return null;
  };
  f.world.parseNativeBannerText = () => {};
  f.run();
  assert.equal(f.heap.stackDiagnostics().frames, 0);
});

test('BannerSprite member uses its verified inherited loader and original shared output', () => {
  const f=fixture(),table={address:0x5b605c};f.member.field0=table;
  f.world.parseNativeBannerText=(_text,vector)=>{vector.field4=9;};
  createNativeBannerLoading(f.world).loadNativeBreedBanner(f.actor,f.member,table,
    '\\PtzFiles\\cat\\ac\\BEvent_cat_AC.txt',f.output);
  assert.equal(f.actor.execution.field3654,9);assert.equal(f.loads(),0);
  assert.equal(f.heap.stackDiagnostics().frames,0);
});
