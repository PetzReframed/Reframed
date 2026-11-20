import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzFurFinish } from "../../web/petz/native-lnz-fur-finish.js";

const vector = (values = [], width = 1, capacity = values.length / width) => ({
  field0: Int32Array.from([...values, ...Array(capacity * width - values.length).fill(77)]),
  field4: values.length / width, field8: capacity,
});
const marking = (balls = [], triples = [], type = 0) => ({
  field0: type, field4: vector(balls), field10: vector(),
  field1c: vector(triples, 3), field28: vector([], 3), field34: 999,
});
function fixture(groups = [0], colors = [17]) {
  const events = [], live = new Set();
  const world = {
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world); events.push(["allocate", bytes]);
      const allocation = new Int32Array(bytes / 4).fill(77); live.add(allocation); return allocation;
    },
    freeNativePetConstruction(allocation) {
      assert.equal(this, world); events.push(["free", allocation]); live.delete(allocation);
    },
  };
  const fur = {
    field0: { field8: groups.length, fieldc: 0, fieldf7d4: Int32Array.from(groups),
      fielddfd4: Int32Array.from(colors), field8dc: groups.map(() => ({ field8: { field0: [], field4: 0, field8: 0 } })) },
    field4: new Int32Array(10), field2c: new Int32Array(15).fill(-1),
    field68: vector([], 2), field80: { field0: [], field4: 0, field8: 0 },
    field94: vector([], 1, groups.length), fielda0: vector([], 1, groups.length), fieldac: 0,
  };
  const setMarks = (...rows) => { fur.field80 = { field0: rows, field4: rows.length, field8: rows.length }; };
  return { fur, world, events, live, setMarks, finish: () => createNativeLnzFurFinish(world).finish(fur) };
}

test("group map overrides the first explicit pair; missing nonnegative maps default to zero, negative groups do not", () => {
  const f = fixture([2, 3, -1, -1, 4]);
  f.fur.field2c[2] = 4;
  f.fur.field68 = vector([1, 0, 2, 1, 3, 1, 4, 2], 2);
  f.finish();
  assert.deepEqual([...f.fur.field94.field0], [18, 16, 18, 13, 14]);
  assert.deepEqual([...f.fur.fielda0.field0], [-1, -1, -1, -1, -1]);
  assert.equal(f.fur.fieldac, 1); assert.deepEqual(f.events, []);
});

test("palette band exclusion clears membership, last retained ball supplies marking color", () => {
  const f = fixture([0, 0, 0, 0], [17, 19, 26, 39]), row = marking([0, 1, 2, 3]);
  f.setMarks(row); f.finish();
  assert.deepEqual([...row.field10.field0], [2, 3]); assert.equal(row.field34, 30);
  assert.deepEqual([...f.fur.fielda0.field0], [-1, -1, 0, 0]);
  assert.equal(row.field10.field8, 2);
});

test("outside palette bands compare exact values and duplicate membership is last-marking-wins", () => {
  const f = fixture([0, 0, 0], [244, 245, 150]);
  const a = marking([1, 2]), b = marking([1]); f.setMarks(a, b); f.finish();
  assert.equal(a.field34, 150); assert.equal(b.field34, 245);
  assert.deepEqual([...f.fur.fielda0.field0], [-1, 1, 0]);
});

test("paint pass normalizes colors, skips unavailable paints, preserves high flag bytes", () => {
  const f = fixture([0, 0], [17, 29]), row = marking([1], [1, 0, 0x12345678, 1, 1, 0x456789ab, 1, 2, 99]);
  f.fur.field0.field8dc[1].field8 = { field0: [{field38: 37, field48: -1}, {field38: 28, field48: 0}], field4: 2, field8: 2 };
  f.setMarks(row); f.finish();
  assert.equal(row.field34, 20);
  assert.deepEqual([...row.field28.field0], [1, 0, 0x12345601, 1, 1, 0x456789ab]);
  assert.equal(row.field28.field4, 2); assert.equal(row.field28.field8, 2);
});

test("paint color equal to base leaves unset marking color and sets only the low flag byte", () => {
  const f = fixture([0], [17]), row = marking([], [0, 0, 0x12345678, 0, 1, 0]);
  f.fur.field0.field8dc[0].field8 = { field0: [{field38: 19, field48: 0}, {field38: 38, field48: -1}], field4: 2, field8: 2 };
  f.setMarks(row); f.finish();
  assert.equal(row.field34, 30);
  assert.deepEqual([...row.field28.field0], [0, 0, 0x12345601, 0, 1, 0]);
});

test("type-one marking without retained balls clears triples after processing and shrinks to a real zero allocation", () => {
  const f = fixture([0], [17]), row = marking([0], [0, 0, 0], 1);
  f.fur.field0.field8dc[0].field8 = { field0: [{field38: 30, field48: -1}], field4: 1, field8: 1 };
  f.setMarks(row); f.finish();
  assert.equal(row.field34, 30); assert.equal(row.field28.field4, 0); assert.equal(row.field28.field8, 0);
  assert.equal(row.field28.field0.length, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [12, 0]);
  assert.equal(f.live.size, 1);
});

test("integer vector growth owns replacement, preserves old tail on shrink, and frees old allocation", () => {
  const f = fixture([0, 0, 0]); const old = Int32Array.of(8);
  f.fur.field94 = {field0: old, field4: 1, field8: 1};
  f.finish(); assert.deepEqual([...f.fur.field94.field0], [14, 14, 14]);
  assert.deepEqual(f.events, [["allocate", 12], ["free", old]]);
  f.fur.field0.field8 = 1; f.finish();
  assert.equal(f.fur.field94.field4, 1); assert.equal(f.fur.field94.field8, 3);
  assert.deepEqual([...f.fur.field94.field0], [14, 14, 14]);
});

