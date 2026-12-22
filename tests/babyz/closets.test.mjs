import assert from "node:assert/strict";
import test from "node:test";
import {createHouseTimers} from "../../web/babyz/house-travel.mjs";
import {REPEAT_UPDATES, TAKEN_UPDATES, bindClosetDrops, bindRoomCloset, buttonUpdate, closetTaking}
  from "../../web/babyz/closet.mjs";

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {tagName: tag.toUpperCase(), id, dataset: {...dataset}, attributes: {...attributes}, children,
                         parent: null, listeners: {}});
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
    if (selector.includes(",")) return selector.split(",").some(part => this.matches(part));
    const compound = /^(\.[\w-]+)(\[.+\])$/.exec(selector.trim());
    if (compound) return this.matches(compound[1]) && this.matches(compound[2]);
    const data = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(selector.trim());
    if (data) {
      const key = data[1].replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      return key in this.dataset && (data[2] === undefined || this.dataset[key] === data[2]);
    }
    if (selector.startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(selector.slice(1));
    return this.tagName === selector.toUpperCase();
  }
  querySelectorAll(selector) { return this.descendants().filter(node => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node; node = node.parent) if (node.matches(selector)) return node;
    return null;
  }
}

test("the Nursery shelf takes the slot under the pointer at native size and scaled down", () => {
  // The 58-pixel covers overlap, but RunClicks tests the slot edges from Nursery.env (RVA 0x207a).
  const titles = ["toy-book", "shape-book", "number-book", "color-book", "alphabet-book"];
  const shelf = new FakeNode("svg", {id: "nursery-bookshelf", dataset: {
    columns: "1", limit: "-1", slots: "170,289,215,364;215,291,260,366;260,293,305,368;305,295,360,370;" +
      "360,297,405,372;405,299,460,374;460,301,505,376"},
    children: titles.map((takes, i) => new FakeNode("use", {dataset: {
      closetItem: takes, slot: String(i), entry: String(i), takes, unique: ""}}))});
  const prop = new FakeNode("svg", {attributes: {class: "movable-toy"}});
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [shelf, prop]});
  const doc = new FakeNode("document", {children: [scene]});
  const taken = [];
  doc.addEventListener("babyz-closet-take", event => taken.push(event.detail.toy));
  const closet = bindRoomCloset(doc, shelf, {setTimeout() {}, clearTimeout() {}});
  for (const scale of [1, 0.625]) {
    shelf.getScreenCTM = () => ({inverse: () => ({scale: 1 / scale})});
    shelf.createSVGPoint = () => ({matrixTransform(m) { return {x: this.x * m.scale, y: this.y * m.scale}; }});
    function press(x, y, target = scene) {
      closet.reset();
      scene.dispatchEvent({type: "pointerdown", target, isPrimary: true, button: 0, clientX: x * scale, clientY: y * scale});
      return taken.pop();
    }
    assert.equal(press(198, 288), undefined);
    assert.equal(press(198, 289), "toy-book");
    assert.equal(press(214, 330), "toy-book");
    assert.equal(press(215, 330), "shape-book");
    assert.equal(press(404, 330), "alphabet-book");
    assert.equal(press(405, 330), undefined);
    assert.equal(press(198, 364), undefined);
    // A toy restored in front of the shelf gets the press first.
    assert.equal(press(198, 330, prop), undefined);
  }
});

