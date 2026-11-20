import { prepareNativeLiveHeadFrames } from "/petz/native-live-head.js";

const areas = new Set([8, 11, 12, 14, 15, 16, 17, 18, 20]);
const profiles = [[100, 0], [100, 37], [0, 0], [0, 25], [75, -25],
  [125, 25], [-33, 7], [121, -13], [-2147483648, 2147483647], [2147483647, -2147483648]];
function spec(species, percent = 121, balance = -13) {
  const bodyAreas = Array.from({ length: 67 }, (_, i) => i % 21);
  return { percent, balance, pivot: species === "cat" ? 24 : 52, bodyAreas,
    balls: bodyAreas.flatMap((area, ball) => areas.has(area) ? [ball] : []) };
}
function oracle(species, source, head) {
  const frames = structuredClone(source);
  if (head.percent === 100) return frames;
  const factor = BigInt.asIntN(32, BigInt(head.percent) - BigInt(head.balance));
  for (const points of frames) for (let ball = 0; ball < 67; ball++) {
    if (!areas.has(head.bodyAreas[ball])) continue;
    for (let axis = 0; axis < 3; axis++) {
      const origin = BigInt(points[species === "cat" ? 24 : 52][axis]);
      const product = BigInt.asIntN(32, (BigInt(points[ball][axis]) - origin) * factor);
      points[ball][axis] = Number(BigInt.asIntN(16, origin + product / 100n));
    }
  }
  return frames;
}
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export default async function runNativeLiveHeadTests(test, equal, assert) {
  for (const species of ["cat", "dog"]) {
    for (const [percent, balance] of profiles) {
      await test(`live ${species} head signed oracle ${percent}/${balance}`, () => {
        const source = freeze(Array.from({ length: 3 }, (_, frame) =>
          Array.from({ length: 67 }, (_, ball) =>
            [ball % 2 ? 32767 : -32768, ball * 37 - 901 + frame, 103 - ball * 19 - frame])));
        const head = freeze(spec(species, percent, balance)), before = JSON.stringify({ source, head });
        const actual = prepareNativeLiveHeadFrames(species, source, head);
        equal(actual, oracle(species, source, head));
        assert(actual !== source && actual.every((frame, i) => frame !== source[i] &&
          frame.every((point, j) => point !== source[i][j])), "Own all mutable XYZ arrays");
        for (const frame of actual) for (const point of frame) {
          assert(point.every(v => Number.isInteger(v) && v >= -32768 && v <= 32767), "Signed short output");
        }
        equal(prepareNativeLiveHeadFrames(species, source, head), actual);
        equal(JSON.stringify({ source, head }), before);
      });
    }
    await test(`live ${species} head zero collapse and original-percent neutral guard`, () => {
      const source = [Array.from({ length: 67 }, (_, ball) => [ball + 1, -ball - 2, 3 * ball])];
      const head = spec(species, 0, 0), pivot = source[0][head.pivot];
      const collapsed = prepareNativeLiveHeadFrames(species, source, head);
      for (let ball = 0; ball < 67; ball++) {
        equal(collapsed[0][ball], head.balls.includes(ball) ? pivot : source[0][ball]);
      }
      equal(prepareNativeLiveHeadFrames(species, source, { ...head, percent: 100, balance: 77 }), source);
      equal(prepareNativeLiveHeadFrames(species, source, { ...head, percent: 125, balance: 25 }), source);
      equal(prepareNativeLiveHeadFrames(species, source, { ...head, bodyAreas: Array(67).fill(19), balls: [] }), source);
    });
  }
  await test("native head SAR5 sign correction implements truncating division, not floor", () => {
    for (const product of [-2147483648, -10001, -199, -101, -99, -1, 0, 1, 99, 101, 2147483647]) {
      // 45df98..45dfaa: signed high multiply, SAR5, then unsigned sign-bit add.
      const shifted = (BigInt(product) * 0x51eb851fn) >> 37n;
      equal(Number(shifted + (shifted < 0n ? 1n : 0n)), Math.trunc(product / 100));
    }
    const head = spec("cat", 33, 0), source = [Array.from({ length: 67 }, () => [0, 0, 0])];
    source[0][8] = [-1, -101, 101];
    equal(prepareNativeLiveHeadFrames("cat", source, head)[0][8], [0, -33, 33]);
  });
  await test("live head rejects malformed present metadata even on the neutral path", () => {
    const source = freeze([Array.from({ length: 67 }, () => [1, 2, 3])]);
    const valid = spec("cat", 100, 0), before = JSON.stringify(source);
    const invalid = [null, {}, [], ...["bodyAreas", "percent", "balance", "pivot", "balls"].map(key => {
      const value = { ...valid }; delete value[key]; return value;
    }), ...[
      { percent: "100" }, { percent: 1.5 }, { percent: NaN }, { percent: 2147483648 },
      { balance: -2147483649 }, { balance: Infinity }, { balance: false },
      { pivot: 52 }, { pivot: null }, { pivot: "24" },
      { bodyAreas: new Array(67) }, { bodyAreas: new Int32Array(67) },
      { bodyAreas: valid.bodyAreas.slice(1) },
      ...[-1, 21, 0.5, "8", null, NaN].map(value => ({ bodyAreas: [value, ...valid.bodyAreas.slice(1)] })),
      { balls: valid.balls.slice(1) }, { balls: [...valid.balls, valid.balls[0]] },
      { balls: [...valid.balls, 67] }, { balls: [...valid.balls, 0] },
      { balls: new Array(valid.balls.length) }, { balls: null },
    ].map(change => ({ ...valid, ...change }))];
    for (const head of invalid) {
      let error;
      try { prepareNativeLiveHeadFrames("cat", source, head); } catch (cause) { error = cause; }
      assert(error instanceof Error, "Malformed metadata must not fall back");
    }
    for (const [species, frames] of [
      ["bird", source], ["dog", source], ["cat", []], ["cat", new Array(1)],
      ["cat", [source[0].slice(1)]], ["cat", [[...source[0].slice(1), [1, 2, 32768]]]],
      ["cat", [[...source[0].slice(1), [1, 2, 0.5]]]], ["cat", [[...source[0].slice(1), new Array(3)]]],
    ]) {
      let error;
      try { prepareNativeLiveHeadFrames(species, frames, valid); } catch (cause) { error = cause; }
      assert(error instanceof Error, "Reject malformed frames/species/pivot");
    }
    equal(JSON.stringify(source), before);
  });
  for (const species of ["cat", "dog"]) await test(`original ${species} head all returned frames and varied profiles`, async () => {
    const catalogResponse = await fetch("/api/catalog");
    assert(catalogResponse.ok, "Original catalog available");
    const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
    assert(breed, "Original breed available");
    for (const animation of [0, 1]) {
      const response = await fetch(`/api/texture-model/${breed.id}?animation=${animation}&seed=1234`);
      assert(response.ok, "Original texture model available");
      const model = await response.json(), before = JSON.stringify(model);
      assert(model.head.bodyAreas?.length === 67, "Require actual parser metadata, not synthesized membership");
      for (const [percent, balance] of [[model.head.percent, model.head.balance], ...profiles]) {
        const head = { ...model.head, percent, balance };
        equal(prepareNativeLiveHeadFrames(species, model.rawFrames, head), oracle(species, model.rawFrames, head));
      }
      equal(JSON.stringify(model), before);
    }
  });
}
