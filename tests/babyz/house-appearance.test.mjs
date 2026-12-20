// Two forms share base records. Only the second projects the head and moves it in a face layer.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBabyFrame, houseAppearance, liveFrameAttributes} from "../../web/babyz/live-models.mjs";

import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {fullBaby} from "./kept-baby-fixture.mjs";

const ball = (diameter, fill) => ({diameter, fill, shown: true, outline: -1, outlineColor: -1, fuzz: 0, texture: null});

function house() {
  const form = {name: "AB", baseBallCount: 2, balls: [ball(14, 80), ball(8, 20)], addedGroups: [], attached: {}};
  return {
    name: "CU", origin: [0, 0], palette: Array.from({length: 256}, (_, i) => `#${i.toString(16).padStart(2, "0").repeat(3)}`),
    baseBallCount: 2, roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false, drawLinesBeforeBalls: false,
    balls: [ball(10, 40), ball(10, 90), ball(6, 30)], attached: {2: [1, 0, 10, 0]}, addedGroups: [0],
    lines: [], paintBalls: [], textures: [], polygons: [], eyes: [], tears: [],
    frames: {1: {frame: "AAAAAAAAAAAABAAAAAoAAAAA", diameters: [12, 9, 6]}},
    clothing: {worn: [], garments: {hat: {parent: 1, size: 10, added: []}}},
    appearances: {positions: {1: {1: [6, 0, 10]}}, layers: {"2:3": "AQMAAA=="},
                  forms: {AB: {form, garmentSizes: {1: 8}, lids: {upper: "#686868", skin: "#505050", left: 3}}}},
  };
}

test("a selected baby gets its own projected, layered frame and keeps the animation's size changes", () => {
  const source = house(), selected = houseAppearance(source, "AB");
  assert.equal(selected.clothing.garments.hat.size, 8);
  assert.equal(selected.lids.skin, "#505050");
  assert.equal(typeof selected.frames[1].frame, "string");
  const expected = {...selected, frames: {1: {frame: [[0, 0, 0, 0, 0, 0], [9, 0, 10, 0, 0, 0]],
                                            diameters: [16, 7]}}};
  for (const turn of [0, 64]) {
    const shown = drawBabyFrame(selected, 1, null, turn, null, "2:3");
    const reference = drawBabyFrame(expected, 1, null, turn);
    assert.deepEqual(shown.balls, reference.balls);
    assert.deepEqual(shown.data, reference.data);
    const points = {"data-pivots": [0, 1]};
    assert.deepEqual(liveFrameAttributes(selected, 1, points, turn, "2:3"),
                     liveFrameAttributes(expected, 1, points, turn));
  }
  assert.deepEqual(selected.frames[1].frame[1], [6, 0, 10, 0, 0, 0]);
  assert.deepEqual(source, house());
});

test("code variations share numbered and letter draws without changing the source or another baby", () => {
  const source = house(), choice = source.appearances.forms.AB;
  choice.sizeDifferences = [2, -2];
  choice.headBall = 0;
  choice.variants = [
    [0, "fill", [0], [61, 62, 63]], [0, "size", [1], [-1, 2, 3]],
    ["Z", "outlineColor", [0, 1], [44, 45, 46]], [7, "upper", [], [71, 72, 73, 74, 75, 76, 77]],
  ];
  const before = structuredClone(source);
  const view = seed => houseAppearance(source, "AB", undefined, seed);
  const first = view(20);
  assert.deepEqual(first.lids, {skin: source.palette[62], upper: source.palette[74], left: 3});
  assert.deepEqual(first.balls.map(ball => ball.outlineColor), [46, 46]);
  assert.deepEqual(first.frames[1].diameters, [16, 11]);
  assert.equal(first.clothing.garments.hat.size, 12);
  assert.notEqual(view(21).lids.skin, first.lids.skin);
  assert.deepEqual(view(20), first);
  assert.deepEqual(source, before);
});

