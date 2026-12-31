// What the baby feels (babyz/live-drawing.md#the-emotions): the list of its emotions, the expression the first of them
// gives and the layers that expression asks for (web/babyz/entry-playback.mjs), the emotions its plans give it, and the
// update in which the entry's baby takes its expression.
import assert from "node:assert/strict";
import test from "node:test";
import {addEmotion, createEntryPlayback, createGoalManager, expressionLayers, expressionOf, removeEmotion, stepEmotions}
  from "../../web/babyz/entry-playback.mjs";

const token = (emotion, changes = {}) =>
  ({emotion, about: null, priority: 75, strength: 50, updates: null, ...changes});
const listed = emotions => emotions.map(({emotion}) => emotion);

test("a new emotion takes the place of the first one whose priority is not higher, which is gone", () => {
  const emotions = [];
  const held = token(0, {about: "player", updates: 28});
  assert.equal(addEmotion(emotions, held), held);
  const placed = token(1);
  assert.equal(addEmotion(emotions, placed), placed);
  assert.deepEqual(emotions, [placed]);
  // One of a lower priority goes behind, and one that stays is refused there.
  assert.equal(addEmotion(emotions, token(2, {priority: 50})), null);
  const short = token(3, {priority: 50, updates: 14});
  assert.equal(addEmotion(emotions, short), short);
  assert.deepEqual(listed(emotions), [1, 3]);
  // A higher one takes the first place and leaves the one behind.
  addEmotion(emotions, token(4, {priority: 100}));
  assert.deepEqual(listed(emotions), [4, 3]);
});

test("a second emotion of priority 100 is refused while the first one lasts", () => {
  const emotions = [];
  addEmotion(emotions, token(1, {priority: 100}));
  assert.equal(addEmotion(emotions, token(5, {priority: 100})), null);
  // So is one like it, whose longer time and greater strength the first would otherwise take.
  assert.equal(addEmotion(emotions, token(1, {priority: 100, strength: 90})), null);
  assert.deepEqual(emotions, [token(1, {priority: 100})]);
});

test("an emotion like one in the list gives it the longer time and the greater strength", () => {
  const emotions = [];
  const kept = addEmotion(emotions, token(0, {strength: 40, updates: 30}));
  assert.equal(addEmotion(emotions, token(0, {strength: 25, updates: 42})), kept);
  assert.equal(addEmotion(emotions, token(0, {strength: 60, updates: 14})), kept);
  assert.deepEqual(emotions, [token(0, {strength: 60, updates: 42})]);
  // One about something else, of another priority or that stays is not like it.
  for (const change of [{about: "player"}, {priority: 80}, {updates: null}]) {
    const other = token(0, {updates: 7, ...change});
    assert.notEqual(addEmotion([kept], other), kept, JSON.stringify(change));
  }
});

test("an emotion that does not stay goes after its updates, and the one behind it skips that update's count", () => {
  const emotions = [token(0, {updates: 2}), token(3, {priority: 50, updates: 3}), token(4, {priority: 25, updates: 9})];
  stepEmotions(emotions);
  assert.deepEqual(emotions.map(({updates}) => updates), [1, 2, 8]);
  stepEmotions(emotions);
  assert.deepEqual(emotions.map(({emotion, updates}) => [emotion, updates]), [[3, 2], [4, 7]]);
  const lasting = token(1);
  const list = [lasting];
  for (let update = 0; update < 100; update++) stepEmotions(list);
  assert.deepEqual(list, [lasting]);
  // Taking away an emotion that is no longer there leaves the others.
  removeEmotion(list, emotions[0]);
  assert.deepEqual(list, [lasting]);
  removeEmotion(list, lasting);
  assert.deepEqual(list, []);
});

test("the first emotion gives the expression, the mood gives it without one, and an unwell baby does not smile", () => {
  assert.deepEqual(expressionOf([], false), [13, 10]);
  assert.deepEqual(expressionOf([], true), [13, 10]);
  assert.deepEqual(expressionOf([token(9, {strength: 33}), token(1)], false), [9, 33]);
  for (const emotion of [0, 4, 6]) assert.deepEqual(expressionOf([token(emotion)], true), [1, 1], String(emotion));
  for (const emotion of [1, 2, 10, 11]) assert.deepEqual(expressionOf([token(emotion)], true), [emotion, 50]);
});

