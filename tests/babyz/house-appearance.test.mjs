// Two forms share base records. Only the second projects the head and moves it in a face layer.
import assert from "node:assert/strict";
import test from "node:test";
import {projectBallModel} from "../../web/babyz/ball-model-drawing.mjs";
import {createWardrobe, dressedForm, garmentModel} from "../../web/babyz/clothing.mjs";
import {adoptionPortrait, babyHeadshot, drawBabyFrame, houseAppearance, liveFrameAttributes} from "../../web/babyz/live-models.mjs";
import {RAW_POSE_SOURCE, decodeBabyzTextureBitmap} from "../../web/babyz/raw-poses.mjs";

import {createLook} from "../../web/babyz/look.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {savedBabyAppearance} from "../../web/babyz/save-copy.mjs";
import {newBabyTraits} from "../../web/babyz/storage.mjs";
import {fullBaby, portraitHouse} from "./kept-baby-fixture.mjs";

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

test("a certificate renders the chosen live appearance without unpacking the household model", () => {
  const model = house();
  delete model.clothing;
  const saved = structuredClone(model);
  const chosen = adoptionPortrait(model, 1, {appearance: "AB"});
  const original = adoptionPortrait(model, 1, {});
  assert.deepEqual(chosen.data, drawBabyFrame(houseAppearance(model, "AB"), 1).data);
  assert.notDeepEqual(chosen.data, original.data);
  assert.deepEqual(model, saved);
});

