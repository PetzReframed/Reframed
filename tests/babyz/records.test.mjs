import assert from "node:assert/strict";
import test from "node:test";
import {exportBabyzBackup, restoreBabyzBackup} from "../../web/babyz/backup.mjs";
import {bindToyChest} from "../../web/babyz/chest.mjs";
import {createBabyState} from "../../web/babyz/entry-playback.mjs";
import {playmateScope} from "../../web/babyz/house-playmates.mjs";
import {memoryStorage} from "./kept-baby-fixture.mjs";
import {createHouseTimers} from "../../web/babyz/house-travel.mjs";
import {bindNurseryToy, bindToyMotion} from "../../web/babyz/intercom.mjs";
import {bindKitchenFridge} from "../../web/babyz/kitchen-fridge.mjs";
import {bindDrawOrder} from "../../web/babyz/draw-order.mjs";
import {RECORDS_KEY as LIBRARY_KEY, addRecord, removeRecord} from "../../web/babyz/record-library.mjs";
import {COLORS_KEY, TAKEN_UPDATES, bindRecords, colorTable, musicStyle, rarestColor} from "../../web/babyz/records.mjs";
import {song} from "./midi-fixture.mjs";

test("a new song takes the rarest colour, and a draw picks among equally rare ones", () => {
  assert.equal(rarestColor([], 3, 0), 0);
  // Colours 1 and 2 are equally rare: the draw picks (draw >> 2) % 2 of them.
  assert.equal(rarestColor([0], 3, 3), 1);
  assert.equal(rarestColor([0], 3, 4), 2);
  assert.equal(rarestColor([0, 1, 2, 0, 1], 3, 32767), 2);
});

test("the song table keeps each listed song's colour in its order and adds the songs it lacks", () => {
  const files = ["One.mid", "Two.mid", "Three.mid"];
  assert.deepEqual(colorTable(null, files, 3, () => 0), [[files[0], 0], [files[1], 1], [files[2], 2]]);
  assert.deepEqual(colorTable({}, files, 3, () => 0), colorTable(null, files, 3, () => 0));
  // An unlisted song, a repeated song, a colour out of range and malformed entries leave the table. The second song
  // then takes colour 0 or 2, the rarest, and the draw 4 picks 2.
  const saved = [[files[2], 1], ["Unlisted.mid", 0], [files[2], 0], [files[0], 3], [files[0], 1.5], "x", [files[0]],
                 [files[0], 1]];
  assert.deepEqual(colorTable(saved, files, 3, () => 4), [[files[2], 1], [files[0], 1], [files[1], 2]]);
});

class FakeNode {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {tagName: tag.toUpperCase(), id, dataset: {...dataset}, attributes: {...attributes}, children,
                         parent: null, listeners: {}, style: {zIndex: ""}});
    for (const child of children) child.parent = this;
  }
  get href() {
    const node = this;
    return {set baseVal(value) { node.setAttribute("href", value); }};
  }
  get firstElementChild() { return this.children[0] ?? null; }
  append(...children) {
    for (const child of children) {
      child.remove();
      child.parent = this;
      this.children.push(child);
    }
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this);
    this.parent = null;
  }
  cloneNode(deep = false) {
    const children = deep ? this.children.map(child => child.cloneNode(true)) : [];
    return Object.assign(new FakeNode(this.tagName, {dataset: this.dataset, attributes: this.attributes, children}),
                         {viewBox: this.viewBox, getScreenCTM: this.getScreenCTM, createSVGPoint: this.createSVGPoint});
  }
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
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
    return selector.split(",").some(part => {
      const data = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(part.trim());
      if (data) {
        const key = data[1].replace(/-(\w)/g, (_, letter) => letter.toUpperCase());
        return key in this.dataset && (data[2] === undefined || this.dataset[key] === data[2]);
      }
      if (part.trim().startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(part.trim().slice(1));
      return this.tagName === part.trim().toUpperCase();
    });
  }
  querySelectorAll(selector) {
    if (selector === ":scope > svg") return this.children.filter(node => node.matches("svg"));
    return this.descendants().filter(node => node.matches(selector));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node; node = node.parent) if (node.matches(selector)) return node;
    return null;
  }
  setPointerCapture(pointerId) { this.captured = pointerId; }
  hasPointerCapture(pointerId) { return this.captured === pointerId; }
  releasePointerCapture() { this.captured = null; }
}

const withLabel = () => [new FakeNode("title"), new FakeNode("use")];

// The open refrigerator has two slots. A third is behind the left door, accessible in the wider layout only.
function cabinetFixture(svg, occupied) {
  const shelves = new FakeNode("g", {dataset: {fridgeShown: "open"}});
  if (occupied) shelves.append(new FakeNode("g", {dataset: {stored: "sponge", slot: "1", caseable: "sponge"}}));
  const models = ["player", "0", "1", "2"].map(kind => new FakeNode("g", {
    dataset: {shelfKind: "record-" + kind, places: kind === "player" ? "[[1,20,30],[1,90,30],[2,210,40]]" :
      "[[0,30,40],[0,110,40],[0,230,40]]"},
    children: [0, 1, 2].map(frame => new FakeNode("image", {dataset: {awayFrame: String(frame)}})),
  }));
  const fridge = svg.cloneNode(false);
  fridge.id = "kitchen-fridge";
  Object.assign(fridge.dataset, {
    container: "20,20,200,110", slots: "25,25,95,100;105,25,195,100", open: "true",
    leftContainer: "218,20,290,120", leftSlots: "220,25,290,100", leftOpen: String(svg.viewBox.baseVal.width > 950),
  });
  fridge.append(new FakeNode("defs", {children: models}), shelves, new FakeNode("g", {dataset: {leftShown: "open"}}));
  return fridge;
}

// An authored Family Room: three songs, a cabinet (200, 0)-(380, 100) of two columns and two rows of slots, a player
// (40, 150)-(120, 210) and a floor at y 250. A record's frames lie around its hold magic (300, 300): grabbed (0),
// dropped (1, 2), resting (3), and on the player resting (4) and Play (5, 6), with the offset that puts each there.
function familyRoom({stored = null, storage = null, random = 0, firstNeedle = 11, firstSpin = 5, grip = 1,
                     AudioContext, waitForAudio = false, buttons = false, mask = null, search = false,
                     house = false, kitchen = false, lateFridge = false, occupiedShelf = false, narrow = false,
                     memory = new Map(), travel = false, occupied = [], lateChest = false, furnished = false} = {}) {
  const files = ["One.mid", "Two.mid", "Three.mid"];
  const songs = files.map(file => ({file, banner: `Song: "${file.slice(0, -4)}"`}));
  const data = {
    rects: {0: [290, 294, 20, 12], 1: [290, 295, 20, 10], 2: [290, 296, 20, 10], 3: [290, 296, 20, 8],
            4: [289, 296, 22, 8], 5: [289, 296, 22, 8], 6: [289, 296, 22, 8]},
    groups: {grabbed: [0], dropped: [1, 2], resting: [3]},
    onPlayer: {resting: [[4, -245, -137]], play: [[firstSpin, -245, -137], [6, -245, -137]]},
    body: {rects: {0: [260, 280, 80, 60], 1: [260, 300, 80, 40], 2: [260, 300, 80, 40], 3: [260, 290, 80, 50]},
           groups: {resting: [0], grabbed: [grip], dropped: [2, 3]}, holdMagic: [300, 310]},
    needle: {resting: [[10, 30, -20]], playing: [[firstNeedle, 31, -20], [12, 32, -20]],
             grabbed: [[13, 33, -20]], dropped: [[14, 34, -20], [15, 35, -20]]},
    cabinet: [200, 0, 380, 100],
    ...(mask ? {mask} : {}),
    slots: [[210, 10, 240, 40], [250, 10, 280, 40], [210, 50, 240, 90], [250, 50, 280, 90]],
    columns: 2, scroll: 0, player: [40, 150, 120, 210], holdMagic: [300, 300], colors: 3, songs};
  const slots = data.slots.map((_, slot) =>
    new FakeNode("g", {dataset: {slot: String(slot)}, attributes: {display: "none"}, children: withLabel()}));
  const records = files.map((file, index) => new FakeNode("g", {
    dataset: {record: String(index), audio: `data:audio/flac;base64,${Buffer.from(file).toString("base64")}`},
    attributes: {display: "none", transform: "translate(0 0)"}, children: withLabel()}));
  const player = new FakeNode("g", {id: "record-player", dataset: {recordPlayer: "", drawRect: data.player.join(",")},
                                    attributes: {transform: "translate(-220 -130)"},
                                    children: [new FakeNode("use", {attributes: {href: "#record-player-0"}})]});
  const needle = new FakeNode("g", {dataset: {needle: ""}, attributes: {transform: "translate(30 -20)"},
                                    children: [new FakeNode("use", {attributes: {href: "#record-needle-10"}})]});
  const svg = new FakeNode("svg", {id: "family-room-records", children: [
    new FakeNode("g", {dataset: {cabinetRecords: ""}, children: slots}), player,
    new FakeNode("g", {dataset: {records: ""}, children: records}), needle]});
  svg.viewBox = {baseVal: {width: kitchen && !narrow ? 1024 : 400, height: 300}};
  svg.getScreenCTM = () => ({inverse: () => ({})});
  svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  if (buttons) svg.append(new FakeNode("g", {dataset: {closetButton: "up", hit: "340,10,370,40"}}),
                          new FakeNode("g", {dataset: {closetButton: "down", hit: "340,50,370,90"}}));
  const floors = new FakeNode("use", {dataset: {roomFloors: "250,250,250,250", floorCell: "100"}});
  const carried = new FakeNode("svg", {attributes: {class: "movable-toy"}});
  let searchControls = null;
  const searchNodes = [];
  if (search) {
    const input = Object.assign(new FakeNode("input"), {value: "", blur() { this.blurred = true; }});
    const clearBtn = new FakeNode("button", {dataset: {closetSearchClear: ""}});
    const bar = new FakeNode("search", {id: "family-room-records-search",
                                        dataset: {closetSearch: "family-room-records"}, children: [input, clearBtn]});
    const empty = Object.assign(new FakeNode("output", {dataset: {closetSearchEmpty: "family-room-records-search"}}),
                                {hidden: true});
    searchControls = {bar, input, clearBtn, empty};
    searchNodes.push(bar, empty);
  }
  const scene = new FakeNode("div", {attributes: {class: "scene"}, children: [floors, svg, ...searchNodes, carried]});
  const source = Object.assign(new FakeNode("script", {id: "family-room-record-data"}),
                               {textContent: JSON.stringify(data)});
  const observers = [];
  const section = new FakeNode("section", {children: [scene]});
  section.matches = selector => selector === "section.house-room" || (selector === "[hidden]" && section.hidden);
  const storagePanel = new FakeNode("section", {id: "babyz-storage"});
  const doc = new FakeNode("document", {children: [house ? section : scene, source, storagePanel]});
  // A second room and an open, two-slot Frog use the house chest's own take, restore and drop handlers.
  const other = new FakeNode("div", {dataset: {room: kitchen ? "Kitchen" : "Nursery"}, attributes: {class: "scene"},
                                     children: [floors.cloneNode()]});
  const fridge = kitchen && cabinetFixture(svg, occupiedShelf);
  if (fridge) other.append(fridge);
  if (furnished && kitchen) {
    other.dataset.chairTray = "20,150,185,220";
    other.append(...Array.from({length: 12}, () => new FakeNode("image", {dataset: {chairFrame: ""}})));
    if (!narrow) {
      other.dataset.secondChairTray = "195,150,350,220";
      other.append(new FakeNode("g", {id: "second-chair"}));
    }
  } else if (furnished) {
    other.dataset.cribDrop = "50,30,250,220";
    const front = new FakeNode("img");
    front.matches = selector => selector === "img[data-crib-front]";
    other.append(front);
  }
  const nursery = new FakeNode("section", {children: [other]});
  nursery.matches = selector => selector === "section.house-room" || (selector === "[hidden]" && nursery.hidden);
  nursery.hidden = true;
  let here = scene, chest, items;
  if (travel) {
    scene.dataset.room = "Family Room";
    doc.createElementNS = (_, tag) => new FakeNode(tag);
    doc.append(nursery);
    items = new FakeNode("g", {dataset: {chestItems: ""}});
    const frog = new FakeNode("g", {dataset: {chest: "Frog", rect: "300,120,400,195", openRect: "0,0,100,75",
                              slots: "[[20,50],[70,50]]", sounds: "{}"}, children: [items]});
    chest = new FakeNode("svg", {id: "babyz-chest", attributes: {viewBox: "0 0 400 300"}, children: [frog]});
    chest.getScreenCTM = svg.getScreenCTM;
    chest.createSVGPoint = svg.createSVGPoint;
    scene.append(chest);
    memory.set("babyz:toy-chest", JSON.stringify({name: "Frog", x: 300, y: 120, open: true}));
    for (const kind of ["player", "0", "1", "2"]) {
      const image = new FakeNode("image", {attributes: {width: "21", height: "49", x: "0", y: "0", href: kind}});
      svg.append(new FakeNode("g", {id: "chest-picture-record-" + kind, children: [image]}));
    }
  }
  doc.getElementById = id => doc.descendants().find(node => node.id === id) ?? null;
  const pending = new Set(), audios = [], saves = [], events = [], pushes = [], sprites = [];
  const handEvents = [];
  class Audio extends EventTarget {
    constructor(src) { super(); Object.assign(this, {src, paused: true, ended: false}); audios.push(this); }
    play() {
      this.paused = false;
      this.dispatchEvent(new Event("play"));
      return new Promise((resolve, reject) => {
        this.fail = reject;
        this.begin = () => { this.dispatchEvent(new Event("playing")); resolve(); };
        if (!waitForAudio) this.begin();
      });
    }
    pause() { this.paused = true; }
  }
  if (stored !== null) memory.set(COLORS_KEY, JSON.stringify(stored));
  const clock = {
    Audio, AudioContext, Math: {random: () => random},
    addEventListener: (type, fn) => doc.addEventListener(type, fn),
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) {
        assert.ok(target === section || target === nursery);
        assert.deepEqual(options, {attributes: true, attributeFilter: ["hidden"]});
        observers.push(this.callback);
      }
    },
    localStorage: storage ?? {getItem: key => memory.get(key) ?? null,
                              setItem(key, value) { saves.push(value); memory.set(key, value); }},
    setTimeout(callback, delay) {
      assert.ok(delay === 30 || (AudioContext && (delay === 5000 || delay === 50)));
      const timer = {callback, delay};
      pending.add(timer);
      return timer;
    },
    clearTimeout(timer) { pending.delete(timer); },
  };
  for (const type of ["pickup", "drop", "scratch", "cabinet"]) {
    doc.addEventListener(`babyz-record-${type}`, () => events.push(type));
  }
  doc.addEventListener("babyz-event-to-all", event => {
    if (event.detail.fromHand) return handEvents.push([event.detail.event, event.detail.toy.id]);
    pushes.push([event.detail.event, event.detail.at]);
    sprites.push(event.detail.sprite);
  });
  doc.addEventListener("babyz-audio", ({detail}) => {
    assert.equal(detail.audio.paused, true);
    detail.audio.group = detail.group;
    if (!(detail.audio instanceof Audio)) audios.push(detail.audio);
  });
  const rooms = house && createHouseTimers(clock);
  if (rooms) {
    scene.babyzTimers = rooms.forScene(scene);
    if (travel) other.babyzTimers = rooms.forScene(other);
    rooms.enter(scene);
  }
  if (travel && !lateChest) {
    bindToyChest(doc, clock);
    for (const slot of occupied) {
      const frame = new FakeNode("image", {attributes: {width: 30, height: 30, x: 0, y: 0, href: "ball"}});
      const detail = {slot, toy: carried, frame, accepted: false};
      doc.dispatchEvent(new CustomEvent("babyz-chest-restore", {detail}));
      assert.ok(detail.accepted);
    }
  }
  if (fridge && !lateFridge) bindKitchenFridge(doc, clock);
  bindRecords(doc, clock);
  if (fridge && lateFridge) bindKitchenFridge(doc, clock);
  if (travel && lateChest) bindToyChest(doc, clock);
  // The page's module of the movable toys runs the fall that a record asks for with babyz-toy-motion.
  bindToyMotion(doc, clock);
  const pointer = (type, [clientX, clientY], timeStamp, {button = 0, target = here, ...input} = {}) => {
    const event = {type, clientX, clientY, timeStamp, button, target, pointerId: 1, isPrimary: true, bubbles: true, ...input,
                   prevented: false, preventDefault() { event.prevented = true; },
                   stopPropagation() { event.stopped = true; }};
    target.dispatchEvent(event);
    return event;
  };
  return {
    doc, files, songs, slots, records, player, needle, scene, carried, audios, memory, saves, events, pushes, sprites,
    handEvents, other, searchControls,
    dropClock(point) {
      const frames = [["HangingA", 41, 63, 71], ["GrabbedA", 41, 63, 101], ["MountedA", 41, 63, 101],
                      ["DroppedA", 59, 69, 80], ["RestingA", 59, 69, 80]].map(([name, y, width, height], i) =>
        new FakeNode("image", {dataset: {toyFrame: name}, attributes: {"data-toy-frame": name, x: 97, y, width,
          height, ...(i ? {display: "none"} : {})}}));
      const toy = new FakeNode("g", {id: "cuckoo-clock", dataset: {toyKind: "cuckoo-clock", room: here.dataset.room},
                                     attributes: {transform: "translate(0 0)"}, children: frames});
      const view = svg.cloneNode(false);
      view.setAttribute("class", "movable-toy");
      view.append(toy);
      here.append(view);
      toy.ownerSVGElement = view;
      toy.ownerDocument = doc;
      bindNurseryToy(toy, clock);
      pointer("pointerdown", [128, 90], 700, {target: toy});
      pointer("pointermove", point, 730, {target: toy});
      pointer("pointerup", point, 760, {target: toy});
      return frames.find(frame => frame.getAttribute("display") !== "none").dataset.toyFrame;
    },
    pillow(kind, x, y, level = 1) {
      const frames = ["RestingA", "GrabbedA", "DroppedA", "UsedA"].map((name, index) => new FakeNode("image", {
        dataset: {toyFrame: name}, attributes: {"data-toy-frame": name, x: 0, y: 0, width: 60, height: 40,
                                                ...(index ? {display: "none"} : {})},
      }));
      const toy = new FakeNode("g", {id: kind, dataset: {toyKind: kind, room: here.dataset.room ?? "Family Room"},
                                     attributes: {transform: `translate(${x} ${y})`}, children: frames});
      const view = svg.cloneNode(false);
      view.style.zIndex = String(level);
      view.append(toy);
      here.append(view);
      toy.ownerSVGElement = view;
      toy.ownerDocument = doc;
      toy.addEventListener("babyz-" + kind + "-drop", () => events.push(kind));
      bindNurseryToy(toy, clock);
      return () => frames.find(frame => frame.getAttribute("display") !== "none").dataset.toyFrame;
    },
    swat: (offered = false, toy = player) => doc.dispatchEvent(new CustomEvent("babyz-toy-swat", {
      detail: {toy: toy.id, dx: 23, dy: 3, use: true, offered}})),
    visit(target) {
      here = target;
      section.hidden = here !== scene;
      nursery.hidden = here !== other;
      rooms.enter(here);
      here.append(chest);
      for (const callback of observers) callback();
    },
    chestItems: () => items.children.map(group => group.firstElementChild.getAttribute("href")),
    shelfItems: () => fridge.querySelectorAll("[data-stored]").map(item => [item.dataset.stored, item.dataset.slot]),
    unpack(index, time) {
      const group = items.children.find(child => Number(child.getAttribute("data-slot")) === index);
      pointer("pointerdown", [320 + 50 * index, 160], time, {target: group});
    },
    press: (point, time) => pointer("pointerdown", point, time),
    pressOn: (target, point) => pointer("pointerdown", point, 0, {target}),
    rightPress: (point, time = 0) => pointer("pointerdown", point, time, {button: 2}),
    rightTap: point => pointer("pointerdown", point, 0, {pointerType: "touch", babyzRightTap: true}),
    move: (point, time) => pointer("pointermove", point, time),
    release: (point, time) => pointer("pointerup", point, time),
    cancel: time => pointer("pointercancel", [0, 0], time),
    contextMenu: point => pointer("contextmenu", point, 0),
    // Each update runs the timers that were due, unless one before it cleared them.
    update(count = 1) {
      for (let step = 0; step < count; step++) {
        for (const timer of [...pending]) if (timer.delay === 30 && pending.delete(timer)) timer.callback();
      }
    },
    hide(hidden) {
      section.hidden = hidden;
      rooms.enter(hidden ? {} : scene);
      for (const callback of observers) callback();
    },
    pagehide(restored = false) {
      if (restored) storagePanel.dataset.roomsRestored = "true";
      doc.dispatchEvent(new Event("pagehide"));
    },
    pending: () => pending.size,
    href: node => node.querySelector("use").getAttribute("href"),
    shown: node => node.getAttribute("display") === null,
    title: node => node.querySelector("title").textContent,
  };
}

