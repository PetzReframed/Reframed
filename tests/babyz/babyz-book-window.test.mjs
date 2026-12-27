// The Baby Book's window on the house page (web/babyz/book.mjs and the window's rules in book-plan.mjs): the Baby Book
// button and Ctrl+Z, the list of books, the buttons and the drag strip, the caption, the File menu's items with the
// original's two bugs corrected, the full book's warnings, Put in Babybook, the page's photo or the missing-photo
// bitmap, and the book's absence where the page keeps no photos. The page is a model of the elements the book makes
// and finds, and the photos are Babyz's gallery on a model of IndexedDB with the JPEG XL codec in Node
// (babyz/photos-and-baby-book.md#the-baby-book-on-the-pages).
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyzBook} from "../../web/babyz/book.mjs";
import {appendBookPhoto, BOOK_MENU, BOOK_PAGES, BOOK_WINDOW, bookButtonAt, bookKey, buttonStates,
  CAPTION_LIMIT, COVER, DELETE_PAGE, GROUP_PHOTO,
  deletePhoto, DRAG_STRIP, fullBook, fullMove, inDragStrip, keepBook, loadBook, NEW_CAPTION, openBookKey, openingPage,
  pageState, photoPlace, typedBookName} from "../../web/babyz/book-plan.mjs";
import {gameBitmap, PHOTO_BYTES, PHOTO_SIDE, PHOTO_TAIL} from "../../web/babyz/local-files-plan.mjs";
import {BABYZ_PHOTO_LIMIT, createBabyzPhotoGallery} from "../../web/babyz/photos.mjs";
import {readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {bindBabyzStorage} from "../../web/babyz/storage-page.mjs";
import {HOUSE_SAVE_BYTES, IMPORT_PREFIX, keepBaby} from "../../web/babyz/storage.mjs";
import * as gameGallery from "../../web/shared/browser-game-photo-gallery.js";
import * as nativePhotos from "../../web/shared/browser-native-photo-storage.js";
import {encodePhotoPng} from "../../web/shared/browser-photo-encoding.js";
import {browserPictureGalleryBmp} from "../../web/shared/browser-picture-gallery.js";
import {createBrowserPictureKeeper} from "../../web/shared/browser-picture-keep.js";
import {loadBrowserPictureJxl} from "../../web/shared/browser-picture-jxl.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {authoredBaby, fullBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

const keeper = createBrowserPictureKeeper({Worker: null, quiet: 0});
const MODULES = {
  "browser-native-photo-storage.js": {...nativePhotos,
    openBrowserNativePhotoStorage: options => nativePhotos.openBrowserNativePhotoStorage({...options, keeper})},
  "browser-game-photo-gallery.js": {createGamePhotoGallery: options =>
    gameGallery.createGamePhotoGallery({...options, keeper, BroadcastChannel: null})},
};
const load = async name => MODULES[name] ?? import("../../web/shared/" + name);
// A photo of 2 by 1 pixels, red then blue, as the camera's PNG.
const RED_BLUE = [255, 0, 0, 255, 0, 0, 255, 255];
const PHOTO = encodePhotoPng(browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE)).subarray(14));
// The name of the baby the page was prepared with, from the save the fixture builds.
const BABY = readBabySaveParts(authoredBaby()).name;

// A browser's IndexedDB with named databases (as tests/babyz/babyz-camera.test.mjs models it).
function browserDatabases() {
  const databases = new Map();
  return {
    open(name, version) {
      const model = databases.get(name) ?? sharedIndexedDB(), inner = model.indexedDB("tab").open(name, version);
      const outer = {transaction: {abort() {}}};
      inner.onupgradeneeded = event => {
        outer.result = inner.result;
        outer.onupgradeneeded?.(event);
      };
      inner.onsuccess = () => {
        databases.set(name, model);
        outer.result = inner.result;
        outer.onsuccess?.();
      };
      return outer;
    },
  };
}

// The elements the book makes and finds: their children, attributes, listeners, a dialog's open state and a canvas's
// drawing calls.
function element(doc, localName) {
  const node = {localName, id: "", style: {}, dataset: {}, children: [], parent: null, attributes: new Map(),
    listeners: {}, hidden: false, disabled: false, textContent: "", value: "", open: false, width: 0, height: 0,
    append(...items) {
      for (const item of items) {
        if (typeof item === "string") node.textContent += item;
        else {
          item.parent = node;
          node.children.push(item);
        }
      }
    },
    after(item) {
      item.parent = node.parent;
      node.parent.children.splice(node.parent.children.indexOf(node) + 1, 0, item);
    },
    remove() {
      node.parent?.children.splice(node.parent.children.indexOf(node), 1);
      node.parent = null;
    },
    replaceChildren() { node.children = []; },
    contains(other) {
      for (let at = other; at; at = at.parent) if (at === node) return true;
      return false;
    },
    cloneNode() {
      const copy = element(doc, localName);
      Object.assign(copy.dataset, node.dataset);
      Object.assign(copy, {width: node.width, height: node.height, source: node.source ?? node});
      return copy;
    },
    setAttribute(name, value) { node.attributes.set(name, String(value)); },
    addEventListener(type, handler) { (node.listeners[type] ??= []).push(handler); },
    show() { node.open = true; },
    showModal() { node.open = true; },
    close() {
      node.open = false;
      for (const handler of node.listeners.close ?? []) handler();
    },
    focus() { doc.activeElement = node; },
    decode: async () => {},
    get offsetWidth() { return parseFloat(node.style.width) + (node.style.border === "0" ? 0 : 4); },
    get offsetHeight() { return parseFloat(node.style.height) || 24 + parseFloat(node.children[1].style.height); },
    getBoundingClientRect: () => ({left: 0, top: 0}),
    descendants() { return node.children.flatMap(child => [child, ...child.descendants()]); },
  };
  if (localName === "canvas") {
    const calls = [];
    node.calls = calls;
    const context = {
      clearRect() { calls.length = 0; },
      drawImage: (...args) => calls.push(args),
      createImageData: (width, height) => ({width, height, data: new Uint8ClampedArray(width * height * 4)}),
      putImageData: data => { node.pixels = data; },
    };
    node.getContext = () => context;
  }
  return node;
}

// An event that bubbles from node to the document.
function dispatch(doc, node, type, init = {}) {
  const event = {type, target: node, detail: 1, button: 0, clientX: 0, clientY: 0, defaultPrevented: false,
    preventDefault() { event.defaultPrevented = true; }, ...init};
  for (let at = node; at; at = at.parent) for (const handler of at.listeners[type] ?? []) handler(event);
  for (const handler of doc.listeners[type] ?? []) handler(event);
  return event;
}

// The bitmaps the window names, each an image of the page's artwork.
const BITMAPS = [...new Set([BOOK_WINDOW.background.bitmap, BOOK_WINDOW.cover.bitmap, BOOK_WINDOW.page.bitmap,
  BOOK_WINDOW.lineBack.bitmap, BOOK_WINDOW.missing,
  ...Object.values(BOOK_WINDOW.buttons).flatMap(button => button.bitmaps)])];

// The house page's storage line with its Picture Gallery button and, with art, the book's artwork.
function housePage({art = true, name = BABY} = {}) {
  const fits = new Set();
  const doc = {listeners: {}, activeElement: null, documentElement: {clientWidth: 1024, clientHeight: 768},
    defaultView: {File,
      addEventListener(type, handler) { if (type === "resize") fits.add(handler); },
      removeEventListener(type, handler) { if (type === "resize") fits.delete(handler); }},
    addEventListener(type, handler) { (doc.listeners[type] ??= []).push(handler); },
    createElement: localName => element(doc, localName),
    getElementById: id => [doc.body, ...doc.body.descendants()].find(node => node.id === id) ?? null};
  doc.body = element(doc, "body");
  const panel = element(doc, "p"), photos = element(doc, "button");
  photos.id = "babyz-photos-open";
  panel.append(photos);
  doc.body.append(panel);
  if (art) {
    const holder = element(doc, "div");
    holder.id = "babyz-book-art";
    holder.hidden = true;
    for (const bitmap of BITMAPS) {
      const image = element(doc, "img");
      image.dataset.bookBitmap = String(bitmap);
      Object.assign(image, bitmap === BOOK_WINDOW.missing ? {width: 157, height: 138} : {width: 1, height: 1});
      holder.append(image);
    }
    doc.body.append(holder);
  }
  const said = [], downloads = [], storage = memoryStorage(), indexedDB = browserDatabases();
  const bind = (loader = load, house) => bindBabyzBook(doc, {storage, indexedDB, say: text => said.push(text), load: loader, house,
    download: file => downloads.push(file), babyName: () => name});
  const win = () => doc.getElementById("babyz-book");
  const box = label => doc.body.children.find(node => node.localName === "dialog" && node.id !== "babyz-book" &&
    node.attributes.get("aria-label") === label);
  const part = (holder, text) => holder.descendants().find(node => node.textContent === text);
  const button = label => win().children.find(node => node.attributes.get("aria-label") === label);
  const layer = bitmap => win().children.find(node => node.localName === "div" &&
    node.children[0]?.dataset.bookBitmap === String(bitmap));
  function shown() {
    const [line, title] = win().children.filter(node => node.localName === "p");
    const caption = win().children.find(node => node.localName === "textarea");
    return {open: win().open, title: title.textContent, line: line.textContent,
      cover: !layer(BOOK_WINDOW.cover.bitmap).hidden, page: !layer(BOOK_WINDOW.page.bitmap).hidden,
      caption: caption.hidden ? null : caption.value};
  }
  const photo = () => win().children.find(node => node.localName === "canvas");
  // A press of the pointer at a point of the window, and its release.
  const click = (x, y) => {
    dispatch(doc, win(), "pointermove", {clientX: x, clientY: y});
    dispatch(doc, win(), "pointerdown", {clientX: x, clientY: y});
    dispatch(doc, win(), "pointerup", {clientX: x, clientY: y});
  };
  const middle = name => {
    const [left, top, right, bottom] = BOOK_WINDOW.buttons[name].rect;
    return [(left + right) / 2, (top + bottom) / 2];
  };
  const menu = () => win().children.find(node => node.attributes.get("role") === "menu");
  const menuItem = text => part(menu(), text);
  const gallery = () => createBabyzPhotoGallery({indexedDB, load});
  function press(name) {
    const {left, top} = win().getBoundingClientRect(), {scale} = fittedBox(win()), [x, y] = middle(name);
    click(left + x * scale, top + y * scale);
  }
  // The File button, then an item of its menu.
  async function choose(text) {
    press("file");
    await settle(() => !menu().hidden);
    dispatch(doc, menuItem(text), "click");
  }
  return {doc, panel, storage, indexedDB, said, downloads, bind, win, box, part, button, layer, shown, photo, click,
    middle, menu, menuItem, gallery, press, choose,
    resize(clientWidth, clientHeight) {
      Object.assign(doc.documentElement, {clientWidth, clientHeight});
      for (const fit of fits) fit();
      return fits.size;
    },
    keyZ: (target = doc.body, init = {}) => dispatch(doc, target, "keydown", {ctrlKey: true, key: "z", target, ...init})};
}

