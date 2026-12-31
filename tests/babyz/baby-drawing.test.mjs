// The baby's additions to the live drawing of a converted model (web/babyz/ball-model-drawing.mjs,
// babyz/live-drawing.md), on authored forms of the kind tools/babyz/baby_model.py prepares: the faces of [Polygons]
// through the shared quadrilateral fill, the irises, each line's draw mode, the drawn balls in depth order, what a
// picture draws after one of its balls and the outline of a model that asks for one.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel, outlineEdges} from "../../web/babyz/ball-model-drawing.mjs";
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
                   {eye: 0, iris: 1, eyeX: 0, eyeY: 0, half: 10, from: [8, 0], x: 5, y: 0, radius: 4,
                    color: PALETTE[200], clip: undefined});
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

test("the held toy and the tray split an outlined baby at both balls in depth order", () => {
  // Ball 2 holds the toy but draws nothing itself. Its depth moves through the tray's ball 1.
  for (const [depth, order, middle] of [[2, [2, 1], 1], [-3, [1, 2], 2]]) {
    const model = baby({outline: true, balls: [ball(), ball(), ball({shown: false}), ball(), ball()],
                        frame: [at(0, 0, 4), at(30, 0), at(45, 0, depth), at(60, 0, -2), at(90, 0, -4)]});
    const picture = drawBallModel(model, null, [2, 1], true);
    const {over, width, bounds} = picture;
    assert.deepEqual([over.ball, over.next.ball], order);
    const atCenter = part => [0, 30, 60, 90].map(x => part.pixels[x - bounds[0] - bounds[1] * width]);
    assert.deepEqual(atCenter(over), middle === 1 ? [0, 1, 1, 1] : [0, 0, 1, 1]);
    assert.deepEqual(atCenter(over.next), middle === 1 ? [0, 0, 1, 1] : [0, 0, 0, 1]);
    // The middle part is copied into its own mask. Its first pixel has no outline, its last still has one.
    const drawn = pixels(picture);
    for (const [index, x] of [0, 30, 60, 90].entries()) {
      assert.equal(drawn.get(`${x - 10},-1`), index === middle ? 40 : 244);
      assert.equal(drawn.get(`${x + 8},-1`), 244);
    }
  }
});

test("a picture can part where a ball it leaves out lies, before all that belongs to the next drawn ball", () => {
  // Ball 2 is left out. It lies between ball 0 and ball 1, as the ball between the baby's hands that holds a toy does
  // (babyz/toys.md#playing-with-the-toy). One line of ball 1 is drawn before that ball and one after it.
  const model = depth => baby({
    frame: [at(0, 0), at(30, 0, -2), at(0, 0, depth), at(60, 0, -3)],
    balls: [ball(), ball({fill: 50}), ball({shown: false}), ball({fill: 60})],
    lines: [line(0, 1, 120, 1), line(1, 3, 130, 0)]});
  const parted = depth => {
    const picture = drawBallModel(model(depth), null, 2, true), drawn = pixels(picture);
    return [[-5, 5], [35, 5], [15, -1], [45, -1], [65, 5]].map(([x, y]) =>
      [drawn.get(`${x},${y}`), picture.over.pixels[(y - picture.bounds[1]) * picture.width + x - picture.bounds[0]]]);
  };
  assert.deepEqual(parted(-1), [[40, 0], [50, 1], [120, 1], [130, 1], [60, 1]]);
  // Behind every ball the whole picture follows it, and before every ball nothing does.
  assert.deepEqual(parted(5).map(([, after]) => after), [1, 1, 1, 1, 1]);
  assert.deepEqual(parted(-9).map(([, after]) => after), [0, 0, 0, 0, 0]);
  // A ball that is drawn parts the picture after itself with and without the request.
  assert.deepEqual(drawBallModel(model(-1), null, 1, true).over, drawBallModel(model(-1), null, 1).over);
  // A ball the model lacks parts nothing.
  assert.equal(drawBallModel(model(-1), null, 9, true).over, null);
});

