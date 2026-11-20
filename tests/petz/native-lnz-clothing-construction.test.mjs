import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeLnzClothingStorage, createNativeLnzClothingArrayStorage,
  createNativeLnzClothingRecordStorage, createNativeLnzClothingConstruction,
  NATIVE_CLOTHING_VTABLES,
  nativeLnzClothingPointerView, nativeLnzClothingPointerOwner,
} from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE, NATIVE_TEXTURE_LINK_VTABLE } from "../../web/petz/native-texture-ownership.js";

function recordCopyFixture(kind) {
  const live = new Set(), events = [], stride = kind === "flat" ? 0x110 : 0x128;
  const world = {
    allocateNativePetConstruction(size) { const raw = new Uint8Array(size).fill(0xa5); live.add(raw); events.push(["allocate", size, raw]); return raw; },
    freeNativePetConstruction(raw) { assert.ok(live.delete(raw)); events.push(["free", raw]); },
  };
  const api = createNativeLnzClothingConstruction(world);
  const from = createNativeLnzClothingRecordStorage(new Uint8Array(stride), kind);
  const to = createNativeLnzClothingRecordStorage(new Uint8Array(stride).fill(0x9a), kind);
  to.field0 = { uninitialized: true };
  api.initializeRecord(from, kind); events.length = 0;
  return { world, api, from, to, live, events };
}

test("typed copy construction uses exact capacities and preserves bindings until a later reset", () => {
  for (const kind of ["flat", "added"]) {
    const f = recordCopyFixture(kind), bound = {};
    f.from.field4 = 37; f.from.fieldc8 = bound; f.from.fieldcc = 13;
    const offset = kind === "flat" ? 0xf8 : 0x100, childKind = kind === "flat" ? "line" : "addBall";
    for (let i = 0; i < 3; i++) f.api.appendVector(f.from, offset, childKind).field0 = 70 + i;
    assert.equal(f.from[`field${(offset + 8).toString(16)}`], 4);
    f.events.length = 0;
    assert.equal(f.api.copyConstructRecord(f.to, f.from, kind), f.to);
    assert.equal(f.to.field0, NATIVE_CLOTHING_VTABLES[kind]); assert.equal(f.to.field4, 37);
    assert.equal(f.to.fieldc8, bound); assert.equal(f.to.fieldcc, 13);
    assert.equal(f.to[`field${(offset + 8).toString(16)}`], 3);
    assert.equal(f.api.vectorEntry(f.to, offset, childKind, 2).field0, 72);
    assert.notEqual(f.to[`field${offset.toString(16)}`], f.from[`field${offset.toString(16)}`]);
    assert.equal(f.events.filter(e => e[0] === "allocate").length, kind === "flat" ? 5 : 4);
    f.api.destroyRecord(f.to, kind); f.api.destroyRecord(f.from, kind); assert.equal(f.live.size, 0);
  }
});

test("flat copy constructor deep-copies part paint with initialized destination padding", () => {
  const f = recordCopyFixture("flat"), part = f.api.appendVector(f.from, 0xe0, "part");
  part.field0 = 6;
  const paint = f.api.appendVector(part, 0x24, "paint"); paint.field18 = 88;
  paint.backing[0x45] = 0x7b; paint.backing[0x8f] = 0x7c;
  f.api.copyConstructRecord(f.to, f.from, "flat");
  const copiedPart = f.api.vectorEntry(f.to, 0xe0, "part", 0), copied = f.api.vectorEntry(copiedPart, 0x24, "paint", 0);
  assert.equal(copiedPart.field0, 6); assert.equal(copied.field18, 88);
  assert.equal(copied.backing[0x45], 0); assert.equal(copied.backing[0x8f], 0);
  assert.notEqual(copiedPart.field24, part.field24);
  f.api.destroyRecord(f.to, "flat"); f.api.destroyRecord(f.from, "flat"); assert.equal(f.live.size, 0);
});

test("typed copy constructor unwinds only completed members and leaves root ownership with its caller", () => {
  for (const kind of ["flat", "added"]) for (const native of [true, false]) {
    const f = recordCopyFixture(kind), baseline = new Set(f.live), allocation = f.world.allocateNativePetConstruction;
    const error = new Error("second member"); if (native) error.nativeCode = 7;
    let calls = 0; f.world.allocateNativePetConstruction = size => { if (++calls === 2) throw error; return allocation(size); };
    assert.throws(() => f.api.copyConstructRecord(f.to, f.from, kind), e => e === error);
    assert.equal(f.to.field0, NATIVE_CLOTHING_VTABLES.base);
    assert.equal(f.live.size, baseline.size + (native ? 0 : 1));
    assert.ok(!f.events.some(e => e[0] === "free" && e[1] === f.to.backing));
  }
});

test("base copy does not publish vtable or unwind its unfinished texture vector on allocation failure", () => {
  const f = recordCopyFixture("flat"), oldTable = f.to.field0, error = Object.assign(new Error("base allocation"), { nativeCode: 7 });
  f.from.field4 = 42; f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => f.api.copyConstructRecord(f.to, f.from, "flat"), e => e === error);
  assert.equal(f.to.field4, 42); assert.equal(f.to.field0, oldTable); assert.equal(f.to.fieldd0, null);
  assert.equal(f.events.length, 0);
});

