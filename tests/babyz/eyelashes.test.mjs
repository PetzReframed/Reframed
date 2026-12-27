// The lashes of an appearance with [Eyelash Info] (babyz/live-drawing.md#the-lashes): the lines that
// XBallz::DrawEyelashes draws on an eye (web/babyz/ball-model-drawing.mjs eyelashLines), where drawBallModel draws them
// in the frame, and the page that draws a live frame again when the lids move (web/babyz/live-models.mjs), on authored
// forms of the kind tools/babyz/baby_model.py prepares. The expected lines were worked out by hand from the routine's
// steps, and the expected pixels by hand from those lines.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel, eyelashLines} from "../../web/babyz/ball-model-drawing.mjs";
import {createEyes} from "../../web/babyz/eyes.mjs";
import {adoptionPortrait, bindLiveModels, drawBabyFrame, pictureMarkup, turnShift} from "../../web/babyz/live-models.mjs";

// A gray palette: index i is #iiiiii, so a pixel's red value is its palette index.
const PALETTE = Array.from({length: 256}, (_, index) => `#${index.toString(16).padStart(2, "0").repeat(3)}`);
const LASH = 230;
// Both lids 25 percent closed and level. With both scales at 256 and nothing turned, an eye of half-width 10 then has
// its upper lid at angle 0 and 5 pixels high (web/babyz/eyes.mjs upperLid).
const LIDS = {leftClosure: 25, rightClosure: 25, leftSlant: 0, rightSlant: 0};

function ball(fields = {}) {
  return {diameter: 20, shown: true, fill: 40, outline: -1, outlineColor: -1, fuzz: 0, texture: null, ...fields};
}

const at = (x, y, z) => [x, y, z, 0, 0, 0];

function line(start, end, fill, mode) {
  return {start, end, fill, left: -1, right: -1, startWidth: 100, endWidth: 100, outline: -1, fuzz: 0, mode};
}

