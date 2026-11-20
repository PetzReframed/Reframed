import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeLnzClothingLoading, createNativeLnzAdjustmentStorage } from "../../web/petz/native-lnz-clothing-loading.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
function fixture(rows = []) {
  const backing = new Uint8Array(0x1b0).fill(0xa5), allocation = createNativeLnzAdjustmentStorage(backing);
  const section = { rows: rows.map(bytes), cursor: 0 };
  const world = { getNativeLnzParserLocale() { assert.equal(this, world); return "C"; } };
  const nextLine = function(current) {
    assert.equal(this, world); assert.equal(current, section);
    const row = current.rows[current.cursor] ?? null;
    if (row === null || row[0] === 0) return null;
    current.cursor++;
    return row;
  };
  const api = createNativeLnzClothingLoading(world, { nextLine });
  const view = new DataView(backing.buffer);
  const read = index => ({ active: view.getUint8(index * 24),
    xyz: [4, 8, 12].map(offset => view.getInt32(index * 24 + offset, true)),
    scale: view.getFloat64(index * 24 + 16, true) });
  return { allocation, backing, section, world, api, view, read,
    load: () => api.constructAdjustment(allocation, section) };
}

test("constructor initializes18 raw records while preserving padding and allocation identity", () => {
  const f = fixture(); delete f.world.getNativeLnzParserLocale;
  const marker = f.allocation.marker = {};
  assert.equal(f.load(), f.allocation); assert.equal(f.allocation.marker, marker);
  assert.equal(f.allocation.backing, f.backing);
  for (let index = 0; index < 18; index++) {
    assert.deepEqual(f.read(index), { active: 0, xyz: [0, 0, 0], scale: 1 });
    assert.deepEqual([...f.backing.slice(index * 24 + 1, index * 24 + 4)], [0xa5, 0xa5, 0xa5]);
  }
});

test("storage helper uses supplied subarray ownership without clearing or replacing its bytes", () => {
  const outer = new Uint8Array(0x1b0 + 16).fill(55), backing = outer.subarray(8, -8);
  const allocation = createNativeLnzAdjustmentStorage(backing);
  assert.equal(allocation.backing, backing); assert.ok(backing.every(value => value === 55));
  createNativeLnzClothingLoading({}, { nextLine: () => null }).constructAdjustment(allocation, {});
  assert.ok(outer.slice(0, 8).every(value => value === 55));
  assert.ok(outer.slice(-8).every(value => value === 55));
  for (const value of [null, [], new Uint8Array(431), new Uint8Array(433), new Int32Array(108)]) {
    assert.throws(() => createNativeLnzAdjustmentStorage(value), /432-byte backing/);
  }
});

test("all17 exact category names address slots1..17 and leave reserved slot0 inactive", () => {
  const names = ["Shirt", "Pant", "Sock_FrontL", "Sock_FrontR", "Sock_BackL", "Sock_BackR",
    "Tail", "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses", "EarringL", "EarringR",
    "EarringL2", "EarringR2", "Pant_Long"];
  const f = fixture(names.map((name, index) => `${name} ${index},-${index},0x10 .25`)); f.load();
  assert.deepEqual(f.read(0), { active: 0, xyz: [0, 0, 0], scale: 1 });
  for (let index = 1; index <= 17; index++) {
    assert.deepEqual(f.read(index), { active: 1, xyz: [index - 1, -(index - 1) || 0, 16], scale: .25 });
  }
});

test("duplicate category rows preserve fields whose extraction fails while still publishing active", () => {
  const f = fixture(["Hat 4,5,6 1.5", "Hat 9", " \t", "Pant", "Tail q"]); f.load();
  assert.deepEqual(f.read(8), { active: 1, xyz: [9, 5, 6], scale: 1.5 });
  assert.deepEqual(f.read(2), { active: 1, xyz: [0, 0, 0], scale: 1 });
  assert.deepEqual(f.read(7), { active: 1, xyz: [0, 0, 0], scale: 1 });
  assert.equal(f.section.cursor, 5);
});