test("copy constructors read source count twice and initialization count before pointer publication", () => {
  const f = recordCopyFixture("added"), source = f.from, target = f.to;
  // The first count drives the live count, the second controls exact capacity.
  let sourceReads = 0; Object.defineProperty(source, "fieldf8", { get: () => ++sourceReads === 1 ? 0 : 1, configurable: true });
  let published;
  Object.defineProperty(target, "fieldf4", { get: () => published, set(value) {
    published = value;
    if (value !== null) target.fieldf8 = 1;
  }, configurable: true });
  source.fieldf4 = new Uint8Array(4); new DataView(source.fieldf4.buffer).setInt32(0, 23, true);
  f.api.copyConstructRecord(target, source, "added");
  assert.equal(target.fieldfc, 1); assert.equal(target.fieldf8, 1);
  assert.equal(f.api.vectorEntry(target, 0xf4, "index", 0).field0, 23);
});

function vectorFixture(kind, capacity = 0) {
  const strides = { part: 48, line: 44, paint: 144, ball: 40, addBall: 56, index: 4 };
  const owner = { field0: new Uint8Array(capacity * strides[kind]).fill(0xa5), field4: 0, field8: capacity };
  const allocations = [], frees = [];
  const world = {
    allocateNativePetConstruction(size) { const raw = new Uint8Array(size).fill(0xa5); allocations.push(raw); return raw; },
    freeNativePetConstruction(raw) { frees.push(raw); },
  };
  return { owner, allocations, frees, world, api: createNativeLnzClothingConstruction(world) };
}

test("parser vector append initializes actual records and exact shrink retains raw allocation ownership", () => {
  for (const kind of ["part", "line", "paint", "ball", "addBall", "index"]) {
    const f = vectorFixture(kind);
    const first = f.api.appendVector(f.owner, 0, kind);
    assert.equal(f.owner.field4, 1); assert.equal(f.owner.field8, 1);
    if (kind === "part") { assert.equal(first.field28, 0); assert.ok(first.field24 instanceof Uint8Array); }
    else if (kind === "line") assert.equal(first.field28, -1);
    else if (kind === "paint") assert.deepEqual([first.field50, first.field54, first.field68], [244, 244, -1]);
    else if (kind === "index") assert.equal(first.field0, -1);
    else assert.ok(first.backing.every(value => value === 0));
    first.field0 = 72;
    f.api.appendVector(f.owner, 0, kind); f.api.appendVector(f.owner, 0, kind);
    assert.equal(f.owner.field8, 4); const old = f.owner.field0;
    const shrinks = ["part", "line", "paint"].includes(kind);
    if (shrinks) f.api.shrinkVector(f.owner, 0, kind);
    assert.equal(f.owner.field8, shrinks ? 3 : 4); assert.equal(f.owner.field4, 3);
    assert.equal(f.api.vectorEntry(f.owner, 0, kind, 0).field0, 72);
    if (shrinks) assert.ok(f.frees.includes(old));
    const unchanged = f.owner.field0; if (shrinks) f.api.shrinkVector(f.owner, 0, kind);
    assert.equal(f.owner.field0, unchanged);
    f.api.clearVector(f.owner, 0, kind); assert.equal(f.owner.field4, 0);
    if (shrinks) {
      f.api.shrinkVector(f.owner, 0, kind);
      assert.equal(f.owner.field0.length, 0); assert.equal(f.owner.field8, 0);
    }
  }
});

test("part append publishes count before nested constructor and preserves failure prefix", () => {
  const f = vectorFixture("part", 1), raw = f.owner.field0;
  const boom = Object.assign(new Error("allocation"), { nativeCode: 7 });
  f.world.allocateNativePetConstruction = size => { assert.equal(size, 0); assert.equal(f.owner.field4, 1); throw boom; };
  assert.throws(() => f.api.appendVector(f.owner, 0, "part"), error => error === boom);
  assert.equal(f.owner.field4, 1); assert.equal(f.owner.field0, raw);
  const row = f.api.vectorEntry(f.owner, 0, "part", 0);
  assert.equal(row.field24, null); assert.equal(row.field28, 0); assert.equal(row.field2c, 0);
  assert.deepEqual(f.frees, []);
});

test("scalar clear is a native no-op destructor and invalid indices fail before alias creation", () => {
  const f = vectorFixture("ball"); f.owner.field0 = null; f.owner.field4 = 3;
  f.api.clearVector(f.owner, 0, "ball"); assert.equal(f.owner.field4, 0);
  f.owner.field0 = new Uint8Array(80);
  assert.throws(() => f.api.vectorEntry(f.owner, 0, "ball", -1), /index/);
});

test("texture pointer bridge exposes shared slots while preserving the original heap identity", () => {
  const f = vectorFixture("index", 2), raw = f.owner.field0;
  const view = nativeLnzClothingPointerView(raw);
  assert.equal(nativeLnzClothingPointerView(raw), view);
  assert.equal(nativeLnzClothingPointerOwner(view), raw);
  const vector = f.api.textureVector(f.owner, 0);
  assert.equal(vector.field0, raw); vector.field4 = 1; assert.equal(f.owner.field4, 1);
  view[0] = { real: "pointer" }; assert.equal(nativeLnzClothingPointerView(vector.field0)[0], view[0]);
});

