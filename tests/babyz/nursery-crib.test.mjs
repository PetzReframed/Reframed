// The Nursery's crib and sleep (web/babyz/entry-playback.mjs), the crib left behind on the house page
// (web/babyz/house-travel.mjs) and the energy the page keeps (web/babyz/storage-page.mjs), on document models of the
// pages that tools/babyz/nursery_browser.py and house_browser.py prepare (babyz/sleep.md), and the Clothes Closet's
// changing table (babyz/clothing.md#the-changing-table-on-the-pages), where the
// hand takes the diaper it takes off (babyz/clothing.md#a-garment-in-the-hand) and a baby that wants off the table
// cries (babyz/clothing.md#the-cry-on-the-changing-table), and its tub, where the baby takes a bath and whose own
// update blows bubbles, splashes and drips (babyz/clothing.md#the-bath-on-the-pages). The Back Yard's slide uses
// the same ledge drop as the crib.
import assert from "node:assert/strict";
import test from "node:test";
import {ageCribList, bindBabyPicking, bindEntryPlayback, createBabyState, descentPositions, dropFrameIds,
  hitClothesBall, searchGoals, sleepyAt, transitionPath, tubNearby} from "../../web/babyz/entry-playback.mjs";
import {bindBubbleMachines} from "../../web/babyz/bubbles.mjs";
import {createWardrobe} from "../../web/babyz/clothing.mjs";
import {bindHouseTravel} from "../../web/babyz/house-travel.mjs";
import {bindBabyzStorage} from "../../web/babyz/storage-page.mjs";
import {encodeBabySave} from "../../web/babyz/storage.mjs";
import {authoredBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";
import {lookList, unfeeling, unmindful} from "./looks-fixture.mjs";

const draws = words => () => {
  assert.ok(words.length, "unexpected random draw");
  return words.shift();
};

test("a baby in its crib is sleepy below energy 25, or below 50 at a chance of (100 - energy) / 4 percent", () => {
  assert.equal(sleepyAt(24, draws([])), true);
  assert.equal(sleepyAt(50, draws([])), false);
  // (word >> 2) % 100: at energy 40 the chance is 15 percent, which 56 (14) passes and 60 (15) does not.
  assert.equal(sleepyAt(40, draws([56])), true);
  assert.equal(sleepyAt(40, draws([60])), false);
  // At 49 it is 51 / 4, 12 percent.
  assert.equal(sleepyAt(49, draws([44])), true);
  assert.equal(sleepyAt(49, draws([48])), false);
});

test("BuildTransition's search takes one entry, or the shortest chain with the lower states between", () => {
  const steps = [["a", 3, 24], ["b", 24, 3], ["c", 4, 3], ["d", 23, 49]];
  assert.deepEqual(transitionPath(steps, 3, 24), ["a"]);
  assert.deepEqual(transitionPath(steps, 4, 24), ["c", "a"]);
  assert.deepEqual(transitionPath(steps, 24, 49), []);
  const forks = [["x", 5, 9], ["y", 5, 7], ["z", 9, 10], ["w", 7, 10]];
  assert.deepEqual(transitionPath(forks, 5, 10), ["y", "w"]);
});

test("a fall plays the rest of the held action, then a transition and the fall action of a baby held asleep", () => {
  const present = new Set(["held-still-0", "held-still-1", "held-shaken-0", "held-shaken-1", "held-6-62-0",
                           "held-asleep-still-0", "held-asleep-still-1"]);
  const exists = frame => present.has(frame);
  const sequence = (frames, ticks) => Array.from({length: ticks}, (_, tick) => frames(tick));
  assert.deepEqual(sequence(dropFrameIds("held-shaken-0", exists), 4),
                   ["held-shaken-1", "held-still-0", "held-still-1", "held-still-0"]);
  assert.deepEqual(sequence(dropFrameIds("held-still-1", exists, {loop: "held-asleep-still-", lead: ["held-6-62-0"]}), 4),
                   ["held-6-62-0", "held-asleep-still-0", "held-asleep-still-1", "held-asleep-still-0"]);
});

test("while the player is in another room the cursor changes the crib list's status at its chances", () => {
  // Not yet more than 20 updates after the last look: nothing is drawn.
  const list = {status: 2, time: 0, next: 100};
  ageCribList(list, 120, 0, draws([]));
  assert.deepEqual(list, {status: 2, time: 0, next: 100});
  // The look's 5 percent chance: 20 draws 5, which fails, and 16 draws 4, which passes and puts the look at 121.
  ageCribList(list, 121, 0, draws([20]));
  assert.deepEqual(list, {status: 2, time: 0, next: 100});
  ageCribList(list, 121, 0, draws([16, 20]));
  assert.deepEqual(list, {status: 2, time: 0, next: 121});
  // Awake ten minutes after the status was set, more than rand2(5, 10) = 5, a failed 50 percent chance puts the baby
  // asleep, and the next look comes 50 updates later.
  ageCribList(list, 142, 600, draws([0, 0, 0, 200]));
  assert.deepEqual(list, {status: 1, time: 0, next: 192});
  // Asleep it needs more than rand2(10, 20) minutes: 19 are not more than 20 (word 40), 21 are, and the 75 percent
  // chance makes it cry.
  list.next = 0;
  ageCribList(list, 300, 19 * 60, draws([0, 0, 40]));
  assert.deepEqual(list, {status: 1, time: 0, next: 300});
  ageCribList(list, 400, 21 * 60, draws([0, 0, 40, 0]));
  assert.deepEqual(list, {status: 3, time: 0, next: 450});
  // Crying, it falls asleep at a 1 percent chance.
  list.next = 0;
  ageCribList(list, 500, 0, draws([0, 4]));
  assert.deepEqual(list, {status: 3, time: 0, next: 500});
  ageCribList(list, 600, 0, draws([0, 0]));
  assert.deepEqual(list, {status: 1, time: 0, next: 650});
});

// The crib's three ledges as Area_Nursery::RealInitArea sets them (tools/babyz/nursery_crib.py CRIB_LEDGES).
const LEDGES = "715,0,880,250,785,285,2;595,0,790,250,675,285,-7;785,0,980,250,900,285,7";
// The pose view's groups of the crib and of sleep (tools/babyz/entry_animation.py CRIB_GROUPS): frames, the states
// the group plays between, which its first frame carries, and the pickup its frames start. Action 20 has 26 frames.
const GROUPS = {
  "landing-": [26, "6,3", "held-repickup-"],
  "crib-3-24-": [1, "3,24", "held-repickup-"], "crib-sit-": [1, "24,24", "held-repickup-"],
  "crib-24-3-": [1, "24,3", "held-repickup-"], "crib-yawn-": [1, "3,3", "held-repickup-"],
  "crib-lie-back-": [1, "3,23", "crib-lift-back-"], "crib-23-49-": [1, "23,49", "crib-lift-back-"],
  "crib-sleep-back-": [1, "49,49", "crib-lift-back-"], "crib-stir-back-": [1, "49,49", "crib-lift-back-"],
  "crib-49-23-": [1, "49,23", "crib-lift-back-"], "crib-wake-back-": [1, "23,4", "crib-lift-sit-"],
  "crib-4-3-": [1, "4,3", "held-repickup-"], "crib-lie-tummy-": [1, "3,27", "crib-lift-tummy-"],
  "crib-27-50-": [1, "27,50", "crib-lift-tummy-"], "crib-sleep-tummy-": [1, "50,50", "crib-lift-tummy-"],
  "crib-stir-tummy-": [1, "50,50", "crib-lift-tummy-"], "crib-50-27-": [1, "50,27", "crib-lift-tummy-"],
  "crib-stretch-tummy-": [1, "27,27", "crib-lift-tummy-"], "crib-crawl-tummy-": [1, "27,27", "crib-lift-tummy-"],
  "crib-wake-tummy-": [1, "27,3", "held-repickup-"], "crib-lift-back-": [2, "23,6", "held-repickup-"],
  "crib-lift-tummy-": [2, "27,6", "held-repickup-"], "crib-lift-sit-": [2, "4,6", "held-repickup-"],
  "held-6-62-": [1, "6,62", "held-repickup-"], "held-asleep-still-": [1, "62,62", "held-repickup-"],
  "held-asleep-moving-": [1, "62,62", "held-repickup-"], "held-asleep-rise-": [1, "6,62", "held-repickup-"],
  "held-62-6-": [1, "62,6", "held-repickup-"], "drop-asleep-": [2, "62,50", "crib-lift-tummy-"],
  "held-shaken-": [1, "6,6", "held-repickup-"],
};
// The Clothes Closet's changing table as Area_ClothesCloset::RealInitArea sets it (tools/babyz/changing_table.py
// CHANGING_TABLE), and its groups (tools/babyz/entry_animation.py TABLE_GROUPS) as a pose view that also holds the
// crib's groups has them: actions 356 and 429 play with the crib's groups. Action 431 has 16 frames here.
const TABLE = "0,0,265,235,80,187,60";
const TABLE_GROUPS = {
  "table-drop-": [16, "6,27", "held-repickup-"], "table-428-": [1, "27,27", "crib-lift-tummy-"],
  "table-441-": [2, "27,27", "crib-lift-tummy-"], "table-27-58-": [1, "27,58", "crib-lift-tummy-"],
  "table-582-0-": [1, "58,58", "crib-lift-tummy-"], "table-582-1-": [1, "58,58", "crib-lift-tummy-"],
  "table-582-2-": [1, "58,58", "crib-lift-tummy-"], "table-58-27-": [1, "58,27", "crib-lift-tummy-"],
};
const TABLE_ACTIONS = {431: ["table-drop-"], 356: ["crib-stretch-tummy-"], 428: ["table-428-"], 441: ["table-441-"],
                       582: ["table-582-0-", "table-582-1-", "table-582-2-"], 429: ["crib-lift-tummy-"]};
// The cry of a baby that wants off the table (tools/babyz/entry_animation.py TABLE_CRY_GROUPS): the groups of the
// transitions between states 27 and 41 and of the actions metascript 633 plays there, each one frame here, with the
// crib's group for 483's first script, and metascripts 633 and 630 as the pose view holds them. Each of 633's nine
// scripts plays 630, which pushes the vocal action 112 or 113 on the baby's layer, then one action.
const TABLE_CRY_GROUPS = {
  "table-27-41-": [1, "27,41", "crib-lift-tummy-"], "table-425-": [1, "41,41", "crib-lift-tummy-"],
  "table-427-0-": [1, "41,41", "crib-lift-tummy-"], "table-427-1-": [1, "41,41", "crib-lift-tummy-"],
  "table-41-27-": [1, "41,27", "crib-lift-tummy-"], "table-483-1-": [1, "27,27", "crib-lift-tummy-"],
};
const TABLE_CRY_ACTIONS = {425: ["table-425-"], 427: ["table-427-0-", "table-427-1-"],
                           483: ["crib-crawl-tummy-", "table-483-1-"]};
const TABLE_CRY_SCRIPTS = {
  633: [356, 356, 356, 428, 425, 427, 441, 483, 582].map((action, script) =>
    [["playAction2", 630, 1], ["playAction2", action, script < 3 || action === 425 ? ["rand2", 2, 4] : 1]]),
  630: [112, 113].map(vocal => [["playLayeredVocalAction3", vocal, 1, 0]]),
  634: [428, 427, 441, 582].map(action => [["playAction2", 66, ["rand2", 0, 1]], ["playAction2", action, 1]]),
  66: [23, 24].map(vocal => [["playLayeredVocalAction3", vocal, 1, 0]]),
};
// The Clothes Closet's tub: its sit point, 10 pixels below the middle of its picture (tools/babyz/bathtub.py), the
// frames of its slosh groups, and the bath's groups (tools/babyz/entry_animation.py BATH_GROUPS) as a pose view that
// also holds the crib's has them: the transitions between states 3 and 24 play with the crib's groups. Action 435 has
// 20 frames here, the lift 2 and every other group 1. Metascripts 500 and 629 play one action each here, 535 and 294.
const TUB = "500,610", SLOSH = "22,24,21";
const BATH_GROUPS = {
  "bath-drop-": [20, "6,42", "bath-lift-"], "bath-42-3-": [1, "42,3", "held-repickup-"],
  "bath-3-25-": [1, "3,25", "held-repickup-"], "bath-25-3-": [1, "25,3", "held-repickup-"],
  "bath-lift-": [2, "42,6", "held-repickup-"],
  ...Object.fromEntries([["499", 5, "3,3"], ["294", 4, "25,25"], ["535", 2, "3,3"]].flatMap(
    ([action, count, states]) => Array.from({length: count}, (_, script) =>
      [`bath-${action}-${script}-`, [1, states, "held-repickup-"]]))),
};
const BATH_ACTIONS = {
  435: ["bath-drop-"], 442: ["bath-lift-"],
  ...Object.fromEntries([[499, 5], [294, 4], [535, 2]].map(([action, count]) =>
    [action, Array.from({length: count}, (_, script) => `bath-${action}-${script}-`)])),
};
const BATH_SCRIPTS = {500: [[["playAction2", 535, 1]]], 629: [[["playAction2", 294, 1]]]};
// Metascript 501, which a scrubbed baby plays, and its action 66 (tools/babyz/entry_animation.py
// BATH_SCRUB_METASCRIPTS), with the follow-up's action 46 and the poop's action 64 in state 13 and the transitions to
// it and back, which 501 plays.
const SCRUB_TURN = [["lookAtUser0"], ["cueCode1", 7], ["playAction2", 66, ["rand2", 0, 1]]];
const SCRUB_SCRIPTS = {
  501: [64, 46, 46].map(action => [...SCRUB_TURN, ["playAction2", action, 1]]),
  66: [23, 24].map(vocal => [["playLayeredVocalAction3", vocal, 1, 0]]),
};
const SCRUB_GROUPS = {
  "follow-46-0-": [1, "13,13", "held-repickup-"], "follow-46-1-": [2, "13,13", "held-repickup-"],
  "follow-3-13-": [1, "3,13", "held-repickup-"], "follow-13-3-": [1, "13,3", "held-repickup-"],
  "poop-64-": [2, "13,13", "held-repickup-"],
};
// The tub's draw rectangle, whose middle lies 10 pixels above its sit point (tools/babyz/bathtub.py), and the frames of
// its drip's group, three here.
const TUB_RECT = "381,545,619,655", DRIP = 3;

// A Nursery 1024 by 768 with its floor at y 600 and the baby's place in it. Every frame has ball 81 at its origin,
// its hold and grab centers there and ball 70 five pixels below it. `entry` binds the whole pose view instead. With
// `table` the room is the Clothes Closet, whose scene names the changing table and no crib, every frame draws ball 70
// with a radius of 6 in front of ball 81, and the baby starts in a dirty diaper. With `cry` as well the pose view holds
// the cry on the table, without the baby's voice. With `bath` the room is the Clothes Closet too, whose scene names the
// tub's sit point, the pose view holds the bath and the tub's front, which the page draws over the baby (front()) and
// which shows a frame of its slosh groups (slosh()), and the baby starts in a dirty diaper. With `scrub` as well the
// page plays metascript 501 for a baby scrubbed in the tub. With `tub` as well the scene names the tub's draw
// rectangle, so that the page runs the tub's update, and the front holds the drip's frames (drip()). The page draws
// the baby's eyelids, as asks() tells. With `feels` the baby keeps its emotions, and a draw past the last word takes
// word 0. With `live` the page draws every frame, so that the baby turns, and answers each new turn with a move of the
// model origin by `shift`. `clothes` holds the clothes the live drawing keeps, as createWardrobe gives them, and
// answers about them. `bubbles` is the room's bubble layer, into which the tub and the bubble suit of a baby lifted
// out of the tub blow.
function nursery({words = [], energy = 60, brain3 = 50, entry = false, table = false, cry = false, bath = false,
                  scrub = false, tub = false, live = false, shift = null, feels = false, performance, clothes,
                  bubbles, brain6, slide = false, couch = false, pillow = null, biorhythms = false, floating = [],
                  shared, mainDocument, prefix = "playmate1-", cribScripts = false, careVoice = false,
                  tummyWake = false, tickle = false, visit, join} = {}) {
  const handlers = {}, listeners = {}, children = shared?.children ?? [], closet = table || bath;
  const remove = node => { if (children.includes(node)) children.splice(children.indexOf(node), 1); };
  const scene = shared ?? {
    dataset: closet ? {...table && {changingTable: TABLE}, ...bath && {bathtub: TUB, bathtubSlosh: SLOSH},
                       ...tub && {bathtubRect: TUB_RECT, bathtubDrip: String(DRIP)}, room: "Clothes Closet"}
      : couch ? {room: "Family Room", couch: "100,120,290,300,195,275,-26;0,135,200,315,105,290,-32;0,170,140,350,50,325,-36"}
      : slide ? {room: "Back Yard", slide: "150,100,325,225,250,220,-26"} : {room: "Nursery", cribLedges: LEDGES}, children,
    addEventListener: (type, handler) => { handlers[type] = handler; },
    querySelectorAll: selector => pillow && selector.startsWith(".movable-toy:not([display])") ? [pillow] : [],
    closest: () => null, setPointerCapture() {},
    querySelector: selector => !closet && selector === "img[data-crib-front]" ? front
      : selector === ".toy-bubbles [data-bubble-layer]" ? bubbles ?? null
      : floating.find(toy => selector === `[data-tub-slot="${toy.dataset.tubSlot}"]`) ?? null,
    insertBefore(node, before) { remove(node); children.splice(children.indexOf(before), 0, node); },
    append(node) { remove(node); children.push(node); },
  };
  const layer = name => ({name, get parentNode() { return children.includes(this) ? scene : null; },
                          get nextSibling() { return children[children.indexOf(this) + 1] ?? null; }});
  const front = layer("crib front");
  const overlay = Object.assign(layer("baby"), {
    getScreenCTM: () => ({inverse: () => ({left: 0, top: 0})}),
    viewBox: {baseVal: {x: 0, y: 0, width: 1024, height: 768}},
    createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }}),
    // What the page draws over the baby.
    drawn: [], append(node) { this.drawn.push(node); },
  });
  if (!children.length) children.push(layer("backdrop"), front, layer("toy"));
  children.push(overlay);
  const attributes = new Map([["href", "#entry-reference-0"], ["transform", "translate(500 300)"]]);
  const room = {
    dataset: {floorCell: "1024", roomFloors: "600"}, closest: () => scene, ownerSVGElement: overlay,
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, String(value)),
    removeAttribute: name => attributes.delete(name),
    // The pose's own coordinates for the ball hit test.
    getScreenCTM: () => ({inverse: () => {
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(attributes.get("transform")).map(Number);
      return {left: x, top: y};
    }}),
  };
  const hitBalls = closet ? "[[81,0,0,12],[70,0,5,6]]" : tickle ? "[[81,0,0,12],[63,0,-16,6]]" : "[[81,0,0,12]]";
  const frame = extra => ({dataset: {hitBalls, grabCenter: "0,0", holdCenter: "0,0", landingBall: "0,5",
                                     frameHeight: "24", ...pillow && {pillowBall: "3,9"}, ...extra}});
  // The page that binds the entry makes the baby's state itself, so it draws no eyes and its baby never glances.
  const nodes = {"baby-touch": {}, ...(entry ? {} : {"baby-eyes": {}}),
                 "baby-energy": {dataset: {energy: String(energy), brain3: String(brain3)}, textContent: ""}};
  if (visit) nodes["babyz-storage"] = visit;
  if (brain6 !== undefined) nodes["baby-energy"].dataset.brain6 = String(brain6);
  for (const id of ["entry-reference-0", "held-reference-0", "held-repickup-0", "held-still-0", "held-moving-0",
                    "planner-0"]) nodes[id] = frame({});
  const groups = {...GROUPS, ...(table ? TABLE_GROUPS : {}), ...(cry ? TABLE_CRY_GROUPS : {}),
                  ...(bath || couch || cribScripts ? BATH_GROUPS : {}),
                  ...(scrub || couch || cribScripts || tickle ? SCRUB_GROUPS : {})};
  for (const [prefix, [count, states, pickupSequence]] of Object.entries(groups)) {
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame({pickupSequence, ...(i ? {} : {states})});
  }
  if (careVoice) nodes["baby-voice"] = {dataset: {babble: "25"}};
  if (biorhythms || tickle) {
    nodes["reach-0"] = frame({states: "3,30"});
    nodes["entry-reference-0"].dataset.states = "24,24";
    nodes["planner-0"].dataset.states = "3,24";
    const scripts = {frames: {2: "crib-sit-"}, actions: {}};
    if (biorhythms) scripts.actions[360] = [[["playAction2", 2, 1]]];
    if (tickle) {
      // The head stroke plays action 686, with its transitions to and from the sitting pose.
      scripts.tickle = {groups: {686: "tickle-686-"}};
      scripts.frames[64] = "poop-64-";
      scripts.variants = {46: ["follow-46-0-", "follow-46-1-"]};
      nodes["tickle-3-69-0"] = frame({states: "3,69"});
      nodes["tickle-686-0"] = frame({states: "69,69"});
      nodes["tickle-69-3-0"] = frame({states: "69,3"});
    }
    nodes["baby-scripts"] = {dataset: {scripts: JSON.stringify(scripts)}};
  }
  if (shared?.dataset.chairSit) {
    nodes["chair-drop-0"] = frame({states: "6,42"});
    nodes["chair-sit-0"] = frame({states: "42,42"});
  }
  if (pillow) {
    const actions = {577: [[["playAction2", 2, 3]]]};
    nodes["baby-scripts"] = {dataset: {scripts: JSON.stringify({pillow: true, actions, frames: {2: "crib-sit-"}})}};
    if (careVoice) {
      const entries = [{talk: [[0, [0]]], words: [[0, "ball"]]}];
      nodes["babyz-voice-words"] = {textContent: JSON.stringify({concepts: [{concept: 88, entries}]})};
    }
    nodes["planner-0"].dataset.states = "3,24";
    for (let i = 0; i < 17; i++) nodes["table-drop-" + i] = frame({states: "6,27", pickupSequence: "crib-lift-tummy-"});
    for (const action of [24, 25, 34, 111, 112, 118]) {
      nodes["layered-" + action] = {dataset: {frames: "0", voice: ""},
                                    children: [{dataset: {layerFrame: "0", script: "0", sound: String(action)}}]};
    }
  }
  if (couch || cribScripts) {
    // The couch shares the bath's groups. Play one short script per action, with the first sit of 577
    // behind the transition in planner-0 and the tickle's 64 behind the transition to state 13.
    const actions = {577: [[["playAction2", 578, 1], ["playAction2", 2, 3]]], 578: [[["lookAtUser0"]]],
                     628: [[["playAction2", 294, 1]]], 635: [[["playAction2", 64, 1]]]};
    if (cribScripts) {
      // The shared house pose also gives the crib another way to sit and a cry before 294 or 535.
      actions[577].push([["playAction2", 578, 1], ["playAction2", 64, 1], ["playAction2", 2, 1]]);
      actions[578].push([["lookAtRandomPt0"]]);
      actions[628] = [294, 535].map(action => [["playAction2", 630, 1], ["playAction2", action, action === 294 ? 2 : 1]]);
      actions[630] = TABLE_CRY_SCRIPTS[630];
      nodes["baby-voice"] = {dataset: {babble: "25"}};
      for (const sound of [112, 113]) {
        nodes["layered-" + sound] = {dataset: {frames: "2", voice: ""},
                                    children: [{dataset: {layerFrame: "0", sound: String(sound)}}]};
      }
    }
    nodes["couch-actions"] = {dataset: {actions: JSON.stringify({294: BATH_ACTIONS[294], 535: BATH_ACTIONS[535]})}};
    nodes["baby-scripts"] = {dataset: {scripts: JSON.stringify({actions, frames: {2: "crib-sit-", 64: "poop-64-"}})}};
    nodes["planner-0"].dataset.states = "3,24";
  }
  if (slide) {
    for (const [prefix, count, states] of [["slide-3-60-", 9, "3,60"], ["slide-down-", 9, "60,60"],
                                           ["slide-sit-", 20, "60,3"], ["slide-back-", 20, "60,23"],
                                           ["walk-23-4-", 1, "23,4"]]) {
      for (let i = 0; i < count; i++) nodes[prefix + i] = frame({states, pickupSequence: "held-repickup-"});
    }
    nodes["planner-0"].dataset.states = "3,24";
    if (careVoice) {
      const slideLayers = {"slide-sit-6": "before", "slide-back-0": "before", "slide-back-5": "after"};
      nodes["baby-scripts"] = {dataset: {scripts: JSON.stringify({actions: {}, frames: {}, slideLayers})}};
      for (const id of ["slide-sit-6", "slide-back-5"]) nodes[id].dataset.scuffle = "true";
    }
    nodes["layered-681"] = {dataset: {frames: "0", voice: ""},
                            children: [{dataset: {layerFrame: "0", script: "0", sound: "2452"}}]};
  }
  if (tummyWake) {
    const wakeLayers = {"crib-wake-tummy-21": "before"};
    nodes["baby-scripts"] = {dataset: {scripts: JSON.stringify({actions: {}, frames: {}, wakeLayers})}};
    for (const [prefix, count] of [["crib-crawl-tummy-", 37], ["table-483-1-", 35], ["crib-wake-tummy-", 40]]) {
      const wake = prefix === "crib-wake-tummy-";
      for (let i = 0; i < count; i++) {
        nodes[prefix + i] = frame({states: wake ? "27,3" : "27,27",
                                  pickupSequence: wake ? "held-repickup-" : "crib-lift-tummy-"});
      }
    }
    nodes["crib-wake-tummy-21"].dataset.cueMask = String(1 | (1 << 24));
  }
  if (careVoice && (slide || tummyWake)) {
    // Script zero of each CU action. The sounds follow one and two silent frames.
    for (const [action, frames, layerFrame, sound] of [[109, "11", "1", "188"], [110, "10", "2", "335"]]) {
      nodes["layered-" + action] = {dataset: {frames, voice: ""},
                                   children: [{dataset: {layerFrame, script: "0", sound}}]};
    }
  }
  if (table) {
    nodes["table-actions"] = {dataset: {actions: JSON.stringify({...TABLE_ACTIONS, ...(cry ? TABLE_CRY_ACTIONS : {})})}};
    nodes["held-audio"] = {dataset: {diaperStatus: "1"}};
  }
  if (bath) {
    nodes["bath-actions"] = {dataset: {actions: JSON.stringify(BATH_ACTIONS)}};
    nodes["bathtub-front"] = {};
    // The front's frames of each slosh state, the first SloshSmall frame shown (tools/babyz/bathtub.py).
    SLOSH.split(",").forEach((count, state) => {
      for (let index = 0; index < Number(count); index++) {
        const shown = new Map(state || index ? [["display", "none"]] : []);
        nodes[`bathtub-slosh-${state}-${index}`] = {getAttribute: key => shown.get(key) ?? null,
                                                    setAttribute: (key, value) => shown.set(key, String(value)),
                                                    removeAttribute: key => shown.delete(key)};
      }
    });
    // The drip's group and its frames, all hidden (tools/babyz/bathtub.py).
    if (tub) {
      for (const id of ["bathtub-drip", ...Array.from({length: DRIP}, (_, index) => "bathtub-drip-" + index)]) {
        const shown = new Map([["display", "none"]]);
        nodes[id] = {getAttribute: key => shown.get(key) ?? null,
                     setAttribute: (key, value) => shown.set(key, String(value)),
                     removeAttribute: key => shown.delete(key)};
      }
    }
    nodes["held-audio"] = {dataset: {diaperStatus: "1"}};
  }
  if (live) for (const node of Object.values(nodes)) if (node.dataset?.hitBalls) node.dataset.liveFrame = "0";
  if (cry || bath) {
    const actions = {...cry && TABLE_CRY_SCRIPTS, ...bath && BATH_SCRIPTS, ...scrub && SCRUB_SCRIPTS};
    const played = scrub ? {frames: {64: "poop-64-"}, variants: {46: ["follow-46-0-", "follow-46-1-"]}} : {frames: {}};
    nodes["baby-scripts"] = {dataset: {scripts: JSON.stringify({actions, ...played})}};
  }
  const timers = [];
  let time = 1_800_000_000_000;
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) {
      if (slide || couch || pillow) clock.delay = delay;
      else assert.equal(delay, 30);
      timers.push(callback);
      return callback;
    },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random: () => (feels && !words.length ? 0 : draws(words)()) / 32768},
    Date: {now: () => time},
    performance,
  };
  const events = [], {hear: hearLook, looks} = lookList();
  let drawnAt = "0";
  const doc = {addEventListener(type, handler) { listeners[type] = handler; },
    getElementById: id => nodes[id] ?? null, createElementNS: (namespace, name) => {
    const attributes = new Map();
    return {name, getAttribute: key => attributes.get(key) ?? null, removeAttribute: key => attributes.delete(key),
            setAttribute: (key, value) => attributes.set(key, String(value))};
  }, dispatchEvent(event) {
    hearLook(event);
    if (clothes && event.type === "babyz-baby-clothes") {
      const {put, take, table, need, all, suit} = event.detail, answer = {};
      if (put) answer.done = clothes.put(put);
      if (take !== undefined) answer.taken = clothes.take(take, table);
      if (need) clothes.need();
      if (all) answer.removed = clothes.takeAll().map(name => ({name, kind: CLOTHES[name].kind}));
      if (suit) answer.done = clothes.suit();
      Object.assign(event.detail, answer, {kind: CLOTHES[put ?? answer.taken]?.kind, state: clothes.state(),
                                           balls: clothes.balls(), diapered: clothes.diapered(),
                                           kinds: clothes.state().worn.map(name => CLOTHES[name].kind),
                                           suited: clothes.suited()});
      return true;
    }
    if (shift && event.type === "babyz-baby-frame" && baby.turn() !== drawnAt) {
      drawnAt = baby.turn();
      event.detail.shift = shift;
    }
    events.push([event.type.replace(/^babyz-/, ""), event.detail]);
    return true;
  }};
  if (mainDocument) {
    doc.mainDocument = mainDocument;
    doc.prefix = prefix;
    for (const [id, node] of Object.entries(nodes)) node.id = doc.prefix + id;
    room.setAttribute("href", "#" + doc.prefix + "entry-reference-0");
  }
  let binding, state;
  if (join) {
    nodes["room-entry-pose"] = room;
    room.setAttribute("display", "none");
    doc.visible = () => room.getAttribute("display") !== "none";
    const detail = {doc, pose: room, index: 1, count: 2};
    join.listeners["babyz-bind-playmate"]({detail});
    binding = detail.binding;
  } else if (entry) {
    const control = () => ({addEventListener(type, handler) { this[type] = handler; }});
    Object.assign(nodes, {"pose-frame": control(), "pose-play": control(), "pose-number": {}, "room-entry-pose": room});
    const poses = [{dataset: {frame: "0"}, setAttribute() {}, removeAttribute() {}}];
    Object.assign(doc, {
      querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? poses : [],
    });
    words.unshift(...Array(151).fill(0)); // Script table and starting position.
    bindEntryPlayback(doc, clock);
  } else {
    state = unmindful(createBabyState(doc, () => 0, () => binding));
    if (cribScripts || careVoice) state.voice.wait = 100; // Keep spontaneous chatter out of the drop and the first two actions.
    if (!feels) unfeeling(state);
    binding = bindBabyPicking(doc, room, () => {}, clock, () => events.push(["cue"]),
                              detail => events.push(["scuffle", detail]), goal => events.push(["resume", goal]),
                              (type, detail) => events.push([type, detail]), state);
  }
  const event = (type, clientX, clientY) => ({type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                              buttons: type === "pointerup" ? 0 : 1, target: scene});
  const baby = {
    doc, room, nodes, events, timers, words, binding, listeners, looks, state, clock, line: nodes["baby-energy"],
    layers: () => children.map(node => node.name),
    drawing() {
      const detail = {};
      handlers["babyz-draw-order"]({detail});
      return detail;
    },
    href: () => attributes.get("href").slice(1), transform: () => attributes.get("transform"),
    // The turn the page shows the baby at, which it gives the place once it changes, and so its roll.
    turn: () => attributes.get("data-turn") ?? "0", roll: () => attributes.get("data-roll") ?? "0",
    touch: () => nodes["baby-touch"].textContent, diaper: () => nodes["held-audio"]?.dataset.diaperStatus,
    // What the page draws over the baby, each by what it shows and whether it is hidden.
    front: () => overlay.drawn.map(node => [node.getAttribute("href"), node.getAttribute("display")]),
    // The frames of the tub's front that the page shows, each as its state and index.
    slosh: () => Object.entries(nodes).filter(([id, node]) => id.startsWith("bathtub-slosh-") &&
                                              node.getAttribute("display") !== "none")
      .map(([id]) => id.replace("bathtub-slosh-", "")),
    // The drip that the front shows: the place of its group and the index of each frame shown, or none while the group
    // is hidden.
    drip: () => nodes["bathtub-drip"].getAttribute("display") === "none" ? [] : [
      nodes["bathtub-drip"].getAttribute("transform"),
      ...Array.from({length: DRIP}, (_, index) => index)
        .filter(index => nodes["bathtub-drip-" + index].getAttribute("display") !== "none")],
    later: seconds => { time += 1000 * seconds; },
    tubEvent: (type, detail) => handlers["babyz-tub-" + type]({detail}),
    press: (x, y, input) => handlers.pointerdown(Object.assign(event("pointerdown", x, y), input)),
    // A garment let go with its draw point at (x, y): whether the baby takes it.
    drop(garment, x, y) {
      const asked = new CustomEvent("babyz-clothes-drop", {cancelable: true, detail: {garment, point: [x, y]}});
      handlers["babyz-clothes-drop"](asked);
      return asked.defaultPrevented;
    },
    move: (x, y) => handlers.pointermove(event("pointermove", x, y)),
    release: (x, y) => handlers.pointerup(event("pointerup", x, y)),
    // The movable toy module marks the toy the hand holds on the scene: one of `kind`, 36 pixels square, with its
    // top-left at (x, y). letGo takes it out of the hand.
    hold(kind, x, y) {
      const square = {getAttribute: key => ({x: "0", y: "0", width: "36", height: "36"})[key] ?? null};
      nodes[kind] = {id: kind, dataset: {toyKind: kind}, querySelectorAll: () => [square],
                     getAttribute: key => key === "transform" ? `translate(${x} ${y})` : null};
      scene.dataset.heldToy = kind;
    },
    letGo: () => { delete scene.dataset.heldToy; },
    tick() {
      assert.equal(timers.length, 1);
      timers.shift()();
      return attributes.get("href").slice(1);
    },
    ticks: count => Array.from({length: count}, () => baby.tick()),
    kinds: kind => events.filter(([type]) => type === kind).map(([, detail]) => detail),
    // What the page asked of the eyelids since the last look: an expression with the tired level, and true where the
    // lids go there at once, or the fudger a script aims with its target.
    asks: () => events.filter(([type]) => type === "baby-eyes").slice(baby.looked).map(([, detail]) => {
      baby.looked++;
      return detail.fudger ? [detail.fudger, detail.target] :
        [detail.expression, detail.tired, ...(detail.now ? [true] : [])];
    }),
    looked: 0,
  };
  return baby;
}

