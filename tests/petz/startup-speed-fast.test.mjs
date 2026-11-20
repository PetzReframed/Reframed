// Startup speed pass: seeded differential checks against the former code
// (*-startup-reference.js). Sound mixer handle arrays are built once per
// mixer; texture payloads decode and hash a shared transported array once
// while it equals its verified copy; fixed providers use their cloned
// transported bytes as the decoded copy; LoadLibrary and DIB conversion skip
// per-byte checks when every access is in bounds. Each case must give the same
// pixels, heap bytes, callbacks, results and failures as the former code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import * as NEW_MIXER from '../../web/petz/native-sound-mixer.js';
import * as OLD_MIXER from './native-sound-mixer-startup-reference.js';
import * as NEW_TEXTURE from '../../web/petz/native-texture-resources.js';
import * as OLD_TEXTURE from './native-texture-resources-startup-reference.js';
import * as NEW_LOADING from '../../web/petz/native-memory-loading.js';
import * as OLD_LOADING from './native-memory-loading-startup-reference.js';
import { NATIVE_RAW_MEMORY_VTABLE } from '../../web/petz/native-raw-memory.js';
import * as NEW_FIXED from '../../web/petz/native-fixed-resources.js';
import * as OLD_FIXED from './native-fixed-resources-startup-reference.js';
import * as NEW_DIB from '../../web/petz/native-texture-dib.js';
import * as OLD_DIB from './native-texture-dib-startup-reference.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto;
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };
const asyncOutcome = async run => { try { return { value: await run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };

// Sound mixer: constructor loops, random handle reads and writes through the
// handle arrays and through raw pointer writes, initialization, stop and
// access after free.
function mixerRun(MIXER, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), events = [];
  const pool = MIXER.createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80 * 0x15c)));
  const g = { field662060: 0, field65b390: 0, field6620b0: null, field662058: null, field662070: {}, field65b4c0: pool };
  const handles = Array.from({ length: 8 }, () => heap.hostServices.allocateNativePetConstruction(4)), id = v => v === null || v === 0 ? v : handles.indexOf(v);
  let failEvent = random() < 0.3 ? int(0, 70) : -1, created = 0;
  const world = { ...heap.hostServices, getNativeSoundMixerGlobals: () => g,
    initializeCriticalSection: () => events.push('ics'), enterCriticalSection: () => events.push('enter'), leaveCriticalSection: () => events.push('leave'),
    createEvent: () => { events.push('event'); return created++ === failEvent ? 0 : handles[int(0, 7)]; },
    setEvent: value => { events.push(['set', id(value)]); return true; },
    waitForMultipleObjects: (count, list) => { events.push(['wait', count, Array.from({ length: 64 }, (_, i) => id(list[i]))]); return random() < 0.5 ? 0x102 : 0; },
    closeHandle: value => { events.push(['close', id(value)]); return true; },
    terminateThread: (thread, code) => { events.push(['terminate', id(thread), code]); return true; },
    coInitialize: () => 0, coCreateInstance: (...args) => { events.push('cocreate'); return 1; },
  };
  const raw = heap.hostServices.allocateNativePetConstruction(0x29c), mixer = MIXER.createNativeSoundMixerStorage(raw), api = MIXER.createNativeSoundMixer(world), log = [];
  for (let i = 0; i < 64; i++) for (const field of ['field98', 'field198']) { const array = mixer[field]; if (!Array.isArray(array) || i >= array.length) throw Error('slots'); array[i] = 0; }
  for (let step = 0; step < 200; step++) {
    const field = random() < 0.5 ? 'field98' : 'field198', at = field === 'field98' ? 0x98 : 0x198, i = int(0, 63), r = random();
    if (r < 0.35) mixer[field][i] = random() < 0.3 ? 0 : handles[int(0, 7)];
    else if (r < 0.55) heap.writePointer(raw, at + i * 4, random() < 0.3 ? null : handles[int(0, 7)]);
    else log.push(id(mixer[field][i]), mixer[field].length);
  }
  log.push(outcome(() => { api.initialize(mixer, {}, 2); return 'initialized'; }));
  mixer.field88 = random() < 0.2 ? 0 : handles[int(0, 7)];
  log.push(outcome(() => { api.stop(mixer); return 'stopped'; }));
  const slots = Array.from({ length: 128 }, (_, i) => id(heap.readPointer(raw, 0x98 + i * 4)));
  const bytes = Array.from(heap.bytes(raw)).map((v, i) => i >= 0x98 && i < 0x298 ? null : v);
  heap.hostServices.freeNativePetConstruction(raw);
  log.push(outcome(() => mixer.field98), outcome(() => mixer.field198[3]));
  return { log, events, bytes, slots };
}
test('sound mixer handle arrays match the former per-read arrays', () => {
  let stops = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const a = mixerRun(NEW_MIXER, seed), b = mixerRun(OLD_MIXER, seed);
    assert.deepEqual(a, b, `seed ${seed}`);
    stops += a.events.filter(e => e[0] === 'close').length;
  }
  assert.ok(stops > 100, `coverage ${stops} closes`);
});
test('sound mixer handle slots read live heap words through one cached array', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), raw = heap.hostServices.allocateNativePetConstruction(0x29c);
  const mixer = NEW_MIXER.createNativeSoundMixerStorage(raw), handle = heap.hostServices.allocateNativePetConstruction(4);
  assert.equal(mixer.field98, mixer.field98); assert.notEqual(mixer.field98, mixer.field198);
  heap.writePointer(raw, 0x198 + 8, handle); assert.equal(mixer.field198[2], handle);
  mixer.field98[63] = handle; assert.equal(heap.readPointer(raw, 0x98 + 252), handle);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => mixer.field98, /freed/); assert.throws(() => mixer.field198, /freed/);
});

