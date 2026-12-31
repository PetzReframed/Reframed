import assert from "node:assert/strict";
import test from "node:test";
import {restoreRoomToys} from "../../web/babyz/backup.mjs";
import {roomFile, roomRecord} from "./room-placements-fixture.mjs";
import {memoryStorage} from "./kept-baby-fixture.mjs";
import {createHouseTimers} from "../../web/babyz/house-travel.mjs";
import {bindToyMotion} from "../../web/babyz/intercom.mjs";
import {bindSpoon} from "../../web/babyz/spoon.mjs";
import {bindCompressor, bindKitchenFridge, gentle, inside} from "../../web/babyz/kitchen-fridge.mjs";

test("rectangles take their left and top edges, and a release is gentle below 30", () => {
  for (const [point, expected] of [[[10, 20], true], [[29, 39], true], [[30, 25], false], [[15, 40], false],
                                   [[9, 25], false], [[15, 19], false]]) {
    assert.equal(inside([10, 20, 30, 40], point), expected, String(point));
  }
  // A move of exactly 30 is not below 30.
  assert.equal(gentle([18, 23], [0, 0]), true);
  assert.equal(gentle([18, 24], [0, 0]), false);
  assert.equal(gentle([0, 30], [0, 1]), true);
});

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {tagName: tag.toUpperCase(), id, dataset: {...dataset}, attributes: {...attributes}, children,
                         parent: null, listeners: {}, hidden: false});
    for (const child of children) child.parent = this;
  }
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  dispatchEvent(event) {
    for (let node = this; node; node = event.bubbles ? node.parent : null) {
      for (const listener of node.listeners[event.type] ?? []) listener(event);
    }
    return true;
  }
  append(child) {
    if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1);
    child.parent = this;
    this.children.push(child);
  }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(selector) {
    return selector.split(",").some(part => {
      const data = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(part.trim());
      if (data) {
        const key = data[1].replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
        return key in this.dataset && (data[2] === undefined || this.dataset[key] === data[2]);
      }
      if (part.trim().startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(part.trim().slice(1));
      return this.tagName === part.trim().toUpperCase();
    });
  }
  querySelectorAll(selector) { return this.descendants().filter(node => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node; node = node.parent) if (node.matches(selector)) return node;
    return null;
  }
  setPointerCapture(pointerId) { this.captured = pointerId; }
}

const image = (dataset, [x, y, width, height], display) =>
  new FakeNode("image", {dataset, attributes: {x, y, width, height, ...(display ? {display} : {})}});

const dripImage = "data:image/png;base64,iVBORw0KGgo=";
const stainImage = n => "./assets/" + n.toString(16).padStart(64, "0") + ".png";

// An authored refrigerator: the door's rectangle (10, 20)-(80, 120), six slots in two rows, a bottle in slot 0 and a
// jar in slot 2 that a slot of the first row shows in its away frame 1 and of the second in frame 2. localStorage is
// the browser's storage the page keeps its foods in, if any. `materials` gives the room the rows of materials of its
// surface map, which the real page has and with which a toy rebounds and rolls. `words` are the random words a food
// draws its friction and bounce from.
function kitchen(localStorage = undefined, {materials, words, placement, freezer = false, stains = false, savedStains,
                                           house = false, destinations = [], drip = dripImage} = {}) {
  const places = [[1, -100, -40], [1, -85, -40], [1, -70, -40], [2, -100, 0], [2, -85, 0], [2, -70, 0]];
  if (freezer) places.push([0, -30, 0], [0, 0, 0], [0, 30, 0]);
  const awayZero = image({awayFrame: "0"}, [170, 45, 10, 10], "none");
  const awayOne = image({awayFrame: "1"}, [170, 60, 10, 10]), awayTwo = image({awayFrame: "2"}, [170, 90, 12, 10], "none");
  const jarStored = new FakeNode("g", {dataset: {stored: "banana-food-jar", slot: "2", food: "banana-food-jar",
                                             places: JSON.stringify(places)},
                                   attributes: {transform: "translate(-70 -40)"}, children: [awayZero, awayOne, awayTwo]});
  const bottleStored = new FakeNode("g", {dataset: {stored: "milk-bottle", slot: "0"}, attributes: {transform: "translate(1 2)"}});
  const contents = new FakeNode("g", {dataset: {fridgeShown: "open"}, attributes: {display: "none"},
                                  children: [bottleStored, jarStored]});
  const fridge = new FakeNode("svg", {id: "kitchen-fridge", dataset: {
    open: "false", container: "10,20,80,120", opening: "28,20,80,120", closing: "10,20,20,120;70,20,80,120",
    slots: "30,30,45,60;46,30,60,60;61,30,75,60;30,70,45,100;46,70,60,100;61,70,75,100"}, children: [contents]});
  const topShelf = new FakeNode("g", {dataset: {freezerShown: "open"}, attributes: {display: "none"}});
  if (freezer) {
    fridge.append(topShelf);
    Object.assign(fridge.dataset, {freezerOpen: "false", freezerContainer: "100,0,240,90",
      freezerOpening: "128,0,240,90", freezerClosing: "100,0,120,90;220,0,240,90",
      freezerSlots: "130,20,160,80;160,20,190,80;190,20,220,80"});
  }
  fridge.viewBox = {baseVal: {width: destinations.length ? 1024 : 400, height: stains ? 768 : 300}};
  fridge.getScreenCTM = () => ({inverse: () => ({})});
  fridge.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  const shut = new FakeNode("img", {dataset: {fridgeShown: "shut"}});
  const opened = new FakeNode("img", {dataset: {fridgeShown: "open"}});
  opened.hidden = true;
  const magnets = new FakeNode("img", {dataset: {fridgeShown: "shut"}});
  // The floor lies at y 200 under every column.
  const pose = new FakeNode("use", {id: "room-entry-pose", dataset: {
    roomFloors: "200,200,200,200", floorCell: "100", ...(materials ? {roomMaterials: materials} : {})}});
  // The jar's frames in its own coordinates: two grabbed, two dropped and the resting frame (267, 289)-(310, 337).
  const frames = [image({foodFrame: "grabbed"}, [267, 276, 43, 48], "none"), image({foodFrame: "grabbed"}, [266, 276, 43, 48], "none"),
                  image({foodFrame: "dropped"}, [267, 276, 43, 48], "none"), image({foodFrame: "dropped"}, [266, 281, 43, 48], "none"),
                  image({foodFrame: "resting"}, [267, 289, 43, 48], "none")];
  const hit = new FakeNode("rect", {attributes: {x: "267", y: "289", width: "43", height: "48"}});
  const jar = new FakeNode("g", {id: "banana-food-jar", dataset: {holdMagic: "300,300", flavor: "0", foodKind: "banana-food-jar"},
                             attributes: {display: "none", transform: "translate(0 0)"}, children: [hit, ...frames]});
  const carried = new FakeNode("svg", {attributes: {class: "movable-toy"}, children: [jar]});
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [shut, opened, fridge, magnets, pose, carried]});
  const doc = new FakeNode("document", {children: [scene]});
  doc.getElementById = id => doc.descendants().find(node => node.id === id) ?? null;
  if (stains) {
    const pictures = new FakeNode("script", {id: "food-stain-frames"});
    const groups = Array.from({length: 11}, (_, n) => [[0, 0, 12, 8, stainImage(n)]]);
    groups[0].unshift([0, 0, 12, 4, drip]);
    pictures.textContent = JSON.stringify({184: groups});
    scene.append(pictures);
    const layer = id => Object.assign(new FakeNode("svg", {id, attributes: {class: "food-stains"}}), {viewBox: fridge.viewBox});
    scene.dataset.room = "Kitchen";
    if (savedStains) scene.dataset.savedStains = JSON.stringify(savedStains);
    scene.append(layer("kitchen-stains"));
    if (destinations.length) doc.append(new FakeNode("svg", {id: "babyz-chest"}));
    for (const room of destinations) {
      const other = new FakeNode("div", {attributes: {class: "scene"}, dataset: {room},
        children: [new FakeNode("use", {dataset: {...pose.dataset}}), layer()]});
      if (room === "Nursery") other.append(new FakeNode("input", {dataset: {stainArea: "130,0,360,229"}}));
      doc.append(other);
    }
    scene.append(new FakeNode("input", {dataset: {stainArea: "295,0,522,143"}}));
    scene.append(portionTemplate(scene, "treat"));
    doc.createElementNS = (_, tag) => {
      const node = new FakeNode(tag);
      node.remove = () => node.parent.children.splice(node.parent.children.indexOf(node), 1);
      return node;
    };
  }
  const timers = [];
  const clock = {
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    localStorage,
  };
  if (words) {
    clock.Math = {random() { assert.ok(words.length, "unexpected random draw"); return words.shift() / 32768; }};
  }
  const events = [];
  for (const type of ["babyz-fridge-door", "babyz-fridge-food-pickup", "babyz-fridge-food-drop",
                      "babyz-fridge-food-contact"]) {
    doc.addEventListener(type, event => events.push([type.replace("babyz-fridge-", ""), event.detail]));
  }
  const rooms = house && createHouseTimers(clock);
  if (rooms) {
    scene.babyzTimers = rooms.forScene(scene);
    rooms.enter(scene);
    scene.dataset.chairTray = "100,100,290,160";
    jar.style = {};
    for (let i = 0; i < 12; i++) scene.append(image({chairFrame: String(i)}, [130, 125, 160, 60], i < 11 ? "none" : null));
  }
  if (placement) scene.dataset.kitchenFoods = JSON.stringify(placement);
  bindKitchenFridge(doc, clock);
  // The page's module of the movable toys runs the motion that a food asks for with babyz-toy-motion.
  bindToyMotion(doc, clock);
  const pointer = (type, [clientX, clientY], timeStamp, target) =>
    ({type, clientX, clientY, timeStamp, target, pointerId: 1, isPrimary: true, button: 0, bubbles: true});
  const at = (node, type, point, timeStamp) => node.dispatchEvent(pointer(type, point, timeStamp, node));
  return {
    doc, fridge, contents, jarStored, bottleStored, awayOne, awayTwo, shut, opened, magnets, jar, hit, frames, scene,
    carried, timers, events, topShelf, awayZero, clock, rooms,
    press: (point, time = 0) => at(scene, "pointerdown", point, time),
    pressOn: (node, point) => at(node, "pointerdown", point, 0),
    pressJar: (point, time = 0) => at(jar, "pointerdown", point, time),
    move: (point, time) => at(jar, "pointermove", point, time),
    release: (point, time) => at(jar, "pointerup", point, time),
    cancel: time => at(jar, "pointercancel", [0, 0], time),
    tick() { const callback = timers.shift(); callback(); },
    visibleFrames: () => frames.filter(frame => frame.getAttribute("display") === null).map(frame => frame.dataset.foodFrame),
  };
}

