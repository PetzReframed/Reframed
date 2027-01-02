// What a prepared Babyz page keeps in this browser (web/babyz/storage.mjs, storage-page.mjs) and the care fields it
// changes (care-fields.mjs), on authored saves (kept-baby-fixture.mjs) and a document model of the page's controls.
// The page in Chromium is tests/babyz/check_browser_authored_nursery.py --storage-only (babyz/storage.md).
import assert from "node:assert/strict";
import test from "node:test";
import {checkBabyCopy, editCareFields, nativeWardrobe, readCareFields, readSavedCare, transferNewSpots, transferPlaymates}
  from "../../web/babyz/care-fields.mjs";
import {roomFile, roomRecord, toyModel} from "./room-placements-fixture.mjs";
import {adoptionLinez} from "../../web/babyz/adoption-cache.mjs";
import {savedBabyLayout, savedBabyRelations, savedToyMatrix} from "../../web/babyz/save-layout.mjs";
import {adoptionUuid, babySaveHeaderSum, readBabySave, readBabySaveParts, renameBabySave, replaceBabyPortrait, savedBabyCode}
  from "../../web/babyz/save-copy.mjs";
import {bookKey, keepBook, loadBook} from "../../web/babyz/book-plan.mjs";
import {createBabyState, createGoalManager, feedingTrait} from "../../web/babyz/entry-playback.mjs";
import {practiceWord, topicWord} from "../../web/babyz/speech.mjs";
import {bindBabyzStorage, restedIllness} from "../../web/babyz/storage-page.mjs";
import {HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, IMPORT_PREFIX, HOUSE_SAVE_BYTES, babyRecord, babyzBabyKey, babyzClothesKey, babyzDiaperKey, babyzEntries, babyzFavoriteFoodKey, babyzFavoriteToyKey,
  babyzDevelopmentKey, babyzFamiliarKey, babyzIllnessKey, babyzRelationsKey, babyzRoomStateKey, decodeBabySave, encodeBabySave, housePlaymates, keepBaby, keptBabies, readAdoption, readKeptBaby, resetBabyzStorage}
  from "../../web/babyz/storage.mjs";
import {BABY_NAMES, CARE_OFFSETS, SPOT_LISTS, authoredBaby, fullBaby, memoryStorage, portraitHouse, sha256} from "./kept-baby-fixture.mjs";

const changedOffsets = (a, b) => [...a.keys()].filter(index => a[index] !== b[index]);
const range = (start, length) => Array.from({length}, (_, index) => start + index);

const hidden = "0".repeat(17), visible = "1".repeat(17);
function illnessSave({sizes = range(2, 17).map(n => -n), numbers = range(5, 18), sick = 1,
                      toy = 91, toyTime = 1_000, food = 110, foodTime, visits = 9, age = 12, ...rest} = {}) {
  const lists = [sizes.length, ...sizes, numbers.length, ...numbers];
  const data = new Uint8Array(4 * lists.length + 33).fill(0x53);
  const view = new DataView(data.buffer);
  lists.forEach((value, i) => view.setInt32(i * 4, value, true));
  view.setInt32(data.length - 33, visits, true);
  data[data.length - 29] = sick;
  view.setInt32(data.length - 33 + 9, toy, true);
  view.setInt32(data.length - 33 + 13, toyTime, true);
  view.setInt32(data.length - 33 + 17, food, true);
  if (foodTime !== undefined) view.setInt32(data.length - 33 + 21, foodTime, true);
  return authoredBaby({illnessData: data, brains: [99, 47, 50, 3, 4, 5, 6, 7, age], ...rest});
}

test("a validated copy can change age and visits independently of the other brain values and spots", () => {
  for (const visits of [0, 10, 0x7fffffff]) {
    const save = illnessSave({portraits: 2}), copy = editCareFields(save, {}, SPOT_LISTS, {age: 13, visits});
    assert.deepEqual(copy, illnessSave({portraits: 2, age: 13, visits}));
    const read = checkBabyCopy(save, copy, SPOT_LISTS);
    assert.deepEqual([read.age, read.visits, read.illness], [13, visits, {sick: true, spots: hidden}]);
    assert.equal(readCareFields(copy).age, 13);
    assert.throws(() => checkBabyCopy(save, copy), /other edits/);
  }
  const original = illnessSave();
  for (const bad of [{age: -1}, {age: 101}, {visits: -1}, {visits: 2 ** 31}]) {
    assert.throws(() => editCareFields(original, {}, SPOT_LISTS, bad), /age|visit/);
    const invalid = illnessSave(bad);
    assert.throws(() => checkBabyCopy(original, invalid, SPOT_LISTS), /other edits/);
    const change = "age" in bad ? {age: 12} : {visits: 9};
    assert.deepEqual(editCareFields(invalid, {}, SPOT_LISTS, change), invalid);
  }
});

test("development copies only the six verified counters and stages in a complete body", () => {
  const start = {minutes: 4, days: 1, stages: [0, 0, 1, 1]}, next = {minutes: 5, days: 2, stages: [1, 1, 4, 4]};
  const save = illnessSave({portraits: 2, development: start});
  assert.deepEqual(readSavedCare(save, SPOT_LISTS).development, start);
  const copy = editCareFields(save, {}, SPOT_LISTS, {development: next});
  assert.deepEqual(copy, illnessSave({portraits: 2, development: next}));
  assert.deepEqual(changedOffsets(save, copy).filter(i => i >= 0x435),
                   [0x43f, 0x443, ...[25, 21, 17, 13].map(n => SPOT_LISTS - n)]);
  assert.deepEqual(checkBabyCopy(save, copy, SPOT_LISTS).development, next);
  assert.throws(() => checkBabyCopy(save, copy), /other edits/);
  for (const bad of [{minutes: -1}, {days: 2 ** 31}, {stages: [1, 2, 3, 10]}, {stages: [7, 4, 1]}]) {
    const development = {...start, ...bad};
    assert.throws(() => editCareFields(save, {}, SPOT_LISTS, {development}), /development/);
    if (development.stages.length < 4) continue;
    const invalid = illnessSave({portraits: 2, development});
    assert.equal(readSavedCare(invalid, SPOT_LISTS).development, null);
    assert.deepEqual(editCareFields(invalid, {}, SPOT_LISTS, {development: next}), invalid);
    assert.throws(() => checkBabyCopy(save, invalid, SPOT_LISTS), /other edits/);
  }
  const short = authoredBaby();
  assert.deepEqual(editCareFields(short, {}, undefined, {development: next}), short);
});

test("the saved food, toy and toy time change only their own three fields and the checksums", () => {
  const original = illnessSave({portraits: 2});
  for (const [food, toy, toyTime] of [[108, 88, 0], [116, 107, 0x7fffffff], [-1, -1, 1_200]]) {
    const choices = {favoriteFood: food, favoriteToy: {concept: toy, time: toyTime}};
    const copy = editCareFields(original, {}, SPOT_LISTS, choices);
    assert.deepEqual(copy, illnessSave({portraits: 2, food, toy, toyTime}));
    const saved = checkBabyCopy(original, copy, SPOT_LISTS);
    assert.equal(saved.favoriteFood, food);
    assert.deepEqual(saved.favoriteToy, choices.favoriteToy);
    assert.throws(() => checkBabyCopy(original, copy), /other edits/);
  }
  for (const invalid of [{food: 107}, {food: 117}, {toy: 87}, {toy: 108}, {toyTime: -1}]) {
    const copy = illnessSave({portraits: 2, ...invalid});
    assert.throws(() => checkBabyCopy(original, copy, SPOT_LISTS), /other edits/);
  }
  const unknown = illnessSave({food: 117, toyTime: -1});
  assert.deepEqual(editCareFields(unknown, {}, SPOT_LISTS, {favoriteFood: 110, favoriteToy: {concept: 90, time: 0}}),
                   unknown);
  assert.throws(() => editCareFields(original, {}, SPOT_LISTS, {favoriteFood: 107}), /food/);
  assert.throws(() => editCareFields(original, {}, SPOT_LISTS,
    {favoriteToy: {concept: 100, time: 0x80000000}}), /toy/);
});

test("the food draw time can change by itself without dating the toy or the next preference", () => {
  const original = illnessSave({foodTime: 4096});
  for (const [food, foodTime] of [[110, 5000], [116, 0], [-1, 0x7fffffff]]) {
    const copy = editCareFields(original, {}, SPOT_LISTS, {favoriteFood: food, favoriteFoodTime: foodTime});
    assert.deepEqual(copy, illnessSave({food, foodTime}));
    assert.equal(checkBabyCopy(original, copy, SPOT_LISTS).favoriteFoodTime, foodTime);
    assert.equal(checkBabyCopy(copy, original, SPOT_LISTS).favoriteFoodTime, 4096);
  }
  for (const time of [-1, 0x80000000, 0.5, "123"]) {
    assert.throws(() => editCareFields(original, {}, SPOT_LISTS, {favoriteFood: 110, favoriteFoodTime: time}), /food/);
  }
  const unknown = illnessSave({foodTime: -1});
  assert.throws(() => checkBabyCopy(original, unknown, SPOT_LISTS), /other edits/);
  assert.deepEqual(editCareFields(unknown, {}, SPOT_LISTS, {favoriteFood: 110, favoriteFoodTime: 20}), unknown);
});

test("a diaper change leaves the adjacent countdown, time, spots and portraits intact", () => {
  const clean = illnessSave({portraits: 2}), dirty = illnessSave({portraits: 2, diaperFlag: 1});
  assert.equal(readSavedCare(dirty, SPOT_LISTS).diaper, 1);
  assert.equal(readSavedCare(dirty, undefined), null);
  assert.deepEqual(editCareFields(clean, {}, SPOT_LISTS, {diaper: 1}), dirty);
  assert.deepEqual(editCareFields(dirty, {}, SPOT_LISTS, {diaper: 0}), clean);
  assert.deepEqual(changedOffsets(clean, dirty).filter(i => i >= 0x435), [SPOT_LISTS - 5]);
  checkBabyCopy(clean, dirty, SPOT_LISTS);
  assert.throws(() => checkBabyCopy(clean, dirty), /other edits/);
  const invalid = illnessSave({portraits: 2, diaperFlag: 2});
  assert.equal(readSavedCare(invalid, SPOT_LISTS).diaper, null);
  assert.deepEqual(editCareFields(invalid, {}, SPOT_LISTS, {diaper: 1}), invalid);
  assert.throws(() => checkBabyCopy(clean, invalid, SPOT_LISTS), /other edits/);
  assert.throws(() => editCareFields(clean, {}, SPOT_LISTS, {diaper: 2}), /diaper/);
});

test("the two diaper timers travel with a complete save and stay intact for unsupported values", () => {
  const save = illnessSave({portraits: 2});
  for (const countdown of [0, 1, 90 * 840]) {
    const diaperClock = {countdown, time: 1_000_000_000};
    const copy = editCareFields(save, {}, SPOT_LISTS, {diaperClock});
    assert.deepEqual(copy, illnessSave({portraits: 2, diaperCountdown: countdown, diaperTime: diaperClock.time}));
    assert.deepEqual(checkBabyCopy(save, copy, SPOT_LISTS).diaperClock, diaperClock);
    assert.throws(() => checkBabyCopy(save, copy), /other edits/);
  }
  for (const [countdown, time] of [[-1, 0], [90 * 840 + 1, 0], [0, -1], [0, 0x80000000]]) {
    const invalid = illnessSave({portraits: 2, diaperCountdown: countdown, diaperTime: time});
    assert.equal(readSavedCare(invalid, SPOT_LISTS).diaperClock, null);
    assert.deepEqual(editCareFields(invalid, {}, SPOT_LISTS, {diaperClock: {countdown: 30, time: 100}}), invalid);
    assert.throws(() => editCareFields(save, {}, SPOT_LISTS, {diaperClock: {countdown, time}}), /countdown/);
    assert.throws(() => checkBabyCopy(save, invalid, SPOT_LISTS), /other edits/);
  }
});

test("an illness copy changes just the flag, signs of existing sizes and both checksums", () => {
  const save = illnessSave({portraits: 2});
  assert.deepEqual(readSavedCare(save, SPOT_LISTS).illness, {sick: true, spots: hidden});
  const illness = {sick: false, spots: "1" + "0".repeat(15) + "1"};
  const copy = editCareFields(save, {}, SPOT_LISTS, {illness});
  assert.deepEqual(checkBabyCopy(save, copy, SPOT_LISTS).illness, illness);
  assert.deepEqual(readBabySaveParts(copy), readBabySaveParts(save));
  const sizes = SPOT_LISTS + 4, sick = sizes + 17 * 4 + 4 + 18 * 4 + 4;
  const changed = changedOffsets(save, copy);
  assert.deepEqual(changed.filter(i => i >= 0x435), [...range(sizes, 4), ...range(sizes + 16 * 4, 4), sick]);
  assert.ok(changed.some(i => i === 0x31c || i === 0x31d));
  assert.ok(changed.some(i => i === 0x31e || i === 0x31f));
  assert.deepEqual(save, illnessSave({portraits: 2}));
  assert.throws(() => checkBabyCopy(save, copy), /other edits/);
});

test("a native illness flag can change without creating or resizing a spot list", () => {
  for (const sample of [{sizes: [], numbers: []}, {sizes: [0, ...range(2, 16)]},
                        {sizes: [-0x80000000, ...range(2, 16)]}, {numbers: range(5, 18).reverse()}]) {
    const save = illnessSave(sample);
    const copy = editCareFields(save, {}, SPOT_LISTS, {illness: {sick: false, spots: visible}});
    assert.deepEqual(copy, illnessSave({...sample, sick: 0}));
    assert.deepEqual(readSavedCare(copy, SPOT_LISTS).illness, {sick: false, spots: null});
  }
  const damaged = illnessSave({illnessData: new Uint8Array(41).fill(255)});
  for (const at of [0, 0x435, SPOT_LISTS, damaged.length, 0xffffffff]) {
    assert.equal(readSavedCare(damaged, at), null);
  }
  assert.equal(readSavedCare(illnessSave({sick: 2}), SPOT_LISTS), null);
});

test("a valid checksum does not authorize changes to spot magnitudes, paint numbers or the other fields", () => {
  const original = illnessSave();
  for (const copy of [illnessSave({sizes: range(3, 17)}), illnessSave({numbers: range(6, 18)}),
                      illnessSave({sick: 2}), illnessSave({sizes: range(2, 16), numbers: range(5, 19)})]) {
    assert.throws(() => checkBabyCopy(original, copy, SPOT_LISTS), /other edits/);
  }
});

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
  const storedRecord = JSON.parse(storage.getItem(babyzBabyKey(id)));
  assert.equal(storedRecord.version, 2);
  assert.equal(storedRecord.room, "Nursery");
  assert.equal(storedRecord.baby.format, "reframed-baby-save-v1");
  // Legacy version-1 Base64 records remain readable alongside version-2 structured records.
  storage.setItem(babyzBabyKey(id), JSON.stringify({version: 1, room: "Nursery", save: encodeBabySave(save)}));
  assert.deepEqual(readKeptBaby(storage, id), {room: "Nursery", save});
  keepBaby(storage, id, {room: "Nursery", save});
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
    play: () => listeners["babyz-played"](),
    develop: detail => listeners["babyz-development"]({detail}),
    learn: changes => listeners["babyz-word-strength"]?.({detail: {changes}}),
    age: () => listeners["babyz-age"](),
    travel: room => listeners["babyz-room-enter"]({detail: {room}}),
    visit: room => listeners["babyz-house-visit"]({detail: {room, babyRoom: "Nursery"}}),
    diaper: status => listeners["babyz-diaper"]({detail: {status}}),
    request: concept => listeners["babyz-request"]({detail: {concept}}),
    favorite: (concept, time) => listeners["babyz-favorite-food"]({detail: {concept, time}}),
    toy: (concept, time) => listeners["babyz-favorite-toy"]({detail: {concept, time}}),
    clothes: detail => listeners["babyz-clothes"]({detail}),
    illness: detail => listeners["babyz-illness"]({detail})};
}

function bound(page, storage, options = {}) {
  bindBabyzStorage(page.doc, {getStorage: () => storage, getSession: () => options.session ?? memoryStorage(),
    now: () => 1_000_000_000, ...options});
  return page;
}

function adoptionPage(id, baby = authoredBaby()) {
  const page = roomPage("Nursery");
  const name = readBabySaveParts(baby).name;
  Object.assign(page.nodes["babyz-storage"].dataset, {adoptionId: id, adoptionName: name, initialFatness: "25"});
  page.nodes["baby-energy"] = {dataset: {}};
  page.nodes["baby-care"] = {dataset: {}};
  page.nodes["baby-live"] = {dataset: {}};
  page.nodes["held-audio"] = {dataset: {}};
  return page;
}

function stockHouse(id) {
  const page = adoptionPage(id);
  page.nodes["babyz-restore-file"].dataset = {houseFirst: id};
  page.nodes["babyz-restore-file"].accept = ".zip,application/zip,.lkv";
  const input = page.nodes["babyz-stock-name"] = {};
  page.nodes["babyz-stock-editing"] = {};
  page.appearance = page.nodes["babyz-stock-appearance"] = {};
  page.doc.createElement = () => ({});
  const listen = node => Object.assign(node, {addEventListener(type, handler) { this[type] = handler; }});
  page.list = page.nodes["babyz-stock-list"] = listen({
    options: [], replaceChildren() { this.options.length = 0; }, append(option) { this.options.push(option); },
  });
  page.newName = page.nodes["babyz-stock-new-name"] = {};
  page.renameForm = page.nodes["babyz-stock-rename"] = listen({button: {}, querySelector() { return this.button; }});
  page.renamePreview = name => {
    page.newName.value = name;
    page.renameForm.submit({preventDefault() {}});
  };
  page.home = page.nodes["babyz-grandma-home"] = listen({...page.list, options: []});
  page.doc.defaultView = {addEventListener() {}, confirm(message) {
    assert.match(message, /Grandma/);
    return true;
  }};
  page.send = page.nodes["babyz-grandma-send"] = listen({});
  page.sendAll = page.nodes["babyz-grandma-send-all"] = listen({});
  page.bring = page.nodes["babyz-grandma-bring"] = listen({});
  page.away = page.nodes["babyz-grandma-list"] = {...page.list, options: []};
  page.center = page.nodes["house-adopt-form"] = listen({});
  page.nodes["house-adopt-button"] = {disabled: true};
  page.nodes["house-adopt-name"] = {};
  page.nodes["house-adopt-appearance"] = {};
  page.nodes["house-adopt-error"] = {};
  const adoption = page.nodes["babyz-code-form"] = listen({});
  const code = page.nodes["babyz-code"] = listen({value: ""});
  const name = page.nodes["babyz-code-name"] = {};
  const twin = page.nodes["babyz-code-twin"] = {parentElement: {}};
  page.nodes["babyz-code-controls"] = {};
  page.nodes["babyz-code-info"] = {};
  page.nodes["babyz-outfits"] = {textContent: JSON.stringify({
    girl: {full: [["Socks", "Hat"]]}, boy: {full: [], mix: [["Socks"], ["Hat"], ["Overall"], ["Top"], ["Pants"]]},
  })};
  page.nodes["babyz-wardrobe"] = {textContent: JSON.stringify({
    Socks: {kind: 7}, Hat: {kind: 8}, Overall: {kind: 3}, Top: {kind: 6}, Pants: {kind: 5}, "White Diaper": {kind: 1},
  })};
  page.code = (value, first, other = "") => {
    code.value = value;
    code.input();
    name.value = first;
    twin.value = other;
    adoption.submit({preventDefault() {}});
  };
  page.retake = page.nodes["babyz-download-portrait"] = listen({hidden: true, disabled: true});
  page.take = page.nodes["babyz-download-baby"] = listen({hidden: true, disabled: true});
  page.exportBaby = page.nodes["babyz-export-baby"] = listen({hidden: true, disabled: true});
  page.recover = page.nodes["babyz-restore-adoption"] = listen({hidden: true, disabled: true});
  const recovery = page.nodes["babyz-restore-adoption-file"] = listen({files: [], click() {}});
  page.recoverFrom = async file => {
    recovery.files = [file];
    await recovery.change();
    assert.equal(recovery.value, "");
  };
  page.transfer = page.nodes["babyz-download-adoption"] = listen({disabled: true});
  const chooser = page.nodes["babyz-stock-file"] = listen({files: [], value: "", click() {}});
  page.importBaby = async file => {
    chooser.files = [file];
    await chooser.change();
    assert.equal(chooser.value, "");
  };
  for (const action of ["add", "switch", "import"]) {
    page.nodes["babyz-stock-" + action] = {addEventListener(type, fn) { this[type] = fn; }};
  }
  page.add = name => {
    input.value = name;
    page.nodes["babyz-stock-add"].click();
  };
  page.switch = id => {
    page.list.value = id;
    page.nodes["babyz-stock-switch"].click();
  };
  const form = page.nodes["babyz-stock-form"] = {
    addEventListener(type, listener) { this[type] = listener; },
    querySelector() { return this.button; }, button: {},
  };
  page.rename = name => {
    input.value = name;
    form.submit({preventDefault() {}});
  };
  return page;
}

function exportHouse(first, storage, options, model = portraitHouse()) {
  const page = stockHouse(first);
  model.clothing.garments["White Diaper"] = {...model.clothing.garments.Top, kind: 1};
  page.nodes["baby-live"].textContent = JSON.stringify(model);
  page.nodes["babyz-wardrobe"].textContent = JSON.stringify({"White Diaper": {kind: 1, art: "Clot_DiaperWhite"}});
  page.nodes["babyz-adoption-cache"] = {textContent: JSON.stringify({
    rows: ["0", "1", "2", "3", "6", "tile.bmp 0", ...model.balls.map(ball => ball.fill + " -1 0 0 -1 0 0 -1")],
    runs: [[0, 1], [4], [2], [3], [6, 7, 8, 9, 10, 11], [5]], forms: {AB: {}},
    master: {"key balls": [0], "num ballz": [1], "lnz version": [2], species: [3],
      "texture list": [5], "add ball": [], "ballz info": [4]},
  })};
  return bound(page, storage, {reload() {}, random: () => 4, ...options});
}

test("Save protects the first baby from another house's backup before any .baby export", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const open = storage => bound(stockHouse(first), storage, {reload() {}});
  for (const appearance of ["", "WGX"]) {
    const source = memoryStorage(), target = memoryStorage();
    for (const storage of [source, target]) {
      const page = open(storage);
      page.feed({fullness: storage === target ? 71 : 82});
      assert.equal(JSON.parse(storage.getItem(key)).nativeId, undefined);
      page.appearance.value = appearance;
      page.rename(BABY_NAMES.source);
    }
    const {file} = await exportBabyzBackup({storage: source}), before = babyzEntries(target);
    await assert.rejects(restoreBabyzBackup({file, storage: target, houseFirst: first}), /cancelled/i);
    assert.deepEqual(babyzEntries(target), before);
    const {nativeId} = JSON.parse(source.getItem(key));
    assert.equal(nativeId.slice(0, 8), first.slice(0, 8));
    assert.notEqual(JSON.parse(target.getItem(key)).nativeId, nativeId);
    await restoreBabyzBackup({file, storage: target, houseFirst: first, confirm: () => true});
    const restored = open(target);
    assert.equal(restored.appearance.value, appearance);
    assert.equal(restored.nodes["baby-care"].dataset.fullness, "82");
    restored.rename(BABY_NAMES.other);
    assert.equal(JSON.parse(target.getItem(key)).nativeId, nativeId);
    await restoreBabyzBackup({file, storage: target, houseFirst: first});
    assert.equal(JSON.parse(target.getItem(key)).name, BABY_NAMES.source);
  }
});

test("Restore this baby takes one adoption's progress from a ZIP and keeps the current house", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const storage = memoryStorage(), prompts = [];
  let reloads = 0, time = 1_000_000_000;
  const open = () => bound(stockHouse(first), storage, {
    now: () => time,
    reload() { reloads++; }, confirm(question) { prompts.push(question); return true; },
  });
  const page = open();
  assert.equal(page.recover.hidden, false);
  assert.equal(page.recover.disabled, true);
  page.rename(BABY_NAMES.kept);
  page.feed({fullness: 41});
  page.play();
  const starter = JSON.parse(storage.getItem(key));
  assert.equal(starter.playedAt, time);
  assert.ok(starter.nativeId);
  const toy = "babyz:Nursery:toy:rattle";
  storage.setItem(toy, "{}");
  storage.setItem(babyzFamiliarKey(first), "[12]");
  const {file} = await exportBabyzBackup({storage, houseFirst: first});
  storage.setItem(toy, "[]");
  storage.setItem(babyzFamiliarKey(first), "[12,14]");
  storage.setItem(babyzDiaperKey(first), "1");
  const here = open();
  here.rename(BABY_NAMES.other);
  here.feed({fullness: 67});
  time += 30;
  here.play();
  const kept = JSON.parse(storage.getItem(key));
  assert.equal(kept.playedAt, time);
  assert.equal(kept.care.fullness, 67);
  assert.equal(here.recover.disabled, false);
  prompts.length = 0;
  reloads = 0;
  await here.recoverFrom(file);
  assert.equal(reloads, 1, here.status());
  assert.equal(prompts.length, 1);
  assert.ok(prompts[0].includes(kept.name));
  assert.ok(prompts[0].includes(starter.name));
  here.feed({fullness: 92});
  const after = JSON.parse(storage.getItem(key));
  assert.equal(after.name, kept.name);
  assert.equal(after.nativeId, starter.nativeId);
  assert.equal(after.care.fullness, 41);
  assert.equal(after.playedAt, starter.playedAt);
  assert.equal(storage.getItem(babyzFamiliarKey(first)), "[12]");
  assert.equal(storage.getItem(babyzDiaperKey(first)), null);
  assert.equal(storage.getItem(toy), "[]");
});

test("Restore this baby checks the combined settings limit before replacing progress", async () => {
  const {BABYZ_BACKUP_LIMITS, exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {open, from, first, id} = await portableAdoption();
  const key = babyzFamiliarKey(id), remembered = from.getItem(key);
  assert.ok(remembered);
  const {file} = await exportBabyzBackup({storage: from, houseFirst: first});
  from.removeItem(key);
  let reloads = 0;
  const page = open(from, {reload() { reloads++; }});
  for (let i = babyzEntries(from, babyzRoomStateKey).length; i < BABYZ_BACKUP_LIMITS.settingsKeys; i++) {
    from.setItem("babyz:room:" + i, "0");
  }
  const before = babyzEntries(from);
  await page.recoverFrom(file);
  assert.match(page.status(), /more than a backup carries/);
  assert.equal(reloads, 0);
  assert.deepEqual(babyzEntries(from), before);
  from.removeItem("babyz:room:" + (BABYZ_BACKUP_LIMITS.settingsKeys - 1));
  await page.recoverFrom(file);
  assert.equal(reloads, 1, page.status());
  assert.equal(from.getItem(key), remembered);
  await exportBabyzBackup({storage: from, houseFirst: first});
});

test("Restore this baby validates photos without opening a blocked gallery", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {from, first, id} = await portableAdoption();
  const bytes = Uint8Array.of(4, 5), digest = await sha256(bytes);
  const photo = {name: "babyz0.jxl", id: digest, bytes, stat: {ctime: 0, mtime: 0}};
  const photos = {open: async () => ({loadFiles: async () => [photo], close() {}})};
  const {file} = await exportBabyzBackup({storage: from, houseFirst: first, photos});
  from.removeItem(babyzFamiliarKey(id));
  let checked = 0;
  const page = fileManagerHouse(first, from, {
    getIndexedDB() { throw new Error("unavailable"); },
    async loadShared(name) {
      assert.equal(name, "browser-native-photo-storage.js");
      return {browserPhotoBackupEntries(list, files) {
        assert.equal(list[0].id, digest);
        assert.deepEqual(files.get(digest), bytes);
        checked++;
        return [];
      }};
    },
  });
  await page.recoverFrom(file);
  assert.equal(page.reloads, 1, page.status());
  assert.equal(checked, 1);
  assert.ok(from.getItem(babyzFamiliarKey(id)));
});

test("Restore this baby rejects a list in place of a remembered garment", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {open, from, first, id} = await portableAdoption();
  const key = babyzClothesKey(id), outfit = JSON.parse(from.getItem(key));
  for (const field of ["diaper", "socks"]) {
    from.setItem(key, JSON.stringify({...outfit, [field]: [outfit[field]]}));
    const {file} = await exportBabyzBackup({storage: from, houseFirst: first});
    from.setItem(key, JSON.stringify(outfit));
    const page = open(from), before = babyzEntries(from);
    await page.recoverFrom(file);
    assert.match(page.status(), /cannot use the baby's clothes/);
    assert.deepEqual(babyzEntries(from), before);
  }
});

test("Restore this baby refuses another starter, a cancellation, a stale visit and a refused write", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  async function starter() {
    const storage = memoryStorage();
    const page = bound(stockHouse(first), storage, {reload() {}});
    page.rename(BABY_NAMES.kept);
    page.feed({fullness: 37});
    storage.setItem(babyzFamiliarKey(first), "[12]");
    const {file} = await exportBabyzBackup({storage, houseFirst: first});
    return {file, storage};
  }
  const {file, storage} = await starter(), other = await starter();
  let reloads = 0, prompts = 0, approve = false;
  const open = () => bound(stockHouse(first), storage, {
    reload() { reloads++; }, confirm() { prompts++; return approve; },
  });
  storage.setItem(babyzFamiliarKey(first), "[14]");
  const page = open();
  page.feed({fullness: 71});
  const before = babyzEntries(storage);
  await page.recoverFrom(new File([await file.arrayBuffer()], "house.babyz.json"));
  assert.match(page.status(), /household ZIP/);
  await page.recoverFrom(new File([file.slice(0, file.size - 10)], file.name));
  assert.deepEqual(babyzEntries(storage), before);
  await page.recoverFrom(other.file);
  assert.match(page.status(), /same baby/);
  assert.equal(prompts, 0);
  await page.recoverFrom(file);
  assert.equal(prompts, 1);
  assert.deepEqual(babyzEntries(storage), before);
  approve = true;
  const {setItem} = storage;
  storage.setItem = function(name, value) {
    if (name === babyzFamiliarKey(first)) throw new Error("Storage full");
    setItem(name, value);
  };
  await page.recoverFrom(file);
  assert.match(page.status(), /Storage full/);
  assert.deepEqual(babyzEntries(storage), before);
  storage.setItem = setItem;
  const waiting = page.recoverFrom(file);
  open().feed({fullness: 66});
  await waiting;
  assert.match(page.status(), /another tab/i);
  assert.equal(JSON.parse(storage.getItem(key)).care.fullness, 66);
  assert.equal(reloads, 0);
});

test("the stock house imports two rooms together and refuses mixed or duplicate selections before writing", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  let reloads = 0;
  const prompts = [];
  const page = bound(stockHouse(first), storage, {confirm(question) { prompts.push(question); return true; },
    reload() { reloads++; }});
  const chooser = page.nodes["babyz-restore-file"];
  assert.equal(chooser.multiple, true);
  const models = [toyModel("Nursery", "rattle", "Rattle"), toyModel("Attic", "pillow", "White Pillow")];
  page.doc.querySelectorAll = selector => selector === "[data-toy-module]" ? models : [];
  const nursery = roomFile("Nursery", roomRecord("Rattle", [160, 100, 160, 100]));
  const attic = roomFile("Attic", roomRecord("White Pillow", [150, 100, 150, 100]));
  const backup = new File([], "house.zip");
  for (const files of [[nursery, nursery], [nursery, backup], [backup, attic], [attic, roomFile("Nursery", new Uint8Array(40))]]) {
    chooser.files = files;
    await chooser.change();
    assert.equal(prompts.length, 0);
    assert.equal(reloads, 0);
    assert.equal(storage.getItem("babyz:Nursery:toy:rattle"), null);
    assert.equal(storage.getItem("babyz:Attic:toy:pillow"), null);
  }
  chooser.files = [attic, nursery];
  await chooser.change();
  assert.equal(reloads, 1, page.status());
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /1 toy in the Nursery/);
  assert.match(prompts[0], /1 toy in the Attic/);
  assert.deepEqual(JSON.parse(storage.getItem("babyz:Nursery:toy:rattle")).rect, [149, 93, 172, 108]);
  assert.deepEqual(JSON.parse(storage.getItem("babyz:Attic:toy:pillow")).rect, [139, 93, 162, 108]);
});

test("Restore adds a host file to the open house and keeps this visit's care and other room toys", async () => {
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const session = memoryStorage(), storage = memoryStorage([["babyz:Kitchen:toy:ball", "{}"]]);
  let reloads = 0;
  const page = bound(stockHouse(first), storage, {session, confirm: () => true, reload() { reloads++; }});
  page.doc.querySelectorAll = () => [toyModel("Nursery", "rattle", "Rattle")];
  page.feed({fullness: 77});
  const chooser = page.nodes["babyz-restore-file"];
  assert.match(chooser.accept, /\.lkv/);
  chooser.files = [roomFile("Nursery", roomRecord("Rattle", [260, 310, 260, 310]))];
  await chooser.change();
  assert.equal(reloads, 1, page.status());
  assert.equal(JSON.parse(storage.getItem(key)).care.fullness, 77);
  assert.match(session.getItem("babyz:restore-notice"), /1 toy in the Nursery/);
  assert.equal(storage.getItem("babyz:Kitchen:toy:ball"), "{}");
  assert.deepEqual(JSON.parse(storage.getItem("babyz:Nursery:toy:rattle")).rect, [249, 303, 272, 318]);
  assert.notEqual(page.nodes["babyz-storage"].dataset.roomsRestored, "true");
});

test("a refused first Save cannot commit an identity during a later meal", async () => {
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first, storage = memoryStorage();
  const page = bound(stockHouse(first), storage), start = JSON.parse(storage.getItem(key));
  const write = fullStore(storage);
  page.rename(BABY_NAMES.source);
  storage.setItem = write;
  page.feed({fullness: 72});
  const retry = JSON.parse(storage.getItem(key));
  assert.equal(retry.name, start.name);
  assert.equal(retry.nativeId, undefined);
  assert.equal(retry.care.fullness, 72);
  page.rename(start.name);
  assert.ok(JSON.parse(storage.getItem(key)).nativeId);
});

function assertAdoptionTimes(bytes, adoptedTime, savedTime, playedAt) {
  const {bodyEnd} = readBabySaveParts(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.getInt32(0x468, true), playedAt ?? adoptedTime);
  assert.equal(view.getInt32(0x47c, true), playedAt ?? 0);
  for (const at of [0x46c, 0x474, bodyEnd - 34, bodyEnd - 21, bodyEnd - 17]) {
    assert.equal(view.getInt32(at, true), adoptedTime, at.toString(16));
  }
  assert.equal(readCareFields(bytes).savedTime, savedTime);
}

test("two named starters keep distinct .baby identities and adoption times across rename, reloading and a full backup", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const downloads = [];
  const adoptedTime = 1_000_000_000;
  let time = adoptedTime;
  const open = (storage, confirm = () => true) => exportHouse(first, storage,
    {now: () => time, confirm, download: file => downloads.push(file)});
  const starter = storage => {
    const page = open(storage);
    assert.equal(page.exportBaby.hidden, true);
    page.appearance.value = "AB";
    page.rename(BABY_NAMES.source);
  };
  async function take(page) {
    const count = downloads.length;
    assert.equal(page.exportBaby.hidden, false);
    page.exportBaby.click();
    assert.equal(downloads.length, count + 1, page.status());
    return new Uint8Array(await downloads.pop().arrayBuffer());
  }
  const storage = memoryStorage();
  starter(storage);
  const saved = JSON.parse(storage.getItem(key)).nativeId;
  assert.ok(saved);
  const cancelled = open(storage, () => false);
  cancelled.exportBaby.click();
  assert.equal(downloads.length, 0);
  assert.equal(JSON.parse(storage.getItem(key)).nativeId, saved);
  const page = open(storage);
  time += 60;
  page.feed({fullness: 69});
  const bytes = await take(page), uuid = bytes.slice(0x320, 0x330);
  assertAdoptionTimes(bytes, adoptedTime, time);
  const favorites = save => readSavedCare(save, savedBabyLayout(save).spotLists).favoriteToy;
  assert.deepEqual(favorites(bytes), {concept: -1, time: adoptedTime});
  const chosen = {concept: 92, time};
  page.toy(chosen.concept, chosen.time);
  page.favorite(112, time - 10);
  page.favorite(112, time);
  assert.notDeepEqual(uuid, adoptionUuid(first));
  assert.equal(readCareFields(bytes).fullness, 69);
  assert.equal(page.list.value, first);
  const record = JSON.parse(storage.getItem(key)), {nativeId} = record;
  assert.equal(nativeId, saved);
  assert.equal(record.adoptedTime, adoptedTime);
  for (const bad of [{nativeId: first}, {nativeId: null}, {nativeId: "0"}, {house: true},
                     {nativeId: (first[0] === "1" ? "2" : "1") + nativeId.slice(1)}]) {
    assert.throws(() => readAdoption(key, JSON.stringify({...record, ...bad})), /Invalid starter identity/);
  }
  assert.equal(nativeId.slice(0, 8), first.slice(0, 8));
  assert.deepEqual(adoptionUuid(nativeId), uuid);
  assert.equal(createBabyState(page.doc).relations.uuid, Buffer.from(uuid).toString("hex"));
  const playedAt = time;
  page.play();
  page.rename(BABY_NAMES.other);
  time += 60;
  const again = await take(open(storage));
  assertAdoptionTimes(again, adoptedTime, time, playedAt);
  assert.deepEqual(favorites(again), chosen);
  assert.equal(readSavedCare(again, savedBabyLayout(again).spotLists).favoriteFoodTime, playedAt);
  assert.equal(readBabySave(again), BABY_NAMES.other);
  assert.deepEqual(again.slice(0x320, 0x330), uuid);
  const {file} = await exportBabyzBackup({storage}), other = memoryStorage();
  await restoreBabyzBackup({file, storage: other, houseFirst: first});
  time += 60;
  const restored = open(other);
  const copy = await take(restored);
  assertAdoptionTimes(copy, adoptedTime, time, playedAt);
  assert.deepEqual(copy.slice(0x320, 0x330), uuid);
  restored.transfer.click();
  const transfer = downloads.pop(), portable = JSON.parse(await transfer.text());
  assert.deepEqual(portable.favoriteFood, {concept: 112, time: playedAt});
  assert.equal(portable.baby.adoptedTime, adoptedTime);
  assert.equal(portable.baby.playedAt, playedAt);
  assert.equal(portable.baby.care.savedTime, time);
  assert.equal(portable.baby.nativeId, undefined);
  assert.notDeepEqual(adoptionUuid(portable.id), uuid);
  const receiving = memoryStorage();
  await open(receiving).importBaby(transfer);
  const received = await take(open(receiving));
  assertAdoptionTimes(received, adoptedTime, time, playedAt);
  assert.equal(readSavedCare(received, savedBabyLayout(received).spotLists).favoriteFoodTime, playedAt);
  const second = memoryStorage();
  starter(second);
  const separate = await take(open(second));
  assertAdoptionTimes(separate, time, time);
  assert.notDeepEqual(separate.slice(0x320, 0x330), uuid);
  assert.deepEqual(savedBabyLayout(bytes).attitudes, savedBabyLayout(separate).attitudes);
  // Both houses index the starter by the stock model. A matching name is not an identity check.
  const prompts = [];
  let replace = false;
  const here = open(second, message => {
    prompts.push(message);
    return replace;
  });
  here.rename(BABY_NAMES.other);
  here.feed({fullness: 44});
  const before = babyzEntries(second);
  const chooser = here.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /different first baby/i);
  assert.match(here.status(), /cancelled/i);
  assert.deepEqual(babyzEntries(second), before);
  // The storage API also needs explicit consent outside the page.
  await assert.rejects(restoreBabyzBackup({file, storage: second, houseFirst: first}), /cancelled/i);
  assert.deepEqual(babyzEntries(second), before);
  replace = true;
  chooser.files = [file];
  await chooser.change();
  assert.equal(prompts.length, 2);
  assert.equal(JSON.parse(second.getItem(key)).nativeId, nativeId);
  assert.equal(JSON.parse(second.getItem(key)).care.fullness, 69);
  // Restoring the same baby after a rename is still an ordinary restore.
  open(second).rename(BABY_NAMES.source);
  await restoreBabyzBackup({file, storage: second, houseFirst: first});
  assert.equal(JSON.parse(second.getItem(key)).name, BABY_NAMES.other);
});

function namedStarterHouse(first) {
  const storage = memoryStorage();
  const open = () => exportHouse(first, storage, {confirm: () => true, download() {}});
  const start = open();
  start.appearance.value = "AB";
  start.rename(BABY_NAMES.source);
  open().exportBaby.click();
  const {nativeId} = JSON.parse(storage.getItem("babyz:adoption:" + first));
  assert.ok(nativeId);
  return {storage, nativeId, open};
}

test("an unidentified first baby needs consent to replace a saved starter and its meetings", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const source = memoryStorage(), incoming = fileManagerHouse(first, source);
  incoming.feed({fullness: 82});
  incoming.add(BABY_NAMES.source);
  const partner = source.getItem(HOUSE_BABY_KEY);
  assert.ok(partner && partner !== first);
  const hit = {value: 0, lastInteraction: 24, lastThrow: 0};
  createBabyState(fileManagerHouse(first, source).doc).relations.set({houseId: first}, hit);
  assert.deepEqual(JSON.parse(source.getItem(babyzRelationsKey(partner))), {[first]: hit});
  assert.equal(JSON.parse(source.getItem(key)).nativeId, undefined);
  const {file} = await exportBabyzBackup({storage: source});
  const fresh = memoryStorage();
  fileManagerHouse(first, fresh);
  await restoreBabyzBackup({storage: fresh, file, houseFirst: first});
  assert.equal(fresh.getItem(key), source.getItem(key));

  const {storage, open} = namedStarterHouse(first);
  open().add(BABY_NAMES.other);
  const guest = storage.getItem(HOUSE_BABY_KEY), other = "3".repeat(64);
  storage.setItem(babyzRelationsKey(guest), JSON.stringify({[first]: hit, [other]: hit}));
  const questions = [];
  let accept = false;
  const page = fileManagerHouse(first, storage, {confirm(message) { questions.push(message); return accept; }});
  const before = babyzEntries(storage), chooser = page.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  assert.equal(questions.length, 1);
  assert.match(questions[0], /same first baby/i);
  assert.match(questions[0], /memories/i);
  assert.match(page.status(), /cancelled/i);
  assert.equal(page.reloads, 0);
  assert.deepEqual(babyzEntries(storage), before);
  await assert.rejects(restoreBabyzBackup({file, storage, houseFirst: first}), /cancelled/i);
  assert.deepEqual(babyzEntries(storage), before);
  accept = true;
  chooser.files = [file];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.equal(storage.getItem(key), source.getItem(key));
  assert.deepEqual(JSON.parse(storage.getItem(babyzRelationsKey(guest))), {[other]: hit});
  assert.deepEqual(JSON.parse(storage.getItem(babyzRelationsKey(partner))), {[first]: hit});
});

test("a different starter does not inherit a retained adoption's pending meetings or throws", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), {storage, open} = namedStarterHouse(first);
  const original = await exportBabyzBackup({storage});
  open().add(BABY_NAMES.other);
  const guest = storage.getItem(HOUSE_BABY_KEY), key = babyzRelationsKey(guest);
  const meeting = {value: 0, lastInteraction: 23, lastThrow: 0};
  createBabyState(open().doc).relations.set({houseId: first}, meeting);
  await restoreBabyzBackup({storage, file: original.file, houseFirst: first});
  assert.deepEqual(JSON.parse(storage.getItem(key)), {[first]: meeting});
  open().switch(guest);

  const incoming = namedStarterHouse(first);
  incoming.open().add(BABY_NAMES.kept);
  const partner = incoming.storage.getItem(HOUSE_BABY_KEY);
  createBabyState(incoming.open().doc).relations.set({houseId: first}, meeting);
  const {file} = await exportBabyzBackup({storage: incoming.storage});
  const page = fileManagerHouse(first, storage), state = createBabyState(page.doc);
  const other = {houseId: "3".repeat(64)}, later = {...meeting, lastInteraction: 42};
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Storage full"); };
  state.relations.set(other, later);
  state.relations.set({houseId: first}, later);
  storage.setItem = write;
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.deepEqual(JSON.parse(storage.getItem(key)), {[other.houseId]: later});
  assert.deepEqual(JSON.parse(storage.getItem(babyzRelationsKey(partner))), {[first]: meeting});
});

test("a different starter cannot acquire an earlier hit in a retained import's next .baby download", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), {storage, nativeId} = namedStarterHouse(first);
  const incoming = namedStarterHouse(first);
  const {file} = await exportBabyzBackup({storage: incoming.storage});
  const open = () => fileManagerHouse(first, storage);
  const save = fullBaby({role: "other", uuid: new Uint8Array(16).fill(42), relations: []});
  const guest = await open().files.add(new File([save], readBabySave(save) + ".baby"));
  const key = babyzRelationsKey(guest.id);
  const hit = {value: 0, lastInteraction: 100, lastThrow: 0};
  storage.setItem(key, JSON.stringify({[first]: hit}));
  async function downloadedMeeting(id) {
    const page = open(), member = page.files.list().find(item => item.id === guest.id);
    const bytes = new Uint8Array(await page.files.read(member).file.arrayBuffer());
    return savedBabyRelations(bytes, savedBabyLayout(bytes)).lookup(Buffer.from(adoptionUuid(id)).toString("hex"));
  }
  assert.deepEqual(await downloadedMeeting(nativeId), hit);
  assert.deepEqual(readKeptBaby(storage, guest.id).save, save);
  open().switch(guest.id);
  const downloads = [], playing = fileManagerHouse(first, storage, {download: file => downloads.push(file)});
  // Opening the guest counts a visit. Neither download nor Restore can change that saved copy.
  const visiting = readKeptBaby(storage, guest.id).save;
  async function directMeeting(id) {
    playing.take.click();
    const bytes = new Uint8Array(await downloads.shift().arrayBuffer());
    return savedBabyRelations(bytes, savedBabyLayout(bytes)).lookup(Buffer.from(adoptionUuid(id)).toString("hex"));
  }
  assert.deepEqual(await directMeeting(nativeId), hit);
  const restore = confirm => restoreBabyzBackup({file, storage, houseFirst: first, confirm});
  await assert.rejects(restore(() => false), /cancelled/i);
  assert.deepEqual(JSON.parse(storage.getItem(key)), {[first]: hit});
  await restore(() => true);
  assert.equal(await downloadedMeeting(incoming.nativeId), undefined);
  // The tab left open for the guest can still make a copy after the other tab restores.
  assert.equal(await directMeeting(incoming.nativeId), undefined);
  assert.match(playing.status(), /playmate memories/);
  assert.deepEqual(createBabyState(playing.doc).relations.get({houseId: first}), hit);
  assert.deepEqual(readKeptBaby(storage, guest.id).save, visiting);
});

test("a starter whose export identity cannot be kept stays playable without downloading an orphan copy", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => exportHouse(first, storage, {confirm: () => true, download: file => files.push(file)});
  const start = open();
  start.appearance.value = "AB";
  start.rename(BABY_NAMES.source);
  // Earlier houses could name the first baby without allocating a separate identity.
  const key = "babyz:adoption:" + first, legacy = JSON.parse(storage.getItem(key));
  delete legacy.nativeId;
  storage.setItem(key, JSON.stringify(legacy));
  const cancelled = exportHouse(first, storage, {confirm: () => false, download: file => files.push(file)});
  cancelled.exportBaby.click();
  assert.equal(files.length, 0);
  assert.equal(JSON.parse(storage.getItem(key)).nativeId, undefined);
  const page = open();
  const save = fullStore(storage);
  page.feed({fullness: 60});
  page.exportBaby.click();
  assert.equal(files.length, 0);
  assert.equal(JSON.parse(storage.getItem(key)).nativeId, undefined);
  storage.setItem = (key, value) => {
    if (key === "babyz:adoption:" + first && JSON.parse(value).nativeId) throw new Error("Storage full");
    save(key, value);
  };
  page.exportBaby.click();
  assert.match(page.status(), /Storage full/);
  assert.equal(files.length, 0);
  storage.setItem = save;
  page.exportBaby.click();
  assert.equal(files.length, 1, page.status());
  assert.equal(readCareFields(new Uint8Array(await files[0].arrayBuffer())).fullness, 60);
});

test("an older adoption keeps the last known time from before its first transfer or care save", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const key = "babyz:adoption:" + first;
  let time = 1_000_000_000;
  const open = (target = storage) => exportHouse(first, target,
    {now: () => time, confirm: () => true, download: file => files.push(file)});
  const start = open();
  start.appearance.value = "AB";
  start.rename(BABY_NAMES.source);
  const legacy = JSON.parse(storage.getItem(key));
  delete legacy.adoptedTime;
  storage.setItem(key, JSON.stringify(legacy));
  time += 60;
  const page = open();
  page.transfer.click();
  const file = files.pop(), data = JSON.parse(await file.text());
  assert.equal(data.baby.adoptedTime, legacy.care.savedTime);
  assert.equal(data.baby.care.savedTime, time);
  time += 60;
  page.feed({fullness: 60});
  assert.equal(JSON.parse(storage.getItem(key)).adoptedTime, legacy.care.savedTime);
  time += 60;
  page.exportBaby.click();
  assertAdoptionTimes(new Uint8Array(await files.pop().arrayBuffer()), legacy.care.savedTime, time);

  for (const original of [true, false]) {
    const other = memoryStorage();
    if (!original) delete data.baby.adoptedTime;
    await open(other).importBaby(original ? file : new File([JSON.stringify(data)], file.name));
    const expected = original ? legacy.care.savedTime : data.baby.care.savedTime;
    assert.equal(JSON.parse(other.getItem("babyz:adoption:" + data.id)).adoptedTime, expected);
    open(other).exportBaby.click();
    assertAdoptionTimes(new Uint8Array(await files.pop().arrayBuffer()), expected, time);
  }
});

test("quota rescue exports a named starter's pending meal and clothes with the same native identity", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  let time = 1_000_000_000;
  const open = () => exportHouse(first, storage, {now: () => time, confirm: () => true, download: file => files.push(file)});
  const start = open();
  start.appearance.value = "AB";
  start.rename(BABY_NAMES.source);
  const page = open(), key = "babyz:adoption:" + first;
  const uuid = adoptionUuid(JSON.parse(storage.getItem(key)).nativeId);
  const outfit = {worn: ["White Diaper"], diaper: "White Diaper", socks: ""};
  const before = [...storage.values], write = fullStore(storage);
  const lastMealTime = time;
  page.feed({fullness: 78, lastMealTime});
  page.clothes(outfit);
  time += 60;
  page.exportBaby.click();
  assert.equal(files.length, 1, page.status());
  assert.match(page.status(), /storage.*full/i);
  assert.deepEqual([...storage.values], before);
  const bytes = new Uint8Array(await files[0].arrayBuffer());
  assert.deepEqual(bytes.slice(0x320, 0x330), uuid);
  const care = readCareFields(bytes);
  assert.deepEqual([care.fullness, care.lastMealTime, care.savedTime], [78, lastMealTime, time]);
  const {spotLists, wardrobeAt} = savedBabyLayout(bytes);
  const catalog = JSON.parse(page.nodes["babyz-wardrobe"].textContent);
  assert.deepEqual(nativeWardrobe(bytes, spotLists, String(wardrobeAt), catalog).read(bytes), outfit);
  storage.setItem = write;
  page.exportBaby.click();
  assert.equal(files.length, 2, page.status());
  assert.doesNotMatch(page.status(), /storage.*full/i);
  assert.deepEqual(new Uint8Array(await files[1].arrayBuffer()).slice(0x320, 0x330), uuid);
  assert.equal(JSON.parse(storage.getItem(key)).care.fullness, 78);
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(first))), outfit);
});

test("native adoption export stops for other write failures and a newer visit by a playmate", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const start = exportHouse(first, storage);
  start.appearance.value = "AB";
  start.add(BABY_NAMES.source);
  const guest = roomPage("Playroom");
  const page = exportHouse(first, storage, {confirm: () => true, download: file => files.push(file),
    bindPlaymates(doc, {bind}) { return bind(guest.doc, first); }});
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Write denied"); };
  page.feed({fullness: 78});
  page.exportBaby.click();
  assert.match(page.status(), /Write denied/);
  fullStore(storage);
  write(babyzFavoriteFoodKey(first), "110");
  page.exportBaby.click();
  assert.match(page.status(), /Another tab/);
  assert.equal(files.length, 0);
});

test("a solo export dates the copy at download without changing the adoption's last local save", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  let time = 1_000_000_000;
  const open = target => exportHouse(first, target, {now: () => time, confirm: () => true,
    download: file => downloads.push(file)});
  const house = open(storage);
  house.appearance.value = "AB";
  house.add(BABY_NAMES.source);
  const playing = open(storage);
  playing.feed({energy: 27, medicine: 18, lastMealTime: time - 60});
  const key = "babyz:adoption:" + playing.list.value;
  const saved = JSON.parse(storage.getItem(key)).care;
  // Opening at 180 minutes still resumes play. A stale timestamp one minute later
  // would trigger the long absence reset on immediate import in another house.
  time += 180 * 60;
  const page = open(storage);
  time += 60;
  page.exportBaby.click();
  assert.equal(downloads.length, 1, page.status());
  assert.deepEqual(JSON.parse(storage.getItem(key)).care, saved);
  const fields = readCareFields(new Uint8Array(await downloads[0].arrayBuffer()));
  assert.equal(fields.savedTime, time);
  assert.equal(fields.lastMealTime, saved.lastMealTime);
  const target = memoryStorage();
  await open(target).importBaby(downloads[0]);
  const energy = open(target).nodes["baby-energy"].dataset;
  assert.deepEqual([energy.energy, energy.brain4], ["27", "18"]);
});

for (const native of [true, false]) {
  for (const guest of [false, true]) {
    const kind = native ? "native import" : "Reframed adoption";
    test("a live transfer dates the copy of a " + kind + (guest ? " playing as a guest" : " in the lead"), async () => {
      const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
      let time = 1_000_000_000;
      const open = (target, options) => fileManagerHouse(first, target, {now: () => time,
        download: file => downloads.push(file), ...options});
      const start = open(storage);
      if (native) {
        const save = fullBaby({role: "source"});
        await start.importBaby(new File([save], readBabySave(save) + ".baby"));
      } else start.add(BABY_NAMES.source);
      const playing = open(storage), id = playing.list.value;
      const key = native ? babyzBabyKey(id) : "babyz:adoption:" + id;
      const savedTime = time, lastMealTime = time - 60;
      playing.feed({energy: 27, medicine: 18, lastMealTime});
      if (guest) playing.switch(first);
      const download = page => page.files.read(page.files.list().find(member => member.id === id)).file;
      const fields = async file => native ? readCareFields(new Uint8Array(await file.arrayBuffer())) :
        JSON.parse(await file.text()).baby.care;

      time += 180 * 60;
      const actor = guest && roomPage("Playroom");
      const page = open(storage, guest ? {bindPlaymates(doc, {bind}) {
        const visitor = bind(actor.doc, id);
        return {flushProgress: visitor.flushProgress, currentFile: target => target === id && visitor.currentFile()};
      }} : {});
      // Save this visit's counters without a meal or another care change.
      (actor || page).develop({stages: [0, 1, 6, 4], minutes: 7, days: 2});
      const before = storage.getItem(key);
      time += 60;
      if (guest) downloads.push(download(page));
      else (native ? page.take : page.transfer).click();
      assert.equal(downloads.length, 1, page.status());
      assert.ok(storage.getItem(key) === before);
      const copy = await fields(downloads[0]);
      assert.equal(copy.savedTime, time);
      assert.equal(copy.lastMealTime, lastMealTime);
      if (guest) assert.equal((await fields(download(open(storage)))).savedTime, savedTime);

      const target = memoryStorage();
      await open(target).importBaby(downloads[0]);
      const energy = open(target).nodes["baby-energy"].dataset;
      assert.deepEqual([energy.energy, energy.brain4], ["27", "18"]);
    });
  }
}

test("an experimental solo transfer needs consent and the current adoption, and reopens as a new saved baby", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const open = (confirm, source = storage) => exportHouse(first, source, {confirm, download: file => downloads.push(file)});
  const house = open();
  assert.ok(house.exportBaby.hidden);
  house.appearance.value = "AB";
  house.add(BABY_NAMES.source);
  let consent = false;
  const page = open(message => {
    assert.match(message, /experimental/);
    return consent;
  });
  assert.equal(page.exportBaby.hidden, false);
  page.exportBaby.click();
  assert.equal(downloads.length, 0);
  page.feed({fullness: 77});
  consent = true;
  page.exportBaby.click();
  assert.equal(downloads.length, 1, page.status());
  assert.equal(downloads[0].name, BABY_NAMES.source + ".baby");
  const bytes = new Uint8Array(await downloads[0].arrayBuffer());
  assert.equal(readBabySave(bytes), BABY_NAMES.source);
  assert.deepEqual(bytes.slice(0x320, 0x330), adoptionUuid(page.list.value));
  assert.equal(readCareFields(bytes).fullness, 77);
  assert.deepEqual(savedBabyCode(bytes), {appearance: "AB", seed: 1, outfit: [], fatness: 25, twins: false});
  assert.ok(savedBabyLayout(bytes));
  const other = memoryStorage();
  await open(() => true, other).importBaby(downloads[0]);
  const imported = open(null, other);
  assert.ok(imported.exportBaby.hidden);
  assert.equal(imported.take.hidden, false);
  assert.equal(imported.nodes["babyz-stock-name"].value, BABY_NAMES.source);
  const stale = open(() => {
    open().switch(first);
    return true;
  });
  stale.exportBaby.click();
  assert.match(stale.status(), /Another tab/);
  assert.equal(downloads.length, 1);

  imported.take.click();
  assert.equal(downloads.length, 2, imported.status());
  const copy = new Uint8Array(await downloads[1].arrayBuffer());
  assert.equal(readBabySave(copy), BABY_NAMES.source);
  assert.equal(downloads[1].name, readBabySave(copy) + ".baby");
});

test("each twin leaves the house in an adopted solo .baby file with its own identity and adoption time", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const adoptedTime = 1_000_000_120;
  let time = adoptedTime - 120;
  const open = () => exportHouse(first, storage,
    {now: () => time, confirm: () => true, download: file => downloads.push(file)});
  const start = open();
  time = adoptedTime;
  start.code("1-bbaa-aaas-gbe", BABY_NAMES.other, BABY_NAMES.source);
  time += 60;
  const page = open();
  const sibling = page.list.options.find(option => option.textContent === BABY_NAMES.source);
  assert.ok(sibling, start.status());
  async function checkExport(current, name, playedAt) {
    const id = current.list.value;
    time += 60;
    current.exportBaby.click();
    assert.equal(downloads.length, 1, current.status());
    const bytes = new Uint8Array(await downloads.pop().arrayBuffer());
    assertAdoptionTimes(bytes, adoptedTime, time, playedAt);
    assert.equal(readBabySave(bytes), name);
    assert.deepEqual(bytes.slice(0x320, 0x330), adoptionUuid(id));
    assert.equal(bytes[0x430], 1);
    assert.equal(savedBabyCode(bytes).twins, false);
  }
  page.play();
  await checkExport(page, BABY_NAMES.other, time);
  page.play();
  await checkExport(page, BABY_NAMES.other, time);
  page.switch(sibling.value);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), sibling.value, page.status());
  await checkExport(open(), BABY_NAMES.source);
});

test("retaking only the first portrait leaves both babies, checksums and the dependent picture intact", async () => {
  const {babyHeadshot} = await import("../../web/babyz/live-models.mjs");
  const source = fullBaby({dependent: true}), dib = babyHeadshot(portraitHouse());
  const start = readBabySaveParts(source).bodyEnd + 9;
  const untouched = source.slice(), picture = new Uint8Array(source.length + 12).subarray(12);
  picture.set(source);
  const result = replaceBabyPortrait(picture, dib, HOUSE_SAVE_BYTES);
  assert.deepEqual(result.slice(0, start), source.slice(0, start));
  assert.equal(new DataView(result.buffer).getUint32(start, true), dib.length);
  assert.deepEqual(result.slice(start + 4, start + 4 + dib.length), dib);
  assert.deepEqual(result.slice(start + 4 + dib.length), source.slice(start + 4 + 3));
  assert.deepEqual(readBabySaveParts(result), readBabySaveParts(source));
  assert.deepEqual(picture, untouched);
  assert.throws(() => replaceBabyPortrait(source, dib.subarray(1), HOUSE_SAVE_BYTES), /portrait/);
  assert.throws(() => replaceBabyPortrait(source, dib, result.length - 1), /large/);
});

test("the Babyz menu previews one baby at a time in the current outfit without starting another visit", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const firstHouse = exportHouse(first, storage);
  firstHouse.appearance.value = "AB";
  firstHouse.add(BABY_NAMES.source);
  const active = storage.getItem(HOUSE_BABY_KEY);
  const page = stockHouse(first), model = portraitHouse();
  const canvas = page.nodes["babyz-stock-portrait"] = {hidden: true, getContext: () => context};
  const frames = [];
  const context = {
    createImageData: (width, height) => ({width, height, data: new Uint8ClampedArray(width * height * 4)}),
    putImageData: frame => frames.push(frame),
  };
  const menu = page.nodes["house-babies"] = {matches: () => false, addEventListener(type, handler) { this[type] = handler; }};
  page.nodes["baby-live"].textContent = JSON.stringify(model);
  page.nodes["baby-eyes"] = {dataset: model.lidColors};
  bound(page, storage);
  assert.equal(frames.length, 0);
  menu.beforetoggle({newState: "open"});
  assert.equal(canvas.hidden, false);
  assert.deepEqual([frames[0].width, frames[0].height], [200, 150]);
  menu.beforetoggle({newState: "closed"});
  page.clothes({worn: ["Top"], diaper: "", socks: ""});
  assert.equal(frames.length, 1);
  menu.beforetoggle({newState: "open"});
  assert.ok(frames[1].data.some((value, i) => !(i % 4) && value === 80));
  assert.notDeepEqual(frames[0].data, frames[1].data);
  const before = babyzEntries(storage);
  page.list.value = first;
  page.list.change();
  assert.equal(frames.length, 3);
  assert.notDeepEqual(frames[2].data, frames[1].data);
  page.list.value = active;
  page.list.change();
  assert.deepEqual(frames[3].data, frames[1].data);
  assert.deepEqual(babyzEntries(storage), before);
  // A second tab can move or remove a baby between opening the menu and picking a name.
  storage.removeItem("babyz:adoption:" + first);
  page.list.value = first;
  page.list.change();
  assert.equal(canvas.hidden, true);
  assert.equal(frames.length, 4);
});

test("a matching import can download a new portrait without changing the kept picture or the regular copy", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const open = (confirm = () => true) => exportHouse(first, storage, {confirm, download: file => downloads.push(file)});
  const house = open();
  assert.equal(house.retake.hidden, true);
  house.appearance.value = "AB";
  house.add(BABY_NAMES.source);
  open().exportBaby.click();
  const source = new Uint8Array(await downloads[0].arrayBuffer());
  const start = readBabySaveParts(source).bodyEnd + 9 + 4;
  source.fill(72, start + 1064);
  await open().importBaby(new File([source], downloads[0].name));
  const cancel = open(message => {
    assert.match(message, /new picture/);
    return false;
  });
  assert.equal(cancel.retake.hidden, false);
  cancel.retake.click();
  assert.equal(downloads.length, 1);
  const room = open();
  room.feed({fatness: 100});
  room.retake.click();
  assert.equal(downloads.length, 2, room.status());
  const fresh = new Uint8Array(await downloads[1].arrayBuffer());
  const photo = bytes => bytes.subarray(readBabySaveParts(bytes).bodyEnd + 9 + 4);
  assert.equal(readCareFields(fresh).fatness, 100);
  assert.ok(photo(fresh).subarray(1064).includes(80));
  open().take.click();
  const kept = new Uint8Array(await downloads[2].arrayBuffer());
  assert.deepEqual(photo(kept), photo(source));
  assert.equal(readBabySave(kept), readBabySave(fresh));
  room.feed({fatness: 25});
  const chooser = room.nodes["babyz-restore-file"];
  chooser.files = [downloads[1]];
  await chooser.change();
  const restored = readKeptBaby(storage, room.list.value).save;
  assert.equal(readCareFields(restored).fatness, 100, room.status());
  assert.deepEqual(photo(restored), photo(source));
});

test("Restore accepts a retake without browser-only spots and keeps the baby's local pattern", async () => {
  const {houseHeadshot} = await import("../../web/babyz/live-models.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => exportHouse(first, storage, {confirm: () => true, download: file => files.push(file)});
  const house = open();
  house.appearance.value = "AB";
  house.add(BABY_NAMES.source);
  open().exportBaby.click();
  const source = new Uint8Array(await files[0].arrayBuffer());
  const picture = bytes => bytes.subarray(readBabySaveParts(bytes).bodyEnd + 9 + 4);
  picture(source).fill(72, 1064);
  await open().importBaby(new File([source], files[0].name));

  const room = open(), live = room.nodes["baby-live"], spots = "1" + hidden.slice(1);
  const outfit = {worn: [], diaper: "White Diaper", socks: ""};
  room.clothes(outfit);
  room.feed({fullness: 72, fatness: 100, chickenPox: 12});
  room.illness({sick: false, spots});
  // The form shows a spot, but this adoption has no paint rows to store its pattern.
  const draw = spots => houseHeadshot(room.doc, {appearance: live.dataset.appearance, seed: Number(live.dataset.seed),
    materials: live.savedMaterials, outfit, fatness: 100, spots});
  assert.ok(draw(spots).subarray(1064).includes(110));
  room.retake.click();
  assert.match(room.status(), /cannot store.*spots/);
  const copy = new Uint8Array(await files[1].arrayBuffer());
  assert.equal(readSavedCare(copy, savedBabyLayout(copy).spotLists).illness.spots, null);
  assert.deepEqual(picture(copy), draw(null));

  room.feed({fullness: 25});
  const chooser = room.nodes["babyz-restore-file"];
  chooser.files = [files[1]];
  await chooser.change();
  const restored = readKeptBaby(storage, room.list.value).save;
  assert.equal(readCareFields(restored).fullness, 72, room.status());
  assert.deepEqual(picture(restored), picture(source));
  assert.equal(open().nodes["baby-energy"].dataset.spots, spots);
});

test("Restore checks a smaller retake with new toy memories and spots and keeps the original picture", async () => {
  const {first, cache, files} = await stockWithSpots(), storage = memoryStorage();
  // XDib::Write can include spare allocation bytes. This retake shrinks even after the body grows.
  const initial = new Uint8Array(await files[0].arrayBuffer());
  const at = readBabySaveParts(initial).bodyEnd + 9, source = new Uint8Array(initial.length + 512);
  source.set(initial);
  new DataView(source.buffer).setUint32(at, source.length - at - 4, true);
  source.fill(72, at + 4 + 1064);
  let agree = true, reloads = 0;
  const prompts = [];
  const open = () => exportHouse(first, storage, {download: file => files.push(file), reload() { reloads++; },
    confirm(text) { prompts.push(text); return agree; }});
  await open().importBaby(new File([source], files[0].name));
  const page = open(), id = page.list.value, chooser = page.nodes["babyz-restore-file"];
  page.nodes["babyz-adoption-cache"].textContent = JSON.stringify(cache);
  const spots = "1" + hidden.slice(1), outfit = {worn: [], diaper: "White Diaper", socks: ""};
  page.clothes(outfit);
  page.feed({fullness: 72, fatness: 100, chickenPox: 12});
  page.illness({sick: false, spots});
  createBabyState(page.doc).rememberToy(-19);
  page.retake.click();
  assert.equal(files[1]?.size, source.length - 512 + 136 + 38, page.status());
  page.travel("Kitchen");
  page.clothes({...outfit, worn: ["White Diaper"]});
  page.feed({fullness: 87, fatness: 25});
  page.illness({sick: false, spots: hidden});
  createBabyState(page.doc).rememberToy(22);
  const before = babyzEntries(storage), visits = reloads;
  chooser.files = [files[1]];
  agree = false;
  await chooser.change();
  assert.match(prompts.at(-1), /original picture/i);
  assert.deepEqual(babyzEntries(storage), before);
  assert.equal(reloads, visits);
  agree = true;
  chooser.files = [files[1]];
  await chooser.change();
  assert.equal(reloads, visits + 1, page.status());
  const {save, room} = readKeptBaby(storage, id);
  assert.deepEqual([room, readCareFields(save).fullness, readCareFields(save).fatness], ["Kitchen", 72, 100]);
  assert.deepEqual(save.slice(at), source.slice(at));
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), outfit);
  assert.equal(JSON.parse(storage.getItem(babyzIllnessKey(id))).spots, spots);
  assert.deepEqual(JSON.parse(storage.getItem(babyzFamiliarKey(id))), [-19]);
});

test("an imported baby's retake restores overlapping accessories put on in reverse slot order", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [], model = portraitHouse();
  // Two contrasting added balls at the same depth. Swapping them changes the visible one.
  const accessory = (kind, art, fill) => ({kind, art, parent: 5, head: false, scales: [1, 1, 12],
    balls: [], paintBalls: [], lines: [], added: [[25, 0, -5, 18, fill, -1, 0, -1, -1]]});
  model.appearances.forms.AB.garmentSizes[5] = 24;
  model.clothing.garments = {
    "White Diaper": {...model.clothing.garments.Top, kind: 1, art: "Clot_DiaperWhite"},
    Hat: accessory(8, "Clot_Hat", 90), Glasses: accessory(12, "Clot_Glasses", 170),
  };
  const open = () => {
    const page = stockHouse(first);
    page.nodes["baby-live"].textContent = JSON.stringify(model);
    page.nodes["babyz-wardrobe"].textContent = JSON.stringify(model.clothing.garments);
    return bound(page, storage, {confirm: () => true, reload() {}, download: file => files.push(file)});
  };
  const source = fullBaby({role: "other", code: "1-bbaa-aaar-gbd"});
  await open().importBaby(new File([source], readBabySave(source) + ".baby"));
  const page = open(), id = page.list.value, chooser = page.nodes["babyz-restore-file"];
  const outfit = {worn: ["White Diaper", "Hat", "Glasses"], diaper: "White Diaper", socks: ""};
  page.feed({fullness: 80});
  page.clothes(outfit);
  page.retake.click();
  page.clothes({...outfit, worn: ["White Diaper", "Glasses", "Hat"]});
  page.retake.click();
  assert.equal(files.length, 2, page.status());
  page.clothes({...outfit, worn: ["White Diaper"]});
  page.feed({fullness: 25});
  chooser.files = [files[1]];
  await chooser.change();
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 80, page.status());
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), outfit);
  // Both copies describe the same clothing slots, so their portraits must agree.
  const picture = bytes => bytes.subarray(readBabySaveParts(bytes).bodyEnd + 9);
  const [forward, reverse] = await Promise.all(files.map(async file => picture(new Uint8Array(await file.arrayBuffer()))));
  assert.ok(Buffer.from(forward).equals(reverse));
});

async function restoreEarlierPicture(model, cacheText, olderMaterials) {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [], prompts = [];
  const open = () => exportHouse(first, storage, {download: file => files.push(file),
    confirm(text) { prompts.push(text); return true; }}, model);
  const source = fullBaby({role: "other", code: "1-bbaa-aaar-gbd", cacheText});
  await open().importBaby(new File([source], readBabySave(source) + ".baby"));
  const page = open(), chooser = page.nodes["babyz-restore-file"], id = page.list.value;
  const outfit = {worn: [], diaper: "White Diaper", socks: ""};
  page.clothes(outfit);
  page.feed({fullness: 80, fatness: 50});
  page.retake.click();
  const modern = new Uint8Array(await files[0].arrayBuffer());
  const {houseHeadshot} = await import("../../web/babyz/live-models.mjs");
  const materials = {...page.nodes["baby-live"].savedMaterials};
  olderMaterials(materials);
  const picture = houseHeadshot(page.doc, {appearance: "AB", seed: 1, outfit, materials, fatness: 50});
  const earlier = replaceBabyPortrait(modern, picture, HOUSE_SAVE_BYTES);
  assert.ok(!Buffer.from(modern).equals(earlier));
  page.feed({fullness: 25});
  const asked = prompts.length;
  const pixel = readBabySaveParts(earlier).bodyEnd + 9 + 4 + 1064;
  for (const bytes of [earlier.with(pixel, earlier[pixel] ^ 1), earlier]) {
    chooser.files = [new File([bytes], files[0].name)];
    await chooser.change();
    assert.equal(prompts.length, asked + Number(bytes === earlier), page.status());
  }
  const {save} = readKeptBaby(storage, id);
  assert.equal(readCareFields(save).fullness, 80);
  assert.deepEqual(save.slice(readBabySaveParts(save).bodyEnd), source.slice(readBabySaveParts(source).bodyEnd));
}

test("Restore checks an earlier retake with the stock tilt and saved lid color", async () => {
  const model = portraitHouse();
  model.actorTilt = {base: -7, referenceBall: 4};
  const packed = Buffer.from(model.frames[1123].frame, "base64");
  packed.writeInt8(64, 7); // The imported facing reference has a quarter turn.
  model.frames[1123].frame = packed.toString("base64");
  const cacheText = ["[Little One]", "AB.lnz", "[Key Balls]", 4, ...Array(11).fill(-1), 0, ""].join("\n");
  await restoreEarlierPicture(model, cacheText, materials => { delete materials.tiltBall; });
});

test("Restore accepts a retake that used stock lid skin with imported eye pairs", async () => {
  const model = portraitHouse();
  model.balls[1].fill = 23;
  const cacheText = "[Little One]\nAB.lnz\n[Key Balls]\n4\n[Eyes]\n2 0\n1 3\n";
  await restoreEarlierPicture(model, cacheText, materials => { delete materials.lidSkinBall; });
});

test("Restore accepts a retake that skipped added balls when one row omitted the texture", async () => {
  const cacheText = ["[Little One]", "AB.lnz", "[Add Ball]", "5 18 -11 -5 47 244 0 0 0 -1 12 8 0",
    "5 28 -21 -5 44 244 0 0 0 -1 8 8 0 -1", ""].join("\n");
  await restoreEarlierPicture(portraitHouse(), cacheText, materials => { delete materials.added; });
});

test("Restore accepts a retake that used stock eye pairs for a baby with two different iris colors", async () => {
  const model = portraitHouse();
  model.balls[1].fill = 23;
  const cacheText = "[Little One]\nAB.lnz\n[Eyes]\n2 0\n1 3\n";
  await restoreEarlierPicture(model, cacheText, materials => { delete materials.eyes; });
});

test("Restore checks old portraits that skipped a referenced move or a repeated target", async () => {
  const model = portraitHouse();
  model.appearances.projection = {ball: 5, choices: [null], geometry: {
    indices: [0, 1, 2, 3, 4, 5], moves: [[5, 0, 0, 0]], percentages: [100],
    frames: {1123: model.frames[1123].frame}, pairs: [],
  }};
  for (const moves of ["5 16 0 0 4", "5 7 0 0\n5 9 0 0"]) {
    const cacheText = ["[Little One]", "AB.lnz", "[Move]", moves, "[Project Ball]", "0 5 75", ""].join("\n");
    await restoreEarlierPicture(model, cacheText, materials => { delete materials.moves; });
  }
});

test("Restore accepts a retake from before a curl could take its radius from the head", async () => {
  const cacheText = ["[Little One]", "AB.lnz", "[Add Ball]", "5 0 -16 -5 47 244 0 0 0 -1 -1 8 0 -1 5", ""].join("\n");
  await restoreEarlierPicture(portraitHouse(), cacheText, materials => { delete materials.added; });
});

test("Restore accepts earlier mouth shapes on either side of the missing bitmap change", async () => {
  const model = portraitHouse();
  const cacheText = ["absent.bmp 0", "[Little One]", "AB.lnz", "[Polygons]", "0 2 5 5 212 212 212 0 -1 -1",
    "[Ballz Info]", ...model.balls.map((ball, i) => (i === 5 ? 105 : ball.fill) + " -1 0 0 -1 0 0 0"), ""].join("\n");
  for (const missing of [false, true]) {
    await restoreEarlierPicture(model, cacheText, materials => {
      assert.deepEqual(materials.polygons, [{vertices: [0, 2, 5, 5], fill: 212}]);
      delete materials.polygons;
      if (missing) materials.textureNames = [null];
    });
  }
});

test("Restore checks the pixels of a retake that skipped remapped stock textures", async () => {
  const model = portraitHouse();
  model.appearances.textureNames = ["B_BLOND1"];
  model.appearances.textures = [{width: 1, height: 1, pixels: Buffer.from([18]).toString("base64"),
    colors: Array.from({length: 256}, (_, i) => i)}];
  const cacheText = ["B_Blond1.bmp 0", "B_Blond1.bmp 1", "[Little One]", "AB.lnz", "[Ballz Info]",
    ...model.balls.map((ball, i) => (i === 5 ? 105 : ball.fill) + " -1 0 0 -1 0 0 " + (i === 5 ? 1 : 0)), ""].join("\n");
  await restoreEarlierPicture(model, cacheText, materials => {
    assert.deepEqual(materials.textureModes, [0, 1]);
    materials.textureNames = ["B_BLOND1", null];
    delete materials.textureModes;
  });
});

test("Restore accepts a retake made before missing bitmaps used the saved fill", async () => {
  const model = portraitHouse();
  const cacheText = ["absent.bmp 0", "[Little One]", "AB.lnz", "[Ballz Info]",
    ...model.balls.map((ball, i) => (i === 5 ? 105 : ball.fill) + " -1 0 0 -1 0 0 0"), ""].join("\n");
  await restoreEarlierPicture(model, cacheText, materials => {
    assert.deepEqual(materials.textureNames, ["ABSENT"]);
    materials.textureNames = [null];
  });
});

test("Restore accepts an older retake with a turning texture and checks its pixels", async () => {
  const model = portraitHouse(), form = model.appearances.forms.AB.form;
  const pixels = Buffer.from(Array.from({length: 32 * 32}, (_, i) => i % 32)).toString("base64");
  form.textures = [{width: 32, height: 32, pixels, colors: Array.from({length: 256}, (_, i) => i)}];
  form.balls[5].texture = 0;
  await restoreEarlierPicture(model, "[Little One]\nAB.lnz\n[No Texture Rotate]\n5\n", materials => {
    assert.deepEqual(materials.fixedTextures, [5]);
    delete materials.fixedTextures;
  });
});

test("Restore recognizes a stock-pose retake made before saved portrait poses and still checks every pixel", async () => {
  const pose = "[Head Shot]\n1123\n0\n0\n0\n0\n0\n0\n22, 50\n-18, 18\n-1, 0\n";
  await restoreEarlierPicture(portraitHouse(), pose, materials => {
    assert.equal(materials.headShot.number, 1123);
    delete materials.headShot;
  });
});

test("Restore verifies a larger retake against its own care and refuses changes to either picture", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [], prompts = [];
  const open = () => exportHouse(first, storage, {download: file => files.push(file),
    confirm(text) { prompts.push(text); return true; }});
  // With no UUID even an otherwise valid retake cannot prove a change of name.
  const source = fullBaby({role: "other", code: "1-bbaa-aaar-gbd", dependent: true, uuid: new Uint8Array(16)});
  await open().importBaby(new File([source], readBabySave(source) + ".baby"));
  const page = open(), id = page.list.value, chooser = page.nodes["babyz-restore-file"];
  page.feed({fullness: 82, fatness: 100});
  page.retake.click();
  assert.ok(files[0]?.size > source.length, page.status());
  const fresh = new Uint8Array(await files[0].arrayBuffer()), start = readBabySaveParts(fresh).bodyEnd + 9 + 4;
  page.feed({fullness: 39, fatness: 0});
  const before = babyzEntries(storage), asked = prompts.length;
  for (const changed of [
    fresh.with(start + 1064, fresh[start + 1064] ^ 1), fresh.with(start + 4, 99),
    fresh.with(-1, fresh.at(-1) ^ 1), editCareFields(fresh, {fatness: 0}), renameBabySave(fresh, BABY_NAMES.source),
  ]) {
    chooser.files = [new File([changed], files[0].name)];
    await chooser.change();
    assert.equal(prompts.length, asked, page.status());
    assert.deepEqual(babyzEntries(storage), before);
  }
  chooser.files = [files[0]];
  await chooser.change();
  assert.equal(prompts.length, asked + 1, page.status());
  const {save} = readKeptBaby(storage, id);
  assert.equal(readCareFields(save).fullness, 82);
  assert.deepEqual(save.slice(start - 4), source.slice(start - 4));
});

test("a second long stock name keeps a free twelve-byte download name without claiming another book", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const open = () => exportHouse(first, storage, {confirm: () => true, download: file => downloads.push(file)});
  const name = BABY_NAMES.source.repeat(3), stem = name.slice(0, 10);
  assert.equal(name.length, 12);
  const house = open();
  house.appearance.value = "AB";
  house.add(name);
  open().exportBaby.click();
  assert.equal(downloads[0].name, name + ".baby");
  const book = stem.toUpperCase() + " 2";
  keepBook(storage, book, []);
  const before = storage.getItem(bookKey(book));
  await open().importBaby(downloads[0]);
  const imported = open(), expected = stem + " 3";
  assert.equal(imported.nodes["babyz-stock-name"].value, expected);
  imported.take.click();
  assert.equal(downloads[1].name, expected + ".baby");
  assert.equal(readBabySave(new Uint8Array(await downloads[1].arrayBuffer())), expected);
  assert.equal(storage.getItem(bookKey(book)), before);
});

async function portableAdoption(kind = "code") {
  const first = await sha256(authoredBaby()), from = memoryStorage(), downloads = [];
  const open = (storage, options) => bound(withSpeech(stockHouse(first)), storage, {
    random: () => 4, reload() {}, confirm: () => true, download: file => downloads.push(file), ...options,
  });
  const start = open(from);
  if (kind === "first") start.rename(BABY_NAMES.other);
  else if (kind === "code") start.code("1-bbaa-aaar-gbd", BABY_NAMES.other);
  else start.add(BABY_NAMES.other);
  const page = open(from), id = page.list.value;
  page.travel("Kitchen");
  page.feed({energy: 82, fullness: 76});
  page.develop({stages: [7, 4, 1, 7], minutes: 15, days: 10});
  page.diaper(1);
  page.illness({sick: true, spots: visible});
  page.favorite(112);
  page.toy(92, 333);
  createBabyState(page.doc).rememberToy(138);
  page.clothes({worn: ["White Diaper", "Hat"], diaper: "White Diaper", socks: "Socks"});
  page.learn(learned);
  keepBook(from, BABY_NAMES.other, [{photo: null, caption: "Private caption"}]);
  from.setItem("babyz:area", "Kitchen");
  from.setItem("babyz:sound", "Private settings");
  assert.equal(page.transfer.disabled, false);
  page.transfer.click();
  assert.equal(downloads.length, 1, page.status());
  return {open, from, page, first, file: downloads[0], id};
}

function fileManagerHouse(first, storage, {adoptionCache, dictionary, ...options} = {}) {
  const page = withSpeech(stockHouse(first));
  if (dictionary) page.nodes["babyz-voice-words"].textContent = JSON.stringify(dictionary);
  if (adoptionCache) page.nodes["babyz-adoption-cache"] = {textContent: JSON.stringify(adoptionCache)};
  page.doc.location = {protocol: "https:"};
  page.reloads = 0;
  return bound(page, storage, {getIndexedDB: () => ({}), bindFiles(doc, {house}) { page.files = house; },
    reload() { page.reloads++; }, confirm: () => true, ...options});
}

async function damagedHouseImport() {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const page = fileManagerHouse(first, storage), bytes = fullBaby({role: "source"});
  page.feed({fullness: 73});
  page.travel("Kitchen");
  const {id} = await page.files.add(new File([bytes], readBabySave(bytes) + ".baby"));
  const key = babyzBabyKey(id), original = storage.getItem(key);
  storage.setItem(key, "{");
  return {first, storage, id, key, original};
}

test("File Manager downloads healthy babies when an unreadable house import prevents Back Up", async () => {
  const {first, storage, id, key} = await damagedHouseImport();
  const other = fullBaby({role: "other"}), visitor = await sha256(other);
  keepBaby(storage, visitor, {save: other, room: "Kitchen"});
  storage.setItem(IMPORT_PREFIX + visitor, "AB");
  storage.setItem("babyz:grandma:" + visitor, "1");
  keepBook(storage, BABY_NAMES.kept, [{caption: "At home", photo: null}]);
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const reads = new Map(), read = storage.getItem;
  storage.getItem = name => {
    reads.set(name, (reads.get(name) ?? 0) + 1);
    return read(name);
  };
  await assert.rejects(exportBabyzBackup({storage, houseFirst: first}), /imported baby cannot be read.*File Manager/);
  for (const name of [key, babyzBabyKey(visitor), bookKey(BABY_NAMES.kept)]) assert.equal(reads.get(name), 1);
  storage.getItem = read;
  const files = [], page = fileManagerHouse(first, storage, {download: file => files.push(file)});
  await page.nodes["babyz-back-up"].click();
  assert.match(page.status(), /imported baby cannot be read.*File Manager/);
  assert.equal(files.length, 0);
  const rows = page.files.list();
  assert.equal(rows.some(row => row.id === id), false);
  const kept = page.files.read(rows.find(row => row.current)).file;
  assert.equal(JSON.parse(await kept.text()).baby.care.fullness, 73);
  const away = page.files.read(rows.find(row => row.away)).file;
  assert.deepEqual(new Uint8Array(await away.arrayBuffer()), other);
  assert.equal(storage.getItem(key), "{");
  assert.equal(storage.getItem(HOUSE_BABY_KEY), null);
});

test("an unreadable selected import leaves the first baby untouched until Switch Baby or Bring Home", async () => {
  for (const visiting of [false, true]) {
    const {first, storage, id, key} = await damagedHouseImport();
    const marker = "babyz:grandma:" + first, session = memoryStorage(), liveVisits = new Map();
    if (visiting) storage.setItem(marker, "1");
    storage.setItem(HOUSE_BABY_KEY, id);
    const before = babyzEntries(storage);
    const writes = [], write = storage.setItem;
    storage.setItem = (key, value) => {
      writes.push(key);
      write(key, value);
    };
    const page = fileManagerHouse(first, storage, {session, liveVisits});
    assert.match(page.status(), visiting ? /unsaved preview.*Bring Home/ : /unsaved preview.*Switch Baby/);
    assert.equal(page.list.disabled, visiting);
    assert.equal(page.bring.disabled, !visiting);
    assert.equal(page.send.disabled, true);
    assert.equal(page.transfer.disabled, true);
    assert.equal(page.nodes["babyz-stock-form"].button.disabled, true);
    assert.equal(liveVisits.size, 0);
    page.rename(BABY_NAMES.other);
    page.add(BABY_NAMES.visitor);
    page.feed({fullness: 18});
    page.travel("Attic");
    page.diaper(1);
    page.clothes({worn: ["Socks"]});
    page.develop({stages: [1, 2, 3, 4], minutes: 91, days: 7});
    assert.deepEqual(writes, []);
    assert.deepEqual(babyzEntries(storage), before);
    if (visiting) {
      page.away.value = first;
      page.bring.click();
    } else page.switch(first);
    assert.equal(page.reloads, 1, page.status());
    assert.deepEqual(babyzEntries(storage), before.filter(([name]) => name !== marker && name !== HOUSE_BABY_KEY));
    assert.equal(session.getItem("babyz:house-minute"), null);
    const resumed = fileManagerHouse(first, storage, {session});
    assert.equal(resumed.list.value, first);
    assert.equal(resumed.nodes["babyz-storage"].dataset.room, "Kitchen");
    assert.equal(resumed.nodes["baby-care"].dataset.fullness, "73");
    assert.equal(resumed.files.list().find(row => row.current).id, first);
    assert.equal(storage.getItem(key), "{");
  }
});

test("Restore recovers an unreadable selection without first saving a new starter", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {first, storage, id, key, original} = await damagedHouseImport();
  storage.setItem(key, original);
  storage.setItem(HOUSE_BABY_KEY, id);
  const {file} = await exportBabyzBackup({storage, houseFirst: first});
  const target = memoryStorage([[HOUSE_BABY_KEY, id], [IMPORT_PREFIX + id, storage.getItem(IMPORT_PREFIX + id)]]);
  const before = babyzEntries(target), page = fileManagerHouse(first, target);
  assert.equal(page.list.disabled, true);
  assert.equal(page.bring.disabled, true);
  assert.match(page.status(), /unsaved preview.*Restore/);
  assert.deepEqual(babyzEntries(target), before);
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.equal(target.getItem(key), original);
  assert.equal(fileManagerHouse(first, target).list.value, id);
});

test("an unreadable selection cannot replace a repaired baby or a newer choice in another tab", async () => {
  const {first, storage, id, key, original} = await damagedHouseImport();
  storage.setItem(HOUSE_BABY_KEY, id);
  for (const change of [
    target => target.setItem(key, original),
    target => target.removeItem(HOUSE_BABY_KEY),
    target => target.setItem(HOUSE_PLAYMATES_KEY, JSON.stringify({active: id, ids: [first]})),
    target => target.setItem("babyz:grandma:" + first, "1"),
  ]) {
    const target = memoryStorage(babyzEntries(storage)), page = fileManagerHouse(first, target);
    change(target);
    const changed = babyzEntries(target);
    page.switch(first);
    assert.equal(page.reloads, 0);
    assert.match(page.status(), /[Rr]eload/);
    assert.deepEqual(babyzEntries(target), changed);
  }
});

test("a refused return after an unreadable selection keeps the visit and group together", async () => {
  const {first, storage, id} = await damagedHouseImport();
  const marker = "babyz:grandma:" + first;
  storage.setItem(HOUSE_BABY_KEY, id);
  storage.setItem(HOUSE_PLAYMATES_KEY, JSON.stringify({active: id, ids: [first]}));
  storage.setItem(marker, "1");
  const before = babyzEntries(storage), page = fileManagerHouse(first, storage);
  const remove = storage.removeItem;
  storage.removeItem = key => {
    if (key === HOUSE_BABY_KEY) throw new Error("Storage refused");
    remove(key);
  };
  page.away.value = first;
  page.bring.click();
  assert.match(page.status(), /Storage refused/);
  assert.equal(page.reloads, 0);
  assert.deepEqual(babyzEntries(storage), before);
});

test("unrecognized saved portraits warn on import and download without preventing a backup", async () => {
  const first = await sha256(authoredBaby()), prompts = [];
  const page = fileManagerHouse(first, memoryStorage(), {confirm(message) { prompts.push(message); return true; }});
  const bytes = fullBaby({role: "source", dependent: true});
  // A native file awaiting adoption must keep that status, even when backed up through the house.
  bytes[0x430] = 0;
  new DataView(bytes.buffer).setUint16(0x31c, babySaveHeaderSum(bytes), true);
  const member = await page.files.add(new File([bytes], readBabySave(bytes) + ".baby"));
  const {file, done} = page.files.read(page.files.list().find(row => row.id === member.id));
  for (const message of [prompts[0], done]) assert.match(message, /portrait.*original game may not open/);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
});

test("File Manager adds original babies and adoptions to the roster and leaves the current baby in play", async () => {
  const {file, first} = await portableAdoption("first");
  const choices = [], storage = memoryStorage();
  const page = fileManagerHouse(first, storage, {bindPlaymates: () => ({
    addChoice(id, name) { choices.push({id, name}); }, flushProgress() {}, stop() {},
  })});
  const bytes = fullBaby({role: "source"});
  const fresh = await page.files.add(new File([bytes], readBabySaveParts(bytes).name + ".baby"));
  const adoption = await page.files.add(file);
  assert.deepEqual(choices, [fresh, adoption]);
  assert.equal(page.list.options.length, 3);
  assert.equal(page.list.value, first);
  assert.equal(page.reloads, 0);
  const rows = page.files.list();
  const home = rows.find(row => row.current);
  const saved = rows.find(row => row.id === fresh.id);
  const added = rows.find(row => row.id === adoption.id);
  assert.equal(home.id, first);
  assert.equal(saved.native, true);
  assert.equal(added.native, false);
  const copied = page.files.read(saved).file;
  assert.equal(copied.name, readBabySave(bytes) + ".baby");
  assert.deepEqual(new Uint8Array(await copied.arrayBuffer()), bytes);
  const transfer = JSON.parse(await page.files.read(added).file.text());
  assert.equal(transfer.baby.name, adoption.name);
  assert.notEqual(transfer.id, added.id);
  page.feed({fullness: 74});
  assert.equal(JSON.parse(await page.files.read(home).file.text()).baby.care.fullness, 74);
  await assert.rejects(page.files.add(file), /already has/);
  assert.equal(page.reloads, 0);
  page.files.play(saved);
  assert.equal(page.reloads, 1);
  const switched = fileManagerHouse(first, storage);
  assert.equal(switched.list.value, fresh.id);
  switched.feed({fullness: 63});
  const download = switched.files.read(saved).file;
  assert.equal(readCareFields(new Uint8Array(await download.arrayBuffer())).fullness, 63);
  switched.send.click();
  const visit = fileManagerHouse(first, storage);
  const away = visit.files.list().find(row => row.away);
  assert.equal(away.id, fresh.id);
  assert.throws(() => visit.files.play(saved));
  assert.equal(visit.reloads, 0);
  assert.equal(readCareFields(new Uint8Array(await visit.files.read(away).file.arrayBuffer())).fullness, 63);
  visit.files.play(away);
  assert.equal(visit.reloads, 1);
  const back = fileManagerHouse(first, storage);
  assert.equal(back.list.value, fresh.id);
  assert.equal(back.files.list().some(row => row.away), false);
});

test("a refused, incomplete or cancelled File Manager upload leaves the active household intact", async () => {
  const {file, first} = await portableAdoption("first");
  const storage = memoryStorage();
  const page = fileManagerHouse(first, storage, {confirm: () => false});
  const before = [...storage.values];
  const names = [], identify = name => names.push(name);
  assert.equal(await page.files.add(file, identify), null);
  const save = authoredBaby({role: "visitor"});
  assert.equal(await page.files.add(new File([save], BABY_NAMES.source + ".baby"), identify), null);
  await assert.rejects(page.files.add(new File([authoredBaby().slice(0, 8)], BABY_NAMES.source + ".baby")));
  assert.deepEqual(names, [JSON.parse(await file.text()).baby.name, readBabySave(save)]);
  assert.deepEqual([...storage.values], before);
  assert.equal(page.list.value, first);
  assert.equal(page.reloads, 0);
  assert.equal(page.nodes["babyz-stock-import"].disabled, false);
});

test("an import stops when another tab fills the last backup slot during confirmation", async () => {
  const {BABYZ_BACKUP_LIMITS, exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const last = authoredBaby({role: "visitor"}), id = await sha256(last);
  const source = authoredBaby({role: "source"}), file = new File([source], readBabySave(source) + ".baby");
  const start = fileManagerHouse(first, storage);
  for (let i = 1; i < BABYZ_BACKUP_LIMITS.babies; i++) await start.files.add(file);
  let before;
  const page = fileManagerHouse(first, storage, {confirm() {
    keepBaby(storage, id, {room: "Nursery", save: last});
    storage.setItem(IMPORT_PREFIX + id, "AB");
    before = new Map(storage.values);
    return true;
  }});
  await page.importBaby(file);
  assert.match(page.status(), /maximum.*saved babies/);
  assert.equal(page.reloads, 0);
  assert.deepEqual(storage.values, before);
  const backup = await exportBabyzBackup({storage, houseFirst: first});
  assert.equal(backup.babies, BABYZ_BACKUP_LIMITS.babies);
});

test("File Manager identifies the uploaded baby's book before confirming a numbered name", async () => {
  const {file, first} = await portableAdoption();
  const save = fullBaby({role: "other"}), name = readBabySave(save);
  for (const input of [new File([save], BABY_NAMES.source + ".baby"), file]) {
    const storage = memoryStorage(), names = [];
    const pages = [{caption: "Existing pages", photo: null}];
    keepBook(storage, name.toUpperCase(), pages);
    const page = fileManagerHouse(first, storage, {confirm() {
      assert.deepEqual(names, [name]);
      return true;
    }});
    const added = await page.files.add(input, original => names.push(original));
    assert.equal(added.name, name + " 2");
    assert.deepEqual(loadBook(storage, name), pages);
    assert.deepEqual(loadBook(storage, added.name), []);
  }
});

test("a Babyz Reframed adoption carries just one baby into an occupied house", async () => {
  for (const kind of ["first", "another", "code"]) {
    const {open, from, page, first, file, id} = await portableAdoption(kind);
    assert.match(file.name, /\.babyz\.json$/);
    const text = await file.text();
    for (const other of [id, "Private caption", "Private settings", "1-bbaa-aaar-gbd", BABY_NAMES.kept]) {
      assert.ok(!text.includes(other));
    }
    const target = memoryStorage([["babyz:area", "Attic"]]);
    const receiving = open(target);
    receiving.feed({fullness: 45});
    const kept = target.getItem("babyz:adoption:" + first);
    await receiving.importBaby(file);
    const baby = open(target), key = baby.list.value;
    assert.notEqual(key, first, receiving.status());
    assert.notEqual(key, id);
    assert.equal(baby.list.options.length, 2);
    assert.equal(target.getItem("babyz:area"), "Attic");
    assert.equal(target.getItem("babyz:adoption:" + first), kept);
    assert.equal(target.getItem(bookKey(BABY_NAMES.other)), null);
    const panel = baby.nodes["babyz-storage"];
    assert.deepEqual(panel.attitudes, page.nodes["babyz-storage"].attitudes);
    assert.equal(panel.dataset.development, "7,4,1,7");
    assert.equal(panel.dataset.room, "Kitchen");
    assert.equal(panel.dataset.favoriteFood, "112");
    assert.equal(panel.dataset.favoriteToy, "92");
    assert.equal(panel.dataset.favoriteToyTime, "333");
    assert.equal(createBabyState(baby.doc).spriteAssociations.get(138), 0);
    assert.equal(panel.dataset.dislikedFoods, kind === "first" ? undefined : "109");
    assert.equal(panel.dataset.loadType, kind === "first" ? undefined : "2");
    assert.deepEqual(JSON.parse(panel.dataset.wordStrengthChanges), scores);
    const live = baby.nodes["baby-live"].dataset;
    assert.equal(live.seed, kind === "code" ? "1" : undefined);
    assert.deepEqual(live, open(from).nodes["baby-live"].dataset);
    assert.equal(baby.nodes["baby-care"].dataset.fullness, "76");
    assert.equal(baby.nodes["baby-energy"].dataset.energy, "82");
    assert.equal(baby.nodes["baby-energy"].dataset.spots, visible);
    assert.equal(baby.nodes["held-audio"].dataset.diaperStatus, "1");
    assert.equal(baby.take.hidden, true);
    baby.rename(BABY_NAMES.source);
    const again = open(target);
    await again.importBaby(file);
    assert.match(again.status(), /already/);
    assert.equal(open(target).list.options.length, 2);
  }
});

function fullStore(storage) {
  const write = storage.setItem;
  storage.setItem = () => { throw new DOMException("No space", "QuotaExceededError"); };
  return write;
}

test("quota rescue downloads the latest adoption and keeps the browser save retryable", async () => {
  const {open, first} = await portableAdoption();
  const storage = memoryStorage(), downloads = [];
  const page = open(storage, {download: item => downloads.push(item)});
  const before = [...storage.values], write = fullStore(storage);
  page.feed({fullness: 78});
  page.clothes({worn: ["White Diaper", "Hat"], diaper: "White Diaper", socks: "Socks"});
  page.develop(speechStage);
  page.learn(learned);
  page.transfer.click();
  assert.equal(downloads.length, 1, page.status());
  assert.match(page.status(), /storage.*full/i);
  const copy = JSON.parse(await downloads[0].text());
  assert.equal(copy.baby.care.fullness, 78);
  assert.deepEqual(copy.clothes.worn, ["White Diaper", "Hat"]);
  assert.deepEqual(copy.words, scores);
  assert.deepEqual([...storage.values], before);
  storage.setItem = write;
  page.transfer.click();
  assert.equal(downloads.length, 2, page.status());
  assert.equal(JSON.parse(storage.getItem("babyz:adoption:" + first)).care.fullness, 78);
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(first))), copy.clothes);
});

test("quota rescue in File Manager rechecks the selected baby before downloading", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  fileManagerHouse(first, storage).add(BABY_NAMES.other);
  const page = fileManagerHouse(first, storage);
  const member = page.files.list().find(row => row.current);
  const write = fullStore(storage);
  page.feed({fullness: 74});
  const {file, done} = page.files.read(member);
  assert.match(done, /storage.*full/i);
  assert.equal(JSON.parse(await file.text()).baby.care.fullness, 74);
  write(HOUSE_BABY_KEY, first);
  assert.throws(() => page.files.read(member), /Another tab/);
});

test("a Babyz Reframed adoption retries an unsaved meal and rechecks the selected baby at confirmation", async () => {
  const {open, first, file} = await portableAdoption();
  const storage = memoryStorage(), downloads = [];
  const page = open(storage, {download: item => downloads.push(item)});
  const set = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === "babyz:adoption:" + first) throw new Error("quota");
    set(key, value);
  };
  page.feed({fullness: 78});
  page.transfer.click();
  assert.equal(downloads.length, 0);
  assert.match(page.status(), /quota/);
  storage.setItem = set;
  page.transfer.click();
  assert.equal(JSON.parse(await downloads[0].text()).baby.care.fullness, 78);

  let changed;
  const receiver = open(storage, {confirm() {
    open(storage).add(BABY_NAMES.source);
    changed = [...storage.values];
    return true;
  }});
  await receiver.importBaby(file);
  assert.match(receiver.status(), /Another tab/);
  assert.deepEqual([...storage.values], changed);
  assert.equal(open(storage).nodes["babyz-stock-name"].value, BABY_NAMES.source);
});

test("a Babyz Reframed adoption rejects unrelated data and invalid progress before confirmation", async () => {
  const {open, file} = await portableAdoption();
  let prompts = 0;
  const storage = memoryStorage(), page = open(storage, {confirm() { prompts++; return true; }});
  const before = [...storage.values];
  for (const damage of [
    data => data.version++,
    data => data.id = "short",
    data => data.book = [],
    data => data.baby.name = "../",
    data => data.baby.care.fullness = -1,
    data => data.development.stages[0] = 10,
    data => data.development.notes = "",
    data => data.illness.spots = "0",
    data => data.diaper = 2,
    data => data.favoriteFood = {concept: 117, time: 20},
    data => data.favoriteFood = {concept: 111},
    data => data.favoriteFood = {concept: -1, time: -1},
    data => data.favoriteFood = {concept: 108, time: 0x80000000},
    data => data.favoriteFood = {concept: 111, time: 10, extra: 0},
    data => data.favoriteToy.time = -1,
    data => data.familiar = [0],
    data => data.familiar = [9, 9],
    data => data.familiar = [32768],
    data => data.familiar = "123",
    data => data.clothes.worn.push("missing"),
    data => data.words[0][1].reverse(),
    data => data.words.push(data.words[0]),
  ]) {
    const data = JSON.parse(await file.text());
    damage(data);
    await page.importBaby(new File([JSON.stringify(data)], file.name));
    assert.match(page.status(), /Could not import/);
    assert.deepEqual([...storage.values], before);
  }
  await page.importBaby({name: file.name, size: 65537, arrayBuffer: () => assert.fail("Read oversized file")});
  assert.match(page.status(), /64 KiB/);
  assert.equal(prompts, 0);
});

test("a Reframed adoption keeps its identity under a confirmed name separate from visitors and books", async () => {
  const {open, first, file} = await portableAdoption();
  const {id, baby, clothes} = JSON.parse(await file.text()), storage = memoryStorage();
  open(storage).add(baby.name.toUpperCase());
  const visitor = open(storage), away = visitor.list.value;
  visitor.send.click();
  const book = baby.name.toUpperCase() + " 2", name = baby.name + " 3";
  const pages = [{photo: null, caption: "Left at home"}];
  keepBook(storage, book, pages);
  const prompts = [], page = open(storage, {confirm(message) { prompts.push(message); return true; }});
  assert.equal(page.list.value, first);
  const kept = storage.getItem("babyz:adoption:" + away);
  await page.importBaby(file);
  assert.equal(prompts.length, 1);
  assert.ok(prompts[0].includes(baby.name) && prompts[0].includes(name));
  assert.equal(storage.getItem(HOUSE_BABY_KEY), id, page.status());
  assert.deepEqual(JSON.parse(storage.getItem("babyz:adoption:" + id)), {...baby, name});
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), clothes);
  assert.equal(storage.getItem("babyz:adoption:" + away), kept);
  assert.deepEqual(loadBook(storage, book), pages);
  assert.equal(storage.getItem(bookKey(name)), null);
  const again = open(storage, {confirm: assert.fail});
  await again.importBaby(file);
  assert.match(again.status(), /already has/);
});

test("File Manager shortens a numbered Reframed name without splitting a character or claiming a book", async () => {
  const {first, file} = await portableAdoption();
  const data = JSON.parse(await file.text()), stem = BABY_NAMES.source.repeat(3);
  const long = BABY_NAMES.source.repeat(63);
  for (const [name, prefix] of [[stem, stem.slice(0, 10)], [long + "\u{1f427}" + stem[0], long]]) {
    const storage = memoryStorage(), page = fileManagerHouse(first, storage);
    const book = name.toUpperCase(), text = keepBook(storage, book, []);
    data.baby.name = name;
    const added = await page.files.add(new File([JSON.stringify(data)], file.name));
    assert.deepEqual(added, {id: data.id, name: prefix + " 2"});
    assert.equal(page.list.value, first);
    assert.equal(storage.getItem(bookKey(book)), text);
  }
});

test("a numbered adoption rechecks the exact name and identity after confirmation", async () => {
  const {open, file} = await portableAdoption();
  const {id, baby} = JSON.parse(await file.text());
  for (const mode of ["book", "progress"]) {
    const storage = memoryStorage();
    keepBook(storage, baby.name, []);
    let before;
    const page = open(storage, {confirm() {
      if (mode === "book") keepBook(storage, baby.name + " 2", []);
      else storage.setItem(babyzFavoriteFoodKey(id), "110");
      before = [...storage.values];
      return true;
    }});
    await page.importBaby(file);
    assert.match(page.status(), mode === "book" ? /separate Baby Book/ : /already has/);
    assert.deepEqual([...storage.values], before);
  }
});

test("a Reframed adoption cannot take the starter's roster or native identity", async () => {
  const {open, first, file} = await portableAdoption();
  const data = JSON.parse(await file.text()), storage = memoryStorage();
  open(storage).rename(data.baby.name);
  const page = open(storage, {confirm: assert.fail});
  const before = [...storage.values];
  for (const id of [first, JSON.parse(storage.getItem("babyz:adoption:" + first)).nativeId]) {
    await page.importBaby(new File([JSON.stringify({...data, id})], file.name));
    assert.match(page.status(), /already has/);
    assert.deepEqual([...storage.values], before);
  }
});

test("a Babyz Reframed adoption handles cancellation, incomplete writes and stale tabs", async () => {
  const {open, first, file} = await portableAdoption();
  for (const mode of ["cancel", "write", "selection", "stale"]) {
    const storage = memoryStorage(), page = open(storage, {confirm: () => mode !== "cancel"});
    keepBook(storage, BABY_NAMES.other, [{photo: null, caption: ""}]);
    if (mode === "stale") open(storage).feed({fullness: 92});
    const before = [...storage.values];
    const set = storage.setItem;
    storage.setItem = (key, value) => {
      if ((mode === "write" && key.startsWith("babyz:clothes:")) || (mode === "selection" && key === HOUSE_BABY_KEY)) {
        throw new Error("quota");
      }
      set(key, value);
    };
    await page.importBaby(file);
    assert.match(page.status(), mode === "cancel" ? /cancelled/ : mode === "stale" ? /Another tab/ : /quota/);
    assert.deepEqual([...storage.values], before);
    assert.equal(open(storage).list.value, first);
  }
});

test("two matching caches can identify the stock form of an import without an adoption code", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), restored = memoryStorage(), files = [];
  const messages = [];
  const open = target => bound(stockHouse(first), target, {reload() {},
    confirm(message) { messages.push(message); return true; }, download: value => files.push(value)});
  const bytes = fullBaby({role: "other", code: "", savedSeed: 20,
    cacheText: "[Little one]\r\nbrbx.lnz ; form\r\n[256 Eyelid Color]\r\n51\r\n"});
  const name = readBabySaveParts(bytes).name;
  await open(storage).importBaby(new File([bytes], name + ".baby"));
  assert.match(messages[0], /the BRBX model/);
  assert.deepEqual(readKeptBaby(storage, storage.getItem(HOUSE_BABY_KEY)).save, bytes);
  const loaded = open(storage);
  assert.equal(loaded.appearance.value, "BRBX");
  assert.equal(loaded.nodes["baby-live"].dataset.seed, "20");
  assert.equal(loaded.nodes["baby-live"].savedMaterials.lid, 51);
  loaded.take.click();
  const copy = new Uint8Array(await files[0].arrayBuffer());
  assert.equal(savedBabyCode(copy), null);
  assert.equal(readBabySaveParts(copy).name, name);
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  const again = open(restored);
  assert.equal(again.nodes["baby-live"].savedMaterials.lid, 51);
  again.appearance.value = "AGX";
  again.rename(name);
  const changed = open(restored);
  assert.equal(changed.nodes["baby-live"].dataset.seed, undefined);
  assert.equal(changed.nodes["baby-live"].savedMaterials, undefined);
});

test("different appearance records can agree on a stock form without sharing drawing rows", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), restored = memoryStorage();
  const messages = [], files = [];
  const bytes = fullBaby({role: "other", code: "", savedSeed: 20, matchingCaches: false,
    cacheText: "[Little one]\nAB.LNZ\n[256 Eyelid Color]\n51\n[Thin/Fat]\n5 -6 12\n",
    editBody(body) {
      const data = Buffer.from(body), colors = 0xe10 - 0x435;
      data.write("ab.lnz\n[256 Eyelid Color]\n73\n", data.lastIndexOf("AB.LNZ"));
      data[colors] = 1;
      data.writeInt32LE(76, colors + 2);
      data[colors + 10] = 1;
      data.writeInt32LE(37, colors + 10 + 645 + 4 + 15 * 4 + 4);
      return data;
    }});
  const home = fileManagerHouse(first, storage, {confirm(message) { messages.push(message); return true; }});
  home.appearance.value = "AGX";
  const {id} = await home.files.add(new File([bytes], readBabySave(bytes) + ".baby"));
  assert.match(messages[0], /the AB model/);
  const member = home.files.list().find(row => row.id === id);
  assert.deepEqual(new Uint8Array(await home.files.read(member).file.arrayBuffer()), bytes);
  home.files.play(member);
  function check(page) {
    const live = page.nodes["baby-live"];
    assert.equal(page.appearance.value, "AB");
    assert.equal(live.dataset.seed, "20");
    assert.deepEqual(live.savedMaterials, {form: "AB", lid: 76, fills: [37]});
  }
  check(fileManagerHouse(first, storage));
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  const again = fileManagerHouse(first, restored, {download: value => files.push(value)});
  check(again);
  again.take.click();
  const copy = new Uint8Array(await files[0].arrayBuffer()), end = savedBabyLayout(bytes).wardrobeAt[0];
  assert.equal(savedBabyCode(copy), null);
  assert.deepEqual(copy.slice(0xe10, end), bytes.slice(0xe10, end));
});

test("each appearance record needs one matching stock filename and cannot override the adoption code", async () => {
  const first = await sha256(authoredBaby());
  for (const [hint, second = hint, code = ""] of [
    ["other.lnz"], ["folder/AB.LNZ"], ["..\\BRBX.lnz"], ["AB.LNZ\nBB.LNZ"], ["AB.LNZ\n[Little one]"],
    ["AB.LNZ", ""], ["AG.LNZ", "AB.LNZ"], ["AB.LNZ", "folder/AB.LNZ"], ["ZZ.lnz", "zz.LNZ"],
    ["AB.LNZ", "AB.LNZ\nAB.LNZ"], ["AB.LNZ", "AB.LNZ\n[Little one]\nAB.LNZ"],
    ["AB.LNZ", "AB.LNZ", "9-jdbc-daem-dgd"], ["AB.LNZ", "ab.lnz", "9-jdbc-daem-dgd"],
  ]) {
    const storage = memoryStorage(), open = () => bound(stockHouse(first), storage, {reload() {}, confirm: () => true});
    const bytes = fullBaby({role: "other", code, savedSeed: 20,
      cacheText: "[Little one]\n" + hint + "\n[256 Eyelid Color]\n51\n",
      editBody(body) {
        if (hint === second) return body;
        const at = Buffer.from(body).lastIndexOf(hint);
        return Buffer.concat([body.subarray(0, at), Buffer.from(second), body.subarray(at + hint.length)]);
      }});
    const page = open();
    page.appearance.value = "AGX";
    await page.importBaby(new File([bytes], readBabySaveParts(bytes).name + ".baby"));
    const loaded = open();
    assert.equal(loaded.appearance.value, code ? "BRB" : "AGX", [hint, second].join(" / "));
    if (!code) assert.equal(loaded.nodes["baby-live"].savedMaterials, undefined);
  }
});

test("an imported baby's saved variation seed follows its original appearance through a backup", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby());
  // A zero code prefix originally asked for a draw. A nonzero prefix can also differ from the saved seed.
  for (const [code, appearance] of [["0-bbaa-aaaq-gbd", "AB"], ["9-jdbc-daem-dgd", "BRB"]]) {
    const storage = memoryStorage(), restored = memoryStorage(), downloads = [];
    const open = target => bound(stockHouse(first), target, {reload() {}, confirm: () => true,
      download: file => downloads.push(file)});
    const bytes = fullBaby({role: "other", code, savedSeed: 20, loadType: 3});
    await open(storage).importBaby(new File([bytes], readBabySaveParts(bytes).name + ".baby"));
    const imported = open(storage);
    assert.equal(imported.transfer.hidden, true);
    assert.equal(imported.nodes["baby-live"].dataset.seed, "20");
    assert.equal(imported.nodes["babyz-storage"].dataset.loadType, "3");
    assert.equal(imported.nodes["babyz-storage"].dataset.variationSeed, undefined);
    imported.take.click();
    const copy = new Uint8Array(await downloads[0].arrayBuffer());
    assert.deepEqual(copy.slice(0x484, 0x488), bytes.slice(0x484, 0x488));
    assert.deepEqual(copy.slice(0x330, 0x430), bytes.slice(0x330, 0x430));

    const {file} = await exportBabyzBackup({storage});
    await restoreBabyzBackup({file, storage: restored});
    const again = open(restored);
    assert.equal(again.nodes["baby-live"].dataset.seed, "20");
    again.appearance.value = "AGX";
    again.rename(readBabySaveParts(bytes).name);
    const changed = open(restored);
    assert.equal(changed.nodes["baby-live"].dataset.seed, undefined);
    assert.equal(changed.nodes["babyz-storage"].dataset.loadType, "3");
    changed.appearance.value = appearance;
    changed.rename(readBabySaveParts(bytes).name);
    assert.equal(open(restored).nodes["baby-live"].dataset.seed, "20");
  }
});

test("a saved baby joins the roster with native care, keeps its portraits and can travel through a ZIP", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [], questions = [];
  const bytes = fullBaby({role: "other", code: "9-jdbc-daem-dgd", lastMeal: 456, dependent: true, ancestry: true,
    cacheText: "[256 Eyelid Color]\n51\n"});
  const initial = readBabySaveParts(bytes);
  const file = new File([bytes], initial.name + ".baby");
  let loads = 0;
  const open = target => bound(stockHouse(first), target, {reload() { loads++; },
    confirm(message) { questions.push(message); return true; }, download: value => downloads.push(value)});
  const page = open(storage);
  assert.equal(page.take.hidden, true);
  page.travel("Kitchen");
  await page.importBaby(file);
  assert.equal(loads, 1, page.status());
  assert.ok(questions[0].includes(initial.name));
  assert.match(questions[0], /BRB/);
  const id = storage.getItem(HOUSE_BABY_KEY);
  assert.ok(id && id !== first);
  assert.deepEqual(readKeptBaby(storage, id).save, bytes);
  const loaded = open(storage);
  assert.equal(loaded.list.value, id);
  assert.equal(loaded.list.options.length, 2);
  assert.equal(loaded.nodes["babyz-stock-name"].value, initial.name);
  assert.equal(loaded.nodes["babyz-storage"].dataset.room, "Kitchen");
  assert.equal(loaded.nodes["babyz-storage"].dataset.age, "12");
  assert.equal(loaded.nodes["babyz-storage"].dataset.traitZero, "32,-4,2");
  assert.equal(loaded.nodes["babyz-storage"].dataset.favoriteFood, "111");
  assert.equal(loaded.appearance.value, "BRB");
  assert.equal(loaded.nodes["baby-live"].dataset.appearance, "BRB");
  assert.equal(loaded.nodes["baby-live"].dataset.seed, "9");
  assert.equal(loaded.nodes["baby-live"].savedMaterials.lid, 51);
  assert.equal(loaded.nodes["babyz-storage"].dataset.materials, undefined);
  assert.equal(loaded.nodes["baby-care"].dataset.lastMealTime, "456");
  assert.equal(loaded.take.hidden || loaded.take.disabled, false);
  loaded.feed({fullness: 83, lastMealTime: 1234});
  loaded.favorite(110);
  loaded.age();
  loaded.travel("Nursery");
  loaded.appearance.value = "AGX";
  const changed = readBabySaveParts(authoredBaby({role: "source"})).name;
  loaded.rename(changed);
  assert.equal(loads, 2, loaded.status());
  const backup = await exportBabyzBackup({storage}), restored = memoryStorage();
  assert.equal(backup.babies, 1);
  await restoreBabyzBackup({file: backup.file, storage: restored});
  const restoredPage = open(restored);
  assert.equal(restoredPage.list.value, id);
  assert.equal(restoredPage.appearance.value, "AGX");
  assert.equal(restoredPage.nodes["baby-live"].dataset.seed, undefined);
  assert.equal(restoredPage.nodes["baby-live"].savedMaterials, undefined);
  assert.equal(restoredPage.nodes["babyz-storage"].dataset.room, "Nursery");
  assert.equal(restoredPage.nodes["babyz-storage"].dataset.favoriteFood, "110");
  restoredPage.take.click();
  const downloaded = new Uint8Array(await downloads[0].arrayBuffer());
  assert.equal(readBabySave(downloaded), changed);
  assert.equal(readCareFields(downloaded).fullness, 83);
  assert.equal(readCareFields(downloaded).age, 18);
  assert.equal(readCareFields(downloaded).lastMealTime, 1234);
  assert.deepEqual(downloaded.slice(initial.bodyEnd), bytes.slice(initial.bodyEnd));
  assert.deepEqual(downloaded.slice(0x330, 0x435), bytes.slice(0x330, 0x435));
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
  restoredPage.switch(first);
  assert.equal(open(restored).take.hidden, true);
});

test("Restore replaces a selected import's care in place and keeps its name, preview, room and Baby Book", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [], prompts = [];
  const save = fullBaby({role: "other", code: "9-jdbc-daem-dgd", dependent: true, uuid: new Uint8Array(16)});
  const imported = new File([save], readBabySave(save) + ".baby");
  let reloads = 0, agree = true;
  const open = () => bound(stockHouse(first), storage, {
    reload() { reloads++; }, confirm(text) { prompts.push(text); return agree; }, download: file => downloads.push(file),
  });
  await open().importBaby(imported);
  const page = open(), id = page.list.value, chooser = page.nodes["babyz-restore-file"];
  assert.match(chooser.accept, /\.baby/);
  page.rename(BABY_NAMES.source);
  const pages = [{photo: null, caption: "A first step"}];
  keepBook(storage, BABY_NAMES.source, pages);
  page.feed({fullness: 73, lastMealTime: 111});
  page.favorite(110);
  page.take.click();
  const [earlier] = downloads;
  page.feed({fullness: 89, lastMealTime: 222});
  page.favorite(114);
  page.travel("Kitchen");
  const before = babyzEntries(storage);
  const portrait = new Uint8Array(await earlier.arrayBuffer());
  portrait[portrait.length - 1] ^= 1;
  for (const [file, reason] of [[imported, /different name/i], [new File([portrait], earlier.name), /different baby/i]]) {
    chooser.files = [file];
    await chooser.change();
    assert.match(page.status(), reason);
    assert.deepEqual(babyzEntries(storage), before);
  }
  assert.equal(prompts.length, 1); // Only the initial import asked.
  chooser.files = [earlier];
  agree = false;
  await chooser.change();
  assert.match(page.status(), /cancelled/);
  assert.deepEqual(babyzEntries(storage), before);
  agree = true;
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === babyzBabyKey(id)) throw new Error("full");
    write(key, value);
  };
  await chooser.change();
  assert.match(page.status(), /full/);
  assert.deepEqual(babyzEntries(storage), before);
  storage.setItem = write;
  await chooser.change();
  assert.equal(reloads, 2, page.status());
  const restored = open();
  assert.equal(restored.list.value, id);
  assert.equal(restored.list.options.length, 2);
  assert.equal(restored.nodes["babyz-stock-name"].value, BABY_NAMES.source);
  assert.equal(restored.appearance.value, "BRB");
  assert.equal(restored.nodes["babyz-storage"].dataset.room, "Kitchen");
  assert.equal(restored.nodes["babyz-storage"].dataset.favoriteFood, "110");
  assert.equal(restored.nodes["baby-care"].dataset.fullness, "73");
  assert.equal(restored.nodes["baby-care"].dataset.lastMealTime, "111");
  assert.deepEqual(loadBook(storage, BABY_NAMES.source), pages);
  const {bodyEnd} = readBabySaveParts(save);
  assert.deepEqual(readKeptBaby(storage, id).save.slice(bodyEnd), save.slice(bodyEnd));
});

test("Restore can use an earlier name for the same import without changing its book or dependent", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [], prompts = [];
  const uuid = adoptionUuid(await sha256(authoredBaby({role: "other"})));
  const save = fullBaby({role: "other", uuid, dependent: true});
  const oldName = readBabySave(save), name = BABY_NAMES.source;
  await fileManagerHouse(first, storage).importBaby(new File([save], oldName + ".baby"));
  let accept = false;
  const page = fileManagerHouse(first, storage, {download: file => files.push(file),
    confirm(message) { prompts.push(message); return accept; }});
  const id = page.list.value, chooser = page.nodes["babyz-restore-file"];
  const book = [{caption: "First steps", photo: null}];
  keepBook(storage, oldName, book);
  page.feed({fullness: 62, lastMealTime: 112});
  page.take.click();
  const [file] = files, earlier = new Uint8Array(await file.arrayBuffer());
  page.rename(name);
  page.feed({fullness: 79, lastMealTime: 154});
  page.travel("Kitchen");
  const before = babyzEntries(storage), {bodyEnd} = readBabySaveParts(earlier);
  // A record with a valid checksum still needs a name, the same identity, header, body and pictures.
  for (const at of [2, 0x101, 0x320, 0x431, 0x454, earlier.length - 1]) {
    const changed = earlier.slice();
    changed[at] = at === 2 ? 0 : changed[at] ^ 1;
    chooser.files = [new File([withChecksums(changed, bodyEnd)], file.name)];
    await chooser.change();
    assert.equal(prompts.length, 0, page.status());
    assert.deepEqual(babyzEntries(storage), before);
  }
  chooser.files = [file];
  await chooser.change();
  assert.match(page.status(), /cancelled/i);
  assert.ok(prompts[0].includes(name) && prompts[0].includes(oldName));
  assert.deepEqual(babyzEntries(storage), before);
  accept = true;
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.equal(storage.getItem(HOUSE_BABY_KEY), id);
  const restored = readKeptBaby(storage, id);
  assert.equal(restored.room, "Kitchen");
  assert.equal(readBabySave(restored.save), name);
  assert.equal(readCareFields(restored.save).fullness, 62);
  assert.deepEqual(restored.save.subarray(0x320, 0x330), uuid);
  assert.deepEqual(restored.save.slice(bodyEnd), earlier.slice(bodyEnd));
  assert.deepEqual(loadBook(storage, name), book);
  assert.deepEqual(loadBook(storage, oldName), []);
});

test("Restore accepts a download from before a longer intermediate name", async () => {
  const first = await sha256(authoredBaby()), uuid = adoptionUuid(await sha256(authoredBaby({role: "other"})));
  const save = fullBaby({role: "source", uuid}), {name, bodyEnd} = readBabySaveParts(save);
  // Stock names have zero padding. Keep opaque bytes past the longest name as well.
  save.fill(0, 3 + name.length, 3 + BABY_NAMES.other.length);
  withChecksums(save, bodyEnd);
  for (const final of [name, BABY_NAMES.visitor]) {
    const storage = memoryStorage(), files = [];
    await fileManagerHouse(first, storage).importBaby(new File([save], name + ".baby"));
    const page = fileManagerHouse(first, storage, {download: file => files.push(file)});
    const id = page.list.value, chooser = page.nodes["babyz-restore-file"];
    page.feed({fullness: 62, lastMealTime: 112});
    page.take.click();
    page.rename(BABY_NAMES.other);
    assert.equal(readBabySave(readKeptBaby(storage, id).save), BABY_NAMES.other);
    page.rename(final);
    page.feed({fullness: 79, lastMealTime: 154});
    chooser.files = files;
    await chooser.change();
    assert.equal(page.reloads, 1, page.status());
    const restored = readKeptBaby(storage, id).save;
    assert.equal(readBabySave(restored), final);
    assert.equal(readCareFields(restored).fullness, 62);
    assert.deepEqual(restored.subarray(2, 0x102), renameBabySave(save, final).subarray(2, 0x102));
  }
});

test("an earlier name needs a unique import identity before and after the Restore question", async () => {
  const first = await sha256(authoredBaby());
  for (const duplicate of ["adoption", "at Grandma's", "during confirmation"]) {
    const storage = memoryStorage(), start = fileManagerHouse(first, storage);
    start.appearance.value = "AB";
    start.add(BABY_NAMES.visitor);
    const other = storage.getItem(HOUSE_BABY_KEY);
    const uuid = adoptionUuid(duplicate === "adoption" ? other : await sha256(authoredBaby({role: "other"})));
    const save = fullBaby({role: "other", uuid}), file = new File([save], readBabySave(save) + ".baby");
    await fileManagerHouse(first, storage).importBaby(file);
    const guest = renameBabySave(authoredBaby({uuid}), BABY_NAMES.kept + " 2"), id = await sha256(guest);
    function addGuest() {
      // Basic care remains readable even when this copy has no recognized meeting list.
      keepBaby(storage, id, {room: "Kitchen", save: guest});
      storage.setItem(IMPORT_PREFIX + id, "AB");
      storage.setItem("babyz:grandma:" + id, "1");
    }
    let questions = 0;
    const page = fileManagerHouse(first, storage, {confirm() {
      questions++;
      addGuest();
      return true;
    }});
    page.rename(BABY_NAMES.source);
    if (duplicate === "at Grandma's") addGuest();
    const chooser = page.nodes["babyz-restore-file"], key = babyzBabyKey(page.list.value);
    const before = storage.getItem(key);
    chooser.files = [file];
    await chooser.change();
    assert.equal(questions, duplicate === "during confirmation" ? 1 : 0, page.status());
    assert.match(page.status(), questions ? /another tab/i : /different name/i);
    assert.equal(page.reloads, 0);
    assert.equal(storage.getItem(key), before);
  }
});

test("an import restore refuses a changed record or a switch from another tab", async () => {
  const first = await sha256(authoredBaby()), save = authoredBaby({role: "other"});
  const file = new File([save], readBabySave(save) + ".baby");
  for (const during of ["read", "confirmation"]) {
    const storage = memoryStorage();
    let reloads = 0, latest;
    const open = confirm => bound(stockHouse(first), storage, {reload() { reloads++; }, confirm});
    const initial = open(() => true);
    const restore = initial.nodes["babyz-restore-file"];
    assert.doesNotMatch(restore.accept, /\.baby/);
    restore.files = [file];
    await restore.change();
    assert.match(initial.status(), /Use Import/);
    await initial.importBaby(file);
    const page = open(() => {
      assert.equal(during, "confirmation");
      storage.removeItem(HOUSE_BABY_KEY); // The other tab switched to the first baby.
      latest = babyzEntries(storage);
      return true;
    });
    page.feed({fullness: 65});
    const chooser = page.nodes["babyz-restore-file"];
    chooser.files = [{name: file.name, size: file.size, async arrayBuffer() {
      if (during === "read") {
        open().feed({fullness: 91});
        latest = babyzEntries(storage);
      }
      return file.arrayBuffer();
    }}];
    await chooser.change();
    assert.match(page.status(), /another tab/i);
    assert.equal(reloads, 1);
    assert.deepEqual(babyzEntries(storage), latest);
  }
});

test("import checks framing, bounds, permissions and a refused selection before keeping a new copy", async () => {
  const storage = memoryStorage(), first = await sha256(authoredBaby()), bytes = authoredBaby();
  const name = readBabySaveParts(bytes).name, file = new File([bytes], name + ".baby");
  const questions = [];
  let answer = false, reloads = 0;
  const page = bound(stockHouse(first), storage, {reload() { reloads++; },
    confirm(message) { questions.push(message); return answer; }});
  const original = new Map(storage.values);
  const broken = bytes.slice();
  broken[CARE_OFFSETS.brains] ^= 1;
  for (const bad of [new File([broken], file.name), new File([bytes], name + ".txt"),
    {name: file.name, size: HOUSE_SAVE_BYTES + 1}, new File([authoredBaby({bodyEnd: 1200})], file.name)]) {
    await page.importBaby(bad);
    assert.match(page.status(), /Could not import/);
    assert.deepEqual(storage.values, original);
  }
  assert.equal(questions.length, 0);
  await page.importBaby(file);
  assert.ok(questions[0].includes(name + " 2"));
  assert.match(questions[0], /Only basic care/);
  assert.deepEqual(storage.values, original);
  answer = true;
  const write = storage.setItem;
  for (const refused of [IMPORT_PREFIX, HOUSE_BABY_KEY]) {
    storage.setItem = (key, value) => {
      if (key.startsWith(refused)) throw new Error("full");
      write(key, value);
    };
    await page.importBaby(file);
    assert.match(page.status(), /full/);
    assert.deepEqual(storage.values, original);
  }
  assert.equal(reloads, 0);
  storage.setItem = write;
  page.appearance.value = "WGX";
  await page.importBaby(file);
  assert.equal(reloads, 1);
  const imported = bound(stockHouse(first), storage);
  assert.equal(imported.nodes["babyz-stock-name"].value, name + " 2");
  assert.equal(imported.appearance.value, "WGX");
  assert.equal(imported.nodes["babyz-storage"].dataset.spotLists, undefined);
  assert.equal(imported.nodes["baby-care"].dataset.fullness, String(readCareFields(bytes).fullness));
});

test("a rooms-only restore keeps the active adoption or import and a stock backup can select the first baby", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), bytes = authoredBaby({role: "other"});
  const name = readBabySaveParts(bytes).name;
  const rooms = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
  for (const imported of [false, true]) {
    const storage = memoryStorage();
    const open = () => bound(stockHouse(first), storage, {reload() {}, confirm: () => true});
    const page = open(), original = await exportBabyzBackup({storage});
    if (imported) await page.importBaby(new File([bytes], name + ".baby"));
    else page.add(name);
    const selected = storage.getItem(HOUSE_BABY_KEY);
    assert.ok(selected && selected !== first);
    await restoreBabyzBackup({storage, file: rooms.file});
    assert.equal(storage.getItem("babyz:area"), "Kitchen");
    assert.equal(storage.getItem(HOUSE_BABY_KEY), selected);
    assert.equal(open().list.value, selected);
    await restoreBabyzBackup({storage, file: original.file, houseFirst: first});
    assert.equal(storage.getItem(HOUSE_BABY_KEY), null);
    const back = open();
    assert.equal(back.list.value, first);
    assert.equal(back.list.options.length, 2);
  }
});

for (const imported of [false, true]) {
  test("a rooms-only ZIP keeps the running visit of a " + (imported ? "native import" : "stock adoption") +
    " and a playmate", async () => {
    const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
    const {file} = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
    const first = await sha256(authoredBaby()), storage = memoryStorage();
    let reloads = 0;
    const open = options => bound(withDiaperClock(stockHouse(first)), storage, {
      confirm: () => true, reload() { reloads++; }, ...options,
    });
    const home = open();
    if (imported) {
      const save = fullBaby({role: "source"});
      await home.importBaby(new File([save], readBabySave(save) + ".baby"));
    } else home.add(BABY_NAMES.source);
    const id = open().list.value;
    const guest = withDiaperClock(roomPage("Playroom"));
    const page = open({bindPlaymates(doc, {bind}) {
      const actor = bind(guest.doc, first);
      return {flushProgress: actor.flushProgress, stop: actor.stop};
    }});
    const activeVisit = Number(page.nodes["babyz-storage"].dataset.visits);
    const guestVisit = Number(guest.nodes["babyz-storage"].dataset.visits);
    page.clock = {countdown: 321, time: 999_999_990};
    guest.clock = {countdown: 0, time: 999_999_999};
    // No minute has elapsed since these same-day visits started. Only the live actors know the clocks.
    const chooser = page.nodes["babyz-restore-file"];
    chooser.files = [file];
    const before = reloads, original = new Map(storage.values), write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === babyzDevelopmentKey(first)) throw new Error("Storage full");
      write(key, value);
    };
    await chooser.change();
    assert.match(page.status(), /Storage full/);
    assert.equal(reloads, before);
    assert.deepEqual(storage.values, original, "a refused playmate write leaves both babies and the rooms intact");
    storage.setItem = write;
    chooser.files = [file];
    await chooser.change();
    assert.equal(reloads, before + 1, page.status());
    assert.equal(storage.getItem("babyz:area"), "Kitchen");
    const progress = key => JSON.parse(storage.getItem(babyzDevelopmentKey(key)));
    const bytes = imported && readKeptBaby(storage, id).save;
    const kept = imported ? readSavedCare(bytes, savedBabyLayout(bytes).spotLists) : progress(id);
    assert.deepEqual([kept.visits, kept.diaperClock], [activeVisit, page.clock]);
    assert.deepEqual([progress(first).visits, progress(first).diaperClock], [guestVisit, guest.clock]);
    assert.equal(Number(open().nodes["babyz-storage"].dataset.visits), activeVisit + 1);
  });
}

for (const action of ["Back Up", "Restore", "Switch Baby"]) {
  test(action + " dates only the babies in the current visit", async () => {
    const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
    const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
    const start = 1_000_000_000, lastMealTime = start - 60;
    let time = start, reloads = 0;
    const open = (target, options) => bound(stockHouse(first), target, {
      now: () => time, confirm: () => true, download: file => downloads.push(file), reload() { reloads++; }, ...options,
    });
    const home = open(storage);
    home.feed({energy: 31, medicine: 14, lastMealTime});
    home.add(BABY_NAMES.other);
    const later = open(storage), inactive = later.list.value;
    const save = fullBaby({role: "source"});
    await later.importBaby(new File([save], readBabySave(save) + ".baby"));
    const selected = open(storage), id = selected.list.value;
    selected.feed({energy: 27, medicine: 18, lastMealTime});

    // A short return can cross the 181-minute threshold while both babies are still playing.
    time += 180 * 60;
    const guest = roomPage("Playroom");
    const page = open(storage, {bindPlaymates(doc, {bind}) { return bind(guest.doc, first); }});
    const progress = {stages: [0, 1, 6, 4], minutes: 7, days: 2};
    page.develop(progress);
    guest.develop(progress);
    time += 60;
    const target = action === "Back Up" ? memoryStorage() : storage;
    if (action === "Switch Baby") {
      const before = reloads;
      page.switch(inactive);
      assert.equal(reloads, before + 1, page.status());
    } else if (action === "Restore") {
      const {file} = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
      const chooser = page.nodes["babyz-restore-file"], before = reloads;
      chooser.files = [file];
      await chooser.change();
      assert.equal(reloads, before + 1, page.status());
    } else {
      const before = new Map(storage.values);
      await page.nodes["babyz-back-up"].click();
      assert.equal(downloads.length, 1, page.status());
      assert.deepEqual(storage.values, before, "dating the ZIP leaves the local saves intact");
      await restoreBabyzBackup({file: downloads[0], storage: target, houseFirst: first});
    }
    const care = key => JSON.parse(target.getItem("babyz:adoption:" + key)).care;
    const active = readCareFields(readKeptBaby(target, id).save);
    assert.deepEqual([active.savedTime, care(first).savedTime, care(inactive).savedTime], [time, time, start]);
    assert.deepEqual([active.lastMealTime, care(first).lastMealTime], [lastMealTime, lastMealTime]);
    if (action === "Switch Baby") open(target).switch(id);
    const friend = roomPage("Playroom");
    friend.nodes["baby-energy"] = {dataset: {}};
    const next = open(target, {bindPlaymates(doc, {bind}) { return bind(friend.doc, first); }});
    const health = actor => [actor.nodes["baby-energy"].dataset.energy, actor.nodes["baby-energy"].dataset.brain4];
    assert.deepEqual([health(next), health(friend)], [["27", "18"], ["31", "14"]]);
  });
}

test("ZIP transfer refuses an out-of-range save time before replacing a retained adoption", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {file} = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  let time = 1_000_000_000, reloads = 0;
  const page = bound(stockHouse(first), storage, {now: () => time, reload() { reloads++; }});
  const chooser = page.nodes["babyz-restore-file"], before = new Map(storage.values);
  time = 2 ** 31;
  chooser.files = [file];
  await chooser.change();
  assert.match(page.status(), /save time/);
  assert.equal(reloads, 0);
  assert.deepEqual(storage.values, before);
});

test("ZIP transfer retries pending care and clothes only for retained babies that still match", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {file} = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
  const {storage, first, second, selected, record, actors, play} = await playmateHouse();
  let reloads = 0;
  const page = play({reload() { reloads++; }});
  const [{page: one}, {page: two}] = actors;
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Storage full"); };
  page.feed({fullness: 73});
  one.feed({fullness: 64});
  one.clothes({worn: ["Socks"]});
  one.clothes({worn: ["Hat"]});
  two.feed({fullness: 89});
  // A different tab saved the second guest before this visit could retry.
  const latest = record(second);
  latest.care.fullness = 58;
  write("babyz:adoption:" + second, JSON.stringify(latest));
  const chooser = page.nodes["babyz-restore-file"], before = new Map(storage.values);
  storage.setItem = (key, value) => {
    if (key === babyzClothesKey(first)) throw new Error("Storage full");
    write(key, value);
  };
  chooser.files = [file];
  await chooser.change();
  assert.match(page.status(), /Storage full/);
  assert.equal(reloads, 0);
  assert.deepEqual(storage.values, before);
  storage.setItem = write;
  chooser.files = [file];
  await chooser.change();
  assert.equal(reloads, 1, page.status());
  assert.equal(storage.getItem("babyz:area"), "Kitchen");
  assert.deepEqual([selected, first, second].map(id => record(id).care.fullness), [73, 64, 58]);
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(first))), {worn: ["Hat"]});
});

test("a ZIP refuses a namesake before either Baby Book exists and keeps both books after a rename", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), source = memoryStorage(), storage = memoryStorage();
  const open = target => bound(stockHouse(first), target, {reload() {}, confirm: () => true, random: () => 300});
  const save = authoredBaby({role: "other"}), name = readBabySave(save), upper = name.toUpperCase();
  await open(storage).importBaby(new File([save], name + ".baby"));
  const local = open(storage), imported = local.list.value;
  local.feed({fullness: 73});
  open(source).code("1-bbaa-aaar-gbd", upper);
  const arrival = open(source), adopted = arrival.list.value;
  arrival.feed({fullness: 81});
  async function refused() {
    const {file} = await exportBabyzBackup({storage: source}), before = babyzEntries(storage);
    await assert.rejects(restoreBabyzBackup({storage, file, houseFirst: first}), error =>
      error.message.includes(upper) && /Baby Book.*Rename/.test(error.message));
    assert.deepEqual(babyzEntries(storage), before);
    return file;
  }
  await refused();
  const localPages = [{photo: {key: "babyz0.jxl", id: await sha256(Uint8Array.of(0)), own: true}, caption: "First meal"}];
  const incoming = [{photo: {key: "babyz1.jxl", id: await sha256(Uint8Array.of(1)), own: false}, caption: "First bath"}];
  keepBook(storage, name, localPages);
  keepBook(source, upper, incoming);
  const file = await refused();
  local.rename(BABY_NAMES.source);
  await restoreBabyzBackup({storage, file, houseFirst: first});
  const restored = open(storage);
  assert.equal(restored.list.value, adopted);
  assert.equal(restored.nodes["baby-care"].dataset.fullness, "81");
  assert.deepEqual(loadBook(storage, upper), incoming);
  restored.switch(imported);
  const kept = open(storage);
  assert.equal(kept.nodes["babyz-stock-name"].value, BABY_NAMES.source);
  assert.equal(kept.nodes["baby-care"].dataset.fullness, "73");
  assert.deepEqual(loadBook(storage, BABY_NAMES.source), localPages);
});

test("a ZIP can replace its own house babies but cannot give the first baby a visitor's name", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), source = memoryStorage();
  const open = target => bound(stockHouse(first), target, {reload() {}, confirm: () => true});
  const save = authoredBaby({role: "other"}), name = readBabySave(save);
  await open(storage).importBaby(new File([save], name + ".baby"));
  const active = open(storage), id = active.list.value;
  active.feed({fullness: 75});
  const {file} = await exportBabyzBackup({storage});
  active.feed({fullness: 93});
  await restoreBabyzBackup({storage, file, houseFirst: first});
  const back = open(storage);
  assert.equal(back.list.value, id);
  assert.equal(back.list.options.length, 2);
  assert.equal(back.nodes["baby-care"].dataset.fullness, "75");
  back.send.click();
  assert.equal(open(storage).away.options[0].value, id);
  open(source).rename(name);
  const other = await exportBabyzBackup({storage: source}), before = babyzEntries(storage);
  await assert.rejects(restoreBabyzBackup({storage, file: other.file, houseFirst: first}), /Baby Book.*Rename/);
  assert.deepEqual(babyzEntries(storage), before);
});

test("a private code backup leaves the house import or adoption in play until a stock backup selects the first baby", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const source = memoryStorage(), privateBaby = authoredBaby({role: "source"}), id = await sha256(privateBaby);
  bound(adoptionPage(id, privateBaby), source).feed({fullness: 61});
  const privateZip = await exportBabyzBackup({storage: source});
  const first = await sha256(authoredBaby()), save = authoredBaby({role: "other"}), name = readBabySave(save);
  for (const imported of [false, true]) {
    const storage = memoryStorage(), session = memoryStorage();
    let reloads = 0;
    const options = {session, reload() { reloads++; }, confirm: () => true, random: () => 300};
    const open = () => bound(stockHouse(first), storage, options);
    const initial = open(), stockZip = await exportBabyzBackup({storage});
    if (imported) await initial.importBaby(new File([save], name + ".baby"));
    else initial.code("1-bbaa-aaar-gbd", name);
    const active = open(), selected = active.list.value;
    assert.notEqual(selected, first);
    active.feed({fullness: 83});
    active.travel("Kitchen");
    const restore = active.nodes["babyz-restore-file"];
    restore.files = [privateZip.file];
    await restore.change();
    assert.equal(reloads, 2, active.status());
    const continued = open();
    assert.match(continued.status(), /1 code adoption.*prepared house/);
    assert.equal(continued.list.value, selected);
    assert.equal(continued.list.options.length, 2);
    assert.equal(continued.nodes["babyz-storage"].dataset.room, "Kitchen");
    assert.equal(continued.nodes["baby-care"].dataset.fullness, "83");
    assert.equal(continued.take.hidden, !imported);

    // The same browser can restore the stock family's ZIP from a privately prepared page.
    const prepared = adoptionPage(id, privateBaby);
    const chooser = prepared.nodes["babyz-restore-file"];
    chooser.dataset = {houseFirst: first};
    bound(prepared, storage, options);
    assert.equal(prepared.nodes["baby-care"].dataset.fullness, "61");
    chooser.files = [stockZip.file];
    await chooser.change();
    assert.equal(reloads, 3, prepared.status());
    const back = open();
    assert.equal(back.list.value, first);
    back.switch(selected);
    assert.equal(open().nodes["baby-care"].dataset.fullness, "83");
  }
});

function withPlaymateChoices(page) {
  page.choices = [];
  page.nodes["babyz-playmates"] = {closest: () => ({}), addEventListener(type, handle) { this[type] = handle; }};
  page.nodes["babyz-playmates-list"] = {append: label => page.choices.push(label.input)};
  page.doc.createElement = tag => tag === "label" ? {append(input) { this.input = input; }} : {};
  page.invite = id => {
    page.choices.find(box => box.value === id).checked = true;
    page.nodes["babyz-playmates"].submit({preventDefault() {}});
  };
  return page;
}

test("the stock first baby can lead or join a Play Together group across a ZIP and a private page", async () => {
  const first = await sha256(authoredBaby());
  const privateSave = authoredBaby({role: "visitor"}), privateId = await sha256(privateSave);
  for (const leading of [true, false]) {
    const storage = memoryStorage(), files = [];
    const options = {reload() {}, download: file => files.push(file), confirm: () => true};
    function open(target, session = memoryStorage()) {
      return bound(withPlaymateChoices(stockHouse(first)), target, {...options, session});
    }
    function privatePage(target) {
      const page = adoptionPage(privateId, privateSave);
      page.nodes["babyz-restore-file"].dataset = {houseFirst: first};
      return bound(page, target, options);
    }
    open(storage).add(BABY_NAMES.other);
    const other = storage.getItem(HOUSE_BABY_KEY);
    if (leading) open(storage).switch(first);
    const lead = leading ? first : other, guest = leading ? other : first;
    const form = open(storage);
    assert.equal(form.list.value, lead);
    assert.deepEqual(form.choices.map(box => box.value), [guest]);
    await form.nodes["babyz-back-up"].click();
    form.invite(guest);
    const group = {active: lead, ids: [guest]};
    assert.deepEqual(JSON.parse(storage.getItem(HOUSE_PLAYMATES_KEY)), group, form.status());
    const source = leading ? open(storage) : privatePage(storage);
    await source.nodes["babyz-back-up"].click();
    assert.equal(files.length, 2, source.status());
    const target = memoryStorage(), receiver = leading ? privatePage(target) : open(target);
    const chooser = receiver.nodes["babyz-restore-file"];
    chooser.files = [files[1]];
    await chooser.change();
    assert.deepEqual(JSON.parse(target.getItem(HOUSE_PLAYMATES_KEY)), group, receiver.status());
    const session = memoryStorage(), reopened = open(target, session);
    assert.equal(reopened.list.value, lead);
    assert.deepEqual(reopened.choices.map(box => [box.value, box.checked]), [[guest, true]]);
    // An old same-lead ZIP must not fall back to an outgoing tab's invitation.
    session.setItem(HOUSE_PLAYMATES_KEY, JSON.stringify(group));
    const restore = reopened.nodes["babyz-restore-file"];
    restore.files = [files[0]];
    await restore.change();
    assert.equal(target.getItem(HOUSE_PLAYMATES_KEY), null, reopened.status());
    assert.equal(open(target, session).choices[0].checked, false);
  }
});

test("a partial restore cannot send the selected baby to Grandma while the first baby is visiting", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => bound(stockHouse(first), storage, {reload() {}});
  open().add(readBabySaveParts(authoredBaby({role: "other"})).name);
  open().switch(first);
  open().send.click();
  const selected = storage.getItem(HOUSE_BABY_KEY), key = "babyz:adoption:" + selected;
  const partial = memoryStorage([[key, storage.getItem(key)], ["babyz:grandma:" + selected, "1"]]);
  const {file} = await exportBabyzBackup({storage: partial}), before = babyzEntries(storage);
  await assert.rejects(restoreBabyzBackup({storage, file}), /Grandma/);
  assert.deepEqual(babyzEntries(storage), before);
});

test("leaving a baby in the crib keeps the player's next entry room through reload, ZIP and Grandma", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), save = authoredBaby({role: "other"}), name = readBabySave(save);
  for (const kind of ["first", "code", "import"]) {
    const storage = memoryStorage();
    let now = 1_000_000_000;
    const open = target => bound(stockHouse(first), target, {reload() {}, now: () => now, confirm: () => true, random: () => 300});
    const start = open(storage);
    start.travel("Playroom");
    if (kind === "import") await start.importBaby(new File([save], name + ".baby"));
    else start.code("1-bbaa-aaar-gbd", name);
    const second = storage.getItem(HOUSE_BABY_KEY);
    assert.ok(second && second !== first);
    if (kind === "first") open(storage).switch(first);
    const page = open(storage), id = page.list.value;
    page.travel("Nursery");
    page.feed({energy: 63});
    const key = kind === "import" ? babyzBabyKey(id) : "babyz:adoption:" + id;
    const before = JSON.parse(storage.getItem(key));
    now += 30;
    page.visit("Kitchen");
    assert.match(page.status(), /in the Nursery.*in the Kitchen on reload/);
    page.visit("Attic");
    storage.setItem("babyz:area", "Attic");
    assert.deepEqual(JSON.parse(storage.getItem(key)), {...before, room: "Attic"});
    const {file} = await exportBabyzBackup({storage});
    const restored = memoryStorage();
    await restoreBabyzBackup({storage: restored, file, houseFirst: first});
    const resumed = open(restored);
    assert.equal(resumed.list.value, id);
    assert.equal(resumed.nodes["babyz-storage"].dataset.room, "Attic");
    assert.equal(resumed.nodes["baby-energy"].dataset.energy, "63");
    assert.doesNotMatch(resumed.status(), /on reload/);

    // Coming back during the original visit keeps the live crib in the Nursery.
    page.visit("Nursery");
    assert.equal(open(storage).nodes["babyz-storage"].dataset.room, "Nursery");
    // Changing the selected baby still starts in that baby's own saved room.
    resumed.send.click();
    const home = open(restored);
    assert.equal(home.nodes["babyz-storage"].dataset.room, "Playroom");
    assert.equal(home.away.options[0].value, id);
    home.away.value = id;
    home.bring.click();
    assert.equal(open(restored).nodes["babyz-storage"].dataset.room, "Attic");
  }
});

test("sending a different baby to Grandma asks by name and keeps the current baby in its room", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), questions = [];
  let accepted = false, reloads = 0;
  const open = () => bound(stockHouse(first), storage, {
    confirm(message) { questions.push(message); return accepted; },
    reload() { reloads++; },
  });
  const name = readBabySaveParts(authoredBaby({role: "other"})).name;
  open().add(name);
  const other = storage.getItem(HOUSE_BABY_KEY);
  open().switch(first);
  const page = open();
  page.travel("Kitchen");
  page.feed({fullness: 83, lastMealTime: 111});
  assert.deepEqual(page.home.options.map(option => option.value), [first, other]);
  assert.equal(page.home.value, first);
  page.home.value = other;
  page.home.change();
  const before = [...storage.values];
  reloads = 0;
  page.send.click();
  assert.equal(questions.length, 1);
  assert.ok(questions[0].includes(name));
  assert.deepEqual([...storage.values], before);
  assert.equal(reloads, 0);
  accepted = true;
  page.send.click();
  assert.equal(reloads, 0);
  assert.equal(page.list.value, first);
  assert.equal(page.nodes["babyz-storage"].dataset.room, "Kitchen");
  assert.deepEqual(page.away.options.map(option => option.value), [other]);
  assert.deepEqual(page.home.options.map(option => option.value), [first]);
  assert.equal(page.home.disabled, false);
  assert.equal(page.send.disabled, false);
  const next = open();
  assert.equal(next.list.value, first);
  assert.equal(next.nodes["babyz-storage"].dataset.room, "Kitchen");
  assert.equal(next.nodes["baby-care"].dataset.fullness, "83");
  assert.deepEqual(next.away.options.map(option => option.value), [other]);
  assert.deepEqual(next.home.options.map(option => option.value), [first]);
  assert.equal(next.home.disabled, false);
  assert.equal(next.send.disabled, false);
});

test("a refused return from Grandma keeps the visitor, active baby and Play Together group in place", async () => {
  const {storage, first, second, selected} = await playmateHouse();
  const marker = "babyz:grandma:" + second;
  const group = JSON.stringify({active: selected, ids: [first]});
  storage.setItem(marker, "1");
  storage.setItem(HOUSE_PLAYMATES_KEY, group);
  const session = memoryStorage([[HOUSE_PLAYMATES_KEY, group]]);
  const page = fileManagerHouse(first, storage, {session, bindPlaymates: () => ({
    guestIds: () => [first], flushProgress() {}, stop() {},
  })});
  const write = storage.setItem, remove = storage.removeItem;
  for (const refused of [marker, HOUSE_BABY_KEY]) {
    storage.removeItem = key => {
      if (key === refused) throw new Error("Storage refused");
      remove(key);
    };
    storage.setItem = (key, value) => {
      if (key === refused) throw new Error("Storage refused");
      write(key, value);
    };
    page.away.value = second;
    page.bring.click();
    assert.match(page.status(), /Storage refused/);
    assert.equal(storage.getItem(marker), "1");
    assert.equal(storage.getItem(HOUSE_BABY_KEY), selected);
    assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), group);
    assert.equal(session.getItem(HOUSE_PLAYMATES_KEY), group);
    assert.equal(session.getItem("babyz:grandma-return"), null);
    assert.equal(page.reloads, 0);
  }
  storage.setItem = write;
  storage.removeItem = remove;
  page.bring.click();
  assert.equal(page.reloads, 1, page.status());
  assert.equal(storage.getItem(marker), null);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), second);
  assert.deepEqual(JSON.parse(storage.getItem(HOUSE_PLAYMATES_KEY)), {active: second, ids: [selected, first]});
});

test("a visit to Grandma keeps the other babies in play, even when the active baby leaves", async () => {
  for (const departing of ["lead", "guest", "elsewhere"]) {
    const {storage, first, second, selected} = await playmateHouse();
    const session = memoryStorage();
    // Play with an invited baby listed after a house member who is sitting this turn out.
    const join = ids => fileManagerHouse(first, storage, {session, bindPlaymates: () => ({
      guestIds: () => ids, flushProgress() {}, stop() {},
    })});
    const guests = departing === "elsewhere" ? [second] : [second, first];
    session.setItem("babyz:playmates", JSON.stringify({active: selected, ids: guests}));
    const page = join(guests);
    page.feed({fullness: 81, lastMealTime: 120});
    const id = {lead: selected, guest: second, elsewhere: first}[departing];
    page.home.value = id;
    page.home.change();
    page.send.click();
    assert.equal(page.reloads, 0, page.status());
    const [next, ...remaining] = [selected, ...guests].filter(member => member !== id);
    assert.equal(page.list.value, next);
    assert.equal(storage.getItem(HOUSE_BABY_KEY), next);
    assert.deepEqual(JSON.parse(session.getItem("babyz:playmates")), {active: next, ids: remaining});
    assert.deepEqual(JSON.parse(storage.getItem(HOUSE_PLAYMATES_KEY)), {active: next, ids: remaining});
    const home = join(remaining);
    const visitor = home.files.list().find(row => row.away);
    assert.equal(visitor.id, id);
    if (departing === "guest") {
      home.away.value = id;
      home.bring.click();
    } else home.files.play(visitor);
    assert.equal(home.reloads, 1, home.status());
    assert.deepEqual(JSON.parse(session.getItem("babyz:playmates")), {active: id, ids: [next, ...remaining]});
    assert.deepEqual(JSON.parse(storage.getItem(HOUSE_PLAYMATES_KEY)), {active: id, ids: [next, ...remaining]});
    assert.equal(JSON.parse(storage.getItem("babyz:adoption:" + selected)).care.fullness, 81);
    const returned = join([next, ...remaining]);
    assert.equal(returned.list.value, id);
    assert.equal(returned.nodes["babyz-storage"].dataset.fromGrandma, "true");
    returned.switch(next);
    assert.equal(session.getItem("babyz:playmates"), null);
    assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), null);
  }
});

test("a full group leaves a visitor at Grandma until a place is available", async () => {
  const {storage, first, second, selected} = await playmateHouse();
  const session = memoryStorage();
  fileManagerHouse(first, storage).add(BABY_NAMES.visitor);
  const id = storage.getItem(HOUSE_BABY_KEY);
  const open = guests => fileManagerHouse(first, storage, {session, bindPlaymates: () => ({
    guestIds: () => guests, flushProgress() {}, stop() {},
  })});
  open([]).send.click();
  const home = open([second, selected]);
  const visitor = home.files.list().find(row => row.away);
  assert.equal(visitor.id, id);
  const before = [...storage.values];
  assert.throws(() => home.files.play(visitor), /Play Together/);
  home.away.value = id;
  home.bring.click();
  assert.match(home.status(), /Play Together/);
  assert.equal(home.reloads, 0);
  assert.deepEqual([...storage.values], before);
  assert.equal(session.getItem("babyz:grandma-return"), null);
  const ready = open([second]);
  ready.files.play(visitor);
  assert.equal(ready.reloads, 1);
  assert.deepEqual(JSON.parse(session.getItem("babyz:playmates")), {active: id, ids: [first, second]});
});

test("Grandma saves the visit before the hands carry the selected baby out and switches in place after departure", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  bound(stockHouse(first), storage, {reload() {}}).add(readBabySaveParts(authoredBaby({role: "other"})).name);
  const other = storage.getItem(HOUSE_BABY_KEY);
  const page = stockHouse(first);
  let finish, reloads = 0;
  const menu = page.nodes["house-babies"] = {open: true, matches() { return this.open; }, hidePopover() { this.open = false; }};
  page.doc.dispatchEvent = event => {
    if (event.type === "babyz-grandma-depart") {
      finish = event.detail.done;
      event.preventDefault();
    }
    return !event.defaultPrevented;
  };
  bound(page, storage, {reload() { reloads++; }});
  assert.equal(page.home.value, other);
  page.send.click();
  assert.equal(reloads, 0);
  assert.equal(menu.open, false);
  assert.equal(page.send.disabled, true);
  const next = bound(stockHouse(first), storage);
  assert.equal(next.list.value, first);
  assert.equal(next.away.options[0].value, other);
  page.send.click();
  assert.equal(reloads, 0);
  finish();
  assert.equal(reloads, 0);
  assert.equal(page.list.value, first);
  assert.equal(page.away.options[0].value, other);
  assert.equal(page.send.disabled, false);
});

test("Grandma cannot take a dependent or a baby changed in another tab during confirmation", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = (confirm = () => true) => bound(stockHouse(first), storage, {reload() {}, confirm});
  const bytes = fullBaby({role: "other", dependent: true});
  await open().importBaby(new File([bytes], readBabySave(bytes) + ".baby"));
  const other = storage.getItem(HOUSE_BABY_KEY);
  const active = open();
  assert.equal(active.home.disabled, false);
  assert.equal(active.send.disabled, true);
  assert.equal(active.home.options.find(option => option.value === other).disabled, true);
  active.home.value = first;
  active.home.change();
  assert.equal(active.send.disabled, false);
  const stale = open(() => {
    open().switch(first);
    return true;
  });
  stale.home.value = first;
  stale.home.change();
  stale.send.click();
  assert.match(stale.status(), /another tab/i);
  assert.equal(open().away.options.length, 0);
  const page = open(() => assert.fail("a baby with a dependent cannot leave"));
  page.home.value = other;
  page.home.change();
  assert.equal(page.send.disabled, true);
  page.send.disabled = false;
  page.send.click();
  assert.equal(open().away.options.length, 0);
});

test("a visit to Grandma keeps the baby's care and book across a backup and leaves someone home", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = target => bound(stockHouse(first), target, {reload() {}});
  const page = open(storage), original = page.nodes["babyz-stock-name"].value;
  assert.equal(page.send.disabled, false);
  assert.equal(page.sendAll.disabled, false);
  assert.equal(page.bring.disabled, true);
  const name = readBabySaveParts(authoredBaby({role: "other"})).name;
  page.add(name);
  const second = storage.getItem(HOUSE_BABY_KEY);
  open(storage).switch(first);
  const home = open(storage);
  home.travel("Kitchen");
  home.feed({fullness: 87, lastMealTime: 111});
  const stale = open(storage);
  const pages = [{photo: null, caption: "At home"}];
  keepBook(storage, original, pages);
  assert.equal(home.send.disabled, false);
  home.send.click();
  assert.equal(storage.getItem(HOUSE_BABY_KEY), second);
  stale.feed({fullness: 97, lastMealTime: 222});
  assert.match(stale.status(), /another tab/i);
  const {file} = await exportBabyzBackup({storage});
  const restored = memoryStorage(), session = memoryStorage();
  const target = bound(stockHouse(first), restored, {session, reload() {}});
  const chooser = target.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  const reloaded = bound(stockHouse(first), restored, {session});
  assert.match(reloaded.status(), /Restored 2 house babies and settings/);
  const rooms = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
  await restoreBabyzBackup({file: rooms.file, storage: restored});
  assert.equal(restored.getItem(HOUSE_BABY_KEY), second);
  const next = open(restored);
  assert.equal(next.send.disabled, false);
  assert.equal(next.sendAll.disabled, false);
  assert.equal(next.bring.disabled, false);
  assert.deepEqual(next.list.options.map(option => option.value), [second]);
  assert.deepEqual(next.away.options.map(option => option.textContent), [original]);
  next.rename(original);
  assert.match(next.status(), /another name/i);
  next.away.value = first;
  next.bring.click();
  const back = open(restored);
  assert.equal(back.list.value, first);
  assert.deepEqual(loadBook(restored, original), pages);
  assert.equal(back.away.options.length, 0);
  assert.equal(back.nodes["babyz-storage"].dataset.room, "Kitchen");
  assert.equal(back.nodes["baby-care"].dataset.fullness, "87");
});

test("Bring Home marks just that baby's next entry in the same tab", async () => {
  const first = await sha256(authoredBaby()), other = readBabySaveParts(authoredBaby({role: "other"})).name;
  for (const mode of ["return", "switched", "blocked"]) {
    const storage = memoryStorage(), session = memoryStorage();
    const open = () => bound(stockHouse(first), storage, {session, reload() {}});
    open().add(other);
    const visitor = storage.getItem(HOUSE_BABY_KEY);
    open().send.click();
    const home = open();
    assert.equal(home.away.options[0].value, visitor);
    home.away.value = visitor;
    if (mode === "blocked") session.setItem = () => { throw new Error("unavailable"); };
    home.bring.click();
    assert.equal(storage.getItem(HOUSE_BABY_KEY), visitor);
    assert.equal(storage.getItem("babyz:grandma:" + visitor), null);
    // Another tab can change the selection before this tab finishes reloading.
    if (mode === "switched") storage.removeItem(HOUSE_BABY_KEY);
    assert.equal(open().nodes["babyz-storage"].dataset.fromGrandma === "true", mode === "return", mode);
    if (mode === "switched") storage.setItem(HOUSE_BABY_KEY, visitor);
    assert.equal(open().nodes["babyz-storage"].dataset.fromGrandma, undefined);
  }
});

test("a dependent stays home and a failed switch cannot leave the first baby at Grandma's", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => bound(stockHouse(first), storage, {reload() {}, confirm: () => true});
  const bytes = fullBaby({role: "other", dependent: true});
  const name = readBabySaveParts(bytes).name;
  await open().importBaby(new File([bytes], name + ".baby"));
  const dependent = open();
  assert.equal(dependent.list.options.length, 2);
  assert.equal(dependent.send.disabled, true);
  dependent.switch(first);
  const home = open();
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === HOUSE_BABY_KEY) throw new Error("full");
    write(key, value);
  };
  home.send.click();
  assert.match(home.status(), /full/);
  assert.equal(open().list.options.length, 2);
  assert.equal(open().away.options.length, 0);
});

test("house babies keep separate rooms, appearances and care through a switch and a ZIP", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const storage = memoryStorage(), first = await sha256(authoredBaby());
  const otherName = readBabySaveParts(authoredBaby({role: "other"})).name;
  const code = await sha256(authoredBaby({role: "source"}));
  bound(adoptionPage(code), storage);
  let reloads = 0;
  const open = target => bound(stockHouse(first), target, {reload() { reloads++; }});
  const page = open(storage);
  const original = page.nodes["babyz-stock-name"].value;
  assert.deepEqual(page.list.options.map(item => item.value), [first]);
  page.travel("Kitchen");
  page.feed({fullness: 87, lastMealTime: 111});
  page.favorite(108);
  page.appearance.value = "ABX";
  page.add(original.toUpperCase());
  assert.match(page.status(), /another name/i);
  assert.equal(reloads, 0);
  page.add(otherName);
  assert.equal(reloads, 1);
  const second = storage.getItem(HOUSE_BABY_KEY);
  assert.match(second, /^[a-f0-9]{64}$/);
  assert.notEqual(second, first);
  const next = open(storage);
  assert.equal(next.list.value, second);
  assert.equal(next.nodes["babyz-stock-name"].value, otherName);
  assert.equal(next.appearance.value, "ABX");
  assert.equal(next.nodes["baby-care"].dataset.lastMealTime, "0");
  assert.notEqual(next.nodes["babyz-storage"].dataset.favoriteFood, "108");
  next.travel("Nursery");
  next.feed({fullness: 56, lastMealTime: 222});
  next.rename(original);
  assert.match(next.status(), /another name/i);
  const {file} = await exportBabyzBackup({storage});
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file});
  for (const source of [storage, restored]) {
    const other = open(source);
    assert.equal(other.list.options.length, 2);
    assert.equal(other.list.value, second);
    assert.equal(other.nodes["babyz-storage"].dataset.room, "Nursery");
    assert.equal(other.nodes["baby-care"].dataset.fullness, "56");
    other.switch(code);
    assert.equal(source.getItem(HOUSE_BABY_KEY), second);
    other.switch(first);
    const previous = open(source);
    assert.equal(previous.list.value, first);
    assert.equal(previous.nodes["babyz-stock-name"].value, original);
    assert.equal(previous.appearance.value, "");
    assert.equal(previous.nodes["babyz-storage"].dataset.room, "Kitchen");
    assert.equal(previous.nodes["baby-care"].dataset.lastMealTime, "111");
    assert.equal(previous.nodes["babyz-storage"].dataset.favoriteFood, "108");
    previous.switch(second);
    assert.equal(open(source).nodes["baby-care"].dataset.lastMealTime, "222");
  }
});

// The Playroom supplies a separate document for each companion. Its actors have no
// stock form or care controls of their own, but share the house's Back Up and Restore.
async function playmateHouse() {
  const storage = memoryStorage(), first = await sha256(authoredBaby());
  const open = (options = {}) => bound(stockHouse(first), storage, {reload() {}, ...options});
  const original = open();
  original.travel("Kitchen");
  original.appearance.value = "ABX";
  original.add(BABY_NAMES.other);
  const second = storage.getItem(HOUSE_BABY_KEY), next = open();
  next.travel("Nursery");
  next.appearance.value = "";
  next.add(BABY_NAMES.source);
  const selected = storage.getItem(HOUSE_BABY_KEY);
  open().travel("Playroom");
  const actors = [];
  function bindPlaymates(doc, {bind, active}) {
    assert.equal(active.id, selected);
    for (const id of [first, second]) {
      const page = withDiaperClock(withSpeech(roomPage("Playroom")));
      for (const name of ["baby-care", "baby-live", "held-audio"]) page.nodes[name] = {dataset: {}};
      page.nodes["babyz-storage-status"] = doc.getElementById("babyz-storage-status");
      const handle = bind(page.doc, id);
      assert.ok(handle);
      actors.push({page, handle});
    }
    return {
      flushProgress() { for (const {handle} of actors) handle.flushProgress(); },
      stop() { for (const {handle} of actors) handle.stop(); },
    };
  }
  const record = id => JSON.parse(storage.getItem("babyz:adoption:" + id));
  return {storage, first, second, selected, record, actors, play: options => open({bindPlaymates, ...options})};
}

test("Restore this baby keeps both guests' care, the selected room and playmate memories", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {first, second, selected, storage, play, actors, record} = await playmateHouse();
  const original = record(selected), group = JSON.stringify({active: selected, ids: [first, second]});
  const {file} = await exportBabyzBackup({storage, houseFirst: first});
  storage.setItem(HOUSE_PLAYMATES_KEY, group);
  let reloads = 0;
  const page = play({confirm: () => true, reload() { reloads++; }});
  page.play();
  actors[0].page.play();
  assert.equal(record(selected).playedAt, original.adoptedTime);
  assert.equal(record(first).playedAt, original.adoptedTime);
  assert.equal(record(second).playedAt, undefined);
  page.feed({fullness: 38});
  page.travel("Kitchen");
  actors[0].page.feed({fullness: 17});
  actors[1].page.feed({fullness: 29});
  const meeting = JSON.stringify({[second]: {lastInteraction: 10, value: 34}});
  storage.setItem(babyzRelationsKey(selected), meeting);
  // A meeting in another tab should cancel the first attempt.
  await page.recoverFrom(file);
  assert.equal(reloads, 0);
  assert.match(page.status(), /another tab/i);
  const current = play({confirm: () => true, reload() { reloads++; }});
  await current.recoverFrom(file);
  assert.equal(reloads, 1, current.status());
  assert.equal(record(selected).room, "Kitchen");
  assert.equal(record(selected).care.fullness, original.care.fullness);
  assert.equal(record(selected).playedAt, undefined);
  assert.equal(record(first).playedAt, original.adoptedTime);
  assert.equal(record(second).playedAt, undefined);
  assert.equal(record(first).care.fullness, 17);
  assert.equal(record(second).care.fullness, 29);
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), group);
  assert.equal(storage.getItem(babyzRelationsKey(selected)), meeting);
});

test("switching babies continues the house minute for the new group without changing anyone's saved counters", async () => {
  const {first, second, storage, play, actors} = await playmateHouse();
  const session = memoryStorage(), leave = play({session});
  const before = createBabyState(leave.doc);
  // A baby left behind in a crib still tracks the shell. Two ticks remain.
  Object.assign(before, {developmentTicks: 1510, awayTicks: 168});
  const prior = JSON.parse(storage.getItem(babyzDevelopmentKey(second)));
  leave.switch(second);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), second);
  const friend = roomPage("Kitchen");
  const entered = bound(stockHouse(first), storage, {session, reload() {}, bindPlaymates(doc, {bind}) {
    assert.ok(bind(friend.doc, first));
  }});
  assert.equal(actors.length, 2);
  for (const page of [entered, friend]) {
    const state = createBabyState(page.doc);
    assert.equal(state.minuteOffset, 838);
    assert.equal(state.developmentTicks, 0);
    assert.equal(state.minutesOut, 0);
  }
  assert.equal(JSON.parse(storage.getItem(babyzDevelopmentKey(second))).days, prior.days);
  // A fresh launch consumes no stale handoff and another tab plays independently.
  assert.equal(createBabyState(bound(stockHouse(first), storage, {session}).doc).minuteOffset, 0);
  assert.equal(createBabyState(bound(stockHouse(first), storage).doc).minuteOffset, 0);
});

test("Play Together and a change of appearance continue the same minute only once", async () => {
  const {first, storage} = await playmateHouse();
  const session = memoryStorage();
  let apply;
  const open = () => bound(stockHouse(first), storage, {session, reload() {},
    bindPlaymates(doc, {reload}) { apply = reload; }});
  const page = open();
  createBabyState(page.doc).developmentTicks = 7 * 840 + 661;
  apply();
  const together = open(), playing = createBabyState(together.doc);
  assert.equal(playing.minuteOffset, 661);
  playing.developmentTicks = 240;
  together.appearance.value = "ABX";
  together.rename(together.nodes["babyz-stock-name"].value);
  const resumed = open();
  assert.equal(createBabyState(resumed.doc).minuteOffset, 61);
  // Seven minutes repeat both the minute and the 98-frame music beat.
  assert.equal(resumed.nodes["babyz-storage"].shellFrame(), 901);
  assert.equal(createBabyState(open().doc).minuteOffset, 0);
});

for (const count of ["native", "browser"]) {
  test("a continuing " + count + " visit survives Play Together, Grandma and a change of lead", async () => {
    const first = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage(), files = [];
    const save = count === "native" ? fullBaby({role: "other"}) : authoredBaby({role: "other"});
    const slots = savedBabyLayout(save)?.spotLists;
    const visits = page => Number(page.nodes["babyz-storage"].dataset.visits);
    const continuing = page => page.nodes["babyz-storage"].dataset.continuingVisit;
    function open(guest) {
      const page = stockHouse(first);
      return bound(page, storage, {session, reload() {}, confirm: () => true, download: file => files.push(file),
        bindPlaymates(doc, {active, bind}) {
          if (!guest || active?.id === guest) return;
          page.friend = roomPage("Playroom");
          const actor = bind(page.friend.doc, guest);
          assert.ok(actor);
          return {guestIds: () => [guest], flushProgress: actor.flushProgress, stop: actor.stop};
        }});
    }
    await open().importBaby(new File([save], readBabySave(save) + ".baby"));
    const solo = bound(withPlaymateChoices(stockHouse(first)), storage, {session, reload() {}});
    const id = solo.list.value;
    assert.notEqual(id, first);
    const expected = (readSavedCare(save, slots)?.visits ?? 0) + 1;
    assert.equal(visits(solo), expected);
    solo.invite(first);
    const together = open(first), resident = visits(together.friend);
    assert.deepEqual([continuing(solo), continuing(together), continuing(together.friend)], ["false", "true", "false"]);
    assert.equal(visits(together), expected);
    assert.equal(resident, 2);
    together.send.click();
    assert.equal(together.list.value, first);
    assert.equal(visits(together), resident);
    assert.equal(continuing(together), "true");
    together.away.value = id;
    together.bring.click();
    const returned = open(first);
    assert.equal(returned.list.value, id);
    assert.equal(returned.nodes["babyz-storage"].dataset.fromGrandma, "true");
    assert.equal(visits(returned), expected + 1);
    assert.equal(visits(returned.friend), resident);
    assert.deepEqual([continuing(returned), continuing(returned.friend)], ["false", "true"]);
    returned.take.click();
    const bytes = new Uint8Array(await files[0].arrayBuffer());
    assert.deepEqual(bytes, editCareFields(save, {}, slots, {visits: expected + 1}));
    returned.switch(first);
    const switched = open(), reopened = open();
    assert.deepEqual([visits(switched), continuing(switched)], [resident, "true"]);
    assert.deepEqual([visits(reopened), continuing(reopened)], [resident + 1, "false"]);
  });
}

test("a continuing visit cannot mask a newer save, a long absence or a blocked tab handoff", async () => {
  const first = await sha256(authoredBaby());
  for (const change of ["save", "absence", "blocked"]) {
    const storage = memoryStorage(), session = memoryStorage();
    const open = (elapsed = 0) => bound(stockHouse(first), storage, {session, reload() {},
      now: () => 1_000_000_000 + elapsed, random: () => 396});
    const page = open();
    Object.assign(createBabyState(page.doc), {careDeadline: 1200, diaper: {block: 89}});
    if (change === "blocked") session.setItem = () => { throw new Error("Blocked"); };
    page.appearance.value = "ABX";
    page.rename(page.nodes["babyz-stock-name"].value);
    const key = "babyz:adoption:" + first;
    if (change === "save") {
      const record = JSON.parse(storage.getItem(key));
      record.care.savedTime++;
      storage.setItem(key, JSON.stringify(record));
    }
    const loaded = open(change === "absence" ? 181 * 60 : 1);
    const state = createBabyState(loaded.doc);
    assert.equal(loaded.nodes["babyz-storage"].dataset.visits, "2", change);
    assert.equal(state.careDeadline, 0, change);
    assert.equal(loaded.nodes["babyz-storage"].resumeRhythms, undefined, change);
  }
});

function groupVisit(first, storage) {
  const session = memoryStorage();
  return (ids, now = () => 1_000_000_000) => {
    let apply;
    const friends = ids.map(() => roomPage("Playroom"));
    const main = bound(stockHouse(first), storage, {session, now, reload() {}, bindPlaymates(doc, {bind, reload, flushProgress}) {
      const guests = ids.map((id, i) => bind(friends[i].doc, id));
      // Play Together saves each visit before the house is rebuilt.
      apply = stopPlayback => {
        flushProgress(true);
        if (stopPlayback) {
          for (const guest of guests) guest.stop();
          stopPlayback();
        }
        reload();
      };
      return {
        flushProgress(ending) { for (const guest of guests) guest.flushProgress(ending); },
        stop() { for (const guest of guests) guest.stop(); }
      };
    }});
    return {apply, main, friends};
  };
}

test("Play Together keeps one launch time for the group and a fresh visit starts a new one", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  const start = 1_000_000_000;
  const launched = page => createBabyState(page.doc, () => 0, () => null).sessionStart;
  const pair = enter([second], () => start);
  assert.equal(launched(pair.main), start);
  pair.apply();
  const group = enter([first, second], () => start + 8);
  assert.deepEqual([group.main, ...group.friends].map(launched), [start, start, start]);
  group.apply();
  assert.equal(launched(enter([first], () => start + 20).main), start);
  assert.equal(launched(enter([first], () => start + 21).main), start + 21);
});

test("only continuing babies keep their own care deadline through Play Together and a change of lead", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  function state(page, offset) {
    page.doc.defaultView = {...page.doc.defaultView, performance: {timeOrigin: 1000 + offset * 17}};
    return createBabyState(page.doc, () => 0, () => null);
  }
  const before = enter([second]);
  // No fraction of a play minute needs to move. The care clocks still do.
  state(before.main, 0).careDeadline = 1600;
  state(before.friends[0], 0).careDeadline = 1100;
  before.apply();
  const after = enter([first, second]);
  assert.equal(state(after.main, 100).careDeadline, 1500);
  assert.equal(state(after.friends[1], 100).careDeadline, 1000);
  assert.equal(state(after.friends[0], 100).careDeadline, 0);
  after.main.switch(second);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), second);
  assert.equal(state(enter([]).main, 150).careDeadline, 950);
  assert.equal(state(enter([]).main, 160).careDeadline, 0);
});

test("Play Together keeps the care block, illness clocks and seat cries of each continuing baby only", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  function open(ids) {
    const {main, friends, apply} = enter(ids);
    return {apply, babies: [main, ...friends].map(page => createBabyState(page.doc, () => 0, () => null))};
  }
  const start = open([second]);
  // Both babies reach the minute boundary. Only the seat cry ages while the baby is away.
  Object.assign(start.babies[0], {diaper: {block: 96}, developmentTicks: 75, lastHeldOrTickled: 20,
                                  dirtySince: 5, ticks: 40, carriedTicks: 5, awayTicks: 344, minuteOffset: 421, lastSeatCry: 840});
  Object.assign(start.babies[1], {diaper: {block: 8}, developmentTicks: 200, hungrySince: 10, ticks: 133,
                                  awayTicks: 219, minuteOffset: 421, lastSeatCry: 421});
  start.apply();
  const next = open([first, second]);
  const [lead, joining, staying] = next.babies;
  assert.deepEqual([lead.lastHeldOrTickled, lead.dirtySince, lead.hungrySince], [-55, -70, null]);
  assert.deepEqual([staying.lastHeldOrTickled, staying.dirtySince, staying.hungrySince], [-200, null, -190]);
  assert.deepEqual([joining.lastHeldOrTickled, joining.dirtySince, joining.hungrySince], [0, null, null]);
  assert.deepEqual(next.babies.map(baby => baby.lastSeatCry), [0, null, -419]);
  // Choose again before the first update in the rebuilt room.
  next.apply();
  const again = open([second]);
  assert.deepEqual(again.babies.map(baby => baby.pendingBlock), [96, 8]);
  assert.deepEqual(again.babies.map(baby => baby.priorUpdates), [45, 133]);
  assert.deepEqual(again.babies.map(baby => baby.lastSeatCry), [0, -419]);
  assert.equal(again.babies[0].dirtySince, -70);
  const fresh = open([]).babies[0];
  assert.equal(fresh.pendingBlock, undefined);
  assert.equal(fresh.priorUpdates, 0);
  assert.equal(fresh.dirtySince, null);
  assert.equal(fresh.lastSeatCry, null);
});

test("Play Together keeps standing, search and player request waits only for babies already playing", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  function open(ids) {
    const {main, friends, apply} = enter(ids);
    return {apply, babies: [main, ...friends].map(page => createBabyState(page.doc, () => 0, () => null))};
  }
  const start = open([second]);
  // The shell wraps at the minute boundary. Only the baby's own updates count toward an early visit.
  // The lead just finished a search. The guest has one frame left before another search can start.
  Object.assign(start.babies[0], {developmentTicks: 2519, awayTicks: 1, dramaFive: [2520], dramaSeven: [841], dramaEight: [2520]});
  Object.assign(start.babies[1], {developmentTicks: 2600, awayTicks: 760, dramaFive: [1681], dramaSeven: [3360], dramaEight: [2941]});
  const waits = baby => [baby.dramaFive, baby.dramaSeven, baby.dramaEight, baby.priorRunUpdates];
  start.apply();
  const next = open([first, second]);
  const lead = [[0], [-1679], [0], 2519], guest = [[-1679], [0], [-419], 2520], fresh = [[], [], [], 0];
  assert.deepEqual(next.babies.map(waits), [lead, fresh, guest]);
  next.apply();
  assert.deepEqual(open([second]).babies.map(waits), [lead, guest]);
  assert.deepEqual(waits(open([]).babies[0]), fresh);
});

test("Play Together keeps each request and its timing with the baby who made it", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  const state = page => createBabyState(page.doc, () => 0, () => null);
  const start = enter([second]);
  // Both babies reach a minute boundary. The lead wants a lift and the guest wants milk.
  Object.assign(state(start.main), {developmentTicks: 8350, awayTicks: 50, dramaFour: [8261, 7900, 6500, 1],
    want: {concept: 31, strength: 50, start: 8261}});
  Object.assign(state(start.friends[0]), {developmentTicks: 8400, dramaFour: [8350],
    want: {concept: 108, strength: 100, start: 8350}});
  start.apply();
  const next = enter([first, second]);
  const [lead, arriving, visiting] = [next.main, ...next.friends].map(state);
  assert.deepEqual(lead.want, {concept: 31, strength: 50, start: -139});
  assert.deepEqual(lead.dramaFour, [-139, -500, -1900]);
  assert.equal(arriving.want, null);
  assert.equal(arriving.dramaFour, null);
  assert.deepEqual(visiting.want, {concept: 108, strength: 100, start: -50});
  assert.deepEqual(visiting.dramaFour, [-50]);
  // Answering the lead's request leaves its history. The guest still wants milk after taking the lead.
  lead.want = null;
  next.apply();
  const again = enter([second]), answered = state(again.main);
  assert.equal(answered.want, null);
  assert.deepEqual(answered.dramaFour, lead.dramaFour);
  assert.deepEqual(state(again.friends[0]).want, visiting.want);
  again.main.switch(second);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), second);
  assert.deepEqual(state(enter([]).main).want, visiting.want);
  assert.equal(state(enter([]).main).want, null);
});

test("a continuing listener keeps its own recent speech, crying, pickup and dressing history", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  function listen(page) {
    page.nodes["baby-voice"] = {dataset: {babble: "103"}};
    return createBabyState(page.doc, () => 0, () => null);
  }
  const start = enter([second]);
  listen(start.main).developmentTicks = 850;
  const guest = listen(start.friends[0]);
  Object.assign(guest, {developmentTicks: 805, awayTicks: 45});
  Object.assign(guest.voice, {dramaZero: [849], dramaOne: [840, 830, 820], dramaThree: [850],
                              dramaSix: [849, 849, 600, 400]});
  start.apply();
  const next = enter([first, second]);
  const history = ({voice}) => [voice.dramaZero, voice.dramaOne, voice.dramaThree, voice.dramaSix];
  assert.deepEqual(history(listen(next.main)), [[], [], [], []]);
  assert.deepEqual(history(listen(next.friends[0])), [[], [], [], []]);
  const visitor = listen(next.friends[1]);
  assert.deepEqual(history(visitor), [[9], [0, -10, -20], [10], [9, 9, -240]]);
  next.apply();
  assert.deepEqual(history(listen(enter([second]).friends[0])), history(visitor));
  assert.deepEqual(history(listen(enter([second]).friends[0])), [[], [], [], []]);
});

test("Play Together remembers the last lesson, discipline and noise for the same listener", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  function listen(page) {
    page.nodes["baby-voice"] = {dataset: {babble: "103"}};
    page.nodes["babyz-voice-words"] = {textContent: JSON.stringify(toyDictionary)};
    return createBabyState(page.doc, () => 0, () => null);
  }
  const start = enter([second]);
  listen(start.main).developmentTicks = 856;
  const guest = listen(start.friends[0]);
  Object.assign(guest, {developmentTicks: 840, awayTicks: 16});
  Object.assign(guest.voice, {disciplined: 2, repeatAfterLesson: 841, soundAt: 828, wanted: 88, vary: false, repeats: 3});
  start.apply();
  const next = enter([first, second]);
  const counts = ({voice}) => [voice.disciplined, voice.repeatAfterLesson, voice.soundAt, voice.wanted, voice.vary, voice.repeats];
  const fresh = [0, 0, -Infinity, -1, undefined, undefined];
  listen(next.main).developmentTicks = 1;
  const [arrival, continuing] = next.friends.map(listen);
  assert.deepEqual(counts(arrival), fresh);
  assert.deepEqual(counts(continuing), [2, 1, -12, 88, false, 3]);
  continuing.developmentTicks++;
  next.apply();
  assert.deepEqual(counts(listen(enter([second]).friends[0])), [2, 0, -Infinity, 88, false, 3]);
  assert.deepEqual(counts(listen(enter([second]).friends[0])), fresh);
});

test("Play Together keeps an active cry, soothing, tears, hiccups and recent touches with the continuing baby", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage);
  function actor(page) {
    page.nodes["baby-voice"] = {dataset: {babble: "103"}};
    page.nodes["baby-eyes"] = {};
    return createBabyState(page.doc, () => 0, () => null);
  }
  const start = enter([second]);
  const lead = actor(start.main);
  Object.assign(lead, {ticks: 30, carriedTicks: 12, hiccups: true, touchedAt: 25});
  Object.assign(lead.voice, {
    soothed: 7, soothedAt: 20,
    tears: {aim: 100, level: 40, up: true, due: true, shown: true},
    cry: {sub: 2, start: 10, concept: 108, chance: 25, sound: 105, plays: 1, wordAt: 15, shed: true, closed: true},
  });
  const guest = actor(start.friends[0]);
  Object.assign(guest, {ticks: 18, hiccups: false});
  Object.assign(guest.voice, {soothed: 4, soothedAt: -Infinity,
                              tears: {aim: 0, level: 20, up: true, due: true, shown: true}});
  start.apply();
  const next = enter([first, second]);
  const [resumedLead, arrival, resumedGuest] = [next.main, ...next.friends].map(actor);
  assert.equal(resumedLead.hiccups, true);
  assert.equal(resumedLead.touchedAt, -17);
  assert.equal(resumedLead.voice.soothed, 7);
  assert.equal(resumedLead.voice.soothedAt, -22);
  assert.deepEqual(resumedLead.voice.tears, {aim: 100, level: 40, up: true, due: true, shown: true});
  const {emotion, ...cry} = resumedLead.voice.cry;
  assert.deepEqual(cry, {sub: 2, start: -32, concept: 108, chance: 25, sound: 105, plays: 1, wordAt: -27,
                         shed: true, closed: true});
  assert.deepEqual(emotion, {emotion: 1, about: null, priority: 100, strength: 50, updates: null});
  assert.equal(resumedLead.emotions[0], emotion);
  assert.equal(arrival.hiccups, false);
  assert.equal(arrival.touchedAt, -Infinity);
  assert.equal(arrival.voice.cry, null);
  assert.equal(arrival.voice.soothed, 0);
  assert.equal(arrival.voice.tears.due, false);
  assert.equal(resumedGuest.voice.cry, null);
  assert.equal(resumedGuest.voice.soothed, 4);
  assert.equal(resumedGuest.voice.soothedAt, -Infinity);
  assert.deepEqual(resumedGuest.voice.tears, {aim: 0, level: 20, up: true, due: true, shown: true});
});

test("a floor nap follows only the same continuing playmate through a group change", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage), current = enter([second]);
  const nap = {room: "Playroom", x: 330, y: 500, turn: -16, action: 575, priority: 99};
  const panel = current.friends[0].nodes["babyz-storage"];
  panel.floorSleepStay = () => nap;
  current.apply(() => { panel.floorSleepStay = () => undefined; });
  const group = enter([first, second]);
  assert.equal(group.main.nodes["babyz-storage"].resumeFloorSleep, undefined);
  assert.equal(group.friends[0].nodes["babyz-storage"].resumeFloorSleep, undefined);
  assert.deepEqual(group.friends[1].nodes["babyz-storage"].resumeFloorSleep, nap);
  assert.equal(enter([second]).friends[0].nodes["babyz-storage"].resumeFloorSleep, undefined);
});

test("a Kitchen seat follows the continuing guest through a reorder and ends with the visit", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage), current = enter([second]);
  const stay = {index: 1, wait: 127, counter: 900, wantsOut: false};
  current.friends[0].nodes["babyz-storage"].chairStay = () => stay;
  current.apply();
  const group = enter([first, second]);
  assert.equal(group.main.nodes["babyz-storage"].resumeChair, undefined);
  assert.equal(group.friends[0].nodes["babyz-storage"].resumeChair, undefined);
  assert.deepEqual(group.friends[1].nodes["babyz-storage"].resumeChair, stay);
  assert.equal(enter([second]).friends[0].nodes["babyz-storage"].resumeChair, undefined);
});

test("stopping the old actors before the house reloads preserves the last position of each guest", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage), current = enter([first, second]);
  const [crib, bath] = current.friends.map(page => page.nodes["babyz-storage"]);
  const mainPanel = current.main.nodes["babyz-storage"];
  crib.cribStay = () => ({index: 0, status: 1});
  bath.seatStay = () => ({kind: "bath", action: 500, count: 12, wait: 80, wantsOut: false, turn: 0});
  mainPanel.chairStay = () => ({index: 1});
  current.apply(() => {
    crib.cribStay = bath.seatStay = () => undefined;
  });
  const resumed = enter([second, first]);
  const [bathing, sleeping] = resumed.friends.map(page => page.nodes["babyz-storage"]);
  assert.deepEqual(resumed.main.nodes["babyz-storage"].resumeChair, {index: 1});
  assert.deepEqual(bathing.resumeSeat, {kind: "bath", action: 500, count: 12, wait: 80, wantsOut: false, turn: 0});
  assert.deepEqual(sleeping.resumeCrib, {index: 0, status: 1});
  assert.equal(bathing.resumeCrib, undefined);
  assert.equal(sleeping.resumeSeat, undefined);
  assert.equal(enter([second, first]).friends[0].nodes["babyz-storage"].resumeSeat, undefined);
});

test("continuing the house for Play Together disarms pagehide saves across a second boundary", async () => {
  const {first, second, storage} = await playmateHouse();
  const session = memoryStorage();
  let clock = 1_000_000_000;
  let currentMain, currentFriends;
  function attachUnload(page) {
    const handlers = new Set();
    const prevDispatch = page.doc.dispatchEvent;
    page.doc.dispatchEvent = event => {
      prevDispatch?.(event);
      if (event.type === "babyz-diaper-clock") Object.assign(event.detail, {countdown: 840, time: clock});
    };
    page.doc.defaultView = {
      ...page.doc.defaultView,
      addEventListener(type, fn) { if (type === "pagehide") handlers.add(fn); },
      removeEventListener(type, fn) { if (type === "pagehide") handlers.delete(fn); },
    };
    page.firePagehide = () => { for (const fn of [...handlers]) fn(); };
    return page;
  }
  function open(ids) {
    currentFriends = ids.map(() => attachUnload(roomPage("Playroom")));
    const mainPage = attachUnload(withPlaymateChoices(stockHouse(first)));
    currentMain = bound(mainPage, storage, {
      session,
      now: () => clock,
      reload() {
        // Simulate pagehide firing in the next wall-clock second after HOUSE_MINUTE was written.
        clock += 1;
        mainPage.firePagehide();
        for (const friend of currentFriends) friend.firePagehide();
      },
    });
    return {main: currentMain, friends: currentFriends};
  }
  const initial = open([]);
  initial.main.nodes["babyz-storage"].chairStay = () => ({index: 0, wait: 120, counter: 8, wantsOut: false});
  const visitsBefore = initial.main.nodes["babyz-storage"].dataset.visits;
  initial.main.invite(second);
  const resumed = open([second]);
  assert.deepEqual(resumed.main.nodes["babyz-storage"].resumeChair, {index: 0, wait: 120, counter: 8, wantsOut: false});
  assert.equal(resumed.main.nodes["babyz-storage"].dataset.visits, visitsBefore);
});

test("an applied group restores the crib only for the same baby and only once", async () => {
  const {first, second, storage} = await playmateHouse();
  const enter = groupVisit(first, storage), current = enter([second]);
  const stay = {index: 1, status: 1, action: 574};
  current.friends[0].nodes["babyz-storage"].cribStay = () => stay;
  current.apply();
  const group = enter([first, second]);
  assert.equal(group.main.nodes["babyz-storage"].resumeCrib, undefined);
  assert.equal(group.friends[0].nodes["babyz-storage"].resumeCrib, undefined);
  assert.deepEqual(group.friends[1].nodes["babyz-storage"].resumeCrib, stay);
  assert.equal(enter([second]).friends[0].nodes["babyz-storage"].resumeCrib, undefined);
});

test("saving a new appearance continues care only for the same starter and never through a backup", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), session = memoryStorage(), storage = memoryStorage();
  const other = memoryStorage(), restored = memoryStorage();
  const open = target => bound(stockHouse(first), target, {session, reload() {}});
  const separate = open(other);
  separate.rename(separate.nodes["babyz-stock-name"].value);
  const page = open(storage);
  createBabyState(page.doc).careDeadline = 1200;
  page.appearance.value = "ABX";
  page.rename(page.nodes["babyz-stock-name"].value);
  const changed = open(storage);
  assert.equal(createBabyState(changed.doc).careDeadline, 1200);
  assert.equal(changed.nodes["babyz-storage"].dataset.visits, "1");
  changed.appearance.value = "AB";
  changed.rename(changed.nodes["babyz-stock-name"].value);
  // Both starters use the same roster key. A different adoption cannot inherit this visit.
  const replacement = open(other);
  assert.equal(createBabyState(replacement.doc).careDeadline, 0);
  assert.equal(replacement.nodes["babyz-storage"].dataset.visits, "2");
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  assert.equal(createBabyState(open(restored).doc).careDeadline, 0);
});

test("a change of launch day or household cancels a pending house minute", async () => {
  for (const change of ["day", "baby"]) {
    const {first, second, selected, storage, play, actors} = await playmateHouse();
    const session = memoryStorage(), leave = play({session});
    Object.assign(createBabyState(leave.doc), {developmentTicks: 839, careDeadline: 1600});
    createBabyState(actors[1].page.doc, () => 0, () => null).careDeadline = 1300;
    leave.switch(second);
    if (change === "baby") storage.setItem(HOUSE_BABY_KEY, selected);
    const now = () => 1_000_000_000 + (change === "day" ? 86400 : 0);
    const state = createBabyState(bound(stockHouse(first), storage, {session, now}).doc);
    assert.equal(state.minuteOffset, 0);
    assert.equal(state.careDeadline, 0);
  }
});

test("each new baby keeps its own toy traits as a guest and after restoring the house", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {first, actors, play} = await playmateHouse();
  const traits = page => createBabyState(page.doc).spriteTraits;
  const files = [], page = play({download: file => files.push(file)});
  const active = traits(page), starter = traits(actors[0].page), guest = traits(actors[1].page);
  assert.equal(active.filter(Boolean).length, 24);
  assert.notDeepEqual(guest, active);
  assert.notDeepEqual(starter, guest);
  await page.nodes["babyz-back-up"].click();
  assert.deepEqual(traits(play()), active);
  assert.deepEqual(traits(actors[2].page), starter);
  assert.deepEqual(traits(actors[3].page), guest);
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  assert.deepEqual(traits(bound(stockHouse(first), restored)), active);
});

test("each baby remembers the toys it investigated on a visit and after a backup", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {first, selected, storage, actors, play} = await playmateHouse();
  const files = [], page = play({download: file => files.push(file)});
  const state = page => createBabyState(page.doc);
  const guest = state(actors[0].page), host = state(page);
  guest.rememberToy(22);
  host.rememberToy(-19);
  host.rememberToy(-19);
  await page.nodes["babyz-back-up"].click();
  assert.deepEqual([...state(play()).spriteAssociations], [[-19, 0]]);
  assert.deepEqual([...state(actors[2].page).spriteAssociations], [[22, 0]]);
  assert.equal(state(actors[3].page).spriteAssociations.size, 0);
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  const next = bound(stockHouse(first), restored);
  assert.equal(state(next).spriteAssociations.get(-19), 0);
  next.nodes["babyz-storage"].attitudes.associations = [[-19, 20]];
  assert.equal(state(next).spriteAssociations.get(-19), 20);
  storage.setItem(babyzFamiliarKey(selected), "{");
  assert.equal(state(play()).spriteAssociations.size, 0);
});

test("housemates remember separate meetings and throws across visits and a restored backup", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {first, second, selected, actors, play} = await playmateHouse();
  const state = page => createBabyState(page.doc, () => 0, () => null);
  const files = [], page = play({download: file => files.push(file)});
  const host = state(page), guest = state(actors[0].page), other = state(actors[1].page);
  assert.deepEqual([host.houseId, guest.houseId, other.houseId], [selected, first, second]);
  const impression = {value: 0, lastInteraction: 0, lastThrow: 0};
  const reply = {value: 0, lastInteraction: 1_000_000_000, lastThrow: 901};
  host.relations.set(guest, impression);
  guest.relations.set(host, reply);
  await page.nodes["babyz-back-up"].click();
  assert.equal(files.length, 1, page.status());
  const again = state(play()), returning = state(actors[2].page);
  assert.equal(again.relations.has(returning), true);
  assert.deepEqual(again.relations.get(returning), impression);
  assert.deepEqual(returning.relations.get(again), reply);
  assert.equal(again.relations.has(state(actors[3].page)), false);

  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  const reloaded = state(bound(stockHouse(first), restored));
  assert.deepEqual(reloaded.relations.get(guest), impression);
  assert.equal(reloaded.relations.has(other), false);
  assert.deepEqual(JSON.parse(restored.getItem(babyzRelationsKey(first))), {[selected]: reply});
});

test("an invalid throw timestamp leaves the impression and meeting time intact", async () => {
  const {storage, first, selected, actors, play} = await playmateHouse();
  const entry = {value: 0, lastInteraction: 112};
  for (const lastThrow of [-1, 0x80000000, "0", null, 1.5]) {
    storage.setItem(babyzRelationsKey(selected), JSON.stringify({[first]: {...entry, lastThrow}}));
    const host = createBabyState(play().doc), guest = createBabyState(actors.at(-2).page.doc);
    assert.deepEqual(host.relations.get(guest), entry);
  }
});

test("an unreadable meeting record does not displace other playmates or overwrite a newer visit", async () => {
  const {storage, first, second, selected, actors, play} = await playmateHouse();
  const key = babyzRelationsKey(selected), entry = {value: 100, lastInteraction: 0};
  storage.setItem(key, JSON.stringify({[first]: entry, [second]: {...entry, value: 101}, [selected]: entry}));
  const host = createBabyState(play().doc), guest = createBabyState(actors[0].page.doc);
  const other = createBabyState(actors[1].page.doc);
  assert.deepEqual(host.relations.get(guest), entry);
  assert.equal(host.relations.has(other), false);
  assert.equal(host.relations.has(host), false);
  storage.setItem(key, "{");
  const newer = createBabyState(play().doc);
  assert.equal(newer.relations.has(guest), false);
  newer.relations.set(other, entry);
  host.relations.set(guest, {...entry, lastInteraction: 23});
  assert.deepEqual(JSON.parse(storage.getItem(key)), {[second]: entry});
});

test("Back Up carries a household with more than 256 care, book and room keys", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = target => bound(withSpeech(stockHouse(first)), target, {reload() {}, random: () => 4});
  let page = open(storage);
  for (let n = 1; n <= 24; n++) {
    page.add(BABY_NAMES.other + n);
    page = open(storage);
    const state = createBabyState(page.doc);
    state.relations.set({houseId: first}, {value: n, lastInteraction: n});
    state.rememberToy(138);
    page.favorite(112);
    page.toy(92, 333);
    page.diaper(1);
    page.illness({sick: true, spots: visible});
    page.clothes({worn: ["Socks"]});
    page.develop(speechStage);
    page.learn(learned);
    keepBook(storage, page.nodes["babyz-stock-name"].value, [{photo: null, caption: String(n)}]);
  }
  assert.equal(page.list.options.length, 25);
  assert.ok(storage.length > 256);
  const {file, settings} = await exportBabyzBackup({storage});
  assert.equal(settings, storage.length);
  assert.ok(file.size < 128 * 1024);
  const target = memoryStorage();
  await restoreBabyzBackup({storage: target, file, houseFirst: first});
  assert.deepEqual(babyzEntries(target), babyzEntries(storage));
  assert.equal(open(target).list.options.length, 25);
});

test("quota rescue backs up all live playmates and rejects changes from another tab", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {storage, first, second, selected, record, actors, play} = await playmateHouse();
  const files = [], main = play({download: file => files.push(file)});
  const [{page: one}, {page: two}] = actors;
  const before = [...storage.values], write = fullStore(storage);
  main.feed({fullness: 51});
  one.feed({fullness: 62});
  one.clothes({worn: ["Socks"]});
  two.develop(speechStage);
  two.learn(learned);
  two.clock = {countdown: 100, time: 999_999_998};
  two.feed({fullness: 73});
  await main.nodes["babyz-back-up"].click();
  assert.equal(files.length, 1, main.status());
  assert.match(main.status(), /storage.*full/i);
  assert.deepEqual([...storage.values], before);
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  assert.equal(restored.getItem(HOUSE_BABY_KEY), selected);
  for (const [id, fullness] of [[first, 62], [second, 73], [selected, 51]]) {
    assert.equal(JSON.parse(restored.getItem("babyz:adoption:" + id)).care.fullness, fullness);
  }
  assert.deepEqual(JSON.parse(restored.getItem(babyzClothesKey(first))), {worn: ["Socks"]});
  assert.deepEqual(JSON.parse(restored.getItem("babyz:words:" + second)), scores);
  assert.deepEqual(JSON.parse(restored.getItem(babyzDevelopmentKey(second))).diaperClock, two.clock);

  // The first guest still fails to write. That must not mask a newer visit by the main baby.
  const changed = record(selected);
  changed.care.fullness = 12;
  write("babyz:adoption:" + selected, JSON.stringify(changed));
  await main.nodes["babyz-back-up"].click();
  assert.match(main.status(), /Another tab/);
  assert.equal(files.length, 1);
  assert.deepEqual(record(selected), changed);
});

test("Back Up retries each playmate's care and keeps their own rooms and progress in the ZIP", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {storage, first, second, selected, record, actors, play} = await playmateHouse();
  const files = [], main = play({download: file => files.push(file)});
  const [{page: one}, {page: two}] = actors;
  assert.equal(one.nodes["babyz-storage"].dataset.room, "Playroom");
  assert.equal(one.nodes["babyz-storage"].dataset.adoptionId, first);
  assert.equal(two.nodes["babyz-storage"].dataset.adoptionName, BABY_NAMES.other);
  assert.equal(two.nodes["baby-live"].dataset.appearance, "ABX");
  assert.equal(one.nodes["baby-live"].dataset.appearance, undefined);
  assert.equal(two.nodes["babyz-back-up"].click, undefined);
  main.feed({fullness: 51});
  one.feed({fullness: 62});
  one.clothes({worn: ["Socks"]});
  one.diaper(1);
  one.favorite(109, 900);
  two.favorite(-1, 901);
  two.develop(speechStage);
  two.learn(learned);
  two.clock = {countdown: 100, time: 999_999_998};
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === "babyz:adoption:" + second) throw new Error("Storage full");
    write(key, value);
  };
  two.feed({fullness: 73});
  await main.nodes["babyz-back-up"].click();
  assert.equal(files.length, 0);
  storage.setItem = write;
  await main.nodes["babyz-back-up"].click();
  assert.equal(files.length, 1, main.status());
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  assert.equal(restored.getItem(HOUSE_BABY_KEY), selected);
  for (const [id, room, fullness] of [[first, "Kitchen", 62], [second, "Nursery", 73], [selected, "Playroom", 51]]) {
    const saved = JSON.parse(restored.getItem("babyz:adoption:" + id));
    assert.deepEqual(saved, record(id));
    assert.deepEqual([saved.room, saved.care.fullness], [room, fullness]);
  }
  assert.deepEqual(JSON.parse(restored.getItem(babyzFavoriteFoodKey(first))), {concept: 109, time: 900});
  assert.deepEqual(JSON.parse(restored.getItem(babyzFavoriteFoodKey(second))), {concept: -1, time: 901});
  assert.equal(restored.getItem(babyzDiaperKey(first)), "1");
  assert.equal(restored.getItem(babyzDiaperKey(second)), null);
  assert.deepEqual(JSON.parse(restored.getItem(babyzClothesKey(first))), {worn: ["Socks"]});
  assert.deepEqual(JSON.parse(restored.getItem("babyz:words:" + second)), scores);
  assert.deepEqual(JSON.parse(restored.getItem(babyzDevelopmentKey(second))).diaperClock, two.clock);
});

test("restoring one .baby saves the imported playmate's pending meal and latest countdown first", async () => {
  const first = await sha256(authoredBaby()), main = fullBaby({role: "source"});
  const companion = fullBaby({role: "other", dependent: true});
  const file = bytes => new File([bytes], readBabySave(bytes) + ".baby");
  for (const refused of [false, true]) {
    const storage = memoryStorage(), lobby = fileManagerHouse(first, storage);
    const {id} = await lobby.files.add(file(companion));
    await lobby.importBaby(file(main));
    const guest = withDiaperClock(roomPage("Playroom"));
    const page = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) { return bind(guest.doc, id); }});
    const active = page.list.value, chooser = page.nodes["babyz-restore-file"];
    page.feed({fullness: 81});
    page.favorite(116, 1200);
    const write = storage.setItem;
    if (refused) storage.setItem = (key, value) => {
      if (key === babyzBabyKey(id)) throw new Error("Storage full");
      write(key, value);
    };
    guest.feed({fullness: 73});
    guest.favorite(111, 1300);
    guest.clock = {countdown: 123, time: 999_999_998};
    const before = babyzEntries(storage);
    chooser.files = [file(main)];
    await chooser.change();
    if (refused) {
      assert.equal(page.reloads, 0);
      assert.match(page.status(), /Storage full/);
      assert.deepEqual(babyzEntries(storage), before);
      storage.setItem = write;
      await chooser.change();
    }
    assert.equal(page.reloads, 1, page.status());
    assert.equal(readCareFields(readKeptBaby(storage, active).save).fullness, readCareFields(main).fullness);
    const saved = readKeptBaby(storage, id).save;
    assert.equal(readCareFields(saved).fullness, 73);
    assert.deepEqual(readSavedCare(saved, savedBabyLayout(saved).spotLists).diaperClock, guest.clock);
    assert.equal(readSavedCare(saved, savedBabyLayout(saved).spotLists).favoriteFoodTime, 1300);
    assert.deepEqual(JSON.parse(storage.getItem(babyzFavoriteFoodKey(id))), {concept: 111, time: 1300});
    assert.deepEqual(JSON.parse(storage.getItem(babyzFavoriteFoodKey(active))), {concept: 111, time: 0});
  }
});

test("Restore accounts for playmate saves during the read and stops later events and pagehide", async () => {
  const {exportBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {storage, first, second, actors, play, record} = await playmateHouse();
  const {file} = await exportBabyzBackup({storage});
  const initial = record(first);
  let loads = 0;
  const main = play({reload() { loads++; }, loadBackup() {
    actors[0].page.feed({fullness: 88});
    assert.equal(record(first).care.fullness, 88);
    return import("../../web/babyz/backup.mjs");
  }});
  const chooser = main.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  assert.equal(loads, 1, main.status());
  const one = actors[0].page;
  one.feed({fullness: 91});
  one.clock = {countdown: 0, time: 999_999_998};
  one.hide();
  assert.deepEqual(record(first), initial);
  // The other companion still matches every byte. A stale-tab check alone
  // would let its old page write another meal and countdown after Restore.
  const two = actors[1].page;
  const before = new Map(storage.values);
  two.feed({fullness: 78});
  two.clock = {countdown: 123, time: 999_999_998};
  two.hide();
  assert.equal(record(second).care.fullness, 50);
  assert.deepEqual(storage.values, before);
});

test("an import keeps its own toy weights and the average association for each matching class", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => bound(stockHouse(first), storage, {reload() {}, confirm: () => true});
  const piano = 10044, drum = 10030;
  const sample = fullBaby({role: "source", code: "9-jdbc-daem-dgd", dependent: true, ancestry: true,
    spriteTraits: {0: [-4, 1, 0, 0, 0, 8, 2], 1: [-1, 1, 0, 0, 0, 77], 10: [24, 0, 5, 2, 8, 55, 1],
      11: [34, 0, 0, 0, 0, 0], 20: [103, 0, 0, 0, 2, 80], 42: [74, 0, 0, 0, 25, 12]},
    associations: {keys: [
      {classId: piano, indices: [0], uuid: new Uint8Array(16).fill(1)},
      {classId: piano, indices: [1, 2]}, {classId: drum, indices: [3, 0]}, {classId: drum, indices: [2]},
      {classId: 91, indices: [-1]}, {classId: 92, indices: [0, 8]}, {classId: 93, indices: [4]},
      {classId: 94, indices: []}, {classId: 95, indices: [5]}],
      values: [100, -50, -11, 1, 101, 2], times: [1, 7, 2, 0, 6]}});
  await open().importBaby(new File([sample], readBabySave(sample) + ".baby"));
  const page = open(), state = createBabyState(page.doc, () => 0, () => null, 17 * 120);
  assert.deepEqual(state.spriteAssociations, new Map([[piano, -30], [drum, 50]]));
  assert.deepEqual(state.spriteTraits[0], {value: -4, mask: true, range: 0, drift: 0, rate: 0, deadline: 0, weight: 8, mode: 2});
  assert.deepEqual(state.spriteTraits[10], {value: 24, mask: false, range: 8, drift: 4, rate: 2, deadline: 0, weight: 55, mode: 1});
  for (const index of [1, 11, 20]) assert.equal(state.spriteTraits[index], undefined);
  assert.equal(state.spriteTraits[42].value, 74);
  assert.equal(page.nodes["babyz-storage"].dataset.attitudes, undefined);
  assert.equal(createBabyState(page.doc).spriteTraits[10].drift, 5);
});

test("a saved baby's goal values, ranges and adjustments reach only that baby's behavior", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => bound(stockHouse(first), storage, {reload() {}, confirm: () => true});
  const sample = fullBaby({role: "other", code: "9-jdbc-daem-dgd", dependent: true, goalTraits: {
    1: [75, 0, 4, 2, 41], 2: [-1, 0, 0, 0], 3: [51, 0, 0, 0, -1],
    4: [101, 0, 0, 0], 5: [80, 0, -6, 1], 6: [-2147483644, 1, 0, 0], 7: [60, 0, 1, 0],
  }});
  const start = open();
  const fresh = createBabyState(start.doc);
  assert.equal(fresh.goalTraits.length, 10);
  assert.equal(fresh.traitZero, fresh.goalTraits[0]);
  assert.equal(fresh.goalTraits[5].value, 0);
  await start.importBaby(new File([sample], readBabySave(sample) + ".baby"));
  const page = open(), before = readKeptBaby(storage, storage.getItem(HOUSE_BABY_KEY)).save;
  const baby = createBabyState(page.doc, () => 0, () => null, 17 * 120);
  assert.equal(baby.traitZero, baby.goalTraits[0]);
  assert.deepEqual(baby.goalTraits[1], {value: 75, range: 41, mask: false, drift: 3, rate: 2, deadline: 0});
  assert.equal(baby.goalTraits[2].value, -1);
  for (const index of [3, 4, 7]) assert.equal(baby.goalTraits[index], undefined);
  assert.deepEqual(baby.goalTraits[5], {value: 80, range: 8, mask: false, drift: -4, rate: 1, deadline: 0});
  assert.equal(baby.goalTraits[6].mask, true);
  assert.equal(baby.goalTraits[6].value, -2147483644);
  assert.equal(page.nodes["babyz-storage"].dataset.attitudes, undefined);
  assert.equal(createBabyState(page.doc).goalTraits[5].drift, -6);
  assert.deepEqual(readKeptBaby(storage, storage.getItem(HOUSE_BABY_KEY)).save, before);
});

test("a download saves the live trait adjustments, not a feeding comparison or the dependent's values", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => fileManagerHouse(first, storage, {download: file => files.push(file)});
  const source = fullBaby({role: "source", dependent: true, ancestry: true, trait: [29, 0, 5, 1],
    goalTraits: {1: [33, 0, -5, 2], 2: [-1, 0, 3, 1], 3: [5, 1, 3, 1], 4: [120, 0, 3, 1]},
    spriteTraits: {10: [24, 0, -6, 1, 8, 55, 1]}});
  await open().importBaby(new File([source], readBabySave(source) + ".baby"));
  const page = open(), id = page.list.value, period = 17 * 60;
  let elapsed = period;
  page.doc.defaultView.performance = {now: () => elapsed};
  const baby = createBabyState(page.doc);
  assert.equal(feedingTrait(baby.traitZero, elapsed), 32);
  assert.equal(baby.traitZero.drift, 4);
  page.feed({fullness: 97});
  elapsed = 2 * period;
  const kept = readKeptBaby(storage, id).save;
  page.take.click();
  assert.equal(files.length, 1, page.status());
  const copy = new Uint8Array(await files[0].arrayBuffer()), layout = savedBabyLayout(copy);
  assert.deepEqual(layout.traitZero, [29, 4, 1]); // Exact deadline, no further source adjustment.
  assert.equal(layout.attitudes.goals[1].drift, -4);
  assert.equal(layout.attitudes.sprites[10].drift, -4);
  assert.deepEqual(changedOffsets(kept, copy).filter(at => at >= 0x435), savedBabyLayout(source).driftRows.map(row => row.at));
  assert.deepEqual(readKeptBaby(storage, id).save, kept);
  page.switch(first);
  const other = open(), member = other.files.list().find(item => item.id === id);
  assert.deepEqual(new Uint8Array(await other.files.read(member).file.arrayBuffer()), copy);
  other.switch(id);
  const returning = createBabyState(open().doc);
  assert.deepEqual([returning.traitZero.drift, returning.goalTraits[1].drift, returning.spriteTraits[10].drift], [4, -4, -4]);
});

test("Play Together keeps an imported baby's trait deadlines across repeated group changes", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage(), files = [];
  const source = fullBaby({role: "source", trait: [29, 0, 5, 1], spriteTraits: {10: [24, 0, -6, 2, 8, 55, 1]}});
  await fileManagerHouse(first, storage).importBaby(new File([source], readBabySave(source) + ".baby"));
  const period = 60 * 17;
  function open(offset) {
    const page = withPlaymateChoices(stockHouse(first));
    page.doc.defaultView.performance = {timeOrigin: 1_000_000_000_000 + offset, now: () => period};
    return bound(page, storage, {session, reload() {}, download: file => files.push(file)});
  }
  async function download(page) {
    page.take.click();
    assert.equal(files.length, 1, page.status());
    return savedBabyLayout(new Uint8Array(await files.pop().arrayBuffer()));
  }
  const solo = open(0), baby = createBabyState(solo.doc);
  assert.equal(feedingTrait(baby.traitZero, period), 32);
  solo.invite(first);
  const pair = open(period), continuing = createBabyState(pair.doc, undefined, undefined, period);
  // Exactly at the source deadline. The temporary feeding comparison sees both periods.
  assert.equal(feedingTrait(continuing.traitZero, period), 31);
  const together = await download(pair);
  assert.deepEqual(together.traitZero, [29, 4, 1]);
  assert.equal(together.attitudes.sprites[10].drift, -6);
  pair.choices[0].checked = false;
  pair.nodes["babyz-playmates"].submit({preventDefault() {}});
  const alone = open(2 * period);
  createBabyState(alone.doc, undefined, undefined, period);
  const later = await download(alone);
  // One full period past the goal deadline, exactly at the slower toy deadline.
  assert.deepEqual(later.traitZero, [29, 3, 1]);
  assert.equal(later.attitudes.sprites[10].drift, -6);
  // A fresh visit loads the saved amount and applies StreamIn again.
  const fresh = createBabyState(open(3 * period).doc, undefined, undefined, period);
  assert.equal(fresh.traitZero.drift, 3);
  assert.equal(fresh.traitZero.deadline, 0);
});

test("a damaged Play Together trait clock falls back to the saved adjustments", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage();
  const source = fullBaby({role: "source", trait: [29, 0, 5, 1]});
  await fileManagerHouse(first, storage).importBaby(new File([source], readBabySave(source) + ".baby"));
  const period = 60 * 17, origin = 1_000_000_000_000;
  function open(timeOrigin) {
    const page = withPlaymateChoices(stockHouse(first));
    page.doc.defaultView.performance = {timeOrigin, now: () => period};
    return bound(page, storage, {session, reload() {}});
  }
  const solo = open(origin);
  createBabyState(solo.doc);
  solo.invite(first);
  const handoff = JSON.parse(session.getItem("babyz:house-minute"));
  const {rhythms} = Object.values(handoff.care)[0];
  for (const clock of [{origin, deadlines: []}, {origin, deadlines: [181]}, {origin: origin + 2 * period, deadlines: [120]}]) {
    rhythms.traits = clock;
    session.setItem("babyz:house-minute", JSON.stringify(handoff));
    const page = open(origin + period);
    assert.equal(page.nodes["babyz-storage"].dataset.continuingVisit, "true");
    const baby = createBabyState(page.doc, undefined, undefined, period);
    assert.equal(baby.traitZero.drift, 3);
    assert.equal(baby.traitZero.deadline, 0);
  }
});

test("Restore replays bounded adjustments, accepts earlier copies and checks every other trait byte", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => fileManagerHouse(first, storage);
  const source = (editBody) => fullBaby({role: "source", trait: [29, 0, -4, 1], dependent: true,
    goalTraits: {1: [49, 0, 0, 2], 2: [9, 1, 3, 1]}, editBody});
  const original = source(), file = bytes => new File([bytes], readBabySave(original) + ".baby");
  const [{at}] = savedBabyLayout(original).driftRows;
  const changed = (value, offset = 0) => source(body => {
    new DataView(body.buffer).setInt32(at - 0x435 + offset, value, true);
    return body;
  });
  await open().importBaby(file(original));
  async function restore(bytes, expected) {
    const page = open(), chooser = page.nodes["babyz-restore-file"], before = new Map(storage.values);
    chooser.files = [file(bytes)];
    await chooser.change();
    assert.equal(page.reloads, expected, page.status());
    if (!expected) assert.deepEqual(storage.values, before);
  }
  await restore(changed(0), 1);
  assert.equal(createBabyState(open().doc).traitZero.drift, 0);
  // Opposite sign, larger adjustment, rate, base, previously unadjusted row and mask.
  for (const bad of [changed(1), changed(-5), changed(2, 4), changed(30, -15), changed(1, 23), changed(0, 46)]) {
    await restore(bad, 0);
  }
  await restore(changed(-2), 1);
  assert.equal(createBabyState(open().doc).traitZero.drift, -2);
  await restore(original, 1);
  assert.equal(createBabyState(open().doc).traitZero.drift, -4);
});

test("a refused care write leaves the earlier adjustments intact and a quiet retry keeps the elapsed change", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), original = fullBaby({role: "source"});
  const open = () => bound(withDiaperClock(stockHouse(first)), storage, {reload() {}, confirm: () => true});
  await open().importBaby(new File([original], readBabySave(original) + ".baby"));
  const page = open(), id = page.list.value, key = babyzDevelopmentKey(id);
  page.doc.defaultView.performance = {now: () => 17 * 240};
  createBabyState(page.doc);
  const set = storage.setItem, previous = new Map(storage.values);
  storage.setItem = (name, value) => {
    if (name === babyzBabyKey(id)) throw new Error("Full");
    set(name, value);
  };
  page.hide();
  assert.deepEqual(storage.values, previous);
  storage.setItem = set;
  page.hide();
  assert.equal(createBabyState(open().doc).traitZero.drift, -2);
  const progress = JSON.parse(storage.getItem(key));
  for (const drifts of [[1], [-5], [-1.5], [-2, -3], null]) {
    storage.setItem(key, JSON.stringify({...progress, drifts}));
    assert.equal(createBabyState(open().doc).traitZero.drift, -4);
  }
});

test("a ZIP keeps a visiting baby's adjusted traits separate from the active baby's", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => fileManagerHouse(first, storage);
  const add = async (role, value) => {
    const bytes = fullBaby({role, trait: [29, 0, value, 1]});
    await open().importBaby(new File([bytes], readBabySave(bytes) + ".baby"));
    return storage.getItem(HOUSE_BABY_KEY);
  };
  const guest = await add("other", 4), host = await add("source", -3);
  const peer = roomPage("Playroom");
  peer.doc.defaultView = {performance: {now: () => 17 * 60 * 2}, addEventListener() {}};
  const main = bound(stockHouse(first), storage, {download: file => files.push(file), bindPlaymates(doc, {bind}) {
    const handle = bind(peer.doc, guest);
    return {flushProgress: () => handle.flushProgress()};
  }});
  createBabyState(peer.doc);
  createBabyState(main.doc);
  await main.nodes["babyz-back-up"].click();
  assert.equal(files.length, 1, main.status());
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  const page = fileManagerHouse(first, restored);
  assert.equal(page.list.value, host);
  assert.equal(createBabyState(page.doc).traitZero.drift, -3);
  page.switch(guest);
  assert.equal(createBabyState(fileManagerHouse(first, restored).doc).traitZero.drift, 2);
});

test("an imported baby plays with an adoption and another import without sharing care, model or room", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = options => bound(stockHouse(first), storage, {reload() {}, confirm: () => true, ...options});
  const original = open();
  original.travel("Kitchen");
  const save = fullBaby({role: "other", code: "9-jdbc-daem-dgd", lastMeal: 456, dependent: true, loadType: 3,
    initialFatness: 0, favoriteToys: [104, 108, 88, 104], favoriteFoods: [109, 108, 109, 107],
    dislikedToys: [107, 87, 107, 93], dislikedFoods: [116, 115, 117, 116],
    cacheText: "[256 Eyelid Color]\n51\n"});
  await original.importBaby(new File([save], readBabySave(save) + ".baby"));
  const native = storage.getItem(HOUSE_BABY_KEY), second = open();
  second.travel("Nursery");
  const active = fullBaby({role: "source", code: "9-jdbc-daem-dgd", initialFatness: 100,
    favoriteToys: [96], favoriteFoods: [116], dislikedFoods: [], cacheText: "[256 Eyelid Color]\n42\n"});
  await second.importBaby(new File([active], readBabySave(active) + ".baby"));
  const selected = storage.getItem(HOUSE_BABY_KEY);
  const one = roomPage("Playroom"), two = roomPage("Playroom");
  let controls;
  const main = open({download: file => files.push(file), bindPlaymates(doc, {active, bind}) {
    assert.equal(active.id, selected);
    controls = [one, two].map((actor, index) => {
      for (const key of ["baby-care", "baby-live", "held-audio"]) actor.nodes[key] = {dataset: {}};
      actor.nodes["babyz-wardrobe"] = doc.getElementById("babyz-wardrobe");
      delete actor.nodes["babyz-restore-file"];
      const handle = bind(actor.doc, index ? native : first);
      assert.ok(handle);
      return handle;
    });
    return {flushProgress() { for (const handle of controls) handle.flushProgress(); }};
  }});
  main.travel("Playroom");
  assert.equal(one.nodes["babyz-storage"].dataset.adoptionId, first);
  assert.equal(one.nodes["baby-live"].savedMaterials, undefined);
  assert.equal(two.nodes["babyz-storage"].dataset.adoptionId, native);
  assert.equal(two.nodes["babyz-storage"].dataset.adoptionName, readBabySave(save));
  assert.deepEqual([main, one, two].map(page => page.nodes["babyz-storage"].dataset.loadType), ["2", undefined, "3"]);
  const panels = [main, one, two].map(page => page.nodes["babyz-storage"].dataset);
  assert.deepEqual(panels.map(data => data.initialFatness), ["100", "25", "0"]);
  assert.deepEqual(panels.map(data => data.favoriteToys), ["96", undefined, "104,88,104"]);
  assert.deepEqual(panels.map(data => data.favoriteFoods), ["116", undefined, "109,108,109"]);
  assert.deepEqual(panels.map(data => data.dislikedToys), [undefined, undefined, "93,107"]);
  assert.deepEqual(panels.map(data => data.dislikedFoods), [undefined, undefined, "115,116"]);
  assert.equal(two.nodes["babyz-storage"].dataset.room, "Playroom");
  assert.equal(two.nodes["baby-care"].dataset.lastMealTime, "456");
  assert.equal(two.nodes["baby-live"].dataset.appearance, "BRB");
  assert.equal(two.nodes["baby-live"].dataset.seed, "9");
  assert.equal(two.nodes["baby-live"].savedMaterials.lid, 51);
  assert.equal(main.nodes["baby-live"].savedMaterials.lid, 42);
  main.feed({fullness: 51});
  one.feed({fullness: 62});
  two.age();
  two.feed({fullness: 73});
  await main.nodes["babyz-back-up"].click();
  assert.equal(files.length, 1, main.status());
  const restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: files[0], houseFirst: first});
  assert.equal(restored.getItem(HOUSE_BABY_KEY), selected);
  const stock = JSON.parse(restored.getItem("babyz:adoption:" + first));
  assert.deepEqual([stock.room, stock.care.fullness], ["Kitchen", 62]);
  const primary = readKeptBaby(restored, selected), guest = readKeptBaby(restored, native);
  assert.deepEqual([primary.room, readCareFields(primary.save).fullness], ["Playroom", 51]);
  assert.deepEqual([guest.room, readCareFields(guest.save).fullness, readCareFields(guest.save).age], ["Nursery", 73, 18]);
  assert.deepEqual(guest.save.slice(readBabySaveParts(guest.save).bodyEnd), save.slice(readBabySaveParts(save).bodyEnd));
  const reopened = bound(stockHouse(first), restored, {});
  const data = reopened.nodes["babyz-storage"].dataset;
  assert.equal(data.initialFatness, "100");
  assert.equal(data.favoriteToys, "96");
});

test("imported playmates recognize a saved partner and keep newer meetings out of the original file", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const hostId = Uint8Array.from({length: 16}, (_, i) => i);
  const guestId = hostId.slice().reverse();
  const existing = {value: 65, lastInteraction: 123}, recent = {value: 65, lastInteraction: 1_000_000_000};
  const guest = fullBaby({role: "other", code: "9-jdbc-daem-dgd", uuid: guestId, relations: []});
  const host = fullBaby({role: "source", code: "9-jdbc-daem-dgd", uuid: hostId, relations: [{uuid: guestId, ...existing}]});
  const open = options => bound(stockHouse(first), storage, {reload() {}, confirm: () => true, ...options});
  await open().importBaby(new File([guest], readBabySave(guest) + ".baby"));
  const guestKey = storage.getItem(HOUSE_BABY_KEY);
  await open().importBaby(new File([host], readBabySave(host) + ".baby"));
  const hostKey = storage.getItem(HOUSE_BABY_KEY);
  function visit() {
    const page = roomPage("Playroom");
    const main = open({bindPlaymates(doc, {bind}) {
      assert.ok(bind(page.doc, guestKey));
    }});
    return [createBabyState(main.doc), createBabyState(page.doc)];
  }
  const [one, two] = visit();
  assert.deepEqual(one.relations.get(two), existing);
  assert.equal(two.relations.has(one), false);
  assert.equal(storage.getItem(babyzRelationsKey(hostKey)), null);
  const before = readKeptBaby(storage, hostKey).save;
  one.relations.set(two, recent);
  assert.deepEqual(readKeptBaby(storage, hostKey).save, before);
  const [again, back] = visit();
  assert.deepEqual(again.relations.get(back), recent);
  assert.equal(back.relations.has(again), false);
});

test("a second File Manager copy stops a playmate inheriting a native meeting and hit through a shared UUID", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const uuid = new Uint8Array(16).fill(19), original = {value: 65, lastInteraction: 123};
  const file = bytes => new File([bytes], readBabySave(bytes) + ".baby");
  const partner = file(fullBaby({role: "other", uuid, relations: []}));
  const source = file(fullBaby({role: "source", uuid: new Uint8Array(16).fill(37),
    relations: [{uuid, ...original}], throws: [{uuid, lastThrow: 0}]}));
  const {id} = await fileManagerHouse(first, storage).files.add(source);
  await fileManagerHouse(first, storage).importBaby(partner);
  const selected = storage.getItem(HOUSE_BABY_KEY);
  fileManagerHouse(first, storage).rename(BABY_NAMES.visitor);
  assert.equal(readBabySave(readKeptBaby(storage, selected).save), BABY_NAMES.visitor);

  function visit(target) {
    const guest = roomPage("Playroom");
    const page = fileManagerHouse(first, target, {bindPlaymates(doc, {bind}) {
      assert.ok(bind(guest.doc, id));
    }});
    return {page, partner: createBabyState(page.doc), visitor: createBabyState(guest.doc)};
  }
  const live = visit(storage);
  assert.deepEqual(live.visitor.relations.get(live.partner), {...original, lastThrow: 0});
  const second = await live.page.files.add(partner);
  assert.equal(live.visitor.relations.has(live.partner), false);
  storage.setItem("babyz:grandma:" + second.id, "1");
  const next = visit(storage);
  assert.equal(next.visitor.relations.has(next.partner), false);
  const fresh = {value: 35, lastInteraction: 456};
  next.visitor.relations.set(next.partner, fresh);

  const backup = await exportBabyzBackup({storage, houseFirst: first}), restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file: backup.file, houseFirst: first});
  const back = visit(restored);
  assert.deepEqual(back.visitor.relations.get(back.partner), fresh);
  back.page.files.play(back.page.files.list().find(row => row.id === second.id));
  const copy = visit(restored);
  assert.equal(copy.partner.houseId, second.id);
  assert.equal(copy.visitor.relations.has(copy.partner), false);
});

test("a private copy only makes a saved introduction ambiguous once it joins the house in another tab", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), uuid = new Uint8Array(16).fill(11);
  const file = bytes => new File([bytes], readBabySave(bytes) + ".baby");
  const guest = fullBaby({role: "other", uuid, relations: []});
  const {id} = await fileManagerHouse(first, storage).files.add(file(guest));
  const entry = {value: 40, lastInteraction: 123};
  await fileManagerHouse(first, storage).importBaby(file(fullBaby({role: "source",
    uuid: new Uint8Array(16).fill(12), relations: [{uuid, ...entry}]})));
  const copy = await sha256(guest);
  keepBaby(storage, copy, {room: "Kitchen", save: guest});
  const page = stockHouse(first), peer = roomPage("Playroom");
  let changed;
  page.doc.defaultView.addEventListener = (type, handler) => {
    if (type === "storage") changed = handler;
  };
  bound(page, storage, {bindPlaymates(doc, {bind}) { assert.ok(bind(peer.doc, id)); }});
  const {relations} = createBabyState(page.doc), partner = createBabyState(peer.doc);
  assert.deepEqual(relations.get(partner), entry);
  const key = IMPORT_PREFIX + copy;
  storage.setItem(key, "AB");
  changed({key});
  assert.equal(relations.has(partner), false);
  storage.removeItem(key);
  changed({key});
  assert.deepEqual(relations.get(partner), entry);
});

test("a .baby download carries playmate meetings and hits without changing the kept file or its dependent", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => fileManagerHouse(first, storage, {download: file => files.push(file)});
  const uuid = Uint8Array.from({length: 16}, (_, i) => i + 1);
  const partner = fullBaby({role: "other", uuid, relations: []});
  const guest = await open().files.add(new File([partner], readBabySave(partner) + ".baby"));
  const source = fullBaby({role: "source", uuid: uuid.slice().reverse(), ancestry: true, dependent: true,
    relations: [{uuid, value: 65, lastInteraction: 123}], throws: [{uuid, lastThrow: 120}]});
  await open().importBaby(new File([source], readBabySave(source) + ".baby"));
  const page = open(), id = page.list.value, peer = {houseId: guest.id};
  const meeting = {value: 65, lastInteraction: 1_000_000_000, lastThrow: 0};
  createBabyState(page.doc).relations.set(peer, meeting);
  page.feed({fullness: 82});
  const kept = readKeptBaby(storage, id).save;
  page.take.click();
  assert.equal(files.length, 1, page.status());
  const bytes = new Uint8Array(await files[0].arrayBuffer());
  assert.equal(bytes.length, kept.length + 24);
  const key = savedBabyRelations(partner, savedBabyLayout(partner)).uuid;
  assert.deepEqual(savedBabyRelations(bytes, savedBabyLayout(bytes)).lookup(key), meeting);
  assert.deepEqual(readKeptBaby(storage, id).save, kept);
  page.switch(first);
  const other = open(), member = other.files.list().find(item => item.id === id);
  assert.deepEqual(new Uint8Array(await other.files.read(member).file.arrayBuffer()), bytes);
  const unchanged = other.files.read(other.files.list().find(item => item.id === guest.id)).file;
  assert.deepEqual(new Uint8Array(await unchanged.arrayBuffer()), partner);
  const fresh = memoryStorage(), play = () => fileManagerHouse(first, fresh);
  const again = await play().files.add(unchanged);
  await play().importBaby(files[0]);
  const guestState = {houseId: again.id, relations: {uuid: key}};
  assert.deepEqual(createBabyState(play().doc).relations.get(guestState), meeting);
  other.switch(id);
  const later = open(), chooser = later.nodes["babyz-restore-file"];
  createBabyState(later.doc).relations.set(peer, {...meeting, lastInteraction: meeting.lastInteraction + 1});
  chooser.files = files;
  await chooser.change();
  assert.equal(later.reloads, 1, later.status());
  assert.deepEqual(createBabyState(open().doc).relations.get(peer), meeting);
  assert.equal(readKeptBaby(storage, id).save.length, kept.length);
});

test("a stock .baby export carries a playmate with a known UUID and leaves anonymous meetings in Back Up", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => exportHouse(first, storage, {confirm: () => true, download: file => files.push(file)});
  const start = open();
  start.appearance.value = "AB";
  start.rename(BABY_NAMES.source);
  const partner = fullBaby({role: "other", uuid: new Uint8Array(16).fill(42), relations: []});
  await open().importBaby(new File([partner], readBabySave(partner) + ".baby"));
  const guest = storage.getItem(HOUSE_BABY_KEY);
  open().switch(first);
  const page = open(), state = createBabyState(page.doc);
  const entry = {value: 0, lastInteraction: 100};
  state.relations.set({houseId: guest}, entry);
  state.relations.set({houseId: "4".repeat(64)}, entry);
  page.exportBaby.click();
  assert.equal(files.length, 1, page.status());
  const bytes = new Uint8Array(await files[0].arrayBuffer());
  const saved = savedBabyRelations(bytes, savedBabyLayout(bytes));
  assert.deepEqual(saved.lookup(savedBabyRelations(partner, savedBabyLayout(partner)).uuid), entry);
  assert.equal(saved.lookup("4".repeat(32)), undefined);
  assert.equal(Object.keys(JSON.parse(storage.getItem(babyzRelationsKey(first)))).length, 2);
});

test("restoring playmate memory permits a known introduction but protects original rows and unknown identities", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => fileManagerHouse(first, storage);
  const uuid = new Uint8Array(16).fill(19);
  const partner = fullBaby({role: "other", uuid, relations: []});
  const guest = await open().files.add(new File([partner], readBabySave(partner) + ".baby"));
  const old = {uuid: new Uint8Array(16).fill(71), value: 65, lastInteraction: 123};
  const hit = {uuid: old.uuid, lastThrow: 80};
  const source = (relations, hits = [hit], initialFatness) => fullBaby({role: "source", relations, throws: hits, initialFatness});
  const original = source([old]), name = readBabySave(original) + ".baby";
  await open().importBaby(new File([original], name));
  const page = open(), chooser = page.nodes["babyz-restore-file"], id = page.list.value;
  const before = new Map(storage.values), meeting = {uuid, value: 100, lastInteraction: 1000};
  const rows = [old, meeting];
  for (const bad of [source([{...old, lastInteraction: 456}, meeting]), source([{...old, value: 1}, meeting]),
    source(rows, [{...hit, lastThrow: 17}]), source(rows, [hit, {uuid, lastThrow: 500}]),
    source([old, {...meeting, uuid: new Uint8Array(16).fill(72)}]), source([old, {...meeting, value: 101}]),
    source([...rows, meeting]), source([old, {...meeting, lastInteraction: -1}]), source(rows, [hit], 83)]) {
    chooser.files = [new File([bad], name)];
    await chooser.change();
    assert.equal(page.reloads, 0, page.status());
    assert.deepEqual(storage.values, before);
  }
  chooser.files = [new File([source(rows)], name)];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.deepEqual(JSON.parse(storage.getItem(babyzRelationsKey(id))),
    {[guest.id]: {value: 100, lastInteraction: 1000}});
  assert.deepEqual(readKeptBaby(storage, id).save, original);
});

test("switching a stock baby to Default keeps its imported copy from inheriting a playmate's memories", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => exportHouse(first, storage, {confirm: () => true, download: file => files.push(file)});
  const start = open();
  start.appearance.value = "AB";
  start.rename(BABY_NAMES.source);
  const page = open();
  page.exportBaby.click();
  assert.equal(files.length, 1, page.status());
  const bytes = new Uint8Array(await files[0].arrayBuffer()), uuid = bytes.slice(0x320, 0x330);
  const key = savedBabyRelations(bytes, savedBabyLayout(bytes)).uuid;
  assert.equal(housePlaymates(storage, first).get(key), first);
  const manager = fileManagerHouse(first, storage);
  const copy = await manager.files.add(files[0]);
  const peer = fullBaby({role: "other", uuid: new Uint8Array(16).fill(37),
    relations: [{uuid, value: 65, lastInteraction: 123}]});
  const friend = await manager.files.add(new File([peer], readBabySave(peer) + ".baby"));
  assert.deepEqual([...housePlaymates(storage, first).values()], [friend.id]);

  const edit = open();
  edit.appearance.value = "";
  edit.rename(BABY_NAMES.source);
  const changed = open();
  assert.equal(changed.appearance.value, "");
  assert.deepEqual([...housePlaymates(storage, first).values()], [friend.id]);
  changed.switch(copy.id);
  const guest = roomPage("Playroom");
  const visit = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) {
    assert.ok(bind(guest.doc, friend.id));
  }});
  const partner = createBabyState(visit.doc);
  assert.equal(partner.relations.uuid, key);
  assert.equal(createBabyState(guest.doc).relations.has(partner), false);
});

test("a basic-care import reserves its playmate UUID at Grandma's without authorizing a meeting", async () => {
  const first = await sha256(authoredBaby()), uuid = Uint8Array.from({length: 16}, (_, i) => i + 1);
  const basic = authoredBaby({role: "visitor", uuid}), complete = fullBaby({role: "other", uuid});
  const distinct = fullBaby({role: "source", uuid: uuid.slice().reverse()});
  const other = await sha256(distinct);
  assert.equal(savedBabyLayout(basic), null);
  for (const order of [[basic, complete], [complete, basic]]) {
    const storage = memoryStorage();
    async function add(save) {
      const id = await sha256(save);
      keepBaby(storage, id, {room: "Kitchen", save});
      storage.setItem(IMPORT_PREFIX + id, "AB");
      if (save === basic) storage.setItem("babyz:grandma:" + id, "1");
    }
    await add(order[0]);
    assert.deepEqual([...housePlaymates(storage, first).values()], order[0] === basic ? [] : [await sha256(complete)]);
    await add(order[1]);
    await add(distinct);
    assert.deepEqual([...housePlaymates(storage, first).values()], [other]);
  }
});

test("a basic-care duplicate arriving during Restore stops the meeting update and keeps it out of downloads", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const uuid = new Uint8Array(16).fill(9), basic = authoredBaby({role: "visitor", uuid}), duplicate = await sha256(basic);
  const source = lastInteraction => fullBaby({role: "source", relations: [{uuid, value: 65, lastInteraction}]});
  const file = bytes => new File([bytes], readBabySave(bytes) + ".baby");
  const guest = await fileManagerHouse(first, storage).files.add(file(fullBaby({role: "other", uuid})));
  await fileManagerHouse(first, storage).importBaby(file(source(10)));
  const id = storage.getItem(HOUSE_BABY_KEY), key = babyzRelationsKey(id);
  const meetings = JSON.stringify({[guest.id]: {value: 65, lastInteraction: 77}});
  storage.setItem(key, meetings);
  const page = fileManagerHouse(first, storage, {confirm() {
    keepBaby(storage, duplicate, {room: "Kitchen", save: basic});
    storage.setItem(IMPORT_PREFIX + duplicate, "AB");
    return true;
  }});
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [file(source(80))];
  await chooser.change();
  assert.equal(page.reloads, 0, page.status());
  assert.match(page.status(), /another tab/i);
  assert.equal(storage.getItem(key), meetings);
  const current = fileManagerHouse(first, storage);
  const copy = current.files.read(current.files.list().find(item => item.id === id));
  assert.match(copy.done, /playmate.*Back Up/);
  const bytes = new Uint8Array(await copy.file.arrayBuffer());
  assert.deepEqual(savedBabyRelations(bytes, savedBabyLayout(bytes)).lookup("09".repeat(16)), {value: 65, lastInteraction: 10});
});

test("restoring playmate memory keeps other meetings, refuses ambiguous identities and leaves an unchanged list alone", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => fileManagerHouse(first, storage);
  const uuid = new Uint8Array(16).fill(9), partner = fullBaby({role: "other", uuid, relations: []});
  const add = () => open().files.add(new File([partner], readBabySave(partner) + ".baby"));
  const guest = await add();
  const source = (lastInteraction, value = 65) => fullBaby({role: "source", relations: [{uuid, value, lastInteraction}]});
  const original = source(10), file = bytes => new File([bytes], readBabySave(bytes) + ".baby");
  await open().importBaby(file(original));
  const id = storage.getItem(HOUSE_BABY_KEY), key = babyzRelationsKey(id);
  const entry = lastInteraction => ({value: 65, lastInteraction});
  const meetings = time => ({[guest.id]: entry(time), [first]: entry(99)});
  const reply = JSON.stringify({[id]: entry(85)});
  storage.setItem(key, JSON.stringify(meetings(77)));
  storage.setItem(babyzRelationsKey(guest.id), reply);
  async function restore(bytes, expected) {
    const page = open(), chooser = page.nodes["babyz-restore-file"];
    chooser.files = [file(bytes)];
    await chooser.change();
    assert.equal(page.reloads, expected, page.status());
    assert.equal(storage.getItem(babyzRelationsKey(guest.id)), reply);
  }
  await restore(original, 1);
  await restore(source(80, 66), 0);
  assert.deepEqual(JSON.parse(storage.getItem(key)), meetings(77));
  await restore(source(80), 1);
  assert.deepEqual(JSON.parse(storage.getItem(key)), meetings(80));
  await add();
  await restore(source(81), 0);
  const page = open(), {file: copy, done} = page.files.read(page.files.list().find(item => item.id === id));
  assert.match(done, /playmate.*Back Up/);
  const bytes = new Uint8Array(await copy.arrayBuffer());
  assert.deepEqual(savedBabyRelations(bytes, savedBabyLayout(bytes)).lookup("09".repeat(16)), entry(10));
  assert.deepEqual(JSON.parse(storage.getItem(key)), meetings(80));
});

test("a .baby download carries playmate changes only when both lists and the size limit allow it", () => {
  const uuid = new Uint8Array(16).fill(6), key = Buffer.from(uuid).toString("hex");
  const ids = new Map([[key, "peer"]]), entry = {lastInteraction: 15, value: 100, lastThrow: 0};
  const record = {uuid, value: 100, lastInteraction: 9};
  const copy = (bytes, extra, changes = entry) =>
    transferPlaymates(bytes, ids, new Map([["peer", changes]]), bytes.length + extra);
  const blank = fullBaby({relations: []});
  assert.deepEqual(copy(blank, 47), {bytes: blank, partial: true});
  assert.deepEqual(copy(blank, 48), {bytes: fullBaby({relations: [{uuid, ...entry}], throws: [{uuid, lastThrow: 0}]}), partial: false});
  assert.deepEqual(copy(blank, 48, {...entry, lastInteraction: 0x80000000}), {bytes: blank, partial: true});
  for (const bytes of [fullBaby({relations: [record, record]}), fullBaby({relations: [{...record, value: -1}]}),
    fullBaby({relations: [], throws: [{uuid, lastThrow: 4}]}), fullBaby({relations: [record], throws: [{uuid, lastThrow: -1}]})]) {
    assert.deepEqual(copy(bytes, 48), {bytes, partial: true});
  }
});

test("an imported baby recognizes one exported twin across a backup but never the shared starter", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = (target, options) => bound(stockHouse(first), target, {reload() {}, confirm: () => true, ...options});
  const start = open(storage);
  start.appearance.value = "WGX";
  start.rename(BABY_NAMES.kept);
  const house = open(storage);
  assert.equal(house.appearance.value, "WGX");
  house.code("20-rcba-aaaP-eie", BABY_NAMES.other, BABY_NAMES.source);
  const twins = open(storage), twin = twins.list.value;
  const sibling = twins.list.options.find(option => option.textContent === BABY_NAMES.source).value;
  const uuid = adoptionUuid(twin), meeting = {value: 65, lastInteraction: 123};
  const source = fullBaby({code: "9-jdbc-daem-dgd",
    relations: [{uuid, ...meeting}, {uuid: adoptionUuid(first), ...meeting}], throws: [{uuid, lastThrow: 0}]});
  await twins.importBaby(new File([source], readBabySave(source) + ".baby"));
  const imported = storage.getItem(HOUSE_BABY_KEY);
  function visit(target, ...ids) {
    const guests = ids.map(() => roomPage("Playroom"));
    const main = open(target, {bindPlaymates(doc, {bind}) {
      guests.forEach((guest, index) => assert.ok(bind(guest.doc, ids[index])));
    }});
    return [main, ...guests].map(page => createBabyState(page.doc));
  }
  const [host, known, other] = visit(storage, twin, sibling);
  assert.deepEqual(host.relations.get(known), {...meeting, lastThrow: 0});
  assert.equal(host.relations.has(other), false);
  assert.equal(known.relations.has(host), false);
  assert.equal(storage.getItem(babyzRelationsKey(imported)), null);

  const {file} = await exportBabyzBackup({storage}), restored = memoryStorage();
  await restoreBabyzBackup({file, storage: restored, houseFirst: first});
  open(restored).switch(twin);
  const [selected, guest, starter] = visit(restored, imported, first);
  assert.deepEqual(guest.relations.get(selected), {...meeting, lastThrow: 0});
  assert.equal(guest.relations.has(starter), false);
  const newer = {value: 0, lastInteraction: 1_000_000_000};
  guest.relations.set(selected, newer);
  const [again, back] = visit(restored, imported);
  assert.deepEqual(back.relations.get(again), newer);
});

test("the Playroom refuses damaged or unregistered native playmates and stops saving after an import changes", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const save = fullBaby({role: "other", code: "9-jdbc-daem-dgd", cacheText: "[256 Eyelid Color]\n51\n"});
  const id = await sha256(save), marker = IMPORT_PREFIX + id;
  let join;
  bound(stockHouse(first), storage, {bindPlaymates(doc, {bind}) { join = page => bind(page.doc, id); }});
  keepBaby(storage, id, {room: "Attic", save});
  assert.equal(join(roomPage("Playroom")), null);
  storage.setItem(marker, "unknown");
  assert.equal(join(roomPage("Playroom")), null);
  storage.setItem(marker, "AGX");
  storage.setItem("babyz:grandma:" + id, "1");
  assert.equal(join(roomPage("Playroom")), null);
  storage.removeItem("babyz:grandma:" + id);
  for (const invalid of [authoredBaby({bodyEnd: 1200}), authoredBaby({bodyEnd: HOUSE_SAVE_BYTES})]) {
    keepBaby(storage, id, {room: "Attic", save: invalid});
    assert.equal(join(roomPage("Playroom")), null);
  }
  keepBaby(storage, id, {room: "Attic", save});
  const guest = roomPage("Playroom");
  guest.nodes["baby-live"] = {dataset: {}};
  const actor = join(guest);
  assert.ok(actor);
  assert.equal(guest.nodes["baby-live"].dataset.appearance, "AGX");
  assert.equal(guest.nodes["baby-live"].dataset.seed, undefined);
  assert.equal(guest.nodes["baby-live"].savedMaterials, undefined);
  const kept = storage.getItem(babyzBabyKey(id));
  storage.setItem(marker, "BRB");
  guest.feed({fullness: 97});
  assert.throws(() => actor.flushProgress(), /Another tab/);
  assert.equal(storage.getItem(babyzBabyKey(id)), kept);
});

test("a playmate must be a different house baby still at home when the Playroom opens", async () => {
  const storage = memoryStorage(), session = memoryStorage(), first = await sha256(authoredBaby());
  const second = await sha256(authoredBaby({role: "other"})), missing = await sha256(authoredBaby({role: "source"}));
  let join;
  bound(stockHouse(first), storage, {session, bindPlaymates(doc, {bind, active}) {
    assert.equal(active.id, first);
    join = id => bind(roomPage("Playroom").doc, id);
  }});
  bound(adoptionPage(second, authoredBaby({role: "other"})), storage);
  const key = "babyz:adoption:" + second, record = JSON.parse(storage.getItem(key));
  assert.equal(join(first), null);
  assert.equal(join(missing), null);
  assert.equal(storage.getItem("babyz:adoption:" + missing), null);
  assert.equal(join(second), null); // A code adoption prepared on its own page.
  storage.setItem(key, JSON.stringify({...record, house: true}));
  storage.setItem("babyz:grandma:" + second, "1");
  assert.equal(join(second), null);
  storage.removeItem("babyz:grandma:" + second);
  storage.setItem(IMPORT_PREFIX + second, "");
  assert.equal(join(second), null);
  storage.removeItem(IMPORT_PREFIX + second);
  storage.setItem(HOUSE_BABY_KEY, second);
  assert.equal(join(second), null);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), second);
});

test("a stale playmate cannot overwrite a newer meal or follow a baby to Grandma's", async () => {
  const {storage, first, second, record, actors, play} = await playmateHouse();
  const main = play();
  const newer = {...record(first), care: {...record(first).care, fullness: 84}};
  storage.setItem("babyz:adoption:" + first, JSON.stringify(newer));
  storage.setItem("babyz:grandma:" + second, "1");
  for (const {page, handle} of actors) {
    page.feed({fullness: 91});
    assert.throws(() => handle.flushProgress(), /Another tab/);
  }
  assert.match(main.status(), /Another tab/);
  assert.equal(record(first).care.fullness, 84);
  assert.equal(record(second).care.fullness, 50);
});

test("File Manager downloads an unplayed twin without starting a visit or changing babies", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const start = fileManagerHouse(first, storage);
  start.code("20-rcba-aaaP-eie", BABY_NAMES.other, BABY_NAMES.source);
  const page = fileManagerHouse(first, storage);
  const twin = page.files.list().find(member => member.name === BABY_NAMES.source);
  assert.ok(twin && !twin.current, start.status());
  const selected = storage.getItem(HOUSE_BABY_KEY), progress = babyzDevelopmentKey(twin.id);
  assert.equal(storage.getItem(progress), null);
  const {file} = page.files.read(twin);
  const transfer = JSON.parse(await file.text());
  const {day} = JSON.parse(storage.getItem(babyzDevelopmentKey(selected)));
  assert.deepEqual(transfer.development, {day, stages: [0, 0, 0, 0], minutes: 0, days: 0, age: 0, visits: 0});
  assert.equal(transfer.baby.appearance, "WGX");
  assert.deepEqual(transfer.clothes.worn, ["Socks", "Hat", "White Diaper"]);
  assert.equal(storage.getItem(progress), null);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), selected);
  const target = fileManagerHouse(first, memoryStorage());
  assert.equal((await target.files.add(file)).name, twin.name);
  storage.setItem(progress, "null");
  assert.throws(() => page.files.read(twin), /invalid care/);
});

test("a twin code creates independent names, voices, starting outfits and food preferences in one operation", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const storage = memoryStorage(), first = await sha256(authoredBaby()), words = [296, 4, 7, 300, 8];
  const {other, source} = BABY_NAMES;
  let reloads = 0;
  const session = memoryStorage();
  const open = target => bound(stockHouse(first), target, {session, reload() { reloads++; }, random: draws(words)});
  const page = open(storage);
  const code = "20-rcba-aaaP-eie";
  page.code(code, other, other.toUpperCase());
  assert.match(page.status(), /different/i);
  page.code(code, other, BABY_NAMES.kept);
  assert.match(page.status(), /another name/i);
  page.code(code, other);
  assert.match(page.status(), /name/i);
  assert.equal(reloads, 0);
  page.code(" " + code + " ", other, source);
  assert.equal(reloads, 1, page.status());
  assert.deepEqual(words, []);
  const loaded = open(storage);
  const a = loaded.list.value, b = loaded.list.options.find(option => option.textContent === source).value;
  assert.notEqual(a, b);
  assert.deepEqual(JSON.parse(session.getItem("babyz:playmates")), {active: a, ids: [b]});
  assert.equal(loaded.nodes["babyz-stock-name"].value, other);
  assert.equal(loaded.nodes["babyz-storage"].dataset.initialFatness, "37");
  assert.equal(loaded.nodes["babyz-storage"].dataset.dislikedFoods, "109");
  assert.equal(loaded.nodes["babyz-storage"].dataset.loadType, "2");
  assert.equal(loaded.appearance.value, "WGX");
  for (const id of [a, b]) {
    const json = storage.getItem("babyz:adoption:" + id);
    assert.equal(JSON.parse(json).care.fatness, 37);
    assert.equal(JSON.parse(json).seed, 20);
    assert.ok(!json.includes(code));
    assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))).worn, ["Socks", "Hat", "White Diaper"]);
  }
  loaded.feed({fatness: 51, lastMealTime: 107});
  loaded.switch(b);
  const backup = await exportBabyzBackup({storage}), restored = memoryStorage();
  await restoreBabyzBackup({file: backup.file, storage: restored});
  const sibling = open(restored);
  assert.equal(sibling.list.value, b);
  assert.equal(sibling.nodes["babyz-storage"].dataset.dislikedFoods, undefined);
  assert.equal(sibling.nodes["babyz-storage"].dataset.loadType, "3");
  assert.equal(sibling.nodes["baby-care"].dataset.fatness, "37");
  sibling.switch(a);
  const again = open(restored);
  assert.equal(again.nodes["baby-care"].dataset.fatness, "51");
  assert.equal(again.nodes["baby-live"].dataset.seed, "20");
  assert.equal(again.nodes["babyz-storage"].dataset.initialFatness, "37");
  assert.equal(again.nodes["babyz-storage"].dataset.loadType, "2");
  words.push(300, 12);
  again.add(source + " 2");
  assert.equal(open(restored).nodes["babyz-storage"].dataset.loadType, "1");
  assert.equal(open(restored).nodes["baby-care"].dataset.fatness, "25");
});

test("a mixed outfit fits the requested slots and a zero seed draws once for that baby", async () => {
  const first = await sha256(authoredBaby());
  const storage = memoryStorage(), words = [300, 0, 300, 21, 4];
  let reloads = 0;
  const open = () => bound(stockHouse(first), storage, {reload() { reloads++; }, random: draws(words)});
  const page = open();
  const code = "9-jdbc-daem-dgd";
  page.code(code, BABY_NAMES.other);
  assert.match(page.nodes["babyz-code-info"].textContent, /missing/);
  assert.equal(reloads, 0);
  page.nodes["babyz-outfits"].textContent = JSON.stringify({
    boy: {mix: [["Socks"], ["", "Hat"], ["", "", "Overall"], [], ["", "", "", "Pants"]]},
  });
  page.code(code, BABY_NAMES.other);
  assert.equal(reloads, 1);
  const loaded = open();
  assert.equal(loaded.appearance.value, "BRB");
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(loaded.list.value))).worn, ["Hat", "Overall"]);
  loaded.code("0-bbaa-aaaq-gbd", BABY_NAMES.source);
  assert.equal(reloads, 2, loaded.nodes["babyz-code-info"].textContent);
  assert.equal(open().nodes["baby-live"].dataset.seed, "21");
  assert.deepEqual(words, []);
});

test("invalid codes and an interrupted twin adoption leave no partial records or clothes", async () => {
  const storage = memoryStorage(), first = await sha256(authoredBaby());
  let reloads = 0;
  const session = memoryStorage();
  const page = bound(stockHouse(first), storage, {session, reload() { reloads++; }});
  const {other, source} = BABY_NAMES;
  page.code("20-rcba-aaaQ-eie", other, source);
  assert.match(page.status(), /code/i);
  page.code("9-jdbc-daem-dgd", other);
  assert.match(page.status(), /outfit|garment/i);
  const entries = () => Array.from({length: storage.length}, (_, i) => storage.key(i)).sort();
  const keys = entries(), write = storage.setItem;
  let count = 0;
  storage.setItem = (key, value) => {
    if (key.startsWith("babyz:clothes:") && ++count === 2) throw new Error("Quota");
    write(key, value);
  };
  page.code("20-rcba-aaaP-eie", other, source);
  assert.match(page.status(), /Quota/);
  assert.deepEqual(entries(), keys);
  assert.equal(session.getItem("babyz:playmates"), null);
  assert.equal(reloads, 0);
  page.code("1-bbaa-aaar-gbd", other);
  assert.equal(reloads, 1, page.status());
  const loaded = bound(stockHouse(first), storage);
  assert.equal(loaded.appearance.value, "AB");
  assert.equal(loaded.list.options.length, 2);
});

test("a failed switch and unrelated care writes cannot replace the saved Play Together group", async () => {
  const {storage, selected, first, second} = await playmateHouse();
  const initial = JSON.stringify({active: selected, ids: [first]});
  storage.setItem(HOUSE_PLAYMATES_KEY, initial);
  const session = memoryStorage([[HOUSE_PLAYMATES_KEY, initial]]);
  const page = fileManagerHouse(first, storage, {session});
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === HOUSE_BABY_KEY) throw new Error("Selection quota");
    write(key, value);
  };
  page.switch(second);
  assert.match(page.status(), /Selection quota/);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), selected);
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), initial);
  assert.equal(session.getItem(HOUSE_PLAYMATES_KEY), initial);
  storage.setItem = write;
  const changed = JSON.stringify({active: selected, ids: [second]});
  storage.setItem(HOUSE_PLAYMATES_KEY, changed);
  page.feed({fullness: 79});
  page.switch(second);
  assert.match(page.status(), /Reload/);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), selected);
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), changed);
  assert.equal(page.reloads, 0);
});

test("blocked session storage still opens the first twin with the other invited", async () => {
  const storage = memoryStorage(), first = await sha256(authoredBaby());
  let reloads = 0;
  const page = bound(stockHouse(first), storage, {
    getSession() { throw new Error("blocked"); }, reload() { reloads++; },
  });
  page.code("20-rcba-aaaP-eie", BABY_NAMES.other, BABY_NAMES.source);
  assert.equal(reloads, 1, page.status());
  const next = bound(stockHouse(first), storage);
  assert.equal(next.nodes["babyz-stock-name"].value, BABY_NAMES.other);
  const sibling = next.list.options.find(item => item.textContent === BABY_NAMES.source);
  assert.deepEqual(JSON.parse(storage.getItem(HOUSE_PLAYMATES_KEY)), {active: next.list.value, ids: [sibling.value]});
});

test("the Adoption Center gives a new baby its own name and appearance without changing the active baby", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => bound(stockHouse(first), storage, {reload() {}});
  const page = open(), original = page.nodes["babyz-stock-name"].value;
  const input = page.nodes["house-adopt-name"];
  assert.equal(page.nodes["house-adopt-button"].disabled, false);
  input.value = original;
  page.center.submit({preventDefault() {}});
  assert.match(page.nodes["house-adopt-error"].textContent, /another name/);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), null);
  input.value = readBabySaveParts(authoredBaby({role: "other"})).name;
  page.nodes["house-adopt-appearance"].value = "BRB";
  page.center.submit({preventDefault() {}});
  const next = open();
  assert.equal(next.nodes["babyz-stock-name"].value, input.value);
  assert.equal(next.appearance.value, "BRB");
  next.switch(first);
  assert.equal(open().nodes["babyz-stock-name"].value, original);
  assert.equal(open().appearance.value, page.appearance.value);
});

test("the Adoption Center keeps the variation the player previewed until they change appearances", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), page = stockHouse(first);
  const model = portraitHouse(), frames = [];
  page.nodes["baby-live"].textContent = JSON.stringify(model);
  page.nodes["baby-eyes"] = {dataset: model.lidColors};
  const listen = node => Object.assign(node, {addEventListener(type, handler) { this[type] = handler; }});
  const context = {
    createImageData: (width, height) => ({data: new Uint8ClampedArray(width * height * 4)}),
    putImageData: frame => frames.push(frame.data),
  };
  const preview = page.nodes["house-adopt-portrait"] = {hidden: true, getContext: () => context};
  const panel = page.nodes["house-adopt"] = listen({});
  const look = page.nodes["house-adopt-appearance"] = listen({value: ""});
  const another = page.nodes["house-adopt-variation"] = listen({});
  let reloaded = 0;
  bound(page, storage, {random: () => 20, reload() { reloaded++; }});
  const before = [...storage.values];
  assert.equal(frames.length, 0);
  panel.beforetoggle({newState: "open"});
  assert.equal(preview.hidden, false);
  assert.equal(another.disabled, true);
  look.value = "AB";
  look.change();
  assert.equal(another.disabled, false);
  another.click();
  assert.notDeepEqual(frames[1], frames[2]);
  panel.beforetoggle({newState: "closed"});
  panel.beforetoggle({newState: "open"});
  assert.deepEqual(frames[3], frames[2]);
  look.value = "";
  look.change();
  assert.equal(another.disabled, true);
  assert.deepEqual(frames[4], frames[0]);
  look.value = "AB";
  look.change();
  assert.deepEqual(frames[5], frames[1]);
  another.click();
  assert.deepEqual([...storage.values], before);
  page.nodes["house-adopt-name"].value = BABY_NAMES.other;
  page.center.submit({preventDefault() {}});
  assert.equal(reloaded, 1, page.status());
  const next = bound(stockHouse(first), storage);
  assert.equal(next.appearance.value, "AB");
  assert.equal(next.nodes["baby-live"].dataset.seed, "20");
  assert.equal(page.nodes["baby-live"].dataset.seed, undefined);
});

test("the certificate shows the prospective baby and only acceptance changes the household", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), page = stockHouse(first);
  const listen = node => Object.assign(node, {addEventListener(type, handler) { this[type] = handler; }});
  const dialog = page.nodes["babyz-certificate"] = listen({showModal() { this.open = true; }});
  const confirm = page.nodes["adoption-confirm"] = listen({});
  const field = page.nodes["adoption-caretaker"] = listen({value: ""});
  const pledge = page.nodes["adoption-pledge"] = {dataset: {format: "I, %s, promise to feed %s and care for %s."}};
  const date = page.nodes["adoption-date"] = {};
  page.nodes["adoption-names"] = {};
  page.nodes["adoption-portraits"] = {replaceChildren() {}};
  page.nodes["adoption-error"] = {};
  let preview, reloads = 0;
  page.doc.dispatchEvent = event => {
    if (event.type === "babyz-adoption-preview") preview = event.detail;
  };
  bound(page, storage, {reload() { reloads++; }, now: () => new Date(2000, 0, 11).getTime() / 1000});
  const name = readBabySaveParts(authoredBaby({role: "other"})).name;
  const initial = [...storage.values];
  page.nodes["house-adopt-name"].value = name;
  page.nodes["house-adopt-appearance"].value = "BRB";
  page.center.submit({preventDefault() {}});
  assert.equal(dialog.open, true);
  assert.equal(preview[0].appearance, "BRB");
  assert.equal(date.textContent, "Adopted this 11th day of January, 2000.");
  assert.equal(pledge.textContent, "I promise to feed " + name + " and care for " + name + ".");
  field.value = "$&";
  field.input();
  assert.equal(pledge.textContent, "I, $&, promise to feed " + name + " and care for " + name + ".");
  dialog.open = false;
  dialog.close();
  assert.equal(field.value, "");
  assert.deepEqual([...storage.values], initial);
  assert.equal(reloads, 0);
  page.center.submit({preventDefault() {}});
  field.value = "Private";
  field.input();
  confirm.click();
  assert.equal(reloads, 1);
  assert.ok(storage.getItem(HOUSE_BABY_KEY));
  assert.ok(!JSON.stringify([...storage.values]).includes("Private"));
  assert.equal(bound(stockHouse(first), storage).nodes["babyz-stock-name"].value, name);
});

test("Adopt Another draws at most one food dislike and skips the bottle", async () => {
  const first = await sha256(authoredBaby()), name = readBabySaveParts(authoredBaby({role: "other"})).name;
  for (const [words, food] of [[[300, 8], undefined], [[296, 0, 4], undefined], [[296, 4, 0], 109], [[296, 32, 12], 116]]) {
    const storage = memoryStorage();
    const open = () => bound(stockHouse(first), storage, {random: draws(words), reload() {}});
    const page = open();
    assert.equal(page.nodes["babyz-storage"].dataset.dislikedFoods, undefined);
    page.add(name);
    const id = storage.getItem(HOUSE_BABY_KEY);
    assert.ok(id);
    assert.deepEqual(words, []);
    const record = JSON.parse(storage.getItem("babyz:adoption:" + id));
    assert.equal(record.dislikedFood, food);
    const next = open();
    assert.equal(next.nodes["babyz-storage"].dataset.dislikedFoods, food === undefined ? undefined : String(food));
    next.switch(first);
    assert.equal(open().nodes["babyz-storage"].dataset.dislikedFoods, undefined);
  }
});

test("a house baby's dislike survives a meal, rename, switch and ZIP without changing a code adoption", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const storage = memoryStorage(), first = await sha256(authoredBaby()), code = await sha256(authoredBaby({loadType: 3}));
  const prepared = adoptionPage(code);
  prepared.nodes["babyz-storage"].dataset.dislikedFoods = "112";
  bound(prepared, storage).feed({fullness: 54});
  const codeKey = "babyz:adoption:" + code, original = storage.getItem(codeKey);
  assert.equal(JSON.parse(original).dislikedFood, undefined);

  const words = [296, 32, 8];
  const open = source => bound(stockHouse(first), source, {random: draws(words), reload() {}});
  open(storage).add(readBabySaveParts(authoredBaby({role: "other"})).name);
  const second = storage.getItem(HOUSE_BABY_KEY), page = open(storage);
  page.feed({fullness: 58});
  page.appearance.value = "BG";
  page.rename(readBabySaveParts(authoredBaby({role: "source"})).name);
  open(storage).switch(first);
  const {file} = await exportBabyzBackup({storage}), target = memoryStorage();
  await restoreBabyzBackup({file, storage: target});
  const firstPage = open(target);
  assert.equal(firstPage.nodes["babyz-storage"].dataset.dislikedFoods, undefined);
  firstPage.switch(second);
  const child = open(target);
  assert.equal(child.nodes["babyz-storage"].dataset.dislikedFoods, "116");
  assert.equal(child.nodes["babyz-storage"].dataset.loadType, "3");
  assert.equal(child.nodes["baby-care"].dataset.fullness, "58");
  assert.equal(child.appearance.value, "BG");
  assert.equal(target.getItem(codeKey), original);
  const key = "babyz:adoption:" + second, valid = JSON.parse(target.getItem(key));
  for (const loadType of [0, 4, 2.5, "1", null]) {
    target.setItem(key, JSON.stringify({...valid, loadType}));
    await assert.rejects(exportBabyzBackup({storage: target}), /adoption cannot be read/);
  }
  for (const dislikedFood of [108, 117, -1, 110.5, "111", null]) {
    target.setItem(key, JSON.stringify({...valid, dislikedFood}));
    await assert.rejects(exportBabyzBackup({storage: target}), /adoption cannot be read/);
  }
  target.setItem(key, JSON.stringify(valid));
  target.setItem(codeKey, JSON.stringify({...JSON.parse(original), dislikedFood: 109}));
  await assert.rejects(exportBabyzBackup({storage: target}), /adoption cannot be read/);
});

test("a refused switch leaves the current baby playable and the latest meal available for retry", async () => {
  const storage = memoryStorage(), first = await sha256(authoredBaby());
  const name = readBabySaveParts(authoredBaby({role: "other"})).name;
  let reloads = 0;
  const open = () => bound(stockHouse(first), storage, {reload() { reloads++; }});
  const page = open(), write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === HOUSE_BABY_KEY) throw new Error("Storage is full.");
    write(key, value);
  };
  page.add(name);
  assert.match(page.status(), /full/);
  assert.equal(reloads, 0);
  assert.equal(open().list.options.length, 1);
  storage.setItem = write;
  page.add(name);
  const other = open();
  storage.setItem = () => { throw new Error("Storage is full."); };
  other.feed({lastMealTime: 333});
  other.switch(first);
  assert.equal(reloads, 1);
  assert.match(other.status(), /full/);
  storage.setItem = write;
  other.switch(first);
  assert.equal(reloads, 2);
  assert.equal(open().list.value, first);
  assert.equal(JSON.parse(storage.getItem("babyz:adoption:" + other.nodes["babyz-storage"].dataset.adoptionId)).care.lastMealTime, 333);
});

test("naming the house baby keeps its meal and wardrobe through a reload and backup", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const storage = memoryStorage(), id = await sha256(authoredBaby());
  const page = bound(stockHouse(id), storage);
  const name = readBabySaveParts(authoredBaby({role: "other"})).name;
  const clothes = {worn: [], dropped: []};
  page.feed({fullness: 74, lastMealTime: 111});
  page.clothes(clothes);
  page.rename("  " + name + "  ");
  assert.equal(page.nodes["babyz-stock-name"].value, name);
  assert.ok(page.status().includes(name));
  const backup = await exportBabyzBackup({storage});
  const target = memoryStorage();
  await restoreBabyzBackup({file: backup.file, storage: target});
  for (const source of [storage, target]) {
    const next = bound(stockHouse(id), source);
    assert.equal(next.nodes["babyz-stock-name"].value, name);
    assert.equal(next.nodes["baby-care"].dataset.fullness, "74");
    assert.equal(next.nodes["baby-care"].dataset.lastMealTime, "111");
    assert.deepEqual(JSON.parse(next.nodes["baby-live"].dataset.clothes), clothes);
    assert.equal(next.nodes["babyz-storage"].dataset.adoptionId, id);
  }
});

test("a house appearance survives care updates and restore without changing the baby's identity", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const storage = memoryStorage(), id = await sha256(authoredBaby());
  const key = "babyz:adoption:" + id;
  const name = readBabySaveParts(authoredBaby()).name;
  let reloads = 0;
  const open = source => bound(stockHouse(id), source, {reload() { reloads++; }});
  const page = open(storage);
  assert.equal(page.appearance.disabled, false);
  assert.equal(page.appearance.value, "");
  page.appearance.value = "BRGX";
  page.rename(name);
  assert.equal(reloads, 1);
  const changed = open(storage);
  assert.equal(changed.appearance.value, "BRGX");
  assert.equal(changed.nodes["baby-live"].dataset.appearance, "BRGX");
  changed.feed({fullness: 63});
  const backup = await exportBabyzBackup({storage}), target = memoryStorage();
  await restoreBabyzBackup({file: backup.file, storage: target});
  const restored = open(target);
  assert.equal(restored.nodes["baby-live"].dataset.appearance, "BRGX");
  assert.equal(restored.nodes["baby-care"].dataset.fullness, "63");
  restored.appearance.value = "";
  restored.rename(name);
  assert.equal(reloads, 2);
  assert.equal(JSON.parse(target.getItem(key)).appearance, undefined);
  assert.equal(open(target).nodes["baby-live"].dataset.appearance, undefined);
  const valid = JSON.parse(storage.getItem(key));
  for (const appearance of ["GG", "../", "toString", ["AB"], null]) {
    storage.setItem(key, JSON.stringify({...valid, appearance}));
    assert.match(open(storage).status(), /cannot be read/);
    await assert.rejects(exportBabyzBackup({storage}), /adoption cannot be read/);
  }
});

test("the stock name cannot overwrite a different tab's changes or rename a code adoption", async () => {
  const storage = memoryStorage(), id = await sha256(authoredBaby());
  const first = bound(stockHouse(id), storage);
  const other = bound(stockHouse(id), storage);
  const name = readBabySaveParts(authoredBaby({role: "other"})).name;
  const key = "babyz:adoption:" + id;
  const before = storage.getItem(key);
  for (const invalid of ["   ", "x".repeat(256), "a/b"]) {
    first.rename(invalid);
    assert.equal(storage.getItem(key), before);
  }
  first.rename(name);
  other.rename(name + "2");
  assert.match(other.status(), /Another tab/);
  assert.equal(JSON.parse(storage.getItem(key)).name, name);
  const different = bound(adoptionPage(id), storage);
  assert.match(different.status(), /cannot be read/);
  different.feed({energy: 4});
  assert.equal(JSON.parse(storage.getItem(key)).name, name);
});

test("previewing a playmate protects the active draft, both Baby Books and the group", async () => {
  const {storage, first, second, selected, play, record} = await playmateHouse();
  const group = JSON.stringify({active: selected, ids: [first, second]});
  storage.setItem(HOUSE_PLAYMATES_KEY, group);
  const page = play(), {nodes, appearance, list} = page;
  const label = nodes["babyz-stock-editing"], name = nodes["babyz-stock-name"];
  const save = nodes["babyz-stock-form"], add = nodes["babyz-stock-add"];
  const active = record(selected).name, guest = record(second).name;
  keepBook(storage, active, [{photo: null, caption: "In the Playroom"}]);
  keepBook(storage, guest, [{photo: null, caption: "In the Nursery"}]);
  const before = new Map(storage.values);
  name.value = BABY_NAMES.visitor;
  appearance.value = "ABX";
  list.value = second;
  list.change();
  assert.ok(label.textContent.includes(active));
  assert.match(label.textContent, /Switch Baby/);
  for (const control of [name, appearance, save.button, add]) assert.equal(control.disabled, true);
  save.submit({preventDefault() {}});
  add.click();
  assert.deepEqual(storage.values, before);
  list.value = selected;
  list.change();
  for (const control of [name, appearance, save.button, add]) assert.equal(control.disabled, false);
  assert.deepEqual([name.value, appearance.value], [BABY_NAMES.visitor, "ABX"]);
  assert.equal(label.textContent, "Editing " + active + ".");
  appearance.value = "";
  save.submit({preventDefault() {}});
  assert.equal(label.textContent, "Editing " + BABY_NAMES.visitor + ".");
  assert.equal(record(selected).name, BABY_NAMES.visitor);
  assert.equal(record(second).name, guest);
  assert.deepEqual(loadBook(storage, BABY_NAMES.visitor), [{photo: null, caption: "In the Playroom"}]);
  assert.deepEqual(loadBook(storage, guest), [{photo: null, caption: "In the Nursery"}]);
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), group);
});

test("renaming a live playmate keeps the active draft, group and both babies' progress", async () => {
  const {storage, first, second, selected, play, record, actors} = await playmateHouse();
  const group = JSON.stringify({active: selected, ids: [first, second]});
  storage.setItem(HOUSE_PLAYMATES_KEY, group);
  const page = play({reload() { assert.fail("unexpected reload"); }});
  page.feed({fullness: 43});
  actors[1].page.feed({fullness: 29});
  const active = record(selected), guest = record(second), pages = [{photo: null, caption: "At play"}];
  keepBook(storage, guest.name, pages);
  assert.equal(page.renameForm.hidden, true);
  const draft = page.nodes["babyz-stock-name"];
  draft.value = BABY_NAMES.visitor;
  page.appearance.value = "ABX";
  page.list.value = second;
  page.list.change();
  assert.equal(page.renameForm.hidden, false);
  assert.equal(page.renameForm.button.disabled, false);
  assert.equal(page.newName.value, guest.name);
  const name = guest.name + " " + BABY_NAMES.visitor;
  page.renamePreview(name);
  assert.deepEqual(record(second), {...guest, name}, page.status());
  assert.equal(actors[1].page.nodes["babyz-storage"].dataset.adoptionName, name);
  assert.equal(page.list.value, second);
  for (const select of [page.list, page.home]) {
    assert.equal(select.options.find(option => option.value === second).textContent, name);
  }
  assert.deepEqual(loadBook(storage, name), pages);
  assert.deepEqual(loadBook(storage, guest.name), []);
  assert.deepEqual(record(selected), active);
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), group);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), selected);
  actors[1].page.feed({fullness: 58});
  assert.equal(record(second).care.fullness, 58);
  assert.equal(record(second).name, name);
  page.list.value = selected;
  page.list.change();
  assert.deepEqual([draft.value, page.appearance.value], [BABY_NAMES.visitor, "ABX"]);
  assert.equal(page.renameForm.hidden, true);
  page.renamePreview(guest.name);
  assert.deepEqual(record(selected), active);
});

test("renaming a waiting imported baby changes only its native name and checksum", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const page = fileManagerHouse(first, storage), save = fullBaby({role: "other"});
  const {id} = await page.files.add(new File([save], readBabySave(save) + ".baby"));
  page.list.value = id;
  page.list.change();
  const before = new Map(storage.values);
  page.renamePreview(page.nodes["babyz-stock-name"].value.toUpperCase());
  assert.match(page.status(), /separate Baby Book/);
  assert.deepEqual(storage.values, before);
  const latest = readKeptBaby(storage, id);
  latest.room = "Kitchen";
  keepBaby(storage, id, latest);
  page.renamePreview(BABY_NAMES.visitor);
  before.set(babyzBabyKey(id), babyRecord({room: latest.room, save: renameBabySave(latest.save, BABY_NAMES.visitor)}));
  assert.deepEqual(storage.values, before, page.status());
  assert.equal(page.reloads, 0);
});

test("renaming a live imported playmate survives a meal, File Manager download and Restore after switching", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const save = fullBaby({role: "other", uuid: adoptionUuid(await sha256(authoredBaby({role: "other"})))});
  const {id} = await fileManagerHouse(first, storage).files.add(new File([save], readBabySave(save) + ".baby"));
  const guest = roomPage("Playroom");
  const help = guest.nodes["babyz-progress"] = helpPanel();
  const page = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) {
    const handle = bind(guest.doc, id);
    return {flushProgress: handle.flushProgress, stop: handle.stop, currentFile: target => target === id && handle.currentFile()};
  }});
  guest.feed({fullness: 42});
  const previous = page.files.read(page.files.list().find(member => member.id === id)).file;
  page.list.value = id;
  page.list.change();
  page.renamePreview(BABY_NAMES.visitor);
  assert.equal(help.children[0].children[0].textContent, "What can " + BABY_NAMES.visitor + " do?");
  guest.feed({fullness: 64});
  const row = page.files.list().find(member => member.id === id);
  assert.equal(row.name, BABY_NAMES.visitor, page.status());
  const file = page.files.read(row).file;
  for (const copy of [readKeptBaby(storage, id).save, new Uint8Array(await file.arrayBuffer())]) {
    assert.equal(readBabySave(copy), BABY_NAMES.visitor);
    assert.equal(readCareFields(copy).fullness, 64);
  }
  assert.equal(page.reloads, 0);
  page.switch(id);
  const active = fileManagerHouse(first, storage), restore = active.nodes["babyz-restore-file"];
  assert.equal(active.list.value, id);
  restore.files = [previous];
  await restore.change();
  assert.equal(active.reloads, 1, active.status());
  const restored = readKeptBaby(storage, id).save;
  assert.equal(readBabySave(restored), BABY_NAMES.visitor);
  assert.equal(readCareFields(restored).fullness, 42);
});

test("a refused playmate rename rolls back its book and leaves the visit writable", async () => {
  const {storage, second, play, record, actors} = await playmateHouse();
  const page = play(), old = record(second).name, pages = [{photo: null, caption: "Together"}];
  keepBook(storage, old, pages);
  page.list.value = second;
  page.list.change();
  const set = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === "babyz:adoption:" + second) throw new Error("Storage full");
    set(key, value);
  };
  page.renamePreview(BABY_NAMES.visitor);
  assert.match(page.status(), /Storage full/);
  storage.setItem = set;
  assert.deepEqual(loadBook(storage, old), pages);
  assert.equal(storage.getItem(bookKey(BABY_NAMES.visitor)), null);
  actors[1].page.feed({fullness: 48});
  assert.equal(record(second).care.fullness, 48);
  assert.equal(record(second).name, old);
});

test("Rename, Switch Baby and Grandma check the listed name and starter identity again", async () => {
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const replacement = first.slice(0, 8) + (await sha256(authoredBaby({role: "visitor"}))).slice(8);
  for (const action of ["rename", "switch", "send", "bring"]) {
    for (const change of [{name: BABY_NAMES.visitor}, {nativeId: replacement}]) {
      const storage = memoryStorage();
      bound(stockHouse(first), storage, {reload() {}}).add(BABY_NAMES.other);
      if (action === "bring") storage.setItem("babyz:grandma:" + first, "1");
      const page = bound(stockHouse(first), storage, {reload() { assert.fail("unexpected move"); }});
      const choice = {rename: page.list, switch: page.list, send: page.home, bring: page.away}[action];
      choice.value = first;
      choice.change?.();
      storage.setItem(key, JSON.stringify({...JSON.parse(storage.getItem(key)), ...change}));
      const before = new Map(storage.values);
      if (action === "rename") page.renamePreview(BABY_NAMES.source);
      else if (action === "switch") page.switch(first);
      else page[action].click();
      assert.match(page.status(), /Another tab/, action);
      assert.deepEqual(storage.values, before, action);
    }
  }
});

test("File Manager refuses a namesake who replaced the listed first baby in another tab", async () => {
  const first = await sha256(authoredBaby()), key = "babyz:adoption:" + first;
  const nativeId = first.slice(0, 8) + (await sha256(authoredBaby({role: "visitor"}))).slice(8);
  for (const away of [false, true]) {
    const storage = memoryStorage(), start = fileManagerHouse(first, storage);
    start.rename(BABY_NAMES.source);
    start.add(BABY_NAMES.other);
    if (away) storage.setItem("babyz:grandma:" + first, "1");
    const page = fileManagerHouse(first, storage), active = storage.getItem(HOUSE_BABY_KEY);
    const row = page.files.list().find(member => member.id === first);
    assert.equal(row.current, false);
    assert.equal(row.away, away);
    storage.setItem(key, JSON.stringify({...JSON.parse(storage.getItem(key)), nativeId}));
    assert.throws(() => page.files.read(row), /Another tab/);
    assert.throws(() => page.files.play(row), /Another tab/);
    assert.equal(storage.getItem(HOUSE_BABY_KEY), active);
    assert.equal(storage.getItem("babyz:grandma:" + first), away ? "1" : null);
    assert.equal(page.reloads, 0);
  }
});

test("a house rename carries the Baby Book and leaves no duplicate after a refused save or a stale tab", async () => {
  const storage = memoryStorage(), id = await sha256(authoredBaby());
  const page = bound(stockHouse(id), storage), older = bound(stockHouse(id), storage);
  const name = page.nodes["babyz-stock-name"].value;
  const next = readBabySaveParts(authoredBaby({role: "other"})).name;
  const pages = [{photo: null, caption: "First meal"}];
  keepBook(storage, name.toUpperCase(), pages);
  const before = new Map(storage.values), write = storage.setItem;
  for (const denied of [bookKey(next), "babyz:adoption:" + id]) {
    storage.setItem = (key, value) => {
      if (key === denied) throw new Error("full");
      write(key, value);
    };
    page.rename(next);
    assert.match(page.status(), /full/);
    assert.deepEqual(storage.values, before);
  }
  storage.setItem = write;
  page.rename(next);
  assert.equal(storage.getItem(bookKey(name.toUpperCase())), null);
  assert.deepEqual(loadBook(storage, next), pages);
  older.rename(name.toLowerCase());
  assert.match(older.status(), /Another tab/);
  page.rename(next.toUpperCase());
  assert.equal(storage.getItem(bookKey(next)), null);
  assert.deepEqual(loadBook(storage, next), pages);
  keepBook(storage, next, []);
  assert.equal(storage.getItem(bookKey(next)), null);
  assert.deepEqual(loadBook(storage, next.toUpperCase()), []);
});

test("stock adoptions and renames cannot claim another baby's name or an existing book", async () => {
  const storage = memoryStorage(), id = await sha256(authoredBaby());
  const page = bound(stockHouse(id), storage);
  const save = authoredBaby({role: "other"}), name = readBabySaveParts(save).name;
  const book = readBabySaveParts(authoredBaby({role: "source"})).name;
  keepBaby(storage, await sha256(save), {save, room: "Nursery"});
  keepBook(storage, book, [{photo: null, caption: "Earlier book"}]);
  const before = new Map(storage.values);
  for (const attempt of [page.rename, page.add]) {
    for (const value of [name, book.toUpperCase()]) {
      attempt(value);
      assert.match(page.status(), /another name/i);
      assert.deepEqual(storage.values, before);
    }
  }
});

test("a refused name change preserves a pending meal for the next backup", async () => {
  const id = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const page = bound(stockHouse(id), storage, {download: file => downloads.push(file)});
  const original = page.nodes["babyz-stock-name"].value;
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("full"); };
  page.feed({fullness: 72});
  page.appearance.value = "AG";
  page.rename(readBabySaveParts(authoredBaby({role: "other"})).name);
  assert.equal(page.nodes["babyz-stock-name"].value, original);
  assert.equal(page.appearance.value, "");
  storage.setItem = write;
  await page.nodes["babyz-back-up"].click();
  const restored = memoryStorage(), session = memoryStorage();
  const target = bound(stockHouse(id), restored, {session, reload() {}});
  const chooser = target.nodes["babyz-restore-file"];
  chooser.files = downloads;
  await chooser.change();
  const next = bound(stockHouse(id), restored, {session});
  assert.match(next.status(), /Restored the house baby/);
  assert.equal(next.nodes["babyz-stock-name"].value, original);
  assert.equal(next.nodes["baby-care"].dataset.fullness, "72");
});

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
  const second = authoredBaby({role: "other"});
  const other = bound(adoptionPage(await sha256(second), second), storage);
  assert.equal(other.nodes["baby-care"].dataset.fullness, "50");
  assert.equal(other.nodes["baby-live"].dataset.clothes, undefined);
  assert.deepEqual(keptBabies(storage), {babies: [], unreadable: 0});
});

test("adoption backups restore the prepared baby's progress and reject damaged care before changing any room", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const id = await sha256(authoredBaby()), storage = memoryStorage(), restored = memoryStorage();
  const page = bound(adoptionPage(id), storage);
  page.feed({fullness: 78, energy: 40});
  page.develop({minutes: 6, days: 3, stages: [1, 1, 4, 7]});
  page.favorite(108);
  page.toy(90, 1_000_000_000);
  const key = "babyz:adoption:" + id;
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  const next = bound(adoptionPage(id), restored);
  assert.equal(next.nodes["baby-care"].dataset.fullness, "78");
  const {development, minutesOut, daysOut} = next.nodes["babyz-storage"].dataset;
  assert.deepEqual([development, minutesOut, daysOut], ["1,1,4,7", "6", "3"]);
  assert.equal(next.nodes["babyz-storage"].dataset.favoriteFood, "108");
  assert.equal(next.nodes["babyz-storage"].dataset.favoriteToy, "90");
  assert.equal(next.nodes["babyz-storage"].dataset.favoriteToyTime, "1000000000");
  const resting = bound(adoptionPage(id), restored, {now: () => 1_000_010_860, random: () => 30000});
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

test("the restore notice distinguishes the adoption on this page from one kept in a different house", async () => {
  const source = memoryStorage(), downloads = [], id = await sha256(authoredBaby());
  const page = bound(adoptionPage(id), source, {download: file => downloads.push(file)});
  page.feed({fullness: 73});
  await page.nodes["babyz-back-up"].click();
  assert.match(page.status(), /Keep the prepared house/);

  for (const current of [id, await sha256(authoredBaby({role: "other"}))]) {
    const storage = memoryStorage(), session = memoryStorage();
    const target = bound(adoptionPage(current), storage, {session, reload() {}});
    target.feed({fullness: 61});
    const chooser = target.nodes["babyz-restore-file"];
    chooser.files = downloads;
    await chooser.change();
    const next = bound(adoptionPage(current), storage, {session});
    assert.match(next.status(), /Restored 1 code adoption/);
    assert.equal(next.status().includes("This baby was absent"), current !== id);
    assert.equal(next.nodes["baby-care"].dataset.fullness, current === id ? "73" : "61");
  }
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

test("restoring a code adoption keeps another baby's native save, clothes and learned words together", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const source = memoryStorage([["babyz:area", "Kitchen"]]), storage = memoryStorage();
  const adoption = await sha256(authoredBaby({role: "other"}));
  bound(adoptionPage(adoption), source).feed({fullness: 73});
  const {file} = await exportBabyzBackup({storage: source});

  const save = speechSave([0]), id = await sha256(save);
  const page = speechPage(save, id, storage, {length: 1});
  page.clothes({worn: ["Shirt"], diaper: "White Diaper", socks: ""});
  page.learn(learned);
  const before = babyzEntries(storage);
  assert.ok(storage.getItem(babyzClothesKey(id)));
  storage.setItem("babyz:area", "Nursery");
  await restoreBabyzBackup({file, storage});
  for (const [key, value] of before) assert.equal(storage.getItem(key), value, key);
  assert.equal(storage.getItem("babyz:area"), "Kitchen");
  assert.equal(bound(adoptionPage(adoption), storage).nodes["baby-care"].dataset.fullness, "73");
  const next = speechPage(save, id, storage, {length: 1});
  assert.deepEqual(JSON.parse(next.nodes["babyz-storage"].dataset.wordStrengthChanges), scores);
});

test("Back Up retries a refused care change and keeps the latest value of each setting", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const save = authoredBaby(), id = await sha256(save);
  for (const adopted of [true, false]) {
    const storage = memoryStorage(), downloads = [];
    const page = bound(adopted ? adoptionPage(id) : roomPage("Nursery", save, id), storage,
      {download: file => downloads.push(file)});
    const write = storage.setItem;
    storage.setItem = () => { throw new Error("Storage full"); };
    page.feed({fullness: 71});
    page.clothes({worn: []});
    page.clothes({worn: ["Shirt"]});
    await page.nodes["babyz-back-up"].click();
    assert.equal(downloads.length, 0);
    assert.match(page.status(), /Storage full/);
    assert.equal(page.nodes["babyz-back-up"].disabled, false);

    storage.setItem = write;
    await page.nodes["babyz-back-up"].click();
    assert.equal(downloads.length, 1);
    const restored = memoryStorage();
    await restoreBabyzBackup({file: downloads[0], storage: restored});
    const fullness = adopted ? JSON.parse(restored.getItem("babyz:adoption:" + id)).care.fullness :
      readCareFields(readKeptBaby(restored, id).save).fullness;
    assert.equal(fullness, 71);
    assert.deepEqual(JSON.parse(restored.getItem(babyzClothesKey(id))), {worn: ["Shirt"]});
  }
});

test("quota rescue keeps unsaved care inside a restored native file", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const save = illnessSave(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const page = illnessPage(save, id, storage, {download: file => downloads.push(file)});
  const before = [...storage.values];
  fullStore(storage);
  page.favorite(116);
  page.illness({sick: true, spots: hidden});
  await page.nodes["babyz-back-up"].click();
  assert.equal(downloads.length, 1, page.status());
  assert.deepEqual([...storage.values], before);
  const target = memoryStorage();
  await restoreBabyzBackup({file: downloads[0], storage: target});
  const care = readSavedCare(readKeptBaby(target, id).save, SPOT_LISTS);
  assert.equal(care.favoriteFood, 116);
  assert.deepEqual(care.illness, {sick: true, spots: hidden});
  assert.equal(target.getItem(babyzFavoriteFoodKey(id)), "116");
});

test("quota rescue keeps the native baby's launch day with age and today's play time", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const start = {minutes: 4, days: 1, stages: [0, 0, 0, 1]};
  const save = illnessSave({development: start}), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const midnight = Math.trunc(new Date(2001, 2, 2).getTime() / 1000);
  const today = {now: () => midnight + 300, random: () => 396};
  illnessPage(save, id, storage, {now: () => midnight - 300, random: () => 396});
  const before = [...storage.values], write = fullStore(storage);
  const page = illnessPage(save, id, storage, {...today, download: file => downloads.push(file)});
  const data = page.nodes["babyz-storage"].dataset;
  assert.deepEqual([data.age, data.minutesOut], ["15", "0"]);
  page.develop({...start, minutes: 5, days: 2});
  await page.nodes["babyz-back-up"].click();
  assert.equal(downloads.length, 1, page.status());
  assert.deepEqual([...storage.values], before);
  const target = memoryStorage();
  await restoreBabyzBackup({file: downloads[0], storage: target});
  storage.setItem = write;
  page.feed({fullness: 72});
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 72);
  for (const house of [target, storage]) {
    const again = illnessPage(save, id, house, today).nodes["babyz-storage"].dataset;
    assert.deepEqual([again.age, again.minutesOut, again.daysOut], ["15", "5", "2"]);
  }
});

test("a refused launch day or native write leaves both records at the previous visit", async () => {
  const midnight = Math.trunc(new Date(2001, 2, 2).getTime() / 1000);
  const save = illnessSave({saved: midnight - 300}), id = await sha256(save);
  const day = babyzDevelopmentKey(id), file = babyzBabyKey(id);
  for (const blocked of [day, file]) {
    const storage = memoryStorage();
    illnessPage(save, id, storage, {now: () => midnight - 300});
    const before = [...storage.values], write = storage.setItem;
    storage.setItem = (key, value) => {
      if (key === blocked) throw new DOMException("No space", "QuotaExceededError");
      write(key, value);
    };
    const today = {now: () => midnight + 300};
    const page = illnessPage(save, id, storage, today);
    assert.match(page.status(), /No space/);
    assert.deepEqual([...storage.values], before);
    storage.setItem = write;
    page.feed({fullness: 72});
    assert.equal(readCareFields(readKeptBaby(storage, id).save).age, 15);
    assert.equal(illnessPage(save, id, storage, today).nodes["babyz-storage"].dataset.age, "15");
  }
});

test("Back Up retries the diaper, illness and favorites together after a refused native save", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const save = illnessSave(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const page = illnessPage(save, id, storage, {download: file => downloads.push(file)});
  page.diaper(1);
  page.illness({sick: true, spots: hidden});
  page.favorite(116);
  page.toy(91, 1_000);

  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Storage full"); };
  const illness = {sick: false, spots: visible}, toy = {concept: 106, time: 2_000};
  page.diaper(2);
  page.illness(illness);
  page.favorite(-1);
  page.toy(toy.concept, toy.time);
  storage.setItem = write;
  await page.nodes["babyz-back-up"].click();

  const target = memoryStorage();
  await restoreBabyzBackup({file: downloads[0], storage: target});
  const copy = readKeptBaby(target, id).save, care = readSavedCare(copy, SPOT_LISTS);
  assert.deepEqual([care.diaper, care.illness, care.favoriteFood, care.favoriteToy], [0, illness, -1, toy]);
  assert.equal(target.getItem(babyzDiaperKey(id)), "0");
  assert.deepEqual(JSON.parse(target.getItem(babyzIllnessKey(id))), illness);
  assert.equal(target.getItem(babyzFavoriteFoodKey(id)), "-1");
  assert.deepEqual(JSON.parse(target.getItem(babyzFavoriteToyKey(id))), toy);
  const next = illnessPage(save, id, target).nodes;
  assert.equal(next["held-audio"].dataset.diaperStatus, "0");
  const data = next["babyz-storage"].dataset;
  assert.deepEqual([data.sick, data.spots, data.favoriteFood, data.favoriteToy, data.favoriteToyTime],
                   ["0", visible, "-1", "106", "2000"]);
  assert.deepEqual(readKeptBaby(target, id).save, copy);
});

test("Back Up retries recovery from illness when the first save after a long absence fails", async () => {
  const save = illnessSave({saved: 1_000_000_000 - 181 * 60}), id = await sha256(save), storage = memoryStorage();
  keepBaby(storage, id, {room: "Nursery", save});
  storage.setItem(babyzIllnessKey(id), JSON.stringify({sick: true, spots: hidden}));
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Storage full"); };
  const page = illnessPage(save, id, storage, {random: draws([80, 0, 0]), download() {}});
  assert.equal(page.nodes["babyz-storage"].dataset.sick, "0");
  storage.setItem = write;
  await page.nodes["babyz-back-up"].click();
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), {sick: false, spots: hidden});
  assert.equal(readSavedCare(readKeptBaby(storage, id).save, SPOT_LISTS).diaperClock.countdown, 2 * 840);
  assert.equal(illnessPage(save, id, storage).nodes["babyz-storage"].dataset.sick, "0");
});

test("a pending meal cannot overwrite another tab during Back Up", async () => {
  const storage = memoryStorage(), downloads = [], id = await sha256(authoredBaby());
  const page = bound(adoptionPage(id), storage, {download: file => downloads.push(file)});
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Storage full"); };
  page.feed({fullness: 72});
  storage.setItem = write;
  bound(adoptionPage(id), storage).feed({fullness: 68});
  const before = babyzEntries(storage);
  await page.nodes["babyz-back-up"].click();
  assert.deepEqual(babyzEntries(storage), before);
  assert.match(page.status(), /Another tab/);
  assert.equal(downloads.length, 0);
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

test("a load restores energy at 181 whole minutes since the last care or room save", async () => {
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
  time += 59;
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

test("unsafe or long original names use the backup filename without renaming the baby", async () => {
  const {source, other} = BABY_NAMES;
  for (const [name, stem] of [[source + "/" + source, source + "_" + source], [other + source, other + source]]) {
    const save = renameBabySave(authoredBaby(), name), id = await sha256(save), files = [];
    const page = bound(roomPage("Playroom", save, id), memoryStorage(), {download: file => files.push(file)});
    page.nodes["babyz-download-baby"].click();
    assert.equal(files.length, 1, page.status());
    assert.equal(files[0].name, "Babyz-" + stem + ".baby");
    assert.deepEqual(new Uint8Array(await files[0].arrayBuffer()), save);
  }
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
  assert.equal(file.name, readBabySave(save) + ".baby");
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

test("a favorite food overrides the prepared choice without editing a save with no known list offset", async () => {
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
  const second = authoredBaby({role: "other"});
  const other = bound(adoptionPage(await sha256(second), second), storage);
  assert.equal(other.nodes["babyz-storage"].dataset.favoriteFood, undefined);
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
  const save = authoredBaby({brains: [99, 47, 50, 3, 4, 18, 0, 7, 12], saved: 1_000_000_000 - 181 * 60});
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
  const save = authoredBaby({brains: [99, 47, 50, 3, 4, 0, 0, 7, 12], saved: 1_000_000_000 - 181 * 60});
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

function illnessPage(save, id, storage, {diaperStatus, ...options} = {}) {
  const page = roomPage("Nursery", save, id);
  const panel = page.nodes["babyz-storage"].dataset;
  panel.spotLists = String(SPOT_LISTS);
  if (diaperStatus !== undefined) panel.diaperStatus = String(diaperStatus);
  page.nodes["held-audio"] = {dataset: {diaperStatus: String(diaperStatus ?? 0)}};
  return bound(page, storage, options);
}

test("a new day of play raises age once and a new visit counts once across care and room changes", async () => {
  for (const [age, grown] of [[0, 3], [12, 15], [13, 19], [99, 100], [100, 100]]) {
    const save = illnessSave({age}), id = await sha256(save), storage = memoryStorage();
    const kept = () => readSavedCare(readKeptBaby(storage, id).save, SPOT_LISTS);
    const first = illnessPage(save, id, storage);
    assert.deepEqual([kept().age, kept().visits], [age, 10]);
    first.feed({energy: 99});
    first.travel("Kitchen");
    assert.deepEqual([kept().age, kept().visits], [age, 10]);
    const next = illnessPage(save, id, storage);
    assert.equal(next.nodes["babyz-storage"].dataset.visits, "11");
    next.feed({energy: 98});
    assert.deepEqual([kept().age, kept().visits], [age, 11]);
    const later = illnessPage(save, id, storage, {now: () => 1_000_000_000 + 5 * 86400, random: () => 396});
    assert.deepEqual([kept().age, kept().visits], [grown, 12]);
    assert.equal(later.nodes["babyz-storage"].dataset.age, String(grown));
    later.age();
    assert.deepEqual([kept().age, kept().visits], [Math.min(grown + 6, 100), 12]);
  }
});

test("new launch days age babies waiting at home without starting visits or disturbing Grandma", async () => {
  const {storage, first, second, selected, record} = await playmateHouse();
  const progress = id => JSON.parse(storage.getItem(babyzDevelopmentKey(id)));
  const waiting = {...progress(first), age: 12, minutes: 4, days: 2, stages: [1, 1, 0, 4],
    diaperClock: {countdown: 30, time: 999_999_900}};
  storage.setItem(babyzDevelopmentKey(first), JSON.stringify(waiting));
  storage.setItem("babyz:grandma:" + second, "1");
  const before = record(first), visiting = progress(second);
  const open = days => bound(stockHouse(first), storage, {now: () => 1_000_000_000 + days * 86400,
    random: () => 396, reload() {}});
  for (const [days, age] of [[1, 15], [1, 15], [6, 21]]) {
    const page = open(days);
    assert.equal(page.list.value, selected);
    assert.deepEqual(progress(first), {...waiting, minutes: 0, age, day: progress(selected).day});
    assert.deepEqual(record(first), before);
    assert.deepEqual(progress(second), visiting);
  }
  open(6).switch(first);
  const resumed = open(6).nodes["babyz-storage"].dataset;
  assert.equal(resumed.age, "21");
  assert.equal(Number(resumed.visits), waiting.visits + 1);
});

test("a selected playmate still owns the new day's first save when the room binds", async () => {
  const {storage, first, second, selected} = await playmateHouse();
  const key = babyzDevelopmentKey(second), prior = storage.getItem(key);
  storage.setItem(HOUSE_PLAYMATES_KEY, JSON.stringify({active: selected, ids: [second]}));
  const friend = roomPage("Playroom");
  bound(stockHouse(first), storage, {now: () => 1_000_086_400, random: () => 396, bindPlaymates(doc, {bind}) {
    assert.equal(storage.getItem(key), prior);
    assert.ok(bind(friend.doc, second));
  }});
  const {age, visits} = JSON.parse(prior);
  assert.equal(Number(friend.nodes["babyz-storage"].dataset.age), age + 3);
  assert.equal(Number(friend.nodes["babyz-storage"].dataset.visits), visits + 1);
});

test("the first launch after a File Manager import counts from the day the baby joined the house", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), restored = memoryStorage();
  const midnight = Math.trunc(new Date(2002, 0, 2).getTime() / 1000);
  let time = midnight - 60;
  const open = target => fileManagerHouse(first, target, {now: () => time});
  const page = open(storage);
  const add = save => page.files.add(new File([save], readBabySave(save) + ".baby"));
  const full = fullBaby({role: "other", dependent: true}), basic = authoredBaby({role: "source"});
  const {id} = await add(full), {id: partial} = await add(basic);
  time = midnight + 60;
  const late = fullBaby({role: "visitor"}), {id: today} = await add(late);
  assert.equal(page.reloads, 0);
  const {file} = await exportBabyzBackup({storage, houseFirst: first});
  await restoreBabyzBackup({file, storage: restored, houseFirst: first});
  const at = savedBabyLayout(full).spotLists;
  const {development} = readSavedCare(full, at);
  const grown = editCareFields(full, {}, at, {age: 15, development: {...development, minutes: 0}});
  for (const target of [storage, restored]) {
    const progress = id => JSON.parse(target.getItem(babyzDevelopmentKey(id)));
    assert.deepEqual(progress(id), {day: 0});
    assert.deepEqual(progress(today), {day: 1});
    assert.deepEqual(readKeptBaby(target, id).save, full);
    open(target);
    assert.deepEqual(readKeptBaby(target, id).save, grown);
    assert.deepEqual(readKeptBaby(target, partial).save, basic);
    assert.deepEqual(progress(partial), {day: 1, age: 15});
    assert.deepEqual(readKeptBaby(target, today).save, late);
  }
});

test("File Manager rolls back the waiting baby if its first launch day cannot be kept", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const page = fileManagerHouse(first, storage), save = fullBaby({role: "other"});
  const write = storage.setItem, before = babyzEntries(storage);
  storage.setItem = (key, value) => {
    if (key.startsWith("babyz:development:") && key !== babyzDevelopmentKey(first)) {
      throw new DOMException("No space", "QuotaExceededError");
    }
    write(key, value);
  };
  await assert.rejects(page.files.add(new File([save], readBabySave(save) + ".baby")), /No space/);
  assert.deepEqual(babyzEntries(storage), before);
  assert.equal(page.list.value, first);
  assert.equal(page.reloads, 0);
});

test("waiting imports keep care and visits, and a refused write leaves the day available for retry", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const midnight = Math.trunc(new Date(2001, 2, 2).getTime() / 1000);
  const open = seconds => fileManagerHouse(first, storage, {now: () => midnight + seconds});
  const full = fullBaby({role: "other", dependent: true}), basic = authoredBaby({role: "source"});
  const page = open(-300);
  const add = save => page.files.add(new File([save], readBabySave(save) + ".baby"));
  const {id} = await add(full), {id: partial} = await add(basic);
  open(-200);
  const day = babyzDevelopmentKey(id), file = babyzBabyKey(id), before = storage.getItem(day);
  assert.deepEqual(readKeptBaby(storage, id).save, full);
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === file) throw new DOMException("No space", "QuotaExceededError");
    write(key, value);
  };
  assert.match(open(60).status(), /No space/);
  assert.equal(storage.getItem(day), before);
  assert.deepEqual(readKeptBaby(storage, id).save, full);
  storage.setItem = write;
  open(120);
  open(180);
  const at = savedBabyLayout(full).spotLists;
  const {development} = readSavedCare(full, at);
  const expected = editCareFields(full, {}, at, {age: 15, development: {...development, minutes: 0}});
  assert.deepEqual(readKeptBaby(storage, id).save, expected);
  assert.deepEqual(readKeptBaby(storage, partial).save, basic);
  assert.equal(JSON.parse(storage.getItem(babyzDevelopmentKey(partial))).age, 15);
});

test("a code adoption starts at age zero and carries its next age and visit through Back Up", async () => {
  const storage = memoryStorage(), id = await sha256(authoredBaby()), downloads = [];
  const first = bound(adoptionPage(id), storage).nodes["babyz-storage"].dataset;
  assert.deepEqual([first.age, first.visits], ["0", "1"]);
  const nextDay = {now: () => 1_000_086_400, random: () => 396};
  const next = bound(adoptionPage(id), storage, {...nextDay, download: file => downloads.push(file)});
  const data = next.nodes["babyz-storage"].dataset;
  assert.deepEqual([data.age, data.visits], ["3", "2"]);
  next.age();
  await next.nodes["babyz-back-up"].click();
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const restored = memoryStorage();
  await restoreBabyzBackup({file: downloads[0], storage: restored});
  const again = bound(adoptionPage(id), restored, nextDay).nodes["babyz-storage"].dataset;
  assert.deepEqual([again.age, again.visits], ["9", "3"]);
});

function helpPanel() {
  const help = {
    children: [], append(...nodes) { this.children.push(...nodes); },
    ownerDocument: {createElement(tag) { return {tag, children: [], append: help.append,
      addEventListener(type, listener) { this[type] = listener; }}; }},
  };
  return help;
}

test("Help keeps a passing request separate from each baby's favorites and from saved data", async () => {
  const save = authoredBaby(), id = await sha256(save), storage = memoryStorage();
  function open() {
    const page = adoptionPage(id, save);
    const help = page.nodes["babyz-progress"] = helpPanel();
    bound(page, storage);
    const [card] = help.children;
    card.open = true;
    const [, request, favorites] = card.children;
    return {page, card, request, favorites};
  }
  const {page, card, request, favorites} = open();
  page.favorite(112);
  page.toy(90, 100);
  assert.match(favorites.textContent, /rattle/i);
  assert.match(favorites.textContent, /peas/i);
  assert.ok(request.hidden);
  page.request(31);
  assert.equal(request.hidden, false);
  assert.match(request.textContent, /pick.*up/i);
  page.request(88);
  assert.match(request.textContent, /ball/i);
  page.request(-1);
  assert.ok(request.hidden);
  assert.match(favorites.textContent, /rattle/i);
  assert.equal(card.open, true);
  page.request(108);
  assert.match(request.textContent, /milk/i);
  const again = open();
  assert.ok(again.request.hidden);
  assert.equal(again.favorites.textContent, favorites.textContent);
  again.page.favorite(-1);
  again.page.toy(-1, 101);
  assert.ok(again.favorites.hidden);
  assert.equal(request.hidden, false);
});

test("Help shows the current request after an appearance change but clears it on a fresh visit", async () => {
  const id = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage();
  function open() {
    const page = stockHouse(id);
    const panel = page.nodes["babyz-progress"] = helpPanel();
    page.doc.dispatchEvent = event => {
      if (event.type === "babyz-request") page.request(event.detail.concept);
    };
    bound(page, storage, {session, reload() {}});
    return {page, state: createBabyState(page.doc), request: panel.children[0].children[1]};
  }
  const start = open();
  start.state.want = {concept: 104, strength: 25, start: 0};
  start.state.dramaFour = [0];
  start.page.appearance.value = "ABX";
  start.page.rename(start.page.nodes["babyz-stock-name"].value);
  const again = open();
  assert.equal(again.request.hidden, false);
  assert.match(again.request.textContent, /Record Player/);
  assert.deepEqual(again.state.dramaFour, [0]);
  assert.ok(open().request.hidden);
});

test("Help lists the object words this baby can try and follows lessons while the card is open", async () => {
  const id = await sha256(authoredBaby()), storage = memoryStorage();
  function open() {
    const page = adoptionPage(id), help = page.nodes["babyz-progress"] = helpPanel();
    page.nodes["babyz-voice-words"] = {textContent: JSON.stringify(toyDictionary)};
    page.nodes["baby-voice"] = {dataset: {babble: "103"}};
    bound(page, storage);
    const {voice} = createBabyState(page.doc, () => 0);
    const [card] = help.children;
    card.open = true;
    card.toggle();
    return {page, card, words: voice.words, label: card.children.at(-1)};
  }
  const {page, card, words, label} = open();
  assert.ok(label.hidden);
  page.develop(speechStage);
  const ball = words.heard.get(0), bear = words.heard.get(2);
  page.learn(practiceWord(ball, 1));
  assert.equal(label.hidden, false);
  assert.match(label.textContent, /practice.*ball/i);
  page.learn(practiceWord(ball, 1));
  assert.match(label.textContent, /syllable.*ball/i);
  page.develop({...speechStage, stages: [0, 2, 0, 0]});
  assert.match(label.textContent, /practice.*ball/i);
  for (let i = 0; i < 2; i++) page.learn(practiceWord(ball, 2));
  page.learn(practiceWord(bear, 2));
  assert.equal(card.open, true);
  assert.match(label.textContent, /words?.*ball.*practice.*bear/i);
  assert.equal(label.textContent.match(/ball/gi).length, 1);
  assert.equal(open().label.textContent, label.textContent);
  page.learn(practiceWord(bear, 2, false));
  assert.doesNotMatch(label.textContent, /bear/);
});

test("house help follows the baby's actual skills through the fifth minute and practice", async () => {
  const save = authoredBaby(), id = await sha256(save), storage = memoryStorage();
  const help = helpPanel();
  const page = adoptionPage(id, save);
  page.nodes["babyz-progress"] = help;
  bound(page, storage);
  assert.equal(help.children.length, 1);
  const [card] = help.children;
  const [title, , , time, skills] = card.children;
  assert.equal(title.textContent, "What can " + readBabySaveParts(save).name + " do?");
  assert.match(time.textContent, /0 of 5 minutes/);
  const text = () => skills.children.map(item => item.textContent).join(" ");
  assert.match(text(), /within reach/);
  assert.match(text(), /babbling/);
  card.open = true;
  page.develop({minutes: 4, days: 1, stages: [0, 0, 0, 1]});
  assert.match(time.textContent, /4 of 5 minutes/);
  assert.match(text(), /fumble/);
  page.develop({minutes: 5, days: 2, stages: [1, 1, 0, 4]});
  assert.match(time.textContent, /5 minutes.*count/);
  assert.match(text(), /crawl/);
  assert.match(text(), /tray/);
  assert.match(text(), /syllable/);
  page.develop({minutes: 7, days: 9, stages: [4, 7, 4, 7]});
  assert.match(text(), /stand/);
  assert.match(text(), /solo/);
  assert.doesNotMatch(text(), /babbling/);
  page.develop({minutes: 7, days: 9, stages: [6, 7, 7, 7]});
  assert.match(text(), /steps/);
  assert.match(text(), /duet/);
  assert.equal(help.children.length, 1);
  assert.equal(help.children[0], card);
  assert.equal(card.open, true);
});

const playStart = 1_000_000_000;
function playedBaby(seconds, last, score, step = 10) {
  return fullBaby({role: "source", dependent: true, editBody(body) {
    const view = new DataView(body.buffer);
    // PetzInfoPOD packed after its nine-byte marker. Both copies of the care time
    // and the brain follow the same layout in the main and dependent records.
    view.setInt32(9 + 25, step, true);
    view.setInt32(9 + 42, seconds, true);
    view.setInt32(9 + 62, last, true);
    view.setInt32(9 + 74 + 0x960 + 4 * 7, score, true);
    return body;
  }});
}

test("play updates both clocks and credits one whole day only to the baby receiving it", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const save = playedBaby(playStart - 86400, 0, 17), slots = savedBabyLayout(save).spotLists;
  let second = playStart;
  const open = target => fileManagerHouse(first, target, {now: () => second, download: file => downloads.push(file)});
  await open(storage).importBaby(new File([save], readBabySave(save) + ".baby"));
  const page = open(storage), id = page.list.value;
  page.play();
  const copy = time => editCareFields(playedBaby(time, time, 7), {savedTime: time}, slots, {visits: 4});
  assert.deepEqual(readKeptBaby(storage, id).save, copy(second));
  page.take.click();
  assert.deepEqual(new Uint8Array(await downloads[0].arrayBuffer()), copy(second));
  second++;
  page.play();
  assert.deepEqual(readKeptBaby(storage, id).save, copy(second));
  const {file} = await exportBabyzBackup({storage}), fresh = memoryStorage();
  await restoreBabyzBackup({file, storage: fresh, houseFirst: first});
  assert.deepEqual(readKeptBaby(fresh, id).save, copy(second));
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [downloads[0]];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.deepEqual(readKeptBaby(storage, id).save, copy(playStart));
});

test("the play credit ignores short visits, clamps at zero and preserves unrecognized numbers", () => {
  const day = 86400;
  const play = (save, time) => editCareFields(save, {}, savedBabyLayout(save).spotLists, {playedAt: time});
  for (const [elapsed, left] of [[day - 1, 7], [day, 0], [day * 3, 0]]) {
    const before = playedBaby(playStart, 0, 7);
    const now = playStart + elapsed, after = play(before, now);
    assert.deepEqual(after, playedBaby(now, now, left));
    assert.deepEqual(play(after, now - 1), after);
  }
  for (const [score, amount] of [[101, 10], [10, -1], [20, 105]]) {
    const save = playedBaby(playStart, 0, score, amount);
    assert.deepEqual(play(save, playStart + day), save);
  }
  const before = playedBaby(playStart, 0, 42), after = play(before, playStart + 4 * day);
  assert.deepEqual(after, playedBaby(playStart + 4 * day, playStart + 4 * day, 32));
  const time = playStart + day, slots = savedBabyLayout(before).spotLists;
  const twice = play(play(before, time), time + day);
  assert.deepEqual(twice, playedBaby(time + day, time + day, 22));
  checkBabyCopy(before, twice, slots);
  checkBabyCopy(twice, before, slots);
  assert.throws(() => checkBabyCopy(before, twice), /other edits/);
  for (const forged of [playedBaby(time, time - 1, 32), playedBaby(time, time, 22), playedBaby(time, time, 33)]) {
    assert.throws(() => checkBabyCopy(before, forged, slots), /other edits/);
  }
});

for (const layout of ["missing", "negative"]) {
  test("browser visits follow an imported baby with a " + layout + " visit count through Grandma and Restore", async () => {
    const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
    const first = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage(), downloads = [];
    const save = layout === "missing" ? authoredBaby({role: "other"}) : fullBaby({role: "other"});
    if (layout === "negative") {
      // Two counted lists of 17 spots precede the visit count.
      const {spotLists} = savedBabyLayout(save), {bodyEnd} = readBabySaveParts(save);
      new DataView(save.buffer).setInt32(spotLists + 2 * 18 * 4, -1, true);
      withChecksums(save, bodyEnd);
      assert.equal(readSavedCare(save, spotLists).visits, null);
    }
    const open = (target = storage, options) => fileManagerHouse(first, target, {
      session, download: file => downloads.push(file), ...options});
    const data = page => page.nodes["babyz-storage"].dataset;
    await open().importBaby(new File([save], readBabySave(save) + ".baby"));
    const visit = open(), id = visit.list.value;
    assert.notEqual(id, first);
    assert.equal(data(visit).visits, "1");
    visit.send.click();
    const home = open(), away = home.files.list().find(member => member.id === id);
    assert.equal(away.away, true);
    assert.match(home.files.read(away).done, /Back Up.*visit/i);
    home.files.play(away);
    const returned = open();
    assert.equal(data(returned).fromGrandma, "true");
    assert.equal(data(returned).visits, "2");
    assert.equal(data(open()).fromGrandma, undefined);
    returned.take.click();
    assert.match(returned.status(), /Back Up.*visit/i);
    assert.deepEqual(new Uint8Array(await downloads[0].arrayBuffer()), save);
    const chooser = returned.nodes["babyz-restore-file"];
    chooser.files = [downloads[0]];
    await chooser.change();
    assert.equal(returned.reloads, 1, returned.status());
    const third = open();
    assert.equal(data(third).visits, "3");
    third.switch(first);
    // Switch Baby opens a solo page. Only a later invitation starts the next visit.
    const solo = bound(withPlaymateChoices(stockHouse(first)), storage, {session, reload() {}});
    assert.equal(solo.list.value, first);
    assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), null);
    solo.invite(id);
    const guest = roomPage("Nursery");
    const host = open(storage, {bindPlaymates(doc, {bind}) { return bind(guest.doc, id); }});
    assert.equal(data(guest).visits, "4");
    host.switch(id);
    assert.equal(data(open()).visits, "4", "the guest stays in play as the new lead");
    const {file} = await exportBabyzBackup({storage}), fresh = memoryStorage();
    await restoreBabyzBackup({file, storage: fresh, houseFirst: first});
    assert.equal(data(open(fresh)).visits, "5");
  });
}

test("browser visits count a quiet exit once and ignore a late exit in another tab", async () => {
  const first = await sha256(authoredBaby()), save = authoredBaby({role: "other"}), storage = memoryStorage();
  await fileManagerHouse(first, storage).importBaby(new File([save], readBabySave(save) + ".baby"));
  const open = () => bound(withDiaperClock(stockHouse(first)), storage);
  const key = babyzDevelopmentKey(open().list.value);
  const count = () => JSON.parse(storage.getItem(key)).visits;
  const quiet = open(), stale = open();
  assert.equal(count(), 1);
  quiet.hide();
  assert.equal(count(), 2);
  open().feed({fullness: 68});
  assert.equal(count(), 3);
  const latest = [...storage.values];
  stale.hide();
  assert.deepEqual([...storage.values], latest);
});

test("browser visits survive a full store through Back Up without advancing the kept copy", async () => {
  const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), save = authoredBaby({role: "other"});
  const storage = memoryStorage(), downloads = [];
  const open = (target = storage) => bound(stockHouse(first), target, {confirm: () => true, reload() {},
    download: file => downloads.push(file)});
  await open().importBaby(new File([save], readBabySave(save) + ".baby"));
  const firstVisit = open();
  firstVisit.feed({fullness: 66});
  const before = [...storage.values];
  fullStore(storage);
  const next = open();
  assert.equal(next.nodes["babyz-storage"].dataset.visits, "2");
  next.feed({fullness: 78});
  await next.nodes["babyz-back-up"].click();
  assert.equal(downloads.length, 1, next.status());
  assert.deepEqual([...storage.values], before);
  const fresh = memoryStorage();
  await restoreBabyzBackup({file: downloads[0], storage: fresh, houseFirst: first});
  const again = open(fresh);
  assert.equal(again.nodes["babyz-storage"].dataset.visits, "3");
  assert.equal(again.nodes["baby-care"].dataset.fullness, "78");
});

for (const layout of ["missing", "unrecognized"]) {
  test("browser growth survives reload and Restore with " + layout + " native stages", async () => {
    const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
    const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
    const save = layout === "missing" ? authoredBaby({role: "other"}) : fullBaby({role: "other", dependent: true,
      development: {stages: [11, 1, 0, 4], minutes: 6, days: 2}});
    const slots = savedBabyLayout(save)?.spotLists;
    assert.equal(slots === undefined, layout === "missing");
    assert.equal(readSavedCare(save, slots)?.development ?? null, null);
    const open = (target = storage, options) => fileManagerHouse(first, target, {
      download: file => downloads.push(file), ...options});
    const progress = page => {
      const {development, minutesOut, daysOut, age} = page.nodes["babyz-storage"].dataset;
      return [development, minutesOut, daysOut, age];
    };
    await open().importBaby(new File([save], readBabySave(save) + ".baby"));
    const page = open(), id = page.list.value;
    assert.notEqual(id, first);
    assert.deepEqual(progress(page), ["0,0,0,0", "0", "0", "12"]);
    page.develop({stages: [1, 1, 6, 4], minutes: 5, days: 2});
    page.age();
    page.feed({fullness: 73});
    page.take.click();
    assert.match(page.status(), /Back Up.*skills/i);
    const expected = ["1,1,6,4", "5", "2", "18"];
    const copy = new Uint8Array(await downloads[0].arrayBuffer());
    assert.deepEqual(copy, editCareFields(save, {fullness: 73}, slots, {age: 18, visits: 4}));
    const reloaded = open();
    assert.deepEqual(progress(reloaded), expected);
    reloaded.feed({fullness: 35});
    const chooser = reloaded.nodes["babyz-restore-file"];
    chooser.files = [downloads[0]];
    await chooser.change();
    assert.equal(reloaded.reloads, 1, reloaded.status());
    assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 73);
    assert.deepEqual(progress(open()), expected);
    const {file} = await exportBabyzBackup({storage}), fresh = memoryStorage();
    await restoreBabyzBackup({file, storage: fresh, houseFirst: first});
    assert.deepEqual(progress(open(fresh)), expected);
    const tomorrow = open(fresh, {now: () => 1_000_086_400, random: () => 396});
    assert.deepEqual(progress(tomorrow), ["1,1,6,4", "0", "2", "24"]);
    tomorrow.switch(first);
    const {files} = open(fresh);
    assert.match(files.read(files.list().find(member => member.id === id)).done, /Back Up.*skills/i);
  });
}

test("Restore after midnight dates a partial import by whether its age came from the file", async () => {
  const first = await sha256(authoredBaby()), midnight = Math.trunc(new Date(2002, 0, 2).getTime() / 1000);
  for (const nativeAge of [true, false]) {
    const storage = memoryStorage();
    let time = midnight - 60;
    const open = () => fileManagerHouse(first, storage, {now: () => time});
    const options = {role: "other", saved: time};
    const save = nativeAge ? fullBaby({...options, development: {stages: [11, 1, 0, 4], minutes: 6, days: 2}}) :
      authoredBaby(options);
    const file = new File([save], readBabySave(save) + ".baby");
    await open().importBaby(file);
    const page = open(), id = page.list.value;
    page.develop({stages: [1, 1, 6, 4], minutes: 5, days: 2});
    page.age();
    time = midnight + 60;
    const chooser = page.nodes["babyz-restore-file"];
    chooser.files = [file];
    await chooser.change();
    assert.equal(page.reloads, 1, page.status());
    assert.equal(JSON.parse(storage.getItem(babyzDevelopmentKey(id))).day, nativeAge ? 1 : 0);
    // A restored age replaces the visit's age. Browser-only growth still gets exactly one new day.
    for (let visit = 0; visit < 2; visit++) {
      const {development, minutesOut, daysOut, age} = open().nodes["babyz-storage"].dataset;
      assert.deepEqual([development, minutesOut, daysOut, age], ["1,1,6,4", nativeAge ? "5" : "0", "2", nativeAge ? "12" : "24"]);
    }
  }
});

test("the first visit keeps a save's minutes and only a different day of launch resets them", async () => {
  const start = {minutes: 4, days: 1, stages: [0, 0, 0, 1]};
  const next = {minutes: 5, days: 2, stages: [1, 1, 0, 4]};
  const save = illnessSave({development: start}), id = await sha256(save), storage = memoryStorage();
  const stamp = (year, month, day) => Math.trunc(new Date(year, month, day, 12).getTime() / 1000);
  const visit = (...date) => illnessPage(save, id, storage, {now: () => stamp(...date), random: () => 396});
  const values = page => {
    const {development, minutesOut, daysOut} = page.nodes["babyz-storage"].dataset;
    return [development, minutesOut, daysOut];
  };
  const first = visit(2001, 2, 1);
  assert.deepEqual(values(first), ["0,0,0,1", "4", "1"]);
  first.develop(next);
  const same = visit(2001, 2, 1);
  assert.deepEqual(values(same), ["1,1,0,4", "5", "2"]);
  // The shell compares just tm_yday, even when the year differs. The leap day then changes that value.
  assert.deepEqual(values(visit(2002, 2, 1)), ["1,1,0,4", "5", "2"]);
  assert.deepEqual(values(visit(2004, 2, 1)), ["1,1,0,4", "0", "2"]);
  same.develop({minutes: 9, days: 2, stages: [1, 1, 4, 4]});
  assert.match(same.status(), /Another tab/);
  assert.deepEqual(readSavedCare(readKeptBaby(storage, id).save, SPOT_LISTS).development, {...next, minutes: 0});
});

function withSpeech(page, talk = [[7, [3, 5]], [9, [3]], [10, [5]]]) {
  page.nodes["babyz-voice-words"] = {textContent: JSON.stringify({concepts: [{concept: 31, entries: [{talk, words: []}]}]})};
  return page;
}

const learned = [{id: 7, phonemes: [3, 5], strength: 60}, {id: 9, phonemes: [3], strength: 20}];
const scores = [[7, [3, 5], 60], [9, [3], 20]];
const words = [3, 17, 40, 2, 3, 5, 3, 25, 1, 3, 9, 4, 1, 9];
const afterLearning = [3, 17, 60, 2, 3, 5, 3, 20, 1, 3, 9, 4, 1, 9];
const speechStage = {minutes: 0, days: 0, stages: [0, 1, 0, 0]};
const speechSave = (wordMemory = words, options = {}) => illnessSave({portraits: 2, wordMemory,
  development: {...speechStage, stages: [0, 0, 0, 0]}, ...options});

function speechPage(save, id, storage, {length = words.length, voice = true, talk, ...options} = {}) {
  const page = roomPage("Nursery", save, id);
  Object.assign(page.nodes["babyz-storage"].dataset,
    {wordsAt: String(SPOT_LISTS - 25), spotLists: String(SPOT_LISTS + 4 * length)});
  return bound(voice ? withSpeech(page, talk) : page, storage, options);
}

test("word learning remaps whole phoneme sequences and downloads only the scores and earned stage", async () => {
  const save = speechSave(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const page = speechPage(save, id, storage, {download: file => downloads.push(file)});
  // The last saved token has a current id but different phonemes. Leave that slot untouched.
  assert.deepEqual(JSON.parse(page.nodes["babyz-storage"].dataset.wordStrengths), [[7, [3, 5], 40], [9, [3], 25]]);
  page.learn(learned);
  page.develop(speechStage);
  page.nodes["babyz-download-baby"].click();
  const copy = new Uint8Array(await downloads[0].arrayBuffer());
  assert.deepEqual(copy, speechSave(afterLearning, {visits: 10, development: speechStage}));
  assert.deepEqual(readKeptBaby(storage, id).save, copy);
  // A room with no dictionary still needs to recognize a changed save.
  assert.match(speechPage(save, id, storage, {voice: false}).status(), /is kept in this browser/);
  const later = speechPage(save, id, storage, {confirm: text => text.includes("word strengths"), reload() {}});
  later.learn([{...learned[0], strength: 80}]);
  const chooser = later.nodes["babyz-restore-file"];
  chooser.files = downloads;
  await chooser.change();
  const data = speechPage(save, id, storage).nodes["babyz-storage"].dataset;
  assert.deepEqual(JSON.parse(data.wordStrengths), scores);
  assert.equal(data.development, "0,1,0,0");
});

test("a word update must match a saved token and the page dictionary before either score changes", async () => {
  const save = speechSave(), id = await sha256(save), storage = memoryStorage();
  const page = speechPage(save, id, storage, {confirm: () => true, reload() {}});
  const before = readKeptBaby(storage, id).save;
  for (const change of [{id: 10, phonemes: [5]}, {id: 17}, {phonemes: [3]}, {phonemes: [5, 3]},
                        {strength: -1}, {strength: 101}, {strength: 1.5}]) {
    page.learn([learned[1], {...learned[0], ...change}]);
    assert.deepEqual(readKeptBaby(storage, id).save, before);
  }
  const chooser = page.nodes["babyz-restore-file"];
  for (const [index, value] of [[0, 1], [1, 16], [2, 101], [3, 1], [4, 4]]) {
    const copy = speechSave(words.with(index, value));
    chooser.files = [{name: readBabySaveParts(save).name + ".baby", size: copy.length, arrayBuffer: () => copy.buffer}];
    await chooser.change();
    assert.match(page.status(), /other edits|strength/);
    assert.deepEqual(readKeptBaby(storage, id).save, before);
  }
});

test("duplicate phonemes use the last matching dictionary id and only the first saved strength", async () => {
  const duplicates = [2, 17, 40, 2, 3, 5, 18, 65, 2, 3, 5];
  const save = speechSave(duplicates), id = await sha256(save), storage = memoryStorage();
  const talk = [[8, [3, 5]], [7, [3, 5]]];
  const page = speechPage(save, id, storage, {length: duplicates.length, talk});
  assert.deepEqual(JSON.parse(page.nodes["babyz-storage"].dataset.wordStrengths), [[7, [3, 5], 40]]);
  page.learn([learned[0]]);
  page.learn([{...learned[0], id: 8, strength: 80}]);
  assert.deepEqual(readKeptBaby(storage, id).save, speechSave(duplicates.with(2, 60), {visits: 10}));
});

test("malformed original word lists stay intact while the baby can still gain a stage", async () => {
  for (const [index, value] of [[0, 2], [0, -1], [1, -1], [2, 101], [3, 0], [3, -1], [5, 22], [5, -1]]) {
    const invalid = words.with(index, value), save = speechSave(invalid), id = await sha256(save);
    const storage = memoryStorage(), page = speechPage(save, id, storage);
    page.learn(learned);
    page.develop(speechStage);
    const data = page.nodes["babyz-storage"].dataset;
    assert.equal(data.wordStrengths, undefined);
    assert.equal(data.wordStrengthChanges, undefined);
    assert.deepEqual(readKeptBaby(storage, id).save, speechSave(invalid, {visits: 10, development: speechStage}));
  }
});

function withChecksums(bytes, end) {
  const view = new DataView(bytes.buffer);
  view.setUint16(0x31e, bytes.subarray(0x435, end).reduce((a, b) => a + b, 0), true);
  view.setUint16(0x31c, babySaveHeaderSum(bytes), true);
  return bytes;
}

async function stockWithSpots(sections = {}) {
  const first = await sha256(authoredBaby()), source = memoryStorage(), files = [];
  const options = {confirm: () => true, download: file => files.push(file)};
  const home = exportHouse(first, source, options);
  home.appearance.value = "AB";
  home.add(BABY_NAMES.source);
  const birth = exportHouse(first, source, options);
  const node = birth.nodes["babyz-adoption-cache"], cache = JSON.parse(node.textContent);
  // An ordinary paint before the spots shifts every index. The zero ends the search.
  const sizes = range(2, 17).map(n => -n);
  const rows = [12, ...sizes, 0, -23].map(d => cache.rows.push("0 " + d + " 0 0 1 110 -1 0 -1 0 -1") - 1);
  cache.master["paint ballz"] = [cache.runs.push(rows) - 1];
  for (const [name, lines] of Object.entries(sections)) {
    const run = lines.map(line => cache.rows.push(line) - 1);
    cache.master[name] = [cache.runs.push(run) - 1];
  }
  node.textContent = JSON.stringify(cache);
  birth.exportBaby.click();
  assert.equal(files.length, 1, birth.status());
  return {first, cache, files, options, sizes, rows};
}

test("matching recolored appearances add only the two spot lists and checksums to the download", async () => {
  const {first, cache, files, options, sizes} = await stockWithSpots({
    "little one": ["AB.lnz"], "thin/fat": ["5 -6 12"],
    "add ball": ["1 2 3 4 70 80 0 0 0 -1 6 0 0 -1 -1"],
    linez: ["0 1 0 40 50 60 100 100 1 0"],
    "eyelash info": ["4 6 -1", "15", "50", "18", "0 -1", "1 -1"],
  });
  const bytes = new Uint8Array(await files[0].arrayBuffer()), layout = savedBabyLayout(bytes);
  const stock = adoptionLinez(cache, "AB", layout.variationSeed);
  const text = new TextDecoder().decode(stock.record.subarray(0, stock.record.indexOf(0)));
  const marker = stock.record.slice(text.length, text.length + 5);
  const seedAt = layout.wardrobeAt[0] - 4, start = seedAt - 2 * (text.length + marker.length);
  function pair(left, right = left) {
    const body = Uint8Array.from(Buffer.concat([bytes.subarray(0, start), Buffer.from(left), marker,
      Buffer.from(right), marker, bytes.subarray(seedAt)]));
    return withChecksums(body, readBabySaveParts(bytes).bodyEnd + body.length - bytes.length);
  }
  assert.deepEqual(pair(text), bytes);
  const colors = text.replace("[256 Eyelid Color]\n244", "[256 Eyelid Color]\n23")
    .replace("1 2 3 4 70 80", "1 2 3 4 65 66").replace("0 1 0 40 50 60", "0 1 0 101 102 103")
    .replace("[Ballz Info]\n40 -1", "[Ballz Info]\n120 -1").replace("\n50\n18\n", "\n50\n9\n");
  const source = pair(colors), spots = "1" + hidden.slice(1);
  const {materials, wardrobeAt} = savedBabyLayout(source);
  assert.deepEqual([materials.lid, materials.eyelashes.color, materials.lines[0].fill, materials.balls[0][0],
    materials.added[0][4]], [23, 9, 101, 120, 65]);
  assert.notEqual(wardrobeAt[0], layout.wardrobeAt[0]);
  const transfer = save => transferNewSpots(save, stock, spots, HOUSE_SAVE_BYTES);
  const different = pair(colors, text);
  assert.deepEqual(savedBabyLayout(different).materials, {form: "AB"});
  assert.equal(transfer(different), null);
  for (const offset of [0x484, wardrobeAt[0] - 4]) {
    const bad = source.slice();
    bad[offset] ^= 1;
    assert.equal(transfer(withChecksums(bad, readBabySaveParts(source).bodyEnd)), null);
  }
  for (const [from, to] of [
    ["AB.lnz", "AG.lnz"], ["[Num Ballz]\n6", "[Num Ballz]\n5"], ["5 -6 12", "5 -7 12"],
    ["1 2 3 4 65", "1 2 5 4 65"], ["0 1 0 101", "1 0 0 101"], ["103 100 100", "103 90 100"],
    ["120 -1", "120 1"], ["120 -1", "256 -1"], ["101 102", "101 102 103"], ["\n50\n9\n", "\n49\n9\n"],
    ["[Paint Ballz]\n0 12", "[Paint Ballz]\n0 -12"], ["1 110 -1", "1 111 -1"], ["0 -2 0", "0 -3 0"],
  ]) {
    assert.ok(colors.includes(from), from);
    assert.equal(transfer(pair(colors.replace(from, to))), null, from);
  }

  const storage = memoryStorage(), open = () => fileManagerHouse(first, storage, {adoptionCache: cache, ...options});
  await open().importBaby(new File([source], files[0].name));
  const page = open(), stored = () => readKeptBaby(storage, page.list.value).save;
  page.feed({chickenPox: 12});
  page.illness({sick: false, spots});
  const before = stored(), at = savedBabyLayout(before).spotLists;
  page.take.click();
  const copy = new Uint8Array(await files[1].arrayBuffer());
  const lists = Buffer.alloc(144);
  [17, -sizes[0], ...sizes.slice(1), 17, ...range(1, 17)].forEach((n, i) => lists.writeInt32LE(n, 4 * i));
  const expected = Uint8Array.from(Buffer.concat([before.subarray(0, at), lists, before.subarray(at + 8)]));
  const end = readBabySaveParts(before).bodyEnd + 136;
  assert.deepEqual(copy, withChecksums(expected, end), page.status());
  assert.deepEqual(stored(), before);

  // Even an allowed color difference against stock cannot alter this baby's appearance during Restore.
  const chooser = page.nodes["babyz-restore-file"], changed = copy.slice();
  const digit = start + colors.indexOf("101 102") + 2;
  for (const i of [digit, digit + colors.length + marker.length]) changed[i] ^= 1;
  page.illness({sick: true, spots: hidden});
  chooser.files = [new File([withChecksums(changed, end)], files[1].name)];
  await chooser.change();
  assert.equal(page.reloads, 0);
  chooser.files = [files[1]];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.equal(open().nodes["baby-energy"].dataset.spots, spots);
});

test("a dependent keeps its own body and both portraits when the primary learns toys and gets spots", async () => {
  const {first, cache, files, options} = await stockWithSpots();
  const primary = new Uint8Array(await files[0].arrayBuffer());
  const child = fullBaby({ancestry: true, role: "other"});
  const end = readBabySaveParts(primary).bodyEnd, childEnd = readBabySaveParts(child).bodyEnd;
  // The dependent flag precedes 13 bytes and three empty lists in a new adoption.
  const flag = end - 26, portrait = primary.slice(end + 9);
  portrait[portrait.length - 1] ^= 1;
  const bodyEnd = end + childEnd - 0x435;
  const paired = withChecksums(Uint8Array.from(Buffer.concat([
    primary.subarray(0, flag), Uint8Array.of(1), child.subarray(0x435, childEnd),
    primary.subarray(flag + 1), portrait,
  ])), bodyEnd);
  assert.ok(savedBabyLayout(paired));
  const storage = memoryStorage(), open = () => fileManagerHouse(first, storage, {adoptionCache: cache, ...options});
  await open().importBaby(new File([paired], files[0].name));
  const page = open(), spots = "1" + hidden.slice(1);
  page.feed({chickenPox: 12});
  page.illness({sick: false, spots});
  createBabyState(page.doc).rememberToy(-19);
  page.take.click();
  const copy = new Uint8Array(await files[1].arrayBuffer()), after = readBabySaveParts(copy).bodyEnd;
  assert.equal(after, bodyEnd + 136 + 38, page.status());
  assert.deepEqual(copy.slice(flag + after - bodyEnd), paired.slice(flag));
  assert.deepEqual(savedToyMatrix(copy).toys, [-19]);
  assert.equal(readSavedCare(copy, savedBabyLayout(copy).spotLists).illness.spots, spots);

  const chooser = page.nodes["babyz-restore-file"];
  page.illness({sick: false, spots: hidden});
  createBabyState(page.doc).rememberToy(22);
  const tampered = copy.slice();
  tampered[flag + after - bodyEnd + 1 + CARE_OFFSETS.brains - 0x435] ^= 1;
  chooser.files = [new File([withChecksums(tampered, after)], files[1].name)];
  await chooser.change();
  assert.equal(page.reloads, 0);
  chooser.files = [files[1]];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  const next = open();
  assert.equal(next.nodes["baby-energy"].dataset.spots, spots);
  assert.deepEqual([...next.nodes["babyz-storage"].familiarToys], [-19]);
});

test("a stock import carries new chicken pox spots through Download, File Manager and Restore", async () => {
  const {first, cache, files, options, sizes, rows} = await stockWithSpots();

  const storage = memoryStorage();
  const open = (target = storage, extra) => fileManagerHouse(first, target, {adoptionCache: cache, ...options, ...extra});
  await open().importBaby(files[0]);
  const page = open(), id = page.list.value, spots = "10" + "0".repeat(14) + "1";
  page.feed({chickenPox: 12});
  page.illness({sick: false, spots});
  const stored = () => readKeptBaby(storage, id).save;
  const before = stored(), at = savedBabyLayout(before).spotLists;
  assert.deepEqual(before.slice(at, at + 8), new Uint8Array(8));
  page.take.click();
  const copy = async file => new Uint8Array(await file.arrayBuffer());
  const expanded = await copy(files[1]);
  assert.equal(expanded.length, before.length + 136, page.status());
  assert.doesNotMatch(page.status(), /cannot store.*spots/);
  assert.deepEqual(stored(), before);
  const view = new DataView(expanded.buffer);
  const expected = [17, ...sizes.map((n, i) => spots[i] === "1" ? -n : n), 17, ...range(1, 17)];
  assert.deepEqual(expected.map((_, i) => view.getInt32(at + i * 4, true)), expected);
  assert.deepEqual(expanded.slice(at + 144), before.slice(at + 8));
  assert.equal(readSavedCare(expanded, at).illness.spots, spots);

  function changedCopy(save, offset, value) {
    const bytes = save.slice(), end = readBabySaveParts(save).bodyEnd;
    bytes[at + offset] = value;
    return withChecksums(bytes, end);
  }
  const stock = adoptionLinez(cache, "AB", savedBabyCode(before).seed);
  assert.ok(!transferNewSpots(before, stock, spots, expanded.length - 1));
  assert.ok(!transferNewSpots(expanded, stock, spots, HOUSE_SAVE_BYTES));
  assert.ok(!transferNewSpots(changedCopy(before, 12, 2), stock, spots, HOUSE_SAVE_BYTES));
  const allHidden = transferNewSpots(before, stock, hidden, expanded.length);
  assert.equal(readSavedCare(allHidden, at).illness.spots, hidden);

  page.learn(learned);
  createBabyState(page.doc).rememberToy(-19);
  page.switch(first);
  const other = open();
  const {file} = other.files.read(other.files.list().find(row => row.id === id));
  const target = memoryStorage();
  await open(target).importBaby(file);
  const next = open(target);
  assert.equal(next.nodes["baby-energy"].dataset.spots, spots);
  assert.deepEqual(JSON.parse(next.nodes["babyz-storage"].dataset.wordStrengths), [...scores, [10, [5], 20]]);
  assert.equal(createBabyState(next.doc).spriteAssociations.get(-19), 0);

  other.switch(id);
  const current = open(), chooser = current.nodes["babyz-restore-file"];
  current.illness({sick: true, spots: hidden});
  const unchanged = new Map(storage.values);
  // Keep the lists plausible and the checksums valid while changing a size or an index.
  for (const [offset, value] of [[4, 3], [76, 0]]) {
    const bytes = changedCopy(expanded, offset, value);
    chooser.files = [new File([bytes], files[1].name)];
    await chooser.change();
    assert.equal(current.reloads, 0, current.status());
    assert.deepEqual(storage.values, unchanged);
  }
  const write = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === babyzBabyKey(id)) throw new Error("Storage full");
    write(key, value);
  };
  chooser.files = [files[1]];
  await chooser.change();
  assert.match(current.status(), /Storage full/);
  assert.equal(current.reloads, 0);
  assert.deepEqual(storage.values, unchanged);
  storage.setItem = write;
  chooser.files = [file];
  await chooser.change();
  assert.equal(current.reloads, 1, current.status());
  assert.equal(open().nodes["baby-energy"].dataset.spots, spots);
  assert.deepEqual(stored().slice(at, at + 8), new Uint8Array(8));

  // A zero prefix requested a draw, and even a nonzero prefix can differ from the saved seed.
  for (const prefix of [0, 41]) {
    const bytes = await copy(files[0]);
    bytes.fill(0, 0x330, 0x430);
    bytes.set(new TextEncoder().encode(prefix + "-bbaa-aaaq-gbd"), 0x330);
    new DataView(bytes.buffer).setUint16(0x31c, babySaveHeaderSum(bytes), true);
    assert.equal(savedBabyCode(bytes).seed, prefix);
    const fresh = memoryStorage();
    await open(fresh).importBaby(new File([bytes], files[0].name));
    const live = open(fresh);
    live.feed({chickenPox: 12});
    live.illness({sick: false, spots});
    live.take.click();
    const result = files.at(-1);
    assert.equal(readSavedCare(await copy(result), at).illness.spots, spots, live.status());
    live.illness({sick: true, spots: hidden});
    const restore = live.nodes["babyz-restore-file"];
    restore.files = [result];
    await restore.change();
    assert.equal(live.reloads, 1, live.status());
    assert.equal(open(fresh).nodes["baby-energy"].dataset.spots, spots);
  }

  // A different stock cache with the same number and sizes of spots cannot authorize an insertion.
  const different = structuredClone(cache);
  different.rows[rows[0]] = different.rows[rows[0]].replace("110", "111");
  const unsupported = open(storage, {adoptionCache: different});
  unsupported.take.click();
  assert.match(unsupported.status(), /cannot store.*spots/);
  const original = await copy(files.at(-1));
  assert.equal(readSavedCare(original, savedBabyLayout(original).spotLists).illness.spots, null);
});

test("an imported solo baby takes new toy memories and first words through Download, File Manager and Restore", async () => {
  const first = await sha256(authoredBaby()), source = memoryStorage(), files = [];
  const adopt = () => exportHouse(first, source, {random: () => 4, confirm: () => true, download: file => files.push(file)});
  const home = adopt();
  home.appearance.value = "AB";
  home.add(BABY_NAMES.source);
  const before = adopt();
  createBabyState(before.doc).rememberToy(22);
  before.exportBaby.click();
  assert.equal(files.length, 1, before.status());

  const storage = memoryStorage();
  const open = (options = {}) => fileManagerHouse(first, storage, {download: file => files.push(file), ...options});
  await open().importBaby(files[0]);
  const page = open(), id = page.list.value;
  const read = page => page.files.read(page.files.list().find(member => member.id === id)).file;
  const copy = async file => new Uint8Array(await file.arrayBuffer());
  const state = createBabyState(page.doc);
  state.rememberToy(-19);
  const toys = await read(page);
  assert.deepEqual(savedToyMatrix(await copy(toys)).toys, [22, -19]);
  page.learn(learned);
  page.nodes["babyz-download-baby"].click();
  assert.equal(files.length, 2, page.status());
  const expanded = await copy(files[1]);
  assert.ok(expanded.length > toys.size);
  assert.deepEqual(savedToyMatrix(expanded).toys, [22, -19]);
  assert.deepEqual(savedToyMatrix(readKeptBaby(storage, id).save).toys, [22]);
  page.switch(first);
  const other = open();
  assert.deepEqual(await copy(read(other)), expanded);
  other.switch(id);

  async function restore(file) {
    const current = open();
    const chooser = current.nodes["babyz-restore-file"];
    chooser.files = [file];
    await chooser.change();
    return current;
  }
  const key = babyzFamiliarKey(id);
  createBabyState(open().doc).rememberToy(300);
  const prior = storage.getItem(key);
  const write = storage.setItem;
  storage.setItem = (k, value) => {
    if (k === babyzBabyKey(id)) throw new Error("storage full");
    write(k, value);
  };
  assert.equal((await restore(files[1])).reloads, 0);
  assert.equal(storage.getItem(key), prior);
  storage.setItem = write;
  for (const file of [toys, files[1]]) {
    const restored = await restore(file);
    assert.equal(restored.reloads, 1, restored.status());
    assert.deepEqual(JSON.parse(storage.getItem(key)), [-19]);
    const again = open();
    const known = createBabyState(again.doc).spriteAssociations;
    assert.equal(known.get(22), 0);
    assert.equal(known.get(-19), 0);
    assert.equal(known.has(300), false);
    assert.deepEqual(savedToyMatrix(readKeptBaby(storage, id).save).toys, [22]);
  }
  const fresh = memoryStorage();
  await fileManagerHouse(first, fresh).importBaby(files[1]);
  const next = fileManagerHouse(first, fresh);
  assert.equal(createBabyState(next.doc).spriteAssociations.get(-19), 0);
  assert.deepEqual(JSON.parse(next.nodes["babyz-storage"].dataset.wordStrengths), [...scores, [10, [5], 20]]);
});

const toyDictionary = {concepts: [
  {concept: 88, entries: [{talk: [[9, [3]], [7, [3, 5]]], words: [[0, "ball"]]},
                          {talk: [[10, [5]]], words: [[1, "ball"]]}]},
  {concept: 89, entries: [{talk: [[11, [4]]], words: [[2, "bear"]]}]},
]};
// One recognized sound, a duplicate with another score, then a sound outside the dictionary.
const partialWords = [3, 17, 40, 2, 3, 5, 18, 65, 2, 3, 5, 12, 4, 1, 9];

for (const list of ["an empty", "a partial"]) {
  test("a prepared house can download and restore practice from a baby with " + list + " vocabulary", async () => {
    const partial = list === "a partial", files = [];
    const save = fullBaby({wordMemory: partial ? partialWords : [0], dependent: true, ancestry: true});
    const id = await sha256(save), {wordsAt, spotLists} = savedBabyLayout(save);
    const storage = memoryStorage([["petz-port.language", "en"], ["oddballz.sound-output", "{}"]]);
    let reloads = 0;
    function open() {
      const page = roomPage("Nursery", save, id);
      Object.assign(page.nodes["babyz-storage"].dataset, {wordsAt: String(wordsAt), spotLists: String(spotLists)});
      page.nodes["babyz-voice-words"] = {textContent: JSON.stringify(toyDictionary)};
      page.nodes["baby-voice"] = {dataset: {babble: "103"}};
      return bound(page, storage, {download: file => files.push(file), confirm: () => true, reload() { reloads++; }});
    }
    const ball = page => createBabyState(page.doc, () => 0).voice.words.heard.get(0);
    const page = open();
    page.nodes["babyz-storage"].learnObjectWord?.(88);
    page.learn(practiceWord(ball(page), 2));
    page.nodes["babyz-download-baby"].click();
    const copy = new Uint8Array(await files[0].arrayBuffer()), kept = readKeptBaby(storage, id).save;
    const words = partial ? [...partialWords.with(0, 5).with(2, 35), 9, 20, 1, 3, 10, 0, 1, 5] :
      [4, 9, 20, 1, 3, 7, 0, 2, 3, 5, 10, 0, 1, 5, 11, 0, 1, 4];
    assert.deepEqual(words.map((_, i) => new DataView(copy.buffer).getInt32(wordsAt + i * 4, true)), words);
    assert.equal(kept.length, save.length);
    assert.deepEqual(copy.slice(wordsAt + words.length * 4), kept.slice(spotLists - 25));
    page.learn([{id: 9, phonemes: [3], strength: 80}]);
    // The expanded copy restores strength 20. A fixed-size copy from an older
    // page carries no new words, so that practice must stay in the browser.
    let current = page;
    for (const file of [files[0], new File([kept], files[0].name)]) {
      const chooser = current.nodes["babyz-restore-file"];
      chooser.files = [file];
      const before = reloads;
      await chooser.change();
      assert.equal(reloads, before + 1, current.status());
      current = open();
      assert.deepEqual(ball(current).alternatives.map(word => word.strength), [20, partial ? 35 : 0, 0]);
      assert.equal(readKeptBaby(storage, id).save.length, save.length);
    }
    assert.equal(storage.getItem("petz-port.language"), "en");
    assert.equal(storage.getItem("oddballz.sound-output"), "{}");
  });
}

test("a prepared house refuses an incomplete dictionary and unrelated edits around new words", async () => {
  const save = fullBaby({wordMemory: [0]}), id = await sha256(save), storage = memoryStorage();
  const page = withSpeech(roomPage("Nursery", save, id)), {wordsAt, spotLists} = savedBabyLayout(save);
  Object.assign(page.nodes["babyz-storage"].dataset, {wordsAt: String(wordsAt), spotLists: String(spotLists)});
  bound(page, storage, {confirm: () => true, reload: () => assert.fail("unexpected restore")});
  const before = new Map(storage.values), chooser = page.nodes["babyz-restore-file"];
  const wordMemory = [3, 7, 60, 2, 3, 5, 9, 20, 1, 3, 10, 20, 1, 5];
  for (const other of [fullBaby({wordMemory: [1, 7, 60, 2, 3, 5]}), fullBaby({wordMemory, initialFatness: 10})]) {
    chooser.files = [new File([other], readBabySave(save) + ".baby")];
    await chooser.change();
    assert.match(page.status(), /word list|other edits/);
    assert.deepEqual(storage.values, before);
  }
});

test("a prepared house keeps new words in the browser when only the individual offsets are known", async () => {
  const save = speechSave([0]), id = await sha256(save), storage = memoryStorage(), files = [];
  const page = speechPage(save, id, storage, {length: 1, download: file => files.push(file)});
  assert.equal(savedBabyLayout(save), null);
  page.learn(learned);
  page.nodes["babyz-download-baby"].click();
  assert.match(page.status(), /Back Up to keep new word practice/);
  assert.equal(files[0].size, save.length);
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [new File([speechSave(afterLearning)], files[0].name)];
  await chooser.change();
  assert.match(page.status(), /file size/);
  assert.deepEqual(JSON.parse(speechPage(save, id, storage, {length: 1}).nodes["babyz-storage"].dataset.wordStrengthChanges), scores);
});

test("restoring one import retries browser-only practice and clothes before reloading", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = () => fileManagerHouse(first, storage, {dictionary: toyDictionary, download: file => files.push(file)});
  const bytes = authoredBaby({role: "other"});
  await open().importBaby(new File([bytes], readBabySave(bytes) + ".baby"));
  const page = open(), id = page.list.value, chooser = page.nodes["babyz-restore-file"];
  page.take.click();
  page.nodes["baby-voice"] = {dataset: {babble: "103"}};
  const phrase = createBabyState(page.doc, () => 0).voice.words.heard.get(0);
  const write = fullStore(storage);
  page.learn(practiceWord(phrase, 1));
  page.clothes({worn: ["Hat"]});
  page.feed({fullness: 70});
  const before = babyzEntries(storage);
  storage.setItem = (key, value) => {
    if (key === babyzClothesKey(id)) throw new Error("Storage full");
    write(key, value);
  };
  chooser.files = [files[0]];
  await chooser.change();
  assert.match(page.status(), /Storage full/);
  assert.equal(page.reloads, 0);
  assert.deepEqual(babyzEntries(storage), before);
  storage.setItem = write;
  chooser.files = [files[0]];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.deepEqual(readKeptBaby(storage, id).save, new Uint8Array(await files[0].arrayBuffer()));
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), {worn: ["Hat"]});
  const next = open();
  next.nodes["baby-voice"] = {dataset: {babble: "103"}};
  assert.equal(createBabyState(next.doc, () => 0).voice.words.heard.get(0).alternatives[0].strength, 20);
});

for (const list of ["unlocated", "unreadable"]) {
  test("imported word practice survives an " + list + " word list without changing the file", async () => {
    const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
    const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
    const open = (target = storage, options) => fileManagerHouse(first, target, {
      dictionary: toyDictionary, download: file => files.push(file), ...options});
    const bytes = list === "unlocated" ? authoredBaby({role: "other"}) :
      fullBaby({role: "other", wordMemory: [1, 9, 101, 1, 3]});
    assert.equal(Boolean(savedBabyLayout(bytes)), list === "unreadable");
    await open().importBaby(new File([bytes], readBabySave(bytes) + ".baby"));
    const page = open(), id = page.list.value;
    const phrase = visit => {
      visit.nodes["baby-voice"] = {dataset: {babble: "103"}};
      return createBabyState(visit.doc, () => 0).voice.words.heard.get(0);
    };
    page.develop(speechStage);
    const before = readKeptBaby(storage, id).save;
    page.learn(practiceWord(phrase(page), 1));
    page.learn([{id: 9, phonemes: [5], strength: 100}]);
    assert.equal(phrase(open()).alternatives[0].strength, 20);
    page.take.click();
    assert.match(page.status(), /Back Up.*word/i);
    assert.deepEqual(new Uint8Array(await files[0].arrayBuffer()), before);
    const later = open(), chooser = later.nodes["babyz-restore-file"];
    later.learn(practiceWord(phrase(later), 1));
    chooser.files = [files[0]];
    await chooser.change();
    assert.equal(later.reloads, 1, later.status());
    assert.equal(phrase(open()).alternatives[0].strength, 40);
    open().switch(first);
    const {files: manager} = open();
    assert.match(manager.read(manager.list().find(member => member.id === id)).done, /Back Up.*word/i);
    const guest = roomPage("Nursery");
    guest.nodes["babyz-voice-words"] = {textContent: JSON.stringify(toyDictionary)};
    const host = open(storage, {bindPlaymates(doc, {bind}) { return bind(guest.doc, id); }});
    assert.equal(phrase(host).alternatives[0].strength, 0);
    guest.learn(practiceWord(phrase(guest), 1));
    const {file} = await exportBabyzBackup({storage}), restored = memoryStorage();
    await restoreBabyzBackup({file, storage: restored, houseFirst: first});
    open(restored).switch(id);
    assert.equal(phrase(open(restored)).alternatives[0].strength, 50);
  });
}

test("a toy goal adds only that object's missing words to partial memory across visits, backups and downloads", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), files = [];
  const open = (store = storage) => fileManagerHouse(first, store, {dictionary: toyDictionary, download: f => files.push(f)});
  const bytes = fullBaby({role: "other", wordMemory: partialWords, dependent: true, ancestry: true});
  await open().importBaby(new File([bytes], readBabySave(bytes) + ".baby"));
  const page = open(), id = page.list.value;
  const memory = page => {
    page.nodes["baby-voice"] = {dataset: {babble: "103"}};
    return createBabyState(page.doc, () => 0).voice.words;
  };
  const spoken = memory(page), phrase = spoken.heard.get(0);
  const goals = createGoalManager({asleep: () => false, objectWord: spoken.objectWord});
  const ball = {dataset: {toyKind: "star-ball"}};
  goals.addGoal({id: 16, priority: 0, sprite: ball});
  assert.equal(topicWord(spoken, 88), null);
  goals.addGoal({id: 16, priority: 75, sprite: {toy: ball}});
  assert.deepEqual(phrase.alternatives.map(w => [w.id, w.strength]), [[9, 0], [7, 40], [10, 0]]);
  assert.equal(spoken.heard.get(1).alternatives, phrase.alternatives);
  assert.equal(topicWord(spoken, 88).id, 7);
  assert.equal(topicWord(spoken, 89, 0), null);
  page.learn(practiceWord(phrase, 2));
  goals.addGoal({id: 23, priority: 98, sprite: ball});
  const {file} = await exportBabyzBackup({storage});
  const restored = memoryStorage();
  await restoreBabyzBackup({file, storage: restored});
  const expected = [[9, 20], [7, 35], [10, 0]];
  for (const store of [restored, storage]) {
    const next = memory(open(store));
    assert.deepEqual(next.heard.get(0).alternatives.map(w => [w.id, w.strength]), expected);
    assert.equal(topicWord(next, 89, 0), null);
  }
  const next = open();
  next.feed({fullness: 82}); // Record this visit before comparing the bytes after the list.
  const stored = readKeptBaby(storage, id).save;
  assert.equal(stored.length, bytes.length);
  next.nodes["babyz-download-baby"].click();
  const copy = async file => new Uint8Array(await file.arrayBuffer());
  const expanded = await copy(files[0]), {wordsAt: at, spotLists} = savedBabyLayout(stored);
  const list = [...partialWords.with(0, 5).with(2, 35), 9, 20, 1, 3, 10, 0, 1, 5];
  assert.deepEqual(list.map((_, i) => new DataView(expanded.buffer).getInt32(at + 4 * i, true)), list);
  assert.deepEqual(expanded.slice(at + 4 * list.length), stored.slice(spotLists - 25));
  next.switch(first);
  const other = open();
  assert.deepEqual(await copy(other.files.read(other.files.list().find(row => row.id === id)).file), expanded);
  other.switch(id);
  const later = open();
  later.learn(practiceWord(memory(later).heard.get(0), 2));
  const chooser = later.nodes["babyz-restore-file"];
  chooser.files = files;
  await chooser.change();
  assert.equal(later.reloads, 1, later.status());
  const fresh = memoryStorage();
  await open(fresh).importBaby(files[0]);
  for (const store of [storage, fresh]) {
    assert.deepEqual(memory(open(store)).heard.get(0).alternatives.map(w => [w.id, w.strength]), expected);
  }
});

test("an earlier word list also replaces a new toy word that did not fit in storage", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => fileManagerHouse(first, storage, {dictionary: toyDictionary});
  const bytes = fullBaby({role: "other", wordMemory: partialWords});
  const original = new File([bytes], readBabySave(bytes) + ".baby");
  await open().importBaby(original);
  const page = open(), chooser = page.nodes["babyz-restore-file"];
  page.nodes["baby-voice"] = {dataset: {babble: "103"}};
  const spoken = createBabyState(page.doc, () => 0).voice.words;
  const write = fullStore(storage);
  assert.equal(spoken.objectWord(88), true);
  page.learn(practiceWord(spoken.heard.get(0), 2));
  storage.setItem = write;
  chooser.files = [original];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  assert.deepEqual(JSON.parse(open().nodes["babyz-storage"].dataset.wordStrengths), [[7, [3, 5], 40]]);
});

test("restoring partial memory protects unknown and duplicate scores, existing words and whole object batches", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const open = () => fileManagerHouse(first, storage, {dictionary: toyDictionary});
  const source = (wordMemory, initialFatness) => fullBaby({role: "other", wordMemory, initialFatness});
  const original = source(partialWords), name = readBabySave(original) + ".baby";
  await open().importBaby(new File([original], name));
  const page = open(), before = new Map(storage.values), chooser = page.nodes["babyz-restore-file"];
  const full = [...partialWords.with(0, 5), 9, 20, 1, 3, 10, 0, 1, 5];
  for (const [list, weight] of [[partialWords.with(12, 6)], [partialWords.with(7, 50)], [full.with(1, 7)],
    [full.with(12, 6)], [full.with(7, 50)], [full.with(15, 7)], [full.with(18, 5)], [full.with(20, 101)],
    [full.slice(0, -4).with(0, 4)], [full, 10]]) {
    chooser.files = [new File([source(list, weight)], name)];
    await chooser.change();
    assert.equal(page.reloads, 0, page.status());
    assert.match(page.status(), /other edits|word list|strength/);
    assert.deepEqual(storage.values, before);
  }
  chooser.files = [new File([source(full)], name)];
  await chooser.change();
  assert.equal(page.reloads, 1, page.status());
  const earlier = open(), restore = earlier.nodes["babyz-restore-file"];
  restore.files = [new File([source(partialWords.with(2, 50))], name)];
  await restore.change();
  assert.equal(earlier.reloads, 1, earlier.status());
  assert.deepEqual(JSON.parse(open().nodes["babyz-storage"].dataset.wordStrengths), [[7, [3, 5], 50]]);
});

test("a house download fills an empty word list with learned and untouched words for just this baby", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [];
  const open = () => fileManagerHouse(first, storage, {download: file => downloads.push(file)});
  const bytes = fullBaby({role: "source", dependent: true, ancestry: true, wordMemory: [0]});
  const home = open();
  const add = await home.files.add(new File([bytes], readBabySave(bytes) + ".baby"));
  const row = page => page.files.list().find(item => item.id === add.id);
  const read = async page => new Uint8Array(await page.files.read(row(page)).file.arrayBuffer());
  assert.deepEqual(await read(home), bytes);
  home.files.play(row(home));
  const page = open();
  page.learn(learned);
  page.feed({fullness: 82});
  createBabyState(page.doc).rememberToy(-19);
  page.nodes["babyz-download-baby"].click();
  assert.match(page.status(), /original toy memories/);
  const copy = new Uint8Array(await downloads[0].arrayBuffer());
  const stored = readKeptBaby(storage, add.id).save;
  // The third pronunciation has never been practised. Its default must survive, since a
  // nonempty native list stops the game from filling the remaining dictionary.
  const expanded = [3, 7, 60, 2, 3, 5, 9, 20, 1, 3, 10, 20, 1, 5];
  assert.equal(copy.length - stored.length, (expanded.length - 1) * 4);
  const at = savedBabyLayout(stored).wordsAt;
  const view = new DataView(copy.buffer);
  assert.deepEqual(expanded.map((_, i) => view.getInt32(at + i * 4, true)), expanded);
  assert.deepEqual(copy.slice(at + 4 * expanded.length), stored.slice(at + 4));
  assert.equal(readCareFields(copy).fullness, 82);
  assert.deepEqual(await read(page), copy);
  page.switch(first);
  assert.deepEqual(await read(open()), copy);

  const target = memoryStorage(), start = fileManagerHouse(first, target);
  const fresh = await start.files.add(downloads[0]);
  start.files.play(start.files.list().find(item => item.id === fresh.id));
  const data = fileManagerHouse(first, target).nodes["babyz-storage"].dataset;
  assert.deepEqual(JSON.parse(data.wordStrengths), [...scores, [10, [5], 20]]);
  const switcher = open();
  switcher.files.play(row(switcher));
  const newer = open();
  newer.learn([{...learned[0], strength: 80}]);
  newer.feed({fullness: 98});
  const chooser = newer.nodes["babyz-restore-file"];
  chooser.files = downloads;
  await chooser.change();
  assert.equal(newer.reloads, 1, newer.status());
  const restored = open();
  assert.equal(restored.nodes["baby-care"].dataset.fullness, "82");
  assert.equal(JSON.parse(restored.nodes["babyz-storage"].dataset.wordStrengthChanges)[0][2], 60);
});

test("a longer download must match the complete dictionary and every other protected record", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const source = wordMemory => fullBaby({role: "other", wordMemory});
  const original = source([0]), name = readBabySave(original) + ".baby";
  const firstPage = fileManagerHouse(first, storage);
  await firstPage.importBaby(new File([original], name));
  const page = fileManagerHouse(first, storage);
  page.learn(learned);
  const valid = [3, 7, 60, 2, 3, 5, 9, 20, 1, 3, 10, 20, 1, 5];
  const before = new Map(storage.values), chooser = page.nodes["babyz-restore-file"];
  for (const words of [[1, 7, 60, 2, 3, 5], valid.with(1, 8), valid.with(4, 5), valid.with(2, 101)]) {
    chooser.files = [new File([source(words)], name)];
    await chooser.change();
    assert.match(page.status(), /word list/);
    assert.deepEqual(storage.values, before);
  }
  const changed = fullBaby({role: "other", wordMemory: valid, initialFatness: 10});
  chooser.files = [new File([changed], name)];
  await chooser.change();
  assert.match(page.status(), /other edits/);
  assert.equal(page.reloads, 0);
  assert.deepEqual(storage.values, before);
});

test("a code adoption or empty native list keeps word changes in this baby's browser backup", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const save = speechSave([0]), id = await sha256(save), other = await sha256(authoredBaby({role: "other"}));
  for (const adopted of [false, true]) {
    const storage = memoryStorage(), restored = memoryStorage();
    const load = store => adopted ? bound(withSpeech(adoptionPage(id)), store) : speechPage(save, id, store, {length: 1});
    const page = load(storage), stale = load(storage);
    page.learn(learned);
    stale.learn([{...learned[0], strength: 80}]);
    assert.match(stale.status(), /Another tab/);
    assert.equal(bound(withSpeech(adoptionPage(other)), storage).nodes["babyz-storage"].dataset.wordStrengthChanges, undefined);
    page.develop(speechStage);
    const {file} = await exportBabyzBackup({storage});
    await restoreBabyzBackup({file, storage: restored});
    const data = load(restored).nodes["babyz-storage"].dataset;
    assert.equal(data.wordStrengths, undefined);
    assert.deepEqual(JSON.parse(data.wordStrengthChanges), scores);
    assert.equal(data.development, "0,1,0,0");
    if (!adopted) assert.deepEqual(readKeptBaby(storage, id).save, speechSave([0], {visits: 10, development: speechStage}));
  }
});

test("a downloaded baby restores the file's stages and counters over a later visit", async () => {
  const save = illnessSave({development: {minutes: 0, days: 0, stages: [0, 0, 0, 0]}});
  const id = await sha256(save), storage = memoryStorage(), downloads = [];
  const earlier = {minutes: 5, days: 1, stages: [0, 0, 1, 1]};
  const offline = illnessPage(save, id, null, {download: file => downloads.push(file)});
  offline.develop(earlier);
  offline.age();
  offline.nodes["babyz-download-baby"].click();
  const page = illnessPage(save, id, storage, {confirm: text => text.includes("skill levels"), reload() {}});
  page.develop({minutes: 7, days: 2, stages: [1, 1, 4, 4]});
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = downloads;
  await chooser.change();
  const data = illnessPage(save, id, storage).nodes["babyz-storage"].dataset;
  assert.deepEqual([data.development, data.minutesOut, data.daysOut], ["0,0,1,1", "5", "1"]);
  assert.deepEqual([data.age, data.visits], ["18", "11"]);
  assert.deepEqual(readSavedCare(readKeptBaby(storage, id).save, SPOT_LISTS).development, earlier);
  assert.ok(Number.isInteger(JSON.parse(storage.getItem(babyzDevelopmentKey(id))).day));
});

function withDiaperClock(page) {
  page.doc.dispatchEvent = event => {
    if (event.type === "babyz-diaper-clock" && page.clock) Object.assign(event.detail, page.clock);
  };
  page.doc.defaultView = {addEventListener(type, handler) { if (type === "pagehide") page.hide = handler; }};
  return page;
}

for (const layout of ["missing", "unsupported"]) {
  test("a browser diaper clock follows an import with a " + layout + " timer through Grandma and Restore", async () => {
    const {restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
    const first = await sha256(authoredBaby()), storage = memoryStorage(), downloads = [], prompts = [];
    const save = layout === "missing" ? authoredBaby({role: "other"}) :
      fullBaby({role: "other", diaperCountdown: -1});
    const slots = savedBabyLayout(save)?.spotLists;
    assert.equal(slots === undefined, layout === "missing");
    assert.equal(readSavedCare(save, slots)?.diaperClock ?? null, null);
    const open = (target = storage) => bound(withDiaperClock(stockHouse(first)), target, {
      confirm(message) { prompts.push(message); return true; }, reload() {}, download: file => downloads.push(file),
    });
    const data = page => page.nodes["babyz-storage"].dataset;
    await open().importBaby(new File([save], readBabySave(save) + ".baby"));
    const visit = open(), id = visit.list.value;
    assert.notEqual(id, first);
    const progress = () => JSON.parse(storage.getItem(babyzDevelopmentKey(id)));
    assert.equal(progress().diaperClock, undefined);
    visit.clock = {countdown: 30 * 840, time: 999_999_999};
    visit.diaper(1);
    assert.deepEqual(progress().diaperClock, visit.clock);
    const dirty = open();
    assert.equal(dirty.nodes["held-audio"].dataset.diaperStatus, "1");
    dirty.clock = {countdown: 7, time: 1_000_000_000};
    dirty.diaper(0);
    dirty.clock.countdown = 2;
    dirty.send.click();
    const home = fileManagerHouse(first, storage);
    assert.equal(home.list.value, first);
    assert.equal(data(home).diaperCountdown, undefined);
    const away = home.files.list().find(member => member.id === id);
    assert.match(home.files.read(away).done, /Back Up.*diaper countdown/);
    home.files.play(away);
    const returned = open();
    assert.equal(returned.list.value, id);
    assert.deepEqual([data(returned).diaperCountdown, data(returned).diaperTime], ["2", "1000000000"]);
    returned.take.click();
    assert.match(returned.status(), /Back Up.*diaper countdown/);
    const bytes = new Uint8Array(await downloads[0].arrayBuffer());
    assert.deepEqual(bytes, editCareFields(save, {}, slots, {visits: Number(data(returned).visits)}));
    returned.clock = {countdown: 0, time: dirty.clock.time};
    const chooser = returned.nodes["babyz-restore-file"];
    chooser.files = [downloads[0]];
    await chooser.change();
    assert.match(prompts.at(-1), /diaper countdown.*stay in the browser/);
    const again = open();
    assert.equal(data(again).diaperCountdown, "0");
    // Back Up has to read the live visit if storage refuses both progress and the native file.
    again.clock = {countdown: 71, time: 1_000_000_000};
    fullStore(storage);
    await again.nodes["babyz-back-up"].click();
    assert.equal(downloads.length, 2, again.status());
    assert.deepEqual(progress().diaperClock, returned.clock);
    const fresh = memoryStorage();
    await restoreBabyzBackup({file: downloads[1], storage: fresh, houseFirst: first});
    assert.equal(data(open(fresh)).diaperCountdown, "71");
  });
}

test("a browser diaper clock respects the cutoff, stale tabs and a restored baby's native timer", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  const save = fullBaby({role: "source", diaperTime: -1});
  await fileManagerHouse(first, storage).importBaby(new File([save], readBabySave(save) + ".baby"));
  const open = (target = storage, elapsed = 0) => bound(withDiaperClock(stockHouse(first)), target, {
    now: () => 1_000_000_000 + elapsed, random: () => 396,
  });
  const page = open(), id = page.list.value, key = babyzDevelopmentKey(id);
  const data = page => page.nodes["babyz-storage"].dataset;
  storage.setItem(key, JSON.stringify({...JSON.parse(storage.getItem(key)), diaperClock: {countdown: -1, time: 1}}));
  const current = open();
  assert.equal(data(current).diaperCountdown, undefined);
  current.clock = {countdown: 13, time: 999_999_956};
  current.hide();
  const after = memoryStorage(storage.values);
  const short = open(storage, 181 * 60 - 1), rested = open(after, 181 * 60);
  assert.equal(data(short).diaperCountdown, "13");
  assert.deepEqual([data(rested).diaperCountdown, data(rested).diaperTime], [String(14 * 840), "999999956"]);
  assert.deepEqual(JSON.parse(after.getItem(key)).diaperClock, {countdown: 14 * 840, time: current.clock.time});
  assert.equal(data(open(after, 181 * 60 + 1)).diaperCountdown, String(14 * 840));
  assert.equal(readSavedCare(readKeptBaby(after, id).save, savedBabyLayout(save).spotLists).diaperClock, null);

  // A ZIP can supply a different file at the same roster key. The native clock wins
  // even if a previous browser stamp is also present, and a late exit cannot replace it.
  const other = memoryStorage(storage.values);
  const replacement = fullBaby({role: "other", diaperCountdown: 456, diaperTime: 998_000_100});
  keepBaby(other, id, {room: "Nursery", save: replacement});
  const {file} = await exportBabyzBackup({storage: other, houseFirst: first});
  await restoreBabyzBackup({file, storage, houseFirst: first});
  short.clock = {countdown: 9, time: current.clock.time};
  short.hide();
  assert.match(short.status(), /Another tab/);
  const restored = open();
  assert.deepEqual([data(restored).diaperCountdown, data(restored).diaperTime], ["456", "998000100"]);
});

test("a short visit restores the countdown through the last update, including zero", async () => {
  const save = illnessSave(), id = await sha256(save), storage = memoryStorage(), files = [];
  let now = 1_000_000_000;
  const open = () => {
    const page = withDiaperClock(roomPage("Nursery", save, id));
    page.nodes["babyz-storage"].dataset.spotLists = String(SPOT_LISTS);
    return bound(page, storage, {now: () => now, download: file => files.push(file),
                                confirm: text => text.includes("diaper countdown"), reload() {}});
  };
  const page = open(), stale = open();
  assert.equal(page.nodes["babyz-storage"].dataset.diaperCountdown, "8400");
  page.clock = {countdown: 30 * 840, time: now};
  page.diaper(1);
  assert.deepEqual(readSavedCare(readKeptBaby(storage, id).save, SPOT_LISTS).diaperClock, page.clock);
  page.diaper(2);
  page.clock.countdown = 22;
  page.nodes["babyz-download-baby"].click();
  const copy = new Uint8Array(await files[0].arrayBuffer());
  assert.deepEqual(checkBabyCopy(save, copy, SPOT_LISTS).diaperClock, page.clock);
  now += 20;
  page.clock.countdown = 0;
  page.hide();
  stale.clock = {countdown: 7000, time: 1};
  stale.hide();
  assert.match(stale.status(), /Another tab/);
  const next = open();
  assert.equal(next.nodes["babyz-storage"].dataset.diaperCountdown, "0");
  assert.equal(readCareFields(readKeptBaby(storage, id).save).savedTime, now);
  const chooser = next.nodes["babyz-restore-file"];
  chooser.files = files;
  await chooser.change();
  const data = open().nodes["babyz-storage"].dataset;
  assert.deepEqual([data.diaperCountdown, data.diaperTime], ["22", "1000000000"]);
});

test("the prepared baby rests without storage and the download keeps that recovery", async () => {
  const save = illnessSave(), id = await sha256(save), original = save.slice();
  for (const span of [181 * 60 - 1, 181 * 60]) {
    const downloads = [];
    const page = illnessPage(save, id, null, {now: () => 1_000_000_000 + span,
      random: () => 0, download: file => downloads.push(file)});
    const rested = span === 181 * 60;
    const data = page.nodes["babyz-storage"].dataset;
    assert.deepEqual([data.energy, data.brain4, data.brain6, data.sick],
      rested ? ["100", "0", "50", "0"] : ["99", "4", "6", "1"]);
    page.nodes["babyz-download-baby"].click();
    const copy = new Uint8Array(await downloads[0].arrayBuffer());
    assert.deepEqual(readCareFields(copy).brains, rested ?
      [100, 50, 50, 3, 0, 5, 50, 7, 12] : [99, 47, 50, 3, 4, 5, 6, 7, 12]);
    assert.equal(readSavedCare(copy, SPOT_LISTS).illness.sick, !rested);
    assert.deepEqual(save, original);
  }
});

test("the countdown is redrawn from 181 whole minutes away, with or without browser storage", async () => {
  const save = illnessSave({diaperCountdown: 12}), id = await sha256(save);
  for (const span of [181 * 60 - 1, 181 * 60]) {
    for (const storage of [memoryStorage(), null]) {
      // A roll of 19 selects the short range, then 3 adds three minutes to its minimum.
      const words = span < 181 * 60 ? [] : [76, 12, 396], downloads = [];
      const now = () => 1_000_000_000 + span;
      const page = illnessPage(save, id, storage, {now, random: draws(words), download: file => downloads.push(file)});
      assert.deepEqual(words, []);
      const data = page.nodes["babyz-storage"].dataset;
      const countdown = span < 181 * 60 ? 12 : 5 * 840;
      assert.equal(data.diaperCountdown, String(countdown));
      assert.equal(data.diaperTime, "998000000");
      if (storage) {
        const again = illnessPage(save, id, storage, {now, random: draws([])});
        assert.equal(again.nodes["babyz-storage"].dataset.diaperCountdown, String(countdown));
      }
      page.nodes["babyz-download-baby"].click();
      const copy = new Uint8Array(await downloads[0].arrayBuffer());
      assert.deepEqual(readSavedCare(copy, SPOT_LISTS).diaperClock, {countdown, time: 998_000_000});
    }
  }
});

test("a code adoption keeps its live diaper countdown in the backup and resumes it on a short visit", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const id = await sha256(authoredBaby()), storage = memoryStorage(), restored = memoryStorage();
  const page = bound(withDiaperClock(adoptionPage(id)), storage);
  assert.equal(page.nodes["babyz-storage"].dataset.diaperCountdown, undefined);
  page.clock = {countdown: 123, time: 0};
  page.hide();
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  const next = bound(adoptionPage(id), restored);
  assert.equal(next.nodes["babyz-storage"].dataset.diaperCountdown, "123");
  const now = () => 1_000_010_860;
  const later = bound(adoptionPage(id), restored, {now, random: () => 396});
  assert.equal(later.nodes["babyz-storage"].dataset.diaperCountdown, String(14 * 840));
  const again = bound(adoptionPage(id), restored, {now, random: draws([])});
  assert.equal(again.nodes["babyz-storage"].dataset.diaperCountdown, String(14 * 840));
});

test("a long return saves each guest's countdown before the first update or backup", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {storage, first, second, selected, play, actors} = await playmateHouse();
  const now = () => 1_000_010_860, session = memoryStorage();
  storage.setItem(HOUSE_PLAYMATES_KEY, JSON.stringify({active: selected, ids: [first, second]}));
  const key = babyzDevelopmentKey(first);
  storage.setItem(key, JSON.stringify({...JSON.parse(storage.getItem(key)), diaperClock: {countdown: 12, time: 990}}));
  storage.setItem(babyzDiaperKey(second), "1");
  const page = play({now, session, random: () => 396});
  const clean = {countdown: 14 * 840, time: 990}, dirty = {countdown: 68 * 840, time: now()};
  const {file} = await exportBabyzBackup({storage, houseFirst: first}), restored = memoryStorage();
  await restoreBabyzBackup({file, storage: restored, houseFirst: first});
  for (const [id, expected] of [[first, clean], [second, dirty]]) {
    assert.deepEqual(JSON.parse(restored.getItem(babyzDevelopmentKey(id))).diaperClock, expected);
  }
  assert.equal(createBabyState(actors[1].page.doc).pendingBlock, 0);
  // Rebuilding the room for a different appearance uses the Play Together handoff.
  page.appearance.value = "ABX";
  page.rename(page.nodes["babyz-stock-name"].value);
  play({now, session, random: draws([])});
  assert.equal(actors[2].page.nodes["babyz-storage"].dataset.diaperCountdown, String(clean.countdown));
  assert.equal(createBabyState(actors[3].page.doc).pendingBlock, 0);
  assert.equal(actors[3].page.nodes["babyz-storage"].dataset.diaperCountdown, String(dirty.countdown));
  play({now, session, random: draws([])});
  assert.equal(createBabyState(actors[5].page.doc).pendingBlock, undefined);
});

test("the saved dirty flag drives both movement sounds and the illness draw after a long absence", async () => {
  const save = illnessSave({diaperFlag: 1, sick: 0, brains: [99, 47, 50, 3, 4, 0, 0, 7, 12],
                           saved: 1_000_000_000 - 181 * 60});
  const id = await sha256(save);
  // The first two draws select a 30-minute countdown. Only a dirty diaper catches
  // the illness here and draws a new 32-minute timer after both one-percent draws fail.
  for (const [override, browser, dirty] of [[undefined, null, 1], [0, null, 0], [1, "0", 0], [0, "1", 1]]) {
    const storage = memoryStorage(browser === null ? [] : [[babyzDiaperKey(id), browser]]);
    const words = dirty ? [80, 112, 0, 396, 396, 8] : [80, 112, 396, 396];
    const page = illnessPage(save, id, storage, {diaperStatus: override, random: draws(words)});
    assert.deepEqual(words, []);
    assert.equal(page.nodes["held-audio"].dataset.diaperStatus, String(dirty));
    const kept = readKeptBaby(storage, id).save;
    assert.equal(readSavedCare(kept, SPOT_LISTS).diaper, dirty);
    assert.deepEqual(readSavedCare(kept, SPOT_LISTS).diaperClock,
      dirty ? {countdown: 32 * 840, time: 1_000_000_000} : {countdown: 30 * 840, time: 998_000_000});
    assert.equal(readCareFields(kept).brains[5], dirty);
  }
});

test("the Nursery can override the original offline and a baby with no diaper reloads clean", async () => {
  const save = illnessSave(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const offline = illnessPage(save, id, null, {diaperStatus: 1, download: file => downloads.push(file)});
  offline.nodes["babyz-download-baby"].click();
  assert.deepEqual(new Uint8Array(await downloads[0].arrayBuffer()), illnessSave({diaperFlag: 1, visits: 10}));
  const page = illnessPage(save, id, storage, {diaperStatus: 1});
  assert.equal(page.nodes["held-audio"].dataset.diaperStatus, "1");
  page.diaper(2);
  assert.equal(storage.getItem(babyzDiaperKey(id)), "0");
  assert.deepEqual(readKeptBaby(storage, id).save, illnessSave({visits: 10}));
  assert.equal(illnessPage(save, id, storage, {diaperStatus: 1}).nodes["held-audio"].dataset.diaperStatus, "0");
});

test("favorites kept by an older page reach the next download without advancing care time", async () => {
  const save = illnessSave({saved: 999_999_951}), id = await sha256(save), storage = memoryStorage();
  keepBaby(storage, id, {room: "Nursery", save});
  storage.setItem(babyzFavoriteFoodKey(id), "116");
  storage.setItem(babyzFavoriteToyKey(id), JSON.stringify({concept: -1, time: 9_000}));
  const page = illnessPage(save, id, storage);
  const data = page.nodes["babyz-storage"].dataset;
  assert.deepEqual([data.favoriteFood, data.favoriteToy, data.favoriteToyTime], ["116", "-1", "9000"]);
  const copy = illnessSave({saved: 999_999_951, food: 116, toy: -1, toyTime: 9_000, visits: 10});
  assert.deepEqual(readKeptBaby(storage, id).save, copy);
  // A toy time that does not fit stays together with its concept in browser storage.
  page.toy(95, 0x80000000);
  assert.deepEqual(readKeptBaby(storage, id).save, copy);
  assert.deepEqual(JSON.parse(storage.getItem(babyzFavoriteToyKey(id))), {concept: 95, time: 0x80000000});
  storage.setItem(babyzFavoriteToyKey(id), "bad");
  storage.setItem(babyzFavoriteFoodKey(id), "107");
  const next = illnessPage(save, id, storage).nodes["babyz-storage"].dataset;
  assert.deepEqual([next.favoriteFood, next.favoriteToy, next.favoriteToyTime], ["116", "-1", "9000"]);
});

test("a downloaded illness survives a reload and Back Up, including an earlier browser-only change", async () => {
  const save = illnessSave(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const earlier = {sick: false, spots: "0001" + "0".repeat(13)};
  keepBaby(storage, id, {room: "Nursery", save});
  storage.setItem(babyzIllnessKey(id), JSON.stringify(earlier));
  let reloads = 0;
  const page = illnessPage(save, id, storage, {download: file => downloads.push(file), reload: () => { reloads++; }});
  assert.deepEqual(readSavedCare(readKeptBaby(storage, id).save, SPOT_LISTS).illness, earlier);
  const current = {sick: true, spots: "01" + "0".repeat(15)};
  page.feed({chickenPox: 5, medicine: 24});
  page.illness(current);
  page.favorite(-1);
  page.toy(106, 2_000);
  page.diaper(1);
  page.nodes["babyz-download-baby"].click();
  const copy = new Uint8Array(await downloads[0].arrayBuffer());
  assert.deepEqual(readKeptBaby(storage, id).save, copy);
  assert.deepEqual(checkBabyCopy(save, copy, SPOT_LISTS).illness, current);
  assert.equal(readSavedCare(copy, SPOT_LISTS).diaper, 1);
  await page.nodes["babyz-back-up"].click();
  page.illness(earlier);
  page.favorite(113);
  page.toy(-1, 3_000);
  page.diaper(2);
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [downloads[1]];
  await chooser.change();
  assert.equal(reloads, 1);
  assert.deepEqual(readKeptBaby(storage, id).save, copy);
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), current);
  assert.equal(storage.getItem(babyzDiaperKey(id)), "1");
  // A restored save with no separate records supplies its own flags and signs on reload.
  storage.removeItem(babyzIllnessKey(id));
  storage.removeItem(babyzDiaperKey(id));
  assert.equal(storage.getItem(babyzFavoriteFoodKey(id)), "-1");
  assert.deepEqual(JSON.parse(storage.getItem(babyzFavoriteToyKey(id))), {concept: 106, time: 2_000});
  storage.removeItem(babyzFavoriteFoodKey(id));
  storage.removeItem(babyzFavoriteToyKey(id));
  const next = illnessPage(save, id, storage).nodes;
  assert.equal(next["held-audio"].dataset.diaperStatus, "1");
  const values = next["babyz-storage"].dataset;
  assert.deepEqual([values.favoriteFood, values.favoriteToy, values.favoriteToyTime], ["-1", "106", "2000"]);
  assert.deepEqual([values.sick, values.spots, values.brain4, values.brain6], ["1", current.spots, "24", "5"]);
});

test("Restore keeps this baby's browser spots only during active chicken pox without saved spot slots", async () => {
  const spots = "01" + "0".repeat(15), other = "1" + "0".repeat(16);
  for (const [level, slots, expected] of [[6, false, spots], [0, false, null], [100, false, null], [6, true, other]]) {
    const save = illnessSave(slots ? {} : {sizes: [], numbers: []});
    const id = await sha256(save), storage = memoryStorage(), files = [];
    let reloads = 0;
    const page = illnessPage(save, id, storage, {download: file => files.push(file), confirm: () => true,
      reload: () => reloads++});
    page.feed({chickenPox: level});
    page.illness({sick: false, spots: level === 6 ? other : null});
    page.nodes["babyz-download-baby"].click();
    const notice = page.status();
    page.illness({sick: true, spots});
    const chooser = page.nodes["babyz-restore-file"];
    chooser.files = files;
    await chooser.change();
    assert.equal(reloads, 1, page.status());
    assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), {sick: false, spots: expected});
    const next = illnessPage(save, id, storage).nodes["babyz-storage"].dataset;
    assert.equal(next.spots, expected ?? undefined);
    assert.equal(/Back Up keeps.*spots/.test(notice), level === 6 && !slots);
  }
});

test("a local download carries changes without storage and restores over a newer illness only on confirmation", async () => {
  const save = illnessSave(), id = await sha256(save), storage = memoryStorage(), downloads = [];
  const offline = illnessPage(save, id, null, {download: file => downloads.push(file)});
  const earlier = {sick: false, spots: "1" + "0".repeat(16)};
  offline.illness(earlier);
  offline.diaper(1);
  offline.favorite(116, 3200);
  offline.toy(-1, 12_345);
  offline.nodes["babyz-download-baby"].click();
  const copy = new Uint8Array(await downloads[0].arrayBuffer());
  assert.deepEqual(checkBabyCopy(save, copy, SPOT_LISTS).illness, earlier);
  let allow = false, reloads = 0;
  const page = illnessPage(save, id, storage, {reload: () => { reloads++; },
    confirm: message => {
      assert.match(message, /illness and spots.*diaper status.*favorite food.*favorite toy/);
      return allow;
    }});
  page.illness({sick: true, spots: hidden});
  page.diaper(0);
  page.favorite(109);
  page.toy(97, 18_000);
  const before = [...storage.values];
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [downloads[0]];
  await chooser.change();
  assert.equal(reloads, 0);
  assert.deepEqual([...storage.values], before);
  allow = true;
  const set = storage.setItem;
  storage.setItem = (key, value) => {
    if (key === babyzBabyKey(id)) throw new Error("full");
    set(key, value);
  };
  await chooser.change();
  assert.equal(reloads, 0);
  assert.deepEqual([...storage.values], before);
  storage.setItem = set;
  await chooser.change();
  assert.equal(reloads, 1);
  assert.deepEqual(readKeptBaby(storage, id).save, copy);
  assert.deepEqual(JSON.parse(storage.getItem(babyzIllnessKey(id))), earlier);
  assert.equal(storage.getItem(babyzDiaperKey(id)), "1");
  assert.deepEqual(JSON.parse(storage.getItem(babyzFavoriteFoodKey(id))), {concept: 116, time: 3200});
  assert.deepEqual(JSON.parse(storage.getItem(babyzFavoriteToyKey(id))), {concept: -1, time: 12_345});
});

// Add the two ranges the preparer verifies on either side of the existing care fixture.
const bubblePants = ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"];
async function wardrobeFixture(suited = false) {
  const source = illnessSave({portraits: 2}), end = readBabySaveParts(source).bodyEnd;
  const slots = SPOT_LISTS - 25, extra = 21 * 196 + 8, names = end + extra + 24, bodyEnd = names + 256;
  const save = new Uint8Array(bodyEnd + source.length - end);
  save.set(source.subarray(0, slots));
  save.set(source.subarray(slots, end), slots + extra);
  save.set(source.subarray(end), bodyEnd);
  const catalog = {"White Diaper": {kind: 1, art: "Clot_DiaperWhite"}, "Blue Diaper": {kind: 1, art: "Clot_Blue"},
    Jumper: {kind: 3, art: "Clot_Jumper"}, Socks: {kind: 7, art: "Clot_Socks"}, Hat: {kind: 8, art: "Clot_Hat"}};
  bubblePants.forEach((name, i) => { catalog[name] = {kind: 18 + i, art: "Clot_Bubble" + (i + 1)}; });
  function checksums(bytes) {
    const view = new DataView(bytes.buffer);
    view.setUint16(0x31e, bytes.subarray(0x435, bodyEnd).reduce((sum, byte) => sum + byte, 0), true);
    view.setUint16(0x31c, babySaveHeaderSum(bytes), true);
    return bytes;
  }
  const text = (bytes, at, value) => bytes.set(new TextEncoder().encode(value + "\0"), at);
  function wear(bytes, name) {
    const {kind, art} = catalog[name], at = slots + kind * 196;
    new DataView(bytes.buffer).setInt32(at, kind, true);
    text(bytes, at + 4, "\\Resource\\Clothes\\" + name + ".clo");
    text(bytes, at + 68, "\\Art\\Sprites\\Toyz\\" + art + "\\" + art + ".clz");
  }
  if (suited) for (const name of bubblePants) wear(save, name);
  else wear(save, "White Diaper");
  wear(save, "Hat");
  save[slots + 9 * 196 - 1] = 0x52; // A byte after the hat's description.
  save.fill(0x43, names, bodyEnd);
  text(save, names, "White Diaper");
  text(save, names + 128, "");
  const id = await sha256(checksums(save));
  const page = (storage, options = {}) => {
    const room = roomPage("Nursery", save, id);
    room.nodes["baby-live"] = {dataset: {}};
    room.nodes["babyz-wardrobe"] = {textContent: JSON.stringify(catalog)};
    Object.assign(room.nodes["babyz-storage"].dataset, {spotLists: String(SPOT_LISTS + extra), wardrobeAt: [slots, names].join(",")});
    return bound(room, storage, options);
  };
  return {save, id, slots, names, checksums, text, wear, page, catalog};
}

test("a wardrobe transfer changes only worn slots, remembered names and checksums and can restore earlier clothes", async () => {
  const {page, save, id, slots, names, checksums, text, wear} = await wardrobeFixture();
  const storage = memoryStorage(), downloads = [], options = {download: file => downloads.push(file)};
  const wearing = {worn: ["Jumper", "Hat"], diaper: "Blue Diaper", socks: "Socks"};
  const first = page(storage, options);
  first.nodes["babyz-download-baby"].click();
  const original = new Uint8Array(await downloads[0].arrayBuffer());
  first.clothes(wearing);
  first.nodes["babyz-download-baby"].click();
  const dressed = new Uint8Array(await downloads[1].arrayBuffer());
  const expected = original.slice();
  expected.fill(0, slots + 196, slots + 392);
  wear(expected, "Jumper");
  text(expected, names, "Blue Diaper");
  text(expected, names + 128, "Socks");
  assert.deepEqual(dressed, checksums(expected));
  assert.equal(readBabySaveParts(dressed).bodyEnd, readBabySaveParts(save).bodyEnd);
  assert.deepEqual(readKeptBaby(storage, id).save, original);
  const key = babyzClothesKey(id);
  assert.deepEqual(JSON.parse(storage.getItem(key)), wearing);
  let confirm = false, reloads = 0;
  const updated = page(storage, {confirm: message => {
    assert.match(message, /replaces the outfit.*last diaper and socks.*[Oo]lder downloads/);
    return confirm;
  }, reload: () => reloads++});
  assert.deepEqual(JSON.parse(updated.nodes["baby-live"].dataset.clothes), wearing);
  updated.clothes({worn: ["White Diaper"], diaper: "White Diaper", socks: ""});
  const input = updated.nodes["babyz-restore-file"], before = [...storage.values];
  input.files = [downloads[1]];
  await input.change();
  assert.deepEqual([...storage.values], before);
  confirm = true;
  const set = storage.setItem;
  storage.setItem = (name, value) => {
    if (name === babyzBabyKey(id)) throw new Error("full");
    set(name, value);
  };
  await input.change();
  assert.deepEqual([...storage.values], before);
  storage.setItem = set;
  await input.change();
  assert.equal(reloads, 1);
  assert.deepEqual(JSON.parse(storage.getItem(key)), wearing);
  assert.deepEqual(readKeptBaby(storage, id).save, original);
  const earlier = page(storage, {confirm: () => true, reload: () => reloads++}).nodes["babyz-restore-file"];
  earlier.files = [downloads[0]];
  await earlier.change();
  assert.equal(reloads, 2);
  assert.deepEqual(JSON.parse(storage.getItem(key)), {worn: ["White Diaper", "Hat"], diaper: "White Diaper", socks: ""});
});

test("a backup keeps accessory order and a downloaded baby restores each accessory from its own slot", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {page, catalog, id, slots, wear} = await wardrobeFixture();
  Object.assign(catalog, {Bow: {kind: 10, art: "Clot_Bow"}, Glasses: {kind: 12, art: "Clot_Glasses"},
                          Wings: {kind: 17, art: "Clot_Wings"}});
  const storage = memoryStorage(), restored = memoryStorage(), downloads = [];
  const original = page(storage, {download: file => downloads.push(file)});
  const outfit = {worn: ["White Diaper", "Wings", "Glasses", "Hat", "Bow"], diaper: "White Diaper", socks: ""};
  original.clothes(outfit);
  original.nodes["babyz-download-baby"].click();
  const copy = new Uint8Array(await downloads[0].arrayBuffer());
  for (const name of ["Wings", "Glasses", "Bow"]) {
    const expected = new Uint8Array(copy.length), at = slots + 196 * catalog[name].kind;
    wear(expected, name);
    assert.deepEqual(copy.slice(at, at + 196), expected.slice(at, at + 196));
  }

  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: restored});
  const next = page(restored, {confirm: () => true, reload() {}});
  assert.deepEqual(JSON.parse(next.nodes["baby-live"].dataset.clothes), outfit);
  next.clothes({...outfit, worn: ["White Diaper"]});
  const input = next.nodes["babyz-restore-file"];
  input.files = [downloads[0]];
  await input.change();
  assert.deepEqual(JSON.parse(restored.getItem(babyzClothesKey(id))),
                   {...outfit, worn: ["White Diaper", "Hat", "Bow", "Glasses", "Wings"]});
});

test("both adoption downloads and the native portrait use the outfit after arrival", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const downloads = [], open = () => exportHouse(first, storage, {confirm: () => true, download: file => downloads.push(file)});
  const start = open();
  start.appearance.value = "AB";
  start.add(BABY_NAMES.source);
  const key = babyzClothesKey(storage.getItem(HOUSE_BABY_KEY));
  const suit = {worn: bubblePants, diaper: "White Diaper", socks: ""};
  storage.setItem(key, JSON.stringify(suit));
  const page = open(), model = portraitHouse();
  // Use the fixture's flat garment to give the diaper a distinct colour on the body.
  model.clothing.garments["White Diaper"] = {...model.clothing.garments.Top, kind: 1};
  page.nodes["baby-live"].textContent = JSON.stringify(model);
  page.nodes["babyz-wardrobe"].textContent = JSON.stringify(catalog);
  let live = {...suit, worn: ["White Diaper"]};
  page.doc.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-baby-clothes") detail.state = live;
  };
  page.exportBaby.click();
  assert.equal(downloads.length, 1, page.status());
  const bytes = new Uint8Array(await downloads[0].arrayBuffer());
  const {spotLists, wardrobeAt} = savedBabyLayout(bytes);
  assert.deepEqual(nativeWardrobe(bytes, spotLists, String(wardrobeAt), catalog).read(bytes), live);
  assert.ok(bytes.subarray(readBabySaveParts(bytes).bodyEnd + 13 + 1064).includes(80));
  page.transfer.click();
  assert.deepEqual(JSON.parse(await downloads[1].text()).clothes, live);
  assert.deepEqual(JSON.parse(storage.getItem(key)), suit);

  // Neither writer can accept a live state that the house cannot put back on.
  live = {...live, worn: ["White Diaper", "Blue Diaper"]};
  for (const button of [page.exportBaby, page.transfer]) {
    button.click();
    assert.match(page.status(), /clothes/);
    assert.equal(downloads.length, 2);
  }
});

test("a playmate's adoption file uses that baby's live wardrobe only while playing", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage();
  fileManagerHouse(first, storage).add(BABY_NAMES.source);
  const id = storage.getItem(HOUSE_BABY_KEY), bare = {worn: [], diaper: "White Diaper", socks: ""};
  fileManagerHouse(first, storage).switch(first);
  storage.setItem(babyzClothesKey(id), JSON.stringify(bare));
  const lobby = fileManagerHouse(first, storage);
  const member = lobby.files.list().find(row => row.id === id);
  const outfit = async page => JSON.parse(await page.files.read(member).file.text()).clothes;
  assert.deepEqual(await outfit(lobby), bare);

  const guest = roomPage("Playroom"), live = {...bare, worn: ["White Diaper"]};
  guest.nodes["baby-live"] = {dataset: {}};
  guest.nodes["babyz-wardrobe"] = lobby.nodes["babyz-wardrobe"];
  guest.doc.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-baby-clothes") detail.state = live;
  };
  const page = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) {
    const actor = bind(guest.doc, id);
    return {flushProgress: actor.flushProgress, currentFile: target => target === id && actor.currentFile()};
  }});
  assert.deepEqual(await outfit(page), live);
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), bare);
});

test("an imported baby with unavailable socks can download and restore changes to its accessories", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const source = fullBaby({role: "source", dependent: true, code: "0-bbaa-aaaq-gbd"});
  const {spotLists, wardrobeAt} = savedBabyLayout(source);
  const extra = {...catalog, Stripes: {kind: 7, art: "Clot_Stripes"}};
  const wardrobe = nativeWardrobe(source, spotLists, String(wardrobeAt), extra);
  const original = wardrobe.dress(source, {worn: ["Blue Diaper", "Stripes", "Hat"], diaper: "Blue Diaper", socks: "Stripes"});
  const prompts = [], files = [];
  let accept = true;
  const open = target => {
    const page = stockHouse(first);
    page.nodes["babyz-wardrobe"].textContent = JSON.stringify(catalog);
    return bound(page, target, {confirm(message) { prompts.push(message); return accept; },
      reload() {}, download: file => files.push(file)});
  };
  await open(storage).importBaby(new File([original], readBabySave(original) + ".baby"));
  assert.match(prompts[0], /some clothes.*only changes to available accessories/i);
  const page = open(storage), id = page.list.value, live = page.nodes["baby-live"].dataset;
  assert.deepEqual(JSON.parse(live.clothes ?? "null"), {worn: ["Blue Diaper", "Hat"], diaper: "Blue Diaper", socks: ""});
  assert.equal(page.retake.hidden, true);
  const changed = {worn: ["White Diaper", "Socks"], diaper: "White Diaper", socks: "Socks"};
  page.clothes(changed);
  page.feed({fullness: 73});
  page.take.click();
  assert.match(page.status(), /only changes to available accessories.*Back Up/i);
  const copy = new Uint8Array(await files[0].arrayBuffer());
  const {bodyEnd} = readBabySaveParts(original), [slots, names] = wardrobeAt;
  assert.equal(readCareFields(copy).fullness, 73);
  const expected = original.slice(slots, slots + 21 * 196);
  expected.fill(0, 8 * 196, 9 * 196); // The hat came off. The unavailable socks and related clothes stay intact.
  assert.deepEqual(copy.slice(slots, slots + 21 * 196), expected);
  assert.deepEqual(copy.slice(names, names + 256), original.slice(names, names + 256));
  assert.deepEqual(copy.slice(bodyEnd), original.slice(bodyEnd));
  const chooser = page.nodes["babyz-restore-file"];
  page.feed({fullness: 31});
  page.clothes({...changed, worn: [...changed.worn, "Hat"]});
  const altered = copy.slice(), before = babyzEntries(storage);
  altered[slots + 7 * 196 + 20] ^= 1;
  chooser.files = [new File([withChecksums(altered, bodyEnd)], files[0].name)];
  await chooser.change();
  assert.match(page.status(), /other edits/);
  assert.deepEqual(babyzEntries(storage), before);
  assert.equal(prompts.length, 1);
  accept = false;
  chooser.files = [files[0]];
  await chooser.change();
  assert.match(prompts.at(-1), /only the available accessories.*last diaper and socks stay/i);
  assert.deepEqual(babyzEntries(storage), before);
  accept = true;
  chooser.files = [files[0]];
  await chooser.change();
  assert.equal(readCareFields(readKeptBaby(storage, id).save).fullness, 73);
  assert.deepEqual(JSON.parse(storage.getItem(babyzClothesKey(id))), changed);

  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const {file} = await exportBabyzBackup({storage}), restored = memoryStorage();
  await restoreBabyzBackup({storage: restored, file, houseFirst: first});
  const home = open(restored);
  assert.deepEqual(JSON.parse(home.nodes["baby-live"].dataset.clothes), changed);
  assert.deepEqual(wardrobe.read(readKeptBaby(restored, id).save), wardrobe.read(original));
  home.switch(first);
  const {files: manager, nodes} = fileManagerHouse(first, restored);
  nodes["babyz-wardrobe"].textContent = JSON.stringify(catalog);
  const download = manager.read(manager.list().find(member => member.id === id));
  assert.match(download.done, /only changes to available accessories/i);
  const away = readKeptBaby(restored, id).save.slice();
  away.fill(0, slots + 8 * 196, slots + 9 * 196);
  assert.deepEqual(new Uint8Array(await download.file.arrayBuffer()), withChecksums(away, bodyEnd));
});

test("an unavailable accessory keeps the local hat while a restored jumper brings back its diaper and socks", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const source = fullBaby({role: "source", dependent: true, code: "0-bbaa-aaaq-gbd"});
  const {spotLists, wardrobeAt} = savedBabyLayout(source), [slots, names] = wardrobeAt;
  const wardrobe = nativeWardrobe(source, spotLists, String(wardrobeAt),
    {...catalog, Ribbon: {kind: 8, art: "Clot_Ribbon"}});
  const original = wardrobe.dress(source, {worn: ["White Diaper", "Ribbon"], diaper: "White Diaper", socks: ""});
  const prompts = [], files = [];
  function open() {
    const page = stockHouse(first);
    page.nodes["babyz-wardrobe"].textContent = JSON.stringify(catalog);
    return bound(page, storage, {confirm(message) { prompts.push(message); return true; },
      reload() {}, download: file => files.push(file)});
  }
  await open().importBaby(new File([original], readBabySave(original) + ".baby"));
  const page = open(), id = page.list.value, field = babyzClothesKey(id);
  const jumper = {worn: ["Jumper"], diaper: "Blue Diaper", socks: "Socks"};
  page.clothes(jumper);
  page.take.click();
  const copy = new Uint8Array(await files[0].arrayBuffer());
  assert.deepEqual(wardrobe.read(copy), {...jumper, worn: ["Jumper", "Ribbon"]});
  page.clothes({worn: ["White Diaper", "Hat"], diaper: "White Diaper", socks: ""});
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = [files[0]];
  await chooser.change();
  assert.match(prompts.at(-1), /body clothes.*last diaper and socks.*unavailable garments/i);
  const merged = {...jumper, worn: ["Hat", "Jumper"]};
  assert.deepEqual(JSON.parse(storage.getItem(field)), merged);
  assert.deepEqual(wardrobe.read(readKeptBaby(storage, id).save), wardrobe.read(original));
  const next = open();
  assert.deepEqual(JSON.parse(next.nodes["baby-live"].dataset.clothes), merged);
  next.take.click();
  const again = new Uint8Array(await files[1].arrayBuffer());
  assert.deepEqual(again.slice(slots, slots + 21 * 196), copy.slice(slots, slots + 21 * 196));
  assert.deepEqual(again.slice(names, names + 256), copy.slice(names, names + 256));
  // An incomplete suit cannot be safely merged. Leave the browser outfit alone.
  const incomplete = {...jumper, worn: ["Hat", bubblePants[0]]};
  next.clothes(incomplete);
  const restore = next.nodes["babyz-restore-file"];
  restore.files = [files[1]];
  await restore.change();
  assert.match(prompts.at(-1), /clothes, photos and books will stay/i);
  assert.deepEqual(JSON.parse(storage.getItem(field)), incomplete);
});

test("different appearance caches keep the imported outfit and independent colors through play and Restore", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const source = fullBaby({role: "source", dependent: true, ancestry: true, code: "0-bbaa-aaaq-gbd",
    cacheText: "[Little one]\nAB.lnz\n[256 Eyelid Color]\n51\n"});
  const {spotLists, wardrobeAt} = savedBabyLayout(source);
  const wardrobe = nativeWardrobe(source, spotLists, String(wardrobeAt), catalog);
  const before = {worn: ["White Diaper", "Hat"], diaper: "White Diaper", socks: ""};
  const after = {worn: ["Blue Diaper", "Socks"], diaper: "Blue Diaper", socks: "Socks"};
  const bytes = wardrobe.dress(source, before), end = readBabySaveParts(bytes).bodyEnd;
  const text = Buffer.from(bytes), second = text.indexOf("AB.lnz", text.indexOf("AB.lnz") + 1);
  bytes[second] = 66; // BB.lnz in the second cache. Neither text cache can now select colors.
  bytes[0xe10] = 1;
  new DataView(bytes.buffer).setInt32(0xe12, 74, true);
  const downloads = [];
  function open() {
    const page = stockHouse(first);
    page.nodes["babyz-wardrobe"].textContent = JSON.stringify(catalog);
    return bound(page, storage, {confirm: () => true, reload() {}, download: file => downloads.push(file)});
  }
  await open().importBaby(new File([withChecksums(bytes, end)], readBabySave(source) + ".baby"));
  const page = open(), live = page.nodes["baby-live"];
  assert.deepEqual(JSON.parse(live.dataset.clothes ?? "null"), before);
  assert.deepEqual(live.savedMaterials, {lid: 74});
  page.clothes(after);
  page.take.click();
  const copy = new Uint8Array(await downloads[0].arrayBuffer());
  assert.deepEqual(wardrobe.read(copy), after);
  assert.deepEqual(copy.slice(0xe10, wardrobeAt[0]), bytes.slice(0xe10, wardrobeAt[0]));
  assert.deepEqual(copy.slice(wardrobeAt[1] + 256), bytes.slice(wardrobeAt[1] + 256));
  page.clothes(before);
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = downloads;
  await chooser.change();
  assert.deepEqual(JSON.parse(open().nodes["baby-live"].dataset.clothes), after);
});

test("an imported playmate downloads in the diaper given on arrival until the table takes it off", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const source = fullBaby({role: "source"}), {spotLists, wardrobeAt} = savedBabyLayout(source);
  const wardrobe = nativeWardrobe(source, spotLists, String(wardrobeAt), catalog);
  const bare = {worn: [], diaper: "White Diaper", socks: ""};
  const bytes = wardrobe.dress(source, bare);
  const lobby = fileManagerHouse(first, storage);
  const {id} = await lobby.files.add(new File([bytes], readBabySave(bytes) + ".baby"));
  const member = lobby.files.list().find(row => row.id === id);
  const outfit = async page => wardrobe.read(new Uint8Array(await page.files.read(member).file.arrayBuffer()));
  assert.deepEqual(await outfit(lobby), bare);
  const guest = roomPage("Playroom");
  guest.nodes["baby-live"] = {dataset: {}};
  guest.nodes["babyz-wardrobe"] = {textContent: JSON.stringify(catalog)};
  const page = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) {
    const actor = bind(guest.doc, id);
    return {flushProgress: actor.flushProgress, currentFile: target => target === id && actor.currentFile()};
  }});
  let live = {...bare, worn: ["White Diaper"]};
  guest.doc.dispatchEvent = ({type, detail}) => {
    if (type === "babyz-baby-clothes") detail.state = live;
  };
  assert.deepEqual(await outfit(page), live);
  assert.deepEqual(wardrobe.read(readKeptBaby(storage, id).save), bare);
  live = bare;
  assert.deepEqual(await outfit(page), bare);
});

test("File Manager downloads the imported playmate's live outfit and leaves an unopened suit intact", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const source = fullBaby({role: "source"}), {spotLists, wardrobeAt} = savedBabyLayout(source);
  const wardrobe = nativeWardrobe(source, spotLists, String(wardrobeAt), catalog);
  const suit = {worn: bubblePants, diaper: "White Diaper", socks: ""};
  const bytes = wardrobe.dress(source, suit);
  const lobby = fileManagerHouse(first, storage);
  const {id} = await lobby.files.add(new File([bytes], readBabySave(bytes) + ".baby"));
  const member = lobby.files.list().find(row => row.id === id);
  const copy = async page => new Uint8Array(await page.files.read(member).file.arrayBuffer());
  assert.deepEqual(await copy(lobby), bytes);

  const guest = roomPage("Playroom");
  guest.nodes["baby-live"] = {dataset: {}};
  guest.nodes["babyz-wardrobe"] = {textContent: JSON.stringify(catalog)};
  const page = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) {
    const actor = bind(guest.doc, id);
    return {flushProgress: actor.flushProgress, currentFile: target => target === id && actor.currentFile()};
  }});
  const loaded = {...suit, worn: ["White Diaper"]};
  assert.deepEqual(JSON.parse(guest.nodes["baby-live"].dataset.clothes), loaded);
  assert.deepEqual(wardrobe.read(await copy(page)), loaded);
  assert.deepEqual(wardrobe.read(readKeptBaby(storage, id).save), suit);
  assert.equal(storage.getItem(babyzClothesKey(id)), null);
  assert.equal(page.list.value, first);
  guest.clothes(suit);
  assert.deepEqual(wardrobe.read(await copy(page)), suit);
});

test("the wardrobe carries a complete bubble suit until the next load puts a diaper on the baby", async () => {
  const {page, slots, id, checksums, wear} = await wardrobeFixture();
  const downloads = [], storage = memoryStorage();
  const options = {download: file => downloads.push(file), reload: () => {}, confirm: () => true};
  const first = page(storage, options);
  async function download(room) {
    room.nodes["babyz-download-baby"].click();
    return new Uint8Array(await downloads.at(-1).arrayBuffer());
  }
  const ordinary = await download(first);
  const outfit = {worn: ["Hat", ...bubblePants], diaper: "White Diaper", socks: ""};
  first.clothes(outfit);
  const suited = await download(first);
  const expected = ordinary.slice();
  expected.fill(0, slots + 196, slots + 392);
  for (const name of bubblePants) wear(expected, name);
  assert.deepEqual(suited, checksums(expected));
  const file = downloads.at(-1);
  for (const worn of [bubblePants.slice(1), ["White Diaper", ...bubblePants]]) {
    first.clothes({...outfit, worn});
    assert.deepEqual(await download(first), ordinary);
    assert.match(first.status(), /keeps the original outfit/);
  }
  const chooser = first.nodes["babyz-restore-file"];
  chooser.files = [file];
  await chooser.change();
  const key = babyzClothesKey(id);
  assert.deepEqual(JSON.parse(storage.getItem(key)), outfit);
  const next = page(storage, options);
  const loaded = await download(next);
  assert.equal(loaded[slots + 196], 1);
  assert.ok(loaded.subarray(slots + 18 * 196, slots + 21 * 196).every(byte => byte === 0));
  assert.deepEqual(JSON.parse(storage.getItem(key)), outfit);
  // Preparing a page directly from an original save in the suit has the same effect.
  const imported = await wardrobeFixture(true);
  assert.deepEqual(await download(imported.page(null, options)), ordinary);
});

test("wardrobe transfers preserve unrecognized outfits and refuse other edits before confirmation", async () => {
  const {page, save, slots, names, checksums, catalog} = await wardrobeFixture();
  const downloads = [], options = {download: file => downloads.push(file), confirm: () => assert.fail("invalid file")};
  const visit = page(null, options);
  for (const worn of [["Jumper", "Hat"], ["Missing"], ["Socks", "Jumper"]]) {
    visit.clothes({worn, diaper: "White Diaper", socks: ""});
    visit.nodes["babyz-download-baby"].click();
  }
  const bytes = async i => new Uint8Array(await downloads[i].arrayBuffer());
  const changed = await bytes(0);
  assert.equal(changed[slots + 3 * 196], 3);
  assert.equal((await bytes(1))[slots + 3 * 196], 0);
  assert.deepEqual(await bytes(2), await bytes(1));
  const current = page(memoryStorage(), options), chooser = current.nodes["babyz-restore-file"];
  for (const at of [slots, slots + 3 * 196 + 4, slots + 3 * 196 + 68, slots + 4 * 196 - 1,
                    slots + 18 * 196, names, names + 127, names + 255]) {
    const altered = changed.slice();
    altered[at] ^= 1;
    chooser.files = [new File([checksums(altered)], readBabySave(save) + ".baby")];
    await chooser.change();
    assert.match(current.status(), /other edits/);
  }
  delete catalog.Hat;
  const missing = page(null, options);
  missing.clothes({worn: ["Jumper"], diaper: "White Diaper", socks: ""});
  missing.nodes["babyz-download-baby"].click();
  assert.match(missing.status(), /keeps the original outfit/);
  assert.deepEqual((await bytes(3)).subarray(slots, slots + 21 * 196), save.subarray(slots, slots + 21 * 196));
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

test("a confirmed care restore leaves the baby in the room saved by another tab", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage(), downloads = [];
  const page = bound(roomPage("Nursery", save, id), storage, {
    download: file => downloads.push(file), confirm: () => true, reload() {},
  });
  page.feed({fullness: 65});
  page.nodes["babyz-download-baby"].click();
  keepBaby(storage, id, {room: "Kitchen", save});
  const chooser = page.nodes["babyz-restore-file"];
  chooser.files = downloads;
  await chooser.change();
  const restored = readKeptBaby(storage, id);
  assert.equal(restored.room, "Kitchen");
  assert.equal(readCareFields(restored.save).fullness, 65);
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
    chooser.files = [new File([bytes], readBabySave(save) + ".BABY")];
    await chooser.change();
    assert.match(page.status(), message);
    assert.deepEqual([...storage.values], unchanged);
    assert.equal(page.nodes["babyz-restore"].disabled, false);
  }
});

test("Restore distinguishes this running page's care ticks from a second tab's save", async () => {
  const save = authoredBaby(), id = await sha256(save);
  for (const during of ["load", "read"]) for (const concurrent of [false, true]) {
    const storage = memoryStorage(), downloads = [];
    let reloads = 0, latest;
    function advance() {
      page.feed({fullness: 70});
      if (concurrent) keepBaby(storage, id, {room: "Kitchen", save});
      latest = storage.getItem(babyzBabyKey(id));
    }
    const page = bound(roomPage("Nursery", save, id), storage, {
      download: file => downloads.push(file), reload: () => { reloads++; },
      async loadBackup() {
        if (downloads.length && during === "load") advance();
        return import("../../web/babyz/backup.mjs");
      },
    });
    page.feed({fullness: 60});
    await page.nodes["babyz-back-up"].click();
    const initial = storage.getItem(babyzBabyKey(id));
    const file = downloads[0], slice = file.slice.bind(file);
    if (during === "read") file.slice = (...args) => {
      file.slice = slice;
      advance();
      return slice(...args);
    };
    const chooser = page.nodes["babyz-restore-file"];
    chooser.files = [file];
    await chooser.change();
    assert.ok(latest && latest !== initial);
    assert.equal(reloads, concurrent ? 0 : 1, page.status());
    if (concurrent) assert.match(page.status(), /changed/);
    assert.equal(storage.getItem(babyzBabyKey(id)), concurrent ? latest : initial);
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
  assert.equal(page.nodes["babyz-storage"].dataset.roomsRestored, "true");
  const restored = bound(roomPage("Nursery", save, id), storage, options);
  assert.equal(restored.status(), `Restored 1 baby and the rooms. ${name} is kept in this browser, in the Nursery.`);
  assert.equal(session.getItem("babyz:restore-notice"), null);
  // A file that is not a backup is refused in the status line; nothing is written and the page stays.
  restored.nodes["babyz-restore-file"].files = [new File([Uint8Array.of(1, 2, 3)], "notes.zip")];
  await restored.nodes["babyz-restore-file"].change();
  assert.match(restored.status(), /^Invalid file library backup: /);
  assert.equal(restored.nodes["babyz-storage"].dataset.roomsRestored, undefined);
  assert.equal(reloads, 1);
  assert.equal(restored.nodes["babyz-restore"].disabled, false);
  assert.deepEqual([...storage.values].sort(), before.sort());
});

test("File Manager and a backup keep a visiting baby's new words and outfit with the dependent intact", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), {catalog} = await wardrobeFixture();
  const source = fullBaby({role: "source", dependent: true, ancestry: true, wordMemory: [0]});
  source[source.length - 1] ^= 1; // Distinguish the second portrait from the first.
  const home = fileManagerHouse(first, storage);
  const {id} = await home.files.add(new File([source], readBabySave(source) + ".baby"));
  const guest = withSpeech(roomPage("Playroom"));
  guest.nodes["baby-live"] = {dataset: {}};
  guest.nodes["babyz-wardrobe"] = {textContent: JSON.stringify(catalog)};
  const visit = fileManagerHouse(first, storage, {bindPlaymates(doc, {bind}) {
    const actor = bind(guest.doc, id);
    return {flushProgress: actor.flushProgress, currentFile: target => target === id && actor.currentFile()};
  }});
  const outfit = {worn: ["White Diaper", "Socks", "Hat"], diaper: "White Diaper", socks: "Socks"};
  guest.clothes(outfit);
  guest.learn(learned);
  const download = page => page.files.read(page.files.list().find(member => member.id === id)).file;
  const file = download(visit), copy = new Uint8Array(await file.arrayBuffer());
  // The new word list shifts both remembered names. Everything after those two 128-byte fields,
  // including the dependent and both portraits, must still match the original.
  const linked = bytes => bytes.slice(savedBabyLayout(bytes).wardrobeAt[1] + 256);
  assert.deepEqual(linked(copy), linked(source));
  assert.equal(visit.list.value, first);

  const target = memoryStorage();
  await fileManagerHouse(first, target).importBaby(file);
  const imported = withSpeech(stockHouse(first));
  imported.nodes["babyz-wardrobe"] = guest.nodes["babyz-wardrobe"];
  bound(imported, target);
  assert.equal(imported.list.options.length, 2);
  assert.equal(imported.send.disabled, true);
  assert.deepEqual(JSON.parse(imported.nodes["baby-live"].dataset.clothes), outfit);
  assert.deepEqual(JSON.parse(imported.nodes["babyz-storage"].dataset.wordStrengths), [...scores, [10, [5], 20]]);

  const {file: zip} = await exportBabyzBackup({storage}), restored = memoryStorage();
  await restoreBabyzBackup({file: zip, storage: restored, houseFirst: first});
  const again = fileManagerHouse(first, restored);
  again.nodes["babyz-wardrobe"].textContent = JSON.stringify(catalog);
  assert.deepEqual(new Uint8Array(await download(again).arrayBuffer()), copy);
});

test("Send All to Grandma's and sending the last baby leave a playable empty house that supports backup, adoption and Bring Home", async () => {
  const {exportBabyzBackup, restoreBabyzBackup} = await import("../../web/babyz/backup.mjs");
  const first = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage();
  const otherName = readBabySaveParts(authoredBaby({role: "other"})).name;
  const open = (target = storage, extra = {}) => fileManagerHouse(first, target, {session, ...extra});

  // Add a second baby, then send all babies to Grandma's together while both depart.
  const initial = open();
  const starterName = initial.nodes["babyz-stock-name"].value;
  initial.add(otherName);
  const second = storage.getItem(HOUSE_BABY_KEY);

  const finishes = [];
  const guestDoc = {
    dispatchEvent(event) {
      if (event.type === "babyz-grandma-depart") {
        finishes.push(event.detail.done);
        event.preventDefault();
      }
      return !event.defaultPrevented;
    },
  };
  const departingPage = stockHouse(first);
  departingPage.doc.dispatchEvent = guestDoc.dispatchEvent;
  let reloads = 0;
  bound(departingPage, storage, {
    session,
    reload() { reloads++; },
    bindPlaymates: () => ({
      guestIds: () => [first],
      flushProgress() {},
      stop: departing => departing instanceof Set ? [guestDoc] : undefined,
    }),
  });
  assert.equal(departingPage.sendAll.disabled, false);
  departingPage.sendAll.click();
  assert.equal(finishes.length, 2, "both playing babies ride out to Grandma's");
  assert.equal(reloads, 0);
  finishes[0]();
  assert.equal(reloads, 0, "waits for the second baby to finish departing");
  finishes[1]();
  assert.equal(reloads, 0, "transitions to an empty house without reloading");
  assert.equal(departingPage.status(), "All Babyz are visiting Grandma's House.");
  assert.equal(departingPage.list.options.length, 0);
  assert.equal(departingPage.send.disabled, true);
  assert.equal(departingPage.sendAll.disabled, true);
  assert.equal(departingPage.away.options.length, 2);
  assert.equal(departingPage.bring.disabled, false);
  assert.equal(storage.getItem(HOUSE_BABY_KEY), "");
  assert.equal(storage.getItem("babyz:grandma:" + first), "1");
  assert.equal(storage.getItem("babyz:grandma:" + second), "1");
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), null);

  // Open the empty house: no active baby, quiet Grandma status, Bring Home and Adoption Center enabled.
  const empty = open();
  assert.equal(empty.status(), "All Babyz are visiting Grandma's House.");
  assert.equal(empty.list.options.length, 0);
  assert.equal(empty.list.disabled, true);
  assert.equal(empty.home.disabled, true);
  assert.equal(empty.send.disabled, true);
  assert.equal(empty.sendAll.disabled, true);
  assert.equal(empty.away.options.length, 2);
  assert.equal(empty.bring.disabled, false);
  assert.equal(empty.nodes["house-adopt-button"].disabled, false);
  assert.deepEqual(empty.files.list().map(m => [m.name, m.away, m.current]), [
    [starterName, true, false],
    [otherName, true, false],
  ]);

  // Back up and restore the empty house, plus a rooms-only backup over it.
  const {file} = await exportBabyzBackup({storage, houseFirst: first});
  const restored = memoryStorage();
  await restoreBabyzBackup({file, storage: restored, houseFirst: first});
  assert.equal(restored.getItem(HOUSE_BABY_KEY), "");
  const roomsOnly = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Attic"]])});
  await restoreBabyzBackup({file: roomsOnly.file, storage: restored, houseFirst: first});
  assert.equal(restored.getItem(HOUSE_BABY_KEY), "");

  // Bring the starter baby back home from Grandma's into the empty house.
  const emptyRestored = open(restored);
  emptyRestored.away.value = first;
  emptyRestored.bring.click();
  assert.equal(restored.getItem(HOUSE_BABY_KEY), null);
  assert.equal(restored.getItem("babyz:grandma:" + first), null);
  const backHome = open(restored);
  assert.equal(backHome.list.value, first);
  assert.equal(backHome.send.disabled, false);

  // Sending the single remaining baby at home also empties the house.
  backHome.send.click();
  assert.equal(restored.getItem(HOUSE_BABY_KEY), "");

  // Adopting a new baby from the Adoption Center in an empty house brings in the newcomer while visitors stay at Grandma's.
  const adoptInEmpty = open(restored);
  adoptInEmpty.nodes["house-adopt-name"].value = BABY_NAMES.visitor;
  adoptInEmpty.nodes["house-adopt-appearance"].value = "BRG";
  adoptInEmpty.center.submit({preventDefault() {}});
  const withNewBaby = open(restored);
  assert.equal(withNewBaby.nodes["babyz-stock-name"].value, BABY_NAMES.visitor);
  assert.equal(withNewBaby.away.options.length, 2);
});

test("live house switching closes Play Together and Rename Baby dialogs in place without reloading the page", async () => {
  const first = await sha256(authoredBaby()), storage = memoryStorage(), session = memoryStorage();
  const otherName = readBabySaveParts(authoredBaby({role: "other"})).name;
  const page = stockHouse(first);
  page.nodes["babyz-house"] = {};
  page.doc.querySelector = selector => selector === "section.house-room" ? {} : null;
  let playmatesClosed = 0, renameClosed = 0, reloads = 0;
  const playmatesDialog = page.nodes["house-playmates-dialog"] = {
    open: true,
    close() { this.open = false; playmatesClosed++; },
  };
  const renameDialog = page.nodes["house-rename-dialog"] = {
    open: true,
    addEventListener() {},
    close() { this.open = false; renameClosed++; },
  };
  let triggerPlaymatesReload = null;
  bound(page, storage, {
    session,
    reload() { reloads++; },
    bindPlaymates(_doc, {reload}) {
      triggerPlaymatesReload = reload;
      return {
        guestIds: () => [],
        flushProgress() {},
        dispose() {},
      };
    },
  });
  page.add(otherName);
  assert.equal(reloads, 0);
  assert.equal(typeof triggerPlaymatesReload, "function");
  playmatesDialog.open = true;
  triggerPlaymatesReload();
  assert.equal(playmatesDialog.open, false);
  assert.equal(playmatesClosed, 1);
  assert.equal(reloads, 0);

  renameDialog.open = true;
  page.appearance.value = "WGX";
  page.rename(otherName);
  assert.equal(renameDialog.open, false);
  assert.equal(renameClosed, 1);
  assert.equal(reloads, 0);
});
