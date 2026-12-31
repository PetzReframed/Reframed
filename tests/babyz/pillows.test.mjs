// The Attic's White and Blue Pillow (web/babyz/intercom.mjs, babyz/toys.md#the-white-and-blue-pillow): a pillow sways
// in the hand through its grabbed frames again and again and lies down after a release, a toy let go gently over a
// pillow presses the last drawn pillow under it and stays in the room without asking the closet, a pillow pressed
// while its frames still come only sounds, and a pillow the closet gives grows into the hand and lies down after a
// release, which the original's closet pillow does not
// (babyz/bugs/original/a-pillow-from-the-closet-stays-on-its-hanging-frame.md).
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy, takeFromCloset} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
// The groups of every toy of these pages, each frame 36 pixels square at the toy's origin, fewer frames than the
// installed pillows hold.
const GROUPS = [["RestingA", 1], ["GrabbedA", 3], ["DroppedA", 2], ["TakeOutA", 2], ["UsedA", 2]];

function clockWith(storage, random = () => 0) {
  const timers = new Set();
  const clock = {
    Math: {random}, localStorage: storage, addEventListener() {},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  // One update: each timer due runs once.
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance};
}

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
          removeItem: key => records.delete(key)};
}

// An Attic 256 by 240 whose floor lies at 180 across its four 64-pixel columns, over quiet ground, with its toys in
// page order. An event a toy raises runs the toy's own listener and then the scene's. A closet, when the page has one,
// is asked about every toy let go gently and takes those whose draw point lies in (0, 0)-(64, 64).
function attic({closet = false} = {}) {
  const toys = [], sounds = [], asked = [], heard = {};
  const surface = {dataset: {floorCell: "64", roomFloors: "180,180,180,180", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const doc = {addEventListener() {}, getElementById: id => toys.find(toy => toy.id === id) ?? null};
  const scene = {
    dataset: {},
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      if (selector === ".closet-contents[data-keeps]") return closet ? {} : null;
      if (selector === '[data-toy-kind$="-pillow"]') {
        return toys.find(toy => toy.dataset.toyKind.endsWith("-pillow")) ?? null;
      }
      const [, kind] = /data-toy-kind="([\w-]+)"/.exec(selector) ?? [];
      return kind ? toys.find(toy => toy.dataset.toyKind === kind) ?? null : null;
    },
    querySelectorAll: selector => selector === ".movable-toy [role=button]" ? [...toys] : [],
  };
  heard["babyz-closet-drop"] = [event => {
    asked.push(event.detail.kind);
    const [x, y] = event.detail.point;
    if (x < 64 && y < 64) event.preventDefault();
  }];
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  function made(id, kind, transform) {
    const listeners = {};
    const frames = GROUPS.flatMap(([group, count]) => Array.from({length: count}, (_, index) => ({
      name: `${group} ${index}`,
      ...element({"data-toy-frame": group, x: "0", y: "0", width: "36", height: "36",
                  ...(group === "RestingA" ? {} : {display: "none"})}),
    })));
    const toy = {
      ...element({transform}), id, dataset: {toyKind: kind, room: "Attic"}, frames, listeners, ownerDocument: doc,
      closest: () => scene, setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) {
        sounds.push(event.type);
        listeners[event.type]?.(event);
        for (const fn of heard[event.type] ?? []) fn(event);
      },
      querySelectorAll(selector) {
        const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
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
        copy.frames.forEach((frame, index) => {
          for (const key of Object.keys(frame.attributes)) delete frame.attributes[key];
          Object.assign(frame.attributes, frames[index].attributes);
        });
        return copy.ownerSVGElement;
      },
      after(view) { toys.splice(toys.indexOf(toy) + 1, 0, view.querySelector()); },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    };
    return toy;
  }
  // A toy of the page at `transform`, hidden when it is the model of the closet's copies.
  function add(id, kind, transform, hidden = false) {
    const toy = made(id, kind, transform);
    if (hidden) toy.ownerSVGElement.setAttribute("display", "none");
    toys.push(toy);
    return toy;
  }
  const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  // The pickups and drops of the toys, which the page plays.
  const foley = () => sounds.filter(type => /^babyz-(white-pillow|blue-pillow|firetruck)-(pickup|drop)$/.test(type));
  return {doc, scene, add, shown, foley, asked};
}

