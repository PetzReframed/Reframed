// The Playroom's Floor Piano (web/babyz/intercom.mjs, babyz/toys.md#the-floor-piano): a press on its keys plays the key
// under the hand and a slide plays each key the hand reaches, and a press on its top quarter lifts it and stops the key
// it played, which the original leaves playing.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
const KEY = "babyz:Playroom:toy:playroom-floor-piano";
// The installed piano's groups: the resting frame, seven grabbed frames, nine dropped frames and a frame for each key.
const GROUPS = [["RestingA", 1], ["GrabbedA", 7], ["DroppedA", 9],
                ...Array.from({length: 7}, (_, key) => ["Key" + (key + 1), 1])];

// A piano at (0, 0) in a 256 by 240 room whose floor lies at 125 in each of four 64-pixel columns. Every frame covers
// (49, 81)-(212, 125), the bounds of the installed resting frame and of each key's frame. Its keys then cover x 60 to
// 83, 85 to 104, 106 to 124, 126 to 144, 146 to 164, 166 to 184 and 186 to 206, and its top quarter y 81 to 91.
// `sounds` keeps the types of the events it raises, and `events` those it sends to every character, [event, id,
// sprite, playedByHand, musician].
function pianoToy(sounds = [], events = []) {
  const surface = {dataset: {floorCell: "64", roomFloors: "125,125,125,125", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null,
                 querySelectorAll: () => []};
  const frames = GROUPS.flatMap(([group, count]) => Array.from({length: count}, (_, index) => {
    const attributes = {"data-toy-frame": group, x: "49", y: "81", width: "163", height: "44"};
    if (group !== "RestingA") attributes.display = "none";
    return {name: count > 1 ? group + " " + index : group, attributes,
            getAttribute: key => attributes[key] ?? null,
            setAttribute: (key, value) => { attributes[key] = String(value); },
            removeAttribute: key => { delete attributes[key]; }};
  }));
  return {
    id: "playroom-floor-piano", dataset: {toyKind: "floor-piano", room: "Playroom"}, frames,
    transform: "translate(0 0)", ownerDocument: {addEventListener(type, fn) { this[type] = fn; }}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: selector => frames.filter(frame =>
      selector === '[data-toy-frame="' + frame.attributes["data-toy-frame"] + '"]'),
    setPointerCapture() {},
    dispatchEvent(event) {
      if (event.type === "babyz-event-to-all") {
        const {toy, sprite, playedByHand, musician} = event.detail;
        events.push([event.detail.event, toy.id, sprite, Boolean(playedByHand), musician]);
      } else sounds.push(event.type);
    },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; },
  };
}

function shown(piano) {
  return piano.frames.filter(frame => frame.attributes.display !== "none").map(frame => frame.name);
}

function clockWith(storage, random) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random}, localStorage: storage,
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = (updates = 1) => {
    for (let i = 0; i < updates; i++) {
      for (const fn of [...timers]) { timers.delete(fn); fn(); }
    }
  };
  return {clock, advance, pending: () => timers.size, pagehide: () => hides.forEach(fn => fn())};
}

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
}

const noDraw = () => assert.fail("the piano drew its physics");

test("a press on a key plays it, a slide plays each key the hand reaches, and letting go rests the piano", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  assert.deepEqual(shown(piano), ["RestingA"]);
  // Below its top quarter, a press on the first key plays it and shows its frame, and the piano stays where it lies.
  piano.pointerdown({...HAND, clientX: 70, clientY: 110});
  assert.deepEqual(shown(piano), ["Key1"]);
  // Each update plays the key the hand has moved to: the second key, nothing in the gap after it, the third key, and
  // nothing more while the hand stays on it.
  const keys = [];
  for (const x of [95, 105, 110, 120]) {
    piano.pointermove({...HAND, clientX: x, clientY: 110});
    advance();
    keys.push(...shown(piano));
  }
  assert.deepEqual(keys, ["Key2", "Key2", "Key3", "Key3"]);
  piano.pointerup({...HAND, clientX: 120, clientY: 110});
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  assert.equal(piano.transform, "translate(0 0)");
  assert.deepEqual(sounds, ["babyz-floor-piano-key1", "babyz-floor-piano-key2", "babyz-floor-piano-key3"]);
  assert.equal(records.size, 0);
});

