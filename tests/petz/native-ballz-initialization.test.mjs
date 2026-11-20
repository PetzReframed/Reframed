import test from "node:test";
import assert from "node:assert/strict";
import { createNativeBallzInitialization, NATIVE_BALLZ_VTABLES } from "../../web/petz/native-ballz-initialization.js";
import { NATIVE_LNZ_VTABLES } from "../../web/petz/native-lnz-construction.js";
import { createNativeBallFrameStorage } from "../../web/petz/native-ball-frame-construction.js";
import { createNativeCartesianRecordStorage } from "../../web/petz/native-cartesian-buffers.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE,
  NATIVE_TEXTURE_LINK_VTABLE } from "../../web/petz/native-texture-ownership.js";

function fixture() {
  const actor = {}, source = {}, events = [], node = {}, master = {}, sourcePointer = {};
  let token = 100;
  const header = new Uint8Array(0x2c);
  const data = new DataView(header.buffer);
  data.setInt16(0x26, -23, true); data.setInt16(0x28, 100, true);
  const lnz = {
    field8: -1, fieldc: 1, field1510c: 1,
    field118ec: 100, field118f0: 0, field118f4: 200, field118f8: 0,
    field74: [0, 6, 0], field1d270: [8, 9, 10],
    field15110: [{ field4: [1, 2, 3], field24: 55, field2c: 0, field34: -1 }],
  };
  const link = { field0: NATIVE_LNZ_VTABLES.reference, fieldc: null };
  link.field4 = link; link.field8 = link; lnz.field8bc = link;
  Object.defineProperty(lnz, "field8c8", { get: () => link.fieldc, set: value => { link.fieldc = value; } });
  // These are explicit test-only resource/allocator doubles, not production services.
  const world = {
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world); assert.equal(bytes, 0);
      events.push(["allocate", bytes, node.field0.address]);
      return [];
    },
    invokeNativeBallzSourceVirtual8(a, s) {
      assert.equal(a, actor); assert.equal(s, source); assert.equal(this, world);
      events.push(["source"]); return sourcePointer;
    },
    loadNativeBallzHeader(a, n) {
      assert.equal(this, world); assert.equal(a, actor); assert.equal(n, node);
      assert.equal(n.fieldc, n); assert.equal(n.field184, lnz);
      events.push(["load-header", n.field14, n.field118]);
      n.field150 = 2; n.field164 = { header };
    },
    lockNativeBallzHeader(a, memory, arg0, arg1) {
      assert.equal(a, actor); assert.equal(memory, node.field164);
      assert.equal(arg0, 0); assert.equal(arg1, 0);
      events.push(["lock", lnz.field8, node.field174]); return memory.header;
    },
    unlockNativeBallzHeader(a, memory) {
      assert.equal(a, actor); assert.equal(memory, node.field164);
      events.push(["unlock", node.field188.slice(0, 2)]);
    },
    getGlobalBallGroupMaster(a) { assert.equal(a, actor); events.push(["global"]); return master; },
    allocateBallFrame(bytes, n) {
      assert.equal(n, node); assert.equal(bytes, 0x550);
      events.push(["frame", node.field188.slice(0, 2)]);
      return createNativeBallFrameStorage(new Uint8Array(bytes).fill(0x71));
    },
    allocateBallFrameRetained(bytes) {
      assert.equal(bytes, 0x1c); events.push(["retained"]);
      return { pointerToken: ++token, fieldc: {} };
    },
    allocateRetainedReferences(bytes) { assert.equal(bytes, 0); events.push(["references"]); return []; },
    allocateCartesianRecords(bytes) {
      assert.equal(bytes, 4470); events.push(["cartesian"]);
      return createNativeCartesianRecordStorage(new Uint8Array(bytes).fill(0x72));
    },
    allocateRawFrameMemory(bytes, n) {
      assert.equal(bytes, 0x20); assert.equal(n, node); events.push(["memory"]); return {};
    },
    constructRawFrameMemory(memory, owner) {
      assert.equal(owner, null); events.push(["memory-construct"]); return memory;
    },
    allocateRawFrameScratch(memory, bytes, flags) {
      assert.equal(memory, node.field7b30); assert.equal(bytes, 954); assert.equal(flags, 0);
      events.push(["scratch"]); memory.storage = { originalScratch: true };
    },
    lockRawFrameScratch(memory, a, b) {
      assert.equal(a, 0); assert.equal(b, 1); events.push(["scratch-lock"]); return memory.storage;
    },
    loadNativeBallzTextures(a, n, onlyClothes) {
      assert.equal(a, actor); assert.equal(n, node); assert.equal(onlyClothes, false);
      events.push(["textures", n.field188.slice(0, 3), n.field9218.slice(0, 3)]);
    },
    destroyNativeScriptBallz(old, flags) { events.push(["destroy", old, flags]); },
  };
  const helper = createNativeBallzInitialization(actor, world);
  return { actor, source, sourcePointer, events, node, lnz, link, header, world, master, helper };
}
const construct = f => f.helper.construct(f.node, f.source);
const init = f => f.helper.init(f.node, "Resource\\", f.lnz, "DOG");