// Texture payloads: packets sharing transported arrays, with equal and
// different expected digests and with the shared array changed between packets.
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const breedId = `cat-${sha('test.cat').slice(0, 16)}`;
function bitmap(random) {
  const bytes = new Uint8Array(1086), view = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  for (const [offset, value] of [[2, 1086], [10, 1078], [14, 40], [18, 3], [22, 2], [34, 8], [46, 256]]) view.setUint32(offset, value, true);
  view.setUint16(26, 1, true); view.setUint16(28, 8, true);
  for (let i = 0; i < 256; i++) bytes.set([i, i, i, 0], 54 + i * 4);
  for (let i = 1078; i < 1086; i++) bytes[i] = Math.floor(random() * 256);
  return bytes;
}
async function textureRun(TEXTURE, seed) {
  const random = rng(seed), registry = TEXTURE.createNativeResourceModuleRegistry(), digests = []; let wrong = null;
  const shared = [bitmap(random), bitmap(random), bitmap(random)], own = bitmap(random);
  const sizes = { 0: own.length + 6 }, results = [];
  const original = crypto.subtle.digest.bind(crypto.subtle);
  crypto.subtle.digest = (algorithm, bytes) => { digests.push(bytes.byteLength); return original(algorithm, bytes); };
  try {
    for (let packet = 0; packet < 8; packet++) {
      const resources = [0, 1, 2].map(i => {
        let encoded = shared[i], expected = sha(shared[i]);
        const r = random();
        if (r < 0.08) expected = random() < 0.7 && wrong ? wrong : (wrong = sha(bitmap(random)));
        else if (r < 0.16) encoded = shared[i].slice();
        else if (r < 0.22) { shared[i][random() < 0.5 ? 1080 : 1085] ^= 1; }
        else if (r < 0.26) { shared[i] = bitmap(random); encoded = shared[i]; }
        return { type: 'BMP', name: `T${i}`, language: '1033', offset: 6 + i * 1086, size: r >= 0.26 && r < 0.3 ? encoded.length - 1 : encoded.length, sha256: expected, encoded };
      });
      const payload = { version: 1, scope: 'breed-texture-list', breedId, species: 'cat',
        textures: [0, 1, 2].map(index => ({ index, name: `T${index}`, type: 'BMP', mode: 1 })).concat([{ index: 3, name: 'OWN', type: 'BMP', mode: 1 }]),
        modules: ['Catz/Test.cat', 'Catz 5 Rez.dll', 'Petz 5 Rez.dll'].map((container, index) => ({ container, size: index ? 4000 : sizes[0], sha256: sha(container),
          resources: index === 2 ? resources : index === 0 ? [{ type: 'BMP', name: 'OWN', language: '1033', offset: 6, size: own.length, sha256: sha(own), encoded: own }] : [] })) };
      const result = await asyncOutcome(() => TEXTURE.createNativeTextureResourcesFromPayload({ payload, breedId, moduleRegistry: registry }));
      if (result.error) { results.push(result.error); continue; }
      const provider = result.value, hs = provider.hostServices, rows = [];
      for (const name of ['T0', 'T1', 'T2', 'OWN']) {
        const module = provider.modules[name === 'OWN' ? 0 : 2], resource = hs.findResource(module, name, 'BMP'), handle = hs.loadResource(module, resource);
        rows.push(sha(hs.lockResource(handle))); hs.freeResource(handle);
      }
      results.push(rows);
    }
  } finally { crypto.subtle.digest = original; }
  return { results, digests };
}
test('texture payloads decode and hash each equal shared copy once with the former results', async () => {
  let saved = 0, failures = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const a = await textureRun(NEW_TEXTURE, seed), b = await textureRun(OLD_TEXTURE, seed);
    assert.deepEqual(a.results, b.results, `seed ${seed}`);
    assert.ok(a.digests.length <= b.digests.length);
    saved += b.digests.length - a.digests.length; failures += a.results.filter(r => typeof r === 'string').length;
  }
  assert.ok(saved > 500 && failures > 20, `coverage ${saved} digests saved, ${failures} failures`);
});

