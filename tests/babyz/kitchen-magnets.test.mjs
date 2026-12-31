// The Kitchen's letters use the same hand as the other rooms. Exercise it with the working refrigerator door.
import assert from "node:assert/strict";
import test from "node:test";
import {restoreRoomToys} from "../../web/babyz/backup.mjs";
import {bindMovableToys} from "../../web/babyz/intercom.mjs";
import {bindKitchenFridge} from "../../web/babyz/kitchen-fridge.mjs";
import {memoryStorage} from "./kept-baby-fixture.mjs";
import {roomFile, roomRecord} from "./room-placements-fixture.mjs";

function element(dataset, attributes = {}) {
  const listeners = {};
  return {
    dataset,
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
    dispatchEvent(event) { for (const fn of listeners[event.type] ?? []) fn(event); },
    getAttribute(key) { return attributes[key] ?? null; },
    setAttribute(key, value) { attributes[key] = value; },
    removeAttribute(key) { delete attributes[key]; },
    querySelectorAll() { return []; },
  };
}

function kitchen({records = new Map(), second = false, placement, loose = false, largerOnly = false} = {}) {
  const timers = new Set(), sounds = [];
  const clock = {
    setTimeout(fn, delay) { assert.equal(delay, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    Math: {random: () => 0},
    localStorage: {getItem: key => records.get(key), setItem: (key, value) => records.set(key, value)},
  };
  const tick = () => {
    for (const fn of [...timers]) if (timers.delete(fn)) fn();
  };
  const doc = element({});
  const scene = element({room: "Kitchen", magnetZones: "71,15,253,71;90,100,248,368"});
  const surface = element({roomFloors: "410,410", floorCell: "512", roomMaterials: "00,00"});
  const svg = () => Object.assign(element({}), {
    viewBox: {baseVal: {width: 1024, height: 768}},
    getScreenCTM: () => ({inverse() {}}), createSVGPoint: () => ({matrixTransform() { return this; }}),
  });
  const view = svg(), fridge = svg();
  fridge.dataset = {open: "false", container: "0,85,298,448", opening: "75,85,298,448", closing: "0,85,42,448",
    freezerOpen: "false", freezerContainer: "1,0,293,86", freezerOpening: "60,0,293,86",
    freezerClosing: "1,0,42,86;252,0,293,86"};
  fridge.closest = () => scene;
  fridge.querySelector = () => null;
  scene.querySelector = selector => ({"#kitchen-fridge": fridge, "[data-room-floors]": surface})[selector] ?? null;
  // The two Bs' artwork origins. B2 shifts two pixels left and up when it sticks.
  const raw = second ? [[297, 298, 21, 30], [298, 300, 22, 30], [299, 335, 22, 16]]
    : [[298, 300, 24, 31], [297, 299, 27, 32], [299, 342, 27, 15]];
  const frames = [];
  for (const [group, [x, y, width, height]] of [
    ["Stuck", raw[0]], ["GrabbedA", raw[1]], ["DroppedA", raw[1]], ["DroppedA", raw[2]], ["RestingA", raw[2]],
  ]) {
    const visible = group === (loose ? "RestingA" : "Stuck");
    frames.push(element({toyFrame: group}, {x, y, width, height, display: visible ? null : "none"}));
  }
  const data = {room: "Kitchen", toyKind: "kitchen-magnet", magnet: loose ? "loose" : "fridge"};
  if (largerOnly) {
    data.largerOnly = "";
    view.setAttribute("display", "none");
  }
  if (placement) Object.assign(data, {placement, friction: "66", elasticity: "44"});
  const letter = element(data, {transform: loose ? "translate(0 80)" : "translate(-176 -190)"});
  Object.assign(letter, {
    id: second ? "kitchen-magnet-b2" : "kitchen-magnet-b1", ownerDocument: doc, ownerSVGElement: view,
    closest: selector => selector === ".scene" ? scene : view,
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; },
    querySelectorAll: selector => frames.filter(f => selector === '[data-toy-frame="' + f.dataset.toyFrame + '"]'),
    setPointerCapture(id) { this.captured = id; },
  });
  for (const action of ["pickup", "drop", "contact"]) {
    letter.addEventListener("babyz-kitchen-magnet-" + action, () => sounds.push(action));
  }
  doc.getElementById = id => id === "kitchen-fridge" ? fridge : null;
  doc.querySelectorAll = selector => {
    if (selector === "[data-fridge-shown]" && view.dataset.fridgeShown) return [view];
    if (selector === "[data-freezer-shown]" && view.dataset.freezerShown) return [view];
    return selector.includes("[role=button]") && letter.dataset.bound === undefined ? [letter] : [];
  };
  bindKitchenFridge(doc, clock);
  // A house can include the shared module more than once.
  bindMovableToys(doc, clock);
  bindMovableToys(doc, clock);
  const key = "babyz:Kitchen:toy:" + letter.id + (placement ? ":" + placement : "");
  const press = (type, clientX, clientY, timeStamp = 0, target = letter) => {
    const event = {type, target, clientX, clientY, timeStamp, pointerId: 3, pointerType: "touch", isPrimary: true, button: 0};
    target.dispatchEvent(event);
    if (type === "pointerdown" && target !== scene) scene.dispatchEvent(event);
  };
  return {
    view, letter, scene, fridge, sounds, timers, tick, press, records, key,
    door: (x, y = 140) => press("pointerdown", x, y, 0, scene),
    shown: () => frames.filter(f => f.getAttribute("display") !== "none").map(f => f.dataset.toyFrame),
    position: () => letter.getAttribute("transform"), kept: () => JSON.parse(records.get(key)),
  };
}

test("a press lifts the letter instead of opening the door and a fast release can stick on either door", () => {
  const k = kitchen();
  k.press("pointerdown", 130, 120);
  assert.equal(k.fridge.dataset.open, "false");
  assert.equal(k.scene.dataset.heldToy, k.letter.id);
  assert.equal(k.letter.captured, 3);
  assert.deepEqual(k.shown(), ["GrabbedA"]);
  assert.equal(k.position(), "translate(-170 -180)");
  // The hand is left of the freezer's inset. The held frame's centre lands exactly on its left edge.
  k.press("pointerup", 61, 25, 80);
  assert.deepEqual(k.kept(), {rect: [59, 25, 83, 56], stuck: true, friction: 70, elasticity: 45});
  assert.deepEqual(k.sounds, ["pickup"]);
  assert.equal(k.timers.size, 0);
  const again = kitchen({records: k.records});
  assert.equal(again.position(), "translate(-239 -275)");
  again.door(110);
  assert.equal(again.fridge.dataset.open, "true");
  assert.equal(again.view.getAttribute("display"), null);
  again.door(10);
  again.press("pointerdown", 63, 28);
  // At the top-left corner of the refrigerator's inset.
  again.press("pointerup", 80, 85, 80);
  assert.deepEqual(again.kept().rect, [78, 85, 102, 116]);
  assert.deepEqual(again.shown(), ["Stuck"]);
  again.door(110);
  assert.equal(again.view.getAttribute("display"), "none");
  again.door(10);
  assert.equal(again.view.getAttribute("display"), null);
  assert.deepEqual(again.shown(), ["Stuck"]);
});

test("Restore places the host's first B on the freezer and the loose second B at its floor rectangle", async () => {
  const storage = memoryStorage();
  const open = second => kitchen({records: storage.values, largerOnly: true, second});
  const letters = [open(false).letter, open(true).letter];
  const doc = {getElementById: id => letters.find(letter => letter.id === id) ?? null, querySelectorAll: () => []};
  // Only a stuck magnet uses the extra draw point. Each starts with a hidden Stuck model in this layout.
  function magnet(letter, stuck, rect) {
    const record = roomRecord("Kitchen Magnet", rect, {session: letter + 1, friction: 72, elasticity: 49});
    [33, stuck, letter, 100, 40].forEach((value, index) => record.setInt32(0x2bc + index * 4, value, true));
    return record;
  }
  const file = roomFile("Kitchen", magnet(0, 1, [200, 190, 224, 221]), magnet(1, 0, [500, 394, 522, 410]));
  await restoreRoomToys({doc, file, storage, confirm: () => true});
  const stuck = open(false), loose = open(true);
  assert.deepEqual(stuck.kept().rect, [88, 25, 112, 56]);
  assert.equal(stuck.kept().stuck, true);
  assert.equal(stuck.position(), "translate(-210 -275)");
  assert.deepEqual(stuck.shown(), ["Stuck"]);
  assert.equal(stuck.view.dataset.freezerShown, "shut");
  stuck.door(100, 40);
  assert.equal(stuck.view.getAttribute("display"), "none");
  assert.deepEqual(loose.kept().rect, [500, 394, 522, 410]);
  assert.equal(loose.kept().stuck, false);
  assert.equal(loose.position(), "translate(201 59)");
  assert.deepEqual(loose.shown(), ["RestingA"]);
  assert.equal(loose.view.getAttribute("display"), null);
  loose.press("pointerdown", 510, 402);
  assert.equal(loose.scene.dataset.heldToy, loose.letter.id);
});

test("changing to the smaller house keeps the two Bs apart on the freezer and the floor", () => {
  const first = kitchen();
  first.press("pointerdown", 130, 120);
  first.press("pointerup", 100, 25, 80);
  first.door(100, 40);
  const {records} = first;
  records.set("babyz:Kitchen:toy:kitchen-magnet-b2", JSON.stringify({rect: [500, 642, 522, 658], stuck: false}));
  const stuck = kitchen({records, largerOnly: true});
  assert.equal(stuck.view.dataset.freezerShown, "shut");
  assert.equal(stuck.view.getAttribute("display"), "none");
  stuck.door(10, 40);
  assert.equal(stuck.view.getAttribute("display"), null);
  assert.equal(stuck.position(), first.position());
  const loose = kitchen({records, largerOnly: true, second: true});
  assert.equal(loose.view.getAttribute("display"), null);
  assert.equal(loose.position(), "translate(201 307)");
  assert.deepEqual(loose.shown(), ["RestingA"]);
  loose.door(100);
  assert.equal(loose.view.getAttribute("display"), null);
  loose.press("pointerdown", 510, 650);
  assert.equal(loose.scene.dataset.heldToy, loose.letter.id);
});

test("the smaller Kitchen leaves untouched or invalid letters hidden even after both doors close", () => {
  for (const saved of [null, {stuck: true, rect: [0, 0, 1, 1]}, {stuck: "0", rect: [59, 25, 83, 56]}]) {
    const records = new Map();
    if (saved) records.set("babyz:Kitchen:toy:kitchen-magnet-b1", JSON.stringify(saved));
    const k = kitchen({records, largerOnly: true});
    assert.equal(k.view.getAttribute("display"), "none");
    assert.equal(k.view.dataset.fridgeShown, undefined);
    assert.equal(k.view.dataset.freezerShown, undefined);
    k.door(100, 40);
    k.door(10, 40);
    k.door(100);
    k.door(10);
    assert.equal(k.view.getAttribute("display"), "none");
    assert.equal(k.timers.size, 0);
  }
});

test("restored cold doors hide letters according to their saved attachment", () => {
  const k = kitchen();
  k.press("pointerdown", 130, 120);
  k.press("pointerup", 100, 25, 80);
  k.door(100, 40);
  const next = kitchen({records: k.records});
  assert.equal(next.fridge.dataset.freezerOpen, "true");
  assert.equal(next.view.dataset.freezerShown, "shut");
  assert.equal(next.view.getAttribute("display"), "none");
  next.door(10, 40);
  assert.equal(next.view.getAttribute("display"), null);
  next.door(100);
  const last = kitchen({records: k.records});
  assert.equal(last.fridge.dataset.open, "true");
  assert.equal(last.view.getAttribute("display"), null);
});

test("the freezer's strips hide only its own letters and both doors can open at once", () => {
  const k = kitchen();
  k.press("pointerdown", 130, 120);
  k.press("pointerup", 100, 25, 80);
  assert.equal(k.view.dataset.freezerShown, "shut");
  k.door(59, 40);
  assert.equal(k.fridge.dataset.freezerOpen, "false");
  k.door(60, 40);
  assert.equal(k.fridge.dataset.freezerOpen, "true");
  assert.equal(k.fridge.dataset.open, "false");
  assert.equal(k.view.getAttribute("display"), "none");
  k.door(150, 85);
  assert.equal(k.fridge.dataset.open, "true");
  k.door(42, 40);
  k.door(251, 40);
  assert.equal(k.fridge.dataset.freezerOpen, "true");
  k.door(252, 40);
  assert.equal(k.fridge.dataset.open, "true");
  assert.equal(k.fridge.dataset.freezerOpen, "false");
  assert.equal(k.view.getAttribute("display"), null);
  k.door(100, 40);
  k.door(41, 40);
  assert.equal(k.fridge.dataset.freezerOpen, "false");
});

test("a letter released over an open freezer falls in front of it", () => {
  const k = kitchen();
  k.door(200, 40);
  assert.equal(k.view.getAttribute("display"), null);
  k.press("pointerdown", 130, 120);
  k.press("pointerup", 100, 25, 80);
  assert.deepEqual(k.shown(), ["DroppedA"]);
  assert.equal(k.kept().stuck, false);
  assert.equal(k.view.dataset.freezerShown, undefined);
  assert.equal(k.view.dataset.fridgeShown, undefined);
});

test("neither inset accepts its right or bottom edge, even with the door shut", () => {
  for (const [x, y] of [[243, 25], [90, 56], [238, 120], [90, 353]]) {
    const k = kitchen();
    k.press("pointerdown", x, y);
    k.press("pointerup", x, y, 80);
    assert.deepEqual(k.shown(), ["DroppedA"]);
    assert.equal(k.kept().stuck, false);
    assert.equal(k.view.dataset.fridgeShown, undefined);
  }
});

test("a loose letter released over the open refrigerator falls, sounds and keeps its floor position", () => {
  const k = kitchen({loose: true});
  k.door(160);
  k.press("pointerdown", 304, 425);
  k.press("pointermove", 120, 140, 80);
  k.press("pointerup", 120, 140, 160);
  assert.deepEqual(k.shown(), ["DroppedA"]);
  assert.deepEqual(k.sounds, ["pickup", "drop"]);
  assert.equal(k.view.getAttribute("display"), null);
  assert.equal(k.kept().stuck, false);
  for (let i = 0; k.timers.size && i < 100; i++) k.tick();
  assert.equal(k.timers.size, 0);
  assert.ok(k.sounds.includes("contact"));
  assert.deepEqual(k.shown(), ["RestingA"]);
  assert.ok(k.kept().rect[3] >= 410);
  const again = kitchen({records: k.records});
  assert.deepEqual(again.shown(), ["RestingA"]);
  assert.equal(again.position(), k.position());
  again.door(180);
  assert.equal(again.view.getAttribute("display"), null);
});

test("a cancelled take restores the door tie and saved letters keep distinct positions and imported bounce", () => {
  const k = kitchen({placement: "122,110,146,141,66,44,s1"});
  k.press("pointerdown", 130, 120);
  k.press("pointermove", 410, 520);
  k.press("pointercancel", 410, 520);
  assert.equal(k.position(), "translate(-176 -190)");
  assert.deepEqual(k.shown(), ["Stuck"]);
  assert.equal(k.records.size, 0);
  k.door(100);
  assert.equal(k.view.getAttribute("display"), "none");
  k.door(10);
  k.press("pointerdown", 130, 120);
  k.press("pointerup", 141, 132, 80);
  assert.deepEqual(k.kept(), {rect: [139, 132, 163, 163], stuck: true, friction: 66, elasticity: 44});
  const other = kitchen({records: k.records});
  assert.equal(other.position(), "translate(-176 -190)");
});

test("a magnet taken from the hand uses the same grip and comes loose when the baby lets go", () => {
  const k = kitchen();
  assert.equal(k.letter.dataset.toyHold, "300,300");
  k.press("pointerdown", 130, 120);
  const doc = k.letter.ownerDocument;
  doc.dispatchEvent({type: "babyz-toy-baby-hold", detail: {toy: k.letter.id, offered: true}});
  assert.equal(k.scene.dataset.heldToy, undefined);
  assert.equal(k.view.dataset.fridgeShown, undefined);
  assert.deepEqual(k.shown(), ["GrabbedA"]);
  k.letter.setAttribute("transform", "translate(207 304)");
  doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {toy: k.letter.id}});
  k.tick();
  k.tick();
  assert.deepEqual(k.shown(), ["RestingA"]);
  assert.deepEqual(k.kept().rect, [506, 646, 533, 661]);
  assert.equal(k.kept().stuck, false);
});

test("a letter shifted outside the inset by its Stuck frame comes loose on the third update", () => {
  const k = kitchen({second: true});
  k.press("pointerdown", 130, 120);
  k.press("pointerup", 81, 90, 80);
  assert.equal(k.kept().stuck, true);
  k.tick();
  k.tick();
  assert.deepEqual(k.shown(), ["Stuck"]);
  k.tick();
  assert.deepEqual(k.shown(), ["DroppedA"]);
  assert.equal(k.kept().stuck, false);
  assert.equal(k.view.dataset.fridgeShown, undefined);
});

test("a bad saved attachment or rectangle leaves the prepared magnet on its own door", () => {
  const key = "babyz:Kitchen:toy:kitchen-magnet-b1";
  for (const saved of [{stuck: false, rect: [0, 0, 24, 31]}, {stuck: "0", rect: [0, 0, 24, 31]}]) {
    const k = kitchen({records: new Map([[key, JSON.stringify(saved)]])});
    assert.deepEqual(k.shown(), ["Stuck"]);
    assert.equal(k.position(), "translate(-176 -190)");
    assert.equal(k.view.dataset.fridgeShown, "shut");
  }
});
