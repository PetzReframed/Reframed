// The Frog chest on the house page (babyz/rooms.md). The toy and its transfer across
// rooms are exercised separately in room-toys.test.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import {bindToyChest, chestSlot} from "../../web/babyz/chest.mjs";
import {memoryStorage} from "./kept-baby-fixture.mjs";

const slots = [[80, 134], [115, 134], [80, 136], [115, 136], [80, 138], [115, 138]];

test("chest slots use the original vertical term and the first slot tied at a whole pixel", () => {
  // At the hand, the first distance is sqrt(1 + 29 + 29), closer than 12.
  assert.equal(chestSlot([[710, 570], [723, 599]], new Map(), [711, 599]), 0);
  // A negative sum counts as zero. The second slot is one pixel away.
  assert.equal(chestSlot([[711, 601], [711, 598]], new Map(), [711, 599]), 0);
  // Truncating sqrt(118) and sqrt(100) gives 10 for both.
  assert.equal(chestSlot([[701, 590], [701, 599]], new Map(), [711, 599]), 0);
});

test("the Frog fills the nearest free slot in room coordinates and refuses a seventh toy", () => {
  const points = slots.map(([x, y]) => [631 + x, 465 + y]);
  const occupied = new Map();
  // The right column ties at zero. Across the gap the bottom two slots both
  // truncate to 34, closer than the top slot at 35.
  for (const index of [1, 3, 5, 2, 4, 0]) {
    assert.equal(chestSlot(points, occupied, [746, 599]), index);
    occupied.set(index, {});
  }
  assert.equal(chestSlot(points, occupied, [746, 599]), -1);
});

// A single chest with two frames per chewing group and one scene to receive toys.
function element(dataset = {}, attributes = {}) {
  return Object.assign(new EventTarget(), {
    dataset, children: [],
    getAttribute: name => attributes[name] ?? null,
    setAttribute(name, value) { attributes[name] = String(value); },
    removeAttribute(name) { delete attributes[name]; },
    append(child) {
      this.children.push(child);
      child.remove = () => { this.children = this.children.filter(node => node !== child); };
    },
  });
}

function frog(storage = memoryStorage()) {
  const doc = new EventTarget(), scene = element({room: "Nursery"}), items = element();
  const view = element({}, {viewBox: "0 0 1024 768"});
  const chest = element({chest: "Frog", rect: "631,465,804,645", toggle: "20,0,153,120", acceptClosed: "1",
                         openRect: "0,-52,173,180", openToggle: "30,-52,143,78", slots: JSON.stringify(slots)},
                        {transform: "translate(631 465)"});
  const frames = ["RestingA", "Belch", "Chomp", "DroppedA", "Open", "OpenFront"].flatMap(chestFrame =>
    (["Chomp", "Belch"].includes(chestFrame) ? ["0", "1"] : ["0"]).map(index => element({chestFrame, index})));
  view.id = "babyz-chest";
  view.getBoundingClientRect = () => ({left: 10, top: 20, width: 512, height: 384});
  doc.getElementById = id => id === view.id ? view : null;
  doc.createElementNS = () => element();
  doc.querySelectorAll = () => [];
  scene.querySelector = () => null;
  view.querySelector = selector => selector === "[data-chest]" ? chest : null;
  view.closest = selector => selector === ".scene" ? scene : null;
  chest.querySelector = selector => selector === "[data-chest-items]" ? items : null;
  chest.querySelectorAll = selector => selector === "[data-chest-frame]" ? frames : [];
  chest.setPointerCapture = () => {};
  const sounds = [], timers = [];
  doc.addEventListener("babyz-chest-sound", event => sounds.push(event.detail.sound));
  bindToyChest(doc, {localStorage: storage, Math: {random: () => 0},
                     setTimeout(callback) { timers.push(callback); return callback; }});
  const shown = () => frames.filter(frame => frame.getAttribute("visibility") === "visible")
    .map(frame => frame.dataset.chestFrame + frame.dataset.index);
  const key = key => chest.dispatchEvent(Object.assign(new Event("keydown"), {key}));
  const press = (type, x, y, node = chest) => node.dispatchEvent(Object.assign(new Event(type),
    {isPrimary: true, button: 0, pointerId: 1, clientX: 10 + x / 2, clientY: 20 + y / 2}));
  function send(type, data) {
    const attrs = {x: "-12", y: "-10", width: "24", height: "20", display: "none"};
    const frame = Object.assign(element({}, attrs), {cloneNode: () => element({}, {...attrs})});
    const detail = {...data, toy: element({toyKind: "rattle"}), frame};
    doc.dispatchEvent(new CustomEvent(type, {detail}));
    return detail;
  }
  const drop = (point = [680, 550]) => send("babyz-chest-drop", {point, hand: [746, 599], slot: null});
  const restore = slot => send("babyz-chest-restore", {slot, accepted: false});
  return {chest, scene, items, shown, key, press, drop, restore, sounds, tick: () => timers.shift()()};
}

