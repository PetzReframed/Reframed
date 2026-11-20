import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetStateNames } from "../../web/petz/native-pet-state-names.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

function fixture(input = "first\0second\0third\0\0") {
  const source = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const machine = { field38: 0, field3c: 0 }, actor = { stateMachine: machine };
  const objects = new Map(), events = [], globals = { field518: {} };
  const state = { code: 0, previousCode: -1, parameter: "" };
  const world = {
    allocateNativePetConstruction(size) {
      assert.equal(this, world); assert.equal(size, 32);
      const object = { pointerToken: (objects.size + 1) * 32 };
      objects.set(object.pointerToken, object); events.push(["new", object]); return object;
    },
    freeNativePetConstruction(object) { assert.ok(objects.delete(object.pointerToken)); events.push(["delete", object]); },
    resolveRawMemoryPointer(token) { assert.ok(objects.has(token)); return objects.get(token); },
    getShlGlobals() { return globals; },
    updateInitGasGuage(value) { assert.equal(value, globals); events.push(["progress"]); },
    findResource(module, id, type) { assert.equal(module, globals.field518); events.push(["find", id, type]); return { source }; },
    sizeofResource(module, resource) { return resource.source.length; },
    loadResource(module, resource) { events.push(["load"]); return resource; },
    lockResource(resource) { return resource.source; },
    freeResource(resource) { events.push(["release", resource]); },
    globalAlloc(flags, size) {
      events.push(["allocate", flags, size]);
      return { bytes: new Uint8Array(size).fill(flags & 0x40 ? 0 : 0xa5) };
    },
    globalLock(handle) { events.push(["lock", handle]); return handle.bytes; },
    globalUnlock(handle) { events.push(["unlock", handle]); },
    globalFree(handle) { assert.equal(this, world); events.push(["free", handle]); },
    getLastError() {},
    getRawMemoryErrorState() { return state; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  const api = createNativePetStateNames(actor, world);
  return { source, machine, actor, objects, events, globals, state, world, api,
    load: (count = 3, id = 1000) => api.load(machine, id, count),
    names: () => objects.get(machine.field38), indices: () => objects.get(machine.field3c) };
}
const native = code => Object.assign(new Error("native"), { nativeCode: code });
const offsets = f => [...new Uint32Array(f.indices().field18.bytes.buffer)];

test("real numeric-resource/XMemory defaults retain original names and publish uint32 index owner", () => {
  const f = fixture(); assert.equal(f.load(), undefined);
  assert.equal(typeof f.machine.field38, "number"); assert.equal(typeof f.machine.field3c, "number");
  assert.notEqual(f.machine.field38, f.machine.field3c);
  assert.deepEqual(offsets(f), [0, 6, 13]);
  assert.deepEqual(f.names().field18.bytes, f.source);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e.slice(1)), [[0x2002, f.source.length], [0x2042, 12]]);
  for (const memory of [f.names(), f.indices()]) { assert.equal(memory.fieldc, 0); assert.equal(memory.field4, null); }
  assert.equal(f.objects.size, 2);
});

test("empty name stops offsets and leaves remaining allocation-provided bytes unchanged", () => {
  const f = fixture("a\0\0later\0"); f.load(5); assert.deepEqual(offsets(f), [0, 2, 0, 0, 0]);
  const g = fixture("\0later\0"); g.load(3); assert.deepEqual(offsets(g), [0, 0, 0]);
});

test("count1 writes offset0 without dereferencing a null name pointer", () => {
  const f = fixture(); f.world.loadRawMemoryResource = () => {};
  f.load(1); assert.deepEqual(offsets(f), [0]);
});

test("count0 still attempts native offset0 write and fails instead of inventing an empty success", () => {
  const f = fixture(); assert.throws(() => f.load(0), /in-bounds offset DWORD/);
  assert.equal(f.names().fieldc, 1); assert.equal(f.indices().fieldc, 1);
});

