import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { updateNativeLnzBallGroups } from "../../web/petz/native-lnz-ball-groups.js";

const key = offset => `field${offset.toString(16)}`;
const counts = lnz => Array.from({ length: 21 }, (_, i) => lnz[key(0x1c + i * 4)]);
function fixture(base = 3, added = 0, species = 0) {
  return {
    field8: base, fieldc: added, field18: species, field70: 99,
    field74: new Int32Array(512), field35cc: new Uint8Array(512),
    field15110: new Int32Array(added * 14), field37d4: new Int32Array(512 * 10),
    field87d4: new Int32Array(512 * 10), field10014: new Int32Array(16 * 3),
  };
}
function definition(lnz, index, parent, category) {
  lnz.field15110[index * 14] = parent;
  lnz.field15110[index * 14 + 10] = category;
  lnz.field15110[index * 14 + 11] = 99;
}
function adjacency(lnz, ball, lines) {
  lnz.field87d4[ball * 10] = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const offset = ball * 40 + 4 + i, word = Math.floor(offset / 4), shift = (offset % 4) * 8;
    lnz.field87d4[word] = (lnz.field87d4[word] & ~(255 << shift)) | (lines[i] << shift);
  }
}
function line(lnz, index, first, second) {
  lnz.field37d4[index * 10] = first;
  lnz.field37d4[index * 10 + 1] = second;
}

for (const [species, digest, expected, head] of [
  [1, "31a9d6bb7f8c0734ae00a764b19a1750aba30fee3a7959bd60ea22c544fb414d",
    [2, 3, 3, 3, 4, 4, 5, 5, 6, 3, 3, 2, 2, 6, 6, 8, 2, 0, 0, 0, 0], 26],
  [2, "893a3ce23bf7d5b5eb22df083302280eebe0cd259764443695d883d9db17b962",
    [2, 3, 3, 3, 4, 4, 4, 4, 6, 3, 3, 3, 3, 6, 0, 8, 2, 3, 3, 0, 0], 28],
]) {
  test(`species ${species} copies the original67 categories and counts every native head class`, () => {
    const lnz = fixture(67, 0, species);
    lnz.field74.fill(77);
    updateNativeLnzBallGroups(lnz);
    const values = new DataView(new ArrayBuffer(67 * 4));
    for (let i = 0; i < 67; i++) values.setInt32(i * 4, lnz.field74[i], true);
    assert.equal(createHash("sha256").update(new Uint8Array(values.buffer)).digest("hex"), digest);
    assert.deepEqual(counts(lnz), expected);
    assert.equal(lnz.field70, head);
    assert.ok(lnz.field74.subarray(67).every(value => value === 77));
  });
}

test("unknown species preserve supplied categories and all21 counters are reset", () => {
  for (const species of [0, 3, -1, -2147483648]) {
    const lnz = fixture(21, 0, species);
    lnz.field74.set(Array.from({ length: 21 }, (_, i) => i));
    for (let i = 0; i < 21; i++) lnz[key(0x1c + i * 4)] = 88;
    updateNativeLnzBallGroups(lnz);
    assert.deepEqual(counts(lnz), Array(21).fill(1));
    assert.equal(lnz.field70, 9);
  }
});

test("added categories inherit in order, omissions affect only added balls, and stored categories are updated", () => {
  const lnz = fixture(3, 4);
  lnz.field74.set([5, 8, 11]);
  definition(lnz, 0, 0, 0);
  definition(lnz, 1, 3, 0);
  definition(lnz, 2, -1, 12);
  definition(lnz, 3, 2, 0);
  lnz.field35cc[0] = 1;
  lnz.field35cc[6] = 255;
  updateNativeLnzBallGroups(lnz);
  assert.deepEqual([...lnz.field74.slice(0, 7)], [5, 8, 11, 5, 5, 12, 0]);
  assert.deepEqual(Array.from({ length: 4 }, (_, i) => lnz.field15110[i * 14 + 10]), [5, 5, 12, 0]);
  assert.ok(Array.from({ length: 4 }, (_, i) => lnz.field15110[i * 14 + 11]).every(value => value === 99));
  assert.equal(lnz.field70, 3);
});

test("reverse packed BYTE adjacency takes the last eligible visit and skips classes1/8", () => {
  const lnz = fixture(5, 2);
  lnz.field74.set([5, 11, 1, 8, 12]);
  definition(lnz, 0, 0, 8);
  definition(lnz, 1, 0, 8);
  line(lnz, 255, 5, 1);
  line(lnz, 128, 0, 5);
  line(lnz, 3, 2, 5);
  line(lnz, 4, 5, 3);
  line(lnz, 5, 5, 4);
  adjacency(lnz, 5, [255, 128, 3, 4, 5]);
  line(lnz, 6, 6, 5);
  adjacency(lnz, 6, [6]);
  updateNativeLnzBallGroups(lnz);
  assert.deepEqual([...lnz.field74.slice(5, 7)], [11, 11]);
  assert.deepEqual([lnz.field15110[10], lnz.field15110[24]], [11, 11]);
});

