// Travel between the rooms of the house page (web/babyz/house-travel.mjs), the baby's arrival in the room the player
// goes to (web/babyz/entry-playback.mjs) and the room the storage keeps it in (web/babyz/storage-page.mjs), on
// document models of the page that tools/babyz/house_browser.py prepares (babyz/travel.md).
import assert from "node:assert/strict";
import test from "node:test";
import {arrivalPlacement, arrivalUpdates, bindBabyPicking, bindEntryPlayback, rand2} from "../../web/babyz/entry-playback.mjs";
import {bindHouseTravel, buttonAt, createHouseTimers, inside} from "../../web/babyz/house-travel.mjs";
import {bindBabyzStorage} from "../../web/babyz/storage-page.mjs";
import {ADOPTION_PREFIX, BABYZ_AREA_KEY, HOUSE_BABY_KEY, encodeBabySave, readKeptBaby} from "../../web/babyz/storage.mjs";
import {authoredBaby, BABY_NAMES, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

test("returning to a room resumes only the unfinished part of an update, even after two moves", () => {
  let now = 0;
  const due = new Map(), calls = [];
  const rooms = createHouseTimers({
    performance: {now: () => now},
    setTimeout(fn, delay) { due.set(fn, now + delay); return fn; },
    clearTimeout(fn) { due.delete(fn); },
  });
  const nursery = {}, kitchen = {}, timers = rooms.forScene(nursery);
  rooms.enter(kitchen);
  timers.setTimeout(() => calls.push("mobile"), 30);
  assert.equal(due.size, 0);
  rooms.enter(nursery);
  assert.deepEqual([...due.values()], [30]);
  now = 10;
  rooms.enter(kitchen);
  assert.equal(due.size, 0);
  now = 1000;
  rooms.enter(nursery);
  assert.deepEqual([...due.values()], [1020]);
  now = 1005;
  rooms.enter(kitchen);
  const cancelled = timers.setTimeout(() => assert.fail("cancelled while away"), 30);
  timers.clearTimeout(cancelled);
  now = 2000;
  rooms.enter(nursery);
  assert.deepEqual([...due.values()], [2015]);
  now = 2015;
  for (const fn of due.keys()) { due.delete(fn); fn(); }
  rooms.enter(kitchen);
  rooms.enter(nursery);
  assert.equal(due.size, 0);
  assert.deepEqual(calls, ["mobile"]);
});

test("a toy taken out of the chest brings only its own pending update to the new room", () => {
  const due = new Set(), calls = [];
  const rooms = createHouseTimers({
    setTimeout(fn) { due.add(fn); return fn; },
    clearTimeout(fn) { due.delete(fn); },
  });
  const nursery = {}, playroom = {}, timers = rooms.forScene(nursery);
  const toy = timers.forToy();
  rooms.enter(nursery);
  timers.setTimeout(() => calls.push("mobile"), 30);
  toy.setTimeout(() => calls.push("car"), 30);
  rooms.enter(playroom);
  assert.equal(due.size, 0);
  toy.moveTo(playroom);
  assert.equal(due.size, 1);
  for (const fn of due) { due.delete(fn); fn(); }
  assert.deepEqual(calls, ["car"]);
  rooms.enter(nursery);
  for (const fn of due) fn();
  assert.deepEqual(calls, ["car", "mobile"]);
});

// The house of a 1024 by 768 room: the Nav button at (34, 697)-(69, 732) on the bar at the lower left, and the
// buttons of the house at (47, 521)-(207, 681) in the order the house tests them.
const NAV = "34,697,69,732";
const BUTTONS = [["Attic", "74,538,177,570"], ["Clothes Closet", "110,572,142,606"], ["Family Room", "76,608,125,642"],
  ["Kitchen", "128,609,177,643"], ["Nursery", "76,572,108,606"], ["Playroom", "144,572,176,606"],
  ["Back Yard", "58,638,192,663"]];

test("a quick drop queues the release after the whole grip and restores the room cursor", () => {
  const page = housePage([], {hands: true});
  const area = page.rooms.get("Playroom").scene;
  const press = {isPrimary: true, pointerType: "mouse", button: 0, pointerId: 13, target: area};
  page.doc.fire("pointerdown", press);
  area.hold("ball");
  assert.equal(area.dataset.toyHand, "5");
  page.doc.fire("pointerup", press);
  area.hold();
  for (let i = 0; i < 6; i++) page.tick();
  assert.deepEqual(area.frames, [1000, 1040, 1041, 1005, 1060, 1000, null]);
  assert.equal(area.dataset.toyHand, undefined);
  assert.equal(page.timers.length, 0);
});

test("a baby's take opens the hand, a new grab interrupts it and a cancelled mouse leaves no hand", () => {
  const page = housePage([], {hands: true});
  const area = page.rooms.get("Nursery").scene;
  const press = {isPrimary: true, pointerType: "mouse", button: 0, pointerId: 7, target: area};
  page.doc.fire("pointerdown", press);
  area.hold("book");
  assert.equal(area.dataset.toyHand, "4");
  page.tick();
  page.tick();
  assert.equal(page.timers.length, 0);
  area.hold();
  page.tick();
  assert.deepEqual(area.frames, [1000, 1080, 1004, 1080]);
  area.hold("spoon");
  assert.equal(area.dataset.toyHand, "5");
  page.doc.fire("pointercancel", press);
  area.hold();
  assert.equal(page.timers.length, 0);
  assert.equal(area.dataset.toyHand, undefined);
  for (const pointerType of ["touch", "pen"]) {
    page.doc.fire("pointerdown", {...press, pointerType});
    area.hold("ball");
    assert.equal(area.dataset.toyHand, undefined);
    area.hold();
  }
  assert.equal(page.timers.length, 0);
});

test("adopted stylesheets install the always-on room hand and animate grips without inline style writes", () => {
  const page = housePage([], {hands: true, styleSheets: true});
  const houseRoot = page.doc.getElementById("babyz-house");
  assert.equal(houseRoot.getAttribute("data-house-hand"), "");
  assert.equal(page.doc.adoptedStyleSheets.length, 1);
  const css = page.doc.adoptedStyleSheets[0].text;
  assert.match(css, /#babyz-house\[data-house-hand\]:not\(\[data-panning\]\) \.scene \{ cursor:url\("https:\/\/example\.invalid\/house\/assets\/frame-1000"\) 2 7, auto \}/);
  assert.match(css, /#babyz-house \.scene\[data-toy-hand-frame="1004"\]/);
  const area = page.rooms.get("Back Yard").scene;
  const rightPress = {isPrimary: true, pointerType: "mouse", button: 2, pointerId: 19, target: area};
  page.doc.fire("pointerdown", rightPress);
  area.hold("book");
  assert.equal(area.dataset.toyHand, "4");
  assert.equal(area.dataset.toyHandFrame, "1000");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1080");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1004");
  page.doc.fire("pointerup", rightPress);
  area.hold();
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1080");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1000");
  page.tick();
  assert.equal(area.dataset.toyHand, undefined);
  assert.equal(area.dataset.toyHandFrame, undefined);
  assert.deepEqual(area.frames, []);

  // Lifting the Back Yard rabbit plays the Petz scruff-pickup hand (1001) and ignores repeated data-held-toy writes.
  page.doc.fire("pointerdown", rightPress);
  area.hold("yard-rabbit");
  assert.equal(area.dataset.toyHand, "1");
  assert.equal(area.dataset.toyHandFrame, "1000");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1160");
  area.hold("yard-rabbit");
  assert.equal(area.dataset.toyHandFrame, "1160");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1161");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1001");
  area.hold("yard-rabbit");
  assert.equal(area.dataset.toyHandFrame, "1001");
  page.doc.fire("pointerup", rightPress);
  area.hold();
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1180");
  page.tick();
  assert.equal(area.dataset.toyHandFrame, "1000");
  page.tick();
  assert.equal(area.dataset.toyHand, undefined);
});

function element({dataset = {}, hidden = false} = {}) {
  return {
    dataset: {...dataset}, style: {}, hidden, attributes: new Map(), listeners: {}, children: [], textContent: "",
    addEventListener(type, handler) { (this.listeners[type] ??= []).push(handler); },
    setAttribute(name, value) {
      if (name === "style") throw new Error("CSP style-src 'self' forbids setAttribute('style')");
      this.attributes.set(name, String(value));
    },
    removeAttribute(name) { this.attributes.delete(name); },
    getAttribute(name) { return this.attributes.get(name) ?? null; },
    contains(other) { return other === this || this.children.some(child => child.contains(other)); },
    append(child) {
      if (child.parent) child.parent.children.splice(child.parent.children.indexOf(child), 1);
      child.parent = this;
      this.children.push(child);
    },
    fire(type, event) { for (const handler of this.listeners[type] ?? []) handler(event); },
  };
}

// The camera button at (10, 729)-(45, 764), 13 right of and 43 below the top-left of the same bar, shown as camera.mjs
// shows it where the page keeps photos.
const CAMERA = "10,729,45,764";

const barPicture = (corner, i) => "data:image/png;base64," + btoa(corner + i);

