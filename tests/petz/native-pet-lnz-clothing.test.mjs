import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetLnzClothing } from "../../web/petz/native-pet-lnz-clothing.js";
import { createNativeLnzClothingConstruction, nativeLnzClothingAllocationView,
  nativeLnzClothingAllocationOwner } from "../../web/petz/native-lnz-clothing-construction.js";

function fixture() {
  const actor = {}, events = [], live = new Set();
  const world = {
    allocateNativePetConstruction(size) {
      const raw = new Uint8Array(size).fill(0xa5); live.add(raw); events.push(["allocate", size, raw]); return raw;
    },
    freeNativePetConstruction(raw) {
      assert.ok(live.delete(raw), "free exact owned allocation once"); events.push(["free", raw]);
    },
  };
  const clothing = createNativeLnzClothingConstruction(world);
  function empty() {
    const raw = world.allocateNativePetConstruction(0x218), value = nativeLnzClothingAllocationView(raw);
    for (const offset of [0, 12]) {
      value[`field${offset.toString(16)}`] = world.allocateNativePetConstruction(0);
      value[`field${(offset + 4).toString(16)}`] = 0; value[`field${(offset + 8).toString(16)}`] = 0;
    }
    value.field18.fill(9); return value;
  }
  const oldAdult = empty(), oldJuvenile = empty(), untouched = {};
  const aggregate = { field3218: untouched, field1e274: { field3218: oldAdult, field18: 1 },
    field3c4e8: { field3218: oldJuvenile }, field5a760: { backing: new Uint8Array(18 * 0xc4) } };
  events.length = 0;
  return { actor, world, events, live, clothing, empty, aggregate, oldAdult, oldJuvenile, untouched,
    api: createNativePetLnzClothing(actor, world) };
}

test("empty saved descriptors use real rebuilding and independently owned adult/juvenile containers", () => {
  const f = fixture(); assert.equal(f.api.rebuild(f.aggregate), 1);
  const adult = f.aggregate.field1e274.field3218, child = f.aggregate.field3c4e8.field3218;
  assert.notEqual(adult, child); assert.equal(f.aggregate.field3218, f.untouched);
  assert.ok(adult.field18.every(x => x === 0)); assert.ok(child.field18.every(x => x === 0));
  assert.deepEqual([adult.field4, adult.field8, adult.field10, adult.field14], [0, 0, 0, 0]);
  assert.ok(f.events.filter(e => e[0] === "allocate" && e[1] === 0).length === 4);
  assert.ok(!f.live.has(nativeLnzClothingAllocationOwner(f.oldAdult)));
  assert.ok(!f.live.has(nativeLnzClothingAllocationOwner(f.oldJuvenile)));
  assert.equal(f.live.size, 6);
  f.clothing.destroy(adult, 1); f.clothing.destroy(child, 1); assert.equal(f.live.size, 0);
});

test("descriptor result is retained while actual copied rows have independent backing and reset bindings", () => {
  const f = fixture(); let populated;
  f.world.rebuildPetLnzClothingDescriptors = (actor, container, descriptors, species) => {
    assert.equal(actor, f.actor); assert.equal(container, f.aggregate.field1e274.field3218);
    assert.equal(descriptors, f.aggregate.field5a760); assert.equal(species, 1);
    const row = f.clothing.appendVector(container, 0, "flat");
    row.field4 = 23; row.fieldc8 = {}; row.fieldcc = 19;
    const part = f.clothing.appendVector(row, 0xe0, "part"); part.field0 = 7; part.field18 = 31;
    const paint = f.clothing.appendVector(part, 0x24, "paint"); paint.field18 = 77;
    container.field18[7] = 1; populated = row; return 0;
  };
  assert.equal(f.api.rebuild(f.aggregate), 0);
  const child = f.aggregate.field3c4e8.field3218, row = f.clothing.vectorEntry(child, 0, "flat", 0);
  assert.equal(row.field4, 23); assert.equal(row.fieldc8, null); assert.equal(row.fieldcc, -1);
  assert.notEqual(row.backing.buffer, populated.backing.buffer);
  const part = f.clothing.vectorEntry(row, 0xe0, "part", 0), originalPart = f.clothing.vectorEntry(populated, 0xe0, "part", 0);
  assert.equal(part.field18, 31); assert.notEqual(part.field24, originalPart.field24);
  f.clothing.vectorEntry(part, 0x24, "paint", 0).field18 = 22;
  assert.equal(f.clothing.vectorEntry(originalPart, 0x24, "paint", 0).field18, 77);
  assert.ok(child.field18.every(x => x === 0)); assert.equal(f.aggregate.field1e274.field3218.field18[7], 1);
});

