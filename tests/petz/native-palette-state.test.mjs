import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativePaletteGlobals, createNativePaletteState, installNativePaletteServices,
  NATIVE_PALETTE_SOURCE } from "../../web/petz/native-palette-state.js";
import { createNativeBitmapPaletteTables } from "../../web/petz/native-texture-codec.js";

function fixture(depth = 24, usage = 2) {
  const globals = createNativePaletteGlobals(), events = [], shl = { field298: 0 };
  const bmp = new Uint8Array(1078), system = new Uint8Array(1024), handles = [];
  for (let i = 0; i < 256; i++) {
    bmp.set([i, (i + 20) & 255, (i + 70) & 255, 197], 54 + i * 4);
    system.set([(i + 30) & 255, (i + 50) & 255, (i + 90) & 255, 99], i * 4);
  }
  const ic = { kind: "test information context" }, screen = { kind: "test screen context" };
  const world = {
    getShlGlobals: () => shl,
    createIC(driver, device, output, init) {
      assert.deepEqual([driver, device, output, init], ["DISPLAY", null, null, null]); return ic;
    },
    getDeviceCaps(dc, index) { assert.equal(index, dc === ic ? 12 : 24); return dc === ic ? depth : 20; },
    getNativeApplicationPaletteSource(path, mode) {
      events.push(["source", path, mode]); return bmp;
    },
    getSystemPaletteEntries(dc, first, count, output) {
      assert.equal(first, 0); assert.equal(count, 256); output.set(system); return 256;
    },
    getSysColor(index) { events.push(["sys", index]); return 0x110000 + index * 0x101; },
    deleteDC(dc) { assert.equal(dc, ic); events.push(["deleteDC"]); },
    getDC(window) { assert.equal(window, null); return screen; },
    getSystemPaletteUse(dc) { assert.equal(dc, screen); return usage; },
    releaseDC(window, dc) { assert.equal(window, null); assert.equal(dc, screen); events.push(["releaseDC"]); },
    createPalette(log) {
      assert.equal(this, world);
      const handle = { testOnlyLog: log.slice(), deleted: false };
      handles.push(handle); events.push(["createPalette"]); return handle;
    },
    deleteObject(handle) { assert.equal(handle.deleted, false); handle.deleted = true; events.push(["deleteObject"]); return 1; },
    getPaletteEntries(handle, first, count, output) {
      output.set(handle.testOnlyLog.subarray(4 + first * 4, 4 + (first + count) * 4)); return count;
    },
    allocateNativePetConstruction(size) { assert.equal(size, 32); return {}; },
    updateInitGasGuage(value) { assert.equal(value, shl); events.push(["gauge"]); },
    globalAlloc(flags, size) { assert.equal(flags, 0x2002); return { data: new Uint8Array(size) }; },
    globalLock(handle) { return handle.data; },
    globalUnlock() { events.push(["unlock"]); },
    globalFree(handle) { handle.data = null; events.push(["globalFree"]); },
    freeRawMemoryObject(owner) { owner.deleted = true; events.push(["freeOwner"]); },
  };
  const state = createNativePaletteState(world, globals);
  installNativePaletteServices(world, state);
  return { world, state, globals, events, shl, bmp, system, handles };
}
const quad = (palette, index) => [...palette.subarray(index * 4, index * 4 + 4)];

