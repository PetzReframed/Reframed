import assert from "node:assert/strict";
import test from "node:test";
import {gameBitmap, gamePalette} from "../../web/babyz/local-files-plan.mjs";
import {babyHeadshot, drawBabyFrame, houseHeadshot} from "../../web/babyz/live-models.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {fullBaby, portraitHouse as house} from "./kept-baby-fixture.mjs";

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

test("a retake uses the saved pose and separate eyelids only for the matching baby", () => {
  const model = house();
  model.frames[92] = {frame: model.frames[1123].frame};
  const stock = babyHeadshot(model, {appearance: "AB"});
  const read = (pose, name = "AB") => {
    const cacheText = "[Little one]\n" + name + ".lnz\n[Head Shot]\n" + pose + "\n";
    return savedBabyLayout(fullBaby({cacheText})).materials;
  };
  const picture = (pose, name) => babyHeadshot(model, {appearance: "AB", materials: read(pose, name)});
  const rows = "92\tframe number\n12\n-7\n2\n-11\n-10\n8\n84, 22\tR / L eyelid height\n9, -20\n3, -1\t(X, Y) eye target";
  const pose = read(rows).headShot;
  assert.deepEqual(pose, {number: 92, yaw: 12, roll: -7, tilt: 2, head: [-11, -10, 8],
    lids: {rightClosure: 84, leftClosure: 22, rightSlant: 9, leftSlant: -20}, iris: [3, -1]});
  const actual = picture(rows);
  assert.ok(actual && !Buffer.from(actual).equals(stock));
  for (const change of ["22, 84", "84, 100", "84, 35"]) {
    assert.ok(!Buffer.from(picture(rows.replace("84, 22", change))).equals(actual));
  }
  assert.ok(!Buffer.from(picture(rows.replace("3, -1", "-2, 1"))).equals(actual));
  for (const bad of [rows + "\n1", rows + "\n[Head Shot]\n" + rows, rows.replace("84, 22", "-1, 22"),
      rows.replace("84, 22", "84, 200"), rows.replace("84, 22", "84"), rows.replace("92", "-1"),
      rows.replace("-7", "900"), rows.replace("-10", "bad")]) {
    assert.equal(read(bad).headShot, undefined);
  }
  assert.deepEqual(picture(rows, "AG"), stock);
  assert.deepEqual(picture(rows.replace("92", "93")), stock);
  assert.deepEqual(babyHeadshot(model, {appearance: "AB"}), stock);
});

test("a saved portrait wraps body and head angles without changing the eye targets or the save", () => {
  const model = house();
  const read = (angles, target = "3, -1") => {
    const cacheText = ["[Little one]", "AB.lnz", "[Head Shot]", 1123, ...angles, "84, 22", "9, -20", target, ""].join("\n");
    const save = fullBaby({cacheText}), original = save.slice();
    const {materials} = savedBabyLayout(save);
    assert.deepEqual(save, original);
    return materials;
  };
  const signed = read([-43, 7, -2, 43, -10, 8]);
  const wrapped = read([213, -249, 254, -213, 246, -248]);
  assert.deepEqual(wrapped.headShot, signed.headShot);
  const picture = materials => babyHeadshot(model, {appearance: "AB", materials});
  const expected = picture(signed);
  assert.ok(expected);
  assert.deepEqual(picture(wrapped), expected);
  assert.deepEqual(read([256, -256, 128, -128, 256, -256], "213, -246").headShot,
    {...signed.headShot, yaw: 0, roll: 0, tilt: 128, head: [-128, 0, 0], iris: [213, -246]});
  assert.equal(read([257, 0, 0, 0, 0, 0]).headShot, undefined);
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
