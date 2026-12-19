// What a prepared Babyz page keeps in this browser (web/babyz/storage.mjs, storage-page.mjs) and the care fields it
// changes (care-fields.mjs), on authored saves (kept-baby-fixture.mjs) and a document model of the page's controls.
// The page in Chromium is tests/babyz/check_browser_authored_nursery.py --storage-only (babyz/storage.md).
import assert from "node:assert/strict";
import test from "node:test";
import {editCareFields, readCareFields} from "../../web/babyz/care-fields.mjs";
import {readBabySave, readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {bindBabyzStorage, restedIllness} from "../../web/babyz/storage-page.mjs";
import {babyRecord, babyzBabyKey, babyzClothesKey, babyzDiaperKey, babyzEntries, babyzFavoriteFoodKey, babyzFavoriteToyKey,
  babyzIllnessKey,
  babyzRoomStateKey, decodeBabySave, encodeBabySave, keepBaby, keptBabies, readKeptBaby, resetBabyzStorage}
  from "../../web/babyz/storage.mjs";
import {CARE_OFFSETS, authoredBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

const changedOffsets = (a, b) => [...a.keys()].filter(index => a[index] !== b[index]);
const range = (start, length) => Array.from({length}, (_, index) => start + index);

test("the care fields are read where the game writes them, in one or two portrait saves", () => {
  for (const portraits of [1, 2]) {
    const save = authoredBaby({lastMeal: 1_200_000_000, saved: 1_300_000_000, portraits});
    assert.deepEqual(readCareFields(save), {energy: 99, fullness: 47, fatness: 50, age: 12,
      brains: [99, 47, 50, 3, 4, 5, 6, 7, 12], lastMealTime: 1_200_000_000, savedTime: 1_300_000_000});
  }
});

test("a care-field copy changes only those fields and both checksums", () => {
  const save = authoredBaby();
  const copy = editCareFields(save, {energy: 98, fullness: 51, fatness: 53, lastMealTime: 1_234_567_890, savedTime: 1_234_567_891});
  assert.deepEqual(readCareFields(copy).brains, [98, 51, 53, 3, 4, 5, 6, 7, 12]);
  assert.equal(readCareFields(copy).lastMealTime, 1_234_567_890);
  assert.equal(readCareFields(copy).savedTime, 1_234_567_891);
  assert.deepEqual(readBabySaveParts(copy), readBabySaveParts(save));
  const allowed = new Set([...range(0x31c, 4), ...range(CARE_OFFSETS.lastMeal, 4), ...range(CARE_OFFSETS.saved, 4),
    ...range(CARE_OFFSETS.brains, 12)]);
  assert.deepEqual(changedOffsets(copy, save).filter(index => !allowed.has(index)), []);
  assert.equal(copy.length, save.length);
  // Fields left out keep their bytes, and a copy without changes is the save itself.
  const again = editCareFields(copy, {fullness: 0, fatness: undefined});
  assert.deepEqual(readCareFields(again).brains.slice(0, 3), [98, 0, 53]);
  assert.deepEqual(editCareFields(save, {}), save);
  assert.equal(readCareFields(save).fullness, 47);
});

// The illness's values (babyz/illness.md): the sickness, the medicine, the illness and the chicken pox's level.
test("a care-field copy writes brain values 3 to 6 by the illness's names and keeps them from 0 to 100", () => {
  const copy = editCareFields(authoredBaby(), {sickness: 40, medicine: 25, illness: 30, chickenPox: 51});
  assert.deepEqual(readCareFields(copy).brains, [99, 47, 50, 40, 25, 30, 51, 7, 12]);
  for (const changes of [{sickness: 101}, {medicine: -1}, {illness: 0.5}, {chickenPox: "50"}, {neglect: 1}]) {
    assert.throws(() => editCareFields(copy, changes), Error, JSON.stringify(changes));
  }
});

test("a care-field copy refuses values the game does not keep and saves it cannot read", () => {
  const save = authoredBaby();
  for (const changes of [{fullness: -1}, {fatness: 101}, {energy: 1.5}, {fullness: true}, {fatness: "60"},
    {lastMealTime: -1}, {lastMealTime: 2 ** 31}, {age: 13}, {savedTime: -1}, {savedTime: 2 ** 31}]) {
    assert.throws(() => editCareFields(save, changes), Error, JSON.stringify(changes));
  }
  // The version, the body checksum word, a brain value and the portrait's size field.
  for (const offset of [0x318, 0x31e, CARE_OFFSETS.brains + 4, save.length - 7]) {
    const damaged = Uint8Array.from(save);
    damaged[offset] ^= 1;
    assert.throws(() => readCareFields(damaged), Error, offset.toString(16));
    assert.throws(() => editCareFields(damaged, {fullness: 60}), Error, offset.toString(16));
  }
  // A body the reader frames that ends one byte before the last brain value does.
  const short = authoredBaby({bodyEnd: CARE_OFFSETS.brains + 35});
  assert.equal(readBabySaveParts(short).bodyEnd, CARE_OFFSETS.brains + 35);
  assert.throws(() => readCareFields(short), /brain values/);
  assert.throws(() => editCareFields(short, {fullness: 60}), /brain values/);
});

test("a kept baby is its whole save and its room, under its page's name and among Babyz names only", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage([["petz-port.language", "en"], ["oddballz.sound-output", "{}"], ["babyz.other", "x"],
    ["babyz:Nursery:window:NURSERY_L_WIND", "1"]]);
  assert.equal(readKeptBaby(storage, id), null);
  keepBaby(storage, id, {room: "Nursery", save});
  const kept = readKeptBaby(storage, id);
  assert.equal(kept.room, "Nursery");
  assert.deepEqual(kept.save, save);
  assert.deepEqual(decodeBabySave(encodeBabySave(save)), save);
  assert.deepEqual(JSON.parse(storage.getItem(babyzBabyKey(id))), {version: 1, room: "Nursery", save: encodeBabySave(save)});
  assert.throws(() => keepBaby(storage, id, {room: "Garage", save}), /rooms of the house/);
  keepBaby(storage, id, {room: "Family Room", save});
  assert.equal(readKeptBaby(storage, id).room, "Family Room");
  assert.throws(() => keepBaby(storage, id, {room: "Kitchen", save: save.subarray(1)}), /Invalid Babyz/);
  assert.throws(() => babyzBabyKey("ABC"), /SHA-256/);
  for (const value of ["not json", JSON.stringify({version: 2, room: "Nursery", save: encodeBabySave(save)}),
    JSON.stringify({version: 1, room: "Nursery", save: "%%%"}), JSON.stringify({version: 1, room: "Nursery", save: encodeBabySave(save), extra: 1}),
    JSON.stringify({version: 1, room: "Nursery", save: encodeBabySave(save.subarray(0, 100))})]) {
    storage.setItem(babyzBabyKey(id), value);
    assert.throws(() => readKeptBaby(storage, id), Error, value.slice(0, 40));
  }
  keepBaby(storage, id, {room: "Kitchen", save});
  storage.setItem("babyz:baby:not-an-id", "x");
  const {babies, unreadable} = keptBabies(storage);
  assert.deepEqual(babies.map(baby => [baby.id, baby.room, baby.save]), [[id, "Kitchen", save]]);
  assert.equal(unreadable, 1);
  assert.deepEqual(babyzEntries(storage).map(([key]) => key),
    ["babyz:Nursery:window:NURSERY_L_WIND", babyzBabyKey(id), "babyz:baby:not-an-id"].sort());
  // Babyz's reset removes its own names; another game's and a look-alike stay.
  assert.equal(await resetBabyzStorage(storage), 3);
  assert.deepEqual([...storage.values.keys()], ["petz-port.language", "oddballz.sound-output", "babyz.other"]);
});

// The page's storage controls as the preparer writes them (tools/babyz/nursery_browser.py storage_panel).
function roomPage(room, save, id) {
  const listeners = {}, on = node => Object.assign(node, {addEventListener: (type, handler) => { node[type] = handler; }});
  const nodes = {
    "babyz-storage": {dataset: {room}},
    "babyz-storage-status": {textContent: ""},
    "babyz-back-up": on({disabled: true}),
    "babyz-restore": on({disabled: true}),
    "babyz-restore-file": on({files: [], value: "", clicks: 0, click() { this.clicks++; }}),
  };
  if (save) {
    nodes["babyz-saved-baby"] = {textContent: JSON.stringify({id, save: encodeBabySave(save)})};
    nodes["babyz-download-baby"] = on({disabled: true});
  }
  const doc = {getElementById: name => nodes[name] ?? null,
    addEventListener: (type, handler) => { listeners[type] = handler; }};
  return {doc, nodes, status: () => nodes["babyz-storage-status"].textContent,
    feed: detail => listeners["babyz-care-fields"]({detail}),
    travel: room => listeners["babyz-room-enter"]({detail: {room}}),
    diaper: status => listeners["babyz-diaper"]({detail: {status}}),
    favorite: concept => listeners["babyz-favorite-food"]({detail: {concept}}),
    toy: (concept, time) => listeners["babyz-favorite-toy"]({detail: {concept, time}}),
    clothes: detail => listeners["babyz-clothes"]({detail}),
    illness: detail => listeners["babyz-illness"]({detail})};
}

function bound(page, storage, options = {}) {
  bindBabyzStorage(page.doc, {getStorage: () => storage, getSession: () => options.session ?? memoryStorage(),
    now: () => 1_000_000_000, ...options});
  return page;
}

function adoptionPage(id) {
  const page = roomPage("Nursery");
  const name = readBabySaveParts(authoredBaby()).name;
  Object.assign(page.nodes["babyz-storage"].dataset, {adoptionId: id, adoptionName: name, initialFatness: "25"});
  page.nodes["baby-energy"] = {dataset: {}};
  page.nodes["baby-care"] = {dataset: {}};
  page.nodes["baby-live"] = {dataset: {}};
  page.nodes["held-audio"] = {dataset: {}};
  return page;
}

test("a code adoption keeps care, clothes, diaper and illness without a native save or a second baby's data", async () => {
  const storage = memoryStorage(), id = await sha256(authoredBaby());
  const page = bound(adoptionPage(id), storage);
  assert.match(page.status(), /is kept in this browser/);
  assert.equal(page.nodes["baby-care"].dataset.fatness, "25");
  page.feed({fullness: 76, energy: 35, fatness: 27, lastMealTime: 100, medicine: 7});
  page.travel("Kitchen");
  assert.equal(JSON.parse(storage.getItem("babyz:adoption:" + id)).room, "Kitchen");
  page.diaper(1);
  page.illness({sick: true, spots: null});
  const clothes = {worn: [], dropped: []};
  page.clothes(clothes);
  const next = bound(adoptionPage(id), storage);
  assert.deepEqual(next.nodes["baby-care"].dataset, {fullness: "76", fatness: "27", lastMealTime: "100"});
  assert.equal(next.nodes["baby-energy"].dataset.energy, "35");
  assert.equal(next.nodes["baby-energy"].dataset.brain4, "7");
  assert.equal(next.nodes["baby-energy"].dataset.sick, "1");
  assert.equal(next.nodes["held-audio"].dataset.diaperStatus, "1");
  assert.deepEqual(JSON.parse(next.nodes["baby-live"].dataset.clothes), clothes);
  const other = bound(adoptionPage("0".repeat(64)), storage);
  assert.equal(other.nodes["baby-care"].dataset.fullness, "50");
  assert.equal(other.nodes["baby-live"].dataset.clothes, undefined);
  assert.deepEqual(keptBabies(storage), {babies: [], unreadable: 0});
});

test("adoption backups restore the prepared baby's progress and reject damaged care before changing any room", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const id = await sha256(authoredBaby()), storage = memoryStorage(), restored = memoryStorage();
  const page = bound(adoptionPage(id), storage);
  page.feed({fullness: 78, energy: 40});
  page.favorite(108);
  page.toy(90, 1_000_000_000);
  const key = "babyz:adoption:" + id;
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  const next = bound(adoptionPage(id), restored);
  assert.equal(next.nodes["baby-care"].dataset.fullness, "78");
  assert.equal(next.nodes["babyz-storage"].dataset.favoriteFood, "108");
  assert.equal(next.nodes["babyz-storage"].dataset.favoriteToy, "90");
  assert.equal(next.nodes["babyz-storage"].dataset.favoriteToyTime, "1000000000");
  const resting = bound(adoptionPage(id), restored, {now: () => 1_000_010_801, random: () => 30000});
  assert.equal(resting.nodes["baby-energy"].dataset.energy, "100");
  const malformed = JSON.parse(storage.getItem(key));
  malformed.care.fullness = 150;
  storage.setItem(key, JSON.stringify(malformed));
  const before = babyzEntries(restored);
  await assert.rejects(async () => {
    const damaged = await exportBabyzBackup({storage});
    await restoreBabyzBackup({file: damaged.file, storage: restored});
  }, /fullness|adoption/);
  assert.deepEqual(babyzEntries(restored), before);
});

