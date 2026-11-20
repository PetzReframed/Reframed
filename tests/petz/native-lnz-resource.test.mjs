import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzResource, createNativeLnzResourceStorage } from "../../web/petz/native-lnz-resource.js";
import { NATIVE_RAW_MEMORY_VTABLE } from "../../web/petz/native-raw-memory.js";
import { createNativeLnzParser } from "../../web/petz/native-lnz-parser.js";
import {
  createNativeResourceLibrary, createBorrowedNativeResourceLibrary,
  createNativeResourceLibraryStorage, createNativeResourceLibraryPointerStorage,
} from "../../web/petz/native-resource-library.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const nativeError = code => Object.assign(new Error("native"), { nativeCode: code });

function fixture(capacity = 0) {
  const section = { field170: {
    field0: createNativeLnzResourceStorage(new Uint8Array(capacity * 32).fill(0xcc)),
    field4: 0, field8: capacity,
  } };
  const events = [], state = { code: 77 }, handles = new Set(), libraries = new Set();
  const world = {
    getShlGlobals() { return null; },
    allocateNativePetConstruction(size) {
      events.push(["allocateVector", size]);
      return createNativeLnzResourceStorage(new Uint8Array(size).fill(0xcc));
    },
    freeNativePetConstruction(value) { events.push(["freeVector", value]); },
    globalAlloc(flags, size) {
      const handle = { bytes: new Uint8Array(size).fill(0xaa), freed: false, locks: 0 };
      handles.add(handle); events.push(["allocate", flags, size]); return handle;
    },
    globalLock(handle) {
      assert.equal(handle.freed, false); handle.locks++;
      events.push(["lock", handle]); return handle.bytes;
    },
    globalUnlock(handle) { handle.locks--; events.push(["unlock", handle]); },
    globalFree(handle) { handle.freed = true; handles.delete(handle); events.push(["free", handle]); },
    getRawMemoryLibrary(source) {
      const clone = { source, freed: false };
      libraries.add(clone); events.push(["clone", source, clone]); return clone;
    },
    deleteRawMemoryLibrary(library, flags) {
      assert.equal(flags, 1); assert.equal(library.freed, false);
      library.freed = true; libraries.delete(library); events.push(["deleteLibrary", library]);
    },
    freeRawMemoryObject(memory) { events.push(["freeObject", memory]); },
    getRawMemoryErrorState() { return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["memoryDiagnostic", ...args]); },
    reportNativeLnzSectionsDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  return { section, events, state, handles, libraries, world, api: createNativeLnzResource(world) };
}

test("433120 appends owned NUL-truncated text, clones libraries, and retains its last lock", () => {
  const f = fixture(), source = bytes("[Texture List]\r\nend\0ignored"), library = {};
  const result = f.api.read(f.section, bytes("x.lnz"), library, source);
  const memory = f.section.field170.field0[0];
  assert.notEqual(result, source);
  assert.deepEqual(result, bytes("[Texture List]\r\nend"));
  source[0] = 0;
  assert.equal(result[0], 91);
  assert.deepEqual([f.section.field170.field4, f.section.field170.field8, memory.fieldc], [1, 1, 1]);
  assert.deepEqual([memory.field0, memory.field10, memory.field11, memory.field12, memory.field13],
    [NATIVE_RAW_MEMORY_VTABLE, 0, 0, 0, 0]);
  assert.notEqual(memory.field1c, library);
  assert.equal(memory.field1c.source, library);
  assert.deepEqual(f.events.filter(e => ["allocateVector", "allocate"].includes(e[0])),
    [["allocateVector", 32], ["allocate", 0x2002, result.length]]);
  assert.deepEqual(f.events.filter(e => ["lock", "unlock"].includes(e[0])).map(e => e[0]),
    ["lock", "unlock", "lock"]);
});

