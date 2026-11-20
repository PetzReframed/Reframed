import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzWhiskers } from "../../web/petz/native-lnz-whiskers.js";

const bytes = text => new TextEncoder().encode(`${text}\0`);
function fixture(rows = [], locale = "C") {
  const lnz = {
    field8: 67, field10014: new Int32Array(48).fill(99),
    field100d4: new Int32Array(1536).fill(99),
    fieldd7d4: Int32Array.from({ length: 512 }, (_, i) => 200 + i),
    field15110: new Int32Array(28).fill(-77),
  };
  lnz.field15110[4] = 244; lnz.field15110[18] = 245;
  const section = { rows: rows.map(bytes), position: 0 }, calls = [];
  const consumer = createNativeLnzWhiskers({ getNativeLnzParserLocale() { calls.push("locale"); return locale; } }, {
    nextLine(actual) {
      assert.equal(actual, section);
      calls.push("next");
      const row = actual.rows[actual.position];
      if (!row || row[0] === 0) return null;
      actual.position++;
      return row;
    },
  });
  return { lnz, section, calls, load: () => consumer.load(lnz, section) };
}
const triple = (lnz, index) => [...lnz.field10014.slice(index * 3, index * 3 + 3)];
const packed = (lnz, ball) => {
  const words = lnz.field100d4.slice(ball * 3 + 1, ball * 3 + 3);
  return Array.from({ length: 8 }, (_, i) => (words[i >>> 2] >>> ((i % 4) * 8)) & 255);
};

test("selected empty section clears both regions before nextLine without requiring ball fields or locale", () => {
  const lnz = { field10014: new Int32Array(49).fill(99), field100d4: new Int32Array(1537).fill(99) };
  const section = {};
  createNativeLnzWhiskers({}, { nextLine(actual) {
    assert.equal(actual, section);
    assert.ok(lnz.field10014.slice(0, 48).every(value => value === 0));
    assert.ok(lnz.field100d4.slice(0, 1536).every(value => value === 0));
    return null;
  } }).load(lnz, section);
  assert.equal(lnz.field10014[48], 99);
  assert.equal(lnz.field100d4[1536], 99);
});

