import { prepareNativeLiveFeetFrames } from "/petz/native-live-feet.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";

const pairs = {
  cat: [[23, 19], [23, 20], [23, 21], [22, 16], [22, 17], [22, 18],
    [42, 52], [42, 53], [42, 54], [41, 49], [41, 50], [41, 51]],
  dog: [[37, 33], [37, 34], [37, 35], [13, 9], [13, 10], [13, 11],
    [36, 44], [36, 45], [36, 46], [12, 20], [12, 21], [12, 22]],
};
const profiles = [
  [100, 0], [100, 17], [100, -23], [100, -2147483648], [100, 2147483647],
  [120, 0], [120, 17], [120, -23], [117, 17], [0, 0], [0, 17],
  [-150, -23], [-1, 1], [2147483647, -1], [-2147483648, 1],
  [2147483647, -2147483648], [-2147483648, 2147483647],
];

// Independent pre-bridge texture-body projection, including the caller's guard.
function legacy(species, source, percent, balance) {
  const result = structuredClone(source), effective = (percent - balance) | 0;
  if (percent !== 100) for (const points of result) for (const [anchor, target] of pairs[species]) {
    const origin = points[anchor];
    points[target] = points[target].map((value, axis) => {
      const delta = Math.trunc(Math.imul(value - origin[axis], effective) / 100);
      return ((origin[axis] + delta) << 16) >> 16;
    });
  }
  return result;
}

// A second arithmetic oracle avoids Number multiplication, bitwise casts and Math.imul.
function exact(species, source, percent, balance) {
  const result = structuredClone(source);
  const effective = BigInt.asIntN(32, BigInt(percent) - BigInt(balance));
  if (percent !== 100) for (const points of result) for (const [anchor, target] of pairs[species]) {
    for (let axis = 0; axis < 3; axis++) {
      const origin = BigInt(points[anchor][axis]), value = BigInt(points[target][axis]);
      const delta = BigInt.asIntN(32, (value - origin) * effective) / 100n;
      points[target][axis] = Number(BigInt.asIntN(16, origin + delta));
    }
  }
  return result;
}

const synthetic = () => Array.from({ length: 3 }, (_, frame) =>
  Array.from({ length: 67 }, (_, ball) => [
    ball % 2 ? 32767 : -32768,
    ball * 71 - 1200 + frame,
    frame * 100 - ball * 37,
  ]));

