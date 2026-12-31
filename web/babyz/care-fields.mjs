// The care fields that eating changes in a Babyz save, read and written as tools/babyz/care_fields.py does
// (babyz/feeding.md#care-fields-in-the-save). PetzInfoPOD::StreamOut (Babyz.exe VA 0x603b72) writes the 9-byte marker
// pfmagic1 at the body's start, file offset 0x435, then 20 packed fields in 74 bytes, a 0x960-byte block and nine
// XBrain values of four bytes each (XBrain::StreamOut, 0x493426). The offsets below follow from that field table.
import {validFamiliarToys} from "./adoption-tail.mjs";
import {babySaveHeaderSum, readBabySaveParts} from "./save-copy.mjs";
import {emptySpotLists, MAX_SPRITE_KEYS, savedBabyLayout, savedPlaymates, savedToyMatrix} from "./save-layout.mjs";
import {createWardrobe} from "./clothing.mjs";

const BODY = 0x435;
const MINUTES_OUT = 0x43f, DAYS_OUT = 0x443; // POD +8 and +0xc, after the marker and one byte (0x603b7b-0x603bbb).
const LAST_MEAL_TIME = 0x470; // POD field 0x40: BabySprite::BabyJustAteSomething stores time() (0x5a1abd).
const SAVED_TIME = 0x480; // POD field 0x50: BabySprite::SavePetzInfo stores time() (0x59119f).
const BRAINS = 0xde8;
const BRAIN_COUNT = 9;
// Energy, fullness and fatness, which locomotion and a meal change, and values 3 to 6, which the illness changes
// (babyz/illness.md). The age (value 8) changes only in a validated development record. Only play can lower value 7.
const WRITABLE_BRAINS = {energy: 0, fullness: 1, fatness: 2, sickness: 3, medicine: 4, illness: 5, chickenPox: 6};

// GotPlayedWith (0x560c66) updates two clocks. Only the first interaction after
// at least a day lowers brain 7, by one step even after several days away.
const PLAY_STEP = 0x457, LAST_PLAY = 0x468, LAST_CONTACT = 0x47c, NEGLECT = BRAINS + 7 * 4;
const DAY_SECONDS = 86400;

function playRecord(view) {
  const at = view.getInt32(LAST_PLAY, true), last = view.getInt32(LAST_CONTACT, true);
  const step = view.getInt32(PLAY_STEP, true), score = view.getInt32(NEGLECT, true);
  if (at < 0 || (last !== 0 && last !== at && last !== at + 1) || step <= 0 || step > 100 || !validStrength(score)) return;
  return {at, last, step, score};
}

function setPlay(view, at, last, score) {
  view.setInt32(LAST_PLAY, at, true);
  view.setInt32(LAST_CONTACT, last, true);
  view.setInt32(NEGLECT, score, true);
}

// A download can predate the current visit. In either direction the newer record
// needs paired clocks. Each decrease needs a full day between two interactions.
// Shorter gaps can move both clocks many times without changing the score.
function replayPlay(save, copy) {
  const view = new DataView(save.buffer, save.byteOffset, save.byteLength);
  const source = playRecord(view), target = playRecord(new DataView(copy.buffer, copy.byteOffset, copy.byteLength));
  if (!source || !target || source.step !== target.step) return;
  const [first, next] = source.at <= target.at ? [source, target] : [target, source];
  if (next.at !== next.last || next.at <= Math.max(first.at, first.last) || next.score > first.score) return;
  const steps = Math.ceil((first.score - next.score) / first.step);
  if (next.at - first.at < steps * DAY_SECONDS || Math.max(0, first.score - steps * first.step) !== next.score) return;
  const end = checkedBody(save);
  setPlay(view, target.at, target.last, target.score);
  finishCopy(save, end);
}

// A prepared page has the appearance and script of one save. Accept a downloaded copy only if the
// care writer can reproduce it from that save, including both checksums and every portrait byte.
export function checkBabyCopy(original, copy, spotLists, wardrobe, memory, writableWords, currentOutfit) {
  const before = readCareFields(original), after = readCareFields(copy);
  const fields = {};
  for (const [name, i] of Object.entries(WRITABLE_BRAINS)) {
    if (after.brains[i] !== before.brains[i]) fields[name] = after.brains[i];
  }
  for (const name of ["lastMealTime", "savedTime"]) {
    if (after[name] !== before[name]) fields[name] = after[name];
  }
  const care = readSavedCare(copy, spotLists);
  let save = editCareFields(original, fields, spotLists, care ?? {});
  if (care) replayPlay(save, copy);
  // Reproduce just the strengths at the original offsets. The final comparison also checks every
  // token id, count and phoneme, even when this room has no dictionary.
  if (memory?.length) save = memory.write(save, memory.read(copy), writableWords);
  const clothes = wardrobe?.read(copy);
  const matches = expected => expected?.length === copy.length && expected.every((byte, i) => copy[i] === byte);
  if (!matches(clothes ? wardrobe.dress(save, clothes) : save)) {
    throw new Error("This file belongs to a different baby or has other edits. Choose a copy downloaded from this page.");
  }
  // A partial download omits some browser choices. Keep them only in the
  // browser and require the combined outfit to produce the same download.
  if (wardrobe?.preview) {
    const merged = clothes && wardrobe.merge(clothes, currentOutfit);
    if (!merged || !matches(wardrobe.dress(save, merged))) return {...care, save};
    return {...care, clothes: merged, save};
  }
  // Keep the outfit in the existing browser setting. A room without a full wardrobe can read the same care record.
  return clothes ? {...care, clothes, save} : care;
}

