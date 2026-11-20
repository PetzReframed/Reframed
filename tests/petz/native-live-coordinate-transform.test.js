import { prepareNativeLiveCoordinateTransform } from "/petz/native-live-coordinate-transform.js";
import { createNativeInitialFrameSizing } from "/petz/native-initial-frame-sizing.js";
import { prepareBodyModel } from "/petz/texture-body.js";

const signed = value => BigInt.asIntN(32, value);
const short = value => Number(BigInt.asIntN(16, BigInt(value)));
const zero = () => ({ yaw: 0, pitch: 0, roll: 0, tilt: 0 });

// Independent legacy oracle: BigInt overflow and arithmetic shifts, with no
// production transform, angle-table, rotation or sizing helper calls.
function rotate(point, angles) {
  const xyz = point.map(BigInt);
  for (const [a, b, angle] of [[0, 2, angles.yaw], [0, 1, angles.pitch],
    [1, 2, angles.roll], [1, 2, angles.tilt]]) {
    if (angle === 0) continue;
    const radians = angle * Math.PI / 128;
    const round = value => BigInt(Math.sign(value) * Math.floor(Math.abs(value) + 0.5));
    const c = round(Math.cos(radians) * 256), s = round(Math.sin(radians) * 256);
    const x = xyz[a], y = xyz[b];
    xyz[a] = signed(c * x + s * y) >> 8n;
    xyz[b] = signed(c * y - s * x) >> 8n;
  }
  return xyz.map(Number);
}
function oracle(base, pointScale = 256, actorRotations = null, coordinateTransforms = null) {
  return base.frames.map((points, frame) => points.map((point, ball) => {
    if (ball >= base.baseBallCount && base.balls[ball].addGroup !== 0) return [20480, 20480, 20480];
    const transform = coordinateTransforms?.[frame];
    let result = point.map((value, axis) => Number(signed(BigInt(value) *
      signed(BigInt(pointScale) + BigInt(transform?.scaleOffsets[axis] ?? 0))) >> 8n));
    if (transform) result = rotate(result, transform.auxiliaryRotation);
    if (actorRotations) result = rotate(result, actorRotations[frame]);
    return result.map(short);
  }));
}
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function fixture() {
  return {
    baseBallCount: 2,
    balls: [{ radius: 9 }, { radius: 11 }, { addGroup: 0, radius: 7 },
      { addGroup: -1, radius: 0 }, { addGroup: 8, radius: 0 }],
    frames: [
      [[32767, -32768, 19001], [-22001, 23003, 30007], [-1, -3, -5], [4, 5, 6], [7, 8, 9]],
      [[101, -303, 707], [12345, -23456, 31001], [20480, 20480, 20480], [1, 2, 3], [4, 5, 6]],
    ],
    frameRotations: [[[1, 2, 3]], [[4, 5, 6]]], frameFlags: [17, 255],
    frameRadii: [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]], metadata: { untouched: true },
  };
}

