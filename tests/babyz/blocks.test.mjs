// The blocks of the Block Bucket (web/babyz/blocks.mjs, web/babyz/intercom.mjs, babyz/toys.md#the-blocks): the rules
// a structure of blocks is measured by, and a room in which the bucket gives the hand a block at a press on its top,
// a block let go gently stands on another one, a structure that loses its base falls apart, a moving toy knocks a
// structure, the bucket takes a block back, and a reload gives a structure back.
import assert from "node:assert/strict";
import test from "node:test";
import {bindBlocks, bumpBlocks, canStackOnTop, canStackToTheSide, physicsRect, restOn, roomBlocks, topple}
  from "../../web/babyz/blocks.mjs";
import {roomToyPlan} from "../../web/babyz/room-restore.mjs";
import {roomFile, roomRecord} from "./room-placements-fixture.mjs";
import {bindToyCars} from "../../web/babyz/toy-car.mjs";
import {tubBubble} from "../../web/babyz/bubbles.mjs";
import {bindNurseryToy, restoreMembership} from "../../web/babyz/intercom.mjs";

test("a block is measured by the middle of its frame without the left 10 columns and the top 9 rows", () => {
  // The frame a new block shows, (277, 288)-(309, 321): 22 by 24 about the frame's middle, halves cut toward zero.
  const frame = {left: 277, top: 288, right: 309, bottom: 321};
  assert.deepEqual(physicsRect(frame, [0, 0]), [282, 292, 304, 316]);
  // BLOCK_1's first face is one row shorter. A rolling frame can straddle both room edges.
  assert.deepEqual(physicsRect({left: 281, top: 288, right: 313, bottom: 320}, [0, 0]), [286, 293, 308, 316]);
  assert.deepEqual(physicsRect({left: 273, top: 281, right: 312, bottom: 320}, [-300, -305]), [-21, -19, 8, 11]);
  assert.deepEqual(physicsRect(frame, [10, -5]), [292, 287, 314, 311]);
  assert.deepEqual(physicsRect({left: 0, top: 0, right: 32, bottom: 33}, [100, 300]), [105, 304, 127, 328]);
});

test("a block stacks on blocks that reach under both its halves from 0 to 20 pixels below it", () => {
  const base = [[100, 200, 122, 224]];
  // The block's bottom lies 1, 0 and 20 pixels above the base's top, and then 21.
  assert.equal(canStackOnTop(base, [100, 175, 122, 199]), true);
  assert.equal(canStackOnTop(base, [100, 176, 122, 200]), true);
  assert.equal(canStackOnTop(base, [100, 156, 122, 180]), true);
  assert.equal(canStackOnTop(base, [100, 155, 122, 179]), false);
  // A block that overlaps one of the structure does not stack.
  assert.equal(canStackOnTop(base, [100, 177, 122, 201]), false);
  // The base ends left of the block's middle, 123, so nothing carries the block's right half.
  assert.equal(canStackOnTop(base, [112, 175, 134, 199]), false);
  // Two blocks carry one half each.
  assert.equal(canStackOnTop([...base, [130, 200, 152, 224]], [115, 175, 137, 199]), true);
});

test("a block stands beside a block of the floor line that ends 1 to 14 pixels from it", () => {
  const base = [[100, 200, 122, 224]];
  assert.equal(canStackToTheSide(base, [123, 200, 145, 224]), true);
  assert.equal(canStackToTheSide(base, [136, 200, 158, 224]), true);
  assert.equal(canStackToTheSide(base, [122, 200, 144, 224]), false);
  assert.equal(canStackToTheSide(base, [137, 200, 159, 224]), false);
  assert.equal(canStackToTheSide(base, [77, 200, 99, 224]), true);
  // The block's bottom lies within 20 pixels of the floor line, and then 21 away.
  assert.equal(canStackToTheSide(base, [123, 180, 145, 204]), true);
  assert.equal(canStackToTheSide(base, [123, 179, 145, 203]), false);
  // Only the blocks on the floor line count: the block beside the upper one is 25 pixels above that line.
  assert.equal(canStackToTheSide([...base, [100, 175, 122, 199]], [123, 175, 145, 199]), false);
});

test("a block that joins a structure comes to rest one row above a top or on a bottom line", () => {
  const base = [[100, 200, 122, 224]];
  assert.equal(restOn(base, [100, 166, 122, 190]), 9);
  assert.equal(restOn(base, [100, 175, 122, 199]), 0);
  assert.equal(restOn(base, [130, 200, 152, 224]), 0);
  assert.equal(restOn(base, [130, 206, 152, 230]), -6);
  assert.equal(restOn(base, [100, 76, 122, 100]), 0);
  // The first block of the list that the block fits decides: here the upper one.
  assert.equal(restOn([...base, [100, 175, 122, 199]], [100, 146, 122, 170]), 4);
});

test("a structure stands while the floor line or the blocks below carry both sides of each block's middle", () => {
  const base = [100, 200, 122, 224];
  assert.deepEqual(topple([base], [true], 224), {floor: 224, falls: new Map()});
  // The floor line is the lowest bottom of the steady blocks when that lies below the line given.
  assert.equal(topple([base], [true], 200).floor, 224);
  // A block straight above the base stands.
  assert.deepEqual(topple([base, [100, 175, 122, 199]], [true, true], 224).falls, new Map());
  // The base carries only the left of a block whose middle, 126, lies beyond its right edge: it falls to the right.
  assert.deepEqual(topple([base, [115, 175, 137, 199]], [true, true], 224).falls, new Map([[1, "KnockR"]]));
  // And only the right of one whose middle, 96, lies before its left edge: it falls to the left.
  assert.deepEqual(topple([base, [85, 175, 107, 199]], [true, true], 224).falls, new Map([[1, "KnockL"]]));
  // A block that nothing carries falls forward.
  assert.deepEqual(topple([base, [200, 100, 222, 124]], [true, true], 224).falls, new Map([[1, "KnockF"]]));
  // A block that is falling already starts no group of its own.
  assert.deepEqual(topple([base, [200, 100, 222, 124]], [true, false], 224).falls, new Map());
});

