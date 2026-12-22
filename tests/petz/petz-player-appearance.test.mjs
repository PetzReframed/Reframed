import test from "node:test";
import assert from "node:assert/strict";
import { visibleModel } from "../../web/petz/player/appearance.js";
import { gripHeight } from "../../web/petz/player/scene.js";
import { PosePixels } from "../../web/petz/player/pixels.js";
import { prepareNativeLiveHeadRotationModel } from "../../web/petz/native-live-head-rotation.js";
import { prepareNativeDepthOrder, prepareNativeShading } from "../../web/petz/texture-body.js";

function appearance() {
  const color = "#ab12ef", coat = { color, colorIndex: 51, outlineColor: null, outlineColorIndex: -1,
    texture: -1, fuzz: 0, outline: -1, file: "private.bmp" };
  const eye = (ball, iris) => ({ ball, iris, color, irisColor: color, definition: "private" });
  return {
    species: "cat", breed: "private", baseBallCount: 4,
    source: { file: "private" }, rawFrames: [[1]], frameIds: [11], sizing: { changes: [] },
    balls: Array.from({ length: 5 }, (_, i) => ({ ...coat, radius: 5, visible: true,
      ...(i === 4 && { addGroup: 0, parent: 1, offset: [1, 2, 3], sizeValue: 12, whiskerTip: true }) })),
    attachments: { balls: [{ parent: 1, offset: [1, 2, 3] }] },
    lines: [{ start: 0, end: 1, color, colorIndex: -1, textureBall: 0, fuzz: 0, startWidth: 1, endWidth: 0.8,
      leftColor: null, rightColor: color, leftColorIndex: -1, rightColorIndex: 253,
      drawAfter: false, extra: [-2, 1, "private"] }],
    paintballs: [{ ...coat, ball: 1, colorGroup: -1, sizePercent: 40, direction: [0, 0.5, 1], project: false }],
    whiskers: [{ start: 0, end: 4, metadata: "private" }],
    eyes: { left: eye(0, 2), right: eye(1, 3), colorIndex: 51, lidColor: color, material: 3 },
    palette: Array(256).fill(color),
    headRotation: { pivot: 0, balls: [1, 2, 3, 4], anatomy: "private" },
    depthOrder: { headBall: 0, mouthBalls: [-1, -1, -1, -1] },
    shading: { referenceBalls: [0, 1] },
  };
}

test("the player composites native layers in order and hit tests only visible pixels", () => {
  const image = { width: 3, height: 2, data: new Uint8ClampedArray(24) };
  const ctx = new PosePixels(image);
  const layer = { width: 2, height: 2, data: Uint8ClampedArray.of(
    1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 0) };
  ctx.save();
  ctx.translate(1, 1);
  ctx.drawImage(layer, -2, -1, 2, 2);
  ctx.save();
  ctx.translate(1, 0);
  ctx.drawImage(layer, 0, -2, 2, 2);
  ctx.restore();
  ctx.drawImage(layer, 0, 0, 2, 2);
  ctx.restore();
  ctx.drawImage(layer, 1, 0, 2, 2);
  assert.deepEqual([...image.data], [
    4, 5, 6, 255, 1, 2, 3, 255, 4, 5, 6, 255,
    0, 0, 0, 0, 7, 8, 9, 255, 4, 5, 6, 255,
  ]);
  assert.ok(ctx.hit(2.9, 1.5));
  assert.ok(!ctx.hit(0, 1) && !ctx.hit(3, 0) && !ctx.hit(-1, 1));
});

test("the hand clears the face only where the head crosses the scruff", () => {
  const grip = (x, y) => gripHeight([[0, -52, -38], [x, y, -48]], [14, 25], 0, 1);
  assert.equal(grip(0, -62), -87);
  assert.equal(grip(15, -62), -82);
  assert.equal(grip(28, -62), -66);
  assert.equal(grip(0, -35), -66);
  assert.equal(gripHeight([[0, -52, -38]], [14], 0, null), -66);
});

test("player materials keep the draw passes working without source records or attachment rules", () => {
  const source = appearance();
  source.balls[0].noTextureRotate = true;
  source.shading.contrast = 100;
  const model = visibleModel(source);
  assert.equal(model.shading.contrast, 100);
  assert.equal(model.balls[0].noTextureRotate, true);
  assert.doesNotMatch(JSON.stringify(model), /private|frameIds|rawFrames|sizing|parent"|offset"|sizeValue|breed/);
  assert.deepEqual(model.attachments.balls, [null]);
  assert.deepEqual(model.lines[0].extra, [-2]);
  assert.equal(model.lines[0].rightColorIndex, 253);
  assert.equal(model.lines[0].drawAfter, false);
  assert.equal(model.paintballs[0].project, false);
  source.paintballs[0].direction[1] = 99;
  assert.deepEqual(model.paintballs[0].direction, [0, 0.5, 1]);

  const pose = prepareNativeLiveHeadRotationModel({ ...model,
    frames: [[[0, 0, 0], [10, 0, 3], [0, 1, 0], [10, 1, 3], [20, 0, 4]]],
    frameRotations: [model.balls.map(() => [0, 0, 0])], frameRadii: [model.balls.map(ball => ball.radius)],
  }, [[8, 0, 0]]);
  const shaded = prepareNativeShading(prepareNativeDepthOrder(pose), pose.shading.contrast);
  assert.equal(shaded.nativeShading.contrast, 100);
  assert.equal(shaded.nativeDepthOrder.activeCount, 5);
  assert.equal(shaded.nativeShading.frames[0].paintballs.length, 1);
});

test("appearance fields cannot carry filenames, objects or arbitrary strings into a player", () => {
  for (const change of [
    m => m.species = "private",
    m => m.shading.contrast = "private",
    m => m.balls[0].noTextureRotate = "private",
    m => m.balls[0].texture = { path: "private" },
    m => m.lines[0].extra[0] = "private",
    m => m.paintballs[0].direction[1] = "private",
    m => m.paintballs[0].project = "private",
    m => m.eyes.left.irisColor = "#ff0000</script>",
    m => m.palette[0] = "private",
    m => m.headRotation.balls[0] = "private",
  ]) {
    const source = appearance();
    change(source);
    assert.throws(() => visibleModel(source), TypeError);
  }
});