// What a drop away from the ledges draws: the turn it lands at, 0 for word 40, and whether the baby looks at a block.
const DROP = [40, 0];

// Carried from (500, 300) and let go with ball 70 at (800, 205), inside the first ledge.
function putToBed(baby) {
  baby.press(500, 300);
  baby.move(800, 200);
  baby.release(800, 200);
  return baby;
}

test("a baby let go above the crib glides to the ledge's sit point during action 20, under the crib's front", () => {
  // The crib's sound, then action 577's look, the first of four for word 0, its rand2(3, 8), 5 for word 8, and the
  // rand2(60, 120) wait drawn after it.
  const baby = nursery({words: [9, 0, 8, 0]});
  baby.press(500, 300);
  baby.move(600, 325);
  // The final movement reaches the crib only on pointerup. Count it once, before the glide.
  baby.release(800, 200);
  assert.equal(baby.href(), "landing-0");
  assert.equal(baby.transform(), "translate(800 200)");
  assert.deepEqual(baby.layers(), ["backdrop", "baby", "crib front", "toy"]);
  // Ball 70 glides from (800, 205) to the sit point (785, 285) in 25 updates.
  const glide = [...descentPositions([800, 200], [785, 280], 25)];
  for (let update = 1; update <= 25; update++) {
    assert.equal(baby.tick(), "landing-" + update);
    assert.equal(baby.transform(), `translate(${glide[update - 1][0]} ${glide[update - 1][1]})`);
    // Five updates before the glide's end the crib plays slot rand() % 7 of its list: 9 gives slot 2.
    assert.deepEqual(baby.kinds("crib-sound"), update < 20 ? [] : [2], String(update));
  }
  assert.deepEqual(baby.kinds("resume"), []);
  // The update that finds action 20 finished starts state 26 with action 577's sits behind the transition from
  // state 3 to 24, and holds ball 70 on the sit point.
  assert.equal(baby.tick(), "crib-3-24-0");
  assert.deepEqual(baby.kinds("resume"), ["inCrib"]);
  assert.equal(baby.transform(), "translate(785 280)");
  assert.deepEqual(baby.ticks(5), Array(5).fill("crib-sit-0"));
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.layers(), ["backdrop", "baby", "crib front", "toy"]);
});

// The Say controls and the microphone both dispatch babyz-voice-word to the visible baby.
function sayToBaby(baby, concept) {
  baby.listeners["babyz-voice-word"]({detail: {concept}});
}

test("a held baby hears praise and Shh and can stop crying without being put down", () => {
  const baby = nursery({careVoice: true, words: Array(100).fill(0)});
  const {voice} = baby.state;
  baby.press(500, 300);
  assert.equal(voice.soothed, 2);
  sayToBaby(baby, 3);
  sayToBaby(baby, 7);
  // Automatic looking is off in the hand, so the praise asks for no giggle.
  assert.deepEqual([voice.soothed, voice.token], [6, -1]);
  sayToBaby(baby, 4);
  assert.deepEqual([voice.soothed, voice.disciplined], [3, 1]);
  sayToBaby(baby, 4);
  // On the third No the 10 percent draw misses and the 75 percent cry draw passes.
  baby.words.unshift(40, 0);
  sayToBaby(baby, 4);
  assert.deepEqual(baby.kinds("crying-stage"), [{stage: 0}]);
  for (let i = 0; i < 4; i++) sayToBaby(baby, 7);
  assert.equal(voice.soothed, 12);
  baby.tick();
  assert.deepEqual(baby.kinds("crying-stage"), [{stage: 0}, {stage: -1}]);
  assert.equal(baby.room.dataset.held, "true");
});

test("a sound without a word reaches the held baby on its active updates", () => {
  const baby = nursery({careVoice: true, words: Array(500).fill(0)});
  baby.press(500, 300);
  baby.listeners["babyz-voice-sound"]({detail: {loud: true}});
  baby.tick();
  const {voice} = baby.state;
  assert.deepEqual([voice.soothed, voice.soothedAt], [3, 1]);
  baby.ticks(28);
  assert.equal(voice.soothedAt, 1);
  baby.tick();
  assert.deepEqual([voice.soothedAt, baby.state.ticks], [30, 0]);
});

test("praise in the crib plays a giggle and feedback leaves the baby in the crib", () => {
  const baby = putToBed(nursery({careVoice: true, words: Array(120).fill(0)}));
  const {voice} = baby.state;
  baby.nodes["layered-24"] = {dataset: {frames: "1", voice: ""},
                              children: [{dataset: {layerFrame: "0", sound: "24"}}]};
  baby.ticks(26);
  assert.deepEqual(baby.kinds("resume"), ["inCrib"]);
  sayToBaby(baby, 7);
  sayToBaby(baby, 3);
  assert.deepEqual([voice.soothed, voice.token], [6, 24]);
  baby.tick();
  assert.deepEqual(baby.kinds("baby-voice"), ["24"]);
  sayToBaby(baby, 4);
  assert.deepEqual([voice.soothed, voice.token, voice.disciplined], [3, 112, 1]);
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["inCrib"]);
  baby.room.setAttribute("display", "none");
  sayToBaby(baby, 7);
  assert.equal(voice.soothed, 3);
});

test("soothing fades on the 420th shell update in the crib only when the baby is in the current room", () => {
  for (const [start, loss] of [[418, 1], [419, 0]]) {
    const baby = putToBed(nursery({careVoice: true, energy: 20, words: [...TO_SLEEP, ...Array(80).fill(0)]}));
    assert.equal(baby.ticks(36).at(-1), "crib-sleep-back-0");
    const {voice} = baby.state;
    baby.state.developmentTicks = start;
    sayToBaby(baby, 7);
    const before = voice.soothed;
    assert.equal(baby.binding.staysBehind(), true);
    baby.tick();
    assert.equal(voice.soothed, before);
    baby.binding.resume();
    baby.tick();
    assert.equal(voice.soothed, before - loss);
  }
});

test("a correction reaches a sleeping baby in the crib without starting a cry", () => {
  const baby = putToBed(nursery({careVoice: true, energy: 20, words: [...TO_SLEEP, ...Array(80).fill(0)]}));
  assert.equal(baby.ticks(36).at(-1), "crib-sleep-back-0");
  baby.state.voice.disciplined = 2;
  baby.words.unshift(40, 0);
  sayToBaby(baby, 4);
  assert.equal(baby.state.voice.disciplined, 3);
  assert.deepEqual(baby.kinds("crying-stage"), []);
  assert.equal(baby.tick(), "crib-sleep-back-0");
});

test("a baby on the couch hears praise, Shh and a correction without leaving the seat", () => {
  const baby = sitOnCouch(110, 180, {careVoice: true, words: Array(200).fill(0)});
  baby.ticks(26);
  assert.deepEqual(baby.kinds("resume"), ["sitOnCouch"]);
  const {voice} = baby.state, before = voice.soothed;
  sayToBaby(baby, 7);
  sayToBaby(baby, 3);
  assert.deepEqual([voice.soothed, voice.token], [before + 4, 24]);
  baby.tick();
  sayToBaby(baby, 4);
  assert.deepEqual([voice.soothed, voice.token, voice.disciplined], [before + 1, 112, 1]);
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["sitOnCouch"]);
  baby.room.setAttribute("display", "none");
  sayToBaby(baby, 7);
  assert.equal(voice.soothed, before + 1);
});

test("a baby on the changing table hears praise and a loud sound with automatic looks off", () => {
  const baby = layOnTable(nursery({table: true, careVoice: true, words: Array(200).fill(0)}));
  baby.ticks(16);
  assert.deepEqual(baby.kinds("resume"), ["changingTable"]);
  const {voice} = baby.state, before = voice.soothed;
  sayToBaby(baby, 3);
  assert.deepEqual([voice.soothed, voice.token], [before + 1, -1]);
  baby.tick();
  baby.listeners["babyz-voice-sound"]({detail: {loud: true}});
  baby.tick(); // The 25 percent soothing draw passes without a voice request.
  assert.deepEqual([voice.soothed, voice.token], [before + 2, -1]);
  assert.deepEqual(baby.kinds("resume"), ["changingTable"]);
});

test("a baby on the slide hears praise without replacing the queued cheer", () => {
  const baby = shareSeat({slide: "150,100,325,225,250,220,-26", room: "Back Yard"},
                         {slide: true, careVoice: true}, 200, 150)();
  baby.ticks(26);
  assert.deepEqual(baby.kinds("resume"), ["slideDownSlide"]);
  const {voice} = baby.state, before = voice.soothed;
  assert.equal(voice.token, 681);
  sayToBaby(baby, 3);
  assert.deepEqual([voice.soothed, voice.token], [before + 1, 681]);
  baby.tick();
  assert.deepEqual(baby.kinds("baby-voice"), ["2452"]);
});

test("a baby asleep on the floor hears Shh and stays asleep through a correction", () => {
  const baby = nursery({careVoice: true, biorhythms: true, energy: 9, brain3: 0, words: Array(100).fill(0)});
  baby.room.setAttribute("transform", "translate(500 600)");
  baby.state.diaper = {status: 0, time: 0, countdown: 1000, block: 0};
  baby.binding.entered();
  baby.ticks(15);
  assert.equal(baby.href(), "crib-sleep-back-0");
  const {voice} = baby.state, before = voice.soothed;
  sayToBaby(baby, 7);
  assert.equal(voice.soothed, before + 3);
  voice.disciplined = 2;
  baby.words.unshift(40, 0);
  sayToBaby(baby, 4);
  assert.deepEqual([voice.soothed, voice.disciplined, voice.token], [before, 3, -1]);
  assert.deepEqual(baby.kinds("crying-stage"), []);
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["babble", "sleep"]);
});

test("a baby in the tub stays outside the room's voice events", () => {
  const baby = putInTub(nursery({bath: true, careVoice: true, words: Array(200).fill(0)}));
  baby.ticks(20);
  assert.deepEqual(baby.kinds("resume"), ["bathtub"]);
  const before = baby.state.voice.soothed;
  sayToBaby(baby, 7);
  assert.equal(baby.state.voice.soothed, before);
});

test("Record Player broadcasts reach the room but stop when the bathtub takes over", () => {
  const baby = nursery({bath: true, careVoice: true, words: Array(200).fill(0)});
  const beat = event => {
    baby.looks();
    baby.binding.pushed({event, sprite: {type: 47, rect: [480, 670, 520, 710]}});
    return baby.looks().map(([kind]) => kind);
  };
  baby.binding.entered();
  assert.deepEqual(beat(13), ["follow"]);
  putInTub(baby);
  assert.deepEqual(beat(17), []);
  baby.ticks(20);
  assert.deepEqual(baby.kinds("resume"), ["babble", "bathtub"]);
  assert.deepEqual(beat(13), []);
  assert.deepEqual(beat(17), []);
});

test("the high chair keeps the seated baby out of the room's voice events", () => {
  const baby = shareSeat({chairSit: "150,250", room: "Kitchen"}, {careVoice: true}, 150, 150)();
  assert.equal(baby.tick(), "chair-sit-0");
  const before = baby.state.voice.soothed;
  sayToBaby(baby, 7);
  assert.equal(baby.state.voice.soothed, before);
});

test("the crib reads the transition and the first gesture frame in one update", () => {
  const baby = putToBed(nursery({cribScripts: true, words: [9, 4, 0, 0]}));
  baby.nodes["follow-3-13-0"].dataset.align = "";
  baby.nodes["poop-64-0"].dataset.align = "";
  baby.ticks(25);
  assert.deepEqual(baby.ticks(4), ["poop-64-1", "follow-13-3-0", "crib-3-24-0", "crib-sit-0"]);
  assert.equal(baby.transform(), "translate(785 280)");
  assert.deepEqual(baby.words, []);
});

test("a crib in the house can play a gesture between its look and its sit", () => {
  // Crib sound, second script of 577, a 60-second wait and a look at the player.
  const baby = putToBed(nursery({cribScripts: true, words: [9, 4, 0, 0]}));
  baby.ticks(25);
  assert.deepEqual(baby.ticks(6), ["follow-3-13-0", "poop-64-0", "poop-64-1", "follow-13-3-0",
                                  "crib-3-24-0", "crib-sit-0"]);
  assert.equal(baby.transform(), "translate(785 280)");
  assert.deepEqual([baby.kinds("baby-voice"), baby.words], [[], []]);
});

test("a crib in the house plays the cry before the baby's chosen gesture and keeps the sit point", () => {
  for (const [variant, sound, draws, frames] of [
    [0, "113", [4, 8, 12], ["bath-3-25-0", "bath-294-2-0", "bath-294-3-0"]],
    [4, "112", [0, 4], ["bath-535-1-0"]],
  ]) {
    const baby = putToBed(nursery({cribScripts: true, words: [9, 0, 0, 0]}));
    baby.state.lastSeatCry = 1;
    assert.equal(baby.ticks(29).at(-1), "crib-sit-0");
    assert.deepEqual(baby.kinds("baby-voice"), []);
    // A recent cry gives 628 its 75 percent chance. Its 630 picks 112 or 113 before the body actions.
    baby.words.push(296, variant, ...draws);
    assert.equal(baby.tick(), "crib-24-3-0");
    assert.deepEqual(baby.kinds("baby-voice"), [sound]);
    assert.deepEqual(baby.ticks(frames.length), frames);
    assert.equal(baby.transform(), "translate(785 280)");
    assert.deepEqual(baby.words, []);
    baby.press(785, 280);
    assert.equal(baby.href(), "held-repickup-0");
  }
});

function roomPillow(kind = "blue-pillow") {
  return {id: "attic-" + kind, dataset: {toyKind: kind, toySize: "100", drawRect: "-50,-20,50,20"}, x: 300, y: 635,
          getAttribute(key) { return key === "transform" ? `translate(${this.x} ${this.y})` : null; }};
}

function sitOnPillow(pillow, x = 300, y = 605, careVoice = false) {
  const baby = nursery({pillow, careVoice, words: Array(1200).fill(244)});
  baby.press(500, 300);
  baby.move(x, y);
  baby.release(x, y);
  return baby;
}

test("a pillow takes the bottom of the baby's rectangle only once it reaches the horizon", () => {
  // The bottom is 17 pixels below the hand. The horizon is 600 and the extended rectangle is (210,565)-(390,655).
  function onPillow(x, y, kind) {
    const baby = sitOnPillow(roomPillow(kind), x, y);
    baby.ticks(26);
    return baby.kinds("resume").includes("onPillow");
  }
  for (const [x, y] of [[210, 583], [389, 637]]) assert.equal(onPillow(x, y), true);
  for (const [x, y] of [[209, 605], [390, 605], [300, 582], [300, 638]]) assert.equal(onPillow(x, y), false);
  assert.equal(onPillow(300, 605, "floor-piano"), false);
});

test("a baby also settles on a full-size soft toy, with both thresholds inclusive", () => {
  for (const [kind, size, soft, sits] of [["sponge", 100, 80, true], ["towel", 100, undefined, true],
      ["sponge", 100, 75, true], ["blue-pillow", 100, 74, false], ["white-pillow", 99, 100, false],
      ["rag", 20, 90, false], ["clown-doll", 75, 100, false], ["big-teddy-bear", 100, undefined, false]]) {
    const toy = roomPillow(kind);
    toy.dataset.toySize = String(size);
    if (soft !== undefined) toy.dataset.toyAdjectives = [...Array(23).fill(-1), soft].join(",");
    const baby = sitOnPillow(toy);
    baby.ticks(26);
    assert.equal(baby.kinds("resume").includes("onPillow"), sits, kind);
    assert.deepEqual(baby.kinds("toy-used"), sits ? [{toy: toy.id, room: true}] : [], kind);
  }
});

test("a landing presses the pillow on the tenth contact update and the baby can repeat the sit", () => {
  const pillow = roomPillow("white-pillow"), baby = sitOnPillow(pillow);
  assert.equal(baby.clock.delay, 30);
  assert.equal(baby.href(), "landing-0");
  baby.ticks(8);
  assert.deepEqual(baby.kinds("toy-used"), []);
  baby.tick();
  assert.deepEqual(baby.kinds("toy-used"), [{toy: pillow.id, room: true}]);
  assert.equal(baby.ticks(16).at(-1), "landing-25");
  assert.equal(baby.transform(), "translate(300 610)");
  assert.equal(baby.tick(), "planner-0");
  // The first 577 plays three sitting frames. Word 244 draws 61 percent and starts another 577.
  assert.deepEqual(baby.ticks(4), Array(4).fill("crib-sit-0"));
  assert.deepEqual(baby.kinds("resume"), ["onPillow"]);
  baby.words.fill(0);
  baby.ticks(4);
  assert.deepEqual(baby.kinds("resume"), ["onPillow", "babble"]);
  assert.equal(baby.kinds("toy-used").length, 1);
  assert.equal(baby.clock.delay, 30);
});

test("praise and Shh reach a baby sitting on a pillow without interrupting the sit", () => {
  const baby = sitOnPillow(roomPillow(), 300, 605, true);
  baby.ticks(27);
  const {voice} = baby.state, before = voice.soothed;
  sayToBaby(baby, 7);
  sayToBaby(baby, 3);
  assert.deepEqual([voice.soothed, voice.token], [before + 4, 24]);
  assert.equal(baby.tick(), "crib-sit-0");
  assert.deepEqual(baby.kinds("baby-voice"), ["24"]);
  assert.deepEqual(baby.kinds("resume"), ["onPillow"]);
  baby.room.setAttribute("display", "none");
  sayToBaby(baby, 7);
  assert.equal(voice.soothed, before + 4);
});

test("a baby on a pillow responds to No and notices movement after sitting again", () => {
  const pillow = roomPillow(), baby = sitOnPillow(pillow, 300, 605, true);
  baby.ticks(27);
  sayToBaby(baby, 4);
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["onPillow", "reactToNo"]);
  assert.equal(baby.state.voice.disciplined, 1);
  // The displaced sit cannot react to this movement. After five seconds the No ends and
  // plan 22 starts again, measuring the next movement from the new center.
  pillow.x += 11;
  baby.ticks(80);
  assert.deepEqual(baby.kinds("resume"), ["onPillow", "reactToNo"]);
  assert.equal(baby.kinds("toy-used").length, 1);
  pillow.x += 11;
  baby.words.fill(0);
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["onPillow", "reactToNo", "babble"]);
});

test("a baby on a pillow can practice the pronunciation of a word heard in the room", () => {
  const baby = sitOnPillow(roomPillow(), 300, 605, true);
  baby.state.development[1] = 1;
  baby.ticks(27);
  baby.listeners["babyz-voice-word"]({detail: {concept: 88, word: 0}});
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["onPillow", "reactToSound"]);
  assert.deepEqual(baby.kinds("word-strength"), [{changes: [{id: 0, phonemes: [0], strength: 20}]}]);
});

test("a lift from a pillow keeps goal 18 so a floor landing resumes the sit without a second glide", () => {
  const pillow = roomPillow(), baby = sitOnPillow(pillow);
  baby.nodes["reach-0"] = baby.nodes["planner-0"];
  baby.ticks(27);
  baby.press(300, 610);
  baby.move(500, 590);
  baby.release(500, 590);
  assert.equal(baby.ticks(27).at(-1), "planner-0");
  assert.equal(baby.tick(), "crib-sit-0");
  assert.equal(baby.clock.delay, 30);
  assert.equal(baby.kinds("toy-used").length, 1);
  assert.deepEqual(baby.kinds("resume"), ["onPillow"]);
});

