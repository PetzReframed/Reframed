import { createNativeRetainedVector, nativeBallStateCapacity } from "/petz/native-retained-vector.js";
import { copyNativeBallStateRaw } from "/petz/native-frame-reference.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_VTABLE } from "/petz/native-reference-link.js";

const values = count => Array.from({ length: count }, (_, id) => ({ id }));
const slot = value => {
  const item = { field0: NATIVE_REFERENCE_LINK_VTABLE, fieldc: value };
  item.field4 = item; item.field8 = item;
  return item;
};
const list = (resources, capacity = resources.length) => ({
  field0: Array.from({ length: capacity }, (_, i) => slot(resources[i] ?? null)),
  field4: resources.length, field8: capacity, fieldc: { untouched: true },
});
const fixture = () => {
  const events = [];
  const world = {
    allocateRetainedReferences(bytes) {
      events.push(["allocate", bytes]);
      return Array.from({ length: bytes / 16 }, () => ({}));
    },
    freeRetainedReferences(storage) { events.push(["free", storage.length]); },
    assignBallStateReference(record, value) {
      events.push(["assign", value?.id ?? null]); record.fieldc = value;
    },
    destroyRetainedReference(record, flags) {
      events.push(["destroy", record.fieldc?.id ?? null, flags]);
    },
  };
  return { events, world, api: createNativeRetainedVector(world) };
};

// Independent value/event oracle: derive observable phases from sizes, without
// using production helpers, object-link internals, or production field reads.
function oracle(oldValues, oldCapacity, incoming) {
  const events = [], grown = incoming.length > oldCapacity;
  const capacity = grown ? Math.max(1, (oldCapacity * 2) | 0, incoming.length) : oldCapacity;
  if (grown) {
    events.push(["allocate", capacity * 16]);
    for (const value of oldValues) events.push(["assign", value.id]);
    for (const value of oldValues) events.push(["destroy", value.id, 0]);
    events.push(["free", oldCapacity]);
  }
  for (let i = incoming.length; i < oldValues.length; i++) {
    events.push(["destroy", oldValues[i].id, 0]);
  }
  for (const value of incoming) events.push(["assign", value.id]);
  return { capacity, count: incoming.length, ids: incoming.map(value => value.id), events };
}

