// The Back Yard's gardening toys (web/babyz/intercom.mjs, babyz/toys.md#the-watering-can,
// babyz/toys.md#the-seed-boxes-and-their-seeds): the Watering Can pours while the hand holds it over the baby or a toy
// and ends its pour once nothing lies under its water, a seed box gives the hand a seed at a press on its top and takes
// back one that has not sprouted, and a seed sprouts on the room's ground, grows through its stages, lets the hand take
// it only in bloom and stays a picked plant from then on.
import assert from "node:assert/strict";
import test from "node:test";
import {roomToyPlan} from "../../web/babyz/room-restore.mjs";
import {roomFile, roomRecord} from "./room-placements-fixture.mjs";
import {SEED_STAGES, bindNurseryToy, bloomGroup, inRegion, restoreMembership, seedWait, takeFromCloset}
  from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 0, clientY: 0};
// One frame of each group of the hand, and two of each of the can's pours.
const CAN = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["PourA", 2], ["PourB", 2], ["PourC", 2]];
const BOX = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1]];
// The authored seed includes even the two Planted groups that the original's table misspells.
const SEED = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["RestingB", 1], ["GrabbedB", 1], ["DroppedB", 1],
              ...Array.from("ABC").flatMap(variety => Array.from("ABCDEF", stage => ["Used" + variety + stage, 2])),
              ...Array.from("ABC").flatMap(variety => Array.from("ABCDEF", stage => ["Planted" + variety + stage, 1])),
              ...Array.from("ABC", variety => ["Bloom" + variety + "A", 1])];
const SEED_ID = "back-yard-tulip-seed-closet-1";
const SEED_KEY = "babyz:Back Yard:toy:" + SEED_ID;

function element(attributes = {}) {
  return {attributes, getAttribute: key => attributes[key] ?? null,
          setAttribute: (key, value) => { attributes[key] = String(value); },
          removeAttribute: key => { delete attributes[key]; }};
}

// A 256 by 240 room whose floor starts at row 90, with sandy ground under (192, 64)-(256, 128) and quiet ground
// elsewhere. Every frame of a toy is 36 pixels square at its own origin. A toy's view clones with the attributes its
// frames have by then. An event a toy raises runs the toy's own listener and bubbles to the room's scene. `sounds`
// takes the events but the can's question to the room's toys. With `baby` the room shows a baby whose frame has one
// ball of radius 20 at (200, 100): its draw rectangle, its balls plus 5 pixels, is (175, 75)-(225, 125). `ground` are
// the rectangles a seed sprouts on.
function garden(sounds, {room = "Back Yard", ground = null, baby = false, chest = null} = {}) {
  const toys = [], heard = {};
  const pose = baby ? element({href: "#entry-reference-3", transform: "translate(200 100)"}) : null;
  const babyFrame = {dataset: {hitBalls: "[[0,0,0,20]]"}};
  const doc = new EventTarget();
  doc.getElementById = id => id === "entry-reference-3" ? babyFrame : id === "babyz-chest" ? chest :
    toys.find(toy => toy.id === id) ?? null;
  const surface = {dataset: {floorCell: "64", roomFloors: "90,90,90,90", roomMaterials: "dddd,ddd1,dddd,dddd"}};
  const scene = {
    dataset: {room, ...(ground ? {seedGround: ground} : {})},
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    removeEventListener(type, fn) { heard[type] = heard[type].filter(item => item !== fn); },
    append(view) { view.querySelector().scene = this; },
    bubble(event) { for (const fn of heard[event.type] ?? []) fn(event); },
    dispatchEvent(event) { this.bubble(event); },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      if (selector === "#room-entry-pose") return pose;
      if (selector === "#babyz-chest") return chest;
      if (selector === ":scope > svg.entry-centers") return {style: {zIndex: "9"}};
      const [, kind] = /^\.movable-toy \[data-toy-kind="([\w-]+)"\]$/.exec(selector) ?? [];
      return toys.find(toy => toy.dataset.toyKind === kind) ?? null;
    },
    querySelectorAll(selector) {
      const [, kind] = /data-toy-kind="([\w-]+)"/.exec(selector) ?? [];
      return toys.filter(toy => toy.dataset.toyKind === kind && !toy.id.includes("-closet-"));
    },
  };
  function made(id, kind, groups, at = [0, 0]) {
    const frames = groups.flatMap(([group, count]) => Array.from({length: count}, (_, index) => ({
      name: group + " " + index,
      ...element({"data-toy-frame": group, x: "0", y: "0", width: "36", height: "36",
                  ...(group === groups[0][0] ? {} : {display: "none"})})})));
    const listeners = {};
    const toy = {
      ...element({transform: `translate(${at[0]} ${at[1]})`}), id, dataset: {toyKind: kind, room}, frames, listeners,
      ownerDocument: doc, scene, closest() { return this.scene; }, setPointerCapture() {},
      addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) {
        if (event.type !== "babyz-toy-pour") sounds.push(event.type);
        listeners[event.type]?.(event);
        this.scene.bubble(event);
      },
      querySelectorAll(selector) {
        const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
      },
    };
    toy.ownerSVGElement = {
      ...element(), viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
      createSVGPoint: () => ({matrixTransform() { return this; }}),
      querySelector: () => toy,
      cloneNode() {
        const copy = made(toy.id, kind, groups);
        copy.frames.forEach(({attributes}, index) => {
          for (const key of Object.keys(attributes)) delete attributes[key];
          Object.assign(attributes, frames[index].attributes);
        });
        return copy.ownerSVGElement;
      },
      after(view) { toys.splice(toys.indexOf(toy) + 1, 0, view.querySelector()); },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    };
    return toy;
  }
  function add(id, kind, groups, at) {
    const toy = made(id, kind, groups, at);
    toys.push(toy);
    return toy;
  }
  return {doc, scene, pose, add};
}

// The room with a Tulip Seeds box at rest at (100, 100) and the hidden model of its seed.
function yard(sounds, options) {
  const page = garden(sounds, options);
  const model = page.add("back-yard-tulip-seed", "tulip-seed", SEED);
  model.ownerSVGElement.setAttribute("display", "none");
  const box = page.add("back-yard-tulip-seeds", "tulip-seeds", BOX, [100, 100]);
  return {page, model, box};
}

const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);

function clockWith(records, random) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random},
    localStorage: {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)},
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const run = updates => {
    for (let update = 0; update < updates; update++) advance();
  };
  return {clock, advance, run, idle: () => timers.size === 0, pagehide: () => hides.forEach(fn => fn())};
}