function housePage(entries = [], {camera = false, movable = false, first, shortcuts = false, tips, messages,
                                  options = false, hands = false, picture = barPicture, pathname,
                                  styleSheets = false} = {}) {
  const storage = memoryStorage(entries);
  const rooms = new Map(BUTTONS.map(([room]) => {
    const scene = element(), baby = element({dataset: {houseBaby: ""}}), section = element({dataset: {room}});
    scene.held = null;
    scene.querySelector = selector => {
      assert.equal(selector, '[data-held="true"]');
      return scene.held;
    };
    scene.getBoundingClientRect = () => ({left: 0, top: 0, width: 1024, height: 768});
    baby.setAttribute("display", "none");
    section.hidden = room !== "Playroom";
    section.querySelector = selector => ({".scene": scene, 'use[data-house-baby=""]': baby, p: {textContent: room + " hints"}})[selector];
    return [room, {scene, baby, section}];
  }));
  const navButton = element({dataset: {rect: NAV}});
  navButton.setAttribute("aria-label", "House Navigation");
  const banner = element({hidden: true}), label = element();
  if (tips) banner.dataset.tips = JSON.stringify(tips);
  if (messages) banner.dataset.events = JSON.stringify(messages);
  const barImages = ["1", "2"].map(barState => element({dataset: {barState}, hidden: true}));
  const cameraButton = camera ? element({dataset: {rect: CAMERA}}) : null;
  const cameraImages = camera ? ["1", "2"].map(cameraState => element({dataset: {cameraState}, hidden: true})) : [];
  const shortcutsByName = new Map();
  const bar = element();
  bar.children.push(navButton, ...barImages, ...(camera ? [cameraButton, ...cameraImages] : []));
  bar.querySelectorAll = selector => {
    if (movable && selector === "img") return [...cameraImages, ...barImages];
    for (const [name, action] of shortcutsByName) {
      if (selector === 'img[data-shortcut="' + name + '"]') return action.images;
    }
    assert.ok(selector === "img[data-bar-state]" || selector === "img[data-camera-state]", selector);
    return selector === "img[data-bar-state]" ? barImages : cameraImages;
  };
  const buttons = new Map(BUTTONS.map(([room, rect]) => [room, element({dataset: {room, rect}})]));
  const images = BUTTONS.flatMap(([room]) => ["1", "2"].map(houseState => element({dataset: {houseState, room}, hidden: true})));
  const house = element({hidden: true});
  house.children.push(...buttons.values(), ...images);
  house.querySelectorAll = selector => ({"img[data-house-state]": images, "button[data-room]": [...buttons.values()]})[selector];
  const controls = element({dataset: {size: "1024,768", firstRoom: "Playroom"}, hidden: true});
  controls.querySelector = selector => {
    assert.equal(selector, ".house-bar");
    return bar;
  };
  const heading = element(), storageLine = element({dataset: {room: "Playroom"}});
  const destinations = new Map(BUTTONS.map(([goTo]) => [goTo, element({dataset: {goTo}})]));
  const menu = element();
  menu.querySelectorAll = selector => {
    assert.equal(selector, "button[data-go-to]");
    return [...destinations.values()];
  };
  menu.hidePopover = () => { menu.open = false; };
  const ids = {"house-banner": banner, "house-banner-label": label, "house-controls": controls, "house-room": heading, "babyz-storage": storageLine, "house-nav": house,
    "house-nav-button": navButton, "house-goto": menu, ...(camera ? {"house-camera-button": cameraButton} : {})};
  for (const id of ["babyz-house", "house-viewbar", "house-pan", "house-fit", "house-original", "house-right-tap"]) {
    ids[id] = element({hidden: id === "house-viewbar"});
  }
  ids["babyz-house"].toggleAttribute = (name, value) => {
    if (value) ids["babyz-house"].setAttribute(name, "");
    else ids["babyz-house"].removeAttribute(name);
  };
  for (const {scene} of rooms.values()) {
    scene.parentElement = Object.assign(element(), {scrollWidth: 1024, scrollHeight: 768, clientWidth: 390,
      clientHeight: 700, setPointerCapture(id) { this.captured = id; }});
  }
  const grip = element(), microphone = element({hidden: true});
  if (shortcuts) {
    for (const name of ["adopt", "help", "web"]) {
      const button = element(), panel = element();
      button.setAttribute("aria-label", name);
      const images = ["1", "2"].map(state => element({dataset: {state}, hidden: true}));
      panel.showModal = () => { panel.open = true; };
      ids["house-" + name + "-button"] = button;
      ids["house-" + name] = panel;
      shortcutsByName.set(name, {button, panel, images});
    }
    for (const id of ["house-help-open", "house-help-room", "house-help-hints", "house-adopt-error"]) ids[id] = element();
    ids["house-web-games"] = element({hidden: true});
    const cleanup = ids["house-cleanup"] = element();
    cleanup.showModal = () => { cleanup.open = true; };
    cleanup.close = () => { cleanup.open = false; };
    for (const field of ["button", "confirm", "room", "status"]) ids["house-cleanup-" + field] = element();
  }
  if (movable) {
    controls.dataset.corner = "LL";
    bar.setAttribute("data-nursery-style", "12");
    bar.dataset.nurseryStyle = "12";
    grip.setPointerCapture = id => { grip.captured = id; };
    ids["house-bar-grip"] = grip;
    ids["babyz-mic-button"] = microphone;
    const placeStyle = (x, y, w = 10, h = 10) => `left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
    const corners = {};
    for (const corner of ["LL", "TL", "TR", "LR"]) {
      const right = corner.endsWith("R"), top = corner.startsWith("T");
      const dx = right ? 700 : 0, dy = top ? -500 : 0;
      const move = rect => rect.split(",").map((v, i) => Number(v) + (i % 2 ? dy : dx));
      corners[corner] = {
        bar: placeStyle(right ? 75 : 0, top ? 0 : 87, 25, 13),
        house: placeStyle(right ? 60 : 5, top ? 3 : 68, 16, 21),
        grip: placeStyle(right ? 0 : 66, 0, 34, 13),
        pictures: bar.querySelectorAll("img").map((_, i) => [placeStyle(i * 5, i * 4), picture(corner, i)]),
        camera: [placeStyle(right ? 44 : 17, 12, 35, 14), move(CAMERA)],
        nav: [placeStyle(right ? 11 : 49, 36, 35, 14), move(NAV)],
        mic: [placeStyle(right ? 44 : 17, 75, 35, 14), move("190,729,225,764")],
        rooms: Object.fromEntries(BUTTONS.map(([room, rect]) => [room, move(rect)])),
      };
    }
    ids["house-bar-corners"] = {textContent: JSON.stringify(corners)};
  }
  if (options) {
    for (const id of ["house-options-button", "house-options-cancel", "house-options-form", "house-tips", "house-bubbles-off"]) {
      ids[id] = element();
    }
    const form = ids["house-options-form"];
    form.dispatchEvent = event => form.fire(event.type, event);
    ids["house-options"] = {showModal() { this.open = true; }, close() { this.open = false; }};
  }
  const events = [];
  if (first) {
    ids["babyz-stock-form"] = element();
    storageLine.dataset.adoptionId = first;
  }
  const doc = element();
  if (pathname !== undefined) doc.location = {pathname};
  doc.documentElement = element();
  doc.defaultView = element();
  if (styleSheets) {
    doc.adoptedStyleSheets = [];
    doc.defaultView.CSSStyleSheet = class { replaceSync(text) { this.text = text; } };
  }
  doc.getElementById = id => ids[id] ?? null;
  doc.querySelectorAll = selector => {
    assert.equal(selector, "section.house-room");
    return [...rooms.values()].map(room => room.section);
  };
  doc.dispatchEvent = event => {
    events.push([event.type, event.detail]);
    doc.fire(event.type, event);
    return true;
  };
  const timers = [], delays = [];
  const clock = {
    Math: {random: () => 0},
    setTimeout(callback, delay) {
      if (!tips) assert.equal(delay, 30);
      delays.push(delay);
      timers.push(callback);
      return callback;
    },
    clearTimeout(callback) {
      if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1);
    },
  };
  if (hands) {
    const frames = Object.fromEntries([1000, 1001, 1080, 1004, 1040, 1041, 1005, 1060, 1160, 1161, 1180].map(n =>
      [n, {src: "./assets/frame-" + n, x: 2, y: 7}]));
    ids["babyz-toy-hands"] = {textContent: JSON.stringify({frames, normal: [1080, 1004],
      normalRelease: [1080, 1000], special: [1040, 1041, 1005], specialRelease: [1060, 1000],
      pet: [1160, 1161, 1001], petRelease: [1180, 1000]})};
    ids.ball = {...element(), babyzSpecialHand: true};
    ids.book = element();
    ids.spoon = element({dataset: {mouthBall: "1,2"}});
    ids["yard-rabbit"] = element({dataset: {yardRabbit: ""}});
    doc.baseURI = "https://example.invalid/house/";
    clock.MutationObserver = class {
      constructor(update) { this.update = update; }
      observe(area, {attributeFilter}) {
        assert.deepEqual(attributeFilter, ["data-held-toy"]);
        area.hold = id => {
          if (id) area.dataset.heldToy = id;
          else delete area.dataset.heldToy;
          this.update([{target: area}]);
        };
        area.frames = [];
        area.style = {
          setProperty(key, value) {
            assert.equal(key, "--toy-hand");
            assert.ok(value.startsWith('url("https://example.invalid/house/assets/'));
            area.frames.push(Number(/frame-(\d+)"\) 2 7, grabbing$/.exec(value)[1]));
          },
          removeProperty(key) { assert.equal(key, "--toy-hand"); area.frames.push(null); },
        };
      }
    };
  }
  bindHouseTravel(doc, {getStorage: () => storage, clock});
  function pointer(type, node, [clientX, clientY], target = node, input = {}) {
    const event = {type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0, target, stopped: false, ...input,
      stopPropagation() { this.stopped = true; }, preventDefault() { this.defaultPrevented = true; }};
    // A press reaches the document's capture listener first, then the element it is on.
    if (type === "pointerdown") doc.fire(type, event);
    if (node !== doc) node.fire(type, event);
    if (type === "pointerup" || type === "pointercancel") doc.fire(type, event);
    return event;
  }
  return {
    storage, rooms, bar, barImages, house, images, buttons, navButton, controls, heading, storageLine, events, timers, delays,
    doc, pointer, cameraButton, grip, microphone, banner, label, shortcutsByName, destinations, menu,
    cameraState: () => cameraImages.find(image => !image.hidden)?.dataset.cameraState ?? "0",
    tick() {
      assert.equal(timers.length, 1);
      timers.shift()();
    },
    shown: () => [...rooms].filter(([, room]) => !room.section.hidden).map(([name]) => name),
    barState: () => barImages.find(image => !image.hidden)?.dataset.barState ?? "0",
    // The state each button's frames show: 0 unlit, 1 lit, 2 pressed.
    states: () => Object.fromEntries(BUTTONS.map(([room]) => [room,
      images.find(image => image.dataset.room === room && !image.hidden)?.dataset.houseState ?? "0"])),
    types: () => events.map(([type]) => type),
  };
}

test("Right tap applies to one primary finger in the room and clears on a menu or cancellation", () => {
  const {doc, rooms, pointer} = housePage();
  const control = doc.getElementById("house-right-tap");
  const {scene} = rooms.get("Playroom");
  const press = (target, extra) => pointer("pointerdown", target, [100, 60], target, {pointerType: "touch", ...extra});
  const toggle = () => control.fire("click");
  toggle();
  assert.equal(control.getAttribute("aria-pressed"), "true");
  assert.equal(press(scene, {isPrimary: false}).babyzRightTap, undefined);
  assert.equal(press(scene).babyzRightTap, true);
  assert.equal(control.getAttribute("aria-pressed"), "false");
  assert.equal(press(scene).babyzRightTap, undefined);
  for (const cancel of [toggle, () => press(doc.getElementById("house-original")),
    () => press(scene, {pointerType: "mouse"}), () => doc.fire("pointercancel", {pointerId: 2})]) {
    toggle();
    cancel();
    assert.equal(control.getAttribute("aria-pressed"), "false");
    assert.equal(press(scene).babyzRightTap, undefined);
  }
  scene.held = "toy";
  toggle();
  assert.equal(control.getAttribute("aria-pressed"), "false");
});

test("moving an original-size view keeps the room and its hand coordinates intact", () => {
  const {doc, rooms, pointer} = housePage();
  const {scene} = rooms.get("Playroom"), view = scene.parentElement;
  const press = id => doc.getElementById("house-" + id).fire("click");
  const tools = doc.getElementById("house-viewbar");
  const touchMove = (cancelable = true) => {
    let prevented = false;
    view.fire("touchmove", {cancelable, preventDefault() { prevented = true; }});
    return prevented;
  };
  scene.held = "toy";
  press("original");
  assert.equal(tools.hidden, true);
  scene.held = null;
  press("original");
  assert.equal(tools.hidden, false);
  assert.equal(scene.inert, false);
  assert.deepEqual([view.scrollLeft, view.scrollTop], [317, 34]);
  pointer("pointerdown", view, [100, 60]);
  assert.equal(view.captured, undefined);
  assert.equal(touchMove(), false);
  press("pan");
  assert.equal(scene.inert, true);
  pointer("pointerdown", view, [100, 60]);
  assert.equal(view.captured, 1);
  assert.equal(touchMove(), true);
  assert.equal(touchMove(false), false);
  view.fire("pointermove", {pointerId: 2, clientX: 250, clientY: 10});
  assert.deepEqual([view.scrollLeft, view.scrollTop], [317, 34]);
  pointer("pointermove", view, [185, 37]);
  assert.deepEqual([view.scrollLeft, view.scrollTop], [232, 57]);
  view.fire("lostpointercapture", {pointerId: 1});
  assert.equal(touchMove(), false);
  pointer("pointermove", view, [200, 3]);
  assert.deepEqual([view.scrollLeft, view.scrollTop], [232, 57]);
  press("pan");
  assert.equal(scene.inert, false);
  scene.dataset.heldToy = "1";
  press("pan");
  assert.equal(scene.inert, false);
  delete scene.dataset.heldToy;
  press("pan");
  press("fit");
  assert.equal(scene.inert, false);
  assert.equal(tools.hidden, true);
  assert.equal(doc.getElementById("babyz-house").getAttribute("data-original"), null);
});

test("Go To centres the next room in Move View and waits for a free hand", () => {
  const {doc, rooms, pointer, destinations, menu, shown, types} = housePage();
  const {scene} = rooms.get("Playroom"), next = rooms.get("Nursery").scene;
  const choose = () => destinations.get("Nursery").fire("click");
  menu.open = true;
  scene.held = element();
  choose();
  scene.held = null;
  scene.dataset.heldToy = "milk-bottle";
  choose();
  delete scene.dataset.heldToy;
  doc.getElementById("house-original").fire("click");
  doc.getElementById("house-pan").fire("click");
  pointer("pointerdown", scene.parentElement, [120, 40]);
  choose();
  assert.deepEqual(types(), []);
  assert.equal(menu.open, true);
  scene.parentElement.fire("lostpointercapture", {pointerId: 1});
  choose();
  assert.equal(menu.open, false);
  assert.deepEqual(shown(), ["Nursery"]);
  assert.deepEqual(types(), ["babyz-baby-leave", "babyz-room-enter", "babyz-baby-arrive"]);
  assert.deepEqual([next.parentElement.scrollLeft, next.parentElement.scrollTop], [317, 34]);
  assert.equal(next.inert, true);
  doc.getElementById("house-fit").fire("click");
  assert.equal(next.inert, false);
  assert.equal(scene.inert, false);
});

test("Go To supersedes a pending map choice and visits without a baby who stays in the crib", () => {
  const page = housePage([[BABYZ_AREA_KEY, "Nursery"]]);
  const {doc, destinations, navButton, buttons, timers, rooms, storage} = page;
  const dispatch = doc.dispatchEvent;
  doc.dispatchEvent = event => event.type === "babyz-baby-leave" ? false : dispatch(event);
  navButton.fire("click", {detail: 0});
  buttons.get("Attic").fire("click", {detail: 0});
  page.tick();
  page.pointer("pointerdown", page.menu, [50, 30]);
  destinations.get("Kitchen").fire("click");
  assert.deepEqual(page.events.at(-1), ["babyz-house-visit", {room: "Kitchen", babyRoom: "Nursery"}]);
  assert.equal(rooms.get("Kitchen").baby.dataset.babyAbsent, "true");
  assert.equal(storage.getItem(BABYZ_AREA_KEY), "Kitchen");
  navButton.fire("click", {detail: 0});
  assert.deepEqual(timers, []);
  buttons.get("Nursery").fire("click", {detail: 0});
  page.tick();
  page.tick();
  assert.deepEqual(page.events.at(-1), ["babyz-baby-return", {baby: rooms.get("Nursery").baby}]);
  assert.equal(destinations.get("Nursery").getAttribute("aria-current"), "location");
  assert.equal(destinations.get("Kitchen").disabled, false);
});

test("the bar only opens a panel with a free hand and gives help for the room just entered", () => {
  const page = housePage([], {shortcuts: true});
  const {doc, rooms, shortcutsByName, pointer, bar, label, navButton, buttons, tick} = page;
  const {button, images, panel} = shortcutsByName.get("adopt");
  rooms.get("Playroom").scene.held = "toy";
  button.fire("click", {detail: 0});
  assert.ok(!panel.open);
  rooms.get("Playroom").scene.held = null;
  pointer("pointerenter", button, [80, 703]);
  pointer("pointermove", bar, [80, 703], button);
  assert.equal(label.textContent, "adopt");
  assert.deepEqual(images.map(i => i.hidden), [false, true]);
  pointer("pointerdown", button, [80, 703]);
  assert.deepEqual(images.map(i => i.hidden), [true, false]);
  pointer("pointercancel", button, [80, 703]);
  assert.ok(images.every(i => i.hidden));
  button.fire("click", {detail: 1});
  assert.equal(panel.open, true);
  assert.deepEqual(page.types(), ["babyz-house-bar-press"]);
  panel.open = false;
  navButton.fire("click", {detail: 0});
  buttons.get("Kitchen").fire("click", {detail: 0});
  tick();
  tick();
  const help = shortcutsByName.get("help");
  help.button.fire("click", {detail: 0});
  assert.equal(help.panel.open, true);
  assert.equal(doc.getElementById("house-help-room").textContent, "Kitchen");
  assert.equal(doc.getElementById("house-help-hints").textContent, "Kitchen hints");
  help.panel.open = false;
  doc.getElementById("house-help-open").fire("click");
  assert.equal(help.panel.open, true);
  assert.equal(doc.getElementById("house-help-room").textContent, "Kitchen");
  assert.ok(!shortcutsByName.get("web").panel.open);
});

test("Clean Up Toyz asks for the current room and refreshes shelves only after the confirmed returns", () => {
  const {doc, rooms, navButton, buttons, tick} = housePage([], {shortcuts: true});
  const panel = doc.getElementById("house-cleanup"), button = doc.getElementById("house-cleanup-button");
  const name = doc.getElementById("house-cleanup-room"), status = doc.getElementById("house-cleanup-status");
  const confirm = doc.getElementById("house-cleanup-confirm");
  const playroom = rooms.get("Playroom").scene, nursery = rooms.get("Nursery").scene;
  const actions = [], toys = ["rattle", "book"].map(kind => ({
    dispatchEvent({type, detail}) {
      assert.equal(type, "babyz-clean-up-toy");
      assert.equal(detail.scene, nursery);
      actions.push(kind);
      detail.count++;
    },
  }));
  nursery.querySelectorAll = selector => {
    assert.equal(selector, ".movable-toy [role=button]");
    return toys.splice(0);
  };
  let loose = 1;
  nursery.dispatchEvent = ({type, detail}) => {
    assert.equal(type, "babyz-clean-up-room");
    assert.equal(detail.scene, nursery);
    actions.push("room");
    detail.count += loose;
    loose = 0;
  };
  doc.addEventListener("babyz-toys-cleaned", ({detail}) => actions.push(detail.count));
  playroom.dataset.heldToy = "train";
  button.fire("click");
  assert.ok(!panel.open);
  delete playroom.dataset.heldToy;
  button.fire("click");
  assert.equal(panel.open, true);
  assert.equal(name.textContent, "Playroom");
  panel.close(); // Cancel or Escape
  confirm.fire("click");
  assert.deepEqual(actions, []);
  navButton.fire("click", {detail: 0});
  buttons.get("Nursery").fire("click", {detail: 0});
  tick();
  tick();
  button.fire("click");
  assert.equal(name.textContent, "Nursery");
  assert.deepEqual(actions, []);
  confirm.fire("click");
  assert.equal(panel.open, false);
  assert.deepEqual(actions, ["rattle", "book", "room", 3]);
  assert.equal(status.textContent, "Put away 3 toys.");
  button.fire("click");
  confirm.fire("click");
  assert.equal(status.textContent, "No loose toys to put away.");
  navButton.fire("click", {detail: 0});
  buttons.get("Playroom").fire("click", {detail: 0});
  tick();
  tick();
  assert.equal(status.textContent, "");
});

test("timed tips skip unavailable controls and let focus speak first", () => {
  const tips = [{text: "Feed", chance: 3, ticks: 200}, {text: "Talk", needs: "babyz-mic-button", chance: 1, ticks: 200},
                {text: "Hold", chance: 1, ticks: 200}];
  const {banner, label, controls, navButton, tick, delays} = housePage([], {tips});
  tick();
  assert.equal(banner.hidden, false);
  assert.equal(label.textContent, "Hold");
  controls.fire("focusin", {target: navButton});
  tick();
  assert.equal(label.textContent, "House Navigation");
  controls.fire("focusout", {target: navButton});
  assert.equal(label.textContent, "Feed");
  assert.deepEqual(delays, [30, 6000, 6000]);
});

test("turning off tips leaves button labels available and Cancel keeps the previous choice", () => {
  const {doc, storage, banner, label, controls, navButton, tick} =
    housePage([], {options: true, tips: [{text: "Feed", chance: 1, ticks: 200}]});
  const open = () => doc.getElementById("house-options-button").fire("click");
  const tips = doc.getElementById("house-tips");
  tick();
  open();
  assert.equal(tips.checked, true);
  tips.checked = false;
  doc.getElementById("house-options-cancel").fire("click");
  assert.equal(banner.hidden, false);
  open();
  assert.equal(tips.checked, true);
  tips.checked = false;
  doc.getElementById("house-options-form").fire("submit");
  assert.equal(storage.getItem("babyz:tips"), "false");
  assert.equal(banner.hidden, true);
  controls.fire("focusin", {target: navButton});
  assert.equal(label.textContent, "House Navigation");
  assert.equal(banner.hidden, false);
  controls.fire("focusout", {target: navButton});
  assert.equal(banner.hidden, true);
  const reload = housePage([["babyz:tips", "false"]], {options: true, tips: [{text: "Feed", chance: 1, ticks: 200}]});
  assert.equal(reload.banner.hidden, true);
  assert.equal(reload.timers.length, 0);
  reload.doc.getElementById("house-options-button").fire("click");
  assert.equal(reload.doc.getElementById("house-tips").checked, false);
  reload.doc.getElementById("house-tips").checked = true;
  reload.doc.getElementById("house-options-form").fire("submit");
  reload.tick();
  assert.equal(reload.banner.hidden, false);
});

test("Turn off bubbles applies on OK even when tips are unchanged, survives reload and can be cleared", () => {
  const {doc, storage} = housePage([], {options: true});
  const open = () => doc.getElementById("house-options-button").fire("click");
  const bubbles = doc.getElementById("house-bubbles-off");
  open();
  assert.equal(bubbles.checked, false);
  bubbles.checked = true;
  assert.equal(doc.documentElement.dataset.bubblesOff, undefined);
  doc.getElementById("house-options-cancel").fire("click");
  open();
  assert.equal(bubbles.checked, false);
  assert.equal(storage.getItem("babyz:bubbles-off"), null);
  bubbles.checked = true;
  doc.getElementById("house-options-form").fire("submit");
  assert.equal(doc.documentElement.dataset.bubblesOff, "true");
  assert.equal(storage.getItem("babyz:bubbles-off"), "true");

  const next = housePage([...storage.values], {options: true});
  assert.equal(next.doc.documentElement.dataset.bubblesOff, "true");
  next.doc.getElementById("house-options-button").fire("click");
  const again = next.doc.getElementById("house-bubbles-off");
  assert.equal(again.checked, true);
  again.checked = false;
  next.doc.getElementById("house-tips").checked = false;
  next.doc.getElementById("house-options-form").fire("submit");
  assert.equal(next.doc.documentElement.dataset.bubblesOff, undefined);
  assert.equal(next.storage.getItem("babyz:bubbles-off"), "false");
  assert.equal(next.storage.getItem("babyz:tips"), "false");
});

test("the four house events show their own message and clear when the timer expires", () => {
  const messages = ["Tickle", "Chest full", "Take something off", "Diaper pail"].map(text => ({text, ticks: 100}));
  const {doc, label, banner, timers, delays} = housePage([], {messages, tips: []});
  for (const [i, event] of ["tickled", "chest-full", "clothes-refused", "diaper-genie-open"].entries()) {
    doc.fire("babyz-" + event);
    assert.equal(label.textContent, messages[i].text);
    assert.equal(delays.at(-1), 3000);
    assert.equal(timers.length, 1);
  }
  timers.shift()();
  assert.equal(banner.hidden, true);
});

test("a toy tip keeps its own duration under the button label and leaves the cycle running", () => {
  const tips = [{text: "First", ticks: 200, chance: 1}, {text: "Second", ticks: 200, chance: 1}];
  const {doc, timers, delays, tick, label, navButton, controls} = housePage([], {tips});
  tick();
  const first = label.textContent;
  const show = text => doc.fire("babyz-banner", {detail: {text, ticks: 70}});
  show("Hold the ball");
  assert.equal(label.textContent, "Hold the ball");
  assert.equal(delays.at(-1), 2100);
  controls.fire("focusin", {target: navButton});
  show("Read the book");
  assert.equal(label.textContent, "House Navigation");
  assert.equal(timers.length, 2);
  timers.shift()(); // The next regular tip is due while the hand's message is up.
  controls.fire("focusout", {target: navButton});
  assert.equal(label.textContent, "Read the book");
  timers.shift()();
  assert.ok(tips.some(t => t.text === label.textContent && t.text !== first));
});

test("a song label stays under bar controls, lasts 28 more updates on exit and clears on travel", () => {
  const {doc, timers, delays, tick, banner, label, navButton, controls, destinations} = housePage([], {tips: []});
  const name = text => doc.fire("babyz-record-label", {detail: text});
  doc.fire("babyz-banner", {detail: {text: "Pick up the record", ticks: 70}});
  name('Song: "One"');
  assert.equal(label.textContent, 'Song: "One"');
  assert.equal(timers.length, 0);
  controls.fire("focusin", {target: navButton});
  name('Song: "Two"');
  assert.equal(label.textContent, "House Navigation");
  controls.fire("focusout", {target: navButton});
  assert.equal(label.textContent, 'Song: "Two"');
  name("");
  assert.equal(delays.at(-1), 840);
  assert.equal(banner.hidden, false);
  tick();
  assert.equal(banner.hidden, true);
  name('Song: "One"');
  destinations.get("Nursery").fire("click");
  name("");
  assert.equal(banner.hidden, true);
  assert.equal(timers.length, 0);
});

test("the banner follows the lit room, clears on travel and names the controls for keyboard focus", () => {
  const {navButton, controls, cameraButton, pointer, bar, banner, label, buttons, tick, house, rooms} =
    housePage([], {camera: true});
  assert.equal(banner.hidden, true);
  controls.fire("focusin", {target: navButton});
  assert.equal(banner.hidden, false);
  assert.equal(label.textContent, "House Navigation");
  controls.fire("focusout", {target: navButton});
  assert.equal(banner.hidden, true);
  pointer("pointermove", bar, [30, 740], cameraButton);
  assert.equal(label.textContent, "Digital Camera");
  pointer("pointerleave", bar, [10, 10]);
  assert.equal(banner.hidden, true);
  navButton.fire("click", {detail: 0});
  const closet = buttons.get("Clothes Closet");
  closet.setAttribute("aria-label", "Changing Room");
  controls.fire("focusin", {target: closet});
  assert.equal(label.textContent, "Changing Room");
  buttons.get("Family Room").setAttribute("aria-label", "Family Room");
  pointer("pointermove", house, [82, 620]);
  assert.equal(label.textContent, "Family Room");
  closet.fire("click", {detail: 0});
  tick();
  tick();
  assert.equal(banner.hidden, true);
  rooms.get("Clothes Closet").scene.held = "baby";
  controls.fire("focusin", {target: navButton});
  assert.equal(banner.hidden, true);
});

test("dragging the grip moves the same bar, camera, meter controls and all house hit boxes at room scale", () => {
  const page = housePage([], {camera: true, movable: true});
  const {grip, controls, bar, pointer, navButton, house, buttons, microphone, storage} = page;
  page.rooms.get("Playroom").scene.getBoundingClientRect = () => ({left: 10, top: 20, width: 512, height: 384});
  assert.ok(pointer("pointerdown", grip, [15, 370]).stopped);
  assert.equal(grip.captured, 1);
  pointer("pointermove", grip, [266, 212]);
  assert.equal(controls.dataset.corner, "LR");
  pointer("pointermove", grip, [265, 211]);
  assert.equal(controls.dataset.corner, "TL");
  assert.equal(storage.getItem("babyz:bar-corner"), null);
  pointer("pointerup", grip, [300, 100]);
  assert.equal(controls.dataset.corner, "TR");
  assert.equal(storage.getItem("babyz:bar-corner"), "TR");
  assert.equal(bar.getAttribute("data-nursery-style"), null);
  assert.equal(bar.dataset.nurseryStyle, undefined);
  assert.deepEqual([bar.style.left, bar.style.top], ["75%", "0%"]);
  assert.equal(page.barImages[0].getAttribute("src"), barPicture("TR", 2));
  assert.equal(navButton.dataset.rect, "734,197,769,232");
  assert.deepEqual([house.style.left, house.style.top], ["60%", "3%"]);
  assert.equal(buttons.get("Attic").dataset.rect, "774,38,877,70");
  assert.deepEqual([microphone.style.left, microphone.style.top], ["44%", "75%"]);
  assert.ok(microphone.hidden);
  pointer("pointermove", bar, [30, 373]);
  assert.equal(page.barState(), "0");
  pointer("pointerdown", bar, [370, 140]);
  assert.deepEqual(page.types(), ["babyz-house-camera-press"]);
  pointer("pointerup", bar, [370, 140]);
  pointer("pointerdown", bar, [380, 121]);
  assert.equal(house.hidden, false);
  pointer("pointerdown", house, [408, 48]);
  page.tick();
  page.tick();
  assert.deepEqual(page.shown(), ["Attic"]);
  assert.equal(controls.dataset.corner, "TR");
});

test("an interrupted bar or room drag leaves Go To available and keeps the saved corner", () => {
  const page = housePage([["babyz:bar-corner", "TR"]], {movable: true});
  const {doc, grip, pointer, destinations, controls} = page;
  pointer("pointerdown", grip, [900, 10]);
  pointer("pointermove", grip, [20, 720]);
  assert.equal(controls.dataset.corner, "LL");
  doc.defaultView.fire("blur");
  pointer("pointerup", grip, [20, 720]);
  assert.equal(controls.dataset.corner, "TR");
  assert.equal(page.storage.getItem("babyz:bar-corner"), "TR");
  destinations.get("Nursery").fire("click");
  assert.deepEqual(page.shown(), ["Nursery"]);

  doc.getElementById("house-original").fire("click");
  doc.getElementById("house-pan").fire("click");
  const view = page.rooms.get("Nursery").scene.parentElement;
  pointer("pointerdown", view, [100, 60]);
  doc.hidden = true;
  doc.fire("visibilitychange");
  doc.hidden = false;
  doc.fire("visibilitychange");
  pointer("pointermove", view, [185, 37]);
  assert.deepEqual([view.scrollLeft, view.scrollTop], [317, 34]);
  destinations.get("Kitchen").fire("click");
  assert.deepEqual(page.shown(), ["Kitchen"]);
});

test("moving the house bar accepts hosted PNGs and ignores other picture sources", () => {
  const hosted = "./assets/" + "a".repeat(64) + ".png";
  for (const invalid of ["./other/picture.png", "data:text/plain,example", hosted + "#fragment", [hosted]]) {
    const {barImages} = housePage([["babyz:bar-corner", "TR"]], {
      movable: true, picture: (_, i) => i % 2 ? hosted : invalid,
    });
    assert.equal(barImages[0].getAttribute("src"), null);
    assert.equal(barImages[1].getAttribute("src"), hosted);
  }
});

test("constructed stylesheets place the corner bar across all four corners without inline styles", () => {
  const page = housePage([], {movable: true, camera: true, styleSheets: true});
  const {doc, bar, grip, controls} = page;
  assert.equal(doc.adoptedStyleSheets.length, 1);
  const css = doc.adoptedStyleSheets[0].text;
  for (const corner of ["TL", "TR", "LL", "LR"]) {
    assert.match(css, new RegExp(`#house-controls\\[data-corner="${corner}"\\] \\[data-bar-slot="0"\\]`));
  }
  assert.match(css, /#house-banner-label \{[^}]*color:#fff;-webkit-text-stroke:2px #1c1c1c/);
  assert.equal(bar.getAttribute("data-bar-slot"), "0");
  assert.equal(bar.getAttribute("data-nursery-style"), null);
  assert.equal(bar.getAttribute("style"), null);
  grip.fire("keydown", {key: "ArrowRight", preventDefault() {}});
  grip.fire("keydown", {key: "ArrowUp", preventDefault() {}});
  assert.equal(controls.dataset.corner, "TR");
  assert.equal(bar.getAttribute("style"), null);
  assert.equal(bar.style.left, undefined);
});