function portionTemplate(scene, foodPortion, color = 184) {
  const model = new FakeNode("template", {dataset: {foodPortion}});
  model.content = {firstElementChild: {cloneNode() {
    const portion = new FakeNode("g", {dataset: {toyKind: "food-blob", foodColor: String(color), drawRect: "-6,-7,6,7"},
      attributes: {transform: "translate(150 100)"}});
    const view = new FakeNode("svg", {children: [portion]});
    view.remove = () => view.parent.children.splice(view.parent.children.indexOf(view), 1);
    portion.ownerSVGElement = view;
    view.firstElementChild = portion;
    return view;
  }}};
  return model;
}

test("a spoon can fling food while the baby holds a different serving", () => {
  const {scene, jar, doc, timers, tick} = kitchen();
  const fling = () => {
    const event = new CustomEvent("babyz-food-fling", {cancelable: true,
      detail: {point: [134, 76], food: jar.dataset.foodKind, flavor: 0, dx: 20, dy: -7}});
    doc.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(fling(), false);
  scene.append(portionTemplate(scene, "treat"));
  scene.append(portionTemplate(scene, jar.dataset.foodKind));
  const hand = {food: "cookie", flavor: 2};
  doc.dispatchEvent({type: "babyz-food-hand", detail: hand});
  assert.equal(hand.portion.dataset.flavor, "2");
  const second = {...hand, portion: null};
  doc.dispatchEvent({type: "babyz-food-hand", detail: second});
  assert.equal(second.portion, null);
  let flight;
  doc.addEventListener("babyz-toy-motion", ({detail}) => { flight = detail; });
  assert.equal(fling(), true);
  assert.deepEqual([flight.dx, flight.dy, flight.toy.getAttribute("transform")], [20, -7, "translate(134 76)"]);
  assert.notEqual(flight.toy.id, hand.portion.id);
  assert.equal(flight.toy.dataset.toyKind, undefined);
  for (let i = 0; timers.length && i < 100; i++) tick();
  assert.equal(doc.getElementById(flight.toy.id), null);
  assert.equal(doc.getElementById(hand.portion.id), hand.portion);
  assert.equal(jar.dataset.taken, undefined);
  doc.dispatchEvent({type: "babyz-treat-eaten", detail: {toy: hand.portion.id}});
  assert.equal(doc.getElementById(hand.portion.id), null);
});

test("a food portion flung in a wider room uses that room's dimensions for flight", () => {
  const {scene, jar, doc, timers, tick} = kitchen();
  scene.append(portionTemplate(scene, jar.dataset.foodKind));
  const yardView = new FakeNode("svg", {attributes: {class: "food-stains", viewBox: "0 0 1024 768"}});
  yardView.viewBox = {baseVal: {width: 1024, height: 768}};
  const yard = new FakeNode("div", {
    attributes: {class: "scene"},
    dataset: {room: "Back Yard"},
    children: [
      new FakeNode("use", {dataset: {roomFloors: Array(16).fill(650).join(","), floorCell: "64",
                                     roomMaterials: Array(12).fill("1".repeat(16)).join(",")}}),
      yardView,
    ],
  });
  doc.append(yard);
  let flight;
  doc.addEventListener("babyz-toy-motion", ({detail}) => { flight = detail; });
  const fling = new CustomEvent("babyz-food-fling", {
    cancelable: true,
    detail: {scene: yard, food: jar.dataset.foodKind, flavor: 0, point: [480, 300], dx: 90, dy: -20},
  });
  doc.dispatchEvent(fling);
  assert.equal(fling.defaultPrevented, true);
  assert.equal(flight.width, 1024);
  assert.equal(flight.height, 768);
  for (let step = 0; step < 3 && timers.length; step++) tick();
  const x = Number(/translate\((\S+) /.exec(flight.toy.getAttribute("transform"))[1]);
  assert.ok(x > 600, `expected flung portion in 1024-wide room to pass Kitchen's 400+200 limit, got x = ${x}`);
});

test("a bite taken back or spat out after travel stays in the room where the Spoon is used", () => {
  const {scene, doc, tick, timers} = kitchen();
  scene.append(portionTemplate(scene, "treat"));
  const floor = new FakeNode("use", {dataset: {roomFloors: "220,220,220", floorCell: "200"}});
  const nursery = new FakeNode("div", {attributes: {class: "scene"}, children: [floor]});
  doc.append(nursery);
  const hand = {scene: nursery, food: "cookie", flavor: 2};
  doc.dispatchEvent({type: "babyz-food-hand", detail: hand});
  assert.equal(hand.portion.closest(".scene"), nursery);
  doc.dispatchEvent({type: "babyz-treat-eaten", detail: {toy: hand.portion.id}});
  let motion;
  doc.addEventListener("babyz-toy-motion", event => { motion = event.detail; });
  doc.dispatchEvent(new CustomEvent("babyz-food-fling", {cancelable: true,
    detail: {scene: nursery, point: [134, 76], food: "cookie", flavor: 2, dx: 20, dy: -7}}));
  assert.equal(motion.scene, nursery);
  assert.equal(motion.toy.closest(".scene"), nursery);
  assert.equal(scene.querySelector("[data-loose-serving]"), null);
  for (let i = 0; timers.length && i < 100; i++) tick();
  assert.equal(nursery.querySelector("[data-loose-serving]"), null);
});

test("three babies can keep separate servings and only the holder can eat or throw one", () => {
  const {jar, scene, doc, tick, timers} = kitchen();
  Object.assign(jar.dataset, {capacity: "10", taken: "8"});
  scene.append(portionTemplate(scene, "treat"));
  scene.append(portionTemplate(scene, jar.dataset.foodKind));
  const hand = actor => {
    const detail = {actor, food: "cookie", flavor: 2};
    doc.dispatchEvent({type: "babyz-food-hand", detail});
    return detail.portion;
  };
  const scoop = actor => {
    const detail = {actor, portion: null};
    jar.dispatchEvent({type: "babyz-food-scoop", detail});
    return detail.portion;
  };
  const home = hand("main"), first = scoop("playmate1-"), second = hand("playmate2-");
  assert.equal(new Set([home.id, first.id, second.id]).size, 3);
  assert.equal(first.dataset.babyHolder, "playmate1-");
  assert.equal(scoop("playmate2-"), null);
  assert.equal(jar.dataset.taken, "9");
  const release = (type, actor, portion) => doc.dispatchEvent({type: "babyz-" + type, detail: {actor, toy: portion.id}});
  release("treat-eaten", "main", first);
  release("toy-baby-drop", "playmate1-", second);
  assert.equal(doc.getElementById(first.id), first);
  assert.equal(second.dataset.babyHolder, "playmate2-");
  release("treat-eaten", "playmate1-", first);
  assert.equal(doc.getElementById(first.id), null);
  release("toy-baby-drop", "playmate2-", second);
  assert.equal(second.dataset.babyHolder, undefined);
  const last = scoop("playmate2-");
  assert.equal(jar.dataset.taken, "10");
  assert.notEqual(last.id, second.id);
  for (let i = 0; timers.length && i < 100; i++) tick();
  assert.equal(doc.getElementById(second.id), null);
  assert.equal(doc.getElementById(last.id), last);
  assert.equal(doc.getElementById(home.id), home);
});

test("a floor scoop takes the last portion for the right baby without a tray tap", () => {
  const {jar, scene, doc, events} = kitchen();
  Object.assign(jar.dataset, {capacity: "10", taken: "9"});
  scene.append(portionTemplate(scene, jar.dataset.foodKind));
  const detail = {actor: "playmate1-", floor: true, portion: null};
  jar.dispatchEvent({type: "babyz-food-scoop", detail});
  assert.equal(detail.portion.dataset.babyHolder, detail.actor);
  assert.equal(detail.portion.dataset.serving, jar.dataset.foodKind);
  assert.equal(jar.dataset.taken, "10");
  assert.ok(!events.some(([type]) => type === "food-drop"));
  doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {actor: detail.actor, toy: detail.portion.id, dx: 20, dy: -5}});
  assert.equal(detail.portion.dataset.looseServing, "");
  const empty = {floor: true, portion: null};
  jar.dispatchEvent({type: "babyz-food-scoop", detail: empty});
  assert.equal(empty.portion, null);
});

