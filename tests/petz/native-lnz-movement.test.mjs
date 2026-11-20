import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzMovement } from "../../web/petz/native-lnz-movement.js";

const bytes = text => Uint8Array.from([...Buffer.from(text), 0]);
function fixture(lines = []) {
  const section = { lines: lines.map(bytes), cursor: 0 }, events = [];
  const lnz = {
    field8: 67, field12904: 99, field12908: new Int32Array(512 * 5).fill(77),
    field1b268: 9, field1b26c: 98, field1b270: new Int32Array(512 * 3).fill(88),
  };
  const world = {
    getNativeLnzParserLocale() { assert.equal(this, world); events.push("locale"); return "C"; },
  };
  const nextLine = function (selected) {
    assert.equal(this, world); assert.equal(selected, section);
    events.push(["line", section.cursor]);
    const line = section.lines[section.cursor];
    if (line === undefined || line[0] === 0) return null;
    section.cursor++;
    return line;
  };
  const api = createNativeLnzMovement(world, { nextLine });
  return { lnz, world, section, events, api, nextLine };
}

test("selected empty sections reset only their counters/flag without locale or backing", () => {
  for (const name of ["loadMove", "loadProjectBall"]) {
    const f = fixture();
    delete f.lnz.field12908; delete f.lnz.field1b270; delete f.lnz.field8;
    delete f.world.getNativeLnzParserLocale;
    f.api[name](f.lnz, f.section);
    assert.equal(f.section.cursor, 0);
    if (name === "loadMove") {
      assert.equal(f.lnz.field12904, 0);
      assert.equal(f.lnz.field1b26c, 98);
    } else {
      assert.equal(f.lnz.field1b26c, 0);
      assert.equal(f.lnz.field1b268, 0);
      assert.equal(f.lnz.field12904, 99);
    }
  }
});

test("Move writes five signed DWORDs, accepts optional commas, defaults relative ball only on EOF", () => {
  const f = fixture(["4, -10, 020, 0x10", "5 1 2 3 19", "-7,8,9,10,  "]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 15)], [
    4, -10, 16, 16, 4, 5, 1, 2, 3, 19, -7, 8, 9, 10, -7,
  ]);
  assert.equal(f.lnz.field12904, 3);
  assert.ok(f.lnz.field12908.subarray(15).every(value => value === 77));
  assert.equal(f.lnz.field1b26c, 98);
});

test("Move's non-EOF failed optional extraction writes zero rather than copying ball", () => {
  const f = fixture(["8,1,2,3,bad", "9,1,2,3,,"]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 10)], [8, 1, 2, 3, 0, 9, 1, 2, 3, 0]);
});

test("Move retains partial destinations, counts malformed rows, and ignores trailing tokens", () => {
  const f = fixture(["9", "8, 2", "7, bad, 3, 4", "6,1,2,3,4,ignored", "   "]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 25)], [
    9, 77, 77, 77, 9, 8, 2, 77, 77, 8, 7, 0, 77, 77, 77,
    6, 1, 2, 3, 4, 77, 77, 77, 77, 77,
  ]);
  assert.equal(f.lnz.field12904, 5);
});

test("Move stores no invented values in sparse native record backing", () => {
  const f = fixture(["12"]);
  f.lnz.field12908 = Array(512 * 5);
  f.api.loadMove(f.lnz, f.section);
  assert.equal(f.lnz.field12908[0], 12);
  assert.equal(f.lnz.field12908[4], 12);
  for (const index of [1, 2, 3, 5]) assert.equal(index in f.lnz.field12908, false);
  f.section.lines = [bytes(" ")]; f.section.cursor = 0;
  f.lnz.field12908 = Array(512 * 5);
  assert.throws(() => f.api.loadMove(f.lnz, f.section), /initialized field12908\[0\]/);
  assert.equal(f.lnz.field12904, 0);
  assert.equal(f.section.cursor, 1);
});

test("long ERANGE saturates the destination and sets failbit, preventing later extractions", () => {
  const f = fixture(["5,2147483648,2,3"]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 5)], [5, 2147483647, 77, 77, 77]);
  assert.equal(f.lnz.field12904, 1);
});

test("int ERANGE does not set failbit and the next strtol explicitly clears errno", () => {
  const f = fixture(["2147483648,2,3,4"]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 5)], [2147483647, 2, 3, 4, 2147483647]);
});

