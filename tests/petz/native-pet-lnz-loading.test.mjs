import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetLnzLoading } from "../../web/petz/native-pet-lnz-loading.js";
import { createNativeResourceLibrary, createBorrowedNativeResourceLibrary } from "../../web/petz/native-resource-library.js";
import { createNativeLnzConstruction } from "../../web/petz/native-lnz-construction.js";
import { createNativeLnzLoadingStorage, createNativeLnzLoadingSectionStorage } from "../../web/petz/native-lnz-loading.js";
import { createNativeLnzClothingConstruction } from "../../web/petz/native-lnz-clothing-construction.js";

const bytes = text => Uint8Array.from([...text].map(c => c.charCodeAt(0)).concat(0));
const text = value => String.fromCharCode(...value.subarray(0, value.indexOf(0)));
function fixture() {
  const events = [], shell = { field274: null, flag2b: 0 };
  const member = id => ({ id, field8b8: null, field8b0: { field0: bytes("old"), field104: 0 },
    field33a8: bytes("young.lnz") });
  const root = member("root"), adult = member("adult"), young = member("young");
  Object.assign(root, { field1e274: adult, field3c4e8: young, field5a760: {}, field5a75c: -9,
    field3240: bytes("sounds.txt") });
  const info = { field1414: root, field5bb90: null };
  const actor = { execution: { field0: { address: 0x5b7e28 }, field4: { module: 1 },
    field4b64: info, field3080: { resource: 1 }, field3e10: 17, flag3e14: 0,
    field3694: 7, field3e16: 8 } };
  const reserved = { entries: [{ field0: 7, field318: 0x4d3 }], count: 1 };
  const breeds = [{ fieldc: { field4c: 33 } }];
  const source = createBorrowedNativeResourceLibrary([{ module: "breed" }]);
  const world = {
    getScriptCallbackGlobals(owner) { assert.equal(owner, actor); events.push("shell"); return shell; },
    getReservedAlpoInitializationIds(owner) { assert.equal(owner, actor); events.push("reserved"); return reserved; },
    getPetLnzBreedRecords(owner) { assert.equal(owner, actor); events.push("breeds"); return breeds; },
    preparePetLnzLibraries(owner, descriptors, module) {
      assert.equal(this, world); assert.equal(owner, actor);
      events.push(["libraries", descriptors, module]); return source;
    },
    allocateNativeResourceLibraryObject(size) { assert.equal(size, 28); events.push("allocate-library"); return {}; },
    allocateNativeResourceLibraryPointers(size) { return Array(size / 4); },
    freeNativeResourceLibraryPointers() {},
    freeNativeResourceLibraryObject(value) { events.push(["delete-library", value]); },
    // Explicit boundaries for geometry/section consumers still under reconstruction.
    loadPetLnzMember(owner, lnz, name, resource, seed) {
      assert.equal(owner, actor); events.push(["load", lnz.id, text(name), resource, seed]);
      lnz.field8b0.field0 = new Uint8Array(name);
      lnz.field8b0.field104 = seed === 0 ? 23 : seed;
    },
    validatePetLnzClothing(owner, aggregate) { assert.equal(owner, actor); assert.equal(aggregate, root); events.push("clothing"); return 1; },
    reloadPetLnzGeometry(owner) { assert.equal(owner, actor); events.push("geometry"); },
    reportPetLnzError(owner, code) { assert.equal(owner, actor); events.push(["error", code]); },
    loadPetLnzSounds(owner, name) { assert.equal(owner, actor); events.push(["sounds", text(name)]); },
  };
  return { actor, root, adult, young, info, source, shell, reserved, breeds, world, events,
    api: createNativePetLnzLoading(actor, world) };
}

