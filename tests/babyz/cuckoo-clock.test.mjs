// The Cuckoo Clock (web/babyz/cuckoo-clock.mjs, web/babyz/intercom.mjs, babyz/toys.md#the-cuckoo-clock): the hands
// Sprite_Cloc::DrawFace draws for a time, the line XDrawPort::XDrawLine draws, the calls of a quarter of an hour, the
// update that swings the pendulum, ticks and sends the cuckoo out, and the release that hangs the clock on a wall or
// lets it fall.
import assert from "node:assert/strict";
import test from "node:test";
import {createHouseTimers} from "../../web/babyz/house-travel.mjs";
import {
  CALL_UPDATES, bindCuckooClocks, clockHands, cuckooCalls, handsPath, linePixels, roundAway, runClock,
} from "../../web/babyz/cuckoo-clock.mjs";
import {bindNurseryToy, onWall, takeFromCloset} from "../../web/babyz/intercom.mjs";
import {roomToyPlan} from "../../web/babyz/room-restore.mjs";
import {roomFile, roomRecord} from "./room-placements-fixture.mjs";

// The face of the installed clock while it hangs, 26 pixels wide: a unit of 4, so hands of 12 and 8 pixels about
// (129, 87).
const FACE = [116, 75, 142, 100];

test("a hand's reach rounds half away from zero", () => {
  assert.deepEqual([2.5, 2.49, -2.5, -2.49, 0.4, -0.4, 0, 7.73, -7.73].map(roundAway), [3, 2, -3, -2, 0, 0, 0, 8, -8]);
  assert.ok(Object.is(roundAway(-0.4), 0));
});

test("the hands start at the middle of the face and point at the minute and the hour", () => {
  assert.deepEqual(clockHands(FACE, 12, 0), {center: [129, 87], minute: [129, 75], hour: [129, 79]});
  assert.deepEqual(clockHands(FACE, 0, 0), clockHands(FACE, 12, 0));
  assert.deepEqual(clockHands(FACE, 3, 0), {center: [129, 87], minute: [129, 75], hour: [137, 87]});
  // The hour hand moves with the minutes: half past six points past the six, and a quarter to ten near the ten.
  assert.deepEqual(clockHands(FACE, 6, 30), {center: [129, 87], minute: [129, 99], hour: [127, 95]});
  assert.deepEqual(clockHands(FACE, 9, 45), {center: [129, 87], minute: [117, 87], hour: [122, 84]});
  // The hour of a 24-hour day turns the hand a second time round.
  assert.deepEqual(clockHands(FACE, 15, 0), clockHands(FACE, 3, 0));
  // A face 7 pixels wide has a unit of 1, and sums of edges halve toward zero.
  assert.deepEqual(clockHands([0, 0, 7, 7], 3, 0), {center: [3, 3], minute: [3, 0], hour: [5, 3]});
});

test("a line steps along its longer side and along the rows when both are equal", () => {
  assert.deepEqual(linePixels([0, 0], [4, 2]), [[0, 0], [1, 1], [2, 1], [3, 2], [4, 2]]);
  assert.deepEqual(linePixels([0, 0], [2, 2]), [[0, 0], [1, 1], [2, 2]]);
  assert.deepEqual(linePixels([3, 0], [0, -1]), [[3, 0], [2, 0], [1, -1], [0, -1]]);
  assert.deepEqual(linePixels([1, 4], [1, 1]), [[1, 4], [1, 3], [1, 2], [1, 1]]);
  assert.deepEqual(linePixels([5, 5], [5, 5]), [[5, 5]]);
});

test("the hands are the pixels of the minute hand and then of the hour hand", () => {
  const {center, minute, hour} = clockHands(FACE, 3, 0);
  const pixels = [...linePixels(center, minute), ...linePixels(center, hour)];
  assert.equal(pixels.length, 13 + 9);
  assert.equal(handsPath(FACE, 3, 0), pixels.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join(""));
});

