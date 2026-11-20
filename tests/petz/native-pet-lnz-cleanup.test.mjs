import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeLnzDestruction} from '../../web/petz/native-lnz-destruction.js';
import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetLnzCleanup } from "../../web/petz/native-pet-lnz-cleanup.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";
import { createNativeResourceLibrary } from "../../web/petz/native-resource-library.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

function member(id) {
  const reference = { fieldc: null };
  reference.field4 = reference; reference.field8 = reference;
  return { id, field8b8: null, field8bc: reference, field8b0: {
    field170: { field0: [], field4: 0, field8: 4 },
    field17c: { field0: [], field4: 0, field8: 8, fieldc: 1, field10: {}, field14: 6 },
  } };
}
function aggregate(id) {
  return Object.assign(member(id), { field1e274: member(`${id}-adult`),
    field3c4e8: member(`${id}-young`), field5a75c: 99,
    field5a760: { fielddc8: null, fielddcc: { field0: [{}], field4: 1, field8: 2 } } });
}
function fixture() {
  const root = aggregate("root"), events = [];
  const info = { field5bb90: 0, field5bba0: null, field5bba4: null, field5bba8: null, field5bbac: null };
  const actor = { execution: { field4b64: info } };
  const world = {
    resetNativePetzInfoLnz(lnz) { assert.equal(this, world); events.push(["reset", lnz.id]); },
    freeNativePetConstruction(value) { assert.equal(this, world); events.push(["free", value]); },
  };
  return { root, actor, info, world, events, api: createNativePetLnzCleanup(actor, world) };
}

test("cleanup releases captured descriptor library then root/adult/juvenile and retains vectors", () => {
  const f = fixture(), descriptors = f.root.field5a760, vector = descriptors.fielddcc;
  descriptors.fielddc8 = { id: "descriptor" };
  for (const lnz of [f.root, f.root.field1e274, f.root.field3c4e8]) lnz.field8b8 = { id: lnz.id };
  f.world.deleteRawMemoryLibrary = function(library, flags) {
    assert.equal(this, f.world); assert.equal(flags, 1); f.events.push(["delete", library.id]);
    if (library.id === "descriptor") f.root.field5a760 = { replacement: true };
  };
  assert.equal(f.api.clear(f.root), undefined);
  assert.deepEqual(f.events, [["delete", "descriptor"], ["delete", "root"], ["reset", "root"],
    ["delete", "root-adult"], ["reset", "root-adult"], ["delete", "root-young"], ["reset", "root-young"]]);
  assert.equal(descriptors.fielddc8, null);
  assert.equal(descriptors.fielddcc, vector);
  assert.deepEqual(vector, { field0: [{}], field4: 1, field8: 2 });
  assert.equal(f.root.field5a75c, 99);
});

test("reference release follows reset, decrements linked references and deletes before section clear", () => {
  const f = fixture(), link = f.root.field8bc, next = {}, previous = {};
  const resource = { field174: 1 };
  f.world.resetNativePetzInfoLnz = lnz => {
    f.events.push(["reset", lnz.id]);
    if (lnz === f.root) { link.fieldc = resource; link.field4 = next; link.field8 = previous; }
  };
  f.world.destroyNativeLnzReferenceResource = function(value, flags) {
    assert.equal(this, f.world); assert.equal(value, resource); assert.equal(flags, 1);
    assert.equal(resource.field174, 0); assert.equal(link.fieldc, null);
    assert.equal(link.field4, link); assert.equal(link.field8, link);
    assert.equal(next.field8, previous); assert.equal(previous.field4, next);
    f.events.push(["release"]);
    f.root.field8b0 = { field170: { field4: 0 }, field17c: { field4: 0 } };
  };
  f.api.clear(f.root);
  assert.deepEqual(f.events, [["reset", "root"], ["release"], ["reset", "root-adult"], ["reset", "root-young"]]);
  assert.equal(f.root.field8b0.field17c.field14, -1);
});

for (const [initial, linked, expected, deleted] of [[2, true, 1, false], [0, false, 0, true],
  [3, false, 3, false], [-2147483648, true, 2147483647, false]]) {
  test(`reference count ${initial}, linked=${linked} retains native signed/decrement behavior`, () => {
    const f = fixture(), reference = f.root.field8bc, resource = { field174: initial };
    reference.fieldc = resource;
    if (linked) { reference.field4 = {}; reference.field8 = {}; }
    let calls = 0;
    f.world.destroyNativeLnzReferenceResource = value => { assert.equal(value, resource); calls++; };
    f.api.clear(f.root);
    assert.equal(resource.field174, expected); assert.equal(reference.fieldc, null);
    assert.equal(calls, Number(deleted));
  });
}