// The hand, holding the toy by AlpoSprite's anchor (128, 90), moves it to `[x, y]` in one update and lets it go there
// in the next without moving, a gentle release.
function letGo(toy, [x, y]) {
  toy.listeners.pointermove({...HAND, timeStamp: 31, clientX: x + 128, clientY: y + 90});
  toy.listeners.pointerup({...HAND, timeStamp: 61, clientX: x + 128, clientY: y + 90});
}

// The hand takes the toy where it lies and lets it go gently with its origin at `at`.
function carry(toy, at) {
  const [left, top] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  toy.listeners.pointerdown({...HAND, clientX: left + 128, clientY: top + 90});
  letGo(toy, at);
}

test("a pillow sways in the hand through its grabbed frames again and again, and lies down after a release", () => {
  const records = new Map();
  const {clock, advance} = clockWith(keptIn(records));
  const page = attic();
  const white = page.add("attic-white-pillow", "white-pillow", "translate(20 150)");
  bindNurseryToy(white, clock);
  white.listeners.pointerdown({...HAND, clientX: 148, clientY: 240});
  // AlpoSprite's hold anchor, (128, 90), which the pillows keep.
  assert.equal(white.getAttribute("transform"), "translate(20 150)");
  const held = [page.shown(white)];
  for (let update = 0; update < 4; update++) {
    advance();
    held.push(page.shown(white));
  }
  // Its update pushes GrabbedA again in the update after the group's last frame.
  assert.deepEqual(held.flat(), ["GrabbedA 0", "GrabbedA 1", "GrabbedA 2", "GrabbedA 0", "GrabbedA 1"]);
  white.listeners.pointerup({...HAND, clientX: 148, clientY: 240});
  const released = [page.shown(white)];
  for (let update = 0; update < 3; update++) {
    advance();
    released.push(page.shown(white));
  }
  // ToySprite's release: DroppedA, one frame in each update, then RestingA, which stays.
  assert.deepEqual(released.flat(), ["DroppedA 0", "DroppedA 1", "RestingA 0", "RestingA 0"]);
  // Flavor 10's pickup and slow drop.
  assert.deepEqual(page.foley(), ["babyz-white-pillow-pickup", "babyz-white-pillow-drop"]);
  // Its InitToyExtraCode draws friction 30 to 34 and bounce 15 to 25, the lowest with this draw, and the Attic keeps
  // them with its place.
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toy:attic-white-pillow")),
                   {rect: [20, 150, 56, 186], friction: 30, elasticity: 15, adjectives: [35, 75, 90, 15]});
  const reopened = attic().add("attic-white-pillow", "white-pillow", "translate(0 0)");
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept pillow drew its physics again")).clock);
  assert.equal(reopened.getAttribute("transform"), "translate(20 150)");
});

test("a toy let go gently over a pillow presses the pillow down and stays in the room without asking the closet", () => {
  const {clock, advance} = clockWith(keptIn(new Map()));
  const page = attic({closet: true});
  const blue = page.add("attic-blue-pillow", "blue-pillow", "translate(100 154)");
  const white = page.add("attic-white-pillow", "white-pillow", "translate(20 150)");
  bindNurseryToy(blue, clock);
  bindNurseryToy(white, clock);
  // Let go at (110, 150)-(146, 186): below its middle, 168, it overlaps the blue pillow below a quarter of its height,
  // 163.
  carry(white, [110, 150]);
  assert.deepEqual(page.asked, []);
  assert.equal(white.ownerSVGElement.getAttribute("display"), null);
  const pressed = [page.shown(blue)];
  for (let update = 0; update < 3; update++) {
    advance();
    pressed.push(page.shown(blue));
  }
  assert.deepEqual(pressed.flat(), ["UsedA 0", "UsedA 1", "RestingA 0", "RestingA 0"]);
  // The pressed pillow's slow drop plays before the toy's own.
  assert.deepEqual(page.foley(),
                   ["babyz-white-pillow-pickup", "babyz-blue-pillow-drop", "babyz-white-pillow-drop"]);
});

