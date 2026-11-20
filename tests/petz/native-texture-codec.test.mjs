import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createNativeTextureCodec, createNativeBitmapPaletteTables } from "../../web/petz/native-texture-codec.js";

function fixture(file) {
  const events = [], palette = new Uint8Array(1024), lookup = new Uint8Array(4096).fill(17);
  const colorMap = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0; i < 256; i++) palette.set([i, i, i, 0], i * 4);
  const input = { field18: file, field4: null, fieldc: 0, field8: file.length };
  const bitmap = { field4: null, fieldc: 2, field11c: { fieldc: null } }, errorState = {};
  const world = {
    getShlGlobals() { return null; },
    globalAlloc(flags, size) { events.push(["globalAlloc", flags, size]); return new Uint8Array(size).fill(0xcc); },
    globalLock(handle) { events.push(["lock", handle]); return handle; },
    globalUnlock(handle) { events.push(["unlock", handle]); },
    globalFree(handle) { events.push(["globalFree", handle]); },
    allocateNativePetConstruction(size) { events.push(["allocate", size]); return new Uint8Array(size).fill(0xee); },
    freeNativePetConstruction(value) { events.push(["free", value]); },
    getNativeBitmapDibPalette() { assert.equal(this, world); return palette; },
    getNativeBitmapPaletteLookup() { assert.equal(this, world); return lookup; },
    getNativeBitmapColorMap() { assert.equal(this, world); return colorMap; },
    getRawMemoryErrorState() { return errorState; },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
  };
  return { world, input, bitmap, events, palette, lookup, colorMap, errorState, api: createNativeTextureCodec(world) };
}
function bmp(width, height, rows, bits = 8) {
  const stride = (width * bits / 8 + 3) & ~3, start = bits === 8 ? 1078 : 54;
  const file = new Uint8Array(start + stride * Math.abs(height)), view = new DataView(file.buffer);
  view.setUint16(0, 0x4d42, true); view.setUint32(10, 9999, true); view.setUint32(14, 40, true);
  view.setInt32(18, width, true); view.setInt32(22, height, true); view.setUint16(26, 1, true);
  view.setUint16(28, bits, true); view.setUint32(30, 999, true);
  if (bits === 8) for (let i = 0; i < 256; i++) file.set([i, i, i, 231], 54 + i * 4);
  rows.forEach((row, y) => file.set(row, start + y * stride));
  return file;
}
test("8-bit same palette preserves indices except0/255; mapping is nibble BGR, ignores alpha/signature/offset/compression", () => {
  const file = bmp(4, 2, [[1, 2, 0, 255], [3, 4, 5, 6]]), f = fixture(file);
  file[0] = 0; file[1] = 0;
  file.set([0x23, 0x45, 0x67, 19], 54 + 2 * 4);
  f.lookup[0x246] = 79;
  f.api.decode(f.bitmap, f.input, -1, 1);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1, 79, 17, 17, 3, 4, 5, 6]);
  assert.deepEqual([f.bitmap.field11c.field4, f.bitmap.field11c.field0, f.bitmap.field11c.field8,
    f.bitmap.field11c.field20, f.bitmap.field11c.field21], [4, 2, 8, 1, 0]);
  assert.equal(f.input.fieldc, 0);
  assert.deepEqual(f.events.filter(e => e[0] === "globalAlloc"), [["globalAlloc", 0x2002, 18]]);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate"), [["allocate", 8]]);
  assert.equal(f.events.filter(e => e[0] === "globalFree").length, 1);
});
test("palette mismatch fallback remains live per pixel", () => {
  const f = fixture(bmp(4, 1, [[0, 0, 0, 0]])); let calls = 0;
  f.world.getNativeBitmapPaletteLookup = () => { f.lookup[0] = ++calls; return f.lookup; };
  f.api.decode(f.bitmap, f.input, -1, 1);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1, 2, 3, 4]);
});
test("padding is converted too before crop fills it with mapped transparency", () => {
  const f = fixture(bmp(3, 2, [[1, 2, 3, 0], [4, 5, 6, 0]]));
  f.colorMap[250] = 249;
  f.api.decode(f.bitmap, f.input, 250, 1);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1, 2, 3, 249, 4, 5, 6, 249]);
});
test("crop strips whole transparent rows/columns but copies aligned bytes across original row boundary", () => {
  const f = fixture(bmp(8, 4, [[250,250,250,250,250,250,250,250], [250,1,2,3,4,5,250,250],
    [250,6,7,8,10,11,250,250], [250,250,250,250,250,250,250,250]]));
  f.api.decode(f.bitmap, f.input, 250, 1);
  assert.deepEqual([f.bitmap.field11c.field4, f.bitmap.field11c.field0], [8, 2]);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1,2,3,4,5,250,250,250,6,7,8,10,11,250,250,250]);
  for (const field of ["field10", "field14", "field18", "field1c"]) assert.equal(f.bitmap.field11c[field], 0);
});
test("all-transparent image publishes zero-sized initialized DIB; sentinel resides size+2", () => {
  const f = fixture(bmp(4, 2, [[250,250,250,250], [250,250,250,250]]));
  f.api.decode(f.bitmap, f.input, 250, 1);
  assert.deepEqual([f.bitmap.field11c.field4, f.bitmap.field11c.field0, f.bitmap.field11c.fieldc.length], [0, 0, 0]);
  assert.equal(f.events.find(e => e[0] === "globalFree")[1][10], 251);
});
test("transparent0/8/9/255 use native special-index substitutions", () => {
  for (const [transparent, special] of [[0,245], [8,7], [9,248], [255,244]]) {
    const f = fixture(bmp(3, 1, [[1,2,3,4]])); f.colorMap[special] = 199;
    f.api.decode(f.bitmap, f.input, transparent, 1);
    assert.deepEqual([...f.bitmap.field11c.fieldc], [1,2,3,199]);
  }
});
test("native invalid planes error9 unlocks input, reports diagnostic, destroys scratch, preserves old DIB", () => {
  const f = fixture(bmp(4, 1, [[1,2,3,4]])), old = new Uint8Array([92]);
  f.bitmap.field11c.fieldc = old; new DataView(f.input.field18.buffer).setUint16(26, 2, true);
  assert.throws(() => f.api.decode(f.bitmap, f.input, 250, 1), e => e.nativeCode === 9 && e.parameter === "(Not 8 bit art)");
  assert.equal(f.input.fieldc, 0); assert.equal(f.bitmap.field11c.fieldc, old);
  assert.deepEqual(f.events.filter(e => e[0] === "diagnostic"), [["diagnostic", 0x63ac58, 0x63e1c0, 0x128, 9]]);
  assert.equal(f.events.filter(e => e[0] === "globalFree").length, 1);
});
test("unsupported low bit depth reaches native9 rather than invented decoder", () => {
  const f = fixture(bmp(4, 1, [[1,2,3,4]])); new DataView(f.input.field18.buffer).setUint16(28, 4, true);
  assert.throws(() => f.api.decode(f.bitmap, f.input, 250, 1), e => e.nativeCode === 9);
});
test("truncated header keeps already-held native lock and does not invent native error cleanup", () => {
  const f = fixture(new Uint8Array(4));
  assert.throws(() => f.api.decode(f.bitmap, f.input, 250, 1), /in-bounds native byte pointer/);
  assert.equal(f.input.fieldc, 1); assert.equal(f.events.filter(e => e[0] === "globalFree").length, 0);
});
test("DIB replacement resets before free and source output allocation is explicitly zeroed", () => {
  const f = fixture(bmp(4, 1, [[1,2,3,4]])), old = new Uint8Array(1);
  f.bitmap.field11c.fieldc = old; f.bitmap.field11c.field20 = 1;
  f.world.freeNativePetConstruction = value => { assert.equal(value, old); assert.equal(f.bitmap.field11c.field20, 0); };
  f.api.decode(f.bitmap, f.input, -1, 1);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1,2,3,4]);
});
for (const [bits, row, expected] of [[16,[255,255,0,128],[255,127,0,0]], [24,[1,2,3,4,5,6,7,8,9,10,11,12],[1,2,3,4,5,6,7,8,9,10,11,12]],
  [32,[1,2,3,255,4,5,6,254],[1,2,3,0,4,5,6,0]]]) {
  test(`same-display-depth437d20 bits${bits} keeps storage rows, masks unused high bits, retains source lock`, () => {
    const f = fixture(bmp(bits === 24 ? 4 : 2, 1, [row], bits));
    f.world.getShlGlobals = () => ({ field298: bits }); f.world.updateInitGasGuage = () => {};
    f.api.decode(f.bitmap, f.input, 250, 1);
    assert.deepEqual([...f.bitmap.field11c.fieldc], expected); assert.equal(f.input.fieldc, 1);
  });
}
test("differing display depth writes BGR while retaining source depth and native scratch padding", () => {
  const f = fixture(bmp(2, 1, [[1,2,3,4,5,6,7,8]], 32));
  f.world.getShlGlobals = () => ({ field298: 24 }); f.world.updateInitGasGuage = () => {};
  f.api.decode(f.bitmap, f.input, 250, 1);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1,2,3,5,6,7,0xcc,0xcc]);
  assert.equal(f.bitmap.field11c.field8, 32); assert.equal(f.input.fieldc, 1);
});
test("forcePalette0 exact-palette precheck retains an extra lock when all colors match", () => {
  const f = fixture(bmp(4, 1, [[1,2,3,4]]));
  f.world.getShlGlobals = () => ({ field298: 32 }); f.world.updateInitGasGuage = () => {};
  f.api.decode(f.bitmap, f.input, -1, 0);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1,2,3,4]); assert.equal(f.input.fieldc, 1);
});
test("palette table464c00 nearest first-tie search, reserved overrides and identity10..149", () => {
  const palette = new Uint8Array(1024).fill(0);
  palette.set([17,34,51,0], 30 * 4); palette.set([17,34,51,0], 31 * 4);
  const { lookup, colorMap } = createNativeBitmapPaletteTables(palette);
  assert.equal(lookup[0x123], 30); assert.equal(lookup[0], 247);
  assert.equal(colorMap[30], 30); assert.equal(colorMap[31], 31);
  assert.equal(colorMap[149], 149); assert.equal(colorMap[150], 247); assert.equal(colorMap[255], 247);
});
test("missing and asynchronous palette services fail explicitly, never publish successful empty pixels", () => {
  for (const missing of [true, false]) {
    const f = fixture(bmp(4, 1, [[0,0,0,0]]));
    if (missing) delete f.world.getNativeBitmapPaletteLookup;
    else f.world.getNativeBitmapPaletteLookup = async () => f.lookup;
    assert.throws(() => f.api.decode(f.bitmap, f.input, 250, 1), /getNativeBitmapPaletteLookup/);
    assert.equal(f.bitmap.field11c.fieldc, null);
  }
});
test("zero-sized DIB allocation may return NULL without dereferencing it", () => {
  const f = fixture(bmp(4, 1, [[250,250,250,250]]));
  f.world.allocateNativePetConstruction = size => { assert.equal(size, 0); return null; };
  f.api.decode(f.bitmap, f.input, 250, 1);
  assert.equal(f.bitmap.field11c.fieldc, null); assert.equal(f.bitmap.field11c.field20, 1);
});
test("installed Autumn8-bit source decodes to pinned indexed output with source palette explicitly installed",
  { skip: !process.env.PETZ_GAME_DIR }, () => {
    const file = new Uint8Array(readFileSync(join(process.env.PETZ_GAME_DIR, "Resource", "Wallpaper", "Autumn.bmp")));
    const hash = value => createHash("sha256").update(value).digest("hex");
    assert.equal(hash(file), "3e1470b33609a4e2a1c8257313abb53013833521d28e47813a12d53399a3123c");
    const f = fixture(file); f.palette.set(file.subarray(54, 1078));
    const tables = createNativeBitmapPaletteTables(f.palette);
    f.lookup.set(tables.lookup); f.colorMap.set(tables.colorMap);
    f.api.decode(f.bitmap, f.input, 250, 1);
    assert.deepEqual([f.bitmap.field11c.field4, f.bitmap.field11c.field0, f.bitmap.field11c.field8], [128,128,8]);
    assert.equal(hash(f.bitmap.field11c.fieldc), "c3855021952796e03b8724eca795d3551038f364899354a95282e51a8e9afa1a");
    assert.deepEqual([...f.bitmap.field11c.fieldc.subarray(0,16)], [168,45,45,46,46,46,46,46,46,46,46,46,46,46,46,46]);
    assert.equal(f.input.fieldc, 0);
  });