test("nonnull empty supplied text allocates one byte without any loading hooks", () => {
  const f = fixture(2);
  assert.deepEqual(f.api.read(f.section, null, null, Uint8Array.of(0, 88)), Uint8Array.of(0));
  assert.equal(f.section.field170.field8, 2);
  assert.equal(f.events.some(e => e[0] === "allocateVector"), false);
  assert.equal(f.section.field170.field0[1].field8, -858993460);
});

test("reset releases exactly one lock; destroy drains remaining locks, library and optional object", () => {
  const f = fixture(), library = {};
  f.api.read(f.section, null, library, bytes("text"));
  const memory = f.section.field170.field0[0], clone = memory.field1c;
  memory.fieldc = 3;
  f.api.reset(memory);
  assert.equal(memory.fieldc, 2);
  assert.equal(f.events.filter(e => e[0] === "unlock").length, 1);
  assert.equal(f.api.destroy(memory, 1), memory);
  assert.deepEqual([memory.field18, memory.field1c, memory.fieldc, memory.field8], [null, null, 0, 0]);
  assert.equal(clone.freed, true);
  assert.equal(f.handles.size, 0); assert.equal(f.libraries.size, 0);
  assert.equal(f.events.at(-1)[0], "freeObject");
});

test("4427e0 frees before deleting old library, then resolves replacement clone hook live", () => {
  const f = fixture(), original = {}, next = {};
  f.api.read(f.section, null, original, bytes("x"));
  const memory = f.section.field170.field0[0], clone = memory.field1c;
  const start = f.events.length;
  f.world.deleteRawMemoryLibrary = function (value, flags) {
    assert.equal(this, f.world); assert.equal(value, clone); assert.equal(flags, 1);
    assert.equal(memory.field18, null); assert.equal(memory.field1c, clone);
    f.events.push(["delete"]);
    f.world.getRawMemoryLibrary = function (source) {
      assert.equal(this, f.world); assert.equal(source, next); assert.equal(memory.field1c, null);
      f.events.push(["replacementClone"]); return next;
    };
  };
  f.api.bind(memory, next);
  assert.equal(memory.field1c, next);
  assert.deepEqual(f.events.slice(start).map(e => e[0]), ["unlock", "free", "delete", "replacementClone"]);
});

test("434380 doubles capacity, shallow-copies ownership and destroys old records without transfer", () => {
  const f = fixture(1);
  f.api.read(f.section, null, {}, bytes("first"));
  const vector = f.section.field170, old = vector.field0, original = old[0];
  const handle = original.field18, library = original.field1c, locked = original.field4;
  original.field10 = 83; original.field11 = 91;
  f.api.reserve(vector, 2);
  assert.deepEqual([vector.field4, vector.field8, vector.field0.length], [1, 2, 2]);
  const replacement = vector.field0[0];
  assert.notEqual(replacement, original);
  assert.equal(replacement.field18, handle); assert.equal(handle.freed, true);
  assert.equal(replacement.field1c, library); assert.equal(library.freed, true);
  assert.equal(replacement.field4, locked); assert.equal(replacement.fieldc, 1);
  assert.equal(replacement.field10, 83); assert.equal(replacement.field11, 0);
  assert.deepEqual(f.events.at(-1), ["freeVector", old]);
  assert.equal(vector.field0[1].field8, -858993460);
});

test("reserve publishes capacity before allocator throw, leaving old pointer/count unchanged", () => {
  const f = fixture(1), vector = f.section.field170, old = vector.field0, error = nativeError(1);
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => f.api.reserve(vector, 3), thrown => thrown === error);
  assert.deepEqual([vector.field0, vector.field4, vector.field8], [old, 0, 3]);
});

test("native read catch removes appended record, destroys it, diagnoses and rethrows live code", () => {
  const f = fixture(1);
  f.world.globalLock = () => { throw nativeError(2); };
  f.world.reportNativeLnzSectionsDiagnostic = function (...args) {
    assert.equal(this, f.world); assert.equal(f.section.field170.field4, 0);
    assert.equal(f.handles.size, 0);
    assert.deepEqual(args, [0x63ac58, 0x63e0d8, 0x9e, 77]); f.state.code = 96;
  };
  assert.throws(() => f.api.read(f.section, null, {}, bytes("x")), error => error.nativeCode === 96);
  assert.equal(f.libraries.size, 0); assert.equal(f.section.field170.field8, 1);
});

