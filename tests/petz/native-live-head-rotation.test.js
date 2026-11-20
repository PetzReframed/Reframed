import { prepareNativeLiveHeadRotationModel, rotateNativeHeadPointStorage } from "/petz/native-live-head-rotation.js";
import { prepareBodyModel } from "/petz/texture-body.js";

const i16 = value => Number(BigInt.asIntN(16, BigInt(value)));
const trig = angle => [Math.cos(angle * Math.PI / 128), Math.sin(angle * Math.PI / 128)]
  .map(value => BigInt(Math.sign(value) * Math.floor(Math.abs(value) * 256 + 0.5)));
function pointOracle(point, angles, pivot) {
  const result = point.map((value, axis) => BigInt(value - pivot[axis]));
  for (const [angle, first, second] of [[angles[2], 0, 1], [angles[1], 1, 2], [angles[0], 0, 2]]) {
    if (angle === 0) continue;
    const [cos, sin] = trig(angle), a = result[first], b = result[second];
    result[first] = BigInt.asIntN(32, cos * a + sin * b) >> 8n;
    result[second] = BigInt.asIntN(32, cos * b - sin * a) >> 8n;
  }
  return result.map((value, axis) => i16(value + BigInt(pivot[axis])));
}
function membersOf(base) {
  return base.headRotation.balls.filter(ball => ball < base.balls.length &&
    (ball < base.baseBallCount || base.balls[ball].addGroup === 0));
}
function oracle(base, rotations) {
  const members = new Set(membersOf(base));
  return base.frames.map((frame, index) => frame.map((point, ball) => members.has(ball)
    ? pointOracle(point, rotations[index], frame[base.headRotation.pivot]) : [...point]));
}
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function fixture() {
  const frame = [[-32768, 32767, -1], [32767, -32768, 32767], [123, -321, 99],
    [-19999, 12345, -32768], [301, -401, 503], [23, -45, 67]];
  return {
    baseBallCount: 3, balls: [{}, {}, {}, { addGroup: 0 }, { addGroup: 7 }, { addGroup: -1 }],
    attachments: { balls: [{}, {}, {}, {}] },
    headRotation: { pivot: 1, balls: [6, 5, 4, 3, 1, 0] },
    frames: [frame, frame.map(point => point.map(value => i16(-value)))],
    frameRotations: [frame.map(() => [-128, 127, 37]), frame.map(() => [1, -2, 3])],
    frameRadii: [frame.map(() => 13), frame.map(() => 23)],
    rawFrames: [frame.slice(0, 3)], marker: { retained: true },
  };
}
function expectError(assert, run) {
  let error;
  try { run(); } catch (cause) { error = cause; }
  assert(error instanceof Error, "Malformed explicit inputs must fail rather than fall back");
}