test("the same draw picks hair, paint, nose color and texture without stale attachments", () => {
  const source = house(), choice = source.appearances.forms.AB;
  const empty = {balls: [], attached: {}, groups: [], head: [], lines: []};
  const hair = {balls: [{...ball(9, 71), texture: 0}], attached: {3: [1, 0, 7, 0]},
    groups: [0], head: [3], lines: [[1, 3]]};
  const paint = {ball: 1, texture: 0};
  const {form} = choice;
  form.balls.push(ball(2, 82), ball(6, 13), ball(7, 21));
  Object.assign(form, {head: {balls: [1, 2, 3, 4]}, addedGroups: [1, 2, 3],
    attached: {2: [1, 1, 0, 0], 3: [0, 0, 2, 2], 4: [1, 5, 8, 2]},
    lines: [[0, 1], [1, 4], [0, 2]], textures: ["base"], tears: [1]});
  source.appearances.textures = ["first", "second"];
  choice.details = {start: 3, lineAt: 1, lineCount: 1, fills: [[0, [2], [40, 41, 42]]],
    hair: [0, [empty, hair, empty]], paints: [[0, [[], [paint], []]]], textures: [[0, [0, 1, 0]]]};
  const initial = structuredClone(source);
  const view = seed => houseAppearance(source, "AB", undefined, seed);
  const full = view(20);
  assert.deepEqual(full.head.balls, [1, 2, 3]);
  assert.deepEqual(full.attached, {2: form.attached[2], 3: hair.attached[3]});
  assert.deepEqual(full.lines, [[0, 1], [1, 3], [0, 2]]);
  assert.equal(full.balls[2].fill, 41);
  assert.equal(full.balls[3].texture, 1);
  assert.deepEqual(full.paintBalls, [{...paint, texture: 1}]);
  assert.deepEqual(full.textures, ["base", "second"]);
  const bare = view(3);
  assert.deepEqual(bare.addedGroups, [1]);
  assert.deepEqual(bare.head.balls, [1, 2]);
  assert.deepEqual(bare.attached, {2: form.attached[2]});
  assert.deepEqual(bare.lines, [[0, 1], [0, 2]]);
  assert.deepEqual(bare.paintBalls, []);
  assert.deepEqual(bare.tears, [1]);
  assert.equal(bare.balls[2].fill, 40);
  assert.equal(bare.balls.length, 3);
  assert.deepEqual(view(20), full);
  assert.deepEqual(source, initial);
});

test("a changed head projection updates face layers without moving the original baby", () => {
  const source = house();
  source.appearances.projection = {ball: 1, choices: [
    {positions: {1: [12, -2, 10]}, layers: {"2:3": null}}, null, {positions: {}, layers: {}},
  ]};
  // The DOM passes Number(dataset.seed), which is NaN on a plain adoption.
  for (const seed of [Number(undefined), 0]) {
    assert.deepEqual(houseAppearance(source, "AB", undefined, seed), houseAppearance(source, "AB"));
  }
  const reference = houseAppearance(source, "AB", undefined, 1);
  const selected = houseAppearance(source, "AB", undefined, 3);
  const expected = house();
  expected.appearances.positions[1][1] = [12, -2, 10];
  const actual = drawBabyFrame(selected, 1, null, 0, null, "2:3");
  assert.deepEqual(actual.data, drawBabyFrame(houseAppearance(expected, "AB"), 1, null, 0).data);
  assert.deepEqual(reference, houseAppearance(house(), "AB"));
  assert.deepEqual(houseAppearance(source, "AB", undefined, 1), reference);
});

test("a generated save supplies body colors, iris outlines and size differences before frame and clothing changes", () => {
  const source = house(), choice = source.appearances.forms.AB;
  choice.sizeDifferences = [2, -2];
  choice.headBall = 0;
  const before = structuredClone(source);
  const cacheText = "[Ballz Info]\r\n61, 38, -1, -1, 1, 1, 8, -1 ; head\r\n" +
    "20 117 -1 0 0 2 8 -1\r\n[256 Eyelid Color]\r\n8, 0 // alias\r\n";
  const bytes = fullBaby({cacheText, dependent: true, ancestry: true});
  const {materials} = savedBabyLayout(bytes);
  assert.ok(materials);
  const selected = houseAppearance(source, "AB", materials);
  assert.deepEqual(selected.lids, {skin: source.palette[61], upper: source.palette[248], left: 3});
  assert.equal(selected.clothing.garments.hat.size, 12);
  assert.deepEqual(selected.frames[1].diameters, [15, 11]);
  const reference = house();
  const other = reference.appearances.forms.AB;
  other.form.balls = [{...ball(13, 61), outlineColor: 38, outline: 1, fuzz: -1},
                      {...ball(12, 20), outlineColor: 117, outline: 0}];
  const expected = houseAppearance(reference, "AB");
  for (const yaw of [0, 64]) {
    assert.deepEqual(drawBabyFrame(selected, 1, null, yaw, null, "2:3").data,
                     drawBabyFrame(expected, 1, null, yaw, null, "2:3").data);
  }
  assert.deepEqual(source, before);
  assert.equal(savedBabyLayout(fullBaby({cacheText, matchingCaches: false})).materials, undefined);
});

