import { createNativeCartesianPoseCache, createNativeCartesianPoseFrame,
  createNativeExecutionCartesianPoseState } from "/petz/native-cartesian-pose-cache.js";
import { createCartesianLifecycleHost } from "/petz/cartesian-lifecycle-host.js";
import { createNativeFrameReference } from "/petz/native-frame-reference.js";
import { createTugLiveCartesianSample, createTugCartesianLifecycleSample, probeTugExecution } from "/petz/tug-execution-probe.js";

function fixture({ destinationCapacity = 2, destinationRecords = [], sourceRecords = ["toy"] } = {}) {
  const execution = {}, actor = { execution }, calls = [];
  const host = createCartesianLifecycleHost({ resources: { toy: { displacement: 8 } },
    retained: Object.fromEntries([1, 2, 3, 4, 5, 6].map(token => [token,
      { capacity: token === 1 ? destinationCapacity : token === 6 ? sourceRecords.length : 0,
        records: token === 1 ? destinationRecords : token === 6 ? sourceRecords : [],
        resource: token === 6 ? "toy" : null }])) });
  for (const [base, token] of [[0x3084, 1], [0x31b8, 6]]) {
    for (let index = 0; index < 77; index++) execution[`field${(base + 4 * index).toString(16)}`] = 0;
    execution[`field${(base + 0xe4).toString(16)}`] = null;
    host.bindExecutionBallState(execution, base, token);
  }
  execution.field3084 = 8; execution.field31b8 = 9;
  const current = createNativeExecutionCartesianPoseState(execution, 0x3084, host);
  const next = createNativeExecutionCartesianPoseState(execution, 0x31b8, host);
  const frames = [2, 3, 4, 5].map(token => {
    const frame = createNativeCartesianPoseFrame(new Uint8Array(0x144));
    frame.fieldf4 = token;
    return frame;
  });
  const node = { field150: 1, field10c0: 0, field10cc: frames, field7b28: 0, field7b2c: -1 };
  const world = {
    getRawFrameNode: () => node,
    copyCartesianPoseRetainedState: (_actor, dst, src) => host.copyRetainedState(dst, src),
    getCartesianPoseRetainedState: (_actor, src) => host.getRetainedState(src),
    linkCartesianPoseRetainedState: (_actor, dst, value) => host.linkRetainedState(dst, value),
    computeCartesianPoseGeometry(_actor, _key, state, frame) {
      calls.push(["geometry", state.field0, state.field50, state.bytes[0xdd], frame.field130]);
    },
    computeCartesianPoseBounds(_actor, _key, state, frame) {
      [state.field104, state.field108, state.field10c, state.field110] = [-12, -13, 14, 15];
      [state.field114, state.field118, state.field11c] = [-16, 17, 33];
      [frame.field114, frame.field118, frame.field11c, frame.field120] = [-12, -13, 14, 15];
      [frame.field124, frame.field128, frame.field12c] = [-16, 17, 33];
      frame.bounds.set([-12, -13, -16, 14, 15, 17]);
    },
    releaseCartesianPoseRawFrame: (_actor, _key, frame) => calls.push(["release", frame]),
  };
  return { execution, actor, calls, host, current, next, frames, node, world,
    cache: createNativeCartesianPoseCache(actor, world),
    reference: createNativeFrameReference(actor, host.executionReferenceWorld) };
}