test("a saved adult palette applies to the pet before geometry and clears on reload without a valid name", () => {
  const f = fixture(), assigned = [];
  f.world.nativePetPalettes = {setPetPalette(actor, name) {
    assert.equal(actor, f.actor);
    assigned.push(name);
    f.events.push("palette");
  }};
  const row = {field0: bytes("[Palette]"), field4: [bytes("Evening Sky\r")], field8: 1, field10: 0};
  const cursor = {field0: [row], field4: 1, fieldc: 1, field10: null, field14: -1};
  f.adult.field8b0.field17c = cursor;
  f.adult.field8b4 = Object.freeze({});
  f.api.load("adult.lnz");
  assert.ok(f.events.indexOf("palette") < f.events.indexOf("geometry"));
  assert.deepEqual([cursor.field10, cursor.field14, row.field10], [null, -1, 0]);
  assert.equal(text(row.field4[0]), "Evening Sky\r");
  row.field4[0] = bytes("../other");
  f.api.load("adult.lnz");
  cursor.field4 = 0;
  f.api.load("adult.lnz");
  cursor.field4 = 1;
  row.field4[0] = bytes("Evening Sky");
  f.adult.field8b4 = null;
  f.api.load("adult.lnz");
  assert.deepEqual(assigned, ["Evening Sky", null, null, null]);
});

test("a Rehome visitor loads its saved appearance seed and clothing before geometry", () => {
  const f = fixture();
  f.info.field4c = 537;
  f.world.nativeAdoptionRehome = {startupDescriptor: actor => actor === f.actor ? {field318: 0xacb0003} : null};
  f.api.load("adult.lnz");
  const loads = f.events.filter(row => row[0] === "load");
  assert.deepEqual(loads.map(row => row[4]), [537, 537]);
  assert.deepEqual(f.events.slice(-3), ["clothing", "geometry", ["sounds", "sounds.txt"]]);
});
test("aggregate clones three libraries before adult/juvenile loads and publishes the adult seed last", () => {
  const f = fixture(), old = createNativeResourceLibrary(f.world);
  for (const lnz of [f.root, f.adult, f.young]) lnz.field8b8 = old.clone(f.source);
  f.events.length = 0;
  f.api.loadAggregate(f.root, bytes("C:\\breed\\adult.lnz"), 0);
  assert.deepEqual(f.events.filter(e => Array.isArray(e) && e[0] === "load"), [
    ["load", "adult", "C:\\breed\\adult.lnz", f.actor.execution.field3080, 0],
    ["load", "young", "C:\\breed\\young.lnz", f.actor.execution.field3080, 23],
  ]);
  assert.equal(f.root.field5a75c, 23);
  assert.equal(new Set([f.root.field8b8, f.adult.field8b8, f.young.field8b8]).size, 3);
  assert.equal(f.events.filter(e => Array.isArray(e) && e[0] === "delete-library").length, 3);
  assert.equal(f.events.findIndex(e => Array.isArray(e) && e[0] === "load"), 7);
  assert.equal(f.root.field8b0.field104, 0, "root itself is not loaded by this wrapper");
});

test("aggregate prepares every nonnull auxiliary descriptor only while the outer gate is set", () => {
  const f = fixture();
  f.info.field5bb90 = {};
  f.info.field5bba0 = { field5a760: { a: 1 } };
  f.info.field5bba4 = null;
  f.info.field5bba8 = { field5a760: null };
  f.info.field5bbac = { field5a760: { b: 2 } };
  f.api.loadAggregate(f.root, bytes("adult.lnz"), 9);
  assert.deepEqual(f.events.filter(e => Array.isArray(e) && e[0] === "libraries"), [
    ["libraries", f.root.field5a760, f.actor.execution.field4],
    ["libraries", f.info.field5bba0.field5a760, 0], ["libraries", f.info.field5bbac.field5a760, 0],
  ]);
});

test("aggregate rereads actor resource and adult seed after each reached callback", () => {
  const f = fixture(), original = f.world.loadPetLnzMember, replacement = {};
  f.world.loadPetLnzMember = (...args) => {
    original(...args);
    if (args[1] === f.adult) f.actor.execution.field3080 = replacement;
    else f.adult.field8b0.field104 = 99;
  };
  f.api.loadAggregate(f.root, bytes("adult.lnz"), 4);
  const loads = f.events.filter(e => Array.isArray(e) && e[0] === "load");
  assert.equal(loads[1][3], replacement);
  assert.equal(loads[1][4], 4);
  assert.equal(f.root.field5a75c, 99);
});

