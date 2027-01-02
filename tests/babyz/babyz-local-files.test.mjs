// File Manager on the house page (web/babyz/local-files-plan.mjs, local-files.mjs): the bitmaps the Picture Gallery
// takes in, a camera photo written as the original's camera writes one, a .babybook file read and written as the
// original reads and writes it, a book's ZIP, and the shared File Manager window with Babyz's folders on a model of the
// page, with the photo store on a model of IndexedDB and the JPEG XL codec in Node
// (babyz/photos-and-baby-book.md#local-files). The book and camera fixtures are built independently of the exporters.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {song} from "./midi-fixture.mjs";
import {addRecord, readRecordLibrary, RECORDS_KEY, removeRecord} from "../../web/babyz/record-library.mjs";
import {BOOK_PAGES, CAPTION_LIMIT, bookKey, keepBook, loadBook} from "../../web/babyz/book-plan.mjs";
import {bindBabyzLocalFiles} from "../../web/babyz/local-files.mjs";
import {babyBookArchive, babyBookName, BabyzFileError, bookPhotoName, checkBitmap, gameBitmap, gamePalette,
  PHOTO_TAIL, photoName, readBabyBook, writeBabyBook} from "../../web/babyz/local-files-plan.mjs";
import {BABYZ_PHOTO_LIMIT, createBabyzPhotoGallery} from "../../web/babyz/photos.mjs";
import {BABYZ_GALLERY_DATABASE, BABYZ_LOCAL_FILES_DATABASE} from "../../web/babyz/storage.mjs";
import {readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {unpackArchive} from "../../web/shared/browser-file-archive-worker.js";
import {createBackupArchiveWriter} from "../../web/shared/browser-file-backup.js";
import * as gameGallery from "../../web/shared/browser-game-photo-gallery.js";
import * as nativePhotos from "../../web/shared/browser-native-photo-storage.js";
import {encodePhotoPng} from "../../web/shared/browser-photo-encoding.js";
import {browserPictureGalleryBmp} from "../../web/shared/browser-picture-gallery.js";
import {createBrowserPictureKeeper} from "../../web/shared/browser-picture-keep.js";
import {loadBrowserPictureJxl} from "../../web/shared/browser-picture-jxl.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {localFilesDocument, localFilesIdle, localFilesWindowView} from "../shared/local-files-window-dom.mjs";
import {authoredBaby, fullBaby, memoryStorage} from "./kept-baby-fixture.mjs";

const keeper = createBrowserPictureKeeper({Worker: null, quiet: 0});
const MODULES = {
  "browser-picture-keep.js": {browserPictureKeeper: () => keeper},
  "browser-native-photo-storage.js": {...nativePhotos,
    openBrowserNativePhotoStorage: options => nativePhotos.openBrowserNativePhotoStorage({...options, keeper})},
  "browser-game-photo-gallery.js": {createGamePhotoGallery: options =>
    gameGallery.createGamePhotoGallery({...options, keeper, BroadcastChannel: null})},
};
const load = async name => MODULES[name] ?? import("../../web/shared/" + name);
// The name of the baby the fixture builds, whose book the tests keep.
const BABY = readBabySaveParts(authoredBaby()).name;
const OWN = String.fromCharCode(0xa7), END = String.fromCharCode(0xa4);
const latin = bytes => String.fromCharCode(...bytes);
// The bytes of a text of characters below 256, one byte each, as a Windows-1252 file holds most of them.
const latinBytes = text => Uint8Array.from(text, character => character.charCodeAt(0));

// An authored Windows bitmap: its info header's size, bits, compression and colours as given, rows padded with zeros,
// each pixel byte its own value below the colours.
function bitmapFile({width = 3, height = 2, bits = 8, header = 40, compression = 0, colours = bits <= 8 ? 2 ** bits : 0,
  seed = 1} = {}) {
  const stride = Math.ceil(width * bits / 32) * 4, rows = Math.abs(height), used = Math.ceil(width * bits / 8);
  const masks = compression === 3 && header === 40 ? 12 : 0, offset = 14 + header + masks + colours * 4;
  const bytes = new Uint8Array(offset + stride * rows), view = new DataView(bytes.buffer);
  bytes.set([0x42, 0x4d]);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, offset, true);
  view.setUint32(14, header, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, bits, true);
  view.setUint32(30, compression, true);
  view.setUint32(34, stride * rows, true);
  view.setUint32(46, bits <= 8 ? colours : 0, true);
  for (let index = 0; index < colours; index++) {
    bytes.set([index * seed & 255, index * 3 & 255, index * 5 & 255], 14 + header + masks + index * 4);
  }
  if (masks) bytes.set([0, 0, 0xff, 0, 0, 0xff, 0, 0, 0xff, 0, 0, 0], 14 + header);
  for (let row = 0; row < rows; row++) {
    for (let at = 0; at < used; at++) {
      bytes[offset + row * stride + at] = (row * 7 + at * seed) % (bits <= 8 ? 2 ** bits : 256);
    }
  }
  return bytes;
}
const refusedWith = (code, pattern) => error => error instanceof BabyzFileError && error.code === code &&
  pattern.test(error.message);

// A palette with the original's repeats: white at 0 and 245, black at 9 and 50, red at 10, blue at 11, grays elsewhere.
const COLORS = Array.from({length: 256}, (_, index) => "#" + index.toString(16).padStart(2, "0").repeat(3));
Object.assign(COLORS, {0: "#ffffff", 9: "#000000", 10: "#ff0000", 11: "#0000ff", 50: "#000000", 245: "#ffffff"});
const PALETTE = gamePalette(COLORS.join(","));

test("the gallery takes uncompressed bitmaps of the kinds its packer keeps and refuses others with a sentence", () => {
  assert.deepEqual(checkBitmap(bitmapFile()), {width: 3, height: 2, bits: 8});
  assert.deepEqual(checkBitmap(bitmapFile({bits: 24, height: -2})), {width: 3, height: 2, bits: 24});
  assert.deepEqual(checkBitmap(bitmapFile({bits: 4, colours: 16})), {width: 3, height: 2, bits: 4});
  assert.deepEqual(checkBitmap(bitmapFile({bits: 32, compression: 3})), {width: 3, height: 2, bits: 32});
  assert.deepEqual(checkBitmap(bitmapFile({bits: 24, header: 108})), {width: 3, height: 2, bits: 24});
  assert.deepEqual(checkBitmap(bitmapFile({bits: 8, header: 124, colours: 4})), {width: 3, height: 2, bits: 8});
  const longer = Uint8Array.from([...bitmapFile(), 0]);
  const cases = [
    [latinBytes("GIF89a and more bytes than a bitmap header holds, to be long enough"), /not a Windows bitmap/],
    [longer, /another length/],
    [bitmapFile({header: 12, colours: 0, bits: 24, width: 8}), /kind of bitmap/],
    [bitmapFile({compression: 1}), /compressed/],
    [bitmapFile({bits: 2, colours: 4}), /colours are of a kind/],
    [bitmapFile({width: 4097, height: 1, bits: 1}), /4097 × 1 pixels/],
    [bitmapFile({width: 2048, height: 2049, bits: 1}), /4,194,304 pixels/],
  ];
  for (const [bytes, pattern] of cases) {
    assert.throws(() => checkBitmap(bytes), refusedWith("bitmap", pattern), pattern);
  }
  const cut = bitmapFile().slice(0, -4);
  new DataView(cut.buffer).setUint32(2, cut.length, true);
  assert.throws(() => checkBitmap(cut), refusedWith("bitmap", /past the end of the file/));
});

test("a photo keeps a Windows file name the gallery can hold", () => {
  assert.equal(photoName("Garden " + String.fromCharCode(0xe9) + "t" + String.fromCharCode(0xe9) + ".BMP"),
    "Garden " + String.fromCharCode(0xe9) + "t" + String.fromCharCode(0xe9) + ".BMP");
  for (const name of ["Garden.png", "a:b.bmp", "x".repeat(237) + ".bmp", String.fromCodePoint(0x65e5) + ".bmp"]) {
    assert.throws(() => photoName(name), refusedWith("photo-name", /cannot be kept in the Picture Gallery/), name);
  }
});

test("a camera photo goes out as the original's camera writes one: the 8-bit DIB, the palette and 4,000 zero bytes",
  () => {
    assert.deepEqual([...PALETTE.subarray(0, 12)], [255, 255, 255, 0, 1, 1, 1, 0, 2, 2, 2, 0]);
    assert.deepEqual([...PALETTE.subarray(40, 48)], [0, 0, 255, 0, 255, 0, 0, 0]);
    assert.throws(() => gamePalette(COLORS.slice(1).join(",")), /256 colours/);
    // White, black, red, a red the codec moved a little, and a clear pixel; then blue, gray 100, white.
    const rgba = Uint8Array.from([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255, 250, 3, 2, 255, 9, 9, 9, 0,
      0, 0, 255, 255, 100, 100, 100, 255, 255, 255, 255, 255, 0, 0, 0, 255, 0, 0, 0, 255]);
    const bytes = gameBitmap(5, 2, rgba, PALETTE), view = new DataView(bytes.buffer);
    assert.equal(bytes.length, 14 + 40 + 1024 + 8 * 2 + PHOTO_TAIL);
    assert.deepEqual([latin(bytes.subarray(0, 2)), view.getUint32(2, true), view.getUint32(6, true),
      view.getUint32(10, true)], ["BM", bytes.length, 0, 1078]);
    assert.deepEqual([14, 18, 22, 30, 34, 38, 42, 46, 50].map(at => view.getInt32(at, true)),
      [40, 5, 2, 0, 16, 0, 0, 0, 0]);
    assert.deepEqual([view.getUint16(26, true), view.getUint16(28, true)], [1, 8]);
    assert.deepEqual(bytes.subarray(54, 1078), PALETTE);
    // The rows from the bottom up: the second row first.
    assert.deepEqual([...bytes.subarray(1078, 1094)], [11, 100, 245, 9, 9, 0, 0, 0, 245, 9, 10, 10, 245, 0, 0, 0]);
    assert.ok(bytes.subarray(1094).every(byte => byte === 0));
    assert.deepEqual(checkBitmap(bytes), {width: 5, height: 2, bits: 8});
  });