test("an older backup of the rooms leaves an unlisted adoption and its belongings alone", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const storage = memoryStorage([["babyz:area", "Nursery"]]);
  const {file} = await exportBabyzBackup({storage});
  const id = await sha256(authoredBaby());
  const page = bound(adoptionPage(id), storage);
  page.feed({fullness: 78});
  page.favorite(116);
  page.toy(-1, 1_000_000_000);
  page.diaper(1);
  page.illness({sick: true, spots: null});
  page.clothes({worn: [], dropped: []});
  const before = babyzEntries(storage);
  storage.setItem("babyz:area", "Kitchen");
  await restoreBabyzBackup({file, storage});
  assert.deepEqual(babyzEntries(storage), before);
});

test("a stale adoption cannot overwrite a newer meal, and a damaged record stays untouched", async () => {
  const id = await sha256(authoredBaby()), storage = memoryStorage();
  const first = bound(adoptionPage(id), storage), other = bound(adoptionPage(id), storage);
  first.feed({fullness: 75});
  other.feed({fullness: 12});
  assert.match(other.status(), /Another tab/);
  assert.doesNotMatch(other.status(), /Download/);
  assert.equal(bound(adoptionPage(id), storage).nodes["baby-care"].dataset.fullness, "75");
  const key = "babyz:adoption:" + id;
  storage.setItem(key, "bad");
  const broken = bound(adoptionPage(id), storage);
  assert.match(broken.status(), /cannot be read/);
  broken.diaper(1);
  broken.feed({energy: 25});
  assert.equal(storage.getItem(key), "bad");
  assert.equal(storage.getItem(babyzDiaperKey(id)), null);
});