test("a jar gives its flavor to a serving that can be eaten or thrown without moving the jar", () => {
  const {jar, scene, doc, events, tick, timers} = kitchen();
  Object.assign(jar.dataset, {capacity: "10", taken: "8"});
  const model = portionTemplate(scene, jar.dataset.foodKind);
  const take = () => {
    const detail = {portion: null};
    jar.dispatchEvent({type: "babyz-food-scoop", detail});
    return detail.portion;
  };
  assert.equal(take(), null);  // no drawing available
  scene.append(model);
  const first = take();
  assert.equal(first.dataset.flavor, "0");
  assert.equal(jar.dataset.taken, "9");
  assert.equal(take(), null);
  doc.dispatchEvent({type: "babyz-treat-eaten", detail: {toy: first.id}});
  assert.equal(doc.getElementById(first.id), null);
  const last = take();
  assert.equal(jar.dataset.taken, "10");
  let sounds = 0;
  doc.addEventListener("babyz-food-splat", () => sounds++);
  doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {toy: last.id, dx: 15, dy: -8}});
  assert.equal(take(), null);
  for (let i = 0; timers.length && i < 100; i++) tick();
  assert.equal(sounds, 1);
  assert.equal(doc.getElementById(last.id), null);
  assert.equal(events.filter(([type]) => type === "food-drop").length, 2);
});

function stainKitchen(records, destinations, drip) {
  const {scene, doc, tick, timers, clock} = kitchen(records && storage(records), {stains: true, destinations, drip});
  const words = [], splats = [];
  clock.Math = {random() { assert.ok(words.length, "unexpected stain draw"); return words.shift() * 4 / 32768; }};
  doc.addEventListener("babyz-food-splat", () => splats.push("splat"));
  function fling(point, draws, detail = {}) {
    words.push(...draws);
    doc.dispatchEvent(new CustomEvent("babyz-food-fling", {cancelable: true, detail: {food: "cookie", point, ...detail}}));
    tick();
  }
  return {scene, doc, fling, tick, timers, words, splats, marks: () => scene.querySelectorAll("[data-food-stain]")};
}

test("a kitchen stain ignores invalid image sources and can still show its next PNG", () => {
  for (const invalid of ["data:image/svg+xml,example", "./assets/other.png", dripImage + '"', [dripImage]]) {
    const {fling, marks, tick} = stainKitchen(undefined, [], invalid);
    fling([145, 200], [19, 0]);
    assert.equal(marks()[0].getAttribute("href"), null);
    tick();
    assert.equal(marks()[0].getAttribute("href"), stainImage(0));
  }
});

test("food flung from a travelling Spoon stains the destination's wall or floor, with a separate limit per room", () => {
  const kitchenMark = {color: 184, floor: false, variant: 1, point: [145, 200]};
  const records = new Map([["babyz:Kitchen:stains", JSON.stringify(Array(20).fill(kitchenMark))]]);
  const rooms = [
    ["Nursery", [200, 100], 1], ["Back Yard", [440, 200], 1], ["Family Room", [750, 200], 1],
    ["Clothes Closet", [100, 80], 1], ["Playroom", [840, 500], 10], ["Attic", [400, 500], 10],
  ];
  const names = rooms.map(([room]) => room);
  const {doc, fling, marks, splats} = stainKitchen(records, names);
  for (const [room, point, variant] of rooms) {
    const scene = doc.querySelector(`[data-room="${room}"]`);
    fling(point, [0, 1], {scene});
    const [mark] = scene.querySelectorAll("[data-food-stain]");
    assert.equal(mark.getAttribute("href"), stainImage(variant), room);
    assert.equal(mark.dataset.foodStain, point.join(","), room);
  }
  assert.equal(splats.length, rooms.length);
  assert.equal(marks().length, 20);
  const restored = stainKitchen(records, names);
  for (const [room, point] of rooms) {
    const scene = restored.doc.querySelector(`[data-room="${room}"]`);
    assert.deepEqual(scene.querySelectorAll("[data-food-stain]").map(mark => mark.dataset.foodStain), [point.join(",")]);
  }
  restored.doc.querySelector('[data-room="Nursery"]').querySelector("[data-food-stain]").dispatchEvent(new Event("babyz-wipe"));
  const again = stainKitchen(records, names);
  assert.equal(again.doc.querySelector('[data-room="Nursery"]').querySelector("[data-food-stain]"), null);
  assert.equal(again.doc.querySelectorAll("[data-food-stain]").length, 20 + rooms.length - 1);
});

test("an open Nursery window, the Attic wall and the yard ground reject travelling stains", () => {
  const {doc, fling, timers, words} = stainKitchen(undefined, ["Nursery", "Attic", "Back Yard"]);
  const nursery = doc.querySelector('[data-room="Nursery"]');
  const pane = nursery.querySelector("[data-stain-area]");
  fling([200, 100], [0, 3], {scene: nursery});
  const mark = nursery.querySelector("[data-food-stain]");
  pane.checked = true;
  pane.dispatchEvent(new Event("change"));
  assert.equal(mark.getAttribute("display"), "none");
  for (const [room, point] of [["Nursery", [200, 100]], ["Attic", [145, 200]], ["Back Yard", [333, 423]]]) {
    const scene = doc.querySelector(`[data-room="${room}"]`);
    fling(point, [0], {scene, dx: 1});
    scene.querySelector("[data-loose-serving]").dispatchEvent(new Event("babyz-food-lift"));
  }
  assert.deepEqual(words, []);
  assert.equal(timers.length, 0);
  pane.checked = false;
  pane.dispatchEvent(new Event("change"));
  assert.equal(mark.getAttribute("display"), null);
  assert.deepEqual(doc.querySelectorAll("[data-food-stain]"), [mark]);
});

test("a high-chair food fight uses the Kitchen's own wall list in area order", () => {
  const {scene} = stainKitchen();
  assert.equal(scene.babyzFoodWalls.length, 11);
  assert.deepEqual(scene.babyzFoodWalls[0], [303, 228, 400, 360]);
  assert.deepEqual(scene.babyzFoodWalls[5], [96, 15, 238, 362]);
});

test("a wall drip grows from its fixed origin and a wipe stops the remaining frames", () => {
  const {scene, fling, tick, timers, marks, splats} = stainKitchen();
  fling([145, 200], [19, 0]);
  const [mark] = marks();
  assert.equal(scene.querySelector("[data-loose-serving]"), null);
  assert.equal(mark.getAttribute("href"), dripImage);
  assert.equal(mark.dataset.foodStain, "145,198");
  tick();
  assert.equal(mark.getAttribute("href"), stainImage(0));
  assert.equal(mark.dataset.foodStain, "145,200");
  assert.equal(timers.length, 0);
  fling([151, 200], [0, 0]);
  marks()[1].dispatchEvent(new Event("babyz-wipe"));
  assert.deepEqual(marks(), [mark]);
  assert.deepEqual(splats, ["splat", "splat"]);
  assert.equal(timers.length, 0);
});

