// Keep the player's MIDI files in one household setting. The cabinet remembers
// positions by filename, so a new song must never take another record's name.
import {MAX_RECORD_BYTES, readRecordScore} from "./record-score.mjs";

export const RECORDS_KEY = "babyz:record-library";
const MAX_FILES = 32, MAX_BYTES = 512 * 1024;
const STOCK = new Set(["Bingo", "Brahms", "Good Fellow", "London Bridge", "Mary Had",
  "Minuet G", "Old MacDonald", "Polly Wolly", "Pop Goes", "Rockabye", "Row Row",
  "Skip To", "Sonatina", "This Old Man", "Twinkle"].map(name => name.toUpperCase()));
const MIDI = /\.midi?$/i;
const UNSAFE = /[\\/:*?"<>|\x00-\x1f\x7f-\x9f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff\ufeff]/u;
const DEVICE = /^(?:CON|AUX|PRN|NUL|CONIN\$|CONOUT\$|COM[1-9]|LPT[1-9]) *(?:\.|$)/i;

function songKey(file) {
  const stem = typeof file === "string" && file.length <= 127 && MIDI.test(file) &&
    file.slice(0, file.lastIndexOf(".")).normalize("NFKC");
  if (!stem || stem !== stem.trim() || stem.startsWith(".") || stem.endsWith(".") ||
      UNSAFE.test(stem) || DEVICE.test(stem) || MIDI.test(stem)) {
    throw new Error("Give the song a filename ending in .mid or .midi, up to 127 characters without a folder.");
  }
  const key = stem.toUpperCase();
  if (STOCK.has(key)) throw new Error("The game already has a record with this name. Rename your file first.");
  return key;
}

function append(records, file, bytes) {
  const key = songKey(file);
  if (records.some(row => row.key === key)) throw new Error("A record with this name already exists.");
  if (records.length >= MAX_FILES) throw new Error("The cabinet can keep up to 32 custom records.");
  if (records.reduce((size, row) => size + row.bytes.length, bytes.length) > MAX_BYTES) {
    throw new Error("Your custom records can use up to 512 KB in total.");
  }
  readRecordScore(bytes);
  records.push({file, key, bytes});
}

function decode(data) {
  if (typeof data === "string" && data.length <= 4 * Math.ceil(MAX_RECORD_BYTES / 3)) {
    let binary;
    try {
      binary = atob(data);
    } catch {
      // Give malformed and noncanonical encodings the same refusal.
    }
    if (binary && btoa(binary) === data) return Uint8Array.from(binary, c => c.charCodeAt(0));
  }
  throw new Error("A saved MIDI file is damaged or too large.");
}

// File Manager and the cabinet can ask for the same library repeatedly.
// Retain only the most recent validated contents and never expose their buffers.
let cached;
function recordsOf(text) {
  if (text === null) return [];
  if (typeof text !== "string" || text.length > 768 * 1024) throw new Error("Invalid record library size.");
  if (cached?.text === text) return cached.records;
  let list;
  try {
    list = JSON.parse(text);
  } catch {
    throw new Error("The record library cannot be read.");
  }
  if (!Array.isArray(list) || list.length > MAX_FILES) throw new Error("Expected a list of up to 32 custom records.");
  const records = [];
  for (const row of list) {
    if (!row || Object.keys(row).length !== 2 || !Object.hasOwn(row, "file") || !Object.hasOwn(row, "data")) {
      throw new Error("A saved record is missing its filename or MIDI data.");
    }
    append(records, row.file, decode(row.data));
  }
  cached = {text, records};
  return records;
}

const copy = ({file, bytes}) => ({file, bytes: bytes.slice()});
export function readRecordLibrary(text) {
  return recordsOf(text).map(copy);
}

function serialize(records) {
  return records.length ? JSON.stringify(records.map(({file, bytes}) => {
    let binary = "";
    for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    return {file, data: btoa(binary)};
  })) : null;
}

export function sameSong(a, b) {
  return b?.length === a.length && a.every((byte, i) => byte === b[i]);
}

// Personal songs can be the player's only copy. An older household may have none.
export function mergeRecordLibraries(incoming, local) {
  if (incoming === null || incoming === local) return local;
  const records = recordsOf(incoming).slice();
  for (const {file, key, bytes} of recordsOf(local)) {
    const existing = records.find(record => record.key === key);
    if (!existing) append(records, file, bytes);
    else if (existing.file !== file || !sameSong(existing.bytes, bytes)) {
      throw new Error(`A different record named ${file} is already here. Download it and remove it before restoring.`);
    }
  }
  return serialize(records);
}

function save(storage, prior, records) {
  const text = serialize(records);
  if (storage.getItem(RECORDS_KEY) !== prior) throw new Error("The records changed. Refresh File Manager and try again.");
  if (text === null) storage.removeItem(RECORDS_KEY);
  else storage.setItem(RECORDS_KEY, text);
  cached = {text, records};
}

export function addRecord(storage, file, bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > MAX_RECORD_BYTES) throw new Error("Choose a MIDI file up to 128 KB.");
  const prior = storage.getItem(RECORDS_KEY), records = recordsOf(prior).slice();
  append(records, file, new Uint8Array(bytes));
  save(storage, prior, records);
  return copy(records.at(-1));
}

export function removeRecord(storage, file, expected) {
  const prior = storage.getItem(RECORDS_KEY), records = recordsOf(prior).slice();
  const index = records.findIndex(row => row.file === file);
  if (index === -1) throw new Error("This record is no longer in the cabinet.");
  const bytes = records[index].bytes;
  if (expected && !sameSong(bytes, expected)) {
    throw new Error("The record changed. Refresh File Manager and choose it again.");
  }
  const [removed] = records.splice(index, 1);
  save(storage, prior, records);
  return copy(removed);
}