test("a load restores energy strictly after three hours from the last care or room save", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage();
  let time = readCareFields(save).savedTime + 10;
  const open = room => {
    const page = roomPage(room, save, id);
    page.nodes["baby-energy"] = {dataset: {}};
    return bound(page, storage, {now: () => time});
  };
  const keptFields = () => readCareFields(readKeptBaby(storage, id).save);
  const page = open("Kitchen");
  assert.equal(keptFields().savedTime, time);
  time += 5;
  page.feed({energy: 38, fullness: 52, lastMealTime: time});
  assert.equal(keptFields().savedTime, time);
  time += 7;
  page.travel("Nursery");
  const before = keptFields();
  assert.equal(before.savedTime, time);
  time += 180 * 60;
  assert.equal(open("Nursery").nodes["baby-energy"].dataset.energy, "38");
  assert.deepEqual(keptFields(), before);
  time++;
  assert.equal(open("Nursery").nodes["baby-energy"].dataset.energy, "100");
  // The same load wears the medicine off, makes the authored baby well, as it has not caught the illness, with
  // fullness 50, and takes the chicken pox's level 6 to 50 (restedIllness), all without a draw.
  assert.deepEqual(keptFields(), {...before, energy: 100, fullness: 50, brains: [100, 50, 50, 3, 0, 0, 50, 7, 12],
    savedTime: time});
});