test("a reloaded drip uses its saved centre and final frame, and the Sponge clears the saved mark", () => {
  const records = new Map();
  const first = stainKitchen(records);
  first.fling([333, 423], [0, 1]);
  first.fling([145, 200], [0, 0]);
  const second = stainKitchen(records);
  assert.deepEqual(second.marks().map(mark => [mark.dataset.foodStain, mark.getAttribute("href")]),
                   [["333,423", stainImage(10)], ["145,198", stainImage(0)]]);
  assert.deepEqual(second.splats, []);
  assert.equal(second.timers.length, 0);
  second.marks()[1].dispatchEvent(new Event("babyz-wipe"));
  const third = stainKitchen(records);
  assert.deepEqual(third.marks().map(mark => mark.dataset.foodStain), ["333,423"]);
  third.marks()[0].dispatchEvent(new Event("babyz-wipe"));
  assert.deepEqual(stainKitchen(records).marks(), []);
});

test("a restored stain follows the restored pane and cannot overwrite a newer backup", () => {
  const records = new Map();
  const first = stainKitchen(records);
  first.fling([345, 60], [0, 0]);
  first.tick();
  const {scene, doc, marks} = stainKitchen(records);
  const pane = scene.querySelector("[data-stain-area]"), [mark] = marks();
  assert.equal(mark.dataset.foodStain, "345,60");
  pane.checked = true;
  doc.dispatchEvent(new Event("DOMContentLoaded"));
  assert.equal(mark.getAttribute("display"), "none");
  pane.checked = false;
  pane.dispatchEvent(new Event("change"));
  assert.equal(mark.getAttribute("display"), null);
  doc.append(new FakeNode("section", {id: "babyz-storage", dataset: {roomsRestored: "true"}}));
  mark.dispatchEvent(new Event("babyz-wipe"));
  assert.equal(stainKitchen(records).marks().length, 1);
});

test("a stain from the original room loads settled and stays gone after a wipe and reload", () => {
  const records = new Map();
  const options = {stains: true, savedStains: [
    {color: 184, floor: false, variant: 0, point: [145, 200]},
    {color: 184, floor: true, variant: 1, point: [195, 600]},
  ]};
  const load = () => kitchen(storage(records), options).scene.querySelectorAll("[data-food-stain]");
  const marks = load();
  assert.deepEqual(marks.map(mark => [mark.dataset.foodStain, mark.getAttribute("href")]),
    [["145,200", stainImage(0)], ["195,600", stainImage(10)]]);
  marks[0].dispatchEvent(new Event("babyz-wipe"));
  const kept = load();
  assert.deepEqual(kept.map(mark => mark.dataset.foodStain), ["195,600"]);
  kept[0].dispatchEvent(new Event("babyz-wipe"));
  assert.deepEqual(load(), []);
});

function savedStain(point, floor, variant, color = 184) {
  const [x, y] = point;
  const view = roomRecord("", [x - 5, y - 7, x + 6, y + 7], {type: 1});
  [29, color, floor, 0, variant].forEach((value, i) => view.setInt32(0x2bc + i * 4, value, true));
  return view;
}

test("Restore places original wall and floor stains once and respects an empty room after sponging", async () => {
  const store = memoryStorage(), open = () => kitchen(store, {stains: true});
  const file = roomFile("Kitchen", savedStain([145, 200], 0, 8), savedStain([195, 600], 1, 1),
    savedStain([130, 400], 1, 2), savedStain([145, 200], 0, 5, 183), savedStain([400, 200], 0, 8));
  const restore = confirm => restoreRoomToys({doc: open().doc, file, storage: store, confirm});
  await restore(prompt => {
    assert.match(prompt, /2 food stains in the Kitchen/);
    assert.match(prompt, /3 records skipped/);
    return true;
  });
  const marks = open().scene.querySelectorAll("[data-food-stain]");
  assert.deepEqual(marks.map(mark => [mark.dataset.foodStain, mark.getAttribute("href")]),
    [["145,200", stainImage(8)], ["195,600", stainImage(10)]]);
  await assert.rejects(restore(assert.fail), /unchanged/);
  for (const mark of marks) mark.dispatchEvent(new Event("babyz-wipe"));
  await assert.rejects(restore(assert.fail), /unchanged/);
  assert.deepEqual(open().scene.querySelectorAll("[data-food-stain]"), []);
});

test("room import counts up to twenty supported stains and leaves a concurrent cleanup intact", async () => {
  const store = memoryStorage(), {doc} = kitchen(store, {stains: true});
  const key = "babyz:Kitchen:stains", file = roomFile("Kitchen", savedStain([123, 400], 0, -1),
    ...Array.from({length: 22}, (_, i) => savedStain([102 + i, 310], 0, i % 9)));
  await assert.rejects(restoreRoomToys({doc, file, storage: store, confirm(prompt) {
    assert.match(prompt, /20 food stains in the Kitchen/);
    assert.match(prompt, /3 records skipped/);
    store.setItem(key, "[]");
    return true;
  }}), /changed/);
  assert.equal(store.getItem(key), "[]");
  store.removeItem(key);
  await restoreRoomToys({doc, file, storage: store, confirm: () => true});
  assert.deepEqual(JSON.parse(store.getItem(key)).map(mark => mark.point[0]),
    Array.from({length: 20}, (_, i) => 102 + i));
});

test("only in-room stain records using a prepared palette and matching variant can reload", () => {
  const saved = {color: 184, floor: false, variant: 4, point: [145, 200]};
  const read = json => stainKitchen(new Map([["babyz:Kitchen:stains", json]])).marks();
  assert.deepEqual(read("broken"), []);
  assert.deepEqual(read("{}"), []);
  const restored = read(JSON.stringify([null, {...saved, color: "184"}, {...saved, color: 183},
    {...saved, variant: 9}, {...saved, variant: -1}, {...saved, variant: 1.5}, {...saved, floor: true},
    {...saved, floor: 0}, {...saved, point: [-1, 200]}, {...saved, point: [400, 200]},
    {...saved, point: [145, 768]}, {...saved, point: [145]}, {...saved, point: [145, 200.5]}, saved]));
  assert.deepEqual(restored.map(mark => mark.getAttribute("href")), [stainImage(4)]);
  assert.equal(read(JSON.stringify(Array(21).fill(saved))).length, 20);
});

test("the stain chance, full coverage and twenty-mark limit leave ordinary misses to spread", () => {
  const {scene, fling, tick, timers, marks, splats, words} = stainKitchen();
  function miss(point, draw) {
    fling(point, [draw]);
    assert.ok(scene.querySelector("[data-loose-serving]"));
    for (let i = 0; i < 6; i++) tick();
    assert.equal(timers.length, 0);
  }
  miss([145, 200], 20);
  // The left edge of the serving is 95. The wall starts at 96.
  miss([101, 200], 0);
  fling([102, 200], [0, 8]);
  assert.equal(marks()[0].getAttribute("href"), stainImage(8));
  // Two floor rectangles together cover the serving across row 423.
  for (let i = 0; i < 19; i++) fling([333 + i, 423], [0, i % 2]);
  assert.equal(marks()[1].getAttribute("href"), stainImage(9));
  assert.equal(marks()[2].getAttribute("href"), stainImage(10));
  miss([145, 200], 0);
  assert.equal(marks().length, 20);
  assert.equal(splats.length, 23);
  assert.deepEqual(words, []);
});

test("an open pane hides existing stains and blocks new ones, and a thrown serving checks its target first", () => {
  const {scene, fling, tick, timers, marks, splats} = stainKitchen();
  const pane = scene.querySelector("[data-stain-area]");
  fling([345, 60], [6], {aimed: true});
  const [mark] = marks();
  assert.equal(mark.getAttribute("href"), stainImage(6));
  pane.checked = true;
  pane.dispatchEvent(new Event("change"));
  assert.equal(mark.getAttribute("display"), "none");
  fling([345, 60], [0], {dx: 1});
  assert.equal(marks().length, 1);
  scene.querySelector("[data-loose-serving]").dispatchEvent(new Event("babyz-food-lift"));
  assert.equal(timers.length, 0);
  pane.checked = false;
  pane.dispatchEvent(new Event("change"));
  assert.equal(mark.getAttribute("display"), null);
  const thrower = {}, partner = {}, hits = [];
  scene.addEventListener("babyz-draw-order", ({detail}) => {
    assert.equal(detail.food, true);
    detail.babies = new Map([[thrower, {rect: [0, 0, 400, 300], foodHit: () => assert.fail("hit thrower")}],
      [partner, {rect: [320, 20, 360, 75], foodHit: view => hits.push(view)}],
      [{}, {rect: [320, 20, 360, 75], foodHit: () => assert.fail("hit another overlapping baby")}]]);
  });
  fling([345, 60], [], {aimed: true, thrower});
  assert.deepEqual(hits, [thrower]);
  assert.equal(marks().length, 1);
  for (let i = 0; i < 6; i++) {
    assert.equal(scene.querySelector("[data-loose-serving]").dataset.foodSplat, "");
    tick();
  }
  assert.equal(scene.querySelector("[data-loose-serving]"), null);
  assert.equal(timers.length, 0);
  fling([370, 60], [4], {aimed: true, thrower});
  assert.equal(hits.length, 1);
  assert.equal(marks().length, 2);
  assert.equal(splats.length, 3);
});

