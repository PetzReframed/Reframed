import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory, nativeRuntimeMemoryFor, nativeRuntimeSpan, nativeRuntimePointerSlots } from "../../web/shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "../../web/petz/native-actor-storage.js";

// Registration (value -> allocation) is observable only through the heap API:
// owner, bytes, locate (nativeRuntimeMemoryFor), bindView's owner rule and
// register's identity rule. These cases hold for the former WeakMap and the
// private-field registration alike, including values that cannot be extended,
// proxies, functions, and values from another heap; registration adds no
// visible own property.
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };
const heap = () => createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
const keys = value => [Object.getOwnPropertyNames(value), Object.getOwnPropertySymbols(value).map(String), Object.isExtensible(value)];

test("registration lookups for ordinary, frozen, sealed, proxy and function views", () => {
  const memory = heap(), other = heap(), alloc = memory.hostServices.allocateNativePetConstruction;
  const a = alloc(64), b = alloc(32), foreign = other.hostServices.allocateNativePetConstruction(16);
  const before = keys(a);
  assert.equal(memory.owner(a), a); assert.equal(nativeRuntimeMemoryFor(a), memory);
  assert.deepEqual(keys(a), before, "an allocation gains no visible property");
  const sub = memory.bytes(a, 8, 8), subKeys = keys(new Uint8Array(8));
  assert.equal(memory.owner(sub), a); assert.deepEqual(keys(sub), subKeys);
  const views = { plain: {}, array: [], frozen: Object.freeze({}), sealed: Object.seal([]), preventExtensions: Object.preventExtensions({}), proxy: new Proxy({}, {}), fn: function () {} };
  for (const [name, view] of Object.entries(views)) {
    const shape = keys(view);
    assert.equal(memory.bindView(view, a), view, name);
    assert.equal(memory.owner(view), a, name);
    assert.equal(nativeRuntimeMemoryFor(view), memory, name);
    assert.equal(memory.bindView(view, a), view, `${name} rebinding to the same owner`);
    assert.match(outcome(() => memory.bindView(view, b)).error, /unchanging view owner/, name);
    assert.match(outcome(() => other.bindView(view, foreign)).error, /unchanging view owner|owned allocation/, name);
    assert.deepEqual(keys(view), shape, `${name} gains no visible property`);
  }
  // A view frozen after binding keeps its owner.
  const later = []; memory.bindView(later, b); Object.freeze(later); assert.equal(memory.owner(later), b);
  // Unregistered values and primitives.
  for (const value of [{}, [], new Uint8Array(4), 0, null, undefined, "x", 7]) assert.equal(nativeRuntimeMemoryFor(value), null);
  assert.match(outcome(() => memory.owner({})).error, /owned allocation/);
  assert.match(outcome(() => memory.owner(foreign)).error, /owned allocation/);
  // Identity rule: one storage registers once.
  const frame = new Uint8Array(16); memory.registerStackStorage(frame);
  assert.match(outcome(() => memory.registerStackStorage(frame)).error, /distinct allocation identity/);
  const frozenFrame = Object.preventExtensions(new Uint8Array(8)); memory.registerStackStorage(frozenFrame);
  assert.equal(memory.owner(frozenFrame), frozenFrame);
  assert.match(outcome(() => memory.registerStackStorage(frozenFrame)).error, /distinct allocation identity/);
  memory.releaseStackStorage(frozenFrame);
  assert.match(outcome(() => memory.owner(frozenFrame)).error, /not been freed/);
  // Freed allocations fail through every registered alias.
  memory.hostServices.freeNativePetConstruction(a);
  for (const value of [a, sub, views.frozen, views.proxy, views.fn]) assert.match(outcome(() => memory.owner(value)).error, /not been freed/);
  assert.equal(nativeRuntimeSpan(sub), null);
  assert.equal(nativeRuntimePointerSlots(b) !== null, true);
});

test("record projections and byte accesses resolve through registered subviews", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x40), views = createNativeHeapRecordViews(memory, raw);
  const record = views.record(0x10, 0x20); record.field4 = -5;
  assert.equal(new DataView(raw.buffer, raw.byteOffset).getInt32(0x14, true), -5);
  assert.equal(memory.owner(record), raw);
  const access = memory.createByteAccess(memory.bytes(raw, 4, 4));
  assert.equal(access().byteOffset, raw.byteOffset + 4);
  memory.writePointer(raw, 0x20, raw); assert.equal(memory.readPointer(raw, 0x20), raw);
  memory.hostServices.freeNativePetConstruction(raw);
  assert.match(outcome(() => access()).error, /not been freed/);
  assert.match(outcome(() => record.field4).error, /not been freed/);
});

test("aligned pointer slices use their own bounds and remain tied to the allocation lifetime", () => {
  const slab = new Uint8Array(128);
  const memory = heap(), raw = memory.registerStackStorage(slab.subarray(3, 83));
  const slice = memory.bytes(raw, 5, 12);
  const target = memory.hostServices.allocateNativePetConstruction(16);
  memory.writePointer(slice, 8, target);
  assert.equal(memory.readPointer(slice, 8), target);
  assert.equal(new DataView(slab.buffer).getUint32(16, true), memory.token(target));
  assert.throws(() => memory.readPointer(raw, 0), /DWORD-aligned/);
  assert.throws(() => memory.readPointer(slice, 10), /DWORD-aligned/);
  assert.throws(() => memory.readPointer(slice, 12), /in-bounds pointer/);
  assert.throws(() => heap().readPointer(slice, 0), /owned allocation/);
  memory.releaseStackStorage(raw);
  assert.throws(() => memory.writePointer(slice, 0, target), /not been freed/);

  const transferred = memory.registerStackStorage(new Uint8Array(32));
  const interior = memory.bytes(transferred, 8, 8);
  memory.writePointer(interior, 0, target);
  structuredClone(transferred.buffer, { transfer: [transferred.buffer] });
  assert.throws(() => memory.readPointer(interior, 0), /in-bounds pointer/);
  assert.throws(() => memory.readPointer(transferred, 0), /in-bounds pointer/);
});
