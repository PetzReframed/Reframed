import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureSources, createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureOwnership, createNativeTextureStorage,
  NATIVE_TEXTURE_BASE_VTABLE } from "../../web/petz/native-texture-ownership.js";
import { NATIVE_REFERENCE_LINK_BASE_VTABLE } from "../../web/petz/native-reference-link.js";
import { createNativeBallzTextures } from "../../web/petz/native-ballz-textures.js";

const pathBytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const pathText = bytes => String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
const nativeError = () => Object.assign(new Error("native failure"), { nativeCode: 7 });
function fixture() {
  const cache = { field0: null, field4: 0, field8: 0 }, events = [];
  const world = {
    getNativeTextureCache() { assert.equal(this, world); return cache; },
    compareNativeTexturePaths(left, right) {
      events.push(["compare", pathText(left), pathText(right)]);
      const a = pathText(left).toLowerCase(), b = pathText(right).toLowerCase();
      return a === b ? 0 : a < b ? -1 : 1;
    },
    allocateNativeTextureCache(bytes) {
      events.push(["allocate-cache", bytes]);
      return createNativeTextureCacheStorage(new Uint8Array(bytes));
    },
    freeNativeTextureCache(value) { events.push(["free-cache", value]); },
    allocateNativePetConstruction(bytes) {
      events.push(["allocate", bytes]); assert.equal(bytes, 0x184);
      return createNativeTextureDataStorage(new Uint8Array(bytes).fill(0x55));
    },
    freeNativePetConstruction(value) { events.push(["free", value]); },
    getShlGlobals() { return null; },
    getRawMemoryLibrary(library) {
      const clone = { parent: library }; events.push(["library", library, clone]); return clone;
    },
    deleteRawMemoryLibrary(library, flags) { events.push(["delete-library", library, flags]); },
  };
  const owners = createNativeTextureOwnership(world), sources = createNativeTextureSources(world);
  const make = (path = "Coat.bmp", width = 7, height = 3, flag = 1, color = -1, library = null) =>
    owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144).fill(0x66)),
      library, pathBytes(path), width, height, flag, color);
  return { cache, events, world, owners, sources, make };
}

test("source construction initializes rectangle, aligned stride, path, counted owner and weak registry", () => {
  const f = fixture(), texture = f.make(), data = texture.field134;
  assert.equal(new DataView(texture.field4.buffer).getInt32(4, true), 0);
  assert.deepEqual([texture.field8, texture.fieldc, texture.field10, texture.field14], [0, 7, 3, 8]);
  assert.equal(pathText(texture.field18), "Coat.bmp");
  assert.equal(texture.field18[9], 0x66);
  assert.deepEqual([texture.field138, texture.field13c, texture.field140], [0, -1, -1]);
  assert.equal(data.fieldc, 1);
  assert.equal(f.cache.field0[0].fieldc, data);
  assert.deepEqual([f.cache.field4, f.cache.field8], [1, 1]);
  assert.equal(data.field14c, null);
});

test("case-insensitive path match shares image without making a second allocation", () => {
  const f = fixture(), a = f.make(), b = f.make("COAT.BMP");
  assert.equal(a.field134, b.field134);
  assert.equal(a.field134.fieldc, 2);
  assert.equal(f.events.filter(e => e[0] === "allocate").length, 1);
  assert.equal(f.cache.field4, 1);
});

test("cache key excludes libraries and stride but includes exact path separators", () => {
  const f = fixture(), a = f.make("A\\Coat.bmp", 7, 3, 1, -1, {});
  const b = f.make("A\\Coat.bmp", 7, 3, 1, -1, {});
  assert.equal(a.field134, b.field134);
  b.field14 = 1024;
  assert.equal(f.sources.lookup(b), a.field134);
  assert.notEqual(f.make("A/Coat.bmp").field134, a.field134);
});

for (const [name, args] of [
  ["width", ["Coat.bmp", 8]], ["height", ["Coat.bmp", 7, 4]],
  ["flag", ["Coat.bmp", 7, 3, 0]], ["color", ["Coat.bmp", 7, 3, 1, 0]],
]) {
  test(`cache key distinguishes ${name}`, () => {
    const f = fixture(), first = f.make();
    assert.notEqual(f.make(...args).field134, first.field134);
  });
}

test("cache key distinguishes left and top rectangle coordinates", () => {
  const f = fixture(), owner = f.make(), first = owner.field134;
  owner.field8 = 2;
  assert.notEqual(f.sources.lookup(owner), first);
  owner.field8 = 0;
  new DataView(owner.field4.buffer).setInt32(4, 2, true);
  assert.notEqual(f.sources.lookup(owner), first);
});