const press = (toy, x, y) => toy.listeners.pointerdown({...HAND, clientX: x, clientY: y});
const carry = (toy, x, y) => toy.listeners.pointermove({...HAND, clientX: x, clientY: y});
// A slow release where the hand moved to: the release comes an update after the hand's last move there.
function letGo(toy, x, y) {
  carry(toy, x, y);
  toy.listeners.pointerup({...HAND, clientX: x, clientY: y, timeStamp: 31});
}

test("a plant's groups, a seed's waits and the ground's rectangles follow the original's tables and draws", () => {
  assert.equal(SEED_STAGES, 5);
  assert.deepEqual([bloomGroup(0, 5), bloomGroup(1, 3), bloomGroup(2, 1), bloomGroup(0, 0), bloomGroup(2, 0)],
                   ["UsedAF", "UsedBD", "UsedCB", "BloomAA", "BloomCA"]);
  // A new seed waits 112 to 1007 updates, and a dropped seed and a plant's stage 896 to 1007.
  assert.deepEqual([seedWait(() => 0, true), seedWait(range => range - 1, true)], [112, 1007]);
  assert.deepEqual([seedWait(() => 0), seedWait(range => range - 1)], [896, 1007]);
  // A rectangle holds neither its right nor its bottom edge.
  const rects = [[0, 0, 10, 20], [30, 30, 40, 40]];
  assert.deepEqual([[0, 0], [9, 19], [10, 19], [9, 20], [30, 39], [29, 30]].map(point => inRegion(point, rects)),
                   [true, true, false, false, true, false]);
  assert.equal(inRegion([5, 5], []), false);
});

test("the Watering Can pours while the hand holds it over the baby, and ends its pour once nothing is under it", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, idle} = clockWith(records, () => 0);
  const page = garden(sounds, {baby: true});
  const can = page.add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(can, clock);
  // The hand holds the can by (128, 90). At (100, 100) nothing lies under it, so its update pours nothing.
  press(can, 228, 190);
  assert.deepEqual([can.attributes.transform, shown(can)], ["translate(100 100)", ["GrabbedA 0"]]);
  advance();
  assert.deepEqual([sounds, shown(can)], [["babyz-watering-can-pickup"], ["GrabbedA 0"]]);
  // The water falls on the left quarter of the can's lower half. At (166, 80) that part, (166, 98)-(175, 116), ends
  // on the baby's left edge, which starts no pour. One pixel further it overlaps the baby: PourA and the water's loop.
  carry(can, 294, 170);
  advance();
  assert.deepEqual([sounds.length, shown(can)], [1, ["GrabbedA 0"]]);
  carry(can, 295, 170);
  advance();
  assert.deepEqual([sounds, shown(can)],
                   [["babyz-watering-can-pickup", "babyz-watering-can-pour"], ["PourA 0"]]);
  // PourA shows its frames, one in each update, and each update with no frame to come pushes PourB.
  const frames = [];
  for (let update = 0; update < 4; update++) {
    advance();
    frames.push(...shown(can));
  }
  assert.deepEqual(frames, ["PourA 1", "PourB 0", "PourB 1", "PourB 0"]);
  // While it pours, the water falls on the left half: at (158, 80) the part (158, 98)-(176, 116) still overlaps the
  // baby, which the quarter would not.
  carry(can, 286, 170);
  advance();
  advance();
  assert.deepEqual([sounds.length, shown(can)], [2, ["PourB 0"]]);
  // At (157, 80) nothing lies under the water. The frames to come still show, and then the pour ends: PourC, the loop
  // stops and the last of the water plays.
  carry(can, 285, 170);
  advance();
  assert.deepEqual([sounds.length, shown(can)], [2, ["PourB 1"]]);
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown(can)], ["babyz-watering-can-pour-end", 3, ["PourC 0"]]);
  advance();
  advance();
  assert.deepEqual([sounds.length, shown(can)], [3, ["PourC 1"]]);
  // A baby out of sight starts no pour, and one in sight again does.
  page.pose.setAttribute("display", "none");
  carry(can, 295, 170);
  advance();
  assert.deepEqual([sounds.length, shown(can)], [3, ["PourC 1"]]);
  page.pose.removeAttribute("display");
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown(can)], ["babyz-watering-can-pour", 4, ["PourA 0"]]);
  // A can let go while it pours ends its pour, and rests where it was let go with the friction and bounce it drew.
  letGo(can, 295, 170);
  advance();
  advance();
  assert.deepEqual(sounds, ["pickup", "pour", "pour-end", "pour", "pour-end", "drop"].map(
    event => "babyz-watering-can-" + event));
  assert.deepEqual([shown(can), idle()], [["RestingA 0"], true]);
  assert.deepEqual(JSON.parse(records.get("babyz:Back Yard:toy:back-yard-watering-can")),
                   {rect: [167, 80, 203, 116], friction: 28, elasticity: 15, adjectives: [90]});
});

test("the chest starts a pour on its own and a hidden chest does not", () => {
  const chest = {...element(), dataset: {drawRect: "100,100,136,136"}};
  const sounds = [], page = garden(sounds, {chest});
  const {clock, advance} = clockWith(new Map(), () => 0);
  const can = page.add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(can, clock);
  chest.setAttribute("display", "none");
  press(can, 220, 180);
  advance();
  assert.deepEqual(shown(can), ["GrabbedA 0"]);
  chest.removeAttribute("display");
  advance();
  assert.deepEqual(shown(can), ["PourA 0"]);
  assert.equal(sounds.at(-1), "babyz-watering-can-pour");
});

test("the Watering Can follows both high chairs and skips a hidden second chair", () => {
  const sounds = [], {scene, add} = garden(sounds, {room: "Kitchen"});
  const first = element(), second = element({display: "none"});
  scene.babyzChairs = [{view: first}, {view: second}];
  scene.dataset.chairRect = "101,100,137,136";
  scene.dataset.secondChairRect = "100,100,136,136";
  const {clock, advance} = clockWith(new Map(), () => 0);
  const can = add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(can, clock);
  // The patch ends at x = 101 before a pour and at 110 during one.
  press(can, 220, 180);
  advance();
  assert.deepEqual(shown(can), ["GrabbedA 0"]);
  second.removeAttribute("display");
  advance();
  assert.deepEqual(shown(can), ["PourA 0"]);
  scene.dataset.secondChairRect = "150,100,186,136";
  advance();
  advance();
  assert.deepEqual(shown(can), ["PourB 0"]);
  scene.dataset.chairRect = "110,100,146,136";
  advance();
  advance();
  assert.deepEqual(shown(can), ["PourC 0"]);
  assert.deepEqual(sounds, ["babyz-watering-can-pickup", "babyz-watering-can-pour", "babyz-watering-can-pour-end"]);
});

