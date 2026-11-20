import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createNativeLnzClothingDescriptors } from '../../web/petz/native-lnz-clothing-descriptors.js';
import { createNativeLnzClothingConstruction, createNativeLnzClothingStorage } from '../../web/petz/native-lnz-clothing-construction.js';
import { createNativeClothingResourcesFromPayload } from '../../web/petz/native-clothing-resources.js';
import { createNativeResourceModuleRegistry } from '../../web/petz/native-texture-resources.js';
import { createNativeResourceLibrary } from '../../web/petz/native-resource-library.js';
import { createNativeModuleUnloading } from '../../web/petz/native-module-unloading.js';
import { createNativeTextureStorage } from '../../web/petz/native-texture-ownership.js';
import { createNativeTextureDataStorage } from '../../web/petz/native-texture-images.js';
import { createNativeTextureCacheStorage } from '../../web/petz/native-texture-sources.js';

const encode = text => new TextEncoder().encode(`${text}\0`);
function fixture() {
  const owned = new Set(), events = [], shell = { field38: 'C:\\Petz\\Resource' }, module = {};
  const world = {
    allocateNativePetConstruction(size) {
      const bytes = new Uint8Array(size).fill(0xa5);
      const result = size === 28 ? { backing: bytes } : Object.assign(Array.from({ length: size / 4 }, () => ({})), { backing: bytes });
      owned.add(result); events.push(['allocate', size, result]); return result;
    },
    freeNativePetConstruction(value) { assert.ok(owned.delete(value), 'free exact owner once'); events.push(['free', value]); },
    freeNativeResourceLibraryObject(value) { this.freeNativePetConstruction(value); },
    getShlGlobals() { return shell; }, updateInitGasGuage() {},
    loadLibraryA(path) { events.push(['module', path]); return null; },
    getProcAddress() { return {}; }, queueNativeResourceLibraryModule(value) { events.push(['queue', value]); },
    getNativeLnzParserLocale: () => 'C', getNativeLnzTextureLocale: () => 'C',
  };
  const clothing = createNativeLnzClothingConstruction(world), container = createNativeLnzClothingStorage(new Uint8Array(0x218).fill(0x5a));
  container.field0 = world.allocateNativePetConstruction(0); container.field4 = container.field8 = 0;
  container.fieldc = world.allocateNativePetConstruction(0); container.field10 = container.field14 = 0;
  const descriptors = { backing: new Uint8Array(18 * 0xc4) };
  const put = (index, category, filename, resource) => {
    const data = new DataView(descriptors.backing.buffer), at = index * 0xc4;
    data.setInt32(at, category, true); descriptors.backing.set(encode(filename), at + 4); descriptors.backing.set(encode(resource), at + 0x44);
  };
  return { world, clothing, container, descriptors, owned, events, put, module,
    api: createNativeLnzClothingDescriptors(world),
    cleanup() { clothing.destroy(container, 0); assert.equal(owned.size, 0); },
  };
}
test('rebuild clears actual flat then added rows but retains allocations, capacities and mask bytes', () => {
  const f = fixture(); f.clothing.resizeVector(f.container, 0, 'flat', 1); f.clothing.resizeVector(f.container, 12, 'added', 1);
  const flat = f.container.field0, added = f.container.fieldc, mask = f.container.field18.slice();
  f.events.length = 0;
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), true);
  assert.deepEqual([f.container.field4, f.container.field10], [0, 0]);
  assert.equal(f.container.field0, flat); assert.equal(f.container.fieldc, added);
  assert.deepEqual([f.container.field8, f.container.field14], [1, 1]); assert.deepEqual(f.container.field18, mask);
  assert.equal(f.events.some(event => event[0] === 'module'), false); f.cleanup();
});
test('slot zero is ignored and both strings must be nonempty; failed enabled slots do not stop later slots', () => {
  const f = fixture(); f.put(0, 8, 'ignored.clo', 'ignored.clz'); f.put(1, 8, '', 'resource.clz'); f.put(2, 8, 'module.clo', '');
  f.put(3, 8, 'Clothes\\first.clo', 'first.clz'); f.put(17, 8, 'Clothes\\last.clo', 'last.clz');
  assert.equal(f.api.rebuild(f.container, f.descriptors, 2), false);
  assert.deepEqual(f.events.filter(event => event[0] === 'module').map(event => event[1]), ['C:\\Petz\\Resource\\Clothes\\first.clo', 'C:\\Petz\\Resource\\Clothes\\last.clo']);
  f.cleanup();
});
test('later descriptor mutations from module callbacks are read live', () => {
  const f = fixture(); f.put(1, 8, 'first.clo', 'first.clz');
  f.world.loadLibraryA = path => { f.events.push(['module', path]); if (path.endsWith('first.clo')) f.put(2, 8, 'second.clo', 'second.clz'); return null; };
  assert.equal(f.api.rebuild(f.container, f.descriptors, 0), false);
  assert.equal(f.events.filter(event => event[0] === 'module').length, 2); f.cleanup();
});
test('descriptor backing failure follows completed clear operations and retains the existing mask', () => {
  const f = fixture(); f.clothing.resizeVector(f.container, 0, 'flat', 1);
  assert.throws(() => f.api.rebuild(f.container, { backing: new Uint8Array(0xc8) }, 1), /backing|bounds/);
  assert.equal(f.container.field4, 0); assert.ok(f.container.field18.every(value => value === 0x5a)); f.cleanup();
});
test('module acquisition survives Small allocation returning null, matching native unreleased handle', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction; f.put(1, 8, 'hat.clo', 'hat.clz');
  f.world.loadLibraryA = () => f.module;
  f.world.allocateNativePetConstruction = size => size === 28 ? null : allocate.call(f.world, size);
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), false);
  assert.equal(f.events.some(event => event[0] === 'queue'), false); f.cleanup();
});
test('module exceptions stop descriptor traversal without invented row-level cleanup', () => {
  const f = fixture(), error = Object.assign(new Error('module'), { nativeCode: 10 }); f.put(1, 8, 'hat.clo', 'hat.clz');
  f.world.loadLibraryA = () => { throw error; };
  assert.throws(() => f.api.rebuild(f.container, f.descriptors, 1), value => value === error); f.cleanup();
});