test("the cuckoo calls once at a quarter of an hour and the hour's number on the hour", () => {
  assert.equal(CALL_UPDATES, 13);
  assert.deepEqual([[0, 0], [12, 0], [1, 0], [13, 0], [11, 0], [23, 0]].map(time => cuckooCalls(...time)),
                   [12, 12, 1, 1, 11, 11]);
  assert.deepEqual([15, 30, 45].map(minute => cuckooCalls(5, minute)), [1, 1, 1]);
  assert.deepEqual([1, 7, 14, 16, 59].map(minute => cuckooCalls(5, minute)), [0, 0, 0, 0, 0]);
});

// A clock's body with one HangingA frame, twelve BirdA frames, one RestingA frame and a pendulum of 28 frames, as the
// installed filmstrip has. The frame it shows names its group, and each group has a face of its own.
function body({group = "HangingA", time = [10, 7]} = {}) {
  const timers = new Set(), heard = [], shown = [];
  const clock = {
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const element = () => {
    const attributes = {};
    return {attributes, setAttribute: (key, value) => { attributes[key] = String(value); },
            removeAttribute: key => { delete attributes[key]; }};
  };
  const groups = {HangingA: ["HangingA 0"], RestingA: ["RestingA 0"], GrabbedA: ["GrabbedA 0"],
                  BirdA: Array.from({length: 12}, (_, index) => "BirdA " + index)};
  const faces = {HangingA: FACE, BirdA: FACE, GrabbedA: FACE, RestingA: [116, 93, 142, 118]};
  const state = {current: groups[group][0], time, held: false, away: false, hidden: false, busy: false, hooks: null};
  const made = {
    clock, time: () => state.time, swing: Array.from({length: 28}, element), hands: element(),
    frames: name => groups[name] ?? [],
    show(frame) {
      state.current = frame;
      shown.push(frame);
      state.hooks.shown();
    },
    face: () => faces[state.current.split(" ")[0]],
    hanging: () => /^(HangingA|BirdA) /.test(state.current),
    held: () => state.held, away: () => state.away, hidden: () => state.hidden, busy: () => state.busy,
    dispatch: name => heard.push(name), attach: hooks => { state.hooks = hooks; },
  };
  // The pendulum starts with a frame showing, as a copy of a model's element may.
  made.swing[5].removeAttribute("display");
  made.swing.forEach((frame, index) => { if (index !== 5) frame.setAttribute("display", "none"); });
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const run = updates => {
    for (let update = 0; update < updates; update++) advance();
  };
  const swinging = () => made.swing.flatMap(({attributes}, index) => "display" in attributes ? [] : [index]);
  runClock(made);
  return {body: made, state, heard, shown, run, swinging, idle: () => timers.size === 0};
}

test("a clock that hangs swings its pendulum, ticks each time it starts over and shows the time", () => {
  const clock = body();
  assert.deepEqual(clock.swinging(), [0]);
  assert.equal(clock.body.hands.attributes.d, handsPath(FACE, 10, 7));
  clock.run(27);
  assert.deepEqual(clock.swinging(), [27]);
  assert.deepEqual(clock.heard, []);
  clock.run(1);
  assert.deepEqual(clock.swinging(), [0]);
  assert.deepEqual(clock.heard, ["tick"]);
  clock.run(56);
  assert.deepEqual(clock.heard, ["tick", "tick", "tick"]);
  // The next minute moves the hands, and no cuckoo comes out.
  clock.state.time = [10, 8];
  clock.run(1);
  assert.equal(clock.body.hands.attributes.d, handsPath(FACE, 10, 8));
  assert.deepEqual(clock.shown, []);
});

test("at a quarter of an hour the cuckoo comes out once, and not again in that minute", () => {
  const clock = body({time: [10, 14]});
  clock.run(3);
  clock.state.time = [10, 15];
  // The update that reads the quarter pushes the cuckoo's frames, and the next one shows the first and calls.
  clock.run(1);
  assert.deepEqual([clock.shown, clock.heard], [[], []]);
  clock.run(1);
  assert.deepEqual([clock.shown, clock.heard], [["BirdA 0"], ["cuckoo"]]);
  clock.run(12);
  assert.deepEqual(clock.shown, [...Array.from({length: 12}, (_, index) => "BirdA " + index), "HangingA 0"]);
  // The pendulum swings on under the cuckoo.
  clock.run(40);
  assert.deepEqual(clock.heard.filter(name => name === "cuckoo"), ["cuckoo"]);
  assert.equal(clock.heard.filter(name => name === "tick").length, 2);
  assert.equal(clock.shown.length, 13);
  // A minute that is no quarter arms the clock for the next one.
  clock.state.time = [10, 16];
  clock.run(1);
  clock.state.time = [10, 30];
  clock.run(2);
  assert.equal(clock.heard.filter(name => name === "cuckoo").length, 2);
});

test("on the hour the cuckoo comes out once for each hour, a call every 13 updates", () => {
  const clock = body({time: [14, 59]});
  clock.run(1);
  clock.state.time = [15, 0];
  clock.run(1);
  const calls = [];
  for (let update = 1; update <= 45; update++) {
    const before = clock.heard.filter(name => name === "cuckoo").length;
    clock.run(1);
    if (clock.heard.filter(name => name === "cuckoo").length > before) calls.push(update);
  }
  assert.deepEqual(calls, [1, 14, 27]);
  assert.deepEqual(clock.shown.map(frame => frame.split(" ")[0]), [...Array(36).fill("BirdA"), "HangingA"]);
  // Noon and midnight call twelve times.
  const noon = body({time: [11, 59]});
  noon.run(1);
  noon.state.time = [0, 0];
  noon.run(13 * 12 + 5);
  assert.equal(noon.heard.filter(name => name === "cuckoo").length, 12);
});

test("a clock that lies on the floor shows the time and neither swings, ticks nor calls", () => {
  const clock = body({group: "RestingA", time: [10, 15]});
  clock.run(60);
  assert.deepEqual([clock.swinging(), clock.heard, clock.shown], [[], [], []]);
  assert.equal(clock.body.hands.attributes.d, handsPath([116, 93, 142, 118], 10, 15));
});

test("the hand stops the clock's update, and its grab and its release drop the cuckoo's frames", () => {
  const clock = body({time: [10, 15]});
  clock.run(3);
  assert.deepEqual(clock.shown, ["BirdA 0", "BirdA 1"]);
  // In the hand nothing runs: the frames wait and the count of the calls stands.
  clock.state.held = true;
  clock.state.hooks.reset();
  clock.run(30);
  assert.deepEqual([clock.shown.length, clock.heard], [2, ["cuckoo"]]);
  // The release starts the pendulum again.
  clock.state.held = false;
  clock.state.current = "HangingA 0";
  clock.state.hooks.drop();
  clock.run(1);
  assert.deepEqual(clock.swinging(), [1]);
  assert.equal(clock.shown.length, 2);
  // The frames of a grab or a release come before the cuckoo's.
  const busy = body({time: [10, 15]});
  busy.state.busy = true;
  busy.run(5);
  assert.deepEqual(busy.shown, []);
  busy.state.busy = false;
  busy.run(1);
  assert.deepEqual(busy.shown, ["BirdA 0"]);
});

test("a hidden clock waits and a clock that went back in a closet stops", () => {
  const clock = body();
  clock.state.hidden = true;
  clock.run(40);
  assert.deepEqual([clock.swinging(), clock.heard], [[0], []]);
  assert.equal(clock.idle(), false);
  clock.state.away = true;
  clock.run(1);
  assert.equal(clock.idle(), true);
});

test("the walls hold a rectangle that lies within their bounds and that they cover whole", () => {
  // The Family Room's region row 3.
  const walls = [[410, -100, 760, 102], [761, -100, 1023, 265], [857, 266, 1023, 366]];
  assert.equal(onWall([899, 13, 962, 114], walls), true);
  assert.equal(onWall([410, -100, 473, 1], walls), true);
  // Its rectangles leave the column at 760 and the row at 265 uncovered.
  assert.equal(onWall([740, 0, 803, 101], walls), false);
  assert.equal(onWall([900, 200, 963, 301], walls), false);
  assert.equal(onWall([900, 266, 963, 366], walls), true);
  // Below the wall, and outside the bounds of the row.
  assert.equal(onWall([500, 50, 563, 151], walls), false);
  assert.equal(onWall([400, 0, 463, 101], walls), false);
  assert.equal(onWall([961, 0, 1024, 101], walls), false);
  assert.equal(onWall([899, 13, 962, 114], []), false);
});

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
// The groups a clock's element holds, with the rectangle of each one's frames, and those of another toy.
const CLOCK_GROUPS = [["HangingA", 1, [0, 0, 20, 20]], ["GrabbedA", 1, [0, 0, 20, 30]], ["DroppedA", 2, [0, 0, 20, 30]],
                      ["RestingA", 1, [0, 6, 22, 24]], ["MountedA", 1, [0, 0, 20, 30]], ["BirdA", 2, [0, 0, 20, 20]]];
const TOY_GROUPS = [["RestingA", 1, [0, 0, 36, 36]], ["GrabbedA", 1, [0, 0, 36, 36]], ["DroppedA", 1, [0, 0, 36, 36]]];
const KEY = "babyz:Family Room:toy:family-room-cuckoo-clock";

function clockWith(records, time = [10, 7]) {
  const timers = new Set();
  const clock = {
    Math: {random: () => 0}, addEventListener() {},
    Date: class { getHours() { return time[0]; } getMinutes() { return time[1]; } },
    localStorage: {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance, pending: () => timers.size, time};
}

// A room 256 by 240 whose floor lies at 180, over quiet ground, with one wall, (100, 0)-(200, 100), and its toys in
// page order. An event a toy raises runs the toy's own listener and then the scene's, and the document keeps its
// listeners.
function room({blockers = ""} = {}) {
  const toys = [], sounds = [], heard = {}, listening = {};
  const surface = {dataset: {floorCell: "64", roomFloors: "180,180,180,180", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const doc = {
    addEventListener(type, fn) { (listening[type] ??= []).push(fn); },
    dispatchEvent(event) { for (const fn of [...listening[event.type] ?? []]) fn(event); },
    getElementById: id => toys.find(toy => toy.id === id) ?? null,
  };
  const scene = {
    dataset: {wall: "100,0,200,100", wallBlockers: blockers},
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    removeEventListener(type, fn) { heard[type] = (heard[type] ?? []).filter(entry => entry !== fn); },
    dispatchEvent(event) { for (const fn of heard[event.type] ?? []) fn(event); },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      const [, kind] = /data-toy-kind="([\w-]+)"/.exec(selector) ?? [];
      return kind ? toys.find(toy => toy.dataset.toyKind === kind) ?? null : null;
    },
    querySelectorAll: selector => selector === ".movable-toy [role=button]" ? [...toys] : [],
  };
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  function made(id, kind, transform) {
    const listeners = {}, cuckoo = kind === "cuckoo-clock";
    const groups = cuckoo ? CLOCK_GROUPS : TOY_GROUPS;
    const frames = groups.flatMap(([group, count, [x, y, width, height]]) => Array.from({length: count}, (_, index) => ({
      name: `${group} ${index}`,
      ...element({"data-toy-frame": group, x, y, width, height, ...(cuckoo ? {"data-face": `4,${y + 8},16,${y + 18}`} : {}),
                  ...(group === groups[0][0] ? {} : {display: "none"})}),
    })));
    const swing = cuckoo ? Array.from({length: 4}, () => element({"data-clock-swing": "", display: "none"})) : [];
    const hands = element({"data-clock-hands": "", d: ""});
    const toy = {
      ...element({transform}), id, dataset: {toyKind: kind, room: "Family Room"}, frames, swing, hands, listeners,
      ownerDocument: doc, closest: () => scene, setPointerCapture() {},
      addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) {
        sounds.push(event.type);
        listeners[event.type]?.(event);
        toy.closest(".scene").dispatchEvent(event);
      },
      querySelector: selector => selector === "[data-clock-hands]" && cuckoo ? hands : null,
      querySelectorAll(selector) {
        const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return [...frames, ...swing]
          .filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
      },
    };
    toy.ownerSVGElement = {
      ...element({}), viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
      createSVGPoint: () => ({matrixTransform() { return this; }}), querySelector: () => toy,
      // The browser's clone keeps the dataset and every attribute, the frames' too.
      cloneNode() {
        const copy = made(id, kind, toy.getAttribute("transform"));
        const {bound, ...dataset} = toy.dataset;
        Object.assign(copy.dataset, dataset);
        Object.assign(copy.ownerSVGElement.attributes, toy.ownerSVGElement.attributes);
        [...copy.frames, ...copy.swing].forEach((frame, index) => {
          for (const key of Object.keys(frame.attributes)) delete frame.attributes[key];
          Object.assign(frame.attributes, [...frames, ...swing][index].attributes);
        });
        return copy.ownerSVGElement;
      },
      after(view) { toys.splice(toys.indexOf(toy) + 1, 0, view.querySelector()); },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    };
    return toy;
  }
  // A toy of the room at its place, and the hidden model of a closet's copies.
  function placed(kind, at, {hidden = false} = {}) {
    const toy = made(`family-room-${kind}`, kind, `translate(${at[0]} ${at[1]})`);
    if (hidden) toy.ownerSVGElement.setAttribute("display", "none");
    toys.push(toy);
    return toy;
  }
  const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  const foley = () => sounds.filter(type => /^babyz-cuckoo-clock-/.test(type)).map(type => type.slice(19));
  return {doc, scene, placed, shown, foley};
}

// The hand presses the toy where it lies, moves it by AlpoSprite's anchor (128, 90) to `[x, y]` in one update and lets
// it go in the next, `drift` pixels further right.
function carry(toy, [x, y], drift = 0) {
  const [left, top] = translation(toy);
  toy.listeners.pointerdown({...HAND, clientX: left + 128, clientY: top + 90});
  toy.listeners.pointermove({...HAND, timeStamp: 31, clientX: x + 128, clientY: y + 90});
  toy.listeners.pointerup({...HAND, timeStamp: 61, clientX: x + 128 + drift, clientY: y + 90});
}

function translation(toy) {
  return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
}

function settle(advance, pending) {
  for (let update = 0; update < 400 && pending(); update++) advance();
  assert.equal(pending(), 0);
}

test("a clock let go still on a wall hangs there with a hook's sound", () => {
  const records = new Map();
  const {clock, advance, pending} = clockWith(records);
  const page = room();
  const toy = page.placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(toy, clock);
  assert.deepEqual(page.shown(toy), ["HangingA 0"]);
  toy.listeners.pointerdown({...HAND, clientX: 248, clientY: 110});
  // The hand that takes a clock off the wall shows GrabbedA.
  assert.deepEqual(page.shown(toy), ["GrabbedA 0"]);
  toy.listeners.pointermove({...HAND, timeStamp: 31, clientX: 278, clientY: 130});
  toy.listeners.pointerup({...HAND, timeStamp: 61, clientX: 278, clientY: 130});
  assert.deepEqual(page.shown(toy), ["MountedA 0"]);
  assert.deepEqual(page.foley(), ["pickup", "hook", "drop"]);
  advance();
  assert.deepEqual(page.shown(toy), ["HangingA 0"]);
  // It keeps its place: nothing moves it.
  assert.equal(pending(), 0);
  assert.deepEqual(translation(toy), [150, 40]);
  assert.deepEqual(JSON.parse(records.get(KEY)).rect, [150, 40, 170, 60]);
  assert.equal(JSON.parse(records.get(KEY)).physical, false);
});

test("Clean Up Toyz leaves the Cuckoo Clock on the wall but puts away one that has fallen", () => {
  const {clock, advance, pending} = clockWith(new Map());
  const {scene, placed} = room(), toy = placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(toy, clock);
  const detail = {scene, count: 0};
  toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
  assert.equal(detail.count, 0);
  carry(toy, [20, 40]);
  settle(advance, pending);
  toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(toy.ownerSVGElement.getAttribute("display"), "none");
});

function clockForImport() {
  const {doc, placed} = room(), toy = placed("cuckoo-clock", [120, 20]);
  toy.dataset.toyModule = "Cuckoo Clock";
  bindNurseryToy(toy, clockWith(new Map()).clock);
  doc.querySelectorAll = selector => selector === "[data-toy-module]" ? [toy] : [];
  toy.querySelector = selector => toy.querySelectorAll(selector)[0] ?? null;
  return {doc, toy};
}

test("a restored clock on the floor keeps its resting pose and Clean Up Toyz can reach it", async () => {
  const {doc, toy} = clockForImport();
  // As in the stock clock, the last drop frame has the same size as RestingA.
  Object.assign(toy.querySelectorAll('[data-toy-frame="DroppedA"]').at(-1).attributes, {width: 22, height: 24});
  const file = roomFile("Family Room", roomRecord("Cuckoo Clock", [246, 231, 268, 255]));
  const {changes} = await roomToyPlan(doc, [file], new Map());
  const saved = JSON.parse(changes.get(KEY));
  assert.equal(saved.physical, true);
  assert.deepEqual(saved.rect, [234, 216, 256, 240]);
  const next = room(), restored = next.placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(restored, clockWith(changes).clock);
  assert.deepEqual(next.shown(restored), ["RestingA 0"]);
  assert.deepEqual(translation(restored), [234, 210]);
  const detail = {scene: next.scene, count: 0};
  restored.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(restored.ownerSVGElement.getAttribute("display"), "none");
});

test("a hanging clock, a point and an ambiguous clock rectangle keep the wall pose on restore", async () => {
  const {doc, toy} = clockForImport();
  Object.assign(toy.querySelector('[data-toy-frame="BirdA"]').attributes, {width: 22, height: 24});
  for (const box of [[120, 20, 140, 40], [130, 30, 130, 30], [119, 18, 141, 42]]) {
    const file = roomFile("Family Room", roomRecord("Cuckoo Clock", box));
    const {changes} = await roomToyPlan(doc, [file], new Map());
    const saved = JSON.parse(changes.get(KEY));
    assert.equal(saved.physical, undefined);
    assert.deepEqual(saved.rect, [120, 20, 140, 40]);
  }
});

test("a clock let go off the wall falls and rests on the floor, and a reload shows it there", () => {
  const records = new Map();
  const {clock, advance, pending} = clockWith(records);
  const page = room();
  const toy = page.placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(toy, clock);
  carry(toy, [20, 40]);
  assert.deepEqual(page.shown(toy), ["DroppedA 0"]);
  assert.deepEqual(page.foley(), ["pickup", "drop"]);
  settle(advance, pending);
  assert.deepEqual(page.shown(toy), ["RestingA 0"]);
  const [x, y] = translation(toy);
  assert.ok(y > 100, `the clock fell to ${y}`);
  const record = JSON.parse(records.get(KEY));
  assert.equal(record.physical, true);
  assert.deepEqual(record.rect, [x, y + 6, x + 22, y + 30]);
  // The prepared page shows HangingA at the first-fill place, and the record puts RestingA where the clock fell.
  const again = room().placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(again, clockWith(records).clock);
  assert.deepEqual(again.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name),
                   ["RestingA 0"]);
  assert.deepEqual(translation(again), [x, y]);
  // A record that does not fit the resting frame leaves the clock as prepared.
  records.set(KEY, JSON.stringify({rect: [x, y, x + 20, y + 20], physical: true}));
  const unfit = room().placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(unfit, clockWith(records).clock);
  assert.deepEqual(unfit.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name),
                   ["HangingA 0"]);
  assert.deepEqual(translation(unfit), [120, 20]);
});

