import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory, nativeByteDataView, nativeRuntimeByteDataView, nativeRuntimePointerWordsAreDirect } from "../web/native-runtime-memory.js";
import { createNativeActorStorage, createNativeHeapRecordViews, nativeActorHasFudgerAlias, nativeHeapRecordHasDirectFields } from "../web/native-actor-storage.js";

// Differential checks for the update-cost fast paths: each path must give the
// same values, bytes and error messages as the mechanism it replaces.
const pattern = n => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
const heap = () => createNativeRuntimeMemory({ allocateBytes: n => pattern(n) });
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };
function random(seed) { return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32; }
const FUDGER_BYTES = [4, 0x34, 0x70, 0x7c];
const fudgerNames = () => {
  const names = [];
  for (let index = 0; index < 59; index++) for (let relative = 0; relative < 0xb8; relative += 4) {
    names.push([`${FUDGER_BYTES.includes(relative) ? "flag" : "field"}${(0x1e0 + index * 0xb8 + relative).toString(16)}`, index, `field${relative.toString(16)}`]);
  }
  return names;
};

// The former construction: one own accessor per name, closing over the
// actor's Fudger record, on the execution record.
function referenceActor(memory, raw) {
  const views = createNativeHeapRecordViews(memory, raw);
  const unsigned = [0x28, 0x2c, 0x38, 0x3c, 0x40, 0x44, 0x48, 0x4c, 0x50, 0x54, 0x58, 0x5c, 0x60, 0x64, 0x88, 0x8c, 0x90, 0x94, 0xa0, 0xa4, 0xb0, 0xb4];
  const execution = views.record(0, 0x3c6c), fudgers = [];
  for (let i = 0; i < 59; i++) fudgers.push(views.record(0x1e0 + i * 0xb8, 0xb8, { bytes: FUDGER_BYTES, unsigned }));
  for (const [name, index, target] of fudgerNames()) Object.defineProperty(execution, name, {
    configurable: true, enumerable: true, get: () => fudgers[index][target], set: value => { fudgers[index][target] = value; },
  });
  return { execution, fudgers };
}

test("shared Fudger aliases read and write exactly as the former per-actor closures", () => {
  const sides = [heap(), heap()].map(memory => ({ memory, raw: memory.hostServices.allocateNativePetConstruction(0x3c6c) }));
  const [old, next] = sides;
  const reference = referenceActor(old.memory, old.raw), actor = createNativeActorStorage(next.memory, next.raw, "alpo");
  const names = fudgerNames(), rand = random(7);
  const values = [0, 1, -1, 255, 256, 0x7fffffff, -0x80000000, 0x9999999a, 0xfffffffe, "12", NaN, null];
  for (let step = 0; step < 6000; step++) {
    const [name] = names[Math.floor(rand() * names.length)];
    if (rand() < 0.5) {
      const value = values[Math.floor(rand() * values.length)];
      assert.deepEqual(outcome(() => { actor.execution[name] = value; }), outcome(() => { reference.execution[name] = value; }), `write ${name}`);
    }
    assert.deepEqual(outcome(() => actor.execution[name]), outcome(() => reference.execution[name]), `read ${name}`);
  }
  assert.deepEqual(next.memory.bytes(next.raw), old.memory.bytes(old.raw));
  for (const [name, index, target] of names) {
    assert.equal(actor.execution[name], actor.fudgers[`0x${(0x1e0 + index * 0xb8).toString(16)}`][target], name);
    assert.ok(name in actor.execution, name);
  }
  // Receivers that inherit from the execution record reach the same Fudgers.
  const inherited = Object.create(actor.execution);
  assert.equal(inherited.field1e8, actor.execution.field1e8);
  // Freed storage fails through the Fudger record's own lifetime check.
  next.memory.hostServices.freeNativePetConstruction(next.raw);
  old.memory.hostServices.freeNativePetConstruction(old.raw);
  for (const [name] of names.slice(0, 50)) assert.deepEqual(outcome(() => actor.execution[name]), outcome(() => reference.execution[name]), `freed ${name}`);
});

