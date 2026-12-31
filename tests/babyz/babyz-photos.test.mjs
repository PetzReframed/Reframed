// The Babyz photos (web/babyz/photos.mjs): the gallery in Babyz's own database, its numbering, the Picture Gallery
// button, the photos Back Up and Restore carry (backup.mjs, backup version 2) and the reset that removes them
// (storage.mjs). The database is a model of IndexedDB with names (tests/shared/shared-tab-idb-model.mjs for each), and
// the JPEG XL codec runs in Node without its worker (babyz/photos-and-baby-book.md, babyz/storage.md).
import assert from "node:assert/strict";
import test from "node:test";
import {keepBook, loadBook, pagePhoto} from "../../web/babyz/book-plan.mjs";
import {exportBabyzBackup, restoreBabyzBackup} from "../../web/babyz/backup.mjs";
import {BABYZ_PHOTO_LIMIT, babyzPhotoStore, bindBabyzPhotoLibrary, createBabyzPhotoGallery} from "../../web/babyz/photos.mjs";
import {babyzTextureStore} from "../../web/babyz/textures.mjs";
import {bindBabyzStorage} from "../../web/babyz/storage-page.mjs";
import {selectPlaymates} from "../../web/babyz/house-playmates.mjs";
import {BABYZ_GALLERY_DATABASE, BABYZ_LOCAL_FILES_DATABASE, HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, IMPORT_PREFIX, babyzEntries, houseBabies,
  keepBaby, resetBabyzStorage} from "../../web/babyz/storage.mjs";