// LoadLibrary resource copies: binary and text modes, CR stripping, resources
// shorter than their reported size, short destinations and shared buffers.
function loadingRun(LOADING, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), events = [];
  const length = int(0, 40), arena = new Uint8Array(200);
  for (let i = 0; i < arena.length; i++) arena[i] = random() < 0.2 ? 13 : int(0, 255);
  const sharedBuffer = random() < 0.15, source = arena.subarray(0, length), reported = random() < 0.15 ? length + int(1, 5) : length;
  const shortDestination = random() < 0.15 ? int(1, 4) : 0; const destinationStart = random() < 0.5 ? int(1, 8) : 100;
  const state = { parameter: '', code: 0, previousCode: -1 }, base = {}, own = {};
  const memory = { field0: NATIVE_RAW_MEMORY_VTABLE, field4: null, field8: 0, fieldc: 0, field18: null, field1c: null };
  const world = {
    getShlGlobals: () => ({ flag18: 0, field38: 'Game\\', field518: base, field528: [], field52c: 0, field51c: [], field520: 0 }),
    updateInitGasGuage() {}, getRawMemoryErrorState: () => state,
    reportRawMemoryDiagnostic: (...args) => events.push(['diagnostic', ...args]), getLastError: () => 0,
    getRawMemoryLibraryHandles: () => [own, null],
    findResource: (module, name, type) => module === base ? { bytes: source } : null,
    sizeofResource: () => reported, loadResource: (module, resource) => resource, lockResource: handle => handle.bytes,
    freeResource: () => events.push('free'),
    globalAlloc: (flags, size) => { events.push(['allocate', flags, size]); const n = Math.max(0, size - shortDestination); return { bytes: sharedBuffer ? arena.subarray(destinationStart, destinationStart + Math.min(n, 100)) : new Uint8Array(n).fill(0x7f) }; },
    globalLock: handle => handle.bytes, globalUnlock: () => events.push('unlock'), globalFree: () => events.push('globalFree'),
    fopen: () => null, fseek: () => 0, ftell: () => 0, fread: () => 0, fclose: () => 0,
  };
  const api = LOADING.createNativeMemoryLoading(world), mode = random() < 0.5 ? 'rb' : 'rt';
  const result = outcome(() => api.loadLibrary(memory, 'DATA.BHD', mode, 0));
  return { result, events, arena: Array.from(arena), state: { ...state }, field8: memory.field8, destination: memory.field18?.bytes ? Array.from(memory.field18.bytes) : null };
}
test('LoadLibrary resource copies match the former checked byte loops', () => {
  let copies = 0, failures = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const a = loadingRun(NEW_LOADING, seed), b = loadingRun(OLD_LOADING, seed);
    assert.deepEqual(a, b, `seed ${seed}`);
    if (a.result.value === 0) copies++; else failures++;
  }
  assert.ok(copies > 300 && failures > 30, `coverage ${copies} copies, ${failures} failures`);
});

