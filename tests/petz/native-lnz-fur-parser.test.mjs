import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzFurParser } from "../../web/petz/native-lnz-fur-parser.js";
import { createNativeLnzFurLifecycle } from "../../web/petz/native-lnz-fur-lifecycle.js";
import { nativeLnzFurAllocationOwner } from "../../web/petz/native-lnz-fur-storage.js";

const vector = () => ({ field0: null, field4: 0, field8: 0 });
const encoded = value => new TextEncoder().encode(`${value}\0`);
function fixture(headers = {}) {
  const fur = { field0: { field8: 67 }, field4: new Int32Array(10).fill(123),
    field2c: new Int32Array(15).fill(456), field8c: 777, field90: 888, fieldac: 1 };
  for (const key of ["field68", "field74", "field80", "field94", "fielda0"]) fur[key] = vector();
  const allocations = new Set(), events = [], padding = new Uint8Array(4).fill(0xa5);
  const world = {
    getNativeLnzParserLocale() { assert.equal(this, world); return "C"; },
    getNativeLnzFurMarkingScratch() { return padding; },
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world); events.push(["allocate", bytes]);
      const value = new Uint8Array(bytes).fill(0xcd); allocations.add(value); return value;
    },
    freeNativePetConstruction(value) {
      assert.equal(this, world); assert.ok(allocations.delete(value), "free original live allocation once");
      events.push(["free", value.byteLength]);
    },
  };
  const section = { headers, name: null, position: 0 }, selections = [];
  const api = createNativeLnzFurParser(world, {
    select(receiver, name) {
      assert.equal(this, world); assert.equal(receiver, section); selections.push(name);
      section.name = name; section.position = 0; return Object.hasOwn(section.headers, name);
    },
    nextLine(receiver) {
      assert.equal(this, world); assert.equal(receiver, section);
      const rows = section.headers[section.name];
      return section.position < rows.length ? encoded(rows[section.position++]) : null;
    },
  });
  const cleanup = () => {
    createNativeLnzFurLifecycle(world, {}).destroyMarkings(fur.field80.field0, fur.field80.field4);
    for (const key of ["field68", "field74", "field80", "field94", "fielda0"]) {
      const value = fur[key].field0;
      if (value !== null && value !== 0) world.freeNativePetConstruction(nativeLnzFurAllocationOwner(value));
    }
    assert.equal(allocations.size, 0);
  };
  return { fur, world, section, selections, allocations, events, padding, cleanup, run: () => api.parse(fur, section) };
}
const contents = (v, width = 1) => [...v.field0.subarray(0, v.field4 * width)];

test("fur reset initializes actual areas/groups and original factor defaults in native section order", () => {
  const f = fixture(); assert.equal(f.run(), false);
  assert.deepEqual([...f.fur.field4], Array(10).fill(-1));
  assert.deepEqual([...f.fur.field2c], Array(15).fill(-1));
  assert.deepEqual([f.fur.field8c, f.fur.field90, f.fur.fieldac], [100,100,0]);
  assert.deepEqual(f.selections, ["[Fur Color Areas]", "[Fur Pattern Balls]", "[Fur Markings]", "[Marking Factor]", "[Spot Factor]"]);
  assert.equal(f.allocations.size, 0);
});

test("area rows keep raw colors, one-based areas/ramps, group mappings and negative ball pairs", () => {
  const f = fixture({ "[Fur Color Areas]": ["1 255 0, 2", "2 7 rampbase: 4 1, 3, -67, -68, -69"] });
  assert.equal(f.run(), true);
  assert.deepEqual([...f.fur.field4], [255,-1,7,3,-1,-1,-1,-1,-1,-1]);
  assert.deepEqual([...f.fur.field2c.slice(0,5)], [0,1,0,1,-1]);
  assert.deepEqual(contents(f.fur.field68, 2), [1,67,1,68,1,69]);
  assert.equal(f.fur.field68.field8, 4); // pair vector is not compacted here
  f.cleanup();
});

test("ramp recognition tests only the first r byte and failed extraction preserves then decrements", () => {
  const f = fixture({ "[Fur Color Areas]": ["1 2 ridiculous: 3", "2 9 rampbase:"] });
  assert.equal(f.run(), true);
  assert.deepEqual([...f.fur.field4.slice(0,4)], [2,2,9,-2]); f.cleanup();
});

test("pattern rows map absolute added balls into owned bytes and unknown keywords still return true", () => {
  const f = fixture({ "[Fur Pattern Balls]": ["addballs: 67, 70, 72", "ADDBALLS: 900"] });
  assert.equal(f.run(), true);
  assert.deepEqual(contents(f.fur.field74), [1,0,0,1,0,1]);
  assert.equal(f.fur.field74.field8, 6); f.cleanup();
  const g = fixture({ "[Fur Pattern Balls]": ["ignored:"] }); assert.equal(g.run(), true); g.cleanup();
});

