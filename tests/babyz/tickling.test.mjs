// The tickle (babyz/autonomous-play.md#tickling): the baby's answer to the bare hand, Rag, Towel, Blue Brush and
// Watering Can that the hand holds over it on the floor (web/babyz/entry-playback.mjs), on a document model of the
// pose view that tools/babyz/pose_preview.py prepares.
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyPicking, createBabyState, petRegion} from "../../web/babyz/entry-playback.mjs";
import {speechMemory} from "../../web/babyz/speech.mjs";
import {lookList, unfeeling, unmindful} from "./looks-fixture.mjs";

test("WhichRegionBeingPet gives each ball its petting region", () => {
  // The index table at VA 0x5ce99b: no ball gives region 0, the listed balls regions 3, 7 and 1, any other region 6.
  assert.equal(petRegion(-1), 0);
  for (const ball of [0, 3, 5, 6, 59, 62, 64, 65, 71, 72, 102, 107]) assert.equal(petRegion(ball), 3, `ball ${ball}`);
  for (const ball of [4, 66, 67, 70]) assert.equal(petRegion(ball), 7, `ball ${ball}`);
  for (const ball of [7, 29, 35, 46, 63, 68, 69, 73, 80, 82, 86, 96, 97, 110, 115]) {
    assert.equal(petRegion(ball), 1, `ball ${ball}`);
  }
  for (const ball of [30, 34, 47, 58, 81, 87, 90, 91, 95, 98, 101, 108, 109, 116, 119]) {
    assert.equal(petRegion(ball), 6, `ball ${ball}`);
  }
});

// The pose view's groups, each with its frames and the states it plays between: the landing, the frames of the goal
// drawn after it, action 2 in state 24, the reach's transitions, the follow-up's action 46 and the poop's action 64 in
// state 13 with the transitions to it and back, and the tickle's actions 686, 683 and 689 with theirs
// (tools/babyz/entry_animation.py tickle_groups).
const GROUPS = {
  "landing-": [2, "6,3"], "planner-": [2, "3,24"], "crib-sit-": [1, "24,24"], "reach-24-3-": [1, "24,3"],
  "reach-3-30-": [1, "3,30"], "reach-": [3, "30,30"], "reach-30-3-": [1, "30,3"], "follow-46-0-": [2, "13,13"],
  "follow-46-1-": [2, "13,13"], "follow-3-13-": [1, "3,13"], "follow-13-3-": [1, "13,3"], "poop-64-": [2, "13,13"],
  "tickle-686-": [3, "69,69"], "tickle-3-69-": [1, "3,69"], "tickle-69-3-": [1, "69,3"], "tickle-683-": [2, "67,67"],
  "tickle-3-67-": [1, "3,67"], "tickle-67-3-": [1, "67,3"], "tickle-689-": [2, "70,70"], "tickle-3-70-": [1, "3,70"],
  "tickle-70-3-": [1, "70,3"], "idle-3-2-": [1, "3,2"], "idle-2-": [1, "2,2"], "idle-2-3-": [1, "2,3"],
  "follow-2-10-": [1, "2,10"], "follow-10-2-": [1, "10,2"], "follow-43-0-": [2, "10,10"],
  "follow-43-1-": [2, "10,10"], "music-60-": [2, "10,10"],
};
const SCRIPTS = {
  actions: {10: [[["playAction2", 1, 1]]]}, frames: {1: "idle-2-", 64: "poop-64-"},
  variants: {46: ["follow-46-0-", "follow-46-1-"]},
  tickle: {groups: {686: "tickle-686-", 683: "tickle-683-", 689: "tickle-689-"}},
};
// The first sound of each giggle, which names it in the tests: a layered action of three frames.
const GIGGLES = {21: "283", 22: "103", 24: "168", 26: "243"};
// Every percent draw fails with word 396, a 99, and passes with word 0.
const NO = 396, YES = 0;

