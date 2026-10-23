import { createNativeBitmapPaletteTables } from "./native-texture-codec.js";
import { createNativeRawMemory } from "./native-raw-memory.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";

export const NATIVE_PALETTE_SOURCE = Object.freeze({
  bitmap: "\\Art\\palette.bmp", fallback: "\\Art\\pal.out", bitmapOffset: 54, bytes: 1024,
  module: "Petz 5.exe", language: 1033,
  bitmapType: "BMP", bitmapName: "PALETTE", bitmapSize: 1630,
  bitmapSha256: "067d5cf094baec943d741c2cf974be435bb8395f674be19e31b5611a60d8664e",
  paletteSha256: "38d7e3f37a1d86791117f7f8db2e41f8afeb2b85370ce3ea9a6ae0e7f0fcf8ce",
  fallbackType: "OUT", fallbackName: "PAL", fallbackSize: 4426,
  fallbackSha256: "92e99fe9d264441b0c9995a8845b2d4b4539cba875b0bd76cb978e6ed11d48ae",
});
export const NATIVE_PALETTE_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x450320, 0x45081a, "61b8d3aef8b8746bf273cb9e21130350690374bd68b84f6c07295e7ee4946f29"],
    [0x43dee0, 0x43def4, "407766c9a61cb910b7758b32ec939f69bc4ab9dba4a81aca2528d73cf6b51c81"],
    [0x43df00, 0x43df25, "f9f95aae7eaca0c03e2b45d3d5ec78b74cc0bf3b40c538cbab286a1b7b480cb5"],
    [0x464c00, 0x464ea8, "186baa083b14bbb142229ec6a9684a7c6b6a993d41eb269f052664133c2ca38c"],
  ],
});
const fail = detail => { throw new Error(`Native palette state requires ${detail}.`); };
const nil = value => value === null || value === 0;
function pointer(value) {
  if (value === undefined || typeof value === "boolean") fail("explicit platform pointer or null");
  return value;
}
function bytes(value, count) {
  if (!(value instanceof Uint8Array) || value.length < count) fail(`${count} source bytes`);
  return value;
}
function integer(value) {
  if (!Number.isInteger(value)) fail("integer platform result");
  return value;
}

// All are PE zero-fill storage, not an invented application color palette.
// Share ONE record across state factories and world consumers.
export function createNativePaletteGlobals() {
  return {
    global6626a8: null, global662cd8: new Uint8Array(1024),
    global663388: new Uint8Array(256), global66560c: null, global665618: null,
  };
}

