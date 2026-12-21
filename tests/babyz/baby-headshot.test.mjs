import assert from "node:assert/strict";
import test from "node:test";
import {gameBitmap, gamePalette} from "../../web/babyz/local-files-plan.mjs";
import {babyHeadshot, drawBabyFrame, houseHeadshot} from "../../web/babyz/live-models.mjs";

// Two eyes, their irises and an independently sized and dressed body. Pack the pose as #baby-live does.
function house() {
  const palette = Array.from({length: 256}, (_, i) => "#" + i.toString(16).padStart(2, "0").repeat(3));
  palette[17] = "#0a41bc";
  const ball = (diameter, fill, extra) => ({diameter, fill, shown: true, outline: -1, outlineColor: -1,
                                           fuzz: 0, texture: null, ...extra});
  const eye = () => ball(24, 40), iris = () => ball(12, 200, {outline: 3, outlineColor: 125});
  const form = {
    baseBallCount: 6, roll: 0, scales: {points: 256, balls: 256}, outline: true,
    drawSmallBalls: false, drawLinesBeforeBalls: false,
    balls: [eye(), iris(), eye(), iris(), ball(1, 30, {shown: false}), ball(24, 60)],
    eyes: [{eye: 0, iris: 1}, {eye: 2, iris: 3}], head: {neck: 4, balls: [0, 1, 2, 3]},
    attached: {}, addedGroups: [], tears: [], lines: [], textures: [], paintBalls: [], polygons: [],
    thinFat: [[5, -6, 12]],
    spots: [{ball: 5, at: 0, size: 40, direction: [0, 0, -1], project: false, fill: 110, fuzz: 0, texture: null}],
  };
  const lids = {skin: palette[55], upper: palette[75], left: 2};
  const points = [[-17, 0, 0], [-17, 0, -1], [16, 0, 0], [16, 0, -1], [0, 0, 0], [0, 36, 0]];
  const packed = Buffer.alloc(points.length * 9);
  points.forEach((row, i) => row.forEach((value, axis) => packed.writeInt16LE(value, i * 9 + axis * 2)));
  return {...form, palette, lidColors: lids, frames: {1123: {frame: packed.toString("base64")}},
    clothing: {worn: [], textures: [], garments: {Top: {kind: 6, balls: [[5, 80, -1, 0, -1, 0, -1]], paintBalls: []}}},
    appearances: {positions: {}, layers: {}, forms: {AB: {form, lids, headBall: 5, garmentSizes: {},
      sizeDifferences: [0, 0, 0, 0, 0, 0], variants: [[0, "fill", [5], [61, 62, 63]]]}}}};
}

test("the save portrait centres the stock head pose and clips the lids and irises to the eyes", () => {
  const model = house(), dib = babyHeadshot(model);
  assert.deepEqual(model, house());
  assert.equal(dib.length, 40 + 1024 + 200 * 150);
  const view = new DataView(dib.buffer, dib.byteOffset, dib.byteLength);
  assert.deepEqual([0, 4, 8, 16, 20].map(at => view.getUint32(at, true)), [40, 200, 150, 0, 30000]);
  assert.deepEqual([12, 14].map(at => view.getUint16(at, true)), [1, 8]);
  assert.deepEqual([...dib.slice(40 + 17 * 4, 40 + 18 * 4)], [188, 65, 10, 0]);
  const pixel = (x, y) => dib[1064 + (149 - y) * 200 + x];
  assert.equal(pixel(0, 0), 177);
  const frame = drawBabyFrame({...model, rotationYZ: -1}, 1123, null, -43, null, "", [43, 7, 0]);
  const [left, top, right, bottom] = frame.bounds;
  const dx = 100 - Math.trunc((left + right) / 2), dy = 75 - Math.trunc((top + bottom) / 2);
  const eyes = [new Set(), new Set()];
  for (let i = 0; i < frame.width * frame.height; i++) {
    const value = pixel(left + dx + i % frame.width, top + dy + Math.floor(i / frame.width));
    const which = frame.irises.findIndex(eye => eye.clip[i]);
    if (which < 0) assert.equal(value, frame.data[i * 4 + 3] ? frame.data[i * 4] : 177);
    else eyes[which].add(value);
  }
  for (const colors of eyes) assert.deepEqual(colors, new Set([40, 55, 75, 125, 200]));
});

test("an outline keeps index 244 even when the body and the camera use an earlier black", () => {
  const model = house();
  model.palette[0] = "#ffffff";
  model.palette[9] = "#000000";
  model.balls[5].fill = 9;
  const reference = babyHeadshot(model).subarray(1064);
  assert.ok(reference.includes(9) && reference.includes(244));
  model.palette[244] = model.palette[9];
  const picture = babyHeadshot(model).subarray(1064);
  assert.ok(picture.every((value, i) => value === reference[i]));
  const photo = gameBitmap(1, 1, [0, 0, 0, 255], gamePalette(model.palette));
  assert.equal(photo[1078], 9);
});

test("the house draws each baby's own variations, save materials, size, spots and clothes", () => {
  const model = house(), source = {textContent: JSON.stringify(model)};
  const nodes = {"baby-live": source, "baby-eyes": {dataset: model.lidColors}};
  const doc = {getElementById: id => nodes[id]};
  const options = {appearance: "AB", seed: 20};
  const pixels = changes => houseHeadshot(doc, {...options, ...changes}).subarray(1064);
  const count = data => data.filter(color => color === 62).length;
  const plain = pixels();
  assert.ok(count(plain) > 0);
  assert.ok(count(pixels({fatness: 100})) > count(plain));
  assert.ok(pixels({spots: "1"}).includes(110));
  const dressed = pixels({outfit: {worn: ["Top"]}, spots: "1"});
  assert.ok(dressed.includes(80));
  assert.ok(!dressed.includes(110));
  const balls = model.balls.map(ball => [ball.fill, ball.outlineColor, 0, 0, ball.outline, 0, 8, -1]);
  balls[5][0] = 90;
  const saved = pixels({materials: {balls, lid: 76}});
  assert.ok(saved.includes(90) && saved.includes(76) && !saved.includes(62));
  assert.deepEqual(pixels(), plain);
  assert.deepEqual(houseHeadshot({mainDocument: doc}), babyHeadshot(house()));
  assert.deepEqual(model, house());
});

test("missing or unsupported portrait data gives the save writer no replacement", () => {
  const model = house();
  assert.equal(houseHeadshot({getElementById: () => null}), null);
  assert.equal(babyHeadshot({...model, frames: {}}), null);
  assert.equal(babyHeadshot({...model, palette: []}), null);
  assert.equal(babyHeadshot(model, {appearance: "unknown"}), null);
  assert.equal(babyHeadshot(model, {appearance: "AB", materials: {balls: []}}), null);
  assert.equal(babyHeadshot(model, {outfit: {worn: ["unknown"]}}), null);
  model.appearances.positions[1123] = {5: [0, 1600, 0]};
  assert.equal(babyHeadshot(model, {appearance: "AB"}), null);
  model.balls[1].shown = false;
  assert.equal(babyHeadshot(model), null);
});
