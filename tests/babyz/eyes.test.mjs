// The baby's eyelids (babyz/live-drawing.md#the-eyelids): where each expression aims them, the blink and their steps
// (web/babyz/eyes.mjs). What an eye shows was read from Babyz.exe's XBallz::DrawEyeball (VA 0x48e3ba), run in an
// emulator.
import assert from "node:assert/strict";
import test from "node:test";

import {drawEye} from "../../web/babyz/ball-model-drawing.mjs";
import {createEyelids, createEyes, drawnEyes} from "../../web/babyz/eyes.mjs";
import {eyelidHeightRows} from "../../web/shared/eyelids.js";

// Draws that keep a blink three updates long and the next one 129 updates away.
const RARE = () => 99 << 2;
const steps = (eyes, count) => { for (let update = 0; update < count; update++) eyes.step(); };
const both = (closure, slant) => ({leftClosure: closure, rightClosure: closure, leftSlant: slant, rightSlant: slant});

test("a baby's lids start 30 percent closed and level, and its first update blinks", () => {
  const eyes = createEyes(RARE);
  assert.deepEqual(eyes.lids, both(30, 0));
  // The blink shuts them, and from there they step toward the normal eyes of a rested baby in the same update. The
  // fifth update opens them as they were.
  const seen = [];
  for (let update = 0; update < 5; update++) {
    eyes.step();
    seen.push(eyes.lids.rightClosure);
  }
  assert.deepEqual(seen, [83, 51, 39, 32, 32]);
  steps(eyes, 10);
  assert.deepEqual(eyes.lids, both(32, 15));
  // It blinks again 130 updates after the first blink ended, whatever it looks like.
  eyes.ask("wide");
  steps(eyes, 119);
  assert.deepEqual(eyes.lids, both(20, 26));
  steps(eyes, 1);
  assert.equal(eyes.lids.leftClosure, 83);
});

test("each expression aims both lids, the tired ones lower", () => {
  const eyes = createEyes(RARE);
  steps(eyes, 10);
  for (const [expression, tired, closure, slant] of [
    ["normal", 0, 32, 15], ["normal", 50, 46, 15], ["normal", 100, 60, 15], ["wide", 80, 20, 26], ["sad", 0, 44, 46],
    ["sad", 100, 60, 46], ["pleased", 0, 50, 20], ["pleased", 65, 56, 20], ["reset", 30, 20, 0],
    // Closed eyes keep the slant they have.
    ["closed", 0, 100, 0]]) {
    eyes.ask(expression, tired);
    steps(eyes, 9);
    assert.deepEqual(eyes.lids, both(closure, slant), `${expression} ${tired}`);
  }
  eyes.ask("sad");
  steps(eyes, 9);
  eyes.ask("closed");
  steps(eyes, 1);
  assert.deepEqual(eyes.lids, both(61, 46));
  // The mean eyes slant the other way, which takes the lids more steps.
  for (const [tired, closure] of [[0, 30], [50, 45]]) {
    const mean = createEyes(RARE);
    mean.ask("mean", tired);
    steps(mean, 30);
    assert.deepEqual(mean.lids, both(closure, -40), `mean ${tired}`);
  }
  // Asked for at once, they are there without a step.
  eyes.ask("wide", 0, true);
  assert.deepEqual(eyes.lids, both(20, 26));
});

test("a script aims one lid at a time, and no other fudger moves them", () => {
  const eyes = createEyes(RARE);
  steps(eyes, 10);
  eyes.aim(15, 60);
  eyes.aim(16, 33);
  eyes.aim(17, 5);
  eyes.aim(18, -28);
  eyes.aim(4, 100);
  steps(eyes, 12);
  assert.deepEqual(eyes.lids, {leftClosure: 33, rightClosure: 60, leftSlant: -28, rightSlant: 5});
});

test("closing the eyes leaves both scripted slants moving independently, even for immediate closure", () => {
  for (const now of [false, true]) {
    const eyes = createEyelids(), moving = createEyelids();
    for (const pair of [eyes, moving]) {
      pair.aim(17, 5);
      pair.aim(18, -28);
      pair.step();
    }
    eyes.ask("closed", 0, now);
    for (let i = 0; i < 16; i++) {
      assert.equal(eyes.lids.leftSlant, moving.lids.leftSlant);
      assert.equal(eyes.lids.rightSlant, moving.lids.rightSlant);
      if (now) assert.equal(eyes.lids.leftClosure, 100);
      eyes.step();
      moving.step();
    }
    assert.deepEqual(eyes.lids, {leftClosure: 100, rightClosure: 100, leftSlant: -28, rightSlant: 5});
  }
});