test("a clock let go while it moves, or over a toy or the room's image of one, falls from the wall", () => {
  for (const [name, options, drift, other] of [["moving", {}, 2, null], ["one pixel", {}, 1, null],
                                                ["toy", {}, 0, [160, 50]], ["apart", {}, 0, [170, 50]],
                                                ["fixture", {blockers: "165,0,190,60"}, 0, null],
                                                ["fixture apart", {blockers: "170,0,190,60;0,0,150,240"}, 0, null]]) {
    const {clock, advance, pending} = clockWith(new Map());
    const page = room(options);
    const toy = page.placed("cuckoo-clock", [120, 20]);
    bindNurseryToy(toy, clock);
    if (other) bindNurseryToy(page.placed("train", other), clock);
    carry(toy, [150 - drift, 40], drift);
    const hangs = ["one pixel", "apart", "fixture apart"].includes(name);
    assert.equal(page.foley().includes("hook"), hangs, name);
    settle(advance, pending);
    assert.deepEqual(page.shown(toy), [hangs ? "HangingA 0" : "RestingA 0"], name);
    assert.equal(translation(toy)[1] === 40, hangs, name);
  }
});

test("a clock cannot hang over a visiting baby but the edges may meet", () => {
  for (const left of [169, 170]) {
    const {clock} = clockWith(new Map()), page = room();
    const toy = page.placed("cuckoo-clock", [120, 20]);
    page.scene.addEventListener("babyz-draw-order", ({detail}) => {
      if (detail.toyTargets) detail.babies = new Map([[{}, {rect: [0, 0, 50, 60]}], [{}, {rect: [left, 40, 210, 90]}]]);
    });
    bindNurseryToy(toy, clock);
    carry(toy, [150, 40]);
    assert.deepEqual(page.shown(toy), [left === 170 ? "MountedA 0" : "DroppedA 0"]);
    assert.equal(page.foley().includes("hook"), left === 170);
  }
});

