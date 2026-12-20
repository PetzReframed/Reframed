// Two forms share base records. Only the second projects the head and moves it in a face layer.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBabyFrame, houseAppearance, liveFrameAttributes} from "../../web/babyz/live-models.mjs";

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
