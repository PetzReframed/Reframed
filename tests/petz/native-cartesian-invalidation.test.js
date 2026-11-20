import { createNativeCartesianInvalidation } from "/petz/native-cartesian-invalidation.js";
import {
  createNativeCartesianPoseCache,
  createNativeCartesianPoseFrame,
  createNativeCartesianPoseState,
} from "/petz/native-cartesian-pose-cache.js";
import { createNativeFatnessOffsets } from "/petz/native-fatness-offsets.js";

function fixture() {
  const actor = {}, calls = [];
  const frames = Array.from({ length: 4 }, (_, index) => {
    const frame = createNativeCartesianPoseFrame(new Uint8Array(0x144));
    frame.bytes.fill(index + 1);
    frame.fieldf4 = 100 + index;
    frame.field130 = index + 1;
    frame.field10 = 27;
    frame.field144 = new Int16Array([5, 6]);
    frame.field544 = { points: [[7, 8, 9]], rotations: [[10, 11, 12]] };
    return frame;
  });
  const node = { field10cc: frames, field7b28: 2, field7b2c: 3, field150: 1, field10c0: 0 };
  const world = {
    getRawFrameNode(a, key) {
      if (this !== world || a !== actor || key !== "node") throw new Error("wrong lookup");
      calls.push("node");
      return node;
    },
  };
  return { actor, calls, frames, node, world, api: createNativeCartesianInvalidation(actor, world) };
}