import {ODDBALLZ_GALLERY_DATABASE} from "../../web/oddballz/storage.js";
import {createBackupArchiveWriter} from "../../web/shared/browser-file-backup.js";
import * as gameGallery from "../../web/shared/browser-game-photo-gallery.js";
import * as nativePhotos from "../../web/shared/browser-native-photo-storage.js";
import {bindBrowserPhotoLibrary} from "../../web/shared/browser-photo-library.js";
import {browserPictureGalleryBmp} from "../../web/shared/browser-picture-gallery.js";
import {createBrowserPictureKeeper} from "../../web/shared/browser-picture-keep.js";
import {loadBrowserPictureJxl} from "../../web/shared/browser-picture-jxl.js";
import {encodePhotoPng} from "../../web/shared/browser-photo-encoding.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {unzipSync} from "../../web/vendor/fflate.js";
import {authoredBaby, BABY_NAMES, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

const keeper = createBrowserPictureKeeper({Worker: null, quiet: 0});
const OTHERS = [["petz-port.language", "en"], ["oddballz.sound-output", "{}"]];
const capture = rgba => encodePhotoPng(browserPictureGalleryBmp(2, 1, rgba).subarray(14));
const RED = capture(Uint8Array.of(255, 0, 0, 255, 0, 0, 255, 255)), BLUE = capture(Uint8Array.of(0, 0, 255, 255, 255, 0, 0, 255));

// A browser's IndexedDB with named databases: open without a version and an aborted upgrade leave a missing database
// missing, as babyzGalleryExists needs, and deleteDatabase removes one.
function browserDatabases() {
  const databases = new Map();
  const indexedDB = {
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
  return {indexedDB, names: () => [...databases.keys()], model: name => databases.get(name)};
}

// The shared modules as the page loads them from /shared/, with the codec of this test.
const MODULES = {
  "browser-picture-keep.js": {browserPictureKeeper: () => keeper},
  "browser-native-photo-storage.js": {...nativePhotos,
    openBrowserNativePhotoStorage: options => nativePhotos.openBrowserNativePhotoStorage({...options, keeper})},
  "browser-game-photo-gallery.js": {createGamePhotoGallery: options =>
    gameGallery.createGamePhotoGallery({...options, keeper, BroadcastChannel: null})},
};
const load = async name => MODULES[name] ?? import("../../web/shared/" + name);

// A browser: its localStorage with a kept baby beside the other games' names, and its databases.
async function browser() {
  const save = authoredBaby(), storage = memoryStorage([...OTHERS, ["babyz:Nursery:window:NURSERY_L_WIND", "1"]]);
  keepBaby(storage, await sha256(save), {room: "Nursery", save});
  const {indexedDB, names, model} = browserDatabases();
  return {storage, indexedDB, names, model, photos: babyzPhotoStore({indexedDB, load}),
    gallery: () => createBabyzPhotoGallery({indexedDB, load})};
}

const unzip = async file => unzipSync(new Uint8Array(await file.arrayBuffer()));
const names = async gallery => (await gallery.items()).map(item => item.name).sort();

test("a photo is babyz<n>.jxl, the first free number below 256, in Babyz's own database", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {names: databases, model, photos, gallery} = await browser();
  // Asking for the store without making it neither loads nor makes it.
  assert.equal(await photos.open(), null);
  assert.deepEqual(databases(), []);
  const album = await gallery();
  assert.equal((await album.save(RED)).name, "babyz0.jxl");
  assert.deepEqual(databases(), [BABYZ_GALLERY_DATABASE]);
  const files = model(BABYZ_GALLERY_DATABASE), [first] = files.rows("files");
  for (let n = 1; n < BABYZ_PHOTO_LIMIT - 1; n++) {
    const name = "babyz" + n + ".jxl";
    files.put("files", {...first, ordinal: 1000 + n, key: name, name});
  }
  assert.equal((await album.save(BLUE)).name, "babyz255.jxl");
  assert.equal(await album.save(BLUE), null);
  assert.equal(files.rows("files").length, BABYZ_PHOTO_LIMIT);
  assert.deepEqual(files.rows("files").find(row => row.key === first.key), first);
});

test("a backup carries the photos as their files, and Restore adds them to another browser's gallery", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser(), album = await source.gallery();
  const red = await album.save(RED), blue = await album.save(BLUE);
  const [labelled] = await album.items();
  await album.annotate(labelled, {label: "First bath", favorite: true});
  const made = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  assert.deepEqual([made.babies, made.settings, made.photos], [1, 1, 2]);
  const members = await unzip(made.file), manifest = JSON.parse(new TextDecoder().decode(members["backup.json"]));
  assert.equal(manifest.version, 2);
  assert.deepEqual(members["Babyz/Photos/babyz0.jxl"], red.file);
  assert.deepEqual(members["Babyz/Photos/babyz1.jxl"], blue.file);
  assert.deepEqual(manifest.photos.map(({id, path, size}) => [id, path, size]), [
    [await sha256(red.file), "Photos\\babyz0.jxl", red.file.length], [await sha256(blue.file), "Photos\\babyz1.jxl", blue.file.length]]);
  // Another browser gets the photos, without the gallery's name and star, and its own names as the backup's.
  const target = await browser();
  assert.deepEqual(await restoreBabyzBackup({file: made.file, storage: target.storage, photos: target.photos}),
    {babies: 1, settings: 1, photos: 2});
  assert.deepEqual(babyzEntries(target.storage), babyzEntries(source.storage));
  const restored = await target.gallery();
  assert.deepEqual(await names(restored), ["babyz0.jxl", "babyz1.jxl"]);
  assert.ok((await restored.items()).every(item => item.label === null && !item.favorite));
  const photo = (await restored.items()).find(item => item.name === "babyz0.jxl");
  assert.deepEqual((await restored.download(photo)).bytes, red.file);
  // A second Restore keeps the photos the gallery holds.
  assert.deepEqual(await restoreBabyzBackup({file: made.file, storage: target.storage, photos: target.photos}),
    {babies: 1, settings: 1, photos: 0});
  assert.deepEqual(await names(restored), ["babyz0.jxl", "babyz1.jxl"]);
});