// Waits at least one turn of the event loop, so that the command before has ended, and until the page reaches a state.
// The wait is bounded by time rather than by a count of turns: a page's photo is drawn after the picture keeper's
// timer turns (setTimeout) and SHA-256 digests in Node's thread pool, which a busy machine delays past any fixed number
// of turns while the turns themselves pass in a few milliseconds.
const SETTLE_MS = 10000;
const settle = async (until = () => true) => {
  const end = Date.now() + SETTLE_MS;
  do await new Promise(resolve => setImmediate(resolve)); while (!until() && Date.now() < end);
  assert.ok(until(), "the page did not reach the state awaited");
};
// Pages with captions 1, 2, … and no photo.
const pagesOf = count => Array.from({length: count}, (_, index) => ({photo: null, caption: String(index + 1)}));

test("the window's rules: the opening page, Ctrl+Z, the buttons under the pointer, the drag strip and a typed name",
  () => {
    assert.equal(openingPage(0), COVER);
    assert.equal(openingPage(3), 2);
    const key = (init, target = {localName: "body"}) => openBookKey({ctrlKey: true, key: "z", target, ...init});
    assert.equal(key({}), true);
    assert.equal(key({key: "Z"}), true);
    assert.equal(key({shiftKey: true}), false);
    assert.equal(key({ctrlKey: false}), false);
    assert.equal(key({}, {localName: "textarea"}), false);
    assert.equal(key({}, {localName: "div", isContentEditable: true}), false);
    // update_bitmapped_buttons tests File, Close, Previous and Next in that order.
    assert.equal(bookButtonAt(45, 35), "file");
    assert.equal(bookButtonAt(430, 35), "close");
    assert.equal(bookButtonAt(135, 430), "previous");
    assert.equal(bookButtonAt(350, 430), "next");
    assert.equal(bookButtonAt(240, 200), null);
    // Previous stays at rest while it cannot turn the page; a button is lit under the pointer and pressed when held.
    const atCover = pageState(2, COVER);
    assert.deepEqual(buttonStates(135, 430, true, atCover), {file: 0, close: 0, previous: 0, next: 0});
    assert.deepEqual(buttonStates(350, 430, false, atCover), {file: 0, close: 0, previous: 0, next: 1});
    assert.deepEqual(buttonStates(350, 430, true, atCover), {file: 0, close: 0, previous: 0, next: 2});
    // The strip from an eighth to seven eighths of 479 and down to an eighth of 471, each rounded down.
    assert.deepEqual(DRAG_STRIP, [59, 0, 413, 58]);
    assert.equal(inDragStrip(59, 0), true);
    assert.equal(inDragStrip(413, 10), false);
    assert.equal(inDragStrip(200, 58), false);
    // Every item of the File menu is one that pageState() turns on or off.
    const items = BOOK_MENU.flatMap(entry => entry?.items ?? [entry]).filter(Boolean).map(entry => entry.item);
    assert.deepEqual(items.sort(), Object.keys(pageState(1, 0).menu).sort());
    // A typed book name is trimmed and holds no character a folder name refuses.
    assert.equal(typedBookName("  a book  "), "a book");
    for (const refused of ["", "   ", "a/b", "a:b", "a" + String.fromCharCode(1), "x".repeat(256)]) {
      assert.equal(typedBookName(refused), null);
    }
  });

test("the Baby Book button and Ctrl+Z open the baby's book at its last page, or at the cover of a book without pages",
  async () => {
    const page = housePage();
    const book = page.bind();
    assert.ok(book);
    // The button goes beside the Picture Gallery button.
    const opener = page.panel.children[1];
    assert.deepEqual([opener.id, opener.textContent], ["babyz-book-open", "Baby Book"]);
    dispatch(page.doc, opener, "click");
    await settle(() => page.win()?.open);
    assert.deepEqual(page.shown(), {open: true, title: `Baby Book for ${BABY}`, line: "< Empty Book >", cover: true,
      page: false, caption: null});
    assert.equal(page.win().attributes.get("aria-label"), `Baby Book for ${BABY}`);
    // The Close button closes it; Ctrl+Z opens it again at its last page, and leaves the key of a box the player
    // types in alone.
    page.press("close");
    assert.equal(page.win().open, false);
    await settle();
    keepBook(page.storage, BABY, pagesOf(3));
    const typing = page.doc.createElement("textarea");
    assert.equal(page.keyZ(typing).defaultPrevented, false);
    assert.equal(page.win().open, false);
    assert.equal(page.keyZ().defaultPrevented, true);
    await settle(() => page.win().open);
    assert.deepEqual(page.shown(), {open: true, title: `Baby Book for ${BABY}`, line: "Pg 3/3", cover: false,
      page: true, caption: "3"});
  });

test("the chooser includes inactive adoptions before their first photo and finds their book without case", async () => {
  const page = housePage(), save = authoredBaby({role: "other"});
  const other = readBabySaveParts(save).name;
  const care = {energy: 50, fullness: 50, fatness: 50, sickness: 0, medicine: 0, illness: 0,
    chickenPox: 0, savedTime: 123, lastMealTime: 0};
  page.storage.setItem("babyz:adoption:" + await sha256(save),
    JSON.stringify({version: 1, name: other, room: "Nursery", care, house: true}));
  page.bind();
  page.keyZ();
  await settle(() => page.box("Choose Baby Book"));
  const chooser = page.box("Choose Baby Book"), list = chooser.descendants().find(node => node.localName === "select");
  assert.deepEqual(list.children.map(option => option.textContent), [BABY, other]);
  keepBook(page.storage, other.toUpperCase(), pagesOf(1));
  list.selectedIndex = 1;
  dispatch(page.doc, page.part(chooser, "OK"), "click");
  await settle(() => page.win()?.open);
  assert.deepEqual([page.shown().title, page.shown().line], [`Baby Book for ${other}`, "Pg 1/1"]);
});

test("several books are chosen from a list in alphabetical order, and Cancel opens none", async () => {
  const page = housePage();
  page.bind();
  keepBook(page.storage, "a book of no baby", pagesOf(1));
  keepBook(page.storage, "the last book", []);
  page.keyZ();
  await settle(() => page.box("Choose Baby Book"));
  const chooser = page.box("Choose Baby Book"), list = chooser.descendants().find(node => node.localName === "select");
  assert.deepEqual(list.children.map(option => option.textContent), ["a book of no baby", BABY, "the last book"]);
  assert.equal(list.selectedIndex, 0);
  dispatch(page.doc, page.part(chooser, "Cancel"), "click");
  assert.equal(page.box("Choose Baby Book"), undefined);
  await settle();
  assert.equal(page.win(), null);
  page.keyZ();
  await settle(() => page.box("Choose Baby Book"));
  const again = page.box("Choose Baby Book");
  again.descendants().find(node => node.localName === "select").selectedIndex = 0;
  dispatch(page.doc, page.part(again, "OK"), "click");
  await settle(() => page.win()?.open);
  assert.deepEqual([page.shown().title, page.shown().line], ["Baby Book for a book of no baby", "Pg 1/1"]);
});

