import test from "node:test";
import assert from "node:assert/strict";
import { createNativeBallzTextures } from "../../web/petz/native-ballz-textures.js";
import { createNativeTextureOwnership, createNativeTextureStorage,
  NATIVE_TEXTURE_VTABLE, NATIVE_TEXTURE_BASE_VTABLE, NATIVE_TEXTURE_LINK_VTABLE } from "../../web/petz/native-texture-ownership.js";
import { createNativeGeometryRebuild } from "../../web/petz/native-geometry-rebuild.js";
import { createNativeCartesianPoseFrame } from "../../web/petz/native-cartesian-pose-cache.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";
import { nativeLnzClothingPointerView as pointerView } from "../../web/petz/native-lnz-clothing-construction.js";

function texture(value = 42) {
  const bytes = new Uint8Array(0x144).fill(value), entry = createNativeTextureStorage(bytes);
  entry.field0 = NATIVE_TEXTURE_VTABLE; entry.field124 = null;
  entry.field11c = 0; entry.field120 = 7;
  const link = entry.field128, head = { fieldc: 1, pixels: Uint8Array.of(value) };
  Object.assign(link, { field0: NATIVE_TEXTURE_LINK_VTABLE, field4: head, field8: head, fieldc: head });
  head.field4 = link; head.field8 = link;
  return entry;
}
function fixture(indices = [0, 1]) {
  const events = [], first = texture(41), second = texture(42);
  const lnz = { field8: indices.length, fieldc: 0, field8cc: { field0: [first, second], field4: 2, field8: 2 },
    field8dc: indices.map(field0 => ({ field0 })), field74: indices.map(() => 5), field3218: null };
  const node = { field184: lnz, field10dc: [], field10e0: 0, field10e4: 0,
    field78e9: indices.map(() => 0) };
  node.fieldc = node;
  const world = {
    allocateNativePetConstruction(size) {
      assert.equal(this, world); events.push(["allocate", size]);
      return size === 0x144 ? createNativeTextureStorage(new Uint8Array(size).fill(0x77)) : new Array(size / 4);
    },
    freeNativePetConstruction(allocation) { assert.equal(this, world); events.push(["free", allocation]); },
    getRawMemoryLibrary(library) { assert.equal(this, world); events.push(["clone-library", library]); return { original: library }; },
    deleteRawMemoryLibrary(library, flags) { events.push(["delete-library", library, flags]); },
    destroyNativeTextureData(head, flags) { events.push(["delete-data", head, flags]); },
  };
  return { actor: {}, events, first, second, lnz, node, world,
    ownership: createNativeTextureOwnership(world),
    load: clothes => createNativeBallzTextures({}, world).load(node, clothes) };
}

test("raw LnZ and Ballz pointer allocations retain owners through growth and clothing replacement", () => {
  const f = fixture([0, 1]), allocate = f.world.allocateNativePetConstruction;
  const source = new Uint8Array(8); pointerView(source)[0] = f.first; pointerView(source)[1] = f.second;
  f.lnz.field8cc.field0 = source;
  f.world.allocateNativePetConstruction = function (size) {
    return size === 0x144 ? allocate.call(f.world, size) : new Uint8Array(size);
  };
  f.load(false);
  const original = f.node.field10dc, firstCopies = [...pointerView(original)];
  assert.ok(original instanceof Uint8Array); assert.notEqual(firstCopies[0], f.first);
  assert.equal(firstCopies[1].field134, f.second.field134);
  f.lnz.field8 = 3; f.lnz.field8dc.push({field0:0}); f.lnz.field74.push(5); f.node.field78e9.push(0);
  f.load(false);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === original));
  assert.ok(f.node.field10dc instanceof Uint8Array); assert.equal(f.node.field10e0, 3);
  f.first.field11c = 1; f.node.field78e9[1] = 1;
  f.load(true); assert.equal(pointerView(f.node.field10dc)[1].field134, f.first.field134);
  f.lnz.field8 = 0; f.load(false);
  assert.ok(pointerView(f.node.field10dc).slice(0, 3).every(value => value === null));
  assert.equal(f.first.field134.fieldc, 1); assert.equal(f.second.field134.fieldc, 1);
});

