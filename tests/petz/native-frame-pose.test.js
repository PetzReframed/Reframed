import { createNativeFramePose } from "/petz/native-frame-pose.js";
import { stepNativeAddedPose } from "/petz/texture-body.js";
import { rotateHeadPoint } from "/shared/texture-orientation.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { createCartesianLifecycleHost } from "/petz/cartesian-lifecycle-host.js";
import { createNativeAddedBallInitialization } from "/petz/native-added-ball-initialization.js";
import { createNativeGeometryRebuild } from "/petz/native-geometry-rebuild.js";
import { createNativeRawFrameComposition } from "/petz/native-raw-frame-composition.js";
import { loadNativeLiveRawResources } from "/petz/native-live-raw-resources.js";
import { createTugActorCacheSample, createTugBallzInitializationSample, createTugCartesianLifecycleSample, createTugCartesianSample, createTugFramePoseSample, createTugFrameSizingSample, probeTugExecution } from "/petz/tug-execution-probe.js";

function fixture() {
  const node = { field150: 2, field10c0: 3, field9cc: [1, 1, 0], field9a18: 10,
    field7b38: [[10, 20, 30], [4, -6, 8], [9, 9, 9]],
    field184: { field15110: [{ field0: 0 }, { field0: 2 }, { field0: 3 }],
      field1b268: 1, field1b26c: 1, field1b270: [{ field0: 0, field4: 2, field8: 150 }],
      field74: [8, 0, 8, 8, 8], field87c: 1, field878: -1 } };
  const raw = { points: [[10, 20, 30], [-30, 40, -50]],
    rotations: [[16, 32, -8], [-2, 4, 8]], trailingBytes: [123, 234] };
  const frame = { field544: { points: [...structuredClone(raw.points), [100, 200, 300], [1, 2, 3], [4, 5, 6]],
    rotations: [...structuredClone(raw.rotations), [1, 2, 3], [4, 5, 6], [7, 8, 9]], trailingBytes: [123, 234, 1, 2, 3] } };
  const state = { field50: 0, field40: 0, field4c: 0, field54: 16, field58: -8, field5c: 4 };
  const api = createNativeFramePose({}, { getRawFrameNode: () => node });
  return { node, raw, frame, state, run: (count = 5) => api.apply("base", state, frame, raw, count) };
}

function reference(node, state, frame) {
  const base = node.field150, own = node.field184;
  const expected = stepNativeAddedPose(own.field15110.map(row => ({ parent: row.field0 })),
    { offsets: node.field7b38, addedActivity: node.field9cc },
    { ...structuredClone(frame.field544), baseBallCount: base, activeCount: base + node.field10c0 },
    own.field1b268 ? own.field1b270.map(row => ({ anchor: row.field0, target: row.field4, percent: row.field8 }))
      .filter(row => row.anchor >= base || row.target >= base) : null);
  for (let ball = 0; ball < base + node.field10c0; ball++) {
    if (own.field74[ball] === 8 && (ball < base || node.field9cc[ball - base] > 0)) {
      expected.points[ball] = rotateHeadPoint(expected.points[ball],
        [state.field54, state.field58, state.field5c], expected.points[own.field87c]).map(value => (value << 16) >> 16);
    }
  }
  return expected;
}

