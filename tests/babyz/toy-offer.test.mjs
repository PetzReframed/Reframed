// A movable toy held out to the baby on the floor: the offer test, the reach for the toy and the fumble
// (web/babyz/entry-playback.mjs), and the fumbled toy's release (web/babyz/intercom.mjs), on document models of the
// pages that tools/babyz/nursery_browser.py and room_browser.py prepare
// (babyz/toys.md#the-offer-and-the-reach-on-the-pages).
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyPicking, inFrontOfFace, pointAngle} from "../../web/babyz/entry-playback.mjs";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

const draws = words => () => {
  assert.ok(words.length, "unexpected random draw");
  return words.shift();
};

test("PtToPtAngle puts a point straight below at 0 and counts 256ths of a turn from -128 to 128", () => {
  assert.equal(pointAngle([0, 0], [0, 10]), 0);
  assert.equal(pointAngle([0, 0], [10, 0]), -64);
  assert.equal(pointAngle([0, 0], [-10, 0]), 64);
  assert.equal(pointAngle([0, 0], [0, -10]), 128);
  assert.equal(pointAngle([0, 0], [10, 10]), -32);
  // atan2 gives -68.06 and -59.94 256ths here, which round to -68 and -60.
  assert.equal(pointAngle([0, 0], [1, 10]), -4);
  assert.equal(pointAngle([0, 0], [-1, 10]), 4);
  assert.equal(pointAngle([3, 4], [3, 4]), 0x7fff);
});

test("a sprite is in front of the face within 200 pixels of the head and less than 40 units to either side", () => {
  // The rounded distance: 200 passes and 201 does not, straight below the head and at angle 26.
  assert.equal(inFrontOfFace([0, 0], [0, 200]), true);
  assert.equal(inFrontOfFace([0, 0], [0, 201]), false);
  assert.equal(inFrontOfFace([0, 0], [-120, 160]), true);
  assert.equal(inFrontOfFace([0, 0], [-121, 160]), false);
  // Angles 39 and -39 pass, 40 and -40 do not.
  assert.equal(inFrontOfFace([0, 0], [-100, 70]), true);
  assert.equal(inFrontOfFace([0, 0], [-100, 67]), false);
  assert.equal(inFrontOfFace([0, 0], [100, 70]), true);
  assert.equal(inFrontOfFace([0, 0], [100, 67]), false);
  // Above the head it is not, and at the head itself the angle 0x7fff counts as 0.
  assert.equal(inFrontOfFace([0, 0], [0, -10]), false);
  assert.equal(inFrontOfFace([3, 4], [3, 4]), true);
});

// The pose view's landing, the frames of the goal drawn after it and the reach (tools/babyz/entry_animation.py
// REACH_GROUPS): frames, and the states the group plays between, which its first frame carries.
const GROUPS = {
  "landing-": [2, "6,3"], "planner-": [2, "3,24"], "reach-24-3-": [1, "24,3"], "reach-3-30-": [1, "3,30"],
  "reach-": [3, "30,30"], "reach-30-3-": [1, "30,3"],
};