test("an expression asks for the layers of the brows, the eyes and the mouth that the original answers", () => {
  // Each row is what GetLayersForFacialExpression (VA 0x52e652) answers (tests/babyz/test_installed_emotions.py runs
  // it): the expression's type and strength, the tired level, the words it draws and the three layer types.
  const rows = [
    [0, 25, 0, [24834, 107, 32538], [2, 19, 13]], [0, 50, 40, [29863, 27527], [3, 19, 15]],
    [0, 50, 40, [5289, 7714], [2, 19, 11]], [0, 100, 60, [27703, 9452], [3, 19, 11]], [1, 25, 0, [3961], [3, 19, 9]],
    [1, 50, 10, [5545], [4, 22, 9]], [1, 50, 10, [23263, 6708], [4, 22, 7]], [1, 90, 0, [], [4, 22, 8]],
    [2, 29, 0, [2178], [1, 19, 9]], [2, 50, 0, [15301], [0, 23, 7]], [2, 90, 0, [], [0, 23, 8]],
    [3, 50, 0, [13278, 10338], [5, 19, 10]], [4, 50, 0, [23502, 7455, 5266], [3, 22, 11]],
    [4, 50, 0, [7033, 16890, 14496], [3, 19, 13]], [4, 100, 60, [15492, 22451, 17189], [3, 22, 9]],
    [5, 50, 0, [28805, 25118], [1, 19, 14]], [5, 50, 100, [20112, 6972], [1, 19, 11]],
    [6, 50, 0, [7007, 20768, 30426], [6, 22, 11]], [6, 50, 100, [10120, 27002, 2059], [6, 21, 9]],
    [7, 25, 0, [30292, 26945], [6, 22, 9]], [7, 25, 0, [21357, 17269], [6, 22, 16]], [8, 100, 0, [8079], [5, 19, 11]],
    [9, 50, 0, [], [6, 19, 9]], [10, 50, 0, [], [6, 24, 11]], [10, 100, 0, [], [6, 20, 11]],
    [11, 100, 0, [19512], [3, 20, 9]], [12, 50, 0, [], [2, 19, 11]], [13, 0, 0, [22134, 18453], [3, 19, 11]],
    [13, 30, 100, [10621, 28382], [3, 19, 9]],
  ];
  for (const [type, strength, tired, words, layers] of rows) {
    const left = [...words];
    const name = `type ${type} strength ${strength} tired ${tired}`;
    assert.deepEqual(expressionLayers([type, strength], tired, () => {
      assert.ok(left.length, name);
      return left.shift();
    }), layers, name);
    assert.deepEqual(left, [], name);
  }
});

// The page a goal manager drives, for the plans' emotions: `felt` lists each emotion they give, with its details, and
// each one they take away by its number in that list.
function feelingPage(words) {
  let frames = 0;
  const felt = [];
  const nothing = () => {};
  return {
    felt, tick(count = 1) { frames += count; }, frames: () => frames, asleep: () => false,
    random() {
      assert.ok(words.length, "unexpected random draw");
      return words.shift();
    },
    feel(emotion, strength, details = {}) {
      felt.push([emotion, strength, details]);
      return felt.length;
    },
    unfeel(kept) { if (kept) felt.push(["gone", kept]); },
    started: nothing, generate: nothing, playScript: nothing, reach: nothing, reachFails: () => false, soil: nothing,
    wantWord: nothing, diaper: () => 0, turn: () => 0,
  };
}

test("a reach gives the baby emotion 4 about the toy, emotion 2 after seven seconds, and takes the first away", () => {
  // Past its seventh second the plan draws 50 percent, which word 200 fails, and rand2(3, 10), 5 for word 8.
  const words = [200, 8];
  const view = feelingPage(words);
  const goals = createGoalManager(view);
  goals.addGoal({id: 26, priority: 99, sprite: "ball"});
  goals.update();
  assert.deepEqual(view.felt, [[4, 50, {about: "ball"}]]);
  view.tick(14 * 8);
  goals.update();
  goals.update();
  assert.deepEqual(view.felt.slice(1), [[2, 25, {seconds: 5, about: "ball"}]]);
  goals.setPlanStepStatus(4);
  assert.deepEqual(view.felt.slice(2), [["gone", 1]]);
  assert.deepEqual(words, []);
});

test("a goal that displaces the reach takes its emotion away, and a goal that is deleted leaves it", () => {
  for (const [end, gone] of [[goals => goals.addGoal({id: 12, priority: 100}), [["gone", 1]]],
                             [goals => goals.deleteAll(-1), []]]) {
    const view = feelingPage([]);
    const goals = createGoalManager(view);
    goals.addGoal({id: 26, priority: 99, sprite: "ball"});
    goals.update();
    end(goals);
    assert.deepEqual(view.felt.slice(1), gone);
  }
});

test("the playback updates the baby before each frame of the entry and before its end", () => {
  const seen = [], timers = [];
  const clock = {setTimeout(callback) { timers.push(callback); return timers.length; }, clearTimeout() {}};
  const playback = createEntryPlayback(2, frame => seen.push(frame), clock);
  playback.onUpdate = first => seen.push(first ? "start" : "update");
  playback.onEnd = () => seen.push("end");
  playback.play();
  while (timers.length) timers.shift()();
  assert.deepEqual(seen, ["start", 0, "update", 1, "update", "end"]);
  // A frame the player chooses is shown without an update.
  seen.length = 0;
  playback.seek(1);
  assert.deepEqual(seen, [1]);
});