test("a chair or tub starts a pour but its occupant cannot take the water from a baby on the floor", () => {
  for (const inChair of [true, false]) {
    const {scene, add} = garden([], {room: inChair ? "Kitchen" : "Clothes Closet"});
    const {clock, advance} = clockWith(new Map(), () => 0);
    const can = add("back-yard-watering-can", "watering-can", CAN);
    if (inChair) scene.dataset.chairRect = "110,100,146,136";
    else bindNurseryToy(add("bathtub", "bathtub", [["Back", 1]], [110, 100]), clock);
    const seated = {style: {zIndex: "4"}}, floor = {style: {zIndex: "2"}};
    const rect = [100, 75, 140, 125];
    const babies = new Map([[seated, {rect, inChair, bathtub: !inChair}]]);
    scene.addEventListener("babyz-draw-order", ({detail}) => { detail.babies = babies; });
    const hits = [];
    scene.addEventListener("babyz-toy-pour", ({detail}) => hits.push(detail.under.filter(view => babies.has(view))));
    bindNurseryToy(can, clock);
    press(can, 220, 180);
    advance(); // Only the baby's head extends into the water.
    assert.deepEqual(shown(can), ["GrabbedA 0"]);
    carry(can, 230, 180);
    advance();
    assert.deepEqual(shown(can), ["PourA 0"]);
    babies.set(floor, {rect});
    advance();
    advance();
    assert.deepEqual(shown(can), ["PourB 0"]);
    babies.set(seated, {rect}); // Both babies are on the floor again.
    advance();
    assert.deepEqual(hits, [[], [], [floor], [floor], [seated]]);
  }
});

test("a chest in front can shield the baby from a tickle while the water continues", () => {
  // The baby covers (175, 75) to (225, 125). Cover just one pixel in both directions.
  const chest = {...element(), dataset: {drawRect: "224,124,390,245"}, style: {zIndex: "10"}};
  const sounds = [], page = garden(sounds, {baby: true, chest});
  const {clock, advance} = clockWith(new Map(), () => 0);
  const can = page.add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(can, clock);
  const hits = [];
  page.scene.addEventListener("babyz-toy-pour", ({detail}) => hits.push(detail.under.includes(null)));
  press(can, 295, 170);
  advance();
  advance();
  advance();
  assert.deepEqual(shown(can), ["PourB 0"]);
  chest.style.zIndex = "8";
  advance();
  chest.style.zIndex = "10";
  chest.dataset.drawRect = "225,75,390,245";
  advance();
  chest.dataset.drawRect = "175,125,390,245";
  advance();
  assert.deepEqual(hits, [true, false, false, true, true, true]);
  assert.deepEqual(sounds, ["babyz-watering-can-pickup", "babyz-watering-can-pour"]);
});

test("the can can start on a playmate and remembers only the last exposed baby in drawing order", () => {
  const chest = {...element(), dataset: {drawRect: "224,124,390,245"}, style: {zIndex: "10"}};
  const sounds = [], {scene, add} = garden(sounds, {chest});
  const front = {style: {zIndex: "11"}}, back = {style: {zIndex: "9"}};
  const near = [175, 75, 225, 125], far = [50, 20, 100, 70];
  const babies = new Map([[front, {rect: far}], [back, {rect: near}]]);
  scene.dispatchEvent = event => {
    if (event.type === "babyz-draw-order") event.detail.babies = babies;
  };
  const {clock, advance} = clockWith(new Map(), () => 0);
  const can = add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(can, clock);
  const hits = [];
  scene.addEventListener("babyz-toy-pour", ({detail}) => hits.push(detail.under));
  press(can, 295, 170);
  advance(); // Even a covered baby starts the water before the coverage check.
  advance();
  advance();
  assert.deepEqual(shown(can), ["PourB 0"]);
  babies.get(front).rect = near;
  advance();
  chest.style.zIndex = "8";
  advance();
  back.style.zIndex = "12";
  advance();
  babies.delete(back);
  advance();
  assert.deepEqual(hits, [[back], [], [], [front], [front], [back], [front]]);
  assert.deepEqual(sounds, ["babyz-watering-can-pickup", "babyz-watering-can-pour"]);
});

test("the Watering Can pours over a toy of the room that its water overlaps, edges apart", () => {
  const sounds = [];
  const {clock, advance} = clockWith(new Map(), () => 0);
  const page = garden(sounds);
  const box = page.add("back-yard-tulip-seeds", "tulip-seeds", BOX, [100, 100]);
  const can = page.add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(box, clock);
  bindNurseryToy(can, clock);
  // At (91, 90) the water's part, (91, 108)-(100, 126), ends on the left edge of the box, (100, 100)-(136, 136).
  press(can, 219, 180);
  advance();
  assert.deepEqual([sounds, shown(can)], [["babyz-watering-can-pickup"], ["GrabbedA 0"]]);
  carry(can, 220, 180);
  advance();
  assert.deepEqual([sounds.at(-1), shown(can)], ["babyz-watering-can-pour", ["PourA 0"]]);
  // A toy out of sight, as the model of a closet's copies is, lies under no water.
  box.ownerSVGElement.setAttribute("display", "none");
  advance();
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown(can)], ["babyz-watering-can-pour-end", 3, ["PourC 0"]]);
});

test("a Ducky inside another host cannot start the Watering Can until it returns to the floor", () => {
  const sounds = [];
  const {clock, advance} = clockWith(new Map(), () => 0);
  const page = garden(sounds);
  const ducky = page.add("ducky", "ducky", BOX, [100, 100]);
  const can = page.add("back-yard-watering-can", "watering-can", CAN);
  bindNurseryToy(ducky, clock);
  bindNurseryToy(can, clock);
  press(can, 220, 180);
  for (const key of ["chairSlot", "cribX", "tubSlot", "babyHolder"]) {
    ducky.dataset[key] = "1";
    advance();
    assert.deepEqual(shown(can), ["GrabbedA 0"], key);
    delete ducky.dataset[key];
  }
  advance();
  assert.deepEqual([sounds.at(-1), shown(can)], ["babyz-watering-can-pour", ["PourA 0"]]);
});