test("aggregate keeps completed ownership changes on failed cloning and does not publish a seed", () => {
  const f = fixture();
  f.young.field8b8 = { field0: 123 };
  f.world.deleteRawMemoryLibrary = (library, flags) => {
    assert.equal(library, f.young.field8b8); assert.equal(flags, 1);
  };
  let clones = 0;
  f.world.getRawMemoryLibrary = () => {
    if (++clones === 3) throw new Error("clone failure");
    return { clone: clones };
  };
  assert.throws(() => f.api.loadAggregate(f.root, bytes("adult.lnz"), 3), /clone failure/);
  assert.deepEqual([f.root.field8b8, f.adult.field8b8, f.young.field8b8], [{ clone: 1 }, { clone: 2 }, null]);
  assert.equal(f.root.field5a75c, -9);
  assert.equal(f.events.some(e => Array.isArray(e) && e[0] === "load"), false);
});

for (const [name, expected] of [["adult.lnz", "young.lnz"], ["a/b/adult.lnz", "young.lnz"],
  ["C:\\pets\\adult.lnz", "C:\\pets\\young.lnz"], ["C:\\pets\\", "C:\\pets\\young.lnz"]]) {
  test(`little-one name preserves native backslash-only behavior: ${name}`, () => {
    const f = fixture(), output = new Uint8Array(260).fill(123);
    f.adult.field8b0.field0 = bytes(name);
    assert.equal(f.api.littleOneName(f.adult, output), output);
    assert.equal(text(output), expected);
    assert.equal(output.at(-1), 123);
  });
}

test("little-one name reports overflow after preserving copied prefix bytes", () => {
  const f = fixture(), output = new Uint8Array(260);
  f.adult.field8b0.field0 = bytes("a".repeat(255) + "\\x");
  assert.throws(() => f.api.littleOneName(f.adult, output), /name buffer/);
  assert.equal(String.fromCharCode(...output.subarray(255, 260)), "\\youn");
});

for (const mode of ["disabled", "fresh", "missing", "old", "new", "unsigned"]) {
  test(`startup selects the native seed and clothing gate: ${mode}`, () => {
    const f = fixture();
    if (mode !== "disabled") f.shell.field274 = {};
    if (mode === "fresh") f.actor.execution.flag3e14 = 1;
    if (mode === "missing") f.reserved.entries[0].field0 = 99;
    if (mode === "new") f.reserved.entries[0].field318 = 0x4d4;
    if (mode === "unsigned") f.reserved.entries[0].field318 = -1;
    f.api.load("adult.lnz");
    const selected = ["old", "new", "unsigned"].includes(mode);
    assert.equal(f.events.find(e => Array.isArray(e) && e[0] === "load")[4], selected ? 33 : 17);
    assert.equal(f.events.includes("clothing"), ["new", "unsigned"].includes(mode));
    assert.deepEqual(f.events.slice(-2), ["geometry", ["sounds", "sounds.txt"]]);
    assert.equal(f.events.includes("breeds"), selected);
  });
}

test("breed search uses the original WORD IDs, first match, and shell mode's alternate ID", () => {
  const f = fixture();
  f.shell.flag2b = 1;
  f.actor.execution.field3e16 = -1;
  f.reserved.entries = [{ field0: 7 }, { field0: 65535 }, { field0: -1 }];
  f.reserved.count = 3;
  assert.equal(f.api.getBreedIndex(999), 1, "native argument is unused");
  f.shell.flag2b = 0;
  assert.equal(f.api.getBreedIndex(), 0);
  f.reserved.count = -1;
  assert.equal(f.api.getBreedIndex(), -1);
});

test("failed clothing reconstruction reloads geometry before legacy portrait243 override and sounds", () => {
  const f = fixture();
  f.shell.field274 = {}; f.reserved.entries[0].field318 = 0x4d4;
  f.world.validatePetLnzClothing = () => { f.events.push("clothing"); return 0; };
  f.world.reloadPetLnzGeometry = () => {
    f.events.push("geometry"); f.actor.execution.field4b64 = { field1414: { field3240: bytes("new-sounds") } };
  };
  f.api.load("adult.lnz");
  assert.deepEqual(f.events.slice(-4), ["clothing", "geometry", ["error", 243], ["sounds", "new-sounds"]]);
});