function rowsFixture() {
  const f = fixture(); f.put(1, 8, 'Clothes\\hat.clo', 'hat.CLZ');
  f.world.loadLibraryA = () => f.module;
  f.world.reloadNativeClothingSections = (section, name, seed, library, text) => {
    assert.equal(String.fromCharCode(...name.subarray(0, name.indexOf(0))), 'hat.CLZ');
    assert.equal(seed, 2); assert.equal(library.field10, f.module); assert.equal(text, null);
    const rows = ['Hat', 'end', '100 100 100', '-24 1 2 3 15 25 0 -1 0 10 -1', 'end', 'end', 'end'];
    const storage = f.world.allocateNativePetConstruction(rows.length * 4);
    //28-byte malloc is a Small library object in this explicit fixture;
    // section line storage supplies its real pointer array independently.
    const lines = Object.assign(rows.map(encode), { backing: storage.backing });
    f.owned.delete(storage); f.owned.add(lines);
    section.field17c.field0[0] = { field0: encode('[Add Clothing]'), field4: lines, field8: rows.length, fieldc: rows.length, field10: 0 };
    section.field17c.field4 = 1;
    return 0;
  };
  return f;
}
test('descriptor resolves a genuine typed row, deep-copies it into the container, then deletes library before source clone', () => {
  const f = rowsFixture();
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), true);
  assert.deepEqual([f.container.field4, f.container.field10], [0, 1]);
  const row = f.clothing.vectorEntry(f.container, 12, 'added', 0);
  assert.equal(row.field4, 8); assert.equal(row.field104, 1);
  assert.equal(f.clothing.vectorEntry(row, 0x100, 'addBall', 0).field0, -24);
  assert.equal(String.fromCharCode(...row.field8.subarray(0, row.field8.indexOf(0))), 'Clothes\\hat.clo');
  assert.equal(String.fromCharCode(...row.field48.subarray(0, row.field48.indexOf(0))), 'hat.CLZ');
  const queued = f.events.findIndex(event => event[0] === 'queue');
  assert.ok(queued > 0); assert.ok(f.events.slice(queued + 1).filter(event => event[0] === 'free').length >= 5);
  f.cleanup();
});
test('category mismatch consumes and destroys the typed temporary without appending a result', () => {
  const f = rowsFixture(); new DataView(f.descriptors.backing.buffer).setInt32(0xc4, 7, true);
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), false); assert.equal(f.container.field10, 0);
  assert.equal(f.events.filter(event => event[0] === 'queue').length, 1); f.cleanup();
});
test('native typed-loader exception unwinds section/output/temporary but descriptor row retains its acquired library', () => {
  const f = rowsFixture(), failure = Object.assign(new Error('typed loader'), { nativeCode: 77 });
  f.world.loadNativeAddedClothingSection = () => { throw failure; };
  assert.throws(() => f.api.rebuild(f.container, f.descriptors, 1), error => error === failure);
  assert.equal(f.events.some(event => event[0] === 'queue'), false);
  f.clothing.destroy(f.container, 0);
  assert.equal(f.owned.size, 1); assert.equal([...f.owned][0].backing.length, 28);
});
test('null typed copy allocation still appends a null pointer and reports no descriptor success', () => {
  const f = rowsFixture(), allocate = f.world.allocateNativePetConstruction; let roots = 0;
  f.world.allocateNativePetConstruction = function(size) { if (size === 0x128 && ++roots === 2) return null; return allocate.call(this, size); };
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), false);
  assert.equal(f.container.field10, 0); assert.equal(f.events.filter(event => event[0] === 'queue').length, 1); f.cleanup();
});
test('426b30 returns only the first matching clone and preserves the original discarded-clone ownership quirk', () => {
  const f = rowsFixture(); let calls = 0;
  f.world.loadNativeAddedClothingSection = row => { row.field4 = 8; return ++calls <= 2; };
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), true);
  assert.equal(calls, 3); assert.equal(f.container.field10, 1);
  f.clothing.destroy(f.container, 0);
  // The second returned pointer was discarded with the pointer vector.
  assert.deepEqual([...f.owned].map(value => value.backing.length).sort((a, b) => a - b), [0, 0, 0, 0, 0x128]);
});
test('no matching sections skips typed construction and frees each section member exactly once', () => {
  const f = rowsFixture(); f.world.reloadNativeClothingSections = () => 0;
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), false);
  assert.equal(f.events.some(event => event[0] === 'allocate' && event[1] === 0x128), false); f.cleanup();
});
test('completed section destruction is not repeated when its final free throws a native exception', () => {
  const f = rowsFixture(), free = f.world.freeNativePetConstruction, failure = Object.assign(new Error('free resources'), { nativeCode: 22 });
  f.world.reloadNativeClothingSections = () => 0;
  let calls = 0;
  f.world.freeNativePetConstruction = function(allocation) {
    if (allocation.backing.length === 128) { calls++; throw failure; }
    return free.call(this, allocation);
  };
  assert.throws(() => f.api.rebuild(f.container, f.descriptors, 1), error => error === failure);
  assert.equal(calls, 1); assert.equal(f.events.some(event => event[0] === 'queue'), false);
});