test("moving the pillow over ten pixels interrupts the sit and the baby's voice follows one update later", () => {
  const pillow = roomPillow(), baby = sitOnPillow(pillow);
  baby.ticks(26);
  pillow.x += 10;
  assert.equal(baby.tick(), "crib-sit-0");
  assert.deepEqual(baby.kinds("resume"), ["onPillow"]);
  pillow.x++;
  baby.words.fill(0);
  baby.tick();
  assert.deepEqual(baby.kinds("baby-voice"), []);
  baby.tick();
  assert.deepEqual(baby.kinds("baby-voice"), ["118"]);
  assert.deepEqual(baby.kinds("resume"), ["onPillow", "babble"]);
});

test("a sleeping baby lands on its tummy and finishes gliding by ball 4 after the landing action ends", () => {
  const pillow = roomPillow();
  const baby = putToBed(nursery({pillow, words: [...TO_SLEEP, ...Array(100).fill(0)], energy: 20}));
  baby.ticks(36);
  baby.press(785, 280);
  baby.ticks(3);
  baby.move(300, 605);
  baby.tick();
  baby.release(300, 605);
  assert.equal(baby.href(), "table-drop-0");
  assert.equal(baby.ticks(17).at(-1), "crib-27-50-0");
  assert.equal(baby.tick(), "crib-sleep-tummy-0");
  baby.ticks(7);
  assert.equal(baby.transform(), "translate(297 606)");
  assert.deepEqual(baby.kinds("toy-used"), [{toy: pillow.id, room: true}]);
  assert.deepEqual(baby.kinds("resume").slice(-1), ["sleep"]);
});

function sitOnCouch(x, y, options = {}) {
  const baby = nursery({couch: true, live: true, words: Array(4000).fill(244), ...options});
  baby.press(500, 300);
  baby.move(x, y);
  baby.release(x, y);
  return baby;
}

test("the Family Room couch takes the first overlapping ledge and keeps ball 70 on that seat", () => {
  // Ball 70 is five pixels below the pointer. The first point lies on all three seats, the second on two.
  for (const [x, y, seat, turn] of [[110, 180, [195, 275], -26], [90, 180, [105, 290], -32],
                                    [90, 310, [50, 325], -36]]) {
    const baby = sitOnCouch(x, y);
    assert.equal(baby.clock.delay, 30);
    assert.equal(baby.ticks(25).at(-1), "landing-25");
    assert.equal(baby.transform(), `translate(${seat[0]} ${seat[1] - 5})`);
    assert.equal(baby.tick(), "planner-0");
    assert.deepEqual(baby.kinds("resume"), ["sitOnCouch"]);
    assert.deepEqual(baby.kinds("crib-sound"), []);
    assert.equal(baby.turn(), String(turn));
    baby.nodes["crib-sit-0"].dataset.landingBall = "2,7";
    assert.equal(baby.tick(), "crib-sit-0");
    assert.equal(baby.transform(), `translate(${seat[0] - 2} ${seat[1] - 7})`);
    assert.equal(baby.binding.staysBehind(), false);
  }
});

test("couch recovery follows the same 30 ms updates through the glide and the sit while energy uses elapsed time", () => {
  let elapsed = 0;
  const baby = sitOnCouch(200, 200, {brain3: 0, performance: {now: () => elapsed}});
  baby.line.dataset.brain5 = "3";
  function advance() {
    elapsed += baby.clock.delay;
    baby.tick();
  }
  advance();
  assert.equal(baby.line.dataset.brain5, "2");
  for (let i = 0; i < 140; ++i) advance();
  assert.equal(elapsed, 4230);
  assert.deepEqual(baby.kinds("resume"), ["sitOnCouch"]);
  assert.equal(baby.line.dataset.brain5, "2");
  advance();
  assert.equal(baby.line.dataset.brain5, "1");
  assert.equal(baby.line.dataset.energy, "59");
  elapsed += 31_000;
  advance();
  assert.equal(baby.line.dataset.brain5, "1");
  assert.equal(baby.line.dataset.energy, "58");
});

test("a bare stroke on the couch plays action 635 until the hand leaves the baby", () => {
  const baby = sitOnCouch(200, 200);
  baby.ticks(27);
  baby.press(230, 270);
  baby.move(195, 270);
  assert.deepEqual(baby.ticks(4), ["crib-24-3-0", "follow-3-13-0", "poop-64-0", "poop-64-1"]);
  assert.equal(baby.state.touchedAt, baby.state.ticks);
  baby.move(230, 270);
  assert.deepEqual(baby.ticks(2), ["follow-13-3-0", "planner-0"]);
  assert.equal(baby.state.touchedAt, baby.state.ticks - 2);
});

test("the petting hand turns once and finishes each stroke before sounding again on the couch", () => {
  const baby = sitOnCouch(200, 200);
  const style = baby.room.closest().style = {cursor: "help"};
  const turn = [1120, 1121, 1122, 1123, 1002];
  const stroke = [1140, 1141, 1142, 1143, 1144, 1145, 1146, 1145, 1144, 1143, 1142, 1141, 1140, 1002];
  const frames = [...turn, ...stroke, 1002, ...stroke];
  baby.nodes["babyz-petting-hand"] = {textContent: JSON.stringify(Object.fromEntries(
    frames.map(id => [id, {src: String(id), x: 6, y: 9}])))};
  const sounds = () => baby.events.filter(([type]) => type === "petting-sound").map(([, detail]) => detail.index);
  baby.ticks(27);
  baby.press(230, 270);
  baby.move(195, 270);
  baby.ticks(1);
  assert.equal(style.cursor, "help");
  for (const [index, id] of frames.entries()) {
    baby.ticks(1);
    assert.equal(style.cursor, `url("${id}") 6 9, auto`, String(index));
    assert.deepEqual(sounds(), index < 20 ? [1] : [1, 1]);
  }
  baby.move(230, 270);
  baby.ticks(1);
  assert.equal(style.cursor, "help");
});

test("an overlapping brush interrupts the couch sit and a lift puts the baby back under the floor planner", () => {
  const baby = sitOnCouch(200, 200);
  baby.ticks(26);
  // The baby's right edge is x 212. The brush touching the edge does nothing.
  baby.hold("blue-brush", 212, 260);
  assert.equal(baby.tick(), "crib-sit-0");
  baby.hold("blue-brush", 211, 260);
  assert.deepEqual(baby.ticks(4), ["crib-24-3-0", "follow-3-13-0", "poop-64-0", "poop-64-1"]);
  baby.letGo();
  assert.deepEqual(baby.ticks(2), ["follow-13-3-0", "planner-0"]);
  baby.press(195, 270);
  baby.words.fill(0);
  baby.move(300, 590);
  baby.release(300, 590);
  assert.equal(baby.ticks(27).at(-1), "planner-0");
  assert.deepEqual(baby.kinds("resume"), ["sitOnCouch", "babble"]);
});

test("the couch cry starts after the wait and a return within 30 seconds can start it again", () => {
  // Word 244 draws a 60 second wait, then 61 percent starts action 628 and does not end it.
  const baby = sitOnCouch(200, 200);
  baby.ticks(25);
  assert.equal(baby.tick(), "planner-0");
  assert.deepEqual(new Set(baby.ticks(839)), new Set(["crib-sit-0"]));
  const cry = ["crib-24-3-0", "bath-3-25-0", "bath-294-1-0"];
  assert.deepEqual(baby.ticks(4), [...cry, "bath-294-1-0"]);
  baby.words.fill(0);
  assert.deepEqual(baby.ticks(2), ["bath-25-3-0", "planner-0"]);
  baby.press(195, 270);
  baby.words.fill(244);
  baby.move(100, 200);
  baby.release(100, 200);
  assert.equal(baby.ticks(28).at(-1), "crib-sit-0");
  assert.deepEqual(baby.ticks(3), cry);
});

function slideRide(word, height = 768, x = 150, y = 95) {
  const baby = nursery({slide: true, words: Array(400).fill(word)});
  baby.room.ownerSVGElement.viewBox.baseVal.height = height;
  baby.press(500, 300);
  baby.move(x, y);
  baby.release(x, y);
  return baby;
}

test("the dinosaur slide takes ball 70 on its upper left edge, glides to the seat and accelerates down", () => {
  // Word 396 draws 99 percent and a multiplier of 2. The ledge takes ball 70 at (150, 100).
  const baby = slideRide(396);
  assert.equal(baby.clock.delay, 30);
  assert.equal(baby.ticks(25).at(-1), "landing-25");
  assert.equal(baby.transform(), "translate(250 215)");
  assert.deepEqual(baby.kinds("crib-sound"), []);
  assert.equal(baby.binding.staysBehind(), false);
  assert.equal(baby.tick(), "slide-3-60-0");
  assert.equal(baby.clock.delay, 30);
  assert.deepEqual(baby.kinds("resume"), ["slideDownSlide"]);
  assert.equal(baby.transform(), "translate(251 217)");
  assert.equal(baby.tick(), "slide-3-60-1");
  assert.equal(baby.transform(), "translate(253 221)");
  baby.ticks(5);
  assert.equal(baby.transform(), "translate(269 253)");
  baby.tick();
  assert.equal(baby.transform(), "translate(279 263)");
  assert.equal(baby.ticks(2).at(-1), "slide-down-0");
  assert.equal(baby.ticks(9).at(-1), "slide-down-0");
  // Update 22 crosses y 500. The extra sideways step on updates 8 through 15 adds 52 pixels.
  assert.equal(baby.ticks(3).at(-1), "slide-back-0");
  assert.equal(baby.transform(), "translate(445 501)");
  assert.equal(baby.ticks(19).at(-1), "slide-back-19");
  assert.equal(baby.transform(), "translate(445 501)");
  assert.deepEqual(baby.kinds("baby-voice"), []);
  baby.words.fill(0);
  baby.tick();
  assert.deepEqual(baby.kinds("resume"), ["slideDownSlide", "babble"]);
  assert.equal(baby.clock.delay, 30);
});

test("the slide stops drawing new looks when the landing starts", () => {
  const baby = slideRide(396);
  assert.equal(baby.ticks(47).at(-1), "slide-back-0");
  baby.looks();
  baby.words.fill(0); // Every random look on the way down would succeed.
  assert.equal(baby.ticks(19).at(-1), "slide-back-19");
  assert.deepEqual(baby.looks(), []);
});

test("the slide layers one gesture sitting and two on the back, in order with the scuffles", () => {
  for (const sitting of [true, false]) {
    const baby = nursery({slide: true, careVoice: true, words: Array(400).fill(396)});
    baby.room.ownerSVGElement.viewBox.baseVal.height = sitting ? 699 : 700;
    baby.press(500, 300);
    baby.move(150, 95);
    baby.release(150, 95);
    const landing = sitting ? "slide-sit-" : "slide-back-";
    assert.equal(baby.ticks(47).at(-1), landing + "0");
    // A 99 percent draw takes 110 on the first frame of the backward landing.
    if (!sitting) assert.equal(baby.state.layer.name, "110");
    baby.tick();
    assert.deepEqual(baby.kinds("baby-voice"), []);
    const at = sitting ? 6 : 5;
    baby.ticks(at - 2);
    const first = sitting ? [] : ["335"];
    assert.deepEqual(baby.kinds("baby-voice"), first);
    // At 49 percent take 109, at 50 the second scuffle. The sitting landing
    // draws for the layer first. On the back the scuffle comes first.
    baby.words.unshift(...(sitting ? [196, 200] : [200, 196]));
    assert.equal(baby.tick(), landing + at);
    assert.deepEqual(baby.kinds("scuffle"), ["otherwise"]);
    assert.equal(baby.state.layer.name, "109");
    assert.equal(baby.state.layer.frames, sitting ? 11 : 21);
    // The second gesture waits behind 110's ten frames. In both landings
    // action 109 sounds on its second frame.
    if (!sitting) assert.equal(baby.ticks(5).at(-1), "slide-back-10");
    assert.deepEqual(baby.kinds("baby-voice"), first);
    assert.equal(baby.tick(), landing + (sitting ? 7 : 11));
    assert.deepEqual(baby.kinds("baby-voice"), [...first, "188"]);
  }
});

test("the slide cheer waits for the next update and a short shell always lands the baby sitting", () => {
  // Word 196 draws update 2, a cheer and the sitting landing. At 99 percent only a shell under 700 forces it.
  const baby = slideRide(196);
  baby.ticks(27);
  assert.deepEqual(baby.kinds("baby-voice"), []);
  baby.tick();
  assert.deepEqual(baby.kinds("baby-voice"), ["2452"]);
  assert.equal(baby.ticks(19).at(-1), "slide-sit-0");
  assert.equal(slideRide(396, 699).ticks(47).at(-1), "slide-sit-0");
  assert.equal(slideRide(396, 700).ticks(47).at(-1), "slide-back-0");
});

test("leaving the Back Yard takes the baby along during the glide, ride and landing", () => {
  for (const [ticks, frame] of [[5, "landing-5"], [35, "slide-down-0"], [50, "slide-back-3"]]) {
    const baby = nursery({slide: true, entry: true, live: true, words: Array(400).fill(396)});
    baby.press(500, 300);
    baby.move(250, 150);
    baby.release(250, 150);
    baby.ticks(ticks);
    // Each phase updates the displayed baby's own pose and position, which the camera reads at the shutter.
    assert.equal(baby.room.getAttribute("href"), "#" + frame);
    assert.equal(baby.kinds("baby-frame").at(-1).place, baby.room);
    // Only the descent is behind the dinosaur, between the glide and the landing.
    assert.equal(Boolean(baby.drawing().sliding), ticks === 35);
    // The body is still turning to the ledge on the fifth update.
    assert.equal(baby.turn(), ticks === 5 ? "-3" : "-26");
    const leave = new CustomEvent("babyz-baby-leave", {detail: {baby: baby.room}, cancelable: true});
    baby.listeners["babyz-baby-leave"](leave);
    assert.equal(leave.defaultPrevented, false);
    assert.deepEqual(baby.timers, []);
  }
});

test("the slide excludes the right and bottom edges and a lift during a ride clears its goal", () => {
  for (const [x, y] of [[325, 150], [250, 220]]) {
    const outside = slideRide(396, 768, x, y);
    assert.notEqual(outside.href(), "landing-0");
    outside.ticks(26);
    assert.deepEqual(outside.kinds("resume"), []);
  }
  const baby = slideRide(396);
  baby.ticks(26);
  baby.press(251, 217);
  baby.words.fill(0);
  baby.move(300, 590);
  baby.release(300, 590);
  assert.equal(baby.ticks(27).at(-1), "planner-0");
  assert.deepEqual(baby.kinds("resume"), ["slideDownSlide", "babble"]);
});

test("a baby let go elsewhere is not put to bed, and one outside its crib does not stay behind", () => {
  const baby = nursery({words: [...DROP]});
  baby.press(500, 300);
  baby.move(500, 590);
  baby.release(500, 590);
  assert.equal(baby.href(), "landing-0");
  assert.deepEqual(baby.layers(), ["backdrop", "crib front", "toy", "baby"]);
  assert.equal(baby.binding.staysBehind(), false);
});

// The draws from the crib's sound to the first sleep: the drop's (slot 2, the look at the player, three sits, a wait of
// 60), action 566's counts and its failed yawn chance, the nod and the tilt it aims the head at behind its first sits,
// the 66 percent chance of lying on the back, then action 574's count and its failed stir chance.
const TO_SLEEP = [9, 0, 0, 0, 0, 0, 200, 0, 0, 0, 0, 80];

// The turns the next updates show the baby at.
const turnsOf = (baby, count) => Array.from({length: count}, () => {
  baby.tick();
  return Number(baby.turn());
});
// The rolls the next updates show the baby at.
const rollsOf = (baby, count) => Array.from({length: count}, () => {
  baby.tick();
  return Number(baby.roll());
});
// Gives a group of a live page `count` frames, as its first is.
function lengthen(baby, prefix, count) {
  for (let i = 1; i < count; i++) baby.nodes[prefix + i] = baby.nodes[prefix + "0"];
}

test("the hand turns the baby a quarter turn to one side, and the baby looks at the player until it is there", () => {
  const baby = nursery({words: [400], live: true});
  lengthen(baby, "held-reference-", 16);
  baby.press(500, 300);
  // The press shows the first frame of the pickup and takes the first step toward -64, for a baby at turn 0. The
  // fudger speeds up to 10 units an update and slows down before its aim, which it passes once.
  assert.equal(baby.turn(), "-3");
  assert.deepEqual(turnsOf(baby, 15), [-9, -18, -28, -38, -48, -54, -62, -66, -66, ...Array(6).fill(-64)]);
  // The lift looks at the player as it starts, and so does each of the eleven updates that finds the baby short of its
  // aim, the press's own among them.
  assert.deepEqual(baby.looks(), Array(12).fill(["user"]));
  // The frame that starts the next action keeps the turn.
  assert.deepEqual([baby.tick(), baby.turn()], ["held-still-0", "-64"]);
});

test("the frame that starts an action in the hand keeps the turn of the one before it", () => {
  const baby = nursery({words: [400, 400], live: true});
  lengthen(baby, "held-reference-", 2);
  lengthen(baby, "held-still-", 2);
  baby.press(500, 300);
  assert.deepEqual(turnsOf(baby, 4), [-9, -9, -18, -18]);
});

test("a baby let go near the floor turns to the turn it drew from its first landing frame on", () => {
  // Word 80 draws the turn 10.
  const baby = nursery({words: [80, 0, 0, 0], live: true, shift: [3, -2]});
  baby.press(500, 300);
  baby.move(500, 590);
  baby.release(500, 590);
  // The fudger keeps the speed the hand gave it, so the baby turns on for an update. Each new turn moves the model
  // origin, as the page's drawing answers it.
  assert.deepEqual([baby.href(), baby.turn(), baby.transform()], ["landing-0", "-5", "translate(503 588)"]);
  const turns = turnsOf(baby, 25);
  assert.deepEqual(turns.slice(0, 6), [-5, -4, -2, 1, 5, 7]);
  assert.equal(turns.at(-1), 10);
  const moves = 1 + turns.filter((turn, at) => turn !== (at ? turns[at - 1] : -5)).length;
  assert.equal(baby.transform(), `translate(${500 + 3 * moves} ${590 - 2 * moves})`);
});

test("a falling baby keeps its turn, and turns from the second frame of its landing on", () => {
  const baby = nursery({words: [80, 0], live: true});
  lengthen(baby, "held-reference-", 16);
  baby.press(500, 300);
  baby.ticks(15);
  baby.move(500, 500);
  baby.release(500, 500);
  let frame = baby.tick();
  while (!frame.startsWith("landing-")) {
    assert.equal(baby.turn(), "-64");
    frame = baby.tick();
  }
  assert.deepEqual([frame, baby.turn()], ["landing-0", "-64"]);
  // At the slower rate of the states that aim the body, up to 4 units an update.
  const turns = turnsOf(baby, 25);
  assert.deepEqual(turns.slice(0, 6), [-63, -60, -56, -52, -48, -44]);
  assert.equal(turns.at(-1), 10);
});

test("a baby turns to its ledge's turn from the first frame of its drop and keeps it in the crib", () => {
  // The first ledge's turn is 2. The next one's, where ball 70 is let go at (640, 205), is -7.
  for (const [x, sits] of [[800, 2], [640, -7]]) {
    const baby = nursery({words: [9, 0, 8, 0], live: true});
    baby.press(500, 300);
    baby.move(x, 200);
    baby.release(x, 200);
    const first = baby.turn(), turns = turnsOf(baby, 25);
    assert.deepEqual([first, ...turns.slice(0, 3)], sits > 0 ? ["-5", -5, -4, -2] : ["-5", -8, -9, -9]);
    assert.equal(turns.at(-1), sits);
    assert.deepEqual([baby.tick(), baby.turn()], ["crib-3-24-0", String(sits)]);
  }
});

test("a baby that lies down in its crib turns to a turn it draws, and as it wakes back to the ledge's", () => {
  // The cue's draw is behind the 66 percent chance of lying on the back: word 40 draws the turn 25 + 10 of
  // rand2(25, 35). The ledge's own turn is 2.
  const words = [...TO_SLEEP.slice(0, -2), 40, ...TO_SLEEP.slice(-2)];
  const baby = putToBed(nursery({words, energy: 20, live: true}));
  lengthen(baby, "crib-lie-back-", 18);
  lengthen(baby, "crib-wake-back-", 18);
  // Each has its own data, for the cue that only one frame of each action carries.
  for (const id of ["crib-lie-back-1", "crib-wake-back-1"]) {
    baby.nodes[id] = {...baby.nodes[id], dataset: {...baby.nodes[id].dataset, cueMask: "1"}};
  }
  baby.ticks(33);
  assert.deepEqual([baby.tick(), baby.turn()], ["crib-lie-back-0", "2"]);
  assert.deepEqual([baby.tick(), baby.turn()], ["crib-lie-back-1", "2"]);
  // The next update aims at the drawn turn, which the fudger passes once.
  assert.deepEqual(turnsOf(baby, 16), [3, 6, 10, 14, 18, 22, 26, 30, 32, 35, 37, 37, 36, 35, 35, 35]);
  baby.line.dataset.energy = "96";
  while (baby.tick() !== "crib-wake-back-1") assert.equal(baby.turn(), "35");
  assert.equal(baby.turn(), "35");
  assert.deepEqual(turnsOf(baby, 16), [34, 31, 27, 23, 19, 15, 11, 7, 5, 2, 0, 0, 1, 2, 2, 2]);
  assert.deepEqual(baby.words, []);
});

test("a baby that the returning player finds asleep in its crib lies at a turn it draws", () => {
  const baby = putToBed(nursery({words: [9, 0, 0, 0, 0, 0, 0, 200, 0, 40, 0, 0, 80], live: true}));
  baby.ticks(26);
  baby.binding.staysBehind();
  baby.later(660);
  baby.tick();
  baby.binding.resume();
  // Word 40 draws the turn 25 + 10 of rand2(25, 35), behind the percent draw.
  assert.deepEqual([baby.tick(), baby.turn()], ["crib-sleep-tummy-0", "35"]);
  assert.equal(baby.transform(), "translate(785 280)");
});

for (const [held, until] of [[11, 2], [15, 12]]) {
  test(`the sleeping baby's crib glide counts ${held} held updates and the cursor's two away updates`, () => {
    // The cursor misses the first look, then finds the baby asleep. Resume on the tummy.
    const baby = nursery({words: [9, 0, 0, 0, 20, 0, 0, 0, 200, 0, 0, 0, 0, 80]});
    lengthen(baby, "held-reference-", held + 1);
    lengthen(baby, "crib-sleep-tummy-", 18);
    baby.press(500, 300);
    baby.ticks(held);
    baby.move(800, 200);
    baby.release(800, 200);
    baby.ticks(26);
    assert.equal(baby.binding.staysBehind(), true);
    baby.later(660);
    baby.ticks(2);
    baby.binding.resume();
    assert.equal(baby.tick(), "crib-sleep-tummy-0");
    assert.equal(baby.state.developmentTicks, held + 27);
    assert.deepEqual(baby.words, []);

    // Ball 70 moves 50 pixels to the right. On return the frame count is 40 or 44,
    // so the new glide begins after the check at 42 or 56, respectively.
    baby.nodes["crib-sleep-tummy-0"].dataset.landingBall = "50,5";
    baby.ticks(until);
    assert.equal(baby.transform(), "translate(785 280)");
    const glide = descentPositions([785, 280], [735, 280], 25);
    for (let i = 0; i < 4; i++) {
      baby.tick();
      assert.equal(baby.transform(), `translate(${glide.next().value.join(" ")})`);
    }
  });
}

test("a baby on the changing table turns to the table's turn, and the hand turns it on from there", () => {
  const baby = nursery({words: [80, 0, 0], table: true, live: true});
  lengthen(baby, "crib-stretch-tummy-", 12);
  layOnTable(baby);
  // Action 431 ends before the turn does, and the first frame of action 356 keeps it.
  assert.deepEqual(turnsOf(baby, 16).slice(-2), [45, 45]);
  assert.deepEqual(turnsOf(baby, 11), [49, 53, 57, 59, ...Array(7).fill(60)]);
  // A baby at a turn above 0 turns on to 64 in the hand, at the rate the table left.
  baby.press(80, 171);
  assert.deepEqual([baby.href(), baby.turn()], ["crib-lift-tummy-0", "61"]);
  assert.deepEqual([baby.tick(), baby.turn()], ["crib-lift-tummy-1", "64"]);
});

test("the changing table rolls the baby to -8, the hand keeps the roll and the baby is set upright when let go", () => {
  const baby = nursery({words: [80, 0, 0, ...Array(60).fill(0)], table: true, live: true});
  lengthen(baby, "crib-stretch-tummy-", 12);
  layOnTable(baby);
  // The glide onto the table leaves the roll at 0. On the table the roll fudger aims at -8 at the rate 400, and the
  // lead of 4 it has from InitBabySprite carries it past -8 before it comes back.
  assert.deepEqual(rollsOf(baby, 15), Array(15).fill(0));
  assert.deepEqual(rollsOf(baby, 8), [-2, -6, -10, -12, -11, -8, -8, -8]);
  // The table's exit stops the fudger, and BabySprite::NewState does not align it for the held state.
  baby.press(80, 171);
  assert.equal(baby.roll(), "-8");
  assert.deepEqual(rollsOf(baby, 3), [-8, -8, -8]);
  // The state the release starts aligns the roll to 0 in five updates, adding a fifth of 8 each time and moving the
  // roll by the change of the sum's whole part. The first frame of the landing takes the first step.
  baby.move(500, 590);
  baby.release(500, 590);
  assert.equal(baby.roll(), "-7");
  assert.deepEqual(rollsOf(baby, 5), [-5, -4, -2, 0, 0]);
});

test("the hand updates energy on held frames without charging an extra step for the press", () => {
  let elapsed = 34;
  const baby = nursery({words: [160, 160], energy: 80, performance: {now: () => elapsed}});
  baby.press(500, 300);
  assert.deepEqual(baby.kinds("care-fields"), []);
  baby.tick();
  assert.equal(baby.line.textContent, "Energy: 79");
  elapsed += 31_000;
  baby.tick();
  assert.deepEqual(baby.kinds("care-fields"), [{energy: 79}, {energy: 78}]);
});

test("held updates advance illness, spots, age and the saved diaper clock without running the planner", () => {
  // A fresh countdown of two minutes, the first spot as level 3 rises to 4, then skip hiccups on both checks.
  const baby = nursery({biorhythms: true, words: [0, 0, 0, 4, 4], brain3: 0});
  Object.assign(baby.line.dataset, {brain5: "16", brain6: "3"});
  lengthen(baby, "held-reference-", 145);
  baby.state.ticks = 1_209_458;
  baby.press(500, 300);
  assert.equal(baby.state.diaper, null);
  assert.deepEqual(baby.kinds("care-fields"), []);
  baby.tick();
  assert.deepEqual(baby.kinds("care-fields"), [{illness: 15, chickenPox: 4, sickness: 15}]);
  assert.equal(baby.state.illness.spots, "1" + "0".repeat(16));
  baby.ticks(140);
  assert.equal(baby.line.dataset.brain5, "15");
  assert.equal(baby.kinds("age").length, 0);
  baby.tick();
  assert.deepEqual(baby.kinds("care-fields").at(-1), {illness: 14, chickenPox: 5, sickness: 14});
  assert.equal(baby.kinds("age").length, 1);
  assert.equal(baby.state.ticks, 1_209_458);
  assert.deepEqual(baby.kinds("resume"), []);
  const detail = {};
  baby.listeners["babyz-diaper-clock"]({detail});
  assert.deepEqual(detail, {countdown: 1680 - 142, time: 0});
});

