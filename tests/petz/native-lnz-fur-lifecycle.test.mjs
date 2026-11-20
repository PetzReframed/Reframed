import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzFurLifecycle } from "../../web/petz/native-lnz-fur-lifecycle.js";
import { nativeLnzFurAllocationView as view, nativeLnzFurAllocationOwner as owner } from "../../web/petz/native-lnz-fur-storage.js";
import { createNativeLnzFurFinish } from "../../web/petz/native-lnz-fur-finish.js";
import { createNativeLnzFurParser } from "../../web/petz/native-lnz-fur-parser.js";

function fixture(parse = () => true) {
  const allocations = [], freed = [], events = [], live = new Set();
  const world = {
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world); const value = new Uint8Array(bytes).fill(0xa5);
      allocations.push(value); live.add(value); events.push(["alloc", bytes]); return value;
    },
    freeNativePetConstruction(value) {
      assert.equal(this, world); assert.ok(live.has(value), "free uses original live malloc identity");
      live.delete(value); freed.push(value); events.push(["free", allocations.indexOf(value) + 1]);
    },
  };
  const api = createNativeLnzFurLifecycle(world, {parse(fur, section) {
    assert.equal(this, world); events.push(["parse"]); return parse(fur, section, api, world);
  }});
  const lnz = {field8: 2, fieldc: 0, fieldf7d4: Int32Array.of(0, 0), fielddfd4: Int32Array.of(17, 29)}, cell = {value: null};
  return {api, world, allocations, freed, events, live, lnz, cell, load: () => api.load(cell, lnz, {id: "sections"})};
}

test("stack defaults precede parse; deep copy retains owner and original field90-from8c quirk", () => {
  let temporary;
  const f = fixture((fur, section) => {
    temporary = fur; assert.equal(section.id, "sections");
    assert.deepEqual([...fur.field4], Array(10).fill(-1)); assert.deepEqual([...fur.field2c], Array(15).fill(-1));
    assert.equal(fur.field8c, 100); assert.equal(fur.field90, 100); assert.equal(fur.fieldac, 0);
    fur.field8c = 42; fur.field90 = 91; fur.fieldac = 7; return true;
  });
  f.load(); const fur = f.cell.value;
  assert.equal(fur.field0, f.lnz); assert.equal(fur.field8c, 42); assert.equal(fur.field90, 42); assert.equal(fur.fieldac, 7);
  assert.notEqual(fur.field4, temporary.field4); assert.deepEqual([...fur.backing.subarray(0xad, 0xb0)], [0xa5, 0xa5, 0xa5]);
  assert.equal(f.live.size, 6); assert.deepEqual(f.freed, f.allocations.slice(0, 5).reverse());
  f.api.delete(fur, 1); assert.equal(f.live.size, 0);
});

test("replacement constructs temporary before deleting old target, clears cell before parse, and false publishes no root", () => {
  let calls = 0;
  const f = fixture(() => { calls++; if (calls === 2) assert.equal(f.cell.value, null); return calls === 1; });
  f.load(); const old = owner(f.cell.value), marker = f.events.length;
  f.load(); assert.equal(f.cell.value, null); assert.equal(f.live.size, 0);
  assert.deepEqual(f.events.slice(marker, marker + 5), Array(5).fill(["alloc", 0]));
  assert.ok(f.freed.includes(old)); assert.deepEqual(f.events.at(-6), ["parse"]);
});

test("parser AL result and null root allocation preserve native no-result behavior", () => {
  const f = fixture(() => 256); f.load(); assert.equal(f.allocations.length, 5); assert.equal(f.live.size, 0);
  const g = fixture(); const allocate = g.world.allocateNativePetConstruction;
  g.world.allocateNativePetConstruction = function(bytes) { return bytes === 0xb0 ? null : allocate.call(this, bytes); };
  g.load(); assert.equal(g.cell.value, null); assert.equal(g.live.size, 0);
});

