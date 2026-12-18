// The eyelid maths Petz 5 and Babyz share (web/shared/eyelids.js): the pixels a lid covers, the iris it pushes away,
// the blink and the step toward an expression. The lids' rows were read from Babyz.exe's XFillRotatedCircle
// (VA 0x4a288d), run in an emulator. web/petz/eyelids.js has tests of its own for what Petz 5 makes of them.
import assert from "node:assert/strict";
import test from "node:test";

import {advanceEyelidChannels, eyelidHeightRows, pushedIris, stepBlink,
        validateEyelids} from "../../web/shared/eyelids.js";

// The pixels a lid leaves on an eye as [row, first, last + 1].
const covered = (extent, height, edge) => eyelidHeightRows(extent, height, edge).flatMap(
  ({start, end}, row) => end > start ? [[row, start, end]] : []);

test("a lid covers the runs of the eye's circle that the original fills", () => {
  for (const [extent, height, edge, rows] of [
    // As high as the eye, it covers the whole circle.
    [14, 14, 0, [[0, 4, 9], [1, 2, 11], [2, 1, 12], [3, 1, 12], [4, 0, 13], [5, 0, 13], [6, 0, 13], [7, 0, 13],
                 [8, 0, 13], [9, 1, 12], [10, 1, 12], [11, 2, 11], [12, 4, 9]]],
    // Nearly level, it leaves whole rows, from the top or, turned half way round, from the bottom.
    [12, 6, 2, [[0, 3, 8], [1, 2, 9], [2, 1, 10], [3, 1, 10], [4, 0, 11]]],
    [12, 3, 130, [[9, 2, 9], [10, 3, 8]]],
    // At a slant, its edge cuts each row.
    [10, 6, 131, [[3, 0, 5], [4, 0, 9], [5, 0, 9], [6, 1, 8], [7, 1, 8], [8, 2, 7]]],
    [12, 10, 165, [[0, 3, 6], [1, 2, 7], [2, 1, 8], [3, 1, 9], [4, 0, 10], [5, 0, 10], [6, 0, 11], [7, 1, 10],
                   [8, 1, 10], [9, 2, 9], [10, 3, 8]]]]) {
    assert.deepEqual(covered(extent, height, edge), rows, `${extent} ${height} ${edge}`);
  }
  // A lid of one row or none covers nothing.
  assert.deepEqual([covered(12, 1, 0), covered(12, 0, 64)], [[], []]);
});

test("an iris moves along the lid's normal once the lid would cover its center", () => {
  // The edge of a level lid 14 pixels high lies 4 below the center of an eye of half-width 10.
  assert.deepEqual(pushedIris([2, 5], 10, 14, 0), [2, 5]);
  assert.deepEqual(pushedIris([2, 4], 10, 14, 0), [2, 4]);
  assert.deepEqual(pushedIris([2, 1], 10, 14, 0), [2, 4]);
  // A lid a quarter turn round pushes it sideways.
  assert.deepEqual(pushedIris([0, 0], 10, 14, 64), [-4, 0]);
  assert.deepEqual(pushedIris([0, 0], 10, 14, -64), [4, 0]);
});

test("a blink shuts the lids for two or three updates and opens them as they were", () => {
  const context = {shellField30: 0, asleep: false, fullness: 0, fatness: 0};
  const draws = [1 << 2, 29 << 2];
  let state = {countdown: 1, closed: false, savedClosure: 0, special: false, leftClosure: 32, rightClosure: 40};
  const seen = [];
  for (let update = 0; update < 6; update++) {
    const {state: next, transition} = stepBlink(state, context, () => draws.shift(), () => assert.fail("no sound"));
    seen.push([transition, next.leftClosure, next.rightClosure, next.countdown]);
    state = next;
  }
  // The second lid opens as far as the first was, and the next blink comes 30 to 129 updates later.
  assert.deepEqual(seen, [[null, 32, 40, 0], ["closed", 100, 100, 3], [null, 100, 100, 2], [null, 100, 100, 1],
                          [null, 100, 100, 0], ["opened", 32, 32, 59]]);
});

test("the lids close faster than they turn, and stop on their aim", () => {
  const lids = {leftClosure: 32, rightClosure: 32, leftSlant: 15, rightSlant: 15};
  const target = {leftClosure: 100, rightClosure: 32, leftSlant: 46, rightSlant: 15};
  const velocities = {leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0}, seen = [];
  for (let update = 0; update < 10; update++) {
    advanceEyelidChannels(lids, target, velocities);
    seen.push([lids.leftClosure, lids.leftSlant]);
  }
  assert.deepEqual(seen.map(([closure]) => closure), [49, 81, 93, 100, 100, 100, 100, 100, 100, 100]);
  // The slant carries its speed past the aim and comes back to it.
  assert.deepEqual(seen.map(([, slant]) => slant), [18, 24, 33, 38, 46, 50, 50, 47, 46, 46]);
  assert.deepEqual([lids.rightClosure, lids.rightSlant], [32, 15]);
  assert.throws(() => validateEyelids({...lids, leftSlant: 129}), /slants from -128 through 128/);
});