function checkedBody(bytes) {
  const {bodyEnd} = readBabySaveParts(bytes);
  if (bodyEnd < BRAINS + 4 * BRAIN_COUNT) throw new Error("The Babyz body ends before its brain values.");
  return bodyEnd;
}

// The preparer supplies the first list offset only for a fully parsed save. PetzInfo::StreamOut
// (0x601419-0x6014e9) writes two counted lists of integers, then 33 bytes starting with the load
// count and the illness flag. A baby can have a flag before it has any spots (babyz/illness.md).
function careOffsets(view, end, at) {
  if (!Number.isSafeInteger(at) || at < BRAINS + 4 * BRAIN_COUNT + 9 || at + 8 + 33 > end) return null;
  const sizes = at + 4, sizeCount = view.getUint32(at, true);
  const paints = sizes + 4 * sizeCount + 4;
  if (paints + 33 > end) return null;
  const paintCount = view.getUint32(paints - 4, true);
  const sick = paints + 4 * paintCount + 4;
  if (sick + 29 > end || view.getUint8(sick) > 1) return null;
  if (sizeCount !== 17 || paintCount < 17) return {sick};
  let previous = -1;
  for (let i = 0; i < 17; i++) {
    const size = view.getInt32(sizes + i * 4, true), paint = view.getInt32(paints + i * 4, true);
    if (!size || size === -0x80000000 || paint <= previous) return {sick};
    previous = paint;
  }
  return {sick, sizes};
}

export const validStrength = n => Number.isInteger(n) && n >= 0 && n <= 100;

// BabyTalkWordMemory::StreamOut (0x5997dc) writes the number of tokens and, for each, the id,
// strength and a counted list of phonemes. The preparer supplies the start after a complete read.
// The list ends immediately before the four development stages and nine diaper bytes.
export function nativeWordMemory(original, at, spotLists) {
  const end = spotLists - 25;
  if (!Number.isSafeInteger(at) || at < BRAINS + BRAIN_COUNT * 4 || !Number.isSafeInteger(end) ||
      at + 4 > end || end > checkedBody(original)) return null;
  const view = new DataView(original.buffer, original.byteOffset, original.byteLength);
  const count = view.getUint32(at, true), slots = [];
  at += 4;
  for (let i = 0; i < count; i++) {
    if (at + 12 > end) return null;
    const id = view.getInt32(at, true), size = view.getUint32(at + 8, true);
    if (id < 0 || !validStrength(view.getInt32(at + 4, true)) || !size || at + 12 + 4 * size > end) return null;
    const phonemes = [];
    slots.push({id, phonemes, offset: at + 4});
    at += 12;
    for (let j = 0; j < size; j++, at += 4) {
      const phoneme = view.getUint32(at, true);
      if (phoneme >= 22) return null;
      phonemes.push(phoneme);
    }
  }
  if (at !== end) return null;
  function read(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return slots.map(({id, phonemes, offset}) => [id, phonemes, view.getInt32(offset, true)]);
  }
  function write(bytes, words, writable) {
    const copy = new Uint8Array(bytes), view = new DataView(copy.buffer);
    for (const [i, slot] of slots.entries()) {
      if (writable && !writable.has(i)) continue;
      const [id, phonemes, strength] = words[i];
      if (id !== slot.id || phonemes !== slot.phonemes || !validStrength(strength)) {
        throw new Error("Invalid saved word strength.");
      }
      view.setInt32(slot.offset, strength, true);
    }
    return finishCopy(copy, checkedBody(bytes));
  }
  return {length: slots.length, read, write};
}

// The original initializes a baby's entire vocabulary on first use. A list of
// just the practised words would suppress the rest of the dictionary on load.
export function encodeWordMemory(words) {
  const length = words.reduce((n, [, sounds]) => n + 3 + sounds.length, 1);
  const bytes = new Uint8Array(length * 4), view = new DataView(bytes.buffer);
  let at = 0;
  function add(n) {
    view.setInt32(at, n, true);
    at += 4;
  }
  add(words.length);
  for (const [id, sounds, strength] of words) {
    if (!Number.isInteger(id) || id < 0 || id > 0x7fffffff || !validStrength(strength) ||
        !sounds.length || !sounds.every(n => Number.isInteger(n) && n >= 0 && n < 22)) {
      throw new Error("Invalid Babyz vocabulary.");
    }
    add(id);
    add(strength);
    add(sounds.length);
    sounds.forEach(add);
  }
  return bytes;
}