test("a block high above the floor carries less of its width", () => {
  // A block whose middle, 101, lies one pixel inside the left edge of the block below it stands on the base.
  const leaning = top => [90, top, 112, top + 24];
  assert.deepEqual(topple([[100, 200, 122, 224], leaning(175)], [true, true], 224).falls, new Map());
  // On a tower of five the block below it stands four of its heights above the floor and counts two pixels less on
  // each side, so it no longer carries the block's left half.
  const tower = Array.from({length: 5}, (_, level) => [100, 200 - 25 * level, 122, 224 - 25 * level]);
  assert.deepEqual(topple([...tower, leaning(75)], Array(6).fill(true), 224),
                   {floor: 224, falls: new Map([[5, "KnockL"]])});
});

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 0, clientY: 0};
const BUCKET = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1]];
// A block's groups: the frame a new block shows, the four ways it is knocked off, the faces of the two rolls that never
// play and the two rolls that do. A roll's faces are its second, fifth, eighth and eleventh frame.
const BLOCK = [["StackNeutral", 1], ["KnockL", 4], ["KnockR", 4], ["KnockB", 4], ["KnockF", 4],
               ["ShortRollB29", 4], ["ShortRollF29", 4], ["ShortRollL29", 11], ["ShortRollR29", 11]];
const isFace = (group, count, index) => group.startsWith("ShortRoll") && (count === 4 || [1, 4, 7, 10].includes(index));
const MEMBERSHIP = "babyz:Playroom:toys";
const key = id => "babyz:Playroom:toy:" + id;

function element(attributes = {}) {
  return {attributes, getAttribute: name => attributes[name] ?? null,
          setAttribute: (name, value) => { attributes[name] = String(value); },
          removeAttribute: name => { delete attributes[name]; }};
}

// A Playroom of 640 by 480 whose floor starts at row 300, on quiet ground. Every frame of a toy lies at its own
// origin: a block's is 32 by 33, so a block at (x, y) is drawn in (x, y)-(x + 32, y + 33) and measured in
// (x + 5, y + 4)-(x + 27, y + 28), and the bucket's is 60 by 80. A toy's view clones with the attributes its frames
// have by then, and moves when another view takes it after itself. An event a toy raises runs the toy's own listener
// and bubbles to the room's scene. `sounds` takes the toys' events but the question a block asks the buckets and the
// event that puts a new block in the hand, and `asked` the events raised on the scene itself.
function playroom(sounds, asked = []) {
  const toys = [], heard = {}, docHeard = {};
  const doc = {
    addEventListener(type, fn) { (docHeard[type] ??= []).push(fn); },
    dispatchEvent(event) { for (const fn of [...(docHeard[event.type] ?? [])]) fn(event); },
    getElementById: id => toys.find(toy => toy.id === id) ?? null,
    querySelectorAll: selector => selector.startsWith("template") ? [] : [...toys],
  };
  const cells = Array(10).fill("300").join(","), materials = Array(8).fill("d".repeat(10)).join(",");
  const surface = {dataset: {floorCell: "64", roomFloors: cells, roomMaterials: materials}};
  const scene = {
    dataset: {room: "Playroom"},
    addEventListener(type, fn) { (heard[type] ??= []).push(fn); },
    removeEventListener(type, fn) { heard[type] = heard[type].filter(listener => listener !== fn); },
    append(view) { view.parentElement = scene; },
    dispatchEvent(event) {
      asked.push(event.type);
      for (const fn of heard[event.type] ?? []) fn(event);
    },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      if (selector === "[data-block-structure]") {
        return toys.find(toy => "data-block-structure" in toy.attributes) ?? null;
      }
      return null;
    },
    querySelectorAll(selector) {
      const [, kind] = /data-toy-kind="([\w-]+)"/.exec(selector) ?? [];
      return toys.filter(toy => toy.dataset.toyKind === kind && !toy.id.includes("-closet-"));
    },
  };
  function made(id, kind, groups, [width, height], at = [0, 0]) {
    const frames = groups.flatMap(([group, count]) => Array.from({length: count}, (_, index) => ({
      name: group + " " + index,
      ...element({"data-toy-frame": group, x: "0", y: "0", width: String(width), height: String(height),
                  ...(isFace(group, count, index) ? {"data-neutral": ""} : {}),
                  ...(group === groups[0][0] ? {} : {display: "none"})})})));
    const listeners = {};
    const toy = {
      ...element({transform: `translate(${at[0]} ${at[1]})`}), id, dataset: {toyKind: kind, room: "Playroom"}, frames,
      listeners, ownerDocument: doc, closest: () => toy.ownerSVGElement.parentElement, setPointerCapture() {},
      addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) {
        if (event.type !== "babyz-closet-grab") sounds.push(event.type);
        listeners[event.type]?.(event);
        if (toy.closest(".scene") === scene) {
          for (const fn of heard[event.type] ?? []) fn(event);
        } else if (event.bubbles) toy.closest(".scene").dispatchEvent(event);
      },
      querySelector(selector) { return toy.querySelectorAll(selector)[0] ?? null; },
      querySelectorAll(selector) {
        const [, name, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attributes}) => (
          name in attributes && (value === undefined || attributes[name] === value)));
      },
    };
    toy.ownerSVGElement = {
      ...element(), parentElement: scene, style: {zIndex: ""}, viewBox: {baseVal: {width: 640, height: 480}},
      getScreenCTM: () => ({inverse() {}}),
      createSVGPoint: () => ({matrixTransform() { return this; }}),
      querySelector: () => toy,
      cloneNode() {
        const copy = made(toy.id, kind, groups, [width, height]);
        copy.frames.forEach(({attributes}, index) => {
          for (const name of Object.keys(attributes)) delete attributes[name];
          Object.assign(attributes, frames[index].attributes);
        });
        return copy.ownerSVGElement;
      },
      after(view) {
        const other = view.querySelector();
        if (toys.includes(other)) toys.splice(toys.indexOf(other), 1);
        toys.splice(toys.indexOf(toy) + 1, 0, other);
      },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    };
    return toy;
  }
  function add(id, kind, groups, size, at) {
    const toy = made(id, kind, groups, size, at);
    toys.push(toy);
    return toy;
  }
  return {doc, scene, toys, add};
}

