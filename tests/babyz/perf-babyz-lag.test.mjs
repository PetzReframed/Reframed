// Differential parity and edge-case checks for Babyz live frame projection, ball/eye rasterization,
// run-path encoding, eye-clip cover queries, single-projection live group updates and room draw order.
import assert from "node:assert/strict";
import test from "node:test";
import {afterTilt, drawBallModel, drawEye, eyeBasis, headTurns, outlineEdges, projectBallModel}
  from "../../web/babyz/ball-model-drawing.mjs";
import {bindDrawOrder} from "../../web/babyz/draw-order.mjs";
import {babyDepthOrder, bindLiveModels, drawBabyFrame, liveFrameAttributes, pathCovers, pictureMarkup, runPath}
  from "../../web/babyz/live-models.mjs";
import {rgbColor} from "../../web/shared/ball-surface.js";
import {rotateHeadPoint, transformNativeActorPoint} from "../../web/shared/texture-orientation.js";

const PALETTE = Array.from({length: 256}, (_, index) => {
  const r = (index * 37 + 13) & 255;
  const g = (index * 73 + 29) & 255;
  const b = (index * 109 + 7) & 255;
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
});

const short = value => (value << 16) >> 16;

function ball(fields = {}) {
  return {diameter: 14, shown: true, fill: 42, outline: -1, outlineColor: -1, fuzz: 0, texture: null, ...fields};
}

function line(start, end, fill, mode = 1, extra = {}) {
  return {start, end, fill, left: -1, right: -1, startWidth: 90, endWidth: 80, outline: -1, fuzz: 0, mode, ...extra};
}

function baseForm(fields = {}) {
  return {
    name: "Authored baby",
    palette: PALETTE,
    roll: 0,
    scales: {points: 256, balls: 256},
    drawSmallBalls: false,
    drawLinesBeforeBalls: false,
    balls: [ball(), ball({fill: 95})],
    lines: [],
    paintBalls: [],
    textures: [],
    polygons: [],
    eyes: [],
    baseBallCount: 2,
    addedGroups: [],
    attached: {},
    tears: [],
    origin: [0, 0],
    frames: {
      10: {frame: [[0, 0, 0, 0, 0, 0], [6, -4, 10, 5, -12, 8]]},
      11: {frame: [[-4, 3, 5, -8, 16, 0], [8, 2, 5, 11, 4, -6]]},
    },
    ...fields,
  };
}

// Independent reference implementations of the unoptimized algorithms for differential testing.
const REF_RIGHT_ARM = new Set([31, 48, 50, 52, 54, 56, 58, 89, 91, 93, 99, 101, 117, 119, 120, 121]);
const REF_LEFT_ARM = new Set([30, 47, 49, 51, 53, 55, 57, 88, 90, 92, 98, 100, 116]);
const REF_TORSO = new Set([10, 11, 94, 95, 122, ...REF_RIGHT_ARM, ...REF_LEFT_ARM]);

function referenceProjectBallModel(model) {
  const {balls, frame} = model;
  const actor = {yaw: model.yaw ?? 0, pitch: model.roll, roll: model.rotationYZ ?? 0, tilt: model.tilt ?? afterTilt(model)};
  const headSet = new Set(model.head && model.headTurn?.some(Boolean) ? model.head.balls : []);
  const rightArm = index => REF_RIGHT_ARM.has(index) || model.rightArmExtras?.includes(index);
  const turnOf = index => model.armTurn && rightArm(index) ? model.armTurn : (headSet.has(index) ? model.headTurn : null);
  const torsoOf = index => model.torsoTurn && (REF_TORSO.has(index) || model.head?.balls.includes(index) ||
    model.rightArmExtras?.includes(index) || model.leftArmExtras?.includes(index)) ? model.torsoTurn : null;
  const points = frame.map((record, index) => {
    if (record === null) return [0x5000, 0x5000, 0x5000];
    const turn = turnOf(index);
    let position = record.slice(0, 3);
    if (turn) {
      const pivot = model.armTurn && rightArm(index) ? 95 : model.head.neck;
      position = rotateHeadPoint(position, turn, frame[pivot].slice(0, 3)).map(short);
    }
    const torso = torsoOf(index);
    if (torso) position = rotateHeadPoint(position, torso, frame[4].slice(0, 3)).map(short);
    return transformNativeActorPoint(position, model.scales.points, model.pointTransform, actor).map(short);
  });
  const baseHalf = b => {
    const half = Math.imul(b.diameter, model.scales.balls) >> 9;
    return model.drawSmallBalls && b.diameter > 0 && half <= 0 ? 1 : short(half);
  };
  const halves = balls.map(b => {
    const half = b.sizeReference === undefined ? baseHalf(b) :
      short(baseHalf(balls[b.sizeReference]) + (Math.imul(b.diameter, model.scales.balls) >> 8));
    return Math.min(Math.max(half, 0), 64);
  });
  let left = 9999, top = 9999, right = -9999, bottom = -9999;
  balls.forEach((b, index) => {
    if (!b.shown) return;
    const [x, y] = points[index], half = halves[index];
    left = Math.min(left, x - half);
    right = Math.max(right, x + half);
    top = Math.min(top, y - half);
    bottom = Math.max(bottom, y + half);
  });
  return {actor, points, halves, bounds: [left - 5, top - 5, right + 5, bottom + 5].map(short)};
}