// A room 1024 by 768 with its floor at y 600. Every frame has ball 81 at its origin, 24 pixels wide, the head's ball
// 63, 20 wide, 30 pixels above it and ball 35, 8 wide, at the top of the head. Let go at (500, 590) the baby lands
// where it is, so its draw rectangle is (483, 543) to (517, 607). `word` is the word every random draw gives, which a
// test changes between updates. With `voice` the pose view holds the baby's voice, and `brain3` is brain value 3. The
// page draws the baby's eyelids, as asks() tells, and with `feels` the baby keeps its emotions.
function tickleBaby({voice = false, brain3 = "50", feels = false, gestures = false, trait} = {}) {
  const handlers = {};
  const scene = {
    dataset: {}, addEventListener: (type, handler) => { handlers[type] = handler; },
    querySelectorAll: () => [], querySelector: () => null, closest: () => null, setPointerCapture() {},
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
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12],[63,0,-30,10],[35,0,-38,4]]", grabCenter: "0,0",
                                     holdCenter: "0,0", landingBall: "0,5", frameHeight: "24", headBall: "0,-30",
                                     handBall: "0,20", pickupSequence: "held-reference-", ...extra}});
  const scripts = gestures ? {...SCRIPTS, variants: {...SCRIPTS.variants,
    43: ["follow-43-0-", "follow-43-1-"], 60: ["music-60-"]}} : SCRIPTS;
  const nodes = {
    "baby-touch": {}, "baby-eyes": {}, "baby-scripts": {dataset: {scripts: JSON.stringify(scripts)}},
    "baby-energy": {dataset: {energy: "50", brain3}},
  };
  for (const id of ["entry-reference-0", "held-reference-0", "held-still-0", "held-moving-0"]) nodes[id] = frame({});
  for (const [prefix, [count, states]] of Object.entries(GROUPS)) {
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame(i ? {} : {states});
  }
  for (const [action, sound] of Object.entries(GIGGLES)) {
    nodes["layered-" + action] = {dataset: {frames: "3", voice: ""},
                                  children: [{dataset: {layerFrame: "0", sound, script: "0"}}]};
  }
  if (voice) nodes["baby-voice"] = {dataset: {babble: Array(22).fill(27).join(",")}};
  if (trait) nodes["babyz-storage"] = {dataset: {}, attitudes: {goals: {1: {drift: 0, rate: 0, ...trait}}}};
  // A toy of the kind in the hand, 36 pixels square, away from the baby unless a test moves it.
  const image = {getAttribute: key => ({x: "0", y: "0", width: "36", height: "36"})[key] ?? null};
  const toy = kind => nodes[kind] ??= {
    id: kind, dataset: {toyKind: kind, toySize: "50"}, transform: "translate(900 100)",
    getAttribute(key) { return this[key] ?? null; }, querySelectorAll: () => [image],
  };
  const timers = [];
  const baby = {word: YES, tickles: 0, strokes: []};
  const rand15 = () => baby.words?.shift() ?? baby.word;
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random: () => rand15() / 32768},
  };
  const events = [], asked = [], {hear: hearLook, looks} = lookList();
  const doc = {getElementById: id => nodes[id] ?? null, addEventListener() {},
               dispatchEvent(event) {
                 hearLook(event);
                 if (event.type === "babyz-tickled") baby.tickles++;
                 if (event.type === "babyz-petting-sound") baby.strokes.push(event.detail.index);
                 if (event.type === "babyz-baby-eyes") asked.push(event.detail.expression);
               }};
  const state = unmindful(createBabyState(doc, rand15, () => null));
  if (!feels) unfeeling(state);
  bindBabyPicking(doc, room, () => {}, clock, () => events.push(["cue"]), detail => events.push(["scuffle", detail]),
                  goal => events.push(["resume", goal]), (type, detail) => events.push([type, detail]), state);
  const event = (type, clientX, clientY, buttons) => ({type, clientX, clientY, pointerId: 1, isPrimary: true,
                                                       button: 0, buttons, target: scene});
  Object.assign(baby, {
    state, nodes, toy, looks, overlay,
    pettingHand() {
      scene.style = {cursor: "crosshair"};
      const frames = [1000, 1002, 1006, 1120, 1121, 1122, 1123, 1140, 1141, 1142, 1143, 1144, 1145, 1146, 1200, 1204];
      nodes["babyz-petting-hand"] = {textContent: JSON.stringify(Object.fromEntries(
        frames.map(id => [id, {src: String(id), x: id % 10, y: 7}])))};
      return scene.style;
    },
    drawing(detail) {
      handlers["babyz-draw-order"]({detail});
      return detail;
    },
    // Carried from (500, 300) and let go at (500, 590): the landing's last frame, then the update that draws Babble,
    // the goal word 0 draws, which plays action 2 again each time it ends. Word 804 draws Idle instead,
    // whose short action 10 here takes the baby to action 1, sitting in state 2.
    land(idle = false) {
      handlers.pointerdown(event("pointerdown", 500, 300, 1));
      handlers.pointermove(event("pointermove", 500, 590, 1));
      handlers.pointerup(event("pointerup", 500, 590, 0));
      if (idle) baby.word = 804;
      assert.deepEqual(baby.updates(2), [["landing-1"], [idle ? "idle-3-2-0" : "planner-0"]]);
      if (idle) assert.deepEqual(baby.update(), ["idle-2-0"]);
    },
    // The movable toy module marks the toy the hand holds on the scene, and the pointer that holds it moves.
    hold(kind, x, y) {
      scene.dataset.heldToy = toy(kind).id;
      baby.move(x, y);
    },
    move: (x, y, extra) => handlers.pointermove({...event("pointermove", x, y, 1), ...extra}),
    press(x, y, extra) {
      delete scene.dataset.heldToy;
      handlers.pointerdown({...event("pointerdown", x, y, 1), ...extra});
    },
    release(x, y, type = "pointerup") {
      delete scene.dataset.heldToy;
      handlers[type](event(type, x, y, 0));
    },
    // What the Watering Can's module tells the scene: the pour's start and end, and what lies under its water.
    pour: (type, detail) => handlers[type]({detail}),
    update() {
      assert.equal(timers.length, 1);
      shown.length = 0;
      timers.shift()();
      return [...shown];
    },
    updates: count => Array.from({length: count}, () => baby.update()),
    // The expressions the page asked of the eyelids since the last look.
    asks: () => asked.splice(0),
    kinds: kind => events.filter(([type]) => type === kind).map(([, detail]) => detail),
  });
  return baby;
}

