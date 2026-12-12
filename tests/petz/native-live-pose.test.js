import { prepareNativeLiveEarFrames } from "/petz/native-live-pose.js";
import { prepareBodyModel, bodyTextureRequests } from "/petz/texture-body.js";
import { drawModel, prepareTraceModel, projectModel } from "/shared/renderer.js";

const pairs = { cat: [[24, 9], [24, 11]], dog: [[52, 5], [52, 29], [5, 6], [29, 30]] };
function reference(species, source, percent) {
  const frames = structuredClone(source);
  if (percent !== 100) for (const points of frames) for (const [anchor, target] of pairs[species]) {
    for (let axis = 0; axis < 3; axis++) {
      const a = BigInt(points[anchor][axis]), b = BigInt(points[target][axis]);
      points[target][axis] = Number(BigInt.asIntN(16, a + BigInt.asIntN(32, (b - a) * BigInt(percent)) / 100n));
    }
  }
  return frames;
}

function recordedDraw(model, frame) {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (_, name) => (...args) => {
      calls.push([name, ...args]);
      if (name === "createRadialGradient") return {
        addColorStop: (...stop) => { calls.push(["addColorStop", ...stop]); },
      };
    },
    set: (_, name, value) => { calls.push(["set", name, value]); return true; },
  });
  const bounds = drawModel(ctx, model, { frame, time: 0, angle: 25, scale: .75, x: 100, y: 200 });
  return { bounds, calls };
}

