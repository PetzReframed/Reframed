// Goals that go on past their first action (web/babyz/entry-playback.mjs): the metascripts of the idle goal as
// runMetascript runs them, and the idle goal and LookAroundAtToys on a document model of a page whose pose view holds
// the reach and the idle goal's groups (babyz/autonomous-play.md#metascripts).
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyPicking, createBabyState, resolveRand, runMetascript, searchGoals, setJustOccurred,
  urgencyOfOccurring} from "../../web/babyz/entry-playback.mjs";

const draws = words => () => {
  assert.ok(words.length, "unexpected random draw");
  return words.shift();
};

// The idle goal's metascripts as tools/babyz/entry_animation.py metascripts reads them from the game's scripts.
const SCRIPTS = {
  10: [[["cueCode1", 23], ["playAction2", 11, 1], ["playActionStore2", 9, 1],
        ["playActionRecall2", 9, ["rand2", 1, 2]]]],
  9: [[["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", 15, ["rand2", 1, 3]],
       ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", 3, 1], ["cueCode1", 23],
       ["playAction2", 3, 1], ["endBlock0"], ["endBlock0"]],
      ...[2, 1, 3].map(action => [
        ["startBlockLoop1", ["rand2", 1, 3]], ["playAction2", 11, 1], ["playAction2", action, 1], ["endBlock0"],
        ["startBlockChance1", 30], ["playAction2", 12, 1], ["playAction2", action, 1], ["cueCode1", 23],
        ["playAction2", action, 1], ["endBlock0"]])],
  11: [[["lookAtUser0"], ["setFudgerTarget2", 5, 0]],
       [["lookAtUser0"], ["setFudgerTarget2", 5, ["rand2", -25, 25]]],
       [["lookAtRandomPtEyes0"], ["setFudgerTarget2", 3, ["rand2", -35, 35]],
        ["setFudgerTarget2", 4, ["rand2", -25, 25]]]],
  12: [[["setFudgerTarget2", 16, 100], ["setFudgerTarget2", 15, 100]]],
};
// Action 66 and the first script of follow-up 73 as the preparer writes them where the pose view holds the baby's voice
// (babyz/autonomous-play.md#the-babys-voice), and the babble's action for each phoneme.
const VOICE_SCRIPTS = {
  66: [[["playLayeredVocalAction3", 23, 1, 0]], [["playLayeredVocalAction3", 24, 1, 0]]],
  73: [[["lookAtUser0"], ["playAction2", 2, ["rand2", 0, 2]], ["playVocalAction2", 66, 1], ["playAction2", 2, 1]]],
};
// Follow-up 73 with all three of its scripts, the groups of each script of the actions 46 and 390 that its second and
// third scripts play, and the transitions between states 3 and 13 (tools/babyz/entry_animation.py FOLLOW_UP_GROUPS).
const FOLLOW_UP_73 = [VOICE_SCRIPTS[73][0], ...[46, 390].map(action => [
  ["lookAtUser0"], ["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0], ["playAction2", 2, ["rand2", 0, 2]],
  ["playVocalAction2", 66, 1], ["playAction2", action, 1], ["playAction2", 2, 1]])];
const FOLLOW_UP_GROUPS = {"follow-46-0-": [1, "13,13"], "follow-46-1-": [2, "13,13"], "follow-390-0-": [1, "3,3"],
                          "follow-390-1-": [2, "3,3"], "follow-3-13-": [1, "3,13"], "follow-13-3-": [1, "13,3"]};
const VARIANTS = {46: ["follow-46-0-", "follow-46-1-"], 390: ["follow-390-0-", "follow-390-1-"]};
const BABBLE = [27, 120, 28, 29, 126, 132, 30, 138, 33, 144, 150, 156, 31, 162, 168, 174, 180, 186, 192, 198, 204, 210];
const program = ops => ({ops, pos: 0, loops: []});

test("a script's rand2 always draws, and a low above the high draws from the high", () => {
  // Word 8 draws 2: rand2(1, 3) gives 3, rand2(5, 5) draws and gives 5, and rand2(3, 1) gives 1 plus 2 modulo 1.
  assert.equal(resolveRand(1, 3, draws([8])), 3);
  assert.equal(resolveRand(5, 5, draws([8])), 5);
  assert.equal(resolveRand(4, 1, draws([8])), 1 + 2 % 2);
});

test("metascript 10 plays action 11, stores the script action 9 plays and plays it again", () => {
  const stored = {};
  const run = program(SCRIPTS[10][0]);
  // Action 11 has three scripts: word 4 takes the second.
  assert.deepEqual(runMetascript(run, SCRIPTS, stored, draws([4])), [[11, 1]]);
  // Action 9 has four: word 8 takes the third, which the recall plays rand2(1, 2) times, twice for word 4, without
  // another draw for the script.
  assert.deepEqual(runMetascript(run, SCRIPTS, stored, draws([8])), [[9, 2]]);
  assert.deepEqual(stored, {9: 2});
  assert.deepEqual(runMetascript(run, SCRIPTS, stored, draws([4])), [[9, 2], [9, 2]]);
  assert.equal(runMetascript(run, SCRIPTS, stored, draws([])), null);
});

test("a loop runs its block as often as its count, and a chance block runs at its percent or is skipped", () => {
  const run = program(SCRIPTS[9][1]);
  // rand2(1, 3) is 2 for word 4: action 11, whose first script word 0 takes, and action 2, twice.
  const words = [4, 0];
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[11, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  words.push(0);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[11, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  // Word 116, a 29, passes the 30 percent chance: action 12, then action 2, the cue and action 2 again.
  words.push(116);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[12, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws(words)), [[2, 0]]);
  assert.equal(runMetascript(run, SCRIPTS, {}, draws(words)), null);
  // Word 120, a 30, fails it, and the script ends without another draw.
  const skipped = program(SCRIPTS[9][1]);
  const once = [0, 0, 120];
  runMetascript(skipped, SCRIPTS, {}, draws(once));
  runMetascript(skipped, SCRIPTS, {}, draws(once));
  assert.equal(runMetascript(skipped, SCRIPTS, {}, draws(once)), null);
  assert.deepEqual(once, []);
});

test("a skipped block draws none of its arguments and skips the blocks inside it", () => {
  const run = program([["startBlockChance1", 0], ["playAction2", 2, ["rand2", 1, 3]], ["startBlockLoop1", 2],
                       ["playAction2", 1, 1], ["endBlock0"], ["endBlock0"], ["playAction2", 3, ["rand2", 1, 1]]]);
  // The chance's draw, then the count of action 3's play.
  assert.deepEqual(runMetascript(run, SCRIPTS, {}, draws([0, 0])), [[3, 0]]);
  // A count of 0 plays nothing.
  assert.equal(runMetascript(program([["playAction2", 2, 0]]), SCRIPTS, {}, draws([])), null);
});

test("a vocal action plays while the baby can talk, and a layered one goes to its layer without ending the script", () => {
  const pushed = [];
  const voice = talk => ({canTalk: () => talk, layered: (action, count) => pushed.push([action, count])});
  const scripts = {66: VOICE_SCRIPTS[66]};
  // playVocalAction2 plays its action as playAction2 does: action 66's second script for word 4.
  assert.deepEqual(runMetascript(program([["playVocalAction2", 66, 1]]), scripts, {}, draws([4]), voice(true)),
                   [[66, 1]]);
  // While the baby cannot, or on a page without the voice, it plays nothing and the script goes on.
  const after = () => program([["playVocalAction2", 66, 1], ["playAction2", 2, 1]]);
  assert.deepEqual(runMetascript(after(), scripts, {}, draws([]), voice(false)), [[2, 0]]);
  assert.deepEqual(runMetascript(after(), scripts, {}, draws([])), [[2, 0]]);
  // playLayeredVocalAction3 resolves its arguments, rand2(0, 1) giving 1 for word 4, pushes the action on the layer
  // when the baby can talk, and the script goes on.
  const layered = () => program([["playLayeredVocalAction3", 25, ["rand2", 0, 1], 0], ["playAction2", 2, 1]]);
  assert.deepEqual(runMetascript(layered(), scripts, {}, draws([4]), voice(true)), [[2, 0]]);
  assert.deepEqual(pushed, [[25, 1]]);
  assert.deepEqual(runMetascript(layered(), scripts, {}, draws([4]), voice(false)), [[2, 0]]);
  assert.deepEqual(pushed, [[25, 1]]);
});

test("the looks draw their arguments and the random point, which the page does not aim at", () => {
  // Action 11's third script: two draws for the point, one for each fudger's rand2.
  const words = [0, 0, 0, 0];
  assert.equal(runMetascript(program(SCRIPTS[11][2]), SCRIPTS, {}, draws(words)), null);
  assert.deepEqual(words, []);
  assert.equal(runMetascript(program(SCRIPTS[12][0]), SCRIPTS, {}, draws([])), null);
});

// The pose view's landing, the frames of the goal drawn after it, the reach and the idle goal's groups
// (tools/babyz/entry_animation.py REACH_GROUPS and IDLE_GROUPS): frames, and the states the group plays between.
const GROUPS = {
  "landing-": [2, "6,3"], "planner-": [2, "3,24"], "reach-24-3-": [1, "24,3"], "reach-3-30-": [1, "3,30"],
  "reach-": [3, "30,30"], "reach-30-3-": [1, "30,3"], "idle-3-2-": [1, "3,2"], "idle-2-": [1, "2,2"],
  "idle-2-3-": [1, "2,3"], "idle-3-4-": [1, "3,4"], "idle-4-": [1, "4,4"], "idle-4-3-": [1, "4,3"],
  "idle-2-4-": [1, "2,4"], "idle-4-2-": [1, "4,2"],
};

// A room 1024 by 768 with its floor at y 600, as in toy-offer.test.mjs. `sit` is the frame count of action 2 in state
// 24, `toys` the movable toys shown in the room and `entry` the states the preparer gives the entry frames. With
// `voice` the pose view holds the baby's voice and the entry's follow-up 73: each vocal action has two scripts of two
// frames, the first with its sound "<action>a" after its first frame and the second with "<action>b" before it. With
// `followUps` it holds all three scripts of follow-up 73 and the groups of the actions they play. With `state` the room
// shares the baby's state with other rooms (createBabyState), as on the house page.
function idleBaby({words = [], sit = 1, toys = [], entry = null, voice = false, followUps = false, state} = {}) {
  const handlers = {};
  const scene = {
    dataset: {}, addEventListener: (type, handler) => { handlers[type] = handler; },
    querySelectorAll: selector => selector === ".movable-toy:not([display]) [data-toy-kind]" ? toys : [],
    querySelector: () => null, setPointerCapture() {},
  };
  const overlay = {
    getScreenCTM: () => ({inverse: () => ({left: 0, top: 0})}),
    viewBox: {baseVal: {x: 0, y: 0, width: 1024, height: 768}},
    createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }}),
  };
  const attributes = new Map([["href", "#entry-reference-0"], ["transform", "translate(500 300)"]]);
  const shown = [];
  const room = {
    dataset: {floorCell: "1024", roomFloors: "600"}, closest: () => scene, ownerSVGElement: overlay,
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute(name, value) {
      if (name === "href") shown.push(String(value).slice(1));
      attributes.set(name, String(value));
    },
    removeAttribute: name => attributes.delete(name),
    getScreenCTM: () => ({inverse: () => {
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(attributes.get("transform")).map(Number);
      return {left: x, top: y};
    }}),
  };
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", pickupSequence: "held-reference-",
                                     ...extra}});
  const nodes = {"baby-touch": {}, "baby-scripts": {dataset: {scripts: JSON.stringify({
    actions: {...SCRIPTS, ...(voice ? VOICE_SCRIPTS : {}), ...(followUps ? {73: FOLLOW_UP_73} : {})},
    frames: {2: "idle-sit-", 1: "idle-2-", 3: "idle-4-"}, ...(voice ? {followUp: 73} : {}),
    ...(followUps ? {variants: VARIANTS} : {})})}}};
  if (voice) {
    nodes["baby-voice"] = {dataset: {babble: BABBLE.join(",")}};
    for (const action of [22, 23, 24, 25, 26, 111, 112, ...BABBLE, 105, 106, 107]) {
      nodes["layered-" + action] = {dataset: {frames: "2,2", voice: ""}, children: [
        {dataset: {layerFrame: "1", sound: action + "a", script: "0"}},
        {dataset: {layerFrame: "0", sound: action + "b", script: "1"}}]};
    }
  }
  const docHandlers = {};
  for (const id of ["held-reference-0", "held-still-0", "held-moving-0"]) nodes[id] = frame({});
  nodes["entry-reference-0"] = frame(entry ? {states: entry} : {});
  const groups = {...GROUPS, "idle-sit-": [sit, "24,24"], ...(followUps ? FOLLOW_UP_GROUPS : {})};
  for (const [prefix, [count, states]] of Object.entries(groups)) {
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame(i ? {} : {states});
  }
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random: () => draws(words)() / 32768},
  };
  const events = [];
  const doc = {getElementById: id => nodes[id] ?? null,
               addEventListener: (type, handler) => { docHandlers[type] = handler; }};
  const binding = bindBabyPicking(doc, room, () => {}, clock,
                                  () => events.push(["cue"]), () => {}, goal => events.push(["resume", goal]),
                                  (type, detail) => events.push([type, detail]), state);
  let voiced = 0;
  const event = (type, clientX, clientY) => ({type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                              target: {closest: () => null}});
  const baby = {
    words, binding,
    // Carried from (500, 300) and let go at (500, 590): the landing's last frame, then the update that draws the goal.
    land() {
      handlers.pointerdown(event("pointerdown", 500, 300));
      handlers.pointermove(event("pointermove", 500, 590));
      handlers.pointerup(event("pointerup", 500, 590));
      return baby.updates(2);
    },
    update() {
      assert.equal(timers.length, 1);
      shown.length = 0;
      timers.shift()();
      return [...shown];
    },
    updates: count => Array.from({length: count}, () => baby.update()),
    press: () => handlers.pointerdown(event("pointerdown", 500, 300)),
    // The update after the entry action's last frame, which the pose view's playback runs (bindEntryPlayback).
    entered() {
      shown.length = 0;
      binding.entered();
      return [...shown];
    },
    timers,
    resumes: () => events.filter(([type]) => type === "resume").map(([, goal]) => goal),
    // The crying stages the page announced (babyz-crying-stage).
    stages: () => events.filter(([type]) => type === "crying-stage").map(([, detail]) => detail.stage),
    // The sounds the baby's voice sent since the last call, and a heard word's concept as voice.mjs sends it.
    voices() {
      const sent = events.slice(voiced).filter(([type]) => type === "baby-voice").map(([, slots]) => slots);
      voiced = events.length;
      return sent;
    },
    hear: concept => docHandlers["babyz-voice-word"]({detail: {concept}}),
    // The start or the end of a loud sound without a word, as voice.mjs sends it.
    noise: (loud = true) => docHandlers["babyz-voice-sound"]({detail: {loud}}),
    moveTo: (x, y) => room.setAttribute("transform", `translate(${x} ${y})`),
  };
  return baby;
}

