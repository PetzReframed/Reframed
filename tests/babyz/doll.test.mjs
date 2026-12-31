// The Playroom's movable 3D toys. Short authored transitions give every frame a different ball 6
// so a stale hand anchor or a copy using its model's frame is visible in the toy's translation.
import assert from "node:assert/strict";
import test from "node:test";
import {bindDolls} from "../../web/babyz/doll.mjs";
import {bindMovableToys, takeFromCloset} from "../../web/babyz/intercom.mjs";

const hand = {pointerId: 3, isPrimary: true, button: 0, pointerType: "touch", timeStamp: 1, clientX: 120, clientY: 160};

function events() {
  const handlers = {};
  return {
    addEventListener(type, fn) { (handlers[type] ??= []).push(fn); },
    dispatchEvent(event) { for (const fn of handlers[event.type] ?? []) fn(event); },
  };
}

function playroom(records = new Map(), large = false, center = null) {
  const timers = new Set(), draws = [], toys = [], shown = [];
  const name = large ? "Big Teddy Bear" : "Panda Bear", kind = large ? "big-teddy-bear" : "panda-bear";
  const clock = {
    ...events(), Math: {random: () => (draws.shift() ?? 0) * 4 / 32768},
    localStorage: {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)},
    setTimeout(fn, delay) {
      assert.equal(delay, 30);
      timers.add(fn);
      return fn;
    },
    clearTimeout(fn) { timers.delete(fn); },
  };
  function tick() {
    for (const fn of [...timers]) if (timers.delete(fn)) fn();
  }
  function finish() {
    for (let n = 0; n < 300 && timers.size; n++) tick();
    assert.equal(timers.size, 0);
  }
  const doc = {
    ...events(), documentElement: {dataset: {}},
    getElementById: id => id === "movable-dolls" ? {textContent: "{}"} : toys.find(toy => toy.id === id),
    querySelectorAll: selector => selector.startsWith("template") || selector.startsWith("section") ? []
      : selector.includes(":not") ? toys.filter(toy => toy.dataset.bound === undefined) : [...toys],
  };
  const floor = {dataset: {floorCell: "64", roomFloors: "90,90,90,90", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const scene = {
    dataset: {}, querySelectorAll: () => [],
    querySelector: selector => selector === "[data-room-floors]" ? floor
      : selector === '.movable-toy [data-toy-kind="' + kind + '"]' ? toys[0] : null,
  };
  function makeToy() {
    const toy = {
      ...events(), id: "playroom-" + kind, ownerDocument: doc, closest: () => scene,
      dataset: {doll: name, room: "Playroom", toyKind: kind, toySize: large ? "100" : "75"},
      transform: `translate(${(center ?? [95, 140]).join(" ")})`, setPointerCapture() {},
      getAttribute(key) { return this[key]; }, setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      querySelectorAll(selector) { return this.frame && !selector.includes("=") ? [this.frame] : []; },
      append(frame) { this.frame = frame; },
      center() { return this.transform.match(/-?\d+/g).map(Number); },
      grip() { return this.dataset.toyHold.split(",").map((n, i) => Number(n) + this.center()[i]); },
    };
    if (center) toy.dataset.placement = [...center, ...center, 40, 80].join(",");
    toy.ownerSVGElement = {
      viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
      createSVGPoint: () => ({matrixTransform() { return this; }}), querySelector: () => toy,
      getAttribute(key) { return this[key] ?? null; }, setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; }, cloneNode: () => makeToy().ownerSVGElement,
      after(view) { toys.push(view.querySelector()); },
    };
    return toy;
  }
  toys.push(makeToy());
  bindDolls(doc, (_, data, pose) => {
    assert.equal(pose.name, name);
    shown.push(pose);
    const {action, index} = pose, half = action === 3 ? 8 : action === 9 ? 12 : 10;
    const attrs = {x: "-10", y: String(-half), width: "20", height: String(half * 2),
                   "data-hold": (action + index) + ",-2", display: "none"};
    if (!large) attrs["data-baby-hold"] = (10 - action + index) + ",3";
    const frame = {pose, remove() {}, getAttribute: key => attrs[key], setAttribute(key, value) { attrs[key] = value; },
                   removeAttribute(key) { delete attrs[key]; }};
    return {frame, count: 2};
  });
  bindMovableToys(doc, clock);
  bindMovableToys(doc, clock);
  return {doc, clock, toys, shown, draws, tick, finish, records,
          take() { return takeFromCloset(doc, {toy: kind, pointer: {...hand, target: toys[0]}}, clock); },
          baby(type, fields) { doc.dispatchEvent({type: "babyz-toy-baby-" + type, detail: {toy: toys[0].id, ...fields}}); }};
}

