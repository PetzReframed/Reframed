// The Playroom's Drum (web/babyz/intercom.mjs, babyz/toys.md#the-drum): a press on its top beats it, a press on its
// lower part lifts it by Sprite_Drum's hold point, and a press on the rows between them does both.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
const KEY = "babyz:Playroom:toy:playroom-drum";
// The installed drum's frames as the page holds them, each with its bounds: the resting frame, the grabbed frame, five
// dropped frames and the four frames of a beat.
const REST = [245, 280, 311, 342];
const DROPPED = [[245, 271, 311, 334], [246, 278, 312, 338], [245, 282, 312, 341], [245, 275, 311, 339], REST];
const FRAMES = [["RestingA", "RestingA", REST], ["GrabbedA", "GrabbedA", [245, 271, 311, 334]],
                ...DROPPED.map((bounds, index) => ["DroppedA", "DroppedA " + index, bounds]),
                ...[0, 1, 2, 3].map(index => ["Beats", "Beats " + index, REST])];

// A drum at (0, 0) in a 640 by 480 room whose floor lies at 342 in each of ten 64-pixel columns. At rest it covers
// (245, 280)-(311, 342): its grab rectangle starts at row 300, a third of its 62 rows down, and its head ends above
// row 314, a third of the grab rectangle's 42 rows further. `sounds` keeps the types of the events it raises, and
// `events` those it sends to every character, [event, id, sprite, playedByHand, musician].
function drumToy(sounds = [], events = []) {
  const surface = {dataset: {floorCell: "64", roomFloors: Array(10).fill(342).join(","),
                             roomMaterials: Array(8).fill("d".repeat(10)).join(",")}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null,
                 querySelectorAll: () => []};
  const frames = FRAMES.map(([group, name, [left, top, right, bottom]]) => {
    const attributes = {"data-toy-frame": group, x: String(left), y: String(top), width: String(right - left),
                        height: String(bottom - top)};
    if (group !== "RestingA") attributes.display = "none";
    return {name, attributes, getAttribute: key => attributes[key] ?? null,
            setAttribute: (key, value) => { attributes[key] = String(value); },
            removeAttribute: key => { delete attributes[key]; }};
  });
  const values = Object.assign(Array(39).fill(-1), {0: 6, 2: 25, 6: 0, 7: 8, 8: 100, 21: 50, 22: 0, 34: 100, 38: 0});
  return {
    id: "playroom-drum", dataset: {toyKind: "drum", room: "Playroom", toyAdjectives: values.join()}, frames,
    transform: "translate(0 0)", ownerDocument: {addEventListener() {}}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 640, height: 480}}, getScreenCTM: () => ({inverse() {}}),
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

function shown(drum) {
  return drum.frames.filter(frame => frame.attributes.display !== "none").map(frame => frame.name);
}

// By default every draw is 16,384 of 32,768, so (16,384 >> 2) % 5 is 1 and (16,384 >> 2) % 11 is 4.
function clockWith(storage, random = () => 0.5) {
  const timers = new Set();
  const clock = {
    Math: {random}, localStorage: storage, addEventListener() {},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance, pending: () => timers.size};
}

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
}

const noDraw = () => assert.fail("the drum drew its physics again");

test("the six Drum draws reach the baby's toy match in order, and a saved Drum keeps its own values", () => {
  const records = new Map();
  const open = words => {
    const drum = drumToy();
    bindNurseryToy(drum, clockWith(keptIn(records), () => {
      assert.ok(words.length);
      return words.shift() * 4 / 32768;
    }).clock);
    assert.deepEqual(words, []);
    const values = drum.dataset.toyAdjectives.split(",").map(Number);
    return [9, 10, 19, 23, 24, 26].map(index => values[index]);
  };
  assert.deepEqual(open([10, 9, 3, 4, 5, 6]), [70, 64, 53, 19, 25, 56]);
  const older = {rect: REST, friction: 61, elasticity: 54};
  records.set(KEY, JSON.stringify(older));
  assert.deepEqual(open([1, 2, 3, 4]), [61, 61, 52, 18, 24, 54]);
  records.set(KEY, JSON.stringify({...older, adjectives: [65, 61, 15, "25"]}));
  assert.deepEqual(open([0, 10]), [65, 61, 50, 15, 30, 54]);

  const imported = drumToy();
  const data = imported.dataset.toyAdjectives.split(",");
  [data[9], data[10], data[19], data[23], data[24], data[26]] = [62, 63, 60, 25, 30, 55];
  Object.assign(imported.dataset, {placement: "245,280,311,342,63,55", friction: "63", elasticity: "55",
                                   toyAdjectives: data.join()});
  bindNurseryToy(imported, clockWith(keptIn(records), noDraw).clock);
  assert.equal(imported.dataset.toyAdjectives, data.join());
});

