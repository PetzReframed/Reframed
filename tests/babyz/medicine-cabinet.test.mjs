// The Clothes Closet's medicine cabinet and its toys (web/babyz/closet.mjs, web/babyz/intercom.mjs,
// babyz/rooms.md#the-medicine-cabinet): the doors open at a press and shut at a press on their left or right seventh,
// the open cabinet gives the hand a toy and takes one back, the Towel scrubs the baby as the Rag does, held by its own
// anchor, the Blue Brush strokes only the top of the baby's head, the Thermometer reads the illness of the baby
// whose head it is held over, the Medicine Bottle is taken by its bottom 40 rows while it holds its Medicine Dropper,
// a press on its upper part gives the hand the dropper, which a baby's dose empties, and the dropper let go over the
// bottle goes back in.
import assert from "node:assert/strict";
import test from "node:test";
import {TAKEN_UPDATES, bindDoorCloset, closetTaking} from "../../web/babyz/closet.mjs";
import {bindBabyPicking} from "../../web/babyz/entry-playback.mjs";
import {bindNurseryToy, restoreMembership, takeFromCloset} from "../../web/babyz/intercom.mjs";
import {bindLiveModels} from "../../web/babyz/live-models.mjs";

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {tagName: tag.toUpperCase(), id, dataset: {...dataset}, attributes: {...attributes}, children,
                         parent: null, listeners: {}});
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
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(selector) {
    const compound = /^(\.[\w-]+)(\[.+\])$/.exec(selector.trim());
    if (compound) return this.matches(compound[1]) && this.matches(compound[2]);
    const data = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(selector.trim());
    if (data) {
      const key = data[1].replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      return key in this.dataset && (data[2] === undefined || this.dataset[key] === data[2]);
    }
    if (selector.startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(selector.slice(1));
    return this.tagName === selector.toUpperCase();
  }
  querySelectorAll(selector) { return this.descendants().filter(node => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node; node = node.parent) if (node.matches(selector)) return node;
    return null;
  }
}

// An authored cabinet behind doors over (0, 0)-(70, 40), whose sevenths are (0, 0)-(10, 40) and (60, 0)-(70, 40). Its
// two slots, (8, 0)-(30, 40) and (30, 0)-(50, 40), show a one-column catalogue of three entries, so its limit is
// 3 - (2 - 1) = 2. Entry 0 is a towel the page carries, and the cabinet takes a towel back over its whole frame. The
// first slot reaches two pixels into the left seventh.
function cabinet(localStorage) {
  const item = (entry, slot, takes) => new FakeNode("use", {
    dataset: {closetItem: `entry-${entry}`, slot: String(slot), entry: String(entry), ...(takes ? {takes} : {})},
    attributes: entry === slot ? {} : {display: "none"}});
  const shut = new FakeNode("image", {dataset: {doorShown: "shut"}});
  const open = new FakeNode("image", {dataset: {doorShown: "open"}, attributes: {display: "none"}});
  const entries = new FakeNode("g", {dataset: {doorShown: "open"}, attributes: {display: "none"},
                                     children: [item(0, 0, "towel"), item(1, 1), item(1, 0), item(2, 1)]});
  const svg = new FakeNode("svg", {id: "medicine-cabinet", attributes: {class: "closet-contents"}, dataset: {
    doorCloset: "", open: "false", opening: "0,0,70,40", closing: "0,0,10,40;60,0,70,40",
    slots: "8,0,30,40;30,0,50,40", columns: "1", limit: "2", keeps: "towel", drop: "0,0,70,40"},
    children: [shut, open, entries]});
  svg.getScreenCTM = () => ({inverse: () => ({})});
  svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [svg]});
  const doc = new FakeNode("document", {children: [scene]});
  const timers = [];
  const clock = {
    localStorage,
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
  };
  const events = [];
  for (const type of [
    "babyz-closet-door-open", "babyz-closet-door-close", "babyz-closet-take", "babyz-closet-refill"]) {
    doc.addEventListener(type, event => events.push(event.detail?.toy ? `${type}:${event.detail.toy}` : type));
  }
  const closet = bindDoorCloset(doc, svg, clock);
  const visible = node => node.getAttribute("display") === null;
  return {
    scene, svg, closet, events, timers,
    press: ([clientX, clientY]) => scene.dispatchEvent(
      {type: "pointerdown", clientX, clientY, target: scene, pointerId: 1, isPrimary: true, button: 0, bubbles: true}),
    tick() { for (const callback of timers.splice(0)) callback(); },
    doors: () => [visible(shut), visible(open), visible(entries), svg.dataset.open],
    shown: () => svg.querySelectorAll("[data-closet-item]").filter(visible).map(node => node.dataset.closetItem),
  };
}

test("the medicine cabinet's doors open at a press anywhere on them and shut at a press on an outer seventh", () => {
  const c = cabinet();
  assert.deepEqual(c.doors(), [true, false, false, "false"]);
  // Shut, the cabinet takes no toy back and a press on a slot only opens the doors.
  assert.equal(closetTaking(c.scene, "towel", [20, 20]), null);
  c.press([70, 10]);
  assert.deepEqual([c.doors(), c.events], [[true, false, false, "false"], []]);
  c.press([20, 10]);
  assert.deepEqual([c.doors(), c.events], [[false, true, true, "true"], ["babyz-closet-door-open"]]);
  assert.deepEqual(c.shown(), ["entry-0", "entry-1"]);
  // Open, a press between the slots and the right seventh does nothing, and one on the right seventh shuts the doors.
  c.press([55, 10]);
  assert.deepEqual([c.doors()[3], c.events.length], ["true", 1]);
  c.press([60, 39]);
  assert.deepEqual([c.doors(), c.events.at(-1)], [[true, false, false, "false"], "babyz-closet-door-close"]);
  // The left seventh shuts them too. The right and bottom edges lie outside.
  c.press([0, 0]);
  c.press([7, 10]);
  assert.deepEqual(c.events.slice(2), ["babyz-closet-door-open", "babyz-closet-door-close"]);
  c.press([69, 40]);
  assert.equal(c.events.length, 4);
});