test("section resets resources backwards with fresh backing, destroys forwards, then frees header lines", () => {
  const f = fixture(), section = f.root.field8b0, a = { id: "a" }, b = { id: "b" }, c = { id: "c" };
  const replacement = [c, b], finalBacking = [a, c];
  section.field170 = { field0: [a, b], field4: 2, field8: 9 };
  const lines = {}, header = { field4: lines, field8: 8 }, headerBacking = [header];
  section.field17c = { field0: headerBacking, field4: 1, field8: 7, fieldc: 1, field10: {}, field14: 8 };
  f.world.resetNativeLnzResourceEntry = value => {
    f.events.push(["unlock", value.id]);
    section.field170.field0 = value === b ? replacement : finalBacking;
  };
  f.world.destroyNativeLnzResourceEntry = (value, flags) => {
    assert.equal(flags, 0); f.events.push(["destroy", value.id]);
    section.field170.field0 = []; section.field170.field4 = 0;
  };
  f.world.freeNativePetConstruction = value => {
    assert.equal(value, lines);
    assert.equal(section.field17c.fieldc, 0); assert.equal(section.field17c.field10, null);
    assert.equal(section.field17c.field14, -1); assert.equal(section.field17c.field4, 1);
    f.events.push(["free"]);
  };
  f.api.clear(f.root);
  assert.deepEqual(f.events, [["reset", "root"], ["unlock", "b"], ["unlock", "c"],
    ["destroy", "a"], ["destroy", "c"], ["free"], ["reset", "root-adult"], ["reset", "root-young"]]);
  assert.equal(header.field4, null); assert.equal(header.field8, 8);
  assert.equal(section.field17c.field0, headerBacking); assert.equal(section.field17c.field8, 7);
  assert.equal(section.field17c.field4, 0); assert.equal(section.field170.field8, 9);
});

test("auxiliary gate and actor info are read after members and between auxiliary calls", () => {
  const f = fixture(), first = aggregate("first"), second = aggregate("second");
  f.world.resetNativePetzInfoLnz = lnz => {
    f.events.push(lnz.id);
    if (lnz === f.root.field3c4e8) f.actor.execution.field4b64 = { field5bb90: 1, field5bba0: first };
    if (lnz === first.field3c4e8) f.actor.execution.field4b64 = {
      field5bb90: 0, field5bba4: second, field5bba8: null, field5bbac: null,
    };
  };
  f.api.clear(f.root);
  assert.deepEqual(f.events, ["root", "root-adult", "root-young", "first", "first-adult", "first-young",
    "second", "second-adult", "second-young"]);
});

test("null actor skips auxiliary reads and null descriptors fault before member cleanup", () => {
  const f = fixture();
  createNativePetLnzCleanup(null, f.world).clear(f.root);
  assert.equal(f.events.length, 3);
  f.root.field5a760 = null; f.events.length = 0;
  assert.throws(() => f.api.clear(f.root), /live record/);
  assert.deepEqual(f.events, []);
});

test("deletion and reset failures retain completed ownership changes without rollback", () => {
  const f = fixture(), prepared = {}, owned = {};
  f.root.field5a760.fielddc8 = prepared; f.root.field8b8 = owned;
  f.world.deleteRawMemoryLibrary = library => {
    if (library === owned) throw Object.assign(new Error("delete"), { nativeCode: 7 });
  };
  assert.throws(() => f.api.clear(f.root), /delete/);
  assert.equal(f.root.field5a760.fielddc8, null); assert.equal(f.root.field8b8, owned);
  f.world.deleteRawMemoryLibrary = () => {};
  f.world.resetNativePetzInfoLnz = () => { throw new Error("reset"); };
  assert.throws(() => f.api.clear(f.root), /reset/);
  assert.equal(f.root.field8b8, null); assert.equal(f.root.field8b0.field17c.fieldc, 1);
});

test("header failure preserves resource cleanup and metadata reset but not the unfinished header", () => {
  const f = fixture(), section = f.root.field8b0, first = {}, second = {};
  const headers = [{ field4: first }, { field4: second }];
  section.field17c.field0 = headers; section.field17c.field4 = 2;
  f.world.freeNativePetConstruction = value => { if (value === second) throw new Error("free"); };
  assert.throws(() => f.api.clear(f.root), /free/);
  assert.equal(headers[0].field4, null); assert.equal(headers[1].field4, second);
  assert.equal(section.field17c.field4, 2); assert.equal(section.field17c.field14, -1);
  assert.equal(section.field170.field4, 0);
  assert.deepEqual(f.events, [["reset", "root"]]);
});