test("the buttons light under the pointer and turn the pages when pressed, and the strip drags the window",
  async () => {
    const page = housePage();
    page.bind();
    keepBook(page.storage, BABY, pagesOf(2));
    page.keyZ();
    await settle(() => page.win()?.open);
    const visible = label => page.button(label).children.findIndex(image => !image.hidden);
    // At the last page Next stays at rest under the pointer.
    dispatch(page.doc, page.win(), "pointermove", {clientX: 350, clientY: 430});
    assert.equal(visible("Next Page"), 0);
    dispatch(page.doc, page.win(), "pointermove", {clientX: 135, clientY: 430});
    assert.equal(visible("Previous Page"), 1);
    dispatch(page.doc, page.win(), "pointerdown", {clientX: 135, clientY: 430});
    assert.equal(visible("Previous Page"), 2);
    await settle(() => page.shown().line === "Pg 1/2");
    page.press("previous");
    await settle(() => page.shown().line === "Cover Page");
    assert.deepEqual([page.shown().cover, page.shown().caption], [true, null]);
    page.press("next");
    await settle(() => page.shown().line === "Pg 1/2");
    // A key's press on the focused button turns the page too.
    dispatch(page.doc, page.button("Next Page"), "click", {detail: 0});
    await settle(() => page.shown().line === "Pg 2/2");
    // The strip along the top moves the window with the pointer.
    dispatch(page.doc, page.win(), "pointerdown", {clientX: 200, clientY: 20});
    dispatch(page.doc, page.win(), "pointermove", {clientX: 230, clientY: 60});
    dispatch(page.doc, page.win(), "pointerup", {clientX: 230, clientY: 60});
    assert.deepEqual([page.win().style.left, page.win().style.top, page.win().style.right], ["30px", "40px", "auto"]);
  });

function fittedBox(node) {
  const left = parseFloat(node.style.left), top = parseFloat(node.style.top);
  const scale = Number(node.style.transform.slice("scale(".length, -1));
  return {left, top, right: left + scale * node.offsetWidth, bottom: top + scale * node.offsetHeight, scale};
}

test("the Baby Book turns pages and closes at the original button positions on a rotated phone", async () => {
  const page = housePage(), book = page.bind();
  page.resize(320, 480);
  keepBook(page.storage, BABY, pagesOf(2));
  await book.open();
  const win = page.win();
  win.getBoundingClientRect = () => fittedBox(win);
  const touch = (type, x, y, pointerId = 1) => dispatch(page.doc, win, type, {clientX: x, clientY: y, pointerId});
  const start = fittedBox(win);
  assert.ok(start.scale < 1 && start.left >= 0 && start.right <= 320 && start.bottom <= 480);
  page.press("previous");
  await settle(() => page.shown().line === "Pg 1/2");
  touch("pointerdown", start.left + 200 * start.scale, start.top + 20 * start.scale);
  touch("pointermove", 900, 900, 2);
  assert.deepEqual(fittedBox(win), start);
  touch("pointermove", 900, 900);
  const edge = fittedBox(win);
  assert.equal(edge.right, 320);
  assert.equal(edge.bottom, 480);
  touch("pointercancel", 900, 900);
  touch("pointermove", -100, -100);
  assert.deepEqual(fittedBox(win), edge);
  assert.equal(page.resize(480, 320), 1);
  const turned = fittedBox(win);
  assert.ok(turned.left >= 0 && turned.top >= 0 && turned.right <= 480 && turned.bottom <= 320);
  page.press("next");
  await settle(() => page.shown().caption === "2");
  assert.equal(page.photo().width, BOOK_WINDOW.photo[2] - BOOK_WINDOW.photo[0]);
  page.press("close");
  assert.equal(win.open, false);
  assert.equal(page.resize(320, 480), 0);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(2));
});

test("Navigation opens on one tablet tap or a desktop mouse hover", async () => {
  for (const pointerType of ["touch", "mouse"]) {
    const page = housePage(), book = page.bind(), touch = pointerType === "touch";
    if (touch) page.resize(768, 1024);
    page.doc.defaultView.matchMedia = query => ({matches: touch && query === "(pointer: coarse)"});
    keepBook(page.storage, BABY, pagesOf(2));
    await book.open();
    page.press("file");
    await settle(() => !book.busy);
    const button = page.menuItem("Navigation"), previous = page.menuItem("Goto Previous Page");
    dispatch(page.doc, button, "pointerenter", {pointerType});
    if (touch) dispatch(page.doc, button, "click");
    assert.equal(previous.parent.hidden, false);
    assert.equal(previous.style.minHeight, touch ? "36px" : undefined);
    dispatch(page.doc, previous, "click");
    await settle(() => page.shown().line === "Pg 1/2");
  }
});

test("the group photo chooser keeps its buttons and edited caption on a small screen", async () => {
  const page = housePage(), book = page.bind();
  const babies = await Promise.all(["kept", "other"].map(role => picturedBaby(page, role)));
  page.resize(320, 480);
  const put = book.putPhoto(() => assert.fail("cancelled"), babies.map(baby => baby.id));
  const box = page.box(GROUP_PHOTO.caption);
  assert.ok(fittedBox(box).right <= 320);
  const caption = box.descendants().find(item => item.localName === "textarea");
  caption.value = "Reading together";
  assert.equal(page.resize(480, 320), 1);
  assert.ok(fittedBox(box).bottom <= 320);
  assert.equal(caption.value, "Reading together");
  dispatch(page.doc, page.part(box, "Cancel"), "click");
  await put;
  assert.equal(page.resize(320, 480), 0);
});

test("the caption is kept as it is typed, up to 4,095 characters", async () => {
  const page = housePage();
  page.bind();
  keepBook(page.storage, BABY, pagesOf(1));
  page.keyZ();
  await settle(() => page.win()?.open);
  const caption = page.win().children.find(node => node.localName === "textarea");
  assert.equal(caption.maxLength, CAPTION_LIMIT);
  caption.value = "First bath\nShe splashed.";
  dispatch(page.doc, caption, "input");
  assert.deepEqual(loadBook(page.storage, BABY), [{photo: null, caption: "First bath\nShe splashed."}]);
  // An emptied caption stays empty (the original reads back the caption before it).
  caption.value = "";
  dispatch(page.doc, caption, "input");
  assert.deepEqual(loadBook(page.storage, BABY), [{photo: null, caption: ""}]);
  caption.value = "x".repeat(CAPTION_LIMIT + 5);
  dispatch(page.doc, caption, "input");
  assert.equal(loadBook(page.storage, BABY)[0].caption.length, CAPTION_LIMIT);
});

test("turning a page cannot overwrite a book replaced while it was open", async () => {
  const page = housePage(), book = page.bind();
  keepBook(page.storage, BABY, pagesOf(3));
  await book.open();
  const incoming = [{photo: null, caption: "From the other window"}];
  keepBook(page.storage, BABY, incoming);
  page.press("previous");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), incoming);
  assert.equal(page.shown().caption, incoming[0].caption);
  assert.match(page.said.at(-1), /changed/);
  // A replacement between asking a question and answering it must also survive.
  await page.choose("Delete this Page");
  await settle(() => page.box("Confirm deletion of page"));
  keepBook(page.storage, BABY, pagesOf(2));
  dispatch(page.doc, page.part(page.box("Confirm deletion of page"), "Yes"), "click");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(2));
});

test("a caption refused by storage stays editable until a retry succeeds or the player discards it", async () => {
  const page = housePage(), book = page.bind(), {storage} = page;
  keepBook(storage, BABY, pagesOf(2));
  await book.open();
  const field = page.win().children.find(node => node.localName === "textarea");
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  field.value = "At the park";
  dispatch(page.doc, field, "input");
  page.press("previous");
  await settle(() => !book.busy);
  assert.equal(page.shown().caption, field.value);
  assert.equal(page.shown().line, "Pg 2/2");
  assert.match(page.said.at(-1), /quota/);
  storage.setItem = write;
  page.press("previous");
  await settle(() => !book.busy);
  assert.equal(loadBook(storage, BABY)[1].caption, "At the park");
  assert.equal(page.shown().line, "Pg 1/2");
  // Someone else saved a newer copy before the next keystroke.
  keepBook(storage, BABY, pagesOf(3));
  field.value = "Keep this text available to copy";
  dispatch(page.doc, field, "input");
  assert.match(page.said.at(-1), /changed/);
  for (const answer of ["No", "Yes"]) {
    page.press("close");
    await settle(() => page.box("Unsaved caption"));
    dispatch(page.doc, page.part(page.box("Unsaved caption"), answer), "click");
    await settle(() => !book.busy);
    assert.equal(page.win().open, answer === "No");
    if (page.win().open) assert.equal(page.shown().caption, "Keep this text available to copy");
  }
  await book.open();
  assert.equal(page.shown().line, "Pg 3/3");
  assert.deepEqual(loadBook(storage, BABY), pagesOf(3));
});