function referenceRunPath(runs) {
  const outlines = [];
  let above = [], current = [], row = null;
  for (const run of runs) {
    const [x, y, width] = run;
    if (y !== row) {
      above = row === y - 1 ? current : [];
      current = [];
      row = y;
    }
    const joined = above.findIndex(outline => {
      const [left, , length] = outline.at(-1);
      return left < x + width && x < left + length;
    });
    const outline = joined < 0 ? [] : above.splice(joined, 1)[0];
    if (joined < 0) outlines.push(outline);
    outline.push(run);
    current.push(outline);
  }
  const pair = (x, y) => `${x}${y < 0 ? "" : " "}${y}`;
  let path = "", previous = null;
  for (const outline of outlines) {
    const [x, y, width] = outline[0], last = outline.at(-1);
    const steps = [["h", width]];
    let right = x + width;
    for (const [runX, , runWidth] of outline.slice(1)) {
      steps.push(["v", 1], ["h", runX + runWidth - right]);
      right = runX + runWidth;
    }
    steps.push(["v", 1], ["h", last[0] - right]);
    let left = last[0];
    for (let index = outline.length - 2; index >= 0; index--) {
      steps.push(["v", -1], ["h", outline[index][0] - left]);
      left = outline[index][0];
    }
    const commands = [];
    for (const [axis, length] of steps) {
      const end = commands.at(-1);
      if (end && axis === "v" && end[0] === "v" && (length > 0) === (end[1] > 0)) end[1] += length;
      else if (length) commands.push([axis, length]);
    }
    path += (previous === null ? `M${pair(x, y)}` : `m${pair(x - previous[0], y - previous[1])}`) +
      commands.map(([axis, length]) => axis + length).join("") + "z";
    previous = [x, y];
  }
  return path;
}

function referencePictureRuns(width, height, left, top, keyOf) {
  const runs = new Map();
  for (let row = 0; row < height; row++) {
    let column = 0;
    while (column < width) {
      const key = keyOf(row * width + column);
      let end = column + 1;
      while (end < width && keyOf(row * width + end) === key) end++;
      if (key !== null) {
        if (!runs.has(key)) runs.set(key, []);
        runs.get(key).push([left + column, top + row, end - column]);
      }
      column = end;
    }
  }
  return runs;
}

function referencePictureMarkup(picture, {dx = 0, dy = 0, clipId = "live-eye", lookAtUser = false, overId = null} = {}) {
  const {bounds, width, height, data} = picture, left = bounds[0] + dx, top = bounds[1] + dy;
  const over = overId === null ? null : picture.over ?? null;
  const part = (after, before) => {
    const shown = pixel => (!after || after.pixels[pixel]) && !before?.pixels[pixel];
    const colors = referencePictureRuns(width, height, left, top, pixel => data[pixel * 4 + 3] && shown(pixel)
      ? data[pixel * 4] << 16 | data[pixel * 4 + 1] << 8 | data[pixel * 4 + 2] : null);
    let markup = Array.from(colors, ([color, runs]) =>
      `<path fill="#${color.toString(16).padStart(6, "0")}" d="${referenceRunPath(runs)}"/>`).join("");
    for (const iris of picture.irises) {
      if ((after && !after.eyes.includes(iris.eye)) || before?.eyes.includes(iris.eye)) continue;
      const id = `${clipId}-${iris.eye}`, [x, y] = lookAtUser ? [iris.eyeX, iris.eyeY] : [iris.x, iris.y];
      const clip = referencePictureRuns(width, height, left, top, pixel => iris.clip[pixel] ? 1 : null).get(1) ?? [];
      const ring = iris.ring ? ` stroke="${iris.ringColor}" stroke-width="${iris.ring}"` : "";
      markup += `<clipPath id="${id}"><path d="${referenceRunPath(clip)}"/></clipPath><g data-eye="${iris.eye} ${iris.half}" ` +
        `clip-path="url(#${id})"><circle data-iris="${iris.iris}" ` +
        `data-eye-center="${iris.eyeX + dx},${iris.eyeY + dy}" data-iris-from="${iris.from}" ` +
        `cx="${x + dx}" cy="${y + dy}" ` +
        `r="${iris.radius - (iris.ring ?? 0) / 2}" fill="${iris.color}"${ring}/></g>`;
    }
    return markup;
  };
  let markup = part(null, over), groups = 0;
  for (let split = over; split; split = split.next) {
    const id = typeof overId === "string" ? overId : overId[split.ball];
    markup += `<g id="${id}">${part(split, split.next)}`;
    groups++;
  }
  return markup + "</g>".repeat(groups);
}

