// The baby's clothes on the pages (web/babyz/clothing.mjs, babyz/clothing.md#in-the-browser), on authored garments: the
// form of a dressed baby, the balls and lines of a hat, what the baby can wear together, what a take-off brings back,
// a kept state, what the tub takes off and the bubble suit (babyz/clothing.md#the-bath-on-the-pages), the live drawing
// that shows a garment as it goes on and off, and the hat in the hand.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {createWardrobe, dressedForm, garmentModel} from "../../web/babyz/clothing.mjs";
import {hitClothesBall} from "../../web/babyz/entry-playback.mjs";
import {bindLiveModels, drawBabyFrame, liveFrameAttributes, pictureMarkup} from "../../web/babyz/live-models.mjs";

// A garment of `kind` that restyles the balls `balls` in palette color `fill`.
const garment = (kind, balls, fill = 100) => ({kind, balls: balls.map(ball => [ball, fill, 53, 0, -1, 1, -1]),
                                               paintBalls: []});
// A garment of `kind` that brings balls of its own, the first one without a size, from ball 0 of the baby.
const added = (kind, balls = [[0, 0, 0, 0, 100, 53, 0, -1, -1], [10, -5, 3, 8, 100, 53, 0, -1, -1]], more = {}) =>
  ({kind, balls: [], paintBalls: [], parent: 0, head: false, size: 10, scales: [1, 1, 5], lines: [], added: balls,
    ...more});
// One garment of each flat kind, two diapers and two pairs of socks, two hats and glasses. A shirt and pants share no
// ball.
const GARMENTS = {
  "White Diaper": garment(1, [66, 67, 70], 15), "Other Diaper": garment(1, [66, 67, 70]),
  Coveralls: garment(2, [4, 59, 66, 67, 70]), Jumper: garment(3, [4, 59, 60, 66, 67, 70]),
  Onesie: garment(4, [4, 66, 67, 70]), Pants: garment(5, [1, 66, 67, 70]), Shirt: garment(6, [4]),
  Socks: garment(7, [59, 60]), "Other Socks": garment(7, [59, 60]), Hat: added(8), "Other Hat": added(8),
  Glasses: added(12),
};
const wardrobe = (...worn) => createWardrobe({garments: GARMENTS, worn}, 100);

test("a dressed baby's balls take the garments' styles, sizes, textures and paint balls", () => {
  const ball = fields => ({diameter: 10, fill: 40, outlineColor: 244, fuzz: 2, outline: 1, texture: null, ...fields});
  const form = {
    balls: [ball(), ball({fill: 45}), ball({texture: 0})], textures: ["skin"], lines: [], attached: {}, addedGroups: [],
    paintBalls: [{ball: 0, size: 50, texture: 0}, {ball: 2, size: 60, texture: null}],
    clothing: {worn: ["Shirt"], textures: ["plaid"], garments: {
      Shirt: {kind: 6, balls: [[2, 100, 53, 0, -1, 3, 0]], paintBalls: [{ball: 2, size: 70, texture: 0}]},
      Socks: {kind: 7, balls: [[1, 90, 0, 0, 0, -2, -1]], paintBalls: []}}},
  };
  const before = structuredClone(form), dressed = dressedForm(form);
  assert.deepEqual(dressed.balls, [ball(), ball({fill: 45}), {diameter: 13, fill: 100, outlineColor: 53, fuzz: 0,
                                                              outline: -1, texture: 1}]);
  // The garment's paint ball stands in the place of ball 2's own, and a frame that gives sizes of its own adds what
  // each ball gained.
  assert.deepEqual(dressed.paintBalls, [{ball: 0, size: 50, texture: 0}, {ball: 2, size: 70, texture: 1}]);
  assert.deepEqual([dressed.textures, dressed.grown], [["skin", "plaid"], {2: 3}]);
  const both = dressedForm(form, ["Socks", "Shirt"]);
  assert.deepEqual([both.balls[1], both.balls[2]], [{diameter: 8, fill: 90, outlineColor: 0, fuzz: 0, outline: 0,
                                                     texture: null}, dressed.balls[2]]);
  assert.deepEqual(form, before);
  // A form without garments is drawn as it is.
  const {clothing, ...plain} = form;
  assert.equal(dressedForm(plain), plain);
});