test("a clock falls in a room without a wall, and the keyboard hangs one as the hand does", () => {
  const {clock, advance, pending} = clockWith(new Map());
  const bare = room();
  delete bare.scene.dataset.wall;
  const toy = bare.placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(toy, clock);
  carry(toy, [150, 40]);
  settle(advance, pending);
  assert.deepEqual(bare.shown(toy), ["RestingA 0"]);
  // Another visit, with no record of the first clock.
  const later = clockWith(new Map());
  const page = room();
  const hung = page.placed("cuckoo-clock", [120, 20]);
  bindNurseryToy(hung, later.clock);
  const key = {key: "Enter", preventDefault() {}};
  hung.listeners.keydown(key);
  assert.deepEqual(page.shown(hung), ["GrabbedA 0"]);
  hung.listeners.keydown(key);
  assert.deepEqual(page.foley(), ["pickup", "hook", "drop"]);
  later.advance();
  assert.deepEqual([page.shown(hung), translation(hung), later.pending()], [["HangingA 0"], [120, 20], 0]);
});

test("a clock from a closet shows MountedA in the hand", () => {
  const {clock} = clockWith(new Map());
  const page = room();
  bindNurseryToy(page.placed("cuckoo-clock", [100, 100], {hidden: true}), clock);
  const pointer = {...HAND, clientX: 148, clientY: 240, target: {closest: () => page.scene}};
  assert.equal(takeFromCloset(page.doc, {toy: "cuckoo-clock", pointer}, clock), true);
  const copy = page.doc.getElementById("family-room-cuckoo-clock-closet-1");
  assert.deepEqual(page.shown(copy), ["MountedA 0"]);
  assert.deepEqual(translation(copy), [20, 150]);
});

