import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzClothingAttachment } from "../../web/petz/native-lnz-clothing-attachment.js";
import { createNativeLnzClothingConstruction, nativeLnzClothingPointerView,
  NATIVE_CLOTHING_VTABLES } from "../../web/petz/native-lnz-clothing-construction.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE, NATIVE_TEXTURE_LINK_VTABLE } from "../../web/petz/native-texture-ownership.js";

function texture(value) {
  const t = createNativeTextureStorage(new Uint8Array(0x144)); t.field0 = NATIVE_TEXTURE_VTABLE;
  t.field120 = value; t.field124 = null;
  Object.assign(t.field128, { field0: NATIVE_TEXTURE_LINK_VTABLE, fieldc: null });
  t.field128.field4 = t.field128; t.field128.field8 = t.field128;
  return t;
}
function fixture(flatCount = 1, addedCount = 1) {
  const actor = {}, events = [], allocations = [], frees = [];
  const world = {
    allocateNativePetConstruction(size) {
      const value = size === 0x144 ? createNativeTextureStorage(new Uint8Array(size)) : new Uint8Array(size).fill(0xa5);
      allocations.push(value); return value;
    },
    freeNativePetConstruction(value) { frees.push(value); },
    clothesAddBallzChanged(a, node) { assert.equal(a, actor); events.push(["changed", node]); },
  };
  const construction = createNativeLnzClothingConstruction(world);
  const container = { field0: new Uint8Array(flatCount * 0x110), field4: flatCount, field8: flatCount,
    fieldc: new Uint8Array(addedCount * 0x128), field10: addedCount, field14: addedCount, field18: new Uint8Array(512).fill(7) };
  const rows = [];
  for (const [offset, kind, count] of [[0, "flat", flatCount], [12, "added", addedCount]]) {
    for (let i = 0; i < count; i++) {
      const row = construction.vectorEntry(container, offset, kind, i);
      row.field0 = NATIVE_CLOTHING_VTABLES[kind]; row.fieldc8 = null; row.fieldcc = -1;
      row.fieldd0 = new Uint8Array(4); row.fieldd4 = 1; row.fieldd8 = 1;
      nativeLnzClothingPointerView(row.fieldd0)[0] = texture(rows.length + 11);
      rows.push(row);
    }
  }
  const vector = { field0: new Uint8Array(0), field4: 0, field8: 0 };
  const node = { field184: { field8cc: vector } }; node.fieldc = node;
  const bodies = {};
  for (const kind of ["Flat", "Added"]) for (const operation of ["attach", "detach"]) {
    bodies[operation + kind] = row => events.push([operation + kind, row, row.fieldc8, row.fieldcc]);
  }
  return { actor, world, events, allocations, frees, container, rows, vector, node, bodies,
    api: createNativeLnzClothingAttachment(actor, world, bodies) };
}

test("attach clones texture ownership then publishes bindings in flat/added order", () => {
  const f = fixture(); f.api.attach(f.container, f.node, false);
  assert.equal(f.vector.field4, 2); assert.equal(f.vector.field8, 2);
  assert.ok(f.vector.field0 instanceof Uint8Array);
  const entries = nativeLnzClothingPointerView(f.vector.field0);
  assert.equal(entries[0].field120, 11); assert.equal(entries[1].field120, 12);
  assert.notEqual(entries[0], nativeLnzClothingPointerView(f.rows[0].fieldd0)[0]);
  assert.equal(f.rows[0].fieldcc, 0); assert.equal(f.rows[1].fieldcc, 1);
  assert.deepEqual(f.events.map(e => e[0]), ["attachFlat", "attachAdded", "changed"]);
  assert.ok(f.events.slice(0, 2).every(e => e[2] === f.node));
  assert.ok(f.frees.some(pointer => pointer instanceof Uint8Array && pointer.length === 4));
});