test("a baby with nothing over its diaper's balls shows them in the color of ball 8", () => {
  const balls = Array.from({length: 71}, (_, index) => ({diameter: 10, fill: index === 8 ? 45 : 15}));
  const form = {balls, textures: [], paintBalls: [], lines: [], attached: {}, addedGroups: [],
                clothing: {worn: [], textures: [], garments: GARMENTS}};
  const fills = worn => [66, 67, 69, 70].map(ball => dressedForm(form, worn).balls[ball].fill);
  assert.deepEqual(fills([]), [45, 45, 15, 45]);
  assert.deepEqual(fills(["Shirt", "Socks"]), [45, 45, 15, 45]);
  assert.deepEqual(fills(["White Diaper"]), [15, 15, 15, 15]);
  assert.deepEqual(fills(["Pants"]), [100, 100, 15, 100]);
});

test("an added garment brings balls and lines of its own, fitted to the ball it hangs from", () => {
  const ball = {diameter: 10, shown: true, fill: 40, outline: -1, outlineColor: 244, fuzz: 0, texture: null};
  const line = {start: 0, end: 1, fill: -1, left: 244, right: 244, startWidth: 100, endWidth: 100, outline: 0, fuzz: 0,
                mode: 0};
  const hat = added(8, [[0, -10, 0, 0, 58, 53, 0, -1, -1], [5, -7, 3, 12, 83, 54, 2, 1, 0]],
                    {parent: 1, head: true, size: 40, scales: [.5, .8, 10],
                     lines: [[0, 1, -1, 244, 244, 100, 100, 0, 0, 0]]});
  const tail = added(17, [[0, 0, 8, 4, 60, 53, 0, -1, -1]], {size: 10, scales: [1, 1, 5]});
  const form = {
    balls: [ball, {...ball, diameter: 40}, ball], lines: [{...line, end: 2}], textures: ["skin"], paintBalls: [],
    attached: {2: [0, 1, 2, 3]}, addedGroups: [0], head: {neck: 0, balls: [1, 2], yaw: [-40, 40]},
    clothing: {worn: [], textures: ["felt"], garments: {Hat: hat, Tail: tail, Shirt: garment(6, [1])}},
  };
  const before = structuredClone(form), dressed = dressedForm(form, ["Hat"]);
  // Half of ball 1, 20, stands for the base ball size 10 in the ball scale 0.8: 2.5 times the garment's sizes in that
  // scale, and 1.25 times its offsets in the point scale 0.5. A half goes away from zero (VA 0x4c063b, 0x492cb0).
  assert.deepEqual(dressed.balls.slice(3), [{...ball, diameter: 0, fill: 58, outlineColor: 53},
                                            {diameter: 24, shown: true, fill: 83, outlineColor: 54, fuzz: 2, outline: 1,
                                             texture: 1}]);
  assert.deepEqual(dressed.attached, {2: [0, 1, 2, 3], 3: [1, 0, -13, 0], 4: [1, 6, -9, 4]});
  assert.deepEqual([dressed.lines, dressed.addedGroups, dressed.head, dressed.textures],
                   [[form.lines[0], {...line, start: 3, end: 4}], [0, 0, 0], {...form.head, balls: [1, 2, 3, 4]},
                    ["skin", "felt"]]);
  // The balls of two added garments follow each other as they were put on. One that hangs from a ball of the body does
  // not turn with the head. A shirt that grows ball 1 by one leaves half of it at 20, by two makes it 21.
  const both = dressedForm(form, ["Tail", "Shirt", "Hat"]);
  assert.deepEqual([both.attached[3], both.balls[3].diameter, both.head.balls], [[0, 0, 0, 8], 4, [1, 2, 4, 5]]);
  assert.deepEqual([both.lines[1].start, both.attached[5], both.balls[5].diameter], [4, [1, 6, -9, 4], 24]);
  form.clothing.garments.Shirt.balls[0][5] = 2;
  const grown = dressedForm(form, ["Hat", "Shirt"]);
  assert.deepEqual([grown.attached[4], grown.balls[4].diameter, grown.balls[1].diameter], [[1, 7, -9, 4], 25, 42]);
  form.clothing.garments.Shirt.balls[0][5] = 1;
  assert.deepEqual(form, before);
  // The combined factor .7 * 1.25 gives 10.5 exactly. Scaling 12 by .7 first loses the half.
  form.clothing.garments.Hat = {...hat, size: 14, scales: [.5, .7, 8]};
  assert.equal(dressedForm(form, ["Hat"]).balls[4].diameter, 11);
});

