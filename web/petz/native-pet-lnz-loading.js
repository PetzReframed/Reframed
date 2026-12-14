import { createNativeLnzLoading } from "./native-lnz-loading.js";
import { createNativeLnzSections } from "./native-lnz-sections.js";
import { PALETTE_FILE_LIMITS, paletteFileName, PaletteFileError } from "../shared/browser-palette-file.js";
import { createNativeResourceLibrary } from "./native-resource-library.js";
import { createNativePetLnzLibraries } from "./native-pet-lnz-libraries.js";
import { createNativePetLnzGeometry } from "./native-pet-lnz-geometry.js";
import { createNativeSoundStartup } from "./native-sound-startup.js";
import { createNativePetPicture } from "./native-pet-picture.js";
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { createNativePetLnzClothing } from "./native-pet-lnz-clothing.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// LoadPetLinezFileStuff 57d920..57da00 and aggregate loader4c7700..4c7869.
// Breed lookup57e3b0, flag getter4cfe90, seed getter46dea0, little-one46deb0.
// The aggregate's three embedded LnZ members share the captured source library
// through independent owned clones. Only adult/juvenile are loaded here.
// Services are synchronous, this=world, actor-first except existing shared
// resource-library and native-lnz-loading services.
// preparePetLnzLibraries(actor,descriptors,sourceLibrary) optionally overrides
// recovered4c6e60. Optional validatePetLnzClothing(actor,aggregate) overrides
// saved-clothing reconstruction4c7870 and returns its validity byte.
// reloadPetLnzGeometry(actor) optionally overrides known virtual8f0/57da00;
// its default uses native age blending and real Ballz geometry world services.
// Legacy reportPetLnzError(actor,243) overrides virtual474: portrait refresh,
// not an error report. Canonical default4d3620 ignores the caller argument.
// Optional loadPetLnzSounds(actor,NULbytes) overrides48ba90; its default owns
// sound-list memory and requires actual mixer/device backend services.
// getPetLnzBreedRecords(actor) supplies66aa10's 16-byte rows (.fieldc.field4c).
// getReservedAlpoInitializationIds supplies the existing66aa00/count registry.
// loadPetLnzMember(actor,lnz,NULbytes,reference,seed) optionally overrides470390.
// Unknown pet vtables require getPetLnzFlag3e14/getPetLnzBreedIndex overrides.
const fail = name => { throw new Error(`Native pet LnZ loading requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !nativeRuntimeMemoryFor(value))) fail(name);
  return value;
};
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const dword = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail("DWORD");
  return value | 0;
};
const word = value => {
  if (!Number.isInteger(value) || value < -32768 || value > 65535) fail("WORD");
  return value & 65535;
};
const byte = value => typeof value === "boolean" ? Number(value) : dword(value) & 255;
const bytes = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated name bytes");
  return value;
};
function nameBytes(value) {
  if (typeof value !== "string") return bytes(value);
  const result = [];
  for (let i = 0; i < value.length && value.charCodeAt(i) !== 0; i++) {
    const code = value.charCodeAt(i);
    if (code > 255) fail("native single-byte name");
    result.push(code);
  }
  return Uint8Array.from([...result, 0]);
}

export function createNativePetLnzLoading(actor, world) {
  const state = () => record(actor?.execution, "actor.execution");
  const info = () => record(state().field4b64, "PetzInfo");
  const aggregate = () => record(info().field1414, "LnzInfo");
  function shared(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const call = (name, ...args) => shared(name, actor, ...args);
  function virtual(name, body, ...args) {
    if (world?.[name] !== undefined) return call(name, ...args);
    if (state().field0?.address !== 0x5b7e28) fail(name);
    return body(...args);
  }
  function getBreedIndex() {
    const shell = pointer(call("getScriptCallbackGlobals"));
    const alternate = !nil(shell) && byte(record(call("getScriptCallbackGlobals"), "shell").flag2b) !== 0;
    const id = word(state()[alternate ? "field3e16" : "field3694"]);
    const registry = record(call("getReservedAlpoInitializationIds"), "breed registry");
    const count = dword(registry.count);
    if (count > 0) {
      const entries = registry.entries;
      for (let index = 0; index < count; index++) {
        if (word(record(entries?.[index], "breed entry").field0) === id) return index;
      }
    }
    return -1;
  }
  function getSeed(lnz) {
    return dword(record(record(lnz, "LnZ").field8b0, "LnZ section").field104);
  }
  function littleOneName(lnz, output) {
    const source = bytes(record(record(lnz, "LnZ").field8b0, "LnZ section").field0);
    if (!(output instanceof Uint8Array)) fail("name buffer");
    // Native forward DWORD copies followed by trailing bytes, including NUL.
    function copy(input, offset) {
      const length = bytes(input).indexOf(0) + 1;
      let i = 0;
      while (i < length) {
        const width = i + 4 <= length ? 4 : 1;
        if (offset + i + width > output.length) fail("name buffer backing for native copy");
        const chunk = input.slice(i, i + width);
        output.set(chunk, offset + i);
        i += width;
      }
    }
    const slash = source.subarray(0, source.indexOf(0)).lastIndexOf(0x5c);
    let offset = 0;
    if (slash >= 0) {
      copy(source, 0);
      offset = output.subarray(0, output.indexOf(0)).lastIndexOf(0x5c) + 1;
      if (offset >= output.length) fail("name buffer");
      output[offset] = 0;
    }
    copy(lnz.field33a8, offset);
    return output;
  }
  function loadMember(lnz, name, reference, seed) {
    if (world?.loadPetLnzMember !== undefined) call("loadPetLnzMember", lnz, name, reference, seed);
    else createNativeLnzLoading(world).load(lnz, name, reference, seed);
  }
  function prepareLibraries(descriptors, source) {
    return world?.preparePetLnzLibraries === undefined
      ? createNativePetLnzLibraries(actor, world).prepare(descriptors, source)
      : call("preparePetLnzLibraries", descriptors, source);
  }
  function loadAggregate(root, name, seed) {
    record(root, "LnzInfo");
    const source = pointer(prepareLibraries(root.field5a760, pointer(state().field4)));
    if (!nil(pointer(info().field5bb90))) {
      for (const key of ["field5bba0", "field5bba4", "field5bba8", "field5bbac"]) {
        const extra = pointer(info()[key]);
        if (!nil(extra)) {
          // Saved unborn objects can retain their canonical raw allocation.
          //4c774a reads the descriptor pointer; it does not reconstruct the LnZ.
          const memory = nativeRuntimeMemoryFor(extra);
          const descriptors = pointer(extra instanceof Uint8Array && memory
            ? memory.readPointer(extra, 0x5a760) : record(extra, "auxiliary LnZ").field5a760);
          if (!nil(descriptors)) prepareLibraries(descriptors, 0);
        }
      }
    }
    loadMembers(root, name, seed, source, () => pointer(state().field3080));
  }
  // 4c7700's load, also for a pig offspring (port switch; native-lnz-offspring-appearance.js).
  function loadMembers(root, name, seed, source, reference) {
    const libraries = createNativeResourceLibrary(world);
    function replace(lnz) {
      const old = pointer(lnz.field8b8);
      if (!nil(old)) {
        if (world?.deleteRawMemoryLibrary !== undefined) shared("deleteRawMemoryLibrary", old, 1);
        else libraries.deleteLibrary(old, 1);
        lnz.field8b8 = null;
      }
      lnz.field8b8 = nil(source) ? null : pointer(world?.getRawMemoryLibrary !== undefined
        ? shared("getRawMemoryLibrary", source) : libraries.clone(source));
    }
    replace(root);
    const adult = record(root.field1e274, "adult LnZ");
    replace(adult);
    const juvenile = record(root.field3c4e8, "juvenile LnZ");
    replace(juvenile);
    loadMember(adult, nameBytes(name), reference(), dword(seed));
    const littleName = littleOneName(adult, new Uint8Array(260));
    const juvenileReference = reference();
    loadMember(juvenile, littleName, juvenileReference, getSeed(adult));
    root.field5a75c = getSeed(adult);
  }
  // A saved adult LnZ can override its breed's palette. Look up the parsed row
  // without changing the section cursor or retaining a pointer into the pet.
  function savedPalette(adult) {
    if (!adult.field8b4) return null;
    const section = createNativeLnzSections(world).find(adult.field8b0.field17c, nameBytes("[Palette]"));
    if (!section || !section.field8) return null;
    const row = section.field4[0], end = row.indexOf(0);
    if (end < 1 || end > PALETTE_FILE_LIMITS.name + 1) return null;
    const name = String.fromCharCode(...row.subarray(0, end)).trim();
    try { return paletteFileName(name + ".bmp"); }
    catch (error) { if (error instanceof PaletteFileError) return null; throw error; }
  }
  function load(name) {
    const shell = record(call("getScriptCallbackGlobals"), "shell");
    let index = -1;
    if (!nil(pointer(shell.field274)) && byte(virtual("getPetLnzFlag3e14", () => state().flag3e14)) === 0) {
      index = dword(virtual("getPetLnzBreedIndex", getBreedIndex, 1));
    }
    const visitor = index < 0 && world.nativeAdoptionRehome?.startupDescriptor?.(actor);
    const seed = index < 0 ? dword(visitor ? info().field4c : state().field3e10)
      : dword(record(record(call("getPetLnzBreedRecords")?.[index], "breed seed record").fieldc, "breed data").field4c);
    loadAggregate(aggregate(), name, seed);
    world.nativePetPalettes?.setPetPalette(actor, savedPalette(aggregate().field1e274));
    let valid = 1;
    if (index >= 0 || visitor) {
      const descriptor = visitor || record(record(call("getReservedAlpoInitializationIds"), "breed registry").entries?.[index], "breed entry");
      if ((dword(descriptor.field318) >>> 0) > 0x4d3) {
        valid = byte(world?.validatePetLnzClothing === undefined
          ? createNativePetLnzClothing(actor, world).rebuild(aggregate())
          : call("validatePetLnzClothing", aggregate()));
      }
    }
    virtual("reloadPetLnzGeometry", () => createNativePetLnzGeometry(actor, world).reload());
    if (valid === 0) {
      if(world?.reportPetLnzError!==undefined)call("reportPetLnzError",0xf3);
      else {
        const table=state().field0;
        if(!isNativeBreedVtable(table)&&![0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))fail("canonical portrait refresh virtual474");
        createNativePetPicture(world).capture(actor);
      }
    }
    const sounds = bytes(aggregate().field3240);
    if (world?.loadPetLnzSounds === undefined) createNativeSoundStartup(actor, world).load(sounds);
    else call("loadPetLnzSounds", sounds);
  }
  return { load, loadAggregate, loadMembers, getBreedIndex, getSeed, littleOneName };
}