export default async function runNativeExecutionCartesianStateTests(test, equal, assert) {
  // These probe operations do not interpret command words.
  const commands = Array.from({ length: 100 }, () => ({ argument_count: 0 }));
  const same = (left, right) => equal(JSON.stringify(left), JSON.stringify(right));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Expected rejection");
    if (text) assert(error.message.includes(text), error.message);
  };
  await test("execution Cartesian: current and next are live arrays, not counterfeit TypedArrays", () => {
    const f = fixture();
    assert(Array.isArray(f.current.words));
    assert(!(f.current.words instanceof Uint32Array));
    assert(!ArrayBuffer.isView(f.current.bytes));
    f.execution.field3084 = -2;
    equal(f.current.field0, -2);
    equal(f.current.words[0], 0xfffffffe);
    f.next.words[0] = 0xffffffff;
    equal(f.execution.field31b8, -1);
    equal(f.current.field0, -2);
    f.current.field130 = -123;
    equal(f.execution.field31b4, -123);
    equal(f.current.words.length, 77);
    equal(f.current.bytes.length, 0x134);
    throws(() => { f.current.words[77] = 0; });
    throws(() => { f.current.bytes[0x134] = 0; });
    throws(() => { f.current.words.length = 78; });
    throws(() => { f.current.words = new Uint32Array(77); });
  });
  await test("execution Cartesian: all packed lanes preserve neighboring raw bytes", () => {
    const f = fixture();
    f.execution.field3294 = 0x76543210;
    same(f.next.bytes.slice(0xdc, 0xe0), [0x10, 0x32, 0x54, 0x76]);
    f.next.bytes[0xdd] = 0xfe;
    equal(f.execution.field3294, 0x7654fe10);
    f.next.bytes[0xdf] = 0x80;
    equal(f.execution.field3294, 0x8054fe10 | 0);
    f.execution.field3208 = 0x44332211;
    equal(f.next.bytes[0x50], 0x11);
    f.next.bytes[0x50] = 0;
    equal(f.execution.field3208, 0x44332200);
    throws(() => { f.next.bytes[0x50] = 256; }, "packed byte");
  });
  await test("execution Cartesian: actual retained objects round-trip only through registered owner mapping", () => {
    const f = fixture(), list = f.execution.field329c;
    assert(list === f.host.getRetainedState(6));
    equal(f.next.words[57], 6);
    equal(f.next.fielde4, 6);
    f.next.fielde4 = 6;
    assert(f.execution.field329c === list);
    throws(() => { f.next.fielde4 = 1; }, "owner");
    throws(() => { f.next.fielde4 = 999; }, "registered retained token");
    throws(() => { f.next.words[57] = list; }, "numeric DWORD");
    f.execution.field329c = {};
    throws(() => f.next.fielde4, "registered execution retained identity");
    throws(() => f.host.bindExecutionBallState(f.execution, 0x31b8, 6), "matching registered");
    const foreign = { field329c: null };
    throws(() => f.host.bindExecutionBallState(foreign, 0x31b8, 6), "unowned");
    throws(() => createNativeExecutionCartesianPoseState({}, 0x31b8, f.host).fielde4, "registered execution");
  });
  await test("execution Cartesian: cold bounds/depth and warm rectangle publish directly to raw state", () => {
    const f = fixture(), output = f.cache.get("base", f.next);
    assert(output === f.frames[0]);
    same([f.execution.field32bc, f.execution.field32c0, f.execution.field32c4, f.execution.field32c8,
      f.execution.field32cc, f.execution.field32d0, f.execution.field32d4], [-12, -13, 14, 15, -16, 17, 33]);
    assert(f.execution.field329c === f.host.getRetainedState(6));
    f.execution.field32bc = 1234; f.execution.field32cc = -999;
    f.calls.length = 0;
    assert(f.cache.get("base", f.next) === output);
    equal(f.execution.field32bc, -12);
    equal(f.execution.field32cc, -999);
    same(f.calls, []);
    assert(f.cache.get("base", f.current) === f.frames[1]);
    equal(f.execution.field3188, -12);
  });
  await test("execution Cartesian: native invalidate and advance change the same live cache keys", () => {
    const f = fixture(), initial = f.cache.get("base", f.next), retained = f.execution.field3168;
    f.reference.invalidateBallState();
    equal(f.next.field7c, 1);
    const invalidated = f.cache.get("base", f.next);
    assert(invalidated !== initial);
    f.reference.advanceToNextBallState(true);
    equal(f.current.field7c, 1);
    equal(f.current.field0, 9);
    equal(f.next.field4, 1);
    assert(f.execution.field3168 === retained);
    equal(retained.field4, 1);
    assert(retained.field0[0].fieldc === f.execution.field329c.field0[0].fieldc);
    assert(retained.fieldc.fieldc === f.execution.field329c.fieldc.fieldc);
    assert(f.cache.get("base", f.current) === invalidated);
    assert(f.cache.get("base", f.next) !== invalidated);
    equal(f.execution.flag2d48, 1);
    equal(f.execution.flag2d49, 1);
    f.host.snapshot();
  });
  await test("execution Cartesian: native init clears live words while preserving both owned lists", () => {
    const f = fixture(), current = f.execution.field3168, next = f.execution.field329c;
    f.reference.initBallStates();
    equal(f.current.field0, 0); equal(f.next.field0, 0);
    equal(f.current.fielda0, -2); equal(f.next.fielda0, -2);
    equal(f.current.fielde4, 1); equal(f.next.fielde4, 6);
    assert(f.execution.field3168 === current); assert(f.execution.field329c === next);
    equal(next.field4, 0); equal(next.fieldc.fieldc, null);
    f.host.snapshot();
  });
  await test("execution Cartesian: callback mutations are visible without refresh or writeback", () => {
    const f = fixture(), original = f.world.copyCartesianPoseRetainedState;
    f.world.copyCartesianPoseRetainedState = (...args) => {
      original(...args);
      f.execution.field31b8 = 31;
      f.execution.field3208 = 0x1234;
      f.next.bytes[0xdd] = 0xab;
    };
    f.world.computeCartesianPoseBounds = (_actor, _key, state) => {
      equal(state.field0, 31);
      state.field104 = -77;
      equal(f.execution.field32bc, -77);
      f.execution.field32cc = -321;
      equal(state.field114, -321);
      f.execution.field31b8 = 32;
    };
    f.cache.get("base", f.next);
    same(f.calls, [["geometry", 31, 0x1234, 0xab, 1], ["release", 32]]);
    equal(f.frames[0].state.field0, 9);
  });
  await test("execution Cartesian: missing raw word fails at its forward-copy position", () => {
    const f = fixture();
    delete f.execution.field3268; // BallState+b0, before retained.
    f.frames[0].state.words.fill(0x55555555);
    f.frames[0].field130 = 0;
    throws(() => f.cache.get("base", f.next), "field3268");
    equal(f.node.field7b2c, 0);
    equal(f.frames[0].state.field0, 9);
    equal(f.frames[0].state.words[0xb0 / 4], 0x55555555);
    same(f.calls, []);
  });
  await test("execution Cartesian: live aliased getter observes earlier forward-copy stores", () => {
    const f = fixture();
    f.next.field4 = 123;
    Object.defineProperty(f.execution, "field31c0", { get: () => f.frames[0].state.field4 });
    f.cache.get("base", f.next);
    equal(f.frames[0].state.field8, 123);
  });
  await test("execution Cartesian: bounds failure preserves validity and completed raw stores, no release", () => {
    const f = fixture();
    f.world.computeCartesianPoseBounds = (_actor, _key, state) => {
      state.field104 = -44;
      throw new Error("bounds stop");
    };
    throws(() => f.cache.get("base", f.next), "bounds stop");
    equal(f.frames[0].field130, 1);
    equal(f.execution.field32bc, -44);
    same(f.calls, [["geometry", 9, 0, 0, 1]]);
  });
  await test("execution Cartesian: retained validation does not precede the completed 77-word copy", () => {
    const f = fixture();
    f.next.field130 = 345;
    f.execution.field329c.field8 = -1;
    throws(() => f.cache.get("base", f.next), "owned retained allocation extent");
    equal(f.frames[0].state.field130, 345);
    equal(f.frames[0].fieldf4, 2);
    equal(f.frames[0].field130, 0);
  });
  await test("execution Cartesian: verified raw growth preserves owners and links and hits the live next cache", () => {
    const f = fixture({ destinationCapacity: 1, destinationRecords: ["toy"],
      sourceRecords: ["toy", null, "toy"] });
    const retained = f.execution.field3168, source = f.execution.field329c;
    const previous = retained.field0, embedded = retained.fieldc, incoming = source.field0;
    const cached = f.cache.get("base", f.next), eventCount = f.host.snapshot().events.length;
    f.calls.length = 0;
    f.reference.advanceToNextBallState(false);
    equal(f.current.field0, 9);
    assert(f.execution.field3168 === retained && retained === f.host.getRetainedState(1));
    assert(f.execution.field329c === source && source.field0 === incoming);
    equal(f.current.fielde4, 1); equal(f.next.fielde4, 6);
    assert(retained.fieldc === embedded && retained.field0 !== previous);
    same([retained.field4, retained.field8, retained.field0.length], [3, 3, 3]);
    assert(retained.field0.every((record, index) => record !== incoming[index] &&
      record.fieldc === incoming[index].fieldc));
    assert(previous[0].fieldc === incoming[0].fieldc);
    assert(previous[0].field4 === previous[0] && previous[0].field8 === previous[0]);
    assert(embedded.fieldc === source.fieldc.fieldc);
    same(f.host.snapshot().events.slice(eventCount).map(event => [event.name, event.bytes ?? null]),
      [["allocateRetained", 48], ["freeRetained", null]]);
    equal(f.host.snapshot().resources.toy.references, 9);
    assert(f.cache.get("base", f.current) === cached);
    same(f.calls, []);
    equal(f.execution.flag2d48, 1); equal(f.execution.flag2d49, 1);
    // A later cache miss validates the newly allocated vector's registered owner.
    f.current.field4 = 77;
    assert(f.cache.get("base", f.current) !== cached);
    f.host.snapshot();
  });
  await test("execution Cartesian: raw growth doubles capacity and does not allocate again at equal count", () => {
    for (const [destinationCapacity, sourceCount, capacity] of [[0, 1, 1], [1, 2, 2], [2, 3, 4]]) {
      const f = fixture({ destinationCapacity, sourceRecords: Array(sourceCount).fill("toy") });
      f.reference.advanceToNextBallState(false);
      const retained = f.execution.field3168, allocation = retained.field0;
      same([retained.field4, retained.field8, allocation.length], [sourceCount, capacity, capacity]);
      const events = f.host.snapshot().events.length;
      f.reference.advanceToNextBallState(false);
      assert(retained.field0 === allocation);
      equal(f.host.snapshot().events.length, events);
      equal(f.execution.flag2d48, 0);
    }
  });
  await test("execution Cartesian: post-growth source failure preserves published count and assigned prefix", () => {
    const f = fixture({ destinationCapacity: 1, sourceRecords: ["toy", "toy"] });
    const retained = f.execution.field3168, old = retained.field0;
    const source = f.execution.field329c, embedded = retained.fieldc, value = source.field0[1].fieldc;
    Object.defineProperty(source.field0[1], "fieldc", {
      configurable: true, get() { throw new Error("source read stop"); },
    });
    throws(() => f.reference.advanceToNextBallState(true), "source read stop");
    Object.defineProperty(source.field0[1], "fieldc", { configurable: true, writable: true, value });
    assert(retained.field0 !== old && retained.fieldc === embedded);
    same([retained.field4, retained.field8], [2, 2]);
    assert(retained.field0[0].fieldc === source.field0[0].fieldc);
    equal(retained.field0[1].fieldc, null);
    equal(embedded.fieldc, null);
    equal(f.current.field0, 9); equal(f.next.field4, 0);
    equal(f.execution.flag2d48, 1); equal(f.execution.flag2d49, undefined);
    equal(f.host.snapshot().allocations.freedVectors, 1);
    f.host.copyRetainedState(2, 1);
    f.host.snapshot();
  });
  await test("execution Cartesian: native resize failure retains copied words, new owned vector and live old links", () => {
    const f = fixture({ destinationCapacity: 1, destinationRecords: ["toy"],
      sourceRecords: ["toy", "toy"] });
    const retained = f.execution.field3168, old = retained.field0, value = old[0].fieldc;
    const events = f.host.snapshot().events.length;
    Object.defineProperty(old[0], "fieldc", { configurable: true, get() { throw new Error("retained read stop"); } });
    throws(() => f.reference.advanceToNextBallState(true), "retained read stop");
    Object.defineProperty(old[0], "fieldc", { configurable: true, writable: true, value });
    equal(f.current.field0, 9);
    equal(f.execution.flag2d48, 1);
    equal(f.execution.flag2d49, undefined);
    equal(f.next.field4, 0);
    assert(f.execution.field3168 === retained && retained.field0 !== old);
    same([retained.field4, retained.field8, retained.field0[0].fieldc], [1, 2, null]);
    same(f.host.snapshot().events.slice(events), [{ name: "allocateRetained", bytes: 32 }]);
    // Native did not free old storage; the replacement still belongs to this list.
    f.host.copyRetainedState(2, 1);
    equal(f.host.getRetainedState(2).field4, 1);
    f.host.snapshot();
  });
  await test("execution Cartesian: host allocation budget fails after native capacity store without rollback", () => {
    const f = fixture({ destinationCapacity: 1 }), retained = f.execution.field3168;
    const old = retained.field0, events = f.host.snapshot().events.length;
    f.execution.field329c.field4 = 1025;
    throws(() => f.reference.advanceToNextBallState(true), "bounded retained allocation");
    same([retained.field4, retained.field8], [0, 1025]);
    assert(retained.field0 === old && f.execution.field3168 === retained);
    equal(f.current.field0, 9); equal(f.next.field4, 0);
    equal(f.execution.flag2d48, 1); equal(f.execution.flag2d49, undefined);
    equal(f.host.snapshot().events.length, events);
  });
  await test("execution Cartesian probe: live sample current/next native invalidate/advance and JSON report", () => {
    for (const kind of ["pickup", "swat"]) {
      const sample = createTugLiveCartesianSample(kind, commands), before = JSON.stringify(sample);
      const result = probeTugExecution(sample);
      same(result.frameSizing.cartesian.evaluations.map(value => value.hit), [false, false, true, false, true]);
      same(result.frameSizing.cartesian.evaluations.map(value => value.executionState),
        ["current", "next", "next", "next", "current"]);
      const poses = result.playback.evaluations.filter(value => value.operation.op === "cartesianFrame");
      equal(poses[1].actorFields.field32bc, poses[1].result.rect[0]);
      equal(poses[1].actorFields.field32cc, poses[1].result.depth[0]);
      equal(result.actorFields.field3100, 1);
      equal(result.actorFields.field3234, 1);
      same(result.actorFields.field3168, { retainedToken: 1 });
      same(result.actorFields.field329c, { retainedToken: 6 });
      assert(result.boundary.includes("playroom bootstrap"));
      JSON.stringify(result);
      equal(JSON.stringify(sample), before);
    }
  });
  await test("execution Cartesian probe: observation mode remains default and opt-in rejects missing words/mappings", () => {
    const observed = createTugCartesianLifecycleSample("pickup", commands);
    assert(!observed.useNativeExecutionCartesianPose);
    assert(!probeTugExecution(observed).boundary.includes("live execution"));
    let sample = createTugLiveCartesianSample("pickup", commands);
    sample.useNativeExecutionCartesianPose = "true";
    throws(() => probeTugExecution(sample), "must be a boolean");
    sample = createTugLiveCartesianSample("pickup", commands);
    sample.useNativeCartesianLifecycle = false;
    throws(() => probeTugExecution(sample), "useNativeCartesianLifecycle");
    sample = createTugLiveCartesianSample("pickup", commands);
    delete sample.sprites.actor.execution.field30b8;
    throws(() => probeTugExecution(sample), "field30b8");
    sample = createTugLiveCartesianSample("pickup", commands);
    sample.runtimeInputs.cartesianPose.base.executionRetained.next = 1;
    throws(() => probeTugExecution(sample), "unowned");
    sample = createTugLiveCartesianSample("pickup", commands);
    sample.runtimeInputs.cartesianPose.base.executionRetained.next = 999;
    throws(() => probeTugExecution(sample), "registered retained token");
  });
  await test("execution Cartesian probe: native script frame writes feed the next Cartesian operation", () => {
    const sample = createTugLiveCartesianSample("pickup", commands);
    const stack = sample.sprites.actor.stackReset.stacks.main;
    Object.assign(stack, { words: [9], field98: 0, field90: 1 });
    sample.sprites.actor.execution.flag2d60 = 0;
    sample.operations = [sample.operations[0], { op: "scriptStep" },
      { op: "cartesianFrame", node: "base", executionState: "next" }];
    const result = probeTugExecution(sample), step = result.playback.evaluations[1];
    equal(step.result.kind, "frame");
    equal(step.actorFields.field31b8, 9);
    equal(result.frameSizing.frames[0].frame, 9);
    equal(result.actorFields.field31b8, 9);
  });
  await test("execution Cartesian probe: native rectangle movement uses the live cache without pose observations", () => {
    const sample = createTugLiveCartesianSample("pickup", commands);
    sample.sprites.actor.execution.field3258 = -2;
    sample.sprites.actor.execution.field30d4 = 0x44332200;
    sample.operations = [sample.operations[0], { op: "moveExecutionFrameRect" }];
    const result = probeTugExecution(sample);
    equal(result.frameSizing.poseEvaluations.length, 2);
    equal(result.actorFields.field30d4, 0x44332200);
    equal(result.playback.evaluations[1].result.left, result.frameLifecycle.drawRect.left);
    assert(Number.isInteger(result.actorFields.field3188));
    assert(Number.isInteger(result.actorFields.field32bc));
    JSON.stringify(result);
  });
}