test("a baby's beat uses the drum's frames and sounds and restarts an unfinished beat", () => {
  const sounds = [], events = [], drum = drumToy(sounds, events);
  const {clock, advance} = clockWith(keptIn(new Map()));
  bindNurseryToy(drum, clock);
  const musician = {};
  for (let index = 0; index < 3; ++index) {
    drum["babyz-drum-hit"]({detail: {musician}});
    assert.equal(events[index][4], musician);
    assert.equal(events[index][3], false);
    assert.deepEqual(shown(drum), ["Beats 0"]);
    advance();
    assert.deepEqual(shown(drum), ["Beats 1"]);
  }
  assert.deepEqual(sounds, Array(3).fill("babyz-drum-beat"));
  assert.deepEqual(events.map(([event]) => event), [13, 13, 17]);
});

test("a drum keeps its beats on the house's 14th update and loses one on the 28th", () => {
  const events = [], drum = drumToy([], events);
  const {clock} = clockWith(keptIn(new Map()));
  let frame = 13;
  drum.ownerDocument.getElementById = id => id === "babyz-storage" && {shellFrame: () => frame};
  bindNurseryToy(drum, clock);
  const hit = () => drum["babyz-drum-hit"]();
  hit();
  frame = 14;
  hit();
  hit();
  hit();
  hit();
  frame = 28;
  hit();
  hit();
  assert.deepEqual(events.map(([event]) => event), [13, 13, 17, 13, 13, 13, 17]);
});

test("1 beats the focused drum and its count loses one beat every 28 updates", () => {
  const sounds = [], events = [], drum = drumToy(sounds, events);
  const {clock, advance, pending} = clockWith(keptIn(new Map()));
  let now = 0;
  clock.performance = {now: () => now};
  bindNurseryToy(drum, clock);
  assert.equal(drum["aria-keyshortcuts"], "1");
  const ignored = {key: "1", preventDefault() { assert.fail("unavailable shortcut"); }};
  drum.keydown(ignored);
  drum.ownerDocument.activeElement = drum;
  drum.keydown({...ignored, key: "2"});
  drum.keydown({...ignored, repeat: true});
  drum.keydown({...ignored, altKey: true});
  let prevented = 0;
  const beat = () => drum.keydown({key: "1", preventDefault() { ++prevented; }});
  beat();
  now = 28 * 30 - 1;
  drum["babyz-drum-hit"]();
  now = 28 * 30;
  beat();
  beat();
  assert.equal(prevented, 3);
  assert.deepEqual(sounds, Array(4).fill("babyz-drum-beat"));
  assert.deepEqual(events.map(([event]) => event), [13, 13, 13, 17]);
  assert.deepEqual(events.map(entry => entry[3]), [true, false, true, true]);
  assert.equal(pending(), 1);
  for (let frame = 0; frame < 4; ++frame) {
    assert.deepEqual(shown(drum), ["Beats " + frame]);
    advance();
  }
  assert.equal(pending(), 0);
});

test("a press on its top beats the drum: a beat's frames show once, one in each update, and the last stays", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records));
  const drum = drumToy(sounds);
  bindNurseryToy(drum, clock);
  assert.deepEqual(shown(drum), ["RestingA"]);
  drum.pointerdown({...HAND, clientX: 278, clientY: 285});
  drum.pointerup({...HAND, clientX: 278, clientY: 285});
  const beaten = shown(drum);
  for (let update = 0; update < 4; update++) {
    advance();
    beaten.push(...shown(drum));
  }
  assert.deepEqual(beaten, ["Beats 0", "Beats 1", "Beats 2", "Beats 3", "Beats 3"]);
  assert.equal(pending(), 0);
  // Filmstrip::JumpCut starts a beat over from its first frame when the next press comes before its last.
  drum.pointerdown({...HAND, clientX: 278, clientY: 285});
  drum.pointerup({...HAND, clientX: 278, clientY: 285});
  advance();
  assert.deepEqual(shown(drum), ["Beats 1"]);
  drum.pointerdown({...HAND, clientX: 278, clientY: 285});
  drum.pointerup({...HAND, clientX: 278, clientY: 285});
  assert.deepEqual(shown(drum), ["Beats 0"]);
  for (let update = 0; update < 3; update++) advance();
  assert.deepEqual(shown(drum), ["Beats 3"]);
  assert.equal(pending(), 0);
  // The drum stays where it lies, and nothing is kept.
  assert.equal(drum.transform, "translate(0 0)");
  assert.deepEqual(sounds, ["babyz-drum-beat", "babyz-drum-beat", "babyz-drum-beat"]);
  assert.equal(records.size, 0);
});