test("a garment goes on only over the kinds it can be worn with", () => {
  // Clothing::IsBeingWorn (VA 0x440afb): for each garment, what keeps it from going on.
  const all = ["White Diaper", "Coveralls", "Jumper", "Onesie", "Pants", "Shirt", "Socks"];
  const refusing = name => all.filter(worn => !wardrobe(worn).put(name));
  assert.deepEqual(refusing("Other Diaper"), ["White Diaper", "Coveralls", "Jumper", "Onesie", "Pants"]);
  for (const name of ["Coveralls", "Jumper", "Onesie"]) {
    assert.deepEqual(refusing(name), ["Coveralls", "Jumper", "Onesie", "Pants", "Shirt"]);
  }
  assert.deepEqual(refusing("Pants"), ["Coveralls", "Jumper", "Onesie", "Pants"]);
  assert.deepEqual(refusing("Shirt"), ["Coveralls", "Jumper", "Onesie", "Shirt"]);
  assert.deepEqual(refusing("Other Socks"), ["Jumper", "Socks"]);
  assert.equal(wardrobe().put("Unknown"), false);
  // A garment that brings balls of its own keeps only its own kind off, and goes on over every flat one.
  assert.deepEqual(refusing("Hat"), []);
  assert.equal(wardrobe("Hat").put("Other Hat"), false);
  const clothes = wardrobe("Hat");
  for (const name of ["Jumper", "Glasses"]) assert.equal(clothes.put(name), true);
  assert.deepEqual(clothes.state().worn, ["Hat", "Jumper", "Glasses"]);
});

test("a press on a ball that a garment brought takes that garment off", () => {
  const clothes = wardrobe("White Diaper", "Hat", "Shirt", "Glasses");
  // The baby's own 100 balls come first, then the hat's two and the glasses' two.
  assert.deepEqual(clothes.balls(), [66, 67, 70, 100, 101, 4, 102, 103]);
  assert.equal(clothes.take(101, false), "Hat");
  assert.deepEqual(clothes.balls(), [66, 67, 70, 4, 100, 101]);
  assert.equal(clothes.take(103, false), null);
  assert.equal(clothes.take(101, false), "Glasses");
  assert.deepEqual(clothes.state().worn, ["White Diaper", "Shirt"]);
});

test("a garment over the diaper takes it off, and the diaper comes back with the garment's take-off", () => {
  const clothes = wardrobe("White Diaper");
  assert.deepEqual([clothes.put("Shirt"), clothes.put("Pants"), clothes.state()],
                   [true, true, {worn: ["Shirt", "Pants"], diaper: "White Diaper", socks: ""}]);
  assert.deepEqual([clothes.diapered(), clothes.balls()], [true, [4, 1, 66, 67, 70]]);
  // A ball of no garment takes nothing off, and neither does a ball of the diaper under the pants.
  assert.equal(clothes.take(10, true), null);
  assert.equal(clothes.take(66, false), "Pants");
  assert.deepEqual(clothes.state().worn, ["Shirt", "White Diaper"]);
  // The diaper comes off on the changing table only. The next one a baby gets by itself is a White Diaper.
  assert.equal(clothes.take(66, false), null);
  assert.equal(clothes.take(66, true), "White Diaper");
  assert.deepEqual([clothes.diapered(), clothes.state().worn], [false, ["Shirt"]]);
  assert.equal(clothes.put("Other Diaper"), true);
  assert.equal(clothes.take(70, true), "Other Diaper");
  clothes.need();
  clothes.need();
  assert.deepEqual(clothes.state(), {worn: ["Shirt", "White Diaper"], diaper: "White Diaper", socks: ""});
});

