// The travelling chests on the house page (babyz/rooms.md). The toy and its transfer across
// rooms are exercised separately in room-toys.test.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import {bindToyChest, chestSlot} from "../../web/babyz/chest.mjs";
import {bindToyMotion} from "../../web/babyz/intercom.mjs";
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

function element(dataset = {}, attributes = {}) {
  return Object.assign(new EventTarget(), {
    dataset, children: [], style: {},
    getAttribute: name => attributes[name] ?? null,
    setAttribute(name, value) { attributes[name] = String(value); },
    removeAttribute(name) { delete attributes[name]; },
    append(child) {
      this.children.push(child);
      child.remove = () => { this.children = this.children.filter(node => node !== child); };
    },
  });
}

// The Frog's prepared hit boxes and two authored alternatives of different sizes.
// Chewing groups are shortened to two frames to expose the order of the transitions.
function group(chestData, places, extra, sounds) {
  const items = element();
  const chest = element({...chestData, slots: JSON.stringify(places), sounds: JSON.stringify(sounds)},
                        {transform: "translate(631 465)", "aria-expanded": "false"});
  if (chestData.chest !== "Frog") chest.setAttribute("display", "none");
  const frames = ["RestingA", ...extra, "DroppedA", "Open", "OpenFront"].flatMap(chestFrame =>
    (["Chomp", "Belch"].includes(chestFrame) ? ["0", "1"] : ["0"]).map(index => element({chestFrame, index})));
  chest.querySelector = selector => selector === "[data-chest-items]" ? items : null;
  chest.querySelectorAll = selector => selector === "[data-chest-frame]" ? frames : [];
  chest.setPointerCapture = () => {};
  const shown = () => frames.filter(frame => frame.getAttribute("visibility") === "visible")
    .map(frame => frame.dataset.chestFrame + frame.dataset.index);
  return {chest, items, shown};
}

