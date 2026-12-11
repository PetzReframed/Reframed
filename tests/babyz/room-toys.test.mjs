// The movable toys of the rooms beside the Nursery (web/babyz/intercom.mjs, babyz/toys.md): the Playroom's Rubber Star
// Ball and Firetruck, the Family Room's Train and Plane, the Clothes Closet's Rubber Ducky and the Kitchen's Sponge
// and Rag keep their places under their room's name, the Rag scrubs the baby it overlaps in the hand, a toy put back
// in a closet and a closet's copy stay so after a reload, a
// copy of a hidden model shows while the model stays hidden, a copy starts at rest whatever frame its model shows, and a
// page that holds the module once per room binds each toy once.
import assert from "node:assert/strict";
import test from "node:test";
import {bindMovableToys, bindNurseryToy, takeFromCloset} from "../../web/babyz/intercom.mjs";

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

test("the Family Room's Train and Plane hang from their own (300, 300) and keep the friction and bounce they draw", () => {
  for (const kind of ["train", "plane"]) {
    const records = new Map(), sounds = [];
    const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
    const toy = ballToy("family-room-" + kind, {toyKind: kind, room: "Family Room"}, sounds);
    bindNurseryToy(toy, clock);
    toy.pointerdown({...HAND, clientX: 400, clientY: 400});
    // Their GetHoldMagic answers (300, 300), as the Drum's does, where the Firetruck keeps ToySprite's (128, 90).
    assert.equal(toy.transform, "translate(100 100)");
    toy.pointerup({...HAND, clientX: 400, clientY: 400});
    advance();
    pagehide();
    // Without a foley of their own the page plays flavor 8's pickup and slow drop for these events.
    assert.deepEqual(sounds, [`babyz-${kind}-pickup`, `babyz-${kind}-drop`]);
    // InitToyExtraCode draws friction 60 to 64 and bounce 50 to 60, the lowest with this draw.
    assert.deepEqual(JSON.parse(records.get(`babyz:Family Room:toy:family-room-${kind}`)),
                     {rect: [100, 100, 136, 136], friction: 60, elasticity: 50});
  }
});