test("restoring over a different photo keeps both pictures and repairs the incoming book and frame", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser(), album = await source.gallery();
  const {key, id} = await album.save(RED);
  const second = await album.save(BLUE);
  keepBook(source.storage, BABY_NAMES.kept, [
    {caption: "On the wall", photo: {key, id, own: true}},
    {caption: "Already removed", photo: {key, id: "a".repeat(64), own: false}},
  ]);
  const toy = "babyz:Nursery:toy:nursery-camera-frame-closet-1";
  const frame = {rect: [100, 20, 236, 96], physical: false, photo: {key, id}};
  source.storage.setItem(toy, JSON.stringify(frame));
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  const target = await browser(), gallery = await target.gallery();
  const original = await gallery.save(BLUE);
  assert.equal(original.key, key);
  assert.notEqual(original.id, id);
  for (const expected of [2, 0]) {
    const result = await restoreBabyzBackup({file, storage: target.storage, photos: target.photos});
    assert.equal(result.photos, expected);
    const items = await gallery.items(), [page, missing] = loadBook(target.storage, BABY_NAMES.kept);
    assert.equal(items.length, 3);
    assert.equal(items.find(item => item.key === key).id, original.id);
    assert.equal(items.find(item => item.key === second.key).id, second.id);
    assert.equal(pagePhoto(page, items).id, id);
    assert.equal(page.photo.own, true);
    assert.equal(page.photo.key, "babyz2.jxl");
    assert.equal(missing.photo.key, key);
    assert.deepEqual(JSON.parse(target.storage.getItem(toy)), {...frame, photo: {key: page.photo.key, id}});
  }
});

async function damagedGalleryPhoto() {
  await loadBrowserPictureJxl({encoder: true});
  const {storage, photos, gallery, model} = await browser(), album = await gallery();
  const {key, id, file: bytes} = await album.save(RED);
  const toy = "babyz:Nursery:toy:nursery-camera-frame-closet-1";
  const frame = {rect: [100, 20, 236, 96], physical: false, photo: {key, id}};
  storage.setItem(toy, JSON.stringify(frame));
  keepBook(storage, BABY_NAMES.kept, [{caption: "On the wall", photo: {key, id, own: true}}]);
  const {file} = await exportBabyzBackup({storage, photos});
  // The gallery can still list the name and ID after the JPEG XL file is truncated.
  const files = model(BABYZ_GALLERY_DATABASE), [row] = files.rows("files");
  const damaged = {...row, bytes: row.bytes.slice(0, 1)};
  files.put("files", damaged);
  assert.equal((await album.items())[0].damaged, true);
  storage.removeItem(toy);
  return {storage, photos, album, files, damaged, bytes, file, toy, frame};
}

test("Restore recovers a damaged gallery photo once and repairs only the incoming book and frame", async () => {
  const {storage, photos, album, files, damaged, bytes, file, toy, frame} = await damagedGalleryPhoto();
  const save = authoredBaby({role: "other"}), other = await sha256(save);
  keepBaby(storage, other, {room: "Nursery", save});
  storage.setItem(IMPORT_PREFIX + other, "AB");
  const retained = [{caption: "Added later", photo: {...frame.photo, own: false}}];
  keepBook(storage, BABY_NAMES.other, retained);
  for (const expected of [1, 0]) {
    const result = await restoreBabyzBackup({file, storage, photos});
    assert.equal(result.photos, expected);
    const items = await album.items(), [page] = loadBook(storage, BABY_NAMES.kept);
    assert.equal(items.length, 2);
    assert.deepEqual(files.rows("files").find(row => row.key === damaged.key), damaged);
    assert.deepEqual(loadBook(storage, BABY_NAMES.other), retained);
    assert.deepEqual(page, {caption: "On the wall", photo: {key: "babyz1.jxl", id: damaged.id, own: true}});
    assert.deepEqual(JSON.parse(storage.getItem(toy)), {...frame, photo: {key: page.photo.key, id: damaged.id}});
    assert.deepEqual((await album.download(pagePhoto(page, items))).bytes, bytes);
  }
});

test("a full gallery of damaged copies stops Restore before replacing any pages or rooms", async () => {
  const {storage, photos, files, damaged, file} = await damagedGalleryPhoto();
  for (let n = 1; n < BABYZ_PHOTO_LIMIT; n++) {
    const name = "babyz" + n + ".jxl";
    files.put("files", {...damaged, ordinal: 1000 + n, key: name, name});
  }
  keepBook(storage, BABY_NAMES.kept, [{caption: "After the backup", photo: null}]);
  const before = babyzEntries(storage), rows = files.rows("files");
  await assert.rejects(restoreBabyzBackup({file, storage, photos}), /Gallery is full/);
  assert.deepEqual(babyzEntries(storage), before);
  assert.deepEqual(files.rows("files"), rows);
});