test("adult destruction completes before juvenile lookup and failed frees leave original owner pointer", () => {
  const f = fixture(), replacement = f.empty(), free = f.world.freeNativePetConstruction;
  f.world.freeNativePetConstruction = raw => {
    free(raw);
    if (raw === nativeLnzClothingAllocationOwner(f.oldAdult)) f.aggregate.field3c4e8.field3218 = replacement;
  };
  f.api.rebuild(f.aggregate);
  assert.ok(!f.live.has(nativeLnzClothingAllocationOwner(replacement)));
  assert.ok(f.live.has(nativeLnzClothingAllocationOwner(f.oldJuvenile)));
  const g = fixture(), error = Object.assign(new Error("root free"), { nativeCode: 8 });
  g.world.freeNativePetConstruction = raw => { if (raw === nativeLnzClothingAllocationOwner(g.oldAdult)) throw error; };
  assert.throws(() => g.api.rebuild(g.aggregate), e => e === error);
  assert.equal(g.aggregate.field1e274.field3218, g.oldAdult);
  assert.equal(g.aggregate.field3c4e8.field3218, g.oldJuvenile);
});

test("empty constructor native failure frees only completed member vectors and root", () => {
  for (const failureAt of [2, 3]) for (const native of [true, false]) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction, error = new Error("malloc0");
    if (native) error.nativeCode = 7;
    let calls = 0;
    f.world.allocateNativePetConstruction = size => { if (++calls === failureAt) throw error; return allocate(size); };
    assert.throws(() => f.api.rebuild(f.aggregate), e => e === error);
    assert.equal(f.aggregate.field1e274.field3218, null); assert.equal(f.aggregate.field3c4e8.field3218, null);
    assert.equal(f.live.size, native ? 0 : failureAt - 1);
  }
});

test("descriptor exception retains published adult and never allocates juvenile", () => {
  const f = fixture(), error = Object.assign(new Error("descriptor"), { nativeCode: 9 });
  f.world.rebuildPetLnzClothingDescriptors = () => { throw error; };
  assert.throws(() => f.api.rebuild(f.aggregate), e => e === error);
  assert.equal(f.live.size, 3); assert.equal(f.aggregate.field3c4e8.field3218, null);
  assert.ok(f.aggregate.field1e274.field3218.field0 instanceof Uint8Array);
});

test("descriptor pointer is captured before adult publication and species is read afterwards", () => {
  const f = fixture(), original = f.aggregate.field5a760, replacement = { backing: new Uint8Array(18 * 0xc4) };
  let current = f.oldAdult;
  Object.defineProperty(f.aggregate.field1e274, "field3218", { get: () => current, set(value) {
    current = value;
    if (value !== null) { f.aggregate.field5a760 = replacement; f.aggregate.field1e274.field18 = 0; }
  } });
  f.world.rebuildPetLnzClothingDescriptors = (actor, container, descriptors, species) => {
    assert.equal(descriptors, original); assert.equal(species, 0); return 1;
  };
  assert.equal(f.api.rebuild(f.aggregate), 1);
});

test("juvenile allocation occurs before its source pointer is reread", () => {
  const f = fixture(), replacement = f.empty(), allocate = f.world.allocateNativePetConstruction;
  const row = f.clothing.appendVector(replacement, 0, "flat"); row.field4 = 91;
  let rootAllocations = 0;
  f.world.allocateNativePetConstruction = size => {
    const raw = allocate(size);
    if (size === 0x218 && ++rootAllocations === 2) f.aggregate.field1e274.field3218 = replacement;
    return raw;
  };
  f.api.rebuild(f.aggregate);
  assert.equal(f.clothing.vectorEntry(f.aggregate.field3c4e8.field3218, 0, "flat", 0).field4, 91);
});

test("null juvenile allocation publishes null while returning descriptor failure", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction; let roots = 0;
  f.world.allocateNativePetConstruction = size => size === 0x218 && ++roots === 2 ? null : allocate(size);
  f.world.rebuildPetLnzClothingDescriptors = () => 0;
  assert.equal(f.api.rebuild(f.aggregate), 0); assert.equal(f.aggregate.field3c4e8.field3218, null);
  assert.equal(f.live.size, 3);
});

test("null adult allocation is published and reaches real descriptor failure, not success", () => {
  const f = fixture(); f.world.allocateNativePetConstruction = () => null;
  assert.throws(() => f.api.rebuild(f.aggregate), TypeError);
  assert.equal(f.aggregate.field1e274.field3218, null); assert.equal(f.aggregate.field3c4e8.field3218, null);
});

test("failed juvenile copy frees completed flat vector and unpublished root only on native exceptions", () => {
  for (const native of [true, false]) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction, error = new Error("juvenile added vector");
    if (native) error.nativeCode = 7;
    let calls = 0;
    f.world.allocateNativePetConstruction = size => { if (++calls === 6) throw error; return allocate(size); };
    assert.throws(() => f.api.rebuild(f.aggregate), e => e === error);
    assert.equal(f.aggregate.field3c4e8.field3218, null);
    assert.equal(f.live.size, native ? 3 : 5);
  }
});