test("native exceptions constructing temporary release only completed vectors in reverse order", () => {
  for (let failure = 1; failure <= 5; failure++) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction, error = {nativeCode: 17}; let count = 0;
    f.world.allocateNativePetConstruction = function(bytes) { if (++count === failure) throw error; return allocate.call(this, bytes); };
    assert.throws(f.load, value => value === error); assert.equal(f.live.size, 0);
    assert.deepEqual(f.freed, [...f.allocations].reverse()); assert.equal(f.cell.value, null);
  }
});

test("native exceptions during each copied member release only completed members, root and temporary", () => {
  for (let failure = 6; failure <= 11; failure++) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction, error = {nativeCode: 18}; let count = 0;
    f.world.allocateNativePetConstruction = function(bytes) { if (++count === failure) throw error; return allocate.call(this, bytes); };
    assert.throws(f.load, value => value === error); assert.equal(f.live.size, 0);
    assert.deepEqual(f.freed, [...f.allocations].reverse()); assert.equal(f.cell.value, null);
  }
});

test("native parser throw destroys temporary; contract error keeps its reached prefix", () => {
  const error = {nativeCode: 19}, f = fixture(() => {throw error;});
  assert.throws(f.load, value => value === error); assert.equal(f.live.size, 0);
  const g = fixture(() => {throw new Error("missing service");});
  assert.throws(g.load, /missing service/); assert.equal(g.live.size, 5); assert.equal(g.freed.length, 0);
});

test("markings deeply copy all four nested vectors, including flag padding and color", () => {
  let temporary;
  const f = fixture((fur, _section, api, world) => {
    temporary = fur;
    world.freeNativePetConstruction(owner(fur.field80.field0));
    fur.field80.field0 = view(world.allocateNativePetConstruction(0x38), "markings");
    fur.field80.field4 = 1; fur.field80.field8 = 1;
    api.initializeMarkings(fur.field80.field0, 1);
    const row = fur.field80.field0[0]; row.field0 = 2; row.field34 = 37;
    for (const [name, width, values] of [["field4", 1, [0, 1]], ["field10", 1, [1]],
      ["field1c", 3, [1, 0, 0x12345678]], ["field28", 3, [1, 0, 0x76543210]]]) {
      api.resize(row[name], values.length / width, width); row[name].field0.set(values);
    }
    return true;
  });
  f.load(); const src = temporary.field80.field0, row = f.cell.value.field80.field0[0];
  assert.equal(src, 0); assert.equal(row.field0, 2); assert.equal(row.field34, 37);
  assert.deepEqual([...row.field4.field0], [0, 1]); assert.deepEqual([...row.field10.field0], [1]);
  assert.deepEqual([...row.field1c.field0], [1, 0, 0x12345678]); assert.deepEqual([...row.field28.field0], [1, 0, 0x76543210]);
  f.api.delete(f.cell.value, 1); assert.equal(f.live.size, 0);
});

test("destructor keeps counts/capacities, clears pointers after free, and honors deletion flag bit zero", () => {
  const f = fixture(); f.load(); const fur = f.cell.value, raw = owner(fur);
  fur.field94.field4 = 23; fur.field94.field8 = 32;
  assert.equal(f.api.delete(fur, 2), fur); assert.equal(f.live.size, 1); assert.ok(f.live.has(raw));
  assert.equal(fur.field94.field0, 0); assert.equal(fur.field94.field4, 23); assert.equal(fur.field94.field8, 32);
  f.api.delete(fur, 1); assert.equal(f.live.size, 0);
});

test("failed destructor free unwinds lower members but leaves failed pointer and root allocation", () => {
  const f = fixture(); f.load(); const fur = f.cell.value, failed = owner(fur.fielda0.field0), free = f.world.freeNativePetConstruction;
  const error = {nativeCode: 20};
  f.world.freeNativePetConstruction = function(allocation) { if (allocation === failed) throw error; return free.call(this, allocation); };
  assert.throws(() => f.api.delete(fur, 1), value => value === error);
  assert.equal(owner(fur.fielda0.field0), failed); assert.equal(fur.field94.field0, 0);
  assert.equal(f.live.size, 2); assert.ok(f.live.has(owner(fur)));
});