test("a kept corner survives cancelled moves and a busy hand, and the arrow keys change it", () => {
  const page = housePage([["babyz:bar-corner", "TR"]], {movable: true});
  const {grip, controls, pointer, storage} = page;
  assert.equal(controls.dataset.corner, "TR");
  for (const event of ["pointercancel", "lostpointercapture"]) {
    pointer("pointerdown", grip, [900, 10]);
    pointer("pointermove", grip, [20, 720]);
    assert.equal(controls.dataset.corner, "LL");
    pointer(event, grip, [20, 720]);
    assert.equal(controls.dataset.corner, "TR");
  }
  const scene = page.rooms.get("Playroom").scene;
  scene.held = "baby";
  pointer("pointerdown", grip, [900, 10]);
  pointer("pointerup", grip, [20, 720]);
  const key = key => grip.fire("keydown", {key, preventDefault() {}});
  key("ArrowDown");
  assert.equal(controls.dataset.corner, "TR");
  scene.held = null;
  key("ArrowLeft");
  assert.equal(controls.dataset.corner, "TL");
  key("ArrowDown");
  assert.equal(storage.getItem("babyz:bar-corner"), "LL");
  assert.equal(housePage([["babyz:bar-corner", "constructor"]], {movable: true}).controls.dataset.corner, "LL");
});

