// The diaper the hand takes off a baby on the changing table (web/babyz/intercom.mjs,
// babyz/clothing.md#a-garment-in-the-hand) and the Clothes Closet's diaper genie (web/babyz/diaper-genie.mjs,
// babyz/clothing.md#the-diaper-genie-on-the-pages), on authored document models: a diaper hangs from (300, 300),
// shows the groups of its kind and keeps the White Diaper's friction and bounce. A dirty diaper carried over the genie
// opens it, and let go gently there it goes inside, with its record, and the genie shuts. A clean one leaves the genie
// as it is. A press on the genie opens and shuts it while the hand holds nothing, and the room keeps its state.
import assert from "node:assert/strict";
import test from "node:test";
import {bindCloset, bindClosetDrops} from "../../web/babyz/closet.mjs";
import {bindDiaperGenie} from "../../web/babyz/diaper-genie.mjs";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0};
const PRESS = {isPrimary: true, button: 0};
const GENIE_KEY = "babyz:Clothes Closet:genie";

// A browser's localStorage that keeps its names in `records`.
const storageOf = records => ({getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                               removeItem: key => records.delete(key)});
// The storage the genie module asks for, as the page gives it.
const genieStorage = (records = new Map()) => () => storageOf(records);
// Authored frames of the two kinds of diaper, the first of each group at the rectangle of the White Diaper's first
// frame of that group: resting, grabbed and two dropped frames.
const DIAPER_FRAMES = {
  "white-diaper": [["RestingA", [274, 350, 335, 377]], ["GrabbedA", [273, 298, 334, 348]],
                   ["DroppedA", [273, 298, 334, 348]], ["DroppedA", [274, 350, 335, 377]]],
  "dirty-white-diaper": [["RestingDirty", [297, 393, 349, 438]], ["GrabbedDirty", [279, 297, 322, 351]],
                         ["DroppedDirty", [279, 297, 322, 351]], ["DroppedDirty", [297, 393, 349, 438]]],
};

// An element's attributes, kept as text.
function attributes(initial = {}) {
  const kept = new Map(Object.entries(initial).map(([key, value]) => [key, String(value)]));
  return {
    getAttribute: key => kept.get(key) ?? null,
    setAttribute: (key, value) => kept.set(key, String(value)),
    removeAttribute: key => kept.delete(key),
  };
}

// A frame of a group at its rectangle, shown or hidden.
function frame(group, [left, top, right, bottom], shown) {
  return {group, ...attributes({x: left, y: top, width: right - left, height: bottom - top,
                                ...(shown ? {} : {display: "none"})})};
}

function clockWith(records, random = () => 0) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random},
    localStorage: storageOf(records),
    addEventListener(type, listener) { if (type === "pagehide") hides.push(listener); },
    setTimeout(listener, ms) { assert.equal(ms, 30); timers.add(listener); return listener; },
    clearTimeout(listener) { timers.delete(listener); },
  };
  const advance = () => {
    for (const listener of [...timers]) { timers.delete(listener); listener(); }
  };
  return {clock, advance, pagehide: () => hides.forEach(listener => listener())};
}