test("the chest carries a rose box to the Back Yard and a picked flower back indoors across reloads", () => {
  const records = new Map(), flowerFrame = element();
  const boxId = "attic-rose-seeds-closet-1", seedId = "attic-rose-seed-closet-1";
  const saved = id => JSON.parse(records.get("babyz:Attic:toy:" + id));
  const open = box => box.listeners.pointerdown({...HAND, target: box, clientX: 110, clientY: 110});
  function house() {
    const chest = {dataset: {}};
    const {clock, run, pagehide} = clockWith(records, () => 0);
    const {doc, scene: attic, add} = garden([], {room: "Attic", chest});
    const {scene: yard} = garden([], {ground: "150,100,256,240"});
    const models = [add("attic-rose-seeds", "rose-seeds", BOX), add("attic-rose-seed", "rose-seed", SEED)];
    const find = doc.getElementById;
    doc.getElementById = id => id === "chest-picture-rose-seeds" ? {} :
      id === "chest-picture-rose-seed" ? {firstElementChild: flowerFrame} : find(id);
    doc.querySelectorAll = selector => {
      if (selector === "section.house-room") return [attic, yard].map(scene => ({
        dataset: scene.dataset, querySelector: () => scene,
      }));
      return selector === ".movable-toy [role=button]" ? models : attic.querySelectorAll(selector);
    };
    for (const model of models) {
      model.ownerSVGElement.setAttribute("display", "none");
      bindNurseryToy(model, clock);
    }
    restoreMembership(doc, clock);
    return {clock, run, pagehide, doc, attic, yard};
  }
  const first = house();
  const pointer = {...HAND, target: {closest: () => first.attic}, clientX: 148, clientY: 190};
  assert.ok(takeFromCloset(first.doc, {toy: "rose-seeds", pointer}, first.clock));
  const box = first.doc.getElementById(boxId);
  first.attic.addEventListener("babyz-chest-drop", ({detail}) => { detail.slot = 1; });
  letGo(box, 228, 190);
  assert.equal(saved(boxId).chest, 1);
  const take = {scene: first.yard, pointer};
  box.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
  assert.ok(take.taken);
  letGo(box, 228, 190);
  first.run(2);
  assert.equal(saved(boxId).destination, "Back Yard");
  open(box);
  const seed = first.doc.getElementById(seedId);
  assert.equal(first.yard.dataset.heldToy, seedId);
  assert.equal(first.attic.dataset.heldToy, undefined);
  first.yard.addEventListener("babyz-chest-drop", () => assert.fail("a loose seed cannot go in the chest"));
  letGo(seed, 318, 190);
  first.run(3);
  first.pagehide();
  assert.equal(saved(seedId).destination, "Back Yard");
  assert.equal(saved(seedId).wait, 893);
  const next = house();
  const growing = next.doc.getElementById(seedId);
  assert.equal(growing.scene, next.yard);
  next.run(893);
  assert.deepEqual(shown(growing), ["UsedAF 0"]);
  // The box still uses the Attic model after reload and accepts the next seed back in the yard.
  open(next.doc.getElementById(boxId));
  const second = next.doc.getElementById("attic-rose-seed-closet-2");
  assert.equal(second.scene, next.yard);
  letGo(second, 228, 190);
  assert.equal(next.doc.getElementById(second.id), null);
  assert.equal(next.doc.getElementById(seedId), growing);
  // A bloom can be picked and taken back indoors. The chest uses the picked flower's own AwayA picture.
  next.run(5 * 896);
  assert.deepEqual(shown(growing), ["BloomAA 0"]);
  next.yard.addEventListener("babyz-chest-drop", ({detail}) => {
    assert.equal(detail.frame, flowerFrame);
    detail.slot = 2;
  });
  press(growing, 318, 190);
  assert.deepEqual(shown(growing), ["GrabbedB 0"]);
  letGo(growing, 298, 200);
  assert.equal(saved(seedId).chest, 2);
  assert.equal(saved(seedId).phase, "dead");
  assert.equal(growing.ownerSVGElement.getAttribute("display"), "none");
  const inside = house();
  const picked = inside.doc.getElementById(seedId);
  assert.equal(picked.dataset.chestSlot, "2");
  const unpack = {scene: inside.attic, pointer};
  picked.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: unpack}));
  assert.ok(unpack.taken);
  assert.deepEqual(shown(picked), ["GrabbedB 0"]);
  letGo(picked, 228, 190);
  inside.run(2);
  inside.pagehide();
  assert.equal(saved(seedId).chest, undefined);
  assert.equal(saved(seedId).destination, undefined);
  const last = house();
  const indoors = last.doc.getElementById(seedId);
  assert.equal(indoors.scene, last.attic);
  assert.deepEqual(shown(indoors), ["RestingB 0"]);
});

test("the front box returns its usual item or holds the other kind for the next press", () => {
  for (const seed of [false, true]) {
    for (const seedInFront of [false, true]) {
      const records = new Map(), {clock} = clockWith(records, () => 0);
      const {page, model, box} = yard([]);
      const cracker = page.add("cracker", "cracker", BOX);
      cracker.ownerSVGElement.setAttribute("display", "none");
      const snacks = page.add("snacks", "cracker-box", BOX, [116, 100]);
      box.ownerSVGElement.style = {zIndex: seedInFront ? "6" : "2"};
      snacks.ownerSVGElement.style = {zIndex: "4"};
      for (const toy of [model, box, cracker, snacks]) bindNurseryToy(toy, clock);
      // Press outside the overlap and let go at (118, 110), in both bands. Binding order stays the same.
      if (seed) press(box, 110, 110);
      else press(snacks, 142, 110);
      const toy = page.doc.getElementById(page.scene.dataset.heldToy);
      if (seed) letGo(toy, 228, 182);
      else letGo(toy, 400, 392);
      const returned = seed === seedInFront;
      assert.equal(page.doc.getElementById(toy.id), returned ? null : toy);
      assert.equal(records.has("babyz:Back Yard:toy:" + toy.id), !returned);
      if (!returned) {
        assert.equal(toy.ownerSVGElement.getAttribute("display"), "none");
        press(seedInFront ? box : snacks, 118, 110);
        assert.equal(page.scene.dataset.heldToy, toy.id);
        assert.equal(toy.ownerSVGElement.getAttribute("display"), null);
      }
    }
  }
});

// A Cracker Box brought to the yard, and a second room reachable by the chest. Each visit binds fresh copies.
function boxedSeeds(records) {
  const timing = clockWith(records, () => 0), sounds = [];
  const {page, model, box} = yard(sounds, {ground: "0,0,256,240", chest: {}});
  const {doc, scene} = page, {scene: family} = garden([], {room: "Family Room"});
  const cracker = page.add("cracker", "cracker", BOX);
  cracker.ownerSVGElement.setAttribute("display", "none");
  const snacks = page.add("snacks", "cracker-box", BOX, [160, 100]);
  const models = [model, box, cracker, snacks];
  const find = doc.getElementById;
  doc.getElementById = id => id === "chest-picture-cracker-box" ? {} : find(id);
  doc.querySelectorAll = selector => selector === "section.house-room" ? [scene, family].map(area => ({
    dataset: area.dataset, querySelector: () => area,
  })) : selector === ".movable-toy [role=button]" ? models : [];
  scene.addEventListener("babyz-chest-drop", ({detail}) => { if (detail.point[0] < 80) detail.slot = 1; });
  for (const toy of models) bindNurseryToy(toy, timing.clock);
  restoreMembership(doc, timing.clock);
  function storeSeed() {
    press(box, 110, 110);
    const seed = doc.getElementById(scene.dataset.heldToy);
    letGo(seed, 288, 182);
    return seed.id;
  }
  return {...timing, scene, doc, box, family, snacks, sounds, storeSeed};
}