test("the house tests its buttons in table order with the left and top edges inside", () => {
  const buttons = BUTTONS.map(([room, rect]) => ({room, rect: rect.split(",").map(Number)}));
  assert.equal(inside([34, 697, 69, 732], [34, 697]), true);
  assert.equal(inside([34, 697, 69, 732], [69, 700]), false);
  assert.equal(inside([34, 697, 69, 732], [40, 732]), false);
  // Where the Back Yard's button meets the Family Room's and the Kitchen's, the room above it comes first.
  assert.equal(buttonAt(buttons, [100, 640]).room, "Family Room");
  assert.equal(buttonAt(buttons, [130, 640]).room, "Kitchen");
  assert.equal(buttonAt(buttons, [100, 650]).room, "Back Yard");
  assert.equal(buttonAt(buttons, [60, 600]), null);
  assert.equal(buttonAt(buttons, null), null);
});

test("without a kept room the player starts in the Playroom, and a kept room is where the page starts", () => {
  const page = housePage();
  assert.deepEqual(page.shown(), ["Playroom"]);
  const playroom = page.rooms.get("Playroom");
  assert.equal(page.controls.parent, playroom.scene);
  assert.equal(page.controls.hidden, false);
  assert.equal(page.heading.textContent, "Playroom");
  assert.equal(page.storageLine.dataset.room, "Playroom");
  assert.equal(playroom.baby.getAttribute("id"), "room-entry-pose");
  assert.equal(playroom.baby.getAttribute("display"), null);
  assert.equal(page.rooms.get("Kitchen").baby.getAttribute("display"), "none");
  const kitchen = housePage([[BABYZ_AREA_KEY, "Kitchen"]]);
  assert.deepEqual(kitchen.shown(), ["Kitchen"]);
  assert.equal(kitchen.controls.parent, kitchen.rooms.get("Kitchen").scene);
  assert.equal(kitchen.storageLine.dataset.room, "Kitchen");
  assert.equal(kitchen.rooms.get("Kitchen").baby.getAttribute("id"), "room-entry-pose");
  assert.equal(kitchen.rooms.get("Playroom").baby.getAttribute("id"), null);
  // A name that is no room of the house leaves the start in the Playroom.
  assert.deepEqual(housePage([[BABYZ_AREA_KEY, "Garage"]]).shown(), ["Playroom"]);
});