test("a closet button lights under the pointer, fires at a press and again every eighth held update", () => {
  const button = {hit: [10, 10, 20, 20], state: 0, repeat: 0};
  assert.equal(buttonUpdate(button, "up", [5, 5]), false);
  assert.equal(button.state, 0);
  // The right and bottom edges lie outside.
  assert.equal(buttonUpdate(button, "up", [20, 15]), false);
  assert.equal(button.state, 0);
  assert.equal(buttonUpdate(button, "up", [10, 10]), false);
  assert.equal(button.state, 1);
  assert.equal(buttonUpdate(button, "new", [10, 10]), true);
  assert.deepEqual([button.state, button.repeat], [2, REPEAT_UPDATES]);
  // Held, the depressed frame gives way to the lit one until the count runs out.
  const fired = [];
  for (let update = 1; update <= 2 * REPEAT_UPDATES; update++) {
    fired.push(buttonUpdate(button, "held", [12, 12]));
    assert.equal(button.state, fired.at(-1) ? 2 : 1);
  }
  assert.deepEqual(fired.flatMap((fire, index) => fire ? [index + 1] : []), [REPEAT_UPDATES, 2 * REPEAT_UPDATES]);
  // Off the button the state drops to 0 and the count waits. Back on it, the count goes on.
  assert.equal(buttonUpdate(button, "held", [30, 30]), false);
  assert.deepEqual([button.state, button.repeat], [0, REPEAT_UPDATES]);
  assert.equal(buttonUpdate(button, "up", [12, 12]), false);
  assert.deepEqual([button.state, button.repeat], [1, 0]);
  // A press that starts beside the button and slides onto it finds the count at 0 and fires at once.
  assert.equal(buttonUpdate(button, "new", [30, 30]), false);
  assert.equal(button.state, 0);
  assert.equal(buttonUpdate(button, "held", [15, 15]), true);
  assert.deepEqual([button.state, button.repeat], [2, REPEAT_UPDATES]);
  // A new press on a button already depressed does not fire it again.
  assert.equal(buttonUpdate(button, "new", [15, 15]), false);
});

// Two authored one-column closets of two shown slots in one room. The first holds four entries, so its limit is
// 4 - (2 - 1) = 3, and its buttons also move the second, which holds three entries and no buttons. Entry 1 of the
// first closet is a ball the page carries, which the closet also takes back over (0, 0)-(20, 40).
function room(books = null, house = false) {
  const items = (closet, count) => Array.from({length: count}, (_, entry) => [0, 1].flatMap(slot =>
    entry - slot >= 0 && entry - slot < count - 1 ? [new FakeNode("use", {dataset: {
      closetItem: `${closet}-${entry}`, slot: String(slot), entry: String(entry), ...(closet === "a" && entry === 1 ?
        {takes: "star-ball"} : {})}, attributes: entry === slot ? {} : {display: "none"}})] : [])).flat();
  const frames = () => [1, 2].map(state => new FakeNode("image", {dataset: {buttonState: String(state)},
                                                                  attributes: {display: "none"}}));
  const up = new FakeNode("g", {dataset: {closetButton: "up", hit: "100,0,110,10"}, children: frames()});
  const down = new FakeNode("g", {dataset: {closetButton: "down", hit: "100,10,110,20"}, children: frames()});
  const first = new FakeNode("svg", {id: "first-closet", attributes: {class: "closet-contents"}, dataset: {
    roomCloset: "", slots: "0,0,20,20;0,20,20,40", columns: "1", limit: "3", linked: "second-closet",
    keeps: "star-ball", drop: "0,0,20,40"}, children: [...items("a", 4), up, down]});
  const second = new FakeNode("svg", {id: "second-closet", dataset: {roomCloset: "", slots: "40,0,60,20;40,20,60,40",
    columns: "1", limit: "2"}, children: items("b", 3)});
  for (const svg of [first, second]) {
    svg.getScreenCTM = () => ({inverse: () => ({})});
    svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  }
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [first, second]});
  // The stock picture books carry flag 0x20. An imported room can already have several copies.
  if (books) {
    first.dataset.keeps = "alphabet-book";
    for (const item of first.querySelectorAll('[data-entry="1"]')) {
      Object.assign(item.dataset, {takes: "alphabet-book", unique: ""});
    }
    for (const book of books) {
      book.ownerSVGElement.parent = scene;
      scene.children.push(book.ownerSVGElement);
    }
  }
  const section = house && new FakeNode("section", {children: [scene]});
  const doc = new FakeNode("document", {children: [section || scene]});
  const timers = [];
  const clock = {
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
  };
  const observers = [], rooms = house && createHouseTimers(clock);
  if (rooms) {
    section.matches = selector => selector === "section.house-room";
    clock.MutationObserver = class {
      constructor(callback) { this.callback = callback; }
      observe(target) { assert.equal(target, section); observers.push(this.callback); }
    };
    scene.babyzTimers = rooms.forScene(scene);
    rooms.enter(scene);
  }
  const events = [];
  for (const type of ["babyz-closet-scroll", "babyz-closet-refill", "babyz-closet-take"]) {
    doc.addEventListener(type, event => events.push([type, event.detail?.toy]));
  }
  const closets = [bindRoomCloset(doc, first, clock), bindRoomCloset(doc, second, clock)];
  const pointer = (type, [clientX, clientY]) =>
    ({type, clientX, clientY, target: scene, pointerId: 1, isPrimary: true, button: 0, bubbles: true});
  return {
    doc, scene, first, second, up, down, closets, timers, events,
    hide(hidden) {
      section.hidden = hidden;
      rooms.enter(hidden ? {} : scene);
      for (const callback of observers) callback();
    },
    at: (type, point) => scene.dispatchEvent(pointer(type, point)),
    press(point) {
      scene.dispatchEvent(pointer("pointerdown", point));
      scene.dispatchEvent(pointer("pointerup", point));
    },
    tick() { for (const callback of timers.splice(0)) callback(); },
    shown: svg => svg.querySelectorAll("[data-closet-item]").filter(node => node.getAttribute("display") === null)
      .map(node => node.dataset.closetItem),
    state: button => button.children.find(node => node.getAttribute("display") === null)?.dataset.buttonState ?? "0",
  };
}