test("a dirty diaper can prompt a word in a sleeping baby's crib without starting a cry", () => {
  const baby = putToBed(nursery({biorhythms: true, careVoice: true, energy: 20, brain3: 0,
                                words: [...TO_SLEEP, ...Array(100).fill(0)]}));
  baby.state.diaper = {status: 1, time: 0, countdown: 4000, block: 140};
  assert.match(baby.ticks(38).at(-1), /^crib-sleep-/);
  baby.state.diaper.block = 0;
  baby.tick();
  assert.equal(baby.state.voice.wanted, 33);
  assert.equal(baby.state.voice.cry, null);
  assert.deepEqual(baby.kinds("crying-stage"), []);
});

test("a held baby and its crib share care updates while the cursor in another room counts none", () => {
  const baby = nursery({biorhythms: true, words: [9, 0, 8, 0, ...Array(160).fill(396)], brain3: 0});
  baby.line.dataset.brain5 = "3";
  baby.state.diaper = {status: 0, time: 0, countdown: 42, block: 27};
  lengthen(baby, "held-reference-", 3);
  baby.press(500, 300);
  baby.tick();
  baby.move(800, 200);
  baby.release(800, 200);
  const care = () => [baby.line.dataset.brain5, baby.state.diaper.countdown, baby.state.diaper.block];
  assert.deepEqual(care(), ["3", 41, 26]);
  assert.equal(baby.ticks(26).at(-1), "crib-3-24-0");
  assert.deepEqual(care(), ["3", 15, 0]);
  assert.equal(baby.binding.staysBehind(), true);
  baby.ticks(142);
  baby.binding.resume();
  assert.deepEqual(care(), ["3", 15, 0]);
  baby.tick();
  assert.deepEqual(care(), ["2", 14, 140]);
  baby.tick();
  assert.deepEqual(care(), ["2", 13, 139]);
});

test("the falling and landing updates still check hiccups before resuming floor play", () => {
  for (const y of [500, 590]) {
    const baby = nursery({biorhythms: true, words: [...DROP, 0, 116], brain3: 0});
    // The last dirty time is recent so the next draws are for hiccups.
    baby.state.diaper = {status: 0, time: 1_800_000_000, countdown: 4000, block: 0};
    baby.press(500, 300);
    baby.move(500, y);
    baby.release(500, y);
    assert.equal(baby.state.hiccups, false);
    baby.tick();
    assert.equal(baby.state.hiccups, true);
    assert.deepEqual(baby.kinds("resume"), []);
    assert.deepEqual(baby.words, []);
  }
});

test("a release continues the sickness clock through the fall and landing without poop scripts", () => {
  for (const y of [500, 590]) {
    const baby = nursery({words: [...DROP], brain3: 0});
    lengthen(baby, "held-reference-", 3);
    baby.line.dataset.brain5 = "3";
    baby.state.ticks = 140;
    baby.press(500, 300);
    baby.tick();
    baby.move(500, y);
    baby.release(500, y);
    assert.equal(baby.line.dataset.brain5, "3");
    baby.tick();
    assert.equal(baby.line.dataset.brain5, "2");
    baby.tick();
    assert.deepEqual(baby.kinds("care-fields"), [{illness: 2, sickness: 2}]);
    assert.equal(baby.state.ticks, 140);
  }
});

test("a tired baby in its crib lies down and sleeps, gains energy and wakes above 95", () => {
  const baby = putToBed(nursery({words: [...TO_SLEEP, 0, 80, 0, 0], energy: 20}));
  baby.ticks(26);
  // Three sits of action 577, then the sleepy baby's action 566: two sits and one, without the yawn.
  assert.deepEqual(baby.ticks(6), Array(6).fill("crib-sit-0"));
  // 566 goes on to lie on the back, 568, behind the transition from state 24, then sleeps on the back, 574.
  assert.deepEqual(baby.ticks(6), ["crib-24-3-0", "crib-lie-back-0", "crib-23-49-0", "crib-sleep-back-0",
                                   "crib-sleep-back-0", "crib-sleep-back-0"]);
  // The first completed action asleep gains two points of energy and keeps them.
  assert.equal(baby.line.dataset.energy, "22");
  assert.equal(baby.line.textContent, "Energy: 22");
  assert.deepEqual(baby.kinds("care-fields"), [{energy: 22}]);
  // Asleep, the baby stays where it lay down.
  assert.equal(baby.transform(), "translate(785 280)");
  // Above energy 95 the next completed action wakes it: the transition from state 49 to 23, then action 569 to
  // state 4, and action 577 again behind the transitions from 4 to 3 and 3 to 24.
  baby.line.dataset.energy = "96";
  assert.equal(baby.tick(), "crib-sleep-back-0");
  assert.deepEqual(baby.ticks(5), ["crib-49-23-0", "crib-wake-back-0", "crib-4-3-0", "crib-3-24-0", "crib-sit-0"]);
  assert.deepEqual(baby.kinds("care-fields").at(-1), {energy: 98});
  assert.deepEqual(baby.words, []);
});

// The original marks the second frame of 476 and 485 with cue 9. Each breath has two soundPlay3 scripts
// and no layered frames. The first group of slots belongs to the first script.
function sleepSounds(baby, side) {
  const prefix = `crib-sleep-${side}-`;
  const first = baby.nodes[prefix + 0];
  baby.nodes[prefix + 1] = {...first, dataset: {...first.dataset, cueMask: String(1 << 9)}};
  baby.nodes[prefix + 2] = first;
  const breath = (...sounds) => ({dataset: {frames: "0,0", voice: ""},
    children: sounds.map((sound, script) => ({dataset: {layerFrame: "0", script: String(script), sound}}))});
  baby.nodes["layered-616"] = breath("323,324,325", "326,327,328");
  baby.nodes["layered-617"] = breath("329,330,331", "332,333,334");
}

test("cue 9 starts a snore below 10 percent, alternates breaths and stops below 5 percent", () => {
  // Five repeats of 476. A draw of 9 starts the snore, and 5 keeps it going. Each request waits for the next
  // update, which chooses a script and draws the talk wait. A draw of 4 stops it. At 10 it stays quiet and
  // makes the extra stop draw even though it has not started.
  const baby = putToBed(nursery({words: [...TO_SLEEP.slice(0, -2), 12, 80, 36, 4, 0, 0, 20, 0, 0, 0, 16, 40, 20],
                                 energy: 20}));
  sleepSounds(baby, "back");
  baby.ticks(36);
  assert.equal(baby.tick(), "crib-sleep-back-1");
  assert.deepEqual(baby.kinds("baby-voice"), []);
  assert.equal(baby.tick(), "crib-sleep-back-2");
  assert.deepEqual(baby.kinds("baby-voice"), ["326,327,328"]);
  baby.ticks(3);
  assert.deepEqual(baby.kinds("baby-voice"), ["326,327,328", "329,330,331"]);
  baby.ticks(6);
  assert.deepEqual(baby.kinds("baby-voice"), ["326,327,328", "329,330,331"]);
  assert.deepEqual(baby.words, []);
});

test("a baby asleep on its tummy on the floor can snore on action 485", () => {
  // Three completed actions in the hand draw neither breath nor wake.
  const baby = putToBed(nursery({words: [...TO_SLEEP, 120, 40, 120, 40, 120, 40, ...DROP, 0, 0, 0, 0], energy: 20}));
  sleepSounds(baby, "tummy");
  baby.ticks(36);
  baby.press(785, 280);
  baby.ticks(4);
  baby.move(300, 590);
  baby.tick();
  baby.release(300, 590);
  assert.deepEqual(baby.ticks(3), ["drop-asleep-1", "crib-sleep-tummy-0", "crib-sleep-tummy-1"]);
  assert.deepEqual(baby.kinds("baby-voice"), []);
  assert.equal(baby.tick(), "crib-sleep-tummy-2");
  assert.deepEqual(baby.kinds("baby-voice"), ["323,324,325"]);
  assert.deepEqual(baby.words, []);
});

test("a sleeping baby in the hand chooses each breath independently and can wake only on a missed breath", () => {
  // Three rises to level 100. At 29 the hand requests a breath, in at 49 and out at 50. Each starts on
  // the next update, drawing its script and the talk wait. At 30 the 9 percent draw wakes the baby.
  for (const [choice, slots] of [[196, "323,324,325"], [200, "329,330,331"]]) {
    const baby = nursery({energy: 20, words: [0, 0, 0, 116, choice, 0, 0, 0, 116, choice, 0, 0, 0, 120, 36]});
    sleepSounds(baby, "back");
    baby.press(500, 300);
    baby.ticks(3);
    assert.equal(baby.tick(), "held-6-62-0");
    assert.deepEqual(baby.kinds("baby-voice"), []);
    assert.equal(baby.tick(), "held-asleep-still-0");
    assert.deepEqual(baby.kinds("baby-voice"), [slots]);
    baby.move(520, 300);
    assert.deepEqual(baby.ticks(2), ["held-asleep-moving-0", "held-asleep-moving-0"]);
    assert.deepEqual(baby.kinds("baby-voice"), [slots, slots]);
    assert.deepEqual(baby.asks().at(-1), ["normal", 50]);
    assert.deepEqual(baby.words, []);
  }
});

test("a breath waiting in the hand keeps its place while a layered action finishes", () => {
  // The first request is for a breath in. A breath out cannot replace it. The next draw misses both a
  // breath and a wake-up while the fifth frame of action 111 plays.
  const baby = nursery({energy: 20, words: [0, 0, 0, 0, 0, 0, 200, 120, 40]});
  sleepSounds(baby, "back");
  baby.press(500, 300);
  baby.ticks(3);
  baby.state.layer = {name: "111", frames: 5, shown: 0, sounds: [], pairs: [], count: 1};
  baby.ticks(4);
  assert.equal(baby.state.layer.shown, 4);
  assert.deepEqual(baby.kinds("baby-voice"), []);
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 0, 0, 120, 40); // Breath script, talk wait and another missed breath and wake-up.
  baby.tick();
  assert.deepEqual(baby.kinds("baby-voice"), ["323,324,325"]);
  assert.deepEqual(baby.words, []);
});

test("the biorhythm search offers sleep inside the inset only below 30 energy, even during a cry", () => {
  const sleep = (energy, rect = [100, 20, 924, 668], crying = false) =>
    searchGoals(rect, [0, 0, 1024, 768], crying, false, null, null, null, energy).find(goal => goal.name === "sleep");
  assert.deepEqual(sleep(9), {name: "sleep", weight: 250, priority: 99});
  for (const energy of [10, 29]) {
    assert.deepEqual(sleep(energy, undefined, true), {name: "sleep", weight: 25, priority: 75});
  }
  assert.equal(sleep(30), undefined);
  assert.equal(sleep(9, [99, 20, 924, 668]), undefined);
  assert.equal(sleep(9, [100, 20, 925, 668]), undefined);
  assert.equal(sleep(9, [100, 20, 924, 669]), undefined);
});

test("a tired baby can stop babbling, sit, yawn and fall asleep on the floor without a lift", () => {
  // Word 0 draws the babble and then sleep in the first biorhythm search. It also takes the
  // yawn in 566, the back in the next choice, the shortest rests and the stir in 574.
  const baby = nursery({biorhythms: true, energy: 9, brain3: 0, words: Array(30).fill(0)});
  baby.room.setAttribute("transform", "translate(500 600)");
  baby.state.diaper = {status: 0, time: 0, countdown: 1000, block: 0};
  baby.binding.entered();
  assert.deepEqual(baby.kinds("resume"), ["babble"]);
  assert.equal(baby.tick(), "crib-sit-0");
  assert.deepEqual(baby.kinds("resume"), ["babble", "sleep"]);
  assert.deepEqual(baby.ticks(7), ["crib-sit-0", "crib-sit-0", "crib-sit-0", "crib-24-3-0",
                                   "crib-yawn-0", "crib-3-24-0", "crib-sit-0"]);
  assert.deepEqual(baby.ticks(6), ["crib-24-3-0", "crib-lie-back-0", "crib-23-49-0", "crib-sleep-back-0",
                                   "crib-sleep-back-0", "crib-stir-back-0"]);
  assert.equal(baby.line.dataset.energy, "9");
  assert.equal(baby.tick(), "crib-sleep-back-0");
  assert.equal(baby.line.dataset.energy, "11");
  assert.equal(baby.binding.staysBehind(), false);
});

test("a stroke interrupts a floor nap during the yawn or in deep sleep and the planner moves on", () => {
  for (const [energy, updates, frame] of [[20, 6, "crib-yawn-0"], [9, 12, "crib-sleep-back-0"]]) {
    // The first biorhythm search gives goal 32 priority 75 or 99. Both allow a touch.
    const baby = nursery({biorhythms: true, tickle: true, energy, brain3: 0, words: Array(120).fill(0)});
    baby.room.setAttribute("transform", "translate(500 600)");
    baby.state.diaper = {status: 0, time: 0, countdown: 1000, block: 0};
    baby.binding.entered();
    // Skip the extra 15 percent goal search that could immediately replace the priority-75 nap.
    baby.words.fill(396);
    baby.tick();
    baby.words.fill(0);
    assert.deepEqual(baby.kinds("resume"), ["babble", "sleep"]);
    assert.equal(baby.ticks(updates - 1).at(-1), frame);
    baby.press(540, 584);
    baby.move(500, 584);
    const frames = baby.ticks(3);
    assert.equal(baby.room.dataset.held, undefined);
    assert.equal(baby.kinds("tickled").length, 1);
    assert.equal(frames.includes("tickle-686-0"), true);
    baby.release(500, 584);
    baby.ticks(8);
    assert.deepEqual(baby.kinds("resume"), ["babble", "sleep", "babble"]);
    assert.equal(baby.line.dataset.energy, String(energy));
  }
});

test("a stroke wakes a floor nap after the sleeping landing and leaves crib sleep and the touch lock alone", () => {
  const baby = putToBed(nursery({energy: 20, feels: true, tickle: true}));
  for (let i = 0; i < 60 && baby.href() !== "crib-sleep-back-0"; i++) baby.tick();
  assert.equal(baby.href(), "crib-sleep-back-0");
  // Goal 15 protects the crib at priority 100. A direct press on the baby still picks it up asleep.
  baby.press(740, 264);
  baby.move(785, 264);
  baby.tick();
  baby.release(785, 264);
  assert.equal(baby.kinds("tickled").length, 0);
  baby.press(785, 280);
  assert.equal(baby.href(), "crib-lift-back-0");
  baby.ticks(2);
  baby.move(300, 590);
  baby.release(300, 590);
  assert.equal(baby.href(), "drop-asleep-0");
  // Processing stays off through the landing. The sleeping goal takes over only once action 641 ends.
  baby.press(340, 574);
  baby.move(300, 574);
  assert.deepEqual(baby.ticks(2), ["drop-asleep-1", "crib-sleep-tummy-0"]);
  baby.release(300, 574);
  assert.deepEqual(baby.kinds("resume"), ["inCrib", "sleep"]);
  baby.state.tickleLock = true;
  baby.press(340, 574);
  baby.move(300, 574);
  baby.tick();
  assert.equal(baby.kinds("tickled").length, 0);
  assert.deepEqual(feelings(baby), [[11, 100]]);
  baby.state.tickleLock = false;
  baby.asks();
  baby.tick();
  assert.equal(baby.kinds("tickled").length, 1);
  assert.equal(baby.kinds("played").length, 1);
  assert.deepEqual(feelings(baby), [[0, 25]]);
  assert.equal(baby.asks().at(-1)[0], "normal");
});

test("a baby lifted asleep sleeps on in the hand, gains energy, and lands asleep near the floor", () => {
  const baby = putToBed(nursery({words: [...TO_SLEEP, 0, 0, ...DROP, 0, 0, 80], energy: 20}));
  baby.ticks(36);
  assert.equal(baby.href(), "crib-sleep-back-0");
  // Action 290 lifts a baby in state 49, and the hand unties it from the crib.
  baby.press(785, 280);
  assert.equal(baby.href(), "crib-lift-back-0");
  assert.equal(baby.room.dataset.held, "true");
  assert.deepEqual(baby.layers(), ["backdrop", "crib front", "toy", "baby"]);
  assert.equal(baby.tick(), "crib-lift-back-1");
  // Held still and asleep it plays action 638 behind the transition from state 6 to 62, and each completed action
  // gains one point of energy. Word 0 passes the 30 percent draw that keeps it asleep.
  assert.deepEqual(baby.ticks(3), ["held-6-62-0", "held-asleep-still-0", "held-asleep-still-0"]);
  assert.deepEqual(baby.kinds("care-fields").map(({energy}) => energy), [21, 22]);
  // Moved, it plays action 640 in state 62.
  baby.move(300, 590);
  assert.equal(baby.tick(), "held-asleep-moving-0");
  // Let go near the floor it lands asleep with action 641, and the sleep goal's state 43 plays action 485.
  baby.release(300, 590);
  assert.equal(baby.href(), "drop-asleep-0");
  assert.equal(baby.room.dataset.held, undefined);
  assert.deepEqual(baby.ticks(2), ["drop-asleep-1", "crib-sleep-tummy-0"]);
  assert.deepEqual(baby.kinds("resume"), ["inCrib", "sleep"]);
  // Asleep on the floor it gains two points at each completed action, where it lies.
  assert.equal(baby.tick(), "crib-sleep-tummy-0");
  assert.deepEqual(baby.kinds("care-fields").map(({energy}) => energy), [21, 22, 23, 25]);
  assert.equal(baby.transform(), "translate(300 590)");
  assert.deepEqual(baby.words, []);
});

test("a baby asleep on the floor wakes on its tummy, sits up and goes back to the planner", () => {
  // From the floor sleep: 575's count and stir chance, then the wake's counts of action 573, 572's counts, its nod and
  // tilt before the first sits and behind the yawn, and the goal the planner draws, Babble for word 0, and Babble's
  // phoneme.
  const baby = putToBed(nursery({words: [...TO_SLEEP, 0, 0, ...DROP, 0, 0, 80, ...Array(11).fill(0)], energy: 20}));
  baby.ticks(36);
  baby.press(785, 280);
  baby.ticks(4);
  baby.move(300, 590);
  baby.tick();
  baby.release(300, 590);
  baby.ticks(3);
  baby.line.dataset.energy = "96";
  // 575's second sleep, then the wake from the tummy: action 573 behind the transition from state 50 to 27, then 571.
  assert.deepEqual(baby.ticks(6), ["crib-sleep-tummy-0", "crib-50-27-0", "crib-stretch-tummy-0",
                                   "crib-crawl-tummy-0", "crib-stretch-tummy-0", "crib-wake-tummy-0"]);
  // HandleSleepScripts(true) then plays 572, sitting up with a yawn, and its false ends the sleep.
  assert.deepEqual(baby.ticks(8), ["crib-3-24-0", "crib-sit-0", "crib-24-3-0", "crib-yawn-0", "crib-3-24-0",
                                   "crib-sit-0", "crib-sit-0", "crib-sit-0"]);
  assert.equal(baby.tick(), "crib-sit-0");
  assert.deepEqual(baby.kinds("resume"), ["inCrib", "sleep", "babble"]);
  assert.deepEqual(baby.timers, []);
  assert.deepEqual(baby.words, []);
});

for (const floor of [false, true]) {
  test(`a tummy wake-up ${floor ? "on the floor" : "in the crib"} chooses a crawl and voices action 571 at cue 0`, () => {
    // A 66 percent draw puts the baby on its tummy in the crib. On the floor a sleeping baby always lands that way.
    const start = floor ? [...TO_SLEEP, 0, 0, ...DROP] : [...TO_SLEEP.slice(0, -3), 264, 0, 80];
    const baby = putToBed(nursery({words: [...start, ...Array(100).fill(0)], energy: 20,
                                   careVoice: true, tummyWake: true}));
    baby.state.voice.wait = 400;
    baby.ticks(36);
    if (floor) {
      baby.press(785, 280);
      baby.ticks(4);
      baby.move(300, 590);
      baby.tick();
      baby.release(300, 590);
      baby.words.fill(80); // Two sleep repeats and a 20 percent draw, just outside the stir chance.
      baby.ticks(3);
    }
    assert.equal(baby.href(), "crib-sleep-tummy-0");
    baby.line.dataset.energy = "96";
    // Action 573 chooses a script of 483 between its two stretch counts.
    baby.words.unshift(0, floor ? 4 : 0, 0);
    assert.deepEqual(baby.ticks(3), ["crib-sleep-tummy-0", "crib-50-27-0", "crib-stretch-tummy-0"]);
    const crawl = floor ? "table-483-1-" : "crib-crawl-tummy-";
    assert.deepEqual(baby.ticks(floor ? 35 : 37), Array.from({length: floor ? 35 : 37}, (_, i) => crawl + i));
    assert.deepEqual(baby.ticks(2), ["crib-stretch-tummy-0", "crib-wake-tummy-0"]);
    assert.equal(baby.ticks(20).at(-1), "crib-wake-tummy-20");
    assert.equal(baby.state.layer, null);
    // After frame 7424, draw 49 percent for 109 or 50 for 110. The sound plays one or two updates later.
    baby.words.unshift(floor ? 200 : 196);
    assert.equal(baby.tick(), "crib-wake-tummy-21");
    assert.equal(baby.state.layer?.name, floor ? "110" : "109");
    if (floor) assert.equal(baby.tick(), "crib-wake-tummy-22");
    assert.deepEqual(baby.kinds("baby-voice"), []);
    assert.equal(baby.tick(), floor ? "crib-wake-tummy-23" : "crib-wake-tummy-22");
    assert.deepEqual(baby.kinds("baby-voice"), [floor ? "335" : "188"]);
    assert.equal(baby.ticks(floor ? 16 : 17).at(-1), "crib-wake-tummy-39");
    assert.equal(baby.tick(), "crib-3-24-0");
  });
}

test("a tired baby held still falls asleep in the hand, and a rocked one at a tiredness of 20 at least", () => {
  // Below energy 25 the level starts at 70 and rises by 10 at a 40 percent chance: three rises to 100.
  const tired = nursery({words: [0, 0, 0, 0], energy: 20});
  tired.press(500, 300);
  assert.equal(tired.href(), "held-reference-0");
  assert.deepEqual(tired.ticks(5), ["held-still-0", "held-still-0", "held-still-0", "held-6-62-0",
                                    "held-asleep-still-0"]);
  assert.deepEqual(tired.kinds("care-fields"), [{energy: 21}]);
  assert.deepEqual(tired.words, []);
  // At energy 90 the tiredness is 10: held still, the 5 percent chance fails for word 36 (9).
  const still = nursery({words: Array(11).fill(36), energy: 90});
  still.press(500, 300);
  assert.deepEqual(still.ticks(11), Array(11).fill("held-still-0"));
  // Rocked, moving each update, the chance is 10 percent, which it passes: ten rises, and the eleventh completed
  // action plays 669, asleep, from state 6.
  const rocked = nursery({words: [...Array(10).fill(36), 0], energy: 90});
  rocked.press(500, 300);
  const shown = [];
  for (let update = 0; update < 11; update++) {
    rocked.move(update % 2 ? 500 : 510, 300);
    shown.push(rocked.tick());
  }
  assert.deepEqual(shown, [...Array(10).fill("held-moving-0"), "held-asleep-rise-0"]);
  assert.deepEqual(rocked.kinds("care-fields"), [{energy: 91}]);
  assert.deepEqual(rocked.words, []);
});

// What the baby feels, each an emotion with its strength.
const feelings = baby => baby.state.emotions.map(({emotion, strength}) => [emotion, strength]);

test("the eyes of a baby in its crib close as it falls asleep and open as it wakes", () => {
  // With brain value 3 at 10 the tired level is four times what the energy lacks to 25, 20 at energy 20.
  const baby = putToBed(nursery({energy: 20, brain3: 10, feels: true}));
  const until = frame => { while (baby.tick() !== frame); };
  // The hand gave the baby emotion 0, whose expression asks for normal eyes in the next update.
  assert.deepEqual([feelings(baby), baby.asks()], [[[0, 25]], []]);
  baby.tick();
  assert.deepEqual(baby.asks(), [["normal", 20]]);
  // Cue 0 of metascript 566 gives the sleepy baby emotion 10. Its expression lowers the lids, and the crib, which asks
  // for the eyes of an awake baby in each update, lifts them again in the same one.
  until("crib-yawn-0");
  assert.deepEqual([feelings(baby), baby.asks().slice(0, 2)], [[[10, 50]], [["normal", 100], ["normal", 20]]]);
  // Action 568 lays the baby down with its eyes open. The update that finds it finished puts the baby asleep with
  // emotion 11, and the state asks for closed eyes in the next one.
  until("crib-lie-back-0");
  baby.asks();
  assert.equal(baby.tick(), "crib-23-49-0");
  assert.deepEqual([feelings(baby), baby.asks()], [[[11, 100]], []]);
  assert.equal(baby.tick(), "crib-sleep-back-0");
  assert.deepEqual(baby.asks(), [["closed", 20]]);
  // Asleep it gains energy, so the tired level each update asks with falls to 12.
  until("crib-stir-back-0");
  baby.ticks(2);
  assert.equal(baby.line.dataset.energy, "22");
  assert.deepEqual(baby.asks(), [["closed", 12]]);
  // Awake again at energy 98, the baby is as tired as brain value 3 tells. At its next completed action it feels
  // emotion 0 again, at a strength it draws.
  baby.line.dataset.energy = "96";
  until("crib-sit-0");
  assert.deepEqual(baby.asks(), [["closed", 10], ["normal", 10]]);
  assert.deepEqual(feelings(baby), [[0, 1]]);
});

test("a baby in its crib looks at the player or elsewhere, nods as it grows sleepy and sleeps looking forward", () => {
  const baby = putToBed(nursery({words: [...TO_SLEEP, 0, 80, 0, 80, 0], energy: 20}));
  baby.ticks(25);
  baby.looks();
  // The landing's last look at the player, then the first look of action 577: the player, the head held straight
  // (fudger 5).
  baby.tick();
  assert.deepEqual(baby.looks(), [["user"], ["scriptUser"], ["aim", 5, 0]]);
  // Action 566 looks at the player behind the three sits, and nods by 10 and tilts by 5 behind its own first two.
  baby.ticks(4);
  assert.deepEqual(baby.looks(), [["scriptUser"]]);
  baby.ticks(2);
  assert.deepEqual(baby.looks(), [["aim", 4, -10], ["aim", 5, -5]]);
  // Asleep it turns its head forward in every update.
  baby.ticks(3);
  assert.deepEqual(baby.looks(), []);
  baby.ticks(3);
  assert.deepEqual(baby.looks(), Array(3).fill(["forward"]));
  // The fourth look of 577 draws a point of the room for the eyes and turns and nods the head by its own draws.
  const other = putToBed(nursery({words: [9, 12, 0, 0, 2000, 800, 0, 0]}));
  other.ticks(25);
  other.looks();
  other.tick();
  assert.deepEqual(other.looks().slice(1), [["scriptEyes", [500, 200]], ["aim", 3, -35], ["aim", 4, -25]]);
});