test("the selected house baby's saved room takes priority over the last room visited", async () => {
  const first = await sha256(authoredBaby()), other = await sha256(authoredBaby({role: "other"}));
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const entries = [[BABYZ_AREA_KEY, "Back Yard"],
    [ADOPTION_PREFIX + first, JSON.stringify({version: 1, name: BABY_NAMES.kept, room: "Kitchen", care})],
    [ADOPTION_PREFIX + other, JSON.stringify({version: 1, name: BABY_NAMES.other, room: "Nursery", care, house: true})]];
  assert.deepEqual(housePage(entries, {first}).shown(), ["Kitchen"]);
  entries.push([HOUSE_BABY_KEY, other]);
  const selected = housePage(entries, {first});
  assert.deepEqual(selected.shown(), ["Nursery"]);
  assert.equal(selected.destinations.get("Nursery").disabled, true);
  selected.destinations.get("Nursery").fire("click");
  assert.deepEqual(selected.types(), []);
  selected.destinations.get("Back Yard").fire("click");
  assert.deepEqual(selected.shown(), ["Back Yard"]);
  assert.equal(selected.storage.getItem(HOUSE_BABY_KEY), other);
  assert.deepEqual(housePage(entries).shown(), ["Back Yard"]);
});

test("an empty house with all babies at Grandma's keeps every room's baby hidden while travelling", async () => {
  const first = await sha256(authoredBaby());
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const entries = [
    [BABYZ_AREA_KEY, "Nursery"],
    [ADOPTION_PREFIX + first, JSON.stringify({version: 1, name: BABY_NAMES.kept, room: "Kitchen", care})],
    ["babyz:grandma:" + first, "1"],
    [HOUSE_BABY_KEY, ""],
  ];
  const empty = housePage(entries, {first});
  assert.deepEqual(empty.shown(), ["Nursery"]);
  const nurseryBaby = empty.rooms.get("Nursery").baby;
  assert.equal(nurseryBaby.getAttribute("display"), "none");
  assert.equal(nurseryBaby.dataset.babyAbsent, "true");
  empty.destinations.get("Attic").fire("click");
  assert.deepEqual(empty.shown(), ["Attic"]);
  assert.equal(empty.rooms.get("Attic").baby.getAttribute("display"), "none");
  assert.equal(empty.rooms.get("Attic").baby.dataset.babyAbsent, "true");
  assert.equal(empty.storage.getItem(BABYZ_AREA_KEY), "Attic");
});

test("the bar's Nav button lights under the pointer, and a press on it plays the bar's sound and opens the house", () => {
  const page = housePage();
  page.pointer("pointermove", page.bar, [50, 710]);
  assert.equal(page.barState(), "1");
  page.pointer("pointermove", page.bar, [10, 700]);
  assert.equal(page.barState(), "0");
  page.pointer("pointermove", page.bar, [68, 731]);
  page.bar.fire("pointerleave", {});
  assert.equal(page.barState(), "0");
  // A press on the bar beside the button stays on the bar and does nothing.
  const beside = page.pointer("pointerdown", page.bar, [69, 700]);
  assert.equal(beside.stopped, true);
  assert.equal(page.house.hidden, true);
  page.pointer("pointerup", page.bar, [69, 700]);
  const press = page.pointer("pointerdown", page.bar, [34, 697], page.navButton);
  assert.equal(press.stopped, true);
  assert.equal(page.barState(), "2");
  assert.deepEqual(page.types(), ["babyz-house-bar-press"]);
  assert.equal(page.house.hidden, false);
  assert.equal(page.navButton.getAttribute("aria-expanded"), "true");
  // The room the player is in is lit.
  assert.equal(page.states().Playroom, "1");
  assert.equal(page.buttons.get("Playroom").getAttribute("aria-current"), "location");
  page.pointer("pointerup", page.bar, [50, 710]);
  assert.equal(page.barState(), "1");
});