test("a selected baby gets its own projected, layered frame and keeps the animation's size changes", () => {
  const source = house(), selected = houseAppearance(source, "AB");
  assert.equal(selected.clothing.garments.hat.size, 8);
  assert.equal(selected.lidColors.skin, "#505050");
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
  assert.deepEqual(first.lidColors, {skin: source.palette[62], upper: source.palette[74], left: 3});
  assert.deepEqual(first.balls.map(ball => ball.outlineColor), [46, 46]);
  assert.deepEqual(first.frames[1].diameters, [16, 11]);
  assert.equal(first.clothing.garments.hat.size, 12);
  assert.notEqual(view(21).lidColors.skin, first.lidColors.skin);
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

test("saved face offsets and projection move the body frame and both ends of a face layer together", () => {
  const source = house();
  // Only the anchor turns, by a quarter turn in either direction.
  const raw = (x, turn) => {
    const bytes = Buffer.alloc(18);
    bytes.writeInt8(turn, 8);
    bytes.writeInt16LE(x, 9);
    return bytes.toString("base64");
  };
  source.appearances.projection = {ball: 1, choices: [null], geometry: {
    indices: [0, 1], moves: [[1, -2, 0, 0]], percentages: [100],
    frames: {1: raw(8, 64), 2: raw(4, -64), 3: raw(7, 64)}, pairs: [[2, 3]],
  }};
  const original = structuredClone(source);
  function read(moves, projection, name = "AB", matchingCaches = true) {
    const cacheText = ["[Little one]", name + ".lnz", "[Move]", moves, "[Project Ball]", projection, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials, 1);
  }
  const rendered = (view, layers = "") => drawBabyFrame(view, 1, null, 0, null, layers).data;
  const picture = x => {
    const expected = house();
    expected.appearances.positions[1][1] = [x, 0, 0];
    return rendered(houseAppearance(expected, "AB"));
  };
  // (8 + 5) / 2 truncates to 6. The layer adds trunc(12 / 2) - trunc(9 / 2).
  const edited = read("1 5 0 0 1", "0 1 50");
  assert.deepEqual(rendered(edited), picture(6));
  assert.deepEqual(rendered(edited, "2:3"), picture(8));
  assert.deepEqual(rendered(edited), picture(6));
  assert.deepEqual(rendered(read("1 -25 0 0", "0 1 50")), picture(-8));
  // The anchor turns +6 on y into +6 on x, or -6 in the reference pose.
  // The target then adds its own +2 before projection. The layer adds 7 - 0.
  const combined = read("1 0 6 0 0\n1 2 0 0", "0 1 50");
  assert.deepEqual(rendered(combined), picture(8));
  assert.deepEqual(rendered(combined, "2:3"), picture(15));
  assert.deepEqual(rendered(read("1 3 0 0\n1 1 0 0", "0 1 50")), picture(6));
  // Matching the stock offset alone must not bypass a different rotation reference.
  const turned = read("1 -2 0 0 0", "0 1 100");
  rendered(turned);
  assert.deepEqual(turned.frames[1].frame[1].slice(0, 3), [8, 2, 0]);
  // A bad section leaves the other section usable.
  for (const bad of ["1 -97 0 0", "1 1 0 0 -1", "1 3 0 0\n1 1 0 0 2", "1 2 0 0\n".repeat(6),
                     "2 0 0 0", "0 0 0 0", "1 1 1", "[Move]\n1 0 0 0"]) {
    assert.deepEqual(rendered(read(bad, "0 1 50")), picture(3), bad);
  }
  for (const bad of ["1 0 98", "0 1 151", "0 1 49", "0 1 75\n0 1 90", "0 500 250\n0 1 75", "[Project Ball]\n0 1 75"]) {
    assert.deepEqual(rendered(read("1 5 0 0", bad)), picture(13), bad);
  }
  const stock = houseAppearance(source, "AB", undefined, 1);
  assert.deepEqual(read("1 5 0 0", "0 1 50", "AG"), stock);
  assert.deepEqual(read("1 5 0 0", "0 1 50", "AB", false), stock);
  assert.deepEqual(read("1 -2 0 0", "0 1 100"), stock);
  assert.deepEqual(read("1 -2 0 0 1", "0 1 100"), stock);
  assert.deepEqual(source, original);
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
  assert.deepEqual(selected.lidColors, {skin: source.palette[61], upper: source.palette[248], left: 3});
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

test("named key balls supply the saved facing angle even at a fixed turn", () => {
  const source = portraitHouse();
  source.actorTilt = {base: -7, referenceBall: 4};
  const packed = Buffer.from(source.frames[1123].frame, "base64");
  packed.writeInt8(64, 7);
  source.frames[1123].frame = packed.toString("base64");
  function imported(facer, name = "AB") {
    const cacheText = ["[Little One]", name + ".lnz", "[Key Balls]", "5  head", ...Array(11).fill(-1),
                       facer + "  aftertilt facer ball", "[Eyes]", "2, 0  RightEye/leftEye", "3, 1  RightIris/leftIris",
                       ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  }
  const changed = imported(0);
  assert.equal(changed.actorTilt.referenceBall, 0);
  assert.equal(changed.lidColors.skin, source.palette[60]);
  assert.equal(changed.eyes[0].eye, 2);
  assert.notDeepEqual(drawBabyFrame(changed, 1123).data, drawBabyFrame(imported(-1), 1123).data);
  assert.equal(imported(-1).actorTilt.referenceBall, -1);
  for (const bad of [-2, 6, 120, "0 1"]) assert.equal(imported(bad).actorTilt.referenceBall, 4);
  assert.equal(imported(0, "AG").actorTilt.referenceBall, 4);
  assert.equal(source.actorTilt.referenceBall, 4);
});

test("the saved head key colors the lower and side lids after ball changes", () => {
  const source = portraitHouse(), before = structuredClone(source);
  const cacheText = ["[Little One]", "AB.lnz", "[Key Balls]", "4 ; head", 5, 2, ...Array(10).fill(-1),
                     "[256 Eyelid Color]", 67, ""].join("\n");
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  assert.equal(materials.lidSkinBall, 4);
  const shown = houseAppearance(source, "AB", materials, 1);
  assert.deepEqual(shown.lidColors, {skin: source.palette[30], upper: source.palette[67], left: 2});
  assert.deepEqual(shown.head, source.head);
  const options = {appearance: "AB", seed: 1, outfit: {worn: []}, materials};
  // Ball 4 is hidden. Only the lids can put its color into the portrait.
  assert.ok(babyHeadshot(source, options).subarray(1064).includes(30));
  const fills = [];
  fills[4] = 93;
  const changed = {...materials, fills};
  assert.deepEqual(houseAppearance(source, "AB", changed, 1).lidColors, {...shown.lidColors, skin: source.palette[93]});
  const pixels = babyHeadshot(source, {...options, materials: changed}).subarray(1064);
  assert.ok(pixels.includes(93) && !pixels.includes(30));
  assert.deepEqual(source, before);
});

test("the lid key accepts ball zero and ignores invalid or unmatched head references", () => {
  const source = portraitHouse();
  function read(rows, name = "AB", matchingCaches = true) {
    const cacheText = ["[Little One]", name + ".lnz", "[Key Balls]", rows, "[256 Eyelid Color]", 58, ""].join("\n");
    const {materials} = savedBabyLayout(fullBaby({cacheText, matchingCaches}));
    return houseAppearance(source, "AB", materials).lidColors;
  }
  assert.equal(read("0").skin, source.palette[40]);
  for (const rows of ["-1", "6", "2 0", "4\nbad", "4\n[Key Balls]\n5", Array(14).fill(4).join("\n")]) {
    assert.deepEqual(read(rows), {...source.lidColors, upper: source.palette[58]}, rows);
  }
  assert.equal(read("4", "AG").skin, source.lidColors.skin);
  assert.deepEqual(read("4", "AB", false), source.lidColors);
});

test("imported eye pairs place each colored iris and the left lid on the saved eye", () => {
  const source = portraitHouse(), expected = portraitHouse();
  source.balls[1].fill = expected.balls[1].fill = 23;
  const before = structuredClone(source);
  const cacheText = "[Little One]\r\nAB.lnz\r\n[Eyes]\r\n2, 0 ; right, left\r\n1 3\r\n";
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  const shown = houseAppearance(source, "AB", materials);
  const pairs = [{eye: 2, iris: 1}, {eye: 0, iris: 3}];
  assert.deepEqual(shown.eyes, pairs);
  assert.equal(shown.lidColors.left, 0);
  const {irises} = drawBabyFrame(shown, 1123);
  assert.deepEqual(irises.map(({eye, iris, color}) => [eye, iris, color]).sort(([a], [b]) => a - b),
                   [[0, 3, source.palette[200]], [2, 1, source.palette[23]]]);
  const options = {appearance: "AB", seed: 1, outfit: {worn: []}};
  expected.appearances.forms.AB.form.eyes = pairs;
  expected.appearances.forms.AB.lids.left = 0;
  const picture = babyHeadshot(source, {...options, materials});
  assert.notDeepEqual(picture, babyHeadshot(source, options));
  assert.deepEqual(picture, babyHeadshot(expected, options));
  assert.deepEqual(source, before);
});

test("bad or unmatched eye pairs keep both stock eyes without losing a separate eyelid color", () => {
  const source = portraitHouse();
  function read(rows, name = "AB", matchingCaches = true) {
    const cacheText = ["[Little One]", name + ".lnz", "[Eyes]", rows, "[256 Eyelid Color]", "58", ""].join("\n");
    const {materials} = savedBabyLayout(fullBaby({cacheText, matchingCaches}));
    return houseAppearance(source, "AB", materials);
  }
  for (const rows of ["2 0", "2 0\n1", "2 0\n1 3\n1 3", "2 0\n1 3 5", "2 0\n1 2", "2 0\n-1 3",
                      "2 0\n1 6", "2 0\n1 3\n[Eyes]\n2 0\n1 3"]) {
    const shown = read(rows);
    assert.deepEqual(shown.eyes, source.eyes, rows);
    assert.deepEqual(shown.lidColors, {...source.lidColors, upper: source.palette[58]}, rows);
  }
  assert.deepEqual(read("2 0\n1 3", "AG").eyes, source.eyes);
  assert.deepEqual(read("2 0\n1 3", "AB", false).eyes, source.eyes);
});

test("a new portrait uses the imported baby's weight changes under its clothes", () => {
  const cacheText = "[Little one]\r\nAb.lnz\r\n[Thin/Fat]\r\n5, -12, +24 ; body\r\n";
  const bytes = fullBaby({cacheText, dependent: true, ancestry: true}), before = bytes.slice();
  const {materials} = savedBabyLayout(bytes);
  const source = portraitHouse(), expected = portraitHouse();
  expected.appearances.forms.AB.form.thinFat = [[5, -12, 24]];
  for (const fatness of [0, 20, 75, 85, 100]) {
    const options = {appearance: "AB", seed: 20, fatness, outfit: {worn: ["Top"]}};
    const picture = babyHeadshot(source, {...options, materials});
    assert.ok(picture.subarray(1064).includes(80));
    assert.deepEqual(picture, babyHeadshot(expected, options));
    const original = babyHeadshot(source, options);
    if (fatness < 20 || fatness > 75) assert.notDeepEqual(picture, original);
    else assert.deepEqual(picture, original);
  }
  assert.deepEqual(source, portraitHouse());
  assert.deepEqual(bytes, before);
});

test("an imported baby's head stops at its saved limits when looking either way", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.head = {neck: 0, balls: [1], yaw: [-35, 35], pitch: [-20, 25]};
  const before = structuredClone(source);
  function read(yaw, pitch = "-6 9", name = "AB", matchingCaches = true) {
    const cacheText = ["[Little one]", name + ".lnz", "[Head Rotation Limits]", yaw,
      "[Head Tilt Limits]", pitch, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials);
  }
  const view = read("-12, 7");
  const look = createLook(view.head);
  for (const side of [-1, 1]) {
    look.earCock({turn: 0, aims: [side * 30, side * 20, 0]});
    for (let i = 0; i < 16; i++) look.step();
    assert.deepEqual(look.head(), side < 0 ? [-12, -6, 0] : [7, 9, 0]);
  }
  assert.deepEqual(view.head.balls, [1]);
  assert.deepEqual(read("0 0", "-128 128").head, {...form.head, yaw: [0, 0], pitch: [-128, 128]});
  for (const bad of ["5 20", "-20 -5", "3", "-129 0", "0 129", "-20 30 0", "-.5 2",
    "-4 4\n-1 6", "-4 4\n[Head Rotation Limits]\n-3 7"]) {
    assert.deepEqual(read(bad).head, {...form.head, pitch: [-6, 9]}, bad);
  }
  assert.deepEqual(read("-6 6", "invalid").head, {...form.head, yaw: [-6, 6]});
  assert.deepEqual(read("-6 6", "-4 4", "AG").head, form.head);
  assert.deepEqual(read("-6 6", "-4 4", "AB", false).head, form.head);
  assert.deepEqual(source, before);
  delete form.head;
  assert.equal(read("-4 4").head, undefined);
});

test("a saved texture lock applies to one matched form and rejects a partial list", () => {
  const source = house();
  const fixed = (rows, name = "AB") => {
    const cacheText = "[Little one]\n" + name + ".lnz\n[No Texture Rotate]\n" + rows + "\n";
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials).fixedTextures;
  };
  assert.deepEqual(fixed("0\n1\n644"), [0, 1, 644]);
  assert.deepEqual(fixed("-1"), [-1]);
  assert.equal(fixed("-1", "AG"), undefined);
  for (const rows of ["", "0\n645", "1,0", "0\n-1", "-1\n4", "0\n[No Texture Rotate]\n1", "0\n".repeat(646)]) {
    assert.equal(fixed(rows), undefined);
  }
  assert.equal(source.appearances.forms.AB.form.fixedTextures, undefined);
});

test("head and foot enlargement change only header sizes before frame and clothing adjustments", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  source.appearances.baseSizes = [11, 7];
  source.appearances.feet = [1];
  form.head = {balls: [0, 2]};
  form.balls.push(ball(4, 20));
  const original = structuredClone(source);
  const read = (head, feet, name = "AB") => {
    const cacheText = "[Little one]\n" + name + ".lnz\n[Head Enlargement]\n" + head +
      "\n[Feet Enlargement]\n" + feet + "\n";
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  };
  const sizes = view => view.balls.map(ball => ball.diameter);
  // 11 * 125% truncates to 13 and 7 * 75% to 5. Added balls keep their own sizes.
  const view = read("120\n5", "80\n-5");
  assert.deepEqual(sizes(view), [16, 6, 4]);
  assert.deepEqual(view.frames[1].diameters, [18, 5]);
  assert.equal(view.clothing.garments.hat.size, 6);
  assert.deepEqual(sizes(read("120\n5", "80\n-5", "AG")), [14, 8, 4]);
  for (const bad of ["110", "110\n10\n0", "151\n0", "70\n-21", "110\n0\n[Head Enlargement]\n90\n0"]) {
    assert.deepEqual(sizes(read(bad, "80\n-5")), [14, 6, 4]);
  }
  assert.deepEqual(source, original);
});

test("a matched saved body keeps its point scale, ball size and drawing switches", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.scales = {points: 100, balls: 100};
  source.clothing.garments.hat.scales = [1, 1.25, 10];
  const before = structuredClone(source);
  const cacheText = "[Little one]\nAB.lnz\n[Default Scales]\n80\n125\n[Draw Small Balls]\n1\n[Draw Linez Before Ballz]\n1\n";
  const saved = savedBabyLayout(fullBaby({cacheText})).materials;
  const view = houseAppearance(source, "AB", saved);
  assert.deepEqual(view.scales, {points: 80, balls: 125});
  assert.equal(view.drawSmallBalls, true);
  assert.equal(view.drawLinesBeforeBalls, true);
  assert.deepEqual(view.clothing.garments.hat.scales, [1.25, 1, 10]);
  assert.deepEqual(source, before);
});

test("an imported accessory fits its wearer in play, on a press and in a new portrait", () => {
  const cacheText = "[Little one]\r\nAB.lnz\r\n[Adjust Clothing]\r\nHat 2, -4, +2 1.5 ; brim\r\n" +
    "NoseThing 0 0 0 .5\r\nTail 3 0 2 1\r\n";
  const bytes = fullBaby({cacheText, dependent: true, ancestry: true}), before = bytes.slice();
  const {materials} = savedBabyLayout(bytes);
  const source = portraitHouse();
  source.origin = [0, 0];
  source.appearances.forms.AB.garmentSizes = {0: 24};
  const hat = {kind: 8, parent: 0, head: true, scales: [1, 1, 12], balls: [], paintBalls: [], lines: [],
    added: [[0, -10, 0, 0, 58, 53, 0, -1, -1], [10, -25, -5, 10, 83, 53, 0, -1, -1]]};
  Object.assign(source.clothing.garments, {Hat: hat, Cap: hat, Glasses: {...hat, kind: 12},
    Bow: {...hat, kind: 10}, Wings: {...hat, kind: 17}});
  const untouched = structuredClone(source);
  const view = houseAppearance(source, "AB", materials), plain = houseAppearance(source, "AB");
  const clothes = createWardrobe(view.clothing, view.balls.length);
  assert.equal(clothes.put("Hat"), true);
  const fitted = dressedForm(view, clothes.state().worn);
  // At this parent size the normal multiplier is one. Scale first, round halves
  // away from zero, then add the shift to both the anchor and the visible ball.
  assert.deepEqual(fitted.attached[6], [0, 2, -19, 2]);
  assert.deepEqual(fitted.attached[7], [0, 17, -42, -6]);
  assert.equal(fitted.balls[7].diameter, 15);
  const hits = JSON.parse(liveFrameAttributes(fitted, 1123)["data-hit-balls"]);
  const hit = hits.find(([index]) => index === 7);
  assert.deepEqual(hit, [7, 0, -42, 7]);
  // Turn the parent a quarter turn in XZ. The saved translation turns with
  // the hat, so the X coordinate now includes the adjusted Z offset.
  const turning = structuredClone(fitted);
  turning.frames[1123].frame[0][4] = 64;
  const turned = JSON.parse(liveFrameAttributes(turning, 1123)["data-hit-balls"]);
  assert.deepEqual(turned.find(([index]) => index === 7), [7, -23, -42, 7]);
  assert.equal(clothes.take(hit[0], false), "Hat");
  assert.deepEqual(garmentModel(view, "Hat"), garmentModel(plain, "Hat"));
  assert.equal(clothes.put("Cap"), true);
  assert.deepEqual(dressedForm(view, clothes.state().worn).attached, fitted.attached);
  const ordinary = form => drawBabyFrame(dressedForm(form, ["Glasses", "Top"]), 1123).data;
  assert.deepEqual(ordinary(view), ordinary(plain));
  const extras = dressedForm(view, ["Bow", "Wings"]);
  assert.deepEqual([extras.balls[7].diameter, extras.attached[9]], [5, [0, 13, -25, -3]]);
  const options = {appearance: "AB", seed: 20, outfit: {worn: ["Hat"]}};
  const picture = babyHeadshot(source, {...options, materials});
  assert.ok(picture.subarray(1064).includes(83));
  assert.notDeepEqual(picture, babyHeadshot(source, options));
  assert.deepEqual(source, untouched);
  assert.deepEqual(bytes, before);
});

test("unsafe or mismatched clothing adjustments keep the normal fit and leave other settings usable", () => {
  const source = house();
  source.clothing.garments.hat.kind = 8;
  function read(rows, name = "AB", matchingCaches = true) {
    const cacheText = (name ? "[Little one]\n" + name + ".lnz\n" : "") +
      "[256 Eyelid Color]\n43\n[Adjust Clothing]\n" + rows + "\n";
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials);
  }
  const valid = "Hat -96 0 96 1.25";
  assert.deepEqual(read(valid).clothing.garments.hat.adjustment, [-96, 0, 96, 1.25]);
  for (const view of [read(valid, "AG"), read(valid, ""), read(valid, "AB", false)]) {
    assert.equal(view.clothing.garments.hat.adjustment, undefined);
  }
  for (const bad of ["hat 0 0 0 1", "Hat 0 0 0 1", "Tail 0 0 0 0", "Glasses 0 97 0 1", "Tail -97 0 0 1",
    "Tail 1.5 0 0 1", "Tail 0 0 0 .49", "Tail 0 0 0 1.51", "Tail 0 0 0 Infinity", "Tail 0 0 0 1 2",
    "Tail 0 0 0", "Tail 0,,0 0 1", "Unknown 0 0 0 1", "[Adjust Clothing]\nHat 1 2 3 1"]) {
    const view = read(valid + "\n" + bad);
    assert.equal(view.clothing.garments.hat.adjustment, undefined, bad);
    assert.equal(view.lidColors.upper, source.palette[43]);
  }
});

