// The babies of the Babyz storage tests (babyz-storage.test.mjs, babyz-backup.test.mjs, babyz-photos.test.mjs), built
// as PetzInfo::SaveAPet writes a save: the header with the baby's name, child type and both checksums, a body laid out as
// PetzInfoPOD::StreamOut writes it and one or two portraits (babyz/feeding.md#care-fields-in-the-save). The body is
// counted here without the care-field module: the marker, 74 packed bytes, a 0x960-byte block, then the nine brain
// values. The rest of the header and a second pfmagic2 inside the body are bytes no reader understands.
import {randomInt} from "node:crypto";

// Generate once per role so repeated saves agree. Initials keep the book order stable, and a four-byte source
// lets the save-copy test grow the name by one byte without changing the original body layout.
const letters = count => Array.from({length: count}, () => String.fromCharCode(97 + randomInt(26))).join("");
export const BABY_NAMES = Object.freeze({
  kept: "K" + letters(3) + " " + letters(4),
  other: "O" + letters(4) + " " + letters(4),
  source: letters(4),
});
export const CARE_OFFSETS = Object.freeze({lastMeal: 0x435 + 9 + 50, saved: 0x435 + 9 + 66, brains: 0x435 + 9 + 74 + 0x960});
const encoder = new TextEncoder();
const cache = encoder.encode("pfmagic1\0Linez cache with pfmagic2\0 inside a field");
// Like the page preparer, give the care reader the offset after the stages and diaper fields.
export const SPOT_LISTS = CARE_OFFSETS.brains + 36 + cache.length + 16 + 9;

function joined(...parts) {
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

const sum = bytes => bytes.reduce((total, byte) => total + byte, 0) & 0xffff;

export function authoredBaby({role = "kept", loadType = 2, brains = [99, 47, 50, 3, 4, 5, 6, 7, 12], lastMeal = 0,
  saved = 1_000_000_000, portraits = 1, bodyEnd = null, illnessData = null, diaperFlag = 0, development,
  wordMemory = [], diaperCountdown = 8400, diaperTime = 998_000_000} = {}) {
  const header = new Uint8Array(0x435).fill(0xa7);
  header.set(encoder.encode(BABY_NAMES[role] + "\0"), 2);
  const scalars = Uint8Array.from({length: 74}, (_, index) => index + 1);
  if (development) {
    const time = new DataView(scalars.buffer);
    time.setInt32(1, development.minutes, true);
    time.setInt32(5, development.days, true);
  }
  new DataView(scalars.buffer).setInt32(50, lastMeal, true);
  new DataView(scalars.buffer).setInt32(66, saved, true);
  const block = Uint8Array.from({length: 0x960}, (_, index) => index * 7 & 0xff);
  const values = new Uint8Array(36);
  brains.forEach((value, index) => new DataView(values.buffer).setInt32(4 * index, value, true));
  let body = joined(encoder.encode("pfmagic1\0"), scalars, block, values, cache);
  if (illnessData) {
    const fields = new Uint8Array(16 + 9);
    const view = new DataView(fields.buffer);
    development?.stages.forEach((stage, i) => view.setInt32(i * 4, stage, true));
    view.setInt32(16, diaperCountdown, true);
    fields[20] = diaperFlag;
    view.setInt32(21, diaperTime, true);
    const words = new Uint8Array(4 * wordMemory.length);
    wordMemory.forEach((value, i) => new DataView(words.buffer).setInt32(4 * i, value, true));
    body = joined(body, words, fields, illnessData);
  }
  // A body that ends early: a save the reader frames but whose brain values are cut off.
  if (bodyEnd !== null) body = joined(encoder.encode("pfmagic1\0"), new Uint8Array(bodyEnd - 0x435 - 9));
  const view = new DataView(header.buffer);
  view.setUint32(0x318, 0x0acb0002, true);
  view.setUint16(0x31c, 0, true);
  view.setUint16(0x31e, sum(body), true);
  view.setInt32(0x431, loadType, true);
  view.setUint16(0x31c, (sum(header.subarray(0, 0x31c)) + sum(header.subarray(0x31e))) & 0xffff, true);
  const portrait = joined(Uint8Array.of(3, 0, 0, 0), encoder.encode("dib"));
  return joined(header, body, encoder.encode("pfmagic2\0"), ...Array(portraits).fill(portrait));
}

export async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    byte => byte.toString(16).padStart(2, "0")).join("");
}

// A Storage of names and values in memory, in insertion order, as localStorage keeps them.
export function memoryStorage(entries = []) {
  const values = new Map(entries);
  return {
    values,
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}
