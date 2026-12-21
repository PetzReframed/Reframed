// Where the baby looks (web/babyz/look.mjs, babyz/live-drawing.md#the-turn-of-the-head): the looks of ScriptSprite, the
// speeds and limits of the head's turn and nod, the sprite the baby follows and where its irises go.
import assert from "node:assert/strict";
import test from "node:test";
import {createLook} from "../../web/babyz/look.mjs";

// The limits of every installed appearance.
const HEAD = {yaw: [-35, 35], pitch: [-20, 25]};
// The neck at (500, 300) on a baby that faces the player.
const AHEAD = {neck: [500, 300], turn: 0};

function steps(look, count, sight = AHEAD) {
  return Array.from({length: count}, () => {
    look.step(sight);
    return look.head();
  });
}

test("the suckling torso tracks from the belly independently of a look and settles on release", () => {
  const look = createLook(HEAD), sight = {...AHEAD, belly: [500, 350]};
  look.user({turn: -11});
  const update = at => {
    look.step(sight, at);
    return look.torso();
  };
  // A rate of 400 with divisor 2, damping 90 and the baby's own yaw and nod limits.
  assert.deepEqual(update([420, 290]), [2, 2, 0]);
  assert.deepEqual(update([420, 290]), [6, 5, 0]);
  for (let i = 0; i < 10; i++) update([420, 290]);
  assert.deepEqual(look.torso(), [30, 5, 0]);
  // A tracking target uses a distance capped at 64. With the baby turned 20,
  // trunc(64 * 0.6) - 20 = 18. The nod reaches its other limit.
  sight.turn = 20;
  for (let i = 0; i < 15; i++) update([440, 430]);
  assert.deepEqual(look.torso(), [18, -5, 0]);
  assert.deepEqual(look.head(), [11, 0, 0]);
  assert.deepEqual(look.iris([5, 4]), [0, 0]);
  // TorsoForward restores the original rate of 700 and aims both axes at zero.
  assert.deepEqual(update(null), [15, -2, 0]);
  for (let i = 0; i < 8; i++) update(null);
  assert.equal(look.torso(), null);
  assert.deepEqual(update([490, 350]), [-2, 0, 0]);
  look.fresh();
  assert.equal(look.torso(), null);
});

test("the reach arm turns from its own shoulder and compensates for the torso's previous turn", () => {
  const look = createLook(HEAD);
  const sight = {...AHEAD, shoulder: [500, 300], belly: [500, 350]};
  const target = {at: [440, 350], yaw: 2, pitch: -2, roll: 4};
  const update = () => {
    look.step(sight, [440, 350], target);
    return look.arm();
  };
  // Each axis has a top speed of 5 and accelerates at 5/3.
  assert.deepEqual(update(), [2, -2, 2]);
  assert.deepEqual(update(), [5, -5, 4]);
  for (let i = 0; i < 20; i++) update();
  // (60, -50) capped at 64 gives (49, -40). Subtract the 30-unit torso turn
  // and add the 30-unit pitch bias and the two offsets.
  assert.deepEqual(look.torso(), [30, 0, 0]);
  assert.deepEqual(look.arm(), [21, -12, 4]);
  // The grab brings the two aims back to zero. Roll resets on state exit.
  for (let i = 0; i < 15; i++) look.step(sight, null, {roll: 4});
  assert.deepEqual(look.arm(), [0, 0, 4]);
  steps(look, 8);
  assert.equal(look.arm(), null);
});

test("the reach arm respects asymmetric limits with no torso turn from a crawl", () => {
  const look = createLook(HEAD), sight = {...AHEAD, shoulder: [500, 300], turn: 12};
  const aim = at => {
    for (let i = 0; i < 40; i++) look.step(sight, null, {at, yaw: 0, pitch: 0, roll: 0});
    return look.arm();
  };
  assert.deepEqual(aim([580, 280]), [-20, 35, 0]);
  assert.deepEqual(aim([400, 300]), [52, 30, 0]);
  assert.deepEqual(aim([500, 300]), [0, 30, 0]);
  assert.equal(look.torso(), null);
  look.fresh();
  assert.equal(look.arm(), null);
});

test("the head follows a look at a point with a rising speed and stops at its limits", () => {
  const look = createLook(HEAD);
  assert.deepEqual(look.head(), [0, 0, 0]);
  // A point 240 to the left is ten spans of 24 pixels away, so the aim is 60 units, beyond the limit of 35.
  look.point({at: [260, 300]}, AHEAD);
  const path = steps(look, 8).map(([yaw]) => yaw);
  assert.deepEqual(path, [3, 9, 18, 28, 35, 35, 35, 35]);
  assert.deepEqual(look.head(), [35, 0, 0]);
  // The irises move a tenth of the way, ten pixels an update, from where the frame puts them.
  assert.deepEqual(look.iris([2, -1]), [-22, -1]);
  // Above and to the right: the head turns the other way and nods back to its limit.
  look.point({at: [740, 60]}, AHEAD);
  steps(look, 30);
  assert.deepEqual(look.head(), [-35, 25, 0]);
  assert.deepEqual(look.iris([0, 0]), [24, -24]);
});

