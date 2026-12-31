// The Attic's Flowers (web/babyz/intercom.mjs, babyz/toys.md#the-flowers-and-the-butterflies): the closet gives the
// hand a new bowl, which draws as the original's constructors and initializer do and starts on the first frame of
// GrabbedA, the bowl sways through GrabbedA in the hand from the update of the grab on, a release and the baby's use
// leave it on the frame it shows, it falls without a rebound, the Attic keeps it where it rests, and a bowl let go
// gently over the closet goes back in.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy, takeFromCloset} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
// The bowl's element holds GrabbedA alone, each frame 36 pixels square at the toy's origin, fewer frames than the
// installed filmstrip holds.
const GRABBED = 3;
const ID = "attic-flowers-closet-1";
const KEY = "babyz:Attic:toy:" + ID;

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
  return {clock, advance, pending: () => timers.size};
}

// Math.random giving `values` in turn and then 0, which counts its draws in `drawn`.
function drawing(values) {
  const random = () => values[random.drawn++] ?? 0;
  random.drawn = 0;
  return random;
}

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
          removeItem: key => records.delete(key)};
}

// An Attic 256 by 240 whose floor lies at 180 across its four 64-pixel columns, over quiet ground, with its toys in
// page order. An event a toy raises runs the toy's own listener and then the scene's. The closet is asked about every
// toy let go gently and takes those whose draw point lies in (0, 0)-(64, 64).
function attic() {
  const toys = [], sounds = [], asked = [], heard = {}, told = {};
  const surface = {dataset: {floorCell: "64", roomFloors: "180,180,180,180", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const doc = {addEventListener(type, fn) { (told[type] ??= []).push(fn); },
               getElementById: id => toys.find(toy => toy.id === id) ?? null};
  const scene = {
    dataset: {},
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      if (selector === ".closet-contents[data-keeps]") return {};
      if (selector === '[data-toy-kind$="-pillow"]') return null;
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
  function made(id, transform) {
    const listeners = {};
    const frames = Array.from({length: GRABBED}, (_, index) => ({
      name: `GrabbedA ${index}`,
      ...element({"data-toy-frame": "GrabbedA", x: "0", y: "0", width: "36", height: "36",
                  ...(index ? {display: "none"} : {})}),
    }));
    const toy = {
      ...element({transform}), id, dataset: {toyKind: "flowers", room: "Attic", toySize: "100"}, frames, listeners,
      ownerDocument: doc, closest: () => scene, setPointerCapture() {},
      addEventListener(type, fn) { listeners[type] = fn; },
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
        const copy = made(id, toy.getAttribute("transform"));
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
  // The hidden model of the closet's copies: the Attic's closet carries the bowl, and the room shows none.
  function model() {
    const toy = made("attic-flowers", "translate(100 100)");
    toy.ownerSVGElement.setAttribute("display", "none");
    toys.push(toy);
    return toy;
  }
  // The closet's copy as a reload binds it again.
  function kept() {
    const toy = made(ID, "translate(0 0)");
    toys.push(toy);
    return toy;
  }
  const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  // The pickups, drops and contacts of the bowl, which the page plays.
  const foley = () => sounds.filter(type => /^babyz-flowers-(pickup|drop|contact)$/.test(type));
  // The baby's use of a toy, which the playback sends with the toy's id.
  const use = (toy, room) => (told["babyz-toy-used"] ?? []).forEach(fn => fn({detail: {toy: toy.id, room}}));
  return {doc, scene, model, kept, shown, foley, asked, use};
}

// The hand, holding the toy by AlpoSprite's anchor (128, 90), moves it to `[x, y]` in one update and lets it go there
// in the next without moving, a gentle release.
function letGo(toy, [x, y], time = 31) {
  toy.listeners.pointermove({...HAND, timeStamp: time, clientX: x + 128, clientY: y + 90});
  toy.listeners.pointerup({...HAND, timeStamp: time + 30, clientX: x + 128, clientY: y + 90});
}

function translation(toy) {
  return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
}

// The closet gives the hand a copy of the bowl's model.
function fromCloset(page, clock) {
  const pointer = {...HAND, clientX: 148, clientY: 240, target: {closest: () => page.scene}};
  assert.equal(takeFromCloset(page.doc, {toy: "flowers", pointer}, clock), true);
  return page.doc.getElementById(ID);
}

// The frames a toy shows now and after each of `updates` updates.
function showing(page, toy, advance, updates) {
  const seen = [page.shown(toy)];
  for (let update = 0; update < updates; update++) {
    advance();
    seen.push(page.shown(toy));
  }
  return seen.flat();
}

test("the closet's bowl draws as the original's constructors and initializer do and sways through GrabbedA", () => {
  // floor(12 / 32768 * 32768) >> 2 is 3, so only the fifth draw gives the friction 33.
  const random = drawing([0, 0, 0, 0, 12 / 32768]);
  const {clock, advance} = clockWith(keptIn(new Map()), random);
  const page = attic();
  bindNurseryToy(page.model(), clock);
  // The model draws nothing.
  assert.equal(random.drawn, 0);
  const copy = fromCloset(page, clock);
  // The constructors' three draws, then adjective 9's and the friction's.
  assert.equal(random.drawn, 5);
  // AlpoSprite's hold anchor, (128, 90).
  assert.equal(copy.getAttribute("transform"), "translate(20 150)");
  // A new bowl shows the first frame of GrabbedA. Its rest and its grab push nothing, and its update pushes GrabbedA
  // in each update that finds no frame to come, the update of the grab first.
  assert.deepEqual(showing(page, copy, advance, 4),
                   ["GrabbedA 0", "GrabbedA 1", "GrabbedA 2", "GrabbedA 0", "GrabbedA 1"]);
  assert.deepEqual(page.foley(), ["babyz-flowers-pickup"]);
  // Let go on the floor away from the closet, the bowl keeps the frame the hand left it on.
  letGo(copy, [110, 150]);
  assert.deepEqual(page.asked, ["flowers"]);
  assert.deepEqual(showing(page, copy, advance, 3), ["GrabbedA 1", "GrabbedA 1", "GrabbedA 1", "GrabbedA 1"]);
  assert.deepEqual(page.foley(), ["babyz-flowers-pickup", "babyz-flowers-drop"]);
  // The Attic keeps its place, its friction and the bounce it never set, and the copy among its toys.
  assert.deepEqual(JSON.parse(clock.localStorage.getItem(KEY)),
                   {rect: [110, 150, 146, 186], friction: 33, elasticity: -1});
  assert.deepEqual(JSON.parse(clock.localStorage.getItem("babyz:Attic:toys")), {away: [], copies: [ID]});
  // A reload brings it back there on the first frame of GrabbedA, and a kept bowl draws nothing.
  const again = attic();
  again.model();
  const reloaded = again.kept();
  bindNurseryToy(reloaded, clockWith(clock.localStorage, () => assert.fail("a kept bowl drew again")).clock);
  assert.equal(reloaded.getAttribute("transform"), "translate(110 150)");
  assert.deepEqual(again.shown(reloaded), ["GrabbedA 0"]);
});

test("a bowl let go in the air falls without a rebound, sounds on the floor and rests there", () => {
  const records = new Map();
  const {clock, advance, pending} = clockWith(keptIn(records));
  const page = attic();
  bindNurseryToy(page.model(), clock);
  const copy = fromCloset(page, clock);
  advance();
  letGo(copy, [110, 40]);
  // It never moves up: with no bounce adjective it keeps none of its speed at the floor.
  const heights = [translation(copy)[1]];
  for (let update = 0; update < 100 && pending(); update++) {
    advance();
    heights.push(translation(copy)[1]);
  }
  assert.equal(pending(), 0);
  assert.deepEqual(heights, [...heights].sort((a, b) => a - b));
  const [x, y] = translation(copy);
  assert.equal(x, 110);
  assert.ok(y + 36 >= 180 && y + 36 <= 240, String(y));
  assert.deepEqual(page.shown(copy), ["GrabbedA 1"]);
  assert.ok(page.foley().includes("babyz-flowers-contact"));
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [x, y, x + 36, y + 36], friction: 30, elasticity: -1});
});

test("the chest carries a closet copy of Flowers to the Back Yard and a reload keeps it there", () => {
  const records = new Map(), {clock, advance} = clockWith(keptIn(records));
  function house() {
    const page = attic(), {doc, scene} = page, yard = attic().scene;
    scene.dataset.room = "Attic";
    yard.dataset.room = "Back Yard";
    yard.append = svg => { svg.parentElement = yard; };
    scene.removeEventListener = () => {};
    const sounds = [];
    scene.dispatchEvent = event => sounds.push(event.type);
    const find = doc.getElementById, picture = {firstElementChild: {}};
    doc.getElementById = id => id === "babyz-chest" ? {} : id === "chest-picture-flowers" ? picture : find(id);
    doc.querySelectorAll = selector => selector === "section.house-room"
      ? [{dataset: yard.dataset, querySelector: () => yard}] : scene.querySelectorAll(".movable-toy [role=button]");
    scene.addEventListener("babyz-chest-drop", ({detail}) => {
      assert.equal(detail.frame, picture.firstElementChild);
      if (detail.point[0] < 100) detail.slot = 1;
    });
    return {page, yard, sounds};
  }
  const {page, yard, sounds} = house();
  bindNurseryToy(page.model(), clock);
  const bowl = fromCloset(page, clock);
  letGo(bowl, [70, 130]);
  assert.equal(bowl.ownerSVGElement.getAttribute("display"), "none");
  assert.equal(JSON.parse(records.get(KEY)).chest, 1);
  const take = {scene: yard, pointer: {...HAND, timeStamp: 91, clientX: 238, clientY: 240}};
  bowl.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
  assert.equal(take.taken, true);
  assert.equal(bowl.ownerSVGElement.parentElement, yard);
  assert.equal(bowl.ownerSVGElement.getAttribute("display"), null);
  assert.equal(yard.dataset.heldToy, ID);
  assert.deepEqual(showing(page, bowl, advance, 1), ["GrabbedA 0", "GrabbedA 1"]);
  letGo(bowl, [110, 150], 121);
  assert.deepEqual(sounds, ["babyz-flowers-pickup", "babyz-flowers-drop"]);
  assert.equal(JSON.parse(records.get(KEY)).destination, "Back Yard");
  const next = house(), kept = next.page.kept();
  bindNurseryToy(kept, clockWith(keptIn(records)).clock);
  assert.equal(kept.ownerSVGElement.parentElement, next.yard);
  assert.deepEqual(translation(kept), [110, 150]);
});

test("a bowl lifted again starts GrabbedA over, the baby's use only sounds, the closet takes it", () => {
  const records = new Map();
  const {clock, advance} = clockWith(keptIn(records));
  const page = attic();
  bindNurseryToy(page.model(), clock);
  const copy = fromCloset(page, clock);
  advance();
  advance();
  letGo(copy, [110, 150]);
  assert.deepEqual(page.shown(copy), ["GrabbedA 2"]);
  // The grab drops the frames to come and pushes nothing, and the update of the grab pushes GrabbedA.
  copy.listeners.pointerdown({...HAND, timeStamp: 91, clientX: 238, clientY: 240});
  assert.deepEqual(showing(page, copy, advance, 1), ["GrabbedA 0", "GrabbedA 1"]);
  letGo(copy, [110, 150], 121);
  // Sprite_Bowl::SetUsed shows nothing and plays the slow drop, also for a use in the room.
  page.use(copy, true);
  assert.deepEqual(showing(page, copy, advance, 2), ["GrabbedA 1", "GrabbedA 1", "GrabbedA 1"]);
  assert.deepEqual(page.foley(), ["babyz-flowers-pickup", "babyz-flowers-drop", "babyz-flowers-pickup",
                                  "babyz-flowers-drop", "babyz-flowers-drop"]);
  // Let go gently with its draw point in the closet's rectangle, it goes back with its record.
  copy.listeners.pointerdown({...HAND, timeStamp: 211, clientX: 238, clientY: 240});
  letGo(copy, [0, 0], 241);
  assert.deepEqual(page.asked, ["flowers", "flowers", "flowers"]);
  assert.equal(page.doc.getElementById(ID), null);
  assert.equal(records.has(KEY), false);
  assert.equal(records.has("babyz:Attic:toys"), false);
});