test("texture copy preserves prefix bytes but owns fresh library/link and reset tail fields", () => {
  const f = fixture(), source = f.first, destination = f.world.allocateNativePetConstruction(0x144);
  const library = {}; source.field124 = library;
  assert.equal(f.ownership.constructCopy(destination, source), destination);
  assert.deepEqual(destination.field4, source.field4); assert.notEqual(destination.field4, source.field4);
  assert.deepEqual(destination.field124, { original: library });
  assert.equal(destination.field134, source.field134); assert.equal(source.field134.fieldc, 2);
  assert.equal(destination.field128.field0, NATIVE_TEXTURE_LINK_VTABLE);
  assert.deepEqual([destination.field138, destination.field13c, destination.field140], [0, -1, -1]);
  destination.field120 = -1; assert.equal(source.field120, 7);
});

test("copy shares exact image identity and releasing last owner destroys data once", () => {
  const f = fixture(), destination = [];
  destination.length = 1; destination[0] = null;
  f.ownership.copySlot(destination, 0, [f.first], 0);
  const copied = destination[0], head = f.first.field134;
  assert.equal(copied.field134.pixels, head.pixels);
  f.ownership.destroy(f.first, 1);
  assert.equal(head.fieldc, 1); assert.equal(f.events.some(e => e[0] === "delete-data"), false);
  f.ownership.clearSlot(destination, 0);
  assert.equal(head.fieldc, 0); assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(destination[0], null);
  assert.equal(f.events.filter(e => e[0] === "delete-data").length, 1);
});

test("self-assignment deletes before reading source, rather than hiding aliasing with a snapshot", () => {
  const f = fixture(), backing = [f.first], head = f.first.field134;
  f.ownership.copySlot(backing, 0, backing, 0);
  assert.equal(backing[0], null); assert.equal(head.fieldc, 0);
  assert.equal(f.events.some(e => e[0] === "allocate"), false);
});

test("copy rereads source slot after allocation and never clones a stale source", () => {
  const f = fixture(), input = [f.first], output = [null];
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (size) {
    input[0] = f.second; return allocate.call(this, size);
  };
  f.ownership.copySlot(output, 0, input, 0);
  assert.deepEqual(output[0].field4, f.second.field4);
  assert.equal(f.first.field134.fieldc, 1); assert.equal(f.second.field134.fieldc, 2);
});

test("null copy allocation remains null; old owner is still destroyed", () => {
  const f = fixture(), output = [f.second];
  f.world.allocateNativePetConstruction = () => null;
  f.ownership.copySlot(output, 0, [f.first], 0);
  assert.equal(output[0], null); assert.equal(f.first.field134.fieldc, 1);
});

test("failed deleting virtual leaves destination pointer unchanged", () => {
  const f = fixture(), output = [f.second], error = new Error("delete failed");
  f.world.destroyNativeTexture = () => { throw error; };
  assert.throws(() => f.ownership.copySlot(output, 0, [f.first], 0), e => e === error);
  assert.equal(output[0], f.second); assert.equal(f.events.length, 0);
});

test("native constructor error unwinds link/base then frees unpublished allocation", () => {
  const f = fixture(), output = [null], library = {};
  f.first.field124 = library;
  f.world.getRawMemoryLibrary = () => { throw Object.assign(new Error("native"), { nativeCode: 4 }); };
  assert.throws(() => f.ownership.copySlot(output, 0, [f.first], 0), e => e.nativeCode === 4);
  assert.equal(output[0], null);
  const freed = f.events.find(e => e[0] === "free")[1];
  assert.equal(freed.field0, NATIVE_TEXTURE_BASE_VTABLE);
  assert.equal(freed.field128.field4, freed.field128);
  assert.equal(f.first.field134.fieldc, 1);
});

test("native library deletion failure releases link but does not free receiver or retry library", () => {
  const f = fixture(), head = f.first.field134;
  f.first.field124 = {};
  f.world.deleteRawMemoryLibrary = () => { throw Object.assign(new Error("native"), { nativeCode: 4 }); };
  assert.throws(() => f.ownership.destroy(f.first), e => e.nativeCode === 4);
  assert.equal(head.fieldc, 0); assert.equal(f.first.field0, NATIVE_TEXTURE_BASE_VTABLE);
  assert.ok(f.first.field124);
  assert.equal(f.events.some(e => e[0] === "free"), false);
});

