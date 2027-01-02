import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzLinesPaint, createNativeLnzPaintStorage } from "../../web/petz/native-lnz-lines-paint.js";
import { readNativeLnzDouble } from "../../web/petz/native-lnz-float-stream.js";
import { createNativeLnzInputStream } from "../../web/petz/native-lnz-texture-row.js";

const encoded = text => new TextEncoder().encode(`${text}\0`);
function fixture() {
  const lnz = { field3220: 0, field14: 2, field37cc: 17, field37d0: 19,
    field37d4: new Int32Array(5120).fill(123), field87d4: new Int32Array(5120).fill(456),
    field35cc: new Uint8Array(512), field8dc: Array.from({ length: 512 }, () =>
      ({ field0: -1, field4: 1, field8: { field0: null, field4: 0, field8: 0 } })) };
  const allocations = new Set(), events = [], scratch = new Uint8Array(28).fill(0xa5);
  const world = {
    getNativeLnzParserLocale() { assert.equal(this, world); return "C"; },
    getNativeLnzPaintColorScratch() { events.push(["scratch"]); return scratch; },
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world); events.push(["allocate", bytes]);
      const storage = createNativeLnzPaintStorage(new Uint8Array(bytes).fill(0xcc));
      allocations.add(storage); return storage;
    },
    freeNativePetConstruction(storage) {
      assert.equal(this, world); assert.ok(allocations.delete(storage)); events.push(["free", storage]);
    },
  };
  const nextLine = section => section.length ? encoded(section.shift()) : null;
  const api = createNativeLnzLinesPaint(world, { nextLine });
  return { lnz, world, allocations, events, scratch, api,
    lines: (rows, thickness = 100) => api.loadLinez(lnz, [...rows], thickness),
    paints: (rows, initialParent) => api.loadPaintBallz(lnz, [...rows], initialParent) };
}
const vector = (f, ball = 0) => f.lnz.field8dc[ball].field8;
const row = (f, ball = 0, index = 0) => vector(f, ball).field0[index];
const data = row => new DataView(row.backing.buffer, row.backing.byteOffset, row.backing.byteLength);
const line = (f, index = 0) => [...f.lnz.field37d4.subarray(index * 10, index * 10 + 10)];
const adjacency = (f, ball) => new Uint8Array(f.lnz.field87d4.buffer, ball * 40, 40);
const fullPaint = "0, 50, 3, 4, 0, 8, 9, 2, 1, 7, -1, 0";

test("shared line scanner preserves unread endpoint and padding in clothing scratch", () => {
  const f = fixture(), backing = new Uint8Array(44).fill(0x5a);
  const view = new DataView(backing.buffer), stream = createNativeLnzInputStream(encoded("bad"));
  view.setInt32(0, -24, true); view.setInt32(4, 18, true);
  f.api.readLine(view, stream, 0, 100);
  assert.deepEqual([view.getInt32(0, true), view.getInt32(4, true)], [0,18]);
  assert.deepEqual([...backing.subarray(0x24)], [0,0x5a,0x5a,0x5a,0x5a,0x5a,0x5a,0x5a]);
  assert.equal(stream.state & 2, 2); stream.destroy();
  assert.equal(f.allocations.size, 0);
});

test("shared paint scanner changes only its native fields in an existing clothing record", () => {
  const f = fixture(), backing = new Uint8Array(0x90).fill(0x5a);
  const view = new DataView(backing.buffer);
  const stream = createNativeLnzInputStream(encoded("50,3,4,0,8,9,2,1,7,-1,0"));
  f.api.readPaint(view, stream);
  assert.equal(view.getInt32(0x18, true), 50);
  assert.deepEqual([...backing.subarray(0x45,0x48)], [0x5a,0x5a,0x5a]);
  assert.deepEqual([...backing.subarray(0x65,0x68)], [0xa5,0xa5,0xa5]);
  assert.deepEqual([...backing.subarray(0x8c)], [0x5a,0x5a,0x5a,0x5a]);
  stream.destroy(); assert.equal(f.allocations.size, 0);
});