// The camera leaves biClrUsed at zero (the full palette) and writes the entire zero-filled allocation.
function cameraFile(width) {
  const bitmap = bitmapFile({width});
  const file = new Uint8Array(bitmap.length + 4000), view = new DataView(file.buffer);
  file.set(bitmap);
  view.setUint32(2, file.length, true);
  view.setUint32(46, 0, true);
  return file;
}

test("camera files match independent 8-bit bitmaps for all four row paddings", () => {
  for (const width of [1, 2, 3, 4]) {
    const file = cameraFile(width), rgba = [];
    // The two rows of bitmapFile in top-down order. Palette entry i has BGR values i, 3i, 5i.
    for (const first of [7, 0]) {
      for (let i = first; i < first + width; i++) rgba.push(i * 5, i * 3, i, 255);
    }
    assert.deepEqual(checkBitmap(file), {width, height: 2, bits: 8});
    assert.deepEqual(gameBitmap(width, 2, Uint8Array.from(rgba), file.subarray(54, 1078)), file);
  }
});

// A book as the original writes it: CR LF line ends, a typed line break as CR CR LF.
const originalBytes = () => latinBytes(
  `${OWN}${BABY} - 1.bmp\r\nFirst\r\r\nsmile${END}\r\n@@@@@@@@\r\n` +
  `BabyPix\\${BABY}.bmp\r\n\x80 and \xe9${END}\r\n@@@@@@@@\r\n` +
  `${OWN}${BABY} - 3.bmp\r\n${END}\r\n@@@@@@@@\r\n`);

test("a .babybook file is read as the original reads it and written back byte for byte", () => {
  const pages = readBabyBook(originalBytes());
  assert.deepEqual(pages, [
    {reference: `${OWN}${BABY} - 1.bmp`, own: true, file: `${BABY} - 1.bmp`, caption: "First\nsmile"},
    {reference: `BabyPix\\${BABY}.bmp`, own: false, file: `${BABY}.bmp`, caption: "€ and é"},
    {reference: `${OWN}${BABY} - 3.bmp`, own: true, file: `${BABY} - 3.bmp`, caption: ""}]);
  assert.deepEqual(writeBabyBook(pages), originalBytes());
  // The reader skips the spaces and line ends after a name, after the ¤ and after the line of @, so a caption loses
  // those it starts with. An empty caption is read as empty.
  const loose = latinBytes(`one.bmp\r\n\r\n   kept${END}  \r\n@@@@@@@@\r\n\r\ntwo.bmp\r\n${END}\r\n@@@@@@@@`);
  assert.deepEqual(readBabyBook(loose).map(page => [page.file, page.caption]), [["one.bmp", "kept"], ["two.bmp", ""]]);
  assert.deepEqual(readBabyBook(new Uint8Array()), []);
});

test("a .babybook file the original would read wrongly is refused before anything is kept", () => {
  const page = (name, caption = "c") => `${name}\r\n${caption}${END}\r\n@@@@@@@@\r\n`, bytes = latinBytes;
  const cases = [
    [bytes(page("a.bmp") + "\x1a"), /Ctrl\+Z/],
    [bytes("\r\n" + page("a.bmp")), /page 1 has no photo line/],
    [bytes(page("a.bmp") + "b.bmp\r\nno end\r\n"), /page 2 ends before/],
    [bytes(page("a.bmp") + `b.bmp\r\nc${END}\r\n@@@\r\n`), /page 2 has no line of @@@@@@@@/],
    [bytes(page("x".repeat(256))), /more than 255 characters/],
    [bytes(page("a.bmp", "c".repeat(CAPTION_LIMIT + 1))), /caption of more than 4095 characters/],
    [bytes(page("a.bmp").repeat(BOOK_PAGES + 1)), /more than 100 pages/],
  ];
  for (const [file, pattern] of cases) assert.throws(() => readBabyBook(file), refusedWith("book", pattern), pattern);
  assert.equal(readBabyBook(bytes(page("a.bmp", "c".repeat(CAPTION_LIMIT)).repeat(BOOK_PAGES))).length, BOOK_PAGES);
});

test("a page the original could not read back is refused by name, and a book is named after its file", () => {
  const write = caption => () => writeBabyBook([{reference: "a.bmp", caption: "fine"}, {reference: "b.bmp", caption}]);
  assert.throws(write(`a ${END} b`), refusedWith("book-caption", /Page 2's caption holds ¤/));
  assert.throws(write(String.fromCodePoint(0x1f600)), refusedWith("book-caption", /cannot show/));
  // Each line break is two characters in the original's buffer.
  assert.throws(write("\n".repeat(2048)), refusedWith("book-caption", /once each line break is counted as two/));
  assert.equal(writeBabyBook([{reference: "a.bmp", caption: "\n".repeat(2047)}]).length, 5 + 2 + 3 * 2047 + 3 + 10);
  assert.equal(babyBookName(BABY + ".babybook"), BABY);
  assert.equal(babyBookName(BABY + ".BabyBook"), BABY);
  for (const name of [".babybook", "a:b.babybook", " padded.babybook", String.fromCodePoint(0x65e5) + ".babybook"]) {
    assert.throws(() => babyBookName(name), refusedWith("book-name", /Name the file after the baby/), name);
  }
});

// The members of a ZIP that stores its members.
async function zipMembers(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer()), view = new DataView(bytes.buffer), members = [];
  for (let at = 0; view.getUint32(at, true) === 0x04034b50;) {
    const size = view.getUint32(at + 18, true), length = view.getUint16(at + 26, true);
    const start = at + 30 + length + view.getUint16(at + 28, true);
    const path = new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + length));
    members.push([path, bytes.slice(start, start + size)]);
    at = start + size;
  }
  return members;
}

test("a book goes out as a ZIP of its folder, every page naming a photo of the folder by its page", async () => {
  const photo = bitmapFile(), pages = [{caption: "one"}, {caption: "two"}];
  const members = await zipMembers(babyBookArchive(BABY, pages, [photo, null], createBackupArchiveWriter()));
  assert.deepEqual(members.map(([path]) => path), [`Baby Book/${BABY}/${BABY}.babybook`,
    `Baby Book/${BABY}/${bookPhotoName(BABY, 1)}`]);
  assert.deepEqual(members[0][1], writeBabyBook([{reference: OWN + `${BABY} - 1.bmp`, caption: "one"},
    {reference: OWN + `${BABY} - 2.bmp`, caption: "two"}]));
  assert.deepEqual(members[1][1], photo);
});

test("a Baby Book ZIP gives extended bitmaps the header and row order the original reads", async () => {
  const indexed = bitmapFile({bits: 8, header: 108, seed: 3});
  const rgb = bitmapFile({bits: 24, header: 124, height: -2});
  const prior = [indexed.slice(), rgb.slice()];
  const pages = [{caption: "First"}, {caption: "Next"}];
  const members = await zipMembers(babyBookArchive(BABY, pages, [indexed, rgb], createBackupArchiveWriter()));
  assert.deepEqual(members[1][1], bitmapFile({bits: 8, seed: 3}));
  const expected = bitmapFile({bits: 24});
  const bottom = expected.slice(54, 66);
  expected.copyWithin(54, 66);
  expected.set(bottom, 66);
  assert.deepEqual(members[2][1], expected);
  assert.deepEqual([indexed, rgb], prior);
});

test("a book converts channel masks to ordinary RGB and leaves the original bitmap intact", async () => {
  const photos = [40, 108, 124].map(header => {
    const bytes = bitmapFile({width: 3, height: 1, bits: 16, header, compression: 3});
    const view = new DataView(bytes.buffer);
    const masks = [0xf800, 0x07e0, 0x001f];
    masks.forEach((mask, i) => {
      view.setUint32(54 + i * 4, mask, true);
      view.setUint16(view.getUint32(10, true) + i * 2, mask, true);
    });
    return bytes;
  });
  const rgba = bitmapFile({width: 3, height: 1, bits: 32, header: 124, compression: 3});
  const info = new DataView(rgba.buffer);
  for (let channel = 0; channel < 3; channel++) {
    const mask = 255 << (8 * channel);
    info.setUint32(54 + channel * 4, mask, true);
    info.setUint32(info.getUint32(10, true) + channel * 4, mask | 0xff000000, true);
  }
  photos.push(rgba);
  const before = photos.map(bytes => bytes.slice());
  const pages = photos.map(() => ({caption: "Three colours"}));
  const members = await zipMembers(babyBookArchive(BABY, pages, photos, createBackupArchiveWriter()));
  const rgb = browserPictureGalleryBmp(3, 1, Uint8Array.of(255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255));
  for (const [, bytes] of members.slice(1)) assert.deepEqual(bytes, rgb);
  assert.deepEqual(photos, before);
});

// A browser's IndexedDB with named databases (as tests/babyz/babyz-camera.test.mjs models it).
function browserDatabases() {
  const databases = new Map();
  return {
    model: name => databases.get(name),
    open(name, version) {
      const model = databases.get(name) ?? sharedIndexedDB(), inner = model.indexedDB("tab").open(name, version);
      let aborted = false;
      const outer = {transaction: {abort() { aborted = true; }}};
      inner.onupgradeneeded = event => {
        outer.result = inner.result;
        outer.onupgradeneeded?.(event);
      };
      inner.onsuccess = () => {
        if (aborted) {
          outer.error = new DOMException("The upgrade was aborted.", "AbortError");
          outer.onerror?.({preventDefault() {}});
          return;
        }
        databases.set(name, model);
        outer.result = inner.result;
        outer.onsuccess?.();
      };
      return outer;
    },
    deleteDatabase(name) {
      const request = {};
      queueMicrotask(() => {
        databases.delete(name);
        request.onsuccess?.();
      });
      return request;
    },
  };
}