test("Insert Page and Move Page show the page they act on, and Delete this Page asks about the book's own photo",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const page = housePage();
    const book = page.bind();
    const gallery = await page.gallery();
    const saved = await gallery.save(PHOTO, {room: "Nursery"});
    keepBook(page.storage, BABY, pagesOf(3));
    page.keyZ();
    await settle(() => page.win()?.open);
    page.press("previous");
    await settle(() => page.shown().line === "Pg 2/3");
    // The File button opens the menu, whose items the page shown allows.
    page.press("file");
    assert.equal(page.menu().hidden, false);
    assert.equal(page.menuItem("Delete this Page").disabled, false);
    // A press outside the window closes it.
    dispatch(page.doc, page.doc.body, "pointerdown");
    assert.equal(page.menu().hidden, true);
    await settle();
    await page.choose("Insert Page");
    await settle(() => page.box("Picture Gallery"));
    const pick = page.box("Picture Gallery");
    assert.equal(page.part(pick, "Please select file to insert into babybook").localName, "p");
    assert.deepEqual(pick.descendants().find(node => node.localName === "select").children
      .map(option => option.textContent), [saved.name]);
    dispatch(page.doc, page.part(pick, "OK"), "click");
    // The new page is shown, not the cover.
    await settle(() => page.shown().line === "Pg 2/4");
    const photo = {key: saved.key, id: saved.id, own: false};
    assert.deepEqual(loadBook(page.storage, BABY).map(entry => entry.caption), ["1", NEW_CAPTION, "2", "3"]);
    assert.deepEqual(loadBook(page.storage, BABY)[1].photo, photo);
    // Move Page lists where the page can go; Last Page moves it to the end and shows it there.
    await page.choose("Move Page");
    await settle(() => page.box("Where do you want to move page to?"));
    const move = page.box("Where do you want to move page to?");
    const list = move.descendants().find(node => node.localName === "select");
    assert.deepEqual(list.children.map(option => option.textContent), ["1", "4", "Last Page"]);
    list.selectedIndex = 2;
    dispatch(page.doc, page.part(move, "OK"), "click");
    await settle(() => page.shown().line === "Pg 4/4");
    assert.deepEqual(loadBook(page.storage, BABY).map(entry => entry.caption), ["1", "2", "3", NEW_CAPTION]);
    // Export Photo to Disk downloads the page's photo as a bitmap.
    (await exportPrompt(page)).submit();
    await settle(() => !book.busy);
    assert.deepEqual([page.downloads[0].name, page.downloads[0].type], [saved.name.replace(".jxl", ".bmp"), "image/bmp"]);
    // A page of the book's own photo: Delete this Page asks, then asks whether the gallery's photo goes too.
    page.press("close");
    await settle();
    keepBook(page.storage, BABY, [...loadBook(page.storage, BABY).slice(0, 3), {photo: {...photo, own: true},
      caption: "own"}]);
    page.keyZ();
    await settle(() => page.win().open && page.shown().caption === "own");
    await page.choose("Delete this Page");
    await settle(() => page.box("Confirm deletion of page"));
    const sure = page.box("Confirm deletion of page");
    assert.equal(page.part(sure, DELETE_PAGE).localName, "p");
    assert.equal(page.doc.activeElement, page.part(sure, "No"));
    dispatch(page.doc, page.part(sure, "Yes"), "click");
    await settle(() => page.box("Confirm deletion of snapshot file from disk"));
    const file = page.box("Confirm deletion of snapshot file from disk");
    assert.equal(page.part(file, deletePhoto(saved.name)).localName, "p");
    dispatch(page.doc, page.part(file, "Yes"), "click");
    await settle(() => !book.busy && page.shown().line === "Pg 3/3");
    assert.deepEqual(loadBook(page.storage, BABY).map(entry => entry.caption), ["1", "2", "3"]);
    assert.deepEqual(await gallery.items(), []);
  });

const FILE_QUESTION = "Confirm deletion of snapshot file from disk";

async function confirmPageDeletion(page, book) {
  await page.choose("Delete this Page");
  await settle(() => page.box("Confirm deletion of page"));
  dispatch(page.doc, page.part(page.box("Confirm deletion of page"), "Yes"), "click");
  await settle(() => !book.busy || page.box(FILE_QUESTION));
}

test("a refused page write keeps the snapshot and choosing the same photo keeps its ownership", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  await book.putPhoto(() => gallery.save(PHOTO));
  const pages = loadBook(page.storage, BABY);
  await page.choose("Change Photo");
  await settle(() => page.box("Picture Gallery"));
  dispatch(page.doc, page.part(page.box("Picture Gallery"), "OK"), "click");
  await settle(() => !book.busy || page.box(FILE_QUESTION));
  assert.equal(page.box(FILE_QUESTION), undefined);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  page.storage.setItem = () => { throw new Error("quota"); };
  await confirmPageDeletion(page, book);
  assert.equal(page.box(FILE_QUESTION), undefined);
  assert.match(page.said.at(-1), /quota/);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  assert.equal((await gallery.items())[0].id, pages[0].photo.id);
});

test("another page or book can still use an owned snapshot after its original page is removed", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  await book.putPhoto(() => gallery.save(PHOTO));
  const [first] = loadBook(page.storage, BABY);
  await page.choose("Add Page to End");
  await settle(() => page.box("Picture Gallery"));
  dispatch(page.doc, page.part(page.box("Picture Gallery"), "OK"), "click");
  await settle(() => !book.busy);
  page.press("previous");
  await settle(() => !book.busy);
  await confirmPageDeletion(page, book);
  assert.equal(page.box(FILE_QUESTION), undefined);
  const shared = {...first, photo: {...first.photo, own: false}};
  assert.deepEqual(loadBook(page.storage, BABY), [shared]);
  assert.equal((await gallery.items())[0].id, first.photo.id);
  // A second book starts using a different snapshot while the question is open.
  page.press("close");
  await settle(() => !book.busy);
  await book.putPhoto(() => gallery.save(PHOTO));
  const other = readBabySaveParts(authoredBaby({role: "other"})).name;
  const [, second] = loadBook(page.storage, BABY);
  assert.notEqual(first.photo.key, second.photo.key);
  await confirmPageDeletion(page, book);
  assert.ok(page.box(FILE_QUESTION));
  keepBook(page.storage, other, [second]);
  dispatch(page.doc, page.part(page.box(FILE_QUESTION), "Yes"), "click");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), [shared]);
  assert.deepEqual(loadBook(page.storage, other), [second]);
  assert.equal((await gallery.items()).length, 2);
});

test("Change Photo keeps an owned snapshot in a travelling picture frame", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  await book.putPhoto(() => gallery.save(PHOTO));
  const {key, id} = loadBook(page.storage, BABY)[0].photo;
  const frame = "nursery-camera-frame-closet-1";
  page.storage.setItem("babyz:Nursery:toys", JSON.stringify({away: [], copies: [frame]}));
  page.storage.setItem("babyz:Nursery:toy:" + frame, JSON.stringify({destination: "Attic", photo: {key, id}}));
  const other = await gallery.save(PHOTO);
  await page.choose("Change Photo");
  await settle(() => page.box("Picture Gallery"));
  const picker = page.box("Picture Gallery"), list = picker.descendants().find(node => node.localName === "select");
  list.selectedIndex = list.children.findIndex(option => option.textContent === other.name);
  dispatch(page.doc, page.part(picker, "OK"), "click");
  await settle(() => !book.busy || page.box(FILE_QUESTION));
  assert.equal(page.box(FILE_QUESTION), undefined);
  assert.equal(loadBook(page.storage, BABY)[0].photo.key, other.key);
  assert.ok((await gallery.items()).some(item => item.key === key && item.id === id));
});

test("a frame added during the snapshot question keeps the photo, but a reused name alone does not", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  await book.putPhoto(() => gallery.save(PHOTO));
  const {key, id} = loadBook(page.storage, BABY)[0].photo;
  const frame = "babyz:Attic:toy:attic-camera-frame-closet-1";
  page.storage.setItem(frame, JSON.stringify({photo: {key, id: "0".repeat(64)}}));
  await confirmPageDeletion(page, book);
  assert.ok(page.box(FILE_QUESTION));
  page.storage.setItem(frame, JSON.stringify({photo: {key, id}}));
  dispatch(page.doc, page.part(page.box(FILE_QUESTION), "Yes"), "click");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), []);
  assert.match(page.said.at(-1), /picture frame/);
  assert.equal((await gallery.items())[0].id, id);
});

test("Change Photo rejects a photo removed from the gallery while the picker was open", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  await gallery.save(PHOTO);
  keepBook(page.storage, BABY, pagesOf(1));
  await book.open();
  await page.choose("Change Photo");
  await settle(() => page.box("Picture Gallery"));
  await gallery.remove((await gallery.items())[0]);
  dispatch(page.doc, page.part(page.box("Picture Gallery"), "OK"), "click");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(1));
  assert.match(page.said.at(-1), /photo.*changed/i);
});

async function framePicker(page) {
  const detail = {available: () => true};
  dispatch(page.doc, page.doc.body, "babyz-select-picture", {detail});
  await settle(() => page.box("Select a Picture"));
  const box = page.box("Select a Picture"), list = box.descendants().find(node => node.localName === "select");
  const input = box.descendants().find(node => node.type === "file");
  assert.equal(input.accept, ".bmp,image/bmp");
  assert.ok(page.part(box, "8-bit BMP"));
  return {box, list, input, choice: detail.choice, press: text => dispatch(page.doc, page.part(box, text), "click")};
}

test("Select a Picture offers the saved camera photo to an existing frame without adding a page or copy", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const saved = await gallery.save(PHOTO, {room: "Nursery"});
  await gallery.annotate((await gallery.items())[0], {label: "On the rug"});
  page.resize(320, 480);
  const first = await framePicker(page);
  assert.ok(fittedBox(first.box).right <= 320);
  assert.equal(first.list.children[0].textContent, "On the rug (" + saved.name + ")");
  first.press("Cancel");
  assert.equal(await first.choice, undefined);
  assert.equal(book.busy, false);
  const next = await framePicker(page);
  next.press("OK");
  const {bitmap} = await next.choice;
  assert.deepEqual([bitmap.width, bitmap.height, ...bitmap.pixels.data], [2, 1, ...RED_BLUE]);
  assert.equal((await gallery.items()).length, 1);
  assert.equal(page.storage.getItem(bookKey(BABY)), null);
});