test("repeated attach skips bound records and reload low byte suppresses change notification", () => {
  const f = fixture(); f.api.attach(f.container, f.node, 1); const count = f.allocations.length;
  f.api.attach(f.container, f.node, 0);
  assert.equal(f.allocations.length, count); assert.deepEqual(f.events.map(e => e[0]), ["attachFlat", "attachAdded"]);
  const g = fixture(1, 0); g.api.attach(g.container, g.node, 256);
  assert.equal(g.events.at(-1)[0], "changed");
});

test("detach clears interior texture slots then truncates tail, dispatches before resetting bindings", () => {
  const f = fixture(); f.api.attach(f.container, f.node, 1); f.events.length = 0;
  const bound = f.api.detach(f.container);
  assert.equal(bound, f.node); assert.equal(f.vector.field4, 1);
  assert.equal(nativeLnzClothingPointerView(f.vector.field0)[0], null);
  assert.deepEqual(f.events.map(e => e[0]), ["detachFlat", "detachAdded", "changed"]);
  assert.ok(f.events.slice(0, 2).every(e => e[2] === f.node));
  for (const row of f.rows) { assert.equal(row.fieldc8, null); assert.equal(row.fieldcc, -1); }
  for (const name of ["field10c", "field110", "field120", "field124"]) assert.equal(f.rows[1][name], -1);
  assert.ok(f.container.field18.every(x => x === 0));
});

test("detach return captures first flat binding even when only a later record was bound", () => {
  const f = fixture(2, 0); f.rows[0].fieldd4 = 0; f.rows[1].fieldd4 = 0;
  f.rows[1].fieldc8 = f.node; f.rows[1].fieldcc = 0;
  assert.equal(f.api.detach(f.container), null);
  assert.deepEqual(f.events.at(-1), ["changed", null]);
});

test("empty detach clears mask without allocating or invoking change callback", () => {
  const f = fixture(0, 0); assert.equal(f.api.detach(f.container), null);
  assert.equal(f.events.length, 0); assert.equal(f.allocations.length, 0);
  assert.ok(f.container.field18.every(x => x === 0));
});

test("typed attach failure retains published texture, count and binding without rollback", () => {
  const f = fixture(1, 0), error = Object.assign(new Error("attach"), { nativeCode: 9 });
  f.bodies.attachFlat = () => { throw error; };
  assert.throws(() => f.api.attach(f.container, f.node, false), e => e === error);
  assert.equal(f.vector.field4, 1); assert.equal(f.rows[0].fieldc8, f.node); assert.equal(f.rows[0].fieldcc, 0);
  assert.equal(f.events.length, 0); assert.equal(f.frees.filter(v => v?.field0 === NATIVE_TEXTURE_VTABLE).length, 0);
});

test("failed allocation publishes grown capacity but retains old pointer/count and no binding", () => {
  const f = fixture(1, 0), error = new Error("allocation"), old = f.vector.field0;
  f.world.allocateNativePetConstruction = () => { throw error; };
  assert.throws(() => f.api.attach(f.container, f.node, false), e => e === error);
  assert.equal(f.vector.field8, 1); assert.equal(f.vector.field0, old); assert.equal(f.vector.field4, 0);
  assert.equal(f.rows[0].fieldc8, null); assert.equal(f.rows[0].fieldcc, 0);
});

test("detach failure retains cleared textures and live binding; masks clear only after notification", () => {
  const f = fixture(1, 0); f.api.attach(f.container, f.node, 1);
  const error = Object.assign(new Error("detach"), { nativeCode: 8 }); f.bodies.detachFlat = () => { throw error; };
  assert.throws(() => f.api.detach(f.container), e => e === error);
  assert.equal(f.vector.field4, 0); assert.equal(f.rows[0].fieldc8, f.node);
  assert.ok(f.container.field18.every(x => x === 7));
});