test("the cabinet shows a record of each song in the colour that the stored table keeps", () => {
  const room = familyRoom();
  // Without a stored table the songs take the rarest colours in turn, and the table is stored.
  assert.deepEqual(JSON.parse(room.memory.get(COLORS_KEY)), room.files.map((file, color) => [file, color]));
  assert.deepEqual(room.slots.map(room.href), ["#record-away-0", "#record-away-1", "#record-away-2", null]);
  assert.deepEqual(room.slots.map(room.shown), [true, true, true, false]);
  assert.deepEqual(room.slots.map(room.title), [...room.songs.map(song => song.banner), ""]);
  // A stored table keeps its order and colours, and a song it lacks takes the rarest colour.
  const stored = [[room.files[2], 1], [room.files[0], 1]];
  const kept = familyRoom({stored});
  assert.deepEqual(kept.slots.map(kept.href), ["#record-away-1", "#record-away-1", "#record-away-0", null]);
  assert.deepEqual(kept.slots.map(kept.title), [room.songs[2].banner, room.songs[0].banner, room.songs[1].banner, ""]);
  assert.deepEqual(JSON.parse(kept.memory.get(COLORS_KEY)), [...stored, [room.files[1], 0]]);
  // An unchanged table is not written again, and blocked storage only gives the visit new colours.
  assert.deepEqual(familyRoom({stored: JSON.parse(kept.memory.get(COLORS_KEY))}).saves, []);
  const blocked = () => { throw new Error("blocked"); };
  const unkept = familyRoom({storage: {getItem: blocked, setItem: blocked}});
  assert.deepEqual(unkept.slots.map(unkept.href), room.slots.map(room.href));
});

test("the house names available record slots until the pointer leaves or the room changes", () => {
  const storage = memoryStorage(), room = familyRoom({house: true, storage}), labels = [];
  room.doc.addEventListener("babyz-record-label", event => labels.push(event.detail));
  const [first, second, third] = room.songs.map(song => song.banner);
  room.move([250, 50]); // Empty fourth slot.
  room.move([209, 10]);
  room.move([210, 10]);
  room.move([239, 39]);
  room.move([240, 39]);
  room.move([250, 10]);
  room.move([250, 40]);
  assert.deepEqual(labels.splice(0), [first, "", second, ""]);
  // Changing the catalogue scrolls to the middle row under the same pointer.
  room.move([220, 20]);
  addRecord(storage, "Harp & Drum.midi", song());
  addRecord(storage, "Finale.mid", song(72));
  room.doc.dispatchEvent(new Event("babyz-records-changed"));
  assert.deepEqual(labels.splice(0), [first, third]);
  room.scene.dispatchEvent({type: "pointerleave", isPrimary: true});
  room.move([260, 20]);
  room.doc.dispatchEvent(new Event("babyz-house-visit"));
  assert.deepEqual(labels, ["", 'Song: "Harp & Drum"', ""]);
});

test("a grabbed record keeps its song name, a floor disc and a mounted disc do not", () => {
  const room = familyRoom({house: true}), labels = [];
  room.doc.addEventListener("babyz-record-label", event => labels.push(event.detail));
  const text = room.songs[1].banner;
  room.press([260, 20], 1000);
  room.move([220, 20], 1030); // Over another slot with the disc still held.
  room.move([150, 100], 1060);
  assert.deepEqual(labels.splice(0), [text]);
  room.release([150, 100], 1090);
  room.move([260, 20], 1120); // Refill countdown.
  room.update(TAKEN_UPDATES);
  room.move([260, 20], 2000); // The same disc is still out in this room.
  room.move([150, 265], 2100);
  assert.deepEqual(labels.splice(0), [""]);
  room.press([150, 265], 2200);
  room.move([55, 163], 2230);
  room.release([55, 163], 2260);
  room.move([55, 163], 2290);
  room.move([260, 20], 2320);
  assert.deepEqual(labels.splice(0), [text, ""]);
  room.press([55, 163], 2350);
  room.cancel(2380);
  assert.deepEqual(labels, [text, ""]);
});

test("only successful grabs post the selected song or the player's own tip", () => {
  const room = familyRoom(), tips = [];
  const tip = {text: "Put a record on the turntable.", chance: 1, ticks: 70};
  room.player.dataset.banner = JSON.stringify(tip);
  room.records[1].dataset.banner = JSON.stringify({...tip, text: "Record"});
  room.doc.addEventListener("babyz-banner", event => tips.push(event.detail));
  room.press([260, 20], 1000);
  room.press([100, 200], 1100);
  assert.deepEqual(tips, [{...tip, text: room.songs[1].banner}]);
  room.release([55, 163], 1200);
  room.press([100, 200], 1300);
  assert.deepEqual(tips, [{...tip, text: room.songs[1].banner}, tip]);
});

test("a press on a slot puts its record in the hand, and the slot stays empty while the record is out", () => {
  const room = familyRoom();
  // Slot 1, (250, 10)-(280, 40), shows the second song's record. The hand holds the record's point (300, 300).
  room.press([260, 20], 1000);
  const record = room.records[1];
  assert.deepEqual([room.shown(record), room.href(record), record.getAttribute("transform")],
                   [true, "#record-1-0", "translate(-40 -280)"]);
  assert.deepEqual([record.dataset.held, room.scene.dataset.heldToy, room.scene.captured], ["true", record.id, 1]);
  assert.deepEqual([room.shown(room.slots[1]), room.title(record)], [false, ""]);
  assert.deepEqual(room.events, ["pickup"]);
  // Released gently away from the player and the cabinet, it plays DroppedS, rests and names its song, and it falls
  // from where the hand let it go.
  room.move([150, 100], 1100);
  room.release([150, 100], 1200);
  assert.equal(record.getAttribute("transform"), "translate(-150 -200)");
  assert.deepEqual([record.dataset.held, room.scene.dataset.heldToy], [undefined, undefined]);
  assert.equal(room.title(record), room.songs[1].banner);
  assert.deepEqual(room.events, ["pickup", "drop"]);
  assert.equal(room.href(record), "#record-1-1");
  room.update();
  assert.equal(room.href(record), "#record-1-2");
  room.update();
  assert.equal(room.href(record), "#record-1-3");
  // The slot's count, 14 at the press, falls by one each update, and the update that finds it at 1 plays the case
  // sound. The slot stays empty while its record is out.
  room.update(TAKEN_UPDATES - 3);
  assert.deepEqual(room.events, ["pickup", "drop"]);
  // By then it lies on the floor, its resting bottom, 304, at y 251, drawn 18 lower for the seven updates that brought
  // it forward.
  assert.equal(record.getAttribute("transform"), "translate(-150 -35)");
  room.update();
  assert.deepEqual(room.events, ["pickup", "drop", "cabinet"]);
  assert.equal(room.pending(), 0);
  assert.equal(room.shown(room.slots[1]), false);
  // Taken from the floor and released gently with its draw point over the cabinet, it goes back into its slot.
  room.press([150, 265], 3000);
  assert.equal(room.href(record), "#record-1-0");
  room.move([260, 50], 3100);
  room.release([260, 50], 3200);
  assert.deepEqual([room.shown(record), room.shown(room.slots[1]), room.title(room.slots[1])],
                   [false, true, room.songs[1].banner]);
  assert.deepEqual(room.events, ["pickup", "drop", "cabinet", "pickup", "drop"]);
  assert.equal(room.pending(), 0);
});

