import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzTextureRows, createNativeLnzInputStream } from "../../web/petz/native-lnz-texture-row.js";
import { createNativeLnzTextures } from "../../web/petz/native-lnz-textures.js";

const bytes = text => Uint8Array.from([...text].map(character => character.charCodeAt(0)).concat(0));
const text = path => String.fromCharCode(...path.subarray(0, path.indexOf(0)));
const world = { getNativeLnzTextureLocale() { assert.equal(this, world); return "C"; } };
const api = createNativeLnzTextureRows(world);
const parse = (line, stack) => {
  const row = {};
  api.read(typeof line === "string" ? bytes(line) : line, row, stack);
  return row;
};

// Also exercised against installed native x64 MSVCIRT as corroboration;
// x86 instruction hashes, import identity and EXE call order are pinned by
// test_native_lnz_texture_row.py. EOF/fail are 1/2, not modern iostream flags.
for (const [line, mode, width, height, state] of [
  ["Coat.bmp 0 4,4", 0, 4, 4, 1],
  ["coat 1", 1, 256, 256, 1],
  ["coat 1 4", 1, 4, 256, 3],
  ["coat 1 4 ", 1, 4, 256, 3],
  ["coat 1 4,", 1, 4, 256, 3],
  ["coat 1 ,4", 1, 0, 256, 2],
  ["coat x 4,4", 0, 256, 256, 2],
  ["coat 1 4x8", 1, 4, 0, 2],
  ["coat 1 4 8", 1, 4, 8, 1],
  ["coat 1 09,8", 1, 0, 9, 0],
  ["coat 1 0x,8", 1, 0, 256, 2],
  ["coat 010 010,0x20", 8, 8, 32, 1],
  ["coat 0x10 +4,-2", 16, 4, -2, 1],
  ["coat 1.5 4,4", 1, 0, 256, 2],
  ["coat 1 1234567890123456,2", 1, 2147483647, 6, 0],
  ['"coat fur.bmp" 1 4,4', 0, 256, 256, 2],
  ["coat 1 4;8", 1, 4, 0, 2],
  ["coat 1 +,8", 1, 0, 256, 2],
  ["coat -2147483649 -2147483649,2147483648", -2147483648, -2147483648, 2147483647, 1],
  ["coat 1 -0X10,+010", 1, -16, 8, 1],
  ["coat 1 4,4 ; ignored trailing bytes", 1, 4, 4, 0],
]) {
  test(`legacy CRT extraction: ${JSON.stringify(line)}`, () => {
    const row = parse(line);
    assert.deepEqual([row.mode, row.width, row.height, row.stream.state], [mode, width, height, state]);
    assert.equal(text(row.path), line.split(" ")[0]);
    assert.equal(row.end, false);
    api.destroy(row);
    assert.equal(row.stream.bytes, null);
    assert.equal(row.stream.istrstreamDestroyed, true);
    assert.equal(row.stream.iosDestroyed, true);
  });
}

test("all six C whitespace bytes are skipped, but quotes/backslashes/commas are ordinary path bytes", () => {
  const row = parse('\t\r\n\v\f "\\Coat,fur.bmp" \t0\r\n4 \t,\v4');
  assert.equal(text(row.path), '"\\Coat,fur.bmp"');
  assert.deepEqual([row.mode, row.width, row.height, row.stream.state], [0, 4, 4, 1]);
  api.destroy(row);
});

test("path is byte-preserving, including non-ASCII C-locale bytes and embedded-NUL termination", () => {
  const row = parse(Uint8Array.of(0xa0, 0xe9, 92, 65, 32, 49, 0, 32, 50));
  assert.deepEqual(row.path, Uint8Array.of(0xa0, 0xe9, 92, 65, 0));
  assert.deepEqual([row.mode, row.width, row.height], [1, 256, 256]);
  api.destroy(row);
});