test("attach uses source cell captured before allocation but rereads its value afterwards", () => {
  const f = fixture(1, 0), source = nativeLnzClothingPointerView(f.rows[0].fieldd0), replacement = texture(55);
  const allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = size => { if (size === 4) source[0] = replacement; return allocate(size); };
  f.api.attach(f.container, f.node, 1);
  assert.equal(nativeLnzClothingPointerView(f.vector.field0)[0].field120, 55);
});

test("invalid source is dereferenced only after destination reserve and count publication", () => {
  const f = fixture(1, 0); f.rows[0].fieldd0 = null;
  assert.throws(() => f.api.attach(f.container, f.node, true), /allocated texture slot/);
  assert.equal(f.vector.field4, 1); assert.equal(f.vector.field8, 1);
  assert.equal(nativeLnzClothingPointerView(f.vector.field0)[0], null);
  assert.equal(f.rows[0].fieldc8, null); assert.equal(f.allocations.length, 1);
});

test("native flat and added append pointer reads straddle count publication differently", () => {
  for (const kind of ["flat", "added"]) {
    const f = fixture(kind === "flat" ? 1 : 0, kind === "added" ? 1 : 0);
    const before = new Uint8Array(4), after = new Uint8Array(4); let count = 0;
    f.vector.field0 = before; f.vector.field8 = 1;
    Object.defineProperty(f.vector, "field4", { get: () => count, set(value) { count = value; f.vector.field0 = after; } });
    f.api.attach(f.container, f.node, 1);
    const written = nativeLnzClothingPointerView(kind === "flat" ? after : before)[0];
    assert.equal(written.field120, 11);
    assert.equal(nativeLnzClothingPointerView(kind === "flat" ? before : after)[0], undefined);
  }
});

test("unknown virtual table requires explicit typed service only after native prefix", () => {
  const f = fixture(1, 0); f.rows[0].field0 = { address: 0x1234 };
  assert.throws(() => f.api.attach(f.container, f.node, 1), /attachNativeLnzClothingRecord/);
  assert.equal(f.rows[0].fieldc8, f.node); assert.equal(f.vector.field4, 1);
});

test("actual typed flat default mutates geometry and detach restores it through container ownership", () => {
  const f = fixture(1, 0), construction = createNativeLnzClothingConstruction(f.world), row = f.rows[0], lnz = f.node.field184;
  construction.initializeRecord(row, "flat");
  const part = construction.appendVector(row, 0xe0, "part");
  Object.assign(part, { field0: 6, field4: 20, field8: 21, fieldc: 22, field10: 23, field14: 24, field18: 5, field1c: -1, field20: -1 });
  Object.assign(lnz, { field8: 20, field10: 10, field18: 1, field15110: new Int32Array(512 * 14),
    fieldffd4: 0, fieldffd8: new Int32Array(15).fill(-1), field3218: f.container,
    field8dc: Array.from({ length: 512 }, () => ({ field0: -1, field4: 1, field8: { field0: null, field4: 0, field8: 0 } })),
    field37cc: 0, field37d0: 0, field37d4: new Int32Array(5120), field87d4: new Int32Array(5120) });
  for (const name of ["fieldd7d4", "fielddfd4", "fielde7d4", "field1ca70", "fieldefd4", "field1d270", "fieldf7d4"]) lnz[name] = new Int32Array(512).fill(100);
  const api = createNativeLnzClothingAttachment(f.actor, f.world);
  api.attach(f.container, f.node, true);
  assert.equal(lnz.fieldd7d4[6], 20); assert.equal(lnz.field1d270[6], 105); assert.equal(f.container.field18[6], 1);
  assert.equal(row.fieldc8, f.node);
  assert.equal(api.detach(f.container), f.node);
  assert.equal(lnz.fieldd7d4[6], 100); assert.equal(lnz.field1d270[6], 100); assert.equal(row.fieldc8, null);
  assert.ok(f.container.field18.every(x => x === 0));
});