export default async function runNativeCartesianInvalidationTests(test, equal, assert) {
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const throws = (work, message) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (message) assert(error.message.includes(message));
  };
  const invalidate = f => f.api.invalidate("node");
  const observed = (index, events, onValid) => ({
    set field130(value) { events.push([index, "valid", value]); onValid?.(); },
    get field130() { throw new Error("must not read valid"); },
    set field10(value) { events.push([index, "frame", value]); },
    get field10() { throw new Error("must not read frame number"); },
  });

  await test("Cartesian invalidation: clears only frame number and valid DWORDs in all four frames", () => {
    const f = fixture();
    const expected = f.frames.map(frame => {
      const bytes = frame.bytes.slice();
      bytes.fill(0xff, 0x10, 0x14);
      bytes.fill(0, 0x130, 0x134);
      return Array.from(bytes);
    });
    equal(invalidate(f), undefined);
    same(f.frames.map(frame => Array.from(frame.bytes)), expected);
    same(f.calls, ["node"]);
    equal(f.node.field7b28, 2);
    equal(f.node.field7b2c, 3);
    f.frames.forEach((frame, index) => {
      equal(frame.state.field0, -1);
      equal(frame.state.field120, 0);
      equal(frame.fieldf4, 100 + index);
      same(Array.from(frame.field144), [5, 6]);
      same(frame.field544, { points: [[7, 8, 9]], rotations: [[10, 11, 12]] });
    });
  });

  await test("Cartesian invalidation: valid before frame number, slot order, no old-value reads", () => {
    const f = fixture(), events = [];
    f.node.field10cc = [0, 1, 2, 3].map(index => observed(index, events));
    invalidate(f);
    same(events, [0, 1, 2, 3].flatMap(index => [[index, "valid", 0], [index, "frame", -1]]));
  });

  await test("Cartesian invalidation: future slots are loaded live, not snapshotted", () => {
    const f = fixture(), events = [], later = observed(9, events);
    f.frames[0] = observed(0, events, () => { f.frames[1] = later; });
    f.frames[1] = observed(1, events);
    invalidate(f);
    same(events, [[0, "valid", 0], [0, "frame", -1], [9, "valid", 0], [9, "frame", -1]]);
  });

  await test("Cartesian invalidation: captures embedded table, not a replaceable receiver property", () => {
    const f = fixture(), events = [], original = f.frames;
    const replacement = [0, 1, 2, 3].map(index => observed(index + 10, events));
    original[0] = observed(0, events, () => { f.node.field10cc = replacement; });
    invalidate(f);
    same(events, [[0, "valid", 0], [0, "frame", -1]]);
    equal(original[3].field130, 0);
    equal(original[3].field10, -1);
  });

  await test("Cartesian invalidation: captures each frame pointer across its two stores", () => {
    const f = fixture(), events = [], replacement = observed(10, events);
    f.frames[0] = observed(0, events, () => { f.frames[0] = replacement; });
    invalidate(f);
    same(events, [[0, "valid", 0], [0, "frame", -1]]);
    assert(f.frames[0] === replacement);
  });

  await test("Cartesian invalidation: aliases are visited repeatedly and extra slots ignored", () => {
    const f = fixture(), events = [], shared = observed(0, events);
    f.node.field10cc = [shared, shared, shared, shared, observed(4, events)];
    invalidate(f);
    same(events, Array.from({ length: 4 }, () => [[0, "valid", 0], [0, "frame", -1]]).flat());
  });

  await test("Cartesian invalidation: missing later slot preserves earlier stores", () => {
    const f = fixture();
    f.frames[2] = null;
    throws(() => invalidate(f), "field10cc[2]");
    same(f.frames.slice(0, 2).map(frame => [frame.field130, frame.field10]), [[0, -1], [0, -1]]);
    equal(f.frames[3].field130, 4);
    equal(f.frames[3].field10, 27);
    equal(f.node.field7b2c, 3);
  });

  await test("Cartesian invalidation: second-store failure leaves valid cleared without later writes", () => {
    const f = fixture();
    const frame = { field130: 1, set field10(value) { throw new Error("frame store"); } };
    f.frames[0] = frame;
    throws(() => invalidate(f), "frame store");
    equal(frame.field130, 0);
    equal(f.frames[1].field130, 2);
  });

  await test("Cartesian invalidation: first-store failure does not write frame number", () => {
    const f = fixture();
    const frame = { field10: 27, set field130(value) { throw new Error("valid store"); } };
    f.frames[0] = frame;
    throws(() => invalidate(f), "valid store");
    equal(frame.field10, 27);
    equal(f.frames[1].field130, 2);
  });

  await test("Cartesian invalidation: lookup is lazy, synchronous and validated when reached", () => {
    const f = fixture();
    same(f.calls, []);
    invalidate(f);
    invalidate(f);
    same(f.calls, ["node", "node"]);
    throws(() => createNativeCartesianInvalidation(f.actor, {}).invalidate("node"), "getRawFrameNode");
    f.world.getRawFrameNode = () => Promise.resolve(f.node);
    throws(() => invalidate(f), "synchronous");
    f.world.getRawFrameNode = () => null;
    throws(() => invalidate(f), "live receiver");
    f.world.getRawFrameNode = () => ({});
    throws(() => invalidate(f), "field10cc[0]");
  });

  await test("Cartesian invalidation: no current/cursor, counts or geometry access", () => {
    const f = fixture();
    for (const name of ["field7b28", "field7b2c", "field150", "field10c0", "field184", "field9218"]) {
      Object.defineProperty(f.node, name, {
        get() { throw new Error(`read ${name}`); },
        set() { throw new Error(`write ${name}`); },
      });
    }
    invalidate(f);
    equal(f.frames[3].field130, 0);
  });

  await test("Cartesian invalidation: repeats stores even when already invalid", () => {
    const f = fixture(), events = [];
    f.node.field10cc = [0, 1, 2, 3].map(index => observed(index, events));
    invalidate(f);
    invalidate(f);
    equal(events.length, 16);
    same(events.slice(0, 8), events.slice(8));
  });

  function cached() {
    const f = fixture(), state = createNativeCartesianPoseState(new Uint32Array(77));
    state.field0 = 27;
    state.fielde4 = 999;
    f.frames.forEach(frame => {
      frame.state.words.set(state.words);
      frame.fieldf4 = 100;
      frame.field130 = 1;
    });
    Object.assign(f.world, {
      copyCartesianPoseRetainedState(a, dst, src) { f.calls.push(["copy", dst, src]); },
      getCartesianPoseRetainedState() { return { field18: 500 }; },
      linkCartesianPoseRetainedState(a, dst, link) { f.calls.push(["link", dst, link]); },
      computeCartesianPoseGeometry(a, key, input, frame) {
        f.calls.push(["geometry", frame.field130, frame.field10]);
      },
      computeCartesianPoseBounds() { f.calls.push("bounds"); },
      releaseCartesianPoseRawFrame(a, key, number) { f.calls.push(["release", number]); },
    });
    return { ...f, state, cache: createNativeCartesianPoseCache(f.actor, f.world) };
  }

  await test("Cartesian invalidation: a same-key warm hit becomes a miss without resetting cursor", () => {
    const f = cached();
    assert(f.cache.get("node", f.state) === f.frames[0]);
    equal(f.node.field7b2c, 3);
    invalidate(f);
    equal(f.state.field0, 27);
    equal(f.state.field120, 0);
    equal(f.node.field7b28, 0);
    equal(f.node.field7b2c, 3);
    assert(f.cache.get("node", f.state) === f.frames[0]);
    same(f.frames.map(frame => frame.field130), [1, 0, 0, 0]);
    equal(f.node.field7b2c, 0);
    same(f.calls, ["node", "node", "node", ["copy", 100, 999], ["link", 100, 500],
      ["geometry", 1, 27], "bounds", ["release", 27]]);
    assert(f.cache.get("node", f.state) === f.frames[0]);
    equal(f.node.field7b2c, 0);
  });

  await test("Cartesian invalidation: ordinary key misses do not clear other valid slots", () => {
    const f = cached();
    f.state.field4 = 123;
    assert(f.cache.get("node", f.state) === f.frames[0]);
    same(f.frames.map(frame => frame.field130), [1, 1, 1, 1]);
    same(f.frames.map(frame => frame.field14), [123, 0, 0, 0]);
  });

  await test("Cartesian invalidation: SetFatness has no invented automatic cache clearing", () => {
    const f = cached();
    Object.assign(f.node, {
      field9214: 50,
      field9218: [10],
      field184: { field1d270: [10], field11904: [20], field12104: [30] },
      fieldc: { field184: { fieldc: 0, field8: 1 } },
    });
    createNativeFatnessOffsets(f.actor, f.world).setFatness("node", 75);
    same(f.node.field9218, [25]);
    same(f.frames.map(frame => frame.field130), [1, 1, 1, 1]);
    assert(f.cache.get("node", f.state) === f.frames[0]);
    same(f.calls, ["node", "node"]);
    invalidate(f);
    same(f.frames.map(frame => frame.field130), [0, 0, 0, 0]);
  });
}