test("a baby strikes the piano for four updates, with a fresh release time on each note", () => {
  const sounds = [], events = [];
  const piano = pianoToy(sounds, events);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  bindNurseryToy(piano, clock);
  const first = {}, second = {};
  const hit = (key, musician) => piano["babyz-piano-hit"]({detail: {key, musician}});
  hit(3, first);
  advance(3);
  assert.deepEqual(shown(piano), ["Key3"]);
  hit(7, second);
  advance(3);
  assert.deepEqual(shown(piano), ["Key7"]);
  assert.equal(pending(), 1);
  advance();
  assert.deepEqual(shown(piano), ["RestingA"]);
  hit(4, first);
  assert.deepEqual(events.map(([event]) => event), [13, 13, 17]);
  assert.equal(events[0][4], first);
  assert.equal(events[1][4], second);
  assert.equal(events[2][4], first);
  assert.ok(events.every(entry => !entry[3]));
  piano.pointerdown({...HAND, clientX: 70, clientY: 110});
  assert.deepEqual(shown(piano), ["Key4"]);
  hit(6, second);
  assert.equal(events.length, 4);
  assert.equal(events[3][4], second);
  assert.deepEqual(shown(piano), ["Key6"]);
  piano.pointerup({...HAND, clientX: 70, clientY: 110});
  assert.equal(pending(), 0);
  assert.deepEqual(sounds, [3, 7, 4, 6].map(key => "babyz-floor-piano-key" + key));
});

test("joining a baby's note waits for a different key and preserves the remaining updates", () => {
  const sounds = [], events = [], piano = pianoToy(sounds, events);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  bindNurseryToy(piano, clock);
  const hit = key => piano["babyz-piano-hit"]({detail: {key}});
  const at = clientX => ({...HAND, clientX, clientY: 110});
  hit(3);
  hit(2);
  piano.pointerdown(at(95));
  advance();
  assert.deepEqual(events.map(([event]) => event), [13, 13]);
  piano.pointerup(at(95));
  assert.equal(pending(), 0);
  hit(4);
  advance(2);
  piano.pointerdown(at(70));
  assert.deepEqual(shown(piano), ["Key4"]);
  assert.equal(pending(), 1);
  advance();
  assert.deepEqual(shown(piano), ["Key1"]);
  advance();
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  piano.pointerup(at(70));
  assert.deepEqual(events.map(([event, , , hand]) => [event, hand]),
                   [[13, false], [13, false], [17, false], [13, true]]);
  assert.deepEqual(sounds, [3, 2, 4, 1].map(key => "babyz-floor-piano-key" + key));
});

test("a press in the grip lifts a sounding piano without adding another key or leaving its timer behind", () => {
  const sounds = [], piano = pianoToy(sounds);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  bindNurseryToy(piano, clock);
  piano["babyz-piano-hit"]({detail: {key: 3}});
  piano.pointerdown({...HAND, clientX: 128, clientY: 91});
  assert.equal(piano.closest().dataset.heldToy, piano.id);
  advance(4);
  assert.deepEqual(shown(piano), ["GrabbedA 4"]);
  assert.deepEqual(sounds, ["babyz-floor-piano-key3", "babyz-floor-piano-pickup"]);
  piano.pointercancel(HAND);
  assert.equal(pending(), 0);
});

test("a held piano key answers a baby's different note and both use the baby's four-update release", () => {
  const sounds = [], events = [], musician = {}, piano = pianoToy(sounds, events);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  bindNurseryToy(piano, clock);
  const hit = key => piano["babyz-piano-hit"]({detail: {key, musician}});
  const at = clientX => ({...HAND, clientX, clientY: 110});
  piano.pointerdown(at(95));
  hit(6);
  assert.deepEqual(shown(piano), ["Key6"]);
  assert.equal(pending(), 1);
  advance();
  assert.deepEqual(shown(piano), ["Key2"]);
  assert.deepEqual(events.map(([event, , , hand, player]) => [event, hand, player]),
                   [[13, true, undefined], [13, false, musician], [17, true, undefined]]);
  // The baby strikes the same key as the finger. No reply is due, but the countdown starts over.
  hit(2);
  for (let i = 0; i < 3; i++) advance();
  assert.deepEqual(shown(piano), ["Key2"]);
  assert.equal(events.length, 4);
  assert.equal(events[3][4], musician);
  piano.pointermove(at(110));
  advance();  // The fourth update still reads the finger before releasing the keys.
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  piano.pointermove(at(130));
  advance();
  assert.deepEqual(sounds, [2, 6, 2, 2, 3].map(key => "babyz-floor-piano-key" + key));
  // Another strike wakes the held finger. Cancelling the press leaves no extra note to come.
  hit(5);
  advance();
  assert.deepEqual(shown(piano), ["Key4"]);
  piano.pointercancel(at(130));
  assert.equal(pending(), 0);
  assert.deepEqual(shown(piano), ["RestingA"]);
});

