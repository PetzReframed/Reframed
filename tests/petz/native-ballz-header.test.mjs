import test from "node:test";
import assert from "node:assert/strict";
import { createNativeBallzHeader } from "../../web/petz/native-ballz-header.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { createNativeGeometryRebuild } from "../../web/petz/native-geometry-rebuild.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";

function fixture() {
  const actor = {}, events = [], header = new Uint8Array(0xc66);
  const data = new DataView(header.buffer);
  for (const [offset, value] of [[0, 0xc66], [2, 14], [4, 15], [6, 67],
    [0xac, 3], [0xae, 2], [0xb0, 2], [0xb2, 5]]) data.setInt16(offset, value, true);
  data.setInt32(8, -123, true); data.setInt32(12, 5, true); data.setInt32(16, -7, true);
  header.fill(0x77, 0x496, 0x4a2);
  const node = { field164: null, field10: null, field14: "Resource\\", field118: "DOG",
    field138: [], field13c: 0, field140: 0, field144: [], field148: 0, field14c: 0 };
  const errorState = { code: 0, parameter: "" };
  const world = {
    allocateNativePetConstruction(size) {
      assert.equal(this, world); events.push(["allocate", size]);
      return size === 32 ? {} : new Array(size / 4);
    },
    freeNativePetConstruction(value) { assert.equal(this, world); events.push(["free", value]); },
    getShlGlobals() { return null; },
    getRawMemoryLibrary(value) { assert.equal(value, node.field10); return value; },
    loadRawMemoryFile(memory, path, mode, flags, throwing) {
      assert.equal(this, world);
      events.push(["load", path, mode, flags, throwing]);
      memory.field18 = { bytes: header }; memory.field8 = header.length;
    },
    globalLock(handle) { events.push(["lock"]); return handle.bytes; },
    globalUnlock(handle) { assert.equal(this, world); events.push(["unlock", handle]); },
    destroyRawMemory(memory, flags) { assert.equal(this, world); events.push(["destroy", memory, flags]); },
    getRawMemoryErrorState() { return errorState; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  return { actor, events, header, data, node, world, errorState,
    load: () => createNativeBallzHeader(actor, world).load(node) };
}

test("stock-sized BHD vectors bulk-clear new words and preserve the allocation tail", () => {
  const f = fixture(), frames = 16040, buffers = new Set();
  const heap = createNativeRuntimeMemory({allocateBytes: n => new Uint8Array(n).fill(0xa5)});
  f.data.setInt32(12,frames,true);
  f.data.setInt16(0xb2,frames-1,true);
  f.world.allocateNativePetConstruction = size => {
    if (size === 32) return {};
    const raw = heap.hostServices.allocateNativePetConstruction(size+4);
    buffers.add(raw.buffer);
    return raw;
  };
  const set = DataView.prototype.setInt32;
  let scalarZeros = 0;
  try {
    DataView.prototype.setInt32 = function(offset,value,little) {
      if (value === 0 && buffers.has(this.buffer)) scalarZeros++;
      return set.call(this,offset,value,little);
    };
    f.load();
  } finally { DataView.prototype.setInt32 = set; }
  assert.equal(scalarZeros,2,"only group zero's two published entries");
  for (const [table,first,penultimate,last] of [[f.node.field138,0,2,0],[f.node.field144,9998,9998,9998]]) {
    const data = new DataView(table.buffer,table.byteOffset);
    assert.equal(data.getInt32(0,true),first);
    assert.equal(data.getInt32(4*(frames-2),true),penultimate);
    assert.equal(data.getInt32(4*(frames-1),true),last);
    assert.equal(data.getUint32(4*frames,true),0xa5a5a5a5);
  }
});
test("fixed native header publishes signed fields and builds stable frame maps", () => {
  const f = fixture(), old = f.node.field138, old2 = f.node.field144;
  assert.equal(f.load(), undefined);
  assert.deepEqual([f.node.field150, f.node.field154, f.node.field158, f.node.field15c, f.node.field160],
    [67, 5, -123, 3, -7]);
  assert.deepEqual(f.node.field138, [0, 0, 2, 2, 2]);
  assert.deepEqual(f.node.field144, [9998, 9998, 9998, 9998, 9998]);
  assert.deepEqual([f.node.field13c, f.node.field140, f.node.field148, f.node.field14c], [5, 5, 5, 5]);
  assert.deepEqual([...f.header.subarray(0x496, 0x4a2)], Array(12).fill(0));
  assert.deepEqual(f.events.filter(e => e[0] === "load"), [["load", "Resource\\DOG.bhd", "rb", 0, 1]]);
  assert.deepEqual(f.events.filter(e => e[0] === "free"), [["free", old], ["free", old2]]);
  assert.equal(f.node.field164.fieldc, 0); assert.equal(f.node.field164.field4, null);
});

test("old BDT pointers resolve live and clear only after successful deleting virtual", () => {
  const f = fixture(), oldBytes = new Uint8Array(0xc66), oldView = new DataView(oldBytes.buffer);
  oldView.setUint32(0x496, 101, true); oldView.setUint32(0x49a, 102, true);
  const old = { field18: { bytes: oldBytes }, fieldc: 0, field4: null };
  const cached = {};
  f.node.field164 = old; f.node.field15c = 2;
  f.world.resolveRawMemoryPointer = id => { assert.equal(id, 101); return cached; };
  const destroy = f.world.destroyRawMemory;
  f.world.destroyRawMemory = function (target, flags) {
    destroy.call(this, target, flags);
    if (target === cached) {
      assert.equal(oldView.getUint32(0x496, true), 101);
      f.node.field15c = 1;
    }
  };
  f.load();
  assert.equal(oldView.getUint32(0x496, true), 0);
  assert.equal(oldView.getUint32(0x49a, true), 102);
  assert.deepEqual(f.events.filter(e => e[0] === "destroy").map(e => e[1]), [cached, old]);
  assert.notEqual(f.node.field164, old);
});

test("failed old lock skips pointer destruction/unlock but still deletes old memory", () => {
  const f = fixture(), old = { field18: null, fieldc: 0 };
  f.node.field164 = old;
  f.load();
  assert.equal(f.events[0][0], "destroy"); assert.equal(f.events[0][1], old);
  assert.equal(f.events.filter(e => e[0] === "unlock").length, 1);
});

test("failed old deleting virtual preserves pointer, old memory and lock", () => {
  const f = fixture();
  f.data.setUint32(0x496, 123, true);
  const old = { field18: { bytes: f.header }, fieldc: 0 };
  f.node.field164 = old; f.node.field15c = 1;
  f.world.resolveRawMemoryPointer = () => ({});
  f.world.destroyRawMemory = () => { throw new Error("delete failed"); };
  assert.throws(f.load, /delete failed/);
  assert.equal(f.data.getUint32(0x496, true), 123);
  assert.equal(f.node.field164, old); assert.equal(old.fieldc, 1);
  assert.equal(f.events.some(e => e[0] === "allocate"), false);
});

for (const [offset, value, line, format, args] of [
  [4, -1, 0x13e, 0x63fbb8, ["Resource\\DOG.bhd", -1, 15]],
  [0xac, 500, 0x142, 0x63fb5c, [500]],
  [0, 3178, 0x14a, 0x63fb18, [3178, 3178]],
  [2, 24, 0x151, 0x63facc, [24, 24]],
]) {
  test(`validation at${offset} preserves native diagnostic mismatch and locked failure`, () => {
    const f = fixture(); f.data.setInt16(offset, value, true);
    assert.throws(f.load, e => e.nativeCode === 9 && e.parameter === "Resource\\DOG.bhd");
    assert.deepEqual(f.events.filter(e => e[0] === "diagnostic"), [
      ["diagnostic", format, ...args], ["diagnostic", 0x63ac58, 0x63fb90, line, 9],
    ]);
    assert.equal(f.node.field150, undefined);
    assert.equal(f.node.field164.fieldc, 1);
    assert.equal(f.events.some(e => ["destroy", "unlock", "free"].includes(e[0])), false);
  });
}

test("signed negative group/ball/frame counts are not structural decoder restrictions", () => {
  const f = fixture();
  f.data.setInt16(6, -2, true); f.data.setInt16(0xac, -1, true); f.data.setInt32(12, -3, true);
  f.load();
  assert.deepEqual([f.node.field150, f.node.field15c, f.node.field13c, f.node.field148], [-2, -1, -3, -3]);
  assert.equal(f.data.getUint32(0x496, true), 0x77777777);
});

test("499 groups and a 259-byte path are accepted at the exact native boundaries", () => {
  const f = fixture();
  f.node.field14 = "x".repeat(252);
  f.data.setInt16(0xac, 499, true);
  f.header.fill(0, 0xae, 0x496);
  f.load();
  assert.equal(f.node.field15c, 499);
  assert.equal(f.events.find(e => e[0] === "load")[1].length, 259);
  assert.equal(f.data.getUint32(0x496 + 498 * 4, true), 0);
  const g = fixture(); g.node.field14 = "x".repeat(253);
  assert.throws(g.load, /260-byte/);
});

test("group endpoint signed reads and descending endpoints preserve native mapping", () => {
  const f = fixture();
  f.data.setInt16(0xae, 3, true); f.data.setInt16(0xb0, -1, true);
  f.load(); assert.deepEqual(f.node.field138, [0, 0, 0, 2, 2]);
});

test("shrink preserves capacity, backing identity and untouched tail", () => {
  const f = fixture(), groups = Array(9).fill(31), frames = Array(9).fill(32);
  Object.assign(f.node, { field138: groups, field13c: 9, field140: 9,
    field144: frames, field148: 9, field14c: 9 });
  f.load();
  assert.equal(f.node.field138, groups); assert.equal(f.node.field144, frames);
  assert.deepEqual(groups, [0, 0, 2, 2, 2, 31, 31, 31, 31]);
  assert.deepEqual(frames, [9998, 9998, 9998, 9998, 9998, 32, 32, 32, 32]);
  assert.deepEqual([f.node.field140, f.node.field14c], [9, 9]);
});

test("growth captures old pointer before allocator, rereads count and preserves unused cells", () => {
  const f = fixture(), old = [41, 42, 43], allocated = Array(6).fill(88);
  Object.assign(f.node, { field138: old, field13c: 3, field140: 3 });
  f.data.setInt16(0xac, 0, true);
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (size) {
    if (size === 24) {
      assert.equal(f.node.field140, 6); f.node.field13c = 2;
      old[0] = 99; f.node.field138 = ["replacement"];
      return allocated;
    }
    return allocate.call(this, size);
  };
  f.load();
  assert.equal(f.node.field138, allocated);
  assert.deepEqual(allocated, [99, 42, 0, 0, 0, 88]);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === old));
});

