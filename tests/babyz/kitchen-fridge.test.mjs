import assert from "node:assert/strict";
import test from "node:test";
import {bindKitchenFridge, gentle, inside, settledTranslation} from "../../web/babyz/kitchen-fridge.mjs";

test("rectangles take their left and top edges, and a release is gentle below 30", () => {
  for (const [point, expected] of [[[10, 20], true], [[29, 39], true], [[30, 25], false], [[15, 40], false],
                                   [[9, 25], false], [[15, 19], false]]) {
    assert.equal(inside([10, 20, 30, 40], point), expected, String(point));
  }
  // A move of exactly 30 is not below 30.
  assert.equal(gentle([18, 23], [0, 0]), true);
  assert.equal(gentle([18, 24], [0, 0]), false);
  assert.equal(gentle([0, 30], [0, 1]), true);
  // The rectangle spans y -10 to 20 in the food's own coordinates.
  assert.deepEqual(settledTranslation([10, 50], [-5, -10, 5, 20], 90), [10, 71]);
  assert.deepEqual(settledTranslation([10, 71], [-5, -10, 5, 20], 90), [10, 71]);
  assert.deepEqual(settledTranslation([10, 120], [-5, -10, 5, 20], 90), [10, 120]);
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

// An authored refrigerator: the door's rectangle (10, 20)-(80, 120), six slots in two rows, a bottle in slot 0 and a
// jar in slot 2 that a slot of the first row shows in its away frame 1 and of the second in frame 2. localStorage is
// the browser's storage the page keeps its foods in, if any.
function kitchen(localStorage = undefined) {
  const places = [[1, -100, -40], [1, -85, -40], [1, -70, -40], [2, -100, 0], [2, -85, 0], [2, -70, 0]];
  const awayOne = image({awayFrame: "1"}, [170, 60, 10, 10]), awayTwo = image({awayFrame: "2"}, [170, 90, 12, 10], "none");
  const jarStored = new FakeNode("g", {dataset: {stored: "banana-food-jar", slot: "2", food: "banana-food-jar",
                                             places: JSON.stringify(places)},
                                   attributes: {transform: "translate(-70 -40)"}, children: [awayOne, awayTwo]});
  const bottleStored = new FakeNode("g", {dataset: {stored: "milk-bottle", slot: "0"}, attributes: {transform: "translate(1 2)"}});
  const contents = new FakeNode("g", {dataset: {fridgeShown: "open"}, attributes: {display: "none"},
                                  children: [bottleStored, jarStored]});
  const fridge = new FakeNode("svg", {id: "kitchen-fridge", dataset: {
    open: "false", container: "10,20,80,120", opening: "28,20,80,120", closing: "10,20,20,120;70,20,80,120",
    slots: "30,30,45,60;46,30,60,60;61,30,75,60;30,70,45,100;46,70,60,100;61,70,75,100"}, children: [contents]});
  fridge.viewBox = {baseVal: {width: 400, height: 300}};
  fridge.getScreenCTM = () => ({inverse: () => ({})});
  fridge.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  const shut = new FakeNode("img", {dataset: {fridgeShown: "shut"}});
  const opened = new FakeNode("img", {dataset: {fridgeShown: "open"}});
  opened.hidden = true;
  const magnets = new FakeNode("img", {dataset: {fridgeShown: "shut"}});
  // The floor lies at y 200 under every column.
  const pose = new FakeNode("use", {id: "room-entry-pose", dataset: {roomFloors: "200,200,200,200", floorCell: "100"}});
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
  const timers = [];
  const clock = {
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    localStorage,
  };
  const events = [];
  for (const type of ["babyz-fridge-door", "babyz-fridge-food-pickup", "babyz-fridge-food-drop"]) {
    doc.addEventListener(type, event => events.push([type.replace("babyz-fridge-", ""), event.detail]));
  }
  bindKitchenFridge(doc, clock);
  const pointer = (type, [clientX, clientY], timeStamp, target) =>
    ({type, clientX, clientY, timeStamp, target, pointerId: 1, isPrimary: true, button: 0, bubbles: true});
  const at = (node, type, point, timeStamp) => node.dispatchEvent(pointer(type, point, timeStamp, node));
  return {
    fridge, contents, jarStored, bottleStored, awayOne, awayTwo, shut, opened, magnets, jar, hit, frames, scene,
    carried, timers, events,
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

test("the hand takes a food out of its slot, carries it at its hold magic and sets it down on the floor", () => {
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
  // Released gently far from the refrigerator, the food falls to the floor at y 200: its resting bottom, 337, goes
  // to 201.
  k.move([150, 100], 1100);
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -200)");
  k.release([150, 100], 1200);
  assert.equal(k.jar.getAttribute("transform"), "translate(-150 -136)");
  assert.equal(k.jar.dataset.held, undefined);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.deepEqual(k.events.at(-1), ["food-drop", {food: "banana-food-jar"}]);
  // Dropped0, then Resting0.
  assert.equal(k.frames[2].getAttribute("display"), null);
  k.tick();
  assert.deepEqual(k.visibleFrames(), ["dropped"]);
  assert.equal(k.frames[3].getAttribute("display"), null);
  k.tick();
  assert.deepEqual(k.visibleFrames(), ["resting"]);
  assert.deepEqual(k.timers, []);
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
  // A fast release over an empty slot sets the food down instead, without the drop sound: the hand moved from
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
  // A gentle release with the hand over the filled slot 0 sets it down too, with the drop sound.
  k.pressJar([30, 180], 4000);
  k.move([35, 40], 4100);
  k.release([35, 41], 4110);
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

test("a reload puts the food back where the hand left it, in a slot or on the floor, or keeps it in the closet", () => {
  const records = new Map();
  let k = kitchen(storage(records));
  k.press([40, 50]);
  // A cancelled hold leaves the jar in its slot.
  k.press([62, 40], 1000);
  k.cancel(1050);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")), [{id: "banana-food-jar", slot: 2}]);
  // Set down at translate(-150 -136), its resting rectangle (267, 289)-(310, 337) lies at (117, 153)-(160, 201).
  k.press([62, 40], 1100);
  k.move([150, 100], 1200);
  k.release([150, 100], 1300);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:foods")), [{id: "banana-food-jar", rect: [117, 153, 160, 201]}]);
  // After a reload it rests there, its slot is empty and the bottle stays in slot 0.
  k = kitchen(storage(records));
  assert.deepEqual([k.jar.getAttribute("display"), k.jar.getAttribute("transform"), k.visibleFrames()],
                   [null, "translate(-150 -136)", ["resting"]]);
  assert.deepEqual([k.jarStored.getAttribute("display"), k.bottleStored.getAttribute("display")], ["none", null]);
  assert.deepEqual(k.timers, []);
  k.press([40, 50]);
  k.press([62, 40], 2000);
  assert.equal(k.jar.dataset.held, undefined);
  // From the floor into slot 4, which a reload shows in the second row's frame at that slot's offset.
  k.pressJar([150, 164], 5000);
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
