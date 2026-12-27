import assert from "node:assert/strict";
import test from "node:test";
import {createRecordAudio} from "../../web/babyz/record-audio.mjs";

const note = (start, fields) => ({start, duration: 0.5, key: 69, channel: 0, program: 0, velocity: 127, ...fields});

function record(duration, notes, resume = () => Promise.resolve(), voices = 1) {
  const contexts = [], timers = new Map(), events = [];
  function parameter() {
    const values = [];
    const add = (value, at) => values.push([value, at]);
    return {values, setValueAtTime: add, linearRampToValueAtTime: add, exponentialRampToValueAtTime: add};
  }
  class AudioContext {
    currentTime = 0;
    destination = {};
    tones = [];
    constructor() { contexts.push(this); }
    resume() { return resume(contexts.length); }
    async close() { this.closed = true; }
    createGain() {
      const node = {gain: parameter(), connect(output) { this.output = output; }, disconnect() { this.output = null; }};
      this.master ??= node;
      return node;
    }
    createOscillator() {
      const tone = {frequency: parameter(), connect(node) { this.envelope = node; },
                    start(at) { this.startAt = at; }, stop(at) { this.stopAt = at; }};
      this.tones.push(tone);
      return tone;
    }
  }
  const audio = createRecordAudio({duration, notes, voices}, {
    AudioContext, setTimeout(fn, delay) { timers.set(fn, delay); return fn; }, clearTimeout(fn) { timers.delete(fn); },
  });
  for (const type of ["play", "pause", "ended", "error"]) audio.addEventListener(type, () => events.push(type));
  function advance(seconds) {
    contexts.at(-1).currentTime = seconds;
    for (const fn of [...timers.keys()]) {
      timers.delete(fn);
      fn();
    }
  }
  return {audio, contexts, timers, events, advance};
}

test("custom records play notes and drums through one mute control, finish and replay", async () => {
  const {audio, contexts, timers, events, advance} = record(1, [
    note(0), note(0, {program: 40, velocity: 60}), note(0.125, {channel: 9, key: 36}),
  ]);
  assert.ok(audio instanceof EventTarget);
  assert.deepEqual([audio.paused, audio.ended, audio.muted], [true, false, false]);
  audio.muted = true;
  const ready = audio.play();
  assert.equal(audio.paused, false);
  assert.equal(audio.playing, false);
  assert.equal(audio.play(), ready);
  await ready;
  assert.equal(audio.playing, true);
  assert.deepEqual([...timers.values()], [50]);
  const {master, tones} = contexts[0], [piano, strings, kick] = tones;
  assert.equal(master.gain.value, 0);
  audio.muted = false;
  assert.equal(master.gain.value, 1);
  assert.equal(master.output, contexts[0].destination);
  assert.deepEqual(piano.frequency.values, [[440, 0]]);
  assert.notEqual(piano.type, strings.type);
  assert.ok(piano.envelope.gain.values[1][0] > strings.envelope.gain.values[1][0]);
  assert.equal(kick.startAt, 0.125);
  assert.ok(kick.stopAt < piano.stopAt && kick.frequency.values[0][0] > kick.frequency.values.at(-1)[0]);
  for (const tone of tones) {
    assert.equal(tone.envelope.output, master);
    assert.deepEqual(tone.envelope.gain.values.at(-1), [0, tone.stopAt]);
  }
  advance(1);
  assert.equal(audio.playing, false);
  assert.deepEqual([audio.paused, audio.ended, contexts[0].closed, master.output, timers.size], [true, true, true, null, 0]);
  assert.deepEqual(events, ["play", "ended"]);
  await audio.play();
  assert.equal(audio.ended, false);
  assert.equal(contexts[1].tones.length, 3);
  audio.pause();
  audio.pause();
  assert.deepEqual(events, ["play", "ended", "play", "pause"]);
});

