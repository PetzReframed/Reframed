import { prepareNativeLiveFrameSizing } from "/petz/native-live-sizing.js";
import { prepareBodyModel } from "/petz/texture-body.js";
import { readPetAppearance } from "/petz/pet-save.js";
import { resourceBreed } from "/petz/individual-model.js";

// Independent legacy radius oracle: no production sizing/bridge/helper calls.
const signed = value => Number(BigInt.asIntN(32, BigInt(value)));
const short = value => Number(BigInt.asIntN(16, BigInt(value)));
const multiply = (a, b) => BigInt.asIntN(32, BigInt(a) * BigInt(b));
function legacyRadii(base, diameters, scale, fatness) {
  const count = base.baseBallCount, total = base.balls.length;
  const offsets = [...base.sizing.sizeOffsets, ...Array(total - count).fill(0)];
  const fatOffsets = Array(total).fill(0);
  if (fatness !== 50) for (const row of base.sizing.thinFat) {
    if (row.ball >= total) continue;
    const amount = fatness < 50 ? row.thin : row.fat;
    fatOffsets[row.ball] = signed(BigInt(amount) -
      multiply(amount, fatness < 50 ? fatness : 100 - fatness) / 50n);
  }
  for (let ball = 0; ball < total; ball++) offsets[ball] = signed(offsets[ball] + fatOffsets[ball]);
  const sizes = [...diameters, ...base.balls.slice(count).map(ball => ball.addGroup === 0 ? ball.sizeValue : 0)];
  const radius = diameter => {
    const value = Number(multiply(diameter, scale) >> 9n);
    return short(base.sizing.drawSmallBalls && diameter > 0 && value <= 0 ? 1 : value);
  };
  return base.sizing.changes.map(changes => {
    const radii = sizes.map((size, ball) => ball >= count && base.balls[ball].addGroup !== 0
      ? 0 : radius(signed(size + offsets[ball])));
    for (const { ball, delta } of changes) radii[ball] = radius(signed(sizes[ball] + offsets[ball] + delta));
    for (let ball = count; ball < total; ball++) {
      const reference = base.balls[ball].sizeReference;
      if (reference !== null) radii[ball] = short((multiply(sizes[ball], scale) >> 8n) + BigInt(radii[reference]));
    }
    return radii.map(value => Math.max(0, Math.min(64, value)));
  });
}
function adjustedDiameters(base, head = true, feet = true) {
  const sizes = base.sizing.baseSizes.slice();
  for (const [area, enabled] of [["head", head], ["feet", feet]]) {
    if (!enabled) continue;
    const percent = base[`${area}Stats`].sizePercent;
    for (const ball of base[area].balls) {
      if (percent !== 100) sizes[ball] = Number(multiply(sizes[ball], percent) / 100n);
    }
  }
  return sizes;
}
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function fixture() {
  const additions = [
    { addGroup: 0, sizeValue: 11, sizeReference: null },
    { addGroup: 0, sizeValue: -5, sizeReference: 1 },
    { addGroup: 7, sizeValue: 1000, sizeReference: null },
    { addGroup: 2, sizeValue: 1000, sizeReference: 2 },
  ];
  return {
    species: "cat", baseBallCount: 4, balls: [...Array.from({ length: 4 }, () => ({ radius: 9 })), ...additions],
    frames: Array.from({ length: 3 }, (_, frame) =>
      Array.from({ length: 8 }, (_, ball) => [32767 - ball, -32768 + frame, 321 - ball * 47])),
    frameRotations: Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => [-128, 127, 17])),
    frameFlags: [17, 4, 255], metadata: { preserve: "unchanged" },
    attachments: { balls: [...additions, { sizeValue: 20 }] },
    sizing: { baseSizes: [15, 32, 128, 129], sizeOffsets: [1, -3, 0, 0], drawSmallBalls: true,
      changes: [[{ ball: 1, delta: -32 }, { ball: 1, delta: 20 }, { ball: 0, delta: 1 }], [],
        [{ ball: 2, delta: 32767 }, { ball: 3, delta: -32768 }]],
      thinFat: [{ ball: 0, thin: -13, fat: 9 }, { ball: 4, thin: -21, fat: 25 },
        { ball: 0, thin: -7, fat: 17 }, { ball: 8, thin: -100, fat: 100 }] },
  };
}