test("a jumper takes the socks off too and brings both back", () => {
  const clothes = wardrobe("Other Diaper", "Other Socks");
  assert.equal(clothes.put("Jumper"), true);
  assert.deepEqual(clothes.state(), {worn: ["Jumper"], diaper: "Other Diaper", socks: "Other Socks"});
  assert.equal(clothes.take(59, false), "Jumper");
  assert.deepEqual(clothes.state().worn.toSorted(), ["Other Diaper", "Other Socks"]);
  // Socks that the hand takes off are forgotten, so that a jumper brings none back. Coveralls leave the socks on.
  assert.equal(clothes.take(60, false), "Other Socks");
  clothes.put("Jumper");
  clothes.take(4, false);
  assert.deepEqual(clothes.state(), {worn: ["Other Diaper"], diaper: "Other Diaper", socks: ""});
  clothes.put("Socks");
  clothes.put("Coveralls");
  assert.deepEqual(clothes.state().worn, ["Socks", "Coveralls"]);
});

test("an imported jumper brings back the saved diaper and socks when the matching modules are available", () => {
  const saved = {lastDiaper: "Other Diaper", lastSocks: "Other Socks"};
  const outfit = {garments: GARMENTS, worn: ["Jumper"]};
  const clothes = createWardrobe(outfit, 100, saved);
  assert.equal(clothes.take(4, false), "Jumper");
  assert.deepEqual(clothes.state().worn, ["Other Socks", "Other Diaper"]);
  // A kept outfit supersedes the imported one, including its remembered pieces.
  assert.ok(clothes.wear({worn: ["Jumper"], diaper: "White Diaper", socks: ""}));
  clothes.take(4, false);
  assert.deepEqual(clothes.state().worn, ["White Diaper"]);
  for (const names of [{lastDiaper: "Missing", lastSocks: "Unknown"}, {lastDiaper: "Hat", lastSocks: "Shirt"}]) {
    const fallback = createWardrobe(outfit, 100, names);
    fallback.take(4, false);
    assert.deepEqual(fallback.state().worn, ["White Diaper"]);
  }
  const visible = createWardrobe({...outfit, worn: ["White Diaper", "Socks"]}, 100, saved);
  assert.deepEqual(visible.state(), {worn: ["White Diaper", "Socks"], diaper: "White Diaper", socks: "Socks"});
});

test("a kept state comes back, and one the baby cannot wear changes nothing", () => {
  const kept = {worn: ["Shirt", "Jumper"], diaper: "White Diaper", socks: ""};
  const clothes = wardrobe("White Diaper"), before = clothes.state();
  for (const state of [null, {}, {worn: "Shirt"}, kept, {worn: ["Unknown"]}, {worn: ["toString"]}]) {
    assert.equal(clothes.wear(state), false);
    assert.deepEqual(clothes.state(), before);
  }
  // Under the jumper lie a diaper and socks that its take-off brings back.
  assert.equal(clothes.wear({worn: ["Jumper"], diaper: "Other Diaper", socks: "Socks"}), true);
  clothes.take(4, false);
  assert.deepEqual(clothes.state().worn.toSorted(), ["Other Diaper", "Socks"]);
  // A name of another kind, or of no garment, is not taken up.
  assert.equal(clothes.wear({worn: ["Pants"], diaper: "Socks", socks: "Unknown"}), true);
  assert.deepEqual(clothes.state(), {worn: ["Pants"], diaper: "White Diaper", socks: ""});
});

