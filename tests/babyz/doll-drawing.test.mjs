// A doll drawn live with the shared ball renderer (web/babyz/ball-model-drawing.mjs,
// babyz/doll-models.md#in-the-browser), on authored converted forms of the kind tools/babyz/doll_model.py prepares:
// the frame rectangle, the native circle rows, the depth order, lines before or after their balls, paint inside its
// ball, textures and the sprite's roll.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {nativeCircleRows} from "../../web/shared/ball-surface.js";

// A gray palette: index i is #iiiiii, so a pixel's red value is its palette index.
const PALETTE = Array.from({length: 256}, (_, index) => `#${index.toString(16).padStart(2, "0").repeat(3)}`);

// With both scales at 256 a point keeps its coordinates and a ball's half-width is a quarter of its diameter.
function doll(fields) {
  return {name: "Authored doll", palette: PALETTE, roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false,
          drawLinesBeforeBalls: true, restingAction: {action: 4, frame: 1}, lines: [], paintBalls: [], textures: [],
          ...fields};
}

function ball(fields = {}) {
  return {diameter: 20, shown: true, fill: 40, outline: -1, outlineColor: -1, fuzz: 0, texture: null, ...fields};
}

// Each drawn pixel's palette index by its point relative to the model origin.
function pixels(picture) {
  const result = new Map();
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      const at = (y * picture.width + x) * 4;
      if (picture.data[at + 3]) result.set(`${x + picture.bounds[0]},${y + picture.bounds[1]}`, picture.data[at]);
    }
  }
  return result;
}

test("a plain ball fills the native circle rows of its size about its point inside a frame five pixels wider", () => {
  const picture = drawBallModel(doll({frame: [[0, 0, 0, 0, 0, 0]], balls: [ball()]}));
  assert.deepEqual(picture.bounds, [-15, -15, 15, 15]);
  assert.equal(picture.data.length, 30 * 30 * 4);
  // Half-width 10 gives a 20-pixel square whose 19 rows are drawn from its bottom row up.
  const expected = new Map();
  nativeCircleRows(19).forEach((row, index) => {
    for (let x = row.start; x < row.end; x++) expected.set(`${x - 10},${8 - index}`, 40);
  });
  assert.deepEqual(pixels(picture), expected);
});

test("the deeper ball is drawn first and a tie keeps the ball order", () => {
  const draw = (first, second) => pixels(drawBallModel(doll({
    frame: [[0, 0, first, 0, 0, 0], [4, 0, second, 0, 0, 0]], balls: [ball({fill: 40}), ball({fill: 80})]})));
  assert.equal(draw(10, -10).get("2,0"), 80);
  assert.equal(draw(-10, 10).get("2,0"), 40);
  assert.equal(draw(0, 0).get("2,0"), 80);
});

test("a hidden ball or an inactive added ball is neither drawn nor part of the frame", () => {
  const picture = drawBallModel(doll({frame: [[0, 0, 0, 0, 0, 0], [100, 0, 0, 0, 0, 0], null],
                                 balls: [ball(), ball({fill: 80, shown: false}), ball({fill: 90, shown: false})]}));
  assert.deepEqual(picture.bounds, [-15, -15, 15, 15]);
  assert.deepEqual(new Set(pixels(picture).values()), new Set([40]));
});

test("a line runs between its balls one pixel up and left, under them or over them", () => {
  const draw = before => pixels(drawBallModel(doll({drawLinesBeforeBalls: before,
    frame: [[-20, 0, 0, 0, 0, 0], [20, 0, 0, 0, 0, 0]], balls: [ball({diameter: 10}), ball({diameter: 10})],
    lines: [{start: 0, end: 1, fill: 120, left: -1, right: -1, startWidth: 100, endWidth: 100, outline: -1,
             fuzz: 0}]})));
  // Both balls are 9 pixels across, so the line is 9 pixels wide about y = -1, from x = -21 to 19.
  const under = draw(true), over = draw(false);
  for (const point of ["0,-1", "0,-5", "0,3"]) assert.equal(under.get(point), 120);
  assert.equal(under.get("0,4"), undefined);
  assert.equal(under.get("-18,-1"), 40);
  assert.equal(over.get("-18,-1"), 120);
});

test("a paint ball on the near side is drawn inside its ball and one straight behind it is not", () => {
  const draw = direction => pixels(drawBallModel(doll({frame: [[0, 0, 0, 0, 0, 0]], balls: [ball({diameter: 40})],
    paintBalls: [{ball: 0, size: 50, direction, project: false, fill: 200, fuzz: 0, texture: null}]})));
  const front = draw([0, 0, -1]);
  assert.equal(front.get("0,0"), 200);
  assert.equal(front.get("15,0"), 40);
  assert.deepEqual(new Set(draw([0, 0, 1]).values()), new Set([40]));
});

test("a textured ball takes each pixel's palette index for its color and leaves transparent pixels undrawn", () => {
  const colors = Array(256).fill(-1);
  colors[0] = 60;
  colors[1] = 90;
  const texture = {width: 2, height: 2, pixels: Buffer.from([0, 1, 1, 0]).toString("base64"), colors};
  const textured = pixels(drawBallModel(doll({frame: [[0, 0, 0, 0, 0, 0]], balls: [ball({texture: 0})],
                                         textures: [texture]})));
  assert.deepEqual(new Set(textured.values()), new Set([60, 90]));
  const plain = pixels(drawBallModel(doll({frame: [[0, 0, 0, 0, 0, 0]], balls: [ball()]})));
  assert.deepEqual([...textured.keys()].sort(), [...plain.keys()].sort());
  const clear = {...texture, colors: Array(256).fill(-1)};
  assert.equal(pixels(drawBallModel(doll({frame: [[0, 0, 0, 0, 0, 0]], balls: [ball({texture: 0})],
                                     textures: [clear]}))).size, 0);
});

test("a quarter roll turns a ball's point from (x, y) to (y, -x)", () => {
  const picture = drawBallModel(doll({roll: 64, frame: [[10, 0, 0, 0, 0, 0]], balls: [ball({diameter: 6})]}));
  assert.deepEqual(picture.bounds, [-8, -18, 8, -2]);
  assert.equal(pixels(picture).get("0,-10"), 40);
});