test("native XLoad error destroys new memory and rethrows live shared error after diagnostic", () => {
  const f = fixture();
  f.world.loadRawMemoryFile = () => {
    f.errorState.code = 14; f.errorState.parameter = "missing file";
    const error = new Error("native"); error.nativeCode = 14; throw error;
  };
  f.world.reportRawMemoryDiagnostic = (...args) => {
    assert.deepEqual(args, [0x63ac58, 0x63fb90, 0x135, 14]);
    f.errorState.code = 18;
  };
  assert.throws(f.load, e => e.nativeCode === 18 && e.parameter === "missing file");
  assert.equal(f.node.field164, null);
  assert.equal(f.events.filter(e => e[0] === "destroy").length, 1);
});

test("ordinary service exceptions are not swallowed or treated as native ErrorType", () => {
  const f = fixture(), error = new Error("IO provider bug");
  f.world.loadRawMemoryFile = () => { throw error; };
  assert.throws(f.load, e => e === error);
  assert.ok(f.node.field164);
  assert.equal(f.events.some(e => e[0] === "destroy"), false);
});

test("native constructor error frees unpublished allocation before the outer ErrorType handler", () => {
  const f = fixture(), allocation = {};
  f.world.allocateNativePetConstruction = () => allocation;
  f.world.getShlGlobals = () => {
    f.errorState.code = 7; f.errorState.parameter = "constructor failed";
    const error = new Error("native constructor"); error.nativeCode = 7; throw error;
  };
  assert.throws(f.load, e => e.nativeCode === 7);
  assert.equal(f.node.field164, null);
  assert.deepEqual(f.events, [
    ["free", allocation], ["diagnostic", 0x63ac58, 0x63fb90, 0x135, 7],
  ]);
});