test("one malformed display setting keeps its stock value without discarding other sections", () => {
  const source = house();
  function read(rows, name = "AB", matchingCaches = true) {
    const cacheText = ["[Little one]", name + ".lnz", "[256 Eyelid Color]", "43", rows, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials);
  }
  const valid = "[Default Scales]\n90\n110\n[Draw Small Balls]\n1";
  assert.deepEqual(read(valid, "AG").scales, source.scales);
  assert.equal(read(valid, "AB", false).drawSmallBalls, false);
  for (const bad of ["0\n100", "-80\n75", "101", "100 100", "100\n100\n100", "100\n999999", "50\nx",
    "90\n120\n[Default Scales]\n70\n98", "[Default Scales]\n100\n100"]) {
    const view = read("[Default Scales]\n" + bad + "\n[Draw Linez Before Ballz]\n1");
    assert.deepEqual(view.scales, source.scales, bad);
    assert.equal(view.drawLinesBeforeBalls, true);
    assert.equal(view.lidColors.upper, source.palette[43]);
  }
  const view = read(valid + "\n[Draw Small Balls]\n1\n[Draw Linez Before Ballz]\n2");
  assert.deepEqual(view.scales, {points: 90, balls: 110});
  assert.equal(view.drawSmallBalls, false);
  assert.equal(view.drawLinesBeforeBalls, false);
});

test("an unsafe or mismatched weight table keeps the stock changes without dropping other saved colors", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.thinFat = [[0, -8, 24], [1, 0, 25]];
  function read(rows, name = "AB", matchingCaches = true) {
    const cacheText = ["[Little one]", name + ".lnz", "[256 Eyelid Color]", "88", "[Thin/Fat]", rows, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials);
  }
  const valid = "0 -3 10";
  assert.deepEqual(read(valid).thinFat, [[0, -3, 10]]);
  assert.deepEqual(read(valid, "AG").thinFat, form.thinFat);
  assert.deepEqual(read(valid, "AB", false).thinFat, form.thinFat);
  for (const bad of ["1 ? 1", "1 1", "1 1 2 3", "-1 2 3", "2 1 2", "645 2 3", "1 -33 0", "1 0 33",
    "1 999999 1", "0 0 0", "[Thin/Fat]\n1 0 1", "[Ballz Info]\n30 -1 0 0 -1 0 0 -1"]) {
    const view = read(valid + "\n" + bad);
    assert.deepEqual(view.thinFat, form.thinFat, bad);
    assert.equal(view.lidColors.upper, source.palette[88]);
  }
});

test("a saved weight change on an added ball requires the same attachment", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.attached = {2: [1, 0, 10, 0]};
  form.balls.push(ball(6, 30));
  form.addedGroups.push(0);
  function read(parent) {
    const cacheText = "[Little one]\nAB.lnz\n[Add Ball]\n" + parent +
      " 0 10 0 30 -1 0 0 0 -1 6 0 0 -1 -1\n[Thin/Fat]\n0 -1 2\n2 -2 3\n";
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  }
  assert.deepEqual(read(1).thinFat, [[0, -1, 2], [2, -2, 3]]);
  assert.equal(read(0).thinFat, undefined);
});

test("saved omissions hide details without changing the pose, stock form or other saves", () => {
  const source = house(), choice = source.appearances.forms.AB;
  choice.headBall = 0;
  choice.form.balls.push(ball(8, 15), {...ball(6, 42), shown: false});
  choice.form.attached = {2: [1, 0, 15, 0], 3: [1, 0, 20, 0]};
  choice.form.addedGroups = [0, 0];
  function read(rows, {parent = 1, name = "AB", matchingCaches = true} = {}) {
    const cacheText = ["[Little one]", name + ".lnz", "[Add Ball]",
      parent + " 0 15 0 15 -1 0 0 0 -1 8 0 0 -1", "1 0 20 0 42 -1 0 0 0 -1 6 0 0 -1",
      "[Omissions]", rows, "[256 Eyelid Color]", "43", ""].join("\n");
    const bytes = fullBaby({cacheText, matchingCaches});
    return houseAppearance(source, "AB", savedBabyLayout(bytes).materials);
  }
  const stock = structuredClone(source);
  const shown = view => view.balls.map(b => b.shown);
  const original = houseAppearance(source, "AB");
  const hidden = read("2 ; hair");
  assert.deepEqual(shown(hidden), [true, true, false, false]);
  assert.deepEqual(hidden.attached, original.attached);
  assert.notDeepEqual(drawBabyFrame(hidden, 1).data, drawBabyFrame(original, 1).data);
  assert.deepEqual(shown(read("1\n3 tooth")), [true, false, true, false]);
  assert.deepEqual(source, stock);
  for (const options of [{parent: 0}, {name: "AG"}, {matchingCaches: false}]) {
    assert.deepEqual(shown(read("1\n2", options)), shown(original));
  }
  for (const extra of ["2", "1 2", "0", "4", "-1", "not a ball", "[Omissions]\n1"]) {
    const view = read("2\n" + extra);
    assert.deepEqual(shown(view), shown(original), extra);
    assert.equal(view.lidColors.upper, source.palette[43]);
  }
});