test("the tub takes every garment off but the bubble suit, which only a diaper's kinds and a new diaper take away",
     () => {
  // The bubble suit's three garments, kinds 18 to 20, each with a ball of its own.
  const garments = {...GARMENTS, "Left Bubble Hip Pants": added(18), "Bubble Pants Center": added(19),
                    "Right Bubble Hip Pants": added(20)};
  const suit = ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"];
  const clothes = createWardrobe({garments, worn: ["Other Diaper", "Socks", "Hat", "Shirt", "Glasses"]}, 100);
  // Clothing::RemoveAllClothingFromChrz takes the added garments off and then the flat ones, each newest first, and the
  // names of the last diaper and the last socks become White Diaper and none.
  assert.deepEqual(clothes.takeAll(), ["Glasses", "Hat", "Shirt", "Socks", "Other Diaper"]);
  assert.deepEqual(clothes.state(), {worn: [], diaper: "White Diaper", socks: ""});
  // The suit goes on whole, once. A press takes none of it off, and the tub sends it away without naming it.
  assert.deepEqual([clothes.suited(), clothes.suit(), clothes.suit(), clothes.state().worn], [false, true, true, suit]);
  assert.deepEqual(clothes.balls(), [100, 101, 102, 103, 104, 105]);
  assert.equal(clothes.take(100, true), null);
  clothes.put("Shirt");
  assert.deepEqual(clothes.takeAll(), ["Shirt"]);
  assert.deepEqual([clothes.suited(), clothes.state().worn], [false, []]);
  // A garment of kinds 1 to 5 sends the suit away even where it does not go on, and a shirt goes on over the suit.
  clothes.suit();
  assert.equal(clothes.put("Shirt"), true);
  assert.deepEqual(clothes.state().worn, [...suit, "Shirt"]);
  assert.equal(clothes.put("Onesie"), false);
  assert.deepEqual(clothes.state().worn, ["Shirt"]);
  // ForceADiaperOnIfNeeded takes the suit off after it puts the diaper on, so a kept state with the suit loads without
  // it.
  assert.equal(clothes.wear({worn: suit, diaper: "White Diaper", socks: ""}), true);
  clothes.need();
  assert.deepEqual(clothes.state().worn, ["White Diaper"]);
  // Without the suit's garments in the form the baby gets no suit.
  assert.equal(wardrobe().suit(), false);
});

function clothingPage() {
  const ball = fields => ({diameter: 10, shown: true, fill: 40, outline: -1, outlineColor: -1, fuzz: 0, texture: null,
                           ...fields});
  const form = {
    name: "Authored baby", palette: Array.from({length: 256}, (_, index) => `#${index.toString(16).padStart(2, "0")
      .repeat(3)}`), roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false, drawLinesBeforeBalls: false,
    balls: [ball(), ball({fill: 90})], lines: [], paintBalls: [], textures: [], polygons: [], eyes: [],
    baseBallCount: 2, addedGroups: [], attached: {}, tears: [], origin: [0, 0], groups: [], ballPoints: {},
    // The second frame gives its balls sizes of its own.
    frames: {10: {frame: [[0, 0, 0, 0, 0, 0], [4, 0, 10, 0, 0, 0]]},
             11: {frame: [[0, 0, 0, 0, 0, 0], [4, 0, 10, 0, 0, 0]], diameters: [10, 16]}},
    clothing: {worn: [], textures: [], garments: {Shirt: garment(6, [1]), Socks: garment(7, [0], 70),
                                                  Hat: added(8, undefined, {parent: 1}),
                                                  "Bubble Pants Center": added(19, undefined, {parent: 1})}},
  };
  const group = number => ({dataset: {liveFrame: number}, attributes: {}, innerHTML: "", parentNode: {append() {}},
                            querySelectorAll: () => [], setAttribute(key, value) { this.attributes[key] = value; }});
  const place = {attributes: {}, getAttribute(name) { return this.attributes[name] ?? null; }};
  const listeners = {}, changes = [], globalObserver = globalThis.MutationObserver;
  let elements;
  // Starts the page, with the clothes its storage kept.
  const start = (clothes, saved) => {
    elements = {"baby-live": {textContent: JSON.stringify(form), dataset: clothes ? {clothes: JSON.stringify(clothes)} :
      {}}, "entry-reference-0": group("10"), "entry-reference-1": group("11")};
    if (saved) elements["babyz-storage"] = {dataset: saved};
    place.attributes.href = "#entry-reference-0";
    globalThis.MutationObserver = class { observe() {} };
    try {
      bindLiveModels({getElementById: id => elements[id] ?? null, querySelectorAll: selector => selector
        .startsWith("#room-entry-pose") ? [place] : [], createElementNS: () => group("0"),
        addEventListener: (type, listener) => { listeners[type] = listener; },
        dispatchEvent: ({type, detail}) => changes.push([type, ...detail ? [detail.worn] : []])});
    } finally {
      globalThis.MutationObserver = globalObserver;
    }
  };
  const ask = detail => { listeners["babyz-baby-clothes"]({detail}); return detail; };
  return {form, start, place, listeners, changes, ask, group: id => elements[id]};
}