// Fixed resource providers: transported arrays (shared, offset views, wrong
// sizes and digests) give the same resources and failures, and each resource
// still owns a private exact-size copy.
async function fixedRun(FIXED, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const blobs = Array.from({ length: 4 }, () => Uint8Array.from({ length: int(1, 40) }, () => int(0, 255)));
  const inventory = [0, 1].map(m => ({ container: `M${m}.dll`, size: 4096, sha256: sha(`M${m}`), resources: [0, 1, 2].map(r => {
    const blob = blobs[int(0, 3)];
    return { type: 'BMP', name: `R${m}${r}`, language: '1033', offset: r * 64, size: blob.length, sha256: sha(blob), blob };
  }) }));
  const payload = { version: 1, scope: 'test', modules: inventory.map(row => ({ container: row.container, size: row.size, sha256: row.sha256, resources: row.resources.map(({ blob, ...metadata }) => {
    const r = random();
    let encoded = blob;
    if (r < 0.1) { const wide = new Uint8Array(blob.length + 8); wide.set(blob, 4); encoded = wide.subarray(4, 4 + blob.length); }
    else if (r < 0.15) encoded = Buffer.from(blob).toString('base64');
    else if (r < 0.2) { encoded = blob.slice(); encoded[0] ^= 1; }
    else if (r < 0.23) encoded = Uint8Array.from([...blob, 7]);
    return { ...metadata, encoded };
  }) })) };
  const provider = FIXED.createFixedNativeResourceProvider({ inventory: inventory.map(row => ({ ...row, resources: row.resources.map(({ blob, ...metadata }) => metadata) })), scope: 'test', label: 'Fixed test', endpoint: '/fixed' });
  const result = await asyncOutcome(() => provider.fromPayload({ payload }));
  if (result.error) return result.error;
  for (const blob of blobs) blob.fill(0);
  for (const row of payload.modules) for (const resource of row.resources) if (resource.encoded instanceof Uint8Array) resource.encoded.fill(0);
  const hs = result.value.hostServices, rows = [];
  for (const module of result.value.modules) for (let r = 0; r < 3; r++) {
    const resource = hs.findResource(module, `R${module.container[1]}${r}`, 'BMP'), handle = hs.loadResource(module, resource);
    rows.push(Array.from(hs.lockResource(handle))); hs.freeResource(handle);
  }
  return rows;
}
test('fixed resource providers use each private transported copy once with the former results', async () => {
  let failures = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const a = await fixedRun(NEW_FIXED, seed), b = await fixedRun(OLD_FIXED, seed);
    assert.deepEqual(a, b, `seed ${seed}`);
    if (typeof a === 'string') failures++;
  }
  assert.ok(failures > 30 && failures < 120, `coverage ${failures} failures`);
});

// Texture DIB conversion: 8/16/24/32-bit sources to 24 or 32 bits, short
// inputs, outputs and palettes, and outputs overlapping input or palette.
function dibRun(DIB, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), events = [];
  const arena = Uint8Array.from({ length: 4096 }, () => int(0, 255));
  const rows = int(0, 9), width = int(0, 9), oldBits = [8, 16, 24, 32][int(0, 3)], bits = random() < 0.5 ? 24 : 32;
  const stride = (oldBits * width) >>> 3, inputLength = random() < 0.15 ? int(0, rows * stride) : rows * stride + int(0, 6);
  const overlap = random() < 0.15;
  const input = overlap ? arena.subarray(int(0, 64), int(0, 64) + 400) : Uint8Array.from({ length: inputLength }, () => random() < 0.1 ? 253 : int(0, 255));
  const palette = random() < 0.05 ? null : overlap && random() < 0.5 ? arena.subarray(500, 1524) : Uint8Array.from({ length: random() < 0.15 ? int(0, 1023) : 1024 }, () => int(0, 255));
  const short = random() < 0.15 ? int(1, 8) : 0;
  const world = {
    allocateNativePetConstruction(size) { events.push(['allocate', size]); return overlap ? arena.subarray(int(0, 600), int(0, 600) + Math.max(0, size - short)) : new Uint8Array(Math.max(0, size - short)).fill(0xcc); },
    freeNativePetConstruction(value) { events.push(['free', value === input]); },
    getNativeBitmapDibPalette() { return palette; },
  };
  if (oldBits === 24 && palette && palette.length >= 1016 && !overlap) for (let at = 0; at + 3 <= input.length; at += 3) if (random() < 0.2) input.set(palette.subarray(1012, 1015), at);
  const dib = { field0: rows, field4: width, field8: oldBits, fieldc: input };
  const api = DIB.createNativeTextureDib(world);
  const result = outcome(() => bits === 32 ? api.convert32(dib, palette) : api.convert24(dib, palette));
  return { result, events, arena: Array.from(arena), fields: [dib.field0, dib.field4, dib.field8, dib.field21, dib.field24], output: dib.fieldc instanceof Uint8Array ? Array.from(dib.fieldc) : dib.fieldc };
}
test('texture DIB conversion matches the former checked pixel loop', () => {
  let converted = 0, failures = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const a = dibRun(NEW_DIB, seed), b = dibRun(OLD_DIB, seed);
    assert.deepEqual(a, b, `seed ${seed}`);
    if (a.result.error) failures++; else converted++;
  }
  assert.ok(converted > 600 && failures > 100, `coverage ${converted} conversions, ${failures} failures`);
});