// The house page's buttons and palette with File Manager bound, and the window once it is open.
function housePage({books = true, house, textures, onTexturesChanged, confirm, frames = false, records = false} = {}) {
  const {doc, add} = localFilesDocument();
  const beside = add("babyz-book-open", "button");
  beside.after = node => doc.body.append(node);
  add("babyz-photo-palette").dataset.palette = COLORS.join(",");
  const room = {scene: {}, frames: [], saved: true};
  if (records) {
    add("family-room-records");
    room.changes = 0;
    doc.dispatchEvent = event => { if (event.type === "babyz-records-changed") room.changes++; };
  }
  if (frames) {
    add("babyz-photo-frame", "template");
    add("house-camera-button", "button");
    add("house-controls");
    doc.querySelector = selector => selector === "section.house-room:not([hidden])" ?
      {querySelector: part => part === ".scene" ? room.scene : null} : null;
    doc.dispatchEvent = ({type, detail}) => {
      if (type !== "babyz-frame-photo") return;
      room.frames.push({scene: detail.scene, photo: detail.photo});
      detail.placed = true;
      detail.saved = room.saved;
    };
  }
  const storage = memoryStorage(), indexedDB = browserDatabases(), downloads = [], said = [];
  const bound = bindBabyzLocalFiles(doc, {storage, indexedDB, load, books, house,
    ...(textures !== undefined ? {textures} : {}), onTexturesChanged, confirm, say: text => said.push(text),
    download: file => downloads.push(file)});
  const layer = doc.body.children.find(node => node.id === "babyz-local-files");
  const view = localFilesWindowView(layer);
  return {doc, storage, downloads, said, bound, layer, view, room, model: indexedDB.model,
    gallery: () => createBabyzPhotoGallery({indexedDB, load}),
    async open() {
      bound.opener.click();
      for (let turn = 0; turn < 200 && !view.dialog(); turn++) await new Promise(resolve => setTimeout(resolve, 1));
      await localFilesIdle(view);
    }};
}
const upload = (name, bytes) => ({name, size: bytes.length, arrayBuffer: async () => bytes.slice().buffer});
async function downloaded(page) {
  return new Uint8Array(await page.downloads.at(-1).arrayBuffer());
}

test("only a page with the palette and a book or gallery button has File Manager, and the window lets the page through",
  async () => {
    const {doc} = localFilesDocument();
    assert.equal(bindBabyzLocalFiles(doc, {storage: memoryStorage(), indexedDB: null, load, download() {}, say() {}}),
      null);
    const page = housePage();
    assert.equal(page.bound.opener.textContent, "File Manager");
    assert.deepEqual([page.layer.style.position, page.layer.style.pointerEvents], ["fixed", "none"]);
    await page.open();
    assert.equal(page.view.dialog().style.pointerEvents, "auto");
    assert.deepEqual(page.view.all("[data-local-files-folder]").map(node => node.dataset.localFilesFolder),
      ["photos", "books"]);
    const photosOnly = housePage({books: false});
    await photosOnly.open();
    assert.equal(photosOnly.view.button("Put in new picture frame"), null);
    assert.deepEqual(photosOnly.view.all("[data-local-files-folder]").map(node => node.dataset.localFilesFolder),
      ["photos"]);
  });

test("File Manager frames an imported bitmap or a camera photo even in a full gallery and keeps the selection", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage({frames: true}), {room, view} = page, gallery = await page.gallery();
  const imported = await gallery.keep({name: "Garden.bmp", bytes: bitmapFile()});
  const taken = await gallery.save(encodePhotoPng(browserPictureGalleryBmp(1, 1, Uint8Array.of(0, 0, 255, 255))
    .subarray(14)));
  const store = page.model(BABYZ_GALLERY_DATABASE), [row] = store.rows("files");
  for (let index = 2; index < BABYZ_PHOTO_LIMIT; index++) {
    const name = "photo" + index + ".bmp";
    store.put("files", {...row, ordinal: 1000 + index, key: name, name});
  }
  await page.open();
  const frame = view.button("Put in new picture frame");
  for (const {name, key, id} of [imported, taken]) {
    view.row(name).click();
    assert.equal(frame.disabled, false);
    frame.click();
    await localFilesIdle(view);
    assert.deepEqual(room.frames.at(-1), {scene: room.scene, photo: {key, id}});
    assert.match(view.status().textContent, room.saved ? /new Red Picture Frame/ : /this visit only/);
    assert.equal(view.row(name).dataset.fileCursor, "true");
    room.saved = false;
  }
  assert.equal(room.frames.length, 2);
  assert.equal(store.rows("files").length, BABYZ_PHOTO_LIMIT);
  assert.deepEqual(await gallery.file((await gallery.items()).find(item => item.key === imported.key)), bitmapFile());
});

test("File Manager refuses to frame a photo after a room change, replacement, deletion or damage", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage({frames: true}), {room, view} = page, gallery = await page.gallery();
  const {name, id} = await gallery.keep({name: "Garden.bmp", bytes: bitmapFile()});
  const store = page.model(BABYZ_GALLERY_DATABASE), [row] = store.rows("files");
  store.put("files", {...row, name: "Broken.bmp", key: "broken.bmp", ordinal: 1000, jxl: Uint8Array.of(0)});
  await page.open();
  const frame = view.button("Put in new picture frame");
  view.row("Broken.bmp").click();
  assert.equal(frame.disabled, true);
  view.row(name).click();
  frame.click();
  room.scene = {};
  await localFilesIdle(view);
  assert.match(view.status().textContent, /room changed/);
  await gallery.keep({name, bytes: bitmapFile({seed: 2}), expectedId: id});
  frame.click();
  await localFilesIdle(view);
  assert.equal(view.status().dataset.code, "gone");
  view.row(name).click();
  await gallery.remove((await gallery.items()).find(item => item.name === name));
  frame.click();
  await localFilesIdle(view);
  assert.equal(view.status().dataset.code, "gone");
  assert.equal(view.row(name), null);
  assert.deepEqual(room.frames, []);
});

test("MIDI files in Records change the cabinet live and download byte for byte", async () => {
  const page = housePage({records: true}), {view, room} = page;
  await page.open();
  view.folder("records").click();
  const name = "My record.MID", bytes = song(61);
  view.upload([upload(name, bytes), upload("Broken.mid", bytes.slice(2)), upload("My record.midi", song())]);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["added", "refused", "refused"]);
  assert.equal(room.changes, 1);
  view.row(name).click();
  view.button("Download").click();
  await localFilesIdle(view);
  assert.deepEqual(await downloaded(page), bytes);
  assert.equal(view.button("Rename").disabled, true);
  view.button("Delete").click();
  view.question().buttons[1].click();
  assert.equal(room.changes, 1);
  assert.ok(view.row(name));
  view.button("Delete").click();
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.equal(room.changes, 2);
  assert.equal(view.row(name), null);
  assert.equal(page.storage.getItem(RECORDS_KEY), null);
});

test("deleting a selected record cannot discard a replacement from another tab", async () => {
  const page = housePage({records: true}), {view, storage} = page;
  const name = "Solo.mid";
  addRecord(storage, name, song(61));
  await page.open();
  view.folder("records").click();
  view.row(name).click();
  view.button("Delete").click();
  removeRecord(storage, name);
  addRecord(storage, name, song(73));
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(readRecordLibrary(storage.getItem(RECORDS_KEY)), [{file: name, bytes: song(73)}]);
  assert.equal(page.room.changes, 0);
});

test("house folders offer a download and the action for the selected baby's location", async () => {
  const bytes = authoredBaby({role: "source"}), name = readBabySaveParts(bytes).name;
  const filename = name + ".baby";
  const current = {id: "first", name: BABY, away: false, current: true};
  const other = {id: "second", name, away: false, current: false, native: true};
  const members = [current], plays = [];
  const page = housePage({house: {
    list: () => members,
    async add(file) {
      assert.equal(file.name, filename);
      assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
      members.push(other);
      return other;
    },
    read: member => ({file: new File([bytes], member.name + ".baby")}),
    play(member) { plays.push(member.id); },
  }});
  const {view} = page;
  await page.open();
  view.folder("babies").click();
  view.row(BABY).click();
  assert.equal(view.button("Switch Baby").disabled, true);
  view.upload([upload(filename, bytes)]);
  await localFilesIdle(view);
  view.row(name).click();
  view.button("Download").click();
  await localFilesIdle(view);
  assert.deepEqual(await downloaded(page), bytes);
  view.button("Switch Baby").click();
  await localFilesIdle(view);
  assert.deepEqual(plays, [other.id]);
  other.away = true;
  view.folder("grandma").click();
  view.row(name).click();
  view.button("Bring Home").click();
  await localFilesIdle(view);
  assert.deepEqual(plays, [other.id, other.id]);
});