// A drawing written as rows of cells: a mask of the cells that hold one of `kinds`.
function cells(drawing, kinds) {
  const rows = drawing.split(/\s+/);
  return {width: rows[0].length, height: rows.length,
          mask: Uint8Array.from(rows.join(""), cell => Number(kinds.includes(cell)))};
}

test("the outline marks the first and the last pixel of every run of a drawing's rows and columns", () => {
  // Each drawing shows the pixels the outline takes as # and its other pixels as o. XDrawPort::XCopyBitsWithOutline
  // walks the rows from the bottom one, each from the left, and then the columns from the left one, each from the
  // bottom, and does not start again where a row or a column ends (Babyz.exe VA 0x478f62). So a run at the left edge
  // starts only if the row below does not end drawn, a run at the bottom edge only if the column to its left does
  // not, and a run that reaches the right or the top edge has no end.
  const drawings = {
    "a shape with a hole": ".......  .#####.  .#o#o#.  .##.##.  .#o#o#.  .#####.  .......",
    "runs of one pixel": ".........  ...#...#.  ..#o#....  .#ooo#...  ..#o#....  ...#.....  .........",
    "two separate shapes": ".........  .###.###.  .#o#.#o#.  .###.###.  .........",
    "a drawing that fills its rectangle": "ooo  ooo  #oo",
    "runs that touch every edge": "o##.#  #...#  #.##o  ....#  ##..#",
    "runs that reach the right and the top edge": "o#..  ####  ..##",
    "runs that start at the left edge": "##.  o#.  #o#  ##.",
  };
  for (const [name, drawing] of Object.entries(drawings)) {
    const {width, height, mask} = cells(drawing, "#o");
    assert.deepEqual(outlineEdges(mask, width, height), cells(drawing, "#").mask, name);
  }
});

test("the second part of a parted drawing takes no outline on the first part or before it", () => {
  // XDrawPort::XCopyBitsWithOutlineAndMask leaves a run's start unmarked on a pixel of the part copied before, and a
  // run's end unmarked when a pixel of that part follows it (Babyz.exe VA 0x4794d4). Each pair is the first part and
  // the second, which shows the pixels its outline takes as #.
  const drawings = {
    "a second part that overlaps the first": [
      "..........  .ooooo....  .ooooo....  .ooooo....  .ooooo....  ..........  ..........",
      "..........  ..........  ..........  ...ooo###.  ...ooooo#.  ...######.  .........."],
    "a second part that touches the first": [
      "........  .ooo....  .ooo....  .ooo....  ........",
      "........  ....###.  ....#o#.  ....###.  ........"],
    "a second part inside the first": [
      ".......  .ooooo.  .ooooo.  .ooooo.  .ooooo.  .ooooo.  .......",
      ".......  .......  ..ooo..  ..ooo..  ..ooo..  .......  ......."],
    "a second part that ends where the first does": [
      ".....  .ooo.  .ooo.  .ooo.  .....",
      ".....  .....  ..o#.  .....  ....."],
  };
  for (const [name, [first, second]] of Object.entries(drawings)) {
    const {width, height, mask} = cells(second, "#o");
    assert.deepEqual(outlineEdges(mask, width, height, cells(first, "o").mask), cells(second, "#").mask, name);
  }
});

