import test from "node:test";
import assert from "node:assert/strict";
import { createNativeLnzConstruction, NATIVE_LNZ_VTABLES } from "../../web/petz/native-lnz-construction.js";
import { constructNativePetzInfo } from "../../web/petz/native-petz-info-construction.js";
import { createNativeCartesianPoseState } from "../../web/petz/native-cartesian-pose-cache.js";
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeLnzStorage } from '../../web/petz/native-lnz-storage.js';
import { createNativeResourceLibrary, createBorrowedNativeResourceLibrary } from '../../web/petz/native-resource-library.js';

function fixture(overrides = {}) {
  let token = 0xf0000000;
  const events = [], allocations = [];
  const world = {
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world);
      events.push(["allocate", bytes]);
      const allocation = bytes === 0x1c ? { pointerToken: ++token } :
        bytes === 0x18c ? Array(9) : bytes === 0 ? [] : {};
      allocations.push([bytes, allocation]);
      return allocation;
    },
    freeNativePetConstruction(allocation) {
      assert.equal(this, world);
      events.push(["free", allocation]);
    },
    ...overrides,
  };
  return { world, events, allocations, api: createNativeLnzConstruction(world) };
}
function constructed(f = fixture()) {
  const lnz = {};
  f.api.construct(lnz, null);
  return { ...f, lnz };
}

test('known shared native resource library clones through its real virtual8 without a source callback',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices};
 const libraries=createNativeResourceLibrary(world),module={},source=createBorrowedNativeResourceLibrary([module]);
 const lnz=createNativeLnzStorage(heap,world.allocateNativePetConstruction(0x1e274));
 createNativeLnzConstruction(world).construct(lnz,source);
 assert.notEqual(lnz.field8b8,source);assert.equal(libraries.handles(lnz.field8b8)[0],module);
 assert.equal(source.field8,0); assert.equal(lnz.field8b8.field14,2); libraries.deleteLibrary(lnz.field8b8,1); assert.equal(source.field8,0); assert.deepEqual(libraries.handles(source),[module,null]);
});

test("46d9c0 null source constructs only actual members, with exact allocation order", () => {
  const f = fixture();
  const untouched = {}, lnz = { field1e274: untouched, field3c4e8: untouched,
    field5a760: untouched, field35b0: 999, field118fc: 17, field8d8: 123,
    field1e270: 432, field89f: 0x77, field118d4: 19 };
  assert.equal(f.api.construct(lnz, null), lnz);
  assert.deepEqual(f.events.map(e => e[1]), [...Array(513).fill(0), 0x1c, 0, 0x1a4, 0x80, 0xa0, 0]);
  assert.equal(lnz.field0, NATIVE_LNZ_VTABLES.root);
  assert.equal(lnz.field8b8, null);
  assert.equal(lnz.field3218, null);
  assert.equal(lnz.field35b0, 999);
  assert.equal(lnz.field118fc, 17);
  assert.equal(lnz.field8d8, 123);
  assert.equal(lnz.field1e270, 432);
  assert.equal(lnz.field89f, 0x77);
  assert.equal(lnz.field118d4, 19);
  for (const name of ["field1e274", "field3c4e8", "field5a760"]) assert.equal(lnz[name], untouched);
  assert.equal(lnz.field8, -1);
  assert.equal(lnz.field874, -1);
  assert.equal(lnz.field898, -1);
  assert.equal(lnz.field14, 1);
  assert.ok(lnz.field74 instanceof Int32Array);
  assert.deepEqual([...lnz.field74], Array(512).fill(0));
  assert.equal(lnz.field8bc.field4, lnz.field8bc);
  assert.equal(lnz.field8bc.field8, lnz.field8bc);
  assert.equal(lnz.field8bc.field0, NATIVE_LNZ_VTABLES.reference);
  const target = { field150: 23 };
  lnz.field8c8 = target;
  assert.equal(lnz.field8bc.fieldc, target);
  lnz.field8bc.fieldc = null;
  assert.equal(lnz.field8c8, null);
  assert.equal(lnz.field8cc.field0, f.allocations[0][1]);
  for (let i = 0; i < 512; i++) {
    assert.equal(lnz.field8dc[i].field0, -1);
    assert.equal(lnz.field8dc[i].field4, 1);
    assert.equal(lnz.field8dc[i].field8.field0, f.allocations[i + 1][1]);
  }
  assert.equal(lnz.field8b0, f.allocations[515][1]);
  assert.equal(lnz.field8b0.field170.field8, 4);
  assert.equal(lnz.field8b0.field17c.field8, 8);
  assert.equal(lnz.field8b0.field17c.field14, -1);
  assert.equal(lnz.field8b0.field198.field8, 0);
});