test("Photos takes a bitmap in as it came, gives it back byte for byte, asks before replacing, and gives a camera " +
  "photo as the original's camera writes it", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, first = bitmapFile(), second = bitmapFile({seed: 3});
  // A photo the camera took before: red then blue.
  const taken = await (await page.gallery()).save(encodePhotoPng(browserPictureGalleryBmp(2, 1,
    Uint8Array.of(255, 0, 0, 255, 0, 0, 255, 255)).subarray(14)));
  await page.open();
  view.upload([upload("Garden.bmp", first), upload("notes.txt", Uint8Array.of(1)),
    upload("Broken.bmp", Uint8Array.from([...first, 0]))]);
  await localFilesIdle(view);
  // A file is refused as it is read; the bitmaps are kept once all are read.
  assert.deepEqual(view.results().map(line => [line.kind, line.name]),
    [["refused", "notes.txt"], ["refused", "Broken.bmp"], ["added", "Garden.bmp"]]);
  assert.match(view.results()[0].text, /takes Windows bitmaps \(\.bmp\)/);
  assert.match(view.results()[1].text, /another length/);
  assert.equal(view.cells("Garden.bmp").status, "Picture Gallery");
  view.row("Garden.bmp").click();
  view.button("Download").click();
  await localFilesIdle(view);
  assert.equal(page.downloads.at(-1).name, "Garden.bmp");
  assert.deepEqual(await downloaded(page), first);
  // The same file again is already kept; another picture of the name is asked about.
  view.upload([upload("garden.bmp", first)]);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["kept"]);
  view.upload([upload("Garden.bmp", second)]);
  await localFilesIdle(view);
  assert.equal(view.question().text, "The Picture Gallery already keeps another photo named Garden.bmp. Replace it " +
    "with the file?");
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["replaced"]);
  view.row("Garden.bmp").click();
  view.button("Download").click();
  await localFilesIdle(view);
  assert.deepEqual(await downloaded(page), second);
  // Delete and F2 are the Picture Gallery's.
  view.one("[data-local-files-list]").fire("keydown", {key: "Delete"});
  assert.equal(view.status().textContent, "Photos are renamed and deleted in the Picture Gallery.");
  // The camera's photo goes out in the game's palette: red and blue at their indices.
  view.row(taken.name).click();
  view.button("Download").click();
  await localFilesIdle(view);
  const camera = await downloaded(page);
  assert.equal(page.downloads.at(-1).name, taken.name.replace(".jxl", ".bmp"));
  assert.equal(camera.length, 1078 + 4 + PHOTO_TAIL);
  assert.deepEqual([...camera.subarray(1078, 1082)], [10, 11, 0, 0]);
  assert.match(view.status().textContent, /as the game's camera saves a photo/);
});

test("a Baby Book follows a confirmed numbered import in either order and across folders", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const bytes = authoredBaby(), name = readBabySaveParts(bytes).name;
  const other = readBabySaveParts(authoredBaby({role: "other"})).name;
  const numbered = name + " 2";
  const bitmap = bitmapFile();
  for (const source of ["loose", "folder", "BabyPix"]) {
    const folders = source !== "loose", pix = source === "BabyPix";
    const file = writeBabyBook([{reference: (pix ? "BabyPix\\" : OWN) + "Garden.bmp", caption: "Outside"}]);
    const prompts = [], members = [{id: "resident", name, away: folders}];
    const page = housePage({confirm(message) { prompts.push(message); return true; }, house: {
      list: () => members,
      async add(file, identify) {
        identify(readBabySaveParts(new Uint8Array(await file.arrayBuffer())).name);
        const added = {id: "import", name: numbered, away: false, native: true};
        members.push(added);
        return added;
      },
    }});
    const before = [{caption: "Earlier", photo: null}];
    if (folders) keepBook(page.storage, name, before);
    const book = upload(name.toUpperCase() + ".babybook", file), photo = upload("Garden.bmp", bitmap);
    // The name inside a valid .baby takes precedence over its download filename.
    const baby = upload(other + ".baby", bytes);
    if (folders) {
      book.webkitRelativePath = (pix ? "Baby Book/" + name + "/" : "Books/") + book.name;
      photo.webkitRelativePath = (pix ? "BabyPix/" : "Books/") + photo.name;
      baby.webkitRelativePath = "Babyz/" + baby.name;
    }
    await page.open();
    page.view.upload(folders ? [book, photo, baby] : [baby, book, photo]);
    await localFilesIdle(page.view);
    assert.equal(prompts.length, 1);
    assert.ok(prompts[0].includes(numbered) && prompts[0].includes(book.name));
    assert.equal(page.view.question(), null);
    assert.deepEqual(page.view.results().map(item => item.kind), ["added", "added"]);
    assert.deepEqual(loadBook(page.storage, name), folders ? before : []);
    const gallery = await page.gallery(), [kept] = await gallery.items();
    assert.deepEqual(await gallery.file(kept), bitmap);
    assert.deepEqual(loadBook(page.storage, numbered),
      [{caption: "Outside", photo: {key: kept.key, id: kept.id, own: !pix}}]);
  }
});

test("a cancelled, failed or ambiguous companion import leaves the resident's book and gallery alone", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const bytes = authoredBaby(), name = readBabySaveParts(bytes).name;
  const file = writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"}]);
  for (const reason of ["cancel baby", "refuse baby", "read failed", "two babies", "two books", "cancel book", "renamed"]) {
    const members = [{id: "resident", name, away: false}];
    const page = housePage({confirm() {
      assert.ok(["cancel book", "renamed"].includes(reason), reason);
      if (reason === "renamed") members[1].name = readBabySaveParts(authoredBaby({role: "other"})).name;
      return reason !== "cancel book";
    }, house: {
      list: () => members,
      async add(file, identify) {
        identify(name);
        if (reason === "cancel baby") return null;
        if (reason === "refuse baby") throw new Error("Unavailable save.");
        const added = {id: "import" + members.length, name: name + " " + (members.length + 1), away: false};
        members.push(added);
        return added;
      },
    }});
    const baby = upload(name + ".baby", bytes), book = upload(name + ".babybook", file);
    if (reason === "read failed") baby.arrayBuffer = async () => { throw new Error("File unavailable."); };
    const batch = [book, upload("Garden.bmp", bitmapFile()), baby];
    if (reason === "two babies") batch.push(baby);
    if (reason === "two books") batch.push(book);
    await page.open();
    page.view.upload(batch);
    await localFilesIdle(page.view);
    assert.equal(page.view.question(), null, reason);
    const results = page.view.results().filter(line => line.name === book.name);
    assert.equal(results.length, reason === "two books" ? 2 : 1, reason);
    for (const line of results) assert.equal(line.kind, reason === "cancel book" ? "kept" : "refused", reason);
    assert.deepEqual(loadBook(page.storage, name), [], reason);
    assert.deepEqual(loadBook(page.storage, name + " 2"), [], reason);
    assert.deepEqual(await (await page.gallery()).items(), [], reason);
  }
});

const inFolder = (folder, name, bytes) => ({...upload(name, bytes), webkitRelativePath: folder + "/" + name});
const folderBook = (folder, name, references) => inFolder(folder + "/Baby Book/" + name, name + ".babybook",
  writeBabyBook(references.map((reference, i) => ({reference, caption: "Page " + (i + 1)}))));

test("Photos keeps a Baby Book picture and numbers a different upload around filenames in later folders", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const original = bitmapFile(), incoming = bitmapFile({seed: 2}), numbered = bitmapFile({seed: 3});
  const {key, id} = await gallery.keep({name: "Garden.bmp", bytes: original});
  const book = [{photo: {key, id, own: false}, caption: "Outside"}];
  keepBook(page.storage, BABY, book);
  const files = [inFolder("First", "Garden.bmp", incoming), inFolder("Second", "garden (2).BMP", numbered)];
  await page.open();
  view.upload(files);
  await localFilesIdle(view);
  assert.equal(view.question(), null);
  assert.deepEqual(view.results().map(row => [row.kind, row.name]),
    [["added", "Garden (3).bmp"], ["added", "garden (2).BMP"]]);
  assert.match(view.results()[0].text, /Kept the original Garden.bmp/);
  view.upload(files);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(row => row.kind), ["kept", "kept"]);
  assert.match(view.results()[0].text, /Garden \(3\).bmp/);
  const items = new Map((await gallery.items()).map(item => [item.key, item]));
  assert.equal(items.size, 3);
  assert.deepEqual(loadBook(page.storage, BABY), book);
  assert.equal(items.get(key).id, id);
  assert.deepEqual(await gallery.file(items.get(key)), original);
  assert.deepEqual(await gallery.file(items.get("garden (2).bmp")), numbered);
  assert.deepEqual(await gallery.file(items.get("garden (3).bmp")), incoming);
});

test("Photos keeps framed, starred and renamed pictures and refuses a new copy when the gallery fills", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const original = bitmapFile(), incoming = bitmapFile({seed: 2});
  const photos = [];
  for (const name of ["Wall.bmp", "Star.bmp", "Label.bmp"]) photos.push(await gallery.keep({name, bytes: original}));
  const [{key, id}, starred, renamed] = photos;
  const earlier = await gallery.keep({name: "Wall (2).bmp", bytes: bitmapFile({seed: 4})});
  page.storage.setItem("babyz:Nursery:toy:nursery-camera-frame-closet-1",
    JSON.stringify({destination: "Attic", photo: {key, id}}));
  await gallery.annotate(starred, {favorite: true});
  await gallery.annotate(renamed, {label: "On the swing"});
  await page.open();
  view.upload(photos.map(({name}) => upload(name, incoming)));
  await localFilesIdle(view);
  assert.equal(view.question(), null);
  assert.deepEqual(view.results().map(row => row.name), ["Wall (3).bmp", "Star (2).bmp", "Label (2).bmp"]);
  // Deleting an earlier picture leaves a gap before the matching copy.
  assert.ok((await gallery.remove((await gallery.items()).find(item => item.key === earlier.key))).ok);
  const store = page.model(BABYZ_GALLERY_DATABASE), [row] = store.rows("files");
  for (let index = 6; index < BABYZ_PHOTO_LIMIT; index++) {
    const name = "photo" + index + ".bmp";
    store.put("files", {...row, ordinal: 1000 + index, key: name, name});
  }
  view.upload([upload("Wall.bmp", incoming), upload("Star.bmp", bitmapFile({seed: 3})), upload("Label.bmp", original)]);
  await localFilesIdle(view);
  assert.equal(view.question(), null);
  assert.deepEqual(view.results().map(row => row.kind), ["kept", "refused", "kept"]);
  assert.match(view.results()[0].text, /Wall \(3\).bmp/);
  assert.match(view.results()[1].text, /Picture Gallery already keeps/);
  const items = new Map((await gallery.items()).map(item => [item.key, item]));
  assert.equal(items.size, BABYZ_PHOTO_LIMIT);
  for (const photo of photos) assert.deepEqual(await gallery.file(items.get(photo.key)), original);
  assert.equal(items.get(starred.key).favorite, true);
  assert.equal(items.get(renamed.key).label, "On the swing");
  assert.equal(items.has(earlier.key), false);
  assert.deepEqual(await gallery.file(items.get("wall (3).bmp")), incoming);
});