test("the Clothes Closet's Rubber Ducky hangs from (300, 300) and keeps the friction and bounce it draws", () => {
  const records = new Map(), sounds = [];
  // (rand() >> 2) gives 8183: 3 of 5 and 10 of 11, the Ducky's highest bounce.
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0.999);
  const ducky = ballToy("clothes-closet-ducky", {toyKind: "ducky", room: "Clothes Closet"}, sounds);
  bindNurseryToy(ducky, clock);
  ducky.pointerdown({...HAND, clientX: 400, clientY: 400});
  // Its own GetHoldMagic answers (300, 300) (babyz/toys.md#the-rubber-ducky).
  assert.equal(ducky.transform, "translate(100 100)");
  ducky.pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  // The page answers each of these events with one of the Ducky's five squeaks.
  assert.deepEqual(sounds, ["babyz-ducky-pickup", "babyz-ducky-drop"]);
  // InitToyExtraCode draws friction 28 to 32 and bounce 15 to 25, as the Firetruck's does.
  assert.deepEqual(JSON.parse(records.get("babyz:Clothes Closet:toy:clothes-closet-ducky")),
                   {rect: [100, 100, 136, 136], friction: 31, elasticity: 25});
  const reopened = ballToy("clothes-closet-ducky", {toyKind: "ducky", room: "Clothes Closet"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept Ducky drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(100 100)");
});

test("the Kitchen's Sponge from the food closet hangs from (300, 300) and keeps the friction and bounce it draws", () => {
  const records = new Map(), sounds = [];
  // (rand() >> 2) gives 8183: 3 of 5 and 10 of 11, the Sponge's highest bounce.
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0.999);
  const sponge = ballToy("kitchen-sponge-closet-1", {toyKind: "sponge", room: "Kitchen"}, sounds);
  bindNurseryToy(sponge, clock);
  sponge.pointerdown({...HAND, clientX: 400, clientY: 400});
  // Its own GetHoldMagic answers (300, 300) (babyz/toys.md#the-sponge).
  assert.equal(sponge.transform, "translate(100 100)");
  sponge.pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  // The page answers a pickup and a slow drop with one of the Sponge's five drops.
  assert.deepEqual(sounds, ["babyz-sponge-pickup", "babyz-sponge-drop"]);
  // InitToyExtraCode draws friction 80 to 84 and bounce 10 to 20.
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toy:kitchen-sponge-closet-1")),
                   {rect: [100, 100, 136, 136], friction: 83, elasticity: 20});
  const reopened = ballToy("kitchen-sponge-closet-1", {toyKind: "sponge", room: "Kitchen"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept Sponge drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(100 100)");
});

// A Rag from the Kitchen's food closet with one frame of RestingA, GrabbedA and DroppedA and three of Scrubbing, each 36
// pixels square, in a room whose baby shows a frame with one ball of radius 20 at (200, 100): the baby's draw rectangle,
// its balls plus 5 pixels, is (175, 75)-(225, 125).
function kitchenRag(sounds) {
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  const pose = element({href: "#entry-reference-3", transform: "translate(200 100)"});
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelectorAll: () => [],
                 querySelector: s => s === "[data-room-floors]" ? surface : s === "#room-entry-pose" ? pose : null};
  const babyFrame = {dataset: {hitBalls: "[[0,0,0,20]]"}};
  const groups = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Scrubbing", 3]];
  const frames = groups.flatMap(([group, count]) => Array.from({length: count}, (_, index) => ({
    name: group + " " + index,
    ...element({"data-toy-frame": group, x: "0", y: "0", width: "36", height: "36",
                ...(group === "RestingA" ? {} : {display: "none"})})})));
  const listeners = {};
  const rag = {
    ...element({transform: "translate(0 0)"}), id: "kitchen-rag-closet-1", dataset: {toyKind: "rag", room: "Kitchen"},
    listeners, ownerDocument: {addEventListener() {}, getElementById: id => id === "entry-reference-3" ? babyFrame : null},
    closest: () => scene, setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent(event) { sounds.push(event.type); },
    querySelectorAll(selector) {
      const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
      return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
    },
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
  };
  const shown = () => frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  return {rag, pose, shown};
}

test("the Kitchen's Rag scrubs the baby it overlaps in the hand, once each time its Scrubbing frames end", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const {rag, pose, shown} = kitchenRag(sounds);
  bindNurseryToy(rag, clock);
  // A new Rag draws its size, 10 to 20, which the offer test reads (babyz/toys.md#the-rag).
  assert.equal(rag.dataset.toySize, "10");
  // The hand holds it by (300, 300), the Sponge's anchor. Its drawn rectangle (100, 100)-(136, 136) lies left of the
  // baby, so its update scrubs nothing.
  rag.listeners.pointerdown({...HAND, clientX: 400, clientY: 400});
  assert.deepEqual([rag.attributes.transform, shown()], ["translate(100 100)", ["GrabbedA 0"]]);
  advance();
  assert.deepEqual(sounds, ["babyz-rag-pickup"]);
  // Over the baby, (190, 100)-(226, 136) overlaps the baby's rectangle less 5, (180, 80)-(220, 120): the update pushes
  // Scrubbing and plays a wipe, and its frames show in the next three updates. The update that shows the last tests
  // again and scrubs again.
  rag.listeners.pointermove({...HAND, clientX: 490, clientY: 400});
  advance();
  assert.deepEqual([sounds.length, shown()], [2, ["GrabbedA 0"]]);
  advance();
  advance();
  assert.deepEqual([sounds.length, shown()], [2, ["Scrubbing 1"]]);
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown()], ["babyz-rag-scrub", 3, ["Scrubbing 2"]]);
  // With its left edge on the rectangle's right edge, (220, 100)-(256, 136), the Rag ends its frames and keeps the
  // last.
  rag.listeners.pointermove({...HAND, clientX: 520, clientY: 400});
  for (let update = 0; update < 4; update++) advance();
  assert.deepEqual([sounds.length, shown()], [3, ["Scrubbing 2"]]);
  // A baby out of sight is scrubbed by nothing, and one in sight again is.
  rag.listeners.pointermove({...HAND, clientX: 490, clientY: 400});
  pose.setAttribute("display", "none");
  advance();
  assert.equal(sounds.length, 3);
  pose.removeAttribute("display");
  advance();
  assert.equal(sounds.length, 4);
  // A slow release, in a later 30 ms tick than the last move, ends the scrubbing: the Rag shows its dropped and
  // resting frames, and keeps its place, its size and the friction 80 to 84 and bounce 10 to 20 it draws.
  rag.listeners.pointerup({...HAND, timeStamp: 1000, clientX: 490, clientY: 400});
  advance();
  advance();
  pagehide();
  assert.deepEqual(sounds, ["pickup", "scrub", "scrub", "scrub", "drop"].map(event => "babyz-rag-" + event));
  assert.deepEqual(shown(), ["RestingA 0"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toy:kitchen-rag-closet-1")),
                   {rect: [190, 100, 226, 136], friction: 80, elasticity: 10, size: 10});
});