test("busy matching entries are skipped; reverse search returns newest eligible entry", () => {
  const f = fixture(), first = f.make(), data = first.field134;
  data.field130 = 1;
  const second = f.make();
  assert.notEqual(second.field134, data);
  data.field130 = 0;
  assert.equal(f.make().field134, second.field134);
  assert.equal(f.cache.field4, 2);
});

test("weak cache does not retain images; destruction clears slots, reuses lowest hole without growth", () => {
  const f = fixture(), owners = [f.make("a"), f.make("b"), f.make("c")];
  const oldArray = f.cache.field0;
  f.owners.destroy(owners[0]); f.owners.destroy(owners[2]);
  assert.equal(oldArray[0].fieldc, null); assert.equal(oldArray[2].fieldc, null);
  const replacement = f.make("d");
  assert.equal(f.cache.field0, oldArray);
  assert.equal(oldArray[0].fieldc, replacement.field134); assert.equal(oldArray[2].fieldc, null);
  assert.deepEqual([f.cache.field4, f.cache.field8], [3, 4]);
});

test("growth relocates weak memberships, preserves counts, then detaches and frees old array", () => {
  const f = fixture(), a = f.make("a"), old = f.cache.field0, oldLink = old[0];
  f.make("b"); f.make("c");
  assert.equal(a.field134.fieldc, 1);
  assert.equal(oldLink.field4, oldLink); assert.equal(oldLink.field8, oldLink);
  assert.equal(oldLink.field0, NATIVE_REFERENCE_LINK_BASE_VTABLE);
  assert.equal(f.cache.field0[0].fieldc, a.field134);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate-cache").map(e => e[1]), [16, 32, 64]);
  assert.ok(f.events.some(e => e[0] === "free-cache" && e[1] === old));
});

test("source construction and image data own separate library clones", () => {
  const f = fixture(), library = {}, owner = f.make("a", 7, 3, 1, -1, library);
  const data = owner.field134;
  assert.equal(owner.field124.parent, library);
  assert.equal(data.field150.parent, owner.field124);
  f.owners.destroy(owner);
  assert.equal(f.events.filter(e => e[0] === "delete-library").length, 2);
  assert.equal(f.cache.field0[0].fieldc, null);
});

test("lookup rereads current slot after comparison but retains captured descriptor comparisons", () => {
  const f = fixture(), first = f.make("a"), second = f.make("b"), target = second.field134;
  f.sources.assign(f.cache.field0[1], null);
  f.world.compareNativeTexturePaths = () => {
    f.sources.assign(f.cache.field0[0], target);
    return 0;
  };
  assert.equal(f.sources.lookup(first), target);
});

test("null data allocation publishes a reusable weak null entry, not fabricated image data", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  const texture = f.make();
  assert.equal(texture.field134, null);
  assert.equal(f.cache.field0[0].fieldc, null);
  assert.equal(f.cache.field4, 1);
});

test("native data-construction failure frees unpublished allocation and unwinds source link", () => {
  const f = fixture(), texture = createNativeTextureStorage(new Uint8Array(0x144));
  f.world.getShlGlobals = () => { throw nativeError(); };
  assert.throws(() => f.owners.constructSource(texture, null, pathBytes("a"), 7, 3, 0, -1),
    e => e.nativeCode === 7);
  assert.equal(texture.field0, NATIVE_TEXTURE_BASE_VTABLE);
  assert.equal(texture.field128.field0, NATIVE_REFERENCE_LINK_BASE_VTABLE);
  assert.equal(f.cache.field4, 0);
  assert.equal(f.events.filter(e => e[0] === "free").length, 1);
});

test("native reserve failure detaches temporary weak link without deleting unpublished data", () => {
  const f = fixture();
  let allocated;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => (allocated = allocate(size));
  f.world.allocateNativeTextureCache = () => { throw nativeError(); };
  assert.throws(() => f.make(), e => e.nativeCode === 7);
  assert.equal(allocated.field4, allocated); assert.equal(allocated.field8, allocated);
  assert.equal(allocated.fieldc, 0);
  assert.equal(f.events.some(e => e[0] === "free"), false);
  assert.deepEqual(f.cache, { field0: null, field4: 0, field8: 1 });
});

test("ordinary provider errors are not converted into native constructor unwind", () => {
  const f = fixture(), texture = createNativeTextureStorage(new Uint8Array(0x144));
  const error = new Error("host failure");
  f.world.getNativeTextureCache = () => { throw error; };
  assert.throws(() => f.owners.constructSource(texture, null, pathBytes("a"), 7, 3, 0, -1), e => e === error);
  assert.notEqual(texture.field0, NATIVE_TEXTURE_BASE_VTABLE);
});