test("an imported doll starts within reach at each room edge and stays there on a cancelled pickup", () => {
  for (const [point, expected] of [[[-500, -500], [10, 10]], [[254, 239], [246, 230]], [[5, 96], [10, 96]]]) {
    const room = playroom(new Map(), false, point), [toy] = room.toys;
    assert.deepEqual(toy.center(), expected);
    const [clientX, clientY] = expected;
    toy.dispatchEvent({type: "pointerdown", ...hand, clientX, clientY});
    assert.equal(toy.frame.pose.action, 6);
    toy.dispatchEvent({type: "pointercancel", ...hand, clientX, clientY});
    room.finish();
    assert.deepEqual(toy.center(), expected);
    room.clock.dispatchEvent({type: "pagehide"});
    assert.equal(room.records.size, 0);
  }
});

test("a saved doll keeps its browser pose or fits its initial pose when the record is invalid", () => {
  const point = [254, 239], {toys: [model]} = playroom(new Map(), false, point);
  const key = "babyz:Playroom:toy:" + model.id + ":" + model.dataset.placement;
  const records = new Map();
  for (const [rect, center, action] of [[[90, 142, 110, 158], [100, 150], 3], [[251, 230, 271, 246], [246, 230], 4]]) {
    records.set(key, JSON.stringify({pose: 3, yaw: 8, rect}));
    const {toys: [toy]} = playroom(records, false, point);
    assert.deepEqual(toy.center(), center);
    assert.equal(toy.frame.pose.action, action);
  }
});

test("Clean Up Toyz returns the Panda Bear but leaves the room's only Big Teddy Bear", () => {
  for (const large of [false, true]) {
    const {toys: [toy], records} = playroom(new Map(), large);
    const detail = {scene: toy.closest(".scene"), count: 0};
    toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
    assert.equal(detail.count, large ? 0 : 1);
    assert.equal(toy.ownerSVGElement.getAttribute("display"), large ? null : "none");
    assert.equal(records.has("babyz:Playroom:toys"), !large);
  }
});

test("a closet copy follows its own grip and keeps its resting action, turn and bounce on reload", () => {
  const room = playroom();
  // Panda Bear draws adjectives 9, 11, 19, 20, 26 (bounce), 14 and 23, then the grab draws its turn.
  room.draws.push(1, 2, 3, 4, 5, 6, 7, 71);
  assert.ok(room.take());
  assert.equal(room.draws.length, 0);
  const [model, copy] = room.toys;
  assert.equal(model.frame.pose.action, 4);
  assert.equal(copy.frame.pose.action, 6);
  assert.equal(copy.frame.pose.yaw, 2);
  assert.deepEqual(copy.grip(), [120, 160]);
  room.tick();
  assert.equal(copy.frame.pose.index, 1);
  assert.equal(copy.frame.pose.yaw, 5);
  assert.deepEqual(copy.grip(), [120, 160]);
  room.finish();
  assert.equal(copy.frame.pose.action, 7);
  assert.equal(copy.frame.pose.yaw, 7);
  assert.deepEqual(copy.grip(), [120, 160]);
  room.draws.push(25, 24, 11);
  copy.dispatchEvent({type: "pointerup", ...hand});
  room.tick();
  assert.equal(copy.frame.pose.action, 23);
  room.clock.dispatchEvent({type: "pagehide"});
  const saved = JSON.parse(room.records.get("babyz:Playroom:toy:" + copy.id));
  assert.deepEqual(saved, {pose: 9, yaw: -9, friction: 40, elasticity: 80, rect: [103, 148, 123, 172],
                           adjectives: [56, 92, 93, 79, 96, 97]});
  const again = playroom(room.records);
  assert.equal(again.toys.length, 2);
  const restored = again.toys[1];
  assert.equal(restored.id, copy.id);
  assert.deepEqual(restored.frame.pose, copy.frame.pose);
  assert.equal(restored.transform, copy.transform);
  restored.dispatchEvent({type: "pointerdown", ...hand});
  assert.equal(restored.frame.pose.action, 24);
  restored.dispatchEvent({type: "pointercancel", ...hand});
  again.finish();
  assert.equal(restored.transform, copy.transform);
  assert.deepEqual(restored.frame.pose, copy.frame.pose);
});