test("generic raw allocator composes lifecycle and finish without type-by-size assumptions", () => {
  const f = fixture(fur => {fur.field4[0] = 0; return true;}); f.load();
  createNativeLnzFurFinish(f.world).finish(f.cell.value);
  assert.deepEqual([...f.cell.value.field94.field0], [14, 14]); assert.equal(f.cell.value.fieldac, 1);
  f.api.delete(f.cell.value, 1); assert.equal(f.live.size, 0);
});

test("views preserve supplied allocation bytes and pointer identities without initializing padding", () => {
  const bytes = new Uint8Array(0xb0).fill(0x6d), fur = view(bytes, "fur");
  assert.equal(owner(fur), bytes); assert.equal(fur.field8c, 0x6d6d6d6d);
  fur.field94.field4 = 9; assert.equal(new DataView(bytes.buffer).getInt32(0x98, true), 9);
  const backing = Int32Array.of(9); fur.field94.field0 = backing; assert.equal(fur.field94.field0, backing);
  fur.fieldac = 7; assert.deepEqual([...bytes.subarray(0xac, 0xb0)], [7, 0x6d, 0x6d, 0x6d]);
  assert.equal(view(bytes, "fur"), fur);
});

test("marking initializer unwinds only the partial current row, preserving earlier native-owned rows", () => {
  const f = fixture(), raw = f.world.allocateNativePetConstruction(2 * 0x38), rows = view(raw, "markings");
  const allocate = f.world.allocateNativePetConstruction; const error = {nativeCode: 21}; let calls = 0;
  f.world.allocateNativePetConstruction = function(bytes) { if (++calls === 7) throw error; return allocate.call(this, bytes); };
  assert.throws(() => f.api.initializeMarkings(rows, 2), value => value === error);
  assert.equal(rows[0].field34, -1); assert.equal(rows[1].field34, 0);
  assert.equal(rows[1].field4.field0, 0); assert.equal(rows[1].field10.field0, 0);
  assert.equal(f.live.size, 5); assert.deepEqual(f.freed, f.allocations.slice(-2).reverse());
  f.api.destroyMarking(rows[0]); f.world.freeNativePetConstruction(raw); assert.equal(f.live.size, 0);
});

test("unfinished copied marking allocation is not speculatively freed by the outer loader unwind", () => {
  let copying = false, copiedMarkRaw, constructorCalls = 0;
  const f = fixture((fur, _section, api, world) => {
    world.freeNativePetConstruction(owner(fur.field80.field0));
    fur.field80.field0 = view(world.allocateNativePetConstruction(0x38), "markings");
    fur.field80.field4 = 1; fur.field80.field8 = 1;
    api.initializeMarkings(fur.field80.field0, 1); copying = true; return true;
  });
  const allocate = f.world.allocateNativePetConstruction, error = {nativeCode: 22};
  f.world.allocateNativePetConstruction = function(bytes) {
    if (copiedMarkRaw && bytes === 0 && ++constructorCalls === 2) throw error;
    const result = allocate.call(this, bytes);
    if (copying && bytes === 0x38) copiedMarkRaw = result;
    return result;
  };
  assert.throws(f.load, value => value === error); assert.equal(f.cell.value, null);
  assert.equal(f.live.size, 1); assert.ok(f.live.has(copiedMarkRaw));
  // The original copy helper has no cleanup for this unfinished member.
  f.world.freeNativePetConstruction(copiedMarkRaw);
});

