// Petz Reframed Carrying Case in Babyz Reframed (web/babyz/petz-case.mjs, web/babyz/petz-case-popup.mjs,
// web/shared/browser-petz-case-bridge.js): cross-game Adopted Petz discovery and portrait transparency,
// slot/paging/admission framework with take-out disabled in Babyz, seamless handoff with Babyz ToyChests,
// Size 0/1/2 layout and controls, Petz Door Locked + LockA animation, searchable 3x3 ToyzA catalog and stowed
// room toys, right-click Search / Menu Bar options, Tools > Toy Case lock manager, and classic Pick A Pet popup.
import assert from "node:assert/strict";
import {randomInt} from "node:crypto";
import test from "node:test";
import {bindToyChest} from "../../web/babyz/chest.mjs";
import {
  BABYZ_PETZ_CASE_ENABLED_KEY,
  BABYZ_PETZ_CASE_HIDE_MENU_KEY,
  BABYZ_PETZ_CASE_HIDE_SEARCH_KEY,
  BABYZ_PETZ_CASE_LOCKS_KEY,
  BABYZ_PETZ_DOOR_LOCKED_KEY,
} from "../../web/babyz/case-skins.mjs";
import {bindPetzCase, fitCasePreviewBounds} from "../../web/babyz/petz-case.mjs";
import {
  PETZ_BLOBS_DATABASE,
  PETZ_HEADS_DATABASE,
  PETZ_PORTRAIT_COVERAGE_DATABASE,
  createPetzCaseFramework,
  inspectCrossGamePet,
  readAdoptedPetzRoster,
} from "../../web/shared/browser-petz-case-bridge.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {memoryStorage, sha256} from "./kept-baby-fixture.mjs";

const letters = count => Array.from({length: count}, () => String.fromCharCode(97 + randomInt(26))).join("");
const encoder = new TextEncoder();

// Single role-based fixture that assigns synthetic names, breeds, species paths, and traits once per role.
const PET_ROLES = Object.freeze({
  leadCat: Object.freeze({
    name: "C" + letters(5),
    breed: "Calico",
    path: "\\Resource\\Catz\\Calico.cat",
    speciesCode: 0,
    female: true,
    neglect: 12,
    age: 100,
    dependent: false,
  }),
  buddyDog: Object.freeze({
    name: "D" + letters(5),
    breed: "Bulldog",
    path: "\\Resource\\Dogz\\Bulldog.dog",
    speciesCode: 1,
    female: false,
    neglect: 5,
    age: 80,
    dependent: false,
  }),
  runawayPig: Object.freeze({
    name: "P" + letters(5),
    breed: "Pig",
    path: "\\Resource\\Dogz\\Pig.dog",
    speciesCode: 1,
    female: true,
    neglect: 99,
    age: 100,
    dependent: false,
  }),
  gardenBunny: Object.freeze({
    name: "B" + letters(5),
    breed: "Bunny",
    path: "\\Resource\\Catz\\Bunny.cat",
    speciesCode: 0,
    female: false,
    neglect: 0,
    age: 65,
    dependent: false,
  }),
  dependentKitten: Object.freeze({
    name: "N" + letters(5),
    breed: "Calico",
    path: "\\Resource\\Catz\\Calico.cat",
    speciesCode: 0,
    female: true,
    neglect: 100,
    age: 10,
    dependent: true,
  }),
});

function sum16(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) sum += bytes[i];
  return sum & 0xffff;
}

function writeCString(target, offset, maxBytes, value) {
  const raw = encoder.encode(value);
  const count = Math.min(raw.length, maxBytes - 1);
  target.set(raw.subarray(0, count), offset);
  target[offset + count] = 0;
}

function makePortraitDib({furRgb = [220, 140, 60]} = {}) {
  const width = 108, height = 80, stride = width * 3;
  const dib = new Uint8Array(40 + stride * height);
  const view = new DataView(dib.buffer);
  view.setUint32(0, 40, true);
  view.setInt32(4, width, true);
  view.setInt32(8, height, true);
  view.setUint16(12, 1, true);
  view.setUint16(14, 24, true);
  for (let y = 0; y < height; y++) {
    const srcRow = 40 + (height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      const at = srcRow + x * 3;
      if (x === 0 && y === 0) {
        // Palette entry 4 backdrop pixel RGB(0, 0, 128) -> BGR(128, 0, 0).
        dib[at] = 128;
        dib[at + 1] = 0;
        dib[at + 2] = 0;
      } else {
        dib[at] = furRgb[2];
        dib[at + 1] = furRgb[1];
        dib[at + 2] = furRgb[0];
      }
    }
  }
  return dib;
}

