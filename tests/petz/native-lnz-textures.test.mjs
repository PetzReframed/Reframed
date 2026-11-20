import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzTextures } from "../../web/petz/native-lnz-textures.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";
import { createNativeTextureOwnership, createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { createNativeBallzTextures } from "../../web/petz/native-ballz-textures.js";

const bytes = value => Uint8Array.from([...value].map(c => c.charCodeAt(0)).concat(0));
const text = value => String.fromCharCode(...value.subarray(0, value.indexOf(0)));
const nativeError = code => Object.assign(new Error("native failure"), { nativeCode: code });

// These are injected CRT results and explicit source pixels, not a substitute
// parser or asset provider. The production module supplies neither boundary.
function fixture(rows = [{ path: bytes("Coat.bmp"), mode: 1 }]) {
  const events = [], cache = { field0: null, field4: 0, field8: 0 };
  const state = { code: 0, previousCode: -1, parameter: "unchanged" };
  const lines = rows.map((_, i) => bytes(`fixture line ${i}`)), decoded = new Map(lines.map((line, i) => [line, rows[i]]));
  const section = { field17c: { field10: { field4: lines, field8: lines.length }, field14: 0 } };
  const lnz = { field8cc: { field0: [], field4: 0, field8: 0 }, field8b8: null, field8d8: 77 };
  const pixels = Uint8Array.of(10, 19, 149, 150);
  const world = {
    readNativeLnzTextureRow(line, row) {
      assert.equal(this, world); events.push(["read", line, row]);
      assert.deepEqual(row, { width: 256, height: 256 });
      Object.assign(row, { end: false }, decoded.get(line));
    },
    destroyNativeLnzTextureRow(row) { assert.equal(this, world); events.push(["close", row]); },
    getNativeTextureCache() { assert.equal(this, world); return cache; },
    compareNativeTexturePaths(a, b) {
      const left = text(a).toLowerCase(), right = text(b).toLowerCase();
      return left === right ? 0 : left < right ? -1 : 1;
    },
    allocateNativeTextureCache(size) { return createNativeTextureCacheStorage(new Uint8Array(size)); },
    freeNativeTextureCache(allocation) { events.push(["free-cache", allocation]); },
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      const allocation = size === 0x144 ? createNativeTextureStorage(new Uint8Array(size).fill(0x66)) :
        size === 0x184 ? createNativeTextureDataStorage(new Uint8Array(size)) : new Array(size / 4);
      events.push(["allocate", size, allocation]);
      return allocation;
    },
    freeNativePetConstruction(allocation) { events.push(["free", allocation]); },
    getShlGlobals() { return null; },
    getRawMemoryLibrary(library) { const result = { parent: library }; events.push(["library", library, result]); return result; },
    deleteRawMemoryLibrary(library, flags) { events.push(["delete-library", library, flags]); },
    globalAlloc(_flags, size) { return { bytes: new Uint8Array(size) }; },
    globalLock(handle) { events.push(["lock", handle]); return handle.bytes; },
    globalUnlock(handle) { events.push(["unlock", handle]); },
    globalFree(handle) { events.push(["free-handle", handle]); },
    loadNativeTextureSource(data, texture) {
      events.push(["source", data, texture]);
      const memory = createNativeRawMemory(world);
      memory.allocate(data.field134, pixels.length, 2);
      memory.lock(data.field134, 0, 0).set(pixels);
    },
    getRawMemoryErrorState() { return state; },
    reportNativeLnzTextureLoadFailure(...args) { events.push(["warning", ...args]); },
  };
  const api = createNativeLnzTextures(world), ownership = createNativeTextureOwnership(world);
  return { world, api, ownership, events, cache, state, section, lnz, rows, lines, pixels };
}

