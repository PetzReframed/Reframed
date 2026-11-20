import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createNativeLnzAddedClothingAttachment } from '../../web/petz/native-lnz-clothing-added-attachment.js';
import { createNativeLnzAddedClothingGeometry, nativeLnzAddedClothingScale } from '../../web/petz/native-lnz-clothing-added-geometry.js';
import { createNativeLnzClothingAdded } from '../../web/petz/native-lnz-clothing-added.js';
import { createNativeLnzClothingConstruction, createNativeLnzClothingRecordStorage, nativeLnzClothingPointerView } from '../../web/petz/native-lnz-clothing-construction.js';
import { createNativeTextureStorage } from '../../web/petz/native-texture-ownership.js';
import { createNativeTextureDataStorage } from '../../web/petz/native-texture-images.js';
import { createNativeTextureCacheStorage } from '../../web/petz/native-texture-sources.js';
import { createNativeLnzParser } from '../../web/petz/native-lnz-parser.js';
import { createNativeLnzSections } from '../../web/petz/native-lnz-sections.js';
import { createNativeRawMemory } from '../../web/petz/native-raw-memory.js';
import { createNativeMemoryLoading } from '../../web/petz/native-memory-loading.js';
import { updateNativeLnzBallGroups } from '../../web/petz/native-lnz-ball-groups.js';

function fixture() {
  const allocations = [], freed = [], world = {
    allocateNativePetConstruction(size) { assert.equal(this, world); const bytes = new Uint8Array(size).fill(0xa5); allocations.push(bytes); return bytes; },
    freeNativePetConstruction(pointer) { assert.equal(this, world); freed.push(pointer); },
  };
  const lnz = { field8: 2, fieldc: 0, field10: 0, field18: 0, field37cc: 0, field37d0: 0,
    field118fc: 100, field11900: 100, field3210: null, field1510c: 0,
    field15110: new Int32Array(512 * 14), field35cc: new Uint8Array(512),
    field37d4: new Int32Array(512 * 10).fill(-1), field87d4: new Int32Array(512 * 10),
    field10014: new Int32Array(48), fieldffd4: 2, fieldffd8: Int32Array.of(4, 6),
    field8cc: { field0: [{}, {}], field4: 2, field8: 2 },
    field8dc: Array.from({ length: 512 }, () => ({ field0: -1, field4: 0, field8: { field0: null, field4: 0, field8: 0 } })),
    field8c8: { field188: new Int32Array(512).fill(100) }, field1d270: new Int32Array(512).fill(100),
  };
  for (const key of ['field74', 'fieldd7d4', 'fielddfd4', 'fielde7d4', 'field1ca70', 'fieldf7d4', 'fieldefd4']) lnz[key] = new Int32Array(512);
  lnz.field74[0] = 3;
  const record = { fieldc8: { fieldc: { field184: lnz } }, fieldcc: 1, fieldd0: [{}],
    fielddc: 0, fielde0: 100, fielde4: 100, fielde8: 100, fieldec: 2, fieldf0: 1,
    fieldf4: Int32Array.of(-1, -1), field100: words([0, 9, 8, 7, 19, 149, 1, 0, 2, 10, 3, 0, -1, 88], [0, 5, -5, 3, 150, 9, 1, 1, 2, 20, 3, 0, -1, 99]),
    field104: 2, field108: 2, field10c: 71, field110: 72,
    field114: words([0, 1, 12, 13, 1, 4, 5, 6, 7, 8]), field118: 1, field11c: 1, field120: 73, field124: 74,
  };
  return { lnz, record, world, allocations, freed, api: createNativeLnzAddedClothingAttachment(world), geometry: createNativeLnzAddedClothingGeometry(world) };
}
function words(...rows) { const ints = Int32Array.from(rows.flat()); return new Uint8Array(ints.buffer); }
const vector = (...rows) => ({ field0: words(...rows), field4: rows.length, field8: rows.length });
const transform = { field0: 0, field4: 100, field8: 100, fieldc: 100 };