test("the delay counts moving updates before a serving can hit the wall", () => {
  const {tick, fling, marks, words, timers} = stainKitchen();
  fling([345, 60], [0, 7], {delay: 2, dx: 2});
  assert.equal(marks().length, 0);
  assert.deepEqual(words, [0, 7]);
  tick();
  assert.equal(marks()[0].getAttribute("href"), stainImage(7));
  assert.equal(timers.length, 0);
});

test("a spat serving can start a drip on its fourth 30 ms update", () => {
  const {tick, fling, marks, words, timers} = stainKitchen();
  // PossiblyVomitOrThrowFood sets the delay to four (0x5a130a). The fling includes the first update.
  fling([145, 60], [19, 0], {delay: 4, dx: 2});
  tick();
  tick();
  assert.deepEqual(words, [19, 0]);
  assert.equal(marks().length, 0);
  tick();
  assert.equal(marks()[0].getAttribute("href"), dripImage);
  tick();
  assert.equal(marks()[0].getAttribute("href"), stainImage(0));
  assert.equal(timers.length, 0);
});

test("a portion dropped without motion spreads its balls and shrinks them before it disappears", () => {
  const {doc, scene, tick, timers} = kitchen();
  const live = new FakeNode("script", {id: "food-blob-live"});
  // Two balls 32 units apart, with the Food Blob's default scales and an authored palette.
  const frame = [-16, 16].map(x => [x, 0, 0, 0, 0, 0]);
  live.textContent = JSON.stringify({
    frame, roll: 0, tilt: 0, scales: {points: 55, balls: 80},
    balls: frame.map(() => ({diameter: 40, shown: true, fill: 80, outline: -1, outlineColor: -1, fuzz: 0, texture: null})),
    palette: Array.from({length: 256}, (_, i) => "#" + i.toString(16).padStart(2, "0").repeat(3)),
    lines: [], paintBalls: [], textures: [], drawLinesBeforeBalls: true,
  });
  scene.append(live);
  bindSpoon(doc);
  scene.append(portionTemplate(scene, "treat"));
  scene.append(portionTemplate(scene, "banana-food-jar", 100));
  const sounds = [];
  for (const type of ["grab", "splat"]) doc.addEventListener("babyz-food-" + type, () => sounds.push(type));
  function drop(food, x) {
    doc.dispatchEvent(new CustomEvent("babyz-food-fling", {detail: {food, point: [x, 200]}}));
    return scene.querySelector("[data-loose-serving]");
  }
  const serving = drop("cookie", 145);
  assert.deepEqual(sounds, []);
  tick();
  assert.deepEqual(sounds, ["splat"]);
  assert.equal(serving.dataset.foodSplat, undefined);
  tick();
  assert.equal(serving.dataset.foodSplat, "");
  assert.equal(serving.dataset.drawRect, "-6,-7,6,7");
  // Fudgers set after a pop take effect at the next pop. All four sizes keep the middle of the rectangle.
  for (const rect of ["-31,-9,32,9", "-40,-9,41,9", "-48,-8,49,8", "-57,-7,58,7"]) {
    tick();
    assert.equal(serving.dataset.drawRect, rect);
    assert.equal(serving.getAttribute("transform"), "translate(145 200)");
    assert.match(serving.innerHTML, /#b8b8b8/);
  }
  tick();
  assert.equal(doc.getElementById(serving.id), null);
  assert.equal(timers.length, 0);
  // At the left edge, the spreading drawing stays in the room. A scoop cancels the remaining frames.
  const other = drop("banana-food-jar", 8);
  for (let i = 0; i < 3; i++) tick();
  assert.match(other.innerHTML, /#646464/);
  assert.equal(other.getAttribute("transform"), "translate(31 200)");
  other.dispatchEvent(new Event("babyz-food-lift"));
  assert.equal(doc.getElementById(other.id), null);
  assert.deepEqual(sounds, ["splat", "splat", "grab"]);
  assert.equal(timers.length, 0);
});

test("travel holds a tray tap and a jar's dropped frames until the Kitchen returns", () => {
  const k = kitchen(undefined, {house: true});
  k.press([40, 50]);
  k.press([62, 40], 1000);
  k.move([171, 140], 1100);
  k.release([171, 140], 1200);
  assert.equal(k.jar.dataset.chairSlot, "0");
  const tray = k.scene.querySelectorAll("[data-chair-frame]");
  k.doc.dispatchEvent(new Event("babyz-chair-tray"));
  k.rooms.enter({});
  assert.equal(k.timers.length, 0);
  assert.equal(k.frames[2].getAttribute("display"), null);
  assert.equal(tray[0].getAttribute("display"), null);

  k.rooms.enter(k.scene);
  assert.equal(k.timers.length, 2);
  k.tick();
  k.tick();
  assert.equal(k.frames[3].getAttribute("display"), null);
  assert.equal(tray[1].getAttribute("display"), null);
  for (let i = 0; i < 12; i++) k.tick();
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  assert.equal(tray[11].getAttribute("display"), null);
  assert.equal(k.jar.style.translate, "");
  assert.equal(k.timers.length, 0);
});

test("a landed serving waits for the Kitchen before sounding and a scoop cancels its remaining frames", () => {
  const k = kitchen(undefined, {house: true});
  k.scene.append(portionTemplate(k.scene, "treat"));
  let splats = 0;
  k.doc.addEventListener("babyz-food-splat", () => splats++);
  k.doc.dispatchEvent(new CustomEvent("babyz-food-fling", {detail: {food: "cookie", point: [145, 200]}}));
  const serving = k.scene.querySelector("[data-loose-serving]");
  k.rooms.enter({});
  assert.deepEqual([k.timers.length, splats], [0, 0]);
  k.rooms.enter(k.scene);
  k.tick();
  assert.equal(splats, 1);
  k.rooms.enter({});
  assert.equal(k.timers.length, 0);
  k.rooms.enter(k.scene);
  serving.dispatchEvent(new Event("babyz-food-lift"));
  assert.equal(k.timers.length, 0);
  assert.equal(k.doc.getElementById(serving.id), null);
});

test("picking up a loose portion stops its flight or the five-update wait after landing", () => {
  for (const landed of [false, true]) {
    const {doc, scene, tick, timers} = kitchen();
    scene.append(portionTemplate(scene, "treat"));
    const sounds = [];
    for (const type of ["grab", "splat"]) doc.addEventListener("babyz-food-" + type, () => sounds.push(type));
    doc.dispatchEvent(new CustomEvent("babyz-food-fling", {detail: {
      food: "cookie", flavor: -1, point: [145, 125], dx: 10, dy: 0}}));
    const serving = scene.querySelector("[data-loose-serving]");
    assert.equal(serving.dataset.serving, "cookie");
    if (landed) for (let i = 0; !sounds.length && i < 100; i++) tick();
    serving.dispatchEvent(new Event("babyz-food-lift"));
    assert.equal(doc.getElementById(serving.id), null);
    assert.deepEqual(sounds, landed ? ["splat", "grab"] : ["grab"]);
    assert.equal(timers.length, 0);
  }
});

function compressor({house = false} = {}) {
  const k = kitchen(undefined, {freezer: true}), doc = k.scene.parent;
  const section = house ? {hidden: true} : null;
  const closest = k.fridge.closest.bind(k.fridge);
  k.fridge.closest = selector => selector === "section.house-room" ? section : closest(selector);
  const sounds = {clips: ["on", "running", "off"]}, actions = [], gains = [];
  let now = 0, timer = null, changed, draw, draws = 0, loop;
  const clock = {
    Math: {random() { draws++; return (draw * 4 + 3) / 32768; }},
    performance: {now: () => now},
    MutationObserver: class {
      constructor(callback) { changed = callback; }
      observe(node) { assert.equal(node, section); }
    },
    setTimeout(callback, delay) {
      assert.equal(timer, null);
      assert.equal(delay, 420 - now % 420);
      return timer = () => { now += delay; callback(); };
    },
    clearTimeout(callback) {
      assert.equal(callback, timer);
      timer = null;
    },
    AudioContext: class {
      resume() {}
      createMediaElementSource() { return {connect: node => node, disconnect() {}}; }
      createChannelMerger(count) { assert.equal(count, 2); return {connect() {}}; }
      createGain() { return {gain: {}, connect() { gains.push(this.gain.value); }}; }
    },
    playFoley(bank, action, index, group) {
      assert.equal(group, "area");
      assert.equal(bank, sounds);
      assert.equal(index, 0);
      actions.push(action);
      const audio = new FakeNode("audio");
      audio.pause = () => { audio.paused = true; audio.dispatchEvent({type: "pause"}); };
      if (action === "hum") loop = audio;
      return audio;
    },
  };
  bindCompressor(doc, sounds, clock);
  doc.dispatchEvent({type: "pointerup"});
  return {
    ...k, actions, gains, get loop() { return loop; }, get now() { return now; },
    visit(here, elapsed = 0) {
      now += elapsed;
      section.hidden = !here;
      changed();
      assert.equal(Boolean(timer), here);
    },
    wait(checks, word) {
      draw = word;
      const before = draws;
      for (let i = 0; i < checks; i++) {
        const callback = timer;
        timer = null;
        if (callback) callback();
        else now += 420;
      }
      assert.equal(draws - before, section?.hidden ? 0 : checks);
    },
  };
}

test("either cold door raises the compressor chance after 350 frames and the motor runs at least 140 frames", () => {
  for (const door of [[28, 119], [128, 10]]) {
    const k = compressor();
    k.press(door);
    k.wait(25, 0);
    k.wait(1, 25);
    assert.deepEqual(k.actions, []);
    k.wait(1, 24);
    const started = k.now;
    k.wait(2, 99);
    assert.deepEqual(k.actions, ["start"]);
    k.wait(1, 99);
    assert.equal(k.now - started, 1260);
    assert.equal(k.loop.loop, true);
    k.wait(6, 95);
    k.wait(1, 94);
    assert.equal(k.now - started, 4200);
    assert.deepEqual(k.actions, ["start", "hum"]);
    k.wait(1, 95);
    assert.deepEqual(k.actions, ["start", "hum", "stop"]);
    assert.equal(k.loop.paused, true);
    assert.deepEqual(k.gains, Array(3).fill(10 ** (-640 / 2000)));
    // Time to restart counts from switching on, even if the motor ran for eleven checks.
    k.wait(14, 0);
    assert.equal(k.actions.length, 3);
    k.wait(1, 0);
    assert.equal(k.actions.at(-1), "start");
  }
});

test("with both cold doors shut the first two percent chance comes after 2,520 frames", () => {
  const k = compressor();
  k.fridge.dataset.middleOpen = "true";
  k.wait(180, 0);
  k.wait(1, 2);
  assert.equal(k.now, 76020);
  assert.deepEqual(k.actions, []);
  k.wait(1, 1);
  assert.deepEqual(k.actions, ["start"]);
});

test("leaving stops checks and the loop, and returning can sound a pending hum only once", () => {
  const k = compressor({house: true});
  k.wait(25);
  // Return between two checks. A room visit keeps the game's frame count.
  k.visit(true, 137);
  k.press([28, 119]);
  k.wait(1, 0);
  assert.equal(k.now, 10920);
  k.visit(false);
  k.wait(3);
  assert.deepEqual(k.actions, ["start"]);
  k.visit(true);
  k.wait(1, 0);
  assert.equal(k.loop.loop, true);
  k.visit(false);
  assert.equal(k.loop.paused, true);
  k.wait(10);
  k.visit(true);
  k.wait(1, 95);
  assert.deepEqual(k.actions, ["start", "hum", "stop"]);
  k.wait(11, 0);
  assert.deepEqual(k.actions, ["start", "hum", "stop", "start"]);
});

test("the refrigerator restores its open door silently before showing any saved stains", () => {
  const records = new Map([["babyz:Kitchen:door:fridge", "1"]]);
  const {scene, press, events} = kitchen(storage(records), {
    stains: true, savedStains: [{color: 184, floor: false, variant: 0, point: [34, 60]}],
  });
  const mark = scene.querySelector("[data-food-stain]");
  assert.equal(mark.getAttribute("display"), "none");
  assert.deepEqual(events, []);
  press([12, 30]);
  assert.equal(mark.getAttribute("display"), null);
});

test("a press on the shut door's opening region opens it and one on a strip of the open door shuts it", () => {
  const k = kitchen();
  // Shut, the left part of the door is not its opening region.
  k.press([27, 50]);
  assert.equal(k.fridge.dataset.open, "false");
  k.press([28, 119]);
  assert.equal(k.fridge.dataset.open, "true");
  assert.deepEqual([k.shut.hidden, k.opened.hidden, k.magnets.hidden, k.contents.getAttribute("display")],
                   [true, false, true, null]);
  // Open, a press between the strips on an empty slot does nothing, and one on a strip shuts the door.
  k.press([50, 90]);
  assert.equal(k.fridge.dataset.open, "true");
  k.press([79, 50]);
  assert.equal(k.fridge.dataset.open, "false");
  assert.deepEqual([k.shut.hidden, k.opened.hidden, k.magnets.hidden, k.contents.getAttribute("display")],
                   [false, true, false, "none"]);
  assert.deepEqual(k.events, [["door", {open: true}], ["door", {open: false}]]);
  // A press while something is held, or on a carried toy, leaves the door alone.
  k.scene.dataset.heldToy = "milk-bottle";
  k.press([40, 50]);
  delete k.scene.dataset.heldToy;
  k.pressOn(k.carried, [40, 50]);
  assert.equal(k.fridge.dataset.open, "false");
  assert.equal(k.events.length, 2);
});

test("the hand takes a food out of its slot, carries it at its hold magic and lets it fall to the floor", () => {
  const k = kitchen();
  k.press([40, 50]);
  // Slot 2 lies at (61, 30)-(75, 60). The hand holds the jar's point (300, 300).
  k.press([62, 40], 1000);
  assert.equal(k.jarStored.getAttribute("display"), "none");
  assert.equal(k.jar.getAttribute("display"), null);
  assert.equal(k.jar.getAttribute("transform"), "translate(-238 -260)");
  assert.equal(k.jar.dataset.held, "true");
  assert.equal(k.scene.dataset.heldToy, "banana-food-jar");
  assert.equal(k.hit.captured, 1);
  assert.deepEqual(k.events.at(-1), ["food-pickup", {food: "banana-food-jar"}]);
  // Grabbed0 plays once, one frame each update, and its last frame stays.
  assert.deepEqual(k.visibleFrames(), ["grabbed"]);
  assert.equal(k.frames[0].getAttribute("display"), null);
  k.tick();
  assert.equal(k.frames[1].getAttribute("display"), null);
  k.tick();
  assert.deepEqual(k.timers, []);
  assert.equal(k.frames[1].getAttribute("display"), null);
  // A press on the door while the food is held does nothing.
  k.press([79, 50], 1010);
  assert.equal(k.fridge.dataset.open, "true");
  // Released gently far from the refrigerator, the food plays its drop and falls from where the hand let it go.
  k.move([150, 100], 1100);
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -200)");
  k.release([150, 100], 1200);
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -200)");
  assert.equal(k.jar.dataset.held, undefined);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.deepEqual(k.events.at(-1), ["food-drop", {food: "banana-food-jar"}]);
  // Dropped0, then Resting0, one frame each update, while each update of the motion moves the food: the fall gains
  // 6.5 an update, and the food is drawn 2.7 lower for each update it has come forward.
  assert.equal(k.frames[2].getAttribute("display"), null);
  k.tick();
  assert.deepEqual(k.visibleFrames(), ["dropped"]);
  assert.equal(k.frames[3].getAttribute("display"), null);
  k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -192)");
  k.tick();
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  const path = [];
  while (k.timers.length) {
    k.tick();
    path.push(k.jar.getAttribute("transform"));
  }
  // This room has no map of materials, so the food stops where it meets the floor at y 200, on the fifth update: its
  // resting bottom, 337, comes to 201 and is drawn 13 lower.
  assert.deepEqual(path, ["translate(-150 -177)", "translate(-150 -156)", "translate(-150 -130)",
                          "translate(-150 -123)"]);
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  // The slot stays empty: a press there now acts on nothing.
  k.press([62, 40], 1300);
  assert.equal(k.jar.dataset.held, undefined);
});