test("a reload keeps loose records and a silent turntable by song even if the cabinet order changes", () => {
  const room = familyRoom();
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  room.press([260, 20], 2000);
  room.move([150, 100], 2100);
  room.release([150, 100], 2200);
  room.update(30);
  const where = room.records[1].getAttribute("transform");
  const stored = JSON.parse(room.memory.get(COLORS_KEY)).reverse();
  const again = familyRoom({memory: room.memory, stored, house: true});
  assert.deepEqual(again.slots.map(again.shown), [true, false, false, false]);
  assert.deepEqual(again.records.map(again.shown), [true, true, false]);
  assert.equal(again.records[1].getAttribute("transform"), where);
  assert.equal(again.href(again.records[1]), "#record-1-3");
  assert.equal(again.title(again.records[1]), again.songs[1].banner);
  assert.equal(again.href(again.records[0]), "#record-0-4");
  assert.equal(again.records[0].getAttribute("transform"), "translate(-245 -137)");
  again.update();
  assert.equal(again.href(again.records[0]), "#record-0-5");
  again.hide(true);
  again.update(3);
  assert.equal(again.pending(), 0);
  again.hide(false);
  again.update();
  assert.equal(again.href(again.records[0]), "#record-0-6");
  assert.equal(again.href(again.needle), "#record-needle-10");
  assert.deepEqual([again.audios, again.events, again.pushes, again.saves], [[], [], [], []]);

  again.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail: {count: 0}}));
  const cleaned = familyRoom({memory: room.memory});
  assert.deepEqual(cleaned.records.map(cleaned.shown), [true, false, false]);
  cleaned.press([55, 163], 2500);
  cleaned.cancel(2510);
  assert.deepEqual(cleaned.audios, []);
  cleaned.rightPress([100, 200]);
  assert.deepEqual(cleaned.events, ["pickup", "scratch"]);
  assert.equal(cleaned.audios[0].src, cleaned.records[0].dataset.audio);
  cleaned.press([55, 163], 3000);
  cleaned.move([260, 50], 3100);
  cleaned.release([260, 50], 3200);
  const putBack = familyRoom({memory: room.memory});
  assert.deepEqual(putBack.slots.map(putBack.shown), [true, true, true, false]);
  assert.deepEqual(putBack.records.map(putBack.shown), [false, false, false]);
});

test("a gentle release on the floor is saved even when the record has no distance to fall", () => {
  const room = familyRoom();
  room.press([220, 20], 1000);
  room.move([150, 270], 1100);
  room.release([150, 270], 1200);
  room.update(10);
  const again = familyRoom({memory: room.memory});
  assert.equal(again.shown(again.records[0]), true);
  assert.equal(again.records[0].getAttribute("transform"), room.records[0].getAttribute("transform"));
});

test("closing settles a falling record unless Restore has already replaced the room", () => {
  for (const restored of [false, true]) {
    const room = familyRoom({house: true});
    room.press([260, 20], 1000);
    room.move([150, 100], 1100);
    room.release([150, 100], 1200);
    room.hide(true);
    room.pagehide(restored);
    const again = familyRoom({memory: room.memory});
    assert.equal(again.shown(again.records[1]), !restored);
    if (!restored) assert.equal(again.records[1].getAttribute("transform"), room.records[1].getAttribute("transform"));
  }
});

test("legacy record positions reject duplicate songs, missing songs and bad coordinates", () => {
  const key = "babyz:Family Room:records";
  const [one, two, three] = familyRoom().files;
  const floor = [null, [one, -1, -1], [two, -150, -35], [two, 0, 0], [three, null, -35], ["Missing.mid", 0, 0]];
  const room = familyRoom({memory: new Map([[key, JSON.stringify({player: one, floor})]])});
  assert.deepEqual(room.records.map(room.shown), [true, true, false]);
  assert.equal(room.records[0].getAttribute("transform"), "translate(-245 -137)");
  assert.equal(room.records[1].getAttribute("transform"), "translate(-150 -35)");
  for (const saved of ["{", "null", JSON.stringify({player: "Missing.mid", floor: [[one, 1.5, 2]]})]) {
    const again = familyRoom({memory: new Map([[key, saved]])});
    assert.deepEqual(again.slots.map(again.shown), [true, true, true, false]);
  }
});

test("Clean Up Toyz returns a falling record and leaves the song and turntable running", () => {
  const room = familyRoom();
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  room.press([260, 20], 2000);
  room.move([150, 100], 2100);
  room.release([150, 100], 2200);
  const loose = room.records[1], before = loose.getAttribute("transform");
  const detail = {scene: room.scene, count: 0};
  room.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  room.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.deepEqual(room.records.map(room.shown), [true, false, false]);
  room.update(TAKEN_UPDATES);
  assert.equal(loose.getAttribute("transform"), before);
  assert.deepEqual(room.slots.map(room.shown), [false, true, true, false]);
  assert.equal(room.title(room.slots[1]), room.songs[1].banner);
  assert.equal(room.audios[0].paused, false);
  assert.equal(room.href(room.records[0]), "#record-0-6");
  room.press([260, 20], 3000);
  assert.equal(loose.dataset.held, "true");
});

test("invalid needle frames leave the last local symbol in place until the next frame", () => {
  for (const firstNeedle of ["11", "invalid", null, -1, 1.5]) {
    const room = familyRoom({firstNeedle});
    room.press([220, 20], 1000);
    room.move([55, 163], 1100);
    room.release([55, 163], 1200);
    assert.equal(room.href(room.needle), "#record-needle-10");
    room.update();
    assert.equal(room.href(room.needle), "#record-needle-12");
  }
});

test("a player or record keeps the last prepared frame when a frame number is invalid", () => {
  for (const invalid of ["1", "other", null, 1.5, -1, 1000]) {
    const room = familyRoom({firstSpin: invalid, grip: invalid});
    room.press([220, 20], 1000);
    room.move([55, 163], 1100);
    room.release([55, 163], 1200);
    room.update();
    assert.equal(room.href(room.records[0]), "#record-0-4");
    room.update();
    assert.equal(room.href(room.records[0]), "#record-0-6");
    room.press([100, 200], 1300);
    assert.equal(room.player.dataset.held, "true");
    assert.equal(room.href(room.player), "#record-player-0");
  }
});

test("a record released gently on the player plays its song, and a press on the record takes it off", () => {
  const room = familyRoom();
  const record = room.records[0];
  // Released at (55, 163), the record's draw point lies on the player.
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  assert.deepEqual(room.events, ["pickup", "scratch"]);
  assert.deepEqual(room.audios.map(audio => [audio.src, audio.paused, audio.group]), [[record.dataset.audio, false, "music"]]);
  // The record rests on the player for an update, then spins through Play, and the needle plays.
  assert.deepEqual([room.href(record), record.getAttribute("transform"), room.title(record)],
                   ["#record-0-4", "translate(-245 -137)", ""]);
  assert.deepEqual([room.href(room.needle), room.needle.getAttribute("transform")],
                   ["#record-needle-11", "translate(31 -20)"]);
  room.update();
  assert.deepEqual([room.href(record), room.href(room.needle)], ["#record-0-5", "#record-needle-12"]);
  room.update();
  assert.deepEqual([room.href(record), room.href(room.needle)], ["#record-0-6", "#record-needle-11"]);
  room.update();
  assert.deepEqual([room.href(record), room.href(room.needle)], ["#record-0-5", "#record-needle-12"]);
  // Once the song has ended the needle keeps the last frame of Playing, and the record spins on: the slot's count
  // and the record are the timers left.
  Object.assign(room.audios[0], {ended: true, paused: true});
  room.update(4);
  assert.deepEqual([room.href(record), room.href(room.needle), room.pending()],
                   ["#record-0-5", "#record-needle-12", 2]);
  // A right press on the player plays the song again from its start, and another one while it plays does nothing.
  room.rightTap([100, 200]);
  room.rightPress([100, 200]);
  assert.deepEqual(room.audios.map(audio => audio.paused), [true, false]);
  assert.equal(room.href(room.needle), "#record-needle-11");
  // A press on the record takes it off: the song stops and the needle rests.
  room.press([55, 163], 5000);
  assert.deepEqual(room.audios.map(audio => audio.paused), [true, true]);
  assert.deepEqual([room.href(room.needle), room.needle.getAttribute("transform")],
                   ["#record-needle-10", "translate(30 -20)"]);
  assert.deepEqual([room.href(record), record.dataset.held], ["#record-0-0", "true"]);
  room.move([150, 100], 5100);
  room.release([150, 100], 5200);
  assert.deepEqual(room.events, ["pickup", "scratch", "scratch", "pickup", "drop"]);
  // With no record on it, a right press on the player does nothing, and its context menu stays closed.
  room.rightPress([100, 200]);
  assert.equal(room.audios.length, 2);
  assert.deepEqual([room.contextMenu([100, 200]).prevented, room.contextMenu([130, 200]).prevented], [true, false]);
});

test("the player moves by its own grip, drops with its silent needle and takes records only at its new place", () => {
  const room = familyRoom(), {player, needle} = room;
  room.pressOn(player, [100, 200]);
  assert.equal(player.dataset.held, "true");
  assert.deepEqual([room.href(player), room.href(needle)], ["#record-player-1", "#record-needle-13"]);
  room.move([290, 230], 100);
  assert.equal(player.getAttribute("transform"), "translate(-10 -80)");
  assert.equal(player.dataset.drawRect, "250,220,330,260");
  assert.equal(needle.getAttribute("transform"), "translate(243 40)");
  room.release([290, 230], 200);
  assert.deepEqual([player.dataset.held, room.scene.dataset.heldToy], [undefined, undefined]);
  assert.deepEqual(room.events, ["pickup", "drop"]);
  assert.deepEqual([room.href(player), room.href(needle)], ["#record-player-2", "#record-needle-14"]);
  room.update();
  assert.deepEqual([room.href(player), room.href(needle)], ["#record-player-3", "#record-needle-15"]);
  room.update();
  assert.deepEqual([room.href(player), room.href(needle)], ["#record-player-0", "#record-needle-10"]);
  assert.equal(player.dataset.drawRect, "250,200,330,260");
  assert.equal(needle.getAttribute("transform"), "translate(240 30)");
  assert.equal(room.memory.has("babyz:Family Room:records"), false);
  assert.deepEqual([room.contextMenu([100, 200]).prevented, room.contextMenu([300, 240]).prevented], [false, true]);
  room.press([220, 20], 300);
  room.move([55, 163], 400);
  room.release([55, 163], 500);
  assert.equal(room.audios.length, 0);
  room.press([260, 20], 600);
  room.move([260, 205], 700);
  room.release([260, 205], 800);
  assert.equal(room.audios[0].src, room.records[1].dataset.audio);
  assert.deepEqual(room.pushes, [[17, [290, 230]]]);
});

test("a pickup and room release tell the baby which music toy moved and how fast", () => {
  const room = familyRoom(), {player, records: [disc]} = room;
  room.press([220, 20], 100);
  room.move([150, 270], 200);
  room.release([150, 270], 300);
  room.update(10);
  room.press([150, 270], 400);
  room.move([180, 270], 500);
  room.release([180, 270], 500);
  room.press([100, 200], 600);
  room.move([129, 200], 700);
  room.release([129, 200], 700);
  assert.deepEqual(room.handEvents, [[2, disc.id], [3, disc.id], [2, disc.id], [5, disc.id],
                                     [2, player.id], [3, player.id]]);
  assert.deepEqual(room.pushes, []);
});

test("cancelling or mounting the disc sends no floor release to the baby", () => {
  const room = familyRoom(), {records: [first, second]} = room;
  room.press([220, 20], 100);
  room.cancel(200);
  room.press([260, 20], 300);
  room.move([55, 163], 400);
  room.release([55, 163], 500);
  assert.deepEqual(room.handEvents, [[2, first.id], [2, second.id]]);
  assert.deepEqual(room.pushes, [[17, [80, 180]]]);
});

test("a baby can bat an offered player from the hand but a passing nudge cannot take it", () => {
  const room = familyRoom({house: true});
  room.press([100, 200], 1000);
  room.move([290, 190], 1100);
  room.swat();
  assert.equal(room.scene.dataset.heldToy, room.player.id);
  room.swat(true);
  assert.equal(room.scene.dataset.heldToy, undefined);
  assert.equal(room.player.dataset.held, undefined);
  const release = room.player.dataset.drawRect;
  room.move([120, 160], 1200);
  room.release([120, 160], 1300);
  assert.equal(room.player.dataset.drawRect, release);
  assert.deepEqual(room.handEvents, [[2, room.player.id]]);
  room.update(40);
  assert.ok(Number(room.player.dataset.drawRect.split(",")[0]) > 250);
});

