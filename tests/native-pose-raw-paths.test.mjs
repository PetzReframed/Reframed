// Differential gate for the validated raw-byte paths of pose geometry: initial
// frame sizing, frame bounds, frame pose (added and head loops) and raw frame
// composition (base copy, difference and size-change output loops). Each case
// runs twice on identical seeded heap fixtures: once on canonical storage (the
// raw paths) and once with one decorating accessor replaced by an equivalent
// wrapper, which fails validation and runs the checked code. Bytes of every
// allocation, the pose state and any error message must match.
import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../web/native-runtime-memory.js";
import { prepareNativeBallzStorage, nativeBallzFrameStorage, nativeBallzCartesianStorage,
  nativeBallzAccessorsIntact } from "../web/native-ballz-storage.js";
import { nativeCartesianRecordData } from "../web/native-cartesian-buffers.js";
import { createNativeLnzStorage } from "../web/native-lnz-storage.js";
import { createNativeCartesianPoseState } from "../web/native-cartesian-pose-cache.js";
import { createNativeRawFrameStorage, nativeRawFrameStorageData } from "../web/native-raw-frame-storage.js";
import { createNativeInitialFrameSizing } from "../web/native-initial-frame-sizing.js";
import { createNativeFrameBounds } from "../web/native-frame-bounds.js";
import { createNativeFramePose } from "../web/native-frame-pose.js";
import { createNativeRawFrameComposition } from "../web/native-raw-frame-composition.js";

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (next, low, high) => low + Math.floor(next() * (high - low + 1));

// A Ballz receiver, BallFrameEx, Cartesian records, LnZ parameters, a pose
// state and raw frames, all filled from one seed. options adjust the shape.
function fixture(seed, options = {}) {
  const next = random(seed), allocations = [];
  const memory = createNativeRuntimeMemory({ allocateBytes(size) {
    const raw = new Uint8Array(size); for (let i = 0; i < size; i++) raw[i] = int(next, 0, 255);
    allocations.push(raw); return raw;
  } });
  const allocate = memory.hostServices.allocateNativePetConstruction;
  const base = options.base ?? int(next, 4, 20), added = options.added ?? int(next, 0, 6);
  const capacity = options.capacity ?? base + added + int(next, 0, 3);
  const node = prepareNativeBallzStorage(memory, allocate(0xb220));
  const frame = nativeBallzFrameStorage(allocate(0x550));
  const cartesian = nativeBallzCartesianStorage(allocate(capacity * 10));
  const lnz = createNativeLnzStorage(memory, allocate(0x1e274));
  node.field150 = base; node.field10c0 = added; node.field184 = lnz; frame.field544 = cartesian;
  for (let i = 0; i < 16; i++) node.field9cc[i] = options.activity?.[i] ?? int(next, -1, 2);
  for (let i = 0; i < 64; i++) { node.field188[i] = int(next, 0, 80); node.field9218[i] = int(next, -10, 10); }
  for (let i = 0; i < 16; i++) for (let axis = 0; axis < 3; axis++) node.field7b38[i][axis] = next() < 0.5 ? 0 : int(next, -40, 40);
  for (let i = 0; i < 64; i++) lnz.field74[i] = options.areas?.[i] ?? int(next, 0, 20);
  for (let i = 0; i < 64; i++) lnz.field35cc[i] = next() < 0.8 ? 0 : 1;
  for (let i = 0; i < 16; i++) lnz.field15110[i * 14] = options.parent ?? int(next, 0, base - 1);
  lnz.field87c = options.pivot ?? int(next, 0, base - 1); lnz.field323c = int(next, 0, 1); lnz.field1b268 = 0;
  const data = new DataView(cartesian.bytes.buffer, cartesian.bytes.byteOffset, cartesian.bytes.byteLength);
  for (let ball = 0; ball < capacity; ball++) for (let axis = 0; axis < 3; axis++) data.setInt16(ball * 10 + axis * 2, int(next, -900, 900), true);
  const words = new Uint32Array(77);
  for (let i = 0; i < 77; i++) words[i] = int(next, -60, 60) >>> 0;
  const state = createNativeCartesianPoseState(words);
  state.field14 = int(next, 200, 300); state.field3c = int(next, 200, 300); state.field50 = 1;
  if (options.auxiliary === false) for (const name of ["fielda4", "fielda8", "fieldac", "fieldb0"]) state[name] = 0;
  for (const [name, value] of Object.entries(options.state ?? {})) state[name] = value;
  const frames = [0, 1, 2].map(() => {
    const balls = Math.max(1, base), raw = createNativeRawFrameStorage(allocate(14 + balls * 10 + 2 + 16), balls);
    raw.sizeChangeCount = int(next, 0, 3);
    for (let i = 0; i < raw.sizeChangeCount; i++) raw.sizeChanges[i] = { ball: int(next, 0, balls - 1), delta: int(next, -4, 4) };
    return raw;
  });
  const scratch = allocate(14 + base * 10 + 2 + 4 * 64);
  node.field7b34 = scratch;
  if (options.gate) { lnz.field89e = 1; lnz.field880 = 0; lnz.field884 = 1; lnz.field888 = 2; } else lnz.field89e = 0;
  return { memory, allocations, node, frame, cartesian, lnz, state, frames, scratch, count: options.count ?? base + added };
}
// Replace one decorating accessor with an equivalent wrapper: the raw paths
// must decline it and the checked code must run.
function checked(f, target = f.node, name = "field150") {
  const prior = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, { configurable: true, enumerable: true,
    get() { return prior.get.call(this); }, set(value) { prior.set.call(this, value); } });
}
function snapshot(f) {
  return { bytes: f.allocations.map(raw => Buffer.from(raw).toString("hex")), state: [...f.state.words] };
}
function outcome(f, run) {
  try { run(f); return { error: null, ...snapshot(f) }; }
  catch (error) { return { error: error.message, ...snapshot(f) }; }
}
function compare(seed, options, run, mutate = () => {}) {
  const fast = fixture(seed, options), slow = fixture(seed, options);
  mutate(fast); mutate(slow); checked(slow);
  // Count lifetime-checked byte reads to show which path ran.
  const counts = [fast, slow].map(f => { let n = 0; const bytes = f.memory.bytes; f.memory.bytes = (...a) => { n++; return bytes.apply(f.memory, a); }; return () => n; });
  const a = outcome(fast, run), b = outcome(slow, run);
  assert.deepEqual(a, b, `seed ${seed}`);
  return { error: a.error, fastReads: counts[0](), checkedReads: counts[1]() };
}
const world = f => ({ getRawFrameNode: () => f.node });
const sizing = f => createNativeInitialFrameSizing({}, world(f)).apply("node", f.state, f.frame, f.count);
const bounds = f => createNativeFrameBounds({}, world(f)).apply("node", f.state, f.frame, f.count);
const pose = f => createNativeFramePose({}, world(f)).apply("node", f.state, f.frame, f.frames[0], f.count);
// Blend frames 1 and 2 at the given weight; alignment supplies the angle.
function blend(weight, angle) {
  return f => {
    const acquire = { 1: f.frames[1], 2: f.frames[2] };
    const host = { getRawFrameNode: () => f.node, acquireRawFrame: (_a, _k, index) => acquire[index], releaseRawFrame() {},
      getRawFrameAlignment: () => angle };
    const state = { field0: 1, field8c: 2, field90: weight, field94: 7, field98: -3, field9c: 11 };
    createNativeRawFrameComposition({}, host).generateBlendFrame("node", f.frames[0], state);
  };
}
function diff(flag) {
  return f => {
    const acquire = { 1: f.frames[1], 2: f.frames[2] };
    const host = { getRawFrameNode: () => f.node, acquireRawFrame: (_a, _k, index) => acquire[index], releaseRawFrame() {} };
    createNativeRawFrameComposition({}, host).generateDiffFrame("node", f.frames[0], 1, 2, flag);
  };
}