test("a plush plays its own recordings now and then, and keeps quiet as long as the recording asks", () => {
  // Slot 0 keeps the Dogz Plush quiet for 65 updates and the Catz Plush for 50.
  for (const [kind, quiet] of [["dogz-plush", 65], ["catz-plush", 50]]) {
    const records = new Map(), sounds = [];
    // Each value gives (rand() >> 2) the value named: friction 0 of 5 and bounce 10 of 11, then the plays below.
    const draws = [0, 10, 19, 0, 0, 20, 5, 5].map(value => value * 4 / 32768);
    let now = 1000;
    const {clock, advance, pagehide} = clockWith(keptIn(records), () => draws.shift());
    clock.performance = {now: () => now};
    const toy = ballToy("playroom-" + kind, {toyKind: kind, room: "Playroom"}, sounds);
    bindNurseryToy(toy, clock);
    // A pickup within the 20 percent chance plays slot 0, whose count keeps the plush quiet for that many updates of
    // 30 ms.
    toy.pointerdown({...HAND, clientX: 216, clientY: 244});
    // ToySprite's hold anchor, (128, 90).
    assert.equal(toy.transform, "translate(88 154)");
    now += quiet * 30 - 1;
    // A slow drop inside the chance but before the count is spent plays only flavor 10's drop.
    toy.pointerup({...HAND, clientX: 216, clientY: 244});
    advance();
    now += 1;
    // Outside the chance a pickup plays nothing of its own, and the next slow drop plays slot 5.
    toy.pointerdown({...HAND, clientX: 216, clientY: 244});
    toy.pointerup({...HAND, clientX: 216, clientY: 244});
    advance();
    pagehide();
    assert.deepEqual(sounds, ["own0", "pickup", "drop", "pickup", "own5", "drop"].map(event => `babyz-${kind}-${event}`));
    assert.equal(draws.length, 0);
    // InitToyExtraCode draws friction 28 to 32 and bounce 25 to 35.
    assert.deepEqual(JSON.parse(records.get(`babyz:Playroom:toy:playroom-${kind}`)),
                     {rect: [88, 154, 124, 190], friction: 28, elasticity: 35});
  }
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

test("a gentle release over a closet that keeps the toy puts it back, and a copy goes with its place", () => {
  for (const id of ["playroom-firetruck", "playroom-firetruck-closet-1"]) {
    const records = new Map([["babyz:Playroom:toy:" + id, JSON.stringify({rect: [0, 0, 36, 36], friction: 28,
                                                                          elasticity: 15})]]);
    const store = {...keptIn(records), removeItem: key => records.delete(key)};
    const sounds = [], asked = [];
    const {clock, advance, pagehide} = clockWith(store, () => 0);
    const truck = ballToy(id, {toyKind: "firetruck", room: "Playroom"}, sounds);
    // The room holds a closet that keeps toys, and this one takes the toy: it cancels the toy's question.
    const scene = truck.closest(), floors = scene.querySelector("[data-room-floors]");
    scene.querySelector = s => s === "[data-room-floors]" ? floors : s === ".closet-contents[data-keeps]" ? {} : null;
    truck.dispatchEvent = event => {
      sounds.push(event.type);
      if (event.type !== "babyz-closet-drop") return;
      asked.push([event.detail.kind, event.detail.point, event.detail.scene === scene]);
      event.preventDefault();
    };
    const view = truck.ownerSVGElement;
    view.setAttribute = (key, value) => { view[key] = value; };
    view.remove = () => { view.removed = true; };
    bindNurseryToy(truck, clock);
    truck.pointerdown({...HAND, clientX: 216, clientY: 244});
    truck.pointerup({...HAND, clientX: 216, clientY: 244});
    advance();
    pagehide();
    // The closet takes the draw point, the middle of the drawn rectangle (88, 154)-(124, 190), and the toy plays its
    // slow drop. It keeps no place: the room's own toy is hidden and a copy goes with its record.
    assert.deepEqual(asked, [["firetruck", [106, 172], true]]);
    assert.deepEqual(sounds, ["babyz-firetruck-pickup", "babyz-closet-drop", "babyz-firetruck-drop"]);
    if (id === "playroom-firetruck") {
      assert.deepEqual([view.display, view.removed, records.get("babyz:Playroom:toy:" + id)],
                       ["none", undefined, JSON.stringify({rect: [0, 0, 36, 36], friction: 28, elasticity: 15})]);
    } else assert.deepEqual([view.display, view.removed, records.size], [undefined, true, 0]);
  }
});

// A Playroom page whose document lists its toys in page order, the room's own toy of `kind` first. A toy's view clones
// it as the browser clones the toy's svg, and puts the clone after itself or leaves the page.
function playroomPage(kind = "firetruck") {
  const toys = [];
  const doc = {
    documentElement: {dataset: {}},
    addEventListener() {},
    getElementById: id => toys.find(toy => toy.id === id) ?? null,
    querySelectorAll: selector => selector.endsWith(":not([data-bound])")
      ? toys.filter(toy => !("bound" in toy.dataset)) : [...toys],
  };
  function viewed(toy) {
    toy.removeAttribute = key => { delete toy[key]; };
    Object.assign(toy.ownerSVGElement, {
      querySelector: () => toy,
      setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      cloneNode() {
        const {bound, ...dataset} = toy.dataset;
        return viewed(ballToy(toy.id, dataset)).ownerSVGElement;
      },
      after(view) { toys.splice(toys.indexOf(toy) + 1, 0, view.querySelector()); },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    });
    return toy;
  }
  const own = viewed(ballToy("playroom-" + kind, {toyKind: kind, room: "Playroom"}));
  toys.push(own);
  return {doc, own, toys};
}

test("a closet's toy that the first fill does not place is copied from a hidden model, which stays hidden", () => {
  const records = new Map();
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  // The preparer gives the Playroom a hidden Train as the model of the closet's copies.
  const first = playroomPage("train");
  first.own.ownerSVGElement.display = "none";
  bindMovableToys(first.doc, clock);
  const pointer = {...HAND, clientX: 400, clientY: 400, target: {closest: () => ({querySelector: () => first.own})}};
  assert.equal(takeFromCloset(first.doc, {toy: "train", pointer}, clock), true);
  const copy = first.doc.getElementById("playroom-train-closet-1");
  copy.pointerdown({...HAND, clientX: 400, clientY: 400});
  // The copy shows and the hand holds it by (300, 300). The model stays hidden.
  assert.deepEqual([copy.ownerSVGElement.display, first.own.ownerSVGElement.display, copy.transform],
                   [undefined, "none", "translate(100 100)"]);
  copy.pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: [], copies: ["playroom-train-closet-1"]});
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-train-closet-1")),
                   {rect: [100, 100, 136, 136], friction: 60, elasticity: 50});
  // After a reload the copy comes back after the hidden model, at its place.
  const second = playroomPage("train");
  second.own.ownerSVGElement.display = "none";
  bindMovableToys(second.doc, clockWith(store, () => 0).clock);
  assert.deepEqual(second.toys.map(toy => [toy.id, toy.ownerSVGElement.display, toy.transform]),
                   [["playroom-train", "none", undefined], ["playroom-train-closet-1", undefined, "translate(100 100)"]]);
});