test("a crawling baby can start a note under a press in the gap between piano keys", () => {
  const sounds = [], piano = pianoToy(sounds);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 13 / 32768);
  bindNurseryToy(piano, clock);
  piano.pointerdown({...HAND, clientX: 84, clientY: 110});
  assert.equal(pending(), 0);
  piano.ownerDocument["babyz-toy-used"]({detail: {room: true, toy: piano.id}});
  advance();
  assert.deepEqual(shown(piano), ["Key7"]);
  piano.pointermove({...HAND, clientX: 212, clientY: 110});
  advance();
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  piano.pointerup({...HAND, clientX: 212, clientY: 110});
  assert.deepEqual(sounds, ["babyz-floor-piano-key7"]);
});

test("piano notes age on the house clock even if a long pause separates two hits", () => {
  const events = [], piano = pianoToy([], events);
  let frame = 13, now = 0;
  const {clock} = clockWith(keptIn(new Map()), noDraw);
  piano.ownerDocument.getElementById = id => id === "babyz-storage" && {shellFrame: () => frame};
  clock.performance = {now: () => now};
  bindNurseryToy(piano, clock);
  const hit = () => piano["babyz-piano-hit"]({detail: {key: 2}});
  hit();
  now = 60000;
  hit();
  hit();
  hit();
  hit();
  frame++;
  hit();
  hit();
  assert.deepEqual(events.map(([event]) => event), [13, 13, 17, 13, 13, 13, 17]);
});

test("a crawl plays a random key for four updates and the count loses one note every 14 updates in the room", () => {
  const sounds = [], events = [], piano = pianoToy(sounds, events);
  let now = 0, hidden = false;
  // The piano uses the whole draw, so 13 % 7 gives the last key. A shifted draw would give the fourth.
  const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 13 / 32768);
  clock.performance = {now: () => now};
  piano.closest().closest = () => hidden ? {} : null;
  bindNurseryToy(piano, clock);
  const used = () => piano.ownerDocument["babyz-toy-used"]({detail: {room: true, toy: piano.id}});
  used();
  assert.deepEqual(shown(piano), ["Key7"]);
  advance(4);
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  now = 14 * 30 - 1;
  piano["babyz-piano-hit"]({detail: {key: 2}});
  now = 14 * 30;
  used();
  assert.deepEqual(events.map(([event]) => event), [13, 13, 13]);
  assert.deepEqual(events.map(entry => entry[3]), [false, false, false]);
  assert.deepEqual(sounds, [7, 2, 7].map(key => "babyz-floor-piano-key" + key));
  assert.equal(pending(), 1);
  advance(4);
  hidden = true;
  piano.ownerDocument["babyz-room-enter"]();
  now += 60_000;
  hidden = false;
  piano.ownerDocument["babyz-house-visit"]();
  used();
  assert.equal(events.at(-1)[0], 17);
  advance(4);
  assert.equal(pending(), 0);
});

