import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {addRecord, readRecordLibrary, RECORDS_KEY, removeRecord} from "../../web/babyz/record-library.mjs";
import {song} from "./midi-fixture.mjs";
import {memoryStorage} from "./kept-baby-fixture.mjs";

const row = (file, bytes = song()) => ({file, data: Buffer.from(bytes).toString("base64")});
const read = storage => readRecordLibrary(storage.getItem(RECORDS_KEY));

test("records keep their order, original filename and MIDI bytes without sharing writable buffers", () => {
  const storage = memoryStorage(), bytes = song();
  assert.deepEqual(read(storage), []);
  const first = addRecord(storage, "First.MID", bytes);
  bytes.fill(0);
  first.bytes.fill(0);
  const opened = read(storage);
  opened[0].file = "Changed.mid";
  opened[0].bytes.fill(0);
  addRecord(storage, "Second.midi", song(73));
  assert.deepEqual(read(storage), [{file: "First.MID", bytes: song()}, {file: "Second.midi", bytes: song(73)}]);
  assert.deepEqual(JSON.parse(storage.getItem(RECORDS_KEY)), [row("First.MID"), row("Second.midi", song(73))]);
  assert.deepEqual(removeRecord(storage, "First.MID"), {file: "First.MID", bytes: song()});
  assert.deepEqual(read(storage), [{file: "Second.midi", bytes: song(73)}]);
  removeRecord(storage, "Second.midi");
  assert.equal(storage.getItem(RECORDS_KEY), null);
});

test("every built-in song name is reserved across case and both MIDI extensions", () => {
  const manifest = JSON.parse(readFileSync(new URL("../../tools/babyz/assets/stock.json", import.meta.url), "utf8"));
  const files = manifest.filter(item => item.tree.startsWith("songs/")).map(item => item.tree.slice(6));
  assert.equal(files.length, 15);
  const storage = memoryStorage();
  for (const file of files) {
    assert.throws(() => addRecord(storage, file.toUpperCase(), song()), /game already/);
    assert.throws(() => readRecordLibrary(JSON.stringify([row(file + "i")])), /game already/);
  }
  assert.equal(storage.getItem(RECORDS_KEY), null);
});

test("paths, reserved names, normalized collisions and invalid scores leave the library unchanged", () => {
  const storage = memoryStorage();
  addRecord(storage, "Café.mid", song());
  const prior = storage.getItem(RECORDS_KEY);
  for (const file of [null, "a/b.mid", "..\\b.mid", "folder\\inner/song.mid", "C:song.mid", "a／b.mid",
    ".mid", "a.mid.mid", "a.mid ", " a.mid", "a .mid", "con.mid", "LPT1.mix.mid", "a\0.mid", "a.wav", "a".repeat(124) + ".mid"]) {
    assert.throws(() => addRecord(storage, file, song()), /filename/);
  }
  for (const name of ["CAFÉ.midi", "Cafe\u0301.mid", "Ｃafé.MID"]) {
    assert.throws(() => addRecord(storage, name, song()), /already exists/);
  }
  assert.throws(() => addRecord(storage, "No notes.mid", new Uint8Array(32)), /MIDI/);
  assert.throws(() => removeRecord(storage, "Missing.mid"), /no longer/);
  assert.equal(storage.getItem(RECORDS_KEY), prior);
});

test("damaged and ambiguous saved entries cannot be replaced by adding or deleting a song", () => {
  const good = row("Music.mid");
  for (const text of ["[", "null", "{}", "[null]", JSON.stringify([good, {...good, file: "Music.midi"}]),
    JSON.stringify([{...good, extra: false}]), JSON.stringify([good, row("new.mid", new Uint8Array(30))]),
    JSON.stringify([{...good, data: good.data + "\n"}]), JSON.stringify([row("../unsafe.mid")]),
    JSON.stringify([{file: "blank.mid", data: "?"}])]) {
    const storage = memoryStorage([[RECORDS_KEY, text]]);
    assert.throws(() => read(storage));
    assert.throws(() => addRecord(storage, "New.mid", song()));
    assert.throws(() => removeRecord(storage, good.file));
    assert.equal(storage.getItem(RECORDS_KEY), text);
  }
});

test("song count and total size are bounded on both upload and restore", () => {
  const storage = memoryStorage();
  for (let index = 0; index < 32; index++) addRecord(storage, index + ".mid", song(index));
  const full = storage.getItem(RECORDS_KEY);
  assert.equal(read(storage).length, 32);
  assert.throws(() => addRecord(storage, "Extra.mid", song()), /32/);
  assert.throws(() => readRecordLibrary(JSON.stringify([...JSON.parse(full), row("Extra.mid")])), /32/);
  assert.equal(storage.getItem(RECORDS_KEY), full);
  const large = memoryStorage();
  for (let index = 0; index < 4; index++) addRecord(large, index + ".mid", song(index, true));
  const before = large.getItem(RECORDS_KEY);
  assert.throws(() => addRecord(large, "Extra.mid", song()), /512/);
  assert.throws(() => readRecordLibrary(JSON.stringify([...JSON.parse(before), row("Extra.mid")])), /512/);
  assert.equal(large.getItem(RECORDS_KEY), before);
});

test("a storage refusal or a change from another tab cannot publish the attempted edit", () => {
  const storage = memoryStorage();
  addRecord(storage, "Kept.mid", song());
  const prior = storage.getItem(RECORDS_KEY);
  storage.setItem = () => { throw new Error("No space"); };
  assert.throws(() => addRecord(storage, "Extra.mid", song()), /No space/);
  assert.equal(storage.getItem(RECORDS_KEY), prior);
  const other = JSON.stringify([row("Other.mid")]);
  let reads = 0;
  storage.getItem = () => ++reads === 1 ? prior : other;
  assert.throws(() => removeRecord(storage, "Kept.mid"), /changed/);
  assert.equal(storage.values.get(RECORDS_KEY), prior);
});