test("the update after the entry ends the entry's goal and draws the next, which goes on from the entry's state", () => {
  // Word 0 draws Babble and word 0 its phoneme. Its action 2 starts in state 24, where entry action 2 ends.
  const baby = idleBaby({words: [0, 0], entry: "24,24"});
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["babble"]);
  assert.deepEqual(baby.words, []);
  // The baby stays on the floor: the next update draws Babble's vocalization (word 0) and plays action 2 again.
  baby.words.push(0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  // The entry's goal is gone, so a second call changes nothing.
  assert.deepEqual(baby.entered(), []);
  assert.equal(baby.timers.length, 1);
});

test("without a sitting group action 2 plays the entry frames, and a baby held during the entry draws no goal", () => {
  const baby = idleBaby({words: [0, 0], sit: 0, entry: "24,24"});
  assert.deepEqual(baby.entered(), ["entry-reference-0"]);
  const held = idleBaby({entry: "24,24"});
  held.press();
  assert.deepEqual(held.entered(), []);
  assert.deepEqual(held.resumes(), []);
});

test("the idle goal plays its metascripts one frame an update, and its plan ends with them", () => {
  // Word 804 draws the idle goal. Action 10 plays action 11's first script (word 0), stores action 9's third script
  // (word 8), which loops once (word 0) over action 11 (word 0) and action 1 in state 2, behind the transition from
  // the landing's state 3.
  const baby = idleBaby({words: [804, 0, 8, 0, 0, 120, 0, 0, 0, 116, 1004, 0, 0]});
  assert.deepEqual(baby.land(), [["landing-1"], ["idle-3-2-0"]]);
  assert.deepEqual(baby.update(), ["idle-2-0"]);
  // Its chance fails for word 120, and the recall plays action 9's third script once (word 0): a loop (word 0) over
  // action 11 (word 0) and action 1, which follows from state 2 at once.
  assert.deepEqual(baby.update(), ["idle-2-0"]);
  assert.deepEqual(baby.words, [116, 1004, 0, 0]);
  // Word 116 passes the chance: action 12, which only aims fudgers, then action 1, the cue and action 1 again.
  assert.deepEqual(baby.updates(2), [["idle-2-0"], ["idle-2-0"]]);
  // The update that finds the script at its end ends the plan, and the next goal is drawn at once: LookAroundAtToys
  // (word 1004) in a room without toys looks at a random point (words 0 and 0) and plays action 2 behind the
  // transition from state 2 to 3.
  assert.deepEqual(baby.update(), ["idle-2-3-0"]);
  assert.deepEqual(baby.resumes(), ["idle", "lookAroundAtToys"]);
  assert.deepEqual(baby.words, []);
});