// The toy goes back in the room's closet at a gentle release: the room holds a closet that keeps toys, and it takes
// this one.
function putBack(toy, clock, advance) {
  const scene = toy.closest(), floors = scene.querySelector("[data-room-floors]");
  scene.querySelector = s => s === "[data-room-floors]" ? floors : s === ".closet-contents[data-keeps]" ? {} : null;
  toy.dispatchEvent = event => { if (event.type === "babyz-closet-drop") event.preventDefault(); };
  toy.pointerdown({...HAND, clientX: 216, clientY: 244});
  toy.pointerup({...HAND, clientX: 216, clientY: 244});
  advance();
}

test("a reload keeps a closet's copy where it was left and a toy put back in the closet", () => {
  const records = new Map();
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  const first = playroomPage();
  bindMovableToys(first.doc, clock);
  // The closet's slot copies the room's Firetruck, which the hand carries and lets go of.
  const pointer = {...HAND, target: {closest: () => ({querySelector: () => first.own})}};
  assert.equal(takeFromCloset(first.doc, {toy: "firetruck", pointer}, clock), true);
  const copy = first.doc.getElementById("playroom-firetruck-closet-1");
  copy.pointerdown({...HAND, clientX: 216, clientY: 244});
  copy.pointerup({...HAND, clientX: 200, clientY: 230});
  advance();
  pagehide();
  putBack(first.own, clock, advance);
  assert.equal(first.own.ownerSVGElement.display, "none");
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")),
                   {away: ["playroom-firetruck"], copies: ["playroom-firetruck-closet-1"]});
  const kept = JSON.parse(records.get("babyz:Playroom:toy:playroom-firetruck-closet-1")).rect;

  // After a reload the room's own Firetruck stays in the closet, and the copy comes back after it at its place.
  const second = playroomPage();
  const reload = clockWith(store, () => 0);
  bindMovableToys(second.doc, reload.clock);
  assert.equal(second.own.ownerSVGElement.display, "none");
  assert.deepEqual(second.toys.map(toy => toy.id), ["playroom-firetruck", "playroom-firetruck-closet-1"]);
  const restored = second.toys[1];
  assert.deepEqual([restored.transform, restored.ownerSVGElement.display, restored.dataset.room],
                   [`translate(${kept[0]} ${kept[1]})`, undefined, "Playroom"]);
  // Put back, the copy leaves the room and its record.
  putBack(restored, reload.clock, reload.advance);
  assert.deepEqual(second.toys.map(toy => toy.id), ["playroom-firetruck"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: ["playroom-firetruck"], copies: []});
  assert.equal(records.has("babyz:Playroom:toy:playroom-firetruck-closet-1"), false);
});