export default async function runNativeLivePoseTests(test, equal, assert) {
  for (const species of ["cat", "dog"]) {
    for (const percent of [-2147483648, -150, 0, 55, 100, 120, 2147483647]) {
      await test(`live ${species} ears exactly match ordered signed arithmetic at ${percent}`, () => {
        const source = Array.from({ length: 3 }, (_, frame) => Array.from({ length: 67 }, (_, ball) =>
          [ball % 2 ? 32767 : -32768, ball * 71 - 1200 + frame, frame * 100 - ball * 37]));
        const before = JSON.stringify(source);
        const result = prepareNativeLiveEarFrames(species, source, percent);
        equal(result, reference(species, source, percent));
        equal(JSON.stringify(source), before);
        assert(result !== source && result.every((row, i) => row !== source[i] &&
          row.every((point, j) => point !== source[i][j])), "Own every mutable XYZ array");
        equal(prepareNativeLiveEarFrames(species, source, percent), result);
      });
    }
  }
  await test("live ear bridge rejects incomplete inputs without mutating assets", () => {
    const source = [Array.from({ length: 67 }, () => [1, 2, 3])], before = JSON.stringify(source);
    for (const [species, frames, percent] of [
      ["bird", source, 120], ["cat", source, "120"], ["cat", source, 2147483648],
      ["cat", [], 120], ["cat", [source[0].slice(1)], 120], ["cat", new Array(1), 100],
      ["cat", [[...source[0].slice(1), [1, 2, 32768]]], 100],
      ["cat", [[...source[0].slice(1), new Array(3)]], 120],
    ]) {
      let error;
      try { prepareNativeLiveEarFrames(species, frames, percent); } catch (cause) { error = cause; }
      assert(error instanceof Error && error.message.includes("Live native ears require"), "Fail explicitly");
    }
    equal(JSON.stringify(source), before);
  });
  for (const species of ["cat", "dog"]) await test(`original ${species} live ears preserve trace, textures and drawing`, async () => {
    const catalogResponse = await fetch("/api/catalog");
    assert(catalogResponse.ok, "Original catalog available");
    const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
    assert(breed, "Original breed available");
    const response = await fetch(`/api/texture-model/${breed.id}?animation=0&seed=1234`);
    assert(response.ok, "Original texture model available");
    const source = await response.json(), before = JSON.stringify(source);
    const flags = { moves: true, projections: true, attachments: true, feet: true, sizes: true, scales: true };
    for (const percent of [source.ears.percent, 100, 120, -33]) {
      const input = { ...source, ears: { percent } };
      const actual = prepareBodyModel(input, { ...flags, ears: true });
      const expected = prepareBodyModel({ ...input, rawFrames: reference(species, source.rawFrames, percent) }, flags);
      equal(actual.frames, expected.frames);
      equal(actual.frameRotations, expected.frameRotations);
      equal(actual.frameRadii, expected.frameRadii);
      equal(actual.balls, expected.balls);
      equal([...bodyTextureRequests(actual, { lineCoats: true, paintballs: true })],
        [...bodyTextureRequests(expected, { lineCoats: true, paintballs: true })]);
      equal(actual.earStats, { balls: pairs[species].length, percent, positions: percent !== 100 });
      const frameIds = actual.frames.map((_, index) => index);
      const trace = { frameIds, motionFrames: frameIds.map(index => ({ yaw: index * 2, step: 2 })),
        frameGlueBalls: frameIds.map(index => index === 0 ? null : 0) };
      const live = prepareTraceModel({ ...actual, frameIds }, trace);
      const legacy = prepareTraceModel({ ...expected, frameIds }, trace);
      for (const frame of frameIds) {
        equal(projectModel(live, frame / 15 + .01, 25, .75), projectModel(legacy, frame / 15 + .01, 25, .75));
        equal(recordedDraw(live, frame), recordedDraw(legacy, frame));
      }
      const first = recordedDraw(live, 0);
      recordedDraw(live, live.frames.length - 1);
      equal(recordedDraw(live, 0), first);
      equal(JSON.stringify(source), before);
    }
    assert(prepareBodyModel(source) === source, "Disabled stages preserve the existing default identity");
  });
  for (const species of ["cat", "dog"]) await test(`original ${species} combined live anatomy preserves legacy head rendering`, async () => {
    const catalogResponse = await fetch("/api/catalog");
    assert(catalogResponse.ok, "Original catalog available");
    const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
    const response = await fetch(`/api/texture-model/${breed.id}?animation=0&seed=1234`);
    assert(response.ok, "Original texture model available");
    const source = await response.json(), before = JSON.stringify(source);
    assert(Array.isArray(source.head.bodyAreas) && source.head.bodyAreas.length === 67, "Native body areas published");
    const flags = { extensions: true, legs: true, head: true, ears: true, feet: true,
      moves: true, projections: true, attachments: true, sizes: true, scales: true };
    for (const percent of [source.head.percent, 100, 137, -33]) {
      const input = { ...source, extensions: { ...source.extensions, body: 11, face: -7 },
        legs: { ...source.legs, front: 6, hind: -4 }, head: { ...source.head, percent, balance: 24 } };
      const legacyHead = { ...input.head };
      delete legacyHead.bodyAreas;
      const actual = prepareBodyModel(input, flags);
      const legacy = prepareBodyModel({ ...input, head: legacyHead }, flags);
      equal(actual.frames, legacy.frames);
      equal(actual.frameRotations, legacy.frameRotations);
      equal(actual.frameRadii, legacy.frameRadii);
      equal(actual.balls, legacy.balls);
      for (const name of ["extensionStats", "legStats", "headStats", "earStats", "feetStats"]) {
        equal(actual[name], legacy[name]);
      }
      equal([...bodyTextureRequests(actual, { lineCoats: true, paintballs: true })],
        [...bodyTextureRequests(legacy, { lineCoats: true, paintballs: true })]);
      for (let frame = 0; frame < actual.frames.length; frame++) {
        equal(projectModel(actual, frame / 15 + .01, 25, .75), projectModel(legacy, frame / 15 + .01, 25, .75));
        equal(recordedDraw(actual, frame), recordedDraw(legacy, frame));
      }
    }
    for (const bodyAreas of [undefined, null, [], new Array(67), Array(67).fill(21)]) {
      let error;
      try {
        prepareBodyModel({ ...source, head: { ...source.head, percent: 100, bodyAreas } }, flags);
      } catch (cause) { error = cause; }
      assert(error instanceof Error, "Present malformed native metadata cannot silently select legacy geometry");
    }
    equal(JSON.stringify(source), before);
  });
}