// Append new pronunciations after the original rows. Restore removes just that addition
// before checkBabyCopy compares the original words and the rest of the file.
export function transferFirstWords(bytes, layout, words, limit, prefix = 0) {
  const start = layout.wordsAt, end = layout.spotLists - 25;
  const memory = nativeWordMemory(bytes, start, layout.spotLists);
  if (!memory || prefix > memory.length || (memory.length === prefix) === (words.length === 0)) return null;
  const rows = prefix ? memory.read(bytes).slice(0, prefix).concat(words) : words;
  return replaceRecord(bytes, start, end, encodeWordMemory(rows), limit);
}

function replaceRecord(bytes, start, end, record, limit) {
  const delta = record.length - (end - start);
  if (bytes.length + delta > limit) return null;
  const copy = new Uint8Array(bytes.length + delta);
  copy.set(bytes.subarray(0, start));
  copy.set(record, start);
  copy.set(bytes.subarray(end), start + record.length);
  return finishCopy(copy, checkedBody(bytes) + delta);
}

// SetChickenPoxLevel (0x597e0d–0x597e6e) keeps negative paint diameters
// and their paint numbers in order. A positive size makes a spot visible.
function newSpotLists(bytes, stock, spots) {
  if (stock?.marks?.length !== 17 || typeof spots !== "string" || !/^[01]{17}$/.test(spots)) return null;
  const at = emptySpotLists(bytes, stock.record);
  if (at === null || readSavedCare(bytes, at)?.illness.spots !== null) return null;
  const paints = (1 + 17) * 4;
  const lists = new Uint8Array(2 * paints), view = new DataView(lists.buffer);
  view.setInt32(0, 17, true);
  view.setInt32(paints, 17, true);
  for (const [i, [paint, size]] of stock.marks.entries()) {
    if (!Number.isInteger(size) || size >= 0 || size <= -0x80000000) return null;
    view.setInt32(4 + 4 * i, spots[i] === "1" ? -size : size, true);
    view.setInt32(paints + 4 + 4 * i, paint, true);
  }
  return {at, lists};
}

export function transferNewSpots(bytes, stock, spots, limit) {
  if (!Number.isSafeInteger(limit)) return null;
  const added = newSpotLists(bytes, stock, spots);
  return added && replaceRecord(bytes, added.at, added.at + 8, added.lists, limit);
}

// A new vocabulary may also have moved the lists. Read their position from
// the copy, then reproduce every byte from the original appearance and signs.
export function restoreNewSpots(original, copy, stock) {
  if (!stock || copy.length < original.length + 2 * 17 * 4) return null;
  const at = savedBabyLayout(copy)?.spotLists;
  const spots = readSavedCare(copy, at)?.illness.spots;
  const added = spots && newSpotLists(original, stock, spots);
  if (!added || !added.lists.every((value, i) => value === copy[at + i])) return null;
  return {copy: replaceRecord(copy, at, at + added.lists.length, new Uint8Array(8), copy.length), spots};
}

// LearnAboutSprite connects a fresh key to goal 20000 (0x5b56bb). Append
// equal indices to both lists, then a zero score and this copy's save time.
// Copy older connections verbatim, including scores for other goals.
function withIntroductions(matrix, added, bytes) {
  const {start, data, toys, links, goalsAt, introduction, values, times} = matrix;
  const time = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getInt32(SAVED_TIME, true);
  if (time < 0 || matrix.count + added.length > MAX_SPRITE_KEYS ||
      !validFamiliarToys(toys.concat(added)) || added.includes(100)) return null;
  const record = new Uint8Array(data.length + added.length * 38), view = new DataView(record.buffer);
  let offset = 0, shift = 0;
  function grow(countAt, count, insertAt, width, write) {
    const at = insertAt - start;
    record.set(data.subarray(offset, at), offset + shift);
    view.setUint32(countAt - start + shift, count + added.length, true);
    for (const [i, kind] of added.entries()) {
      write(at + shift, i, kind);
      shift += width;
    }
    offset = at;
  }
  grow(start, matrix.count, goalsAt, 26, (at, i, kind) => {
    view.setUint32(at, 1, true);
    view.setUint32(at + 4, links + i, true);
    view.setInt16(at + 24, kind, true);
  });
  grow(introduction.at, introduction.size, introduction.id, 4, (at, i) => view.setUint32(at, links + i, true));
  grow(values - 4, links, times - 4, 4, at => view.setInt32(at, 0, true));
  grow(times - 4, links, matrix.end - 4, 4, at => view.setInt32(at, time, true));
  record.set(data.subarray(offset), offset + shift);
  return record;
}