test("startup rebuilds real saved clothing owners before geometry and sound dispatch", () => {
  const f = fixture(), owned = new Set();
  delete f.world.validatePetLnzClothing;
  f.shell.field274 = {}; f.reserved.entries[0].field318 = 0x4d4;
  f.root.field5a760 = { backing: new Uint8Array(18 * 0xc4) };
  f.adult.field18 = 2; f.adult.field3218 = null; f.young.field3218 = null;
  f.world.allocateNativePetConstruction = size => {
    const raw = new Uint8Array(size).fill(0xa5); owned.add(raw);
    f.events.push(["clothing allocation", size]); return raw;
  };
  f.world.freeNativePetConstruction = raw => assert.ok(owned.delete(raw));
  f.world.reloadPetLnzGeometry = owner => {
    assert.equal(owner, f.actor);
    const adult = f.adult.field3218, juvenile = f.young.field3218;
    assert.notEqual(adult, juvenile);
    assert.deepEqual([adult.field4, adult.field10, juvenile.field4, juvenile.field10], [0, 0, 0, 0]);
    assert.ok(adult.field18.every(value => value === 0));
    assert.ok(juvenile.field18.every(value => value === 0));
    assert.equal(owned.size, 6); f.events.push("geometry");
  };
  f.api.load("adult.lnz");
  assert.deepEqual(f.events.slice(-8), [["clothing allocation", 0x218],
    ["clothing allocation", 0], ["clothing allocation", 0], ["clothing allocation", 0x218],
    ["clothing allocation", 0], ["clothing allocation", 0], "geometry", ["sounds", "sounds.txt"]]);
  assert.equal(f.events.some(event => Array.isArray(event) && event[0] === "error"), false);
  const clothing = createNativeLnzClothingConstruction(f.world);
  clothing.destroy(f.adult.field3218, 1); clothing.destroy(f.young.field3218, 1);
  assert.equal(owned.size, 0);
});

test("default sound startup reaches mixer ownership after geometry and clothing portrait override", () => {
  const f = fixture(), allocation = {};
  delete f.world.loadPetLnzSounds;
  Object.assign(f.actor.execution, { field20: 0, field24: 0, field28: 0 });
  f.shell.field274 = {}; f.reserved.entries[0].field318 = 0x4d4;
  f.world.validatePetLnzClothing = () => { f.events.push("clothing"); return 0; };
  f.world.allocateNativePetConstruction = size => {
    assert.equal(size, 0x29c); f.events.push(["mixer allocation", size]); return allocation;
  };
  assert.throws(() => f.api.load("adult.lnz"), /getNativeSoundMixerGlobals/);
  assert.deepEqual(f.events.slice(-4), ["clothing", "geometry", ["error", 243], ["mixer allocation", 0x29c]]);
  assert.equal(allocation.field0, 0x5a8a1c, "completed native base constructor stores remain");
  assert.equal(allocation.field298, 0);
  assert.deepEqual([f.actor.execution.field20, f.actor.execution.field24, f.actor.execution.field28], [0, 0, 0]);
});

test("known pet geometry virtual defaults to native age blending and both live Fudgers before sounds", () => {
  const f=fixture();delete f.world.reloadPetLnzGeometry;
  f.info.field9b0={field0:Array(8).concat({field0:{address:0x5a95bc},field4:56})};
  f.info.field9c0={};f.info.field12d10=99;f.info.field12d14=88;
  f.actor.fudgers={"0xed0":{},"0xe18":{}};
  f.world.averagePetLnz=(owner,root,adult,juvenile,weight)=>{
    assert.equal(owner,f.actor);assert.equal(root,f.root);assert.equal(adult,f.adult);assert.equal(juvenile,f.young);
    assert.equal(weight,50);assert.equal(f.root.field5a75c,17);f.events.push("average");
  };
  f.world.reloadPetBallzGeometry=(owner,ballz,root)=>{
    assert.equal(owner,f.actor);assert.equal(ballz,f.actor.execution.field3080);assert.equal(root,f.root);
    assert.equal(f.actor.fudgers["0xed0"].field4,1);assert.equal(f.actor.fudgers["0xe18"].field20,0);
    f.events.push("ballz");
  };
  f.world.adjustPetLnzGeometry=()=>f.events.push("adjust");
  f.api.load("adult.lnz");
  assert.deepEqual(f.events.slice(-4),["average","ballz","adjust",["sounds","sounds.txt"]]);
  assert.deepEqual([f.actor.execution.field31cc,f.actor.execution.field31f4],[99,88]);
});

