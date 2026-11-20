import { prepareNativeLiveMoveFrames, prepareNativeLiveBaseProjectFrames,
  prepareNativeLiveAddedProjectFrames } from "/petz/native-live-move-project.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";

const clone = value => structuredClone(value);
const short = value => (value << 16) >> 16;
const synthetic = () => Array.from({ length: 3 }, (_, frame) =>
  Array.from({ length: 67 }, (_, ball) =>
    [ball % 2 ? 32767 : -32768, ball * 131 - 4000 + frame, 2000 - ball * 73]));
const angles = () => Array.from({ length: 3 }, (_, frame) =>
  Array.from({ length: 67 }, (_, ball) =>
    [(ball * 13 + frame * 17) % 256 - 128, (ball * 7) % 256 - 128, (ball * 3) % 256 - 128]));

// Independent copy of the pre-bridge arithmetic, not a call to the rotation
// helper shared by the new bridge and the verified native kernel.
function legacyRotation(offset, rotation) {
  let [x, y, z] = offset;
  const rounded = value => value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5);
  for (const axis of [1, 2, 0]) {
    if (!rotation[axis]) continue;
    const angle = rotation[axis] * Math.PI / 128;
    const c = rounded(Math.cos(angle) * 256), s = rounded(Math.sin(angle) * 256);
    if (axis === 1) [x, z] = [(c * x + s * z) >> 8, (c * z - s * x) >> 8];
    if (axis === 2) [x, y] = [(c * x + s * y) >> 8, (c * y - s * x) >> 8];
    if (axis === 0) [y, z] = [(c * y + s * z) >> 8, (c * z - s * y) >> 8];
  }
  return [x, y, z];
}
function legacyMove(source, rotations, moves) {
  return source.map((frame, index) => {
    const result = clone(frame);
    for (const row of moves) {
      const offset = legacyRotation(row.offset, rotations[index][row.reference]);
      result[row.target] = result[row.target].map((value, axis) => short(value + offset[axis]));
    }
    return result;
  });
}
function legacyProject(source, rules) {
  return source.map(frame => {
    const points = clone(frame);
    for (const { anchor, target, percent } of rules) {
      const origin = points[anchor];
      points[target] = points[target].map((value, axis) =>
        short(origin[axis] + Math.trunc(Math.imul(value - origin[axis], percent) / 100)));
    }
    return points;
  });
}
function exactProject(source, rules) {
  const result = clone(source);
  for (const points of result) for (const { anchor, target, percent } of rules) {
    for (let axis = 0; axis < 3; axis++) {
      const origin = BigInt(points[anchor][axis]), destination = BigInt(points[target][axis]);
      const delta = BigInt.asIntN(32, (destination - origin) * BigInt(percent)) / 100n;
      points[target][axis] = Number(BigInt.asIntN(16, origin + delta));
    }
  }
  return result;
}
const moves = [
  { target: 1, reference: 0, offset: [32767, -32768, 39] },
  { target: 1, reference: 66, offset: [-32768, 32767, -128] },
  { target: 66, reference: 1, offset: [1, -1, 0] },
];
const percentages = [-2147483648, -2147483647, -151, -1, 0, 1, 33, 100, 151, 2147483647];
const rulesFor = percent => [
  { anchor: 0, target: 1, percent }, { anchor: 1, target: 2, percent: 151 },
  { anchor: 2, target: 0, percent: -73 }, { anchor: 1, target: 1, percent },
  { anchor: 66, target: 1, percent: 33 },
];