test("data deletion error clears reference, unwinds base tables and never frees receiver", () => {
  const f = fixture(), head = f.first.field134;
  f.world.destroyNativeTextureData = () => { throw Object.assign(new Error("native data"), { nativeCode: 5 }); };
  assert.throws(() => f.ownership.destroy(f.first), e => e.nativeCode === 5);
  assert.equal(head.fieldc, 0); assert.equal(head.field4, head);
  assert.equal(f.first.field134, null); assert.equal(f.first.field0, NATIVE_TEXTURE_BASE_VTABLE);
  assert.equal(f.first.field128.field0.address, 0x5a76ac);
  assert.equal(f.events.some(e => e[0] === "free"), false);
});

test("nondeleting destruction releases resources but keeps receiver allocation", () => {
  const f = fixture();
  assert.equal(f.ownership.destroy(f.first, 0), f.first);
  assert.equal(f.first.field134, null);
  assert.equal(f.events.some(e => e[0] === "free"), false);
  assert.throws(() => f.ownership.destroy(f.second, NaN), /destructor flags/);
});

test("ordinary constructor exceptions are not treated as native ErrorType unwind", () => {
  const f = fixture(), output = [null]; f.first.field124 = {};
  f.world.getRawMemoryLibrary = () => { throw new Error("host error"); };
  assert.throws(() => f.ownership.copySlot(output, 0, [f.first], 0), /host error/);
  assert.equal(f.events.some(e => e[0] === "free"), false);
});

test("unknown texture vtables require explicit deletion instead of guessed resource layout", () => {
  const f = fixture(), entry = { field0: { address: 123 } };
  assert.throws(() => f.ownership.destroy(entry), /destroyNativeTexture/);
  f.world.destroyNativeTexture = function (value, flags) {
    assert.equal(this, f.world); assert.equal(value, entry); assert.equal(flags, 1);
  };
  f.ownership.destroy(entry);
});

test("initial load uses canonical own LnZ vector and produces distinct texture owners", () => {
  const f = fixture([1, 0, 1]);
  assert.equal(f.load(false), undefined);
  assert.deepEqual([f.node.field10e0, f.node.field10e4], [3, 3]);
  assert.deepEqual(f.node.field10dc.map(t => t.field134), [f.second.field134, f.first.field134, f.second.field134]);
  assert.notEqual(f.node.field10dc[0], f.node.field10dc[2]);
  assert.equal(f.second.field134.fieldc, 3); assert.equal(f.first.field134.fieldc, 2);
});

test("root LnZ supplies count while own LnZ supplies indices and resources", () => {
  const f = fixture([1, 0, 1]);
  f.node.fieldc = { field184: { field8: 1, fieldc: 1 } };
  f.load(false);
  assert.equal(f.node.field10e0, 2);
  assert.equal(f.node.field10dc[0].field134, f.second.field134);
});

test("negative texture index deletes previous slot, missing pixel sources are not fabricated", () => {
  const f = fixture([0]); f.load(false);
  const old = f.node.field10dc[0], backing = f.node.field10dc;
  f.lnz.field8dc[0].field0 = -1;
  f.load(false);
  assert.equal(f.node.field10dc, backing); assert.equal(backing[0], null);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === old));
});

test("native pointer arithmetic distinguishes NULL+0 from NULL+nonzero source slot", () => {
  const f = fixture([0]); f.lnz.field8cc.field0 = null;
  f.load(false); assert.equal(f.node.field10dc[0], null);
  f.lnz.field8dc[0].field0 = 1;
  assert.throws(() => f.load(false), /texture slot/);
});

test("vector growth deep-copies retained slots, destroys old owners, then performs ordinary assignment", () => {
  const f = fixture([0]); f.load(false);
  const oldArray = f.node.field10dc, oldOwner = oldArray[0];
  f.lnz.field8 = 2; f.lnz.field8dc.push({ field0: 1 });
  f.events.length = 0; f.load(false);
  assert.equal(oldArray[0], null); assert.notEqual(f.node.field10dc, oldArray);
  assert.equal(f.node.field10e4, 2);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [8, 0x144, 0x144, 0x144]);
  const oldFree = f.events.findIndex(e => e[0] === "free" && e[1] === oldOwner);
  const arrayFree = f.events.findIndex(e => e[0] === "free" && e[1] === oldArray);
  assert.ok(oldFree >= 0 && arrayFree > oldFree);
  assert.equal(f.first.field134.fieldc, 2); assert.equal(f.second.field134.fieldc, 2);
});

