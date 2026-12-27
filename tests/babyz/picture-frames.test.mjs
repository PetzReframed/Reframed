// The Attic's Yellow, Red and Blue Picture Frame (web/babyz/intercom.mjs,
// babyz/toys.md#the-yellow-red-and-blue-picture-frame): a frame the closet gives the hand shows its mounting frames
// once and keeps the last, a release shows the dropped and resting frames and lets the frame fall, the Attic keeps its
// place and the physics its module draws, a frame lifted again shows its grabbed frame, and a frame let go gently over
// the closet goes back in with its record.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy, putPhotoInFrame, takeFromCloset} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
// The groups the frames' elements hold, each frame 36 pixels square at the toy's origin, fewer mounting frames than the
// installed filmstrips hold.
const GROUPS = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["MountedA", 3], ["HangingA", 1]];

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

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
          removeItem: key => records.delete(key)};
}

// An Attic 256 by 240 whose floor lies at 180 across its four 64-pixel columns, over quiet ground, with its toys in
// page order. An event a toy raises runs the toy's own listener and then the scene's. The closet is asked about every
// toy let go gently and takes those whose draw point lies in (0, 0)-(64, 64).
function attic() {
  const toys = [], sounds = [], asked = [], heard = {};
  const surface = {dataset: {floorCell: "64", roomFloors: "180,180,180,180", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const doc = {addEventListener() {}, getElementById: id => toys.find(toy => toy.id === id) ?? null};
  const scene = {
    dataset: {},
    dispatchEvent(event) { for (const fn of heard[event.type] ?? []) fn(event); },
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    removeEventListener(type, fn) { heard[type] = heard[type].filter(listener => listener !== fn); },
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
  function made(id, kind, transform) {
    const listeners = {};
    const frames = GROUPS.flatMap(([group, count]) => Array.from({length: count}, (_, index) => ({
      name: `${group} ${index}`,
      ...element({"data-toy-frame": group, x: "0", y: "0", width: "36", height: "36",
                  ...(group === "RestingA" ? {} : {display: "none"})}),
    })));
    const toy = {
      ...element({transform}), id, dataset: {toyKind: kind, room: "Attic", wallFrame: ""}, frames, listeners, ownerDocument: doc,
      querySelector: () => null, append(image) { this.inset = image; },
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
  // The hidden model of the closet's copies: the Attic's closet carries the frames, and the room shows none of them.
  function model(kind) {
    const toy = made(`attic-${kind}`, kind, "translate(100 100)");
    toy.ownerSVGElement.setAttribute("display", "none");
    toys.push(toy);
    return toy;
  }
  const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  // The pickups, drops and contacts of the frames, which the page plays.
  const foley = () => sounds.filter(type => /^babyz-\w+-picture-frame-(pickup|drop|contact)$/.test(type));
  return {doc, scene, model, shown, foley, asked, sounds};
}

// The hand, holding the toy by AlpoSprite's anchor (128, 90), moves it to `[x, y]` in one update and lets it go there
// in the next without moving, a gentle release.
function letGo(toy, [x, y]) {
  toy.listeners.pointermove({...HAND, timeStamp: 73, clientX: x + 128, clientY: y + 90});
  toy.listeners.pointerup({...HAND, timeStamp: 145, clientX: x + 128, clientY: y + 90});
}

function translation(toy) {
  return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
}

// The closet gives the hand a copy of the frame's model.
function fromCloset(page, kind, clock) {
  const pointer = {...HAND, clientX: 148, clientY: 240, target: {closest: () => page.scene}};
  assert.equal(takeFromCloset(page.doc, {toy: kind, pointer}, clock), true);
  return page.doc.getElementById(`attic-${kind}-closet-1`);
}

// A 36-pixel Red Picture Frame with the six-pixel shift between GrabbedA and HangingA. The inset follows
// the frame through each step of MountedA. The wall stops at 80, so the bottom of the grab can reach 73.
function nurseryFrame(records, blockers = "") {
  const page = attic();
  page.scene.dataset.wall = "70,0,230,80";
  page.scene.dataset.wallBlockers = blockers;
  const toy = page.model("red-picture-frame");
  toy.id = "red-picture-frame-19";
  toy.dataset = {room: "Nursery", toyKind: "red-picture-frame", wallFrame: "", placement: "100,100,136,136,30,20"};
  toy.ownerSVGElement.removeAttribute("display");
  const inset = {};
  toy.querySelector = selector => selector === "[data-picture-inset]" ? {
    setAttribute(key, value) { inset[key] = value; },
  } : null;
  const rest = toy.frames[0];
  rest.setAttribute("display", "none");
  toy.frames.at(-1).removeAttribute("display");
  toy.frames.forEach((frame, index) => {
    const y = [0, 0, 0, 0, 3, 6, 6][index];
    frame.setAttribute("y", String(y));
    frame.setAttribute("data-inset", `4,${y + 5},28,26`);
  });
  const {clock, advance, pending} = clockWith(keptIn(records));
  bindNurseryToy(toy, clock);
  function drop(y, dx = 0) {
    toy.listeners.pointerdown({...HAND, clientX: 110, clientY: 116});
    toy.listeners.pointermove({...HAND, timeStamp: 73, clientX: 238 - dx, clientY: y + 90});
    toy.listeners.pointerup({...HAND, timeStamp: 145, clientX: 238, clientY: y + 90});
  }
  return {...page, toy, drop, advance, pending, inset,
    read: () => JSON.parse(records.get("babyz:Nursery:toy:" + toy.id + ":" + toy.dataset.placement))};
}

test("a Nursery picture mounts on the wall, carries its inset and reloads where the hand left it", () => {
  const records = new Map();
  const {toy, shown, drop, inset, read, advance, pending, sounds} = nurseryFrame(records);
  assert.deepEqual(shown(toy), ["HangingA 0"]);
  assert.deepEqual(inset, {x: "4", y: "11"});
  drop(37, 1);
  assert.deepEqual(shown(toy), ["MountedA 0"]);
  assert.deepEqual(inset, {x: "4", y: "5"});
  assert.ok(sounds.includes("babyz-red-picture-frame-hook"));
  advance();
  assert.equal(inset.y, "8");
  advance();
  advance();
  assert.equal(pending(), 0);
  assert.deepEqual(shown(toy), ["HangingA 0"]);
  assert.equal(inset.y, "11");
  assert.equal(read().physical, false);
  assert.deepEqual(read().rect, [110, 43, 146, 79]);
  const next = nurseryFrame(records);
  assert.deepEqual(next.shown(next.toy), ["HangingA 0"]);
  assert.deepEqual(translation(next.toy), [110, 37]);
});

test("Clean Up Toyz takes a loose picture frame and keeps one mounted on the wall", () => {
  const {scene, toy, drop, advance, pending} = nurseryFrame(new Map());
  const detail = {scene, count: 0};
  toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
  assert.equal(detail.count, 0);
  drop(38);
  toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
  assert.equal(detail.count, 1);
  advance();
  assert.equal(pending(), 0);
  assert.equal(toy.ownerSVGElement.getAttribute("display"), "none");
});

test("the seven pixels below a picture frame must also clear a visiting baby", () => {
  for (const top of [79, 80]) {
    const {scene, toy, drop, shown} = nurseryFrame(new Map());
    scene.addEventListener("babyz-draw-order", ({detail}) => {
      if (detail.toyTargets) detail.babies = new Map([[{}, {rect: [0, 0, 50, 60]}], [{}, {rect: [110, top, 150, 125]}]]);
    });
    drop(37);
    assert.deepEqual(shown(toy), [top === 80 ? "MountedA 0" : "DroppedA 0"]);
  }
});

test("a frame needs seven pixels of clear wall below it and a speed of at most one to hang", () => {
  for (const [y, speed, blockers] of [[38, 0, ""], [37, 2, ""], [37, 0, "110,79,120,100"]]) {
    const records = new Map();
    const {toy, shown, drop, read, advance, pending, sounds} = nurseryFrame(records, blockers);
    drop(y, speed);
    assert.deepEqual(shown(toy), ["DroppedA 0"]);
    assert.ok(!sounds.includes("babyz-red-picture-frame-hook"));
    for (let i = 0; pending() && i < 100; i++) advance();
    assert.equal(pending(), 0);
    assert.deepEqual(shown(toy), ["RestingA 0"]);
    assert.equal(read().physical, true);
    assert.ok(read().rect[3] >= 180);
    const next = nurseryFrame(records);
    assert.deepEqual(next.shown(next.toy), ["RestingA 0"]);
    assert.deepEqual(translation(next.toy), read().rect.slice(0, 2));
    assert.equal(next.inset.y, "5");
  }
});

function framesWithPictures(kind) {
  const page = attic(), model = page.model(kind), pickers = new Map(), gallery = [];
  for (const pose of model.frames) {
    pose.setAttribute("data-inset", pose.name === "GrabbedA 0" ? "4,1,28,26" : "4,5,28,26");
  }
  page.doc.createElementNS = () => ({
    getAttribute(key) { return this[key] ?? null; },
    setAttribute(key, value) { this[key] = String(value); },
    removeAttribute(key) { delete this[key]; },
    remove() { this.removed = true; },
  });
  page.doc.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-picture-frame") pickers.set(detail.frame.id, detail);
    if (type === "babyz-frame-inset") gallery.push(detail);
  };
  return {...page, pickers, gallery, model};
}

test("two frames of the same color keep separate pictures on pickup, reload and return to the closet", () => {
  const records = new Map(), {clock, advance} = clockWith(keptIn(records));
  const kind = "blue-picture-frame", page = framesWithPictures(kind);
  bindNurseryToy(page.model, clock);
  assert.equal(page.pickers.size, 0); // The hidden model never gets a picture.
  const images = ["data:image/png;base64,one", "data:image/png;base64,two"];
  for (const [i, image] of images.entries()) {
    fromCloset(page, kind, clock);
    const id = `attic-${kind}-closet-${i + 1}`;
    const {frame, width, height, picture, show} = page.pickers.get(id);
    assert.deepEqual([width, height, picture], [28, 26, null]);
    letGo(frame, [110 + i * 50, 150]);
    advance();
    advance();
    show(image, false);
    assert.equal(frame.inset.href, image);
    assert.equal(frame.inset.y, "5");
  }
  const [first, second] = [...page.pickers.values()].map(item => item.frame);
  const key = toy => "babyz:Attic:toy:" + toy.id;
  assert.equal(JSON.parse(records.get(key(first))).picture, images[0]);
  assert.equal(JSON.parse(records.get(key(second))).picture, images[1]);
  first.listeners.pointerdown({...HAND, timeStamp: 217, clientX: 238, clientY: 240});
  assert.equal(first.inset.y, "1");
  first.listeners.pointermove({...HAND, timeStamp: 290, clientX: 128, clientY: 90});
  first.listeners.pointerup({...HAND, timeStamp: 362, clientX: 128, clientY: 90});
  assert.equal(records.has(key(first)), false);
  const again = framesWithPictures(kind);
  again.model.id = second.id;
  again.model.ownerSVGElement.removeAttribute("display");
  bindNurseryToy(again.model, clock);
  const restored = again.pickers.get(second.id);
  assert.equal(restored.picture, images[1]);
  restored.show(restored.picture, true);
  assert.equal(again.model.inset.href, images[1]);
  assert.deepEqual(translation(again.model), [160, 150]);
  restored.show(images[0], false);
  assert.equal(JSON.parse(records.get(key(second))).picture, images[0]);
});

test("replacing a camera picture detaches its pending gallery draw and saves only the new inset", () => {
  const records = new Map(), {clock} = clockWith(keptIn(records));
  const {model, gallery, pickers} = framesWithPictures("red-picture-frame");
  model.id = "attic-camera-frame-closet-1";
  model.ownerSVGElement.removeAttribute("display");
  bindNurseryToy(model, clock);
  const photo = {key: "babyz0.jxl", id: "c".repeat(64)};
  model.dispatchEvent(new CustomEvent("babyz-camera-drop", {detail: photo}));
  assert.equal(gallery[0].image, model.inset);
  const picture = "data:image/png;base64,replacement";
  const released = [];
  model.ownerDocument.defaultView = {URL: {revokeObjectURL: url => released.push(url)}};
  model.inset.setAttribute("href", "blob:gallery");
  pickers.get(model.id).show(picture, false);
  assert.deepEqual(released, ["blob:gallery"]);
  assert.ok(gallery[0].image.removed);
  gallery[0].image.setAttribute("href", "late");
  assert.equal(model.inset.href, picture);
  const saved = JSON.parse(records.get("babyz:Attic:toy:" + model.id));
  assert.equal(saved.picture, picture);
  assert.equal(saved.photo, undefined);
  assert.deepEqual(saved.rect, [110, 204, 146, 240]);
});

function atticWithCamera() {
  const page = attic();
  const model = page.model("red-picture-frame");
  const photo = {key: "babyz0.jxl", id: "a".repeat(64)};
  const detail = {scene: page.scene, photo};
  const template = {content: {querySelector: () => model}, after: view => model.ownerSVGElement.after(view)};
  model.id = "attic-camera-frame";
  page.scene.querySelector = ((original) => selector => selector === "template[data-camera-frame]"
    ? template : original(selector))(page.scene.querySelector);
  return {page, detail, photo};
}

test("a frame can stay for the visit when the browser cannot keep its room list or its photo reference", () => {
  for (const refused of ["all", "membership", "position"]) {
    const records = new Map(), storage = keptIn(records);
    const {page, detail} = atticWithCamera();
    storage.setItem = (key, value) => {
      if (key.endsWith(":toys") === (refused === "membership")) throw new Error("Full storage");
      records.set(key, value);
    };
    const {clock} = clockWith(refused === "all" ? undefined : storage);
    assert.ok(putPhotoInFrame(page.doc, detail, clock));
    assert.equal(detail.saved, false);
    assert.ok(page.doc.getElementById("attic-camera-frame-closet-1"));
    assert.equal(records.size, refused === "all" ? 0 : 1);
  }
});

test("an old house page cannot add a frame over freshly restored rooms", () => {
  const records = new Map(), {clock} = clockWith(keptIn(records)), {page, detail} = atticWithCamera();
  const find = page.doc.getElementById;
  page.doc.getElementById = id => id === "babyz-storage" ? {dataset: {roomsRestored: "true"}} : find(id);
  assert.equal(putPhotoInFrame(page.doc, detail, clock), false);
  assert.equal(find("attic-camera-frame-closet-1"), null);
  assert.equal(records.size, 0);
});

test("the camera puts a separate Red Picture Frame at the middle horizon plus 50 and keeps the photo on pickup", () => {
  const records = new Map(), {clock, advance} = clockWith(keptIn(records)), {page, detail, photo} = atticWithCamera();
  assert.ok(putPhotoInFrame(page.doc, detail, clock));
  assert.equal(detail.saved, true);
  const copy = page.doc.getElementById("attic-camera-frame-closet-1");
  const key = "babyz:Attic:toy:" + copy.id;
  assert.deepEqual(JSON.parse(records.get(key)).photo, photo);
  // The 36-pixel frame centred at (128, 230) is clipped inside the 240-pixel room.
  assert.deepEqual(JSON.parse(records.get(key)).rect, [110, 204, 146, 240]);
  copy.listeners.pointerdown({...HAND, clientX: 128, clientY: 222});
  letGo(copy, [80, 150]);
  advance();
  advance();
  assert.deepEqual(JSON.parse(records.get(key)).rect, [80, 150, 116, 186]);
  assert.deepEqual(JSON.parse(records.get(key)).photo, photo);
  assert.ok(putPhotoInFrame(page.doc, {...detail, photo: {...photo, key: "babyz1.jxl"}}, clock));
  assert.ok(page.doc.getElementById("attic-camera-frame-closet-2"));
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toys")).copies, [copy.id, "attic-camera-frame-closet-2"]);
});

test("the Blue Picture Frame just fits the Back Yard wall after a chest trip and a reload", () => {
  // GrabbedA is 122 by 90. The seven pixels beneath it use the rest of this 97-pixel wall.
  const kind = "blue-picture-frame", id = "attic-blue-picture-frame-closet-1", key = "babyz:Attic:toy:" + id;
  const stored = JSON.stringify({rect: [0, 0, 122, 90], physical: true, chest: 1});
  function house(records, blockers = "") {
    const page = framesWithPictures(kind), toy = page.model, yard = attic().scene;
    const {clock, advance} = clockWith(keptIn(records));
    page.scene.dataset.room = "Attic";
    Object.assign(yard.dataset, {room: "Back Yard", wall: "355,176,533,273;534,227,834,298;927,181,1023,302",
                                 wallBlockers: blockers});
    yard.append = svg => { svg.querySelector().closest = () => yard; };
    page.doc.getElementById = name => name === "babyz-chest" ? {} :
      name === "chest-picture-" + kind ? {firstElementChild: {}} : null;
    page.doc.querySelectorAll = selector => selector === "section.house-room"
      ? [{dataset: yard.dataset, querySelector: () => yard}] : [];
    toy.id = id;
    toy.ownerSVGElement.removeAttribute("display");
    Object.assign(toy.ownerSVGElement.viewBox.baseVal, {width: 1024, height: 768});
    for (const frame of toy.frames) {
      frame.setAttribute("width", "122");
      frame.setAttribute("height", "90");
    }
    bindNurseryToy(toy, clock);
    return {...page, toy, yard, advance};
  }
  for (const [top, blockers, hangs] of [[176, "", true], [177, "", false], [176, "355,272,360,280", false]]) {
    const records = new Map([[key, stored]]);
    const page = house(records, blockers);
    assert.equal(page.toy.dataset.chestSlot, "1");
    const take = {scene: page.yard, pointer: {...HAND, clientX: 480, clientY: 260}};
    page.toy.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
    assert.equal(take.taken, true);
    letGo(page.toy, [355, top]);
    assert.deepEqual(page.shown(page.toy), [hangs ? "MountedA 0" : "DroppedA 0"]);
    if (!hangs) continue;
    for (let i = 0; i < 3; i++) page.advance();
    assert.equal(JSON.parse(records.get(key)).destination, "Back Yard");
    for (const visit of [page, house(records)]) {
      assert.equal(visit.toy.closest(".scene"), visit.yard);
      assert.deepEqual(visit.shown(visit.toy), ["HangingA 0"]);
      assert.deepEqual(translation(visit.toy), [355, 176]);
    }
  }
});

test("a camera frame can hang, reload with its photo and fall again when dropped off the wall", () => {
  const records = new Map(), {clock, advance} = clockWith(keptIn(records));
  const photo = {key: "babyz0.jxl", id: "c".repeat(64)};
  const frame = () => {
    const page = attic(), toy = page.model("red-picture-frame");
    toy.id = "attic-camera-frame-closet-1";
    toy.ownerSVGElement.removeAttribute("display");
    page.scene.dataset.wall = "70,0,230,80";
    for (const frame of toy.frames) frame.setAttribute("data-inset", "4,5,28,26");
    const photos = [];
    page.doc.createElementNS = () => ({setAttribute() {}});
    page.doc.dispatchEvent = event => {
      if (event.type === "babyz-frame-inset") photos.push(event.detail.photo);
    };
    toy.append = () => {};
    bindNurseryToy(toy, clock);
    return {...page, toy, photos};
  };
  const first = frame(), key = "babyz:Attic:toy:" + first.toy.id;
  first.toy.dispatchEvent(new CustomEvent("babyz-camera-drop", {detail: photo}));
  assert.deepEqual(first.photos, [photo]);
  assert.equal(JSON.parse(records.get(key)).physical, true);
  first.toy.listeners.pointerdown({...HAND, clientX: 128, clientY: 222});
  letGo(first.toy, [110, 37]);
  for (let i = 0; i < 4; i++) advance();
  assert.equal(JSON.parse(records.get(key)).physical, false);
  assert.deepEqual(first.shown(first.toy), ["HangingA 0"]);
  const next = frame();
  assert.deepEqual(next.photos, [photo]);
  assert.deepEqual(next.shown(next.toy), ["HangingA 0"]);
  assert.deepEqual(translation(next.toy), [110, 37]);
  next.toy.listeners.pointerdown({...HAND, clientX: 128, clientY: 48});
  letGo(next.toy, [110, 160]);
  advance();
  const dropped = JSON.parse(records.get(key));
  assert.equal(dropped.physical, true);
  assert.deepEqual(dropped.photo, photo);
  // Existing snapshots predate the Physical field on copies.
  delete dropped.physical;
  records.set(key, JSON.stringify(dropped));
  const old = frame();
  assert.deepEqual(old.shown(old.toy), ["RestingA 0"]);
  assert.deepEqual(old.photos, [photo]);
});

test("a picture frame from the closet shows its mounting frames once in the hand and keeps the last", () => {
  const records = new Map();
  const {clock, advance} = clockWith(keptIn(records));
  const page = attic();
  bindNurseryToy(page.model("yellow-picture-frame"), clock);
  const copy = fromCloset(page, "yellow-picture-frame", clock);
  const held = [page.shown(copy)];
  for (let update = 0; update < 4; update++) {
    advance();
    held.push(page.shown(copy));
  }
  // A new frame is not physical, so the closet's copy shows MountedA in place of GrabbedA, and keeps its last frame.
  assert.deepEqual(held.flat(), ["MountedA 0", "MountedA 1", "MountedA 2", "MountedA 2", "MountedA 2"]);
  // AlpoSprite's hold anchor, (128, 90).
  assert.equal(copy.getAttribute("transform"), "translate(20 150)");
  // Let go on the floor, away from the closet: the Attic has no wall region, so the frame takes ToySprite's release.
  letGo(copy, [110, 150]);
  assert.deepEqual(page.asked, ["yellow-picture-frame"]);
  const released = [page.shown(copy)];
  for (let update = 0; update < 2; update++) {
    advance();
    released.push(page.shown(copy));
  }
  assert.deepEqual(released.flat(), ["DroppedA 0", "RestingA 0", "RestingA 0"]);
  // Flavor 12's pickup and slow drop.
  assert.deepEqual(page.foley(), ["babyz-yellow-picture-frame-pickup", "babyz-yellow-picture-frame-drop"]);
  // Its InitToyExtraCode draws friction 28 to 32 and bounce 15 to 25, the lowest with this draw, and the Attic keeps
  // them with its place, and the copy among its toys.
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toy:attic-yellow-picture-frame-closet-1")),
                   {rect: [110, 150, 146, 186], friction: 28, elasticity: 15, physical: true});
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toys")),
                   {away: [], copies: ["attic-yellow-picture-frame-closet-1"]});
});

test("a picture frame let go in the air falls, sounds on the floor and rests there", () => {
  const records = new Map();
  // The highest draws: floor(0.9936 * 32768) >> 2 is 8139, 4 more than a multiple of 5 and 10 more than one of 11.
  const {clock, advance, pending} = clockWith(keptIn(records), () => 0.9936);
  const page = attic();
  bindNurseryToy(page.model("red-picture-frame"), clock);
  const copy = fromCloset(page, "red-picture-frame", clock);
  letGo(copy, [110, 40]);
  // It falls as ToySprite's toys do, faster in each update and toward the front of the room.
  advance();
  assert.equal(copy.getAttribute("transform"), "translate(110 48)");
  advance();
  assert.equal(copy.getAttribute("transform"), "translate(110 63)");
  for (let update = 0; update < 100 && pending(); update++) advance();
  assert.equal(pending(), 0);
  const [x, y] = translation(copy);
  // It rests with its bottom at the floor's horizon, 180, or in front of it.
  assert.equal(x, 110);
  assert.ok(y + 36 >= 180 && y + 36 <= 240, String(y));
  assert.deepEqual(page.shown(copy), ["RestingA 0"]);
  assert.deepEqual(page.foley().slice(0, 2), ["babyz-red-picture-frame-pickup", "babyz-red-picture-frame-drop"]);
  assert.ok(page.foley().includes("babyz-red-picture-frame-contact"));
  assert.deepEqual(JSON.parse(records.get("babyz:Attic:toy:attic-red-picture-frame-closet-1")),
                   {rect: [x, y, x + 36, y + 36], friction: 32, elasticity: 25, physical: true});
});

test("a picture frame lifted again shows its grabbed frame and goes back in the closet over it", () => {
  const records = new Map();
  const {clock, advance} = clockWith(keptIn(records));
  const page = attic();
  bindNurseryToy(page.model("blue-picture-frame"), clock);
  const copy = fromCloset(page, "blue-picture-frame", clock);
  letGo(copy, [110, 150]);
  advance();
  advance();
  copy.listeners.pointerdown({...HAND, timeStamp: 217, clientX: 238, clientY: 240});
  // A frame that has been let go is physical, and ToySprite's grab shows GrabbedA.
  assert.deepEqual(page.shown(copy), ["GrabbedA 0"]);
  // Let go gently with its draw point in the closet's rectangle.
  copy.listeners.pointermove({...HAND, timeStamp: 290, clientX: 128, clientY: 90});
  copy.listeners.pointerup({...HAND, timeStamp: 362, clientX: 128, clientY: 90});
  assert.deepEqual(page.asked, ["blue-picture-frame", "blue-picture-frame"]);
  assert.equal(page.doc.getElementById("attic-blue-picture-frame-closet-1"), null);
  assert.equal(records.has("babyz:Attic:toy:attic-blue-picture-frame-closet-1"), false);
  assert.equal(records.has("babyz:Attic:toys"), false);
});
