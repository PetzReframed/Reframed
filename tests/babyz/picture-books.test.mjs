// The Nursery bookshelf and a picture book with the original thirds and five spreads, but short animations
// (babyz/toys.md#the-picture-books).
import assert from "node:assert/strict";
import test from "node:test";
import {bindCloset, closetTaking} from "../../web/babyz/closet.mjs";
import {bindNurseryToy, restoreMembership, takeFromCloset} from "../../web/babyz/intercom.mjs";

const kind = "alphabet-book", id = kind + "-closet-1", key = "babyz:Nursery:toy:" + id;
const hand = (clientX, clientY, timeStamp = 1) =>
  ({isPrimary: true, pointerType: "touch", pointerId: 1, button: 0, clientX, clientY, timeStamp});

function nursery(records = new Map(), importedPage = null, house = false) {
  const timers = new Set(), sounds = [], events = [], copies = new Map();
  const clock = {
    Math: {random: () => 0}, localStorage: {getItem: key => records.get(key) ?? null,
      setItem: (key, value) => records.set(key, value), removeItem: key => records.delete(key)},
    setTimeout(fn, delay) { assert.equal(delay, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  function tick() {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  }
  const surface = {dataset: {floorCell: "768", roomFloors: "400", roomMaterials: "d"}};
  const scene = {
    dataset: {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    querySelectorAll(selector) { return selector === ".closet-contents[data-keeps]" && this === scene ? [shelf] : []; },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      if (selector === ".closet-contents[data-keeps]") return this.querySelectorAll(selector)[0] ?? null;
      if (selector === '.movable-toy [data-toy-kind="alphabet-book"]') return model;
      return null;
    },
  };
  const kitchen = {...scene, dataset: {room: "Kitchen"}, append(view) { view.parentElement = this; }};
  const doc = {
    addEventListener() {},
    getElementById(id) {
      if (house && id === "babyz-chest") return {};
      if (house && id === "chest-picture-" + kind) return {firstElementChild: model.frames[0]};
      return copies.get(id);
    },
    querySelectorAll(selector) {
      if (selector === ".movable-toy [role=button]") return [model];
      if (selector === "section.house-room") return [{dataset: kitchen.dataset, querySelector: () => kitchen}];
      return selector.endsWith('[data-toy-kind="alphabet-book"]') ? [model, ...copies.values()] : [];
    },
  };
  const shelf = {id: "nursery-bookshelf", dataset: {keeps: kind, drop: "123,226,543,429"},
    closest: selector => selector === ".scene" ? scene : null, querySelectorAll: () => []};
  bindCloset(doc, shelf, {}, clock);
  const node = attrs => ({attrs, getAttribute: key => attrs[key] ?? null,
    setAttribute(key, value) { attrs[key] = value; }, removeAttribute(key) { delete attrs[key]; }});
  function make(frames) {
    const toy = {
      ...node({transform: "translate(0 140)"}), id: kind, dataset: {toyKind: kind, pictureBook: "", toySize: "100"},
      frames, ownerDocument: doc, closest: () => toy.ownerSVGElement.parentElement ?? scene, setPointerCapture() {},
      querySelectorAll(selector) {
        const [, attr, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attrs}) => attr in attrs && (value === undefined || attrs[attr] === value));
      },
      addEventListener(type, fn) { this[type] = fn; },
      dispatchEvent(event) {
        if (event.type === "babyz-event-to-all") events.push(event.detail);
        if (event.type.startsWith("babyz-" + kind + "-")) sounds.push(event.type.slice(7 + kind.length));
        if (event.type === "babyz-closet-drop") {
          const {scene, kind, point} = event.detail;
          if (closetTaking(scene, kind, point)) event.preventDefault();
        }
        this[event.type]?.(event);
      },
      shown() { return frames.flatMap(({attrs}, i) => attrs.display ? [] : [i]); },
    };
    toy.ownerSVGElement = {
      ...node({display: "none"}), viewBox: {baseVal: {width: 768, height: 640}},
      getScreenCTM: () => ({inverse() {}}), createSVGPoint: () => ({matrixTransform() { return this; }}),
      querySelector: () => toy, cloneNode: () => make(frames.map(({attrs}) => node({...attrs}))).ownerSVGElement,
      after(view) { const copy = view.querySelector(); copies.set(copy.id, copy); },
      remove() { copies.delete(toy.id); },
    };
    return toy;
  }
  const model = make(["FrontRest", "MiddleRest", "MiddleRest", "MiddleRest", "BackRest",
                      "ForePage", "ForePage", "BackPage", "PreGrabbed", "GrabbedA", "DroppedA"].map((group, i) =>
    node({"data-toy-frame": group, x: 185, y: 337, width: 247, height: 133, ...(i ? {display: "none"} : {})})));
  if (importedPage) {
    model.id = "alphabet-book-7";
    model.dataset.pictureBook = String(importedPage);
    model.dataset.placement = "185,477,432,610,62,54,p" + importedPage;
    model.dataset.friction = "62";
    model.dataset.elasticity = "54";
    model.ownerSVGElement.removeAttribute("display");
    model.frames[0].setAttribute("display", "none");
    model.frames[importedPage - 1].removeAttribute("display");
  }
  bindNurseryToy(model, clock);
  restoreMembership(doc, clock);
  function take() {
    const pointer = {...hand(210, 300), target: {closest: () => scene}};
    assert.equal(takeFromCloset(doc, {toy: kind, pointer}, clock), true);
    return copies.get(kind + "-closet-" + copies.size);
  }
  return {records, copies, scene, take, tick, sounds, events, model, doc, kitchen};
}

function drop(toy, y = 440) {
  toy.pointermove(hand(300, y, 31));
  toy.pointerup(hand(300, y, 61));
}

test("a shelf copy opens on release, turns once per press and stops at both ends", () => {
  const {take, tick, records, scene, sounds, events} = nursery();
  const toy = take();
  assert.deepEqual(toy.shown(), [9]);  // GrabbedA straight from the shelf
  assert.equal(toy.dataset.pictureBook, "1");
  assert.equal(toy.getAttribute("transform"), "translate(-90 0)");
  drop(toy);
  assert.deepEqual(toy.shown(), [10]);
  const next = () => toy.pointerdown(hand(350, 477));
  next();  // still opening
  tick();
  assert.deepEqual(toy.shown(), [0]);
  assert.deepEqual(JSON.parse(records.get(key)), {rect: [185, 477, 432, 610], page: 1, friction: 60, elasticity: 50});
  toy.pointerdown(hand(266, 609));  // first page, no previous spread
  toy.pointerdown(hand(432, 477));  // exclusive right edge
  toy.pointerdown(hand(350, 610));  // exclusive bottom edge
  assert.deepEqual(sounds, ["pickup", "drop"]);
  for (let spread = 2; spread <= 5; spread++) {
    next();
    assert.deepEqual(toy.shown(), [5]);
    assert.equal(toy.dataset.pictureBook, String(spread));
    assert.equal(scene.dataset.heldToy, undefined);
    tick();
    next();  // second turn frame still showing
    assert.deepEqual(toy.shown(), [6]);
    tick();
    assert.deepEqual(toy.shown(), [spread - 1]);
    assert.equal(JSON.parse(records.get(key)).page, spread);
  }
  next();
  assert.deepEqual(toy.shown(), [4]);
  toy.pointerdown(hand(266, 609));
  assert.deepEqual(toy.shown(), [7]);
  assert.equal(toy.dataset.pictureBook, "4");
  tick();
  assert.deepEqual(toy.shown(), [3]);
  assert.deepEqual(sounds, ["pickup", "drop", ...Array(5).fill("turn")]);
  assert.deepEqual(events.map(({event}) => event), [17, 13, 13, 13, 13, 13]);
  for (const detail of events) {
    assert.equal(detail.toy, toy);
    assert.deepEqual(detail.sprite, {type: 39, kind: 6, concept: 103, toy});
  }
});

test("each copy remembers its own page through a lift, cancellation and reload, and forgets it on shelf return", () => {
  const {take, tick, records} = nursery();
  const first = take();
  drop(first);
  tick();
  first.pointerdown(hand(431, 500));
  tick();
  tick();
  first.pointerdown(hand(267, 500));  // first pixel of the grip
  assert.deepEqual(first.shown(), [8]);
  tick();
  assert.deepEqual(first.shown(), [9]);
  first.pointercancel(hand(267, 500));
  assert.deepEqual(first.shown(), [1]);
  first.pointerdown(hand(349, 500));  // last pixel of the grip
  drop(first);
  tick();
  assert.deepEqual(first.shown(), [1]);
  const second = take();
  drop(second);
  tick();
  const reloaded = nursery(records);
  const copy = reloaded.copies.get(id);
  assert.deepEqual(copy.shown(), [1]);
  assert.equal(copy.dataset.pictureBook, "2");
  assert.deepEqual(reloaded.copies.get(second.id).shown(), [0]);
  copy.pointerdown(hand(300, 500));
  drop(copy, 210);
  reloaded.tick();
  assert.deepEqual(reloaded.events, []);
  assert.deepEqual(reloaded.sounds, ["pickup", "drop"]);
  assert.equal(reloaded.copies.has(id), false);
  assert.equal(records.has(key), false);
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toys")), {away: [], copies: [second.id]});
});

test("a gentle release can return a book just beyond the four painted edges of the Nursery shelf", () => {
  // The centre of this fixture's held frame is 8 pixels right and 103 below the hand.
  for (const [cx, cy, dx, returns] of [
    [122, 320, 0, false], [123, 320, 0, true], [542, 320, 0, true], [543, 320, 0, false],
    [300, 225, 0, false], [300, 226, 0, true], [300, 428, 29, true], [300, 429, 0, false],
    [300, 428, 30, false],
  ]) {
    const room = nursery(), book = room.take();
    book.pointermove(hand(cx - 8 - dx, cy - 103, 31));
    book.pointerup(hand(cx - 8, cy - 103, 61));
    assert.equal(room.copies.has(id), !returns, `release at ${cx},${cy} moving ${dx}`);
    assert.deepEqual(room.events.map(({event}) => event), returns ? [] : [17]);
  }
});

test("a closed book goes into the red chest first where it overlaps the Nursery shelf's return area", () => {
  for (const [x, y, target] of [[34, 250, "chest"], [103, 250, "chest"], [104, 250, "shelf"],
                                [109, 250, "shelf"], [104, 359, "floor"]]) {
    const room = nursery(new Map(), null, true);
    // The last GrabbedA frame of the Alphabet Book. Its centre is 44 pixels right and 70 below the grip.
    Object.assign(room.model.frames[9].attrs, {x: 276, y: 298, width: 137, height: 144});
    const book = room.take(), offers = [];
    // The open red chest stands flush left. Its last 25 columns overlap the shelf's return area.
    book.addEventListener("babyz-chest-drop", ({detail}) => {
      offers.push(detail.point);
      const [cx, cy] = detail.point;
      if (cx >= 0 && cx < 148 && cy >= 205 && cy < 375) detail.slot = 0;
    });
    book.pointermove(hand(x, y, 31));
    book.pointerup(hand(x, y, 61));
    // Fitting the 247-pixel spread on screen first would move the book's centre to x 159.
    assert.deepEqual(offers, [[x + 44, y + 70]]);
    assert.equal(room.copies.has(id), target !== "shelf");
    if (target === "shelf") {
      assert.equal(room.records.has(key), false);
    } else if (target === "chest") {
      assert.equal(JSON.parse(room.records.get(key)).chest, 0);
      assert.equal(book.ownerSVGElement.getAttribute("display"), "none");
    } else {
      room.tick();
      assert.deepEqual(book.shown(), [0]);
      assert.equal(JSON.parse(room.records.get(key)).rect[0], 0);
    }
  }
});

test("a book unpacked in the Kitchen keeps its spread while the Nursery offers a fresh copy", () => {
  const records = new Map([
    ["babyz:Nursery:toys", JSON.stringify({away: [], copies: [id]})],
    [key, JSON.stringify({rect: [185, 477, 432, 610], friction: 62, elasticity: 54, page: 4, chest: 0})],
  ]);
  const room = nursery(records, null, true);
  const item = {dataset: {takes: kind, unique: "", slot: "0", entry: "0"}, setAttribute() {}, removeAttribute() {}};
  const shelf = bindCloset(room.doc, {
    dataset: {slots: "0,0,20,20"}, closest: selector => selector === ".scene" ? room.scene : null,
    querySelectorAll: selector => selector === "[data-closet-item]" ? [item] : [],
  });
  assert.equal(shelf.itemAt(0), undefined);
  const packed = room.copies.get(id), detail = {scene: room.kitchen, pointer: hand(300, 300), taken: false};
  packed.dispatchEvent(new CustomEvent("babyz-chest-take", {detail}));
  assert.equal(detail.taken, true);
  drop(packed);
  room.tick();
  assert.equal(shelf.itemAt(0), item);
  const second = room.take();
  drop(second);
  room.tick();
  assert.equal(shelf.itemAt(0), undefined);
  const reopened = nursery(records, null, true);
  const first = reopened.copies.get(id), fresh = reopened.copies.get(second.id);
  assert.equal(first.closest(".scene"), reopened.kitchen);
  assert.equal(fresh.closest(".scene"), reopened.scene);
  assert.deepEqual([first.dataset.pictureBook, fresh.dataset.pictureBook], ["4", "1"]);
  assert.deepEqual([first.shown(), fresh.shown()], [[3], [0]]);
});

test("a native book starts on its saved spread, then remembers a turn and a return to the shelf", () => {
  const {model, records, tick} = nursery(new Map(), 4);
  assert.equal(model.dataset.pictureBook, "4");
  assert.deepEqual(model.shown(), [3]);
  model.pointerdown(hand(431, 500));
  tick();
  tick();
  const entry = model.id + ":" + model.dataset.placement;
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:" + entry)),
                   {rect: [185, 477, 432, 610], page: 5, friction: 62, elasticity: 54});
  const reloaded = nursery(records, 4);
  assert.deepEqual(reloaded.model.shown(), [4]);
  // A different starting spread identifies a different import even when the session and rectangle match.
  assert.deepEqual(nursery(records, 2).model.shown(), [1]);
  reloaded.model.pointerdown(hand(300, 500));
  drop(reloaded.model, 210);
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toys")), {away: [entry], copies: []});
  assert.equal(nursery(records, 4).model.ownerSVGElement.getAttribute("display"), "none");
  assert.equal(nursery(records, 2).model.ownerSVGElement.getAttribute("display"), null);
});

test("a corrupt page number or wrong-sized record cannot select a spread", () => {
  const {take, records} = nursery();
  drop(take());
  const good = JSON.parse(records.get(key));
  for (const invalid of [{page: 0}, {page: 6}, {page: 2.5}, {page: "3"}, {page: 4, rect: [1, 1, 2, 2]}]) {
    records.set(key, JSON.stringify({...good, ...invalid}));
    assert.deepEqual(nursery(records).copies.get(id).shown(), [0]);
  }
});