test('actual attachment flattens parents, applies non-pet palette and installs lines with owned temporary cleanup', () => {
  const f = fixture(), original = f.record.field100.slice();
  f.api.attach(f.record);
  assert.deepEqual([f.record.field10c, f.record.field110, f.record.field120, f.record.field124], [0, 2, 0, 1]);
  assert.deepEqual([...f.lnz.field15110.slice(0, 14)], [0, 0, 0, 0, 12, 142, 1, 4, 2, 10, 3, 0, -1, 88]);
  assert.deepEqual([...f.lnz.field15110.slice(14, 28)], [0, 5, -5, 3, 150, 9, 1, 6, 2, 20, 3, 0, -1, 99]);
  assert.deepEqual([...f.lnz.field37d4.slice(0, 10)], [2, 3, 12, 13, 1, 4, 5, 6, 7, 8]);
  assert.equal(f.lnz.field87d4[20], 1); assert.equal(f.lnz.field87d4[30], 1);
  assert.deepEqual(f.record.field100, original);
  assert.deepEqual(f.allocations.map(v => v.length), [112, 40]);
  assert.deepEqual(f.freed, [f.allocations[1], f.allocations[0]]);
});
test('zero added count still constructs both zero-size vectors and publishes counts but leaves line output untouched', () => {
  const f = fixture(); f.record.field104 = f.record.field118 = 0; f.lnz.fieldc = 5;
  f.api.attach(f.record);
  assert.deepEqual([f.record.field10c, f.record.field110, f.record.field120, f.record.field124], [5, 0, 73, 0]);
  assert.deepEqual(f.allocations.map(v => v.length), [0, 0]); assert.equal(f.freed.length, 2);
});
test('native allocation failure unwinds only fully copied temporary vectors; host failures retain the prefix', () => {
  for (const native of [true, false]) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction, failure = new Error('second allocation');
    if (native) failure.nativeCode = 0xe06d7363;
    f.world.allocateNativePetConstruction = function(size) { if (f.allocations.length) throw failure; return allocate.call(this, size); };
    assert.throws(() => f.api.attach(f.record), error => error === failure);
    assert.deepEqual(f.freed, native ? [f.allocations[0]] : []);
    assert.equal(f.record.field110, 72);
  }
});
test('pet remapping and head category apply before requested signed resize, preserving original source', () => {
  const f = fixture(); f.lnz.field18 = 3; f.lnz.field74[0] = 8;
  f.lnz.fieldd7d4[1] = 77; f.lnz.fieldf7d4[1] = 9;
  f.record.fieldf4[0] = 1; f.record.fieldec = 1; f.record.fieldf0 = 0;
  f.api.attach(f.record);
  assert.deepEqual([...f.lnz.field15110.slice(0, 14)], [0, 9, 8, 7, 77, 149, 1, 9, 2, 10, 20, 0, -1, 88]);
  assert.equal(f.record.field110, 1); assert.equal(f.record.field124, 0);
  const g = fixture(); g.lnz.field18 = 3; g.record.fieldec = -1; g.record.fieldf0 = -2;
  g.api.attach(g.record);
  assert.deepEqual([g.record.field110, g.record.field124, g.record.field120], [-1, -2, 73]);
});
test('reuses an incomplete free tail and extends counts; line indices are rebased from the published added start', () => {
  const f = fixture(); f.lnz.fieldc = 3; f.lnz.field10 = 1;
  f.lnz.field15110[10] = 3; f.lnz.field15110[24] = 3;
  f.lnz.field37d0 = 2; f.lnz.field37cc = 1; f.lnz.field37d4[0] = 0;
  f.api.attach(f.record);
  assert.deepEqual([f.record.field10c, f.lnz.fieldc, f.record.field120, f.lnz.field37d0], [2, 4, 1, 2]);
  assert.deepEqual([...f.lnz.field37d4.slice(10, 12)], [4, 5]);
});
test('transform uses half-away rounding, signed mean overflow, and live adjustment bytes', () => {
  const f = fixture(), adjustment = new Uint8Array(24), data = new DataView(adjustment.buffer);
  data.setUint8(0, 1); data.setInt32(4, 10, true); data.setInt32(8, -20, true); data.setInt32(12, 30, true); data.setFloat64(16, 0.5, true);
  f.lnz.field3210 = adjustment;
  f.geometry.transform(f.lnz, transform, vector([0, 1, -1, 3, 0, 0, 0, -1, 0, -3, 3, 0, -1, 0]), 0);
  assert.deepEqual([f.lnz.field15110[1], f.lnz.field15110[2], f.lnz.field15110[3], f.lnz.field15110[9]], [11, -21, 32, -2]);
  f.lnz.field18 = 3; f.lnz.field3210 = null; f.lnz.field8c8.field188[0] = 2147483647; f.lnz.field1d270[0] = 3;
  f.geometry.transform(f.lnz, { ...transform, fieldc: 1 }, vector([0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 3, 0, -1, 0]), 0);
  assert.equal(f.lnz.field15110[1], -1073741823);
});
test('detach interior holes clears only reached fields and leaves binding and stored ranges intact', () => {
  const f = fixture(); f.api.attach(f.record);
  f.lnz.fieldc = 3; f.lnz.field15110[38] = 3; f.lnz.field37d0 = 2; f.lnz.field37d4[10] = 0;
  f.api.detach(f.record);
  assert.equal(f.lnz.fieldc, 3); assert.equal(f.lnz.field37d0, 2);
  assert.deepEqual([...f.lnz.field35cc.slice(2, 4)], [1, 1]);
  assert.deepEqual([f.lnz.field15110[9], f.lnz.field15110[10], f.lnz.field15110[23], f.lnz.field15110[24]], [0, 0, 0, 0]);
  assert.deepEqual([...f.lnz.field37d4.slice(0, 2)], [-1, -1]);
  assert.equal(f.lnz.field87d4[20], 1); //472750 does not rebuild adjacency.
  assert.equal(f.record.fieldc8.fieldc.field184, f.lnz); assert.equal(f.record.field110, 2);
});
test('invalid reached parent keeps allocated copies and prevents output publication', () => {
  const f = fixture(); new Int32Array(f.record.field100.buffer)[14] = -1;
  assert.throws(() => f.api.attach(f.record), /backing|index|bounds/);
  assert.equal(f.allocations.length, 2); assert.equal(f.freed.length, 0); assert.equal(f.record.field110, 72);
});
test('temporary registration follows the next count read and binding read, not merely successful allocation', () => {
  for (const field of ['field118', 'fieldc8']) {
    const f = fixture(), failure = Object.assign(new Error(field), { nativeCode: 123 });
    Object.defineProperty(f.record, field, { get() { throw failure; } });
    assert.throws(() => f.api.attach(f.record), error => error === failure);
    assert.equal(f.allocations.length, field === 'field118' ? 1 : 2);
    assert.deepEqual(f.freed, field === 'field118' ? [] : [f.allocations[0]]);
  }
});
test('actual native exception after both temporaries are registered frees lines then definitions', () => {
  const f = fixture(), failure = Object.assign(new Error('binding'), { nativeCode: 123 });
  Object.defineProperty(f.record.fieldc8, 'fieldc', { get() { throw failure; } });
  assert.throws(() => f.api.attach(f.record), error => error === failure);
  assert.deepEqual(f.freed, [f.allocations[1], f.allocations[0]]);
});
test('growth keeps original allocation identities and zeroes the new tails before geometry', () => {
  const f = fixture(); f.lnz.field18 = 3; f.record.fieldec = 3; f.record.fieldf0 = 2;
  f.api.attach(f.record);
  assert.deepEqual(f.allocations.map(v => v.length), [112, 40, 224, 80]);
  assert.deepEqual(f.freed, [f.allocations[0], f.allocations[1], f.allocations[3], f.allocations[2]]);
  assert.deepEqual([...new Int32Array(f.allocations[2].buffer).slice(28, 42)], new Array(14).fill(0));
  assert.deepEqual([...new Int32Array(f.allocations[3].buffer).slice(10, 20)], new Array(10).fill(0));
  assert.equal(f.lnz.fieldc, 3); assert.equal(f.lnz.field37d0, 2);
});
test('allocation callbacks may replace source pointers while captured construction counts stay fixed', () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function(size) {
    if (!f.allocations.length) {
      f.record.field104 = 0;
      const replacement = f.record.field100.slice(); new Int32Array(replacement.buffer)[18] = 201; f.record.field100 = replacement;
    }
    return allocate.call(this, size);
  };
  f.api.attach(f.record);
  assert.equal(f.record.field110, 2); assert.equal(f.lnz.field15110[18], 201);
});
test('forward overlapping transform copies propagate written DWORDs instead of taking a snapshot', () => {
  const f = fixture(), memory = Int32Array.from({ length: 40 }, (_, i) => i + 1);
  memory[9] = 0;
  f.lnz.field15110 = memory.subarray(1);
  const input = { field0: memory.subarray(0, 14), field4: 1 };
  f.geometry.transform(f.lnz, transform, input, 0);
  assert.deepEqual([...f.lnz.field15110.slice(0, 14)], new Array(14).fill(1));
});
test('short destination retains copy prefix and omission before its first invalid write', () => {
  const f = fixture(); f.lnz.field15110 = new Int32Array(3).fill(-9); f.lnz.field35cc[2] = 1;
  assert.throws(() => f.geometry.transform(f.lnz, transform, vector([0, 4, 5, 6, 0, 0, 0, -1, 0, 0, 3, 0, -1, 0]), 0), /bounds/);
  assert.deepEqual([...f.lnz.field15110], [0, 4, 5]); assert.equal(f.lnz.field35cc[2], 0);
});
test('zero insert ignores geometry backing, while negative start fails only after initial output publication', () => {
  const f = fixture(), out = { value: 8 }, line = { value: 9 };
  f.geometry.insert({ fieldc: 2 }, undefined, { field4: -1 }, out, undefined, line);
  assert.deepEqual([out.value, line.value], [2, 9]);
  f.lnz.fieldc = 1; f.lnz.field10 = -1;
  assert.throws(() => f.geometry.insert(f.lnz, transform, { field4: 1 }, out, undefined, line), /bounds/);
  assert.deepEqual([out.value, line.value], [1, 9]);
});
test('nonnegative palette mappings outside live group count still use allocated slots directly', () => {
  const f = fixture(); f.lnz.fieldffd4 = 0; f.lnz.fieldffd8 = Int32Array.of(8, -1);
  f.api.attach(f.record);
  assert.deepEqual([f.lnz.field15110[7], f.lnz.field15110[21]], [8, 0]);
});
test('detach tail subtraction does not clear omitted or texture state, and trims previous holes', () => {
  const f = fixture(); f.api.attach(f.record);
  f.lnz.field15110[10] = 0; f.lnz.field35cc[2] = 7; f.lnz.field8dc[3].field0 = 1;
  f.geometry.remove(f.lnz, 1, 1, 0, 1);
  assert.equal(f.lnz.fieldc, 0); assert.equal(f.lnz.field37d0, 0);
  assert.equal(f.lnz.field35cc[2], 7); assert.equal(f.lnz.field8dc[3].field0, 1);
});
test('native numeric conversion preserves low-DWORD overflow and infinite/NaN branches', () => {
  for (const [multiplier, expected] of [[2147483648, -2147483647], [Infinity, 1], [-Infinity, -1], [NaN, 0]]) {
    const f = fixture(), adjustment = new Uint8Array(24), data = new DataView(adjustment.buffer);
    data.setUint8(0, 1); data.setFloat64(16, multiplier, true); f.lnz.field3210 = adjustment;
    f.geometry.transform(f.lnz, transform, vector([0, 1, 1, 1, 0, 0, 0, -1, 0, 1, 3, 0, -1, 0]), 0);
    assert.deepEqual([f.lnz.field15110[1], f.lnz.field15110[2], f.lnz.field15110[3], f.lnz.field15110[9]], new Array(4).fill(expected));
  }
});
test('x87 product carry retains minimum-normal output and extended exponent before qword store', () => {
  const minimumNormal = 2 ** -1022, below = minimumNormal - Number.MIN_VALUE;
  for (const sign of [1, -1]) {
    assert.equal(nativeLnzAddedClothingScale(1, sign * below, 1 + Number.EPSILON), sign * minimumNormal);
    assert.equal(nativeLnzAddedClothingScale(1, sign * below, 1), sign * below);
    assert.equal(nativeLnzAddedClothingScale(2, sign * Number.MAX_VALUE, 0.25), sign * (Number.MAX_VALUE / 2));
  }
});