test("in-place projection matches the reference coordinate pipeline across body-part turns, scales and transforms", () => {
  const count = 126;
  const frame = Array.from({length: count}, (_, i) => (i === 123 ? null : [
    ((i * 29) % 140) - 70,
    ((i * 43) % 160) - 80,
    ((i * 19) % 120) - 60,
    ((i * 17) % 200) - 100,
    ((i * 31) % 200) - 100,
    ((i * 11) % 200) - 100,
  ]));
  const balls = Array.from({length: count}, (_, i) => ball({
    diameter: i === 2 ? 1 : 6 + (i % 34),
    shown: i % 9 !== 0 && i !== 123,
    sizeReference: i === 124 ? 12 : undefined,
  }));
  const head = {neck: 81, balls: [32, 35, 36, 63, 68, 69, 124]};

  assert.equal(headTurns({head, headTurn: null})(35), null);
  assert.equal(headTurns({head, headTurn: [0, 0, 0]})(35), null);
  assert.deepEqual(headTurns({head, headTurn: [12, 0, 0]})(35), [12, 0, 0]);
  assert.equal(headTurns({head, headTurn: [12, 0, 0]})(4), null);

  for (const scales of [{points: 256, balls: 256}, {points: 198, balls: 215}, {points: 310, balls: 128}]) {
    for (const [yaw, roll, rotationYZ] of [[0, 0, 0], [43, -18, 7], [-128, 64, -32]]) {
      for (const [headTurn, torsoTurn, armTurn] of [
        [null, null, null],
        [[0, 0, 0], null, null],
        [[22, -11, 7], [-19, 8, -5], [15, -24, 10]],
      ]) {
        for (const pointTransform of [
          undefined,
          {scaleOffsets: [0, 0, -44], auxiliaryRotation: {yaw: 5, pitch: -3, roll: 9, tilt: -2}},
        ]) {
          const model = baseForm({
            frame,
            balls,
            baseBallCount: 120,
            scales,
            yaw,
            roll,
            rotationYZ,
            actorTilt: {base: -7, referenceBall: 32},
            head,
            headTurn,
            torsoTurn,
            armTurn,
            rightArmExtras: [125],
            leftArmExtras: [122],
            drawSmallBalls: scales.balls === 128,
            eyes: [{eye: 35, iris: 68}, {eye: 36, iris: 69}],
            pointTransform,
          });
          const actual = projectBallModel(model);
          const expected = referenceProjectBallModel(model);
          assert.deepEqual(actual, expected);
          assert.ok(eyeBasis(model, actual.actor));
        }
      }
    }
  }

  // Invalid coordinates or scales still delegate to the shared validator and throw.
  const bad = baseForm({frame: [[40000, 0, 0, 0, 0, 0]], balls: [ball()]});
  assert.throws(() => projectBallModel(bad), /signed-short XYZ/);
});