function clockWith(records, random = () => 0) {
  const timers = new Set();
  const clock = {
    Math: {random},
    localStorage: {getItem: name => records.get(name) ?? null, setItem: (name, value) => records.set(name, value),
                   removeItem: name => records.delete(name)},
    addEventListener() {},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const run = updates => {
    for (let update = 0; update < updates; update++) advance();
  };
  return {clock, advance, run};
}

// The chest accepts a toy released near the left edge. The Back Yard starts with no blocks or models.
function withChest({doc, scene}) {
  const yard = new EventTarget(), picture = {firstElementChild: {}};
  yard.dataset = {room: "Back Yard"};
  yard.querySelector = selector => selector === "[data-room-floors]" ? scene.querySelector(selector) : null;
  yard.querySelectorAll = () => [];
  yard.append = view => { view.parentElement = yard; };
  const find = doc.getElementById, all = doc.querySelectorAll;
  doc.getElementById = id => id === "babyz-chest" ? {} : id === "chest-picture-block-bucket" ? picture : find(id);
  doc.querySelectorAll = selector => selector === "section.house-room"
    ? [{dataset: yard.dataset, querySelector: () => yard}] : all(selector);
  for (const target of [scene, yard]) {
    target.addEventListener("babyz-chest-drop", ({detail}) => {
      if (detail.point[0] > 80) return;
      if (detail.toy.dataset.toyKind === "block-bucket") assert.equal(detail.frame, picture.firstElementChild);
      else assert.equal(detail.frame.name, "ShortRollB29 0");
      detail.slot = 1;
    });
    target.addEventListener("babyz-chest-restore", ({detail}) => {
      if (detail.toy.dataset.toyKind === "block") assert.equal(detail.frame.name, "ShortRollB29 0");
      detail.accepted = true;
    });
  }
  return yard;
}

// The room with the hidden models of two blocks and a bucket at rest at (400, 350): its draw rectangle is
// (400, 350)-(460, 430), and the 35 rows below its top give the block. Every draw is 0, so the bucket gives the first
// model, a block the hand takes shows the first face of ShortRollB29, and a block draws friction 28, bounce 35 and
// size 35.
function room(records = new Map(), random = () => 0, travel = false) {
  const sounds = [], asked = [];
  const page = playroom(sounds, asked);
  const yard = travel && withChest(page);
  const timing = clockWith(records, random);
  bindBlocks(page.doc);
  for (const letter of ["1", "2"]) {
    const model = page.add("playroom-block-" + letter, "block", BLOCK, [32, 33]);
    model.ownerSVGElement.setAttribute("display", "none");
    bindNurseryToy(model, timing.clock);
  }
  const bucket = page.add("playroom-block-bucket-closet-1", "block-bucket", BUCKET, [60, 80], [400, 350]);
  bindNurseryToy(bucket, timing.clock);
  if (travel) restoreMembership(page.doc, timing.clock);
  const copy = number => page.doc.getElementById("playroom-block-1-closet-" + number);
  // A press on the bucket's top gives the hand the next block, which the hand lets go gently with its corner at
  // (x, y): the hand holds a block by (300, 300).
  let given = 0;
  function take() {
    bucket.listeners.pointerdown({...HAND, clientX: 430, clientY: 360});
    return copy(++given);
  }
  function letGo(block, x, y) {
    block.listeners.pointermove({...HAND, clientX: x + 300, clientY: y + 300});
    block.listeners.pointerup({...HAND, clientX: x + 300, clientY: y + 300, timeStamp: 31});
  }
  function drop(x, y) {
    const block = take();
    letGo(block, x, y);
    return block;
  }
  return {...page, ...timing, sounds, asked, records, bucket, take, letGo, drop, yard};
}

const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
const place = toy => /^translate\((\S+) (\S+)\)$/.exec(toy.attributes.transform).slice(1).map(Number);
const inStructure = toy => "data-block-structure" in toy.attributes;
const record = (records, toy) => JSON.parse(records.get(key(toy.id)));

function unpack(toy, scene) {
  const detail = {pointer: HAND, scene};
  toy.dispatchEvent(new CustomEvent("babyz-chest-take", {detail}));
  assert.equal(detail.taken, true);
  assert.equal(scene.dataset.heldToy, toy.id);
}

test("original loose blocks get distinct copies, keep their motion settings and can join a tower", async () => {
  function loose(x, kind = 6, type = 0) {
    const item = roomRecord("Block", [x, 300, x + 32, 333], {type, friction: 31, elasticity: 44});
    item.setInt32(0x228, kind, true);
    item.setInt32(0x240, 42, true);
    return item.buffer;
  }
  const file = roomFile("Playroom", loose(100), loose(200), loose(300, 8), loose(400, 6, 1));
  const other = roomFile("Back Yard", loose(250));
  const {changes, placed, skipped} = await roomToyPlan(room().doc, [file, other], new Map());
  assert.equal(placed, "2 toys in the Playroom, 1 toy in the Back Yard");
  assert.equal(skipped, 2);
  const {copies} = JSON.parse(changes.get("babyz:Playroom:toys"));
  assert.equal(new Set(copies).size, 3);
  const next = room(changes, undefined, true);
  const [base, top, visitor] = copies.map(id => next.doc.getElementById(id));
  assert.deepEqual([place(base), place(top), place(visitor)], [[100, 300], [200, 300], [250, 300]]);
  assert.equal(visitor.closest(".scene"), next.yard);
  assert.equal(top.dataset.toySize, "42");
  top.listeners.pointerdown({...HAND, clientX: 210, clientY: 310});
  next.letGo(top, 100, 270);
  const {stack, friction, elasticity} = record(changes, top);
  assert.deepEqual([stack, friction, elasticity], [base.id, 31, 44]);
  await assert.rejects(roomToyPlan(next.doc, [other, file], new Map(changes)), /No new toys/);
  const last = room(changes, undefined, true);
  assert.equal(inStructure(last.doc.getElementById(top.id)), true);
  assert.equal(roomBlocks(last.yard).length, 1);
});

test("the bucket gives both hands blocks in the destination and takes them back there", () => {
  const records = new Map();
  const {bucket, scene, yard, letGo, run, take, doc, asked} = room(records, undefined, true);
  bucket.listeners.pointerdown({...HAND, clientX: 430, clientY: 400});
  letGo(bucket, 20, 300);
  assert.equal(record(records, bucket).chest, 1);
  const inside = {};
  bucket.dispatchEvent(new CustomEvent("babyz-bucket-reach", {detail: inside}));
  assert.equal(inside.block, undefined);
  unpack(bucket, yard);
  letGo(bucket, 400, 350);
  run(5);
  const base = take();
  assert.equal(yard.dataset.heldToy, base.id);
  assert.equal(scene.dataset.heldToy, undefined);
  letGo(base, 100, 300);
  assert.equal(record(records, base).destination, "Back Yard");
  const oldDrop = {kind: "block", rect: [410, 360, 442, 393], offer: () => assert.fail("bucket stayed in Playroom")};
  scene.dispatchEvent({type: "babyz-drop-test", detail: oldDrop});
  const spare = take();
  letGo(spare, 410, 360);
  assert.equal(doc.getElementById(spare.id), null);
  const reach = {};
  bucket.dispatchEvent(new CustomEvent("babyz-bucket-reach", {detail: reach}));
  const top = reach.block;
  assert.equal(top.closest(".scene"), yard);
  assert.deepEqual(place(top), place(bucket));
  assert.equal(roomBlocks(scene).length, 0);
  doc.dispatchEvent({type: "babyz-toy-baby-hold", detail: {toy: top.id}});
  top.setAttribute("transform", "translate(100 270)");
  doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {toy: top.id, base: base.id}});
  assert.equal(record(records, top).stack, base.id);
  assert.ok(asked.includes("babyz-block-stack"));
  const again = room(records, undefined, true);
  assert.equal(again.bucket.closest(".scene"), again.yard);
  const column = {base: again.doc.getElementById(base.id), x: 150};
  again.yard.dispatchEvent(new CustomEvent("babyz-block-top", {detail: column}));
  assert.equal(column.top.id, top.id);
  assert.deepEqual(place(column.top), [100, 275]);
  column.top.listeners.pointerdown({...HAND, clientX: 110, clientY: 280});
  again.letGo(column.top, 410, 360);
  assert.equal(again.doc.getElementById(top.id), null);
  assert.equal(roomBlocks(again.yard).length, 1);
  assert.equal(record(records, column.base).stack, undefined);
  assert.equal(roomBlocks(again.scene).length, 0);
});

