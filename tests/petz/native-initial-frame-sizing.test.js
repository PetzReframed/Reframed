import { createNativeInitialFrameSizing } from "/petz/native-initial-frame-sizing.js";
import { transformNativeActorPoint } from "/shared/texture-orientation.js";

export default async function runNativeInitialFrameSizingTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
  };
  function fixture(count = 3) {
    const actor = {}, calls = [];
    const node = { field150: count, field9cc: [], field188: [20, 40, 60],
      field9218: [0, 0, 0], field184: { field323c: 0 } };
    const state = { field14: 256, field8: 0, fieldc: 0, field10: 0, field3c: 256,
      fielda4: 0, fielda8: 0, fieldac: 0, fieldb0: 0,
      field40: 0, field44: 0, field48: 0, field4c: 0 };
    const frame = { field544: { points: [[10, 20, 30], [-5, -15, -25], [7, 9, 11]],
      rotations: [[1, 2, 3], [-1, -2, -3], [0, 0, 0]], trailingBytes: [44, 55, 66] },
    field144: [99, 99, 99] };
    const world = { getRawFrameNode(a, key) {
      check(this === world && a === actor);
      calls.push(key);
      return node;
    } };
    return { actor, calls, node, state, frame, world,
      helper: createNativeInitialFrameSizing(actor, world) };
  }
  const run = (f, count = 3) => f.helper.apply("live-key", f.state, f.frame, count);
  const poison = (object, key) => Object.defineProperty(object, key, {
    configurable: true, get() { throw new Error(`unreached ${key}`); },
  });
  const watch = (object, key, name, log) => {
    let value = object[key];
    Object.defineProperty(object, key, { configurable: true,
      get() { log.push(name); return value; },
      set(next) { log.push(`${name}=${next}`); value = next; },
    });
  };
  const s16 = value => (value << 16) >> 16;
  const product = (a, b, shift) => Number(BigInt.asIntN(32, BigInt(a) * BigInt(b)) >> BigInt(shift));

  await test("initial sizing: actor-first live lookup, in-place points/radii, untouched packed metadata", () => {
    const f = fixture(), points = f.frame.field544.points, radii = f.frame.field144;
    const original = JSON.stringify(f.frame.field544);
    equal(run(f), undefined); equal(f.calls, ["live-key"]);
    equal(f.frame.field144, [10, 20, 30]);
    equal(JSON.stringify(f.frame.field544), original);
    check(points === f.frame.field544.points && radii === f.frame.field144);
    equal(f.node.field188, [20, 40, 60]); equal(f.node.field9218, [0, 0, 0]);
  });

  await test("initial sizing: independent coordinate offsets and radius scale", () => {
    const f = fixture();
    Object.assign(f.state, { field8: 256, fieldc: -128, field10: -512, field3c: 512 });
    f.node.field9218 = [4, -2, 8]; run(f);
    equal(f.frame.field544.points, [[20, 10, -30], [-10, -8, 25], [14, 4, -11]]);
    equal(f.frame.field144, [24, 38, 68]);
  });

  await test("initial sizing: signed wrapping scale sums and products use arithmetic shifts", () => {
    const f = fixture();
    Object.assign(f.state, { field14: 0x7fffffff, field8: 1, fieldc: 17,
      field10: -0x7ffffe00, field3c: -0x80000000 });
    f.node.field188 = [0x7fffffff, -0x80000000, 1];
    f.node.field9218 = [1, -1, 2];
    const original = f.frame.field544.points.map(row => [...row]);
    const scales = [f.state.field8, f.state.fieldc, f.state.field10].map(v => (v + f.state.field14) | 0);
    const radii = f.node.field188.map((d, i) => s16(product((d + f.node.field9218[i]) | 0, f.state.field3c, 9)));
    run(f);
    equal(f.frame.field544.points, original.map(row => row.map((v, i) => s16(product(v, scales[i], 8)))));
    equal(f.frame.field144, radii);
  });

  await test("initial sizing: all primary axes and signed table endpoints match native primitive", () => {
    for (const key of ["field40", "field48", "field44", "field4c"]) {
      for (const angle of [-128, -65, -1, 1, 64, 127, 128]) {
        const f = fixture(); f.state[key] = angle;
        const rotation = { yaw: f.state.field40, pitch: f.state.field48,
          roll: f.state.field44, tilt: f.state.field4c };
        const expected = f.frame.field544.points.map(p => transformNativeActorPoint(p, 256, null, rotation).map(s16));
        run(f); equal(f.frame.field544.points, expected);
      }
    }
  });

  await test("initial sizing: auxiliary rotation precedes primary without intermediate short stores", () => {
    const f = fixture();
    f.frame.field544.points = [[32767, -32768, 19000], [-22000, 23000, 30000], [100, 200, 300]];
    Object.assign(f.state, { field14: 8192, fielda4: 47, fielda8: -23, fieldac: 19,
      fieldb0: 17, field40: -12, field44: 9, field48: 41, field4c: -7 });
    const expected = f.frame.field544.points.map(p => transformNativeActorPoint(p, 8192,
      { scaleOffsets: [0, 0, 0], auxiliaryRotation: { yaw: 47, roll: -23, pitch: 19, tilt: 17 } },
      { yaw: -12, roll: 9, pitch: 41, tilt: -7 }).map(s16));
    run(f); equal(f.frame.field544.points, expected);
  });

  await test("initial sizing: tilt is a distinct fourth stage, not an angle sum", () => {
    const f = fixture();
    Object.assign(f.state, { field44: 1, field4c: 1 });
    const p = [10, 20, 30];
    const expected = transformNativeActorPoint(p, 256, null, { yaw: 0, pitch: 0, roll: 1, tilt: 1 });
    run(f, 1); equal(f.frame.field544.points[0], expected);
    check(JSON.stringify(expected) !== JSON.stringify(transformNativeActorPoint(p, 256, null,
      { yaw: 0, pitch: 0, roll: 2, tilt: 0 })));
  });

  await test("initial sizing: auxiliary zero gate is short-circuit captured even with zero count", () => {
    for (const count of [0, -1, -0x80000000]) {
      const f = fixture(), log = [];
      f.state.fielda4 = 1;
      for (const key of ["field14", "field8", "fieldc", "field10", "fielda4"]) watch(f.state, key, key, log);
      for (const key of ["fielda8", "fieldac", "fieldb0", "field40", "field3c"]) poison(f.state, key);
      poison(f.node, "field150"); poison(f.frame, "field144"); poison(f.frame, "field544");
      run(f, count); equal(log, ["field14", "field8", "fieldc", "field10", "fielda4"]);
    }
  });

  await test("initial sizing: all-zero auxiliary gate reads yaw, roll, pitch, tilt exactly once", () => {
    const f = fixture(), log = [];
    for (const key of ["fielda4", "fielda8", "fieldac", "fieldb0"]) watch(f.state, key, key, log);
    run(f); equal(log, ["fielda4", "fielda8", "fieldac", "fieldb0"]);
  });

  await test("initial sizing: scale factors are captured once despite coordinate getter mutations", () => {
    const f = fixture();
    Object.defineProperty(f.frame.field544.points[0], "0", { configurable: true,
      get() { Object.assign(f.state, { field14: 0, field8: 900, fieldc: 900, field10: 900 }); return 10; },
      set(value) { Object.defineProperty(this, "0", { configurable: true, writable: true, value }); },
    });
    run(f); equal(f.frame.field544.points, [[10, 20, 30], [-5, -15, -25], [7, 9, 11]]);
  });

  await test("initial sizing: zero auxiliary gate remains disabled after live state changes", () => {
    const f = fixture();
    Object.defineProperty(f.frame.field544.points[0], "0", { configurable: true,
      get() { f.state.fielda4 = 64; poison(f.state, "fielda8"); return 10; },
      set(value) { Object.defineProperty(this, "0", { configurable: true, writable: true, value }); },
    });
    run(f); equal(f.frame.field544.points[0], [10, 20, 30]);
  });

  await test("initial sizing: enabled auxiliary gate rereads all live arguments per active ball", () => {
    const f = fixture(), log = [];
    f.state.fielda4 = 64;
    for (const key of ["fielda4", "fielda8", "fieldac", "fieldb0",
      "field40", "field44", "field48", "field4c"]) watch(f.state, key, key, log);
    run(f, 2);
    const each = ["fieldb0", "fielda8", "fieldac", "fielda4", "field4c", "field44", "field48", "field40"];
    equal(log, ["fielda4", ...each, ...each]);
  });

  await test("initial sizing: point pointer rereads X/Y/Z then rereads after radius store", () => {
    const f = fixture(), log = [];
    const headers = [1, 2, 3, 4].map(v => ({ points: [[10 * v, 20 * v, 30 * v]] }));
    let reads = 0;
    Object.defineProperty(f.frame, "field544", { get() { log.push(`header${reads}`); return headers[reads++]; } });
    watch(f.frame.field144, "0", "radius", log);
    run(f, 1);
    equal(log, ["header0", "header1", "header2", "radius=10", "header3"]);
    equal(headers[3].points[0], [10, 40, 90]); equal(headers[0].points[0], [10, 20, 30]);
  });

  await test("initial sizing: captured output row survives pointer swaps during X store", () => {
    const f = fixture(), output = f.frame.field544.points[0];
    const replacement = { points: [[999, 999, 999]] };
    let x = output[0];
    Object.defineProperty(output, "0", { get() { return x; }, set(v) { x = v; f.frame.field544 = replacement; } });
    run(f, 1); equal(output, [10, 20, 30]); equal(replacement.points[0], [999, 999, 999]);
  });

  await test("initial sizing: native size load/store order and single-read diameter sum", () => {
    const f = fixture(), log = [];
    f.node.field184.field323c = 1; f.state.field3c = 0;
    watch(f.node.field9218, "0", "offset", log);
    watch(f.node.field188, "0", "diameter", log);
    watch(f.state, "field3c", "scale", log);
    watch(f.node, "field184", "own params", log);
    watch(f.node.field184, "field323c", "small", log); log.length = 0;
    watch(f.frame.field144, "0", "radius", log);
    for (const axis of [0, 1, 2]) watch(f.frame.field544.points[0], axis, `p${axis}`, log);
    run(f, 1);
    equal(log, ["p0", "p1", "p2", "offset", "diameter", "scale", "own params", "small",
      "radius=1", "p0=10", "p1=20", "p2=30"]);
  });

  await test("initial sizing: small-ball promotion uses positive wrapped diameter sum and own flag", () => {
    for (const [diameter, offset, scale, flag, expected] of [
      [1, 0, 1, 1, 1], [1, 0, 1, 0, 0], [1, 0, -512, -7, 1],
      [-1, 0, 1, 1, -1], [0, 0, 1, 1, 0], [0x7fffffff, 1, 1, 1, 0],
      [100, 0, 256, 1, 50],
    ]) {
      const f = fixture(); f.node.field188[0] = diameter; f.node.field9218[0] = offset;
      f.state.field3c = scale; f.node.field184.field323c = flag;
      poison(f.node, "fieldc"); run(f, 1); equal(f.frame.field144[0], expected);
    }
  });

  await test("initial sizing: live scale and own small flag reread on each active ball", () => {
    const f = fixture(); f.node.field188 = [1, 1, 1]; f.state.field3c = 0;
    let reads = 0;
    Object.defineProperty(f.node, "field184", { get() { return { field323c: reads++ % 2 }; } });
    run(f); equal(f.frame.field144, [0, 1, 0]); equal(reads, 3);
  });

  await test("initial sizing: inactivity sentinel retains previous active scratch Z, not destination", () => {
    const f = fixture(1); f.node.field9cc = [0, -5];
    poison(f.frame, "initialScratchZ");
    run(f); equal(f.frame.field144, [10, 0, 0]);
    equal(f.frame.field544.points, [[10, 20, 30], [0x5000, 0x5000, 30], [0x5000, 0x5000, 30]]);
  });

  await test("initial sizing: leading inactivity consumes explicit scratch seed once and wraps", () => {
    const f = fixture(0); f.node.field9cc = [0, -1, 0];
    let reads = 0;
    Object.defineProperty(f.frame, "initialScratchZ", { get() { reads++; return 0x12345678; } });
    for (const key of ["field188", "field9218", "field184"]) poison(f.node, key);
    for (const key of ["field40", "field3c"]) poison(f.state, key);
    run(f); equal(reads, 1); equal(f.frame.field144, [0, 0, 0]);
    equal(f.frame.field544.points, Array.from({ length: 3 }, () => [0x5000, 0x5000, 0x5678]));
  });

  await test("initial sizing: active added ball replaces prior incoming scratch for following inactivity", () => {
    const f = fixture(0); f.node.field9cc = [0, 1, 0]; f.frame.initialScratchZ = -7;
    run(f); equal(f.frame.field144, [0, 20, 0]);
    equal(f.frame.field544.points, [[0x5000, 0x5000, -7], [-5, -15, -25], [0x5000, 0x5000, -25]]);
  });

  await test("initial sizing: missing scratch seed fails after radius and XY stores, never guesses old Z", () => {
    const f = fixture(0); f.node.field9cc = [0];
    throws(() => run(f, 1), "initialScratchZ");
    equal(f.frame.field144, [0, 99, 99]);
    equal(f.frame.field544.points[0], [0x5000, 0x5000, 30]);
  });

  await test("initial sizing: captured outer count is independent from live changing base count", () => {
    const f = fixture(), counts = [3, 0, 3]; let reads = 0;
    Object.defineProperty(f.node, "field150", { get() { return counts[reads++]; } });
    f.node.field9cc = [123, 0];
    run(f); equal(reads, 3); equal(f.frame.field144, [10, 0, 30]);
    equal(f.frame.field544.points[1], [0x5000, 0x5000, 30]);
  });

  await test("initial sizing: count captures output prefix and skips unused activity and tails", () => {
    const f = fixture(1000); poison(f.node, "field9cc");
    poison(f.node.field188, "1"); poison(f.frame.field544.points, "1");
    run(f, 1); equal(f.frame.field144, [10, 99, 99]);
  });

  await test("initial sizing: embedded radii pointer is captured once, slots written live", () => {
    const f = fixture(), radii = f.frame.field144; let reads = 0;
    Object.defineProperty(f.frame, "field144", { get() { reads++; return radii; } });
    run(f); equal(reads, 1); equal(radii, [10, 20, 30]);
  });

  await test("initial sizing: no prevalidation of unused rotations or later size operands", () => {
    const f = fixture(); poison(f.frame.field544, "rotations");
    f.node.field188[1] = NaN;
    throws(() => run(f), "diameter");
    equal(f.frame.field144, [10, 99, 99]);
    equal(f.frame.field544.points[0], [10, 20, 30]);
  });

  await test("initial sizing: destination failure preserves earlier radius and X stores", () => {
    const f = fixture(); const source = f.frame.field544, output = { points: [[0]] };
    let reads = 0;
    Object.defineProperty(f.frame, "field544", { get() { return ++reads <= 3 ? source : output; } });
    throws(() => run(f, 1), "point[1]");
    equal(f.frame.field144[0], 10); equal(output.points[0], [10]);
  });

  await test("initial sizing: radius store failure prevents output header reread and XYZ stores", () => {
    const f = fixture(), header = f.frame.field544; let reads = 0;
    f.frame.field144 = [];
    Object.defineProperty(f.frame, "field544", { get() { reads++; return header; } });
    throws(() => run(f, 1), "field144[0]"); equal(reads, 3);
    equal(header.points[0], [10, 20, 30]);
  });

  await test("initial sizing: output header error occurs only after radius write", () => {
    const f = fixture(), header = f.frame.field544; let reads = 0;
    Object.defineProperty(f.frame, "field544", { get() { return ++reads <= 3 ? header : null; } });
    throws(() => run(f, 1), "field544"); equal(f.frame.field144[0], 10);
  });

  await test("initial sizing: unsupported coordinate/angle fails without current ball output writes", () => {
    for (const invalid of [NaN, 32768, -32769, 0.5]) {
      const f = fixture(); f.frame.field544.points[0][0] = invalid;
      throws(() => run(f, 1), "signed-short coordinate"); equal(f.frame.field144[0], 99);
    }
    const f = fixture(); f.state.field40 = 129;
    throws(() => run(f, 1), "Actor rotation"); equal(f.frame.field144[0], 99);
  });

  await test("initial sizing: explicit count and synchronous receiver are mandatory", () => {
    for (const count of [undefined, NaN, 1.5, 0x80000000]) {
      const f = fixture();
      throws(() => f.helper.apply("key", f.state, f.frame, count), "explicit captured count");
      equal(f.calls, []);
    }
    const f = fixture(); f.world.getRawFrameNode = () => Promise.resolve(f.node);
    throws(() => run(f), "synchronous");
    f.world.getRawFrameNode = () => null; throws(() => run(f), "receiver");
    delete f.world.getRawFrameNode; throws(() => run(f), "getRawFrameNode");
  });

  await test("initial sizing: typed-array point/radius/diameter views preserve signed short stores", () => {
    const f = fixture();
    f.frame.field544.points = f.frame.field544.points.map(row => new Int16Array(row));
    f.frame.field144 = new Int16Array([99, 99, 99]);
    f.node.field188 = new Int32Array([65536, -65538, 131074]);
    f.node.field9218 = new Int32Array([0, 0, 0]);
    run(f); equal(Array.from(f.frame.field144), [-32768, 32767, 1]);
    equal(Array.from(f.frame.field544.points[1]), [-5, -15, -25]);
  });

  await test("initial sizing: repeated explicit calls compound points, not persistent base diameters", () => {
    const f = fixture(); f.state.field14 = 512;
    run(f); run(f);
    equal(f.frame.field544.points[0], [40, 80, 120]); equal(f.frame.field144, [10, 20, 30]);
    equal(f.node.field188, [20, 40, 60]); equal(f.calls, ["live-key", "live-key"]);
  });
}