test("each beat sends event 13 to every character about the drum, and every third beat event 17", () => {
  const events = [];
  const {clock} = clockWith(keptIn(new Map()));
  const drum = drumToy([], events);
  bindNurseryToy(drum, clock);
  for (let beat = 0; beat < 4; beat++) {
    drum.pointerdown({...HAND, clientX: 278, clientY: 285});
    drum.pointerup({...HAND, clientX: 278, clientY: 285});
  }
  // Each event carries the drum as its sprite for the baby's goal 22: toy type 25, adjective 0 of 6 and adjective 34
  // of 100.
  const sprite = {type: 25, kind: 6, noisy: 100, toy: drum};
  assert.deepEqual(events, [13, 13, 17, 13].map(event => [event, "playroom-drum", sprite, true, undefined]));
});

test("rows 280 to 299 of the resting drum beat it, rows 300 to 313 beat and lift it, and lower rows lift it", () => {
  for (const row of [280, 299, 300, 313, 314, 341]) {
    const sounds = [];
    const drum = drumToy(sounds);
    bindNurseryToy(drum, clockWith(keptIn(new Map())).clock);
    drum.pointerdown({...HAND, clientX: 278, clientY: row});
    const beat = row < 314 ? ["babyz-drum-beat"] : [];
    if (row < 300) {
      assert.deepEqual([shown(drum), drum.transform, sounds], [["Beats 0"], "translate(0 0)", beat], String(row));
    } else {
      // The hand holds the drum by Sprite_Drum's hold point, (300, 300), and a beat leaves the grabbed frame showing.
      assert.deepEqual([shown(drum), drum.transform, sounds],
                       [["GrabbedA"], `translate(-22 ${row - 300})`, ["babyz-drum-pickup", ...beat]], String(row));
    }
  }
});

function attachedDrum() {
  const sounds = [], events = [], taken = [];
  const drum = drumToy(sounds, events), scene = drum.closest(".scene");
  drum.ownerDocument = new EventTarget();
  scene.dispatchEvent = event => {
    if (event.type === "babyz-toy-taken") taken.push(event.detail);
  };
  const {clock, advance} = clockWith(keptIn(new Map()));
  bindNurseryToy(drum, clock);
  const detail = {toy: drum.id, actor: "playmate1-"};
  drum.ownerDocument.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
  assert.equal(detail.accepted, true);
  drum.setAttribute("transform", "translate(40 -100)");
  return {drum, scene, sounds, events, taken, advance, actor: detail.actor};
}

test("the player can beat the baby's Drum through the whole head without starting a tug", () => {
  const {drum, scene, sounds, events, taken, advance, actor} = attachedDrum();
  const musician = {};
  drum["babyz-drum-hit"]({detail: {musician}});
  advance();
  // The translated head ends just before 214. On the floor a press at 213 would also lift the Drum.
  for (const clientY of [180, 213]) {
    const press = {...HAND, clientX: 318, clientY};
    drum.pointerdown(press);
    assert.deepEqual(shown(drum), ["Beats 0"]);
    assert.equal(drum.dataset.held, undefined);
    advance();
    assert.deepEqual(shown(drum), ["Beats 1"]);
    drum.pointerup(press);
  }
  assert.deepEqual(events.map(([event, , , hand, player]) => [event, hand, player]),
                   [[13, false, musician], [13, true, undefined], [17, true, undefined]]);
  assert.deepEqual(sounds, Array(3).fill("babyz-drum-beat"));
  assert.equal(scene.dataset.heldToy, undefined);
  assert.equal(drum.dataset.babyHolder, actor);
  assert.equal(drum.transform, "translate(40 -100)");
  assert.deepEqual(taken, []);
});

