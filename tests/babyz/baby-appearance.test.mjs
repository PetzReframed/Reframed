// What a baby's own appearance adds to the live drawing of a converted model (web/babyz/ball-model-drawing.mjs,
// babyz/poses-and-saves.md), on authored forms of the kind tools/babyz/baby_model.py prepares: a line drawn right
// after its first or its second ball, the transparent pixels of a texture on a paint ball and on a line, the ring of
// an iris and a form's textures read in another palette.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {pictureMarkup} from "../../web/babyz/live-models.mjs";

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

// A texture of two by two pixels whose value 0 takes palette index 60 and whose value 1 takes `other`, -1 for a
// transparent pixel.
function checkered(other) {
  const colors = Array(256).fill(-1);
  colors[0] = 60;
  colors[1] = other;
  return {width: 2, height: 2, pixels: Buffer.from([0, 1, 1, 0]).toString("base64"), colors};
}

test("a line of mode 2 is drawn right after its first ball and one of mode 3 right after its second", () => {
  // Ball 0 lies deeper than ball 1. Each line is 9 pixels wide about y = -1, from x = -21 to 19, and the three points
  // lie on ball 0, between the balls and on ball 1.
  const draw = (entry, second = {}, eyes = []) => pixels(drawBallModel(baby({
    frame: [at(-20, 0, 5), at(20, 0)], balls: [ball({diameter: 10}), ball({diameter: 10, fill: 80, ...second})],
    lines: [entry], eyes})));
  const seen = entry => ["-18,-1", "0,-1", "18,-1"].map(point => draw(entry).get(point));
  // After its first ball, the deeper one, the line lies under the other ball.
  assert.deepEqual(seen(line(0, 1, 120, 2)), [120, 120, 80]);
  assert.deepEqual(seen(line(1, 0, 120, 3)), [120, 120, 80]);
  // After the ball drawn last it lies over both, as a line of mode 1 does.
  assert.deepEqual(seen(line(0, 1, 120, 3)), [120, 120, 120]);
  assert.deepEqual(seen(line(1, 0, 120, 2)), [120, 120, 120]);
  assert.deepEqual(seen(line(0, 1, 120, 1)), [120, 120, 120]);
  // Such a line needs both its balls drawn, and a line to an iris is left out.
  assert.ok(![...draw(line(0, 1, 120, 2), {shown: false}).values()].includes(120));
  assert.ok(![...draw(line(0, 1, 120, 2), {}, [{eye: 0, iris: 1}]).values()].includes(120));
});

test("a line of mode 2 or 3 is drawn among the lines after its ball, from the last row", () => {
  // Three lines meet at ball 3, the ball drawn last: row 0 runs left to ball 0, row 1 right to ball 1 and row 2 down to
  // ball 2. XBallz::DrawAllLines walks a ball's lines from the last row (Babyz.exe VA 0x48bbe4), so row 1 lies over
  // row 2 and under row 0 whether its mode puts it after both its balls or right after ball 3.
  const star = mode => drawBallModel(baby({
    frame: [at(-40, 0, 3), at(40, 0, 2), at(0, 40, 1), at(0, 0)],
    balls: [ball({diameter: 10}), ball({diameter: 10}), ball({diameter: 10}), ball({diameter: 10})],
    lines: [line(0, 3, 110, 1), line(3, 1, 120, mode), line(2, 3, 130, 1)]}));
  const pinned = pixels(star(2));
  // Rows 1 and 2 cross at (2, 1), rows 0 and 2 at (-3, 1).
  assert.deepEqual([pinned.get("2,1"), pinned.get("-3,1")], [120, 110]);
  assert.deepEqual(star(2).data, star(1).data);
  // Right after its second ball, ball 1, which is drawn before balls 2 and 3, row 1 lies under row 2 and over ball 1.
  const early = pixels(star(3));
  assert.deepEqual([early.get("2,1"), early.get("-3,1"), early.get("38,-1")], [130, 110, 120]);
});

test("a texture lock holds the pattern still without hiding it or locking the next ball", () => {
  const texture = checkered(90);
  const sample = (angle, fixedTextures) => pixels(drawBallModel(baby({
    frame: [[-15, 0, 0, angle, 0, 0], [15, 0, 0, angle, 0, 0]],
    balls: [ball({texture: 0}), ball({texture: 0})], textures: [texture], fixedTextures,
  })));
  const still = sample(0), turned = sample(12), one = sample(12, [0]);
  assert.notDeepEqual(still, turned);
  assert.deepEqual(new Set(one.values()), new Set([60, 90]));
  assert.deepEqual(sample(12, [-1]), still);
  for (const [point, color] of one) {
    assert.equal(color, (point.startsWith("-") ? still : turned).get(point));
  }
});