test("textured ball caching, sparse primitives, pre-projected draws and outlines preserve exact pixels", () => {
  const checkerBytes = Uint8Array.from({length: 16 * 16}, (_, i) => ((i >> 2) ^ (i >> 5)) & 15);
  // Value 15 maps to -1 (transparent) to exercise transparent texture cutouts on balls, paint balls and lines.
  const colors = Array.from({length: 256}, (_, i) => (i === 15 ? -1 : (20 + i * 3) & 255));
  const texture = {width: 16, height: 16, colors, pixels: Buffer.from(checkerBytes).toString("base64")};

  const frame = [
    [-18, -10, 12, 10, 25, -5],
    [16, -8, 8, -20, 40, 12],
    [0, 14, 4, 30, -15, 22],
    [-14, 16, 2, 0, 0, 0],
    [14, 16, 0, 0, 0, 0],
    [-6, -6, -4, 0, 0, 0],
    [-3, -6, -5, 0, 0, 0],
    [8, -6, -6, 0, 0, 0],
    [10, -5, -7, 0, 0, 0],
  ];
  const balls = [
    ball({diameter: 24, fill: 35, texture: 0, fuzz: 2, outline: 1, outlineColor: 180}),
    ball({diameter: 22, fill: 65, texture: 0, fuzz: 1, outline: 0, outlineColor: 190}),
    ball({diameter: 26, fill: 35, texture: 0, fuzz: 2, outline: 1, outlineColor: 180}),
    ball({diameter: 10, fill: 110}),
    ball({diameter: 10, fill: 120}),
    ball({diameter: 14, fill: 200}),
    ball({diameter: 6, fill: 55, outline: 2, outlineColor: 220}),
    ball({diameter: 14, fill: 200}),
    ball({diameter: 6, fill: 75}),
  ];
  const model = baseForm({
    frame,
    balls,
    baseBallCount: balls.length,
    outline: true,
    keepOutlineMask: true,
    textures: [texture],
    head: {neck: 2, balls: [0, 1, 5, 6, 7, 8]},
    headTurn: [18, -9, 4],
    eyes: [{eye: 5, iris: 6}, {eye: 7, iris: 8}],
    paintBalls: [
      {ball: 0, size: 35, direction: [0, 0, -1], project: true, fill: 140, fuzz: 1, texture: 0},
      {ball: 0, size: 25, direction: [0.5, -0.5, -0.7], project: false, fill: 160, fuzz: 0, texture: null},
    ],
    // Include both a 4-corner quad and a degenerate 3-distinct-corner polygon (repeated vertex 2).
    polygons: [
      {vertices: [0, 1, 4, 3], fill: 88},
      {vertices: [2, 3, 4, 2], fill: 132},
    ],
    lines: [
      line(0, 1, -1, 0),
      line(1, 2, 145, 2),
      line(1, 4, 155, 1),
      line(1, 3, 165, 2),
      line(0, 4, -2, 3),
    ],
  });

  const first = drawBallModel(model, null, [2, 4], true);
  const projected = projectBallModel(model);
  const withPreProjected = drawBallModel(model, null, [2, 4], true, projected);
  assert.deepEqual(withPreProjected, first);

  // Turning changes textured ball orientation and must not return stale cached textured surfaces.
  const turned = drawBallModel({...model, yaw: 48}, null, [2, 4], true);
  assert.notDeepEqual(turned.data, first.data);

  // Re-drawing the original orientation hits the textured surface cache and reproduces every byte.
  const repeated = drawBallModel(model, null, [2, 4], true);
  assert.deepEqual(repeated, first);

  // Fixed textures lock orientation while a distinct palette rebuilds texture sources cleanly.
  const fixed = drawBallModel({...model, yaw: 48, fixedTextures: [-1]});
  assert.notDeepEqual(fixed.data, turned.data);
  const invertedPalette = PALETTE.slice().reverse();
  const recolored = drawBallModel({...model, palette: invertedPalette});
  assert.notDeepEqual(recolored.data, drawBallModel(model).data);
});

test("outlineEdges matches the reference closure rule with and without an underlying mask", () => {
  const referenceOutlineEdges = (drawn, width, height, under = null) => {
    const edges = new Uint8Array(width * height), free = at => !under?.[at];
    for (let y = 0, at = 0; y < height; y++) {
      for (let x = 0; x < width; x++, at++) {
        if (!drawn[at]) continue;
        const row = x ? !drawn[at - 1] : y === height - 1 || !drawn[at + 2 * width - 1];
        const column = y < height - 1 ? !drawn[at + width] : !x || !drawn[x - 1];
        if ((row || column) && free(at) || x + 1 < width && !drawn[at + 1] && free(at + 1) ||
            y && !drawn[at - width] && free(at - width)) edges[at] = 1;
      }
    }
    return edges;
  };

  let seed = 0x12345678;
  const nextBit = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 29) > 3 ? 1 : 0;
  };
  for (const [width, height] of [[1, 1], [5, 4], [17, 13], [32, 24]]) {
    const drawn = Uint8Array.from({length: width * height}, nextBit);
    const under = Uint8Array.from({length: width * height}, nextBit);
    assert.deepEqual(outlineEdges(drawn, width, height), referenceOutlineEdges(drawn, width, height));
    assert.deepEqual(outlineEdges(drawn, width, height, under), referenceOutlineEdges(drawn, width, height, under));
  }
});