test("null allocation is passed to XLoad, never replaced with a new successful object", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  f.world.loadRawMemoryFile = value => { assert.equal(value, null); throw new Error("null receiver"); };
  assert.throws(f.load, /null receiver/); assert.equal(f.node.field164, null);
});

test("invalid and asynchronous services fail at reached boundary", () => {
  for (const value of [null, () => Promise.resolve()]) {
    const f = fixture(); f.world.loadRawMemoryFile = value;
    assert.throws(f.load, /loadRawMemoryFile/); assert.ok(f.node.field164);
  }
});

test("bounded path and truncated header faults are explicit with no fabricated fallback", () => {
  const f = fixture(); f.node.field14 = "x".repeat(256);
  assert.throws(f.load, /260-byte/); assert.equal(f.node.field164, null);
  const g = fixture(); g.world.globalLock = () => new Uint8Array(4);
  assert.throws(g.load, RangeError); assert.equal(g.node.field164.fieldc, 1);
});

test("out-of-bounds group endpoint preserves completed stores instead of growing invented backing", () => {
  const f = fixture(); f.data.setInt16(0xae, 6, true);
  assert.throws(f.load, /allocated DWORD/);
  assert.deepEqual(f.node.field138, [0, 0, 0, 0, 0]);
  assert.equal(f.node.field13c, 5); assert.equal(f.node.field148, 0);
  assert.equal(f.node.field164.fieldc, 1);
});

