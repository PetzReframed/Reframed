import {
  createNativeBallFrameConstruction,
  createNativeBallFrameStorage,
} from "/petz/native-ball-frame-construction.js";
import { createNativeCartesianRecordStorage } from "/petz/native-cartesian-buffers.js";
import { NATIVE_REFERENCE_LINK_VTABLE } from "/petz/native-reference-link.js";

function fixture() {
  const bytes = new Uint8Array(0x554).fill(0xa5);
  const frame = createNativeBallFrameStorage(bytes);
  const retained = { pointerToken: 0xf1234567, fieldc: {} };
  Object.defineProperty(retained, "field18", { get: () => retained.fieldc.fieldc });
  const calls = [], references = [];
  const world = {
    allocateBallFrameRetained(length, receiver) {
      calls.push(["retained", length, receiver === frame, frame.fieldf4, frame.field10]);
      return retained;
    },
    allocateRetainedReferences(length) {
      calls.push(["references", length, retained.field0, retained.field4, retained.field8]);
      return references;
    },
    allocateCartesianRecords(length, receiver) {
      calls.push(["Cartesian", length, receiver === frame, frame.field54c,
        frame.field548, frame.field544, frame.field10, frame.fieldb0, frame.fieldf4]);
      return createNativeCartesianRecordStorage(new Uint8Array(length).fill(0xcc));
    },
  };
  return { bytes, frame, retained, references, calls, world,
    api: createNativeBallFrameConstruction(world) };
}

export default async function runNativeBallFrameConstructionTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };
  const stale = 0xa5a5a5a5 | 0;

  await test("BallFrame construction: aliases frame state, count, capacity and stale radii", () => {
    const backing = new Uint8Array(0x558).fill(0xa5);
    const frame = createNativeBallFrameStorage(backing.subarray(4, 0x554));
    frame.field144[511] = -321;
    equal(new DataView(backing.buffer).getInt16(4 + 0x542, true), -321);
    frame.field548 = -1; frame.field54c = 18;
    equal(new DataView(backing.buffer).getInt32(4 + 0x548, true), -1);
    equal(new DataView(backing.buffer).getInt32(4 + 0x54c, true), 18);
    frame.fieldf4 = 0xfedcba98;
    equal(frame.state.fielde4, 0xfedcba98);
    same(Array.from(backing.subarray(0, 4)), [0xa5, 0xa5, 0xa5, 0xa5]);
    throws(() => createNativeBallFrameStorage(new Uint8Array(0x54f)), "[0,550)");
    throws(() => createNativeBallFrameStorage(backing.subarray(1)), "aligned");
  });

  await test("BallFrame construction: exact allocation order and initialized versus stale bytes", () => {
    const f = fixture();
    assert(f.api.construct(f.frame, 3) === f.frame);
    same(f.calls, [
      ["retained", 28, true, 0, stale],
      ["references", 0, null, 0, 0],
      ["Cartesian", 30, true, 3, 0, null, 0, -2, 0xf1234567],
    ]);
    const expected = new Uint32Array(77);
    expected[0] = 0xffffffff;
    expected[0xa0 / 4] = 0xfffffffe;
    expected[0xe4 / 4] = 0xf1234567;
    same(Array.from(f.frame.state.words), Array.from(expected));
    same([f.frame.field548, f.frame.field54c], [3, 3]);
    same(Array.from(f.frame.field544.bytes), new Array(30).fill(0));
    same(f.frame.field544.points, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
    for (const [first, last] of [[0, 0x10], [0x144, 0x548], [0x550, 0x554]]) {
      assert(f.bytes.subarray(first, last).every(value => value === 0xa5));
    }
    assert(f.retained.field0 === f.references);
    equal(f.retained.field4, 0); equal(f.retained.field8, 0);
    assert(f.retained.fieldc.field8 === f.retained.fieldc);
    assert(f.retained.fieldc.field4 === f.retained.fieldc);
    equal(f.retained.field18, null);
    assert(f.retained.fieldc.field0 === NATIVE_REFERENCE_LINK_VTABLE);
  });

  await test("BallFrame construction: link constructor writes previous/next/resource/vtable without pre-zero", () => {
    const f = fixture(), writes = [], link = {};
    for (const name of ["field0", "field4", "field8", "fieldc"]) {
      let value = "stale";
      Object.defineProperty(link, name, {
        get: () => value,
        set(next) { writes.push([name, next === link ? "self" :
          next === NATIVE_REFERENCE_LINK_VTABLE ? "vtable" : next]); value = next; },
      });
    }
    f.retained.fieldc = link;
    f.api.construct(f.frame, 0);
    same(writes, [["field8", "self"], ["field4", "self"], ["fieldc", null], ["field0", "vtable"]]);
  });

  await test("BallFrame construction: zero count still allocates both empty buffers", () => {
    const f = fixture();
    f.api.construct(f.frame, 0);
    same(f.calls.map(row => row.slice(0, 2)), [["retained", 28], ["references", 0], ["Cartesian", 0]]);
    equal(f.frame.field548, 0);
    equal(f.frame.field544.bytes.length, 0);
  });

  await test("BallFrame construction: allocation failure leaves only initial retained pointer cleared", () => {
    const f = fixture(), sentinel = new Error("allocation");
    f.world.allocateBallFrameRetained = () => { throw sentinel; };
    assert(throws(() => f.api.construct(f.frame, 2)) === sentinel);
    equal(f.frame.fieldf4, 0);
    equal(f.frame.field10, stale);
    equal(f.frame.fieldb0, stale);
    equal(f.frame.field548, stale);
    equal(f.frame.field54c, stale);
  });

  await test("BallFrame construction: inner allocation failure precedes state zero and link construction", () => {
    const f = fixture();
    f.world.allocateRetainedReferences = () => { throw new Error("empty allocation"); };
    throws(() => f.api.construct(f.frame, 2), "empty allocation");
    same([f.retained.field0, f.retained.field4, f.retained.field8], [null, 0, 0]);
    same(f.retained.fieldc, {});
    equal(f.frame.field10, stale); equal(f.frame.fieldf4, 0);
  });

  await test("BallFrame construction: link setter exception preserves its ordered prefix", () => {
    const f = fixture(), writes = [];
    Object.defineProperty(f.retained.fieldc, "field4", {
      set() { writes.push("next"); throw new Error("next-link"); },
    });
    throws(() => f.api.construct(f.frame, 2), "next-link");
    assert(f.retained.fieldc.field8 === f.retained.fieldc);
    same(writes, ["next"]);
    equal(f.retained.fieldc.field0, undefined);
    equal(f.frame.field10, stale);
  });

  await test("BallFrame construction: null retained allocation clears state then faults at 45ad60", () => {
    const f = fixture();
    f.world.allocateBallFrameRetained = () => null;
    throws(() => f.api.construct(f.frame, 1), "45ad60");
    same(Array.from(f.frame.state.words), new Array(77).fill(0));
    equal(f.frame.field54c, stale);
    equal(f.frame.field548, stale);
    same(f.calls, []);
  });

  await test("BallFrame construction: clear retained uses live count and destroy flags before geometry", () => {
    const f = fixture(), records = [{ id: 1 }, { id: 2 }], destroyed = [];
    f.world.allocateRetainedReferences = () => { f.retained.field4 = 2; return records; };
    f.world.destroyRetainedReference = (record, flags) => {
      destroyed.push([record.id, flags, f.retained.field4, f.frame.fieldf4, f.frame.fieldb0]);
    };
    f.api.construct(f.frame, 0);
    same(destroyed, [[1, 0, 2, 0xf1234567, 0], [2, 0, 2, 0xf1234567, 0]]);
    equal(f.retained.field4, 0);
  });

  await test("BallFrame construction: retained clear failure keeps count and prevents later stores", () => {
    const f = fixture(), records = [{}, {}], destroyed = [];
    f.world.allocateRetainedReferences = () => { f.retained.field4 = 2; return records; };
    f.world.destroyRetainedReference = record => {
      destroyed.push(record);
      if (record === records[1]) throw new Error("destroy");
    };
    throws(() => f.api.construct(f.frame, 2), "destroy");
    equal(destroyed.length, 2);
    equal(f.retained.field4, 2);
    equal(f.frame.fieldf4, 0xf1234567);
    equal(f.frame.fieldb0, 0);
    equal(f.frame.field54c, stale);
  });

  await test("BallFrame construction: null link assignment follows retained clear and precedes state sentinel", () => {
    const f = fixture(), counts = [];
    let count = -123;
    Object.defineProperty(f.retained, "field4", {
      get: () => count,
      set(value) { counts.push(value); count = value; },
    });
    Object.defineProperty(f.retained.fieldc, "fieldc", {
      set(value) { equal(value, null); },
      get() {
        same(counts, [0, 0]);
        same([f.frame.field10, f.frame.fieldb0, f.frame.fieldf4], [0, 0, 0xf1234567]);
        throw new Error("481e80 resource read");
      },
    });
    throws(() => f.api.construct(f.frame, 2), "481e80 resource read");
    equal(f.frame.field54c, stale);
    equal(f.frame.field548, stale);
  });

  await test("BallFrame construction: geometry allocation failure leaves sentinel unset and count zero", () => {
    const f = fixture();
    f.world.allocateCartesianRecords = () => { throw new Error("geometry"); };
    throws(() => f.api.construct(f.frame, 7), "geometry");
    same([f.frame.field10, f.frame.fieldb0, f.frame.field130,
      f.frame.field544, f.frame.field548, f.frame.field54c], [0, -2, 0, null, 0, 7]);
    equal(f.frame.fieldf4, 0xf1234567);
  });

  await test("BallFrame construction: short allocation faults at first unavailable DWORD without rollback", () => {
    const f = fixture(), storage = createNativeCartesianRecordStorage(new Uint8Array(6).fill(0xcc));
    f.world.allocateCartesianRecords = () => storage;
    throws(() => f.api.construct(f.frame, 1), "bounded record storage");
    assert(f.frame.field544 === storage);
    same(Array.from(storage.bytes), [0, 0, 0, 0, 0xcc, 0xcc]);
    same([f.frame.field10, f.frame.field548, f.frame.field54c], [-1, 0, 1]);
  });

  await test("BallFrame construction: odd record tails zero and spare allocation bytes remain stale", () => {
    const f = fixture(), storage = createNativeCartesianRecordStorage(new Uint8Array(13).fill(0xcc));
    f.world.allocateCartesianRecords = () => storage;
    f.api.construct(f.frame, 1);
    same(Array.from(storage.bytes), [...new Array(10).fill(0), 0xcc, 0xcc, 0xcc]);
    assert(f.frame.field544 === storage);
    equal(f.frame.field548, 1);
  });

  await test("BallFrame construction: native uint32 allocation length and signed count comparison", () => {
    const f = fixture(), sizes = [];
    f.world.allocateCartesianRecords = bytes => { sizes.push(bytes); return null; };
    f.api.construct(f.frame, 0xffffffff);
    same(sizes, [0xfffffff6]);
    same([f.frame.field548, f.frame.field54c, f.frame.field544], [-1, -1, null]);
    const g = fixture();
    throws(() => g.api.construct(g.frame, -1), "unsigned constructor count");
    equal(g.frame.fieldf4, 0xa5a5a5a5);
  });

  await test("BallFrame construction: post-allocation count/capacity reload selects the live zeroing range", () => {
    const f = fixture(), storage = createNativeCartesianRecordStorage(new Uint8Array(23).fill(0xcc));
    f.world.allocateCartesianRecords = (bytes, frame) => {
      equal(bytes, 30);
      frame.field548 = 1;
      frame.field54c = 2;
      return storage;
    };
    f.api.construct(f.frame, 3);
    same(Array.from(storage.bytes), [...new Array(10).fill(0xcc), ...new Array(10).fill(0), 0xcc, 0xcc, 0xcc]);
    same([f.frame.field548, f.frame.field54c], [2, 2]);
  });

  await test("BallFrame construction: null geometry works at zero count but faults before positive count publication", () => {
    for (const count of [0, 1]) {
      const f = fixture();
      f.world.allocateCartesianRecords = () => null;
      if (count === 0) f.api.construct(f.frame, count);
      else throws(() => f.api.construct(f.frame, count), "explicit record bytes");
      same([f.frame.field10, f.frame.field548, f.frame.field544], [-1, 0, null]);
    }
  });

  await test("BallFrame construction: callbacks are synchronous, receiver-bound and checked only when reached", () => {
    const f = fixture();
    f.world.allocateRetainedReferences = function (size) {
      assert(this === f.world); equal(size, 0);
      return Promise.resolve([]);
    };
    throws(() => f.api.construct(f.frame, 0), "synchronous allocateRetainedReferences");
    equal(f.frame.field10, stale);
    const g = fixture();
    delete g.world.allocateCartesianRecords;
    throws(() => g.api.construct(g.frame, 4), "allocateCartesianRecords");
    same([g.frame.field54c, g.frame.field548, g.frame.field544, g.frame.fieldb0], [4, 0, null, -2]);
  });

  await test("XBallz construction projections: null slots and raw scratch, not fabricated allocations", () => {
    const api = createNativeBallFrameConstruction({});
    const slots = [{}, {}, {}, {}];
    const node = { field9c8: 17, field7b28: 3, field7b2c: 2, field10cc: slots,
      field7b30: 12, field9a18: 99, field7b34: {}, field9a1c: 123,
      field10dc: "earlier-vector", field78e9: "next-helper", field10c0: 8 };
    assert(api.initializeFrameSlots(node) === node);
    assert(node.field10cc === slots);
    same(slots, [null, null, null, null]);
    same([node.field9c8, node.field7b28, node.field7b2c, node.field9a18], [0, 0, 0, 99]);
    assert(api.initializeRawScratchPrelude(node) === node);
    same([node.field7b30, node.field9a18, node.field7b34, node.field9a1c,
      node.field10dc, node.field78e9, node.field10c0],
    [0, -7, null, 123, "earlier-vector", "next-helper", 8]);
  });

  await test("XBallz slot prelude: bounded storage and setter failures preserve exact prefix", () => {
    const api = createNativeBallFrameConstruction({});
    const node = { field10cc: [{}, {}], field7b30: 9 };
    throws(() => api.initializeFrameSlots(node), "existing frame slot 2");
    same(node, { field10cc: [null, null], field7b30: 9, field9c8: 0, field7b28: 0, field7b2c: 0 });
    const raw = { field7b30: 9, field7b34: "stale" };
    Object.defineProperty(raw, "field9a18", { set() { throw new Error("raw sentinel"); } });
    throws(() => api.initializeRawScratchPrelude(raw), "raw sentinel");
    same(raw, { field7b30: 0, field7b34: "stale" });
  });
}