test("the bar's camera button lights under the pointer and a press on it asks for a photo without a sound", () => {
  const page = housePage([], {camera: true});
  page.pointer("pointermove", page.bar, [20, 740]);
  assert.equal(page.cameraState(), "1");
  assert.equal(page.barState(), "0");
  page.bar.fire("pointerleave", {});
  assert.equal(page.cameraState(), "0");
  const press = page.pointer("pointerdown", page.bar, [10, 729], page.cameraButton);
  assert.equal(press.stopped, true);
  assert.equal(page.cameraState(), "2");
  // on_pic_button_pressed plays no sound: the press only asks for a photo, and the house stays closed.
  assert.deepEqual(page.types(), ["babyz-house-camera-press"]);
  assert.equal(page.house.hidden, true);
  page.pointer("pointerup", page.bar, [100, 700]);
  assert.equal(page.cameraState(), "0");
  // Enter or Space on the button asks as well.
  page.cameraButton.fire("click", {detail: 0});
  assert.deepEqual(page.types(), ["babyz-house-camera-press", "babyz-house-camera-press"]);
  // Where the page keeps no photos the button stays hidden: it neither lights nor takes a press.
  const plain = housePage([], {camera: true});
  plain.cameraButton.hidden = true;
  plain.pointer("pointermove", plain.bar, [20, 740]);
  plain.pointer("pointerdown", plain.bar, [20, 740], plain.cameraButton);
  plain.cameraButton.fire("click", {detail: 0});
  assert.equal(plain.cameraState(), "0");
  assert.deepEqual(plain.types(), []);
});

test("a second finger can photograph a held baby once on a moved and scaled camera button", () => {
  const page = housePage([["babyz:bar-corner", "TR"]], {camera: true, movable: true});
  const {scene, baby} = page.rooms.get("Playroom");
  scene.getBoundingClientRect = () => ({left: 12, top: 18, width: 512, height: 384});
  scene.held = baby;
  const touch = (type, pointerId) => page.pointer(type, page.bar, [372, 138], page.cameraButton,
    {pointerType: "touch", isPrimary: false, pointerId});
  const press = touch("pointerdown", 2);
  assert.ok(press.stopped && press.defaultPrevented);
  assert.equal(scene.held, baby);
  assert.deepEqual(page.types(), ["babyz-house-camera-press"]);
  touch("pointerdown", 3);
  touch("pointerup", 3);
  assert.equal(page.cameraState(), "2");
  touch("pointerup", 2);
  assert.equal(page.cameraState(), "0");
  assert.equal(scene.held, baby);
  // A late click can arrive after the hand is free again.
  scene.held = null;
  for (const detail of [1, 0]) page.cameraButton.fire("click", {detail, pointerType: "touch"});
  assert.deepEqual(page.types(), ["babyz-house-camera-press"]);
});

test("with a toy in hand only a second touch on the camera works, even after a cancelled touch", () => {
  const page = housePage([], {camera: true});
  const {scene} = page.rooms.get("Playroom");
  const touch = {pointerType: "touch", pointerId: 2, isPrimary: false};
  const press = (input = touch) => page.pointer("pointerdown", page.bar, [20, 740], page.cameraButton, input);
  press();
  scene.dataset.heldToy = "train";
  press({pointerType: "touch", isPrimary: true});
  press({...touch, pointerType: "pen"});
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton, touch);
  page.cameraButton.hidden = true;
  press();
  page.cameraButton.hidden = false;
  assert.equal(page.house.hidden, true);
  assert.deepEqual(page.types(), []);
  press();
  page.pointer("pointercancel", page.bar, [20, 740], page.cameraButton, touch);
  assert.equal(page.cameraState(), "0");
  press();
  page.pointer("pointerup", page.bar, [20, 740], page.cameraButton, touch);
  assert.equal(scene.dataset.heldToy, "train");
  assert.deepEqual(page.types(), ["babyz-house-camera-press", "babyz-house-camera-press"]);
});

test("leaving the page during a camera press frees Nav without cancelling a room already chosen", () => {
  const page = housePage([], {camera: true});
  const {pointer, doc, cameraButton, bar, house, buttons} = page;
  pointer("pointermove", bar, [20, 740], cameraButton);
  pointer("pointerdown", bar, [20, 740], cameraButton);
  pointer("pointercancel", bar, [20, 740], cameraButton, {pointerId: 2});
  assert.equal(page.cameraState(), "2");
  doc.defaultView.fire("blur");
  assert.equal(page.cameraState(), "0");
  assert.equal(page.banner.hidden, true);
  const touch = {pointerId: 3, pointerType: "touch"};
  pointer("pointerdown", bar, [40, 700], page.navButton, touch);
  assert.equal(house.hidden, false);
  pointer("pointerup", bar, [40, 700], page.navButton, touch);
  pointer("pointerdown", house, [130, 620], buttons.get("Kitchen"), {pointerId: 4, pointerType: "touch"});
  assert.equal(page.states().Kitchen, "2");
  page.tick();
  assert.deepEqual(page.shown(), ["Playroom"]);
  doc.hidden = true;
  doc.fire("visibilitychange");
  assert.equal(page.states().Kitchen, "0");
  assert.equal(page.states().Playroom, "1");
  page.tick();
  assert.deepEqual(page.shown(), ["Kitchen"]);
  assert.equal(page.timers.length, 0);
  assert.deepEqual(page.types(), ["babyz-house-camera-press", "babyz-house-bar-press", "babyz-house-room-press",
    "babyz-baby-leave", "babyz-room-enter", "babyz-baby-arrive"]);
});

test("a cancelled Nav or house press releases its button and restores hover and room labels", () => {
  const page = housePage();
  const {pointer, bar, house, navButton, buttons} = page;
  pointer("pointerdown", bar, [40, 700], navButton);
  pointer("pointercancel", bar, [40, 700], navButton);
  assert.equal(page.barState(), "0");
  pointer("pointermove", bar, [40, 700], navButton);
  assert.equal(page.barState(), "1");
  buttons.get("Kitchen").setAttribute("aria-label", "Kitchen");
  pointer("pointerdown", house, [60, 600]);
  assert.equal(page.states().Playroom, "0");
  pointer("pointercancel", house, [60, 600]);
  assert.equal(page.states().Playroom, "1");
  pointer("pointermove", house, [130, 620]);
  assert.equal(page.states().Kitchen, "1");
  assert.equal(page.label.textContent, "Kitchen");
  assert.deepEqual(page.types(), ["babyz-house-bar-press"]);
  assert.equal(page.timers.length, 0);
});

test("changing rooms stops only the room recordings still playing, even if the baby stays behind", async () => {
  const page = housePage();
  const record = (playing = Promise.resolve()) => {
    const audio = element();
    audio.pauses = 0;
    audio.pause = () => { audio.pauses++; };
    page.doc.fire("babyz-area-sound", {detail: {audio, playing}});
    return audio;
  };
  const move = (room, point) => {
    page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
    page.pointer("pointerup", page.bar, [40, 700]);
    page.pointer("pointerdown", page.house, point, page.buttons.get(room));
    page.tick();
    page.tick();
  };
  const refused = Promise.reject(new Error("Playback blocked"));
  refused.catch(() => {});
  const playing = record(), other = record(), ended = record(), paused = record(), blocked = record(refused);
  ended.fire("ended");
  paused.fire("pause");
  await Promise.resolve();
  move("Playroom", [155, 580]);
  assert.equal(playing.pauses, 0);
  const dispatch = page.doc.dispatchEvent;
  page.doc.dispatchEvent = event => event.type === "babyz-baby-leave" ? false : dispatch(event);
  move("Kitchen", [130, 620]);
  assert.deepEqual(page.shown(), ["Kitchen"]);
  assert.deepEqual([playing, other, ended, paused, blocked].map(audio => audio.pauses), [1, 1, 0, 0, 0]);
  const door = record();
  move("Playroom", [155, 580]);
  assert.deepEqual([playing.pauses, door.pauses], [1, 1]);
});

test("a press on a room lights it pressed, plays the house's sound and moves the player two updates later", () => {
  const page = housePage();
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  page.pointer("pointerup", page.bar, [40, 700]);
  page.pointer("pointermove", page.house, [100, 640]);
  assert.deepEqual(page.states(), {"Attic": "0", "Clothes Closet": "0", "Family Room": "1", "Kitchen": "0",
    "Nursery": "0", "Playroom": "1", "Back Yard": "0"});
  page.pointer("pointermove", page.house, [100, 650]);
  assert.equal(page.states()["Back Yard"], "1");
  const press = page.pointer("pointerdown", page.house, [130, 620], page.buttons.get("Kitchen"));
  assert.equal(press.stopped, true);
  // The pressed button shows its pressed frame and every other button, the Playroom's too, none.
  assert.deepEqual(page.states(), {"Attic": "0", "Clothes Closet": "0", "Family Room": "0", "Kitchen": "2",
    "Nursery": "0", "Playroom": "0", "Back Yard": "0"});
  assert.deepEqual(page.types(), ["babyz-house-bar-press", "babyz-house-room-press"]);
  page.tick();
  assert.equal(page.heading.textContent, "Playroom");
  page.tick();
  const playroom = page.rooms.get("Playroom"), kitchen = page.rooms.get("Kitchen");
  assert.deepEqual(page.events.slice(2), [["babyz-baby-leave", {baby: playroom.baby}],
    ["babyz-room-enter", {room: "Kitchen"}], ["babyz-baby-arrive", {baby: kitchen.baby, room: "Kitchen"}]]);
  assert.deepEqual(page.shown(), ["Kitchen"]);
  assert.equal(page.heading.textContent, "Kitchen");
  assert.equal(page.controls.parent, kitchen.scene);
  assert.equal(page.house.hidden, true);
  assert.equal(page.navButton.getAttribute("aria-expanded"), "false");
  assert.equal(page.storage.getItem(BABYZ_AREA_KEY), "Kitchen");
  assert.equal(page.storageLine.dataset.room, "Kitchen");
  assert.deepEqual([playroom.baby.getAttribute("id"), playroom.baby.getAttribute("display")], [null, "none"]);
  // The arriving baby stays out of sight until entry-playback.mjs shows it.
  assert.deepEqual([kitchen.baby.getAttribute("id"), kitchen.baby.getAttribute("display")], ["room-entry-pose", "none"]);
  assert.deepEqual(page.timers, []);
  // Opened again, the house lights the Kitchen.
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  assert.equal(page.states().Kitchen, "1");
  assert.equal(page.buttons.get("Kitchen").getAttribute("aria-current"), "location");
  assert.equal(page.buttons.get("Playroom").getAttribute("aria-current"), null);
});