test("a block leaves its old tower for the chest and can join a tower in another room", () => {
  const records = new Map();
  const first = room(records, undefined, true);
  const base = first.drop(100, 300), top = first.drop(100, 270);
  top.listeners.pointerdown({...HAND, clientX: 110, clientY: 280});
  first.letGo(top, 20, 300);
  assert.equal(record(records, top).chest, 1);
  assert.equal(record(records, top).stack, undefined);
  assert.equal(inStructure(base), false);
  const next = room(records, undefined, true);
  const moved = next.doc.getElementById(top.id);
  assert.equal(moved.dataset.chestSlot, "1");
  unpack(moved, next.yard);
  moved.listeners.pointercancel(HAND);
  assert.equal(moved.dataset.chestSlot, "1");
  assert.equal(record(records, moved).chest, 1);
  unpack(moved, next.yard);
  next.letGo(moved, 100, 300);
  assert.equal(inStructure(moved), false);
  assert.deepEqual(shown(moved), ["ShortRollB29 0"]);
  assert.deepEqual(roomBlocks(next.scene).map(piece => piece.body.toy.id), [base.id]);
  const other = next.doc.getElementById(base.id);
  other.listeners.pointerdown({...HAND, clientX: 110, clientY: 305});
  next.letGo(other, 20, 300);
  unpack(other, next.yard);
  next.letGo(other, 100, 270);
  assert.equal(record(records, other).stack, moved.id);
  assert.equal(roomBlocks(next.scene).length, 0);
  assert.equal(roomBlocks(next.yard).length, 2);
  const detail = {rect: [90, 300, 140, 340], vx: 20, vy: 0, rolling: true};
  next.scene.dispatchEvent({type: "babyz-block-bump", detail});
  assert.equal(inStructure(moved), true);
  next.yard.dispatchEvent(new CustomEvent("babyz-block-bump", {detail}));
  assert.equal(inStructure(moved), false);
});

test("a press on the bucket's top gives the hand a block, and one below it carries the bucket", () => {
  const {bucket, sounds, records, take, toys} = room();
  const block = take();
  // The new block comes from the first model, in the hand by (300, 300), showing a face, and the bucket plays nothing.
  assert.equal(block.id, "playroom-block-1-closet-1");
  assert.deepEqual([place(block), shown(block), sounds], [[130, 60], ["ShortRollB29 0"], ["babyz-block-pickup"]]);
  assert.deepEqual([place(bucket), shown(bucket)], [[400, 350], ["RestingA 0"]]);
  assert.deepEqual(JSON.parse(records.get(MEMBERSHIP)).copies, ["playroom-block-1-closet-1"]);
  assert.equal(block.dataset.toySize, "35");
  // A block let go gently on the ground lies there with the face it shows and plays flavor 8's drop.
  block.listeners.pointermove({...HAND, clientX: 400, clientY: 600});
  block.listeners.pointerup({...HAND, clientX: 400, clientY: 600, timeStamp: 31});
  assert.deepEqual([place(block), shown(block), sounds.at(-1)], [[100, 300], ["ShortRollB29 0"], "babyz-block-drop"]);
  assert.deepEqual(record(records, block),
                   {rect: [100, 300, 132, 333], friction: 28, elasticity: 35, size: 35,
                   adjectives: [35, 90, 15, 35], face: 0});
  // The row 35 below the bucket's top is no longer the block's: the hand takes the bucket there.
  sounds.length = 0;
  bucket.listeners.pointerdown({...HAND, clientX: 430, clientY: 385});
  assert.deepEqual([shown(bucket), sounds], [["GrabbedA 0"], ["babyz-block-bucket-pickup"]]);
  assert.equal(toys.filter(toy => toy.id.includes("block-1-closet-")).length, 1);
});

test("a block let go gently above another one stands on it, and their records keep the structure", () => {
  const {sounds, records, drop, toys} = room();
  const base = drop(100, 300);
  sounds.length = 0;
  // The block's bottom, 298, lies 6 above the base's top, 304: it comes down to one row above that top.
  const top = drop(100, 270);
  assert.deepEqual(place(top), [100, 275]);
  // The base plays one of the stacking recordings, and the block's own release does not run: no drop sounds.
  assert.deepEqual(sounds, ["babyz-block-pickup", "babyz-block-stack"]);
  assert.deepEqual([inStructure(base), inStructure(top)], [true, true]);
  // The upper block is drawn after the lower one.
  assert.ok(toys.indexOf(top) > toys.indexOf(base));
  assert.deepEqual(record(records, top), {rect: [100, 275, 132, 308], friction: 28, elasticity: 35, size: 35,
                   adjectives: [35, 90, 15, 35], face: 0,
                                         stack: base.id});
  assert.equal("stack" in record(records, base), false);
  // A block let go gently beside the base, 3 pixels from it and 2 above its line, comes down to that line.
  sounds.length = 0;
  const side = drop(125, 298);
  assert.deepEqual([place(side), sounds, inStructure(side)],
                   [[125, 300], ["babyz-block-pickup", "babyz-block-stack"], true]);
  assert.equal(record(records, side).stack, base.id);
});