test("a baby holds ball 18 as the doll changes pose, turns, leans and returns to the floor", () => {
  const room = playroom(), [toy] = room.toys;
  const align = (point, turn, roll) => toy.dispatchEvent({type: "babyz-doll-align", detail: {point, turn, roll}});
  room.baby("hold");
  align([91, 154], 7, 8);
  assert.deepEqual(toy.center(), [85, 151]);
  room.tick();
  assert.equal(toy.frame.pose.action, 14);
  assert.equal(toy.frame.pose.yaw, 2);
  assert.deepEqual(toy.center(), [95, 151]);
  room.finish();
  assert.deepEqual(toy.frame.pose, {name: "Panda Bear", action: 16, index: 0, yaw: 7, roll: 8});
  assert.deepEqual(toy.center(), [97, 151]);
  const count = room.shown.length;
  align([100, 170], 7, 8);
  assert.deepEqual(toy.center(), [106, 167]);
  room.finish();
  assert.equal(room.shown.length, count);
  align([91, 154], -10, 0);
  room.finish();
  assert.equal(toy.frame.pose.yaw, -10);
  assert.equal(toy.frame.pose.roll, 0);
  room.draws.push(24, 20);
  room.baby("drop");
  room.tick();
  assert.equal(toy.frame.pose.action, 19);
  room.finish();
  assert.equal(toy.frame.pose.action, 3);
  align([41, 80], 45, -12);
  room.finish();
  assert.deepEqual(toy.center(), [97, 153]);
  toy.dispatchEvent({type: "pointerdown", ...hand});
  assert.equal(toy.frame.pose.action, 21);
  room.baby("hold", {offered: true});
  room.finish();
  assert.equal(toy.frame.pose.action, 16);
  assert.equal(toy["aria-pressed"], "false");
  room.draws.push(25, 25, 20);
  room.baby("drop");
  room.finish();
  assert.equal(toy.frame.pose.action, 4);
  assert.ok(room.shown.some(({action}) => action === 15));
});

test("the big bear spins on a fast throw but moves at most forty pixels in a floor update", () => {
  const room = playroom(new Map(), true), [bear] = room.toys;
  room.draws.push(64, 25, 25, 20, 1, 4);
  bear.dispatchEvent({type: "pointerdown", ...hand});
  room.finish();
  bear.dispatchEvent({type: "pointerup", ...hand, clientX: 184, timeStamp: 100});
  const [x] = bear.center();
  room.tick();
  assert.equal(bear.center()[0] - x, 40);
  assert.equal(bear.frame.pose.roll, 20);
  room.finish();
  const saved = JSON.parse(room.records.get("babyz:Playroom:toy:playroom-big-teddy-bear"));
  assert.equal(saved.friction, 100);
  assert.equal(saved.elasticity, 0);
  assert.equal(bear.frame.pose.roll, 0);
});