// The Kitchen's care line (meals.mjs) starts from the kept baby, so that a meal after a reload adds to the last one.
test("a reload puts the kept baby's care fields on the Kitchen's care line", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage();
  bound(roomPage("Kitchen", save, id), storage).feed({fullness: 72, fatness: 55, lastMealTime: 1_200_000_100});
  const page = roomPage("Kitchen", save, id);
  page.nodes["baby-care"] = {dataset: {fullness: "50", fatness: "50", lastMealTime: "0"}, textContent: ""};
  bound(page, storage);
  assert.deepEqual({...page.nodes["baby-care"].dataset}, {fullness: "72", fatness: "55", lastMealTime: "1200000100"});
  assert.equal(page.nodes["baby-care"].textContent, "Fullness: 72");
  assert.equal(page.nodes["babyz-storage"].dataset.energy, "99");
});

test("a room without visible care lines reads the saved care fields and downloads the played baby after reload", async () => {
  const save = authoredBaby({portraits: 2}), id = await sha256(save);
  const storage = memoryStorage(), downloads = [];
  const open = () => bound(roomPage("Playroom", save, id), storage, {download: file => downloads.push(file)});
  const page = open();
  assert.deepEqual(page.nodes["babyz-storage"].dataset, {room: "Playroom", fullness: "47", fatness: "50", energy: "99",
    brain3: "3", brain4: "4", brain5: "5", brain6: "6"});
  page.feed({energy: 98, fullness: 46});
  page.feed({fullness: 50, fatness: 51, lastMealTime: 1_000_000_000});
  const reload = open();
  assert.deepEqual(reload.nodes["babyz-storage"].dataset, {room: "Playroom", fullness: "50", fatness: "51", energy: "98",
    brain3: "3", brain4: "4", brain5: "5", brain6: "6"});
  const before = [...storage.values];
  assert.equal(reload.nodes["babyz-download-baby"].disabled, false);
  reload.nodes["babyz-download-baby"].click();
  const [file] = downloads;
  assert.equal(file.name, `Babyz-${readBabySave(save)}.baby`);
  assert.equal(file.type, "application/octet-stream");
  const bytes = new Uint8Array(await file.arrayBuffer());
  assert.deepEqual(bytes, readKeptBaby(storage, id).save);
  assert.deepEqual(bytes, editCareFields(save, {energy: 98, fullness: 50, fatness: 51, lastMealTime: 1_000_000_000}));
  assert.deepEqual([...storage.values], before);
});

test("a stale room preserves the newer baby's meal and side records but can download its own changes", async () => {
  const save = authoredBaby(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const first = bound(roomPage("Kitchen", save, id), storage, {download: file => downloads.push(file)});
  const second = bound(roomPage("Kitchen", save, id), storage);
  first.feed({fullness: 72});
  second.feed({energy: 85});
  assert.match(second.status(), /another tab/i);
  const fed = [...storage.values];
  second.travel("Nursery");
  second.diaper(1);
  second.clothes({worn: []});
  second.illness({sick: true, spots: null});
  assert.deepEqual([...storage.values], fed);
  const reopened = bound(roomPage("Kitchen", save, id), storage);
  assert.equal(reopened.nodes["babyz-storage"].dataset.fullness, "72");
  reopened.feed({fatness: 60});
  first.feed({energy: 62});
  first.nodes["babyz-download-baby"].click();
  const local = readCareFields(new Uint8Array(await downloads[0].arrayBuffer()));
  assert.deepEqual([local.energy, local.fatness], [62, 50]);
  const kept = readCareFields(readKeptBaby(storage, id).save);
  assert.deepEqual([kept.fullness, kept.fatness, kept.energy], [72, 60, 99]);
});

test("a stale page cannot recreate a removed baby or overwrite a change to its care or wardrobe", async () => {
  const save = authoredBaby(), id = await sha256(save);
  for (const change of [
    (page, storage) => storage.removeItem(babyzBabyKey(id)),
    page => page.diaper(1),
    page => page.favorite(112),
    page => page.toy(107, 1_000_000_000),
    page => page.clothes({worn: ["Shirt"]}),
    page => page.illness({sick: true, spots: null}),
  ]) {
    const storage = memoryStorage();
    const open = () => bound(roomPage("Nursery", save, id), storage);
    const older = open(), newer = open();
    change(newer, storage);
    const after = [...storage.values];
    older.diaper(0);
    older.feed({energy: 40});
    assert.match(older.status(), /another tab/i);
    assert.deepEqual([...storage.values], after);
  }
});

test("a failed browser write still leaves the latest care fields available for download", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage(), downloads = [];
  const page = bound(roomPage("Kitchen", save, id), storage, {download: file => downloads.push(file)});
  storage.setItem = () => { throw new Error("Storage is full"); };
  page.feed({fullness: 51});
  assert.match(page.status(), /Storage is full/);
  page.nodes["babyz-download-baby"].click();
  assert.deepEqual(new Uint8Array(await downloads[0].arrayBuffer()), editCareFields(save, {fullness: 51}));
  assert.deepEqual(readKeptBaby(storage, id).save, save);
});