// Reached palette slices only, not the entire display object constructor/dtor.
// getNativeApplicationPaletteSource(path, mode) supplies original file bytes,
// resolving XMemory's loose-file/resource-library lookup; null means open failed.
// It is NOT any currently decoded texture/BMP or AssetStore.breed_palette.
// Platform hooks below are synchronous, this=world; native API arguments/order
// are retained. GetSystemPaletteEntries/GetPaletteEntries write RGB+flags bytes;
// GetSysColor returns COLORREF (00BBGGRR); CreatePalette receives LOGPALETTE bytes.
// No handles, system colors, successful OS results or reference counts are faked.
export function createNativePaletteState(world, globals = createNativePaletteGlobals()) {
  const memory = createNativeRawMemory(world), destruction = createNativeMemoryDestruction(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const palette = () => bytes(globals.global662cd8, 1024);
  function color(index, colorref) {
    integer(colorref);
    palette().set([(colorref >>> 16) & 255, (colorref >>> 8) & 255, colorref & 255], index * 4);
  }
  function systemEntries(dc) {
    const explicit = world.getNativePaletteSystemEntriesScratch !== undefined;
    const output = explicit ? bytes(call("getNativePaletteSystemEntriesScratch", 1024), 1024) : new Uint8Array(1024);
    //4504be ignores the return value. Truecolor Windows returns0 but writes
    //all256 entries. A partial provider must preserve supplied automatic bytes.
    const count = call("getSystemPaletteEntries", dc, 0, 256, output);
    if (!explicit && count !== 256) fail("256 initialized system palette entries or explicit automatic storage");
    return output;
  }
  function loadSource() {
    const source = pointer(call("getNativeApplicationPaletteSource", NATIVE_PALETTE_SOURCE.bitmap, "rb"));
    if (!nil(source)) {
      palette().set(bytes(source, 1078).subarray(54, 1078));
      return;
    }
    const textBytes = call("getNativeApplicationPaletteSource", NATIVE_PALETTE_SOURCE.fallback, "rt");
    const lines = new TextDecoder("windows-1252").decode(bytes(textBytes, 1)).split(/\r?\n/);
    for (let index = 0; index < 256; index++) {
      // 45046d passes the line buffer+3 to sscanf("%x%x%x").
      const match = lines[index + 3]?.slice(3).match(/^\s*((?:0x)?[a-f0-9]+)\s+((?:0x)?[a-f0-9]+)\s+((?:0x)?[a-f0-9]+)/i);
      if (!match) fail("three header lines and 256 prefixed hexadecimal palette rows");
      palette().set([parseInt(match[3], 16) & 255, parseInt(match[2], 16) & 255,
        parseInt(match[1], 16) & 255], index * 4);
    }
  }
  function createPalette() {
    const dc = pointer(call("createIC", "DISPLAY", null, null, null));
    const depth = integer(call("getDeviceCaps", dc, 12));
    const shl = call("getShlGlobals");
    if (!shl || typeof shl !== "object") fail("shared ShlGlobals");
    shl.field298 = depth;
    loadSource();
    const system = systemEntries(dc);
    for (const index of [8, 9, 246, 247]) {
      palette().set([system[index * 4 + 2], system[index * 4 + 1], system[index * 4]], index * 4);
    }
    color(0, 0); color(255, 0xffffff);
    if (integer(call("getShlGlobals")?.field298) > 8) {
      const indices = [8, 9, 229, 230, 231, 232, 233, 234, 235, 236, 237, 238, 239, 240, 241, 242, 243, 246, 247, 255];
      for (let index = 0; index < 20; index++) color(indices[index], call("getSysColor", index));
    }
    color(243, call("getSysColor", 13));
    color(231, call("getSysColor", 4));
    call("deleteDC", dc);
    const log = new Uint8Array(1028), header = new DataView(log.buffer);
    header.setUint16(0, 0x300, true); header.setUint16(2, 256, true);
    const screen = pointer(call("getDC", null));
    const usage = integer(call("getSystemPaletteUse", screen));
    function entry(index) {
      const p = palette(), offset = index * 4;
      log.set([p[offset + 2], p[offset + 1], p[offset], 1], offset + 4);
    }
    if (usage === 2) {
      for (let index = 0; index < 256; index++) entry(index);
      log.set([0, 0, 0, 0], 4); log.set([255, 255, 255, 0], 1024);
    } else if (usage === 1) {
      const reserved = integer(call("getDeviceCaps", screen, 24));
      const half = Math.trunc(reserved / 2);
      if (half < 0 || half > 128) fail("in-bounds reserved system palette entries");
      log.set(systemEntries(screen), 4);
      for (let index = 0; index < half; index++) log[index * 4 + 7] = 0;
      for (let index = half; index < 256 - half; index++) entry(index);
      for (let index = 256 - half; index < 256; index++) log[index * 4 + 7] = 0;
    } else if (usage === 0) {
      const error = call("getLastError");
      call("reportNativePaletteDiagnostic", 0x63fa18, error);
    }
    call("releaseDC", null, screen);
    return usage === 1 || usage === 2 ? pointer(call("createPalette", log)) : null;
  }
  function ensurePalette() {
    if (nil(pointer(globals.global6626a8))) globals.global6626a8 = createPalette();
    return globals.global6626a8;
  }
  function releasePalette() {
    if (!nil(pointer(globals.global6626a8))) {
      call("deleteObject", globals.global6626a8);
      globals.global6626a8 = null;
    }
  }
  function updatePalette() {
    releasePalette();
    globals.global6626a8 = createPalette();
    return globals.global6626a8;
  }
  function initializeTables() {
    if (!nil(pointer(globals.global66560c))) return;
    const owner = pointer(call("allocateNativePetConstruction", 0x20));
    if (nil(owner)) fail("allocated XMemory receiver");
    globals.global665618 = memory.construct(owner, null);
    memory.allocate(globals.global665618, 4096, 0);
    globals.global66560c = memory.lock(globals.global665618, 0, 1);
    const lookup = bytes(globals.global66560c, 4096);
    const tables = createNativeBitmapPaletteTables(palette());
    lookup.set(tables.lookup);
    bytes(globals.global663388, 256).set(tables.colorMap);
  }
  function releaseTables() {
    if (!nil(pointer(globals.global665618))) {
      memory.unlock(globals.global665618);
      if (!nil(pointer(globals.global665618))) {
        destruction.deleteMemory(globals.global665618, 1);
        globals.global665618 = null;
      }
      globals.global66560c = null;
    }
  }
  const services = {
    getNativeBitmapDibPalette: () => palette(),
    getNativeBitmapPaletteLookup: () => globals.global66560c,
    getNativeBitmapColorMap: () => globals.global663388,
    getNativeTextureSpritePaletteEntries: (handle, first, count, output) =>
      call("getPaletteEntries", handle, first, count, output),
    get nativeTextureSpritePalette() { return globals.global6626a8; },
  };
  return { globals, services, createPalette, ensurePalette, updatePalette, releasePalette, initializeTables, releaseTables };
}

// Preserve the live handle getter; Object.assign/spread would snapshot it.
export function installNativePaletteServices(world, state) {
  Object.defineProperties(world, Object.getOwnPropertyDescriptors(state.services));
  return state;
}