test("one host reports the tower's outer bounds and drawing order until the hand takes a piece", () => {
  const {scene, drop} = room();
  function drawings() {
    const detail = {};
    scene.dispatchEvent({type: "babyz-draw-order", detail});
    return detail.blocks;
  }
  const base = drop(100, 300);
  // The 32 by 33 drawing of a single block reaches ten further rows for this test.
  assert.deepEqual(drawings().get(base).rect, [100, 300, 132, 343]);
  const top = drop(100, 270), side = drop(125, 298);
  const stack = drawings();
  assert.deepEqual([...stack.keys()], [base]);
  // The top stands at 275. The host already reaches 343 before the structure adds 20 above and 10 below.
  assert.deepEqual(stack.get(base).rect, [100, 255, 157, 353]);
  assert.deepEqual(stack.get(base).layers.map(view => view.querySelector().id), [side.id, base.id, top.id]);
  top.listeners.pointerdown({...HAND, clientX: 116, clientY: 290});
  const after = drawings();
  assert.deepEqual(after.get(base).rect, [100, 280, 157, 353]);
  assert.deepEqual(after.get(base).layers.map(view => view.querySelector().id), [side.id, base.id]);
  assert.equal(after.get(top).layers, null);
});

test("a block let go gently away from every block lies by itself, and a thrown one stacks nowhere", () => {
  const {sounds, take, drop} = room();
  const base = drop(100, 300);
  const far = drop(300, 300);
  assert.deepEqual([inStructure(base), inStructure(far), sounds.at(-1)], [false, false, "babyz-block-drop"]);
  // A release that moved 40 pixels since the last update is a throw: no block answers it.
  const thrown = take();
  thrown.listeners.pointermove({...HAND, clientX: 360, clientY: 570});
  thrown.listeners.pointerup({...HAND, clientX: 400, clientY: 570, timeStamp: 31});
  assert.deepEqual([inStructure(base), inStructure(thrown)], [false, false]);
  assert.equal(sounds.includes("babyz-block-stack"), false);
});

function landingBase(scene, point, turn, room = [0, 0, 640, 480]) {
  const detail = {point, turn, room, base: null};
  scene.dispatchEvent({type: "babyz-block-side", detail});
  return detail.base;
}

test("landing beside a tower needs room on the turned side and a base within reach, with no random draw", () => {
  let draws = 0;
  const {scene, drop} = room(new Map(), () => { draws++; return 0; });
  const base = drop(284, 300);
  assert.equal(landingBase(scene, [300, 316], -1), null);
  drop(284, 270);
  const before = draws;
  // The host's own draw point is (300, 316). Its search includes the top edge and excludes the bottom.
  assert.equal(landingBase(scene, [201, 116], -1), base);
  assert.equal(landingBase(scene, [399, 325], 1), base);
  assert.equal(landingBase(scene, [300, 115], -1), null);
  assert.equal(landingBase(scene, [300, 326], 1), null);
  assert.equal(landingBase(scene, [200, 316], -1), null);
  assert.equal(landingBase(scene, [400, 316], 1), null);
  assert.equal(landingBase(scene, [300, 316], 0), null);
  for (const turn of [-1, 1]) {
    assert.equal(landingBase(scene, [300, 316], turn, [100, 0, 500, 480]), null);
    assert.equal(landingBase(scene, [300, 316], turn, [99, 0, 501, 480]), base);
  }
  assert.equal(draws, before);
});

test("landing beside a tower uses the outermost floor block even when the top overhangs it", () => {
  const {scene, drop} = room();
  drop(304, 300);
  const right = drop(419, 300), left = drop(189, 300);
  drop(304, 270); // The host at x 320 takes in both distant floor blocks.
  drop(184, 270);
  assert.equal(landingBase(scene, [120, 300], -1), left);
  assert.equal(landingBase(scene, [119, 300], -1), null);
  assert.equal(landingBase(scene, [519, 300], 1), right);
  assert.equal(landingBase(scene, [520, 300], 1), null);
  assert.equal(landingBase(scene, [205, 300], 1), null);
});

test("landing beside a tower checks the first host in range even if a closer tower would fit", () => {
  const {scene, drop} = room();
  const first = drop(204, 300);
  drop(204, 270);
  const second = drop(334, 360);
  drop(334, 330);
  assert.equal(landingBase(scene, [295, 316], -1), first);
  assert.equal(landingBase(scene, [320, 316], -1), null);
  assert.equal(landingBase(scene, [320, 326], -1), second);
  // The tower drawn first gets the attempt even if it joined the room later.
  first.ownerSVGElement.style.zIndex = "9";
  second.ownerSVGElement.style.zIndex = "2";
  assert.equal(landingBase(scene, [295, 316], -1), second);
  assert.equal(landingBase(scene, [320, 316], -1), second);
  first.ownerSVGElement.style.zIndex = "1";
  assert.equal(landingBase(scene, [320, 316], -1), null);
});

test("a baby places a block on its own base and can reach the new top", () => {
  const {doc, scene, drop, take, sounds, records} = room();
  const base = drop(100, 300), top = take();
  assert.equal(top.dataset.toyHold, "300,300");
  doc.dispatchEvent({type: "babyz-toy-baby-hold", detail: {toy: top.id, offered: true}});
  top.setAttribute("transform", "translate(100 270)");
  doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {toy: top.id, base: base.id}});
  assert.deepEqual(place(top), [100, 275]);
  assert.equal(record(records, top).stack, base.id);
  assert.equal(sounds.at(-1), "babyz-block-stack");
  const detail = {base, x: 150};
  scene.dispatchEvent({type: "babyz-block-top", detail});
  assert.equal(detail.top, top);
});