// A model with two eyes, ball 0 with its iris 1 the first of [Eyes] and ball 2 with its iris 3 the second, both of
// half-width 10. With both scales at 256 a point keeps its coordinates and a ball's half-width is half its diameter.
function lashed(fields) {
  return {palette: PALETTE, roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false,
          drawLinesBeforeBalls: false, lines: [], paintBalls: [], textures: [], polygons: [],
          eyes: [{eye: 0, iris: 1}, {eye: 2, iris: 3}], ...fields};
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

test("an eye's lashes spread from a line across it, the second eye's lengths taken from the last", () => {
  // Three lashes 4, 6 and 5 pixels long, spread 16 either way over half the eye's width, on an eye of half-width 8 at
  // (20, 30) whose upper lid lies at angle 0 and is 4 pixels high, on a baby that faces the player. They start on a
  // row 8 - 4 + 3 = 7 pixels above the eye's middle, a pixel to its left, at 4 pixels apart, point up and are drawn at
  // 100 - (trunc(4 * 200 / 16) - 28) = 78 percent of their length about a point beside their start.
  const lashes = {lengths: [4, 6, 5], angle: 16, spacing: 50};
  assert.deepEqual(eyelashLines(lashes, false, [20, 30], 8, {edge: 0, height: 4}, 0),
                   [[[15, 23], [14, 21]], [[19, 23], [19, 18]], [[23, 23], [24, 20]]]);
  assert.deepEqual(eyelashLines(lashes, true, [20, 30], 8, {edge: 0, height: 4}, 0),
                   [[[15, 23], [14, 20]], [[19, 23], [19, 18]], [[23, 23], [24, 21]]]);
});

test("a lid at an angle turns the lashes' line and their direction with it", () => {
  // Four lashes on an eye of half-width 9 at (40, 50) whose upper lid lies at angle 20 and is 5 pixels high, at a turn
  // of 10: they start up to 5 pixels either way of (42, 44) along the line across, at 73 percent of their length.
  const lashes = {lengths: [5, 7, 6, 4], angle: 12, spacing: 60}, lid = {edge: 20, height: 5};
  assert.deepEqual(eyelashLines(lashes, true, [40, 50], 9, lid, 10),
                   [[[38, 42], [38, 40]], [[41, 43], [42, 39]], [[43, 45], [45, 41]], [[46, 46], [49, 44]]]);
  assert.deepEqual(eyelashLines(lashes, false, [40, 50], 9, lid, 10),
                   [[[38, 42], [38, 39]], [[41, 43], [42, 39]], [[43, 45], [45, 42]], [[46, 46], [48, 45]]]);
});

test("a lash's end is rounded to the nearer pixel with a half toward zero", () => {
  // A lid 13 pixels high on an eye of half-width 11 leaves 10 percent of each lash. The middle one, 5 pixels long and
  // straight, ends at (-21, -41.5), which comes to -41 where a half away from zero would give -42.
  assert.deepEqual(eyelashLines({lengths: [3, 5, 3], angle: 10, spacing: 0}, false, [-20, -40], 11,
                                {edge: 0, height: 13}, 0),
                   [[[-21, -41], [-22, -41]], [[-21, -41], [-21, -41]], [[-21, -41], [-20, -41]]]);
});

test("a turned baby shows the lashes of an eye only while the eye turns no further than its side allows", () => {
  const lashes = {lengths: [4, 6, 5], angle: 16, spacing: 50}, lid = {edge: 0, height: 4};
  const shown = (left, facing) => eyelashLines(lashes, left, [20, 30], 8, lid, facing).length > 0;
  // The second eye of [Eyes] shows them from -45 through 60, the first from -60 through 45.
  assert.deepEqual([-46, -45, 60, 61].map(facing => shown(true, facing)), [false, true, true, false]);
  assert.deepEqual([-61, -60, 45, 46].map(facing => shown(false, facing)), [false, true, true, false]);
  // The turn is brought within half a turn once either way.
  assert.deepEqual([316, -316].map(facing => [shown(true, facing), shown(false, facing)]),
                   [[true, false], [false, true]]);
});

// Ball 4, a brow of the second eye, lies above that eye and a line of mode 1 joins them. Ball 6, the brow of the
// first eye, is hidden. Ball 7 comes after it and ball 5 last, each under an end of a lash. Deepest first the balls
// come 0, 1, 2, 3, 4, 6, 7, 5.
function browed(brows) {
  return lashed({
    frame: [at(-14, 0, 12), at(-14, 0, 11), at(14, 0, 10), at(14, 0, 9), at(13, -40, 5), at(13, -13, 0), at(0, 20, 3),
            at(-15, -13, 2)],
    balls: [ball(), ball({diameter: 4, fill: 200}), ball(), ball({diameter: 4, fill: 200}), ball({fill: 60}),
            ball({diameter: 6, fill: 70}), ball({diameter: 4, fill: 80, shown: false}), ball({diameter: 6, fill: 90})],
    lines: [line(2, 4, 150, 1)], lids: LIDS,
    eyelashes: {lengths: [4, 6, 5], angle: 16, spacing: 50, color: LASH, brows}});
}

test("a model draws lashes only when it carries both the lashes and the lids", () => {
  const {eyelashes, lids, ...plain} = browed([[4], [6]]);
  const before = drawBallModel(plain);
  assert.deepEqual(drawBallModel({...plain, eyelashes}), before);
  assert.deepEqual(drawBallModel({...plain, lids}), before);
  assert.notDeepEqual(drawBallModel({...plain, eyelashes, lids}).data, before.data);
});

test("the lashes come after the ball that completes their brows, and the balls after it cover them", () => {
  // Each eye's lashes start 10 - 5 + 3 = 8 pixels above its middle. The second eye's, at (14, 0), take the lengths
  // 5, 6 and 4 and run (8, -8)-(7, -11), (13, -8)-(13, -13) and (18, -8)-(19, -10); the first eye's, at (-14, 0), run
  // (-20, -8)-(-21, -10), (-15, -8)-(-15, -13) and (-10, -8)-(-9, -11).
  const picture = drawBallModel(browed([[4], [6]])), drawn = pixels(picture);
  // The second eye's come after ball 4 and the line drawn after it, which lies under them, and before ball 5.
  for (const point of ["8,-8", "8,-9", "7,-10", "7,-11", "13,-8", "13,-9", "18,-8", "19,-9", "19,-10"]) {
    assert.equal(drawn.get(point), LASH, point);
  }
  assert.equal(drawn.get("16,-20"), 150);
  assert.equal(drawn.get("13,-13"), 70);
  // The hidden ball 6 counts as it is passed, so the first eye's come after ball 7, the next ball drawn, over it.
  for (const point of ["-20,-8", "-21,-9", "-21,-10", "-15,-8", "-15,-13", "-10,-8", "-10,-9", "-9,-10", "-9,-11"]) {
    assert.equal(drawn.get(point), LASH, point);
  }
  assert.equal(drawn.get("-14,-13"), 90);
  // No iris shows on a lash: the first eye's iris keeps the pixels of its eye that no lash covers.
  const iris = picture.irises.find(({eye}) => eye === 0);
  const clip = ([x, y]) => iris.clip[(y - picture.bounds[1]) * picture.width + x - picture.bounds[0]];
  assert.deepEqual([[-15, -8], [-15, -9], [-12, -8], [-14, 0]].map(clip), [0, 0, 1, 1]);
  const bare = drawBallModel({...browed([[4], [6]]), eyelashes: undefined});
  assert.equal(bare.irises.find(({eye}) => eye === 0).clip[(-8 - bare.bounds[1]) * bare.width - 15 - bare.bounds[0]],
               1);
});

test("lashes whose brows the order never completes come after the last ball, and a hidden eye has none", () => {
  // The second eye's brow is no ball of the model, so its lashes come last, over ball 5.
  const late = pixels(drawBallModel(browed([[99], [6]])));
  assert.equal(late.get("13,-13"), LASH);
  assert.equal(late.get("14,-13"), 70);
  // Without the second eye its lashes are not drawn, and the first eye's are.
  const model = browed([[4], [6]]);
  model.balls[2] = {...model.balls[2], shown: false};
  const drawn = pixels(drawBallModel(model));
  assert.ok(![...drawn].some(([point, value]) => value === LASH && Number(point.split(",")[0]) > 0));
  assert.equal(drawn.get("-15,-8"), LASH);
});

test("a lash with an end outside the sprite's port is left out whole, and the frame shows the rest", () => {
  // Two lashes 30 pixels long spread a quarter turn either way, from one point 8 pixels above each eye's middle: the
  // first eye's run (-15, -8)-(-45, -8) and (-15, -8)-(15, -8), the second eye's (13, -8)-(-17, -8) and
  // (13, -8)-(43, -8). Their brow, ball 4, is drawn last. The frame spans x from -29 to 28. The port begins at its
  // left edge, so the lash that ends at -45 is not drawn at all, and the one that ends at 43, inside the port's 300
  // pixels, shows up to the frame's edge.
  const model = lashed({
    frame: [at(-14, 0, 12), at(-14, 0, 11), at(14, 0, 10), at(14, 0, 9), at(0, -20, 5)],
    balls: [ball(), ball({diameter: 4, fill: 200}), ball(), ball({diameter: 4, fill: 200}),
            ball({diameter: 4, fill: 60})],
    lids: LIDS, eyelashes: {lengths: [30, 30], angle: 64, spacing: 0, color: LASH, brows: [[4], [4]]}});
  const picture = drawBallModel(model), drawn = pixels(picture);
  assert.deepEqual([picture.bounds[0], picture.width], [-29, 58]);
  const row = Array.from({length: 58}, (_, column) => drawn.get(`${column - 29},-8`) === LASH);
  assert.deepEqual(row, [...Array(12).fill(false), ...Array(46).fill(true)]);
  // The outline goes round the lashes: between the eyes a lash is one pixel high, and every pixel of it is an edge.
  const outlined = pixels(drawBallModel({...model, outline: true}));
  assert.deepEqual(["0,-9", "0,-8", "0,-7"].map(point => outlined.get(point)), [undefined, 244, undefined]);
  assert.equal(drawn.get("0,-8"), LASH);
});

// A page that shows frame 10 of `form` live at #room-entry-pose and names the lids' colors, bound to the live drawing
// with a clock whose draws are all 16384. `group.writes` holds each markup written to the frame's group.
function lashedPage(form) {
  const group = {dataset: {liveFrame: "10"}, attributes: {}, writes: [], querySelectorAll: () => [],
                 setAttribute(name, value) {
                   this.attributes[name] = value;
                   if (name.startsWith("data-")) {
                     this.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
                   }
                 },
                 get innerHTML() { return this.writes.at(-1); },
                 set innerHTML(markup) { this.writes.push(markup); }};
  const place = {attributes: {href: "#entry-reference-0"},
                 getAttribute(name) { return this.attributes[name] ?? null; }};
  const portraits = [];
  const elements = {"baby-live": {textContent: JSON.stringify(form)}, "entry-reference-0": group,
                    "adoption-portraits": {replaceChildren(...nodes) { portraits.push(...nodes); }},
                    "baby-eyes": {dataset: {upper: "#d0a080", skin: "#f0c0a0", left: "2"}}, "room-entry-pose": place};
  const listeners = {}, timers = [];
  const doc = {getElementById: id => elements[id] ?? null,
               createElementNS: () => ({setAttribute() {}}),
               querySelectorAll: selector => selector.includes("#room-entry-pose") ? [place] : [],
               addEventListener(type, listener) { listeners[type] = listener; }};
  const clock = {Math: {random: () => 0.5}, setTimeout(callback) { timers.push(callback); }};
  globalThis.MutationObserver = class { observe() {} };
  try {
    bindLiveModels(doc, clock);
  } finally {
    delete globalThis.MutationObserver;
  }
  return {group, place, update: () => timers.shift()(),
          certificate(detail) {
            listeners["babyz-adoption-preview"]({detail});
            return portraits.map(node => node.innerHTML);
          },
          play() {
            const detail = {place, shift: [0, 0]};
            listeners["babyz-baby-frame"]({detail});
            return detail;
          }};
}

function lashedForm() {
  return lashed({
    balls: [ball(), ball({diameter: 4, fill: 200}), ball(), ball({diameter: 4, fill: 200})], baseBallCount: 4,
    addedGroups: [], attached: {}, tears: [], origin: [0, 0],
    frames: {10: {frame: [at(-14, 0, 12), at(-14, 0, 11), at(14, 0, 10), at(14, 0, 9)]}},
    eyelashes: {lengths: [4, 6, 5], angle: 16, spacing: 50, color: LASH, brows: [[2], [0]]}});
}

test("a certificate draws centered irises and resting lids under the live model's lashes", () => {
  const form = lashedForm();
  // The sitting pose looks to one side. The certificate looks at the player.
  for (const iris of [1, 3]) form.frames[10].frame[iris][0] += 4;
  const {frames, palette, ...appearance} = form;
  const choice = {form: appearance, lids: {skin: palette[42], upper: palette[41], left: 2}};
  const model = {frames, palette, appearances: {forms: {WGX: choice}, layers: {}, positions: {}}};
  const resting = pixels(drawBabyFrame({...form, lids: createEyes(() => 0).lids}, 10));
  const picture = adoptionPortrait(model, 10, {appearance: "WGX", seed: 20}), drawn = pixels(picture);
  for (const x of [-14, 14]) {
    assert.equal(drawn.get(x + ",-6"), 41);
    assert.equal(drawn.get(x + ",-5"), 40);
    assert.equal(drawn.get(x + ",0"), 200);
    assert.equal(drawn.get(x + ",8"), 42);
  }
  const lashes = image => [...image].filter(([, color]) => color === LASH);
  assert.ok(lashes(resting).length);
  assert.deepEqual(lashes(drawn), lashes(resting));
  assert.deepEqual(picture.irises, []);
});

test("a preview without eyelid colors keeps the original iris overlay", () => {
  const form = {...lashedForm(), lidColors: {}};
  const picture = adoptionPortrait(form, 10, {});
  assert.equal(picture.irises.length, 2);
  assert.match(pictureMarkup(picture, {lookAtUser: true}), /<circle/);
});

test("the twin certificate uses the original and selected lid colors even while the baby in play blinks", () => {
  const {frames, palette, ...appearance} = lashedForm();
  const choice = {form: appearance, lids: {skin: palette[42], upper: palette[41], left: 2}};
  const page = lashedPage({...appearance, frames, palette, groups: [["planner-sit", 10, {}]],
    appearances: {forms: {WGX: choice}, layers: {}, positions: {}}});
  page.update();
  const [stock, selected] = page.certificate([{}, {appearance: "WGX", seed: 20}]);
  assert.match(stock, /fill="#d0a080"/);
  assert.match(selected, /fill="#292929"/);
  for (const markup of [stock, selected]) {
    assert.match(markup, /fill="#c8c8c8"/);
    assert.doesNotMatch(markup, /<circle/);
  }
});

test("a live frame is drawn with its lashes, and drawn again as it was shown whenever the lids move", () => {
  const form = lashedForm();
  const page = lashedPage(form);
  // The page's eyes, stepped with the module's: the clock's draws are 16384 of 32768.
  const own = createEyes(() => 16384);
  const markup = picture => pictureMarkup(picture, {clipId: "live-eye-entry-reference-0"});
  const first = drawBabyFrame({...form, roll: 0, lids: own.lids}, "10");
  assert.deepEqual(page.group.writes, [markup(first)]);
  // The first update blinks, and the frame is drawn again with the lids it leaves, on the order it left.
  page.update();
  own.step();
  const second = drawBabyFrame({...form, roll: 0, lids: own.lids}, "10", first.depthOrder);
  assert.notEqual(markup(second), markup(first));
  assert.equal(page.group.innerHTML, markup(second));
  // A turn that the place takes without a frame of the playback, as when the playback faces the baby forward, waits
  // for the next frame: the update draws the frame at the turn it was shown at, and the frame that follows moves the
  // model origin by the new turn.
  page.place.attributes["data-turn"] = "64";
  page.update();
  own.step();
  const third = drawBabyFrame({...form, roll: 0, lids: own.lids}, "10", second.depthOrder);
  assert.equal(page.group.innerHTML, markup(third));
  const shift = turnShift(form, "10", 0, 64, "10", "", null, 0, 0);
  assert.notDeepEqual(shift, [0, 0]);
  assert.deepEqual(page.play().shift, shift);
  // A form without lashes is drawn once, however the lids move.
  const plain = lashedPage({...form, eyelashes: undefined});
  plain.update();
  plain.update();
  assert.equal(plain.group.writes.length, 1);
});