test("a swat of a loose record leaves it in the hand and can move just one copy on the floor", () => {
  const [song] = familyRoom().files;
  const memory = new Map([[RECORDS_KEY, JSON.stringify({player: null, floor: [[song, -150, -35, "Nursery"]]})]]);
  const room = familyRoom({house: true, travel: true, memory});
  // A room with floor materials lets the disc slide after a swat.
  room.scene.querySelector("[data-room-floors]").dataset.roomMaterials = "dddd,dddd,dddd,dddd";
  room.press([220, 20], 100);
  const copy = room.scene.querySelector('[data-record="0"]'), first = room.records[0];
  assert.notEqual(first.id, copy.id);
  assert.deepEqual([first.concept, copy.concept, copy.dataset.toySize], [104, 104, "100"]);
  const grip = copy.babyzGrip;
  room.swat(true, copy);
  assert.equal(grip.held, true);
  assert.equal(room.scene.dataset.heldToy, copy.id);
  room.move([150, 270], 200);
  room.release([150, 270], 300);
  assert.equal(grip.held, false);
  room.update(30);
  const before = copy.getAttribute("transform");
  room.swat(false, copy);
  room.update(30);
  assert.notEqual(copy.getAttribute("transform"), before);
  assert.equal(first.getAttribute("transform"), "translate(-150 -35)");
  assert.deepEqual(room.handEvents, [[2, copy.id], [3, copy.id]]);
  assert.deepEqual(room.audios, []);
});

test("a swat moves the player with the disc and needle and leaves the song playing", () => {
  const room = familyRoom({house: true}), {player, records: [disc], needle} = room;
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  const [sprite] = room.sprites;
  const start = [...sprite.rect];
  room.swat();
  room.update(40);
  assert.ok(sprite.rect[0] > start[0]);
  const [left, top, right, bottom] = sprite.rect;
  const x = Math.trunc((left + right) / 2), y = Math.trunc((top + bottom) / 2);
  assert.equal(player.dataset.drawRect, sprite.rect.join(","));
  assert.equal(disc.getAttribute("transform"), `translate(${x - 325} ${y - 317})`);
  const needleX = room.href(needle) === "#record-needle-11" ? 31 : 32;
  assert.equal(needle.getAttribute("transform"), `translate(${x - 80 + needleX} ${y - 200})`);
  assert.equal(sprite.playing(), true);
  assert.equal(room.audios.length, 1);
});

test("carrying a playing record player and letting it fall keeps the music, disc and needle together", () => {
  const room = familyRoom({house: true}), {player, records: [disc], needle} = room;
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  const saved = room.memory.get("babyz:Family Room:records");
  room.press([100, 200], 1300);
  room.move([290, 115], 1400);
  assert.equal(player.dataset.held, "true");
  assert.equal(room.href(needle), "#record-needle-11");
  assert.equal(disc.getAttribute("transform"), "translate(-35 -192)");
  assert.equal(needle.getAttribute("transform"), "translate(241 -75)");
  room.cancel(1450);
  assert.equal(player.dataset.drawRect, "40,150,120,210");
  assert.equal(disc.getAttribute("transform"), "translate(-245 -137)");
  assert.equal(needle.getAttribute("transform"), "translate(31 -20)");
  room.press([100, 200], 1500);
  room.move([290, 115], 1600);
  room.release([290, 115], 1700);
  const sprite = room.sprites[0];
  assert.deepEqual(sprite.rect, [250, 105, 330, 145]);
  for (let tick = 1; tick <= 98; tick++) {
    room.update();
    const [left, top, right, bottom] = sprite.rect;
    const x = Math.trunc((left + right) / 2), y = Math.trunc((top + bottom) / 2);
    assert.equal(player.dataset.drawRect, sprite.rect.join(","));
    assert.equal(disc.getAttribute("transform"), `translate(${x - 325} ${y - 317})`);
    const needleX = room.href(needle) === "#record-needle-11" ? 31 : 32;
    assert.equal(needle.getAttribute("transform"), `translate(${x - 80 + needleX} ${y - 200})`);
    assert.equal(sprite.playing(), true);
  }
  assert.equal(room.audios.length, 1);
  assert.equal(room.memory.get("babyz:Family Room:records"), saved);
  const [left, top, right, bottom] = sprite.rect;
  assert.ok(bottom >= 250);
  const at = [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
  assert.deepEqual(room.pushes, [[17, [80, 180]], [13, at]]);
  Object.assign(room.audios[0], {ended: true, paused: true});
  room.rightPress([100, 200]);
  assert.equal(room.audios.length, 1);
  room.rightPress(at);
  assert.equal(room.audios.length, 2);
  room.press([at[0] - 25, at[1] - 17], 1800);
  assert.equal(disc.dataset.held, "true");
  assert.ok(room.audios[1].paused);
  assert.equal(player.dataset.held, undefined);
});

const RECORDS_KEY = "babyz:Family Room:records";

test("imported songs join the cabinet in colour order and reset its scrolling range on changes", () => {
  const storage = memoryStorage();
  addRecord(storage, "Harp & Drum.midi", song());
  const room = familyRoom({storage, buttons: true, house: true});
  assert.equal(room.title(room.slots[3]), 'Song: "Harp & Drum"');
  assert.equal(room.href(room.slots[3]), "#record-away-0");
  const initial = storage.getItem(COLORS_KEY);
  addRecord(storage, "Finale.mid", song(72));
  room.doc.dispatchEvent(new Event("babyz-records-changed"));
  const middle = [room.songs[2].banner, 'Song: "Harp & Drum"', 'Song: "Finale"', ""];
  assert.deepEqual(room.slots.map(room.title), middle);
  assert.equal(room.href(room.slots[2]), "#record-away-1");
  function scroll(y) {
    room.press([350, y], 1000);
    room.release([350, y], 1010);
  }
  scroll(20);
  assert.equal(room.title(room.slots[0]), room.songs[0].banner);
  scroll(60);
  assert.deepEqual(room.slots.map(room.title), middle);
  scroll(20);
  room.hide(true);
  room.hide(false);
  assert.deepEqual(room.slots.map(room.title), middle);
  removeRecord(storage, "Finale.mid");
  room.doc.dispatchEvent(new Event("babyz-records-changed"));
  scroll(60);
  assert.equal(room.title(room.slots[0]), room.songs[0].banner);
  assert.equal(storage.getItem(COLORS_KEY), initial);
});

test("a blocked stock song stays silent until a successful retry and announces only once after buffering", async () => {
  const room = familyRoom({waitForAudio: true});
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  const detail = {};
  room.player.dispatchEvent(new CustomEvent("babyz-toy-sprite", {detail}));
  const [first] = room.audios;
  assert.equal(first.paused, false);
  assert.equal(detail.sprite.playing(), false);
  room.rightPress([100, 200]);
  assert.equal(room.audios.length, 1);
  room.update(100);
  assert.deepEqual(room.pushes, []);
  first.fail(new DOMException("Playback blocked", "NotAllowedError"));
  await Promise.resolve();
  assert.ok(first.paused && !detail.sprite.playing());
  assert.equal(room.href(room.needle), "#record-needle-10");
  assert.equal(room.pending(), 1); // Only the disc spins.
  room.rightTap([100, 200]);
  const retry = room.audios[1];
  assert.equal(retry.src, first.src);
  assert.deepEqual(room.pushes, []);
  retry.begin();
  assert.equal(detail.sprite.playing(), true);
  assert.equal(room.href(room.needle), "#record-needle-11");
  room.update(97);
  retry.dispatchEvent(new Event("playing"));
  room.update();
  assert.deepEqual(room.pushes, [[17, [80, 180]], [13, [80, 180]]]);
});

test("late stock playback after leaving the room or changing discs cannot announce or stop a new song", async () => {
  const room = familyRoom({house: true, waitForAudio: true});
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  room.hide(true);
  room.audios[0].begin();
  assert.ok(room.audios[0].paused);
  assert.deepEqual(room.pushes, []);
  assert.equal(room.pending(), 0);
  room.hide(false);
  room.rightPress([100, 200]);
  room.press([55, 163], 1500);
  room.move([220, 20], 1600);
  room.release([220, 20], 1700);
  room.press([260, 20], 1800);
  room.move([55, 163], 1900);
  room.release([55, 163], 2000);
  const [, old, next] = room.audios;
  assert.ok(old.paused);
  assert.equal(next.src, room.records[1].dataset.audio);
  old.dispatchEvent(new Event("playing"));
  assert.deepEqual(room.pushes, []);
  next.begin();
  old.fail(new DOMException("Disc removed", "AbortError"));
  await Promise.resolve();
  assert.ok(!next.paused);
  room.update(98);
  assert.deepEqual(room.pushes, [[17, [80, 180]], [13, [80, 180]]]);
});

test("a blocked MIDI waits for sound before announcing music and can be deleted during startup", () => {
  const storage = memoryStorage();
  let closed = false;
  class PendingContext {
    createGain() { return {gain: {}, connect() {}, disconnect() {}}; }
    resume() { return new Promise(() => {}); }
    async close() { closed = true; }
  }
  addRecord(storage, "Solo.mid", song());
  const room = familyRoom({storage, AudioContext: PendingContext});
  room.press([260, 60], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  assert.equal(JSON.parse(storage.getItem(RECORDS_KEY)).player, "Solo.mid");
  const [audio] = room.audios;
  assert.equal(audio.group, "music");
  assert.equal(audio.paused, false);
  assert.equal(audio.src, undefined);
  room.update(100);
  assert.deepEqual(room.pushes, []);
  assert.equal(room.href(room.needle), "#record-needle-10");
  removeRecord(storage, "Solo.mid");
  room.doc.dispatchEvent(new Event("babyz-records-changed"));
  assert.ok(closed && audio.paused);
  assert.deepEqual(room.pushes, []);
  assert.equal(room.href(room.needle), "#record-needle-10");
  assert.equal(JSON.parse(storage.getItem(RECORDS_KEY)).player, null);
  assert.equal(room.pending(), 0);
  room.press([220, 20], 1400);
  room.move([55, 163], 1500);
  room.release([55, 163], 1600);
  assert.equal(room.audios[1].src, room.records[0].dataset.audio);
});

test("a MIDI disc announces music once it starts and a same-name replacement stops the old score", async () => {
  const storage = memoryStorage();
  class Context {
    currentTime = 0;
    createGain() {
      return {gain: {setValueAtTime() {}, linearRampToValueAtTime() {}}, connect() {}, disconnect() {}};
    }
    createOscillator() { return {frequency: {setValueAtTime() {}}, connect() {}, start() {}, stop() {}}; }
    async resume() {}
    async close() {}
  }
  addRecord(storage, "Solo.mid", song());
  const room = familyRoom({storage, AudioContext: Context});
  room.press([260, 60], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  const [audio] = room.audios;
  assert.deepEqual(room.pushes, []);
  await audio.play();
  const [sprite] = room.sprites;
  assert.equal(sprite.playing(), true);
  assert.equal(sprite.song(), "Solo.mid");
  assert.equal(sprite.style(), 0);
  assert.equal(room.href(room.needle), "#record-needle-11");
  room.update(98);
  assert.deepEqual(room.pushes.map(([event]) => event), [17, 13]);
  removeRecord(storage, "Solo.mid");
  addRecord(storage, "Solo.mid", song(75));
  room.doc.dispatchEvent({type: "storage", key: LIBRARY_KEY});
  assert.ok(audio.paused && !sprite.playing());
  assert.equal(sprite.song(), undefined);
  assert.equal(sprite.style(), null);
  assert.equal(room.pending(), 0);
  assert.equal(room.title(room.slots[3]), 'Song: "Solo"');
});

test("deleting a song preserves the record another tab put on the turntable", () => {
  const storage = memoryStorage();
  addRecord(storage, "Solo.mid", song());
  const a = familyRoom({storage}), b = familyRoom({storage});
  a.press([220, 20], 1000);
  a.move([55, 163], 1100);
  a.release([55, 163], 1200);
  assert.equal(JSON.parse(storage.getItem(RECORDS_KEY)).player, a.files[0]);
  removeRecord(storage, "Solo.mid");
  b.doc.dispatchEvent(new Event("babyz-records-changed"));
  assert.equal(JSON.parse(storage.getItem(RECORDS_KEY)).player, a.files[0]);
});

test("record changes from another tab release a deleted disc but leave a held stock disc alone", () => {
  const storage = memoryStorage([[LIBRARY_KEY, "damaged"]]);
  const room = familyRoom({storage});
  assert.deepEqual(room.slots.map(room.shown), [true, true, true, false]);
  storage.removeItem(LIBRARY_KEY);
  room.press([220, 20], 1000);
  addRecord(storage, "Drum.mid", song());
  room.doc.dispatchEvent({type: "storage", key: LIBRARY_KEY});
  assert.equal(room.scene.dataset.heldToy, room.records[0].id);
  assert.equal(room.title(room.slots[3]), 'Song: "Drum"');
  room.cancel(1100);
  room.press([260, 60], 1200);
  const held = room.scene.dataset.heldToy;
  assert.ok(held && room.scene.captured);
  removeRecord(storage, "Drum.mid");
  room.doc.dispatchEvent({type: "storage", key: LIBRARY_KEY});
  assert.equal(room.scene.dataset.heldToy, undefined);
  assert.equal(room.scene.captured, null);
  assert.equal(room.doc.getElementById(held), null);
  room.release([55, 163], 1300);
  assert.deepEqual(room.audios, []);
});

test("deleting a custom song frees all its chest and shelf slots and keeps the stock song mounted", () => {
  const storage = memoryStorage(), file = "Duet.mid";
  addRecord(storage, file, song());
  const player = familyRoom().files[1];
  storage.setItem(RECORDS_KEY, JSON.stringify({player, chest: [[file, 0]],
    floor: [[file, -150, -240, "Kitchen", 1]], copies: true}));
  const room = familyRoom({storage, house: true, travel: true, kitchen: true});
  assert.deepEqual(room.chestItems(), ["0"]);
  assert.deepEqual(room.shelfItems(), [["record-0", "1"]]);
  removeRecord(storage, file);
  room.doc.dispatchEvent(new Event("babyz-records-changed"));
  assert.deepEqual(room.chestItems(), []);
  assert.deepEqual(room.shelfItems(), []);
  assert.deepEqual(JSON.parse(storage.getItem(RECORDS_KEY)), {player, floor: []});
  room.rightPress([80, 190]);
  assert.equal(room.audios[0].src, room.records[1].dataset.audio);
  const toy = room.carried, frame = room.doc.getElementById("chest-picture-record-0").firstElementChild;
  const chest = {slot: 0, toy, frame}, shelf = {slot: 1, toy, kind: "record-0"};
  room.doc.dispatchEvent(new CustomEvent("babyz-chest-restore", {detail: chest}));
  room.other.dispatchEvent(new CustomEvent("babyz-shelf-restore", {detail: shelf}));
  assert.ok(chest.accepted && shelf.accepted);
});

function packPlayer(room) {
  room.press([220, 20], 100);
  room.move([55, 163], 200);
  room.release([55, 163], 300);
  room.press([100, 200], 400);
  room.move([320, 155], 500);
  room.release([320, 155], 600);
}

test("Clean Up Toyz returns a visiting player empty and keeps another copy of its song", () => {
  const song = "One.mid", floor = [[song, -150, -30]];
  const saved = {player: song, deck: {area: "Nursery", at: [-140, -80]}, floor, copies: true};
  const memory = new Map([[RECORDS_KEY, JSON.stringify(saved)]]);
  const room = familyRoom({house: true, travel: true, memory});
  const copy = room.scene.querySelector('[data-record="0"]');
  assert.notEqual(copy, room.records[0]);
  room.visit(room.other);
  room.rightPress([180, 240]);
  assert.equal(room.audios[0].paused, false);
  // An interrupted pickup puts the playing turntable back on the floor.
  room.press([180, 240], 100);
  assert.equal(room.player.dataset.held, "true");
  room.cancel(200);
  const detail = {count: 0};
  room.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  room.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(room.audios[0].paused, true);
  assert.equal(room.player.closest(".scene"), room.scene);
  assert.equal(room.player.dataset.drawRect, "40,150,120,210");
  assert.equal(room.needle.getAttribute("transform"), "translate(30 -20)");
  assert.equal(room.shown(room.records[0]), false);
  assert.equal(room.shown(copy), true);
  assert.equal(room.shown(room.slots[0]), false);
  assert.deepEqual(JSON.parse(memory.get(RECORDS_KEY)), {player: null, floor});
  room.visit(room.scene);
  room.update(100);
  room.rightPress([100, 200]);
  assert.equal(room.audios.length, 1);
  assert.equal(room.pending(), 0);
  const again = familyRoom({house: true, travel: true, memory});
  assert.equal(again.player.closest(".scene"), again.scene);
  assert.equal(again.records[0].getAttribute("transform"), "translate(-150 -30)");
});

test("cleaning a visiting player in midair stops its fall before it returns home", () => {
  const room = familyRoom({house: true, travel: true});
  room.press([100, 200], 100);
  room.move([320, 155], 200);
  room.release([320, 155], 300);
  room.visit(room.other);
  room.unpack(0, 400);
  room.move([160, 70], 500);
  room.release([160, 70], 600);
  room.update();
  assert.equal(room.player.dataset.moving, "");
  const detail = {count: 0};
  room.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  room.update(20);
  room.pagehide();
  assert.equal(room.player.dataset.moving, undefined);
  assert.equal(room.player.dataset.fall, undefined);
  assert.equal(room.player.dataset.drawRect, "40,150,120,210");
  assert.equal(room.href(room.player), "#record-player-0");
  assert.equal(room.href(room.needle), "#record-needle-10");
  assert.deepEqual(JSON.parse(room.memory.get(RECORDS_KEY)), {player: null, floor: []});
});

test("the travelling chest packs a loaded player in one slot and the song stays quiet until replay", () => {
  const room = familyRoom({house: true, travel: true}), {player, records: [disc], needle} = room;
  packPlayer(room);
  const [sprite] = room.sprites;
  assert.equal(sprite.inContainer(), true);
  assert.deepEqual(room.chestItems(), ["player"]);
  assert.equal(room.audios[0].paused, true);
  assert.deepEqual([player, disc, needle].map(room.shown), [false, false, false]);
  assert.equal(room.shown(room.slots[0]), false);
  const saved = room.memory.get(RECORDS_KEY);
  assert.deepEqual(JSON.parse(saved), {player: room.files[0], floor: [], deck: {chest: 0}});
  room.update(100);
  assert.equal(room.pending(), 0);
  room.rightPress([320, 165]);
  assert.equal(room.audios.length, 1);

  room.visit(room.other);
  room.unpack(0, 800);
  assert.equal(sprite.inContainer(), false);
  assert.equal(room.other.dataset.heldToy, "record-player");
  assert.equal(room.scene.dataset.heldToy, undefined);
  assert.equal(room.memory.get(RECORDS_KEY), saved);
  assert.deepEqual(room.chestItems(), []);
  room.cancel(850);
  assert.equal(sprite.inContainer(), true);
  assert.deepEqual(room.chestItems(), ["player"]);
  assert.equal(room.shown(disc), false);
  room.unpack(0, 900);
  room.move([160, 230], 1000);
  room.release([160, 230], 1100);
  room.update(4);
  for (const node of [player, disc, needle]) {
    assert.equal(node.closest(".scene"), room.other);
    assert.equal(room.shown(node), true);
  }
  assert.equal(player.dataset.drawRect, "120,200,200,260");
  assert.equal(disc.getAttribute("transform"), "translate(-165 -87)");
  assert.equal(room.href(needle), "#record-needle-10");
  assert.equal(room.audios.length, 1);
  room.rightPress([180, 240]);
  room.update(98);
  assert.deepEqual(room.pushes, [[17, [80, 180]], [17, [160, 230]], [13, [160, 230]]]);
  room.visit(room.scene);
  assert.equal(room.audios[1].paused, true);
  room.rightPress([180, 240]);
  room.press([180, 240], 1200);
  assert.equal(room.scene.dataset.heldToy, undefined);
  assert.equal(room.audios.length, 2);
  room.visit(room.other);
  room.rightPress([180, 240]);
  room.press([135, 213], 1300);
  assert.equal(disc.dataset.held, "true");
  assert.equal(room.audios[2].paused, true);
  room.move([140, 270], 1400);
  room.release([140, 270], 1500);
  room.update(5);

  const again = familyRoom({house: true, travel: true, memory: room.memory});
  assert.equal(again.player.closest(".scene"), again.other);
  assert.equal(again.player.dataset.drawRect, player.dataset.drawRect);
  assert.equal(again.records[0].closest(".scene"), again.other);
  assert.equal(again.records[0].getAttribute("transform"), disc.getAttribute("transform"));
  again.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail: {count: 0}}));
  assert.equal(again.shown(again.slots[0]), true);
  again.visit(again.other);
  again.press([140, 270], 2000);
  again.move([160, 230], 2100);
  again.release([160, 230], 2200);
  assert.equal(again.audios[0].src, disc.dataset.audio);
});