test("Replace checks for a new picture frame or star while the question was open", async () => {
  await loadBrowserPictureJxl({encoder: true});
  for (const frame of [true, false]) {
    const page = housePage(), {view} = page, gallery = await page.gallery();
    const item = await gallery.keep({name: "Garden.bmp", bytes: bitmapFile()});
    const slot = "babyz:Attic:toy:attic-camera-frame-closet-1";
    page.storage.setItem(slot, JSON.stringify({photo: {key: item.key, id: "0".repeat(64)}}));
    await page.open();
    view.upload([upload(item.name, bitmapFile({seed: 2}))]);
    await localFilesIdle(view);
    if (frame) page.storage.setItem(slot, JSON.stringify({photo: {key: item.key, id: item.id}}));
    else await gallery.annotate(item, {favorite: true});
    view.question().buttons[0].click();
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(row => row.kind), ["refused"]);
    assert.match(view.results()[0].text, /Upload the file again/);
    assert.equal((await gallery.items()).length, 1);
    assert.deepEqual(await gallery.file(item), bitmapFile());
  }
});

test("BabyPix and a book's own snapshot keep separate pictures of the same name in either folder order", async () => {
  await loadBrowserPictureJxl({encoder: true});
  for (const photosFirst of [false, true]) {
    const page = housePage(), {view} = page, gallery = await page.gallery();
    const local = bitmapFile(), external = bitmapFile({seed: 2}), prior = bitmapFile({seed: 3});
    if (photosFirst) await gallery.keep({name: "Garden.bmp", bytes: prior});
    const files = [
      folderBook("Saved", BABY, [OWN + "Garden.bmp", "old\\BabyPix\\garden.BMP", "babypix/Garden.bmp"]),
      inFolder("Saved/Baby Book/" + BABY, "Garden.bmp", local),
      inFolder("saved/BABYPIX", "Garden.BMP", external),
      inFolder("saved/BABYPIX", "Another.bmp", bitmapFile({seed: 4})),
    ];
    if (photosFirst) files.reverse();
    await page.open();
    view.upload(files);
    await localFilesIdle(view);
    assert.equal(view.question(), null);
    const pages = loadBook(page.storage, BABY);
    assert.deepEqual(pages.map(page => page.photo.own), [true, false, false]);
    assert.deepEqual(pages[1].photo, pages[2].photo);
    const items = new Map((await gallery.items()).map(item => [item.key, item]));
    assert.equal(items.size, photosFirst ? 4 : 3);
    assert.ok(items.has("another.bmp"));
    assert.deepEqual(await gallery.file(items.get(pages[0].photo.key)), local);
    assert.deepEqual(await gallery.file(items.get(pages[1].photo.key)), external);
    if (photosFirst) assert.deepEqual(await gallery.file(items.get("garden.bmp")), prior);
    view.upload(files);
    await localFilesIdle(view);
    view.question().buttons[0].click();
    await localFilesIdle(view);
    assert.deepEqual(loadBook(page.storage, BABY), pages);
    assert.equal((await gallery.items()).length, items.size);
  }
});

test("BabyPix matches only a sibling of the uploaded Baby Book folder", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const other = readBabySaveParts(authoredBaby({role: "other"})).name;
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const first = bitmapFile(), second = bitmapFile({seed: 2});
  await page.open();
  view.upload([
    inFolder("One/BabyPix", "Garden.bmp", first),
    inFolder("Two/BabyPix", "Garden.bmp", second),
    inFolder("Two/BabyPix", "Other.bmp", second),
    folderBook("One", BABY, ["BabyPix\\Garden.bmp", "BabyPix\\Other.bmp", OWN + "Garden.bmp"]),
    folderBook("Two", other, ["BabyPix\\Garden.bmp", "BabyPix\\Other.bmp"]),
  ]);
  await localFilesIdle(view);
  const [one, missing, snapshot] = loadBook(page.storage, BABY);
  const [two, extra] = loadBook(page.storage, other);
  const items = new Map((await gallery.items()).map(item => [item.key, item]));
  assert.deepEqual(await gallery.file(items.get(one.photo.key)), first);
  assert.deepEqual(await gallery.file(items.get(two.photo.key)), second);
  assert.deepEqual(await gallery.file(items.get(extra.photo.key)), second);
  assert.equal(missing.photo, null);
  assert.equal(snapshot.photo, null);
  assert.equal(missing.missing, "Other.bmp");
  assert.equal(snapshot.missing, "Garden.bmp");
});

function archive(entries) {
  const writer = createBackupArchiveWriter();
  for (const [path, bytes] of entries) writer.add(path, {bytes});
  // Copies of a backup can arrive with an identical file name and modification time.
  return new File(writer.finish(), "house.zip", {lastModified: 1});
}

async function uploadArchives(view, files) {
  // Run the shared archive decoder in this process behind the worker's message interface.
  const wasm = await readFile(new URL("../../web/vendor/libarchive.wasm", import.meta.url));
  const previous = Object.getOwnPropertyDescriptor(globalThis, "Worker");
  class ArchiveWorker {
    async postMessage({file, fileBytes, remaining}) {
      try {
        const files = await unpackArchive(new Uint8Array(await file.arrayBuffer()), fileBytes, remaining, wasm);
        this.onmessage({data: {files}});
      } catch (error) {
        this.onmessage({data: {error: error.message}});
      }
    }
    terminate() {}
  }
  Object.defineProperty(globalThis, "Worker", {value: ArchiveWorker, configurable: true});
  try {
    view.upload(files);
    await localFilesIdle(view);
  } finally {
    if (previous) Object.defineProperty(globalThis, "Worker", previous);
    else delete globalThis.Worker;
  }
}

test("independent BabyPix archives keep their own photos and import spare bitmaps beside a book", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const first = bitmapFile(), second = bitmapFile({seed: 2}), spare = bitmapFile({seed: 3});
  const other = readBabySaveParts(authoredBaby({role: "other"})).name;
  function withBabyPix(name, photo, extra) {
    const folder = "Baby Book/" + name + "/";
    const book = writeBabyBook([{reference: "BabyPix\\Garden.bmp", caption: "Outside"}]);
    const entries = [["BabyPix/Garden.bmp", photo], [folder + name + ".babybook", book]];
    if (extra) entries.push([folder + "Garden.bmp", extra]);
    return archive(entries);
  }
  const page = housePage(), {view} = page, gallery = await page.gallery();
  await page.open();
  await uploadArchives(view, [withBabyPix(BABY, first, spare), withBabyPix(other, second)]);
  const items = new Map((await gallery.items()).map(item => [item.key, item]));
  assert.equal(items.size, 3);
  assert.deepEqual(await gallery.file(items.get("garden.bmp")), spare);
  for (const [name, bitmap] of [[BABY, first], [other, second]]) {
    const [saved] = loadBook(page.storage, name);
    assert.deepEqual(await gallery.file(items.get(saved.photo.key)), bitmap);
  }
});

test("sibling Baby Books in a folder or one ZIP never borrow missing snapshots from each other", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const other = readBabySaveParts(authoredBaby({role: "other"})).name;
  const garden = bitmapFile(), walk = bitmapFile({seed: 2});
  const folder = name => "Saved/Baby Book/" + name;
  const complete = writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"},
    {reference: OWN + "Walk.bmp", caption: "A walk"}]);
  const missing = writeBabyBook([{reference: OWN + "garden.BMP", caption: "First"},
    {reference: OWN + "Walk (2).bmp", caption: "Second"}]);
  for (const zipped of [false, true]) for (const reverse of [false, true]) {
    const page = housePage(), {view} = page, gallery = await page.gallery();
    // The first book's walk must take a numbered name, which the other book also mentions.
    await gallery.keep({name: "Walk.bmp", bytes: bitmapFile({seed: 3})});
    const entries = [[folder(BABY), BABY + ".babybook", complete], [folder(BABY), "Garden.bmp", garden],
      [folder(BABY), "Walk.bmp", walk], [folder(other), other + ".babybook", missing]];
    if (reverse) entries.reverse();
    await page.open();
    if (zipped) await uploadArchives(view, [archive(entries.map(([path, name, bytes]) => [path + "/" + name, bytes]))]);
    else {
      view.upload(entries.map(row => inFolder(...row)));
      await localFilesIdle(view);
    }
    assert.equal(view.question(), null);
    assert.deepEqual(loadBook(page.storage, other), [{photo: null, caption: "First", missing: "garden.BMP"},
      {photo: null, caption: "Second", missing: "Walk (2).bmp"}]);
    const [one, two] = loadBook(page.storage, BABY);
    const items = new Map((await gallery.items()).map(item => [item.key, item]));
    assert.equal(items.size, 3);
    assert.equal(two.photo.key, "walk (2).bmp");
    assert.deepEqual(await gallery.file(items.get(one.photo.key)), garden);
    assert.deepEqual(await gallery.file(items.get(two.photo.key)), walk);
  }
});

test("a single Baby Book can still find its own snapshot uploaded to the gallery earlier", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const {key, id} = await gallery.keep({name: "Garden.bmp", bytes: bitmapFile()});
  await page.open();
  view.upload([folderBook("Saved", BABY, [OWN + "garden.BMP"])]);
  await localFilesIdle(view);
  assert.deepEqual(loadBook(page.storage, BABY), [{photo: {key, id, own: true}, caption: "Page 1"}]);
});