test("a clock from the chest hangs on the Nursery wall and keeps its original sounds on reload", () => {
  const records = new Map();
  function house() {
    const {clock, advance, pending} = clockWith(records, [15, 0]);
    const page = room(), nursery = room().scene;
    const rooms = createHouseTimers(clock);
    page.scene.babyzTimers = rooms.forScene(page.scene);
    nursery.babyzTimers = rooms.forScene(nursery);
    rooms.enter(page.scene);
    const toy = page.placed("cuckoo-clock", [120, 20]);
    // Only the destination has a wall on the left. The clock's sound bank belongs to the Family Room.
    page.scene.dataset.room = "Family Room";
    Object.assign(nursery.dataset, {room: "Nursery", wall: "0,0,90,100"});
    nursery.append = svg => { svg.querySelector().closest = () => nursery; };
    const familySounds = [], nurserySounds = [];
    for (const sound of ["hook", "tick", "cuckoo"]) {
      const type = "babyz-cuckoo-clock-" + sound;
      page.scene.addEventListener(type, () => familySounds.push(sound));
      nursery.addEventListener(type, () => nurserySounds.push(sound));
    }
    const picture = {};
    page.doc.getElementById = id => id === "babyz-chest" ? {dataset: {ready: ""}} :
      id === "chest-picture-cuckoo-clock" ? {firstElementChild: picture} : null;
    page.doc.querySelectorAll = sel => sel === "section.house-room"
      ? [{dataset: nursery.dataset, querySelector: () => nursery}] : [];
    page.scene.addEventListener("babyz-chest-drop", ({detail}) => {
      assert.equal(detail.frame, picture);
      detail.slot = 1;
    });
    bindCuckooClocks(page.doc);
    bindNurseryToy(toy, clock);
    return {page, toy, advance, pending, rooms, nursery, familySounds, nurserySounds};
  }
  const first = house();
  carry(first.toy, [75, 80]);
  assert.equal(first.toy.dataset.chestSlot, "1");
  for (let i = 0; i < 5; i++) first.advance();
  assert.deepEqual(first.familySounds, []);
  const pointer = {...HAND, pointerId: 2, clientX: 148, clientY: 120};
  first.rooms.enter(first.nursery);
  assert.equal(first.pending(), 0);
  const take = {scene: first.nursery, pointer};
  first.toy.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
  assert.equal(take.taken, true);
  first.toy.listeners.pointerup({...pointer, timeStamp: 61});
  first.advance();
  assert.deepEqual(first.page.shown(first.toy), ["HangingA 0"]);
  const saved = JSON.parse(records.get(KEY));
  assert.equal(saved.destination, "Nursery");
  assert.equal(saved.physical, false);
  assert.equal(saved.chest, undefined);
  assert.deepEqual(saved.rect, [20, 30, 40, 50]);
  for (const visit of [first, house()]) {
    assert.equal(visit.toy.closest(".scene"), visit.nursery);
    visit.rooms.enter(visit.page.scene);
    assert.equal(visit.pending(), 0);
    visit.rooms.enter(visit.nursery);
    assert.equal(visit.pending(), 1);
    assert.deepEqual(translation(visit.toy), [20, 30]);
    assert.deepEqual(visit.page.shown(visit.toy), ["HangingA 0"]);
    for (let i = 0; i < 5; i++) visit.advance();
    assert.deepEqual(visit.familySounds, visit === first ? ["hook", "cuckoo", "tick"] : ["cuckoo", "tick"]);
    assert.deepEqual(visit.nurserySounds, []);
  }
});

