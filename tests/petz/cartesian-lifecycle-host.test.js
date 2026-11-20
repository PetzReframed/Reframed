import { createCartesianLifecycleHost } from "/petz/cartesian-lifecycle-host.js";
import { createNativeCartesianPoseState } from "/petz/native-cartesian-pose-cache.js";

const fixture = () => {
  const host = createCartesianLifecycleHost({
    resources: { source: { displacement: 0 } },
    retained: Object.fromEntries([1, 2, 3, 4, 5].map(pointer =>
      [pointer, { capacity: 0, records: [], resource: null }])),
  });
  const state = createNativeCartesianPoseState(new Uint32Array(77));
  const node = { field150: 2, field10cc: Array(4).fill(null), field7b30: 0, field7b34: null };
  return { host, state, node };
};

export default async function (test, equal, assert) {
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const rejects = (work, text) => {
    let message = "";
    try { work(); } catch (error) { message = error.message; }
    assert(message.includes(text), message || `Expected ${text}`);
  };
  await test("Cartesian lifecycle host: registers zero-byte BallState and frame retained allocations", () => {
    const { host, state, node } = fixture();
    equal(host.constructBallState(state, 1), state);
    equal(state.fielde4, 1);
    equal(host.getRetainedState(1).field0.length, 0);
    equal(host.snapshot().allocations.liveVectors, 1);
    host.setupFrameCache(node, [2, 3, 4, 5], 0, 0);
    same(host.snapshot().allocations, {
      liveVectors: 5, liveGeometry: 4, freedVectors: 0, freedGeometry: 0,
    });
    equal(host.snapshot().events.filter(event => event.name === "allocateRetained" && event.bytes === 0).length, 5);
    equal(new Set([1, 2, 3, 4, 5].map(pointer => host.getRetainedState(pointer).field0)).size, 5);
    same(host.snapshot().resources, { source: { references: 0 } });
  });
  await test("Cartesian lifecycle host: rejects ownership replacement before allocating", () => {
    const { host, state, node } = fixture();
    host.constructBallState(state, 1);
    const before = host.snapshot();
    rejects(() => host.constructBallState(state, 2), "unconstructed BallState");
    rejects(() => host.constructFrame(1, 2, 0), "unused retained token");
    rejects(() => host.setupFrameCache(node, [1, 2, 3, 4], 0, 0), "unused retained token");
    same(host.snapshot(), before);
    host.setupFrameCache(node, [2, 3, 4, 5], 0, 0);
    const allocated = host.snapshot();
    rejects(() => host.setupFrameCache(node, [2, 3, 4, 5], 0, 0), "unallocated frame-cache");
    same(host.snapshot(), allocated);
  });
  await test("Cartesian lifecycle host: rejects nonempty external cache pointers without replacing them", () => {
    for (const mutate of [
      node => { node.field10cc[0] = {}; },
      node => { node.field7b30 = {}; },
      node => { node.field7b34 = {}; },
    ]) {
      const { host, node } = fixture();
      mutate(node);
      const before = host.snapshot(), slots = [...node.field10cc], memory = node.field7b30, scratch = node.field7b34;
      rejects(() => host.setupFrameCache(node, [2, 3, 4, 5], 0, 0), "empty frame-cache");
      same(host.snapshot(), before);
      assert(node.field10cc.every((frame, index) => frame === slots[index]));
      equal(node.field7b30, memory);
      equal(node.field7b34, scratch);
    }
  });
  await test("Cartesian lifecycle host: BallState destruction frees its zero-byte vector and owner once", () => {
    const { host, state } = fixture();
    host.constructBallState(state, 1);
    state.field0 = 73;
    host.destroyBallState(state);
    equal(state.fielde4, 0);
    equal(state.field0, 73);
    same(host.snapshot().allocations, {
      liveVectors: 0, liveGeometry: 0, freedVectors: 1, freedGeometry: 0,
    });
    equal(host.snapshot().teardown.freedRetainedObjects, 1);
    rejects(() => host.getRetainedState(1), "registered retained token");
    const after = host.snapshot();
    host.destroyBallState(state);
    same(host.snapshot(), after);
    rejects(() => host.destroyBallState(createNativeCartesianPoseState(new Uint32Array(77))),
      "constructed BallState identity");
  });
  await test("Cartesian lifecycle host: validates live vector identity before native state teardown", () => {
    const { host, state } = fixture();
    host.constructBallState(state, 1);
    const list = host.getRetainedState(1), allocation = list.field0;
    list.field0 = [];
    rejects(() => host.destroyBallState(state), "registered retained allocation");
    equal(host.snapshot().allocations.freedVectors, 0);
    equal(state.fielde4, 1);
    list.field0 = allocation;
    state.fielde4 = 2;
    rejects(() => host.destroyBallState(state), "BallState retained token");
    equal(host.snapshot().allocations.freedVectors, 0);
    state.fielde4 = 1;
    host.destroyBallState(state);
    equal(host.snapshot().allocations.freedVectors, 1);
  });
  await test("Cartesian lifecycle host: frees four native frames, five owners, scratch and memory exactly once", () => {
    const { host, state, node } = fixture();
    host.constructBallState(state, 1);
    host.setupFrameCache(node, [2, 3, 4, 5], 0x7f, 0x5a);
    const frames = [...node.field10cc], memory = node.field7b30, scratch = node.field7b34;
    const start = host.snapshot().events.length;
    host.destroyFrameCache(node);
    host.destroyBallState(state);
    const snapshot = host.snapshot();
    same(snapshot.allocations, { liveVectors: 0, liveGeometry: 0, freedVectors: 5, freedGeometry: 4 });
    same(snapshot.teardown, {
      liveRetainedObjects: 0, liveFrames: 0, liveMemory: 0, liveScratch: 0, liveHandles: 0,
      freedRetainedObjects: 5, freedFrames: 4, freedMemories: 1, freedScratch: 1,
    });
    same(snapshot.nativeFrameCache.allocations, {
      frameCount: 0, frameBytes: 0, retainedCount: 0, retainedBytes: 0,
      memoryCount: 0, memoryBytes: 0, scratchCount: 0, scratchBytes: 0,
    });
    same(snapshot.nativeFrameCache.frames, []);
    same(snapshot.nativeFrameCache.memory, []);
    same(snapshot.nativeFrameCache.scratch, []);
    same(snapshot.retained, {});
    same(snapshot.resources, { source: { references: 0 } });
    same(node.field10cc, [null, null, null, null]);
    equal(node.field7b30, null);
    equal(node.field7b34, null);
    for (const frame of frames) {
      equal(frame.field544, null);
      equal(frame.fieldf4, 0);
      equal(frame.field548, 447);
      equal(frame.field54c, 447);
      assert(frame.bytes.slice(0, 16).every(byte => byte === 0x7f));
    }
    equal(memory.field18, null);
    equal(memory.field4, null);
    equal(memory.fieldc, 0);
    assert(scratch.bytes.every(byte => byte === 0x5a), "Native frees do not zero scratch backing bytes");
    same(snapshot.events.slice(start).map(event => event.name), [
      ...Array.from({ length: 4 }, () =>
        ["freeGeometry", "freeRetained", "freeRetainedObject", "freeCacheFrame"]).flat(),
      "unlockRawScratchHost", "freeRawScratchHost", "freeRawMemoryHost",
      "freeRetained", "freeRetainedObject",
    ]);
    host.destroyFrameCache(node);
    host.destroyBallState(state);
    same(host.snapshot(), snapshot);
  });
  await test("Cartesian lifecycle host: cache ownership mismatches fail before freeing any allocation", () => {
    for (const mutate of [
      node => { node.field10cc = [...node.field10cc]; },
      node => { node.field10cc[1] = node.field10cc[0]; },
      node => { node.field10cc[0].fieldf4 = 1; },
      node => { node.field10cc[0].field544 = node.field10cc[1].field544; },
      node => { node.field7b34 = {}; },
      node => { node.field7b30.field18 = {}; },
      node => { node.field7b30.field1c = {}; },
    ]) {
      const { host, state, node } = fixture();
      host.constructBallState(state, 1);
      host.setupFrameCache(node, [2, 3, 4, 5], 0, 0);
      const before = host.snapshot().allocations;
      mutate(node);
      rejects(() => host.destroyFrameCache(node), "Cartesian lifecycle requires");
      same(host.snapshot().allocations, before);
      equal(host.snapshot().events.filter(event => event.name.startsWith("free")).length, 0);
    }
    const { host } = fixture();
    rejects(() => host.destroyFrameCache({}), "allocated frame-cache receiver");
  });
  await test("Cartesian lifecycle host: resource links unlink but external retained source remains owned", () => {
    const host = createCartesianLifecycleHost({
      resources: { source: { displacement: 4 } },
      retained: {
        ...Object.fromEntries([1, 2, 3, 4, 5].map(pointer =>
          [pointer, { capacity: 0, records: [], resource: null }])),
        6: { capacity: 1, records: ["source"], resource: "source" },
      },
    });
    const state = createNativeCartesianPoseState(new Uint32Array(77));
    const node = { field150: 2, field10cc: Array(4).fill(null) };
    host.constructBallState(state, 1);
    host.setupFrameCache(node, [2, 3, 4, 5], 0, 0);
    const source = host.getRetainedState(6), sourceVector = source.field0;
    for (const pointer of [1, 2, 3, 4, 5]) {
      host.copyRetainedState(pointer, 6);
      host.linkRetainedState(pointer, source.field18);
    }
    equal(host.snapshot().resources.source.references, 12);
    host.destroyFrameCache(node);
    host.destroyBallState(state);
    equal(host.getRetainedState(6) === source, true);
    equal(source.field0 === sourceVector, true);
    equal(host.snapshot().allocations.liveVectors, 1);
    equal(host.snapshot().allocations.freedVectors, 10);
    same(host.snapshot().resources, { source: { references: 2 } });
    same(host.snapshot().retained, {
      6: { size: 1, capacity: 1, records: ["source"], resource: "source" },
    });
  });
  await test("Cartesian lifecycle host: partial native failure preserves observable frees without fake completion", () => {
    const { host, state, node } = fixture();
    host.constructBallState(state, 1);
    host.setupFrameCache(node, [2, 3, 4, 5], 0, 0);
    const first = node.field10cc[0];
    Object.defineProperty(node.field10cc, 0, {
      get: () => first,
      set: () => { throw new Error("slot store stopped"); },
    });
    rejects(() => host.destroyFrameCache(node), "slot store stopped");
    const partial = host.snapshot();
    same(partial.allocations, { liveVectors: 4, liveGeometry: 3, freedVectors: 1, freedGeometry: 1 });
    same(partial.teardown, {
      liveRetainedObjects: 4, liveFrames: 3, liveMemory: 1, liveScratch: 1, liveHandles: 1,
      freedRetainedObjects: 1, freedFrames: 1, freedMemories: 0, freedScratch: 0,
    });
    equal(partial.nativeFrameCache.frames.length, 3);
    equal(node.field7b30.fieldc, 1);
    equal(node.field7b30.field18.scratch, node.field7b34);
    rejects(() => host.destroyFrameCache(node), "cache frame retained token");
    same(host.snapshot(), partial);
  });
}