function authoredPet(role, overrides = {}) {
  const spec = {...PET_ROLES[role], ...overrides};
  const headerLen = 0x330;
  const stateLen = 3335 - headerLen;
  const stateMarker = encoder.encode("p.f.magicpetzIII\0");
  const pictureMarker = encoder.encode("PFMAGICPETZIII\0");
  const lnzBlock = Uint8Array.of(0x5b, 0x5d, 0x00, 0xaa, 0xcc, 0xbb, 0x03);

  const appearanceParts = [];
  const pushBytes = arr => appearanceParts.push(arr);
  const pushInt32 = n => {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setInt32(0, n, true);
    appearanceParts.push(b);
  };
  pushBytes(new Uint8Array(10)); // 4 + 6
  pushInt32(512);
  pushBytes(new Uint8Array(512));
  pushInt32(15);
  pushBytes(new Uint8Array(15 * 4));
  pushInt32(512);
  pushBytes(new Uint8Array(512 * 4));
  pushBytes(new Uint8Array(4));
  pushBytes(stateMarker);
  pushBytes(lnzBlock);
  pushBytes(lnzBlock);
  pushBytes(new Uint8Array(4 + 0xdc8));
  pushInt32(0); // 0 extra appearance records
  pushBytes(stateMarker);
  pushBytes(Uint8Array.of(spec.female ? 1 : 0, spec.spayed ? 1 : 0, spec.dependent ? 1 : 0));

  const appearanceLen = appearanceParts.reduce((n, p) => n + p.length, 0);
  const dib = makePortraitDib(spec);
  const dibLenPrefix = new Uint8Array(4);
  new DataView(dibLenPrefix.buffer).setUint32(0, dib.length, true);

  const totalLen = headerLen + stateLen + appearanceLen + pictureMarker.length + 4 + dib.length;
  const bytes = new Uint8Array(totalLen);
  const view = new DataView(bytes.buffer);

  view.setInt16(0, 101, true);
  writeCString(bytes, 2, 0x100, spec.name);
  writeCString(bytes, 0x102, 0x100, spec.breed);
  writeCString(bytes, 0x202, 0x104, spec.path);
  view.setInt32(0x310, spec.speciesCode, true);
  view.setUint32(0x318, 0x0acb0003, true);
  for (let i = 0; i < 16; i++) bytes[0x320 + i] = (i + role.length) & 255;

  bytes.set(stateMarker, headerLen);
  const brainOffset = headerLen + 83 + 0x960;
  view.setInt32(brainOffset + 7 * 4, spec.neglect, true);
  view.setInt32(brainOffset + 8 * 4, spec.age, true);

  let at = headerLen + stateLen;
  for (const part of appearanceParts) {
    bytes.set(part, at);
    at += part.length;
  }
  const payloadEnd = at;
  bytes.set(pictureMarker, at);
  at += pictureMarker.length;
  bytes.set(dibLenPrefix, at);
  at += 4;
  bytes.set(dib, at);

  view.setUint16(0x31e, sum16(bytes.subarray(headerLen, payloadEnd)), true);
  view.setUint16(0x31c, 0, true);
  view.setUint16(0x31c, sum16(bytes.subarray(0, headerLen)), true);

  return {
    role,
    name: spec.name,
    breedName: spec.breed,
    fileName: `${spec.name}.pet`,
    key: `Adopted Petz/${spec.name}.pet`.toLowerCase(),
    label: `${spec.name} the ${spec.breed}`,
    dib,
    bytes,
  };
}

function browserDatabases() {
  const databases = new Map();
  return {
    has: name => databases.has(name),
    open(name, version) {
      const exists = databases.has(name);
      const model = databases.get(name) ?? sharedIndexedDB();
      const inner = model.indexedDB("tab").open(name, version);
      let aborted = false;
      const outer = {
        result: null,
        error: null,
        transaction: {
          abort() {
            aborted = true;
          },
        },
      };
      inner.onupgradeneeded = event => {
        outer.result = inner.result;
        outer.onupgradeneeded?.({oldVersion: exists ? event.oldVersion : 0});
      };
      inner.onsuccess = () => {
        if (aborted) {
          inner.result.close();
          outer.error = new DOMException("Upgrade aborted.", "AbortError");
          outer.onerror?.({preventDefault() {}});
          return;
        }
        databases.set(name, model);
        outer.result = inner.result;
        outer.onsuccess?.();
      };
      return outer;
    },
  };
}