test("LookAroundAtToys plays action 2 again by its chance, turns to the next toy, and draws a toy at its end", () => {
  // Word 1004 draws LookAroundAtToys, which plays action 2 from the landing's state 3.
  const toys = [{id: "ball"}, {id: "rattle"}];
  const baby = idleBaby({words: [1004, 20, 0, 28, 4, 0, 0], sit: 10, toys});
  assert.deepEqual(baby.land(), [["landing-1"], ["planner-0"]]);
  assert.deepEqual(baby.update(), ["planner-1"]);
  // At the completed action word 20, a 5, is not below the first toy's chance of 5: action 2 again, in state 24.
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, [0, 28, 4, 0, 0]);
  // The ninth counted pop draws the turn to the next toy, which word 0 takes, and the count starts again.
  assert.deepEqual(baby.updates(6), [["idle-sit-1"], ["idle-sit-2"], ["idle-sit-3"], ["idle-sit-4"], ["idle-sit-5"],
                                     ["idle-sit-6"]]);
  assert.deepEqual(baby.words, [28, 4, 0, 0]);
  assert.deepEqual(baby.updates(3), [["idle-sit-7"], ["idle-sit-8"], ["idle-sit-9"]]);
  // At the second toy the chance is 8 percent, which word 28, a 7, passes: the state draws a toy for event 21 (word
  // 4), ends its step, and the plan succeeds. The next goal, Babble (word 0, phoneme word 0), plays action 2.
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys", "babble"]);
  assert.deepEqual(baby.words, []);
});

