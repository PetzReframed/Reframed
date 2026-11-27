import test from "node:test";
import assert from "node:assert/strict";
import { copyNativeTextureBytes, createNativeTextureImages, createNativeTextureDataStorage, NATIVE_TEXTURE_DATA_VTABLE } from "../../web/petz/native-texture-images.js";
import { createNativeTextureStorage, createNativeTextureOwnership, NATIVE_TEXTURE_VTABLE,
  NATIVE_TEXTURE_LINK_VTABLE } from "../../web/petz/native-texture-ownership.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

test("overlapping texture copies capture each word before writing and preserve fault prefixes", () => {
  for (const [from, to, sourceSize, targetSize, count] of [
    [1, 3, 193, 193, 193], [3, 1, 193, 193, 193], [1, 3, 190, 193, 193], [1, 3, 193, 190, 193],
  ]) {
    const actual = Uint8Array.from({length: 200}, (_, i) => (i * 37 + 19) & 255), expected = actual.slice();
    let stopped = false;
    for (let i = 0; i < count && !stopped;) {
      const size = count - i >= 4 ? 4 : 1;
      if (i + size > sourceSize) break;
      const word = expected.slice(from + i, from + i + size);
      for (const value of word) {
        if (i === targetSize) { stopped = true; break; }
        expected[to + i++] = value;
      }
    }
    const copy = () => copyNativeTextureBytes(actual.subarray(to, to + targetSize), actual.subarray(from, from + sourceSize), count);
    if (count > Math.min(sourceSize, targetSize)) assert.throws(copy, /in-bounds pixel access/);
    else copy();
    assert.deepEqual(actual, expected);
  }
});

function fixture(input = [9, 10, 19, 20, 149, 150, 255]) {
  const events = [], state = { code: 0, parameter: "" }, pixels = Uint8Array.from(input);
  const world = {
    getShlGlobals() { return null; },
    getRawMemoryLibrary(library) { events.push(["library", library]); return library; },
    globalAlloc(flags, size) { events.push(["allocate", flags, size]); return { bytes: new Uint8Array(size).fill(0x77) }; },
    globalLock(handle) { events.push(["lock", handle]); return handle.bytes; },
    globalUnlock(handle) { events.push(["unlock", handle]); },
    globalFree(handle) { events.push(["free-handle", handle]); },
    freeRawMemoryObject(value) { events.push(["free-memory", value]); },
    allocateNativePetConstruction(size) {
      assert.equal(this, world); events.push(["allocate-object", size]); assert.equal(size, 32); return {};
    },
    freeNativePetConstruction(value) { events.push(["free-object", value]); },
    getRawMemoryErrorState() { return state; },
    getLastError() { return 0; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
    loadNativeTextureSource(value, owner) {
      assert.equal(this, world); assert.equal(value, data); assert.equal(owner, texture);
      events.push(["source"]);
      memory.allocate(data.field134, pixels.length, 2);
      memory.lock(data.field134, 0, 0).set(pixels);
    },
  };
  const memory = createNativeRawMemory(world), api = createNativeTextureImages(world);
  const texture = createNativeTextureStorage(new Uint8Array(0x144));
  texture.field0 = NATIVE_TEXTURE_VTABLE; texture.field124 = null;
  texture.field8 = 0; texture.field10 = 1; texture.field14 = pixels.length;
  texture.field11c = 0; texture.field120 = -1; texture.field13c = 0; texture.field140 = 0;
  const data = createNativeTextureDataStorage(new Uint8Array(0x184).fill(0x66));
  api.constructData(data, null, texture.field4);
  const link = texture.field128;
  Object.assign(link, { field0: NATIVE_TEXTURE_LINK_VTABLE, field4: data, field8: data, fieldc: data });
  data.field4 = link; data.field8 = link; data.fieldc = 1;
  events.length = 0;
  return { events, state, pixels, world, memory, api, texture, data };
}
const nativeError = code => Object.assign(new Error("native error"), { nativeCode: code });

test("data constructor copies descriptor, initializes ten variants and canonical memory aliases", () => {
  const f = fixture();
  assert.equal(f.data.field0, NATIVE_TEXTURE_DATA_VTABLE);
  assert.deepEqual(f.data.descriptor, f.texture.field4);
  assert.equal(f.data.field130, 0);
  assert.deepEqual(f.data.field154, Array(10).fill(null));
  assert.deepEqual([f.data.field17c, f.data.field180], [-1, -1]);
  const handle = {}, pointer = {};
  f.data.field14c = handle; f.data.field138 = pointer;
  assert.equal(f.data.field134.field18, handle); assert.equal(f.data.field134.field4, pointer);
  f.data.field134.field1c = handle; assert.equal(f.data.field150, handle);
});

test("cold variant allocates source then cache, returns locked bytes and balances source lock", () => {
  const f = fixture(), result = f.api.lockPixels(f.texture);
  assert.deepEqual([...result], [9, 10, 12, 20, 142, 150, 255]);
  assert.equal(result, f.data.field154[0].field4);
  assert.equal(f.data.field134.fieldc, 0); assert.equal(f.data.field154[0].fieldc, 1);
  assert.equal(f.texture.field138, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e.slice(1)), [[0x2102, 7], [0x2102, 7]]);
  f.api.unlockPixels(f.texture); assert.equal(f.data.field154[0].fieldc, 0);
});

