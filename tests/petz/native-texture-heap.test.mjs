import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeTextureOwnership } from '../../web/petz/native-texture-ownership.js';
import { createNativeTextureImages, createNativeTextureDataStorage } from '../../web/petz/native-texture-images.js';
import { createNativeTextureSources, createNativeTextureCacheStorage } from '../../web/petz/native-texture-sources.js';
import { createNativeTextureBitmap, createNativeTextureBitmapStorage } from '../../web/petz/native-texture-bitmap.js';
import { createNativeTextureResourcesFromPayload } from '../../web/petz/native-texture-resources.js';
import { createNativeBitmapPaletteTables } from '../../web/petz/native-texture-codec.js';
import { createHash, webcrypto } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
if (!globalThis.crypto) globalThis.crypto = webcrypto;

const ansi = text => new TextEncoder().encode(`${text}\0`);
const text = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const cache = { field0: null, field4: 0, field8: 0 }, world = { ...heap.hostServices,
    getShlGlobals: () => null, getNativeTextureCache: () => cache,
    freeRawMemoryObject: heap.hostServices.freeNativePetConstruction,
    compareNativeTexturePaths(a, b) { return text(a).toLowerCase().localeCompare(text(b).toLowerCase()); },
  };
  const owners = createNativeTextureOwnership(world);
  const make = (path = 'Coat.bmp') => owners.constructSource(world.allocateNativePetConstruction(0x144), null, ansi(path), 4, 2, 1, -1);
  const clearCache = () => { if (cache.field0) world.freeNativePetConstruction(cache.field0); cache.field0 = null; };
  return { heap, cache, world, owners, make, clearCache };
}
test('raw data, bitmap and cache views preserve bytes, embedded pointers and exact owner identities', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const raw = allocate(0x184), data = createNativeTextureDataStorage(raw);
  assert.equal(data, raw); assert.ok(raw.every(value => value === 0xa5));
  assert.equal(createNativeTextureDataStorage(raw), data);
  const marker = {}; data.field154[2] = marker;
  assert.equal(f.heap.readPointer(raw, 0x15c), marker);
  createNativeTextureImages(f.world).constructData(raw, null, new Uint8Array(0x120));
  assert.equal(f.heap.readPointer(raw, 4), data);
  assert.equal(f.heap.readPointer(raw, 0x13c), null);
  assert.deepEqual([...raw.subarray(0x145, 0x148)], [0xa5, 0xa5, 0xa5]);
  assert.throws(() => f.world.freeNativePetConstruction(data.field134), /base/);
  createNativeTextureImages(f.world).destroyData(data);
  assert.throws(() => data.field180, /freed/);
  const bitmapRaw = allocate(0x150), bitmap = createNativeTextureBitmapStorage(bitmapRaw);
  assert.equal(bitmap, bitmapRaw); assert.ok(bitmapRaw.every(value => value === 0xa5));
  createNativeTextureBitmap(f.world).construct(bitmapRaw, null);
  assert.equal(f.heap.readPointer(bitmapRaw, 0x128), null);
  assert.deepEqual([...bitmapRaw.subarray(0x14c)], [0xa5, 0xa5, 0xa5, 0xa5]);
  createNativeTextureBitmap(f.world).destroy(bitmap);
  const slotsRaw = allocate(32), slots = createNativeTextureCacheStorage(slotsRaw);
  assert.ok(slotsRaw.every(value => value === 0xa5));
  slots[0].field4 = slots[0]; slots[1].field4 = slots[1];
  assert.equal(f.heap.readPointer(slotsRaw, 4), slots[0]);
  assert.equal(f.heap.readPointer(slotsRaw, 20), slots[1]);
  f.world.freeNativePetConstruction(slots);
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});
test('generic heap source construction, shared image copy, weak-cache growth and full cleanup', () => {
  const f = fixture(), a = f.make(), b = f.make('COAT.BMP'), c = f.make('Other.bmp');
  assert.equal(a.field134, b.field134); assert.equal(a.field134.fieldc, 2);
  assert.ok(f.cache.field0 instanceof Uint8Array);
  assert.equal(f.cache.field4, 2); assert.equal(f.cache.field8, 2);
  const slots = f.heap.pointerWords(f.world.allocateNativePetConstruction(4)); slots[0] = null;
  f.owners.copySlot(slots, 0, [a], 0);
  assert.equal(slots[0].field134, a.field134); assert.equal(a.field134.fieldc, 3);
  f.owners.clearSlot(slots, 0); f.world.freeNativePetConstruction(slots);
  f.owners.destroy(a); f.owners.destroy(b); f.owners.destroy(c);
  const cache = createNativeTextureCacheStorage(f.cache.field0);
  assert.ok(cache.every(reference => reference.fieldc === null));
  f.clearCache(); assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});