test("verified zero-fill globals remain uninitialized until explicit setup", () => {
  const state = createNativePaletteState({});
  assert.equal(state.services.nativeTextureSpritePalette, null);
  assert.equal(state.services.getNativeBitmapPaletteLookup(), null);
  assert.ok(state.services.getNativeBitmapDibPalette().every(v => v === 0));
  assert.throws(() => state.ensurePalette(), /createIC/);
});
test("application file +54, BGR reserved byte retention, highcolor COLORREF patches and logical RGB order", () => {
  const f = fixture(), handle = f.state.ensurePalette(), p = f.globals.global662cd8;
  assert.equal(f.shl.field298, 24);
  assert.deepEqual(f.events[0], ["source", NATIVE_PALETTE_SOURCE.bitmap, "rb"]);
  assert.deepEqual(quad(p, 40), [40, 60, 110, 197]);
  assert.deepEqual(quad(p, 0), [0, 0, 0, 197]);
  assert.deepEqual(quad(p, 8), [17, 0, 0, 197]);
  assert.deepEqual(quad(p, 255), [17, 19, 19, 197]);
  assert.deepEqual(quad(p, 243), [17, 13, 13, 197]);
  assert.deepEqual(quad(p, 231), [17, 4, 4, 197]);
  assert.deepEqual([...handle.testOnlyLog.subarray(0, 8)], [0, 3, 0, 1, 0, 0, 0, 0]);
  assert.deepEqual([...handle.testOnlyLog.subarray(1024)], [255, 255, 255, 0]);
  assert.deepEqual([...handle.testOnlyLog.subarray(164, 168)], [110, 60, 40, 1]);
  assert.ok(f.events.findIndex(e => e[0] === "releaseDC") < f.events.findIndex(e => e[0] === "createPalette"));
  assert.equal(f.world.nativeTextureSpritePalette, handle);
  assert.equal(f.state.ensurePalette(), handle); assert.equal(f.handles.length, 1);
  assert.equal(f.world.getNativeBitmapDibPalette(), p);
});
test("8-bit palette keeps system indices8,9,246,247 and SYSPAL_STATIC reserved edges", () => {
  const f = fixture(8, 1), handle = f.state.ensurePalette(), p = f.globals.global662cd8;
  for (const i of [8, 9, 246, 247]) {
    const [r, g, b] = quad(f.system, i);
    assert.deepEqual(quad(p, i), [b, g, r, 197]);
  }
  assert.deepEqual(f.events.filter(e => e[0] === "sys"), [["sys", 13], ["sys", 4]]);
  assert.deepEqual([...handle.testOnlyLog.subarray(4, 8)], [30, 50, 90, 0]);
  assert.deepEqual([...handle.testOnlyLog.subarray(44, 48)], [80, 30, 10, 1]);
  assert.deepEqual([...handle.testOnlyLog.subarray(1024)], [29, 49, 89, 0]);
});
test("lookup is shared once-only XMemory; palette update does not regenerate it; release preserves static bytes", () => {
  const f = fixture(), first = f.state.ensurePalette();
  f.state.initializeTables();
  const lookup = f.world.getNativeBitmapPaletteLookup(), owner = f.globals.global665618;
  assert.equal(owner.fieldc, 1);
  const expected = createNativeBitmapPaletteTables(f.globals.global662cd8);
  assert.deepEqual(lookup, expected.lookup);
  assert.deepEqual(f.world.getNativeBitmapColorMap(), expected.colorMap);
  lookup[0] = 211;
  const secondState = createNativePaletteState(f.world, f.globals);
  secondState.initializeTables();
  assert.equal(f.globals.global665618, owner); assert.equal(lookup[0], 211);
  const next = secondState.updatePalette();
  assert.equal(first.deleted, true); assert.equal(f.world.nativeTextureSpritePalette, next);
  assert.equal(f.world.getNativeBitmapPaletteLookup(), lookup); assert.equal(lookup[0], 211);
  const output = new Uint8Array(4);
  assert.equal(f.world.getNativeTextureSpritePaletteEntries(next, 40, 1, output), 1);
  assert.deepEqual([...output], [110, 60, 40, 1]);
  secondState.releaseTables(); secondState.releasePalette();
  assert.equal(owner.deleted, true); assert.equal(owner.fieldc, 0);
  assert.equal(f.globals.global665618, null); assert.equal(f.globals.global66560c, null);
  assert.equal(f.world.nativeTextureSpritePalette, null);
  assert.deepEqual(f.events.slice(-4), [["unlock"], ["globalFree"], ["freeOwner"], ["deleteObject"]]);
  assert.deepEqual(quad(f.globals.global662cd8, 40), [40, 60, 110, 197]);
  assert.deepEqual(f.world.getNativeBitmapColorMap(), expected.colorMap);
});
test("pal.out fallback skips three headers and three-character prefix, retains reserved bytes", () => {
  const f = fixture(8);
  f.globals.global662cd8.fill(77);
  f.world.getNativeApplicationPaletteSource = (path, mode) => {
    if (path === NATIVE_PALETTE_SOURCE.bitmap) { assert.equal(mode, "rb"); return null; }
    assert.equal(path, NATIVE_PALETTE_SOURCE.fallback); assert.equal(mode, "rt");
    return new TextEncoder().encode(["header", "header", "header",
      ...Array(256).fill("xxx12 34 56")].join("\r\n"));
  };
  f.state.ensurePalette();
  assert.deepEqual(quad(f.globals.global662cd8, 100), [0x56, 0x34, 0x12, 77]);
});
test("failed CreatePalette remains null and retries; missing callbacks and async are not successful noops", () => {
  const f = fixture();
  f.world.createPalette = () => null;
  assert.equal(f.state.ensurePalette(), null); assert.equal(f.state.ensurePalette(), null);
  assert.equal(f.events.filter(e => e[0] === "source").length, 2);
  f.world.createIC = async () => ({});
  assert.throws(() => f.state.ensurePalette(), /synchronous createIC/);
  const other = fixture(); delete other.world.getSysColor;
  assert.throws(() => other.state.ensurePalette(), /getSysColor/);
});
test("SYSPAL_ERROR returns null after actual diagnostic and ReleaseDC, never CreatePalette", () => {
  const f = fixture(24, 0);
  f.world.getLastError = () => 5;
  f.world.reportNativePaletteDiagnostic = (...args) => f.events.push(["diagnostic", ...args]);
  assert.equal(f.state.ensurePalette(), null);
  assert.deepEqual(f.events.slice(-2), [["diagnostic", 0x63fa18, 5], ["releaseDC"]]);
  assert.equal(f.handles.length, 0);
});
test("incomplete system palette output is explicit, not zero-filled invented colors", () => {
  const f = fixture();
  f.world.getSystemPaletteEntries = () => 0;
  assert.throws(() => f.state.ensurePalette(), /256 initialized system palette entries/);
});
test("installed executable BMP/PALETTE and OUT/PAL both feed the application state", {
  skip: !process.env.PETZ_GAME_DIR,
}, () => {
  const executable = readFileSync(join(process.env.PETZ_GAME_DIR, "Petz 5.exe"));
  const digest = bytes => createHash("sha256").update(bytes).digest("hex");
  assert.equal(digest(executable), "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab");
  const original = executable.subarray(8233768, 8233768 + 1630);
  const fallback = executable.subarray(8235400, 8235400 + 4426);
  assert.equal(digest(original), NATIVE_PALETTE_SOURCE.bitmapSha256);
  assert.equal(digest(fallback), NATIVE_PALETTE_SOURCE.fallbackSha256);
  for (const useFallback of [false, true]) {
    const f = fixture(8);
    f.world.getNativeApplicationPaletteSource = path =>
      path === NATIVE_PALETTE_SOURCE.bitmap ? (useFallback ? null : original) : fallback;
    f.state.ensurePalette(); f.state.initializeTables();
    for (let index = 10; index < 229; index++) {
      const expected = useFallback
        ? fallback.toString("ascii").split(/\r?\n/)[index + 3].slice(3).split(" ").slice(0, 3).map(s => parseInt(s, 16)).reverse()
        : [...original.subarray(54 + index * 4, 57 + index * 4)];
      assert.deepEqual(quad(f.globals.global662cd8, index).slice(0, 3), expected);
    }
    assert.equal(f.world.getNativeBitmapPaletteLookup().length, 4096);
  }
});