export default async function (test, equal, assert) {
  const fails = (run, text) => {
    let caught;
    try { run(); } catch (error) { caught = error; }
    assert(caught && caught.message.includes(text), `Expected ${text}, got ${caught?.message}`);
  };
  await test("Native 42e0b0 capacity uses signed comparisons after DWORD doubling", () => {
    for (const [capacity, count, expected] of [
      [0, 0, 1], [0, -1, 1], [0, 3, 3], [1, 1, 2], [2, 3, 4], [2, 5, 5],
      [0x3fffffff, 1, 0x7ffffffe], [0x3fffffff, 0x7fffffff, 0x7fffffff],
      [0x40000000, 1, 1], [0x40000000, 0x40000001, 0x40000001],
      [0x7fffffff, -0x80000000, 1], [-0x80000000, 0, 1],
      [-0x7fffffff, 0, 2], [-0x40000001, 0, 0x7ffffffe], [-1, -1, 1],
    ]) {
      equal(nativeBallStateCapacity({ field8: capacity }, count), expected);
    }
  });
  await test("Native 42e0b0 capacity reads only capacity once without mutation or allocation", () => {
    const reads = [];
    const list = new Proxy({ field8: 7 }, {
      get(target, key) { reads.push(key); return target[key]; },
      set() { throw new Error("unexpected write"); },
    });
    equal(nativeBallStateCapacity(list, 3), 14);
    equal(reads, ["field8"]);
    for (const value of [undefined, NaN, 1.5, 0x80000000, -0x80000001]) {
      fails(() => nativeBallStateCapacity({ field8: value }, 1), "capacity signed DWORD");
      fails(() => nativeBallStateCapacity({ field8: 0 }, value), "count signed DWORD");
    }
    fails(() => nativeBallStateCapacity(null, 1), "list");
  });
  await test("Native raw reference growth wraps allocation bytes after capacity selection and keeps failure prefix", () => {
    const f = fixture(), retained = { field0: null, field4: 0, field8: 0x40000000 };
    const incoming = { field0: null, field4: 0x40000001 };
    const destination = {}, source = {};
    for (let offset = 0; offset < 0x134; offset += 4) {
      destination[`field${offset.toString(16)}`] = 0;
      source[`field${offset.toString(16)}`] = offset;
    }
    destination.fielde4 = retained; source.fielde4 = incoming;
    f.world.allocateRetainedReferences = bytes => {
      f.events.push(bytes);
      equal(retained.field8, 0x40000001);
      throw new Error("allocation stop");
    };
    fails(() => copyNativeBallStateRaw(destination, 0, source, 0, {
      ballStateCapacity: nativeBallStateCapacity,
      resizeBallStateReferences: f.api.resize,
    }), "allocation stop");
    equal(f.events, [16]);
    assert(destination.fielde4 === retained);
    equal(destination.field130, 0x130);
    equal(retained.field0, null); equal(retained.field4, 0);
  });
  await test("Retained vector copy agrees with independent size/event oracle", () => {
    for (let oldCount = 0; oldCount < 5; oldCount++) {
      for (let extra = 0; extra < 3; extra++) {
        for (let count = 0; count < 7; count++) {
          const f = fixture(), old = values(oldCount), incoming = values(count).map(v => ({ id: v.id + 10 }));
          const dst = list(old, oldCount + extra), src = list(incoming), embedded = dst.fieldc;
          assert(f.api.copy(dst, src) === dst);
          equal({
            capacity: dst.field8, count: dst.field4,
            ids: dst.field0.slice(0, dst.field4).map(v => v.fieldc.id), events: f.events,
          }, oracle(old, oldCount + extra, incoming));
          assert(dst.fieldc === embedded);
        }
      }
    }
  });
  await test("Retained vector constructor zeros entire range before constructing identities", () => {
    const f = fixture(), writes = [], raw = [{}, {}];
    const storage = raw.map((entry, index) => new Proxy(entry, {
      set(target, name, value) {
        writes.push([index, name, value === 0 ? 0 : value === null ? null : value === NATIVE_REFERENCE_LINK_VTABLE ? "vtable" : "self"]);
        target[name] = value; return true;
      },
    }));
    equal(f.api.construct(storage, 0, 2), undefined);
    equal(writes, [
      [0, "field0", 0], [0, "field4", 0], [0, "field8", 0], [0, "fieldc", 0],
      [1, "field0", 0], [1, "field4", 0], [1, "field8", 0], [1, "fieldc", 0],
      [0, "field8", "self"], [0, "field4", "self"], [0, "fieldc", null], [0, "field0", "vtable"],
      [1, "field8", "self"], [1, "field4", "self"], [1, "fieldc", null], [1, "field0", "vtable"],
    ]);
    for (const entry of storage) {
      assert(entry.field4 === entry && entry.field8 === entry);
      assert(entry.field0 === NATIVE_REFERENCE_LINK_VTABLE);
    }
    equal(f.events, []);
  });
  await test("Retained vector constructor respects offset and zero length", () => {
    const f = fixture(), untouched = {}, records = [untouched, {}, {}];
    f.api.construct(records, 16, 1);
    equal(untouched, {}); equal(records[2], {});
    assert(records[1].field4 === records[1]);
    equal(f.api.construct(null, 0, 0), undefined);
    fails(() => f.api.construct(records, 4, 1), "aligned unsigned byte offset");
  });
  await test("Retained vector constructor keeps zeroing failure prefix", () => {
    const records = [{ fieldc: {} }, , {}], f = fixture();
    fails(() => f.api.construct(records, 0, 3), "record at byte offset 16");
    equal(records[0], { fieldc: 0, field0: 0, field4: 0, field8: 0 });
    equal(records[2], {});
    fails(() => f.api.construct(null, 0, 1), "record at byte offset 0");
  });
  await test("Retained vector self copy preserves identities and still assigns", () => {
    const f = fixture(), dst = list(values(3)), records = dst.field0;
    assert(f.api.copy(dst, dst) === dst && dst.field0 === records);
    equal(f.events, [["assign", 0], ["assign", 1], ["assign", 2]]);
  });
  await test("Retained vector distinct lists sharing backing do not snapshot resources", () => {
    const f = fixture(), a = { id: 1 }, b = { id: 2 }, records = [slot(a), slot(b)];
    const dst = { field0: records, field4: 2, field8: 2 }, src = { field0: records, field4: 2 };
    f.world.assignBallStateReference = function (target, value) {
      f.events.push(value.id); target.fieldc = value;
      if (target === records[0]) records[1].fieldc = a;
    };
    f.api.copy(dst, src);
    equal(f.events, [1, 1]);
  });
  await test("Retained vector repeated slot identities remain live during construction", () => {
    const f = fixture(), entry = slot({ id: 7 }), dst = { field0: [entry, entry], field4: 1, field8: 2 };
    const src = { field0: [entry, slot({ id: 8 })], field4: 2 };
    f.api.copy(dst, src);
    equal(f.events, [["assign", null], ["assign", 8]]);
    equal(entry.fieldc.id, 8);
  });
  await test("Retained vector shrink captures destruction count then reloads backing", () => {
    const f = fixture(), dst = list(values(3)), replacement = [slot(null)], src = list([{ id: 9 }]);
    f.world.destroyRetainedReference = function (target, flags) {
      f.events.push(["destroy", target.fieldc.id, flags]); dst.field0 = replacement; dst.field4 = 99;
    };
    f.api.copy(dst, src);
    equal(dst.field4, 1); equal(replacement[0].fieldc.id, 9);
    equal(f.events, [["destroy", 1, 0], ["destroy", 2, 0], ["assign", 9]]);
  });
  await test("Retained vector copy captures destination backing before count write and source after", () => {
    const f = fixture(), original = [slot(null)], replacement = [slot(null)], incoming = [slot({ id: 5 })];
    const dst = { field0: original, field8: 1 };
    Object.defineProperty(dst, "field4", {
      get: () => 1,
      set() { dst.field0 = replacement; src.field0 = incoming; },
    });
    const src = { field0: [], field4: 1 };
    f.api.copy(dst, src);
    equal(original[0].fieldc.id, 5); equal(replacement[0].fieldc, null);
  });
  await test("Retained vector copy reads source count before destination capacity", () => {
    const f = fixture(), order = [];
    const dst = { field0: null, get field8() { order.push("capacity"); return 0; }, field4: 0 };
    const src = { field0: null, get field4() { order.push("count"); return 0; } };
    f.api.copy(dst, src);
    equal(order, ["count", "capacity"]); equal(f.events, []);
  });
  await test("Retained vector resize read/write and callback order matches instructions", () => {
    const f = fixture(), events = [], old = list(values(1)).field0;
    const dst = new Proxy({ field0: old, field4: 1, field8: 1 }, {
      get(target, key) { events.push(`read ${key}`); return target[key]; },
      set(target, key, value) { events.push(`write ${key}`); target[key] = value; return true; },
    });
    for (const name of Object.keys(f.world)) {
      const original = f.world[name];
      f.world[name] = function (...args) { events.push(name); return original.apply(this, args); };
    }
    assert(f.api.resize(dst, 3) === dst);
    equal(events, [
      "read field0", "write field8", "allocateRetainedReferences", "read field4", "write field0",
      "read field4", "read field0", "assignBallStateReference", "read field4",
      "destroyRetainedReference", "freeRetainedReferences",
    ]);
  });
  await test("Retained vector resize reloads count after allocator and before old destruction", () => {
    const f = fixture(), dst = list(values(3), 4), old = dst.field0;
    f.world.allocateRetainedReferences = function (bytes) {
      f.events.push(["allocate", bytes]); dst.field4 = 2;
      return [{}, {}, {}, {}, {}];
    };
    let assignments = 0;
    f.world.assignBallStateReference = function (record, value) {
      f.events.push(["assign", value.id]); record.fieldc = value;
      dst.field4 = ++assignments === 1 ? 3 : 1;
    };
    f.api.resize(dst, 5);
    equal(f.events, [["allocate", 80], ["assign", 0], ["assign", 1], ["destroy", 0, 0], ["free", 4]]);
    assert(dst.field0 !== old); equal(dst.field4, 1); equal(dst.field0[2], {});
  });
  await test("Retained vector resize zero count allocates then frees only non-null old storage", () => {
    const f = fixture(), dst = { field0: null, field4: 0, field8: 0 };
    f.api.resize(dst, 0);
    equal(f.events, [["allocate", 0]]);
    f.events.length = 0; f.api.resize(dst, 0);
    equal(f.events, [["allocate", 0], ["free", 0]]);
  });
  await test("Retained vector resize is not a no-op at equal capacity", () => {
    const f = fixture(), dst = list(values(1)), old = dst.field0;
    f.api.resize(dst, 1);
    assert(dst.field0 !== old);
    equal(f.events, [["allocate", 16], ["assign", 0], ["destroy", 0, 0], ["free", 1]]);
  });
  await test("Retained vector doubling uses signed DWORD wrap", () => {
    const f = fixture(), dst = { field0: null, field4: 0, field8: 0x40000000 };
    const src = { field4: 0x40000001 };
    f.world.allocateRetainedReferences = function (bytes) { f.events.push(bytes); throw new Error("allocation stop"); };
    fails(() => f.api.copy(dst, src), "allocation stop");
    equal(dst.field8, 0x40000001); equal(f.events, [16]);
  });
  await test("Retained vector shrink failure preserves old count and completed destroys", () => {
    const f = fixture(), dst = list(values(3)), src = list([]);
    f.world.destroyRetainedReference = function (target) {
      f.events.push(target.fieldc.id);
      if (target.fieldc.id === 1) throw new Error("destruction stop");
    };
    fails(() => f.api.copy(dst, src), "destruction stop");
    equal(dst.field4, 3); equal(f.events, [0, 1]);
  });
  await test("Retained vector assignment failure occurs after count publication without rollback", () => {
    const f = fixture(), dst = list([], 3), src = list(values(3));
    f.world.assignBallStateReference = function (target, value) {
      if (value.id === 1) throw new Error("assignment stop");
      target.fieldc = value;
    };
    fails(() => f.api.copy(dst, src), "assignment stop");
    equal(dst.field4, 3); equal(dst.field0.map(v => v.fieldc?.id ?? null), [0, null, null]);
    assert(dst.field0.every(v => v.field0 === NATIVE_REFERENCE_LINK_VTABLE));
  });
  await test("Retained vector allocator errors preserve capacity but not pointer replacement", () => {
    const f = fixture(), dst = list(values(1)), old = dst.field0;
    delete f.world.allocateRetainedReferences;
    fails(() => f.api.resize(dst, 4), "allocateRetainedReferences");
    equal(dst.field8, 4); assert(dst.field0 === old);
    f.world.allocateRetainedReferences = () => null;
    fails(() => f.api.resize(dst, 5), "record at byte offset 0");
    equal(dst.field0, null); equal(dst.field8, 5); equal(dst.field4, 1);
    equal(f.events, []);
  });
  await test("Retained vector missing source record keeps earlier writes and new count", () => {
    const f = fixture(), dst = list([], 2), src = { field0: [slot({ id: 8 })], field4: 2 };
    fails(() => f.api.copy(dst, src), "record at byte offset 16");
    equal(dst.field4, 2); equal(dst.field0[0].fieldc.id, 8);
    equal(dst.field0[1].fieldc, null);
  });
  await test("Retained vector callbacks retain receiver and reject asynchronous results", () => {
    const f = fixture(), dst = list(values(1)), src = list(values(2));
    for (const name of Object.keys(f.world)) {
      const original = f.world[name];
      f.world[name] = function (...args) { assert(this === f.world, name); return original.apply(this, args); };
    }
    f.api.copy(dst, src);
    f.world.assignBallStateReference = () => Promise.resolve();
    fails(() => f.api.copy(dst, src), "synchronous assignBallStateReference");
    f.world.allocateRetainedReferences = () => Promise.resolve([]);
    const records = dst.field0;
    fails(() => f.api.resize(dst, 7), "synchronous allocateRetainedReferences");
    equal(dst.field8, 7); assert(dst.field0 === records);
  });
  await test("Retained vector missing lifecycle hooks never substitute synthetic behavior", () => {
    const f = fixture(), dst = list(values(1)), src = list(values(1));
    delete f.world.assignBallStateReference;
    fails(() => f.api.copy(dst, src), "assignBallStateReference");
    delete f.world.destroyRetainedReference;
    fails(() => f.api.copy(dst, list([])), "destroyRetainedReference");
    const empty = { field0: [], field4: 0, field8: 0 };
    delete f.world.freeRetainedReferences;
    fails(() => f.api.resize(empty, 0), "freeRetainedReferences");
  });
  await test("Retained vector growth captures source count before allocator side effects", () => {
    const f = fixture(), dst = list([]), src = list(values(2));
    f.world.allocateRetainedReferences = function () {
      src.field4 = 0; return [{}, {}];
    };
    f.api.copy(dst, src);
    equal(dst.field4, 2);
    equal(dst.field0.map(v => v.fieldc.id), [0, 1]);
  });
  await test("Retained vector allocator alias is not repaired or snapshotted", () => {
    const f = fixture(), dst = list(values(2)), old = dst.field0;
    f.world.allocateRetainedReferences = () => old;
    f.api.resize(dst, 2);
    assert(dst.field0 === old);
    equal(old.map(v => v.fieldc), [null, null]);
    equal(f.events, [["assign", null], ["assign", null],
      ["destroy", null, 0], ["destroy", null, 0], ["free", 2]]);
  });
  await test("Retained vector resize stops after failing assignment without cleanup", () => {
    const f = fixture(), dst = list(values(2)), old = dst.field0;
    f.world.assignBallStateReference = function (target, value) {
      if (value.id === 1) throw new Error("copy stop");
      target.fieldc = value;
    };
    fails(() => f.api.resize(dst, 3), "copy stop");
    assert(dst.field0 !== old);
    equal(dst.field8, 3); equal(dst.field4, 2);
    equal(dst.field0.slice(0, 2).map(v => v.fieldc?.id ?? null), [0, null]);
    equal(dst.field0[2], {});
    equal(f.events, [["allocate", 48]]);
  });
  await test("Retained vector resize destruction failure does not free old backing", () => {
    const f = fixture(), dst = list(values(2));
    f.world.destroyRetainedReference = function (record) {
      f.events.push(["destroy", record.fieldc.id]);
      throw new Error("destroy stop");
    };
    fails(() => f.api.resize(dst, 2), "destroy stop");
    equal(dst.field0.map(v => v.fieldc.id), [0, 1]);
    equal(f.events, [["allocate", 32], ["assign", 0], ["assign", 1], ["destroy", 0]]);
  });
  await test("Retained vector constructor DWORD byte-size wraps before zero phase", () => {
    const f = fixture(), writes = [], target = new Proxy({}, {
      set(record, name, value) { writes.push(name); record[name] = value; return true; },
    });
    fails(() => f.api.construct([target], 0, 0x10000000), "record at byte offset 16");
    equal(writes, ["field8", "field4", "fieldc", "field0"]);
    assert(target.field0 === NATIVE_REFERENCE_LINK_VTABLE);
  });
  await test("Retained vector composes with native reference-link ownership lifecycle", () => {
    const f = fixture(), head = slot(null), retained = { id: 9, field130: { field4: -16 } };
    f.world.resolveReferenceLinkHead = function (resource, adjusted) {
      assert(this === f.world && resource === retained); equal(adjusted, 0x120); return head;
    };
    const links = createNativeReferenceLink(f.world);
    f.world.assignBallStateReference = links.assign;
    f.world.destroyRetainedReference = links.destroy;
    const dst = { field0: null, field4: 0, field8: 0 }, src = list([retained]);
    f.api.copy(dst, src);
    const old = dst.field0[0];
    assert(head.field4 === old && head.field8 === old);
    f.api.resize(dst, 2);
    const current = dst.field0[0];
    assert(current !== old && head.field4 === current && head.field8 === current);
    assert(old.field4 === old && old.field8 === old && old.fieldc === retained);
    f.api.copy(dst, list([]));
    assert(head.field4 === head && head.field8 === head);
    assert(current.field4 === current && current.field8 === current);
    equal(dst.field4, 0);
  });
}