test("a book ZIP without BabyPix takes snapshots only from its own archive in either order", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const other = readBabySaveParts(authoredBaby({role: "other"})).name;
  const first = bitmapFile(), second = bitmapFile({seed: 2}), extra = bitmapFile({seed: 3});
  const book = writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"},
    {reference: OWN + "Walk.bmp", caption: "A walk"}]);
  const one = archive([[BABY + ".babybook", book], ["Garden.bmp", first]]);
  const two = [[other + ".babybook", book], ["garden.BMP", second], ["Walk.bmp", extra]];
  for (const files of [[archive(two)], two.map(([name, bytes]) => upload(name, bytes))]) {
    for (const batch of [[one, ...files], [...files, one]]) {
      const page = housePage(), gallery = await page.gallery();
      await page.open();
      await uploadArchives(page.view, batch);
      assert.equal(page.view.question(), null);
      const items = new Map((await gallery.items()).map(item => [item.key, item]));
      assert.equal(items.size, 3);
      const [outside, missing] = loadBook(page.storage, BABY);
      const [garden, walk] = loadBook(page.storage, other);
      assert.deepEqual(missing, {photo: null, caption: "A walk", missing: "Walk.bmp"});
      for (const [saved, bitmap] of [[outside, first], [garden, second], [walk, extra]]) {
        assert.deepEqual(await gallery.file(items.get(saved.photo.key)), bitmap);
      }
    }
  }
});

test("a book ZIP can follow a loose baby but never one in a different archive", async () => {
  const bytes = authoredBaby(), baby = BABY + ".baby", book = BABY + ".babybook";
  const pages = writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"}]);
  for (const loose of [false, true]) {
    const members = [{id: "resident", name: BABY}], added = {id: "import", name: BABY + " 2"};
    const prompts = [];
    const page = housePage({confirm(message) { prompts.push(message); return true; }, house: {
      list: () => members,
      async add(file, identify) {
        identify(readBabySaveParts(new Uint8Array(await file.arrayBuffer())).name);
        members.push(added);
        return added;
      },
    }});
    await page.open();
    await uploadArchives(page.view, [archive([[book, pages]]), loose ? upload(baby, bytes) : archive([[baby, bytes]])]);
    assert.deepEqual(loadBook(page.storage, BABY), []);
    assert.equal(prompts.length, loose ? 1 : 0);
    assert.equal(page.view.results().find(line => line.name === book).kind, loose ? "added" : "refused");
    assert.deepEqual(loadBook(page.storage, added.name),
      loose ? [{photo: null, caption: "Outside", missing: "Garden.bmp"}] : []);
  }
});

function houseWithResident(name, confirm) {
  const members = [{id: "resident", name, away: true}];
  return housePage({confirm, house: {
    list: () => members,
    async add(file, identify) {
      const {name} = readBabySaveParts(new Uint8Array(await file.arrayBuffer()));
      identify(name);
      const added = {id: "import" + members.length, name};
      members.push(added);
      return added;
    },
  }});
}

test("a Baby Book matching a renamed .baby file needs permission to follow the import instead of the resident", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const stem = readBabySaveParts(authoredBaby({role: "other"})).name;
  const book = stem + ".babybook", photo = bitmapFile();
  const pages = writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"}]);
  for (const accept of [true, false]) {
    const prompts = [], page = houseWithResident(stem, message => { prompts.push(message); return accept; });
    const before = accept ? [] : [{caption: "Earlier", photo: null}];
    if (!accept) keepBook(page.storage, stem, before);
    await page.open();
    page.view.upload([upload(book, pages), upload("Garden.bmp", photo), upload(stem.toUpperCase() + ".BABY", authoredBaby())]);
    await localFilesIdle(page.view);
    assert.equal(page.view.question(), null);
    assert.equal(prompts.length, 1);
    assert.ok(prompts[0].includes(book) && prompts[0].includes(BABY));
    assert.equal(page.view.results().find(line => line.name === book).kind, accept ? "added" : "kept");
    assert.deepEqual(loadBook(page.storage, stem), before);
    const gallery = await page.gallery(), items = await gallery.items();
    assert.equal(items.length, Number(accept));
    if (accept) assert.deepEqual(await gallery.file(items[0]), photo);
    assert.deepEqual(loadBook(page.storage, BABY), accept ?
      [{caption: "Outside", photo: {key: items[0].key, id: items[0].id, own: true}}] : []);
  }
});

test("a renamed .baby file cannot claim a book across archives, from a shared filename or over a checked-name book", async () => {
  const stem = readBabySaveParts(authoredBaby({role: "other"})).name, book = stem + ".babybook";
  const alias = [book, writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"}])];
  const incoming = ["Babyz/" + stem + ".baby", authoredBaby()];
  const other = authoredBaby({role: "visitor"});
  for (const reason of ["different archives", "same filename", "both books"]) {
    const prompts = [], page = houseWithResident(stem, message => { prompts.push(message); return true; });
    const files = [alias, incoming];
    if (reason === "same filename") files.push(["Grandma/" + stem + ".baby", other]);
    if (reason === "both books") {
      files.push([BABY + ".babybook", writeBabyBook([{reference: OWN + "Walk.bmp", caption: "Walk"}])]);
    }
    await page.open();
    await uploadArchives(page.view, reason === "different archives" ? files.map(item => archive([item])) : [archive(files)]);
    assert.equal(page.view.question(), null, reason);
    assert.deepEqual(prompts, [], reason);
    const results = page.view.results();
    assert.equal(results.filter(line => line.kind === "added").length, files.length - 1, reason);
    assert.equal(results.find(line => line.name === book).kind, "refused", reason);
    assert.deepEqual(loadBook(page.storage, stem), [], reason);
    assert.deepEqual(loadBook(page.storage, readBabySaveParts(other).name), [], reason);
    assert.deepEqual(loadBook(page.storage, BABY), reason === "both books" ?
      [{photo: null, caption: "Walk", missing: "Walk.bmp"}] : [], reason);
  }
});

test("retrying a refused book save reuses the same BabyPix file and matching snapshot", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view, storage} = page, gallery = await page.gallery();
  const photo = bitmapFile(), write = storage.setItem;
  await gallery.keep({name: "Garden.bmp", bytes: bitmapFile({seed: 2})});
  const files = [
    inFolder("Saved/BabyPix", "Garden.bmp", photo),
    folderBook("Saved", BABY, ["BabyPix\\Garden.bmp", OWN + "Garden.bmp"]),
    inFolder("Saved/Baby Book/" + BABY, "Garden.bmp", photo),
  ];
  await page.open();
  storage.setItem = (key, value) => {
    if (key === bookKey(BABY)) throw new Error("Storage refused");
    write(key, value);
  };
  view.upload(files);
  await localFilesIdle(view);
  assert.match(view.results()[0].text, /Storage refused/);
  assert.deepEqual(loadBook(storage, BABY), []);
  assert.equal((await gallery.items()).length, 2);
  storage.setItem = write;
  view.upload(files);
  await localFilesIdle(view);
  const pages = loadBook(storage, BABY);
  assert.deepEqual(pages.map(page => [page.photo.key, page.photo.own]),
    [["garden (2).bmp", false], ["garden (2).bmp", true]]);
  assert.equal((await gallery.items()).length, 2);
});

test("ambiguous or unreadable BabyPix files and newer book edits stop replacement", async () => {
  const page = housePage(), {view} = page;
  const book = folderBook("Saved", BABY, ["BabyPix\\Garden.bmp"]);
  const photo = inFolder("Saved/BabyPix", "Garden.bmp", bitmapFile());
  const before = [{caption: "Earlier", photo: null}];
  keepBook(page.storage, BABY, before);
  await page.open();
  for (const files of [[photo, inFolder("Saved/BabyPix", "garden.BMP", bitmapFile({seed: 2}))],
    [{...photo, arrayBuffer: async () => { throw new Error("Photo could not be read"); }}]]) {
    view.upload([book, ...files]);
    await localFilesIdle(view);
    assert.ok(view.results().some(line => line.name === book.name && line.kind === "refused"));
    assert.deepEqual(loadBook(page.storage, BABY), before);
  }
  view.upload([book, photo]);
  await localFilesIdle(view);
  const changed = [{caption: "Just edited", photo: null}];
  keepBook(page.storage, BABY, changed);
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.match(view.results()[0].text, /Baby Book changed/);
  assert.deepEqual(loadBook(page.storage, BABY), changed);
  assert.deepEqual(await (await page.gallery()).items(), []);
});

test("a book counts its BabyPix photos and snapshots before using the last gallery space", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  await gallery.keep({name: "Photo.bmp", bytes: bitmapFile()});
  const store = page.model(BABYZ_GALLERY_DATABASE), [row] = store.rows("files");
  for (let index = 1; index < BABYZ_PHOTO_LIMIT - 1; index++) {
    const name = "photo" + index + ".bmp";
    store.put("files", {...row, ordinal: 1000 + index, key: name, name});
  }
  await page.open();
  view.upload([
    folderBook("Saved", BABY, [OWN + "Garden.bmp", "BabyPix\\Garden.bmp"]),
    inFolder("Saved/Baby Book/" + BABY, "Garden.bmp", bitmapFile()),
    inFolder("Saved/BabyPix", "Garden.bmp", bitmapFile({seed: 2})),
  ]);
  await localFilesIdle(view);
  assert.match(view.results()[0].text, /Picture Gallery already keeps/);
  assert.deepEqual(loadBook(page.storage, BABY), []);
  assert.equal(store.rows("files").length, BABYZ_PHOTO_LIMIT - 1);
});

