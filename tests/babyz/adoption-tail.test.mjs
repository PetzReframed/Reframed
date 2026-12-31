import assert from "node:assert/strict";
import test from "node:test";
import {adoptionTail} from "../../web/babyz/adoption-tail.mjs";
import {checkBabyCopy, editCareFields, restoreFamiliarToys, transferFamiliarToys, transferFirstWords}
  from "../../web/babyz/care-fields.mjs";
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

function solo(tail, options = {}) {
  return fullBaby({uuid, saved: time, ...options, editBody(body) {
    const data = Buffer.from(body);
    let at = -1;
    for (let i = 0; i < 4; i++) {
      at = data.indexOf("pfmagic1\0", at + 1);
      assert.ok(at >= 0);
    }
    const start = at + 9 + 4 + 43 * 23 + 4 + 10 * 23;
    return Buffer.concat([data.subarray(0, start), tail]);
  }});
}

function reopen(tail) {
  return savedBabyLayout(solo(tail)).attitudes.associations;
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

function experiencedBaby(overrides = {}, options = {}) {
  return fullBaby({uuid, saved: time, associations: {
    keys: [{classId: -1, indices: [0], uuid}, {classId: 100, indices: [1]}, {classId: 23, indices: [2, 4]},
           {classId: -19, indices: [3]}],
    goals: [{id: 20000, indices: [0, 1, 2, 3]}, {id: 23, indices: [4]}],
    values: [0, 5, 0, -16, 73], times: [1, 2, 3, 4, 5], ...overrides,
  }, ...options});
}

test("an imported baby can learn another class without flattening a favorite or losing its dislikes", () => {
  const source = experiencedBaby();
  const updated = editCareFields(source, {savedTime: time + 1});
  const copy = transferFamiliarToys(updated, [23, -19, 212], source.length + 38);
  assert.ok(copy);
  assert.deepEqual([...savedBabyLayout(copy).attitudes.associations], [[100, 5], [23, 36], [-19, -16], [212, 0]]);
  assert.equal(transferFamiliarToys(copy, [212], 1048576), copy);
  assert.deepEqual(restoreFamiliarToys(source, copy), {copy: updated, familiar: [212]});
  const expected = experiencedBaby({
    keys: [{classId: -1, indices: [0], uuid}, {classId: 100, indices: [1]}, {classId: 23, indices: [2, 4]},
           {classId: -19, indices: [3]}, {classId: 212, indices: [5]}],
    goals: [{id: 20000, indices: [0, 1, 2, 3, 5]}, {id: 23, indices: [4]}],
    values: [0, 5, 0, -16, 73, 0], times: [1, 2, 3, 4, 5, time + 1],
  });
  assert.deepEqual(copy, editCareFields(expected, {savedTime: time + 1}));
  const altered = experiencedBaby({values: [0, 6, 0, -16, 73]});
  assert.equal(restoreFamiliarToys(altered, copy).familiar, null);
});

test("another baby's identifier stays separate from ordinary toys with the same class", () => {
  const other = adoptionUuid("bcdef0123456789a".repeat(4));
  const withPeer = peer => experiencedBaby({
    keys: [{classId: -1, indices: [0], uuid}, {classId: 100, indices: [1]}, {classId: 23, indices: [2, 4]},
           {classId: -1, indices: [3], uuid: peer}],
  });
  const source = withPeer(other);
  const copy = transferFamiliarToys(source, [-1], 1048576);
  assert.ok(copy);
  assert.deepEqual([...savedBabyLayout(copy).attitudes.associations], [[100, 5], [23, 36], [-1, 0]]);
  assert.deepEqual(restoreFamiliarToys(source, copy), {copy: source, familiar: [-1]});
  assert.equal(transferFamiliarToys(withPeer(uuid), [-1], 1048576), null);
});

test("ambiguous, incomplete or out-of-range associations keep their original bytes", () => {
  for (const invalid of [
    {goals: [{id: 20000, indices: [0, 1, 2, 3]}, {id: 20000, indices: [4]}]},
    {goals: [{id: 20000, indices: [0, 1, 2, 3, 4]}]},
    {goals: [{id: 20000, indices: [0, 1, 2, 3]}, {id: 23, indices: [3]}]},
    {goals: [{id: 20000, indices: [0, 1, 2, 3]}, {id: 23, indices: [5]}]},
    {goals: [{id: 20000, indices: [0, 1, 3]}, {id: 23, indices: [2]}]},
    {times: [1, 2, 3, 4]}, {times: [1, 2, 3, 4, -1]}, {values: [0, 1, 2, 3, 101]},
  ]) {
    const save = experiencedBaby(invalid);
    const original = save.slice();
    assert.equal(transferFamiliarToys(save, [212], 1048576), null);
    assert.deepEqual(save, original);
  }
});

test("a second download adds only new neutral toy classes while preserving prior timestamps", () => {
  const original = solo(adoptionTail(uuid, () => 0, time, [23]));
  const current = editCareFields(original, {savedTime: time + 9, fullness: 72});
  const limit = current.length + 2 * 38;
  assert.equal(transferFamiliarToys(current, [23, 100], limit), current);
  assert.equal(transferFamiliarToys(current, [23, -1, 32767], limit - 1), null);
  const copy = transferFamiliarToys(current, [23, -1, 100, 32767], limit);
  assert.equal(copy.length, limit);
  const tail = adoptionTail(uuid, () => 0, time, [23, -1, 32767]);
  // The last two times precede the empty event count and 55-byte comment and history block.
  const view = new DataView(tail.buffer);
  for (const at of [tail.length - 67, tail.length - 63]) view.setInt32(at, time + 9, true);
  assert.deepEqual(copy, solo(tail, {saved: time + 9, brains: [99, 72, 50, 3, 4, 5, 6, 7, 12]}));
  assert.equal(transferFamiliarToys(copy, [-1], limit), copy);
  assert.deepEqual(restoreFamiliarToys(original, copy), {copy: current, familiar: [-1, 32767]});
  assert.deepEqual(restoreFamiliarToys(original, current), {copy: current, familiar: null});
});

test("restoring the toy list leaves the inserted vocabulary and every other byte for their own checks", () => {
  const original = solo(adoptionTail(uuid, () => 0, time), {wordMemory: [0]});
  const spoken = transferFirstWords(original, savedBabyLayout(original), [[7, [3, 5], 60]], 1048576);
  const expanded = transferFamiliarToys(spoken, [-32768], 1048576);
  const {copy, familiar} = restoreFamiliarToys(original, expanded);
  assert.deepEqual(familiar, [-32768]);
  assert.deepEqual(copy, spoken);
  assert.deepEqual(transferFirstWords(copy, savedBabyLayout(copy), [], 1048576), original);
  assert.equal(restoreFamiliarToys(original, spoken).familiar, null);
  const edited = expanded.slice();
  edited[edited.length - 1] ^= 1;
  const changed = restoreFamiliarToys(spoken, edited);
  assert.throws(() => checkBabyCopy(spoken, changed.copy, savedBabyLayout(spoken).spotLists), /other edits/);
});

test("only an exact append can be removed from a longer save", () => {
  const original = solo(adoptionTail(uuid, () => 0, time, [23]));
  const count = 4, goal = 4 + 26 * count, scores = goal + 14 + 4 * count, times = scores + 4 * count + 4;
  for (const [at, value] of [
    [12, uuid[0] ^ 1], [4 + 26 + 24, 101], [4 + 52 + 24, 22], // Self, cursor or old toy changed.
    [4 + 78 + 24, 23], [4 + 78 + 4, 1], [4 + 78 + 8, 1], // Duplicate toy, reused index or nonzero UUID.
    [goal + 4, count - 1], [goal + 8, 1], [scores - 6, 0], // Goal count, indices or concept.
    [scores, 1], [scores + 12, 1], [times + 8, 0], [times + 12, 0], // Original or appended score and time.
  ]) {
    const tail = adoptionTail(uuid, () => 0, time, [23, 24]);
    tail[at] = value;
    const copy = solo(tail);
    const restored = restoreFamiliarToys(original, copy);
    assert.equal(restored.familiar, null, String(at));
    assert.equal(restored.copy, copy);
  }
});

test("toy additions reject oversized or ambiguous matrices and unsupported saves", () => {
  const toys = Array.from({length: 512}, (_, i) => 200 + i);
  const limit = 1048576, empty = solo(adoptionTail(uuid, () => 0, time));
  const full = transferFamiliarToys(empty, toys, limit);
  assert.deepEqual(restoreFamiliarToys(empty, full).familiar, toys);
  assert.equal(transferFamiliarToys(full, [712], limit), null);
  for (const ids of [[0], [1, 1], [32768], [-32769], null]) assert.equal(transferFamiliarToys(empty, ids, limit), null);
  for (const bytes of [fullBaby({uuid}), fullBaby({uuid, dependent: true}), solo(adoptionTail(uuid, () => 0, time),
                       {uuid: new Uint8Array(16)})]) {
    assert.equal(transferFamiliarToys(bytes, [23], limit), null);
  }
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
