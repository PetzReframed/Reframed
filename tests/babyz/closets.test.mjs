import assert from "node:assert/strict";
import test from "node:test";
import {createHouseTimers} from "../../web/babyz/house-travel.mjs";
import {REPEAT_UPDATES, TAKEN_UPDATES, WHEEL_NOTCH, bindClosetDrops, bindDoorCloset, bindRoomCloset,
        buttonUpdate, closetTaking, placedOffset, wheelNotches}
  from "../../web/babyz/closet.mjs";

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = [], textContent = "", value = "",
                    hidden = false} = {}) {
    Object.assign(this, {tagName: tag.toUpperCase(), id, dataset: {...dataset}, attributes: {...attributes}, children,
                         parent: null, listeners: {}, textContent, value, hidden, blurred: false});
    for (const child of children) child.parent = this;
  }
  get parentNode() { return this.parent; }
  get firstChild() { return this.children[0] ?? null; }
  get firstElementChild() { return this.children[0] ?? null; }
  append(...nodes) {
    for (const node of nodes) {
      node.remove?.();
      node.parent = this;
      this.children.push(node);
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);
    this.parent = null;
  }
  blur() { this.blurred = true; }
  getAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      if (key in this.dataset) return this.dataset[key];
    }
    return name in this.attributes ? this.attributes[name] : null;
  }
  setAttribute(name, value) {
    const text = String(value);
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      this.dataset[key] = text;
    } else {
      this.attributes[name] = text;
    }
  }
  removeAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
      delete this.dataset[key];
    } else {
      delete this.attributes[name];
    }
  }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  dispatchEvent(event) {
    for (let node = this; node; node = event.bubbles ? node.parent : null) {
      for (const listener of node.listeners[event.type] ?? []) listener(event);
      if (event.stopped) break;
    }
    return true;
  }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(selector) {
    if (selector.includes(",")) return selector.split(",").some(part => this.matches(part));
    const trimmed = selector.trim();
    if (trimmed.includes(" ")) {
      const [ancestor, child] = trimmed.split(/\s+/, 2);
      return this.matches(child) && Boolean(this.parent?.closest(ancestor));
    }
    const tokens = trimmed.match(/(?:\[[^\]]+\]|\.[^.[\s]+|#[^.[\s]+|[a-zA-Z][\w-]*)/g);
    if (!tokens || tokens.join("") !== trimmed) return false;
    return tokens.every(token => {
      if (token.startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(token.slice(1));
      if (token.startsWith("#")) return this.id === token.slice(1);
      if (token.startsWith("[")) {
        if (token === "[hidden]") return Boolean(this.hidden);
        const idMatch = /^\[id="([^"]*)"\]$/.exec(token);
        if (idMatch) return this.id === idMatch[1];
        const data = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(token);
        if (data) {
          const key = data[1].replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
          return key in this.dataset && (data[2] === undefined || this.dataset[key] === data[2]);
        }
        return false;
      }
      return this.tagName === token.toUpperCase();
    });
  }
  querySelectorAll(selector) { return this.descendants().filter(node => node.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  getElementById(id) { return this.descendants().find(node => node.id === id) ?? null; }
  createElementNS(_, tag) { return new FakeNode(tag); }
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

test("the Nursery shelf checks the travelling Frog and leaves out books unpacked elsewhere", () => {
  const copy = bookCopy("alphabet-book-closet-1"), view = copy.ownerSVGElement;
  copy.dataset.chestSlot = "0";
  view.setAttribute("display", "none");
  const r = room([copy], true);
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  r.press([5, 25]);
  assert.deepEqual(r.events, []);

  // The hand unpacked and packed the book again in the Kitchen. Its hidden view remains there.
  r.hide(true);
  const other = new FakeNode("div", {attributes: {class: "scene"}});
  other.parent = r.doc;
  r.doc.children.push(other);
  r.scene.children.splice(r.scene.children.indexOf(view), 1);
  other.children.push(view);
  view.parent = other;
  r.hide(false);
  assert.deepEqual(r.shown(r.first), ["a-0"]);
  assert.equal(r.closets[0].itemAt(1), undefined);

  // A Kitchen cabinet and a loose book in that room are both outside the Nursery's search.
  r.hide(true);
  delete copy.dataset.chestSlot;
  copy.dataset.shelfSlot = "2";
  r.hide(false);
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  r.press([5, 25]);
  assert.deepEqual(r.events, [["babyz-closet-take", "alphabet-book"]]);
  r.hide(true);
  delete copy.dataset.shelfSlot;
  view.removeAttribute("display");
  r.hide(false);
  assert.deepEqual(r.shown(r.first), ["a-0", "a-1"]);
  r.press([5, 25]);
  assert.equal(r.events.length, 2);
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

test("wheelNotches normalizes mouse wheels and accumulates trackpad deltas until a full notch", () => {
  assert.equal(WHEEL_NOTCH, 120);
  assert.equal(wheelNotches({deltaY: 100, deltaMode: 0}), 1);
  assert.equal(wheelNotches({deltaY: -120, deltaMode: 0}), -1);
  assert.equal(wheelNotches({deltaY: 3, deltaMode: 1}), 1);
  assert.equal(wheelNotches({deltaY: -1, deltaMode: 2}), -1);
  assert.equal(wheelNotches({deltaY: 100, wheelDeltaY: -240, deltaMode: 0}), 2);
  // Fractional trackpad deltas accumulate across rapid events and reset on direction change or idle gap.
  const state = {remainder: 0, time: 0};
  assert.equal(wheelNotches({deltaY: 50, deltaMode: 0, timeStamp: 100}, state), 0);
  assert.equal(wheelNotches({deltaY: 50, deltaMode: 0, timeStamp: 150}, state), 1);
  assert.equal(wheelNotches({deltaY: 50, deltaMode: 0, timeStamp: 200}, state), 0);
  assert.equal(wheelNotches({deltaY: -50, deltaMode: 0, timeStamp: 220}, state), 0);
  assert.equal(wheelNotches({deltaY: -50, deltaMode: 0, timeStamp: 260}, state), -1);
  assert.equal(wheelNotches({deltaY: 60, deltaMode: 0, timeStamp: 300}, state), 0);
  // Over 250 ms later the stale remainder clears.
  assert.equal(wheelNotches({deltaY: 60, deltaMode: 0, timeStamp: 700}, state), 0);
  assert.equal(wheelNotches({deltaY: 50, deltaMode: 0, timeStamp: 750}, state), 1);
  // placedOffset matches tools/babyz/closet.py placed().
  assert.deepEqual(placedOffset([-3, 1, 4, 6], [112, 54, 158, 131], true), [135, 125]);
  assert.deepEqual(placedOffset([-3, 1, 4, 6], [112, 54, 158, 131], false), [135, 53]);
});

test("mouse wheel scrolls linked shelves independently, shared buttons together, silently, and even with a held toy", () => {
  const r = room();
  const chest = new FakeNode("svg", {id: "babyz-chest"});
  const search = new FakeNode("search", {dataset: {closetSearch: "first-closet"}});
  r.scene.append(chest, search);
  const wheel = ([clientX, clientY], deltaY, extra = {}) => {
    let prevented = false;
    const event = {
      type: "wheel", clientX, clientY, deltaY, deltaMode: 0, target: extra.target ?? r.scene,
      ctrlKey: Boolean(extra.ctrlKey), timeStamp: extra.timeStamp ?? 100, bubbles: true,
      preventDefault() { prevented = true; },
    };
    r.scene.dispatchEvent(event);
    return prevented;
  };
  // Wheeling over first closet's shelf scrolls ONLY first closet (silently).
  assert.equal(wheel([10, 10], 100, {timeStamp: 100}), true);
  assert.deepEqual([r.closets[0].position, r.closets[1].position, r.events], [1, 0, []]);
  // Wheeling over second closet's shelf scrolls ONLY second closet.
  assert.equal(wheel([50, 10], 100, {timeStamp: 200}), true);
  assert.deepEqual([r.closets[0].position, r.closets[1].position, r.events], [1, 1, []]);
  // Wheeling over the shared scroll buttons scrolls BOTH linked closets together.
  assert.equal(wheel([105, 5], -100, {timeStamp: 300}), true);
  assert.deepEqual([r.closets[0].position, r.closets[1].position, r.events], [0, 0, []]);
  // Works while holding a toy.
  r.scene.dataset.heldToy = "star-ball";
  assert.equal(wheel([10, 10], 100, {timeStamp: 400}), true);
  assert.equal(r.closets[0].position, 1);
  delete r.scene.dataset.heldToy;
  // Ignores ctrl+wheel (browser zoom), wheeling over chest, search strip, or outside any closet.
  assert.equal(wheel([10, 10], 100, {ctrlKey: true, timeStamp: 500}), false);
  assert.equal(wheel([10, 10], 100, {target: chest, timeStamp: 600}), false);
  assert.equal(wheel([10, 10], 100, {target: search, timeStamp: 700}), false);
  assert.equal(wheel([30, 10], 100, {timeStamp: 800}), false);
  assert.equal(r.closets[0].position, 1);
  // A non-scrollable closet (limit <= 1) does not intercept wheel events.
  r.closets[1].limit = 1;
  assert.equal(wheel([50, 10], 100, {timeStamp: 900}), false);
  assert.equal(r.closets[1].position, 0);
});

test("unified closet search and category filter update shelves dynamically, preserve scroll state and clear on Escape or travel", () => {
  const makeCloset = (id, standing, slots, catalog) => {
    const defs = new FakeNode("defs", {children: [
      new FakeNode("clipPath", {id: `${id}-clip`, children: [
        new FakeNode("rect", {attributes: {x: String(slots[0][0]), y: String(slots[0][1]),
          width: String(slots.at(-1)[2] - slots[0][0]), height: String(slots.at(-1)[3] - slots[0][1])}})]}),
      ...catalog.flatMap(entry => [...new Set(entry.frames)].map(frame =>
        new FakeNode("g", {id: `${id}-${entry.entry}-${frame}`, children: [
          new FakeNode("image", {attributes: {x: "0", y: "0", width: "10", height: "12"}})]}))),
    ]});
    const container = new FakeNode("g", {children: catalog.slice(0, slots.length).map((entry, slot) =>
      new FakeNode("use", {dataset: {closetItem: entry.item, slot: String(slot), entry: String(entry.entry),
                                     takes: entry.takes}}))});
    const svg = new FakeNode("svg", {id, attributes: {class: "closet-contents"}, dataset: {
      roomCloset: "", slots: slots.map(r => r.join(",")).join(";"), columns: "1",
      limit: String(catalog.length - (slots.length - 1))}, children: [defs, container]});
    svg.getScreenCTM = () => ({inverse: () => ({})});
    svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
    const script = new FakeNode("script", {dataset: {closetCatalog: id},
                                           textContent: JSON.stringify({standing, entries: catalog})});
    return {svg, script};
  };
  const tops = makeCloset("tops-closet", false, [[0, 0, 20, 20], [0, 20, 20, 40]], [
    {entry: 0, name: "Blue Shirt", item: "blue-shirt", takes: "blue-shirt", category: "shirts", frames: [0]},
    {entry: 1, name: "Red Shirt", item: "red-shirt", takes: "red-shirt", category: "shirts", frames: [0]},
    {entry: 2, name: "Red Onesie", item: "red-onesie", takes: "red-onesie", category: "onesies", frames: [0]},
    {entry: 3, name: "Green Shirt", item: "green-shirt", takes: "green-shirt", category: "shirts", frames: [0]},
  ]);
  const hats = makeCloset("hats-closet", true, [[40, 0, 60, 20], [40, 20, 60, 40]], [
    {entry: 0, name: "Blue Hat", item: "blue-hat", takes: "blue-hat", category: "hats", frames: [1, 2]},
    {entry: 1, name: "Red Hat", item: "red-hat", takes: "red-hat", category: "hats", frames: [1, 2]},
    {entry: 2, name: "Bow Tie", item: "bow-tie", takes: "bow-tie", category: "accessories", frames: [1, 2]},
  ]);
  const input = new FakeNode("input", {value: ""});
  const clearBtn = new FakeNode("button", {dataset: {closetSearchClear: ""}});
  const select = new FakeNode("select", {value: ""});
  const bar = new FakeNode("search", {id: "wardrobe-search",
                                      dataset: {closetSearch: "tops-closet,hats-closet"},
                                      children: [input, clearBtn, select]});
  const empty = new FakeNode("output", {dataset: {closetSearchEmpty: "wardrobe-search"}, hidden: true});
  const scene = new FakeNode("div", {attributes: {class: "scene"},
                                     children: [tops.svg, tops.script, hats.svg, hats.script, bar, empty]});
  const doc = new FakeNode("document", {children: [scene]});
  const timers = [], events = [];
  const clock = {
    setTimeout(fn) { timers.push(fn); return fn; },
    clearTimeout(fn) { if (timers.includes(fn)) timers.splice(timers.indexOf(fn), 1); },
  };
  for (const type of ["babyz-closet-take", "babyz-closet-refill"]) {
    doc.addEventListener(type, event => events.push([type, event.detail?.toy]));
  }
  const cTops = bindRoomCloset(doc, tops.svg, clock);
  const cHats = bindRoomCloset(doc, hats.svg, clock);
  // Advance unfiltered scroll position so we can verify search does not mutate it.
  cTops.scroll(2, {silent: true});
  assert.equal(cTops.position, 2);

  // Filter by text "red" across both closets.
  input.value = "RED";
  input.dispatchEvent({type: "input", bubbles: true});
  assert.equal(empty.hidden, true);
  assert.deepEqual(tops.svg.querySelector("[data-closet-filtered]").children.map(u => u.dataset.closetItem),
                   ["red-shirt", "red-onesie"]);
  const filteredHats = hats.svg.querySelector("[data-closet-filtered]").children;
  assert.deepEqual(filteredHats.map(u => u.dataset.closetItem), ["red-hat"]);
  // Entry 1 ("Red Hat") moved to row 0 uses row 0's frame index (1) and standing placement in slot [40,0,60,20].
  assert.equal(filteredHats[0].getAttribute("href"), "#hats-closet-1-1");
  assert.equal(filteredHats[0].getAttribute("transform"), "translate(45 8)");

  // Taking a filtered item starts the 14-update cooldown and refills in place.
  scene.dispatchEvent({type: "pointerdown", target: scene, isPrimary: true, button: 0, clientX: 50, clientY: 10});
  assert.deepEqual(events, [["babyz-closet-take", "red-hat"]]);
  assert.equal(hats.svg.querySelector("[data-closet-filtered]").children.length, 0);
  for (let i = 0; i < TAKEN_UPDATES; i++) for (const fn of timers.splice(0)) fn();
  assert.equal(events.at(-1)[0], "babyz-closet-refill");
  assert.equal(hats.svg.querySelector("[data-closet-filtered]").children.length, 1);

  // Category filter "shirts" with empty text leaves hats empty while tops holds 3 shirts (scrollable by wheel).
  clearBtn.dispatchEvent({type: "click", bubbles: true});
  assert.equal(input.value, "");
  select.value = "shirts";
  select.dispatchEvent({type: "change", bubbles: true});
  assert.equal(empty.hidden, true);
  assert.deepEqual(tops.svg.querySelector("[data-closet-filtered]").children.map(u => u.dataset.closetItem),
                   ["blue-shirt", "red-shirt"]);
  assert.equal(hats.svg.querySelector("[data-closet-filtered]").children.length, 0);
  // Wheel scrolls filtered shirts without changing unfiltered cTops.position (still 2).
  scene.dispatchEvent({type: "wheel", target: scene, clientX: 10, clientY: 10, deltaY: 100, deltaMode: 0,
                       timeStamp: 100, preventDefault() {}});
  assert.deepEqual(tops.svg.querySelector("[data-closet-filtered]").children.map(u => u.dataset.closetItem),
                   ["red-shirt", "green-shirt"]);
  assert.equal(cTops.position, 2);

  // Query with zero matches across both closets shows the empty status badge.
  input.value = "zzzz";
  input.dispatchEvent({type: "input", bubbles: true});
  assert.equal(empty.hidden, false);

  // Escape clears text and category, hides the empty badge, blurs input, and restores unfiltered position.
  doc.activeElement = input;
  let stopped = false, prevented = false;
  bar.dispatchEvent({type: "keydown", key: "Escape", stopPropagation() { stopped = true; },
                     preventDefault() { prevented = true; }});
  assert.deepEqual([stopped, prevented, input.value, select.value, empty.hidden, input.blurred],
                   [true, true, "", "", true, true]);
  assert.equal(tops.svg.querySelector("[data-closet-filtered]"), null);
  assert.equal(cTops.position, 2);
  // Travel reset clears active search.
  input.value = "blue";
  input.dispatchEvent({type: "input", bubbles: true});
  assert.ok(tops.svg.querySelector("[data-closet-filtered]"));
  cTops.reset();
  assert.deepEqual([input.value, tops.svg.querySelector("[data-closet-filtered]")], ["", null]);
});

test("door-gated closet search bar follows door state and ignores wheel while doors are shut", () => {
  const catalog = [
    {entry: 0, name: "Spoon", item: "spoon", takes: "spoon", frames: [2]},
    {entry: 1, name: "Milk Bottle", item: "milk-bottle", takes: "milk-bottle", frames: [2]},
    {entry: 2, name: "Banana Food Jar", item: "banana-food-jar", takes: "banana-food-jar", frames: [2]},
  ];
  const defs = new FakeNode("defs", {children: [
    new FakeNode("clipPath", {id: "closet-clip", children: [
      new FakeNode("rect", {attributes: {x: "0", y: "0", width: "40", height: "40"}})]}),
    ...catalog.map(entry => new FakeNode("g", {id: `kitchen-closet-${entry.entry}-2`, children: [
      new FakeNode("image", {attributes: {x: "0", y: "0", width: "10", height: "10"}})]})),
  ]});
  const items = new FakeNode("g", {dataset: {closetShown: "open"}, attributes: {display: "none"}, children: [
    new FakeNode("use", {dataset: {closetItem: "spoon", slot: "0", entry: "0", takes: "spoon"}}),
    new FakeNode("use", {dataset: {closetItem: "milk-bottle", slot: "1", entry: "1", takes: "milk-bottle"}}),
    new FakeNode("use", {dataset: {closetItem: "milk-bottle", slot: "0", entry: "1", takes: "milk-bottle"},
                         attributes: {display: "none"}}),
    new FakeNode("use", {dataset: {closetItem: "banana-food-jar", slot: "1", entry: "2", takes: "banana-food-jar"},
                         attributes: {display: "none"}}),
  ]});
  const svg = new FakeNode("svg", {id: "kitchen-closet", attributes: {class: "closet-contents"}, dataset: {
    open: "false", opening: "0,0,40,40", closing: "0,0,6,40;34,0,40,40",
    slots: "8,0,30,20;8,20,30,40", columns: "1", limit: "2"}, children: [defs, items]});
  svg.getScreenCTM = () => ({inverse: () => ({})});
  svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  const script = new FakeNode("script", {dataset: {closetCatalog: "kitchen-closet"},
                                         textContent: JSON.stringify({standing: true, entries: catalog})});
  const input = new FakeNode("input", {value: ""});
  const bar = new FakeNode("search", {id: "kitchen-closet-search", hidden: true,
                                      dataset: {closetSearch: "kitchen-closet", closetDoor: "kitchen-closet"},
                                      children: [input]});
  const empty = new FakeNode("output", {dataset: {closetSearchEmpty: "kitchen-closet-search"}, hidden: true});
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [svg, script, bar, empty]});
  const doc = new FakeNode("document", {children: [scene]});
  const closet = bindDoorCloset(doc, svg, {setTimeout() {}, clearTimeout() {}});
  // Shut: search bar stays hidden and wheel does nothing.
  assert.equal(bar.hidden, true);
  let prevented = false;
  scene.dispatchEvent({type: "wheel", target: scene, clientX: 15, clientY: 15, deltaY: 100, deltaMode: 0,
                       timeStamp: 100, preventDefault() { prevented = true; }});
  assert.deepEqual([prevented, closet.position], [false, 0]);
  // Opening the door reveals the search bar and allows wheel scrolling and searching.
  scene.dispatchEvent({type: "pointerdown", target: scene, isPrimary: true, button: 0, clientX: 15, clientY: 15});
  assert.equal(bar.hidden, false);
  scene.dispatchEvent({type: "wheel", target: scene, clientX: 15, clientY: 15, deltaY: 100, deltaMode: 0,
                       timeStamp: 200, preventDefault() { prevented = true; }});
  assert.deepEqual([prevented, closet.position], [true, 1]);
  input.value = "nope";
  input.dispatchEvent({type: "input", bubbles: true});
  assert.equal(empty.hidden, false);
  // Closing the door hides the search bar, clears the input and hides the empty status badge.
  scene.dispatchEvent({type: "pointerdown", target: scene, isPrimary: true, button: 0, clientX: 2, clientY: 15});
  assert.deepEqual([bar.hidden, input.value, empty.hidden], [true, "", true]);
});