// The running world has no reportNativeLnzSectionsDiagnostic: its name for the same trace (4098f0, "%s(%d) : Petz
// Exception %d thrown") is reportRawMemoryDiagnostic. A failed read reports there and rethrows the live code; before,
// it stopped with "Native LnZ resource requires reportNativeLnzSectionsDiagnostic."
test("native read catch reports through the world's raw memory trace when no LnZ hook is supplied", () => {
  const f = fixture(1), seen = [];
  f.world.globalLock = () => { throw nativeError(2); };
  delete f.world.reportNativeLnzSectionsDiagnostic;
  f.world.reportRawMemoryDiagnostic = function (...args) { assert.equal(this, f.world); seen.push(args); f.state.code = 96; };
  assert.throws(() => f.api.read(f.section, null, {}, bytes("x")), error => error.nativeCode === 96);
  assert.deepEqual(seen, [[0x63ac58, 0x63e0d8, 0x9e, 77]]);
  assert.equal(f.libraries.size, 0); assert.equal(f.section.field170.field8, 1);
});

test("host errors retain appended resource and prefix state; constructor throws precede catch", () => {
  const f = fixture(1), error = new Error("host");
  f.world.globalLock = () => { throw error; };
  assert.throws(() => f.api.read(f.section, null, null, bytes("x")), thrown => thrown === error);
  assert.equal(f.section.field170.field4, 1); assert.equal(f.handles.size, 1);
  assert.equal(f.section.field170.field0[0].fieldc, 1);
  const g = fixture(1), native = nativeError(3);
  g.world.getShlGlobals = () => { throw native; };
  assert.throws(() => g.api.read(g.section, null, null, bytes("x")), thrown => thrown === native);
  assert.equal(g.section.field170.field4, 1);
  assert.equal(g.events.some(e => e[0] === "diagnostic"), false);
});

test("unknown XMemory vtables require actual virtual dispatch; reset remains direct", () => {
  const f = fixture(1), memory = { field0: 123, fieldc: 0 };
  assert.throws(() => f.api.destroy(memory), /destroyRawMemory/);
  assert.throws(() => f.api.bind(memory, null), /freeRawMemory/);
  f.api.reset(memory);
  f.world.destroyRawMemory = function (receiver, flags) {
    assert.equal(this, f.world); assert.equal(receiver, memory); return flags;
  };
  assert.equal(f.api.destroy(memory, 4), 4);
  f.world.destroyRawMemory = () => Promise.resolve();
  assert.throws(() => f.api.destroy(memory), /synchronous/);
});

test("supplied text must explicitly contain NUL; failed copy lock stays native-locked", () => {
  const f = fixture(1);
  assert.throws(() => f.api.read(f.section, null, null, Uint8Array.of(65)), /NUL-terminated/);
  assert.equal(f.section.field170.field4, 1);
  const g = fixture(1);
  g.world.globalLock = () => Uint8Array.of();
  assert.throws(() => g.api.read(g.section, null, null, bytes("x")), /writable locked/);
  assert.equal(g.section.field170.field0[0].fieldc, 1);
  assert.equal(g.events.some(e => e[0] === "unlock"), false);
});

test("null-text path uses actual441ce0 library text loader, strips CR and retains final lock", () => {
  const f = fixture(1), module = {}, source = bytes("[Texture List]\r\nend").subarray(0, -1);
  const globals = { flag18: 0, field518: module, field52c: 0, field520: 0 };
  f.world.getShlGlobals = () => globals;
  f.world.updateInitGasGuage = value => { assert.equal(value, globals); };
  f.world.getRawMemoryLibraryHandles = library => { assert.ok(library.source); return [module, null]; };
  f.world.findResource = (value, name, type) => {
    assert.equal(value, module); assert.equal(name, "x"); assert.equal(type, "lnz"); return source;
  };
  f.world.sizeofResource = (value, resource) => resource.length;
  f.world.loadResource = (value, resource) => resource;
  f.world.lockResource = resource => resource;
  f.world.freeResource = resource => { assert.equal(resource, source); };
  const result = f.api.read(f.section, bytes("x.lnz"), {}, null);
  assert.deepEqual(result, bytes("[Texture List]\nend"));
  assert.equal(f.section.field170.field0[0].fieldc, 1);
});