test("constructor reuses supplied live buffers, records, and BallState", () => {
  const f = fixture();
  const words = new Uint32Array(77).fill(0xcdcdcdcd);
  const state = createNativeCartesianPoseState(words);
  const first = { field4: new Uint8Array([9, 7, 8, 9]), spare: {} };
  const rows = Array(512); rows[0] = first;
  const areas = new Int32Array(514).fill(88), reference = {};
  const lnz = { field74: areas, field8dc: rows, field30dc: state, field8bc: reference };
  f.api.construct(lnz, null);
  assert.equal(lnz.field74, areas);
  assert.deepEqual([...areas.slice(512)], [88, 88]);
  assert.equal(lnz.field8dc, rows);
  assert.equal(rows[0], first);
  assert.deepEqual([...first.field4], [1, 7, 8, 9]);
  assert.equal(lnz.field8bc, reference);
  assert.equal(lnz.field30dc, state);
  assert.equal(state.words, words);
  assert.equal(state.fielde4, 0xf0000001);
  assert.equal(state.fielda0, -2);
  for (let i = 0; i < 77; i++) if (![0x39, 0x28].includes(i)) assert.equal(words[i], 0);
});

test("46e930 resets signed defaults and exact typed ranges, preserving all untouched storage", () => {
  const f = constructed(), { lnz } = f;
  const storage = [
    [0x35cc, Uint8Array, 512, 0], [0x37d4, Int32Array, 5120, 0],
    [0x87d4, Int32Array, 5120, 0], [0x10014, Int32Array, 48, 0],
    [0x100d4, Int32Array, 1536, 0], [0x11904, Int32Array, 512, 0],
    [0x12104, Int32Array, 512, 0], [0x1ca70, Int32Array, 512, 1],
    [0x1d270, Int32Array, 512, 0], [0x1da70, Int32Array, 512, 0],
    [0xd7d4, Int32Array, 512, 248], [0xdfd4, Int32Array, 512, 248],
    [0xe7d4, Int32Array, 512, 244], [0xefd4, Int32Array, 512, 2],
    [0xf7d4, Int32Array, 512, -1],
  ].map(([offset, Type, count, value]) => {
    const buffer = new Type(count + 1).fill(73);
    lnz[`field${offset.toString(16)}`] = buffer;
    return [offset, buffer, count, value];
  });
  const string = new Uint8Array(260).fill(0xcc);
  lnz.field3240 = string;
  const untouched = {};
  for (const name of ["field1e274", "field3c4e8", "field5a760", "field1e270",
    "field118d4", "field12908", "field15110", "field1b270", "field321c"]) lnz[name] = untouched;
  const resource = lnz.field8b0, rows = lnz.field8dc;
  const countBefore = f.events.length;
  assert.equal(f.api.reset(lnz), lnz);
  assert.equal(f.events.length, countBefore);
  for (const [offset, buffer, count, value] of storage) {
    assert.equal(lnz[`field${offset.toString(16)}`], buffer);
    assert.deepEqual([...buffer.slice(0, count)], Array(count).fill(value));
    assert.equal(buffer[count], 73);
  }
  assert.equal(lnz.field3240, string);
  assert.equal(string[0], 0);
  assert.ok(string.slice(1).every(v => v === 0xcc));
  assert.equal(lnz.field8b0, resource);
  assert.equal(lnz.field8dc, rows);
  assert.deepEqual([lnz.field35b0, lnz.field35b4, lnz.field35b8, lnz.field35bc], [-80, 80, -75, 75]);
  assert.deepEqual([lnz.field35c0, lnz.field35c4, lnz.field35c8], [244, 244, -1]);
  assert.equal(lnz.field118fc, 100);
  assert.equal(lnz.field11900, 130);
  assert.equal(lnz.field118f4, 100);
  assert.equal(lnz.field118e0, 100);
  assert.equal(lnz.field118ec, 100);
  assert.equal(lnz.field323c, 1);
  assert.equal(lnz.field3220, 1);
  assert.equal(lnz.field322c, -1);
  assert.equal(lnz.fieldffd4, 15);
  assert.deepEqual([...lnz.fieldffd8], Array.from({ length: 15 }, (_, i) => i));
  for (const name of ["field1e274", "field3c4e8", "field5a760", "field1e270",
    "field118d4", "field12908", "field15110", "field1b270", "field321c"]) assert.equal(lnz[name], untouched);
});