export default async function runNativeLiveHeadRotationTests(test, equal, assert) {
  await test("live head signed oracle covers every native angle and asymmetric short extrema", () => {
    const base = freeze(fixture()), before = JSON.stringify(base);
    for (let angle = -128; angle <= 128; angle++) {
      const rotations = freeze([[angle, 128 - Math.abs(angle), -angle], [-angle, angle, 37]]);
      const result = prepareNativeLiveHeadRotationModel(base, rotations);
      equal(result.frames, oracle(base, rotations));
      equal(result.headRotationBalls, [3, 1, 0]);
      equal(result.headRotationStats, { pivot: 1, balls: 3 });
      equal(result.headRotationFrames, rotations);
      assert(result.headRotationFrames !== rotations &&
        result.headRotationFrames.every((row, index) => row !== rotations[index]), "Owned angle snapshots");
      assert(result.frames !== base.frames && result.frames.every((frame, index) =>
        frame !== base.frames[index] && frame.every((point, ball) => point !== base.frames[index][ball])),
      "Owned points even for unselected and inactive balls");
      for (const name of ["balls", "attachments", "headRotation", "frameRotations", "frameRadii", "rawFrames", "marker"]) {
        assert(result[name] === base[name], `${name} stays unchanged`);
      }
    }
    equal(JSON.stringify(base), before);
  });
  await test("live head keeps zero, independent axes and noncommuting rotation order", () => {
    const base = freeze(fixture());
    for (const angles of [[0, 0, 0], [64, 0, 0], [0, 64, 0], [0, 0, 64],
      [-128, 128, -128], [17, -31, 53], [-1, 1, -1]]) {
      const rotations = base.frames.map(() => angles);
      equal(prepareNativeLiveHeadRotationModel(base, rotations).frames, oracle(base, rotations));
    }
    equal(prepareNativeLiveHeadRotationModel(base, [[0, 0, 0], [0, 0, 0]]).frames, base.frames);
    const point = [100, 200, 300], destination = [0, 0, 0], angles = [64, 64, 64];
    rotateNativeHeadPointStorage({
      getPoint: () => point, getPivot: () => [0, 0, 0],
      getAngle: axis => angles[axis], getDestination: () => destination,
    });
    equal(destination, [100, 300, -200]);
  });
  await test("live head excludes uninstantiated and nonzero-group additions without reordering membership", () => {
    const base = fixture(), angles = base.frames.map(() => [31, -12, 7]);
    const result = prepareNativeLiveHeadRotationModel(base, angles);
    equal(result.headRotationBalls, [3, 1, 0]);
    for (let frame = 0; frame < base.frames.length; frame++) {
      for (const ball of [2, 4, 5]) equal(result.frames[frame][ball], base.frames[frame][ball]);
      equal(result.frames[frame][1], base.frames[frame][1]);
    }
    base.headRotation.balls = [];
    equal(prepareNativeLiveHeadRotationModel(base, angles).frames, base.frames);
    base.headRotation.balls = [0, 3, 6];
    base.balls = base.balls.slice(0, 3);
    base.frames = base.frames.map(frame => frame.slice(0, 3));
    equal(prepareNativeLiveHeadRotationModel(base, angles).headRotationBalls, [0]);
  });
  await test("head point-storage snapshots source, retains pivot and rereads destination after angles", () => {
    const events = [], previous = [10, 20, 30], pivot = [1, 2, 3], next = [999, 999, 999];
    let destination = previous;
    const output = new Proxy(next, { set(target, key, value) {
      events.push(["write", key, value]); target[key] = value; return true;
    } });
    rotateNativeHeadPointStorage({
      getPoint() { events.push("source"); return previous; },
      getPivot() { events.push("pivot"); return pivot; },
      getAngle(axis) { events.push(["angle", axis]); destination = output; return 0; },
      getDestination() { events.push("destination"); return destination; },
    });
    equal(events, ["source", "pivot", ["angle", 2], ["angle", 1], ["angle", 0],
      "destination", ["write", "0", 10], ["write", "1", 20], ["write", "2", 30]]);
    equal(previous, [10, 20, 30]); equal(next, previous);
  });
  await test("head point-storage sign extends inputs and wraps only final short writes", () => {
    const point = [-32768, -32768, -32768], pivot = [32767, 32767, 32767];
    for (const angles of [[32, 32, 32], [64, 0, 0], [128, -128, 128], [-17, 43, -73]]) {
      const destination = [0, 0, 0];
      rotateNativeHeadPointStorage({
        getPoint: () => point, getPivot: () => pivot, getAngle: axis => angles[axis],
        getDestination: () => destination,
      });
      equal(destination, pointOracle(point, angles, pivot));
    }
    const destination = [0, 0, 0];
    rotateNativeHeadPointStorage({
      getPoint: () => [-1, -101, 101], getPivot: () => [0, 0, 0],
      getAngle: axis => axis === 2 ? 1 : 0, getDestination: () => destination,
    });
    equal(destination, [-4, -101, 101]);
  });
  await test("live head rejects malformed angles, membership and short frames even for zero angles", () => {
    const valid = freeze(fixture()), angles = [[0, 0, 0], [0, 0, 0]], before = JSON.stringify(valid);
    for (const rotation of [null, [], new Array(2), [[0, 0, 0]], [[0, 0, 0], new Array(3)],
      [[0, 0, 0], [0, 0, 129]], [[0, 0, 0], [-129, 0, 0]],
      [[0, 0, 0], [0, 0, 0.5]], [[0, 0, 0], [0, 0, NaN]],
      [[0, 0, 0], [0, 0, "0"]], [[0, 0, 0], new Int16Array(3)]]) {
      expectError(assert, () => prepareNativeLiveHeadRotationModel(valid, rotation));
    }
    for (const headRotation of [null, {}, { pivot: -1, balls: [] }, { pivot: 3, balls: [] },
      { pivot: 1.5, balls: [] }, { pivot: 1, balls: [0, 0] }, { pivot: 1, balls: [7] },
      { pivot: 1, balls: [-1] }, { pivot: 1, balls: [0.5] }, { pivot: 1, balls: new Array(1) }]) {
      expectError(assert, () => prepareNativeLiveHeadRotationModel({ ...valid, headRotation }, angles));
    }
    for (const value of [-32769, 32768, 1.5, NaN, Infinity, "0", null, undefined]) {
      const base = fixture(); base.frames[0][4][0] = value;
      expectError(assert, () => prepareNativeLiveHeadRotationModel(base, angles));
    }
    for (const frames of [[], new Array(2), [valid.frames[0].slice(1), valid.frames[1]],
      [new Array(valid.balls.length), valid.frames[1]]]) {
      expectError(assert, () => prepareNativeLiveHeadRotationModel({ ...valid, frames }, angles));
    }
    equal(JSON.stringify(valid), before);
  });
  await test("head storage boundary requires real reached data and no rotations or tail records", () => {
    for (const missing of ["getPoint", "getPivot", "getAngle", "getDestination"]) {
      const storage = { getPoint: () => [0, 0, 0], getPivot: () => [0, 0, 0],
        getAngle: () => 0, getDestination: () => [0, 0, 0] };
      delete storage[missing];
      expectError(assert, () => rotateNativeHeadPointStorage(storage));
    }
    const storage = { getPoint: () => [0, 32768, 0], getPivot: () => [0, 0, 0],
      getAngle: () => 0, getDestination: () => { throw Error("unreached destination"); } };
    expectError(assert, () => rotateNativeHeadPointStorage(storage));
    const base = fixture();
    delete base.frameRotations; delete base.frameRadii; delete base.rawFrames;
    equal(prepareNativeLiveHeadRotationModel(base, [[17, 3, 2], [-7, 5, 9]]).frames,
      oracle(base, [[17, 3, 2], [-7, 5, 9]]));
  });
  for (const species of ["cat", "dog"]) {
    await test(`original ${species} live head uses neck key across all frames after Move and projection`, async () => {
      const catalogResponse = await fetch("/api/catalog");
      assert(catalogResponse.ok, "Original catalog available");
      const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
      assert(breed, "Original breed available");
      for (const animation of [0, 1]) {
        const response = await fetch(`/api/texture-model/${breed.id}?animation=${animation}&seed=1234`);
        assert(response.ok, "Original model available");
        const source = await response.json(), before = JSON.stringify(source);
        equal(source.headRotation.pivot, species === "cat" ? 36 : 54);
        assert(source.headRotation.pivot !== source.head.pivot, "Neck is not the enlargement pivot");
        for (const attachments of [false, true]) {
          const base = freeze(prepareBodyModel(source, { attachments, moves: true, projections: true }));
          const snapshot = JSON.stringify(base);
          for (const profile of [[0, 0, 0], [128, -128, 128], [17, -31, 53], [-64, 64, -64]]) {
            const rotations = base.frames.map((_, frame) => profile.map(angle => frame % 2 ? -angle : angle));
            const result = prepareNativeLiveHeadRotationModel(base, rotations);
            equal(result.frames, oracle(base, rotations));
            equal(result.headRotationBalls, membersOf(base));
            equal(result.headRotationStats, { pivot: base.headRotation.pivot, balls: membersOf(base).length });
            assert(result.frameRotations === base.frameRotations, "Raw rotation bytes are untouched");
            equal(result.headRotationFrames, rotations);
          }
          equal(JSON.stringify(base), snapshot);
        }
        equal(JSON.stringify(source), before);
      }
    });
  }
}