test("geometry reload defaults to header on captured receiver, not a second host lookup", () => {
  const f = fixture(), key = "original";
  f.node.field4 = key; f.node.fieldc = f.node;
  f.world.getRawFrameNode = () => f.node;
  f.world.purgeAllBallData = () => { f.world.getRawFrameNode = () => assert.fail("second lookup"); };
  f.world.rebuildLinezBallMap = () => { throw new Error("next native boundary"); };
  assert.throws(() => createNativeGeometryRebuild(f.actor, f.world).reload(key, { field8bc: {} }),
    /next native boundary/);
  assert.deepEqual(f.node.field138, [0, 0, 2, 2, 2]); assert.equal(f.node.field164.fieldc, 0);
});

test("shared XUnlock decrements only positive counts, clears pointer before platform call", () => {
  for (const count of [-1, 0, 1, 2]) {
    const f = fixture(), pointer = {}, handle = {};
    const memory = { fieldc: count, field4: pointer, field18: handle };
    f.world.globalUnlock = value => {
      assert.equal(value, handle); assert.equal(memory.field4, null); assert.equal(memory.fieldc, 0);
      throw new Error("platform failure");
    };
    const work = () => createNativeRawMemory(f.world).unlock(memory);
    if (count === 1) assert.throws(work, /platform failure/);
    else work();
    assert.equal(memory.fieldc, count > 0 ? count - 1 : count);
    assert.equal(memory.field4, count === 1 ? null : pointer);
  }
});