test("collapse mapping uses first table only for flagged texture with negative preserved color", () => {
  const f = fixture(); f.texture.field11c = 1;
  assert.deepEqual([...f.api.lockPixels(f.texture)], [9, 10, 15, 10, 15, 150, 255]);
});

test("preserved band becomes remapped grayscale rather than remaining unchanged", () => {
  const f = fixture(); f.texture.field11c = 1; f.texture.field120 = 0;
  assert.deepEqual([...f.api.lockPixels(f.texture)], [9, 0, 2, 20, 142, 150, 255]);
});

test("warm cached variant shares pointer, increments nested lock and does not reread source or recolor", () => {
  const f = fixture(), first = f.api.lockPixels(f.texture);
  f.texture.field120 = 0; f.texture.field11c = 1; f.texture.field140 = 99;
  f.world.loadNativeTextureSource = () => assert.fail("warm cache source load");
  const second = f.api.lockPixels(f.texture);
  assert.equal(second, first); assert.deepEqual([...second], [9, 10, 12, 20, 142, 150, 255]);
  assert.equal(f.data.field154[0].fieldc, 2);
  f.api.unlockPixels(f.texture); assert.equal(f.data.field154[0].fieldc, 1);
  f.api.unlockPixels(f.texture); assert.equal(f.data.field154[0].fieldc, 0);
});

for (const [name, configure] of [
  ["reentrant guard", f => { f.texture.field138 = 1; }],
  ["negative variant", f => { f.texture.field13c = -1; }],
  ["negative second selector", f => { f.texture.field140 = -1; }],
]) {
  test(`direct source path: ${name}`, () => {
    const f = fixture(); configure(f);
    const result = f.api.lockPixels(f.texture);
    assert.deepEqual([...result], [...f.pixels]);
    assert.equal(f.data.field134.fieldc, 1); assert.equal(f.data.field154[0], null);
    f.api.unlockPixels(f.texture); assert.equal(f.data.field134.fieldc, 0);
  });
}

test("source-only unlock ignores active variant selectors", () => {
  const f = fixture(); f.api.lockPixels(f.texture);
  f.memory.lock(f.data.field134, 1, 0);
  f.api.unlockSourcePixels(f.texture);
  assert.equal(f.data.field134.fieldc, 0); assert.equal(f.data.field154[0].fieldc, 1);
});

test("unlock tests flags before reading data and captures the variant index once", () => {
  const f = fixture(), reads = [];
  f.api.lockPixels(f.texture);
  const owner = {};
  for (const name of ["field138", "field13c", "field140", "field134"]) {
    Object.defineProperty(owner, name, { get() { reads.push(name); return f.texture[name]; } });
  }
  f.api.unlockPixels(owner);
  assert.deepEqual(reads, ["field138", "field13c", "field140", "field134"]);
});

test("constructor callback publishes variant into live selector rather than initial empty slot", () => {
  const f = fixture();
  f.world.getShlGlobals = () => { f.texture.field13c = 1; return null; };
  const result = f.api.lockPixels(f.texture);
  assert.equal(f.data.field154[0], null);
  assert.equal(result, f.data.field154[1].field4);
  assert.deepEqual([...result], [9, 11, 14, 21, 144, 150, 255]);
});

test("builder reloads destination head but lock returns captured head and unlock uses live source", () => {
  const f = fixture(), other = fixture(), load = f.world.loadNativeTextureSource;
  const capturedResult = new Uint8Array([123]);
  f.world.loadNativeTextureSource = function (...args) {
    load.apply(this, args);
    f.data.field154[0] = { field4: capturedResult };
    f.texture.field134 = other.data;
  };
  assert.equal(f.api.lockPixels(f.texture), capturedResult);
  assert.deepEqual([...other.data.field154[0].field4], [9, 10, 12, 20, 142, 150, 255]);
  assert.equal(f.data.field134.fieldc, 1);
  assert.equal(other.data.field134.fieldc, 0);
});