test("paired caches draw the saved lines and lashes on the selected face", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  const at = (x, y, z) => [x, y, z, 0, 0, 0];
  source.frames = {1: {frame: [at(-14, 0, 12), at(-14, 0, 11), at(14, 0, 10), at(14, 0, 9),
                              at(14, -32, 4), at(-14, -32, 3)]}};
  source.appearances.positions = {};
  Object.assign(form, {baseBallCount: 6, eyes: [{eye: 0, iris: 1}, {eye: 2, iris: 3}],
    balls: [ball(20, 40), ball(4, 200), ball(20, 40), ball(4, 200), ball(10, 60), ball(10, 60)]});
  const before = structuredClone(source);
  const cacheText = ["[Little one]", "AB.lnz", "[Linez]", "4 5 0 9 0 255 80 100 -2 2",
    "[Eyelash Info]", "4, 6, 5, -1", "16", "50", "8", "4 -1", "5 -1", ""].join("\n");
  const saved = houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  assert.deepEqual(saved.lines, [{start: 4, end: 5, fuzz: 0, fill: 7, left: 244, right: 245,
    startWidth: 80, endWidth: 100, outline: 0, mode: 2}]);
  assert.deepEqual(saved.eyelashes, {lengths: [4, 6, 5], angle: 16, spacing: 50, color: 8, brows: [[4], [5]]});
  const lids = {leftClosure: 25, rightClosure: 25, leftSlant: 0, rightSlant: 0};
  const {data} = drawBabyFrame({...saved, lids}, 1);
  for (const color of [7, 8]) assert.ok(data.some((value, i) => i % 4 === 0 && value === color));
  assert.deepEqual(source, before);
});

test("paired caches replace a mouth face in the live drawing and respect hidden corners", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  const at = (x, y) => [x, y, 0, 0, 0, 0];
  source.frames = {1: {frame: [at(-10, -10), at(10, -10), at(10, 10), at(-10, 10)]}};
  source.appearances.positions = {};
  form.baseBallCount = 4;
  form.balls = Array.from({length: 4}, () => ball(4, 40));
  form.polygons = [{vertices: [0, 1, 2, 3], fill: 49}];
  const before = structuredClone(source);
  function read(rows, matchingCaches = true) {
    const cacheText = ["[Little one]", "AB.lnz", "[Polygons]", rows, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials);
  }
  function middle(model) {
    const {data, width, bounds: [left, top]} = drawBabyFrame(model, 1);
    return data[4 * (-top * width - left)];
  }
  const face = "0 1 2 3 212 212 212 0 -1 -1";
  assert.equal(middle(read(face)), 212);
  assert.equal(middle(read("0, 1, 2, 3, 8, -1, -1, 0, -1")), 248);
  assert.equal(middle(read(face, false)), 49);
  assert.equal(middle(houseAppearance(source, "AB")), 49);
  const hidden = drawBabyFrame(read(face + "\n[Omissions]\n3"), 1);
  assert.ok(!hidden.data.some((v, i) => i % 4 === 0 && v === 212));
  assert.deepEqual(source, before);
});

test("a bad mouth list keeps the whole stock mouth and leaves other saved details intact", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.polygons = [{vertices: [0, 0, 1, 1], fill: 49}];
  const row = "0 1 1 0 47 -1 -1 0 -1";
  for (const bad of ["bad", row + " -1 0", row + " 2", row.replace("47", "256"), row.replace("47 -1", "47 256"),
    row.replace("0 -1", "9 -1"), row.slice(0, -2) + "0", "2" + row.slice(1), "-1" + row.slice(1),
    "[Polygons]\n" + row, (row + "\n").repeat(645)]) {
    const cacheText = ["[Little one]", "AB.lnz", "[Polygons]", row, bad, "[256 Eyelid Color]", "31", ""].join("\n");
    const saved = houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
    assert.deepEqual(saved.polygons, form.polygons);
    assert.equal(saved.lidColors.upper, source.palette[31]);
  }
});

test("a malformed section keeps just that part of the selected face", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.eyelashes = {lengths: [2, 3], angle: 10, spacing: 40, color: 60, brows: [[0], [1]]};
  const row = "0 1 0 -1 -1 -1 100 100 -2 3";
  const lashes = "4 6 -1\n15\n50\n18\n0 -1\n1 -1";
  function read(lines, eyes, matchingCaches = true, name = "AB") {
    const cacheText = ["[Little one]", name + ".lnz", "[Linez]", lines, "[Eyelash Info]", eyes, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText, matchingCaches})).materials);
  }
  const stock = houseAppearance(source, "AB");
  assert.deepEqual(read(row, lashes, false), stock);
  assert.deepEqual(read(row, lashes, true, "AG"), stock);
  for (const bad of ["<bad>", "0 1 2", "2" + row.slice(1), row + " 4", row.replace("100", "999999"),
    row.replace("-1", "256"), row.slice(0, -1) + "4", "[Linez]\n" + row, (row + "\n").repeat(645)]) {
    const saved = read(row + "\n" + bad, lashes);
    assert.deepEqual(saved.lines, stock.lines);
    assert.equal(saved.eyelashes.color, 18);
  }
  for (const bad of ["4 -1", "4 ".repeat(31) + "-1", "5 5 -1\n5", "5 x -1"]) {
    assert.deepEqual(read(row, lashes.replace("4 6 -1", bad)).eyelashes, stock.eyelashes);
  }
  for (const bad of [lashes.replace("15", "65"), lashes.replace("50", "999999"), lashes.replace("18", "256"),
    lashes.replace("0 -1", "2 -1"), lashes + "\n1", "[Eyelash Info]\n" + lashes]) {
    const saved = read(row, bad);
    assert.deepEqual(saved.eyelashes, stock.eyelashes);
    assert.equal(saved.lines[0].mode, 3);
    assert.equal(saved.lines[0].outline, -1);
  }
  assert.equal(read(row, lashes.replace("18", "-1")).eyelashes, null);
});

test("saved color changes follow the marked balls, connecting lines, paint groups and eyelids", () => {
  const source = house(), choice = source.appearances.forms.AB;
  choice.headBall = 0;
  choice.sizeDifferences = [0, 0];
  choice.form.lines = [68, -1, -2].map(fill => ({start: 0, end: 1, fill}));
  source.appearances.textureNames = ["B_BLOND1"];
  source.appearances.textures = ["hair"];
  const before = structuredClone(source);
  const cacheText = ["B_Blond1.bmp 0", "[Little one]", "AB.LNZ", "[Ballz Info]", "61 0 -1 0 1 0 8 0", "8 255 -1 0 1 0 8 -1",
    "[256 Eyelid Color]", "9", "[Linez]", ...[71, -1, -2].map(fill => "0 1 0 " + fill + " -1 -1 100 100 -1 1"),
    "[Paint Ballz]", "1 20 0 1 0 9 -1 0 -1 14 -1",
    ...Array(17).fill("0 -8 0 0 1 226 -1 0 -1 -1 -1"), ""].join("\n");
  function shown(active, legacy, fill = 0, lid = 8, matchingCaches = true) {
    const bytes = fullBaby({cacheText, code: "", dependent: true, matchingCaches, editBody(body) {
      const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
      const at = 0xe10 - 0x435;
      body.set([active, legacy], at);
      view.setInt32(at + 2, lid, true);
      body[at + 10] = 1;
      const groups = at + 10 + 645 + 4;
      body.fill(255, groups, groups + 15 * 4);
      view.setInt32(groups + 14 * 4, 9, true);
      view.setInt32(groups + 15 * 4 + 4, fill, true);
      return body;
    }});
    const layout = savedBabyLayout(bytes);
    return houseAppearance(source, savedBabyAppearance(bytes, layout), layout.materials);
  }
  const changed = shown(1, 0);
  assert.deepEqual(changed.balls.map(b => [b.fill, b.outlineColor, b.texture]), [[0, 244, null], [248, 245, null]]);
  assert.deepEqual(changed.lines.map(line => line.fill), [-2, -1, -2]);
  assert.deepEqual(changed.lidColors, {skin: source.palette[0], upper: source.palette[8], left: 3});
  assert.equal(changed.paintBalls[0].fill, 9);
  assert.equal(changed.spots[0].fill, 226);
  const original = shown(0, 0);
  assert.deepEqual(original.balls.map(b => [b.fill, b.texture]), [[61, 0], [248, null]]);
  assert.equal(original.lines[0].fill, 71);
  assert.equal(original.paintBalls[0].fill, 7);
  assert.equal(original.lidColors.upper, source.palette[7]);
  assert.deepEqual(shown(1, 1), original);
  // Binary overrides are separate from both text caches. Never borrow a
  // texture, outline or paint group from just one of two different forms.
  const separate = shown(1, 0, 234, 8, false);
  assert.deepEqual(separate.balls.map(b => [b.fill, b.outlineColor]), [[234, -1], [20, -1]]);
  assert.deepEqual(separate.lidColors, {skin: source.palette[234], upper: source.palette[8], left: 3});
  assert.deepEqual(separate.paintBalls, []);
  assert.deepEqual(shown(1, 1, 234, 8, false), houseAppearance(source, "AB"));
  assert.deepEqual(shown(0, 0, 234, 8, false), houseAppearance(source, "AB"));
  assert.equal(shown(1, 0, 256, -1).balls[0].fill, 61);
  assert.equal(shown(1, 0, 22, -1).lidColors.upper, source.palette[7]);
  assert.equal(shown(1, 0, 22, 999).lidColors.upper, source.palette[7]);
  assert.deepEqual(source, before);
});