test("each blink is heard as it shuts and opens the lids, and keeps the count it is given back", () => {
  // The first blink's count of 3 becomes 20, so the lids open in the 22nd update, which draws 129 to the next blink.
  const heard = [];
  const eyes = createEyes(RARE, (blink, countdown) => {
    heard.push([blink, countdown]);
    return blink === "closed" ? 20 : countdown;
  });
  steps(eyes, 21);
  assert.deepEqual(heard, [["closed", 3]]);
  steps(eyes, 1);
  assert.deepEqual(heard, [["closed", 3], ["opened", 129]]);
  steps(eyes, 129);
  assert.equal(heard.length, 2);
  steps(eyes, 1);
  assert.deepEqual(heard.at(-1), ["closed", 3]);
});

test("an eye shows the lids and the iris the original draws", () => {
  // Each row is an eye: whether it is the second of [Eyes], its half-width, the up and the across row of the eyes'
  // basis, the baby's turn, the iris's offset, and the closure and the slant of its lid. What the original drew
  // follows: the iris, then the height and the angle of the lower lid, of the upper one and of the one at the side.
  for (const [left, half, up, across, turn, iris, closure, slant, shown, lower, upper, side] of [
    [true, 9, [58, -241, -55], [-168, 2, -190], 29, [4, -1], 30, 26, [4, -1], [2, -110], [5, -100]],
    [false, 13, [-209, 39, -141], [-147, -57, 199], -9, [-4, -4], 44, -43, [-4, -4], [5, 120], [11, 17]],
    [false, 8, [201, 14, 153], [-155, 40, 198], 54, [-3, -1], 60, 0, [-3, 1], [4, 127], [9, 2]],
    [true, 10, [28, 32, 11], [11, -44, 38], 66, [-4, -2], 30, 5, [-4, -2], [3, -112], [6, -32], [17, 64]],
    [true, 11, [-188, 65, -161], [-36, -246, -60], 100, [3, -4], 44, 46, [1, -1], [4, 117], [9, 23], [48, 64]],
    [false, 12, [21, 194, 162], [-248, 2, 25], -51, [5, 2], 30, -40, [5, 2], [3, 110], [7, 81], [3, -64]],
    [false, 10, [-89, 212, -111], [236, 95, -4], -95, [4, -2], 32, 15, [4, -2], [3, 125], [6, 6], [18, -64]]]) {
    const lids = {leftClosure: left ? closure : 1, rightClosure: left ? 1 : closure, leftSlant: left ? slant : 99,
                  rightSlant: left ? 99 : slant};
    const runs = ([height, angle]) => eyelidHeightRows(2 * half, height, angle).flatMap(
      ({start, end}, row) => end > start ? [[start - half, row - half, end - start]] : []);
    assert.deepEqual(drawnEyes({half, left, up, across, turn, iris}, lids),
                     {iris: shown, lids: {lower: runs(lower), upper: runs(upper), side: side ? runs(side) : []}});
  }
});