test("default BHD and texture loading compose with Ballz ownership, sizing and four real frames", () => {
  const f = fixture(); construct(f);
  const packed = new Uint8Array(0xc66), view = new DataView(packed.buffer);
  for (const [offset, value] of [[0, 0xc66], [2, 14], [4, 15], [6, 2],
    [0xac, 1], [0xae, 4], [0x26, -23], [0x28, 100]]) view.setInt16(offset, value, true);
  view.setInt32(12, 4, true);
  for (const name of ["loadNativeBallzHeader", "lockNativeBallzHeader", "unlockNativeBallzHeader",
    "loadNativeBallzTextures"]) {
    delete f.world[name];
  }
  const sourceTexture = createNativeTextureStorage(new Uint8Array(0x144).fill(23));
  const image = { fieldc: 1, pixels: Uint8Array.of(23) }, link = sourceTexture.field128;
  Object.assign(link, { field0: NATIVE_TEXTURE_LINK_VTABLE, field4: image, field8: image, fieldc: image });
  image.field4 = link; image.field8 = link;
  sourceTexture.field0 = NATIVE_TEXTURE_VTABLE; sourceTexture.field124 = null;
  f.lnz.field8cc = { field0: [sourceTexture], field4: 1, field8: 1 };
  f.lnz.field8dc = [{ field0: 0 }, { field0: -1 }, { field0: 0 }];
  Object.assign(f.world, {
    allocateNativePetConstruction(bytes) {
      if (bytes === 0x144) return createNativeTextureStorage(new Uint8Array(bytes));
      return bytes === 32 ? {} : new Array(bytes / 4);
    },
    freeNativePetConstruction() {},
    getShlGlobals() { return null; },
    getRawMemoryLibrary(source) { assert.equal(source, f.sourcePointer); return source; },
    loadRawMemoryFile(memory, path, mode, flags, throwing) {
      assert.equal(path, "Resource\\DOG.bhd");
      assert.deepEqual([mode, flags, throwing], ["rb", 0, 1]);
      memory.field18 = { bytes: packed }; memory.field8 = packed.length;
    },
    globalLock(handle) { return handle.bytes; },
    globalUnlock() {},
  });
  init(f);
  assert.equal(f.lnz.field8, 2); assert.equal(f.lnz.field8c8, f.node);
  assert.deepEqual(f.node.field138, [0, 0, 0, 0]);
  assert.deepEqual(f.node.field144, [9998, 9998, 9998, 9998]);
  assert.equal(f.node.field164.fieldc, 0);
  assert.equal(f.node.field174, 1);
  assert.equal(f.events.filter(e => e[0] === "frame").length, 4);
  assert.equal(f.node.field10e0, 3); assert.equal(f.node.field10dc[1], null);
  assert.equal(f.node.field10dc[0].field134, image); assert.equal(f.node.field10dc[2].field134, image);
  assert.notEqual(f.node.field10dc[0], f.node.field10dc[2]);
  assert.deepEqual(f.node.field10dc[0].field4, sourceTexture.field4);
  assert.equal(image.fieldc, 3);
});