test("a baby lifted asleep keeps its eyes shut in the hand and on the floor, and a yawn shuts them", () => {
  const baby = putToBed(nursery({energy: 20, feels: true}));
  const until = frame => { while (baby.tick() !== frame); };
  until("crib-sleep-back-0");
  baby.asks();
  // The hand takes the crib's emotion away and gives the sleeping baby emotion 10.
  baby.press(785, 280);
  assert.deepEqual([feelings(baby), baby.asks()], [[[10, 100]], []]);
  // Let go near the floor the baby lands asleep. The hand's emotion goes with it, and the expression that follows opens
  // the eyes, which each update of state 13 shuts again.
  baby.ticks(2);
  baby.move(300, 590);
  baby.release(300, 590);
  assert.deepEqual([baby.href(), feelings(baby)], ["drop-asleep-0", []]);
  baby.tick();
  assert.deepEqual(baby.asks(), [["normal", 50], ["closed", 50]]);
  until("crib-sleep-tummy-0");
  assert.deepEqual([feelings(baby), baby.asks()], [[[11, 100]], []]);
  baby.line.dataset.energy = "96";
  until("crib-wake-tummy-0");
  assert.deepEqual(baby.asks(), [["normal", 50]]);
  // Metascript 572 aims both lids at 100 as its yawn, action 12, starts, and asks for normal eyes behind it.
  assert.deepEqual(baby.ticks(3), ["crib-3-24-0", "crib-sit-0", "crib-24-3-0"]);
  assert.deepEqual(baby.asks(), [[16, 100], [15, 100]]);
  assert.deepEqual(baby.ticks(2), ["crib-yawn-0", "crib-3-24-0"]);
  assert.deepEqual(baby.asks(), [["normal", 50]]);
  // Its cue 0 takes the emotion away before its last sits.
  assert.deepEqual(feelings(baby), [[11, 100]]);
  baby.ticks(2);
  assert.deepEqual(feelings(baby), []);
});

test("a baby held asleep that falls from high up keeps its eyes shut until it has landed", () => {
  const baby = putToBed(nursery({energy: 20, feels: true}));
  while (baby.tick() !== "crib-sleep-back-0");
  baby.press(785, 280);
  baby.ticks(2);
  baby.move(300, 300);
  baby.release(300, 300);
  baby.asks();
  // The expression without the hand's emotion opens them once, and each update of the fall and the landing shuts them.
  const seen = [];
  while (baby.kinds("resume").length < 2) seen.push([baby.tick(), baby.asks().map(([asked]) => asked)]);
  assert.deepEqual(seen.filter(([, asks]) => asks.length), [["held-asleep-still-0", ["normal", "closed"]]]);
  assert.equal(seen.some(([frame]) => frame === "landing-25"), true);
});

test("a baby that the returning player finds asleep in its crib has its eyes shut at once", () => {
  const baby = putToBed(nursery({words: [9, 0, 0, 0, 0, 0, 0, 200, 0, 0, 0, 0, 80]}));
  baby.ticks(26);
  baby.binding.staysBehind();
  baby.later(660);
  baby.tick();
  baby.asks();
  baby.binding.resume();
  baby.tick();
  assert.deepEqual(baby.asks(), [["closed", 50, true]]);
});

test("the lids of a tired baby come down in the hand with its sleep level until it shuts its eyes", () => {
  // Below energy 25 the sleep level starts at 70. At the 40 percent chance, which word 160 fails, it rises by 10 and
  // the eyes stay as they are. Otherwise they show the level, which is above the tired level.
  const tired = nursery({words: [160, 0, 160, 0, 0], energy: 20});
  tired.press(500, 300);
  const asked = [];
  for (let update = 0; update < 5; update++) {
    tired.tick();
    asked.push(tired.asks());
  }
  assert.deepEqual(asked, [[["normal", 70]], [], [["normal", 80]], [], [["closed", 50]]]);
  // A shake wakes the baby at level 0, and the action that completes in the same update puts it back at 70.
  const shaken = putToBed(nursery({words: [...TO_SLEEP, 40, 40, 0, 160], energy: 20, brain3: 10}));
  shaken.ticks(36);
  shaken.press(785, 280);
  assert.deepEqual(shaken.asks().at(-1), ["closed", 20]);
  shaken.tick();
  shaken.move(985, 280);
  assert.equal(shaken.tick(), "held-shaken-0");
  assert.deepEqual(shaken.asks(), [["normal", 20], ["normal", 70]]);
});

test("a hand that moves more than 100 pixels in an update shakes the baby, and wakes one held asleep", () => {
  // Brain value 3 below 20 lets the shake test run. Below sleep level 50 it needs no draw: the count starts at 35
  // and the baby moved in state 6 plays action 598. Word 100 (25) fails the 20 percent chance to rise.
  const awake = nursery({words: [100, 100], brain3: 10});
  awake.press(500, 300);
  awake.move(700, 300);
  assert.deepEqual(awake.ticks(2), ["held-shaken-0", "held-shaken-0"]);
  assert.deepEqual(awake.words, []);
  // Asleep, each update the shake test runs at a 10 percent chance, which 40 (10) fails and 0 passes. Woken at level
  // 0, the tired baby is at level 70 at once, and 160 (40) fails the rise.
  const baby = putToBed(nursery({words: [...TO_SLEEP, 40, 40, 0, 160], energy: 20, brain3: 10}));
  baby.ticks(36);
  baby.press(785, 280);
  assert.equal(baby.tick(), "crib-lift-back-1");
  baby.looks();
  baby.move(985, 280);
  assert.equal(baby.tick(), "held-shaken-0");
  // Woken, it aims the head's tilt at 0.
  assert.deepEqual(baby.looks().filter(([kind]) => kind === "aim"), [["aim", 5, 0]]);
  assert.deepEqual(baby.kinds("care-fields"), []);
  assert.deepEqual(baby.words, []);
});

test("a sharp movement asks for a different voice action when it wakes a baby", () => {
  for (const waking of [false, true]) {
    const baby = waking ? putToBed(nursery({energy: 20, brain3: 10, words: [...TO_SLEEP, 40, 40, 0, 160, 0, 0, 160, 160]}))
      : nursery({brain3: 10, words: [100, 0, 0, 100, 100]});
    for (const [action, frames, sound] of [[111, "11", "345"], [681, "14", "2452"]]) {
      baby.nodes["layered-" + action] = {dataset: {frames, voice: ""},
        children: [{dataset: {layerFrame: "1", script: "0", sound}}]};
    }
    if (waking) {
      baby.ticks(36);
      baby.press(785, 280);
      baby.tick();
    } else baby.press(500, 300);
    baby.move(985, 280);
    assert.equal(baby.tick(), "held-shaken-0");
    assert.equal(baby.state.layer, null);
    baby.tick();
    assert.equal(baby.state.layer.name, waking ? "111" : "681");
    assert.deepEqual(baby.kinds("baby-voice"), []);
    baby.tick();
    assert.deepEqual(baby.kinds("baby-voice"), [waking ? "345" : "2452"]);
    assert.deepEqual(baby.words, []);
  }
});

// All three actors share a Nursery and the crib's foreground. Each has its own frames, care and draws.
function sharedCrib(order = [0, 1, 2], ticks = 26) {
  const main = new EventTarget(), children = [];
  const shared = Object.assign(new EventTarget(), {
    children, dataset: {room: "Nursery", cribLedges: LEDGES},
    closest: () => null, querySelectorAll: () => [], setPointerCapture() {},
    querySelector(selector) {
      if (selector === "img[data-crib-front]") return children.find(layer => layer.name === "crib front");
      return selector.endsWith('[data-toy-kind="intercom"]') ? {} : null;
    },
    insertBefore(node, before) {
      children.splice(children.indexOf(node), 1);
      children.splice(children.indexOf(before), 0, node);
    },
    append(node) { children.splice(children.indexOf(node), 1); children.push(node); },
  });
  function pointer(type, x, y) {
    shared.dispatchEvent(Object.assign(new Event(type), {pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y}));
  }
  const babies = [0, 1, 2].map(index => {
    const baby = nursery({shared, mainDocument: index ? main : null, prefix: `playmate${index}-`, words: [9, 0, 0, 0]});
    baby.room.ownerSVGElement.name = "baby " + index;
    baby.room.setAttribute("transform", `translate(${500 - 100 * index} 300)`);
    return baby;
  });
  // Each baby has just noticed its playmates. Their glance draws stay outside the scripted crib updates.
  for (const {state} of babies) {
    for (const baby of babies) if (baby.state !== state) state.attention.noticed.set(baby.room, state.attention.clock);
  }
  // All three bounds contain ball 70 at (785, 205). The earlier glides are still in progress.
  for (const index of order) {
    pointer("pointerdown", 500 - 100 * index, 300);
    pointer("pointermove", 785, 200);
    pointer("pointerup", 785, 200);
    assert.equal(babies[index].binding.staysBehind(), false);
  }
  for (const index of order) babies[index].ticks(ticks);
  return {babies, pointer};
}

test("a press during overlapping crib glides lifts the baby drawn in front in either drop order", () => {
  for (const [back, front] of [[0, 1], [1, 0]]) {
    const {babies, pointer} = sharedCrib([back, front], 1);
    assert.deepEqual(babies[front].layers().slice(1, 4), ["baby " + back, "baby " + front, "crib front"]);
    pointer("pointerdown", 785, 200);
    assert.equal(babies[front].room.dataset.held, "true");
    assert.equal(babies[back].room.dataset.held, undefined);
    babies[back].ticks(25);
    assert.equal(babies[back].transform(), "translate(785 280)");
    assert.deepEqual(babies[back].kinds("crib-sound"), [2]);
  }
});

test("three simultaneous crib drops reserve distinct places and a lifted baby clears the crib front", () => {
  const {babies, pointer} = sharedCrib();
  assert.deepEqual(babies.map(baby => baby.transform()),
    ["translate(785 280)", "translate(675 280)", "translate(900 280)"]);
  assert.deepEqual(babies.map(baby => baby.kinds("crib-sound")), [[2], [2], [2]]);
  const [first, guest] = babies;
  assert.deepEqual(first.layers(), ["backdrop", "baby 0", "baby 1", "baby 2", "crib front", "toy"]);
  // The layer that originally followed the first baby now sits behind the front too.
  pointer("pointerdown", 785, 280);
  assert.deepEqual(first.layers(), ["backdrop", "baby 1", "baby 2", "crib front", "toy", "baby 0"]);
  assert.equal(first.binding.staysBehind(), false);
  assert.equal(guest.tick(), "playmate1-crib-sit-0");
  first.words.push(9, 0, 0, 0);
  pointer("pointermove", 785, 200);
  pointer("pointerup", 785, 200);
  first.ticks(26);
  assert.equal(first.transform(), "translate(785 280)");
  assert.deepEqual(babies.map(baby => baby.words), [[], [], []]);
});

test("one cursor checks the remaining crib entries and only the changed guest returns asleep", () => {
  const {babies: [first, guest, other]} = sharedCrib();
  guest.nodes["house-controls"] = {closest: () => ({querySelector: () => ({})})};
  for (const baby of [first, guest, other]) assert.ok(baby.binding.staysBehind());
  // Revisiting a different room cannot start a second check. Removing one entry leaves the others in place.
  assert.ok(guest.binding.staysBehind());
  other.binding.stop();
  assert.deepEqual([first, guest, other].map(baby => baby.timers.length), [1, 0, 0]);
  first.words.push(20);
  guest.later(660);
  guest.words.push(0, 52, 0, 0, 200);
  first.tick();
  assert.deepEqual(guest.kinds("crib-intercom"), [{sound: "awake", index: 13}]);
  assert.equal(guest.href(), "playmate1-crib-3-24-0");
  assert.deepEqual(guest.kinds("care-fields"), []);
  first.binding.resume();
  guest.binding.resume();
  assert.deepEqual([first, guest, other].map(baby => baby.timers.length), [1, 1, 0]);
  guest.words.push(0, 0, 0, 0, 80);
  assert.equal(guest.tick(), "playmate1-crib-sleep-tummy-0");
  assert.deepEqual(guest.kinds("care-fields"), [{energy: 20}, {energy: 22}]);
  assert.equal(guest.transform(), "translate(675 280)");
  assert.equal(first.tick(), "crib-sit-0");
  assert.deepEqual(first.kinds("care-fields"), []);
  assert.deepEqual([first.words, guest.words, other.words], [[], [], []]);
});

test("a recent crib cry expires while the player is away without advancing the baby's development", () => {
  for (const away of [1, 420]) {
    const baby = putToBed(nursery({feels: true}));
    const crying = () => feelings(baby).some(([emotion]) => emotion === 2);
    // Zero draws give a 60-second wait and three sits. A fresh baby does not treat frame 0
    // as a cry. At the first completion past the wait it plays 628 with emotion 2.
    baby.ticks(30);
    assert.equal(crying(), false);
    baby.ticks(837);
    assert.equal(crying(), true);
    const before = baby.state.developmentTicks;
    assert.equal(baby.binding.staysBehind(), true);
    baby.words.push(...Array(away).fill(396)); // no change of status on the cursor's checks
    baby.ticks(away);
    baby.binding.resume();
    assert.equal(baby.state.developmentTicks, before);
    baby.words.length = 0;
    baby.press(785, 280);
    baby.move(800, 200);
    baby.release(800, 200);
    assert.equal(baby.ticks(30).at(-1), "crib-sit-0");
    assert.equal(crying(), away === 1);
  }
});

test("the Intercom relays each crib status before it changes, only while the second toy is out", () => {
  const baby = putToBed(nursery({words: [9, 0, 0, 0]}));
  baby.ticks(26);
  const toy = '.movable-toy:not([display]) [data-toy-kind="intercom"]';
  baby.room.closest(".scene").querySelector = selector => selector === toy ? {} : null;
  let receiver = null;
  const room = {querySelector: selector => selector === toy ? receiver : null};
  baby.nodes["house-controls"] = {closest: () => room};
  assert.equal(baby.binding.staysBehind(), true);
  // The first check has no receiver. The only draws are the look and the failed chance to change status.
  baby.words.push(0, 20);
  baby.tick();
  assert.deepEqual(baby.kinds("crib-intercom"), []);
  // A copy comes out of the cabinet. An awake baby plays slot 31 (index 13), then falls asleep.
  receiver = {};
  baby.later(660);
  baby.words.push(0, 52, 0, 0, 200);
  baby.ticks(21);
  assert.deepEqual(baby.kinds("crib-intercom"), [{sound: "awake", index: 13}]);
  // After a change there are 50 extra updates before the next check. The sleeping baby plays slot 43, then
  // starts crying. The crying baby plays slot 80 and stays awake.
  baby.words.push(0, 44, 0, 0, 0, 0, 144, 4);
  baby.ticks(142);
  assert.deepEqual(baby.kinds("crib-intercom").slice(1), [{sound: "asleep", index: 11}, {sound: "crying", index: 36}]);
  receiver = null;
  baby.words.push(0, 4);
  baby.ticks(21);
  assert.equal(baby.kinds("crib-intercom").length, 3);
  assert.deepEqual(baby.words, []);
});

test("an Intercom in the player's room alone cannot relay the crib", () => {
  const baby = putToBed(nursery({words: [9, 0, 0, 0, 0, 20]}));
  baby.ticks(26);
  baby.nodes["house-controls"] = {closest: () => ({querySelector: () => ({})})};
  assert.equal(baby.binding.staysBehind(), true);
  baby.tick();
  assert.deepEqual(baby.kinds("crib-intercom"), []);
  assert.deepEqual(baby.words, []);
});

test("a baby in its crib stays behind, and takes up the status the cursor gave it when the player returns", () => {
  // The drop's draws, the look and its second chance, rand2(5, 10) and the failed 50 percent crying chance, then the
  // asleep baby's turn, 25 for word 0 behind a percent draw, its back or tummy (word 0, the tummy) and action 575's
  // count and stir chance.
  const baby = putToBed(nursery({words: [9, 0, 0, 0, 0, 0, 0, 200, 0, 0, 0, 0, 80]}));
  baby.ticks(26);
  assert.equal(baby.binding.staysBehind(), true);
  // Eleven minutes later the cursor finds the baby asleep.
  baby.later(660);
  baby.tick();
  assert.equal(baby.href(), "crib-3-24-0");
  baby.binding.resume();
  // Its next update takes up the status after a ResetStack without a transition: asleep at energy 20, on its tummy,
  // and the completed action gains two points.
  assert.equal(baby.tick(), "crib-sleep-tummy-0");
  assert.deepEqual(baby.kinds("care-fields"), [{energy: 20}, {energy: 22}]);
  assert.equal(baby.transform(), "translate(785 280)");
  assert.deepEqual(baby.words, []);
});

test("the pose view cancels the leave announcement of a baby in its crib and resumes it on the return", () => {
  // The drop's draws, then the cursor's look, whose 5 percent chance fails for word 20.
  const baby = putToBed(nursery({words: [9, 0, 0, 0, 20], entry: true}));
  baby.ticks(26);
  assert.deepEqual(baby.kinds("crib-sound"), [2]);
  const leave = new CustomEvent("babyz-baby-leave", {detail: {baby: baby.room}, cancelable: true});
  baby.listeners["babyz-baby-leave"](leave);
  assert.equal(leave.defaultPrevented, true);
  // The Nursery's updates stop, and only the crib list's ageing runs: no frame changes.
  assert.equal(baby.tick(), "crib-3-24-0");
  baby.listeners["babyz-baby-return"]({detail: {baby: baby.room}});
  assert.equal(baby.tick(), "crib-sit-0");
  assert.deepEqual(baby.words, []);
});

test("changing playmates keeps a floor nap in the same room without another landing or energy gain", () => {
  const visit = {dataset: {}};
  const first = nursery({visit, biorhythms: true, energy: 9, brain3: 0, words: Array(30).fill(0)});
  first.room.setAttribute("transform", "translate(500 600)");
  first.state.diaper = {status: 0, time: 0, countdown: 1000, block: 0};
  first.binding.entered();
  assert.equal(first.tick(), "crib-sit-0");
  assert.equal(visit.floorSleepStay(), undefined);
  assert.equal(first.ticks(11).at(-1), "crib-sleep-back-0");
  const saved = visit.floorSleepStay();
  assert.equal(saved.room, "Nursery");
  assert.equal(saved.action, 574);
  first.binding.stop();
  assert.equal(visit.floorSleepStay(), undefined);
  const next = {dataset: {continuingVisit: "true"}, resumeFloorSleep: saved};
  const baby = nursery({entry: true, visit: next, words: Array(30).fill(200), energy: 9});
  assert.equal(baby.href(), "crib-sleep-back-0");
  assert.equal(baby.transform(), "translate(500 600)");
  assert.equal(baby.line.dataset.energy, "9");
  assert.deepEqual(next.floorSleepStay(), saved);
  assert.equal(baby.timers.length, 1);
  baby.press(500, 600);
  assert.equal(next.floorSleepStay(), undefined);
});

test("a playmate joins a floor nap without moving either sleeper and both leave with the player", () => {
  const nap = {room: "Nursery", x: 320, y: 600, turn: -128, action: 574, priority: 75};
  const lead = {dataset: {continuingVisit: "true"}, resumeFloorSleep: nap};
  const other = {dataset: {continuingVisit: "true"}, resumeFloorSleep: {...nap, x: 680, turn: 128, action: 575}};
  const first = nursery({entry: true, live: true, visit: lead, words: Array(200).fill(200), performance: {now: () => 0}});
  const guest = nursery({join: first, mainDocument: first.doc, shared: first.room.closest(".scene"), live: true,
                         visit: other});
  guest.binding.start(false);
  assert.equal(first.href(), "crib-sleep-back-0");
  assert.equal(guest.href(), "playmate1-crib-sleep-tummy-0");
  assert.equal(guest.room.getAttribute("display"), null);
  assert.deepEqual(lead.floorSleepStay(), lead.resumeFloorSleep);
  assert.deepEqual(other.floorSleepStay(), other.resumeFloorSleep);
  assert.equal(first.timers.length, 2);
  const leave = new CustomEvent("babyz-baby-leave", {detail: {baby: first.room}, cancelable: true});
  first.listeners["babyz-baby-leave"](leave);
  assert.equal(leave.defaultPrevented, false);
  assert.equal(guest.binding.staysBehind(), false);
  guest.binding.stop();
  assert.equal(lead.floorSleepStay(), undefined);
  assert.equal(other.floorSleepStay(), undefined);
  assert.equal(first.timers.length, 0);
  // Coming back by room travel uses the ordinary entrance, never the old nap.
  guest.binding.start(true);
  assert.equal(guest.href(), "playmate1-entry-reference-0");
  assert.equal(other.floorSleepStay(), undefined);
  assert.equal(first.timers.length, 1);
});

test("a floor nap resumes on the tummy and rejects a different room or invalid pose", () => {
  const saved = {room: "Nursery", x: 300, y: 590, turn: -16, action: 575, priority: 99};
  const restore = changes => nursery({energy: 46, words: [0, 80, 0, 80],
    visit: {dataset: {continuingVisit: "true"}, resumeFloorSleep: {...saved, ...changes}}});
  for (const changes of [{room: "Kitchen"}, {x: -1}, {y: 768}, {turn: 129}, {priority: 100}, {action: 572}, {x: "300"}]) {
    const baby = restore(changes);
    assert.equal(baby.binding.restoreFloorSleep(), false);
    assert.equal(baby.href(), "entry-reference-0");
    assert.equal(baby.timers.length, 0);
  }
  const baby = restore();
  assert.equal(baby.binding.restoreFloorSleep(), true);
  assert.equal(baby.binding.restoreFloorSleep(), false);
  assert.equal(baby.binding.staysBehind(), false);
  assert.equal(baby.timers.length, 1);
  assert.equal(baby.href(), "crib-sleep-tummy-0");
  assert.equal(baby.transform(), "translate(300 590)");
  assert.equal(baby.tick(), "crib-sleep-tummy-0");
  assert.equal(baby.line.dataset.energy, "46");
  assert.equal(baby.tick(), "crib-sleep-tummy-0");
  assert.equal(baby.line.dataset.energy, "48");
});

test("changing the group keeps a sleeping baby on the same ledge without an energy reset", () => {
  const visit = {dataset: {}};
  const first = putToBed(nursery({visit, words: [...TO_SLEEP, ...Array(20).fill(200)], energy: 20}));
  assert.equal(first.ticks(36).at(-1), "crib-sleep-back-0");
  first.binding.staysBehind();
  const saved = visit.cribStay();
  const next = {dataset: {continuingVisit: "true"}, resumeCrib: saved};
  const baby = nursery({entry: true, visit: next, words: Array(30).fill(200), energy: 46});
  assert.equal(baby.href(), "crib-sleep-back-0");
  assert.equal(baby.transform(), "translate(785 280)");
  assert.equal(baby.line.dataset.energy, "46");
  assert.equal(baby.timers.length, 1);
  assert.equal(next.cribStay().index, saved.index);
  assert.deepEqual(baby.kinds("crib-sound"), []);
  baby.press(785, 280);
  assert.equal(next.cribStay(), undefined);
});

test("a seat cry from before a group change counts until exactly 30 seconds have passed", () => {
  for (const [minuteOffset, age, wantsOut] of [[17, 419, true], [0, 419, true], [0, 420, false]]) {
    // A cry 17 updates before the handoff can now be at frame zero or in the preceding minute.
    const visit = {dataset: {continuingVisit: "true"}, minuteOffset, resumeRhythms: {seatCry: 17}};
    const baby = putToBed(nursery({visit, cribScripts: true, words: [9, 0, 0, 0, ...Array(12).fill(0)]}));
    assert.equal(baby.ticks(29).at(-1), "crib-sit-0");
    baby.state.awayTicks = age - 1 - 17 - baby.state.developmentTicks;
    assert.equal(visit.biorhythms().seatCry, age - 1);
    baby.tick();
    assert.equal(visit.cribStay().wantsOut, wantsOut);
  }
});

test("the Record Player still reaches the next beat while the lead baby stays in a crib", () => {
  const beats = [], yard = [];
  const visit = {dataset: {}, minuteOffset: 11, musicOffset: 840, updateBackYard: frame => yard.push(frame),
    dispatchEvent(event) {
      if (event.type === "babyz-record-beat") beats.push(this.shellFrame());
    }};
  const baby = putToBed(nursery({visit, words: [9, 0, 0, 0, 0, 0, 0, 200]}));
  baby.ticks(26);
  assert.equal(baby.binding.staysBehind(), true);
  const next = (Math.floor(visit.shellFrame() / 98) + 1) * 98;
  beats.length = 0;
  const start = visit.shellFrame();
  assert.ok(start > 840);
  yard.length = 0;
  baby.ticks(next - start + 1);
  assert.deepEqual(beats, [next]);
  assert.deepEqual(yard, Array.from({length: next - start + 1}, (_, i) => start + i + 1));
});

test("the next crib visit keeps a pending status change until the player comes back", () => {
  const visit = {dataset: {}};
  const first = putToBed(nursery({visit, words: [9, 0, 0, 0, 0, 0, 0, 200]}));
  first.ticks(26);
  first.binding.staysBehind();
  first.later(660);
  first.tick();
  const resumeCrib = visit.cribStay();
  assert.equal(resumeCrib.status, 2);
  assert.equal(resumeCrib.list.status, 1);
  const next = {dataset: {continuingVisit: "true"}, resumeCrib, minuteOffset: visit.shellFrame() % 840};
  assert.ok(next.minuteOffset > 0);
  const baby = nursery({visit: next, words: Array(15).fill(0), energy: 68});
  assert.ok(baby.binding.restoreCrib());
  assert.ok(baby.binding.staysBehind());
  assert.equal(baby.timers.length, 1);
  assert.equal(next.cribStay().list.next, 50);
  baby.ticks(20);
  assert.equal(next.cribStay().list.next, 30);
  assert.equal(baby.line.dataset.energy, "68");
  baby.binding.resume();
  assert.equal(baby.tick(), "crib-sleep-tummy-0");
  // The new status sets energy to 20, then completing the action awards two.
  assert.deepEqual(baby.kinds("care-fields"), [{energy: 20}, {energy: 22}]);
  assert.equal(baby.timers.length, 1);
});

test("two continuing babies cannot claim the same crib ledge", () => {
  const visit = {dataset: {}};
  const first = putToBed(nursery({visit, words: [9, 0, 0, 0]}));
  first.ticks(26);
  const create = (saved, shared) => nursery({visit: {dataset: {continuingVisit: "true"}, resumeCrib: saved},
                                           words: Array(15).fill(0), shared});
  const saved = visit.cribStay();
  const one = create(saved);
  assert.ok(one.binding.restoreCrib());
  const scene = one.room.closest(".scene");
  assert.equal(create(saved, scene).binding.restoreCrib(), false);
  const two = create({...saved, index: 1}, scene);
  assert.ok(two.binding.restoreCrib());
  assert.notEqual(two.transform(), one.transform());
  assert.equal(create({...saved, index: 30}, scene).binding.restoreCrib(), false);
  assert.equal(create({...saved, action: 999}).binding.restoreCrib(), false);
});