test("canonical reached branch publishes real source clones, dimensions, byte path and count", () => {
  const path = Uint8Array.of(0xe9, 92, 65, 46, 98, 109, 112, 0, 0x44);
  const f = fixture([{ path, mode: 1 }]), library = {};
  f.lnz.field8b8 = library;
  assert.equal(f.api.populate(f.lnz, f.section), undefined);
  const owner = f.lnz.field8cc.field0[0], source = f.events.find(e => e[0] === "source")[2];
  assert.notEqual(owner, source);
  assert.equal(owner.field134.fieldc, 1);
  assert.equal(f.cache.field0[0].fieldc, owner.field134);
  assert.deepEqual([...owner.field18.subarray(0, 9)], [...path.subarray(0, 8), 0x66]);
  assert.deepEqual([owner.fieldc, owner.field10, owner.field14, owner.field11c, owner.field120], [256, 256, 256, 1, -1]);
  assert.deepEqual([f.lnz.field8cc.field4, f.lnz.field8cc.field8, f.lnz.field8d8], [1, 1, 1]);
  assert.equal(owner.field124.parent.parent, library);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === source));
  const sourceIndex = f.events.findIndex(e => e[0] === "source");
  const vectorIndex = f.events.findIndex(e => e[0] === "allocate" && e[1] === 4);
  assert.ok(sourceIndex < vectorIndex);
  assert.equal(f.events.at(-1)[0], "close");
  assert.equal(owner.field134.field134.fieldc, 0);
});

test("pointer views preserve generic clothing vector allocation identity through texture growth and cleanup", () => {
  const f = fixture(Array.from({length: 3}, () => ({path: bytes("Coat.bmp"), mode: 1})));
  const views = new WeakMap(), owners = new WeakMap(), raw = [];
  const pointerView = value => {
    if (!(value instanceof Uint8Array)) return value;
    if (!views.has(value)) {
      const slots = new Array(value.length / 4);
      views.set(value, slots); owners.set(slots, value);
    }
    return views.get(value);
  };
  const pointerOwner = value => owners.get(value) ?? value;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function(size) {
    if ([4,8,16].includes(size)) {
      const result = new Uint8Array(size).fill(0xa5); raw.push(result); return result;
    }
    return allocate.call(this, size);
  };
  const initial = new Uint8Array(0); raw.push(initial);
  f.lnz.field8cc.field0 = initial;
  createNativeLnzTextures(f.world, {pointerView, pointerOwner}).populate(f.lnz, f.section);
  assert.equal(f.lnz.field8cc.field4, 3); assert.equal(f.lnz.field8cc.field8, 4);
  assert.equal(f.lnz.field8cc.field0, raw.at(-1));
  const slots = pointerView(f.lnz.field8cc.field0);
  assert.equal(slots[0].field134, slots[1].field134);
  assert.equal(slots[1].field134, slots[2].field134);
  for (let i = 0; i < 3; i++) f.ownership.clearSlot(slots, i);
  f.world.freeNativePetConstruction(pointerOwner(slots));
  for (const allocation of raw) {
    assert.equal(f.events.filter(event => event[0] === "free" && event[1] === allocation).length, 1);
    assert.equal(f.events.some(event => event[0] === "free" && event[1] === pointerView(allocation)), false);
  }
});
test("pointer adaptation occurs only at a reached dereference after append count publication", () => {
  const f=fixture(), error=new Error("pointer backing boundary"), observations=[];
  const api=createNativeLnzTextures(f.world,{pointerView(value){
    observations.push([f.lnz.field8cc.field4,value]); throw error;
  }});
  assert.throws(()=>api.populate(f.lnz,f.section),value=>value===error);
  assert.equal(observations.length,1);
  assert.equal(observations[0][0],1);
  assert.equal(f.lnz.field8cc.field4,1); assert.equal(f.lnz.field8cc.field8,1);
  assert.equal(observations[0][1],f.lnz.field8cc.field0);
});

for (const [mode, flag, color] of [
  [-2147483648, 0, -1], [-1, 0, -1], [0, 0, -1], [1, 1, -1],
  [2, 1, 0], [9, 1, 0], [10, 1, 0], [19, 1, 0], [20, 1, 1],
  [149, 1, 13], [150, 1, 0], [2147483647, 1, 0],
]) {
  test(`signed native mode ${mode} produces flag ${flag} and preserved color ${color}`, () => {
    const f = fixture([{ path: bytes("coat"), mode }]);
    f.api.populate(f.lnz, f.section);
    const texture = f.lnz.field8cc.field0[0];
    assert.equal(texture.field11c, flag); assert.equal(texture.field120, color);
  });
}