test("reset clears rows backwards, retaining vector allocation/capacity", () => {
  const { api, lnz } = constructed();
  const order = [];
  for (let index = 0; index < 512; index++) {
    const row = lnz.field8dc[index];
    row.field8.field8 = 99;
    Object.defineProperty(row.field8, "field4", {
      configurable: true, get: () => 0, set: v => { assert.equal(v, 0); order.push(index); },
    });
  }
  const allocation = lnz.field8dc[0].field8.field0;
  api.reset(lnz);
  assert.deepEqual(order, Array.from({ length: 512 }, (_, i) => 511 - i));
  assert.equal(lnz.field8dc[0].field8.field0, allocation);
  assert.equal(lnz.field8dc[0].field8.field8, 99);
});

test("reset destroys live entries, retained records and resources in native order", () => {
  const f = constructed(), { lnz, world, events } = f;
  const a = {}, b = {}, retainedEntry = {}, clothing = {}, raw = {}, auxiliary = {};
  lnz.field8cc.field0 = [a, null, b];
  lnz.field8cc.field4 = 3;
  lnz.field8cc.field8 = 8;
  const retained = f.allocations.find(([size]) => size === 0x1c)[1];
  retained.field0 = [retainedEntry]; retained.field4 = 1; retained.field8 = 4;
  const head = { field4: retained.fieldc, field8: retained.fieldc };
  retained.fieldc.field4 = head; retained.fieldc.field8 = head; retained.fieldc.fieldc = {};
  lnz.field3218 = clothing; lnz.field3210 = raw; lnz.field3214 = auxiliary;
  for (const [name, tag] of [["destroyNativeLnzOwnedEntry", "entry"],
    ["destroyRetainedReference", "retained"], ["destroyNativeLnzClothing", "clothing"],
    ["destroyNativeLnzAuxiliary", "auxiliary"]]) {
    world[name] = function (record, flag) { assert.equal(this, world); events.push([tag, record, flag]); };
  }
  const start = events.length;
  f.api.reset(lnz);
  assert.deepEqual(events.slice(start), [["entry", a, 1], ["entry", b, 1],
    ["retained", retainedEntry, 0], ["clothing", clothing, 1], ["free", raw], ["auxiliary", auxiliary, 1]]);
  assert.deepEqual(lnz.field8cc.field0, [null, null, null]);
  assert.equal(lnz.field8cc.field4, 0);
  assert.equal(lnz.field8cc.field8, 8);
  assert.equal(head.field4, head);
  assert.equal(head.field8, head);
  assert.equal(retained.fieldc.fieldc, null);
  assert.equal(retained.field8, 4);
});