test("a favorite food overrides or clears the prepared choice without editing a saved baby", async () => {
  const save = authoredBaby(), id = await sha256(save), key = babyzFavoriteFoodKey(id);
  const storage = memoryStorage();
  const open = () => {
    const page = roomPage("Kitchen", save, id);
    page.nodes["babyz-storage"].dataset.favoriteFood = "111";
    return bound(page, storage);
  };
  assert.equal(open().nodes["babyz-storage"].dataset.favoriteFood, "111");
  assert.equal(storage.getItem(key), null);
  const page = open();
  page.favorite(116);
  for (const invalid of [107, 117, 111.5, "109", null]) page.favorite(invalid);
  assert.equal(storage.getItem(key), "116");
  assert.equal(babyzRoomStateKey(key), true);
  assert.equal(open().nodes["babyz-storage"].dataset.favoriteFood, "116");
  assert.equal(bound(adoptionPage("0".repeat(64)), storage).nodes["babyz-storage"].dataset.favoriteFood, undefined);
  open().favorite(-1);
  bound(roomPage("Nursery"), storage).favorite(108);
  assert.equal(open().nodes["babyz-storage"].dataset.favoriteFood, "-1");
  assert.deepEqual(readKeptBaby(storage, id).save, save);
  storage.setItem(key, "110x");
  assert.equal(open().nodes["babyz-storage"].dataset.favoriteFood, "111");
});

test("a toy preference keeps its own time even when no toy is chosen", async () => {
  const save = authoredBaby(), id = await sha256(save), key = babyzFavoriteToyKey(id);
  const storage = memoryStorage();
  const open = () => {
    const page = roomPage("Nursery", save, id);
    Object.assign(page.nodes["babyz-storage"].dataset, {favoriteToy: "88", favoriteToyTime: "200"});
    return bound(page, storage);
  };
  const page = open();
  page.toy(107, 300);
  for (const invalid of [[108, 400], [87, 400], [89.5, 400], [88, -1], [88, "400"]]) page.toy(...invalid);
  assert.deepEqual(JSON.parse(storage.getItem(key)), {concept: 107, time: 300});
  page.toy(-1, 500);
  assert.equal(open().nodes["babyz-storage"].dataset.favoriteToy, "-1");
  assert.equal(open().nodes["babyz-storage"].dataset.favoriteToyTime, "500");
  assert.deepEqual(readKeptBaby(storage, id).save, save);
  for (const broken of ["{", '{"concept":108,"time":300}']) {
    storage.setItem(key, broken);
    assert.equal(open().nodes["babyz-storage"].dataset.favoriteToy, "88");
    assert.equal(open().nodes["babyz-storage"].dataset.favoriteToyTime, "200");
  }
});

// The poop's dirty diaper (entry-playback.mjs, babyz/autonomous-play.md#poop-on-the-pages) is kept for the baby, and
// the next load puts it where the movement sounds and the poop read it.
test("a dirty diaper is kept for the baby and starts the next load's diaper status", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage();
  const open = (room, own = save) => {
    const page = roomPage(room, own, id);
    page.nodes["held-audio"] = {dataset: {diaperStatus: "0"}};
    return bound(page, storage);
  };
  // Before any event the page keeps the status it was prepared with.
  assert.equal(open("Nursery").nodes["held-audio"].dataset.diaperStatus, "0");
  assert.equal(storage.getItem(babyzDiaperKey(id)), null);
  open("Nursery").diaper(1);
  assert.equal(storage.getItem(babyzDiaperKey(id)), "1");
  const kitchen = open("Kitchen");
  assert.equal(kitchen.nodes["held-audio"].dataset.diaperStatus, "1");
  kitchen.diaper(0);
  assert.equal(storage.getItem(babyzDiaperKey(id)), "0");
  assert.equal(open("Kitchen").nodes["held-audio"].dataset.diaperStatus, "0");
  // A page without a baby of its own keeps nothing, and the name is one of the rooms' states, which a backup carries.
  open("Kitchen", null).diaper(1);
  assert.equal(storage.getItem(babyzDiaperKey(id)), "0");
  assert.equal(babyzRoomStateKey(babyzDiaperKey(id)), true);
});

// What the baby wears (clothing.mjs) is kept too, and the next load puts it where live-models.mjs reads it.
test("the baby's clothes are kept and start the next load's", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage(), worn = {worn: ["Shirt"], diaper: "White Diaper", socks: ""};
  const open = (own = save) => {
    const page = roomPage("Clothes Closet", own, id);
    page.nodes["baby-live"] = {dataset: {}};
    return bound(page, storage);
  };
  const first = open();
  assert.deepEqual(first.nodes["baby-live"].dataset, {});
  first.clothes(worn);
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), worn);
  assert.deepEqual(JSON.parse(open().nodes["baby-live"].dataset.clothes), worn);
  open(null).clothes({...worn, worn: []});
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), worn);
  assert.equal(babyzRoomStateKey(babyzClothesKey(id)), true);
  storage.setItem(babyzClothesKey(id), "{");
  assert.deepEqual(open().nodes["baby-live"].dataset, {});
});

