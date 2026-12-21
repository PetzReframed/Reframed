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

function playroom(records = new Map(), large = false) {
  const timers = new Set(), draws = [], toys = [], shown = [];
  const name = large ? "Big Teddy Bear" : "Panda Bear", kind = large ? "big-teddy-bear" : "panda-bear";
  const clock = {
    ...events(), Math: {random: () => (draws.shift() ?? 0) * 4 / 32768},
    localStorage: {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)},
    setTimeout(fn, delay) { assert.equal(delay, 1000 / 14); timers.add(fn); return fn; },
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
      transform: "translate(95 140)", setPointerCapture() {},
      getAttribute(key) { return this[key]; }, setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      querySelectorAll(selector) { return this.frame && !selector.includes("=") ? [this.frame] : []; },
      append(frame) { this.frame = frame; },
      center() { return this.transform.match(/-?\d+/g).map(Number); },
      grip() { return this.dataset.toyHold.split(",").map((n, i) => Number(n) + this.center()[i]); },
    };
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
  room.draws.push(5, 71);
  assert.ok(room.take());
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
  assert.deepEqual(saved, {pose: 9, yaw: -9, friction: 40, elasticity: 80, rect: [103, 148, 123, 172]});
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

test("the baby holds the doll at its centre through action 16 and the transition back to the floor", () => {
  const room = playroom(), [toy] = room.toys;
  room.baby("hold");
  toy.transform = "translate(91 154)";
  room.tick();
  assert.equal(toy.frame.pose.action, 14);
  room.finish();
  assert.equal(toy.frame.pose.action, 16);
  assert.deepEqual(toy.center(), [91, 154]);
  room.draws.push(24, 20);
  room.baby("drop");
  room.tick();
  assert.equal(toy.frame.pose.action, 19);
  room.finish();
  assert.equal(toy.frame.pose.action, 3);
  assert.deepEqual(toy.center(), [91, 156]);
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
