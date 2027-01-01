// Unit tests for the Baby Creator Studio (web/babyz/baby-creator.mjs), empty first-start house
// flow, Petz-style Clean Up Toyz ledge/wall helpers, cabinet-mounted closet search toggles, and
// shared Petz phone controls in Babyz Reframed (web/babyz/phone-controls.mjs).
import assert from "node:assert/strict";
import test from "node:test";
import {cacheText} from "../../web/babyz/adoption-cache.mjs";
import {adoptionSave} from "../../web/babyz/adoption-save.mjs";
import {
  buildCreatorSections,
  creatorDefaultState,
  effectiveCreatorAppearance,
  extractCatalogHairstyles,
  isCareCustom,
  isVisualCustom,
  resolveCreatorOutfit,
} from "../../web/babyz/baby-creator.mjs";
import {readCareFields, readSavedCare} from "../../web/babyz/care-fields.mjs";
import {bindCloset, bindClosetSearch, onSceneLedge} from "../../web/babyz/closet.mjs";
import {BABYZ_PHONE_VIEW_KEY, BABYZ_TOUCH_HOLD_MS, bindBabyzPhoneControls} from "../../web/babyz/phone-controls.mjs";
import {readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {parseLinezText, savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {isStockHouseEmpty} from "../../web/babyz/storage.mjs";
import {BABY_NAMES, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

function makeCreatorCacheFixture() {
  const rows = [];
  const addRun = list => {
    const start = rows.length;
    rows.push(...list);
    return Array.from({length: list.length}, (_, i) => start + i);
  };
  const textures = addRun([
    "\\art\\autobuild\\B_Blond1.bmp\t0",
    "\\art\\autobuild\\B_DarkBrown1.bmp\t0",
  ]);
  const baseLines = Array.from({length: 120}, (_, i) => {
    if (i === 35 || i === 36) return "245, 45, 0, 0, 2, 0, 8, -1";
    if (i === 68 || i === 69) return "244, 110, 0, 0, 3, 0, 8, -1";
    if (i >= 37 && i <= 46) return "194, 194, 0, 0, -1, 0, 8, -1";
    return "45, 45, 0, 0, -1, 0, 8, -1";
  });
  const baseRun = addRun(baseLines);
  const fixedAdded = Array.from({length: 18}, (_, i) =>
    `63, ${i}, 0, 0, 45, 45, 0, 0, 1, -1, 12, 8, 0, -1, -1`);
  const pigtailHair = [
    "63, -20, -10, 0, 70, 70, 0, 0, 1, 2, 10, 8, 0, -1, -1",
    "63, 20, -10, 0, 70, 70, 0, 0, 1, 2, 10, 8, 0, -1, -1",
    ...Array.from({length: 8}, (_, i) => `63, ${i * 3}, -18, 0, 181, 181, 0, 2, 1, -1, 18, 8, 0, 0, -1`),
  ];
  const crownHair = Array.from({length: 7}, (_, i) =>
    `63, ${i * 2}, -20, 0, 12, 12, 0, 2, 1, -1, 16, 8, 0, 1, -1`);
  const fixedAddedRun = addRun(fixedAdded);
  const pigtailRun = addRun(pigtailHair);
  const crownRun = addRun(crownHair);

  const leadingLines = addRun(Array.from({length: 68}, (_, i) =>
    i < 8 ? `${37 + i}, ${38 + i}, 0, 194, 194, 194, 100, 100, -1, 0` : `0, ${1 + (i % 10)}, 0, 45, 45, 45, 100, 100, -1, 0`));
  const crownLines = addRun(Array.from({length: 6}, (_, i) =>
    `${138 + i}, ${139 + i}, 2, 12, 12, 12, 100, 100, -1, 0`));
  const trailingLines = addRun([
    "10, 11, 0, 45, 45, 45, 100, 100, -1, 0",
    "12, 13, 0, 45, 45, 45, 100, 100, -1, 0",
    "14, 15, 0, 45, 45, 45, 100, 100, -1, 0",
    "16, 17, 0, 45, 45, 45, 100, 100, -1, 0",
  ]);
  const dormant = Array.from({length: 17}, (_, i) =>
    `${10 + i}, -12, 0.0, 0.0, -1.0, 221, -1, 1, -1, -1, -1, 0`);
  const paintsWg = addRun([
    ...dormant,
    "63, 85, 0.0, -0.7, -0.7, 181, -1, 2, -1, -1, 0, 0",
    "8, 26, 0.2, 0.0, -0.98, 46, -1, 3, -1, -1, -1, 0",
    "9, 26, -0.2, 0.0, -0.98, 46, -1, 3, -1, -1, -1, 0",
  ]);
  const paintsWb = addRun(dormant);

  const metaRuns = {
    "num ballz": addRun(["120"]),
    "lnz version": addRun(["2"]),
    species: addRun(["3"]),
    "default scales": addRun(["100", "100"]),
    "head rotation limits": addRun(["40", "40"]),
    "head tilt limits": addRun(["25", "25"]),
    "head shot": addRun(["1123", "0", "0", "85", "65"]),
    "256 eyelid color": addRun(["45, -1"]),
    "key balls": addRun(["63", "63", "0", "70"]),
    "head balls": addRun(["8", "9", "35", "36", "63", "68", "69", "83"]),
    eyes: addRun(["35, 68", "36, 69"]),
    "thin/fat": addRun(["0, -10, 20"]),
    "eyelash info": addRun([
      "4, 5, 6, 5, 4, -1", "15", "50", "244",
      "37, 39, 41, 43, 45, -1", "38, 40, 42, 44, 46, -1",
    ]),
  };

  const runs = [];
  const pushRun = indices => {
    runs.push(indices);
    return runs.length - 1;
  };
  const master = {};
  for (const [key, indices] of Object.entries(metaRuns)) {
    master[key] = [pushRun(indices)];
  }
  const texIdx = pushRun(textures);
  const baseIdx = pushRun(baseRun);
  const fixedAddIdx = pushRun(fixedAddedRun);
  const pigIdx = pushRun(pigtailRun);
  const crownIdx = pushRun(crownRun);
  const leadIdx = pushRun(leadingLines);
  const crownLineIdx = pushRun(crownLines);
  const trailIdx = pushRun(trailingLines);
  const paintWgIdx = pushRun(paintsWg);
  const paintWbIdx = pushRun(paintsWb);

  return {
    rows,
    runs,
    master,
    forms: {
      WG: {
        "texture list": [texIdx],
        "ballz info": [baseIdx],
        "add ball": [fixedAddIdx, pigIdx],
        linez: [leadIdx, trailIdx],
        "paint ballz": [paintWgIdx],
      },
      WB: {
        "texture list": [texIdx],
        "ballz info": [baseIdx],
        "add ball": [fixedAddIdx, crownIdx],
        linez: [leadIdx, crownLineIdx, trailIdx],
        "paint ballz": [paintWbIdx],
      },
    },
  };
}

function tinyIndexedPortrait() {
  const headerSize = 40;
  const paletteSize = 256 * 4;
  const width = 200, height = 150;
  const bytes = new Uint8Array(headerSize + paletteSize + width * height);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, headerSize, true);
  view.setInt32(4, width, true);
  view.setInt32(8, height, true);
  view.setUint16(12, 1, true);
  view.setUint16(14, 8, true);
  view.setUint32(20, width * height, true);
  view.setUint32(32, 0, true);
  bytes.fill(177, headerSize + paletteSize);
  return bytes;
}

class DomNode extends EventTarget {
  constructor(tag, {id = "", dataset = {}, attrs = {}, textContent = "", value = "", hidden = false, ownerDocument = null} = {}) {
    super();
    this.tagName = String(tag).toUpperCase();
    this.id = id;
    this.dataset = {...dataset};
    this.attrs = {...attrs};
    this.style = {
      setProperty(k, v) { this[k] = v; },
      removeProperty(k) { delete this[k]; },
    };
    this.children = [];
    this.parent = null;
    this.ownerDocument = ownerDocument;
    this.textContent = textContent;
    this.value = value;
    this.hidden = hidden;
    this.disabled = false;
    this.scrollLeft = 0;
    this.scrollTop = 0;
    this.clientWidth = 390;
    this.clientHeight = 292;
    this.classList = {
      values: new Set(),
      add(...names) { for (const n of names) this.values.add(n); },
      remove(...names) { for (const n of names) this.values.delete(n); },
      contains(n) { return this.values.has(n); },
      toggle(n, f) {
        const on = f === undefined ? !this.values.has(n) : Boolean(f);
        if (on) this.values.add(n);
        else this.values.delete(n);
        return on;
      },
    };
  }
  get parentElement() { return this.parent; }
  get parentNode() { return this.parent; }
  append(...items) {
    for (const item of items) {
      if (!item || typeof item === "string") continue;
      item.remove?.();
      item.parent = this;
      this.children.push(item);
    }
  }
  appendChild(child) { this.append(child); return child; }
  after(node) {
    if (!this.parent) return;
    node.remove?.();
    node.parent = this.parent;
    const idx = this.parent.children.indexOf(this);
    this.parent.children.splice(idx + 1, 0, node);
  }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this);
    this.parent = null;
  }
  focus() { if (this.ownerDocument) this.ownerDocument.activeElement = this; }
  blur() { if (this.ownerDocument?.activeElement === this) this.ownerDocument.activeElement = null; }
  click() { this.dispatchEvent(new Event("click", {bubbles: true, cancelable: true})); }
  setAttribute(name, val) {
    const str = String(val);
    if (name === "id") this.id = str;
    else if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, l) => l.toUpperCase());
      this.dataset[key] = str;
    } else this.attrs[name] = str;
  }
  getAttribute(name) {
    if (name === "id") return this.id || null;
    if (name === "style") return this.attrs.style ?? "";
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, l) => l.toUpperCase());
      return key in this.dataset ? this.dataset[key] : null;
    }
    return this.attrs[name] ?? null;
  }
  hasAttribute(name) { return this.getAttribute(name) !== null; }
  removeAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, l) => l.toUpperCase());
      delete this.dataset[key];
    } else delete this.attrs[name];
  }
  contains(other) {
    for (let cur = other; cur; cur = cur.parent) if (cur === this) return true;
    return false;
  }
  descendants() { return this.children.flatMap(c => [c, ...c.descendants()]); }
  matches(selector) {
    if (selector.includes(",")) return selector.split(",").some(part => this.matches(part));
    const s = selector.trim();
    if (s === ":not([hidden])") return !this.hidden;
    if (s === "section.house-room:not([hidden]) .room-viewport") {
      return (this.attrs.class ?? "").split(" ").includes("room-viewport") &&
        Boolean(this.parent && !this.parent.hidden && (this.parent.attrs.class ?? "").includes("house-room"));
    }
    const tokens = s.match(/(?::not\(\[hidden\]\)|\[[^\]]+\]|\.[^.[\s:]+|#[^.[\s:]+|[a-zA-Z][\w-]*)/g);
    if (!tokens || tokens.join("") !== s) return false;
    return tokens.every(tok => {
      if (tok === ":not([hidden])") return !this.hidden;
      if (tok.startsWith(".")) return (this.attrs.class ?? "").split(/\s+/).includes(tok.slice(1));
      if (tok.startsWith("#")) return this.id === tok.slice(1);
      if (tok.startsWith("[")) {
        const m = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(tok);
        if (!m) return false;
        const val = this.getAttribute(m[1]);
        return val !== null && (m[2] === undefined || val === m[2]);
      }
      return this.tagName === tok.toUpperCase();
    });
  }
  closest(selector) {
    for (let cur = this; cur; cur = cur.parent) if (cur.matches?.(selector)) return cur;
    return null;
  }
  querySelectorAll(selector) { return this.descendants().filter(n => n.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  getBoundingClientRect() { return {left: 0, top: 0, right: this.clientWidth, bottom: this.clientHeight, width: this.clientWidth, height: this.clientHeight}; }
}

function makeMiniDoc({width = 390, height = 844, coarse = true} = {}) {
  const timers = [];
  const win = Object.assign(new EventTarget(), {
    innerWidth: width,
    innerHeight: height,
    navigator: {maxTouchPoints: coarse ? 1 : 0},
    CustomEvent,
    Event,
    PointerEvent: Event,
    MouseEvent: Event,
    matchMedia: query => ({
      matches: query.includes("coarse") ? win.coarse : false,
      addEventListener() {},
      removeEventListener() {},
    }),
    setTimeout(fn, ms) {
      const entry = {fn, ms, cleared: false};
      timers.push(entry);
      return timers.length;
    },
    clearTimeout(id) {
      if (timers[id - 1]) timers[id - 1].cleared = true;
    },
  });
  win.coarse = coarse;
  const doc = Object.assign(new EventTarget(), {
    defaultView: win,
    fullscreenEnabled: true,
    fullscreenElement: null,
    activeElement: null,
    hidden: false,
    createElement(tag) { return new DomNode(tag, {ownerDocument: doc}); },
    createElementNS(_, tag) { return new DomNode(tag, {ownerDocument: doc}); },
  });
  const html = new DomNode("html", {ownerDocument: doc});
  html.requestFullscreen = () => Promise.resolve();
  Object.defineProperty(html, "clientWidth", {configurable: true, get: () => win.innerWidth});
  Object.defineProperty(html, "clientHeight", {configurable: true, get: () => win.innerHeight});
  const body = new DomNode("body", {ownerDocument: doc});
  html.append(body);
  doc.documentElement = html;
  doc.body = body;
  doc.getElementById = id => html.descendants().find(n => n.id === id) ?? null;
  doc.querySelectorAll = sel => html.querySelectorAll(sel);
  doc.querySelector = sel => html.querySelector(sel);
  return {doc, win, timers};
}

test("Baby Creator compiles custom anatomy, hair, heterochromia, proportions, freckles and long-name saves cleanly", async () => {
  const cache = makeCreatorCacheFixture();
  const styles = extractCatalogHairstyles(cache);
  assert.deepEqual(styles.map(s => s.id), ["spiky_crown", "side_pigtails"]);
  assert.equal(styles.find(s => s.id === "side_pigtails").hasTies, true);

  const state = creatorDefaultState();
  assert.equal(isVisualCustom(state), false);
  assert.equal(isCareCustom(state), false);

  const catalog = {
    "White Diaper": {kind: 1, slot: 0, path: "\\Resource\\Clothes\\White Diaper.clo", balls: [], paintBalls: []},
    "Yellow TShirt": {kind: 6, slot: 3, path: "\\Resource\\Clothes\\Yellow TShirt.clo", balls: [], paintBalls: []},
    "Diamond Shorts": {kind: 5, slot: 1, path: "\\Resource\\Clothes\\Diamond Shorts.clo", balls: [], paintBalls: []},
    "Yellow Socks": {kind: 7, slot: 6, path: "\\Resource\\Clothes\\Yellow Socks.clo", balls: [], paintBalls: []},
  };
  const outfits = {
    girl: {full: [["Yellow TShirt", "Diamond Shorts", "Yellow Socks"]], mix: [["Yellow TShirt"], ["Diamond Shorts"], ["Yellow Socks"], [], []]},
    boy: {full: [["Yellow TShirt", "Diamond Shorts"]], mix: [["Yellow TShirt"], ["Diamond Shorts"], ["Yellow Socks"], [], []]},
  };
  const cuState = {...creatorDefaultState(), appearance: ""};
  assert.equal(effectiveCreatorAppearance(cuState), "");
  assert.equal(resolveCreatorOutfit(cuState, outfits, catalog), null);

  const mixState = {
    ...creatorDefaultState(),
    appearance: "WG",
    outfitMode: "mix",
    wardrobeSlots: {diaper: "", top: "Yellow TShirt", bottom: "Diamond Shorts", socks: "Yellow Socks", hat: "", glasses: "", accessory: ""},
  };
  assert.deepEqual(resolveCreatorOutfit(mixState, outfits, catalog).worn, ["Yellow TShirt", "Diamond Shorts", "Yellow Socks"]);

  Object.assign(state, {
    appearance: "WB",
    seed: 4242,
    skinColor: 208,
    lipColor: 221,
    hairstyle: "side_pigtails",
    hairColor: "ginger",
    hairTieColor: 108,
    hairScale: 120,
    irisColor: 95,
    heterochromia: true,
    irisRightColor: 149,
    headScale: 112,
    feetScale: 108,
    bodyScale: 95,
    cheekSize: 4,
    noseSize: 2,
    eyelashes: "long",
    lashCurl: 24,
    rosyCheeks: "rosy",
    freckles: "both",
    stages: [7, 4, 5, 7],
    age: 18,
    energy: 82,
    fullness: 76,
    favoriteFood: 111,
    dislikedFood: 112,
    favoriteToy: 105,
    loadType: 3,
  });
  assert.equal(isVisualCustom(state), true);
  assert.equal(isCareCustom(state), true);

  const sections = buildCreatorSections(cache, state, styles);
  const compiled = cacheText(sections);
  const parsedLnz = parseLinezText(compiled.text);
  assert.deepEqual(parsedLnz.enlargement, {head: 112, feet: 108});
  assert.deepEqual(parsedLnz.scales, {points: 95, balls: 95});
  assert.equal(parsedLnz.balls[68][0], 244);
  assert.equal(parsedLnz.balls[68][1], 95);
  assert.equal(parsedLnz.balls[69][0], 244);
  assert.equal(parsedLnz.balls[69][1], 149);
  const dormantCount = compiled.paint.filter(row => row[1] < 0).length;
  assert.equal(dormantCount, 17);
  assert.ok(compiled.paint.every(row => row[8] === -1));

  const longName = `${BABY_NAMES.kept} ${BABY_NAMES.visitor}`;
  assert.ok(longName.length > 12);
  const id = await sha256(new TextEncoder().encode(longName));
  const savedTime = 1_750_000_000;
  const bytes = adoptionSave({
    id,
    baby: {
      name: longName,
      room: "Playroom",
      house: true,
      care: {
        fullness: state.fullness, fatness: 55, sickness: 0, medicine: 0, illness: 0, chickenPox: 0,
        energy: state.energy, lastMealTime: savedTime, savedTime,
      },
      adoptedTime: savedTime,
      initialFatness: 55,
      appearance: "WB",
      seed: state.seed,
      loadType: state.loadType,
      dislikedFood: state.dislikedFood,
    },
    development: {stages: state.stages, minutes: 0, days: 0, age: state.age, visits: 1, day: 120},
    favoriteFood: {concept: state.favoriteFood, time: savedTime},
    favoriteToy: {concept: state.favoriteToy, time: savedTime},
    clothes: resolveCreatorOutfit(mixState, outfits, catalog),
  }, {
    cache,
    sections,
    portrait: tinyIndexedPortrait(),
    catalog,
    words: [],
    allowLongName: true,
  });

  const parts = readBabySaveParts(bytes);
  assert.equal(parts.name, longName);
  assert.equal(parts.loadType, 3);
  const layout = savedBabyLayout(bytes);
  assert.ok(layout);
  const care = readCareFields(bytes);
  assert.equal(care.energy, 82);
  assert.equal(care.fullness, 76);
  assert.equal(care.age, 18);
  const savedCare = readSavedCare(bytes, layout.spotLists);
  assert.deepEqual(savedCare.development.stages, [7, 4, 5, 7]);
  assert.equal(savedCare.illness.spots, null);
});

test("fresh stock house starts empty when #house-first-start is present while legacy starter pages stay intact", async () => {
  const starterId = await sha256(new TextEncoder().encode("starter"));
  const care = {
    energy: 50, fullness: 50, fatness: 50, lastMealTime: 1000, savedTime: 1000,
    sickness: 0, medicine: 0, illness: 0, chickenPox: 0,
  };
  const fresh = memoryStorage();
  assert.equal(isStockHouseEmpty(fresh, starterId, {emptyFirstStart: true}), true);
  assert.equal(isStockHouseEmpty(fresh, starterId, {emptyFirstStart: false}), false);

  const withStarter = memoryStorage([
    [`babyz:adoption:${starterId}`, JSON.stringify({version: 1, name: BABY_NAMES.kept, room: "Playroom", care})],
  ]);
  assert.equal(isStockHouseEmpty(withStarter, starterId, {emptyFirstStart: true}), false);

  const atGrandma = memoryStorage([
    [`babyz:adoption:${starterId}`, JSON.stringify({version: 1, name: BABY_NAMES.kept, room: "Playroom", care})],
    [`babyz:grandma:${starterId}`, "1"],
    ["babyz:house-baby", ""],
  ]);
  assert.equal(isStockHouseEmpty(atGrandma, starterId, {emptyFirstStart: true}), true);
});

test("onSceneLedge recognizes toys resting on room short ledges and cabinet-mounted closet search toggles cleanly", () => {
  const {doc} = makeMiniDoc();
  const scene = new DomNode("div", {attrs: {class: "scene"}, dataset: {room: "Attic"}, ownerDocument: doc});
  const babyUse = new DomNode("use", {dataset: {houseBaby: "", roomFloors: "", roomLedges: "158,90,313,110;433,161,580,181"}, ownerDocument: doc});
  scene.append(babyUse);
  doc.body.append(scene);

  assert.equal(onSceneLedge(scene, [180, 60, 230, 90]), true);
  assert.equal(onSceneLedge(scene, [180, 500, 230, 540]), false);

  const closetSvg = new DomNode("svg", {
    id: "attic-closet",
    dataset: {slots: "0,0,40,40", columns: "1", limit: "2", position: "0"},
    ownerDocument: doc,
  });
  const search = new DomNode("search", {id: "attic-closet-search", attrs: {class: "closet-search"}, dataset: {closetSearch: "attic-closet"}, ownerDocument: doc});
  const toggle = new DomNode("button", {attrs: {class: "closet-search-toggle", "aria-expanded": "false"}, dataset: {closetSearchToggle: ""}, ownerDocument: doc});
  const panel = new DomNode("span", {attrs: {class: "closet-search-bar"}, dataset: {closetSearchPanel: ""}, hidden: true, ownerDocument: doc});
  const input = new DomNode("input", {ownerDocument: doc});
  const clear = new DomNode("button", {dataset: {closetSearchClear: ""}, hidden: true, ownerDocument: doc});
  const empty = new DomNode("output", {dataset: {closetSearchEmpty: "attic-closet-search"}, hidden: true, ownerDocument: doc});
  panel.append(input, clear);
  search.append(toggle, panel);
  scene.append(closetSvg, search, empty);

  const closet = bindCloset(doc, closetSvg, {
    slots: [[0, 0, 40, 40]],
    catalog: [
      {entry: 0, name: "Blue Pillow", item: "blue-pillow", frames: [0]},
      {entry: 1, name: "White Pillow", item: "white-pillow", frames: [0]},
    ],
  });
  bindClosetSearch(doc, search);

  assert.equal(panel.hidden, true);
  toggle.click();
  assert.equal(panel.hidden, false);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");

  input.value = "Blue";
  input.dispatchEvent(new Event("input"));
  assert.equal(closet.filterCount(), 1);
  assert.equal(search.dataset.filtering, "true");
  assert.equal(empty.hidden, true);

  input.value = "Nonexistent";
  input.dispatchEvent(new Event("input"));
  assert.equal(closet.filterCount(), 0);
  assert.equal(empty.hidden, false);

  const esc = Object.assign(new Event("keydown", {bubbles: true, cancelable: true}), {key: "Escape"});
  search.dispatchEvent(esc);
  assert.equal(input.value, "");
  assert.equal(closet.filterCount(), null);
  assert.equal(search.hasAttribute("data-filtering"), false);
  assert.equal(panel.hidden, true);

  // Off-target mobile touch-adjustment redirect onto toggle lets pointerdown pass through and ignores click.
  toggle.getBoundingClientRect = () => ({left: 254, top: 62, right: 264, bottom: 72, width: 10, height: 10});
  let stoppedOffTarget = false;
  const offDown = new Event("pointerdown", {bubbles: true, cancelable: true});
  Object.defineProperties(offDown, {
    target: {value: toggle},
    clientX: {value: 258},
    clientY: {value: 54},
    stopPropagation: {value() { stoppedOffTarget = true; }},
  });
  search.dispatchEvent(offDown);
  assert.equal(stoppedOffTarget, false);
  const offClick = new Event("click", {bubbles: true, cancelable: true});
  Object.defineProperty(offClick, "detail", {value: 1});
  toggle.dispatchEvent(offClick);
  assert.equal(panel.hidden, true);

  // Keyboard Enter on role="button" toggle opens the popover.
  const enterKey = Object.assign(new Event("keydown", {bubbles: true, cancelable: true}), {key: "Enter"});
  toggle.dispatchEvent(enterKey);
  assert.equal(panel.hidden, false);
});

test("bindBabyzPhoneControls wires Petz touch bar, 500ms hold-to-lift, portrait/landscape layout, car D-pad and Debug override", () => {
  const {doc, win, timers} = makeMiniDoc({width: 390, height: 844, coarse: true});
  const house = new DomNode("main", {id: "babyz-house", attrs: {style: "--room-w:1024; --room-h:768"}, ownerDocument: doc});
  const toolbar = new DomNode("header", {id: "house-toolbar", ownerDocument: doc});
  const backupBtn = new DomNode("button", {id: "house-backup-now", dataset: {portCommand: "back-up-now"}, ownerDocument: doc});
  const fullBtn = new DomNode("button", {id: "house-fullscreen", dataset: {portCommand: "full-screen"}, ownerDocument: doc});
  toolbar.append(backupBtn, fullBtn);
  const section = new DomNode("section", {attrs: {class: "house-room"}, dataset: {room: "Playroom"}, ownerDocument: doc});
  const viewport = new DomNode("div", {attrs: {class: "room-viewport"}, ownerDocument: doc});
  const scene = new DomNode("div", {attrs: {class: "scene"}, dataset: {room: "Playroom"}, ownerDocument: doc});
  const spot = new DomNode("div", {id: "floor-spot", ownerDocument: doc});
  scene.append(spot);
  viewport.append(scene);
  section.append(viewport);
  house.append(toolbar, section);
  doc.body.append(house);

  const storage = memoryStorage();
  const arrows = [];
  doc.babyzSetTouchCarArrow = (code, held) => arrows.push([code, held]);

  const phone = bindBabyzPhoneControls(doc, {view: win, storage});
  assert.ok(phone);
  const touchBar = doc.getElementById("babyz-touch-bar");
  assert.ok(touchBar);
  assert.equal(phone.mobile.visible, true);

  const allButtons = () => touchBar.querySelectorAll("button");
  const roomModeBtn = touchBar.querySelector('[data-phone-room-mode="true"]');
  assert.equal(roomModeBtn.textContent, "Scale to Screen");
  const zoomInBtn = allButtons().find(b => b.textContent === "+");
  roomModeBtn.click();
  assert.equal(storage.getItem(BABYZ_PHONE_VIEW_KEY), "native");
  assert.equal(roomModeBtn.textContent, "Native Room");
  zoomInBtn.click();
  assert.equal(phone.zoom, 1.25);

  win.innerWidth = 844;
  win.innerHeight = 390;
  win.dispatchEvent(new Event("resize"));
  assert.equal(doc.body.dataset.babyzPhoneSide, "true");
  assert.equal(touchBar.style.width, "148px");
  assert.equal(touchBar.style.padding, "6px 3px");

  const arrowToggle = allButtons().find(b => b.textContent === "Arrow keys");
  assert.equal(arrowToggle.hidden, true);
  doc.dispatchEvent(new CustomEvent("babyz-toy-car-visibility", {detail: {shown: true}}));
  assert.equal(arrowToggle.hidden, false);
  arrowToggle.click();
  const upBtn = touchBar.querySelector('button[aria-label="up"]');
  const downEv = new Event("pointerdown", {cancelable: true});
  Object.defineProperties(downEv, {button: {value: 0}, pointerId: {value: 1}});
  upBtn.dispatchEvent(downEv);
  const upEv = new Event("pointerup");
  Object.defineProperties(upEv, {pointerId: {value: 1}});
  upBtn.dispatchEvent(upEv);
  assert.deepEqual(arrows, [[38, true], [38, false]]);

  let rightTapPresses = 0;
  spot.addEventListener("pointerdown", e => {
    if (e.babyzRightTap) rightTapPresses++;
  });
  const holdStart = new Event("pointerdown", {cancelable: true});
  Object.defineProperties(holdStart, {
    pointerType: {value: "touch"},
    isPrimary: {value: true},
    pointerId: {value: 7},
    clientX: {value: 120},
    clientY: {value: 160},
    target: {value: spot},
  });
  doc.dispatchEvent(holdStart);
  const holdTimer = timers.findLast(t => t.ms === BABYZ_TOUCH_HOLD_MS && !t.cleared);
  assert.ok(holdTimer);
  holdTimer.fn();
  assert.equal(rightTapPresses, 1);

  win.coarse = false;
  phone.touchControls.set(false);
  assert.equal(phone.mobile.visible, false);
  phone.touchControls.set(true);
  assert.equal(phone.mobile.visible, true);
});