test("foreign geometry virtual still requires its own dispatch after completed member loading", () => {
  const f=fixture();delete f.world.reloadPetLnzGeometry;f.actor.execution.field0={address:123};
  assert.throws(()=>f.api.load("adult.lnz"),/reloadPetLnzGeometry/);
  assert.equal(f.root.field5a75c,17);
  assert.equal(f.events.filter(event=>Array.isArray(event)&&event[0]==="load").length,2);
  assert.equal(f.events.some(event=>Array.isArray(event)&&event[0]==="sounds"),false);
});

test("known geometry default requires live BHD storage and never advances to sound startup on failure", () => {
  const f=fixture();delete f.world.reloadPetLnzGeometry;
  f.info.field9b0={field0:Array(8).concat({field0:{address:0x5a95bc},field4:12})};
  f.actor.fudgers={"0xed0":{},"0xe18":{}};
  f.world.averagePetLnz=()=>f.events.push("average");
  assert.throws(()=>f.api.load("adult.lnz"),/Native raw memory requires a live receiver record/);
  assert.equal(f.actor.fudgers["0xed0"].field4,1);
  assert.equal(f.events.at(-1),"average");
  assert.equal(f.events.some(event=>Array.isArray(event)&&event[0]==="sounds"),false);
});

test("unknown virtuals, asynchronous and missing reached services fail explicitly", () => {
  const f = fixture();
  f.shell.field274 = {}; f.actor.execution.field0 = { address: 123 };
  assert.throws(() => f.api.load("adult.lnz"), /getPetLnzFlag3e14/);
  f.world.getPetLnzFlag3e14 = () => 0;
  assert.throws(() => f.api.load("adult.lnz"), /getPetLnzBreedIndex/);
  f.world.getPetLnzBreedIndex = () => Promise.resolve(0);
  assert.throws(() => f.api.load("adult.lnz"), /synchronous getPetLnzBreedIndex/);
  f.world.getPetLnzBreedIndex = () => -1;
  delete f.world.preparePetLnzLibraries;
  f.root.field5a760 = { fielddc8: null, fielddcc: { field4: 0 } };
  f.actor.execution.field4 = null;
  assert.throws(() => f.api.load("adult.lnz"), /allocateNativePetConstruction/);
});

test("startup defaults prepare original library ownership before cloning all three LnZ members", () => {
  const f = fixture();
  delete f.world.preparePetLnzLibraries;
  f.root.field5a760 = { fielddc8: null, fielddcc: { field4: 0 } };
  f.actor.execution.field4 = f.source;
  f.shell.flag2b = 1;
  f.api.load("adult.lnz");
  const libraries = createNativeResourceLibrary(f.world);
  const prepared = f.root.field5a760.fielddc8;
  assert.equal(prepared.field8, 1);
  for (const member of [f.root, f.adult, f.young]) {
    assert.notEqual(member.field8b8, prepared);
    assert.deepEqual(libraries.handles(member.field8b8), libraries.handles(f.source));
  }
  assert.deepEqual(f.events.slice(-2), ["geometry", ["sounds", "sounds.txt"]]);
});

