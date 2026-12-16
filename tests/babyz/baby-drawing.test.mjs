// The baby's additions to the live drawing of a converted model (web/babyz/ball-model-drawing.mjs,
// babyz/live-drawing.md), on authored forms of the kind tools/babyz/baby_model.py prepares: the faces of [Polygons]
// through the shared quadrilateral fill, the irises, each line's draw mode, the drawn balls in depth order and what a
// picture draws after one of its balls.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {NativeLineFuzzLookup, rasterNativeQuad} from "../../web/shared/line-surface.js";

// A gray palette: index i is #iiiiii, so a pixel's red value is its palette index.
const PALETTE = Array.from({length: 256}, (_, index) => `#${index.toString(16).padStart(2, "0").repeat(3)}`);

// With both scales at 256 a point keeps its coordinates and a ball's half-width is half its diameter.
function baby(fields) {
  return {name: "Authored baby", palette: PALETTE, roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false,
          drawLinesBeforeBalls: false, entry: {action: 2, frame: 0}, lines: [], paintBalls: [], textures: [],
          polygons: [], eyes: [], ...fields};
}

function ball(fields = {}) {
  return {diameter: 20, shown: true, fill: 40, outline: -1, outlineColor: -1, fuzz: 0, texture: null, ...fields};
}

const at = (x, y, z = 0) => [x, y, z, 0, 0, 0];

function line(start, end, fill, mode) {
  return {start, end, fill, left: -1, right: -1, startWidth: 100, endWidth: 100, outline: -1, fuzz: 0, mode};
}

// Each drawn pixel's palette index by its point relative to the model origin.
function pixels(picture) {
  const result = new Map();
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      const index = (y * picture.width + x) * 4;
      if (picture.data[index + 3]) result.set(`${x + picture.bounds[0]},${y + picture.bounds[1]}`, picture.data[index]);
    }
  }
  return result;
}

test("a face fills its corners moved one pixel up and left once its last corner is drawn, before that corner's lines", () => {
  // Corner 3 is the nearest ball, so ball 4 lies over the first three corners and under the face.
  const draw = hidden => pixels(drawBallModel(baby({
    frame: [at(-10, -10), at(10, -10), at(10, 10), at(-10, 10, -10), at(0, 0, -5)],
    balls: [ball({diameter: 4}), ball({diameter: 4}), ball({diameter: 4}), ball({diameter: 4, shown: !hidden}),
            ball({fill: 90})],
    polygons: [{vertices: [0, 1, 2, 3], fill: 70}], lines: [line(0, 3, 120, 1)]})));
  // The face spans x and y from -11 to 9, over the balls drawn before it.
  const face = draw(false);
  for (const point of ["0,0", "-9,-11", "9,-11", "9,9", "8,-10"]) assert.equal(face.get(point), 70, point);
  assert.equal(face.get("10,0"), undefined);
  // The line after corner 3, three pixels wide about x = -11, lies over the face.
  assert.equal(face.get("-11,0"), 120);
  assert.equal(face.get("-11,-11"), 120);
  // A face with a corner that is not drawn is not drawn.
  const open = draw(true);
  assert.equal(open.get("0,0"), 90);
  assert.ok(![...open.values()].includes(70));
});

test("an iris is a circle within half its eye's radius, shown on the eye's pixels nothing drawn after it covers", () => {
  const draw = irisShown => drawBallModel(baby({
    frame: [at(0, 0), at(8, 0, -1), at(-6, 0, -5)],
    balls: [ball(), ball({diameter: 8, fill: 200, shown: irisShown}), ball({diameter: 8, fill: 90})],
    eyes: [{eye: 0, iris: 1}]}));
  const picture = draw(true), drawn = pixels(picture);
  // The iris is not part of the pixels: its eye shows under it.
  assert.equal(drawn.get("5,0"), 40);
  assert.equal(drawn.get("-6,0"), 90);
  const [iris] = picture.irises;
  // Its 8-pixel offset is cut to the eye's half-width 10 over twice the offset's length, 5 pixels.
  assert.deepEqual({...iris, clip: undefined},
                   {eye: 0, iris: 1, eyeX: 0, eyeY: 0, x: 5, y: 0, radius: 4, color: PALETTE[200], clip: undefined});
  const clip = (x, y) => iris.clip[(y - picture.bounds[1]) * picture.width + x - picture.bounds[0]];
  assert.deepEqual([clip(5, 0), clip(-1, 0), clip(-6, 0), clip(9, 0)], [1, 1, 0, 0]);
  assert.equal(picture.irises.length, 1);
  // The drawn balls come deepest first, the iris among them at its own point.
  assert.deepEqual(picture.balls, [[0, 0, 0, 10], [1, 8, 0, 4], [2, -6, 0, 4]]);
  assert.deepEqual(draw(false).irises, []);
});

