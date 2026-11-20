import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "../../web/petz/native-actor-storage.js";
import { createProxyHeapRecordViews } from "./native-heap-record-proxy-reference.js";

// Differential checks: the per-layout accessor records and the former Proxy
// records run identical operation sequences on identical heaps. Results,
// thrown messages and final bytes must agree, including after the owner is
// freed. Pointer values are compared by identity, since both heaps resolve
// tokens back to the same JavaScript references.
const pattern = n => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
function heaps(size, kind = "heap") {
  return [createProxyHeapRecordViews, createNativeHeapRecordViews].map(make => {
    const memory = createNativeRuntimeMemory({ allocateBytes: n => pattern(n) });
    const raw = kind === "stack" ? memory.registerStackStorage(pattern(size)) : memory.hostServices.allocateNativePetConstruction(size);
    return { memory, raw, make, views: make(memory, raw) };
  });
}
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };
function same(sides, label, operation) {
  const [old, next] = sides.map(operation);
  assert.deepEqual(next, old, label);
  return old;
}
const objects = [{ address: 0x5aa34c }, { address: 0x5a76d0 }, { label: "reference" }, {}];
function random(seed) { return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32; }

test("seeded field reads and writes agree with the Proxy records, including freed owners", () => {
  for (const kind of ["heap", "stack"]) for (let seed = 1; seed <= 12; seed++) {
    const next = random(seed), size = 0x80, sides = heaps(size, kind);
    const layouts = [[0, 0x40, { bytes: [4, 0x11], words: [8, 0x1e], unsigned: [0xc, 0x10, 0x14] }], [0x40, 0x30, {}], [0x50, 0x10, { unsigned: [0, 4] }], [0x70, 0x0c, { words: [2] }]];
    for (const side of sides) {
      side.pointers = [0x20, 0x44, 0x50];
      for (const p of side.pointers) side.views.pointers.add(p);
      side.records = layouts.map(([offset, length, types]) => side.views.record(offset, length, types));
    }
    const names = [];
    for (let relative = 0; relative < 0x48; relative++) names.push(`field${relative.toString(16)}`, `flag${relative.toString(16)}`);
    names.push("field04", "field0010", "flag01", "fieldA", "field-1", "backing", "toString", "constructor", "missing", "then");
    const values = [0, 1, -1, 0x7fffffff, -0x80000000, 0xffffffff, 0x1234567, 3.75, -2.5, "12", "x", true, null, NaN, ...objects];
    for (let step = 0; step < 400; step++) {
      const record = Math.floor(next() * layouts.length), name = names[Math.floor(next() * names.length)];
      const action = next();
      if (action < 0.55) same(sides, `${kind}/${seed}/${step} read ${record}.${name}`, side => {
        const result = outcome(() => side.records[record][name]);
        if (result.value instanceof Uint8Array) result.value = [...result.value];
        if (typeof result.value === "function") result.value = result.value.name;
        return result;
      });
      else if (action < 0.9) {
        const value = values[Math.floor(next() * values.length)];
        same(sides, `${kind}/${seed}/${step} write ${record}.${name}`, side => outcome(() => { side.records[record][name === "backing" ? "missing" : name] = value; return true; }));
      } else if (action < 0.95) {
        const offset = Math.floor(next() * size), byte = Math.floor(next() * 256);
        same(sides, `${kind}/${seed}/${step} raw`, side => { side.memory.bytes(side.raw)[offset] = byte; return true; });
      } else {
        const offset = Math.floor(next() * 0x40) & ~3;
        same(sides, `${kind}/${seed}/${step} late record`, side => outcome(() => Object.keys(side.views.record(offset, 8))));
      }
      same(sides, `${kind}/${seed}/${step} bytes`, side => [...side.memory.bytes(side.raw)]);
    }
    same(sides, `${kind}/${seed} pointer slots`, side => [...side.views.pointers].sort((a, b) => a - b));
    for (const side of sides) kind === "stack" ? side.memory.releaseStackStorage(side.raw) : side.memory.hostServices.freeNativePetConstruction(side.raw);
    for (const name of ["field0", "flag4", "field8", "field20", "field40", "field44", "toString"]) {
      same(sides, `${kind}/${seed} freed read ${name}`, side => { const r = outcome(() => side.records[0][name]); if (typeof r.value === "function") r.value = r.value.name; return r; });
      same(sides, `${kind}/${seed} freed write ${name}`, side => outcome(() => { side.records[1][name] = 5; return true; }));
    }
    same(sides, `${kind}/${seed} freed projection`, side => outcome(() => side.views.record(0x10, 4) && true));
    same(sides, `${kind}/${seed} freed views`, side => outcome(() => side.make(side.memory, side.raw) && true));
  }
});