// A room 1024 by 768 with its floor at y 600. Every frame has ball 81 at its origin with the hold and grab centers,
// ball 70 five pixels below it, ball 63 ten pixels above it and ball 91 twenty below it. Let go at (500, 590) the baby
// lands where it is. The ball the hand holds is 36 pixels square, at `toyAt`. `reach` false leaves the reach out of
// the pose view.
function floorBaby({words = [], size = "41", reach = true, toyAt = "translate(482 592)"} = {}) {
  const handlers = {};
  const scene = {
    dataset: {}, addEventListener: (type, handler) => { handlers[type] = handler; },
    querySelectorAll: () => [], querySelector: () => null, setPointerCapture() {},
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
    // The pose's own coordinates for the ball hit test.
    getScreenCTM: () => ({inverse: () => {
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(attributes.get("transform")).map(Number);
      return {left: x, top: y};
    }}),
  };
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", headBall: "0,-10", handBall: "0,20",
                                     pickupSequence: "held-reference-", ...extra}});
  const nodes = {"baby-touch": {}};
  for (const id of ["entry-reference-0", "held-reference-0", "held-still-0", "held-moving-0"]) nodes[id] = frame({});
  for (const [prefix, [count, states]] of Object.entries(GROUPS)) {
    if (!reach && prefix.startsWith("reach-")) continue;
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame(i ? {} : {states});
  }
  const image = {getAttribute: key => ({x: "0", y: "0", width: "36", height: "36"})[key] ?? null};
  const toy = {
    id: "star-ball", dataset: {toyKind: "star-ball", toySize: size}, transform: toyAt,
    getAttribute(key) { return this[key] ?? null; }, querySelectorAll: () => [image],
  };
  nodes[toy.id] = toy;
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random: () => draws(words)() / 32768},
  };
  const events = [];
  const doc = {getElementById: id => nodes[id] ?? null};
  bindBabyPicking(doc, room, () => {}, clock, () => events.push(["cue"]), detail => events.push(["scuffle", detail]),
                  goal => events.push(["resume", goal]), (type, detail) => events.push([type, detail]));
  const event = (type, clientX, clientY) => ({type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                              target: {closest: () => null}});
  const baby = {
    toy, words, timers,
    href: () => attributes.get("href").slice(1),
    press: (x, y) => handlers.pointerdown(event("pointerdown", x, y)),
    // Carried from (500, 300) and let go at (500, 590): the landing's last frame, then the update that draws the goal.
    land() {
      baby.press(500, 300);
      handlers.pointermove(event("pointermove", 500, 590));
      handlers.pointerup(event("pointerup", 500, 590));
      return baby.updates(2);
    },
    // The movable toy module marks the toy the hand holds on the scene.
    hold: () => { scene.dataset.heldToy = toy.id; },
    letGo: () => { delete scene.dataset.heldToy; },
    // One update, and the frames it shows.
    update() {
      assert.equal(timers.length, 1);
      shown.length = 0;
      timers.shift()();
      return [...shown];
    },
    updates: count => Array.from({length: count}, () => baby.update()),
    kinds: kind => events.filter(([type]) => type === kind).map(([, detail]) => detail),
  };
  return baby;
}

const quiet = count => Array(count).fill([]);

test("a ball offered in front of the face is reached for, and a fresh baby fumbles it", () => {
  // Babble after the landing (word 0), the offer test's draw of 75 (word 300), which fails the 75 percent chance of
  // leaving the offer as it is, and Babble again after the fumble.
  const baby = floorBaby({words: [0, 300, 0]});
  assert.deepEqual(baby.land(), [["landing-1"], ["planner-0"]]);
  baby.hold();
  // The goal's frames play out. The ball becomes the offered sprite in update 7, and update 21 tests it.
  assert.deepEqual(baby.updates(20), [["planner-1"], ...quiet(19)]);
  // State 40 pushes action 372 behind the transitions from state 24 to 3 and from 3 to 30, and its entry pops. The pop
  // of its first update, in the same update, is refused.
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  // The reach begins with the first frame in state 30, and action 372 plays again at each completed action.
  assert.deepEqual(baby.updates(7), [["reach-3-30-0"], ["reach-0"], ["reach-1"], ["reach-2"], ["reach-0"], ["reach-1"],
                                     ["reach-2"]]);
  assert.deepEqual(baby.kinds("toy-fumble"), []);
  // The sixth update that starts in state 30 finds ball 91 in the ball's rectangle. The baby fumbles it, and the next
  // goal pushes its frames behind the transition from state 30 to 3.
  assert.deepEqual(baby.update(), ["reach-30-3-0"]);
  assert.deepEqual(baby.kinds("toy-fumble"), [{toy: "star-ball"}]);
  assert.deepEqual(baby.kinds("resume"), ["babble", "babble"]);
  // The movable toy module lets go of the ball, and the baby plays on without another draw.
  baby.letGo();
  assert.deepEqual(baby.updates(3), [["planner-0"], ["planner-1"], []]);
  assert.deepEqual(baby.words, []);
});