// The baby's voice (babyz/autonomous-play.md#the-babys-voice). Binding draws the talk wait, rand2(10, 30), 10 for word
// 0, then the baby's own sound, action 25 for word 0, and the draw of DumbDownVocalization. The entry's follow-up plays
// action 2 rand2(0, 2) times, none for word 0, then action 66, whose first script (word 0) pushes action 23 on the
// layer with its first script (word 0), and action 2 once more.
function voicedBaby() {
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 0, 0);
  assert.deepEqual(baby.entered(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  return baby;
}

test("the entry's follow-up says action 66's sound, and the baby says its own sound when its talk wait runs out", () => {
  const baby = voicedBaby();
  // The layer's second frame says the sound. The follow-up has played, so LookAroundAtToys (word 1004) starts in a room
  // without toys and looks at a random point (words 0 and 0) in each update. It leaves the baby free to talk, and the
  // talk wait counts down.
  for (let update = 1; update <= 10; update++) {
    baby.words.push(1004, 0, 0);
    // The tenth update runs the wait out, and percentChance(3) fails for word 12, a 3: the baby's own sound waits.
    if (update === 10) baby.words.push(12);
    assert.deepEqual(baby.update(), ["idle-sit-0"]);
    assert.deepEqual(baby.words, []);
    assert.deepEqual(baby.voices(), update === 1 ? ["23a"] : []);
  }
  // The next update says it with action 25's second script (word 4), whose sound comes before its first frame, and the
  // wait starts again at rand2(20, 50) after a percentChance(80) that word 0 passes.
  baby.words.push(1004, 0, 0, 4, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["25b"]);
});

test("the follow-up's other scripts play action 46 or 390 behind their transitions, and the first goal follows", () => {
  // Binding draws the talk wait and the baby's own sound (words 0, 0 and 0). Word 4 takes the follow-up's second
  // script. Its rand2(0, 1) gives 1 for word 4, so action 25 goes on the layer with its first script (word 0), action
  // 2 plays no time (word 0), action 66's first script (word 0) puts action 23 on the layer after action 25's frames
  // (word 0), and word 4 takes action 46's second script, which plays from the entry's state 24 behind transitions 24
  // to 3 and 3 to 13.
  const baby = idleBaby({voice: true, followUps: true, entry: "24,24", words: [0, 0, 0, 4, 4, 0, 0, 0, 0, 4]});
  assert.deepEqual(baby.entered(), ["reach-24-3-0"]);
  assert.deepEqual(baby.words, []);
  // The layer's second frame says action 25's sound, and its fourth, the second of action 23's, says action 23's.
  assert.deepEqual(baby.update(), ["follow-3-13-0"]);
  assert.deepEqual(baby.voices(), ["25a"]);
  assert.deepEqual(baby.updates(2), [["follow-46-1-0"], ["follow-46-1-1"]]);
  assert.deepEqual(baby.voices(), ["23a"]);
  // Action 2 follows from state 13 behind transition 13 to 3 and with transition 3 to 24 in the "planner-" frames.
  assert.deepEqual(baby.updates(3), [["follow-13-3-0"], ["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.resumes(), []);
  // The update whose pop finds the follow-up at its end ends plan 10, and LookAroundAtToys (word 1004) in a room
  // without toys looks at a random point (words 0 and 0) and plays action 2 in state 24.
  baby.words.push(1004, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.resumes(), ["lookAroundAtToys"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  // Word 8 takes the third script. Its rand2(0, 1) gives 0 for word 0, which puts nothing on the layer, and word 0
  // takes action 390's first script, which plays in state 3 behind transition 24 to 3. Action 2 then follows with
  // transition 3 to 24.
  const other = idleBaby({voice: true, followUps: true, entry: "24,24", words: [0, 0, 0, 8, 0, 0, 0, 0, 0]});
  assert.deepEqual(other.entered(), ["reach-24-3-0"]);
  assert.deepEqual(other.words, []);
  assert.deepEqual(other.updates(3), [["follow-390-0-0"], ["planner-0"], ["planner-1"]]);
  other.words.push(1004, 0, 0);
  assert.deepEqual(other.update(), ["idle-sit-0"]);
  assert.deepEqual(other.resumes(), ["lookAroundAtToys"]);
});

test("Babble's vocalization says the babble's action of its phoneme on the layer", () => {
  const baby = voicedBaby();
  // Babble (word 0) draws phoneme 0, whose action is 27, and turns talking off.
  baby.words.push(0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.voices(), ["23a"]);
  // Its wait has run out, and word 0 passes the 5 percent: the babble's vocalization waits to be said, with the draw of
  // DumbDownVocalization. After the state, the free layer takes action 27's first script (word 0) and the talk wait
  // starts again (words 0 and 0).
  baby.words.push(0, 0, 0, 0, 0);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
  assert.deepEqual(baby.update(), ["idle-sit-0"]);
  assert.deepEqual(baby.voices(), ["27a"]);
});

test("praise makes the baby giggle while it may look around, and a no says sound 112 where goal 28 may not start", () => {
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  // Before the baby is on the floor it does not react, nor during the entry's goal 8, whose step 4 turned the look off.
  baby.hear(3);
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.hear(3);
  baby.hear(4);
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), ["23a"]);
  // During Babble goal 28 may start, which the page leaves out: a no changes nothing. Praise draws a giggle, action 26
  // for word 12.
  baby.hear(4);
  baby.words.push(12);
  baby.hear(3);
  assert.deepEqual(baby.words, []);
  // Babble's 5 percent fails for word 20, and the free layer says the giggle with action 26's second script (word 4).
  baby.words.push(20, 4, 0, 0);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["26b"]);
  // A baby more than 20 pixels past the room's right edge may start no goal, so a no asks for sound type 20, action
  // 112, which the layer takes when the giggle shows its last frame (word 0) and says after that frame.
  baby.moveTo(1100, 300);
  baby.hear(4);
  baby.words.push(20, 0, 0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), []);
  baby.words.push(20);
  baby.update();
  assert.deepEqual(baby.voices(), ["112a"]);
  assert.deepEqual(baby.words, []);
});

test("drama variable 1's urgency counts its occurrences in the last period, and its list loses the second oldest", () => {
  // Variable 1 has a period of 240 seconds of 14 frames and the draw rand2(5, 8). A variable that never occurred is
  // at 100 without a draw.
  assert.equal(urgencyOfOccurring([], 0, 240, 5, 8, draws([])), 100);
  // Two occurrences less than 3,360 frames ago: word 12 draws 8, so (8 - 2) x 100 / 8 is 75.
  assert.equal(urgencyOfOccurring([3400, 100], 3401, 240, 5, 8, draws([12])), 75);
  // One 3,360 frames ago no longer counts: word 0 draws 5, and 5 x 100 / 5 is 100. As many as the draw give 0.
  assert.equal(urgencyOfOccurring([100], 3460, 240, 5, 8, draws([0])), 100);
  assert.equal(urgencyOfOccurring([5, 4, 3, 2, 1], 6, 240, 5, 8, draws([0])), 0);
  // The new frame goes first while the oldest is no more than 6,720 frames old.
  const times = [];
  for (const now of [10, 20, 30, 6730]) setJustOccurred(times, now, 240);
  assert.deepEqual(times, [6730, 30, 20, 10]);
  // Once it is older, the list keeps it and loses the second oldest.
  setJustOccurred(times, 6731, 240);
  assert.deepEqual(times, [6731, 6730, 30, 10]);
});

test("a loud sound makes the baby ask for action 111 once, and a lasting one a curious sound 28 updates later", () => {
  // As in the test of praise: the follow-up's action 23, then Babble (word 0, phoneme word 0).
  const baby = idleBaby({voice: true, entry: "24,24", words: [0, 0, 0]});
  baby.words.push(0, 0, 0);
  baby.entered();
  baby.words.push(0, 0);
  baby.update();
  assert.deepEqual(baby.voices(), ["23a"]);
  // The sound gives event 42 in the next update, which handles a heard word (concept 9, which does nothing) and so
  // does not react. Babble's 5 percent fails for word 20.
  baby.noise();
  baby.hear(9);
  baby.words.push(20);
  baby.update();
  assert.deepEqual(baby.words, []);
  // The update after it reacts as to concept -2: the soothing draw (word 0), and drama variable 1 never occurred, so
  // action 111 without a draw. The free layer says it with its second script (word 4), which marks variable 1, and
  // the talk wait starts again (words 0 and 0).
  baby.words.push(20, 0, 4, 0, 0);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["111b"]);
  // The page clears the byte with the reaction. Another loud sound in the next 28 updates gives no event, so these
  // updates make only Babble's draw.
  baby.noise(false);
  baby.noise();
  for (let update = 0; update < 27; update++) {
    baby.words.push(20);
    baby.update();
    assert.deepEqual(baby.words, []);
  }
  assert.deepEqual(baby.voices(), []);
  // 29 updates after the first event the lasting sound gives the next one. Word 0 draws 5 for the urgency, which one
  // occurrence brings to 80, and word 0 the curious sound 22, which the free layer says with its second script (word
  // 4).
  baby.words.push(20, 0, 0, 0, 4, 0, 0);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), ["22b"]);
  // Once the sound ends, the baby does not react again.
  baby.noise(false);
  baby.words.push(20);
  baby.update();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.voices(), []);
});