test("a press where a hat and glasses overlap takes off the one drawn in front after they reach equal depth", () => {
  const {form, start, place, listeners, ask, group} = clothingPage();
  // The hat hangs from ball 0, the glasses from ball 1. The glasses start behind the hat.
  form.clothing.garments.Hat = added(8, [[0, -8, 0, 8, 70, 53, 0, -1, -1]]);
  form.clothing.garments.Glasses = added(12, [[0, -8, 0, 8, 80, 53, 0, -1, -1]], {parent: 1});
  form.frames[11].frame[1] = [0, 0, 0, 0, 0, 0];
  start();
  assert.equal(ask({put: "Hat"}).done, true);
  const {state: {worn}} = ask({put: "Glasses"});
  const dressed = dressedForm(form, worn), first = drawBabyFrame(dressed, 10);
  const next = drawBabyFrame(dressed, 11, first.depthOrder);
  const id = "entry-reference-1";
  // Reading a pose ahead of time must not fix its pick order before it is drawn.
  listeners["babyz-baby-frame"]({detail: {place, read: id}});
  place.attributes.href = "#" + id;
  listeners["babyz-baby-frame"]({detail: {place}});
  assert.equal(group(id).innerHTML, pictureMarkup(next, {clipId: "live-eye-" + id}));
  assert.deepEqual(next.balls.filter(([ball]) => ball >= 2).map(([ball]) => ball), [3, 2]);
  const press = () => hitClothesBall(JSON.parse(group(id).attributes["data-hit-balls"]), 0, -8, ask({}).balls, 10);
  assert.equal(ask({take: press()}).taken, "Hat");
  assert.deepEqual(ask({}).state.worn, ["Glasses"]);
  assert.equal(ask({take: press()}).taken, "Glasses");
});

test("a hat drawn in the hand combines depth swing with roll around its center", () => {
  const {form, start, listeners} = clothingPage();
  // Two visible balls at different depths make the pitch visible even after centering the drawing.
  form.clothing.garments.Hat.added.push([-8, 7, -15, 10, 80, 53, 0, -1, -1]);
  start();
  const pictures = [];
  for (const rotationYZ of [0, 16]) {
    const detail = {garment: "Hat", roll: -5, rotationYZ};
    listeners["babyz-garment-frame"]({detail});
    const picture = drawBallModel({...garmentModel(form, "Hat"), roll: -5, rotationYZ});
    const [x, y] = [-(picture.width >> 1), -(picture.height >> 1)];
    assert.equal(detail.frame.attributes["data-hold"], "0,0");
    assert.equal(detail.frame.innerHTML,
      `<rect x="${x}" y="${y}" width="${picture.width}" height="${picture.height}" fill="none"/>` +
      pictureMarkup(picture, {dx: x - picture.bounds[0], dy: y - picture.bounds[1]}));
    pictures.push(detail.frame.innerHTML);
  }
  assert.notEqual(pictures[0], pictures[1]);
});