test("a loose disc presses the top pillow before its own drop and stays out of the cabinet", () => {
  const room = familyRoom();
  const white = room.pillow("white-pillow", 292, 58, 4);
  const blue = room.pillow("blue-pillow", 292, 58, 2);
  room.press([220, 20], 100);
  room.move([315, 80], 200);
  room.release([315, 80], 300);
  assert.deepEqual(room.events, ["pickup", "white-pillow", "drop"]);
  assert.deepEqual([white(), blue()], ["UsedA", "RestingA"]);
  assert.equal(room.href(room.records[0]), "#record-0-1");
  room.update(30);
  assert.equal(white(), "RestingA");
  assert.equal(room.shown(room.records[0]), true);
  assert.equal(JSON.parse(room.memory.get(RECORDS_KEY)).floor[0][0], room.files[0]);
});

test("the player receives a disc ahead of the pillow and presses it without stopping the music", () => {
  const room = familyRoom();
  const blue = room.pillow("blue-pillow", 40, 148);
  room.press([220, 20], 100);
  room.move([55, 163], 200);
  room.release([55, 163], 300);
  assert.equal(blue(), "RestingA");
  room.press([105, 200], 400);
  room.move([70, 157], 500);
  room.release([70, 157], 600);
  assert.deepEqual(room.events, ["pickup", "scratch", "pickup", "blue-pillow", "drop"]);
  assert.equal(blue(), "UsedA");
  room.update();
  assert.equal(room.audios[0].paused, false);
  assert.equal(room.href(room.records[0]), "#record-0-5");
});

test("a throw, a disc touching just the top quarter or a chest drop leaves the pillow alone", () => {
  for (const reason of ["throw", "edge", "chest"]) {
    const chest = reason === "chest";
    const room = familyRoom({house: chest, travel: chest});
    const white = room.pillow("white-pillow", 300, 150);
    // The pillow starts responding below y 160. The held disc ends six pixels below the hand.
    const at = [320, reason === "edge" ? 154 : 165];
    room.press([220, 20], 100);
    room.move([290, 165], 200);
    room.move(at, 300);
    room.release(at, reason === "throw" ? 301 : 400);
    assert.equal(white(), "RestingA", reason);
    if (chest) assert.deepEqual(room.chestItems(), ["0"]);
  }
});

test("a player left in the Nursery frees its song in the Family Room without losing the mounted disc", async () => {
  const room = familyRoom({house: true, travel: true});
  packPlayer(room);
  room.update(TAKEN_UPDATES);
  assert.equal(room.shown(room.slots[0]), false);
  room.visit(room.other);
  room.unpack(0, 700);
  room.move([160, 230], 800);
  room.release([160, 230], 900);
  room.update(5);
  room.visit(room.scene);
  assert.equal(room.title(room.slots[0]), room.songs[0].banner);
  room.press([220, 20], 1000);
  const copy = room.scene.querySelector('[data-record="0"]');
  assert.notEqual(copy, room.records[0]);
  assert.equal(room.href(copy), "#record-0-0");
  assert.equal(room.records[0].closest(".scene"), room.other);
  room.move([150, 270], 1100);
  room.release([150, 270], 1200);
  room.update(TAKEN_UPDATES);
  assert.equal(room.shown(room.slots[0]), false);
  assert.deepEqual(JSON.parse(room.memory.get(RECORDS_KEY)), {
    player: room.files[0], deck: {area: "Nursery", at: [-140, -80]}, floor: [[room.files[0], -150, -30]], copies: true,
  });

  const {file} = await exportBabyzBackup({storage: memoryStorage(room.memory)});
  const storage = memoryStorage();
  await restoreBabyzBackup({file, storage});
  const again = familyRoom({house: true, travel: true, memory: storage.values});
  assert.equal(again.shown(again.slots[0]), false);
  assert.equal(again.title(again.scene.querySelector('[data-record="0"]')), room.songs[0].banner);
  assert.deepEqual(again.audios, []);
  const detail = {count: 0};
  again.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(again.shown(again.slots[0]), true);
  assert.equal(again.scene.querySelector('[data-record="0"]'), null);
  assert.equal(JSON.parse(again.memory.get(RECORDS_KEY)).copies, undefined);
  again.visit(again.other);
  again.rightPress([180, 240]);
  assert.equal(again.audios[0].src, room.records[0].dataset.audio);
});

test("a second disc can travel through the chest and rejoin a loose copy of its song", () => {
  const [song] = familyRoom().files;
  const floor = [[song, -150, -35, "Nursery"]];
  const memory = new Map([[RECORDS_KEY, JSON.stringify({player: null, floor})]]);
  const room = familyRoom({house: true, travel: true, memory});
  room.press([220, 20], 100);
  room.cancel(110);
  room.update(TAKEN_UPDATES);
  assert.equal(room.shown(room.slots[0]), true);
  assert.equal(room.scene.querySelector('[data-record="0"]'), null);
  room.press([220, 20], 200);
  room.move([370, 155], 300);
  room.release([370, 155], 400);
  room.update(TAKEN_UPDATES);
  assert.deepEqual(room.chestItems(), ["0"]);
  assert.equal(room.shown(room.slots[0]), false);
  assert.deepEqual(JSON.parse(memory.get(RECORDS_KEY)), {player: null, floor, chest: [[song, 1]], copies: true});

  const again = familyRoom({house: true, travel: true, memory, lateChest: true});
  assert.equal(again.shown(again.slots[0]), false);
  assert.deepEqual(again.chestItems(), ["0"]);
  again.visit(again.other);
  again.unpack(1, 500);
  again.move([90, 270], 600);
  again.release([90, 270], 700);
  again.update(20);
  assert.deepEqual(again.chestItems(), []);
  assert.equal(JSON.parse(memory.get(RECORDS_KEY)).floor.length, 2);
  const both = familyRoom({house: true, travel: true, memory});
  assert.equal(both.shown(both.slots[0]), true);
  both.visit(both.other);
  const copies = both.other.querySelectorAll('[data-record="0"]');
  assert.deepEqual(copies.map(node => node.getAttribute("transform")).sort(),
                   ["translate(-150 -35)", "translate(-210 -30)"]);
  const detail = {count: 0};
  both.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 2);
  assert.deepEqual(JSON.parse(memory.get(RECORDS_KEY)), {player: null, floor: []});
});

