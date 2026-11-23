import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzParser } from "../../web/petz/native-lnz-parser.js";
import { createNativeLnzTextureRows } from "../../web/petz/native-lnz-texture-row.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const text = value => String.fromCharCode(...value.subarray(0, value.indexOf(0)));
function fixture() {
  const events = [], section = {
    field104: 13, field194: 99, field108: new Int32Array(26),
    field198: { field0: [], field4: 7, field8: 0 },
    field17c: { field0: Array(8), field4: 0, field8: 8, fieldc: 0, field10: null, field14: -1 },
  };
  const world = {
    getNativeLnzParserLocale() { assert.equal(this, world); return "C"; },
    seedNativeLnzSectionRandom(seed) { assert.equal(this, world); events.push(["seed", seed]); },
    nextNativeLnzSectionRandom() { events.push(["rand"]); return 20; },
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      const allocation = Array(size / 4);
      events.push(["allocate", size, allocation]); return allocation;
    },
    freeNativePetConstruction(allocation) { assert.equal(this, world); events.push(["free", allocation]); },
    reportNativeLnzParserWarning(address, line) { events.push(["warning", address, line]); },
  };
  const api = createNativeLnzParser(world);
  return { section, events, world, api, parse: source => api.parse(section, bytes(source)) };
}
const entries = f => f.section.field17c.field0.slice(0, f.section.field17c.field4);
const rows = f => entries(f).map(entry => entry.field4.slice(0, entry.field8).map(text));
const randomCalls = f => f.events.filter(event => event[0] === "rand").length;

test("minimal literal Texture List preserves borrowed row CR, flags and native temporary allocation", () => {
  const f = fixture(), source = bytes("[Texture List]\r\nCoat.bmp 0 4,4\r\n");
  assert.equal(f.api.parse(f.section, source), null);
  const entry = entries(f)[0], row = entry.field4[0];
  assert.equal(text(entry.field0), "[Texture List]");
  assert.equal(entry.field0.buffer, source.buffer); assert.equal(row.buffer, source.buffer);
  assert.equal(row.byteOffset, 16);
  assert.deepEqual(rows(f), [["Coat.bmp 0 4,4\r", ""]]);
  assert.deepEqual([entry.field8, entry.fieldc, entry.field10], [2, 4, 0]);
  assert.deepEqual([f.section.field194, f.section.field198.field4], [0, 0]);
  assert.deepEqual([f.section.field17c.fieldc, f.section.field17c.field10, f.section.field17c.field14], [0, null, -1]);
  assert.deepEqual(f.events.map(e => e.slice(0, 2)), [["seed", 13], ["allocate", 16], ["allocate", 16],
    ["free", f.events[1][2]]]);
  row[0] = 66; assert.equal(source[16], 66);
  assert.equal(randomCalls(f), 0);
});

test("headers truncate after the first literal closing bracket and use unsigned case-sensitive names", () => {
  const f = fixture();
  f.parse(" \t[A] discarded text\nx\n[A]duplicate\nignored\n[a]\ny\n");
  assert.deepEqual(entries(f).map(e => text(e.field0)), ["[A]", "[a]"]);
  assert.deepEqual(rows(f), [["x", ""], ["y", ""]]);
});

test("blank lines close sections, comment-only lines do not, and warnings borrow original rows", () => {
  const f = fixture();
  f.parse("orphan\n[A]\na\n ; comment\n // comment\nb\n \t\r\noutside\n\n[B]\nc");
  assert.deepEqual(rows(f), [["a", "b", ""], ["c", ""]]);
  assert.deepEqual(f.events.filter(e => e[0] === "warning").map(e => [e[1], text(e[2])]),
    [[0x63e104, "orphan"], [0x63e104, "outside"]]);
});

test("comment helper strips earliest delimiter and preceding CRT spaces, not ordinary trailing whitespace", () => {
  const f = fixture();
  f.parse("[A]\na \t ;comment //later\nb \r//comment;later\nc/d/e \r\nterminal/\n  ;ignored\nx //z\n");
  assert.deepEqual(rows(f), [["a", "b", "c/d/e \r", "terminal/", "x", ""]]);
});

test("EOF immediately after a header emits one empty sentinel; empty input emits none", () => {
  const f = fixture(); f.parse(""); assert.deepEqual(entries(f), []);
  f.parse("[A]"); assert.deepEqual(rows(f), [[""]]);
  const g = fixture(); g.parse("[A]\n\n\n"); assert.deepEqual(rows(g), [[""]]);
});

test("duplicate section directives still run and consume RNG while their ordinary rows stay untouched", () => {
  const f = fixture(), source = bytes("[A]\nfirst\n[A]\n#3\n#2\nignored ;not stripped\n");
  f.api.parse(f.section, source);
  assert.deepEqual(rows(f), [["first", ""]]);
  assert.equal(randomCalls(f), 1);
  assert.ok(source.includes(59));
});