test("an edited baby can uncover the active tooth without drawing its clear endpoints or the other two teeth", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  // The stock form has a hidden landing point and three tooth pairs on group 1, 2 and 3.
  form.baseBallCount = 120;
  form.balls = Array.from({length: 130}, () => ({...ball(0, 10), shown: false}));
  form.balls[112] = ball(12, 45);
  form.head = {neck: 0, balls: [112], yaw: [-32, 32], pitch: [-16, 16]};
  form.attached = {122: [4, 0, 30, -60]};
  form.addedGroups = [0, 0, 1, 0, 1, 1, 2, 2, 3, 3];
  source.frames = {1: {frame: Array.from({length: 120}, () => [0, 0, 0, 0, 0, 0])}};
  source.appearances.textureNames = ["CLEAR"];
  source.appearances.textures = [{width: 1, height: 1, pixels: "AA==", colors: Array(256).fill(-1)}];
  const rows = form.addedGroups.map((group, i) =>
    "112 60 " + (i % 2 * 24) + " 0 15 244 0 -1 0 -1 20 0 " + group + " 0 -1");
  function restored(omitted, line = true, added = rows) {
    const cacheText = ["CLEAR.bmp 0", "[Little one]", "AB.lnz", "[Add Ball]", ...added,
      "[Omissions]", ...omitted, "[Linez]", ...(line ? ["124 125 -1 15 -1 -1 100 100 1 0"] : []), ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  }
  const open = restored([120]);
  assert.deepEqual(open.head.balls, [112, 124, 125]);
  // The omission list belongs to a different hairstyle if a visible curl changed parent.
  form.balls[121] = ball(12, 45);
  form.attached[121] = [0, 0, 0, 0];
  assert.deepEqual(restored([121]).head.balls, [112]);
  form.balls[121].shown = false;
  assert.deepEqual(open.balls.slice(120).map(b => b.shown),
    [false, false, false, false, true, true, false, false, false, false]);
  assert.deepEqual(open.attached[122], form.attached[122]);
  const pixels = model => drawBabyFrame(model, 1).data.filter((value, i) => i % 4 === 3 && value).length;
  const hidden = restored([120, "124 tooth", "125 tooth"]);
  assert.equal(pixels(restored([120], false)), pixels(hidden));
  assert.ok(pixels(open) > pixels(hidden));
  for (const omissions of [[], [120, 200], [120, 120], ["not parsed"]]) {
    assert.deepEqual(restored(omissions).head.balls, [112]);
  }
  assert.equal(restored([120], true, rows.map(r => r.replace(/^112 /, "500 "))).balls[124].shown, false);
  assert.deepEqual(form.head.balls, [112]);
});

test("a saved attachment can follow either sleeve when the baby looks away and reaches", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.baseBallCount = 120;
  form.head = {neck: 81, balls: [63], yaw: [-32, 32], pitch: [-16, 16]};
  form.balls = Array.from({length: 123}, () => ball(3, 40));
  for (const index of [120, 121, 122]) form.balls[index].shown = false;
  form.addedGroups = [0, 0, 1];
  form.attached = {120: [119, 0, 0, 0], 121: [119, 0, 0, 0], 122: [4, 0, 0, 0]};
  const frame = Array.from({length: 120}, () => [10, 0, -25, 0, 0, 0]);
  frame[4][2] = 5;
  frame[95][2] = -5;
  source.frames = {1: {frame}};
  const before = structuredClone(source);
  const added = (parent, area, group = 0) => [parent, 0, 0, 0, 40, 244, 0, 0, 0, -1, 6, area, group, -1, -1].join(" ");
  function read(rows, lines = [], hidden = []) {
    const cacheText = ["[Little one]", "AB.lnz", "[Add Ball]", added(119, 0), added(119, 0), added(4, 0, 1),
      ...rows, "[Linez]", ...lines.map(pair => pair + " 0 40 -1 -1 100 100 -1 0"), "[Omissions]",
      120, 121, 122, ...hidden, ""].join("\n");
    const {materials} = savedBabyLayout(fullBaby({cacheText}));
    return houseAppearance(source, "AB", materials);
  }
  const rows = [added(48, 0), added(48, 1), added(63, 0), added(63, 8), added(63, 8), added(63, 20)];
  const styled = read(rows, ["125 48", "125 47", "47 126", "127 4", "128 48"]);
  assert.deepEqual(styled.head.balls, [63, 127, 128]);
  const {points} = projectBallModel({...styled, frame: frame.concat(Array(9).fill(frame[48])),
    armTurn: [64, 0, 0], torsoTurn: [64, 0, 0]});
  assert.deepEqual(points[123], points[48]);
  assert.deepEqual(points[124], points[5]);
  assert.deepEqual(points[125], points[48]);
  assert.deepEqual(points[126], points[47]);
  assert.notDeepEqual(points[125], points[126]);
  assert.deepEqual(read(rows, ["125 48"], [48]).head.balls, [63, 125, 126, 127, 128]);
  assert.deepEqual(read(rows, ["125 126", "126 48"]).head.balls, [63, 125, 127, 128]);
  assert.deepEqual(read(rows, ["125 48", "126 125"]).head.balls, [63, 127, 128]);
  assert.equal(read([added(48, 21)]).balls.length, 123);
  assert.deepEqual(source, before);
});

test("a curl can follow an omitted ball's changing radius and keep later curls in place", () => {
  const source = house();
  source.frames[2] = {frame: source.frames[1].frame};
  const cacheText = ["[Little one]", "AB.lnz", "[Omissions]", "0", "[Add Ball]",
    ...[-3, 100, 0, -9].map(delta => `1 0 -24 0 41 244 0 0 0 -1 ${delta} 8 0 -1 0`),
    "1 0 64 0 44 244 0 0 0 -1 8 8 0 -1 -1", ""].join("\n");
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  const styled = houseAppearance(source, "AB", materials);
  for (const [frame, size] of [[1, 8], [2, 7]]) {
    const drawing = drawBabyFrame(styled, frame);
    const hits = Object.fromEntries(drawing.balls.map(([index, , , radius]) => [index, radius]));
    assert.equal(hits[0], undefined);
    assert.deepEqual([hits[2], hits[3], hits[4], hits[5], hits[6]], [size - 3, 64, size, undefined, 4]);
    const balls = styled.balls.map((ball, i) => i >= 2 && i <= 5 ?
      {...ball, sizeReference: undefined, diameter: 2 * (size + ball.diameter)} : ball);
    assert.deepEqual(drawing.data, drawBabyFrame({...styled, balls}, frame).data);
  }
  // The radius of a hidden base ball is still unclamped when the offset is added.
  const large = {...styled, balls: styled.balls.with(0, ball(132, 80))};
  assert.equal(drawBabyFrame(large, 2).balls.find(([i]) => i === 2)[3], 63);
});