test("a look at the player turns the head back by the baby's turn and centers the irises", () => {
  const look = createLook(HEAD);
  look.user({turn: 20});
  steps(look, 20);
  assert.deepEqual(look.head(), [-20, 0, 0]);
  assert.deepEqual(look.iris([5, 4]), [0, 0]);
  // Half a turn away the aim is taken within half a turn, and the head stops at its limit.
  look.user({turn: -128});
  steps(look, 20);
  assert.deepEqual(look.head(), [35, 0, 0]);
  // With an ear cocked the head keeps aside, nods and tilts by what the look drew.
  look.earCock({turn: 20, aims: [-12, 7, 9]});
  steps(look, 20);
  assert.deepEqual(look.head(), [-32, 7, 9]);
  assert.deepEqual(look.iris([5, 4]), [0, 0]);
  look.forward();
  steps(look, 20);
  assert.deepEqual(look.head(), [0, 0, 0]);
  assert.deepEqual(look.iris([5, 4]), [5, 4]);
});

test("the baby follows a sprite at its own speed until another look begins", () => {
  const look = createLook(HEAD), ball = {at: [260, 300]};
  look.follow({at: () => ball.at});
  // At most seven units an update, where a look at a point reaches ten.
  const path = steps(look, 7).map(([yaw]) => yaw);
  assert.deepEqual(path, [2, 6, 12, 19, 26, 33, 35]);
  // The aim moves with the sprite, and a point less than 24 pixels away moves the irises alone.
  ball.at = [520, 310];
  steps(look, 20);
  assert.deepEqual(look.head(), [0, 0, 0]);
  assert.deepEqual(look.iris([0, 0]), [2, 1]);
  // A sprite that is gone leaves the aims as they were.
  ball.at = null;
  steps(look, 5);
  assert.deepEqual(look.iris([0, 0]), [2, 1]);
  // The head of a look that begins keeps the speed it has.
  ball.at = [260, 300];
  steps(look, 3);
  look.point({at: [260, 300]}, AHEAD);
  ball.at = [740, 300];
  steps(look, 20);
  assert.deepEqual(look.head(), [35, 0, 0]);
});

test("the looks of a script keep the head's speed and its tilt", () => {
  const look = createLook(HEAD);
  look.aim({fudger: 5, target: 12});
  look.follow({at: () => [260, 300]});
  // The look at a sprite takes the tilt's aim back. A script's own aim comes after it.
  look.aim({fudger: 5, target: 12});
  look.scriptPoint({at: [260, 300]}, AHEAD);
  assert.deepEqual(steps(look, 7).map(([yaw]) => yaw), [2, 6, 12, 19, 26, 33, 35]);
  look.scriptUser({turn: 10});
  steps(look, 30);
  assert.deepEqual(look.head(), [-10, 0, 12]);
  assert.deepEqual(look.iris([3, 3]), [0, 0]);
  // Only the eyes go to a point, and the head stays at what the script aims it at.
  look.scriptEyes({at: [600, 250]}, AHEAD);
  look.aim({fudger: 3, target: -18});
  look.aim({fudger: 4, target: 6});
  steps(look, 30);
  assert.deepEqual(look.head(), [-18, 6, 12]);
  assert.deepEqual(look.iris([0, 0]), [10, -5]);
  look.scriptForward();
  steps(look, 30);
  assert.deepEqual(look.head(), [0, 0, 12]);
  assert.deepEqual(look.iris([0, 0]), [0, 0]);
});

test("a fresh look drops every aim, the cocked ear and the sprite the baby followed", () => {
  for (const [begin, head] of [[look => look.earCock({turn: 20, aims: [-12, 7, 9]}), [-32, 7, 9]],
                               [look => look.follow({at: () => [260, 300]}), [35, 0, 0]]]) {
    const look = createLook(HEAD);
    begin(look);
    steps(look, 20);
    assert.deepEqual(look.head(), head);
    look.fresh();
    assert.deepEqual([look.head(), look.iris([5, 4])], [[0, 0, 0], [5, 4]]);
    steps(look, 5);
    assert.deepEqual([look.head(), look.iris([5, 4])], [[0, 0, 0], [5, 4]]);
  }
});

test("a turned baby aims its head at a point from its own turn", () => {
  const look = createLook(HEAD), turned = {neck: [500, 300], turn: 40};
  // Straight ahead of the player's eye, two spans of 24 pixels below the neck: no turn but the baby's own back.
  look.point({at: [500, 350]}, turned);
  steps(look, 30, turned);
  assert.deepEqual(look.head(), [-35, -12, 0]);
});

test("a baby without a neck looks at no point, and one without limits turns only its eyes", () => {
  const look = createLook(HEAD), nowhere = {neck: null, turn: 0};
  look.point({at: [260, 300]}, nowhere);
  look.scriptEyes({at: [260, 300]}, nowhere);
  steps(look, 10, nowhere);
  assert.deepEqual([look.head(), look.iris([1, 1])], [[0, 0, 0], [1, 1]]);
  const eyes = createLook();
  eyes.point({at: [260, 300]}, AHEAD);
  steps(eyes, 10);
  assert.equal(eyes.head(), null);
  assert.deepEqual(eyes.iris([0, 0]), [-24, 0]);
});
