import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeLnzAddBallSections } from "../../web/petz/native-lnz-add-ball-sections.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const defaults = [-1, 0, 0, 0, 248, -1, 0, -1, -1, 0, 0, 0, -1, -1];
function fixture(lines = [], count = 4) {
  const section = { rows: lines.map(bytes), cursor: 0 };
  const lnz = { field8: 67, fieldc: 9, field10: 8, field1510c: 7, field15108: 6,
    field15110: new Int32Array(count * 14).fill(1234) };
  const world = { getNativeLnzParserLocale() { assert.equal(this, world); return "C"; } };
  const nextLine = function(current) {
    assert.equal(this, world); assert.equal(current, section);
    const line = current.rows[current.cursor] ?? null;
    if (line === null || line[0] === 0) return null;
    current.cursor++;
    return line;
  };
  const api = createNativeLnzAddBallSections(world, { nextLine });
  return { lnz, world, section, api, load: () => api.loadAddBall(lnz, section),
    override: () => api.loadAddBallOverride(lnz, section) };
}

test("Add Ball writes14 explicit defaults and maps15 input columns, discarding only column6", () => {
  const f = fixture(["2,10,20,30,0,255,999,7,8,9,10,11,12,13,14"], 2);
  const backing = f.lnz.field15110;
  f.load();
  assert.deepEqual([...backing.slice(0, 14)], [2, 10, 20, 30, 244, 245, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual([...backing.slice(14)], Array(14).fill(1234));
  assert.equal(f.lnz.field15110, backing);
  assert.deepEqual([f.lnz.fieldc, f.lnz.field10, f.lnz.field1510c, f.lnz.field15108], [1, 1, 0, 1]);
});

test("empty selected section resets only flags and counts without touching backing or locale", () => {
  const f = fixture(); delete f.world.getNativeLnzParserLocale;
  const before = f.lnz.field15110.slice();
  f.load();
  assert.deepEqual(f.lnz.field15110, before);
  assert.deepEqual([f.lnz.fieldc, f.lnz.field10, f.lnz.field1510c, f.lnz.field15108], [0, 0, 0, 0]);
  assert.equal(f.section.cursor, 0);
});

test("truncated and whitespace rows retain original defaults while failed conversion writes0 once", () => {
  const f = fixture(["2", "  \t", "q"]);
  f.load();
  assert.deepEqual([...f.lnz.field15110.slice(0, 14)], [2, ...defaults.slice(1)]);
  assert.deepEqual([...f.lnz.field15110.slice(14, 28)], defaults);
  assert.deepEqual([...f.lnz.field15110.slice(28, 42)], [0, ...defaults.slice(1)]);
  assert.equal(f.lnz.fieldc, 3); assert.equal(f.lnz.field10, 3);
});

for (const [last, expected, flag] of [["", [-1, -1], 0], [",12", [12, -1], 0],
  [",12,-1", [12, -1], 0], [",12,0", [12, 0], 1], [",12,q", [12, 0], 1]]) {
  test(`optional words12/13 are EOF-gated: ${last || "absent"}`, () => {
    const f = fixture([`2,1,2,3,55,66,777,4,5,6,7,8,9${last}`]);
    const view = f.lnz.field15108 = Uint8Array.of(9, 88);
    f.load();
    assert.deepEqual([...f.lnz.field15110.slice(12, 14)], expected);
    assert.deepEqual([...view], [flag, 88]);
  });
}

test("both color members use definition aliases and unrelated columns remain literal", () => {
  const f = fixture(["2,0,255,8,8,9,111,9,255,8,0,255,8", "2,9,8,255,255,0,111"]);
  f.load();
  assert.deepEqual([...f.lnz.field15110.slice(1, 12)], [0, 255, 8, 248, 7, 9, 255, 8, 0, 255, 8]);
  assert.deepEqual([...f.lnz.field15110.slice(14 + 4, 14 + 6)], [245, 244]);
});

test("added-parent resolution performs one-level flattening with wrapped XYZ addition", () => {
  const f = fixture(["2,2147483647,20,30", "67,1,2,3", "68,1,2,3"]);
  f.load();
  assert.deepEqual([...f.lnz.field15110.slice(14, 18)], [2, -2147483648, 22, 33]);
  assert.deepEqual([...f.lnz.field15110.slice(28, 32)], [2, -2147483647, 24, 36]);
});

test("parent references can read supplied future backing and self-reference doubles XYZ", () => {
  const future = fixture(["69,1,2,3"]);
  future.lnz.field15110.set([70, 10, 20, 30], 28);
  future.load();
  assert.deepEqual([...future.lnz.field15110.slice(0, 4)], [70, 11, 22, 33]);
  const self = fixture(["67,1,2,3"]); self.load();
  assert.deepEqual([...self.lnz.field15110.slice(0, 4)], [67, 2, 4, 6]);
});

test("int scanner keeps parsing after clamp and preserves native octal/hex recognition", () => {
  const f = fixture(["02,2147483648,-2147483649,0x10,010,011,7,4", "08 4 5"]);
  f.load();
  assert.deepEqual([...f.lnz.field15110.slice(0, 7)], [2, 2147483647, -2147483648, 16, 248, 7, 4]);
  assert.deepEqual([...f.lnz.field15110.slice(14, 18)], [0, 8, 4, 5]);
});

test("failed parent access retains parsed values, aliases, flag, and previous counts", () => {
  const f = fixture(["2,1,2,3", "999,4,5,6,0,9,111,1,2,3,4,5,6,7,0"], 2);
  assert.throws(() => f.load(), /native memory boundary/);
  assert.equal(f.lnz.fieldc, 1); assert.equal(f.lnz.field10, 0); assert.equal(f.lnz.field15108, 1);
  assert.deepEqual([...f.lnz.field15110.slice(14, 20)], [999, 4, 5, 6, 244, 7]);
  assert.equal(f.section.cursor, 2);
});

test("short backing preserves native per-store initialization order", () => {
  const f = fixture(["2"]); f.lnz.field15110 = new Int32Array(3).fill(77);
  assert.throws(() => f.load(), /field15110\[3\]/);
  assert.deepEqual([...f.lnz.field15110], [-1, 77, 77]);
  assert.equal(f.lnz.fieldc, 0); assert.equal(f.section.cursor, 1);
});

test("no artificial count cap replaces native32-bit record addressing", () => {
  const f = fixture(["2,1,2,3"]);
  const api = createNativeLnzAddBallSections(f.world, { nextLine() {
    if (f.section.cursor++) return null;
    f.lnz.fieldc = 0x20000000; return f.section.rows[0];
  } });
  api.loadAddBall(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field15110.slice(0, 4)], [2, 1, 2, 3]);
  assert.equal(f.lnz.field10, 0x20000001);
});

test("override changes only existing XYZ, never counts, colors, parents, or flags", () => {
  const f = fixture(["68,10,20,30", "67,-1,0x10,010"]), before = structuredClone(f.lnz);
  f.override();
  before.field15110.set([10, 20, 30], 15); before.field15110.set([-1, 16, 8], 1);
  assert.deepEqual(f.lnz, before);
});

test("override retains unwritten coordinates and does not dereference failed integer destinations", () => {
  const f = fixture(["68,4", "  ", "69,q", "-1"]);
  f.override();
  assert.deepEqual([...f.lnz.field15110.slice(15, 18)], [4, 1234, 1234]);
  assert.deepEqual([...f.lnz.field15110.slice(29, 32)], [0, 1234, 1234]);
  assert.equal(f.section.cursor, 4);
  const first = fixture(["  "]);
  assert.throws(() => first.override(), /initialized native index scratch/);
  assert.deepEqual([...first.lnz.field15110], Array(56).fill(1234));
});

test("override uses unchecked base-relative indices and wrapped addresses", () => {
  const invalid = fixture(["67,1,2,3", "66,4,5,6"]);
  assert.throws(() => invalid.override(), /native memory boundary/);
  assert.deepEqual([...invalid.lnz.field15110.slice(1, 4)], [1, 2, 3]);
  const wrapped = fixture([`${0x20000000 + 67},4,5,6`]); wrapped.override();
  assert.deepEqual([...wrapped.lnz.field15110.slice(1, 4)], [4, 5, 6]);
});

test("synchronous nextLine and explicit C locale are required only on reached paths", () => {
  const empty = fixture(); delete empty.world.getNativeLnzParserLocale; delete empty.lnz.field8;
  delete empty.lnz.field15110; empty.override(); empty.load();
  for (const locale of ["other", Promise.resolve("C")]) {
    const f = fixture(["2"]); f.world.getNativeLnzParserLocale = () => locale;
    assert.throws(() => f.load(), /locale|synchronous/);
    assert.deepEqual([...f.lnz.field15110], Array(56).fill(1234));
    assert.equal(f.lnz.fieldc, 0); assert.equal(f.section.cursor, 1);
  }
  const f = fixture();
  const api = createNativeLnzAddBallSections(f.world, { nextLine: () => Promise.resolve(null) });
  assert.throws(() => api.loadAddBall(f.lnz, f.section), /synchronous nextLine/);
});

test("original Alley Cat AC resource produces actual added rows with no host parser substitute", {
  skip: !process.env.PETZ_GAME_DIR,
}, () => {
  const data = readFileSync(join(process.env.PETZ_GAME_DIR, "Resource", "Catz", "Alley Cat.cat"));
  const hash = value => createHash("sha256").update(value).digest("hex");
  assert.equal(hash(data), "b44016b5e06bae60d5df2c3b3b5ba4181df44d8f102f2ca3a529bc5292f809d7");
  const resource = data.subarray(48368, 48368 + 16956);
  assert.equal(hash(resource), "119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b");
  const text = resource.toString("latin1"), start = text.indexOf("[Add Ball]") + 10;
  const rows = text.slice(start, text.indexOf("[", start)).split(/\r?\n/)
    .map(row => row.split(";")[0].trim()).filter(Boolean);
  assert.equal(rows.length, 27);
  const f = fixture(rows, 27); f.load();
  assert.deepEqual([...f.lnz.field15110.slice(0, 14)], [2, 3, -12, -258, 55, 244, 0, -1, -1, 50, 0, 1, -1, -1]);
  assert.deepEqual([...f.lnz.field15110.slice(-14)], [31, -2, 25, 0, 15, 244, 0, -1, -1, 10, 0, 0, 2, -1]);
  assert.equal(f.lnz.fieldc, 27); assert.equal(f.lnz.field10, 27); assert.equal(f.lnz.field15108, 0);
});