test("stored seeds wait in order through a fresh visit and a cancelled pickup, then grow normally", () => {
  const records = new Map(), first = boxedSeeds(records);
  const lower = first.storeSeed(), upper = first.storeSeed();
  assert.notEqual(lower, upper);
  first.pagehide();
  const next = boxedSeeds(records);
  next.run(1100);
  const top = next.doc.getElementById(upper);
  assert.equal(top.ownerSVGElement.getAttribute("display"), "none");
  press(next.snacks, 170, 110);
  assert.deepEqual([next.scene.dataset.heldToy, shown(top)], [upper, ["GrabbedA 0"]]);
  assert.ok(!next.sounds.includes("babyz-cracker-box-drop"));
  top.listeners.pointercancel(HAND);
  assert.equal(top.ownerSVGElement.getAttribute("display"), "none");
  press(next.snacks, 170, 110);
  assert.equal(next.scene.dataset.heldToy, upper);
  letGo(top, 228, 182);
  assert.equal(next.doc.getElementById(upper), null);
  press(next.snacks, 170, 110);
  assert.equal(next.scene.dataset.heldToy, lower);
  const seed = next.doc.getElementById(lower);
  letGo(seed, 318, 190);
  assert.equal(JSON.parse(records.get(SEED_KEY)).box, undefined);
  next.run(896);
  assert.deepEqual(shown(seed), ["UsedAF 0"]);
  press(next.snacks, 170, 110);
  assert.equal(next.doc.getElementById(next.scene.dataset.heldToy).dataset.toyKind, "cracker");
  assert.ok(next.sounds.includes("babyz-cracker-box-drop"));
});

test("Back Yard Restore takes two saved plants through their final wait without putting a seed box in the room", async () => {
  const records = new Map();
  function restored(random) {
    const {page: {doc, scene}, model, box} = yard([], {ground: "0,90,256,240"});
    const timer = clockWith(records, random);
    doc.querySelectorAll = selector => selector === ".movable-toy [role=button]" ? [model, box] :
      selector === ".scene" ? [scene] : [];
    for (const toy of [model, box]) bindNurseryToy(toy, timer.clock);
    restoreMembership(doc, timer.clock);
    return {doc, ...timer};
  }
  const plant = (x, type = 1, kind = 52) => {
    const record = roomRecord("Tulip Seeds", [x, 128, x + 36, 164], {type});
    record.setInt32(0x228, kind, true);
    return record.buffer;
  };
  const first = restored(() => 0);
  const file = roomFile("Back Yard", plant(30), plant(110), plant(130, 2), plant(140, 1, 51));
  const {changes, placed, skipped} = await roomToyPlan(first.doc, [file], new Map());
  assert.equal(placed, "2 toys in the Back Yard");
  assert.equal(skipped, 2);
  assert.equal(JSON.parse(changes.get("babyz:Back Yard:toys")).copies.length, 2);
  for (const [key, value] of changes) records.set(key, value);
  assert.deepEqual(JSON.parse(records.get(SEED_KEY)).rect, [30, 128, 66, 164]);
  assert.equal(JSON.parse(records.get(SEED_KEY)).wait, 896);
  const next = restored(() => 0.5);
  const seed = next.doc.getElementById(SEED_ID);
  assert.deepEqual(shown(seed), ["UsedAB 1"]);
  assert.equal(seed.getAttribute("transform"), "translate(30 128)");
  next.run(50);
  next.pagehide();
  assert.equal(JSON.parse(records.get(SEED_KEY)).wait, 846);
  await assert.rejects(roomToyPlan(next.doc, [file], new Map(records)), /No new toys/);
  const last = restored(() => 0.75);
  last.run(847);
  assert.deepEqual(shown(last.doc.getElementById(SEED_ID)), ["BloomAA 0"]);
});

test("an original rose and daisy grow in the yard using the Attic models", async () => {
  const records = new Map();
  function house() {
    const {doc, scene: attic, add} = garden([], {room: "Attic", chest: {dataset: {}}});
    const {scene: yard} = garden([], {ground: "0,90,256,240"});
    const models = [add("attic-rose-seed", "rose-seed", SEED), add("attic-daisy-seed", "daisy-seed", SEED)];
    const timing = clockWith(records, () => 8 / 32768);
    const find = doc.getElementById;
    doc.getElementById = id => id.startsWith("chest-picture-") ? {} : find(id);
    doc.querySelectorAll = selector => selector === ".movable-toy [role=button]" ? models :
      selector === ".scene" ? [attic, yard] : selector === "section.house-room" ? [attic, yard].map(scene => ({
        dataset: scene.dataset, querySelector: () => scene,
      })) : [];
    for (const model of models) {
      model.ownerSVGElement.setAttribute("display", "none");
      bindNurseryToy(model, timing.clock);
    }
    restoreMembership(doc, timing.clock);
    return {doc, yard, ...timing};
  }
  const source = house();
  const flowers = ["Rose", "Daisy"].map((name, i) => {
    const x = 90 + i * 60;
    const record = roomRecord(name + " Seeds", [x, 140, x, 140], {type: 1});
    record.setInt32(0x228, 52, true);
    return record.buffer;
  });
  const {changes} = await roomToyPlan(source.doc, [roomFile("Back Yard", ...flowers)], new Map());
  for (const [key, value] of changes) records.set(key, value);
  const home = house();
  for (const kind of ["rose", "daisy"]) {
    const flower = home.doc.getElementById("attic-" + kind + "-seed-closet-1");
    assert.equal(flower.scene, home.yard);
    assert.deepEqual(shown(flower), ["UsedCB 1"]);
  }
  home.run(900);
  assert.deepEqual(shown(home.doc.getElementById("attic-rose-seed-closet-1")), ["BloomCA 0"]);
});