test("the open medicine cabinet gives the hand a toy the page carries and takes one back", () => {
  const c = cabinet();
  c.press([20, 10]);
  // The slot of an entry the page does not carry gives nothing and keeps its count.
  c.press([40, 10]);
  assert.deepEqual([c.events.length, c.closet.counts], [1, [0, 0]]);
  // The first slot reaches into the left seventh, and a slot whose count is 0 answers before the doors do.
  c.press([9, 10]);
  assert.deepEqual([c.events.at(-1), c.closet.counts, c.shown(), c.doors()[3]],
                   ["babyz-closet-take:towel", [TAKEN_UPDATES, 0], ["entry-1"], "true"]);
  // While that slot counts, the same press reaches the doors.
  c.press([9, 10]);
  assert.deepEqual([c.events.at(-1), c.doors()[3]], ["babyz-closet-door-close", "false"]);
  // The count waits while the doors are shut and runs on once they open again.
  c.tick();
  assert.deepEqual(c.closet.counts, [TAKEN_UPDATES, 0]);
  c.press([40, 10]);
  for (let update = 0; update < TAKEN_UPDATES; update++) c.tick();
  assert.deepEqual([c.closet.counts, c.events.at(-1), c.shown()],
                   [[0, 0], "babyz-closet-refill", ["entry-0", "entry-1"]]);
  // A busy hand presses nothing.
  c.scene.dataset.heldToy = "clothes-closet-towel";
  c.press([62, 10]);
  assert.equal(c.doors()[3], "true");
  delete c.scene.dataset.heldToy;
  // Open, the cabinet takes back a toy of a kind it keeps whose draw point lies in its frame.
  assert.equal(closetTaking(c.scene, "towel", [69, 39]), c.closet);
  assert.equal(closetTaking(c.scene, "towel", [70, 10]), null);
  assert.equal(closetTaking(c.scene, "star-ball", [20, 20]), null);
  // Coming back resets the slots, but keeps the doors as the player left them.
  const heard = c.events.length;
  c.closet.reset();
  assert.deepEqual([c.doors(), c.events.length], [[false, true, true, "true"], heard]);
});

test("the medicine cabinet restores its doors silently and leaves slot counts behind", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)};
  const first = cabinet(storage);
  first.press([20, 10]);
  first.press([20, 10]);
  assert.equal(first.closet.counts[0], TAKEN_UPDATES);
  const next = cabinet(storage);
  assert.deepEqual(next.doors(), [false, true, true, "true"]);
  assert.deepEqual(next.shown(), ["entry-0", "entry-1"]);
  assert.deepEqual(next.events, []);
  next.press([0, 10]);
  assert.deepEqual(cabinet(storage).doors(), [true, false, false, "false"]);
});

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};

function clockWith(records) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random: () => 0},
    localStorage: {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)},
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance, pagehide: () => hides.forEach(fn => fn())};
}

// A toy of the Clothes Closet with the given groups, each frame `size` pixels, in a room whose baby shows a frame with
// one ball of radius 20 at (200, 100) and its ball 35 of radius 5 ten pixels above. The baby's draw rectangle, its
// balls plus 5 pixels, is (175, 75)-(225, 125), and the top of its head ends at 90 - 20 = 70. `values` are the
// baby's kept brain values (web/babyz/storage-page.mjs).
function cabinetToy(id, kind, groups, sounds, {size = [36, 36], transform = "translate(0 0)", toySize,
                                              values} = {}) {
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  const pose = element({href: "#entry-reference-3", transform: "translate(200 100)"});
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelectorAll: () => [], addEventListener() {},
                 querySelector: s => s === "[data-room-floors]" ? surface : s === "#room-entry-pose" ? pose : null};
  const babyFrame = {dataset: {hitBalls: "[[0,0,0,20],[35,0,-10,5]]"}};
  const frames = groups.flatMap(([group, count], first) => Array.from({length: count}, (_, index) => ({
    name: group + " " + index,
    ...element({"data-toy-frame": group, x: "0", y: "0", width: String(size[0]), height: String(size[1]),
                ...(first === 0 ? {} : {display: "none"})})})));
  const listeners = {};
  const toy = {
    ...element({transform}), id, dataset: {toyKind: kind, room: "Clothes Closet", ...(toySize ? {toySize} : {})},
    listeners,
    ownerDocument: {addEventListener() {}, getElementById: name => name === "entry-reference-3" ? babyFrame
      : name === "babyz-storage" && values ? {dataset: values} : null},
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
  return {toy, scene, pose, babyFrame, shown};
}

test("the Towel scrubs the baby it overlaps in the hand as the Rag does, held by its own anchor", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(records);
  const {toy, shown} = cabinetToy("clothes-closet-towel", "towel",
                                  [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Scrubbing", 3]], sounds,
                                  {toySize: "100"});
  bindNurseryToy(toy, clock);
  // Its InitToyExtraCode sets the size 100 without a draw, so the element keeps the size it was prepared with.
  assert.equal(toy.dataset.toySize, "100");
  // The hand holds it by (300, 350). Its drawn rectangle (100, 100)-(136, 136) lies left of the baby.
  toy.listeners.pointerdown({...HAND, clientX: 400, clientY: 450});
  assert.deepEqual([toy.attributes.transform, shown()], ["translate(100 100)", ["GrabbedA 0"]]);
  advance();
  assert.deepEqual(sounds, ["babyz-towel-pickup"]);
  // Over the baby, (190, 100)-(226, 136) overlaps the baby's rectangle less 5: the update pushes Scrubbing and plays
  // a wipe, and the update that shows the last of its three frames scrubs again.
  toy.listeners.pointermove({...HAND, clientX: 490, clientY: 450});
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown()], ["babyz-towel-scrub", 2, ["GrabbedA 0"]]);
  advance();
  advance();
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown()], ["babyz-towel-scrub", 3, ["Scrubbing 2"]]);
  // A slow release ends the scrubbing. The Towel keeps its place and the friction 80 to 84 and bounce 10 to 20 it
  // draws, and no size.
  toy.listeners.pointerup({...HAND, timeStamp: 1000, clientX: 490, clientY: 450});
  advance();
  advance();
  pagehide();
  assert.deepEqual([sounds.at(-1), shown()], ["babyz-towel-drop", ["RestingA 0"]]);
  assert.deepEqual(JSON.parse(records.get("babyz:Clothes Closet:toy:clothes-closet-towel")),
                   {rect: [190, 100, 226, 136], friction: 80, elasticity: 10, adjectives: [4, 90, 80, 40]});
});