test("the room the player is in only closes the house, and a press beside the buttons chooses nothing", () => {
  const page = housePage();
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  page.pointer("pointerdown", page.house, [60, 600], page.house);
  assert.deepEqual(Object.values(page.states()), ["0", "0", "0", "0", "0", "0", "0"]);
  assert.deepEqual(page.timers, []);
  page.pointer("pointerup", page.house, [60, 600]);
  assert.equal(page.states().Playroom, "1");
  page.pointer("pointerdown", page.house, [150, 580], page.buttons.get("Playroom"));
  page.tick();
  page.tick();
  assert.equal(page.house.hidden, true);
  assert.deepEqual(page.shown(), ["Playroom"]);
  assert.equal(page.types().includes("babyz-baby-leave"), false);
  assert.equal(page.storage.getItem(BABYZ_AREA_KEY), null);
});

test("a press outside closes the house, which carries out its chosen room when it opens again", () => {
  const page = housePage();
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  page.pointer("pointerdown", page.house, [80, 545], page.buttons.get("Attic"));
  page.tick();
  // A press on the room closes the house, and the press goes on to the room.
  const scene = page.rooms.get("Playroom").scene;
  const outside = page.pointer("pointerdown", scene, [500, 400]);
  assert.equal(outside.stopped, false);
  assert.equal(page.house.hidden, true);
  assert.deepEqual(page.timers, []);
  assert.deepEqual(page.shown(), ["Playroom"]);
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  page.tick();
  assert.deepEqual(page.shown(), ["Attic"]);
  assert.equal(page.house.hidden, true);
});

test("the bar and the house wait for a free hand, and keyboard presses work them too", () => {
  const page = housePage();
  const scene = page.rooms.get("Playroom").scene;
  scene.dataset.heldToy = "milk-bottle";
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  page.navButton.fire("click", {detail: 0});
  assert.equal(page.house.hidden, true);
  delete scene.dataset.heldToy;
  scene.held = element();
  page.pointer("pointerdown", page.bar, [40, 700], page.navButton);
  assert.equal(page.house.hidden, true);
  scene.held = null;
  // A mouse click after the press does nothing more. Enter or Space opens the house and chooses a room.
  page.navButton.fire("click", {detail: 1});
  assert.equal(page.house.hidden, true);
  page.navButton.fire("click", {detail: 0});
  assert.equal(page.house.hidden, false);
  assert.deepEqual(page.types(), ["babyz-house-bar-press"]);
  page.buttons.get("Nursery").fire("click", {detail: 1});
  assert.deepEqual(page.timers, []);
  page.buttons.get("Nursery").fire("click", {detail: 0});
  assert.equal(page.states().Nursery, "2");
  page.tick();
  page.tick();
  assert.deepEqual(page.shown(), ["Nursery"]);
  assert.equal(page.house.hidden, true);
});

// A room's place for the baby (entry_center_overlay in tools/babyz/pose_preview.py) in a 1024 by 768 room whose floor
// lies at y 300 in its first 64-pixel column.
function arrivingBaby(words) {
  const attributes = new Map([["href", "#entry-reference-0"], ["transform", "translate(500 400)"], ["display", "none"]]);
  const scene = {addEventListener() {}, querySelectorAll: () => [], setPointerCapture() {}, dataset: {}};
  const room = {
    dataset: {floorCell: "64", roomFloors: "300,200,200"}, closest: () => scene,
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: name => attributes.delete(name),
    ownerSVGElement: {viewBox: {baseVal: {x: 0, y: 0, width: 1024, height: 768}}},
  };
  // The last entry frame's balls span (-10, 0)-(30, 40) with the five-pixel margin.
  const nodes = {"baby-touch": {}, "entry-reference-0": {dataset: {hitBalls: "[[0,0,0,1]]"}},
    "entry-reference-1": {dataset: {hitBalls: "[[0,0,0,1]]"}}, "entry-reference-2": {dataset: {hitBalls: "[[1,10,20,15]]"}}};
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random() { assert.ok(words.length, "unexpected random draw"); return words.shift() / 32768; }},
  };
  const doc = {getElementById: id => nodes[id] ?? null};
  return {attributes, timers, words, binding: bindBabyPicking(doc, room, () => {}, clock), doc, room, nodes, clock, scene};
}

test("rand2 and the arrival's hidden updates follow the native draws", () => {
  assert.equal(rand2(3, 6, () => 13), 6);
  assert.equal(rand2(3, 6, () => 16), 3);
  assert.equal(rand2(5, 5, () => assert.fail("no draw for an empty range")), 5);
  assert.equal(rand2(7, 2, () => assert.fail("no draw for an empty range")), 7);
  assert.deepEqual([0, 4, 8, 12, 16].map(word => arrivalUpdates(() => word)), [3, 4, 5, 6, 3]);
});

test("an arriving baby goes in from the left at a drawn height, clipped to the world boundary", () => {
  const draws = words => () => words.shift();
  const rect = [-10, 0, 30, 40];
  const placed = (...args) => {
    const {start, end} = arrivalPlacement(...args);
    return {start, end};
  };
  // The height runs from 50 below the floor to 100 above the room's bottom: (4 >> 2) % 319 adds 1 to 350, less half
  // the rectangle's top and bottom, 20. The turn the plan keeps the baby at left of the room is -70 + (44 >> 2) % 21,
  // -59, and the inset 20 + (400 >> 2) % 31 = 27. The baby goes toward the point 400 pixels inside the room at the
  // drawn height.
  assert.deepEqual(arrivalPlacement(rect, 300, [0, 0, 1024, 768], false, draws([4, 44, 400])),
                   {start: [-190, 331], end: [38, 331], turn: -59, inset: 27, target: [400, 351]});
  // The Back Yard adds 150 to the start of the range, and a floor near the bottom keeps 50 pixels of it.
  assert.deepEqual(placed(rect, 300, [0, 0, 1024, 768], true, draws([0, 0, 0])),
                   {start: [-190, 480], end: [31, 480]});
  assert.deepEqual(placed(rect, 700, [0, 0, 1024, 768], false, draws([200, 0, 0])),
                   {start: [-190, 780], end: [31, 780]});
  // A tall frame stays inside the boundary 200 below the room, and the point keeps the drawn height.
  assert.deepEqual(arrivalPlacement([-10, -10, 10, 500], 700, [0, 0, 1024, 768], false, draws([200, 0, 0])),
                   {start: [-190, 468], end: [31, 468], turn: -70, inset: 20, target: [400, 800]});
  // A frame that reaches 1200 above its origin, its middle 580 above it, moves by the drawn height plus 580: by 630
  // for 50, which the boundary 300 above the room moves down to 900, and by 780 for the Back Yard's 200, inside its
  // boundary 1300 above the room.
  const reaching = [-10, -1200, 30, 40];
  assert.deepEqual(placed(reaching, 0, [0, 0, 1024, 768], false, draws([0, 0, 0])),
                   {start: [-190, 900], end: [31, 900]});
  assert.deepEqual(placed(reaching, 0, [0, 0, 1024, 768], true, draws([0, 0, 0])),
                   {start: [-190, 780], end: [31, 780]});
});

test("playmates use their own travel height, leaving the first random draw for the turn", () => {
  const rect = [-10, 0, 30, 40];
  function heights(count, bottom, yard = false) {
    return Array.from({length: count}, (_, index) => {
      const words = [44, 400];
      const placed = arrivalPlacement(rect, 300, [0, 0, 1024, bottom], yard, () => words.shift(), index, count);
      assert.deepEqual([placed.turn, placed.inset, ...words], [-59, 27]);
      assert.equal(placed.start[1], placed.target[1] - 20);
      return placed.target[1];
    });
  }
  assert.deepEqual(heights(2, 768), [618, 400]);
  assert.deepEqual(heights(2, 600), [500, 350]);
  assert.deepEqual(heights(2, 601), [451, 400]);
  assert.deepEqual(heights(3, 767), [508, 350, 667]);
  assert.deepEqual(heights(3, 768, true), [584, 500, 668]);
  assert.deepEqual(heights(3, 480), [375, 350, 400]);
});

test("travel height follows the selected playmates even with another baby still in the crib", () => {
  const baby = arrivingBaby([8, 0, 400]);
  baby.scene.querySelectorAll = selector => selector === "use[data-playmate]" ? [{}, {}] : [];
  baby.binding.arrive("Kitchen", 2);
  assert.equal(baby.attributes.get("transform"), "translate(-190 648)");
  assert.deepEqual(baby.words, []);
});

test("the arriving baby shows the entry action's last frame and appears where its crawl ends", () => {
  // Five hidden updates, a height of 351, the turn's draw and an inset of 27. Word 0 then draws the goal after the
  // arrival's. This pose view holds no walk, so the page does not play the way in.
  const baby = arrivingBaby([8, 4, 0, 400, 0]);
  baby.binding.arrive("Kitchen");
  assert.deepEqual(baby.words, [0]);
  assert.equal(baby.attributes.get("href"), "#entry-reference-2");
  assert.equal(baby.attributes.get("transform"), "translate(-190 331)");
  assert.equal(baby.attributes.get("display"), "none");
  for (let update = 1; update < 4; update++) {
    baby.timers.shift()();
    assert.equal(baby.attributes.get("display"), "none", String(update));
  }
  baby.timers.shift()();
  assert.equal(baby.attributes.get("transform"), "translate(38 331)");
  assert.equal(baby.attributes.has("display"), false);
  // Goal 9's plan then ends in the next update, where its crawl would have ended, and the goal after it is drawn:
  // the idle goal alone for a baby so near the room's left edge, whose action 10 the pose view does not hold.
  assert.equal(baby.timers.length, 1);
  baby.timers.shift()();
  assert.deepEqual(baby.words, []);
  assert.equal(baby.attributes.get("href"), "#entry-reference-2");
  assert.deepEqual(baby.timers, []);
  // Leaving before the baby shows cancels its arrival.
  const again = arrivingBaby([0, 0, 0, 0]);
  again.binding.arrive("Attic");
  again.binding.stop();
  assert.deepEqual(again.timers, []);
  assert.equal(again.attributes.get("display"), "none");
});