test("a frame can use a gallery bitmap, but a replacement under the same name needs a new choice", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), gallery = await page.gallery();
  page.bind();
  const picture = {width: 2, height: 1};
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => picture});
  const name = "Playing.bmp", bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  await gallery.keep({name, bytes});
  const first = await framePicker(page);
  first.press("OK");
  assert.equal((await first.choice).bitmap, picture);
  const stale = await framePicker(page);
  await gallery.remove((await gallery.items())[0]);
  await gallery.keep({name, bytes: browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE).reverse())});
  stale.press("OK");
  assert.equal(await stale.choice, undefined);
  assert.match(page.said.at(-1), /photo.*changed/i);
  assert.equal((await gallery.items()).length, 1);
});

test("a blocked gallery leaves the frame's disk picker available, including after a file cancellation", async () => {
  const page = housePage();
  page.bind(async () => { throw new Error("Unavailable"); });
  const picker = await framePicker(page);
  assert.ok(picker.list.disabled && page.part(picker.box, "OK").disabled);
  assert.ok(picker.box.descendants().some(node => /Gallery is unavailable/.test(node.textContent)));
  const palette = new Uint8Array(1024);
  palette.set([0, 0, 255, 0, 255, 0, 0, 0]);
  const file = new File([gameBitmap(2, 1, Uint8Array.from(RED_BLUE), palette)], "Snapshot.bmp");
  let visits = 0;
  picker.input.click = () => {
    picker.input.files = ++visits === 1 ? [] : [file];
    dispatch(page.doc, picker.input, "change");
  };
  picker.press("Choose File...");
  assert.ok(picker.box.open);
  picker.press("Choose File...");
  assert.equal((await picker.choice).file, file);
  assert.equal(picker.box.open, false);
});

async function pickBitmap(page, command, file) {
  await page.choose(command);
  await settle(() => page.box("Picture Gallery"));
  const box = page.box("Picture Gallery"), button = page.part(box, "Choose File...");
  const input = box.descendants().find(node => node.type === "file");
  assert.equal(button.localName, "button");
  assert.equal(input.accept, ".bmp,image/bmp,.baby");
  assert.ok(page.part(box, ".bmp or .baby"));
  let opened = false;
  input.click = () => {
    opened = true;
    input.files = file ? [file] : [];
    dispatch(page.doc, input, "change");
  };
  dispatch(page.doc, button, "click");
  assert.ok(opened);
}

test("choosing a BMP works from an empty gallery and keeps different photos with the same name", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const first = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  const next = browserPictureGalleryBmp(2, 1, Uint8Array.from([0, 255, 0, 255, ...RED_BLUE.slice(4)]));
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  await book.open();
  await pickBitmap(page, "Add Page to End");
  const box = page.box("Picture Gallery");
  assert.equal(page.doc.activeElement, page.part(box, "Choose File..."));
  assert.ok(page.part(box, "OK").disabled);
  assert.ok(box.descendants().find(node => node.localName === "select").disabled);
  dispatch(page.doc, box, "keydown", {key: "Escape"});
  await settle(() => !book.busy);
  assert.deepEqual(await gallery.items(), []);
  await pickBitmap(page, "Add Page to End", new File([first], "Garden.bmp"));
  await settle(() => !book.busy);
  const [original] = await gallery.items();
  const entry = item => ({photo: {key: item.key, id: item.id, own: false}, caption: NEW_CAPTION});
  assert.deepEqual(loadBook(page.storage, BABY), [entry(original)]);
  assert.equal(original.name, "Garden.bmp");
  (await exportPrompt(page)).submit();
  await settle(() => !book.busy);
  assert.deepEqual(new Uint8Array(await page.downloads[0].arrayBuffer()), first);
  await pickBitmap(page, "Insert Page", new File([next], "garden.BMP"));
  await settle(() => !book.busy);
  const added = (await gallery.items()).find(item => item.key !== original.key);
  assert.equal(added.name, "garden (2).bmp");
  assert.deepEqual(await gallery.file(added), next);
  assert.deepEqual(loadBook(page.storage, BABY), [entry(added), entry(original)]);
  page.press("next");
  await settle(() => !book.busy);
  const caption = page.win().children.find(node => node.localName === "textarea");
  caption.value = "On the lawn";
  dispatch(page.doc, caption, "input");
  await pickBitmap(page, "Change Photo", new File([next], "Garden.bmp"));
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), [entry(added), {...entry(added), caption: caption.value}]);
  assert.equal((await gallery.items()).length, 2);
  assert.deepEqual(await gallery.file(original), first);
});

test("choosing a BMP checks file size, name, dimensions and both lengths before saving or decoding", async () => {
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  const name = "Garden.bmp", wide = bytes.slice();
  new DataView(wide.buffer).setInt32(18, PHOTO_SIDE + 1, true);
  let decodes = 0, reads = 0;
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap() { decodes++; }});
  await book.open();
  for (const [file, refusal] of [
    [new File([bytes], "Garden.png"), /name/],
    [{name, size: PHOTO_BYTES + 1, arrayBuffer() { reads++; }}, /16 MB/],
    [{name, size: bytes.length + 1, arrayBuffer: () => bytes.buffer}, /whole bitmap/],
    [new File([bytes.slice(0, -1)], name), /length/],
    [new File([wide], name), /pixels a side/],
  ]) {
    await pickBitmap(page, "Add Page to End", file);
    await settle(() => !book.busy);
    assert.match(page.said.at(-1), refusal);
  }
  assert.equal(reads, 0);
  assert.equal(decodes, 0);
  assert.deepEqual(await gallery.items(), []);
  assert.deepEqual(loadBook(page.storage, BABY), []);
});

test("choosing a BMP reuses a matching file at the gallery limit but refuses another photo", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), gallery = await page.gallery();
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  const saved = await gallery.keep({name: "Garden.bmp", bytes});
  const others = Array.from({length: BABYZ_PHOTO_LIMIT - 1}, (_, i) => ({
    kind: "photo", name: `${i}.bmp`, key: `${i}.bmp`,
  }));
  const book = page.bind(async name => name === "browser-game-photo-gallery.js" ? {
    createGamePhotoGallery: () => ({...gallery, items: async () => [...await gallery.items(), ...others]}),
  } : load(name));
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  await book.open();
  await pickBitmap(page, "Add Page to End", new File([bytes], "Garden.bmp"));
  await settle(() => !book.busy);
  const pages = loadBook(page.storage, BABY);
  assert.equal(pages[0].photo.id, saved.id);
  await pickBitmap(page, "Add Page to End", new File([bytes], "Outdoors.bmp"));
  await settle(() => !book.busy);
  assert.match(page.said.at(-1), /Gallery is full/);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  assert.equal((await gallery.items()).length, 1);
});

test("choosing a BMP preserves edits during import and reuses a photo after a refused book write", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  const file = new File([bytes], "Garden.bmp");
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  await book.open();
  await pickBitmap(page, "Add Page to End", {name: file.name, size: file.size, arrayBuffer() {
    keepBook(page.storage, BABY, pagesOf(1));
    return file.arrayBuffer();
  }});
  await settle(() => !book.busy);
  assert.match(page.said.at(-1), /changed/);
  assert.deepEqual(await gallery.items(), []);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(1));
  page.press("close");
  await settle(() => !book.busy);
  await book.open();
  const write = page.storage.setItem;
  page.storage.setItem = () => { throw new Error("quota"); };
  await pickBitmap(page, "Change Photo", file);
  await settle(() => !book.busy);
  assert.match(page.said.at(-1), /quota/);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(1));
  const [saved] = await gallery.items();
  page.storage.setItem = write;
  await pickBitmap(page, "Change Photo", file);
  await settle(() => !book.busy);
  assert.equal(loadBook(page.storage, BABY)[0].photo.id, saved.id);
  assert.equal((await gallery.items()).length, 1);
});

function portraitFile(...pictures) {
  const save = fullBaby({role: "other", dependent: pictures.length === 2});
  const {name, bodyEnd} = readBabySaveParts(save);
  const records = pictures.flatMap(dib => {
    const size = new Uint8Array(4);
    new DataView(size.buffer).setUint32(0, dib.length, true);
    return [size, dib];
  });
  return new File([save.subarray(0, bodyEnd + 9), ...records], name + ".BABY");
}

function portraitDib() {
  const palette = new Uint8Array(1024);
  palette.set([0, 0, 255, 0, 255, 0, 0, 0]);
  return gameBitmap(2, 1, Uint8Array.from(RED_BLUE), palette).slice(14, -PHOTO_TAIL);
}