function house(storage = memoryStorage(), multiple = false, form = null) {
  const doc = new EventTarget(), scene = element({room: "Nursery"});
  const view = element({}, {viewBox: "0 0 1024 768"});
  const models = {};
  const choice = multiple ? element() : null;
  if (multiple) {
    choice.value = "Frog";
    models.Chest = group({chest: "Chest", rect: "631,465,784,609", toggle: "0,0,153,60", acceptClosed: "0",
                          openRect: "0,-36,153,144", openToggle: "0,-36,153,34"},
                         [[64, 107], [89, 107], [77, 109], [102, 109]], ["GrabbedA"],
                         {open: 3, close: 4, pickup: 2, drop: 4});
  }
  models.Frog = group({chest: "Frog", rect: "631,465,804,645", toggle: "20,0,153,120", acceptClosed: "1",
                       openRect: "0,-52,173,180", openToggle: "30,-52,143,78"},
                      slots, ["Belch", "Chomp"], {open: 5, close: 5, chomp: 5, noise: 6});
  if (multiple) {
    models.Hippo = group({chest: "Hippo", rect: "631,465,824,665", toggle: "0,0,193,120", acceptClosed: "1",
                          openRect: "0,-20,193,200", openToggle: "0,-20,193,150"},
                         [[70, 186], [100, 183], [130, 180], [75, 188], [105, 185], [135, 182],
                          [80, 190], [110, 187], [140, 184]], ["GrabbedA", "RestingEar", "GrabEar", "Chomp"],
                         {open: 6, close: 5, chomp: 6, noise: 9});
  }
  const groups = Object.values(models).map(model => model.chest);
  const previews = multiple ? Object.keys(models).map(chestPreview =>
    ({dataset: {chestPreview}, hidden: chestPreview !== "Frog"})) : [];
  const choose = name => {
    choice.value = name;
    choice.dispatchEvent(new Event("change"));
  };
  const selected = () => models[choice?.value ?? "Frog"].chest;
  view.id = "babyz-chest";
  view.getBoundingClientRect = () => ({left: 10, top: 20, width: 512, height: 384});
  const field = element();
  const paragraph = element();
  if (form) choice.closest = selector => selector === "p" ? paragraph : null;
  doc.getElementById = id => id === view.id ? view : id === "babyz-chest-choice" ? choice :
    id === "house-options-form" ? form : id === "house-options-chest" ? field : null;
  doc.createElementNS = () => element();
  doc.querySelectorAll = selector => selector === "[data-chest-preview]" ? previews : [];
  scene.querySelector = () => null;
  view.querySelectorAll = selector => selector === "[data-chest]" ? groups : [];
  view.closest = selector => selector === ".scene" ? scene : null;
  const sounds = [], timers = new Set();
  doc.addEventListener("babyz-chest-sound", event => sounds.push(event.detail.sound));
  const clock = {localStorage: storage, Math: {random: () => 0},
    setTimeout(callback) { timers.add(callback); return callback; },
    clearTimeout(callback) { timers.delete(callback); }};
  bindToyChest(doc, clock);
  const key = key => selected().dispatchEvent(Object.assign(new Event("keydown"), {key}));
  const press = (type, x, y, node = selected(), time = 0, pointerType = "mouse") => {
    const {left, top, width, height} = view.getBoundingClientRect();
    const event = Object.defineProperty(new Event(type, {cancelable: true}), "timeStamp", {value: time});
    node.dispatchEvent(Object.assign(event, {isPrimary: true, button: 0, pointerId: 1, pointerType,
      clientX: left + x * width / 1024, clientY: top + y * height / 768,
      stopPropagation() { this.stopped = true; }}));
    return event;
  };
  function send(type, data, height = 20) {
    const attrs = {x: "-12", y: "-10", width: "24", height: String(height), display: "none"};
    const frame = Object.assign(element({}, attrs), {cloneNode: () => element({}, {...attrs})});
    const detail = {...data, toy: element({toyKind: "rattle"}), frame};
    doc.dispatchEvent(new CustomEvent(type, {detail}));
    return detail;
  }
  const drop = (point = [680, 550]) => send("babyz-chest-drop", {point, hand: [746, 599], slot: null});
  const restore = (slot, height) => send("babyz-chest-restore", {slot, accepted: false}, height);
  function tick() {
    for (const task of [...timers]) if (timers.delete(task)) task();
  }
  return {...models.Frog, models, doc, view, scene, choice, previews, choose, key, press, drop, restore, sounds,
          clock, timers, tick};
}

test("the travelling chest publishes its room bounds and takes a baby's nudge unless held", () => {
  const storage = memoryStorage();
  const {view, key, press} = house(storage);
  const bump = () => view.dispatchEvent(new CustomEvent("babyz-chest-bump", {detail: {dx: 1, dy: -1}}));
  assert.equal(view.dataset.drawRect, "631,465,804,645");
  press("pointerdown", 710, 480);
  bump();
  assert.equal(view.dataset.drawRect, "631,465,804,645");
  press("pointercancel", 710, 480);
  key("Enter");
  assert.equal(view.dataset.drawRect, "631,413,804,645");
  bump();
  assert.equal(view.dataset.drawRect, "632,412,805,644");
  assert.equal(house(storage).view.dataset.drawRect, "632,412,805,644");
});