export default async function runNativeLiveFeetTests(test, equal, assert) {
  const check = assert || ((value, message) => equal(Boolean(value), true, message));
  const coverage = { profiles: profiles.length, syntheticFrames: 0, originals: [] };
  for (const species of ["cat", "dog"]) {
    for (const [percent, balance] of profiles) {
      await test(`live ${species} feet exact and legacy projection: ${percent}/${balance}`, () => {
        const source = synthetic(), before = JSON.stringify(source);
        const expected = exact(species, source, percent, balance);
        equal(legacy(species, source, percent, balance), expected, "Legacy math equals exact x86 math");
        const result = prepareNativeLiveFeetFrames(species, source, percent, balance);
        equal(result, expected, "Native kernel bridge equals independent projection");
        equal(JSON.stringify(source), before, "Source remains immutable");
        check(result !== source && result.every((frame, i) => frame !== source[i] &&
          frame.every((point, j) => point !== source[i][j])), "Own every mutable coordinate array");
        equal(prepareNativeLiveFeetFrames(species, source, percent, balance), result, "No draw compounding");
        const targets = new Set(pairs[species].map(([, target]) => target));
        for (let frame = 0; frame < source.length; frame++) for (let ball = 0; ball < 67; ball++) {
          if (!targets.has(ball)) equal(result[frame][ball], source[frame][ball], "Unrelated ball unchanged");
        }
        equal(JSON.parse(JSON.stringify(result)), result, "Plain JSON-compatible point arrays");
        coverage.syntheticFrames += source.length;
      });
    }
    await test(`live ${species} feet caller guard and effective-neutral distinction`, () => {
      const source = synthetic();
      for (const balance of [-2147483648, -23, 17, 2147483647]) {
        equal(prepareNativeLiveFeetFrames(species, source, 100, balance), source);
      }
      equal(prepareNativeLiveFeetFrames(species, source, 117, 17), source);
      check(JSON.stringify(prepareNativeLiveFeetFrames(species, source, 120, 17)) !== JSON.stringify(source),
        "A non-neutral percentage applies balance to the point projection");
    });
  }
  await test("live feet reject invalid signed parameters even with neutral percentage", () => {
    const source = synthetic(), before = JSON.stringify(source);
    for (const invalid of [undefined, null, true, "0", NaN, Infinity, -Infinity, 0.5,
      -2147483649, 2147483648, 0n]) {
      for (const [percent, balance] of [[invalid, 0], [100, invalid]]) {
        let error;
        try { prepareNativeLiveFeetFrames("cat", source, percent, balance); } catch (cause) { error = cause; }
        check(error instanceof Error && error.message.includes("signed 32-bit"), "Explicit parameter failure");
      }
    }
    equal(JSON.stringify(source), before);
  });
  await test("live feet validate complete signed-short frames before neutral return", () => {
    const source = synthetic(), before = JSON.stringify(source);
    for (const [species, frames] of [
      ["bird", source], ["cat", []], ["cat", new Array(1)], ["dog", new Array(32768)],
      ["cat", [source[0].slice(1)]], ["dog", [[...source[0], [0, 0, 0]]]],
      ["cat", [[...source[0].slice(1), [0, 0, 32768]]]],
      ["cat", [[...source[0].slice(1), [-32769, 0, 0]]]],
      ["dog", [[...source[0].slice(1), new Array(3)]]],
      ["dog", [[...source[0].slice(1), [1, 2]]]],
      ["cat", [[...source[0].slice(1), [1, 2, 0.5]]]],
    ]) {
      let error;
      try { prepareNativeLiveFeetFrames(species, frames, 100, 17); } catch (cause) { error = cause; }
      check(error instanceof Error && error.message.includes("Live native feet require"),
        "Explicit frame validation failure");
    }
    equal(JSON.stringify(source), before);
    for (const frame of source) { for (const point of frame) Object.freeze(point); Object.freeze(frame); }
    Object.freeze(source);
    equal(prepareNativeLiveFeetFrames("cat", source, 120, -23), exact("cat", source, 120, -23));
  });
  for (const species of ["cat", "dog"]) {
    await test(`original ${species.toUpperCase()}0 all frames: native feet versus legacy and exact projection`, async () => {
      const catalogResponse = await fetch("/api/catalog");
      check(catalogResponse.ok, "Original catalog available");
      const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
      check(breed, `Original ${species} breed available`);
      const response = await fetch(`/api/raw-frames/${breed.id}?animation=0`);
      check(response.ok, "Original raw frames available");
      const resource = await response.json();
      equal(resource.species, species); equal(resource.animation, 0); equal(resource.ballCount, 67);
      equal(resource.frameOffsets.length, species === "cat" ? 21 : 17, "Complete original animation");
      equal(resource.sha256, species === "cat" ?
        "de3803529434fa4e054fd3934ffda0bbb8a1da6bd5ef21d9bd029878449bdec1" :
        "dbdb3b30cd845a94f20567c41b36d72b6c1c3d762d37b6964f4aeebaa0392297");
      const bytes = Uint8Array.from(atob(resource.encoded), value => value.charCodeAt(0));
      const beforeBytes = Array.from(bytes);
      const decoded = resource.frameOffsets.map(offset => decodeRawBallFrame(bytes, offset, resource.ballCount));
      const source = decoded.map(frame => frame.points), before = JSON.stringify(decoded);
      for (const [percent, balance] of profiles) {
        const expected = exact(species, source, percent, balance);
        equal(legacy(species, source, percent, balance), expected, "Legacy original-frame math is exact");
        equal(prepareNativeLiveFeetFrames(species, source, percent, balance), expected,
          `Every ${species} frame at percentage ${percent}, balance ${balance}`);
      }
      equal(JSON.stringify(decoded), before, "Decoded XYZ, rotations and trailer metadata remain untouched");
      equal(Array.from(bytes), beforeBytes, "Original encoded frames remain untouched");
      coverage.originals.push({ species, animation: 0, frames: source.length,
        profiles: profiles.length, frameCases: source.length * profiles.length, sha256: resource.sha256 });
    });
  }
  return coverage;
}