test("a full gallery or a photo added by another tab stops Restore before writing the rooms", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser(), album = await source.gallery();
  await album.save(RED);
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  const target = await browser(), gallery = await target.gallery();
  const original = await gallery.save(BLUE);
  const window = "babyz:Nursery:window:NURSERY_L_WIND";
  target.storage.setItem(window, "0");
  const full = Array.from({length: BABYZ_PHOTO_LIMIT}, (_, index) => ({key: "babyz" + index + ".jxl", id: original.id}));
  // An empty snapshot simulates another tab taking the name by the time the transaction begins.
  for (const [snapshot, message] of [[full, /Gallery is full/], [[], /Gallery changed/]]) {
    const photos = {...target.photos, async open(options) {
      const store = await target.photos.open(options);
      return {...store, async catalog() { return snapshot; }};
    }};
    await assert.rejects(restoreBabyzBackup({file, storage: target.storage, photos}), message);
    assert.equal(target.storage.getItem(window), "0");
    const items = await gallery.items();
    assert.equal(items.length, 1);
    assert.equal(items[0].id, original.id);
  }
});

test("a room write refused by the browser rolls back the new photos and keeps the existing gallery", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser(), album = await source.gallery();
  await album.save(RED);
  await album.save(BLUE);
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  const target = await browser(), existing = await target.gallery();
  await existing.save(BLUE);
  const before = await existing.items();
  const window = "babyz:Nursery:window:NURSERY_L_WIND";
  target.storage.setItem(window, "0");
  const original = [...target.storage.values].sort(), write = target.storage.setItem;
  target.storage.setItem = (key, value) => {
    if (key === window && value === "1") throw new Error("Room storage is full.");
    write(key, value);
  };
  await assert.rejects(restoreBabyzBackup({file, storage: target.storage, photos: target.photos}), /Room storage is full/);
  assert.deepEqual([...target.storage.values].sort(), original);
  assert.deepEqual(await existing.items(), before);
});

test("a failed gallery commit puts the previous room and baby records back", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser();
  await (await source.gallery()).save(RED);
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  const target = await browser(), window = "babyz:Nursery:window:NURSERY_L_WIND";
  target.storage.setItem(window, "0");
  const before = [...target.storage.values].sort();
  const photos = {...target.photos, open: async () => ({
    async catalog() { return []; },
    restoreFiles(_entries, {beforeCommit}) {
      beforeCommit();
      assert.equal(target.storage.getItem(window), "1");
      throw new Error("Gallery storage is full.");
    },
    close() {},
  })};
  await assert.rejects(restoreBabyzBackup({file, storage: target.storage, photos}), /Gallery storage is full/);
  assert.deepEqual([...target.storage.values].sort(), before);
});

test("a failing gallery commit leaves a later save intact", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser();
  await (await source.gallery()).save(RED);
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  const target = await browser(), window = "babyz:Nursery:window:NURSERY_L_WIND";
  const id = await sha256(authoredBaby()), newer = authoredBaby({lastMeal: 75});
  target.storage.setItem(window, "0");
  const photos = {...target.photos, open: async () => ({
    async catalog() { return []; },
    restoreFiles(_entries, {beforeCommit}) {
      beforeCommit();
      keepBaby(target.storage, id, {room: "Kitchen", save: newer});
      throw new Error("Gallery storage is full.");
    },
    close() {},
  })};
  await assert.rejects(restoreBabyzBackup({file, storage: target.storage, photos}), /Gallery storage is full/);
  const expected = await browser();
  expected.storage.setItem(window, "0");
  keepBaby(expected.storage, id, {room: "Kitchen", save: newer});
  assert.deepEqual([...target.storage.values].sort(), [...expected.storage.values].sort());
});