// The Clothes Closet, 640 by 480 with its floor at y 440, the copy of a diaper of `kind` that the take-off gave the
// hand, and the diaper genie, shut, at the rectangles of its two frames. Events on the diaper bubble to the scene, and
// `events` keeps those of the diaper and of the genie in order.
function clothesCloset(kind) {
  const events = [], sceneListeners = {}, docListeners = {};
  const listen = (table, type, listener) => (table[type] ??= []).push(listener);
  const surface = {dataset: {floorCell: "160", roomFloors: "440,440,440,440", roomMaterials: "dddd,dddd,dddd"}};
  const scene = {
    dataset: {}, held: null,
    addEventListener: (type, listener) => listen(sceneListeners, type, listener),
    dispatchEvent(event) {
      for (const listener of sceneListeners[event.type] ?? []) listener(event);
      return !event.defaultPrevented;
    },
    querySelector(selector) {
      if (selector === "[data-room-floors]") return surface;
      return selector === '[data-held="true"]' ? this.held : null;
    },
    querySelectorAll: () => [],
  };
  const frames = DIAPER_FRAMES[kind].map(([group, rect], index) => frame(group, rect, index === 0));
  const view = {viewBox: {baseVal: {width: 640, height: 480}}, getScreenCTM: () => ({inverse() {}}),
                createSVGPoint: () => ({matrixTransform() { return this; }}), remove() { this.removed = true; }};
  const doc = {
    addEventListener: (type, listener) => listen(docListeners, type, listener),
    getElementById: id => id === diaper.id ? diaper : null,
  };
  const diaper = {
    id: `clothes-closet-${kind}-closet-1`,
    dataset: {toyKind: kind, garment: "White Diaper", room: "Clothes Closet", gravity: "15"},
    ...attributes({transform: "translate(0 0)"}),
    ownerDocument: doc, ownerSVGElement: view, closest: () => scene, setPointerCapture() {},
    querySelectorAll: selector => selector === "[data-toy-frame]" ? frames
      : frames.filter(({group}) => selector === `[data-toy-frame="${group}"]`),
    addEventListener(type, listener) { this[type] = listener; },
    dispatchEvent(event) {
      events.push(event.type);
      return scene.dispatchEvent(event);
    },
  };
  const genieFrames = {Closed: frame("Closed", [6, 314, 48, 338], true),
                       Genie_State1: frame("Genie_State1", [0, 292, 48, 338], false)};
  const genie = {
    ...attributes({"aria-pressed": "false"}),
    ownerDocument: doc, closest: () => scene,
    querySelector: selector => genieFrames[/data-genie-frame="([^"]+)"/.exec(selector)[1]],
    addEventListener(type, listener) { this[type] = listener; },
    dispatchEvent(event) { events.push(event.type); return true; },
  };
  return {
    scene, view, diaper, genie, events,
    // The genie's frames that show.
    shown: () => Object.keys(genieFrames).filter(name => genieFrames[name].getAttribute("display") !== "none"),
    // The hand moves the diaper it holds, and the move bubbles to the document.
    move(clientX, clientY, timeStamp) {
      const event = {...HAND, clientX, clientY, timeStamp};
      diaper.pointermove(event);
      for (const listener of docListeners.pointermove ?? []) listener(event);
    },
    // A dirty diaper let go at `point`: whether a listener of the scene takes it.
    drop(point) {
      const event = new CustomEvent("babyz-genie-drop",
                                    {cancelable: true, detail: {kind: "dirty-white-diaper", point}});
      for (const listener of sceneListeners["babyz-genie-drop"] ?? []) listener(event);
      return event.defaultPrevented;
    },
    // The toy asks in the room where it was released, even when it came from another room in the toy chest.
    closetDrop(kind, point) {
      const event = new CustomEvent("babyz-closet-drop", {cancelable: true, bubbles: true, detail: {kind, point, scene}});
      for (const listeners of [sceneListeners, docListeners]) {
        for (const listener of listeners[event.type] ?? []) listener(event);
      }
      return event.defaultPrevented;
    },
  };
}

