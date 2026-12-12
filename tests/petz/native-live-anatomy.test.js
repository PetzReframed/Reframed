import { prepareNativeLiveAnatomyFrames } from "/petz/native-live-anatomy.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { prepareBodyModel, bodyTextureRequests } from "/petz/texture-body.js";
import { drawModel, prepareTraceModel, projectModel } from "/shared/renderer.js";

const rules = {
  cat: {
    body: [6, 3], belly: 2,
    bodyTargets: [3, 43, 44, 45, 46, 47, 48, 26, 25, 33, 32, 1, 0, 42, 41, 52, 53, 54, 49, 50, 51, 34, 35],
    face: [29, 37], faceTargets: [37, 40, 7, 31, 30, 55, 56, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65],
    hind: [[42, 1, 33, 26], [41, 0, 32, 25]],
    front: [[42, 64, 13, 39], [41, 63, 12, 38]],
    rear: [3, 43, 44, 45, 46, 47, 48],
    fore: [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30, 55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65],
  },
  dog: {
    body: [50, 49], belly: 48,
    bodyTargets: [49, 57, 58, 59, 60, 61, 62, 0, 24, 12, 36, 19, 43, 20, 21, 22, 44, 45, 46, 40, 16],
    face: [53, 55], faceTargets: [55, 56, 51, 39, 15, 63, 64, 17, 41, 65, 65],
    hind: [[36, 24, 40, 43], [12, 0, 16, 19]],
    front: [[37, 47, 31, 42], [13, 23, 7, 18]],
    rear: [49, 57, 58, 59, 60, 61, 62],
    fore: [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14, 52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65],
  },
};
const profiles = [
  {}, { body: 0, face: 0, front: 0, hind: 0 },
  { body: 19, face: 7, front: 15, hind: 9 },
  { body: -19, face: -7, front: -15, hind: -9 },
  { body: 11, face: -13, front: 17, hind: -23 },
  { body: -11, face: 13, front: -17, hind: 23 },
  { body: 11, face: -13 }, { front: 17, hind: -23 },
  { front: 17 }, { hind: -23 },
  { body: -2147483648, face: 2147483647, front: 2147483647, hind: -2147483648 },
];

// Independent integer geometry, including integer square root and BigInt
// signed multiply/divide. This never calls the bridge or its native helpers.
function reference(species, source, profile) {
  const r = rules[species], frames = structuredClone(source);
  const short = n => Number(BigInt.asIntN(16, BigInt(n)));
  const difference = (a, b) => a.map((v, i) => short(v - b[i]));
  const middle = (a, b) => a.map((v, i) => Number((BigInt(v) + BigInt(b[i])) / 2n));
  const sqrt = n => {
    let low = 0n, high = 56757n;
    while (low + 1n < high) {
      const mid = (low + high) / 2n;
      if (mid * mid <= n) low = mid; else high = mid;
    }
    return low;
  };
  const scale = (vector, amount, extend) => {
    const length = sqrt(vector.reduce((sum, value) => sum + BigInt(value) ** 2n, 0n));
    if (!length) return vector;
    const numerator = BigInt.asIntN(32, BigInt(amount) + (extend ? length : 0n));
    return vector.map(value => short(BigInt.asIntN(32, BigInt(value) * numerator) / length));
  };
  for (const points of frames) {
    const translate = (ids, delta) => {
      for (const id of ids) points[id] = points[id].map((v, axis) => short(v + delta[axis]));
    };
    const extension = (kind, amount) => {
      if (amount === null || amount === undefined || amount === 0) return;
      const [from, to] = r[kind];
      const delta = scale(difference(points[from], points[to]), -BigInt(amount), false);
      translate(r[`${kind}Targets`], delta);
      if (kind === "body") translate([r.belly], delta.map(v => Number(BigInt(v) / 2n)));
    };
    const pair = (chains, amount) => {
      const before = middle(points[chains[0][3]], points[chains[1][3]]);
      for (const ids of chains) {
        const vectors = ids.slice(1).map((id, i) => difference(points[id], points[ids[i]]));
        const deltas = vectors.map((v, i) => scale(v, i ? amount : BigInt(amount) / 5n, true));
        deltas.forEach((delta, i) => {
          points[ids[i + 1]] = points[ids[i]].map((v, axis) => short(v + delta[axis]));
        });
      }
      return difference(middle(points[chains[0][3]], points[chains[1][3]]), before);
    };
    extension("body", profile.body);
    if ((profile.front ?? 0) !== 0 || (profile.hind ?? 0) !== 0) {
      const rear = pair(r.hind, profile.hind ?? 0);
      translate(r.rear, rear);
      const fore = pair(r.front, profile.front ?? 0);
      translate(r.fore, fore);
      translate([r.belly], middle(rear, fore));
    }
    extension("face", profile.face);
  }
  return frames;
}