test("extra saved curls move with the head and their lines stay on the selected baby", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.head = {neck: 0, balls: [1], yaw: [-32, 32], pitch: [-16, 16]};
  form.balls.push({...ball(1, 40), shown: false}, ball(9, 21));
  form.addedGroups = [4, 0];
  form.attached = {2: [1, 2, 1, 0], 3: [1, 0, -20, 0]};
  const before = structuredClone(source);
  const tear = "1 3 5 0 108 244 0 0 0 -1 5 8 4 -1 -1";
  const curl = "1 4 -15 0 41 244 0 1 0 -1 11 8 0 -1 -1";
  const extra = "1 6 -28 0 44 244 0 2 0 -1 8 0 0 -1 -1";
  function read(rows, name = "AB") {
    const cacheText = ["[Little one]", name + ".lnz", "[Add Ball]", ...rows,
      "[Linez]", "3 4 0 41 -1 -1 90 100 -1 0", "[Thin/Fat]", "4 0 1", ""].join("\n");
    const {materials} = savedBabyLayout(fullBaby({cacheText}));
    return houseAppearance(source, "AB", materials);
  }
  const styled = read([tear, curl, extra]);
  // The existing curl names area 8 and the new one inherits it from its parent.
  assert.deepEqual(styled.head.balls, [1, 3, 4]);
  assert.deepEqual(read([tear, curl.replace("11 8 0", "11 1 0"), extra]).head.balls, [1, 4]);
  assert.deepEqual(styled.attached[2], form.attached[2]);
  assert.deepEqual(styled.attached[3], [1, 4, -15, 0]);
  assert.deepEqual(styled.attached[4], [1, 6, -28, 0]);
  assert.deepEqual(styled.addedGroups, [4, 0, 0]);
  assert.deepEqual(styled.balls[4], {...ball(8, 44), fuzz: 2, outlineColor: 244});
  assert.equal(styled.lines[0].end, 4);
  assert.deepEqual(styled.thinFat, [[4, 0, 1]]);
  assert.notDeepEqual(drawBabyFrame(styled, 1).data, drawBabyFrame(houseAppearance(source, "AB"), 1).data);
  // Area 2 pulls the connected curl out of the head area as well.
  assert.deepEqual(read([tear, curl, extra.replace("8 0 0", "8 2 0")]).head.balls, [1]);
  assert.deepEqual(read([tear, curl, extra.replace(/^1 /, "0 ").replace("8 0 0", "8 8 0")]).head.balls, [1, 3, 4]);
  for (const bad of [extra.replace(/^1 /, "4 "), extra.replace("0 0 -1 -1", "0 4 -1 -1"),
    extra.replace("6 -28", "6 -9000"), extra.replace("8 0 0", "121 0 0"),
    extra.replace(/-1$/, "2"), extra.replace(/-1$/, "-2"), extra.replace("-1 -1", "2 -1")]) {
    const skipped = read([tear, curl, extra, bad]);
    assert.equal(skipped.balls.length, 4);
    assert.deepEqual(skipped.lines, []);
  }
  assert.equal(read([tear, curl, extra], "WG").balls.length, 4);
  assert.equal(read([tear, curl.replace(/^1 /, "0 "), extra]).balls.length, 4);
  assert.equal(read([tear, curl, ...Array(524).fill(extra)]).balls.length, 4);
  assert.deepEqual(source, before);
});

test("a saved curl without a texture field keeps its number and the following attachments", () => {
  const source = portraitHouse(), before = structuredClone(source);
  const curl = "5 18 -11 -5 47 244 0 0 0 -1 12 8 0";
  function read(row) {
    const cacheText = ["[Little One]", "AB.lnz", "[Add Ball]", row, "5 28 -21 -5 44 244 0 0 0 -1 8 8 0 -1",
      "[Linez]", "6 7 0 47 -1 -1 90 100 -1 0", ""].join("\n");
    return savedBabyLayout(fullBaby({cacheText})).materials;
  }
  const materials = read(curl), explicit = read(curl + " -1 -1");
  const shown = houseAppearance(source, "AB", materials);
  assert.deepEqual(shown.attached[6], [5, 18, -11, -5]);
  assert.equal(shown.balls[6].texture, null);
  assert.equal(shown.balls[6].fill, 47);
  assert.equal(shown.lines[0].end, 7);
  assert.deepEqual(drawBabyFrame(shown, 1123).data, drawBabyFrame(houseAppearance(source, "AB", explicit), 1123).data);
  const options = {appearance: "AB", seed: 1, outfit: {worn: []}};
  const retake = babyHeadshot(source, {...options, materials});
  assert.deepEqual(retake, babyHeadshot(source, {...options, materials: explicit}));
  assert.notDeepEqual(retake, babyHeadshot(source, options));
  for (const bad of [curl.slice(0, -2), curl + " -1 -1 0", curl.replace("47", "x")]) {
    const fallback = houseAppearance(source, "AB", read(bad));
    assert.equal(fallback.balls.length, 6);
    assert.deepEqual(fallback.lines, []);
  }
  assert.deepEqual(source, before);
});

test("a missing bitmap leaves the saved curl and its paint on the right numbered balls", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  Object.assign(form, {addedGroups: [], attached: {}, textures: [], paintBalls: []});
  const cacheText = ["absent.bmp 0", "B_Blond1.bmp 0", "[Little One]", "AB.lnz", "[Add Ball]",
    "1 12 -60 2 17 244 0 1 0 -1 20 8 0 0", "1 6 -28 0 44 244 0 2 0 -1 8 0 0 1", "[Paint Ballz]",
    "2 60 -0.75 1 0 10 -1 4 -1 -1 0 0", ...Array(17).fill("1 -8 0 0 1 226 -1 0 -1 -1 -1"), ""].join("\n");
  source.appearances.textureNames = ["B_BLOND1"];
  source.appearances.textures = ["hair"];
  const shown = houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  assert.equal(shown.balls.length, 4);
  assert.deepEqual(shown.attached[2], [1, 12, -60, 2]);
  assert.deepEqual(shown.balls.slice(2).map(b => [b.fill, b.texture]), [[17, null], [44, 0]]);
  assert.deepEqual(shown.textures, ["hair"]);
  assert.equal(shown.paintBalls[0].ball, 2);
  assert.equal(shown.paintBalls[0].texture, null);
  assert.equal(shown.spots.length, 17);
  assert.equal(form.balls.length, 2);
});

test("a matching saved hairstyle keeps its offset, diameter and color without moving hidden attachments", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.balls.push({...ball(6, 30), shown: false}, ball(15, 55));
  form.addedGroups = [0, 0];
  form.attached = {2: [0, 0, 20, -140], 3: [1, 0, -65, 0]};
  source.appearances.textureNames = ["B_BLOND1"];
  const hair = {width: 1, height: 1, pixels: "AA==", colors: Array(256).fill(17)};
  source.appearances.textures = [hair];
  const before = structuredClone(source);
  const landing = "0 0 0 0 10 244 0 1 0 -1 10 0 0 -1 -1";
  const curl = "1 12 -60 2 17 244 0 1 0 -1 20 8 0 0";
  function read(...rows) {
    const cacheText = ["B_Blond1.bmp 0", "[Add Ball]", ...rows, ""].join("\n");
    return houseAppearance(source, "AB", savedBabyLayout(fullBaby({cacheText})).materials);
  }
  const saved = read(landing, curl);
  assert.deepEqual(saved.attached, {2: form.attached[2], 3: [1, 12, -60, 2]});
  assert.deepEqual(saved.balls[3], {...ball(20, 17), outlineColor: 244, texture: 0, fuzz: 1});
  assert.deepEqual(saved.balls[2], form.balls[2]);
  assert.equal(saved.textures[0], hair);
  const relative = read(landing, curl + " 1");
  assert.equal(relative.balls[3].sizeReference, 1);
  assert.equal(drawBabyFrame(relative, 1).balls.find(([i]) => i === 3)[3], 23);
  for (const row of [curl.replace("-60", "-90000"), curl.replace("20 8", "2000 8"),
    curl.replace(/^1 /, "0 "), curl.replace(/0$/, "2"), curl + " 2", curl + " -2", ""]) {
    const other = read(landing, row);
    assert.deepEqual(other.attached, form.attached);
    assert.deepEqual(other.balls, form.balls);
  }
  assert.deepEqual(source, before);
});