export default async function runNativeFramePoseTests(test, equal, assert) {
  await test("native pose composes chains before projections/head and preserves inactive rotation/tail bytes", () => {
    const f = fixture(), expected = reference(f.node, f.state, f.frame), raw = JSON.stringify(f.raw);
    equal(f.run(), f.frame);
    equal(f.frame.field544.points, expected.points);
    equal(f.frame.field544.rotations, expected.rotations);
    equal(f.frame.field544.trailingBytes, [123, 234, 123, 123, 3]);
    equal(f.frame.field544.points[4], [20480, 20480, 20480]);
    equal(f.frame.field544.rotations[4], [7, 8, 9]);
    equal(f.state.field4c, 4);
    equal(JSON.stringify(f.raw), raw);
  });
  for (const angle of [-128, -64, -1, 0, 1, 64, 127]) await test(`native pose signed coordinates and rotations agree at angle ${angle}`, () => {
    const f = fixture();
    f.frame.field544.points[0] = [-32768, 32767, -1234];
    f.frame.field544.rotations[0] = [angle, angle, angle];
    f.node.field7b38[0] = [0x7fffffff, -0x80000000, 1234567];
    f.state.field54 = angle; f.state.field58 = -angle; f.state.field5c = angle;
    const expected = reference(f.node, f.state, f.frame);
    f.run();
    equal(f.frame.field544.points, expected.points);
    equal(f.frame.field544.rotations, expected.rotations);
  });
  await test("native pose skips base-only projections and honors disabled projection data lazily", () => {
    const f = fixture();
    f.node.field184.field1b270 = [{ field0: 0, field4: 1, get field8() { throw Error("base-only percentage read"); } }];
    f.run();
    f.node.field184.field1b268 = 0;
    Object.defineProperty(f.node.field184, "field1b26c", { get() { throw Error("disabled count read"); } });
    f.run();
  });
  await test("native pose stores inactive sentinel Z/Y/X without reading parent or offsets", () => {
    const f = fixture(), writes = [];
    f.node.field10c0 = 1; f.node.field9cc[0] = 0;
    delete f.node.field7b38; delete f.node.field184.field15110;
    f.node.field184.field1b268 = 0; f.state.field50 = 1;
    f.frame.field544.points[2] = new Proxy([1, 2, 3], { set(target, key, value) {
      writes.push([key, value]); target[key] = value; return true;
    } });
    f.run(0);
    equal(writes, [["2", 20480], ["1", 20480], ["0", 20480]]);
  });
  await test("native pose zero offsets skip rotation reads after the complete parent copy", () => {
    const f = fixture(); f.node.field10c0 = 1; f.node.field7b38 = [[0, 0, 0]];
    f.node.field184.field1b268 = 0; f.state.field50 = 1;
    let reads = 0;
    Object.defineProperty(f.frame, "field544", { get() {
      if (++reads > 1) throw Error("unneeded rotation header read");
      return f.header;
    } });
    f.header = structuredClone(f.raw);
    f.header.points.push([0, 0, 0]); f.header.rotations.push([0, 0, 0]); f.header.trailingBytes.push(0);
    f.run(0);
    equal(f.header.points[2], [10, 20, 30]); equal(reads, 1);
  });
  await test("native pose leaves reached record-copy mutations on malformed offset input", () => {
    const f = fixture(); f.node.field7b38[0] = [1, undefined, 0];
    let message = "";
    try { f.run(); } catch (cause) { message = cause.message; }
    assert(message.includes("signed offset"), "Explicit invalid offset error");
    equal(f.frame.field544.points[2], [10, 20, 30]);
    equal(f.frame.field544.rotations[2], [16, 32, -8]);
    equal(f.frame.field544.trailingBytes[2], 123);
    equal(f.frame.field544.points[3], [1, 2, 3]);
  });
  await test("native added copy retains its destination while offset rotation rereads the header", () => {
    const f = fixture(), previous = f.frame.field544, next = structuredClone(previous);
    next.rotations[0] = [0, 0, 0];
    f.node.field10c0 = 1; f.node.field184.field1b268 = 0; f.state.field50 = 1;
    Object.defineProperty(f.node.field7b38[0], 0, { get() { f.frame.field544 = next; return 10; } });
    f.run(0);
    equal(previous.points[2], [20, 40, 60]);
    equal(previous.rotations[2], [16, 32, -8]);
    equal(next.points[2], [100, 200, 300]);
  });
  await test("native projection rereads the Y destination and subsequent Z header", () => {
    const f = fixture(), previous = f.frame.field544, next = structuredClone(previous);
    f.node.field10c0 = 0; f.state.field50 = 1;
    Object.defineProperty(previous.points[0], 1, { get() { f.frame.field544 = next; return 20; } });
    f.run(0);
    equal(previous.points[2], [145, 200, 300]);
    equal(next.points[2], [100, 290, 435]);
  });
  await test("native head output rereads the header after retaining its original pivot", () => {
    const f = fixture(), previous = f.frame.field544, next = structuredClone(previous);
    next.points[0] = [999, 999, 999]; next.points[1] = [999, 999, 999];
    f.node.field10c0 = 0; f.node.field184.field1b268 = 0; f.state.field50 = 1;
    f.state.field54 = 0; f.state.field58 = 0;
    Object.defineProperty(f.state, "field5c", { get() { f.frame.field544 = next; return 0; } });
    f.run(1);
    equal(next.points[0], [10, 20, 30]);
    equal(previous.points[0], [10, 20, 30]);
  });
  await test("native pose projection percentages preserve signed overflow and truncation", () => {
    for (const percent of [0, -100, 0x7fffffff, -0x80000000]) {
      const f = fixture(); f.node.field184.field1b270[0].field8 = percent;
      const expected = reference(f.node, f.state, f.frame); f.run();
      equal(f.frame.field544.points, expected.points);
    }
  });
  await test("native automatic tilt reads original raw rotations rather than composed output", () => {
    const f = fixture();
    f.node.field184.field878 = 0;
    f.raw.rotations[0] = [0, 32, 0];
    f.frame.field544.rotations[0] = [0, 0, 0];
    f.run();
    equal(f.state.field4c, 7);
  });
  for (const [yaw, expected] of [[0, 4], [64, 10], [-64, 10], [128, 4], [-128, 4]]) {
    await test(`native automatic tilt follows wrapped yaw ${yaw}`, () => {
      const f = fixture(); f.state.field40 = yaw; f.run(); equal(f.state.field4c, expected);
    });
  }
  await test("native forced/zero-base tilt gates retain their lazy reads", () => {
    const f = fixture(); f.state.field50 = 1; f.state.field4c = 99;
    delete f.node.field9a18; delete f.node.field184.field878;
    f.run(); equal(f.state.field4c, 99);
    f.state.field50 = 0; f.node.field9a18 = 0; f.run(); equal(f.state.field4c, 0);
  });
  await test("native head rotation rereads the pivot after live angle reads", () => {
    const f = fixture(); f.node.field10c0 = 0; f.node.field184.field1b268 = 0; f.state.field50 = 1;
    f.state.field54 = 0; f.state.field58 = 0;
    Object.defineProperty(f.state, "field5c", { get() { f.frame.field544.points[1][0] += 10; return 0; } });
    f.run(1);
    equal(f.frame.field544.points[0], [20, 20, 30]);
  });
  await test("native pose uses live added count but the caller's captured head prefix", () => {
    const f = fixture(); f.node.field184.field1b268 = 0; f.state.field50 = 1;
    Object.defineProperty(f.node.field9cc, 0, { get() { f.node.field10c0 = 1; return 1; } });
    f.run(0);
    equal(f.frame.field544.points[3], [1, 2, 3]);
    equal(f.frame.field544.points[0], [10, 20, 30]);
  });
  const commands = Array.from({ length: 100 }, () => ({ argument_count: 0 }));
  for (const kind of ["pickup", "swat"]) await test(`composed ${kind} pose reaches sizing with warm reuse and unchanged raw cache`, () => {
    const sample = createTugFramePoseSample(kind, commands), before = JSON.stringify(sample);
    assert(before.length < 65536, "Inspector input budget");
    const result = probeTugExecution(sample), baseline = probeTugExecution(createTugFrameSizingSample(kind, commands));
    equal(JSON.stringify(sample), before);
    equal(result.frameSizing.frames[0], result.frameSizing.frames[1]);
    equal(result.frameSizing.frames.map(frame => frame.radii), baseline.frameSizing.frames.map(frame => frame.radii));
    equal(result.frameSizing.frames.map(frame => frame.tilt), [4, 4, 4]);
    equal(result.frameSizing.frames[0].points[0], kind === "pickup" ? [-139, -56, -74] : [-139, -52, -83]);
    equal(result.resourceLifecycle.memories["base-group"].header.frames, baseline.resourceLifecycle.memories["base-group"].header.frames);
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
    assert(Object.values(result.resourceLifecycle.memories).every(memory => memory.fieldc === 0), "Balanced leases");
  });
  await test("pose integration validates opt-in, prerequisites and leg-extension inputs", () => {
    for (const [change, text] of [
      [sample => { sample.useNativeFramePose = "true"; }, "must be a boolean"],
      [sample => { sample.useNativeFrameSizing = false; }, "requires useNativeFrameSizing"],
      [sample => { sample.runtimeInputs.frameSizing.base.state.field1c = "1"; }, "requires first extension"],
    ]) {
      const sample = createTugFramePoseSample("pickup", commands); change(sample);
      let message = "";
      try { probeTugExecution(sample); } catch (cause) { message = cause.message; }
      assert(message.includes(text), message || "Expected explicit error");
    }
    assert(!probeTugExecution(createTugFrameSizingSample("pickup", commands)).frameSizing.poseEvaluations, "Default-off pose");
  });
  for (const kind of ["pickup", "swat"]) await test(`Cartesian ${kind} composes, caches, evicts and publishes bounds without changing raw data`, () => {
    const sample = createTugCartesianSample(kind, commands), before = JSON.stringify(sample);
    assert(before.length < 65536, "Contained input budget");
    const result = probeTugExecution(sample), report = result.frameSizing.cartesian, frames = result.frameSizing.frames;
    equal(JSON.stringify(sample), before);
    equal(frames.map(frame => frame.slot), [0, 0, 1, 2, 3, 0, 1]);
    equal(frames.map(frame => frame.hit), [false, true, false, false, false, false, false]);
    equal(frames[0].points, frames[1].points);
    equal(frames[0].points, frames[6].points);
    equal(frames[0].points[0], kind === "pickup" ? [-138, -55, -74] : [-139, -51, -83]);
    equal(frames[3].points[0], kind === "pickup" ? [-137, -55, -73] : [-139, -51, -82]);
    equal(frames.map(frame => frame.radii.slice(67)), [[29, 34], [29, 34], [28, 30], [28, 34], [28, 30], [29, 34], [29, 34]]);
    equal(report.composition.map(event => [event.name, event.sizeChangeCount]),
      [["blend", 0], ["diff", 2], ["diff", 2], ["blend", 0]]);
    equal(report.retainedEvents.map(event => event.name), Array.from({ length: 6 }, () => ["copy", "link"]).flat());
    equal(result.frameSizing.speciesEvaluations.length, 6);
    for (const frame of frames) {
      const low = [0, 1, 2].map(axis => Math.min(9999, ...frame.points.map((point, ball) => point[axis] - frame.radii[ball])));
      const high = [0, 1, 2].map(axis => Math.max(-9999, ...frame.points.map((point, ball) => point[axis] + frame.radii[ball])));
      equal(frame.rect, [low[0] - 5, low[1] - 5, high[0] + 5, high[1] + 5]);
      equal(frame.cachedRect, frame.rect);
      equal(frame.depth, [low[2], high[2], high[2] - low[2]]);
    }
    const baseline = probeTugExecution(createTugFramePoseSample(kind, commands));
    equal(result.resourceLifecycle.memories["base-group"].header.frames,
      baseline.resourceLifecycle.memories["base-group"].header.frames);
    const leases = new Map();
    for (const event of result.rawFrameCache.events) if (["acquire", "release"].includes(event.name)) {
      leases.set(event.frame, (leases.get(event.frame) ?? 0) + (event.name === "acquire" ? 1 : -1));
      assert(leases.get(event.frame) >= 0, "No premature outer release");
    }
    equal([...leases.values()], [0, 0]);
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
  await test("Cartesian cache compares packed key bytes but ignores copy-only depth and retained source", () => {
    const sample = createTugCartesianSample("pickup", commands), config = sample.runtimeInputs.cartesianPose.base;
    config.states.copyOnly = [...config.states.base];
    config.states.copyOnly[0xe4 / 4] = 6;
    config.retained[6] = { field18: 106 };
    config.states.copyOnly[0x114 / 4] = 77;
    config.states.copyOnly[0x118 / 4] = 88;
    config.states.copyOnly[0x11c / 4] = 11;
    config.states.packed = [...config.states.base];
    config.states.packed[0x50 / 4] = 0x100;
    sample.operations = [sample.operations[0], ...["base", "copyOnly", "packed"].map(state =>
      ({ op: "cartesianFrame", node: "base", state })), { op: "rawFrameCacheResources" }];
    const result = probeTugExecution(sample), frames = result.frameSizing.frames;
    equal(frames.map(frame => frame.hit), [false, true, false]);
    equal(frames[1].depth, [77, 88, 11]);
    equal(frames[1].rect, frames[0].rect);
    equal(frames[2].points, frames[0].points);
    equal(result.frameSizing.cartesian.retainedEvents.length, 4);
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
  await test("Cartesian automatic tilt mutation causes the native second miss before warm reuse", () => {
    const sample = createTugCartesianSample("pickup", commands);
    sample.runtimeInputs.cartesianPose.base.states.base[0x4c / 4] = 0;
    sample.operations = [sample.operations[0], ...Array.from({ length: 3 }, () =>
      ({ op: "cartesianFrame", node: "base", state: "base" })), { op: "rawFrameCacheResources" }];
    const result = probeTugExecution(sample);
    equal(result.frameSizing.frames.map(frame => frame.hit), [false, false, true]);
    equal(result.frameSizing.frames.map(frame => frame.tilt), [4, 4, 4]);
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
  await test("Cartesian diff gates skip negative, identical and unavailable frame pairs", () => {
    for (const [from, to] of [[-1, 9], [8, -1], [8, 8], [99999, 9], [8, 99999]]) {
      const sample = createTugCartesianSample("pickup", commands), words = sample.runtimeInputs.cartesianPose.base.states.base;
      words[0xb4 / 4] = from >>> 0; words[0xc8 / 4] = to >>> 0;
      sample.operations = sample.operations.slice(0, 2);
      const result = probeTugExecution(sample);
      equal(result.frameSizing.cartesian.composition, []);
      equal(result.frameSizing.frames[0].points[0], [-138, -55, -74]);
      assert(Object.values(result.resourceLifecycle.memories).every(memory => memory.fieldc === 0), "Balanced skipped diff");
    }
  });
  await test("Cartesian adapter rejects malformed storage and legacy cache bypass explicitly", () => {
    for (const [change, text] of [
      [sample => { sample.useNativeCartesianPose = "true"; }, "must be a boolean"],
      [sample => { sample.useNativeFramePose = false; }, "requires useNativeFramePose"],
      [sample => { sample.runtimeInputs.cartesianPose.base.states.base.pop(); }, "77 unsigned"],
      [sample => { sample.runtimeInputs.cartesianPose.base.states.base[0] = -1; }, "77 unsigned"],
      [sample => { sample.runtimeInputs.cartesianPose.base.slotRetained.pop(); }, "four Cartesian"],
      [sample => { sample.runtimeInputs.cartesianPose.base.next = 4; }, "cursor"],
      [sample => { sample.runtimeInputs.cartesianPose.base.slotRetained[0] = 0; }, "retained pointer"],
      [sample => { sample.operations[1].state = "missing"; }, "named Cartesian state"],
      [sample => { sample.operations[1].op = "sizeRawFrame"; }, "cartesianFrame operations"],
    ]) {
      const sample = createTugCartesianSample("pickup", commands); change(sample);
      let message = "";
      try { probeTugExecution(sample); } catch (cause) { message = cause.message; }
      assert(message.includes(text), message || "Expected explicit Cartesian error");
    }
  });
  for (const kind of ["pickup", "swat"]) await test(`Cartesian ${kind} lifecycle replaces observations with retained ownership and native buffers`, () => {
    const sample = createTugCartesianLifecycleSample(kind, commands), before = JSON.stringify(sample);
    assert(before.length < 65536, "Lifecycle inspector input budget");
    const result = probeTugExecution(sample), baseline = probeTugExecution(createTugCartesianSample(kind, commands));
    equal(JSON.stringify(sample), before);
    equal(result.frameSizing.frames.slice(0, 7), baseline.frameSizing.frames);
    equal(result.frameSizing.frames.map(frame => frame.slot), [0, 0, 1, 2, 3, 0, 1, 2, 3, 3]);
    equal(result.frameSizing.frames.map(frame => frame.hit), [false, true, false, false, false, false, false, false, false, true]);
    equal(result.playback.evaluations.find(entry => entry.operation.op === "invalidateCartesianCache").result,
      { slot: 2, next: 2, valid: [0, 0, 0, 0], frames: [-1, -1, -1, -1] });
    equal(result.frameSizing.frames[8].points, result.frameSizing.frames[0].points);
    equal(result.frameSizing.frames[9].points, result.frameSizing.frames[8].points);
    const lifecycle = result.frameSizing.cartesian.lifecycle.base;
    equal(lifecycle.retained[4], { size: 1, capacity: 2, records: ["partner"], resource: "partner" });
    equal(lifecycle.resources.toy.references, 8);
    equal(lifecycle.resources.partner.references, 8);
    equal(lifecycle.allocations.liveVectors, 6);
    equal(lifecycle.allocations.liveGeometry, 4);
    assert(result.frameSizing.cartesian.retainedEvents.every(event => event.observation === false), "Real retained callbacks");
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
    assert(!JSON.stringify(result).includes('"observation":true,"destination"'), "Serializable native lifecycle");
  });
  await test("Cartesian lifecycle validates its feature gate and native registry input", () => {
    for (const [change, text] of [
      [sample => { sample.useNativeCartesianLifecycle = "true"; }, "must be a boolean"],
      [sample => { sample.useNativeCartesianPose = false; }, "requires useNativeCartesianPose"],
      [sample => { sample.runtimeInputs.cartesianPose.base.lifecycle.retained[1].capacity = -1; }, "capacity"],
      [sample => { sample.runtimeInputs.cartesianPose.base.lifecycle.retained[1].records[0] = "missing"; }, "resource"],
    ]) {
      const sample = createTugCartesianLifecycleSample("pickup", commands); change(sample);
      let message = "";
      try { probeTugExecution(sample); } catch (cause) { message = cause.message; }
      assert(message.includes(text), message || "Expected explicit lifecycle error");
    }
  });
  await test("Cartesian retained growth relocates live references and zero-length copying detaches them", () => {
    const sample = createTugCartesianLifecycleSample("pickup", commands), config = sample.runtimeInputs.cartesianPose.base;
    config.lifecycle.retained[7] = { capacity: 3, records: ["toy", "partner", "toy"], resource: "partner" };
    config.lifecycle.retained[8] = { capacity: 0, records: [], resource: null };
    for (const [name, token, extension] of [["grown", 7, 28], ["empty", 8, 32]]) {
      config.states[name] = [...config.states.base];
      config.states[name][0xe4 / 4] = token; config.states[name][0x1c / 4] = extension;
      sample.operations.splice(-1, 0, { op: "cartesianFrame", node: "base", state: name });
    }
    const result = probeTugExecution(sample), state = result.frameSizing.cartesian.lifecycle.base;
    equal(state.retained[2], { size: 3, capacity: 4, records: ["toy", "partner", "toy"], resource: "partner" });
    equal(state.retained[3], { size: 0, capacity: 2, records: [], resource: null });
    equal(state.allocations.liveVectors, 7);
    equal(state.allocations.freedVectors, 1);
    equal(state.resources, { toy: { references: 8 }, partner: { references: 10 } });
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
  await test("Cartesian host buffer growth preserves geometry, clears only the radius prefix and frees old storage", () => {
    const host = createCartesianLifecycleHost({ resources: {}, retained: {} });
    const frame = { field144: [10, 20, 30, 40] };
    host.initializeFrame(frame, 2);
    const previous = frame.field544;
    previous.points[0][0] = -32768; previous.rotations[1][2] = -128; previous.trailingBytes[1] = 255;
    host.prepareFrame(frame, 2, 3);
    assert(frame.field544 !== previous, "Growth changes allocation identity");
    equal([frame.field548, frame.field54c], [3, 4]);
    equal(frame.field544.points[0], [-32768, 0, 0]);
    equal(frame.field544.rotations[1], [0, 0, -128]);
    equal(frame.field544.trailingBytes[1], 255);
    equal(frame.field544.points[2], [0, 0, 0]);
    equal(frame.field144, [0, 0, 30, 40]);
    equal(host.snapshot().allocations, { liveVectors: 0, liveGeometry: 1, freedVectors: 0, freedGeometry: 1 });
    let message = "";
    try { host.prepareFrame(frame, 2, 2048); } catch (cause) { message = cause.message; }
    assert(message.includes("bounded Cartesian allocation"), "Explicit host allocation budget");
  });
  await test("Cartesian host constructs native BallFrameEx without zeroing stale bounds or radii", () => {
    const host = createCartesianLifecycleHost({ resources: {}, retained: { 1: { capacity: 0, records: [], resource: null } } });
    const frame = host.constructFrame(1, 3, 0x7f);
    equal([frame.field10, frame.fieldb0, frame.field130, frame.fieldf4], [-1, -2, 0, 1]);
    equal([frame.field548, frame.field54c, frame.field144.length], [3, 3, 512]);
    equal(Array.from(frame.field144).slice(0, 4), [32639, 32639, 32639, 32639]);
    equal(Array.from(frame.bytes.slice(0, 16)), Array(16).fill(127));
    host.prepareFrame(frame, 3, 3);
    equal(Array.from(frame.field144).slice(0, 4), [0, 0, 0, 32639]);
    equal(host.snapshot().allocations, { liveVectors: 1, liveGeometry: 1, freedVectors: 0, freedGeometry: 0 });
    let message = "";
    try { host.constructFrame(1, 3, 0); } catch (cause) { message = cause.message; }
    assert(message.includes("unused retained token"), "Do not reuse an allocated retained token");
  });
  for (const kind of ["pickup", "swat"]) await test(`native ${kind} initialization overwrites stale added geometry and rebuilds constructed cache frames`, () => {
    const sample = createTugBallzInitializationSample(kind, commands), before = JSON.stringify(sample);
    assert(before.length < 65536, "Initialization input budget");
    const result = probeTugExecution(sample), report = result.frameSizing.cartesian, frames = result.frameSizing.frames;
    equal(JSON.stringify(sample), before);
    equal(report.initialization.map(event => event.name), ["initializeAddedBallz", "initializeAddedBallz", "loadTextures"]);
    for (const entry of report.initialization.slice(0, 2)) {
      equal([entry.count, entry.fatness], [2, 50]);
      equal(entry.activity, [100, 100]);
      equal(entry.offsets, [[10, 20, 30], [4, -6, 8]]);
    }
    equal(frames.map(frame => frame.slot), [0, 0, 1, 2, 3, 0, 1, 2, 3, 3, 0, 0]);
    equal(frames.map(frame => frame.hit), [false, true, false, false, false, false, false, false, false, true, false, true]);
    equal(frames.map(frame => frame.radii.slice(67)), Array.from({ length: 12 }, () => [2, 5]));
    equal(frames[0].points[0], kind === "pickup" ? [-138, -55, -74] : [-139, -51, -83]);
    equal(frames[0].points, frames[10].points);
    equal(frames[10].points, frames[11].points);
    equal(frames[0].sizeOffsets.slice(0, 3), [3, -2, 0]);
    equal(report.lifecycle.base.allocations, { liveVectors: 6, liveGeometry: 4, freedVectors: 4, freedGeometry: 0 });
    assert(report.lifecycle.base.constructedFrames.every(frame => frame.radiusTail === 32639), "Stale radius tail preserved");
    assert(report.lifecycle.base.constructedFrames.every(frame => frame.padding.every(byte => byte === 127)), "Padding preserved");
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
  for (const kind of ["pickup", "swat"]) await test(`native ${kind} actor allocation preserves visible cache geometry with packed scratch`, () => {
    const sample = createTugActorCacheSample(kind, commands), before = JSON.stringify(sample);
    assert(before.length < 65536, "Actor cache input budget");
    const result = probeTugExecution(sample);
    const legacy = probeTugExecution(createTugBallzInitializationSample(kind, commands));
    equal(result.frameSizing.frames, legacy.frameSizing.frames);
    equal(result.frameSizing.cartesian.composition, legacy.frameSizing.cartesian.composition);
    equal(result.frameSizing.cartesian.initialization[0],
      { name: "setupFrameCache", nodeKey: "base", capacities: [512, 512, 512, 512] });
    equal(result.frameSizing.cartesian.initialization.slice(1), legacy.frameSizing.cartesian.initialization);
    equal(result.frameSizing.cartesian.lifecycle.base.allocations, legacy.frameSizing.cartesian.lifecycle.base.allocations);
    const cache = result.frameSizing.cartesian.lifecycle.base.nativeFrameCache;
    equal(cache.allocations, { frameCount: 4, frameBytes: 5440, retainedCount: 4, retainedBytes: 112,
      memoryCount: 1, memoryBytes: 32, scratchCount: 1, scratchBytes: 954 });
    equal(cache.memory, [{ field0: 0x5a8bac, field8: 954, fieldc: 1, field10: 0, field14: 0, field1c: null,
      hasHandle: true, allocationFlags: 0x2002, handleBytes: 954,
      handleMatchesScratch: true, lockedPointerMatchesScratch: true }]);
    equal(cache.frames.map(frame => [frame.capacity, frame.geometryBytes, frame.radiusLast]),
      Array.from({ length: 4 }, () => [512, 5120, 32639]));
    equal(cache.scratch.map(frame => [frame.byteLength, frame.sizeChangeCapacity, frame.sizeChangeCount, frame.hostLocked]),
      [[954, 67, 0, true]]);
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
    equal(JSON.stringify(sample), before);
    assert(result.boundary.includes("byte-backed raw scratch"), "Allocation boundary is visible");
  });
  await test("native actor cache rejects missing initialization and invalid scratch allocation inputs", () => {
    for (const [change, text] of [
      [sample => { sample.useNativeActorCache = 1; }, "must be a boolean"],
      [sample => { sample.useNativeBallzInitialization = false; }, "requires useNativeBallzInitialization"],
      [sample => { sample.runtimeInputs.cartesianPose.base.scratchAllocationFill = 256; }, "fill byte"],
    ]) {
      const sample = createTugActorCacheSample("pickup", commands); change(sample);
      let message = "";
      try { probeTugExecution(sample); } catch (cause) { message = cause.message; }
      assert(message.includes(text), message || "Expected explicit actor cache error");
    }
  });
  await test("clothing rebuild uses the real initializer before observed texture loading and native invalidation", () => {
    const sample = createTugBallzInitializationSample("pickup", commands);
    const node = sample.runtimeInputs.resourceLifecycle.nodes.base;
    node.field10cc = Array.from({ length: 4 }, () => ({ field130: 1, field10: 8 }));
    node.field7b28 = 2; node.field7b2c = 2;
    node.field184.field15110[0].field4 = [20, 40, 60];
    node.field184.field15110[0].field24 = 12;
    const world = { getRawFrameNode: () => node }, events = [];
    const initializer = createNativeAddedBallInitialization({}, world);
    const rebuild = createNativeGeometryRebuild({}, {
      ...world,
      initAddedBallz: (_actor, key) => { events.push("initialize"); initializer.initialize(key); },
      loadTextures: (_actor, key, flag) => {
        events.push("textures"); equal([key, flag], ["base", true]);
        equal(node.field7b38[0], [20, 40, 60]); equal(node.field188[67], 12);
        equal(node.field10cc.map(frame => frame.field130), [1, 1, 1, 1]);
      },
    });
    rebuild.clothesChanged("base");
    equal(events, ["initialize", "textures"]);
    equal(node.field10cc.map(frame => [frame.field130, frame.field10]), Array.from({ length: 4 }, () => [0, -1]));
    equal([node.field7b28, node.field7b2c], [2, 2]);
  });
  await test("native initialization rejects missing prerequisites and unmatched texture observations", () => {
    for (const [change, text] of [
      [sample => { sample.useNativeBallzInitialization = 1; }, "must be a boolean"],
      [sample => { sample.useNativeCartesianLifecycle = false; }, "requires useNativeCartesianLifecycle"],
      [sample => { sample.runtimeInputs.cartesianPose.base.frameAllocationFill = 256; }, "fill byte"],
      [sample => { sample.runtimeInputs.cartesianPose.base.textureLoads = []; }, "texture-load observation"],
    ]) {
      const sample = createTugBallzInitializationSample("pickup", commands); change(sample);
      let message = "";
      try { probeTugExecution(sample); } catch (cause) { message = cause.message; }
      assert(message.includes(text), message || "Expected explicit initialization error");
    }
  });
  for (const species of ["cat", "dog"]) await test(`original ${species} resource leases feed native allocated scratch across groups`, async () => {
    const response = await fetch("/api/catalog");
    assert(response.ok, "Original catalog available");
    const catalog = await response.json(), breed = catalog.breeds.find(value => value.species === species);
    const actor = {}, rootKey = "base";
    const resources = await loadNativeLiveRawResources({
      actor, rootKey, species, breedId: breed.id, groupIndices: [0, 1],
    });
    const host = createCartesianLifecycleHost({ resources: {}, retained: Object.fromEntries(
      [1, 2, 3, 4].map(token => [token, { capacity: 0, records: [], resource: null }])) });
    const node = { field150: 67, field10cc: Array(4).fill(null) };
    host.setupFrameCache(node, [1, 2, 3, 4], 0x7f, 0x5a);
    const scratch = node.field7b34, from = resources.frameIndex(0, 0), to = resources.frameIndex(1, 0);
    equal(scratch.bytes.length, 954);
    equal(scratch.sizeChangeCount, 0x5a5a);
    const composition = createNativeRawFrameComposition(actor, {
      getRawFrameNode: (owner, key) => {
        assert(owner === actor && key === rootKey, "Original root identity");
        return node;
      },
      acquireRawFrame: resources.acquire, releaseRawFrame: resources.release,
      getRawFrameAlignment: () => 0,
    });
    for (const weight of [-35, 0, 50, 100, 128]) {
      const first = resources.acquire(actor, rootKey, from), second = resources.acquire(actor, rootKey, to);
      const before = JSON.stringify([first, second]), offsets = [3, -4, 5];
      const expected = {};
      for (const name of ["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc"]) {
        expected[name] = first[name];
      }
      Object.assign(expected, {
        points: first.points.map((point, ball) => point.map((value, axis) =>
          Number(BigInt.asIntN(16, BigInt.asIntN(32, BigInt(value) * BigInt(weight) +
            BigInt(second.points[ball][axis] + offsets[axis]) * BigInt(100 - weight)) / 100n)))),
        rotations: structuredClone(first.rotations), trailingBytes: [...first.trailingBytes],
      });
      const result = composition.generateBlendFrame(rootKey, first, {
        field0: from, field8c: to, field90: weight, field94: offsets[0], field98: offsets[1], field9c: offsets[2],
      });
      assert(result === scratch, "Composition retains the actual allocation identity");
      equal(decodeRawBallFrame(scratch.bytes, 0, 67), expected);
      equal(scratch.sizeChangeCount, 0);
      equal(JSON.stringify([first, second]), before);
      resources.release(actor, rootKey, from);
      resources.release(actor, rootKey, to);
      resources.assertBalanced();
    }
    equal(node.field10cc.map(frame => [frame.field548, frame.field54c]), Array.from({ length: 4 }, () => [512, 512]));
    equal(host.snapshot().nativeFrameCache.memory[0].fieldc, 1);
  });
  for (const species of ["cat", "dog"]) await test(`original ${species} attachments compose across every frame and three head profiles`, async () => {
    const catalog = await (await fetch("/api/catalog")).json();
    const breed = catalog.breeds.find(value => value.species === species);
    const responses = await Promise.all([fetch(`/api/texture-model/${breed.id}?animation=0`),
      fetch(`/api/raw-frames/${breed.id}?animation=0`)]);
    assert(responses.every(response => response.ok), "Original metadata and raw frames");
    const [model, source] = await Promise.all(responses.map(response => response.json()));
    const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0));
    const definitions = model.attachments.balls, base = model.baseBallCount, count = base + definitions.length;
    const node = { field150: base, field10c0: definitions.length, field9cc: definitions.map(() => 1),
      field7b38: definitions.map(row => [...row.offset]),
      field184: { field15110: definitions.map(row => ({ field0: row.parent })),
        field1b268: 1, field1b26c: model.projections.length,
        field1b270: model.projections.map(row => ({ field0: row.anchor, field4: row.target, field8: row.percent })),
        field74: Array.from({ length: count }, (_, ball) => model.headRotation.balls.includes(ball) ? 8 : 0),
        field87c: model.headRotation.pivot } };
    const api = createNativeFramePose({}, { getRawFrameNode: () => node });
    for (const yaw of [-32, 0, 32]) for (const offset of source.frameOffsets) {
      const raw = decodeRawBallFrame(bytes, offset, base), before = JSON.stringify(raw);
      const frame = { field544: { points: [...structuredClone(raw.points), ...definitions.map(() => [0, 0, 0])],
        rotations: [...structuredClone(raw.rotations), ...definitions.map(() => [0, 0, 0])],
        trailingBytes: [...raw.trailingBytes, ...definitions.map(() => 0)] } };
      const state = { field50: 1, field54: yaw, field58: -8, field5c: 4 };
      const expected = reference(node, state, frame);
      api.apply("base", state, frame, raw, count);
      equal(frame.field544.points, expected.points);
      equal(frame.field544.rotations, expected.rotations);
      definitions.forEach((row, index) => equal(frame.field544.trailingBytes[base + index], frame.field544.trailingBytes[row.parent]));
      equal(JSON.stringify(raw), before);
    }
    equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join(""), source.sha256);
  });
}