function recordedDraw(model, frame) {
  const calls = [];
  const context = new Proxy({}, {
    get: (_, name) => (...args) => {
      calls.push([name, ...args]);
      if (name === "createRadialGradient") return {
        addColorStop: (...stop) => { calls.push(["addColorStop", ...stop]); },
      };
    },
    set: (_, name, value) => { calls.push(["set", name, value]); return true; },
  });
  const bounds = drawModel(context, model, { frame, time: 0, angle: 25, scale: .75, x: 100, y: 200 });
  return { bounds, calls };
}

export default async function runNativeLiveAnatomyTests(test, equal, assert) {
  for (const species of ["cat", "dog"]) for (const [index, profile] of profiles.entries()) {
    await test(`live ${species} anatomy signed oracle profile ${index}`, () => {
      const source = [
        Array.from({ length: 67 }, (_, ball) => [ball * 17 - 400, ball % 9 * 37 - 127, ball * 11 - 213]),
        Array.from({ length: 67 }, (_, ball) => [ball % 2 ? 32767 : -32768, ball * 73 - 2000, -ball * 123]),
        Array.from({ length: 67 }, () => [-32768, 32767, 0]),
      ];
      const before = JSON.stringify(source);
      source.forEach(frame => { frame.forEach(Object.freeze); Object.freeze(frame); });
      Object.freeze(source);
      const actual = prepareNativeLiveAnatomyFrames(species, source, profile);
      equal(actual, reference(species, source, profile));
      equal(JSON.stringify(source), before);
      assert(actual !== source && actual.every((frame, i) => frame !== source[i] &&
        frame.every((point, j) => point !== source[i][j])), "Own every mutable XYZ array");
      equal(prepareNativeLiveAnatomyFrames(species, source, profile), actual);
    });
  }
  await test("live anatomy validates complete stock frames and enabled signed amounts", () => {
    const source = [Array.from({ length: 67 }, () => [1, 2, 3])], before = JSON.stringify(source);
    const invalid = [
      ["bird", source, {}], ["cat", [], {}], ["cat", new Array(1), {}],
      ["cat", [new Array(67)], {}], ["cat", [source[0].slice(1)], {}],
      ["cat", [[...source[0].slice(1), [1, 2, 32768]]], {}],
      ["cat", [[...source[0].slice(1), [1, 2, -32769]]], {}],
      ["cat", [[...source[0].slice(1), new Array(3)]], {}],
      ["cat", [[...source[0].slice(1), [1, 2, 3, 4]]], {}],
    ];
    for (const key of ["body", "face", "front", "hind"]) {
      for (const value of [NaN, Infinity, 1.5, "2", false, -2147483649, 2147483648]) {
        invalid.push(["cat", source, { [key]: value }]);
      }
    }
    for (const args of invalid) {
      let error;
      try { prepareNativeLiveAnatomyFrames(...args); } catch (cause) { error = cause; }
      assert(error instanceof Error && error.message.includes("Live native anatomy"), "Explicit validation");
    }
    equal(prepareNativeLiveAnatomyFrames("cat", source), source);
    equal(prepareNativeLiveAnatomyFrames("cat", source, { body: null, face: null, front: null, hind: null }), source);
    equal(JSON.stringify(source), before);
  });
  for (const species of ["cat", "dog"]) {
    await test(`live anatomy original ${species.toUpperCase()}0 all frames and signed profiles`, async () => {
      const catalogResponse = await fetch("/api/catalog");
      assert(catalogResponse.ok, "Original catalog available");
      const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
      assert(breed, "Original breed available");
      const response = await fetch(`/api/raw-frames/${breed.id}?animation=0`);
      assert(response.ok, "Original stock animation available");
      const resource = await response.json();
      equal(resource.species, species); equal(resource.animation, 0); equal(resource.ballCount, 67);
      assert(resource.frameOffsets.length > 1, "Use the whole original animation");
      const bytes = Uint8Array.from(atob(resource.encoded), value => value.charCodeAt(0));
      const decoded = resource.frameOffsets.map(offset => decodeRawBallFrame(bytes, offset, 67));
      const before = JSON.stringify(decoded), frames = decoded.map(frame => frame.points);
      for (const profile of profiles) {
        const actual = prepareNativeLiveAnatomyFrames(species, frames, profile);
        equal(actual, reference(species, frames, profile));
        equal(JSON.stringify(decoded), before, "Headers, rotations, tails and XYZ remain untouched");
      }
      equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        value => value.toString(16).padStart(2, "0")).join(""), resource.sha256);
    });
    await test(`live ${species} anatomy preserves prepared rendering against independent frames`, async () => {
      const catalogResponse = await fetch("/api/catalog");
      assert(catalogResponse.ok, "Original catalog available");
      const catalog = await catalogResponse.json(), breed = catalog.breeds.find(row => row.species === species);
      assert(breed, "Original breed available");
      const response = await fetch(`/api/texture-model/${breed.id}?animation=0&seed=1234`);
      assert(response.ok, "Original texture model available");
      const source = await response.json(), before = JSON.stringify(source);
      const flags = { moves: true, projections: true, attachments: true, head: true, ears: true,
        feet: true, sizes: true, scales: true };
      for (const profile of profiles.slice(1, 10)) {
        const extensions = profile.body !== undefined || profile.face !== undefined;
        const legs = profile.front !== undefined || profile.hind !== undefined;
        const input = { ...source, extensions: { body: profile.body ?? 0, face: profile.face ?? 0 },
          legs: { front: profile.front ?? 0, hind: profile.hind ?? 0 } };
        const actual = prepareBodyModel(input, { ...flags, extensions, legs });
        const expected = prepareBodyModel({
          ...input, rawFrames: reference(species, source.rawFrames, profile),
        }, flags);
        for (const key of ["frames", "frameRotations", "frameRadii", "balls", "lines", "paintballs", "whiskers"]) {
          equal(actual[key], expected[key], `Preserve ${key}`);
        }
        if (extensions) equal(actual.extensionStats, input.extensions);
        if (legs) equal(actual.legStats, input.legs);
        equal([...bodyTextureRequests(actual, { lineCoats: true, paintballs: true })],
          [...bodyTextureRequests(expected, { lineCoats: true, paintballs: true })]);
        const frameIds = actual.frames.map((_, index) => index);
        const trace = { frameIds, motionFrames: frameIds.map(index => ({ yaw: index * 2, step: 2 })),
          frameGlueBalls: frameIds.map(index => index === 0 ? null : 0) };
        const live = prepareTraceModel({ ...actual, frameIds }, trace);
        const oracle = prepareTraceModel({ ...expected, frameIds }, trace);
        for (const frame of frameIds) {
          equal(projectModel(live, frame / 15 + .01, 25, .75), projectModel(oracle, frame / 15 + .01, 25, .75));
          equal(recordedDraw(live, frame), recordedDraw(oracle, frame));
        }
        const first = recordedDraw(live, 0);
        recordedDraw(live, live.frames.length - 1);
        equal(recordedDraw(live, 0), first);
        equal(JSON.stringify(source), before);
      }
      assert(prepareBodyModel(source) === source, "Disabled anatomy preserves existing default identity");
    });
  }
}