test("paired saves keep painted details and the order of dormant chicken pox spots", () => {
  const source = house(), {form} = source.appearances.forms.AB;
  form.paintBalls = [{ball: 1, fill: 42}];
  form.spots = Array.from({length: 17}, () => ({at: 0, ball: 0, fill: 225}));
  source.appearances.textureNames = ["B_BLOND1"];
  source.appearances.textures = ["hair"];
  const before = structuredClone(source);
  const positive = "0 60 -0.75 1 0 10 -1 4 -1 -1 0 0";
  const spot = "1 -8 0 0 1 226 -1 0 -1 -1 -1";
  const marks = Array(17).fill(spot);
  function read(rows, matchingCaches = true) {
    const cacheText = ["B_Blond1.bmp 0", "[Paint Ballz]", ...rows, ""].join("\n");
    const {materials} = savedBabyLayout(fullBaby({cacheText, matchingCaches}));
    return houseAppearance(source, "AB", materials);
  }
  const selected = read([positive, ...marks]);
  assert.deepEqual(selected.paintBalls, [{ball: 0, size: 60, direction: [-0.6, 0.8, 0], fill: 10,
    texture: 0, fuzz: 4, project: false}]);
  assert.equal(selected.textures[0], "hair");
  assert.equal(selected.spots.length, 17);
  assert.deepEqual(selected.spots[16], {at: 1, ball: 1, size: 8, direction: [0, 0, 1],
    fill: 226, texture: null, fuzz: 0, project: true});
  const centered = read([positive.replace("-0.75 1", "0 0"), ...marks]);
  assert.deepEqual(centered.paintBalls, [{ball: 0, size: 60, direction: [0, 0, 0], fill: 10,
    texture: 0, fuzz: 4, project: false}]);
  assert.deepEqual(read([positive, ...marks], false).paintBalls, form.paintBalls);
  for (const rows of [[positive, spot], [positive, ...marks, spot], [positive.replace("60", "NaN"), ...marks],
    [positive.replace("0 60", "9 60"), ...marks],
    [positive.replace("4 -1", "99 -1"), ...marks], [positive.replace(/0 0$/, "1 0"), ...marks],
    [...Array(630).fill(positive), ...marks]]) {
    const other = read(rows);
    assert.deepEqual(other.paintBalls, form.paintBalls);
    assert.deepEqual(other.spots, form.spots);
  }
  assert.deepEqual(source, before);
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
  const plain = read("unlisted", "0");
  assert.deepEqual(plain.balls, saved.balls.map(ball => ({...ball, texture: null})));
  assert.deepEqual(plain.textures, seeded.textures);
  assert.deepEqual(read("b_blond1", "0 128 128").balls, seeded.balls);
  assert.deepEqual(read("b_blond1", "-1").balls, seeded.balls);
  assert.deepEqual(read("b_blond1", "1 128 256").balls, seeded.balls);
  assert.deepEqual(source, original);
});

test("saved texture remaps use the fill of each body ball, attachment and paint mark", () => {
  const source = house();
  source.appearances.forms.AB.sizeDifferences = [0, 0];
  source.appearances.textureNames = ["B_BLOND1"];
  const colors = Array.from({length: 256}, (_, i) => i === 253 ? -1 : i);
  const samples = [0, 9, 10, 19, 229, 230, 253, 255];
  const pixels = Buffer.from(samples).toString("base64");
  source.appearances.textures = [{width: 8, height: 1, pixels, colors}];
  const original = structuredClone(source);
  const cacheText = ["B_Blond1.bmp 1", "B_Blond1.bmp 2", "B_Blond1.bmp 3", "absent.bmp 1",
    "[Little One]", "AB.lnz", "[Ballz Info]", "66 60 -1 0 0 2 8 0", "229 60 -1 0 0 0 8 1",
    "[Add Ball]", "1 12 -60 2 66 244 0 1 0 -1 20 8 0 0", "1 6 -28 0 44 244 0 2 0 -1 8 0 0 3",
    "[Paint Ballz]", "2 60 -0.75 1 0 10 -1 4 -1 -1 2 0", "1 25 1 0 0 44 -1 0 -1 -1 0",
    ...Array(17).fill("1 -8 0 0 1 226 -1 0 -1 -1 -1"), ""].join("\n");
  const {materials} = savedBabyLayout(fullBaby({cacheText}));
  assert.deepEqual(materials.textureModes, [1, 2, 3, 1]);
  const shown = houseAppearance(source, "AB", materials);
  const lookup = part => samples.map(i => shown.textures[part.texture].colors[i]);
  assert.deepEqual(lookup(shown.balls[0]), [50, 59, 62, 69, 69, 24, -1, 49]);
  assert.deepEqual(shown.textures[shown.balls[0].texture].colors.slice(10, 20),
                   [62, 63, 64, 64, 65, 66, 67, 67, 68, 69]);
  assert.deepEqual(lookup(shown.balls[1]), [220, 229, 10, 19, 229, 230, -1, 255]);
  assert.equal(shown.balls[2].texture, shown.balls[0].texture);
  assert.deepEqual([shown.balls[3].fill, shown.balls[3].texture], [44, null]);
  assert.deepEqual(lookup(shown.paintBalls[0]), [10, 19, 10, 19, 229, 230, -1, 255]);
  assert.deepEqual(lookup(shown.paintBalls[1]), [30, 39, 40, 49, 49, 4, -1, 29]);
  assert.equal(shown.spots.length, 17);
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
    assert.equal(read.lidColors.upper, source.palette[7]);
    assert.equal(read.lidColors.skin, original.lidColors.skin);
  }
  const read = apply("[Ballz Info]\n50 12 0 0 1 0 8 -1\n40 9 0 0 0 0 8 3\n[256 Eyelid Color]\n260");
  assert.equal(read.balls[0].fill, 50);
  assert.deepEqual(read.balls[1], original.balls[1]); // Local texture index 3 has no mapping here.
  assert.equal(read.lidColors.upper, original.lidColors.upper);
});

test("loading a renderer for the toys waits for storage before reading the baby", async t => {
  // A doll, Spoon or bottle imports the shared renderer before the house has chosen a baby.
  const reads = [];
  globalThis.document = new EventTarget();
  document.getElementById = id => { reads.push(id); return null; };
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

test("a fresh baby has only the weighted, known toy preferences from the two sets of genes", () => {
  const traits = newBabyTraits(() => 3).sprites; // The original drops both low bits of rand().
  assert.equal(traits.length, 39);
  const values = {6: 16, 7: 1, 11: 100, 13: 100, 15: 0, 16: 0, 17: 0, 18: 0, 19: 0, 20: 0, 23: 100,
    24: 0, 25: 100, 26: 100, 27: 0, 28: 30, 30: 0, 31: 0, 32: 0, 33: 0, 34: 100, 35: 100, 36: 80, 37: 100};
  assert.deepEqual(Object.keys(traits), Object.keys(values));
  traits.forEach((row, i) => assert.deepEqual(row, {value: values[i], range: 0, weight: 100,
    mask: i < 8, mode: i === 18 ? 0 : 1, drift: 0, rate: 0}, String(i)));
});

test("toy preferences draw from both state lists and use the ranges and levels for babies", () => {
  const make = (percent, index) => {
    let n = 0;
    return newBabyTraits(() => 4 * ([percent, index][n++ - 60] ?? 99)).sprites;
  };
  for (const [percent, states] of [[94, [4, 5, 2, 3]], [95, [7, 9, 0, 1, 8, 11]]]) {
    states.forEach((state, index) => assert.equal(make(percent, index)[6].value, 1 << state));
  }
  const traits = make(95, 1);
  assert.deepEqual([15, 17, 18, 19, 20, 24, 27, 28, 32, 33, 36, 37].map(i => traits[i].value),
                   [100, 99, 100, 96, 0, 15, 15, 47, 15, 100, 15, 0]);
  assert.equal(traits[17].range, 48);
  assert.equal(traits[18].range, 21);
  assert.equal(traits[19].range, 21);
  assert.equal(traits[20].range, 21);
});

test("fresh goal attitudes use a shared target and two ranges without shifting later toy draws", () => {
  for (const percent of [14, 15]) {
    // A draw of 99 skips the extra choices for sprite rows 39 and 40. Goal row 8
    // draws a target only below 15, then row 9 and the sprite combinations follow.
    const draws = Array(66).fill(99);
    draws.push(20, 0, 49, 1, 50, 40, 10, 47, 20, 50, 50, percent);
    if (percent < 15) draws.push(20);
    draws.push(43, 24, 0, 44, 21);
    const remaining = 8 + 10 * 3 + 3 + 2; // Sprite rows 0–17, target and mode of 18, target of 19.
    let n = 0;
    const {goals} = newBabyTraits(() => 4 * (draws[n++] ?? 99) + 3);
    assert.equal(n, draws.length + remaining);
    const expected = [[50, 0], [50, 0], [50, 0], [50, 0], [100, 24], [0, 25], [70, 28], [20, 50],
                      [percent < 15 ? 20 : 0, 33], [30, 32]];
    assert.deepEqual(goals, expected.map(([value, range]) => ({value, range, mask: false, drift: 0, rate: 0})));
  }
});

test("the two independent toy targets can inherit either value, the mean or an inclusive draw between them", () => {
  function inherit(choices) {
    // Start on row 18 after the first five numeric rows. The other chromosome
    // and the earlier allele combinations are drawn before choosing the targets.
    const draws = Array(121).fill(99);
    draws.splice(12, 9, 8, 89, 17, 90, 89, 23, 7, 6, 22);
    draws.push(...choices);
    let n = 0;
    const traits = newBabyTraits(() => 4 * draws[n++]).sprites;
    assert.equal(traits[18].range, 12);
    assert.equal(traits[19].range, 14);
    return [traits[18].value, traits[19].value];
  }
  assert.deepEqual(inherit([49, 49, 99, 0, 50]), [0, 6]);
  assert.deepEqual(inherit([0, 50, 99, 49, 49]), [100, 23]);
  assert.deepEqual(inherit([50, 25, 99, 99, 25]), [50, 14]);
  assert.deepEqual(inherit([50, 24, 67, 99, 99, 0, 17]), [67, 23]);
});

function build16BitXrgb1555Bmp(width, height, wordAt) {
  const stride = Math.ceil(width * 2 / 4) * 4;
  const offset = 54;
  const out = new Uint8Array(offset + stride * height);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.length, true);
  view.setUint32(10, offset, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 16, true);
  view.setUint32(34, stride * height, true);
  for (let y = 0; y < height; y++) {
    const rowAt = offset + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      view.setUint16(rowAt + x * 2, wordAt(x, y), true);
    }
  }
  return out;
}