test("a free hand takes the attached Drum just below the head on the first press", () => {
  const {drum, scene, sounds, events, taken, actor} = attachedDrum();
  const press = {...HAND, clientX: 318, clientY: 214};
  scene.dataset.heldToy = "other";
  drum.pointerdown(press);
  drum.pointerdown({...press, clientY: 200});
  delete scene.dataset.heldToy;
  drum.pointerdown({...press, clientX: 351});
  drum.pointerdown({...press, clientY: 242});
  assert.deepEqual(sounds, []);
  assert.equal(drum.dataset.babyHolder, actor);
  drum.pointerdown(press);
  assert.equal(scene.dataset.heldToy, drum.id);
  assert.equal(drum.dataset.babyHolder, undefined);
  assert.deepEqual(taken, [{toy: drum, actor}]);
  assert.deepEqual([shown(drum), drum.transform, sounds], [["GrabbedA"], "translate(18 -86)", ["babyz-drum-pickup"]]);
  assert.deepEqual(events, []);
  drum.pointerup({...press, timeStamp: 31});
  assert.equal(scene.dataset.heldToy, undefined);
  assert.equal(taken.length, 1);
});

test("let go, the drum settles through its dropped frames and keeps its place, with friction 61 and bounce 54", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records));
  const drum = drumToy(sounds);
  bindNurseryToy(drum, clock);
  drum.pointerdown({...HAND, clientX: 278, clientY: 320});
  drum.pointermove({...HAND, timeStamp: 31, clientX: 298, clientY: 330});
  drum.pointerup({...HAND, timeStamp: 61, clientX: 298, clientY: 330});
  // ToySprite::RunClicksDropped shows the five dropped frames once, then the resting frame.
  const settled = shown(drum);
  for (let update = 0; update < 5; update++) {
    advance();
    settled.push(...shown(drum));
  }
  assert.deepEqual(settled, [...DROPPED.map((_, index) => "DroppedA " + index), "RestingA"]);
  assert.equal(pending(), 0);
  assert.equal(drum.transform, "translate(-2 30)");
  assert.deepEqual(sounds, ["babyz-drum-pickup", "babyz-drum-drop"]);
  // The initializer draws the friction from 60 to 64 and the bounce from 50 to 60, as the Intercom's does.
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [243, 310, 309, 372], friction: 61, elasticity: 54,
                                                 adjectives: [64, 54, 19, 24]});
  const reopened = drumToy();
  bindNurseryToy(reopened, clockWith(keptIn(records), noDraw).clock);
  assert.equal(reopened.transform, "translate(-2 30)");
  assert.equal(reopened.dataset.toyAdjectives, drum.dataset.toyAdjectives);
});

test("a press on the top of a settling drum cuts its dropped frames, and its head follows the frame it shows", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records));
  const drum = drumToy(sounds);
  bindNurseryToy(drum, clock);
  drum.pointerdown({...HAND, clientX: 278, clientY: 320});
  drum.pointerup({...HAND, clientX: 278, clientY: 320});
  assert.equal(drum.transform, "translate(-22 20)");
  advance();
  // The second dropped frame covers (224, 298)-(290, 358): its grab rectangle starts at row 318 and its head ends above
  // row 331, so row 305, which lifts the resting drum, only beats this one.
  assert.deepEqual(shown(drum), ["DroppedA 1"]);
  drum.pointerdown({...HAND, clientX: 250, clientY: 305});
  drum.pointerup({...HAND, clientX: 250, clientY: 305});
  const beaten = shown(drum);
  for (let update = 0; update < 3; update++) {
    advance();
    beaten.push(...shown(drum));
  }
  assert.deepEqual(beaten, ["Beats 0", "Beats 1", "Beats 2", "Beats 3"]);
  assert.equal(pending(), 0);
  assert.equal(drum.transform, "translate(-22 20)");
  assert.deepEqual(sounds, ["babyz-drum-pickup", "babyz-drum-drop", "babyz-drum-beat"]);
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [223, 300, 289, 362], friction: 61, elasticity: 54,
                                                 adjectives: [64, 54, 19, 24]});
});