for (const [filename, resource, offset, size, digest, expectedAdded, expectedLines] of [
  ['Bowler Hat.clo', 'CLOT_HATBOWLER', 21264, 2611, '3d71f4764a1b2c1b55274864bfbd39e7386f20347dfa1d2b19fda2e2c0e47213', 18, 16],
  ['Antlers.clo', 'CLOT_HATANTLERS', 21280, 4202, 'd6e94a9680a8272fa7068dbee8340f03fbe4149872163a64702dfe04e9051766', 31, 27],
  ['Sphinx Hat ArabHost.clo', 'CLOT_HATSXARABHOST', 30664, 8531, '0dbd9b24bb40d29e30b4cadb9a31a423d0dde3d912a1842fe53270418fe87a4b', 65, 66],
]) for (const species of [1, 2]) test(`original ${filename}, species${species}: native rt and parser through added attach/remove`, { skip: !process.env.PETZ_GAME_DIR }, () => {
  const source = readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', 'Clothes', filename)).subarray(offset, offset + size);
  assert.equal(createHash('sha256').update(source).digest('hex'), digest);
  const f = fixture(), owned = new Set(), cacheOwned = new Set(), parserOwned = new Set(), handles = new Set();
  const cache = { field0: null, field4: 0, field8: 0 }, module = {}, resourceHandle = {};
  const memoryWorld = {
    getShlGlobals: () => ({ flag18: 0, field518: module, field520: 0 }), updateInitGasGuage() {}, getLastError: () => 0,
    findResource(owner, name, type) { assert.equal(owner, module); assert.equal(name, resource); assert.equal(type, 'CLZ'); return resourceHandle; },
    sizeofResource: () => source.length, loadResource: () => resourceHandle, lockResource: () => source, freeResource() {},
    globalAlloc(_flags, bytes) { const handle = { bytes: new Uint8Array(bytes) }; handles.add(handle); return handle; },
    globalLock: handle => handle.bytes, globalUnlock() {}, globalFree(handle) { assert.ok(handles.delete(handle)); },
  };
  const raw = createNativeRawMemory(memoryWorld), memory = raw.construct({});
  assert.equal(createNativeMemoryLoading(memoryWorld).load(memory, `${resource}.CLZ`, 'rt', 4, 1), 0);
  const input = raw.lock(memory, 0, 0); assert.equal(input.includes(13), false);
  Object.assign(f.world, {
    allocateNativePetConstruction(bytes) {
      const backing = new Uint8Array(bytes).fill(0xa5);
      const allocation = bytes === 0x144 ? createNativeTextureStorage(backing) : bytes === 0x184 ? createNativeTextureDataStorage(backing) : backing;
      owned.add(allocation); return allocation;
    },
    freeNativePetConstruction(allocation) { assert.ok(owned.delete(allocation), 'free exact native owner once'); },
    getNativeLnzParserLocale: () => 'C', getNativeLnzTextureLocale: () => 'C',
    getNativeTextureCache: () => cache, getShlGlobals: () => null,
    compareNativeTexturePaths(a, b) { const text = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0))); return text(a).toLowerCase().localeCompare(text(b).toLowerCase()); },
    allocateNativeTextureCache(bytes) { const allocation = createNativeTextureCacheStorage(new Uint8Array(bytes)); cacheOwned.add(allocation); return allocation; },
    freeNativeTextureCache(allocation) { assert.ok(cacheOwned.delete(allocation)); },
    // Explicit image probe for this geometry/ownership test. Actual image
    // decoding is independently exercised by the native resource suites.
    lockNativeTexturePixels: () => new Uint8Array(1), unlockNativeTexturePixels() {},
  });
  const parserWorld = {
    getNativeLnzParserLocale: () => 'C', seedNativeLnzSectionRandom() {},
    nextNativeLnzSectionRandom() { throw new Error('unexpected random directive'); },
    allocateNativePetConstruction(bytes) { const allocation = Array(bytes / 4); parserOwned.add(allocation); return allocation; },
    freeNativePetConstruction(allocation) { assert.ok(parserOwned.delete(allocation)); },
    reportNativeLnzParserWarning() { throw new Error('unexpected outside-section row'); },
  };
  const section = { field104: 13, field194: 0, field108: new Int32Array(26), field198: { field0: [], field4: 0, field8: 0 },
    field17c: { field0: Array(8), field4: 0, field8: 8, fieldc: 0, field10: null, field14: -1 } };
  section.field108[0] = species - 1;
  assert.equal(createNativeLnzParser(parserWorld).parse(section, input), null);
  assert.equal(createNativeLnzSections(parserWorld).select(section.field17c, new TextEncoder().encode('[Add Clothing]\0')), true);
  const clothing = createNativeLnzClothingConstruction(f.world), owner = createNativeLnzClothingRecordStorage(new Uint8Array(0x128).fill(0xa5), 'added');
  clothing.initializeRecord(owner, 'added');
  const nextLine = () => { const cursor = section.field17c; return cursor.field14 < cursor.field10.field8 ? cursor.field10.field4[cursor.field14++] : null; };
  assert.equal(createNativeLnzClothingAdded(f.world, { nextLine, clothing }).load(owner, section, null), true);
  assert.deepEqual([owner.field104, owner.field118], [expectedAdded, expectedLines]);
  assert.equal(owner.fieldd4, 1);
  const sourceRows = owner.field100.slice(), sourceLines = owner.field114.slice(), baseline = new Set(owned);
  f.lnz.field8 = 67; f.lnz.field18 = species; updateNativeLnzBallGroups(f.lnz);
  owner.fieldc8 = { fieldc: { field184: f.lnz } }; owner.fieldcc = 0;
  f.lnz.field8cc = { field0: nativeLnzClothingPointerView(owner.fieldd0), field4: owner.fieldd4, field8: owner.fieldd8 };
  f.api.attach(owner);
  assert.deepEqual([owner.field10c, owner.field110, owner.field120, owner.field124], [0, expectedAdded, 0, expectedLines]);
  assert.deepEqual([f.lnz.fieldc, f.lnz.field37d0], [expectedAdded, expectedLines]);
  assert.equal(f.lnz.field15110[0], species === 1 ? 24 : 52); assert.equal(f.lnz.field15110[10], 20);
  assert.equal(f.lnz.field35cc.subarray(67, 67 + expectedAdded).some(value => value !== 0), false);
  for (let i = 0; i < expectedLines; i++) {
    const sourceLine = new DataView(sourceLines.buffer, sourceLines.byteOffset + i * 40, 40);
    assert.equal(f.lnz.field37d4[i * 10], sourceLine.getInt32(0, true) + 67);
    assert.equal(f.lnz.field37d4[i * 10 + 1], sourceLine.getInt32(4, true) + 67);
    assert.equal(f.lnz.field37d4[i * 10 + 9], sourceLine.getInt32(36, true), 'all padding bytes survive attachment');
  }
  assert.deepEqual(owner.field100, sourceRows); assert.deepEqual(owner.field114, sourceLines); assert.deepEqual(owned, baseline);
  f.api.detach(owner); assert.equal(f.lnz.fieldc, 0); assert.equal(f.lnz.field37d0, 0); assert.deepEqual(owned, baseline);
  owner.fieldc8 = null; clothing.destroyRecord(owner, 'added'); assert.equal(owned.size, 0);
  if (cache.field0 !== null) f.world.freeNativeTextureCache(cache.field0); assert.equal(cacheOwned.size, 0);
  for (let i = 0; i < section.field17c.field4; i++) parserWorld.freeNativePetConstruction(section.field17c.field0[i].field4);
  if (parserOwned.has(section.field17c.field0)) parserWorld.freeNativePetConstruction(section.field17c.field0);
  assert.equal(parserOwned.size, 0); raw.free(memory); assert.equal(handles.size, 0);
});