test("a diaper hangs from (300, 300), shows its kind's groups and keeps the White Diaper's friction and bounce", () => {
  for (const [kind, random, elasticity] of [["white-diaper", () => 0, 20], ["dirty-white-diaper", () => 0.999, 30]]) {
    const records = new Map();
    const room = clothesCloset(kind);
    bindNurseryToy(room.diaper, clockWith(records, random).clock);
    room.diaper.pointerdown({...HAND, timeStamp: 1, clientX: 400, clientY: 400});
    // Clot::GetHoldMagic answers (300, 300), and the hand shows the grabbed group of the diaper's kind.
    assert.equal(room.diaper.getAttribute("transform"), "translate(100 100)");
    const shown = room.diaper.querySelectorAll("[data-toy-frame]")
      .filter(image => image.getAttribute("display") !== "none").map(({group}) => group);
    assert.deepEqual(shown, [kind === "white-diaper" ? "GrabbedA" : "GrabbedDirty"]);
    room.diaper.pointerup({...HAND, timeStamp: 1, clientX: 400, clientY: 400});
    // A dirty diaper asks the scene whether a genie takes it, and with none it drops as a clean one does.
    // Either way it is no garment a closet or the baby takes here, though a clean one asks the baby.
    assert.deepEqual(room.events, ["babyz-garment-pickup",
                                   kind === "white-diaper" ? "babyz-clothes-drop" : "babyz-genie-drop",
                                   "babyz-garment-drop"]);
    // The White Diaper's InitToyExtraCode sets friction 40 and draws a bounce of 20 + (rand() >> 2) % 11, which the
    // record of the place where the hand let it go keeps: 20 with a draw of 0 and 30 with 8183.
    const record = JSON.parse(records.get(`babyz:Clothes Closet:toy:${room.diaper.id}`));
    assert.deepEqual([record.friction, record.elasticity], [40, elasticity]);
  }
});

test("a garment let go over a baby that takes it goes on the baby at any speed, with the sound of a slow drop", () => {
  for (const [kind, clientX, taken] of [["white-diaper", 400, true], ["white-diaper", 200, true],
                                        ["dirty-white-diaper", 400, false]]) {
    const records = new Map([["babyz:Clothes Closet:toys",
                              JSON.stringify({away: [], copies: [`clothes-closet-${kind}-closet-1`]})]]);
    const room = clothesCloset(kind), asked = [];
    room.scene.addEventListener("babyz-clothes-drop", event => {
      asked.push(event.detail);
      event.preventDefault();
    });
    const {clock, advance, pagehide} = clockWith(records);
    bindNurseryToy(room.diaper, clock);
    room.diaper.pointerdown({...HAND, timeStamp: 1, clientX: 400, clientY: 400});
    // A release 200 pixels away from the last sample throws a toy.
    room.diaper.pointerup({...HAND, timeStamp: 31, clientX, clientY: 400});
    advance();
    pagehide();
    // GrabbedA, (273, 298)-(334, 348), held by (300, 300) at the hand has its draw point 3 right of it and 23 below.
    assert.deepEqual(asked, taken ? [{garment: "White Diaper", point: [clientX + 3, 423]}] : []);
    const asks = taken ? "babyz-clothes-drop" : "babyz-genie-drop";
    assert.deepEqual(room.events.slice(0, 3), ["babyz-garment-pickup", asks, "babyz-garment-drop"]);
    // The garment leaves the room, which no longer keeps its copy. The baby does not take a dirty diaper.
    assert.equal(room.view.removed, taken ? true : undefined);
    assert.equal(records.has("babyz:Clothes Closet:toys"), !taken);
  }
});