test("vector shrink destroys truncated slots, retains capacity and clears removed storage", () => {
  const f = fixture([0, 1, 0]); f.load(false);
  const backing = f.node.field10dc;
  f.lnz.field8 = 1; f.load(false);
  assert.equal(f.node.field10dc, backing); assert.equal(f.node.field10e4, 3);
  assert.equal(f.node.field10e0, 1); assert.deepEqual(backing.slice(1), [null, null]);
});

test("reserve failure keeps published capacity and partial destination, not a rollback", () => {
  const f = fixture([0]); f.load(false);
  const old = f.node.field10dc;
  f.lnz.field8 = 2;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (size) {
    if (size === 0x144) throw new Error("texture allocation failed");
    return allocate.call(this, size);
  };
  assert.throws(() => f.load(false), /texture allocation failed/);
  assert.equal(f.node.field10e4, 2); assert.equal(f.node.field10e0, 1);
  assert.notEqual(f.node.field10dc, old); assert.equal(f.node.field10dc[0], null);
  assert.notEqual(old[0], null);
});

test("clothing pass still rebuilds ordinary textures before applying exclusions", () => {
  const f = fixture([1]); f.load(false);
  const old = f.node.field10dc[0]; f.load(true);
  assert.notEqual(f.node.field10dc[0], old);
  assert.equal(f.node.field10dc[0].field134, f.second.field134);
});

for (const [name, setup] of [
  ["unmarked ball", f => { f.node.field78e9[0] = 0; }],
  ["color19", f => { f.lnz.field74[0] = 19; }],
  ["color20", f => { f.lnz.field74[0] = 20; }],
  ["covered clothing", f => { f.lnz.field3218 = { field18: [1] }; }],
  ["transparent texture", f => { f.second.field11c = 1; f.second.field120 = -1; }],
]) {
  test(`clothing replacement preserves ${name}`, () => {
    const f = fixture([1]); f.node.field78e9[0] = 1; f.first.field11c = 1;
    setup(f); f.load(true);
    assert.equal(f.node.field10dc[0].field134, f.second.field134);
  });
}

test("eligible clothing ball replaces its texture with own first texture only when flagged", () => {
  for (const flag of [0, 1]) {
    const f = fixture([1]); f.node.field78e9[0] = 1; f.first.field11c = flag;
    f.load(true);
    if (flag) assert.equal(f.node.field10dc[0].field134, f.first.field134);
    else assert.equal(f.node.field10dc[0], null);
  }
});

test("empty per-ball texture is not replaced by first texture during clothing pass", () => {
  const f = fixture([-1]); f.node.field78e9[0] = 1; f.first.field11c = 1;
  f.load(true); assert.equal(f.node.field10dc[0], null);
});

test("geometry clothing change uses default texture ownership then invalidates real frames", () => {
  const f = fixture([1]); f.node.field78e9[0] = 1; f.first.field11c = 1;
  const frames = Array.from({ length: 4 }, () => {
    const frame = createNativeCartesianPoseFrame(new Uint8Array(0x144));
    frame.field130 = 1; frame.field10 = 12; return frame;
  });
  f.node.field10cc = frames;
  f.world.getRawFrameNode = () => f.node;
  f.world.initAddedBallz = () => { f.world.getRawFrameNode = () => assert.fail("second host lookup"); };
  createNativeGeometryRebuild(f.actor, f.world).clothesChanged("node");
  assert.equal(f.node.field10dc[0].field134, f.first.field134);
  assert.deepEqual(frames.map(frame => [frame.field130, frame.field10]), Array(4).fill([0, -1]));
});

test("LnZ reset defaults to actual texture deletion before resetting later state", () => {
  const f = fixture(), lnz = {
    field8cc: { field0: [f.first], field4: 1 }, field8dc: [],
  };
  assert.throws(() => createNativeLnzConstruction(f.world).reset(lnz), /field8dc/);
  assert.equal(lnz.field8cc.field0[0], null); assert.equal(lnz.field8cc.field4, 0);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === f.first));
});

test("asynchronous ownership services fail after their synchronous prefix", () => {
  const f = fixture([0]); f.first.field124 = {};
  f.world.getRawMemoryLibrary = () => Promise.resolve(null);
  assert.throws(() => f.load(false), /synchronous getRawMemoryLibrary/);
  assert.equal(f.node.field10e0, 1); assert.equal(f.node.field10dc[0], null);
});