test("a closet's buttons move it and the closets the room links a row at a time within the limit", () => {
  const r = room();
  assert.deepEqual([r.shown(r.first), r.shown(r.second)], [["a-0", "a-1"], ["b-0", "b-1"]]);
  r.at("pointermove", [105, 15]);
  assert.deepEqual([r.state(r.up), r.state(r.down)], ["0", "1"]);
  // A press on Down depresses it and moves both closets, with one case sound for each that moved.
  r.at("pointerdown", [105, 15]);
  assert.equal(r.state(r.down), "2");
  assert.deepEqual([r.shown(r.first), r.shown(r.second)], [["a-1", "a-2"], ["b-1", "b-2"]]);
  assert.deepEqual(r.events, [["babyz-closet-scroll", undefined], ["babyz-closet-scroll", undefined]]);
  // Held, it shows lit, then fires again at the eighth update. The second closet has reached its limit, so only the
  // first moves and sounds.
  r.tick();
  assert.equal(r.state(r.down), "1");
  for (let update = 2; update <= REPEAT_UPDATES; update++) r.tick();
  assert.equal(r.state(r.down), "2");
  assert.deepEqual([r.shown(r.first), r.shown(r.second)], [["a-2", "a-3"], ["b-1", "b-2"]]);
  assert.equal(r.events.length, 3);
  r.at("pointerup", [105, 15]);
  assert.deepEqual([r.state(r.down), r.timers.length], ["1", 0]);
  // At its limit the first closet stays where it is and plays nothing.
  r.at("pointerdown", [105, 15]);
  r.at("pointerup", [105, 15]);
  assert.deepEqual([r.closets[0].position, r.events.length], [2, 3]);
  // Up moves both back.
  r.at("pointerdown", [105, 5]);
  r.at("pointerup", [105, 5]);
  assert.deepEqual([r.closets[0].position, r.closets[1].position, r.events.length], [1, 0, 5]);
  // While the hand holds something the buttons keep their state and do nothing.
  r.scene.dataset.heldToy = "rattle";
  r.at("pointerdown", [105, 5]);
  r.at("pointerup", [105, 5]);
  assert.deepEqual([r.closets[0].position, r.state(r.up)], [1, "1"]);
});

test("a press on a closet button that ends outside the room stops the button", () => {
  for (const type of ["pointerup", "pointercancel"]) {
    const r = room();
    r.at("pointerdown", [105, 15]);
    assert.deepEqual([r.closets[0].position, r.timers.length], [1, 1]);
    // The press ends over another part of the page or outside the window: the document hears it, the scene does not.
    r.doc.dispatchEvent({type, clientX: 900, clientY: 900, target: r.doc, pointerId: 1, isPrimary: true, button: 0,
                         bubbles: true});
    assert.equal(r.timers.length, 0, type);
    for (let update = 0; update < 2 * REPEAT_UPDATES; update++) r.tick();
    assert.equal(r.closets[0].position, 1, type);
    // The next press on the button moves the closet again.
    r.at("pointerdown", [105, 15]);
    r.at("pointerup", [105, 15]);
    assert.deepEqual([r.closets[0].position, r.timers.length], [2, 0], type);
  }
});