test("a toy over a pillow's top quarter or with its upper half alone over it leaves the pillow and asks the closet", () => {
  for (const at of [[110, 124], [110, 175]]) {
    const {clock} = clockWith(keptIn(new Map()));
    const page = attic({closet: true});
    const blue = page.add("attic-blue-pillow", "blue-pillow", "translate(100 154)");
    const white = page.add("attic-white-pillow", "white-pillow", "translate(20 150)");
    bindNurseryToy(blue, clock);
    bindNurseryToy(white, clock);
    carry(white, at);
    assert.deepEqual([page.asked, page.shown(blue)], [["white-pillow"], ["RestingA 0"]], String(at));
    assert.deepEqual(page.foley(), ["babyz-white-pillow-pickup", "babyz-white-pillow-drop"], String(at));
  }
});

test("of the pillows under a toy the last drawn takes it, and one pressed again before its frames end only sounds", () => {
  const {clock, advance} = clockWith(keptIn(new Map()));
  const page = attic({closet: true});
  const blue = page.add("attic-blue-pillow", "blue-pillow", "translate(100 154)");
  const white = page.add("attic-white-pillow", "white-pillow", "translate(104 154)");
  const truck = page.add("attic-firetruck", "firetruck", "translate(20 150)");
  // The order the room draws them in decides, not the order the module binds them in.
  [blue, white, truck].forEach((toy, index) => { toy.ownerSVGElement.style = {zIndex: String(index + 9)}; });
  for (const toy of [white, truck, blue]) bindNurseryToy(toy, clock);
  carry(truck, [110, 150]);
  assert.deepEqual([page.shown(blue), page.shown(white)], [["RestingA 0"], ["UsedA 0"]]);
  // Pressed again while UsedA still shows, the pillow keeps its frames and plays its slow drop again.
  carry(truck, [110, 150]);
  assert.deepEqual(page.shown(white), ["UsedA 0"]);
  advance();
  assert.deepEqual(page.shown(white), ["UsedA 1"]);
  assert.deepEqual(page.foley().filter(type => type.includes("pillow")),
                   ["babyz-white-pillow-drop", "babyz-white-pillow-drop"]);
  assert.deepEqual(page.asked, []);
});

test("a pillow from the closet grows into the hand, sways, and lies down after a release", () => {
  const records = new Map();
  const {clock, advance} = clockWith(keptIn(records));
  const page = attic({closet: true});
  // The model of the closet's copies, hidden, as in the smaller layout, where the first fill places no pillow.
  const model = page.add("attic-white-pillow", "white-pillow", "translate(100 154)", true);
  bindNurseryToy(model, clock);
  const pointer = {...HAND, clientX: 148, clientY: 240, target: {closest: () => page.scene}};
  assert.equal(takeFromCloset(page.doc, {toy: "white-pillow", pointer}, clock), true);
  const copy = page.doc.getElementById("attic-white-pillow-closet-1");
  const held = [page.shown(copy)];
  for (let update = 0; update < 5; update++) {
    advance();
    held.push(page.shown(copy));
  }
  // TakeOutA, then GrabbedA, which its update pushes again.
  assert.deepEqual(held.flat(), ["TakeOutA 0", "TakeOutA 1", "GrabbedA 0", "GrabbedA 1", "GrabbedA 2", "GrabbedA 0"]);
  // Let go over the hidden model, which presses nothing, and away from the closet, which keeps it in the room.
  letGo(copy, [110, 150]);
  assert.deepEqual([page.asked, page.shown(model)], [["white-pillow"], ["RestingA 0"]]);
  const released = [page.shown(copy)];
  for (let update = 0; update < 2; update++) {
    advance();
    released.push(page.shown(copy));
  }
  assert.deepEqual(released.flat(), ["DroppedA 0", "DroppedA 1", "RestingA 0"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toys")), {away: [], copies: ["attic-white-pillow-closet-1"]});
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toy:attic-white-pillow-closet-1")),
                   {rect: [110, 150, 146, 186], friction: 30, elasticity: 15, adjectives: [35, 75, 90, 15]});
});