test("complete constructor: three allocations, source dispatch, intrusive identities and array defaults", () => {
  const f = fixture();
  assert.equal(construct(f), f.node);
  assert.deepEqual(f.events, [
    ["allocate", 0, 0x5a76ac], ["allocate", 0, 0x5a76ac], ["source"], ["allocate", 0, 0x5a94f8],
  ]);
  const n = f.node;
  assert.equal(n.fieldc, n); assert.equal(n.field4, n); assert.equal(n.field8, n);
  assert.equal(n.field10, f.sourcePointer); assert.equal(n.field0, NATIVE_BALLZ_VTABLES.ballz);
  assert.equal(n.field168.field0, NATIVE_BALLZ_VTABLES.head);
  assert.equal(n.field168.field4, n.field168); assert.equal(n.field168.field8, n.field168);
  assert.equal(n.field174, 0); n.field174 = 4; assert.equal(n.field168.fieldc, 4);
  n.field168.fieldc = 8; assert.equal(n.field174, 8);
  assert.deepEqual([n.field150, n.field154, n.field158, n.field15c, n.field160, n.field164], [0, 0, 0, 0, -1, null]);
  assert.deepEqual(n.field10cc, [null, null, null, null]);
  n.field10d0 = "frame"; assert.equal(n.field10cc[1], "frame");
  assert.deepEqual(n.field78e9, Array(512).fill(0));
  assert.deepEqual(n.field7aec, Array(15).fill(-1));
  assert.deepEqual(n.field9a20, Array.from({ length: 512 }, (_, i) => i));
  assert.deepEqual(n.fielda220, Array(512).fill(0)); assert.deepEqual(n.fieldaa20, Array(512).fill(9999));
  for (const row of n.field10e8) assert.deepEqual(row, {
    field0: 0, field4: 0, field8: 0, fieldc: 0,
    field10: [256, 0, 0], field1c: [0, 256, 0], field28: [0, 0, 256],
  });
  assert.deepEqual(n.field9cc, Array(445).fill(0)); assert.deepEqual(n.field988, Array(16).fill(0));
  assert.deepEqual([n.field9a18, n.field9a1c, n.field9214, n.field78e8, n.field10c4, n.field10c8], [-7, 6, -1, 1, -1, -1]);
  assert.equal(0 in n.field188, false); assert.equal(0 in n.field9218, false);
  assert.equal(0 in n.field7b38[0], false);
});

test("constructor preserves unwritten cells and supplied backing without clearing whole object", () => {
  const f = fixture(), sizes = new Int32Array(512).fill(71), fat = new Int32Array(512).fill(72);
  const path = new Uint8Array(260).fill(73), name = new Uint8Array(32).fill(74);
  const added = Array.from({ length: 445 }, () => [75, 76, 77]);
  Object.assign(f.node, { field188: sizes, field9218: fat, field14: path, field118: name, field7b38: added, fieldb220: 99 });
  construct(f);
  assert.equal(f.node.field188, sizes); assert.equal(sizes[0], 71);
  assert.equal(f.node.field9218, fat); assert.equal(fat[511], 72);
  assert.equal(f.node.field7b38, added); assert.deepEqual(added[444], [75, 76, 77]);
  assert.deepEqual([...path.slice(0, 3)], [0, 73, 73]); assert.deepEqual([...name.slice(0, 3)], [0, 74, 74]);
  assert.equal(f.node.fieldb220, 99);
});

test("null zero-size allocations are stored; null source skips virtual call", () => {
  const f = fixture();
  f.world.allocateNativePetConstruction = () => null;
  delete f.world.invokeNativeBallzSourceVirtual8;
  f.helper.construct(f.node, null);
  assert.deepEqual([f.node.field138, f.node.field144, f.node.field10dc, f.node.field10], [null, null, null, null]);
});

test("numeric-zero Sprite source is native NULL and never dispatches a library virtual", () => {
  const f = fixture();
  f.actor.execution = { field4: 0 };
  delete f.world.invokeNativeBallzSourceVirtual8;
  f.world.getRawMemoryLibrary = () => assert.fail("NULL source must not dispatch");
  assert.equal(f.helper.construct(f.node, f.actor.execution.field4), f.node);
  assert.equal(f.actor.execution.field4, 0);
  assert.equal(f.node.field10, null);
  assert.equal(f.node.fieldc, f.node);
  assert.equal(f.node.field0, NATIVE_BALLZ_VTABLES.ballz);
  assert.equal(f.node.field174, 0);
  assert.deepEqual(f.events, [
    ["allocate", 0, 0x5a76ac], ["allocate", 0, 0x5a76ac], ["allocate", 0, 0x5a94f8],
  ]);
});