test("a Towel scrubs only the upper half of a baby that the tub holds", () => {
  const records = new Map(), sounds = [];
  const {clock, advance} = clockWith(records);
  const {toy, pose} = cabinetToy("clothes-closet-towel", "towel",
                                 [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Scrubbing", 3]], sounds,
                                 {toySize: "100"});
  pose.dataset = {container: "bathtub"};
  bindNurseryToy(toy, clock);
  // The baby's draw rectangle (175, 75)-(225, 125) counts down to row 100, so less 5 a Towel whose top is on row 95
  // scrubs nothing, where out of the tub it would scrub.
  toy.listeners.pointerdown({...HAND, clientX: 490, clientY: 445});
  advance();
  advance();
  assert.deepEqual([toy.attributes.transform, sounds], ["translate(190 95)", ["babyz-towel-pickup"]]);
  // One row higher it scrubs.
  toy.listeners.pointermove({...HAND, clientX: 490, clientY: 444});
  advance();
  assert.deepEqual(sounds, ["babyz-towel-pickup", "babyz-towel-scrub"]);
});

test("the Towel uses the upper half only for the visitor in the tub", () => {
  const sounds = [], {clock, advance} = clockWith(new Map());
  const {toy, scene} = cabinetToy("clothes-closet-towel", "towel",
                                   [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Scrubbing", 3]], sounds,
                                   {toySize: "100"});
  const tub = {rect: [75, 75, 125, 125], bathtub: true};
  const babies = new Map([[{}, {rect: [175, 75, 225, 125]}], [{}, tub]]);
  scene.dispatchEvent = ({detail}) => { if (detail?.toyTargets) detail.babies = babies; };
  bindNurseryToy(toy, clock);
  toy.listeners.pointerdown({...HAND, clientX: 390, clientY: 445});
  advance();
  assert.deepEqual(sounds, ["babyz-towel-pickup"]);
  tub.bathtub = false;
  advance();
  assert.deepEqual(sounds, ["babyz-towel-pickup", "babyz-towel-scrub"]);
});

test("the Blue Brush strokes the top of the baby's head, once each time its UsedA frames end", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(records);
  const {toy, babyFrame, shown} = cabinetToy("clothes-closet-blue-brush-closet-1", "blue-brush",
                                             [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["UsedA", 2]], sounds);
  bindNurseryToy(toy, clock);
  // A new brush draws its size, 40 to 50.
  assert.equal(toy.dataset.toySize, "40");
  // The hand holds it by AlpoSprite's anchor, (128, 90). Over the baby's body, (190, 70)-(226, 106), its top edge
  // lies on the line 20 rows above ball 35, so it strokes nothing.
  toy.listeners.pointerdown({...HAND, clientX: 318, clientY: 160});
  assert.deepEqual([toy.attributes.transform, shown()], ["translate(190 70)", ["GrabbedA 0"]]);
  advance();
  advance();
  assert.deepEqual(sounds, ["babyz-blue-brush-pickup"]);
  // One row higher it reaches above that line: the update pushes UsedA and plays a stroke, and the update that shows
  // the last of its two frames strokes again.
  toy.listeners.pointermove({...HAND, clientX: 318, clientY: 159});
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown()], ["babyz-blue-brush-stroke", 2, ["GrabbedA 0"]]);
  advance();
  assert.deepEqual([sounds.length, shown()], [2, ["UsedA 0"]]);
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown()], ["babyz-blue-brush-stroke", 3, ["UsedA 1"]]);
  // Above the baby's draw rectangle, whose top is 75, with its bottom edge on that top, it strokes nothing.
  toy.listeners.pointermove({...HAND, clientX: 318, clientY: 129});
  for (let update = 0; update < 3; update++) advance();
  assert.deepEqual([sounds.length, shown()], [3, ["UsedA 1"]]);
  // A frame of the baby that does not hold ball 35 is not stroked.
  toy.listeners.pointermove({...HAND, clientX: 318, clientY: 150});
  babyFrame.dataset.hitBalls = "[[0,0,0,20]]";
  advance();
  assert.equal(sounds.length, 3);
  babyFrame.dataset.hitBalls = "[[0,0,0,20],[35,0,-10,5]]";
  advance();
  assert.equal(sounds.length, 4);
  // A slow release shows the dropped and resting frames. The brush keeps its size and the friction 29 to 33 and bounce
  // 15 to 25 it draws.
  toy.listeners.pointerup({...HAND, timeStamp: 1000, clientX: 318, clientY: 150});
  advance();
  advance();
  pagehide();
  assert.deepEqual([sounds.at(-1), shown()], ["babyz-blue-brush-drop", ["RestingA 0"]]);
  assert.deepEqual(JSON.parse(records.get("babyz:Clothes Closet:toy:clothes-closet-blue-brush-closet-1")),
                   {rect: [190, 60, 226, 96], friction: 29, elasticity: 15, size: 40,
                    adjectives: [55, 15, 15, 15, 90, 90]});
});