test("explicit signed dimensions and overflowing aligned stride are not normalized", () => {
  const f = fixture([{ path: bytes("coat"), mode: 0, width: 2147483647, height: -2 }]);
  f.api.populate(f.lnz, f.section);
  const texture = f.lnz.field8cc.field0[0];
  assert.deepEqual([texture.fieldc, texture.field10, texture.field14], [2147483647, -2, -2147483648]);
});

test("end-prefix row stops before allocation, closes stream and does not fetch following row", () => {
  const f = fixture([{ end: true }, { path: bytes("never"), mode: 1 }]);
  f.world.destroyNativeLnzTextureRow = row => { f.events.push(["close"]); row.end = false; };
  f.api.populate(f.lnz, f.section);
  assert.equal(f.section.field17c.field14, 1);
  assert.deepEqual(f.events.map(e => e[0]), ["read", "close"]);
  assert.equal(f.lnz.field8d8, 0);
});

for (const terminator of [null, 0, bytes("")]) {
  test(`433050 does not advance past ${terminator instanceof Uint8Array ? "empty" : terminator} line`, () => {
    const f = fixture();
    f.section.field17c.field10.field4[0] = terminator;
    delete f.world.readNativeLnzTextureRow;
    f.api.populate(f.lnz, f.section);
    assert.equal(f.section.field17c.field14, 0);
    assert.equal(f.lnz.field8d8, 0);
  });
}

test("replacement destroys existing entries, retains capacity and never invents a parser on empty input", () => {
  const f = fixture();
  f.api.populate(f.lnz, f.section);
  const backing = f.lnz.field8cc.field0, owner = backing[0], data = owner.field134;
  f.section.field17c.field10 = null;
  delete f.world.readNativeLnzTextureRow;
  f.api.populate(f.lnz, f.section);
  assert.equal(f.lnz.field8cc.field0, backing); assert.equal(backing[0], null);
  assert.deepEqual([f.lnz.field8cc.field4, f.lnz.field8cc.field8, f.lnz.field8d8], [0, 1, 0]);
  assert.equal(data.fieldc, 0); assert.equal(f.cache.field0[0].fieldc, null);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === owner));
});

test("vector growth owns deep texture copies and shares images without leaking temporary owners", () => {
  const f = fixture([1, 2, 3].map(i => ({ path: bytes(`coat${i}`), mode: 0 })));
  f.api.populate(f.lnz, f.section);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate" && e[1] < 0x100).map(e => e[1]), [4, 8, 16]);
  assert.deepEqual([f.lnz.field8cc.field4, f.lnz.field8cc.field8], [3, 4]);
  for (const owner of f.lnz.field8cc.field0.slice(0, 3)) assert.equal(owner.field134.fieldc, 1);
  assert.equal(f.events.filter(e => e[0] === "free" && Array.isArray(e[1])).length, 3);
});

for (const stage of ["lock", "unlock"]) {
  test(`probe catches native ${stage} error, clears live error code, logs and appends null`, () => {
    const f = fixture();
    f.state.code = 71;
    f.world[stage === "lock" ? "lockNativeTexturePixels" : "unlockNativeTexturePixels"] = () => { throw nativeError(7); };
    f.api.populate(f.lnz, f.section);
    assert.equal(f.state.previousCode, 71); assert.equal(f.state.code, 0);
    assert.equal(f.state.parameter, "unchanged");
    assert.deepEqual(f.lnz.field8cc.field0, [null]); assert.equal(f.lnz.field8d8, 1);
    const warning = f.events.find(e => e[0] === "warning");
    assert.deepEqual(warning.slice(1, 3), [0x40, 0x640c6c]);
    assert.equal(text(warning[3]), "Coat.bmp");
    assert.equal(f.cache.field0[0].fieldc, null);
  });
}