test("initial missing name is explicit scratch boundary after every record has been initialized", () => {
  const f = fixture([" \t"]);
  assert.throws(() => f.load(), /initialized native category name scratch/);
  assert.equal(f.section.cursor, 1);
  for (let index = 0; index < 18; index++) assert.deepEqual(f.read(index), { active: 0, xyz: [0, 0, 0], scale: 1 });
});

for (const row of ["hat 1 2 3 1", "Hat, 1 2 3 1", "Unknown", "Unknown q"]) {
  test(`unrecognized category ${JSON.stringify(row)} reaches native slot18 boundary`, () => {
    const f = fixture(["Shirt 1 2 3 1.5", row]);
    assert.throws(() => f.load(), /slot18.*native memory boundary/);
    assert.deepEqual(f.read(1), { active: 1, xyz: [1, 2, 3], scale: 1.5 });
    assert.deepEqual(f.read(0), { active: 0, xyz: [0, 0, 0], scale: 1 });
    assert.equal(f.section.cursor, 2);
  });
}

test("integer clamps and double exponent, infinity, signed zero and failed token semantics remain native", () => {
  const f = fixture(["Hat 2147483648,-2147483649,010 3e-2", "Tail 1,2,3 -0",
    "Shirt 4,5,6 1e309", "Pant 1,2,3 nope"]); f.load();
  assert.deepEqual(f.read(8), { active: 1, xyz: [2147483647, -2147483648, 8], scale: .03 });
  assert.ok(Object.is(f.read(7).scale, -0)); assert.equal(f.read(1).scale, Infinity);
  assert.equal(f.read(2).scale, 1); assert.equal(f.read(2).active, 1);
});

test("incomplete exponent preserves coordinate prefix and defers active publication", () => {
  const f = fixture(["Hat 1,2,3 1e"]);
  assert.throws(() => f.load(), /incomplete-exponent putback scratch/);
  assert.deepEqual(f.read(8), { active: 0, xyz: [1, 2, 3], scale: 1 });
});

test("category scratch is bounded at256 bytes and not silently truncated", () => {
  const f = fixture([`${"X".repeat(256)} 1,2,3 1`]);
  assert.throws(() => f.load(), /native256-byte scratch/);
  assert.equal(f.read(0).active, 0); assert.equal(f.section.cursor, 1);
});

test("callbacks must be synchronous; locale validation occurs only after initialization and next row", () => {
  const f = fixture(["Hat 1,2,3 1"]);
  f.world.getNativeLnzParserLocale = () => Promise.resolve("C");
  assert.throws(() => f.load(), /synchronous getNativeLnzParserLocale/);
  assert.deepEqual(f.read(8), { active: 0, xyz: [0, 0, 0], scale: 1 });
  assert.equal(f.section.cursor, 1);
  const other = fixture();
  const api = createNativeLnzClothingLoading({}, { nextLine: () => Promise.resolve(null) });
  assert.throws(() => api.constructAdjustment(other.allocation, {}), /synchronous nextLine/);
  assert.equal(other.read(17).scale, 1);
});

test("verified original Bulldog adjustment produces the actual Hat scale1.1", {
  skip: !process.env.PETZ_GAME_DIR,
}, () => {
  const data = readFileSync(join(process.env.PETZ_GAME_DIR, "Resource", "Dogz", "Bulldog.dog"));
  const hash = value => createHash("sha256").update(value).digest("hex");
  assert.equal(hash(data), "38465d4fa42aeebf72b96fc8ccdd52bddb97fc0a250928f18a00757e18077d33");
  const resource = data.subarray(45120, 45120 + 18554);
  assert.equal(hash(resource), "8bc48c882452663ac8a027ce851de3f0365b0773c670d884aa4f3a0d1f42bf53");
  const text = resource.toString("latin1"), start = text.indexOf("[Adjust Clothing]") + 17;
  const end = text.indexOf("[", start);
  const rows = text.slice(start, end < 0 ? text.length : end).split(/\r?\n/)
    .map(row => row.split(";")[0].trim()).filter(Boolean);
  assert.deepEqual(rows, ["Hat     0,0,0      1.1"]);
  const f = fixture(rows); f.load();
  assert.deepEqual(f.read(8), { active: 1, xyz: [0, 0, 0], scale: 1.1 });
});