test("a gentle release over an empty slot of the open refrigerator puts the food back", () => {
  const k = kitchen();
  k.press([40, 50]);
  k.press([62, 40], 1000);
  k.move([150, 100], 1100);
  k.release([150, 100], 1200);
  k.tick();
  k.tick();
  // A fast release over an empty slot lets the food fly instead, without the drop sound: the hand moved from
  // (140, 180) at the previous update to (50, 80).
  k.pressJar([140, 180], 3000);
  assert.equal(k.jar.getAttribute("transform"), "translate(-160 -120)");
  assert.deepEqual(k.events.at(-1), ["food-pickup", {food: "banana-food-jar"}]);
  k.move([50, 80], 3001);
  k.release([50, 80], 3002);
  assert.equal(k.jar.getAttribute("display"), null);
  assert.equal(k.jarStored.getAttribute("display"), "none");
  assert.equal(k.events.filter(([type]) => type === "food-drop").length, 1);
  k.tick();
  k.tick();
  // A gentle release with the hand over the filled slot 0 lets it fall too, with the drop sound.
  k.pressJar([30, 180], 4000);
  k.move([35, 40], 4100);
  k.release([35, 41], 4130);
  assert.equal(k.jar.getAttribute("display"), null);
  assert.equal(k.events.filter(([type]) => type === "food-drop").length, 2);
  k.tick();
  k.tick();
  // Over the empty slot 4, (46, 70)-(60, 100), the drop test finds the jar's draw point inside the cabinet: the jar
  // goes into the slot in the second row's frame, at that slot's offset.
  const [x, y] = /translate\((\S+) (\S+)\)/.exec(k.jar.getAttribute("transform")).slice(1).map(Number);
  k.pressJar([x + 300, y + 300], 5000);
  k.move([50, 80], 5100);
  k.release([51, 81], 5130);
  assert.equal(k.jar.getAttribute("display"), "none");
  assert.deepEqual([k.jarStored.dataset.slot, k.jarStored.getAttribute("display"), k.jarStored.getAttribute("transform")],
                   ["4", null, "translate(-85 0)"]);
  assert.deepEqual([k.awayOne.getAttribute("display"), k.awayTwo.getAttribute("display")], ["none", null]);
  assert.deepEqual(k.events.at(-1), ["food-drop", {food: "banana-food-jar"}]);
  assert.deepEqual(k.timers, []);
  // From there the hand takes it out again.
  k.press([47, 71], 6000);
  assert.equal(k.jar.dataset.held, "true");
});