test("native adjacency does not require an incident line or cap the byte list at36", () => {
  const lnz = fixture(3, 1);
  lnz.field74.set([5, 11, 1]);
  definition(lnz, 0, 0, 8);
  line(lnz, 0, 0, 1);
  adjacency(lnz, 3, Array(37).fill(0));
  updateNativeLnzBallGroups(lnz);
  assert.equal(lnz.field74[3], 5);
  assert.equal(lnz.field15110[10], 5);
});

test("whiskers override omissions, update added definitions, and stop at the first equal pair", () => {
  const lnz = fixture(3, 1);
  lnz.field74.set([5, 11, 1]);
  definition(lnz, 0, 0, 12);
  lnz.field35cc[3] = 1;
  lnz.field10014.set([0, 3, 99, 0, 1, 88, -1, -1, 0, 0, 2, 0]);
  updateNativeLnzBallGroups(lnz);
  assert.deepEqual([...lnz.field74.slice(0, 4)], [5, 14, 1, 14]);
  assert.equal(lnz.field15110[10], 14);
  assert.equal(lnz.field70, 2);
});

test("whisker writes precede failed definition access; count failures preserve old head total", () => {
  const lnz = fixture(3);
  lnz.field10014.set([0, 3, 0]);
  assert.throws(() => updateNativeLnzBallGroups(lnz), /added definitions/);
  assert.equal(lnz.field74[3], 14);
  assert.equal(lnz.field70, 99);
  for (const category of [-1, 21]) {
    const invalid = fixture(3);
    invalid.field74.set([5, category, 11]);
    assert.throws(() => updateNativeLnzBallGroups(invalid), /21 counters/);
    assert.equal(invalid[key(0x1c + 5 * 4)], 1);
    assert.equal(invalid[key(0x1c + 11 * 4)], 0);
    assert.equal(invalid.field70, 99);
  }
});

test("whiskers stop after exactly16 records even without an equal-endpoint sentinel", () => {
  const lnz = fixture(3, 1);
  definition(lnz, 0, 0, 12);
  lnz.field10014 = new Int32Array(17 * 3);
  for (let i = 0; i < 16; i++) lnz.field10014.set([0, 1, 99], i * 3);
  lnz.field10014.set([0, -1, 0], 16 * 3);
  updateNativeLnzBallGroups(lnz);
  assert.equal(lnz.field74[1], 14);
  assert.equal(lnz.field70, 2);
});

test("omissions do not hide a failing inherited-parent read", () => {
  const lnz = fixture(3, 1);
  definition(lnz, 0, -1, 0);
  lnz.field35cc[3] = 1;
  assert.throws(() => updateNativeLnzBallGroups(lnz), /body categories/);
  assert.equal(lnz.field70, 99);
});

test("only reached backing is required and signed count addition wraps before recount", () => {
  const lnz = { field18: 0, field8: 0, fieldc: 0, field10014: new Int32Array(2) };
  updateNativeLnzBallGroups(lnz);
  assert.deepEqual(counts(lnz), Array(21).fill(0));
  assert.equal(lnz.field70, 0);
  lnz.field8 = -2147483648; lnz.fieldc = -1;
  assert.throws(() => updateNativeLnzBallGroups(lnz), /body categories/);
});

test("short allocations and invalid parents fail after prior native writes, without eager validation", () => {
  const stock = fixture(67, 0, 1);
  stock.field74 = new Int32Array(2);
  assert.throws(() => updateNativeLnzBallGroups(stock), /body categories/);
  assert.deepEqual([...stock.field74], [3, 2]);

  const lnz = fixture(3, 2);
  lnz.field74[0] = 5;
  definition(lnz, 0, 0, 0);
  definition(lnz, 1, -1, 0);
  assert.throws(() => updateNativeLnzBallGroups(lnz), /body categories/);
  assert.equal(lnz.field15110[10], 5);
  assert.equal(lnz.field74[3], 5);
  assert.equal(lnz.field70, 99);
});

test("an empty adjacency preserves class8; wrapped INT_MIN count is not treated as empty", () => {
  const lnz = fixture(3, 1);
  definition(lnz, 0, 0, 8);
  updateNativeLnzBallGroups(lnz);
  assert.equal(lnz.field74[3], 8);
  lnz.field87d4[30] = -2147483648;
  assert.throws(() => updateNativeLnzBallGroups(lnz), /adjacency/);
  assert.equal(lnz.field15110[10], 8);
});