test("the book previews both .baby portraits and keeps just the selected picture without adopting the baby", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const first = portraitDib(), second = portraitDib();
  second.set([1, 0], 1064);
  const file = portraitFile(first, Uint8Array.of(...second, 9, 8, 7));
  const previews = [];
  Object.assign(page.doc.defaultView, {Blob, async createImageBitmap(blob) {
    const image = {width: 2, height: 1, bytes: new Uint8Array(await blob.arrayBuffer()),
      close() { this.closed = true; }};
    previews.push(image);
    return image;
  }});
  await book.open();
  await pickBitmap(page, "Add Page to End", file);
  await settle(() => page.box("Saved portrait"));
  const box = page.box("Saved portrait"), list = box.descendants().find(node => node.localName === "select");
  const canvas = box.descendants().find(node => node.localName === "canvas");
  assert.deepEqual(list.children.map(item => item.textContent), ["First portrait", "Second portrait"]);
  assert.deepEqual(canvas.calls[0][0].bytes.subarray(14), first);
  assert.equal(page.doc.activeElement, list);
  list.selectedIndex = 1;
  dispatch(page.doc, list, "change");
  assert.deepEqual(canvas.calls[0][0].bytes.subarray(14), second);
  assert.deepEqual(await gallery.items(), []);
  dispatch(page.doc, page.part(box, "Use Photo"), "click");
  await settle(() => !book.busy);
  assert.ok(previews[0].closed && previews[1].closed);
  assert.deepEqual([...page.storage.values.keys()], [bookKey(BABY)]);
  const [item] = await gallery.items();
  assert.equal(item.name, "Second portrait.bmp");
  assert.deepEqual(loadBook(page.storage, BABY), [{caption: NEW_CAPTION, photo: {key: item.key, id: item.id, own: false}}]);
  (await exportPrompt(page)).submit();
  await settle(() => !book.busy);
  const bitmap = new Uint8Array(await page.downloads[0].arrayBuffer());
  assert.deepEqual(bitmap.subarray(14), second);
  assert.equal(new DataView(bitmap.buffer).getUint32(10, true), 1078);
});

test("a damaged first portrait leaves the second available and Cancel or an intervening edit saves nothing", async () => {
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const good = portraitDib(), file = portraitFile(good.subarray(0, -1), good);
  let closed = 0;
  Object.assign(page.doc.defaultView, {Blob,
    createImageBitmap: async () => ({width: 2, height: 1, close() { closed++; }})});
  await book.open();
  await pickBitmap(page, "Add Page to End", file);
  await settle(() => page.box("Saved portrait"));
  const box = page.box("Saved portrait");
  assert.ok(page.part(box, "Second portrait"));
  assert.equal(page.part(box, "First portrait"), undefined);
  assert.ok(box.descendants().some(node => node.textContent.startsWith("One portrait could not be shown.")));
  dispatch(page.doc, box, "keydown", {key: "Escape"});
  await settle(() => !book.busy);
  assert.equal(closed, 1);
  assert.equal(page.storage.length, 0);
  await pickBitmap(page, "Insert Page", portraitFile(good));
  await settle(() => page.box("Saved portrait"));
  keepBook(page.storage, BABY, pagesOf(1));
  dispatch(page.doc, page.part(page.box("Saved portrait"), "Use Photo"), "click");
  await settle(() => !book.busy);
  assert.equal(closed, 2);
  assert.match(page.said.at(-1), /changed/);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(1));
  assert.deepEqual(await gallery.items(), []);
});

test("invalid .baby files and unsafe portrait dimensions never reach the decoder or replace a page", async () => {
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const bad = portraitDib();
  bad[14] = 32;
  const tooWide = new Uint8Array(1064 + PHOTO_SIDE + 4);
  tooWide.set(portraitDib());
  const view = new DataView(tooWide.buffer);
  view.setInt32(4, PHOTO_SIDE + 1, true);
  view.setUint32(20, PHOTO_SIDE + 4, true);
  const file = portraitFile(bad, tooWide);
  let decodes = 0, reads = 0;
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap() { decodes++; }});
  keepBook(page.storage, BABY, pagesOf(1));
  await book.open();
  for (const [source, refusal] of [
    [{name: file.name, size: HOUSE_SAVE_BYTES + 1, arrayBuffer() { reads++; }}, /1 MiB/],
    [{name: file.name, size: file.size - 1, arrayBuffer: () => file.arrayBuffer()}, /whole .baby file/],
    [new File([bad], file.name), /header/],
    [file, /No portrait/],
  ]) {
    await pickBitmap(page, "Change Photo", source);
    await settle(() => !book.busy);
    assert.match(page.said.at(-1), refusal);
  }
  assert.equal(reads, 0);
  assert.equal(decodes, 0);
  assert.deepEqual(loadBook(page.storage, BABY), pagesOf(1));
  assert.deepEqual(await gallery.items(), []);
});

async function exportPrompt(page) {
  await page.choose("Export Photo to Disk");
  const prompt = () => page.box("Please specify file to export the photo to");
  await settle(() => prompt()?.open);
  const dialog = prompt(), form = dialog.children.find(node => node.localName === "form");
  const input = form.descendants().find(node => node.localName === "input");
  assert.equal(page.part(form, "Download").type, "submit");
  return {dialog, input, submit: () => dispatch(page.doc, form, "submit"),
    cancel: () => dispatch(page.doc, page.part(form, "Cancel"), "click")};
}

test("Export Photo to Disk lets the player cancel or rename the copy without changing the book or gallery", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  const {key, id} = await gallery.keep({name: "Garden.bmp", bytes});
  const pages = [{photo: {key, id, own: false}, caption: "A day in the garden"}];
  keepBook(page.storage, BABY, pages);
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  await book.open();
  const shown = page.shown(), photos = await gallery.items();
  const first = await exportPrompt(page);
  assert.equal(first.input.value, "Garden.bmp");
  assert.ok(book.busy);
  first.input.value = "A copy";
  first.cancel();
  await settle(() => !book.busy);
  assert.deepEqual(page.downloads, []);
  assert.deepEqual(page.shown(), shown);
  const next = await exportPrompt(page);
  assert.equal(next.input.value, "Garden.bmp");
  next.input.value = "../Garden";
  next.submit();
  assert.ok(next.dialog.open);
  assert.equal(page.doc.activeElement, next.input);
  assert.deepEqual(page.downloads, []);
  next.input.value = "The garden";
  next.submit();
  await settle(() => !book.busy);
  assert.deepEqual(page.downloads.map(file => file.name), ["The garden.bmp"]);
  assert.deepEqual(new Uint8Array(await page.downloads[0].arrayBuffer()), bytes);
  assert.deepEqual(page.shown(), shown);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  assert.deepEqual(await gallery.items(), photos);
});

test("Export Photo to Disk preserves imported bitmaps and uses the game palette when every colour fits", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const palette = page.doc.createElement("div");
  palette.id = "babyz-photo-palette";
  page.doc.body.append(palette);
  await book.putPhoto(() => gallery.save(PHOTO));
  const {rgba} = await gallery.pixels((await gallery.items())[0]);
  const colors = Array(256).fill("#000000");
  for (const offset of [0, 4]) {
    colors[20 + offset] = "#" + Array.from(rgba.slice(offset, offset + 3), n => n.toString(16).padStart(2, "0")).join("");
  }
  palette.dataset.palette = colors.join(",");
  async function download() {
    const count = page.downloads.length;
    (await exportPrompt(page)).submit();
    await settle(() => !book.busy);
    assert.equal(page.downloads.length, count + 1);
    return new Uint8Array(await page.downloads.at(-1).arrayBuffer());
  }
  const indexed = await download();
  assert.equal(indexed.length, 1078 + 4 + 4000);
  assert.equal(indexed[28], 8);
  assert.deepEqual([...indexed.subarray(1078, 1082)], [20, 24, 0, 0]);
  assert.ok(indexed.subarray(1082).every(byte => !byte));
  // A custom room's colours can fall outside the stock palette.
  palette.dataset.palette = colors.fill("#000000").join(",");
  assert.deepEqual(await download(), browserPictureGalleryBmp(2, 1, rgba));
  page.press("close");
  await settle(() => !book.busy);
  const {key, id} = await gallery.keep({name: "Garden.bmp", bytes: indexed});
  keepBook(page.storage, BABY, [{photo: {key, id, own: false}, caption: "An imported picture"}]);
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  await book.open();
  assert.deepEqual(await download(), indexed);
});

test("a full book refuses Add Page to End, Insert Page and Move Page with the original's warnings", async () => {
  const page = housePage();
  page.bind();
  keepBook(page.storage, BABY, pagesOf(BOOK_PAGES));
  page.keyZ();
  await settle(() => page.win()?.open);
  for (const [item, caption, text] of [["Add Page to End", "Add Page Failed", fullBook(BABY)],
    ["Insert Page", "Insert Page Failed", fullBook(BABY)], ["Move Page", "Move Page Failed", fullMove]]) {
    await page.choose(item);
    await settle(() => page.box(caption));
    assert.equal(page.part(page.box(caption), text).localName, "p");
    dispatch(page.doc, page.part(page.box(caption), "OK"), "click");
    assert.equal(page.box(caption), undefined);
    await settle();
  }
  assert.equal(loadBook(page.storage, BABY).length, BOOK_PAGES);
});