test("live reference remains linked and supplies actual base ball count on reset", () => {
  const { api, lnz } = constructed();
  const resource = { field150: 69 }, next = {}, previous = {};
  Object.assign(lnz.field8bc, { fieldc: resource, field4: next, field8: previous });
  api.reset(lnz);
  assert.equal(lnz.field8, 69);
  assert.equal(lnz.field8c8, resource);
  assert.equal(lnz.field8bc.field4, next);
  assert.equal(lnz.field8bc.field8, previous);
  assert.equal(lnz.fieldffd4, 15);
});

test("nullable 0x1a4 skips only resource construction, whereas null 0x1c faults after clear", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 0x1a4) { f.events.push(["allocate", bytes]); return null; }
    return allocate.call(this, bytes);
  };
  const lnz = {};
  f.api.construct(lnz, null);
  assert.equal(lnz.field8b0, null);
  assert.deepEqual(f.events.slice(-3), [["allocate", 0x1c], ["allocate", 0], ["allocate", 0x1a4]]);
  f.api.reset(lnz);
  const g = fixture(), allocate2 = g.world.allocateNativePetConstruction;
  g.world.allocateNativePetConstruction = function (bytes) {
    return bytes === 0x1c ? null : allocate2.call(this, bytes);
  };
  const state = createNativeCartesianPoseState(new Uint32Array(77).fill(99));
  const broken = { field30dc: state };
  assert.throws(() => g.api.construct(broken, null), /nonnull retained receiver/);
  assert.ok(state.words.every(v => v === 0));
  assert.equal(broken.field0, NATIVE_LNZ_VTABLES.base);
  assert.equal(Object.hasOwn(broken, "field3218"), false);
});

test("source virtual +8 is a required late boundary, never guessed or silently ignored", () => {
  const { api, world, events } = fixture(), lnz = {}, source = {};
  assert.throws(() => api.construct(lnz, source), /invokeNativeLnzSourceVirtual8/);
  assert.equal(lnz.field3218, null);
  assert.equal(Object.hasOwn(lnz, "field8b8"), false);
  const result = {};
  world.invokeNativeLnzSourceVirtual8 = function (value) {
    assert.equal(this, world); assert.equal(value, source);
    assert.equal(lnz.field0, NATIVE_LNZ_VTABLES.root);
    events.push(["source"]); return result;
  };
  api.construct(lnz, source);
  assert.equal(lnz.field8b8, result);
  assert.deepEqual(events.at(-1), ["source"]);
});

test("missing backing and asynchronous nested consumers fail with completed prefix preserved", () => {
  const f = constructed(), { lnz } = f, clothing = {};
  lnz.field3218 = clothing;
  lnz.field35b0 = 777;
  lnz.field8 = 88;
  assert.throws(() => f.api.reset(lnz), /actual allocation byte backing/);
  assert.equal(lnz.field8, -1);
  assert.equal(lnz.field3218, clothing);
  assert.equal(lnz.field35b0, 777);
  f.world.destroyNativeLnzClothing = () => Promise.resolve();
  assert.throws(() => f.api.reset(lnz), /synchronous destroyNativeLnzClothing/);
  assert.equal(lnz.field3218, clothing);
  const g = fixture({ allocateNativePetConstruction: () => Promise.resolve([]) });
  const partial = {};
  assert.throws(() => g.api.construct(partial, null), /synchronous allocateNativePetConstruction/);
  assert.equal(partial.field8cc.field0, null);
  assert.equal(partial.field8, -1);
});

test("retained pointer identities are supplied by allocator, never fabricated", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    return bytes === 0x1c ? {} : allocate.call(this, bytes);
  };
  assert.throws(() => f.api.construct({}, null), /host uint32 retained pointerToken/);
});

