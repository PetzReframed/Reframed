import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { createNativeLnzSections } from "./native-lnz-sections.js";
import { createNativeLnzResource } from "./native-lnz-resource.js";
import { nativeLnzResourceVector, nativeLnzSectionVector, nativeLnzIntegerVector } from "./native-lnz-storage.js";
import { createNativeResourceLibrary } from "./native-resource-library.js";
import { createNativeModuleLoading } from "./native-module-loading.js";

//425a30..425e56: loadRow(record,line,species,removalId) -> native AL boolean.
// Caller supplies the constructed Flat/Add record, including64/128-byte
// field8/48 buffers. The category is parsed separately from the record's live
// field4. The exact lowercase name"none" publishes the requested removal ID.
//575010 is a verified zero-return body; module acquisition therefore uses0.
//
// Real defaults: temporary section construction/destruction, Small library,
//433b80 reload,432fa0 selection and pinned-host C-locale delimited extraction.
// loadNativeClothingModule(globals,name,0,-1,-1) optionally overrides479470;
// its default supplies original path/flag/export/error logic and requires the
// actual module-loading platform services in native-module-loading.js.
// reloadNativeClothingSections optionally replaces433b80. getSectionName and
// loadSectionRow may be injected by the owning clothing implementation; known
// tables default to exact names and reached loadNativeFlatClothingSection or
// loadNativeAddedClothingSection services for426fa0/427ef0. No success stubs.
// The temporary Small allocation uses allocateNativePetConstruction(28);
// deletion uses the established freeNativeResourceLibraryObject service.
//
// ErrorType/native exceptions carry nativeCode as elsewhere in this runtime.
// The inner catch-all deletes its published library and rethrows; temporary
// cleanup follows the12-state unwind table. Contract faults retain the reached
// mutation/allocation prefix. No caller record rollback or invented loop cap.
const fail = name => { throw new Error(`Native clothing resources require ${name}.`); };
const native = error => Number.isInteger(error?.nativeCode);
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const encoded = value => Uint8Array.from([...value].map(c => c.charCodeAt(0)).concat(0));
const string = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL byte string");
  return String.fromCharCode(...value.subarray(0, value.indexOf(0)));
};
const names = ["Shirt", "Pant", "Sock_FrontL", "Sock_FrontR", "Sock_BackL", "Sock_BackR",
  "Tail", "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses", "EarringL", "EarringR", "EarringL2", "EarringR2", "Pant_Long"];
const space = byte => byte === 32 || (byte >= 9 && byte <= 13);
const al = value => typeof value === "boolean" ? value : (signed(value) & 255) !== 0;