// These babies each took the two landing updates in land() before the floor planner started.
// A recent touch counts from the baby's active frame, including the time before the planner.
const activeFrame = baby => baby.state.ticks + 2;

test("a bare hand pressed beside the baby and drawn over the head tickles without picking up", () => {
  const baby = tickleBaby();
  baby.land();
  baby.press(540, 565);
  baby.move(500, 565);
  assert.deepEqual(baby.update(), ["planner-1"]);
  assert.equal(baby.tickles, 1);
  assert.equal(baby.kinds("played").length, 1);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[24]]);
  assert.equal(baby.state.touchedAt, activeFrame(baby));
  assert.deepEqual(baby.updates(5), [["reach-24-3-0"], ["tickle-3-69-0"], ["tickle-686-0"], ["tickle-686-1"],
                                    ["tickle-686-2"]]);
  // Unlike a held Rag, a still bare hand can stop the tickle. The zero draws enter state 30 and reduce the mode.
  assert.deepEqual(baby.update(), ["tickle-69-3-0"]);
  baby.release(500, 565);
  baby.press(500, 565, {pointerType: "touch"});
  assert.equal(baby.nodes["baby-touch"].textContent, "Holding baby.");
});

test("a bare hand turns to stroke the baby with one of four sounds and gives the pointer back", () => {
  for (const [index, end] of ["pointerup", "pointercancel", "lostpointercapture", "pointerup"].entries()) {
    const baby = tickleBaby();
    const style = baby.pettingHand();
    baby.land();
    baby.press(540, 565);
    baby.move(500, 565);
    baby.updates(2);
    assert.equal(style.cursor, "crosshair");
    assert.deepEqual(baby.strokes, []);
    baby.word = index * 4;
    const touch = activeFrame(baby) + 1;
    for (const frame of [1120, 1121, 1122, 1123]) {
      baby.update();
      assert.equal(style.cursor, `url("${frame}") ${frame % 10} 7, auto`);
      assert.equal(baby.state.touchedAt, touch);
    }
    assert.deepEqual(baby.strokes, [index]);
    baby.release(500, 565, end);
    assert.equal(style.cursor, "crosshair");
    baby.update();
    assert.equal(style.cursor, "crosshair");
  }
});

test("letting go of the left button ends a stroke while the right button is still held", () => {
  const baby = tickleBaby(), style = baby.pettingHand();
  baby.land();
  baby.press(540, 565);
  baby.move(500, 565);
  baby.updates(3);
  assert.match(style.cursor, /1120/);
  // A chorded release sends pointermove until the last button is released.
  baby.move(500, 565, {buttons: 2, button: 0, pointerId: 99});
  assert.match(style.cursor, /1120/);
  baby.move(500, 565, {buttons: 2, button: 0});
  assert.equal(style.cursor, "crosshair");
  baby.updates(8);
  assert.equal(style.cursor, "crosshair");
  assert.equal(baby.strokes.length, 1);
});

test("a chorded release clears the tickle lock without starting a stroke with the Rag", () => {
  const baby = tickleBaby();
  baby.land();
  baby.state.tickleLock = true;
  baby.hold("rag", 500, 565);
  baby.move(500, 565, {buttons: 2, button: 0, pointerId: 99});
  baby.update();
  assert.equal(baby.state.tickleLock, true);
  baby.move(500, 565, {buttons: 2, button: 0});
  baby.update();
  assert.equal(baby.state.tickleLock, false);
  assert.equal(baby.tickles, 0);
});

test("moving off the baby between the two touches plays the closing hand without a sound", () => {
  const baby = tickleBaby();
  const style = baby.pettingHand();
  baby.land();
  baby.press(540, 565);
  baby.move(500, 565);
  baby.updates(2);
  baby.move(540, 565);
  for (const id of [1204, 1006, 1200, 1000]) {
    baby.update();
    assert.equal(style.cursor, `url("${id}") ${id % 10} 7, auto`);
  }
  assert.deepEqual(baby.strokes, []);
  baby.release(540, 565);
  assert.equal(style.cursor, "crosshair");
});

test("a held Rag tickles without a bare-hand cursor or a petting sound", () => {
  const baby = tickleBaby();
  const style = baby.pettingHand();
  baby.land();
  baby.hold("rag", 500, 565);
  baby.updates(5);
  assert.equal(baby.tickles, 1);
  assert.deepEqual(baby.strokes, []);
  assert.equal(style.cursor, "crosshair");
});

test("a bare stroke needs the same primary pointer from the room, with the button still down", () => {
  const baby = tickleBaby();
  baby.land();
  baby.move(500, 565, {buttons: 0});
  baby.update();
  // A control, then a press beside the baby followed by a second finger.
  baby.press(540, 565, {target: {closest: () => true}});
  baby.move(500, 565);
  baby.update();
  baby.release(500, 565);
  baby.press(540, 565, {pointerType: "touch"});
  baby.move(500, 565, {pointerType: "touch", pointerId: 2, isPrimary: false});
  baby.update();
  baby.move(500, 565, {pointerId: 3, pointerType: "mouse"});
  baby.update();
  assert.equal(baby.state.touchedAt, -Infinity);
  baby.move(500, 565, {pointerType: "touch"});
  baby.update();
  assert.equal(baby.state.touchedAt, activeFrame(baby));
});

