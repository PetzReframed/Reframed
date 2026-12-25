// The Baby Book's record and pages (web/babyz/book-plan.mjs): what a book keeps and refuses, what each File menu item
// does to the pages, which items and buttons a page allows, the lines the book shows, the photo a page shows, and the
// book's way through Back Up, Restore and the reset (babyz/photos-and-baby-book.md#the-baby-book-on-the-pages).
import assert from "node:assert/strict";
import test from "node:test";
import {BABYZ_BACKUP_LIMITS, exportBabyzBackup, restoreBabyzBackup} from "../../web/babyz/backup.mjs";
import {addPage, BOOK_PAGES, BOOK_WINDOW, bookKey, bookName, bookNames, bookText, bookTitle, CAPTION_LIMIT, changePhoto,
  COVER, deletePage, firstPage, fullBook, insertPage, keepBook, lastPage, loadBook, movePage, moveTargets, NEW_CAPTION,
  nextPage, pageLine, pagePhoto, pageState, photoPlace, previousPage, readBook, setCaption}
  from "../../web/babyz/book-plan.mjs";
import {readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {ADOPTION_PREFIX, babyzEntries, keepBaby, resetBabyzStorage} from "../../web/babyz/storage.mjs";
import {createBackupArchiveWriter} from "../../web/shared/browser-file-backup.js";
import {unzipSync} from "../../web/vendor/fflate.js";
import {authoredBaby, BABY_NAMES, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

const encoder = new TextEncoder();
// Gallery photos as the store lists them: a key and the SHA-256 of the file.
async function galleryPhoto(number) {
  return {key: `babyz${number}.jxl`, id: await sha256(Uint8Array.of(number, 1, 2))};
}
const own = ({key, id}) => ({key, id, own: true});
const chosen = ({key, id}) => ({key, id, own: false});
// The baby a book belongs to, built by the fixture, and its name.
async function household() {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage([["babyz:Nursery:window:NURSERY_L_WIND", "1"]]);
  keepBaby(storage, id, {room: "Nursery", save});
  return {storage, name: readBabySaveParts(save).name};
}
// Pages with captions 1, 2, … and no photo.
const pagesOf = count => Array.from({length: count}, (_, index) => ({photo: null, caption: String(index + 1)}));
const captions = pages => pages.map(page => page.caption);

test("a book is kept under its baby's name and read back exactly, and a damaged one is refused", async () => {
  const {storage, name} = await household(), photo = await galleryPhoto(3);
  assert.deepEqual(loadBook(storage, name), []);
  const pages = [{photo: own(photo), caption: "First bath\r\nShe splashed."}, {photo: null, caption: ""}];
  keepBook(storage, name, pages);
  assert.equal(bookName(bookKey(name)), name);
  assert.equal(bookName("babyz:baby:" + "0".repeat(64)), null);
  assert.equal(bookName("babyz:book:"), null);
  assert.deepEqual(JSON.parse(storage.getItem(bookKey(name))), {version: 1, pages});
  assert.deepEqual(loadBook(storage, name), pages);
  const long = "x".repeat(CAPTION_LIMIT);
  assert.deepEqual(readBook(bookText([{photo: null, caption: long}])), [{photo: null, caption: long}]);
  const refused = [
    "not json", "[]", JSON.stringify({version: 2, pages: []}), JSON.stringify({version: 1, pages: [], name}),
    JSON.stringify({version: 1, pages: pagesOf(BOOK_PAGES + 1)}),
    JSON.stringify({version: 1, pages: [{photo: null, caption: long + "x"}]}),
    JSON.stringify({version: 1, pages: [{photo: null}]}),
    JSON.stringify({version: 1, pages: [{photo: {...own(photo), id: photo.id.toUpperCase()}, caption: ""}]}),
    JSON.stringify({version: 1, pages: [{photo: {key: photo.key, id: photo.id}, caption: ""}]}),
    JSON.stringify({version: 1, pages: [{photo: photo.key, caption: ""}]}),
  ];
  for (const text of refused) assert.throws(() => readBook(text), {message: "This Baby Book cannot be read."}, text);
  storage.setItem(bookKey(name), "not json");
  assert.throws(() => loadBook(storage, name), {message: "This Baby Book cannot be read."});
  assert.throws(() => bookKey(""), {message: "A Baby Book is named after a baby."});
});

test("a missing filename follows its page through a caption edit, move and house ZIP until a photo is chosen",
  async () => {
    const {storage, name} = await household();
    const page = {caption: "Outside", photo: null, missing: "Garden.BMP"};
    const edited = setCaption([page, ...pagesOf(1)], 0, "A summer day");
    const moved = movePage(edited.pages, 0, 2);
    keepBook(storage, name, moved.pages);
    assert.equal(JSON.parse(storage.getItem(bookKey(name))).version, 2);
    const {file} = await exportBabyzBackup({storage}), restored = memoryStorage();
    await restoreBabyzBackup({file, storage: restored});
    const pages = loadBook(restored, name);
    assert.deepEqual(pages, [...pagesOf(1), {...page, caption: "A summer day"}]);
    const photo = chosen(await galleryPhoto(4));
    const fixed = changePhoto(pages, 1, photo);
    assert.deepEqual(JSON.parse(bookText(fixed.pages)), {version: 1,
      pages: [...pagesOf(1), {caption: "A summer day", photo}]});
    assert.equal(JSON.parse(bookText(deletePage(pages, 1).pages)).version, 1);
    for (const missing of [null, 4, "", ".bmp", "../Garden.bmp", "BabyPix\\Garden.bmp", "folder:Garden.bmp",
      "a".repeat(252) + ".bmp", "bad\tfile.bmp", "a\u202eb.bmp", "Garden.baby"]) {
      assert.throws(() => readBook(JSON.stringify({version: 2, pages: [{...page, missing}]})), /cannot be read/);
    }
    assert.throws(() => readBook(JSON.stringify({version: 1, pages: [page]})), /cannot be read/);
    assert.throws(() => bookText([{...page, photo}]), /cannot be read/);
  });

test("Choose Baby Book lists the babies and the other kept books, once each, in alphabetical order", async () => {
  const {storage, name} = await household();
  keepBook(storage, name.toUpperCase(), []);
  keepBook(storage, "a book of no baby", []);
  keepBook(storage, "the last book", []);
  assert.deepEqual(bookNames(storage, [name]), ["a book of no baby", name, "the last book"]);
  assert.deepEqual(bookNames(memoryStorage(), [name]), [name]);
});

test("Put in Babybook and Add Page to End add a page with the new caption and show it, and a full book takes none",
  async () => {
    const photo = own(await galleryPhoto(0)), {name} = await household();
    assert.deepEqual(addPage([], photo), {pages: [{photo, caption: NEW_CAPTION}], at: 0});
    assert.equal(NEW_CAPTION, "FILL THIS IN!");
    assert.deepEqual(addPage(pagesOf(2), photo).at, 2);
    assert.deepEqual(addPage(pagesOf(BOOK_PAGES), photo), {full: true});
    assert.equal(addPage(pagesOf(BOOK_PAGES - 1), photo).pages.length, BOOK_PAGES);
    assert.equal(fullBook(name), `${name}'s Baby Book already has a maximum of 100 pages in it. The photo was not ` +
      "added to the Baby Book. Please delete a page from the Baby Book before adding a photo to it.");
  });

test("a caption is kept to 4,095 characters on its own page", () => {
  const {pages, at} = setCaption(pagesOf(3), 1, "y".repeat(CAPTION_LIMIT + 10));
  assert.equal(at, 1);
  assert.deepEqual(pages.map(page => page.caption.length), [1, CAPTION_LIMIT, 1]);
  assert.deepEqual(captions(setCaption(pagesOf(2), 0, "").pages), ["", "2"]);
});

test("the pages turn from the cover to the last page and back", async () => {
  const {name} = await household();
  assert.equal(previousPage(3, 1), 0);
  assert.equal(previousPage(3, 0), COVER);
  assert.equal(previousPage(3, COVER), COVER);
  assert.equal(previousPage(0, COVER), COVER);
  assert.equal(nextPage(3, COVER), 0);
  assert.equal(nextPage(3, 2), 2);
  assert.equal(nextPage(0, COVER), COVER);
  // Goto First Page shows the cover, and Goto Last Page the last page.
  assert.equal(firstPage(3, 2), COVER);
  assert.equal(lastPage(3, COVER), 2);
  assert.equal(lastPage(0, COVER), COVER);
  assert.equal(pageLine(0, COVER), "< Empty Book >");
  assert.equal(pageLine(3, COVER), "Cover Page");
  assert.equal(pageLine(3, 1), "Pg 2/3");
  assert.equal(bookTitle(name), `Baby Book for ${name}`);
});

test("each page allows the menu items and buttons the original's states allow", () => {
  const on = state => [...Object.entries(state.menu).filter(([, value]) => value).map(([key]) => key),
    ...["previous", "next", "caption"].filter(key => state[key]).map(key => "button:" + key)].sort();
  const always = ["add", "close", "insert"];
  // No pages; one page at the cover and on it; the cover, the last and a middle page of three.
  assert.deepEqual(on(pageState(0, COVER)), always);
  assert.deepEqual(on(pageState(1, COVER)), [...always, "button:next", "last", "next"].sort());
  assert.deepEqual(on(pageState(1, 0)), [...always, "button:caption", "button:previous", "change", "delete", "export",
    "first", "previous"].sort());
  assert.deepEqual(on(pageState(3, COVER)), on(pageState(1, COVER)));
  assert.deepEqual(on(pageState(3, 2)), [...always, "button:caption", "button:previous", "change", "delete", "export",
    "first", "move", "previous"].sort());
  assert.deepEqual(on(pageState(3, 1)), [...always, "button:caption", "button:next", "button:previous", "change",
    "delete", "export", "first", "last", "move", "next", "previous"].sort());
  assert.deepEqual(on(pageState(3, 0)), on(pageState(3, 1)));
});

test("Insert Page, Delete this Page, Move Page and Change Photo change the pages and show the page they mean",
  async () => {
    const photo = chosen(await galleryPhoto(7));
    // Insert Page puts the page before the one shown and shows it, or first from the cover and stays there.
    let done = insertPage(pagesOf(3), 1, photo);
    assert.deepEqual([captions(done.pages), done.at], [["1", NEW_CAPTION, "2", "3"], 1]);
    done = insertPage(pagesOf(2), COVER, photo);
    assert.deepEqual([captions(done.pages), done.at], [[NEW_CAPTION, "1", "2"], COVER]);
    assert.deepEqual(insertPage(pagesOf(BOOK_PAGES), 0, photo), {full: true});
    // Delete this Page shows the page that took its place, the one before after the last, and the cover when none.
    done = deletePage(pagesOf(3), 1);
    assert.deepEqual([captions(done.pages), done.at], [["1", "3"], 1]);
    assert.equal(deletePage(pagesOf(3), 2).at, 1);
    assert.deepEqual(deletePage(pagesOf(1), 0), {pages: [], at: COVER});
    // Move Page lists before each page but the page and the next, and Last Page unless it is the last.
    assert.deepEqual(moveTargets(5, 0), [{label: "3", to: 2}, {label: "4", to: 3}, {label: "5", to: 4},
      {label: "Last Page", to: 5}]);
    assert.deepEqual(moveTargets(5, 4), [{label: "1", to: 0}, {label: "2", to: 1}, {label: "3", to: 2},
      {label: "4", to: 3}]);
    assert.deepEqual(moveTargets(2, 0), [{label: "Last Page", to: 2}]);
    done = movePage(pagesOf(5), 0, 2);
    assert.deepEqual([captions(done.pages), done.at], [["2", "1", "3", "4", "5"], 1]);
    done = movePage(pagesOf(5), 0, 5);
    assert.deepEqual([captions(done.pages), done.at], [["2", "3", "4", "5", "1"], 4]);
    done = movePage(pagesOf(5), 3, 1);
    assert.deepEqual([captions(done.pages), done.at], [["1", "4", "2", "3", "5"], 1]);
    assert.deepEqual(movePage(pagesOf(BOOK_PAGES), 0, 2), {full: true});
    // Change Photo keeps the caption.
    done = changePhoto(pagesOf(2), 1, photo);
    assert.deepEqual(done, {pages: [{photo: null, caption: "1"}, {photo, caption: "2"}], at: 1});
  });

test("a page shows its photo while the gallery keeps that file, and the missing-photo bitmap otherwise", async () => {
  const [kept, later] = [await galleryPhoto(1), await galleryPhoto(2)];
  const items = [{...kept, name: kept.key, room: "Nursery"}];
  assert.equal(pagePhoto({photo: own(kept), caption: ""}, items), items[0]);
  // A deleted photo, a later photo under the same name and a page without a photo show bitmap 205.
  assert.equal(pagePhoto({photo: own(kept), caption: ""}, []), null);
  assert.equal(pagePhoto({photo: own(kept), caption: ""}, [{...later, key: kept.key}]), null);
  assert.equal(pagePhoto({photo: null, caption: ""}, items), null);
  assert.equal(BOOK_WINDOW.missing, 205);
});

test("a photo takes its own size in the middle of its place when it fits, and is scaled to fit otherwise", () => {
  const [left, top, right, bottom] = BOOK_WINDOW.photo;
  const width = right - left, height = bottom - top;
  assert.deepEqual([width, height], [333, 207]);
  assert.deepEqual(photoPlace(157, 138, width, height), [88, 34, 157, 138]);
  assert.deepEqual(photoPlace(width, height, width, height), [0, 0, width, height]);
  // Wider: the routine's halves round toward zero, so the height is one more than the scaled one.
  assert.deepEqual(photoPlace(666, 300, width, height), [0, 28, 333, 151]);
  assert.deepEqual(photoPlace(100, 414, width, height), [141, 0, 51, 207]);
});

test("Back Up carries the books with the rooms as version 2, and Restore and the reset take them with the rooms",
  async () => {
    const {storage, name} = await household(), photo = own(await galleryPhoto(0));
    keepBook(storage, name, [{photo, caption: "Naptime"}]);
    const made = await exportBabyzBackup({storage});
    const members = unzipSync(new Uint8Array(await made.file.arrayBuffer()));
    const list = JSON.parse(new TextDecoder().decode(members["backup.json"]));
    const settings = JSON.parse(new TextDecoder().decode(members["Babyz/Settings/storage.json"]));
    assert.equal(list.version, 2);
    assert.deepEqual(Object.keys(list).sort(), ["babies", "format", "settings", "version"]);
    assert.deepEqual(settings.entries.find(([key]) => key === bookKey(name)),
      [bookKey(name), storage.getItem(bookKey(name))]);
    // Another browser with a book of its own gets the backup's books and rooms as one set.
    const target = memoryStorage();
    keepBook(target, "a book of no baby", []);
    await restoreBabyzBackup({file: made.file, storage: target});
    assert.deepEqual(babyzEntries(target), babyzEntries(storage));
    assert.deepEqual(loadBook(target, name), [{photo, caption: "Naptime"}]);
    // A version 1 backup of the rooms alone keeps the native baby and its book. Other books go with the rooms.
    keepBook(target, "a book of no baby", pagesOf(1));
    const writer = createBackupArchiveWriter();
    const rooms = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1,
      entries: [["babyz:Nursery:window:NURSERY_L_WIND", "0"]]}));
    writer.add("backup.json", {bytes: encoder.encode(JSON.stringify({format: "babyz-player-backup", version: 1,
      settings: {id: await sha256(rooms), size: rooms.length, keys: 1}}))});
    writer.add("Babyz/Settings/storage.json", {bytes: rooms});
    await restoreBabyzBackup({file: new File(writer.finish(), "old.zip"), storage: target});
    assert.deepEqual(loadBook(target, name), [{photo, caption: "Naptime"}]);
    assert.equal(target.getItem(bookKey("a book of no baby")), null);
    // The reset removes the books with every other Babyz name.
    await resetBabyzStorage(storage);
    assert.equal(storage.getItem(bookKey(name)), null);
  });