test("owner and total are reread between the two integer resizes", () => {
  const f = fixture([0]); f.fur.field94 = vector(); f.fur.fielda0 = vector();
  const original = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    const result = original.call(this, bytes);
    if (f.events.length === 1) f.fur.field0 = {...f.fur.field0, field8: 2};
    return result;
  };
  f.finish(); assert.equal(f.fur.field94.field4, 1); assert.equal(f.fur.fielda0.field4, 2);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [4, 8]);
});

test("allocation exception preserves new capacity, old pointer and unfinished flag", () => {
  const f = fixture([0]); f.fur.field94 = vector(); const old = f.fur.field94.field0;
  const error = {nativeCode: 9}; f.world.allocateNativePetConstruction = () => {throw error;};
  assert.throws(f.finish, e => e === error); assert.equal(f.fur.field94.field8, 1);
  assert.equal(f.fur.field94.field0, old); assert.equal(f.fur.field94.field4, 0); assert.equal(f.fur.fieldac, 0);
});

test("null allocation is published before first reached initialization fault", () => {
  const f = fixture([0]); f.fur.field94 = vector();
  f.world.allocateNativePetConstruction = () => null;
  assert.throws(f.finish, /DWORD backing/); assert.equal(f.fur.field94.field0, null);
  assert.equal(f.fur.field94.field8, 1); assert.equal(f.fur.field94.field4, 0);
});

test("negative total is not clamped: zero fill writes its bounded prefix before failing", () => {
  const f = fixture([0, 0]); f.fur.field0.field8 = -1; f.fur.field94.field0.fill(77);
  assert.throws(f.finish, /DWORD backing/); assert.equal(f.fur.field94.field4, -1);
  assert.deepEqual([...f.fur.field94.field0], [0, 0]); assert.equal(f.fur.fieldac, 0);
});

test("flag is committed before missing area backing or negative paint index faults", () => {
  const f = fixture([-1]); f.setMarks(marking([0]));
  assert.throws(f.finish, /DWORD backing/); assert.equal(f.fur.fieldac, 1);
  assert.equal(f.fur.field80.field0[0].field34, -1);
  const g = fixture([0]); g.setMarks(marking([], [0, -1, 0]));
  assert.throws(g.finish, /record backing/); assert.equal(g.fur.fieldac, 1);
});

test("missing services are reached only when required; no allocation for empty supplied vectors", () => {
  const f = fixture([]); createNativeLnzFurFinish({}).finish(f.fur); assert.equal(f.fur.fieldac, 1);
  const g = fixture([0]); g.fur.field94 = vector();
  assert.throws(() => createNativeLnzFurFinish({}).finish(g.fur), /allocateNativePetConstruction/);
  assert.equal(g.fur.field94.field8, 1);
});

test("integer and triple appends observe their distinct native pointer publication order", () => {
  const f = fixture([0, 0], [17, 29]), mark = marking([1], [1, 0, 0]);
  f.fur.field0.field8dc[1].field8 = {field0: [{field38: 25, field48: -1}], field4: 1, field8: 1};
  const previous = [new Int32Array(1).fill(77), new Int32Array(3).fill(77)];
  const replacement = [new Int32Array(1).fill(88), new Int32Array(3).fill(88)];
  for (const [index, name] of ["field10", "field28"].entries()) {
    let count = 0;
    const output = {field0: previous[index], field8: 1};
    Object.defineProperty(output, "field4", {
      get: () => count,
      set(value) { count = value; if (value === 1) output.field0 = replacement[index]; },
    });
    mark[name] = output;
  }
  f.setMarks(mark); f.finish();
  assert.deepEqual([...previous[0]], [1]); assert.deepEqual([...replacement[0]], [88]);
  assert.deepEqual([...previous[1]], [77, 77, 77]); assert.deepEqual([...replacement[1]], [1, 0, 0]);
});

test("live input count can grow during allocation and retained output shrinks to exact count", () => {
  const f = fixture([0, 0, 0, 0], [17, 29, 39, 49]), mark = marking([1, 2, 3]);
  mark.field4.field4 = 1;
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    mark.field4.field4 = 3; return allocate.call(this, bytes);
  };
  f.setMarks(mark); f.finish();
  assert.deepEqual([...mark.field10.field0], [1, 2, 3]); assert.equal(mark.field34, 40);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [4, 8, 16, 12]);
  assert.equal(f.live.size, 1);
});

test("failed free leaves new allocation published and does not advance resize count", () => {
  const f = fixture([0, 0]); const old = Int32Array.of(9);
  f.fur.field94 = {field0: old, field4: 1, field8: 1};
  f.world.freeNativePetConstruction = () => { throw new Error("free failed"); };
  assert.throws(f.finish, /free failed/);
  assert.equal(f.fur.field94.field8, 2); assert.equal(f.fur.field94.field4, 1);
  assert.deepEqual([...f.fur.field94.field0], [9, 77]); assert.equal(f.fur.fieldac, 0);
});

test("partially overlapping source and destination remain live through initialization and forward copy", () => {
  const f = fixture([0, 0]); const shared = Int32Array.of(9, 8, 7);
  f.fur.field94 = {field0: shared.subarray(0, 1), field4: 1, field8: 1};
  f.world.allocateNativePetConstruction = () => shared.subarray(1);
  f.world.freeNativePetConstruction = () => { throw new Error("observe copy"); };
  assert.throws(f.finish, /observe copy/);
  assert.deepEqual([...shared], [9, 9, 7]);
});