test("full-age saves read the first appearance cache when the two caches diverge", () => {
  const source = house();
  const edited = [
    "[Little one]",
    "AB.lnz",
    "[256 Eyelid Color]",
    "213",
    "[Add Ball]",
    "1 4 -18 0 41 244 0 0 0 -1 12 8 0 -1 -1",
    "[Paint Ballz]",
    "0 55 0 0 0 47 -1 1 -1 -1 -1 0",
    ...Array(17).fill("1 -8 0 0 1 226 -1 0 -1 -1 -1"),
    "",
  ].join("\n");
  const unedited = [
    "[Little one]",
    "AB.lnz",
    "[256 Eyelid Color]",
    "31",
    "",
  ].join("\n").padEnd(edited.length, " ");
  const encoder = new TextEncoder();
  const firstNeedle = encoder.encode("[Texture List]\n" + edited);
  const secondNeedle = encoder.encode("[Texture List]\r\n" + edited);
  const secondReplacement = encoder.encode("[Texture List]\r\n" + unedited);
  assert.equal(secondReplacement.length, secondNeedle.length);
  function replaceSecondCache(body) {
    for (let at = 0; at + secondNeedle.length <= body.length; at++) {
      let match = true;
      for (let i = 0; i < secondNeedle.length; i++) {
        if (body[at + i] !== secondNeedle[i]) {
          match = false;
          break;
        }
      }
      if (match) {
        const copy = body.slice();
        copy.set(secondReplacement, at);
        return copy;
      }
    }
    assert.fail("Expected second appearance cache in synthetic save body");
  }
  assert.notEqual(firstNeedle.length, secondNeedle.length);

  const fullAge = fullBaby({
    brains: [99, 47, 50, 3, 4, 5, 6, 7, 100],
    cacheText: edited,
    matchingCaches: false,
    editBody: replaceSecondCache,
  });
  const growing = fullBaby({
    brains: [99, 47, 50, 3, 4, 5, 6, 7, 12],
    cacheText: edited,
    matchingCaches: false,
    editBody: replaceSecondCache,
  });

  const shown = houseAppearance(source, "AB", savedBabyLayout(fullAge).materials);
  assert.equal(shown.lidColors.upper, source.palette[213]);
  assert.equal(shown.balls.length, 3);
  assert.deepEqual(shown.attached[2], [1, 4, -18, 0]);
  assert.deepEqual(shown.paintBalls, [{
    ball: 0, size: 55, direction: [0, 0, 0], fill: 47, texture: null, fuzz: 1, project: false,
  }]);
  // Centered unprojected paintballs draw at the parent ball without throwing or culling.
  const drawn = drawBabyFrame(shown, 1);
  assert.notDeepEqual(drawn.data, drawBabyFrame({...shown, paintBalls: []}, 1).data);

  const fallback = houseAppearance(source, "AB", savedBabyLayout(growing).materials);
  assert.deepEqual(fallback, houseAppearance(source, "AB"));
});

test("hexed appearances replace seeded hair, decode 16-bit transparent tiles, draw added polygons and project raw poses", () => {
  const source = house(), choice = source.appearances.forms.AB;
  source.palette[20] = "#f80000";
  source.palette[40] = "#00f800";
  source.palette[253] = "#ff00ff";
  const seededHair = {
    balls: [ball(9, 71), ball(9, 72)],
    attached: {3: [1, 0, -20, 0], 4: [1, 8, -20, 0]},
    groups: [0, 0],
    head: [3, 4],
    lines: [{start: 3, end: 4, fill: 71, left: -1, right: -1, startWidth: 90, endWidth: 90, outline: -1, fuzz: 0}],
  };
  // Master slot 2 is a hidden group-1 landing anchor. LNZ editors often write group 0 on that row.
  choice.form.balls.push({...ball(2, 82), shown: false});
  choice.form.addedGroups = [1];
  choice.form.attached = {2: [0, 0, 4, 0]};
  choice.form.head = {neck: 0, balls: [1]};
  choice.form.textures = [];
  choice.form.paintBalls = [];
  choice.form.lines = [{start: 0, end: 1, fill: 80, left: -1, right: -1, startWidth: 100, endWidth: 100, outline: -1, fuzz: 0}];
  choice.details = {
    start: 3,
    lineAt: 1,
    lineCount: 0,
    fills: [],
    hair: [0, [seededHair]],
    paints: [],
    textures: [],
  };
  // Attach raw pose metadata so more than 5 [Move] rows and custom [Project Ball] rows modify frames directly.
  const rawFrame = {
    positions: Int16Array.from([0, 0, 0, 6, 0, 10]),
    rotations: Int8Array.from([0, 0, 0, 0, 0, 0]),
  };
  source.appearances[RAW_POSE_SOURCE] = {
    directory: {frameCount: 4},
    defaultMoves: [],
    defaultProjections: [],
    branchProjections: [null],
    readRawFrame: () => rawFrame,
    cuPositions: () => Int16Array.from([0, 0, 0, 0, 0, 0]),
  };

  // 16-bit XRGB1555 curl tile: 0x7c1f (#ff00ff) maps to transparent index 253, 0x7c00 (#f80000) maps to index 20.
  const curlBmp = build16BitXrgb1555Bmp(4, 4, (x, y) => (x === 0 || y === 0 ? 0x7c1f : 0x7c00));
  const decodedCurl = decodeBabyzTextureBitmap(curlBmp, source.palette);
  assert.equal(decodedCurl.pixels[0], 253);
  assert.ok([...decodedCurl.pixels].includes(20));
  source.customTextures = new Map([["CURL_TILE", curlBmp]]);

  const addedRows = [
    "0 0 4 0 82 244 0 0 0 -1 2 0 0 -1 -1",
    ...Array.from({length: 66}, (_, i) => `1 ${-300 + i * 8} -18 0 40 244 0 1 0 -1 12 8 0 0 -1`),
    "1 -18 -24 0 40 244 0 0 0 -1 10 8 0 -1 -1",
    "1 18 -24 0 40 244 0 0 0 -1 10 8 0 -1 -1",
    "1 18 12 0 40 244 0 0 0 -1 10 8 0 -1 -1",
    "1 -18 12 0 40 244 0 0 0 -1 10 8 0 -1 -1",
  ];
  const moveRows = Array.from({length: 7}, () => "1 2 0 0");
  const cacheText = [
    "\\Resource\\Babyz\\curl_tile.bmp 0 16 16",
    "[Little one]",
    "AB.lnz",
    "[Omissions]",
    "2",
    "[Add Ball]",
    ...addedRows,
    "[Polygons]",
    "69 70 71 72 40 20 20 0 0 0",
    "[Move]",
    ...moveRows,
    "[Project Ball]",
    "0 1 100",
    "0 1 100",
    "0 1 100",
    "",
  ].join("\n");
  const save = fullBaby({
    brains: [99, 47, 50, 3, 4, 5, 6, 7, 100],
    cacheText,
    matchingCaches: false,
  });
  const styled = houseAppearance(source, "AB", savedBabyLayout(save).materials, 20);
  // Seeded hairstyle lines were stripped and replaced by the 71 saved attachments while hidden anchor 2 stayed hidden.
  assert.equal(styled.balls.length, 2 + addedRows.length);
  assert.equal(styled.balls[2].shown, false);
  assert.equal(styled.addedGroups[0], 1);
  assert.deepEqual(styled.lines, choice.form.lines);
  assert.equal(styled.textures.length, 1);
  assert.equal(styled.textures[0].surfaceWidth, 16);
  assert.equal(styled.textures[0].surfaceHeight, 16);
  assert.equal(styled.textures[0].colors[253], -1);
  assert.deepEqual(styled.polygons, [{
    vertices: [69, 70, 71, 72],
    fill: 40,
    left: 20,
    right: 20,
    texture: 0,
    outline: 0,
  }]);
  // Seven [Move] rows (+14 on X) modified ball 1's raw position from 6 to 20.
  drawBabyFrame(styled, 1, null, 0, null, "2:3");
  assert.deepEqual(styled.frames[1].frame[1].slice(0, 3), [20, 0, 10]);
});
