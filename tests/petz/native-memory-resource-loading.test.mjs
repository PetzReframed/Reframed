import test from "node:test";
import assert from "node:assert/strict";
import { createNativeMemoryResourceLoading } from "../../web/petz/native-memory-resource-loading.js";
import { NATIVE_RAW_MEMORY_VTABLE } from "../../web/petz/native-raw-memory.js";

function fixture(input = [65, 13, 10, 0, 66, 0, 255]) {
  const source = Uint8Array.from(input), events = [], base = {}, first = {}, second = {};
  const state = { code: 0, previousCode: -1, parameter: "" };
  const memory = { field0: NATIVE_RAW_MEMORY_VTABLE, field18: null, field4: null,
    field8: 0, fieldc: 0, field1c: null };
  const world = {
    getShlGlobals() { assert.equal(this, world); return { field518: base }; },
    getRawMemoryLibraryHandles(library) { events.push(["modules", library]); return [first, second, null]; },
    findResource(module, id, type) { events.push(["find", module, id, type]); return { source }; },
    sizeofResource(module, resource) { events.push(["size", module]); return resource.source.length; },
    loadResource(module, resource) { events.push(["load", module]); return resource; },
    lockResource(handle) { events.push(["resource-lock"]); return handle.source; },
    freeResource(handle) { events.push(["resource-free", handle]); },
    globalAlloc(flags, size) { events.push(["allocate", flags, size]); return { bytes: new Uint8Array(size).fill(0xa5) }; },
    globalLock(handle) { events.push(["lock"]); return handle.bytes; },
    globalUnlock(handle) { events.push(["unlock", handle]); },
    globalFree(handle) { events.push(["free", handle]); },
    getLastError() { events.push(["last-error"]); },
    getRawMemoryErrorState() { return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  return { source, events, base, first, second, state, memory, world,
    load: (id = 1000, flags = 0, rethrow = 1) =>
      createNativeMemoryResourceLoading(world).load(memory, "STBL", id, flags, rethrow) };
}
const native = code => Object.assign(new Error("native"), { nativeCode: code });

test("numeric resource lookup preserves binary CR/NUL bytes and owns one load/unlock/release", () => {
  const f = fixture(); assert.equal(f.load(0x10000 + 1000, 7), 0);
  assert.deepEqual(f.events[0], ["find", f.base, 1000, "STBL"]);
  assert.deepEqual(f.events.find(e => e[0] === "allocate"), ["allocate", 0x2102, 7]);
  assert.deepEqual(f.memory.field18.bytes, f.source);
  assert.equal(f.memory.fieldc, 0); assert.equal(f.memory.field4, null);
  assert.deepEqual(f.events.slice(-2).map(e => e[0]), ["unlock", "resource-free"]);
});

test("owned library searches its first module only, including null, without shell fallback", () => {
  const f = fixture(); f.memory.field1c = {};
  f.world.getShlGlobals = () => assert.fail("no shell fallback");
  f.world.findResource = (module, id, type) => {
    assert.equal(module, f.first); assert.equal(id, 1000); assert.equal(type, "STBL"); return null;
  };
  assert.equal(f.load(1000, 0, 0), 4);
  assert.equal(f.state.previousCode, 4); assert.equal(f.state.code, 0);
  assert.equal(f.events.filter(e => e[0] === "allocate").length, 0);
});

test("missing resource reports signed full ID and rethrows current error after second diagnostic", () => {
  const f = fixture(); f.world.findResource = () => null;
  assert.throws(() => f.load(0xffffffff), e => e.nativeCode === 4);
  assert.equal(f.state.parameter, "-1"); assert.equal(f.state.code, 4);
  assert.deepEqual(f.events.filter(e => e[0] === "diagnostic").map(e => e[3]), [0x2d2, 0x2e7]);
});

test("resource-load failure is code5 and low byte alone controls rethrow", () => {
  const f = fixture(); f.world.loadResource = () => null;
  assert.equal(f.load(3000, 0, 0x100), 5);
  assert.equal(f.state.previousCode, 5); assert.equal(f.state.code, 0);
  assert.equal(f.events.filter(e => e[0] === "resource-free").length, 0);
});

test("zero-size resource still loads, allocates minimum byte and releases without pointer dereference", () => {
  const f = fixture([]); f.world.lockResource = () => null;
  assert.equal(f.load(), 0); assert.equal(f.memory.field8, 0);
  assert.equal(f.memory.field18.bytes.length, 1);
  assert.equal(f.memory.field18.bytes[0], 0xa5);
});

test("allocation ErrorType releases resource before rethrow, preserving published backing prefix", () => {
  const f = fixture(); f.world.globalAlloc = () => null;
  assert.throws(f.load, e => e.nativeCode === 1);
  const labels = f.events.map(e => e[0]);
  assert.ok(labels.indexOf("resource-free") < labels.lastIndexOf("diagnostic"));
  assert.equal(f.memory.field18, null); assert.equal(f.state.code, 1);
});

test("native lock failure does not unlock/free destination and return uses shared error state", () => {
  const f = fixture(); f.world.lockResource = () => { f.state.code = 23; throw native(99); };
  assert.equal(f.load(1000, 0, 0), 23);
  assert.equal(f.memory.fieldc, 1); assert.equal(f.memory.field4, f.memory.field18.bytes);
  assert.equal(f.state.previousCode, 23); assert.equal(f.state.code, 0);
  assert.equal(f.events.filter(e => e[0] === "unlock" || e[0] === "free").length, 0);
});

test("host errors and missing/asynchronous providers are not caught as ErrorType", () => {
  const f = fixture(); const error = new Error("host");
  f.world.lockResource = () => { throw error; };
  assert.throws(f.load, e => e === error);
  assert.equal(f.events.filter(e => e[0] === "resource-free").length, 0);
  const g = fixture(); delete g.world.findResource; assert.throws(g.load, /findResource/);
  const h = fixture(); h.world.findResource = () => Promise.resolve(null);
  assert.throws(h.load, /synchronous findResource/);
});

test("unknown memory tables require virtual allocation, while real override receives masked flags", () => {
  const f = fixture(); f.memory.field0 = 123;
  assert.throws(f.load, /allocateRawMemory/);
  const g = fixture(); g.world.allocateRawMemory = (receiver, size, flags) => {
    assert.equal(receiver, g.memory); assert.equal(flags, 6);
    receiver.field18 = { bytes: new Uint8Array(size) }; receiver.field8 = size;
  };
  assert.equal(g.load(1000, 7), 0); assert.deepEqual(g.memory.field18.bytes, g.source);
});

test("copy preserves x86 forward DWORD then byte overlap rather than whole-source snapshot", () => {
  const f = fixture([1, 2, 3, 4, 5, 6, 7]); const shared = new Uint8Array(8);
  shared.set(f.source);
  f.world.globalAlloc = () => ({ bytes: shared.subarray(1) });
  f.world.lockResource = () => shared.subarray(0, 7);
  f.load(); assert.deepEqual([...shared], [1, 1, 2, 3, 4, 4, 4, 4]);
});