test("probe ignores a null virtual lock result, calls live replacement unlock and does not fabricate failure", () => {
  const f = fixture(), alternate = {};
  f.world.lockNativeTexturePixels = owner => {
    const original = owner.field0;
    owner.field0 = alternate;
    f.world.unlockNativeTexturePixels = current => {
      assert.equal(current, owner); current.field0 = original; f.events.push(["virtual-unlock"]);
    };
    return null;
  };
  f.api.populate(f.lnz, f.section);
  assert.ok(f.events.some(e => e[0] === "virtual-unlock"));
  assert.ok(f.lnz.field8cc.field0[0]);
  assert.equal(f.events.some(e => e[0] === "warning"), false);
});

test("contract errors and async virtual callbacks are not converted into successful null entries", () => {
  for (const callback of [() => { throw new Error("host failure"); }, () => Promise.resolve(null)]) {
    const f = fixture();
    f.world.lockNativeTexturePixels = callback;
    assert.throws(() => f.api.populate(f.lnz, f.section), /host failure|synchronous lockNativeTexturePixels/);
    assert.equal(f.lnz.field8cc.field4, 0); assert.equal(f.lnz.field8d8, 77);
    assert.equal(f.events.some(e => e[0] === "warning"), false);
  }
});

test("null source allocation faults at probe rather than being silently accepted", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  assert.throws(() => f.api.populate(f.lnz, f.section), /live record/);
  assert.equal(f.lnz.field8cc.field4, 0);
});

test("native source construction failure frees source allocation and unwinds retained stream", () => {
  const f = fixture(); f.world.getNativeTextureCache = () => { throw nativeError(9); };
  assert.throws(() => f.api.populate(f.lnz, f.section), e => e.nativeCode === 9);
  const allocation = f.events.find(e => e[0] === "allocate")[2];
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === allocation));
  assert.equal(f.events.at(-1)[0], "close");
  assert.equal(f.lnz.field8cc.field4, 0); assert.equal(f.lnz.field8d8, 77);
});

test("native reserve failure destroys temporary source without rolling back published capacity", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => {
    if (size === 4) throw nativeError(8);
    return allocate.call(f.world, size);
  };
  assert.throws(() => f.api.populate(f.lnz, f.section), e => e.nativeCode === 8);
  assert.deepEqual([f.lnz.field8cc.field4, f.lnz.field8cc.field8, f.lnz.field8d8], [0, 1, 77]);
  assert.equal(f.cache.field0[0].fieldc, null);
  assert.equal(f.events.at(-1)[0], "close");
});

test("native appended-copy failure keeps incremented count and initialized null slot", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  let textures = 0;
  f.world.allocateNativePetConstruction = size => {
    if (size === 0x144 && ++textures === 2) throw nativeError(8);
    return allocate.call(f.world, size);
  };
  assert.throws(() => f.api.populate(f.lnz, f.section), e => e.nativeCode === 8);
  assert.equal(f.lnz.field8cc.field4, 1); assert.deepEqual(f.lnz.field8cc.field0, [null]);
  assert.equal(f.cache.field0[0].fieldc, null); assert.equal(f.events.at(-1)[0], "close");
});

test("null appended-copy allocation preserves the null slot and releases temporary source", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  let textures = 0;
  f.world.allocateNativePetConstruction = size =>
    size === 0x144 && ++textures === 2 ? null : allocate.call(f.world, size);
  f.api.populate(f.lnz, f.section);
  assert.equal(f.lnz.field8d8, 1); assert.deepEqual(f.lnz.field8cc.field0, [null]);
  assert.equal(f.cache.field0[0].fieldc, null);
});