test("unterminated input retains completed index writes and locks; bounded failure is explicit", () => {
  const f = fixture("one\0two"); assert.throws(() => f.load(3), /terminated state name/);
  assert.deepEqual(offsets(f), [0, 4, 0]);
  assert.equal(f.names().fieldc, 1); assert.equal(f.indices().fieldc, 1);
});

test("missing original resource catches native error, deletes names only and preserves prior indices", () => {
  const f = fixture(); f.machine.field3c = 0x4321; f.world.findResource = () => null;
  assert.equal(f.load(), undefined); assert.equal(f.machine.field38, 0); assert.equal(f.machine.field3c, 0x4321);
  assert.equal(f.state.previousCode, 4); assert.equal(f.state.code, 0); assert.equal(f.objects.size, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "diagnostic").at(-1), ["diagnostic", 0x64447c]);
});

test("catch deletes the live field38 replacement and reloads error state after diagnostic", () => {
  const f = fixture(); let first;
  f.world.loadRawMemoryResource = receiver => {
    first = receiver;
    const replacement = f.world.allocateNativePetConstruction(32);
    createNativeRawMemory(f.world).construct(replacement, null);
    f.machine.field38 = replacement.pointerToken; f.state.code = 11; throw native(99);
  };
  const diagnostic = f.world.reportRawMemoryDiagnostic;
  f.world.reportRawMemoryDiagnostic = (...args) => { diagnostic(...args); if (args[0] === 0x64447c) f.state.code = 17; };
  f.load(); assert.equal(f.state.previousCode, 17); assert.equal(f.machine.field38, 0);
  assert.equal(f.objects.size, 1); assert.equal(f.objects.get(first.pointerToken), first);
});

test("constructor native unwind frees raw allocation, but second constructor failure is outside catch", () => {
  const f = fixture(); f.world.updateInitGasGuage = () => { f.state.code = 21; throw native(21); };
  f.load(); assert.equal(f.objects.size, 0); assert.equal(f.state.previousCode, 21);
  const g = fixture(); let calls = 0;
  g.world.updateInitGasGuage = () => { if (++calls === 2) throw native(22); };
  assert.throws(g.load, e => e.nativeCode === 22);
  assert.equal(g.objects.size, 1); assert.equal(g.names().fieldc, 1); assert.equal(g.machine.field3c, 0);
});

test("index allocation native failure propagates without deleting or unlocking names", () => {
  const f = fixture(); const allocate = f.world.globalAlloc;
  f.world.globalAlloc = (flags, size) => flags & 0x40 ? null : allocate(flags, size);
  assert.throws(f.load, e => e.nativeCode === 1);
  assert.equal(f.objects.size, 2); assert.equal(f.names().fieldc, 1); assert.equal(f.indices().field18, null);
  assert.equal(f.state.code, 1); assert.equal(f.state.previousCode, -1);
});

test("ordinary host/async errors propagate; no silent resource success or constructor unwind", () => {
  const f = fixture(); delete f.world.findResource; assert.throws(f.load, /findResource/); assert.equal(f.objects.size, 1);
  const g = fixture(); g.world.loadRawMemoryResource = () => Promise.resolve();
  assert.throws(g.load, /synchronous loadRawMemoryResource/); assert.equal(g.objects.size, 1);
  const h = fixture(); h.world.updateInitGasGuage = () => { throw new Error("host"); };
  assert.throws(h.load, /host/); assert.equal(h.objects.size, 1);
});

test("reload overwrites pointers without silently destroying earlier names or indices", () => {
  const f = fixture(); f.load(); const old = [f.names(), f.indices()]; f.load(2, 3000);
  assert.equal(f.objects.size, 4); assert.deepEqual(offsets(f), [0, 6]);
  assert.ok(old.every(value => [...f.objects.values()].includes(value)));
  assert.deepEqual(f.events.filter(e => e[0] === "find").map(e => e.slice(1)), [[1000, "STBL"], [3000, "STBL"]]);
});
