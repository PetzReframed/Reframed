// Differential checks for the construction fast paths: the Alpo ID snapshot's
// direct pointer slots, the bulk Fudger alias check and the one-pass scalar
// stores of Fudger construction. Each must give the same values, bytes and
// error messages as the mechanism it replaces.
import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory, nativeRuntimePointerWordsAreDirect } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage, nativeActorHasFudgerAlias, nativeActorHasFudgerAliases,
  tryWriteNativeHeapRecordScalars } from "../../web/petz/native-actor-storage.js";
import { createNativeAlpoIdAllocation } from "../../web/petz/native-alpo-id-allocation.js";

const FUDGER_BYTES = [4, 0x34, 0x70, 0x7c];
const aliasNames = index => Array.from({ length: 46 }, (_, i) => [
  `${FUDGER_BYTES.includes(i * 4) ? "flag" : "field"}${(0x1e0 + index * 0xb8 + i * 4).toString(16)}`, `field${(i * 4).toString(16)}`]);
function random(seed) { return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32; }
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };

// A heap whose pointer methods are wrapped is not direct, so the snapshot
// builds pointerWords arrays as before.
function idFixture(seed, direct, { actors = 24, grow = false, freeRegistry = false, overcount = 0 } = {}) {
  const next = random(seed), allocations = [], frees = [];
  const memory = createNativeRuntimeMemory({ allocateBytes: size => { const raw = new Uint8Array(size).fill(0xa5); allocations.push(raw); return raw; } });
  if (!direct) { const read = memory.readPointer; memory.readPointer = (...args) => read(...args); }
  assert.equal(nativeRuntimePointerWordsAreDirect(memory), direct);
  const allocate = memory.hostServices.allocateNativePetConstruction;
  const make = (id, unavailable) => ({ execution: { field0: { address: 0x5b7e28 }, field3694: id, flag1c8: unavailable } });
  const fill = count => {
    const raw = allocate(count * 4);
    for (let i = 0; i < count; i++) {
      const roll = next();
      memory.writePointer(raw, i * 4, roll < 0.1 ? null : make(100 + Math.floor(next() * 40), roll < 0.25 ? 1 : 0));
    }
    return raw;
  };
  const registry = { actors: fill(actors), count: actors + overcount, minimumId: 100 };
  const replacement = grow ? fill(actors + 8) : null;
  let screened = 0;
  const world = { ...memory.hostServices,
    getAlpoInitializationRegistry: () => registry,
    getReservedAlpoInitializationIds: () => ({ entries: [{ field0: 101 }, { field0: 117 }], count: 2 }),
    // Unknown tables reach this predicate; it can replace the live registry.
    isAlpoRegistryActorUnavailable(_owner, target) {
      if (grow && ++screened === 5) { registry.actors = replacement; registry.count = actors + 8; }
      return target.execution.flag1c8 !== 0;
    },
    freeNativePetConstruction(raw) { frees.push(raw.byteLength); memory.hostServices.freeNativePetConstruction(raw); },
  };
  if (freeRegistry) memory.hostServices.freeNativePetConstruction(registry.actors);
  return { allocations, frees, world, memory };
}
const idRun = (seed, direct, options) => {
  const f = idFixture(seed, direct, options);
  const result = outcome(() => createNativeAlpoIdAllocation({}, f.world).getUniqueId(100 + (seed % 30)));
  return { result, frees: f.frees, bytes: f.allocations.map(raw => Buffer.from(raw).toString("hex")), heap: f.memory.diagnostics().heapAllocations };
};

test("Alpo ID snapshots through direct pointer slots match pointerWords arrays", () => {
  for (let seed = 1; seed <= 40; seed++) {
    for (const options of [{}, { actors: 0 }, { actors: 1 }, { grow: true }, { actors: 70 }]) {
      const a = idRun(seed, true, options), b = idRun(seed, false, options);
      assert.deepEqual(a, b, `seed ${seed} ${JSON.stringify(options)}`);
      // A replaced registry can hold null at the captured post-predicate slot.
      if (!options.grow) assert.equal(a.result.error, undefined);
    }
  }
});

test("Alpo ID snapshot failures are identical", () => {
  for (const options of [{ freeRegistry: true }, { overcount: 3 }, { actors: 5, overcount: 1 }]) {
    const a = idRun(3, true, options), b = idRun(3, false, options);
    assert.deepEqual(a, b, JSON.stringify(options));
    assert.ok(a.result.error, JSON.stringify(options));
  }
});

