// The live drawing on the pages (web/babyz/live-models.mjs, babyz/live-drawing.md#on-the-pages): the SVG a drawing
// becomes, the baby's depth order carried from frame to frame, a fresh baby's order state, the added balls and the
// tears, a group's data worked out from its frame's ball points, the turn, the binding that makes the live frames'
// groups and follows the places showing the baby, and the part of a high chair frame drawn after the tray's ball, on
// authored forms of the kind tools/babyz/baby_model.py live_frames prepares.
import assert from "node:assert/strict";
import test from "node:test";
import {afterTilt, drawBallModel, drawEye, eyeBasis, projectBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {dressedForm} from "../../web/babyz/clothing.mjs";
import {createEyes, drawnEyes} from "../../web/babyz/eyes.mjs";
import {babyDepthOrder, bindLiveModels, drawBabyFrame, liveFrameAttributes, pathCovers, pictureMarkup, playableDollFrame, runPath,
        turnShift, unpackFrame} from "../../web/babyz/live-models.mjs";

// A gray palette: index i is #iiiiii.
const PALETTE = Array.from({length: 256}, (_, index) => `#${index.toString(16).padStart(2, "0").repeat(3)}`);

function ball(fields = {}) {
  return {diameter: 10, shown: true, fill: 40, outline: -1, outlineColor: -1, fuzz: 0, texture: null, ...fields};
}

// Two balls of the baby's form, both scales 256 so that points keep their coordinates and half-widths are half the
// diameters. In frame 10 ball 1 lies deeper and ball 0 over it, in frame 11 both lie at one depth.
function form(fields = {}) {
  return {name: "Authored baby", palette: PALETTE, roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false,
          drawLinesBeforeBalls: false, balls: [ball(), ball({fill: 90})], lines: [], paintBalls: [], textures: [],
          polygons: [], eyes: [], baseBallCount: 2, addedGroups: [], attached: {}, tears: [], origin: [0, 0],
          frames: {10: {frame: [[0, 0, 0, 0, 0, 0], [4, 0, 10, 0, 0, 0]]},
                   11: {frame: [[0, 0, 5, 0, 0, 0], [4, 0, 5, 0, 0, 0]]}}, ...fields};
}

test("runs become path data as tools/babyz/ball_raster.py run_path writes it", () => {
  assert.equal(runPath([[0, 0, 1]]), "M0 0h1v1h-1z");
  // Overlapping runs on consecutive rows share one outline, and a column of single pixels is one tall rectangle.
  assert.equal(runPath([[0, 0, 3], [1, 1, 3]]), "M0 0h3v1h1v1h-3v-1h-1z");
  assert.equal(runPath([[0, 0, 1], [0, 1, 1]]), "M0 0h1v2h-1v-1z");
  // A later outline moves from the start of the one before, and a negative number needs no space before it.
  assert.equal(runPath([[0, 0, 1], [5, 0, 2]]), "M0 0h1v1h-1zm5 0h2v1h-2z");
  assert.equal(runPath([[-3, -2, 2]]), "M-3-2h2v1h-2z");
  assert.equal(runPath([]), "");
});

test("a path covers the pixels of the runs it was made of", () => {
  // A ring about a hole, a run apart from it on two of its rows, and an outline above and left of the origin.
  const runs = [[-4, -3, 2], [0, 0, 5], [0, 1, 1], [4, 1, 1], [7, 1, 2], [0, 2, 5], [7, 2, 1]];
  const covers = pathCovers(runPath(runs)), painted = [];
  for (let y = -5; y < 5; y++) {
    for (let x = -6; x < 10; x++) if (covers(x, y)) painted.push(`${x},${y}`);
  }
  assert.deepEqual(painted, runs.flatMap(([x, y, width]) =>
    Array.from({length: width}, (_, column) => `${x + column},${y}`)));
  assert.equal(pathCovers("")(0, 0), false);
});

test("a picture becomes a path for each color and its irises circles clipped to their eyes' pixels", () => {
  const rgba = color => color === null ? [0, 0, 0, 0] : [...color, 255];
  const picture = {
    bounds: [-1, -1, 2, 1], width: 3, height: 2,
    data: Uint8ClampedArray.from([[10, 11, 12], [10, 11, 12], null, [255, 255, 255], null, [10, 11, 12]].flatMap(rgba)),
    irises: [{eye: 4, iris: 5, eyeX: 0, eyeY: 0, half: 3, from: [2, 0], x: 1, y: 0, radius: 2, color: "#123456",
              clip: Uint8Array.from([1, 1, 0, 0, 0, 0])}]};
  // The group of the eye names its ball and its half-width, and clips all it holds to the eye's shown pixels. The iris
  // names its eye's center and where the frame puts it from there, farther out than the eye keeps it.
  const iris = (x, y) => `<clipPath id="eyes-4"><path d="M9 19h2v1h-2z"/></clipPath><g data-eye="4 3" ` +
    `clip-path="url(#eyes-4)"><circle data-iris="5" data-eye-center="10,20" data-iris-from="2,0" ` +
    `cx="${x}" cy="${y}" r="2" fill="#123456"/></g>`;
  const paths = '<path fill="#0a0b0c" d="M9 19h2v1h-2zm2 1h1v1h-1z"/><path fill="#ffffff" d="M9 20h1v1h-1z"/>';
  assert.equal(pictureMarkup(picture, {dx: 10, dy: 20, clipId: "eyes"}), paths + iris(11, 20));
  // Looking at the user, the iris lies on its eye's center.
  assert.equal(pictureMarkup(picture, {dx: 10, dy: 20, clipId: "eyes", lookAtUser: true}), paths + iris(10, 20));
  // A picture that carries what it draws after a ball ends with a group of that part: here the second pixel of the
  // first row and the last of the second, with the eye. The rest comes before the group.
  const split = {...picture, over: {pixels: Uint8Array.from([0, 1, 0, 0, 0, 1]), eyes: [4]}};
  const below = '<path fill="#0a0b0c" d="M9 19h1v1h-1z"/><path fill="#ffffff" d="M9 20h1v1h-1z"/>';
  const front = '<path fill="#0a0b0c" d="M10 19h1v1h-1zm1 1h1v1h-1z"/>';
  assert.equal(pictureMarkup(split, {dx: 10, dy: 20, clipId: "eyes", overId: "front"}),
               `${below}<g id="front">${front}${iris(11, 20)}</g>`);
  // An eye drawn before that part keeps its iris before the group.
  assert.equal(pictureMarkup({...split, over: {...split.over, eyes: []}}, {dx: 10, dy: 20, clipId: "eyes", overId: "front"}),
               `${below}${iris(11, 20)}<g id="front">${front}</g>`);
  // Without a name for the group, or without the part, the markup is the whole picture's.
  assert.equal(pictureMarkup(split, {dx: 10, dy: 20, clipId: "eyes"}), paths + iris(11, 20));
  assert.equal(pictureMarkup({...picture, over: null}, {dx: 10, dy: 20, clipId: "eyes", overId: "front"}),
               paths + iris(11, 20));
});

test("the baby's balls of one depth keep the order the frame before left them in", () => {
  const baby = form();
  const after = drawBabyFrame(baby, 10, null);
  assert.deepEqual(after.balls.map(([index]) => index), [1, 0]);
  // Drawn on frame 10's order, ball 0 stays over ball 1. Drawn afresh, ball order puts ball 1 over it, as the prepared
  // pictures do.
  const carried = drawBabyFrame(baby, 11, after.depthOrder), fresh = drawBabyFrame(baby, 11, null);
  assert.deepEqual(carried.balls.map(([index]) => index), [1, 0]);
  assert.deepEqual(fresh.balls.map(([index]) => index), [0, 1]);
  const color = (picture, x, y) => picture.data[((y - picture.bounds[1]) * picture.width + x - picture.bounds[0]) * 4];
  assert.equal(color(carried, 2, 0), 40);
  assert.equal(color(fresh, 2, 0), 90);
  // A model drawn without a state carries none.
  assert.equal(drawBallModel({...baby, frame: baby.frames[11].frame}).depthOrder, null);
});

test("a fresh baby sorts its base balls and the added balls up to the last of group 0 or of the head's tears", () => {
  const baby = form({balls: Array.from({length: 7}, () => ball()), addedGroups: [0, 1, 0, 3, 5]});
  const state = babyDepthOrder(baby);
  assert.equal(state.activeCount, 5);
  assert.deepEqual(state.groupActivity, [100, 0, -1, 0, -1, 0, ...Array(10).fill(-1)]);
  // Ball 5 of group 3 is a tear, which takes part in the order before it is up.
  const tearful = babyDepthOrder({...baby, tears: [5]});
  assert.equal(tearful.activeCount, 6);
  assert.deepEqual(tearful.groupActivity, state.groupActivity);
});

test("a carried doll turns around its hand grip with chained attachments in the moving pose", () => {
  const records = Array.from({length: 7}, () => [0, 0, 0, 0, 0, 0]);
  records[6] = [20, 15, 0, 0, 0, 0];
  const bytes = Buffer.alloc(records.length * 9);
  bytes.writeInt16LE(20, 6 * 9);
  bytes.writeInt16LE(15, 6 * 9 + 2);
  const model = form({balls: records.map(() => ball()).concat(ball(), ball()),
                      attached: [[6, 5, 2, 0], [7, 7, 0, 0]], frames: {10: bytes.toString("base64")}});
  const doc = {createElementNS: () => ({setAttribute(key, value) { this[key] = value; }})};
  const data = {models: {doll: model}, palette: PALETTE, actions: {6: [10, 10, 10]}};
  for (const yaw of [0, 64, -128]) {
    const {frame, count} = playableDollFrame(doc, data, {name: "doll", action: 6, index: 2, yaw});
    assert.equal(count, 3);
    assert.equal(frame["data-toy-frame"], "Doll");
    const pose = records.concat([[25, 17, 0, 0, 0, 0], [32, 17, 0, 0, 0, 0]]);
    assert.deepEqual(model.frames[10], pose);
    const picture = drawBallModel({...model, frame: pose, yaw});
    const [, px, py] = picture.balls.find(([id]) => id === 6);
    const dx = -(picture.width >> 1) - picture.bounds[0], dy = -(picture.height >> 1) - picture.bounds[1];
    assert.equal(frame["data-hold"], `${px + dx},${py + dy}`);
    assert.ok(frame.innerHTML.endsWith(pictureMarkup(picture, {dx, dy})));
  }
});

test("a doll projects its hidden baby grip separately from the player's visible grip", () => {
  const bytes = Buffer.alloc(18 * 9);
  bytes.writeInt16LE(6, 2 * 9);
  bytes.writeInt16LE(4, 6 * 9 + 2);
  const model = form({balls: Array.from({length: 18}, () => ball()).concat(ball({shown: false})),
                      attached: [[2, -20, 0, 0]], frames: {10: bytes.toString("base64")}});
  const doc = {createElementNS: () => ({setAttribute(key, value) { this[key] = value; }})};
  const data = {models: {doll: model}, palette: PALETTE, actions: {16: [10]}};
  for (const [yaw, roll] of [[0, 0], [64, 0], [-23, 32]]) {
    const {frame} = playableDollFrame(doc, data, {name: "doll", action: 16, yaw, roll});
    const pose = {...model, frame: model.frames[10], yaw, roll};
    const {bounds: [left, top], points} = projectBallModel(pose);
    const grip = ([x, y]) => [x + Number(frame.x) - left, y + Number(frame.y) - top].join(",");
    assert.equal(frame["data-baby-hold"], grip(points[18]));
    assert.equal(frame["data-hold"], grip(points[6]));
    assert.ok(!drawBallModel(pose).balls.some(([id]) => id === 18));
  }
});

test("an added ball lies at its offset from its base ball, turned by that ball's frame angles", () => {
  // A quarter turn about the upright axis takes the offset (6, 0, 0) to (0, 0, -6).
  const baby = form({balls: [ball(), ball({fill: 90}), ball({fill: 120, diameter: 4}), ball({shown: false})],
                     addedGroups: [0, 0], attached: {2: [1, 6, 0, 0], 3: [0, 0, -9, 0]}});
  assert.deepEqual(drawBabyFrame(baby, 10).balls, [[1, 4, 0, 5], [2, 10, 0, 2], [0, 0, 0, 5]]);
  baby.frames[10].frame[1][4] = 64;
  assert.deepEqual(drawBabyFrame(baby, 10).balls, [[1, 4, 0, 5], [2, 4, 0, 2], [0, 0, 0, 5]]);
  // Another base ball carries it elsewhere.
  assert.deepEqual(drawBabyFrame({...baby, attached: {2: [0, 6, 0, 0]}}, 10).balls,
                   [[1, 4, 0, 5], [0, 0, 0, 5], [2, 6, 0, 2]]);
  // Ball 3 is hidden: no pixel and no square of it, but its point is known.
  const data = liveFrameAttributes(baby, 10, {"data-suckle-ball": 3});
  assert.equal(data["data-suckle-ball"], "0,-9");
  assert.equal(JSON.parse(data["data-hit-balls"]).some(([index]) => index === 3), false);
});

test("the tears' balls are drawn and hit where the place names them, and nowhere else", () => {
  // Ball 2 is a tear on ball 0, in front of it, and ball 3 an added ball of another group that no page shows.
  const baby = form({balls: [ball(), ball({fill: 90}), ball({fill: 120, diameter: 4, shown: false}),
                             ball({shown: false})],
                     addedGroups: [4, 2], attached: {2: [0, 0, 8, -6]}, tears: [2], ballPoints: {}});
  const dry = form();
  const same = (first, second) => ["balls", "bounds", "data"].forEach(part =>
    assert.deepEqual(first[part], second[part], part));
  same(drawBabyFrame(baby, 10), drawBabyFrame(dry, 10));
  const wet = drawBabyFrame(baby, 10, null, 0, null, "tears");
  assert.deepEqual(wet.balls, [[1, 4, 0, 5], [0, 0, 0, 5], [2, 0, 8, 2]]);
  const hit = layers => JSON.parse(liveFrameAttributes(baby, 10, {}, 0, layers)["data-hit-balls"]);
  assert.deepEqual(hit(""), [[1, 4, 0, 5], [0, 0, 0, 5]]);
  assert.deepEqual(hit("tears"), [[1, 4, 0, 5], [0, 0, 0, 5], [2, 0, 8, 2]]);
  // They turn with the baby, and a layer's name beside theirs changes nothing.
  assert.deepEqual(drawBabyFrame(baby, 10, null, 64, null, "5:6 tears").balls.find(([index]) => index === 2),
                   [2, -6, 8, 2]);
  // The form keeps its balls, so the next frame without the tears is the dry one again.
  same(drawBabyFrame(baby, 10), drawBabyFrame(dry, 10));
  // A frame with its own diameters keeps the tears' size, which no frame changes.
  baby.frames[12] = {frame: baby.frames[10].frame, diameters: [10, 30, 4, 10]};
  assert.deepEqual(drawBabyFrame(baby, 12, null, 0, null, "tears").balls.map(([index, , , half]) => [index, half]),
                   [[1, 15], [0, 5], [2, 2]]);
});

test("a frame's own diameters replace the form's", () => {
  const baby = form();
  baby.frames[12] = {frame: baby.frames[10].frame, diameters: [10, 30]};
  assert.deepEqual(drawBabyFrame(baby, 12).balls.map(([index, , , half]) => [index, half]), [[1, 15], [0, 5]]);
  assert.throws(() => drawBabyFrame(baby, 13), /no frame 13/);
});

test("a packed frame unpacks to its balls' records and draws as the records do", () => {
  // tools/babyz/baby_model.py pack_frame: three little-endian words of position and three signed bytes of angles for
  // each base ball, in base64.
  assert.deepEqual(unpackFrame("AID/fwIBgH//AQD+/wMAAEDA", 2),
                   [[-32768, 32767, 258, -128, 127, -1], [1, -2, 3, 0, 64, -64]]);
  assert.throws(() => unpackFrame("AAAA", 2), /does not hold/);
  const baby = form(), packed = form();
  packed.frames[10] = {frame: "AAAAAAAAAAAABAAAAAoAAAAA"};
  for (const yaw of [0, 64]) {
    const [drawn, expected] = [drawBabyFrame(packed, 10, null, yaw), drawBabyFrame(baby, 10, null, yaw)];
    assert.deepEqual(drawn.balls, expected.balls);
    assert.deepEqual(drawn.bounds, expected.bounds);
    assert.deepEqual(drawn.data, expected.data);
  }
  // The frame is unpacked once and kept.
  assert.deepEqual(packed.frames[10].frame, baby.frames[10].frame);
  assert.deepEqual(liveFrameAttributes(packed, 10, {"data-landing-ball": 1}),
                   liveFrameAttributes(baby, 10, {"data-landing-ball": 1}));
});

test("the page works out a group's data from its frame's ball points as the pose view writes it", () => {
  const baby = form({origin: [3, -2]});
  // Ball 1 lies deeper than ball 0. Their squares, widened by five pixels, span (-10, -10) to (14, 10) about the model
  // origin, whose center lies 2 to the right of it.
  assert.deepEqual(liveFrameAttributes(baby, 10, {"data-landing-ball": 1, "data-grab-center": 0}), {
    "data-hit-balls": "[[1,1,2,5],[0,-3,2,5]]", "data-hold-center": "-1,2", "data-landing-ball": "1,2",
    "data-frame-height": "20", "data-grab-center": "-3,2"});
  // A quarter turn brings ball 1 to the right of ball 0 and nearer, so ball 0 is the deeper.
  assert.equal(liveFrameAttributes(baby, 10, {}, 64)["data-hit-balls"], "[[0,-3,2,5],[1,7,2,5]]");
  // A list of balls, as the crawl's paws, gives their points in its order, separated by spaces.
  assert.deepEqual(liveFrameAttributes(baby, 10, {"data-glue-ball": 0, "data-paws": [1, 0, 1]}), {
    "data-hit-balls": "[[1,1,2,5],[0,-3,2,5]]", "data-hold-center": "-1,2", "data-glue-ball": "-3,2",
    "data-paws": "1,2 -3,2 1,2"});
});

test("the hand ball carries its frame angles for a Rattle independently of the baby's turn", () => {
  const baby = form();
  baby.frames[10].frame[1].splice(3, 3, 105, -87, 30);
  const attributes = liveFrameAttributes(baby, 10, {"data-hand-ball": 1}, 64);
  assert.equal(attributes["data-hand-ball"], "10,0");
  assert.equal(attributes["data-hand-angles"], "105,-87,30");
});

test("the high chair's mouth point follows the turn without becoming a drawn or hittable ball", () => {
  const before = drawBabyFrame(form({origin: [3, -2]}), 10, null, 64);
  // The mouth's ball is an added ball that no frame draws, here at the place of its base ball.
  const baby = form({origin: [3, -2], balls: [...form().balls, ball({shown: false})], addedGroups: [0],
                     attached: {2: [1, 0, 0, 0]}});
  for (const yaw of [0, 30, 64]) {
    const data = liveFrameAttributes(baby, 10, {"data-landing-ball": 1, "data-suckle-ball": 2}, yaw);
    assert.equal(data["data-suckle-ball"], data["data-landing-ball"]);
    assert.equal(JSON.parse(data["data-hit-balls"]).length, 2);
  }
  assert.equal(liveFrameAttributes(baby, 10, {"data-suckle-ball": 2}, 64)["data-suckle-ball"], "7,2");
  assert.deepEqual(drawBabyFrame(baby, 10, null, 64).data, before.data);
});

test("a turned frame turns its balls about the upright axis and orders them by their turned depths", () => {
  const baby = form();
  // A quarter turn takes (x, y, z) to (z, y, -x): ball 1 at (4, 0, 10) comes to (10, 0, -4), in front of ball 0.
  const turned = drawBabyFrame(baby, 10, null, 64);
  assert.deepEqual(turned.balls, [[0, 0, 0, 5], [1, 10, 0, 5]]);
  assert.deepEqual(turned.bounds, [-10, -10, 20, 10]);
  assert.deepEqual(drawBabyFrame(baby, 10, null, 0).balls, drawBabyFrame(baby, 10).balls);
});

test("a new turn moves the model origin by the change in the frame's top-left at the two turns", () => {
  const baby = form();
  // Frame 11's balls at (0, 0, 5) and (4, 0, 5) come to x 5 at a quarter turn, so the left edge moves from -10 to -5.
  assert.deepEqual(turnShift(baby, 11, 0, 64), [-5, 0]);
  assert.deepEqual(turnShift(baby, 11, 64, 0), [5, 0]);
  assert.deepEqual(turnShift(baby, 11, 64, 64), [0, 0]);
});

test("a roll turns a frame's balls in the picture's plane and moves the origin when it changes", () => {
  const baby = form();
  // A quarter roll takes ball 1 of frame 11 from (4, 0) to (0, -4), which moves the frame's top-left from (-10, -10)
  // to (-10, -14). A new roll moves the model origin by that change, as a new turn does.
  assert.deepEqual(drawBabyFrame({...baby, roll: 64}, 11).balls, [[0, 0, 0, 5], [1, 0, -4, 5]]);
  assert.deepEqual(turnShift(baby, 11, 0, 0, 11, "", null, 0, 64), [0, 4]);
  assert.deepEqual(turnShift(baby, 11, 0, 0, 11, "", null, 64, 0), [0, -4]);
  assert.deepEqual(turnShift(baby, 11, 0, 0, 11, "", null, 64, 64), [0, 0]);
});

test("the after-tilt turns a frame's balls in y and z after its turn and moves the origin when it changes", () => {
  // XBallz::CalcAfterTilt (VA 0x486fa7): the base -7 less a tenth of the turn's distance from a quarter turn, -13
  // unturned and -7 at a quarter turn, the turn taken with the heading of the facer ball's frame angles. Frame 12's
  // facer, ball 0, is turned a quarter about the upright axis.
  const baby = form({actorTilt: {base: -7, referenceBall: 0}});
  baby.frames[12] = {frame: [[0, 0, 0, 0, 64, 0], [4, 0, 10, 0, 0, 0]]};
  const model = (number, yaw) => ({...baby, frame: baby.frames[number].frame, yaw});
  assert.deepEqual([afterTilt(model(10, 0)), afterTilt(model(10, 64)), afterTilt(model(12, 0))], [-13, -7, -7]);
  assert.equal(afterTilt({...model(10, 0), actorTilt: undefined}), 0);
  // The coefficients (243, -80) of -13 take ball 1 from (4, 0, 10) to (4, -4, 9), still behind ball 0.
  const tilted = drawBabyFrame(baby, 10, null);
  assert.deepEqual(tilted.balls, [[1, 4, -4, 5], [0, 0, 0, 5]]);
  assert.deepEqual(tilted.bounds, [-10, -14, 14, 10]);
  // XBallz::MoveFrameRect works the frame before out at the new frame's turn and after-tilt (VA 0x485102). Frame 11
  // at the quarter turn and its tilt of -7 has its top-left at (-5, -10), against (-10, -12) unturned at -13.
  assert.deepEqual(turnShift(baby, 11, 0, 64), [-5, -2]);
  assert.deepEqual(turnShift(baby, 11, 64, 0), [5, 2]);
  // At one turn the next frame's facer can change the tilt alone: frame 10 at -7 has its top at -12.
  assert.deepEqual(turnShift(baby, 10, 0, 0, 12), [0, -2]);
  assert.deepEqual(turnShift(baby, 10, 0, 0), [0, 0]);
});

test("a fixed turn still moves the live origin when the next pose changes the facer's tilt", () => {
  const baby = form({actorTilt: {base: -7, referenceBall: 0},
                     groups: [["crawl-0", 10, {}], ["crawl-1", 12, {}], ["crawl-2", 11, {}]]});
  baby.frames[12] = {frame: [[0, 0, 0, 0, 64, 0], [4, 0, 20, 0, 0, 0]]};
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  function show(href) {
    place.attributes.href = href;
    const detail = {place, shift: [0, 0]};
    listeners["babyz-baby-frame"]({detail});
    return detail.shift;
  }
  // Both pictures have their top at -14. The previous pose reprojected at the
  // new tilt has its top at -12 going forward and -17 coming back.
  assert.deepEqual(show("#crawl-0"), [0, 0]);
  assert.deepEqual(show("#crawl-1"), [0, -2]);
  assert.deepEqual(show("#crawl-1"), [0, 0]);
  assert.deepEqual(show("#crawl-0"), [0, 3]);
  // Frame 11 has different bounds but the same tilt as 10.
  assert.deepEqual(show("#crawl-2"), [0, 0]);
});

test("a frame shown at a roll is drawn and measured at that roll, and a new roll moves the origin", () => {
  // The playback names the roll in the place's data-roll (babyz/clothing.md#the-changing-table-on-the-pages).
  const baby = form({origin: [3, -2], groups: [["crawl-0", 10, {}], ["crawl-1", 11, {}]],
                     ballPoints: {"data-landing-ball": 1}});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  const show = (href, roll) => {
    Object.assign(place.attributes, {href, "data-roll": String(roll)});
    const detail = {place, shift: [0, 0]};
    listeners["babyz-baby-frame"]({detail});
    return detail.shift;
  };
  const points = (form, number) => liveFrameAttributes(form, number, {"data-landing-ball": 1})["data-landing-ball"];
  assert.deepEqual(show("#crawl-0", 0), [0, 0]);
  const first = drawBabyFrame(baby, 10), rolled = {...baby, roll: 64};
  assert.deepEqual(show("#crawl-1", 64), turnShift(baby, 10, 0, 0, 11, "", null, 0, 64));
  assert.notDeepEqual(turnShift(baby, 10, 0, 0, 11, "", null, 0, 64), [0, 0]);
  assert.equal(elements["crawl-1"].innerHTML, pictureMarkup(drawBabyFrame(rolled, 11, first.depthOrder),
                                                            {dx: -3, dy: 2, clipId: "live-eye-crawl-1"}));
  assert.equal(elements["crawl-1"].attributes["data-landing-ball"], points(rolled, 11));
  // Shown again upright, the frame takes its data at roll 0.
  show("#crawl-1", 0);
  assert.equal(elements["crawl-1"].attributes["data-landing-ball"], points(baby, 11));
});

test("the page draws its dolls and each live frame a place shows, carrying the baby's order", () => {
  // The pose view leaves the group of frame 11 that the planner shows to the page, with its pickup.
  const baby = form({origin: [3, -2], groups: [["planner-1", 11, {"data-pickup-sequence": "held-reference-"}]],
                     ballPoints: {"data-landing-ball": 1}});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const made = (dataset = {}) => ({attributes: {}, dataset, innerHTML: "", setAttribute(key, value) {
    this.attributes[key] = value;
    if (key.startsWith("data-")) {
      this.dataset[key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
    }
  }});
  const element = (dataset = {}) => ({...made(dataset), parentNode: defs});
  const frames = {"entry-reference-0": element({liveFrame: "10"}), "entry-reference-1": element({liveFrame: "11"}),
                  "held-reference-0": element()};
  const doll = element({liveModel: "Authored doll"});
  const gaze = {checked: false, listeners: [], addEventListener(type, listener) { this.listeners.push(listener); }};
  const place = {href: "#entry-reference-0", getAttribute(name) { return name === "href" ? this.href : null; }};
  const dolls = {palette: PALETTE,
                 models: {"Authored doll": {...form(), frame: baby.frames[10].frame, palette: undefined}}};
  const elements = {"live-dolls": {textContent: JSON.stringify(dolls)},
                    "baby-live": {textContent: JSON.stringify(baby)}, "pose-gaze": gaze, ...frames};
  const doc = {getElementById: id => elements[id] ?? null, addEventListener() {},
               querySelectorAll: selector => selector === "[data-live-model]" ? [doll] : [place],
               createElementNS(namespace, name) {
                 assert.deepEqual([namespace, name], ["http://www.w3.org/2000/svg", "g"]);
                 return made();
               }};
  const observers = [];
  globalThis.MutationObserver = class {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target, options) {
      assert.deepEqual([target, options], [place, {attributeFilter: ["href", "data-layers", "data-held-ball"]}]);
    }
  };
  try {
    bindLiveModels(doc);
  } finally {
    delete globalThis.MutationObserver;
  }
  const markup = (id, picture, lookAtUser = false) => pictureMarkup(picture, {dx: -3, dy: 2, clipId: `live-eye-${id}`,
                                                                              lookAtUser});
  assert.equal(doll.innerHTML, pictureMarkup(drawBallModel({...form(), frame: baby.frames[10].frame})));
  // The planner's group carries its pickup and the frame's number. The data of frame 11's ball points waits until the
  // frame is shown, as the frame the place starts with has its own.
  assert.deepEqual(elements["planner-1"].attributes, {id: "planner-1", "data-pickup-sequence": "held-reference-",
                                                      "data-live-frame": "11"});
  const first = drawBabyFrame(baby, "10");
  assert.equal(frames["entry-reference-0"].innerHTML, markup("entry-reference-0", first));
  assert.deepEqual(frames["entry-reference-0"].attributes, liveFrameAttributes(baby, 10, {"data-landing-ball": 1}));
  assert.deepEqual(frames["entry-reference-1"].attributes, {});
  const show = href => {
    place.href = href;
    observers[0].callback([{target: place}]);
  };
  show("#entry-reference-1");
  const carried = drawBabyFrame(baby, "11", first.depthOrder);
  assert.equal(frames["entry-reference-1"].innerHTML, markup("entry-reference-1", carried));
  // The same frame again is left as it is. A live frame after a prepared one goes on from the order of the live frame
  // before it.
  frames["entry-reference-1"].innerHTML = "kept";
  show("#entry-reference-1");
  assert.equal(frames["entry-reference-1"].innerHTML, "kept");
  frames["held-reference-0"].innerHTML = "prepared";
  show("#held-reference-0");
  assert.equal(frames["held-reference-0"].innerHTML, "prepared");
  show("#entry-reference-1");
  assert.equal(frames["entry-reference-1"].innerHTML, markup("entry-reference-1", carried));
  // A group the page made is drawn when shown, as the pose view's are. A live frame that no place shows any more has
  // given its shapes up, and a prepared one keeps them.
  show("#planner-1");
  assert.deepEqual(Object.values(frames).map(({innerHTML}) => innerHTML), ["", "", "prepared"]);
  assert.equal(elements["planner-1"].innerHTML, markup("planner-1", carried));
  const points = liveFrameAttributes(baby, 11, {"data-landing-ball": 1});
  // The coordinates match the fresh pose, but ball 0 is still in front of ball 1.
  points["data-hit-balls"] = JSON.stringify(JSON.parse(points["data-hit-balls"]).reverse());
  assert.deepEqual(elements["planner-1"].attributes, {id: "planner-1", "data-pickup-sequence": "held-reference-",
                                                      "data-live-frame": "11", ...points});
  show("#entry-reference-1");
  assert.notEqual(markup("entry-reference-1", carried), markup("entry-reference-1", drawBabyFrame(baby, "11")));
  // The gaze control draws the frame shown again with the irises on their eyes' centers, and leaves a prepared frame.
  frames["entry-reference-1"].innerHTML = "";
  gaze.checked = true;
  gaze.listeners.forEach(listener => listener());
  assert.equal(frames["entry-reference-1"].innerHTML, markup("entry-reference-1", carried, true));
  assert.equal(frames["held-reference-0"].innerHTML, "prepared");
});

// A page of `elements` with a place that shows the first entry frame, bound to the live drawing, and the listeners the
// module added.
function shownPlace(elements, ...others) {
  const place = {attributes: {href: "#entry-reference-0", transform: "translate(100 200)"},
                 getAttribute(name) { return this.attributes[name] ?? null; }};
  const listeners = {};
  elements["room-entry-pose"] = place;
  const doc = {getElementById: id => elements[id] ?? null, querySelectorAll: () => [place, ...others],
               addEventListener(type, listener) { listeners[type] = listener; },
               createElementNS: () => ({attributes: {}, dataset: {}, innerHTML: "", setAttribute(key, value) {
                 this.attributes[key] = value;
                 if (key.startsWith("data-")) {
                   this.dataset[key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
                 }
               }})};
  let notify;
  globalThis.MutationObserver = class {
    constructor(callback) { notify = callback; }
    observe() {}
  };
  try {
    bindLiveModels(doc);
  } finally {
    delete globalThis.MutationObserver;
  }
  return {place, listeners, notify};
}

// A shared SVG with the two-ball stock baby and a second appearance. Only the main
// document carries the packed animation. The playback for each place sees its own data.
function sharedPage(t) {
  const elements = {}, timers = [];
  const clock = {Math: {random: () => 0.5}, setTimeout(callback) { timers.push(callback); }};
  const defs = {append(group) { elements[group.id] = group; }};
  const group = (dataset = {}) => ({
    dataset, parentNode: defs, innerHTML: "",
    cloneNode() { return group({...this.dataset}); },
    setAttribute(key, value) {
      if (key === "id") this.id = value;
      else this.dataset[key.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
    },
  });
  const baby = form({
    ballPoints: {"data-pivots": [0]}, groups: [["crawl-0", 11, {"data-pickup-sequence": "held-"}]],
    layerScripts: {chew: ["700:700,701"]}, face: {mouth: 1},
    appearances: {landingBall: 1, positions: {10: {1: [12, 0, 10]}},
      forms: {alternate: {form: {balls: [ball({fill: 150}), ball()], baseBallCount: 2}, lids: {upper: "#554433"}}}},
  });
  elements["entry-reference-0"] = group({liveFrame: "10"});
  elements["layered-chew"] = group({frames: "2"});
  elements["baby-live"] = {dataset: {appearance: "alternate"}, textContent: JSON.stringify(baby)};
  elements["baby-eyes"] = group({upper: "#887766"});
  elements["baby-scripts"] = group({scripts: JSON.stringify({pivotBalls: [0], toyLanding: {ball: 0}})});
  const actor = (prefix, nodes) => {
    const listeners = {}, blinks = [], place = {attributes: {href: "#" + prefix + "entry-reference-0"},
      getAttribute(name) { return this.attributes[name] ?? null; }};
    const doc = {
      getElementById(id) { return nodes[id] ?? this.resolve?.(id) ?? null; },
      setFrameResolver(resolve) { this.resolve = resolve; },
      addEventListener(type, listener) { listeners[type] = listener; },
      dispatchEvent(event) { if (event.type === "babyz-baby-blink") blinks.push(event.detail.blink); },
      querySelectorAll: () => [place], createElementNS: () => group(), visible: () => true,
    };
    nodes["room-entry-pose"] = place;
    return {doc, place, blinks, send: (type, detail) => listeners[type]({detail}), get: id => doc.getElementById(id)};
  };
  globalThis.MutationObserver = class { observe() {} };
  t.after(() => { delete globalThis.MutationObserver; });
  const first = actor("", elements);
  bindLiveModels(first.doc, clock);
  // Only the first binding should read the source, even after a turn or a change of clothes.
  elements["baby-live"].textContent = "";
  return {first, elements, step() { timers.splice(0).forEach(step => step()); }, add(prefix, appearance = "") {
    const next = actor(prefix, {"baby-live": group(appearance ? {appearance} : {}),
                                "baby-eyes": group(),
                                "baby-scripts": group()});
    next.doc.mainDocument = first.doc;
    first.send("babyz-bind-live-playmate", {doc: next.doc, prefix});
    return next;
  }};
}

test("playmates share the animation and keep their own drawing, targets, poses and landing pivots", t => {
  const {first, elements, add} = sharedPage(t);
  const original = first.get("entry-reference-0"), drawing = original.innerHTML, hits = original.dataset.hitBalls;
  first.get("layered-chew").dataset.poses = "";
  const next = add("playmate1-"), entry = next.get("entry-reference-0");
  assert.equal(entry, elements["playmate1-entry-reference-0"]);
  assert.equal(next.get("playmate1-entry-reference-0"), entry);
  assert.equal(next.get("not-a-frame"), null);
  assert.notEqual(entry.innerHTML, drawing);
  assert.equal(entry.dataset.hitBalls, liveFrameAttributes(form(), 10)["data-hit-balls"]);
  assert.notEqual(entry.dataset.hitBalls, hits);
  assert.equal(entry.dataset.pivots, "0,0");
  assert.equal(original.dataset.pivots.split(" ").length, 2);
  const scripts = actor => JSON.parse(actor.get("baby-scripts").dataset.scripts);
  assert.deepEqual(scripts(first), {pivotBalls: [0, 1], toyLanding: {ball: 1}});
  assert.deepEqual(scripts(next), {pivotBalls: [0], toyLanding: {ball: 0}});
  assert.equal(next.get("baby-eyes").dataset.upper, "#887766");
  assert.equal(first.get("baby-eyes").dataset.upper, "#554433");
  assert.equal(next.get("layered-chew").dataset.poses, "700:700,701");
  assert.equal(first.get("layered-chew").dataset.poses, "");
  assert.notEqual(next.get("baby-face"), first.get("baby-face"));
  assert.deepEqual(JSON.parse(next.get("baby-face").dataset.face), {mouth: 1});
  // A read at a turn prepares only this baby's hit data. A subsequent drawing
  // frees only this baby's old shapes and gives the held toy its own foreground.
  assert.equal(elements["playmate1-crawl-0"], undefined);
  const {place} = next;
  place.attributes["data-turn"] = "64";
  next.send("babyz-baby-frame", {place, read: "crawl-0"});
  const crawl = next.get("crawl-0");
  assert.equal(crawl.dataset.pickupSequence, "held-");
  assert.equal(crawl.dataset.hitBalls, liveFrameAttributes(form(), 11, {}, 64)["data-hit-balls"]);
  assert.equal(crawl.innerHTML, "");
  assert.equal(first.get("crawl-0").dataset.hitBalls, undefined);
  Object.assign(place.attributes, {href: "#crawl-0", "data-held-ball": "0"});
  next.send("babyz-baby-frame", {place});
  assert.match(crawl.innerHTML, /id="playmate1-crawl-0-over-toy"/);
  assert.equal(entry.innerHTML, "");
  assert.equal(original.innerHTML, drawing);
  assert.equal(original.dataset.hitBalls, hits);
});

test("a hidden playmate pauses its blink while the two visible babies keep going", t => {
  const {first, add, step} = sharedPage(t);
  const next = add("playmate1-"), last = add("playmate2-");
  last.doc.visible = () => false;
  for (let i = 0; i < 4; i++) step();
  assert.deepEqual(first.blinks, ["closed", "opened"]);
  assert.deepEqual(next.blinks, first.blinks);
  assert.deepEqual(last.blinks, []);
  last.doc.visible = () => true;
  step();
  assert.deepEqual(last.blinks, ["closed"]);
  assert.deepEqual(first.blinks, ["closed", "opened"]);
  assert.notEqual(next.get("entry-reference-0"), last.get("entry-reference-0"));
});

test("a playmate with its own appearance populates empty script data and live rebinding resets primary pivots", t => {
  const {first, elements, add} = sharedPage(t);
  const guest = add("playmate1-", "alternate");
  const guestEntry = guest.get("entry-reference-0");
  assert.ok(guestEntry.dataset.hitBalls);
  assert.deepEqual(JSON.parse(guest.get("baby-scripts").dataset.scripts),
                   {pivotBalls: [0, 1], toyLanding: {ball: 1}});
  assert.equal(guest.get("baby-eyes").dataset.upper, "#554433");

  delete elements["baby-live"].dataset.appearance;
  first.send("babyz-rebind-live-baby", {});
  assert.deepEqual(JSON.parse(first.get("baby-scripts").dataset.scripts),
                   {pivotBalls: [0], toyLanding: {ball: 0}});
  assert.equal(first.get("baby-eyes").dataset.upper, "#887766");

  first.send("babyz-rebind-live-baby", {empty: true});
  assert.equal(first.get("entry-reference-0").innerHTML, "");
});

test("the live frame keeps both eye points when an omitted eye and a zero-size eye leave the hit list", () => {
  const balls = Array.from({length: 120}, () => ball({shown: false}));
  balls[0] = ball();
  balls[36] = ball({diameter: 0});
  const frame = balls.map(() => [0, 0, 0, 0, 0, 0]);
  frame[35] = [11, -32, 0, 0, 0, 0];
  frame[36] = [-5, -31, 0, 0, 0, 0];
  const baby = form({baseBallCount: 120, balls, frames: {10: {frame}}, origin: [3, -2], groups: [["sit-0", 10, {}]]});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  place.attributes.href = "#sit-0";
  listeners["babyz-baby-frame"]({detail: {place}});
  assert.equal(elements["sit-0"].dataset.eyePoints, "8,-30 -8,-29");
  assert.equal(elements["sit-0"].dataset.hitBalls, "[[0,-3,2,5]]");
});

test("a frame shown at a turn is drawn there at once, with its data, and answers how far the origin moves", () => {
  // The pose view leaves the groups of frames 10 and 11 to the page, and the playback shows them through
  // babyz-baby-frame with the place's data-turn.
  const baby = form({origin: [3, -2], groups: [["crawl-0", 10, {}], ["crawl-1", 11, {}]],
                     ballPoints: {"data-landing-ball": 1}});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "held-reference-0": {dataset: {}, innerHTML: ""}, "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  const markup = (id, picture) => pictureMarkup(picture, {dx: -3, dy: 2, clipId: `live-eye-${id}`});
  const show = (href, turn) => {
    Object.assign(place.attributes, {href, "data-turn": String(turn)});
    const detail = {place, shift: [0, 0]};
    listeners["babyz-baby-frame"]({detail});
    return detail.shift;
  };
  // At turn 0 nothing moves, and the group takes its data as it is shown.
  assert.equal(elements["crawl-0"].attributes["data-hit-balls"], undefined);
  assert.deepEqual(show("#crawl-0", 0), [0, 0]);
  assert.equal(elements["crawl-0"].attributes["data-hit-balls"],
               liveFrameAttributes(baby, 10, {"data-landing-ball": 1})["data-hit-balls"]);
  const first = drawBabyFrame(baby, 10);
  assert.equal(elements["crawl-0"].innerHTML, markup("crawl-0", first));
  // At turn 64 the next frame is drawn turned on the order the frame before left, carries its data at that turn, and
  // the origin moves by turnShift from the frame before at its turn.
  assert.deepEqual(show("#crawl-1", 64), turnShift(baby, 10, 0, 64, 11));
  const turned = drawBabyFrame(baby, 11, first.depthOrder, 64);
  assert.equal(elements["crawl-1"].innerHTML, markup("crawl-1", turned));
  for (const [name, value] of Object.entries(liveFrameAttributes(baby, 11, {"data-landing-ball": 1}, 64))) {
    assert.equal(elements["crawl-1"].attributes[name], value, name);
  }
  // At one turn the next frame moves nothing more. A prepared frame lies at turn 0, so turning back for it moves the
  // origin by the frame before at the two turns, and the data of a group shown again at turn 0 is worked out again.
  assert.deepEqual(show("#crawl-0", 64), [0, 0]);
  assert.deepEqual(show("#held-reference-0", 0), turnShift(baby, 10, 64, 0));
  assert.deepEqual(show("#crawl-1", 0), [0, 0]);
  assert.deepEqual(elements["crawl-1"].attributes["data-hit-balls"],
                   liveFrameAttributes(baby, 11, {"data-landing-ball": 1})["data-hit-balls"]);
});

test("a hidden room sharing the baby's frame cannot turn it back during a body redraw", () => {
  const baby = form({groups: [["crawl-0", 10, {}]], thinFat: [[1, 0, 4]]});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}, "baby-care": {dataset: {fatness: "50"}}};
  const other = {attributes: {href: "#crawl-0", display: "none", "data-turn": "0"},
                 getAttribute(name) { return this.attributes[name] ?? null; }};
  const {place, listeners, notify} = shownPlace(elements, other);
  const show = current => listeners["babyz-baby-frame"]({detail: {place: current}});
  Object.assign(place.attributes, {href: "#crawl-0", "data-turn": "32"});
  show(place);
  listeners["babyz-care-fields"]({detail: {fatness: 100}});
  const grown = form({balls: [ball(), ball({fill: 90, diameter: 14})]});
  function check(turn) {
    const picture = drawBabyFrame(grown, 10, null, turn);
    assert.equal(elements["crawl-0"].dataset.hitBalls, liveFrameAttributes(grown, 10, {}, turn)["data-hit-balls"]);
    assert.equal(elements["crawl-0"].innerHTML, pictureMarkup(picture, {clipId: "live-eye-crawl-0"}));
  }
  check(32);
  notify([{target: other}]);
  check(32);
  // Arrival measures the new room's frame before revealing the baby. On return the old
  // place still has the same frame and turn, but the shared drawing now faces forward.
  place.attributes.display = "none";
  elements["room-entry-pose"] = other;
  show(other);
  check(0);
  elements["room-entry-pose"] = place;
  show(place);
  check(32);
});

test("the saved body and later meals resize live pixels and hits without accumulating diameter changes", () => {
  const baby = form({groups: [["crawl-0", 10, {}]], thinFat: [[0, -8, 24], [1, 0, 25]]});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}, "baby-care": {dataset: {fatness: "0"}}};
  const {place, listeners} = shownPlace(elements);
  place.attributes.href = "#crawl-0";
  listeners["babyz-baby-frame"]({detail: {place}});
  const check = (first, second) => {
    const plain = form({balls: [ball({diameter: first}), ball({fill: 90, diameter: second})]});
    const expected = pictureMarkup(drawBabyFrame(plain, 10), {clipId: "live-eye-crawl-0"});
    assert.equal(elements["crawl-0"].innerHTML, expected);
    assert.equal(elements["crawl-0"].dataset.hitBalls, liveFrameAttributes(plain, 10)["data-hit-balls"]);
  };
  check(2, 10);
  for (const [fatness, first, second] of [[19, 9, 10], [20, 10, 10], [75, 10, 10], [76, 11, 11],
                                         [85, 20, 20], [100, 34, 35], [7, 4, 10], [50, 10, 10]]) {
    listeners["babyz-care-fields"]({detail: {fatness}});
    check(first, second);
  }
});

