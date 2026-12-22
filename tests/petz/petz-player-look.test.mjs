import assert from "node:assert/strict";
import test from "node:test";
import { rotationBasis } from "../../web/shared/texture-orientation.js";
import { createPlayerLook, turnHead } from "../../web/petz/player/look.js";

test("eyes lead, the head accelerates and a fixed target settles without twitching", () => {
  const look = createPlayerLook(0);
  const poses = Array.from({ length: 24 }, () => look("idle", 0, { x: 75, y: -30 }, 0, 0));
  const first = poses[0], last = poses.at(-1);
  assert.ok(first.gaze.x > 0 && first.gaze.y < 0);
  assert.ok(first.head[0] < 0 && first.head[1] > 0);
  assert.ok(Math.abs(poses[3].head[0] - poses[2].head[0]) > Math.abs(first.head[0]));
  assert.ok(last.head[0] < -30 && last.head[1] > 10 && last.head[2] > 0);
  assert.ok(last.gaze.x < first.gaze.x);
  for (const pose of poses.slice(-6)) assert.deepEqual(pose, last);
});

test("when the pointer reverses the eyes switch first and the neck slows before reversing", () => {
  const look = createPlayerLook(0);
  const move = x => look("idle", 0, { x, y: 24 }, 0, 0);
  const start = Array.from({ length: 5 }, () => move(80)).at(-1);
  const next = move(-80);
  assert.ok(next.gaze.x < 0 && next.head[0] < start.head[0]);
  const end = Array.from({ length: 23 }, () => move(-80)).at(-1);
  assert.ok(end.head[0] > 30 && end.head[1] < 0 && end.head[2] < 0);
});

test("idle glances hold a point over the clip seam then return to the viewer", () => {
  const look = createPlayerLook(-32, () => 0.8);
  const poses = Array.from({ length: 71 }, () => look("idle", -32, null, 0, 0).head);
  for (const pose of poses.slice(0, 23)) assert.deepEqual(pose, [32, 0, 0]);
  const glance = poses[40];
  assert.ok(glance[0] < 32 && glance[1] !== 0);
  for (const pose of poses.slice(40, 52)) assert.deepEqual(pose, glance);
  assert.deepEqual(poses.at(-1), [32, 0, 0]);
});

test("stepping clips with a built-in glance apply the horizontal aim only once", () => {
  for (const side of [-1, 1]) {
    for (const angles of [[0, 0, 0], [15, 27, -11], [21, 42, -24]]) {
      const raw = [angles[0], side * angles[1], side * angles[2]];
      const goal = 24 * side;
      const correction = turnHead([goal, 0, 0], raw);
      const [x, , z] = rotationBasis(raw, correction)[2];
      assert.ok(Math.abs(Math.atan2(x, z) * 128 / Math.PI - goal) < 1);
    }
  }
});