test("cache catch uses captured head, live selector, and error state after diagnostic", () => {
  const f = fixture(), other = fixture(), cached = {};
  f.world.loadNativeTextureSource = () => {
    f.data.field154[2] = cached;
    f.texture.field134 = other.data; f.texture.field13c = 2;
    f.state.code = 8; throw nativeError(3);
  };
  f.world.destroyRawMemory = (value, flags) => {
    assert.equal(value, cached); assert.equal(flags, 1); f.state.code = 9;
  };
  f.world.reportRawMemoryDiagnostic = (...args) => {
    assert.deepEqual(args, [0x63ac58, 0x644e30, 0x14d, 9]); f.state.code = 12;
  };
  assert.throws(() => f.api.lockPixels(f.texture), e => e.nativeCode === 12);
  assert.equal(f.data.field154[2], null); assert.equal(f.texture.field138, 0);
});

test("reentrant texture lock during source drawing uses source while guard is set", () => {
  const f = fixture(), load = f.world.loadNativeTextureSource;
  f.world.loadNativeTextureSource = function (...args) {
    load.apply(this, args);
    assert.equal(f.texture.field138, 1);
    const pointer = f.api.lockPixels(f.texture);
    assert.equal(pointer, f.data.field134.field4); assert.equal(f.data.field134.fieldc, 2);
    f.api.unlockPixels(f.texture);
  };
  assert.deepEqual([...f.api.lockPixels(f.texture)], [9, 10, 12, 20, 142, 150, 255]);
  assert.equal(f.data.field134.fieldc, 0);
});

test("failed cached lock triggers native rebuild and releases stale handle", () => {
  const f = fixture(); f.api.lockPixels(f.texture); f.api.unlockPixels(f.texture);
  const cached = f.data.field154[0], oldHandle = cached.field18, lock = f.world.globalLock;
  f.world.globalLock = handle => handle === oldHandle ? null : lock(handle);
  assert.deepEqual([...f.api.lockPixels(f.texture)], [9, 10, 12, 20, 142, 150, 255]);
  assert.equal(f.data.field154[0], cached);
  assert.notEqual(cached.field18, oldHandle);
  assert.ok(f.events.some(e => e[0] === "free-handle" && e[1] === oldHandle));
});

test("native cache allocation error deletes variant, clears guard and rethrows live diagnostic state", () => {
  const f = fixture(), alloc = f.world.globalAlloc;
  f.world.globalAlloc = function (...args) {
    return f.events.some(e => e[0] === "allocate-object") ? null : alloc.apply(this, args);
  };
  assert.throws(() => f.api.lockPixels(f.texture), e => e.nativeCode === 1);
  assert.equal(f.data.field154[0], null); assert.equal(f.texture.field138, 0);
  assert.equal(f.data.field134.fieldc, 1);
  assert.ok(f.events.some(e => e[0] === "free-memory"));
  assert.deepEqual(f.events.at(-1), ["diagnostic", 0x63ac58, 0x644e30, 0x14d, 1]);
});

test("native variant constructor failure frees unpublished object before cache catch", () => {
  const f = fixture();
  f.world.getShlGlobals = () => {
    f.state.code = 7; throw nativeError(7);
  };
  assert.throws(() => f.api.lockPixels(f.texture), e => e.nativeCode === 7);
  assert.ok(f.events.some(e => e[0] === "free-object"));
  assert.equal(f.data.field154[0], null); assert.equal(f.texture.field138, 0);
});

test("ordinary source errors leave guard set, do not invent native cleanup or diagnostic", () => {
  const f = fixture(), error = new Error("missing BMP provider");
  f.world.loadNativeTextureSource = () => { throw error; };
  assert.throws(() => f.api.lockPixels(f.texture), e => e === error);
  assert.equal(f.texture.field138, 1);
  assert.equal(f.events.length, 0);
});

test("direct-source ErrorType is outside variant catch and keeps native state", () => {
  const f = fixture(); f.texture.field13c = -1;
  f.world.loadNativeTextureSource = () => { f.state.code = 8; throw nativeError(8); };
  assert.throws(() => f.api.lockPixels(f.texture), e => e.nativeCode === 8);
  assert.equal(f.texture.field138, 0); assert.equal(f.events.length, 0);
});

test("null variant allocation and out-of-bounds selectors fail without fake buffers", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  assert.throws(() => f.api.lockPixels(f.texture), /live receiver/);
  assert.equal(f.data.field154[0], null); assert.equal(f.texture.field138, 1);
  const g = fixture(); g.texture.field13c = 10;
  assert.throws(() => g.api.lockPixels(g.texture), /variant slot/);
  assert.equal(g.texture.field138, 1);
});

test("zero pixel count allocates native minimum handle without requiring source/destination pixel access", () => {
  const f = fixture([]); f.texture.field14 = 0;
  const result = f.api.lockPixels(f.texture);
  assert.equal(result.length, 1); assert.equal(f.data.field154[0].field8, 0);
  assert.equal(result[0], 0x77);
});