test("Linez resets both buffers, parses native defaults/colors and owns byte adjacency", () => {
  const f = fixture(); f.lines(["2, 5, 7, 0, 255, 8, 80, 90"]);
  assert.deepEqual(line(f), [2, 5, 7, 80, 90, 244, 245, 248, 0, 1]);
  assert.equal(f.lnz.field37cc, 1); assert.equal(f.lnz.field37d0, 1);
  for (const ball of [2, 5]) { assert.equal(adjacency(f, ball)[0], 1); assert.equal(adjacency(f, ball)[4], 0); assert.equal(adjacency(f, ball)[36], 1); }
  assert.ok(f.lnz.field37d4.subarray(10).every(value => value === 0));
});

test("Linez optional outline/flag, constructor thickness and failed integer prefix stay native", () => {
  const f = fixture(); f.lnz.field3220 = 1;
  f.lines(["1 2", "3 4 0 -1 -1 -1", "5 6 0 9 0 255 40 60 -2 -7"], 73);
  assert.deepEqual(line(f, 0), [1, 2, 0, 73, 73, -1, 244, 244, 0, 0]);
  assert.equal(line(f, 1)[8], -1);
  assert.deepEqual(line(f, 2), [5, 6, 0, 40, 60, 7, 244, 245, 0, 1]);
  const g = fixture(); g.lines(["bad"]); assert.deepEqual(line(g), [0, 0, 0, 100, 100, -1, 244, 244, 0, 1]);
  assert.equal(adjacency(g, 0)[0], 2);
});

test("omitted endpoints reuse rejected storage without counting or adding adjacency", () => {
  const f = fixture(); f.lnz.field35cc[1] = 1;
  f.lines(["1 7", "2 3", "1 99"]);
  assert.equal(f.lnz.field37cc, 1); assert.deepEqual(line(f).slice(0, 2), [2, 3]);
  assert.deepEqual(line(f, 1).slice(0, 2), [1, 99]);
  assert.equal(adjacency(f, 1)[0], 0); assert.equal(adjacency(f, 2)[0], 1);
});

test("line ID256 truncates to byte0 and adjacency overflow is not clamped at32", () => {
  const f = fixture(); f.lines(Array.from({ length: 257 }, (_, i) => `${i} ${(i + 1) % 512}`));
  assert.equal(adjacency(f, 257)[4], 0);
  const g = fixture(); g.lines(Array.from({ length: 34 }, () => "0 1 0 -1 244 244 100 100 0 0"));
  assert.equal(adjacency(g, 0)[0], 34);
  assert.equal(adjacency(g, 0)[36], 32); // line32 wrote directly into flag+24
  assert.equal(adjacency(g, 0)[37], 0); // every add clears flag+25 again
});

test("reached native backing failure preserves line writes and uncommitted counts", () => {
  const f = fixture(); assert.throws(() => f.lines(["-1 0"]), /omission byte/);
  assert.equal(line(f)[0], -1); assert.equal(f.lnz.field37cc, 0);
  const g = fixture(); assert.throws(() => g.lines(Array.from({ length: 513 }, (_, i) => `${i % 512} ${(i + 1) % 512}`)), /backing access/);
  assert.equal(g.lnz.field37cc, 0);
});

test("packed paint row preserves shader defaults, color remap, projection and normalized doubles", () => {
  const f = fixture(); f.paints([fullPaint]); const value = row(f), bytes = data(value);
  assert.equal(value.field18, 50); assert.deepEqual([0, 8, 16].map(at => bytes.getFloat64(at, true)), [0.6000000000000001, 0.8, 0]);
  assert.deepEqual([value.field38, value.field50, value.field54, value.field58, value.field68, value.field48, value.field34], [248, 248, 7, 2, 1, 7, -1]);
  assert.equal(bytes.getUint8(0x44), 0); assert.equal(value.field1c, -1); assert.equal(value.field24, -1);
  assert.deepEqual([...value.backing.subarray(0x65, 0x68)], [0xa5, 0xa5, 0xa5]);
  assert.deepEqual([...f.scratch.subarray(25)], [0xa5, 0xa5, 0xa5]);
  assert.equal(vector(f).field4, 1); assert.equal(vector(f).field8, 1);
});