test("a bare stroke released, cancelled or lost between updates cannot touch the baby", () => {
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
    const baby = tickleBaby();
    baby.land();
    baby.press(540, 565);
    baby.move(500, 565);
    baby.release(500, 565, end);
    baby.update();
    assert.equal(baby.state.touchedAt, -Infinity, end);
  }
});

test("a Rag held on the baby's head starts the tickle, which plays by the region and ends when the hand stops", () => {
  const baby = tickleBaby();
  baby.land();
  // The hand holds the Rag with its point on ball 63, in region 1. HandleTickling enters state 49 in the next
  // update: the state's entry pops the rest of the goal's action, and the baby, tired at brain value 3 of 50,
  // giggles with PickFrom4(24, 22, 21, 21), action 24 for a draw of 0.
  baby.hold("rag", 500, 565);
  assert.deepEqual(baby.update(), ["planner-1"]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[24]]);
  assert.equal(baby.state.touchedAt, activeFrame(baby));
  // The pop that finds the queue at its end pushes action 686 at a percent draw below 80, behind the transitions
  // from state 24 to 3 and from 3 to 69. The first giggle still has a frame left, so no other starts.
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  baby.word = NO;
  assert.deepEqual(baby.updates(4), [["tickle-3-69-0"], ["tickle-686-0"], ["tickle-686-1"], ["tickle-686-2"]]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[24]]);
  // The cursor's point was kept with fewer than 5 frames queued. The hand has moved 5 pixels from it, still on ball
  // 63. A draw of 99 fails the 80 percent and the 10 percent chances, so the baby plays action 46, the action of a
  // cursor that moved less than 10 pixels, with its second script, behind the transitions from state 69 to 3 and 13.
  baby.move(503, 569);
  assert.deepEqual(baby.updates(4), [["tickle-69-3-0"], ["follow-3-13-0"], ["follow-46-1-0"], ["follow-46-1-1"]]);
  assert.equal(baby.state.action, 46);
  // Ten pixels on, over ball 81 in region 6, it plays action 64.
  baby.move(503, 579);
  assert.deepEqual(baby.updates(2), [["poop-64-0"], ["poop-64-1"]]);
  assert.equal(baby.state.action, 64);
  // The hand lets the Rag go. At the next completed action the hand has stopped, and a percent draw below 20 enters
  // state 30, whose first completed pop drops the mode from 2 to 1 at a percent draw below 37 and pushes action 2.
  baby.release(503, 579);
  baby.word = YES;
  assert.deepEqual(baby.updates(3), [["follow-13-3-0"], ["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.kinds("resume"), ["babble"]);
  // In mode 1 the next completed pop ends the tickle: the goal is deleted and the next one drawn, Babble again,
  // which plays action 2 from state 24.
  assert.deepEqual(baby.update(), ["crib-sit-0"]);
  assert.deepEqual(baby.kinds("resume"), ["babble", "babble"]);
  assert.deepEqual(baby.updates(2), [["crib-sit-0"], ["crib-sit-0"]]);
});

test("the tickle keeps the baby's sitting pose for slow and fast gestures and for settling back down", () => {
  const baby = tickleBaby({gestures: true});
  baby.land(true);
  baby.word = NO;
  baby.hold("rag", 500, 590);
  // The first movement counts as 1. In region 6 the baby goes straight to the general gesture.
  assert.deepEqual(baby.updates(3), [["follow-2-10-0"], ["follow-43-1-0"], ["follow-43-1-1"]]);
  assert.equal(baby.state.action, 43);
  baby.move(510, 590);
  assert.deepEqual(baby.updates(2), [["music-60-0"], ["music-60-1"]]);
  assert.equal(baby.state.action, 60);
  baby.release(510, 590);
  baby.word = YES;
  assert.deepEqual(baby.updates(2), [["follow-10-2-0"], ["idle-2-0"]]);
});

test("the tickle redraws its sitting pose below five percent only after pushing the chosen action", () => {
  for (const draw of [4, 5]) {
    const baby = tickleBaby({gestures: true});
    baby.land(true);
    baby.word = 4 * draw;
    baby.hold("rag", 500, 590);
    // Both draws are below 10 and play the current pose. Only 4 redraws, choosing 2 with a draw below 50.
    assert.deepEqual(baby.update(), ["idle-2-0"]);
    assert.equal(baby.state.action, 1);
    baby.word = NO;
    assert.deepEqual(baby.update(), [draw === 4 ? "idle-2-3-0" : "follow-2-10-0"]);
    assert.equal(baby.state.action, draw === 4 ? 46 : 43);
  }
});

test("the tickle can switch from pose 2 to pose 1 before a fast stroke", () => {
  for (const draw of [49, 50]) {
    const baby = tickleBaby({gestures: true});
    // A second frame of action 2 lets the baby record the cursor before the next gesture.
    baby.nodes["crib-sit-1"] = baby.nodes["crib-sit-0"];
    baby.land();
    baby.word = NO;
    baby.hold("rag", 500, 590);
    assert.deepEqual(baby.update(), ["planner-1"]);
    // Babble's talk wait has expired, so its plan draws before the tickle. Then tired, look, eyes,
    // giggle, event 27 and region switch. Play pose 2, then redraw the pose.
    baby.words = [NO, NO, NO, NO, NO, NO, NO, YES, YES, 4 * draw];
    assert.deepEqual(baby.updates(2), [["crib-sit-0"], ["crib-sit-1"]]);
    assert.deepEqual(baby.words, []);
    assert.equal(baby.state.action, 2);
    baby.move(510, 590);
    const path = draw === 49 ? ["follow-3-13-0", "poop-64-0"] : ["idle-3-2-0", "follow-2-10-0", "music-60-0"];
    assert.deepEqual(baby.updates(1 + path.length).flat(), ["reach-24-3-0", ...path]);
    assert.equal(baby.state.action, draw === 49 ? 64 : 60);
  }
});

test("the tickle uses action 2 on a limited page missing the first pose's gestures", () => {
  const baby = tickleBaby();
  baby.land(true);
  baby.word = NO;
  baby.hold("rag", 500, 590);
  assert.deepEqual(baby.updates(3), [["idle-2-3-0"], ["follow-3-13-0"], ["follow-46-1-0"]]);
  assert.equal(baby.state.action, 46);
});

test("a tickled baby looks wide-eyed or pleased, and normal, wide-eyed or sad once its tickle may end", () => {
  // Each state's draw: word 0 asks for normal eyes in both. State 49 looks pleased for word 4, a 1. State 30 opens its
  // eyes wide for word 4, and looks sad for words 8 and 12. The next update's expression, of state 30's emotion 4,
  // draws for the eyes again, normal or sad.
  for (const [word, asks] of [[0, ["reset", "normal"]], [4, ["wide", "sad", "reset", "normal"]],
                              [8, ["sad", "normal", "reset", "normal"]], [12, ["sad", "reset", "normal"]]]) {
    const baby = tickleBaby({feels: true});
    baby.land();
    assert.deepEqual(baby.asks(), ["normal"]);
    baby.hold("rag", 500, 565);
    baby.word = 4;
    baby.update();
    assert.deepEqual(baby.asks(), ["pleased"]);
    // State 49 gives the baby emotion 0 for what the hand gave it, at a strength it draws.
    const feels = () => baby.state.emotions.map(({emotion, strength, updates}) => [emotion, strength, updates]);
    assert.deepEqual(feels(), [[0, 26, null]]);
    baby.word = YES;
    baby.update();
    assert.deepEqual(baby.asks(), ["normal"]);
    // The hand stops, and the percent draw below 20 enters state 30. Its end resets the lids and takes its emotion
    // away, and the next update's expression asks for normal eyes.
    baby.word = word;
    baby.release(500, 565);
    while (baby.kinds("resume").length < 2) baby.update();
    assert.deepEqual(feels(), []);
    baby.updates(2);
    assert.deepEqual(baby.asks(), asks, `word ${word}`);
  }
});

test("a tickle that the hand ends leaves the baby emotion 0 for a while", () => {
  const baby = tickleBaby({feels: true});
  baby.land();
  baby.hold("rag", 500, 565);
  baby.update();
  // The exit of state 49: strength 25 at priority 50 about the player, for rand2(4, 10) seconds of 14 updates. The hand
  // that lifts the baby gives it its own emotion, which takes the place of that one.
  const felt = [];
  baby.state.emotions = new Proxy(baby.state.emotions, {
    set(list, at, value) {
      if (value?.emotion !== undefined) felt.push(value);
      return Reflect.set(list, at, value);
    },
  });
  baby.press(500, 590);
  assert.deepEqual(felt.map(({emotion, about, priority, strength, updates}) =>
    [emotion, about, priority, strength, updates]), [[0, "player", 50, 25, 56], [0, "player", 75, 25, 28]]);
});

test("a tickled baby looks at the player as each state starts, and forward once its tickle ends", () => {
  const baby = tickleBaby();
  baby.land();
  baby.looks();
  // Word 396, a 99, fails every chance. State 49 looks at the player as it starts and then only at a chance of 5.
  baby.word = NO;
  baby.hold("rag", 500, 565);
  baby.update();
  assert.deepEqual(baby.looks(), [["user"]]);
  baby.updates(5);
  assert.deepEqual(baby.looks(), []);
  // State 30 looks at the player as it starts and at each of its two completed actions, the end of the tickle at the
  // player once more, and the state's exit forward.
  baby.word = YES;
  baby.release(500, 565);
  const shown = [];
  while (baby.kinds("resume").length < 2) {
    baby.update();
    shown.push(...baby.looks().flat());
  }
  assert.deepEqual(shown, ["user", "user", "user", "user", "forward"]);
});

// Stroke ball 63 while staying in region 1. Draws of 14 and 15 both miss the
// ordinary 5 percent look and keep playing action 686 through its three frames.
function firstForwardLook(trait, draw = 14, rag = false) {
  const baby = tickleBaby({trait});
  baby.land();
  baby.looks();
  baby.word = draw * 4;
  if (rag) baby.hold("rag", 500, 565);
  else {
    baby.press(540, 565);
    baby.move(500, 565);
  }
  assert.deepEqual(baby.updates(3), [["planner-1"], ["reach-24-3-0"], ["tickle-3-69-0"]]);
  assert.deepEqual(baby.looks(), [["user"]]);
  for (let action = 1; action <= 11; action++) {
    assert.deepEqual(baby.updates(2), [["tickle-686-0"], ["tickle-686-1"]]);
    if (baby.looks().some(([kind]) => kind === "forward")) return action;
    if (!rag) baby.move(action % 2 ? 503 : 500, 565);
    assert.deepEqual(baby.update(), ["tickle-686-2"]);
  }
  return null;
}

test("a sustained stroke can turn the baby forward after six to ten matching modes by personality", () => {
  assert.equal(firstForwardLook({value: 100}), 6);
  assert.equal(firstForwardLook({value: 75}), 7);
  assert.equal(firstForwardLook({value: 75, drift: 1}), 6);
  assert.equal(firstForwardLook(), 8);
  assert.equal(firstForwardLook({value: 25}), 9);
  assert.equal(firstForwardLook({value: 0}), 10);
  assert.equal(firstForwardLook({value: 100}, 15), null);
});

test("a Rag records an extra matching mode on each stroke before the baby looks forward", () => {
  // Entry sets mode 2 once. Each failed attempt with the Rag adds two more.
  assert.equal(firstForwardLook({value: 100}, 14, true), 4);
  assert.equal(firstForwardLook({value: 0}, 14, true), 6);
});

test("a baby that is not tired giggles with action 26 or PickFrom3(24, 22, 21)", () => {
  const baby = tickleBaby({brain3: "0"});
  baby.land();
  baby.hold("towel", 500, 565);
  // A draw of 0 passes the 40 percent chance of action 26.
  assert.deepEqual(baby.update(), ["planner-1"]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[26]]);
  // Word 164 draws 41: it passes the giggle's 50 percent chance and fails the 40 percent one, and 41 modulo 3 picks
  // action 21. The giggle waits until the one before has no frame left.
  baby.word = 164;
  assert.deepEqual(baby.updates(2), [["reach-24-3-0"], ["tickle-3-69-0"]]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[26], GIGGLES[21]]);
  // Tired again, word 4, a 1, picks action 22 of PickFrom4(24, 22, 21, 21).
  baby.nodes["baby-energy"].dataset.brain3 = "50";
  baby.word = 4;
  baby.updates(2);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[26], GIGGLES[21], GIGGLES[22]]);
});