test("Play entry in another room cannot run a second timer over the returning crib baby", () => {
  const baby = putToBed(nursery({words: [9, 0, 0, 0, 20], entry: true}));
  baby.ticks(26);
  const leave = new CustomEvent("babyz-baby-leave", {detail: {baby: baby.room}, cancelable: true});
  baby.listeners["babyz-baby-leave"](leave);
  assert.equal(leave.defaultPrevented, true);
  const play = baby.nodes["pose-play"], slider = baby.nodes["pose-frame"];
  const empty = {dataset: {babyAbsent: "true"}, setAttribute() { assert.fail("The room has no baby to move"); }};
  baby.nodes["room-entry-pose"] = empty;
  assert.equal(play.disabled, true);
  play.click();
  assert.equal(baby.timers.length, 1);
  slider.valueAsNumber = 0;
  slider.input();
  // The cursor alone checks the crib, then the room resumes its one timer.
  assert.equal(baby.tick(), "crib-3-24-0");
  baby.nodes["room-entry-pose"] = baby.room;
  baby.listeners["babyz-baby-return"]({detail: {baby: baby.room}});
  assert.equal(baby.tick(), "crib-sit-0");
  assert.equal(play.disabled, false);
  play.click();
  assert.equal(baby.href(), "entry-reference-0");
  assert.equal(baby.timers.length, 1);
});

function element({dataset = {}, hidden = false} = {}) {
  return {
    dataset: {...dataset}, hidden, attributes: new Map(), listeners: {}, children: [], textContent: "",
    addEventListener(type, handler) { (this.listeners[type] ??= []).push(handler); },
    setAttribute(name, value) { this.attributes.set(name, String(value)); },
    removeAttribute(name) { this.attributes.delete(name); },
    getAttribute(name) { return this.attributes.get(name) ?? null; },
    contains(other) { return other === this || this.children.some(child => child.contains(other)); },
    append(child) { child.parent = this; },
    fire(type, event) { for (const handler of this.listeners[type] ?? []) handler(event); },
  };
}

// The house page of tools/babyz/house_browser.py with the Nursery and the Kitchen, the player starting in the Nursery.
function twoRooms() {
  const rooms = new Map(["Nursery", "Kitchen"].map(room => {
    const scene = element(), baby = element({dataset: {houseBaby: ""}}), section = element({dataset: {room}});
    scene.querySelector = () => null;
    baby.setAttribute("display", "none");
    section.hidden = room !== "Nursery";
    section.querySelector = selector => ({".scene": scene, 'use[data-house-baby=""]': baby})[selector];
    return [room, {scene, baby, section}];
  }));
  const navButton = element({dataset: {rect: "34,697,69,732"}}), bar = element(), house = element({hidden: true});
  bar.querySelectorAll = () => [];
  const buttons = new Map([["Nursery", "76,572,108,606"], ["Kitchen", "128,609,177,643"]].map(([room, rect]) =>
    [room, element({dataset: {room, rect}})]));
  house.children.push(...buttons.values());
  house.querySelectorAll = selector => selector === "button[data-room]" ? [...buttons.values()] : [];
  const controls = element({dataset: {size: "1024,768", firstRoom: "Nursery"}, hidden: true});
  controls.querySelector = () => bar;
  const ids = {"house-controls": controls, "house-room": element(), "house-nav": house, "house-nav-button": navButton};
  const events = [], timers = [];
  const doc = element();
  doc.getElementById = id => ids[id] ?? null;
  doc.querySelectorAll = () => [...rooms.values()].map(room => room.section);
  doc.dispatchEvent = event => {
    doc.fire(event.type, event);
    events.push([event.type, event.detail]);
    return !event.defaultPrevented;
  };
  const clock = {
    setTimeout(callback) { timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
  };
  const storage = memoryStorage();
  bindHouseTravel(doc, {getStorage: () => storage, clock});
  return {
    doc, rooms, events, storage,
    go(room) {
      // Enter or Space on the Nav button and then on the room's button, and the two updates of the house's count.
      navButton.fire("click", {detail: 0});
      buttons.get(room).fire("click", {detail: 0});
      while (timers.length) timers.shift()();
    },
    // The announcements about the baby, without the bar's and the house's sounds.
    announced: () => events.filter(([type]) => !type.startsWith("babyz-house-")),
  };
}

test("a crib continued from Play Together stays in the Nursery when the player starts elsewhere", () => {
  const page = twoRooms();
  page.go("Kitchen");
  const kitchen = page.rooms.get("Kitchen").baby, nursery = page.rooms.get("Nursery").baby;
  page.events.length = 0;
  page.doc.dispatchEvent(new CustomEvent("babyz-crib-resumed"));
  assert.equal(kitchen.dataset.babyAbsent, "true");
  assert.equal(kitchen.getAttribute("display"), "none");
  page.go("Nursery");
  assert.equal(page.events.at(-1)[0], "babyz-baby-return");
  assert.equal(page.events.at(-1)[1].baby, nursery);
  assert.ok(!page.events.some(([type]) => type === "babyz-baby-leave"));
});

test("the house leaves a baby that stays behind where it is and announces the player's return to its room", () => {
  const page = twoRooms();
  const nursery = page.rooms.get("Nursery").baby, kitchen = page.rooms.get("Kitchen").baby;
  let staying = true;
  page.doc.addEventListener("babyz-baby-leave", event => { if (staying) event.preventDefault(); });
  page.go("Kitchen");
  // The baby stays visible in its room while the player's next starting area changes.
  assert.deepEqual(page.announced(), [["babyz-baby-leave", {baby: nursery}]]);
  assert.equal(page.storage.getItem("babyz:area"), "Kitchen");
  const visits = () => page.events.filter(([type]) => type === "babyz-house-visit").map(([, detail]) => detail);
  assert.deepEqual(visits(), [{room: "Kitchen", babyRoom: "Nursery"}]);
  assert.deepEqual([nursery.getAttribute("id"), nursery.getAttribute("display")], [null, null]);
  assert.deepEqual([kitchen.getAttribute("id"), kitchen.getAttribute("display")], ["room-entry-pose", "none"]);
  assert.equal(kitchen.dataset.babyAbsent, "true");
  // Back in the Nursery the player finds it, and nothing leaves the Kitchen.
  page.go("Nursery");
  assert.deepEqual(page.announced().slice(1), [["babyz-baby-return", {baby: nursery}]]);
  assert.deepEqual(visits()[1], {room: "Nursery", babyRoom: "Nursery"});
  assert.equal(page.storage.getItem("babyz:area"), "Nursery");
  assert.equal(nursery.getAttribute("id"), "room-entry-pose");
  assert.equal(nursery.dataset.babyAbsent, undefined);
  // Out of its crib it goes with the player again.
  staying = false;
  page.go("Kitchen");
  assert.deepEqual(page.announced().slice(2), [["babyz-baby-leave", {baby: nursery}],
    ["babyz-room-enter", {room: "Kitchen"}], ["babyz-baby-arrive", {baby: kitchen, room: "Kitchen"}]]);
  assert.equal(nursery.getAttribute("display"), "none");
  assert.equal(visits().length, 2);
  assert.equal(kitchen.dataset.babyAbsent, undefined);
});

test("a reload puts the kept baby's energy and brain value 3 on the Nursery's energy line", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage();
  function page() {
    const listeners = {}, on = node => Object.assign(node, {addEventListener: (type, handler) => { node[type] = handler; }});
    const nodes = {
      "babyz-storage": {dataset: {room: "Nursery"}}, "babyz-storage-status": {textContent: ""},
      "babyz-back-up": on({}), "babyz-restore": on({}), "babyz-restore-file": on({files: [], value: ""}),
      "babyz-saved-baby": {textContent: JSON.stringify({id, save: encodeBabySave(save)})},
      "baby-energy": {dataset: {energy: "99", brain3: "3"}, textContent: "Energy: 99"},
    };
    const doc = {getElementById: name => nodes[name] ?? null, addEventListener: (type, handler) => { listeners[type] = handler; }};
    bindBabyzStorage(doc, {getStorage: () => storage, getSession: () => memoryStorage()});
    return {nodes, listeners};
  }
  // The sleep keeps its energy through a babyz-care-fields event, and the next visit starts from it. The first visit
  // comes long after the authored save, so its load also wore the medicine off, ended the illness the authored baby
  // had not caught and took the chicken pox's level to 50 (storage-page.mjs restedIllness), and brain values 4 to 6
  // go with brain value 3.
  page().listeners["babyz-care-fields"]({detail: {energy: 22}});
  const again = page();
  assert.deepEqual({...again.nodes["baby-energy"].dataset}, {energy: "22", brain3: "3", brain4: "0", brain5: "0",
    brain6: "50"});
  assert.equal(again.nodes["baby-energy"].textContent, "Energy: 22");
});

test("a baby lifted awake from its crib loses the crib's goal and draws the next one an update after its landing", () => {
  // The crib's sound and action 577's draws, the drop's, then Babble for word 0 after the landing and its phoneme.
  const baby = putToBed(nursery({words: [9, 0, 8, 0, ...DROP, 0, 0]}));
  assert.equal(baby.ticks(26).at(-1), "crib-3-24-0");
  // BabyStateHeld deletes goal 15, so the landing's hand-off resumes the planner with no goal, and UpdateGoals draws
  // one in the next update.
  baby.press(785, 280);
  baby.move(300, 590);
  baby.release(300, 590);
  assert.deepEqual(baby.ticks(26), [...Array.from({length: 25}, (_, i) => `landing-${i + 1}`), "landing-25"]);
  assert.deepEqual(baby.kinds("resume"), ["inCrib"]);
  assert.equal(baby.tick(), "planner-0");
  assert.deepEqual(baby.kinds("resume"), ["inCrib", "babble"]);
  assert.deepEqual(baby.timers, []);
  assert.deepEqual(baby.words, []);
});

test("XBallz::HitTestForClothes answers a garment's ball within the margin before a ball under the pointer", () => {
  // Ball 81 in front of ball 70, which lies within its extents.
  const balls = [[70, 0, 5, 6], [81, 0, 0, 12]];
  assert.equal(hitClothesBall(balls, 0, 0, [70], 10), 70);
  // Ball 70's extents grown by 10 run from -11 to 21 down, both edges left out.
  assert.equal(hitClothesBall(balls, 0, -11, [70], 10), 81);
  assert.equal(hitClothesBall(balls, 0, 20, [70], 10), 70);
  assert.equal(hitClothesBall(balls, 0, 21, [70], 10), -1);
  // Without a garment's ball it answers as HitTest does.
  assert.equal(hitClothesBall(balls, 0, 0, [], 10), 81);
  assert.equal(hitClothesBall(balls, 0, 14, [], 10), -1);
});

// Carried from (500, 300) and let go with ball 70 at (100, 155), inside the changing table's bounds.
function layOnTable(baby) {
  baby.press(500, 300);
  baby.move(100, 150);
  baby.release(100, 150);
  return baby;
}

function shareSeat(data, options, x, y) {
  const shared = Object.assign(new EventTarget(), {dataset: data, closest: () => null, querySelector: () => null,
    querySelectorAll: () => [], setPointerCapture() {}});
  return () => {
    const baby = nursery({...options, shared, words: Array(100).fill(0)});
    for (const type of ["pointerdown", "pointermove", "pointerup"]) {
      shared.dispatchEvent(Object.assign(new Event(type), {pointerId: 1, isPrimary: true, button: 0,
        clientX: type === "pointerdown" ? 500 : x, clientY: type === "pointerdown" ? 300 : y}));
    }
    return baby;
  };
}

test("a dirty diaper can start and stop a cry in the high chair", () => {
  const seat = shareSeat({chairSit: "150,250", room: "Kitchen"}, {biorhythms: true, careVoice: true}, 150, 150);
  const baby = seat();
  baby.state.diaper = {status: 1, time: 0, countdown: 4000, block: 1};
  assert.equal(baby.tick(), "chair-sit-0");
  baby.tick();
  assert.equal(baby.state.voice.wanted, 33);
  assert.equal(baby.state.voice.cry?.concept, 33);
  // The voice draws for the cry's sound, word and eyes before the diaper check (0x5880d4, 0x58814c).
  // The check then fails its 5% start draw and passes its 10% stop draw.
  baby.state.diaper.block = 0;
  baby.words.unshift(0, 80, 100, 20, 36);
  baby.tick();
  assert.equal(baby.state.voice.cry, null);
  assert.deepEqual(baby.kinds("crying-stage"), [{stage: 0}, {stage: -1}]);
});

test("the chair, table, slide and tub each accept just one baby during the glide and reopen on leaving", () => {
  for (const [options, data, x, y, first] of [
    [{}, {chairSit: "150,250", room: "Kitchen"}, 150, 150, "chair-drop-0"],
    [{table: true}, {changingTable: TABLE, room: "Clothes Closet"}, 100, 150, "table-drop-0"],
    [{slide: true}, {slide: "150,100,325,225,250,220,-26", room: "Back Yard"}, 200, 150, "landing-0"],
    [{bath: true}, {bathtub: TUB, bathtubSlosh: SLOSH, room: "Clothes Closet"}, 500, 450, "bath-drop-0"],
  ]) {
    const place = shareSeat(data, options, x, y);
    const seated = place();
    assert.equal(seated.href(), first, data.room);
    assert.notEqual(place().href(), first, data.room);
    seated.binding.stop();
    assert.equal(place().href(), first, data.room);
  }
});

test("three babies dropped at the same point take different seats on the couch", () => {
  const place = shareSeat({room: "Family Room",
    couch: "100,120,290,300,195,275,-26;0,135,200,315,105,290,-32;0,170,140,350,50,325,-36"},
    {couch: true, live: true}, 110, 180);
  const babies = [place(), place(), place()];
  for (const baby of babies) baby.ticks(25);
  assert.deepEqual(babies.map(baby => baby.transform()),
    ["translate(195 270)", "translate(105 285)", "translate(50 320)"]);
});

test("a baby let go above the changing table glides to its sit point during action 431 and lies there", () => {
  // State 3's entry: word 80 (20) fails the 5 percent chance of action 582, word 0 passes the 75 percent chance of
  // action 356, and word 0 draws the wait. At the completed action word 320 (80) fails the emotion's chance.
  const baby = layOnTable(nursery({words: [80, 0, 0, 320], table: true}));
  assert.equal(baby.href(), "table-drop-0");
  assert.equal(baby.transform(), "translate(100 150)");
  // Ball 70 glides from (100, 155) to the sit point (80, 187) in 15 updates, and no crib sound plays.
  const glide = [...descentPositions([100, 150], [80, 182], 15)];
  for (let update = 1; update <= 15; update++) {
    assert.equal(baby.tick(), "table-drop-" + update);
    assert.equal(baby.transform(), `translate(${glide[update - 1][0]} ${glide[update - 1][1]})`);
  }
  assert.deepEqual(baby.kinds("crib-sound"), []);
  assert.deepEqual(baby.kinds("resume"), []);
  // The update that finds action 431 finished adds goal 3, whose plan starts state 3 with action 356, and holds ball
  // 70 on the sit point.
  assert.equal(baby.tick(), "crib-stretch-tummy-0");
  assert.deepEqual(baby.kinds("resume"), ["changingTable"]);
  assert.equal(baby.transform(), "translate(80 182)");
  // At the completed action the baby plays action 356 again, and its diaper stays as it was.
  assert.equal(baby.tick(), "crib-stretch-tummy-0");
  assert.equal(baby.transform(), "translate(80 182)");
  assert.deepEqual(baby.kinds("diaper"), []);
  assert.equal(baby.diaper(), "1");
  assert.deepEqual(baby.words, []);
});

test("a baby falling onto the changing table looks at the player, and lying there turns its head", () => {
  const baby = layOnTable(nursery({words: [80, 0, 0, 320], table: true}));
  baby.looks();
  baby.ticks(15);
  assert.deepEqual(baby.looks(), Array(15).fill(["user"]));
  // The state looks forward as it starts. Each of its updates puts the irises at the player and aims the head.
  const lying = [["user"], ["aim", 3, -46], ["aim", 4, -26], ["aim", 5, -33]];
  baby.tick();
  assert.deepEqual(baby.looks(), [["user"], ["forward"], ...lying]);
  baby.tick();
  assert.deepEqual(baby.looks(), lying);
});

test("a press on the diaper of a baby on the changing table takes it off, and leaving the table puts on a clean one", () => {
  // State 3's entry as above, the completed action's failed emotion chance, the drop's draws, then Babble for word 0
  // after the landing and its phoneme.
  const baby = layOnTable(nursery({words: [80, 0, 0, 320, ...DROP, 0, 0], table: true}));
  baby.ticks(16);
  // Ball 81 lies on (80, 182) and ball 70 on (80, 187): a press 10 below ball 70 takes the diaper off, and the hand
  // takes the dirty diaper, a copy of the room's hidden model, as a closet's slot gives a toy. The baby stays.
  baby.press(80, 197);
  assert.equal(baby.touch(), "White Diaper taken off.");
  assert.equal(baby.room.dataset.held, undefined);
  assert.deepEqual(baby.kinds("closet-take").map(({toy, pointer}) => [toy, pointer.clientX, pointer.clientY]),
                   [["dirty-white-diaper", 80, 197]]);
  // The next update plays action 441 and sets status 2.
  assert.deepEqual(baby.ticks(3), ["table-441-0", "table-441-1", "crib-stretch-tummy-0"]);
  assert.deepEqual(baby.kinds("diaper"), [{status: 2}]);
  assert.equal(baby.diaper(), "2");
  // A press that hits no ball of the diaper lifts the baby with action 429. Leaving state 3 puts on a clean diaper,
  // status 0.
  baby.press(80, 171);
  assert.equal(baby.href(), "crib-lift-tummy-0");
  assert.equal(baby.room.dataset.held, "true");
  assert.deepEqual(baby.kinds("diaper"), [{status: 2}, {status: 0}]);
  assert.equal(baby.diaper(), "0");
  // The lift deleted goal 3, so the landing's hand-off resumes the planner with no goal, and UpdateGoals draws one in
  // the next update.
  baby.move(300, 590);
  baby.release(300, 590);
  assert.deepEqual(baby.ticks(26), [...Array.from({length: 25}, (_, i) => `landing-${i + 1}`), "landing-25"]);
  assert.equal(baby.tick(), "planner-0");
  assert.deepEqual(baby.kinds("resume"), ["changingTable", "babble"]);
  assert.deepEqual(baby.words, []);
});

test("the hand takes a clean diaper off the baby on the changing table as a clean one", () => {
  // State 3's entry as above. A diaper status of 0 makes the diaper a clean one.
  const baby = layOnTable(nursery({words: [80, 0, 0], table: true}));
  baby.ticks(16);
  baby.nodes["held-audio"].dataset.diaperStatus = "0";
  baby.press(80, 197);
  assert.equal(baby.touch(), "White Diaper taken off.");
  assert.deepEqual(baby.kinds("closet-take").map(({toy}) => toy), ["white-diaper"]);
  assert.deepEqual(baby.words, []);
});

// Two diapers and pants on ball 70 and a shirt on ball 81, which every frame of the baby has at its origin, and the
// bubble suit's three garments, which restyle no ball here.
const CLOTHES = {"White Diaper": {kind: 1, balls: [[70]]}, "Other Diaper": {kind: 1, balls: [[70]]},
                 "Plain Pants": {kind: 5, balls: [[70]]}, "Plaid Shirt": {kind: 6, balls: [[81]]},
                 "Left Bubble Hip Pants": {kind: 18, balls: []}, "Bubble Pants Center": {kind: 19, balls: []},
                 "Right Bubble Hip Pants": {kind: 20, balls: []}};

test("taking off the shirt sets up the spots at the saved level without advancing the illness", () => {
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper", "Plaid Shirt"]});
  const baby = nursery({words: [0, 4], table: true, clothes, brain6: 8});
  assert.deepEqual(baby.kinds("illness"), [{sick: false, spots: null}]);
  // The shirt kept the spots from being set up. At level 8 two spots show, drawn from 17 then 16 places.
  baby.press(500, 286);
  assert.deepEqual(clothes.state().worn, ["White Diaper"]);
  assert.deepEqual(baby.kinds("illness").at(-1), {sick: false, spots: "101" + "0".repeat(14)});
  assert.deepEqual([baby.line.dataset.brain6, baby.kinds("care-fields"), baby.words], ["8", [], []]);
});

test("in the Clothes Closet a garment goes on where it is let go over the baby, and a press takes it off", () => {
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const baby = nursery({words: [80, 0, 0, 320, ...DROP, 0, 0], table: true, clothes});
  // The baby stands at (500, 300), in the draw rectangle from (483, 283) to (517, 317).
  assert.deepEqual([[482, 300], [517, 300], [500, 282], [500, 317]].map(([x, y]) => baby.drop("Plaid Shirt", x, y)),
                   Array(4).fill(false));
  assert.equal(baby.touch(), undefined);
  assert.equal(baby.drop("Plaid Shirt", 483, 316), true);
  assert.equal(baby.touch(), "Plaid Shirt put on.");
  // A second shirt does not go on over the first, and stays in the room.
  assert.equal(baby.drop("Plaid Shirt", 500, 300), false);
  assert.deepEqual(clothes.state().worn, ["White Diaper", "Plaid Shirt"]);
  // Pants over a dirty diaper leave its status, and a press on them gives them to the hand as they are.
  assert.equal(baby.drop("Plain Pants", 500, 300), true);
  assert.deepEqual(clothes.state().worn, ["Plaid Shirt", "Plain Pants"]);
  assert.deepEqual([baby.diaper(), baby.kinds("diaper")], ["1", []]);
  baby.press(500, 305);
  assert.deepEqual([baby.touch(), baby.room.dataset.held], ["Plain Pants taken off.", undefined]);
  // A press 14 above ball 81 takes the shirt on it off. Nearer to ball 70 the press would be the diaper's, which lies
  // in front. Off the changing table the diaper stays on, and a press on it lifts the baby.
  baby.press(500, 286);
  assert.deepEqual(baby.kinds("closet-take").map(({toy}) => toy), ["plain-pants", "plaid-shirt"]);
  assert.deepEqual(clothes.state().worn, ["White Diaper"]);
  baby.press(500, 305);
  assert.equal(baby.room.dataset.held, "true");
  assert.equal(baby.kinds("closet-take").length, 2);
});

test("Right tap lifts a dressed baby through the same pants a normal press takes off", () => {
  for (const secondary of [false, true]) {
    const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
    const baby = nursery({table: true, clothes});
    assert.equal(baby.drop("Plain Pants", 500, 300), true);
    baby.press(500, 305, {pointerType: "touch", babyzRightTap: secondary});
    assert.equal(baby.room.dataset.held === "true", secondary);
    assert.equal(clothes.state().worn.includes("Plain Pants"), secondary);
    assert.equal(baby.kinds("closet-take").length, secondary ? 0 : 1);
  }
});

test("a mouse cannot undress or lift another baby while a touch holds a playmate", () => {
  const captures = [];
  const shared = Object.assign(new EventTarget(), {
    dataset: {room: "Clothes Closet"}, closest: () => null, querySelector: () => null,
    querySelectorAll: () => [], setPointerCapture(id) { captures.push(id); },
  });
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  assert.ok(clothes.put("Plain Pants"));
  const first = nursery({shared, table: true, clothes});
  const guest = nursery({shared, table: true, mainDocument: new EventTarget(), words: [...DROP, 0, 0]});
  guest.room.setAttribute("transform", "translate(700 300)");
  function send(type, pointerType, x, button = 0) {
    shared.dispatchEvent(Object.assign(new Event(type), {pointerId: pointerType === "touch" ? 2 : 1,
      pointerType, isPrimary: true, button, buttons: type === "pointerup" ? 0 : button === 2 ? 2 : 1,
      clientX: x, clientY: 300}));
  }
  send("pointerdown", "touch", 700);
  assert.equal(guest.room.dataset.held, "true");
  for (const button of [0, 2]) {
    send("pointerdown", "mouse", 500, button);
    send("pointerup", "mouse", 500, button);
  }
  assert.deepEqual(captures, [2]);
  assert.ok(clothes.state().worn.includes("Plain Pants"));
  assert.equal(first.kinds("closet-take").length, 0);
  send("pointermove", "touch", 600);
  assert.equal(guest.transform(), "translate(600 300)");
  send("pointerup", "touch", 600);
  assert.equal(guest.room.dataset.held, undefined);
  send("pointerdown", "mouse", 500);
  assert.deepEqual(first.kinds("closet-take").map(({toy}) => toy), ["plain-pants"]);
  send("pointerup", "mouse", 500);
  send("pointerdown", "mouse", 500);
  assert.equal(first.room.dataset.held, "true");
  assert.deepEqual(captures, [2, 1]);
});

test("one drop tries overlapping babies in drawing order, skipping covered babies and occupied clothing slots", () => {
  let chest;
  const shared = Object.assign(new EventTarget(), {
    dataset: {room: "Clothes Closet"}, closest: () => null, querySelectorAll: () => [],
    querySelector: selector => selector === "#babyz-chest" ? chest : null,
  });
  const actors = [2, 3, 1].map(depth => {
    const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
    const baby = nursery({shared, clothes, table: true});
    baby.room.ownerSVGElement.style = {zIndex: String(depth)};
    return {clothes, baby};
  });
  function drop() {
    return !shared.dispatchEvent(new CustomEvent("babyz-clothes-drop", {cancelable: true,
      detail: {garment: "Plaid Shirt", point: [500, 300]}}));
  }
  const dressed = () => actors.map(({clothes}) => clothes.state().worn.includes("Plaid Shirt"));
  assert.ok(drop());
  assert.deepEqual(dressed(), [false, false, true]);
  assert.ok(drop());
  assert.deepEqual(dressed(), [true, false, true]);
  assert.ok(drop());
  assert.deepEqual(dressed(), [true, true, true]);
  assert.equal(drop(), false);
  // A take-off, unlike a drop, starts in front. This point is within the shirt's 10 pixel
  // margin but outside the baby's own ball. One press gives the hand one garment.
  const press = () => shared.dispatchEvent(Object.assign(new Event("pointerdown"),
    {clientX: 500, clientY: 286, pointerId: 1, button: 0, isPrimary: true}));
  press();
  assert.deepEqual(dressed(), [true, false, true]);
  press();
  assert.deepEqual(dressed(), [false, false, true]);
  assert.deepEqual(actors.map(({baby}) => baby.kinds("closet-take").length), [1, 1, 0]);
  chest = {dataset: {drawRect: "500,300,600,400"}, style: {zIndex: "2.5"}, getAttribute: () => null};
  actors[1].baby.room.setAttribute("display", "none");
  assert.equal(drop(), false);
  actors[1].baby.room.removeAttribute("display");
  assert.ok(drop());
  assert.deepEqual(dressed(), [false, true, true]);
});

