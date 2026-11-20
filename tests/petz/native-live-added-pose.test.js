import { prepareNativeLiveAddedPose } from "/petz/native-live-added-pose.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { prepareBodyModel } from "/petz/texture-body.js";

const short = value => Number(BigInt.asIntN(16, BigInt(value)));
const signed = value => BigInt.asIntN(32, value);
function rotation(offset, angles) {
  const xyz = [...offset];
  // Independent integer oracle for the pre-bridge RotateBallPoint order.
  for (const [a, b, angle] of [[0, 2, angles[1]], [0, 1, angles[2]], [1, 2, angles[0]]]) {
    if (!angle) continue;
    const radians = angle * Math.PI / 128;
    const round = value => BigInt(Math.sign(value) * Math.floor(Math.abs(value) + 0.5));
    const c = round(Math.cos(radians) * 256), s = round(Math.sin(radians) * 256);
    const x = BigInt(xyz[a]), y = BigInt(xyz[b]);
    xyz[a] = Number(signed(c * x + s * y) >> 8n);
    xyz[b] = Number(signed(c * y - s * x) >> 8n);
  }
  return xyz;
}
function project(points, rules) {
  for (const row of rules) {
    points[row.target] = points[row.target].map((value, axis) => {
      const from = BigInt(points[row.anchor][axis]);
      return short(from + signed((BigInt(value) - from) * BigInt(row.percent)) / 100n);
    });
  }
}
function oracle(definitions, geometry, frame, rules = []) {
  const result = structuredClone(frame), base = frame.baseBallCount;
  for (let ball = base; ball < frame.activeCount; ball++) {
    const index = ball - base;
    if (geometry.addedActivity[index] <= 0) {
      result.points[ball] = [20480, 20480, 20480];
      continue;
    }
    const parent = definitions[index].parent;
    const offset = rotation(geometry.offsets[index], result.rotations[parent]);
    result.points[ball] = result.points[parent].map((value, axis) => short(value + offset[axis]));
    result.rotations[ball] = [...result.rotations[parent]];
    result.trailingBytes[ball] = result.trailingBytes[parent];
  }
  project(result.points, rules.filter(row => row.anchor >= base || row.target >= base));
  return result;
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
    definitions: [{ parent: 0 }, { parent: 2 }, { parent: 3 }, { parent: 1 }],
    geometry: { offsets: [[10, -20, 30], [4, -6, 8], [-7, 11, -13], [1, 2, 3]],
      addedActivity: [100, 1, 0, -1] },
    frame: { baseBallCount: 2, activeCount: 6,
      points: [[32760, -32760, 123], [21, -32, 43], [8, 9, 10], [11, 12, 13], [14, 15, 16], [17, 18, 19]],
      rotations: [[16, 32, -8], [-128, 127, 64], [9, 10, 11], [12, 13, 14], [15, 16, 17], [18, 19, 20]],
      trailingBytes: [173, 246, null, null, 219, null],
      headRotation: { pivot: 1, balls: [0, 2, 3], angles: [32, -16, 8] },
      material: { color: 37 }, activeGroups: [0] },
    rules: [{ anchor: 0, target: 1, percent: 25 }, { anchor: 1, target: 2, percent: 150 },
      { anchor: 2, target: 3, percent: -100 }, { anchor: 3, target: 0, percent: 75 }],
  };
}