test("the Blue Brush tests each visitor's own ball 35", () => {
  const sounds = [], {clock, advance} = clockWith(new Map());
  const {toy, scene} = cabinetToy("clothes-closet-blue-brush-closet-1", "blue-brush",
                                  [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["UsedA", 2]], sounds);
  const rect = [75, 60, 125, 125], visitor = {rect, headY: 90};
  const babies = new Map([[{}, {rect: [175, 75, 225, 125], headY: 90}], [{}, visitor], [{}, {rect}]]);
  scene.dispatchEvent = ({detail}) => { if (detail?.heads) detail.babies = babies; };
  bindNurseryToy(toy, clock);
  toy.listeners.pointerdown({...HAND, clientX: 218, clientY: 160});
  advance();
  assert.deepEqual(sounds, ["babyz-blue-brush-pickup"]);
  visitor.headY++;
  advance();
  assert.deepEqual(sounds, ["babyz-blue-brush-pickup", "babyz-blue-brush-stroke"]);
});

test("the Thermometer held over the baby's head reads its illness, one beep for each step it climbs", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(records);
  const steps = Array.from({length: 7}, (_, step) => ["On" + (step + 1), 1]);
  const {toy, shown} = cabinetToy("clothes-closet-thermometer-closet-1", "thermometer",
                                  [["RestingA", 1], ["Off", 1], ["DroppedA", 1], ...steps], sounds,
                                  {toySize: "100", values: {brain5: "60"}});
  bindNurseryToy(toy, clock);
  const beeps = () => sounds.filter(type => type === "babyz-thermometer-beep").length;
  const run = updates => { for (let update = 0; update < updates; update++) advance(); };
  // The hand holds it by (330, 300). Its drawn rectangle (190, 60)-(226, 96) reaches above the line 20 rows above
  // ball 35 and below the top of the baby's draw rectangle: the first update starts at step 0, and the update whose
  // count passes 15 takes step 1, On1, with a beep, which the next update shows.
  toy.listeners.pointerdown({...HAND, clientX: 520, clientY: 360});
  assert.deepEqual([toy.attributes.transform, shown()], ["translate(190 60)", ["Off 0"]]);
  run(16);
  assert.deepEqual([sounds, shown()], [["babyz-thermometer-pickup"], ["Off 0"]]);
  run(1);
  assert.deepEqual([beeps(), shown()], [1, ["Off 0"]]);
  run(1);
  assert.deepEqual(shown(), ["On1 0"]);
  // Moved off the head before the reading, it starts over and keeps showing On1. Back over the head, the first
  // update starts at step 0 again and the seventeenth takes step 1 with another beep.
  toy.listeners.pointermove({...HAND, clientX: 620, clientY: 360});
  run(1);
  toy.listeners.pointermove({...HAND, clientX: 520, clientY: 360});
  run(16);
  assert.deepEqual([beeps(), shown()], [1, ["On1 0"]]);
  run(1);
  assert.equal(beeps(), 2);
  // Sixteen updates later it reads the illness, 60 / 30 + 4 = 6. Once it has read it, off the head it climbs on, one
  // step with a beep every 4 updates, to On6.
  run(16);
  assert.equal(beeps(), 2);
  toy.listeners.pointermove({...HAND, clientX: 620, clientY: 360});
  run(3);
  assert.equal(beeps(), 2);
  run(1);
  assert.equal(beeps(), 3);
  run(1);
  assert.deepEqual(shown(), ["On2 0"]);
  run(16);
  assert.deepEqual([beeps(), shown()], [7, ["On6 0"]]);
  run(20);
  assert.deepEqual([beeps(), shown()], [7, ["On6 0"]]);
  // The release lies it down through DroppedA to RestingA. It keeps the friction 60 to 64 and bounce 50 to 60 it
  // draws.
  toy.listeners.pointermove({...HAND, timeStamp: 1500, clientX: 620, clientY: 360});
  toy.listeners.pointerup({...HAND, timeStamp: 2000, clientX: 620, clientY: 360});
  assert.deepEqual(shown(), ["DroppedA 0"]);
  advance();
  advance();
  pagehide();
  assert.deepEqual([sounds.at(-1), beeps(), shown()], ["babyz-thermometer-drop", 7, ["RestingA 0"]]);
  const record = records.get("babyz:Clothes Closet:toy:clothes-closet-thermometer-closet-1");
  const {friction, elasticity} = JSON.parse(record);
  assert.deepEqual([friction, elasticity], [60, 50]);
});

test("the Thermometer restarts on a different head and reads the first one it touches in drawing order", () => {
  const sounds = [], {clock, advance} = clockWith(new Map());
  const steps = Array.from({length: 7}, (_, step) => ["On" + (step + 1), 1]);
  const {toy, shown, scene} = cabinetToy("clothes-closet-thermometer-closet-1", "thermometer",
                                        [["RestingA", 1], ["Off", 1], ["DroppedA", 1], ...steps], sounds,
                                        {toySize: "100", values: {brain5: "0"}});
  const rect = [75, 60, 125, 125];
  const babies = new Map([
    [{style: {zIndex: "12"}}, {rect, headY: 90, illness: 30}],
    [{style: {zIndex: "2"}}, {rect: [175, 60, 225, 125], headY: 90, illness: 0}],
    [{style: {zIndex: "3"}}, {rect, headY: 90, illness: 90}],
  ]);
  scene.dispatchEvent = ({detail}) => { if (detail?.heads) detail.babies = babies; };
  bindNurseryToy(toy, clock);
  const run = count => { for (let i = 0; i < count; i++) advance(); };
  const beeps = () => sounds.filter(sound => sound === "babyz-thermometer-beep").length;
  toy.listeners.pointerdown({...HAND, clientX: 520, clientY: 360});
  run(17);
  assert.equal(beeps(), 1);
  // Switch heads with no empty update in between. The first baby is now a miss on every scan.
  toy.listeners.pointermove({...HAND, clientX: 420, clientY: 360});
  run(16);
  assert.equal(beeps(), 1);
  run(1);
  assert.equal(beeps(), 2);
  run(16 + 6 * 4 + 1);
  assert.deepEqual([beeps(), shown()], [8, ["On7 0"]]);
});