test("drawEye span fills match per-pixel RGBA stores across overlapping eyelid runs", () => {
  const lids = [
    ["#cc9977", [[-6, -6, 12], [-5, -5, 10], [-3, -4, 0]]],
    ["#664433", [[-6, 3, 12], [-4, 4, 8]]],
    ["#cc9977", [[-6, -2, 3], [3, -2, 3]]],
  ];
  const half = 6;
  const iris = {x: 1, y: -1, radius: 3, color: "#225588", ring: 1, ringColor: "#102030"};
  const actual = drawEye(half, iris, lids);

  const withoutLids = drawEye(half, iris, []);
  const expected = Uint8ClampedArray.from(withoutLids.data);
  const size = 2 * half;
  for (const [fill, runs] of lids) {
    const pixel = [...rgbColor(fill), 255];
    for (const [left, top, width] of runs) {
      for (let column = 0; column < width; column++) {
        expected.set(pixel, ((top + half) * size + left + half + column) * 4);
      }
    }
  }
  assert.deepEqual(actual.data, expected);
  assert.throws(() => drawEye(half, iris, [["not-a-color", [[0, 0, 1]]]]));
});

test("streaming runPath and zero-filter pathCovers match the reference on complex and degenerate run sets", () => {
  const cases = [
    [],
    [[0, 0, 1]],
    [[-12, -8, 4], [-10, -7, 5], [-10, -6, 2], [-7, -6, 2], [-10, -5, 5]],
    [[0, 0, 2], [4, 0, 3], [1, 1, 4], [1, 2, 1], [4, 2, 1], [0, 3, 6], [2, 5, 3], [2, 6, 3]],
    [[0, 0, 0], [0, 1, 0]],
    [[-5, 0, 3], [2, 0, 2], [-4, 1, 7], [-1, 2, 1]],
  ];
  for (const runs of cases) {
    const path = runPath(runs);
    assert.equal(path, referenceRunPath(runs));
    if (runs.some(([, , w]) => w === 0)) continue;
    const covers = pathCovers(path);
    const expected = new Set();
    for (const [x, y, width] of runs) {
      for (let c = 0; c < width; c++) expected.add(`${x + c},${y}`);
    }
    for (let y = -10; y <= 8; y++) {
      for (let x = -14; x <= 10; x++) {
        assert.equal(covers(x, y), expected.has(`${x},${y}`), `${x},${y}`);
      }
    }
  }
});