export default async function runNativeLiveMoveProjectTests(test, equal, assert) {
  const check = assert || ((value, message) => equal(Boolean(value), true, message));
  const rejects = work => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    check(error instanceof Error && /Live native/.test(error.message), error?.message || "Expected explicit validation");
  };
  const owned = (result, source) => check(result !== source && result.every((frame, f) =>
    frame !== source[f] && frame.every((point, p) => point !== source[f][p])), "Owned XYZ arrays");

  for (const species of ["cat", "dog"]) {
    await test(`live ${species} Move actual rotations, sequential short stores and immutable input`, () => {
      const source = synthetic(), rotations = angles(), before = JSON.stringify({ source, rotations, moves });
      const expected = legacyMove(source, rotations, moves);
      const result = prepareNativeLiveMoveFrames(species, source, rotations, moves);
      equal(result, expected); owned(result, source);
      equal(JSON.stringify({ source, rotations, moves }), before);
      equal(prepareNativeLiveMoveFrames(species, source, rotations, moves), result, "No repeated-draw accumulation");
      equal(prepareNativeLiveMoveFrames(species, source, rotations, []), source);
      check(JSON.stringify(result) !== JSON.stringify(legacyMove(source,
        rotations.map(frame => frame.map(() => [0, 0, 0])), moves)), "Reference bytes are actually consumed");
    });
    await test(`live ${species} Project signed boundaries, duplicate rows, self and chained endpoints`, () => {
      const source = synthetic(), before = JSON.stringify(source);
      for (const percent of percentages) {
        const rules = rulesFor(percent), expected = exactProject(source, rules);
        equal(legacyProject(source, rules), expected);
        const result = prepareNativeLiveBaseProjectFrames(species, source, rules);
        equal(result, expected); owned(result, source);
      }
      equal(prepareNativeLiveBaseProjectFrames(species, source, []), source);
      equal(JSON.stringify(source), before);
    });
  }
  await test("live Move fixed quarter-turn oracle, rotation order and signed-short overflow", () => {
    const source = [Array.from({ length: 67 }, () => [0, 0, 0])];
    const rotations = [Array.from({ length: 67 }, () => [0, 0, 0])];
    rotations[0][0] = [64, 64, 64];
    source[0][1] = [32767, -32768, 32767];
    const result = prepareNativeLiveMoveFrames("cat", source, rotations,
      [{ target: 1, reference: 0, offset: [1, 2, 3] }]);
    // XZ [3,2,-1], XY [2,-3,-1], YZ [2,-1,3].
    equal(result[0][1], [-32767, 32767, -32766]);
    rotations[0][0] = [-128, 0, 0];
    equal(prepareNativeLiveMoveFrames("dog", source, rotations,
      [{ target: 0, reference: 0, offset: [-32768, -32768, 32767] }])[0][0], [-32768, -32768, -32767]);
  });
  await test("live Project preserves base/build-added/added order without rebuilding descendants", () => {
    const source = [Array.from({ length: 67 }, () => [0, 0, 0])];
    source[0][1] = [100, 200, 300];
    const baseRules = [{ anchor: 0, target: 1, percent: 50 }];
    const base = prepareNativeLiveBaseProjectFrames("cat", source, baseRules);
    const expanded = base.map(points => [...points, points[1].map(value => value + 10),
      points[1].map(value => value + 20)]);
    const addedRules = [
      { anchor: 0, target: 67, percent: 0 },
      { anchor: 68, target: 1, percent: 50 },
      { anchor: 1, target: 68, percent: 200 },
    ];
    const result = prepareNativeLiveAddedProjectFrames(67, expanded, [...baseRules, ...addedRules]);
    equal(result, exactProject(expanded, addedRules));
    equal(result[0][67], [0, 0, 0]);
    equal(result[0][1], [60, 110, 160]);
    equal(result[0][68], [80, 130, 180], "Child retains pre-late-projection attachment construction");
    equal(expanded[0][67], [60, 110, 160]); owned(result, expanded);
  });
  await test("live added Project supports the bounded 512-ball prefix and point-only frozen input", () => {
    const points = Array.from({ length: 512 }, (_, ball) => Object.freeze([ball, -ball, ball - 300]));
    const source = Object.freeze([Object.freeze(points)]), before = JSON.stringify(source);
    for (const percent of percentages) {
      const rules = [{ anchor: 511, target: 0, percent }, { anchor: 0, target: 511, percent }];
      equal(prepareNativeLiveAddedProjectFrames(67, source, rules), exactProject(source, rules));
    }
    equal(prepareNativeLiveAddedProjectFrames(512, source, rulesFor(33)), source, "No added endpoints");
    equal(JSON.stringify(source), before);
  });
  await test("live Move/Project reject holes, malformed frames, unsafe counts and invalid rows", () => {
    const source = synthetic(), rotations = angles();
    for (const invalid of [[], Array(1), Array(32768), [Array(67)], [source[0].slice(1)],
      [[...source[0].slice(1), [32768, 0, 0]]], [[...source[0].slice(1), [0, 0.5, 0]]]]) {
      rejects(() => prepareNativeLiveMoveFrames("cat", invalid, rotations, []));
      rejects(() => prepareNativeLiveBaseProjectFrames("cat", invalid, []));
      rejects(() => prepareNativeLiveAddedProjectFrames(67, invalid, []));
    }
    rejects(() => prepareNativeLiveMoveFrames("bird", source, rotations, moves));
    rejects(() => prepareNativeLiveBaseProjectFrames("bird", source, []));
    for (const invalid of [null, [], Array(3), [rotations[0]], rotations.map(frame => frame.slice(1)),
      rotations.map(frame => [...frame.slice(1), [128, 0, 0]]),
      rotations.map(frame => [...frame.slice(1), Array(3)])]) {
      rejects(() => prepareNativeLiveMoveFrames("cat", source, invalid, []));
    }
    for (const invalid of [null, Array(1), Array(513), [{ ...moves[0], target: 67 }],
      [{ ...moves[0], reference: -1 }], [{ ...moves[0], offset: [32768, 0, 0] }],
      [{ ...moves[0], offset: Array(3) }]]) {
      rejects(() => prepareNativeLiveMoveFrames("cat", source, rotations, invalid));
    }
    for (const invalid of [null, Array(1), Array(513), [{ anchor: -1, target: 0, percent: 100 }],
      [{ anchor: 0, target: 67, percent: 100 }], [{ anchor: 0, target: 1, percent: 2147483648 }],
      [{ anchor: 0, target: 1, percent: 0.5 }]]) {
      rejects(() => prepareNativeLiveBaseProjectFrames("cat", source, invalid));
      rejects(() => prepareNativeLiveAddedProjectFrames(67, source, invalid));
    }
    for (const count of [0, -1, 68, 513, null, 1.5]) {
      rejects(() => prepareNativeLiveAddedProjectFrames(count, source, []));
    }
    rejects(() => prepareNativeLiveAddedProjectFrames(67, [Array.from({ length: 513 }, () => [0, 0, 0])], []));
  });
  for (const species of ["cat", "dog"]) {
    await test(`original ${species.toUpperCase()}0 all frames: actual Move and both Project stages versus independent oracles`, async () => {
      const catalogResponse = await fetch("/api/catalog");
      check(catalogResponse.ok, "Original catalog available");
      const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
      check(breed, "Original breed available");
      const response = await fetch(`/api/raw-frames/${breed.id}?animation=0`);
      check(response.ok, "Original raw frames available");
      const resource = await response.json();
      equal(resource.ballCount, 67);
      equal(resource.frameOffsets.length, species === "cat" ? 21 : 17);
      equal(resource.sha256, species === "cat" ?
        "de3803529434fa4e054fd3934ffda0bbb8a1da6bd5ef21d9bd029878449bdec1" :
        "dbdb3b30cd845a94f20567c41b36d72b6c1c3d762d37b6964f4aeebaa0392297");
      const bytes = Uint8Array.from(atob(resource.encoded), value => value.charCodeAt(0));
      const decoded = resource.frameOffsets.map(offset => decodeRawBallFrame(bytes, offset, 67));
      const source = decoded.map(frame => frame.points), rotations = decoded.map(frame => frame.rotations);
      const before = JSON.stringify(decoded), beforeBytes = Array.from(bytes);
      const modelResponse = await fetch(`/api/texture-model/${breed.id}?animation=0&seed=1234`);
      check(modelResponse.ok, "Original breed parameters available");
      const model = await modelResponse.json();
      for (const rows of [moves, model.moves]) {
        equal(prepareNativeLiveMoveFrames(species, source, rotations, rows), legacyMove(source, rotations, rows));
      }
      const baseRules = model.projections.filter(row => row.anchor < 67 && row.target < 67);
      for (const rules of [baseRules, ...percentages.map(rulesFor)]) {
        equal(prepareNativeLiveBaseProjectFrames(species, source, rules), exactProject(source, rules));
      }
      const expanded = source.map(points => [...points, [...points[1]], [...points[2]]]);
      for (const percent of percentages) {
        const rules = [{ anchor: 0, target: 67, percent }, { anchor: 67, target: 1, percent: -151 },
          { anchor: 1, target: 68, percent: 2147483647 }];
        equal(prepareNativeLiveAddedProjectFrames(67, expanded, rules), exactProject(expanded, rules));
        equal(legacyProject(expanded, rules), exactProject(expanded, rules));
      }
      equal(JSON.stringify(decoded), before); equal(Array.from(bytes), beforeBytes);
    });
  }
}