test("named stock textures from a paired save override seeded brows without changing the stock form", () => {
  const source = house(), choice = source.appearances.forms.AB;
  const empty = {balls: [], attached: {}, groups: [], head: [], lines: []};
  Object.assign(choice.form, {lines: [], textures: ["original"]});
  choice.sizeDifferences = [0, 0];
  source.appearances.textureNames = ["B_BLOND1", "B_DARKBROWN1_TRANS"];
  source.appearances.textures = ["blond", "brown"];
  choice.details = {start: 2, lineAt: 0, lineCount: 0, fills: [], hair: [0, [empty]], paints: [],
    textures: [[0, [1]]], baseTextures: [[1, 0]]};
  const original = structuredClone(source);
  const seeded = houseAppearance(source, "AB", undefined, 20);
  assert.equal(seeded.textures[seeded.balls[1].texture], "brown");
  const read = (name, mode, fill = 66) => {
    const cacheText = "missing.bmp 0\n\\art\\autobuild\\" + name + ".bmp " + mode +
      "\n[Ballz Info]\n" + fill + " 60 -1 0 0 2 8 1\n" + fill + " 66 -1 0 0 0 8 1\n";
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials, 20);
  };
  const saved = read("B_Blond1", "00");
  assert.deepEqual(saved.textures, ["original", "brown", "blond"]);
  assert.deepEqual(saved.balls.map(ball => ball.texture), [2, 2]);
  assert.equal(saved.balls[0].diameter, 16);
  assert.deepEqual(read("b_darkbrown1_trans", "0 256 256").textures, seeded.textures);
  assert.deepEqual(read("b_blond1", "0", 230).balls.map(ball => ball.texture), [null, null]);
  assert.deepEqual(read("unlisted", "0").balls, seeded.balls);
  assert.deepEqual(read("b_blond1", "0 128 128").balls, seeded.balls);
  assert.deepEqual(read("b_blond1", "1").balls, seeded.balls);
  assert.deepEqual(source, original);
});

test("an unsupported saved section leaves that part of the selected house form intact", () => {
  const source = house();
  const choice = source.appearances.forms.AB;
  choice.sizeDifferences = [0, 0];
  choice.headBall = 0;
  const apply = cacheText => houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  const original = houseAppearance(source, "AB");
  for (const bad of ["", "260", "-1", "5.5", "1e4", "0x11", "<script>"]) {
    const read = apply("[256 Eyelid Color]\n9\n[Ballz Info]\n60 25 0 0 1 0 8 -1\n" + bad + " 9 0 0 0 0 8 -1");
    assert.deepEqual(read.balls, original.balls);
    assert.equal(read.lids.upper, source.palette[7]);
    assert.equal(read.lids.skin, original.lids.skin);
  }
  const read = apply("[Ballz Info]\n50 12 0 0 1 0 8 -1\n40 9 0 0 0 0 8 3\n[256 Eyelid Color]\n260");
  assert.equal(read.balls[0].fill, 50);
  assert.deepEqual(read.balls[1], original.balls[1]); // Local texture index 3 has no mapping here.
  assert.equal(read.lids.upper, original.lids.upper);
});

test("loading a renderer for the toys waits for storage before reading the baby", async t => {
  // A doll, Spoon or bottle imports the shared renderer before the house has chosen a baby.
  const reads = [];
  globalThis.document = {getElementById(id) { reads.push(id); return null; }};
  t.after(() => { delete globalThis.document; });
  await import("../../web/babyz/live-models.mjs?before-storage");
  assert.deepEqual(reads, []);
  await import("../../web/babyz/live-models-page.mjs");
  assert.equal(reads.filter(id => id === "baby-live").length, 1);
});

test("an existing house keeps the original appearance and its own extra balls", () => {
  const source = house();
  for (const name of ["", undefined, "constructor"]) {
    const original = houseAppearance(source, name);
    assert.equal(original.name, "CU");
    assert.equal(original.balls.length, 3);
    assert.equal(original.clothing.garments.hat.size, 10);
    assert.equal("appearances" in original, false);
  }
  const prepared = houseAppearance(source, "");
  assert.equal(houseAppearance(prepared, "AB"), prepared);
});