test("long ERANGE is local to its row and trailing EOF still copies the first ball", () => {
  const f = fixture(["8,2147483648,2,3", "9,4,5,6", "10,1,2,-2147483649"]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 15)], [
    8, 2147483647, 77, 77, 77, 9, 4, 5, 6, 9, 10, 1, 2, -2147483648, 10,
  ]);
  assert.equal(f.lnz.field12904, 3);
});

test("exact limits, signed hexadecimal/octal, 15-byte tokens, failed signs and long leading spaces", () => {
  const f = fixture([
    "0,2147483647,-2147483648,+0x7fffffff",
    "1,017777777777,0,1",
    "2,0000000000000009,3,4",
    "3,+,2,3",
    `${" ".repeat(100000)}4,1,2,3`,
  ]);
  f.api.loadMove(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field12908.slice(0, 20)], [
    0, 2147483647, -2147483648, 2147483647, 0,
    1, 2147483647, 0, 1, 1,
    2, 0, 9, 3, 4,
    3, 0, 77, 77, 77,
  ]);
  assert.deepEqual([...f.lnz.field12908.slice(20, 25)], [4, 1, 2, 3, 4]);
});

test("Move only copies optional ball on EOF, including after failed conversion and trailing whitespace", () => {
  for (const [line, expected] of [["7,1,2,+", 77], ["7,1,2", 7], ["7,1,2,3,", 7]]) {
    const f = fixture([line]);
    f.api.loadMove(f.lnz, f.section);
    assert.equal(f.lnz.field12908[4], expected);
  }
});

test("Project writes triplets before its postpass, including negative and invalid ball numbers", () => {
  const f = fixture(["-5,-1,010", "1,2,-3", "67,0,0"]);
  f.api.loadProjectBall(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field1b270.slice(0, 9)], [-5, -1, 8, 1, 2, -3, 67, 0, 0]);
  assert.equal(f.lnz.field1b26c, 3);
  assert.equal(f.lnz.field1b268, 1);
  assert.ok(f.lnz.field1b270.subarray(9).every(value => value === 88));
});

test("Project flag compares either ball to base count, signed, and ignores amount", () => {
  for (const [text, base, flag] of [
    ["66,66,999", 67, 0], ["0,67,0", 67, 1], ["67,0,0", 67, 1],
    ["-2,-3,999", -1, 0], ["-1,-2,0", -1, 1],
  ]) {
    const f = fixture([text]);
    f.lnz.field8 = base;
    f.lnz.field1b268 = Uint8Array.of(99, 98);
    f.api.loadProjectBall(f.lnz, f.section);
    assert.deepEqual([...f.lnz.field1b268], [flag, 98]);
  }
});

test("Project counts all partial rows before postpass and retains untouched fields", () => {
  const f = fixture(["1", "bad", " \t", "2,3,4,5"]);
  f.api.loadProjectBall(f.lnz, f.section);
  assert.equal(f.lnz.field1b26c, 4);
  assert.deepEqual([...f.lnz.field1b270.slice(0, 12)], [1, 88, 88, 0, 88, 88, 88, 88, 88, 2, 3, 4]);
  assert.equal(f.lnz.field1b268, 1);
});

test("Project reads no uninitialized amount and short-circuits second ball and later records", () => {
  const f = fixture(["67", " "]);
  f.lnz.field1b270 = Array(512 * 3);
  f.api.loadProjectBall(f.lnz, f.section);
  assert.equal(f.lnz.field1b268, 1);
  assert.equal(f.lnz.field1b26c, 2);
  assert.equal(1 in f.lnz.field1b270, false);
});

test("Project uninitialized second ball fails only in postpass after every row/count has been written", () => {
  const f = fixture(["1", "2,3,4"]);
  f.lnz.field1b270 = Array(512 * 3);
  assert.throws(() => f.api.loadProjectBall(f.lnz, f.section), /initialized field1b270\[1\]/);
  assert.equal(f.lnz.field1b26c, 2);
  assert.equal(f.lnz.field1b268, 0);
  assert.deepEqual(f.lnz.field1b270.slice(3, 6), [2, 3, 4]);
});

test("Project's int conversions saturate without long failbit or errno reads", () => {
  const f = fixture(["2147483648,-2147483649,0xffffffff"]);
  f.api.loadProjectBall(f.lnz, f.section);
  assert.deepEqual([...f.lnz.field1b270.slice(0, 3)], [2147483647, -2147483648, 2147483647]);
});

