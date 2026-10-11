import { drawModel, lineVertices, prepareTraceModel, projectModel } from "/renderer.js";
import { YawMotion } from "/motion.js";
import { sampleTexture, texturePlacement } from "/texture-placement.js";
import { rawOrientationTrace, rotationBasis, rotateRawPoint } from "/texture-orientation.js";
import { BaseTexturePreview, bodyTextureRequests, rawAttachmentModel, prepareBodyModel } from "/texture-body.js";

const results = [];
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function near(actual, expected) {
  assert(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
}
function test(name, work) {
  try {
    work();
    results.push(`PASS ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
  }
}
const model = {
  balls: [
    { radius: 10, color: "#ff0000", visible: true },
    { radius: 5, color: "#ff0000", visible: true },
    { radius: 200, color: "#00ff00", visible: false },
    { radius: 0, color: "#0000ff", visible: true },
  ],
  lines: [{ start: 0, end: 1, startWidth: .5, endWidth: 1, color: "#0000ff", leftColor: null, rightColor: null }],
  frames: [[[0, 0, 0], [40, 0, 0], [400, 400, 0], [0, 0, 0]],
    [[20, 0, 0], [60, 0, 0], [400, 400, 0], [0, 0, 0]]],
};

test("taper respects independent endpoint widths", () => {
  const vertices = lineVertices({ x: 0, y: 0 }, { x: 20, y: 0 }, 10, 2);
  near(vertices[0].y, 10); near(vertices[1].y, 2);
  near(vertices[2].y, -2); near(vertices[3].y, -10);
});
test("zero-width endpoint forms a point", () => {
  const vertices = lineVertices({ x: 0, y: 0 }, { x: 20, y: 0 }, 0, 2);
  near(vertices[0].x, vertices[3].x); near(vertices[0].y, vertices[3].y);
});
test("coincident endpoints produce no span", () => {
  assert(lineVertices({ x: 1, y: 2 }, { x: 1, y: 2 }, 1, 1) === null, "Expected no span");
});
test("animation interpolation and loop", () => {
  near(projectModel(model, 1 / 30, 0, 1)[0].x, 10);
  near(projectModel(model, 2 / 15, 0, 1)[0].x, 0);
});
test("camera rotation preserves depth", () => {
  const point = projectModel(model, 0, 90, 2)[1];
  near(point.x, 0); near(point.depth, -40);
});
test("hidden utility geometry excluded from bounds", () => {
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  const bounds = drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  near(bounds.width, 55); near(bounds.height, 20);
});
test("connecting span uses explicit fill color", () => {
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  const pixel = ctx.getImageData(70, 60, 1, 1).data;
  assert(pixel[0] === 0 && pixel[1] === 0 && pixel[2] === 255, "Line color not applied");
});
test("hidden endpoint suppresses its connecting line", () => {
  const hidden = { ...model, balls: model.balls.map((ball, index) => ({ ...ball, visible: index === 0 })) };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, hidden, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(70, 60, 1, 1).data[3] === 0, "Hidden endpoint line was drawn");
});
test("rendering leaves its source model unchanged", () => {
  const before = JSON.stringify(model);
  const canvas = new OffscreenCanvas(200, 200);
  drawModel(canvas.getContext("2d"), model, { time: 0, angle: 35, scale: 1, x: 50, y: 70 });
  assert(JSON.stringify(model) === before, "Renderer mutated source geometry");
});
test("centered previews keep translated original poses visible", () => {
  const translated = { ...model, frames: model.frames.map(frame => frame.map(([x, y, z]) => [x + 1000, y, z])) };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  const bounds = drawModel(ctx, translated, { time: 0, angle: 0, scale: 1, x: 75, y: 70, centered: true });
  near(bounds.x, 75);
  assert(ctx.getImageData(75, 60, 1, 1).data[3] > 0, "Translated geometry remained outside the preview");
  assert(ctx.getImageData(75, 78, 1, 1).data[3] > 0, "Preview shadow did not track the centered pet");
});
test("native quarter-turn yaw rotates X toward negative Z", () => {
  const turned = { ...model, motionFrames: [{ yaw: 64, step: 64 }, { yaw: 64, step: 0 }] };
  const point = projectModel(turned, 0, 0, 1)[1];
  near(point.x, 0); near(point.depth, -40);
});
test("camera yaw is independent of script yaw and does not mutate motion", () => {
  const turned = { ...model, motionFrames: [{ yaw: 32, step: 32 }, { yaw: 32, step: 0 }] };
  const before = JSON.stringify(turned);
  const point = projectModel(turned, 0, 30, 1)[1];
  near(point.x, 40 * Math.cos(75 * Math.PI / 180));
  near(point.depth, -40 * Math.sin(75 * Math.PI / 180));
  assert(JSON.stringify(turned) === before, "Renderer mutated motion");
});
test("yaw interpolation crosses the signed half-turn boundary without snapping", () => {
  const turned = { ...model, motionFrames: [{ yaw: 126, step: 126 }, { yaw: -126, step: 4 }] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, -50); near(point.depth, 0);
});
test("large commanded yaw steps retain their direction during interpolation", () => {
  const turned = { ...model, motionFrames: [{ yaw: 0, step: 0 }, { yaw: -56, step: 200 }] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, 50 * Math.cos(100 * Math.PI / 128));
  near(point.depth, -50 * Math.sin(100 * Math.PI / 128));
});
test("zero yaw preserves existing geometry projections", () => {
  const still = { ...model, motionFrames: [{ yaw: 0, step: 0 }, { yaw: 0, step: 0 }] };
  assert(JSON.stringify(projectModel(still, 1 / 30, -30, .7)) ===
    JSON.stringify(projectModel(model, 1 / 30, -30, .7)), "Zero drift changed existing projections");
});
test("accelerated yaw output is applied and interpolated by the shared renderer", () => {
  const motion = new YawMotion();
  motion.setDefaults(0, 1000, 5, 100, 0);
  motion.setTarget(0, 20);
  motion.enableAim(0, true);
  const turned = { ...model, motionFrames: [motion.advance(), motion.advance()] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, 50 * Math.cos(4 * Math.PI / 128));
  near(point.depth, -50 * Math.sin(4 * Math.PI / 128));
});
test("timed alignment's cumulative steps rotate visible pixels", () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 128);
  motion.beginAlignment(2);
  const turned = { ...model, motionFrames: [motion.advance(), motion.advance()] };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(90, 60, 1, 1).data[3] > 0, "Plain endpoint not visible");
  ctx.clearRect(0, 0, 200, 200);
  drawModel(ctx, turned, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(90, 60, 1, 1).data[3] === 0, "Quarter-turn endpoint did not move");
  assert(ctx.getImageData(50, 60, 1, 1).data[3] > 0, "Turned pet not visible");
});
const glueGeometry = {
  ...model, baseBallCount: 4, frameIds: [0, 1, 2], lines: [],
  balls: model.balls.map((ball, i) => ({ ...ball, radius: 5, color: i === 0 ? "#ff0000" : "#0000ff", visible: i < 2 })),
  frames: [
    [[10, -20, 30], [70, -50, 10], [400, 400, 0], [0, 0, 0]],
    [[40, 10, 90], [190, -20, 0], [400, 400, 0], [0, 0, 0]],
    [[60, 20, 100], [210, -10, 10], [400, 400, 0], [0, 0, 0]],
  ],
};
const glueTrace = { frameIds: [0, 1, 2], frameGlueBalls: [null, 0, null],
  motionFrames: [{ yaw: 0, step: 0 }, { yaw: 64, step: 64 }, { yaw: 64, step: 0 }] };
const glued = prepareTraceModel(glueGeometry, glueTrace);

test("glue preserves projected X and Y throughout a turning join at multiple camera angles", () => {
  for (const angle of [-80, 0, 35, 90, -80]) {
    for (const scale of [.3, 1, 2]) {
      const anchor = projectModel(glued, 0, angle, scale)[0];
      for (let step = 0; step <= 20; step++) {
        const point = projectModel(glued, step / 300, angle, scale)[0];
        near(point.x, anchor.x); near(point.y, anchor.y);
      }
    }
  }
});
test("glue correction persists but does not pin the anchor on later unglued frames", () => {
  const join = projectModel(glued, 1 / 15, 0, 1)[0];
  const later = projectModel(glued, 2 / 15, 0, 1)[0];
  near(later.x - join.x, 10); near(later.y - join.y, 10);
});
test("projected glue does not invent depth anchoring", () => {
  const plain = { ...glueGeometry, motionFrames: glueTrace.motionFrames };
  near(projectModel(glued, 1 / 15, 0, 1)[0].depth, projectModel(plain, 1 / 15, 0, 1)[0].depth);
});
test("omitted base balls can still anchor visible geometry", () => {
  const hidden = prepareTraceModel(glueGeometry, { ...glueTrace, frameGlueBalls: [null, 2, null] });
  const before = projectModel(hidden, 0, -30, 1)[2], after = projectModel(hidden, 1 / 15, -30, 1)[2];
  near(before.x, after.x); near(before.y, after.y);
});
test("traces without glue preserve the original centered rendering exactly", () => {
  const noGlue = prepareTraceModel(glueGeometry, { ...glueTrace, frameGlueBalls: [null, null, null] });
  const plain = { ...glueGeometry, motionFrames: glueTrace.motionFrames };
  const a = new OffscreenCanvas(300, 300).getContext("2d");
  const b = new OffscreenCanvas(300, 300).getContext("2d");
  const options = { time: 1 / 30, angle: -30, scale: 1, x: 150, y: 220, centered: true };
  drawModel(a, noGlue, options); drawModel(b, plain, options);
  const first = a.getImageData(0, 0, 300, 300).data, second = b.getImageData(0, 0, 300, 300).data;
  assert(first.every((value, i) => value === second[i]), "No-glue rendering changed");
});
test("fixed-reference drawing keeps anchor pixels stationary despite changing pose bounds", () => {
  const ctx = new OffscreenCanvas(400, 400).getContext("2d");
  const center = time => {
    ctx.clearRect(0, 0, 400, 400);
    drawModel(ctx, glued, { time, angle: 0, scale: 1, x: 200, y: 240, centered: true });
    const pixels = ctx.getImageData(0, 0, 400, 400).data;
    let count = 0, x = 0, y = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 180 && pixels[i + 1] < 40 && pixels[i + 2] < 40 && pixels[i + 3] > 200) {
        count++; x += i / 4 % 400; y += Math.floor(i / 4 / 400);
      }
    }
    assert(count > 20, "Anchor is not visibly rasterized");
    return { x: x / count, y: y / count };
  };
  const first = center(0);
  for (const time of [1 / 60, 1 / 30, 1 / 15]) {
    const next = center(time);
    assert(Math.hypot(first.x - next.x, first.y - next.y) < .25,
      "Rasterized anchor moved by at least a quarter pixel");
  }
});
test("trace preparation rejects mismatches and does not mutate input geometry", () => {
  const before = JSON.stringify(glueGeometry);
  for (const change of [{ frameIds: [2, 1, 0] }, { frameGlueBalls: [null] }, { frameGlueBalls: [0, null, null] },
    { frameGlueBalls: [null, 4, null] }]) {
    let rejected = false;
    try { prepareTraceModel(glueGeometry, { ...glueTrace, ...change }); } catch { rejected = true; }
    assert(rejected, "Invalid timeline accepted");
  }
  projectModel(glued, 1 / 30, 40, 1);
  assert(JSON.stringify(glueGeometry) === before, "Glue mutated geometry");
});

test("native texture window is centered in a 256px tile, not stretched to the ball", () => {
  const placement = texturePlacement(32, 64, 64);
  near(placement.x, 96); near(placement.y, 96);
  near(placement.periodX, 128); near(placement.periodY, 128);
  assert(!placement.rebased, "Unrotated texture should not rebase");
});
test("odd texture sampling diameter truncates the centered origin", () => {
  near(texturePlacement(32, 32, 63).x, 96);
  near(texturePlacement(32, 32, 1).x, 127);
});
test("texture angle scrolling truncates toward zero on both sides", () => {
  const positive = texturePlacement(32, 32, 63, 3, 0);
  const negative = texturePlacement(32, 32, 63, -3, 0);
  near(positive.x, 97); near(negative.x, 95);
  near(positive.horizontal, 3); near(negative.horizontal, -3);
});
test("positive texture wrapping reports native accumulated-angle rebasing", () => {
  const p = texturePlacement(32, 32, 64, 256, 0);
  near(p.x, 96); near(p.horizontal, 0);
  assert(p.rebased, "Expected positive wrap");
});
test("negative texture wrapping retains the native single-pass wrap order", () => {
  const p = texturePlacement(32, 32, 64, -256, 0);
  near(p.x, 96); near(p.horizontal, 0);
  assert(p.rebased, "Expected negative wrap");
});
test("wrapping either texture axis requantizes both native angle channels", () => {
  const p = texturePlacement(32, 32, 63, 256, 3);
  near(p.x, 94); near(p.y, 97);
  near(p.horizontal, -4); near(p.vertical, 2);
  const untouched = texturePlacement(32, 32, 63, 0, 3);
  near(untouched.vertical, 3);
});
test("texture wrapping happens only when the full window exceeds the tile", () => {
  const edge = texturePlacement(128, 128, 128, 64, -64);
  near(edge.x, 128); near(edge.y, 0);
  assert(!edge.rebased, "Exact boundary should not wrap");
  const wrapped = texturePlacement(128, 128, 128, 65, -65);
  near(wrapped.x, 1); near(wrapped.y, 127);
  near(wrapped.horizontal, -63); near(wrapped.vertical, 63);
});
test("non-dividing texture dimensions use the native half-tile fallback period", () => {
  const p = texturePlacement(96, 160, 64, 256, -256);
  near(p.periodX, 128); near(p.periodY, 128);
  near(p.x, 96); near(p.y, 96);
});
test("bounded texture arithmetic agrees with native loop-shaped wrapping", () => {
  function reference(size, diameter, angle) {
    const count = Math.trunc(256 / size);
    const period = count >= 2 && count * size === 256 ? size * Math.trunc(count / 2) : 128;
    let position = Math.trunc((256 - diameter) / 2) + Math.trunc(angle * diameter / 128);
    while (position < 0) position += period;
    while (position + diameter > 256) position -= period;
    return position;
  }
  for (const size of [1, 32, 64, 96, 128, 160, 256]) {
    for (const diameter of [1, 2, 31, 63, 64, 127, 128]) {
      for (const angle of [-32767, -513, -256, -3, 0, 3, 256, 513, 32767]) {
        const p = texturePlacement(size, size, diameter, angle, -angle);
        near(p.x, reference(size, diameter, angle)); near(p.y, reference(size, diameter, -angle));
      }
    }
  }
});
const textureFixture = { width: 32, height: 64, data: new Uint8ClampedArray(32 * 64 * 4) };
for (let y = 0; y < textureFixture.height; y++) {
  for (let x = 0; x < textureFixture.width; x++) {
    textureFixture.data.set([x, y, (x + y) % 256, 255], (y * textureFixture.width + x) * 4);
  }
}
test("texture sampling repeats original pixels without rescaling or mutation", () => {
  const before = textureFixture.data.slice();
  const result = sampleTexture(textureFixture, 64);
  near(result.width, 64); near(result.height, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const offset = (y * 64 + x) * 4;
      near(result.data[offset], (96 + x) % 32);
      near(result.data[offset + 1], (96 + y) % 64);
      near(result.data[offset + 3], 255);
    }
  }
  assert(before.every((value, index) => value === textureFixture.data[index]), "Source pixels changed");
});
test("texture sampling advances source texels with manual accumulated angles", () => {
  const result = sampleTexture(textureFixture, 64, 2, -2);
  near(result.data[0], 1); near(result.data[1], 31);
});
test("texture placement rejects unsupported bounds and malformed pixels", () => {
  const attempts = [
    () => texturePlacement(0, 32, 64), () => texturePlacement(257, 32, 64),
    () => texturePlacement(32, 32, 129), () => texturePlacement(32, 32, 0),
    () => texturePlacement(32, 32, 64, NaN), () => texturePlacement(32, 32, 64, 32768),
    () => texturePlacement(32, 32, 64, 1.5), () => texturePlacement(32, 32, 64, 0, Infinity),
    () => sampleTexture({ ...textureFixture, data: new Uint8ClampedArray(4) }, 64),
    () => sampleTexture({ ...textureFixture, data: [] }, 64),
  ];
  for (const attempt of attempts) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Unsupported texture input accepted");
  }
});

test("packed rotations use native signed-byte axis order", () => {
  assert(JSON.stringify(rotationBasis([0, 0, 0])) === JSON.stringify([[256, 0, 0], [0, 256, 0], [0, 0, 256]]), "Identity mismatch");
  const yaw = rotationBasis([0, 64, 0]);
  near(yaw[0][2], -256); near(yaw[2][0], 256);
  const pitch = rotationBasis([64, 0, 0]);
  near(pitch[1][2], -256); near(pitch[2][1], 256);
  const roll = rotationBasis([0, 0, 64]);
  near(roll[0][1], -256); near(roll[1][0], 256);
});
test("packed rotations preserve native arithmetic right-shift rounding", () => {
  const basis = rotationBasis([1, 1, 1]);
  assert(JSON.stringify(basis) === JSON.stringify([[256, -7, -6], [6, 256, -6], [6, 5, 256]]),
    `Unexpected quantized basis ${JSON.stringify(basis)}`);
});
test("raw texture trace starts from identity and accumulates frame-relative changes", () => {
  const trace = rawOrientationTrace([[0, 32, 0], [0, 64, 0], [0, 64, 0]], 32, 32, 64);
  near(trace[0].deltaX, 32); near(trace[1].deltaX, 32); near(trace[2].deltaX, 0);
  near(trace[2].horizontal, 64);
});
test("raw texture trace handles signed-byte seam without a full turn", () => {
  const trace = rawOrientationTrace([[0, 127, 0], [0, -128, 0], [0, -127, 0]], 32, 32, 64);
  near(trace[1].deltaX, 1); near(trace[2].deltaX, 1);
});
test("integer-zero matrix truncation cannot become negative-zero atan2", () => {
  const trace = rawOrientationTrace([[23, -69, -118], [52, 123, 87]], 32, 32, 64);
  near(trace[1].deltaY, 128);
});
test("raw texture trace carries wrapped state into the following frame", () => {
  const trace = rawOrientationTrace([[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0], [0, 64, 0]], 32, 32, 128);
  near(trace[0].horizontal, 64);
  near(trace[1].horizontal, 128);
  near(trace[1].placement.horizontal, 0);
  near(trace[2].horizontal, 64);
  near(trace[4].horizontal, 64);
});
test("raw texture trace vertical channel uses relative basis and preserves pure roll", () => {
  const pitch = rawOrientationTrace([[32, 0, 0], [64, 0, 0]], 32, 32, 64);
  near(pitch[0].deltaY, 32); near(pitch[1].deltaY, 32);
  const roll = rawOrientationTrace([[0, 0, 32], [0, 0, 64]], 32, 32, 64);
  near(roll[0].deltaX, 0); near(roll[0].deltaY, 0);
  near(roll[1].deltaX, 0); near(roll[1].deltaY, 0);
});
test("raw texture traces are deterministic for scrubbing and do not mutate input", () => {
  const rotations = [[12, -45, 9], [14, -46, 10], [20, -43, 12]];
  const original = JSON.stringify(rotations);
  const first = rawOrientationTrace(rotations, 32, 64, 63);
  const second = rawOrientationTrace(rotations, 32, 64, 63);
  assert(JSON.stringify(first) === JSON.stringify(second), "Scrub trace depends on previous run");
  assert(JSON.stringify(rotations) === original, "Raw rotations mutated");
});
test("raw orientation rejects unbounded and malformed input", () => {
  for (const rotations of [[], new Array(4097).fill([0, 0, 0]), [[128, 0, 0]], [[0, -129, 0]], [[1.5, 0, 0]], [[0, 0]], [[0, 0, NaN]]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations, 32, 32, 64); } catch { rejected = true; }
    assert(rejected, "Malformed raw orientation accepted");
  }
});

const baseBody = {
  baseBallCount: 1, balls: [{ radius: 16, color: "#ff0000", colorIndex: 65, texture: 0, visible: true }],
  lines: [], frames: [[[0, 0, 0]], [[10, 0, 0]]],
  frameRotations: [[[0, 0, 0]], [[0, 32, 0]]],
};
test("body texture requests include only visible eligible base balls and deduplicate", () => {
  const requests = bodyTextureRequests(baseBody);
  assert(requests.size === 1 && requests.has("0:65"), "Missing texture request");
  for (const change of [{ visible: false }, { radius: 0 }, { texture: -1 }, { colorIndex: 244 }]) {
    assert(bodyTextureRequests({ ...baseBody, balls: [{ ...baseBody.balls[0], ...change }] }).size === 0,
      "Ineligible ball requested a texture");
  }
});
test("body preview fails rather than rendering a partial missing coat", () => {
  let rejected = false;
  try { new BaseTexturePreview(baseBody, new Map()); } catch { rejected = true; }
  assert(rejected, "Missing body texture was silently skipped");
});
test("body preview draws recolored pixels and leaves source model unchanged", () => {
  const before = JSON.stringify(baseBody);
  const texture = { width: 32, height: 32, data: new Uint8ClampedArray(32 * 32 * 4) };
  for (let i = 0; i < texture.data.length; i += 4) texture.data.set([20, 180, 70, 255], i);
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", texture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0);
  const pixel = ctx.getImageData(64, 71, 1, 1).data;
  assert(pixel[0] === 20 && pixel[1] === 180 && pixel[2] === 70, "Texture pixel was tinted by prototype gradient");
  assert(JSON.stringify(baseBody) === before, "Body preview mutated geometry");
});
test("body preview flat-color switch preserves previous renderer behavior exactly", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const a = new OffscreenCanvas(128, 128).getContext("2d");
  const b = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(a, 0, false);
  drawModel(b, { ...baseBody, frames: [baseBody.frames[0]] },
    { time: 0, angle: 0, scale: .75, x: 64, y: 83, centered: true });
  const pa = a.getImageData(0, 0, 128, 128).data;
  const pb = b.getImageData(0, 0, 128, 128).data;
  assert(pa.every((value, i) => value === pb[i]), "Flat comparison changed baseline pixels");
});
test("body preview scrubbing is deterministic and changes original sampled pixels", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 128, 128).data;
  const images = preview.images;
  preview.draw(ctx, 0);
  assert(preview.images === images, "Same frame rebuilt cached sampled images");
  preview.draw(ctx, 1);
  const second = ctx.getImageData(0, 0, 128, 128).data;
  assert(first.some((value, i) => value !== second[i]), "Raw frame rotation did not change sampled coat");
  preview.draw(ctx, 0);
  const again = ctx.getImageData(0, 0, 128, 128).data;
  assert(first.every((value, i) => value === again[i]), "Backward scrub lost orientation state");
});
test("body preview rejects mismatched frames, attachments and unsupported sizes", () => {
  const invalid = [
    { ...baseBody, baseBallCount: 2 },
    { ...baseBody, frameRotations: [] },
    { ...baseBody, frameRotations: [[[0, 128, 0]], [[0, 0, 0]]] },
    { ...baseBody, lines: [{ start: 0, end: 1 }] },
    { ...baseBody, balls: [{ ...baseBody.balls[0], radius: 100 }] },
  ];
  for (const model of invalid) {
    let rejected = false;
    try { new BaseTexturePreview(model, new Map([["0:65", textureFixture]])); } catch { rejected = true; }
    assert(rejected, "Invalid body preview accepted");
  }
});

const attachmentBall = {
  radius: 8, visible: true, texture: 0, colorIndex: 65, color: "#ff0000",
  parent: 0, offset: [10, 0, 0], addGroup: 0,
};
const attachmentBody = {
  ...baseBody,
  frames: [[[100, 200, 300]], [[100, 200, 300]]],
  frameRotations: [[[0, 0, 0]], [[0, 64, 0]]],
  attachments: { balls: [attachmentBall], lines: [] },
};
test("raw attachment rotation uses the native axis order and per-stage signed shifts", () => {
  for (const [rotation, expected] of [
    [[0, 64, 0], [41, -23, -17]],
    [[0, 0, 64], [-23, -17, 41]],
    [[64, 0, 0], [17, 41, 23]],
    [[1, 1, 1], [16, -24, 40]],
  ]) {
    assert(JSON.stringify(rotateRawPoint([17, -23, 41], rotation)) === JSON.stringify(expected),
      `Incorrect attachment rotation for ${rotation}`);
  }
  const basis = rotationBasis([1, 1, 1]);
  const matrixResult = [0, 1, 2].map(axis =>
    Math.floor([17, -23, 41].reduce((sum, value, i) => sum + value * basis[i][axis], 0) / 256));
  assert(JSON.stringify(matrixResult) !== JSON.stringify([16, -24, 40]), "Fixture must distinguish rounded matrix shortcut");
});
test("raw point rotation preserves inputs and rejects fractional or out-of-range offsets", () => {
  const point = [17, -23, 41], rotation = [1, 1, 1];
  rotateRawPoint(point, rotation);
  assert(point.join() === "17,-23,41" && rotation.join() === "1,1,1", "Input changed");
  for (const point of [[0, .5, 0], [32768, 0, 0], [0, 0], [NaN, 0, 0]]) {
    let rejected = false;
    try { rotateRawPoint(point, rotation); } catch { rejected = true; }
    assert(rejected, "Unsupported offset was silently rounded");
  }
});
test("raw added balls inherit parent bytes and rotate offsets before translating", () => {
  const before = JSON.stringify(attachmentBody);
  const model = rawAttachmentModel(attachmentBody);
  assert(model.frames[0][1].join() === "110,200,300", "Identity attachment translation");
  assert(model.frames[1][1].join() === "100,200,290", "Rotated attachment translation");
  assert(model.frameRotations[1][1].join() === "0,64,0", "Rotation bytes not inherited");
  assert(model.frameRotations[1][1] !== model.frameRotations[1][0], "Child rotation aliases parent");
  assert(JSON.stringify(attachmentBody) === before, "Base-only model was mutated");
});
test("raw chained attachments use the immediate parent without rotating its position twice", () => {
  const model = rawAttachmentModel({
    ...attachmentBody,
    attachments: { balls: [attachmentBall, { ...attachmentBall, parent: 1, offset: [0, 0, 20] }], lines: [] },
  });
  assert(model.frames[1][2].join() === "120,200,290", "Chained attachment misplaced");
  assert(model.frameRotations[1][2].join() === "0,64,0", "Chained rotation compounded instead of copied");
});
test("raw attachments preserve omitted parents but keep inactive groups hidden", () => {
  const model = rawAttachmentModel({
    ...attachmentBody, balls: [{ ...baseBody.balls[0], visible: false }],
    attachments: { balls: [attachmentBall, { ...attachmentBall, addGroup: 1, visible: false }], lines: [] },
  });
  assert(model.balls[1].visible && model.frames[1][1].join() === "100,200,290", "Omitted parent lost attachment");
  assert(!model.balls[2].visible && model.frames[1][2].join() === "20480,20480,20480", "Inactive group lacks sentinel");
});
test("raw attachment coordinates reproduce native signed 16-bit addition wrap", () => {
  const model = rawAttachmentModel({
    ...attachmentBody, frames: [[[32760, -32760, 0]]], frameRotations: [[[0, 0, 0]]],
    attachments: { balls: [{ ...attachmentBall, offset: [20, -20, 0] }], lines: [] },
  });
  assert(model.frames[0][1].join() === "-32756,32756,0", "Native signed word wrap missing");
});
test("raw attachments reject forward references, cycles and inactive ancestors", () => {
  const invalid = [
    [{ ...attachmentBall, parent: 1 }],
    [{ ...attachmentBall, parent: -1 }],
    [{ ...attachmentBall, addGroup: 1 }],
    [{ ...attachmentBall, visible: false, addGroup: 1 }, { ...attachmentBall, parent: 1 }],
    [{ ...attachmentBall, offset: [0, 1.25, 0] }],
  ];
  for (const balls of invalid) {
    let rejected = false;
    try { rawAttachmentModel({ ...attachmentBody, attachments: { balls, lines: [] } }); }
    catch { rejected = true; }
    assert(rejected, "Invalid attachment graph accepted");
  }
});
test("raw attachment lines retain base IDs and reject absent endpoints", () => {
  const line = { start: 0, end: 1, startWidth: 1, endWidth: 1, color: "#112233", leftColor: null, rightColor: null };
  const model = rawAttachmentModel({ ...attachmentBody, attachments: { balls: [attachmentBall], lines: [line] } });
  assert(model.lines[0] === line && model.balls.length === 2 && model.baseBallCount === 1, "Ball/line IDs shifted");
  let rejected = false;
  try { rawAttachmentModel({ ...attachmentBody, attachments: { balls: [attachmentBall], lines: [{ ...line, end: 2 }] } }); }
  catch { rejected = true; }
  assert(rejected, "Missing line endpoint accepted");
});
test("added-ball coats get independent traces and preserve backward scrubbing", () => {
  const model = rawAttachmentModel(attachmentBody);
  const preview = new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  assert(preview.traces.size === 2, "Added-ball coat trace missing");
  assert(preview.traces.get(0).diameter === 24 && preview.traces.get(1).diameter === 12,
    "Child did not use its own sampling diameter");
  const ctx = new OffscreenCanvas(128, 128).getContext("2d", { willReadFrequently: true });
  preview.draw(ctx, 0);
  const a = ctx.getImageData(0, 0, 128, 128).data;
  preview.draw(ctx, 1);
  const b = ctx.getImageData(0, 0, 128, 128).data;
  preview.draw(ctx, 0);
  const again = ctx.getImageData(0, 0, 128, 128).data;
  assert(a.some((v, i) => v !== b[i]) && a.every((v, i) => v === again[i]), "Attachment scrub is not deterministic");
});

const projectionBody = {
  ...baseBody, baseBallCount: 2, balls: [baseBody.balls[0], baseBody.balls[0]],
  frames: [[[0, 0, 0], [100, 0, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
  attachments: { balls: [{ ...attachmentBall, parent: 1 }], lines: [] },
  projections: [{ anchor: 0, target: 1, percent: 50 }],
};
test("Project Ball preserves prior modes exactly when disabled", () => {
  assert(prepareBodyModel(projectionBody) === projectionBody, "Default preview changed");
  assert(JSON.stringify(prepareBodyModel(projectionBody, { attachments: true })) ===
    JSON.stringify(rawAttachmentModel(projectionBody)), "Raw attachment mode changed");
});
test("Project Ball uses anchor-relative signed truncation on all coordinates", () => {
  const model = prepareBodyModel({
    ...projectionBody, frames: [[[10, 20, 30], [7, 27, -1]]],
  }, { projections: true });
  assert(model.frames[0][0].join() === "10,20,30", "Anchor was moved");
  assert(model.frames[0][1].join() === "9,23,15", "Projection used floor or rounded absolute coordinates");
});
test("Project Ball preserves duplicate rows and sequential dependencies", () => {
  const model = prepareBodyModel({
    ...projectionBody, projections: [
      { anchor: 0, target: 1, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
      { anchor: 1, target: 0, percent: 0 },
    ],
  }, { projections: true });
  assert(model.frames[0][0][0] === 25 && model.frames[0][1][0] === 25, "Rows were deduplicated or applied simultaneously");
});
test("Project Ball accepts zero, identity, expansion, negative and self projections", () => {
  for (const [percent, expected] of [[0, 0], [100, 100], [150, 150], [-50, -50]]) {
    const model = prepareBodyModel({
      ...projectionBody, projections: [{ anchor: 0, target: 1, percent }],
    }, { projections: true });
    assert(model.frames[0][1][0] === expected, `Incorrect projection percentage ${percent}`);
  }
  const model = prepareBodyModel({
    ...projectionBody, projections: [{ anchor: 1, target: 1, percent: -2147483648 }],
  }, { projections: true });
  assert(model.frames[0][1][0] === 100, "Self projection changed position");
});
test("Project Ball reproduces native signed product overflow and coordinate wrapping", () => {
  const overflow = prepareBodyModel({
    ...projectionBody, frames: [[[32767, 0, 0], [-32768, 0, 0]]],
    projections: [{ anchor: 0, target: 1, percent: 2147483647 }],
  }, { projections: true });
  assert(overflow.frames[0][1][0] === -11142, "32-bit product overflow differs from native");
  const wrap = prepareBodyModel({
    ...projectionBody, frames: [[[30000, 0, 0], [32760, 0, 0]]],
    projections: [{ anchor: 0, target: 1, percent: 200 }],
  }, { projections: true });
  assert(wrap.frames[0][1][0] === -30016, "Signed short result did not wrap");
});
test("Project Ball separates base and added passes even when their rows are interleaved", () => {
  const source = { ...projectionBody, projections: [
    { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
  ] };
  const model = prepareBodyModel(source, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 50 && model.frames[0][2][0] === 30, "Attachment was not built between passes");
  assert(model.projectionStats.base === 1 && model.projectionStats.added === 1 && model.projectionStats.excluded === 0,
    "Projection pass counts are wrong");
  const base = prepareBodyModel(source, { projections: true });
  assert(base.frames[0].length === 2 && base.frames[0][1][0] === 50 &&
    base.projectionStats.excluded === 1 && base.projectionStats.added === 0, "Base-only mode silently applied added rows");
});
test("Project Ball does not rebuild children after moving an attachment", () => {
  const model = prepareBodyModel({
    ...projectionBody,
    attachments: { balls: [{ ...attachmentBall, parent: 1 }, { ...attachmentBall, parent: 2 }], lines: [] },
    projections: [{ anchor: 0, target: 2, percent: 50 }],
  }, { projections: true, attachments: true });
  assert(model.frames[0][2][0] === 55 && model.frames[0][3][0] === 120, "Children were incorrectly reattached after projection");
});
test("Project Ball supports added-to-base rules only in the second pass", () => {
  const model = prepareBodyModel({
    ...projectionBody, projections: [{ anchor: 2, target: 1, percent: 50 }],
  }, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 105 && model.frames[0][2][0] === 110, "Added-to-base projection order is wrong");
});
test("Project Ball retains hidden base anchors, sizes, rotation bytes and source models", () => {
  const source = { ...projectionBody, balls: [{ ...baseBody.balls[0], visible: false }, baseBody.balls[0]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 50 && model.frames[0][2][0] === 60, "Hidden anchor was ignored");
  assert(model.balls[0].radius === source.balls[0].radius && !model.balls[0].visible, "Ball properties changed");
  assert(JSON.stringify(model.frameRotations[0].slice(0, 2)) === JSON.stringify(source.frameRotations[0]), "Rotation bytes changed");
  assert(JSON.stringify(source) === before, "Input model changed");
});
test("Project Ball rejects malformed metadata, unsupported points and inactive group references", () => {
  const invalid = [
    { ...projectionBody, projections: undefined },
    { ...projectionBody, projections: Array(513).fill(projectionBody.projections[0]) },
    { ...projectionBody, projections: [{ anchor: 0, target: 3, percent: 50 }] },
    { ...projectionBody, projections: [{ anchor: -1, target: 1, percent: 50 }] },
    { ...projectionBody, projections: [{ anchor: 0, target: 1, percent: 50.5 }] },
    { ...projectionBody, projections: [{ anchor: 0, target: 1, percent: 2147483648 }] },
    { ...projectionBody, frames: [[[.5, 0, 0], [100, 0, 0]]] },
    { ...projectionBody, frames: [[[32768, 0, 0], [100, 0, 0]]] },
    { ...projectionBody, attachments: { balls: [{ ...attachmentBall, addGroup: 1, visible: false }], lines: [] },
      projections: [{ anchor: 2, target: 1, percent: 50 }] },
  ];
  for (const source of invalid) {
    let rejected = false;
    try { prepareBodyModel(source, { projections: true, attachments: true }); } catch { rejected = true; }
    assert(rejected, "Invalid Project Ball input accepted");
  }
});
test("Project Ball moves rendered textured geometry without changing per-ball texture traces", () => {
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(prepareBodyModel(projectionBody, { attachments: true }), pixels);
  const projected = new BaseTexturePreview(prepareBodyModel(projectionBody, { attachments: true, projections: true }), pixels);
  const ctx = new OffscreenCanvas(256, 128).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const before = ctx.getImageData(0, 0, 256, 128).data;
  projected.draw(ctx, 0);
  const after = ctx.getImageData(0, 0, 256, 128).data;
  assert(before.some((value, i) => value !== after[i]), "Projection did not affect drawn pixels");
  assert(JSON.stringify(raw.traces.get(2).trace) === JSON.stringify(projected.traces.get(2).trace), "Projection altered coat rotation");
});

const movementBody = {
  ...projectionBody,
  frames: [[[0, 0, 0], [110, 0, 0]], [[0, 0, 0], [110, 0, 0]]],
  rawFrames: [[[0, 0, 0], [100, 0, 0]], [[0, 0, 0], [100, 0, 0]]],
  frameRotations: [[[0, 64, 0], [0, 0, 0]], [[0, 0, 64], [0, 64, 0]]],
  moves: [{ target: 1, reference: 0, offset: [10, 0, 0] }],
};
test("native Move uses the declared reference rotation, not the target rotation", () => {
  const model = prepareBodyModel(movementBody, { moves: true });
  assert(model.frames[0][1].join() === "100,0,-10", "Reference yaw ignored");
  assert(model.frames[1][1].join() === "100,-10,0", "Reference roll ignored or target yaw used");
  assert(model.moveStats.rules === 1, "Move count absent");
});
test("native Move replaces fixed shifts from fresh raw coordinates rather than applying both", () => {
  const model = prepareBodyModel({ ...movementBody, frames: [[[999, 0, 0], [999, 0, 0]], [[999, 0, 0], [999, 0, 0]]] },
    { moves: true });
  assert(model.frames[0][0][0] === 0 && model.frames[0][1].join() === "100,0,-10", "Prototype shifts leaked into raw Move");
  assert(prepareBodyModel(movementBody) === movementBody, "Opt-out changed baseline");
});
test("native Move self references use target bytes and hidden references stay usable", () => {
  const model = prepareBodyModel({
    ...movementBody, balls: [{ ...movementBody.balls[0], visible: false }, movementBody.balls[1]],
    moves: [{ target: 1, reference: 1, offset: [10, 0, 0] }, { target: 1, reference: 0, offset: [10, 0, 0] }],
  }, { moves: true });
  assert(model.frames[0][1].join() === "110,0,-10", "Self/hidden reference Move failed");
});
test("native Move does not translate by the reference position or change reference angles", () => {
  const model = prepareBodyModel({
    ...movementBody,
    moves: [{ target: 0, reference: 1, offset: [5, 0, 0] }, movementBody.moves[0]],
  }, { moves: true });
  assert(model.frames[0][0][0] === 5 && model.frames[0][1].join() === "100,0,-10", "Reference position affected offset rotation");
  assert(JSON.stringify(model.frameRotations) === JSON.stringify(movementBody.frameRotations), "Move changed rotation bytes");
});
test("native Move preserves repeated rows and wraps signed 16-bit position writes", () => {
  const move = { target: 1, reference: 0, offset: [20, -20, 0] };
  const model = prepareBodyModel({
    ...movementBody, frames: [[[0, 0, 0], [0, 0, 0]]],
    rawFrames: [[[0, 0, 0], [32760, -32760, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
    moves: [move, move],
  }, { moves: true });
  assert(model.frames[0][1].join() === "-32736,32736,0", "Repeated Move or word wrapping changed");
});
test("native Move runs before both projection passes and attachment construction", () => {
  const model = prepareBodyModel({
    ...movementBody, projections: [
      { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
    ],
  }, { moves: true, projections: true, attachments: true });
  assert(model.frames[0][1].join() === "50,0,-5", "Base projection did not use moved coordinates");
  assert(model.frames[0][2].join() === "30,0,-2", "Attachment/projection order is wrong");
  assert(model.moveStats.rules === 1 && model.projectionStats.added === 1, "Pipeline stats were lost");
});
test("native Move preserves input frames, rules, colors, sizes and texture traces", () => {
  const before = JSON.stringify(movementBody);
  const model = prepareBodyModel(movementBody, { moves: true, attachments: true });
  assert(JSON.stringify(movementBody) === before, "Move mutated source metadata or frames");
  assert(model.balls[1] === movementBody.balls[1], "Move replaced ball appearance");
  const pixels = new Map([["0:65", textureFixture]]);
  const a = new BaseTexturePreview(prepareBodyModel(movementBody, { attachments: true }), pixels);
  const b = new BaseTexturePreview(model, pixels);
  assert(JSON.stringify(a.traces.get(1).trace) === JSON.stringify(b.traces.get(1).trace), "Move changed texture orientation");
});
test("native Move accepts an empty rule list and reports zero rather than inventing shifts", () => {
  const model = prepareBodyModel({ ...movementBody, moves: [] }, { moves: true });
  assert(model.moveStats.rules === 0 && JSON.stringify(model.frames) === JSON.stringify(movementBody.rawFrames),
    "Empty Move did not preserve raw input");
});
test("native Move rejects malformed metadata and mismatched or fractional raw frames", () => {
  const invalid = [
    { ...movementBody, rawFrames: undefined },
    { ...movementBody, rawFrames: [movementBody.rawFrames[0]] },
    { ...movementBody, rawFrames: [[[0, 0, 0]], [[0, 0, 0]]] },
    { ...movementBody, rawFrames: [[[.5, 0, 0], [0, 0, 0]], movementBody.rawFrames[1]] },
    { ...movementBody, moves: Array(513).fill(movementBody.moves[0]) },
    { ...movementBody, moves: [{ target: 1, reference: 2, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 2, reference: 0, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 1, reference: -1, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 1, reference: 0, offset: [.5, 0, 0] }] },
  ];
  for (const source of invalid) {
    let rejected = false;
    try { prepareBodyModel(source, { moves: true }); } catch { rejected = true; }
    assert(rejected, "Invalid native Move input accepted");
  }
});
test("native Move changes visible geometry and remains deterministic while scrubbing", () => {
  const preview = new BaseTexturePreview(prepareBodyModel(movementBody, { moves: true, attachments: true }),
    new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  const next = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== next[i]) && first.every((v, i) => v === back[i]), "Move scrub lost deterministic geometry");
});

const headBody = {
  ...movementBody,
  balls: [{ ...baseBody.balls[0], radius: 16 }, { ...baseBody.balls[0], radius: 18 }],
  head: { percent: 120, balance: 10, pivot: 0, balls: [1], baseSizes: [32, 31], sizeOffsets: [0, 5] },
  attachments: {
    ...movementBody.attachments,
    balls: [{ ...movementBody.attachments.balls[0], sizeValue: 4, sizeReference: 1, radius: 20 }],
  },
};
test("head enlargement separates point percentage from BHD size percentage", () => {
  const model = prepareBodyModel(headBody, { head: true, moves: true });
  assert(model.frames[0][1].join() === "110,0,-10", "Head spacing/balance or Move order is wrong");
  assert(model.balls[1].radius === 22.5, "Must truncate 31 * 130/100 before adding breed delta 5");
  assert(model.balls[0].radius === 16 && model.frames[0][0].join() === "0,0,0", "Nonhead changed");
  assert(model.headStats.pointPercent === 110 && model.headStats.sizePercent === 130, "Head stats lost");
});
test("head caller skips point enlargement at 100 even with nonzero balance", () => {
  for (const [balance, radius] of [[10, 19.5], [-3, 17.5]]) {
    const source = { ...headBody, head: { ...headBody.head, percent: 100, balance } };
    const model = prepareBodyModel(source, { head: true, moves: true });
    assert(model.frames[0][1].join() === "100,0,-10" && !model.headStats.positions, "Native caller guard ignored");
    assert(model.balls[1].radius === radius, "Caller guard incorrectly skipped size scaling");
  }
});
test("head enlargement uses raw frames then fixed shifts when native Move is off", () => {
  const model = prepareBodyModel(headBody, { head: true });
  assert(model.frames[0][1].join() === "120,0,0", "Fixed Move applied before head or applied twice");
  assert(!model.moveStats, "Fixed Move incorrectly reported as native");
  assert(prepareBodyModel(headBody) === headBody, "Head opt-out changed baseline");
});
test("head enlargement precedes both projection passes and attachment construction", () => {
  const source = {
    ...headBody, projections: [
      { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
    ],
  };
  const model = prepareBodyModel(source, { head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][1].join() === "55,0,-5", "Base projection lost head/Move changes");
  assert(model.frames[0][2].join() === "32,0,-2", "Second projection/attachment order is wrong");
  assert(model.balls[2].radius === 24.5, "Added reference did not follow adjusted preview radius");
  assert(model.headStats && model.moveStats && model.projectionStats, "Combined statistics lost");
});
test("head projection preserves negative truncation, signed overflow and hidden pivots", () => {
  const source = {
    ...headBody, balls: [{ ...headBody.balls[0], visible: false }, headBody.balls[1]],
    frames: [[[0, 0, 0], [0, 0, 0]]], rawFrames: [[[10, 20, 30], [7, 27, -1]]],
    frameRotations: [[[0, 0, 0], [0, 0, 0]]], moves: [],
    head: { ...headBody.head, percent: 50, balance: 0 },
  };
  const model = prepareBodyModel(source, { head: true, moves: true });
  assert(model.frames[0][1].join() === "9,23,15", "Head used floor rather than signed truncation");
  assert(model.balls[1].radius === 10, "BHD size truncation is wrong");
  const overflow = prepareBodyModel({
    ...source, rawFrames: [[[32767, 0, 0], [-32768, 0, 0]]],
    head: { ...source.head, percent: 2147483647 },
  }, { head: true, moves: true });
  assert(overflow.frames[0][1][0] === -11142, "Native signed product overflow lost");
});
test("head scale sum and difference use signed 32-bit arithmetic", () => {
  const model = prepareBodyModel({
    ...headBody, moves: [],
    head: { ...headBody.head, percent: 2147483647, balance: -1, baseSizes: [32, 2], sizeOffsets: [0, 0] },
  }, { head: true, moves: true });
  assert(model.headStats.pointPercent === -2147483648 && model.balls[1].radius === 0, "Head arithmetic did not wrap");
});
test("head enlargement is pure and changes sampling diameter without changing raw rotations", () => {
  const before = JSON.stringify(headBody);
  const model = prepareBodyModel(headBody, { head: true, moves: true, attachments: true });
  assert(JSON.stringify(headBody) === before, "Head mutated input data");
  assert(JSON.stringify(model.frameRotations.slice(0).map(frame => frame.slice(0, 2))) ===
    JSON.stringify(headBody.frameRotations), "Head altered base rotation bytes");
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(headBody, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  assert(raw.traces.get(1).diameter === 27 && preview.traces.get(1).diameter === 34,
    "Texture sampler did not use head-adjusted diameter");
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Head preview did not change pixels or scrub deterministically");
});
test("head enlargement rejects malformed membership, sizes, raw frames and attachment references", () => {
  for (const change of [
    { head: undefined }, { head: { ...headBody.head, balls: [1, 1] } },
    { head: { ...headBody.head, balls: [-1] } }, { head: { ...headBody.head, pivot: 2 } },
    { head: { ...headBody.head, percent: 1.5 } }, { head: { ...headBody.head, balance: 2147483648 } },
    { head: { ...headBody.head, baseSizes: [32] } }, { head: { ...headBody.head, sizeOffsets: [0, NaN] } },
    { rawFrames: undefined }, { rawFrames: [[[.5, 0, 0], [0, 0, 0]], headBody.rawFrames[1]] },
    { attachments: { balls: [{ ...headBody.attachments.balls[0], sizeReference: 2 }], lines: [] } },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...headBody, ...change }, { head: true }); } catch { rejected = true; }
    assert(rejected, "Invalid head metadata was accepted");
  }
});
test("head enlargement refuses oversized texture samples instead of silently clamping", () => {
  let rejected = false;
  try {
    const model = prepareBodyModel({ ...headBody, head: { ...headBody.head, percent: 1000 } }, { head: true });
    new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  } catch { rejected = true; }
  assert(rejected, "Oversized head texture was silently clamped");
});

function extensionBody(species = "cat", body = 10, face = 5) {
  const frames = [[3, 4, 0], [4, 0, 3]].map(direction => {
    const points = Array.from({ length: 67 }, () => [0, 0, 0]);
    points[species === "cat" ? 6 : 50] = [...direction];
    points[species === "cat" ? 29 : 53] = [...direction];
    return points;
  });
  return {
    species, baseBallCount: 67, balls: Array.from({ length: 67 }, () => ({ ...baseBody.balls[0] })),
    frames, rawFrames: frames, frameRotations: frames.map(() => Array.from({ length: 67 }, () => [0, 0, 0])),
    lines: [], attachments: { balls: [], lines: [] }, moves: [], projections: [], extensions: { body, face },
  };
}
test("body extension moves the exact species rear/tail/limb set and half-shifts the belly", () => {
  for (const [species, ids, belly] of [
    ["cat", [0, 1, 3, 25, 26, 32, 33, 34, 35, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54], 2],
    ["dog", [0, 12, 16, 19, 20, 21, 22, 24, 36, 40, 43, 44, 45, 46, 49, 57, 58, 59, 60, 61, 62], 48],
  ]) {
    const source = extensionBody(species, 10, 0);
    const model = prepareBodyModel(source, { extensions: true });
    source.rawFrames[0].forEach((point, id) => {
      const delta = ids.includes(id) ? [-6, -8, 0] : id === belly ? [-3, -4, 0] : [0, 0, 0];
      assert(model.frames[0][id].join() === point.map((v, axis) => v + delta[axis]).join(),
        `${species} body changed wrong ball ${id}`);
    });
    assert(model.frames[1][species === "cat" ? 3 : 49].join() === "-8,0,-6", "Extension ignored changing pose direction");
  }
});
test("face extension preserves exact species targets including the native duplicate ball 65", () => {
  for (const [species, ids] of [
    ["cat", [4, 5, 7, 30, 31, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62]],
    ["dog", [15, 17, 39, 41, 51, 55, 56, 63, 64]],
  ]) {
    const source = extensionBody(species, 0, 5);
    source.balls[65].visible = false;
    const model = prepareBodyModel(source, { extensions: true });
    source.rawFrames[0].forEach((point, id) => {
      const delta = ids.includes(id) ? [-3, -4, 0] : id === 65 ? [-6, -8, 0] : [0, 0, 0];
      assert(model.frames[0][id].join() === point.map((v, axis) => v + delta[axis]).join(),
        `${species} face changed wrong ball ${id}`);
    });
    assert(model.frames[0][66].join() === "0,0,0", "Duplicate ball 65 was incorrectly changed to ball 66");
  }
});
test("extensions truncate vector length before division and half-offsets toward zero", () => {
  const source = extensionBody("cat", 2, 0);
  source.rawFrames[0][6] = [1, 1, 1];
  const model = prepareBodyModel(source, { extensions: true });
  assert(model.frames[0][3].join() === "-2,-2,-2", "Used untruncated Euclidean length");
  const odd = prepareBodyModel(extensionBody("cat", 4, 0), { extensions: true });
  assert(odd.frames[0][3].join() === "-2,-3,0" && odd.frames[0][2].join() === "-1,-1,0",
    "Used floor or halved extension amount before normalizing");
});
test("negative extension shortens and coincident anchors remain a native no-op", () => {
  const source = extensionBody("dog", -5, -5);
  const model = prepareBodyModel(source, { extensions: true });
  assert(model.frames[0][49].join() === "3,4,0" && model.frames[0][55].join() === "3,4,0", "Negative sign lost");
  source.rawFrames[0][50] = [0, 0, 0];
  source.rawFrames[0][53] = [0, 0, 0];
  const zero = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(zero.frames[0]) === JSON.stringify(source.rawFrames[0]), "Coincident anchors invented a direction");
});
test("extensions wrap vector differences before normalizing and offset shorts before halving", () => {
  const source = extensionBody("cat", 1, 0);
  source.rawFrames[0][6] = [32767, 0, 0];
  source.rawFrames[0][3] = [-32768, 0, 0];
  const difference = prepareBodyModel(source, { extensions: true });
  assert(difference.frames[0][3].join() === "-32767,0,0", "Vector difference was not a signed short");
  source.rawFrames[0][6] = [32761, 0, 0];
  source.rawFrames[0][3] = [32760, 0, 0];
  source.extensions.body = 40000;
  const offset = prepareBodyModel(source, { extensions: true });
  assert(offset.frames[0][3].join() === "-7240,0,0" && offset.frames[0][2].join() === "12768,0,0",
    "Offset or position did not wrap before belly half-offset");
});
test("extension products and negation use native signed 32-bit arithmetic", () => {
  for (const amount of [2147483647, -2147483648]) {
    const model = prepareBodyModel(extensionBody("cat", amount, 0), { extensions: true });
    assert(model.frames[0][3].join() === "26215,0,0", "Native product overflow or negation changed");
  }
});
test("extensions start from untouched frames and preserve zero/default opt-out behavior", () => {
  const source = extensionBody("cat", 0, 0);
  source.frames = source.frames.map(frame => frame.map(() => [999, 999, 999]));
  const model = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(source.rawFrames), "Prototype shifts leaked into extensions");
  assert(model.extensionStats.body === 0 && model.extensionStats.face === 0, "Neutral extension stats missing");
  assert(prepareBodyModel(source) === source, "Opt-out changed prior preview");
  const missing = { ...source, extensions: undefined };
  assert(prepareBodyModel(missing) === missing, "Disabled option inspected unsupported metadata");
});
test("extensions run before head, Move, both projection passes and raw attachments", () => {
  const source = extensionBody();
  source.head = { percent: 200, balance: 0, pivot: 24, balls: [3, 37], baseSizes: Array(67).fill(32), sizeOffsets: Array(67).fill(0) };
  source.moves = [{ target: 3, reference: 6, offset: [10, 0, 0] }];
  source.frameRotations[0][6] = [0, 64, 0];
  source.attachments = { balls: [{ ...attachmentBall, parent: 3, sizeReference: null }], lines: [] };
  source.projections = [{ anchor: 24, target: 67, percent: 50 }, { anchor: 24, target: 3, percent: 50 }];
  const model = prepareBodyModel(source, { extensions: true, head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][3].join() === "-6,-8,-5", "Body/head/Move/base projection order wrong");
  assert(model.frames[0][37].join() === "-6,-8,0", "Face was not extended before head enlargement");
  assert(model.frames[0][67].join() === "2,-4,-2", "Attachment/second projection order wrong");
  assert(model.extensionStats && model.headStats && model.moveStats && model.projectionStats, "Combined stats lost");
  const fixed = prepareBodyModel(source, { extensions: true });
  assert(fixed.frames[0][3].join() === "4,-8,0" && !fixed.moveStats, "Fixed Move double-applied or rotated");
});
test("extension metadata and raw frame validation reject malformed inputs", () => {
  const source = extensionBody();
  for (const change of [
    { species: "rabbit" }, { species: "__proto__" }, { baseBallCount: 66 }, { extensions: undefined },
    { extensions: { body: 0 } }, { extensions: { body: 1.5, face: 0 } },
    { extensions: { body: 0, face: 2147483648 } }, { extensions: { body: NaN, face: 0 } },
    { rawFrames: undefined }, { rawFrames: [source.rawFrames[0]] },
    { rawFrames: [source.rawFrames[0].slice(1), source.rawFrames[1]] },
    { rawFrames: [source.rawFrames[0].map(() => [.5, 0, 0]), source.rawFrames[1]] },
    { rawFrames: [source.rawFrames[0].map(() => [32768, 0, 0]), source.rawFrames[1]] },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { extensions: true }); } catch { rejected = true; }
    assert(rejected, "Invalid extension metadata was accepted");
  }
});
test("extensions preserve source data, sizes, colors and texture traces while moving pixels", () => {
  const source = extensionBody();
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(source) === before && model.balls === source.balls &&
    model.frameRotations === source.frameRotations, "Extensions mutated source or appearance");
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  for (const [id, state] of preview.traces) {
    assert(JSON.stringify(state.trace) === JSON.stringify(raw.traces.get(id).trace), "Extension changed texture rotation");
  }
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Extensions did not change pixels or remain deterministic");
});

const legChains = {
  cat: { hind: [[42, 1, 33, 26], [41, 0, 32, 25]], front: [[42, 64, 13, 39], [41, 63, 12, 38]] },
  dog: { hind: [[36, 24, 40, 43], [12, 0, 16, 19]], front: [[37, 47, 31, 42], [13, 23, 7, 18]] },
};
function legBody(species = "cat", front = 10, hind = 5) {
  const model = extensionBody(species, 0, 0);
  model.legs = { front, hind };
  model.rawFrames = model.frames = [Array.from({ length: 67 }, () => [0, 0, 0])];
  model.frameRotations = [Array.from({ length: 67 }, () => [0, 0, 0])];
  for (const pair of Object.values(legChains[species])) {
    pair.forEach((chain, side) => chain.forEach((id, joint) => {
      model.rawFrames[0][id] = [side ? 10 : -10, [0, 5, 15, 25][joint], 0];
    }));
  }
  return model;
}
test("static legs rebuild all species chains and translate exactly the native torso sets", () => {
  for (const [species, rear, fore, belly] of [
    ["cat", [3, 43, 44, 45, 46, 47, 48],
      [4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 24, 27, 28, 29, 30, 31, 36, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62, 65, 65], 2],
    ["dog", [49, 57, 58, 59, 60, 61, 62],
      [1, 2, 3, 4, 5, 6, 8, 14, 15, 17, 25, 26, 27, 28, 29, 30, 32, 38, 39, 41, 50, 51, 52, 53, 54, 55, 56, 63, 64, 65, 65], 48],
  ]) {
    const source = legBody(species);
    const expected = structuredClone(source.rawFrames[0]);
    for (const chain of legChains[species].hind) chain.slice(1).forEach((id, joint) => { expected[id][1] = [6, 21, 36][joint]; });
    for (const chain of legChains[species].front) chain.slice(1).forEach((id, joint) => { expected[id][1] = [7, 27, 47][joint]; });
    for (const id of rear) expected[id][1] += 11;
    for (const id of fore) expected[id][1] += 22;
    expected[belly][1] += 16;
    const model = prepareBodyModel(source, { legs: true });
    assert(JSON.stringify(model.frames[0]) === JSON.stringify(expected), `${species} native chain/torso membership differs`);
    assert(model.legStats.front === 10 && model.legStats.hind === 5 && !model.extensionStats, "Independent leg stats lost");
  }
});
test("front and hind parameters remain independent and negative fifths truncate toward zero", () => {
  for (const species of ["cat", "dog"]) {
    const frontOnly = prepareBodyModel(legBody(species, 10, 0), { legs: true });
    const hindOnly = prepareBodyModel(legBody(species, 0, 5), { legs: true });
    const chain = legChains[species];
    assert(frontOnly.frames[0][chain.hind[0][3]][1] === 25 && frontOnly.frames[0][chain.front[0][3]][1] === 47,
      "Front extension changed hind chain");
    assert(hindOnly.frames[0][chain.front[0][3]][1] === 25 && hindOnly.frames[0][chain.hind[0][3]][1] === 36,
      "Hind extension changed front chain");
    const negative = prepareBodyModel(legBody(species, -3, -3), { legs: true });
    for (const pair of Object.values(chain)) {
      assert(negative.frames[0][pair[0][1]][1] === 5 && negative.frames[0][pair[0][3]][1] === 19,
        "Negative one-fifth extension was floored instead of truncated");
    }
  }
});
test("static legs capture original segment directions before reconstructing a bent chain", () => {
  const source = legBody("dog", 0, 10);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, i) => { source.rawFrames[0][id] = [[0, 0, 0], [3, 4, 0], [3, 10, 8], [3, 10, 18]][i]; });
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][chain[1]].join() === "4,5,0" &&
    model.frames[0][chain[2]].join() === "4,17,16" &&
    model.frames[0][chain[3]].join() === "4,17,36", "Bent chain directions were recaptured after earlier joints moved");
});
test("leg shortening rescales whole vectors and does not clamp negative target lengths", () => {
  const source = legBody("dog", 0, -20);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, i) => { source.rawFrames[0][id] = [[0, 0, 0], [3, 4, 0], [3, 10, 8], [3, 10, 18]][i]; });
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][chain[1]].join() === "0,0,0", "Used old vector plus a separately rounded extension");
  assert(model.frames[0][chain[3]].join() === "0,-6,-18", "Negative segment lengths were silently clamped");
});
test("leg torso shifts use differences of truncated joint midpoints, not averaged displacements", () => {
  const source = legBody("dog", 0, 1);
  legChains.dog.hind.forEach((chain, side) => chain.forEach((id, joint) => {
    source.rawFrames[0][id] = [-5 + side + joint, 0, 0];
  }));
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][43][0] === 0 && model.frames[0][19][0] === 1, "Fixture should move both hips by two");
  assert(model.frames[0][49].join() === "1,0,0" && model.frames[0][48].join() === "0,0,0",
    "Midpoint rounding order changed the torso shift");
});
test("leg chains preserve signed-short differences, reconstructed positions and zero-length segments", () => {
  const source = legBody("dog", 0, 5);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, joint) => { source.rawFrames[0][id] = [[32767, 0, 0], [-32768, 0, 0], [-32767, 0, 0], [-32766, 0, 0]][joint]; });
  const wrapped = prepareBodyModel(source, { legs: true });
  assert(wrapped.frames[0][chain[1]][0] === -32767 && wrapped.frames[0][chain[3]][0] === -32755,
    "Leg vector difference or addition did not wrap");
  chain.forEach((id, joint) => { source.rawFrames[0][id] = [0, [0, 0, 10, 20][joint], 0]; });
  const zero = prepareBodyModel(source, { legs: true });
  assert(zero.frames[0][chain[1]][1] === 0 && zero.frames[0][chain[3]][1] === 30,
    "Zero-length segment invented a direction or prevented later reconstruction");
});
test("leg length numerators preserve signed 32-bit overflow", () => {
  for (const [amount, first, end] of [[2147483647, -26214, -26214], [-2147483648, 26216, 26218]]) {
    const source = legBody("dog", amount, 0);
    for (const chain of legChains.dog.front) {
      chain.forEach((id, joint) => { source.rawFrames[0][id] = [0, joint, 0]; });
    }
    const model = prepareBodyModel(source, { legs: true });
    assert(model.frames[0][47][1] === first && model.frames[0][42][1] === end,
      "Leg length addition, product or signed-word output lost native overflow");
  }
});
test("static leg opt-out and neutral parameters preserve existing modes without source mutation", () => {
  const source = legBody("cat", 0, 0);
  source.frames = source.frames.map(frame => frame.map(() => [999, 999, 999]));
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { legs: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(source.rawFrames), "Zero leg parameters changed raw coordinates");
  assert(JSON.stringify(source) === before && prepareBodyModel(source) === source, "Opt-out or source preservation failed");
  const missing = { ...source, legs: undefined };
  assert(prepareBodyModel(missing) === missing, "Disabled leg option validated unused metadata");
  assert(model.balls === source.balls && model.frameRotations === source.frameRotations, "Static legs changed size or rotation");
});
test("leg reconstruction uses the output of body extension rather than resetting to raw frames", () => {
  const source = legBody("cat", 7, 8);
  source.extensions.body = 10;
  source.rawFrames[0][6] = [40, 0, 0];
  const body = prepareBodyModel(source, { extensions: true });
  const expected = prepareBodyModel({ ...source, rawFrames: body.frames }, { legs: true });
  const combined = prepareBodyModel(source, { extensions: true, legs: true });
  assert(JSON.stringify(combined.frames) === JSON.stringify(expected.frames), "Body-before-legs stage output was lost");
  const legsFirst = prepareBodyModel(source, { legs: true });
  const reversed = prepareBodyModel({ ...source, rawFrames: legsFirst.frames }, { extensions: true });
  assert(JSON.stringify(combined.frames) !== JSON.stringify(reversed.frames), "Fixture does not distinguish wrong stage order");
});
test("legs precede face, head, Move, both projection passes and attachments", () => {
  const source = legBody();
  source.extensions.face = 5;
  source.rawFrames[0][37] = [0, -5, 0];
  source.head = { percent: 200, balance: 0, pivot: 24, balls: [37], baseSizes: Array(67).fill(32), sizeOffsets: Array(67).fill(0) };
  source.moves = [{ target: 37, reference: 0, offset: [0, 3, 0] }];
  source.attachments = { balls: [{ ...attachmentBall, parent: 37, sizeReference: null }], lines: [] };
  source.projections = [{ anchor: 24, target: 67, percent: 50 }, { anchor: 24, target: 37, percent: 50 }];
  const model = prepareBodyModel(source, { legs: true, extensions: true, head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][37].join() === "0,14,0" && model.frames[0][67].join() === "5,18,0",
    "Leg/face/head/Move/projection/attachment order is wrong");
  assert(model.legStats && model.extensionStats && model.headStats && model.moveStats && model.projectionStats,
    "Combined leg pipeline statistics lost");
});
test("leg metadata and raw-frame bounds fail explicitly", () => {
  const source = legBody();
  for (const change of [
    { legs: undefined }, { legs: { front: 0 } }, { legs: { front: "5", hind: 0 } },
    { legs: { front: 0, hind: .5 } }, { legs: { front: NaN, hind: 0 } },
    { legs: { front: 0, hind: 2147483648 } }, { legs: { front: -2147483649, hind: 0 } },
    { species: "rabbit" }, { baseBallCount: 66 }, { rawFrames: [] },
    { rawFrames: [source.rawFrames[0].map(() => [32768, 0, 0])] },
    { rawFrames: [source.rawFrames[0].map(() => [.5, 0, 0])] },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { legs: true }); } catch { rejected = true; }
    assert(rejected, "Invalid leg preview metadata accepted");
  }
});
test("static legs change rendered pixels but preserve texture traces and deterministic scrubbing", () => {
  const source = legBody();
  source.rawFrames.push(source.rawFrames[0].map(point => [point[0], point[2], point[1]]));
  source.frameRotations.push(source.frameRotations[0].map(rotation => [...rotation]));
  const model = prepareBodyModel(source, { legs: true });
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  for (const [id, state] of preview.traces) {
    assert(JSON.stringify(state.trace) === JSON.stringify(raw.traces.get(id).trace), "Leg stage changed texture orientation");
  }
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Leg preview did not change pixels or scrub deterministically");
});

const footMembers = {
  cat: [16, 17, 18, 19, 20, 21, 22, 23, 34, 35, 41, 42, 49, 50, 51, 52, 53, 54],
  dog: [9, 10, 11, 12, 13, 20, 21, 22, 33, 34, 35, 36, 37, 44, 45, 46],
};
function extremityBody(species = "cat", percent = 120, balance = 10) {
  const source = extensionBody(species, 0, 0);
  source.balls = source.balls.map(ball => ({ ...ball, radius: 18 }));
  source.ears = { percent: species === "cat" ? 55 : 120 };
  source.feet = { percent, balance, balls: [...footMembers[species]],
    baseSizes: Array(67).fill(31), sizeOffsets: Array(67).fill(5) };
  return source;
}
test("cat ears project only balls 9 and 11 around head 24 with signed XYZ truncation", () => {
  const source = extremityBody();
  source.rawFrames[0][24] = [10, 20, 30];
  source.rawFrames[0][9] = [21, -3, 32];
  source.rawFrames[0][11] = [-1, 43, 28];
  source.balls[24].visible = false;
  const model = prepareBodyModel(source, { ears: true });
  assert(model.frames[0][9].join() === "16,8,31" && model.frames[0][11].join() === "4,32,29",
    "Cat ear spacing, pivot visibility or signed truncation is wrong");
  source.rawFrames[0].forEach((point, id) => {
    if (![9, 11].includes(id)) assert(model.frames[0][id].join() === point.join(), `Unexpected ear ball ${id}`);
  });
  assert(model.balls === source.balls && model.earStats.balls === 2, "Ears changed sizes or wrong point count");
});
test("dog ear tips use their already-projected intermediate points", () => {
  const source = extremityBody("dog");
  for (const [id, x] of [[52, 10], [5, 30], [29, -10], [6, 50], [30, -30]]) source.rawFrames[0][id] = [x, 0, 0];
  const model = prepareBodyModel(source, { ears: true });
  assert([5, 29, 6, 30].map(id => model.frames[0][id][0]).join() === "34,-14,53,-33", "Dog ear writes were not sequential");
  source.rawFrames[0].forEach((point, id) => {
    if (![5, 29, 6, 30].includes(id)) assert(model.frames[0][id].join() === point.join(), `Unexpected dog ear ball ${id}`);
  });
  assert(model.earStats.balls === 4, "Dog ear statistics lost");
});
test("ear percentage supports native neutral, zero, negative and overflow arithmetic", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [1, -1, 0];
  for (const [percent, expected] of [[100, 1], [0, 0], [-100, -1], [-2147483648, 20972]]) {
    source.ears.percent = percent;
    const model = prepareBodyModel(source, { ears: true });
    assert(model.frames[0][9][0] === expected, `Ear arithmetic failed at ${percent}`);
    assert(model.earStats.positions === (percent !== 100), "Neutral ear guard ignored");
  }
  source.ears.percent = 2147483647;
  source.rawFrames[0][24] = [32767, 0, 0];
  source.rawFrames[0][9] = [-32768, 0, 0];
  assert(prepareBodyModel(source, { ears: true }).frames[0][9][0] === -11142, "Ear signed product/wrapping lost");
});
test("feet project exactly twelve toe points but size all native hand and foot members", () => {
  for (const [species, targets] of [
    ["cat", [19, 20, 21, 16, 17, 18, 52, 53, 54, 49, 50, 51]],
    ["dog", [33, 34, 35, 9, 10, 11, 44, 45, 46, 20, 21, 22]],
  ]) {
    const source = extremityBody(species);
    source.rawFrames[0] = Array.from({ length: 67 }, (_, id) => [id * 10, -id * 10, id]);
    const model = prepareBodyModel(source, { feet: true });
    const first = targets[0];
    assert(model.frames[0][first].join() === [first * 10 - 4, -first * 10 + 4, first].join(), "Wrong front paw pivot/spacing");
    for (let id = 0; id < 67; id++) {
      const changed = model.frames[0][id].join() !== source.rawFrames[0][id].join();
      assert(changed === targets.includes(id), `${species} wrong foot position target ${id}`);
      assert(model.balls[id].radius === (footMembers[species].includes(id) ? 22.5 : 18), `${species} wrong foot size member ${id}`);
    }
    assert(model.feetStats.pointPercent === 110 && model.feetStats.sizePercent === 130, "Foot balance lost");
  }
});
test("foot spacing pivots are exact for all four paws in both species", () => {
  for (const [species, groups] of [
    ["cat", [[23, [19, 20, 21]], [22, [16, 17, 18]], [42, [52, 53, 54]], [41, [49, 50, 51]]]],
    ["dog", [[37, [33, 34, 35]], [13, [9, 10, 11]], [36, [44, 45, 46]], [12, [20, 21, 22]]]],
  ]) {
    const source = extremityBody(species, 50, 0);
    for (const [anchor, targets] of groups) {
      source.rawFrames[0][anchor] = [anchor, -anchor, 20];
      source.balls[anchor].visible = false;
      for (const target of targets) source.rawFrames[0][target] = [anchor + 11, -anchor - 23, 23];
    }
    const model = prepareBodyModel(source, { feet: true });
    for (const [anchor, targets] of groups) {
      for (const target of targets) {
        assert(model.frames[0][target].join() === [anchor + 5, -anchor - 11, 21].join(), `${species} wrong paw pair ${anchor}/${target}`);
      }
    }
  }
});
test("foot position targets ignore custom size membership", () => {
  const source = extremityBody();
  source.feet.balls = [0];
  source.rawFrames[0][19] = [100, 0, 0];
  const model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 110 && model.frames[0][0].join() === "0,0,0", "Foot areas incorrectly replaced fixed toe rules");
  assert(model.balls[0].radius === 22.5 && model.balls[19].radius === 18, "Foot sizing ignored custom membership");
});
test("foot caller guard uses first percentage while BHD size uses percentage plus balance", () => {
  const source = extremityBody("cat", 100, 10);
  source.rawFrames[0][19] = [100, 0, 0];
  let model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 100 && !model.feetStats.positions && model.balls[19].radius === 19.5,
    "Foot guard incorrectly skipped sizing or changed spacing");
  source.feet.percent = 90;
  source.feet.balance = -10;
  model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 100 && model.feetStats.positions && model.balls[19].radius === 14.5,
    "Foot scale signs or effective-100 spacing are wrong");
});
test("foot arithmetic preserves wide differences, scale overflow and zero-radius results", () => {
  const source = extremityBody("cat", 50, 0);
  source.rawFrames[0][23] = [32767, 0, 0];
  source.rawFrames[0][19] = [-32768, 0, 0];
  assert(prepareBodyModel(source, { feet: true }).frames[0][19][0] === 0, "Foot difference was shortened before multiplication");
  source.rawFrames[0][23] = [0, 0, 0];
  source.rawFrames[0][19] = [1, 0, 0];
  source.feet.percent = 2147483647;
  source.feet.balance = -1;
  source.feet.baseSizes.fill(2);
  source.feet.sizeOffsets.fill(0);
  const model = prepareBodyModel(source, { feet: true });
  assert(model.feetStats.pointPercent === -2147483648 && model.feetStats.sizePercent === 2147483646,
    "Foot scales did not wrap as signed 32-bit values");
  assert(model.frames[0][19][0] === 20972 && model.balls[19].radius === 0, "Foot integer overflow lost");
});
test("ears and feet stay opt-in and apply fixed Move only after raw geometry", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [100, 0, 0];
  source.rawFrames[0][19] = [100, 0, 0];
  source.moves = [{ target: 9, reference: 0, offset: [10, 0, 0] }, { target: 19, reference: 0, offset: [10, 0, 0] }];
  const model = prepareBodyModel(source, { ears: true, feet: true });
  assert(model.frames[0][9][0] === 65 && model.frames[0][19][0] === 120, "Ear/feet stages reset prior frames or doubled Move");
  assert(!model.moveStats, "Fixed shifts reported as native Move");
  source.ears = source.feet = undefined;
  assert(prepareBodyModel(source) === source, "Disabled ear/feet options altered baseline or validated unused metadata");
});
test("complete anatomy keeps leg/head changes and sizes through ears, feet, Move and both projection passes", () => {
  const source = legBody();
  const metadata = extremityBody();
  source.feet = metadata.feet;
  source.ears = { percent: 50 };
  source.head = { ...metadata.feet, percent: 120, balance: 10, pivot: 24, balls: [9] };
  source.rawFrames[0][9] = [100, 0, 0];
  source.rawFrames[0][19] = [100, 0, 0];
  source.moves = [{ target: 9, reference: 0, offset: [10, 0, 0] }, { target: 19, reference: 0, offset: [10, 0, 0] }];
  source.attachments = { balls: [
    { ...attachmentBall, parent: 19, sizeReference: 19, sizeValue: 4, radius: 20 },
    { ...attachmentBall, parent: 9, sizeReference: 9, sizeValue: 4, radius: 20 },
  ], lines: [] };
  source.projections = [19, 9, 67].map(target => ({ anchor: 24, target, percent: 50 }));
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, {
    extensions: true, legs: true, head: true, ears: true, feet: true, moves: true, projections: true, attachments: true,
  });
  assert(model.frames[0][26][1] === 36, "Ear/feet stage reset leg extension");
  assert(model.frames[0][9].join() === "32,22,0" && model.frames[0][19].join() === "60,11,0", "Head/ears/feet/Move/base projection order wrong");
  assert(model.frames[0][67].join() === "35,17,0" && model.frames[0][68].join() === "42,22,0", "Attachment/second projection order wrong");
  assert(model.balls[9].radius === 22.5 && model.balls[19].radius === 22.5 &&
    model.balls[67].radius === 24.5 && model.balls[68].radius === 24.5, "Feet reset head sizing or attachment references");
  assert(JSON.stringify(source) === before, "Combined anatomy mutated source data");
  assert(model.extensionStats && model.legStats && model.headStats && model.earStats && model.feetStats &&
    model.moveStats && model.projectionStats, "Combined statistics lost");
});
test("ear and foot metadata and raw-frame bounds fail explicitly", () => {
  const source = extremityBody();
  for (const option of ["ears", "feet"]) {
    const invalid = [
      { [option]: undefined }, { [option]: { ...source[option], percent: "100" } },
      { [option]: { ...source[option], percent: .5 } }, { [option]: { ...source[option], percent: NaN } },
      { [option]: { ...source[option], percent: 2147483648 } }, { [option]: { ...source[option], percent: -2147483649 } },
      { species: "rabbit" }, { baseBallCount: 66 }, { rawFrames: [] },
      { rawFrames: source.rawFrames.map(frame => frame.map(() => [32768, 0, 0])) },
      { rawFrames: source.rawFrames.map(frame => frame.map(() => [.5, 0, 0])) },
    ];
    if (option === "feet") invalid.push(
      ...[{ balance: Infinity }, { balls: [19, 19] }, { balls: [-1] }, { balls: [67] }, { baseSizes: [31] },
        { baseSizes: Array(67).fill(32768) }, { sizeOffsets: Array(67).fill(.5) }].map(change => ({ feet: { ...source.feet, ...change } })),
      { attachments: { balls: [{ ...attachmentBall, sizeReference: 67, sizeValue: 4 }], lines: [] } },
    );
    for (const change of invalid) {
      let rejected = false;
      try { prepareBodyModel({ ...source, ...change }, { [option]: true }); } catch { rejected = true; }
      assert(rejected, `Invalid ${option} metadata accepted`);
    }
  }
});
test("combined head and feet reject contradictory size memberships", () => {
  const source = extremityBody();
  source.head = { ...source.feet, pivot: 24, balls: [19] };
  let rejected = false;
  try { prepareBodyModel(source, { head: true, feet: true }); } catch { rejected = true; }
  assert(rejected, "Contradictory head/foot areas accepted");
});
test("feet refuse oversized texture samples rather than silently clamping", () => {
  let rejected = false;
  try {
    new BaseTexturePreview(prepareBodyModel(extremityBody("cat", 1000, 0), { feet: true }),
      new Map([["0:65", textureFixture]]));
  } catch { rejected = true; }
  assert(rejected, "Oversized foot texture sample accepted");
});
test("ear and foot previews preserve rotations, change pixels and scrub deterministically", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [70, 70, 0];
  source.rawFrames[0][11] = [-70, 70, 0];
  source.rawFrames[0][19] = [-90, -50, 0];
  source.rawFrames[0][23] = [-30, -50, 0];
  source.rawFrames[1] = source.rawFrames[0].map(([x, y, z]) => [z, y, x]);
  const before = JSON.stringify(source);
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  for (const options of [{ ears: true }, { feet: true }, { ears: true, feet: true }]) {
    const model = prepareBodyModel(source, options);
    const preview = new BaseTexturePreview(model, pixels);
    assert(JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Ear/feet changed rotation bytes");
    for (const [id, state] of preview.traces) {
      const resized = options.feet && footMembers.cat.includes(id);
      assert(state.diameter === (resized ? 34 : 27), "Foot sampling did not follow adjusted BHD size");
      const expected = resized
        ? rawOrientationTrace(source.frameRotations.map(frame => frame[id]), textureFixture.width, textureFixture.height, 34)
        : raw.traces.get(id).trace;
      assert(JSON.stringify(state.trace) === JSON.stringify(expected), "Ear/feet texture orientation used wrong bytes or diameter");
    }
    preview.draw(ctx, 0);
    const first = ctx.getImageData(0, 0, 256, 256).data;
    preview.draw(ctx, 1);
    preview.draw(ctx, 0);
    const back = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
      "Ear/foot option did not change pixels or scrub deterministically");
  }
  assert(JSON.stringify(source) === before, "Ear/feet preview mutated source data");
});

function sizingBody() {
  return { ...headBody, moves: [],
    sizing: { baseSizes: [32, 31], sizeOffsets: [0, 5], drawSmallBalls: true, changes: [[], []] } };
}
function ageBody() {
  return { ...sizingBody(), scales: { points: 110, balls: 110 },
    ageScales: { adult: { points: 110, balls: 110 }, juvenile: { points: 87, balls: 96 } } };
}
test("native age scales use the juvenile threshold, adult-based interpolation and early offsets", () => {
  for (const [age, points, balls, weight, offset] of [
    [0, 63, 72, 100, -24], [6, 75, 84, 100, -12], [11, 85, 94, 100, -2],
    [12, 87, 96, 100, 0], [13, 88, 97, 99, 0], [30, 92, 99, 80, 0],
    [56, 99, 103, 50, 0], [99, 110, 110, 2, 0], [100, 110, 110, 0, 0],
  ]) {
    const model = prepareBodyModel(ageBody(), { sizes: true, scales: true, age });
    assert(model.scaleStats.points === points && model.scaleStats.balls === balls &&
      model.ageStats.juvenileWeight === weight && model.ageStats.earlyOffset === offset, `Wrong age curve at ${age}`);
  }
});
test("age-adjusted factors drive coordinates and pre-quantization radii without mutating adult metadata", () => {
  const source = { ...ageBody(), frames: [[[257, -257, 256], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 0 });
  assert(model.frames[0][0].join() === "63,-64,63" && model.frameRadii[0].join() === "4,5",
    "Age affected only statistics or scaled already-quantized radii");
  assert(JSON.stringify(source) === before &&
    JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Age changed source or rotations");
});
test("age 100 is identical to the adult scale profile while disabled age needs no juvenile metadata", () => {
  const source = ageBody();
  const old = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true });
  const grown = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, age: 100 });
  assert(JSON.stringify(old.frames) === JSON.stringify(grown.frames) &&
    JSON.stringify(old.frameRadii) === JSON.stringify(grown.frameRadii) && !old.ageStats, "Adult compatibility changed");
  source.ageScales = null;
  assert(prepareBodyModel(source) === source &&
    prepareBodyModel(source, { sizes: true, scales: true }).scaleStats.points === 110, "Unused age metadata became mandatory");
});
test("age scale interpolation retains signed product overflow even at the juvenile endpoint", () => {
  const source = { ...sizingBody(), scales: { points: 0, balls: 130 },
    ageScales: { adult: { points: 0, balls: 130 }, juvenile: { points: 2147483647, balls: 130 } } };
  assert(prepareBodyModel(source, { sizes: true, scales: true, age: 12 }).scaleStats.points === -1 &&
    prepareBodyModel(source, { sizes: true, scales: true, age: 0 }).scaleStats.points === -25,
    "Juvenile endpoint bypassed native imul overflow");
});
test("age scales do not assume juvenile point factors are smaller than adult factors", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
    ageScales: { adult: { points: 100, balls: 130 }, juvenile: { points: 105, balls: 115 } } };
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56 });
  assert(model.scaleStats.points === 102 && model.scaleStats.balls === 123, "Growth incorrectly forced monotonic enlargement");
});
test("age scales compose with adult head enlargement, fatness and added size references", () => {
  const source = ageBody();
  source.sizing.thinFat = [{ ball: 1, thin: -7, fat: 13 }];
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100, age: 0 });
  assert(model.frameRadii[0].join() === "4,8,9", "Age factor applied at the wrong sizing stage");
  assert(model.headStats.sizePercent === 130 && model.sizeStats.fatness === 100, "Scale-only profile changed adult anatomy");
});
test("age validates its parameter, profile dependency and endpoint metadata", () => {
  for (const age of [-1, 101, .5, NaN, false, "12"]) {
    let message = "";
    try { prepareBodyModel(ageBody(), { sizes: true, scales: true, age }); } catch (error) { message = error.message; }
    assert(message.includes("integer from 0 through 100"), "Invalid native age accepted");
  }
  for (const flags of [{}, { sizes: true }, { scales: true }]) {
    let message = "";
    try { prepareBodyModel(ageBody(), { ...flags, age: 12 }); } catch (error) { message = error.message; }
    assert(message.includes("Age scales require"), "Age silently ignored without its required profile");
  }
  for (const ageScales of [null, {}, { adult: { points: 111, balls: 110 }, juvenile: { points: 87, balls: 96 } },
    { adult: { points: 110, balls: 110 }, juvenile: { points: .5, balls: 96 } },
    { adult: { points: 110, balls: 110 }, juvenile: { points: 87, balls: 2147483648 } }]) {
    let rejected = false;
    try { prepareBodyModel({ ...ageBody(), ageScales }, { sizes: true, scales: true, age: 12 }); } catch { rejected = true; }
    assert(rejected, "Invalid or mismatched age endpoint metadata accepted");
  }
});
test("native fatness uses two endpoint curves with subtraction after signed division", () => {
  const source = sizingBody();
  source.sizing.baseSizes[0] = 33;
  source.sizing.thinFat = [{ ball: 0, thin: -15, fat: 18 }];
  const before = JSON.stringify(source);
  for (const [fatness, expected] of [[0, 9], [1, 9], [25, 12], [49, 16], [50, 16], [51, 17], [75, 21], [100, 25]]) {
    const model = prepareBodyModel(source, { sizes: true, fatness });
    assert(model.frameRadii[0].join() === `${expected},18` && model.sizeStats.fatness === fatness,
      `Wrong native Thin/Fat subtraction or rounding at ${fatness}`);
    assert(JSON.stringify(model.frames) === JSON.stringify(source.frames) &&
      JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Fatness moved geometry or rotations");
  }
  assert(JSON.stringify(source) === before, "Fatness accumulated offsets in source metadata");
});
test("neutral fatness preserves old models without requiring Thin/Fat metadata", () => {
  const source = sizingBody();
  source.sizing.thinFat = null;
  assert(prepareBodyModel(source) === source, "Default opt-out changed");
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0].join() === "16,18", "Neutral compatibility lost");
  source.sizing.thinFat = [{ ball: 0, thin: -2147483648, fat: 2147483647 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 50 }).frameRadii[0][0] === 16,
    "Neutral branch evaluated an overflowing endpoint product");
});
test("fatness endpoint products overflow before signed division", () => {
  const source = sizingBody();
  source.sizing.thinFat = [{ ball: 0, thin: -2147483648, fat: 2147483647 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 75 }).frameRadii[0][0] === 64 &&
    prepareBodyModel(source, { sizes: true, fatness: 25 }).frameRadii[0][0] === 0, "Native imul overflow lost");
});
test("fatness precedes frame changes and breed factors without enlarging the offsets", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 175 } };
  source.sizing.thinFat = [{ ball: 1, thin: -7, fat: 13 }, { ball: 2, thin: -100, fat: 300 }];
  source.sizing.changes[0] = [{ ball: 1, delta: 5 }, { ball: 1, delta: 3 }];
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100 });
  assert(model.frameRadii[0].join() === "10,20,22" && model.frameRadii[1].join() === "10,19,21",
    "Fatness was enlarged with BHD sizes, applied after scale, accumulated, or leaked into referenced own size");
});
test("unreferenced added balls use their own fatness while references replace it", () => {
  for (const [group, reference, expected] of [[0, null, 17], [0, 1, 27], [1, null, 0], [1, 1, 23]]) {
    const source = sizingBody();
    source.sizing.thinFat = [{ ball: 1, thin: 0, fat: 10 }, { ball: 2, thin: 0, fat: 30 }];
    source.attachments = { ...source.attachments, balls: [
      { ...source.attachments.balls[0], addGroup: group, visible: group === 0, sizeReference: reference },
    ] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true, fatness: 100 });
    assert(model.frameRadii[0][2] === expected, "Wrong active/inactive or referenced added fatness");
    if (group) assert(!model.balls[2].visible && model.frames[0][2].join() === "20480,20480,20480", "Fatness activated group");
  }
});
test("Thin/Fat duplicates overwrite and excluded added rows do not change base balls", () => {
  const source = sizingBody();
  source.sizing.thinFat = [{ ball: 0, thin: -10, fat: 30 }, { ball: 0, thin: 0, fat: 0 },
    { ball: 2, thin: -100, fat: 100 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 100 }).frameRadii[0].join() === "16,18",
    "Duplicate records accumulated or excluded additions changed base radii");
  source.sizing.thinFat = [];
  assert(prepareBodyModel(source, { sizes: true, fatness: 0 }).frameRadii[0].join() === "16,18", "Missing rows were not zero");
});
test("fatness validates its bounded parameter and native sizing dependency", () => {
  for (const fatness of [-1, 101, 1.5, NaN, Infinity, "50", null]) {
    let message = "";
    try { prepareBodyModel(sizingBody(), { sizes: true, fatness }); } catch (error) { message = error.message; }
    assert(message.includes("integer from 0 through 100"), "Invalid fatness accepted");
  }
  let message = "";
  try { prepareBodyModel(sizingBody(), { fatness: 0 }); } catch (error) { message = error.message; }
  assert(message.includes("requires native frame sizing"), "Non-neutral fatness silently ignored without sizing");
});
test("non-neutral fatness rejects malformed Thin/Fat metadata", () => {
  for (const thinFat of [undefined, null, {}, [null], [{ ball: 3, thin: 0, fat: 0 }],
    [{ ball: -1, thin: 0, fat: 0 }], [{ ball: 0, thin: .5, fat: 0 }],
    [{ ball: 0, thin: 0, fat: 2147483648 }], [{ ball: 0, thin: 0, fat: NaN }],
    Array(513).fill({ ball: 0, thin: 0, fat: 0 })]) {
    const source = sizingBody();
    source.sizing.thinFat = thinFat;
    let rejected = false;
    try { prepareBodyModel(source, { sizes: true, fatness: 75 }); } catch { rejected = true; }
    assert(rejected, "Malformed Thin/Fat data accepted");
  }
});
test("breed default scaling uses separate /256 coordinate and ball factors", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
    frames: [[[257, -257, 3], [0, 0, 0]], [[-3, 3, 256], [0, 0, 0]]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true });
  assert(model.frames[0][0].join() === "100,-101,1" && model.frames[1][0].join() === "-2,1,100",
    "Point factors used percentages or truncation instead of signed shifts");
  assert(model.frameRadii[0].join() === "8,9" && model.sizeStats.scale === 130 &&
    model.scaleStats.points === 100, "Ball factor applied after quantizing radius or confused with point factor");
  assert(JSON.stringify(source) === before, "Scaling mutated source");
});
test("neutral scale profile remains unchanged and does not require breed metadata", () => {
  const source = { ...sizingBody(), scales: null };
  assert(prepareBodyModel(source) === source, "Opt-out identity changed");
  const neutral = prepareBodyModel(source, { sizes: true });
  const explicit = prepareBodyModel({ ...source, scales: { points: 256, balls: 256 } }, { sizes: true, scales: true });
  assert(JSON.stringify(neutral.frames) === JSON.stringify(explicit.frames) &&
    JSON.stringify(neutral.frameRadii) === JSON.stringify(explicit.frameRadii) &&
    neutral.sizeStats.scale === 256 && !neutral.scaleStats, "Neutral arithmetic changed");
});
test("breed point scaling preserves signed product overflow and short storage", () => {
  for (const [factor, point, expected] of [[512, 32767, -2], [2147483647, 2, -1],
    [-256, 3, -3], [0, 123, 0], [-2147483648, 1, 0]]) {
    const source = { ...sizingBody(), scales: { points: factor, balls: 256 },
      frames: [[[point, point, point], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frames[0][0].every(value => value === expected),
      "Native fixed-point coordinate overflow or storage changed");
  }
});
test("breed scaling runs after Move, both projection passes and added parent offsets", () => {
  const source = { ...sizingBody(), moves: headBody.moves, scales: { points: 100, balls: 130 },
    projections: [{ anchor: 0, target: 1, percent: 125 }, { anchor: 1, target: 2, percent: 80 }] };
  const options = { head: true, moves: true, attachments: true, projections: true, sizes: true };
  const neutral = prepareBodyModel(source, options);
  const model = prepareBodyModel(source, { ...options, scales: true });
  const expected = neutral.frames.map(frame => frame.map(point => point.map(value => (Math.imul(value, 100) >> 8) << 16 >> 16)));
  assert(JSON.stringify(model.frames) === JSON.stringify(expected), "Scaling ran before native geometry stages");
  assert(JSON.stringify(model.frameRotations) === JSON.stringify(neutral.frameRotations), "Uniform scale changed rotations");
  assert(model.frameRadii[0].join() === "8,11,13", "Head and added reference did not use original diameters");
});
test("breed ball factors apply to deltas and referenced own sizes before final clamping", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 128 } };
  source.sizing.baseSizes[0] = 600;
  source.sizing.changes[1] = [{ ball: 0, delta: -4 }];
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: -200, sizeReference: 0 }] };
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true });
  assert(model.frameRadii[0].join() === "64,9,50" && model.frameRadii[1].join() === "64,9,49",
    "Breed sizes were scaled after clamping or lost the full own-size offset");
});
test("zero and negative breed ball factors retain native small-ball correction order", () => {
  for (const balls of [0, -1, 2147483647]) {
    const source = { ...sizingBody(), scales: { points: 256, balls } };
    source.sizing.baseSizes = [2, 0];
    source.sizing.sizeOffsets = [0, 0];
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "1,0",
      "Small-ball correction lost after signed factor multiplication");
    source.sizing.drawSmallBalls = false;
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "0,0",
      "Disabled correction still forced a visible ball");
  }
});
test("breed scaling leaves inactive attachment sentinel coordinates hidden and unscaled", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 } };
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], visible: false, addGroup: 1 }] };
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true });
  assert(model.frames.every(frame => frame[2].join() === "20480,20480,20480") &&
    !model.balls[2].visible && model.frameRadii[0][2] === 9, "Scaling moved or activated an inactive group");
});
test("breed sizing multiplies odd original diameters before any radius quantization", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 175 } };
  source.sizing.baseSizes = [3, 5];
  source.sizing.sizeOffsets = [0, 0];
  source.sizing.drawSmallBalls = false;
  assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "1,1",
    "Breed factor multiplied already-quantized neutral radii");
});
test("breed scaling composes disjoint head and feet sizes before dynamic changes", () => {
  const source = extremityBody();
  source.scales = { points: 150, balls: 175 };
  source.head = { ...source.feet, pivot: 24, balls: [9] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, changes: [[{ ball: 9, delta: 3 }, { ball: 19, delta: 3 }], []] };
  const model = prepareBodyModel(source, { head: true, feet: true, sizes: true, scales: true });
  assert(model.frameRadii[0][9] === 16 && model.frameRadii[0][19] === 16 &&
    model.frameRadii[0][0] === 12 && model.frameRadii[1][19] === 15, "Breed scale reset or doubled enlargement");
});
test("breed scales reject invalid metadata, unsupported coordinates and missing native sizing", () => {
  for (const scales of [undefined, null, {}, { points: 100 }, { points: .5, balls: 130 },
    { points: 100, balls: NaN }, { points: 2147483648, balls: 130 }, { points: 100, balls: -2147483649 }]) {
    let rejected = false;
    try { prepareBodyModel({ ...sizingBody(), scales }, { sizes: true, scales: true }); } catch { rejected = true; }
    assert(rejected, "Invalid breed factors accepted");
  }
  for (const sizes of [false, true]) {
    const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
      frames: [[[32768, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
    let rejected = false;
    try { prepareBodyModel(source, { sizes, scales: true }); } catch { rejected = true; }
    assert(rejected, "Missing sizing or non-short input accepted");
  }
});
test("native frame sizes quantize odd diameters, retain small positive balls and clamp radii", () => {
  const source = sizingBody();
  source.sizing.baseSizes = [1, 200];
  source.sizing.sizeOffsets = [0, 0];
  let model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii[0].join() === "1,64", "Minimum radius or native upper clamp lost");
  source.sizing.drawSmallBalls = false;
  model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii[0].join() === "0,64", "Draw Small Balls off did not allow zero");
  source.sizing.baseSizes = [0, 31];
  source.sizing.sizeOffsets = [0, 0];
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0].join() === "0,15", "Native half-size truncation incorrect");
});
test("BDT size records overwrite original diameters and reset on each frame", () => {
  const source = sizingBody();
  source.sizing.changes[0] = [{ ball: 1, delta: 5 }, { ball: 1, delta: -3 }];
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii.map(frame => frame[1]).join() === "16,18", "Duplicate or later-frame size records accumulated");
  assert(model.sizeStats.records === 2 && model.sizeStats.scale === 256, "Sizing statistics lost");
});
test("native frame deltas use negative original diameters rather than clamped preview radii", () => {
  const source = sizingBody();
  source.balls = [source.balls[0], { ...source.balls[1], radius: 0 }];
  source.sizing.sizeOffsets[1] = -40;
  source.sizing.changes[1] = [{ ball: 1, delta: 11 }];
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii.map(frame => frame[1]).join() === "0,1", "Negative baseline was lost before animation change");
});
test("added native sizes use full own offsets for references but half sizes without references", () => {
  for (const [sizeValue, reference, expected] of [[4, 1, 22], [-4, 1, 14], [-1, 1, 17], [4, null, 2]]) {
    const source = sizingBody();
    source.attachments = { ...source.attachments,
      balls: [{ ...source.attachments.balls[0], sizeValue, sizeReference: reference }] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true });
    assert(model.frameRadii[0][2] === expected, "Added native offset interpreted as a diameter delta");
  }
});
test("native added references use unclamped signed-short base radii before final clamping", () => {
  for (const [size, offset, own, baseRadius, addedRadius] of [
    [200, 0, -50, 64, 50], [0, -10, 10, 0, 5], [32767, 32767, 1, 64, 0],
  ]) {
    const source = sizingBody();
    source.sizing.baseSizes[0] = size;
    source.sizing.sizeOffsets[0] = offset;
    source.attachments = { ...source.attachments,
      balls: [{ ...source.attachments.balls[0], sizeValue: own, sizeReference: 0 }] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true });
    assert(model.frameRadii[0][0] === baseRadius && model.frameRadii[0][2] === addedRadius,
      "Reference used clamped radius or omitted signed-short wrapping");
  }
});
test("neutral native sizing retains fixed-point product overflow and small-ball correction order", () => {
  const source = sizingBody();
  source.sizing.baseSizes[0] = 0;
  source.sizing.sizeOffsets[0] = 8388608;
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0][0] === 1, "Positive-size correction ran before signed product");
  source.sizing.drawSmallBalls = false;
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0][0] === 0, "Native signed-short storage was omitted");
});
test("frame sizing follows head BHD enlargement, breed offsets and dynamic base references without changing geometry", () => {
  const source = sizingBody();
  source.sizing.changes[0] = [{ ball: 1, delta: 1 }];
  const before = JSON.stringify(source);
  const legacy = prepareBodyModel(source, { head: true, attachments: true, moves: true });
  const model = prepareBodyModel(source, { sizes: true, head: true, attachments: true, moves: true });
  assert(model.frameRadii[0].join() === "16,23,27" && model.frameRadii[1].join() === "16,22,26",
    "Head/offset/frame delta/reference order wrong");
  assert(JSON.stringify(model.frames) === JSON.stringify(legacy.frames) &&
    JSON.stringify(model.frameRotations) === JSON.stringify(legacy.frameRotations), "Sizing changed coordinates or rotation bytes");
  assert(JSON.stringify(source) === before && prepareBodyModel(source) === source, "Sizing mutated input or changed opt-out");
});
test("native frame sizing composes head and foot membership without double enlargement", () => {
  const source = extremityBody();
  source.head = { ...source.feet, pivot: 24, balls: [9] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, changes: [[{ ball: 9, delta: 1 }, { ball: 19, delta: 1 }], []] };
  const model = prepareBodyModel(source, { head: true, feet: true, sizes: true });
  assert(model.frameRadii[0][9] === 23 && model.frameRadii[0][19] === 23 &&
    model.frameRadii[0][0] === 18 && model.frameRadii[1][19] === 22, "Head/feet sizing was reset or applied twice");
});
test("inactive attachment groups keep zero own native size even when their references change", () => {
  const source = sizingBody();
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], visible: false, addGroup: 1, sizeValue: 100 }] };
  const model = prepareBodyModel(source, { attachments: true, sizes: true });
  assert(!model.balls[2].visible && model.frameRadii[0][2] === 18, "Inactive group used its active own size");
  assert(model.frames[0][2].join() === "20480,20480,20480", "Sizing activated hidden attachment geometry");
});
test("native sizing metadata rejects invalid flags, sizes, records and added references", () => {
  const source = sizingBody();
  for (const change of [
    { sizing: undefined },
    ...[{ drawSmallBalls: 1 }, { baseSizes: [32] }, { baseSizes: [32, 32768] }, { sizeOffsets: [0, .5] },
      { sizeOffsets: [0, 2147483648] }, { changes: [] }, { changes: [null, []] },
      { changes: [[{ ball: 2, delta: 0 }], []] }, { changes: [[{ ball: 1, delta: 32768 }], []] },
      { changes: [[{ ball: 1, delta: .5 }], []] }, { changes: [[null], []] },
      { changes: [Array(3).fill({ ball: 1, delta: 0 }), []] }].map(sizing => ({ sizing: { ...source.sizing, ...sizing } })),
    ...[{ sizeValue: .5 }, { sizeReference: 2 }, { sizeReference: undefined }].map(added =>
      ({ attachments: { ...source.attachments, balls: [{ ...source.attachments.balls[0], ...added }] } })),
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { sizes: true, attachments: true }); } catch { rejected = true; }
    assert(rejected, "Invalid native size metadata accepted");
  }
  let rejected = false;
  try { prepareBodyModel({ ...source, sizing: { ...source.sizing, baseSizes: [32, 32] } }, { sizes: true, head: true }); }
  catch { rejected = true; }
  assert(rejected, "Conflicting BHD metadata accepted");
});
test("per-frame radius payloads must be bounded integers and align with every frame and ball", () => {
  const source = sizingBody();
  for (const frameRadii of [null, [], [[1, 2]], [[1], [1, 2]], [[1, 65], [1, 2]],
    [[1, -1], [1, 2]], [[1, .5], [1, 2]], [[1, NaN], [1, 2]]]) {
    let rejected = false;
    try { bodyTextureRequests({ ...source, frameRadii }); } catch { rejected = true; }
    assert(rejected, "Invalid per-frame radius matrix accepted");
  }
});
test("texture orientation carries state across changing sampling diameters", () => {
  const rotations = [[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0], [0, 64, 0], [0, -128, 0]];
  const trace = rawOrientationTrace(rotations, 32, 32, [128, 32, 64, 16, 128, 32]);
  assert(trace.map(frame => frame.horizontal).join() === "64,128,192,256,320,128", "Changing diameter reset accumulated angles");
  assert(trace[4].placement.horizontal === 64 &&
    trace.map(frame => frame.placement.x).join() === "128,144,192,152,128,144", "Texture wrapping used a stale diameter");
});
test("zero-radius frames freeze native texture basis and angles until the ball reappears", () => {
  const rotations = [[0, 32, 0], [0, 64, 0], [0, 96, 0], [0, -128, 0]];
  const trace = rawOrientationTrace(rotations, 32, 32, [64, 0, 32, 0]);
  const visible = rawOrientationTrace([rotations[0], rotations[2]], 32, 32, [64, 32]);
  assert(JSON.stringify(trace[2]) === JSON.stringify(visible[1]) && trace[2].deltaX === 64, "Zero frame advanced previous basis");
  assert(trace[1].placement === null && trace[1].horizontal === trace[0].horizontal &&
    trace[3].placement === null && trace[3].horizontal === trace[2].horizontal, "Zero frame sampled/rebased texture");
  for (const diameters of [[64], [64, -1], [64, 129], [64, .5]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations.slice(0, 2), 32, 32, diameters); } catch { rejected = true; }
    assert(rejected, "Invalid per-frame sampling diameter accepted");
  }
});
test("balls appearing after frame zero require textures and use current radii in both drawing modes", () => {
  const source = sizingBody();
  source.balls = [{ ...source.balls[0], visible: false }, source.balls[1]];
  source.sizing.baseSizes = [0, 0];
  source.sizing.sizeOffsets = [0, 0];
  source.sizing.changes[1] = [{ ball: 1, delta: 20 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.balls[1].radius === 0 && bodyTextureRequests(model).has("0:65"), "Future-visible coat was not requested");
  let missing = false;
  try { new BaseTexturePreview(model, new Map()); } catch { missing = true; }
  assert(missing, "Missing future-visible texture silently ignored");
  const preview = new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  assert(preview.traces.get(1).diameters.join() === "0,15", "Texture diameter did not follow frame radii");
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  for (const textured of [true, false]) {
    preview.draw(ctx, 0, textured);
    assert(!ctx.getImageData(0, 0, 256, 256).data.some((value, index) => index % 4 === 3 && value > 48),
      "Zero-size frame drew a ball rather than only the prototype shadow");
    preview.draw(ctx, 1, textured);
    const first = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.some((value, index) => index % 4 === 3 && value > 48), "Positive-size frame stayed invisible");
    if (textured) assert(preview.images.get(1).width === 15, "Sampled wrong image diameter");
    preview.draw(ctx, 0, textured);
    preview.draw(ctx, 1, textured);
    const again = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.every((value, index) => value === again[index]), "Size scrubbing was nondeterministic");
  }
  assert(JSON.stringify(source) === before, "Dynamic sizing/drawing mutated source");
});

const failed = results.filter((line) => line.startsWith("FAIL")).length;
document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.length - failed} passed; ${failed} failed`;
document.body.dataset.testStatus = failed ? "failed" : "passed";
if (failed) throw new Error(`${failed} renderer regression tests failed`);