export default async function runNativeLiveAddedPoseTests(test, equal, assert) {
  await test("live added pose preserves full scratch, metadata and its pre-head stage boundary", () => {
    const f = freeze(fixture()), before = JSON.stringify(f);
    const actual = prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame, f.rules);
    equal(actual, oracle(f.definitions, f.geometry, f.frame, f.rules));
    equal(actual.rotations[4], [15, 16, 17]);
    equal(actual.trailingBytes, [173, 246, 173, 173, 219, null]);
    equal(actual.points[5], [20480, 20480, 20480]);
    equal(actual.points[1], f.frame.points[1]);
    assert(actual.headRotation === f.frame.headRotation && actual.material === f.frame.material, "Metadata retained, not consumed as a head transform");
    assert(actual.points.every((row, i) => row !== f.frame.points[i]) &&
      actual.rotations.every((row, i) => row !== f.frame.rotations[i]), "Own all mutable geometry");
    equal(JSON.stringify(f), before);
  });
  for (const activeCount of [2, 3, 4, 5, 6]) await test(`live added prefix ${activeCount} leaves later slots untouched`, () => {
    const f = fixture(); f.frame.activeCount = activeCount;
    const actual = prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame);
    equal(actual, oracle(f.definitions, f.geometry, f.frame));
    equal(actual.points.slice(activeCount), f.frame.points.slice(activeCount));
    equal(actual.rotations.slice(activeCount), f.frame.rotations.slice(activeCount));
    equal(actual.trailingBytes.slice(activeCount), f.frame.trailingBytes.slice(activeCount));
  });
  await test("live added activity changes retain stale records and require real stale parent provenance", () => {
    const f = fixture();
    f.geometry.addedActivity = [0, 100, 100, 0];
    f.frame.trailingBytes[2] = 211;
    const first = prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame);
    equal(first, oracle(f.definitions, f.geometry, f.frame));
    equal(first.trailingBytes.slice(2, 5), [211, 211, 211]);
    f.geometry.addedActivity = [100, 100, -1, 0];
    equal(prepareNativeLiveAddedPose(f.definitions, f.geometry, first), oracle(f.definitions, f.geometry, first));
    f.geometry.addedActivity[0] = 0; f.frame.trailingBytes[2] = null;
    let error;
    try { prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame); } catch (cause) { error = cause; }
    assert(error instanceof Error, "Cannot invent an inactive parent's missing trailer");
  });
  await test("live added projection pass sees inactive sentinels and does not rebuild chained children", () => {
    const f = fixture();
    const plain = prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame);
    const rules = [{ anchor: 1, target: 2, percent: 0 }, { anchor: 0, target: 4, percent: 50 }];
    const projected = prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame, rules);
    equal(projected, oracle(f.definitions, f.geometry, f.frame, rules));
    equal(projected.points[2], plain.points[1]);
    equal(projected.points[3], plain.points[3]);
    assert(JSON.stringify(projected.points[4]) !== JSON.stringify(plain.points[4]), "Inactive sentinel remains eligible for explicit projection");
    equal(projected.rotations, plain.rotations);
    equal(projected.trailingBytes, plain.trailingBytes);
  });
  for (const percent of [-2147483648, -100, 0, 100, 2147483647]) await test(`live added projections wrap signed multiplication ${percent}`, () => {
    const f = fixture(); f.rules = [{ anchor: 1, target: 3, percent }];
    f.geometry.offsets[0] = [2147483647, -2147483648, 1234567];
    equal(prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame, f.rules),
      oracle(f.definitions, f.geometry, f.frame, f.rules));
  });
  await test("live added rejects incomplete metadata without mutating render inputs", () => {
    for (const change of [
      f => { delete f.frame.trailingBytes; }, f => { f.frame.trailingBytes[0] = null; },
      f => { f.frame.trailingBytes[0] = 256; }, f => { f.frame.trailingBytes = new Array(6); },
      f => { f.frame.rotations[0][0] = 128; }, f => { f.frame.points[0][0] = 32768; },
      f => { f.frame.activeCount = 7; }, f => { f.frame.baseBallCount = 0; },
      f => { f.definitions[0].parent = 2; }, f => { f.geometry.offsets[0][0] = 0.5; },
      f => { f.geometry.addedActivity = [1]; }, f => { f.rules[0].anchor = 6; },
      f => { f.rules[0].percent = 2147483648; },
    ]) {
      const f = fixture(); change(f); freeze(f); const before = JSON.stringify(f);
      let error;
      try { prepareNativeLiveAddedPose(f.definitions, f.geometry, f.frame, f.rules); } catch (cause) { error = cause; }
      assert(error instanceof Error, "Reject malformed present metadata, never silently fall back");
      equal(JSON.stringify(f), before);
    }
  });
  for (const species of ["cat", "dog"]) await test(`original ${species} live anatomy inputs agree with saved independent added-pose oracle`, async () => {
    const catalog = await (await fetch("/api/catalog")).json();
    const breed = catalog.breeds.find(row => row.species === species);
    assert(breed, "Original breed exists");
    for (const animation of [0, 1]) {
      const responses = await Promise.all([
        fetch(`/api/texture-model/${breed.id}?animation=${animation}&seed=1234`),
        fetch(`/api/raw-frames/${breed.id}?animation=${animation}`),
      ]);
      assert(responses.every(response => response.ok), "Original model and raw records available");
      const [model, source] = await Promise.all(responses.map(response => response.json()));
      const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0));
      const before = JSON.stringify(model);
      const prepared = prepareBodyModel(model, { moves: true, head: true, extensions: true, legs: true, ears: true, feet: true });
      const definitions = model.attachments.balls, base = model.baseBallCount, count = base + definitions.length;
      const geometry = { offsets: definitions.map(row => row.offset), addedActivity: definitions.map(row => row.addGroup === 0 ? 100 : 0) };
      assert(prepared.frames.length <= source.frameOffsets.length, "Original frame directory covers live inputs");
      for (let index = 0; index < prepared.frames.length; index++) {
        const raw = decodeRawBallFrame(bytes, source.frameOffsets[index], base);
        equal(raw.rotations, model.frameRotations[index]);
        // Seed stale destination records from actual source records, not guessed
        // rotation bytes. Active copies overwrite them; inactive copies retain them.
        const scratch = {
          baseBallCount: base, activeCount: count,
          points: [...structuredClone(prepared.frames[index]), ...definitions.map((_, i) => [...raw.points[i % base]])],
          rotations: [...structuredClone(model.frameRotations[index]), ...definitions.map((_, i) => [...raw.rotations[i % base]])],
          trailingBytes: [...raw.trailingBytes, ...definitions.map((_, i) => raw.trailingBytes[i % base])],
          headRotation: model.headRotation, balls: [...model.balls, ...definitions],
          lines: [...model.lines, ...model.attachments.lines], attachmentMode: "raw-parent-offsets",
        };
        project(scratch.points, model.projections.filter(row => row.anchor < base && row.target < base));
        freeze(scratch); const snapshot = JSON.stringify(scratch);
        const actual = prepareNativeLiveAddedPose(definitions, geometry, scratch, model.projections);
        equal(actual, oracle(definitions, geometry, scratch, model.projections));
        equal(JSON.stringify(scratch), snapshot);
        equal(actual.headRotation, model.headRotation);
        for (let i = 0; i < definitions.length; i++) {
          const ball = base + i, parent = definitions[i].parent;
          if (geometry.addedActivity[i] > 0) equal(actual.trailingBytes[ball], actual.trailingBytes[parent]);
          else {
            equal(actual.points[ball], [20480, 20480, 20480]);
            equal(actual.rotations[ball], scratch.rotations[ball]);
            equal(actual.trailingBytes[ball], scratch.trailingBytes[ball]);
          }
        }
      }
      equal(JSON.stringify(model), before);
    }
  });
}