test("a record travels from the player into the crib and back after a backup", async () => {
  const house = {house: true, travel: true, furnished: true};
  const room = familyRoom(house);
  packPlayer(room);
  room.visit(room.other);
  room.unpack(0, 700);
  // The loaded player falls past the crib. Only the disc can go behind the bars.
  room.move([160, 205], 800);
  room.release([160, 205], 900);
  room.update(30);
  assert.equal(room.player.dataset.cribX, undefined);
  const disc = room.records[0];
  const [x, y] = disc.getAttribute("transform").match(/-?\d+/g).map(Number);
  room.pressOn(disc, [300 + x, 300 + y]);
  room.move([51, 50], 1100);
  room.release([51, 50], 1200);
  assert.equal(disc.dataset.cribX, "70");
  assert.equal(disc.getAttribute("transform"), "translate(-230 -175)");
  room.update(2);
  assert.equal(disc.getAttribute("transform"), "translate(-230 -174)");
  // Pack the empty player so cleanup leaves both the chest and crib contents in the Nursery.
  room.press([180, 230], 1300);
  room.move([320, 155], 1400);
  room.release([320, 155], 1500);
  assert.equal(room.player.dataset.chestSlot, "0");
  const detail = {count: 0};
  room.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 0);
  room.unpack(0, 1600);
  room.move([160, 230], 1700);
  room.release([160, 230], 1800);
  room.update(30);
  room.visit(room.scene);
  room.update(TAKEN_UPDATES);
  room.press([220, 20], 1900);
  const copy = room.scene.querySelector('[data-record="0"]');
  assert.equal(copy.dataset.cribX, undefined);
  room.cancel(2000);
  const {file} = await exportBabyzBackup({storage: memoryStorage(room.memory)});
  const storage = memoryStorage();
  await restoreBabyzBackup({file, storage});
  const again = familyRoom({...house, memory: storage.values});
  again.visit(again.other);
  const kept = again.records[0];
  assert.equal(kept.getAttribute("transform"), "translate(-230 -174)");
  let update;
  bindDrawOrder(again.other.closest("document"), {setInterval(tick) { update = tick; }});
  const front = again.other.querySelector("img[data-crib-front]");
  assert.equal(kept.closest("[data-record-layer]").style.zIndex, "1");
  assert.equal(front.style.zIndex, "2");
  again.pressOn(kept, [70, 126]);
  update();
  assert.equal(front.style.zIndex, "");
  again.cancel(100);
  assert.equal(kept.dataset.cribX, "70");
  again.pressOn(kept, [70, 126]);
  again.move([160, 230], 200);
  again.release([160, 230], 300);
  assert.equal(kept.dataset.cribX, undefined);
  assert.equal(again.audios[0].src, kept.dataset.audio);
  assert.deepEqual(JSON.parse(again.memory.get(RECORDS_KEY)).floor, []);
});

test("a loose record follows the tray and can change chairs without starting a song", () => {
  const house = {house: true, travel: true, kitchen: true, furnished: true};
  const room = familyRoom(house);
  room.press([220, 20], 100);
  room.move([320, 155], 200);
  room.release([320, 155], 300);
  room.visit(room.other);
  room.unpack(0, 400);
  room.move([120, 190], 500);
  room.release([120, 190], 600);
  const disc = room.records[0];
  assert.equal(disc.dataset.chairSlot, "1");
  assert.equal(disc.getAttribute("transform"), "translate(-180 -100)");
  assert.deepEqual(JSON.parse(room.memory.get(RECORDS_KEY)).floor, [[room.files[0], -180, -99, "Kitchen", {tray: 1}]]);
  room.update(2);
  assert.equal(disc.dataset.drawRect, "290,296,310,304");
  assert.equal(disc.getAttribute("transform"), "translate(-180 -99)");
  room.other.closest("document").dispatchEvent(new CustomEvent("babyz-chair-tray", {detail: {chair: 0}}));
  assert.equal(disc.style.translate, "1px 1px");
  room.pressOn(disc, [120, 201]);
  assert.equal(disc.style.translate, "");
  room.cancel(700);
  assert.equal(disc.dataset.chairSlot, "1");
  room.pressOn(disc, [120, 201]);
  room.move([255, 195], 800);
  room.release([255, 195], 900);
  assert.equal(disc.dataset.chairSlot, "4");
  assert.equal(room.other.querySelector('[data-chair-slot="1"]'), null);
  assert.deepEqual(room.audios, []);
  for (const lateFridge of [true, false]) {
    const again = familyRoom({...house, memory: new Map(room.memory), lateFridge});
    assert.equal(again.records[0].dataset.chairSlot, "4");
    assert.equal(again.records[0].getAttribute("transform"), "translate(-45 -99)");
  }
  const smaller = familyRoom({...house, memory: room.memory, narrow: true, lateFridge: true});
  assert.equal(smaller.records[0].dataset.chairSlot, undefined);
  assert.deepEqual(JSON.parse(room.memory.get(RECORDS_KEY)).floor, [[room.files[0], -45, -99, "Kitchen"]]);
});

test("a full crib, a fast throw or an occupied tray place leaves a disc loose", () => {
  const [song] = familyRoom().files;
  for (const reason of ["capacity", "speed", "occupied"]) {
    const kitchen = reason === "occupied";
    const memory = new Map([[RECORDS_KEY, JSON.stringify({chest: [[song, 0]]})]]);
    const room = familyRoom({house: true, travel: true, furnished: true, kitchen, memory});
    room.visit(room.other);
    if (kitchen) room.other.append(new FakeNode("g", {dataset: {chairSlot: "1"}}));
    if (reason === "capacity") {
      room.other.append(...Array.from({length: 10}, () => new FakeNode("g", {dataset: {cribX: "100"}})));
    }
    room.unpack(0, 100);
    room.move([90, 190], 200);
    room.move([120, 190], 300);
    room.release([120, 190], reason === "speed" ? 301 : 400);
    assert.equal(room.records[0].dataset.cribX, undefined);
    assert.equal(room.records[0].dataset.chairSlot, undefined);
    const detail = {count: 0};
    room.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
    assert.equal(detail.count, 1);
  }
});

test("a cabinet keeps a loaded player quiet and a separate copy of its song through a backup", async () => {
  const room = familyRoom({house: true, travel: true, kitchen: true});
  packPlayer(room);
  room.visit(room.other);
  room.unpack(0, 700);
  room.move([160, 230], 800);
  room.release([160, 230], 900);
  room.update(5);
  room.rightPress([180, 240]);
  const music = room.audios.at(-1);
  assert.equal(music.paused, false);
  room.press([180, 240], 1000);
  room.move([60, 60], 1100);
  room.release([60, 60], 1200);
  assert.equal(music.paused, true);
  assert.deepEqual([room.player, room.records[0], room.needle].map(room.shown), [false, false, false]);
  assert.deepEqual(room.shelfItems(), [["record-player", "0"]]);
  room.rightPress([60, 60]);
  room.swat();
  room.update(98);
  assert.equal(room.audios.length, 2);
  assert.equal(room.player.dataset.shelfSlot, "0");

  room.visit(room.scene);
  assert.equal(room.shown(room.slots[0]), true);
  room.press([220, 20], 1300);
  room.move([370, 155], 1400);
  room.release([370, 155], 1500);
  room.visit(room.other);
  room.unpack(1, 1600);
  room.move([150, 60], 1700);
  room.release([150, 60], 1800);
  const shelves = [["record-player", "0"], ["record-0", "1"]];
  assert.deepEqual(room.shelfItems(), shelves);
  const saved = room.memory.get(RECORDS_KEY);
  assert.deepEqual(JSON.parse(saved), {player: room.files[0], deck: {area: "Kitchen", at: [-240, -250], shelf: 0},
    floor: [[room.files[0], -150, -240, "Kitchen", 1]], copies: true});
  room.press([60, 60], 1900);
  room.move([180, 210], 2000);
  assert.equal(room.player.dataset.held, "true");
  assert.deepEqual(room.shelfItems(), [shelves[1]]);
  const {file} = await exportBabyzBackup({storage: memoryStorage(room.memory)});
  room.cancel(2010);
  assert.equal(room.shown(room.player), false);
  assert.equal(room.memory.get(RECORDS_KEY), saved);
  assert.deepEqual(room.shelfItems().sort(), [...shelves].sort());

  const storage = memoryStorage();
  await restoreBabyzBackup({file, storage});
  const again = familyRoom({house: true, travel: true, kitchen: true, memory: storage.values, lateFridge: true});
  assert.deepEqual(again.shelfItems(), shelves);
  assert.equal(again.shown(again.slots[0]), true);
  assert.deepEqual(again.audios, []);
  again.visit(again.other);
  const detail = {count: 0};
  again.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 0);
  again.press([150, 60], 2100);
  again.move([370, 155], 2200);
  again.release([370, 155], 2300);
  assert.deepEqual(again.chestItems(), ["0"]);
  again.press([60, 60], 2400);
  again.move([160, 230], 2500);
  again.release([160, 230], 2600);
  again.update(5);
  assert.deepEqual(again.shelfItems(), []);
  assert.deepEqual(again.audios, []);
  again.rightPress([180, 240]);
  assert.equal(again.audios[0].src, room.records[0].dataset.audio);
  again.visit(again.scene);
  assert.equal(again.shown(again.slots[0]), false);
});

test("inaccessible, occupied and missing shelves leave the player and discs in the Kitchen", () => {
  const [song, other] = familyRoom().files;
  for (const lateFridge of [false, true]) {
    const deck = {area: "Kitchen", at: [-50, -250]}, floor = [[song, -150, -240, "Kitchen"], [other, -230, -240, "Kitchen"]];
    const saved = {player: song, copies: true, deck: {...deck, shelf: 2}, floor: [[...floor[0], 1], [...floor[1], 99]]};
    const memory = new Map([[RECORDS_KEY, JSON.stringify(saved)]]);
    const room = familyRoom({house: true, travel: true, kitchen: true, memory, lateFridge, narrow: true, occupiedShelf: true});
    assert.deepEqual(room.shelfItems(), [["sponge", "1"]]);
    // The prepared discs and extra copies can be saved in either order. Each keeps its own song and position.
    const restored = JSON.parse(memory.get(RECORDS_KEY));
    restored.floor.sort(([a], [b]) => a.localeCompare(b));
    assert.deepEqual(restored, {player: song, copies: true, deck, floor});
    assert.equal(room.shown(room.player), true);
    assert.equal(room.player.closest(".scene"), room.other);
    const discs = room.other.querySelectorAll("[data-record]");
    assert.deepEqual(discs.map(room.shown), [true, true, true]);
    assert.deepEqual(room.audios, []);
    const wide = familyRoom({house: true, travel: true, kitchen: true, memory});
    assert.deepEqual(wide.shelfItems(), []);
    wide.visit(wide.other);
    wide.rightPress([260, 60]);
    assert.equal(wide.audios[0].src, room.records[0].dataset.audio);
  }
});

test("replaying after chest travel sends music events and sounds to the room with the player", () => {
  const room = familyRoom({house: true, travel: true});
  const doc = room.scene.closest("document");
  doc.createElement = tag => new FakeNode(tag);
  function audience(scene) {
    const sounds = [], events = [], heard = [];
    const pose = new FakeNode("use");
    scene.append(pose);
    const actor = playmateScope(doc, pose, scene.dataset.room);
    createBabyState(actor, () => 0, () => ({pushed: ({event}) => heard.push(event)}));
    scene.addEventListener("babyz-event-to-all", ({detail}) => events.push([detail.event, detail.at]));
    for (const sound of ["pickup", "drop", "scratch"]) {
      scene.addEventListener("babyz-record-" + sound, () => sounds.push(sound));
    }
    return {events, sounds, heard};
  }
  const family = audience(room.scene), nursery = audience(room.other);
  packPlayer(room);
  room.visit(room.other);
  room.unpack(0, 700);
  room.move([160, 230], 800);
  room.release([160, 230], 900);
  room.update(4);
  room.rightPress([180, 240]);
  room.update(98);
  assert.deepEqual(family.events, [[17, [80, 180]]]);
  assert.deepEqual(nursery.events, [[17, [160, 230]], [13, [160, 230]]]);
  // The Family Room sees the pickup of the disc, the song starting, then the
  // pickup and storage of the loaded player. Only the Nursery sees it unpacked and put down.
  assert.deepEqual(family.heard, [2, 17, 2, 1]);
  assert.deepEqual(nursery.heard, [2, 3, 17, 13]);
  assert.deepEqual(family.sounds, ["pickup", "scratch", "pickup"]);
  assert.deepEqual(nursery.sounds, ["pickup", "drop", "scratch"]);
  room.visit(room.scene);
  room.update(98);
  assert.deepEqual(family.heard, [2, 17, 2, 1]);
  assert.deepEqual(nursery.heard, [2, 3, 17, 13]);
});

test("a loaded player returned to the Family Room reopens at first fill with its record", () => {
  const room = familyRoom({house: true, travel: true});
  packPlayer(room);
  room.visit(room.other);
  room.unpack(0, 700);
  room.move([160, 230], 800);
  room.release([160, 230], 900);
  room.update(4);
  room.press([180, 240], 1000);
  room.move([320, 155], 1100);
  room.release([320, 155], 1200);
  room.visit(room.scene);
  room.unpack(0, 1300);
  room.move([290, 230], 1400);
  room.release([290, 230], 1500);
  room.update(4);
  assert.equal(room.player.dataset.drawRect, "250,200,330,260");
  assert.deepEqual(JSON.parse(room.memory.get(RECORDS_KEY)), {player: room.files[0], floor: []});
  const again = familyRoom({house: true, travel: true, memory: room.memory});
  assert.equal(again.player.dataset.drawRect, "40,150,120,210");
  assert.equal(again.records[0].getAttribute("transform"), "translate(-245 -137)");
  assert.deepEqual(again.chestItems(), []);
  assert.deepEqual(again.audios, []);
  again.rightPress([100, 200]);
  assert.equal(again.audios[0].src, again.records[0].dataset.audio);
});

