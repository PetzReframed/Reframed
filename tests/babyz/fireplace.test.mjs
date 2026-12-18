// The Family Room's fireplace and its switch (web/babyz/fireplace.mjs, babyz/rooms.md#the-fireplace) on an authored
// document model with the installed fire's groups and the switch's rectangle. A press inside the switch's
// rectangle lights the fire with FireOn from the press's update on, and the fire burns in FireA and FireB, hisses and
// crackles at the updates the original keeps. A second press puts it out after the frames still to show, and the fire
// stops updating once FireOff has shown. A press that the switch does not take changes nothing, and on the house page
// leaving the room puts the fire out and quiets it.
import assert from "node:assert/strict";
import test from "node:test";
import {bindFireplace, fireGroups} from "../../web/babyz/fireplace.mjs";

const GROUPS = "FireA,0,20;FireB,20,12;FireOn,32,8;FireOff,40,7;FireNormal,47,1";
const SWITCH = [470, 110];
// The value of random() whose draw, rand() >> 2, is `value`.
const roll = value => (value * 4 + 1) / 32768;

// An element's attributes, kept as text.
function attributes(initial = {}) {
  const kept = new Map(Object.entries(initial).map(([key, value]) => [key, String(value)]));
  return {
    getAttribute: key => kept.get(key) ?? null,
    setAttribute: (key, value) => kept.set(key, String(value)),
    removeAttribute: key => kept.delete(key),
  };
}

// The fire's 48 frames, FireNormal's shown, the switch's frame, hidden, and the scene, in a house section with `house`.
// The fire's draws take `draws` in order, then 0. `events` keeps the sounds the fire asks for, [action, index, loop],
// and its other events by type.
function familyRoom({house = false, draws = []} = {}) {
  const events = [], timers = new Set(), presses = [];
  let observed = null;
  const scene = {
    dataset: {}, held: null,
    addEventListener: (type, listener) => type === "pointerdown" && presses.push(listener),
    querySelector(selector) { return selector === '[data-held="true"]' ? this.held : null; },
  };
  const section = house ? {hidden: false} : null;
  const frames = Array.from({length: 48}, (_, index) => attributes(index === 47 ? {} : {display: "none"}));
  const key = attributes({display: "none"});
  const svg = {
    dataset: {fireGroups: GROUPS, switch: "448,92,491,129"},
    closest: selector => ({".scene": scene, "section.house-room": section})[selector] ?? null,
    querySelectorAll: selector => selector === "[data-fire-frame]" ? frames : [],
    querySelector: selector => selector === "[data-switch-frame]" ? key : null,
    getScreenCTM: () => ({inverse() {}}),
    createSVGPoint: () => ({matrixTransform() { return this; }}),
    dispatchEvent(event) {
      assert.equal(event.bubbles, true);
      events.push(event.type === "babyz-fireplace-sound"
        ? [event.detail.action, event.detail.index, event.detail.loop] : event.type);
      return true;
    },
  };
  const clock = {
    Math: {random: () => roll(draws.length ? draws.shift() : 0)},
    setTimeout(listener, ms) { assert.equal(ms, 30); timers.add(listener); return listener; },
    clearTimeout(listener) { timers.delete(listener); },
    MutationObserver: class {
      constructor(callback) { observed = callback; }
      observe(target, options) {
        assert.equal(target, section);
        assert.deepEqual(options, {attributes: true, attributeFilter: ["hidden"]});
      }
    },
  };
  bindFireplace(svg, clock);
  return {
    scene, events, timers, draws,
    // A press of the left button at a point of the room.
    press([x, y], more = {}) {
      const event = {isPrimary: true, button: 0, clientX: x, clientY: y, target: {closest: () => null}, ...more};
      for (const listener of presses) listener(event);
    },
    // One update, 30 ms on.
    advance() {
      for (const listener of [...timers]) {
        timers.delete(listener);
        listener();
      }
    },
    shown: () => frames.flatMap((frame, index) => frame.getAttribute("display") === "none" ? [] : [index]),
    switchOn: () => key.getAttribute("display") !== "none",
    // The travel hides or shows the room's section.
    hide(hidden) {
      section.hidden = hidden;
      observed();
    },
  };
}

test("the fire's groups list the frames of each group", () => {
  assert.deepEqual([...fireGroups("FireOn,32,3;FireNormal,47,1")], [["FireOn", [32, 33, 34]], ["FireNormal", [47]]]);
});