export function transferFamiliarToys(bytes, familiar, limit) {
  if (!Number.isSafeInteger(limit) || bytes.length > limit || !validFamiliarToys(familiar)) return null;
  const matrix = savedToyMatrix(bytes);
  if (!matrix) return null;
  const known = new Set([100, ...matrix.toys]);
  const added = familiar.filter(id => !known.has(id));
  if (!added.length) return bytes;
  const record = withIntroductions(matrix, added, bytes);
  return record && replaceRecord(bytes, matrix.start, matrix.end, record, limit);
}

// Normalize the matrix before the optional vocabulary. A longer copy can contain
// both. Only checkBabyCopy can accept the rest of the file, including its portraits.
export function restoreFamiliarToys(original, copy) {
  const unchanged = {copy, familiar: null};
  if (copy.length <= original.length) return unchanged;
  const before = savedToyMatrix(original), after = savedToyMatrix(copy);
  if (!before || !after || after.toys.length <= before.toys.length ||
      copy.length - original.length < after.data.length - before.data.length) return unchanged;
  const familiar = after.toys.slice(before.toys.length);
  const expected = withIntroductions(before, familiar, copy);
  if (!expected || expected.length !== after.data.length || !expected.every((value, i) => value === after.data[i])) return unchanged;
  return {copy: replaceRecord(copy, after.start, after.end, before.data, copy.length), familiar};
}

// SetRelationshipValueToOtherBaby (0x57e054) introduces a partner. Greetings
// change only the time (+16). A hit appends a separate zero-time row (0x578c8e).
function meetingRecords(table, ids, desired) {
  const updates = [], changes = new Map();
  let introductions = 0, hits = 0, matched = 0;
  for (const [uuid, id] of ids) {
    const entry = desired(uuid, id);
    if (!entry || !Number.isInteger(entry.lastInteraction) || entry.lastInteraction < 0 ||
        entry.lastInteraction > 0x7fffffff || !Number.isInteger(entry.value) || entry.value < 0 || entry.value > 100) continue;
    const row = table.find(uuid), old = row?.entry;
    if (!row || row.invalidThrow || (old && entry.value !== old.value)) continue;
    const hit = entry.lastThrow !== old?.lastThrow;
    if (hit && entry.lastThrow !== 0) continue;
    matched++;
    if (!hit && old?.lastInteraction === entry.lastInteraction) continue;
    changes.set(id, entry);
    updates.push({row, entry, hit});
    if (!old) introductions++;
    if (hit) hits++;
  }
  const {data, split} = table, offset = split + 24 * introductions;
  const bytes = new Uint8Array(data.length + 24 * (introductions + hits)), view = new DataView(bytes.buffer);
  bytes.set(data.subarray(0, split));
  bytes.set(data.subarray(split), offset);
  view.setUint32(0, view.getUint32(0, true) + introductions, true);
  view.setUint32(offset, view.getUint32(offset, true) + hits, true);
  let at = split, next = bytes.length - 24 * hits;
  for (const {row, entry, hit} of updates) {
    if (row.entry) view.setInt32(row.offset - table.start + 16, entry.lastInteraction, true);
    else {
      bytes.set(row.key, at);
      view.setInt32(at + 16, entry.lastInteraction, true);
      view.setInt32(at + 20, entry.value, true);
      at += 24;
    }
    if (hit) {
      bytes.set(row.key, next);
      next += 24;
    }
  }
  return {bytes, changes, matched};
}

export function transferPlaymates(bytes, ids, meetings, limit) {
  const table = Number.isSafeInteger(limit) && bytes.length <= limit && savedPlaymates(bytes);
  if (!table) return {bytes, partial: true};
  const record = meetingRecords(table, ids, (_, id) => meetings.get(id));
  const copy = replaceRecord(bytes, table.start, table.end, record.bytes, limit);
  return {bytes: copy ?? bytes, partial: !copy || record.matched !== meetings.size};
}

// Reproduce both lists before removing them from a temporary copy. An unchanged
// table is not a request to forget meetings held only in browser storage.
export function restorePlaymates(original, copy, getIds) {
  const before = savedPlaymates(original), after = savedPlaymates(copy);
  if (!before || !after || (before.data.length === after.data.length &&
      before.data.every((byte, i) => byte === after.data[i]))) return {copy};
  const record = meetingRecords(before, getIds(), uuid => after.find(uuid)?.entry);
  if (record.bytes.length !== after.data.length || record.bytes.some((byte, i) => byte !== after.data[i])) {
    throw new Error("The playmate list belongs to a different baby or has other edits.");
  }
  return {copy: replaceRecord(copy, after.start, after.end, before.data, copy.length), changes: record.changes};
}