test("an imported body combines its saved weight changes with pose diameters and clothing adjustments", () => {
  const baby = form({groups: [["crawl-0", 10, {}]], grown: {0: 4}});
  const stock = {balls: baby.balls, baseBallCount: 2, thinFat: [[1, -8, 24]]};
  baby.appearances = {positions: {}, forms: {AB: {form: stock}}};
  baby.frames[10].diameters = [20, 12];
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const savedMaterials = {form: "AB", thinFat: [[0, -6, 12]]};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {dataset: {appearance: "AB"}, savedMaterials, textContent: JSON.stringify(baby)},
                    "babyz-storage": {dataset: {fatness: "100"}}};
  const {place, listeners} = shownPlace(elements);
  place.attributes.href = "#crawl-0";
  listeners["babyz-baby-frame"]({detail: {place}});
  for (const [fatness, diameter] of [[100, 36], [0, 18], [50, 24], [100, 36]]) {
    listeners["babyz-care-fields"]({detail: {fatness}});
    const plain = form({balls: [ball({diameter}), ball({fill: 90, diameter: 12})]});
    assert.equal(elements["crawl-0"].dataset.hitBalls, liveFrameAttributes(plain, 10)["data-hit-balls"]);
    assert.equal(elements["crawl-0"].innerHTML, pictureMarkup(drawBabyFrame(plain, 10), {clipId: "live-eye-crawl-0"}));
  }
});