test("a dirty diaper carried over the genie opens it, and let go gently there it goes inside and the genie shuts", () => {
  const records = new Map([["babyz:Clothes Closet:toys",
                            JSON.stringify({away: [], copies: ["clothes-closet-dirty-white-diaper-closet-1"]})]]);
  const {clock, advance, pagehide} = clockWith(records);
  const room = clothesCloset("dirty-white-diaper");
  bindNurseryToy(room.diaper, clock);
  bindDiaperGenie(room.genie, genieStorage(records));
  room.diaper.pointerdown({...HAND, timeStamp: 1, clientX: 200, clientY: 100});
  // GrabbedDirty, (279, 297)-(322, 351), held at translate(-100 -200), has its draw point at (200, 124), far from the
  // genie.
  room.move(200, 100, 1);
  assert.deepEqual([room.shown(), room.events], [["Closed"], ["babyz-garment-pickup"]]);
  // At translate(-260 60) the draw point is (40, 384), inside Closed, (6, 314)-(48, 338), widened by 5 on each side
  // and by 90 below: the genie opens, once.
  room.move(40, 360, 31);
  room.move(42, 362, 31);
  assert.deepEqual(room.shown(), ["Genie_State1"]);
  assert.equal(room.genie.getAttribute("aria-pressed"), "true");
  // The grabbed diaper at translate(-258 62) has its draw point (42, 386) in the open genie's widened
  // Genie_State1 rectangle. The genie plays its own sound, and the diaper none.
  room.diaper.pointerup({...HAND, timeStamp: 61, clientX: 42, clientY: 362});
  advance();
  pagehide();
  assert.deepEqual(room.events, ["babyz-garment-pickup", "babyz-diaper-genie-open", "babyz-genie-drop",
                                 "babyz-diaper-genie-close"]);
  assert.deepEqual([room.shown(), room.genie.getAttribute("aria-pressed")], [["Closed"], "false"]);
  // The diaper leaves the page with its place, the room no longer keeps its copy, and it keeps the genie shut.
  assert.equal(room.view.removed, true);
  assert.equal(room.scene.dataset.heldToy, undefined);
  assert.deepEqual([...records], [[GENIE_KEY, "0"]]);
});

test("picking up a dirty diaper at the pail opens it without waiting for a pointer move", () => {
  const records = new Map(), room = clothesCloset("dirty-white-diaper");
  bindNurseryToy(room.diaper, clockWith(records).clock);
  bindDiaperGenie(room.genie, genieStorage(records));
  // The hand is above the pail but GrabbedDirty's center is at (40, 314), just inside.
  room.diaper.setAttribute("transform", "translate(-260 -110)");
  room.diaper.pointerdown({...HAND, timeStamp: 1, clientX: 40, clientY: 290});
  assert.deepEqual(room.events, ["babyz-garment-pickup", "babyz-diaper-genie-open"]);
  room.diaper.pointercancel(HAND);
  assert.equal(room.view.removed, undefined);
  assert.deepEqual(room.shown(), ["Genie_State1"]);
  assert.equal(records.get(GENIE_KEY), "1");
});

test("a keyboard lift and gentle release at the pail dispose of a dirty diaper only", () => {
  for (const dirty of [true, false]) {
    const room = clothesCloset(dirty ? "dirty-white-diaper" : "white-diaper");
    const records = new Map([["babyz:Clothes Closet:toys", JSON.stringify({away: [], copies: [room.diaper.id]})]]);
    const {clock, pagehide} = clockWith(records);
    bindNurseryToy(room.diaper, clock);
    bindDiaperGenie(room.genie, genieStorage(records));
    // RestingDirty's center (63, 415) is outside but GrabbedDirty's (40, 324) is inside.
    room.diaper.setAttribute("transform", "translate(-260 0)");
    const press = key => room.diaper.keydown({key, preventDefault() {}});
    press("Enter");
    assert.deepEqual(room.shown(), [dirty ? "Genie_State1" : "Closed"]);
    press(" ");
    pagehide();
    assert.equal(room.scene.dataset.heldToy, undefined);
    assert.deepEqual(room.shown(), ["Closed"]);
    assert.equal(Boolean(room.view.removed), dirty);
    assert.equal(records.has("babyz:Clothes Closet:toys"), !dirty);
    assert.deepEqual(room.events, dirty
      ? ["babyz-garment-pickup", "babyz-diaper-genie-open", "babyz-genie-drop", "babyz-diaper-genie-close"]
      : ["babyz-garment-pickup", "babyz-clothes-drop", "babyz-garment-drop"]);
  }
});