test("the pose view binds the baby of every room and moves it with the player's announcements", () => {
  const frames = [0, 1].map(frame => ({dataset: {frame}, setAttribute() {}, removeAttribute() {}}));
  const listeners = {};
  const first = arrivingBaby([]), other = arrivingBaby([8, 4, 0, 400]);
  const control = () => ({addEventListener() {}});
  const nodes = {...first.nodes, "pose-frame": control(), "pose-play": control(), "pose-number": {},
    "room-entry-pose": first.room};
  const doc = {
    getElementById: id => nodes[id] ?? null,
    querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames :
      selector === "use[data-house-baby]" ? [first.room, other.room] : [],
    addEventListener(type, handler) { listeners[type] = handler; },
    dispatchEvent() {},
  };
  // Reduced motion keeps the entry from playing, so the timers are the update that starts the shown baby's goals and
  // the arrival's.
  const clock = {...other.clock, matchMedia: () => ({matches: true})};
  other.words.unshift(...Array(151).fill(0)); // The baby's script table and its starting position.
  bindEntryPlayback(doc, clock);
  assert.equal(other.timers.length, 1);
  listeners["babyz-baby-arrive"]({detail: {baby: other.room, room: "Kitchen"}});
  assert.equal(other.attributes.get("transform"), "translate(-190 331)");
  assert.equal(first.attributes.get("transform"), "translate(500 400)");
  assert.equal(other.timers.length, 2);
  // Leaving stops both.
  listeners["babyz-baby-leave"]({detail: {baby: other.room}});
  assert.deepEqual(other.timers, []);
});

test("the pose view gives the baby of every room one voice, which one listener of each kind feeds", () => {
  const frames = [0, 1].map(frame => ({dataset: {frame}, setAttribute() {}, removeAttribute() {}}));
  const listeners = {};
  const first = arrivingBaby([]), other = arrivingBaby([]);
  const control = () => ({addEventListener() {}});
  const nodes = {...first.nodes, "pose-frame": control(), "pose-play": control(), "pose-number": {},
    "room-entry-pose": first.room, "baby-voice": {dataset: {babble: "27"}}};
  const doc = {
    getElementById: id => nodes[id] ?? null,
    querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames :
      selector === "use[data-house-baby]" ? [first.room, other.room] : [],
    addEventListener(type, handler) { (listeners[type] ??= []).push(handler); },
    dispatchEvent() {},
  };
  // The voice draws its talk wait and the baby's own sound (words 0, 0 and 0) once, not once for each room.
  first.words.push(...Array(151).fill(0), 0, 0, 0);
  bindEntryPlayback(doc, {...first.clock, matchMedia: () => ({matches: true})});
  assert.deepEqual(first.words, []);
  assert.equal(listeners["babyz-voice-word"].length, 1);
  assert.equal(listeners["babyz-voice-sound"].length, 1);
});

test("a baby drawn live enters at a drawn turn, and Play entry draws another", () => {
  const frames = [0, 1].map(frame => ({dataset: {frame}, setAttribute() {}, removeAttribute() {}}));
  const control = () => ({addEventListener(type, run) { this[type] = run; }});
  const page = live => {
    const first = arrivingBaby([]), other = arrivingBaby([]), play = control();
    const entry = {...first.nodes["entry-reference-0"]};
    if (live) entry.dataset = {...entry.dataset, liveFrame: "5691"};
    const nodes = {...first.nodes, "entry-reference-0": entry, "pose-frame": control(), "pose-play": play,
                   "pose-number": {}, "room-entry-pose": first.room};
    const doc = {
      getElementById: id => nodes[id] ?? null,
      querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames :
        selector === "use[data-house-baby]" ? [first.room, other.room] : [],
      addEventListener() {},
      // The module that draws the live frames answers how far the new turn moves the model origin.
      dispatchEvent(event) { if (event.type === "babyz-baby-frame") event.detail.shift = [3, -2]; },
    };
    // Word 160 draws rand2(-32, 32) as 8, and word 0 as -32.
    first.words.push(...Array(151).fill(0), 160, 0);
    bindEntryPlayback(doc, {...first.clock, matchMedia: () => ({matches: true})});
    return {first, other, play};
  };
  const {first, other, play} = page(true);
  assert.equal(first.attributes.get("data-turn"), "8");
  assert.equal(first.attributes.get("transform"), "translate(503 398)");
  assert.deepEqual(first.words, [0]);
  // The baby's places in the other rooms draw nothing.
  assert.equal(other.attributes.has("data-turn"), false);
  play.click();
  assert.equal(first.attributes.get("data-turn"), "-32");
  assert.deepEqual(first.words, []);
  // Prepared frames exist at turn 0 only.
  const prepared = page(false);
  assert.equal(prepared.first.attributes.has("data-turn"), false);
  assert.deepEqual(prepared.first.words, [160, 0]);
});

test("Play entry starts the shown baby over from its entry, and a frame the slider chooses stays until then", () => {
  const frames = [0, 1].map(frame => ({dataset: {frame}, setAttribute() {}, removeAttribute() {}}));
  const shown = arrivingBaby([]);
  shown.attributes.delete("display");
  const control = () => ({addEventListener(type, run) { this[type] = run; }});
  const slider = control(), play = control();
  const nodes = {...shown.nodes, "pose-frame": slider, "pose-play": play, "pose-number": {}, "room-entry-pose": shown.room};
  const goals = [];
  const doc = {
    getElementById: id => nodes[id] ?? null,
    querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames : [],
    addEventListener() {},
    dispatchEvent(event) { if (event.type === "babyz-resume-after-held") goals.push(event.detail.goal); },
  };
  const tick = () => {
    assert.equal(shown.timers.length, 1);
    shown.timers.shift()();
  };
  // The entry's two frames, then the update after them, which ends goal 8 and draws the next goal: the idle goal for
  // word 804, whose action 10 the pose view does not hold.
  shown.words.push(...Array(151).fill(0));
  bindEntryPlayback(doc, shown.clock);
  shown.words.push(804);
  tick();
  tick();
  assert.deepEqual(goals, ["idle"]);
  assert.deepEqual(shown.words, []);
  assert.deepEqual(shown.timers, []);
  // The slider shows the frame it chooses and starts nothing.
  slider.valueAsNumber = 0;
  slider.input();
  assert.equal(shown.attributes.get("href"), "#entry-reference-0");
  assert.deepEqual(shown.timers, []);
  // Play entry gives the baby goal 8 again, so the update after the entry draws its next goal as at the page's start.
  play.click();
  shown.words.push(804);
  tick();
  tick();
  assert.deepEqual(goals, ["idle", "idle"]);
  assert.deepEqual(shown.words, []);
  // A room the baby is not in plays the entry and starts no baby.
  shown.attributes.set("display", "none");
  play.click();
  tick();
  tick();
  assert.deepEqual(goals, ["idle", "idle"]);
  assert.deepEqual(shown.timers, []);
});

test("the storage keeps the baby in the room the player arrives in", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage(), listeners = {};
  const on = node => Object.assign(node, {addEventListener: (type, handler) => { node[type] = handler; }});
  const nodes = {"babyz-storage": {dataset: {room: "Playroom"}}, "babyz-storage-status": {textContent: ""},
    "babyz-back-up": on({}), "babyz-restore": on({}), "babyz-restore-file": on({files: [], value: ""}),
    "babyz-saved-baby": {textContent: JSON.stringify({id, save: encodeBabySave(save)})}};
  const doc = {getElementById: name => nodes[name] ?? null, addEventListener: (type, handler) => { listeners[type] = handler; }};
  bindBabyzStorage(doc, {getStorage: () => storage, getSession: () => memoryStorage()});
  assert.equal(readKeptBaby(storage, id).room, "Playroom");
  listeners["babyz-room-enter"]({detail: {room: "Back Yard"}});
  assert.equal(readKeptBaby(storage, id).room, "Back Yard");
  assert.match(nodes["babyz-storage-status"].textContent, /is kept in this browser, in the Back Yard\.$/);
  // A meal in the new room keeps the baby there.
  listeners["babyz-care-fields"]({detail: {fullness: 60}});
  assert.equal(readKeptBaby(storage, id).room, "Back Yard");
});

test("Babyz on the Web shows the chooser return link only under /babyz/", () => {
  const hosted = housePage([], {shortcuts: true, pathname: "/babyz/"});
  assert.equal(hosted.doc.getElementById("house-web-games").hidden, false);
  const standalone = housePage([], {shortcuts: true, pathname: "/house/"});
  assert.equal(standalone.doc.getElementById("house-web-games").hidden, true);
  const localFile = housePage([], {shortcuts: true});
  assert.equal(localFile.doc.getElementById("house-web-games").hidden, true);
});

test("bindHouseTravel keeps the open Babyz hand cursor active across the house scene at rest", () => {
  const page = housePage([], {hands: true});
  const houseProps = new Map();
  const adoptedRules = [];
  class FakeSheet {
    replaceSync(css) { adoptedRules.push(css); }
  }
  const houseNode = {
    dataset: {},
    style: {
      setProperty(k, v) { houseProps.set(k, v); },
    },
  };
  const origGet = page.doc.getElementById;
  page.doc.getElementById = id => id === "babyz-house" ? houseNode : origGet(id);
  page.doc.adoptedStyleSheets = [];
  page.doc.defaultView.CSSStyleSheet = FakeSheet;
  bindHouseTravel(page.doc, {getStorage: () => page.storage, clock: {
    setTimeout() { return 1; },
    clearTimeout() {},
    MutationObserver: class { observe() {} },
  }});
  assert.equal(houseNode.dataset.houseHand, "");
  assert.equal(houseProps.size, 0);
  assert.ok(adoptedRules.some(css =>
    css.includes("#babyz-house .scene canvas#yard-rabbit") && css.includes("pointer-events:none")));
  assert.ok(adoptedRules.some(css =>
    css.includes('#babyz-house[data-house-hand]:not([data-panning]) .scene { cursor:url("https://example.invalid/house/assets/frame-1000") 2 7, auto }')));
});