test("a cancelled hold returns the food to its slot while a bottle without a carry model stays in its own", () => {
  const k = kitchen();
  k.press([40, 50]);
  // This fixture has a shelf image alone. kitchen-spoon.test.mjs provides the Milk Bottle the hand can take.
  k.press([31, 31], 900);
  assert.equal(k.bottleStored.getAttribute("display"), null);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.fridge.dataset.open, "true");
  k.press([62, 40], 1000);
  k.cancel(1050);
  assert.deepEqual([k.jarStored.dataset.slot, k.jarStored.getAttribute("display"), k.jarStored.getAttribute("transform")],
                   ["2", null, "translate(-70 -40)"]);
  assert.equal(k.jar.getAttribute("display"), "none");
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.deepEqual(k.timers, []);
});

// A model of the browser's storage over the records of `records`, a Map.
const storage = records => ({getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, String(value))});

test("the hand can move a jar between cabinets and the freezer keeps its own shelf across a reload", () => {
  const records = new Map();
  let k = kitchen(storage(records), {freezer: true});
  k.press([40, 50]);
  k.press([145, 50]);
  assert.deepEqual(k.events, [["door", {open: true}], ["door", {open: true}]]);
  k.press([62, 40], 100);
  k.move([145, 50], 200);
  k.release([145, 50], 300);
  assert.equal(k.jarStored.parent, k.topShelf);
  assert.equal(k.jarStored.getAttribute("transform"), "translate(-30 0)");
  assert.deepEqual([k.awayZero, k.awayOne, k.awayTwo].map(frame => frame.getAttribute("display")), [null, "none", "none"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")), [{id: "banana-food-jar", slot: 6}]);
  k.press([220, 50]);
  assert.equal(k.topShelf.getAttribute("display"), "none");
  assert.equal(k.contents.getAttribute("display"), null);
  assert.deepEqual(k.events.at(-1), ["door", {open: false}]);

  k = kitchen(storage(records), {freezer: true});
  assert.equal(k.jarStored.parent, k.topShelf);
  assert.equal(k.topShelf.getAttribute("display"), "none");
  k.press([145, 50]);
  assert.equal(k.jar.dataset.held, undefined);
  assert.equal(k.topShelf.getAttribute("display"), null);
  k.press([145, 50], 400);
  assert.equal(k.jar.dataset.held, "true");
  k.cancel(450);
  assert.equal(k.jarStored.dataset.slot, "6");
  assert.equal(k.jarStored.getAttribute("display"), null);
  k.press([40, 50]);
  k.press([145, 50], 500);
  k.move([50, 80], 600);
  k.release([50, 80], 700);
  assert.equal(k.jarStored.parent, k.contents);
  assert.equal(k.jarStored.dataset.slot, "4");
  assert.equal(k.awayZero.getAttribute("display"), "none");
  assert.equal(k.awayTwo.getAttribute("display"), null);
  assert.equal(k.topShelf.children.length, 0);
});

test("a closed freezer accepts no food even with the refrigerator open", () => {
  const k = kitchen(undefined, {freezer: true});
  k.press([40, 50]);
  k.press([62, 40], 100);
  k.move([145, 50], 200);
  k.release([145, 50], 300);
  assert.deepEqual(k.visibleFrames(), ["dropped"]);
  assert.equal(k.topShelf.children.length, 0);
});

test("the Kitchen uses prepared food positions only until the first browser save", () => {
  const placement = [{id: "banana-food-jar", center: [138, 113]}];
  const first = kitchen(undefined, {placement});
  assert.equal(first.jar.getAttribute("transform"), "translate(-150 -200)");
  assert.deepEqual(first.visibleFrames(), ["resting"]);
  const empty = kitchen({getItem: () => "[]"}, {placement});
  assert.equal(empty.jar.getAttribute("display"), "none");
  const blocked = kitchen({getItem() { throw new Error("unavailable"); }}, {placement});
  assert.equal(blocked.jar.getAttribute("transform"), "translate(-150 -200)");
});

test("a reload puts the food back in its slot or where it came to rest, or keeps it in the closet", () => {
  const records = new Map();
  let k = kitchen(storage(records));
  k.press([40, 50]);
  // A cancelled hold leaves the jar in its slot.
  k.press([62, 40], 1000);
  k.cancel(1050);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")), [{id: "banana-food-jar", slot: 2}]);
  // Let go at translate(-150 -200), its resting rectangle (267, 289)-(310, 337) lies at (117, 89)-(160, 137). The
  // Kitchen keeps that place at once, for a reload during the fall.
  k.press([62, 40], 1100);
  k.move([150, 100], 1200);
  k.release([150, 100], 1300);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")),
                   [{id: "banana-food-jar", rect: [117, 89, 160, 137]}]);
  // It comes to rest at translate(-150 -123), and the Kitchen keeps the place again.
  while (k.timers.length) k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -123)");
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")),
                   [{id: "banana-food-jar", rect: [117, 166, 160, 214]}]);
  // After a reload it rests there, its slot is empty and the bottle stays in slot 0.
  k = kitchen(storage(records));
  assert.deepEqual([k.jar.getAttribute("display"), k.jar.getAttribute("transform"), k.visibleFrames()],
                   [null, "translate(-150 -123)", ["resting"]]);
  assert.deepEqual([k.jarStored.getAttribute("display"), k.bottleStored.getAttribute("display")], ["none", null]);
  assert.deepEqual(k.timers, []);
  k.press([40, 50]);
  k.press([62, 40], 2000);
  assert.equal(k.jar.dataset.held, undefined);
  // From the floor into slot 4, which a reload shows in the second row's frame at that slot's offset.
  k.pressJar([150, 177], 5000);
  k.move([50, 80], 5100);
  k.release([51, 81], 5130);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")), [{id: "banana-food-jar", slot: 4}]);
  k = kitchen(storage(records));
  assert.deepEqual([k.jarStored.dataset.slot, k.jarStored.getAttribute("display"), k.jarStored.getAttribute("transform")],
                   ["4", null, "translate(-85 0)"]);
  assert.deepEqual([k.awayOne.getAttribute("display"), k.awayTwo.getAttribute("display"), k.jar.getAttribute("display")],
                   ["none", null, "none"]);
  k.press([40, 50]);
  k.press([47, 71], 6000);
  assert.equal(k.jar.dataset.held, "true");
  // A food the Kitchen does not keep went into the closet: the jar stays out of the room, for the closet to give
  // again. A kept slot that is taken, or a rectangle of another size or out of the room, keeps it there too.
  for (const kept of [[], [{id: "banana-food-jar", slot: 0}], [{id: "banana-food-jar", rect: [117, 153, 161, 201]}],
                      [{id: "banana-food-jar", rect: [-1, 153, 42, 201]}], [{id: "banana-food-jar", slot: 6}]]) {
    k = kitchen(storage(new Map([["babyz:Kitchen:foods", JSON.stringify(kept)]])));
    assert.deepEqual([k.jar.getAttribute("display"), k.jar.dataset.putAway, k.jarStored.getAttribute("display"),
                      k.bottleStored.getAttribute("display")], ["none", "", "none", null], JSON.stringify(kept));
  }
  // A malformed record, or none, leaves the first contents.
  for (const kept of ["{", "{}", null]) {
    k = kitchen(storage(new Map(kept === null ? [] : [["babyz:Kitchen:foods", kept]])));
    assert.deepEqual([k.jarStored.dataset.slot, k.jarStored.getAttribute("display"), k.jar.dataset.putAway],
                     ["2", null, undefined], String(kept));
  }
});