test("the pail tests the held diaper's centre before a loose diaper moves back inside the room", () => {
  for (const y of [403, 404]) {
    const records = new Map(), room = clothesCloset("dirty-white-diaper");
    bindNurseryToy(room.diaper, clockWith(records).clock);
    bindDiaperGenie(room.genie, genieStorage(records));
    room.diaper.pointerdown({...HAND, timeStamp: 1, clientX: 200, clientY: 100});
    room.move(42, 360, 31);
    room.move(42, y, 61);
    room.diaper.pointerup({...HAND, timeStamp: 91, clientX: 42, clientY: y});
    // GrabbedDirty ends at y + 51 and its centre at y + 24. RestingDirty would move either centre up to 366.
    assert.deepEqual(room.shown(), [y === 403 ? "Closed" : "Genie_State1"]);
    assert.equal(Boolean(room.view.removed), y === 403);
    const saved = records.get(`babyz:Clothes Closet:toy:${room.diaper.id}`);
    if (y === 403) assert.equal(saved, undefined);
    else assert.equal(JSON.parse(saved).rect[3], 480);
  }
});

test("a dirty diaper carried away again leaves the genie open, and a clean one leaves it shut", () => {
  for (const kind of ["dirty-white-diaper", "clean"]) {
    const room = clothesCloset(kind === "clean" ? "white-diaper" : kind);
    bindNurseryToy(room.diaper, clockWith(new Map()).clock);
    bindDiaperGenie(room.genie, genieStorage());
    room.diaper.pointerdown({...HAND, timeStamp: 1, clientX: 200, clientY: 100});
    room.move(40, 360, 31);
    // Nothing shuts the genie when the diaper moves away again (Clothes Closet RVA 0x1c5e-0x1cf2).
    room.move(300, 100, 61);
    room.diaper.pointerup({...HAND, timeStamp: 91, clientX: 300, clientY: 100});
    const dirty = kind === "dirty-white-diaper";
    assert.deepEqual(room.shown(), [dirty ? "Genie_State1" : "Closed"]);
    assert.deepEqual(room.events, dirty
      ? ["babyz-garment-pickup", "babyz-diaper-genie-open", "babyz-genie-drop", "babyz-garment-drop"]
      : ["babyz-garment-pickup", "babyz-clothes-drop", "babyz-garment-drop"]);
    assert.equal(room.view.removed, undefined);
  }
});

test("the genie takes a dirty diaper whose draw point lies in its frame widened by 5 on each side and 90 below", () => {
  const room = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(room.genie, genieStorage());
  // Shut, Closed (6, 314)-(48, 338) answers from (1, 314) to (52, 427).
  assert.deepEqual([[0, 320], [53, 320], [20, 313], [20, 428], [1, 314], [52, 427]].map(room.drop),
                   [false, false, false, false, true, true]);
  // Open, Genie_State1 (0, 292)-(48, 338) answers from (-5, 292). A diaper it takes shuts it.
  room.genie.pointerdown(PRESS);
  assert.deepEqual([[-6, 300], [20, 291], [-5, 292], [-5, 292]].map(room.drop), [false, false, true, false]);
  assert.deepEqual(room.events, ["babyz-diaper-genie-close", "babyz-diaper-genie-close", "babyz-diaper-genie-open",
                                 "babyz-diaper-genie-close"]);
});

test("the genie stops returns to the medicine cabinet behind it but leaves the diaper closet in front", () => {
  const room = clothesCloset("white-diaper"), doc = room.genie.ownerDocument;
  const shelves = [
    {id: "medicine-cabinet", dataset: {keeps: "ducky,rag", drop: "37,249,290,327"}},
    {id: "diaper-closet", dataset: {keeps: "white-diaper", drop: "50,320,255,383"}},
  ].map(shelf => ({...shelf, closest: selector => selector === ".scene" ? room.scene : null, querySelectorAll: () => []}));
  room.scene.querySelectorAll = selector => selector === ".closet-contents[data-keeps]" ? shelves : [];
  for (const shelf of shelves) bindCloset(doc, shelf);
  bindClosetDrops(doc);
  bindDiaperGenie(room.genie, genieStorage());
  // The medicine cabinet is open. The genie's right edge stays at 53 as its lid rises from 314 to 292.
  const ducky = point => room.closetDrop("ducky", point);
  assert.deepEqual([[37, 313], [37, 314], [52, 326], [53, 326]].map(ducky), [true, false, false, true]);
  assert.equal(room.closetDrop("white-diaper", [50, 320]), true);
  assert.deepEqual(room.events, []);
  room.genie.pointerdown(PRESS);
  assert.deepEqual([[37, 291], [37, 292], [52, 313], [53, 313]].map(ducky), [true, false, false, true]);
  assert.equal(room.closetDrop("rag", [52, 320]), false);
  assert.equal(room.closetDrop("white-diaper", [52, 320]), true);
  assert.deepEqual(room.events, ["babyz-diaper-genie-open"]);
  // The diaper closet refuses a dirty diaper, so the genie still takes it where all three overlap.
  assert.equal(room.closetDrop("dirty-white-diaper", [52, 320]), false);
  assert.equal(room.drop([52, 320]), true);
  assert.deepEqual(room.events, ["babyz-diaper-genie-open", "babyz-diaper-genie-close"]);
});