// The spots of the chicken pox (babyz/illness.md#the-spots), which tools/babyz/baby_model.py keeps in the form with the
// place among the paint balls where each is drawn, or null for one that is not drawn.
test("the spots the last babyz-illness event names are drawn among the paint balls where the form places them", () => {
  const paint = (ball, size, fill) => ({ball, size, direction: [0, 0, -1], project: false, fill, fuzz: 0,
                                        texture: null});
  const baby = form({groups: [["crawl-0", 10, {}]], paintBalls: [paint(0, 30, 120), paint(1, 30, 130)],
                     spots: [{...paint(1, 40, 200), at: 1}, null, {...paint(0, 50, 210), at: 2}]});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  const markup = picture => pictureMarkup(picture, {clipId: "live-eye-crawl-0"});
  place.attributes.href = "#crawl-0";
  listeners["babyz-baby-frame"]({detail: {place}});
  const plain = drawBabyFrame(baby, 10);
  assert.equal(elements["crawl-0"].innerHTML, markup(plain));
  // Spots 0 and 2 show, each where its `at` puts it among the paint balls. Spot 1 is not drawn.
  listeners["babyz-illness"]({detail: {sick: true, spots: "111" + "0".repeat(14)}});
  const spotted = drawBabyFrame({...baby, paintBalls: [paint(0, 30, 120), paint(1, 40, 200), paint(1, 30, 130),
                                                       paint(0, 50, 210)]}, 10, plain.depthOrder);
  assert.notEqual(markup(spotted), markup(plain));
  assert.equal(elements["crawl-0"].innerHTML, markup(spotted));
  // The level falls and they are hidden again.
  listeners["babyz-illness"]({detail: {sick: false, spots: "0".repeat(17)}});
  assert.equal(elements["crawl-0"].innerHTML, markup(drawBabyFrame(baby, 10, spotted.depthOrder)));
});