test("only the focused, visible piano takes plain number keys and a missing key cannot interrupt a note", () => {
  const sounds = [], events = [], piano = pianoToy(sounds, events);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 3 / 32768);
  piano.frames.splice(piano.frames.findIndex(frame => frame.name === "Key4"), 1);
  bindNurseryToy(piano, clock);
  assert.equal(piano["aria-keyshortcuts"], "1 2 3 5 6 7");
  const ignored = {key: "1", preventDefault() { assert.fail("unavailable shortcut"); }};
  piano.keydown(ignored);
  piano.ownerDocument.activeElement = piano;
  for (const flag of ["repeat", "ctrlKey", "altKey", "shiftKey", "metaKey", "isComposing", "defaultPrevented"]) {
    piano.keydown({...ignored, [flag]: true});
  }
  const scene = piano.closest();
  scene.closest = () => ({});
  piano.keydown(ignored);
  scene.closest = () => null;
  scene.dataset.heldToy = "another";
  piano.keydown(ignored);
  delete scene.dataset.heldToy;
  assert.deepEqual(sounds, []);
  let prevented = 0;
  for (const key of ["7", "2"]) piano.keydown({key, preventDefault() { ++prevented; }});
  assert.equal(prevented, 2);
  piano.keydown({...ignored, key: "4"});
  piano["babyz-piano-hit"]({detail: {key: 4}});
  piano.ownerDocument["babyz-toy-used"]({detail: {room: true, toy: piano.id}});
  assert.deepEqual(shown(piano), ["Key2"]);
  assert.equal(pending(), 1);
  advance(4);
  assert.deepEqual(shown(piano), ["RestingA"]);
  piano.pointerdown({...HAND, clientX: 130, clientY: 110});
  piano.pointerup({...HAND, clientX: 130, clientY: 110});
  assert.equal(pending(), 0);
  assert.deepEqual(sounds, ["babyz-floor-piano-key7", "babyz-floor-piano-key2"]);
  assert.deepEqual(events.map(([event]) => event), [13, 13]);
  assert.deepEqual(events.map(entry => entry[3]), [true, true]);
});

test("each key sends event 13 to every character about the piano, and every third quick key event 17", () => {
  const events = [];
  const {clock, advance} = clockWith(keptIn(new Map()), noDraw);
  const piano = pianoToy([], events);
  bindNurseryToy(piano, clock);
  // The first key, then a slide over the second and the third, and after letting go two more presses.
  piano.pointerdown({...HAND, clientX: 70, clientY: 110});
  for (const x of [95, 110]) {
    piano.pointermove({...HAND, clientX: x, clientY: 110});
    advance();
  }
  piano.pointerup({...HAND, clientX: 110, clientY: 110});
  for (const x of [70, 95]) {
    piano.pointerdown({...HAND, clientX: x, clientY: 110});
    piano.pointerup({...HAND, clientX: x, clientY: 110});
  }
  // Each event carries the piano as its sprite for the baby's goal 22: toy type 37, adjective 0 of 6 and adjective
  // 34 of 100.
  const sprite = {type: 37, kind: 6, noisy: 100, toy: piano};
  assert.deepEqual(events, [13, 13, 17, 13, 13].map(event => [event, "playroom-floor-piano", sprite, true, undefined]));
});

test("a press beside the keys or between two of them plays nothing, even when the hand slides onto a key", () => {
  const sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  for (const x of [55, 84, 209]) {
    piano.pointerdown({...HAND, clientX: x, clientY: 110});
    piano.pointermove({...HAND, clientX: 70, clientY: 110});
    advance();
    piano.pointerup({...HAND, clientX: 70, clientY: 110});
  }
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  assert.deepEqual(sounds, []);
});

test("the keys stop once the hand leaves the piano, and a return before letting go plays nothing", () => {
  const sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  piano.pointerdown({...HAND, clientX: 200, clientY: 110});
  assert.deepEqual(shown(piano), ["Key7"]);
  // Column 212 is the first right of the piano.
  piano.pointermove({...HAND, clientX: 212, clientY: 110});
  advance();
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  piano.pointermove({...HAND, clientX: 190, clientY: 110});
  advance();
  piano.pointerup({...HAND, clientX: 190, clientY: 110});
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.deepEqual(sounds, ["babyz-floor-piano-key7"]);
});

