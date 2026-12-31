// Restored Kitchen sippy cups, restored spoons and restored Playroom rattles
// (web/babyz/milk-bottle.mjs, web/babyz/spoon.mjs, web/babyz/kitchen-fridge.mjs, web/babyz/intercom.mjs).
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy, bindToyMotion} from "../../web/babyz/intercom.mjs";
import {bindKitchenCloset} from "../../web/babyz/kitchen-closet.mjs";
import {bindKitchenFridge} from "../../web/babyz/kitchen-fridge.mjs";
import {bindMilkBottle} from "../../web/babyz/milk-bottle.mjs";
import {bindSpoon} from "../../web/babyz/spoon.mjs";
import {memoryStorage} from "./kept-baby-fixture.mjs";
import {clockWith, keptIn} from "./toy-fixture.mjs";

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {
      tagName: tag.toUpperCase(),
      id,
      dataset: {...dataset},
      attributes: {...attributes},
      children: [],
      style: {},
      parent: null,
      listeners: {},
      hidden: false,
      ownerDocument: null,
      ownerSVGElement: null,
    });
    for (const child of children) this.append(child);
  }
  get firstElementChild() { return this.children[0] ?? null; }
  getAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
      if (key in this.dataset) return this.dataset[key];
    }
    return name in this.attributes ? this.attributes[name] : null;
  }
  setAttribute(name, value) {
    const text = String(value);
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
      this.dataset[key] = text;
    } else {
      this.attributes[name] = text;
    }
  }
  removeAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
      delete this.dataset[key];
    } else {
      delete this.attributes[name];
    }
  }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  removeEventListener(type, listener) {
    this.listeners[type] = (this.listeners[type] ?? []).filter(fn => fn !== listener);
  }
  dispatchEvent(event) {
    for (let node = this; node; node = event.bubbles ? node.parent : null) {
      for (const listener of [...(node.listeners[event.type] ?? [])]) listener(event);
    }
    return !event.defaultPrevented;
  }
  append(child) {
    if (child.parent) child.remove();
    this.children.push(child);
    child.parent = this;
    child.propagateContext(this.ownerDocument, this.tagName === "SVG" ? this : this.ownerSVGElement);
  }
  remove() {
    if (!this.parent) return;
    const idx = this.parent.children.indexOf(this);
    if (idx >= 0) this.parent.children.splice(idx, 1);
    this.parent = null;
  }
  after(node) {
    if (!this.parent) return;
    if (node.parent) node.remove();
    this.parent.children.splice(this.parent.children.indexOf(this) + 1, 0, node);
    node.parent = this.parent;
    node.propagateContext(this.ownerDocument, this.parent.tagName === "SVG" ? this.parent : this.parent.ownerSVGElement);
  }
  propagateContext(doc, svg) {
    this.ownerDocument = doc;
    this.ownerSVGElement = this.tagName === "SVG" ? null : svg;
    const childSvg = this.tagName === "SVG" ? this : svg;
    for (const child of this.children) child.propagateContext(doc, childSvg);
  }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(selector) {
    return selector.split(",").some(raw => {
      const part = raw.trim();
      const tokens = part.match(/(?:\[[^\]]+\]|\.[^.[\s]+|#[^.[\s]+|[a-zA-Z][\w-]*)/g);
      if (!tokens || tokens.join("") !== part) return false;
      return tokens.every(token => {
        if (token.startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(token.slice(1));
        if (token.startsWith("#")) return this.id === token.slice(1);
        if (token.startsWith("[")) {
          const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(token);
          if (!m) return false;
          const val = this.getAttribute(m[1]);
          return m[2] === undefined ? val !== null : val === m[2];
        }
        return this.tagName === token.toUpperCase();
      });
    });
  }
  querySelectorAll(selector) {
    return this.descendants().filter(node => node.matches(selector));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node; node = node.parent) if (node.matches(selector)) return node;
    return null;
  }
  setPointerCapture(pointerId) { this.captured = pointerId; }
  hasPointerCapture(pointerId) { return this.captured === pointerId; }
  releasePointerCapture() { this.captured = null; }
  cloneNode(deep = false) {
    const copy = new FakeNode(this.tagName, {id: this.id, dataset: this.dataset, attributes: this.attributes});
    if (this.viewBox) {
      Object.assign(copy, {viewBox: this.viewBox, getScreenCTM: this.getScreenCTM, createSVGPoint: this.createSVGPoint});
    }
    if (deep) {
      for (const child of this.children) copy.append(child.cloneNode(true));
    }
    return copy;
  }
}

const image = (dataset, [x, y, width, height], display) =>
  new FakeNode("image", {dataset, attributes: {x, y, width, height, ...(display ? {display} : {})}});

function makeSvg(children, attrs = {}, dataset = {}) {
  const svg = new FakeNode("svg", {attributes: attrs, dataset, children});
  svg.viewBox = {baseVal: {width: 1024, height: 300}};
  svg.getScreenCTM = () => ({inverse: () => ({})});
  svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  return svg;
}

function makeKitchen(localStorage) {
  const closetContents = new FakeNode("g", {
    dataset: {closetShown: "open"},
    attributes: {display: "none"},
    children: [
      new FakeNode("g", {dataset: {closetItem: "blue-sippy-cup", slot: "0", entry: "0", takes: "blue-sippy-cup"}}),
      new FakeNode("g", {dataset: {closetItem: "green-spoon", slot: "1", entry: "1", takes: "green-spoon"}}),
    ],
  });
  const closet = makeSvg([closetContents], {class: "closet-contents"}, {
    open: "false",
    opening: "400,20,540,120",
    closing: "400,20,415,120",
    slots: "420,30,460,70;465,30,505,70",
    keeps: "milk-bottle,blue-sippy-cup,spoon,green-spoon,banana-food-jar",
    drop: "400,20,540,120",
  });
  closet.id = "kitchen-closet";

  const rows = [[1, 20, 40], [1, 50, 40], [2, 275, 60]];
  const places = JSON.stringify(rows);
  const fridgeShelves = new FakeNode("g", {
    dataset: {fridgeShown: "open"},
    attributes: {display: "none"},
    children: [
      new FakeNode("g", {
        dataset: {stored: "milk-bottle", slot: "0", places},
        attributes: {transform: "translate(20 40)"},
        children: [image({awayFrame: "1"}, [0, 0, 5, 7])],
      }),
      new FakeNode("g", {
        dataset: {stored: "banana-food-jar", food: "banana-food-jar", places},
        attributes: {display: "none"},
        children: [image({awayFrame: "1"}, [0, 0, 5, 7])],
      }),
    ],
  });
  const leftCabinet = new FakeNode("g", {dataset: {leftShown: "open"}, attributes: {display: "none"}});
  const sippyShelfModel = new FakeNode("g", {
    dataset: {bottleShelf: "blue-sippy-cup", places},
    children: ["0", "1", "2"].map(awayFrame => image({awayFrame}, [0, 0, 5, 7])),
  });
  const spoonShelfModel = new FakeNode("g", {
    dataset: {caseable: "green-spoon", places},
    children: ["0", "1", "2"].map(awayFrame => image({awayFrame}, [0, 0, 5, 7])),
  });
  const fridge = makeSvg([fridgeShelves, leftCabinet, sippyShelfModel, spoonShelfModel], {}, {
    open: "false",
    container: "0,0,100,100",
    opening: "0,0,100,100",
    closing: "0,0,5,100",
    slots: "10,30,35,55;40,30,65,55",
    leftOpen: "false",
    leftContainer: "210,0,300,100",
    leftOpening: "210,0,300,100",
    leftClosing: "210,0,220,100",
    leftSlots: "260,30,290,60",
  });
  fridge.id = "kitchen-fridge";

  // Stock Milk Bottle + restored Blue Sippy Cup model.
  function bottleNode(id, kind, model = false) {
    return new FakeNode("g", {
      id,
      dataset: {
        bottleKind: kind,
        ...(model ? {bottleModel: ""} : {}),
        holdBall: "0,0",
        nippleBall: "0,-10",
        drawRect: "-10,-15,10,15",
        flavor: "5",
        medicine: "-1",
      },
      attributes: {display: "none", transform: "translate(100 100)"},
      children: [
        new FakeNode("rect", {attributes: {x: "-10", y: "-15", width: "20", height: "30"}}),
        new FakeNode("g", {dataset: {bottlePose: "whole"}}),
      ],
    });
  }
  const milkView = makeSvg([bottleNode("milk-bottle", "milk-bottle", false)], {class: "movable-toy"});
  const sippyView = makeSvg([bottleNode("blue-sippy-cup", "blue-sippy-cup", true)], {class: "movable-toy"});

  // Stock Spoon + restored Green Spoon model.
  function spoonNode(id, kind) {
    return new FakeNode("g", {
      id,
      dataset: {
        ...(kind !== "spoon" ? {spoonKind: kind} : {}),
        holdBall: "0,0",
        mouthBall: "0,14",
        dipBall: "0,10",
        drawRect: "-5,-10,5,20",
        food: "",
      },
      attributes: {display: "none", transform: "translate(0 0)"},
      children: [
        new FakeNode("rect", {attributes: {x: "-5", y: "-10", width: "10", height: "30"}}),
        new FakeNode("g", {dataset: {spoonPose: "empty"}}),
        new FakeNode("g", {dataset: {spoonPose: "bitten"}, attributes: {display: "none"}}),
        new FakeNode("g", {dataset: {spoonPose: "full-banana-food-jar"}, attributes: {display: "none"}}),
      ],
    });
  }
  const spoonView = makeSvg([spoonNode("spoon", "spoon")], {class: "movable-toy"});
  const greenSpoonView = makeSvg([spoonNode("green-spoon", "green-spoon")], {class: "movable-toy"});

  // One food jar on the Kitchen floor for dipping the Green Spoon.
  const jar = new FakeNode("g", {
    id: "banana-food-jar",
    dataset: {holdMagic: "10,15", flavor: "0", capacity: "5", taken: "0", foodKind: "banana-food-jar"},
    attributes: {transform: "translate(150 200)"},
    children: [
      new FakeNode("rect", {attributes: {x: "0", y: "0", width: "30", height: "30"}}),
      image({foodFrame: "resting"}, [0, 0, 30, 30]),
    ],
  });
  const jarView = makeSvg([jar], {class: "movable-toy"});
  const pose = new FakeNode("use", {id: "room-entry-pose", dataset: {roomFloors: "250,250,250", floorCell: "200"}});
  const scene = new FakeNode("div", {
    dataset: {room: "Kitchen"},
    attributes: {class: "scene"},
    children: [closet, fridge, pose, milkView, sippyView, spoonView, greenSpoonView, jarView],
  });
  const doc = new FakeNode("document");
  doc.ownerDocument = doc;
  doc.append(scene);
  doc.createElementNS = (_, tag) => new FakeNode(tag);
  doc.getElementById = id => doc.descendants().find(node => node.id === id) ?? null;

  const timers = [];
  const clock = {
    localStorage,
    Math: {random: () => 0},
    setTimeout(fn) { timers.push(fn); return fn; },
    clearTimeout(fn) { const i = timers.indexOf(fn); if (i >= 0) timers.splice(i, 1); },
    addEventListener() {},
  };
  bindKitchenCloset(doc, clock);
  bindMilkBottle(doc, clock);
  bindSpoon(doc, clock);
  bindKitchenFridge(doc, clock);
  bindToyMotion(doc, clock);

  const ptr = (type, target, x, y, t = 10, id = 1) => ({
    type, target, clientX: x, clientY: y, timeStamp: t, pointerId: id, isPrimary: true, button: 0, bubbles: true,
  });
  return {
    doc, scene, closet, fridge, jar, timers,
    drain() { while (timers.length) timers.shift()(); },
    press: (target, x, y, t = 10, id = 1) => target.dispatchEvent(ptr("pointerdown", target, x, y, t, id)),
    move: (target, x, y, t = 40, id = 1) => target.dispatchEvent(ptr("pointermove", target, x, y, t, id)),
    up: (target, x, y, t = 70, id = 1) => target.dispatchEvent(ptr("pointerup", target, x, y, t, id)),
  };
}

test("a restored sippy cup can be taken from the food closet, stored in the refrigerator and restored across reload", () => {
  const storage = memoryStorage();
  const first = makeKitchen(storage);

  // Open the food closet and refrigerator.
  first.press(first.scene, 450, 50, 10, 1);
  assert.equal(first.closet.dataset.open, "true");
  first.press(first.scene, 50, 50, 20, 1);
  assert.equal(first.fridge.dataset.open, "true");

  // Take a Blue Sippy Cup from slot 0 of the food closet and drop it into slot 1 of the refrigerator.
  first.press(first.scene, 440, 50, 30, 2);
  const cup = first.scene.querySelector('[data-bottle-kind="blue-sippy-cup"]');
  assert.ok(cup);
  assert.equal(first.scene.dataset.heldToy, cup.id);
  const hit = cup.querySelector("rect");
  first.move(hit, 50, 40, 60, 2);
  first.up(hit, 50, 40, 90, 2);
  first.drain();
  assert.equal(first.scene.querySelector('[data-bottle-kind="blue-sippy-cup"]'), null);
  assert.ok(first.fridge.querySelector('[data-stored="blue-sippy-cup"][data-slot="1"]'));

  // Reload and confirm the Blue Sippy Cup stayed on refrigerator slot 1, then take it out onto the floor.
  const second = makeKitchen(storage);
  assert.ok(second.fridge.querySelector('[data-stored="blue-sippy-cup"][data-slot="1"]'));
  assert.ok(second.fridge.querySelector('[data-stored="milk-bottle"][data-slot="0"]'));
  second.press(second.scene, 50, 40, 10, 3);
  const taken = second.scene.querySelector('[data-bottle-kind="blue-sippy-cup"]');
  assert.ok(taken);
  const takenHit = taken.querySelector("rect");
  second.move(takenHit, 250, 200, 40, 3);
  second.up(takenHit, 250, 200, 70, 3);
  second.drain();

  // Reload again and verify the Blue Sippy Cup stays on the floor as its own kind.
  const third = makeKitchen(storage);
  const floorCup = third.scene.querySelector('[data-bottle-kind="blue-sippy-cup"]');
  assert.ok(floorCup);
  assert.equal(floorCup.getAttribute("display"), null);
});

test("a restored spoon can be taken from the food closet, dipped in food, shelved in a cabinet and restored across reload", () => {
  const storage = memoryStorage();
  const first = makeKitchen(storage);

  // Open the food closet and left wall cabinet.
  first.press(first.scene, 450, 50, 10, 1);
  first.press(first.scene, 250, 50, 20, 1);
  assert.equal(first.fridge.dataset.leftOpen, "true");

  // Take a Green Spoon from slot 1 of the food closet, dip it in the Banana Food Jar, then drop it on the floor.
  first.press(first.scene, 480, 50, 30, 2);
  const spoon = first.doc.getElementById("green-spoon");
  assert.ok(spoon);
  assert.equal(spoon.dataset.spoonKind, "green-spoon");
  const hit = spoon.querySelector("rect");
  // Jar is at (150..180, 200..230), dipBall is (0, 10) so holding hand at (165, 205) puts dipBall at (165, 215).
  first.move(hit, 165, 205, 60, 2);
  for (const fn of first.timers.splice(0)) fn();
  assert.equal(spoon.dataset.food, "banana-food-jar");
  assert.equal(spoon.querySelector('[data-spoon-pose="full-banana-food-jar"]').getAttribute("display"), null);
  first.move(hit, 275, 45, 90, 2);
  first.up(hit, 275, 45, 120, 2);
  first.drain();

  // The Green Spoon landed in the left cabinet slot (slot 2) as its own stored item.
  assert.ok(first.fridge.querySelector('[data-stored="green-spoon"][data-slot="2"]'));

  // Reload and verify the Green Spoon stayed in the cabinet, then pull it out onto the floor.
  const second = makeKitchen(storage);
  assert.ok(second.fridge.querySelector('[data-stored="green-spoon"][data-slot="2"]'));
  second.press(second.scene, 275, 45, 10, 3);
  const out = second.doc.getElementById("green-spoon");
  assert.ok(out);
  assert.equal(out.getAttribute("display"), null);
  const outHit = out.querySelector("rect");
  second.move(outHit, 250, 200, 40, 3);
  second.up(outHit, 250, 200, 70, 3);
  second.drain();

  // Reload again and confirm the Green Spoon restores on the floor while the stock Spoon stays hidden.
  const third = makeKitchen(storage);
  assert.equal(third.doc.getElementById("green-spoon").getAttribute("display"), null);
  assert.equal(third.doc.getElementById("spoon").getAttribute("display"), "none");
});

test("restored rattles turn, shake and save their bounce across reload like the stock Rattle", () => {
  for (const kind of ["amoeba-rattle", "polka-dot-rattle"]) {
    const records = new Map(), sounds = [];
    const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
    const frames = Array.from({length: 256}, (_, i) => i - 128).map(roll => new FakeNode("image", {
      dataset: {toyFrame: "Turn", roll: String(roll), hold: "0,0"},
      attributes: {x: "-12", y: "-12", width: "24", height: "24", ...(roll === -64 ? {} : {display: "none"})},
    }));
    const rattle = new FakeNode("g", {
      id: `playroom-${kind}`,
      dataset: {room: "Playroom", toyKind: kind, rattleModel: "{}"},
      attributes: {role: "button", transform: "translate(150 200)"},
      children: frames,
    });
    const view = makeSvg([rattle], {class: "movable-toy"});
    const floor = new FakeNode("use", {dataset: {roomFloors: "260,260,260", floorCell: "200"}});
    const scene = new FakeNode("div", {dataset: {room: "Playroom"}, attributes: {class: "scene"}, children: [floor, view]});
    const doc = new FakeNode("document");
    doc.ownerDocument = doc;
    doc.append(scene);
    doc.getElementById = () => null;
    for (const type of [`babyz-${kind}-pickup`, `babyz-${kind}-shake`, `babyz-${kind}-drop`]) {
      scene.addEventListener(type, () => sounds.push(type));
    }
    bindNurseryToy(rattle, clock);
    const press = (type, x, y, t) => rattle.dispatchEvent({
      type, target: rattle, clientX: x, clientY: y, timeStamp: t, pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0,
    });
    press("pointerdown", 150, 200, 10);
    press("pointermove", 190, 200, 40);
    advance();
    press("pointerup", 190, 200, 70);
    advance();
    pagehide();
    assert.ok(sounds.includes(`babyz-${kind}-pickup`), kind);
    assert.ok(sounds.includes(`babyz-${kind}-shake`), kind);
    assert.ok(records.has(`babyz:Playroom:toy:playroom-${kind}`), kind);
  }
});