export function createNativeLnzClothingResources(world, helpers = {}) {
  const sections = createNativeLnzSections(world), resources = createNativeLnzResource(world);
  const libraries = createNativeResourceLibrary(world);
  const modules = createNativeModuleLoading(world);
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  function invoke(callback, ...args) {
    const result = callback.call(world, ...args);
    if (result && typeof result.then === "function") fail("synchronous clothing body");
    return result;
  }
  function release(vector) {
    const allocation = pointer(vector.field0);
    if (!nil(allocation)) { call("freeNativePetConstruction", allocation); vector.field0 = null; }
  }
  function destroyResources(vector) {
    const count = signed(vector.field4) >>> 0, allocation = vector.field0;
    for (let i = 0; i < count; i++) {
      if (world?.destroyNativeLnzResourceEntry === undefined) resources.destroy(record(allocation?.[i]), 0);
      else call("destroyNativeLnzResourceEntry", record(allocation?.[i]), 0);
    }
    release(vector);
  }
  function destroyHeaders(vector) { sections.clear(vector); release(vector); }
  function clearSection(section) {
    const owned = section.field170;
    for (let i = signed(owned.field4) - 1; i >= 0; i--) {
      if (world?.resetNativeLnzResourceEntry === undefined) resources.reset(record(owned.field0?.[i]));
      else call("resetNativeLnzResourceEntry", record(owned.field0?.[i]));
    }
    const count = signed(owned.field4) >>> 0, backing = owned.field0;
    for (let i = 0; i < count; i++) {
      if (world?.destroyNativeLnzResourceEntry === undefined) resources.destroy(record(backing?.[i]), 0);
      else call("destroyNativeLnzResourceEntry", record(backing?.[i]), 0);
    }
    owned.field4 = 0;
    const headers = section.field17c;
    headers.fieldc = 0; headers.field10 = null; headers.field14 = -1;
    sections.clear(headers);
  }
  function destroySection(section) {
    let stage = 2;
    try {
      clearSection(section);
      stage = 1; release(section.field198);
      stage = 0; destroyHeaders(section.field17c);
      stage = -1; destroyResources(section.field170);
    } catch (error) {
      if (!native(error)) throw error;
      if (stage >= 2) release(section.field198);
      if (stage >= 1) destroyHeaders(section.field17c);
      if (stage >= 0) destroyResources(section.field170);
      throw error;
    }
  }
  function deleteLibrary(library) {
    if (world?.deleteRawMemoryLibrary === undefined) libraries.deleteLibrary(library, 1);
    else call("deleteRawMemoryLibrary", library, 1);
  }
  function getName(item) {
    if (helpers.getSectionName) return invoke(helpers.getSectionName, item);
    if (item.field0 === 0x5a89ac) return encoded("[Flat Clothing]");
    if (item.field0 === 0x5a898c) return encoded("[Add Clothing]");
    return call("getNativeClothingSectionName", item);
  }
  function loadSection(item, section, library) {
    if (helpers.loadSectionRow) return invoke(helpers.loadSectionRow, item, section, library);
    if (item.field0 === 0x5a89ac) return call("loadNativeFlatClothingSection", item, section, library);
    if (item.field0 === 0x5a898c) return call("loadNativeAddedClothingSection", item, section, library);
    return call("loadNativeClothingSectionVirtual", item, section, library);
  }
  // MSVCIRT6020/5c90 and protected get6970. The caller increments mode before
  // get, so it consumes a matched delimiter; a full buffer leaves it unread.
  // Unformatted get does not skip whitespace and always writes its final NUL,
  // even when ipfx rejects an already-failed stream.
  function readNames(stream, item) {
    let category, delimiter;
    stream.whitespace();
    if (stream.prefix()) {
      const start = stream.position;
      while (stream.peek() !== -1 && !space(stream.peek())) stream.position++;
      if (stream.position - start >= 256) fail("category within native256-byte scratch");
      category = String.fromCharCode(...stream.bytes.subarray(start, stream.position));
      if (stream.peek() === -1) stream.state |= 1;
    }
    for (const [field, size] of [["field8",64], ["field48",128]]) {
      stream.whitespace();
      if (stream.prefix()) { delimiter = stream.peek(); stream.position++; }
      if (delimiter === undefined) fail("initialized delimiter scratch byte");
      const destination = item[field];
      if (!(destination instanceof Uint8Array) || destination.length < size) fail(`${field} writable${size} bytes`);
      let count = 0;
      if (stream.state !== 0) stream.state |= 2;
      else while (count < size - 1) {
        const byte = stream.peek();
        if (byte === -1) { stream.state |= count ? 1 : 3; break; }
        if (byte === delimiter) { stream.position++; break; }
        destination[count++] = byte; stream.position++;
      }
      destination[count] = 0;
    }
    if (category === undefined) fail("initialized category scratch");
    const found = names.indexOf(category);
    return found < 0 ? 18 : found + 1;
  }
  // The same stack section constructor is used by426070's saved-descriptor
  // loader. Expose its owned lifecycle rather than duplicating the three
  // vectors and their construction/destruction unwind boundaries.
  function createSection() {
    const section = { field0: new Uint8Array(260), field108: new Int32Array(26),
      field170: { field0: null, field4: 0, field8: 4 },
      field17c: { field0: null, field4: 0, field8: 8 },
      field198: { field0: null, field4: 0, field8: 0 } };
    let stage = -1;
    try {
      section.field170.field0 = nativeLnzResourceVector(pointer(call("allocateNativePetConstruction", 128))); stage = 0;
      section.field17c.field0 = nativeLnzSectionVector(pointer(call("allocateNativePetConstruction", 160)));
      Object.assign(section.field17c, { fieldc: 0, field10: null, field14: -1 }); stage = 1;
      section.field198.field0 = nativeLnzIntegerVector(pointer(call("allocateNativePetConstruction", 0))); stage = 2;
      section.field0[0] = 0; section.field104 = 0; clearSection(section);
      return section;
    } catch (error) {
      if (!native(error)) throw error;
      if (stage >= 2) release(section.field198);
      if (stage >= 1) destroyHeaders(section.field17c);
      if (stage >= 0) destroyResources(section.field170);
      throw error;
    }
  }
  function loadRow(item, line, species, removalId) {
    record(item); record(removalId);
    let section = null, stage = -1, stream = null, library = null;
    try {
      section = createSection(); stage = 3;
      if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale");
      stream = createNativeLnzInputStream(line); stage = 5;
      removalId.value = 0;
      const requested = readNames(stream, item);
      if (string(item.field8) === "none") {
        removalId.value = requested;
        stage = 3; stream.destroy(); stream = null;
        stage = 8; clearSection(section);
        stage = 7; release(section.field198);
        stage = 6; destroyHeaders(section.field17c);
        stage = -1; destroyResources(section.field170);
        return false;
      }
      stage = 9;
      try {
        const globals = call("getShlGlobals");
        const module = pointer(world?.loadNativeClothingModule === undefined
          ? modules.load(globals, item.field8, 0, -1, -1)
          : call("loadNativeClothingModule", globals, item.field8, 0, -1, -1));
        if (!nil(module)) {
          const allocation = pointer(call("allocateNativePetConstruction", 28));
          if (!nil(allocation)) {
            try { library = libraries.constructSmall(allocation, module, null); } // shared-heap allocation, like 4c4e60 callers
            catch (error) { if (native(error)) call("freeNativePetConstruction", allocation); throw error; }
          }
        }
        const index = signed(species);
        if (index < 0 || index >= 3) fail("allocated species seed table entry");
        const seed = [3,2,5][index];
        const status = world?.reloadNativeClothingSections === undefined
          ? sections.reload(section, item.field48, seed, library, null)
          : call("reloadNativeClothingSections", section, item.field48, seed, library, null);
        if (signed(status) === 0 && sections.select(section.field17c, getName(item))) {
          while (al(loadSection(item, section, library))) if (signed(item.field4) === requested) break;
        }
      } catch (error) {
        if (!native(error)) throw error;
        stage = 5;
        if (!nil(library)) deleteLibrary(library);
        throw error;
      }
      stage = 5;
      if (!nil(library)) deleteLibrary(library);
      const category = signed(item.field4), result = category > 0 && category === requested;
      stage = 3; stream.destroy(); stream = null;
      stage = -1; destroySection(section);
      return result;
    } catch (error) {
      if (!native(error)) throw error;
      if (stage >= 9) stage = 5;
      if (stage === 5) { stream.destroy(); stage = 3; }
      if (stage === 3) destroySection(section);
      else {
        if (stage === 8) { release(section.field198); stage = 7; }
        if (stage === 7) { destroyHeaders(section.field17c); stage = 6; }
        if (stage === 6) destroyResources(section.field170);
        if (stage <= 2) {
          if (stage >= 2) release(section.field198);
          if (stage >= 1) destroyHeaders(section.field17c);
          if (stage >= 0) destroyResources(section.field170);
        }
      }
      throw error;
    }
  }
  return { loadRow, createSection, clearSection, destroySection };
}
