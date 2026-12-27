import assert from "node:assert/strict";
import test from "node:test";
import {MAX_RECORD_BYTES, readRecordScore} from "../../web/babyz/record-score.mjs";

const end = [0, 0xff, 0x2f, 0];
const on = [0, 0x90, 60, 100], off = [96, 0x80, 60, 64];
const word = n => [n >> 8, n & 255];
function midi(tracks, division = 96, format = tracks.length === 1 ? 0 : 1) {
  const header = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, ...word(format), ...word(tracks.length), ...word(division)];
  const chunks = tracks.map(bytes => [0x4d, 0x54, 0x72, 0x6b, ...word(bytes.length >> 16), ...word(bytes.length)].concat(bytes));
  return Uint8Array.from(header.concat(...chunks));
}
const song = (events, division) => midi([events.concat(end)], division);

test("a track in a larger buffer keeps running status, program changes and zero velocity releases", () => {
  const bytes = song([0, 0xc1, 4, 0, 12, 0, 0x91, 54, 96, 48, 57, 50, 48, 54, 0, 0, 0xc1, 6, 48, 0x81, 57, 60]);
  const padded = Uint8Array.from([1, ...bytes, 2]);
  assert.deepEqual(readRecordScore(padded.subarray(1, -1)), {duration: .75, voices: 2, notes: [
    {start: 0, duration: .5, channel: 1, key: 54, velocity: 96, program: 12},
    {start: .25, duration: .5, channel: 1, key: 57, velocity: 50, program: 12},
  ]});
});

test("a tempo track changes the duration of a held note and preserves leading and trailing rests", () => {
  const tempo = [96, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, 0x81, 0x40, 0xff, 0x2f, 0];
  const melody = [48, 0xc0, 40, ...on, 0x81, 0x10, 0x80, 60, 0, ...end];
  const beat = [96, 0x99, 36, 99, 48, 36, 0, ...end];
  assert.deepEqual(readRecordScore(midi([tempo, beat, melody])), {duration: 2.5, voices: 2, notes: [
    {start: .25, duration: 1.25, channel: 0, key: 60, velocity: 100, program: 40},
    {start: .5, duration: .5, channel: 9, key: 36, velocity: 99, program: 0},
  ]});
});

test("sustain is local to a channel and a held note can be struck again", () => {
  const bytes = song([0, 0xb0, 64, 64, ...on, 0, 0x91, 60, 70,
    48, 0x80, 60, 0, 0, 0x81, 60, 0, ...on, 48, 60, 0, 48, 0xb0, 64, 63]);
  const {notes} = readRecordScore(bytes);
  assert.deepEqual(notes.map(note => [note.channel, note.start, note.duration]), [
    [0, 0, .75], [1, 0, .25], [0, .25, .5],
  ]);
});

test("reset releases sustained keys, all sound off stops the channel, and the end stops outstanding notes", () => {
  const pedal = [0, 0xb0, 64, 127];
  const bytes = song([...pedal, ...on, 48, 0xb0, 123, 0, 48, 121, 0,
    ...on, ...pedal, 48, 0xb0, 120, 0, ...on, 96, 0xc0, 7]);
  assert.deepEqual(readRecordScore(bytes).notes.map(note => note.duration), [.5, .25, .5]);
});

test("ignored messages consume their own bytes, including split SysEx and escaped packets", () => {
  const messages = [0, 0xf0, 2, 1, 2, 0, 0xf7, 2, 3, 0xf7, 0, 0xf7, 2, 0x90, 0xff,
    0, 0xff, 1, 2, 0xfc, 0xff, 0, 0xd0, 1, 0, 0xa0, 3, 4, 0, 0xe0, 0, 64];
  assert.deepEqual(readRecordScore(song([...messages, ...on, ...off])), readRecordScore(song([...on, ...off])));
});

test("track boundaries, meta events and system messages cancel channel running status", () => {
  const implicit = [48, 60, 0];
  for (const gap of [[0, 0xff, 1, 0], [0, 0xf0, 1, 0xf7], [0, 0xf7, 0]]) {
    assert.throws(() => readRecordScore(song([...on, ...gap, ...implicit])), /running status/);
  }
  assert.throws(() => readRecordScore(midi([[...on, ...end], [...implicit, ...end]])), /running status/);
});

test("only complete MIDI tracks with metrical timing are accepted", () => {
  const valid = song([...on, ...off]);
  for (let cut = 0; cut < valid.length; cut++) {
    assert.throws(() => readRecordScore(valid.subarray(0, cut)), /MIDI/);
  }
  assert.throws(() => readRecordScore(Uint8Array.from([...valid, 0])), /extra data/);
  assert.throws(() => readRecordScore(midi([end], 96, 2)), /format/);
  assert.throws(() => readRecordScore(midi([end, end], 96, 0)), /one track/);
  assert.throws(() => readRecordScore(midi([])), /track/);
  for (const division of [0, 0xe728]) assert.throws(() => readRecordScore(midi([end], division)), /PPQ/);
  assert.throws(() => readRecordScore(midi([[...on, ...off]])), /missing its ending/);
  assert.throws(() => readRecordScore(song(end)), /invalid ending/);
  assert.throws(() => readRecordScore(song(on)), /no playable notes/);
});

test("malformed events cannot read beyond a track or supply an invalid tempo", () => {
  for (const [event, reason] of [
    [[0, 0x90, 60, 128], /unexpected status/], [[0, 0xf1, 1], /unsupported status/],
    [[0x80, 0x80, 0x80, 0x80, 0], /four bytes/], [[0, 0xf0, 30], /incomplete/],
    [[0, 0xf0, 2, 0xff, 0xf7], /invalid byte/], [[0, 0xf0, 1, 2], /invalid ending/],
    [[0, 0xff, 0x51, 2, 1, 1], /wrong length/], [[0, 0xff, 0x51, 3, 0, 0, 0], /tempo/],
    [[0, 0xff, 1, 0x80, 0x80, 0x80, 0x80], /four bytes/],
  ]) assert.throws(() => readRecordScore(song([...on, ...off, ...event])), reason);
  assert.throws(() => readRecordScore(midi([[0, 0xff, 1, 10], [...on, ...off, ...end]])), /incomplete/);
});

test("a large or long score is refused before playback", () => {
  assert.throws(() => readRecordScore(new Uint8Array(MAX_RECORD_BYTES + 1)), /128 KB/);
  assert.throws(() => readRecordScore(midi(Array(33).fill(end))), /32/);
  assert.throws(() => readRecordScore(song(Array(32768).fill([0, 0xc0, 1]).flat())), /32,768/);
  assert.throws(() => readRecordScore(song(Array(8193).fill([...on, 2, 60, 0]).flat())), /8,192/);
  // One tick per quarter note, 600 ticks at 120 bpm.
  assert.equal(readRecordScore(song([...on, 0x84, 0x58, 60, 0], 1)).duration, 300);
  assert.throws(() => readRecordScore(song([...on, 0x84, 0x59, 60, 0], 1)), /five minutes/);
});

test("both the sustained voice count and the rolling note rate are bounded", () => {
  const notes = count => Array(count).fill([...on, 1, 60, 0]).flat();
  assert.equal(readRecordScore(song([0, 0xb0, 64, 127, ...notes(64)])).voices, 64);
  assert.throws(() => readRecordScore(song([0, 0xb0, 64, 127, ...notes(65)])), /64 notes at once/);
  assert.equal(readRecordScore(song(notes(129), 64)).notes.length, 129);
  assert.throws(() => readRecordScore(song(notes(129), 65)), /128 notes in one second/);
});
