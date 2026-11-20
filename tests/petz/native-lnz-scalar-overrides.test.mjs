import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzScalarOverrides } from "../../web/petz/native-lnz-scalar-overrides.js";
import { NATIVE_LNZ_LOADING_CONSUMERS } from "../../web/petz/native-lnz-loading.js";

const descriptors = NATIVE_LNZ_LOADING_CONSUMERS.slice(10, 13);
const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
function fixture(lines = []) {
  const section = { rows: lines.map(line => line === null ? null : bytes(line)), cursor: 0 };
  const lnz = {
    field8: 3, fieldc: 1,
    field1d270: new Int32Array(512).fill(101),
    field1ca70: new Int32Array(512).fill(102),
    fielde7d4: new Int32Array(512).fill(103),
    field15110: new Int32Array(14 * 4).fill(104),
  };
  const world = {
    getNativeLnzParserLocale() { assert.equal(this, world); return "C"; },
  };
  const nextLine = current => {
    assert.equal(current, section);
    const line = current.rows[current.cursor] ?? null;
    if (line === null || line[0] === 0) return null;
    current.cursor++;
    return line;
  };
  const api = createNativeLnzScalarOverrides(world, { nextLine });
  return { lnz, section, world, api, load: (descriptor = descriptors[0]) => api.load(lnz, section, descriptor) };
}

test("descriptors match the actual caller destination/accessor pairs", () => {
  assert.deepEqual(descriptors.map(({ name, destination, transformVtable }) =>
    [name, destination, transformVtable]), [
    ["[Ball Size Override]", 0x1d270, 0x5aa4e4],
    ["[Fuzz Override]", 0x1ca70, 0x5aa4dc],
    ["[Outline Color Override]", 0xe7d4, 0x5aa4d4],
  ]);
});

for (const [descriptor, member] of descriptors.map((value, index) => [value, [9, 6, 5][index]])) {
  test(`${descriptor.name} writes base and exact14-word added members without resetting backing`, () => {
    const f = fixture(["0, -7", "2 8", "3, 9", "4, -1", "0, 77"]);
    const before = structuredClone(f.lnz), backing = f.lnz[`field${descriptor.destination.toString(16)}`];
    const added = f.lnz.field15110;
    assert.equal(f.load(descriptor), undefined);
    const field = `field${descriptor.destination.toString(16)}`;
    before[field][0] = 77; before[field][2] = 8;
    before.field15110[member] = 9; before.field15110[14 + member] = -1;
    assert.deepEqual(f.lnz, before);
    assert.equal(f.lnz[field], backing);
    assert.equal(f.lnz.field15110, added);
    assert.equal(f.section.cursor, 5);
  });
}

test("outline override retains0,255,8,9 for base and added definitions, without palette aliases", () => {
  const f = fixture(["0,0", "1,255", "2,8", "3,9", "4,0", "5,255", "6,8"]);
  f.load(descriptors[2]);
  assert.deepEqual([...f.lnz.fielde7d4.slice(0, 3)], [0, 255, 8]);
  assert.deepEqual([5, 19, 33, 47].map(i => f.lnz.field15110[i]), [9, 0, 255, 8]);
});

test("no rows, NUL row or null row does not read counts, backing or locale", () => {
  for (const lines of [[], [""], [null]]) {
    const f = fixture(lines);
    delete f.world.getNativeLnzParserLocale;
    assert.equal(f.api.load({}, f.section, descriptors[0]), undefined);
    assert.equal(f.section.cursor, 0);
  }
});

test("an empty row terminates without advancing or consuming subsequent rows", () => {
  const f = fixture(["1,55", "", "2,66"]);
  f.load();
  assert.equal(f.section.cursor, 1);
  assert.deepEqual([...f.lnz.field1d270.slice(0, 3)], [101, 55, 101]);
});

test("fieldc, total count, omissions and parents are not scalar override gates", () => {
  const f = fixture(["6,88"]);
  delete f.lnz.fieldc;
  f.lnz.field35cc = new Uint8Array(512).fill(1);
  f.lnz.field15110[42] = -999;
  f.load();
  assert.equal(f.lnz.field15110[51], 88);
  assert.equal(f.lnz.field15110[42], -999);
  assert.equal(f.lnz.field1d270[6], 101);
});

test("base writes do not require added backing; added writes do not require base backing", () => {
  const base = fixture(["2,55"]);
  delete base.lnz.field15110;
  base.load();
  assert.equal(base.lnz.field1d270[2], 55);
  const added = fixture(["3,66"]);
  delete added.lnz.field1d270;
  added.load();
  assert.equal(added.lnz.field15110[9], 66);
});