// A Playroom page holding the room's own toy of `kind` at (100, 154) on the floor, with `frames` as [name, attributes],
// each 36 pixels square, and only the frames that `shows` names shown, as the preparer gives them. The toy's svg clones
// it as the browser clones it, with its dataset, its attributes and every frame's attributes, and puts the clone after
// itself. `shown` names the frames of a toy that are not hidden.
function framedPlayroom(kind, frames, shows) {
  const toys = [];
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null,
                 querySelectorAll: () => []};
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  const frame = (name, attributes) => ({...element(attributes), name});
  function view(id, dataset, attributes, frames) {
    const listeners = {};
    const toy = {
      ...element(attributes), id, dataset, frames, listeners, ownerDocument: {addEventListener() {}},
      closest: () => scene, setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) { listeners[event.type]?.(event); },
      // The frames that carry the attribute, with the value given if any.
      querySelectorAll(selector) {
        const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
      },
    };
    toy.ownerSVGElement = {
      ...element({}), viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
      createSVGPoint: () => ({matrixTransform() { return this; }}), querySelector: () => toy,
      cloneNode: () => view(toy.id, {...dataset}, {...attributes},
                            frames.map(({name, attributes}) => frame(name, {...attributes}))).ownerSVGElement,
      after(other) { toys.splice(toys.indexOf(toy) + 1, 0, other.querySelector()); },
    };
    return toy;
  }
  const own = view("playroom-" + kind, {toyKind: kind, room: "Playroom"}, {transform: "translate(100 154)"},
                   frames.map(([name, attributes]) => frame(name, {x: "0", y: "0", width: "36", height: "36",
                                                                  ...attributes,
                                                                  ...(name === shows ? {} : {display: "none"})})));
  toys.push(own);
  const doc = {getElementById: id => toys.find(toy => toy.id === id) ?? null};
  const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  return {doc, own, shown};
}