test("numbered branch groups select native rand>>2 remainder and ## resets groups", () => {
  const f = fixture();
  f.parse("[A]\n#3\nthree\n#2\ntwo\n#1\none\n##\nalways\n#2\nagain-two\n#1\nagain-one\n");
  assert.deepEqual(rows(f), [["three", "always", "again-two", ""]]);
  assert.equal(randomCalls(f), 2);
  assert.deepEqual([f.section.field194, f.section.field198.field4], [2, 2]);
});

test("indexed directives fill skipped random slots and reuse them without moving sequential cursor", () => {
  const f = fixture(); let n = 0;
  f.world.nextNativeLnzSectionRandom = () => { f.events.push(["rand"]); return ++n * 4; };
  f.parse("[A]\n#4.2\nfour\n#3\nthree\n##\n#2.0\ntwo\n##\n#2\nsequential-two\n");
  assert.deepEqual(rows(f), [["four", "two", "sequential-two", ""]]);
  assert.equal(randomCalls(f), 3);
  assert.equal(f.section.field194, 1);
  assert.deepEqual(f.section.field198.field0.slice(0, 3), [1, 2, 3]);
});

test("letter directives use precomputed case-folded values with no rand consumption", () => {
  const f = fixture(); f.section.field108[0] = 2; f.section.field108[25] = 0;
  f.parse("[A]\n#3.A\nyes\n#2\nno\n##\n#1.z\nlast\n");
  assert.deepEqual(rows(f), [["yes", "last", ""]]);
  assert.equal(randomCalls(f), 0); assert.equal(f.section.field194, 0);
});

test("branch state survives blank lines and headers; directive-like rows outside sections only warn", () => {
  const f = fixture();
  f.parse("#3\n[A]\n#3\none\n\n[B]\ntwo\n#1\nno\n");
  assert.deepEqual(rows(f), [["one", ""], ["two", ""]]);
  assert.equal(randomCalls(f), 1);
  assert.equal(f.events.filter(e => e[0] === "warning").length, 1);
});

test("Default Linez File selects only first accepted raw include, with CR/comment bytes retained", () => {
  const f = fixture(), source = bytes("[Default Linez File]tail\n#2\nchild.lnz ;literal\r\n#1\nnot-selected\n##\nlater.lnz\n[A]\nx\n");
  const next = f.api.parse(f.section, source);
  assert.equal(text(next), "child.lnz ;literal\r");
  assert.equal(next.buffer, source.buffer);
  assert.deepEqual(entries(f).map(e => text(e.field0)), ["[A]"]);
  assert.deepEqual(rows(f), [["x", ""]]);
  assert.equal(randomCalls(f), 1);
});

test("each resource parse reseeds, clears only random count/cursor and appends distinct sections", () => {
  const f = fixture(); f.parse("[A]\n#1\nfirst\n");
  const randomBacking = f.section.field198.field0;
  f.parse("[B]\n#1\nsecond\n");
  assert.deepEqual(rows(f), [["first", ""], ["second", ""]]);
  assert.equal(f.section.field198.field0, randomBacking);
  assert.equal(f.section.field198.field4, 1);
  assert.deepEqual(f.events.filter(e => e[0] === "seed"), [["seed", 13], ["seed", 13]]);
  assert.equal(randomCalls(f), 2);
});

test("row and section growth deep-copies pointer allocations but never the borrowed bytes", () => {
  const f = fixture(); f.section.field17c = { ...f.section.field17c, field0: null, field8: 0 };
  const source = bytes("[A]\na\nb\nc\nd\ne\n[B]\nf\n");
  f.api.parse(f.section, source);
  assert.deepEqual(rows(f), [["a", "b", "c", "d", "e", ""], ["f", ""]]);
  assert.equal(f.section.field17c.field8, 2);
  const [a, b] = entries(f);
  assert.equal(a.fieldc, 8); assert.equal(b.fieldc, 4);
  assert.equal(a.field4[0].buffer, source.buffer);
  const allocated = f.events.filter(e => e[0] === "allocate");
  const oldRecords = allocated.find(e => e[1] === 20)[2];
  assert.equal(oldRecords[0].field4, null);
  assert.ok(f.events.some(e => e[0] === "free" && e[1] === oldRecords));
  assert.deepEqual(allocated.map(e => e[1]), [16, 20, 16, 32, 16, 40, 16, 32, 16]);
});