test("constructor allocation/source failures preserve native publication order", () => {
  for (const failAt of [1, 2, 3]) {
    const f = fixture(); let calls = 0;
    f.world.allocateNativePetConstruction = () => { if (++calls === failAt) throw Error("heap"); return []; };
    assert.throws(() => construct(f), /heap/);
    assert.equal(calls, failAt);
    assert.equal(f.node.field0, failAt < 3 ? NATIVE_BALLZ_VTABLES.linkBase : NATIVE_BALLZ_VTABLES.dataBase);
    assert.equal(f.node.field78e8, undefined);
    assert.equal(f.node.field10dc, failAt === 3 ? null : undefined);
  }
  const f = fixture(); delete f.world.invokeNativeBallzSourceVirtual8;
  assert.throws(() => construct(f), /getRawMemoryLibrary/);
  assert.equal(f.node.fieldc, f.node); assert.equal(f.node.field14, undefined);
});

test("outer Init uses real sizing, four real frame constructors and added-ball/fatness helpers", () => {
  const f = fixture(); construct(f); f.events.length = 0;
  assert.equal(init(f), undefined);
  assert.equal(f.node.field184, f.lnz); assert.equal(f.lnz.field8c8, f.node);
  assert.equal(f.node.field168.field4, f.link); assert.equal(f.link.field8, f.node.field168);
  assert.equal(f.node.field174, 1); assert.equal(f.lnz.field8, 2); assert.equal(f.node.field180, f.master);
  assert.deepEqual(f.events.map(e => e[0]), [
    "load-header", "lock", "unlock", "global",
    ...Array(4).fill(["frame", "retained", "references", "cartesian"]).flat(),
    "memory", "memory-construct", "scratch", "scratch-lock", "textures",
  ]);
  assert.deepEqual(f.events[2], ["unlock", [-23, 100]]);
  assert.deepEqual(f.events[4], ["frame", [-23, 200]]);
  assert.deepEqual(f.events.at(-1), ["textures", [-23, 200, 55], [8, 9, 10]]);
  assert.deepEqual(f.node.field7b38[0], [1, 2, 3]);
  assert.equal(f.node.field10c0, 1); assert.equal(f.node.field9214, 50);
  for (const frame of f.node.field10cc) {
    assert.equal(frame.field10, -1); assert.equal(frame.fieldb0, -2);
    assert.equal(frame.field54c, 447); assert.equal(frame.field548, 447);
    assert.equal(frame.field130, 0); assert.equal(frame.field544.bytes.every(v => v === 0), true);
  }
});

test("reinitialization keeps same target count stable but repeats allocations and resource loads", () => {
  const f = fixture(); construct(f); init(f); const frame = f.node.field10cc[0];
  f.events.length = 0; init(f);
  assert.equal(f.node.field174, 1); assert.notEqual(f.node.field10cc[0], frame);
  assert.deepEqual(f.node.field188.slice(0, 3), [-23, 200, 55]);
  assert.equal(f.events.filter(e => e[0] === "frame").length, 4);
});

test("reference reassignment detaches/decrements old before link and deletes last owner", () => {
  const f = fixture(); construct(f);
  const old = { field174: 1 }, head = { field4: f.link, field8: f.link };
  f.link.field4 = head; f.link.field8 = head; f.link.fieldc = old;
  init(f);
  assert.equal(old.field174, 0); assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.deepEqual(f.events.find(e => e[0] === "destroy"), ["destroy", old, 1]);
  assert.equal(f.node.field174, 1);
});

test("unlinked prior target is not decremented; deletion observes its existing count", () => {
  const f = fixture(); construct(f); const old = { field174: 0 }; f.link.fieldc = old;
  init(f); assert.equal(old.field174, 0);
  assert.equal(f.events.filter(e => e[0] === "destroy").length, 1);
});