test("a look turns the head with each frame shown, about the neck, and the frame's data with it", () => {
  // Ball 0 is the neck and ball 1 the head, 20 units above it and in front of it.
  const frames = {10: {frame: [[0, 0, 0, 0, 0, 0], [0, -20, -8, 0, 0, 0]]},
                  11: {frame: [[1, 0, 0, 0, 0, 0], [1, -20, -8, 0, 0, 0]]}};
  const baby = form({frames, groups: [["sit-0", 10, {}], ["sit-1", 11, {}]], ballPoints: {"data-grab-center": 0},
                     head: {neck: 0, balls: [1], yaw: [-35, 35], pitch: [-20, 25]}});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  const look = detail => listeners["babyz-baby-look"]({detail: {place, ...detail}});
  const show = (id, turn = 0) => {
    Object.assign(place.attributes, {href: "#" + id, "data-turn": String(turn)});
    const detail = {place, shift: [0, 0]};
    listeners["babyz-baby-frame"]({detail});
    return detail;
  };
  // A prepared frame shows no turn of the head, and the playback hears of none.
  assert.equal(show("entry-reference-0").head, undefined);
  assert.deepEqual(show("sit-0").head, [0, 0, 0]);
  // The neck lies at (100, 200) in the scene. A look 240 pixels to its left starts the head's turn, a step with each
  // frame, shown again or another.
  look({kind: "point", at: [-140, 200]});
  let order = drawBabyFrame(baby, 10).depthOrder;
  for (const [id, number, yaw] of [["sit-0", 10, 3], ["sit-1", 11, 9], ["sit-0", 10, 18]]) {
    assert.deepEqual(show(id).head, [yaw, 0, 0]);
    const picture = drawBabyFrame(baby, number, order, 0, null, "", [yaw, 0, 0]);
    assert.equal(elements[id].innerHTML, pictureMarkup(picture, {clipId: `live-eye-${id}`}));
    assert.equal(elements[id].attributes["data-hit-balls"],
                 liveFrameAttributes(baby, number, {}, 0, "", [yaw, 0, 0])["data-hit-balls"]);
    order = picture.depthOrder;
  }
  assert.notEqual(elements["sit-0"].attributes["data-hit-balls"], liveFrameAttributes(baby, 10)["data-hit-balls"]);
  // A look at the player turns the head against the baby's turn. The baby's new turn moves the origin as it does with
  // the head the frame before was shown with, and a new turn of the head alone moves nothing.
  look({kind: "user", turn: 16});
  assert.deepEqual(show("sit-0", 16).shift, turnShift(baby, 10, 0, 16, 10, "", [18, 0, 0]));
  for (let update = 0; update < 20; update++) assert.deepEqual(show("sit-1", 16).shift, [0, 0]);
  assert.deepEqual(show("sit-1", 16).head, [-16, 0, 0]);
});