test("a delayed record timer skips missed beats and schedules only the next slice", async () => {
  const notes = Array.from({length: 1280}, (_, i) => note(i / 128, {duration: 1 / 128}));
  const {audio, contexts, advance, timers} = record(10, notes);
  await audio.play();
  const {tones} = contexts[0];
  assert.equal(tones.length, 26);
  advance(6);
  assert.equal(tones.length, 52);
  assert.equal(tones[26].startAt, 6);
  assert.equal(timers.size, 1);
  audio.pause();
  assert.equal(timers.size, 0);
  assert.equal(contexts[0].closed, true);
});

test("pausing a custom record preserves the remaining part of a held note", async () => {
  const {audio, contexts, advance} = record(1, [note(0), note(0.75, {duration: 0.25})]);
  await audio.play();
  advance(0.25);
  audio.pause();
  assert.deepEqual([audio.paused, audio.ended], [true, false]);
  await audio.play();
  const {tones} = contexts[1];
  assert.deepEqual([tones[0].startAt, tones[0].stopAt], [0, 0.25]);
  advance(0.5);
  assert.equal(tones[1].startAt, 0.5);
  advance(0.75);
  assert.equal(audio.ended, true);
});

test("a dense chord cannot clip the mix and the lowest drum has a positive pitch", async () => {
  const {audio, contexts} = record(1, [note(0, {channel: 9, key: 0}), ...Array(63).fill(note(0))], undefined, 64);
  await audio.play();
  const {tones} = contexts[0];
  assert.ok(tones[0].frequency.values.every(([value]) => value > 0));
  assert.equal(tones.reduce((sum, tone) => sum + tone.envelope.gain.values[1][0], 0), 1);
  audio.pause();
});

test("a removed record cannot start after the browser lets audio resume", async () => {
  let allow;
  const blocked = new Promise(resolve => { allow = resolve; });
  const {audio, contexts, timers, events} = record(1, [note(0)], i => i === 1 ? blocked : Promise.resolve());
  const ready = audio.play();
  audio.pause();
  await assert.rejects(ready, {name: "AbortError"});
  assert.equal(audio.playing, false);
  assert.equal(timers.size, 0);
  await audio.play();
  allow();
  await blocked;
  assert.deepEqual(events, ["pause", "play"]);
  assert.equal(contexts[0].closed, true);
  assert.equal(contexts[0].tones.length, 0);
  assert.equal(timers.size, 1);
  audio.pause();
});

test("a blocked record times out without starting music and a late resume cannot disturb a retry", async () => {
  let allow;
  const blocked = new Promise(resolve => { allow = resolve; });
  const {audio, contexts, timers, events, advance} = record(1, [note(0)], i => i === 1 ? blocked : Promise.resolve());
  const ready = audio.play();
  assert.equal(audio.play(), ready);
  assert.deepEqual([...timers.values()], [5000]);
  advance(0); // The browser timer fires while the audio clock is still suspended.
  await assert.rejects(ready, {name: "TimeoutError"});
  assert.deepEqual([audio.playing, audio.paused, audio.ended], [false, true, false]);
  assert.equal(contexts[0].closed, true);
  assert.equal(timers.size, 0);
  await audio.play();
  allow();
  await blocked;
  assert.deepEqual(events, ["error", "play"]);
  assert.equal(contexts[0].tones.length, 0);
  assert.equal(audio.playing, true);
  assert.deepEqual([...timers.values()], [50]);
  audio.pause();
  assert.equal(audio.playing, false);
});

test("a refused record start and a later synthesis error both release the audio graph", async () => {
  const {audio, contexts, timers, events, advance} = record(1, [note(0.5)],
    i => i === 1 ? Promise.reject(new Error("blocked")) : Promise.resolve());
  await assert.rejects(audio.play(), /blocked/);
  assert.equal(contexts[0].closed, true);
  await audio.play();
  contexts[1].createOscillator = () => { throw new Error("no voice"); };
  advance(0.5);
  assert.deepEqual([audio.paused, audio.ended, timers.size, contexts[1].closed], [true, false, 0, true]);
  assert.deepEqual(events, ["error", "play", "error"]);
});