test("sorted lookup preserves CRT selection callback and replacing live callbacks takes effect", () => {
  const f = fixture(); f.section.field17c.fieldc = 1;
  const seen = [];
  f.world.searchNativeLnzSections = function(name, backing, count, size, compare) {
    assert.equal(this, f.world); assert.equal(size, 20); assert.equal(compare(name, { field0: name }), 0);
    seen.push(text(name)); this.searchNativeLnzSections = () => ({ duplicate: true }); return null;
  };
  f.parse("[A]\nx\n[B]\ny\n");
  assert.deepEqual(seen, ["[A]"]); assert.deepEqual(rows(f), [["x", ""]]);
  assert.equal(f.section.field17c.fieldc, 1);
});

test("warnings can replace allocator and errors propagate without rolling back completed writes", () => {
  const f = fixture(), error = Object.assign(new Error("allocation"), { nativeCode: 37 });
  f.world.reportNativeLnzParserWarning = function() {
    this.allocateNativePetConstruction = () => { throw error; };
  };
  const source = bytes("orphan\n[A]\nx\n");
  assert.throws(() => f.api.parse(f.section, source), value => value === error);
  assert.equal(source[6], 0); assert.equal(f.section.field194, 0);
  assert.equal(f.section.field17c.field4, 0);
});

test("native atoi signed parsing and forced one-byte scan are not JS expression evaluation", () => {
  const f = fixture();
  f.parse("[A]\n#+3\nselected\n#1+99\nnot-selected\n##\n#-2\nnegative-ungated\n");
  assert.deepEqual(rows(f), [["selected", "negative-ungated", ""]]);
  assert.equal(randomCalls(f), 2);
  const g = fixture(); g.parse("[A]\n1 + 2 * 3\n");
  assert.deepEqual(rows(g), [["1 + 2 * 3", ""]]);
});

test("zero divisor faults only after random draw and cursor increment, without nativeCode invention", () => {
  const f = fixture();
  assert.throws(() => f.parse("[A]\n#0\n"), e => /idiv/.test(e.message) && e.nativeCode === undefined);
  assert.equal(randomCalls(f), 1); assert.equal(f.section.field194, 1);
  assert.equal(f.section.field198.field4, 1);
  assert.equal(entries(f)[0].field8, 0);
});

test("malformed brackets, CRT overflow, unsupported locale and invalid table indices remain explicit boundaries", () => {
  assert.throws(() => fixture().parse("[broken\n"), /closing/);
  assert.throws(() => fixture().parse("[A]\n#2147483648\n"), /overflow/);
  assert.throws(() => fixture().parse("[A]\n#3.?\n"), /random-table index/);
  const f = fixture(); f.world.getNativeLnzParserLocale = () => "tr-TR";
  assert.throws(() => f.parse("[A]\n"), /C locale/);
  assert.throws(() => fixture().parse("[A]\n#3.é\n"), /random-table index/);
});

// MSVCRT's isspace and isdigit give a byte from 128 no class in the C locale: at the start of a line, before a
// comment and after a number it is an ordinary character of its row. Inside a comment no byte is looked at.
test("a byte from 128 is neither a space nor a digit: it stays in its row and is not a boundary", () => {
  const f = fixture();
  assert.equal(f.parse("[A]\n\u0080x ;cé\n1é // ÿ\n;\u0080\nÿ\n[é]\n7\u0080\n"), null);
  assert.deepEqual(entries(f).map(entry => text(entry.field0)), ["[A]", "[é]"]);
  assert.deepEqual(rows(f), [["\u0080x", "1é", "ÿ", ""], ["7\u0080", ""]]);
});

test("missing and async services reject rather than report successful empty parsing", () => {
  const f = fixture(); delete f.world.seedNativeLnzSectionRandom;
  assert.throws(() => f.parse(""), /seedNativeLnzSectionRandom/);
  const g = fixture(); g.world.getNativeLnzParserLocale = () => Promise.resolve("C");
  assert.throws(() => g.parse(""), /synchronous/);
  const h = fixture(); delete h.world.nextNativeLnzSectionRandom;
  assert.throws(() => h.parse("[A]\n#3\n"), /nextNativeLnzSectionRandom/);
});

test("literal Texture List row feeds the actual CRT texture-row parser without replacing its bytes", () => {
  const f = fixture(); f.world.getNativeLnzTextureLocale = () => "C";
  f.parse("[Texture List]\r\nCoat.bmp 0 4,4\r\n");
  const row = {}, source = entries(f)[0].field4[0], reader = createNativeLnzTextureRows(f.world);
  reader.read(source, row);
  assert.deepEqual([text(row.path), row.mode, row.width, row.height, row.end], ["Coat.bmp", 0, 4, 4, false]);
  assert.equal(row.stream.bytes.buffer, source.buffer);
  reader.destroy(row);
});