test("a transparent texture pixel stays out of a paint ball and of a line", () => {
  // The textured branches of XDrawPort::XDrawClipCircle and XDrawLine pass over a texture pixel of index 253
  // (Babyz.exe VA 0x4a4891, 0x4a6d68): the ball shows through the paint ball, and nothing is drawn on the line.
  const textures = [checkered(-1)];
  const painted = texture => pixels(drawBallModel(baby({frame: [at(0, 0)], balls: [ball({diameter: 40})], textures,
    paintBalls: [{ball: 0, size: 50, direction: [0, 0, -1], project: false, fill: 200, fuzz: 0, texture}]})));
  const plain = painted(null), textured = painted(0);
  assert.deepEqual(new Set(plain.values()), new Set([40, 200]));
  assert.deepEqual(new Set(textured.values()), new Set([40, 60]));
  assert.deepEqual([...textured.keys()], [...plain.keys()]);
  const shown = [...textured].filter(([, color]) => color === 60);
  assert.ok(shown.length > 0 && shown.length < [...plain.values()].filter(color => color === 200).length);
  assert.ok(shown.every(([point]) => plain.get(point) === 200));
  // A line in the color of its first ball takes that ball's texture. Between the balls it draws the texture's other
  // pixels only.
  const lined = texture => pixels(drawBallModel(baby({frame: [at(-20, 0), at(20, 0)], textures,
    balls: [ball({diameter: 10, texture}), ball({diameter: 10, fill: 80})], lines: [line(0, 1, -1, 1)]})));
  const between = drawn => [...drawn].filter(([point]) => Math.abs(Number(point.split(",")[0])) < 14);
  const whole = lined(null), holed = between(lined(0));
  assert.ok(between(whole).every(([, color]) => color === 40));
  assert.ok(holed.length > 0 && holed.length < between(whole).length);
  assert.ok(holed.every(([point, color]) => color === 60 && whole.get(point) === 40));
});

test("an iris takes a ring from its ball's outline mode and outline color", () => {
  // XBallz::DrawEyeball draws the iris with the iris ball's outline (Babyz.exe VA 0x48e3ba): a mode of 2 or more is
  // a ring of mode - 1 pixels inside the circle.
  const iris = (outline, outlineColor, diameter = 12) => {
    const {clip, ...drawn} = drawBallModel(baby({frame: [at(0, 0), at(2, 0, -1)],
      balls: [ball(), ball({diameter, fill: 200, outline, outlineColor})], eyes: [{eye: 0, iris: 1}]})).irises[0];
    return drawn;
  };
  const plain = {eye: 0, iris: 1, eyeX: 0, eyeY: 0, half: 10, from: [2, 0], x: 2, y: 0, radius: 6,
                 color: PALETTE[200]};
  assert.deepEqual(iris(3, 134), {...plain, ring: 2, ringColor: PALETTE[134]});
  assert.deepEqual(iris(2, 134), {...plain, ring: 1, ringColor: PALETTE[134]});
  // A ring as thick as the circle fills it with the outline's color: three pixels on a circle of five.
  assert.deepEqual(iris(4, 134, 6), {...plain, radius: 3, color: PALETTE[134]});
  // The other modes and an iris without an outline color give no ring.
  for (const [outline, outlineColor] of [[1, 134], [0, 134], [-1, 134], [3, -1]]) {
    assert.deepEqual(iris(outline, outlineColor), plain);
  }
  // The page draws the ring as the circle's stroke, inside the iris's half-width.
  const picture = {bounds: [-1, -1, 2, 1], width: 3, height: 2, data: new Uint8ClampedArray(24),
                   irises: [{eye: 4, iris: 5, eyeX: 0, eyeY: 0, half: 6, from: [1, 0], x: 1, y: 0, radius: 3,
                             color: "#123456", ring: 1, ringColor: "#abcdef",
                             clip: Uint8Array.from([1, 1, 0, 0, 0, 0])}]};
  assert.equal(pictureMarkup(picture, {dx: 10, dy: 20, clipId: "eyes"}),
               '<clipPath id="eyes-4"><path d="M9 19h2v1h-2z"/></clipPath><g data-eye="4 6" ' +
               'clip-path="url(#eyes-4)"><circle data-iris="5" data-eye-center="10,20" data-iris-from="1,0" ' +
               'cx="11" cy="20" r="2.5" ' +
               'fill="#123456" stroke="#abcdef" stroke-width="1"/></g>');
});

test("a form's textures are read again for another palette", () => {
  // Every frame of a form shares its texture list, and the list's colors are kept for the palette they were read in.
  const model = baby({frame: [at(0, 0)], balls: [ball({texture: 0})], textures: [checkered(90)]});
  const other = PALETTE.slice().reverse();
  const colors = palette => new Set(pixels(drawBallModel({...model, palette})).values());
  assert.deepEqual(colors(PALETTE), new Set([60, 90]));
  assert.deepEqual(colors(other), new Set([195, 165]));
  assert.deepEqual(colors(PALETTE), new Set([60, 90]));
});