test("aggregate composes with real LnZ construction, reset, scalar loading and retained resource ownership", () => {
  const f = fixture(), collected = [], retained = new Map();
  let token = 100;
  delete f.world.loadPetLnzMember;
  Object.assign(f.world, {
    allocateNativePetConstruction(size) {
      if (size === 0x1c) {
        const result = { pointerToken: ++token };
        retained.set(token, result); return result;
      }
      if (size === 0x1a4) return createNativeLnzLoadingSectionStorage();
      if (size === 0x80) return Array.from({ length: 4 }, () => ({}));
      if (size === 0xa0) return Array.from({ length: 8 }, () => ({}));
      if (size === 0 || size === 0x18c) return [];
      return {};
    },
    freeNativePetConstruction() {},
    getBallStateRetained(value) { return retained.get(value); },
    nextNativeLnzSectionRandom() { f.events.push("seed-random"); return 23; },
    // The resource collector and unrecovered clothing/auxiliary bodies remain
    // explicit fixtures;470390/reset/470570 and scalar consumers are real.
    collectNativeLnzLoadingSections(section, name, seed, library) {
      collected.push([text(name), seed, library]);
      section.field0.set(name.subarray(0, name.indexOf(0) + 1));
      section.field104 = seed;
      const entries = { "[Little one]": "young.lnz", "[Num Ballz]": "0", "[Species]": "2" };
      const backing = Object.entries(entries).map(([name, line]) => ({
        field0: bytes(name), field4: [bytes(line)], field8: 1, fieldc: 1, field10: 0,
      }));
      Object.assign(section.field17c, { field0: backing, field4: backing.length,
        field8: backing.length, fieldc: 0, field10: null, field14: -1 });
      return 0;
    },
    getNativeLnzParserLocale() { return "C"; },
    constructNativeLnzLoadingClothing(allocation) { return allocation; },
    loadNativeLnzLoadingAuxiliary() {},
  });
  const construction = createNativeLnzConstruction(f.world);
  for (const key of ["field1e274", "field3c4e8"]) {
    const lnz = createNativeLnzLoadingStorage();
    construction.construct(lnz, null);
    f.root[key] = lnz;
  }
  const head = {};
  head.field4 = head; head.field8 = head;
  const resource = { field150: 17, field174: 0, field168: head };
  f.actor.execution.field3080 = resource;
  f.api.loadAggregate(f.root, bytes("C:\\breed\\adult.lnz"), 0);
  const adult = f.root.field1e274, young = f.root.field3c4e8;
  assert.deepEqual(collected, [
    ["C:\\breed\\adult.lnz", 23, adult.field8b8], ["C:\\breed\\young.lnz", 23, young.field8b8],
  ]);
  assert.equal(f.events.filter(e => e === "seed-random").length, 1);
  assert.deepEqual([adult.field4, young.field4, adult.field8, young.field8, f.root.field5a75c], [1, 1, 0, 0, 23]);
  assert.equal(resource.field174, 2);
  assert.equal(adult.field8bc.fieldc, resource);
  assert.equal(young.field8bc.fieldc, resource);
  assert.equal(head.field4.field8, head);
  assert.equal(head.field8.field4, head);
});


test("clothing invalidation defaults to actual portrait capture after geometry, preserving its failure prefix",()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(16),error={nativeCode:31};heap.bindView(f.actor,raw);
 f.shell.field274={};f.reserved.entries[0].field318=0x4d4;f.world.validatePetLnzClothing=()=>0;delete f.world.reportPetLnzError;
 f.world.getNativePetPictureStackBytes=size=>{assert.equal(size,0x194);assert.equal(f.events.at(-1),'geometry');throw error;};
 assert.throws(()=>f.api.load(bytes('adult.lnz')),e=>e===error);assert.equal(f.events.some(e=>Array.isArray(e)&&e[0]==='sounds'),false);assert.equal(heap.stackDiagnostics().frames,0);
});


test('pregnancy auxiliary loading reads descriptor from the canonical raw LnZ owner without reconstructing it',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},raw=world.allocateNativePetConstruction(0x5a764);
 const token=heap.token(raw),auxiliary=createNativeLnzObjectConstruction(world).construct(raw),slot=world.allocateNativePetConstruction(4);heap.writePointer(slot,0,auxiliary);
 assert.equal(heap.readPointer(slot,0),raw);assert.equal(raw.field5a760,undefined);
 Object.assign(f.info,{field5bb90:{},field5bba0:heap.readPointer(slot,0),field5bba4:null,field5bba8:null,field5bbac:null});
 const before=heap.bytes(raw).slice(),baseline=heap.diagnostics();
 f.api.loadAggregate(f.root,bytes('adult.lnz'),9);
 const prepared=f.events.filter(e=>Array.isArray(e)&&e[0]==='libraries');assert.equal(prepared.length,2);assert.equal(prepared[1][1],auxiliary.field5a760);assert.equal(prepared[1][2],0);
 assert.deepEqual(heap.bytes(raw),before);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(heap.token(raw),token);assert.equal(heap.readPointer(slot,0),raw);
});