test("own properties, embeds and wrapped receivers agree with the Proxy records", () => {
  const sides = heaps(0x40);
  for (const side of sides) {
    const outer = side.views.record(0, 0x40, { bytes: [4] }), inner = side.views.record(0x10, 0x10);
    side.views.pointers.add(0x14);
    Object.defineProperty(outer, "field10", { configurable: true, enumerable: true, value: inner, writable: true });
    Object.defineProperty(outer, "field20", { configurable: true, enumerable: true, get: () => outer.flag4 * 2, set: value => { outer.flag4 = value; } });
    side.outer = outer; side.inner = inner;
  }
  same(sides, "embedded and aliased reads", side => {
    const { outer, inner } = side;
    inner.field4 = objects[0]; outer.field20 = 9; outer.flag5 = 300;
    return [outer.field10 === inner, outer.field20, outer.flag4, outer.flag5, outer.field4, inner.field4 === objects[0], Object.keys(outer), Object.hasOwn(outer, "field0")];
  });
  same(sides, "delete restores the field", side => { delete side.outer.field20; return [side.outer.field20, Object.keys(side.outer)]; });
  same(sides, "forwarding Proxy receiver", side => {
    const wrapped = new Proxy(side.outer, {});
    wrapped.field24 = -7; wrapped.field28 = objects[1];
    return [wrapped.field24, side.outer.field24, side.outer.field28 === objects[1], outcome(() => wrapped.field40)];
  });
  same(sides, "inheriting receiver", side => {
    const derived = Object.create(side.outer);
    derived.field2c = 0x55; derived.extra = 1;
    return [derived.field2c, side.outer.field2c, Object.keys(derived), side.outer.extra];
  });
  same(sides, "non-field properties are ordinary own data", side => {
    side.outer.label = "outer";
    return [side.outer.label, Object.keys(side.outer), JSON.stringify(Object.keys({ ...side.outer }))];
  });
  same(sides, "frozen records keep field writes", side => {
    Object.freeze(side.inner); side.inner.field8 = 12;
    return [side.inner.field8, outcome(() => { "use strict"; side.inner.label = 1; return true; }).error !== undefined];
  });
});

test("custom bound views and interior byte views agree with the Proxy records before and after free", () => {
  const sides = heaps(0x40);
  same(sides, "interior byte view projection", side => outcome(() => side.make(side.memory, side.memory.bytes(side.raw, 8, 0x20)).record(0, 8) && true));
  for (const side of sides) {
    side.custom = side.memory.bindView({ backing: side.memory.bytes(side.raw, 0, 0x20) }, side.raw);
    side.views = side.make(side.memory, side.custom); side.views.pointers.add(4);
    side.record = outcome(() => side.views.record(0, 0x10, { words: [8] })).value;
  }
  same(sides, "custom view writes", side => { const r = side.record; if (!r) return null; r.field0 = -3; r.field4 = objects[2]; r.field8 = 0x12345; r.flagc = 0x1ff; return [r.field0, r.field4 === objects[2], r.field8, r.flagc, outcome(() => r.field10), [...side.memory.bytes(side.raw)]]; });
  assert.ok(sides.every(side => side.record), "custom views project records");
  for (const side of sides) side.memory.hostServices.freeNativePetConstruction(side.raw);
  same(sides, "custom view freed", side => [outcome(() => side.record?.field0), outcome(() => { if (side.record) side.record.field8 = 1; return true; }), outcome(() => side.make(side.memory, side.custom) && true)]);
});