test("Put in Babybook adds a last page: a closed book opens at it, and an open book stays where it is", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage();
  const book = page.bind();
  const gallery = await page.gallery();
  const keep = () => gallery.save(PHOTO, {room: "Nursery"});
  await book.putPhoto(keep);
  await settle(() => page.win()?.open);
  const [first] = await gallery.items();
  assert.deepEqual(loadBook(page.storage, BABY), [{photo: {key: first.key, id: first.id, own: true},
    caption: NEW_CAPTION}]);
  assert.deepEqual([page.shown().line, page.shown().caption], ["Pg 1/1", NEW_CAPTION]);
  assert.deepEqual(page.said, [`The photo is kept in the Picture Gallery as ${first.name} and is the last page of ` +
    `${BABY}'s Baby Book.`]);
  // The page's photo is the gallery's, decoded and drawn at its own size in the middle of its place. The JPEG XL
  // decoder may round a channel by one.
  const canvas = page.photo();
  await settle(() => canvas.calls.length);
  const decoded = Array.from(canvas.calls[0][0].pixels.data);
  assert.ok(decoded.length === RED_BLUE.length && decoded.every((value, index) => Math.abs(value - RED_BLUE[index]) <= 1),
    String(decoded));
  assert.deepEqual(canvas.calls[0].slice(1), photoPlace(2, 1, canvas.width, canvas.height));
  page.press("previous");
  await settle(() => page.shown().line === "Cover Page");
  await book.putPhoto(keep);
  assert.equal(page.shown().line, "Cover Page");
  assert.equal(loadBook(page.storage, BABY).length, 2);
  // A full book keeps no photo and warns.
  keepBook(page.storage, BABY, pagesOf(BOOK_PAGES));
  let kept = 0;
  book.putPhoto(async () => { kept++; return null; });
  await settle(() => page.box("Add Page Failed"));
  assert.equal(page.part(page.box("Add Page Failed"), fullBook(BABY)).localName, "p");
  assert.equal(kept, 0);
});

async function picturedBaby(page, role) {
  const save = authoredBaby({role}), id = await sha256(save);
  const name = readBabySaveParts(save).name;
  const care = {energy: 50, fullness: 50, fatness: 50, sickness: 0, medicine: 0, illness: 0,
    chickenPox: 0, savedTime: 123, lastMealTime: 0};
  const key = "babyz:adoption:" + id;
  page.storage.setItem(key, JSON.stringify({version: 1, name, room: "Playroom", care, house: true}));
  return {name, id, key};
}

test("a solo portrait follows a renamed active baby and rechecks the name after the gallery save", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), gallery = await page.gallery();
  const active = await picturedBaby(page, "kept");
  const book = page.bind(load, {active: active.id, first: await sha256(authoredBaby({role: "source"}))});
  const renamed = readBabySaveParts(authoredBaby({role: "other"})).name;
  const rename = name => page.storage.setItem(active.key, JSON.stringify({...JSON.parse(page.storage.getItem(active.key)), name}));
  rename(renamed);
  // Another baby can take the old name before the preview is saved.
  keepBook(page.storage, active.name, pagesOf(1));
  await book.putPhoto(() => gallery.save(PHOTO));
  assert.deepEqual(loadBook(page.storage, active.name), pagesOf(1));
  const pages = loadBook(page.storage, renamed);
  assert.equal(pages.length, 1);
  assert.equal(page.shown().title, `Baby Book for ${renamed}`);
  await book.putPhoto(async () => {
    const saved = await gallery.save(PHOTO);
    rename(readBabySaveParts(authoredBaby({role: "source"})).name);
    return saved;
  });
  assert.match(page.said.at(-1), /renamed/);
  assert.deepEqual(loadBook(page.storage, renamed), pages);
  assert.deepEqual(loadBook(page.storage, active.name), pagesOf(1));
  page.storage.removeItem(active.key);
  let saves = 0;
  await book.putPhoto(() => { saves++; });
  assert.equal(saves, 0);
  assert.match(page.said.at(-1), /no longer in this household/);
});

test("a replacement starter cannot receive a portrait of the earlier resident under the same key and name", async () => {
  await loadBrowserPictureJxl({encoder: true});
  for (const guest of [false, true]) {
    const page = housePage(), first = await picturedBaby(page, "kept");
    const gallery = await page.gallery();
    const other = await picturedBaby(page, "other");
    const record = JSON.parse(page.storage.getItem(first.key));
    delete record.house;
    const identity = id => first.id.slice(0, 8) + id.slice(8);
    let current;
    const book = page.bind(load, {active: guest ? other.id : first.id, first: first.id, starterId: () => current});
    const ids = guest ? [first.id] : null;
    const keep = () => page.storage.setItem(first.key, JSON.stringify(record));
    // The house keeps the starter before the first explicit Save.
    keep();
    await book.putPhoto(() => gallery.save(PHOTO), ids);
    const pages = loadBook(page.storage, first.name);
    assert.equal(pages.length, 1);
    // An explicit Save can give the active starter an identity without reloading.
    if (!guest) {
      current = record.nativeId = identity(other.id);
      keep();
    }
    let saves = 0;
    const replacement = identity(await sha256(authoredBaby({role: "source"})));
    await book.putPhoto(() => {
      saves++;
      record.nativeId = replacement;
      keep();
      return {key: "babyz0.jxl", id: other.id, name: "babyz0.jxl"};
    }, ids);
    assert.equal(saves, 1);
    assert.match(page.said.at(-1), /identity changed/);
    assert.deepEqual(loadBook(page.storage, first.name), pages);
    await book.putPhoto(() => { saves++; }, ids);
    assert.equal(saves, 1);
    assert.match(page.said.at(-1), /identity changed/);
  }
});

test("a playmate portrait opens that baby's book and keeps an edit made during the gallery save", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const guest = await picturedBaby(page, "other");
  await book.putPhoto(() => {
    keepBook(page.storage, guest.name.toUpperCase(), pagesOf(1));
    return gallery.save(PHOTO, {room: "Playroom"});
  }, [guest.id]);
  assert.equal(page.box(GROUP_PHOTO.caption), undefined);
  assert.equal(page.shown().title, `Baby Book for ${guest.name}`);
  assert.equal(page.shown().line, "Pg 2/2");
  assert.deepEqual(loadBook(page.storage, BABY), []);
  const pages = loadBook(page.storage, guest.name);
  assert.deepEqual(pages.map(item => item.caption), ["1", NEW_CAPTION]);
  assert.equal(pages[1].photo.own, true);
});

test("a Playroom group shot goes to the selected books with one caption and a shared gallery photo", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const guests = await Promise.all(["other", "source", "kept"].map(role => picturedBaby(page, role)));
  const put = book.putPhoto(() => gallery.save(PHOTO, {room: "Playroom"}), guests.map(baby => baby.id));
  const box = page.box(GROUP_PHOTO.caption), list = box.descendants().find(item => item.localName === "select");
  const caption = box.descendants().find(item => item.localName === "textarea");
  const add = page.part(box, "Add Photo");
  assert.equal(list.multiple, true);
  assert.equal(caption.maxLength, CAPTION_LIMIT);
  assert.equal(caption.value, NEW_CAPTION);
  const sorted = guests.map(baby => baby.name).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  assert.deepEqual(list.children.map(option => option.textContent), sorted);
  assert.ok(list.children.every(option => option.selected));
  for (const option of list.children) option.selected = false;
  dispatch(page.doc, list, "change");
  assert.equal(add.disabled, true);
  dispatch(page.doc, list, "dblclick");
  assert.equal(box.open, true);
  dispatch(page.doc, page.part(box, "Add to all baby books"), "click");
  assert.equal(add.disabled, false);
  assert.equal(box.open, true);
  assert.ok(list.children.every(option => option.selected));
  list.children[1].selected = false;
  dispatch(page.doc, list, "change");
  caption.value = "In the Playroom\nTogether";
  dispatch(page.doc, add, "click");
  await put;
  assert.equal(box.open, false);
  assert.equal(page.shown().title, `Baby Book for ${sorted[2]}`);
  const photos = await gallery.items();
  assert.equal(photos.length, 1);
  const entry = {photo: {key: photos[0].key, id: photos[0].id, own: false}, caption: caption.value};
  assert.deepEqual(loadBook(page.storage, sorted[0]), [entry]);
  assert.deepEqual(loadBook(page.storage, sorted[1]), []);
  assert.deepEqual(loadBook(page.storage, sorted[2]), [entry]);
  await page.choose("Delete this Page");
  await settle(() => page.box("Confirm deletion of page"));
  dispatch(page.doc, page.part(page.box("Confirm deletion of page"), "Yes"), "click");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, sorted[2]), []);
  assert.deepEqual(loadBook(page.storage, sorted[0]), [entry]);
  assert.equal((await gallery.items()).length, 1);
});

test("an import and an adoption share a photo in their own books using the imported baby's current name", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const first = await picturedBaby(page, "kept");
  const save = authoredBaby({role: "other"}), id = await sha256(save), name = readBabySaveParts(save).name;
  keepBaby(page.storage, id, {room: "Nursery", save});
  page.storage.setItem(IMPORT_PREFIX + id, "ABX");
  const put = book.putPhoto(() => gallery.save(PHOTO, {room: "Playroom"}), [id, first.id]);
  const box = page.box(GROUP_PHOTO.caption);
  dispatch(page.doc, page.part(box, "Add Photo"), "click");
  await put;
  const pages = loadBook(page.storage, name);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].photo.own, false);
  assert.deepEqual(loadBook(page.storage, first.name), pages);
});