test("a closed Frog checks the toy's point, chooses by the hand and chomps before belching", () => {
  const {chest, items, shown, drop, key, sounds, tick} = house();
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

test("the chest sends event 1 only for an accepted hand drop and names the copy put away", () => {
  const {doc, drop, key, restore} = house(), heard = [];
  doc.addEventListener("babyz-event-to-all", ({detail}) => heard.push(detail));
  key("Enter");
  assert.equal(restore(0).accepted, true);
  assert.equal(drop([804, 550]).slot, null);
  const accepted = drop();
  assert.equal(accepted.slot, 5); // The open Frog raises the slots by 52 pixels.
  for (let i = 1; i < accepted.slot; i++) restore(i);
  assert.equal(drop().slot, null);
  assert.equal(heard.length, 1);
  assert.equal(heard[0].event, 1);
  assert.equal(heard[0].toy, accepted.toy);
  assert.equal(heard[0].fromHand, true);
});

test("the Towel sits low in its slot and comes out in the room the Frog has reached", () => {
  const {doc, key, view, items, press} = house();
  key("Enter");
  // The Towel's AwayA is 54 by 17. Both halves of its height truncate to eight.
  const attrs = {x: "0", y: "0", width: "54", height: "17"};
  const frame = Object.assign(element({}, attrs), {cloneNode: () => element({}, {...attrs})});
  const toy = element({toyKind: "towel"});
  const detail = {toy, frame, point: [711, 547], hand: [711, 547], slot: null};
  doc.dispatchEvent(new CustomEvent("babyz-chest-drop", {detail}));
  assert.equal(detail.slot, 0);
  const [stored] = items.children;
  assert.equal(stored.getAttribute("transform"), "translate(53 66)");
  const kitchen = element({room: "Kitchen"});
  kitchen.querySelector = () => null;
  view.closest = selector => selector === ".scene" ? kitchen : null;
  let destination;
  toy.addEventListener("babyz-chest-take", event => {
    destination = event.detail.scene;
    event.detail.taken = true;
  });
  press("pointerdown", 711, 540, stored);
  assert.equal(destination, kitchen);
  assert.equal(items.children.length, 0);
});

test("a full Frog keeps unavailable toys and frees a slot only after the room takes its toy", () => {
  const {doc, chest, scene, items, shown, key, restore, drop, press, sounds} = house();
  let full = 0;
  doc.addEventListener("babyz-chest-full", () => full++);
  const first = restore(0);
  assert.equal(first.accepted, true);
  for (const invalid of [0, -1, 0.5, 6]) assert.equal(restore(invalid).accepted, false);
  for (let n = 1; n < slots.length; n++) restore(n);
  key("Enter");
  assert.equal(chest.getAttribute("aria-expanded"), "true");
  assert.deepEqual(shown(), ["Open0", "OpenFront0"]);
  assert.equal(items.children.length, 6);
  assert.equal(drop().slot, null);
  assert.equal(full, 1);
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
  const {chest, scene, press, shown, tick} = house(storage);
  press("pointerdown", 710, 480);
  press("pointermove", 730, 490);
  assert.equal(scene.dataset.heldToy, "babyz-chest");
  assert.equal(chest.getAttribute("transform"), "translate(651 475)");
  press("pointercancel", 730, 490);
  assert.equal(chest.getAttribute("transform"), "translate(631 465)");
  assert.equal(scene.dataset.heldToy, undefined);
  press("pointerdown", 710, 480);
  press("pointermove", 730, 490);
  press("pointerup", 730, 490);
  assert.equal(scene.dataset.heldToy, undefined);
  assert.deepEqual(shown(), ["DroppedA0"]);
  tick();
  assert.deepEqual(shown(), ["RestingA0"]);
  press("pointerdown", 700, 560);
  press("pointerup", 700, 560);
  const again = house(storage);
  assert.equal(again.chest.getAttribute("transform"), "translate(651 475)");
  assert.deepEqual(again.shown(), ["Open0", "OpenFront0"]);
});

test("each closed chest offers a grip on the top strip, a wider lid and no grip on its body", () => {
  for (const name of ["Frog", "Hippo", "Chest"]) {
    const {models, view, choose, press, scene} = house(memoryStorage(), true);
    choose(name);
    const {chest} = models[name], rect = view.dataset.drawRect;
    const [x, y, right, bottom] = rect.split(",").map(Number);
    for (const [a, b, cursor] of [[x + 50, y, "grab"], [right - 51, y + 29, "grab"],
      [x + 49, y, "pointer"], [right - 50, y + 29, "pointer"], [x + 50, y + 30, "pointer"],
      [x + 65, bottom - 1, "default"]]) {
      press("pointerenter", a, b);
      assert.equal(chest.style.cursor, cursor, name);
      const down = press("pointerdown", a, b);
      assert.ok(down.stopped && down.defaultPrevented, "the cabinet behind the chest must not receive the press");
      if (cursor === "grab") {
        assert.equal(scene.dataset.heldToy, view.id);
        assert.equal(chest.style.cursor, "grabbing");
        press("pointercancel", a, b);
      } else {
        assert.equal(scene.dataset.heldToy, undefined);
        press("pointermove", a + 20, b);
        press("pointerup", a + 20, b);
      }
      assert.equal(view.dataset.drawRect, rect);
      assert.equal(chest.getAttribute("aria-expanded"), "false");
    }
    press("pointerdown", x + 70, y + 10);
    press("pointerup", x + 70, y + 10);
    assert.equal(chest.getAttribute("aria-expanded"), "true");
    const [left, top] = view.dataset.drawRect.split(",").map(Number);
    press("pointermove", left + 70, top + 10);
    assert.equal(chest.style.cursor, "pointer");
    press("pointerdown", left + 70, top + 10);
    assert.equal(scene.dataset.heldToy, undefined);
    press("pointerup", left + 70, top + 10);
    assert.equal(chest.getAttribute("aria-expanded"), "false");
  }
});

test("the touch grip grows inside the lid at phone size and allows drift during a tap", () => {
  for (const width of [1024, 512, 375]) {
    const {models, view, choose, press, scene} = house(memoryStorage(), true);
    choose("Chest");
    const {chest} = models.Chest;
    view.getBoundingClientRect = () => ({left: 10, top: 20, width, height: width * 3 / 4});
    const [x, y] = view.dataset.drawRect.split(",").map(Number);
    const point = (type, a, b, tool = "touch") => press(type, x + a, y + b, chest, 0, tool);
    const last = width === 1024 ? 29 : width === 512 ? 47 : 59;
    const first = width === 375 ? 44 : 50;
    for (const [a, b, tool] of [[first - 1, last], [first, last + 1], [70, 30, "pen"]]) {
      point("pointerdown", a, b, tool);
      assert.equal(scene.dataset.heldToy, undefined);
      point("pointercancel", a, b, tool);
    }
    point("pointerdown", first, last);
    assert.equal(scene.dataset.heldToy, view.id);
    point("pointermove", first + 20, last);
    assert.equal(view.dataset.drawRect.split(",")[0], String(x + 20));
    point("pointercancel", first + 20, last);
    // Four CSS pixels of drift still give a tap on the grip at each scale.
    point("pointerdown", 70, 12);
    point("pointerup", 70 + Math.round(4 * 1024 / width), 12);
    assert.equal(scene.dataset.heldToy, undefined);
    assert.equal(chest.getAttribute("aria-expanded"), "true");
    assert.equal(view.dataset.drawRect.split(",")[0], String(x));
  }
});

function movingHouse() {
  const page = house(memoryStorage(), true);
  const {scene, doc, clock, chest, timers, tick} = page;
  const floor = height => selector => selector === "[data-room-floors]" ? {dataset: {
    roomFloors: String(height), roomMaterials: "0", floorCell: "1024", roomLedges: "0,250,1024,300",
  }} : null;
  scene.querySelector = floor(500);
  const drop = chest.querySelectorAll("[data-chest-frame]").find(frame => frame.dataset.chestFrame === "DroppedA");
  for (const [name, value] of Object.entries({x: 0, y: -18, width: 174, height: 180})) drop.setAttribute(name, value);
  bindToyMotion(doc, clock);
  function settle() {
    for (let i = 0; i < 60 && timers.size; i++) tick();
    assert.equal(timers.size, 0);
  }
  return {...page, settle, floor, bounds: () => page.view.dataset.drawRect.split(",").map(Number)};
}

test("a loaded Frog dropped on a ledge falls past it and the next visit keeps the landing place", () => {
  const {restore, press, view, bounds, settle, clock, items, key, sounds} = movingHouse();
  restore(0);
  const slot = items.children[0];
  press("pointerdown", 710, 480);
  press("pointermove", 210, 103, undefined, 30);
  press("pointerup", 210, 103, undefined, 60);
  assert.deepEqual(bounds(), [131, 70, 305, 250]);
  settle();
  assert.ok(bounds()[3] >= 520 && bounds()[3] < 590);
  assert.equal(view.dataset.moving, undefined);
  assert.equal(view.dataset.fall, undefined);
  assert.deepEqual(sounds, ["noise", "noise"]); // The Frog draws pickup and drop from the same bank.
  assert.equal(house(clock.localStorage).view.dataset.drawRect, view.dataset.drawRect);
  key("Enter");
  assert.equal(items.getAttribute("display"), "inline");
  assert.equal(items.children[0], slot);
});

test("each chest limits a fast throw to 15 and slides with friction 70", () => {
  for (const name of ["Frog", "Hippo", "Chest"]) {
    const {choose, press, tick, settle, bounds, view} = movingHouse();
    choose(name);
    const [x, y] = bounds();
    press("pointerdown", x + 65, y + 15);
    press("pointermove", x + 165, y + 15, undefined, 30);
    press("pointerup", x + 165, y + 15, undefined, 30);
    assert.equal(view.dataset.moving, "");
    tick();
    assert.equal(bounds()[0], x + 115);
    tick();
    assert.equal(bounds()[0], x + 119);
    settle();
    assert.equal(bounds()[0], x + 121);
    assert.equal(bounds()[1], y);
  }
});

test("catching the dropping chest stops it and lost capture resumes just the interrupted fall", () => {
  const {press, tick, bounds, settle, view, timers} = movingHouse();
  press("pointerdown", 710, 480);
  press("pointermove", 210, 103, undefined, 30);
  press("pointerup", 210, 103, undefined, 60);
  press("pointerdown", 210, 90, undefined, 75);
  press("pointermove", 390, 140, undefined, 105);
  const caught = view.dataset.drawRect;
  tick();
  assert.equal(timers.size, 0);
  assert.equal(view.dataset.drawRect, caught);
  press("lostpointercapture", 390, 140, undefined, 120);
  assert.deepEqual(bounds(), [131, 88, 304, 268]);
  settle();
  assert.ok(bounds()[3] >= 520);
  assert.ok(bounds()[0] < 155);
});

test("a travelling chest leaves its old room's timer and lands on the new floor even on a solo visit", () => {
  for (const type of ["babyz-room-enter", "babyz-house-visit"]) {
    const {press, tick, settle, bounds, timers, doc, view, floor} = movingHouse();
    press("pointerdown", 710, 480);
    press("pointermove", 510, 105, undefined, 30);
    press("pointerup", 510, 105, undefined, 60);
    tick();
    const next = element({room: "Playroom"});
    next.querySelector = floor(380);
    view.closest = () => next;
    doc.dispatchEvent(new Event(type));
    assert.equal(timers.size, 1);
    settle();
    assert.ok(bounds()[3] >= 400 && bounds()[3] < 480);
  }
});

function assertSelected(page, name) {
  assert.equal(page.choice.value, name);
  assert.deepEqual(page.previews.filter(image => !image.hidden).map(image => image.dataset.chestPreview), [name]);
  for (const [kind, model] of Object.entries(page.models)) {
    assert.equal(model.chest.getAttribute("display") !== "none", kind === name);
  }
}

test("selecting a ToyChest in General Options applies live immediately and Cancel restores the opening chest", () => {
  const form = new EventTarget(), storage = memoryStorage(), page = house(storage, true, form);
  form.dispatchEvent(new Event("babyz-options-open"));
  page.choose("Hippo");
  assertSelected(page, "Hippo");
  form.dispatchEvent(new Event("babyz-options-cancel"));
  assertSelected(page, "Frog");
  form.dispatchEvent(new Event("babyz-options-open"));
  page.choose("Chest");
  form.dispatchEvent(new Event("submit"));
  assertSelected(page, "Chest");
  assertSelected(house(storage, true), "Chest");
});

test("the red Chest needs an open lid, accepts four toys and uses its own pickup and drop sounds", () => {
  const page = house(memoryStorage(), true);
  const {models: {Chest}, choose, key, press, drop, tick, sounds} = page;
  choose("Chest");
  assertSelected(page, "Chest");
  assert.equal(drop().slot, null);
  assert.equal(Chest.items.children.length, 0);
  assert.deepEqual(sounds, []);
  press("pointerdown", 710, 490);
  press("pointermove", 720, 490);
  assert.deepEqual(Chest.shown(), ["GrabbedA0"]);
  press("pointerup", 720, 490);
  tick();
  key("Enter");
  const places = Array.from({length: 4}, () => drop().slot);
  assert.deepEqual(places.sort(), [0, 1, 2, 3]);
  assert.equal(drop().slot, null);
  assert.equal(Chest.items.children.length, 4);
  key(" ");
  assert.deepEqual(sounds, ["pickup", "drop", "open", "drop", "close"]);
});

test("Hippo moves its ears and finishes chewing without a belch before the chest can change", () => {
  const page = house(memoryStorage(), true);
  const {models: {Hippo}, scene, choose, press, drop, tick, sounds} = page;
  scene.dataset.heldToy = "rattle";
  choose("Hippo");
  assertSelected(page, "Frog");
  delete scene.dataset.heldToy;
  choose("Hippo");
  assertSelected(page, "Hippo");
  assert.deepEqual(Hippo.shown(), ["RestingA0", "RestingEar0"]);
  press("pointerdown", 710, 470);
  press("pointermove", 730, 480);
  assert.deepEqual(Hippo.shown(), ["GrabbedA0", "GrabEar0"]);
  choose("Chest");
  assertSelected(page, "Hippo");
  press("pointercancel", 730, 480);
  assert.deepEqual(Hippo.shown(), ["RestingA0", "RestingEar0"]);
  assert.notEqual(drop().slot, null);
  assert.deepEqual(Hippo.shown(), ["Chomp0"]);
  choose("Frog");
  assertSelected(page, "Hippo");
  tick();
  assert.deepEqual(Hippo.shown(), ["Chomp1"]);
  tick();
  assert.deepEqual(Hippo.shown(), ["RestingA0", "RestingEar0"]);
  assert.deepEqual(sounds, ["noise", "chomp"]);
  choose("Frog");
  assertSelected(page, "Frog");
});

test("changing the open chest keeps its displayed centre, selection and thumbnail on reload", () => {
  const storage = memoryStorage(), page = house(storage, true);
  const {choose, models, press, key, tick} = page;
  assertSelected(page, "Frog");
  press("pointerdown", 710, 480);
  press("pointermove", 730, 490);
  press("pointerup", 730, 490);
  tick();
  key("Enter");
  // The open Frog at (651,475) centres on (737,539). The alternatives have
  // their open centres at (96,90) and (76,54) relative to their closed frames.
  choose("Hippo");
  assertSelected(page, "Hippo");
  assert.deepEqual(models.Hippo.shown(), ["Open0", "OpenFront0"]);
  assert.equal(models.Hippo.chest.getAttribute("transform"), "translate(641 449)");
  choose("Chest");
  assertSelected(page, "Chest");
  assert.equal(models.Chest.chest.getAttribute("transform"), "translate(661 485)");
  const again = house(storage, true);
  assertSelected(again, "Chest");
  assert.equal(again.models.Chest.chest.getAttribute("transform"), "translate(661 485)");
  assert.equal(again.models.Chest.chest.getAttribute("aria-expanded"), "true");
  assert.deepEqual(again.models.Chest.shown(), ["Open0", "OpenFront0"]);
});

test("selecting a ToyChest uses the pointer hand and the replacement lid's offset for each free slot immediately", () => {
  for (const open of [false, true]) {
    const form = new EventTarget();
    const {choose, restore, press, key, models} = house(memoryStorage(), true, form);
    if (open) key("Enter");
    const transfers = [];
    for (const old of [5, 0, 2]) {
      restore(old).toy.addEventListener("babyz-chest-transfer", ({detail}) => transfers.push([old, detail.slot]));
    }
    form.dispatchEvent(new Event("babyz-options-open"));
    press("pointerdown", 753, 631, form);
    press("pointerup", 754, 631, form);
    choose("Hippo");
    // The scaled hand is at (754,631). Slots 2 and 5 tie at 8 when open.
    // When closed, slot 5 is at distance zero and slot 2 at one.
    const order = open ? [2, 5, 8] : [5, 2, 8];
    assert.deepEqual(transfers, [0, 2, 5].map((old, i) => [old, order[i]]));
    assert.deepEqual(models.Hippo.items.children.map(item => Number(item.getAttribute("data-slot"))), order);
    form.dispatchEvent(new Event("submit"));
    assert.deepEqual(transfers, [0, 2, 5].map((old, i) => [old, order[i]]));
  }
});

test("keyboard selection does not reuse a pointer from an earlier press or a cancelled change", () => {
  for (const reset of ["keydown", "babyz-options-cancel"]) {
    const form = new EventTarget();
    const {choose, restore, press, models} = house(memoryStorage(), true, form);
    restore(3);
    form.dispatchEvent(new Event("babyz-options-open"));
    press("pointerdown", 754, 631, form);
    if (reset === "keydown") {
      form.dispatchEvent(new Event("keydown"));
      choose("Hippo");
    } else {
      choose("Hippo");
      form.dispatchEvent(new Event("babyz-options-cancel"));
      form.dispatchEvent(new Event("babyz-options-open"));
      choose("Hippo");
    }
    assert.equal(models.Hippo.items.children[0].getAttribute("data-slot"), "0");
  }
});

test("only overflow from an open chest gives the room the old picture centres", () => {
  for (const open of [false, true]) {
    const {choice, choose, restore, view, key, press} = house(memoryStorage(), true);
    choose("Hippo");
    if (open) key("Enter");
    const transfers = [];
    for (let i = 0; i < 6; i++) {
      // The Star Ball and Block Bucket lie on opposite sides of the 40-pixel height rule.
      const item = restore(i, i === 5 ? 54 : 29);
      assert.equal(item.accepted, true);
      item.toy.addEventListener("babyz-chest-transfer", ({detail}) => transfers.push([detail.slot, detail.point]));
    }
    // Move the chest after filling it. The open Hippo now starts at (0,0).
    view.dispatchEvent(new CustomEvent("babyz-chest-bump", {detail: {dx: -1024, dy: -768}}));
    press("pointerdown", 122, 157, choice);
    choose("Chest");
    assert.deepEqual(transfers, [[3, undefined], [1, undefined], [2, undefined], [0, undefined],
                                 [null, open ? [105, 171] : undefined], [null, open ? [135, 169] : undefined]]);
  }
});

test("changing chests compacts occupied slots in order and gives only excess toys to the room", () => {
  const {scene, models, choose, restore} = house(memoryStorage(), true);
  choose("Hippo");
  assert.equal(restore(9).accepted, false);
  const transfers = [];
  // Load in a different order from the slots, leaving two gaps among Hippo's nine places.
  for (const old of [8, 2, 6, 3, 5, 0, 4]) {
    const item = restore(old);
    assert.equal(item.accepted, true);
    item.toy.addEventListener("babyz-chest-transfer", ({detail}) =>
      transfers.push([old, detail.slot, detail.scene === scene]));
  }
  choose("Frog");
  assert.equal(models.Hippo.items.children.length, 0);
  assert.equal(models.Frog.items.children.length, 6);
  assert.deepEqual(transfers.splice(0), [[0, 0, true], [2, 1, true], [3, 2, true], [4, 3, true],
                                        [5, 4, true], [6, 5, true], [8, null, true]]);
  choose("Chest");
  assert.equal(models.Frog.items.children.length, 0);
  assert.equal(models.Chest.items.children.length, 4);
  assert.deepEqual(transfers.splice(0), [[0, 0, true], [2, 1, true], [3, 2, true], [4, 3, true],
                                        [5, null, true], [6, null, true]]);
  choose("Hippo");
  assert.equal(models.Hippo.items.children.length, 4);
  assert.deepEqual(transfers, [[0, 0, true], [2, 1, true], [3, 2, true], [4, 3, true]]);
});
