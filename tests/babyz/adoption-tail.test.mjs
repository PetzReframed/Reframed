import assert from "node:assert/strict";
import test from "node:test";
import {adoptionTail} from "../../web/babyz/adoption-tail.mjs";
import {adoptionUuid} from "../../web/babyz/save-copy.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {fullBaby} from "./kept-baby-fixture.mjs";

const uuid = adoptionUuid("0123456789abcdef".repeat(4));
const time = 0x12345678;

test("a newborn knows itself by UUID and the cursor by class, both under goal 20000", () => {
  const bytes = adoptionTail(uuid, () => 0, time);
  const view = new DataView(bytes.buffer);
  const ints = (at, count) => Array.from({length: count}, (_, i) => view.getInt32(at + 4 * i, true));
  assert.deepEqual(ints(0, 3), [2, 1, 0]);
  assert.deepEqual(bytes.slice(12, 28), uuid);
  assert.equal(view.getInt16(28, true), -1);
  assert.deepEqual(ints(30, 2), [1, 1]);
  assert.deepEqual(bytes.slice(38, 54), new Uint8Array(16));
  assert.equal(view.getInt16(54, true), 100);
  assert.deepEqual(ints(56, 4), [1, 2, 0, 1]);
  assert.equal(view.getInt16(72, true), 20000);
  assert.deepEqual(ints(74, 7), [2, 0, 0, 2, time, time, 0]);
});

test("a solo adoption has an empty dated comment and three empty lists after the final flags", () => {
  for (const [draw, value] of [[0, 100000], [7, 100001], [32767, 108191]]) {
    let draws = 0;
    const bytes = adoptionTail(uuid, () => { draws++; return draw; }, time);
    assert.equal(draws, 1);
    assert.equal(bytes.length, 157);
    assert.equal(new TextDecoder().decode(bytes.slice(102, 111)), "pfmagic3\0");
    const view = new DataView(bytes.buffer);
    assert.deepEqual(bytes.slice(111, 123), new Uint8Array(12));
    assert.equal(view.getInt32(123, true), time);
    assert.deepEqual(bytes.slice(127, 132), new Uint8Array(5));
    assert.equal(view.getInt32(132, true), value);
    assert.equal(view.getInt32(136, true), time);
    assert.equal(view.getInt32(140, true), time);
    assert.deepEqual(bytes.slice(144), new Uint8Array(13));
  }
});

function reopen(tail) {
  const save = fullBaby({uuid, editBody(body) {
    const data = Buffer.from(body);
    let at = -1;
    for (let i = 0; i < 4; i++) {
      at = data.indexOf("pfmagic1\0", at + 1);
      assert.ok(at >= 0);
    }
    const start = at + 9 + 4 + 43 * 23 + 4 + 10 * 23;
    return Buffer.concat([data.subarray(0, start), tail]);
  }});
  return savedBabyLayout(save).attitudes.associations;
}

test("the save reader reaches the portrait and excludes the newborn's own key from class preferences", () => {
  const tail = adoptionTail(uuid, () => 0, time);
  assert.deepEqual(reopen(tail), new Map([[100, 0]]));
  assert.deepEqual(adoptionTail(uuid, () => 0, time, [100]), tail);
});

test("familiar toys retain signed classes and share the cursor's neutral goal without duplicating it", () => {
  const familiar = Object.freeze([32767, 100, -32768, -1, 1]);
  const tail = adoptionTail(uuid, () => 0, time, familiar);
  const view = new DataView(tail.buffer);
  const classes = [-1, 100, 32767, -32768, -1, 1];
  const count = classes.length;
  assert.equal(view.getUint32(0, true), count);
  let pos = 4;
  for (const [index, kind] of classes.entries()) {
    assert.equal(view.getUint32(pos, true), 1);
    assert.equal(view.getUint32(pos + 4, true), index);
    assert.deepEqual(tail.slice(pos + 8, pos + 24), index ? new Uint8Array(16) : uuid);
    assert.equal(view.getInt16(pos + 24, true), kind);
    pos += 26;
  }
  function list() {
    assert.equal(view.getUint32(pos, true), count);
    pos += 4;
    const values = Array.from({length: count}, (_, i) => view.getInt32(pos + i * 4, true));
    pos += count * 4;
    return values;
  }
  assert.equal(view.getUint32(pos, true), 1);
  pos += 4;
  assert.deepEqual(list(), [0, 1, 2, 3, 4, 5]);
  assert.equal(view.getInt16(pos, true), 20000);
  pos += 2;
  assert.deepEqual(list(), Array(count).fill(0));
  assert.deepEqual(list(), Array(count).fill(time));
  assert.equal(view.getUint32(pos, true), 0);
  assert.deepEqual(tail.slice(pos + 4), adoptionTail(uuid, () => 0, time).slice(102));
  assert.deepEqual([...reopen(tail)], classes.slice(1).map(id => [id, 0]));
});

test("all 512 familiar classes reopen with the final index beyond one byte", () => {
  const toys = Array.from({length: 512}, (_, i) => 200 + i);
  const tail = adoptionTail(uuid, () => 0, time, toys);
  assert.equal(tail.length, 157 + 512 * 38);
  const view = new DataView(tail.buffer);
  assert.equal(view.getUint32(4 + 513 * 26 + 4, true), 513);
  assert.equal(view.getUint32(4 + 514 * 26 + 8 + 513 * 4, true), 513);
  assert.deepEqual([...reopen(tail).keys()], [100, ...toys]);
  assert.throws(() => adoptionTail(uuid, () => 0, time, [...toys, 712]), /familiar/);
});

test("an invalid class or duplicate never becomes a different association", () => {
  for (const toys of [null, "100", [0], [1.5], [32768], [-32769], [100, 100], [-1, -1]]) {
    assert.throws(() => adoptionTail(uuid, () => 0, time, toys), /familiar/);
  }
});

test("invalid adoption fields cannot produce a class-only self key or a truncated time or draw", () => {
  for (const id of [new Uint8Array(16), uuid.slice(1), [...uuid]]) {
    assert.throws(() => adoptionTail(id, () => 0, time), /identifier/);
  }
  for (const stamp of [-1, 1.5, 0x80000000]) {
    assert.throws(() => adoptionTail(uuid, () => 0, stamp), /time/);
  }
  for (const draw of [-1, 0.5, 32768]) {
    assert.throws(() => adoptionTail(uuid, () => draw, time), /15-bit/);
  }
});