test("a new baby, whose illness is 0, reads 4 on the Thermometer, and a grab after a release starts over", () => {
  const records = new Map(), sounds = [];
  const {clock, advance} = clockWith(records);
  const steps = Array.from({length: 7}, (_, step) => ["On" + (step + 1), 1]);
  const {toy, shown} = cabinetToy("clothes-closet-thermometer-closet-1", "thermometer",
                                  [["RestingA", 1], ["Off", 1], ["DroppedA", 1], ...steps], sounds, {toySize: "100"});
  bindNurseryToy(toy, clock);
  const beeps = () => sounds.filter(type => type === "babyz-thermometer-beep").length;
  const run = updates => { for (let update = 0; update < updates; update++) advance(); };
  toy.listeners.pointerdown({...HAND, clientX: 520, clientY: 360});
  run(33);
  assert.equal(beeps(), 1);
  run(13);
  assert.deepEqual([beeps(), shown()], [4, ["On4 0"]]);
  run(20);
  assert.equal(beeps(), 4);
  // Let go and taken again over the head, it shows Off and needs its seventeen updates to step 1 again.
  toy.listeners.pointerup({...HAND, timeStamp: 2000, clientX: 520, clientY: 360});
  run(2);
  toy.listeners.pointerdown({...HAND, timeStamp: 3000, clientX: 520, clientY: 360});
  assert.deepEqual(shown(), ["Off 0"]);
  run(16);
  assert.equal(beeps(), 4);
  run(1);
  assert.equal(beeps(), 5);
});

test("the hand takes the Medicine Bottle only by its bottom 40 rows, and it shows its CapOn groups", () => {
  const sounds = [];
  const {clock, advance} = clockWith(new Map());
  // A bottle 36 wide and 81 tall drawn over (100, 100)-(136, 181).
  const {toy, scene, shown} = cabinetToy("clothes-closet-medicine-bottle-closet-1", "medicine-bottle",
                                         [["RestingCapOn", 1], ["GrabbedCapOn", 1], ["DroppedCapOn", 1]], sounds,
                                         {size: [36, 81], transform: "translate(100 100)", toySize: "100"});
  bindNurseryToy(toy, clock);
  // A press above the bottom 40 rows takes the dropper out of a bottle that holds it, in a room that carries the
  // dropper's model (takeFromCloset). This press has no target in a room, so it takes nothing.
  toy.listeners.pointerdown({...HAND, clientX: 110, clientY: 100});
  toy.listeners.pointerdown({...HAND, clientX: 110, clientY: 140});
  assert.deepEqual([scene.dataset.heldToy, sounds, shown()], [undefined, [], ["RestingCapOn 0"]]);
  // A press in the bottom 40 rows lifts the bottle, which the hand holds by (300, 300).
  toy.listeners.pointerdown({...HAND, clientX: 110, clientY: 141});
  assert.deepEqual([scene.dataset.heldToy, sounds, shown(), toy.attributes.transform],
                   [toy.id, ["babyz-medicine-bottle-pickup"], ["GrabbedCapOn 0"], "translate(-190 -159)"]);
  toy.listeners.pointermove({...HAND, timeStamp: 31, clientX: 400, clientY: 400});
  toy.listeners.pointerup({...HAND, timeStamp: 1000, clientX: 400, clientY: 400});
  assert.deepEqual([scene.dataset.heldToy, sounds.at(-1), shown()],
                   [undefined, "babyz-medicine-bottle-drop", ["DroppedCapOn 0"]]);
  advance();
  assert.deepEqual(shown(), ["RestingCapOn 0"]);
});