test("paint normalization retains x87 exponent range for huge, tiny and subnormal directions", () => {
  for (const value of [1e200, -1e200, 1e-200, -1e-200, Number.MIN_VALUE, -Number.MIN_VALUE]) {
    const f = fixture(); f.paints([`0 20 ${value} 0 0`]);
    const result = data(row(f));
    assert.ok(Math.abs(result.getFloat64(0, true) - Math.sign(value)) <= Number.EPSILON);
    assert.equal(result.getFloat64(8, true), 0); assert.equal(result.getFloat64(16, true), 0);
  }
  const f = fixture(); f.paints(["0 20 1e200 -1e-200 -0"]);
  const result = data(row(f));
  assert.ok(Math.abs(result.getFloat64(0, true) - 1) <= Number.EPSILON);
  assert.ok(Object.is(result.getFloat64(8, true), -0));
  assert.ok(Object.is(result.getFloat64(16, true), -0));
  const g = fixture(); g.paints(["0 20 1e200 1e-110 0"]);
  assert.ok(data(row(g)).getFloat64(8, true) > 0); // final subnormal is retained
});

test("zero paint directions stay finite for centered marks while infinite directions preserve masked x87 indefinite", () => {
  const zero = fixture(); zero.paints(["0 20 0 -0 0 245 -1 -1 1 1 0 0"]); const zeroResult = data(row(zero));
  assert.ok(Object.is(zeroResult.getFloat64(0, true), 0));
  assert.ok(Object.is(zeroResult.getFloat64(8, true), -0));
  assert.ok(Object.is(zeroResult.getFloat64(16, true), 0));
  assert.equal(zeroResult.getUint8(0x44), 0);
  const inf = fixture(); inf.paints(["0 20 1e309 -1 -1e309"]); const infResult = data(row(inf));
  for (const offset of [0, 16]) assert.equal(infResult.getBigUint64(offset, true), 0xfff8000000000000n);
  assert.ok(Object.is(infResult.getFloat64(8, true), -0));
});

test("paint special outline modes suppress transformed outline color; absent projection stays1", () => {
  for (const mode of [-1, -3, -4]) {
    const f = fixture(); f.paints([`0 20 0 0 -1 0 255 0 ${mode} -1 -1`]);
    assert.equal(row(f).field38, 244); assert.equal(row(f).field54, -1);
    assert.equal(data(row(f)).getUint8(0x44), 1);
  }
});

test("legacy texture reference remapping reads row.field0 only for version<=1 and nonnegative textures", () => {
  const f = fixture(); f.lnz.field14 = 1; f.lnz.field8dc[3].field0 = 7;
  f.paints(["0 20 0 0 -1 15 15 0 1 -1 3"]); assert.equal(row(f).field34, 7);
  const g = fixture(); g.paints(["0 20 0 0 -1 15 15 0 1 -1 3"]); assert.equal(row(g).field34, 3);
});

test("paint doubles use decimal scanner: exponent, decimal and token failure retain real defaults", () => {
  const f = fixture(); f.paints(["0 20 3e0 .4e1 0 15 15 0 1 -1 -1"]);
  assert.equal(data(row(f)).getFloat64(8, true), 0.8);
  const g = fixture(); g.paints(["0 20 bad"]);
  for (const at of [0, 8, 16]) {
    assert.ok(Number.isNaN(data(row(g)).getFloat64(at, true)));
    assert.equal(data(row(g)).getUint32(at + 4, true), 0xfff80000);
  }
  assert.equal(row(g).field18, 20); assert.equal(row(g).field34, 0);
});

test("incomplete exponent reaches explicit unknown putback scratch boundary after count publication", () => {
  const f = fixture(); assert.throws(() => f.paints(["0 20 1e"]), /incomplete-exponent/);
  assert.equal(vector(f).field4, 1); assert.equal(row(f).field18, 20);
  assert.equal(data(row(f)).getFloat64(0, true), 0);
});

test("first unread paint parent fails; later unread parent retains previous native scratch", () => {
  const f = fixture(); assert.throws(() => f.paints([" "]), /initialized paint parent/);
  const g = fixture(); g.paints(["2 20 0 0 1", " "]);
  assert.equal(vector(g, 2).field4, 2); assert.equal(vector(g, 0).field4, 0);
});