test("a closed Frog checks the toy's point, chooses by the hand and chomps before belching", () => {
  const {chest, items, shown, drop, key, sounds, tick} = frog();
  assert.deepEqual(shown(), ["RestingA0"]);
  assert.equal(drop([804, 550]).slot, null);
  assert.equal(drop().slot, 1);
  assert.deepEqual(shown(), ["Chomp0"]);
  key("Enter");
  assert.equal(chest.getAttribute("aria-expanded"), "false");
  assert.equal(drop().slot, null);
  assert.equal(items.getAttribute("display"), "none");
  for (const frame of ["Chomp1", "Belch0", "Belch1", "RestingA0"]) {
    tick();
    assert.deepEqual(shown(), [frame]);
  }
  assert.deepEqual(sounds, ["chomp"]);
});

test("a full Frog keeps unavailable toys and frees a slot only after the room takes its toy", () => {
  const {chest, scene, items, shown, key, restore, drop, press, sounds} = frog();
  const first = restore(0);
  assert.equal(first.accepted, true);
  for (const invalid of [0, -1, 0.5, 6]) assert.equal(restore(invalid).accepted, false);
  for (let n = 1; n < slots.length; n++) restore(n);
  key("Enter");
  assert.equal(chest.getAttribute("aria-expanded"), "true");
  assert.deepEqual(shown(), ["Open0", "OpenFront0"]);
  assert.equal(items.children.length, 6);
  assert.equal(drop().slot, null);
  const take = () => press("pointerdown", 711, 537, items.children[0]);
  take();
  assert.equal(items.children.length, 6);
  let request;
  first.toy.addEventListener("babyz-chest-take", event => {
    request = event.detail;
    request.taken = true;
  });
  take();
  assert.equal(request.scene, scene);
  assert.equal(request.pointer.pointerId, 1);
  assert.equal(items.children.length, 5);
  // The open chest starts 52 pixels above the closed one.
  const item = drop([680, 413]);
  assert.equal(item.slot, 0);
  assert.equal(items.children.length, 6);
  assert.equal(items.children.at(-1).children[0].getAttribute("display"), null);
  assert.equal(item.frame.getAttribute("display"), "none");
  key(" ");
  assert.equal(chest.getAttribute("aria-expanded"), "false");
  assert.deepEqual(sounds, ["open", "noise", "close"]);
});

test("a cancelled drag restores the Frog and a release keeps the room-scaled position and frees the hand", () => {
  const storage = memoryStorage();
  const {chest, scene, press, shown, tick} = frog(storage);
  press("pointerdown", 680, 550);
  press("pointermove", 700, 560);
  assert.equal(scene.dataset.heldToy, "babyz-chest");
  assert.equal(chest.getAttribute("transform"), "translate(651 475)");
  press("pointercancel", 700, 560);
  assert.equal(chest.getAttribute("transform"), "translate(631 465)");
  assert.equal(scene.dataset.heldToy, undefined);
  press("pointerdown", 680, 550);
  press("pointermove", 700, 560);
  press("pointerup", 700, 560);
  assert.equal(scene.dataset.heldToy, undefined);
  assert.deepEqual(shown(), ["DroppedA0"]);
  tick();
  assert.deepEqual(shown(), ["RestingA0"]);
  press("pointerdown", 700, 560);
  press("pointerup", 700, 560);
  const again = frog(storage);
  assert.equal(again.chest.getAttribute("transform"), "translate(651 475)");
  assert.deepEqual(again.shown(), ["Open0", "OpenFront0"]);
});