// A Clothes Closet 256 by 240 whose floor lies at 180 across its four 64-pixel columns, over quiet ground, with no
// closet that keeps toys, and its toys in page order: the Medicine Bottle, 36 wide and 81 tall over (100, 100)-(136,
// 181), and the hidden model of the Medicine Dropper. The dropper's frames, Full and Empty, lie 10 wide and 40 tall
// about its point, which the hand holds it 15 above, by its ball 4, and its tip, ball 0, lies 18 below. An event a toy
// raises runs the toy's own listener and then the scene's, and `tell` sends a document event that names a toy.
function medicineRoom(travel = false) {
  const toys = [], sounds = [], heard = {}, told = {};
  const surface = {dataset: {floorCell: "64", roomFloors: "180,180,180,180", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const doc = {addEventListener(type, fn) { (told[type] ??= []).push(fn); },
               getElementById: id => toys.find(toy => toy.id === id) ?? null};
  const scene = {
    dataset: {room: "Clothes Closet"},
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    removeEventListener(type, fn) { heard[type] = heard[type].filter(listener => listener !== fn); },
    dispatchEvent(event) {
      sounds.push(event.type);
      for (const fn of heard[event.type] ?? []) fn(event);
    },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      const [, kind] = /data-toy-kind="([\w-]+)"/.exec(selector) ?? [];
      return kind ? toys.find(toy => toy.dataset.toyKind === kind) ?? null : null;
    },
    querySelectorAll: selector => selector === ".movable-toy [role=button]" ? [...toys] :
      toys.filter(toy => selector === `[data-toy-kind="${toy.dataset.toyKind}"]`),
  };
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  doc.createElementNS = () => element({});
  doc.dispatchEvent = event => (told[event.type] ?? []).forEach(fn => fn(event));
  function made(id, dataset, specs, transform) {
    const listeners = {};
    const frames = specs.map(({group, ...attributes}, index) => ({
      name: `${group} 0`,
      ...element({"data-toy-frame": group, ...attributes, ...(index ? {display: "none"} : {})}),
    }));
    const toy = {
      ...element({transform}), id, dataset: {room: "Clothes Closet", ...dataset}, frames, listeners,
      append(frame) {
        frames.push(frame);
        frame.remove = () => frames.splice(frames.indexOf(frame), 1);
      },
      ownerDocument: doc, closest: () => toy.ownerSVGElement.parentElement, setPointerCapture() {},
      addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) {
        listeners[event.type]?.(event);
        if (event.bubbles) toy.ownerSVGElement.parentElement.dispatchEvent(event);
      },
      querySelectorAll(selector) {
        const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
      },
    };
    toy.ownerSVGElement = {
      ...element({}), parentElement: scene, viewBox: {baseVal: {width: 256, height: 240}},
      getScreenCTM: () => ({inverse() {}}), createSVGPoint: () => ({matrixTransform() { return this; }}),
      querySelector: () => toy,
      // The browser's clone keeps the dataset and every attribute, the frames' too.
      cloneNode() {
        const {bound, ...kept} = toy.dataset;
        const copy = made(id, kept, specs, toy.getAttribute("transform"));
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
  const bottleGroups = ["RestingCapOn", "GrabbedCapOn", "DroppedCapOn", "RestingCapOff", "GrabbedCapOff",
                        "DroppedCapOff"].map(group => ({group, x: "0", y: "0", width: "36", height: "81"}));
  const dropperGroups = ["Full", "Empty"].map(group => ({group, x: "-5", y: "-20", width: "10", height: "40",
                                                         "data-hold": "0,-15", "data-tip": "0,18"}));
  const bottle = made("clothes-closet-medicine-bottle-closet-1", {toyKind: "medicine-bottle", toySize: "100"},
                      bottleGroups, "translate(100 100)");
  // The preparer's dropper can suckle, its medicine is 100, it holds its dose and it is not saveable.
  const model = made("clothes-closet-medicine-dropper", {toyKind: "medicine-dropper", suckle: "", medicine: "100",
                                                         dose: "1", unsaved: ""}, dropperGroups, "translate(128 120)");
  model.ownerSVGElement.setAttribute("display", "none");
  toys.push(bottle, model);
  const yard = new EventTarget();
  if (travel) {
    bottle.id = "clothes-closet-medicine-bottle";
    bottle.ownerSVGElement.setAttribute("display", "none");
    yard.dataset = {room: "Back Yard"};
    yard.querySelector = selector => selector === "[data-room-floors]" ? surface : null;
    yard.querySelectorAll = () => [];
    yard.append = svg => { svg.parentElement = yard; };
    const find = doc.getElementById, picture = {firstElementChild: {}};
    doc.getElementById = id => id === "babyz-chest" ? {} : id === "chest-picture-medicine-bottle" ? picture : find(id);
    doc.querySelectorAll = selector => {
      if (selector === "section.house-room") return [{dataset: yard.dataset, querySelector: () => yard}];
      if (selector === ".movable-toy [role=button]") return toys;
      return toys.filter(toy => selector === `.movable-toy [data-toy-kind="${toy.dataset.toyKind}"]`);
    };
    scene.addEventListener("babyz-chest-drop", ({detail}) => {
      assert.equal(detail.frame, picture.firstElementChild);
      detail.slot = 2;
    });
    scene.addEventListener("babyz-chest-restore", ({detail}) => { detail.accepted = true; });
  }
  return {
    doc, scene, bottle, model, yard,
    shown: toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name),
    foley: () => sounds.filter(type => /^babyz-medicine-(bottle|dropper)-/.test(type)),
    tell: (type, toy) => (told[type] ?? []).forEach(fn => fn({detail: {toy: toy.id}})),
    // A press on the bottle, whose target lies in the room's scene.
    press: ([clientX, clientY], timeStamp = 1) => bottle.listeners.pointerdown(
      {...HAND, timeStamp, clientX, clientY, target: {closest: () => scene}}),
  };
}
const DROPPER = "clothes-closet-medicine-dropper-closet-1";

test("a Medicine Bottle travels from the Clothes Closet and dispenses one dose at a time in the Back Yard", () => {
  const records = new Map();
  function house() {
    const room = medicineRoom(true), {clock, advance} = clockWith(records);
    bindNurseryToy(room.bottle, clock);
    bindNurseryToy(room.model, clock);
    restoreMembership(room.doc, clock);
    return {...room, clock, advance};
  }
  const start = house();
  const press = {...HAND, clientX: 400, clientY: 400, target: {closest: () => start.scene}};
  assert.equal(takeFromCloset(start.doc, {toy: "medicine-bottle", pointer: press}, start.clock), true);
  const id = start.bottle.id + "-closet-1", key = "babyz:Clothes Closet:toy:" + id;
  const fresh = start.doc.getElementById(id);
  fresh.listeners.pointerup({...press, timeStamp: 31});
  assert.equal(JSON.parse(records.get(key)).chest, 2);
  const moved = house(), bottle = moved.doc.getElementById(id);
  assert.equal(bottle.dataset.chestSlot, "2");
  assert.equal(bottle.ownerSVGElement.getAttribute("display"), "none");
  const cancelled = {scene: moved.yard, pointer: press};
  bottle.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: cancelled}));
  assert.equal(cancelled.taken, true);
  bottle.listeners.pointercancel(press);
  assert.equal(moved.yard.dataset.heldToy, undefined);
  assert.equal(bottle.dataset.chestSlot, "2");
  assert.equal(bottle.ownerSVGElement.getAttribute("display"), "none");
  assert.equal(JSON.parse(records.get(key)).chest, 2);
  const take = {scene: moved.yard, pointer: press};
  bottle.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
  assert.equal(take.taken, true);
  bottle.listeners.pointerup({...press, timeStamp: 31});
  moved.advance();
  assert.equal(JSON.parse(records.get(key)).destination, "Back Yard");
  const back = house(), unpacked = back.doc.getElementById(id);
  assert.equal(unpacked.closest(".scene"), back.yard);
  assert.equal(unpacked.dataset.chestSlot, undefined);
  const top = {...HAND, clientX: 110, clientY: 120, target: unpacked};
  unpacked.listeners.pointerdown(top);
  const dropper = back.doc.getElementById(DROPPER);
  assert.equal(back.yard.dataset.heldToy, DROPPER);
  assert.equal(back.scene.dataset.heldToy, undefined);
  assert.equal(dropper.closest(".scene"), back.yard);
  assert.deepEqual(back.shown(unpacked), ["RestingCapOff 0"]);
  back.tell("babyz-suckle-sprite-dose", dropper);
  back.tell("babyz-suckle-sprite-end", dropper);
  assert.equal(dropper.dataset.dose, "0");
  dropper.listeners.pointerup({...top, timeStamp: 61});
  assert.deepEqual(back.shown(unpacked), ["RestingCapOn 0"]);
  assert.equal(back.doc.getElementById(DROPPER), null);
  assert.deepEqual(back.foley().slice(-3), ["babyz-medicine-dropper-in", "babyz-medicine-dropper-out",
                                          "babyz-medicine-bottle-drop"]);
  unpacked.listeners.pointerdown({...top, timeStamp: 91});
  const second = back.doc.getElementById(DROPPER);
  assert.equal(second.dataset.dose, "1");
  assert.notEqual(second, dropper);
  const count = back.foley().length;
  back.tell("babyz-suckle-sprite-end", second);
  assert.equal(back.foley().length, count + 1);
  second.listeners.pointerup({...top, clientX: 200, timeStamp: 121});
  assert.equal(second.dataset.chestSlot, undefined);
  assert.equal(back.doc.getElementById(DROPPER), second);
  assert.deepEqual(JSON.parse(records.get("babyz:Clothes Closet:toys")).copies, [id]);
  const reopened = house();
  assert.equal(reopened.doc.getElementById(DROPPER), null);
  assert.deepEqual(reopened.shown(reopened.doc.getElementById(id)), ["RestingCapOn 0"]);
});