test("pixel length uses wrapped signed native multiplication", () => {
  const f = fixture(); f.texture.field10 = 0x40000001; f.texture.field14 = 4;
  assert.deepEqual([...f.api.lockPixels(f.texture)], [9, 10, 12, 20]);
  assert.equal(f.data.field154[0].field8, 4);
});

test("palette writes read live forward source bytes, not an immutable clone", () => {
  const f = fixture([10, 20, 30, 40]), shared = new Uint8Array([10, 20, 30, 40, 99]);
  f.world.loadNativeTextureSource = () => {
    f.data.field134.field18 = { bytes: shared.subarray(0, 4) };
    f.memory.lock(f.data.field134, 1, 0);
  };
  f.world.globalAlloc = () => ({ bytes: shared.subarray(1) });
  f.texture.field11c = 1;
  f.api.lockPixels(f.texture);
  assert.deepEqual([...shared], [10, 10, 10, 10, 10]);
});

test("pixel truncation preserves completed writes and leaves source/cache locks", () => {
  const f = fixture([10, 19]); f.texture.field14 = 3;
  assert.throws(() => f.api.lockPixels(f.texture), /in-bounds pixel/);
  assert.deepEqual([...f.data.field154[0].field4], [10, 12, 0x77]);
  assert.equal(f.data.field134.fieldc, 1); assert.equal(f.texture.field138, 1);
});

test("last texture owner defaults to real image-data destruction and all cache handles", () => {
  const f = fixture(), owners = createNativeTextureOwnership(f.world);
  owners.lockPixels(f.texture); owners.unlockPixels(f.texture);
  const clone = createNativeTextureStorage(new Uint8Array(0x144));
  owners.constructCopy(clone, f.texture);
  assert.equal(f.data.fieldc, 2);
  owners.destroy(f.texture);
  assert.equal(f.data.fieldc, 1);
  owners.destroy(clone);
  assert.equal(f.data.fieldc, 0);
  assert.equal(f.data.field134.field18, null); assert.equal(f.data.field154[0], null);
  assert.equal(f.events.filter(e => e[0] === "free-handle").length, 2);
  assert.ok(f.events.some(e => e[0] === "free-object" && e[1] === f.data));
});

test("data destruction unlinks surviving texture references without inventing a count adjustment", () => {
  const f = fixture();
  f.api.destroyData(f.data, 0);
  assert.equal(f.texture.field134, null);
  assert.equal(f.texture.field128.field4, f.texture.field128);
  assert.equal(f.data.fieldc, 1);
  assert.equal(f.data.field0.address, 0x5a76ac);
});

test("last-owner destruction releases all ten cached variants and the shared source", () => {
  const f = fixture(), owners = createNativeTextureOwnership(f.world);
  for (let row = 0; row < 10; row++) {
    f.texture.field13c = row;
    owners.lockPixels(f.texture); owners.unlockPixels(f.texture);
  }
  owners.destroy(f.texture);
  assert.deepEqual(f.data.field154, Array(10).fill(null));
  assert.equal(f.events.filter(e => e[0] === "free-memory").length, 10);
  assert.equal(f.events.filter(e => e[0] === "free-handle").length, 11);
});

test("native variant deletion failure unwinds embedded source and head, not remaining variants", () => {
  const f = fixture(); f.api.lockPixels(f.texture);
  const cached = f.data.field154[0];
  f.world.destroyRawMemory = () => { throw nativeError(9); };
  assert.throws(() => f.api.destroyData(f.data), e => e.nativeCode === 9);
  assert.equal(f.data.field154[0], cached);
  assert.equal(f.data.field134.field18, null);
  assert.equal(f.texture.field134, null);
  assert.equal(f.events.some(e => e[0] === "free-object" && e[1] === f.data), false);
});

test("native data constructor failure unwinds only constructed head", () => {
  const f = fixture(), data = createNativeTextureDataStorage(new Uint8Array(0x184).fill(0x55));
  f.world.getShlGlobals = () => { throw nativeError(7); };
  assert.throws(() => f.api.constructData(data, null, f.texture.field4), e => e.nativeCode === 7);
  assert.equal(data.field0.address, 0x5a76ac);
  assert.equal(data.field4, data);
  assert.equal(data.field17c, 0x55555555);
  assert.equal(0 in data.field154, false);
});

test("async pixel provider fails explicitly after its synchronous prefix", () => {
  const f = fixture();
  f.world.loadNativeTextureSource = () => { f.data.field17c = 12; return Promise.resolve(); };
  assert.throws(() => f.api.lockPixels(f.texture), /synchronous loadNativeTextureSource/);
  assert.equal(f.data.field17c, 12); assert.equal(f.texture.field138, 1);
});
