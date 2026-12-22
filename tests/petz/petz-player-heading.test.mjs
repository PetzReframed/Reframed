import test from "node:test";
import assert from "node:assert/strict";
import { normalizePetzAngle } from "../../web/petz/motion.js";
import { headingTo, turnPlan, walkYaws } from "../../web/petz/player/heading.js";

test("a destination keeps its full angle between the four compass directions", () => {
  assert.equal(headingTo(1, 0), -64);
  assert.equal(headingTo(-1, 0), 64);
  assert.equal(headingTo(0, 1), 0);
  assert.equal(headingTo(0, -1), 128);
  assert.equal(headingTo(1, 1), -32);
  assert.equal(headingTo(-2, 1), 45);
  assert.equal(headingTo(0, 0), 0);
});

test("State 6 chooses the species pivot and preserves the entry and exit poses", () => {
  for (const [target, action, cat, dog, count] of [
    [-64, "turn37", 53, 45, 10], [-65, "turn38", 53, 45, 13],
    [64, "turn39", 50, 21, 10], [65, "turn40", 50, 21, 13],
  ]) {
    for (const [species, pivot] of [["cat", cat], ["dog", dog]]) {
      const plan = turnPlan(species, 0, target);
      assert.equal(plan.action, action);
      assert.equal(plan.pivot, pivot);
      assert.equal(plan.yaws.length, count);
      assert.deepEqual(plan.yaws.slice(0, 3), [0, 0, 0]);
      assert.deepEqual(plan.yaws.slice(-3), [target, target, target]);
      assert.ok(plan.yaws.slice(3, -3).every(yaw => Math.abs(yaw) > 0 && Math.abs(yaw) < Math.abs(target)));
    }
  }
});

test("the turn finishes on every target and crosses the angular seam by the short route", () => {
  for (let target = -128; target <= 128; target++) {
    const { yaws } = turnPlan("dog", 95, target);
    assert.ok(yaws.every(Number.isInteger));
    assert.equal(yaws.at(-1), target);
    const travel = yaws.slice(1).reduce((sum, yaw, i) => sum + Math.abs(normalizePetzAngle(yaw - yaws[i])), 0);
    assert.equal(travel, Math.abs(normalizePetzAngle(target - 95)));
  }
});

test("walking turns start with native aim acceleration and settle before a long walk finishes", () => {
  const yaws = walkYaws(120, -100, 41);
  assert.deepEqual(yaws.slice(0, 3), [120, 123, -127]);
  assert.ok(yaws.slice(12).every(yaw => yaw === -100));
  assert.deepEqual(walkYaws(0, -64, 1), [-64]);
  assert.deepEqual(walkYaws(-40, -40, 3), [-40, -40, -40]);
});