// The hand reaches the same ball before and after the tickle's first pop. Concept 33 has one two-syllable
// word with strength zero. The baby can still ask for a diaper with it (0x5cd410–0x5cd4b6).
function diaperTickle(ball, status = 1, draw = 29) {
  const baby = tickleBaby({voice: true, brain3: "0"});
  baby.land();
  for (const id of ["planner-0", "planner-1"]) baby.nodes[id].dataset.hitBalls = JSON.stringify([[ball, 0, -30, 10]]);
  baby.nodes["held-audio"] = {dataset: {diaperStatus: String(status)}};
  const dictionary = {concepts: [{concept: 33, entries: [{talk: [[0, [0, 1]]], words: []}]}]};
  const voice = baby.state.voice;
  voice.words = speechMemory(dictionary, {wordStrengths: "[[0,0,0]]"});
  voice.tones = [[21, 22], [22, 24]];
  voice.wait = 100;
  baby.state.development[1] = 2;
  baby.word = draw * 4;
  baby.hold("rag", 500, 565);
  return baby;
}

test("a dirty diaper tickle on ball 70, 66 or 67 can ask for a change instead of giggling", () => {
  for (const ball of [70, 66, 67]) {
    const baby = diaperTickle(ball);
    const {voice} = baby.state;
    assert.deepEqual(baby.update(), ["planner-1"]);
    assert.deepEqual(baby.kinds("baby-voice"), []);
    assert.deepEqual([voice.token, voice.remaining, voice.drama], [21, [24], 1]);
    // The request waits a frame even though the baby has no freedom to talk during a tickle.
    baby.word = NO;
    baby.update();
    assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[21]]);
    // Each syllable gets all three frames before the next voice turn can start its successor.
    baby.updates(2);
    assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[21]]);
    assert.equal(voice.token, 24);
    baby.update();
    assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[21], GIGGLES[24]]);
    assert.equal(voice.token, -1);
    assert.equal(voice.wanted, -1);
  }
});