test("an offer the test leaves as it is is tested again 7 updates later", () => {
  // Word 296 draws 74, below 75, so update 21 leaves the offer. Word 300 then starts the reach.
  const baby = floorBaby({words: [0, 296, 300]});
  baby.land();
  baby.hold();
  baby.updates(20);
  assert.deepEqual(baby.update(), []);
  assert.deepEqual(baby.words, [300]);
  assert.deepEqual(baby.updates(6), quiet(6));
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  assert.deepEqual(baby.words, []);
});

test("a ball beside the head is offered but never tested", () => {
  // Its draw point (540, 580) lies within 50 pixels of the baby's draw rectangle, at angle -64 from ball 63.
  const baby = floorBaby({words: [0], toyAt: "translate(522 562)"});
  baby.land();
  baby.hold();
  assert.deepEqual(baby.updates(60), [["planner-1"], ...quiet(59)]);
  assert.deepEqual(baby.words, []);
});

test("a toy of size 100 passes the test but starts no reach", () => {
  // Update 21 clears the offer for goal 23, which the page does not play. Update 28 takes the toy as the offered sprite
  // again, and update 42 tests it.
  const baby = floorBaby({words: [0, 300, 300], size: "100"});
  baby.land();
  baby.hold();
  assert.deepEqual(baby.updates(41), [["planner-1"], ...quiet(40)]);
  assert.deepEqual(baby.words, [300]);
  assert.deepEqual(baby.update(), []);
  assert.deepEqual(baby.words, []);
});

test("letting go of the ball ends the reach in the next update", () => {
  const baby = floorBaby({words: [0, 300, 0]});
  baby.land();
  baby.hold();
  baby.updates(22);
  assert.deepEqual(baby.update(), ["reach-0"]);
  // Plan 29 fails inside the goal update, so the next goal's state pops in its entry, and the pop of its own first
  // update is refused. Its frames follow the rest of action 372 and the transition back to state 3.
  baby.letGo();
  assert.deepEqual(baby.update(), ["reach-1"]);
  assert.deepEqual(baby.updates(5), [["reach-2"], ["reach-30-3-0"], ["planner-0"], ["planner-1"], []]);
  assert.deepEqual(baby.kinds("resume"), ["babble", "babble"]);
  assert.deepEqual(baby.kinds("toy-fumble"), []);
  assert.deepEqual(baby.words, []);
  // The hand can pick the baby up again where it sits.
  baby.press(500, 590);
  assert.equal(baby.href(), "held-reference-0");
  assert.equal(baby.timers.length, 1);
});

test("a ball more than 400 pixels from the baby ends the reach", () => {
  const baby = floorBaby({words: [0, 300, 0]});
  baby.land();
  baby.hold();
  baby.updates(22);
  // Draw point to draw point, (900, 590) lies 400 pixels from the baby's (500, 590): the reach goes on.
  baby.toy.transform = "translate(882 572)";
  assert.deepEqual(baby.update(), ["reach-0"]);
  // (1000, 610) lies 500.4 pixels away, rounded to 500.
  baby.toy.transform = "translate(982 592)";
  assert.deepEqual(baby.update(), ["reach-1"]);
  assert.deepEqual(baby.updates(4), [["reach-2"], ["reach-30-3-0"], ["planner-0"], ["planner-1"]]);
  assert.deepEqual(baby.words, []);
});

test("a reach that never touches the ball ends after more than 10 seconds of 14 updates", () => {
  // Ball 91 at (500, 610) stays above this ball's rectangle, which starts at y 622.
  const baby = floorBaby({words: [0, 300, 0], toyAt: "translate(482 622)"});
  baby.land();
  baby.hold();
  baby.updates(20);
  assert.deepEqual(baby.update(), ["reach-24-3-0"]);
  // Update 174 is the 153rd after the one the plan started in, 10 seconds counted whole.
  assert.deepEqual(baby.updates(153).at(-1), ["reach-1"]);
  assert.deepEqual(baby.kinds("toy-fumble"), []);
  // Update 175 is the 154th, 11 seconds.
  assert.deepEqual(baby.updates(5), [["reach-2"], ["reach-30-3-0"], ["planner-0"], ["planner-1"], []]);
  assert.deepEqual(baby.words, []);
});