test("a guest's changing table gives the dirty diaper to the shared hand and changes only its own status", () => {
  const mainDocument = new EventTarget(), carried = [], sharedStatus = [];
  mainDocument.addEventListener("babyz-closet-take", ({detail}) => carried.push([detail.toy, detail.actor]));
  mainDocument.addEventListener("babyz-diaper", ({detail}) => sharedStatus.push(detail));
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const baby = layOnTable(nursery({table: true, clothes, mainDocument, entry: true, words: [80, 0, 0, 320]}));
  baby.ticks(16);
  baby.press(80, 197);
  assert.deepEqual(carried, [["dirty-white-diaper", "playmate1-"]]);
  assert.deepEqual(baby.kinds("closet-take"), []);
  assert.ok(baby.drop("Other Diaper", 80, 187));
  assert.deepEqual(baby.kinds("diaper").at(-1), {status: 0});
  assert.deepEqual(sharedStatus, []);
  assert.deepEqual(clothes.state().worn, ["Other Diaper"]);
});

test("a diaper put on the baby on the changing table is clean, and one is put on as it leaves without any", () => {
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const baby = layOnTable(nursery({words: [80, 0, 0, 320, ...DROP, 0, 0], table: true, clothes}));
  baby.ticks(16);
  baby.press(80, 197);
  assert.deepEqual(baby.kinds("closet-take").map(({toy}) => toy), ["dirty-white-diaper"]);
  assert.deepEqual(baby.ticks(3), ["table-441-0", "table-441-1", "crib-stretch-tummy-0"]);
  assert.equal(baby.diaper(), "2");
  // The diaper makes the status 0 at once, and the next update plays action 441 again for the change.
  assert.equal(baby.drop("Other Diaper", 80, 187), true);
  assert.equal(baby.diaper(), "0");
  assert.deepEqual(baby.ticks(2), ["table-441-0", "table-441-1"]);
  // Taken off once more, a White Diaper goes on as the hand lifts the baby off the table.
  baby.press(80, 197);
  assert.deepEqual(baby.kinds("closet-take").map(({toy}) => toy), ["dirty-white-diaper", "other-diaper"]);
  assert.deepEqual(clothes.state().worn, []);
  baby.press(80, 171);
  assert.equal(baby.room.dataset.held, "true");
  assert.deepEqual([clothes.state().worn, baby.diaper()], [["White Diaper"], "0"]);
});

test("a bare stroke on the changing table starts action 634 and leaves the diaper in place", () => {
  const baby = layOnTable(nursery({words: Array(100).fill(52), table: true, cry: true}));
  baby.ticks(17);
  baby.press(50, 182);
  baby.move(80, 187);
  assert.deepEqual(baby.ticks(3), ["table-27-41-0", "table-427-1-0", "table-427-1-0"]);
  assert.equal(baby.state.touchedAt, baby.state.ticks);
  baby.release(80, 187);
  assert.deepEqual(baby.ticks(2), ["table-41-27-0", "crib-stretch-tummy-0"]);
  assert.equal(baby.diaper(), "1");
  baby.press(80, 171);
  assert.equal(baby.touch(), "Holding baby.");
});

test("a brush, Rag or Towel overlapping the baby on the changing table starts action 634", () => {
  for (const kind of ["blue-brush", "rag", "towel"]) {
    const baby = layOnTable(nursery({words: Array(100).fill(52), table: true, cry: true}));
    assert.equal(baby.ticks(16).at(-1), "crib-stretch-tummy-0");
    // The baby's right edge is at 97. Touching that edge leaves action 356 alone.
    baby.hold(kind, 97, 165);
    assert.equal(baby.tick(), "crib-stretch-tummy-0");
    // One pixel in, word 52 takes script 13 % 4 = 1 of 634. Action 427 plays its second script in state 41,
    // then repeats until the hand moves away. Action 356 takes the baby back to state 27.
    baby.hold(kind, 96, 165);
    assert.deepEqual(baby.ticks(3), ["table-27-41-0", "table-427-1-0", "table-427-1-0"]);
    baby.letGo();
    assert.deepEqual(baby.ticks(2), ["table-41-27-0", "crib-stretch-tummy-0"]);
    assert.equal(baby.diaper(), "1");
  }
});

test("scrubbing a baby that already wants off the changing table keeps the cry", () => {
  const baby = layOnTable(nursery({words: Array(3000).fill(52), table: true, cry: true}));
  assert.equal(baby.ticks(16 + 392).at(-1), "table-27-41-0");
  baby.hold("rag", 70, 165);
  assert.deepEqual(baby.ticks(6), ["table-425-0", "table-425-0", "table-425-0", "table-41-27-0",
                                   "crib-stretch-tummy-0", "table-27-41-0"]);
});

test("a baby that wants off the changing table cries with metascript 633 and stops at its chance", () => {
  // Every word is 52, and (52 >> 2) % 100 is 13: the state's entry plays action 356 and draws a wait of
  // rand2(15, 60) = 28 seconds, and each completed action passes the emotion's chance.
  const baby = layOnTable(nursery({words: Array(3000).fill(52), table: true, cry: true}));
  assert.equal(baby.ticks(16).at(-1), "crib-stretch-tummy-0");
  // The update counts itself from the entry, and the baby wants out at the first completed action after
  // 28 x 14 = 392 updates.
  assert.deepEqual(new Set(baby.ticks(391)), new Set(["crib-stretch-tummy-0"]));
  // Then the 75 percent chance starts 633. Its script 13 % 9 = 4 plays 630, whose vocal action needs the baby's voice,
  // and action 425 rand2(2, 4) = 3 times in state 41, behind the transition from state 27. At 633's end the 20 percent
  // chance stops the cry with action 356 behind the transition back, and the next completed action cries again.
  assert.deepEqual(baby.ticks(7), ["table-27-41-0", "table-425-0", "table-425-0", "table-425-0", "table-41-27-0",
                                   "crib-stretch-tummy-0", "table-27-41-0"]);
  // A pose view without the cry keeps playing action 356.
  const quiet = layOnTable(nursery({words: Array(3000).fill(52), table: true}));
  quiet.ticks(16);
  assert.deepEqual(new Set(quiet.ticks(400)), new Set(["crib-stretch-tummy-0"]));
});

test("the tub remembers a changing table cry through a lift for fewer than 420 updates", () => {
  // Word 52 gives the table a 28-second wait and starts 633 on the first completion after it.
  // Word 244 in the tub picks 499's second script and passes the 75 percent chance of 629.
  for (const held of [0, 397, 398]) {
    const baby = layOnTable(nursery({words: Array(4000).fill(52), table: true, cry: true, bath: true}));
    assert.equal(baby.ticks(16 + 392).at(-1), "table-27-41-0");
    baby.words.fill(244);
    baby.press(80, 171);
    assert.equal(baby.room.dataset.held, "true");
    baby.ticks(held);
    baby.move(500, 450);
    baby.release(500, 450);
    assert.equal(baby.href(), "bath-drop-0");
    // The 22nd update after release completes 499. A recent cry starts the transition to
    // action 294. With exactly 420 updates elapsed the ordinary bath script plays instead.
    assert.equal(baby.ticks(21).at(-1), "bath-499-1-0");
    assert.equal(baby.tick(), held + 22 < 420 ? "bath-3-25-0" : "bath-535-1-0", String(held));
  }
});

test("a baby on the changing table feels something new at a completed action, and emotion 2 as it cries", () => {
  // Every word is 52 again. Each completed action passes the 75 percent chance of emotion 0, of strength rand2(1, 100),
  // which is 14, in place of the one before. The cry's two draws give emotion 2, at a 50 percent chance, of strength
  // rand2(1, 30), 14 again, and the hand takes the state's emotion away and gives the baby emotion 0 about the player.
  const baby = layOnTable(nursery({words: Array(4000).fill(52), table: true, cry: true, feels: true}));
  baby.ticks(16 + 391);
  assert.deepEqual(feelings(baby), [[0, 14]]);
  assert.equal(baby.tick(), "table-27-41-0");
  assert.deepEqual(feelings(baby), [[2, 14]]);
  baby.press(80, 171);
  assert.deepEqual(baby.state.emotions.map(({emotion, about}) => [emotion, about]), [[0, "player"]]);
});

test("a baby on the changing table may play action 582, and its diaper comes off behind the transition back", () => {
  // Word 0 passes the 5 percent chance of action 582, and word 0 draws the wait. At the completed action 356 word 320
  // fails the emotion's chance, and word 4 (1) takes 582's second script.
  const baby = layOnTable(nursery({words: [0, 0, 320, 4], table: true}));
  baby.ticks(16);
  assert.deepEqual(baby.ticks(2), ["table-27-58-0", "table-582-1-0"]);
  baby.press(80, 197);
  assert.deepEqual(baby.ticks(3), ["table-58-27-0", "table-441-0", "table-441-1"]);
  assert.deepEqual(baby.kinds("diaper"), [{status: 2}]);
  assert.deepEqual(baby.words, []);
});

test("the tub is near a draw point from 200 to 50 pixels above its sit point, as GetChairNearby has it", () => {
  const seat = [500, 610];
  for (const [point, near] of [[[400, 410], true], [[599, 559], true], [[399, 450], false], [[600, 450], false],
                               [[500, 409], false], [[500, 560], false]]) {
    assert.equal(tubNearby(point, seat), near, String(point));
  }
});

// Carried from (500, 300) and let go with its draw point at (500, 450), above the tub.
function putInTub(baby) {
  baby.press(500, 300);
  baby.move(500, 450);
  baby.release(500, 450);
  return baby;
}

test("a baby gliding into the bath keeps the outfit on an early lift and cannot take another garment", () => {
  const worn = ["White Diaper", "Plaid Shirt"];
  const clothes = createWardrobe({garments: CLOTHES, worn});
  const baby = putInTub(nursery({words: [0, 200, 12], bath: true, clothes}));
  assert.equal(baby.href(), "bath-drop-0");
  assert.equal(baby.drop("Plain Pants", 500, 450), false);
  // This point hits the shirt and lies just outside the diaper's clothing margin.
  baby.press(500, 439);
  assert.equal(baby.room.dataset.held, "true");
  assert.deepEqual(baby.kinds("bathtub-sound"), [{sound: "water", index: 3}]);
  assert.deepEqual([baby.kinds("closet-take"), baby.kinds("garment-toss")], [[], []]);
  assert.deepEqual(clothes.state().worn, worn);
  assert.equal(baby.diaper(), "1");
});

test("the bath reads the transition and places the visible frame by its own landing ball", () => {
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0], bath: true}));
  const first = baby.nodes["bath-499-2-0"];
  baby.nodes["bath-499-2-1"] = {dataset: {...first.dataset, landingBall: "3,7"}};
  baby.nodes["bath-42-3-0"].dataset.align = "";
  first.dataset.align = "";
  baby.ticks(19);
  assert.equal(baby.tick(), "bath-499-2-1");
  assert.deepEqual(baby.kinds("resume"), ["bathtub"]);
  assert.equal(baby.transform(), "translate(497 603)");
  assert.deepEqual(baby.words, []);
});

test("the hand's slosh continues as the baby enters a moved tub with its own seat, drip and bubble positions", () => {
  // The grab draws state 2. Neither release restarts that slosh. The drop draws the drip's
  // horizontal position and sit turn. The tub then passes its first bubble chance.
  const baby = nursery({bath: true, tub: true, bubbles: {}, words: [8, 876, 200, 196]});
  const rect = [283, 410, 521, 520];
  baby.tubEvent("slosh");
  assert.deepEqual(baby.slosh(), ["2-0"]);
  baby.tubEvent("move", {seat: [402, 475], rect});
  baby.tubEvent("slosh");
  baby.press(500, 300);
  baby.move(402, 320);
  baby.release(402, 320);
  assert.equal(baby.href(), "bath-drop-0");
  assert.equal(baby.drawing().tubBaby, baby.room.ownerSVGElement);
  assert.deepEqual(baby.drip(), ["translate(502 445)", 0]);
  baby.tick();
  assert.deepEqual(baby.slosh(), ["2-1"]);
  const [step] = descentPositions([402, 320], [402, 470], 18);
  assert.equal(baby.transform(), `translate(${step.join(" ")})`);
  assert.deepEqual(baby.kinds("bubble-tub").map(request => request.rect), [rect]);
  assert.deepEqual(baby.words, []);
});

test("a baby let go above the tub glides into it during action 435, and the tub takes its clothes off", () => {
  // The drop starts the tub's slosh, of state rand2(1, 2) = 1 for word 0, and draws the turn the baby sits at,
  // rand2(-50, 50), 0 for word 200. In its tenth update the diaper flies out
  // straight down, rand2(-5, 5) = 0 for word 20, at the speed rand2(25, 50) = 25 for word 0, and word 0 draws the next
  // direction's rand2(5, 15). Goal 1's bath then draws the script of action 499, the third for word 8, and the wait,
  // and at the completed action word 320 fails the look's and the emotion's chances and word 4 takes 535's second
  // script, which metascript 500 plays.
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 320, 320, 4], bath: true}));
  assert.equal(baby.href(), "bath-drop-0");
  assert.equal(baby.transform(), "translate(500 450)");
  // The tub's front is drawn over the baby from the release on, and the place marks the tub as the baby's
  // container for the Rag's update.
  assert.deepEqual([baby.front(), baby.room.dataset.container], [[["#bathtub-front", null]], "bathtub"]);
  // Ball 70 glides from (500, 455) to the sit point (500, 610) in 18 updates.
  const glide = [...descentPositions([500, 450], [500, 605], 18)];
  for (let update = 1; update <= 19; update++) {
    assert.equal(baby.tick(), "bath-drop-" + update);
    assert.equal(baby.transform(), `translate(${glide[Math.min(update, 18) - 1].join(" ")})`);
    assert.equal(baby.kinds("garment-toss").length, update < 9 ? 0 : 1, String(update));
  }
  // The tenth update, the ninth after the release, tosses the dirty diaper out of the tub from 30 pixels below the
  // baby's draw point, and the status becomes 2.
  assert.deepEqual(baby.kinds("garment-toss").map(({toy, point, dx, dy}) => [toy, point, dx, dy]),
                   [["dirty-white-diaper", [glide[7][0], glide[7][1] + 30], 0, 25]]);
  assert.deepEqual([baby.kinds("diaper"), baby.diaper()], [[{status: 2}], "2"]);
  // The update that finds action 435 finished adds goal 1, whose plan starts the bath behind the transition from state
  // 42 to 3, and holds ball 70 on the sit point.
  assert.equal(baby.tick(), "bath-42-3-0");
  assert.deepEqual(baby.kinds("resume"), ["bathtub"]);
  assert.equal(baby.transform(), "translate(500 605)");
  assert.deepEqual(baby.ticks(2), ["bath-499-2-0", "bath-535-1-0"]);
  assert.equal(baby.transform(), "translate(500 605)");
  assert.deepEqual(baby.front(), [["#bathtub-front", null]]);
  assert.deepEqual(baby.words, []);
});

test("a baby looking at a floating toy tries the left slot first and follows the water", () => {
  for (const [choice, slot] of [[[36], 0], [[40, 36], 1], [[40, 40, 320], null]]) {
    const floating = [0, 1].map(tubSlot => ({
      dataset: {tubSlot: String(tubSlot), drawRect: "-5,-5,5,5"},
      getAttribute: () => `translate(${446 + tubSlot * 108} 575)`,
    }));
    const words = [0, 200, 20, 0, 0, 8, 0, ...choice, 320, 4];
    const baby = putInTub(nursery({words, bath: true, floating}));
    baby.ticks(21);
    baby.looks();
    assert.equal(baby.tick(), "bath-535-1-0");
    assert.equal(baby.state.follows, floating[slot] ?? null);
    if (slot !== null) {
      floating[slot].getAttribute = () => "translate(500 579)";
      assert.deepEqual(baby.looks().filter(([kind]) => kind === "follow"), [["follow", [500, 579]]]);
    }
    assert.deepEqual(words, []);
  }
});

test("lifting a baby out of still water starts a slosh before choosing a water sound", () => {
  // A drop slosh of state 2 ends after 21 frames. On pickup draw a new state (1), then water sound 4.
  const baby = putInTub(nursery({words: [4, 200, 20, 0, 0, 8, 0, 0, 16], bath: true}));
  lengthen(baby, "bath-499-2-", 40);
  baby.ticks(25);
  assert.deepEqual(baby.slosh(), ["2-0"]);
  assert.deepEqual(baby.kinds("bathtub-sound"), []);
  baby.press(500, 605);
  assert.deepEqual(baby.slosh(), ["1-0"]);
  assert.deepEqual(baby.kinds("bathtub-sound"), [{sound: "water", index: 4}]);
  assert.deepEqual(baby.words, []);
});

test("the same slosh and drip continue through a lift and another baby's turn in the bath", () => {
  const doc = new EventTarget(), timers = [], layer = {dataset: {}, ownerDocument: doc};
  const babies = [];
  const shared = Object.assign(new EventTarget(), {
    dataset: {room: "Clothes Closet", bathtub: TUB, bathtubRect: TUB_RECT, bathtubSlosh: SLOSH, bathtubDrip: String(DRIP)},
    closest: () => null, querySelectorAll: () => [], setPointerCapture() {},
    querySelector(selector) {
      if (selector === ".toy-bubbles [data-bubble-layer]") return layer;
      if (selector === '[data-container="bathtub"]') return babies.find(baby => baby.room.dataset.container)?.room;
      return null;
    },
  });
  doc.querySelector = selector => selector === ".scene[data-bathtub-rect]" ? shared : null;
  doc.defaultView = {Math: {random: () => 396 / 32768}, setTimeout(fn, delay) {
    assert.equal(delay, 30);
    return timers.push(fn);
  }};
  bindBubbleMachines(doc);
  function roomStep() {
    assert.equal(timers.length, 1);
    timers.shift()();
  }
  function pointer(type, x, y) {
    shared.dispatchEvent(Object.assign(new Event(type), {pointerId: 1, isPrimary: true, button: 0, clientX: x, clientY: y}));
  }
  function drop() {
    pointer("pointerdown", 500, 300);
    pointer("pointermove", 500, 450);
    pointer("pointerup", 500, 450);
  }
  // Drip position, slosh state, sit turn, two bubble chances, lift water sound, floor drop angle and block check.
  const first = nursery({shared, bath: true, tub: true, words: [876, 0, 200, 396, 396, 12, 0, 0]});
  babies.push(first);
  drop();
  first.ticks(2);
  const guest = nursery({shared, bath: true, tub: true, mainDocument: doc, words: [200, 396, 396, 396]});
  babies.push(guest);
  for (const [id, node] of Object.entries(first.nodes)) if (id.startsWith("bathtub-")) guest.nodes[id] = node;

  // A draw from the other baby must not hide the tub's drip.
  guest.binding.stop();
  const at = "translate(600 580)";
  assert.deepEqual([first.slosh(), first.drip()], [["1-2"], [at, 1]]);
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(first.transform()).map(Number);
  pointer("pointerdown", x, y);
  assert.deepEqual(first.kinds("bathtub-sound"), [{sound: "water", index: 3}]);
  pointer("pointermove", 750, 450);
  roomStep();
  assert.deepEqual([first.slosh(), first.drip(), first.front()], [["1-3"], [at, 2], [["#bathtub-front", "none"]]]);
  pointer("pointerup", 750, 450);
  assert.deepEqual(first.words, []);
  drop();
  assert.deepEqual([guest.front(), guest.room.dataset.container], [[["#bathtub-front", null]], "bathtub"]);
  // The second drop draws only the sitting angle. The room clock now leaves the water to the guest.
  assert.deepEqual(guest.words, [396, 396, 396]);
  roomStep();
  assert.deepEqual([guest.slosh(), guest.drip()], [["1-3"], [at, 2]]);
  guest.tick();
  assert.deepEqual([guest.slosh(), guest.drip()], [["1-4"], [at, 2]]);
  guest.tick();
  assert.deepEqual([guest.slosh(), guest.drip(), guest.words], [["1-5"], [], []]);
});

test("without a bubble clock a drip still ends at the lift", () => {
  // The draws of the tub's update test up to update 21, and in update 22 RunAlways starts a drip for word 4 at
  // rand2(381, 619) = 381 for word 0, which shows its first frame, and word 80 fails the bubble's chance. The lift in
  // the bath then takes the drip away with the tub's front.
  const words = [876, 0, 200, 196, 200, 200, 200, 8, 200, 0, 4, 4, 0, 200, 200, 200, 20, 0, 0, 200, 396, 76,
                 ...Array(9).fill([396, 80]).flat(), 396, 8, 0, 80, 396, 80, 4, 0, 80, 8];
  const baby = putInTub(nursery({words, bath: true, tub: true}));
  lengthen(baby, "bath-499-2-", 40);
  baby.ticks(22);
  assert.deepEqual(baby.drip(), ["translate(381 572)", 0]);
  baby.press(500, 605);
  assert.equal(baby.href(), "held-repickup-0");
  assert.deepEqual([baby.drip(), baby.words], [[], []]);
});

test("the tub reapplies the level after the first garment flies out, before drawing the next direction", () => {
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper", "Plaid Shirt"]});
  // The draw of 8 after the shirt's speed chooses the third spot. The next direction and speed both draw 0.
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 8, 0, 0, 0], bath: true, clothes, brain6: 4}));
  baby.ticks(9);
  assert.deepEqual(baby.kinds("garment-toss").map(({toy, dx, dy}) => [toy, dx, dy]),
                   [["plaid-shirt", 0, 25], ["dirty-white-diaper", -3, 24]]);
  assert.deepEqual(baby.kinds("illness"), [{sick: false, spots: null}, {sick: false, spots: "001" + "0".repeat(14)}]);
  assert.deepEqual([baby.line.dataset.brain6, baby.words], ["4", []]);
});

test("the hand lifts the baby out of the tub in the bubble suit, which a lift from elsewhere leaves on", () => {
  // As above, with a shirt that the tub tosses out first, straight down, and then the diaper in direction 5, each at
  // the speed 25. After the lift the landing and Babble draw theirs.
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper", "Plaid Shirt"]});
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 0, 0, 8, 0, 320, 320, 4, 8, ...DROP, 0, 0], bath: true,
                                 clothes}));
  baby.ticks(22);
  assert.deepEqual(baby.kinds("garment-toss").map(({toy, dx, dy}) => [toy, dx, dy]),
                   [["plaid-shirt", 0, 25], ["dirty-white-diaper", -3, 24]]);
  assert.deepEqual(clothes.state(), {worn: [], diaper: "White Diaper", socks: ""});
  // A press that takes nothing off lifts the baby with action 17, as from state 3. The held state puts the bubble suit
  // on a baby of status 2 lifted out of the tub, and the tub's front goes.
  baby.press(500, 605);
  assert.equal(baby.href(), "held-repickup-0");
  assert.deepEqual(clothes.state().worn, ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"]);
  assert.deepEqual([baby.diaper(), baby.front(), baby.room.dataset.container],
                   ["2", [["#bathtub-front", "none"]], undefined]);
  // The lift deleted goal 1, so the landing's hand-off resumes the planner with no goal, and UpdateGoals draws one in
  // the next update.
  baby.move(300, 590);
  baby.release(300, 590);
  baby.ticks(26);
  assert.equal(baby.tick(), "planner-0");
  assert.deepEqual(baby.kinds("resume"), ["bathtub", "babble"]);
  // A baby in the suit lifted from the floor keeps it and gets no diaper.
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.transform()).slice(1).map(Number);
  baby.press(x, y);
  assert.equal(baby.room.dataset.held, "true");
  assert.deepEqual(clothes.state().worn, ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"]);
  assert.deepEqual([baby.diaper(), baby.kinds("diaper")], ["2", [{status: 2}]]);
  assert.deepEqual(baby.kinds("bathtub-sound"), [{sound: "water", index: 2}]);
  assert.deepEqual(baby.words, []);
});

test("the baby lifted out of the tub asks for the bubble suit's update, which a garment of kinds 1 to 5 bursts", () => {
  // As in the first bath test, in the White Diaper and with the room's bubble layer. The suit's body draws from the
  // page's generator: word 84 gives a draw of 21 from 100. After the lift the landing and Babble draw theirs.
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const bubbles = {};
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 320, 320, 4, 0, 84, ...DROP, 0, 0], bath: true,
                                 clothes, bubbles}));
  baby.ticks(22);
  // Dressing in the water would clear status 2 and prevent the suit on pickup.
  assert.equal(baby.drop("Other Diaper", 500, 605), false);
  assert.equal(baby.drop("Plaid Shirt", 500, 605), false);
  assert.deepEqual([baby.diaper(), clothes.state().worn], ["2", []]);
  assert.deepEqual(baby.kinds("bubble-suit-bind"), []);
  baby.press(500, 605);
  const asked = baby.kinds("bubble-suit-bind");
  assert.equal(asked.length, 1);
  // The suit blows into the room's bubble layer from ball 70, 5 pixels below the baby's origin.
  const [body] = asked;
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.transform()).slice(1).map(Number);
  assert.equal(body.scene, baby.room.closest());
  assert.equal(body.layer, bubbles);
  assert.deepEqual([body.point(), body.hidden(), body.draw(100)], [[x, y + 5], false, 21]);
  const gone = [];
  body.attach({goAway: burst => gone.push(burst)});
  baby.move(300, 590);
  baby.release(300, 590);
  baby.ticks(26);
  assert.equal(baby.tick(), "planner-0");
  // A shirt leaves the suit on. A diaper sends it away with its burst, and pants after it find no suit.
  const [bx, by] = /^translate\((\S+) (\S+)\)$/.exec(baby.transform()).slice(1).map(Number);
  assert.equal(baby.drop("Plaid Shirt", bx, by), true);
  assert.deepEqual(gone, []);
  assert.equal(baby.drop("Other Diaper", bx, by), true);
  assert.deepEqual(gone, [true]);
  assert.equal(baby.drop("Plain Pants", bx, by), true);
  assert.deepEqual([gone, clothes.state().worn], [[true], ["Plaid Shirt", "Plain Pants"]]);
  assert.deepEqual(baby.words, []);
});

test("a guest bath sends garments, sounds and bubbles to the room with the guest's identity", () => {
  const mainDocument = new EventTarget(), effects = new Map();
  for (const type of ["garment-toss", "bubble-tub", "bathtub-sound", "bubble-suit-bind"]) {
    mainDocument.addEventListener("babyz-" + type, ({detail}) => effects.set(type, detail));
  }
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const bubbles = {};
  const baby = putInTub(nursery({bath: true, tub: true, clothes, bubbles, mainDocument, entry: true,
                                 words: Array(160).fill(0)}));
  baby.ticks(22);
  assert.equal(effects.get("bathtub-sound").sound, "splash");
  baby.press(500, 605);
  assert.equal(effects.get("garment-toss").toy, "dirty-white-diaper");
  assert.equal(effects.get("bubble-tub").layer, bubbles);
  assert.equal(effects.get("bubble-suit-bind").layer, bubbles);
  assert.equal(effects.get("bathtub-sound").sound, "water");
  for (const [type, detail] of effects) {
    assert.equal(detail.actor, "playmate1-", type);
    assert.deepEqual(baby.kinds(type), []);
  }
  const gone = [];
  effects.get("bubble-suit-bind").attach({goAway: burst => gone.push(burst)});
  const [x, y] = effects.get("bubble-suit-bind").point();
  assert.ok(baby.drop("Plain Pants", x, y));
  assert.deepEqual(gone, [true]);
});