test("a press on the genie opens and shuts it while the hand holds nothing", () => {
  const room = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(room.genie, genieStorage());
  room.genie.pointerdown(PRESS);
  assert.deepEqual([room.shown(), room.genie.getAttribute("aria-pressed")], [["Genie_State1"], "true"]);
  // The keyboard presses it with Enter or Space, once for each key press.
  let prevented = 0;
  const key = (name, repeat = false) => room.genie.keydown({key: name, repeat, preventDefault: () => prevented++});
  key("Enter");
  key(" ", true);
  key("a");
  // Neither another button nor a press while the hand holds a toy or the baby changes it.
  room.genie.pointerdown({...PRESS, button: 2});
  room.scene.dataset.heldToy = "clothes-closet-ducky";
  room.genie.pointerdown(PRESS);
  delete room.scene.dataset.heldToy;
  room.scene.held = {};
  room.genie.pointerdown(PRESS);
  room.scene.held = null;
  key(" ");
  assert.deepEqual(room.events, ["babyz-diaper-genie-open", "babyz-diaper-genie-close", "babyz-diaper-genie-open"]);
  assert.equal(prevented, 2);
  assert.deepEqual(room.shown(), ["Genie_State1"]);
});

test("the room keeps the genie's state, and the next page shows a kept open genie without its sound", () => {
  // Sprite_Bi_State_Alpo's destructor keeps the state under "Area <room>'s Bi State Alpo Genie's State" as the room
  // deletes the genie (VA 0x6589b2-0x658a17). The page keeps it at each change.
  const records = new Map();
  const room = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(room.genie, genieStorage(records));
  room.genie.pointerdown(PRESS);
  assert.deepEqual([...records], [[GENIE_KEY, "1"]]);
  // DiaperGenie::Init shows Genie_State1 for a kept state 1 and plays nothing (Clothes Closet RVA 0x198c-0x1a08).
  const next = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(next.genie, genieStorage(records));
  assert.deepEqual([next.shown(), next.genie.getAttribute("aria-pressed"), next.events], [["Genie_State1"], "true", []]);
  // Shut again, it stays shut on the page after.
  next.genie.pointerdown(PRESS);
  assert.deepEqual([...records], [[GENIE_KEY, "0"]]);
  const after = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(after.genie, genieStorage(records));
  assert.deepEqual(after.shown(), ["Closed"]);
  // Another value leaves the genie shut, and so does a browser that refuses storage, where the genie still opens.
  records.set(GENIE_KEY, "open");
  const other = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(other.genie, genieStorage(records));
  assert.deepEqual(other.shown(), ["Closed"]);
  const refused = clothesCloset("dirty-white-diaper");
  bindDiaperGenie(refused.genie, () => { throw new Error("The browser refuses storage to this page."); });
  assert.deepEqual(refused.shown(), ["Closed"]);
  refused.genie.pointerdown(PRESS);
  assert.deepEqual([refused.shown(), refused.events], [["Genie_State1"], ["babyz-diaper-genie-open"]]);
});