// A room with its rows of materials, as the real page's, and a jar that draws friction 28 + 4 and bounce 15 + 10 from
// the words 16 and 40: (word >> 2) % 5 and (word >> 2) % 11.
const floored = () => ({materials: "0000,0000,0000", words: [16, 40]});

test("an offered jar plays the drop sound while the hand keeps control and all portions remain", () => {
  const k = kitchen(undefined, floored());
  k.press([40, 50]);
  k.press([62, 40], 1000);
  k.move([150, 100], 1100);
  const position = k.jar.getAttribute("transform"), taken = k.jar.dataset.taken;
  const detail = {toy: k.jar.id, dx: 45, dy: -20, use: true};
  k.doc.dispatchEvent({type: "babyz-toy-swat", detail});
  assert.ok(!k.events.some(([type]) => type === "food-drop"));
  k.doc.dispatchEvent({type: "babyz-toy-swat", detail: {...detail, offered: true}});
  assert.deepEqual(k.events.at(-1), ["food-drop", {food: k.jar.dataset.foodKind}]);
  while (k.timers.length) k.tick();
  assert.equal(k.scene.dataset.heldToy, k.jar.id);
  assert.equal(k.jar.getAttribute("transform"), position);
  assert.equal(k.jar.dataset.taken, taken);
  k.move([175, 100], 1200);
  assert.notEqual(k.jar.getAttribute("transform"), position);
});

test("a swat moves a loose jar and sounds its drop without taking a portion", () => {
  const k = kitchen(undefined, floored());
  const swat = () => k.doc.dispatchEvent({type: "babyz-toy-swat", detail: {toy: k.jar.id, dx: 45, dy: -20, use: true}});
  swat();
  assert.deepEqual(k.events, []);
  k.press([40, 50]);
  k.press([62, 40], 1000);
  k.move([150, 100], 1100);
  k.release([150, 100], 1200);
  while (k.timers.length) k.tick();
  const x = () => Number(/translate\((\S+) /.exec(k.jar.getAttribute("transform"))[1]);
  const start = x(), taken = k.jar.dataset.taken;
  swat();
  assert.deepEqual(k.events.at(-1), ["food-drop", {food: k.jar.dataset.foodKind}]);
  while (k.timers.length) k.tick();
  assert.ok(x() > start);
  assert.equal(k.jar.dataset.taken, taken);
});

test("a crawl moves a loose jar and a separate room use plays its drop without taking food", () => {
  const k = kitchen(undefined, {...floored(), placement: [{id: "banana-food-jar", center: [138, 113]}]});
  const toy = k.jar.id, taken = k.jar.dataset.taken;
  const x = () => Number(/translate\((\S+) /.exec(k.jar.getAttribute("transform"))[1]);
  const start = x();
  k.doc.dispatchEvent({type: "babyz-toy-nudge", detail: {toy, dx: 12, dy: -9}});
  k.doc.dispatchEvent({type: "babyz-toy-used", detail: {toy}});
  assert.deepEqual(k.events, []);
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  k.tick();
  assert.ok(x() > start);
  k.doc.dispatchEvent({type: "babyz-toy-used", detail: {toy, room: true}});
  assert.deepEqual(k.events, [["food-drop", {food: k.jar.dataset.foodKind}]]);
  assert.deepEqual(k.visibleFrames(), ["dropped"]);
  while (k.timers.length) k.tick();
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  assert.equal(k.jar.dataset.taken, taken);
});

test("a crawling baby leaves a refrigerated or held jar alone", () => {
  const k = kitchen(undefined, floored());
  let motions = 0;
  k.doc.addEventListener("babyz-toy-motion", () => motions++);
  function bump() {
    const toy = k.jar.id, before = k.events.length;
    k.doc.dispatchEvent({type: "babyz-toy-nudge", detail: {toy, dx: 12, dy: -9}});
    k.doc.dispatchEvent({type: "babyz-toy-used", detail: {toy, room: true}});
    assert.equal(motions, 0);
    assert.equal(k.events.length, before);
  }
  assert.equal(k.jar.getAttribute("display"), "none");
  bump();
  k.press([40, 50]);
  k.press([62, 40], 1000);
  assert.equal(k.scene.dataset.heldToy, k.jar.id);
  bump();
});

test("on a floor with materials a food bounces, slides to rest and plays each floor contact", () => {
  const records = new Map();
  let k = kitchen(storage(records), floored());
  const sounds = () => k.events.map(([type]) => type).filter(type => type === "food-drop" || type === "food-contact");
  k.press([40, 50]);
  k.press([62, 40], 1000);
  k.move([150, 100], 1100);
  k.release([150, 100], 1200);
  // A gentle release plays the drop at once. The floor contacts follow from the motion.
  assert.deepEqual(sounds(), ["food-drop"]);
  // The filmstrip's second frame, the motion's first update and the resting frame, as on a floor without materials.
  for (let i = 0; i < 3; i++) k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -192)");
  const path = [];
  while (k.timers.length) {
    k.tick();
    path.push([k.jar.getAttribute("transform"), sounds().length - 1]);
  }
  assert.deepEqual(path, [
    ["translate(-150 -177)", 0], ["translate(-150 -156)", 0], ["translate(-150 -130)", 0],
    // The fifth update meets the floor at a fall of 30.6. The sixth turns it back up by the bounce,
    // (-30.6 * 0.97 + 6.5) * 0.25 = -5.8, and the seventh plays that contact.
    ["translate(-150 -123)", 0], ["translate(-150 -125)", 0], ["translate(-150 -123)", 1],
    // Back on the floor at a fall below 15, the food plays the contact at once and slides to rest by its friction.
    ["translate(-152 -115)", 1], ["translate(-152 -114)", 2], ["translate(-152 -112)", 2],
    ["translate(-152 -111)", 2],
  ]);
  assert.deepEqual(sounds(), ["food-drop", "food-contact", "food-contact"]);
  assert.deepEqual(k.events.at(-1), ["food-contact", {food: "banana-food-jar"}]);
  // The Kitchen keeps the place where the food came to rest, and a reload shows it there.
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")),
                   [{id: "banana-food-jar", rect: [115, 178, 158, 226]}]);
  k = kitchen(storage(records), floored());
  assert.deepEqual([k.jar.getAttribute("transform"), k.visibleFrames(), k.timers],
                   ["translate(-152 -111)", ["resting"], []]);
});

test("the hand stops a falling food, a cancelled hold lets it fall on, and a thrown food flies with the hand", () => {
  const k = kitchen(undefined, floored());
  const count = name => k.events.filter(([type]) => type === name).length;
  k.press([40, 50]);
  k.press([62, 40], 1000);
  k.move([150, 100], 1100);
  k.release([150, 100], 1200);
  for (let i = 0; i < 5; i++) k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -156)");
  assert.equal(k.timers.length, 1);
  // The hand takes the food out of the air. Its motion stops, and only the Grabbed0 frames go on.
  k.pressJar([170, 150], 2000);
  assert.equal(k.jar.getAttribute("transform"), "translate(-130 -150)");
  k.tick();
  k.tick();
  assert.deepEqual(k.timers, []);
  assert.equal(k.jar.getAttribute("transform"), "translate(-130 -150)");
  // A cancelled hold puts it back where the hand took it, and it falls on to where an unbroken fall ends.
  k.cancel(2100);
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -156)");
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  assert.equal(k.timers.length, 1);
  while (k.timers.length) k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-152 -111)");
  assert.deepEqual([count("food-drop"), count("food-contact")], [1, 2]);
  // Thrown with the jar's draw point inside the open refrigerator and the hand over its empty slot 5,
  // (61, 70)-(75, 100): the hand moved 30 in one update, which is not below 30. The refrigerator is not asked, no drop
  // plays and the food flies on with that move.
  k.pressJar([148, 189], 3000);
  k.move([40, 90], 3100);
  k.release([70, 90], 3130);
  assert.deepEqual([k.jar.getAttribute("display"), k.jar.getAttribute("transform")], [null, "translate(-260 -210)"]);
  assert.equal(count("food-drop"), 1);
  for (let i = 0; i < 3; i++) k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-230 -202)");
  k.tick();
  assert.equal(k.jar.getAttribute("transform"), "translate(-200 -187)");
  while (k.timers.length) k.tick();
  // It slid on along the floor from where it landed and plays the two contacts of its own.
  assert.equal(k.jar.getAttribute("transform"), "translate(51 -104)");
  assert.deepEqual([count("food-drop"), count("food-contact")], [1, 4]);
});