test("the clock's update runs on the toy the page binds, whichever module comes first", () => {
  for (const first of ["toy", "update"]) {
    const {clock, advance} = clockWith(new Map(), [15, 0]);
    const page = room();
    const toy = page.placed("cuckoo-clock", [120, 20]);
    if (first === "update") bindCuckooClocks(page.doc);
    bindNurseryToy(toy, clock);
    if (first === "toy") bindCuckooClocks(page.doc);
    // The hands follow the face of the frame the clock shows.
    assert.equal(toy.hands.attributes.d, handsPath([4, 8, 16, 18], 15, 0), first);
    for (let update = 0; update < 3; update++) advance();
    assert.deepEqual(page.shown(toy), ["BirdA 1"], first);
    assert.deepEqual(page.foley(), ["cuckoo"], first);
    assert.equal(toy.swing.filter(({attributes}) => !("display" in attributes)).length, 1, first);
    // The hand's grab drops the cuckoo's frames, and the pendulum goes.
    toy.listeners.pointerdown({...HAND, clientX: 248, clientY: 110});
    for (let update = 0; update < 3; update++) advance();
    assert.deepEqual(page.shown(toy), ["GrabbedA 0"], first);
    assert.equal(toy.swing.filter(({attributes}) => !("display" in attributes)).length, 0, first);
    assert.equal(toy.hands.attributes.d, handsPath([4, 8, 16, 18], 15, 0), first);
  }
});