test("a dirty diaper tickle below 30 percent on another ball skips the giggle without asking", () => {
  // Ball 4 belongs to region 7 with the three that can ask. Ball 63 is on the head.
  for (const ball of [4, 63]) {
    const baby = diaperTickle(ball);
    baby.update();
    assert.equal(baby.tickles, 1);
    assert.deepEqual(baby.kinds("baby-voice"), []);
    assert.equal(baby.state.voice.token, -1);
  }
});

test("a dirty diaper tickle at 30 percent and a clean or absent diaper keep the ordinary giggle", () => {
  for (const [status, draw] of [[1, 30], [0, 29], [2, 29]]) {
    const baby = diaperTickle(70, status, draw);
    baby.update();
    assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[26]]);
    assert.equal(baby.state.voice.token, -1);
  }
});

test("a dirty diaper tickle uses the baby's speech stage and keeps a waiting sound", () => {
  const baby = diaperTickle(70);
  baby.state.development[1] = 1;
  baby.update();
  assert.equal(baby.state.voice.token, 27); // The first syllable's attempt.
  const waiting = diaperTickle(70);
  waiting.state.voice.token = 22;
  waiting.update();
  assert.deepEqual(waiting.kinds("baby-voice"), [GIGGLES[22]]);
  assert.equal(waiting.state.voice.token, -1);
});