test("a baby landing beside a member reaches its column and drops only on that tower", () => {
  const {doc, scene, drop, take, records} = room();
  const host = drop(304, 300), side = drop(189, 300);
  drop(304, 270);
  const base = landingBase(scene, [120, 300], -1);
  assert.equal(base, side);
  assert.equal(record(records, side).stack, host.id);
  function babyDrop(x, y) {
    const piece = take();
    doc.dispatchEvent({type: "babyz-toy-baby-hold", detail: {toy: piece.id, offered: true}});
    piece.setAttribute("transform", `translate(${x} ${y})`);
    doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {toy: piece.id, base: base.id}});
    return piece;
  }
  // Line the new block up with the existing top. Five pixels higher would snap it to the next row.
  const top = babyDrop(189, 275);
  assert.deepEqual(place(top), [189, 275]);
  assert.equal(record(records, top).stack, host.id);
  const detail = {base, x: 205};
  scene.dispatchEvent({type: "babyz-block-top", detail});
  assert.equal(detail.top, top);
  const other = drop(70, 380), otherTop = drop(70, 350);
  assert.equal(record(records, otherTop).stack, other.id);
  assert.equal(inStructure(babyDrop(70, 325)), false);
});

test("Clean Up Toyz puts away the whole tower without a fall and leaves its hidden models", () => {
  const {scene, drop, toys, run, records} = room();
  const base = drop(100, 300), top = drop(100, 270);
  assert.ok(inStructure(base) && inStructure(top));
  const events = [], detail = {scene, count: 0};
  scene.addEventListener("babyz-event-to-all", event => events.push(event.detail.event));
  for (const toy of [...toys]) toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
  run(8);
  assert.equal(detail.count, 3); // The bucket and its two blocks.
  assert.deepEqual(events, []);
  assert.deepEqual(toys.map(toy => toy.id), ["playroom-block-1", "playroom-block-2"]);
  assert.equal(records.has(key(base.id)), false);
  assert.equal(records.has(key(top.id)), false);
});

test("a falling tower sends event 17 about the block that checked its support", () => {
  const {scene, drop} = room();
  const events = [];
  scene.addEventListener("babyz-event-to-all", ({detail, bubbles}) => {
    events.push([detail, bubbles, inStructure(detail.toy)]);
  });
  const base = drop(100, 300), top = drop(100, 270);
  assert.deepEqual(events, []);
  // ReHost makes the top the new host. Its check finds no support at the old base's line.
  base.listeners.pointerdown({...HAND, clientX: 116, clientY: 316});
  assert.deepEqual(events, [[{event: 17, toy: top, sprite: {type: 6, kind: 6, concept: 96, toy: top}}, true, false]]);
});

test("a structure whose base the hand takes lets its upper block fall, which bounces with a falling recording", () => {
  const {sounds, scene, run, drop} = room();
  const base = drop(100, 300), top = drop(100, 270);
  sounds.length = 0;
  base.listeners.pointerdown({...HAND, clientX: 116, clientY: 316});
  // The upper block is the structure's new host, which nothing carries: it is marked to fall to the base's line, 328.
  assert.deepEqual([inStructure(base), inStructure(top)], [false, false]);
  const [fallen] = roomBlocks(scene).filter(({body}) => body.toy === top);
  assert.deepEqual([fallen.fallFloor, fallen.dropped], [328, true]);
  assert.deepEqual(place(top), [100, 275]);
  // Its next update drops it. It meets the line fast enough to bounce, and comes to rest on a face no higher than
  // the line, which it then forgets.
  run(8);
  assert.ok(sounds.includes("babyz-block-fall"), sounds.join(" "));
  run(300);
  assert.ok(place(top)[1] >= 300, `the block lies at ${place(top)}`);
  const [name] = shown(top), [group, index] = name.split(" ");
  assert.ok(isFace(group, group.endsWith("L29") || group.endsWith("R29") ? 11 : 4, Number(index)), name);
  assert.equal(fallen.fallFloor, -1);
});

test("a crawl's use frees the base before its nudge moves it and tests the remaining blocks", () => {
  const {doc, scene, run, drop, records} = room();
  const base = drop(100, 300), top = drop(100, 270);
  assert.deepEqual([base, top].map(toy => toy.attributes["data-block-structure"]), ["host", "member"]);
  doc.dispatchEvent({type: "babyz-toy-nudge", detail: {toy: base.id, dx: 10, dy: 0}});
  assert.deepEqual([inStructure(base), inStructure(top)], [true, true]);
  doc.dispatchEvent({type: "babyz-toy-used", detail: {toy: base.id, room: true}});
  assert.deepEqual([inStructure(base), inStructure(top)], [false, false]);
  const fallen = roomBlocks(scene).find(({body}) => body.toy === top);
  assert.deepEqual([fallen.fallFloor, fallen.dropped], [328, true]);
  run(300);
  assert.ok(place(base)[0] > 100);
  assert.ok(place(top)[1] >= 300);
  assert.equal("stack" in record(records, top), false);
});

test("without the use a nudged base keeps its blocks until it moves", () => {
  const {doc, advance, run, drop, records} = room();
  const base = drop(100, 300), middle = drop(100, 270), top = drop(100, 245);
  doc.dispatchEvent({type: "babyz-toy-nudge", detail: {toy: base.id, dx: 10, dy: 0}});
  assert.deepEqual([place(base), record(records, middle).stack, record(records, top).stack],
                   [[100, 300], base.id, base.id]);
  advance();
  assert.ok(place(base)[0] > 100);
  assert.deepEqual([base, middle, top].map(inStructure), [false, false, false]);
  run(300);
  // Without the stability check they use the room floor at 300. The middle block's bottom is already at 308.
  assert.deepEqual(place(middle), [100, 275]);
  assert.ok(place(top)[1] > 250);
  for (const block of [middle, top]) assert.equal("stack" in record(records, block), false);
});

test("a block that the baby takes leaves its structure", () => {
  const {doc, records, drop} = room();
  const base = drop(100, 300), top = drop(100, 270);
  doc.dispatchEvent({type: "babyz-toy-baby-hold", detail: {toy: top.id}});
  assert.deepEqual([inStructure(base), inStructure(top)], [false, false]);
  assert.equal("stack" in record(records, top), false);
});