// BehaviorDescriptor streams the live entries (0x5ba0dc–0x5ba0f5).
// DataValue::StreamOut updates the adjustment before writing it, never the deadline.
export function validTraitDrifts(rows, values) {
  return rows && Array.isArray(values) && rows.length === values.length && rows.every(({drift}, i) =>
    Number.isInteger(values[i]) && values[i] >= Math.min(0, drift) && values[i] <= Math.max(0, drift));
}

function writeDrifts(bytes, rows, values) {
  const copy = new Uint8Array(bytes), view = new DataView(copy.buffer);
  rows.forEach(({at}, i) => view.setInt32(at, values[i], true));
  return finishCopy(copy, checkedBody(bytes));
}

export function transferTraitDrifts(bytes, values) {
  const rows = savedBabyLayout(bytes)?.driftRows;
  return validTraitDrifts(rows, values) ? writeDrifts(bytes, rows, values) : bytes;
}

// After variable-length additions have been separated, put back only the
// original adjustments. checkBabyCopy still compares the entire normalized file.
export function restoreTraitDrifts(original, copy) {
  const rows = savedBabyLayout(original)?.driftRows;
  if (!rows || copy.length !== original.length) return {copy};
  const view = new DataView(copy.buffer, copy.byteOffset, copy.byteLength);
  const drifts = rows.map(({at}) => view.getInt32(at, true));
  if (!validTraitDrifts(rows, drifts)) return {copy};
  return {copy: writeDrifts(copy, rows, rows.map(row => row.drift)), drifts};
}

export function validFoodChoice(concept) {
  return Number.isInteger(concept) && (concept === -1 || concept >= 108 && concept <= 116);
}

// Older houses saved just the concept. A new draw keeps the pair in one setting.
export function validFoodPreference(value) {
  return validFoodChoice(value) || (validFoodChoice(value?.concept) && Object.keys(value).length === 2 &&
    Number.isInteger(value.time) && value.time >= 0 && value.time <= 0x7fffffff);
}

export function validToyChoice(choice) {
  return Number.isInteger(choice?.concept) && (choice.concept === -1 || choice.concept >= 88 && choice.concept <= 107) &&
    Number.isSafeInteger(choice.time) && choice.time >= 0;
}

// PetzInfo::StreamOut writes the toy and food with separate times after the initial fatness.
// PickNewFavoriteCurrentFood stores +0x95490 and +0x95494 even on a repeat (0x58fb11–0x58fb37).
function savedFavorites(view, sick) {
  const toy = {concept: view.getInt32(sick + 5, true), time: view.getInt32(sick + 9, true)};
  const food = view.getInt32(sick + 13, true), time = view.getInt32(sick + 17, true);
  return {favoriteToy: validToyChoice(toy) ? toy : null, favoriteFood: validFoodChoice(food) ? food : null,
    favoriteFoodTime: validFoodChoice(food) && time >= 0 ? time : null};
}

export const validAge = age => Number.isInteger(age) && age >= 0 && age <= 100;
export const validVisits = visits => Number.isInteger(visits) && visits >= 0 && visits <= 0x7fffffff;

export function validDevelopment(value) {
  return Array.isArray(value?.stages) && value.stages.length === 4 &&
    [0, 1, 2, 3].every(i => Number.isInteger(value.stages[i]) && value.stages[i] >= 0 && value.stages[i] <= 9) &&
    [value.minutes, value.days].every(n => Number.isInteger(n) && n >= 0 && n <= 0x7fffffff);
}

// PetzInfo::StreamOut writes four stages after word memory, immediately before nine diaper bytes
// and the spot lists (0x60138e-0x601419). Only a fully parsed body supplies that offset.
function savedDevelopment(view, spotLists) {
  if (spotLists - 25 < BRAINS + 4 * BRAIN_COUNT) return null;
  const stages = Array.from({length: 4}, (_, i) => view.getInt32(spotLists - 25 + 4 * i, true));
  const value = {stages, minutes: view.getInt32(MINUTES_OUT, true), days: view.getInt32(DAYS_OUT, true)};
  return validDevelopment(value) ? value : null;
}

// SetDiaperStatus draws at most 90 minutes of 14 updates per second. The following time
// is time() at the last dirty diaper, still present after the diaper is changed.
export function validDiaperClock(clock) {
  return Number.isInteger(clock?.countdown) && clock.countdown >= 0 && clock.countdown <= 90 * 840 &&
    Number.isInteger(clock.time) && clock.time >= 0 && clock.time <= 0x7fffffff;
}

function savedDiaperClock(view, spotLists) {
  const clock = {countdown: view.getInt32(spotLists - 9, true), time: view.getInt32(spotLists - 4, true)};
  return view.getUint8(spotLists - 5) <= 1 && validDiaperClock(clock) ? clock : null;
}