test("only a toy checking the head asks the drawing for this baby's ball 35 and illness", () => {
  const baby = tickleBaby();
  baby.land();
  baby.nodes["baby-energy"].dataset.brain5 = "90";
  const plain = baby.drawing({});
  assert.equal(plain.illness, undefined);
  assert.equal(plain.headY, undefined);
  const toy = baby.drawing({toyTargets: true, heads: true});
  assert.deepEqual(toy.rect, [483, 543, 517, 607]);
  assert.deepEqual([toy.bathtub, toy.headY, toy.illness], [false, 552, 90]);
});

test("an eye omitted from hit testing still anchors a head reading and the Blue Brush", () => {
  const baby = tickleBaby();
  baby.land();
  for (const {dataset} of Object.values(baby.nodes)) {
    if (!dataset?.hitBalls) continue;
    dataset.hitBalls = JSON.stringify(JSON.parse(dataset.hitBalls).filter(([index]) => index !== 35));
    dataset.eyePoints = "2,-38 -2,-38";
  }
  const drawing = baby.drawing({toyTargets: true, heads: true});
  assert.deepEqual([drawing.headY, drawing.rect], [552, [483, 545, 517, 607]]);
  baby.word = NO;
  baby.hold("blue-brush", 500, 565);
  baby.updates(2);
  baby.toy("blue-brush").transform = "translate(482 520)";
  baby.word = YES;
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[24]]);
});

test("the Blue Brush tickles only while it brushes the top of the head", () => {
  const baby = tickleBaby();
  baby.land();
  baby.word = NO;
  // The hand's point is on ball 63, and the brush's rectangle lies away from the baby: Babble plays on.
  baby.hold("blue-brush", 500, 565);
  assert.deepEqual(baby.updates(2), [["planner-1"], ["crib-sit-0"]]);
  // The rectangle now overlaps the baby's above 20 rows over ball 35, rows 543 to 531: the tickle starts, and with
  // the shown action at its end the same update pushes action 686.
  baby.toy("blue-brush").transform = "translate(482 520)";
  baby.word = YES;
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[24]]);
});

test("the Watering Can tickles while it pours on the baby, at the head's ball 63", () => {
  const baby = tickleBaby();
  baby.land();
  baby.word = NO;
  // The hand holds the can with its point beside the baby's balls, inside the draw rectangle grown by 10. Water that
  // does not pour, or pours on something else, starts nothing.
  baby.hold("watering-can", 520, 600);
  baby.pour("babyz-toy-pour", {under: [null]});
  assert.deepEqual(baby.update(), ["planner-1"]);
  baby.pour("babyz-watering-can-pour");
  baby.pour("babyz-toy-pour", {under: [{}]});
  assert.deepEqual(baby.update(), ["crib-sit-0"]);
  // The pour that has the baby under it pets ball 63, region 1, though the cursor touches no ball.
  baby.pour("babyz-toy-pour", {under: [null]});
  baby.word = YES;
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  assert.deepEqual(baby.kinds("baby-voice"), [GIGGLES[24]]);
  // The end of the pour ends the can's hold on the baby.
  baby.pour("babyz-watering-can-pour-end");
  baby.pour("babyz-toy-pour", {under: [null]});
  baby.word = NO;
  assert.deepEqual(baby.updates(4), [["tickle-3-69-0"], ["tickle-686-0"], ["tickle-686-1"], ["tickle-686-2"]]);
  // No ball is pet any more, so the baby plays its core pose's action 2, behind the transition back to state 3.
  assert.deepEqual(baby.update(), ["tickle-69-3-0"]);
});

test("only the baby under a shared Watering Can answers the pour with a tickle", () => {
  const first = tickleBaby(), other = tickleBaby();
  for (const baby of [first, other]) {
    baby.land();
    baby.word = NO;
    baby.hold("watering-can", 520, 600);
    baby.pour("babyz-toy-pour", {under: [first.overlay]});
    baby.update();
    baby.pour("babyz-watering-can-pour");
    baby.pour("babyz-toy-pour", {under: []});
    baby.update();
    baby.pour("babyz-toy-pour", {under: [other.overlay]});
    baby.word = YES;
    baby.update();
  }
  assert.deepEqual(first.kinds("baby-voice"), []);
  assert.deepEqual(other.kinds("baby-voice"), [GIGGLES[24]]);
});

test("a toy that does not pet, a hand off the baby and a baby that grabbed a toy start no tickle", () => {
  const baby = tickleBaby();
  baby.land();
  baby.word = NO;
  // A ball on the head is no brush, rag, towel or can.
  baby.hold("star-ball", 500, 565);
  assert.deepEqual(baby.updates(2), [["planner-1"], ["crib-sit-0"]]);
  baby.release(500, 565);
  // The Rag beside the baby touches no ball.
  baby.hold("rag", 530, 565);
  assert.deepEqual(baby.update(), ["crib-sit-0"]);
  // Byte 0x51e5, which the reach's grab sets, keeps the Rag on the head from tickling.
  baby.state.tickleLock = true;
  baby.move(500, 565);
  assert.deepEqual(baby.update(), ["crib-sit-0"]);
  assert.equal(baby.state.touchedAt, -Infinity);
  baby.state.tickleLock = false;
  baby.word = YES;
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  assert.equal(baby.state.touchedAt, activeFrame(baby));
});

