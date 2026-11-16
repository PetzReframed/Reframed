import { createNativeLnzTextures } from "./native-lnz-textures.js";
import { createNativeLnzResource } from "./native-lnz-resource.js";
import { createNativeLnzParser } from "./native-lnz-parser.js";
import { sortNativeLnzSections, searchNativeLnzSections } from "./native-lnz-section-ordering.js";

// The actual 470670..4706b6 path: collect433b80, select432fa0, populate46dfc0.
// This is NOT the entire470570 loader (reference binding, seed fallback, other
// sections and final field4 publication remain outside this slice).
// populate(lnz,section) selects and returns false on a miss (no vector/count
// changes), otherwise calls textures.populate and returns true.
// reload(section,name,seed,libraries,text=null) rebuilds collections, returns 0.
// load(lnz,section,name,seed,text=null) composes reload with populate, using the
// live lnz.field8b8 libraries; seed is already resolved by the caller.
//
// Collections are live {field0: Array<0x14 record>, field4:count, field8:capacity,
// fieldc:sorted byte, field10:selected record|null, field14:line cursor}.
// Entries: field0=NUL name bytes, field4=line-pointer allocation, field8=count,
// fieldc=capacity, field10=used byte. Names and line bytes are borrowed.
//
// Sorted lookup/sort default to the pinned MSVCRT implementation, retaining:
// searchNativeLnzSections(name, backing, count, 0x14, compareKey) -> entry|null
// sortNativeLnzSections(backing, count, 0x14, compareEntries) -> ignored.
// The default pins the verified host runtime, not an inferred 2002 version.
// A stable JS sort or first-match binary search is NOT a native substitute.
//
// reload reconstructs433b80 including reset, RNG, resource chaining, cleanup
// and sort. readNativeLnzSectionResource(section,name,libraries,text) optionally
// overrides native-lnz-resource.js: append/construct XMemory, bind library4427e0, copy
// nonnull text or load441ce0(name,"rt",4,1), lock4426b0; its native unwind
// removes the appended resource. parseNativeLnzSectionResource(section,bytes)
// optionally overrides native-lnz-parser.js: writable lines, directives/includes,
// exact header truncation at ']', first duplicate section wins, and borrowed
// line storage; returns next resource name|null.
// Synchronous callbacks are resolved live with this=world, never cached.
const fail = name => { throw new Error(`Native LnZ sections requires ${name}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const nil = value => value === null || value === 0;
const integer = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const bytes = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated byte string");
  return value;
};
const entry = (backing, index) => {
  if (!Array.isArray(backing) || index < 0 || index >= backing.length) fail("allocated section/resource slot");
  return record(backing[index]);
};
const textureName = () => Uint8Array.of(91, 84, 101, 120, 116, 117, 114, 101, 32, 76, 105, 115, 116, 93, 0);

// Inline unsigned-byte strcmp bodies432e50/432e90, NOT _stricmp.
export function compareNativeLnzSectionNames(left, right) {
  bytes(left); bytes(right);
  for (let i = 0; ; i++) {
    if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
    if (left[i] === 0) return 0;
  }
}

export function createNativeLnzSections(world) {
  const textures = createNativeLnzTextures(world);
  const resourceOps = createNativeLnzResource(world);
  const parser = createNativeLnzParser(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const compareKey = (name, item) => compareNativeLnzSectionNames(name, record(item).field0);
  const compareEntries = (a, b) => compareNativeLnzSectionNames(record(a).field0, record(b).field0);

  function find(collection, name, start = 0) {
    record(collection); bytes(name);
    const sorted = collection.fieldc;
    if (!Number.isInteger(sorted) || sorted < 0 || sorted > 255) fail("sorted byte");
    if (sorted !== 0) {
      return pointer(world?.searchNativeLnzSections === undefined
        ? searchNativeLnzSections(name, pointer(collection.field0), integer(collection.field4), 0x14, compareKey)
        : call("searchNativeLnzSections", name, pointer(collection.field0), integer(collection.field4), 0x14, compareKey));
    }
    const count = integer(collection.field4), backing = collection.field0;
    for (let i = integer(start); i < count; i++) {
      const item = entry(backing, i);
      if (compareKey(name, item) === 0) return item;
    }
    return null;
  }
  function select(collection, name) {
    const found = find(collection, name);
    if (nil(found)) return false;
    collection.field10 = record(found);
    collection.field14 = 0;
    found.field10 = 1;
    return true;
  }
  function sort(collection) {
    record(collection);
    const count = integer(collection.field4);
    if (count > 1) {
      if (world?.sortNativeLnzSections === undefined) sortNativeLnzSections(pointer(collection.field0), count, 0x14, compareEntries);
      else call("sortNativeLnzSections", pointer(collection.field0), count, 0x14, compareEntries);
    }
    collection.fieldc = 1;
  }
  function clear(collection) {
    record(collection);
    const count = integer(collection.field4) >>> 0, backing = collection.field0;
    for (let i = 0; i < count; i++) {
      const item = entry(backing, i), allocation = pointer(item.field4);
      if (!nil(allocation)) {
        call("freeNativePetConstruction", allocation);
        item.field4 = null;
      }
    }
    collection.field4 = 0;
    return collection;
  }
  function reseed() {
    const ticks = call("getNativeLnzSectionTickCount");
    if (!Number.isInteger(ticks) || ticks < 0 || ticks > 0xffffffff) fail("unsigned tick count");
    call("seedNativeLnzSectionRandom", Math.floor(ticks / 17));
  }
  function reload(section, name, seed, libraries, text = null) {
    record(section);
    try {
      const resources = record(section.field170);
      for (let i = (integer(resources.field4) - 1) | 0; i >= 0; i--) {
        if (world?.resetNativeLnzResourceEntry === undefined) resourceOps.reset(entry(resources.field0, i));
        else call("resetNativeLnzResourceEntry", entry(resources.field0, i));
      }
      const count = integer(resources.field4) >>> 0, backing = resources.field0;
      for (let i = 0; i < count; i++) {
        if (world?.destroyNativeLnzResourceEntry === undefined) resourceOps.destroy(entry(backing, i), 0);
        else call("destroyNativeLnzResourceEntry", entry(backing, i), 0);
      }
      resources.field4 = 0;
      const collection = record(section.field17c);
      collection.fieldc = 0;
      collection.field10 = null;
      collection.field14 = -1;
      clear(collection);
      const source = bytes(name), target = section.field0;
      if (!(target instanceof Uint8Array) || target.length <= source.indexOf(0)) fail("writable resource-name bytes");
      target.set(source.subarray(0, source.indexOf(0) + 1));
      if(nil(pointer(text))&&world?.nativeBunnyLooks?.adoptionSeed)seed=world.nativeBunnyLooks.adoptionSeed(name,seed);
      section.field104 = integer(seed);
      call("seedNativeLnzSectionRandom", (seed + 1) >>> 0);
      if (!(section.field108 instanceof Int32Array) || section.field108.length < 26) fail("live 26-DWORD random table");
      for (let i = 25; i >= 0; i--) {
        const value = integer(call("nextNativeLnzSectionRandom"));
        section.field108[i] = value >> 2;
      }
      const supplied = !nil(pointer(text));
      let next = name;
      do {
        // Port switch (native-bunny-looks.js): a BN.lnz read, also bnkit.lnz's include, gets the merged looks; saved text comes first.
        const source = supplied ? (world?.nativeBunnyLooks?.repairSaved?.(next,text) ?? text) : world?.nativeBunnyLooks?.text(next) ?? text;
        const buffer = pointer(world?.readNativeLnzSectionResource === undefined
          ? resourceOps.read(section, next, pointer(libraries), source)
          : call("readNativeLnzSectionResource", section, next, pointer(libraries), source));
        next = pointer(world?.parseNativeLnzSectionResource === undefined
          ? parser.parse(section, buffer) : call("parseNativeLnzSectionResource", section, buffer));
      } while (!supplied && !nil(next));
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      reseed();
      const state = record(call("getRawMemoryErrorState"));
      call(world?.reportNativeLnzSectionsDiagnostic === undefined ? "reportRawMemoryDiagnostic" : "reportNativeLnzSectionsDiagnostic", 0x63ac58, 0x63e0d8, 0x1ab, integer(state.code)); // 4098f0, as native-lnz-resource.js
      const thrown = new Error("Native LnZ section collection failed.");
      thrown.nativeCode = integer(record(call("getRawMemoryErrorState")).code);
      throw thrown;
    }
    reseed();
    sort(record(section.field17c));
    return 0;
  }
  function populate(lnz, section) {
    if (!select(record(record(section).field17c), textureName())) return false;
    textures.populate(lnz, section);
    return true;
  }
  function load(lnz, section, name, seed, text = null) {
    reload(section, name, seed, pointer(record(lnz).field8b8), text);
    return populate(lnz, section);
  }
  return { find, select, sort, clear, reload, populate, load };
}