function liveMedicineRoom(clock) {
  const room = medicineRoom();
  // Five balls on the depth axis. A quarter turn puts the grip and the tip 24 pixels apart.
  const frame = [24, 18, 12, 6, 0].map(z => [0, 0, z, 0, 0, 0]);
  room.model.dataset.dropperModel = JSON.stringify({
    palette: Array.from({length: 256}, (_, i) => `#${i.toString(16).padStart(2, "0").repeat(3)}`),
    roll: 0, scales: {points: 256, balls: 256}, drawSmallBalls: false, drawLinesBeforeBalls: false,
    frame, balls: frame.map((_, i) => ({diameter: 4, shown: true, fill: i < 2 ? 68 : 40, outline: -1, outlineColor: -1,
                                       fuzz: 0, texture: null})), lines: [], paintBalls: [], textures: [],
  });
  bindLiveModels(room.doc, clock);
  bindNurseryToy(room.bottle, clock);
  bindNurseryToy(room.model, clock);
  return room;
}

test("a held dropper turns toward the open bottle even in a room with no baby", () => {
  const {clock, advance} = clockWith(new Map());
  const room = liveMedicineRoom(clock);
  const pose = new FakeNode("use", {attributes: {display: "none"}});
  pose.closest = () => room.scene;
  const find = room.doc.getElementById;
  room.doc.getElementById = id => id === "baby-touch" ? {} : find(id);
  bindBabyPicking(room.doc, pose, () => {}, clock);
  const turns = [];
  function take(time) {
    room.press([110, 120], time);
    const dropper = room.doc.getElementById(DROPPER);
    const turn = dropper.listeners["babyz-dropper-turn"];
    dropper.listeners["babyz-dropper-turn"] = event => {
      turns.push(event.detail);
      turn(event);
    };
    return dropper;
  }
  const dropper = take(1);
  // The bottle's draw point is (118,140), 22 pixels from the hand.
  advance();
  advance();
  assert.deepEqual(turns, [{yaw: 0, rotationYZ: 0, distance: 22, mouth: null},
                           {yaw: 3, rotationYZ: 3, distance: 22, mouth: null}]);
  room.bottle.ownerSVGElement.setAttribute("display", "none");
  advance();
  assert.equal(turns.length, 2);
  room.bottle.ownerSVGElement.removeAttribute("display");
  dropper.listeners.pointerup({...HAND, clientX: 110, clientY: 120, timeStamp: 100});
  advance();
  assert.equal(room.doc.getElementById(DROPPER), null);
  assert.equal(turns.length, 2);
  const again = take(130);
  advance();
  assert.deepEqual(turns.slice(2), [{yaw: 0, rotationYZ: 0, distance: 22, mouth: null}]);
  again.listeners.pointercancel({...HAND, clientX: 110, clientY: 120, timeStamp: 190});
  advance();
  assert.equal(turns.length, 3);
});