test("a press on the top quarter plays the key under it and lifts the piano through its grabbed frames once", () => {
  const sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  // Row 92 lies below the top quarter, 11 rows of the piano's 44, so a press there only plays the fourth key.
  piano.pointerdown({...HAND, clientX: 128, clientY: 92});
  assert.deepEqual(shown(piano), ["Key4"]);
  piano.pointerup({...HAND, clientX: 128, clientY: 92});
  // Row 91 is the last of the top quarter: the press plays the key and the hand takes the piano by ToySprite's anchor,
  // (128, 90). The grabbed frames show once, one in each update, and the last stays.
  piano.pointerdown({...HAND, clientX: 128, clientY: 91});
  piano["babyz-piano-hit"]({detail: {key: 5}});
  assert.equal(piano.transform, "translate(0 1)");
  const lifted = shown(piano);
  for (let update = 0; update < 8; update++) {
    advance();
    lifted.push(...shown(piano));
  }
  assert.deepEqual(lifted, ["GrabbedA 0", "GrabbedA 1", "GrabbedA 2", "GrabbedA 3", "GrabbedA 4", "GrabbedA 5",
                            "GrabbedA 6", "GrabbedA 6", "GrabbedA 6"]);
  assert.equal(pending(), 0);
  assert.deepEqual(sounds, ["babyz-floor-piano-key4", "babyz-floor-piano-pickup", "babyz-floor-piano-key4"]);
});

test("let go, the piano settles through its dropped frames and keeps its place with friction 50 and bounce 10", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  piano.pointerdown({...HAND, clientX: 128, clientY: 90});
  piano.pointermove({...HAND, timeStamp: 31, clientX: 148, clientY: 120});
  piano.pointerup({...HAND, timeStamp: 61, clientX: 148, clientY: 120});
  // ToySprite::RunClicksDropped shows the dropped frames once, then the resting frame.
  const settled = shown(piano);
  for (let update = 0; update < 9; update++) {
    advance();
    settled.push(...shown(piano));
  }
  assert.deepEqual(settled, [...Array.from({length: 9}, (_, index) => "DroppedA " + index), "RestingA"]);
  assert.equal(pending(), 0);
  assert.equal(piano.transform, "translate(20 30)");
  assert.deepEqual(sounds, ["babyz-floor-piano-pickup", "babyz-floor-piano-key4", "babyz-floor-piano-drop"]);
  // The piano's initializer sets the friction 50 and the bounce 10 without a draw.
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [69, 111, 232, 155], friction: 50, elasticity: 10});
  const reopened = pianoToy();
  bindNurseryToy(reopened, clockWith(keptIn(records), noDraw).clock);
  assert.equal(reopened.transform, "translate(20 30)");
});

test("the key that lifts the piano stops with the lift, so after the drop the next press on that key plays it", () => {
  const sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  piano.pointerdown({...HAND, clientX: 128, clientY: 90});
  piano.pointerup({...HAND, clientX: 128, clientY: 90});
  for (let update = 0; update < 9; update++) advance();
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.deepEqual(sounds, ["babyz-floor-piano-pickup", "babyz-floor-piano-key4", "babyz-floor-piano-drop"]);
  sounds.length = 0;
  // The original leaves the fourth key playing when the hand takes the piano, so a press on it plays nothing. The page
  // stopped it with the lift (babyz/bugs/original/a-floor-piano-lifted-by-a-key-ignores-the-next-press.md), so the
  // press plays it and a slide plays the fifth key.
  piano.pointerdown({...HAND, clientX: 130, clientY: 110});
  assert.deepEqual(shown(piano), ["Key4"]);
  piano.pointermove({...HAND, clientX: 150, clientY: 110});
  advance();
  assert.deepEqual(shown(piano), ["Key5"]);
  piano.pointerup({...HAND, clientX: 150, clientY: 110});
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  assert.deepEqual(sounds, ["babyz-floor-piano-key4", "babyz-floor-piano-key5"]);
});

test("a swat of the offered piano sounds a random note without replacing its grabbed frames", () => {
  const sounds = [], events = [], piano = pianoToy(sounds, events);
  const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 13 / 32768);
  piano.dataset.toySize = "100";
  bindNurseryToy(piano, clock);
  piano.pointerdown({...HAND, clientX: 52, clientY: 90});
  sounds.length = 0;
  piano.ownerDocument["babyz-toy-swat"]({detail: {toy: piano.id, offered: true, dx: 0, dy: 50, use: true}});
  assert.deepEqual(sounds, ["babyz-floor-piano-key7"]);
  assert.deepEqual(events.map(([event]) => event), [13]);
  assert.equal(events[0][3], false);
  assert.equal(piano.closest().dataset.heldToy, piano.id);
  advance();
  assert.deepEqual(shown(piano), ["GrabbedA 1"]);
  piano.pointercancel(HAND);
  assert.equal(pending(), 0);
});