test("the Cookie Jar keeps a seed under the lid until the player opens it again", () => {
  const sounds = [], {clock} = clockWith(new Map(), () => 0);
  const {page, box, model} = yard(sounds);
  const jar = page.add("jar", "cookie-jar", [...BOX, ["FloorLidOpen", 1]], [160, 100]);
  const cookie = page.add("cookie", "cookie", BOX);
  cookie.ownerSVGElement.setAttribute("display", "none");
  for (const toy of [model, box, cookie, jar]) bindNurseryToy(toy, clock);
  press(jar, 170, 105);
  press(box, 110, 110);
  const seed = page.doc.getElementById(SEED_ID);
  letGo(seed, 288, 190);
  press(jar, 170, 105);
  assert.deepEqual(shown(jar), ["RestingA 0"]);
  assert.equal(seed.ownerSVGElement.getAttribute("display"), "none");
  press(jar, 170, 105);
  press(jar, 170, 118);
  assert.equal(page.scene.dataset.heldToy, seed.id);
  assert.ok(!sounds.includes("babyz-cookie-jar-drop"));
  letGo(seed, 228, 182);
  press(jar, 170, 118);
  assert.equal(page.doc.getElementById(page.scene.dataset.heldToy).dataset.toyKind, "cookie");
});

test("a seed in a Cracker Box travels in the chest and comes out in the box's new room", () => {
  const records = new Map(), first = boxedSeeds(records);
  const id = first.storeSeed();
  press(first.snacks, 170, 130);
  letGo(first.snacks, 340, 400);
  assert.equal(first.snacks.dataset.chestSlot, "1");
  first.pagehide();
  const next = boxedSeeds(records);
  const unpack = {scene: next.family, pointer: HAND};
  next.snacks.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: unpack}));
  assert.ok(unpack.taken);
  letGo(next.snacks, 460, 400);
  press(next.snacks, 170, 110);
  assert.equal(next.family.dataset.heldToy, id);
  const seed = next.doc.getElementById(id);
  assert.equal(seed.scene, next.family);
  letGo(seed, 318, 190);
  next.pagehide();
  const again = boxedSeeds(records);
  assert.equal(again.doc.getElementById(id).scene, again.family);
  assert.equal(again.doc.getElementById(id).ownerSVGElement.getAttribute("display"), null);
});

test("a missing box restores a loose seed, while cleaning up the box also removes its contents", () => {
  const records = new Map(), first = boxedSeeds(records);
  const id = first.storeSeed();
  const saved = JSON.parse(records.get(SEED_KEY));
  saved.box[1] = "missing";
  records.set(SEED_KEY, JSON.stringify(saved));
  const next = boxedSeeds(records);
  assert.equal(next.doc.getElementById(id).ownerSVGElement.getAttribute("display"), null);
  assert.equal(JSON.parse(records.get(SEED_KEY)).box, undefined);
  const stored = next.storeSeed();
  next.snacks.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail: {scene: next.scene, count: 0}}));
  assert.equal(next.doc.getElementById(stored), null);
  assert.equal(records.has("babyz:Back Yard:toy:" + stored), false);
  assert.ok(next.doc.getElementById(id));
});

test("the seed box uses a half-open band and only tests releases slower than 30", () => {
  for (const [x, y, speed, taken] of [[100, 100, 29, true], [135, 119, 0, true], [136, 119, 0, false],
                                     [135, 120, 0, false], [110, 110, 30, false]]) {
    const {clock} = clockWith(new Map(), () => 0);
    const {page, model, box} = yard([]);
    for (const toy of [model, box]) bindNurseryToy(toy, clock);
    press(box, 110, 110);
    const toy = page.doc.getElementById(SEED_ID);
    carry(toy, x + 110 - speed, y + 72);
    toy.listeners.pointerup({...HAND, clientX: x + 110, clientY: y + 72, timeStamp: 31});
    assert.equal(page.doc.getElementById(SEED_ID), taken ? null : toy, String([x, y, speed]));
  }
});