test("allocator-populated resource vectors invoke real nested consumers in native order", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const entries = [{}, {}, {}], subentries = [{}, {}], calls = [];
  let resource;
  f.world.allocateNativePetConstruction = function (bytes) {
    const allocation = allocate.call(this, bytes);
    if (bytes === 0x1a4) resource = allocation;
    if (resource?.field198 && bytes === 0) {
      resource.field170.field0 = entries; resource.field170.field4 = 3;
      resource.field17c.field0 = subentries; resource.field17c.field4 = 2;
    }
    return allocation;
  };
  f.world.resetNativeLnzResourceEntry = entry => calls.push(["reset", entry]);
  f.world.destroyNativeLnzResourceEntry = (entry, flag) => calls.push(["destroy", entry, flag]);
  f.world.clearNativeLnzResourceListEntry = entry => calls.push(["clear", entry]);
  f.api.construct({}, null);
  assert.deepEqual(calls, [
    ["reset", entries[2]], ["reset", entries[1]], ["reset", entries[0]],
    ...entries.map(entry => ["destroy", entry, 0]),
    ...subentries.map(entry => ["clear", entry]),
  ]);
  assert.equal(resource.field170.field4, 0);
  assert.equal(resource.field17c.field4, 0);
});

test("constructor reference cleanup decrements only linked resources and requires real deletion", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction, lnz = {};
  const resource = { field174: 1 }, head = {};
  f.world.allocateNativePetConstruction = function (bytes) {
    const allocation = allocate.call(this, bytes);
    if (bytes === 0x1a4) {
      const link = lnz.field8bc;
      Object.assign(head, { field4: link, field8: link });
      Object.assign(link, { field4: head, field8: head, fieldc: resource });
    }
    return allocation;
  };
  assert.throws(() => f.api.construct(lnz, null), /destroyNativeLnzReferenceResource/);
  assert.equal(resource.field174, 0);
  assert.equal(head.field4, head);
  assert.equal(head.field8, head);
  assert.equal(lnz.field8c8, null);
  assert.equal(Object.hasOwn(lnz, "field8b8"), false);
});

test("wrong signed array backing fails at its native write boundary", () => {
  const { lnz, api } = constructed();
  lnz.field11904 = new Uint32Array(512).fill(123);
  lnz.field12104 = new Int32Array(512).fill(456);
  assert.throws(() => api.reset(lnz), /field11904 live Int32Array/);
  assert.equal(lnz.field118fc, 100);
  assert.ok(lnz.field11904.every(v => v === 123));
  assert.ok(lnz.field12104.every(v => v === 456));
});

test("PetzInfo's three LnZ constructors and resets share canonical live aliases", () => {
  const f = fixture();
  f.world.constructNativePetzInfoLnz = f.api.construct;
  f.world.resetNativePetzInfoLnz = f.api.reset;
  const info = {};
  assert.equal(constructNativePetzInfo(info, f.world), info);
  const aggregate = info.field1414;
  const records = [aggregate, aggregate.field1e274, aggregate.field3c4e8];
  assert.equal(new Set(records.map(r => r.field30dc.fielde4)).size, 3);
  for (const lnz of records) {
    assert.equal(lnz.field118fc, 100);
    assert.equal(lnz.field8b8, null);
    assert.equal(lnz.field35b0, -80);
  }
  assert.equal(info.field49c4, -80);
  assert.equal(info.field49c8, 80);
  assert.equal(info.field49cc, -75);
  assert.equal(info.field49d0, 75);
  info.field49c4 = -11;
  assert.equal(aggregate.field35b0, -11);
  assert.equal(info.field12d10, 100);
  aggregate.field118fc = 90;
  assert.equal(info.field12d10, 90);
  assert.equal(info.field462c, null);
  const allocationCount = f.events.filter(e => e[0] === "allocate").length;
  assert.equal(allocationCount, 1 + 3 * 519 + 2 + 4);
});