test("append preserves each native pointer read relative to publishing count", () => {
  for (const [kind, stride, after] of [["part",48,false],["line",44,false],["addBall",56,false],["ball",40,true],["index",4,true]]) {
    const f = vectorFixture(kind, 1), before = f.owner.field0, replacement = new Uint8Array(stride).fill(0xb6);
    let count = 0;
    Object.defineProperty(f.owner, "field4", { get: () => count, set(value) { count = value; f.owner.field0 = replacement; } });
    const row = f.api.appendVector(f.owner, 0, kind);
    assert.equal(row.backing.buffer, (after ? replacement : before).buffer);
    assert.ok((after ? before : replacement).every(value => value === (after ? 0xa5 : 0xb6)));
  }
});

test("allocation captures initialization count before publishing pointer and rereads count for copying", () => {
  const f = vectorFixture("index", 1), old = f.owner.field0;
  f.api.appendVector(f.owner, 0, "index").field0 = 91;
  let pointer = old, once = true;
  Object.defineProperty(f.owner, "field0", { get: () => pointer, set(value) { pointer = value; if (once) { once = false; f.owner.field4 = 0; } } });
  f.api.appendVector(f.owner, 0, "index");
  assert.equal(f.owner.field4, 1);
  assert.equal(f.api.vectorEntry(f.owner, 0, "index", 0).field0, -1);
  assert.ok(pointer.subarray(4).every(value => value === 0xa5));
  assert.deepEqual(f.frees, [old]);
});

test("exact part shrink deeply copies paint before freeing nested old owners and preserves sparse copy padding", () => {
  const f = vectorFixture("part", 3), part = f.api.appendVector(f.owner, 0, "part");
  const paint = f.api.appendVector(part, 0x24, "paint"); paint.backing.fill(0x7d);
  const oldParts = f.owner.field0, oldPaint = part.field24;
  f.frees.length = 0; f.api.shrinkVector(f.owner, 0, "part");
  const copy = f.api.vectorEntry(f.owner, 0, "part", 0), paintCopy = f.api.vectorEntry(copy, 0x24, "paint", 0);
  assert.notEqual(copy.field24, oldPaint); assert.equal(copy.field28, 1);
  assert.deepEqual([...paintCopy.backing.subarray(0x44, 0x48)], [0x7d, 0, 0, 0]);
  assert.ok(paintCopy.backing.subarray(0x8c).every(value => value === 0));
  assert.ok(paintCopy.backing.subarray(0x64, 0x68).every(value => value === 0x7d));
  assert.deepEqual(f.frees.slice(-2), [oldPaint, oldParts]);
});

test("forward DWORD copies retain native overlap", () => {
  const f = vectorFixture("ball"), bytes = new Uint8Array(44), words = new DataView(bytes.buffer);
  for (let n = 0; n < 11; n++) words.setInt32(n * 4, n + 1, true);
  const from = createNativeLnzClothingRecordStorage(bytes.subarray(0, 40), "ball");
  const to = createNativeLnzClothingRecordStorage(bytes.subarray(4), "ball");
  f.api.copyRecord(to, from, "ball");
  assert.deepEqual(Array.from({length: 11}, (_, n) => words.getInt32(n * 4, true)), Array(11).fill(1));
});

test("growth publishes capacity before allocation and keeps old pointer on thrown allocation", () => {
  const f = vectorFixture("ball"), old = f.owner.field0, boom = new Error("malloc");
  f.world.allocateNativePetConstruction = size => { assert.equal(size, 40); assert.equal(f.owner.field8, 1); throw boom; };
  assert.throws(() => f.api.appendVector(f.owner, 0, "ball"), error => error === boom);
  assert.equal(f.owner.field0, old); assert.equal(f.owner.field4, 0); assert.deepEqual(f.frees, []);
});

test("append faults at actual backing bounds after retaining count and completed memset stores", () => {
  const f = vectorFixture("ball", 1);
  f.owner.field0 = new Uint8Array(12).fill(0xa5);
  assert.throws(() => f.api.appendVector(f.owner, 0, "ball"), RangeError);
  assert.equal(f.owner.field4, 1); assert.ok(f.owner.field0.every(value => value === 0));
  f.owner.field0 = new Uint8Array(40).fill(0xa5); f.owner.field4 = -1;
  assert.throws(() => f.api.appendVector(f.owner, 0, "ball"), RangeError);
  assert.equal(f.owner.field4, 0); assert.ok(f.owner.field0.every(value => value === 0xa5));
});

function fixture(flat = [], added = [], handle = () => true) {
  const events = [], allocations = [], frees = [];
  const section = { groups: { "[Flat Clothing]": flat, "[Add Clothing]": added } };
  const world = {
    allocateNativePetConstruction(size) {
      const allocation = size === 0x144 ? createNativeTextureStorage(new Uint8Array(size).fill(0xa5)) :
        createNativeLnzClothingArrayStorage(new Uint8Array(size).fill(0xa5));
      allocations.push({ size, allocation }); events.push(["allocate", size, allocation]); return allocation;
    },
    freeNativePetConstruction(pointer) { frees.push(pointer); events.push(["free", pointer]); },
  };
  let api;
  api = createNativeLnzClothingConstruction(world, {
    select(current, name) { assert.equal(this, world); assert.equal(current, section); events.push(["select", name]); current.rows = current.groups[name]; current.cursor = 0; return current.rows.length > 0; },
    nextLine(current) { events.push(["next", current.cursor]); return current.rows[current.cursor++] ?? null; },
    loadRow(record, row, species, out) { events.push(["row", row, record]); return handle(record, row, species, out, api, world); },
  });
  const container = createNativeLnzClothingStorage(new Uint8Array(0x218).fill(0xa5));
  return { world, api, container, section, events, allocations, frees,
    run: () => api.construct(container, section, 1),
  };
}
function texture() {
  const value = createNativeTextureStorage(new Uint8Array(0x144).fill(0x62));
  value.field0 = NATIVE_TEXTURE_VTABLE; value.field124 = null;
  const link = value.field128;
  link.field0 = NATIVE_TEXTURE_LINK_VTABLE; link.field4 = link; link.field8 = link; link.fieldc = null;
  return value;
}

