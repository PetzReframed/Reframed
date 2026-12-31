import assert from "node:assert/strict";
import test from "node:test";
import { playerPoseGeometry } from "../../web/petz/player/scene.js";
import { BaseTexturePreview, prepareNativeDepthOrder } from "../../web/petz/texture-body.js";
import { applyNativeColorState, NATIVE_COLOR_STATE_BYTES } from "../../web/petz/color-state.js";
import { NativeFuzzLookup } from "../../web/shared/ball-surface.js";
import { texturePlacement, traceTexturePlacement } from "../../web/shared/texture-placement.js";

test("Player turns the head before scaling and shifts a walking pet in scaled units", () => {
  const model = { baseBallCount: 2, balls: [{}, {}], headRotation: { pivot: 0, balls: [1] } };
  const clip = { frames: [[[1, 2, 3], [4, 5, 8]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
    frameRadii: [[4, 4]], pointScale: 150 };
  const pose = yaw => playerPoseGeometry(model, clip, 0, [64, 0, 0], [{ yaw, pitch: 0, roll: 0, tilt: 0 }]);
  assert.deepEqual(pose(0).frames[0][1], [3, 2, 0]);
  clip.travel = [2.2];
  assert.deepEqual(pose(64).frames[0][1], [2, 2, -3]);
  assert.deepEqual(clip.frames[0][1], [4, 5, 8]);
});

test("Player keeps the previous draw order within the four-unit depth threshold", () => {
  const body = z => ({
    baseBallCount: 2, balls: [0, 1].map(() => ({ visible: true, radius: 4, colorIndex: 65, texture: -1 })),
    lines: [], attachments: { balls: [] }, depthOrder: { headBall: -1, mouthBalls: [-1, -1, -1, -1] },
    eyes: { left: { ball: 0 }, right: { ball: 1 } }, frames: z.map(value => [[0, 0, 0], [0, 0, value]]),
    frameRotations: z.map(() => [[0, 0, 0], [0, 0, 0]]), frameRadii: z.map(() => [4, 4]),
  });
  const history = {}, orders = (depths, previous) => prepareNativeDepthOrder(body(depths), previous).nativeDepthOrder.frames;
  const first = orders([9], history), next = orders([-1], history);
  assert.deepEqual([...first, ...next], orders([9, -1]));
  assert.notDeepEqual(next, orders([-1]));
});

test("whiskers keep their original palette index after painting, even with identical RGB entries", () => {
  const palette = Array(256).fill("#112233");
  palette[75] = "#aa8877";
  const ball = colorIndex => ({ colorIndex, color: palette[colorIndex], radius: 4, visible: true,
    texture: -1, outline: -1, outlineColor: null, fuzz: 0 });
  const body = { baseBallCount: 2, attachmentMode: "raw-parent-offsets", palette, lines: [], whiskers: [{ start: 0, end: 1 }, { start: 0, end: 2 }],
    balls: [ball(65), { ...ball(253), whiskerTip: true }, { ...ball(252), whiskerTip: true }],
    frames: [[[0, 0, 0], [9, 3, 0], [5, 1, 0]]], frameRadii: [[4, 4, 4]], frameRotations: [Array(3).fill([0, 0, 0])] };
  const paint = new Uint8Array(NATIVE_COLOR_STATE_BYTES);
  paint[9] = paint[10] = 1;
  paint[0x244 + 4] = 75;
  paint[0x244 + 8] = 253;
  const painted = applyNativeColorState(body, paint);
  function draw(nativeWhiskers, transparentIndex, sample = 12) {
    const strokes = [];
    const context = { canvas: { width: 32, height: 32 }, save() {}, restore() {}, translate() {},
      drawImage() {}, setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() { strokes.push(this.strokeStyle); } };
    const preview = new BaseTexturePreview(painted, new Map(), {
      fur: new NativeFuzzLookup(() => 0), nativeWhiskers, transparentIndex,
      whiskerTwitchFrames: nativeWhiskers ? [{ counter: 6, samples: [sample, 12] }] : null,
    });
    try {
      preview.draw(context, 0, true, { clear: false, shadow: false, surface: image => image });
      return nativeWhiskers ? [...preview.whiskerSurfaces.values()].map(row => row && row.image.width) : strokes;
    } finally { preview.dispose(); }
  }
  assert.deepEqual(draw(true, 253), [null, 6]);
  assert.deepEqual(draw(true, null), [10, 6]);
  assert.deepEqual(draw(false, 253), ["#112233"]);
  assert.deepEqual(draw(false, null), ["#112233", "#112233"]);
  assert.throws(() => draw(true, 253, null), /Missing native whisker random sample/);
});

test("two Player poses keep the same coat and hidden paint offsets as a continuous clip", () => {
  const fur = new NativeFuzzLookup(() => 0);
  const pixels = new Map([["0:65", { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) }]]);
  const coat = { color: "#00ff00", colorIndex: 65, texture: 0, outline: -1, outlineColor: null, fuzz: 0 };
  function poses(turns, textureHistory) {
    const model = {
      baseBallCount: 1, balls: [{ ...coat, radius: 10, visible: true }], lines: [],
      paintballs: [{ ...coat, ball: 0, sizePercent: 100, direction: [0, 0, -1], project: true, colorGroup: -1 }],
      frames: turns.map(() => [[0, 0, 0]]), frameRadii: turns.map(() => [10]),
      frameRotations: turns.map(() => [[0, 0, 0]]),
      actorRotationFrames: turns.map(yaw => ({ yaw, pitch: 0, roll: 0, tilt: 0 })),
    };
    const preview = new BaseTexturePreview(model, pixels, { fur, paintballs: true, textureHistory });
    try {
      return preview.traces.get(0).trace.map((ball, i) => ({ ball, paint: preview.paintballs.frames[i][0] }));
    } finally { preview.dispose(); }
  }
  const history = { balls: [], paint: [] };
  const [hidden] = poses([96], history), [visible] = poses([32], history);
  assert.equal(hidden.paint, null);
  assert.equal(visible.ball.deltaX, -64);
  assert.equal(visible.paint.vertical, 128);
  assert.deepEqual([hidden, visible], poses([96, 32]));
  assert.equal(history.balls.length, 1);
  assert.equal(history.paint.length, 1);
  assert.equal(poses([32], { balls: [], paint: [] })[0].paint.vertical, 0);
});

test("long hidden texture offsets use signed products and preserve the wrapped sample pixel", () => {
  const angle = 0x40000001;
  assert.throws(() => texturePlacement(8, 8, 31, angle, -angle), /Horizontal texture angle/);
  const { horizontal, vertical, placement } = traceTexturePlacement(8, 8, 31, angle, -angle, true);
  // The signed products truncate to -8388607 and 8388607 pixels, one pixel off center after wrapping.
  assert.deepEqual([placement.x, placement.y, placement.horizontal, placement.vertical], [113, 111, 4, -4]);
  const sample = texturePlacement(8, 8, 31, horizontal, vertical);
  assert.deepEqual([sample.x, sample.y], [placement.x, placement.y]);
});