test("only an untouched inherited Fudger alias counts as already defined", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x3c6c);
  const actor = createNativeActorStorage(memory, raw, "alpo"), fudger = actor.fudgers["0x1e0"];
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", fudger, "field8"), true);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "flag1e4", fudger, "field4"), true);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", fudger, "fieldc"), false);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", actor.fudgers["0x298"], "field8"), false);
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field3d04", fudger, "field8"), false);
  assert.equal(nativeActorHasFudgerAlias({ field1e8: 0 }, "field1e8", fudger, "field8"), false);
  Object.defineProperty(actor.execution, "field1e8", { configurable: true, enumerable: true, value: 3, writable: true });
  assert.equal(nativeActorHasFudgerAlias(actor.execution, "field1e8", fudger, "field8"), false);
  // Alias names stay excluded from the direct-field fast paths; others stay direct.
  assert.equal(nativeHeapRecordHasDirectFields(actor.execution, ["field1ec"]), false);
  assert.equal(nativeHeapRecordHasDirectFields(actor.execution, ["field140", "field144"]), true);
});

test("records keep fast accessors past one thousand distinct field names", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x4000);
  const record = createNativeHeapRecordViews(memory, raw).record(0, 0x4000, { bytes: [8], words: [0x20], unsigned: [0x40] });
  const data = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  for (let offset = 0; offset < 0x4000 - 4; offset += 3) {
    const name = `field${offset.toString(16)}`, expected = offset === 8 ? data.getUint8(8) : offset === 0x20 ? data.getInt16(0x20, true) : offset === 0x40 ? data.getUint32(0x40, true) : data.getInt32(offset, true);
    assert.equal(record[name], expected, name);
  }
  assert.equal(record.constructor, Object);
  assert.equal(record.toString, Object.prototype.toString);
  assert.equal(Object.keys(record).join(), "backing");
});

test("record byte views equal the views of their checked bytes", () => {
  const memory = heap(), raw = memory.hostServices.allocateNativePetConstruction(0x80);
  const views = createNativeHeapRecordViews(memory, raw), record = views.record(0x10, 0x20);
  const view = nativeRuntimeByteDataView(record);
  assert.equal(view, nativeByteDataView(memory.bytes(record)));
  assert.equal(view.byteOffset, raw.byteOffset + 0x10);
  const custom = views.record(0x40, 0x10);
  Object.defineProperty(custom, "backing", { configurable: true, enumerable: true, writable: true, value: new Int32Array(raw.buffer, raw.byteOffset + 0x40, 4) });
  const customView = nativeRuntimeByteDataView(custom);
  assert.deepEqual([customView.byteOffset, customView.byteLength], [raw.byteOffset + 0x40, 16]);
  Object.defineProperty(custom, "backing", { value: new Uint8Array(32) });
  assert.deepEqual(outcome(() => nativeRuntimeByteDataView(custom)), outcome(() => memory.bytes(custom)));
  memory.hostServices.freeNativePetConstruction(raw);
  assert.deepEqual(outcome(() => nativeRuntimeByteDataView(record)), outcome(() => memory.bytes(record)));
});

test("direct pointer slots read and write as pointerWords elements", () => {
  for (const size of [0, 4, 30, 64]) {
    const sides = [heap(), heap()].map(memory => ({ memory, raw: memory.hostServices.allocateNativePetConstruction(size) }));
    const [old, next] = sides, items = [null, { address: 0x5aa34c }, { label: "a" }, 7];
    assert.equal(nativeRuntimePointerWordsAreDirect(next.memory), true);
    const rand = random(size + 3);
    for (let step = 0; step < 200; step++) {
      const index = Math.floor(rand() * (size / 4 + 2)) - 1, item = items[Math.floor(rand() * items.length)];
      const direct = () => {
        const count = next.memory.pointerWordCount(next.raw);
        if (!Number.isInteger(index) || index < 0 || index >= count) throw new Error("slot");
        return index * 4;
      };
      const viaArray = () => {
        const words = old.memory.pointerWords(old.raw);
        if (index < 0 || index >= words.length) throw new Error("slot");
        return index;
      };
      if (rand() < 0.5) assert.deepEqual(outcome(() => { next.memory.writePointer(next.raw, direct(), item); }), outcome(() => { old.memory.pointerWords(old.raw)[viaArray()] = item; }));
      const a = outcome(() => next.memory.readPointer(next.raw, direct())), b = outcome(() => old.memory.pointerWords(old.raw)[viaArray()]);
      assert.deepEqual(a, b);
    }
    assert.deepEqual(next.memory.bytes(next.raw), old.memory.bytes(old.raw));
    for (const side of sides) side.memory.hostServices.freeNativePetConstruction(side.raw);
    assert.deepEqual(outcome(() => next.memory.pointerWordCount(next.raw)), outcome(() => old.memory.pointerWords(old.raw)));
  }
  const replaced = heap();
  replaced.pointerWords = () => [];
  assert.equal(nativeRuntimePointerWordsAreDirect(replaced), false);
});