function cryingBaby() {
  const baby = tickleBaby({voice: true});
  baby.land();
  baby.word = NO;
  // A cry in its first sub-stage, which lasts 4 seconds of 14 updates.
  const cry = {sub: 0, start: activeFrame(baby), concept: -1, chance: 100, sound: -1, plays: 0, wordAt: -Infinity,
               shed: false, closed: false};
  baby.state.voice.cry = cry;
  baby.updates(2);
  assert.equal(cry.sub, 0);
  return {baby, cry};
}

test("a bare hand hurries a cry and renews the touch only while it pets a region", () => {
  const {baby, cry} = cryingBaby();
  baby.press(540, 565);
  baby.move(500, 565);
  baby.update();
  // HandleVocalization (0x5880d4) sees the touch from HandleTickling (0x58812e) on the next update.
  assert.deepEqual([baby.state.cryTouch, baby.state.touchedAt, cry.sub], [true, activeFrame(baby), 0]);
  baby.move(503, 565);
  baby.update();
  const touched = activeFrame(baby);
  assert.deepEqual([baby.state.cryTouch, baby.state.touchedAt, cry.sub], [true, touched, 1]);
  baby.move(540, 565);
  baby.update();
  assert.deepEqual([baby.state.cryTouch, baby.state.touchedAt], [false, touched]);
  assert.deepEqual(baby.kinds("baby-voice"), []);
});

test("a touch of a crying baby starts no tickle and hurries the cry", () => {
  const {baby, cry} = cryingBaby();
  // The Rag on the head sets byte 0x536c and keeps the frame of the touch for the next voice turn.
  baby.hold("rag", 500, 565);
  const frames = baby.update();
  assert.equal(frames.some(id => id.startsWith("tickle-") || id.startsWith("reach-")), false);
  assert.deepEqual([baby.state.cryTouch, baby.state.touchedAt, cry.sub], [true, activeFrame(baby), 0]);
  assert.deepEqual(baby.kinds("baby-voice"), []);
  assert.equal(baby.kinds("played").length, 0);
  // The byte stays set while the hand holds the Rag, so the touch is not counted again. An empty hand clears it.
  const touched = baby.state.touchedAt;
  baby.update();
  assert.deepEqual([baby.state.cryTouch, baby.state.touchedAt, cry.sub], [true, touched, 1]);
  baby.release(500, 565);
  baby.update();
  assert.equal(baby.state.cryTouch, false);
});

test("after a fumbled catch the Rag tickles again once an update sees the button up", () => {
  const baby = tickleBaby();
  baby.land();
  // A ball in front of the face becomes the offered sprite, and shell update 21 tests it. Word 300 draws 75,
  // which fails the 75 percent chance of leaving it as it is, and the 5 percent chances of Babble. The reach starts,
  // and the sixth update that starts in its state 30 finds the hand's ball 91 in the ball's rectangle and fumbles it
  // (babyz/toys.md#the-offer-and-the-reach-on-the-pages).
  baby.word = 300;
  baby.toy("star-ball").transform = "translate(482 592)";
  baby.hold("star-ball", 500, 610);
  baby.updates(28 - activeFrame(baby));
  assert.deepEqual([baby.kinds("toy-fumble"), baby.state.tickleLock], [[], false]);
  baby.update();
  assert.deepEqual([baby.kinds("toy-fumble"), baby.state.tickleLock], [[{toy: "star-ball"}], true]);
  // A release followed by another press between updates leaves the button down at the next sample.
  baby.release(500, 610);
  baby.word = YES;
  baby.hold("rag", 500, 565);
  baby.updates(6);
  assert.deepEqual([baby.kinds("baby-voice"), baby.state.touchedAt], [[], -Infinity]);
  baby.release(500, 565);
  assert.equal(baby.state.tickleLock, true);
  baby.update();
  assert.equal(baby.state.tickleLock, false);
  baby.hold("rag", 500, 565);
  baby.update();
  assert.equal(baby.tickles, 1);
  assert.equal(baby.state.touchedAt, activeFrame(baby));
});

test("the reach for an offered toy gives the baby emotion 4 at strength 50 for as long as the reach", () => {
  // The goals' page hands the plans the baby's AddEmotion, so plan 29's step 0 gives the emotion on the page
  // (babyz/bugs/port/the-plans-emotions-never-reached-the-baby.md). The reach starts as in the test before.
  const baby = tickleBaby({feels: true});
  baby.land();
  baby.word = 300;
  baby.toy("star-ball").transform = "translate(482 592)";
  baby.hold("star-ball", 500, 610);
  baby.updates(28 - activeFrame(baby));
  assert.deepEqual(baby.state.emotions.filter(({emotion}) => emotion === 4).map(({strength, updates}) =>
    [strength, updates]), [[50, null]]);
});