// The illness (entry-playback.mjs, babyz/illness.md#on-the-pages) is kept beside the save, and the next load puts it
// on the line of the brain values.
test("the baby's illness is kept and starts the next load's", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage(), spots = "01000000000000100";
  const open = (own = save) => {
    const page = roomPage("Nursery", own, id);
    page.nodes["baby-energy"] = {dataset: {}};
    return bound(page, storage);
  };
  const first = open();
  assert.deepEqual(first.nodes["baby-energy"].dataset, {energy: "99", brain3: "3", brain4: "4", brain5: "5",
    brain6: "6"});
  first.illness({sick: true, spots});
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), {sick: true, spots});
  assert.deepEqual(open().nodes["baby-energy"].dataset, {energy: "99", brain3: "3", brain4: "4", brain5: "5",
    brain6: "6", sick: "1", spots});
  // A baby whose spots are not set up yet keeps none. A record the page would not send, and the event of a page
  // without a baby of its own, change nothing.
  first.illness({sick: false, spots: null});
  assert.deepEqual(open().nodes["baby-energy"].dataset, {energy: "99", brain3: "3", brain4: "4", brain5: "5",
    brain6: "6", sick: "0"});
  for (const detail of [{sick: 1, spots: null}, {sick: true, spots: "0101"}, {sick: true}, null]) first.illness(detail);
  open(null).illness({sick: true, spots});
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), {sick: false, spots: null});
  assert.equal(babyzRoomStateKey(babyzIllnessKey(id)), true);
  storage.setItem(babyzIllnessKey(id), "{");
  assert.equal(open().nodes["baby-energy"].dataset.sick, undefined);
});

// rand() words for restedIllness: 0 passes every percentChance and 396, whose (396 >> 2) % 100 is 99, fails all.
const draws = words => () => {
  assert.ok(words.length, "a draw more than the test gives");
  return words.shift();
};

test("a load after three hours away makes a hungry or dirty baby ill at 25 percent and any well baby at 1", () => {
  const well = {fullness: 47, brains: [99, 47, 50, 3, 4, 0, 0, 7, 12]}, healthy = {sick: false, spots: null};
  const hungry = {...well, fullness: 9};
  // The hunger's draw passes and the draw at 1 percent does not: the baby has caught the illness.
  let words = [0, 396];
  assert.deepEqual(restedIllness(hungry, healthy, false, draws(words)),
    {changes: {medicine: 0, illness: 1}, illness: {sick: true, spots: null}});
  assert.deepEqual(words, []);
  // A dirty diaper draws when the hunger's draw fails, and a fed baby with a clean diaper draws at 1 percent alone.
  words = [396, 0, 396];
  assert.equal(restedIllness(hungry, healthy, true, draws(words)).changes.illness, 1);
  assert.deepEqual(words, []);
  words = [0];
  assert.equal(restedIllness(well, healthy, false, draws(words)).illness.sick, true);
  words = [396];
  assert.deepEqual(restedIllness(well, healthy, false, draws(words)), {changes: {medicine: 0}, illness: healthy});
  assert.deepEqual(words, []);
});

test("a load after three hours away ends the illness, mostly, and moves the chicken pox on", () => {
  const ill = level => ({fullness: 20, brains: [99, 20, 50, 60, 25, level, 0, 7, 12]});
  // An ill baby that has not caught the illness is well again, and one that has gets over it at 95 percent. Either
  // gets fullness 50.
  assert.deepEqual(restedIllness(ill(60), {sick: false, spots: null}, false, draws([])).changes,
    {medicine: 0, illness: 0, fullness: 50});
  assert.deepEqual(restedIllness(ill(60), {sick: true, spots: null}, false, draws([0])),
    {changes: {medicine: 0, fullness: 50}, illness: {sick: false, spots: null}});
  assert.equal(restedIllness(ill(60), {sick: true, spots: null}, false, draws([396])).illness.sick, true);
  // The chicken pox starts at 1 percent on a baby whose spots are set up, goes up to 50, past 50 at 95 percent and on
  // to 100 at 75 percent, else by 25. The baby here is ill without having caught it, which draws nothing.
  const pox = (level, words, spots = "0".repeat(17)) =>
    restedIllness({fullness: 50, brains: [99, 50, 50, 0, 0, 1, level, 7, 12]}, {sick: false, spots}, false,
                  draws(words)).changes.chickenPox;
  assert.deepEqual([pox(0, [], null), pox(0, [0]), pox(0, [396]), pox(1, []), pox(49, []), pox(50, [0]),
                    pox(50, [396]), pox(51, [0]), pox(51, [396]), pox(90, [396]), pox(100, [396])],
                   [undefined, 1, undefined, 50, 50, 51, undefined, 100, 76, 100, 100]);
});

test("an original illness and its visible spots load until a newer browser record replaces both", async () => {
  const save = authoredBaby(), id = await sha256(save), storage = memoryStorage();
  const spots = "10000000000000001";
  const open = (store, initialSpots = spots) => {
    const page = roomPage("Nursery", save, id);
    Object.assign(page.nodes["babyz-storage"].dataset, {initialSick: "1", initialSpots});
    page.nodes["baby-energy"] = {dataset: {}};
    return bound(page, store);
  };
  const first = open(storage);
  for (const page of [first, open(null)]) {
    const values = page.nodes["baby-energy"].dataset;
    assert.deepEqual([values.sick, values.spots], ["1", spots]);
  }
  assert.equal(open(null, "101").nodes["baby-energy"].dataset.spots, undefined);
  first.illness({sick: false, spots: null});
  const next = open(storage).nodes["baby-energy"].dataset;
  assert.deepEqual([next.sick, next.spots], ["0", undefined]);
});