test("canonical storage is recognised and replaced accessors are not", () => {
  const f = fixture(1);
  assert.equal(nativeBallzAccessorsIntact(f.node, ["field150", "field184"]), true);
  assert.equal(nativeBallzAccessorsIntact(f.frame, ["field544", "field144"]), true);
  assert.equal(nativeBallzAccessorsIntact(f.cartesian, ["points"]), true);
  assert.ok(nativeCartesianRecordData(f.cartesian.points) instanceof DataView);
  assert.equal(nativeCartesianRecordData([]), null);
  assert.equal(nativeRawFrameStorageData(f.frames[0]).ballCount, f.node.field150);
  assert.equal(nativeBallzAccessorsIntact({}, ["field150"]), false);
  assert.equal(nativeBallzAccessorsIntact(f.node, ["field150", "notDecorated"]), false);
  checked(f);
  assert.equal(nativeBallzAccessorsIntact(f.node, ["field150"]), false);
});

test("raw sizing, bounds, pose and composition match the checked code on seeded fixtures", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const options = { activity: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1].map((v, i) => (seed + i) % 3 ? v : 0) };
    for (const run of [sizing, bounds, pose, diff(seed & 1), diff(!(seed & 1)), blend(seed * 7 % 140 - 20, seed % 3 ? seed * 13 % 256 : 0)]) {
      const result = compare(seed, { ...options, gate: seed % 4 === 0 }, run);
      assert.equal(result.error, null, `seed ${seed}`);
      assert.ok(result.fastReads < result.checkedReads, `raw path taken for seed ${seed}`);
    }
  }
});

test("checked failures and partial writes are identical", () => {
  // An inactive added ball before any active one: initialScratchZ is required.
  const inactive = compare(5, { base: 0, added: 4, activity: [0, 1, 1, 1] }, sizing);
  assert.match(inactive.error, /initialScratchZ/);
  // A captured count beyond the record capacity fails mid-loop.
  for (const run of [sizing, bounds, pose]) {
    assert.match(compare(7, { base: 6, added: 0, capacity: 6, count: 8, areas: Array(64).fill(8) }, run).error ?? "", /points|activity|radii|body areas/);
  }
  // Out-of-range head angles fail inside the head loop after earlier writes.
  assert.match(compare(9, { areas: Array(64).fill(8), state: { field5c: 300 } }, pose).error, /head roll/);
  // Out-of-range rotation angles fail inside the sizing loop.
  assert.match(compare(11, { state: { field40: 400 } }, sizing).error, /Actor rotation/);
  // An area outside the head-flag table.
  assert.match(compare(13, { areas: [3, 25, ...Array(62).fill(8)] }, pose).error, /head flags/);
  // A parent outside the record capacity.
  assert.match(compare(15, { added: 3, activity: [1, 1, 1], parent: 400 }, pose).error, /points/);
  // A freed receiver fails at the first checked access on both paths.
  for (const run of [sizing, bounds, pose, diff(false), blend(30, 5)]) {
    const result = compare(17, {}, run, f => f.memory.hostServices.freeNativePetConstruction(f.node));
    assert.match(result.error, /freed/);
  }
});

test("aliased scratch and raw frames take the checked composition code", () => {
  for (const run of [diff(false), diff(true), blend(40, 9)]) {
    const result = compare(21, {}, run, f => {
      const alias = createNativeRawFrameStorage(f.scratch, f.node.field150);
      f.frames[1] = alias;
    });
    assert.equal(result.error, null);
  }
});