test("reserve rereads count after allocation callbacks rather than caching a stale count", () => {
  const f = fixture([{ path: bytes("one"), mode: 0 }, { path: bytes("two"), mode: 0 }]);
  const allocate = f.world.allocateNativePetConstruction;
  let first;
  f.world.allocateNativePetConstruction = size => {
    if (size === 8) {
      first = f.lnz.field8cc.field0[0];
      f.lnz.field8cc.field4 = 0;
    }
    return allocate.call(f.world, size);
  };
  f.api.populate(f.lnz, f.section);
  assert.deepEqual([f.lnz.field8cc.field4, f.lnz.field8cc.field8, f.lnz.field8d8], [1, 2, 1]);
  assert.equal(text(f.lnz.field8cc.field0[0].field18), "two");
  assert.equal(f.events.some(e => e[0] === "free" && e[1] === first), false);
  f.ownership.destroy(first, 1);
});

test("initial cleanup snapshots count while retaining live destructor callbacks", () => {
  const f = fixture([]), first = {}, second = {};
  Object.assign(f.lnz.field8cc, { field0: [first, second], field4: 2, field8: 2 });
  const destroyed = [];
  f.world.destroyNativeTexture = (texture, flags) => {
    assert.equal(flags, 1); destroyed.push(texture);
    f.lnz.field8cc.field4 = 0;
  };
  f.api.populate(f.lnz, f.section);
  assert.deepEqual(destroyed, [first, second]);
  assert.deepEqual(f.lnz.field8cc.field0, [null, null]);
});

test("separate source owners with matching descriptors reuse the same weak cached image", () => {
  const f = fixture([{ path: bytes("Coat"), mode: 1 }, { path: bytes("COAT"), mode: 1 }]);
  f.api.populate(f.lnz, f.section);
  const [a, b] = f.lnz.field8cc.field0;
  assert.notEqual(a, b); assert.equal(a.field134, b.field134); assert.equal(a.field134.fieldc, 2);
  assert.equal(f.events.filter(e => e[0] === "source").length, 1);
});

test("missing locale, asynchronous reader, malformed results and missing close are explicit boundaries", () => {
  for (const configure of [
    f => { delete f.world.readNativeLnzTextureRow; },
    f => { f.world.readNativeLnzTextureRow = () => Promise.resolve(); },
    f => { f.world.readNativeLnzTextureRow = () => {}; },
    f => { delete f.world.destroyNativeLnzTextureRow; },
  ]) {
    const f = fixture(); configure(f);
    assert.throws(() => f.api.populate(f.lnz, f.section), /getNativeLnzTextureLocale|readNativeLnzTextureRow|CRT end-prefix result|destroyNativeLnzTextureRow/);
    assert.equal(f.lnz.field8d8, 77);
  }
});

test("LnZ list -> Ballz copy -> source lock -> canonical LnZ reset -> last Ballz owner cleanup", () => {
  const f = fixture([{ path: bytes("Coat.bmp"), mode: 1, width: 4, height: 1 }]);
  const allocate = f.world.allocateNativePetConstruction;
  let constructing = true;
  f.world.allocateNativePetConstruction = size => {
    if (!constructing) return allocate.call(f.world, size);
    return size === 0x1c ? { pointerToken: 0xf1000001 } : size === 0 ? [] : {};
  };
  const construction = createNativeLnzConstruction(f.world), lnz = {};
  construction.construct(lnz, null); constructing = false;
  f.api.populate(lnz, f.section);
  lnz.field8 = 1; lnz.fieldc = 0; lnz.field8dc[0].field0 = 0;
  const node = { field184: lnz, field10dc: null, field10e0: 0, field10e4: 0 };
  node.fieldc = node;
  const ballz = createNativeBallzTextures({}, f.world);
  ballz.load(node, false);
  const owner = node.field10dc[0], data = owner.field134;
  assert.equal(data.fieldc, 2);
  assert.deepEqual([...f.ownership.lockPixels(owner)], [...f.pixels]);
  f.ownership.unlockPixels(owner);
  construction.reset(lnz);
  assert.equal(lnz.field8cc.field4, 0); assert.equal(lnz.field8d8, 0);
  assert.equal(data.fieldc, 1); assert.equal(f.cache.field0[0].fieldc, data);
  lnz.field8 = 0;
  ballz.load(node, false);
  assert.equal(data.fieldc, 0); assert.equal(f.cache.field0[0].fieldc, null);
  assert.equal(f.events.filter(e => e[0] === "source").length, 1);
});