test("the page draws the baby shown in the clothes it wears as they change, and answers about them", () => {
  const {form, start, place, listeners, changes, ask, group} = clothingPage();
  start();
  // The movable toys hear that the page draws the garments that the hand takes.
  assert.deepEqual(changes.splice(0), [["babyz-garments-ready"]]);
  // The shown frame is the picture of the dressed form, and its data that picture's.
  const check = (id, number, worn) => {
    const dressed = dressedForm(form, worn), shown = group(id);
    assert.equal(shown.innerHTML, pictureMarkup(drawBabyFrame(dressed, number), {clipId: `live-eye-${id}`}));
    for (const name of worn) {
      const {balls, added} = form.clothing.garments[name];
      assert.ok(shown.innerHTML.includes(form.palette[added ? added[1][4] : balls[0][1]]), name);
    }
    assert.equal(shown.attributes["data-hit-balls"], liveFrameAttributes(dressed, number, {})["data-hit-balls"]);
  };
  check("entry-reference-0", 10, []);
  assert.deepEqual(ask({}), {state: {worn: [], diaper: "White Diaper", socks: ""}, kinds: [], balls: [],
                             diapered: false, suited: false});
  const put = ask({put: "Shirt"});
  assert.deepEqual([put.done, put.kind, put.state.worn, put.kinds, put.balls], [true, 6, ["Shirt"], [6], [1]]);
  check("entry-reference-0", 10, ["Shirt"]);
  assert.equal(ask({put: "Shirt"}).done, false);
  // Another frame shows the garment too, in the size it adds to the frame's own.
  place.attributes.href = "#entry-reference-1";
  listeners["babyz-baby-frame"]({detail: {place}});
  check("entry-reference-1", 11, ["Shirt"]);
  assert.equal(dressedForm(form, ["Shirt"]).grown[1], 1);
  assert.deepEqual(ask({take: 0, table: false}).taken, null);
  const taken = ask({take: 1, table: false});
  assert.deepEqual([taken.taken, taken.kind, taken.state.worn], ["Shirt", 6, []]);
  check("entry-reference-1", 11, []);
  // Each change is told, for the storage to keep, and the next load starts with the clothes kept.
  assert.deepEqual(changes.splice(0), [["babyz-clothes", ["Shirt"]], ["babyz-clothes", []]]);
  // A hat's ball is drawn too, in a frame that gives the baby's own balls their sizes, and the depth order starts
  // afresh with it.
  assert.deepEqual(ask({put: "Hat"}).balls, [2, 3]);
  check("entry-reference-1", 11, ["Hat"]);
  assert.ok(group("entry-reference-1").attributes["data-hit-balls"].includes("[3,"));
  assert.equal(ask({take: 3, table: false}).taken, "Hat");
  check("entry-reference-1", 11, []);
  // The tub takes everything off and names each garment with its kind, and the lift out of the tub puts the bubble
  // suit on, which is drawn too, and which a press does not take off.
  ask({put: "Shirt"});
  ask({put: "Hat"});
  assert.deepEqual(ask({all: true}).removed, [{name: "Hat", kind: 8}, {name: "Shirt", kind: 6}]);
  const suited = ask({suit: true});
  assert.deepEqual([suited.done, suited.suited, suited.state.worn], [true, true, ["Bubble Pants Center"]]);
  check("entry-reference-1", 11, ["Bubble Pants Center"]);
  assert.equal(ask({take: 3, table: false}).taken, null);
  assert.deepEqual(ask({need: true}).state.worn, []);
  changes.splice(0);
  start({worn: ["Socks"], diaper: "White Diaper", socks: "Socks"});
  check("entry-reference-0", 10, ["Socks"]);
  // A baby without a diaper gets one as it loads, where the page has one.
  form.clothing.garments["White Diaper"] = garment(1, [1]);
  start({worn: ["Socks"], diaper: "White Diaper", socks: "Socks"});
  check("entry-reference-0", 10, ["Socks", "White Diaper"]);
  assert.deepEqual(changes, [["babyz-garments-ready"], ["babyz-garments-ready"]]);
  // A hat in the hand is drawn at the roll asked for, in a frame that its toy shows and the hand holds by the middle.
  const asked = {garment: "Hat", roll: 64, frame: null};
  listeners["babyz-garment-frame"]({detail: asked});
  const picture = drawBallModel({...garmentModel(form, "Hat"), roll: 64}), {attributes, innerHTML} = asked.frame;
  const [x, y] = [-(picture.width >> 1), -(picture.height >> 1)];
  assert.deepEqual(attributes, {"data-toy-frame": "Turn", "data-roll": "64", "data-hold": "0,0", x: String(x),
                                y: String(y), width: String(picture.width), height: String(picture.height),
                                display: "none"});
  assert.equal(innerHTML, `<rect x="${x}" y="${y}" width="${picture.width}" height="${picture.height}" fill="none"/>` +
    pictureMarkup(picture, {dx: x - picture.bounds[0], dy: y - picture.bounds[1]}));

  // The initial frame wears the jumper. Both saved garments return instead of the default White Diaper.
  form.clothing.garments.Jumper = garment(3, [0, 1]);
  form.clothing.garments["Other Diaper"] = garment(1, [1], 80);
  form.clothing.worn = ["Jumper"];
  start(null, {lastDiaper: "Other Diaper", lastSocks: "Socks"});
  check("entry-reference-0", 10, ["Jumper"]);
  assert.deepEqual(ask({take: 1, table: false}).state.worn, ["Socks", "Other Diaper"]);
  check("entry-reference-0", 10, ["Socks", "Other Diaper"]);
});