test("a slot gives the hand the toy the page carries, then shows nothing for 14 updates", () => {
  const r = room();
  // Slot 0 holds entry 0, which the page does not carry: the slot gives nothing.
  r.press([5, 5]);
  assert.deepEqual([r.events, r.closets[0].counts], [[], [0, 0]]);
  r.press([5, 25]);
  assert.deepEqual(r.events, [["babyz-closet-take", "star-ball"]]);
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  for (let update = 1; update < TAKEN_UPDATES; update++) r.tick();
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  r.tick();
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  assert.deepEqual(r.events.at(-1), ["babyz-closet-refill", undefined]);
  assert.deepEqual(r.timers, []);
  // A scroll empties every count at once.
  r.press([5, 25]);
  assert.deepEqual(r.closets[0].counts, [0, TAKEN_UPDATES]);
  r.press([105, 15]);
  assert.deepEqual(r.closets[0].counts, [0, 0]);
  assert.deepEqual(r.shown(r.first), ["a-1", "a-2"]);
});

test("travel discards the old closet's refill sound and a held button when the closet is rebuilt", () => {
  const r = room(null, true);
  r.press([5, 25]);
  for (let i = 1; i < TAKEN_UPDATES; i++) r.tick();
  assert.deepEqual(r.closets[0].counts, [0, 1]);
  r.hide(true);
  r.tick();
  r.hide(false);
  assert.deepEqual(r.events, [["babyz-closet-take", "star-ball"]]);
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  assert.equal(r.timers.length, 0);

  r.at("pointerdown", [105, 15]);
  assert.equal(r.closets[0].position, 1);
  r.hide(true);
  r.hide(false);
  assert.equal(r.timers.length, 0);
  assert.equal(r.closets[0].position, 0);
  r.press([105, 15]);
  assert.equal(r.closets[0].position, 1);
});

function bookCopy(id, kind = "alphabet-book") {
  const toy = new FakeNode("g", {id, dataset: {toyKind: kind, pictureBook: "1"}});
  toy.ownerSVGElement = new FakeNode("svg", {children: [toy]});
  return toy;
}

test("a unique book stays off the shelf until the last imported copy is put away", async () => {
  const model = bookCopy("alphabet-book"), first = bookCopy("alphabet-book-7"), second = bookCopy("alphabet-book-7-2");
  model.ownerSVGElement.setAttribute("display", "none");
  const r = room([model, first, second, bookCopy("color-book-3", "color-book")]);
  bindClosetDrops(r.doc);
  const giveBack = async book => {
    // The whole shelf takes the book, even a point away from the book's own slot.
    let returned = false;
    book.dispatchEvent({type: "babyz-closet-drop", bubbles: true,
                        detail: {kind: book.dataset.toyKind, point: [5, 5], scene: r.scene},
                        preventDefault() { returned = true; }});
    assert.equal(returned, true);
    book.ownerSVGElement.setAttribute("display", "none");
    await Promise.resolve();
  };
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  await giveBack(first);
  r.press([5, 25]);
  assert.deepEqual(r.events, []);
  assert.deepEqual(r.closets[0].counts, [0, 0]);
  r.closets[0].scroll(1);
  assert.deepEqual(r.shown(r.first), ["a-2"]);
  r.closets[0].reset();
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  await giveBack(second);
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  r.press([5, 25]);
  assert.deepEqual(r.events.at(-1), ["babyz-closet-take", "alphabet-book"]);
});

test("Clean Up Toyz refreshes a unique book's shelf after the last copy goes away", () => {
  const first = bookCopy("alphabet-book-7"), second = bookCopy("alphabet-book-7-2");
  const r = room([first, second]);
  first.ownerSVGElement.setAttribute("display", "none");
  r.doc.dispatchEvent(new CustomEvent("babyz-toys-cleaned"));
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  second.ownerSVGElement.setAttribute("display", "none");
  r.doc.dispatchEvent(new CustomEvent("babyz-toys-cleaned"));
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  r.press([5, 25]);
  assert.deepEqual(r.events, [["babyz-closet-take", "alphabet-book"]]);
});