test("the baby keeps its sound history from room to room, and a heard word goes to the room that shows it", () => {
  // The house page keeps one state for the baby of all its rooms (bindEntryPlayback). The state draws the talk wait and
  // the baby's own sound (words 0, 0 and 0) once, and no room draws them again.
  const words = [0, 0, 0], heard = {};
  let shown = null;
  const state = createBabyState({
    getElementById: id => id === "baby-voice" ? {dataset: {babble: BABBLE.join(",")}} : null,
    addEventListener: (type, handler) => { heard[type] = handler; },
  }, draws(words), () => shown);
  assert.deepEqual(words, []);
  // In the first room the baby babbles as in the test of Babble's vocalization, and saying action 27 marks drama
  // variable 1.
  const first = idleBaby({voice: true, entry: "24,24", state});
  shown = first.binding;
  first.words.push(0, 0, 0);
  first.entered();
  first.words.push(0, 0, 0, 0, 0, 0, 0);
  first.updates(2);
  assert.deepEqual(first.update(), ["idle-sit-0"]);
  assert.deepEqual(first.voices(), ["23a", "27a"]);
  assert.deepEqual(first.words, []);
  // In the second room the baby plays its entry's follow-up and starts Babble (words 0 and 0). The first room is left
  // running, so that a word it heard would draw from its generator, which has no word left.
  const second = idleBaby({voice: true, entry: "24,24", state});
  shown = second.binding;
  second.words.push(0, 0, 0);
  second.entered();
  second.words.push(0, 0);
  assert.deepEqual(second.update(), ["idle-sit-0"]);
  assert.deepEqual(second.voices(), ["23a"]);
  // An unrecognized phrase: the soothing draw (word 0), and drama variable 1 occurred in the first room, so its urgency
  // draws rand2(5, 8), 5 for word 0, which the one occurrence brings to 80, and word 0 the curious sound 22, not
  // action 111.
  second.words.push(0, 0, 0);
  heard["babyz-voice-word"]({detail: {concept: -2}});
  assert.deepEqual(second.words, []);
  // Babble's 5 percent fails for word 20, the free layer says the sound with action 22's second script (word 4), and
  // the talk wait starts again (words 0 and 0).
  second.words.push(20, 4, 0, 0);
  second.update();
  assert.deepEqual(second.voices(), ["22b"]);
  assert.deepEqual(second.words, []);
});