test("empty constructor preserves receiver and malloc0 ownership while clearing only the512-byte mask", () => {
  const f = fixture(); assert.equal(f.run(), f.container);
  assert.deepEqual(f.allocations.map(x => x.size), [0, 0]);
  assert.equal(f.container.field0, f.allocations[0].allocation);
  assert.equal(f.container.fieldc, f.allocations[1].allocation);
  assert.equal(f.container.field4, 0); assert.equal(f.container.field8, 0);
  assert.equal(f.container.field10, 0); assert.equal(f.container.field14, 0);
  assert.ok(f.container.field18.every(value => value === 0));
  assert.deepEqual(f.events.filter(x => x[0] === "select").map(x => x[1]), ["[Flat Clothing]", "[Add Clothing]"]);
  assert.equal(f.frees.length, 0);
});

test("typed temporary constructors establish every base/vector/default and exact virtual identities", () => {
  const captured = [];
  const f = fixture([1], [2], (record, category, species, out, api) => {
    assert.equal(species, 1); assert.equal(record.field4, 0);
    assert.ok(record.field8.every(x => x === 0)); assert.ok(record.field48.every(x => x === 0));
    assert.equal(record.fieldc8, null); assert.equal(record.fieldcc, -1);
    assert.equal(record.fieldd4, 0); assert.equal(record.fieldd8, 0);
    if (category === 1) {
      assert.equal(record.field0, NATIVE_CLOTHING_VTABLES.flat);
      assert.equal(record.fielddc, -1);
      for (const offset of [0xe0, 0xec, 0xf8, 0x104]) assert.ok(Array.isArray(record[`field${offset.toString(16)}`]));
    } else {
      assert.equal(record.field0, NATIVE_CLOTHING_VTABLES.added);
      assert.deepEqual([record.fielddc, record.fielde0, record.fielde4, record.fielde8, record.fieldec, record.fieldf0], [0, 256, 256, 0, -1, -1]);
      assert.deepEqual([record.field10c, record.field110, record.field120, record.field124], [-1, -1, -1, -1]);
    }
    const name = new TextDecoder().decode(api.getSectionName(record));
    assert.equal(name, category === 1 ? "[Flat Clothing]\0" : "[Add Clothing]\0");
    captured.push(record); record.field4 = category; return true;
  });
  f.run(); assert.equal(f.container.field4, 1); assert.equal(f.container.field10, 1);
  assert.equal(f.container.field0[0].field4, 1); assert.equal(f.container.fieldc[0].field4, 2);
  assert.notEqual(f.container.field0[0], captured[0]);
  assert.equal(captured[0].field0, NATIVE_CLOTHING_VTABLES.base);
  assert.equal(captured[0].fieldd0, null); assert.equal(captured[1].field114, null);
  assert.equal(f.container.field0[0].backing.buffer, f.container.field0.backing.buffer);
});

test("capacity doubles, reallocation deep-copies records, and typed storage stays owned by actual allocations", () => {
  const old = [];
  const f = fixture([11, 12, 13], [], (record, category) => {
    if (category > 11) old.push(f.container.field0);
    record.field4 = category; record.field8[0] = category; return true;
  });
  f.run();
  assert.equal(f.container.field4, 3); assert.equal(f.container.field8, 4);
  assert.deepEqual(f.container.field0.slice(0, 3).map(x => [x.field4, x.field8[0]]), [[11, 11], [12, 12], [13, 13]]);
  assert.deepEqual(f.allocations.filter(x => x.size > 0).map(x => x.size), [0x110, 0x220, 0x440]);
  for (const pointer of old) assert.ok(f.frees.includes(pointer));
  assert.notEqual(old[0][0], f.container.field0[0]);
  assert.equal(old[0][0].fieldd0, null);
  assert.ok(f.container.field0.backing.subarray(3 * 0x110).every(x => x === 0xa5));
});

test("replacement removes the first matching category from both typed lists and preserves memmoved pointer ownership", () => {
  let originalMovedRecord, originalMovedArray;
  const f = fixture([1, 2, 3], [1], (record, category) => { record.field4 = category; return true; });
  f.run();
  assert.deepEqual(f.container.field0.slice(0, f.container.field4).map(x => x.field4), [2, 3]);
  assert.equal(f.container.fieldc[0].field4, 1);
  originalMovedRecord = f.container.field0[1]; originalMovedArray = originalMovedRecord.fieldd0;
  const tailBytes = originalMovedRecord.backing.slice();
  f.api.removeCategory(f.container, 2);
  assert.equal(f.container.field4, 1); assert.equal(f.container.field0[0].field4, 3);
  assert.equal(f.container.field0[0].fieldd0, originalMovedArray);
  assert.notEqual(f.container.field0[0], originalMovedRecord);
  assert.deepEqual(originalMovedRecord.backing, tailBytes);
  assert.equal(f.frees.includes(originalMovedArray), false);
  f.api.removeCategory(f.container, 1); assert.equal(f.container.field10, 0);
});