test("the native row reader's empty row stops iteration without consuming later rows", () => {
  for (const name of ["loadMove", "loadProjectBall"]) {
    const f = fixture(["1,2,3", "", "99,99,99"]);
    f.api[name](f.lnz, f.section);
    assert.equal(f.section.cursor, 1);
    assert.equal(f.lnz[name === "loadMove" ? "field12904" : "field1b26c"], 1);
  }
});

test("reloading resets counts, not old record bytes; partial rows retain the preceding load's values", () => {
  for (const name of ["loadMove", "loadProjectBall"]) {
    const f = fixture(["1,2,3,4,5", "6,7,8,9,10"]);
    f.api[name](f.lnz, f.section);
    f.section.lines = [bytes("11")]; f.section.cursor = 0;
    f.api[name](f.lnz, f.section);
    if (name === "loadMove") {
      assert.equal(f.lnz.field12904, 1);
      assert.deepEqual([...f.lnz.field12908.slice(0, 10)], [11, 2, 3, 4, 11, 6, 7, 8, 9, 10]);
    } else {
      assert.equal(f.lnz.field1b26c, 1);
      assert.deepEqual([...f.lnz.field1b270.slice(0, 6)], [11, 2, 3, 6, 7, 8]);
      assert.equal(f.lnz.field1b268, 0);
    }
  }
});

test("512 records succeed; a reached 513th write fails after line consumption, preserving count and data", () => {
  for (const name of ["loadMove", "loadProjectBall"]) {
    const f = fixture(Array(513).fill("1,2,3,4"));
    assert.throws(() => f.api[name](f.lnz, f.section), /in-bounds/);
    assert.equal(f.section.cursor, 513);
    assert.equal(f.lnz[name === "loadMove" ? "field12904" : "field1b26c"], 512);
    if (name === "loadProjectBall") assert.equal(f.lnz.field1b268, 0);
  }
});

test("the bounded region is not an invented native row-count guard", () => {
  const f = fixture([...Array(512).fill("67,2,3"), " "]);
  f.api.loadProjectBall(f.lnz, f.section);
  assert.equal(f.lnz.field1b26c, 513);
  assert.equal(f.lnz.field1b268, 1);
  const second = fixture(Array(513).fill(" "));
  second.lnz.field1b270.fill(0);
  assert.throws(() => second.api.loadProjectBall(second.lnz, second.section), /in-bounds/);
  assert.equal(second.lnz.field1b26c, 513);
});

test("short backing fails on the actual store, not before earlier stores; no rollback", () => {
  for (const name of ["loadMove", "loadProjectBall"]) {
    const f = fixture(["1,2,3"]);
    const field = name === "loadMove" ? "field12908" : "field1b270";
    f.lnz[field] = new Int32Array(2).fill(77);
    assert.throws(() => f.api[name](f.lnz, f.section), /in-bounds/);
    assert.deepEqual([...f.lnz[field]], [1, 2]);
    assert.equal(f.lnz[name === "loadMove" ? "field12904" : "field1b26c"], 0);
  }
});

test("failed prefixes do not require missing backing until an actual read or write", () => {
  const f = fixture([" "]);
  delete f.lnz.field1b270;
  assert.throws(() => f.api.loadProjectBall(f.lnz, f.section), /field1b270 record backing/);
  assert.equal(f.lnz.field1b26c, 1);
  const move = fixture(["bad,1,2,3"]);
  move.lnz.field12908 = new Int32Array(1);
  move.api.loadMove(move.lnz, move.section);
  assert.equal(move.lnz.field12904, 1);
  assert.equal(move.lnz.field12908[0], 0);
});

test("locale failures follow reset and cursor advance but precede stores", () => {
  for (const locale of [undefined, "en-US", Promise.resolve("C")]) {
    const f = fixture(["1,2,3"]);
    f.world.getNativeLnzParserLocale = () => locale;
    assert.throws(() => f.api.loadProjectBall(f.lnz, f.section), /C locale|synchronous/);
    assert.equal(f.section.cursor, 1);
    assert.equal(f.lnz.field1b268, 0);
    assert.equal(f.lnz.field1b26c, 0);
    assert.equal(f.lnz.field1b270[0], 88);
  }
});

test("callback ABI rejects async nextLine after the native count reset", () => {
  const f = fixture();
  const api = createNativeLnzMovement(f.world, { nextLine: () => Promise.resolve(null) });
  assert.throws(() => api.loadMove(f.lnz, f.section), /synchronous nextLine/);
  assert.equal(f.lnz.field12904, 0);
});