test("an eye's pixels are the ones the original draws", () => {
  // Three eyes of half-width 9 with an iris of half-width 6: "i" the iris, "r" its ring, "U" the upper lid and "L" the
  // lower one. The second lid pushes its iris down, and the third eye's circle cuts its iris.
  const colors = {i: "#101010", r: "#206080", U: "#d0a080", L: "#f0c0a0"};
  for (const [left, ring, up, across, turn, from, closure, slant, drawn] of [
    [true, 1, [-93, 155, 22], [174, 7, -92], 25, [0, 0], 30, 10, `
      ......UUUUU.......
      ......UUUUUUU.....
      .......UUUUUUU....
      ......rrrUUUUUU...
      .....riiiiUUUUUU..
      ....riiiiiiUUUUU..
      ....riiiiiiiUUUUU.
      ...riiiiiiiiiUUUU.
      ...riiiiiiiiirUUU.
      ...riiiiiiiiir..U.
      ....riiiiiiir.....
      ....riiiiiiir.....
      .....riiiiir...L..
      ......rrrrr.LLL...
      ..........LLLL....
      .......LLLLLL.....
      ......LLLLL.......
      ..................`],
    [false, 1, [-78, 208, -28], [101, 13, -159], 25, [-1, -2], 60, 46, `
      ......UUUUU.......
      ....UUUUUUUUU.....
      ...UUUUUUUUUUU....
      ..UUUUUUUUUUUUU...
      .UUUUUUUUUUUUUUU..
      .UUUUUUUUUUUUUUU..
      UUUUUUUUUUUUUUUUU.
      UUUUUUUUUUUUUUUUU.
      UUUUUUUUUiiir.....
      ..riiiiiiiiir.....
      ..riiiiiiiiir.....
      ...riiiiiiir......
      ...riiiiiiir......
      ..LLLLLLLLLLLLL...
      ...LLLLLLLLLLL....
      ....LLLLLLLLL.....
      ......LLLLL.......
      ..................`],
    [false, 3, [-120, 158, -25], [-115, 6, -108], 100, [-4, 1], 30, 0, `
      .......UUUU.......
      ........UUUUU.....
      .........UUUUU....
      .........UUUUUU...
      ..rrrrr...UUUUUU..
      .rrrrrrr...UUUUU..
      rrrrrrrrr...UUUUU.
      rrriiirrr....UUUU.
      rriiiiirrr...UUUU.
      rriiiiirrr....UUU.
      rriiiiirrr.....UU.
      .rriiirrr.........
      .rrrrrrrr.....LL..
      ..rrrrrr....LLL...
      ...rrrr...LLLL....
      ........LLLLL.....
      ......LLLLL.......
      ..................`]]) {
    const {iris: [x, y], lids} = drawnEyes({half: 9, left, up, across, turn, iris: from}, both(closure, slant));
    const {width, data} = drawEye(9, {x, y, radius: 6, color: colors.i, ring, ringColor: colors.r},
                                  [[colors.L, lids.lower], [colors.U, lids.upper], [colors.L, lids.side]]);
    const letters = new Map(Object.entries(colors).map(([letter, color]) => [parseInt(color.slice(1), 16), letter]));
    const shown = Array.from({length: width * width}, (_, pixel) => {
      const [red, green, blue, alpha] = data.slice(pixel * 4, pixel * 4 + 4);
      return alpha ? letters.get(red << 16 | green << 8 | blue) : ".";
    });
    assert.deepEqual(Array.from({length: width}, (_, row) => shown.slice(row * width, (row + 1) * width).join("")),
                     drawn.trim().split(/\s+/));
  }
});

test("an iris saved without an outline draws with just the fill color", () => {
  const {width, data} = drawEye(9, {x: 0, y: 0, radius: 4, color: "#123456"}, []);
  const center = (9 * width + 9) * 4;
  assert.deepEqual([...data.subarray(center, center + 4)], [18, 52, 86, 255]);
});

test("closed lids cover the whole eye, and an eye that faces the player has no lid at its side", () => {
  const eye = {half: 10, left: true, up: [0, 255, 0], across: [255, 0, 0], iris: [0, 0]};
  const circle = eyelidHeightRows(20, 20, 0).map(({start, end}, row) => [start - 10, row - 10, end - start]);
  assert.deepEqual(drawnEyes({...eye, turn: 0}, both(100, 15)).lids.upper, circle);
  for (const turn of [0, 40, -90, 120, 200]) {
    assert.deepEqual(drawnEyes({...eye, turn}, both(32, 15)).lids.side, [], `turn ${turn}`);
  }
  assert.notDeepEqual(drawnEyes({...eye, turn: 60}, both(32, 15)).lids.side, []);
  assert.notDeepEqual(drawnEyes({...eye, left: false, turn: -60}, both(32, 15)).lids.side, []);
});

test("listening for a word can bring a blink forward without closing the lids between updates", () => {
  const heard = [];
  const eyes = createEyes(RARE, (blink, countdown) => { heard.push(blink); return countdown; });
  steps(eyes, 6);
  eyes.ask("wide");
  eyes.blink();
  assert.deepEqual(heard, ["closed", "opened"]);
  eyes.step();
  assert.deepEqual(heard, ["closed", "opened", "closed"]);
});