test("base and added outlines, repeated source balls, and packed row indices use native offsets", () => {
  const f = fixture(["12, 5, 999", "12 67", "13,68", "12, 6"]);
  f.load();
  assert.deepEqual(Array.from({ length: 4 }, (_, i) => triple(f.lnz, i)),
    [[12, 5, 205], [12, 67, 244], [13, 68, 245], [12, 6, 206]]);
  assert.equal(f.lnz.field100d4[12 * 3], 3);
  assert.deepEqual(packed(f.lnz, 12), [0, 1, 3, 0, 0, 0, 0, 0]);
  assert.equal(f.lnz.field100d4[13 * 3], 1);
  assert.deepEqual(packed(f.lnz, 13), [2, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(triple(f.lnz, 4), [0, 0, 0]);
  assert.equal(f.calls.filter(call => call === "next").length, 5);
});

test("equal endpoints are ordinary input, not a selected-section sentinel", () => {
  const f = fixture(["4,4", "1,2"]);
  f.load();
  assert.deepEqual(triple(f.lnz, 0), [4, 4, 204]);
  assert.deepEqual(triple(f.lnz, 1), [1, 2, 202]);
  assert.equal(f.lnz.field100d4[12], 1);
});

test("failed extraction retains zeroed destination cells, never preceding row values", () => {
  const f = fixture(["4,5", "7", " ", "bad,9", "2,bad", "3,,8"]);
  f.load();
  assert.deepEqual(Array.from({ length: 6 }, (_, i) => triple(f.lnz, i)),
    [[4, 5, 205], [7, 0, 200], [0, 0, 200], [0, 0, 200], [2, 0, 200], [3, 0, 200]]);
});

test("shared legacy scanner supplies octal, hexadecimal, optional comma and C whitespace", () => {
  const f = fixture(["010,0x10", "+2 \t 011", "08,5"]);
  f.load();
  assert.deepEqual(triple(f.lnz, 0), [8, 16, 216]);
  assert.deepEqual(triple(f.lnz, 1), [2, 9, 209]);
  assert.deepEqual(triple(f.lnz, 2), [0, 8, 208]);
});

test("terminating empty row does not advance and a later activation clears old records", () => {
  const f = fixture(["1,2", "", "3,4"]);
  f.load();
  assert.equal(f.section.position, 1);
  assert.deepEqual(triple(f.lnz, 1), [0, 0, 0]);
  f.load();
  assert.equal(f.section.position, 1);
  assert.ok(f.lnz.field10014.every(value => value === 0));
  assert.ok(f.lnz.field100d4.every(value => value === 0));
});

test("sixteen rows complete; seventeenth row is consumed and explicitly rejects native cross-field corruption", () => {
  const f = fixture(Array.from({ length: 16 }, (_, i) => `${i},20`));
  f.load();
  assert.deepEqual(triple(f.lnz, 15), [15, 20, 220]);
  const overflow = fixture(Array.from({ length: 17 }, (_, i) => `${i},20`));
  assert.throws(overflow.load, /seventeenth triple/);
  assert.equal(overflow.section.position, 17);
  assert.deepEqual([...overflow.lnz.field10014], [...f.lnz.field10014]);
  assert.deepEqual([...overflow.lnz.field100d4], [...f.lnz.field100d4]);
});

test("adjacency has no eight-index guard: ninth entry overwrites the next record count", () => {
  const f = fixture([...Array(9).fill("0,20"), "1,20"]);
  f.load();
  assert.equal(f.lnz.field100d4[0], 9);
  assert.deepEqual(packed(f.lnz, 0), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(f.lnz.field100d4[3], 9);
  assert.equal(f.lnz.field100d4[6], 9);
});

test("packed spill beyond final adjacency record fails after writing the current triple", () => {
  const f = fixture(Array(9).fill("511,20"));
  assert.throws(f.load, /packed whisker adjacency byte/);
  assert.equal(f.lnz.field100d4[511 * 3], 8);
  assert.deepEqual(triple(f.lnz, 8), [511, 20, 220]);
});

test("bad second endpoint fails after endpoint writes but before outline or adjacency", () => {
  for (const value of [-1, 69, 2147483647]) {
    const f = fixture(["1,2", `3,${value}`]);
    assert.throws(f.load, /base whisker ball|added definitions/);
    assert.deepEqual(triple(f.lnz, 0), [1, 2, 202]);
    assert.deepEqual(triple(f.lnz, 1), [3, value, 0]);
    assert.equal(f.lnz.field100d4[3], 1);
    assert.equal(f.lnz.field100d4[9], 0);
  }
});

test("bad first endpoint fails only after both endpoints and outline have been written", () => {
  for (const value of [-1, 512, 2147483647]) {
    const f = fixture([`${value},2`]);
    assert.throws(f.load, /first whisker ball/);
    assert.deepEqual(triple(f.lnz, 0), [value, 2, 202]);
    assert.ok(f.lnz.field100d4.every(value => value === 0));
  }
});

test("missing base count or outline backing is an explicit reached boundary, not fabricated data", () => {
  const f = fixture(["3,2"]);
  delete f.lnz.field8;
  assert.throws(f.load, /signed DWORD/);
  assert.deepEqual(triple(f.lnz, 0), [3, 2, 0]);
  const g = fixture(["3,2"]);
  delete g.lnz.fieldd7d4;
  assert.throws(g.load, /base outlines/);
  assert.deepEqual(triple(g.lnz, 0), [3, 2, 0]);
});

test("short reset backings retain every completed store and do not fetch a row", () => {
  for (const field of ["field10014", "field100d4"]) {
    const f = fixture(["1,2"]);
    f.lnz[field] = new Int32Array(3).fill(99);
    assert.throws(f.load, /allocated/);
    assert.deepEqual([...f.lnz[field]], [0, 0, 0]);
    assert.deepEqual(f.calls, []);
    if (field === "field100d4") assert.ok(f.lnz.field10014.every(value => value === 0));
    else assert.ok(f.lnz.field100d4.every(value => value === 99));
  }
});

test("non-C or asynchronous locale and invalid row bytes fail after reset and row consumption", () => {
  for (const locale of ["en-US", Promise.resolve("C")]) {
    const f = fixture(["1,2"], locale);
    assert.throws(f.load, /explicit C locale/);
    assert.equal(f.section.position, 1);
    assert.ok(f.lnz.field10014.every(value => value === 0));
  }
  const f = fixture(["1,2"]);
  assert.throws(() => createNativeLnzWhiskers({}, { nextLine: () => bytes("1,2") }).load(f.lnz, {}), /getNativeLnzParserLocale/);
  f.section.rows[0] = new Uint8Array([49, 44, 50]);
  assert.throws(f.load, /NUL-terminated/);
  assert.equal(f.section.position, 1);
});