export function readSavedCare(bytes, spotLists) {
  if (spotLists === undefined) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at = careOffsets(view, checkedBody(bytes), spotLists);
  if (!at) return null;
  // A dirty flag lies between the countdown and time immediately before the lists (0x6013d8-0x601410).
  const flag = bytes[spotLists - 5];
  const age = view.getInt32(BRAINS + 8 * 4, true), visits = view.getInt32(at.sick - 4, true);
  const spots = at.sizes ? Array.from({length: 17}, (_, i) =>
    view.getInt32(at.sizes + i * 4, true) > 0 ? "1" : "0").join("") : null;
  return {diaper: flag <= 1 ? flag : null, diaperClock: savedDiaperClock(view, spotLists),
          illness: {sick: Boolean(bytes[at.sick]), spots},
          age: validAge(age) ? age : null, visits: validVisits(visits) ? visits : null,
          development: savedDevelopment(view, spotLists), ...savedFavorites(view, at.sick)};
}

export function readCareFields(bytes) {
  checkedBody(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const brains = Array.from({length: BRAIN_COUNT}, (_, index) => view.getInt32(BRAINS + 4 * index, true));
  return {energy: brains[0], fullness: brains[1], fatness: brains[2], age: brains[8], brains,
    lastMealTime: view.getInt32(LAST_MEAL_TIME, true), savedTime: view.getInt32(SAVED_TIME, true)};
}

function checkChanges(changes) {
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    if (name === "lastMealTime" || name === "savedTime") {
      if (!Number.isInteger(value) || value < 0 || value > 0x7fffffff) {
        throw new Error(`The ${name === "savedTime" ? "save time" : "last meal time"} must be a whole number of seconds from 0 to 2147483647.`);
      }
    } else if (Object.hasOwn(WRITABLE_BRAINS, name)) {
      // XBrain::SetVal keeps 0-100 (0x492f8a-0x492f9d); the stream reader copies any value unchecked.
      if (!Number.isInteger(value) || value < 0 || value > 100) {
        throw new Error(`The ${name} must be a whole number from 0 to 100.`);
      }
    } else {
      throw new Error(`The ${name} is not a care field of the save.`);
    }
  }
}

// Code adoptions keep the same editable values without manufacturing a .baby body or portraits.
export function adoptionFields(care) {
  if (!care || !["savedTime", "lastMealTime", ...Object.keys(WRITABLE_BRAINS)].every(key => Number.isInteger(care[key]))) {
    throw new Error("The adoption has incomplete care fields.");
  }
  checkChanges(care);
  const brains = [];
  for (const [name, index] of Object.entries(WRITABLE_BRAINS)) brains[index] = care[name];
  return {...care, brains};
}

