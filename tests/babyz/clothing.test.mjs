// The baby's clothes on the pages (web/babyz/clothing.mjs, babyz/clothing.md#in-the-browser), on authored garments: the
// form of a dressed baby, what the baby can wear together, what a take-off brings back, a kept state, and the live
// drawing that shows a garment as it goes on and off.
import assert from "node:assert/strict";
import test from "node:test";
import {createWardrobe, dressedForm} from "../../web/babyz/clothing.mjs";
import {bindLiveModels, drawBabyFrame, liveFrameAttributes, pictureMarkup} from "../../web/babyz/live-models.mjs";

// A garment of `kind` that restyles the balls `balls` in palette color `fill`.
const garment = (kind, balls, fill = 100) => ({kind, balls: balls.map(ball => [ball, fill, 53, 0, -1, 1, -1]),
                                               paintBalls: []});
// One garment of each flat kind, two diapers and two pairs of socks. A shirt and pants share no ball.
const GARMENTS = {
  "White Diaper": garment(1, [66, 67, 70], 15), "Other Diaper": garment(1, [66, 67, 70]),
  Coveralls: garment(2, [4, 59, 66, 67, 70]), Jumper: garment(3, [4, 59, 60, 66, 67, 70]),
  Onesie: garment(4, [4, 66, 67, 70]), Pants: garment(5, [1, 66, 67, 70]), Shirt: garment(6, [4]),
  Socks: garment(7, [59, 60]), "Other Socks": garment(7, [59, 60]),
};
const wardrobe = (...worn) => createWardrobe({garments: GARMENTS, worn});

test("a dressed baby's balls take the garments' styles, sizes, textures and paint balls", () => {
  const ball = fields => ({diameter: 10, fill: 40, outlineColor: 244, fuzz: 2, outline: 1, texture: null, ...fields});
  const form = {
    balls: [ball(), ball({fill: 45}), ball({texture: 0})], textures: ["skin"],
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
  const form = {balls, textures: [], paintBalls: [], clothing: {worn: [], textures: [], garments: GARMENTS}};
  const fills = worn => [66, 67, 69, 70].map(ball => dressedForm(form, worn).balls[ball].fill);
  assert.deepEqual(fills([]), [45, 45, 15, 45]);
  assert.deepEqual(fills(["Shirt", "Socks"]), [45, 45, 15, 45]);
  assert.deepEqual(fills(["White Diaper"]), [15, 15, 15, 15]);
  assert.deepEqual(fills(["Pants"]), [100, 100, 15, 100]);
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

test("the page draws the baby shown in the clothes it wears as they change, and answers about them", () => {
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
    clothing: {worn: [], textures: [], garments: {Shirt: garment(6, [1]), Socks: garment(7, [0], 70)}},
  };
  const group = number => ({dataset: {liveFrame: number}, attributes: {}, innerHTML: "", parentNode: {append() {}},
                            querySelectorAll: () => [], setAttribute(key, value) { this.attributes[key] = value; }});
  const place = {attributes: {}, getAttribute(name) { return this.attributes[name] ?? null; }};
  const listeners = {}, changes = [], globalObserver = globalThis.MutationObserver;
  let elements;
  // Starts the page, with the clothes its storage kept.
  const start = clothes => {
    elements = {"baby-live": {textContent: JSON.stringify(form), dataset: clothes ? {clothes: JSON.stringify(clothes)} :
      {}}, "entry-reference-0": group("10"), "entry-reference-1": group("11")};
    place.attributes.href = "#entry-reference-0";
    globalThis.MutationObserver = class { observe() {} };
    try {
      bindLiveModels({getElementById: id => elements[id] ?? null, querySelectorAll: selector => selector
        .startsWith("#room-entry-pose") ? [place] : [], createElementNS: () => group("0"),
        addEventListener: (type, listener) => { listeners[type] = listener; },
        dispatchEvent: ({type, detail}) => changes.push([type, detail.worn])});
    } finally {
      globalThis.MutationObserver = globalObserver;
    }
  };
  start();
  const ask = detail => { listeners["babyz-baby-clothes"]({detail}); return detail; };
  // The shown frame is the picture of the dressed form, and its data that picture's.
  const check = (id, number, worn) => {
    const dressed = dressedForm(form, worn), shown = elements[id];
    assert.equal(shown.innerHTML, pictureMarkup(drawBabyFrame(dressed, number), {clipId: `live-eye-${id}`}));
    for (const name of worn) {
      assert.ok(shown.innerHTML.includes(form.palette[form.clothing.garments[name].balls[0][1]]), name);
    }
    assert.equal(shown.attributes["data-hit-balls"], liveFrameAttributes(dressed, number, {})["data-hit-balls"]);
  };
  check("entry-reference-0", 10, []);
  assert.deepEqual(ask({}), {state: {worn: [], diaper: "White Diaper", socks: ""}, balls: [], diapered: false});
  const put = ask({put: "Shirt"});
  assert.deepEqual([put.done, put.kind, put.state.worn, put.balls], [true, 6, ["Shirt"], [1]]);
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
  assert.deepEqual(changes, [["babyz-clothes", ["Shirt"]], ["babyz-clothes", []]]);
  start({worn: ["Socks"], diaper: "White Diaper", socks: "Socks"});
  check("entry-reference-0", 10, ["Socks"]);
  // A baby without a diaper gets one as it loads, where the page has one.
  form.clothing.garments["White Diaper"] = garment(1, [1]);
  start({worn: ["Socks"], diaper: "White Diaper", socks: "Socks"});
  check("entry-reference-0", 10, ["Socks", "White Diaper"]);
  assert.equal(changes.length, 2);
});