test("a live dropper turns by ball 4 in the hand, attaches by tip 0 and empties on the same pose", () => {
  const {clock} = clockWith(new Map());
  const room = liveMedicineRoom(clock);
  room.press([110, 120]);
  const dropper = room.doc.getElementById(DROPPER);
  const pose = () => dropper.frames.find(f => f.getAttribute("display") !== "none");
  const point = name => {
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(dropper.getAttribute("transform")).map(Number);
    const [px, py] = pose().getAttribute(name).split(",").map(Number);
    return [x + px, y + py];
  };
  const turn = mouth => dropper.dispatchEvent(new CustomEvent("babyz-dropper-turn",
    {detail: {yaw: 64, rotationYZ: 0, distance: 24, mouth}}));
  assert.equal(dropper.dataset.hand, "110,120");
  turn(null);
  assert.deepEqual(point("data-hold"), [110, 120]);
  assert.equal(Math.abs(point("data-tip")[0] - 110), 24);
  assert.match(pose().innerHTML, /#444444/);
  turn([127, 132]);
  assert.deepEqual(point("data-tip"), [127, 132]);
  assert.equal(dropper.dataset.hand, "110,120");
  dropper.listeners.pointermove({...HAND, clientX: 115, clientY: 123, timeStamp: 31});
  assert.deepEqual(point("data-tip"), [127, 132]);
  assert.equal(dropper.dataset.hand, "115,123");
  room.tell("babyz-suckle-sprite-dose", dropper);
  assert.deepEqual(point("data-tip"), [127, 132]);
  assert.match(pose().innerHTML, /#3f3f3f/);
  assert.equal(dropper.frames.length, 3);
  room.tell("babyz-suckle-sprite-end", dropper);
  assert.deepEqual(point("data-hold"), [115, 123]);
  dropper.listeners.pointerup({...HAND, clientX: 110, clientY: 120, timeStamp: 100});
  assert.equal(room.doc.getElementById(DROPPER), null);
  assert.equal(dropper.dataset.hand, undefined);
});

test("a press on the upper part of the capped bottle gives the hand a full dropper, which goes back in", () => {
  const records = new Map();
  const {clock} = clockWith(records);
  const room = medicineRoom();
  bindNurseryToy(room.bottle, clock);
  bindNurseryToy(room.model, clock);
  // The hand holds a new dropper by its ball 4. The bottle stays where it is and shows RestingCapOff, and the
  // dropper plays its foley type 5 and the bottle its type 1.
  room.press([110, 120]);
  const dropper = room.doc.getElementById(DROPPER);
  assert.deepEqual([room.scene.dataset.heldToy, dropper.getAttribute("transform"), room.shown(dropper)],
                   [DROPPER, "translate(110 135)", ["Full 0"]]);
  assert.deepEqual([room.shown(room.bottle), room.foley()],
                   [["RestingCapOff 0"], ["babyz-medicine-dropper-in", "babyz-medicine-bottle-drop"]]);
  // A new dropper draws its size, 55 to 65, and holds its dose. The room keeps no record of it.
  assert.deepEqual([dropper.dataset.toySize, dropper.dataset.dose, records.size], ["55", "1", 0]);
  // The baby's dose empties it, and the end of the suckle plays its foley type 5.
  room.tell("babyz-suckle-sprite-dose", dropper);
  assert.deepEqual([room.shown(dropper), dropper.dataset.dose], [["Empty 0"], "0"]);
  room.tell("babyz-suckle-sprite-end", dropper);
  assert.equal(room.foley().at(-1), "babyz-medicine-dropper-in");
  // Let go where its draw rectangle (105, 115)-(115, 155) overlaps the bottle's, it plays its foley type 7 and goes,
  // and the bottle puts its cap on again with its foley type 1.
  dropper.listeners.pointerup({...HAND, timeStamp: 1000, clientX: 110, clientY: 120});
  assert.deepEqual([room.scene.dataset.heldToy, room.doc.getElementById(DROPPER), room.shown(room.bottle)],
                   [undefined, null, ["RestingCapOn 0"]]);
  assert.deepEqual(room.foley().slice(3), ["babyz-medicine-dropper-out", "babyz-medicine-bottle-drop"]);
  // The next press gives the hand a new dropper with its dose.
  room.press([110, 120], 2000);
  const again = room.doc.getElementById(DROPPER);
  assert.notEqual(again, dropper);
  assert.deepEqual([room.shown(again), again.dataset.dose, room.shown(room.bottle), records.size],
                   [["Full 0"], "1", ["RestingCapOff 0"], 0]);
  // The baby can use the uncapped bottle while the player still holds the dropper.
  room.tell("babyz-toy-baby-hold", room.bottle);
  const before = room.foley().length;
  room.tell("babyz-toy-used", room.bottle);
  assert.deepEqual([room.foley().slice(before), room.shown(room.bottle), room.scene.dataset.heldToy],
                   [["babyz-medicine-bottle-drop"], ["RestingCapOff 0"], again.id]);
});

test("a dropper let go away from the bottle stays out, and the bottle without it goes to the hand at any press", () => {
  const records = new Map();
  const {clock} = clockWith(records);
  const room = medicineRoom();
  bindNurseryToy(room.bottle, clock);
  bindNurseryToy(room.model, clock);
  room.press([110, 120]);
  const dropper = room.doc.getElementById(DROPPER);
  // Let go gently with its draw rectangle at (195, 115)-(205, 155), clear of the bottle, it drops as ToySprite3D's
  // toys do and keeps no record.
  dropper.listeners.pointermove({...HAND, timeStamp: 31, clientX: 200, clientY: 120});
  dropper.listeners.pointerup({...HAND, timeStamp: 61, clientX: 200, clientY: 120});
  assert.deepEqual([room.scene.dataset.heldToy, room.foley().at(-1), room.shown(room.bottle), records.size],
                   [undefined, "babyz-medicine-dropper-drop", ["RestingCapOff 0"], 0]);
  // A press on the upper part of the bottle without its dropper lifts it by (300, 300), and it shows GrabbedCapOff.
  room.press([110, 120], 91);
  assert.deepEqual([room.scene.dataset.heldToy, room.foley().at(-1), room.shown(room.bottle),
                    room.bottle.getAttribute("transform")],
                   [room.bottle.id, "babyz-medicine-bottle-pickup", ["GrabbedCapOff 0"], "translate(-190 -180)"]);
});