async function addAdoption(storage, role, name = BABY_NAMES[role]) {
  const id = await sha256(authoredBaby({role}));
  const care = {energy: 45, fullness: 68, fatness: 50, sickness: 0, medicine: 0, illness: 0, chickenPox: 0,
                savedTime: 123, lastMealTime: 100};
  storage.setItem(ADOPTION_PREFIX + id, JSON.stringify({version: 1, name, room: "Kitchen", care, house: true}));
}

test("an older ZIP replaces the included baby's book but keeps a later adoption's pages and photo references", async () => {
  const storage = memoryStorage();
  await addAdoption(storage, "kept");
  keepBook(storage, BABY_NAMES.kept, pagesOf(1));
  const {file} = await exportBabyzBackup({storage});
  keepBook(storage, BABY_NAMES.kept, pagesOf(3));
  await addAdoption(storage, "other");
  const name = BABY_NAMES.other.toUpperCase(), pages = [{photo: own(await galleryPhoto(1)), caption: "A first step"}];
  keepBook(storage, name, pages);
  await restoreBabyzBackup({file, storage});
  assert.deepEqual(loadBook(storage, BABY_NAMES.kept), pagesOf(1));
  assert.equal(storage.getItem(bookKey(name)), bookText(pages));
});

test("a retained Baby Book refuses conflicting pages, duplicate spellings or ambiguous owners before any write", async () => {
  const name = BABY_NAMES.other, upper = name.toUpperCase();
  for (const conflict of ["pages", "incoming spelling", "local spelling", "incoming baby", "local baby"]) {
    const source = memoryStorage([["babyz:Nursery:window:NURSERY_L_WIND", "0"]]), storage = memoryStorage();
    await addAdoption(storage, "other");
    keepBook(storage, name, pagesOf(1));
    if (conflict === "pages") keepBook(source, name, pagesOf(2));
    if (conflict === "incoming spelling") keepBook(source, upper, pagesOf(2));
    if (conflict === "local spelling") storage.setItem(bookKey(upper), bookText(pagesOf(2)));
    if (conflict === "incoming baby") await addAdoption(source, "kept", upper);
    if (conflict === "local baby") {
      const save = authoredBaby({role: "other"});
      keepBaby(storage, await sha256(save), {room: "Nursery", save});
    }
    const before = babyzEntries(storage), {file} = await exportBabyzBackup({storage: source});
    storage.setItem = storage.removeItem = () => assert.fail("A conflicting restore changed storage");
    await assert.rejects(restoreBabyzBackup({file, storage}), /Baby Book/, conflict);
    assert.deepEqual(babyzEntries(storage), before, conflict);
  }
});

test("Back Up carries two full books of the longest captions, and refuses books larger than Restore takes", async () => {
  const {storage} = await household();
  // A caption of characters of three bytes each in UTF-8.
  const full = Array(BOOK_PAGES).fill({photo: null, caption: "あ".repeat(CAPTION_LIMIT)});
  keepBook(storage, "first book", full);
  keepBook(storage, "second book", full);
  const made = await exportBabyzBackup({storage});
  const target = memoryStorage();
  await restoreBabyzBackup({file: made.file, storage: target});
  assert.deepEqual(loadBook(target, "second book"), full);
  // Enough such books that their kept text alone passes the bound.
  const size = encoder.encode(bookText(full)).length;
  for (let book = 2; book < Math.ceil(BABYZ_BACKUP_LIMITS.settingsBytes / size); book++) {
    keepBook(storage, `book ${book}`, full);
  }
  await assert.rejects(exportBabyzBackup({storage}),
    {message: "The rooms and Baby Books of this browser are more than a backup carries."});
});