test("false row output uses signedpositive removal and retains one output cell across both loops", () => {
  let cell;
  const f = fixture([1, 2, "remove"], ["retain", "negative"], (record, row, species, out) => {
    if (cell) assert.equal(out, cell); else cell = out;
    if (typeof row === "number") { record.field4 = row; return true; }
    if (row === "remove") out.value = 1;
    if (row === "negative") out.value = -1;
    return false;
  });
  f.run(); assert.equal(f.container.field4, 1); assert.equal(f.container.field0[0].field4, 2);
  assert.equal(f.container.field10, 0);
});

test("unwritten false row output is an explicit stack boundary after row construction", () => {
  const f = fixture([1], [], () => false);
  assert.throws(f.run, /initialized425a30 removal output stack DWORD/);
  assert.equal(f.allocations.length, 7); assert.equal(f.frees.length, 0);
  assert.equal(f.container.field4, 0);
});

test("nested flat parts and paint are owned copies with native sparse byte-copy padding", () => {
  let temporary, sourcePart, sourcePaint, sourcePaintAllocation;
  const f = fixture([1], [], (record, category, species, out, api) => {
    temporary = record; record.field4 = 1;
    api.resizeVector(record, 0xe0, "part", 1);
    sourcePart = api.vectorEntry(record, 0xe0, "part", 0);
    sourcePart.field0 = 73;
    api.resizeVector(sourcePart, 0x24, "paint", 1);
    sourcePaintAllocation = sourcePart.field24;
    sourcePaint = api.vectorEntry(sourcePart, 0x24, "paint", 0);
    sourcePaint.backing.fill(0x73); return true;
  });
  f.run();
  const record = f.container.field0[0], part = record.fielde0[0], paint = part.field24[0];
  assert.notEqual(record.fielde0, temporary.fielde0); assert.notEqual(part.field24, sourcePaintAllocation);
  assert.equal(part.field0, 73);
  assert.ok(paint.backing.subarray(0, 0x45).every(x => x === 0x73));
  assert.deepEqual([...paint.backing.subarray(0x45, 0x48)], [0, 0, 0]);
  assert.ok(paint.backing.subarray(0x48, 0x8c).every(x => x === 0x73));
  assert.deepEqual([...paint.backing.subarray(0x8c)], [0, 0, 0, 0]);
  assert.ok(f.frees.includes(sourcePaintAllocation));
  f.api.removeCategory(f.container, 1);
  assert.ok(f.frees.includes(part.field24) === false); //pointer was nulled after freeing
  assert.equal(part.field24, null);
});

test("scalar vector constructors and added copies retain all native sentinels and record extents", () => {
  const f = fixture([], [8], (record, category, species, out, api) => {
    record.field4 = category; record.fielddc = 91; record.field120 = 92;
    api.resizeVector(record, 0xf4, "index", 2);
    assert.equal(api.vectorEntry(record, 0xf4, "index", 0).field0, -1);
    api.vectorEntry(record, 0xf4, "index", 1).field0 = 77;
    api.resizeVector(record, 0x100, "addBall", 1);
    assert.ok(api.vectorEntry(record, 0x100, "addBall", 0).backing.every(x => x === 0));
    api.vectorEntry(record, 0x100, "addBall", 0).field34 = 333;
    api.resizeVector(record, 0x114, "ball", 1);
    api.vectorEntry(record, 0x114, "ball", 0).field24 = 444;
    return true;
  });
  f.run(); const row = f.container.fieldc[0];
  assert.equal(row.fielddc, 91); assert.equal(row.field120, 92);
  assert.deepEqual(row.fieldf4.slice(0, 2).map(x => x.field0), [-1, 77]);
  assert.equal(row.field100[0].field34, 333); assert.equal(row.field114[0].field24, 444);
});

test("texture vector uses actual shared42b4f0 copies and releases source temporaries after cloning", () => {
  const original = texture(); let sourcePointer;
  const f = fixture([1, 2], [], (record, category, species, out, api) => {
    record.field4 = category;
    if (category === 1) {
      api.resizeVector(record, 0xd0, "texture", 1); sourcePointer = record.fieldd0;
      sourcePointer[0] = original;
    }
    return true;
  });
  f.run();
  const cloned = f.container.field0[0].fieldd0[0];
  assert.notEqual(cloned, original); assert.equal(cloned.field0, NATIVE_TEXTURE_VTABLE);
  assert.ok(f.frees.includes(original)); assert.ok(f.frees.includes(sourcePointer));
  assert.equal(cloned.field138, 0); assert.equal(cloned.field13c, -1);
  assert.equal(f.allocations.filter(x => x.size === 0x144).length, 2);
  f.api.removeCategory(f.container, 1); assert.ok(f.frees.includes(cloned));
});

test("typed temporary destruction releases members in reverse construction order", () => {
  const captured = [];
  const f = fixture([1], [2], (record, category, species, out) => {
    captured.push(category === 1 ? [record.field104, record.fieldf8, record.fieldec, record.fielde0, record.fieldd0] :
      [record.field114, record.field100, record.fieldf4, record.fieldd0]);
    out.value = 0; return false;
  });
  f.run(); assert.deepEqual(f.frees, captured.flat());
});