test("the bulk Fudger alias check equals all 46 single checks", () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const actor = createNativeActorStorage(memory, memory.hostServices.allocateNativePetConstruction(0x3c6c), "alpo");
  const other = createNativeActorStorage(memory, memory.hostServices.allocateNativePetConstruction(0x3c6c), "alpo");
  const single = (owner, index, target) => aliasNames(index).every(([name, field]) => nativeActorHasFudgerAlias(owner, name, target, field));
  const fudgers = actor.fudgers ?? null;
  const record = index => fudgers?.[`0x${(0x1e0 + index * 0xb8).toString(16)}`];
  for (let index = 0; index < 59; index++) {
    const target = record(index);
    for (const [owner, value, i] of [[actor.execution, target, index], [actor.execution, record((index + 1) % 59), index],
      [other.execution, target, index], [{}, target, index], [actor.execution, target, 59], [actor.execution, target, -1]]) {
      assert.equal(nativeActorHasFudgerAliases(owner, i, value), single(owner, i, value), `index ${index}`);
    }
  }
  assert.equal(nativeActorHasFudgerAliases(actor.execution, 3, record(3)), true);
  const [name] = aliasNames(3)[7];
  Object.defineProperty(actor.execution, name, { configurable: true, value: 1 });
  assert.equal(nativeActorHasFudgerAliases(actor.execution, 3, record(3)), false);
  assert.equal(single(actor.execution, 3, record(3)), false);
});

test("one-pass scalar stores equal ordinary stores", () => {
  const values = [0, 1, -1, 255, 256, 0x7fffffff, -0x80000000, 0x9999999a, 0x3fc99999, -40000, 0.5];
  const run = (fast, seed) => {
    const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0x5c) });
    const actor = createNativeActorStorage(memory, memory.hostServices.allocateNativePetConstruction(0x3c6c), "alpo");
    const next = random(seed), names = [], stored = [];
    for (let i = 0; i < 40; i++) { names.push(`field${(Math.floor(next() * 46) * 4).toString(16)}`); stored.push(values[Math.floor(next() * values.length)]); }
    const target = actor.fudgers[`0x${(0x1e0 + (seed % 59) * 0xb8).toString(16)}`];
    let taken = false;
    if (fast) taken = tryWriteNativeHeapRecordScalars(target, names, stored);
    if (!taken) names.forEach((name, i) => { target[name] = stored[i]; });
    return { taken, bytes: Buffer.from(memory.bytes(actor)).toString("hex"), defined: names.map(name => name in target) };
  };
  for (let seed = 1; seed <= 30; seed++) {
    const a = run(true, seed), b = run(false, seed);
    assert.equal(a.taken, true);
    assert.deepEqual({ ...a, taken: false }, b, `seed ${seed}`);
  }
});

test("ineligible scalar stores decline without storing, and freed owners fail identically", () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0x5c) });
  const raw = memory.hostServices.allocateNativePetConstruction(0x3c6c), actor = createNativeActorStorage(memory, raw, "alpo");
  const target = actor.fudgers["0x1e0"], before = Buffer.from(memory.bytes(raw)).toString("hex");
  assert.equal(tryWriteNativeHeapRecordScalars(target, ["field0", "field8"], [1, null]), false);
  assert.equal(tryWriteNativeHeapRecordScalars(target, ["field0", "field8"], [1]), false);
  assert.equal(tryWriteNativeHeapRecordScalars(target, ["field0", "field1000"], [1, 2]), false);
  assert.equal(tryWriteNativeHeapRecordScalars(target, ["field0", "toString"], [1, 2]), false);
  assert.equal(tryWriteNativeHeapRecordScalars({}, ["field0"], [1]), false);
  Object.defineProperty(target, "field8", { configurable: true, writable: true, value: 3 });
  assert.equal(tryWriteNativeHeapRecordScalars(target, ["field0", "field8"], [1, 2]), false);
  delete target.field8;
  assert.equal(Buffer.from(memory.bytes(raw)).toString("hex"), before);
  const store = memory.hostServices.allocateNativePetConstruction(0x3c6c), other = createNativeActorStorage(memory, store, "alpo");
  memory.hostServices.freeNativePetConstruction(raw); memory.hostServices.freeNativePetConstruction(store);
  const fast = outcome(() => tryWriteNativeHeapRecordScalars(target, ["field0", "field4"], [1, 2]));
  const slow = outcome(() => { other.fudgers["0x1e0"].field0 = 1; });
  assert.deepEqual(fast, slow);
  assert.match(fast.error, /freed/);
});
