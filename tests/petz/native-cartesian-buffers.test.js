import {
  createNativeCartesianBuffers,
  createNativeCartesianRecordStorage,
} from "/petz/native-cartesian-buffers.js";

const geometry = bytes => {
  const points = [], rotations = [], trailingBytes = [];
  for (let index = 0; index + 9 < bytes.length; index += 10) {
    points.push([0, 2, 4].map(n => ((bytes[index + n] | bytes[index + n + 1] << 8) << 16) >> 16));
    rotations.push([6, 7, 8].map(n => (bytes[index + n] << 24) >> 24));
    trailingBytes.push(bytes[index + 9]);
  }
  return { points, rotations, trailingBytes };
};

function fixture() {
  const calls = [], allocations = [];
  const frame = { field544: null, field548: 0, field54c: 0, field144: [10, 20, 30, 40, 50] };
  const identity = storage => storage === null ? null : allocations.indexOf(storage);
  const world = {
    allocateCartesianRecords(size, receiver) {
      calls.push(["allocate", size, receiver === frame, frame.field54c, frame.field548, identity(frame.field544)]);
      const storage = createNativeCartesianRecordStorage(new Uint8Array(size).fill(0xa7));
      allocations.push(storage);
      return storage;
    },
    freeCartesianRecords(storage, receiver) {
      calls.push(["free", identity(storage), receiver === frame, frame.field54c, frame.field548,
        identity(frame.field544), Array.from(frame.field544.bytes)]);
    },
  };
  return { calls, allocations, frame, world, api: createNativeCartesianBuffers(world) };
}

// Independent scalar memory oracle: each native instruction first reads its
// complete operand, then writes it. No implementation storage/zero helpers.
function oracleResize(state, requested) {
  const { calls, blocks } = state;
  if (requested > state.capacity) {
    const old = state.pointer;
    const doubled = (state.capacity * 2) | 0;
    state.capacity = Math.max(doubled, 1, requested);
    const size = (state.capacity * 10) >>> 0;
    calls.push(["allocate", size, true, state.capacity, state.count, old]);
    state.pointer = blocks.length;
    blocks.push(Array(size).fill(0xa7));
    const destination = blocks[state.pointer];
    for (let byte = 0; byte < state.count * 10; byte++) destination[byte] = 0;
    for (let record = 0; record < state.count; record++) {
      for (const [offset, width] of [[0, 4], [4, 4], [8, 2]]) {
        const first = record * 10 + offset;
        const operand = blocks[old].slice(first, first + width);
        for (let i = 0; i < width; i++) destination[first + i] = operand[i];
      }
    }
    if (old !== null) calls.push(["free", old, true, state.capacity, state.count, state.pointer, [...destination]]);
  }
  for (let record = state.count; record < requested; record++) {
    for (let byte = 0; byte < 10; byte++) state.blocks[state.pointer][record * 10 + byte] = 0;
  }
  state.count = requested;
}

export default async function runNativeCartesianBuffersTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };
  const resize = (f, count) => f.api.resize(f.frame, count);

  await test("Cartesian buffers: cold allocation publishes exact pointer/count/capacity", () => {
    const f = fixture();
    equal(resize(f, 3), f.frame);
    equal(f.frame.field544, f.allocations[0]);
    same([f.frame.field548, f.frame.field54c], [3, 3]);
    same(f.calls, [["allocate", 30, true, 3, 0, null]]);
    same(f.frame.field544, { points: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
      rotations: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], trailingBytes: [0, 0, 0] });
  });

  await test("Cartesian buffers: byte/geometry aliases preserve signed values and JSON arrays", () => {
    const bytes = new Uint8Array(20);
    bytes.set([0xff, 0x7f, 0, 0x80, 0xff, 0xff, 128, 255, 127, 255]);
    const storage = createNativeCartesianRecordStorage(bytes);
    same(storage, geometry(Array.from(bytes)));
    storage.points[1][0] = 65535;
    storage.points[1][1] = 32768;
    storage.rotations[1][0] = 255;
    storage.trailingBytes[1] = 258;
    same(storage.points[1], [-1, -32768, 0]);
    same(storage.rotations[1], [-1, 0, 0]);
    equal(bytes[19], 2);
    same(storage, geometry(Array.from(bytes)));
    assert(Array.isArray(storage.points[0]));
    throws(() => { storage.points[0] = [1, 2, 3]; });
  });

  await test("Cartesian buffers: unaligned byte subview aliases never touch neighboring bytes", () => {
    const bytes = new Uint8Array(23).fill(0x5a);
    const storage = createNativeCartesianRecordStorage(bytes.subarray(1, 21));
    storage.points[1][2] = -1234;
    equal(new DataView(bytes.buffer).getInt16(15, true), -1234);
    same([bytes[0], bytes[21], bytes[22]], [0x5a, 0x5a, 0x5a]);
  });

  await test("Cartesian buffers: zero and warm resize require no callbacks or allocation", () => {
    const frame = { field544: null, field548: 0, field54c: 0 };
    const api = createNativeCartesianBuffers({});
    equal(api.resize(frame, 0), frame);
    const f = fixture();
    resize(f, 2);
    const old = f.frame.field544;
    old.bytes.fill(0x9a);
    f.calls.length = 0;
    delete f.world.allocateCartesianRecords;
    delete f.world.freeCartesianRecords;
    resize(f, 2);
    equal(f.frame.field544, old);
    same(Array.from(old.bytes), Array(20).fill(0x9a));
    same(f.calls, []);
  });

  await test("Cartesian buffers: growth copies only live records and preserves allocator slack", () => {
    const f = fixture();
    resize(f, 3);
    f.frame.field544.bytes.set(Array.from({ length: 30 }, (_, i) => i * 7 & 255));
    const old = f.frame.field544, saved = Array.from(old.bytes);
    resize(f, 4);
    same([f.frame.field548, f.frame.field54c], [4, 6]);
    same(Array.from(f.frame.field544.bytes), [...saved, ...Array(10).fill(0), ...Array(20).fill(0xa7)]);
    same(f.calls[2], ["free", 0, true, 6, 3, 1, [...saved, ...Array(30).fill(0xa7)]]);
    same(Array.from(old.bytes), saved);
  });

  await test("Cartesian buffers: shrink/zero preserve stale capacity and regrow clears only new prefix", () => {
    const f = fixture();
    resize(f, 4);
    const old = f.frame.field544;
    old.bytes.fill(0x37);
    resize(f, 1);
    same(Array.from(old.bytes), Array(40).fill(0x37));
    resize(f, 3);
    same(Array.from(old.bytes), [...Array(10).fill(0x37), ...Array(20).fill(0), ...Array(10).fill(0x37)]);
    resize(f, 0);
    equal(f.frame.field544, old);
    equal(f.frame.field54c, 4);
    equal(f.calls.length, 1);
  });

  await test("Cartesian buffers: request larger than doubled capacity wins", () => {
    const f = fixture();
    resize(f, 2);
    resize(f, 9);
    equal(f.frame.field54c, 9);
    equal(f.frame.field544.bytes.length, 90);
  });

  await test("Cartesian buffers: seeded lifecycle matches independent byte oracle exactly", () => {
    const f = fixture();
    const state = { pointer: null, count: 0, capacity: 0, blocks: [], calls: [] };
    let seed = 0x453987;
    for (let turn = 0; turn < 100; turn++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const count = seed % 31;
      resize(f, count);
      oracleResize(state, count);
      same([f.frame.field548, f.frame.field54c, f.calls], [state.count, state.capacity, state.calls]);
      if (state.pointer !== null) {
        same(Array.from(f.frame.field544.bytes), state.blocks[state.pointer]);
        same(f.frame.field544, geometry(state.blocks[state.pointer]));
        const index = seed % f.frame.field544.bytes.length, value = turn & 255;
        f.frame.field544.bytes[index] = value;
        state.blocks[state.pointer][index] = value;
      }
    }
  });

  await test("Cartesian buffers: radius even/odd prefixes leave stale tails and geometry untouched", () => {
    for (const count of [0, 1, 2, 3, 4, 5]) {
      for (const typed of [false, true]) {
        const f = fixture(), values = [-32768, 32767, -1, 1234, -5678];
        const radii = typed ? new Int16Array(values) : [...values];
        f.frame.field144 = radii;
        f.api.clearRadii(f.frame, count);
        same(Array.from(radii), [...Array(count).fill(0), ...values.slice(count)]);
        equal(f.frame.field144, radii);
        equal(f.frame.field544, null);
        same(f.calls, []);
      }
    }
  });

  await test("Cartesian buffers: radius short storage faults at DWORD boundary after completed prefix", () => {
    const f = fixture();
    f.frame.field144 = [1, 2, 3];
    throws(() => f.api.clearRadii(f.frame, 4), "bounded radius");
    same(f.frame.field144, [0, 0, 3]);
  });

  await test("Cartesian buffers: radius signed wrap is explicit, not negative clamping", () => {
    const f = fixture();
    f.api.clearRadii({}, -0x80000000);
    same(f.frame.field144, [10, 20, 30, 40, 50]);
    throws(() => f.api.clearRadii(f.frame, -1), "bounded radius");
    same(f.frame.field144, [0, 0, 0, 0, 50]);
    throws(() => f.api.clearRadii(f.frame, 0x100000000), "signed radius");
  });

  await test("Cartesian buffers: missing allocator fails after capacity store, without count or pointer changes", () => {
    const f = fixture();
    delete f.world.allocateCartesianRecords;
    throws(() => resize(f, 7), "allocateCartesianRecords");
    same([f.frame.field544, f.frame.field548, f.frame.field54c], [null, 0, 7]);
  });

  await test("Cartesian buffers: thrown allocation preserves capacity store and original error", () => {
    const f = fixture(), error = new Error("budget exhausted");
    resize(f, 2);
    const old = f.frame.field544;
    f.world.allocateCartesianRecords = () => { throw error; };
    equal(throws(() => resize(f, 3)), error);
    equal(f.frame.field544, old);
    same([f.frame.field548, f.frame.field54c], [2, 4]);
  });

  await test("Cartesian buffers: null allocation publishes null before native bounded memory failure", () => {
    const f = fixture();
    f.world.allocateCartesianRecords = () => null;
    throws(() => resize(f, 1), "record bytes");
    same([f.frame.field544, f.frame.field548, f.frame.field54c], [null, 0, 1]);
  });

  await test("Cartesian buffers: async allocator is rejected without pointer publication", () => {
    const f = fixture();
    f.world.allocateCartesianRecords = () => Promise.resolve(null);
    throws(() => resize(f, 2), "synchronous allocateCartesianRecords");
    same([f.frame.field544, f.frame.field548, f.frame.field54c], [null, 0, 2]);
  });

  await test("Cartesian buffers: missing free preserves copied prefix, count and allocator tail", () => {
    const f = fixture();
    resize(f, 1);
    f.frame.field544.bytes.fill(0x63);
    delete f.world.freeCartesianRecords;
    throws(() => resize(f, 2), "freeCartesianRecords");
    equal(f.frame.field544, f.allocations[1]);
    same([f.frame.field548, f.frame.field54c], [1, 2]);
    same(Array.from(f.frame.field544.bytes), [...Array(10).fill(0x63), ...Array(10).fill(0xa7)]);
  });

  await test("Cartesian buffers: free exception is not caught or followed by tail zeroing", () => {
    const f = fixture(), error = new Error("free failure");
    resize(f, 1);
    f.world.freeCartesianRecords = () => { throw error; };
    equal(throws(() => resize(f, 2)), error);
    same([f.frame.field548, f.frame.field54c], [1, 2]);
    same(Array.from(f.frame.field544.bytes).slice(10), Array(10).fill(0xa7));
  });

  await test("Cartesian buffers: short allocation fails mid-initialization without copy or free", () => {
    const f = fixture();
    resize(f, 2);
    const storage = createNativeCartesianRecordStorage(new Uint8Array(15).fill(0xab));
    f.world.allocateCartesianRecords = () => storage;
    throws(() => resize(f, 3), "bounded record");
    equal(f.frame.field544, storage);
    same(Array.from(storage.bytes), [...Array(12).fill(0), 0xab, 0xab, 0xab]);
    same([f.frame.field548, f.frame.field54c], [2, 4]);
    equal(f.calls.length, 1);
  });

  await test("Cartesian buffers: short source copy preserves exact DWORD prefix before WORD fault", () => {
    const f = fixture();
    const old = createNativeCartesianRecordStorage(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]));
    f.frame.field544 = old;
    f.frame.field548 = f.frame.field54c = 1;
    throws(() => resize(f, 2), "bounded record");
    same(Array.from(f.frame.field544.bytes), [1, 2, 3, 4, 5, 6, 7, 8, 0, 0, ...Array(10).fill(0xa7)]);
    equal(f.frame.field548, 1);
    equal(f.calls.length, 1);
  });

  await test("Cartesian buffers: grow tail failure occurs AFTER free and before count publication", () => {
    const f = fixture();
    resize(f, 1);
    const storage = createNativeCartesianRecordStorage(new Uint8Array(15).fill(0xab));
    let freed;
    f.world.allocateCartesianRecords = () => storage;
    f.world.freeCartesianRecords = old => { freed = old; };
    const old = f.frame.field544;
    throws(() => resize(f, 2), "bounded record");
    equal(freed, old);
    same(Array.from(storage.bytes), [...Array(14).fill(0), 0xab]);
    equal(f.frame.field548, 1);
  });

  await test("Cartesian buffers: overlapping allocation follows forward DWORD/DWORD/WORD stores", () => {
    const f = fixture();
    const memory = Uint8Array.from({ length: 50 }, (_, i) => i + 1);
    const expected = Array.from(memory);
    f.frame.field544 = createNativeCartesianRecordStorage(memory.subarray(0, 30));
    f.frame.field548 = f.frame.field54c = 3;
    const next = createNativeCartesianRecordStorage(memory.subarray(6, 46));
    f.world.allocateCartesianRecords = () => next;
    f.world.freeCartesianRecords = () => {};
    for (let i = 6; i < 36; i++) expected[i] = 0;
    for (let i = 0; i < 30; i += 10) {
      for (const [offset, width] of [[0, 4], [4, 4], [8, 2]]) {
        const operand = expected.slice(i + offset, i + offset + width);
        operand.forEach((value, byte) => { expected[6 + i + offset + byte] = value; });
      }
    }
    for (let i = 36; i < 46; i++) expected[i] = 0;
    resize(f, 4);
    same(Array.from(memory), expected);
    same(Array.from(memory).slice(6, 16), [1, 2, 3, 4, 5, 6, 1, 2, 3, 4]);
  });

  await test("Cartesian buffers: live count is reloaded after allocator and free callbacks", () => {
    const f = fixture();
    resize(f, 2);
    const original = f.world.allocateCartesianRecords;
    f.frame.field544.bytes.fill(0x38);
    f.world.allocateCartesianRecords = function (size, frame) {
      frame.field548 = 1;
      return original.call(this, size, frame);
    };
    f.world.freeCartesianRecords = (old, frame) => { frame.field548 = 2; };
    resize(f, 3);
    same(Array.from(f.frame.field544.bytes), [...Array(10).fill(0x38), ...Array(10).fill(0xa7),
      ...Array(10).fill(0), ...Array(10).fill(0xa7)]);
  });

  await test("Cartesian buffers: signed doubling and uint32 allocation length wrap before host callback", () => {
    const f = fixture();
    f.frame.field54c = 0x40000000;
    let length;
    f.world.allocateCartesianRecords = size => { length = size; throw new Error("bounded allocator"); };
    throws(() => resize(f, 0x40000001), "bounded allocator");
    equal(f.frame.field54c, 0x40000001);
    equal(length, 0x8000000a);
    f.frame.field54c = -3;
    throws(() => resize(f, 0), "bounded allocator");
    equal(f.frame.field54c, 1);
    equal(length, 10);
  });

  await test("Cartesian buffers: negative shrink stores signed count without clearing or freeing", () => {
    const f = fixture();
    resize(f, 1);
    const old = f.frame.field544;
    old.bytes.fill(0x45);
    resize(f, -1);
    same([f.frame.field548, f.frame.field54c], [-1, 1]);
    equal(f.frame.field544, old);
    same(Array.from(old.bytes), Array(10).fill(0x45));
    throws(() => resize(f, 0), "bounded record");
    equal(f.frame.field548, -1);
  });

  await test("Cartesian buffers: invalid scalar/storage inputs fail explicitly", () => {
    const f = fixture();
    for (const count of [NaN, 1.5, 0x80000000, undefined]) {
      throws(() => resize(f, count), "signed count");
    }
    same([f.frame.field548, f.frame.field54c], [0, 0]);
    throws(() => createNativeCartesianRecordStorage([1, 2]), "Uint8Array");
    throws(() => f.api.clearRadii({}, 1), "field144");
    f.frame.field54c = undefined;
    throws(() => resize(f, 0), "field54c");
  });
}