test("negative indices are not wildcards; completed writes survive the explicit memory boundary", () => {
  for (const descriptor of descriptors) {
    const f = fixture(["0,55", "-1,77", "1,88"]);
    assert.throws(() => f.load(descriptor), /native memory boundary/);
    const values = f.lnz[`field${descriptor.destination.toString(16)}`];
    assert.deepEqual([...values.slice(0, 3)], [55, values[2], values[2]]);
    assert.equal(f.section.cursor, 2);
    assert.deepEqual([...f.lnz.field15110], Array(56).fill(104));
  }
});

test("signed field8 alone selects base or added addressing, even when negative", () => {
  const f = fixture(["-1,10", "0,20"]);
  f.lnz.field8 = -1;
  f.load();
  assert.equal(f.lnz.field15110[9], 10);
  assert.equal(f.lnz.field15110[23], 20);
  assert.equal(f.lnz.field1d270[0], 101);
});

test("x86 subtraction and scaled address arithmetic retain DWORD wrapping", () => {
  const base = fixture(["1073741824,11", "-1073741824,22"]);
  base.lnz.field8 = 2147483647;
  base.load();
  assert.equal(base.lnz.field1d270[0], 22);
  const added = fixture(["0,33"]);
  added.lnz.field8 = -2147483648;
  added.load();
  assert.equal(added.lnz.field15110[9], 33);
});

test("the pinned stream accepts comma/whitespace and octal/hex, ignores extra columns", () => {
  const f = fixture(["0x1,010,999", "02 \t -0x10 trailing", "3,2147483648", "4,-2147483649"]);
  f.load();
  assert.deepEqual([...f.lnz.field1d270.slice(0, 3)], [101, 8, -16]);
  assert.equal(f.lnz.field15110[9], 2147483647);
  assert.equal(f.lnz.field15110[23], -2147483648);
});

test("failed extraction writes zero on scanner failure, but ipfx failure retains old values", () => {
  const f = fixture(["1,77", "2,bad", "0", "1,88", "bad"]);
  f.load();
  assert.deepEqual([...f.lnz.field1d270.slice(0, 3)], [88, 88, 0]);
});

test("whitespace rows reuse stack cells including the relative added index written by the previous row", () => {
  const f = fixture(["4,55", " \t", "2,66", "\t"]);
  f.load();
  assert.equal(f.lnz.field15110[23], 55);
  assert.equal(f.lnz.field1d270[1], 55);
  assert.equal(f.lnz.field1d270[2], 66);
});

test("first unread scratch cells fail explicitly and are not borrowed from existing backing", () => {
  for (const [line, error] of [
    [" \t", /initialized native index scratch DWORD/],
    ["1", /initialized native value scratch DWORD/],
    ["1,", /initialized native value scratch DWORD/],
    ["bad", /initialized native value scratch DWORD/],
  ]) {
    const f = fixture([line]), before = structuredClone(f.lnz);
    assert.throws(() => f.load(), error);
    assert.deepEqual(f.lnz, before);
    assert.equal(f.section.cursor, 1);
  }
});

test("scratch cells are local to each load call, not retained on the factory", () => {
  const f = fixture(["1,55"]);
  f.load();
  f.section.rows = [bytes("2")]; f.section.cursor = 0;
  assert.throws(() => f.load(), /initialized native value scratch DWORD/);
  assert.equal(f.lnz.field1d270[1], 55);
  assert.equal(f.lnz.field1d270[2], 101);
});

test("missing, wrong-type and insufficient backing fail only at reached stores", () => {
  for (const value of [undefined, [], new Uint32Array(1), new Int32Array(1)]) {
    const f = fixture(["0,55", "2,66"]);
    f.lnz.field1d270 = value;
    assert.throws(() => f.load(), /allocated field1d270/);
    assert.equal(f.section.cursor, value instanceof Int32Array ? 2 : 1);
    if (value instanceof Int32Array) assert.equal(value[0], 55);
  }
  const f = fixture(["3,11", "7,22"]);
  assert.throws(() => f.load(), /allocated field15110/);
  assert.equal(f.lnz.field15110[9], 11);
});

test("locale and descriptor boundaries are explicit; callbacks are synchronous and live", () => {
  for (const callback of [undefined, () => "en-US", () => Promise.resolve("C")]) {
    const f = fixture(["0,1"]);
    f.world.getNativeLnzParserLocale = callback;
    assert.throws(() => f.load(), /getNativeLnzParserLocale|explicit C locale/);
    assert.equal(f.section.cursor, 1);
    assert.equal(f.lnz.field1d270[0], 101);
  }
  const f = fixture(["0,55"]);
  assert.throws(() => f.load({ ...descriptors[0], transformVtable: 0x5aa4d4 }), /verified scalar descriptor/);
  assert.equal(f.section.cursor, 0);
  f.load();
  f.section.rows.push(bytes("1,66"));
  f.world.getNativeLnzParserLocale = () => "other";
  assert.throws(() => f.load(), /explicit C locale/);
  assert.equal(f.lnz.field1d270[0], 55);
});