test("copied root remains published when normal temporary cleanup raises a native exception", () => {
  let temporary;
  const f = fixture(fur => {temporary = fur; return true;});
  const free = f.world.freeNativePetConstruction, error = {nativeCode: 23}; let failed;
  f.world.freeNativePetConstruction = function(allocation) {
    if (!failed && temporary && allocation === owner(temporary.fielda0.field0)) { failed = allocation; throw error; }
    return free.call(this, allocation);
  };
  assert.throws(f.load, value => value === error);
  assert.ok(f.cell.value); assert.equal(f.live.size, 7);
  assert.equal(temporary.field94.field0, 0); assert.ok(f.live.has(failed));
  f.api.delete(f.cell.value, 1); f.world.freeNativePetConstruction(failed); assert.equal(f.live.size, 0);
});

test("copyMarking captures destination pointer before committing resized count", () => {
  const f = fixture(), destination = {}, source = {};
  f.api.constructMarking(destination); f.api.constructMarking(source);
  f.api.resize(destination.field4, 1, 1); f.api.resize(source.field4, 1, 1); source.field4.field0[0] = 42;
  const original = destination.field4.field0, alternate = Int32Array.of(99); let count = 1;
  Object.defineProperty(destination.field4, "field4", {get: () => count, set(value) {count = value; destination.field4.field0 = alternate;}});
  f.api.copyMarking(destination, source); assert.equal(original[0], 42); assert.equal(alternate[0], 99);
  destination.field4.field0 = original; f.api.destroyMarking(destination); f.api.destroyMarking(source); assert.equal(f.live.size, 0);
});

test("marking growth and shrink copy the post-resize triple count while direct assignment retains its captured count", () => {
  for (const mode of [false, true, "grow", "shrink"]) {
    const f = fixture(), source = {}, destination = {};
    f.api.constructMarking(source); f.api.constructMarking(destination);
    f.api.resize(source.field1c, 2, 3); source.field1c.field0.set([1, 2, 3, 4, 5, 6]); source.field1c.field4 = 1;
    f.api.resize(destination.field1c, 2, 3); destination.field1c.field0.fill(77); destination.field1c.field4 = 0;
    let count = 0;
    Object.defineProperty(destination.field1c, "field4", {get: () => count, set(value) { count = value === 1 ? 2 : value; }});
    f.api.copyMarking(destination, source, mode);
    assert.deepEqual([...destination.field1c.field0], mode === "grow" || mode === "shrink" ? [1,2,3,4,5,6] : [1,2,3,77,77,77]);
    f.api.destroyMarking(source); f.api.destroyMarking(destination); assert.equal(f.live.size, 0);
  }
});

test("actual parser, lifecycle, finish and scalar delete compose with one generic allocator", () => {
  const f = fixture(); f.world.getNativeLnzParserLocale = () => "C";
  f.world.getNativeLnzFurMarkingScratch = () => new Uint8Array([9, 0x12, 0x34, 0x56]);
  f.lnz.field8dc = [{field8: {field0: [], field4: 0, field8: 0}},
    {field8: {field0: [{field38: 35, field48: -1}], field4: 1, field8: 1}}];
  const section = {headers: {"[Fur Color Areas]": ["1 0 0"], "[Fur Markings]": ["0 1,1:0"]}};
  const parser = createNativeLnzFurParser(f.world, {
    select(target, name) {target.name = name; target.index = 0; return Object.hasOwn(target.headers, name);},
    nextLine(target) {const rows = target.headers[target.name]; return target.index < rows.length ? new TextEncoder().encode(`${rows[target.index++]}\0`) : null;},
  });
  const lifecycle = createNativeLnzFurLifecycle(f.world, {parse: parser.parse});
  lifecycle.load(f.cell, f.lnz, section); createNativeLnzFurFinish(f.world).finish(f.cell.value);
  const marking = f.cell.value.field80.field0[0];
  assert.deepEqual([...marking.field10.field0], [1]); assert.equal(marking.field34, 20);
  assert.deepEqual([...marking.field28.field0], [1, 0, 0x56341201]);
  lifecycle.delete(f.cell.value, 1); assert.equal(f.live.size, 0);
});