test("a block that the baby lets go or throws falls, bounces as a block does and lies on a face by itself", () => {
  // The throw is a gentle one, 6 to the right and 20 up, which keeps the block between the room's sides.
  for (const swat of [null, {dx: 6, dy: -20}]) {
    const {doc, sounds, run, drop} = room();
    const base = drop(100, 300), top = drop(100, 270);
    doc.dispatchEvent({type: "babyz-toy-baby-hold", detail: {toy: top.id}});
    // The baby's playback carries the block to (200, 100), 167 rows above the floor line.
    top.setAttribute("transform", "translate(200 100)");
    sounds.length = 0;
    doc.dispatchEvent({type: "babyz-toy-baby-drop", detail: {toy: top.id}});
    if (swat) doc.dispatchEvent({type: "babyz-toy-swat", detail: {toy: top.id, ...swat}});
    run(300);
    // It meets the ground fast enough to bounce, which plays a falling recording and rolls it onto a face.
    assert.ok(sounds.includes("babyz-block-fall"), sounds.join(" "));
    assert.ok(place(top)[1] > 100, `the block lies at ${place(top)}`);
    if (swat) assert.ok(place(top)[0] > 200, `the thrown block lies at ${place(top)}`);
    const [name] = shown(top), [group, index] = name.split(" ");
    assert.ok(isFace(group, group.endsWith("L29") || group.endsWith("R29") ? 11 : 4, Number(index)), name);
    assert.deepEqual([inStructure(base), inStructure(top)], [false, false]);
  }
});

test("a toy that rolls into the base of a structure knocks the base away, and the upper block falls", () => {
  const {scene, sounds, run, drop} = room();
  const base = drop(100, 300), top = drop(100, 270);
  sounds.length = 0;
  // A toy in the air does not move a block of the floor line.
  bumpBlocks(scene, {toy: null, rect: [90, 310, 110, 330], vx: 10, vy: 0, rolling: false});
  assert.deepEqual([inStructure(base), inStructure(top)], [true, true]);
  // Nor does a toy slower than 1.
  bumpBlocks(scene, {toy: null, rect: [90, 310, 110, 330], vx: 0.5, vy: 0, rolling: true});
  assert.deepEqual([inStructure(base), inStructure(top)], [true, true]);
  scene.dispatchEvent(new CustomEvent("babyz-block-bump",
                                      {detail: {toy: null, rect: [90, 310, 110, 330], vx: 10, vy: 0, rolling: true}}));
  assert.deepEqual([inStructure(base), inStructure(top)], [false, false]);
  run(300);
  // The base took half the toy's speed to the right, and the upper block fell to the base's line.
  assert.ok(place(base)[0] > 100, `the base lies at ${place(base)}`);
  assert.equal(place(base)[1], 300);
  assert.ok(place(top)[1] >= 300, `the upper block lies at ${place(top)}`);
  assert.ok(sounds.includes("babyz-block-fall"), sounds.join(" "));
});

test("even a drifting bubble at rest can dislodge a tower's base but leaves the upper row alone", () => {
  const {scene, clock, advance, run, drop, asked} = room();
  const base = drop(100, 300), top = drop(100, 270);
  // The bottom block spans [105, 127) by [304, 328). With all draws zero the bubble stays at the given point.
  function blow(x, y) {
    tubBubble({
      scene, clock, rect: [x - 10, y - 10, x + 50, y + 30], draw: () => 0, cursor: () => null, hidden: () => false,
      bubbles: {
        bubble: () => ({used: [0], pop: [1], place() {}, show() {}, remove() {},
                        rect: ([cx, cy]) => [cx - 3, cy - 3, cx + 3, cy + 3]}),
        event() {}, sound() {}, shell: () => [0, 0, 640, 480],
      },
    });
  }
  blow(116, 290);  // Only the upper block.
  blow(102, 315);  // Exactly against the left edge of the base.
  advance();
  assert.ok(inStructure(base) && inStructure(top));
  blow(103, 315);  // One pixel inside, at the bubble's fixed speed of 1.
  advance();
  assert.ok(!inStructure(base) && !inStructure(top));
  run(110);
  assert.ok(place(top)[1] >= 300);
  assert.equal(asked.filter(type => type === "babyz-block-bump").length, 2);
});

function carInPlayroom({doc, add, clock, scene}, at) {
  bindToyCars(doc);
  const groups = [["RestingSW", 1], ["DrivingSW", 10], ["GrabbedSW", 1], ["DroppedSW", 1], ["BeepingSW", 5]];
  const car = add("playroom-toy-car-closet-1", "toy-car", groups, [80, 80], at);
  bindNurseryToy(car, clock);
  const contacts = [];
  scene.addEventListener("babyz-block-bump", ({detail}) => {
    if (detail.toy === car) contacts.push(detail);
  });
  return {car, contacts};
}

test("the Red Toy Car can clip a tower's base before its smaller crash area gets there", () => {
  const page = room();
  const base = page.drop(100, 300), top = page.drop(100, 270);
  const {car, contacts} = carInPlayroom(page, [128, 260]);
  // The base ends at 127. The car heads SW, but its separate physics angle starts at zero.
  page.run(3);
  assert.equal(place(car)[0], 127);
  assert.ok(inStructure(base) && inStructure(top));
  page.run(2);
  assert.ok(!inStructure(base) && !inStructure(top));
  const hit = contacts.find(({rect}) => rect[0] < 127);
  assert.ok(hit.rect[0] + 20 > 127);
  assert.deepEqual([hit.vx, hit.vy, hit.rolling], [10, 0, true]);
  assert.ok(!page.sounds.includes("babyz-toy-car-crash"));
  const count = contacts.length;
  page.advance();
  assert.ok(place(base)[0] > 100);
  assert.equal(contacts.length, count);
});

test("a free car checks a stack at ground level, a held one skips it and a falling one checks only once", () => {
  const page = room();
  const base = page.drop(100, 300), top = page.drop(100, 270);
  const {car, contacts} = carInPlayroom(page, [100, 223]);
  // Only the top is inside the full car frame. No engine movement is needed for GetSpeed to answer 10.
  page.advance();
  assert.equal(contacts.length, 1);
  assert.ok(contacts[0].rolling);
  assert.ok(inStructure(base) && inStructure(top));
  const hand = {...HAND, clientX: 228, clientY: 140};
  car.listeners.pointerdown(hand);
  page.advance();
  assert.equal(contacts.length, 1);
  car.listeners.pointerup({...hand, timeStamp: 31});
  page.advance();
  assert.equal(contacts.length, 2);
  assert.equal(contacts[1].rolling, false);
  assert.ok(Math.abs(Math.hypot(contacts[1].vx, contacts[1].vy) - 10) < 1e-8);
  assert.ok(inStructure(base) && inStructure(top));
});