test("an idle baby reaches from state 3, and the idle goal after the fumble sits it back in state 3", () => {
  // Word 804 draws 201 of 451, the idle goal, whose action the page does not play: the landing's last frame stays.
  const baby = floorBaby({words: [804, 300, 804]});
  assert.deepEqual(baby.land(), [["landing-1"], []]);
  baby.hold();
  assert.deepEqual(baby.updates(20), quiet(20));
  // From state 3 action 372 needs only the transition to state 30, and the next update's pop begins the reach.
  assert.deepEqual(baby.update(), ["reach-3-30-0"]);
  assert.deepEqual(baby.updates(6), [["reach-0"], ["reach-1"], ["reach-2"], ["reach-0"], ["reach-1"], ["reach-2"]]);
  assert.deepEqual(baby.update(), ["reach-30-3-0"]);
  assert.deepEqual(baby.kinds("toy-fumble"), [{toy: "star-ball"}]);
  assert.deepEqual(baby.kinds("resume"), ["idle", "idle"]);
  baby.letGo();
  assert.deepEqual(baby.updates(2), quiet(2));
  assert.deepEqual(baby.words, []);
});

test("without the reach in the pose view the landing's goal plays as before and the offer does nothing", () => {
  const baby = floorBaby({words: [0], reach: false});
  assert.deepEqual(baby.land(), [["landing-1"], ["planner-0"]]);
  baby.hold();
  assert.deepEqual(baby.update(), ["planner-1"]);
  assert.deepEqual(baby.timers, []);
  assert.deepEqual(baby.words, []);
});

// A 36-pixel ball in a 256 by 240 room over four 64-pixel floor columns, as in room-toys.test.mjs, in a document that
// keeps its listeners.
function heldBall() {
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null,
                 querySelectorAll: () => []};
  const frame = {getAttribute: key => ({x: 0, y: 0, width: 36, height: 36})[key],
                 setAttribute() {}, removeAttribute() {}};
  const listeners = {}, sounds = [], timers = new Set();
  const clock = {
    Math: {random: () => 0},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const ball = {
    id: "star-ball", dataset: {toyKind: "star-ball"}, closest: () => scene,
    ownerDocument: {addEventListener(type, fn) { listeners[type] = fn; }},
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: () => [frame],
    setPointerCapture() {}, dispatchEvent(event) { sounds.push(event.type); },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; },
  };
  bindNurseryToy(ball, clock);
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  // The page's babyz-toy-fumble event, which bindBabyPicking's fumble dispatches on the document.
  const fumble = id => listeners["babyz-toy-fumble"]({detail: {toy: id}});
  return {ball, scene, sounds, advance, fumble};
}

test("a fumbled ball leaves the hand where the hand held it and falls from there", () => {
  const {ball, scene, sounds, advance, fumble} = heldBall();
  const hand = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1,
                clientX: 178, clientY: 110};
  // A fumble of a ball the hand does not hold changes nothing.
  fumble("star-ball");
  assert.equal(ball.transform, undefined);
  ball.pointerdown(hand);
  assert.equal(ball.transform, "translate(50 20)");
  assert.equal(scene.dataset.heldToy, "star-ball");
  // Another toy's fumble leaves the ball in the hand.
  fumble("intercom");
  assert.equal(scene.dataset.heldToy, "star-ball");
  // DetachSprites(-1, 666) leaves the ball with no speed, and the hand is empty. It falls as a ball let go without a
  // throw does.
  fumble("star-ball");
  assert.equal(scene.dataset.heldToy, undefined);
  assert.equal(ball["aria-pressed"], "false");
  advance();
  assert.equal(ball.transform, "translate(50 28)");
  advance();
  assert.equal(ball.transform, "translate(50 43)");
  // The pointer that held it no longer carries it, and the hand's drop sound does not play.
  ball.pointermove({...hand, clientY: 200});
  ball.pointerup({...hand, clientY: 200});
  assert.equal(ball.transform, "translate(50 43)");
  assert.deepEqual(sounds, ["babyz-star-ball-pickup"]);
});