test("loader can replace live LnZ; captured replacement, not argument, receives reference and base count", () => {
  const f = fixture(); construct(f);
  const original = f.world.loadNativeBallzHeader, replacement = fixture().lnz;
  f.world.loadNativeBallzHeader = function (...args) { original.apply(this, args); f.node.field184 = replacement; };
  init(f);
  assert.equal(f.lnz.field8c8, null); assert.equal(f.lnz.field8, -1);
  assert.equal(replacement.field8c8, f.node); assert.equal(replacement.field8, 2);
});

test("missing deep resource services fail exactly where reached, never fabricate success", () => {
  for (const name of ["loadNativeBallzHeader", "getGlobalBallGroupMaster",
    "allocateBallFrame", "loadNativeBallzTextures"]) {
    const f = fixture(); construct(f); f.world[name] = null;
    assert.throws(() => init(f), new RegExp(name));
    assert.equal(f.node.field184, f.lnz); assert.equal(f.node.field14, "Resource\\");
    if (name !== "loadNativeBallzHeader") assert.equal(f.node.field150, 2);
    if (name === "loadNativeBallzTextures") assert.equal(f.node.field9214, 50);
  }
});

test("BHD size failure preserves first signed store and does not invent unlock/finally", () => {
  const f = fixture(); construct(f);
  f.world.lockNativeBallzHeader = () => f.header.subarray(0, 0x28);
  assert.throws(() => init(f), /actual BHD signed size bytes/);
  assert.equal(f.node.field188[0], -23); assert.equal(1 in f.node.field188, false);
  assert.equal(f.events.some(e => e[0] === "unlock"), false);
});

test("null outer frame allocations are retained and initialization continues", () => {
  const f = fixture(); construct(f); let allocations = 0;
  f.world.allocateBallFrame = () => { allocations++; return null; };
  init(f);
  assert.equal(allocations, 4); assert.deepEqual(f.node.field10cc, [null, null, null, null]);
  assert.equal(f.events.at(-1)[0], "textures");
});

test("null retained allocation faults after BallState clearing and before frame publication", () => {
  const f = fixture(); construct(f); let frame;
  const allocate = f.world.allocateBallFrame;
  f.world.allocateBallFrame = (...args) => (frame = allocate(...args));
  f.world.allocateBallFrameRetained = () => null;
  assert.throws(() => init(f), /nonnull retained receiver/);
  assert.equal(frame.state.words.every(v => v === 0), true);
  assert.equal(f.node.field10cc[0], null);
  assert.equal(f.events.some(e => e[0] === "textures"), false);
});

test("native NUL copies preserve destination tails; byte input and early NUL are supported", () => {
  const f = fixture(); construct(f);
  f.node.field14 = new Uint8Array(260).fill(71); f.node.field118 = new Uint8Array(32).fill(72);
  f.helper.init(f.node, Uint8Array.of(65, 0, 99), f.lnz, "B\0IGNORED");
  assert.deepEqual([...f.node.field14.slice(0, 3)], [65, 0, 71]);
  assert.deepEqual([...f.node.field118.slice(0, 3)], [66, 0, 72]);
});

test("async boundary rejects after side effects and no subsequent stage runs", () => {
  const f = fixture(); construct(f);
  f.world.loadNativeBallzHeader = () => { f.node.field150 = 99; return Promise.resolve(); };
  assert.throws(() => init(f), /synchronous loadNativeBallzHeader/);
  assert.equal(f.node.field150, 99); assert.equal(f.node.field174, 0);
});