test("source byte path preserves high bytes, NUL and untouched tail; overlong input faults explicitly", () => {
  const f = fixture(), owner = createNativeTextureStorage(new Uint8Array(0x144).fill(0x66));
  f.owners.constructSource(owner, null, new Uint8Array([0xe9, 0, 0x42]), 7, 3, 0, -1);
  assert.deepEqual([...owner.field18.subarray(0, 3)], [0xe9, 0, 0x66]);
  assert.throws(() => f.owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144)),
    null, new Uint8Array(262).fill(65).fill(0, 261), 7, 3, 0, -1), /in-bounds pixel access/);
});

test("source stride retains signed DWORD overflow instead of clamping dimensions", () => {
  const f = fixture(), owner = f.make("a", 0x7fffffff, -2);
  assert.equal(owner.field14, -2147483648); assert.equal(owner.field10, -2);
});

test("native lookup failure retains published library clone rather than inventing destructor cleanup", () => {
  const f = fixture(), texture = createNativeTextureStorage(new Uint8Array(0x144)), library = {};
  f.world.getNativeTextureCache = () => { throw nativeError(); };
  assert.throws(() => f.owners.constructSource(texture, library, pathBytes("a"), 7, 3, 0, -1),
    e => e.nativeCode === 7);
  assert.equal(texture.field124.parent, library);
  assert.equal(f.events.some(e => e[0] === "delete-library"), false);
  assert.equal(texture.field0, NATIVE_TEXTURE_BASE_VTABLE);
});

test("missing or asynchronous cache services fail explicitly", () => {
  const f = fixture();
  delete f.world.getNativeTextureCache;
  assert.throws(() => f.make(), /getNativeTextureCache/);
  f.world.getNativeTextureCache = () => Promise.resolve(f.cache);
  assert.throws(() => f.make(), /synchronous getNativeTextureCache/);
  f.world.getNativeTextureCache = () => f.cache;
  f.make();
  f.world.compareNativeTexturePaths = () => Promise.resolve(0);
  assert.throws(() => f.make(), /synchronous compareNativeTexturePaths/);
});

test("malformed live cache flags do not silently become cache misses", () => {
  const f = fixture(), owner = f.make();
  const malformed = { ...owner.field134, field130: undefined };
  f.world.compareNativeTexturePaths = () => {
    f.cache.field0[0].fieldc = malformed;
    return 0;
  };
  assert.throws(() => f.sources.lookup(owner), /byte flag/);
});

test("real source construction composes with Ballz copies, image locks, reload and last-owner cache invalidation", () => {
  const f = fixture(), source = f.make("Coat.bmp", 4, 1), data = source.field134;
  const allocate = f.world.allocateNativePetConstruction, freed = [];
  f.world.allocateNativePetConstruction = size => {
    if (size === 0x144) return createNativeTextureStorage(new Uint8Array(size));
    if (size === 0x20) return {};
    if (size === 4) return new Array(1);
    return allocate(size);
  };
  f.world.globalAlloc = (_flags, size) => ({ bytes: new Uint8Array(size) });
  f.world.globalLock = handle => handle.bytes;
  f.world.globalUnlock = handle => f.events.push(["unlock", handle]);
  f.world.globalFree = handle => freed.push(handle);
  f.world.freeRawMemoryObject = value => f.events.push(["free-memory", value]);
  data.field134.field18 = { bytes: new Uint8Array([10, 19, 149, 150]) };
  const lnz = { field8: 1, fieldc: 0, field8cc: { field0: [source], field4: 1, field8: 1 },
    field8dc: [{ field0: 0 }] };
  const node = { field184: lnz, field10dc: null, field10e0: 0, field10e4: 0 };
  node.fieldc = node;
  const ballz = createNativeBallzTextures({}, f.world);
  ballz.load(node, false);
  const first = node.field10dc[0];
  assert.equal(first.field134, data); assert.equal(data.fieldc, 2);
  first.field13c = 0; first.field140 = 0;
  assert.deepEqual([...f.owners.lockPixels(first)], [10, 15, 15, 150]);
  f.owners.unlockPixels(first);
  ballz.load(node, false);
  assert.notEqual(node.field10dc[0], first); assert.equal(data.fieldc, 2);
  f.owners.destroy(source);
  assert.equal(data.fieldc, 1); assert.equal(f.cache.field0[0].fieldc, data);
  lnz.field8 = 0;
  ballz.load(node, false);
  assert.equal(data.fieldc, 0); assert.equal(f.cache.field0[0].fieldc, null);
  assert.equal(freed.length, 2);
});