test('cache allocation failure preserves native publication prefix and allocated source data', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => size === 16 ? null : allocate(size);
  assert.throws(() => f.make(), /cache entry/);
  assert.equal(f.cache.field0, null); assert.equal(f.cache.field4, 1); assert.equal(f.cache.field8, 1);
  assert.equal(f.heap.diagnostics().heapAllocations, 2);
});
test('native data constructor failure frees unpublished data but preserves actual source prefix', () => {
  const f = fixture(), failure = Object.assign(new Error('library clone'), { nativeCode: 4 });
  let calls = 0;
  f.world.getRawMemoryLibrary = () => { if (++calls === 2) throw failure; return {}; };
  const raw = f.world.allocateNativePetConstruction(0x144);
  assert.throws(() => f.owners.constructSource(raw, {}, ansi('Coat.bmp'), 4, 2, 1, -1), error => error === failure);
  assert.equal(f.heap.diagnostics().heapAllocations, 1);
  assert.equal(f.cache.field4, 0);
  f.world.freeNativePetConstruction(raw);
});
test('null image allocation creates the original weak null cache entry without replacement pixels', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => size === 0x184 ? null : allocate(size);
  const texture = f.make();
  assert.equal(texture.field134, null);
  assert.equal(createNativeTextureCacheStorage(f.cache.field0)[0].fieldc, null);
  assert.equal(f.cache.field4, 1);
  f.owners.destroy(texture); f.clearCache();
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
});

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function verifyPixels(payload, name, applicationPalette = null) {
  const provider = await createNativeTextureResourcesFromPayload({ payload, breedId: payload.breedId });
  const resource = payload.modules.flatMap(module => module.resources).find(resource => resource.name.toUpperCase() === name);
  const input = Uint8Array.from(Buffer.from(resource.encoded, 'base64'));
  const header = new DataView(input.buffer), width = header.getInt32(18, true), height = header.getInt32(22, true);
  assert.equal(header.getUint16(28, true), 8); assert.equal(header.getUint32(30, true), 0);
  const stride = (width + 3) & ~3, sourcePalette = input.slice(54, 1078), palette = applicationPalette ?? sourcePalette, tables = createNativeBitmapPaletteTables(palette);
  const f = fixture(), state = { code: 0, parameter: '', previousCode: 0 };
  Object.assign(f.world, provider.hostServices, {
    getShlGlobals: () => ({ flag18: 0, field518: provider.modules[2], field52c: 0, field520: 0 }),
    updateInitGasGuage() {}, reportRawMemoryDiagnostic() {}, getRawMemoryErrorState: () => state,
    getNativeBitmapDibPalette: () => palette,
    getNativeBitmapPaletteLookup: () => tables.lookup, getNativeBitmapColorMap: () => tables.colorMap,
  });
  const texture = f.owners.constructSource(f.world.allocateNativePetConstruction(0x144), provider.library, ansi(`${name}.bmp`), width, height, 1, -1);
  const pixels = f.owners.lockPixels(texture), expected = new Uint8Array(stride * height);
  const start = header.getUint32(10, true);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = input[start + (height - 1 - y) * stride + x];
    if (applicationPalette) { assert.ok(index >= 50 && index <= 109); assert.deepEqual(sourcePalette.subarray(index * 4, index * 4 + 3), palette.subarray(index * 4, index * 4 + 3)); }
    const quantized = ((palette[index * 4] & 0xf0) << 4) | (palette[index * 4 + 1] & 0xf0) | (palette[index * 4 + 2] >>> 4);
    expected[y * stride + x] = index === 0 || index === 255 ? tables.lookup[quantized] : index;
  }
  assert.deepEqual(pixels, expected);
  f.owners.unlockPixels(texture);
  const source = texture.field134;
  // A real palette variant allocates another XMemory owner and global handle.
  texture.field13c = 4; texture.field140 = 0;
  const variant = f.owners.lockPixels(texture);
  assert.equal(variant.length, expected.length);
  for (let i = 0; i < variant.length; i++) assert.equal(variant[i], expected[i] >= 10 && expected[i] < 150 ? 10 + (expected[i] - 10) % 10 : expected[i]);
  const variantOwner = source.field154[4];
  assert.equal(f.heap.readPointer(source, 0x164), variantOwner);
  f.owners.unlockPixels(texture);
  f.owners.destroy(texture); f.clearCache();
  assert.equal(f.heap.diagnostics().allocatedBytes, 0);
  assert.equal(f.heap.diagnostics().globalAllocations, 0);
  assert.equal(provider.diagnostics().outstandingLibraries, 0);
  assert.equal(provider.diagnostics().outstandingLoads, 0);
}
test('verified resource provider feeds actual indexed decoding, palette variant and shared-heap cleanup', async () => {
  const bytes = new Uint8Array(1086), data = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  for (const [offset, value] of [[2, 1086], [10, 1078], [14, 40], [18, 4], [22, 2], [34, 8], [46, 256]]) data.setUint32(offset, value, true);
  data.setUint16(26, 1, true); data.setUint16(28, 8, true);
  for (let i = 0; i < 256; i++) bytes.set([i, i, i, 0], 54 + i * 4);
  bytes.set([10, 11, 12, 13, 14, 15, 16, 17], 1078);
  const breedId = `cat-${hash('heap.cat').slice(0, 16)}`;
  const payload = { version: 1, scope: 'breed-texture-list', breedId, species: 'cat',
    textures: [{ index: 0, name: 'COAT', type: 'BMP', mode: 1 }],
    modules: ['Catz/Heap.cat', 'Catz 5 Rez.dll', 'Petz 5 Rez.dll'].map((container, i) => ({ container,
      size: bytes.length + 6, sha256: hash(Buffer.concat([Buffer.from('prefix'), bytes])), resources: i ? [] : [{
        type: 'BMP', name: 'COAT', language: '1033', offset: 6, size: bytes.length, sha256: hash(bytes), encoded: Buffer.from(bytes).toString('base64'),
      }],
    })),
  };
  await verifyPixels(payload, 'COAT');
});
test('original imported Alley Cat HAIR6 pixels decode through the shared heap without allocator layout dispatch', async context => {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const python = process.env.PETZ_TEST_PYTHON ?? join(root, '.venv', 'Scripts', 'python.exe');
  if (!existsSync(join(root, 'resources', 'petz', 'index.json')) || !existsSync(python)) { context.skip('Imported original assets unavailable'); return; }
  const result = spawnSync(python, ['-c', 'import json; from server.petz.import_assets import load_project_assets; from server.petz.native_texture_resources import native_texture_resource_packet; s=load_project_assets(); print(json.dumps(native_texture_resource_packet(s,next(iter(s.breeds)))))'], { cwd: root, encoding: 'utf8', maxBuffer: 24 * 1024 * 1024 });
  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  await verifyPixels(payload, 'HAIR6');
  await context.test('the original Application palette preserves all16384 real coat indices and variant ownership', {skip: !process.env.PETZ_GAME_DIR}, async () => {
    const exe = readFileSync(join(process.env.PETZ_GAME_DIR, 'Petz 5.exe'));
    assert.equal(hash(exe), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');
    const palette = Uint8Array.from(exe.subarray(8233768 + 54, 8233768 + 1078));
    assert.equal(hash(palette), '38d7e3f37a1d86791117f7f8db2e41f8afeb2b85370ce3ea9a6ae0e7f0fcf8ce');
    await verifyPixels(payload, 'HAIR6', palette);
  });
});