test('original saved descriptors load verified modules and CLZ into flat/added containers with real library ownership', async context => {
  const root = fileURLToPath(new URL('../..', import.meta.url)), python = join(root, '.venv', 'Scripts', 'python.exe');
  if (!existsSync(join(root, 'resources', 'petz', 'index.json')) || !existsSync(python)) { context.skip('Imported original resources unavailable'); return; }
  const result = spawnSync(python, ['-c', "import json; from server.petz.import_assets import load_project_assets; from server.petz.native_clothing_resources import native_clothing_catalog,native_clothing_resource_packet; s=load_project_assets(); names=['Argyle Sweater','Bowler Hat']; c=native_clothing_catalog(s)['clothes']; print(json.dumps([native_clothing_resource_packet(s,next(row['id'] for row in c if row['name']==name)) for name in names]))"], { cwd: root, encoding: 'utf8', maxBuffer: 24 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const moduleRegistry = createNativeResourceModuleRegistry(), providers = [];
  for (const payload of JSON.parse(result.stdout)) providers.push(await createNativeClothingResourcesFromPayload({ payload, clothingId: payload.clothingId, moduleRegistry, resourceRoot: 'C:\\Petz\\Resource' }));
  assert.equal(providers[0].modules[1], providers[1].modules[1]);
  const f = fixture(), cache = { field0: null, field4: 0, field8: 0 }, queue = { shutdownFlags: 0 };
  const globalHandles = new Set(), cacheOwners = new Set(); let random = 1, exitHandler;
  const allocate = f.world.allocateNativePetConstruction;
  Object.assign(f.world, providers[0].hostServices, {
    getShlGlobals: () => ({ field38: 'C:\\Petz\\Resource', field518: providers[0].modules[1], field520: null, flag18: 0 }),
    allocateNativePetConstruction(bytes) {
      if (bytes !== 0x144 && bytes !== 0x184) return allocate.call(this, bytes);
      const backing = new Uint8Array(bytes).fill(0xa5), allocation = bytes === 0x144 ? createNativeTextureStorage(backing) : createNativeTextureDataStorage(backing);
      f.owned.add(allocation); return allocation;
    },
    allocateNativeResourceLibraryObject(bytes) { return this.allocateNativePetConstruction(bytes); },
    allocateNativeResourceLibraryPointers(bytes) { return this.allocateNativePetConstruction(bytes); },
    freeNativeResourceLibraryPointers(allocation) { this.freeNativePetConstruction(allocation); },
    getNativeResourceLibraryModuleQueue: () => queue, registerNativeExitHandler(callback) { exitHandler = callback; },
    getNativeTextureCache: () => cache,
    compareNativeTexturePaths(a, b) { const text = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0))); return text(a).toLowerCase().localeCompare(text(b).toLowerCase()); },
    allocateNativeTextureCache(bytes) { const allocation = createNativeTextureCacheStorage(new Uint8Array(bytes)); cacheOwners.add(allocation); return allocation; },
    freeNativeTextureCache(allocation) { assert.ok(cacheOwners.delete(allocation)); },
    globalAlloc(_flags, bytes) { const allocation = { bytes: new Uint8Array(bytes), locks: 0 }; globalHandles.add(allocation); return allocation; },
    globalLock(handle) { assert.ok(globalHandles.has(handle)); handle.locks++; return handle.bytes; },
    globalUnlock(handle) { assert.ok(handle.locks > 0); handle.locks--; },
    globalFree(handle) { assert.equal(handle.locks, 0); assert.ok(globalHandles.delete(handle)); },
    getLastError: () => 0, getNativeLnzSectionTickCount: () => 17,
    getNativeLnzFlatClothingScratch: () => new Uint8Array(0x14c).fill(0x5a),
    getNativeLnzPaintColorScratch: () => new Uint8Array(28).fill(0x6b),
    seedNativeLnzSectionRandom(seed) { random = seed >>> 0; },
    nextNativeLnzSectionRandom() { random = (Math.imul(random, 214013) + 2531011) >>> 0; return (random >>> 16) & 32767; },
    // Explicit image-probe boundary: resource/module and texture ownership
    // remain real; bitmap decoding is covered by the native image suites.
    lockNativeTexturePixels: () => new Uint8Array(1), unlockNativeTexturePixels() {},
  });
  delete f.world.queueNativeResourceLibraryModule;
  const libraries = createNativeResourceLibrary(f.world), unloading = createNativeModuleUnloading(f.world);
  Object.assign(f.world, { getRawMemoryLibrary: value => libraries.clone(value), getRawMemoryLibraryHandles: value => libraries.handles(value), deleteRawMemoryLibrary: value => libraries.deleteLibrary(value, 1) });
  unloading.initialize();
  f.put(1, 1, 'Clothes\\Argyle Sweater.clo', 'CLOT_SWEATERARGILE.CLZ');
  f.put(8, 8, 'Clothes\\Bowler Hat.clo', 'CLOT_HATBOWLER.CLZ');
  assert.equal(f.api.rebuild(f.container, f.descriptors, 1), true);
  assert.deepEqual([f.container.field4, f.container.field10], [1, 1]);
  const flat = f.clothing.vectorEntry(f.container, 0, 'flat', 0), added = f.clothing.vectorEntry(f.container, 12, 'added', 0);
  assert.equal(flat.field4, 1); assert.equal(flat.fielde4, 7);
  assert.deepEqual([added.field4, added.field104, added.field118], [8, 18, 16]);
  assert.equal(flat.fieldc8, null); assert.equal(added.fieldc8, null);
  assert.equal(globalHandles.size, 0);
  f.clothing.destroy(f.container, 0);
  if (cache.field0 !== null) f.world.freeNativeTextureCache(cache.field0);
  unloading.flush(); exitHandler();
  assert.equal(f.owned.size, 0); assert.equal(cacheOwners.size, 0); assert.equal(globalHandles.size, 0);
  for (const provider of providers) { assert.equal(provider.diagnostics().outstandingModules, 0); assert.equal(provider.diagnostics().outstandingLoads, 0); }
});