test("the tub sends the bubble suit away without its burst and tosses none of its garments", () => {
  // As above, without the landing: let go above the tub again while the slosh of the first drop still plays, the baby
  // sits at rand2(-50, 50) = 0 for word 200, and in its tenth update there the tub draws its first direction, word 20,
  // and finds no garment to toss.
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 320, 320, 4, 0, 200, 20], bath: true, clothes,
                                 bubbles: {}}));
  baby.ticks(22);
  baby.press(500, 605);
  const gone = [];
  baby.kinds("bubble-suit-bind")[0].attach({goAway: burst => gone.push(burst)});
  baby.move(500, 450);
  baby.release(500, 450);
  assert.equal(baby.href(), "bath-drop-0");
  baby.ticks(8);
  assert.deepEqual(gone, []);
  baby.tick();
  assert.deepEqual([gone, clothes.state().worn, baby.kinds("garment-toss").length], [[false], [], 1]);
  assert.deepEqual(baby.words, []);
});

test("leaving for Grandma from the bath adds a clean diaper only after the tub has undressed the baby", () => {
  for (const visit of ["clothed", "just undressed", "bathing", "in the bubble suit"]) {
    const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper", "Plaid Shirt"]});
    const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 0, 0, 8, 0, 320, 320, 4, 8, ...DROP, 0, 0], bath: true,
                                   clothes}));
    baby.ticks(visit === "clothed" ? 8 : visit === "just undressed" ? 9 : 22);
    if (visit === "in the bubble suit") {
      baby.press(500, 605);
      baby.move(300, 590);
      baby.release(300, 590);
      assert.ok(clothes.suited());
    }
    const worn = clothes.state().worn, status = baby.diaper();
    assert.equal(status, visit === "clothed" ? "1" : "2");
    baby.nodes["room-entry-pose"] = baby.room;
    const event = new CustomEvent("babyz-grandma-depart", {cancelable: true, detail: {done() {}}});
    baby.listeners["babyz-grandma-depart"](event);
    assert.equal(event.defaultPrevented, true, visit);
    assert.equal(baby.room.dataset.container, undefined);
    const changed = visit === "just undressed" || visit === "bathing";
    assert.deepEqual(clothes.state().worn, changed ? ["White Diaper"] : worn, visit);
    assert.equal(baby.diaper(), changed ? "0" : status, visit);
    baby.binding.stop();
  }
});

test("a baby that leaves the room after a bath loses the bubble suit without a burst and arrives in a clean diaper", () => {
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 320, 320, 4, 0], bath: true, clothes, bubbles: {}}));
  baby.ticks(22);
  baby.press(500, 605);
  const gone = [];
  baby.kinds("bubble-suit-bind")[0].attach({goAway: burst => gone.push(burst)});
  baby.binding.stop();
  assert.deepEqual(gone, [false]);
  // The suit's effects stop on leaving. Its three pieces come off at the destination.
  baby.binding.stop();
  assert.deepEqual([gone, clothes.state().worn],
                   [[false], ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"]]);
  assert.deepEqual([baby.diaper(), baby.words], ["2", []]);
  baby.words.push(8, 4, 0, 400);
  baby.binding.arrive("Kitchen");
  assert.deepEqual([gone, clothes.state().worn, baby.diaper()], [[false], ["White Diaper"], "0"]);
  assert.deepEqual(baby.kinds("diaper").at(-1), {status: 0});
  assert.deepEqual(baby.words, []);
});

test("a baby can reach its fifth minute during the delay on entering a room", () => {
  for (const before of [839, 838]) {
    const baby = nursery({words: [8, 4, 0, 400, 0, 0]});
    Object.assign(baby.state, {developmentTicks: before, minutesOut: 4});
    baby.binding.arrive("Kitchen");
    if (before === 838) {
      assert.deepEqual(baby.kinds("development"), []);
      baby.ticks(1);
    }
    assert.deepEqual(baby.kinds("development"), [{minutes: 5, days: 1, stages: [0, 0, 0, 1]}]);
    assert.equal(baby.state.ticks, 0);
  }
});

test("the crib clock keeps the room's minute boundary without earning a missed minute", () => {
  for (const away of [1, 2]) {
    const baby = putToBed(nursery({feels: true}));
    baby.ticks(30);
    Object.assign(baby.state, {developmentTicks: 838, minutesOut: 4});
    assert.equal(baby.binding.staysBehind(), true);
    baby.ticks(away);
    assert.deepEqual(baby.kinds("development"), []);
    baby.binding.resume();
    baby.ticks(1);
    assert.equal(baby.state.minutesOut, away === 1 ? 5 : 4);
  }
});

test("arriving in an existing dirty diaper leaves the diaper and its status alone", () => {
  const clothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const baby = nursery({words: [8, 4, 0, 400], bath: true, clothes});
  baby.binding.arrive("Kitchen");
  assert.deepEqual([baby.diaper(), baby.kinds("diaper"), clothes.state().worn], ["1", [], ["White Diaper"]]);
  assert.deepEqual(baby.words, []);
});

test("in the tub cue 7 plays moving water and drifts the baby, and cue 6 splashes or plays a hand splash", () => {
  // As in the first bath test, drawn live so that the baby turns, with action 499's third script 14 frames long. Its
  // first frame carries cue 7, and its second, third and eighth cue 6. Cue 7 plays slot 3 of the moving water for
  // word 12, passes the 75 percent chance for word 0 and draws a drift of rand2(-3, 3) = -2 for word 4, for a baby at
  // turn 0, and a count of rand2(10, 20) = 10 for word 0. The first cue 6 passes the 50 percent chance for word 0 and
  // splashes, slot 1 for word 4, while the slosh that the drop started still plays, so it draws no state. The second
  // fails the chance for word 200 and plays a hand splash, slot 0 for word 0. The third splashes, slot 0, after the
  // drop's slosh of 24 frames ended, and so starts one of state rand2(0, 1) = 1 for word 4.
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 12, 0, 4, 0, 0, 4, 200, 0, 0, 0, 4], bath: true,
                                 live: true}));
  lengthen(baby, "bath-499-2-", 14);
  const first = baby.nodes["bath-499-2-0"];
  const cued = mask => ({...first, dataset: {...first.dataset, cueMask: String(mask)}});
  Object.assign(baby.nodes, {"bath-499-2-0": cued(1 << 7), "bath-499-2-1": cued(1 << 6),
                             "bath-499-2-2": cued(1 << 6), "bath-499-2-7": cued(1 << 6)});
  assert.equal(baby.ticks(20).at(-1), "bath-42-3-0");
  // The drift adds itself to the turn from the next update on, in the 9 updates left of its count, and the turn then
  // stays.
  assert.deepEqual(turnsOf(baby, 14), [0, -2, -4, -6, -8, -10, -12, -14, -16, -18, -18, -18, -18, -18]);
  assert.deepEqual(baby.kinds("bathtub-sound"), [{sound: "water", index: 3}, {sound: "splash", index: 1},
                                                 {sound: "hand", index: 0}, {sound: "splash", index: 0}]);
  assert.deepEqual(baby.words, []);
});

test("the tub's front shows the slosh's frame in each update and its group's first frame once the slosh ends", () => {
  // The frames of the front that the page shows at the release and after each of `updates` updates, and those that a
  // slosh of `state` shows in the updates of its group's `frames`.
  const shown = (baby, updates) => [baby.slosh(), ...Array.from({length: updates}, () => {
    baby.tick();
    return baby.slosh();
  })];
  const group = (state, frames) => Array.from({length: frames}, (_, index) => [`${state}-${index}`]);
  // As in the first bath test, with action 499's third script 40 frames long, so that no completed action draws in
  // the updates looked at. The drop starts a slosh of state rand2(1, 2) = 1 for word 0, whose SloshInMid has 24
  // frames. The script's eighth frame, in update 28, carries cue 6: word 0 passes the 50 percent chance, word 0 takes
  // splash slot 0, and as the drop's slosh has ended word 0 starts one of state rand2(0, 1) = 0, whose SloshSmall has
  // 22 frames.
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 0, 0, 0], bath: true}));
  lengthen(baby, "bath-499-2-", 40);
  const first = baby.nodes["bath-499-2-0"];
  baby.nodes["bath-499-2-7"] = {...first, dataset: {...first.dataset, cueMask: String(1 << 6)}};
  // The release shows the slosh's first frame and each update the next one. The update whose count reaches the
  // group's frames shows the first frame again and ends the slosh, and the front then rests on the first frame of the
  // last state's group (Sprite_BathTub_X1::Draw, BathTub RVA 0x2fb0-0x305b).
  assert.deepEqual(shown(baby, 55), [...group(1, 24), ...Array(4).fill(["1-0"]), ...group(0, 22),
                                     ...Array(6).fill(["0-0"])]);
  assert.deepEqual(baby.kinds("bathtub-sound"), [{sound: "splash", index: 0}]);
  assert.deepEqual(baby.words, []);
  // A drop whose slosh takes state rand2(1, 2) = 2 for word 4 plays SloshBig's 21 frames.
  const big = putInTub(nursery({words: [4, 200, 20, 0, 0, 8, 0], bath: true}));
  lengthen(big, "bath-499-2-", 40);
  assert.deepEqual(shown(big, 25), [...group(2, 21), ...Array(5).fill(["2-0"])]);
  assert.deepEqual(big.words, []);
});

test("the tub's update blows bubbles by the slosh's count, splashes in its fifth update and starts drips", () => {
  // As in the tub's front test, in a scene that names the tub's draw rectangle, (381, 545) to (619, 655), with the
  // drip's frames and the room's bubble layer. The release starts the dripping before it draws the slosh's state and
  // the turn: the drip lies at rand2(381, 619) = 600 for word 876 and 55 pixels below the rectangle's top less 20, the
  // square of its distance of 100 from the middle over 500. It shows its first frame from the release on, and its
  // own update takes its three frames in updates 1 to 3 and the last one again in update 4, which deletes it. From
  // update 1 on the tub's RunUpdate draws a bubble's chance after the baby's update: 50 for the slosh's counts 1 to 9,
  // passed for word 196 in update 1 and failed for word 200 after, 20 for the counts 10 to 24, passed for word 76 in
  // update 10 and failed for word 80 after, and 3 for the count -1 once the slosh's 24 frames have shown, passed for
  // word 8 in update 25 and failed for word 12 in update 26. In update 5, its fifth, word 0 passes the splash's chance
  // and word 4 takes splash slot 1, while the drop's slosh still plays. From update 5 on, where the tub no longer
  // drips, RunAlways draws the drip's chance of 2 before the baby's update: failed for word 8, passed for word 4 in
  // update 6, whose drip lies at rand2(381, 619) = 381 for word 0 and 55 pixels below the top less 28 and takes its
  // frames in updates 6 to 8, and failed for word 396 from update 10 on. The baby's own draws stay where they were:
  // the diaper's toss in update 9 and the bath's script and wait in update 20.
  const words = [876, 0, 200, 196, 200, 200, 200, 8, 200, 0, 4, 4, 0, 200, 200, 200, 20, 0, 0, 200, 396, 76,
                 ...Array(9).fill([396, 80]).flat(), 396, 8, 0, 80, ...Array(4).fill([396, 80]).flat(), 396, 8, 396,
                 12];
  const bubbles = {};
  let left = words.length;
  const baby = putInTub(nursery({words, bath: true, tub: true, bubbles}));
  lengthen(baby, "bath-499-2-", 40);
  // The draws of the release and of each of 26 updates, the frame that the baby shows, the drip that the front shows
  // and the bubbles that the tub has asked for.
  const seen = Array.from({length: 27}, (_, update) => {
    const shown = update ? baby.tick() : baby.href();
    const drawn = left - baby.words.length;
    left = baby.words.length;
    return [drawn, shown, baby.drip(), baby.kinds("bubble-tub").length];
  });
  assert.deepEqual(seen.map(([drawn]) => drawn), [3, 1, 1, 1, 1, 4, 3, 1, 1, 4, 2, ...Array(9).fill(2), 4,
                                                  ...Array(6).fill(2)]);
  assert.deepEqual(seen.slice(19, 22).map(([, shown]) => shown), ["bath-drop-19", "bath-42-3-0", "bath-499-2-0"]);
  const first = "translate(600 580)", second = "translate(381 572)";
  assert.deepEqual(seen.map(([, , drip]) => drip), [[first, 0], [first, 0], [first, 1], [first, 2], [first, 2], [],
                                                    [second, 0], [second, 1], [second, 2], [second, 2],
                                                    ...Array(17).fill([])]);
  assert.deepEqual(seen.map(([, , , asked]) => asked), [0, ...Array(9).fill(1), ...Array(15).fill(2), 3, 3]);
  assert.deepEqual(baby.kinds("bubble-tub").map(({layer, rect}) => [layer === bubbles, rect]),
                   Array(3).fill([true, [381, 545, 619, 655]]));
  assert.deepEqual(baby.kinds("bathtub-sound"), [{sound: "splash", index: 1}]);
  assert.deepEqual(baby.kinds("garment-toss").map(({dx, dy}) => [dx, dy]), [[0, 25]]);
  assert.deepEqual(baby.words, []);
  // Without the room's bubble layer a passed chance asks for no bubble. A fifth update that fails the splash's chance,
  // for word 200, plays slot 3 of the moving water for word 12.
  const water = putInTub(nursery({words: [876, 0, 200, 196, 200, 200, 200, 8, 200, 200, 12], bath: true, tub: true}));
  water.ticks(5);
  assert.deepEqual([water.kinds("bubble-tub"), water.kinds("bathtub-sound"), water.words],
                   [[], [{sound: "water", index: 3}], []]);
});

test("a bare stroke on the lower half of the baby in the tub starts action 501", () => {
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 320, 320, 4, 320, 0, 0, 320, 320, 4],
                                  bath: true, scrub: true}));
  assert.equal(baby.ticks(22).at(-1), "bath-535-1-0");
  // Ball 70 is below the middle of the rectangle. The bath passes false to CheckForScrubbingOrTickling.
  baby.press(530, 610);
  baby.move(500, 610);
  assert.deepEqual(baby.ticks(3), ["follow-3-13-0", "poop-64-0", "poop-64-1"]);
  assert.equal(baby.state.touchedAt, baby.state.ticks);
  baby.release(500, 610);
  assert.equal(baby.tick(), "follow-13-3-0");
});

test("a Rag held over the baby in the tub scrubs it with metascript 501 until the hand takes it away", () => {
  // As in the first bath test. The baby in the tub has the draw rectangle (483, 588) to (517, 627). A Rag whose left
  // edge lies on the baby's right one does not scrub it, so the completed action after action 499 draws as before:
  // word 320 fails the look's and the emotion's chances and word 4 takes 535's second script.
  const baby = putInTub(nursery({words: [0, 200, 20, 0, 0, 8, 0, 320, 320, 4, 320, 0, 0, 320, 4, 320, 4, 0, 4, 320, 320,
                                         4], bath: true, scrub: true}));
  assert.equal(baby.ticks(21).at(-1), "bath-499-2-0");
  baby.hold("rag", 517, 560);
  assert.equal(baby.tick(), "bath-535-1-0");
  // One pixel further in the Rag scrubs the baby. Its answer drops the rest of metascript 500, and the completed
  // action looks at the player without a draw, takes metascript 501, fails the emotion's chance for word 320, takes
  // 501's first script for word 0, plays action 66 no time for word 0 and action 64 behind the transition to state 13.
  baby.hold("rag", 516, 560);
  // In the third update the baby notices the Rag in the hand, as it looks at the toy in the hand in every fifth, and
  // glances at it for rand2(28, 56) updates, 50 for word 320, with a wait of 70 + 14 x rand2(-1, 4), 70 for word 4,
  // before it notices it again (attend).
  assert.deepEqual(baby.ticks(3), ["follow-3-13-0", "poop-64-0", "poop-64-1"]);
  // Still scrubbed, the baby plays 501 again: word 320 fails the emotion's chance, word 4 takes the second script,
  // word 0 plays action 66 no time and word 4 takes action 46's second script.
  assert.equal(baby.tick(), "follow-46-1-0");
  // Without the Rag the completed action draws its looks again, and 501 gives way to 500, whose action 535 takes its
  // second script for word 4 behind the transition back to state 3.
  baby.letGo();
  assert.deepEqual(baby.ticks(3), ["follow-46-1-1", "follow-13-3-0", "bath-535-1-0"]);
  // 501 sends cue 7 in the pop that pushes it, which the next pop clears before the state tests the cue, so the tub
  // stays quiet.
  assert.deepEqual(baby.kinds("bathtub-sound"), []);
  assert.deepEqual(baby.words, []);
});

test("a baby in the tub wants out after its wait and plays metascript 629 there, which it ends at its chance", () => {
  // Every word is 244, and (244 >> 2) % 100 is 61: the drop's draws, then action 499's second script and a wait of
  // rand2(60, 120) = 60 seconds. Each completed action fails the look's 50 percent chance, passes the emotion's 75 and
  // plays metascript 500, whose action 535 takes its second script.
  const baby = putInTub(nursery({words: Array(8000).fill(244), bath: true}));
  assert.equal(baby.ticks(20).at(-1), "bath-42-3-0");
  // The update counts itself from the state's entry, and the baby wants out at the first completed action after
  // 60 x 14 = 840 updates. The 75 percent chance then starts metascript 629, here action 294's second script behind
  // the transition from state 3 to 25, which the 20 percent chance does not end.
  assert.deepEqual(new Set(baby.ticks(839)), new Set(["bath-499-1-0", "bath-535-1-0"]));
  assert.deepEqual(baby.ticks(3), ["bath-3-25-0", "bath-294-1-0", "bath-294-1-0"]);
});

test("an awake crib baby on the house pose view resumes metascript 577 across a group change", () => {
  const visit = {dataset: {}};
  const first = putToBed(nursery({visit, cribScripts: true, words: Array(40).fill(0)}));
  assert.equal(first.ticks(26).at(-1), "crib-3-24-0");
  const saved = visit.cribStay();
  assert.equal(saved.action, 577);
  const next = {dataset: {continuingVisit: "true"}, resumeCrib: saved};
  const resumed = nursery({entry: true, cribScripts: true, visit: next, words: Array(40).fill(0)});
  assert.equal(resumed.href(), "crib-sit-0");
  assert.equal(next.cribStay().action, 577);
});

test("changing playmates keeps babies on the couch, changing table, bathtub and awake pillows", () => {
  // Couch: lead and joining playmate keep their separate couch seats without replaying floor entry.
  const couchVisit = {dataset: {}}, guestCouchVisit = {dataset: {}};
  const couchData = "100,120,290,300,195,275,-26;0,135,200,315,105,290,-32;0,170,140,350,50,325,-36";
  const couchScene = () => Object.assign(new EventTarget(), {
    children: [], dataset: {room: "Family Room", couch: couchData},
    closest: () => null, querySelector: () => null, querySelectorAll: () => [], setPointerCapture() {},
  });
  const s1 = couchScene();
  for (const panel of [couchVisit, guestCouchVisit]) {
    const actor = nursery({shared: s1, couch: true, live: true, visit: panel, words: Array(100).fill(0)});
    for (const type of ["pointerdown", "pointermove", "pointerup"]) {
      s1.dispatchEvent(Object.assign(new Event(type), {pointerId: 1, isPrimary: true, button: 0,
        clientX: type === "pointerdown" ? 500 : 110, clientY: type === "pointerdown" ? 300 : 180}));
    }
    actor.ticks(26);
  }
  const savedCouch0 = couchVisit.seatStay(), savedCouch1 = guestCouchVisit.seatStay();
  assert.deepEqual([savedCouch0.kind, savedCouch0.index, savedCouch1.index], ["couch", 0, 1]);
  const s2 = couchScene();
  const nextCouch0 = {dataset: {continuingVisit: "true"}, resumeSeat: savedCouch0};
  const nextCouch1 = {dataset: {continuingVisit: "true"}, resumeSeat: savedCouch1};
  const r1 = nursery({shared: s2, entry: true, couch: true, live: true, visit: nextCouch0, words: Array(400).fill(0),
                      performance: {now: () => 0}});
  const r2 = nursery({join: r1, mainDocument: r1.doc, shared: s2, couch: true, live: true,
                      visit: nextCouch1, words: Array(100).fill(0)});
  r2.binding.start(false);
  assert.deepEqual([r1.transform(), r2.transform()], ["translate(195 270)", "translate(105 285)"]);
  assert.deepEqual([r1.href(), r2.href()], ["crib-sit-0", "playmate1-crib-sit-0"]);
  assert.equal(nursery({shared: s2, couch: true, live: true,
                        visit: {dataset: {continuingVisit: "true"}, resumeSeat: savedCouch0}}).binding.restoreSeat(),
               false);

  // Changing table with the diaper already removed stays bare at status 2 and puts on a clean diaper when lifted.
  const tableVisit = {dataset: {}};
  const onTable = layOnTable(nursery({visit: tableVisit, words: Array(80).fill(80), table: true}));
  onTable.ticks(16);
  onTable.press(80, 197);
  onTable.ticks(3);
  assert.equal(onTable.diaper(), "2");
  const savedTable = tableVisit.seatStay();
  assert.deepEqual([savedTable.kind, savedTable.worn], ["table", false]);
  const nextTable = {dataset: {continuingVisit: "true"}, resumeSeat: savedTable};
  const resumedTable = nursery({entry: true, table: true, visit: nextTable, words: Array(80).fill(80)});
  assert.equal(resumedTable.transform(), "translate(80 182)");
  assert.equal(resumedTable.diaper(), "2");
  assert.deepEqual(resumedTable.kinds("diaper"), []);
  resumedTable.press(80, 171);
  assert.equal(resumedTable.room.dataset.held, "true");
  assert.equal(resumedTable.diaper(), "0");

  // Bathtub stays in the water without tossing clothes again or replaying the fifth-update entry splash,
  // and lifting the baby out still puts on the bubble suit.
  const bathVisit = {dataset: {}};
  const bathedClothes = createWardrobe({garments: CLOTHES, worn: ["White Diaper"]});
  const inTub = putInTub(nursery({visit: bathVisit, bath: true, tub: true, clothes: bathedClothes,
                                  words: Array(120).fill(200)}));
  inTub.ticks(22);
  const savedBath = bathVisit.seatStay();
  assert.equal(savedBath.kind, "bath");
  const resumedClothes = createWardrobe({garments: CLOTHES, worn: []});
  const nextBath = {dataset: {continuingVisit: "true", room: "Clothes Closet"}, resumeSeat: savedBath};
  const resumedBath = nursery({entry: true, bath: true, tub: true, clothes: resumedClothes, bubbles: {},
                               visit: nextBath, words: Array(120).fill(396)});
  assert.equal(resumedBath.transform(), "translate(500 605)");
  assert.deepEqual([resumedBath.front(), resumedBath.room.dataset.container, resumedBath.diaper()],
                   [[["#bathtub-front", null]], "bathtub", "2"]);
  resumedBath.ticks(6);
  assert.deepEqual([resumedBath.kinds("garment-toss"), resumedBath.kinds("bathtub-sound")], [[], []]);
  resumedBath.press(500, 605);
  assert.equal(resumedClothes.suited(), true);
  assert.equal(resumedBath.kinds("bubble-suit-bind").length, 1);

  // Awake pillow sit stays on the pillow, including a closet copy restored after entry playback binds,
  // and interrupts when the pillow moves more than 10 pixels.
  const makePillow = (id, x = 400, y = 620) => ({
    id, dataset: {toyKind: "white-pillow", toySize: "100", toyAdjectives: "6,0,40,75", drawRect: "-20,-15,20,15"},
    getAttribute: name => name === "transform" ? `translate(${x} ${y})` : null,
    closest: () => null,
  });
  const pillowVisit = {dataset: {}};
  const pillow = makePillow("attic-white-pillow-closet-1");
  const sitter = nursery({visit: pillowVisit, pillow, careVoice: true, words: Array(120).fill(200)});
  sitter.room.closest().dataset.room = "Attic";
  sitter.press(500, 300);
  sitter.move(400, 610);
  sitter.release(400, 610);
  sitter.ticks(26);
  const savedPillow = pillowVisit.seatStay();
  assert.deepEqual([savedPillow.kind, savedPillow.room, savedPillow.pillow],
                   ["pillow", "Attic", "attic-white-pillow-closet-1"]);
  const nextPillowVisit = {dataset: {continuingVisit: "true"}, resumeSeat: savedPillow};
  const delayedPillow = makePillow("attic-white-pillow-closet-1");
  const resumedSitter = nursery({pillow: makePillow("attic-other-pillow", 100, 620), careVoice: true,
                                 visit: nextPillowVisit, words: Array(120).fill(200)});
  assert.equal(resumedSitter.binding.restoreSeat(), false);
  // Simulate a standalone room whose dataset was already Attic when bound:
  const atticScene = Object.assign(new EventTarget(), {
    children: [], dataset: {room: "Attic"}, closest: () => null, setPointerCapture() {},
    querySelector: () => null, querySelectorAll: () => [delayedPillow],
  });
  const copiedVisit = {dataset: {continuingVisit: "true"}, resumeSeat: savedPillow};
  const onCopiedPillow = nursery({shared: atticScene, entry: true, pillow: delayedPillow, careVoice: true,
                                  visit: copiedVisit, words: Array(400).fill(200)});
  delete onCopiedPillow.nodes["attic-white-pillow-closet-1"];
  assert.equal(onCopiedPillow.href(), "crib-sit-0");
  assert.equal(onCopiedPillow.transform(), `translate(${savedPillow.x} ${savedPillow.y})`);
  onCopiedPillow.nodes["attic-white-pillow-closet-1"] = delayedPillow;
  assert.equal(onCopiedPillow.tick(), "crib-sit-0");
  assert.equal(copiedVisit.seatStay().pillow, "attic-white-pillow-closet-1");
  delayedPillow.getAttribute = name => name === "transform" ? "translate(425 620)" : null;
  onCopiedPillow.tick();
  assert.equal(copiedVisit.seatStay(), undefined);
  onCopiedPillow.tick();
  assert.equal(onCopiedPillow.kinds("baby-voice").length, 1);
  assert.equal(resumedSitter.binding.restoreSeat(), false);
});

test("a continuing baby already wearing the bubble suit rebinds bubble blowing and bursts when dressed", () => {
  const clothes = createWardrobe({garments: CLOTHES,
    worn: ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"]});
  const bubbles = {};
  const visit = {dataset: {continuingVisit: "true", room: "Clothes Closet"}};
  const baby = nursery({entry: true, bath: true, clothes, bubbles, visit, words: Array(80).fill(84)});
  assert.equal(baby.diaper(), "2");
  assert.equal(baby.kinds("bubble-suit-bind").length, 1);
  // If bubbles.mjs finishes loading after entry playback, babyz-bubble-machine-ready retries until attached.
  baby.listeners["babyz-bubble-machine-ready"]?.();
  assert.equal(baby.kinds("bubble-suit-bind").length, 2);
  const gone = [];
  baby.kinds("bubble-suit-bind")[1].attach({goAway: burst => gone.push(burst)});
  baby.listeners["babyz-bubble-machine-ready"]?.();
  assert.equal(baby.kinds("bubble-suit-bind").length, 2);
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(baby.transform()).slice(1).map(Number);
  assert.equal(baby.drop("White Diaper", x, y), true);
  assert.deepEqual(gone, [true]);
  assert.equal(baby.diaper(), "0");
});