test("a press on the switch lights the fire from its own update on, and the fire burns, hisses and crackles", () => {
  // The draws: the switch's click 2, the first crackle's rand2 0, so 15, and FireA at the odd draw 1. Then 0.
  const fire = familyRoom({draws: [2, 0, 1]});
  assert.deepEqual([fire.shown(), fire.switchOn()], [[47], false]);
  fire.press(SWITCH);
  assert.deepEqual([fire.shown(), fire.switchOn()], [[32], true]);
  assert.deepEqual(fire.events.splice(0), [["switch", 2, false], ["light", 0, false]]);
  // FireOn's frames, one in each update, then FireA, which the update that showed FireOn's last frame pushed.
  for (const frame of [33, 34, 35, 36, 37, 38, 39, 0]) {
    fire.advance();
    assert.deepEqual(fire.shown(), [frame]);
  }
  assert.deepEqual(fire.events, []);
  // The hiss starts looping in the tenth update, the first after the press's update plus 8.
  fire.advance();
  assert.deepEqual(fire.events.splice(0), [["hiss", 0, true]]);
  // FireA runs to its end, and FireB follows at the even draw 0.
  for (let frame = 2; frame < 20; frame++) fire.advance();
  assert.deepEqual(fire.shown(), [19]);
  fire.advance();
  assert.deepEqual(fire.shown(), [20]);
  // The first crackle comes in update 212, the first after the press's update plus 14 * 15, and the next one in
  // update 423, the first after that one plus 14 * 15. The hiss plays once.
  const crackles = [];
  for (let update = 30; update <= 423; update++) {
    fire.advance();
    if (fire.events.length) crackles.push([update, ...fire.events.splice(0)]);
  }
  assert.deepEqual(crackles, [[212, ["crackle", 0, false]], [423, ["crackle", 0, false]]]);
  assert.equal(fire.timers.size, 1);
});

test("a second press puts the fire out after the frames still to show, and the fire then rests", () => {
  // On: the click 0, the first crackle 15, then FireA at 1.
  const fire = familyRoom({draws: [0, 0, 1]});
  fire.press(SWITCH);
  for (let update = 2; update <= 12; update++) fire.advance();
  assert.deepEqual(fire.shown(), [3]);
  assert.deepEqual(fire.events.splice(0), [["switch", 0, false], ["light", 0, false], ["hiss", 0, true]]);
  // Off: the click 1, the chance 49, under 50, and the crackle 2. The press's update shows FireA's next frame.
  fire.draws.push(1, 49, 2);
  fire.press(SWITCH);
  assert.deepEqual([fire.shown(), fire.switchOn()], [[4], false]);
  assert.deepEqual(fire.events.splice(0), [["switch", 1, false], ["fade", 0, false], "babyz-fireplace-hush",
                                           ["crackle", 2, false]]);
  const seen = [];
  while (fire.timers.size) {
    fire.advance();
    seen.push(...fire.shown());
  }
  // The rest of FireA, then FireOff, whose last frame stays. Nothing more sounds.
  assert.deepEqual(seen, [...Array.from({length: 15}, (_, index) => 5 + index), 40, 41, 42, 43, 44, 45, 46]);
  assert.deepEqual(fire.events, []);
  assert.deepEqual(fire.draws, []);
});

test("a press on a fire that is still lighting puts FireOff after FireOn, without a crackle at the chance 50", () => {
  // On: the click 0 and the crackle 15. Off at once: the click 1 and the chance 50.
  const fire = familyRoom({draws: [0, 0, 1, 50]});
  fire.press(SWITCH);
  fire.press(SWITCH);
  assert.deepEqual(fire.shown(), [33]);
  const seen = [];
  while (fire.timers.size) {
    fire.advance();
    seen.push(...fire.shown());
  }
  assert.deepEqual(seen, [34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46]);
  assert.deepEqual(fire.events, [["switch", 0, false], ["light", 0, false], ["switch", 1, false], ["fade", 0, false],
                                 "babyz-fireplace-hush"]);
  assert.deepEqual(fire.draws, []);
});

test("only a new left press inside the switch's rectangle with a free hand turns the switch", () => {
  const fire = familyRoom();
  // The rectangle holds its left and top edges and leaves out its right and bottom ones.
  for (const point of [[447, 110], [491, 110], [470, 91], [470, 129]]) fire.press(point);
  fire.press(SWITCH, {button: 2});
  fire.press(SWITCH, {isPrimary: false});
  // A toy the press lands on takes it, and so does the hand that holds a toy or the baby.
  fire.press(SWITCH, {target: {closest: selector => selector === "input,button,.movable-toy" ? {} : null}});
  fire.scene.dataset.heldToy = "family-room-train";
  fire.press(SWITCH);
  delete fire.scene.dataset.heldToy;
  fire.scene.held = {};
  fire.press(SWITCH);
  assert.deepEqual([fire.shown(), fire.switchOn(), fire.events, fire.timers.size], [[47], false, [], 0]);
  fire.scene.held = null;
  fire.press([448, 92]);
  assert.deepEqual([fire.shown(), fire.switchOn()], [[32], true]);
});

test("leaving the Family Room on the house page puts the fire out and quiets it", () => {
  const fire = familyRoom({house: true});
  fire.press(SWITCH);
  for (let update = 2; update <= 10; update++) fire.advance();
  assert.deepEqual(fire.events.splice(0), [["switch", 0, false], ["light", 0, false], ["hiss", 0, true]]);
  fire.hide(true);
  assert.deepEqual([fire.shown(), fire.switchOn(), fire.events, fire.timers.size],
                   [[47], false, ["babyz-fireplace-quiet"], 0]);
  // Coming back changes nothing, and the next press lights the fire again.
  fire.events.splice(0);
  fire.hide(false);
  assert.deepEqual([fire.shown(), fire.events], [[47], []]);
  fire.press(SWITCH);
  assert.deepEqual([fire.shown(), fire.switchOn()], [[32], true]);
});