test("inherited whisker-loop parent survives failed first extraction and later reads replace it", () => {
  const f = fixture(); f.paints([" ", "2 20 0 0 1", " "], 9);
  assert.equal(vector(f, 9).field4, 1); assert.equal(row(f, 9).field18, 0);
  assert.ok(Number.isNaN(data(row(f, 9)).getFloat64(0, true)));
  assert.equal(vector(f, 2).field4, 2); assert.equal(row(f, 2, 1).field18, 0);
  assert.equal(vector(f, 0).field4, 0);
  const g = fixture(); assert.throws(() => g.paints([" "], 0x80000000), /signed DWORD/);
  assert.equal(g.allocations.size, 0);
});

test("paint growth/shrink preserves native records, clears uncopied padding and releases previous owners", () => {
  const f = fixture(); f.paints([fullPaint, fullPaint, fullPaint]);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate").map(e => e[1]), [144, 288, 576, 432]);
  assert.equal(f.allocations.size, 1); assert.equal(vector(f).field8, 3);
  assert.deepEqual([0, 1, 2].map(i => row(f, 0, i).field38), [248, 248, 248]);
  row(f).backing[0x45] = 91; row(f).field8c = 77;
  f.paints([fullPaint]); assert.equal(row(f).backing[0x45], 0); assert.equal(row(f).field8c, 0);
  assert.equal(row(f).backing[0x65], 0xa5); assert.equal(f.allocations.size, 1);
});

test("empty selected Paint Ballz compacts existing vectors, including zero-count allocations", () => {
  const f = fixture(); const old = f.world.allocateNativePetConstruction(288);
  Object.assign(vector(f, 7), { field0: old, field4: 0, field8: 2 });
  f.paints([]); assert.equal(vector(f, 7).field8, 0); assert.equal(vector(f, 7).field0.length, 0);
  assert.equal(f.allocations.size, 1); assert.equal(f.allocations.has(old), false);
});

test("allocation and parser failures retain publication prefix and never silently roll back", () => {
  const f = fixture(); const error = new Error("allocation");
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => f.paints([fullPaint]), e => e === error);
  assert.equal(vector(f).field8, 1); assert.equal(vector(f).field4, 0); assert.equal(vector(f).field0, null);
  const g = fixture(); delete g.world.getNativeLnzPaintColorScratch;
  assert.throws(() => g.paints([fullPaint]), /getNativeLnzPaintColorScratch/);
  assert.equal(vector(g).field4, 1); assert.equal(row(g).field1c, -1);
});

test("C-locale/async boundaries and actual caller allocation backing are enforced", () => {
  const f = fixture(); f.world.getNativeLnzParserLocale = () => "en-US"; assert.throws(() => f.lines(["1 2"]), /C locale/);
  const g = fixture(); g.world.getNativeLnzPaintColorScratch = () => Promise.resolve(new Uint8Array(28));
  assert.throws(() => g.paints([fullPaint]), /synchronous/);
  const h = fixture(); h.world.allocateNativePetConstruction = () => [{}];
  assert.throws(() => h.paints([fullPaint]), /backing/);
});

test("shared pinned double extractor preserves token bounds, failures and decimal grammar", () => {
  for (const [text, expected, state, position] of [
    ["", 77, 3, 0], ["bad", 77, 2, 0], [".", 0, 3, 1], ["+", 0, 3, 1],
    [".25", .25, 1, 3], ["010", 10, 1, 3], ["0x20", 0, 0, 1],
    ["1e++2", 1, 1, 5], ["1e309", Infinity, 1, 5], ["1e-999", 0, 1, 6],
    ["123456789012345678901234567890", Number("123456789012345678901234567"), 2, 28],
  ]) {
    const stream = createNativeLnzInputStream(encoded(text)), target = new DataView(new ArrayBuffer(8));
    target.setFloat64(0, 77, true); readNativeLnzDouble(stream, target, 0);
    assert.equal(target.getFloat64(0, true), expected, text);
    assert.equal(stream.state, state, text); assert.equal(stream.position, position, text);
    stream.destroy();
  }
});