test("a long absence uses the original illness byte and counts even a fully hidden set of spots", async () => {
  const save = authoredBaby({brains: [99, 47, 50, 3, 4, 18, 0, 7, 12], saved: 1_000_000_000 - 180 * 60 - 1});
  const id = await sha256(save), storage = memoryStorage(), page = roomPage("Kitchen", save, id);
  const spots = "0".repeat(17), words = [0, 0];
  Object.assign(page.nodes["babyz-storage"].dataset, {initialSick: "1", initialSpots: spots});
  // The first draw clears the flag while the illness remains. The second starts chicken pox at level 1.
  bound(page, storage, {random: draws(words)});
  assert.deepEqual(words, []);
  assert.deepEqual(readCareFields(readKeptBaby(storage, id).save).brains, [100, 50, 50, 3, 0, 18, 1, 7, 12]);
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), {sick: false, spots});
});

test("the page keeps what a load after three hours away does to the illness", async () => {
  const save = authoredBaby({brains: [99, 47, 50, 3, 4, 0, 0, 7, 12], saved: 1_000_000_000 - 180 * 60 - 1});
  const id = await sha256(save), storage = memoryStorage([[babyzDiaperKey(id), "1"]]);
  // The dirty diaper's draw passes and the draw at 1 percent fails: the baby has caught the illness.
  const words = [0, 396];
  const page = roomPage("Nursery", save, id);
  page.nodes["baby-energy"] = {dataset: {}};
  bound(page, storage, {random: draws(words)});
  assert.deepEqual(words, []);
  assert.deepEqual(readCareFields(readKeptBaby(storage, id).save).brains, [100, 47, 50, 3, 0, 1, 0, 7, 12]);
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), {sick: true, spots: null});
  assert.deepEqual({...page.nodes["baby-energy"].dataset}, {energy: "100", brain3: "3", brain4: "0", brain5: "1",
    brain6: "0", sick: "1"});
});

test("the first visit keeps the prepared baby, a reload and the other room use the kept one", async () => {
  const save = authoredBaby(), id = await sha256(save), name = readBabySave(save);
  const storage = memoryStorage();
  const first = bound(roomPage("Nursery", save, id), storage);
  assert.equal(first.status(), `${name} is kept in this browser, in the Nursery.`);
  assert.deepEqual(readKeptBaby(storage, id), {room: "Nursery", save});
  assert.equal(first.nodes["babyz-back-up"].disabled, false);
  first.feed({fullness: 60, lastMealTime: 1_200_000_000});
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 60);
  first.feed({fullness: 101});
  assert.match(first.status(), /fullness must be a whole number/);
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 60);
  // A reload starts from the kept baby: a later meal keeps the earlier one's fullness and meal time.
  const reload = bound(roomPage("Nursery", save, id), storage);
  assert.equal(reload.status(), `${name} is kept in this browser, in the Nursery.`);
  reload.feed({fatness: 53});
  const fields = readCareFields(readKeptBaby(storage, id).save);
  assert.deepEqual([fields.fullness, fields.fatness, fields.lastMealTime], [60, 53, 1_200_000_000]);
  // The Kitchen page prepared with the same save has the same baby, now in the Kitchen.
  const kitchen = bound(roomPage("Kitchen", save, id), storage);
  assert.equal(kitchen.status(), `${name} is kept in this browser, in the Kitchen.`);
  assert.equal(readKeptBaby(storage, id).room, "Kitchen");
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fatness, 53);
  // A page without a baby of its own keeps none and still backs up the rooms.
  const empty = bound(roomPage("Kitchen", null), storage);
  assert.equal(empty.status(), "");
  assert.equal(empty.nodes["babyz-back-up"].disabled, false);
});

test("a kept baby that cannot be read, or another baby, is left as it is", async () => {
  const save = authoredBaby(), id = await sha256(save);
  for (const value of ["not json", babyRecord({room: "Nursery", save: authoredBaby({role: "other"})}),
    babyRecord({room: "Nursery", save: authoredBaby({loadType: 3})})]) {
    const storage = memoryStorage([[babyzBabyKey(id), value]]);
    const page = bound(roomPage("Nursery", save, id), storage);
    assert.match(page.status(), /cannot be read, so the page shows the baby it was prepared with/);
    page.feed({fullness: 60});
    assert.deepEqual([...storage.values], [[babyzBabyKey(id), value]]);
  }
});

test("without storage the page keeps nothing and offers no Back Up or Restore", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const downloads = [];
  const page = bound(roomPage("Nursery", save, id), null, {getStorage: () => { throw new Error("denied"); },
    download: file => downloads.push(file)});
  assert.equal(page.status(), "This browser keeps nothing for this page: its storage is not available.");
  assert.equal(page.nodes["babyz-back-up"].disabled, true);
  assert.equal(page.nodes["babyz-restore"].disabled, true);
  assert.equal(page.nodes["babyz-download-baby"].disabled, false);
  page.feed({energy: 98});
  page.nodes["babyz-download-baby"].click();
  assert.deepEqual(new Uint8Array(await downloads[0].arrayBuffer()), editCareFields(save, {energy: 98}));
});