test("book imports reserve other pages' photo names and reuse a numbered copy on replacement", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const original = bitmapFile(), incoming = bitmapFile({seed: 2}), numbered = bitmapFile({seed: 3});
  const prior = await gallery.keep({name: "Garden.bmp", bytes: original});
  const book = writeBabyBook([
    {reference: OWN + "Garden.bmp", caption: "Outside"},
    {reference: "Garden (2).bmp", caption: "Back inside"},
    {reference: "garden.BMP", caption: "Once more"},
  ]);
  const files = [upload(BABY + ".babybook", book), upload("garden.bmp", incoming), upload("Garden (2).BMP", numbered)];
  await page.open();
  view.upload(files);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["added"]);
  const pages = loadBook(page.storage, BABY);
  assert.deepEqual(pages.map(({photo}) => [photo.key, photo.own]), [
    ["garden (3).bmp", true], ["garden (2).bmp", false], ["garden (3).bmp", false],
  ]);
  const photos = new Map((await gallery.items()).map(item => [item.key, item]));
  assert.equal(photos.size, 3);
  assert.deepEqual(await gallery.file(photos.get(prior.key)), original);
  assert.deepEqual(await gallery.file(photos.get(pages[0].photo.key)), incoming);
  assert.deepEqual(await gallery.file(photos.get(pages[1].photo.key)), numbered);
  for (const {photo} of pages) assert.equal(photo.id, photos.get(photo.key).id);
  view.upload(files);
  await localFilesIdle(view);
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["replaced"]);
  assert.deepEqual(loadBook(page.storage, BABY), pages);
  assert.equal((await gallery.items()).length, 3);
  // A shorter book no longer reserves the deleted (2) file, but its
  // unchanged page can still use the same numbered picture.
  assert.ok((await gallery.remove(photos.get("garden (2).bmp"))).ok);
  const shorter = writeBabyBook([{reference: OWN + "Garden.bmp", caption: "Outside"}]);
  view.upload([upload(BABY + ".babybook", shorter), upload("GARDEN.BMP", incoming)]);
  await localFilesIdle(view);
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(loadBook(page.storage, BABY), [pages[0]]);
  assert.equal((await gallery.items()).length, 2);
});

test("different pictures of the same name in one upload leave the book and gallery alone", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const before = [{caption: "The earlier book", photo: null}];
  keepBook(page.storage, BABY, before);
  const book = writeBabyBook([{reference: "Garden.bmp", caption: "Outside"}]);
  await page.open();
  view.upload([upload("Garden.bmp", bitmapFile()), upload(BABY + ".babybook", book),
    upload("garden.BMP", bitmapFile({seed: 2}))]);
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["refused", "refused"]);
  assert.match(view.results()[0].text, /different pictures/);
  assert.match(view.results()[1].text, /only one picture named Garden\.bmp/);
  assert.deepEqual(loadBook(page.storage, BABY), before);
  assert.deepEqual(await gallery.items(), []);
});

test("Replace protects edits made while File Manager was asking about a Baby Book", async () => {
  const page = housePage(), {view} = page;
  keepBook(page.storage, BABY, [{photo: null, caption: "First caption"}]);
  await page.open();
  view.upload([upload(BABY + ".babybook", originalBytes()), upload(`${BABY} - 1.bmp`, cameraFile(3))]);
  await localFilesIdle(view);
  const newer = [{photo: null, caption: "A later caption"}];
  keepBook(page.storage, BABY, newer);
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(view.results().map(line => line.kind), ["refused"]);
  assert.match(view.results()[0].text, /Baby Book changed/);
  assert.deepEqual(loadBook(page.storage, BABY), newer);
  assert.deepEqual(await (await page.gallery()).items(), []);
});

test("only the Baby Book download converts an imported V5 photo to an older bitmap", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page;
  const photo = bitmapFile({bits: 24, header: 124}), name = "Flower.bmp";
  const book = writeBabyBook([{reference: OWN + name, caption: "Flower"}]);
  await page.open();
  view.upload([upload(BABY + ".babybook", book), upload(name, photo)]);
  await localFilesIdle(view);
  view.folder("books").click();
  view.row(BABY).click();
  view.button("Download").click();
  await localFilesIdle(view);
  const members = await zipMembers(page.downloads.at(-1));
  assert.deepEqual(members[1][1], bitmapFile({bits: 24}));
  view.folder("photos").click();
  view.row(name).click();
  view.button("Download").click();
  await localFilesIdle(view);
  assert.deepEqual(await downloaded(page), photo);
});

test("a book keeps Find for a damaged gallery photo and one replaced while adding a snapshot", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const page = housePage(), {view} = page, gallery = await page.gallery();
  const original = await gallery.keep({name: "Garden.bmp", bytes: bitmapFile()});
  const damaged = await gallery.keep({name: "Park.bmp", bytes: bitmapFile({seed: 2})});
  const store = page.model(BABYZ_GALLERY_DATABASE);
  const row = store.rows("files").find(item => item.key === damaged.key);
  store.put("files", {...row, jxl: Uint8Array.of(0)});
  assert.ok((await gallery.items()).find(item => item.key === damaged.key).damaged);
  const incoming = writeBabyBook([{reference: "Garden.bmp", caption: "Outside"},
    {reference: "Park.bmp", caption: "At the park"}, {reference: OWN + "Home.bmp", caption: "Home"}]);
  await page.open();
  const adding = store.hold("tab", "readwrite");
  view.upload([upload(BABY + ".babybook", incoming), upload("Home.bmp", bitmapFile({seed: 3}))]);
  await adding.at;
  try {
    await gallery.keep({name: original.name, bytes: bitmapFile({seed: 4}), expectedId: original.id});
  } finally {
    adding.open();
  }
  await localFilesIdle(view);
  assert.match(view.results()[0].text, /2 pages have no photo/);
  const [garden, park, home] = loadBook(page.storage, BABY);
  assert.deepEqual(garden, {caption: "Outside", photo: null, missing: "Garden.bmp"});
  assert.deepEqual(park, {caption: "At the park", photo: null, missing: "Park.bmp"});
  const kept = (await gallery.items()).find(item => item.name === "Home.bmp");
  assert.deepEqual(home, {caption: "Home", photo: {key: kept.key, id: kept.id, own: true}});
});

test("an incomplete book keeps bitmap basenames privately and still exports numbered pages without stray photos",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const page = housePage(), {view} = page;
    const incoming = writeBabyBook([{reference: "Pictures\\BabyPix\\Walk.BMP", caption: "First walk"},
      {reference: OWN + "Park.bmp", caption: "The park"}, {reference: "bad:name.bmp", caption: "Outside"}]);
    await page.open();
    view.upload([upload(BABY + ".babybook", incoming)]);
    await localFilesIdle(view);
    assert.match(view.results()[0].text, /Change Photo/);
    const pages = [{caption: "First walk", photo: null, missing: "Walk.BMP"},
      {caption: "The park", photo: null, missing: "Park.bmp"}, {caption: "Outside", photo: null}];
    assert.deepEqual(loadBook(page.storage, BABY), pages);
    assert.doesNotMatch(page.storage.getItem(bookKey(BABY)), /Pictures|BabyPix|bad:name/);
    view.upload([upload("Walk.bmp", bitmapFile())]);
    await localFilesIdle(view);
    assert.deepEqual(loadBook(page.storage, BABY), pages);
    view.folder("books").click();
    view.row(BABY).click();
    view.button("Download").click();
    await localFilesIdle(view);
    const files = await zipMembers(page.downloads.at(-1));
    assert.equal(files.length, 1);
    assert.deepEqual(readBabyBook(files[0][1]).map(page => [page.reference, page.caption]),
      pages.map((page, index) => [OWN + bookPhotoName(BABY, index + 1), page.caption]));
  });

test("Baby Books takes a .babybook with its bitmaps, asks before replacing a kept book, and gives the book's ZIP",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const page = housePage(), {view} = page, photo = cameraFile(3), book = originalBytes();
    await page.open();
    view.upload([upload(BABY + ".babybook", book), upload(`${BABY} - 1.bmp`, photo)]);
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(line => [line.kind, line.name]), [["added", BABY + ".babybook"]]);
    assert.match(view.results()[0].text, /2 pages have no photo/);
    const [first, ...rest] = loadBook(page.storage, BABY);
    assert.deepEqual([first.caption, first.photo.key, first.photo.own],
      ["First\nsmile", `${BABY} - 1.bmp`.toLowerCase(), true]);
    assert.deepEqual(rest, [{photo: null, caption: "€ and é", missing: BABY + ".bmp"},
      {photo: null, caption: "", missing: BABY + " - 3.bmp"}]);
    assert.deepEqual([view.cells(BABY).size, view.cells(BABY).status], ["", "3 pages"]);
    view.folder("photos").click();
    assert.equal(view.cells(`${BABY} - 1.bmp`).status, "In a Baby Book");
    // The same book again: Skip keeps the book as it is.
    keepBook(page.storage, BABY, [first]);
    view.upload([upload(BABY + ".babybook", book)]);
    await localFilesIdle(view);
    assert.equal(view.question().text, `There is already a Baby Book for ${BABY}. Replace its pages with the file's?`);
    view.question().buttons[1].click();
    await localFilesIdle(view);
    assert.deepEqual(loadBook(page.storage, BABY), [first]);
    // The ZIP of the book's folder: the file and the photo that the gallery keeps.
    view.folder("books").click();
    view.row(BABY).click();
    view.button("Download").click();
    await localFilesIdle(view);
    assert.equal(page.downloads.at(-1).name, `${BABY} Baby Book.zip`);
    const members = await zipMembers(page.downloads.at(-1));
    assert.deepEqual(members.map(([path]) => path), [`Baby Book/${BABY}/${BABY}.babybook`,
      `Baby Book/${BABY}/${BABY} - 1.bmp`]);
    assert.deepEqual(readBabyBook(members[0][1]).map(page => [page.reference, page.caption]),
      [[`${OWN}${BABY} - 1.bmp`, "First\nsmile"]]);
    assert.deepEqual(members[1][1], photo);
  });