test("default cleanup composes actual constructed LnZ, library, and raw resource lifecycle bodies", () => {
  const events = [], retained = new Map(); let token = 100;
  const world = {
    allocateNativePetConstruction(size) {
      if (size === 0x1c) { const value = { pointerToken: ++token }; retained.set(token, value); return value; }
      return size === 0 ? [] : {};
    },
    getBallStateRetained(value) { return retained.get(value); },
    freeNativePetConstruction(value) { events.push(["free", value]); },
    freeNativeResourceLibraryObject(value) { events.push(["library", value]); },
    queueNativeResourceLibraryModule(value) { events.push(["queue", value]); },
    getShlGlobals() { return null; },
    globalUnlock(value) { events.push(["unlock", value]); },
    globalFree(value) { events.push(["memory", value]); },
  };
  const construction = createNativeLnzConstruction(world), root = {};
  for (const lnz of [root, root.field1e274 = {}, root.field3c4e8 = {}]) construction.construct(lnz, null);
  const libraries = createNativeResourceLibrary(world), prepared = {}, owned = {};
  libraries.constructSmall(prepared, null, null); libraries.constructSmall(owned, null, null);
  root.field5a760 = { fielddc8: prepared, fielddcc: { field0: [], field4: 0 } };
  root.field8b8 = owned;
  const raw = createNativeRawMemory(world), memory = raw.construct({}), handle = {}, lines = {};
  Object.assign(memory, { field18: handle, field4: {}, fieldc: 1, field8: 16 });
  root.field8b0.field170.field0 = [memory]; root.field8b0.field170.field4 = 1;
  root.field8b0.field17c.field0 = [{ field4: lines }]; root.field8b0.field17c.field4 = 1;
  const section = root.field8b0, reference = root.field8bc, pose = root.field30dc;
  createNativePetLnzCleanup(null, world).clear(root);
  assert.deepEqual(events, [["library", prepared], ["library", owned], ["unlock", handle],
    ["memory", handle], ["free", lines]]);
  assert.equal(root.field8b0, section); assert.equal(root.field8bc, reference); assert.equal(root.field30dc, pose);
  assert.equal(root.field8b8, null); assert.equal(root.field8, -1); assert.equal(root.field323c, 1);
  assert.equal(section.field170.field4, 0); assert.equal(section.field17c.field4, 0);
  assert.equal(memory.field18, null); assert.equal(memory.fieldc, 0);
});

test("asynchronous callbacks fail after reached effects and before pointer clearing", () => {
  const f = fixture(), library = {};
  f.root.field5a760.fielddc8 = library;
  f.world.deleteRawMemoryLibrary = () => { f.events.push("called"); return Promise.resolve(); };
  assert.throws(() => f.api.clear(f.root), /synchronous deleteRawMemoryLibrary/);
  assert.equal(f.root.field5a760.fielddc8, library); assert.deepEqual(f.events, ["called"]);
});

test('raw-first published unborn aggregate uses actual three LnZ owners during parent cleanup',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},construction=createNativeLnzObjectConstruction(world),rootRaw=world.allocateNativePetConstruction(0x5a764),extraRaw=world.allocateNativePetConstruction(0x5a764),token=heap.token(extraRaw),root=construction.construct(rootRaw),extra=construction.construct(extraRaw),descriptor=extra.field5a760,sections=[extra,extra.field1e274,extra.field3c4e8].map(x=>x.field8b0),info={field5bb90:{},field5bba0:heap.resolvePointer(token),field5bba4:null,field5bba8:null,field5bbac:null};assert.equal(info.field5bba0,extraRaw);
 const before=heap.diagnostics();createNativePetLnzCleanup({execution:{field4b64:info}},world).clear(root);assert.deepEqual(heap.diagnostics(),before);assert.equal(extra.field5a760,descriptor);for(const [i,part]of[extra,extra.field1e274,extra.field3c4e8].entries()){assert.equal(part.field8,-1);assert.equal(part.field8b0,sections[i]);assert.equal(part.field8b0.field170.field4,0);}
 const destruction=createNativeLnzDestruction(world);destruction.destroyAggregate(root);destruction.destroyAggregate(extra);world.freeNativePetConstruction(rootRaw);world.freeNativePetConstruction(extraRaw);assert.equal(heap.diagnostics().heapAllocations,0);
});