test("Restore reopens a downloaded baby in its prepared room without replacing other data", async () => {
  const save = authoredBaby({portraits: 2}), id = await sha256(save);
  const other = authoredBaby({role: "other"}), otherId = await sha256(other);
  const storage = memoryStorage([[babyzBabyKey(otherId), babyRecord({room: "Kitchen", save: other})],
    [babyzDiaperKey(id), "1"], ["babyz:Nursery:window:NURSERY_L_WIND", "1"], ["petz-port.language", "en"]]);
  const session = memoryStorage(), downloads = [];
  let reloads = 0, allow = false;
  const options = {session, download: file => downloads.push(file), reload: () => { reloads++; },
    confirm: message => { assert.ok(message.includes(readBabySave(save))); return allow; }};
  const page = bound(roomPage("Nursery", save, id), storage, options);
  page.feed({fullness: 79, fatness: 55, energy: 40, lastMealTime: 998_000_000, chickenPox: 25});
  page.nodes["babyz-download-baby"].click();
  const downloaded = new Uint8Array(await downloads[0].arrayBuffer());
  const before = [...storage.values];
  page.feed({fullness: 23});
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [downloads[0]];
  await chooser.change();
  assert.equal(reloads, 0);
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 23);
  assert.equal(page.nodes["babyz-restore"].disabled, false);
  allow = true;
  chooser.files = [downloads[0]];
  await chooser.change();
  assert.equal(reloads, 1);
  assert.deepEqual([...storage.values], before);
  page.feed({energy: 10});
  page.diaper(0);
  assert.deepEqual([...storage.values], before);
  const reloaded = bound(roomPage("Nursery", save, id), storage, options);
  assert.match(reloaded.status(), /Restored/);
  assert.deepEqual(readKeptBaby(storage, id).save, downloaded);
  assert.equal(reloaded.nodes["babyz-storage"].dataset.fullness, "79");
});

test("Restore refuses a different baby, altered appearance, damaged copy or invalid care before confirmation", async () => {
  const save = authoredBaby(), id = await sha256(save), storage = memoryStorage();
  const page = bound(roomPage("Nursery", save, id), storage,
    {confirm: () => assert.fail("must refuse before confirmation"), reload: () => assert.fail("must not reload")});
  const chooser = page.nodes["babyz-restore-file"];
  const unchanged = [...storage.values];
  const portrait = save.slice();
  portrait[portrait.length - 1] ^= 1;
  for (const [bytes, message] of [
    [authoredBaby({role: "other"}), /different baby/i],
    [authoredBaby({loadType: 3}), /different baby/i],
    [authoredBaby({brains: [99, 47, 50, 3, 4, 5, 6, 7, 13]}), /different baby/i],
    [portrait, /different baby/i],
    [save.slice(0, -1), /size|portrait/i],
    [authoredBaby({brains: [99, 101]}), /fullness/],
  ]) {
    chooser.files = [new File([bytes], "copy.BABY")];
    await chooser.change();
    assert.match(page.status(), message);
    assert.deepEqual([...storage.values], unchanged);
    assert.equal(page.nodes["babyz-restore"].disabled, false);
  }
});

test("Back Up downloads the backup, and Restore loads the page again with what it held", async () => {
  const save = authoredBaby(), id = await sha256(save), name = readBabySave(save);
  const storage = memoryStorage([["babyz:Nursery:window:NURSERY_R_WIND", "1"], ["petz-port.language", "en"]]);
  const session = memoryStorage(), downloads = [];
  let reloads = 0;
  const options = {session, download: file => downloads.push(file), reload: () => { reloads++; }};
  const page = bound(roomPage("Nursery", save, id), storage, options);
  page.feed({fullness: 60});
  const before = [...storage.values];
  await page.nodes["babyz-back-up"].click();
  assert.equal(page.status(), "The download has started. Keep the file outside this browser.");
  assert.equal(downloads.length, 1);
  assert.match(downloads[0].name, /^babyz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$/);
  assert.equal(page.nodes["babyz-back-up"].disabled, false);
  // A later meal and a closed window are replaced by the backup's.
  page.feed({fullness: 70});
  storage.setItem("babyz:Nursery:window:NURSERY_R_WIND", "0");
  page.nodes["babyz-restore"].click();
  assert.equal(page.nodes["babyz-restore-file"].clicks, 1);
  page.nodes["babyz-restore-file"].files = [downloads[0]];
  await page.nodes["babyz-restore-file"].change();
  assert.equal(reloads, 1);
  assert.deepEqual([...storage.values].sort(), before.sort());
  const restored = bound(roomPage("Nursery", save, id), storage, options);
  assert.equal(restored.status(), `Restored 1 baby and the rooms. ${name} is kept in this browser, in the Nursery.`);
  assert.equal(session.getItem("babyz:restore-notice"), null);
  // A file that is not a backup is refused in the status line; nothing is written and the page stays.
  restored.nodes["babyz-restore-file"].files = [new File([Uint8Array.of(1, 2, 3)], "notes.zip")];
  await restored.nodes["babyz-restore-file"].change();
  assert.match(restored.status(), /^Invalid file library backup: /);
  assert.equal(reloads, 1);
  assert.equal(restored.nodes["babyz-restore"].disabled, false);
  assert.deepEqual([...storage.values].sort(), before.sort());
});
