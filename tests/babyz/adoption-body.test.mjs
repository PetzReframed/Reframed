import assert from "node:assert/strict";
import test from "node:test";
import {adoptionBody} from "../../web/babyz/adoption-body.mjs";
import {readCareFields, readSavedCare} from "../../web/babyz/care-fields.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {fullBaby} from "./kept-baby-fixture.mjs";

const birth = {adoptedTime: 1_800_000_001, counter: 0xfedcba98};
const seed = 0x87654321;
function adoption() {
  const care = {energy: 50, fullness: 50, fatness: 42, sickness: 0, medicine: 0, illness: 0, chickenPox: 0,
                lastMealTime: 0, savedTime: birth.adoptedTime};
  return {baby: {care}, development: {minutes: 0, days: 0, age: 0, stages: [0, 0, 0, 0]}};
}

test("the adopted baby's fixed stream matches the original file offsets through the second marker", () => {
  const draws = [11, 83, 3], bytes = adoptionBody(adoption(), seed, () => draws.shift(), birth);
  assert.equal(draws.length, 0);
  assert.equal(bytes.length, 0x1b04 - 0x435);
  const view = new DataView(bytes.buffer);
  const int = at => view.getUint32(at - 0x435, true);
  const span = (first, end) => bytes.subarray(first - 0x435, end - 0x435);
  const marker = new TextEncoder().encode("pfmagic1\0");
  assert.deepEqual(span(0x435, 0x43e), marker);
  assert.equal(bytes[9], 0);
  assert.deepEqual(Array.from({length: 10}, (_, i) => int(0x43f + 4 * i)), [0, 0, 3, 10, 10, 1, 10, 50, 101, 80]);
  assert.equal(span(0x467, 0x468)[0], 0);
  const time = birth.adoptedTime;
  assert.deepEqual(Array.from({length: 8}, (_, i) => int(0x468 + 4 * i)), [time, time, 0, time, 0, 0, time, seed]);
  assert.ok(!span(0x488, 0xde8).some(Boolean));
  assert.deepEqual(Array.from({length: 10}, (_, i) => int(0xde8 + 4 * i)), [50, 50, 42, 0, 0, 0, 0, 0, 0, birth.counter]);
  assert.ok(!span(0xe10, 0xe16).some(Boolean));
  let at = 0xe16;
  for (const [count, width] of [[645, 1], [15, 4], [645, 4]]) {
    assert.equal(int(at), count);
    const next = at + 4 + count * width;
    assert.ok(!span(at + 4, next).some(Boolean));
    at = next;
  }
  assert.equal(int(at), 0);
  assert.equal(at + 4, 0x1afb);
  assert.deepEqual(span(0x1afb, 0x1b04), marker);
});

test("the complete save reader sees current care, age and progress without replacing the adoption time", () => {
  const data = adoption(), {care} = data.baby;
  Object.assign(care, {energy: 84, fullness: 37, fatness: 61, sickness: 10, medicine: 15, illness: 22, chickenPox: 23,
                       lastMealTime: birth.adoptedTime + 700, savedTime: birth.adoptedTime + 1200});
  Object.assign(data.development, {minutes: 6, days: 2, age: 9, stages: [1, 0, 2, 3]});
  const before = structuredClone(data);
  const prefix = adoptionBody(data, seed, () => 0, birth);
  const save = fullBaby({development: data.development, editBody(body) {
    body.set(prefix);
    return body;
  }});
  const layout = savedBabyLayout(save);
  assert.equal(layout.variationSeed, seed);
  assert.equal(new DataView(save.buffer).getUint32(0x468, true), birth.adoptedTime);
  const fields = readCareFields(save);
  assert.deepEqual(fields.brains, [84, 37, 61, 10, 15, 22, 23, 0, 9]);
  assert.equal(fields.lastMealTime, care.lastMealTime);
  assert.equal(fields.savedTime, care.savedTime);
  const {age, development} = readSavedCare(save, layout.spotLists);
  assert.deepEqual({...development, age}, data.development);
  assert.deepEqual(data, before);
});

test("the fixed stream rejects incomplete care, invalid progress, unresolved draws and overflowing fields", () => {
  const data = adoption();
  const make = (seedValue, settings = birth, draw = 0) => adoptionBody(data, seedValue, () => draw, settings);
  for (const value of [0, -1, 1.5, 0x100000000]) assert.throws(() => make(value), /appearance seed/);
  assert.throws(() => make(seed, {...birth, counter: 0x100000000}), /counter/);
  assert.throws(() => make(seed, {...birth, adoptedTime: 0x80000000}), /adoption time/);
  for (const playedAt of [null, -1, 1.5, 0x80000000]) {
    data.baby.playedAt = playedAt;
    assert.throws(() => make(seed), /play time/);
  }
  delete data.baby.playedAt;
  assert.throws(() => make(seed, birth, 32768), /15-bit/);
  data.development.age = 101;
  assert.throws(() => make(seed), /age/);
  data.development.age = 0;
  delete data.baby.care.illness;
  assert.throws(() => make(seed), /incomplete care/);
});