test("a model that asks for the outline is drawn with palette color 244 on the edge of its shape", () => {
  // A ball, a smaller one apart from it and an eye below them. The eye's iris lies 8 pixels to its right and is held
  // at 3, half the eye's half-width, where its circle of radius 4 reaches over the eye's right edge.
  const model = baby({frame: [at(0, 0), at(40, 0), at(0, 30), at(8, 30, -1)],
                      balls: [ball(), ball({diameter: 10, fill: 50}), ball({diameter: 12, fill: 60}),
                              ball({diameter: 8, fill: 200})],
                      eyes: [{eye: 2, iris: 3}]});
  const plain = drawBallModel(model), picture = drawBallModel({...model, outline: true}), drawn = pixels(picture);
  // A ball of half-width h spans the 2h - 1 columns and rows from h before its center. Each shape ends in the
  // outline's color to the left and the right of its middle row and at the top and the bottom of its middle column,
  // and keeps its own color inside. Nothing is drawn between the shapes.
  for (const [x, y, color] of [[-10, -1, 244], [8, -1, 244], [-1, -10, 244], [-1, 8, 244], [-1, -1, 40],
                               [35, -1, 244], [43, -1, 244], [39, -5, 244], [39, 3, 244], [39, -1, 50],
                               [-6, 29, 244], [4, 29, 244], [-1, 24, 244], [-1, 34, 244], [-1, 29, 60],
                               [9, -1, undefined], [34, -1, undefined]]) {
    assert.equal(drawn.get(`${x},${y}`), color, `${x},${y}`);
  }
  // The picture is the one drawn without the outline but for the pixels outlineEdges marks in its shape.
  const {width, height} = picture;
  const edges = outlineEdges(Uint8Array.from({length: width * height}, (_, pixel) => plain.data[pixel * 4 + 3] && 1),
                             width, height);
  const expected = Uint8ClampedArray.from(plain.data);
  edges.forEach((edge, pixel) => edge && expected.set([244, 244, 244], pixel * 4));
  assert.deepEqual(picture.data, expected);
  assert.deepEqual([picture.bounds, picture.balls], [plain.bounds, plain.balls]);
  // No iris shows on a pixel of the outline: the eye's right edge leaves the iris's clip and the pixel before it stays.
  const clip = (iris, x, y) => iris.clip[(y - picture.bounds[1]) * width + x - picture.bounds[0]];
  assert.deepEqual([picture.irises[0].x, clip(plain.irises[0], 4, 29), clip(picture.irises[0], 4, 29),
                    clip(picture.irises[0], 3, 29)], [3, 1, 0, 1]);
  assert.deepEqual(picture.irises[0].clip, plain.irises[0].clip.map((shown, pixel) => shown && !edges[pixel]));
  // A palette without the outline's color, as an authored one of a few colors, gives no outline.
  assert.deepEqual(drawBallModel({...model, outline: true, palette: PALETTE.slice(0, 244)}).data, plain.data);
});

test("a parted drawing is outlined in two, the first part alone and the second where the first is not", () => {
  // Ball 0 lies deepest and the drawing is parted after it, as the high chair's tray parts the seated baby's
  // (XBallz::HandleOutlineDraw, Babyz.exe VA 0x48c1db). Ball 1 touches ball 0 without covering any of it, and ball 2
  // lies over ball 0's lower edge.
  const model = shown => baby({outline: true, frame: [at(0, 0), at(19, 0, -1), at(-4, 12, -2)],
                               balls: [ball(), ball({fill: 50, shown}), ball({fill: 60, shown})]});
  const picture = drawBallModel(model(true), null, 0), drawn = pixels(picture);
  const whole = pixels(drawBallModel(model(true)));
  // Where balls 0 and 1 touch, each part ends in the outline's color. Drawn in one piece they have none between them.
  assert.deepEqual([drawn.get("8,-1"), drawn.get("9,-1")], [244, 244]);
  assert.deepEqual([whole.get("8,-1"), whole.get("9,-1")], [40, 50]);
  // The top of ball 2 lies on the first part and takes no outline. Its bottom, below the first part, takes one.
  assert.deepEqual([drawn.get("-5,2"), drawn.get("-5,20")], [60, 244]);
  // The picture is the one drawn without the outline but for the pixels that outlineEdges marks in the first part,
  // where the second leaves them, and in the second part against the first.
  const {width, height, bounds, over} = picture;
  const first = pixels(drawBallModel({...model(false), outline: false}));
  const under = Uint8Array.from({length: width * height}, (_, pixel) =>
    Number(first.has(`${pixel % width + bounds[0]},${Math.floor(pixel / width) + bounds[1]}`)));
  const marks = [outlineEdges(under, width, height), outlineEdges(over.pixels, width, height, under)];
  const plain = drawBallModel({...model(true), outline: false}, null, 0);
  const expected = Uint8ClampedArray.from(plain.data);
  over.pixels.forEach((second, pixel) => marks[second][pixel] && expected.set([244, 244, 244], pixel * 4));
  assert.deepEqual(picture.data, expected);
  assert.deepEqual(picture.over, plain.over);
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