test("a toy that moves out of the hand tells the room's structures", () => {
  const {asked, advance, take, drop} = room();
  drop(100, 300);
  asked.length = 0;
  const thrown = take();
  thrown.listeners.pointermove({...HAND, clientX: 560, clientY: 400});
  thrown.listeners.pointerup({...HAND, clientX: 600, clientY: 400, timeStamp: 31});
  // No structure stands in the room, so the thrown block asks nothing.
  advance();
  advance();
  assert.deepEqual(asked, []);
  drop(100, 270);
  advance();
  assert.ok(asked.includes("babyz-block-bump"), asked.join(" "));
});

test("the bucket takes back a block let go gently over it, without a sound", () => {
  const {bucket, sounds, records, take, letGo, doc} = room();
  const block = take();
  sounds.length = 0;
  // The block's draw rectangle, (410, 360)-(442, 393), overlaps the bucket's.
  letGo(block, 410, 360);
  assert.equal(doc.getElementById(block.id), null);
  assert.deepEqual(sounds, []);
  assert.equal(records.has(key(block.id)), false);
  assert.equal(records.has(MEMBERSHIP), false);
  assert.deepEqual([place(bucket), shown(bucket)], [[400, 350], ["RestingA 0"]]);
});

test("the front block can take a block or stop it before the bucket, and a front bucket takes it back", () => {
  for (const [bucketLevel, y, answer] of [["2", 410, "stack"], ["2", 425, "stop"], ["12", 410, "bucket"]]) {
    const {bucket, sounds, records, drop, doc} = room();
    // The base lies below the bucket. Both releases overlap the bucket, which ends at y = 430.
    const base = drop(400, 440);
    base.ownerSVGElement.style.zIndex = "10";
    bucket.ownerSVGElement.style.zIndex = bucketLevel;
    sounds.length = 0;
    const block = drop(400, y);
    if (answer === "bucket") {
      assert.equal(doc.getElementById(block.id), null);
      assert.equal(records.has(key(block.id)), false);
      assert.deepEqual(sounds, ["babyz-block-pickup"]);
    } else {
      assert.equal(record(records, block).stack, answer === "stack" ? base.id : undefined);
      assert.deepEqual(sounds, ["babyz-block-pickup", "babyz-block-" + (answer === "stack" ? "stack" : "drop")]);
    }
  }
});

test("a seed box stops a block only in front of both the stack and the bucket", () => {
  for (const [boxLevel, bucketLevel, answer] of [["12", "8", "stop"], ["8", "12", "bucket"], ["8", "6", "stack"]]) {
    const {add, clock, bucket, records, drop, doc} = room();
    const base = drop(400, 440);
    const box = add("playroom-daisy-seeds", "daisy-seeds", BUCKET, [60, 80], [400, 420]);
    bindNurseryToy(box, clock);
    base.ownerSVGElement.style.zIndex = "10";
    bucket.ownerSVGElement.style.zIndex = bucketLevel;
    box.ownerSVGElement.style.zIndex = boxLevel;
    // The block can stand on the base, overlaps the bucket and has its draw point in the box's top 20 rows.
    const block = drop(400, 410);
    assert.equal(doc.getElementById(block.id), answer === "bucket" ? null : block);
    if (answer !== "bucket") assert.equal(record(records, block).stack, answer === "stack" ? base.id : undefined);
  }
});

test("a loose block or tower base over the box stops a cracker, while a tower member and bucket let it through", () => {
  // Overlap a loose block, a tower's base and its upper member. The block ends at x = 132. The bucket starts at 400.
  for (const [x, y, level, tower, taken] of [[108, 305, "8", false, false], [108, 305, "8", true, false],
                                           [108, 305, "2", true, true], [108, 275, "8", true, true],
                                           [132, 305, "8", false, true], [410, 360, "8", false, true]]) {
    const {add, clock, bucket, scene, drop, letGo, doc} = room();
    const base = drop(100, 300);
    base.ownerSVGElement.style.zIndex = level;
    if (tower) drop(100, 270).ownerSVGElement.style.zIndex = "9";
    bucket.ownerSVGElement.style.zIndex = "10";
    const model = add("playroom-cracker", "cracker", BUCKET, [16, 16]);
    model.ownerSVGElement.setAttribute("display", "none");
    const box = add("playroom-cracker-box", "cracker-box", BUCKET, [60, 80], [x - 20, y - 8]);
    box.ownerSVGElement.style.zIndex = "5";
    for (const toy of [model, box]) bindNurseryToy(toy, clock);
    box.listeners.pointerdown({...HAND, clientX: x - 15, clientY: y});
    const cracker = doc.getElementById(scene.dataset.heldToy);
    letGo(cracker, x, y);
    assert.equal(doc.getElementById(cracker.id), taken ? null : cracker, String([x, y, level, tower]));
  }
});

test("the last drawn block answers first even when the bucket gave it out first", () => {
  for (const firstInFront of [true, false]) {
    const {records, drop} = room();
    const first = drop(100, 300), second = drop(115, 300);
    first.ownerSVGElement.style.zIndex = firstInFront ? "10" : "1";
    second.ownerSVGElement.style.zIndex = "2";
    // Only the first reaches under the middle. The second overlaps the drawing and stops the search.
    const top = drop(100, 270);
    assert.equal(record(records, top).stack, firstInFront ? first.id : undefined);
  }
});

test("a reload gives back a structure with the faces its blocks showed", () => {
  const records = new Map();
  const first = room(records);
  const base = first.drop(100, 300), top = first.drop(100, 270);
  // The page as loaded again: the models, and the copies that the room's record names.
  const sounds = [];
  const page = playroom(sounds);
  const {clock} = clockWith(records);
  bindBlocks(page.doc);
  for (const letter of ["1", "2"]) {
    const model = page.add("playroom-block-" + letter, "block", BLOCK, [32, 33]);
    model.ownerSVGElement.setAttribute("display", "none");
    bindNurseryToy(model, clock);
  }
  restoreMembership(page.doc, clock);
  const again = id => page.doc.getElementById(id);
  assert.deepEqual([place(again(base.id)), place(again(top.id))], [[100, 300], [100, 275]]);
  assert.deepEqual([shown(again(base.id)), shown(again(top.id))], [["ShortRollB29 0"], ["ShortRollB29 0"]]);
  assert.deepEqual([inStructure(again(base.id)), inStructure(again(top.id))], [true, true]);
  const [host] = roomBlocks(page.scene).filter(({body}) => body.toy === again(base.id));
  assert.deepEqual(host.members.map(({body}) => body.toy.id), [top.id]);
  assert.equal(record(records, again(top.id)).stack, base.id);
  assert.deepEqual(sounds, []);
});