test("a line's draw mode overrides the model's, and a line to an iris is left out", () => {
  const picture = pixels(drawBallModel(baby({drawLinesBeforeBalls: true,
    frame: [at(-20, 0), at(20, 0), at(-20, 40), at(20, 40), at(0, 80), at(0, 80, -1)],
    balls: [ball({diameter: 10}), ball({diameter: 10}), ball({diameter: 10}), ball({diameter: 10}),
            ball({diameter: 10}), ball({diameter: 4, fill: 200})],
    eyes: [{eye: 4, iris: 5}],
    lines: [line(0, 1, 120, 1), line(2, 3, 130, -1), line(1, 5, 150, 0)]})));
  // Mode 1 lies over both balls, and mode -1 takes the model's lines before balls.
  assert.equal(picture.get("-18,-1"), 120);
  assert.equal(picture.get("0,-1"), 120);
  assert.equal(picture.get("-18,39"), 40);
  assert.equal(picture.get("0,39"), 130);
  assert.ok(![...picture.values()].includes(150));
});

test("a picture carries what it draws after a ball, the ball's iris and the faces the ball completes", () => {
  // Balls 4 and 5 lie deepest, then ball 0, then ball 1, the last corner of the face, then the eye, ball 2, with its
  // iris, ball 3. One line of ball 1 is drawn before the ball and the other after it. The high chair's tray is drawn
  // between a ball with its faces and the lines after that ball (babyz/kitchen.md#high-chairs).
  const model = baby({
    frame: [at(0, 0), at(30, 0, -1), at(60, 0, -2), at(60, 0, -3), at(0, 30, 5), at(30, 30, 4), at(0, 60)],
    balls: [ball(), ball({fill: 50}), ball({fill: 60}), ball({diameter: 8, fill: 200}), ball({diameter: 4}),
            ball({diameter: 4}), ball({shown: false})],
    eyes: [{eye: 2, iris: 3}], polygons: [{vertices: [0, 1, 5, 4], fill: 70}],
    lines: [line(0, 1, 120, 1), line(1, 2, 130, 0)]});
  const picture = drawBallModel(model, null, 1), drawn = pixels(picture);
  const after = (x, y) => picture.over.pixels[(y - picture.bounds[1]) * picture.width + x - picture.bounds[0]];
  // Up to the ball's faces: ball 0, the line drawn before ball 1, ball 1 and the face.
  for (const [x, y, color] of [[-5, 5, 40], [45, -1, 130], [35, 5, 50], [15, 15, 70]]) {
    assert.deepEqual([drawn.get(`${x},${y}`), after(x, y)], [color, 0], `${x},${y}`);
  }
  // After them: the line drawn after ball 1 and the eye, with its iris.
  for (const [x, y, color] of [[15, -1, 120], [65, 5, 60]]) {
    assert.deepEqual([drawn.get(`${x},${y}`), after(x, y)], [color, 1], `${x},${y}`);
  }
  assert.deepEqual(picture.over.eyes, [2]);
  // The picture itself is the one drawn without the ball, which carries no such part.
  const plain = drawBallModel(model);
  assert.equal(plain.over, null);
  assert.deepEqual(plain.data, picture.data);
  assert.deepEqual(plain.irises, picture.irises);
  // The eye is the last ball drawn, and its iris is drawn with it: nothing follows.
  const last = drawBallModel(model, null, 2).over;
  assert.deepEqual(last.eyes, []);
  assert.ok(!last.pixels.includes(1));
  // An iris and a ball that is not drawn are followed by nothing of their own.
  for (const other of [3, 6]) assert.equal(drawBallModel(model, null, other).over, null);
});

test("the shared quadrilateral fills its rows between its corners and draws nothing for one point", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  const corners = [{x: 0, y: 0}, {x: 4, y: 0}, {x: 4, y: 4}, {x: 0, y: 4}];
  const square = rasterNativeQuad({vertices: corners, color: "#102030", leftColor: "#405060",
                                   rightColor: "#708090", outline: 1, lookup});
  assert.deepEqual([square.width, square.height, square.offsetX, square.offsetY], [5, 5, 0, 0]);
  const color = (x, y) => Array.from(square.data.subarray((y * 5 + x) * 4, (y * 5 + x) * 4 + 4));
  // The full outline walks the first corner to the last in the left color and the second to the third in the right.
  assert.deepEqual([color(0, 2), color(2, 2), color(4, 2)], [[64, 80, 96, 255], [16, 32, 48, 255], [112, 128, 144, 255]]);
  assert.equal(rasterNativeQuad({vertices: corners.map(() => ({x: 2, y: 2})), color: "#102030", outline: -1, lookup}),
               null);
});