test("a room backup during a chest pickup keeps its old slot when a different record lands", async () => {
  const room = familyRoom({house: true, travel: true});
  packPlayer(room);
  room.press([260, 20], 700);
  room.move([150, 100], 800);
  room.release([150, 100], 900);
  room.unpack(0, 1000);
  room.move([170, 160], 1100);
  room.update(30);
  assert.equal(room.player.dataset.held, "true");
  const {file} = await exportBabyzBackup({storage: memoryStorage(room.memory)});
  const storage = memoryStorage();
  await restoreBabyzBackup({file, storage});
  const again = familyRoom({house: true, travel: true, memory: storage.values});
  assert.deepEqual(again.chestItems(), ["player"]);
  assert.equal(again.player.dataset.held, undefined);
  assert.equal(again.shown(again.records[0]), false);
  assert.equal(again.shown(again.records[1]), true);
  assert.equal(again.records[1].getAttribute("transform"), room.records[1].getAttribute("transform"));
  again.unpack(0, 1200);
  assert.equal(again.shown(again.records[0]), true);
  assert.deepEqual(again.audios, []);
});

test("a room backup while unpacked toys are falling remembers their destination and frees their chest slots", async () => {
  const room = familyRoom({house: true, travel: true});
  packPlayer(room);
  room.press([260, 20], 700);
  room.move([370, 155], 800);
  room.release([370, 155], 900);
  room.visit(room.other);
  room.unpack(0, 1000);
  room.move([160, 80], 1100);
  room.release([160, 80], 1200);
  room.unpack(1, 1300);
  room.move([40, 80], 1400);
  room.release([40, 80], 1500);
  room.visit(room.scene);
  const {file} = await exportBabyzBackup({storage: memoryStorage(room.memory)});
  const storage = memoryStorage();
  await restoreBabyzBackup({file, storage});
  const again = familyRoom({house: true, travel: true, memory: storage.values});
  assert.deepEqual(again.chestItems(), []);
  assert.equal(again.player.closest(".scene").dataset.room, "Nursery");
  for (const record of again.records.slice(0, 2)) {
    assert.equal(record.closest(".scene").dataset.room, "Nursery");
    assert.equal(again.shown(record), true);
  }
  assert.deepEqual(again.audios, []);
});

test("the travelling chest restores both a player and a separate coloured disc from a room backup", async () => {
  const room = familyRoom({house: true, travel: true});
  packPlayer(room);
  room.press([260, 20], 700);
  room.move([370, 155], 800);
  room.release([370, 155], 900);
  assert.deepEqual(room.chestItems(), ["player", "1"]);
  const {file} = await exportBabyzBackup({storage: memoryStorage(room.memory)});
  const storage = memoryStorage();
  await restoreBabyzBackup({file, storage});
  const again = familyRoom({house: true, travel: true, memory: storage.values, lateChest: true});
  assert.deepEqual(again.chestItems().sort(), ["1", "player"]);
  assert.deepEqual(again.slots.map(again.shown), [false, false, true, false]);
  assert.deepEqual(again.audios, []);
  again.visit(again.other);
  again.unpack(1, 1000);
  again.cancel(1010);
  assert.deepEqual(again.chestItems().sort(), ["1", "player"]);
  again.unpack(1, 1100);
  // The other room has no cabinet at the Family Room's cabinet coordinates.
  again.move([220, 20], 1200);
  again.release([220, 20], 1300);
  again.update(30);
  const disc = again.records[1];
  assert.equal(disc.closest(".scene"), again.other);
  assert.equal(again.shown(disc), true);
  const detail = {count: 0};
  again.other.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
  assert.equal(detail.count, 1);
  assert.equal(again.shown(again.slots[1]), true);
  assert.deepEqual(again.chestItems(), ["player"]);
});

test("a still Cuckoo Clock can just touch a record on a ledge or the player but cannot overlap either", () => {
  for (const target of ["player", "record"]) {
    for (const overlap of [0, 1]) {
      const room = familyRoom({travel: true});
      room.scene.dataset.wall = "0,0,260,190";
      if (target === "record") {
        room.scene.querySelector("[data-room-floors]").dataset.roomLedges = "180,160,235,180";
        room.press([220, 20], 0);
        room.move([200, 160], 30);
        room.release([200, 160], 60);
        room.update(20);
        assert.deepEqual(room.records[0].closest("svg").babyzRecordRect(), [190, 170, 210, 178]);
      }
      // The bottom of GrabbedA is 52 below the hand.
      const [x, top] = target === "record" ? [200, 170] : [90, 150];
      assert.equal(room.dropClock([x, top - 52 + overlap]), overlap ? "DroppedA" : "MountedA", target);
    }
  }
});

test("a wall drop checks just the loose disc and player in that room, even with copies in two rooms", () => {
  const [one, two, three] = familyRoom().files;
  const places = {player: one, chest: [[two, 0]], copies: true, floor: [[three, -150, -35], [three, -150, -35, "Nursery"]]};
  const memory = new Map([[RECORDS_KEY, JSON.stringify(places)]]);
  const room = familyRoom({house: true, travel: true, memory});
  function blockers(scene) {
    const detail = {rect: [0, 0, 400, 300], blockers: []};
    scene.dispatchEvent(new CustomEvent("babyz-wall-test", {detail}));
    return detail.blockers.map(node => node.id);
  }
  const disc = room.records[2];
  assert.deepEqual(blockers(room.scene), [room.player.id, disc.id]);
  room.press([110, 180], 0);
  room.move([320, 160], 30);
  room.release([320, 160], 60);
  assert.deepEqual(blockers(room.scene), [disc.id]);
  room.visit(room.other);
  const copy = room.other.querySelector("[data-record]");
  assert.notEqual(copy.id, disc.id);
  assert.deepEqual(blockers(room.other), [copy.id]);
});

test("the car can hit the mounted record as well as the targets of the Watering Can", () => {
  const [one, two, three] = familyRoom().files;
  const places = {player: one, chest: [[two, 0]], floor: [[three, -150, -35, "Nursery"]]};
  const memory = new Map([[RECORDS_KEY, JSON.stringify(places)]]);
  const room = familyRoom({house: true, travel: true, memory});
  // The needle protrudes at the top right, from (126,145) to (134,150).
  room.scene.append(new FakeNode("image", {id: "record-needle-10", attributes: {x: 96, y: 165, width: 8, height: 5}}));
  function under(scene, rect) {
    const detail = {rect, under: []};
    scene.dispatchEvent(new CustomEvent("babyz-toy-pour", {detail}));
    return detail.under.map(node => node.dataset.record ?? node.id);
  }
  function hits(scene, rect) {
    const detail = {rect, hits: []};
    scene.dispatchEvent(new CustomEvent("babyz-toy-bump", {detail}));
    return detail.hits.map(({toy, size}) => [toy.dataset.record ?? toy.id, size]);
  }
  assert.deepEqual(under(room.scene, [0, 0, 400, 300]), [room.player.id]);
  assert.deepEqual(under(room.scene, [120, 150, 140, 210]), []);
  assert.deepEqual(under(room.scene, [119, 150, 140, 210]), [room.player.id]);
  assert.deepEqual(hits(room.scene, [0, 0, 400, 300]), [[room.player.id, 100], ["0", 100]]);
  assert.deepEqual(hits(room.scene, [120, 150, 140, 210]), []);
  assert.deepEqual(hits(room.scene, [119, 150, 140, 210]), [[room.player.id, 100]]);
  assert.deepEqual(hits(room.scene, [125, 144, 127, 146]), [[room.player.id, 100]]);
  assert.deepEqual(under(room.scene, [125, 144, 127, 146]), []);
  room.press([110, 180], 0);
  room.move([320, 160], 30);
  room.release([320, 160], 60);
  assert.deepEqual(hits(room.scene, [0, 0, 400, 300]), []);
  // The resting disc is at (140,261) to (160,269) in the Nursery.
  room.visit(room.other);
  assert.deepEqual(under(room.other, [125, 250, 140, 262]), []);
  assert.deepEqual(under(room.other, [125, 250, 141, 262]), [room.records[2].dataset.record]);
  assert.deepEqual(hits(room.other, [125, 250, 140, 262]), []);
  assert.deepEqual(hits(room.other, [125, 250, 141, 262]), [["2", 100]]);
  assert.deepEqual(room.audios, []);
});

test("refused player and record slots stay free on a quick reload without losing a loose record", () => {
  const [one, two, three] = familyRoom().files;
  const floor = [[three, -150, -35, "Nursery"]];
  const memory = new Map([[RECORDS_KEY, JSON.stringify({player: one, deck: {chest: 1}, chest: [[two, 0]], floor})]]);
  const first = familyRoom({house: true, travel: true, occupied: [0, 1], memory});
  assert.deepEqual(first.chestItems(), ["ball", "ball"]);
  assert.deepEqual(JSON.parse(memory.get(RECORDS_KEY)), {player: one, floor});
  const next = familyRoom({house: true, travel: true, memory});
  assert.deepEqual(next.chestItems(), []);
  assert.equal(next.shown(next.player), true);
  assert.equal(next.shown(next.records[0]), true);
  assert.equal(next.shown(next.slots[1]), true);
  assert.equal(next.records[2].closest(".scene"), next.other);
  assert.deepEqual(next.audios, []);
});

test("a smaller chest drops only the unavailable record claim in either binding order", () => {
  const [one, two, three] = familyRoom().files;
  for (const lateChest of [false, true]) {
    const kept = {player: one, deck: {chest: 0}, floor: []};
    const memory = new Map([[RECORDS_KEY, JSON.stringify({...kept, chest: [[two, 3], [three, 1]]})]]);
    const room = familyRoom({house: true, travel: true, memory, lateChest});
    assert.equal(room.chestItems().length, 2);
    assert.deepEqual(JSON.parse(memory.get(RECORDS_KEY)), {...kept, chest: [[three, 1]]});
    assert.equal(room.shown(room.slots[1]), true);
    assert.deepEqual(room.audios, []);
  }
});

test("the travelling chest refuses occupied slots without losing the player, mounted disc or other toys", () => {
  const full = familyRoom({house: true, travel: true, occupied: [0, 1]});
  packPlayer(full);
  assert.deepEqual(full.chestItems(), ["ball", "ball"]);
  assert.equal(full.shown(full.player), true);
  assert.equal(full.audios[0].paused, false);
  const memory = new Map([[RECORDS_KEY, JSON.stringify({player: full.files[0], floor: [], deck: {chest: 1},
    chest: [[full.files[1], 0], [full.files[0], 0], [full.files[2], 0], ["Missing.mid", 3]]})]]);
  const room = familyRoom({house: true, travel: true, occupied: [1], memory});
  assert.deepEqual(room.chestItems(), ["ball", "1"]);
  assert.deepEqual([room.player, room.records[0], room.needle].map(room.shown), [true, true, true]);
  assert.equal(room.shown(room.slots[2]), true);
  assert.equal(room.player.dataset.chestSlot, undefined);
  assert.equal(room.records[1].dataset.chestSlot, "0");
  room.rightPress([100, 200]);
  assert.equal(room.audios[0].src, room.records[0].dataset.audio);
  // A smaller chest can send the loose record to the room that is now open.
  room.visit(room.other);
  room.records[1].dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: room.other, slot: null}}));
  room.update(30);
  assert.equal(room.records[1].dataset.chestSlot, undefined);
  assert.equal(room.records[1].closest(".scene"), room.other);
  assert.equal(room.shown(room.records[1]), true);
});

test("a dropped record keeps its frame and height while the Family Room is hidden", () => {
  const room = familyRoom({house: true}), record = room.records[1];
  room.press([260, 20], 1000);
  room.move([150, 100], 1100);
  room.release([150, 100], 1200);
  room.hide(true);
  room.update(TAKEN_UPDATES);
  assert.deepEqual([room.href(record), record.getAttribute("transform")], ["#record-1-1", "translate(-150 -200)"]);
  assert.deepEqual(room.events, ["pickup", "drop"]);

  room.hide(false);
  room.update();
  assert.equal(room.href(record), "#record-1-2");
  room.update(TAKEN_UPDATES);
  assert.deepEqual([room.href(record), record.getAttribute("transform")], ["#record-1-3", "translate(-150 -35)"]);
  assert.deepEqual(room.events, ["pickup", "drop"]);
  assert.equal(room.pending(), 0);
});

test("leaving the Family Room stops the song and returning resumes only the record's spin", () => {
  const room = familyRoom({house: true}), record = room.records[0];
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  const [player] = room.sprites;
  room.update();
  assert.equal(room.href(record), "#record-0-5");
  assert.equal(player.playing(), true);

  // The room changes without a baby leaving event when the baby is in its crib.
  room.hide(true);
  assert.equal(room.audios[0].paused, true);
  assert.deepEqual([player.playing(), player.style()], [false, 0]);
  assert.equal(room.href(room.needle), "#record-needle-10");
  room.update(98);
  assert.equal(room.pending(), 0);
  assert.equal(room.href(record), "#record-0-5");
  assert.deepEqual(room.events, ["pickup", "scratch"]);

  room.hide(false);
  assert.equal(room.shown(room.slots[0]), false);
  room.update();
  assert.equal(room.href(record), "#record-0-6");
  room.update(98);
  assert.equal(room.href(room.needle), "#record-needle-10");
  assert.equal(room.audios.length, 1);
  assert.deepEqual(room.pushes, [[17, [80, 180]]]);
  room.rightPress([100, 200]);
  assert.deepEqual(room.audios.map(audio => audio.paused), [true, false]);
  assert.equal(room.href(room.needle), "#record-needle-11");
  room.update(98);
  assert.deepEqual(room.pushes, [[17, [80, 180]], [17, [80, 180]], [13, [80, 180]]]);
});

test("the house sends a playing record's next sound on the shell boundary, even just after starting", () => {
  const room = familyRoom();
  const house = room.doc.getElementById("babyz-storage");
  house.shellFrame = () => 97;
  const beat = () => house.dispatchEvent(new Event("babyz-record-beat"));
  beat();
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  assert.deepEqual(room.pushes.splice(0), [[17, [80, 180]]]);
  beat();
  assert.deepEqual(room.pushes.splice(0), [[13, [80, 180]]]);
  room.update(98);
  assert.deepEqual(room.pushes, []);
  room.scene.matches = selector => selector === "[hidden]" || FakeNode.prototype.matches.call(room.scene, selector);
  beat();
  delete room.scene.matches;
  Object.assign(room.audios[0], {ended: true, paused: true});
  beat();
  assert.deepEqual(room.pushes, []);
  room.rightPress([100, 200]);
  beat();
  assert.deepEqual(room.pushes, [[17, [80, 180]], [13, [80, 180]]]);
});