test("the torso turns after the head and carries the arm and eye axes but leaves the foot planted", () => {
  const frame = Array.from({length: 93}, () => [10, 0, 0, 0, 0, 0]);
  frame[4] = [10, 0, 5, 0, 0, 0]; // Belly
  frame[81] = [10, -20, 5, 0, 0, 0]; // Neck
  frame[63] = [10, -20, -5, 0, 0, 0];
  frame[91] = [10, -4, -15, 0, 0, 0];
  frame[92] = [10, -4, 25, 0, 0, 0];
  frame[5] = [10, 18, -15, 0, 0, 0];
  const model = form({frame, baseBallCount: frame.length, balls: frame.map(() => ball()),
    head: {neck: 81, balls: [63]}, eyes: [{eye: 63}, {eye: 63}], headTurn: [0, 64, 0], torsoTurn: [64, 0, 0]});
  const {actor, points} = projectBallModel(model);
  // A nod first puts the head at the neck's depth. The following turn keeps it there.
  assert.deepEqual(points[63], [10, -30, 5]);
  assert.deepEqual(points[91], [-10, -4, 5]);
  assert.deepEqual(points[92], [30, -4, 5]);
  assert.deepEqual(points[4], [10, 0, 5]);
  assert.deepEqual(points[5], [10, 18, -15]);
  assert.deepEqual(eyeBasis(model, actor), [[-256, 0, 0], [0, 0, -256]]);
});