// The closet's slot copies the room's toy into the hand at (400, 400).
function takeCopy({doc, own}, clock) {
  const pointer = {...HAND, clientX: 400, clientY: 400, target: {closest: () => ({querySelector: () => own})}};
  assert.equal(takeFromCloset(doc, {toy: own.dataset.toyKind, pointer}, clock), true);
  return doc.getElementById(own.id + "-closet-1");
}

const toyGroups = (...groups) => groups.flatMap(([group, count]) =>
  Array.from({length: count}, (_, index) => [group + " " + index, {"data-toy-frame": group}]));

test("a toy from the closet shows only its own frames, whatever frame the room's toy was left on", () => {
  // A gentle drop on the floor leaves the room's ball on DroppedA, and a beat leaves the Drum on its last Beats frame.
  const used = Array.from("ABCDEFGH", letter => ["Used" + letter, 1]);
  for (const [kind, frames, play, left] of [
    ["star-ball", toyGroups(["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ...used), own => {
      own.listeners.pointerdown({...HAND, clientX: 228, clientY: 244});
      own.listeners.pointerup({...HAND, clientX: 228, clientY: 244});
    }, ["DroppedA 0"]],
    // A press on the Drum's head, the top of its draw rectangle (100, 154)-(136, 190), beats it without a lift.
    ["drum", toyGroups(["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Beats", 2]), (own, advance) => {
      own.listeners.pointerdown({...HAND, clientX: 110, clientY: 160});
      advance();
    }, ["Beats 1"]],
  ]) {
    const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
    const page = framedPlayroom(kind, frames, "RestingA 0");
    bindNurseryToy(page.own, clock);
    play(page.own, advance);
    assert.deepEqual(page.shown(page.own), left, kind);
    // The copy in the hand shows its grabbed frame alone, as a toy picked up from its rest does.
    const copy = takeCopy(page, clock);
    assert.deepEqual([page.shown(copy), page.shown(page.own)], [["GrabbedA 0"], left], kind);
  }
});

test("a Rattle from the closet starts at the resting roll the page prepared, not at the roll the room's Rattle shows", () => {
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const turns = Array.from({length: 256}, (_, index) => index - 128).map(roll =>
    [roll, {"data-toy-frame": "Turn", "data-roll": String(roll), "data-hold": "0,0"}]);
  const page = framedPlayroom("rattle", turns, -64);
  bindNurseryToy(page.own, clock);
  // Enter lifts the room's Rattle, which swings in the next update, and Enter puts it down still turning.
  const enter = {key: "Enter", repeat: false, preventDefault() {}};
  page.own.listeners.keydown(enter);
  advance();
  page.own.listeners.keydown(enter);
  assert.deepEqual(page.shown(page.own), [-63]);
  // The grab keeps the copy's roll: the resting roll of -64 that the page prepared.
  const copy = takeCopy(page, clock);
  assert.deepEqual([page.shown(copy), page.shown(page.own)], [[-64], [-63]]);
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