test("a new import saved during a failed gallery commit keeps its file and roster entry together", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser();
  await (await source.gallery()).save(RED);
  const save = authoredBaby({role: "other"}), id = await sha256(save);
  keepBaby(source.storage, id, {room: "Kitchen", save});
  source.storage.setItem(IMPORT_PREFIX + id, "AG");
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  for (const changePreview of [false, true]) {
    const target = await browser(), storage = target.storage;
    const photos = {...target.photos, open: async () => ({
      async catalog() { return []; },
      restoreFiles(_entries, {beforeCommit}) {
        beforeCommit();
        if (changePreview) storage.setItem(IMPORT_PREFIX + id, "AB");
        else keepBaby(storage, id, {room: "Nursery", save});
        throw new Error("Gallery storage is full.");
      },
      close() {},
    })};
    await assert.rejects(restoreBabyzBackup({file, storage, photos}), /Gallery storage is full/);
    assert.ok(houseBabies(storage).has(id));
    assert.equal(storage.getItem(IMPORT_PREFIX + id), changePreview ? "AB" : "AG");
    await exportBabyzBackup({storage});
  }
});

test("a later Play Together choice keeps the selected imports through a failed gallery commit", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser();
  await (await source.gallery()).save(RED);
  const ids = [];
  for (const role of ["other", "source", "visitor"]) {
    const save = authoredBaby({role}), id = await sha256(save);
    keepBaby(source.storage, id, {room: "Kitchen", save});
    source.storage.setItem(IMPORT_PREFIX + id, "AG");
    ids.push(id);
  }
  const [active, guest] = ids;
  source.storage.setItem(HOUSE_BABY_KEY, active);
  const {file} = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  for (const solo of [false, true]) {
    const target = await browser(), storage = target.storage;
    const lead = solo ? guest : active, selected = solo ? [] : [guest];
    const photos = {...target.photos, open: async () => ({
      async catalog() { return []; },
      restoreFiles(_entries, {beforeCommit}) {
        beforeCommit();
        const before = new Map(babyzEntries(storage));
        selectPlaymates({storage, getSession: memoryStorage, active, previous: null}, lead, selected);
        // Another tab changed only the selection. Even the guest's original file is untouched.
        assert.deepEqual(babyzEntries(storage).filter(([key, value]) => value !== before.get(key)).map(([key]) => key),
                         [solo ? HOUSE_BABY_KEY : HOUSE_PLAYMATES_KEY]);
        throw new Error("Gallery storage is full.");
      },
      close() {},
    })};
    await assert.rejects(restoreBabyzBackup({file, storage, photos}), /Gallery storage is full/);
    assert.equal(storage.getItem(HOUSE_BABY_KEY), lead);
    assert.deepEqual(JSON.parse(storage.getItem(HOUSE_PLAYMATES_KEY)), solo ? null : {active, ids: selected});
    assert.deepEqual([...houseBabies(storage).keys()].sort(), [lead, ...selected].sort());
    await exportBabyzBackup({storage});
  }
});

test("Restore refuses a photo the store refuses, and a browser without photos backs up none", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser(), empty = await exportBabyzBackup({storage: source.storage, photos: source.photos});
  assert.equal(empty.photos, 0);
  assert.equal(JSON.parse(new TextDecoder().decode((await unzip(empty.file))["backup.json"])).photos, undefined);
  assert.deepEqual(source.names(), []);
  // A member that is not a JPEG XL file, listed with its own SHA-256 and size.
  await (await source.gallery()).save(RED);
  const members = await unzip((await exportBabyzBackup({storage: source.storage, photos: source.photos})).file);
  const manifest = JSON.parse(new TextDecoder().decode(members["backup.json"])), wrong = Uint8Array.of(1, 2, 3);
  const writer = createBackupArchiveWriter();
  writer.add("backup.json", {bytes: new TextEncoder().encode(JSON.stringify({...manifest,
    photos: [{...manifest.photos[0], id: await sha256(wrong), size: wrong.length}]}))});
  for (const [member, bytes] of Object.entries(members)) {
    if (member !== "backup.json") writer.add(member, {bytes: member.startsWith("Babyz/Photos/") ? wrong : bytes});
  }
  const target = await browser(), before = [...target.storage.values];
  await assert.rejects(restoreBabyzBackup({file: new File(writer.finish(), "backup.zip"), storage: target.storage,
    photos: target.photos}));
  assert.deepEqual([...target.storage.values], before);
  assert.deepEqual(target.names(), []);
});