test("a lift beside the keys plays nothing, and a key pressed while the piano settles cuts its dropped frames", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  // (52, 90) lies in the top quarter left of the first key. The hand holds the piano by (128, 90), so the piano moves
  // left until the room's edge stops it when the hand lets go.
  piano.pointerdown({...HAND, clientX: 52, clientY: 90});
  assert.equal(piano.transform, "translate(-76 0)");
  piano.pointerup({...HAND, clientX: 52, clientY: 90});
  assert.equal(piano.transform, "translate(-49 0)");
  advance();
  assert.deepEqual(shown(piano), ["DroppedA 1"]);
  // Filmstrip::JumpCut drops the dropped frames still to come. The second key now covers x 36 to 55.
  piano.pointerdown({...HAND, clientX: 40, clientY: 110});
  assert.deepEqual(shown(piano), ["Key2"]);
  advance();
  assert.deepEqual(shown(piano), ["Key2"]);
  piano.pointerup({...HAND, clientX: 40, clientY: 110});
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  assert.deepEqual(sounds, ["babyz-floor-piano-pickup", "babyz-floor-piano-drop", "babyz-floor-piano-key2"]);
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [0, 81, 163, 125], friction: 50, elasticity: 10});
});

test("a cancelled lift puts the piano back where it lay, at rest, with its grabbed frames and its key stopped", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  piano.pointerdown({...HAND, clientX: 128, clientY: 90});
  piano.pointermove({...HAND, clientX: 150, clientY: 100});
  advance();
  assert.deepEqual(shown(piano), ["GrabbedA 1"]);
  piano.pointercancel({...HAND});
  assert.equal(piano.transform, "translate(0 0)");
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  assert.equal(records.size, 0);
  assert.deepEqual(sounds, ["babyz-floor-piano-pickup", "babyz-floor-piano-key4"]);
  // The key that the lift played stopped with it, so the next press on that key plays it.
  piano.pointerdown({...HAND, clientX: 130, clientY: 110});
  assert.deepEqual(shown(piano), ["Key4"]);
  piano.pointerup({...HAND, clientX: 130, clientY: 110});
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.deepEqual(sounds, ["babyz-floor-piano-pickup", "babyz-floor-piano-key4", "babyz-floor-piano-key4"]);
});

test("the keyboard cannot lift the piano while a press plays its keys, and lifts it once the press has ended", () => {
  const sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(new Map()), noDraw);
  const piano = pianoToy(sounds);
  bindNurseryToy(piano, clock);
  piano.ownerDocument.activeElement = piano;
  const enter = {key: "Enter", repeat: false, preventDefault() {}};
  const note = {key: "3", preventDefault() { assert.fail("the hand is busy"); }};
  piano.pointerdown({...HAND, clientX: 130, clientY: 110});
  // The press keeps the hand busy, so Enter takes nothing, and the slide and the release play and stop the keys on the
  // piano where it lies (babyz/bugs/port/a-keyboard-lift-left-the-floor-pianos-keys-playing.md).
  piano.keydown(enter);
  piano.keydown(note);
  assert.deepEqual(shown(piano), ["Key4"]);
  assert.equal(piano.closest().dataset.heldToy, undefined);
  piano.pointermove({...HAND, clientX: 150, clientY: 110});
  advance();
  assert.deepEqual(shown(piano), ["Key5"]);
  piano.pointerup({...HAND, clientX: 150, clientY: 110});
  assert.deepEqual(shown(piano), ["RestingA"]);
  assert.equal(pending(), 0);
  piano.keydown(enter);
  piano.keydown(note);
  assert.deepEqual(shown(piano), ["GrabbedA 0"]);
  assert.equal(piano.closest().dataset.heldToy, piano.id);
  assert.deepEqual(sounds, ["babyz-floor-piano-key4", "babyz-floor-piano-key5", "babyz-floor-piano-pickup"]);
});