test("the reach arm turns about the right shoulder before the torso and carries both grips", () => {
  const frame = Array.from({length: 122}, () => [10, 0, -25, 0, 0, 0]);
  frame[4][2] = 5;
  frame[95][2] = -5;
  const model = form({frame, baseBallCount: 120, balls: frame.map(() => ball()),
    armTurn: [64, 0, 0], torsoTurn: [64, 0, 0]});
  const {points} = projectBallModel(model);
  for (const index of [48, 91, 119, 120, 121]) assert.deepEqual(points[index], [0, 0, 25]);
  assert.deepEqual(points[95], [0, 0, 5]);
  assert.deepEqual(points[90], [-20, 0, 5]);
});

test("paint and texture on a sleeve follow the reach arm before the torso", () => {
  const frame = Array.from({length: 120}, () => [0, 0, 0, 0, 0, 0]);
  const texture = {width: 16, height: 16, colors: PALETTE.map((_, i) => i),
    pixels: Buffer.from([...PALETTE.keys()]).toString("base64")};
  const mark = {ball: 48, size: 30, direction: [0, 0, -1], project: false, fill: 215, fuzz: 0, texture: -1};
  const balls = frame.map((_, i) => ball({shown: i === 48, diameter: 30}));
  for (const textured of [false, true]) {
    const sleeve = {kind: 6, balls: [[48, 21, -1, 0, -1, 0, textured ? 0 : -1]], paintBalls: textured ? [] : [mark]};
    const model = dressedForm(form({frame, balls, baseBallCount: 120,
      clothing: {worn: ["sleeve"], garments: {sleeve}, textures: [texture]}}));
    // With coincident pivots, pitch then yaw matches a combined turn of the same ball.
    const combined = drawBallModel({...model, armTurn: [0, 10, 0], torsoTurn: [25, 0, 0]}).data;
    assert.deepEqual(combined, drawBallModel({...model, head: {neck: 1, balls: [48]}, headTurn: [25, 10, 0]}).data);
    assert.notDeepEqual(combined, drawBallModel({...model, torsoTurn: [25, 0, 0]}).data);
  }
});

test("paint and texture directions follow a torso turn after a head nod", () => {
  // Coincident pivots isolate the surface. A head nod followed by a torso yaw
  // has the same order as those two angles on a single head turn.
  const frame = Array.from({length: 5}, () => [0, 0, 0, 0, 0, 0]);
  const texture = {width: 16, height: 16, colors: PALETTE.map((_, i) => i),
    pixels: Buffer.from([...PALETTE.keys()]).toString("base64")};
  const mark = {ball: 0, size: 30, direction: [0, 0, -1], project: false, fill: 215, fuzz: 0, texture: null};
  for (const textured of [false, true]) {
    const balls = frame.map((_, i) => ball({shown: i === 0, diameter: 30, texture: textured ? 0 : null}));
    const model = form({frame, balls, head: {neck: 1, balls: [0]}, baseBallCount: 5,
      textures: [texture], paintBalls: textured ? [] : [mark]});
    const picture = (headTurn, torsoTurn) => drawBallModel({...model, headTurn, torsoTurn}).data;
    const combined = picture([0, 10, 0], [25, 0, 0]);
    assert.deepEqual(combined, picture([25, 10, 0]));
    assert.notDeepEqual(combined, picture([0, 10, 0]));
  }
});

test("a repeated suckle frame updates its drawing, mouth and hit areas with the torso alone", () => {
  const frame = [[10, -5, 0], [10, -20, -32], [10, 10, 0], [10, 12, 0], [10, 0, 0]]
    .map(point => [...point, 0, 0, 0]);
  const baby = form({frames: {10: {frame}}, groups: [["sip", 10, {}]], baseBallCount: 5,
    balls: frame.map(() => ball()), ballPoints: {"data-suckle-ball": 1, "data-grab-center": 0},
    head: {neck: 0, balls: [1], yaw: [-35, 35], pitch: [-20, 25]}});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  place.attributes.href = "#sip";
  const show = torsoTarget => listeners["babyz-baby-frame"]({detail: {place, torsoTarget}});
  show();
  const group = elements.sip, straight = group.innerHTML;
  assert.equal(group.dataset.suckleBall, "10,-20");
  // Belly at (110, 200). At yaw 2 and 6 the mouth moves left by 2 and 5 pixels.
  for (const x of [8, 5]) {
    show([30, 200]);
    assert.equal(group.dataset.suckleBall, x + ",-20");
    assert.deepEqual(JSON.parse(group.dataset.hitBalls).find(([ball]) => ball === 1), [1, x, -20, 5]);
    assert.notEqual(group.innerHTML, straight);
  }
  for (let i = 0; i < 12; i++) show();
  assert.equal(group.dataset.suckleBall, "10,-20");
  assert.equal(group.innerHTML, straight);
});

test("a repeated reach arm pose moves the hit area and both the displayed and read-ahead grips", () => {
  const frame = Array.from({length: 120}, () => [0, 0, 0, 0, 0, 0]);
  frame[91][2] = frame[119][2] = -64;
  const baby = form({frames: {10: {frame}}, groups: [["reach", 10, {}], ["grab", 10, {}]], baseBallCount: 120,
    balls: Array.from({length: 122}, (_, i) => ball({shown: i === 91})), addedGroups: [0, 0],
    attached: {120: [119, 0, 0, -10], 121: [119, 0, 0, 0]},
    ballPoints: {"data-hand-ball": 91, "data-pivots": [119, 120, 121]},
    head: {neck: 81, balls: [63], yaw: [-35, 35], pitch: [-20, 25]}});
  const defs = {append(child) { elements[child.attributes.id] = child; }};
  const elements = {"entry-reference-0": {dataset: {}, innerHTML: "", parentNode: defs},
                    "baby-live": {textContent: JSON.stringify(baby)}};
  const {place, listeners} = shownPlace(elements);
  place.attributes.href = "#reach";
  const show = armTarget => listeners["babyz-baby-frame"]({detail: {place, armTarget}});
  show();
  const group = elements.reach, straight = group.innerHTML;
  assert.equal(group.dataset.rightShoulder, "0,0");
  show({at: [40, 230], yaw: 0, pitch: 0, roll: 0});
  const {handBall, hitBalls, pivots} = group.dataset;
  assert.notEqual(handBall, "0,0");
  assert.notEqual(group.innerHTML, straight);
  assert.deepEqual(JSON.parse(hitBalls), [[91, ...handBall.split(",").map(Number), 5]]);
  assert.equal(pivots.split(" ")[0], handBall);
  assert.equal(pivots.split(" ")[2], handBall);
  listeners["babyz-baby-frame"]({detail: {place, read: "grab"}});
  assert.equal(elements.grab.dataset.pivots, pivots);
  for (let i = 0; i < 10; i++) show({roll: 0});
  assert.equal(group.dataset.handBall, "0,0");
  assert.equal(group.innerHTML, straight);
});

