import assert from "node:assert/strict";
import test from "node:test";
import { restoreRoomToys } from "../../web/babyz/backup.mjs";
import { bindToyChest } from "../../web/babyz/chest.mjs";
import { bindClosetDrops, closetTaking } from "../../web/babyz/closet.mjs";
import { bindDolls } from "../../web/babyz/doll.mjs";
import { bindDrawOrder } from "../../web/babyz/draw-order.mjs";
import { bindBabyPicking, createBabyState, handFedFullChance, offeredPoint } from "../../web/babyz/entry-playback.mjs";
import { bindNurseryToy, bindToyMotion, toyTurns } from "../../web/babyz/intercom.mjs";
import { bindKitchenCloset, inside as closetInside, TAKEN_UPDATES } from "../../web/babyz/kitchen-closet.mjs";
import { bindKitchenFridge, foodLevel } from "../../web/babyz/kitchen-fridge.mjs";
import { bindMilkBottle } from "../../web/babyz/milk-bottle.mjs";
import { turnedPlace } from "../../web/babyz/live-models.mjs";
import { DIP_UPDATES, bindSpoon, dipResult, holdTranslation, inside } from "../../web/babyz/spoon.mjs";
import { bindToyCars } from "../../web/babyz/toy-car.mjs";
import { memoryStorage } from "./kept-baby-fixture.mjs";
import { lookList } from "./looks-fixture.mjs";
import { roomFile, roomRecord } from "./room-placements-fixture.mjs";

test("the rules of the spoon: its dip, the food levels, the offered spoon and the full chance", () => {
  assert.equal(dipResult(false, 9, 10), "portion");
  assert.equal(dipResult(false, 10, 10), null);
  assert.equal(dipResult(true, 10, 10), "clear");
  assert.equal(DIP_UPDATES, 28);
  assert.deepEqual([0, 1, 5, 6, 8, 9, 10].map(foodLevel), [0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual(holdTranslation([100, 80], [3, -4]), [97, 84]);
  for (const contains of [inside, closetInside]) {
    assert.equal(contains([10, 20, 30, 40], [10, 20]), true);
    assert.equal(contains([10, 20, 30, 40], [30, 25]), false);
    assert.equal(contains([10, 20, 30, 40], [15, 40]), false);
  }
  // The baby's rectangle grown by 50: from x 50 up to 149 and from y 50 up to 159.
  for (const [point, near] of [[[50, 50], true], [[149, 159], true], [[49, 100], false], [[150, 100], false],
                               [[100, 49], false], [[100, 160], false]]) {
    assert.equal(offeredPoint([100, 100, 100, 110], point), near, String(point));
  }
  // (word >> 2) % 100: 96 draws 24, which passes the 25 percent chance, and 100 draws 25, which does not.
  assert.equal(handFedFullChance(95, 50, () => assert.fail("no draw at 95")), false);
  assert.equal(handFedFullChance(96, 30, () => 96), true);
  assert.equal(handFedFullChance(96, 30, () => 100), false);
  assert.equal(handFedFullChance(96, 29, () => 16), true);
  assert.equal(handFedFullChance(96, 29, () => 20), false);
});

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {tagName: tag.toUpperCase(), id, dataset: {...dataset}, attributes: {...attributes}, children, style: {},
                         parent: null, listeners: {}, hidden: false});
    for (const child of children) child.parent = this;
  }
  get firstElementChild() { return this.children[0]; }
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  removeEventListener(type, listener) {
    this.listeners[type] = this.listeners[type].filter(fn => fn !== listener);
  }
  dispatchEvent(event) {
    for (let node = this; node; node = event.bubbles ? node.parent : null) {
      for (const listener of node.listeners[event.type] ?? []) listener(event);
    }
    return true;
  }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(selector) {
    return selector.split(",").some(part => {
      const compound = /^(\.[\w-]+)(\[.+\])$/.exec(part.trim());
      if (compound) return this.matches(compound[1]) && this.matches(compound[2]);
      const data = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(part.trim());
      if (data) {
        const key = data[1].replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
        return key in this.dataset && (data[2] === undefined || this.dataset[key] === data[2]);
      }
      if (part.trim().startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(part.trim().slice(1));
      if (part.trim().startsWith("#")) return this.id === part.trim().slice(1);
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
  cloneNode(deep) {
    const copy = new FakeNode(this.tagName, {id: this.id, dataset: this.dataset, attributes: this.attributes,
                                            children: deep ? this.children.map(child => child.cloneNode(true)) : []});
    if (this.viewBox) Object.assign(copy, {viewBox: this.viewBox, getScreenCTM: this.getScreenCTM,
                                         createSVGPoint: this.createSVGPoint});
    return copy;
  }
  append(child) {
    if (child.parent) child.remove();
    this.children.push(child);
    child.parent = this;
  }
  remove() {
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  after(node) {
    this.parent.children.splice(this.parent.children.indexOf(this) + 1, 0, node);
    node.parent = this.parent;
  }
}

const image = (dataset, [x, y, width, height], display) =>
  new FakeNode("image", {dataset, attributes: {x, y, width, height, ...(display ? {display} : {})}});

// An authored Kitchen: a food closet whose door spans (400, 20)-(540, 120) with three slots, the Spoon in slot 0, a
// Sponge in slot 1 and a Peas Food Jar in slot 2, which takes the Spoon and both jars back over the same rectangle, a
// jar of capacity 3 out of the refrigerator, the model of the Peas Food Jar and the Spoon, held at its ball 0, dipping
// with ball 18 at (0, 10) of its own coordinates. Every frame of the jars starts hidden, as on the page.
// localStorage is the browser's storage the page keeps its foods in, if any.
function kitchen(localStorage = undefined, tray = false, spoonModel = null, coldBottle = false, bottleModel = null,
                 placement = null, wallWidth = 0, microwave = null, nursery = null, chest = false, fullShelves = false,
                 cribDrop = null, foodKind = "banana-food-jar") {
  const spoonItem = new FakeNode("g", {dataset: {closetItem: "spoon", slot: "0", entry: "0", takes: "spoon"}});
  const spongeItem = new FakeNode("g", {dataset: {closetItem: "sponge", slot: "1", entry: "1"}});
  const peasItem = new FakeNode("g", {dataset: {closetItem: "peas-food-jar", slot: "2", entry: "2",
                                                takes: "peas-food-jar"}});
  const contents = new FakeNode("g", {dataset: {closetShown: "open"}, attributes: {display: "none"},
                                      children: [spoonItem, spongeItem, peasItem]});
  const closet = new FakeNode("svg", {id: "kitchen-closet", attributes: {class: "closet-contents"}, dataset: {
    open: "false", opening: "400,20,540,120", closing: "400,20,415,120;498,20,505,120;530,20,540,120",
    slots: "420,30,460,70;460,30,497,70;420,75,460,110", keeps: `${foodKind},peas-food-jar,spoon`,
    drop: "400,20,540,120"}, children: [contents]});
  const shut = new FakeNode("img", {dataset: {closetShown: "shut"}});
  const opened = new FakeNode("img", {dataset: {closetShown: "open"}});
  opened.hidden = true;
  const jarFrames = [image({foodFrame: "resting"}, [0, 0, 20, 30], "none"), image({foodFrame: "eating-0"}, [0, 2, 20, 28], "none"),
                     image({foodFrame: "resting-1"}, [0, 4, 20, 26], "none"), image({foodFrame: "grabbed"}, [0, 0, 20, 30], "none"),
                     image({foodFrame: "grabbed-1"}, [0, 4, 20, 26], "none")];
  const jarHit = new FakeNode("rect", {attributes: {x: "0", y: "0", width: "20", height: "30"}});
  const jar = new FakeNode("g", {id: foodKind, dataset: {holdMagic: "10,15", flavor: "0", capacity: "3", taken: "0", foodKind},
                                 attributes: {transform: "translate(100 170)"}, children: [jarHit, ...jarFrames]});
  const stored = new FakeNode("g", {dataset: {stored: foodKind, slot: "0", food: foodKind,
                                              places: "[[0,0,0]]"}, attributes: {display: "none"}});
  const shelves = new FakeNode("g", {dataset: {fridgeShown: "open"}, attributes: {display: "none"}, children: [stored]});
  const fridge = new FakeNode("svg", {id: "kitchen-fridge", dataset: {open: "false", container: "0,0,1,1",
                                                                       opening: "0,0,1,1", closing: "", slots: "0,0,1,1"},
                                      children: [shelves]});
  if (coldBottle) {
    Object.assign(fridge.dataset, {container: "0,0,100,100", opening: "0,0,100,100",
                                  slots: "10,30,35,55;40,30,65,55;10,60,35,85", freezerOpen: "false",
                                  freezerContainer: "100,0,210,100", freezerOpening: "122,0,210,100",
                                  freezerClosing: "100,0,115,100;195,0,210,100",
                                  freezerSlots: "110,30,135,55;140,30,165,55;170,30,195,55"});
    fridge.append(new FakeNode("g", {dataset: {freezerShown: "open"}, attributes: {display: "none"}}));
    const rows = [[1,20,40],[1,50,40],[2,20,70],[0,120,40],[0,150,40],[0,180,40]];
    if (fullShelves) {
      fridge.dataset.slots += (";" + fridge.dataset.slots).repeat(2);
      rows.splice(3, 0, ...rows.slice(0, 3), ...rows.slice(0, 3));
    }
    if (wallWidth) {
      // The left shelf overlaps the right closing strip by two columns.
      Object.assign(fridge.dataset, {
        leftOpen: "false", leftContainer: "210,0,300,100", leftOpening: "210,0,300,100",
        leftClosing: "210,0,222,100;288,0,300,100", leftSlots: "260,30,290,60", leftFirst: "medicine-bottle",
        middleOpen: "false", middleContainer: "300,0,390,100", middleOpening: "300,0,390,100",
        middleClosing: "300,0,312,100;378,0,390,100", middleSlots: "330,30,360,60", middleFirst: "sponge",
      });
      rows.push([2, 275, 60], [2, 345, 60]);
      for (const name of ["left", "middle"]) {
        fridge.append(new FakeNode("g", {dataset: {[name + "Shown"]: "open"}, attributes: {display: "none"}}));
      }
      for (const caseable of ["sponge", "medicine-bottle", "rag", "spoon"]) {
        fridge.append(new FakeNode("g", {dataset: {caseable, places: JSON.stringify(rows)},
          children: ["0", "1", "2"].map(awayFrame => image({awayFrame}, [0, 0, 4, 6]))}));
      }
      for (const shelfKind of ["ducky", "pink-rag-doll"]) {
        fridge.append(new FakeNode("g", {dataset: {shelfKind, places: JSON.stringify(rows)},
          children: ["0", "1", "2"].map(awayFrame => image({awayFrame}, [0, 0, 5, 7]))}));
      }
    }
    const places = JSON.stringify(rows);
    Object.assign(stored.dataset, {slot: "1", places});
    stored.removeAttribute("display");
    jar.setAttribute("display", "none");
    shelves.append(new FakeNode("g", {dataset: {stored: "milk-bottle", slot: "0", places},
      attributes: {transform: "translate(20 40)"}, children: [
        image({awayFrame: "0"}, [0, 0, 4, 6], "none"), image({awayFrame: "1"}, [0, 0, 5, 7]),
        image({awayFrame: "2"}, [0, 0, 6, 8], "none")]}));
  }
  // The model of the Peas Food Jar: hidden, with its stored frames beside it.
  const peasFrames = ["grabbed", "dropped", "resting"].map(foodFrame => image({foodFrame}, [0, 0, 20, 30], "none"));
  const peas = new FakeNode("g", {id: "peas-food-jar", dataset: {holdMagic: "10,15", flavor: "0", capacity: "10", taken: "0",
                                                                 foodKind: "peas-food-jar", foodModel: ""},
                                  attributes: {display: "none", transform: "translate(0 0)"},
                                  children: [new FakeNode("rect", {attributes: {x: "0", y: "0", width: "20", height: "30"}}),
                                             ...peasFrames]});
  const peasStored = new FakeNode("g", {dataset: {food: "peas-food-jar", places: "[[0,0,0]]"}, attributes: {display: "none"}});
  if (coldBottle) peasStored.dataset.places = stored.dataset.places;
  if (microwave) {
    fridge.append(microwave);
    for (const food of [stored, peasStored]) {
      food.append(image({awayFrame: "0"}, [8, 5, 10, 10], "none"));
      food.append(image({awayFrame: "1"}, [20, 10, 14, 14]));
    }
  }
  const model = new FakeNode("svg", {attributes: {class: "movable-toy"}, children: [peas, peasStored]});
  const poses = ["empty", "bitten", `full-${foodKind}`].map((spoonPose, index) =>
    new FakeNode("g", {dataset: {spoonPose}, attributes: index ? {display: "none"} : {}}));
  const spoonHit = new FakeNode("rect", {attributes: {x: "-5", y: "-10", width: "10", height: "30"}});
  const spoon = new FakeNode("g", {id: "spoon", dataset: {holdBall: "0,0", mouthBall: "0,14", dipBall: "0,10",
                                                          drawRect: "-5,-10,5,20", food: ""},
                                   attributes: {display: "none", transform: "translate(0 0)"}, children: [spoonHit, ...poses]});
  if (spoonModel) spoon.append(new FakeNode("g", {id: "spoon-live", dataset: {model: JSON.stringify(spoonModel)},
                                                 attributes: {display: "none"}}));
  const room = new FakeNode("svg", {attributes: {class: "movable-toy"}, children: [jar, spoon]});
  room.viewBox = model.viewBox = fridge.viewBox = {baseVal: {width: wallWidth || 600, height: 300}};
  for (const svg of [room, model, closet, fridge]) {
    svg.getScreenCTM = () => ({inverse: () => ({})});
    svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  }
  const spoonView = room.cloneNode(false);
  spoonView.append(spoon);
  spoon.ownerSVGElement = spoonView;
  // The floor lies at y 250 under every column.
  const pose = new FakeNode("use", {id: "room-entry-pose", dataset: {roomFloors: "250,250,250", floorCell: "200"}});
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [shut, opened, closet, fridge, pose, room, spoonView, model]});
  if (microwave && localStorage?.getItem("babyz:Kitchen:stains")) {
    scene.dataset.room = "Kitchen";
    const pictures = new FakeNode("script", {id: "food-stain-frames"});
    pictures.textContent = JSON.stringify({160: [[[0, 0, 12, 8, "data:image/png;base64,iVBORw0KGgo="]]]});
    scene.append(pictures);
    const layer = new FakeNode("svg", {attributes: {class: "food-stains"}});
    layer.viewBox = fridge.viewBox;
    scene.append(layer);
  }
  if (tray) {
    // The three places are (160, 140), (200, 145) and (235, 150).
    scene.dataset.chairTray = "100,100,290,160";
    for (let i = 0; i < 12; i++) scene.append(image({chairFrame: String(i)}, [130, 125, 160, 60], i < 11 ? "none" : null));
    if (tray === 2 || tray === "moving" || tray === "toys-first") {
      // The reversed places are (320, 150), (360, 145) and (400, 140).
      scene.dataset.secondChairTray = "300,100,440,160";
      const chair = new FakeNode("svg", {id: "second-chair", attributes: {display: "none"}});
      for (let i = 0; i < 12; i++) {
        chair.append(image({secondChairFrame: String(i)}, [300, 125, 160, 60], i < 11 ? "none" : null));
      }
      scene.append(chair);
    }
    if (tray === "moving") {
      Object.assign(scene.dataset, {chairRect: "130,80,290,260", chairSit: "210,120",
        secondChairRect: "270,80,440,260", secondChairSit: "355,120"});
      for (const [prefix, x, w] of [["chair", 210, 160], ["second-chair", 355, 170]]) {
        const layer = prefix === "chair" ? new FakeNode("svg") : scene.querySelector("#second-chair");
        if (prefix === "chair") scene.append(layer);
        layer.append(new FakeNode("g", {id: prefix + "-tray-frames"}));
        const frames = ["RestingA", "GrabbedA", "DroppedA"].map((chairPose, i) =>
          image({chairPose}, [300 - w / 2, 300 - i, w, 180], i ? "none" : null));
        const hit = new FakeNode("rect", {dataset: {chairGrab: ""}});
        const body = new FakeNode("g", {attributes: {transform: `translate(${x - 300} -220)`}, children: [...frames, hit]});
        body.ownerSVGElement = layer;
        layer.append(new FakeNode("g", {id: prefix + "-body", children: [body, new FakeNode("use")]}));
      }
    }
    closet.dataset.slots += ";460,75,497,110";
    closet.dataset.keeps += ",milk-bottle";
    contents.append(new FakeNode("g", {dataset: {closetItem: "milk-bottle", slot: "3", entry: "3", takes: "milk-bottle"}}));
    const bottle = new FakeNode("g", {id: "milk-bottle", dataset: {holdBall: "0,0", nippleBall: "4,-6"},
      attributes: {transform: "translate(10 10)"}, children: [spoonHit.cloneNode(),
        new FakeNode("g", {dataset: {bottlePose: "whole"}}),
        new FakeNode("g", {dataset: {bottlePose: "suckled"}, attributes: {display: "none"}})]});
    // As in the house, a bottle can move its own SVG independently of the other food.
    bottle.ownerSVGElement = room.cloneNode(false);
    if (bottleModel) bottle.append(new FakeNode("g", {id: "bottle-live", dataset: {model: JSON.stringify(bottleModel)}}));
    bottle.ownerSVGElement.append(bottle);
    scene.append(bottle.ownerSVGElement);
  }
  const doc = new FakeNode("document", {children: [scene]});
  if (chest) {
    scene.dataset.room = "Kitchen";
    for (const food of [jar, peas]) {
      scene.append(new FakeNode("g", {id: "chest-picture-" + food.id, children: [image({}, [0, 0, 25, 25])]}));
    }
    scene.append(new FakeNode("g", {id: "chest-picture-spoon", children: [image({}, [0, 0, 48, 21])]}));
    scene.append(new FakeNode("g", {id: "chest-picture-milk-bottle", children: [image({}, [0, 0, 17, 42])]}));
    const items = new FakeNode("g", {dataset: {chestItems: ""}});
    const frog = new FakeNode("g", {dataset: {chest: "Frog", slots: "[[25,25]]", rect: "280,80,340,140",
      openRect: "0,0,60,60", sounds: "{}"}, children: [items]});
    scene.append(new FakeNode("svg", {id: "babyz-chest", attributes: {viewBox: "0 0 600 300"}, children: [frog]}));
    const floor = new FakeNode("use", {dataset: {roomFloors: "190,190,190", floorCell: "200"}});
    if (!nursery) doc.append(new FakeNode("div", {attributes: {class: "scene"}, dataset: {room: "Nursery"}, children: [floor]}));
    if (chest === "bath") doc.append(new FakeNode("div", {attributes: {class: "scene"},
      dataset: {room: "Clothes Closet", bathtubRect: "100,100,338,210"},
      children: [floor.cloneNode(), new FakeNode("g", {id: "bathtub-water"})]}));
  }
  if (nursery) {
    const bottle = scene.querySelector("[data-nipple-ball]").cloneNode(true);
    bottle.id = "nursery-milk-bottle";
    Object.assign(bottle.dataset, {nurseryBottle: "", suckle: "", flavor: "5", medicine: "-1"}, nursery);
    const view = room.cloneNode(false);
    view.viewBox = room.viewBox;
    view.createSVGPoint = room.createSVGPoint;
    view.getScreenCTM = room.getScreenCTM;
    scene.querySelector("[data-nipple-ball]").ownerSVGElement.getScreenCTM = function() {
      return this.closest(".scene").hidden ? null : view.getScreenCTM();
    };
    scene.hidden = true;
    bottle.ownerSVGElement = view;
    view.append(bottle);
    const floor = new FakeNode("use", {dataset: {roomFloors: "190,190,190", floorCell: "200"}});
    doc.append(new FakeNode("div", {attributes: {class: "scene"}, dataset: {room: "Nursery"}, children: [floor, view]}));
  }
  if (cribDrop) doc.querySelector('.scene[data-room="Nursery"]').dataset.cribDrop = cribDrop;
  doc.getElementById = id => doc.descendants().find(node => node.id === id) ?? null;
  doc.createElementNS = (namespace, tag) => new FakeNode(tag);
  const timers = [], closers = [];
  let now = 0;
  const clock = {
    setTimeout(callback, delay) {
      assert.equal(delay, 30);
      const due = now + delay;
      const timer = () => { now = due; callback(); };
      timers.push(timer);
      return timer;
    },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(section) { section.changed = this.callback; }
    },
    addEventListener(type, listener) { if (type === "pagehide") closers.push(listener); },
    localStorage,
    // Every draw is the lowest: a new bottle and a new Spoon bounce by 75 percent, a new food by 15 with friction 28.
    Math: {random: () => 0},
  };
  if (chest) {
    const timers = () => ({...clock, moveTo(room) { room.receivedTimers = true; }});
    for (const room of doc.querySelectorAll(".scene")) room.babyzTimers = {...clock, forToy: timers};
  }
  const events = [];
  for (const type of ["babyz-closet-take", "babyz-food-dip"]) doc.addEventListener(type, event => events.push([type, event.detail]));
  let refills = 0;
  doc.addEventListener("babyz-closet-refill", () => refills++);
  bindKitchenCloset(doc, clock);
  if (chest === "first") bindToyChest(doc, clock);
  if (tray) bindMilkBottle(doc, clock);
  bindSpoon(doc, clock);
  if (placement) scene.dataset.kitchenFoods = JSON.stringify(placement);
  if (tray !== "toys-first") bindKitchenFridge(doc, clock);
  if (chest && chest !== "first") bindToyChest(doc, clock);
  bindClosetDrops(doc);
  // The page's module of the movable toys runs the motion that these toys ask for with babyz-toy-motion.
  bindToyMotion(doc, clock);
  const pointer = (type, [clientX, clientY], target) =>
    ({type, clientX, clientY, target, timeStamp: 0, pointerId: 1, isPrimary: true, button: 0, bubbles: true});
  const at = (node, type, point) => node.dispatchEvent(pointer(type, point, node));
  return {
    doc, closet, contents, spoonItem, spongeItem, peasItem, shut, opened, jar, jarHit, jarFrames, peas, shelves, spoon, spoonHit,
    poses, scene, timers, events, clock, refills: () => refills,
    press: point => at(scene, "pointerdown", point),
    pressJar: point => at(jar, "pointerdown", point),
    releaseJar: point => at(jar, "pointerup", point),
    move: point => at(spoonHit, "pointermove", point),
    release: point => at(spoonHit, "pointerup", point),
    cancel: () => at(spoonHit, "pointercancel", [0, 0]),
    now: () => now,
    // Run every timer due in the next update.
    tick() { for (const callback of timers.splice(0)) callback(); },
    // Run the updates until every toy rests and every count has run out.
    settle() { while (timers.length) this.tick(); },
    // Leave the page.
    close() { for (const closer of closers) closer(); },
    pose: () => poses.find(node => node.getAttribute("display") === null).dataset.spoonPose,
    jarFrame: () => jarFrames.find(node => node.getAttribute("display") === null).dataset.foodFrame,
  };
}

test("a press on the shut food closet opens it, and its strips shut it, each with the door's sound", () => {
  const k = kitchen();
  const sounds = [];
  for (const type of ["babyz-closet-door-open", "babyz-closet-door-close"]) {
    k.scene.addEventListener(type, () => sounds.push(type));
  }
  k.press([520, 110]);
  assert.equal(k.closet.dataset.open, "true");
  assert.deepEqual([k.shut.hidden, k.opened.hidden, k.contents.getAttribute("display")], [true, false, null]);
  assert.deepEqual(sounds, ["babyz-closet-door-open"]);
  // Open, a press between the strips outside the slots does nothing, one on a strip shuts the door.
  k.press([470, 100]);
  assert.equal(k.closet.dataset.open, "true");
  k.press([500, 50]);
  assert.equal(k.closet.dataset.open, "false");
  assert.deepEqual([k.shut.hidden, k.opened.hidden, k.contents.getAttribute("display")], [false, true, "none"]);
  assert.deepEqual(sounds, ["babyz-closet-door-open", "babyz-closet-door-close"]);
  // A press while something is held leaves the door alone.
  k.scene.dataset.heldToy = "milk-bottle";
  k.press([520, 110]);
  assert.equal(k.closet.dataset.open, "false");
  assert.equal(sounds.length, 2);
});

test("a stationary Spoon schedules and cancels its update on the Kitchen's own clock", () => {
  const k = kitchen(), pending = new Set();
  k.scene.babyzTimers = {
    setTimeout(callback, delay) { assert.equal(delay, 30); pending.add(callback); return callback; },
    clearTimeout(callback) { pending.delete(callback); },
  };
  k.press([520, 110]);
  k.press([425, 40]);
  assert.equal(pending.size, 1);
  k.cancel();
  assert.equal(pending.size, 0);
});

function withChest(k) {
  const chest = k.doc.getElementById("babyz-chest");
  const nursery = k.doc.querySelector('.scene[data-room="Nursery"]');
  const slots = chest.querySelector("[data-chest-items]");
  const take = () => slots.firstElementChild.dispatchEvent({type: "pointerdown", pointerId: 1,
    clientX: 305, clientY: 105, timeStamp: 0, isPrimary: true, button: 0, stopPropagation() {}, preventDefault() {}});
  return {...k, chest, nursery, slots, take};
}

function openFrog() {
  return new Map([["babyz:toy-chest", JSON.stringify({name: "Frog", open: true, x: 280, y: 80})]]);
}

function travellingSpoon(model = null, houseTimers = true) {
  const records = openFrog();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  function open() {
    const k = kitchen(storage, false, model, false, null, null, 0, null, null, true);
    if (!houseTimers) {
      delete k.scene.babyzTimers;
      k.clock.moveTo = () => assert.fail("Window.moveTo is not a timer operation");
    }
    return withChest(k);
  }
  const k = open();
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([300, 100]);
  trayPointer(k.spoonHit, "pointerup", [300, 100], 30);
  assert.equal(k.spoon.dataset.chestSlot, "0");
  assert.equal(k.slots.children.length, 1);
  return {k, open};
}

test("taking a Spoon out in another room never calls the browser's moveTo on a page without house timers", () => {
  const {k} = travellingSpoon(null, false);
  k.nursery.append(k.chest);
  k.take();
  assert.equal(k.nursery.dataset.heldToy, k.spoon.id);
  assert.equal(k.spoon.dataset.held, "true");
  assert.equal(k.slots.children.length, 0);
  k.cancel();
  assert.equal(k.slots.children.length, 1);
});

test("a Spoon travels in the Frog, returns on cancellation and uses the new room after a reload", () => {
  const {k, open} = travellingSpoon();
  k.chest.remove();
  k.nursery.append(k.chest);
  k.take();
  assert.equal(k.nursery.receivedTimers, true);
  assert.equal(k.nursery.dataset.heldToy, k.spoon.id);
  assert.equal(k.slots.children.length, 0);
  k.cancel();
  assert.equal(k.slots.children.length, 1);
  k.settle();
  const next = open();
  assert.equal(next.slots.children.length, 1);
  next.nursery.append(next.chest);
  next.take();
  next.move([100, 80]);
  trayPointer(next.spoonHit, "pointerup", [100, 80], 30);
  next.settle();
  assert.equal(next.spoon.closest(".scene"), next.nursery);
  const again = open();
  assert.equal(again.slots.children.length, 0);
  assert.equal(again.nursery.querySelector("[data-mouth-ball]"), again.spoon);
  assert.equal(again.spoon.getAttribute("transform"), next.spoon.getAttribute("transform"));
  const detail = {count: 0, scene: again.nursery};
  again.nursery.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(open().nursery.querySelector("[data-mouth-ball]"), null);
});

test("a Spoon taken in another room still turns toward the baby holding its bowl", () => {
  const {k} = travellingSpoon(spoonModel());
  k.nursery.append(k.chest);
  k.take();
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ: 0, distance: 50}}));
  assert.equal(k.spoon.dataset.drawRect, "-12,-7,15,9");
  k.cancel();
  assert.equal(k.spoon.dataset.drawRect, "-5,-10,5,20");
});

test("a Spoon carried to the Nursery cannot dip through the wall and can return to the Kitchen", () => {
  const {k, open} = travellingSpoon();
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.nursery.append(k.chest);
  k.take();
  k.move([200, 175]);
  k.tick();
  k.move([105, 225]);
  k.tick();
  assert.equal(k.jar.dataset.taken, "0");
  assert.equal(k.spoon.dataset.food, "");
  k.move([300, 100]);
  trayPointer(k.spoonHit, "pointerup", [300, 100], 30);
  assert.equal(k.slots.children.length, 1);
  k.scene.append(k.chest);
  k.take();
  k.move([200, 175]);
  k.tick();
  k.move([105, 225]);
  k.tick();
  assert.equal(k.jar.dataset.taken, "1");
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.move([425, 40]);
  trayPointer(k.spoonHit, "pointerup", [425, 40], 30);
  assert.equal(k.spoon.closest(".scene"), null);
  const next = open();
  assert.equal(next.slots.children.length, 0);
  assert.equal(next.nursery.querySelector("[data-mouth-ball]"), null);
});

test("a full chest leaves the next Spoon in the Kitchen and protects the stored one from cleanup", () => {
  const {k, open} = travellingSpoon();
  k.settle();
  k.press([425, 40]);
  const other = k.doc.getElementById(k.scene.dataset.heldToy);
  const hit = other.querySelector("rect");
  trayPointer(hit, "pointermove", [300, 100]);
  trayPointer(hit, "pointerup", [300, 100], 30);
  k.settle();
  assert.equal(k.slots.children.length, 1);
  assert.equal(other.dataset.chestSlot, undefined);
  // The Banana Food Jar is also on the floor. Only the stored Spoon survives cleanup.
  assert.equal(cleanKitchen(k), 2);
  assert.equal(k.jar.getAttribute("display"), "none");
  assert.equal(other.closest(".scene"), null);
  assert.equal(open().slots.children.length, 1);
});

test("the hand takes a new, empty Spoon from its slot, which stays empty for 14 updates", () => {
  const k = kitchen();
  k.press([520, 110]);
  // The Sponge's slot takes the press but gives nothing, and the door stays open.
  k.press([470, 50]);
  assert.deepEqual([k.closet.dataset.open, k.scene.dataset.heldToy, k.events.length], ["true", undefined, 0]);
  k.press([425, 40]);
  assert.equal(k.events[0][0], "babyz-closet-take");
  assert.equal(k.events[0][1].toy, "spoon");
  assert.equal(k.spoonItem.getAttribute("display"), "none");
  assert.equal(k.spoon.getAttribute("display"), null);
  assert.deepEqual([k.scene.dataset.heldToy, k.spoon.dataset.held, k.spoon.dataset.hand], ["spoon", "true", "425,40"]);
  assert.equal(k.spoon.getAttribute("transform"), "translate(425 40)");
  assert.equal(k.spoonHit.captured, 1);
  assert.equal(k.pose(), "empty");
  // The slot draws its toy again after 14 updates, which the spoon's own updates run beside.
  for (let update = 1; update < TAKEN_UPDATES; update++) k.tick();
  assert.equal(k.spoonItem.getAttribute("display"), "none");
  // The update that finds the count at 1 plays the closet's sound and draws the toy again.
  assert.equal(k.refills(), 0);
  k.tick();
  assert.equal(k.spoonItem.getAttribute("display"), null);
  assert.equal(k.refills(), 1);
  // Let go by a still hand, the Spoon falls from there, by 6.5 more each update. On the seventh its draw rectangle's
  // bottom, 20, meets the floor and goes to 251, drawn 18 lower for the seven updates that brought it forward.
  k.move([300, 100]);
  trayPointer(k.spoonHit, "pointerup", [300, 100], 30);
  assert.equal(k.spoon.getAttribute("transform"), "translate(300 100)");
  assert.equal(k.scene.dataset.heldToy, undefined);
  for (let update = 1; update < 7; update++) k.tick();
  assert.equal(k.spoon.getAttribute("transform"), "translate(300 242)");
  k.tick();
  assert.equal(k.spoon.getAttribute("transform"), "translate(300 249)");
  assert.deepEqual(k.timers, []);
});

test("a gentle release over the open food closet puts the spoon back, a fast one lets it fall", () => {
  const k = kitchen();
  // Shut, the closet takes nothing back.
  assert.equal(closetTaking(k.scene, "spoon", [430, 50]), null);
  k.press([520, 110]);
  k.press([425, 40]);
  // Fast: 81 from where the hand was at the last update, so the Spoon flies on from there.
  k.move([480, 100]);
  k.release([480, 100]);
  assert.equal(k.spoon.getAttribute("transform"), "translate(480 100)");
  k.settle();
  const rested = k.spoon.getAttribute("transform");
  assert.notEqual(rested, "translate(480 100)");
  k.press([425, 40]);
  // Gentle, with the draw point (430, 50), the middle of (425, 35)-(435, 65), inside the open closet.
  const second = k.doc.getElementById(k.scene.dataset.heldToy);
  assert.notEqual(second, k.spoon);
  trayPointer(second.querySelector("rect"), "pointerup", [430, 45]);
  assert.equal(k.doc.getElementById(second.id), null);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.spoon.getAttribute("transform"), rested);
  // The slot gives a new Spoon again.
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.press([425, 40]);
  const third = k.doc.getElementById(k.scene.dataset.heldToy);
  assert.notEqual(third.id, second.id);
  assert.equal(third.dataset.food, "");
});

test("an empty spoon sounds like metal, a full spoon uses the food sound, and a bite restores metal", () => {
  const k = kitchen(undefined, true);
  const sounds = [];
  k.doc.addEventListener("babyz-spoon-sound", event => sounds.push(event.detail));
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.press([520, 110]);
  k.press([425, 40]);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.move([105, 225]);
  k.tick();
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.move([160, 135]);
  trayPointer(k.spoonHit, "pointerup", [160, 135], 30);
  k.spoon.dispatchEvent(new Event("babyz-chair-tap"));
  trayPointer(k.spoonHit, "pointerdown", [160, 120]);
  assert.deepEqual(sounds, ["pickup", "food", "food", "food"]);
  k.doc.dispatchEvent(new Event("babyz-spoon-bite"));
  k.doc.dispatchEvent(new Event("babyz-spoon-restore"));
  k.release([160, 120]);
  k.spoon.dispatchEvent(new Event("babyz-chair-tap"));
  trayPointer(k.spoonHit, "pointerdown", [160, 120]);
  k.release([350, 100]); // too fast for a drop
  trayPointer(k.spoonHit, "pointerdown", [350, 231]);
  k.cancel();
  assert.deepEqual(sounds.slice(4), ["drop", "drop", "pickup", "pickup"]);
});

test("cancelling a fresh Spoon leaves the previous Spoon on its tray place", () => {
  const k = kitchen(undefined, true);
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([160, 135]);
  trayPointer(k.spoonHit, "pointerup", [160, 135], 30);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.press([425, 40]);
  const second = k.doc.getElementById(k.scene.dataset.heldToy);
  trayPointer(second.querySelector("rect"), "pointercancel", [425, 40]);
  assert.equal(k.doc.getElementById(second.id), null);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  k.pressJar([160, 140]);
  k.releaseJar([160, 140]);
  assert.equal(k.jar.dataset.chairSlot, undefined);
});

test("each Spoon keeps its own serving and tray place while the hand shares one live model", () => {
  const k = kitchen(undefined, true, spoonModel());
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.press([520, 110]);
  k.press([425, 40]);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.move([105, 225]);
  k.tick();
  const live = k.doc.getElementById("spoon-live");
  k.move([160, 135]);
  trayPointer(k.spoonHit, "pointerup", [160, 135], 30);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  k.press([425, 40]);
  const second = k.doc.getElementById(k.scene.dataset.heldToy), hit = second.querySelector("rect");
  assert.equal(second.dataset.food, "");
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  assert.equal(live.parent, second);
  trayPointer(hit, "pointermove", [105, 225]);
  k.tick();
  assert.equal(k.jar.dataset.taken, "2");
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ: 0, distance: 50}}));
  assert.equal(second.dataset.mouthBall, "4,2");
  assert.equal(k.spoon.dataset.mouthBall, "0,14");
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-bite", {detail: {toy: second.id}}));
  // A delayed restore for the other Spoon must leave this one's attachment in place.
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-restore", {detail: {toy: k.spoon.id}}));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: [150, 85]}));
  // A 50-pixel target expands the projected nine pixels to 50. Ball 4 moves to (22, 2) on this Spoon.
  assert.equal(second.dataset.mouthBall, "22,2");
  assert.equal(second.getAttribute("transform"), "translate(128 83)");
  assert.equal(second.dataset.food, "");
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-restore", {detail: {toy: second.id}}));
  trayPointer(hit, "pointermove", [200, 135]);
  trayPointer(hit, "pointerup", [200, 135], 30);
  assert.equal(second.dataset.chairSlot, "1");
  trayPointer(k.spoonHit, "pointerdown", [160, 120]);
  assert.equal(live.parent, k.spoon);
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.cancel();
  assert.equal(k.spoon.dataset.chairSlot, "0");
  assert.equal(second.dataset.chairSlot, "1");
});

test("a reload restores each Spoon on its tray place or the floor, empty and ready to dip", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  let k = kitchen(storage, true, spoonModel(), true);
  const room = () => k.scene.querySelectorAll("[data-mouth-ball]").filter(toy => toy.getAttribute("display") === null);
  // Taking the jar from its shelf frees that slot and records its new place on the floor.
  k.press([5, 5]);
  k.press([50, 40]);
  trayPointer(k.jarHit, "pointermove", [110, 185]);
  trayPointer(k.jarHit, "pointerup", [110, 185], 30);
  k.press([520, 110]);
  k.press([425, 40]);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.move([105, 225]);
  k.tick();
  k.move([160, 135]);
  trayPointer(k.spoonHit, "pointerup", [160, 135], 30);
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.press([425, 40]);
  const second = k.doc.getElementById(k.scene.dataset.heldToy);
  const spoons = () => JSON.parse(records.get("babyz:Kitchen:foods")).find(entry => entry.id === "spoon");
  trayPointer(second.querySelector("rect"), "pointermove", [350, 110]);
  trayPointer(second.querySelector("rect"), "pointerup", [350, 110], 30);
  // The Kitchen keeps the place where the hand let the Spoon go, and then the place where it came to rest.
  assert.deepEqual(spoons(), {id: "spoon", room: [{tray: 0}, {at: [350, 110]}]});
  k.settle();
  assert.deepEqual(spoons(), {id: "spoon", room: [{tray: 0}, {at: [350, 247]}]});
  k = kitchen(storage, true, spoonModel(), true);
  assert.equal(k.jar.getAttribute("transform"), "translate(98 231)");
  assert.equal(k.jarFrame(), "resting");
  assert.deepEqual(room().map(node => node.getAttribute("transform")), ["translate(160 120)", "translate(350 247)"]);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  assert.equal(k.spoon.dataset.food, "");
  assert.equal(k.pose(), "empty");
  assert.equal(k.timers.length, 0);
  trayPointer(k.spoonHit, "pointerdown", [160, 120]);
  k.move([105, 225]);
  k.tick();
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  assert.equal(k.jar.dataset.taken, "1");
  k.cancel();
  // A cancelled pickup leaves the saved tray place intact. Putting the other Spoon away removes only it.
  k.press([520, 110]);
  const hit = room()[1].querySelector("rect");
  trayPointer(hit, "pointerdown", [350, 247]);
  trayPointer(hit, "pointermove", [430, 45]);
  trayPointer(hit, "pointerup", [430, 45], 30);
  k = kitchen(storage, true, spoonModel(), true);
  assert.deepEqual(room(), [k.spoon]);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  assert.equal(k.spoon.dataset.food, "");
  k.press([520, 110]);
  k.press([425, 40]);
  assert.equal(room().length, 2);
  assert.notEqual(k.scene.dataset.heldToy, k.spoon.id);
});

test("putting the last restored Spoon away leaves only the hidden model on reload", () => {
  let kept = JSON.stringify([{id: "spoon", room: [{tray: 0}]}]);
  const storage = {getItem: () => kept, setItem: (_, value) => { kept = value; }};
  let k = kitchen(storage, true, null, true);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  k.press([520, 110]);
  trayPointer(k.spoonHit, "pointerdown", [160, 120]);
  k.move([430, 45]);
  trayPointer(k.spoonHit, "pointerup", [430, 45], 30);
  assert.equal(k.scene.querySelectorAll("[data-mouth-ball]").length, 0);
  assert.equal(JSON.parse(kept).some(entry => entry.id === "spoon"), false);
  k = kitchen(storage, true, null, true);
  assert.equal(k.spoon.getAttribute("display"), "none");
  assert.equal(k.scene.querySelector("[data-chair-slot]"), null);
  k.press([520, 110]);
  k.press([425, 40]);
  assert.equal(k.scene.dataset.heldToy, k.spoon.id);
  assert.equal(k.pose(), "empty");
});

// Drive the room's regular draws separately from its 30 ms timers. The counter ends at y 180.
function kitchenDraws(k) {
  const {scene, jar} = k;
  Object.assign(scene.querySelector("[data-room-floors]").dataset,
                {roomMaterials: "ddd,ddd", roomLedges: "350,160,450,180"});
  const all = scene.querySelectorAll.bind(scene), child = jar.querySelector.bind(jar);
  scene.querySelectorAll = selector => selector === ":scope > svg" ?
    scene.children.filter(node => node.tagName === "SVG") : all(selector);
  jar.ownerSVGElement = jar.closest("svg");
  jar.querySelector = selector => selector === ":is([data-toy-frame], [data-food-frame]):not([display=none])" ?
    k.jarFrames.find(frame => frame.getAttribute("display") !== "none") : child(selector);
  let draw;
  bindDrawOrder(k.doc, {setInterval(fn, ms) { assert.equal(ms, 30); draw = fn; }});
  return draw;
}

test("a restored bottle, Spoon and food fall again if their resting frames have no support", () => {
  const key = "babyz:Kitchen:foods";
  for (const kind of ["banana-food-jar", "veggies-food-bowl"]) {
    const storage = memoryStorage([[key, JSON.stringify([
      {id: "milk-bottle", slots: [0], room: [{at: [400, 159]}]},
      {id: "spoon", room: [{at: [280, 150]}]}, {id: kind, rect: [50, 140, 70, 170]},
    ])]]);
    const open = () => kitchen(storage, true, null, true, null, null, 0, null, null, false, false, null, kind);
    const k = open(), draw = kitchenDraws(k), bottle = k.doc.getElementById("milk-bottle");
    assert.equal(k.timers.length, 0);
    draw();
    draw();
    assert.equal(k.timers.length, 3); // One fall per toy, even while waiting for the first update.
    k.tick();
    // Bottom 179 is inside the ledge. A new hand release would snap to 180, a rest falls straight past it.
    assert.equal(bottle.getAttribute("transform"), "translate(400 167)");
    k.close();
    const saved = JSON.parse(storage.getItem(key));
    const item = id => saved.find(entry => entry.id === id);
    assert.ok(item("milk-bottle").room[0].at[1] + 20 >= 250);
    assert.ok(item("spoon").room[0].at[1] + 20 >= 250);
    assert.ok(item(kind).rect[3] >= 250);
    const again = open();
    kitchenDraws(again)();
    assert.equal(again.timers.length, 0);
  }
});

test("saved food motion drives the real fall and invalid overrides leave the new toy values", () => {
  const records = [
    {id: "milk-bottle", slots: [], room: [{at: [320, 100], gravity: 25, floorOffset: 8, elasticity: 83}]},
    {id: "spoon", room: [{at: [280, 150], gravity: -1, floorOffset: -301, elasticity: 90}]},
    {id: "banana-food-jar", rect: [50, 140, 70, 170], gravity: 100, floorOffset: -10, elasticity: 22, friction: 32},
  ];
  const storage = memoryStorage([["babyz:Kitchen:foods", JSON.stringify(records)]]);
  const k = kitchen(storage, true, null, true), bottle = k.doc.getElementById("milk-bottle");
  const requests = new Map();
  k.doc.addEventListener("babyz-toy-motion", ({detail}) => requests.set(detail.toy, detail));
  const draw = kitchenDraws(k);
  draw();
  draw();
  assert.equal(requests.get(bottle).elasticity, 83);
  assert.equal(requests.get(k.jar).elasticity, 22);
  assert.equal(requests.get(k.jar).friction(), 32);
  assert.equal(requests.get(k.spoon).elasticity, 75);
  assert.equal(k.spoon.dataset.gravity, undefined);
  assert.equal(k.spoon.dataset.floorOffset, undefined);
  k.tick();
  // The first update adds two pixels of projection, then 3, 6 or 13 from gravity.
  assert.deepEqual([bottle, k.spoon, k.jar].map(toy => placeOf(toy)[1]), [105, 158, 155]);
  k.close();
  const saved = JSON.parse(storage.getItem("babyz:Kitchen:foods"));
  const food = saved.find(entry => entry.id === k.jar.id);
  assert.deepEqual(food, {...records[2], rect: food.rect});
  const milk = saved.find(entry => entry.id === bottle.id).room[0];
  assert.deepEqual(milk, {...records[0].room[0], at: milk.at});
});

test("a zero gravity bottle stays aloft and closing keeps the last displayed place without draining a flight", () => {
  const key = "babyz:Kitchen:foods", entry = {at: [300, 80], gravity: 0, floorOffset: -6, elasticity: 80};
  const storage = memoryStorage([[key, JSON.stringify([{id: "milk-bottle", slots: [], room: [entry]}])]]);
  const k = kitchen(storage, true, null, true), bottle = k.doc.getElementById("milk-bottle");
  const draw = kitchenDraws(k);
  draw();
  draw();
  assert.equal(k.timers.length, 0);
  const hit = bottle.querySelector("rect");
  trayPointer(hit, "pointerdown", entry.at);
  trayPointer(hit, "pointermove", [290, 80], 30);
  trayPointer(hit, "pointermove", [300, 80], 60);
  trayPointer(hit, "pointerup", [300, 80], 60);
  k.tick();
  assert.equal(k.timers.length, 1);
  const at = placeOf(bottle);
  assert.notDeepEqual(at, entry.at);
  bottle.setAttribute = () => assert.fail("A zero gravity flight must not run another update on close");
  k.close();
  assert.equal(k.timers.length, 0);
  assert.deepEqual(JSON.parse(storage.getItem(key)).find(item => item.id === bottle.id).room, [{...entry, at}]);
});

test("a zero gravity Spoon at the top edge reloads inside the room in its unturned frame", () => {
  const key = "babyz:Kitchen:foods", entry = {at: [300, 170], gravity: 0, floorOffset: 6, elasticity: 81};
  const storage = memoryStorage([[key, JSON.stringify([{id: "spoon", room: [entry]}])]]);
  const k = kitchen(storage, false, spoonModel());
  trayPointer(k.spoonHit, "pointerdown", entry.at);
  trayPointer(k.spoonHit, "pointermove", [300, 60], 30);
  trayPointer(k.spoonHit, "pointerup", [300, 60], 30);
  k.tick();
  k.tick();
  // The spinning drawing now fits above y 10, where the unturned Spoon would cross the top.
  const [x, y] = placeOf(k.spoon);
  assert.ok(y < 10);
  assert.notEqual(k.spoon.dataset.drawRect, "-5,-10,5,20");
  k.close();
  assert.deepEqual(JSON.parse(storage.getItem(key)).find(item => item.id === "spoon").room, [{...entry, at: [x, 10]}]);
  const next = kitchen(storage, false, spoonModel());
  assert.notEqual(next.spoon.getAttribute("display"), "none");
  assert.deepEqual(placeOf(next.spoon), [x, 10]);
  assert.equal(next.spoon.dataset.gravity, "0");
});

test("a baby moving behind a loose jar brings it forward while the tray and counter hold their toys", () => {
  const k = kitchen(undefined, true, null, true, null, [
    {id: "milk-bottle", slots: [0], room: [{at: [400, 160]}]}, {id: "spoon", room: [{tray: 1}]},
    {id: "banana-food-jar", rect: [100, 226, 120, 256]},
  ]);
  const baby = new FakeNode("svg", {attributes: {class: "entry-centers"}});
  k.scene.append(baby);
  let rect = [70, 190, 100, 245];
  k.scene.addEventListener("babyz-draw-order", ({detail}) => {
    detail.babies = new Map([[baby, {rect, offset: 0}]]);
  });
  const draw = kitchenDraws(k);
  rect = [85, 190, 115, 265]; // Still behind the jar, nine pixels lower.
  draw();
  assert.equal(k.timers.length, 0);
  rect = [85, 190, 115, 266];
  draw();
  assert.equal(k.timers.length, 1);
  k.tick();
  assert.notEqual(k.jar.getAttribute("transform"), "translate(100 226)");
  assert.equal(k.doc.getElementById("milk-bottle").getAttribute("transform"), "translate(400 160)");
  assert.equal(k.spoon.dataset.chairSlot, "1");
});

test("an untouched bottle and a Spoon kept still in the hand do not start falling", () => {
  const k = kitchen(undefined, true, null, true);
  const draw = kitchenDraws(k), bottle = k.doc.getElementById("milk-bottle");
  const requests = [];
  k.doc.addEventListener("babyz-toy-motion", ({detail}) => requests.push(detail.toy));
  draw();
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([310, 70]);
  draw();
  draw();
  assert.equal(bottle.getAttribute("transform"), "translate(10 10)");
  assert.equal(k.spoon.dataset.held, "true");
  assert.deepEqual(requests, []);
  k.release([310, 70]);
  draw();
  assert.deepEqual(requests, [k.spoon]);
});

test("a reload skips invalid Spoon locations and tray places already claimed by a bottle", () => {
  const kept = [{id: "milk-bottle", slots: [0], room: [{tray: 1}]},
                {id: "spoon", room: [null, {tray: 1}, {tray: -1}, {at: [0, 0]}, {at: [25, 281]},
                                     {at: [10.1, 10]}, {tray: 2}, {tray: 2}, {at: [5, 280]}]}];
  const k = kitchen({getItem: () => JSON.stringify(kept)}, true, null, true);
  assert.equal(k.doc.getElementById("milk-bottle").dataset.chairSlot, "1");
  const spoons = k.scene.querySelectorAll("[data-mouth-ball]");
  assert.deepEqual(spoons.map(node => node.getAttribute("transform")), ["translate(235 130)", "translate(5 280)"]);
  assert.equal(spoons[0].dataset.chairSlot, "2");
});

test("ball 18 can recover a loose serving after a dip, keeping its flavor and starting another wait", () => {
  const k = kitchen();
  k.press([520, 110]);
  k.press([425, 40]);
  const serving = new FakeNode("g", {dataset: {serving: "banana-food-jar", flavor: "2",
    looseServing: "", drawRect: "-5,-6,5,6"}, attributes: {transform: "translate(410 50)"}});
  k.scene.append(serving);
  let picked = 0;
  serving.addEventListener("babyz-food-lift", () => { picked++; });
  k.move([415, 40]); // Right edge excluded.
  k.tick();
  assert.equal(picked, 0);
  k.move([405, 34]); // Left and top edges included.
  k.tick();
  assert.equal(picked, 1);
  assert.equal(k.spoon.dataset.foodConcept, "banana-food-jar");
  assert.equal(k.pose(), "full-banana-food-jar");
  let flight;
  k.doc.addEventListener("babyz-food-fling", event => { flight = event.detail; event.preventDefault(); });
  k.move([180, 40]);
  k.tick();
  assert.equal(flight.flavor, 2);
  k.move([295, 40]);
  k.tick();
  k.move([410, 40]);
  for (let i = 2; i < DIP_UPDATES - 1; i++) k.tick();
  assert.equal(picked, 1);
  k.tick();
  assert.equal(picked, 2);
});

test("the spoon dips into the food on the floor, takes its portions and loses a full spoonful", () => {
  const k = kitchen();
  // The hand lets the jar go at (100, 170). On the fourth update its resting frame meets the floor and goes to 251,
  // drawn 10 lower and 2 to the left for the four updates that brought it forward: (98, 231)-(118, 261).
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  assert.equal(k.jarFrame(), "resting");
  assert.equal(k.jar.getAttribute("transform"), "translate(98 231)");
  k.press([520, 110]);
  k.press([425, 40]);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  // Ball 18 lies 10 below the hand: at (105, 235), inside the jar's resting frame.
  k.move([105, 225]);
  k.tick();
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  assert.equal(k.pose(), "full-banana-food-jar");
  assert.equal(k.jar.dataset.taken, "1");
  assert.deepEqual(k.events.at(-1), ["babyz-food-dip", {food: "banana-food-jar", portion: true}]);
  // The jar plays Eating0, the level below its new level 1, then Resting1, one frame each update.
  assert.equal(k.jarFrame(), "eating-0");
  // Within 28 updates of that dip the spoon does nothing; at the 28th the full spoon loses its food.
  for (let update = 1; update < DIP_UPDATES; update++) k.tick();
  assert.equal(k.jarFrame(), "resting-1");
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.tick();
  assert.equal(k.spoon.dataset.food, "");
  assert.equal(k.jar.dataset.taken, "1");
  assert.deepEqual(k.events.at(-1), ["babyz-food-dip", {food: "banana-food-jar", portion: false}]);
  // Two more portions empty the jar of capacity 3, after which an empty spoon takes nothing.
  for (let update = 0; update < 3 * DIP_UPDATES; update++) {
    k.tick();
    if (k.spoon.dataset.food) k.spoon.dataset.food = "";
  }
  assert.equal(k.jar.dataset.taken, "3");
  const dips = k.events.length;
  for (let update = 0; update < 2 * DIP_UPDATES; update++) k.tick();
  assert.equal(k.events.length, dips);
  assert.equal(k.spoon.dataset.food, "");
  // Ball 18 away from the jar dips into nothing.
  k.jar.dataset.taken = "0";
  k.move([300, 50]);
  for (let update = 0; update < DIP_UPDATES; update++) k.tick();
  assert.equal(k.events.length, dips);
});

test("the 28 updates between dips include time on the floor but only a held Spoon dips", () => {
  const k = kitchen();
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([105, 225]);
  k.tick();
  assert.equal(k.jar.dataset.taken, "1");
  k.release([105, 225]);
  // The dip ball still overlaps the jar on the floor. Pick the Spoon up with two updates left.
  for (let update = 0; update < DIP_UPDATES - 2; update++) k.tick();
  trayPointer(k.spoonHit, "pointerdown", [105, 225]);
  k.tick();
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.tick();
  assert.equal(k.spoon.dataset.food, "");
  k.release([105, 225]);
  for (let update = 0; update < DIP_UPDATES; update++) k.tick();
  assert.equal(k.jar.dataset.taken, "1");
  assert.equal(k.timers.length, 0);
  trayPointer(k.spoonHit, "pointerdown", [105, 225]);
  k.tick();
  assert.equal(k.jar.dataset.taken, "2");
  // The closet's new Spoon can dip immediately, even though the old one just took a portion.
  k.release([105, 225]);
  k.press([425, 40]);
  const next = k.doc.getElementById(k.scene.dataset.heldToy);
  trayPointer(next.querySelector("rect"), "pointermove", [105, 225]);
  k.tick();
  assert.equal(k.jar.dataset.taken, "3");
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
});

function spoonModel() {
  const frame = Array.from({length: 23}, () => [0, 0, 0, 0, 0, 0]);
  frame[2] = [-10, 0, -5, 0, 0, 0];
  frame[4] = [0, 2, 4, 0, 0, 0];
  frame[18] = [8, 0, 8, 0, 0, 0];
  frame[19] = [6, -7, 3, 0, 0, 0];
  const palette = Array.from({length: 256}, (_, i) => "#" + i.toString(16).padStart(2, "0").repeat(3));
  const balls = frame.map(() => ({diameter: 4, shown: true, fill: 80, outline: -1, outlineColor: -1,
                                  fuzz: 0, texture: null}));
  return {frame, balls, palette, roll: 0, tilt: 0, scales: {points: 256, balls: 256},
          foods: {"banana-food-jar": 160}, lines: [], paintBalls: [], textures: [], drawLinesBeforeBalls: true};
}

function servingModel(k, foodPortion = "banana-food-jar") {
  const template = new FakeNode("template", {dataset: {foodPortion}});
  template.content = {firstElementChild: {cloneNode() {
    const hit = new FakeNode("rect", {dataset: {servingHit: ""}, attributes: {"pointer-events": "none"}});
    const portion = new FakeNode("g", {dataset: {toyKind: "food-blob", edible: "100", foodColor: "160",
      drawRect: "-4,-5,4,5"}, attributes: {transform: "translate(0 0)"}, children: [hit]});
    portion.ownerSVGElement = k.spoon.ownerSVGElement.cloneNode(false);
    portion.ownerSVGElement.setAttribute("class", "movable-toy");
    portion.ownerSVGElement.append(portion);
    return portion.ownerSVGElement;
  }}};
  k.scene.append(template);
}

function fullSpoonOnTray() {
  const model = spoonModel();
  model.frame[19] = [0, 10, 0, 0, 0, 0];
  const k = kitchen(undefined, true, model);
  servingModel(k);
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.press([520, 110]);
  k.press([425, 40]);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  // Keep each update below the 150 pixel fling threshold.
  for (const point of [[310, 100], [200, 160], [105, 225]]) {
    k.move(point);
    k.tick();
  }
  k.move([160, 135]);
  trayPointer(k.spoonHit, "pointerup", [160, 135], 30);
  assert.equal(k.spoon.dataset.chairSlot, "0");
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(k.spoon.getAttribute("transform")).slice(1).map(Number);
  return {...k, take: (offset = 0) => {
    trayPointer(k.spoonHit, "pointerdown", [x + offset, y + 10]);
    return k.doc.getElementById(k.scene.dataset.heldToy);
  }};
}

test("taking food off the Spoon leaves it on the tray and cancellation restores its serving", () => {
  const k = fullSpoonOnTray();
  // Ball 19 has radius two. Its edge fails the strict hit test and takes the whole Spoon.
  assert.equal(k.take(2), k.spoon);
  k.cancel();
  const portion = k.take();
  assert.equal(portion.dataset.toyKind, "food-blob");
  assert.equal(portion.dataset.serving, "banana-food-jar");
  assert.equal(portion.dataset.flavor, "13");
  assert.equal(portion.dataset.foodColor, "160");
  assert.equal(k.spoon.dataset.chairSlot, "0");
  assert.equal(k.spoon.dataset.food, "");
  k.move([320, 150]);
  assert.equal(portion.getAttribute("transform"), "translate(320 150)");
  k.cancel();
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.doc.getElementById(portion.id), null);
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  assert.equal(k.jar.dataset.taken, "1");
});

test("the hand takes a playmate's serving on the tenth tug and can put that same bite on a Spoon", () => {
  const k = fullSpoonOnTray(), actor = "playmate1-", taken = [];
  k.scene.addEventListener("babyz-toy-taken", ({detail}) => taken.push(detail));
  k.press([425, 40]);
  const other = k.doc.getElementById(k.scene.dataset.heldToy);
  trayPointer(other.querySelector("rect"), "pointermove", [200, 135]);
  trayPointer(other.querySelector("rect"), "pointerup", [200, 135], 30);
  const scoop = {actor};
  k.jar.dispatchEvent(new CustomEvent("babyz-food-scoop", {detail: scoop}));
  const portion = scoop.portion, hit = portion.querySelector("[data-serving-hit]");
  portion.setAttribute("transform", "translate(310 70)");
  portion.ownerSVGElement.setAttribute("opacity", "0");  // The live baby draws its own copy.
  assert.equal(hit.getAttribute("pointer-events"), "all");
  trayPointer(hit, "pointerdown", [314, 70]);
  assert.equal(portion.dataset.held, undefined);
  trayPointer(hit, "pointerdown", [306, 65]);
  assert.equal(portion.dataset.held, "true");
  assert.equal(tugUtensil(portion, "main"), false);
  for (let i = 0; i < 9; i++) assert.equal(tugUtensil(portion, actor), false);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(portion.dataset.babyHolder, actor);
  assert.equal(tugUtensil(portion, actor), true);
  assert.deepEqual(taken, [{toy: portion, actor}]);
  assert.equal(k.scene.dataset.heldToy, portion.id);
  assert.equal(hit.getAttribute("pointer-events"), "none");
  assert.equal(portion.dataset.babyHolder, undefined);
  assert.equal(portion.dataset.foodConcept, "banana-food-jar");
  assert.equal(portion.dataset.flavor, "0");  // Still the jar's flavor, not 13 from a cleared Spoon.
  trayPointer(hit, "pointermove", [200, 120], 330);
  trayPointer(hit, "pointerup", [200, 120], 360);
  assert.equal(other.dataset.food, "banana-food-jar");
  assert.equal(k.jar.dataset.taken, "2");
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.doc.getElementById(portion.id), null);
  const next = {actor};
  k.jar.dispatchEvent(new CustomEvent("babyz-food-scoop", {detail: next}));
  assert.equal(next.portion.dataset.babyHolder, actor);
  assert.equal(k.jar.dataset.taken, "3");
});

test("a short tug leaves the serving with the baby and a bite or throw ends the gesture", () => {
  for (const eats of [false, true]) {
    const k = kitchen(undefined, true);
    servingModel(k);
    const detail = {scene: k.scene, food: "banana-food-jar", flavor: 2};
    k.doc.dispatchEvent(new CustomEvent("babyz-food-hand", {detail}));
    const {portion} = detail, hit = portion.querySelector("[data-serving-hit]");
    portion.setAttribute("transform", "translate(320 120)");
    const press = () => trayPointer(hit, "pointerdown", [320, 120]);
    press();
    for (let i = 0; i < 9; i++) assert.equal(tugUtensil(portion), false);
    trayPointer(hit, "pointerup", [320, 120]);
    assert.equal(portion.dataset.held, undefined);
    assert.equal(portion.dataset.babyHolder, "main");
    press();
    assert.equal(tugUtensil(portion), false);
    tugUtensil(portion, "main", true);  // carry(null) cancels the pending tug before the release.
    k.doc.dispatchEvent(new CustomEvent(eats ? "babyz-treat-eaten" : "babyz-toy-baby-drop", {
      detail: {toy: portion.id, dx: 1, dy: 0},
    }));
    assert.equal(hit.getAttribute("pointer-events"), "none");
    assert.equal(portion.dataset.held, undefined);
    assert.equal(k.scene.dataset.heldToy, undefined);
    assert.equal(k.doc.getElementById(portion.id), eats ? null : portion);
    assert.equal(tugUtensil(portion), false);
  }
});

test("a serving taken from the baby's hand can feed another baby or fall on cancellation", () => {
  for (const eats of [false, true]) {
    const k = kitchen(undefined, true);
    servingModel(k);
    const detail = {scene: k.scene, food: "banana-food-jar", flavor: 2};
    k.doc.dispatchEvent(new CustomEvent("babyz-food-hand", {detail}));
    const {portion} = detail, hit = portion.querySelector("[data-serving-hit]");
    portion.setAttribute("transform", "translate(300 130)");
    trayPointer(hit, "pointerdown", [300, 130]);
    for (let i = 0; i < 10; i++) tugUtensil(portion);
    assert.equal(k.scene.dataset.heldToy, portion.id);
    trayPointer(hit, "pointermove", [240, 150], 330);
    assert.equal(portion.getAttribute("transform"), "translate(240 150)");
    assert.equal(portion.dataset.flavor, "2");
    const next = {scene: k.scene, food: "banana-food-jar", flavor: 0};
    k.doc.dispatchEvent(new CustomEvent("babyz-food-hand", {detail: next}));
    if (eats) {
      k.doc.dispatchEvent(new CustomEvent("babyz-treat-eaten", {detail: {toy: portion.id, actor: "playmate1-"}}));
    } else {
      trayPointer(hit, "pointercancel", [0, 0]);
      assert.equal(portion.getAttribute("transform"), "translate(240 150)");
    }
    trayPointer(hit, "pointerup", [240, 150], 360);
    assert.equal(k.scene.dataset.heldToy, undefined);
    assert.equal(k.scene.querySelector("[data-loose-serving]"), eats ? null : portion);
    assert.equal(next.portion.dataset.babyHolder, "main");
    assert.equal(k.jar.dataset.taken, "0");
  }
});

test("a portion lifted from one Spoon can fill a second empty Spoon or disappear in a jar", () => {
  for (const jar of [false, true]) {
    const k = fullSpoonOnTray();
    k.press([425, 40]);
    const other = k.doc.getElementById(k.scene.dataset.heldToy);
    trayPointer(other.querySelector("rect"), "pointermove", [200, 135]);
    trayPointer(other.querySelector("rect"), "pointerup", [200, 135], 30);
    assert.equal(other.dataset.chairSlot, "1");
    const portion = k.take();
    assert.equal(portion.dataset.toyKind, "food-blob");
    const target = jar ? [105, 240] : [200, 120];
    k.move(target);
    k.release(target);
    assert.equal(k.scene.dataset.heldToy, undefined);
    assert.equal(k.doc.getElementById(portion.id), null);
    assert.equal(k.spoon.dataset.food, "");
    assert.equal(other.dataset.food, jar ? "" : "banana-food-jar");
    assert.equal(k.jar.dataset.taken, "1");
    assert.equal(k.scene.querySelector("[data-loose-serving]"), null);
  }
});

test("a full Spoon leaves a dropped portion free to splat once or be scooped up", () => {
  for (const recover of [true, false]) {
    const k = fullSpoonOnTray();
    k.press([425, 40]);
    const other = k.doc.getElementById(k.scene.dataset.heldToy), hit = other.querySelector("rect");
    trayPointer(hit, "pointermove", [200, 135]);
    trayPointer(hit, "pointerup", [200, 135], 30);
    other.dataset.food = "peas-food-jar";
    const portion = k.take();
    let splats = 0;
    k.doc.addEventListener("babyz-food-splat", () => splats++);
    k.move([200, 120]);
    trayPointer(k.spoonHit, "pointerup", [200, 120], 30);
    assert.equal(k.scene.dataset.heldToy, undefined);
    assert.equal(other.dataset.food, "peas-food-jar");
    assert.equal(k.scene.querySelector("[data-loose-serving]"), portion);
    if (recover) portion.dispatchEvent(new Event("babyz-food-lift"));
    k.settle();
    assert.equal(splats, recover ? 0 : 1);
    assert.equal(k.doc.getElementById(portion.id), null);
    assert.equal(k.jar.dataset.taken, "1");
  }
});

test("eating a portion releases the cursor once and ignores the later pointer release", () => {
  const k = fullSpoonOnTray(), portion = k.take();
  k.doc.dispatchEvent(new CustomEvent("babyz-treat-eaten", {detail: {toy: "another-snack"}}));
  assert.equal(k.scene.dataset.heldToy, portion.id);
  k.doc.dispatchEvent(new CustomEvent("babyz-treat-eaten", {detail: {toy: portion.id}}));
  assert.equal(k.scene.dataset.heldToy, undefined);
  k.release([320, 160]);
  assert.equal(k.doc.getElementById(portion.id), null);
  assert.equal(k.spoon.dataset.food, "");
  assert.equal(k.scene.querySelector("[data-loose-serving]"), null);
});

test("a fast dip can fling its new serving on the same update and leaves the empty Spoon in the hand", () => {
  const k = kitchen(), flings = [], sounds = [];
  k.doc.addEventListener("babyz-food-grab", () => sounds.push("grab"));
  k.doc.addEventListener("babyz-food-fling", event => {
    assert.equal(k.spoon.dataset.food, event.detail.food);
    assert.equal(k.jar.dataset.taken, "1");
    flings.push(event.detail);
    event.preventDefault();
  });
  k.doc.addEventListener("babyz-spoon-sound", event => sounds.push(event.detail));
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([105, 50]);
  k.tick();
  k.move([105, 225]);
  k.tick();
  assert.deepEqual(flings, [{scene: k.scene, food: "banana-food-jar", flavor: 0, point: [105, 235], dx: 0, dy: 100}]);
  assert.deepEqual(sounds, ["pickup", "grab"]);
  assert.equal(k.scene.dataset.heldToy, k.spoon.id);
  assert.equal(k.pose(), "empty");
  k.move([310, 225]);
  k.tick();
  assert.equal(flings.length, 1);
});

test("a turned Spoon flings from ball 18 during dip cooldown, only above 150 pixels per update", () => {
  const k = kitchen(undefined, false, spoonModel()), flings = [];
  k.doc.addEventListener("babyz-food-fling", event => {
    flings.push(event.detail);
    // The first request has no receiver that can show the serving.
    if (flings.length > 1) event.preventDefault();
  });
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.jar.dataset.flavor = "2";
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([105, 225]);
  k.tick();
  assert.equal(flings.length, 1);
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  k.jar.dataset.flavor = "0";
  k.tick();
  assert.equal(flings.length, 1);
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ: 0}}));
  // (150, 12) rounds to 150. (-150, 13) rounds to 151 and projects at 60/256 of a turn.
  k.move([255, 237]);
  k.tick();
  assert.equal(flings.length, 1);
  k.move([200, 242]);
  k.move([105, 250]);
  k.tick();
  assert.deepEqual(flings[1], {scene: k.scene, food: "banana-food-jar", flavor: 2, point: [118, 250], dx: -99, dy: 9});
  assert.equal(k.spoon.dataset.food, "");
  assert.doesNotMatch(k.doc.getElementById("spoon-live").innerHTML, /#a0a0a0/);
  assert.equal(k.jar.dataset.taken, "1");
});

test("a held Spoon keeps aiming at a floor jar when the baby stays behind in another room", () => {
  const k = kitchen(undefined, false, spoonModel());
  k.pressJar([110, 185]);
  k.releaseJar([110, 185]);
  k.settle();
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([60, 100]);
  const pose = k.doc.getElementById("room-entry-pose");
  pose.setAttribute("display", "none");
  k.doc.append(new FakeNode("output", {id: "baby-touch"}));
  const turns = [];
  bindBabyPicking(k.doc, pose, () => {}, k.clock, undefined, undefined, undefined, (type, detail) => {
    if (type === "spoon-turn") turns.push(detail);
    k.doc.dispatchEvent(new CustomEvent("babyz-" + type, {detail}));
  });
  // The jar rests at (98,231)-(118,261). The hand is 154 pixels from its centre.
  k.tick();
  k.tick();
  assert.deepEqual(turns, [{yaw: 0, rotationYZ: 0, distance: 154}, {yaw: 3, rotationYZ: 3, distance: 154}]);
  k.jar.setAttribute("display", "none");
  k.tick();
  assert.equal(turns.length, 2);
  k.jar.removeAttribute("display");
  k.cancel();
  k.tick();
  assert.equal(turns.length, 2);
});

test("a turned Spoon draws the held food and updates the grip, bite and dip points from the same model", () => {
  const k = kitchen(undefined, false, spoonModel());
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([60, 100]);
  const live = k.doc.getElementById("spoon-live");
  const turn = (rotationYZ, distance) => k.doc.dispatchEvent(
    new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ, distance}}));
  // Hand eight pixels from the target. The projected grip-to-mouth lengths round to 13, then 12.
  // The depth scale goes from 256 to 157 to 104, so ball 18's Z of 8 projects at X = 3.
  turn(64, 8);
  assert.equal(k.spoon.getAttribute("transform"), "translate(63 90)");
  assert.equal(k.spoon.dataset.mouthBall, "1,0");
  assert.equal(k.spoon.dataset.dipBall, "3,-8");
  turn(64, 0);
  assert.equal(k.spoon.dataset.dipBall, "3,-8");
  turn(64, 100);
  assert.equal(k.spoon.dataset.dipBall, "8,-8");
  turn(0);
  assert.equal(k.spoon.getAttribute("transform"), "translate(65 100)");
  assert.equal(k.spoon.dataset.mouthBall, "4,2");
  assert.equal(k.spoon.dataset.dipBall, "8,0");
  assert.doesNotMatch(live.innerHTML, /#a0a0a0/);
  k.spoon.dataset.food = "banana-food-jar";
  turn(0);
  assert.match(live.innerHTML, /#a0a0a0/);
  assert.ok(k.poses.every(node => node.getAttribute("display") === "none"));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-bite"));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: [60, 90]}));
  assert.equal(k.spoon.getAttribute("transform"), "translate(56 88)");
  assert.doesNotMatch(live.innerHTML, /#a0a0a0/);
  turn(64);
  assert.equal(k.spoon.dataset.dipBall, "8,-8");
  assert.equal(k.spoon.getAttribute("transform"), "translate(56 90)");
  // A second serving while the mouth still holds the Spoon. Restoring the same full pose moves the grip.
  k.spoon.dataset.food = "banana-food-jar";
  turn(64);
  k.move([70, 115]);
  assert.equal(k.spoon.getAttribute("transform"), "translate(56 90)");
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-restore"));
  assert.equal(k.spoon.getAttribute("transform"), "translate(75 105)");
  assert.match(live.innerHTML, /#a0a0a0/);
  k.cancel();
  assert.equal(live.getAttribute("display"), "none");
  assert.equal(k.spoon.dataset.holdBall, "0,0");
  assert.equal(k.spoon.dataset.dipBall, "0,10");
  assert.equal(k.spoon.dataset.mouthBall, "0,14");
  assert.equal(k.spoon.dataset.drawRect, "-5,-10,5,20");
});

test("a bitten Spoon stretches with the hand, holding ball 4 on the mouth until it returns to the grip", () => {
  const k = kitchen(undefined, false, spoonModel());
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([70, 105]);
  const turn = distance => k.doc.dispatchEvent(
    new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ: 0, distance}}));
  // The initial separation rounds to nine. The hand alone keeps the model at its base depth.
  turn(18);
  assert.equal(k.spoon.dataset.mouthBall, "4,2");
  k.doc.dispatchEvent(new Event("babyz-spoon-bite"));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: [60, 90]}));
  assert.equal(k.spoon.dataset.holdBall, "-10,0");
  assert.equal(k.spoon.getAttribute("transform"), "translate(52 88)");
  turn(27);
  assert.equal(k.spoon.dataset.dipBall, "24,0");
  assert.equal(k.spoon.getAttribute("transform"), "translate(48 88)");
  turn(0);
  assert.equal(k.spoon.dataset.mouthBall, "12,2");
  turn(27);
  k.doc.dispatchEvent(new Event("babyz-spoon-restore"));
  assert.equal(k.spoon.dataset.holdBall, "-5,0");
  assert.equal(k.spoon.getAttribute("transform"), "translate(75 105)");
});

test("an edge-on bite falls back to resting depth before drawing a wrapped or oversized rectangle", () => {
  const model = spoonModel();
  model.frame[2] = [0, 0, -2, 0, 0, 0];
  model.frame[4] = [0, 1, -2, 0, 0, 0];
  const k = kitchen(undefined, false, model);
  k.press([520, 110]);
  k.press([425, 40]);
  k.doc.dispatchEvent(new Event("babyz-spoon-bite"));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: [60, 90]}));
  // One pixel separates the points on both passes. At 128 the projected X is -32768 before adding
  // the ball radius and frame margin. At 200 it wraps to -14464, far beyond the width of the room.
  for (const distance of [128, 200]) {
    k.doc.dispatchEvent(new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ: 0, distance}}));
    assert.equal(k.spoon.dataset.mouthBall, "-2,1");
    assert.equal(k.spoon.getAttribute("transform"), "translate(62 89)");
  }
});

test("the tray and food closet test the turned Spoon at release before it returns to its resting pose", () => {
  function dropAt(hand) {
    const k = kitchen(undefined, true, spoonModel());
    k.press([520, 110]);
    k.press([425, 40]);
    k.move(hand);
    k.doc.dispatchEvent(new CustomEvent("babyz-spoon-turn", {detail: {yaw: 64, rotationYZ: 0, distance: 50}}));
    assert.equal(k.spoon.dataset.drawRect, "-12,-7,15,9");
    trayPointer(k.spoonHit, "pointerup", hand, 30);
    assert.equal(k.spoon.dataset.drawRect, "-5,-10,5,20");
    return k.spoon;
  }
  // The draw point is six pixels to the right of the hand. The tray starts at 100, the closet at 400.
  const tray = dropAt([95, 121]);
  assert.equal(tray.dataset.chairSlot, "0");
  assert.equal(tray.getAttribute("transform"), "translate(160 120)");
  assert.equal(dropAt([395, 60]).closest(".scene"), null);
  assert.equal(dropAt([285, 121]).dataset.chairSlot, undefined);
});

test("during a bite ball 4 follows the mouth while the hand moves and ball 2 rejoins the hand on restore", () => {
  const k = kitchen();
  k.press([520, 110]);
  k.press([425, 40]);
  k.spoon.dataset.food = "banana-food-jar";
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-bite"));
  assert.equal(k.spoon.dataset.food, "");
  assert.equal(k.pose(), "bitten");
  const mouth = point => k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: point}));
  mouth([150, 85]);
  assert.equal(k.spoon.getAttribute("transform"), "translate(150 71)");
  k.move([212, 135]);
  assert.equal(k.spoon.dataset.hand, "212,135");
  assert.equal(k.spoon.getAttribute("transform"), "translate(150 71)");
  mouth([155, 88]);
  assert.equal(k.spoon.getAttribute("transform"), "translate(155 74)");
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-restore"));
  assert.equal(k.pose(), "empty");
  assert.equal(k.spoon.getAttribute("transform"), "translate(212 135)");
  mouth([148, 80]);
  assert.equal(k.spoon.getAttribute("transform"), "translate(212 135)");
  // A cancelled hold of a spoon taken from the closet puts it back in the closet.
  k.cancel();
  assert.equal(k.doc.getElementById("spoon"), null);
  assert.equal(k.scene.dataset.heldToy, undefined);
});

test("letting go of a bitten spoon ends the attachment before any later mouth or restore event", () => {
  const k = kitchen();
  k.press([520, 110]);
  k.press([425, 40]);
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-bite"));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: [150, 85]}));
  k.release([190, 100]);
  assert.equal(k.pose(), "empty");
  const dropped = k.spoon.getAttribute("transform");
  assert.match(dropped, /^translate\(150 /);
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-mouth", {detail: [160, 95]}));
  k.doc.dispatchEvent(new CustomEvent("babyz-spoon-restore"));
  assert.equal(k.spoon.getAttribute("transform"), dropped);
});

test("a food carried with portions taken shows the grabbed group of its level", () => {
  const k = kitchen();
  k.jar.dataset.taken = "2";
  k.jar.dispatchEvent({type: "pointerdown", clientX: 105, clientY: 180, timeStamp: 0, pointerId: 2, isPrimary: true,
                       button: 0, bubbles: true, target: k.jar});
  assert.equal(k.jarFrame(), "grabbed-1");
});

test("the food closet gives a new food, and a gentle release over the open closet puts a food away", () => {
  const k = kitchen();
  const sounds = [];
  for (const type of ["babyz-fridge-food-pickup", "babyz-fridge-food-drop"]) {
    k.doc.addEventListener(type, event => sounds.push([type.replace("babyz-fridge-food-", ""), event.detail.food]));
  }
  const on = (node, type, [clientX, clientY], timeStamp) =>
    node.dispatchEvent({type, clientX, clientY, timeStamp, target: node, pointerId: 1, isPrimary: true, button: 0,
                        bubbles: true});
  const shownFrames = node => node.descendants().filter(child => child.dataset.foodFrame &&
                                                                 child.getAttribute("display") === null)
    .map(child => child.dataset.foodFrame);
  k.press([520, 110]);
  // Slot 2 gives a copy of the model in the hand, held at its hold magic (10, 15), with its pickup and Grabbed0.
  k.press([425, 80]);
  const copy = k.doc.getElementById("peas-food-jar-closet-1");
  assert.deepEqual([copy.getAttribute("display"), copy.dataset.foodModel, copy.dataset.held, k.scene.dataset.heldToy],
                   [null, undefined, "true", "peas-food-jar-closet-1"]);
  assert.equal(copy.getAttribute("transform"), "translate(415 65)");
  assert.deepEqual(shownFrames(copy), ["grabbed"]);
  assert.deepEqual(sounds, [["pickup", "peas-food-jar"]]);
  assert.equal(k.peasItem.getAttribute("display"), "none");
  // The model stays hidden, and the copy's stored frames wait hidden on the refrigerator's shelves.
  assert.deepEqual([k.peas.getAttribute("display"), k.peas.dataset.held], ["none", undefined]);
  const stored = k.shelves.children.at(-1);
  assert.deepEqual([stored.dataset.food, stored.dataset.stored, stored.dataset.slot, stored.getAttribute("display")],
                   ["peas-food-jar-closet-1", undefined, undefined, "none"]);
  // A fast release throws it without the drop sound. The hand's last move, 125 to the left, takes it to the left wall
  // before it meets the floor at y 250.
  on(copy, "pointermove", [300, 100], 0);
  on(copy, "pointerup", [300, 100], 0);
  assert.equal(copy.getAttribute("transform"), "translate(290 85)");
  k.settle();
  assert.equal(copy.getAttribute("transform"), "translate(0 231)");
  assert.deepEqual(shownFrames(copy), ["resting"]);
  assert.equal(sounds.length, 1);
  // Taken from the floor and released gently with its draw point (430, 85) inside the open closet, it goes away with
  // its drop sound.
  on(copy, "pointerdown", [10, 246], 1000);
  on(copy, "pointermove", [430, 85], 1100);
  on(copy, "pointerup", [431, 86], 1130);
  assert.deepEqual([copy.getAttribute("display"), copy.dataset.putAway, k.scene.dataset.heldToy], ["none", "", undefined]);
  assert.deepEqual(sounds.at(-1), ["drop", "peas-food-jar"]);
  // Once the slot gives its toy again, it gives that food anew, with nothing taken from it.
  for (let update = 0; update < TAKEN_UPDATES; update++) k.tick();
  assert.equal(k.peasItem.getAttribute("display"), null);
  copy.dataset.taken = "4";
  k.press([425, 80]);
  assert.equal(k.doc.getElementById("peas-food-jar-closet-2"), null);
  assert.deepEqual([copy.getAttribute("display"), copy.dataset.putAway, copy.dataset.taken, k.scene.dataset.heldToy],
                   [null, undefined, "0", "peas-food-jar-closet-1"]);
  // A cancelled hold puts it back in the closet.
  on(copy, "pointercancel", [0, 0], 1200);
  assert.deepEqual([copy.getAttribute("display"), copy.dataset.putAway, k.scene.dataset.heldToy], ["none", "", undefined]);
  // The refrigerator's own jar goes into the closet the same way.
  on(k.jar, "pointerdown", [110, 185], 2000);
  on(k.jar, "pointermove", [430, 85], 2100);
  on(k.jar, "pointerup", [430, 86], 2130);
  assert.deepEqual([k.jar.getAttribute("display"), k.jar.dataset.putAway], ["none", ""]);
  assert.deepEqual(sounds.at(-1), ["drop", "banana-food-jar"]);
});

test("a reload brings back a food the closet gave where it rests, until it goes back in the closet", () => {
  const records = new Map();
  const localStorage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, String(value))};
  const on = (node, type, [clientX, clientY], timeStamp) =>
    node.dispatchEvent({type, clientX, clientY, timeStamp, target: node, pointerId: 1, isPrimary: true, button: 0,
                        bubbles: true});
  const kept = id => JSON.parse(records.get("babyz:Kitchen:foods")).find(entry => entry.id === id);
  let k = kitchen(localStorage);
  k.press([520, 110]);
  k.press([425, 80]);
  // Held, the copy is not kept yet. Thrown to the left, it comes to rest at translate(0 231): its rectangle
  // (0, 0)-(20, 30) lies at (0, 231)-(20, 261).
  assert.deepEqual([...records], [["babyz:Kitchen:door:right", "1"]]);
  let copy = k.doc.getElementById("peas-food-jar-closet-1");
  on(copy, "pointermove", [300, 100], 0);
  on(copy, "pointerup", [300, 100], 0);
  k.settle();
  assert.deepEqual(kept("peas-food-jar-closet-1"), {id: "peas-food-jar-closet-1", rect: [0, 231, 20, 261]});
  // A reload copies the model again under the same id, at rest there with nothing taken from it, and its stored
  // frames wait hidden on the shelves.
  k = kitchen(localStorage);
  copy = k.doc.getElementById("peas-food-jar-closet-1");
  assert.deepEqual([copy.getAttribute("display"), copy.getAttribute("transform"), copy.dataset.foodModel, copy.dataset.taken],
                   [null, "translate(0 231)", undefined, "0"]);
  assert.deepEqual(copy.children.filter(child => child.dataset.foodFrame && child.getAttribute("display") === null)
    .map(child => child.dataset.foodFrame), ["resting"]);
  assert.equal(k.shelves.children.at(-1).dataset.food, "peas-food-jar-closet-1");
  assert.equal(k.shelves.children.at(-1).getAttribute("display"), "none");
  assert.equal(k.peas.getAttribute("display"), "none");
  // Put back in the still open closet, it is gone on the next reload.
  assert.equal(k.closet.dataset.open, "true");
  on(copy, "pointerdown", [10, 246], 1000);
  on(copy, "pointermove", [430, 85], 1100);
  on(copy, "pointerup", [431, 86], 1130);
  assert.equal(kept("peas-food-jar-closet-1"), undefined);
  k = kitchen(localStorage);
  assert.equal(k.doc.getElementById("peas-food-jar-closet-1"), null);
});

// The seated baby of kitchen-feeding.test.mjs, with the spoon's bite group and layered actions.
const GROUPS = {
  "chair-drop-": [3, "6,42", "chair-lift-"], "chair-sit-": [2, "42,42", "chair-lift-"],
  "suckle-start-": [1, "42,16", "held-reference-"], "suckle-a-": [2, "16,16", "held-reference-"],
  "suckle-b-": [2, "16,16", "held-reference-"], "suckle-end-": [1, "16,42", "chair-lift-"],
  "spoon-bite-": [2, "42,42", "chair-lift-"], "chair-lift-": [2, "42,6", "held-reference-"],
};

function seatedBaby({words = [], fullness, speech = false, shared = false, scripts = false, reactions = false, bowls, dislikedFoods,
                     state} = {}) {
  const handlers = {};
  const scene = {dataset: {chairSit: "150,100"}, addEventListener: (type, handler) => { handlers[type] = handler; },
                 querySelectorAll: () => [], setPointerCapture() {}};
  const nodes = {"baby-touch": {}};
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", ...extra}});
  for (const id of ["entry-reference-0", "held-reference-0", "landing-0", "landing-1"]) nodes[id] = frame({});
  for (const [prefix, [count, states, pickupSequence]] of Object.entries(GROUPS)) {
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame({suckleBall: "0,-10", pickupSequence, ...(i ? {} : {states})});
  }
  nodes["spoon-bite-1"].dataset.suckleBall = "4,-13";
  const layer = (frames, sounds) => ({dataset: {frames: String(frames)},
    children: sounds.map(([at, sound, script]) => ({dataset: {layerFrame: String(at), sound, script}}))});
  nodes["layered-bite"] = layer(0, [[0, "2430,2431"], [0, "2420"]]);
  nodes["layered-chew"] = layer(3, [[1, "2400"]]);
  nodes["layered-swallow"] = layer(2, [[0, "2440"]]);
  nodes["layered-hand-bite"] = layer(0, [[0, "2420"]]);
  if (scripts) {
    nodes["layered-bite"] = layer([0, 0], [[0, "2430", 0], [0, "2420", 0], [0, "2434", 1], [0, "2420", 1]]);
    nodes["layered-chew"] = layer([3, 2], [[1, "2400", 0], [1, "2410", 1]]);
    nodes["layered-swallow"] = layer([2, 2], [[0, "2440", 0], [0, "2440", 1]]);
    const variants = {433: ["chair-sit-"], 444: Array.from({length: 5}, (_, i) => `chair-444-${i}-`)};
    const actions = {12: [[["setFudgerTarget2", 16, 100]]], 348: [[["setFudgerTarget2", 16, 33]]],
                     463: [[["playAction2", 444, 1]],
                           [["playAction2", 12, 1], ["playAction2", 444, 1], ["playAction2", 348, 1]],
                           [["playAction2", 433, ["rand2", 1, 2]], ["playAction2", 433, 1]]],
                     464: [[["playAction2", 433, ["rand2", 1, 3]]],
                           [["startBlockLoop1", ["rand2", 1, 2]], ["lookAtUserEarCock0"],
                            ["playAction2", 433, ["rand2", 1, 2]], ["endBlock0"]],
                           [["playAction2", 433, 1], ["startBlockLoop1", ["rand2", 1, 2]], ["lookAtRandomPt0"],
                            ["playAction2", 433, ["rand2", 1, 2]], ["endBlock0"]]]};
    const chair = {variants, actions};
    if (reactions) {
      Object.assign(chair, {holdBall: 20, pivotBalls: [20]});
      actions[465] = [[["playAction2", 12, 1], ["playAction2", 445, 1], ["playAction2", 348, 1]]];
      nodes["layered-351"] = layer(2, [[0, "351"]]);
      for (const [id, cues, end] of [[445, [0, 1, 0, 8, 0], 42], [677, [0, 8, 0], 44], [449, [0, 0], 44]]) {
        const prefix = "chair-" + id + "-";
        variants[id] = [prefix];
        cues.forEach((cue, i) => {
          nodes[prefix + i] = frame({suckleBall: "3,-10", pivots: "6,-3", cueMask: String(cue),
                                    pickupSequence: "chair-lift-", ...(i ? {} : {states: "42," + end})});
        });
      }
      scene.querySelectorAll = selector => selector.includes("[data-toy-kind]") && nodes.blob ? [nodes.blob] : [];
    }
    nodes["chair-scripts"] = {dataset: {scripts: JSON.stringify(chair)}};
    for (const prefix of variants[444]) {
      for (let i = 0; i < 7; i++) nodes[prefix + i] = frame({suckleBall: "0,-10", pickupSequence: "chair-lift-",
                                                             ...(i ? {} : {states: "42,42"})});
    }
    for (const node of Object.values(nodes)) if (node.dataset?.suckleBall) node.dataset.headBall = "0,-25";
    for (const action of [108, 112, 118, 109]) {
      const vocal = layer(2, [[0, String(action)]]);
      vocal.dataset.voice = "";
      nodes["layered-" + action] = vocal;
    }
  }
  if (speech) {
    for (const [action, slot] of [[22, "103"], [24, "168"], [25, "213"], [109, "188"]]) {
      const vocal = layer(scripts ? 4 : 2, [[0, slot]]);
      vocal.dataset.voice = "";
      nodes["layered-" + action] = vocal;
    }
    if (shared) nodes["baby-voice"] = {dataset: {babble: "27"}};
  }
  // The spoon: ball 4 lies 4 above its translation and its draw rectangle is centred on it.
  const spoon = {id: "spoon", transform: "translate(0 0)", dataset: {mouthBall: "0,-4", drawRect: "-5,-10,5,10", food: ""},
                 getAttribute() { return this.transform; }};
  nodes.spoon = spoon;
  // A cracker from the Cracker Box: edible, of flavor -1, its resting frame (-5, -3)-(5, 3) about its translation.
  const frameOf = {x: -5, y: -3, width: 10, height: 6};
  const cracker = {id: "kitchen-cracker-1-closet-1", transform: "translate(0 0)",
                   dataset: {toyKind: "cracker", edible: "100", flavor: "-1"},
                   getAttribute(name) { return name === "transform" ? this.transform : null; },
                   querySelectorAll: () => [{getAttribute: name => frameOf[name] ?? null}]};
  nodes[cracker.id] = cracker;
  if (fullness !== undefined) nodes["baby-care"] = {dataset: {fullness: String(fullness)}};
  if (dislikedFoods) nodes["babyz-storage"] = {dataset: {dislikedFoods}};
  const screen = (left, top) => () => ({inverse: () => ({left, top})});
  const room = {
    href: "#entry-reference-0", transform: "translate(60 90)", dataset: {floorCell: "320", roomFloors: "100"},
    closest: () => scene, getAttribute(name) { return name === "href" ? this.href : this.transform; },
    setAttribute(name, value) { if (name === "href") this.href = value; else this.transform = value; },
    ownerSVGElement: {getScreenCTM: screen(0, 0), viewBox: {baseVal: {x: 0, y: 0, width: 320, height: 160}},
                      createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }})},
  };
  room.getScreenCTM = () => ({inverse: () => {
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(room.transform).map(Number);
    return {left: x, top: y};
  }});
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: baby.reduced}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random() { assert.ok(words.length, "unexpected random draw"); return words.shift() / 32768; }},
  };
  const baby = {room, scene, spoon, cracker, nodes, timers, words, state, reduced: false, events: []};
  // The spoon module's part: the bite empties the spoon. The movable toy module's: an eaten treat leaves the hand.
  const onFeeding = (type, detail) => {
    baby.events.push([type, detail]);
    if (type === "spoon-bite") spoon.dataset.food = "";
    if (type === "food-hand") {
      detail.portion = nodes.blob = {id: "blob", dataset: {toyKind: "food-blob", edible: "100", drawRect: "-3,-2,3,2"},
        transform: "translate(0 0)", getAttribute(name) { return this[name]; },
        setAttribute(name, value) { this[name] = value; }};
    }
    if (type === "treat-eaten") delete scene.dataset.heldToy;
  };
  const {hear: hearLook, looks} = lookList();
  Object.assign(baby, {looks});
  const doc = {getElementById: id => nodes[id], addEventListener() {}, dispatchEvent: hearLook};
  if (bowls) {
    nodes["spoon-live"] = {};
    scene.querySelectorAll = selector => selector === "[data-capacity]" ? bowls : [];
    // A closer bowl in another room must not attract the Spoon.
    const other = new FakeNode("g", {dataset: {capacity: "10"}, attributes: {transform: "translate(188 89)"},
                                     children: [image({foodFrame: "resting"}, [-5, -5, 10, 10])]});
    doc.querySelectorAll = selector => selector === "[data-capacity]" ? [other, ...bowls] : [];
  }
  if (shared) {
    baby.state = createBabyState(doc, () => 0, () => null);
    baby.state.voice.wait = 1000;
  }
  bindBabyPicking(doc, room, () => {}, clock, () => {}, () => {}, () => {}, onFeeding, baby.state);
  const event = (clientX, clientY) => ({type: "pointerup", clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                        target: {closest: () => null}});
  baby.press = (x, y) => handlers.pointerdown(event(x, y));
  baby.release = (x, y) => handlers.pointerup(event(x, y));
  baby.tick = () => {
    assert.equal(timers.length, 1);
    timers.shift()();
    return room.href.slice(1);
  };
  // The hand holds the spoon with ball 4 at (x, y), or lets it go.
  baby.hold = (point, food = spoon.dataset.food) => {
    spoon.dataset.food = food;
    if (!point) {
      delete scene.dataset.heldToy;
      delete spoon.dataset.hand;
      return;
    }
    scene.dataset.heldToy = "spoon";
    spoon.transform = `translate(${point[0]} ${point[1] + 4})`;
    spoon.dataset.hand = `${point[0]},${point[1] + 4}`;
  };
  // The hand holds the cracker with its draw point at (x, y).
  baby.feed = ([x, y]) => {
    scene.dataset.heldToy = cracker.id;
    cracker.transform = `translate(${x} ${y})`;
  };
  baby.of = type => baby.events.filter(([name]) => name === type).map(([, detail]) => detail);
  // Seat the baby: four updates show action 433's last frame on the seat, with its mouth at (150, 85).
  handlers.pointerdown(event(60, 90));
  handlers.pointermove(event(150, 60));
  handlers.pointerup(event(150, 60));
  for (let update = 0; update < 4; update++) baby.tick();
  assert.equal(room.href, "#chair-sit-1");
  assert.equal(room.transform, "translate(150 95)");
  return baby;
}

function trayPointer(node, type, [clientX, clientY], timeStamp = 0) {
  node.dispatchEvent({type, clientX, clientY, timeStamp, target: node, pointerId: 1, isPrimary: true, button: 0,
                      bubbles: true});
}

function tugUtensil(toy, actor = "main", cancel = false) {
  const detail = {actor, cancel};
  toy.dispatchEvent(new CustomEvent("babyz-toy-tug", {detail}));
  return Boolean(detail.taken);
}

test("the baby frees a tray place, returns a bottle or spoon to another place and can throw it", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const records = new Map();
    const k = cabinets(records, [{id, ...id === "milk-bottle" && {slots: []}, room: [{tray: 0}, {tray: 1}]}]);
    const [first, toy] = k.scene.querySelectorAll(id === "spoon" ? "[data-mouth-ball]" : "[data-nipple-ball]");
    const saved = () => JSON.parse(records.get("babyz:Kitchen:foods")).find(row => row.id === id).room;
    const act = (action, extra) => k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-" + action,
      {detail: {toy: toy.id, ...extra}}));
    assert.notEqual(first.closest("svg"), toy.closest("svg"));
    k.doc.dispatchEvent(new Event("babyz-chair-tray"));
    act("hold");
    assert.equal(toy.dataset.chairSlot, undefined);
    assert.equal(toy.style.translate, "");
    assert.equal(first.dataset.chairSlot, "0");
    assert.equal(saved()[1].tray, undefined);
    toy.setAttribute("transform", "translate(235 60)");
    act("drop", {tray: true});
    assert.equal(toy.dataset.chairSlot, "2");
    assert.equal(toy.getAttribute("transform"), "translate(235 130)");
    assert.deepEqual(saved(), [{tray: 0}, {tray: 2}]);
    act("hold");
    act("drop", {dx: 40, dy: -20});
    k.tick();
    assert.ok(placeOf(toy)[0] > 235);
    k.settle();
    assert.deepEqual(saved(), [{tray: 0}, {at: placeOf(toy)}]);
  }
});

test("a crawl replaces a loose utensil's velocity without a tray sound or a push on a held copy", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{tray: 0}, {at: [210, 200]}]}]);
    const spoon = id === "spoon";
    const [tray, loose] = k.scene.querySelectorAll(spoon ? "[data-mouth-ball]" : "[data-nipple-ball]");
    const motions = [], sounds = [];
    k.doc.addEventListener("babyz-toy-motion", ({detail}) => motions.push([detail.toy.id, detail.dx, detail.dy]));
    for (const toy of [tray, loose]) {
      toy.addEventListener(spoon ? "babyz-spoon-sound" : "babyz-milk-bottle-drop", () => sounds.push(toy.id));
    }
    function bump(toy, dx) {
      k.doc.dispatchEvent(new CustomEvent("babyz-toy-nudge", {detail: {toy: toy.id, dx, dy: 0}}));
      k.doc.dispatchEvent(new CustomEvent("babyz-toy-used", {detail: {toy: toy.id, room: true}}));
    }
    bump(tray, 10);
    bump(loose, 5);
    k.tick();
    const right = placeOf(loose)[0];
    assert.ok(right > 210, id);
    bump(loose, -15);
    assert.deepEqual(sounds, [], id);
    k.tick();
    assert.ok(placeOf(loose)[0] < right, id);
    k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: loose.id, actor: "main"}}));
    assert.equal(loose.dataset.babyHolder, "main");
    bump(loose, 10);
    assert.deepEqual(motions, [[loose.id, 5, 0], [loose.id, -15, 0]], id);
    assert.equal(tray.dataset.chairSlot, "0");
  }
});

test("a baby can stop a moving Spoon or Milk Bottle on the floor and release the same copy", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{at: [210, 200]}]}]);
    const toy = k.scene.querySelector(id === "spoon" ? "[data-mouth-ball]" : "[data-nipple-ball]");
    function act(type, extra) {
      const detail = {toy: toy.id, actor: "main", ...extra};
      k.doc.dispatchEvent(new CustomEvent("babyz-toy-" + type, {detail}));
      return detail.accepted;
    }
    act("swat", {dx: 40, dy: -20, use: true});
    k.tick();
    const at = placeOf(toy);
    assert.ok(at[0] > 210, id);
    assert.equal(act("baby-hold"), true);
    assert.equal(act("baby-hold", {actor: "playmate1-"}), false);
    act("swat", {dx: 60, dy: 0, use: true});
    k.settle();
    assert.deepEqual(placeOf(toy), at);
    assert.equal(toy.dataset.babyHolder, "main");
    assert.equal(act("baby-drop", {dx: -40, dy: -10}), true);
    k.tick();
    assert.ok(placeOf(toy)[0] < at[0], id);
    assert.equal(toy.dataset.babyHolder, undefined);
  }
});

test("a baby swatting the offered utensil makes its sound without knocking it loose or interrupting a feed", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{at: [210, 200]}]}]);
    const spoon = id === "spoon";
    const toy = k.scene.querySelector(spoon ? "[data-mouth-ball]" : "[data-nipple-ball]");
    trayPointer(toy.querySelector("rect"), "pointerdown", [210, 200]);
    const grip = toy.babyzGrip;
    let sounds = 0;
    toy.addEventListener(spoon ? "babyz-spoon-sound" : "babyz-milk-bottle-drop", () => sounds++);
    const swat = offered => k.doc.dispatchEvent(new CustomEvent("babyz-toy-swat",
      {detail: {toy: toy.id, dx: 60, dy: 0, use: true, offered}}));
    swat(false);
    assert.equal(sounds, 0);
    swat(true);
    assert.equal(sounds, 1, id);
    assert.equal(k.held(), toy);
    assert.equal(grip.held, true);
    k.doc.dispatchEvent(new Event(spoon ? "babyz-spoon-bite" : "babyz-suckle-start"));
    assert.equal(grip.held, false);
    const before = sounds;
    swat(true);
    assert.equal(sounds, before);
    assert.equal(k.held(), toy);
  }
});

test("a gathering baby can take the cursor's utensil between feeds without a second drop", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{at: [210, 200]}]}]);
    const toy = k.scene.querySelector(id === "spoon" ? "[data-mouth-ball]" : "[data-nipple-ball]");
    const hit = toy.querySelector("rect");
    hit.hasPointerCapture = pointer => hit.captured === pointer;
    hit.releasePointerCapture = () => { delete hit.captured; };
    const take = offered => {
      const detail = {toy: toy.id, actor: "playmate1-", offered};
      k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
      return detail.accepted;
    };
    trayPointer(hit, "pointerdown", [210, 200]);
    const old = toy.babyzGrip;
    assert.equal(old.held, true);
    trayPointer(hit, "pointercancel", [210, 200]);
    trayPointer(hit, "pointerdown", [210, 200]);
    const grip = toy.babyzGrip;
    assert.equal(old.held, false);
    assert.equal(grip.held, true);
    assert.equal(take(false), false);
    k.doc.dispatchEvent(new Event(id === "spoon" ? "babyz-spoon-bite" : "babyz-suckle-start"));
    assert.equal(grip.held, false);
    assert.equal(take(true), false);
    assert.equal(k.held(), toy);
    k.doc.dispatchEvent(new Event(id === "spoon" ? "babyz-spoon-restore" : "babyz-suckle-end"));
    assert.equal(grip.held, true);
    assert.equal(take(true), true);
    assert.equal(grip.held, false);
    assert.equal(hit.captured, undefined);
    assert.equal(toy.dataset.hand, undefined);
    assert.equal(toy.dataset.held, undefined);
    assert.equal(k.scene.dataset.heldToy, undefined);
    toy.setAttribute("transform", "translate(260 210)");
    trayPointer(hit, "lostpointercapture", [310, 200]);
    trayPointer(hit, "pointerup", [310, 200]);
    k.settle();
    assert.deepEqual(placeOf(toy), [260, 210]);
    assert.equal(toy.dataset.babyHolder, "playmate1-");
  }
});

test("a visiting baby claims a tray utensil until its own release or the player takes it", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{tray: 0}]}]);
    const toy = k.scene.querySelector('[data-chair-slot="0"]');
    const act = (action, actor) => {
      const detail = {toy: toy.id, actor, tray: true};
      k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-" + action, {detail}));
      return detail.accepted;
    };
    assert.equal(act("hold", "playmate1-"), true);
    assert.equal(act("hold", "playmate2-"), false);
    assert.equal(act("drop", "main"), false);
    assert.equal(toy.dataset.babyHolder, "playmate1-");
    assert.equal(toy.dataset.chairSlot, undefined);
    assert.equal(act("drop", "playmate1-"), true);
    assert.equal(toy.dataset.chairSlot, "0");
    assert.equal(act("hold", "playmate2-"), true);
    const taken = [];
    k.scene.addEventListener("babyz-toy-taken", event => taken.push(event.detail));
    const hit = toy.querySelector("rect");
    trayPointer(hit, "pointerdown", [160, 125]);
    assert.equal(hit.captured, 1);
    assert.equal(toy.dataset.held, "true");
    assert.equal(k.scene.dataset.heldToy, undefined);
    assert.equal(tugUtensil(toy, "playmate1-"), false);
    for (let i = 0; i < 9; i++) assert.equal(tugUtensil(toy, "playmate2-"), false);
    assert.deepEqual(taken, []);
    assert.equal(toy.dataset.babyHolder, "playmate2-");
    assert.equal(toy.dataset.hand, undefined);
    assert.equal(tugUtensil(toy, "playmate2-"), true);
    assert.deepEqual(taken, [{toy, actor: "playmate2-"}]);
    assert.equal(toy.dataset.babyHolder, undefined);
    assert.equal(k.held(), toy);
    assert.equal(act("drop", "playmate2-"), false);
    trayPointer(hit, "pointerup", [160, 125]);
    assert.equal(toy.dataset.chairSlot, "0");
    assert.equal(act("drop", "playmate2-"), false);
    assert.equal(toy.dataset.chairSlot, "0");
  }
});

test("a short tug leaves a Spoon or Milk Bottle with the baby and a drop ends the tug", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{tray: 0}]}]);
    const toy = k.scene.querySelector('[data-chair-slot="0"]'), hit = toy.querySelector("rect");
    const at = placeOf(toy);
    const act = (action, actor = "main") => {
      const detail = {toy: toy.id, actor, tray: true};
      k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-" + action, {detail}));
      return detail.accepted;
    };
    assert.equal(act("hold"), true);
    for (const stop of ["pointerup", "pointercancel", "lostpointercapture", "cancel", "pagehide"]) {
      trayPointer(hit, "pointerdown", at);
      for (let i = 0; i < 9; i++) assert.equal(tugUtensil(toy), false, stop);
      assert.equal(toy.dataset.held, "true");
      if (stop === "cancel") tugUtensil(toy, "main", true);
      else if (stop === "pagehide") k.close();
      else trayPointer(hit, stop, at);
      assert.equal(tugUtensil(toy), false);
      assert.equal(toy.dataset.held, undefined);
      assert.equal(toy.dataset.babyHolder, "main");
      assert.equal(k.scene.dataset.heldToy, undefined);
      assert.deepEqual(placeOf(toy), at);
    }
    trayPointer(hit, "pointerdown", at);
    assert.equal(tugUtensil(toy), false);
    assert.equal(act("drop", "other"), false);
    assert.equal(toy.dataset.held, "true");
    assert.equal(act("drop"), true);
    assert.equal(toy.dataset.held, undefined);
    assert.equal(toy.dataset.chairSlot, "0");
    assert.equal(tugUtensil(toy), false);
    trayPointer(hit, "pointerdown", at);
    assert.equal(k.held(), toy);
    trayPointer(hit, "pointerup", at);
  }
});

test("a floor utensil pauses a tug outside the moving grip and can feed the baby after the tenth pull", () => {
  for (const id of ["spoon", "milk-bottle"]) {
    const k = cabinets(new Map(), [{id, ...id === "milk-bottle" && {slots: []}, room: [{at: [210, 200]}]}]);
    const toy = k.scene.querySelector(id === "spoon" ? "[data-mouth-ball]" : "[data-nipple-ball]");
    const hit = toy.querySelector("rect");
    if (id === "spoon") toy.dispatchEvent(new CustomEvent("babyz-spoon-fill", {cancelable: true,
      detail: {serving: "banana-food-jar", flavor: 13}}));
    k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: toy.id}}));
    // Both test drawings have bounds [-5, -10, 5, 20]. The right and bottom edges miss.
    trayPointer(hit, "pointerdown", [215, 200]);
    assert.equal(toy.dataset.held, undefined);
    trayPointer(hit, "pointerdown", [205, 190]);
    for (let i = 0; i < 5; i++) assert.equal(tugUtensil(toy), false);
    toy.setAttribute("transform", "translate(260 210)");
    trayPointer(hit, "pointermove", [260, 230]);
    for (let i = 0; i < 10; i++) assert.equal(tugUtensil(toy), false);
    assert.deepEqual(placeOf(toy), [260, 210]);
    assert.equal(k.scene.dataset.heldToy, undefined);
    if (id === "spoon") assert.equal(toy.dataset.food, "banana-food-jar");
    trayPointer(hit, "pointermove", [255, 200]);
    for (let i = 0; i < 4; i++) assert.equal(tugUtensil(toy), false);
    assert.equal(tugUtensil(toy), true);
    assert.equal(k.held(), toy);
    assert.equal(toy.dataset.hand, "255,200");
    assert.equal(toy.dataset.babyHolder, undefined);
    assert.equal(tugUtensil(toy), false);
    trayPointer(hit, "pointermove", [150, 90]);
    if (id === "spoon") {
      assert.equal(toy.dataset.food, "banana-food-jar");
      k.doc.dispatchEvent(new Event("babyz-spoon-bite"));
      assert.equal(toy.dataset.food, "");
      k.doc.dispatchEvent(new Event("babyz-spoon-restore"));
    } else {
      k.doc.dispatchEvent(new Event("babyz-suckle-start"));
      k.doc.dispatchEvent(new CustomEvent("babyz-suckle-mouth", {detail: [154, 82]}));
      assert.deepEqual(placeOf(toy), [150, 88]);
      k.doc.dispatchEvent(new Event("babyz-suckle-end"));
    }
    assert.deepEqual(placeOf(toy), [150, 90]);
    trayPointer(hit, "pointerup", [150, 90]);
    assert.equal(k.scene.dataset.heldToy, undefined);
  }
});

test("a turned Milk Bottle draws at the projected grip, hides the nipple at the mouth and rests on release", () => {
  const model = spoonModel();
  model.frame = [[-4, 0, 0], [-8, 0, 0], [0, 0, 0], [12, 0, 16]].map(point => [...point, 0, 0, 0]);
  model.balls.length = 4;
  model.balls[3].fill = 160;
  const k = kitchen(undefined, true, null, false, model);
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  const turn = (roll, preTilt = 0, distance = 20) => k.doc.dispatchEvent(
    new CustomEvent("babyz-bottle-turn", {detail: {roll, preRoll: 64, preTilt, distance}}));
  trayPointer(hit, "pointerdown", [200, 130]);
  const live = k.doc.getElementById("bottle-live");
  assert.equal(bottle.dataset.drawRect, "-5,-10,5,20");
  turn(64);
  // The floor baby notices and walks to the middle of the turned rectangle, relative to the bottle's origin.
  assert.equal(bottle.dataset.drawRect, "-19,-7,15,7");
  assert.equal(bottle.dataset.holdBall, "4,0");
  assert.equal(bottle.dataset.nippleBall, "-12,0");
  assert.equal(bottle.getAttribute("transform"), "translate(196 130)");
  assert.match(live.innerHTML, /#a0a0a0/);
  turn(-64);
  assert.equal(bottle.getAttribute("transform"), "translate(204 130)");
  // Turn Z fully into X. The hand alone permits only shrinkage, measured between balls 3 and 1.
  turn(64, 64, 8);
  assert.equal(bottle.dataset.nippleBall, "8,0");
  turn(64, 64, 0);
  assert.equal(bottle.dataset.nippleBall, "8,0");
  turn(64, 64, 32);
  assert.equal(bottle.dataset.nippleBall, "16,0");
  k.doc.dispatchEvent(new Event("babyz-suckle-start"));
  k.doc.dispatchEvent(new CustomEvent("babyz-suckle-mouth", {detail: [168, 130]}));
  turn(64, 64, 32);
  assert.equal(bottle.dataset.nippleBall, "32,0");
  assert.equal(bottle.getAttribute("transform"), "translate(136 130)");
  assert.doesNotMatch(live.innerHTML, /#a0a0a0/);
  k.doc.dispatchEvent(new Event("babyz-suckle-end"));
  assert.match(live.innerHTML, /#a0a0a0/);
  assert.equal(bottle.getAttribute("transform"), "translate(200 130)");
  turn(64);
  trayPointer(hit, "pointerup", [200, 130]);
  assert.equal(bottle.dataset.chairSlot, "1");
  assert.equal(bottle.dataset.holdBall, "0,0");
  assert.equal(bottle.dataset.nippleBall, "4,-6");
  assert.equal(bottle.dataset.drawRect, "-5,-10,5,20");
  assert.equal(k.doc.getElementById("bottle-live"), null);
  assert.equal(bottle.querySelector('[data-bottle-pose="whole"]').getAttribute("display"), null);
});

test("ball 3 of a suckled Milk Bottle follows the mouth until ball 0 rejoins the hand or the bottle drops", () => {
  const k = kitchen(undefined, true);
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  const mouth = point => k.doc.dispatchEvent(new CustomEvent("babyz-suckle-mouth", {detail: point}));
  trayPointer(hit, "pointerdown", [146, 110]);
  k.doc.dispatchEvent(new Event("babyz-suckle-start"));
  mouth([150, 85]);
  assert.equal(bottle.getAttribute("transform"), "translate(146 91)");
  trayPointer(hit, "pointermove", [246, 91]);
  assert.equal(bottle.dataset.hand, "246,91");
  assert.equal(bottle.getAttribute("transform"), "translate(146 91)");
  mouth([154, 82]);
  assert.equal(bottle.getAttribute("transform"), "translate(150 88)");
  k.doc.dispatchEvent(new Event("babyz-suckle-end"));
  assert.equal(bottle.getAttribute("transform"), "translate(246 91)");
  trayPointer(hit, "pointermove", [146, 91]);
  k.doc.dispatchEvent(new Event("babyz-suckle-start"));
  mouth([150, 85]);
  trayPointer(hit, "pointerup", [146, 91]);
  const dropped = bottle.getAttribute("transform");
  mouth([154, 82]);
  k.doc.dispatchEvent(new Event("babyz-suckle-end"));
  assert.equal(bottle.getAttribute("transform"), dropped);
});

// The car asks for hits on its inset rectangle. The can asks the same room which toys lie under its spout.
function bottleTargets(scene, rect) {
  const hits = [], under = [];
  scene.dispatchEvent(new CustomEvent("babyz-toy-bump", {detail: {toy: {}, rect, hits}}));
  scene.dispatchEvent(new CustomEvent("babyz-toy-pour", {detail: {toy: {}, rect, under}}));
  return {hits, under};
}

test("the car and watering can see only the overlapping bottle in their own room", () => {
  const k = kitchen(undefined, true, null, true, null, null, 0, null, {});
  const first = k.doc.getElementById("milk-bottle"), bottle = k.doc.getElementById("nursery-milk-bottle");
  const nursery = bottle.closest(".scene"), rect = [14, 29, 30, 50];
  // Both bottles cover (5,0) to (15,30). Touching an edge is not enough.
  for (const edge of [[15, 0, 30, 50], [5, 30, 30, 50]]) {
    assert.deepEqual(bottleTargets(nursery, edge), {hits: [], under: []});
  }
  const {hits, under} = bottleTargets(nursery, rect);
  assert.deepEqual(under, [bottle]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].toy, bottle);
  assert.ok(hits[0].free && hits[0].size < 100);
  bottle.setAttribute("display", "none");
  assert.deepEqual(bottleTargets(nursery, rect), {hits: [], under: []});
  k.scene.hidden = false;
  assert.deepEqual(bottleTargets(k.scene, rect).under, [first]);
  // The live drawing can change the rectangle without changing the original hit area.
  first.dataset.drawRect = "20,0,40,10";
  assert.deepEqual(bottleTargets(k.scene, rect), {hits: [], under: []});
  assert.deepEqual(bottleTargets(k.scene, [30, 10, 31, 11]).under, [first]);
});

test("a car adds to the Nursery bottle's roll after a cancelled grab and the combined speed plays the drop", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const k = kitchen(storage, true, null, true, null, null, 0, null, {});
  const bottle = k.doc.getElementById("nursery-milk-bottle"), hit = bottle.querySelector("rect");
  const nursery = bottle.closest(".scene"), foods = records.get("babyz:Kitchen:foods");
  nursery.querySelector("[data-room-floors]").dataset.roomMaterials = "ddd,ddd";
  bottle.setAttribute("transform", "translate(220 180)");
  let drops = 0;
  nursery.addEventListener("babyz-milk-bottle-drop", () => drops++);
  const bump = () => bottleTargets(nursery, [215, 170, 225, 200]).hits[0];
  bump().push(29, 0);
  assert.equal(drops, 0);
  trayPointer(hit, "pointerdown", [220, 180]);
  assert.equal(bump().free, false);
  trayPointer(hit, "pointercancel", [220, 180]);
  bump().push(1, 0);
  assert.equal(drops, 1);
  k.tick();
  assert.deepEqual(placeOf(bottle), [250, 180]);
  k.settle();
  const [x, y] = placeOf(bottle);
  assert.ok(x > 250);
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:nursery-milk-bottle")).rect,
                   [x - 5, y - 10, x + 5, y + 20]);
  assert.equal(records.get("babyz:Kitchen:foods"), foods);
});

test("the car reaches a tray bottle without knocking it off and neither query keeps a returned closet copy", () => {
  const k = kitchen(undefined, true);
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  trayPointer(hit, "pointerdown", [160, 135]);
  trayPointer(hit, "pointerup", [160, 135]);
  let taps = 0;
  bottle.addEventListener("babyz-milk-bottle-drop", () => taps++);
  const {hits, under} = bottleTargets(k.scene, [150, 100, 170, 140]);
  assert.deepEqual(under, []);
  assert.equal(hits[0].toy, bottle);
  hits[0].push(2, 1);
  assert.equal(taps, 1);
  assert.equal(bottle.dataset.chairSlot, "0");
  assert.deepEqual(placeOf(bottle), [160, 120]);
  k.press([520, 110]);
  k.press([470, 95]);
  const copy = k.doc.getElementById(k.scene.dataset.heldToy), area = [400, 20, 540, 120];
  assert.equal(bottleTargets(k.scene, area).hits[0].toy, copy);
  trayPointer(copy.querySelector("rect"), "pointermove", [430, 45]);
  trayPointer(copy.querySelector("rect"), "pointerup", [430, 45], 30);
  assert.deepEqual(bottleTargets(k.scene, area), {hits: [], under: []});
});

function bottleHouse(records, nursery = null, chest = true, cribDrop = null, foodKind) {
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const k = kitchen(storage, true, null, true, null, null, 0, null, nursery, chest, false, cribDrop, foodKind);
  k.scene.hidden = false;
  return withChest(k);
}

test("the Red Toy Car can hit a tray Spoon and the Watering Can reaches only loose Spoons", () => {
  const records = openFrog();
  records.set("babyz:Kitchen:foods", JSON.stringify([
    {id: "banana-food-jar", rect: [100, 170, 120, 200]},
    {id: "spoon", room: [{at: [240, 200], area: "Nursery"}, {tray: 1}, {chest: 0}]},
  ]));
  const k = bottleHouse(records, {});
  const under = (scene, rect) => bottleTargets(scene, rect).under.map(toy => toy.id);
  const hits = (scene, rect) => bottleTargets(scene, rect).hits;
  // The first dip leaves a shorter resting frame. Its new top edge only touches the same patch of water.
  const rim = [119, 160, 130, 174];
  assert.deepEqual(under(k.scene, rim), [k.jar.id]);
  const [jar] = hits(k.scene, rim);
  assert.equal(jar.toy, k.jar);
  assert.equal(jar.size, 100);
  k.jar.dataset.taken = "1";
  k.jar.dispatchEvent(new CustomEvent("babyz-food-dip", {detail: {portion: true}}));
  k.settle();
  assert.equal(k.jarFrame(), "resting-1");
  assert.deepEqual(under(k.scene, rim), []);
  assert.deepEqual(hits(k.scene, rim), []);
  assert.deepEqual(under(k.scene, [119, 160, 130, 175]), [k.jar.id]);
  assert.equal(hits(k.scene, [119, 160, 130, 175])[0].toy, k.jar);
  // The Spoon in the Nursery covers (235,190) to (245,220). The Kitchen copies belong to the tray and chest.
  assert.deepEqual(under(k.scene, [50, 50, 600, 300]), [k.jar.id]);
  assert.deepEqual(under(k.nursery, [245, 210, 260, 230]), []);
  assert.deepEqual(under(k.nursery, [244, 210, 260, 230]), [k.spoon.id]);
  assert.deepEqual(hits(k.nursery, [245, 210, 260, 230]), []);
  assert.equal(hits(k.nursery, [244, 210, 260, 230])[0].toy, k.spoon);
  const targets = hits(k.scene, [50, 50, 600, 300]);
  assert.equal(targets.length, 2);
  const tray = targets.find(({toy}) => toy.dataset.chairSlot === "1");
  const sounds = [];
  tray.toy.addEventListener("babyz-spoon-sound", ({detail}) => sounds.push(detail));
  const at = placeOf(tray.toy);
  tray.push(1, 2);
  k.tick();
  assert.deepEqual(sounds, ["drop"]);
  assert.deepEqual(placeOf(tray.toy), at);
  assert.equal(tray.toy.dataset.chairSlot, "1");
});

test("the car adds to a loose Spoon's motion after a cancelled grab and leaves its serving in place", () => {
  const records = openFrog(), key = "babyz:Kitchen:foods";
  records.set(key, JSON.stringify([{id: "spoon", room: [{at: [240, 200], area: "Nursery"}]}]));
  const k = bottleHouse(records);
  k.nursery.querySelector("[data-room-floors]").dataset.roomMaterials = "ddd,ddd";
  const target = () => bottleTargets(k.nursery, [235, 190, 245, 220]).hits[0];
  assert.ok(target().free && target().size < 100);
  const sounds = [];
  k.spoon.addEventListener("babyz-spoon-sound", ({detail}) => sounds.push(detail));
  target().push(29, 0);
  assert.deepEqual(sounds, []);
  trayPointer(k.spoonHit, "pointerdown", [240, 200]);
  assert.equal(target().free, false);
  trayPointer(k.spoonHit, "pointercancel", [240, 200]);
  assert.deepEqual(sounds, ["pickup"]);
  k.spoon.dispatchEvent(new CustomEvent("babyz-spoon-fill", {detail: {serving: "banana-food-jar", flavor: 0}}));
  target().push(1, 0);
  assert.deepEqual(sounds, ["pickup", "food"]);
  k.tick();
  assert.deepEqual(placeOf(k.spoon), [270, 200]);
  k.settle();
  assert.equal(k.spoon.dataset.food, "banana-food-jar");
  const [x, y] = placeOf(k.spoon);
  assert.ok(x > 270);
  assert.deepEqual(JSON.parse(records.get(key)).find(entry => entry.id === "spoon").room,
                   [{at: [x, y], area: "Nursery"}]);
});

function moveBottle(bottle, point) {
  const hit = bottle.querySelector("rect");
  if (!bottle.dataset.held) trayPointer(hit, "pointerdown", placeOf(bottle));
  trayPointer(hit, "pointermove", point);
  trayPointer(hit, "pointerup", point, 30);
}

function dropFood(food, point) {
  trayPointer(food, "pointermove", point);
  trayPointer(food, "pointerup", point, 30);
}

test("a jar from the refrigerator travels with the Spoon and feeds it in the new room", () => {
  const records = openFrog();
  const first = bottleHouse(records);
  first.press([5, 5]);
  first.press([50, 40]);
  dropFood(first.jar, [300, 100]);
  assert.equal(first.jar.dataset.chestSlot, "0");
  assert.equal(first.slots.children.length, 1);
  first.nursery.append(first.chest);
  first.take();
  assert.equal(first.nursery.dataset.heldToy, first.jar.id);
  trayPointer(first.jar, "pointercancel", [305, 105]);
  assert.equal(first.slots.children.length, 1);
  assert.equal(first.nursery.dataset.heldToy, undefined);

  const k = bottleHouse(records, null, "first");
  k.nursery.append(k.chest);
  k.scene.hidden = true;
  k.doc.getElementById("kitchen-fridge").getScreenCTM = () => null;
  k.take();
  assert.equal(k.nursery.receivedTimers, true);
  assert.equal(k.jar.closest(".scene"), k.nursery);
  // The jar passes over a tray slot of the hidden Kitchen.
  dropFood(k.jar, [200, 135]);
  k.settle();
  assert.equal(k.jar.dataset.chairSlot, undefined);
  assert.ok(placeOf(k.jar)[1] < 190);
  const [x, y] = placeOf(k.jar);
  const next = bottleHouse(records);
  assert.deepEqual(placeOf(next.jar), [x, y]);
  assert.equal(next.jar.closest(".scene"), next.nursery);
  next.press([520, 110]);
  next.press([425, 40]);
  next.move([300, 100]);
  trayPointer(next.spoonHit, "pointerup", [300, 100], 30);
  next.nursery.append(next.chest);
  next.take();
  next.move([x + 5, y]);
  next.tick();
  assert.equal(next.spoon.dataset.food, "banana-food-jar");
  assert.equal(next.jar.dataset.taken, "1");
  next.doc.dispatchEvent(new Event("babyz-spoon-bite"));
  next.doc.dispatchEvent(new Event("babyz-spoon-restore"));
  assert.equal(next.spoon.dataset.food, "");
  for (let turn = 0; turn < DIP_UPDATES; turn++) next.tick();
  assert.equal(next.spoon.dataset.food, "banana-food-jar");
  assert.equal(next.jar.dataset.taken, "2");
  next.release([x + 5, y]);
  next.settle();
  assert.equal(next.jarFrame(), "resting-1");
  next.pressJar([x + 5, y + 10]);
  dropFood(next.jar, [300, 100]);
  next.scene.append(next.chest);
  next.take();
  assert.equal(next.jar.dataset.taken, "2");
  assert.equal(next.jarFrame(), "grabbed-1");
  dropFood(next.jar, [160, 135]);
  assert.equal(next.jar.dataset.chairSlot, "0");
  const restored = bottleHouse(records);
  assert.equal(restored.jar.dataset.chairSlot, "0");
  assert.equal(restored.jar.dataset.taken, "0");
});

test("a closet food copy supplies a floor scoop locally and cleanup removes only that copy", () => {
  const records = openFrog();
  const k = bottleHouse(records);
  k.press([520, 110]);
  k.press([425, 90]);
  const copy = k.doc.getElementById(k.scene.dataset.heldToy);
  dropFood(copy, [300, 100]);
  assert.equal(copy.dataset.chestSlot, "0");
  k.nursery.append(k.chest);
  k.take();
  dropFood(copy, [250, 160]);
  k.settle();
  servingModel(k, copy.dataset.foodKind);
  const scoop = {actor: "main", floor: true, portion: null};
  copy.dispatchEvent(new CustomEvent("babyz-food-scoop", {detail: scoop}));
  assert.equal(copy.dataset.taken, "1");
  assert.equal(scoop.portion.closest(".scene").dataset.room, "Nursery");
  const hit = scoop.portion.querySelector("[data-serving-hit]");
  scoop.portion.setAttribute("transform", "translate(310 130)");
  trayPointer(hit, "pointerdown", [310, 130]);
  for (let i = 0; i < 10; i++) tugUtensil(scoop.portion);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.nursery.dataset.heldToy, scoop.portion.id);
  trayPointer(hit, "pointerup", [250, 175]);
  assert.equal(k.nursery.dataset.heldToy, undefined);
  assert.equal(copy.dataset.taken, "1");
  const detail = {scene: k.nursery, count: 0};
  k.nursery.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(copy.getAttribute("display"), "none");
  const next = bottleHouse(records);
  assert.equal(next.doc.getElementById(copy.id), null);
  assert.equal(next.slots.children.length, 0);
  next.press([5, 5]);
  next.press([50, 40]);
  assert.equal(next.scene.dataset.heldToy, next.jar.id);
});

test("another jar can leave the closet while the first is away, without inheriting its slot", () => {
  const records = openFrog();
  const k = bottleHouse(records);
  k.press([5, 5]);
  k.press([50, 40]);
  dropFood(k.jar, [300, 100]);
  k.nursery.append(k.chest);
  k.take();
  trayPointer(k.jar, "pointercancel", [305, 105]);
  k.scene.append(k.chest);
  const pointer = {pointerId: 1, timeStamp: 0};
  k.doc.dispatchEvent(new CustomEvent("babyz-closet-take", {
    detail: {toy: k.jar.id, pointer, point: [425, 80]},
  }));
  const copy = k.doc.getElementById(k.scene.dataset.heldToy);
  assert.equal(copy.closest(".scene").dataset.room, "Kitchen");
  assert.equal(copy.dataset.chestSlot, undefined);
  dropFood(copy, [300, 100]);
  k.settle();
  const next = bottleHouse(records);
  assert.equal(next.jar.dataset.chestSlot, "0");
  assert.equal(next.slots.children.length, 1);
  assert.equal(next.doc.getElementById(copy.id).getAttribute("display"), null);
  assert.equal(next.doc.getElementById(copy.id).dataset.chestSlot, undefined);
});

test("a duplicate food slot spills one jar to the floor and corrects only its record", () => {
  for (const order of ["first", "last"]) {
    const records = openFrog();
    const key = "babyz:Kitchen:foods";
    const copy = "peas-food-jar-closet-1";
    const spoon = {id: "spoon", room: [{at: [210, 200]}]};
    records.set(key, JSON.stringify([{id: "banana-food-jar", chest: 0}, {id: copy, chest: 0}, spoon]));
    const k = bottleHouse(records, null, order);
    k.settle();
    const saved = JSON.parse(records.get(key));
    assert.equal(k.slots.children.length, 1);
    assert.equal(saved.filter(item => item.chest === 0).length, 1);
    assert.equal(saved.filter(item => item.rect).length, 1);
    assert.deepEqual(saved.find(item => item.id === "spoon"), spoon);
    const next = bottleHouse(records, null, order);
    assert.equal(next.slots.children.length, 1);
    assert.equal(next.doc.getElementById(saved.find(item => item.rect).id).getAttribute("display"), null);
  }
});

test("a Milk Bottle from the Kitchen travels, cancels, feeds, reloads and cleans up in the other room", () => {
  const records = openFrog();
  const open = () => bottleHouse(records);
  const first = open();
  first.press([5, 5]);
  first.press([20, 40]);
  const copy = first.doc.getElementById(first.scene.dataset.heldToy);
  moveBottle(copy, [300, 100]);
  assert.equal(copy.dataset.chestSlot, "0");
  assert.equal(first.slots.children.length, 1);
  first.nursery.append(first.chest);
  first.take();
  assert.equal(first.nursery.dataset.heldToy, copy.id);
  trayPointer(copy.querySelector("rect"), "pointercancel", [305, 105]);
  assert.equal(first.slots.children.length, 1);
  assert.equal(first.nursery.dataset.heldToy, undefined);
  const k = open();
  k.nursery.append(k.chest);
  k.scene.hidden = true;
  k.take();
  const bottle = k.doc.getElementById(k.nursery.dataset.heldToy);
  assert.equal(bottle.closest(".scene"), k.nursery);
  assert.equal(k.scene.querySelectorAll("[data-nipple-ball]").length, 1);
  k.doc.dispatchEvent(new Event("babyz-suckle-start"));
  k.doc.dispatchEvent(new CustomEvent("babyz-suckle-mouth", {detail: [170, 125]}));
  assert.deepEqual(placeOf(bottle), [166, 131]);
  k.doc.dispatchEvent(new Event("babyz-suckle-end"));
  // This would be the first tray position in the Kitchen.
  moveBottle(bottle, [160, 135]);
  k.settle();
  assert.equal(bottle.dataset.chairSlot, undefined);
  const again = open();
  const loose = again.nursery.querySelector("[data-nipple-ball]");
  assert.deepEqual(placeOf(loose), placeOf(bottle));
  assert.equal(again.slots.children.length, 0);
  assert.deepEqual(bottleTargets(again.nursery, [0, 0, 600, 300]).under, [loose]);
  const detail = {scene: again.nursery, count: 0};
  again.nursery.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(open().doc.querySelectorAll("[data-nipple-ball]").length, 1);
});

const feedingCrib = "100,40,350,280";

test("a jar stays in the crib through a dip, a cancelled pickup and reload, then travels back to a tray", () => {
  const records = openFrog(), open = () => bottleHouse(records, null, true, feedingCrib);
  const first = open();
  const saved = () => JSON.parse(records.get("babyz:Kitchen:foods")).find(entry => entry.id === first.jar.id);
  first.press([5, 5]);
  first.press([50, 40]);
  dropFood(first.jar, [300, 100]);
  first.nursery.append(first.chest);
  first.take();
  dropFood(first.jar, [100, 145]);
  first.settle();
  assert.deepEqual(saved(), {id: first.jar.id, area: "Nursery", rect: [110, 160, 130, 190], crib: true});
  const k = open();
  assert.equal(k.jar.closest(".scene"), k.nursery);
  assert.equal(k.jar.dataset.cribX, "120");
  assert.deepEqual(placeOf(k.jar), [110, 160]);
  const cleanup = {scene: k.nursery, count: 0};
  k.nursery.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail: cleanup}));
  assert.equal(cleanup.count, 0);
  // A shorter, wider frame pushes the centre seven pixels farther from the left bars.
  const eating = k.jarFrames.find(frame => frame.dataset.foodFrame === "eating-0");
  eating.setAttribute("width", 34);
  eating.setAttribute("height", 17);
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([300, 100]);
  trayPointer(k.spoonHit, "pointerup", [300, 100], 30);
  k.nursery.append(k.chest);
  k.take();
  k.move([115, 160]);
  k.tick();
  assert.equal(k.spoon.dataset.food, k.jar.id);
  assert.equal(k.jarFrame(), "eating-0");
  assert.deepEqual(placeOf(k.jar), [110, 171]);
  k.nursery.dispatchEvent(new Event("babyz-spoon-placed"));
  const place = {id: k.jar.id, area: "Nursery", rect: [117, 160, 137, 190], crib: true};
  assert.deepEqual(saved(), place);
  k.move([420, 175]);
  trayPointer(k.spoonHit, "pointerup", [420, 175], 30);
  k.settle();
  assert.deepEqual(placeOf(k.jar), [117, 160]);
  k.pressJar([120, 175]);
  assert.equal(k.jar.dataset.cribX, undefined);
  trayPointer(k.jar, "pointermove", [420, 210]);
  k.nursery.dispatchEvent(new Event("babyz-spoon-placed"));
  assert.deepEqual(saved(), place);
  trayPointer(k.jar, "pointercancel", [420, 210]);
  assert.equal(k.jar.dataset.cribX, "127");
  assert.deepEqual(placeOf(k.jar), [117, 160]);
  k.pressJar([120, 175]);
  dropFood(k.jar, [300, 100]);
  assert.equal(k.jar.dataset.chestSlot, "0");
  assert.equal(k.jar.dataset.cribX, undefined);
  k.scene.append(k.chest);
  k.take();
  assert.equal(k.jar.dataset.taken, "1");
  dropFood(k.jar, [160, 135]);
  assert.deepEqual(saved(), {id: k.jar.id, tray: 0});
  assert.equal(open().jar.dataset.chairSlot, "0");
});

test("a bowl in the crib and a copy on a shelf keep independent places", () => {
  const records = openFrog(), key = "babyz:Kitchen:foods";
  const open = () => bottleHouse(records, null, true, feedingCrib, "veggies-food-bowl");
  const k = open();
  k.press([5, 5]);
  k.press([50, 40]);
  dropFood(k.jar, [300, 100]);
  k.nursery.append(k.chest);
  k.take();
  dropFood(k.jar, [349, 145]);
  assert.equal(k.jar.dataset.cribX, "330");
  k.scene.append(k.chest);
  k.doc.dispatchEvent(new CustomEvent("babyz-closet-take", {
    detail: {toy: k.jar.id, pointer: {pointerId: 1, timeStamp: 0}, point: [425, 80]},
  }));
  const copy = k.doc.getElementById(k.scene.dataset.heldToy);
  assert.equal(copy.dataset.cribX, undefined);
  dropFood(copy, [50, 40]);
  const saved = JSON.parse(records.get(key));
  assert.deepEqual(saved.find(entry => entry.id === copy.id), {id: copy.id, slot: 1});
  const next = open();
  assert.equal(next.jar.dataset.cribX, "330");
  assert.equal(next.doc.getElementById(copy.id).dataset.cribX, undefined);
  // A loose bowl at the same coordinates stays loose on reload.
  delete saved.find(entry => entry.id === k.jar.id).crib;
  records.set(key, JSON.stringify(saved));
  const loose = open();
  assert.equal(loose.jar.dataset.cribX, undefined);
  assert.deepEqual(placeOf(loose.jar), placeOf(next.jar));
});

test("a Nursery Milk Bottle stays in the crib on reload and travels back to a high chair by chest", () => {
  const records = openFrog(), open = () => bottleHouse(records, {}, true, feedingCrib);
  const key = "babyz:Nursery:toy:nursery-milk-bottle", id = "nursery-milk-bottle";
  const first = open();
  // The held centre is five pixels below the hand, exactly on the top left corner.
  moveBottle(first.doc.getElementById(id), [100, 35]);
  first.settle();
  assert.deepEqual(JSON.parse(records.get(key)), {rect: [110, 160, 120, 190], elasticity: 75, crib: true});
  const k = open(), bottle = k.doc.getElementById(id);
  assert.equal(bottle.dataset.cribX, "115");
  assert.deepEqual(placeOf(bottle), [115, 170]);
  // The open chest overlaps the crib. It gets the bottle first.
  k.nursery.append(k.chest);
  moveBottle(bottle, [300, 100]);
  assert.equal(bottle.dataset.cribX, undefined);
  assert.equal(JSON.parse(records.get(key)).chest, 0);
  assert.equal(JSON.parse(records.get(key)).crib, undefined);
  const next = open();
  next.take();
  moveBottle(next.doc.getElementById(id), [160, 135]);
  assert.deepEqual(JSON.parse(records.get(key)), {away: true});
  assert.equal(open().scene.querySelectorAll('[data-chair-slot="0"]').length, 1);
});

test("a Kitchen bottle or Spoon in the crib stays out of floor play and returns after a cancelled pickup", () => {
  for (const id of ["milk-bottle", "spoon"]) {
    const records = openFrog(), key = "babyz:Kitchen:foods";
    const open = () => bottleHouse(records, null, true, feedingCrib);
    const saved = () => JSON.parse(records.get(key)).find(entry => entry.id === id).room;
    records.set(key, JSON.stringify([{id, ...id === "milk-bottle" && {slots: []}, room: [{chest: 0}]}]));
    const k = open();
    k.nursery.append(k.chest);
    k.take();
    moveBottle(k.doc.getElementById(id), [349, 145]);
    k.settle();
    const place = [{area: "Nursery", at: [335, 170], crib: true}];
    assert.deepEqual(saved(), place);
    const next = open(), toy = next.doc.getElementById(id), hit = toy.querySelector("rect");
    assert.equal(toy.closest(".scene"), next.nursery);
    assert.equal(toy.dataset.cribX, "335");
    const cleanup = {scene: next.nursery, count: 0};
    next.nursery.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail: cleanup}));
    assert.equal(cleanup.count, 0);
    const grab = {actor: "main", toy: id};
    next.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: grab}));
    assert.equal(grab.accepted, false);
    const {hits, under} = bottleTargets(next.nursery, [300, 140, 380, 220]);
    assert.deepEqual(under, []);
    hits[0].push(50, 0);
    next.settle();
    assert.deepEqual(placeOf(toy), place[0].at);
    trayPointer(hit, "pointerdown", placeOf(toy));
    assert.equal(toy.dataset.cribX, undefined);
    trayPointer(hit, "pointermove", [440, 210]);
    // Another utensil finishes moving while this one is still in the hand.
    next.nursery.dispatchEvent(new Event("babyz-spoon-placed"));
    assert.deepEqual(saved(), place);
    trayPointer(hit, "pointercancel", [440, 210]);
    assert.equal(toy.dataset.cribX, "335");
    assert.deepEqual(placeOf(toy), place[0].at);
    moveBottle(toy, [350, 145]);
    next.settle();
    assert.equal(toy.dataset.cribX, undefined);
    assert.equal(saved()[0].crib, undefined);
    assert.equal(open().doc.getElementById(id).dataset.cribX, undefined);
  }
});

test("feeding toys share the ten crib places with other toys and a fast release misses the crib", () => {
  const k = bottleHouse(openFrog(), {}, true, feedingCrib), bottle = k.doc.getElementById("nursery-milk-bottle");
  const hit = bottle.querySelector("rect");
  trayPointer(hit, "pointerdown", [10, 10]);
  trayPointer(hit, "pointermove", [130, 145]);
  trayPointer(hit, "pointerup", [160, 145], 30);
  assert.equal(bottle.dataset.cribX, undefined);
  k.settle();
  for (let i = 0; i < 9; i++) k.nursery.append(new FakeNode("g", {dataset: {cribX: String(130 + i)}}));
  moveBottle(bottle, [160, 145]);
  assert.equal(bottle.dataset.cribX, "160");
  k.press([520, 110]);
  k.press([425, 40]);
  moveBottle(k.spoon, [300, 100]);
  k.nursery.append(k.chest);
  k.take();
  moveBottle(k.spoon, [220, 145]);
  k.settle();
  assert.equal(k.spoon.dataset.cribX, undefined);
  assert.equal(k.nursery.querySelectorAll("[data-crib-x]").length, 10);
});

function bathHouse(records, nursery = null) {
  const k = bottleHouse(records, nursery, "bath");
  const bath = k.doc.querySelector('.scene[data-room="Clothes Closet"]');
  const tub = new FakeNode("g", {id: "bathtub", dataset: {toyKind: "bathtub", room: "Clothes Closet"},
    attributes: {transform: "translate(-81 -145)"}, children: [image({toyFrame: "Back"}, [181, 245, 238, 110])]});
  tub.ownerDocument = k.doc;
  tub.ownerSVGElement = k.spoon.ownerSVGElement.cloneNode(false);
  tub.ownerSVGElement.append(tub);
  bath.append(tub.ownerSVGElement);
  bindNurseryToy(tub, k.clock);
  return {...k, bath, tub};
}

test("a Kitchen Milk Bottle floats in the tub through a reload, a cancelled lift and a move of the tub", () => {
  const records = openFrog(), key = "babyz:Kitchen:foods", id = "milk-bottle";
  const saved = () => JSON.parse(records.get(key)).find(item => item.id === id).room;
  records.set(key, JSON.stringify([{id, slots: [], room: [{chest: 0}]}]));
  const first = bathHouse(records);
  first.bath.append(first.chest);
  first.take();
  // The held centre is five below the hand, just inside the top left of the drop rectangle.
  moveBottle(first.doc.getElementById(id), [100, 85]);
  const place = [{area: "Clothes Closet", at: [165, 125], tub: 0}];
  assert.deepEqual(saved(), place);
  const k = bathHouse(records), bottle = k.doc.getElementById(id), hit = bottle.querySelector("rect");
  assert.equal(bottle.dataset.tubSlot, "0");
  assert.deepEqual(placeOf(bottle), [165, 125]);
  k.tick();
  k.tick();
  assert.deepEqual(placeOf(bottle), [165, 124]);
  const cleanup = {scene: k.bath, count: 0};
  k.bath.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail: cleanup}));
  assert.equal(cleanup.count, 0);
  const grab = {actor: "main", toy: id};
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: grab}));
  assert.equal(grab.accepted, false);
  const {hits, under} = bottleTargets(k.bath, [150, 110, 180, 160]);
  assert.deepEqual(under.map(toy => toy.id), ["bathtub"]);
  hits.find(item => item.toy === bottle).push(50, 0);
  trayPointer(hit, "pointerdown", placeOf(bottle));
  trayPointer(hit, "pointermove", [405, 170]);
  assert.equal(bottle.dataset.tubSlot, undefined);
  k.bath.dispatchEvent(new Event("babyz-spoon-placed"));
  assert.deepEqual(saved(), place);
  trayPointer(hit, "pointercancel", [405, 170]);
  assert.equal(bottle.dataset.tubSlot, "0");
  assert.deepEqual(placeOf(bottle), [165, 124]);
  trayPointer(k.tub, "pointerdown", [219, 155]);
  trayPointer(k.tub, "pointermove", [250, 180], 30);
  assert.deepEqual(placeOf(bottle), [196, 149]);
  trayPointer(k.tub, "pointercancel", [250, 180], 60);
  assert.deepEqual(placeOf(bottle), [165, 124]);
  k.bath.append(k.chest);
  moveBottle(bottle, [300, 100]);
  assert.deepEqual(saved(), [{chest: 0}]);
  assert.equal(bottle.dataset.tubSlot, undefined);
});

test("a Nursery bottle shares the bath with a Ducky, keeps its own side and can go back on a tray", () => {
  const records = openFrog(), id = "nursery-milk-bottle", key = "babyz:Nursery:toy:" + id;
  const k = bathHouse(records, {}), bottle = k.doc.getElementById(id);
  k.nursery.append(k.chest);
  moveBottle(bottle, [300, 100]);
  k.bath.append(k.chest);
  k.take();
  // Equal distances select the right side.
  moveBottle(bottle, [219, 125]);
  assert.equal(bottle.dataset.tubSlot, "1");
  assert.deepEqual(JSON.parse(records.get(key)), {
    destination: "Clothes Closet", rect: [268, 115, 278, 145], elasticity: 75, tub: 1,
  });
  const next = bathHouse(records, {}), restored = next.doc.getElementById(id);
  assert.deepEqual(placeOf(restored), [273, 125]);
  const duck = new FakeNode("g", {id: "ducky", dataset: {toyKind: "ducky", toySize: "45", room: "Clothes Closet"},
    attributes: {transform: "translate(-250 -270)"}, children: ["RestingA", "GrabbedA", "DroppedA"].map((name, i) =>
      image({toyFrame: name}, [290, 284, 20, 32], i ? "none" : null))});
  bindTrayToy({...next, scene: next.bath}, duck, true);
  trayPointer(duck, "pointerdown", [50, 30]);
  trayPointer(duck, "pointermove", [165, 130], 30);
  trayPointer(duck, "pointerup", [165, 130], 60);
  assert.equal(duck.dataset.tubSlot, "0");
  moveBottle(restored, [165, 125]);
  assert.equal(restored.dataset.tubSlot, undefined);
  assert.equal(duck.dataset.tubSlot, "0");
  next.bath.append(next.chest);
  moveBottle(restored, [300, 100]);
  next.scene.append(next.chest);
  next.take();
  moveBottle(restored, [160, 135]);
  assert.equal(restored.dataset.chairSlot, "0");
  assert.deepEqual(JSON.parse(records.get(key)), {away: true});
});

test("a throw, a Spoon and a second saved bottle for a busy place stay out of the bath", () => {
  const records = openFrog(), room = [115, 135].map(x => ({area: "Clothes Closet", at: [x, 220], tub: 0}));
  records.set("babyz:Kitchen:foods", JSON.stringify([
    {id: "milk-bottle", room, slots: []}, {id: "spoon", room: [{chest: 0}]},
  ]));
  const k = bathHouse(records);
  const [first, second] = k.bath.querySelectorAll("[data-nipple-ball]");
  assert.equal(first.dataset.tubSlot, "0");
  assert.equal(second.dataset.tubSlot, undefined);
  assert.deepEqual(placeOf(second), [135, 220]);
  const hit = first.querySelector("rect");
  trayPointer(hit, "pointerdown", placeOf(first));
  trayPointer(hit, "pointermove", [200, 125], 30);
  trayPointer(hit, "pointerup", [200, 125], 31);
  assert.equal(first.dataset.tubSlot, undefined);
  k.bath.append(k.chest);
  k.take();
  moveBottle(k.spoon, [165, 125]);
  assert.equal(k.spoon.dataset.tubSlot, undefined);
});

test("a Nursery Milk Bottle travels with its placement and becomes just one bottle on a Kitchen shelf", () => {
  const records = openFrog();
  const placement = "100,150,100,150,40,84,50,2";
  const key = "babyz:Nursery:toy:nursery-milk-bottle:" + placement;
  const open = () => bottleHouse(records, {placement, elasticity: "84", gravity: "50", floorOffset: "2"});
  const first = open();
  first.nursery.append(first.chest);
  const id = "nursery-milk-bottle";
  moveBottle(first.doc.getElementById(id), [300, 100]);
  assert.equal(first.slots.children.length, 1);
  assert.equal(JSON.parse(records.get(key)).chest, 0);
  const k = open();
  k.take();
  assert.equal(k.scene.dataset.heldToy, id);
  moveBottle(k.doc.getElementById(id), [380, 180]);
  k.settle();
  const saved = JSON.parse(records.get(key));
  assert.equal(saved.destination, "Kitchen");
  assert.equal(saved.elasticity, 84);
  assert.equal(saved.floorOffset, 2);
  const next = open();
  assert.equal(next.scene.querySelectorAll("[data-nipple-ball]").length, 2);
  next.press([5, 5]);
  moveBottle(next.doc.getElementById(id), [20, 70]);
  const again = open();
  assert.equal(again.doc.getElementById(id), null);
  assert.equal(again.doc.querySelectorAll("[data-nipple-ball]").length, 1);
  assert.equal(again.shelves.querySelectorAll('[data-stored="milk-bottle"]').length, 2);
  if (again.doc.getElementById("kitchen-fridge").dataset.open !== "true") again.press([5, 5]);
  again.press([20, 70]);
  const taken = again.doc.getElementById(again.scene.dataset.heldToy);
  assert.deepEqual(taken.babyzPhysics, {gravity: 50, floorOffset: 2, elasticity: 84});
});

test("a full chest refuses a second bottle and only the stored bottle survives room cleanup", () => {
  const records = openFrog();
  const k = bottleHouse(records);
  moveBottle(k.doc.getElementById("milk-bottle"), [300, 100]);
  k.press([5, 5]);
  k.press([20, 40]);
  const other = k.doc.getElementById(k.scene.dataset.heldToy);
  moveBottle(other, [300, 100]);
  assert.equal(other.dataset.chestSlot, undefined);
  assert.equal(k.slots.children.length, 1);
  k.settle();
  assert.equal(cleanKitchen(k), 1);
  const next = bottleHouse(records);
  assert.equal(next.slots.children.length, 1);
  assert.equal(next.doc.querySelectorAll("[data-nipple-ball]").length, 1);
  assert.deepEqual(bottleTargets(next.scene, [0, 0, 600, 300]), {hits: [], under: []});
});

test("a tray accepts a travelling Nursery bottle once and the baby can pick it up after a reload", () => {
  const records = openFrog();
  const k = bottleHouse(records, {});
  const bottle = k.doc.getElementById("nursery-milk-bottle");
  k.nursery.append(k.chest);
  moveBottle(bottle, [300, 100]);
  k.scene.append(k.chest);
  k.take();
  moveBottle(bottle, [160, 135]);
  assert.equal(bottle.dataset.chairSlot, "0");
  const next = bottleHouse(records, {});
  assert.equal(next.nursery.querySelector("[data-nipple-ball]"), null);
  assert.equal(next.scene.querySelectorAll("[data-nipple-ball]").length, 2);
  const tray = next.scene.querySelector('[data-chair-slot="0"]');
  next.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: tray.id}}));
  assert.equal(tray.dataset.babyHolder, "main");
  assert.equal(tray.dataset.chairSlot, undefined);
});

test("a rejected Spoon slot is forgotten even before the room starts running toy motion", () => {
  for (const order of ["first", "last"]) {
    const records = openFrog(), key = "babyz:Kitchen:foods";
    const milk = {id: "milk-bottle", slots: [0], room: [{tray: 1}]};
    records.set(key, JSON.stringify([milk, {id: "spoon", room: [{chest: 0}, {chest: 0}, {at: [240, 200]}]}]));
    const k = bottleHouse(records, null, order);
    assert.equal(k.slots.children.length, 1);
    const saved = JSON.parse(records.get(key));
    assert.deepEqual(saved.find(item => item.id === "milk-bottle"), milk);
    const spoons = saved.find(item => item.id === "spoon").room;
    assert.deepEqual(spoons, [{chest: 0}, {at: [300, 280]}, {at: [240, 200]}]);

    // Remove the first Spoon from the saved inventory. The second must not reclaim the free slot.
    spoons.shift();
    records.set(key, JSON.stringify(saved));
    const next = bottleHouse(records, null, order);
    assert.equal(next.slots.children.length, 0);
    assert.deepEqual(next.scene.querySelectorAll("[data-mouth-ball]").map(placeOf), [[300, 280], [240, 200]]);
  }
});

test("a rejected Milk Bottle slot returns only that bottle to the floor in either binding order", () => {
  for (const order of ["first", "last"]) {
    const records = openFrog();
    const spoon = {id: "spoon", room: [{at: [240, 200]}]};
    records.set("babyz:Kitchen:foods", JSON.stringify([
      {id: "milk-bottle", slots: [], room: [{chest: 0}, {chest: 0}, {tray: 1}]}, spoon,
    ]));
    const k = bottleHouse(records, null, order);
    k.settle();
    assert.equal(k.slots.children.length, 1);
    const next = bottleHouse(records, null, order);
    assert.equal(next.slots.children.length, 1);
    const loose = bottleTargets(next.scene, [0, 0, 600, 300]).under.filter(toy => toy.dataset.nippleBall);
    assert.equal(loose.length, 1);
    assert.equal(loose[0].dataset.chestSlot, undefined);
    const saved = JSON.parse(records.get("babyz:Kitchen:foods"));
    assert.deepEqual(saved.find(item => item.id === "milk-bottle").room, [{chest: 0}, {at: placeOf(loose[0])}, {tray: 1}]);
    assert.deepEqual(saved.find(item => item.id === "spoon"), spoon);
  }
});

test("the Nursery bottle follows the mouth with the Kitchen hidden and settles in its own room", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const house = () => kitchen(storage, true, null, true, null, null, 0, null, {});
  const k = house(), original = k.doc.getElementById("milk-bottle");
  const bottle = k.doc.getElementById("nursery-milk-bottle"), hit = bottle.querySelector("rect");
  const nursery = bottle.closest(".scene"), whole = bottle.querySelector('[data-bottle-pose="whole"]');
  const sounds = [];
  for (const type of ["pickup", "drop"]) nursery.addEventListener("babyz-milk-bottle-" + type, () => sounds.push(type));
  const foods = records.get("babyz:Kitchen:foods");
  trayPointer(hit, "pointerdown", [10, 10]);
  assert.equal(nursery.dataset.heldToy, bottle.id);
  assert.equal(k.scene.dataset.heldToy, undefined);
  trayPointer(hit, "pointermove", [160, 135]);
  assert.equal(bottle.dataset.hand, "160,135");
  k.doc.dispatchEvent(new Event("babyz-suckle-start"));
  k.doc.dispatchEvent(new CustomEvent("babyz-suckle-mouth", {detail: [170, 125]}));
  assert.equal(bottle.getAttribute("transform"), "translate(166 131)");
  assert.equal(whole.getAttribute("display"), "none");
  assert.equal(original.querySelector('[data-bottle-pose="whole"]').getAttribute("display"), null);
  k.doc.dispatchEvent(new Event("babyz-suckle-end"));
  assert.equal(bottle.getAttribute("transform"), "translate(160 135)");
  assert.equal(whole.getAttribute("display"), null);
  // Here the Kitchen's tray would take the bottle. The Nursery floor is higher.
  trayPointer(hit, "pointerup", [160, 135], 30);
  assert.equal(nursery.dataset.heldToy, undefined);
  assert.equal(bottle.dataset.chairSlot, undefined);
  assert.deepEqual(sounds, ["pickup", "drop"]);
  // Taking the other bottle must not change where the pending fall ends or whose place is saved.
  k.scene.hidden = false;
  const other = original.querySelector("rect");
  trayPointer(other, "pointerdown", [10, 10]);
  trayPointer(other, "pointermove", [370, 100]);
  k.settle();
  assert.equal(k.scene.dataset.heldToy, original.id);
  assert.equal(original.getAttribute("transform"), "translate(370 100)");
  trayPointer(other, "pointercancel", [370, 100]);
  assert.equal(records.get("babyz:Kitchen:foods"), foods);
  const [x, y] = placeOf(bottle);
  assert.ok(y > 135 && y < 190);
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:nursery-milk-bottle")),
                   {rect: [x - 5, y - 10, x + 5, y + 20], elasticity: 75});
  const reloaded = house();
  assert.deepEqual(placeOf(reloaded.doc.getElementById(bottle.id)), [x, y]);
  assert.deepEqual(placeOf(reloaded.doc.getElementById(original.id)), [10, 10]);
});

function shelfFile(name, items) {
  const contents = items.map(item => typeof item === "string" ? roomRecord(item, [0, 0, 0, 0]) : item ?? new Uint8Array(736));
  return new File(contents, "C Kitchen_" + name + "_Cabinet.flm's Sprites.lkv");
}

function feedingSlot(name, type, motion) {
  const record = roomRecord(name, [0, 0, 0, 0], motion);
  record.setInt32(0x220, 6, true);
  record.setInt32(0x228, type, true);
  return record;
}

test("original cabinet slots keep each feeding toy's motion through reload, pickup and cancellation", async () => {
  const storage = memoryStorage();
  const house = () => kitchen(storage, true, null, true, null, null, 1024, null, null, false, true);
  const milk = {gravity: 0, floorOffset: 0, elasticity: 84};
  const other = {gravity: 28, floorOffset: -2, elasticity: 78};
  const jar = {gravity: 40, floorOffset: 3, elasticity: 21, friction: 30};
  const spoon = {gravity: 17, floorOffset: -4, elasticity: 81};
  const files = [
    shelfFile("Fridge", [feedingSlot("Milk Bottle", 36, milk), feedingSlot("Banana Food Jar", 8, jar),
      feedingSlot("Milk Bottle", 36, other), null, null, null, null, null, null]),
    shelfFile("L", [feedingSlot("Spoon", 50, spoon)]),
  ];
  await restoreRoomToys({doc: house().doc, files, storage, confirm: () => true});
  const k = house();
  k.press([5, 5]);
  k.press([225, 10]);
  for (const [point, motion] of [[[20, 40], milk], [[50, 40], jar], [[20, 70], other], [[275, 40], spoon]]) {
    k.press(point);
    const held = k.doc.getElementById(k.scene.dataset.heldToy);
    assert.deepEqual(held.babyzPhysics, motion);
    trayPointer(held.querySelector("rect"), "pointercancel", point);
  }
  const entries = JSON.parse(storage.getItem("babyz:Kitchen:foods"));
  assert.deepEqual(entries.find(row => row.id === "milk-bottle").shelfPhysics, {0: milk, 2: other});
  assert.deepEqual(entries.find(row => row.id === "cabinet-toys").items.find(item => item.slot === 12),
    {kind: "spoon", slot: 12, ...spoon});
  assert.deepEqual(entries.find(row => row.slot === 1), {id: "banana-food-jar-closet-1", slot: 1, ...jar});
});

test("incomplete or mismatched cabinet fields do not override a feeding toy's normal motion", async () => {
  const storage = memoryStorage(), {doc} = kitchen(storage, true, null, true, null, null, 1024, null, null, false, true);
  const empty = {gravity: 0, floorOffset: 0, elasticity: 0, friction: 0};
  const jar = {gravity: -1, floorOffset: 1000, elasticity: 17, friction: 35};
  const file = shelfFile("Fridge", [feedingSlot("Milk Bottle", 36, empty), feedingSlot("Banana Food Jar", 8, jar),
    feedingSlot("Milk Bottle", 50, {gravity: 25}), "Milk Bottle", null, null, null, null, null]);
  await restoreRoomToys({doc, file, storage, confirm: () => true});
  const entries = JSON.parse(storage.getItem("babyz:Kitchen:foods"));
  const milk = entries.find(row => row.id === "milk-bottle");
  assert.deepEqual(milk.slots, [0, 2, 3]);
  assert.equal(milk.shelfPhysics, undefined);
  assert.deepEqual(entries.find(row => row.slot === 1), {id: "banana-food-jar-closet-1", slot: 1, elasticity: 17});
});

test("an original Kitchen host and all four cabinet files share one food inventory", async () => {
  const storage = memoryStorage(), key = "babyz:Kitchen:foods";
  const house = () => kitchen(storage, true, null, true, null, null, 1024, null, null, false, true);
  const files = [
    shelfFile("Freezer", ["Milk Bottle", null, "Banana Food Jar"]),
    shelfFile("L", ["Spoon"]),
    roomFile("Kitchen", roomRecord("Milk Bottle", [100, 50, 138, 126]), roomRecord("Banana Food Jar", [50, 80, 70, 110])),
    shelfFile("Fridge", [null, "Peas Food Jar", null, null, "Banana Food Jar", null, "Milk Bottle", "Sponge", null]),
    shelfFile("M", [null]),
  ];
  await restoreRoomToys({doc: house().doc, files, storage, confirm(prompt) {
    assert.match(prompt, /2 toys/);
    assert.match(prompt, /14 cabinet slots/);
    assert.match(prompt, /0 records skipped/);
    return true;
  }});
  const saved = storage.getItem(key), entries = JSON.parse(saved);
  assert.deepEqual(entries.find(row => row.id === "milk-bottle").slots, [6, 9]);
  assert.deepEqual(entries.find(row => row.id === "cabinet-toys").items,
    [{kind: "sponge", slot: 7}, {kind: "spoon", slot: 12}]);
  const {doc, scene} = house();
  assert.deepEqual(scene.querySelectorAll("[data-nipple-ball]").map(placeOf), [[119, 83]]);
  const visible = doc.getElementById("kitchen-fridge").querySelectorAll("[data-slot]")
    .filter(node => node.getAttribute("display") !== "none");
  assert.deepEqual(visible.map(node => [Number(node.dataset.slot), (node.dataset.food ?? node.dataset.stored).replace(/-closet-\d+$/, "")]).sort((a, b) => a[0] - b[0]),
    [[1, "peas-food-jar"], [4, "banana-food-jar"], [6, "milk-bottle"], [7, "sponge"], [9, "milk-bottle"],
      [11, "banana-food-jar"], [12, "spoon"]]);
  const loose = entries.filter(row => row.rect);
  assert.equal(loose.length, 1);
  assert.deepEqual(placeOf(doc.getElementById(loose[0].id)), [50, 80]);
  await assert.rejects(restoreRoomToys({doc, storage, files, confirm: assert.fail}), /unchanged/);
  assert.equal(storage.getItem(key), saved);
});

test("blank shelves are emptied, unsupported shelves and missing cabinets keep their initial items", async () => {
  const storage = memoryStorage(), key = "babyz:Kitchen:foods";
  const {doc} = kitchen(storage, true, null, true, null, null, 1024, null, null, false, true);
  const fridge = shelfFile("Fridge", ["Unknown", null, "Milk Bottle", null, null, null, null, null, null]);
  for (const files of [[fridge, fridge], [fridge, shelfFile("Freezer", [null, null])]]) {
    await assert.rejects(restoreRoomToys({doc, storage, files, confirm: assert.fail}), /cabinet|freezer/i);
    assert.equal(storage.getItem(key), null);
  }
  await restoreRoomToys({doc, file: fridge, storage, confirm(prompt) {
    assert.match(prompt, /8 cabinet slots/);
    assert.match(prompt, /1 record skipped/);
    return true;
  }});
  const entries = JSON.parse(storage.getItem(key));
  assert.deepEqual(entries.find(row => row.id === "milk-bottle").slots, [0, 2]);
  assert.deepEqual(entries.find(row => row.id === "cabinet-toys").items,
    [{kind: "medicine-bottle", slot: 12}, {kind: "sponge", slot: 13}]);
  assert.ok(!entries.some(row => row.id === "banana-food-jar"));
});

function originalDuckyCabinet(house) {
  const {doc, scene, spoon} = house();
  scene.dataset.room = "Kitchen";
  const model = new FakeNode("g", {id: "clothes-closet-ducky",
    dataset: {room: "Clothes Closet", toyKind: "ducky", toyModule: "Rubber Ducky", toyAdjectives: Array(39).fill(-1).join()},
    children: [image({toyRest: ""}, [290, 284, 20, 32])]});
  model.ownerSVGElement = spoon.ownerSVGElement;
  doc.append(model);
  doc.append(new FakeNode("g", {id: "chest-picture-ducky"}));
  return doc;
}

test("an original cabinet replaces its first fill with a visiting Rubber Ducky that can be taken out after reload", async () => {
  const storage = memoryStorage(), file = shelfFile("L", ["Rubber Ducky"]);
  const house = () => kitchen(storage, true, null, true, null, null, 1024, null, null, false, true);
  const doc = originalDuckyCabinet(house);
  await restoreRoomToys({doc, file, storage, confirm(prompt) {
    assert.match(prompt, /1 cabinet slot in the Kitchen/);
    assert.match(prompt, /0 records skipped/);
    return true;
  }});
  const foods = JSON.parse(storage.getItem("babyz:Kitchen:foods"));
  assert.deepEqual(foods.find(row => row.id === "cabinet-toys").items, [{kind: "sponge", slot: 13}]);
  const next = withTravellingToy(house(), "ducky", false);
  assert.deepEqual(JSON.parse(storage.getItem("babyz:Clothes Closet:toys")).copies, [next.toy.id]);
  const saved = () => JSON.parse(storage.getItem("babyz:Clothes Closet:toy:" + next.toy.id));
  assert.equal(saved().destination, "Kitchen");
  assert.equal(saved().shelf, 12);
  assert.equal(next.toy.dataset.shelfSlot, "12");
  next.press([225, 10]);
  next.press([275, 40]);
  assert.equal(next.scene.dataset.heldToy, next.toy.id);
  assert.equal(next.toy.dataset.shelfSlot, undefined);
  trayPointer(next.toy, "pointermove", [60, 60], 30);
  trayPointer(next.toy, "pointerup", [60, 60], 60);
  assert.equal(saved().chest, 0);
  assert.equal(saved().shelf, undefined);
  await assert.rejects(restoreRoomToys({doc, file, storage, confirm: assert.fail}), /saved inventory/);
});

test("the same module on the floor and in two cabinets gets three separate travelling copies", async () => {
  const storage = memoryStorage();
  const doc = originalDuckyCabinet(() => kitchen(storage, true, null, true, null, null, 1024, null, null, false, true));
  const name = "Rubber Ducky";
  const duck = roomRecord(name, [120, 150, 140, 182], {friction: 31, elasticity: 18});
  duck.setInt32(0x220 + 19 * 4, 98, true);
  duck.setInt32(0x220 + 23 * 4, 22, true);
  const files = [shelfFile("M", [name]), roomFile("Kitchen", duck), shelfFile("L", [name])];
  await restoreRoomToys({doc, files, storage, confirm(prompt) {
    assert.match(prompt, /1 toy, 2 cabinet slots in the Kitchen/);
    assert.match(prompt, /0 records skipped/);
    return true;
  }});
  const {copies} = JSON.parse(storage.getItem("babyz:Clothes Closet:toys"));
  const items = copies.map(id => JSON.parse(storage.getItem("babyz:Clothes Closet:toy:" + id)));
  assert.equal(items.length, 3);
  assert.ok(items.every(item => item.destination === "Kitchen"));
  assert.deepEqual(items.filter(item => item.shelf !== undefined).map(item => item.shelf).sort(), [12, 13]);
  const floor = items.find(item => item.shelf === undefined);
  assert.deepEqual(floor.rect, [120, 150, 140, 182]);
  assert.equal(floor.adjectives.length, 39);
  assert.deepEqual([floor.adjectives[19], floor.adjectives[23]], [98, 22]);
  assert.ok(items.filter(item => item.shelf !== undefined).every(item => item.adjectives[19] === 0));
});

test("a Kitchen Pink Rag Doll can return on a shelf with or without a second doll on the floor", async () => {
  const name = "Pink Rag Doll", id = "kitchen-pink-rag-doll", key = "babyz:Kitchen:toy:" + id;
  const shelf = shelfFile("L", [name]), rect = [120, 150, 140, 174];
  const floor = roomFile("Kitchen", roomRecord(name, rect));
  function house(storage) {
    const {doc, spoon} = kitchen(storage, true, null, true, null, null, 1024, null, null, false, true);
    doc.append(new FakeNode("g", {id: "chest-picture-pink-rag-doll"}));
    for (const room of ["Nursery", "Kitchen"]) {
      const doll = new FakeNode("g", {id: room === "Kitchen" ? id : "pink-rag-doll",
        dataset: {room, toyKind: "pink-rag-doll", toyModule: name},
        children: [image({toyRest: ""}, [-10, -12, 20, 24])]});
      doll.ownerSVGElement = spoon.ownerSVGElement;
      doc.append(doll);
    }
    return doc;
  }
  for (const files of [[shelf], [shelf, floor]]) {
    const storage = memoryStorage();
    await restoreRoomToys({doc: house(storage), files, storage, confirm(prompt) {
      assert.match(prompt, /1 cabinet slot in the Kitchen/);
      assert.match(prompt, /0 records skipped/);
      return true;
    }});
    const original = JSON.parse(storage.getItem(key));
    if (files.includes(floor)) {
      assert.deepEqual(original.rect, rect);
      assert.equal(original.shelf, undefined);
      assert.deepEqual(JSON.parse(storage.getItem("babyz:Kitchen:toys")).copies, [id + "-closet-1"]);
      assert.equal(JSON.parse(storage.getItem(key + "-closet-1")).shelf, 12);
    } else {
      assert.equal(original.shelf, 12);
      assert.equal(storage.getItem("babyz:Kitchen:toys"), null);
    }
    assert.equal(storage.getItem("babyz:Nursery:toys"), null);
    const foods = JSON.parse(storage.getItem("babyz:Kitchen:foods"));
    assert.deepEqual(foods.find(row => row.id === "cabinet-toys").items, [{kind: "sponge", slot: 13}]);
  }
  // A previously moved doll takes priority, even when the slot is still at its first fill.
  const saved = JSON.stringify({rect}), storage = memoryStorage([[key, saved]]);
  await assert.rejects(restoreRoomToys({doc: house(storage), file: shelf, storage, confirm: assert.fail}), /No new toys/);
  assert.deepEqual([...storage.values], [[key, saved]]);
});

test("an inaccessible shelf or a duck already in the Kitchen leaves the original cabinet alone", async () => {
  for (const width of [950, 1024]) {
    const storage = memoryStorage();
    if (width > 950) {
      const id = "clothes-closet-ducky-closet-1";
      storage.setItem("babyz:Clothes Closet:toys", JSON.stringify({away: [], copies: [id]}));
      storage.setItem("babyz:Clothes Closet:toy:" + id, JSON.stringify({destination: "Kitchen"}));
    }
    const doc = originalDuckyCabinet(() => kitchen(storage, true, null, true, null, null, width, null, null, false, true));
    const file = shelfFile("L", ["Rubber Ducky"]);
    await assert.rejects(restoreRoomToys({doc, file, storage, confirm: assert.fail}), /No new toys/);
    assert.equal(storage.getItem("babyz:Kitchen:foods"), null);
  }
});

test("Kitchen room restore brings in loose milk, Spoons and food while keeping the shelf contents", async () => {
  const storage = memoryStorage(), key = "babyz:Kitchen:foods";
  const house = () => kitchen(storage, true, null, true);
  const {doc} = house();
  const file = roomFile("Kitchen", roomRecord("Milk Bottle", [368, 480, 406, 556], {elasticity: 84}),
    roomRecord("Milk Bottle", [90, 80, 120, 150]), roomRecord("Spoon", [270, 170, 270, 170]),
    roomRecord("Banana Food Jar", [190, 100, 210, 130]), roomRecord("Banana Food Jar", [320, 130, 340, 160]),
    roomRecord("Peas Food Jar", [420, 130, 440, 160]), roomRecord("Milk Bottle", [6, 5, 4, 3]),
    roomRecord("Spoon", [7, 8, 9, 10], {type: 1}), roomRecord("Banana-Food-Jar", [7, 8, 9, 10]));
  await restoreRoomToys({doc, file, storage, confirm: prompt => {
    assert.match(prompt, /6 toys in the Kitchen/);
    assert.match(prompt, /3 records skipped/);
    assert.equal(storage.getItem(key), null);
    return true;
  }});
  const saved = storage.getItem(key), entries = JSON.parse(saved);
  assert.deepEqual(entries.find(row => row.id === "milk-bottle").slots, [0]);
  assert.equal(entries.find(row => row.id === "banana-food-jar").slot, 1);
  const k = house();
  assert.deepEqual(k.scene.querySelectorAll("[data-nipple-ball]").map(placeOf), [[387, 280], [105, 110]]);
  assert.deepEqual(k.scene.querySelectorAll("[data-mouth-ball]").map(placeOf), [[270, 165]]);
  assert.deepEqual(placeOf(k.doc.getElementById("banana-food-jar-closet-1")), [190, 100]);
  assert.deepEqual(placeOf(k.doc.getElementById("banana-food-jar-closet-2")), [320, 130]);
  assert.deepEqual(placeOf(k.doc.getElementById("peas-food-jar-closet-1")), [420, 130]);
  await assert.rejects(restoreRoomToys({doc: k.doc, file, storage, confirm: assert.fail}), /unchanged/);
  assert.equal(storage.getItem(key), saved);
});

test("one restore brings travelling food into the Nursery and the Kitchen in either order", async () => {
  const key = "babyz:Kitchen:foods";
  const milk = {gravity: 18, floorOffset: 4, elasticity: 84};
  const other = {gravity: 25, floorOffset: -7, elasticity: 76};
  const spoon = {gravity: 40, floorOffset: -1, elasticity: 79};
  const food = {gravity: 20, floorOffset: 3, friction: 31, elasticity: 17};
  const kitchenFile = roomFile("Kitchen", roomRecord("Spoon", [200, 140, 220, 160]),
    roomRecord("Banana Food Jar", [80, 90, 100, 120]), roomRecord("Milk Bottle", [50, 75, 60, 105]));
  const nursery = roomFile("Nursery", roomRecord("Milk Bottle", [100, 90, 110, 120], milk),
    roomRecord("Milk Bottle", [195, 90, 205, 120], other), roomRecord("Spoon", [300, 180, 320, 200], spoon),
    roomRecord("Banana Food Jar", [410, 100, 430, 130], food));
  for (const files of [[kitchenFile, nursery], [nursery, kitchenFile]]) {
    const storage = memoryStorage(), house = () => bottleHouse(storage.values, {});
    await restoreRoomToys({doc: house().doc, files, storage, confirm(prompt) {
      assert.match(prompt, /4 toys in the Nursery/);
      assert.match(prompt, /3 toys in the Kitchen/);
      assert.match(prompt, /0 records skipped/);
      assert.equal(storage.getItem(key), null);
      return true;
    }});
    const saved = storage.getItem(key);
    const {scene, nursery: next, doc} = house();
    const positions = (room, selector) => room.querySelectorAll(selector).map(placeOf).sort((a, b) => a[0] - b[0]);
    assert.deepEqual(positions(next, "[data-nipple-ball]"), [[105, 100], [200, 100]]);
    assert.deepEqual(positions(scene, "[data-nipple-ball]"), [[55, 85]]);
    assert.deepEqual(positions(scene, "[data-mouth-ball]"), [[210, 145]]);
    assert.deepEqual(positions(next, "[data-mouth-ball]"), [[310, 185]]);
    const jars = [1, 2].map(i => doc.getElementById("banana-food-jar-closet-" + i));
    assert.deepEqual(placeOf(jars.find(jar => jar.closest(".scene") === scene)), [80, 90]);
    assert.deepEqual(placeOf(jars.find(jar => jar.closest(".scene") === next)), [410, 100]);
    assert.deepEqual(JSON.parse(saved).find(item => item.id === "milk-bottle").slots, [0]);
    await assert.rejects(restoreRoomToys({doc, files, storage, confirm: assert.fail}), /unchanged/);
    assert.equal(storage.getItem(key), saved);
    next.dispatchEvent(new Event("babyz-spoon-placed"));
    const again = house();
    const bottles = again.nursery.querySelectorAll("[data-nipple-ball]").sort((a, b) => placeOf(a)[0] - placeOf(b)[0]);
    assert.deepEqual(bottles.map(toy => toy.babyzPhysics), [milk, other]);
    assert.deepEqual(again.scene.querySelector("[data-nipple-ball]").babyzPhysics,
                     {gravity: 50, floorOffset: 0, elasticity: 85});
    assert.deepEqual(again.nursery.querySelector("[data-mouth-ball]").babyzPhysics, spoon);
    assert.deepEqual(again.nursery.querySelector("[data-food-kind]").babyzPhysics, food);
  }
});

test("restoring a Spoon outside the Kitchen keeps the Kitchen's own Spoon and shelves", async () => {
  const storage = memoryStorage(), house = () => bottleHouse(storage.values, {});
  const file = roomFile("Nursery", roomRecord("Spoon", [55, 75, 65, 85]));
  const k = house();
  // Set up a loose Spoon in the Kitchen in place of its hidden closet template.
  k.spoon.removeAttribute("display");
  k.spoon.setAttribute("transform", "translate(170 180)");
  await restoreRoomToys({doc: k.doc, storage, file, confirm: prompt => {
    assert.match(prompt, /1 toy in the Nursery/);
    return true;
  }});
  const next = house();
  assert.deepEqual(next.scene.querySelectorAll("[data-mouth-ball]").map(placeOf), [[170, 180]]);
  assert.deepEqual(next.nursery.querySelectorAll("[data-mouth-ball]").map(placeOf), [[60, 75]]);
  assert.deepEqual(JSON.parse(storage.getItem("babyz:Kitchen:foods")).find(row => row.id === "milk-bottle").slots, [0]);
});

test("Kitchen room restore keeps a newer food save made during confirmation", async () => {
  const storage = memoryStorage(), key = "babyz:Kitchen:foods";
  const {doc} = kitchen(storage, true, null, true);
  const file = roomFile("Kitchen", roomRecord("Milk Bottle", [100, 90, 138, 166]));
  const newest = JSON.stringify([{id: "milk-bottle", room: [{tray: 2}], slots: []}]);
  await assert.rejects(restoreRoomToys({doc, file, storage, confirm() {
    storage.setItem(key, newest);
    return true;
  }}), /changed/);
  assert.equal(storage.getItem(key), newest);
});

test("Restore centres a turned Nursery Milk Bottle without moving the Kitchen bottles or shelf food", async () => {
  const foods = JSON.stringify([{id: "milk-bottle", slots: [0], room: [{at: [190, 100]}]},
    {id: "banana-food-jar", slot: 1}]);
  const storage = memoryStorage([["babyz:Kitchen:foods", foods]]);
  const house = () => bottleHouse(storage.values, {});
  const file = roomFile("Nursery", roomRecord("Milk Bottle", [90, 80, 120, 150], {session: 7, elasticity: 84}));
  await restoreRoomToys({doc: house().doc, file, storage, confirm: () => true});
  // The saved pose has a 30 by 70 rectangle. The upright bottle is 10 by 30 at offset (-5, -10).
  const key = "babyz:Nursery:toy:nursery-milk-bottle";
  const kept = JSON.parse(storage.getItem(key));
  assert.deepEqual(kept.rect, [100, 100, 110, 130]);
  assert.equal(kept.elasticity, 84);
  assert.equal(storage.getItem("babyz:Nursery:toys"), null);
  const {doc} = house(), bottle = doc.getElementById("nursery-milk-bottle");
  assert.deepEqual(placeOf(bottle), [105, 110]);
  assert.deepEqual(placeOf(doc.getElementById("milk-bottle")), [190, 100]);
  assert.equal(doc.querySelectorAll("[data-nursery-bottle]").length, 1);
  assert.equal(storage.getItem("babyz:Kitchen:foods"), foods);
  const hit = bottle.querySelector("rect");
  trayPointer(hit, "pointerdown", [105, 110]);
  trayPointer(hit, "pointermove", [130, 125]);
  assert.deepEqual(placeOf(bottle), [130, 125]);
  trayPointer(hit, "pointercancel", [130, 125]);
  assert.deepEqual(placeOf(bottle), [105, 110]);
});

test("Restore skips a moved Nursery or Kitchen bottle and any held or falling copied utensil or jar", async () => {
  // 1. A Nursery Milk Bottle already carried to the Kitchen blocks importing another loose Milk Bottle there.
  const movedNursery = memoryStorage([["babyz:Nursery:toy:nursery-milk-bottle",
    JSON.stringify({rect: [100, 100, 110, 130], destination: "Kitchen"})]]);
  const kitchenBottleFile = roomFile("Kitchen", roomRecord("Milk Bottle", [90, 80, 120, 150]));
  await assert.rejects(restoreRoomToys({doc: bottleHouse(movedNursery.values, {}).doc, file: kitchenBottleFile,
                                        storage: movedNursery, confirm: assert.fail}), /No new toys/);
  assert.equal(movedNursery.getItem("babyz:Kitchen:foods"), null);

  // 2. A Kitchen Milk Bottle already visiting the Nursery blocks placing nursery-milk-bottle over that room.
  const visitingFoods = JSON.stringify([{id: "milk-bottle", slots: [0], room: [{at: [190, 100], area: "Nursery"}]}]);
  const visitingKitchen = memoryStorage([["babyz:Kitchen:foods", visitingFoods]]);
  const nurseryBottleFile = roomFile("Nursery", roomRecord("Milk Bottle", [90, 80, 120, 150]));
  await assert.rejects(restoreRoomToys({doc: bottleHouse(visitingKitchen.values, {}).doc, file: nurseryBottleFile,
                                        storage: visitingKitchen, confirm: assert.fail}), /No new toys/);
  assert.equal(visitingKitchen.getItem("babyz:Nursery:toy:nursery-milk-bottle"), null);

  // 3. A copied Spoon, Milk Bottle or food jar held by a baby or still falling prevents Restore from duplicating it.
  const busyStore = memoryStorage();
  const k = bottleHouse(busyStore.values, {});
  const spoonCopy = new FakeNode("g", {id: "spoon-1", attributes: {transform: "translate(10 10)"},
    dataset: {mouthBall: "0,-12", babyHolder: "main"}});
  const bottleCopy = new FakeNode("g", {id: "milk-bottle-1", attributes: {transform: "translate(10 10)"},
    dataset: {nippleBall: "0,-24", moving: ""}});
  const jarCopy = new FakeNode("g", {id: "banana-food-jar-closet-1", attributes: {transform: "translate(10 10)"},
    dataset: {foodKind: "banana-food-jar", babyHolder: "playmate1-"}});
  for (const copy of [spoonCopy, bottleCopy, jarCopy]) k.scene.append(copy);
  const busyKitchenFile = roomFile("Kitchen", roomRecord("Spoon", [200, 140, 220, 160]),
    roomRecord("Milk Bottle", [90, 80, 120, 150]), roomRecord("Banana Food Jar", [190, 100, 210, 130]));
  await assert.rejects(restoreRoomToys({doc: k.doc, file: busyKitchenFile, storage: busyStore,
                                        confirm: assert.fail}), /No new toys/);
  await assert.rejects(restoreRoomToys({doc: k.doc, file: nurseryBottleFile, storage: busyStore,
                                        confirm: assert.fail}), /No new toys/);
  assert.equal(busyStore.length, 0);
});

test("a Nursery bottle restores only its imported placement, rejects invalid rectangles and cancels a grab", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const placement = "100,150,100,150,40,84,50,2";
  const key = "babyz:Nursery:toy:nursery-milk-bottle:" + placement;
  const house = () => kitchen(storage, true, null, false, null, null, 0, null, {placement, elasticity: "84"});
  const bottle = () => house().doc.getElementById("nursery-milk-bottle");
  records.set("babyz:Nursery:toy:nursery-milk-bottle", '{"rect":[100,100,110,130]}');
  assert.deepEqual(placeOf(bottle()), [10, 10]);
  for (const damaged of ["{", '{"rect":[100,100,110,129]}', '{"rect":[-1,100,9,130]}']) {
    records.set(key, damaged);
    assert.deepEqual(placeOf(bottle()), [10, 10]);
  }
  records.set(key, '{"rect":[100,100,110,130],"elasticity":76}');
  const k = house(), toy = k.doc.getElementById("nursery-milk-bottle"), hit = toy.querySelector("rect");
  assert.deepEqual(placeOf(toy), [105, 110]);
  trayPointer(hit, "pointerdown", [105, 110]);
  trayPointer(hit, "pointermove", [123, 100]);
  trayPointer(hit, "pointercancel", [123, 100]);
  assert.deepEqual(placeOf(toy), [105, 110]);
  trayPointer(hit, "pointerdown", [105, 110]);
  trayPointer(hit, "pointerup", [105, 110], 30);
  k.settle();
  assert.equal(JSON.parse(records.get(key)).elasticity, 84);
});

test("a bottle from the food closet feeds independently while another bottle stays on the tray", () => {
  const k = kitchen(undefined, true);
  const original = k.doc.getElementById("milk-bottle"), firstHit = original.querySelector("rect");
  const whole = toy => toy.querySelector('[data-bottle-pose="whole"]').getAttribute("display");
  trayPointer(firstHit, "pointerdown", [160, 135]);
  trayPointer(firstHit, "pointerup", [160, 135]);
  assert.equal(original.dataset.chairSlot, "0");
  k.press([520, 110]);
  k.press([470, 95]);
  const bottle = k.doc.getElementById(k.scene.dataset.heldToy);
  assert.notEqual(bottle, original);
  assert.equal(bottle.dataset.chairSlot, undefined);
  assert.equal(bottle.getAttribute("transform"), "translate(470 95)");
  const hit = bottle.querySelector("rect");
  trayPointer(hit, "pointermove", [146, 91]);
  k.doc.dispatchEvent(new Event("babyz-suckle-start"));
  k.doc.dispatchEvent(new CustomEvent("babyz-suckle-mouth", {detail: [154, 82]}));
  assert.equal(bottle.getAttribute("transform"), "translate(150 88)");
  assert.equal(whole(bottle), "none");
  assert.equal(whole(original), null);
  assert.equal(original.getAttribute("transform"), "translate(160 120)");
  k.doc.dispatchEvent(new Event("babyz-suckle-end"));
  trayPointer(hit, "pointermove", [430, 45]);
  trayPointer(hit, "pointerup", [430, 45], 30);
  assert.equal(k.doc.getElementById(bottle.id), null);
  assert.equal(k.scene.dataset.heldToy, undefined);
  k.press([470, 95]);
  assert.equal(k.scene.dataset.heldToy, undefined);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.press([470, 95]);
  const next = k.doc.getElementById(k.scene.dataset.heldToy);
  trayPointer(next.querySelector("rect"), "pointercancel", [470, 95]);
  assert.equal(k.doc.getElementById(next.id), null);
  assert.equal(original.dataset.chairSlot, "0");
  trayPointer(firstHit, "pointerdown", [160, 120]);
  trayPointer(firstHit, "pointermove", [430, 45]);
  trayPointer(firstHit, "pointerup", [430, 45], 30);
  assert.equal(k.doc.getElementById(original.id), null);
  assert.equal(k.scene.querySelector("[data-chair-slot]"), null);
  for (const _ of Array(TAKEN_UPDATES)) k.tick();
  k.press([470, 95]);
  const last = k.doc.getElementById(k.scene.dataset.heldToy);
  trayPointer(last.querySelector("rect"), "pointermove", [160, 135]);
  trayPointer(last.querySelector("rect"), "pointerup", [160, 135], 30);
  assert.equal(last.dataset.chairSlot, "0");
});

test("saved Kitchen copies take independent shelf and floor places and keep working after a reload", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const placement = [
    {id: "milk-bottle", slots: [0], room: [{center: [300, 190]}, {center: [140, 170]}]},
    {id: "spoon", room: [{center: [570, 10]}, {center: [260, 210]}]},
    {id: "banana-food-jar", slot: 1},
    {id: "banana-food-jar-closet-1", center: [380, 120]},
    {id: "peas-food-jar-closet-1", slot: 2},
  ];
  for (const first of [true, false]) {
    const k = kitchen(storage, true, null, true, null, placement);
    const bottles = k.scene.querySelectorAll("[data-nipple-ball]");
    const spoons = k.scene.querySelectorAll("[data-mouth-ball]");
    assert.deepEqual(bottles.map(node => node.getAttribute("transform")),
                     ["translate(300 185)", "translate(140 165)"]);
    assert.deepEqual(spoons.map(node => node.getAttribute("transform")),
                     ["translate(570 10)", "translate(260 205)"]);
    assert.equal(k.doc.getElementById("banana-food-jar-closet-1").getAttribute("transform"), "translate(370 105)");
    assert.equal(k.shelves.querySelector('[data-food="peas-food-jar-closet-1"]').dataset.slot, "2");
    if (first) {
      k.scene.dispatchEvent(new CustomEvent("babyz-spoon-placed"));
      assert.ok(records.has("babyz:Kitchen:foods"));
      placement.length = 0;
    } else {
      trayPointer(bottles[1].querySelector("rect"), "pointerdown", [140, 165]);
      assert.equal(k.scene.dataset.heldToy, bottles[1].id);
    }
  }
});

function cabinets(records = new Map(), placement = null, width = 1024, chest = false) {
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)};
  const k = kitchen(storage, true, null, true, null, placement, width, null, null, chest);
  const shelf = name => k.scene.querySelector(`[data-${name}-shown="open"]`);
  const saved = () => JSON.parse(records.get("babyz:Kitchen:foods")).find(row => row.id === "cabinet-toys").items;
  const held = () => k.doc.getElementById(k.scene.dataset.heldToy);
  return {...k, shelf, saved, held};
}

test("the Kitchen remembers five cabinet doors independently and refills the food closet on reload", () => {
  const records = new Map();
  const states = k => {
    const data = k.doc.getElementById("kitchen-fridge").dataset;
    return [data.open, data.freezerOpen, data.leftOpen, data.middleOpen, k.closet.dataset.open];
  };
  let k = cabinets(records);
  for (const point of [[5, 5], [130, 5], [225, 10], [320, 10], [520, 110]]) k.press(point);
  assert.deepEqual(states(k), Array(5).fill("true"));
  k.press([425, 40]); // Take a Spoon and cancel before the refill count ends.
  k.cancel();
  k = cabinets(records);
  assert.deepEqual(states(k), Array(5).fill("true"));
  assert.equal(k.shelves.getAttribute("display"), null);
  assert.equal(k.shelf("left").getAttribute("display"), null);
  assert.equal(k.opened.hidden, false);
  assert.equal(k.contents.getAttribute("display"), null);
  k.press([425, 40]);
  assert.equal(k.held(), k.spoon);
  k.cancel();
  k.press([200, 5]);
  k.press([300, 10]);
  k.press([500, 50]);
  assert.deepEqual(states(cabinets(records)), ["true", "false", "true", "false", "false"]);
});

test("an open left cabinet stays hidden when the Kitchen is too narrow to use it", () => {
  const records = new Map();
  const wide = cabinets(records);
  wide.press([225, 10]);
  wide.press([320, 10]);
  const narrow = cabinets(records, null, 950);
  narrow.press([225, 10]);
  assert.equal(narrow.shelf("left").getAttribute("display"), "none");
  assert.equal(narrow.shelf("middle").getAttribute("display"), null);
});

test("the wall doors use cabinet sounds and only the left needs a wide shell", () => {
  const narrow = cabinets(undefined, null, 950);
  narrow.press([210, 0]);
  narrow.press([300, 0]);
  assert.equal(narrow.shelf("left").getAttribute("display"), "none");
  assert.equal(narrow.shelf("middle").getAttribute("display"), null);

  // An older food save has no wall entries. Both cabinets start filled.
  const k = cabinets(new Map([["babyz:Kitchen:foods", "[]"]]), null, 951);
  const sounds = [];
  for (const action of ["open", "close"]) {
    k.scene.addEventListener("babyz-closet-door-" + action, () => sounds.push(action));
  }
  k.press([210, 0]);
  k.press([389, 99]);
  assert.equal(k.shelf("left").children[0].dataset.stored, "medicine-bottle");
  assert.equal(k.shelf("middle").children[0].dataset.stored, "sponge");
  // An occupied slot takes precedence over a closing strip. Without a hand model the shelf must keep its toy.
  k.press([289, 40]);
  assert.equal(k.events.at(-1)[1].toy, "medicine-bottle");
  assert.equal(k.shelf("left").children.length, 1);
  assert.equal(k.shelf("left").getAttribute("display"), null);
  k.press([290, 40]);
  assert.equal(k.shelf("left").getAttribute("display"), "none");
  assert.equal(k.shelf("middle").getAttribute("display"), null);
  k.press([300, 0]);
  assert.deepEqual(sounds, ["open", "open", "close", "close"]);
});

test("a Sponge transfers from the middle shelf to the refrigerator and goes back on a cancelled grab", () => {
  const records = new Map();
  function opened() {
    const k = cabinets(records, null, 1024, true);
    // Give the cabinet a room copy just as a take from the food closet would.
    k.doc.addEventListener("babyz-closet-take", ({detail}) => {
      if (detail.toy !== "sponge") return;
      const toy = trayToy(k, "sponge", true);
      toy.dispatchEvent(new CustomEvent("babyz-closet-grab", {detail: detail.pointer}));
    });
    k.press([5, 5]);
    k.press([320, 10]);
    return k;
  }
  let k = opened();
  k.press([345, 40]);
  assert.equal(k.held().dataset.toyKind, "sponge");
  assert.equal(k.shelf("middle").children.length, 0);
  trayPointer(k.held(), "pointermove", [20, 70]);
  trayPointer(k.held(), "pointerup", [20, 70], 30);
  assert.deepEqual(k.saved(), [{kind: "sponge", slot: 2}, {kind: "medicine-bottle", slot: 6}]);
  k = opened();
  assert.equal(k.shelf("middle").children.length, 0);
  assert.equal(k.shelves.querySelector('[data-stored="sponge"]').dataset.slot, "2");
  k.press([20, 70]);
  assert.equal(k.shelves.querySelector('[data-stored="sponge"]'), null);
  // A visiting Red Toy Car can hit the Sponge at the hand, but not after the cabinet takes it back.
  const targets = () => bottleTargets(k.scene, [395, 175, 405, 185]);
  trayPointer(k.held(), "pointermove", [400, 180]);
  assert.equal(targets().hits.length, 1);
  trayPointer(k.held(), "pointercancel", [400, 180]);
  assert.equal(k.shelves.querySelector('[data-stored="sponge"]').dataset.slot, "2");
  assert.deepEqual(k.saved(), [{kind: "sponge", slot: 2}, {kind: "medicine-bottle", slot: 6}]);
  assert.equal(targets().hits.length, 0);
  assert.equal(targets().under.length, 0);
  k.press([20, 70]);
  trayPointer(k.held(), "pointermove", [400, 180]);
  const {hits} = targets();
  assert.equal(hits.length, 1);
  assert.equal(hits[0].toy, k.held());
});

test("a toy with a shelf picture in its home room can go back on a shelf and come out again after reload", () => {
  const records = new Map([["babyz:Kitchen:foods", JSON.stringify([{id: "cabinet-toys", items: []}])]]);
  // Use the Ducky as a local toy to isolate shelf handling from the doll renderer.
  const open = () => withTravellingToy(cabinets(records), "ducky", true);
  const first = open(), hand = [275, 40];
  const key = "babyz:Kitchen:toy:" + first.toy.id;
  first.press([225, 10]);
  first.transfer(first.scene, ...hand);
  trayPointer(first.toy, "pointerup", hand, 90);
  assert.equal(first.toy.dataset.shelfSlot, "6");
  assert.equal(JSON.parse(records.get(key)).shelf, 6);
  first.close();
  const next = open();
  assert.equal(next.toy.dataset.shelfSlot, "6");
  next.press(hand);
  assert.equal(next.held(), next.toy);
  assert.equal(next.toy.dataset.shelfSlot, undefined);
  trayPointer(next.toy, "pointercancel", hand);
  assert.equal(next.toy.dataset.shelfSlot, "6");
});

test("a visiting toy keeps its own room record through a shelf stay, reload and cancelled pickup", () => {
  for (const [kind, door, hand, slot] of [["rag", [225, 10], [275, 40], 6],
                                          ["medicine-bottle", [130, 5], [150, 40], 4],
                                          ["ducky", [10, 10], [20, 70], 2]]) {
    const records = new Map([["babyz:Kitchen:foods", JSON.stringify([{id: "cabinet-toys", items: []}])]]);
    const first = withTravellingToy(cabinets(records), kind, false);
    const membership = "babyz:Clothes Closet:toys", key = "babyz:Clothes Closet:toy:" + first.toy.id;
    records.set(membership, JSON.stringify({away: [], copies: [first.toy.id]}));
    first.press(door);
    first.transfer(first.scene, ...hand);
    assert.equal(JSON.parse(records.get(key)).chest, 0);
    trayPointer(first.toy, "pointerup", hand, 90);
    assert.deepEqual(first.saved(), [], kind);
    assert.equal(first.toy.dataset.shelfSlot, String(slot), kind);
    assert.equal(first.toy.ownerSVGElement.getAttribute("display"), "none");
    assert.equal(first.doc.getElementById(first.toy.id), first.toy);
    assert.deepEqual(JSON.parse(records.get(membership)).copies, [first.toy.id]);
    const saved = JSON.parse(records.get(key));
    assert.equal(saved.shelf, slot);
    assert.equal(saved.destination, "Kitchen");
    assert.equal(saved.chest, undefined);
    first.close();

    const next = withTravellingToy(cabinets(records), kind, false);
    assert.equal(next.toy.dataset.shelfSlot, String(slot));
    const cleanup = {scene: next.scene, count: 0};
    next.toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail: cleanup}));
    assert.equal(cleanup.count, 0);
    next.press(hand);
    assert.equal(next.held(), next.toy);
    assert.equal(next.toy.dataset.shelfSlot, undefined);
    assert.equal(next.toy.ownerSVGElement.getAttribute("display"), null);
    assert.deepEqual(next.saved(), []);
    trayPointer(next.held(), "pointercancel", hand);
    assert.equal(next.held(), null);
    assert.equal(next.toy.dataset.shelfSlot, String(slot));
    next.press(hand);
    assert.equal(next.held(), next.toy);
    trayPointer(next.toy, "pointermove", [60, 60], 30);
    trayPointer(next.toy, "pointerup", [60, 60], 60);
    assert.equal(JSON.parse(records.get(key)).chest, 0);
    assert.equal(JSON.parse(records.get(key)).shelf, undefined);
    assert.equal(next.scene.querySelector(`[data-stored="${kind}"]`), null);
  }
});

test("two Ducky copies occupy separate Kitchen shelves and the baby frees only the offered copy's slot", () => {
  const records = new Map();
  const key = n => "babyz:Clothes Closet:toy:clothes-closet-ducky-closet-" + n;
  for (const n of [1, 2]) {
    records.set(key(n), JSON.stringify({destination: "Kitchen", shelf: 2 + n, rect: [100, 10, 120, 42]}));
  }
  const k = withTravellingToy(cabinets(records), "ducky", false);
  const other = trayToy({...k, scene: k.bath}, "ducky", 2);
  k.press([130, 5]);
  const ducks = () => k.shelf("freezer").querySelectorAll('[data-stored="ducky"]');
  assert.deepEqual(ducks().map(duck => duck.getAttribute("transform")), ["translate(120 40)", "translate(150 40)"]);
  k.press([150, 40]);
  assert.equal(k.held(), other);
  const detail = {toy: other.id, offered: true, actor: "main"};
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
  assert.equal(detail.accepted, true);
  assert.equal(JSON.parse(records.get(key(2))).shelf, undefined);
  assert.equal(JSON.parse(records.get(key(1))).shelf, 3);
  assert.equal(ducks().length, 1);
  k.press([120, 40]);
  assert.equal(k.held(), k.toy);
});

test("occupied, missing or inaccessible shelves leave a visitor in the Kitchen without replacing another toy", () => {
  for (const [kind, shelf, width] of [["ducky", 1, 1024], ["ducky", 8, 1024], ["ducky", 6, 950], ["towel", 4, 1024]]) {
    const key = "babyz:Clothes Closet:toy:clothes-closet-" + kind + "-closet-1";
    const saved = {destination: "Kitchen", rect: [100, 10, 120, 42]};
    const records = new Map([[key, JSON.stringify({...saved, shelf})]]);
    const placement = [{id: "banana-food-jar", slot: 1}, {id: "cabinet-toys", items: []}];
    const k = withTravellingToy(cabinets(records, placement, width), kind, false);
    assert.equal(k.toy.closest(".scene"), k.scene);
    assert.equal(k.toy.ownerSVGElement.getAttribute("display"), null);
    assert.equal(k.toy.dataset.shelfSlot, undefined);
    assert.deepEqual(JSON.parse(records.get(key)), saved);
    assert.equal(k.shelves.querySelector('[data-stored="banana-food-jar"]').getAttribute("display"), null);
  }
});

test("a closed or occupied cabinet leaves a visiting Rag in the Kitchen", () => {
  for (const open of [false, true]) {
    const records = new Map(), items = open ? [{kind: "sponge", slot: 7}] : [];
    const k = withTravellingToy(cabinets(records, [{id: "cabinet-toys", items}]), "rag", false);
    if (open) k.press([320, 10]);
    k.transfer(k.scene, 345, 40);
    trayPointer(k.toy, "pointerup", [345, 40], 90);
    assert.equal(k.toy.closest(".scene"), k.scene);
    const place = JSON.parse(records.get("babyz:Clothes Closet:toy:" + k.toy.id));
    assert.equal(place.destination, "Kitchen");
    assert.equal(place.chest, undefined);
    assert.deepEqual(k.shelf("middle").children.map(node => node.dataset.stored), open ? ["sponge"] : []);
  }
});

test("a restored Spoon keeps its motion through a wall shelf and a fresh closet Spoon gets its own", () => {
  const records = new Map(), motion = {gravity: 19, floorOffset: 3, elasticity: 83};
  const open = placement => {
    const k = cabinets(records, placement);
    if (k.shelf("left").getAttribute("display") === "none") k.press([225, 0]);
    return k;
  };
  const first = open([{id: "cabinet-toys", items: []}, {id: "spoon", room: [{center: [390, 160], ...motion}]}]);
  moveBottle(first.spoon, [275, 40]);
  assert.deepEqual(first.saved(), [{kind: "spoon", slot: 6, ...motion}]);
  const k = open();
  k.press([275, 40]);
  assert.deepEqual(k.held().babyzPhysics, motion);
  trayPointer(k.held().querySelector("rect"), "pointercancel", [210, 0]);
  assert.deepEqual(k.saved(), [{kind: "spoon", slot: 6, ...motion}]);
  k.press([405, 45]);
  k.press([430, 45]);
  assert.equal(k.held().dataset.gravity, undefined);
  assert.equal(k.held().dataset.floorOffset, undefined);
});

test("a Spoon can use an empty wall shelf, cancel and move to the freezer without a second room copy", () => {
  const records = new Map();
  let k = cabinets(records, [{id: "cabinet-toys", items: []}]);
  k.press([225, 0]);
  k.press([405, 45]);
  k.press([430, 45]);
  k.move([275, 40]);
  trayPointer(k.spoonHit, "pointerup", [275, 40], 30);
  assert.deepEqual(k.saved(), [{kind: "spoon", slot: 6}]);
  assert.equal(k.shelf("left").children[0].getAttribute("transform"), "translate(275 60)");
  assert.equal(k.scene.querySelectorAll("[data-mouth-ball]").length, 0);
  k = cabinets(records);
  k.press([225, 0]);
  k.press([130, 5]);
  k.press([275, 40]);
  trayPointer(k.held().querySelector("rect"), "pointercancel", [210, 0]);
  assert.deepEqual(k.saved(), [{kind: "spoon", slot: 6}]);
  k.press([275, 40]);
  const hit = k.held().querySelector("rect");
  trayPointer(hit, "pointermove", [150, 40]);
  trayPointer(hit, "pointerup", [150, 40], 30);
  assert.deepEqual(k.saved(), [{kind: "spoon", slot: 4}]);
  assert.equal(k.shelf("left").children.length, 0);
  assert.equal(k.shelf("freezer").children[0].querySelector('[data-away-frame="0"]').getAttribute("display"), null);
  assert.equal(k.scene.querySelectorAll("[data-mouth-ball]").length, 0);
});

test("cabinet restoration ignores bad slots, unknown kinds and duplicates without replacing an occupied shelf", () => {
  const k = cabinets(undefined, [{id: "banana-food-jar", slot: 6}, {id: "cabinet-toys", items: [
    null, {kind: "unknown", slot: 7}, {kind: "sponge", slot: "2"}, {kind: "spoon", slot: -1},
    {kind: "spoon", slot: 8}, {kind: "spoon", slot: 6}, {kind: "sponge", slot: 7}, {kind: "spoon", slot: 7},
  ]}]);
  assert.equal(k.shelf("left").children[0].dataset.food, "banana-food-jar");
  assert.deepEqual(k.shelf("middle").children.map(node => node.dataset.stored), ["sponge"]);
  assert.equal(k.shelves.querySelector('[data-stored="sponge"]'), null);
});

function withMicrowave(records = new Map(), steam = false, chest = false) {
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)};
  const chamber = new FakeNode("g", {dataset: {ovenFood: ""}});
  const light = image({ovenFrame: "On"}, [255, 28, 50, 60], "none");
  const open = image({ovenFrame: "Open"}, [224, 28, 32, 62], "none");
  const shut = image({ovenFrame: "Closed"}, [255, 28, 50, 60]);
  const oven = new FakeNode("g", {dataset: {microwave: "220,20,340,100", mode: "off"},
    children: [light, chamber, open, shut]});
  if (steam) {
    const steamFrame = (steamFrame, width, y, height) => image({steamFrame}, [15, y, width, height]);
    oven.append(new FakeNode("g", {dataset: {steamLines: ""}, children: [
      steamFrame("Start", 6, 18, 2), steamFrame("Start", 8, 16, 4),
      steamFrame("Loop", 10, 12, 8), steamFrame("Loop", 8, 11, 9),
      steamFrame("Stop", 8, 12, 5), steamFrame("Stop", 4, 11, 2),
    ]}));
  }
  const section = {hidden: false};
  oven.closest = selector => selector === "section.house-room" ? section : null;
  const k = kitchen(storage, true, null, true, null, null, 0, oven, null, chest);
  const sounds = [];
  k.doc.addEventListener("babyz-microwave", ({detail}) => {
    sounds.push([detail.action, detail.index]);
    detail.recording = {pause() { sounds.push(["pause"]); }};
  });
  const held = () => k.doc.getElementById(k.scene.dataset.heldToy);
  function put(point, time = 30) {
    const node = held().querySelector("rect");
    trayPointer(node, "pointermove", point);
    trayPointer(node, "pointerup", point, time);
  }
  function wait(count) { for (let i = 0; i < count; i++) k.tick(); }
  const record = id => JSON.parse(records.get("babyz:Kitchen:foods")).find(row => row.id === id);
  return {...k, oven, chamber, sounds, section, held, put, wait, record,
    drawing: () => [open, shut, light].map(frame => frame.getAttribute("display") === null)};
}

test("the microwave heats for one 4.32-second cycle at 30 ms per update", () => {
  const k = withMicrowave();
  k.clock.Math.random = () => 5 / 32768;
  k.press([340, 50]);
  assert.equal(k.oven.dataset.mode, "off");
  k.press([220, 20]);
  assert.deepEqual(k.drawing(), [true, false, false]);
  k.press([339, 99]);
  assert.deepEqual(k.drawing(), [false, true, false]);
  assert.equal(k.timers.length, 0);
  assert.deepEqual(k.sounds, [["open", 2], ["close", 1]]);
  k.press([220, 20]);
  k.press([5, 5]);
  k.press([50, 40]);
  k.put([280, 50]);
  assert.equal(k.chamber.children[0].getAttribute("transform"), "translate(253 61)");
  assert.equal(k.chamber.querySelector('[data-away-frame="1"]').getAttribute("display"), null);
  // x 274 lies on the second frame's drawing but outside the first frame's pickup rectangle.
  k.press([274, 80]);
  assert.deepEqual(k.drawing(), [false, true, true]);
  k.sounds.length = 0;
  k.wait(10);
  assert.deepEqual(k.sounds, []);
  k.wait(1);
  assert.equal(k.now(), 330);
  assert.deepEqual(k.sounds, [["beep", 0]]);
  k.wait(18);
  assert.equal(k.now(), 870);
  assert.deepEqual(k.sounds.at(-1), ["on", 0]);
  k.wait(11);
  assert.equal(k.sounds.length, 2);
  k.wait(1);
  assert.equal(k.now(), 1230);
  assert.deepEqual(k.sounds.at(-1), ["hum", 0]);
  k.wait(102);
  assert.equal(k.oven.dataset.mode, "on");
  assert.equal(k.sounds.filter(([action]) => action === "hum").length, 4);
  k.wait(1);
  assert.equal(k.now(), 4320);
  assert.deepEqual(k.sounds.slice(-2), [["close", 1], ["off", 0]]);
  assert.deepEqual(k.drawing(), [false, true, false]);
  assert.equal(k.timers.length, 0);
  k.press([225, 25]);
  k.press([275, 75]);
  assert.equal(k.held(), k.jar);
});

test("the microwave keeps one jar by its own id, and opening it or leaving stops the heat", () => {
  const records = new Map();
  let k = withMicrowave(records);
  k.press([225, 25]);
  k.press([520, 110]);
  k.press([425, 80]);
  const id = k.held().id;
  k.put([280, 60]);
  assert.deepEqual(k.record(id), {id, microwave: true});
  k.press([225, 25]);
  k.wait(41);
  k.press([225, 25]);
  assert.deepEqual(k.sounds.slice(-2), [["pause"], ["open", 0]]);
  assert.equal(k.timers.length, 0);
  k.press([225, 25]);
  k.wait(41);
  k.section.hidden = true;
  k.section.changed();
  assert.equal(k.oven.dataset.mode, "off");
  assert.equal(k.timers.length, 0);
  assert.deepEqual(k.sounds.at(-1), ["pause"]);
  k = withMicrowave(records);
  assert.equal(k.chamber.children[0].dataset.food, id);
  assert.equal(k.doc.querySelectorAll(`[data-food="${id}"]`).length, 1);
  k.press([5, 5]);
  k.press([225, 25]);
  k.press([280, 80]);
  assert.equal(k.held().id, id);
  trayPointer(k.held(), "pointercancel", [280, 80]);
  assert.deepEqual(k.record(id), {id, microwave: true});
  k.press([280, 80]);
  k.put([20, 70]);
  assert.deepEqual(k.record(id), {id, slot: 2});
  assert.equal(k.chamber.children.length, 0);
  assert.equal(k.shelves.querySelector(`[data-food="${id}"]`).dataset.slot, "2");
});

test("leaving during heating reveals the microwave stain silently so it can be wiped on return", () => {
  const key = "babyz:Kitchen:stains";
  const records = new Map([[key, JSON.stringify([{point: [315, 60], color: 160, floor: false, variant: 0}])]]);
  const k = withMicrowave(records);
  const mark = k.scene.querySelector("[data-food-stain]");
  assert.equal(mark.getAttribute("display"), null);
  k.press([225, 25]);
  k.press([5, 5]);
  k.press([50, 40]);
  k.put([280, 55]);
  k.press([225, 25]);
  assert.equal(mark.getAttribute("display"), "none");
  k.wait(41);
  k.sounds.length = 0;
  k.section.hidden = true;
  k.section.changed();
  k.section.hidden = false;
  k.section.changed();
  assert.deepEqual(k.sounds, [["pause"]]);
  assert.equal(k.oven.dataset.mode, "off");
  assert.equal(mark.getAttribute("display"), null);
  mark.dispatchEvent(new Event("babyz-wipe"));
  assert.deepEqual(JSON.parse(records.get(key)), []);
  assert.equal(withMicrowave(records).scene.querySelector("[data-food-stain]"), null);
});

function dropSnack(toy, point, start = point) {
  trayPointer(toy, "pointerdown", [50, 30]);
  trayPointer(toy, "pointermove", start);
  trayPointer(toy, "pointerup", point, 30);
}

test("a cracker or cookie heats in its own DroppedA frame and comes out steaming until eaten", () => {
  for (const kind of ["cracker", "cookie"]) {
    const records = new Map(), k = withMicrowave(records, true);
    const snack = trayToy(k, kind, true);
    const key = "babyz:Kitchen:toy:" + snack.id;
    let drops = 0;
    snack.addEventListener("babyz-" + kind + "-drop", () => drops++);
    k.press([225, 25]);
    // The cookie's grip is 15 pixels to the right of the drawing's centre, outside the oven.
    dropSnack(snack, kind === "cookie" ? [353, 58] : [338, 50]);
    assert.equal(k.held(), null);
    assert.equal(drops, 0);
    assert.equal(snack.ownerSVGElement.getAttribute("display"), "none");
    assert.equal(k.chamber.firstElementChild.roomToy, snack);
    // The 30 by 40 frame starts at (285,280). Its pickup rectangle is (265,45)–(295,85).
    assert.equal(k.chamber.firstElementChild.getAttribute("transform"), "translate(-20 -235)");
    k.press([264, 45]);
    assert.equal(k.oven.dataset.mode, "on");
    k.wait(78);
    assert.equal(k.chamber.querySelector("[data-steam-frame]"), null);
    k.wait(1);
    assert.equal(k.chamber.querySelector("[data-steam-frame]").getAttribute("y"), "278");
    k.press([225, 25]);
    k.press([265, 45]);
    assert.equal(k.held(), snack);
    assert.equal(snack.querySelector("[data-steam-frame]").getAttribute("y"), "282");
    trayPointer(snack, "pointercancel", [265, 45]);
    assert.equal(k.chamber.firstElementChild.roomToy, snack);
    assert.equal(k.chamber.querySelector("[data-steam-frame]").getAttribute("y"), "278");
    k.press([294, 84]);
    assert.equal(k.held(), snack);
    k.doc.dispatchEvent(new CustomEvent("babyz-treat-eaten", {detail: {toy: snack.id}}));
    k.tick();
    assert.equal(k.held(), null);
    assert.equal(k.doc.getElementById(snack.id), null);
    assert.equal(records.has(key), false);
    assert.equal(k.chamber.children.length, 0);
    assert.equal(k.timers.length, 0);
  }
});

test("the microwave keeps one cookie through cleanup and reload, then frees the place on a tray drop", () => {
  const records = new Map();
  let k = withMicrowave(records);
  const first = trayToy(k, "cookie", 1);
  k.press([225, 25]);
  dropSnack(first, [290, 60]);
  const cleanup = {scene: k.scene, count: 0};
  first.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail: cleanup}));
  assert.equal(cleanup.count, 0);
  const key = "babyz:Kitchen:toy:" + first.id;
  assert.equal(JSON.parse(records.get(key)).shelf, 6);
  k.close();
  k = withMicrowave(records);
  const same = trayToy(k, "cookie", 1);
  assert.equal(k.oven.dataset.mode, "off");
  assert.equal(k.chamber.firstElementChild.roomToy, same);
  const other = trayToy(k, "cookie", 2);
  k.press([225, 25]);
  dropSnack(other, [290, 60]);
  assert.equal(other.dataset.shelfSlot, undefined);
  assert.equal(k.chamber.firstElementChild.roomToy, same);
  k.press([280, 80]);
  assert.equal(k.held(), same);
  trayPointer(same, "pointermove", [175, 148], 30);
  trayPointer(same, "pointerup", [175, 148], 60);
  assert.equal(same.dataset.chairSlot, "0");
  assert.equal(JSON.parse(records.get(key)).shelf, undefined);
  assert.equal(k.chamber.children.length, 0);
});

test("a snack misses a closed microwave, a fast throw or a release with its centre outside", () => {
  for (const miss of ["closed", "throw", "outside"]) {
    const k = withMicrowave();
    const cookie = trayToy(k, "cookie", true);
    if (miss !== "closed") k.press([225, 25]);
    const end = miss === "outside" ? [234, 60] : [290, 60];
    dropSnack(cookie, end, miss === "throw" ? [260, 60] : end);
    assert.equal(k.chamber.children.length, 0, miss);
    assert.equal(cookie.ownerSVGElement.getAttribute("display"), null, miss);
    assert.equal(cookie.dataset.shelfSlot, undefined, miss);
  }
});

function cleanKitchen(k) {
  const detail = {scene: k.scene, count: 0};
  k.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  return detail.count;
}

test("Clean Up Toyz keeps the Kitchen shelves, microwave and tray intact across a reload", () => {
  const layout = [
    {id: "milk-bottle", slots: [0], microwave: true, room: [{at: [30, 40]}, {tray: 0}, {at: [210, 200]}]},
    {id: "spoon", room: [{at: [220, 200]}, {tray: 1}]},
    {id: "banana-food-jar", slot: 1}, {id: "banana-food-jar-closet-1", tray: 2},
    {id: "peas-food-jar-closet-1", rect: [390, 200, 410, 230]},
  ];
  const records = new Map([["babyz:Kitchen:foods", JSON.stringify(layout)]]);
  let k = withMicrowave(records);
  assert.equal(cleanKitchen(k), 4);
  assert.deepEqual(k.record("milk-bottle"), {...layout[0], room: [{tray: 0}]});
  assert.deepEqual(k.record("spoon"), {id: "spoon", room: [{tray: 1}]});
  assert.deepEqual(k.record("banana-food-jar"), layout[2]);
  assert.deepEqual(k.record("banana-food-jar-closet-1"), layout[3]);
  assert.equal(k.record("peas-food-jar-closet-1"), undefined);
  k = withMicrowave(records);
  assert.equal(k.chamber.children.length, 1);
  assert.equal(k.scene.querySelectorAll("[data-chair-slot]").length, 3);
  assert.equal(k.scene.querySelectorAll("[data-nipple-ball]").length, 1);
  assert.equal(k.scene.querySelectorAll("[data-mouth-ball]").length, 1);
  assert.equal(k.doc.getElementById("peas-food-jar-closet-1"), null);
  assert.equal(cleanKitchen(k), 0);
});

test("Clean Up Toyz stops falling foods and utensils, and the food closet can supply them again", () => {
  const k = withMicrowave();
  k.press([5, 5]);
  k.press([50, 40]);
  k.put([260, 170]);
  k.press([520, 110]);
  k.press([425, 40]);
  k.put([200, 180]);
  k.press([470, 95]);
  k.put([300, 200]);
  const before = k.jar.getAttribute("transform");
  assert.equal(cleanKitchen(k), 4);
  k.settle();
  assert.equal(k.jar.getAttribute("transform"), before);
  assert.equal(k.jar.getAttribute("display"), "none");
  assert.equal(k.scene.querySelector("[data-mouth-ball], [data-nipple-ball]"), null);
  assert.deepEqual(k.record("milk-bottle"), {id: "milk-bottle", slots: [0], room: []});
  assert.equal(k.record("spoon"), undefined);
  assert.equal(k.record("banana-food-jar"), undefined);
  k.press([425, 40]);
  assert.equal(k.held().dataset.food, "");
  k.put([160, 135]);
  k.press([470, 95]);
  k.put([200, 140]);
  const bottle = k.scene.querySelector('[data-chair-slot="1"]');
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: bottle.id, actor: "guest"}}));
  assert.equal(cleanKitchen(k), 0);
  assert.equal(bottle.dataset.babyHolder, "guest");
});

test("a Milk Bottle in the microwave survives reload and a cancelled take without replacing another bottle", () => {
  const records = new Map();
  let k = withMicrowave(records);
  k.press([225, 25]);
  k.press([5, 5]);
  k.press([20, 40]);
  k.put([280, 55]);
  const milk = {id: "milk-bottle", slots: [], room: [{at: [10, 10]}], microwave: true};
  assert.deepEqual(k.record("milk-bottle"), milk);
  // A second item cannot replace the one inside.
  k.press([50, 40]);
  k.put([280, 55]);
  assert.equal(k.jar.getAttribute("display"), null);
  assert.deepEqual(k.record("milk-bottle"), milk);
  k = withMicrowave(records);
  assert.equal(k.shelves.querySelector('[data-stored="milk-bottle"]'), null);
  assert.equal(k.scene.querySelectorAll("[data-nipple-ball]").length, 1);
  k.press([225, 25]);
  k.press([280, 80]);
  trayPointer(k.held().querySelector("rect"), "pointercancel", [280, 80]);
  assert.equal(k.chamber.children.length, 1);
  assert.deepEqual(k.record("milk-bottle"), milk);
  k.press([5, 5]);
  k.press([280, 80]);
  k.put([20, 40]);
  assert.equal(k.chamber.children.length, 0);
  assert.deepEqual(k.record("milk-bottle"), {id: "milk-bottle", slots: [0], room: [{at: [10, 10]}]});
});

test("a jar starts steaming at 50, moves with the hand and cools only on draws below 20", () => {
  const k = withMicrowave(new Map(), true);
  const steam = item => {
    const frame = item.querySelector("[data-steam-frame]");
    return frame ? [frame.dataset.steamFrame, frame.getAttribute("x"), frame.getAttribute("y")] : null;
  };
  k.press([225, 25]);
  k.press([5, 5]);
  k.press([50, 40]);
  k.put([280, 55]);
  k.press([225, 25]);
  // The microwave calls RunAlways on the food before setting the heating delta on update 29.
  k.wait(78);
  assert.equal(steam(k.chamber), null);
  k.wait(1);
  assert.equal(k.now(), 2370);
  assert.deepEqual(steam(k.chamber), ["Start", "24", "8"]);
  k.wait(2);
  assert.deepEqual(steam(k.chamber), ["Loop", "22", "2"]);
  k.press([225, 25]);
  k.press([280, 80]);
  assert.equal(steam(k.chamber), null);
  assert.deepEqual(steam(k.held()), ["Loop", "5", "-8"]);
  k.clock.Math.random = () => 80 / 32768;
  k.wait(6);
  assert.deepEqual(steam(k.held()), ["Loop", "5", "-8"]);
  k.clock.Math.random = () => 76 / 32768;
  k.wait(3);
  // At 49 the loop finishes before Stop. The last two steam frames rise off the top of the jar.
  assert.deepEqual(steam(k.held()), ["Loop", "6", "-9"]);
  k.wait(1);
  assert.deepEqual(steam(k.held()), ["Stop", "6", "-8"]);
  k.wait(1);
  assert.deepEqual(steam(k.held()), ["Stop", "8", "-9"]);
  k.wait(1);
  assert.equal(steam(k.held()), null);
  k.wait(50);
  assert.equal(k.timers.length, 0);
});

test("restarting the microwave keeps one steam loop even after taking out and returning the hot food", () => {
  for (const take of [false, true]) {
    const k = withMicrowave(new Map(), true);
    const steam = () => k.chamber.querySelectorAll("[data-steam-frame]").map(frame =>
      [frame.dataset.steamFrame, frame.getAttribute("y")]);
    k.press([225, 25]);
    k.press([5, 5]);
    k.press([50, 40]);
    k.put([280, 55]);
    k.press([225, 25]);
    k.wait(113);
    // The jar reaches 84. Even cooling on every draw, it stays above 50 through the next 29 updates.
    assert.deepEqual(steam(), [["Loop", "2"]]);
    k.press([225, 25]);
    if (take) {
      k.press([280, 80]);
      assert.equal(k.held(), k.jar);
      k.put([280, 55]);
    }
    k.press([225, 25]);
    k.wait(28);
    assert.deepEqual(steam(), [["Loop", "2"]]);
    k.wait(1);
    assert.equal(k.sounds.at(-1)[0], "on");
    assert.deepEqual(steam(), [["Loop", "1"]]);
    k.wait(115);
    assert.equal(k.oven.dataset.mode, "off");
    assert.deepEqual(steam(), [["Loop", "2"]]);
    k.section.hidden = true;
    k.section.changed();
    assert.deepEqual(steam(), []);
    assert.equal(k.timers.length, 0);
  }
});

test("a hot bottle uses its turned rectangle, caps at 100 and loses steam on a shelf, in the chest or on travel", () => {
  for (const target of ["shelf", "chest", "room"]) {
    const k = withMicrowave(openFrog(), true, target === "chest");
    k.press([225, 25]);
    k.press([5, 5]);
    k.press([20, 40]);
    k.put([280, 55]);
    k.press([225, 25]);
    k.wait(165);
    k.press([225, 25]);
    k.press([280, 80]);
    const bottle = k.held();
    const steam = () => bottle.querySelector("[data-steam-frame]");
    bottle.dataset.drawRect = "-10,-15,20,18";
    k.wait(1);
    assert.equal(Number(steam().getAttribute("x")) + Number(steam().getAttribute("width")) / 2, 5);
    assert.ok(Number(steam().getAttribute("y")) < -15);
    if (target !== "room") {
      k.put(target === "shelf" ? [20, 70] : [300, 110]);
      if (target === "chest") assert.equal(bottle.dataset.chestSlot, "0");
      assert.equal(steam(), null);
      assert.equal(k.timers.length, 0);
    } else {
      // All cooling draws succeed. Even after a long heating the 51st degree lost ends the loop.
      const cooling = k.now();
      k.wait(49);
      assert.equal(steam().dataset.steamFrame, "Loop");
      k.wait(2);
      assert.equal(k.now() - cooling, 1530);
      assert.equal(steam().dataset.steamFrame, "Stop");
      k.section.hidden = true;
      k.section.changed();
      assert.equal(steam(), null);
      assert.equal(k.timers.length, 0);
    }
  }
});

test("a bottle can travel between the freezer and refrigerator and return to the freezer on cancel", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  function opened() {
    const k = kitchen(storage, true, null, true);
    k.press([5, 5]);
    k.press([130, 5]);
    const freezer = k.scene.querySelector('[data-freezer-shown="open"]');
    const hit = () => k.doc.getElementById(k.scene.dataset.heldToy).querySelector("rect");
    return {...k, freezer, hit};
  }
  let k = opened();
  k.press([20, 40]);
  trayPointer(k.hit(), "pointermove", [150, 40]);
  trayPointer(k.hit(), "pointerup", [150, 40], 30);
  assert.equal(k.shelves.querySelector('[data-stored="milk-bottle"]'), null);
  assert.equal(k.freezer.children[0].getAttribute("transform"), "translate(150 40)");
  assert.equal(k.freezer.children[0].querySelector('[data-away-frame="0"]').getAttribute("display"), null);
  k = opened();
  assert.equal(k.freezer.children[0].dataset.slot, "4");
  k.press([150, 40]);
  assert.equal(k.freezer.children.length, 0);
  trayPointer(k.hit(), "pointercancel", [150, 40]);
  assert.equal(k.freezer.children[0].dataset.slot, "4");
  k.press([150, 40]);
  trayPointer(k.hit(), "pointermove", [20, 70]);
  trayPointer(k.hit(), "pointerup", [20, 70], 30);
  assert.equal(k.freezer.children.length, 0);
  assert.equal(k.shelves.querySelector('[data-stored="milk-bottle"]').dataset.slot, "2");
});

test("a refrigerated bottle returns on cancel and shares empty shelf positions with food across a reload", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  function opened() {
    const k = kitchen(storage, true, null, true);
    k.press([5, 5]);
    const bottles = () => k.shelves.querySelectorAll('[data-stored="milk-bottle"]');
    return {...k, bottles, held: () => k.doc.getElementById(k.scene.dataset.heldToy)};
  }
  let k = opened();
  k.press([20, 40]);
  assert.equal(k.held().getAttribute("transform"), "translate(20 40)");
  assert.equal(k.bottles().length, 0);
  trayPointer(k.held().querySelector("rect"), "pointercancel", [20, 40]);
  assert.equal(k.bottles()[0].dataset.slot, "0");
  k.press([20, 40]);
  const hit = k.held().querySelector("rect");
  trayPointer(hit, "pointermove", [20, 70]);
  trayPointer(hit, "pointerup", [20, 70], 30);
  const lower = k.bottles()[0];
  assert.equal(lower.dataset.slot, "2");
  assert.equal(lower.getAttribute("transform"), "translate(20 70)");
  assert.equal(lower.querySelector('[data-away-frame="1"]').getAttribute("display"), "none");
  assert.equal(lower.querySelector('[data-away-frame="2"]').getAttribute("display"), null);
  // The jar takes the bottle's old slot. A reload must leave the bottle on the lower shelf.
  k.press([50, 40]);
  assert.equal(k.held(), k.jar);
  trayPointer(k.jarHit, "pointermove", [20, 40]);
  trayPointer(k.jarHit, "pointerup", [20, 40], 30);
  k = opened();
  assert.equal(k.bottles()[0].dataset.slot, "2");
  k.press([20, 40]);
  assert.equal(k.held(), k.jar);
  trayPointer(k.jarHit, "pointercancel", [20, 40]);
  // The room's bottle cannot replace the jar but fits into its old place. The other bottle stays put.
  const room = k.doc.getElementById("milk-bottle"), first = room.querySelector("rect");
  trayPointer(first, "pointerdown", [20, 40]);
  trayPointer(first, "pointerup", [20, 40]);
  assert.equal(k.bottles().length, 1);
  trayPointer(first, "pointerdown", [50, 40]);
  trayPointer(first, "pointerup", [50, 40]);
  assert.equal(k.doc.getElementById(room.id), null);
  assert.deepEqual(k.bottles().map(node => node.dataset.slot).sort(), ["1", "2"]);
  k = opened();
  assert.deepEqual(k.bottles().map(node => node.dataset.slot).sort(), ["1", "2"]);
  assert.equal(k.scene.querySelectorAll("[data-nipple-ball]").length, 0);
  // Both bottles can come back out. Their floor and tray locations survive without a new first-fill bottle.
  for (const [shelf, point] of [[[50, 40], [160, 135]], [[20, 70], [300, 100]]]) {
    k.press(shelf);
    const handle = k.held().querySelector("rect");
    trayPointer(handle, "pointermove", point);
    trayPointer(handle, "pointerup", point, 30);
  }
  k.settle();
  k = opened();
  assert.equal(k.bottles().length, 0);
  const bottles = k.scene.querySelectorAll("[data-nipple-ball]");
  assert.equal(bottles.length, 2);
  assert.equal(bottles[0].dataset.chairSlot, "0");
  assert.equal(bottles[0].getAttribute("transform"), "translate(160 120)");
  assert.equal(bottles[1].getAttribute("transform"), "translate(300 249)");
  trayPointer(bottles[1].querySelector("rect"), "pointerdown", [300, 249]);
  assert.equal(k.held(), bottles[1]);
});

function trayToy(k, kind, copy = false, [x, y] = [300, 300]) {
  // Centre the generated frames on the toy's grip. DroppedA is eight pixels taller.
  const suffix = kind === "toy-car" ? "SW" : kind === "medicine-bottle" ? "CapOn" : "A";
  const source = k.scene.dataset.room ?? "Kitchen";
  const toy = new FakeNode("g", {id: source.toLowerCase().replace(" ", "-") + "-" + kind, dataset: {toyKind: kind, room: source},
    attributes: {transform: `translate(${50 - x} ${30 - y})`}, children: [
      image({toyFrame: "Resting" + suffix}, [x - 10, y - 16, 20, 32]),
      image({toyFrame: "Grabbed" + suffix}, [x - 10, y - 16, 20, 32], "none"),
      image({toyFrame: "Dropped" + suffix}, [x - 15, y - 20, 30, 40], "none"),
    ]});
  if (kind === "cracker" || kind === "cookie") toy.dataset.edible = "100";
  return bindTrayToy(k, toy, copy);
}

function bindTrayToy(k, toy, copy = false) {
  toy.ownerDocument = k.doc;
  const room = k.spoon.ownerSVGElement;
  toy.ownerSVGElement = room;
  if (copy) {
    toy.id += "-closet-" + (copy === true ? 1 : copy);
    const {viewBox, getScreenCTM, createSVGPoint} = room;
    toy.ownerSVGElement = Object.assign(new FakeNode("svg", {attributes: {class: "movable-toy"}}),
                                        {viewBox, getScreenCTM, createSVGPoint});
    k.scene.append(toy.ownerSVGElement);
  }
  toy.ownerSVGElement.append(toy);
  bindNurseryToy(toy, k.clock);
  return toy;
}

// Carry a toy between the bathtub, the Kitchen tray and the Nursery crib.
function travellingTrayToy(kind, storage, fromKitchen = true) {
  return withTravellingToy(kitchen(storage, true), kind, fromKitchen);
}

function withTravellingToy(k, kind, fromKitchen) {
  k.scene.dataset.room = "Kitchen";
  const bath = new FakeNode("div", {attributes: {class: "scene"},
    dataset: {room: "Clothes Closet", bathtubRect: "100,100,338,210"},
    children: [new FakeNode("use", {dataset: {roomFloors: "250,250,250", floorCell: "200"}})]});
  const nursery = new FakeNode("div", {attributes: {class: "scene"},
    dataset: {room: "Nursery", cribDrop: "100,40,350,280"},
    children: [new FakeNode("use", {dataset: {roomFloors: "250,250,250", floorCell: "200"}})]});
  const sections = [k.scene, bath, nursery].map(scene => {
    const section = new FakeNode("section", {dataset: {room: scene.dataset.room}});
    section.append(scene);
    k.doc.append(section);
    return section;
  });
  const query = k.doc.querySelectorAll.bind(k.doc);
  k.doc.querySelectorAll = selector => selector === "section.house-room" ? sections : query(selector);
  k.doc.append(new FakeNode("svg", {id: "babyz-chest"}));
  k.doc.append(new FakeNode("g", {id: "chest-picture-" + kind}));
  k.doc.addEventListener("babyz-chest-drop", ({detail}) => {
    if (detail.point[0] === 60 && detail.point[1] === 60) detail.slot = 0;
  });
  const toy = trayToy({...k, scene: fromKitchen ? k.scene : bath}, kind, true, kind === "blue-pillow" ? [128, 90] : undefined);
  const grip = kind === "towel" ? 50 : 0;
  function transfer(scene, x, y) {
    trayPointer(toy, "pointerdown", [60, 60 + grip]);
    trayPointer(toy, "pointerup", [60, 60 + grip], 30);
    assert.equal(toy.dataset.chestSlot, "0", kind);
    const detail = {scene, pointer: {clientX: x, clientY: y + grip, pointerId: 1, timeStamp: 60}};
    toy.dispatchEvent(new CustomEvent("babyz-chest-take", {detail}));
    assert.equal(detail.taken, true);
    assert.equal(toy.closest(".scene"), scene);
  }
  return {...k, bath, nursery, toy, transfer};
}

test("a toy travels by chest into the crib, stays behind the bars after a reload and goes back to the tray", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  let k = travellingTrayToy("ducky", storage);
  k.transfer(k.nursery, 100, 40);
  trayPointer(k.toy, "pointerup", [100, 40], 90);
  // The dropped frame and the narrower resting frame both clear the left side by ten.
  assert.equal(k.toy.dataset.cribX, "125");
  assert.equal(k.toy.getAttribute("transform"), "translate(-175 -130)");
  k.tick();
  assert.equal(k.toy.getAttribute("transform"), "translate(-175 -126)");
  k.close();
  k = travellingTrayToy("ducky", storage);
  assert.equal(k.toy.closest(".scene"), k.nursery);
  assert.equal(k.toy.dataset.cribX, "125");
  assert.equal(k.toy.getAttribute("transform"), "translate(-175 -126)");
  trayPointer(k.toy, "pointerdown", [125, 174]);
  assert.equal(k.toy.dataset.cribX, undefined);
  trayPointer(k.toy, "pointercancel", [110, 260]);
  assert.equal(k.toy.dataset.cribX, "125");
  assert.equal(k.toy.getAttribute("transform"), "translate(-175 -126)");
  k.transfer(k.scene, 200, 145);
  trayPointer(k.toy, "pointerup", [200, 145], 90);
  assert.equal(k.toy.dataset.cribX, undefined);
  assert.equal(k.toy.dataset.chairSlot, "1");
});

test("the crib has ten places, checks the held centre in a half-open box and refuses a pillow", () => {
  for (const [kind, x, y, count, expected] of [
    ["ducky", 349, 279, 9, "325"], ["ducky", 150, 135, 10], ["ducky", 350, 150, 0],
    ["ducky", 180, 280, 0], ["ducky", 99, 100, 0], ["ducky", 150, 39, 0], ["blue-pillow", 200, 160, 0],
  ]) {
    const k = travellingTrayToy(kind);
    for (let i = 0; i < count; i++) k.nursery.append(new FakeNode("g", {dataset: {cribX: String(130 + i)}}));
    k.transfer(k.nursery, x, y);
    trayPointer(k.toy, "pointerup", [x, y], 90);
    assert.equal(k.toy.dataset.cribX, expected, `${kind} at ${x},${y} with ${count} others`);
    assert.equal(k.toy.dataset.chairSlot, undefined);
  }
});

test("the Kitchen Rag scrubs only the top half of a baby in the bath and neither cleaning toy floats", () => {
  for (const kind of ["rag", "sponge"]) {
    const k = travellingTrayToy(kind);
    let wipes = 0;
    k.scene.addEventListener("babyz-" + kind + "-scrub", () => wipes++);
    k.bath.addEventListener("babyz-draw-order", ({detail}) => {
      detail.babies = new Map([[{}, {rect: [130, 70, 200, 170], bathtub: true}]]);
    });
    k.transfer(k.bath, 165, 145);
    k.tick();
    assert.equal(wipes, 0);
    trayPointer(k.toy, "pointermove", [165, 100], 90);
    k.tick();
    assert.equal(wipes, kind === "rag" ? 1 : 0);
    // The left tub place overlaps the Kitchen tray in this fixture. Neither may take the toy.
    trayPointer(k.toy, "pointerup", [165, 100], 120);
    assert.equal(k.toy.dataset.tubSlot, undefined);
    assert.equal(k.toy.dataset.chairSlot, undefined);
    k.settle();
    assert.equal(k.toy.closest(".scene"), k.bath);
    k.transfer(k.scene, 160, 140);
    trayPointer(k.toy, "pointerup", [160, 140], 90);
    assert.equal(k.toy.dataset.chairSlot, "0");
  }
});

test("a Rag or Towel from the Clothes Closet keeps its Kitchen tray place on reload", () => {
  for (const kind of ["rag", "towel"]) {
    const records = new Map();
    const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
    const k = travellingTrayToy(kind, storage, false);
    k.transfer(k.scene, 160, 140);
    trayPointer(k.toy, "pointerup", [160, kind === "towel" ? 190 : 140], 90);
    assert.equal(k.toy.dataset.chairSlot, "0");
    k.tick();
    let taps = 0;
    k.bath.addEventListener("babyz-" + kind + "-drop", () => taps++);
    k.toy.dispatchEvent(new Event("babyz-chair-tap"));
    assert.equal(taps, 1, kind);
    k.close();
    const saved = JSON.parse(records.get("babyz:Clothes Closet:toy:" + k.toy.id));
    assert.equal(saved.destination, "Kitchen");
    assert.equal(saved.tray, 0);
    const next = travellingTrayToy(kind, storage, false);
    assert.equal(next.toy.closest(".scene"), next.scene);
    assert.equal(next.toy.dataset.chairSlot, "0");
    trayPointer(next.toy, "pointerdown", [160, 140]);
    assert.equal(next.toy.dataset.chairSlot, undefined);
    trayPointer(next.toy, "pointercancel", [160, 140]);
    assert.equal(next.toy.dataset.chairSlot, "0");
  }
});

test("a Rubber Ducky travels to the tray, frees its place for a jar and keeps the baby's return on reload", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const k = travellingTrayToy("ducky", storage, false);
  k.transfer(k.scene, 200, 145);
  trayPointer(k.toy, "pointerup", [200, 145], 90);
  assert.equal(k.toy.dataset.chairSlot, "1");
  k.tick();
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: k.toy.id}}));
  assert.equal(k.toy.dataset.chairSlot, undefined);
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  assert.equal(k.jar.dataset.chairSlot, "1");
  k.toy.setAttribute("transform", "translate(-140 -270)");
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail: {toy: k.toy.id, tray: true}}));
  assert.equal(k.toy.dataset.chairSlot, "0");
  assert.equal(k.toy.getAttribute("transform"), "translate(-140 -176)");
  k.close();
  const next = travellingTrayToy("ducky", storage, false);
  assert.equal(next.toy.closest(".scene"), next.scene);
  assert.equal(next.toy.dataset.chairSlot, "0");
  next.transfer(next.bath, 60, 120);
  trayPointer(next.toy, "pointerup", [60, 120], 90);
  assert.equal(next.toy.dataset.chairSlot, undefined);
  assert.equal(next.toy.closest(".scene"), next.bath);
});

test("a travelling toy returns to its tray when the moved high chair resets on a solo reload", () => {
  const storage = memoryStorage();
  const k = withTravellingToy(kitchen(storage, "moving"), "ducky", false);
  k.doc.dispatchEvent(new Event("babyz-bind-playmate"));
  const hit = k.doc.getElementById("second-chair-body").querySelector("[data-chair-grab]");
  trayPointer(hit, "pointerdown", [355, 80]);
  trayPointer(hit, "pointermove", [475, 110], 30);
  trayPointer(hit, "pointerup", [475, 110], 60);
  k.settle();
  const [left, , , bottom] = k.scene.dataset.secondChairTray.split(",").map(Number);
  const point = [left + 20, bottom - 10];
  k.transfer(k.scene, ...point);
  trayPointer(k.toy, "pointerup", point, 90);
  k.settle();
  assert.equal(k.toy.dataset.chairSlot, "3");
  assert.equal(k.toy.getAttribute("transform"), `translate(140 ${point[1] - 316})`);
  k.close();

  for (const order of ["toys-first", 2]) {
    const next = withTravellingToy(kitchen(storage, order), "ducky", false);
    if (order === "toys-first") bindKitchenFridge(next.doc, next.clock);
    assert.equal(next.toy.closest(".scene"), next.scene);
    assert.equal(next.doc.getElementById("second-chair").getAttribute("display"), null);
    assert.equal(next.toy.dataset.chairSlot, "3");
    assert.equal(next.toy.getAttribute("transform"), "translate(20 -166)");
  }
});

test("a duplicate or invalid tray claim leaves the toy at its saved floor position", () => {
  for (const tray of [0, 6]) {
    const storage = memoryStorage([["babyz:Kitchen:toy:kitchen-cracker", JSON.stringify({rect: [40, 218, 60, 250], tray})]]);
    const k = kitchen(storage, "toys-first");
    k.scene.append(new FakeNode("g", {dataset: {chairSlot: "0"}}));
    const toy = trayToy(k, "cracker");
    bindKitchenFridge(k.doc, k.clock);
    assert.equal(toy.dataset.chairSlot, undefined);
    assert.equal(toy.getAttribute("transform"), "translate(-250 -66)");
  }
});

test("the reversed tray holds play toys through their drop animation and a cancelled pickup", () => {
  for (const kind of ["star-ball", "duo-ball", "beach-ball", "blue-brush", "dogz-plush", "catz-plush",
                      "stuffed-man", "firetruck", "train", "plane", "watering-can", "blue-pillow"]) {
    const k = kitchen(undefined, 2);
    k.doc.dispatchEvent(new Event("babyz-bind-playmate"));
    const grip = ["train", "plane"].includes(kind) ? [300, 300] : [128, 90];
    const toy = trayToy(k, kind, true, grip);
    trayPointer(toy, "pointerdown", [50, 30]);
    trayPointer(toy, "pointermove", [320, 150]);
    trayPointer(toy, "pointerup", [320, 150], 30);
    if (kind === "watering-can" || kind === "blue-pillow") {
      assert.equal(toy.dataset.chairSlot, undefined, kind);
      continue;
    }
    assert.equal(toy.dataset.chairSlot, "3", kind);
    const x = 320 - grip[0], y = 150 - grip[1];
    assert.equal(toy.getAttribute("transform"), `translate(${x} ${y - 20})`, kind);
    k.tick();
    const atRest = `translate(${x} ${y - 16})`;
    assert.equal(toy.getAttribute("transform"), atRest, kind);
    trayPointer(toy, "pointerdown", [320, 140]);
    assert.equal(toy.dataset.chairSlot, undefined, kind);
    trayPointer(toy, "pointercancel", [320, 140]);
    assert.equal(toy.dataset.chairSlot, "3", kind);
    assert.equal(toy.getAttribute("transform"), atRest, kind);
  }
});

test("the Rattle stays centred on its tray place through its changing roll", () => {
  const k = kitchen(undefined, true);
  const turns = Array.from({length: 256}, (_, i) => {
    const roll = i - 128, half = roll === -64 ? 10 : 16;
    const frame = image({toyFrame: "Turn"}, [-10, -half, 20, 2 * half], roll === -64 ? undefined : "none");
    frame.setAttribute("data-roll", roll);
    frame.setAttribute("data-hold", "0,0");
    return frame;
  });
  const toy = new FakeNode("g", {id: "kitchen-rattle", dataset: {toyKind: "rattle"},
    attributes: {transform: "translate(40 50)"}, children: turns});
  bindTrayToy(k, toy);
  trayPointer(toy, "pointerdown", [200, 145]);
  k.tick();
  k.tick();
  trayPointer(toy, "pointerup", [200, 145], 90);
  assert.equal(toy.dataset.chairSlot, "1");
  assert.equal(toy.getAttribute("transform"), "translate(200 129)");
  for (let i = 0; i < 30; i++) k.tick();
  assert.equal(toy.getAttribute("transform"), "translate(200 135)");
});

function toyBear(k, large) {
  const data = new FakeNode("script", {id: "movable-dolls"});
  data.textContent = "{}";
  k.doc.append(data);
  bindDolls(k.doc, (_, model, {action}) => {
    const half = action === 3 ? 8 : 12;
    const frame = image({toyFrame: "Pose"}, [-10, -half, 20, 2 * half]);
    frame.setAttribute("data-hold", "0,0");
    frame.setAttribute("data-action", action);
    return {frame, count: 2};
  });
  const kind = large ? "big-teddy-bear" : "panda-bear";
  const toy = new FakeNode("g", {id: (k.scene.dataset.room ?? "Kitchen").toLowerCase() + "-" + kind, dataset: {toyKind: kind, doll: large ? "Big Teddy Bear" : "Panda Bear"},
    attributes: {transform: "translate(40 50)"}});
  return bindTrayToy(k, toy);
}

test("the crib holds a Panda Bear lower than other toys and leaves Big Teddy Bear outside", () => {
  for (const large of [false, true]) {
    const k = kitchen();
    Object.assign(k.scene.dataset, {room: "Nursery", cribDrop: "100,40,350,280"});
    const toy = toyBear(k, large);
    trayPointer(toy, "pointerdown", [200, 145]);
    trayPointer(toy, "pointerup", [200, 145], 90);
    if (large) {
      assert.equal(toy.dataset.cribX, undefined);
      continue;
    }
    for (let i = 0; i < 40 && k.timers.length; i++) k.tick();
    assert.equal(toy.dataset.cribX, "200");
    assert.equal(toy.firstElementChild.getAttribute("data-action"), "3");
    assert.equal(toy.getAttribute("transform"), "translate(200 207)");
    const detail = {actor: "floor", toy: toy.id};
    k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
    assert.equal(detail.accepted, false);
    const cleanup = {scene: k.scene, count: 0};
    toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail: cleanup}));
    assert.equal(cleanup.count, 0);
    assert.equal(toy.dataset.cribX, "200");
  }
});

test("the baby returns a Panda Bear to a seated pose on the tray and Big Teddy Bear stays off it", () => {
  for (const large of [false, true]) {
    const k = kitchen(undefined, true);
    const toy = toyBear(k, large);
    trayPointer(toy, "pointerdown", [200, 145]);
    trayPointer(toy, "pointerup", [200, 145], 90);
    if (large) {
      assert.equal(toy.dataset.chairSlot, undefined);
      continue;
    }
    function settlePose() {
      for (let i = 0; i < 40 && k.timers.length; i++) k.tick();
      assert.equal(k.timers.length, 0);
    }
    settlePose();
    assert.equal(toy.dataset.chairSlot, "1");
    assert.equal(toy.getAttribute("transform"), "translate(200 137)");
    k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: toy.id}}));
    settlePose();
    assert.equal(toy.firstElementChild.getAttribute("data-action"), "16");
    k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail: {toy: toy.id, tray: true}}));
    settlePose();
    assert.equal(toy.firstElementChild.getAttribute("data-action"), "3");
    assert.equal(toy.getAttribute("transform"), "translate(200 137)");
    assert.equal(toy.dataset.chairSlot, "1");
  }
});

test("a Red Toy Car on the tray stays parked through steering and a seated pickup", () => {
  const k = kitchen(undefined, true);
  bindToyCars(k.doc);
  const toy = trayToy(k, "toy-car", true, [128, 90]);
  trayPointer(toy, "pointerdown", [200, 145]);
  trayPointer(toy, "pointerup", [200, 145], 30);
  assert.equal(toy.dataset.chairSlot, "1");
  const key = Object.assign(new Event("keydown", {cancelable: true}), {key: "ArrowUp"});
  k.doc.dispatchEvent(key);
  assert.equal(key.defaultPrevented, false);
  for (let i = 0; i < 20; i++) k.tick();
  assert.equal(toy.getAttribute("transform"), "translate(72 39)");
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: toy.id}}));
  toy.setAttribute("transform", "translate(32 10)");
  for (let i = 0; i < 20; i++) k.tick();
  assert.equal(toy.getAttribute("transform"), "translate(32 10)");
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail: {toy: toy.id, tray: true}}));
  assert.equal(toy.dataset.chairSlot, "0");
  assert.equal(toy.getAttribute("transform"), "translate(32 34)");
  trayPointer(toy, "pointerdown", [160, 120]);
  const drive = Object.assign(new Event("keydown", {cancelable: true}), {key: "ArrowUp"});
  k.doc.dispatchEvent(drive);
  assert.equal(drive.defaultPrevented, true);
});

test("a tray place holds a treat, box or cleaning toy through its drop, a tap and a cancelled pickup", () => {
  for (const kind of ["cracker", "cookie", "cracker-box", "cookie-jar", "sponge", "rag"]) {
    const k = kitchen(undefined, true), toy = trayToy(k, kind);
    let drops = 0;
    toy.addEventListener("babyz-" + kind + "-drop", () => drops++);
    // The cookie's hold point is (315, 308). All six draw points land on (160, 140).
    const point = kind === "cookie" ? [175, 148] : [160, 140];
    trayPointer(toy, "pointerdown", [50, 44]);
    trayPointer(toy, "pointermove", point);
    trayPointer(toy, "pointerup", point, 30);
    assert.equal(toy.dataset.chairSlot, "0", kind);
    assert.equal(toy.getAttribute("transform"), "translate(-140 -180)", kind);
    k.tick();
    assert.equal(toy.getAttribute("transform"), "translate(-140 -176)", kind);
    toy.dispatchEvent(new Event("babyz-chair-tap"));
    assert.equal(drops, 2, kind);
    // The Rag plays only its sound. The other five start DroppedA again.
    assert.equal(toy.getAttribute("transform"), kind === "rag" ? "translate(-140 -176)" : "translate(-140 -180)", kind);
    k.tick();
    trayPointer(toy, "pointerdown", [160, 139]);
    assert.equal(toy.dataset.chairSlot, undefined, kind);
    trayPointer(toy, "pointercancel", [160, 139]);
    assert.equal(toy.dataset.chairSlot, "0", kind);
    assert.equal(toy.getAttribute("transform"), "translate(-140 -176)", kind);
    assert.equal(k.timers.length, 0, kind);
  }
});

test("a seated pickup frees its tray place and action 450 returns the toy directly to the nearest place", () => {
  const k = kitchen(undefined, true), toy = trayToy(k, "cracker");
  trayPointer(toy, "pointerdown", [50, 44]);
  trayPointer(toy, "pointermove", [200, 145]);
  trayPointer(toy, "pointerup", [200, 145], 30);
  k.tick();
  assert.equal(toy.dataset.chairSlot, "1");
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: toy.id}}));
  assert.equal(toy.dataset.chairSlot, undefined);
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  assert.equal(k.jar.dataset.chairSlot, "1");
  // The hand is above the player's drop rectangle when the baby puts the cracker back.
  toy.setAttribute("transform", "translate(-140 -270)");
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail: {toy: toy.id, tray: true}}));
  assert.equal(toy.dataset.chairSlot, "0");
  assert.equal(toy.getAttribute("transform"), "translate(-140 -176)");
  assert.equal(k.timers.length, 0);
});

test("a cracker keeps its tray place on reload and a release elsewhere frees it for a food jar", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  let k = kitchen(storage, true), toy = trayToy(k, "cracker");
  trayPointer(toy, "pointerdown", [50, 44]);
  trayPointer(toy, "pointermove", [200, 145]);
  trayPointer(toy, "pointerup", [200, 145], 30);
  k = kitchen(storage, true);
  toy = trayToy(k, "cracker");
  assert.equal(toy.dataset.chairSlot, "1");
  assert.equal(toy.getAttribute("transform"), "translate(-100 -171)");
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  assert.equal(k.jar.dataset.chairSlot, undefined);
  trayPointer(toy, "pointerdown", [200, 130]);
  trayPointer(toy, "pointerup", [350, 175]);
  assert.equal(toy.dataset.chairSlot, undefined);
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  assert.equal(k.jar.dataset.chairSlot, "1");
});

test("an empty high chair uses the pickup and drop groups, clips, falls and can be picked up again", () => {
  const k = kitchen(undefined, "moving");
  const group = k.doc.getElementById("chair-body"), hit = group.querySelector("[data-chair-grab]");
  const pose = () => group.querySelectorAll("[data-chair-pose]").find(node => !node.getAttribute("display")).dataset.chairPose;
  const sounds = [];
  for (const type of ["pickup", "drop-sound"]) k.doc.addEventListener("babyz-chair-" + type, () => sounds.push(type));
  trayPointer(hit, "pointerdown", [210, 80]);
  assert.equal(k.scene.dataset.heldToy, "chair-body");
  assert.equal(pose(), "GrabbedA");
  assert.equal(group.querySelector("use").getAttribute("display"), "none");
  trayPointer(hit, "pointermove", [-20, -50], 30);
  assert.equal(k.scene.dataset.chairRect, "0,0,160,180");
  assert.deepEqual(group.rect, [0, 0, 160, 180]);
  trayPointer(hit, "pointercancel", [0, 0]);
  assert.equal(k.scene.dataset.chairRect, "130,80,290,260");
  assert.equal(pose(), "RestingA");
  trayPointer(hit, "pointerdown", [210, 80]);
  trayPointer(hit, "pointermove", [110, 10], 30);
  trayPointer(hit, "pointerup", [110, 10], 60);
  assert.equal(pose(), "DroppedA");
  assert.equal(k.scene.dataset.heldToy, undefined);
  k.tick();
  assert.equal(pose(), "RestingA");
  assert.equal(group.querySelector("use").getAttribute("display"), null);
  assert.ok(Number(k.scene.dataset.chairSit.split(",")[1]) < 120);
  k.settle();
  assert.ok(Number(k.scene.dataset.chairRect.split(",")[3]) >= 250);
  trayPointer(hit, "pointerdown", [110, 80], 500);
  trayPointer(hit, "pointerup", [410, 80], 510);
  assert.deepEqual(sounds, ["pickup", "pickup", "drop-sound", "pickup"]);
});

test("throwing an empty high chair across a 30 ms boundary carries it into the upper world boundary before landing", () => {
  const k = kitchen(undefined, "moving");
  const hit = k.doc.getElementById("chair-body").querySelector("[data-chair-grab]");
  trayPointer(hit, "pointerdown", [210, 160], 29);
  trayPointer(hit, "pointermove", [210, 10], 31);
  trayPointer(hit, "pointerup", [210, 10], 32);
  k.tick();
  const [, airborneTop] = k.scene.dataset.chairRect.split(",").map(Number);
  assert.ok(airborneTop < 0, `expected thrown high chair to rise above y = 0, got ${airborneTop}`);
  k.settle();
  const [left, top, right, bottom] = k.scene.dataset.chairRect.split(",").map(Number);
  assert.ok(left >= 0 && top >= 0 && right <= 400 && bottom >= 250 && bottom <= 300);
});

test("a tray toy keeps the hand and losing capture while regrabbing a chair resumes its fall", () => {
  const k = kitchen(undefined, "moving");
  const hit = k.doc.getElementById("chair-body").querySelector("[data-chair-grab]");
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  k.settle();
  assert.equal(k.jar.dataset.chairSlot, "1");
  k.pressJar([200, 145]);
  trayPointer(hit, "pointerdown", [210, 80]);
  assert.equal(k.scene.dataset.heldToy, k.jar.id);
  k.releaseJar([200, 145]);
  k.settle();
  trayPointer(hit, "pointerdown", [210, 80]);
  trayPointer(hit, "pointermove", [310, 10], 30);
  trayPointer(hit, "pointerup", [310, 10], 60);
  k.tick();
  const before = k.scene.dataset.chairRect, jar = k.jar.getAttribute("transform");
  trayPointer(hit, "pointerdown", [310, 20], 90);
  trayPointer(hit, "pointermove", [510, 60], 120);
  assert.notEqual(k.jar.getAttribute("transform"), jar);
  trayPointer(hit, "lostpointercapture", [510, 60], 150);
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.scene.dataset.chairRect, before);
  assert.equal(k.jar.getAttribute("transform"), jar);
  k.settle();
  assert.ok(Number(k.scene.dataset.chairRect.split(",")[3]) >= 250);
  assert.equal(k.jar.dataset.chairSlot, "1");
});

test("moving the reversed chair carries its tapping tray and changes only its three drop targets", () => {
  const k = kitchen(undefined, "moving");
  k.doc.dispatchEvent(new Event("babyz-bind-playmate"));
  const group = k.doc.getElementById("second-chair-body"), hit = group.querySelector("[data-chair-grab]");
  const bottle = k.doc.getElementById("milk-bottle"), bottleHit = bottle.querySelector("rect");
  trayPointer(bottleHit, "pointerdown", [320, 145]);
  trayPointer(bottleHit, "pointerup", [320, 145]);
  k.settle();
  assert.equal(bottle.dataset.chairSlot, "3");
  k.doc.dispatchEvent(new CustomEvent("babyz-chair-tray", {detail: {chair: 1}}));
  trayPointer(hit, "pointerdown", [355, 80]);
  trayPointer(hit, "pointermove", [475, 110], 30);
  assert.equal(group.querySelector('[data-chair-pose="RestingA"]').getAttribute("display"), null);
  assert.equal(k.scene.dataset.secondChairSit, "475,150");
  assert.equal(k.scene.dataset.secondChairTray, "420,130,560,190");
  assert.equal(k.scene.dataset.chairSit, "210,120");
  assert.equal(k.scene.dataset.chairTray, "100,100,290,160");
  assert.equal(k.doc.getElementById("second-chair-tray-frames").getAttribute("transform"), "translate(120 30)");
  assert.equal(bottle.getAttribute("transform"), "translate(440 160)");
  assert.equal(bottle.style.translate, "1px 1px");
  trayPointer(hit, "pointerup", [475, 110], 60);
  k.settle();
  assert.equal(bottle.style.translate, "");
  assert.equal(bottle.getAttribute("transform"), "translate(440 160)");
  k.pressJar([480, 175]);
  k.releaseJar([480, 175]);
  k.settle();
  assert.equal(k.jar.dataset.chairSlot, "4");
  trayPointer(bottleHit, "pointerdown", [440, 160]);
  trayPointer(bottleHit, "pointermove", [320, 145], 30);
  trayPointer(bottleHit, "pointerup", [320, 145], 60);
  assert.equal(bottle.dataset.chairSlot, undefined);
});

test("only a visible second chair catches a slow release and the trays tap independently", () => {
  const k = kitchen(undefined, 2), second = k.doc.getElementById("second-chair");
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  const shown = key => Array.from(k.scene.querySelectorAll("image"))
    .find(node => key in node.dataset && node.getAttribute("display") === null).dataset[key];
  const frames = () => [shown("chairFrame"), shown("secondChairFrame")];
  const drop = () => {
    trayPointer(hit, "pointerdown", [320, 145]);
    trayPointer(hit, "pointerup", [320, 145]);
    k.settle();
  };
  drop();
  assert.equal(second.getAttribute("display"), "none");
  assert.equal(bottle.dataset.chairSlot, undefined);
  k.doc.dispatchEvent(new Event("babyz-bind-playmate"));
  assert.equal(second.getAttribute("display"), null);
  drop();
  assert.equal(bottle.dataset.chairSlot, "3");
  assert.equal(bottle.getAttribute("transform"), "translate(320 130)");
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  k.settle();
  assert.equal(k.jar.dataset.chairSlot, "1");
  k.doc.dispatchEvent(new CustomEvent("babyz-chair-tray", {detail: {chair: 1}}));
  assert.deepEqual(frames(), ["11", "0"]);
  assert.equal(bottle.style.translate, "1px 1px");
  assert.ok(!k.jar.style.translate);
  k.tick();
  k.doc.dispatchEvent(new Event("babyz-chair-tray"));
  assert.deepEqual(frames(), ["0", "1"]);
  assert.equal(k.jar.style.translate, "1px 1px");
  assert.equal(bottle.style.translate, "2px 2px");
  k.settle();
  assert.deepEqual(frames(), ["11", "11"]);
  assert.equal(bottle.style.translate, "");
  assert.equal(k.jar.style.translate, "");
});

test("the second tray restores its own utensils and food while solo and keeps each seated return local", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const layout = [{id: "milk-bottle", slots: [], room: [{tray: 0}, {tray: 3}]},
                  {id: "spoon", room: [{tray: 4}, {tray: 6}]}, {id: "banana-food-jar", tray: 5}];
  for (const placement of [layout, null]) {
    const k = kitchen(storage, 2, null, true, null, placement);
    const at = slot => k.scene.querySelector('[data-chair-slot="' + slot + '"]');
    assert.equal(k.doc.getElementById("second-chair").getAttribute("display"), null);
    assert.equal(at(0).getAttribute("transform"), "translate(160 120)");
    assert.equal(at(3).getAttribute("transform"), "translate(320 130)");
    assert.equal(at(4).getAttribute("transform"), "translate(360 125)");
    assert.equal(at(5), k.jar);
    assert.equal(k.jar.getAttribute("transform"), "translate(390 110)");
    assert.equal(at(6), null);
    const spoon = at(4);
    const act = type => k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-" + type,
      {detail: {toy: spoon.id, actor: "playmate1-", tray: true, chair: 1}}));
    act("hold");
    assert.equal(at(4), null);
    spoon.setAttribute("transform", "translate(360 40)");
    act("drop");
    assert.equal(at(4), spoon);
    assert.equal(at(2), null);
    assert.equal(spoon.getAttribute("transform"), "translate(360 125)");
    assert.ok(records.has("babyz:Kitchen:foods"));
  }
  const small = kitchen(storage, true, null, true);
  assert.deepEqual(small.scene.querySelectorAll("[data-chair-slot]").map(node => node.dataset.chairSlot), ["0"]);
  // A smaller Kitchen has no second chair. Keep all three objects within reach on the floor.
  assert.deepEqual(small.scene.querySelectorAll("[data-nipple-ball]").map(placeOf), [[160, 120], [150, 280]]);
  assert.deepEqual(small.scene.querySelectorAll("[data-mouth-ball]").map(placeOf), [[300, 280]]);
  assert.deepEqual(placeOf(small.jar), [440, 270]);
  small.scene.dispatchEvent(new Event("babyz-spoon-placed"));
  const again = kitchen(storage, 2, null, true);
  assert.equal(again.doc.getElementById("second-chair").getAttribute("display"), "none");
  assert.deepEqual(again.scene.querySelectorAll("[data-nipple-ball]").map(placeOf), [[160, 120], [150, 280]]);
  assert.deepEqual(again.scene.querySelectorAll("[data-mouth-ball]").map(placeOf), [[300, 280]]);
  assert.deepEqual(placeOf(again.jar), [440, 270]);
});

test("a treat alone keeps the reversed tray after a seated return and solo reload", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  let k = kitchen(storage, 2), toy = trayToy(k, "cracker");
  k.doc.dispatchEvent(new Event("babyz-bind-playmate"));
  trayPointer(toy, "pointerdown", [50, 44]);
  trayPointer(toy, "pointermove", [320, 150]);
  trayPointer(toy, "pointerup", [320, 150], 30);
  assert.equal(toy.dataset.chairSlot, "3");
  k.tick();
  const detail = {toy: toy.id, actor: "playmate1-", tray: true, chair: 1};
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
  toy.setAttribute("transform", "translate(60 -270)");
  k.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail}));
  assert.equal(toy.dataset.chairSlot, "4");
  k = kitchen(storage, 2);
  toy = trayToy(k, "cracker");
  assert.equal(k.doc.getElementById("second-chair").getAttribute("display"), null);
  assert.equal(toy.dataset.chairSlot, "4");
  assert.equal(toy.getAttribute("transform"), "translate(60 -171)");
  const small = trayToy(kitchen(storage, true), "cracker");
  assert.equal(small.dataset.chairSlot, undefined);
  assert.equal(small.getAttribute("transform"), "translate(0 -16)");
});

test("a tray tap moves occupied places for twelve frames, restarts on another tap and leaves the hand free", () => {
  const k = kitchen(undefined, true);
  const shown = () => k.scene.querySelectorAll("[data-chair-frame]")
    .filter(frame => frame.getAttribute("display") === null).map(frame => Number(frame.dataset.chairFrame));
  const tap = () => k.doc.dispatchEvent(new Event("babyz-chair-tray"));
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  trayPointer(hit, "pointerdown", [160, 135]);
  trayPointer(hit, "pointerup", [160, 135]);
  // First frame, move right and up. At exactly 50 the next frame holds that offset.
  const words = [0, 0, 396, 200];
  k.clock.Math = {random: () => (words.shift() ?? 0) / 32768};
  assert.deepEqual(shown(), [11]);
  tap();
  assert.deepEqual(shown(), [0]);
  assert.equal(bottle.style.translate, "1px -1px");
  k.tick();
  assert.equal(bottle.style.translate, "1px -1px");
  for (let i = 2; i <= 6; i++) k.tick();
  assert.deepEqual(shown(), [6]);
  assert.equal(bottle.style.translate, "3px 3px");
  tap();
  assert.deepEqual(shown(), [0]);
  assert.equal(k.timers.length, 1);
  trayPointer(hit, "pointerdown", [160, 135]);
  assert.equal(bottle.style.translate, "");
  k.tick();
  assert.equal(bottle.style.translate, "");
  trayPointer(hit, "pointercancel", [160, 135]);
  for (let i = 2; i < 12; i++) {
    k.tick();
    assert.deepEqual(shown(), [i]);
    assert.equal(bottle.style.translate, "3px 3px");
  }
  k.tick();
  assert.deepEqual(shown(), [11]);
  assert.equal(bottle.style.translate, "");
  assert.equal(bottle.getAttribute("transform"), "translate(160 120)");
  assert.equal(k.timers.length, 0);
});

test("a gentle release takes the nearest tray place, with rounded ties going to the middle", () => {
  const k = kitchen(undefined, true);
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  // Draw point (180, 142) is slightly closer to the left. Both distances round to 20.
  trayPointer(hit, "pointerdown", [180, 137]);
  trayPointer(hit, "pointerup", [180, 137]);
  assert.equal(bottle.dataset.chairSlot, "1");
  assert.equal(bottle.getAttribute("transform"), "translate(200 125)");
  let drops = 0;
  bottle.addEventListener("babyz-milk-bottle-drop", () => drops++);
  bottle.dispatchEvent(new Event("babyz-chair-tap"));
  assert.equal(drops, 1);
  // A busy nearest place lets a jar fall to the floor even with two other places available.
  k.pressJar([200, 145]);
  k.releaseJar([200, 145]);
  assert.equal(k.jar.dataset.chairSlot, undefined);
  k.settle();
  assert.equal(k.jar.getAttribute("transform"), "translate(188 234)");
  k.pressJar([160, 140]);
  k.releaseJar([160, 140]);
  assert.equal(k.jar.dataset.chairSlot, "0");
  assert.equal(k.jar.getAttribute("transform"), "translate(150 110)");
  k.press([520, 110]);
  k.press([425, 40]);
  k.move([235, 145]);
  trayPointer(k.spoonHit, "pointerup", [235, 145], 30);
  assert.equal(k.spoon.dataset.chairSlot, "2");
  assert.equal(k.spoon.getAttribute("transform"), "translate(235 130)");
  // Cancelling a hold restores the slot. A completed release elsewhere frees it.
  trayPointer(k.spoonHit, "pointerdown", [235, 130]);
  k.move([350, 100]);
  k.cancel();
  assert.equal(k.spoon.dataset.chairSlot, "2");
  assert.equal(k.spoon.getAttribute("transform"), "translate(235 130)");
  trayPointer(k.spoonHit, "pointerdown", [235, 130]);
  k.release([350, 100]);
  assert.equal(k.spoon.dataset.chairSlot, undefined);
  k.pressJar([235, 150]);
  k.releaseJar([235, 150]);
  assert.equal(k.jar.dataset.chairSlot, "2");
});

test("the tray tests the bottle's draw point against half-open bounds below 30 pixels per update", () => {
  const k = kitchen(undefined, true);
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  for (const [x, y, speed, slot] of [[100, 95, 29, "0"], [100, 95, 30, undefined], [99, 95, 0, undefined],
                                      [290, 95, 0, undefined], [289, 154, 0, "2"], [289, 155, 0, undefined]]) {
    trayPointer(hit, "pointerdown", [x - speed, y]);
    trayPointer(hit, "pointerup", [x, y], 30);
    assert.equal(bottle.dataset.chairSlot, slot);
  }
});

// The Kitchen with the rows of materials of its surface map, as on the real page: a toy rebounds and slides.
function floored(localStorage) {
  const k = kitchen(localStorage, true, null, Boolean(localStorage));
  k.doc.getElementById("room-entry-pose").dataset.roomMaterials = "000,000";
  return k;
}

const placeOf = toy => /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);

test("the bottle and the Spoon bounce on the floor, and each contact plays the sound of a slow drop", () => {
  const k = floored(), bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  const sounds = [];
  for (const type of ["drop", "contact"]) bottle.addEventListener("babyz-milk-bottle-" + type, () => sounds.push(type));
  k.doc.addEventListener("babyz-spoon-sound", event => sounds.push(event.detail));
  // Let go by a still hand, the bottle plays its drop.
  trayPointer(hit, "pointerdown", [10, 10]);
  trayPointer(hit, "pointermove", [300, 100]);
  trayPointer(hit, "pointerup", [300, 100], 30);
  assert.deepEqual(sounds, ["drop"]);
  // On the seventh update its bottom, 20, meets the floor at y 250, drawn 18 lower for the seven updates that brought
  // it forward. The eighth turns its fall of 41.6 back up by 75 percent, (-41.6 * 0.97 + 6.5) * 0.75 = -25.4, and the
  // ninth plays that contact.
  for (let update = 1; update < 7; update++) k.tick();
  const path = [];
  for (let update = 7; update < 10; update++) {
    k.tick();
    path.push([placeOf(bottle)[1], sounds.length]);
  }
  assert.deepEqual(path, [[249, 1], [227, 1], [212, 2]]);
  // Two lower bounces follow, then the contact of the landing. Still coming forward, it rests at the room's bottom.
  k.settle();
  assert.deepEqual(placeOf(bottle), [300, 280]);
  assert.deepEqual(sounds, ["drop", "contact", "contact", "contact", "contact"]);
  // A thrown Spoon plays no drop of the release, only those of its contacts.
  sounds.length = 0;
  k.press([520, 110]);
  k.press([425, 40]);
  trayPointer(k.spoonHit, "pointermove", [300, 100], 30);
  trayPointer(k.spoonHit, "pointerup", [260, 100], 60);
  assert.deepEqual(sounds, ["pickup"]);
  k.settle();
  assert.deepEqual(sounds, ["pickup", "drop", "drop", "drop", "drop"]);
  // It flies left, turns back 100 pixels beyond the left and right edges, and comes to rest inside the room.
  assert.deepEqual(placeOf(k.spoon), [532, 280]);
});

test("a 3D toy's roll spins by its toss and its turns aim at its resting ones, or at 0 when it is slow", () => {
  // The draws give a toss of +21: an odd first draw turns the roll up by 16 + 5.
  const draws = [1, 5];
  const turns = toyTurns({rotation: {rotationYZ: 0, yaw: 0, roll: 64},
                          resting: gentle => ({rotationYZ: gentle ? 0 : 120, yaw: 0, roll: 64}),
                          freeAim: ["rotationYZ"]}, range => draws.shift() % range);
  const steps = (count, speed) => Array.from({length: count}, () => (turns.step(speed), turns.angles.roll));
  turns.toss();
  // From 85 to 127 the roll passes 128 to -108.
  assert.deepEqual(steps(4, 40), [85, 106, 127, -108]);
  assert.equal(turns.still(), false);
  // The rest aims it the shorter way back to 64, and the YZ rotation at 120 while the toy is not slower than 20.
  turns.rest(false);
  assert.deepEqual(steps(3, 25), [-111, -117, -126]);
  assert.equal(turns.angles.rotationYZ, 18);
  const rolls = steps(40, 0);
  assert.equal(rolls.at(-1), 64);
  assert.deepEqual(turns.angles, {rotationYZ: 0, yaw: 0, roll: 64});
  assert.equal(turns.still(), true);
});

test("a turned toy keeps its middle while it moves, its bottom once still, and a still one stays in the room", () => {
  assert.deepEqual(turnedPlace([-10, -20, 10, 0], [-30, -5, 30, 5], true, [1000, 770], [1024, 768]),
                   {shift: [0, -10], rect: [-30, -15, 30, -5], place: [1000, 770]});
  assert.deepEqual(turnedPlace([-10, -20, 10, 0], [-30, -5, 30, 5], false, [500, 400], [1024, 768]),
                   {shift: [0, -5], rect: [-30, -10, 30, 0], place: [500, 400]});
  // AlpoSprite::ClipToPlaypen moves the toy back in past the right and bottom edges, then past the left and top ones,
  // so a toy wider than the room keeps its left edge in.
  assert.deepEqual(turnedPlace([-10, -20, 10, 0], [-30, -5, 30, 5], false, [1000, 770], [1024, 768]).place,
                   [994, 768]);
  assert.deepEqual(turnedPlace([-10, -20, 10, 0], [-30, -5, 30, 5], false, [10, 4], [1024, 768]).place, [30, 10]);
  assert.deepEqual(turnedPlace([-10, -20, 10, 0], [-30, -5, 30, 5], false, [25, 400], [50, 768]).place, [30, 400]);
});

function kitchenWithTurningBottle() {
  const model = spoonModel();
  model.frame = [[-4, 0, 0], [-8, 0, 0], [0, 0, 0], [12, 0, 16]].map(point => [...point, 0, 0, 0]);
  model.balls.length = 4;
  model.roll = 64;
  const k = kitchen(undefined, true, null, false, model);
  k.doc.getElementById("room-entry-pose").dataset.roomMaterials = "000,000";
  return k;
}

test("a car nudging a stopped bottle mid-turn starts from its current roll and leaves it upright", () => {
  const k = kitchenWithTurningBottle(), bottle = k.doc.getElementById("milk-bottle");
  const whole = bottle.querySelector('[data-bottle-pose="whole"]');
  const motions = [];
  let roll = 64;
  k.doc.addEventListener("babyz-toy-motion", ({detail}) => {
    motions.push(detail);
    const {turn} = detail;
    detail.turn = (angles, moving) => {
      roll = angles.roll;
      turn(angles, moving);
    };
  });
  // A hard push along the floor spins the bottle through half a turn before it slows to 30.
  bottle.setAttribute("transform", "translate(100 260)");
  const push = dx => bottleTargets(k.scene, [0, 0, 600, 300]).hits[0].push(dx, 0);
  push(39);
  for (let i = 0; i < 24 && motions[0].addVelocity; i++) k.tick();
  assert.equal(motions[0].addVelocity, undefined);
  assert.notEqual(roll, 64);
  assert.equal(whole.getAttribute("display"), "none");
  push(0);
  assert.equal(motions.length, 1);
  push(5);
  assert.equal(motions[1].rotation.roll, roll);
  k.settle();
  assert.equal(roll, 64);
  assert.equal(whole.getAttribute("display"), null);
  assert.equal(bottle.dataset.drawRect, "-5,-10,5,20");
});

test("a thrown bottle spins in the air, turns back up as it slows and stands where its last frame lay", () => {
  const k = kitchenWithTurningBottle();
  const bottle = k.doc.getElementById("milk-bottle"), hit = bottle.querySelector("rect");
  const whole = bottle.querySelector('[data-bottle-pose="whole"]');
  const rectOf = () => ["x", "y", "width", "height"].map(key => Number(hit.getAttribute(key)));
  const rolls = [];
  k.doc.addEventListener("babyz-toy-motion", ({detail}) => {
    const {turn} = detail;
    detail.turn = (angles, moving) => {
      rolls.push(angles.roll);
      turn(angles, moving);
    };
  });
  // Thrown at 40 pixels an update, it spins by -16 on each, as the lowest draws give it.
  trayPointer(hit, "pointerdown", [10, 10]);
  trayPointer(hit, "pointermove", [300, 100]);
  trayPointer(hit, "pointermove", [340, 100], 30);
  trayPointer(hit, "pointerup", [340, 100], 30);
  k.tick();
  k.tick();
  assert.deepEqual(rolls, [48, 32]);
  // The frame of roll 32 is drawn in a group of its own about the middle of the resting rectangle, (0, 5).
  const turned = bottle.children.at(-1);
  assert.equal(whole.getAttribute("display"), "none");
  assert.match(turned.innerHTML, /#505050/);
  const [x, y, width, height] = rectOf();
  assert.deepEqual([Math.floor((2 * x + width) / 2), Math.floor((2 * y + height) / 2)], [0, 5]);
  // The hand takes it in its resting drawing.
  trayPointer(hit, "pointerdown", placeOf(bottle));
  assert.equal(whole.getAttribute("display"), null);
  assert.equal(bottle.children.includes(turned), false);
  assert.deepEqual(rectOf(), [-5, -10, 10, 30]);
  trayPointer(hit, "pointermove", [300, 100], 60);
  trayPointer(hit, "pointermove", [340, 100], 90);
  trayPointer(hit, "pointerup", [340, 100], 90);
  rolls.length = 0;
  k.settle();
  // Each update spins it by -16 until it has slowed to 30. Then the rest turns it back to 64 and the bottle stands on
  // the bottom of the frame it last lay on, with its resting drawing.
  assert.deepEqual(rolls.slice(0, 3), [48, 32, 16]);
  assert.equal(rolls.at(-1), 64);
  assert.equal(whole.getAttribute("display"), null);
  assert.equal(bottle.children.filter(node => node.tagName === "G").length, 2);
  assert.deepEqual(rectOf(), [-5, -10, 10, 30]);
  assert.deepEqual(k.timers, []);
  // A page that closes while the bottle flies runs its motion and its turns to their end.
  trayPointer(hit, "pointerdown", placeOf(bottle));
  trayPointer(hit, "pointermove", [300, 100], 120);
  trayPointer(hit, "pointermove", [340, 100], 150);
  trayPointer(hit, "pointerup", [340, 100], 150);
  k.tick();
  assert.equal(whole.getAttribute("display"), "none");
  k.close();
  assert.equal(whole.getAttribute("display"), null);
  assert.deepEqual(k.timers, []);
});

test("a thrown Spoon comes to rest turned round by the draws of its rest, its roll and YZ rotation back at 0", () => {
  const k = kitchen(undefined, false, spoonModel());
  k.doc.getElementById("room-entry-pose").dataset.roomMaterials = "000,000";
  const turns = [];
  k.doc.addEventListener("babyz-toy-motion", ({detail}) => {
    const {turn} = detail;
    detail.turn = (angles, moving) => {
      turns.push({...angles});
      turn(angles, moving);
    };
  });
  k.press([520, 110]);
  k.press([425, 40]);
  trayPointer(k.spoonHit, "pointermove", [300, 100], 30);
  trayPointer(k.spoonHit, "pointerup", [260, 100], 60);
  k.settle();
  // The lowest draws give GetRestingX and GetRestingY 120, which Sprite_Spoon keeps for its turn, and the slow Spoon
  // aims its roll and YZ rotation at 0.
  assert.deepEqual(turns.at(-1), {rotationYZ: 0, yaw: 120, roll: 0});
  assert.deepEqual(turns.slice(0, 2).map(({roll}) => roll), [-16, -32]);
  assert.equal(k.poses.every(node => node.getAttribute("display") === "none"), true);
  const turned = k.spoon.children.at(-1);
  assert.match(turned.innerHTML, /#505050/);
  assert.notEqual(k.spoon.dataset.drawRect, "-5,-10,5,20");
  // A car hitting the turned Spoon starts a new motion in that pose.
  let rotation;
  k.doc.addEventListener("babyz-toy-motion", ({detail}) => { rotation = detail.rotation; });
  const hit = bottleTargets(k.scene, [0, 0, 600, 300]).hits.find(({toy}) => toy === k.spoon);
  hit.push(-5, 0);
  assert.deepEqual(rotation, turns.at(-1));
  // The hand takes it unturned.
  trayPointer(k.spoonHit, "pointerdown", placeOf(k.spoon));
  assert.equal(k.spoon.children.includes(turned), false);
  assert.equal(k.spoon.dataset.drawRect, "-5,-10,5,20");
  assert.equal(k.pose(), "empty");
});

test("the hand catches a bottle or a Spoon in the air, and a cancelled catch lets it fall on", () => {
  const k = floored(), bottle = k.doc.getElementById("milk-bottle");
  k.press([520, 110]);
  k.press([425, 40]);
  for (const toy of [k.spoon, bottle]) {
    const hit = toy.querySelector("rect");
    function letGo() {
      trayPointer(hit, "pointermove", [300, 100]);
      trayPointer(hit, "pointerup", [300, 100], 30);
    }
    if (toy === bottle) trayPointer(hit, "pointerdown", [10, 10]);
    letGo();
    k.settle();
    const end = placeOf(toy);
    trayPointer(hit, "pointerdown", end);
    letGo();
    for (let update = 0; update < 4; update++) k.tick();
    const caught = placeOf(toy);
    assert.deepEqual(caught, [300, 170]);
    // In the hand nothing moves it. A cancelled hold returns it to that place in the air, from where it falls on.
    trayPointer(hit, "pointerdown", [305, 180]);
    const held = placeOf(toy);
    for (let update = 0; update < 3; update++) k.tick();
    assert.deepEqual(placeOf(toy), held);
    trayPointer(hit, "pointercancel", [305, 180]);
    assert.deepEqual(placeOf(toy), caught);
    k.settle();
    assert.deepEqual(placeOf(toy), end);
  }
});

test("a Kitchen jar still falling when rooms are restored cannot replace the restored shelf", () => {
  const records = new Map();
  const k = floored({getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)});
  k.press([5, 5]);
  k.press([50, 40]);
  trayPointer(k.jarHit, "pointermove", [200, 60]);
  trayPointer(k.jarHit, "pointerup", [200, 60], 30);
  k.tick();
  assert.ok(k.timers.length);
  const get = k.doc.getElementById;
  k.doc.getElementById = id => id === "babyz-storage" ? {dataset: {roomsRestored: "true"}} : get(id);
  records.clear();
  k.close();
  k.settle();
  assert.equal(records.size, 0);
});

test("a page that closes during a fall keeps the places where the toys come to rest", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const ends = [];
  for (const close of [false, true]) {
    records.clear();
    const k = floored(storage), bottle = k.doc.getElementById("milk-bottle");
    k.press([5, 5]);
    k.press([50, 40]);
    trayPointer(k.jarHit, "pointermove", [200, 60]);
    trayPointer(k.jarHit, "pointerup", [200, 60], 30);
    trayPointer(bottle.querySelector("rect"), "pointerdown", [10, 10]);
    trayPointer(bottle.querySelector("rect"), "pointermove", [300, 100]);
    trayPointer(bottle.querySelector("rect"), "pointerup", [300, 100], 30);
    k.press([520, 110]);
    k.press([425, 40]);
    trayPointer(k.spoonHit, "pointermove", [350, 110]);
    trayPointer(k.spoonHit, "pointerup", [350, 110], 30);
    if (close) {
      k.tick();
      k.tick();
      k.close();
    } else k.settle();
    ends.push(records.get("babyz:Kitchen:foods"));
  }
  assert.equal(ends[1], ends[0]);
  // A reload shows them there, at rest.
  const k = floored(storage);
  const bottle = k.doc.getElementById("milk-bottle");
  assert.deepEqual([k.jar, k.spoon, bottle].map(placeOf), [[185, 255], [355, 280], [300, 280]]);
  assert.deepEqual(k.timers, []);
});

test("a food copied from the closet keeps its tray place on reload and leaves it for the floor", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  let k = kitchen(storage, true);
  k.press([520, 110]);
  k.press([425, 80]);
  const id = "peas-food-jar-closet-1";
  let food = k.doc.getElementById(id);
  trayPointer(food, "pointermove", [235, 150]);
  trayPointer(food, "pointerup", [235, 150], 30);
  assert.equal(food.getAttribute("transform"), "translate(225 120)");
  k = kitchen(storage, true);
  food = k.doc.getElementById(id);
  assert.equal(food.dataset.chairSlot, "2");
  assert.equal(food.getAttribute("transform"), "translate(225 120)");
  const frame = () => food.children.find(child => child.dataset.foodFrame && child.getAttribute("display") === null);
  let drops = 0;
  food.addEventListener("babyz-fridge-food-drop", () => drops++);
  food.dispatchEvent(new Event("babyz-chair-tap"));
  assert.equal(frame().dataset.foodFrame, "dropped");
  food.dispatchEvent(new Event("babyz-chair-tap"));
  assert.equal(drops, 2);
  assert.equal(k.timers.length, 1);
  k.tick();
  assert.equal(frame().dataset.foodFrame, "resting");
  assert.equal(food.getAttribute("transform"), "translate(225 120)");
  trayPointer(food, "pointerdown", [235, 135]);
  trayPointer(food, "pointermove", [310, 100]);
  trayPointer(food, "pointerup", [310, 100], 30);
  assert.equal(food.dataset.chairSlot, undefined);
  k.settle();
  assert.equal(food.getAttribute("transform"), "translate(300 239)");
});

test("a spoonful held at the seated baby's mouth is bitten, chewed and swallowed as one meal", () => {
  // State 25's draw, then the chew count (word 0 gives 4), the eyes, the repeats of action 433 (word 4 gives 2) and
  // four chews among the looks at the feeder on updates 13, 15 and 17.
  const baby = seatedBaby({words: [0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]});
  baby.hold([150, 85], "banana-food-jar");
  // The 5th and 6th updates do not test the offer. The 7th offers the spoon and state 25 ends after its third update.
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.tick(), "chair-sit-1");
  // State 23 opens the mouth for the spoon 0 away and bites it at once: action 443, then 433 twice.
  assert.equal(baby.tick(), "spoon-bite-0");
  assert.deepEqual(baby.events.map(([type]) => type), ["spoon-bite", "script-sound", "script-sound", "spoon-mouth"]);
  assert.deepEqual(baby.of("spoon-bite"), [{toy: baby.spoon.id}]);
  assert.deepEqual(baby.of("spoon-mouth"), [[150, 85]]);
  assert.deepEqual(baby.of("script-sound"), ["2430,2431", "2420"]);
  assert.equal(baby.spoon.dataset.food, "");
  // Each chew's layered action 341 counts three frames and plays its sound with the second.
  assert.equal(baby.tick(), "spoon-bite-1");
  assert.deepEqual(baby.of("spoon-mouth"), [[150, 85], [154, 82]]);
  assert.deepEqual(baby.of("script-sound"), ["2430,2431", "2420"]);
  for (let update = 9; update <= 16; update++) {
    assert.equal(baby.tick(), "chair-sit-" + (update - 9) % 2);
    const chews = baby.of("script-sound").filter(sound => sound === "2400");
    assert.equal(chews.length, 1 + Math.floor((update - 9) / 3));
  }
  assert.deepEqual(baby.of("meal"), []);
  // The completed action pushes 433 again, and the last chew swallows the Food Blob of flavor 13.
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
  assert.equal(baby.of("script-sound").at(-1), "2440");
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.of("spoon-restore"), []);
  // The spoon comes back out of the mouth 15 updates after the bite.
  baby.words.push(...Array(8).fill(0));
  for (let update = 0; update < 3; update++) baby.tick();
  assert.equal(baby.of("spoon-restore").length, 0);
  baby.tick();
  assert.deepEqual(baby.of("spoon-restore"), [{toy: baby.spoon.id}]);
  assert.equal(baby.of("spoon-mouth").length, 14);
});

// A playmate just through the entry and on the floor. Keep this pose still while the chair runs its updates.
function floorGuest(baby, index, x) {
  const prefix = "playmate" + index + "-";
  const frame = {id: prefix + "entry-reference-0",
    dataset: {states: "24,24", landingBall: "0,5", suckleBall: "0,-10", hitBalls: "[[81,0,0,12]]"}};
  const doc = {prefix, addEventListener() {}, dispatchEvent() {}, getElementById(id) {
    if (id === "reach-0" || id === "entry-reference-0") return frame;
    return id === "baby-touch" ? {} : null;
  }};
  const pose = {dataset: {floorCell: "320", roomFloors: "100"}, closest: () => baby.scene,
    ownerSVGElement: {viewBox: baby.room.ownerSVGElement.viewBox, style: {zIndex: String(index)}},
    href: "#" + frame.id, transform: `translate(${x} 95)`,
    getAttribute(name) { return this[name] ?? null; },
    setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; }};
  const clock = {Math: {random: () => 0}, setTimeout: () => 1, matchMedia: () => ({matches: false})};
  const binding = bindBabyPicking(doc, pose, () => {}, clock);
  binding.entered();
  pose.transform = `translate(${x} 95)`;
  return pose;
}

test("only the nearest mouth turns and bites a shared Spoon, with the attached mouth keeping it", () => {
  const baby = seatedBaby({words: Array(30).fill(0), bowls: []});
  baby.room.ownerSVGElement.style = {zIndex: "3"};
  const first = floorGuest(baby, 1, 150);
  floorGuest(baby, 2, 160);
  baby.hold([150, 85], "banana-food-jar");
  // A tie goes to the first in drawing order. The chair gets no turn or bite on update 7.
  for (let i = 0; i < 3; i++) baby.tick();
  assert.deepEqual(baby.of("spoon-turn"), []);
  assert.deepEqual(baby.of("spoon-bite"), []);
  first.display = "none";
  for (let i = 0; i < 7; i++) baby.tick();
  assert.equal(baby.of("spoon-bite").length, 1);
  assert.deepEqual(baby.of("spoon-mouth"), [[150, 85]]);
  // Moving the hand to the second guest during the bite still aims at the seated baby's next frame.
  baby.hold([160, 85]);
  baby.tick();
  assert.deepEqual(baby.of("spoon-mouth").at(-1), [154, 82]);
  assert.equal(baby.of("spoon-restore").length, 0);
});

test("a closer playmate keeps the bottle from a seated baby until the tip moves, then the nipple stays attached", () => {
  const baby = seatedBaby({words: Array(10).fill(0)});
  const bottle = {id: "milk-bottle", dataset: {nippleBall: "4,-6", holdBall: "0,0", flavor: "5", medicine: "-1",
                                                hand: "156,91"}};
  baby.nodes[bottle.id] = bottle;
  baby.nodes["bottle-live"] = {};
  baby.scene.dataset.heldToy = bottle.id;
  floorGuest(baby, 1, 160);
  floorGuest(baby, 2, 170);
  // Every mouth is near the bottle's ball 3 at (160,85). Only the first guest has it right at the mouth.
  for (let i = 0; i < 4; i++) baby.tick();
  assert.deepEqual(baby.of("suckle-start"), []);
  assert.deepEqual(baby.of("bottle-turn"), []);
  bottle.dataset.hand = "146,91";
  assert.equal(baby.tick(), "suckle-start-0");
  assert.deepEqual(baby.of("suckle-mouth"), [[150, 85]]);
  bottle.dataset.hand = "166,91";
  baby.tick();
  assert.equal(baby.of("suckle-mouth").length, 2);
  assert.equal(baby.of("suckle-end").length, 0);
});

test("the Spoon aims at the first nearest bowl on a tie and turns toward the mouth once it is nearer", () => {
  const bowls = [230, 150].map(x => new FakeNode("g", {dataset: {capacity: "10"},
    attributes: {transform: `translate(${x} 89)`}, children: [image({foodFrame: "resting"}, [-5, -5, 10, 10])]}));
  const baby = seatedBaby({words: [0], bowls});
  // Ball 4 lies at (190,85), 40 from the mouth. The two bowls are each 40 from the draw point (190,89).
  baby.hold([190, 85]);
  baby.spoon.babyzGrip = {held: true};
  baby.scene.babyzAimAtContainer(baby.spoon);
  assert.deepEqual(baby.of("spoon-turn"), []);
  baby.tick();
  baby.tick();
  assert.deepEqual(baby.of("spoon-turn"), [{yaw: 0, rotationYZ: 0, distance: 40}, {yaw: 0, rotationYZ: 0, distance: 40}]);
  for (const bowl of bowls) bowl.setAttribute("display", "none");
  // RunUpdateTugging sets the aim after the toy's pop. The new turn starts on the following update.
  baby.tick();
  baby.tick();
  baby.tick();
  assert.deepEqual(baby.of("spoon-turn").slice(2), [{yaw: 0, rotationYZ: 0, distance: 40},
                                                    {yaw: -3, rotationYZ: -3, distance: 40},
                                                    {yaw: -9, rotationYZ: -9, distance: 40}]);
});

test("a baby able to grasp ends hand feeding at the completed action with an empty spoon still offered", () => {
  for (const [stage, draw, ends] of [[0, 99, false], [1, 49, false], [3, 50, true], [4, 19, false],
                                     [6, 20, true], [7, 0, true]]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    state.development[3] = stage;
    // Four chews. Action 443 then two sits keep the baby in state 23 through update 12.
    const baby = seatedBaby({state, words: [0, 0, 0, 4, 0, 0, draw * 4, ...Array(16).fill(0)]});
    baby.hold([150, 85], "banana-food-jar");
    for (let update = 5; update <= 12; update++) baby.tick();
    assert.equal(baby.spoon.dataset.food, "");
    assert.deepEqual(baby.of("spoon-restore"), []);
    baby.tick();
    assert.deepEqual(baby.of("spoon-restore"), ends ? [{toy: baby.spoon.id}] : [], String(stage));
    assert.equal(state.bite.chews, 2);
    assert.deepEqual(baby.of("meal"), []);
    for (let update = 14; update <= 17; update++) baby.tick();
    assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
    assert.equal(baby.of("spoon-bite").length, 1);
  }
});

function chewingBaby(stage = 4) {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.development[3] = stage;
  const baby = seatedBaby({state, scripts: true, reactions: true, words: [0, 396, 396, 0, ...Array(200).fill(396)]});
  baby.hold([150, 85], "banana-food-jar");
  for (let tick = 5; tick <= 7; tick++) baby.tick();
  // Take the empty Spoon away before the action ends so the baby can still react to its bite.
  baby.hold(null);
  for (let tick = 8; tick < 15; tick++) baby.tick();
  assert.equal(baby.of("spoon-bite").length, 1);
  assert.ok(state.bite.chews >= 2);
  return baby;
}

test("a seated baby can spit a spoonful from its mouth exactly once without swallowing", () => {
  const baby = chewingBaby();
  baby.words[1] = 0; // The chew draw precedes the state's spit draw.
  for (let i = 0; i < 12; i++) baby.tick();
  assert.equal(baby.state.bite, null);
  assert.equal(baby.of("script-sound").filter(sound => sound === "351").length, 1);
  assert.equal(baby.of("food-fling").length, 1);
  const {food, flavor, point, dx, dy} = baby.of("food-fling")[0];
  assert.deepEqual({food, flavor, point}, {food: "banana-food-jar", flavor: 13, point: [153, 85]});
  assert.ok(Math.hypot(dx, dy) >= 19 && Math.hypot(dx, dy) <= 41);
  assert.deepEqual(baby.of("meal"), []);
  assert.deepEqual(baby.of("food-hand"), []);
});

test("a baby seated again spits or takes back the original spoonful when offered different food", () => {
  for (const spit of [true, false]) {
    const baby = chewingBaby();
    baby.hold(null);
    baby.press(150, 95);
    baby.release(150, 60);
    assert.equal(baby.room.href, "#chair-drop-0");
    baby.hold([150, 85], "peas-food-jar");
    // Keep missing the chew draw until the new chair's fifteenth update.
    for (let i = 1; i <= 4; i++) baby.tick();
    assert.equal(baby.room.href, "#chair-sit-1");
    baby.words[3] = 0; // On update 5 miss the chew, look and tap draws, then sit again with 433.
    for (let i = 5; i < 15; i++) baby.tick();
    assert.equal(baby.of("spoon-bite").length, 1);
    baby.words[1] = spit ? 0 : 20;
    baby.words[2] = 0;
    const event = spit ? "food-fling" : "food-hand";
    for (let i = 0; i < 12 && !baby.of(event).length; i++) baby.tick();
    assert.equal(baby.of(event).length, 1);
    const {food, flavor} = baby.of(event)[0];
    assert.deepEqual({food, flavor}, {food: "banana-food-jar", flavor: 13});
    assert.equal(baby.spoon.dataset.food, "peas-food-jar");
    assert.deepEqual(baby.of("meal"), []);
  }
});

test("only a baby at skill four can take back a bite, and cue three keeps it in the hand", () => {
  for (const stage of [3, 4]) {
    const baby = chewingBaby(stage);
    baby.words[1] = 20; // After the chew draw, miss the five percent spit draw by one.
    baby.words[2] = 0;
    for (let i = 0; i < 7; i++) baby.tick();
    assert.deepEqual(baby.of("food-fling"), []);
    assert.deepEqual(baby.of("meal"), []);
    if (stage === 3) {
      assert.deepEqual(baby.of("food-hand"), []);
      assert.ok(baby.state.bite);
    } else {
      assert.equal(baby.state.bite, null);
      assert.equal(baby.of("food-hand")[0].food, "banana-food-jar");
      assert.deepEqual(baby.of("toy-baby-hold"), [{toy: "blob"}]);
      assert.equal(baby.nodes.blob.transform, "translate(156 92)");
      assert.deepEqual(baby.of("toy-baby-drop"), []);
    }
  }
});

test("a bite selects its spoon sound, takes the ear-cock loop after 443 and times each chew by its script", () => {
  // State 25's wait and second sit. On update 7 choose script 1 of 464, four chews, bite script 1 and eyes.
  // Update 8 starts a two-frame chew. Its second frame plays the sound before the next chew can start.
  const baby = seatedBaby({scripts: true, words: [0, 396, 396, 0, 396, 4, 0, 4, 0, 0, 4]});
  baby.hold([150, 85], "banana-food-jar");
  for (let update = 5; update <= 8; update++) baby.tick();
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.of("script-sound"), ["2434", "2420"]);
  // One pass with five head and ear draws, then two sits.
  baby.words.push(0, 0, 0, 0, 0, 0, 4);
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.of("script-sound"), ["2434", "2420", "2410"]);
  assert.deepEqual(baby.words, []);
  // The next two chews take three frames each. Two looks follow and the swallow uses script 1.
  baby.words.push(0, 0, 0, 0, 0, 0, 0, 4);
  for (let update = 10; update <= 15; update++) assert.equal(baby.tick(), "chair-sit-" + (update - 9) % 2);
  assert.deepEqual(baby.of("meal"), []);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.deepEqual(baby.of("script-sound"), ["2434", "2420", "2410", "2400", "2400", "2440"]);
  assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
  assert.deepEqual(baby.words, []);
});

test("the third post-bite script sits once before each random look and its repeat count", () => {
  const baby = seatedBaby({scripts: true, words: [0, 396, 396, 0, 396, 8, 0, 0, 396, 396, 396]});
  baby.feed([150, 85]);
  for (let update = 5; update <= 10; update++) baby.tick();
  assert.equal(baby.room.href, "#chair-sit-1");
  assert.deepEqual(baby.words, []);
  // Two loops with a point's two draws and one then two sits. All chew draws fail.
  baby.words.push(396, 4, 0, 0, 0, 396, 396, 0, 0, 4, 396, 396, 396);
  for (let frame = 0; frame < 6; frame++) assert.equal(baby.tick(), "chair-sit-" + frame % 2);
  assert.deepEqual(baby.of("script-sound"), ["2420"]);
  assert.deepEqual(baby.words, []);
});

test("the spoon's bite sounds play while a feeding voice still occupies layer zero", () => {
  const baby = seatedBaby({scripts: true, speech: true, words: [0, 396, 396, 0, 396, 0, 0, 0, 0, 0, 0]});
  baby.hold([150, 135], "banana-food-jar");
  for (let update = 5; update <= 7; update++) baby.tick();
  baby.hold([150, 300]); // Shut the mouth so the following update requests a voice.
  for (let update = 8; update <= 10; update++) baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["103"]);
  baby.words.push(0, 0, 4, 0);
  baby.hold([150, 85]);
  assert.equal(baby.tick(), "spoon-bite-0");
  assert.deepEqual(baby.of("script-sound"), ["2434", "2420"]);
  assert.deepEqual(baby.words, []);
});

test("a cracker held at the seated baby's mouth is bitten from the hand, leaves it and is swallowed as one meal", () => {
  // The draws of the spoonful's test: state 25's, the chew count, the eyes, the repeats of action 433 and four chews,
  // with three draws for each look at the player on updates 13, 15 and 17.
  const baby = seatedBaby({words: [0, 0, 0, 4, ...Array(13).fill(0)]});
  baby.feed([150, 85]);
  // The 7th update offers the cracker, edible 100, and state 25 ends after its third update.
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.tick(), "chair-sit-1");
  // State 23 measures from the cracker's draw point, 0 from the mouth, opens the mouth and bites at once: layered
  // action 344 plays the chomp, and the cracker is deleted from the hand. The baby plays action 443, then 433 twice.
  assert.equal(baby.tick(), "spoon-bite-0");
  assert.deepEqual(baby.events, [["script-sound", "2420"], ["treat-eaten", {toy: "kitchen-cracker-1-closet-1"}]]);
  assert.equal(baby.scene.dataset.heldToy, undefined);
  assert.equal(baby.tick(), "spoon-bite-1");
  for (let update = 9; update <= 16; update++) assert.equal(baby.tick(), "chair-sit-" + (update - 9) % 2);
  assert.deepEqual(baby.of("meal"), []);
  // The last chew swallows the Food Blob, which took the cracker's flavor, -1.
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.of("meal"), [{flavor: -1}]);
  assert.deepEqual(baby.words, []);
  // With no spoon nothing is restored, and the empty hand offers nothing more.
  baby.words.push(...Array(16).fill(0));
  for (let update = 0; update < 8; update++) baby.tick();
  assert.deepEqual([baby.of("spoon-restore"), baby.of("spoon-bite"), baby.of("treat-eaten").length], [[], [], 1]);
});

test("a seated baby can eat a spoonful held in the hand but cannot bite one already put back", () => {
  for (const putBack of [false, true]) {
    const baby = seatedBaby({words: Array(80).fill(0)});
    Object.assign(baby.cracker.dataset, {toyKind: "food-blob", flavor: "13",
      serving: "banana-food-jar", foodConcept: "banana-food-jar", drawRect: "-4,-5,4,5"});
    baby.feed([150, 120]);
    for (let i = 5; i <= 7; i++) baby.tick();
    assert.deepEqual(baby.of("treat-eaten"), []);
    baby.feed([150, 85]);
    if (putBack) delete baby.scene.dataset.heldToy;
    for (let i = 8; i <= 32; i++) baby.tick();
    assert.deepEqual(baby.of("treat-eaten"), putBack ? [] : [{toy: baby.cracker.id}]);
    assert.deepEqual(baby.of("meal"), putBack ? [] : [{flavor: 13}]);
  }
});

test("a cracker bitten before a lift is swallowed once after landing, with or without the floor's action queue", () => {
  for (const floor of [true, false]) {
    const baby = seatedBaby({words: Array(80).fill(0)});
    const {nodes} = baby;
    // The house has the reach and keeps running its goals. A standalone Kitchen stops after its sitting action.
    Object.assign(baby.room.ownerSVGElement.viewBox.baseVal, {width: 500, height: 360});
    nodes["entry-reference-0"].dataset.states = "24,24";
    nodes["landing-0"].dataset.states = "6,3";
    nodes["planner-0"] = {dataset: {...nodes["landing-0"].dataset, states: "3,24"}};
    if (floor) nodes["reach-0"] = {dataset: {states: "30,30"}};
    baby.feed([150, 85]);
    for (let i = 0; i < 3; i++) baby.tick();
    assert.deepEqual(baby.of("treat-eaten"), [{toy: baby.cracker.id}]);
    baby.press(150, 95);
    assert.deepEqual(baby.of("meal"), []);
    baby.release(300, 100);
    assert.equal(baby.room.href, "#landing-0");
    assert.equal(baby.tick(), "landing-1");
    assert.deepEqual(baby.of("script-sound"), ["2420"]);
    baby.tick();
    assert.deepEqual(baby.of("script-sound"), ["2420", "2400"]);
    for (let i = 0; i < 12 && baby.timers.length; i++) baby.tick();
    assert.deepEqual(baby.of("script-sound"), ["2420", "2400", "2400", "2400", "2440"]);
    assert.deepEqual(baby.of("meal"), [{flavor: -1}]);
    assert.equal(baby.timers.length, Number(floor));
  }
});

test("a fall keeps chewing on free updates, with a miss at 90 and a chew at 89", () => {
  const baby = seatedBaby({words: Array(12).fill(0)});
  baby.feed([150, 85]);
  for (let i = 0; i < 3; i++) baby.tick();
  baby.press(150, 95);
  baby.release(300, 5); // Twelve updates of descent before the landing.
  baby.words.splice(0, baby.words.length, 360, 356, 0, 0, 0);
  for (let update = 1; update <= 10; update++) {
    assert.equal(baby.tick(), "chair-lift-1");
    assert.equal(baby.of("script-sound").length, 1 + Math.floor(update / 3));
  }
  assert.deepEqual(baby.of("meal"), []);
  baby.tick();
  assert.deepEqual(baby.of("meal"), [{flavor: -1}]);
  assert.deepEqual(baby.of("script-sound"), ["2420", "2400", "2400", "2400", "2440"]);
  assert.deepEqual(baby.words, []);
});

test("a reduced-motion lift lets a spoonful finish, including the swallow's later sound", () => {
  const baby = seatedBaby({words: Array(20).fill(0)});
  baby.nodes["layered-swallow"].children[0].dataset.layerFrame = "1";
  baby.hold([150, 85], "banana-food-jar");
  for (let i = 0; i < 3; i++) baby.tick();
  baby.hold(null);
  baby.reduced = true;
  baby.press(150, 95);
  assert.deepEqual(baby.of("spoon-restore"), [{toy: baby.spoon.id}]);
  for (let i = 0; i < 9; i++) assert.equal(baby.tick(), "chair-lift-0");
  assert.deepEqual(baby.of("meal"), []);
  assert.equal(baby.tick(), "chair-lift-0");
  assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
  assert.deepEqual(baby.of("script-sound"), ["2430,2431", "2420", "2400", "2400", "2400"]);
  baby.tick();
  assert.equal(baby.of("script-sound").at(-1), "2440");
  baby.tick();
  assert.deepEqual(baby.of("meal"), [{flavor: 13}]);
  assert.equal(baby.timers.length, 0);
});

test("a shut mouth requests a sound on entry and again after 28 eligible feeding updates", () => {
  // A full baby keeps its mouth shut. Kind 4's fifth choice gives action 25, then a wait of 2 times 14.
  // Word 396 keeps the baby in the chair with its mouth shut and draws kind 8, action 109.
  const baby = seatedBaby({speech: true, fullness: 100, words: [0, 0, 16, 0, 0, 0, ...Array(50).fill(396)]});
  baby.hold([150, 85], "banana-food-jar");
  for (let update = 0; update < 3; update++) baby.tick();
  assert.deepEqual(baby.of("baby-voice"), []);
  baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["213"]);
  for (let update = 0; update < 27; update++) baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["213"]);
  baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["213", "188"]);
});

test("an open mouth pauses the eating voice until the update after the spoon moves away", () => {
  const baby = seatedBaby({speech: true, words: Array(30).fill(0)});
  baby.hold([150, 135], "banana-food-jar");
  for (let update = 0; update < 10; update++) baby.tick();
  baby.hold([410, 85]);
  baby.tick();
  baby.tick();
  assert.deepEqual(baby.of("baby-voice"), []);
  baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["103"]);
});

test("after a cracker the cursor can request a giggle once the mouth is empty", () => {
  // Word 52 draws kind 10 from the cursor's three choices and action 24 from its five.
  const baby = seatedBaby({speech: true, words: [0, 0, 0, 4, ...Array(30).fill(52)]});
  baby.feed([150, 85]);
  for (let update = 0; update < 18; update++) baby.tick();
  assert.equal(baby.of("meal").length, 1);
  assert.deepEqual(baby.of("baby-voice"), []);
  baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["168"]);
});

test("a feeding request leaves the shared voice's pending action in place and skips the action draw", () => {
  // State 25, kind 4 and the next eating wait.
  const baby = seatedBaby({speech: true, shared: true, fullness: 100, words: [0, 0, 0]});
  baby.hold([150, 85], "banana-food-jar");
  baby.tick();
  baby.tick();
  // The voice turn precedes feeding (0x5880d4, 0x5881df). Action 24 stays pending through the spoon's
  // request and both remaining frames of action 22.
  baby.state.layer = {name: "22", frames: 3, shown: 0, sounds: [], pairs: [], count: 1};
  baby.state.voice.token = 24;
  baby.tick();
  assert.deepEqual(baby.of("baby-voice"), []);
  assert.equal(baby.state.voice.token, 24);
  assert.deepEqual(baby.words, []);
  baby.tick();
  assert.equal(baby.state.layer.shown, 2);
  assert.deepEqual(baby.of("baby-voice"), []);
  assert.equal(baby.state.voice.token, 24);
  assert.deepEqual(baby.words, []);
  // Action 24 draws the talk wait. State 23 finishes its action on this update too, looks at the feeder,
  // passes the fullness check and draws the wait on returning to state 25.
  baby.words.push(0, 0, 0, 0, 0);
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.of("baby-voice"), ["168"]);
  assert.equal(baby.state.voice.token, -1);
  assert.deepEqual(baby.words, []);
});

test("an open mouth with no spoon offered ends state 23 at the completed action", () => {
  const baby = seatedBaby({words: [0, 0]});
  // Ball 4 50 below the mouth: the mouth opens, but the spoon is too far for a bite.
  baby.hold([150, 135], "banana-food-jar");
  for (let update = 0; update < 3; update++) baby.tick();
  assert.equal(baby.room.href, "#chair-sit-0");
  baby.hold(null);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.deepEqual(baby.of("spoon-restore"), []);
  // Plan 15 goes back to state 25, which pushes action 433 behind the rest of the queue and draws its word.
  assert.equal(baby.tick(), "chair-sit-0");
  assert.equal(baby.of("spoon-restore").length, 1);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.of("spoon-bite"), []);
});

test("a full baby leaves state 23 by the full rule and opens its mouth only on every 14th update", () => {
  // The look's word at the completed action, then 96 draws 24, which passes the 25 percent chance.
  const baby = seatedBaby({words: [0, 0, 96, 0], fullness: 100});
  baby.hold([150, 85], "banana-food-jar");
  for (let update = 0; update < 3; update++) baby.tick();
  assert.equal(baby.room.href, "#chair-sit-0");
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.tick(), "chair-sit-0");
  assert.equal(baby.of("spoon-restore").length, 1);
  assert.deepEqual(baby.of("spoon-bite"), []);
  assert.deepEqual(baby.words, []);
});

test("the saved goal attitude decides whether a full baby stops taking the spoon", () => {
  for (const value of [29, 30]) {
    const stored = {traitZero: `${value},0,0`};
    const doc = {getElementById: id => id === "babyz-storage" ? {dataset: stored} : null};
    const state = createBabyState(doc, () => 0, () => null);
    // Draw 24 at the first completed action. It passes a 25 percent chance and misses a 5 percent chance.
    const baby = seatedBaby({state, words: [0, 0, 96, 0], fullness: 100});
    baby.hold([150, 85], "banana-food-jar");
    for (let update = 0; update < 5; update++) baby.tick();
    assert.equal(baby.of("spoon-restore").length, value === 29 ? 0 : 1);
  }
});

test("a hungry baby with a current favorite refuses other foods and accepts that one", () => {
  for (const food of ["banana-food-jar", "peas-food-jar"]) {
    const state = createBabyState({getElementById: () => null}, () => 0, () => null);
    state.favoriteFood = 112;
    state.want = {concept: 112, strength: 50, start: 0};
    const baby = seatedBaby({state, fullness: 29, words: Array(16).fill(396)});
    baby.hold([150, 85], food);
    for (let update = 5; update <= 7; update++) baby.tick();
    assert.equal(baby.of("spoon-bite").length, food === "peas-food-jar" ? 1 : 0);
    assert.equal(state.want, null);
    assert.equal(state.favoriteFood, 112);
  }
  // At fullness 30, offering a cracker leaves the want for peas. The baby makes a refusal sound.
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.favoriteFood = 112;
  state.want = {concept: 112, strength: 50, start: 0};
  const baby = seatedBaby({state, fullness: 30, scripts: true, speech: true,
                           words: [0, 396, 396, 0, 396, 0, 0, 0, 0]});
  baby.feed([150, 85]);
  for (let update = 5; update <= 8; update++) baby.tick();
  assert.deepEqual(baby.of("baby-voice"), ["108"]);
  assert.equal(state.want.concept, 112);
});

test("a saved dislike follows the particular food on the spoon or treat held by the hand", () => {
  const foods = ["cracker", "cookie", "banana-food-jar", "peas-food-jar", "carrot-food-jar",
                 "oatmeal-food-bowl", "bowl-of-meat-with-gravy", "veggies-food-bowl"];
  for (const [i, food] of foods.entries()) {
    for (const disliked of [true, false]) {
      const dislikedFoods = disliked ? String(i + 109) : "108";
      const baby = seatedBaby({words: Array(16).fill(396), dislikedFoods});
      if (i < 2) {
        baby.cracker.dataset.toyKind = food;
        baby.feed([150, 85]);
      } else baby.hold([150, 85], food);
      for (let update = 5; update <= 7; update++) baby.tick();
      assert.equal(baby.of(i < 2 ? "treat-eaten" : "spoon-bite").length, disliked ? 0 : 1, food);
    }
  }
});

test("the same spoon can lose a dislike on the 14th update after a different dip", () => {
  for (const [recheck, bites] of [[96, 1], [100, 0]]) {
    const baby = seatedBaby({words: Array(16).fill(396), dislikedFoods: "109,112"});
    baby.hold([150, 85], "peas-food-jar");
    for (let update = 5; update <= 12; update++) baby.tick();
    baby.hold([150, 85], "banana-food-jar");
    baby.tick();
    assert.deepEqual(baby.of("spoon-bite"), []);
    // A draw of 24 notices the new food. At 25 the old response lasts and the opening draw fails.
    baby.words.splice(0, baby.words.length, recheck, 396, 396, 396, 396);
    baby.tick();
    assert.equal(baby.of("spoon-bite").length, bites);
  }
});

test("a dislike alone can turn the baby away in the chair or prompt a disgusted voice", () => {
  // At ordinary fullness one 49 percent refusal draw follows the look, then script 1 of action 463.
  const baby = seatedBaby({dislikedFoods: "111", scripts: true, fullness: 50,
                           words: [0, 396, 396, 0, 396, 0, 196, 4, 8, 0, 16]});
  baby.hold([150, 85], "banana-food-jar");
  for (let update = 5; update <= 9; update++) baby.tick();
  assert.equal(baby.room.href, "#chair-444-4-0");
  assert.deepEqual(baby.words, []);
  const speaking = seatedBaby({dislikedFoods: "109", scripts: true, speech: true,
                               words: [0, 396, 396, 0, 396, 0, 0, 0, 0]});
  speaking.feed([150, 85]);
  for (let update = 5; update <= 8; update++) speaking.tick();
  assert.deepEqual(speaking.of("treat-eaten"), []);
  assert.deepEqual(speaking.of("baby-voice"), ["108"]);
});

function fullAtTheSpoon(draws, point = [150, 85]) {
  // Wait in state 25, sit again on update five, then test the next action on update nine. The look takes 0
  // and word 100 draws 25, so the baby stays in state 23. The head is at (150, 70).
  const baby = seatedBaby({words: [0, 396, 396, 0, 396, 0, 100, ...draws], fullness: 100, scripts: true});
  baby.hold(point, "banana-food-jar");
  for (let update = 5; update <= 9; update++) baby.tick();
  return baby;
}

test("a full baby can refuse food in front of its face and keep its mouth closed through the gesture", () => {
  // Two 49 percent draws, script 1 of action 463, the annoyed voice, its wait and the fifth script of 444.
  const baby = fullAtTheSpoon([196, 196, 4, 8, 0, 16]);
  assert.equal(baby.room.href, "#chair-444-4-0");
  assert.deepEqual(baby.of("baby-voice"), []);
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 0, 0); // Talk wait, then a successful mouth-opening draw on update 14.
  assert.equal(baby.tick(), "chair-444-4-1");
  assert.deepEqual(baby.of("baby-voice"), ["118"]);
  for (let frame = 2; frame < 7; frame++) assert.equal(baby.tick(), "chair-444-4-" + frame);
  assert.deepEqual(baby.of("spoon-bite"), []);
  assert.deepEqual(baby.words, []);
  baby.words.push(0, 100, 200);
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.words, []);
});

test("both refusal draws and the feeder's direction matter, and the third script sits again", () => {
  for (const [draws, point] of [[[200]], [[0, 200]], [[0, 0], [150, 55]]]) {
    const baby = fullAtTheSpoon(draws, point);
    assert.equal(baby.room.href, "#chair-sit-0");
    assert.deepEqual(baby.words, []);
  }
  const baby = fullAtTheSpoon([0, 0, 8, 0, 0, 4]);
  assert.equal(baby.room.href, "#chair-sit-0");
  baby.words.push(0, 0);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.deepEqual(baby.of("baby-voice"), ["108"]);
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.words, []);
});

test("an open mouth blocks the second refusal draw after the first one passes", () => {
  const baby = fullAtTheSpoon([200, 0, 100, 200, 0, 100, 200, 0, 0, 100, 0], [150, 120]);
  for (let update = 10; update <= 15; update++) baby.tick();
  assert.equal(baby.room.href, "#chair-sit-0");
  assert.deepEqual(baby.of("baby-voice"), []);
  assert.deepEqual(baby.words, []);
});

test("without a bite state 23 ends after more than 140 updates, and lifting the baby restores the spoon", () => {
  const baby = seatedBaby({words: Array(80).fill(0)});
  // The spoon 50 below the mouth stays offered: the mouth opens and stays open, and no bite follows.
  baby.hold([150, 135], "banana-food-jar");
  for (let update = 0; update < 3 + 139; update++) baby.tick();
  assert.equal(baby.of("spoon-restore").length, 0);
  baby.tick();
  assert.equal(baby.of("spoon-restore").length, 1);
  // Without a bite state 23 ends after more than 140 updates, and lifting the baby restores the spoon.
  for (let update = 0; update < 4; update++) baby.tick();
  baby.hold(null);
  baby.press(150, 95);
  assert.equal(baby.room.href, "#chair-lift-0");
  assert.equal(baby.of("spoon-restore").length, 2);
});

test("moving the bathtub updates the saved fallback positions of its floating bottle and ducky", () => {
  const records = openFrog(), bottleId = "nursery-milk-bottle", bottleKey = "babyz:Nursery:toy:" + bottleId;
  const k = bathHouse(records, {}), bottle = k.doc.getElementById(bottleId);
  k.nursery.append(k.chest);
  moveBottle(bottle, [300, 100]);
  k.bath.append(k.chest);
  k.take();
  moveBottle(bottle, [219, 125]);
  const duck = new FakeNode("g", {id: "ducky", dataset: {toyKind: "ducky", toySize: "45", room: "Clothes Closet"},
    attributes: {transform: "translate(-250 -270)"}, children: ["RestingA", "GrabbedA", "DroppedA"].map((name, i) =>
      image({toyFrame: name}, [290, 284, 20, 32], i ? "none" : null))});
  bindTrayToy({...k, scene: k.bath}, duck, true);
  const duckKey = "babyz:Clothes Closet:toy:" + duck.id;
  trayPointer(duck, "pointerdown", [50, 30], 10);
  trayPointer(duck, "pointermove", [165, 130], 40);
  trayPointer(duck, "pointerup", [165, 130], 70);
  assert.equal(duck.dataset.tubSlot, "0");
  const bottleBefore = JSON.parse(records.get(bottleKey)).rect;
  const duckBefore = JSON.parse(records.get(duckKey)).rect;

  trayPointer(k.tub, "pointerdown", [219, 155], 100);
  trayPointer(k.tub, "pointermove", [269, 155], 130);
  trayPointer(k.tub, "pointerup", [269, 155], 160);
  for (let step = 0; step < 5; step++) k.tick();

  const bottleAfter = JSON.parse(records.get(bottleKey));
  const duckAfter = JSON.parse(records.get(duckKey));
  assert.equal(bottleAfter.tub, 1);
  assert.equal(duckAfter.tub, 0);
  assert.equal(bottleAfter.rect[0] - bottleBefore[0], 50);
  assert.equal(duckAfter.rect[0] - duckBefore[0], 50);
});