for (const line of ["end", "END", "EnDwhatever", "end.bmp garbage", "end -0x20"]) {
  test(`three-byte CRT case-insensitive end prefix: ${line}`, () => {
    const row = parse(line);
    assert.equal(row.end, true);
    assert.deepEqual([row.width, row.height], [256, 256]);
    api.destroy(row);
  });
}

test("no semicolon/comment/quoted-name grammar is invented", () => {
  const row = parse(";not-a-comment 1");
  assert.equal(text(row.path), ";not-a-comment");
  assert.equal(row.mode, 1);
  api.destroy(row);
  assert.throws(() => parse("coat,1"), /initialized native mode/);
});

test("failure before extraction is different from a malformed number that writes zero", () => {
  for (const line of ["", "\t \n", "coat", "coat \t"]) {
    const row = {};
    assert.throws(() => api.read(bytes(line), row), /initialized native (path stack bytes|mode stack DWORD)/);
    assert.equal(row.stream.bytes, null);
    assert.equal(row.stream.iosDestroyed, true);
  }
  const row = parse("coat +");
  assert.deepEqual([row.mode, row.stream.state, row.stream.position], [0, 2, 5]);
  api.destroy(row);
});

test("one producer activation reuses initialized path/mode cells after failed ipfx", () => {
  const stack = {};
  let row = parse("first 19", stack);
  api.destroy(row);
  row = parse("second", stack);
  assert.deepEqual([text(row.path), row.mode, row.stream.state], ["second", 19, 3]);
  api.destroy(row);
  row = parse("  \t", stack);
  assert.deepEqual([text(row.path), row.mode, row.width, row.height, row.stream.state], ["second", 19, 256, 256, 3]);
  api.destroy(row);
  assert.throws(() => parse("third"), /initialized native mode/);
});

test("native unbounded path extraction is not turned into silent truncation", () => {
  const row = parse(`${"x".repeat(259)} 0`);
  assert.equal(row.path.length, 260);
  api.destroy(row);
  assert.throws(() => parse(`${"x".repeat(260)} 0`), /260-byte stack buffer/);
});

test("explicit locale/synchronous service contract, valid line storage and lifetime", () => {
  assert.throws(() => createNativeLnzTextureRows({}).read(bytes("end"), {}), /getNativeLnzTextureLocale/);
  assert.throws(() => createNativeLnzTextureRows({ getNativeLnzTextureLocale: () => "en-US" }).read(bytes("end"), {}), /explicit C locale/);
  assert.throws(() => createNativeLnzTextureRows({ getNativeLnzTextureLocale: async () => "C" }).read(bytes("end"), {}), /synchronous/);
  assert.throws(() => api.read(Uint8Array.of(65), {}), /NUL-terminated/);
  const row = parse("end");
  assert.throws(() => api.read(bytes("end"), row), /unconstructed/);
  api.destroy(row);
  assert.throws(() => api.destroy(row), /live istrstream/);
});

test("canonical producer uses built-in parser and does not fetch beyond end", () => {
  const lnz = { field8cc: { field0: [], field4: 0, field8: 0 }, field8b8: null, field8d8: -1 };
  const section = { field17c: { field10: { field4: [bytes("EnD"), bytes("unreachable")], field8: 2 }, field14: 0 } };
  createNativeLnzTextures(world).populate(lnz, section);
  assert.equal(lnz.field8d8, 0);
  assert.equal(section.field17c.field14, 1);
});

test("shared scanner owns the same live bytes and rejects extraction after destruction", () => {
  const line = bytes("1 2"), stream = createNativeLnzInputStream(line), cell = {};
  stream.integer(cell);
  assert.equal(cell.value, 1);
  line[2] = 57;
  stream.integer(cell);
  assert.equal(cell.value, 9);
  stream.destroy();
  assert.equal(stream.bytes, null);
  assert.equal(stream.istrstreamDestroyed, true);
  assert.equal(stream.iosDestroyed, true);
  assert.throws(() => stream.integer(cell), /live istrstream/);
  assert.throws(() => stream.destroy(), /live istrstream/);
});