test("pictureMarkup and bindLiveModels reuse single-pass projection with identical SVG markup and hit attributes", () => {
  const baby = baseForm({
    origin: [4, -3],
    outline: true,
    balls: [
      ball({diameter: 18, fill: 40}),
      ball({diameter: 16, fill: 85}),
      ball({diameter: 12, fill: 210}),
      ball({diameter: 6, fill: 150, outline: 2, outlineColor: 230}),
      ball({diameter: 8, fill: 110, shown: false}),
    ],
    baseBallCount: 4,
    addedGroups: [0],
    attached: {4: [1, 5, -3, 2]},
    eyes: [{eye: 2, iris: 3}],
    lines: [line(0, 1, 60, 1), line(1, 2, 75, 0)],
    layers: {"1:2": [[0, 3, -2, 1], [2, -1, 2, 0]], "2:3": null},
    frames: {
      10: {frame: [[0, 0, 8, 0, 0, 0], [10, -4, 2, 12, -8, 4], [4, -12, -4, 0, 0, 0], [6, -12, -5, 0, 0, 0]]},
      11: {frame: [[2, 1, 4, 0, 0, 0], [8, -2, 6, -10, 16, 0], [3, -11, -5, 0, 0, 0], [4, -12, -6, 0, 0, 0]]},
    },
    groups: [["pose-a", 10, {}], ["pose-b", 11, {"data-tray-ball": "1"}]],
    ballPoints: {"data-landing-ball": 1, "data-hand-ball": 1, "data-suckle-ball": 4, "data-paws": [0, 1, 2]},
  });

  // Direct pictureMarkup parity across plain, lookAtUser and double-split pictures.
  for (const [overBall, overId, lookAtUser] of [
    [null, null, false],
    [1, "front", true],
    [[0, 1], {0: "over-toy", 1: "over-tray"}, false],
  ]) {
    const picture = drawBabyFrame({...baby, outline: true}, 10, null, 24, overBall, "1:2 2:3", null, true);
    assert.equal(
      pictureMarkup(picture, {dx: -4, dy: 3, clipId: "eye-check", lookAtUser, overId}),
      referencePictureMarkup(picture, {dx: -4, dy: 3, clipId: "eye-check", lookAtUser, overId}),
    );
  }

  // Verify bindLiveModels populates identical innerHTML and data-* attributes without double projection.
  const makeGroup = (dataset = {}) => ({
    dataset,
    attributes: {},
    innerHTML: "",
    firstElementChild: null,
    previousElementSibling: null,
    setAttribute(name, value) {
      this.attributes[name] = value;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = value;
      }
    },
    getAttribute(name) { return this.attributes[name] ?? null; },
    querySelectorAll: () => [],
  });
  const elements = {};
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  elements["entry-reference-0"] = Object.assign(makeGroup({}), {parentNode: defs});
  elements["baby-live"] = {textContent: JSON.stringify(baby)};
  const place = {
    attributes: {href: "#entry-reference-0"},
    getAttribute(name) { return this.attributes[name] ?? null; },
  };
  elements["room-entry-pose"] = place;
  const listeners = {};
  const doc = {
    getElementById: id => elements[id] ?? null,
    querySelectorAll: () => [place],
    addEventListener(type, listener) { listeners[type] = listener; },
    createElementNS: () => makeGroup(),
  };
  const savedObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = class { observe() {} };
  try {
    bindLiveModels(doc);
  } finally {
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }

  Object.assign(place.attributes, {href: "#pose-a", "data-turn": "32", "data-layers": "1:2 2:3"});
  listeners["babyz-baby-frame"]({detail: {place}});
  const expectedFirst = drawBabyFrame(baby, 10, babyDepthOrder(baby), 32, null, "1:2 2:3");
  const expectedFirstAttrs = liveFrameAttributes(baby, 10, baby.ballPoints, 32, "1:2 2:3", null, expectedFirst.depthOrder.order);
  assert.equal(elements["pose-a"].innerHTML,
               referencePictureMarkup(expectedFirst, {dx: -4, dy: 3, clipId: "live-eye-pose-a"}));
  for (const [key, value] of Object.entries(expectedFirstAttrs)) {
    assert.equal(elements["pose-a"].attributes[key], value, key);
  }

  // Read-ahead alignment computes attributes without painting markup.
  listeners["babyz-baby-frame"]({detail: {place, read: "pose-b"}});
  const expectedReadAttrs = liveFrameAttributes(baby, 11, baby.ballPoints, 32, "1:2 2:3");
  assert.equal(elements["pose-b"].innerHTML, "");
  for (const [key, value] of Object.entries(expectedReadAttrs)) {
    assert.equal(elements["pose-b"].attributes[key], value, key);
  }
});

test("bindDrawOrder assigns first-occurrence z-index levels in linear time and clears hidden views", () => {
  const makeView = (name, y) => {
    const view = {
      name,
      shown: true,
      style: {},
      matches: selector => selector.split(", ").includes(".movable-toy"),
      getAttribute: () => (view.shown ? null : "none"),
      firstElementChild: null,
    };
    const size = {x: "0", y: "0", width: "16", height: "12"};
    view.firstElementChild = {
      id: name,
      dataset: {},
      ownerSVGElement: view,
      getAttribute: attr => (attr === "transform" ? `translate(10 ${y})` : null),
      querySelector: () => ({dataset: {toyFrame: "RestingA"}, getAttribute: k => size[k]}),
    };
    return view;
  };
  const views = Array.from({length: 12}, (_, i) => makeView(`toy-${i}`, 240 - i * 15));
  const events = [];
  const scene = {
    dataset: {},
    views,
    closest: () => null,
    querySelectorAll: () => scene.views,
    dispatchEvent(event) { if (event.type !== "babyz-draw-order") events.push(event.type); },
  };
  let tick = null;
  bindDrawOrder({querySelectorAll: () => [scene]}, {setInterval(fn) { tick = fn; }});
  assert.deepEqual(
    views.slice().sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex)).map(v => v.name),
    views.slice().reverse().map(v => v.name),
  );
  assert.equal(events.length, 1);

  // Hiding a sprite clears its zIndex to "" and compacts the remaining 1-based levels.
  views[3].shown = false;
  tick();
  assert.equal(views[3].style.zIndex, "");
  assert.equal(events.length, 2);
});