test("a continuing visit in the Clothes Closet keeps a bubble suit or undressed bath state, while a new visit diapers", () => {
  const {form, start, ask} = clothingPage();
  form.clothing.garments["White Diaper"] = garment(1, [1]);
  start({worn: ["Bubble Pants Center"], diaper: "White Diaper", socks: ""},
        {continuingVisit: "true", room: "Clothes Closet"});
  assert.deepEqual(ask({}).state.worn, ["Bubble Pants Center"]);
  assert.equal(ask({}).suited, true);
  start({worn: [], diaper: "White Diaper", socks: ""},
        {continuingVisit: "true", room: "Clothes Closet"});
  assert.deepEqual(ask({}).state.worn, []);
  assert.equal(ask({}).diapered, false);
  // Leaving for another room or starting a fresh visit still removes the suit and puts on a diaper.
  start({worn: ["Bubble Pants Center"], diaper: "White Diaper", socks: ""},
        {continuingVisit: "true", room: "Kitchen"});
  assert.deepEqual(ask({}).state.worn, ["White Diaper"]);
  start({worn: ["Bubble Pants Center"], diaper: "White Diaper", socks: ""},
        {continuingVisit: "false", room: "Clothes Closet"});
  assert.deepEqual(ask({}).state.worn, ["White Diaper"]);
});

test("a garment in the hand keeps its own size and place, and its balls take the third color of their ramps", () => {
  // The baby is drawn at 60 and 70 percent, and the form holds the garment's scales by the baby's.
  const form = {
    palette: [], scales: {points: 60, balls: 70}, textures: ["skin"],
    clothing: {worn: [], textures: ["straw"], garments: {
      Hat: added(8, [[4, -20, 2, 0, 244, 53, 0, -1, -1], [14, -25, 5, 8, 100, 229, 3, 1, 0],
                     [-6, -20, 2, 6, 9, 230, 0, -1, -1]],
                 {size: 80, scales: [1.5, 1.2, 40], lines: [[0, 2, 57, 10, 255, 90, 80, 0, 0, 1]]})}}};
  const {balls, frame, lines, textures, scales} = garmentModel(form, "Hat");
  // Points by 1.5 * 60 / 100 = 0.9 and sizes by 1.2 * 70 / 130 = 0.646, over the 0.646 by which the garment's own
  // scales fit its base ball of 40 to itself. The first ball's place is the hand's, and the model's own ball has no
  // size.
  assert.deepEqual(frame, [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [14, -7, 4, 0, 0, 0], [-14, 0, 0, 0, 0, 0]]);
  assert.deepEqual(balls.map(({diameter}) => diameter), [0, 0, 8, 6]);
  // Colors 10 through 229 take the third of their ramp's ten.
  assert.deepEqual(balls.slice(1).map(({fill, outlineColor}) => [fill, outlineColor]),
                   [[244, 52], [102, 222], [9, 230]]);
  assert.deepEqual([balls[2].fuzz, balls[2].outline, balls[2].texture, balls[3].texture], [3, 1, 0, null]);
  assert.deepEqual([textures, scales], [["straw"], {points: 100, balls: 130}]);
  assert.deepEqual(lines, [{start: 1, end: 3, fill: 57, left: 10, right: 255, startWidth: 90, endWidth: 80, outline: 0,
                            fuzz: 0, mode: 1}]);
});