test("Reset removes Babyz's photo database with its names, and leaves another game's", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {storage, indexedDB, names: databases, photos, gallery} = await browser();
  await (await gallery()).save(RED);
  (await nativePhotos.openBrowserNativePhotoStorage({name: ODDBALLZ_GALLERY_DATABASE, indexedDB, keeper})).close();
  assert.deepEqual(databases().sort(), [BABYZ_GALLERY_DATABASE, ODDBALLZ_GALLERY_DATABASE].sort());
  assert.equal(await resetBabyzStorage(storage, {indexedDB}), 2);
  assert.deepEqual(databases(), [ODDBALLZ_GALLERY_DATABASE]);
  assert.equal(await photos.open(), null);
  assert.deepEqual([...storage.values], OTHERS);
});

// The page's Picture Gallery button and dialog (tools/babyz/nursery_browser.py storage_panel).
function galleryPage() {
  const element = extra => {
    const listeners = {};
    return Object.assign({hidden: false, addEventListener: (type, handler) => { (listeners[type] ??= []).push(handler); },
      dispatch: type => Promise.all((listeners[type] ?? []).map(handler => handler({}))), focus() {}}, extra);
  };
  const dialog = element({open: false, show() { this.open = true; }, close() { this.open = false; this.dispatch("close"); }});
  const nodes = {"babyz-photos-open": element({hidden: true}), "babyz-photos": dialog,
    "babyz-photos-status": {textContent: ""}, "babyz-photos-close": element({})};
  return {nodes, doc: {getElementById: id => nodes[id] ?? null, defaultView: {}}};
}

const settle = async until => {
  for (let turn = 0; turn < 100 && !until(); turn++) await new Promise(resolve => setImmediate(resolve));
};

test("the Picture Gallery button opens Babyz's photos in the page's dialog, its choices under Babyz's names", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {storage, indexedDB} = await browser(), page = galleryPage(), said = [], panels = [];
  let refuse = true;
  const panelLoad = async name => {
    if (refuse) throw new Error("not served");
    if (name !== "browser-photo-library.js") return load(name);
    return {bindBrowserPhotoLibrary: (doc, win, t, getGallery, options) => bindBrowserPhotoLibrary(doc, win, t, getGallery,
      {...options, createPanel: async panel => {
        panels.push(panel);
        return {open: async () => {}, close() {}};
      }})};
  };
  bindBabyzPhotoLibrary(page.doc, {storage, indexedDB, say: text => said.push(text), load: panelLoad});
  const opener = page.nodes["babyz-photos-open"];
  assert.equal(opener.hidden, false);
  // Modules the page cannot load are said on the status line, and the next press tries again.
  await opener.dispatch("click");
  await settle(() => said.length);
  assert.deepEqual(said, ["The Picture Gallery could not be opened: not served"]);
  refuse = false;
  await opener.dispatch("click");
  await settle(() => panels.length);
  assert.equal(page.nodes["babyz-photos"].open, true);
  const [panel] = panels;
  assert.equal(panel.container, page.nodes["babyz-photos"]);
  assert.equal(panel.photoAlbum, true);
  panel.preferences.set("petz-port.gallery-sort", "name");
  assert.equal(storage.getItem("babyz:petz-port.gallery-sort"), "name");
  assert.equal(panel.preferences.get("petz-port.gallery-sort"), "name");
  assert.equal((await panel.gallery.save(RED)).name, "babyz0.jxl");
  assert.deepEqual(await names(panel.gallery), ["babyz0.jxl"]);
});

// The page's storage controls with a location (babyz-storage.test.mjs has the page without one).
function storagePage(protocol) {
  const on = node => Object.assign(node, {addEventListener: (type, handler) => { node[type] = handler; }});
  const nodes = {"babyz-storage": {dataset: {room: "Nursery"}}, "babyz-storage-status": {textContent: ""},
    "babyz-back-up": on({disabled: true}), "babyz-restore": on({disabled: true}), "babyz-restore-file": on({files: [], value: ""})};
  return {nodes, doc: {getElementById: id => nodes[id] ?? null, addEventListener() {}, location: {protocol}}};
}