export default async function runNativeLiveSizingTests(test, equal, assert) {
  const check = assert ?? ((value, message) => equal(Boolean(value), true, message));
  await test("live sizing independent legacy oracle: all fatness values, scales, duplicate rows, references and inactive groups", () => {
    const base = freeze(fixture()), before = JSON.stringify(base);
    for (const scale of [-2147483648, -512, -1, 0, 1, 127, 256, 513, 2147483647]) {
      for (let fatness = 0; fatness <= 100; fatness++) {
        const actual = prepareNativeLiveFrameSizing(base, { baseDiameters: base.sizing.baseSizes, scale, fatness });
        equal(actual, legacyRadii(base, base.sizing.baseSizes, scale, fatness));
        check(actual.every(row => row.every(radius => radius >= 0 && radius <= 64)), "Every radius clamped");
      }
    }
    const result = prepareNativeLiveFrameSizing(base, { baseDiameters: base.sizing.baseSizes });
    equal(result[0][6], 0, "Inactive unreferenced added ball stays zero");
    equal(result[0][7], result[0][2], "Inactive reference still takes the base radius");
    check(result !== base.frameRadii && result[0] !== result[1], "Own independent output arrays");
    result[0][0] = 62;
    equal(JSON.stringify(base), before, "Preserve transformed XYZ, rotations, flags and all metadata");
  });
  await test("live sizing all 0..64 radii, clamp edges, signed-short wraps and tiny-ball behavior", () => {
    for (const drawSmallBalls of [false, true]) {
      const values = [-32768, -1, 0, 1, ...Array.from({ length: 65 }, (_, i) => i * 2), 129, 130, 32767];
      const base = { baseBallCount: values.length, balls: values.map(() => ({})),
        frames: [values.map(value => [value, 19, -27])],
        sizing: { sizeOffsets: values.map(() => 0), drawSmallBalls, changes: [[]] } };
      for (const scale of [1, 256, 512, 65536, 2147483647]) {
        equal(prepareNativeLiveFrameSizing(base, { baseDiameters: values, scale }),
          legacyRadii(base, values, scale, 50));
      }
      const radii = prepareNativeLiveFrameSizing(base, { baseDiameters: values })[0];
      equal(radii.slice(4, 69), Array.from({ length: 65 }, (_, i) => i));
      equal(radii.slice(69, 71), [64, 64]);
      equal(radii[3], drawSmallBalls ? 1 : 0);
    }
  });
  await test("live sizing validates bounded metadata and never modifies source on failure", () => {
    const base = freeze(fixture()), before = JSON.stringify(base);
    const bad = [
      [{ ...base, baseBallCount: 0 }, {}], [{ ...base, frames: [] }, {}],
      [{ ...base, frames: [new Array(8)] }, {}],
      [{ ...base, sizing: { ...base.sizing, changes: [[{ ball: 4, delta: 0 }], [], []] } }, {}],
      [{ ...base, sizing: { ...base.sizing, thinFat: [{ ball: 9, thin: 0, fat: 0 }] } }, { fatness: 0 }],
      [base, { baseDiameters: [1] }], [base, { scale: 1.5 }], [base, { fatness: -1 }],
      [base, { fatness: 101 }], [base, { fatness: NaN }],
    ];
    for (const [source, options] of bad) {
      let error;
      try { prepareNativeLiveFrameSizing(source, { baseDiameters: base.sizing.baseSizes, ...options }); }
      catch (cause) { error = cause; }
      check(error instanceof Error, "Reject malformed bridge input");
    }
    equal(JSON.stringify(base), before);
  });

  const read = async (url, options) => {
    const response = await fetch(url, options);
    check(response.ok, `HTTP ${response.status}: ${url}`);
    return response;
  };
  let catalog;
  const verifyLive = (source, label) => {
    const before = JSON.stringify(source);
    const flags = { attachments: true, projections: true, moves: true, head: true, extensions: true,
      legs: true, ears: true, feet: true, sizes: true, scales: true };
    for (const [age, fatness] of [[0, 0], [1, 25], [20, 50], [50, 75], [100, 100], [100, 50]]) {
      const model = prepareBodyModel(source, { ...flags, age, fatness, ageAnatomy: true });
      const diameters = adjustedDiameters(model), scale = model.scaleStats.balls;
      equal(model.frameRadii, legacyRadii(model, diameters, scale, fatness), `${label} age ${age} fatness ${fatness}`);
      equal(model.balls.map(ball => ball.radius), model.frameRadii[0]);
      equal(model.sizeStats, { scale, fatness,
        records: model.sizing.changes.reduce((sum, rows) => sum + rows.length, 0),
        references: model.balls.slice(model.baseBallCount).filter(ball => ball.sizeReference !== null).length,
        drawSmallBalls: model.sizing.drawSmallBalls });
      const preserved = JSON.stringify(model);
      equal(prepareNativeLiveFrameSizing(freeze(model), { baseDiameters: diameters, scale, fatness }), model.frameRadii);
      equal(JSON.stringify(model), preserved, "Radius-only bridge leaves complete prepared model unchanged");
    }
    for (const scale of [1, 128, 256, 512]) {
      const model = prepareBodyModel({ ...source, scales: { ...source.scales, balls: scale } }, flags);
      equal(model.frameRadii, legacyRadii(model, adjustedDiameters(model), scale, 50));
    }
    const geometry = prepareBodyModel(source, { ...flags, sizes: false, scales: false });
    const sized = prepareBodyModel(source, { ...flags, scales: false });
    for (const key of ["frames", "frameRotations", "frameFlags", "lines", "paintballs", "whiskers",
      "sizing", "attachments", "headStats", "feetStats", "extensionStats", "legStats"]) {
      equal(sized[key], geometry[key], `Sizing preserves ${key}`);
    }
    equal(sized.balls.map(({ radius, ...ball }) => ball), geometry.balls.map(({ radius, ...ball }) => ball));
    equal(JSON.stringify(source), before, "Original source remains unchanged through live preparation");
  };
  for (const species of ["cat", "dog"]) await test(`live sizing original ${species}: all frames, ages, fatness and scales`, async () => {
    catalog ??= await (await read("/api/catalog")).json();
    const breed = catalog.breeds.find(row => row.species === species);
    check(breed, "Original breed exists");
    const ageScales = await (await read(`/api/age-anatomy/${breed.id}`)).json();
    for (const animation of [0, 1]) {
      const source = await (await read(`/api/texture-model/${breed.id}?animation=${animation}`)).json();
      verifyLive({ ...source, ageScales }, `${species} animation ${animation}`);
    }
  });
  await test("live sizing original saved cat and dog models use actual adult and juvenile Thin/Fat metadata", async () => {
    catalog ??= await (await read("/api/catalog")).json();
    const samples = await (await read("/api/pet-samples")).json(), species = new Set();
    for (const sample of samples.pets) {
      const pet = await readPetAppearance(await (await read(`/api/pet-samples/${encodeURIComponent(sample.id)}`)).blob());
      if (species.has(pet.species)) continue;
      check(pet.payloadChecksumVerified, "Original saved pet checksum verified");
      const breed = resourceBreed(catalog, pet.species, pet.breedName);
      const packet = await (await read(`/api/individual-preview/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adult: pet.appearance.adult.text, juvenile: pet.appearance.juvenile.text, animation: 0 }),
      })).json();
      verifyLive(packet.model, `saved ${pet.species}`);
      species.add(pet.species);
    }
    equal([...species].sort(), ["cat", "dog"]);
  });
}