test("native row failure destroys temporary then added and flat container vectors without rolling back counts", () => {
  const error = Object.assign(new Error("native"), { nativeCode: 17 }); let temporaryPointers;
  const f = fixture([1], [], record => {
    temporaryPointers = [record.field104, record.fieldf8, record.fieldec, record.fielde0, record.fieldd0];
    throw error;
  });
  assert.throws(f.run, value => value === error);
  assert.deepEqual(f.frees, [...temporaryPointers, f.allocations[1].allocation, f.allocations[0].allocation]);
  assert.equal(f.container.field0, null); assert.equal(f.container.fieldc, null);
});

test("ordinary platform failure preserves completed stores and native-owned allocations", () => {
  const error = new Error("platform");
  const f = fixture([1], [], () => { throw error; });
  assert.throws(f.run, value => value === error);
  assert.equal(f.frees.length, 0); assert.ok(f.container.field0); assert.ok(f.container.fieldc);
});

test("second root allocation native failure frees only the completed first vector", () => {
  const f = fixture(), original = f.world.allocateNativePetConstruction;
  let count = 0;
  f.world.allocateNativePetConstruction = size => {
    if (++count === 2) throw Object.assign(new Error("native"), { nativeCode: 3 });
    return original(size);
  };
  assert.throws(f.run, /native/);
  assert.deepEqual(f.frees, [f.allocations[0].allocation]);
  assert.equal(f.container.field0, null); assert.equal(f.container.fieldc, null);
  assert.ok(f.container.field18.every(x => x === 0xa5));
});

test("temporary constructor native failure frees only completed children before enclosing unwind", () => {
  const f = fixture([1]), original = f.world.allocateNativePetConstruction;
  let count = 0;
  f.world.allocateNativePetConstruction = size => {
    if (++count === 5) throw Object.assign(new Error("allocation"), { nativeCode: 3 });
    return original(size);
  };
  assert.throws(f.run, /allocation/);
  assert.deepEqual(f.frees, [f.allocations[3].allocation, f.allocations[2].allocation,
    f.allocations[1].allocation, f.allocations[0].allocation]);
});

test("malloc0 null is accepted, and a failed later allocation retains published capacity before the backing boundary", () => {
  const f = fixture([1], [], record => { record.field4 = 1; return true; });
  f.world.allocateNativePetConstruction = () => null;
  assert.throws(f.run, /allocated flat vector backing/);
  assert.equal(f.container.field0, null); assert.equal(f.container.field8, 1); assert.equal(f.container.field4, 1);
  assert.equal(f.frees.length, 0);
});

test("polymorphic section calls remain explicit and synchronous at their reached native body", () => {
  const f = fixture([1], [], (record, category, species, out, api) => {
    assert.throws(() => api.loadSectionRow(record, {}, null), /loadNativeFlatClothingSection/);
    const section = {}, library = {};
    f.world.loadNativeFlatClothingSection = function(...args) { assert.equal(this, f.world); assert.deepEqual(args, [record, section, library]); return 1; };
    assert.equal(api.loadSectionRow(record, section, library), 1);
    f.world.loadNativeFlatClothingSection = () => Promise.resolve(1);
    assert.throws(() => api.loadSectionRow(record, section, library), /synchronous loadNativeFlatClothingSection/);
    out.value = 0; return false;
  });
  f.run();
});

test("unknown dynamic type still removes category before native dynamic_cast rejects insertion", () => {
  const f = fixture([3], [], record => { record.field4 = 3; return true; }); f.run();
  f.api.append(f.container, { field0: {}, field4: 3 });
  assert.equal(f.container.field4, 0);
});

test("storage views preserve supplied subarray ownership and do not initialize bytes", () => {
  const whole = new Uint8Array(0x230).fill(0x62), supplied = whole.subarray(8, 8 + 0x218);
  const container = createNativeLnzClothingStorage(supplied);
  assert.equal(container.backing, supplied); assert.equal(container.field18.byteOffset, supplied.byteOffset + 0x18);
  container.field4 = -12; assert.equal(new DataView(whole.buffer).getInt32(12, true), -12);
  assert.ok(whole.subarray(0, 8).every(x => x === 0x62));
  assert.throws(() => createNativeLnzClothingRecordStorage(new Uint8Array(0x110), "added"), /byte backing/);
});

test("generic byte vector allocations preserve original pointers and survive reconstruction of the destructor factory", () => {
  const f = fixture([1, 2], [3], (record, category, species, out, api) => {
    record.field4 = category;
    if (category < 3) {
      api.resizeVector(record, 0xe0, "part", 1);
      const part = api.vectorEntry(record, 0xe0, "part", 0);
      api.resizeVector(part, 0x24, "paint", 1);
      api.vectorEntry(part, 0x24, "paint", 0).field0 = category;
    }
    return true;
  });
  const allocated = [];
  f.world.allocateNativePetConstruction = size => { const bytes = new Uint8Array(size).fill(0xa5); allocated.push(bytes); return bytes; };
  const root = { backing: new Uint8Array(0x218).fill(0xa5) };
  assert.equal(f.api.construct(root, f.section, 1), root);
  assert.ok(root.field0 instanceof Uint8Array); assert.ok(root.fieldc instanceof Uint8Array);
  const row = f.api.vectorEntry(root, 0, "flat", 0);
  const part = f.api.vectorEntry(row, 0xe0, "part", 0);
  assert.equal(f.api.vectorEntry(part, 0x24, "paint", 0).field0, 1);
  const destruction = createNativeLnzClothingConstruction(f.world);
  assert.equal(destruction.destroy(root, 1), root);
  assert.equal(f.frees.at(-1), root);
  assert.ok(allocated.every(pointer => f.frees.filter(freed => freed === pointer).length === 1));
  assert.equal(root.field0, null); assert.equal(root.fieldc, null);
  assert.equal(root.field4, 2); assert.equal(root.field8, 2); assert.equal(root.field10, 1); assert.equal(root.field14, 1);
});

