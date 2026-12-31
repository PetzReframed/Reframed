// The Playroom's Block Bucket in the hand (web/babyz/intercom.mjs, babyz/toys.md#the-block-bucket): a ToySprite with
// ToySprite's grab, release and rest, held by (300, 300) as the Train is, with the Intercom's draws of friction and
// bounce and flavor 8's sounds. The hand takes the bucket below the 35 rows of its top, where these presses lie. The
// block it gives and takes is checked in blocks.test.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

// A toy of `kind` with the bucket's resting rectangle, (236, 265, 315, 366), one frame for the hand's group and two
// dropped frames, in a room 640 by 480 whose floor starts at row 300.
function boundToy(kind, random = () => 0) {
  const element = (attributes = {}) => ({
    attributes, getAttribute: key => attributes[key] ?? null,
    setAttribute(key, value) { attributes[key] = String(value); },
    removeAttribute(key) { delete attributes[key]; },
  });
  const timers = new Set(), records = new Map(), heard = [], docListeners = {};
  const clock = {
    Math: {random},
    localStorage: {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)},
    addEventListener() {},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const doc = {
    addEventListener(type, fn) { (docListeners[type] ??= []).push(fn); },
    dispatchEvent() {}, getElementById: () => null,
  };
  const cells = Array(10).fill("300").join(","), materials = Array(8).fill("d".repeat(10)).join(",");
  const surface = {dataset: {floorCell: "64", roomFloors: cells, roomMaterials: materials}};
  const scene = {
    dataset: {}, addEventListener() {},
    querySelector: selector => selector === "[data-room-floors]" ? surface : null,
    querySelectorAll: () => [],
  };
  const frames = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 2]].flatMap(([group, count]) => (
    Array.from({length: count}, (_, index) => ({
      name: group + " " + index,
      ...element({"data-toy-frame": group, x: "236", y: "265", width: "79", height: "101",
                  ...(group === "RestingA" ? {} : {display: "none"})})}))));
  const listeners = {};
  const toy = {
    ...element({transform: "translate(0 0)"}), id: `playroom-${kind}-closet-1`,
    dataset: {toyKind: kind, room: "Playroom", toySize: "100"}, ownerDocument: doc, closest: () => scene,
    setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent(event) { heard.push(event.type); },
    querySelectorAll(selector) {
      const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
      return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
    },
  };
  toy.ownerSVGElement = {
    ...element(), viewBox: {baseVal: {width: 640, height: 480}}, getScreenCTM: () => ({inverse() {}}),
    createSVGPoint: () => ({matrixTransform() { return this; }}), remove() {},
  };
  bindNurseryToy(toy, clock);
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const shown = () => frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  const send = (type, detail) => (docListeners["babyz-toy-" + type] ?? []).forEach(fn => fn({detail}));
  return {toy, listeners, heard, records, advance, shown, send};
}

const HAND = {pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0, timeStamp: 1, clientX: 0, clientY: 0};

test("the hand holds the bucket by (300, 300) as it holds the Train, and not by (128, 90)", () => {
  const held = kind => {
    const {toy, listeners, shown} = boundToy(kind);
    listeners.pointerdown({...HAND, clientX: 280, clientY: 300});
    listeners.pointermove({...HAND, clientX: 320, clientY: 200});
    return [toy.getAttribute("transform"), shown()];
  };
  assert.deepEqual(held("block-bucket"), held("train"));
  assert.deepEqual(held("block-bucket")[1], ["GrabbedA 0"]);
  assert.notEqual(held("block-bucket")[0], held("bubble-machine")[0]);
});

test("the bucket plays its pickup and its slow drop, lies down and keeps the friction and bounce it drew", () => {
  // Every draw is 8191 of its range: friction 60 + 8191 % 5 and bounce 50 + 8191 % 11.
  const {listeners, heard, records, advance, shown} = boundToy("block-bucket", () => 0.99997);
  listeners.pointerdown({...HAND, clientX: 280, clientY: 300});
  assert.deepEqual([shown(), heard.at(-1)], [["GrabbedA 0"], "babyz-block-bucket-pickup"]);
  listeners.pointermove({...HAND, clientX: 320, clientY: 200});
  listeners.pointerup({...HAND, clientX: 320, clientY: 200, timeStamp: 31});
  assert.deepEqual(shown(), ["DroppedA 0"]);
  assert.ok(heard.includes("babyz-block-bucket-drop"));
  advance();
  assert.deepEqual(shown(), ["DroppedA 1"]);
  advance();
  assert.deepEqual(shown(), ["RestingA 0"]);
  for (let update = 0; update < 300; update++) advance();
  const record = JSON.parse(records.get("babyz:Playroom:toy:playroom-block-bucket-closet-1"));
  assert.deepEqual([record.friction, record.elasticity], [61, 57]);
});

// The baby's pick-up, let-go and swat reach a toy as document events that name its id (web/babyz/entry-playback.mjs).
test("a swat pushes the toy that the event names, and not one in the hand", () => {
  const {toy, listeners, heard, send} = boundToy("block-bucket");
  send("swat", {toy: "playroom-star-ball", dx: -40, dy: 30});
  assert.deepEqual(heard, []);
  // A push of 30 or faster plays the toy's slow drop (AlpoSprite::SetVelocity's caller, VA 0x642f7b).
  send("swat", {toy: toy.id, dx: -40, dy: 30});
  assert.deepEqual(heard, ["babyz-block-bucket-drop"]);
  listeners.pointerdown({...HAND, clientX: 280, clientY: 300});
  heard.length = 0;
  send("swat", {toy: toy.id, dx: -40, dy: 30});
  assert.deepEqual(heard, []);
});

test("another baby cannot claim a bucket that has been put away", () => {
  const {toy, send} = boundToy("block-bucket");
  const attempt = {toy: toy.id, actor: "playmate1-"};
  toy.ownerSVGElement.setAttribute("display", "none");
  send("baby-hold", attempt);
  assert.equal(attempt.accepted, false);
  assert.equal(toy.dataset.babyHolder, undefined);
  toy.ownerSVGElement.removeAttribute("display");
  send("baby-hold", attempt);
  assert.equal(attempt.accepted, true);
  assert.equal(toy.dataset.babyHolder, attempt.actor);
});

test("a toy that the baby holds keeps still, and falls from where the baby lets it go", () => {
  const {toy, advance, send} = boundToy("block-bucket");
  send("swat", {toy: toy.id, dx: -40, dy: 30});
  send("baby-hold", {toy: toy.id});
  const held = toy.getAttribute("transform");
  for (let update = 0; update < 20; update++) advance();
  assert.equal(toy.getAttribute("transform"), held);
  // The baby carries the toy by setting its place, here to above the floor, and lets go of it there.
  toy.setAttribute("transform", "translate(20 -200)");
  send("baby-drop", {toy: toy.id});
  for (let update = 0; update < 300; update++) advance();
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).map(Number);
  assert.equal(x, 20);
  assert.ok(y > -200, `the toy fell to ${y}`);
});