test("shared XMemory defaults allocate and lock real host backing; recovered unlock balances header", () => {
  const f = fixture(), originalAllocation = f.world.allocateNativePetConstruction;
  delete f.world.invokeNativeBallzSourceVirtual8;
  f.world.getRawMemoryLibrary = source => {
    assert.equal(source, f.source); return f.sourcePointer;
  };
  construct(f);
  for (const name of ["allocateRawFrameMemory", "constructRawFrameMemory", "allocateRawFrameScratch",
    "lockRawFrameScratch", "lockNativeBallzHeader", "unlockNativeBallzHeader"]) delete f.world[name];
  const loader = f.world.loadNativeBallzHeader;
  f.world.loadNativeBallzHeader = function (...args) {
    loader.apply(this, args);
    Object.assign(f.node.field164, { field18: { bytes: f.header }, fieldc: 0, field4: null, field8: f.header.length });
  };
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 0x20) { f.events.push(["raw-memory-allocation"]); return {}; }
    return originalAllocation.call(this, bytes);
  };
  f.world.getShlGlobals = () => null;
  f.world.globalAlloc = function (flags, bytes) {
    assert.equal(this, f.world); assert.equal(flags, 0x2002); assert.equal(bytes, 954);
    f.events.push(["globalAlloc"]); return { bytes: new Uint8Array(bytes).fill(0x6a) };
  };
  f.world.globalLock = function (handle) {
    assert.equal(this, f.world); f.events.push(["globalLock"]); return handle.bytes;
  };
  f.world.globalUnlock = function (handle) {
    assert.equal(this, f.world); assert.equal(handle, f.node.field164.field18);
    assert.equal(f.node.field164.fieldc, 0); assert.equal(f.node.field164.field4, null);
    f.events.push(["globalUnlock"]); return false;
  };
  init(f);
  assert.equal(f.node.field7b30.field0, 0x5a8bac);
  assert.equal(f.node.field7b30.field8, 954); assert.equal(f.node.field7b30.fieldc, 1);
  assert.equal(f.node.field7b34, f.node.field7b30.field18.bytes);
  assert.equal(f.node.field7b34.every(v => v === 0x6a), true);
  assert.equal(f.node.field164.fieldc, 0); assert.equal(f.node.field164.field4, null);
  assert.equal(f.events.filter(e => e[0] === "globalUnlock").length, 1);
});

test("default XMemory unlock preserves nested and nonpositive lock counts without OS calls", () => {
  for (const count of [-1, 0, 2]) {
    const f = fixture(); construct(f);
    const loader = f.world.loadNativeBallzHeader;
    f.world.loadNativeBallzHeader = function (...args) {
      loader.apply(this, args);
      Object.assign(f.node.field164, { fieldc: count, field4: f.header, field18: {} });
    };
    delete f.world.unlockNativeBallzHeader;
    init(f);
    assert.equal(f.node.field164.fieldc, count > 0 ? count - 1 : count);
    assert.equal(f.node.field164.field4, f.header);
  }
});

test("unknown LnZ reference virtual dispatch is required and its original captured head is counted", () => {
  const f = fixture(); construct(f); f.link.field0 = { address: 123 };
  assert.throws(() => init(f), /linkBallStateResource/);
  assert.equal(f.link.fieldc, f.node); assert.equal(f.node.field174, 0);
  f.link.fieldc = null;
  const originalHead = f.node.field168;
  f.world.linkBallStateResource = function (link, table, node, offset) {
    assert.equal(this, f.world); assert.equal(link, f.link);
    assert.equal(table, f.link.field0); assert.equal(node, f.node); assert.equal(offset, 0x168);
    node.field168 = { fieldc: 20 };
  };
  init(f);
  assert.equal(originalHead.fieldc, 1); assert.equal(f.node.field168.fieldc, 20);
});

test("native string copying captures each DWORD before forward overlapping writes", () => {
  const f = fixture(); construct(f);
  const backing = Uint8Array.of(65, 66, 67, 68, 69, 70, 71, 0, 99);
  f.node.field14 = backing.subarray(1); f.node.field118 = new Array(32).fill(77);
  f.helper.init(f.node, backing.subarray(0, 8), f.lnz, [88, 0, 99]);
  assert.deepEqual([...f.node.field14], [65, 66, 67, 68, 68, 70, 71, 0]);
  assert.deepEqual(f.node.field118.slice(0, 3), [88, 0, 77]);
});

test("custom raw-memory vtable cannot silently receive the concrete allocation implementation", () => {
  const f = fixture(); construct(f);
  delete f.world.allocateRawFrameScratch;
  assert.throws(() => init(f), /allocateRawFrameScratch for unknown XMemory vtable/);
  assert.notEqual(f.node.field7b30, null); assert.equal(f.node.field7b34, null);
  assert.equal(f.events.some(e => e[0] === "textures"), false);
});