test("null-text missing resource follows loading catches and outer433120 unwind", () => {
  const f = fixture(1);
  const globals = { flag18: 0, field518: {}, field52c: 0, field520: 0, field38: "" };
  Object.assign(f.world, {
    getShlGlobals: () => globals, updateInitGasGuage() {},
    findResource: () => null, getLastError: () => 0, fopen: () => null,
  });
  assert.throws(() => f.api.read(f.section, bytes("missing.lnz"), null), error => error.nativeCode === 14);
  assert.equal(f.section.field170.field4, 0);
  assert.equal(f.state.previousCode, 4);
  assert.deepEqual(f.events.at(-1), ["diagnostic", 0x63ac58, 0x63e0d8, 0x9e, 14]);
});

test("real library clone and parser preserve borrowed 4x4 texture rows until resource destruction", () => {
  const f = fixture(1), allocations = new Set();
  Object.assign(f.world, {
    allocateNativeResourceLibraryObject(size) {
      const allocation = createNativeResourceLibraryStorage(new Uint8Array(size));
      allocations.add(allocation); return allocation;
    },
    allocateNativeResourceLibraryPointers(size) {
      const allocation = createNativeResourceLibraryPointerStorage(new Uint8Array(size));
      allocations.add(allocation); return allocation;
    },
    freeNativeResourceLibraryObject(allocation) { assert.equal(allocations.delete(allocation), true); },
    freeNativeResourceLibraryPointers(allocation) { assert.equal(allocations.delete(allocation), true); },
    allocateNativePetConstruction(size) {
      return new Array(size % 20 === 0 ? size / 20 : size / 4);
    },
    getNativeLnzParserLocale() { return "C"; },
    seedNativeLnzSectionRandom(seed) { f.events.push(["seed", seed]); },
  });
  const libraries = createNativeResourceLibrary(f.world);
  f.world.getRawMemoryLibrary = libraries.clone;
  f.world.deleteRawMemoryLibrary = libraries.deleteLibrary;
  const imported = createBorrowedNativeResourceLibrary([{}]), originalHandles = imported.field10;
  Object.assign(f.section, {
    field104: 7, field108: new Int32Array(26), field194: 0,
    field198: { field0: null, field4: 0, field8: 0 },
    field17c: { field0: null, field4: 0, field8: 0, fieldc: 0, field10: null, field14: -1 },
  });
  const source = bytes("[Texture List]\nfixture.bmp 1 4,4\nend\n");
  const unchanged = source.slice();
  const resource = f.api.read(f.section, bytes("fixture.lnz"), imported, source);
  assert.equal(allocations.size, 3);
  assert.equal(createNativeLnzParser(f.world).parse(f.section, resource), null);
  const header = f.section.field17c.field0[0];
  assert.equal(header.field8, 3);
  assert.deepEqual(header.field4[2], Uint8Array.of(0));
  assert.equal(header.field0.buffer, resource.buffer);
  assert.equal(header.field4[0].buffer, resource.buffer);
  assert.equal(new TextDecoder().decode(header.field4[0].subarray(0, header.field4[0].indexOf(0))),
    "fixture.bmp 1 4,4");
  assert.deepEqual(source, unchanged);
  const memory = f.section.field170.field0[0];
  f.api.reset(memory); f.api.destroy(memory, 0);
  assert.equal(f.handles.size, 0); assert.equal(allocations.size, 0);
  assert.equal(imported.field10, originalHandles);
  assert.equal(imported.field10.length, 2);
});