// A copy with the given fields ({energy, fullness, fatness, sickness, medicine, illness, chickenPox, lastMealTime,
// savedTime}, each optional) and both checksums updated. For a prepared save with illness data,
// SetChickenPoxLevel changes just the sign of each existing spot size (0x598028-0x5982ee).
export function editCareFields(bytes, changes, spotLists,
                               {illness, diaper, diaperClock, favoriteFood, favoriteFoodTime, favoriteToy,
                                development, age, visits, playedAt} = {}) {
  const bodyEnd = checkedBody(bytes);
  const copy = new Uint8Array(bytes);
  const view = new DataView(copy.buffer);
  checkChanges(changes);
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    const at = name === "savedTime" ? SAVED_TIME : name === "lastMealTime" ? LAST_MEAL_TIME : BRAINS + 4 * WRITABLE_BRAINS[name];
    view.setInt32(at, value, true);
  }
  const at = spotLists === undefined ? null : careOffsets(view, bodyEnd, spotLists);
  if (at && Number.isInteger(playedAt) && playedAt <= 0x7fffffff) {
    const prior = playRecord(view);
    if (prior && playedAt > Math.max(prior.at, prior.last)) {
      const credit = playedAt - prior.at >= DAY_SECONDS ? prior.step : 0;
      setPlay(view, playedAt, playedAt, Math.max(0, prior.score - credit));
    }
  }
  if (at && age != null && validAge(view.getInt32(BRAINS + 8 * 4, true))) {
    if (!validAge(age)) throw new Error("Invalid saved age.");
    view.setInt32(BRAINS + 8 * 4, age, true);
  }
  // PetzInfo::StreamOut writes the visit count at +0x9547c just before the illness flag.
  if (at && visits != null && validVisits(view.getInt32(at.sick - 4, true))) {
    if (!validVisits(visits)) throw new Error("Invalid saved visit count.");
    view.setInt32(at.sick - 4, visits, true);
  }
  if (at && development != null && savedDevelopment(view, spotLists)) {
    if (!validDevelopment(development)) throw new Error("Invalid development stages or time out.");
    view.setInt32(MINUTES_OUT, development.minutes, true);
    view.setInt32(DAYS_OUT, development.days, true);
    development.stages.forEach((stage, i) => view.setInt32(spotLists - 25 + i * 4, stage, true));
  }
  if (at && (favoriteFood != null || favoriteToy != null)) {
    const original = savedFavorites(view, at.sick);
    if (favoriteFood != null && original.favoriteFood !== null) {
      if (!validFoodChoice(favoriteFood)) throw new Error("Invalid saved food choice.");
      view.setInt32(at.sick + 13, favoriteFood, true);
      if (favoriteFoodTime != null && original.favoriteFoodTime != null) {
        if (!validFoodPreference({concept: favoriteFood, time: favoriteFoodTime})) throw new Error("Invalid saved food time.");
        view.setInt32(at.sick + 17, favoriteFoodTime, true);
      }
    }
    if (favoriteToy != null && original.favoriteToy !== null) {
      if (!validToyChoice(favoriteToy) || favoriteToy.time > 0x7fffffff) throw new Error("Invalid saved toy choice.");
      view.setInt32(at.sick + 5, favoriteToy.concept, true);
      view.setInt32(at.sick + 9, favoriteToy.time, true);
    }
  }
  if (at && diaperClock != null && savedDiaperClock(view, spotLists)) {
    if (!validDiaperClock(diaperClock)) throw new Error("Invalid saved diaper countdown or time.");
    view.setInt32(spotLists - 9, diaperClock.countdown, true);
    view.setInt32(spotLists - 4, diaperClock.time, true);
  }
  if (at && diaper != null && bytes[spotLists - 5] <= 1) {
    if (diaper !== 0 && diaper !== 1) throw new Error("Invalid saved diaper flag.");
    copy[spotLists - 5] = diaper;
  }
  if (at && illness) {
    const {sick, spots} = illness;
    if (typeof sick !== "boolean" || (spots !== null && !/^[01]{17}$/.test(spots))) {
      throw new Error("Invalid Babyz illness or spot visibility.");
    }
    copy[at.sick] = Number(sick);
    if (at.sizes && spots !== null) {
      for (let i = 0; i < 17; i++) {
        const pos = at.sizes + i * 4, size = Math.abs(view.getInt32(pos, true));
        view.setInt32(pos, spots[i] === "1" ? size : -size, true);
      }
    }
  }
  return finishCopy(copy, bodyEnd);
}

function finishCopy(copy, bodyEnd) {
  const view = new DataView(copy.buffer);
  let sum = 0;
  for (let at = BODY; at < bodyEnd; at++) sum += copy[at];
  view.setUint16(0x31e, sum & 0xffff, true);
  view.setUint16(0x31c, babySaveHeaderSum(copy), true);
  // A pfmagic2 inside the body could now meet the new checksum first and cut the body short.
  if (readBabySaveParts(copy).bodyEnd !== bodyEnd) throw new Error("The edited Babyz body no longer frames its portraits.");
  return copy;
}

