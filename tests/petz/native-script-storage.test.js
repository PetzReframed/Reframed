import { createNativeScriptStorage } from "/petz/native-script-storage.js";

export default async function(test, equal, assert) {
  const throws = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(text), error?.message ?? `Expected ${text}`);
  };
  const record = (value = 0) => ({
    field0: value, field4: value, field8: value, fieldc: value, field10: value,
    field14: value, field16: value, field18: value, field1a: value, field1c: value,
  });
  const fixture = (base, name, array, count = array?.length ?? 0, capacity = count) => ({
    stackReset: { [name]: array },
    execution: { [`field${(base + 4).toString(16)}`]: count, [`field${(base + 8).toString(16)}`]: capacity },
  });
  await test("native storage: canonical bindings never create execution arrays", () => {
    const actor = { execution: {}, stackReset: {} }, storage = createNativeScriptStorage(actor, {});
    for (const [base, name] of [[0x33a0, "normalActions"], [0x33ac, "specialActions"],
      [0x33b8, "baseActions"], [0x33d4, "downloadActionIndices"], [0x33e0, "downloadOffsets"]]) {
      const array = [];
      actor.stackReset[name] = array;
      assert(storage.pointer(base) === array);
      actor.stackReset[name] = null;
      equal(storage.pointer(base), null);
    }
    equal(actor.execution, {});
    throws(() => storage.pointer(0x9999), "known vector base");
    delete actor.stackReset.normalActions;
    throws(() => storage.pointer(0x33a0), "explicit null");
  });
  await test("native storage: empty loops and shrink never inspect irrelevant arrays", () => {
    const actor = { execution: { field33d8: 3, field33dc: 4, field33a4: 0, field33a8: 0 } };
    const storage = createNativeScriptStorage(actor, {});
    equal(storage.resizeWords(0x33d4, 0), 0x33d4);
    equal(storage.resizeActions(0x33a0, 0), 0x33a0);
    equal(storage.clearWords(0x33d4), 0x33d4);
    storage.zeroWords(undefined, 0);
    storage.copyActions(undefined, undefined, 0);
    storage.copyActions(undefined, undefined, -1);
    storage.copyActions(undefined, undefined, 0xffffffff);
    storage.clearLength(0x33d4);
    equal(actor.execution.field33d8, 0);
    equal(actor.execution.field33dc, 4);
    const empty = createNativeScriptStorage(null, null);
    empty.zeroWords(null, 0);
    empty.copyActions(null, null, 0);
  });
  await test("native storage: clear zeroes only live words, length clear touches no backing", () => {
    const words = [7, 8, 99], actor = fixture(0x33e0, "downloadOffsets", words, 2, 3);
    const storage = createNativeScriptStorage(actor, {});
    storage.clearWords(0x33e0);
    equal(words, [0, 0, 99]);
    equal(actor.execution.field33e4, 2);
    storage.clearLength(0x33e0);
    equal(actor.execution.field33e4, 0);
    equal(actor.execution.field33e8, 3);
    assert(storage.pointer(0x33e0) === words);
  });
  await test("native storage: word growth publishes capacity, initializes, copies, frees, zeroes tail", () => {
    const old = [7, -8], allocated = [91, 92, 93, 94], events = [];
    const actor = fixture(0x33d4, "downloadActionIndices", old);
    const world = {
      allocateScriptStorage(a, base, capacity, bytes) {
        assert(this === world && a === actor);
        assert(actor.stackReset.downloadActionIndices === old);
        equal(actor.execution.field33dc, 4);
        events.push([base, capacity, bytes]);
        return allocated;
      },
      freeScriptStorage(a, array, count) {
        assert(a === actor && this === world && array === old);
        assert(actor.stackReset.downloadActionIndices === allocated);
        equal(allocated, [7, -8, 93, 94]);
        equal(count, 2);
        events.push("free");
        return false;
      },
    };
    const storage = createNativeScriptStorage(actor, world);
    storage.resizeWords(0x33d4, 3);
    equal(events, [[0x33d4, 4, 16], "free"]);
    equal(allocated, [7, -8, 0, 94]);
    equal(actor.execution.field33d8, 3);
    storage.resizeWords(0x33d4, 1);
    equal(allocated, [7, -8, 0, 94]);
    storage.resizeWords(0x33d4, 2);
    equal(allocated, [7, 0, 0, 94]);
  });
  await test("native storage: action growth initializes objects and preserves record identities", () => {
    const old = [record(3)], allocated = [{}, {}], first = allocated[0], second = allocated[1];
    old[0].field14 = -32768; old[0].field16 = 32767;
    old[0].field18 = -1; old[0].field1a = -1234; old[0].field0 = 0xffffffff;
    const actor = fixture(0x33a0, "normalActions", old);
    const world = {
      allocateScriptStorage(a, base, capacity, bytes) {
        equal([base, capacity, bytes], [0x33a0, 2, 64]);
        return allocated;
      },
      freeScriptStorage(a, array, count) { assert(array === old); equal(count, 1); },
    };
    createNativeScriptStorage(actor, world).resizeActions(0x33a0, 2);
    assert(allocated[0] === first && allocated[1] === second);
    equal(allocated[0], { ...old[0], field0: -1 });
    equal(allocated[1], record());
    equal(actor.execution.field33a4, 2);
  });
  await test("native storage: forward overlapping action records are not snapshots", () => {
    const a = record(1), b = record(2), c = record(3);
    createNativeScriptStorage(null, null).copyActions([b, c], [a, b], 2);
    equal(b, record(1)); equal(c, record(1));
    const source = record(5), dest = record(), log = [];
    Object.defineProperty(dest, "field0", {
      set(value) { log.push(value); source.field4 = 99; }, enumerable: true,
    });
    createNativeScriptStorage(null, null).copyActions([dest], [source], 1);
    equal(log, [5]); equal(dest.field4, 99);
  });
  await test("native storage: packed halfwords are captured before destination writes", () => {
    const source = record(1), dest = record();
    source.field14 = -2; source.field16 = -3;
    let low;
    Object.defineProperty(dest, "field14", {
      set(value) { low = value; source.field16 = 17; }, enumerable: true,
    });
    createNativeScriptStorage(null, null).copyActions([dest], [source], 1);
    equal(low, -2); equal(dest.field16, -3); equal(source.field16, 17);
  });
  await test("native storage: reached copy failure preserves completed DWORD prefix", () => {
    const source = record(2), dest = record(9);
    delete source.field16;
    throws(() => createNativeScriptStorage(null, null).copyActions([dest], [source], 1), "action.field16");
    equal([dest.field0, dest.field10, dest.field14, dest.field16, dest.field1c], [2, 2, 9, 9, 9]);
    throws(() => createNativeScriptStorage(null, null).copyActions([{}], [null], 1), "action record");
  });
  await test("native storage: callback failures retain capacity and published pointer as reached", () => {
    const old = [4], actor = fixture(0x33d4, "downloadActionIndices", old);
    throws(() => createNativeScriptStorage(actor, {}).resizeWords(0x33d4, 2), "allocateScriptStorage");
    equal(actor.execution.field33dc, 2);
    assert(actor.stackReset.downloadActionIndices === old);
    actor.execution.field33dc = 1;
    const allocated = [99, 88];
    throws(() => createNativeScriptStorage(actor, {
      allocateScriptStorage: () => allocated,
    }).resizeWords(0x33d4, 2), "freeScriptStorage");
    assert(actor.stackReset.downloadActionIndices === allocated);
    equal(allocated, [4, 88]); equal(actor.execution.field33d8, 1);
    actor.execution.field33dc = 1;
    throws(() => createNativeScriptStorage(actor, {
      allocateScriptStorage: () => Promise.resolve([]),
    }).resizeWords(0x33d4, 2), "synchronous");
  });
  await test("native storage: allocation null is published and fails only on reached dereference", () => {
    const actor = fixture(0x33d4, "downloadActionIndices", null, 0, 0);
    throws(() => createNativeScriptStorage(actor, {
      allocateScriptStorage: () => null,
    }).resizeWords(0x33d4, 1), "allocated backing array");
    equal(actor.stackReset.downloadActionIndices, null);
    equal(actor.execution.field33dc, 1); equal(actor.execution.field33d8, 0);
    const missing = fixture(0x33d4, "downloadActionIndices", null, 0, 0);
    throws(() => createNativeScriptStorage(missing, {
      allocateScriptStorage: () => undefined,
    }).resizeWords(0x33d4, 1), "explicit null");
  });
  await test("native storage: old nonnull zero-length allocations are freed, null is not", () => {
    for (const old of [[], null]) {
      const actor = fixture(0x33e0, "downloadOffsets", old, 0, 0), allocated = [99];
      let freed = 0;
      createNativeScriptStorage(actor, {
        allocateScriptStorage: () => allocated,
        freeScriptStorage(a, array, count) { assert(array === old); equal(count, 0); freed++; },
      }).resizeWords(0x33e0, 1);
      equal(freed, old === null ? 0 : 1); equal(allocated, [0]);
      assert(actor.stackReset.downloadOffsets === allocated);
    }
  });
  await test("native storage: allocation, initialization, and free mutations are reread live", () => {
    const old = [7, 8], allocated = [66, 77, 88, 99], replacement = [20, 21, 22, 23];
    const actor = fixture(0x33d4, "downloadActionIndices", old, 1, 2);
    let first = 66;
    Object.defineProperty(allocated, 0, {
      get: () => first,
      set(value) {
        first = value;
        actor.execution.field33d8 = 2;
        actor.stackReset.downloadActionIndices = replacement;
      },
    });
    createNativeScriptStorage(actor, {
      allocateScriptStorage() { actor.execution.field33d8 = 1; return allocated; },
      freeScriptStorage(a, array, count) {
        assert(array === old); equal(count, 2); equal(replacement, [7, 8, 22, 23]);
        actor.execution.field33d8 = 1;
      },
    }).resizeWords(0x33d4, 3);
    equal(first, 0); equal(allocated[1], 77);
    equal(replacement, [7, 0, 0, 23]);
    equal(actor.execution.field33d8, 3);
  });
  await test("native storage: allocation aliases are zeroed before their old values are copied", () => {
    const array = [7, 8], actor = fixture(0x33d4, "downloadActionIndices", array, 1, 1);
    createNativeScriptStorage(actor, {
      allocateScriptStorage: () => array,
      freeScriptStorage(a, old) { assert(old === array); },
    }).resizeWords(0x33d4, 2);
    equal(array, [0, 0]);
  });
  await test("native storage: old pointer is captured before allocation changes the binding", () => {
    const old = [7], replacement = [9], allocated = [11, 12];
    const actor = fixture(0x33d4, "downloadActionIndices", old);
    createNativeScriptStorage(actor, {
      allocateScriptStorage() {
        actor.stackReset.downloadActionIndices = replacement;
        return allocated;
      },
      freeScriptStorage(a, array) {
        assert(array === old);
        actor.stackReset.downloadActionIndices = replacement;
        actor.execution.field33d8 = 2;
      },
    }).resizeWords(0x33d4, 2);
    equal(allocated, [7, 12]); equal(replacement, [9]);
    assert(actor.stackReset.downloadActionIndices === replacement);
  });
  await test("native storage: initialization length is loaded before pointer publication", () => {
    const old = [7, 8], allocated = [11, 12, 13, 14];
    const actor = fixture(0x33d4, "downloadActionIndices", old, 1, 2);
    let current = old, initializedSecond;
    Object.defineProperty(actor.stackReset, "downloadActionIndices", {
      get: () => current,
      set(value) { current = value; actor.execution.field33d8 = 2; },
    });
    let first = allocated[0];
    Object.defineProperty(allocated, 0, {
      get: () => first,
      set(value) {
        if (value === 7) initializedSecond = allocated[1];
        first = value;
      },
    });
    createNativeScriptStorage(actor, {
      allocateScriptStorage: () => allocated, freeScriptStorage() {},
    }).resizeWords(0x33d4, 3);
    equal(initializedSecond, 12);
    equal(allocated, [7, 8, 0, 14]);
  });
  await test("native storage: missing post-allocation length fails before pointer publication", () => {
    const old = [7], actor = fixture(0x33d4, "downloadActionIndices", old);
    throws(() => createNativeScriptStorage(actor, {
      allocateScriptStorage() { delete actor.execution.field33d8; return [11, 12]; },
    }).resizeWords(0x33d4, 2), "field33d8");
    assert(actor.stackReset.downloadActionIndices === old);
    equal(actor.execution.field33dc, 2);
  });
  await test("native storage: action shrink retains tail objects, regrowth zeroes in place", () => {
    const array = [record(1), record(2), record(3)], second = array[1];
    const actor = fixture(0x33ac, "specialActions", array, 3, 3);
    const storage = createNativeScriptStorage(actor, {});
    storage.resizeActions(0x33ac, 1);
    equal(array[1], record(2)); equal(actor.execution.field33b0, 1);
    storage.resizeActions(0x33ac, 2);
    assert(array[1] === second);
    equal(array[1], record()); equal(array[2], record(3));
  });
  await test("native storage: signed doubling and allocation byte sizes wrap like x86", () => {
    for (const [base, name, capacity, count, expectedCapacity, bytes] of [
      [0x33d4, "downloadActionIndices", 0x40000000, 0x40000001, 0x40000001, 4],
      [0x33a0, "normalActions", 0x08000000, 0x08000001, 0x10000000, 0],
    ]) {
      const actor = fixture(base, name, null, 0, capacity);
      const storage = createNativeScriptStorage(actor, {
        allocateScriptStorage(a, b, cap, size) {
          equal([b, cap, size], [base, expectedCapacity, bytes]);
          throw new Error("allocation reached");
        },
      });
      throws(() => base === 0x33d4 ? storage.resizeWords(base, count) : storage.resizeActions(base, count), "allocation reached");
      equal(actor.execution[`field${(base + 8).toString(16)}`], expectedCapacity);
    }
  });
  await test("native storage: wrapped action initialization and tail sizes can be empty", () => {
    const actor = fixture(0x33b8, "baseActions", null, 0, 0x08000000);
    createNativeScriptStorage(actor, {}).resizeActions(0x33b8, 0x08000000);
    equal(actor.execution.field33bc, 0x08000000);
    const growth = fixture(0x33b8, "baseActions", null, 0x08000000, 0);
    throws(() => createNativeScriptStorage(growth, {
      allocateScriptStorage: () => [],
    }).resizeActions(0x33b8, 0x08000001), "allocated backing array");
    assert(Array.isArray(growth.stackReset.baseActions));
  });
  await test("native storage: zero loops use unsigned counts and preserve prefix before bounds failures", () => {
    const words = [7, 8];
    throws(() => createNativeScriptStorage(null, null).zeroWords(words, -1), "backing index");
    equal(words, [0, 0]);
    const actor = fixture(0x33a0, "normalActions", [record(8), null], 0, 2);
    throws(() => createNativeScriptStorage(actor, {}).resizeActions(0x33a0, 2), "action record");
    equal(actor.stackReset.normalActions[0], record());
    equal(actor.execution.field33a4, 0);
    throws(() => createNativeScriptStorage({ execution: {} }, {}).resizeWords(0x33e0, 0), "field33e8");
  });
}