test("Textures keeps 8-bit and 16-bit bitmaps, routes a baby's listed textures on upload, and notifies the house live",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const hexedSave = fullBaby({
      role: "source",
      brains: [99, 47, 50, 3, 4, 5, 6, 7, 100],
      cacheText: "\\Resource\\Babyz\\wing_fill.bmp 0 32 32\n[Little one]\nAB.lnz\n",
      matchingCaches: false,
    });
    const babyName = readBabySaveParts(hexedSave).name;
    const members = [{id: "first", name: BABY, away: false, current: true}];
    const textureUpdates = [];
    const page = housePage({
      onTexturesChanged: map => textureUpdates.push(new Map(map)),
      house: {
        list: () => members,
        async add(file) {
          const added = {id: "second", name: babyName, away: false, current: false, native: true};
          members.push(added);
          assert.equal(file.name, babyName + ".baby");
          return added;
        },
        read: member => ({file: new File([hexedSave], member.name + ".baby")}),
        play() {},
      },
    });
    const {view} = page;
    await page.open();
    assert.deepEqual(view.all("[data-local-files-folder]").map(node => node.dataset.localFilesFolder),
      ["babies", "grandma", "photos", "books", "textures", "palettes", "skinz", "splash"]);

    // Direct upload into Textures accepts both 8-bit indexed and 16-bit XRGB1555 bitmaps, and refuses non-bitmaps.
    const braidBmp = bitmapFile({width: 8, height: 8, bits: 8, seed: 3});
    const curlBmp = bitmapFile({width: 6, height: 6, bits: 16, colours: 0, seed: 5});
    const curlReplacement = bitmapFile({width: 6, height: 6, bits: 16, colours: 0, seed: 9});
    view.folder("textures").click();
    view.upload([
      upload("braid_tile.bmp", braidBmp),
      upload("curl_tile.bmp", curlBmp),
      upload("readme.txt", Uint8Array.of(1, 2, 3)),
    ]);
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(line => [line.kind, line.name]), [
      ["refused", "readme.txt"],
      ["added", "braid_tile.bmp"],
      ["added", "curl_tile.bmp"],
    ]);
    assert.equal(textureUpdates.length, 1);
    assert.deepEqual([...textureUpdates.at(-1).keys()].sort(), ["BRAID_TILE", "CURL_TILE"]);
    assert.deepEqual(textureUpdates.at(-1).get("CURL_TILE"), curlBmp);
    assert.equal(page.model(BABYZ_LOCAL_FILES_DATABASE).rows("files").length, 2);

    // Download returns the exact 16-bit bitmap bytes, conflict prompts Replace/Skip, and Delete notifies live.
    view.row("curl_tile.bmp").click();
    view.button("Download").click();
    await localFilesIdle(view);
    assert.deepEqual(await downloaded(page), curlBmp);

    view.upload([upload("CURL_TILE.bmp", curlReplacement)]);
    await localFilesIdle(view);
    assert.match(view.question().text, /Replace/);
    view.question().buttons[0].click();
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(line => line.kind), ["replaced"]);
    assert.deepEqual(textureUpdates.at(-1).get("CURL_TILE"), curlReplacement);

    view.row("braid_tile.bmp").click();
    view.button("Delete").click();
    view.question().buttons[0].click();
    await localFilesIdle(view);
    assert.equal(view.row("braid_tile.bmp"), null);
    assert.deepEqual([...textureUpdates.at(-1).keys()], ["CURL_TILE"]);

    // Uploading a .baby file alongside .bmp files routes its [Texture List] bitmaps into Textures and others into Photos.
    const wingBmp = bitmapFile({width: 8, height: 8, bits: 8, seed: 7});
    const gardenBmp = bitmapFile({width: 4, height: 4, bits: 8, seed: 11});
    view.folder("babies").click();
    view.upload([
      upload(babyName + ".baby", hexedSave),
      upload("wing_fill.bmp", wingBmp),
      upload("Garden.bmp", gardenBmp),
    ]);
    await localFilesIdle(view);
    assert.deepEqual([...textureUpdates.at(-1).keys()].sort(), ["CURL_TILE", "WING_FILL"]);
    assert.deepEqual(textureUpdates.at(-1).get("WING_FILL"), wingBmp);
    const galleryItems = await (await page.gallery()).items();
    assert.deepEqual(galleryItems.map(item => item.name), ["Garden.bmp"]);

    // Palettes accepts modern .palette.json and converts 768-byte .act palettes to .palette.json without JXL re-packing.
    const actBytes = new Uint8Array(768);
    for (let i = 0; i < 256; i++) {
      actBytes[i * 3] = i;
      actBytes[i * 3 + 1] = 255 - i;
      actBytes[i * 3 + 2] = (i * 5) & 255;
    }
    view.folder("palettes").click();
    view.upload([upload("neon.act", actBytes)]);
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(line => [line.kind, line.name]), [["added", "neon.palette.json"]]);
    view.row("neon.palette.json").click();
    view.button("Download").click();
    await localFilesIdle(view);
    const downloadedPalette = JSON.parse(new TextDecoder().decode(await downloaded(page)));
    assert.equal(downloadedPalette.format, "reframed-palette-v1");
    assert.equal(downloadedPalette.colors[0], "#00ff00");
    assert.equal(downloadedPalette.colors[255], "#ff00fb");
  });

test("Skinz keeps 800x600 24-bit bitmaps and converts PNGs, ticks the active skin, and reverts to Default on delete",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const skinChanges = [];
    const members = [{id: "first", name: BABY, away: false, current: true}];
    const {doc, add} = localFilesDocument();
    const beside = add("babyz-book-open", "button");
    beside.after = node => doc.body.append(node);
    add("babyz-photo-palette").dataset.palette = COLORS.join(",");
    const skinBmpA = bitmapFile({width: 800, height: 600, bits: 24, colours: 0, seed: 3});
    const skinBmpB = bitmapFile({width: 800, height: 600, bits: 24, colours: 0, seed: 7});
    const skinPngB = encodePhotoPng(skinBmpB.subarray(14));
    const defaultPng = encodePhotoPng(skinBmpA.subarray(14));
    doc.baseURI = "https://reframed.example/babyz/";
    doc.defaultView.fetch = async url => {
      if (url === "https://reframed.example/babyz/assets/travel-skin.png") {
        return {ok: true, arrayBuffer: async () => skinPngB.buffer.slice(skinPngB.byteOffset, skinPngB.byteOffset + skinPngB.byteLength)};
      }
      return {ok: false, status: 404};
    };
    add("babyz-petz-case", "script").textContent = JSON.stringify({
      skins: [
        {id: "Default", name: "Default.bmp", label: "Default", src: "data:image/png;base64," + Buffer.from(defaultPng).toString("base64")},
        {id: "Mythos Case", name: "Mythos Case.bmp", label: "Mythos Case", src: "data:image/png;base64," + Buffer.from(defaultPng).toString("base64")},
        {id: "Travel", name: "Travel.bmp", label: "Travel", src: "./assets/travel-skin.png"},
      ],
    });
    const storage = memoryStorage(), indexedDB = browserDatabases(), downloads = [];
    const bound = bindBabyzLocalFiles(doc, {
      storage,
      indexedDB,
      load,
      books: true,
      house: {list: () => members, add: async () => null, read: () => ({file: new File([], "a.baby")}), play() {}},
      onSkinsChanged: selected => skinChanges.push(selected),
      say() {},
      download: file => downloads.push(file),
    });
    const layer = doc.body.children.find(node => node.id === "babyz-local-files");
    const view = localFilesWindowView(layer);
    bound.opener.click();
    for (let turn = 0; turn < 200 && !view.dialog(); turn++) await new Promise(resolve => setTimeout(resolve, 1));
    await localFilesIdle(view);

    view.folder("skinz").click();
    assert.ok(view.button("Button Colors..."));
    assert.equal(view.button("Button Colors...").disabled, false);

    // Built-in Case skins appear under Base Game with Default.bmp ticked and downloadable.
    view.row("Base Game").click();
    view.row("Base Game").click();
    assert.equal(view.row("Default.bmp").querySelector("[data-local-files-check]").dataset.localFilesCheck, "true");
    assert.equal(view.row("Travel.bmp").querySelector("[data-local-files-check]").dataset.localFilesCheck, "false");
    view.row("Default.bmp").click();
    view.button("Download").click();
    await localFilesIdle(view);
    assert.equal(downloads.at(-1).name, "Default.bmp");
    assert.equal((await downloads.at(-1).arrayBuffer()).byteLength, 54 + 800 * 600 * 3);

    view.row("Travel.bmp").click();
    view.button("Download").click();
    await localFilesIdle(view);
    assert.equal(downloads.at(-1).name, "Travel.bmp");
    assert.equal((await downloads.at(-1).arrayBuffer()).byteLength, 54 + 800 * 600 * 3);

    // Go back up to Skinz root and upload a 24-bit 800x600 BMP, an 800x600 PNG, and an invalid small BMP.
    view.one('[data-file-nav="up"]').click();
    const wrongSizeBmp = bitmapFile({width: 64, height: 64, bits: 24, colours: 0});
    view.upload([
      upload("Sunny.bmp", skinBmpA),
      upload("Ocean.png", skinPngB),
      upload("Tiny.bmp", wrongSizeBmp),
    ]);
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(line => [line.kind, line.name]), [
      ["refused", "Tiny.bmp"],
      ["added", "Sunny.bmp"],
      ["added", "Ocean.bmp"],
    ]);

    // Tick Ocean.bmp (converted from Ocean.png), download it, then delete it and verify fallback to Default.
    const readPetzSkinPath = () => {
      const reg = JSON.parse(storage.getItem("petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00"));
      const bytes = reg.values.find(v => v.name === "CASE SKINNAME").bytes;
      return String.fromCharCode(...bytes.slice(0, bytes.indexOf(0)));
    };
    view.row("Ocean.bmp").querySelector("[data-local-files-check]").click();
    view.row("Ocean.bmp").click();
    assert.equal(storage.getItem("babyz:petz-case-skin"), "custom:ocean.bmp");
    assert.equal(readPetzSkinPath(), "C:\\Petz\\Skinz\\ocean.bmp");
    assert.equal(JSON.parse(storage.getItem("petz-local-files.active")), 2);
    assert.equal(skinChanges.at(-1), "custom:ocean.bmp");

    view.button("Download").click();
    await localFilesIdle(view);
    assert.equal(downloads.at(-1).name, "Ocean.bmp");
    assert.equal((await downloads.at(-1).arrayBuffer()).byteLength, 54 + 800 * 600 * 3);

    view.button("Delete").click();
    assert.match(view.question().text, /Default\.bmp/);
    view.question().buttons[0].click();
    await localFilesIdle(view);
    assert.equal(view.row("Ocean.bmp"), null);
    assert.equal(storage.getItem("babyz:petz-case-skin"), "Default");
    assert.equal(readPetzSkinPath(), "\\Skinz\\default.bmp");
  });