// Clothing::SaveClothingSpec (0x441a26) stores a kind, a 64-byte module path and a 128-byte CLZ path in each slot.
// Only the first baby's verified slots and two remembered names are transferable (babyz/clothing.md).
export function nativeWardrobe(original, spotLists, offsets, garments, allowPartial = false) {
  const [slots, names] = offsets.split(",").map(Number), end = checkedBody(original), size = 196;
  if (!Number.isInteger(slots) || !Number.isInteger(names) || slots < BRAINS + 4 * BRAIN_COUNT ||
      slots + 21 * size > spotLists - 25 || names < spotLists + 65 || names + 256 > end) return null;
  if (original.subarray(slots, slots + size).some(Boolean)) return null; // Slot zero is reserved.
  const module = name => `\\Resource\\Clothes\\${name}.clo`;
  const description = art => `\\Art\\Sprites\\Toyz\\${art}\\${art}.clz`;
  const modules = new Map(Object.keys(garments).map(name => [module(name), name]));
  const text = (bytes, start, width) => {
    const field = bytes.subarray(start, start + width), stop = field.indexOf(0);
    return stop < 0 ? null : String.fromCharCode(...field.subarray(0, stop));
  };
  const matches = (name, kind) => name === "" || (Object.hasOwn(garments, name) && garments[name].kind === kind);
  function checked(state) {
    if (!matches(state.diaper, 1) || !matches(state.socks, 7)) return null;
    const wardrobe = createWardrobe({garments, worn: []}, 0);
    // A jumper can displace other pieces during dressing. Reject incompatible sets instead of losing a piece.
    if (!wardrobe.wear(state) || wardrobe.state().worn.length !== state.worn.length) return null;
    // The bath replaces lower clothes with all three installed pieces. A partial suit is not transferable.
    if (wardrobe.suited() && (wardrobe.diapered() || state.worn.filter(name => garments[name].kind >= 18).length !== 3)) {
      return null;
    }
    return wardrobe;
  }
  function read(bytes, unavailable) {
    const state = {worn: [], diaper: text(bytes, names, 128), socks: text(bytes, names + 128, 128)};
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let kind = 1; kind <= 20; kind++) {
      const at = slots + kind * size;
      if (!bytes.subarray(at, at + size).some(Boolean)) continue;
      const path = text(bytes, at + 4, 64), art = text(bytes, at + 68, 128);
      // LoadClothingSpec skips an empty path (0x4416c9). Protect that slot as unavailable.
      // Both strings must still terminate inside their own fields.
      if (path === null || art === null || view.getInt32(at, true) !== kind) return null;
      const name = modules.get(path);
      if (!name || garments[name].kind !== kind || art !== description(garments[name].art)) {
        // LoadClothingSpec reports an unavailable garment and tries the next
        // slot (0x4417c4–0x4417f4). Keep the bubble suit indivisible.
        if (!unavailable || kind >= 18) return null;
        unavailable.add(kind);
        continue;
      }
      state.worn.push(name);
    }
    if (unavailable) {
      for (const [field, kind] of [["diaper", 1], ["socks", 7]]) {
        if (state[field] && !matches(state[field], kind)) {
          unavailable.add(kind);
          state[field] = "";
        }
      }
    }
    return checked(state) ? state : null;
  }
  const missing = new Set();
  const before = read(original, allowPartial ? missing : null);
  if (!before) return null;
  // IsBeingWorn (0x440afb) checks accessories 8–17 by their own kind. The
  // other clothes can displace one another or the suit and recall earlier names.
  const keepClothes = [...missing].some(kind => kind <= 7);
  const transferable = kind => !missing.has(kind) && (!keepClothes || (kind >= 8 && kind <= 17));
  // InitBabySprite (0x585d1b) removes the suit on load. Match the live drawing for the next download,
  // leaving the browser setting alone until someone changes the clothes.
  function afterLoad(state) {
    const wardrobe = checked(state ?? before);
    if (!wardrobe?.suited()) return state;
    wardrobe.need();
    return wardrobe.diapered() ? wardrobe.state() : null;
  }
  function dress(save, state) {
    if (!checked(state)) return null;
    const copy = save.slice();
    // The prepared catalog contains only ASCII paths that fit, including their terminating NUL.
    const write = (at, value) => copy.set(new TextEncoder().encode(value + "\0"), at);
    for (let kind = 1; kind <= 20; kind++) {
      if (!transferable(kind)) continue;
      const sameKind = name => garments[name].kind === kind;
      const name = state.worn.find(sameKind);
      if (name === before.worn.find(sameKind)) continue;
      const at = slots + kind * size;
      copy.fill(0, at, at + size);
      if (!name) continue;
      copy[at] = kind;
      write(at + 4, module(name));
      write(at + 68, description(garments[name].art));
    }
    // DropOnChrz and RunClicks copy a NUL-terminated name. Bytes past the terminator stay intact.
    if (!keepClothes && state.diaper !== before.diaper) write(names, state.diaper);
    if (!keepClothes && state.socks !== before.socks) write(names + 128, state.socks);
    return finishCopy(copy, end);
  }
  if (missing.size) {
    const preview = afterLoad(before);
    if (!preview) return null;
    const notice = (keepClothes ?
      "Only changes to available accessories travel in the .baby file. The original clothes, diaper, socks and " +
      "bubble suit stay as saved." :
      "Unavailable accessories stay as saved in the .baby file. Changes to the other clothes travel with the baby.") +
      " Back Up keeps the full browser outfit.";
    const restoreNotice = (keepClothes ?
      "This restores only the available accessories. Your other clothes, bubble suit, last diaper and socks stay here." :
      "This restores the available accessories, body clothes, bubble suit, last diaper and socks.") +
      ([...missing].some(kind => kind >= 8) ?
        " Your choices for accessory slots with unavailable garments stay as they are." : "");
    function merge(state, current) {
      if (!current || !checked(current)) return null;
      // Keep the drawing order of pieces that stay on. Add new ones in file order.
      const worn = current.worn.filter(name => !transferable(garments[name].kind) || state.worn.includes(name));
      for (const name of state.worn) {
        if (transferable(garments[name].kind) && !worn.includes(name)) worn.push(name);
      }
      const {diaper, socks} = keepClothes ? current : state;
      return {worn, diaper, socks};
    }
    // Restore reads a proposed copy with a fresh set. Only the original can
    // decide which slots the writer may change for the full byte comparison.
    return {preview, notice, restoreNotice, read: bytes => read(bytes, new Set()), dress, merge};
  }
  return {read, afterLoad, dress};
}