test("a served page backs up its photos, and a page opened from disk keeps none", async () => {
  await loadBrowserPictureJxl({encoder: true});
  for (const [protocol, photos] of [["http:", ["Babyz/Photos/babyz0.jxl"]], ["file:", []]]) {
    const {storage, indexedDB, gallery} = await browser(), page = storagePage(protocol), downloads = [];
    await (await gallery()).save(RED);
    bindBabyzStorage(page.doc, {getStorage: () => storage, getSession: () => memoryStorage(), getIndexedDB: () => indexedDB,
      loadShared: load, download: file => downloads.push(file)});
    await page.nodes["babyz-back-up"].click();
    assert.equal(downloads.length, 1, page.nodes["babyz-storage-status"].textContent);
    assert.deepEqual(Object.keys(await unzip(downloads[0])).filter(member => member.startsWith("Babyz/Photos/")), photos);
  }
});

function build16BitBmp(width, height, seed = 1) {
  const stride = Math.ceil(width * 2 / 4) * 4;
  const out = new Uint8Array(54 + stride * height);
  const view = new DataView(out.buffer);
  out[0] = 0x42;
  out[1] = 0x4d;
  view.setUint32(2, out.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 16, true);
  view.setUint32(34, stride * height, true);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      view.setUint16(54 + y * stride + x * 2, x === 0 && y === 0 ? 0x7c1f : ((x + y * seed) * 0x0421) & 0x7fff, true);
    }
  }
  return out;
}

test("Back Up, Restore and Reset carry custom textures in Babyz's local-files database byte for byte", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const source = await browser();
  const sourceTextures = babyzTextureStore({indexedDB: source.indexedDB, keeper, load});
  // When empty, no local-files database or textures manifest entry is created.
  const empty = await exportBabyzBackup({storage: source.storage, photos: source.photos, textures: sourceTextures});
  assert.equal(empty.textures, undefined);
  assert.equal(JSON.parse(new TextDecoder().decode((await unzip(empty.file))["backup.json"])).textures, undefined);
  assert.deepEqual(source.names(), []);

  const eightBit = browserPictureGalleryBmp(4, 4, new Uint8Array(4 * 4 * 4).fill(180));
  const sixteenBit = build16BitBmp(6, 6, 3);
  await sourceTextures.putFiles([
    {name: "braid_tile.bmp", bytes: eightBit},
    {name: "curl_tile.bmp", bytes: sixteenBit},
  ], {time: 1_700_000_000});
  assert.ok(source.names().includes(BABYZ_LOCAL_FILES_DATABASE));

  const backed = await exportBabyzBackup({storage: source.storage, photos: source.photos, textures: sourceTextures});
  assert.equal(backed.textures, 2);
  const members = await unzip(backed.file);
  assert.deepEqual(members["Babyz/Textures/braid_tile.bmp"], eightBit);
  assert.deepEqual(members["Babyz/Textures/curl_tile.bmp"], sixteenBit);

  const target = await browser();
  const targetTextures = babyzTextureStore({indexedDB: target.indexedDB, keeper, load});
  const counts = await restoreBabyzBackup({
    file: backed.file,
    storage: target.storage,
    photos: target.photos,
    textures: targetTextures,
  });
  assert.equal(counts.textures, 2);
  const loaded = await targetTextures.loadMap();
  assert.deepEqual(loaded.get("BRAID_TILE"), eightBit);
  assert.deepEqual(loaded.get("CURL_TILE"), sixteenBit);

  // Reset deletes both Babyz databases while leaving another game's database intact.
  await (await target.gallery()).save(RED);
  (await nativePhotos.openBrowserNativePhotoStorage({name: ODDBALLZ_GALLERY_DATABASE, indexedDB: target.indexedDB, keeper})).close();
  assert.deepEqual(target.names().sort(), [
    BABYZ_GALLERY_DATABASE,
    BABYZ_LOCAL_FILES_DATABASE,
    ODDBALLZ_GALLERY_DATABASE,
  ].sort());
  await resetBabyzStorage(target.storage, {indexedDB: target.indexedDB});
  assert.deepEqual(target.names(), [ODDBALLZ_GALLERY_DATABASE]);
  assert.equal((await targetTextures.loadMap()).size, 0);
});