test("cancel or a renamed group member leaves the snapshot out of both books", async () => {
  const page = housePage(), book = page.bind();
  const first = await picturedBaby(page, "kept"), next = await picturedBaby(page, "other");
  let saves = 0;
  const put = () => book.putPhoto(() => { saves++; return null; }, [first.id, next.id]);
  const answer = text => dispatch(page.doc, page.part(page.box(GROUP_PHOTO.caption), text), "click");
  const cancelled = put();
  answer("Cancel");
  await cancelled;
  assert.equal(saves, 0);
  const changing = put();
  const replacement = readBabySaveParts(authoredBaby({role: "source"})).name;
  page.storage.setItem(next.key, JSON.stringify({...JSON.parse(page.storage.getItem(next.key)), name: replacement}));
  answer("Add Photo");
  await changing;
  assert.equal(saves, 0);
  assert.match(page.said.at(-1), /renamed/);
  for (const name of [first.name, next.name, replacement]) assert.deepEqual(loadBook(page.storage, name), []);
});

test("a full book warns and the other selected baby still gets the group shot", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const first = await picturedBaby(page, "kept"), next = await picturedBaby(page, "other");
  keepBook(page.storage, first.name, pagesOf(BOOK_PAGES));
  const put = book.putPhoto(() => gallery.save(PHOTO, {room: "Playroom"}), [first.id, next.id]);
  dispatch(page.doc, page.part(page.box(GROUP_PHOTO.caption), "Add Photo"), "click");
  await settle(() => page.box("Add Page Failed"));
  const warning = page.box("Add Page Failed");
  assert.equal(page.part(warning, fullBook(first.name)).localName, "p");
  dispatch(page.doc, page.part(warning, "OK"), "click");
  await put;
  assert.deepEqual(loadBook(page.storage, first.name), pagesOf(BOOK_PAGES));
  assert.equal(loadBook(page.storage, next.name).length, 1);
  assert.equal(page.shown().title, `Baby Book for ${next.name}`);
});

test("a failed second book write undoes only unchanged pages from this shot", async () => {
  const page = housePage(), {storage} = page;
  const next = await picturedBaby(page, "other"), shot = {key: "babyz0.jxl", id: await sha256(PHOTO)};
  const write = storage.setItem;
  keepBook(storage, BABY, pagesOf(1));
  for (const edited of [false, true]) {
    storage.setItem = (key, value) => {
      if (key === bookKey(next.name)) {
        if (edited) write(bookKey(BABY), JSON.stringify({version: 1, pages: pagesOf(3)}));
        throw new Error("quota");
      }
      write(key, value);
    };
    assert.throws(() => appendBookPhoto(storage, [BABY, next.name], shot, NEW_CAPTION), /quota/);
    assert.deepEqual(loadBook(storage, BABY), pagesOf(edited ? 3 : 1));
    assert.deepEqual(loadBook(storage, next.name), []);
  }
});

test("a baby the page knows by no name gets a book of the name the player types", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage({name: null});
  const book = page.bind();
  const gallery = await page.gallery();
  const putting = book.putPhoto(() => gallery.save(PHOTO, {room: "Nursery"}));
  await settle(() => page.box("New Baby Book"));
  const naming = page.box("New Baby Book"), field = naming.descendants().find(node => node.localName === "input");
  const ok = page.part(naming, "OK");
  assert.equal(ok.disabled, true);
  field.value = "a/b";
  dispatch(page.doc, field, "input");
  assert.equal(ok.disabled, true);
  field.value = " the new book ";
  dispatch(page.doc, field, "input");
  assert.equal(ok.disabled, false);
  dispatch(page.doc, ok, "click");
  await putting;
  assert.equal(loadBook(page.storage, "the new book").length, 1);
  assert.equal(page.shown().title, "Baby Book for the new book");
  // The next photo goes into the same book without asking again.
  page.press("close");
  await settle();
  await book.putPhoto(() => gallery.save(PHOTO, {room: "Nursery"}));
  assert.equal(loadBook(page.storage, "the new book").length, 2);
  assert.deepEqual([...page.storage.values.keys()], [bookKey("the new book")]);
});

test("a missing filename suggests a later gallery photo only on the page the player chooses", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const missing = "Garden.BMP", pages = pagesOf(2).map(entry => ({...entry, missing}));
  keepBook(page.storage, BABY, pages);
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  page.resize(320, 480);
  await book.open();
  // Show the missing picture before the later upload.
  await settle(() => page.photo().calls.length);
  assert.equal(page.photo().calls[0][0].dataset.bookBitmap, String(BOOK_WINDOW.missing));
  const find = page.part(page.win(), "Find " + missing + "...");
  assert.ok(!find.hidden);
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  const name = "garden.bmp", first = await gallery.keep({name, bytes});
  await gallery.annotate(first, {label: "On the swing"});
  await gallery.keep({name: "Outside.bmp", bytes});
  async function prompt() {
    await settle(() => page.box("Picture Gallery"));
    const box = page.box("Picture Gallery"), list = box.descendants().find(node => node.localName === "select");
    assert.ok(fittedBox(box).right <= 320);
    assert.ok(page.part(box, "Find " + missing));
    assert.equal(list.children[list.selectedIndex].textContent, name);
    return async text => {
      dispatch(page.doc, page.part(box, text), "click");
      await settle(() => !book.busy);
    };
  }
  dispatch(page.doc, find, "click");
  await (await prompt())("Cancel");
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  await page.choose("Change Photo");
  const accept = await prompt();
  const changed = browserPictureGalleryBmp(2, 1, Uint8Array.from([0, 255, 0, 255, ...RED_BLUE.slice(4)]));
  const {key, id} = await gallery.keep({name, bytes: changed, expectedId: first.id});
  await accept("OK");
  assert.match(page.said.at(-1), /removed or changed/);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  dispatch(page.doc, find, "click");
  await (await prompt())("OK");
  assert.ok(find.hidden);
  assert.deepEqual(loadBook(page.storage, BABY), [pages[0], {caption: "2", photo: {key, id, own: false}}]);
  page.press("previous");
  await settle(() => !book.busy && page.shown().line === "Pg 1/2");
  assert.ok(!find.hidden);
});

test("Find starts without a selection when no filename matches and accepts a chosen file", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), book = page.bind(), gallery = await page.gallery();
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.from(RED_BLUE));
  await gallery.keep({name: "Another.bmp", bytes});
  const pages = [{caption: "At the park", photo: null, missing: "Park.bmp"}];
  keepBook(page.storage, BABY, pages);
  Object.assign(page.doc.defaultView, {Blob, createImageBitmap: async () => ({width: 2, height: 1})});
  await book.open();
  await page.choose("Change Photo");
  await settle(() => page.box("Picture Gallery"));
  const box = page.box("Picture Gallery"), list = box.descendants().find(node => node.localName === "select");
  assert.equal(list.selectedIndex, -1);
  assert.equal(page.part(box, "OK").disabled, true);
  list.selectedIndex = 0;
  dispatch(page.doc, list, "change");
  assert.equal(page.part(box, "OK").disabled, false);
  dispatch(page.doc, page.part(box, "Cancel"), "click");
  await settle(() => !book.busy);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  await pickBitmap(page, "Change Photo", new File([bytes], "A walk.bmp"));
  await settle(() => !book.busy);
  const {key, id} = (await gallery.items()).find(item => item.name === "A walk.bmp");
  assert.deepEqual(loadBook(page.storage, BABY), [{caption: pages[0].caption, photo: {key, id, own: false}}]);
  assert.equal(JSON.parse(page.storage.getItem(bookKey(BABY))).version, 1);
});

test("a page awaiting a later upload can draw its missing picture while the gallery is unavailable", async () => {
  const page = housePage(), book = page.bind(async () => { throw new Error("Gallery unavailable."); });
  keepBook(page.storage, BABY, [{photo: null, caption: "Outside", missing: "Garden.bmp"}]);
  await book.open();
  await settle(() => page.photo().calls.length || page.said.length);
  assert.deepEqual(page.said, []);
  assert.equal(page.photo().calls[0][0].dataset.bookBitmap, String(BOOK_WINDOW.missing));
  assert.ok(!page.part(page.win(), "Find Garden.bmp...").hidden);
});

test("a page whose photo the gallery no longer keeps shows the missing-photo bitmap", async () => {
  const page = housePage();
  page.bind();
  keepBook(page.storage, BABY, [{photo: {key: "babyz7.jxl", id: "0".repeat(64), own: false}, caption: "gone"}]);
  page.keyZ();
  await settle(() => page.photo()?.calls.length);
  const [[image, ...place]] = page.photo().calls;
  assert.equal(image.dataset.bookBitmap, String(BOOK_WINDOW.missing));
  assert.deepEqual(place, photoPlace(157, 138, page.photo().width, page.photo().height));
});

test("the book exists only where the page carries its artwork and keeps photos", () => {
  assert.equal(housePage({art: false}).bind(), null);
  for (const [protocol, shown] of [["file:", false], ["http:", true]]) {
    const page = housePage(), on = node => Object.assign(node, {addEventListener() {}});
    const nodes = {"babyz-storage": {dataset: {room: "Nursery"}}, "babyz-storage-status": {textContent: ""},
      "babyz-back-up": on({}), "babyz-restore": on({}), "babyz-restore-file": on({})};
    const own = page.doc.getElementById;
    Object.assign(page.doc, {location: {protocol}, getElementById: id => nodes[id] ?? own(id)});
    bindBabyzStorage(page.doc, {getStorage: () => memoryStorage(), getSession: () => memoryStorage(),
      getIndexedDB: () => page.indexedDB, loadShared: load});
    assert.equal(page.panel.children.some(node => node.id === "babyz-book-open"), shown, protocol);
    page.keyZ();
    assert.equal(page.win(), null, protocol);
  }
});