test("a seed box gives a seed from its top, the seed grows on the ground, and only its bloom is picked", () => {
  const records = new Map(), sounds = [], draws = [];
  const {clock, advance, run, idle} = clockWith(records, () => (draws.shift() ?? 0) / 32768);
  const {page, model, box} = yard(sounds, {ground: "150,100,256,240"});
  bindNurseryToy(model, clock);
  bindNurseryToy(box, clock);
  // The box's band is the top 20 rows of (100, 100)-(136, 136). A press on its last row gives the hand a new seed,
  // which draws its variety, (4 >> 2) % 3 = 1, B, then its wait, its size, its friction and its bounce. The box makes
  // the next seed without a sound.
  draws.push(4);
  press(box, 110, 119);
  const seed = page.doc.getElementById(SEED_ID);
  assert.deepEqual([page.scene.dataset.heldToy, seed.attributes.transform, seed.dataset.toySize, shown(seed),
                    box.attributes.transform],
                   [SEED_ID, "translate(-18 29)", "10", ["GrabbedA 0"], "translate(100 100)"]);
  assert.deepEqual(sounds, ["babyz-closet-grab", "babyz-tulip-seed-pickup"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Back Yard:toys")), {away: [], copies: [SEED_ID]});
  // Let go slowly at (190, 100), away from the box, the seed stays in the room: the ground's contact under its draw
  // point, (208, 118), and its own drop. The drop draws its wait again, 896 updates.
  sounds.length = 0;
  letGo(seed, 318, 190);
  assert.deepEqual(sounds, ["babyz-seed-drop", "babyz-surface-sandy", "babyz-tulip-seed-drop"]);
  const kept = {rect: [190, 100, 226, 136], friction: 28, elasticity: 15, size: 10, variety: 1};
  assert.deepEqual(JSON.parse(records.get(SEED_KEY)), {...kept, phase: "seed", stage: 5, wait: 896});
  // Its draw point lies on the ground, so the update that ends the wait makes it a plant at stage 5, which shows the
  // frames of UsedBF, one in each update, and counts its own first wait down once.
  run(895);
  assert.deepEqual(shown(seed), ["RestingA 0"]);
  advance();
  assert.deepEqual(shown(seed), ["UsedBF 0"]);
  // The hand takes no plant that still grows.
  press(seed, 200, 110);
  assert.equal(page.scene.dataset.heldToy, undefined);
  // Each wait of 896 updates steps the plant one stage toward its bloom, and it keeps the last frame of each stage.
  let last = "UsedBF";
  for (const [index, group] of ["UsedBE", "UsedBD", "UsedBC", "UsedBB", "BloomBA"].entries()) {
    run(index ? 895 : 894);
    assert.deepEqual(shown(seed), [last + " 1"]);
    advance();
    assert.deepEqual(shown(seed), [group + " 0"]);
    last = group;
  }
  // A plant in bloom waits for nothing more.
  assert.equal(idle(), true);
  assert.deepEqual(JSON.parse(records.get(SEED_KEY)), {...kept, phase: "live", stage: 0, wait: 896});
  // The hand takes the bloom, which shows a picked plant's groups from then on. No box takes it: let go slowly with
  // its draw point, (118, 110), in the box's band, it stays in the room.
  sounds.length = 0;
  press(seed, 318, 190);
  assert.deepEqual([page.scene.dataset.heldToy, shown(seed)], [SEED_ID, ["GrabbedB 0"]]);
  letGo(seed, 228, 182);
  advance();
  advance();
  assert.deepEqual(sounds, ["babyz-tulip-seed-pickup", "babyz-tulip-seed-drop"]);
  assert.deepEqual([page.doc.getElementById(SEED_ID), shown(seed), idle()], [seed, ["RestingB 0"], true]);
  assert.deepEqual(JSON.parse(records.get(SEED_KEY)),
                   {...kept, rect: [100, 92, 136, 128], phase: "dead", stage: 0, wait: 896});
  // A seed that has not sprouted goes back inside: let go slowly there, the box deletes it, and the room keeps neither
  // the copy nor its place.
  sounds.length = 0;
  press(box, 135, 100);
  const second = page.doc.getElementById("back-yard-tulip-seed-closet-2");
  letGo(second, 228, 182);
  assert.deepEqual(sounds, ["babyz-closet-grab", "babyz-tulip-seed-pickup", "babyz-seed-drop",
                            "babyz-tulip-seed-drop"]);
  assert.deepEqual([page.doc.getElementById("back-yard-tulip-seed-closet-2"), idle(),
                    records.has("babyz:Back Yard:toy:back-yard-tulip-seed-closet-2")], [null, true, false]);
  assert.deepEqual(JSON.parse(records.get("babyz:Back Yard:toys")), {away: [], copies: [SEED_ID]});
});

test("a press on a seed box below its top lifts the box with the friction and bounce it drew", () => {
  const records = new Map(), sounds = [], draws = [];
  const {clock} = clockWith(records, () => (draws.shift() ?? 0) / 32768);
  const {page, model, box} = yard(sounds);
  bindNurseryToy(model, clock);
  // The box draws its friction, 28 + (4 >> 2) % 5, and its bounce, 5 + (8 >> 2) % 11.
  draws.push(4, 8);
  bindNurseryToy(box, clock);
  press(box, 110, 120);
  assert.deepEqual([page.scene.dataset.heldToy, box.attributes.transform],
                   ["back-yard-tulip-seeds", "translate(-18 30)"]);
  letGo(box, 228, 190);
  // A seed box cannot take itself back.
  assert.deepEqual(sounds, ["babyz-tulip-seeds-pickup", "babyz-tulip-seeds-drop"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Back Yard:toy:back-yard-tulip-seeds")),
                   {rect: [100, 100, 136, 136], friction: 29, elasticity: 7});
});

test("a seed waits off the ground until it is dropped on it, and never grows in a room without ground", () => {
  const sounds = [];
  const {clock, advance, run, idle} = clockWith(new Map(), () => 0);
  const {page, model, box} = yard(sounds, {ground: "150,100,256,240"});
  bindNurseryToy(model, clock);
  bindNurseryToy(box, clock);
  press(box, 110, 100);
  const seed = page.doc.getElementById(SEED_ID);
  // At (100, 150) its draw point, (118, 168), lies left of the ground, so the seed stays a seed when its wait ends.
  letGo(seed, 228, 240);
  run(1000);
  assert.deepEqual(shown(seed), ["RestingA 0"]);
  // Dropped on the ground it waits again, and then sprouts as variety A.
  press(seed, 228, 240);
  letGo(seed, 318, 190);
  run(895);
  assert.deepEqual(shown(seed), ["RestingA 0"]);
  advance();
  assert.deepEqual(shown(seed), ["UsedAF 0"]);
  // A room that names no ground counts nothing for a seed.
  const attic = yard([]);
  const quiet = clockWith(new Map(), () => 0);
  bindNurseryToy(attic.model, quiet.clock);
  bindNurseryToy(attic.box, quiet.clock);
  press(attic.box, 110, 100);
  const other = attic.page.doc.getElementById(SEED_ID);
  letGo(other, 318, 190);
  quiet.run(2);
  assert.deepEqual([shown(other), quiet.idle()], [["RestingA 0"], true]);
  assert.equal(idle(), false);
});

function growingPlant(record) {
  const sounds = [], records = new Map([[SEED_KEY, JSON.stringify(record)]]);
  const {page} = yard(sounds, {ground: "150,100,256,240"});
  const plant = page.add(SEED_ID, "tulip-seed", SEED);
  // At rest after a touch the artwork can be narrower than the last frame of growth.
  for (const frame of plant.frames) if (frame.name.startsWith("Planted")) {
    frame.setAttribute("x", "2");
    frame.setAttribute("width", "32");
  }
  const time = clockWith(records, () => 0);
  bindNurseryToy(plant, time.clock);
  const touch = () => page.doc.dispatchEvent(new CustomEvent("babyz-toy-used", {detail: {toy: SEED_ID, room: true}}));
  return {...time, plant, sounds, touch, saved: () => records.has(SEED_KEY) ? JSON.parse(records.get(SEED_KEY)) : undefined};
}

const growing = {rect: [190, 100, 226, 136], friction: 30, elasticity: 20, size: 14, variety: 1, phase: "live",
                 stage: 2, wait: 10};

test("a picked flower can rest in the crib or on the high chair tray, but a loose seed stays on the floor", () => {
  for (const destination of ["Nursery", "Kitchen"]) for (const phase of ["seed", "dead"]) {
    const records = new Map([[SEED_KEY, JSON.stringify({...growing, phase, stage: phase === "seed" ? 5 : 0, destination})]]);
    function visit() {
      const {doc, add, scene: home} = garden([], {chest: {dataset: {}}});
      const {scene} = garden([], {room: destination});
      if (destination === "Nursery") scene.dataset.cribDrop = "120,20,250,230";
      else {
        scene.dataset.chairTray = "100,100,250,160";
        scene.addEventListener("babyz-chair-drop", ({detail}) => { detail.toy.dataset.chairSlot = "0"; });
      }
      doc.querySelectorAll = () => [{dataset: scene.dataset, querySelector: () => scene}];
      const toy = add(SEED_ID, "tulip-seed", SEED);
      const time = clockWith(records, () => 0);
      bindNurseryToy(toy, time.clock);
      assert.equal(toy.scene, scene);
      return {toy, home, ...time};
    }
    const {toy, home, run, pagehide} = visit();
    press(toy, 318, 190);
    letGo(toy, 318, 190);
    run(2);
    pagehide();
    if (destination === "Kitchen" && phase === "dead") {
      let taps = 0;
      home.addEventListener("babyz-tulip-seed-drop", () => taps++);
      toy.dispatchEvent(new Event("babyz-chair-tap"));
      assert.equal(taps, 1);
    }
    const expected = phase === "dead" ? destination === "Nursery" ? "208" : "0" : undefined;
    for (const copy of [toy, visit().toy]) {
      assert.equal(copy.dataset.cribX ?? copy.dataset.chairSlot, expected, destination + " " + phase);
      assert.deepEqual(shown(copy), [phase === "dead" ? "RestingB 0" : "RestingA 0"]);
    }
  }
});

test("Clean Up Toyz keeps a rooted plant growing and puts away loose seeds and picked flowers", () => {
  for (const phase of ["seed", "dead", "live"]) {
    const {plant, advance, pagehide, idle, saved} = growingPlant({...growing, phase});
    const detail = {scene: plant.closest(".scene"), count: 0};
    plant.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
    advance();
    pagehide();
    assert.equal(detail.count, phase === "live" ? 0 : 1);
    assert.equal(idle(), phase !== "live");
    if (phase === "live") assert.equal(saved().wait, 9);
    else assert.equal(saved(), undefined);
  }
});

test("a Red Toy Car stirs a rooted plant without pushing it out of the ground", () => {
  const sounds = [], {page} = yard(sounds, {chest: {dataset: {}}, ground: "150,100,256,240"});
  const plant = page.add(SEED_ID, "tulip-seed", SEED);
  const time = clockWith(new Map([[SEED_KEY, JSON.stringify(growing)]]), () => 0);
  bindNurseryToy(plant, time.clock);
  const hits = [];
  page.scene.dispatchEvent(new CustomEvent("babyz-toy-bump", {detail: {toy: {}, rect: [180, 90, 200, 120], hits}}));
  assert.ok(hits[0].free && hits[0].size === growing.size);
  hits[0].push(8, 0);
  assert.deepEqual([shown(plant), sounds], [["UsedBC 0"], []]);
  time.run(2);
  assert.deepEqual([shown(plant), plant.attributes.transform, plant.dataset.moving],
                   [["PlantedBC 0"], "translate(190 100)", undefined]);
});

test("a crawl through a live plant stirs its leaves and it settles in place through a reload", () => {
  const garden = growingPlant(growing);
  garden.touch();
  assert.deepEqual([shown(garden.plant), garden.sounds], [["UsedBC 0"], []]);
  // A second touch during the motion sounds the slow drop and leaves the sequence alone.
  garden.touch();
  assert.deepEqual(garden.sounds, ["babyz-surface-sandy", "babyz-tulip-seed-drop"]);
  garden.advance();
  assert.deepEqual(shown(garden.plant), ["UsedBC 1"]);
  garden.advance();
  assert.deepEqual(shown(garden.plant), ["PlantedBC 0"]);
  garden.pagehide();
  assert.deepEqual(garden.saved(), {...growing, rect: [192, 100, 224, 136], wait: 8, planted: true});
  const again = growingPlant(garden.saved());
  assert.deepEqual([shown(again.plant), again.plant.attributes.transform], [["PlantedBC 0"], "translate(190 100)"]);
  again.run(9);
  assert.deepEqual(shown(again.plant), ["UsedBB 1"]);
  assert.equal(again.saved().planted, undefined);
});

test("a bloom moves on a touch and the two missing rests leave the early plant on its last frame", () => {
  const flower = growingPlant({...growing, stage: 0});
  assert.deepEqual(shown(flower.plant), ["BloomBA 0"]);
  flower.touch();
  assert.deepEqual(shown(flower.plant), ["UsedBA 0"]);
  flower.run(2);
  assert.deepEqual([shown(flower.plant), flower.idle()], [["PlantedBA 0"], true]);
  press(flower.plant, 200, 110);
  assert.deepEqual(shown(flower.plant), ["GrabbedB 0"]);
  flower.plant.listeners.pointercancel(HAND);
  assert.deepEqual(shown(flower.plant), ["PlantedBA 0"]);
  for (const [stage, group] of [[4, "UsedAE"], [5, "UsedAF"]]) {
    const early = growingPlant({...growing, variety: 0, stage});
    early.touch();
    assert.deepEqual(shown(early.plant), [group + " 0"]);
    early.run(2);
    assert.deepEqual([shown(early.plant), early.saved().planted], [[group + " 1"], undefined]);
  }
});

test("growth that falls during a touch follows its last frame without restarting either sequence", () => {
  const garden = growingPlant({...growing, wait: 1});
  garden.touch();
  for (const frame of ["UsedBC 1", "PlantedBC 0", "UsedBB 0", "UsedBB 1"]) {
    garden.advance();
    assert.deepEqual(shown(garden.plant), [frame]);
  }
  assert.equal(garden.saved().stage, 1);
  assert.equal(garden.saved().planted, undefined);
});

test("a reload brings a plant back at the stage and the wait its record keeps", () => {
  const records = new Map();
  const record = {rect: [190, 100, 226, 136], friction: 30, elasticity: 20, size: 14, variety: 2, phase: "live",
                  stage: 1, wait: 3};
  records.set(SEED_KEY, JSON.stringify(record));
  let drawn = 0;
  const {clock, advance, run, idle, pagehide} = clockWith(records, () => { drawn++; return 0; });
  const {page} = yard([], {ground: "150,100,256,240"});
  const plant = page.add(SEED_ID, "tulip-seed", SEED);
  bindNurseryToy(plant, clock);
  // A kept plant draws nothing again and shows the last frame of its stage.
  assert.deepEqual([drawn, plant.attributes.transform, plant.dataset.toySize, shown(plant)],
                   [0, "translate(190 100)", "14", ["UsedCB 1"]]);
  press(plant, 318, 190);
  assert.equal(page.scene.dataset.heldToy, undefined);
  run(2);
  assert.deepEqual(shown(plant), ["UsedCB 1"]);
  advance();
  assert.deepEqual([shown(plant), drawn, idle()], [["BloomCA 0"], 1, true]);
  pagehide();
  assert.deepEqual(JSON.parse(records.get(SEED_KEY)), {...record, stage: 0, wait: 896});
  // A picked plant comes back as one, and waits for nothing.
  records.set(SEED_KEY, JSON.stringify({...record, phase: "dead", stage: 0}));
  const picked = clockWith(records, () => 0);
  const again = yard([], {ground: "150,100,256,240"}).page.add(SEED_ID, "tulip-seed", SEED);
  bindNurseryToy(again, picked.clock);
  assert.deepEqual([shown(again), picked.idle()], [["RestingB 0"], true]);
  // A record that keeps no wait a seed can have gives a new seed.
  records.set(SEED_KEY, JSON.stringify({...record, wait: 5000}));
  const fresh = yard([], {ground: "150,100,256,240"}).page.add(SEED_ID, "tulip-seed", SEED);
  bindNurseryToy(fresh, clockWith(records, () => 0).clock);
  assert.deepEqual(shown(fresh), ["RestingA 0"]);
});