test("markings deep-copy owned nested vectors, preserve triple padding, and alone return false", () => {
  const f = fixture({ "[Fur Markings]": ["3 16:0 17:2,18", "0 7 30 31", "1 19:4"] });
  assert.equal(f.run(), false);
  assert.deepEqual([f.fur.field80.field4, f.fur.field80.field8], [3,3]);
  const [a,b,c] = f.fur.field80.field0;
  assert.deepEqual([a.field0,b.field0,c.field0], [3,0,1]);
  assert.deepEqual(contents(a.field4), [18]); assert.deepEqual(contents(b.field4), [7,30,31]);
  assert.deepEqual(contents(a.field1c,3), [16,0,0xa5a5a500|0,17,2,0xa5a5a500|0]);
  assert.deepEqual(contents(c.field1c,3), [19,4,0xa5a5a500|0]);
  for (const row of [a,b,c]) {
    assert.equal(row.field34, -1); assert.equal(row.field10.field4, 0); assert.equal(row.field28.field4, 0);
    for (const key of ["field4","field10","field1c","field28"]) assert.ok(f.allocations.has(nativeLnzFurAllocationOwner(row[key].field0)));
  }
  f.cleanup();
});

test("reparse destroys old nested markings, keeps outer capacity, and clears active counts", () => {
  const f = fixture({ "[Fur Markings]": ["0 1,2"] }); f.run();
  const backing = f.fur.field80.field0, previous = backing[0].field4.field0;
  f.section.headers = {}; assert.equal(f.run(), false);
  assert.equal(f.fur.field80.field0, backing); assert.equal(f.fur.field80.field8, 1);
  assert.equal(f.fur.field80.field4, 0); assert.ok(!f.allocations.has(nativeLnzFurAllocationOwner(previous)));
  f.cleanup();
});

test("factor-only inputs use decimal atoi and verified0..100 range without setting success", () => {
  const f = fixture({ "[Marking Factor]": ["-20"], "[Spot Factor]": ["250"] });
  assert.equal(f.run(), false); assert.deepEqual([f.fur.field8c,f.fur.field90],[0,100]);
  f.section.headers = { "[Marking Factor]": ["010junk"], "[Spot Factor]": [] };
  assert.equal(f.run(), false); assert.deepEqual([f.fur.field8c,f.fur.field90],[10,100]); f.cleanup();
});

test("initial area color scratch is native zero and subsequent failed reads retain prior color", () => {
  const f = fixture({ "[Fur Color Areas]": ["1 ","2 9", "3 "] });
  assert.equal(f.run(), true); assert.deepEqual([f.fur.field4[0],f.fur.field4[2],f.fur.field4[4]],[0,9,9]); f.cleanup();
});

test("malformed EOF-only loops expose reached writes and never claim a successful parse", () => {
  const f = fixture({ "[Fur Color Areas]": ["1 2 nope"] });
  assert.throws(f.run, /progress in native EOF-only/);
  assert.deepEqual([f.fur.field4[0],f.fur.field2c[0],f.fur.fieldac],[2,0,0]);
  assert.equal(f.section.position, 1); f.cleanup();
  const g = fixture({ "[Fur Markings]": ["0 nope"] });
  assert.throws(g.run, /progress in native EOF-only/);
  assert.equal(g.fur.field80.field4, 0); assert.equal(g.allocations.size, 4);
});

test("missing marking padding retains the reached temporary allocation prefix", () => {
  const f = fixture({ "[Fur Markings]": ["3 16:0"] }); delete f.world.getNativeLnzFurMarkingScratch;
  assert.throws(f.run, /getNativeLnzFurMarkingScratch/);
  assert.equal(f.section.position, 1); assert.equal(f.fur.field80.field4, 0);
  assert.equal(f.allocations.size, 4);
});

test("native errors unwind all four constructed temporary marking vectors", () => {
  const f = fixture({ "[Fur Markings]": ["3 16:0"] });
  const error = Object.assign(new Error("native scratch boundary"), { nativeCode: 57 });
  f.world.getNativeLnzFurMarkingScratch = () => { throw error; };
  assert.throws(f.run, value => value === error);
  assert.equal(f.allocations.size, 0); assert.equal(f.fur.field80.field4, 0);
  assert.deepEqual(f.events.map(event => event[0]), Array(4).fill("allocate").concat(Array(4).fill("free")));
});

test("native pair allocation failures preserve capacity publication and earlier area store", () => {
  const f = fixture({ "[Fur Color Areas]": ["1 2 -67"] });
  const error = Object.assign(new Error("malloc"), {nativeCode: 2});
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(f.run, value => value === error);
  assert.deepEqual([f.fur.field4[0],f.fur.field68.field8,f.fur.field68.field4,f.fur.field68.field0],[2,1,0,null]);
});

test("real backing boundaries, native token length, locale and synchronous callbacks stay explicit", () => {
  for (const headers of [{"[Fur Color Areas]":["0 2"]}, {"[Fur Pattern Balls]":["addballs: 66"]}]) {
    const f = fixture(headers); assert.throws(f.run, /backing access/); f.cleanup();
  }
  const f = fixture({"[Fur Pattern Balls]":["r".repeat(256)]}); assert.throws(f.run,/256-byte/);
  const g = fixture({"[Fur Color Areas]":["1 2"]}); g.world.getNativeLnzParserLocale=()=>"en-US"; assert.throws(g.run,/C locale/);
  const h = fixture({"[Fur Markings]":["3 16:0"]}); h.world.getNativeLnzFurMarkingScratch=()=>Promise.resolve(new Uint8Array(4));
  assert.throws(h.run,/synchronous/); assert.equal(h.allocations.size,4);
});