test("a high chair frame keeps both foreground groups as the hand passes the tray", () => {
  const chair = {dataset: {liveFrame: "10", trayBall: "1"}, innerHTML: "", setAttribute() {}};
  const {place, listeners} = shownPlace({"entry-reference-0": {dataset: {}}, "chair-449-0": chair,
                                         "baby-live": {textContent: JSON.stringify(form())}});
  const order = [];
  place.dispatchEvent = event => {
    assert.equal(event.type, "babyz-tray-order");
    order.push(event.detail.toyFirst);
  };
  const show = turn => {
    Object.assign(place.attributes, {href: "#chair-449-0", "data-turn": String(turn)});
    listeners["babyz-baby-frame"]({detail: {place, shift: [0, 0]}});
    return chair.innerHTML;
  };
  const tray = '<g id="chair-449-0-over-tray">', toy = '<g id="chair-449-0-over-toy">';
  assert.ok(show(0).includes(tray));
  place.attributes["data-held-ball"] = "0";
  // Ball 1 lies behind ball 0 in frame 10. The tray comes first. The quarter turn reverses them.
  assert.match(show(0), /over-tray"><path fill="#282828" d="[^"]+"\/><g id="chair-449-0-over-toy"><\/g><\/g>$/);
  assert.match(show(64), /over-toy">.+<g id="chair-449-0-over-tray"><\/g><\/g>$/);
  assert.deepEqual(order, [false, true]);
  delete place.attributes["data-held-ball"];
  assert.ok(!show(64).includes(toy));
  assert.ok(chair.innerHTML.includes(tray));
});

test("live drawing only uses local frame names and numeric held and tray ball references", () => {
  const frame = {dataset: {liveFrame: "10"}, innerHTML: "", setAttribute() {}};
  const other = {...frame};
  const invalid = 'pose" title="extra';
  const {place, listeners} = shownPlace({"entry-reference-0": {dataset: {}}, pose: frame, [invalid]: other,
                                         "baby-live": {textContent: JSON.stringify(form())}});
  function show(id, held) {
    Object.assign(place.attributes, {href: "#" + id, "data-held-ball": held});
    listeners["babyz-baby-frame"]({detail: {place, shift: [0, 0]}});
  }
  show(invalid, "0");
  assert.equal(other.innerHTML, "");
  show("pose", "0.0");
  assert.doesNotMatch(frame.innerHTML, /over-toy|id="undefined"/);
  show("pose", "0");
  assert.match(frame.innerHTML, /id="pose-over-toy"/);
  frame.dataset.trayBall = "1";
  show("pose", "0");
  assert.match(frame.innerHTML, /id="pose-over-tray"/);
  frame.dataset.trayBall = "1.0";
  show("pose", "0");
  assert.doesNotMatch(frame.innerHTML, /over-tray|id="undefined"/);
  assert.match(frame.innerHTML, /id="pose-over-toy"/);
});

test("a high chair frame's drawing ends with what it draws after the tray's ball, in a group named after the frame", () => {
  // Frame 10 draws ball 1 and then ball 0 over it. The pose view names the ball the chair's tray follows on a chair
  // frame's group (data-tray-ball, babyz/kitchen.md#the-prepared-kitchen): ball 1 here.
  const baby = form({origin: [3, -2]});
  const group = dataset => ({dataset, innerHTML: "", setAttribute() {}});
  const elements = {"entry-reference-0": group({}), "chair-sit-0": group({liveFrame: "10", trayBall: "1"}),
                    "planner-0": group({liveFrame: "10"}), "baby-live": {textContent: JSON.stringify(baby)}};
  const place = {attributes: {href: "#entry-reference-0"}, getAttribute(name) { return this.attributes[name] ?? null; }};
  const listeners = {};
  const doc = {getElementById: id => elements[id] ?? null, querySelectorAll: () => [place],
               addEventListener(type, listener) { listeners[type] = listener; }};
  globalThis.MutationObserver = class { observe() {} };
  try {
    bindLiveModels(doc);
  } finally {
    delete globalThis.MutationObserver;
  }
  const show = (href, turn = 0) => {
    Object.assign(place.attributes, {href, "data-turn": String(turn)});
    listeners["babyz-baby-frame"]({detail: {place, shift: [0, 0]}});
    return elements[href.slice(1)].innerHTML;
  };
  const markup = (id, picture) => pictureMarkup(picture, {dx: -3, dy: 2, clipId: `live-eye-${id}`,
                                                          overId: `${id}-over-tray`});
  const seated = drawBabyFrame(baby, 10, null, 0, 1);
  assert.equal(show("#chair-sit-0"), markup("chair-sit-0", seated));
  // The pixels of ball 1 that ball 0 leaves, then the group with ball 0.
  assert.match(elements["chair-sit-0"].innerHTML,
               /^<path fill="#5a5a5a" d="[^"]+"\/><g id="chair-sit-0-over-tray"><path fill="#282828" d="[^"]+"\/><\/g>$/);
  // The same frame in a group that names no ball is the whole picture, without a group.
  const planner = drawBabyFrame(baby, 10, seated.depthOrder);
  assert.equal(show("#planner-0"), pictureMarkup(planner, {dx: -3, dy: 2, clipId: "live-eye-planner-0"}));
  assert.ok(!elements["planner-0"].innerHTML.includes("<g"));
  // At a quarter turn ball 1 comes in front of ball 0 and is drawn last, so nothing follows it.
  assert.equal(show("#chair-sit-0", 64), markup("chair-sit-0", drawBabyFrame(baby, 10, planner.depthOrder, 64, 1)));
  assert.match(elements["chair-sit-0"].innerHTML, /^(<path fill="#\w+" d="[^"]+"\/>)+<g id="chair-sit-0-over-tray"><\/g>$/);
  // A baby that holds a toy names the ball that holds it in place of the tray's, and the group follows the toy.
  place.attributes["data-held-ball"] = "0";
  const order = drawBabyFrame(baby, 10, planner.depthOrder, 64, 1).depthOrder;
  const holding = drawBabyFrame(baby, 10, order, 0, 0, "", null, true);
  assert.equal(show("#planner-0"), pictureMarkup(holding, {dx: -3, dy: 2, clipId: "live-eye-planner-0",
                                                           overId: "planner-0-over-toy"}));
  assert.match(elements["planner-0"].innerHTML, /<g id="planner-0-over-toy">/);
  // Without the toy the same frame is drawn whole again.
  delete place.attributes["data-held-ball"];
  assert.ok(!show("#planner-0").includes("<g"));
});

// A page that draws the baby's eyelids: an entry frame and a frame the hand holds, both prepared, each with the groups
// of its two eyes and their clip paths as the pose view writes them (tools/babyz/pose_lines.py room_primitives), and
// #baby-eyes with the lids' colors. Each attribute and each drawing written to an eye is counted.
function eyedPage(elements, href) {
  const counts = {writes: 0};
  const node = (tag, dataset, attributes) => ({
    tag, dataset, attributes: {...attributes}, children: [],
    get firstElementChild() { return this.children[0]; },
    getAttribute(name) { return this.attributes[name] ?? null; },
    setAttribute(name, value) {
      this.attributes[name] = value;
      counts.writes++;
    },
    removeAttribute(name) { delete this.attributes[name]; },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    set innerHTML(markup) {
      this.markup = markup;
      counts.writes++;
    },
  });
  const frame = (basis, eyes) => {
    const groups = eyes.map(([ball, half, center, cx, cy, clip]) => {
      const eye = node("g", {eye: `${ball} ${half}`}, {"clip-path": `url(#${ball})`});
      const [x, y] = center.split(",").map(Number);
      eye.children.push(node("circle", {iris: String(ball + 1), eyeCenter: center, irisFrom: `${cx - x},${cy - y}`},
                             {cx, cy, r: 2.5, fill: "#000000", stroke: "#206080", "stroke-width": 1}));
      eye.previousElementSibling = node("clipPath", {}, {});
      eye.previousElementSibling.children.push(node("path", {}, {d: clip}));
      return eye;
    });
    return {dataset: {eyeBasis: basis}, eyes: groups,
            querySelectorAll: selector => selector === "[data-eye]" ? groups : []};
  };
  const place = {attributes: {href, transform: "translate(100 200)"},
                 getAttribute(name) { return this.attributes[name] ?? null; }};
  const listeners = {}, observers = [], timers = [];
  Object.assign(elements, {"room-entry-pose": place});
  const doc = {getElementById: id => elements[id] ?? null,
               querySelectorAll: selector => selector.includes("#room-entry-pose") ? [place] : [],
               createElementNS: (_, tag) => node(tag, {}, {}),
               addEventListener(type, listener) { listeners[type] = listener; }};
  const clock = {Math: {random: () => 0.5}, setTimeout(callback, delay) {
    assert.equal(delay, 30);
    timers.push(callback);
  }};
  return {
    doc, clock, counts, frame, place, timers,
    bind() {
      globalThis.MutationObserver = class {
        constructor(callback) { observers.push(callback); }
        observe() {}
      };
      try {
        bindLiveModels(doc, clock);
      } finally {
        delete globalThis.MutationObserver;
      }
    },
    show(id) {
      place.attributes.href = "#" + id;
      observers[0]([{target: place}]);
    },
    ask(detail) { listeners["babyz-baby-eyes"]({detail}); },
    returnToBaby() { listeners["babyz-baby-return"]({detail: {baby: place}}); },
    look(kind, detail = {}) { listeners["babyz-baby-look"]({detail: {place, kind, turn: 0, ...detail}}); },
    // One update of the playback, which shows a frame each time.
    play(id) {
      place.attributes.href = "#" + id;
      const detail = {place, shift: [0, 0]};
      listeners["babyz-baby-frame"]({detail});
      return detail;
    },
    update() {
      assert.equal(timers.length, 1);
      timers.shift()();
    },
  };
}

test("the irises and the lids of the frame shown are drawn on the eyes' pixels, and step with every update", () => {
  const elements = {"baby-eyes": {dataset: {upper: "#d0a080", skin: "#f0c0a0", left: "7"}}};
  const page = eyedPage(elements, "#entry-reference-0");
  // Eye 4 lies at (10, 20) and eye 7, the second of [Eyes], at (40, 22), both 6 pixels wide to a side. The basis is
  // that of a head that faces the player.
  const basis = "0,-255,0 -255,0,0", rows = basis.split(" ").map(row => row.split(",").map(Number));
  // The whole square of eye 4 shows, and of eye 7 what a hand over its right half leaves.
  const eyes = [[4, 6, "10,20", 11, 22, "M4 14h12v12h-12z"], [7, 6, "40,22", 39, 21, "M34 16h6v12h-6z"]];
  Object.assign(elements, {"entry-reference-0": page.frame(basis, eyes), "held-still-0": page.frame(basis, eyes),
                           "landing-0": {dataset: {}, querySelectorAll: () => assert.fail("a frame without eyes")}});
  page.bind();
  // The module's own eyes, stepped with the page's: the clock's draws are 16384 of 32768.
  const own = createEyes(() => 16384);
  const check = (id, lids) => elements[id].eyes.forEach((eye, index) => {
    const [ball, half, center, cx, cy, clip] = eyes[index], [x, y] = center.split(",").map(Number);
    const {iris, lids: runs} = drawnEyes({half, left: ball === 7, up: rows[0], across: rows[1], turn: 0,
                                          iris: [cx - x, cy - y]}, lids);
    // The lower lid and the lid at the side take the head's color, the upper lid, between them, its own.
    const {data} = drawEye(half, {x: iris[0], y: iris[1], radius: 3, color: "#000000", ring: 1, ringColor: "#206080"},
      [["#f0c0a0", runs.lower], ["#d0a080", runs.upper], ["#f0c0a0", runs.side]]);
    const [circle, drawing] = eye.children, shows = pathCovers(clip);
    const paths = [...drawing.markup.matchAll(/<path fill="(#\w+)" d="([^"]+)"\/>/g)]
      .map(([, fill, d]) => [fill, pathCovers(d)]);
    // The page takes the prepared circle and its clip path away and draws the same eye on the pixels of the clip.
    assert.equal(circle.attributes.display, "none");
    assert.equal(eye.attributes["clip-path"], undefined);
    for (let at = 0; at < data.length; at += 4) {
      const column = x - half + at / 4 % 12, row = y - half + Math.trunc(at / 48);
      const color = data[at + 3] && shows(column, row)
        ? "#" + [...data.slice(at, at + 3)].map(part => part.toString(16).padStart(2, "0")).join("") : null;
      assert.deepEqual(paths.filter(([, covers]) => covers(column, row)).map(([fill]) => fill), color ? [color] : []);
    }
  });
  // The frame the place starts with has the lids of a new baby before the first update.
  check("entry-reference-0", own.lids);
  assert.deepEqual(elements["held-still-0"].eyes.map(eye => eye.children.length), [1, 1]);
  for (let update = 0; update < 8; update++) {
    page.update();
    own.step();
    check("entry-reference-0", own.lids);
  }
  assert.equal(elements["baby-eyes"].bothShut(), false);
  // The expressions and the aims the playback asks for reach the eyes.
  page.ask({expression: "closed", tired: 20, now: false});
  own.ask("closed", 20);
  for (let update = 0; update < 8; update++) {
    page.update();
    own.step();
  }
  assert.deepEqual([own.lids.leftClosure, own.lids.rightClosure], [100, 100]);
  check("entry-reference-0", own.lids);
  // Another frame takes the lids as they are when it is shown, and the frame before keeps the ones it had.
  page.show("held-still-0");
  check("held-still-0", own.lids);
  assert.equal(elements["baby-eyes"].bothShut(), true);
  page.ask({fudger: 16, target: 40});
  own.aim(16, 40);
  assert.equal(elements["baby-eyes"].bothShut(), true);
  page.update();
  assert.equal(elements["baby-eyes"].bothShut(), false);
  own.step();
  check("held-still-0", own.lids);
  assert.throws(() => check("entry-reference-0", own.lids));
  // Put there at once, the lids rest, and an update that moves none of them writes nothing.
  page.ask({expression: "closed", tired: 0, now: true});
  own.ask("closed", 0, true);
  page.update();
  own.step();
  check("held-still-0", own.lids);
  const {writes} = page.counts;
  page.update();
  assert.equal(page.counts.writes, writes);
  // A frame that names no basis of its eyes is left alone.
  page.show("landing-0");
  page.update();
});

test("the irises follow the look of the baby on prepared frames too, as far as their eyes keep them", () => {
  const elements = {"baby-eyes": {dataset: {upper: "#d0a080", skin: "#f0c0a0", left: "7"}}};
  const page = eyedPage(elements, "#entry-reference-0");
  const eyes = [[4, 12, "10,20", 11, 22, "M-2 8h24v24h-24z"]];
  // The neck of the frame lies at (5, 40) in it and at (105, 240) in the scene.
  for (const id of ["entry-reference-0", "held-still-0"]) elements[id] = page.frame("0,-255,0 -255,0,0", eyes);
  elements["held-still-0"].dataset.grabCenter = "5,40";
  elements["entry-reference-0"].dataset.grabCenter = "5,40";
  page.bind();
  // After the first blink, wide open eyes leave the iris where the look puts it.
  for (let update = 0; update < 6; update++) page.update();
  page.ask({expression: "reset", now: true});
  const iris = () => {
    page.update();
    const [, drawing] = elements["held-still-0"].eyes[0].children;
    const covers = [...drawing.markup.matchAll(/<path fill="#000000" d="([^"]+)"\/>/g)].map(([, d]) => pathCovers(d));
    const shown = [];
    for (let y = 8; y < 32; y++) {
      for (let x = -2; x < 22; x++) if (covers.some(cover => cover(x, y))) shown.push([x, y]);
    }
    return [0, 1].map(axis => Math.round(shown.reduce((sum, at) => sum + at[axis], 0) / shown.length + 0.5));
  };
  page.play("held-still-0");
  assert.deepEqual(iris(), [11, 22]);
  // A look 30 pixels to the right and as far up moves the iris by three pixels either way.
  page.look("point", {at: [135, 210]});
  assert.equal(page.play("held-still-0").head, undefined);
  assert.deepEqual(iris(), [14, 19]);
  // Far to the left the iris stays half the eye's radius from its center, six pixels cut to five.
  page.look("point", {at: [-900, 240]});
  for (let update = 0; update < 12; update++) page.play("held-still-0");
  assert.deepEqual(iris(), [5, 20]);
  page.look("user");
  page.play("held-still-0");
  assert.deepEqual(iris(), [10, 20]);
});

test("an eyes-only look moves both irises on the same pose before the next blink tick", () => {
  const elements = {"baby-eyes": {dataset: {upper: "#d0a080", skin: "#f0c0a0", left: "7"}}};
  const id = "entry-reference-0", page = eyedPage(elements, "#" + id);
  const frame = elements[id] = page.frame("0,-255,0 -255,0,0", [
    [4, 12, "10,20", 10, 20, "M-2 8h24v24h-24z"], [7, 12, "40,20", 40, 20, "M28 8h24v24h-24z"],
  ]);
  frame.dataset.grabCenter = "5,40";
  page.bind();
  for (let step = 0; step < 6; step++) page.update();
  page.ask({expression: "reset", now: true});
  page.update();
  function check(aside) {
    for (const eye of frame.eyes) {
      const [circle, drawing] = eye.children;
      const [x, y] = circle.dataset.eyeCenter.split(",").map(Number);
      const paths = [...drawing.markup.matchAll(/<path fill="#000000" d="([^"]+)"\/>/g)].map(([, d]) => pathCovers(d));
      assert.equal(paths.some(covers => covers(x, y)), !aside);
      assert.equal(paths.some(covers => covers(x + 3, y - 3)), aside);
    }
  }
  check(false);
  // The neck is at (105, 240). The script looks 30 pixels right and up without turning the head.
  page.look("scriptEyes", {at: [135, 210]});
  page.play(id);
  check(true);
  const {writes} = page.counts;
  page.play(id);
  assert.equal(page.counts.writes, writes);
  page.look("scriptUser");
  page.play(id);
  check(false);
});

test("each blink goes to the playback as babyz-baby-blink, which may put off the blink's next step", () => {
  const page = eyedPage({"baby-eyes": {dataset: {upper: "#d0a080", skin: "#f0c0a0", left: "7"}}}, "#entry-reference-0");
  const heard = [];
  page.doc.dispatchEvent = ({type, detail}) => {
    assert.equal(type, "babyz-baby-blink");
    heard.push({...detail});
    if (detail.blink === "closed") detail.countdown = 20;
  };
  page.bind();
  // The clock's draws are 16384 of 32768: the blink counts 2 updates, which the playback makes 20, and then 126.
  for (let update = 0; update < 21; update++) page.update();
  assert.deepEqual(heard, [{blink: "closed", countdown: 2}]);
  page.update();
  assert.deepEqual(heard, [{blink: "closed", countdown: 2}, {blink: "opened", countdown: 126}]);
});

test("leaving a baby in the crib pauses the blink countdown and its voice cues until the player returns", () => {
  const elements = {"baby-eyes": {dataset: {upper: "#d0a080", skin: "#f0c0a0", left: "7"}}};
  const page = eyedPage(elements, "#entry-reference-0"), heard = [];
  page.doc.dispatchEvent = ({detail}) => heard.push(detail.blink);
  page.bind();
  page.update();
  assert.deepEqual(heard, ["closed"]);
  elements["room-entry-pose"] = {dataset: {babyAbsent: "true"}};
  page.update();
  assert.deepEqual(page.timers, []);
  elements["room-entry-pose"] = page.place;
  page.returnToBaby();
  // The two updates drawn at the blink are both still to come.
  page.update();
  page.update();
  assert.deepEqual(heard, ["closed"]);
  page.update();
  assert.deepEqual(heard, ["closed", "opened"]);
});

test("a page without the eyelids' colors keeps no clock and draws no lids", () => {
  const page = eyedPage({}, "#entry-reference-0");
  page.bind();
  assert.deepEqual(page.timers, []);
  assert.equal(page.counts.writes, 0);
});