async function seedPetzDatabases(indexedDB, entries) {
  const openCreate = (name, stores) => new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => {
      for (const [storeName, opts] of stores) {
        if (!req.result.objectStoreNames || !req.result.objectStoreNames.contains(storeName)) {
          req.result.createObjectStore(storeName, opts ?? {});
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const headsDb = await openCreate(PETZ_HEADS_DATABASE, [["heads", {keyPath: "key"}]]);
  const blobsDb = await openCreate(PETZ_BLOBS_DATABASE, [["files", {keyPath: "id"}]]);
  const coverageDb = await openCreate(PETZ_PORTRAIT_COVERAGE_DATABASE, [["masks", undefined]]);

  const put = (db, store, value, key) => new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    if (key !== undefined) tx.objectStore(store).put(value, key);
    else tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  let ordinal = 1;
  for (const {pet, directory = "Adopted Petz", mask = null} of entries) {
    const id = await sha256(pet.bytes);
    await put(blobsDb, "files", {id, size: pet.bytes.length, blob: new Blob([pet.bytes])});
    await put(headsDb, "heads", {
      key: `${directory}/${pet.fileName}`.toLowerCase(),
      name: pet.fileName,
      directory,
      id,
      ordinal: ordinal++,
    });
    if (mask) {
      const dibId = await sha256(pet.dib);
      await put(coverageDb, "masks", mask, dibId);
    }
  }
  headsDb.close();
  blobsDb.close();
  coverageDb.close();
}

test("inspectCrossGamePet identifies Cat, Dog, Pig, Bunny, sex, runaway, newborn dependence, and portrait transparency", () => {
  const cat = authoredPet("leadCat");
  const dog = authoredPet("buddyDog");
  const pig = authoredPet("runawayPig");
  const bunny = authoredPet("gardenBunny");
  const newborn = authoredPet("dependentKitten");

  const pCat = inspectCrossGamePet(cat.bytes);
  assert.equal(pCat.name, cat.name);
  assert.equal(pCat.breedName, cat.breedName);
  assert.equal(pCat.label, cat.label);
  assert.equal(pCat.species, "cat");
  assert.equal(pCat.female, true);
  assert.equal(pCat.runaway, false);
  assert.equal(pCat.dependent, false);
  // Top-left RGB(0, 0, 128) backdrop pixel is cleared to alpha 0, while fur pixels stay opaque 255.
  assert.equal(pCat.portrait.width, 108);
  assert.equal(pCat.portrait.height, 80);
  assert.equal(pCat.portrait.data[3], 0);
  assert.equal(pCat.portrait.data[7], 255);

  // With an explicit coverage mask that marks pixel 0 opaque and pixel 1 transparent, the mask wins.
  const mask = new Uint8Array((108 * 80) / 8);
  mask[0] = 0b00000001;
  const masked = inspectCrossGamePet(cat.bytes, mask);
  assert.equal(masked.portrait.data[3], 255);
  assert.equal(masked.portrait.data[7], 0);

  assert.equal(inspectCrossGamePet(dog.bytes).species, "dog");
  assert.equal(inspectCrossGamePet(dog.bytes).female, false);

  const pPig = inspectCrossGamePet(pig.bytes);
  assert.equal(pPig.species, "pig");
  assert.equal(pPig.runaway, true);

  assert.equal(inspectCrossGamePet(bunny.bytes).species, "bunny");

  const pNewborn = inspectCrossGamePet(newborn.bytes);
  assert.equal(pNewborn.dependent, true);
  assert.equal(pNewborn.runaway, false);
});

test("readAdoptedPetzRoster creates no Petz databases when absent and loads independent Adopted Petz when present",
  async () => {
    const emptyDb = browserDatabases();
    const emptyRoster = await readAdoptedPetzRoster({indexedDB: emptyDb});
    assert.deepEqual(emptyRoster, []);
    assert.equal(emptyDb.has(PETZ_HEADS_DATABASE), false);
    assert.equal(emptyDb.has(PETZ_BLOBS_DATABASE), false);
    assert.equal(emptyDb.has(PETZ_PORTRAIT_COVERAGE_DATABASE), false);

    const populatedDb = browserDatabases();
    const cat = authoredPet("leadCat");
    const pig = authoredPet("runawayPig");
    const bunny = authoredPet("gardenBunny");
    const newborn = authoredPet("dependentKitten");
    const archivedDog = authoredPet("buddyDog");
    const coverageMask = new Uint8Array((108 * 80) / 8);
    coverageMask[0] = 0b00000001;

    await seedPetzDatabases(populatedDb, [
      {pet: cat, mask: coverageMask},
      {pet: newborn},
      {pet: archivedDog, directory: "Returned Petz"},
      {pet: pig},
      {pet: bunny},
    ]);

    const roster = await readAdoptedPetzRoster({indexedDB: populatedDb});
    assert.deepEqual(roster.map(entry => entry.label), [cat.label, pig.label, bunny.label]);
    assert.deepEqual(roster.map(entry => entry.species), ["cat", "pig", "bunny"]);
    assert.deepEqual(roster.map(entry => entry.runaway), [false, true, false]);
    // Coverage mask from petz-portrait-coverage kept pixel 0 opaque on cat portrait.
    assert.equal(roster[0].portrait.data[3], 255);
    assert.equal(roster[0].portrait.data[7], 0);
  });

test("createPetzCaseFramework blocks take-out when allowTakeOut is false and manages slots and paging when enabled",
  async () => {
    const cat = authoredPet("leadCat");
    const dog = authoredPet("buddyDog");
    const bunny = authoredPet("gardenBunny");
    const pig = authoredPet("runawayPig");
    const db = browserDatabases();
    await seedPetzDatabases(db, [{pet: cat}, {pet: dog}, {pet: bunny}, {pet: pig}]);

    // Locked mode (Babyz Reframed default).
    const locked = createPetzCaseFramework({allowTakeOut: false, indexedDB: db, broadcast: false});
    const roster = await locked.loadRoster();
    assert.equal(roster.length, 4);
    assert.equal(locked.canTakePetOut(roster[0].key), false);
    assert.deepEqual(await locked.requestTakePetOut(roster[0].key, 0), {
      admitted: false,
      reason: "take-out-disabled",
    });
    assert.deepEqual(locked.visibleSlots(), [null, null]);
    locked.close();

    // Enabled mode (full slot assignment, paging, runaway guard, and gap compaction framework).
    const admitted = [], returned = [];
    const active = createPetzCaseFramework({
      allowTakeOut: true,
      maxPets: 4,
      indexedDB: db,
      broadcast: false,
      onAdmitPet: (pet, slot) => {
        admitted.push([pet.name, slot]);
        return {actorName: pet.name};
      },
      onReturnPet: (pet, slot) => {
        returned.push([pet.name, slot]);
      },
    });
    await active.loadRoster();
    assert.equal(active.length, 2);
    assert.equal(active.canTakePetOut(cat.key), true);

    // Runaway pets are refused even when take-out is enabled.
    assert.deepEqual(await active.requestTakePetOut(pig.key), {admitted: false, reason: "runaway"});

    const res0 = await active.requestTakePetOut(cat.key);
    assert.equal(res0.admitted, true);
    assert.equal(res0.slot, 0);
    assert.equal(active.length, 2);
    assert.deepEqual(await active.requestTakePetOut(cat.key), {admitted: false, reason: "already-out"});

    const res1 = await active.requestTakePetOut(dog.key);
    assert.equal(res1.admitted, true);
    assert.equal(res1.slot, 1);
    assert.equal(active.length, 3);
    assert.equal(active.canScroll(1), true);
    assert.equal(active.canScroll(-1), false);

    assert.equal(active.scroll(1), true);
    assert.equal(active.page, 1);
    assert.deepEqual(active.visibleSlots().map(s => s?.name ?? null), [dog.name, null]);

    const res2 = await active.requestTakePetOut(bunny.key);
    assert.equal(res2.admitted, true);
    assert.equal(res2.slot, 2);
    assert.equal(active.length, 4);

    // Returning slot 0 compacts dog and bunny down to slots 0 and 1.
    assert.equal(await active.returnPetToCase(0), true);
    assert.equal(active.length, 3);
    assert.equal(active.slotAt(0)?.name, dog.name);
    assert.equal(active.slotAt(1)?.name, bunny.name);
    assert.equal(active.slotAt(2), null);

    assert.equal(await active.putAllPetzAway(), 2);
    assert.equal(active.length, 2);
    assert.deepEqual(active.visibleSlots(), [null, null]);
    assert.deepEqual(admitted, [[cat.name, 0], [dog.name, 1], [bunny.name, 2]]);
    assert.equal(returned.length, 3);
    active.close();
  });

// Minimal DOM harness for bindToyChest + bindPetzCase + Pick A Pet popup + Toy Case dialog.
function makeDomNode(tagName, doc, attrs = {}) {
  const attributes = new Map();
  const listeners = new Map();
  const styleProps = {};
  const style = new Proxy(styleProps, {
    get(target, prop) {
      if (prop === "setProperty") {
        return (k, v) => { target[k] = String(v); };
      }
      if (prop === "removeProperty") {
        return k => { delete target[k]; };
      }
      return target[prop] ?? "";
    },
    set(target, prop, value) {
      target[prop] = String(value);
      return true;
    },
  });

  const node = {
    tagName: String(tagName).toUpperCase(),
    ownerDocument: doc,
    id: "",
    className: "",
    type: "",
    value: "",
    checked: false,
    disabled: false,
    hidden: false,
    open: false,
    tabIndex: 0,
    width: 0,
    height: 0,
    dataset: {},
    style,
    children: [],
    parentElement: null,
    _text: "",
    get firstChild() { return node.children[0] ?? null; },
    get childNodes() { return [...node.children]; },
    get isConnected() {
      for (let cur = node; cur; cur = cur.parentElement) {
        if (cur === doc.body) return true;
      }
      return false;
    },
    get textContent() {
      if (node.children.length) return node._text + node.children.map(c => c.textContent).join("");
      return node._text;
    },
    set textContent(v) {
      node._text = String(v);
      for (const c of node.children) c.parentElement = null;
      node.children = [];
    },
    setAttribute(name, val) {
      const text = String(val);
      attributes.set(name, text);
      if (name === "id") node.id = text;
      if (name === "class") node.className = text;
      if (name === "hidden") node.hidden = true;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        node.dataset[camel] = text;
      }
    },
    getAttribute(name) {
      if (name === "id" && node.id) return node.id;
      if (name === "class" && node.className) return node.className;
      return attributes.has(name) ? attributes.get(name) : null;
    },
    hasAttribute(name) {
      if (name === "id" && node.id) return true;
      return attributes.has(name);
    },
    removeAttribute(name) {
      attributes.delete(name);
      if (name === "hidden") node.hidden = false;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        delete node.dataset[camel];
      }
    },
    append(...items) {
      for (const item of items) {
        if (item == null) continue;
        if (typeof item === "string") {
          node._text += item;
          continue;
        }
        item.remove?.();
        item.parentElement = node;
        node.children.push(item);
      }
    },
    appendChild(item) {
      node.append(item);
      return item;
    },
    remove() {
      if (!node.parentElement) return;
      const idx = node.parentElement.children.indexOf(node);
      if (idx >= 0) node.parentElement.children.splice(idx, 1);
      node.parentElement = null;
    },
    contains(target) {
      for (let cur = target; cur; cur = cur.parentElement) {
        if (cur === node) return true;
      }
      return false;
    },
    matches(selector) {
      if (selector === ".scene") return node.className.split(/\s+/).includes("scene");
      if (selector === "[data-chest]") return node.dataset.chest !== undefined;
      if (selector === "[data-chest-items]") return node.hasAttribute("data-chest-items");
      if (selector === "[data-chest-frame]") return node.dataset.chestFrame !== undefined;
      if (selector === "[data-chest-preview]") return node.dataset.chestPreview !== undefined;
      if (selector === "[data-chest-slot]") return node.dataset.chestSlot !== undefined;
      if (selector === '[data-held="true"]') return node.dataset.held === "true";
      if (selector === '[role="menuitem"]') return node.getAttribute("role") === "menuitem";
      if (selector === '[role^="menuitem"]') return String(node.getAttribute("role") ?? "").startsWith("menuitem");
      const toyKindMatch = /^\[data-toy-kind="([^"]+)"\]$/.exec(selector);
      if (toyKindMatch) return node.dataset.toyKind === toyKindMatch[1];
      return false;
    },
    closest(selector) {
      for (let cur = node; cur; cur = cur.parentElement) {
        if (cur.matches?.(selector)) return cur;
      }
      return null;
    },
    querySelectorAll(selector) {
      const out = [];
      const walk = cur => {
        for (const child of cur.children) {
          if (child.matches?.(selector)) out.push(child);
          walk(child);
        }
      };
      walk(node);
      return out;
    },
    querySelector(selector) {
      return node.querySelectorAll(selector)[0] ?? null;
    },
    addEventListener(type, fn, opts) {
      const list = listeners.get(type) ?? [];
      list.push({fn, once: Boolean(opts?.once)});
      listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (list) listeners.set(type, list.filter(entry => entry.fn !== fn));
    },
    dispatchEvent(event) {
      if (!(event instanceof Event)) {
        event.target ??= node;
        event.currentTarget = node;
        event.preventDefault ??= () => { event.defaultPrevented = true; };
        event.stopPropagation ??= () => { event.stopped = true; };
      }
      for (const entry of [...(listeners.get(event.type) ?? [])]) {
        if (entry.once) node.removeEventListener(event.type, entry.fn);
        entry.fn(event);
      }
      return !event.defaultPrevented;
    },
    click() {
      if (node.disabled) return;
      node.dispatchEvent({type: "click", target: node});
    },
    focus() {
      doc.activeElement = node;
    },
    setPointerCapture() {},
    getBoundingClientRect() {
      return {left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768};
    },
    cloneNode() {
      return makeDomNode(tagName, doc, Object.fromEntries(attributes));
    },
  };

  if (node.tagName === "CANVAS") {
    node.getContext = () => ({
      imageSmoothingEnabled: false,
      fillStyle: "",
      strokeStyle: "",
      font: "",
      textAlign: "",
      textBaseline: "",
      clearRect() {},
      fillRect() {},
      strokeRect() {},
      drawImage() {},
      fillText() {},
      save() {},
      restore() {},
      translate() {},
      scale() {},
      beginPath() {},
      rect() {},
      clip() {},
      moveTo() {},
      lineTo() {},
      stroke() {},
      createImageData: (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
      putImageData() {},
      getImageData: (x, y, w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
    });
  }

  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function createCaseHarness({storage = memoryStorage(), indexedDB = browserDatabases()} = {}) {
  const timers = [];
  const docListeners = new Map();
  const winListeners = new Map();
  const view = {
    innerWidth: 1024,
    innerHeight: 768,
    localStorage: storage,
    indexedDB,
    Math: {random: () => 0},
    Event,
    CustomEvent,
    requestAnimationFrame: fn => { fn(); return 1; },
    cancelAnimationFrame() {},
    setTimeout(fn, ms = 0) {
      const task = {fn, ms, active: true};
      timers.push(task);
      return task;
    },
    clearTimeout(task) {
      if (task) task.active = false;
    },
    addEventListener(type, fn) {
      const list = winListeners.get(type) ?? [];
      list.push(fn);
      winListeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = winListeners.get(type);
      if (list) winListeners.set(type, list.filter(x => x !== fn));
    },
  };

  const doc = {
    defaultView: view,
    activeElement: null,
    adoptedStyleSheets: [],
    head: null,
    body: null,
    documentElement: {clientWidth: 1024, clientHeight: 768},
    createElement: tag => makeDomNode(tag, doc),
    createElementNS: (_ns, tag) => makeDomNode(tag, doc),
    getElementById(id) {
      const find = cur => {
        if (!cur) return null;
        if (cur.id === id) return cur;
        for (const child of cur.children) {
          const hit = find(child);
          if (hit) return hit;
        }
        return null;
      };
      return find(doc.body) ?? find(doc.head);
    },
    querySelectorAll: sel => doc.body.querySelectorAll(sel),
    querySelector: sel => doc.body.querySelector(sel),
    addEventListener(type, fn, opts) {
      const list = docListeners.get(type) ?? [];
      list.push({fn, once: Boolean(opts?.once)});
      docListeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = docListeners.get(type);
      if (list) docListeners.set(type, list.filter(entry => entry.fn !== fn));
    },
    dispatchEvent(event) {
      if (!(event instanceof Event)) {
        event.target ??= doc;
        event.preventDefault ??= () => { event.defaultPrevented = true; };
      }
      for (const entry of [...(docListeners.get(event.type) ?? [])]) {
        if (entry.once) doc.removeEventListener(event.type, entry.fn);
        entry.fn(event);
      }
      return !event.defaultPrevented;
    },
  };
  doc.head = makeDomNode("head", doc);
  doc.body = makeDomNode("body", doc);

  const house = makeDomNode("main", doc, {id: "babyz-house"});
  const toolbar = makeDomNode("header", doc, {id: "house-toolbar"});
  const travelledRooms = [];
  doc.addEventListener("babyz-house-go-to", event => {
    if (event?.detail?.room) travelledRooms.push(event.detail.room);
  });
  const scene = makeDomNode("div", doc, {class: "scene", "data-room": "Playroom"});
  const chestSvg = makeDomNode("svg", doc, {id: "babyz-chest", viewBox: "0 0 1024 768"});
  const frog = makeDomNode("g", doc, {
    "data-chest": "Frog",
    "data-rect": "631,465,804,645",
    "data-toggle": "20,0,153,120",
    "data-accept-closed": "1",
    "data-open-rect": "0,-52,173,180",
    "data-open-toggle": "30,-52,143,78",
    "data-slots": JSON.stringify([[80, 134], [115, 134], [80, 136], [115, 136], [80, 138], [115, 138]]),
    "data-sounds": JSON.stringify({open: 5, close: 5, chomp: 5, noise: 6}),
    transform: "translate(631 465)",
    "aria-expanded": "false",
  });
  for (const frameName of ["RestingA", "DroppedA", "Open", "OpenFront", "Chomp", "Belch"]) {
    frog.append(makeDomNode("g", doc, {"data-chest-frame": frameName, "data-index": "0"}));
  }
  frog.append(makeDomNode("g", doc, {"data-chest-items": ""}));
  chestSvg.append(frog);
  scene.append(chestSvg);

  // General Options form.
  const optionsForm = makeDomNode("form", doc, {id: "house-options-form"});
  const chestHolder = makeDomNode("div", doc, {id: "house-options-chest"});
  const chestChoice = makeDomNode("select", doc, {id: "babyz-chest-choice"});
  chestChoice.value = "Frog";
  const frogPreview = makeDomNode("img", doc, {"data-chest-preview": "Frog"});
  chestHolder.append(chestChoice, frogPreview);
  optionsForm.append(chestHolder);

  const optionsBlock = makeDomNode("div", doc, {id: "babyz-petz-case-options", hidden: "true"});
  const enabledBox = makeDomNode("input", doc, {id: "babyz-petz-case-enabled", type: "checkbox"});
  const doorLockedBox = makeDomNode("input", doc, {id: "babyz-petz-door-locked", type: "checkbox"});
  optionsBlock.append(enabledBox, doorLockedBox);

  // Tools > Toy Case dialog.
  const toyCaseDialog = makeDomNode("dialog", doc, {id: "house-toy-case"});
  const countNode = makeDomNode("p", doc, {id: "babyz-toy-case-count"});
  const statusNode = makeDomNode("p", doc, {id: "babyz-toy-case-status"});
  const unlockAllBox = makeDomNode("input", doc, {id: "babyz-toy-case-unlock-all", type: "checkbox"});
  unlockAllBox.checked = true;
  const keepDefaultsBox = makeDomNode("input", doc, {id: "babyz-toy-case-keep-defaults", type: "checkbox"});
  keepDefaultsBox.checked = true;
  const toySelect = makeDomNode("select", doc, {id: "babyz-toy-case-select"});
  const toggleBtn = makeDomNode("button", doc, {id: "babyz-toy-case-toggle"});
  const unlockManyBtn = makeDomNode("button", doc, {id: "babyz-toy-case-unlock-many"});
  const lockManyBtn = makeDomNode("button", doc, {id: "babyz-toy-case-lock-many"});
  const refreshBtn = makeDomNode("button", doc, {id: "babyz-toy-case-refresh"});
  toyCaseDialog.append(countNode, statusNode, unlockAllBox, keepDefaultsBox, toySelect, toggleBtn,
    unlockManyBtn, lockManyBtn, refreshBtn);

  const bundlePayload = {
    skins: [{id: "Default", name: "Default.bmp", label: "Default", src: ""}],
    door: {
      DoorA: [{left: 30, top: 124, width: 84, height: 98, src: ""}],
      OpenForwA: [{left: 30, top: 124, width: 84, height: 98, src: ""}],
      ForwA: [{left: 30, top: 124, width: 84, height: 98, src: ""}],
      ShutForwA: [{left: 30, top: 124, width: 84, height: 98, src: ""}],
      LockA: Array.from({length: 10}, () => ({left: 21, top: 189, width: 42, height: 28, src: ""})),
    },
    menuIcons: {},
    badgePalette: {},
    catalog: [
      {id: "rattle", name: "Rattle", kind: "rattle", unique: false, starter: true},
      {id: "teddy-bear", name: "Teddy Bear", kind: "teddy-bear", unique: false, starter: true},
      {id: "rubber-ducky", name: "Rubber Ducky", kind: "rubber-ducky", unique: false, starter: false},
      {id: "animals-picture-book", name: "Animals Picture Book", kind: "animals-picture-book", unique: true, starter: false},
    ],
  };
  const bundleScript = makeDomNode("script", doc, {id: "babyz-petz-case"});
  bundleScript.textContent = JSON.stringify(bundlePayload);

  house.append(toolbar, scene, optionsForm, optionsBlock, toyCaseDialog, bundleScript);
  doc.body.append(house);

  bindToyChest(doc, view);
  const controller = bindPetzCase(doc, {clock: view, storage, indexedDB});

  function flushTimers(steps = 1) {
    for (let s = 0; s < steps; s++) {
      const pending = timers.splice(0).filter(t => t.active);
      for (const task of pending) task.fn();
    }
  }

  function pointerClick(x, y, button = 0) {
    controller.hitPath.dispatchEvent({
      type: "pointerdown",
      isPrimary: true,
      button,
      pointerId: 1,
      pointerType: "mouse",
      clientX: x,
      clientY: y,
    });
    if (button === 0) {
      controller.hitPath.dispatchEvent({
        type: "pointerup",
        isPrimary: true,
        button: 0,
        pointerId: 1,
        pointerType: "mouse",
        clientX: x,
        clientY: y,
      });
    }
  }

  return {
    doc,
    view,
    house,
    toolbar,
    scene,
    chestSvg,
    optionsForm,
    enabledBox,
    doorLockedBox,
    chestChoice,
    toyCaseDialog,
    countNode,
    unlockAllBox,
    keepDefaultsBox,
    toySelect,
    toggleBtn,
    unlockManyBtn,
    lockManyBtn,
    controller,
    storage,
    indexedDB,
    travelledRooms,
    flushTimers,
    pointerClick,
  };
}

test("bindPetzCase hands off stowed toys with Babyz ToyChests, switches sizes, locks the Petz door, dispenses catalog toys, filters via Search, and renders disabled Pick A Pet portraits",
  async () => {
    const storage = memoryStorage();
    const db = browserDatabases();
    const cat = authoredPet("leadCat");
    const pig = authoredPet("runawayPig");
    await seedPetzDatabases(db, [{pet: cat}, {pet: pig}]);

    const h = createCaseHarness({storage, indexedDB: db});
    const {controller} = h;
    try {
      assert.equal(controller.enabled, false);

      // Stow one room toy inside the classic Frog chest before switching to the Petz Carrying Case.
      const stowedToy = makeDomNode("g", h.doc, {"data-toy-kind": "rattle"});
      const stowedFrame = makeDomNode("image", h.doc, {x: "-12", y: "-10", width: "24", height: "20"});
      const dropInFrog = {toy: stowedToy, frame: stowedFrame, point: [680, 550], hand: [746, 599], slot: null};
      h.doc.dispatchEvent(new CustomEvent("babyz-chest-drop", {detail: dropInFrog}));
      assert.equal(dropInFrog.slot, 1);

      // Toggling "Use Petz Reframed Carrying Case" in General Options hot-loads live; Cancel rolls back to Frog chest.
      h.optionsForm.dispatchEvent(new Event("babyz-options-open"));
      h.enabledBox.checked = true;
      h.enabledBox.dispatchEvent(new Event("change"));
      assert.equal(h.chestChoice.disabled, true);
      assert.equal(controller.enabled, true);
      assert.equal(storage.getItem(BABYZ_PETZ_CASE_ENABLED_KEY), "true");
      assert.equal(h.chestSvg.babyzToyChest.isSuspended(), true);
      assert.equal(controller.occupiedCount, 1);

      h.optionsForm.dispatchEvent(new Event("babyz-options-cancel"));
      assert.equal(controller.enabled, false);
      assert.equal(storage.getItem(BABYZ_PETZ_CASE_ENABLED_KEY), "false");
      assert.equal(h.chestSvg.babyzToyChest.isSuspended(), false);
      assert.equal(h.chestChoice.disabled, false);

      // Re-open General Options, enable the Case live, and submit OK to keep it.
      h.optionsForm.dispatchEvent(new Event("babyz-options-open"));
      h.enabledBox.checked = true;
      h.enabledBox.dispatchEvent(new Event("change"));
      h.optionsForm.dispatchEvent(new Event("submit"));

      assert.equal(controller.enabled, true);
      assert.equal(storage.getItem(BABYZ_PETZ_CASE_ENABLED_KEY), "true");
      assert.equal(h.chestSvg.babyzToyChest.isSuspended(), true);
      assert.equal(controller.occupiedCount, 1);
      assert.equal(controller.canvas.isConnected, true);

      // Size 0 -> Size 1 (open full Case with 3x3 ToyzA grid) -> Size 2 (folded) -> Size 1.
      assert.equal(controller.size, 0);
      let [cx, cy] = controller.position;
      h.pointerClick(cx + 98, cy + 52);
      assert.equal(controller.size, 1);
      [cx, cy] = controller.position;
      h.pointerClick(cx + 86, cy + 55);
      assert.equal(controller.size, 2);
      controller.setSize(1);
      assert.equal(controller.size, 1);

      // Petz Door Locked toggle + LockA animation.
      const caseSounds = [];
      h.doc.addEventListener("babyz-petz-case-sound", ({detail}) => caseSounds.push(`${detail.bank}:${detail.sound}`));
      controller.setDoorLocked(true);
      assert.equal(controller.doorLocked, true);
      assert.equal(storage.getItem(BABYZ_PETZ_DOOR_LOCKED_KEY), "true");
      h.flushTimers(12);
      assert.ok(caseSounds.includes("door:lockOpen"));
      controller.setDoorLocked(false);
      h.flushTimers(12);
      assert.ok(caseSounds.includes("door:lockShut"));

      // Dispense stowed toy from cell 0, then dispense catalog Teddy Bear from cell 1.
      let stowedTaken = 0;
      stowedToy.addEventListener("babyz-chest-take", ({detail}) => {
        stowedTaken++;
        detail.taken = true;
      });
      [cx, cy] = controller.position;
      h.pointerClick(cx + 145, cy + 65);
      assert.equal(stowedTaken, 1);
      assert.equal(controller.occupiedCount, 0);

      const closetRequests = [];
      h.doc.addEventListener("babyz-closet-take", ({detail}) => {
        closetRequests.push({toy: detail.toy, anywhere: detail.anywhere});
        detail.taken = true;
      });
      h.pointerClick(cx + 145, cy + 115);
      assert.deepEqual(closetRequests, [{toy: "teddy-bear", anywhere: true}]);
      h.flushTimers(15);

      // Search button opens floating #0b609e search box and filters ToyzA.
      h.pointerClick(cx + 290, cy + 52);
      assert.equal(controller.searchOpen, true);
      assert.equal(controller.searchWrap.hidden, false);
      controller.searchInput.value = "ducky";
      controller.searchInput.dispatchEvent(new Event("input"));
      h.pointerClick(cx + 145, cy + 65);
      assert.equal(closetRequests.at(-1).toy, "rubber-ducky");
      controller.searchInput.dispatchEvent(Object.assign(new Event("keydown"), {key: "Escape"}));
      assert.equal(controller.searchOpen, false);

      // Bottom-right Menu Bar button (bounds + (281..303, 200..224)) hides #house-toolbar even when inline display:flex is set, and right-click recovers it.
      h.toolbar.style.display = "flex";
      h.pointerClick(cx + 290, cy + 210);
      assert.equal(h.house.getAttribute("data-toolbar-hidden"), "true");
      assert.equal(h.toolbar.hidden, true);
      assert.equal(h.toolbar.style.display, "none");
      controller.hitPath.dispatchEvent({
        type: "contextmenu",
        clientX: cx + 50,
        clientY: cy + 20,
      });
      let menuRows = h.house.querySelectorAll('[role^="menuitem"]');
      assert.deepEqual(menuRows.map(r => r.textContent), [
        "Show Menu Bar",
        "Hide Search Button",
        "Hide Menu Bar Button",
      ]);
      menuRows[0].click();
      assert.equal(h.house.hasAttribute("data-toolbar-hidden"), false);
      assert.equal(h.toolbar.hidden, false);
      assert.equal(h.toolbar.style.display, "flex");

      // Hide Search Button via right-click context menu.
      controller.hitPath.dispatchEvent({
        type: "contextmenu",
        clientX: cx + 50,
        clientY: cy + 20,
      });
      menuRows = h.house.querySelectorAll('[role^="menuitem"]');
      menuRows[0].click();
      assert.equal(storage.getItem(BABYZ_PETZ_CASE_HIDE_SEARCH_KEY), "true");
      assert.equal(storage.getItem(BABYZ_PETZ_CASE_HIDE_MENU_KEY), null);

      // Go To button opens Petz owner-drawn Go To room menu with 29px rows, 25x25 room thumbnails, and disabled current room.
      h.pointerClick(cx + 35, cy + 55);
      const goToItems = h.house.querySelectorAll('[role^="menuitem"]');
      assert.equal(goToItems.length, 7);
      const playRoomRow = goToItems.find(node => node.textContent.includes("Play Room"));
      assert.ok(playRoomRow);
      assert.equal(playRoomRow.getAttribute("aria-disabled"), "true");
      assert.equal(playRoomRow.disabled, true);
      assert.equal(playRoomRow.style.height, "29px");
      const iconCanvas = playRoomRow.children.find(child => child.dataset?.menuIcon === "true");
      assert.ok(iconCanvas);
      assert.equal(iconCanvas.width, 25);
      assert.equal(iconCanvas.height, 25);
      const kitchenRow = goToItems.find(node => node.textContent.includes("Kitchen"));
      assert.ok(kitchenRow);
      assert.equal(kitchenRow.style.height, "29px");
      kitchenRow.click();
      assert.deepEqual(h.travelledRooms, ["Kitchen"]);

      // Pick A Pet button opens classic Pick A Pet popup with disabled rows that expand on hover to show portraits.
      h.pointerClick(cx + 45, cy + 78);
      for (let turn = 0; turn < 20 && !h.house.querySelectorAll('[role="menuitem"]').length; turn++) {
        await new Promise(resolve => setTimeout(resolve, 1));
      }
      const petRows = h.house.querySelectorAll('[role="menuitem"]');
      assert.equal(petRows.length, 2);
      assert.equal(petRows[0].getAttribute("aria-disabled"), "true");
      assert.equal(petRows[1].getAttribute("aria-disabled"), "true");
      assert.ok(petRows[0].textContent.includes(cat.label));
      assert.ok(petRows[1].textContent.includes(pig.label));
      assert.equal(petRows[0].style.height, "19px");
      petRows[0].dispatchEvent({type: "pointerenter", pointerType: "mouse"});
      assert.equal(petRows[0].style.height, "99px");
      petRows[0].click();
      assert.deepEqual(controller.framework.visibleSlots(), [null, null]);
      controller.popups.close();

      // Tools > Toy Case lock manager.
      assert.equal(h.countNode.textContent, "Toys: 4 of 4 available");
      h.unlockAllBox.checked = false;
      h.unlockAllBox.dispatchEvent(new Event("change"));
      h.lockManyBtn.click();
      assert.equal(h.countNode.textContent, "Toys: 2 of 4 available");
      const savedLocks = JSON.parse(storage.getItem(BABYZ_PETZ_CASE_LOCKS_KEY));
      assert.equal(savedLocks.unlockAll, false);
      assert.equal(savedLocks.keepDefaults, true);
      assert.deepEqual(savedLocks.locked.sort(), ["animals-picture-book", "rubber-ducky"]);
      h.unlockManyBtn.click();
      assert.equal(h.countNode.textContent, "Toys: 4 of 4 available");

      // Stow a toy in Petz Carrying Case, disable Petz Carrying Case, and confirm handoff back to Frog chest.
      const returnToy = makeDomNode("g", h.doc, {"data-toy-kind": "teddy-bear"});
      const returnFrame = makeDomNode("image", h.doc, {x: "-12", y: "-10", width: "24", height: "20"});
      const dropInCase = {
        toy: returnToy,
        frame: returnFrame,
        point: [cx + 150, cy + 80],
        hand: [cx + 150, cy + 80],
        slot: null,
      };
      h.doc.dispatchEvent(new CustomEvent("babyz-chest-drop", {detail: dropInCase}));
      assert.equal(dropInCase.slot, 0);
      assert.equal(controller.occupiedCount, 1);

      controller.setEnabled(false);
      assert.equal(controller.enabled, false);
      assert.equal(h.chestSvg.babyzToyChest.isSuspended(), false);
      assert.equal(controller.occupiedCount, 0);
    } finally {
      controller.framework.close();
    }
  });

test("fitCasePreviewBounds scales oversized Babyz toys proportionally inside every ToyzA shelf cell while keeping small items native", () => {
  const shelfCells = [
    {left: 125, top: 50, right: 175, bottom: 105},
    {left: 175, top: 106, right: 225, bottom: 164},
    {left: 225, top: 165, right: 277, bottom: 214},
  ];
  const oversized = [
    ["picture-book", 58, 70],
    ["rag-doll", 59, 69],
    ["clown-doll", 62, 68],
    ["cracker-box", 67, 41],
    ["cookie-jar", 56, 49],
    ["teddy-bear", 51, 64],
    ["block-bucket", 46, 54],
    ["drum", 52, 36],
    ["record", 21, 49],
    ["stowed-pillow", 120, 75],
  ];
  for (const cell of shelfCells) {
    for (const [label, w, h] of oversized) {
      const fit = fitCasePreviewBounds(cell, 0, 0, w, h);
      assert.ok(fit.scale < 1, `${label} should scale down`);
      assert.ok(fit.drawW <= 44.001 && fit.drawH <= 44.001, `${label} exceeded 44x44 max preview`);
      assert.ok(fit.originX >= cell.left + 2, `${label} left margin too tight`);
      assert.ok(fit.originX + fit.drawW <= cell.right - 2, `${label} right margin too tight`);
      assert.ok(fit.originY >= cell.top + 2, `${label} top margin too tight`);
      assert.ok(fit.originY + fit.drawH <= cell.bottom - 2, `${label} bottom margin too tight`);
    }
    for (const [w, h] of [[34, 35], [28, 29], [25, 25]]) {
      const fit = fitCasePreviewBounds(cell, 0, 0, w, h);
      assert.equal(fit.scale, 1);
      assert.equal(fit.drawW, w);
      assert.equal(fit.drawH, h);
    }
  }
});