export default async function runNativeLiveCoordinateTransformTests(test, equal, assert) {
  const check = assert ?? ((value, message) => equal(Boolean(value), true, message));
  const throws = work => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    check(error instanceof Error, "Reject malformed explicit coordinate input");
  };
  await test("live coordinates default 256/null, independent output and untouched source metadata", () => {
    const base = freeze(fixture()), before = JSON.stringify(base);
    const actual = prepareNativeLiveCoordinateTransform(base);
    equal(actual, oracle(base));
    equal(actual, prepareNativeLiveCoordinateTransform(base,
      { pointScale: 256, actorRotations: null, coordinateTransforms: null }));
    equal(actual[0][2], [-1, -3, -5], "Active added ball transforms");
    equal(actual[0][3], [20480, 20480, 20480], "Negative group remains inactive");
    check(actual !== base.frames && actual[0] !== base.frames[0] && actual[0][0] !== base.frames[0][0],
      "Own every output array");
    actual[0][0][0] = 0; actual[0][3][0] = 0;
    equal(actual[0][4], [20480, 20480, 20480], "Independent inactive sentinels");
    equal(JSON.stringify(base), before, "Input frames, radii, raw rotations, flags and metadata unchanged");
    const bare = { baseBallCount: 1, balls: [{}], frames: [[[1, 2, 3]]] };
    for (const key of ["frameRotations", "frameRadii", "sizing", "actorStateFrames", "trailingBytes"]) {
      Object.defineProperty(bare, key, { get() { throw new Error(`Must not read ${key}`); } });
    }
    equal(prepareNativeLiveCoordinateTransform(bare), [[[1, 2, 3]]]);
  });
  await test("live coordinates signed scale offsets, product overflow, arithmetic shifts and final short wraps", () => {
    const base = freeze(fixture());
    for (const pointScale of [-2147483648, -65537, -512, -1, 0, 1, 127, 256, 8192, 2147483647]) {
      for (const offsets of [[0, 0, 0], [1, 17, -2147483136], [2147483647, -2147483648, -513]]) {
        const coordinateTransforms = freeze(base.frames.map(() => ({ scaleOffsets: [...offsets], auxiliaryRotation: zero() })));
        equal(prepareNativeLiveCoordinateTransform(base, { pointScale, coordinateTransforms }),
          oracle(base, pointScale, null, coordinateTransforms));
      }
    }
    equal(prepareNativeLiveCoordinateTransform(base, { pointScale: 127 })[0][2], [-1, -2, -3],
      "Negative fractions shift down, not toward zero");
  });
  await test("live coordinates auxiliary before primary; yaw XZ, pitch XY, roll YZ, separate tilt YZ", () => {
    const base = freeze(fixture());
    for (const axis of ["yaw", "pitch", "roll", "tilt"]) for (const angle of [-128, -65, -1, 0, 1, 64, 127, 128]) {
      const actorRotations = freeze(base.frames.map(() => ({ ...zero(), [axis]: angle })));
      equal(prepareNativeLiveCoordinateTransform(base, { actorRotations }), oracle(base, 256, actorRotations));
      const coordinateTransforms = freeze(actorRotations.map(auxiliaryRotation =>
        ({ scaleOffsets: [0, 0, 0], auxiliaryRotation })));
      equal(prepareNativeLiveCoordinateTransform(base, { coordinateTransforms }),
        oracle(base, 256, null, coordinateTransforms));
    }
    const actorRotations = freeze(base.frames.map(() => ({ yaw: -12, pitch: 41, roll: 9, tilt: -7 })));
    const coordinateTransforms = freeze(base.frames.map(() =>
      ({ scaleOffsets: [1, -3, 17], auxiliaryRotation: { yaw: 47, pitch: 19, roll: -23, tilt: 17 } })));
    const options = freeze({ pointScale: 8192, actorRotations, coordinateTransforms }), before = JSON.stringify(options);
    const expected = oracle(base, 8192, actorRotations, coordinateTransforms);
    equal(prepareNativeLiveCoordinateTransform(base, options), expected);
    const reversed = oracle(base, 8192, coordinateTransforms.map(row => row.auxiliaryRotation),
      coordinateTransforms.map((row, frame) => ({ ...row, auxiliaryRotation: actorRotations[frame] })));
    check(JSON.stringify(reversed) !== JSON.stringify(expected), "Rotation-order witness");
    const point = base.frames[0][0].map((value, axis) => Number(signed(BigInt(value) *
      BigInt(8192 + coordinateTransforms[0].scaleOffsets[axis])) >> 8n));
    const narrowed = rotate(rotate(point, coordinateTransforms[0].auxiliaryRotation).map(short), actorRotations[0]).map(short);
    check(JSON.stringify(narrowed) !== JSON.stringify(expected[0][0]), "No short store between rotations");
    equal(JSON.stringify(options), before, "Caller transform arrays remain immutable");
    const small = { baseBallCount: 1, balls: [{}], frames: [[[10, 20, 30]]] };
    const separate = prepareNativeLiveCoordinateTransform(small,
      { actorRotations: [{ ...zero(), roll: 1, tilt: 1 }] });
    const combined = prepareNativeLiveCoordinateTransform(small,
      { actorRotations: [{ ...zero(), roll: 2 }] });
    check(JSON.stringify(separate) !== JSON.stringify(combined), "Tilt must not be added to roll");
  });
  await test("live coordinates active output matches verified initial-frame-sizing kernel without changing radii", () => {
    const base = freeze(fixture());
    const actorRotations = base.frames.map(() => ({ yaw: -12, pitch: 41, roll: 9, tilt: -7 }));
    const coordinateTransforms = base.frames.map(() =>
      ({ scaleOffsets: [1, -3, 17], auxiliaryRotation: { yaw: 47, pitch: 19, roll: -23, tilt: 17 } }));
    for (const pointScale of [-2147483648, -1, 0, 256, 8192, 2147483647]) {
      const actual = prepareNativeLiveCoordinateTransform(base, { pointScale, actorRotations, coordinateTransforms });
      for (let frame = 0; frame < base.frames.length; frame++) {
        const node = { field150: 2, field9cc: [1, 0, 0], field188: [18, 22, 14, 0, 0],
          field9218: [0, 0, 0, 0, 0], field184: { field323c: 0 } };
        const state = { field14: pointScale, field8: 1, fieldc: -3, field10: 17, field3c: 256,
          fielda4: 47, fieldac: 19, fielda8: -23, fieldb0: 17,
          field40: -12, field48: 41, field44: 9, field4c: -7 };
        const scratch = { field544: { points: base.frames[frame].map(point => [...point]) },
          field144: [99, 99, 99, 99, 99] };
        createNativeInitialFrameSizing({}, { getRawFrameNode: () => node }).apply("fixture", state, scratch, 5);
        equal(actual[frame].slice(0, 3), scratch.field544.points.slice(0, 3), "Active kernel coordinate equivalence");
        equal(actual[frame].slice(3), [[20480, 20480, 20480], [20480, 20480, 20480]],
          "Live inactive sentinel deliberately does not invent native scratch Z");
      }
    }
  });
  await test("live coordinates reject holes, invalid signed ranges and unresolved rotations without mutation", () => {
    const base = freeze(fixture()), before = JSON.stringify(base);
    for (const source of [null, { ...base, baseBallCount: 0 }, { ...base, frames: [] },
      { ...base, frames: [new Array(5)] }, { ...base, frames: [[[32768, 0, 0]]] },
      { ...base, balls: [...base.balls.slice(0, 4), { addGroup: 0.5 }] }]) {
      throws(() => prepareNativeLiveCoordinateTransform(source));
    }
    for (const options of [
      { pointScale: null }, { pointScale: 1.5 }, { pointScale: 2147483648 },
      { actorRotations: [] }, { actorRotations: new Array(2) },
      { actorRotations: [{ ...zero(), tilt: "auto" }, zero()] },
      { actorRotations: [{ ...zero(), yaw: 129 }, zero()] },
      { coordinateTransforms: [null, null] },
      { coordinateTransforms: base.frames.map(() => ({ scaleOffsets: [0, 0, 2147483648], auxiliaryRotation: zero() })) },
    ]) throws(() => prepareNativeLiveCoordinateTransform(base, options));
    equal(JSON.stringify(base), before);
  });

  const read = async url => {
    const response = await fetch(url);
    check(response.ok, `HTTP ${response.status}: ${url}`);
    return response.json();
  };
  let catalog;
  for (const species of ["cat", "dog"]) await test(`live coordinates original ${species}: ages, actual anatomy, default scale and explicit rotations`, async () => {
    catalog ??= await read("/api/catalog");
    const breed = catalog.breeds.find(row => row.species === species);
    check(breed, "Original breed available");
    const ageScales = await read(`/api/age-anatomy/${breed.id}`);
    for (const animation of [0, 1]) {
      const source = freeze({ ...await read(`/api/texture-model/${breed.id}?animation=${animation}`), ageScales });
      const before = JSON.stringify(source);
      for (const age of [0, 1, 20, 50, 100]) {
        const flags = { attachments: true, projections: true, moves: true, head: true, extensions: true,
          legs: true, ears: true, feet: true, sizes: true };
        const geometry = prepareBodyModel(source, { ...flags, scales: false });
        const scaled = prepareBodyModel(source, { ...flags, scales: true, age });
        equal(prepareNativeLiveCoordinateTransform(geometry, { pointScale: scaled.scaleStats.points }),
          oracle(geometry, scaled.scaleStats.points));
        equal(scaled.frames, oracle(geometry, scaled.scaleStats.points), "Real live scale path matches independent oracle");
        const actorRotations = geometry.frames.map((_, frame) =>
          ({ yaw: frame % 129 - 64, pitch: 17, roll: -9, tilt: 3 }));
        const coordinateTransforms = geometry.frames.map(() =>
          ({ scaleOffsets: [-128, 17, 256], auxiliaryRotation: { yaw: -23, pitch: 11, roll: 7, tilt: -5 } }));
        for (const scales of [false, true]) {
          const prepared = prepareBodyModel(source,
            { ...flags, scales, age: scales ? age : null, actorRotations, coordinateTransforms });
          const pointScale = scales ? scaled.scaleStats.points : 256;
          equal(prepared.frames, oracle(geometry, pointScale, actorRotations, coordinateTransforms));
          equal(prepareNativeLiveCoordinateTransform(freeze(geometry), { pointScale,
            actorRotations: freeze(actorRotations), coordinateTransforms: freeze(coordinateTransforms) }), prepared.frames);
          equal(prepared.frameRotations, geometry.frameRotations, "Raw rotations never rewritten");
          equal(prepared.frameFlags, geometry.frameFlags, "Frame flags never rewritten");
          equal(prepared.frameRadii, (scales ? scaled : geometry).frameRadii, "Coordinate transforms do not change radii");
        }
      }
      equal(JSON.stringify(source), before, "Original breed remains immutable");
    }
  });
}
