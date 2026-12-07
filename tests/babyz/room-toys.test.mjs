// The movable toys of the rooms beside the Nursery (web/babyz/intercom.mjs, babyz/toys.md): the Playroom's Rubber Star
// Ball and Firetruck keep their places under the Playroom's name, and a page that holds the module once per room binds
// each toy once.
import assert from "node:assert/strict";
import test from "node:test";
import {bindMovableToys, bindNurseryToy} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 178, clientY: 80};

// A 36-pixel ball in a 256 by 240 room over four 64-pixel floor columns, as in nursery-intercom.test.mjs.
function ballToy(id, dataset, sounds = []) {
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null, querySelectorAll: () => []};
  const frame = {getAttribute: key => ({x: 0, y: 0, width: 36, height: 36})[key], setAttribute() {}, removeAttribute() {}};
  const listeners = {};
  return {
    id, dataset, listeners, ownerDocument: {addEventListener() {}}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: () => [frame],
    setPointerCapture() {}, dispatchEvent(event) { sounds.push(event.type); },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; listeners[type] = (listeners[type] ?? 0) + 1; },
  };
}

function clockWith(storage, random) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random}, localStorage: storage,
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance, pagehide: () => hides.forEach(fn => fn())};
}

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
}

test("the Playroom's ball keeps where it was left under the Playroom's name and comes back there on a reload", () => {
  const records = new Map(), sounds = [];
  // The second random draw gives the ball's friction case 2, as in the Nursery's floor roll.
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 8 / 32768);
  const ball = ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, sounds);
  bindNurseryToy(ball, clock);
  ball.pointerdown({...HAND, clientX: 216, clientY: 244});
  ball.pointerup({...HAND, clientX: 208, clientY: 250});
  advance();
  pagehide();
  // The ball is the Nursery's module: its pickup and drop, and the same roll on the same floor.
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
  assert.deepEqual([...records.keys()], ["babyz:Playroom:toy:playroom-star-ball"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-star-ball")),
                   {rect: [72, 166, 108, 202], elasticity: 92, friction: 33});
  const reopened = ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept ball drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(72 166)");
});

test("the Playroom's Firetruck hangs from the ball's anchor and keeps the friction and bounce its module draws", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const truck = ballToy("playroom-firetruck", {toyKind: "firetruck", room: "Playroom"}, sounds);
  bindNurseryToy(truck, clock);
  truck.pointerdown({...HAND, clientX: 216, clientY: 244});
  // ToySprite's hold anchor, (128, 90), which the Intercom's (300, 300) replaces.
  assert.equal(truck.transform, "translate(88 154)");
  truck.pointerup({...HAND, clientX: 216, clientY: 244});
  advance();
  pagehide();
  assert.deepEqual(sounds, ["babyz-firetruck-pickup", "babyz-firetruck-drop"]);
  // Sprite_Truk_F1::InitToyExtraCode draws friction 28 to 32 and elasticity 15 to 25, the lowest with this draw.
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-firetruck")),
                   {rect: [88, 154, 124, 190], friction: 28, elasticity: 15});
  const reopened = ballToy("playroom-firetruck", {toyKind: "firetruck", room: "Playroom"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept truck drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(88 154)");
});

test("each room keeps its own ball, even under one id", () => {
  const records = new Map();
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const nursery = ballToy("star-ball", {toyKind: "star-ball"});
  const playroom = ballToy("star-ball", {toyKind: "star-ball", room: "Playroom"});
  bindNurseryToy(nursery, clock);
  bindNurseryToy(playroom, clock);
  playroom.pointerdown({...HAND, clientX: 200, clientY: 250});
  playroom.pointerup({...HAND, clientX: 200, clientY: 250});
  advance();
  pagehide();
  assert.deepEqual([...records.keys()], ["babyz:Playroom:toy:star-ball"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:star-ball")).rect, [72, 160, 108, 196]);
  nursery.pointerdown({...HAND, clientX: 220, clientY: 250});
  nursery.pointerup({...HAND, clientX: 220, clientY: 250});
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:star-ball")).rect, [92, 160, 128, 196]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:star-ball")).rect, [72, 160, 108, 196]);
});

test("the module's copies on one page bind each movable toy once", () => {
  const toys = [ballToy("star-ball", {toyKind: "star-ball"}),
                ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"})];
  const doc = {
    querySelectorAll(selector) {
      assert.equal(selector, ".movable-toy [role=button]:not([data-bound])");
      return toys.filter(toy => !("bound" in toy.dataset));
    },
  };
  const {clock} = clockWith(undefined, () => 0);
  bindMovableToys(doc, clock);
  bindMovableToys(doc, clock);
  assert.deepEqual(toys.map(toy => [toy.dataset.bound, toy.listeners.pointerdown]), [["", 1], ["", 1]]);
});