test("container destructor releases added before flat, preserves counts, and obeys deleting flags", () => {
  for (const flags of [0, 2, 1, -1]) {
    const f = fixture([1], [2], (record, category) => { record.field4 = category; return true; }); f.run();
    const flat = f.container.field0, added = f.container.fieldc;
    const flatRow = flat[0], addedRow = added[0];
    const expected = [addedRow.field114, addedRow.field100, addedRow.fieldf4, addedRow.fieldd0, added,
      flatRow.field104, flatRow.fieldf8, flatRow.fieldec, flatRow.fielde0, flatRow.fieldd0, flat];
    if (flags & 1) expected.push(f.container);
    f.frees.length = 0;
    assert.equal(f.api.destroy(f.container, flags), f.container);
    assert.deepEqual(f.frees, expected);
    assert.equal(f.container.field4, 1); assert.equal(f.container.field10, 1);
    assert.equal(f.container.field0, null); assert.equal(f.container.fieldc, null);
  }
});

test("destructor native failure completes remaining members and flat unwind but does not free root", () => {
  const f = fixture([1], [2], (record, category) => { record.field4 = category; return true; }); f.run();
  const flat = f.container.field0, added = f.container.fieldc, addedRow = added[0];
  const failing = addedRow.field114, expected = [addedRow.field100, addedRow.fieldf4, addedRow.fieldd0,
    flat[0].field104, flat[0].fieldf8, flat[0].fieldec, flat[0].fielde0, flat[0].fieldd0, flat];
  const original = f.world.freeNativePetConstruction;
  const error = Object.assign(new Error("native destructor"), { nativeCode: 5 });
  f.world.freeNativePetConstruction = pointer => { if (pointer === failing) throw error; original(pointer); };
  f.frees.length = 0;
  assert.throws(() => f.api.destroy(f.container, 1), value => value === error);
  assert.deepEqual(f.frees, expected);
  assert.equal(f.container.fieldc, added); assert.equal(f.container.field0, null);
  assert.equal(addedRow.field114, failing);
  assert.equal(f.frees.includes(f.container), false);
});

test("destructor ordinary platform failure stops at the exact member without native unwind", () => {
  const f = fixture([1], [2], (record, category) => { record.field4 = category; return true; }); f.run();
  const error = new Error("platform destructor"), flat = f.container.field0, added = f.container.fieldc;
  f.world.freeNativePetConstruction = () => { throw error; };
  f.frees.length = 0;
  assert.throws(() => f.api.destroy(f.container, 1), value => value === error);
  assert.equal(f.container.field0, flat); assert.equal(f.container.fieldc, added);
  assert.equal(f.frees.length, 0);
});

test("copy constructor allocates both empty vectors and clears only its own mask", () => {
  const f=fixture();f.run();f.container.field18.fill(0x77);
  const copy={backing:new Uint8Array(0x218).fill(0xa5)};
  f.allocations.length=0;
  assert.equal(f.api.copyConstruct(copy,f.container),copy);
  assert.deepEqual(f.allocations.map(entry=>entry.size),[0,0]);
  assert.deepEqual([copy.field4,copy.field8,copy.field10,copy.field14],[0,0,0,0]);
  assert.ok(copy.field18.every(byte=>byte===0));assert.ok(f.container.field18.every(byte=>byte===0x77));
  f.api.destroy(copy,0);assert.ok(!f.frees.includes(copy));
});

test("copy constructor deeply copies geometry, uses exact outer counts and resets native binding fields", () => {
  const f=fixture([1,2,3],[8],(row,category,_species,_out,api)=>{
    row.field4=category;
    if(category===1){
      const part=api.appendVector(row,0xe0,"part");part.field0=6;
      const paint=api.appendVector(part,0x24,"paint");paint.field18=82;
      api.appendVector(row,0x104,"ball").field0=29;
    }
    if(category===8){
      api.appendVector(row,0xf4,"index").field0=11;
      api.appendVector(row,0x100,"addBall").field0=-24;
      api.appendVector(row,0x114,"ball").field0=5;
    }
    return true;
  });f.run();f.container.field18.fill(0x73);
  const sourceFlat=f.api.vectorEntry(f.container,0,"flat",0),sourceAdded=f.api.vectorEntry(f.container,0xc,"added",0);
  const binding={};for(const row of [sourceFlat,sourceAdded]){row.fieldc8=binding;row.fieldcc=45;}
  for(const field of ["field10c","field110","field120","field124"])sourceAdded[field]=44;
  sourceAdded.fieldec=17;sourceAdded.fieldf0=13;
  const copy={backing:new Uint8Array(0x218).fill(0xa5)};f.api.copyConstruct(copy,f.container);
  assert.deepEqual([copy.field4,copy.field8,copy.field10,copy.field14],[3,3,1,1]);
  assert.equal(f.container.field8,4);assert.ok(copy.field18.every(byte=>byte===0));
  const flat=f.api.vectorEntry(copy,0,"flat",0),added=f.api.vectorEntry(copy,0xc,"added",0);
  for(const row of [flat,added])assert.deepEqual([row.fieldc8,row.fieldcc],[null,-1]);
  assert.deepEqual([added.field10c,added.field110,added.field120,added.field124],[-1,-1,-1,-1]);
  assert.deepEqual([added.fieldec,added.fieldf0],[17,13]);
  const sourcePart=f.api.vectorEntry(sourceFlat,0xe0,"part",0),part=f.api.vectorEntry(flat,0xe0,"part",0);
  assert.notEqual(part.field24,sourcePart.field24);assert.equal(f.api.vectorEntry(part,0x24,"paint",0).field18,82);
  f.api.vectorEntry(part,0x24,"paint",0).field18=12;
  assert.equal(f.api.vectorEntry(sourcePart,0x24,"paint",0).field18,82);
  assert.equal(f.api.vectorEntry(flat,0x104,"ball",0).field0,29);
  assert.deepEqual([f.api.vectorEntry(added,0xf4,"index",0).field0,f.api.vectorEntry(added,0x100,"addBall",0).field0,
    f.api.vectorEntry(added,0x114,"ball",0).field0],[11,-24,5]);
  assert.equal(sourceFlat.fieldc8,binding);assert.equal(sourceAdded.field10c,44);
  f.api.destroy(copy,0);assert.ok(!f.frees.includes(f.container.field0));
});

