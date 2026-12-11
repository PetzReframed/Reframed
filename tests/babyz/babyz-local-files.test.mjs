// Local Files on the house page (web/babyz/local-files-plan.mjs, local-files.mjs): the bitmaps the Picture Gallery
// takes in, a camera photo written as the original's camera writes one, a .babybook file read and written as the
// original reads and writes it, a book's ZIP, and the shared Local Files window with Babyz's folders on a model of the
// page, with the photo store on a model of IndexedDB and the JPEG XL codec in Node
// (babyz/photos-and-baby-book.md#local-files). With BABYZ_GAME_DIR set, the installation's books and photos are read.
import assert from "node:assert/strict";
import {readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";
import test from "node:test";
import {BOOK_PAGES, CAPTION_LIMIT, keepBook, loadBook} from "../../web/babyz/book-plan.mjs";
import {bindBabyzLocalFiles} from "../../web/babyz/local-files.mjs";
import {babyBookArchive, babyBookName, BabyzFileError, bookPhotoName, checkBitmap, gameBitmap, gamePalette,
  PHOTO_TAIL, photoName, readBabyBook, writeBabyBook} from "../../web/babyz/local-files-plan.mjs";
import {createBabyzPhotoGallery} from "../../web/babyz/photos.mjs";
import {readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {createBackupArchiveWriter} from "../../web/shared/browser-file-backup.js";
import * as gameGallery from "../../web/shared/browser-game-photo-gallery.js";
import * as nativePhotos from "../../web/shared/browser-native-photo-storage.js";
import {encodePhotoPng} from "../../web/shared/browser-photo-encoding.js";
import {browserPictureGalleryBmp} from "../../web/shared/browser-picture-gallery.js";
import {createBrowserPictureKeeper} from "../../web/shared/browser-picture-keep.js";
import {loadBrowserPictureJxl} from "../../web/shared/browser-picture-jxl.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {localFilesDocument, localFilesIdle, localFilesWindowView} from "../shared/local-files-window-dom.mjs";
import {authoredBaby, memoryStorage} from "./kept-baby-fixture.mjs";

const keeper = createBrowserPictureKeeper({Worker: null, quiet: 0});
const MODULES = {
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

// A book as the original writes it: CR LF line ends, a typed line break as CR CR LF.
const ORIGINAL = [`${OWN}${BABY} - 1.bmp\r\nFirst smile\r\r\nat home${END}\r\n@@@@@@@@\r\n`,
  `C:\\Babyz\\BabyPix\\babyz3.bmp\r\n${String.fromCharCode(0x80)} and ${String.fromCharCode(0xe9)}${END}\r\n` +
  "@@@@@@@@\r\n"].join("");
const originalBytes = () => Uint8Array.from(ORIGINAL, character =>
  character === String.fromCharCode(0x80) ? 0x80 : character.charCodeAt(0));

test("a .babybook file is read as the original reads it and written back byte for byte", () => {
  const pages = readBabyBook(originalBytes());
  assert.deepEqual(pages, [
    {reference: `${OWN}${BABY} - 1.bmp`, own: true, file: `${BABY} - 1.bmp`, caption: "First smile\nat home"},
    {reference: "C:\\Babyz\\BabyPix\\babyz3.bmp", own: false, file: "babyz3.bmp",
      caption: String.fromCharCode(0x20ac) + " and " + String.fromCharCode(0xe9)}]);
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

// The installation's own books and the camera's photos, where it keeps any.
const GAME = process.env.BABYZ_GAME_DIR;
function installedFiles() {
  const list = (folder, pattern) => {
    try {
      return readdirSync(folder, {withFileTypes: true}).filter(entry => entry.isFile() && pattern.test(entry.name))
        .map(entry => join(folder, entry.name));
    } catch {
      return [];
    }
  };
  let books = [];
  try {
    books = readdirSync(join(GAME, "Baby Book"), {withFileTypes: true}).filter(entry => entry.isDirectory())
      .flatMap(entry => list(join(GAME, "Baby Book", entry.name), /\.babybook$/i));
  } catch {
    // An installation without the folder keeps no book.
  }
  return {books, photos: list(join(GAME, "BabyPix"), /^babyz\d+\.bmp$/i)};
}
const installed = GAME ? installedFiles() : {books: [], photos: []};
test("the installation's books are read and written back as they came, and its photos have the camera's form",
  {skip: !GAME ? "Set BABYZ_GAME_DIR to read a Babyz installation's Baby Book and BabyPix files" :
    !installed.books.length && !installed.photos.length ?
      "The installation keeps no .babybook file in Baby Book and no camera photo in BabyPix" : false},
  () => {
    for (const path of installed.books) {
      const bytes = new Uint8Array(readFileSync(path));
      assert.deepEqual(writeBabyBook(readBabyBook(bytes)), bytes, path);
    }
    for (const path of installed.photos) {
      const bytes = new Uint8Array(readFileSync(path)), {width, height, bits} = checkBitmap(bytes);
      assert.equal(bits, 8, path);
      const made = gameBitmap(width, height, new Uint8Array(width * height * 4), bytes.subarray(54, 1078));
      assert.deepEqual(bytes.subarray(0, 54), made.subarray(0, 54), path);
      assert.ok(bytes.subarray(bytes.length - PHOTO_TAIL).every(byte => byte === 0), path);
    }
  });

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

// The house page's buttons and palette with Local Files bound, and the window once it is open.
function housePage({books = true} = {}) {
  const {doc, add} = localFilesDocument();
  const beside = add("babyz-book-open", "button");
  beside.after = node => doc.body.append(node);
  add("babyz-photo-palette").dataset.palette = COLORS.join(",");
  const storage = memoryStorage(), indexedDB = browserDatabases(), downloads = [], said = [];
  const bound = bindBabyzLocalFiles(doc, {storage, indexedDB, load, books, say: text => said.push(text),
    download: file => downloads.push(file)});
  const layer = doc.body.children.find(node => node.id === "babyz-local-files");
  const view = localFilesWindowView(layer);
  return {doc, storage, downloads, said, bound, layer, view,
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

test("only a page with the palette and a book or gallery button has Local Files, and the window lets the page through",
  async () => {
    const {doc} = localFilesDocument();
    assert.equal(bindBabyzLocalFiles(doc, {storage: memoryStorage(), indexedDB: null, load, download() {}, say() {}}),
      null);
    const page = housePage();
    assert.equal(page.bound.opener.textContent, "Local Files");
    assert.deepEqual([page.layer.style.position, page.layer.style.pointerEvents], ["fixed", "none"]);
    await page.open();
    assert.equal(page.view.dialog().style.pointerEvents, "auto");
    assert.deepEqual(page.view.all("[data-local-files-folder]").map(node => node.dataset.localFilesFolder),
      ["photos", "books"]);
    const photosOnly = housePage({books: false});
    await photosOnly.open();
    assert.deepEqual(photosOnly.view.all("[data-local-files-folder]").map(node => node.dataset.localFilesFolder),
      ["photos"]);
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

test("Baby Books takes a .babybook with its bitmaps, asks before replacing a kept book, and gives the book's ZIP",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const page = housePage(), {view} = page, photo = bitmapFile();
    const book = writeBabyBook([{reference: `${OWN}${BABY} - 1.bmp`, caption: "First\nsmile"},
      {reference: `${OWN}${BABY} - 2.bmp`, caption: "Second"},
      {reference: "C:\\Pictures\\elsewhere.bmp", caption: ""}]);
    await page.open();
    view.upload([upload(BABY + ".babybook", book), upload(`${BABY} - 1.bmp`, photo)]);
    await localFilesIdle(view);
    assert.deepEqual(view.results().map(line => [line.kind, line.name]), [["added", BABY + ".babybook"]]);
    assert.match(view.results()[0].text, /2 pages have no photo/);
    const [first, ...rest] = loadBook(page.storage, BABY);
    assert.deepEqual([first.caption, first.photo.key, first.photo.own],
      ["First\nsmile", `${BABY} - 1.bmp`.toLowerCase(), true]);
    assert.deepEqual(rest, [{photo: null, caption: "Second"}, {photo: null, caption: ""}]);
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
