import { createCartesianLifecycleHost } from "/petz/cartesian-lifecycle-host.js";
import { NATIVE_RAW_MEMORY_VTABLE } from "/petz/native-raw-memory.js";

function fixture() {
  const config = {
    resources: { toy: { displacement: 8 }, partner: { displacement: -8 } },
    retained: {
      1: { capacity: 0, records: [], resource: null },
      2: { capacity: 0, records: [], resource: null },
      3: { capacity: 0, records: [], resource: null },
      4: { capacity: 0, records: [], resource: null },
      5: { capacity: 2, records: ["toy", "partner"], resource: "toy" },
    },
  };
  const node = { field150: 67, field10cc: [null, null, null, null],
    field7b30: 0, field7b34: null, field7b28: 2, field7b2c: 3, field9a18: -7 };
  return { config, node, host: createCartesianLifecycleHost(config) };
}

export default async function runNativeActorCacheHostTests(test, equal, assert) {
  const same = (left, right) => equal(JSON.stringify(left), JSON.stringify(right));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error, "Expected explicit rejection");
    if (text) assert(error.message.includes(text), error.message);
  };

  await test("actor cache host: legacy construction and buffer setup retain snapshot shape", () => {
    const host = createCartesianLifecycleHost({
      resources: {}, retained: { 1: { capacity: 0, records: [], resource: null } },
    });
    same(host.snapshot(), {
      retained: { 1: { size: 0, capacity: 0, records: [], resource: null } },
      resources: {},
      allocations: { liveVectors: 0, liveGeometry: 0, freedVectors: 0, freedGeometry: 0 },
      events: [],
    });
    const frame = host.constructFrame(1, 3, 0x7f);
    same([frame.field10, frame.fieldb0, frame.fieldf4, frame.field548, frame.field54c], [-1, -2, 1, 3, 3]);
    same(host.snapshot().constructedFrames, [{
      pointer: 1, count: 3, capacity: 3, radiusTail: 32639, padding: [127, 127, 127, 127],
    }]);
    assert(!("nativeFrameCache" in host.snapshot()));
    const second = { field144: [10, 20, 30, 40] };
    host.initializeFrame(second, 2);
    const previous = second.field544;
    previous.points[0][0] = -32768;
    previous.rotations[1][2] = -128;
    previous.trailingBytes[1] = 255;
    host.prepareFrame(second, 2, 3);
    assert(second.field544 !== previous);
    same([second.field548, second.field54c], [3, 4]);
    same(second.field544.points[0], [-32768, 0, 0]);
    same(second.field544.rotations[1], [0, 0, -128]);
    equal(second.field544.trailingBytes[1], 255);
    same(second.field144, [0, 0, 30, 40]);
    same(host.snapshot().allocations, { liveVectors: 1, liveGeometry: 2, freedVectors: 0, freedGeometry: 1 });
    throws(() => host.constructFrame(1, 3, 0), "unused retained token");
  });

  await test("actor cache host: four distinct native allocations preserve all stale radius/bounds bytes", () => {
    const f = fixture(), slots = f.node.field10cc, tokens = Object.freeze([1, 2, 3, 4]);
    equal(f.host.setupFrameCache(f.node, tokens, 0x7f, 0x5a), f.node);
    equal(f.node.field10cc, slots);
    equal(new Set(slots).size, 4);
    equal(new Set(slots.map(frame => frame.bytes.buffer)).size, 4);
    equal(new Set(slots.map(frame => frame.field544.bytes.buffer)).size, 4);
    equal(new Set(slots.map(frame => f.host.getRetainedState(frame.fieldf4))).size, 4);
    for (const [index, frame] of slots.entries()) {
      equal(frame.bytes.length, 0x550);
      same([frame.field548, frame.field54c, frame.field10, frame.fieldb0, frame.field130, frame.fieldf4],
        [512, 512, -1, -2, 0, tokens[index]]);
      equal(frame.field544.points.length, 512);
      equal(frame.field544.bytes.length, 5120);
      assert(frame.field544.bytes.every(byte => byte === 0));
      assert(frame.field144.every(radius => radius === 32639));
      assert(frame.bytes.slice(0, 16).every(byte => byte === 127));
    }
    same([f.node.field7b28, f.node.field7b2c, f.node.field9a18], [2, 3, -7]);
    const state = f.host.snapshot(), cache = state.nativeFrameCache;
    same(state.allocations, { liveVectors: 5, liveGeometry: 4, freedVectors: 0, freedGeometry: 0 });
    same(cache.allocations, {
      frameCount: 4, frameBytes: 5440, retainedCount: 4, retainedBytes: 112,
      memoryCount: 1, memoryBytes: 32, scratchCount: 1, scratchBytes: 954,
    });
    same(cache.memory, [{
      field0: NATIVE_RAW_MEMORY_VTABLE, field8: 954, fieldc: 1,
      field10: 0, field14: 0, field1c: null, hasHandle: true,
      allocationFlags: 0x2002, handleBytes: 954, handleMatchesScratch: true,
      lockedPointerMatchesScratch: true,
    }]);
    assert(!("constructedFrames" in state));
    assert(cache.frames.every(frame => frame.count === 512 && frame.capacity === 512 && frame.geometryAllZero));
    same(cache.scratch, [{
      byteLength: 954, ballCount: 67, hostLocked: true, prefix: Array(16).fill(0x5a),
      prefixFields: { field0: 0x5a5a, field2: 0x5a5a, field4: 0x5a5a, field6: 0x5a5a,
        field8: 0x5a5a, fielda: 0x5a5a, fieldc: 0x5a5a },
      sizeChangeCount: 0x5a5a, sizeChangeCapacity: 67, nonzeroBytes: 954,
    }]);
    assert(JSON.stringify(cache).length < 2500, "Compact physical evidence, not full frame geometry");
    same(state.events.slice(1).map(event => event.name), [
      ...Array.from({ length: 4 }, () => [
        "allocateCacheFrame", "allocateCacheRetained", "allocateRetained", "allocateGeometry",
      ]).flat(),
      "allocateRawMemoryHost", "allocateRawScratchHost",
    ]);
  });

  await test("actor cache host: retained registration precedes slot publication and raw owner precedes scratch", () => {
    const f = fixture(), published = [];
    f.node.field10cc = new Proxy(f.node.field10cc, {
      set(target, key, frame) {
        const token = Number(key) + 1, list = f.host.getRetainedState(token);
        equal(frame.fieldf4, token);
        equal(list.pointerToken, token);
        same([list.field4, list.field8, list.field18], [0, 0, null]);
        same([frame.field548, frame.field54c], [512, 512]);
        assert(frame.field544.bytes.every(byte => byte === 0));
        published.push(token);
        target[key] = frame;
        return true;
      },
    });
    let owner = 0, scratch = null;
    Object.defineProperty(f.node, "field7b30", {
      get: () => owner,
      set(value) {
        same(published, [1, 2, 3, 4]);
        equal(value.bytes.length, 32);
        equal(value.scratch, null);
        equal(value.lockedScratch, null);
        same([value.field0, value.field4, value.field8, value.fieldc, value.field10,
          value.field14, value.field18, value.field1c],
        [NATIVE_RAW_MEMORY_VTABLE, null, 0, 0, 0, 0, null, null]);
        equal(scratch, null);
        owner = value;
      },
    });
    Object.defineProperty(f.node, "field7b34", {
      get: () => scratch,
      set(value) {
        equal(owner.scratch, value);
        equal(owner.lockedScratch, value);
        equal(owner.field4, value);
        equal(owner.field18.scratch, value);
        equal(owner.fieldc, 1);
        equal(value.bytes.length, 954);
        assert(value.bytes.every(byte => byte === 0x5a));
        scratch = value;
      },
    });
    f.host.setupFrameCache(f.node, [1, 2, 3, 4], 0x7f, 0x5a);
    assert(owner !== scratch);
    assert(owner.bytes.buffer !== scratch.bytes.buffer);
  });

  await test("actor cache host: native XMemory writes publish handle/size before lock count/pointer", () => {
    const f = fixture(), writes = [];
    let memory;
    Object.defineProperty(f.node, "field7b30", {
      get: () => memory,
      set(value) {
        memory = value;
        for (const field of ["field18", "field8", "fieldc", "field4"]) {
          let current = memory[field];
          Object.defineProperty(memory, field, {
            enumerable: true,
            get: () => current,
            set(next) { writes.push([field, next]); current = next; },
          });
        }
      },
    });
    f.host.setupFrameCache(f.node, [1, 2, 3, 4], 0x7f, 0x5a);
    same(writes.map(([field]) => field), ["field18", "field8", "fieldc", "field4"]);
    equal(writes[0][1], memory.field18);
    equal(writes[1][1], 954);
    equal(writes[2][1], 1);
    equal(writes[3][1], f.node.field7b34);
    const handle = memory.field18, scratch = f.node.field7b34;
    assert(handle !== memory && handle !== scratch);
    equal(handle.flags, 0x2002);
    equal(handle.bytes, scratch.bytes);
    equal(handle.scratch, scratch);
    equal(memory.field4, scratch);
    equal(memory.lockedScratch, scratch);
    assert(handle.bytes.every(byte => byte === 0x5a), "Native allocation/lock do not zero packed scratch");
    scratch.points[0][0] = -123;
    equal(new DataView(handle.bytes.buffer).getInt16(14, true), -123);
    const snapshot = f.host.snapshot().nativeFrameCache;
    equal(snapshot.allocations.scratchCount, 1);
    equal(snapshot.allocations.scratchBytes, 954);
    equal(snapshot.memory[0].fieldc, 1);
  });

  await test("actor cache host: native retained copies keep resource rings and free zero-length allocations", () => {
    const f = fixture();
    f.host.setupFrameCache(f.node, [1, 2, 3, 4], 0x7f, 0x5a);
    const source = f.host.getRetainedState(5);
    for (const frame of f.node.field10cc) {
      f.host.copyRetainedState(frame.fieldf4, 5);
      f.host.linkRetainedState(frame.fieldf4, source.field18);
      assert(f.host.getRetainedState(frame.fieldf4).field0 !== source.field0);
    }
    const snapshot = f.host.snapshot();
    for (const token of [1, 2, 3, 4, 5]) {
      same(snapshot.retained[token], { size: 2, capacity: 2, records: ["toy", "partner"], resource: "toy" });
    }
    same(snapshot.resources, { toy: { references: 10 }, partner: { references: 5 } });
    same(snapshot.allocations, { liveVectors: 5, liveGeometry: 4, freedVectors: 4, freedGeometry: 0 });
  });

  await test("actor cache host: scratch header, points, rotations and trailer are live byte aliases", () => {
    const f = fixture();
    f.host.setupFrameCache(f.node, [1, 2, 3, 4], 0x7f, 0x5a);
    const scratch = f.node.field7b34, bytes = scratch.bytes, data = new DataView(bytes.buffer);
    equal(f.node.field7b30.scratch, scratch);
    equal(scratch.sizeChangeCount, 0x5a5a);
    equal(scratch.sizeChanges.length, 67);
    scratch.field0 = -123;
    equal(data.getInt16(0, true), -123);
    data.setUint16(12, 0xabcd, true);
    equal(scratch.fieldc, 0xabcd);
    scratch.points[66] = [-32768, 32767, -10];
    same([data.getInt16(674, true), data.getInt16(676, true), data.getInt16(678, true)], [-32768, 32767, -10]);
    scratch.rotations[66] = [-128, 127, -1];
    same(Array.from(bytes.slice(680, 683)), [128, 127, 255]);
    scratch.trailingBytes[66] = 254;
    equal(bytes[683], 254);
    scratch.sizeChangeCount = 1;
    scratch.sizeChanges[0] = { ball: 66, delta: -2 };
    same([data.getInt16(684, true), data.getInt16(686, true), data.getInt16(688, true)], [1, 66, -2]);
    data.setInt16(688, -3, true);
    equal(scratch.sizeChanges[0].delta, -3);
    assert(bytes.slice(690).every(byte => byte === 0x5a), "Untouched raw trailer capacity remains stale");
    equal(f.host.snapshot().nativeFrameCache.scratch[0].sizeChangeCount, 1);
    same(f.host.snapshot().nativeFrameCache.scratch[0].prefixFields, {
      field0: -123, field2: 0x5a5a, field4: 0x5a5a, field6: 0x5a5a,
      field8: 0x5a5a, fielda: 0x5a5a, fieldc: 0xabcd,
    });
    assert(f.node.field10cc.every(frame => frame.field544.bytes.every(byte => byte === 0)));
  });

  await test("actor cache host: configuration and caller tokens remain immutable", () => {
    const original = fixture().config, before = JSON.stringify(original);
    const freeze = value => {
      if (value && typeof value === "object") {
        Object.values(value).forEach(freeze);
        Object.freeze(value);
      }
      return value;
    };
    const config = freeze(original), tokens = Object.freeze([1, 2, 3, 4]);
    const host = createCartesianLifecycleHost(config), node = fixture().node;
    host.setupFrameCache(node, tokens, 0x7f, 0x5a);
    host.copyRetainedState(1, 5);
    host.linkRetainedState(1, host.getRetainedState(5).field18);
    equal(JSON.stringify(config), before);
    same(tokens, [1, 2, 3, 4]);
  });

  const invalid = [
    ["receiver", f => { f.node = null; }, [1, 2, 3, 4], 127, 90],
    ["slots", f => { f.node.field10cc = [null, null, null]; }, [1, 2, 3, 4], 127, 90],
    ...[0, -1, 68, 2147483647, 4294967363, 1.5, NaN, "67"].map(count =>
      ["base count", f => { f.node.field150 = count; }, [1, 2, 3, 4], 127, 90]),
    ["distinct", () => {}, [1, 2, 2, 4], 127, 90],
    ["distinct", () => {}, [1, 2, 3], 127, 90],
    ["distinct", () => {}, new Uint32Array([1, 2, 3, 4]), 127, 90],
    ["registered", () => {}, [1, 2, 3, 6], 127, 90],
    ["registered", () => {}, [1, 2, 3, "4"], 127, 90],
    ["unused", () => {}, [1, 2, 3, 5], 127, 90],
    ...[-1, 256, 1.5, undefined, "127"].flatMap(fill => [
      ["fill bytes", () => {}, [1, 2, 3, 4], fill, 90],
      ["fill bytes", () => {}, [1, 2, 3, 4], 127, fill],
    ]),
  ];
  for (const [index, [message, mutate, tokens, frameFill, scratchFill]] of invalid.entries()) {
    await test(`actor cache host: malformed input ${index} rejects before any allocation`, () => {
      const f = fixture(), before = JSON.stringify(f.host.snapshot());
      mutate(f);
      throws(() => f.host.setupFrameCache(f.node, tokens, frameFill, scratchFill), message);
      equal(JSON.stringify(f.host.snapshot()), before);
    });
  }

  await test("actor cache host: used tokens cannot be silently reused or replaced", () => {
    const f = fixture();
    f.host.setupFrameCache(f.node, [1, 2, 3, 4], 127, 90);
    const frames = [...f.node.field10cc], before = JSON.stringify(f.host.snapshot());
    throws(() => f.host.setupFrameCache(f.node, [1, 2, 3, 4], 127, 90), "unused");
    equal(JSON.stringify(f.host.snapshot()), before);
    f.node.field10cc.forEach((frame, index) => equal(frame, frames[index]));
  });

  await test("actor cache host: lower bounded counts use logical raw layout inside fixed allocation", () => {
    const f = fixture();
    f.node.field150 = 1;
    f.host.setupFrameCache(f.node, [1, 2, 3, 4], 255, 255);
    assert(f.node.field10cc.every(frame => frame.field548 === 446 && frame.field54c === 446));
    equal(f.node.field7b34.bytes.length, 954);
    equal(f.node.field7b34.points.length, 1);
    equal(f.node.field7b34.sizeChangeCount, -1);
    f.node.field7b34.sizeChangeCount = 2;
    same(Array.from(f.node.field7b34.bytes.slice(24, 26)), [2, 0]);
    assert(f.node.field10cc.every(frame => frame.field144.every(radius => radius === -1)));
  });
}