test("copy constructor virtual reset loops reread live counts after clearing the mask", () => {
  const f=fixture([1,2],[8],(row,category)=>{row.field4=category;return true;});f.run();
  const copy={backing:new Uint8Array(0x218).fill(0xa5)},seen=[];
  f.world.resetNativeLnzClothingBinding=function(row){
    assert.equal(this,f.world);assert.ok(copy.field18.every(byte=>byte===0));seen.push(row.field4);
    if(row.field4===1)copy.field4=1;
  };
  f.api.copyConstruct(copy,f.container);assert.deepEqual(seen,[1,8]);
  copy.field4=2;f.api.destroy(copy,0);
});

test("copy constructor native failures unwind only fully completed outer vectors", () => {
  const f=fixture([], [8],(row,category)=>{row.field4=category;return true;});f.run();
  const copy={backing:new Uint8Array(0x218).fill(0xa5)},allocate=f.world.allocateNativePetConstruction;
  const error=Object.assign(new Error("added allocation"),{nativeCode:7});
  f.world.allocateNativePetConstruction=size=>{if(size===0x128)throw error;return allocate(size);};
  f.frees.length=0;
  assert.throws(()=>f.api.copyConstruct(copy,f.container),value=>value===error);
  assert.equal(f.frees.length,1);assert.equal(copy.field0,null);assert.equal(copy.fieldc,null);
  assert.deepEqual([copy.field10,copy.field14],[1,1]);assert.ok(copy.field18.every(byte=>byte===0xa5));
  const g=fixture([1],[],(row,category)=>{row.field4=category;return true;});g.run();
  const other={backing:new Uint8Array(0x218).fill(0xa5)},allocateOther=g.world.allocateNativePetConstruction;
  g.world.allocateNativePetConstruction=size=>{if(size===0)throw error;return allocateOther(size);};g.frees.length=0;
  assert.throws(()=>g.api.copyConstruct(other,g.container),value=>value===error);
  assert.equal(g.frees.length,0);assert.ok(other.field0!==null);assert.equal(other.field4,1);
});

test("post-copy virtual native failure releases added then flat while a host failure preserves both", () => {
  for(const native of [true,false]){
    const f=fixture([1],[8],(row,category)=>{row.field4=category;return true;});f.run();
    const copy={backing:new Uint8Array(0x218).fill(0xa5)},error=new Error("reset");if(native)error.nativeCode=5;
    let flat,added;
    f.world.resetNativeLnzClothingBinding=()=>{flat=copy.field0;added=copy.fieldc;throw error;};f.frees.length=0;
    assert.throws(()=>f.api.copyConstruct(copy,f.container),value=>value===error);
    assert.ok(copy.field18.every(byte=>byte===0));assert.ok(!f.frees.includes(copy));
    if(native){assert.equal(copy.field0,null);assert.equal(copy.fieldc,null);assert.ok(f.frees.indexOf(added)<f.frees.indexOf(flat));}
    else{assert.equal(copy.field0,flat);assert.equal(copy.fieldc,added);assert.equal(f.frees.length,0);f.api.destroy(copy,0);}
  }
});

test("inline container copy captures ball destination before publishing its count", () => {
  const f=fixture([1],[],(row,category,_species,_out,api)=>{
    row.field4=category;api.appendVector(row,0x104,"ball").field0=123;return true;
  });f.run();
  const copy={backing:new Uint8Array(0x218).fill(0xa5)},allocate=f.world.allocateNativePetConstruction;
  let captured,replacement;
  f.world.allocateNativePetConstruction=size=>{
    const result=allocate(size);
    if(size===40){
      captured=result;replacement=createNativeLnzClothingArrayStorage(new Uint8Array(40).fill(0x6b));
      const row=f.api.vectorEntry(copy,0,"flat",0);let count=row.field108;
      Object.defineProperty(row,"field108",{configurable:true,get:()=>count,set:value=>{count=value;row.field104=replacement;}});
    }
    return result;
  };
  f.api.copyConstruct(copy,f.container);
  assert.equal(new DataView(captured.backing.buffer).getInt32(0,true),123);
  assert.ok(replacement.backing.every(byte=>byte===0x6b));
  const row=f.api.vectorEntry(copy,0,"flat",0);row.field104=captured;f.api.destroy(copy,0);
});