test("the player sends event 17 as a song starts and event 13 every 98th update while it plays", () => {
  const room = familyRoom();
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  // The player's draw point is the middle of (40, 150)-(120, 210).
  assert.deepEqual(room.pushes.splice(0), [[17, [80, 180]]]);
  room.update(97);
  assert.deepEqual(room.pushes, []);
  room.update();
  assert.deepEqual(room.pushes.splice(0), [[13, [80, 180]]]);
  room.update(98);
  assert.deepEqual(room.pushes.splice(0), [[13, [80, 180]]]);
  // A room that the house page hides sends nothing, and an ended song nothing more.
  room.scene.attributes.hidden = "";
  room.scene.matches = selector => selector === "[hidden]" || FakeNode.prototype.matches.call(room.scene, selector);
  room.update(98);
  assert.deepEqual(room.pushes, []);
  Object.assign(room.audios[0], {ended: true, paused: true});
  room.update(98);
  assert.deepEqual(room.pushes, []);
  // A right press plays the song again, with event 17, and counts from its start again.
  delete room.scene.matches;
  room.rightPress([100, 200]);
  room.update(98);
  assert.deepEqual(room.pushes, [[17, [80, 180]], [13, [80, 180]]]);
});

test("the player sends itself with its events: toy type 47, its rectangle, its song and the record's style", () => {
  const room = familyRoom();
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  room.update(98);
  // Events 17 and 13 carry the same player, which the baby's music goal keeps as its sprite.
  const [started, playing] = room.sprites;
  assert.equal(started, playing);
  assert.equal(started.toy === room.player, true);
  const detail = {};
  room.player.dispatchEvent(new CustomEvent("babyz-toy-sprite", {detail}));
  assert.equal(detail.sprite === started, true);
  assert.deepEqual([started.type, started.concept, started.rect, started.playing(), started.style()],
                   [47, 104, [40, 150, 120, 210], true, 0]);
  // GetPlaying answers false once the song has ended, and a player without a record has no style.
  Object.assign(room.audios[0], {ended: true, paused: true});
  assert.equal(started.playing(), false);
  room.press([55, 163], 5000);
  assert.deepEqual([started.playing(), started.style()], [false, null]);
});

test("a song's music style is 1 for a song to sing along to, 2 for a lullaby and 0 for any other", () => {
  // GetMusicStyle compares the file names with strcmp, so another case is another song.
  assert.deepEqual(["Row Row.mid", "Good Fellow.mid", "Brahms.mid", "Twinkle.mid", "Bingo.mid", "brahms.mid"]
    .map(musicStyle), [1, 1, 2, 2, 0, 0]);
});

test("the nearer loose record takes the press and joins the player's drawing only while mounted", () => {
  const [first, second] = familyRoom().files;
  const memory = new Map([[RECORDS_KEY, JSON.stringify({floor: [[first, -160, -151], [second, -160, -154]]})]]);
  const room = familyRoom({memory});
  let update;
  bindDrawOrder(room.scene.closest("document"), {setInterval(tick) { update = tick; }});
  const layer = node => node.closest("[data-record-layer]");
  const level = node => Number(layer(node).style.zIndex);
  const [near, far] = room.records, deck = layer(room.player);
  // The discs end at y 153 and 150. The lower one was inserted first.
  assert.ok(level(far) < level(near) && level(near) < level(room.player));
  room.press([140, 148], 1000);
  assert.equal(near.dataset.held, "true");
  room.move([55, 163], 1100);
  update();
  assert.ok(level(near) > level(room.player));
  room.release([55, 163], 1200);
  update();
  assert.equal(layer(near), deck);
  assert.equal(deck.firstElementChild, room.player);
  assert.equal(deck.children[1].firstElementChild, near);
  assert.equal(deck.children[2], room.needle);
  assert.equal(room.scene.querySelectorAll("[data-record-layer]").length, 2);
  // Picking up the spinning disc gives it a drawing again. Cancelling puts it back under the needle.
  room.press([55, 163], 1300);
  update();
  assert.ok(level(near) > level(room.player));
  room.cancel(1400);
  update();
  assert.equal(layer(near), deck);
  assert.equal(room.scene.querySelectorAll("[data-record-layer]").length, 2);
  room.press([110, 200], 1500);
  room.move([140, 125], 1600);
  update();
  assert.equal(room.player.dataset.held, "true");
  assert.equal(layer(room.needle), deck);
  assert.equal(layer(near), deck);
  assert.ok(level(room.player) > level(far));
});

test("a player that holds a record takes no other, and a fast release throws a record without the drop", () => {
  const room = familyRoom();
  room.press([220, 20], 1000);
  room.move([55, 163], 1100);
  room.release([55, 163], 1200);
  // The second song's record released gently over the busy player falls to the floor in front of it.
  const second = room.records[1];
  room.press([260, 20], 2000);
  room.move([80, 180], 2100);
  room.release([80, 180], 2200);
  assert.deepEqual([second.getAttribute("transform"), room.title(second)],
                   ["translate(-220 -120)", room.songs[1].banner]);
  // Its five updates bring it forward, 13 lower and 2 to the left, away from the room's middle.
  room.update(5);
  assert.equal(second.getAttribute("transform"), "translate(-222 -40)");
  assert.equal(room.audios.length, 1);
  assert.deepEqual(room.events, ["pickup", "scratch", "pickup", "drop"]);
  // Taken from the floor and released over the cabinet in the same update, the hand about 290 pixels from where it
  // took the record, it is thrown from there without the drop sound.
  room.press([80, 260], 3000);
  room.move([260, 20], 3001);
  room.release([260, 20], 3002);
  assert.deepEqual([room.shown(second), second.getAttribute("transform")], [true, "translate(-40 -280)"]);
  assert.deepEqual(room.events, ["pickup", "scratch", "pickup", "drop", "pickup"]);
  assert.equal(room.shown(room.slots[1]), false);
  // At the hand's speed, 200 at most, it flies out of the room's top and the right wall turns it back. It comes down
  // in the right bottom corner, which ClipToPlaypen keeps it in.
  room.update(80);
  assert.deepEqual([second.getAttribute("transform"), second.dataset.fall], ["translate(90 -4)", undefined]);
});

test("a record falls with the bounce and friction of its own and plays the plastic drop at each floor contact", () => {
  const room = familyRoom();
  room.scene.children[0].dataset.roomMaterials = "0000,0000,0000";
  const record = room.records[1];
  room.press([260, 20], 1000);
  room.move([150, 100], 1100);
  room.release([150, 100], 1200);
  const path = [];
  for (let update = 0; update < 12; update++) {
    room.update();
    path.push(record.getAttribute("transform").slice(10, -1));
  }
  // Seven updates bring it to the floor, drawn 18 lower for the updates that brought it forward. The floor turns its
  // fall of 41.6 back up by 10 percent, (-41.6 * 0.97 + 6.5) * 0.1 = -3.4, and the next contact, slower than 15,
  // starts its slide, which friction 50 ends within four updates. Each contact plays the plastic drop.
  assert.deepEqual(path, ["-150 -192", "-150 -177", "-150 -156", "-150 -130", "-150 -97", "-150 -58", "-150 -35",
                          "-150 -35", "-152 -29", "-152 -28", "-152 -27", "-152 -26"]);
  assert.deepEqual([room.events, record.dataset.fall], [["pickup", "drop", "drop", "drop"], undefined]);
  // The hand catches it in the air, and a cancelled catch lets it fall on from there.
  room.press([142, 270], 2000);
  room.move([150, 100], 2100);
  room.release([150, 100], 2200);
  room.update(3);
  // Three updates later it is at y -156, its resting frame from y 140 to 148. In the hand nothing moves it.
  room.press([150, 144], 3000);
  assert.equal(room.events.filter(event => event === "pickup").length, 3);
  room.update(3);
  assert.equal(record.getAttribute("transform"), "translate(-150 -156)");
  room.cancel(3010);
  assert.equal(record.getAttribute("transform"), "translate(-150 -156)");
  room.update(20);
  assert.deepEqual([record.getAttribute("transform"), record.dataset.fall], ["translate(-152 -26)", undefined]);
});

test("a cancelled hold puts the record back where the hand took it", () => {
  const room = familyRoom();
  const record = room.records[0];
  room.press([220, 20], 1000);
  room.cancel(1010);
  assert.deepEqual([room.shown(record), room.scene.dataset.heldToy, room.events], [false, undefined, ["pickup"]]);
  // The slot draws the record again once its count has run out.
  assert.equal(room.shown(room.slots[0]), false);
  room.update(TAKEN_UPDATES);
  assert.deepEqual([room.shown(room.slots[0]), room.events, room.pending()], [true, ["pickup", "cabinet"], 0]);
  // Taken off the player, it goes back on and plays from the start again.
  room.press([220, 20], 2000);
  room.move([55, 163], 2100);
  room.release([55, 163], 2200);
  room.press([55, 163], 3000);
  room.cancel(3010);
  assert.deepEqual(room.audios.map(audio => audio.paused), [true, false]);
  assert.deepEqual([room.href(record), record.getAttribute("transform")], ["#record-0-4", "translate(-245 -137)"]);
  assert.deepEqual(room.events.slice(2), ["pickup", "scratch", "pickup", "scratch"]);
});

test("the records leave a press alone while a toy is held, on a carried toy and on a slot without a record", () => {
  const room = familyRoom();
  room.scene.dataset.heldToy = "ball";
  room.press([220, 20], 1000);
  delete room.scene.dataset.heldToy;
  room.pressOn(room.carried, [220, 20]);
  // Slot 3 shows nothing: there are three songs.
  room.press([260, 60], 1000);
  assert.deepEqual([room.events, room.pending(), room.scene.dataset.heldToy], [[], 0, undefined]);
  assert.deepEqual(room.slots.map(room.shown), [true, true, true, false]);
});

test("a thrown Record Player rises into the upper world boundary during its drop frames and lands inside the room", () => {
  const room = familyRoom();
  room.scene.children[0].dataset.roomMaterials = "0000,0000,0000";
  const player = room.doc.getElementById("record-player");
  room.press([80, 180], 29);
  room.move([80, 40], 31);
  room.release([80, 40], 32);
  let minTop = Infinity;
  for (let tick = 0; tick < 4; tick++) {
    room.update();
    const [, top] = player.dataset.drawRect.split(",").map(Number);
    minTop = Math.min(minTop, top);
  }
  assert.ok(minTop < 0, `expected Record Player to rise above y = 0 during drop frames, got ${minTop}`);
  room.update(80);
  const [left, top, right, bottom] = player.dataset.drawRect.split(",").map(Number);
  assert.equal(player.dataset.fall, undefined);
  assert.ok(left >= 0 && top >= 0 && right <= 400 && bottom <= 300);
});

test("the record cabinet mask blocks hovers and pickups over the covered right edge while leaving the exposed slot clickable", () => {
  const room = familyRoom({house: true, mask: [272, 0, 295, 100]});
  // Pressing on the masked right edge of slot 1 ([250, 10, 280, 40]) does not grab the disc behind the cabinet post.
  room.press([275, 20], 1000);
  assert.deepEqual([room.events, room.scene.dataset.heldToy], [[], undefined]);
  assert.equal(room.shown(room.slots[1]), true);
  // Pressing on the exposed left portion of slot 1 takes the disc normally.
  room.press([260, 20], 1030);
  assert.deepEqual(room.events, ["pickup"]);
  assert.equal(room.shown(room.slots[1]), false);
});

test("the record cabinet supports mouse-wheel scrolling, song search and custom song refresh", () => {
  const memory = new Map();
  const storage = memoryStorage(memory);
  addRecord(storage, "Alpha.mid", song());
  addRecord(storage, "Beta.mid", song());
  const room = familyRoom({storage, memory, search: true});
  const {input, clearBtn, empty} = room.searchControls;
  // Five songs across a 2x2 cabinet give limit 2, starting at scroll position 1 (shows rows 1 and 2).
  // Wheel up over the cabinet moves silently to position 0.
  let prevented = false;
  room.scene.dispatchEvent({type: "wheel", target: room.scene, clientX: 240, clientY: 20, deltaY: -100, deltaMode: 0,
                            timeStamp: 100, preventDefault() { prevented = true; }});
  assert.equal(prevented, true);
  assert.equal(room.slots[0].querySelector("title").textContent, 'Song: "One"');
  // Searching for "beta" filters the cabinet to Beta.mid in slot 0 and lets the hand take it.
  input.value = "beta";
  input.dispatchEvent({type: "input", bubbles: true});
  assert.equal(empty.hidden, true);
  assert.deepEqual(room.slots.map(room.shown), [true, false, false, false]);
  assert.equal(room.slots[0].querySelector("title").textContent, 'Song: "Beta"');
  // Taking the filtered song from slot 0 puts Beta in the hand.
  room.press([220, 20], 1000);
  room.cancel(1010);
  assert.equal(room.events.at(-1), "pickup");
  // Removing Beta.mid while the search is active refreshes the cabinet and shows the empty status badge.
  removeRecord(storage, "Beta.mid");
  room.doc.dispatchEvent({type: "babyz-records-changed", bubbles: true});
  assert.deepEqual(room.slots.map(room.shown), [false, false, false, false]);
  assert.equal(empty.hidden, false);
  // Clearing restores the remaining songs.
  clearBtn.dispatchEvent({type: "click", bubbles: true});
  assert.deepEqual([input.value, empty.hidden], ["", true]);
  assert.deepEqual(room.slots.map(room.shown), [true, true, true, true]);
});