test("a shelf copy stays unique after a refill count or a browser restore", async () => {
  const r = room([]);
  bindClosetDrops(r.doc);
  const copy = bookCopy("alphabet-book-closet-1");
  r.press([5, 25]);
  assert.deepEqual(r.events, [["babyz-closet-take", "alphabet-book"]]);
  copy.ownerSVGElement.parent = r.scene;
  r.scene.children.push(copy.ownerSVGElement);
  for (let update = 0; update < TAKEN_UPDATES; update++) r.tick();
  assert.equal(r.events.at(-1)[0], "babyz-closet-refill");
  r.press([5, 25]);
  assert.equal(r.events.length, 2);
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  copy.dispatchEvent({type: "babyz-closet-drop", bubbles: true, preventDefault() {},
                      detail: {kind: "alphabet-book", point: [5, 25], scene: r.scene}});
  r.scene.children.pop();
  await Promise.resolve();
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);

  // On a reload the shared toy script may insert its copies after the shelf module has bound.
  r.scene.children.push(copy.ownerSVGElement);
  r.doc.dispatchEvent({type: "DOMContentLoaded"});
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  assert.equal(r.closets[0].itemAt(1), undefined);
});

test("a unique book stays off the Nursery shelf in the Frog, a cabinet and another room until put away", async () => {
  const copy = bookCopy("alphabet-book-closet-1"), view = copy.ownerSVGElement;
  copy.dataset.chestSlot = "0";
  view.setAttribute("display", "none");
  const r = room([copy]);
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  r.press([5, 25]);
  assert.deepEqual(r.events, []);

  // Another room with a closet that accepts this title. Taking out the book moves its original view.
  const closet = new FakeNode("svg", {id: "other-bookshelf", attributes: {class: "closet-contents"},
                                      dataset: {keeps: "alphabet-book", drop: "0,0,20,40"}});
  const other = new FakeNode("div", {attributes: {class: "scene"}, children: [closet]});
  other.parent = r.doc;
  r.doc.children.push(other);
  bindRoomCloset(r.doc, closet);
  bindClosetDrops(r.doc);
  r.scene.children.splice(r.scene.children.indexOf(view), 1);
  other.children.push(view);
  view.parent = other;
  delete copy.dataset.chestSlot;
  copy.dataset.shelfSlot = "2";
  r.closets[0].reset();
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  assert.equal(r.closets[0].itemAt(1), undefined);
  delete copy.dataset.shelfSlot;
  view.removeAttribute("display");
  r.closets[0].reset();
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  r.press([5, 25]);
  assert.deepEqual(r.events, []);

  let returned = false;
  copy.dispatchEvent({type: "babyz-closet-drop", bubbles: true, preventDefault() { returned = true; },
                      detail: {kind: "alphabet-book", point: [5, 25], scene: other}});
  assert.equal(returned, true);
  other.children.pop();
  await Promise.resolve();
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  r.press([5, 25]);
  assert.deepEqual(r.events, [["babyz-closet-take", "alphabet-book"]]);
});

test("a closet takes back a toy of a kind it keeps whose draw point lies in its rectangle", () => {
  const r = room();
  bindClosetDrops(r.doc);
  assert.equal(closetTaking(r.scene, "star-ball", [0, 0]), r.closets[0]);
  assert.equal(closetTaking(r.scene, "star-ball", [19, 39]), r.closets[0]);
  // The right and bottom edges lie outside, and the closet keeps no Rattle.
  assert.equal(closetTaking(r.scene, "star-ball", [20, 10]), null);
  assert.equal(closetTaking(r.scene, "star-ball", [10, 40]), null);
  assert.equal(closetTaking(r.scene, "rattle", [10, 10]), null);
  // The toy asks the closets of its scene with a cancelable event, which the closet that takes it cancels.
  const toy = new FakeNode("g");
  toy.parent = r.scene;
  const ask = (kind, point) => {
    let kept = false;
    toy.dispatchEvent({type: "babyz-closet-drop", bubbles: true, detail: {kind, point, scene: r.scene},
                       preventDefault() { kept = true; }});
    return kept;
  };
  assert.deepEqual([ask("star-ball", [5, 25]), ask("star-ball", [50, 25]), ask("drum", [5, 25])], [true, false, false]);
});
