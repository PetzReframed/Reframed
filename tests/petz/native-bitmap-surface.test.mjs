import test from "node:test";
import assert from "node:assert/strict";
import { createNativeBitmapSurface, NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE } from "../../web/petz/native-bitmap-surface.js";
import { createNativeTextureCodec } from "../../web/petz/native-texture-codec.js";
import { NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE as bitmapVtable } from "../../web/petz/native-texture-bitmap.js";

function sprite(bits, pixels, first = 0, count = 1, offset = 0) {
  const descriptors = new Uint8Array(24);
  new DataView(descriptors.buffer).setUint32(12, offset, true);
  return { field0: bits, field8: pixels, field14: first, field18: descriptors, field1c: count };
}
function fixture(bits = 8, width = 4, height = 1, row = [1, 2, 3, 4]) {
  const stride = ((width * bits / 8) + 3) & ~3, start = bits === 8 ? 1078 : 54;
  const bytes = new Uint8Array(start + stride * height), header = new DataView(bytes.buffer);
  header.setUint32(14, 40, true); header.setInt32(18, width, true); header.setInt32(22, height, true);
  header.setUint16(26, 1, true); header.setUint16(28, bits, true);
  const palette = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) palette.set([i, i, i, 0], i * 4);
  if (bits === 8) bytes.set(palette, 54);
  for (let y = 0; y < height; y++) bytes.set(row, start + y * stride);
  const events = [], input = { field18: bytes, field4: null, fieldc: 0, field8: bytes.length };
  const bitmap = { field8: bitmapVtable, field4: null, fieldc: 2, field11c: { fieldc: null } };
  const world = {
    getShlGlobals: () => ({ field298: bits }),
    updateInitGasGuage() {},
    globalAlloc(flags, size) { events.push(["globalAlloc", size]); return new Uint8Array(size).fill(0xcc); },
    globalLock(handle) { return handle; },
    globalUnlock() { events.push(["globalUnlock"]); },
    globalFree() { events.push(["globalFree"]); },
    allocateNativePetConstruction(size) { events.push(["allocate", size]); return new Uint8Array(size).fill(0xee); },
    freeNativePetConstruction(value) { events.push(["free", value]); },
    getNativeBitmapDibPalette: () => palette,
    getNativeBitmapPaletteLookup: () => new Uint8Array(4096).fill(71),
    getNativeBitmapColorMap: () => Uint8Array.from({ length: 256 }, (_, i) => i),
    getNativeBitmapStride() { assert.fail("codec does not call a stride virtual"); },
    allocateNativeBitmapSurface() { assert.fail("codec does not call an allocation virtual"); },
  };
  return { world, bitmap, input, events, api: createNativeTextureCodec(world) };
}

test("known secondary-vtable identity, DIB pixels alias and release is a kind-independent RET", () => {
  assert.equal(bitmapVtable, NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE);
  const f = fixture(), api = createNativeBitmapSurface(f.world), pixels = new Uint8Array([1, 2]);
  f.bitmap.field11c.fieldc = pixels; f.bitmap.field11c.field8 = 16;
  assert.equal(api.lock(f.bitmap), pixels); assert.equal(api.depth(f.bitmap), 16);
  f.bitmap.fieldc = 99;
  assert.equal(api.lock(f.bitmap), null); assert.equal(api.depth(f.bitmap), 0);
  assert.equal(api.unlock(f.bitmap), undefined);
});
test("sprite frame-zero selection chooses last zero start; descriptor+12 aliases shared bytes", () => {
  const bytes = new Uint8Array([10, 11, 12, 13]), selected = sprite(24, bytes, 0, 1, 2);
  const bitmap = { fieldc: 1, field148: { field84: [sprite(8, new Uint8Array(1)), selected,
    sprite(32, new Uint8Array(1), 2)], field88: 3 } };
  const api = createNativeBitmapSurface({});
  assert.equal(api.depth(bitmap), 24);
  const output = api.lock(bitmap);
  assert.deepEqual([...output], [12, 13]); output[0] = 99;
  assert.equal(bytes[2], 99);
});
test("unsigned sprite end wrap rejects zero; negative relative frame fails43a940 but depth still exists", () => {
  const item = sprite(32, new Uint8Array(4), 1, 1), bitmap = { fieldc: 1, field148: { field84: [item], field88: 1 } };
  const api = createNativeBitmapSurface({});
  assert.equal(api.depth(bitmap), 32); assert.equal(api.lock(bitmap), null);
  item.field14 = 0xffffffff;
  assert.equal(api.depth(bitmap), 0); assert.equal(api.lock(bitmap), null);
  item.field14 = 0; item.field1c = 1; item.field18[15] = 0xff;
  assert.throws(() => api.lock(bitmap), /in-bounds sprite pixel pointer/);
});
test("zero sprite count still reads entry0 as native does, rather than inventing an empty-array fast path", () => {
  const api = createNativeBitmapSurface({});
  assert.throws(() => api.depth({ fieldc: 1, field148: { field84: [], field88: 0 } }), /allocated bitmap sprite entry/);
  assert.equal(api.depth({ fieldc: 1, field148: { field84: [sprite(8, new Uint8Array(1))], field88: 0 } }), 8);
});
test("sprite null base plus zero descriptor offset remains a native null pointer", () => {
  const bitmap = { fieldc: 1, field148: { field84: [sprite(8, null)], field88: 1 } };
  assert.equal(createNativeBitmapSurface({}).lock(bitmap), null);
});
test("indexed crop directly allocates DIB but reentrant allocator kind1 publishes to shared sprite pixels", () => {
  const f = fixture(), output = new Uint8Array(6).fill(90), old = new Uint8Array([77]);
  f.bitmap.field11c.fieldc = old;
  f.bitmap.field148 = { field84: [sprite(8, output, 0, 1, 2)], field88: 1 };
  f.world.allocateNativePetConstruction = size => {
    f.events.push(["allocate", size]); f.bitmap.fieldc = 1; return new Uint8Array(size).fill(0xee);
  };
  f.world.unlockNativeBitmapPixels = function(bitmap) {
    assert.equal(this, f.world); assert.equal(bitmap, f.bitmap); f.events.push(["release"]);
  };
  f.api.decode(f.bitmap, f.input, 250, 1);
  assert.deepEqual([...output], [90, 90, 1, 2, 3, 4]);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [0, 0, 0, 0]);
  assert.deepEqual(f.events.filter(e => e[0] === "free"), [["free", old]]);
  assert.ok(f.events.findIndex(e => e[0] === "release") < f.events.findIndex(e => e[0] === "globalFree"));
  assert.equal(f.bitmap.field148.field84[0].field8, output);
});
test("no-transparency indexed branch writes DIB directly, skips pixel lock, still calls release", () => {
  const f = fixture(); f.bitmap.fieldc = 1;
  f.world.lockNativeBitmapPixels = () => assert.fail("no pixel virtual on no-crop path");
  let released = 0; f.world.unlockNativeBitmapPixels = () => released++;
  f.api.decode(f.bitmap, f.input, -1, 1);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [1, 2, 3, 4]); assert.equal(released, 1);
});
test("empty cropped image still calls both virtuals and accepts null pixels when no bytes are copied", () => {
  const f = fixture(8, 4, 1, [250, 250, 250, 250]), calls = [];
  f.world.lockNativeBitmapPixels = () => { calls.push("lock"); return null; };
  f.world.unlockNativeBitmapPixels = () => calls.push("release");
  f.api.decode(f.bitmap, f.input);
  assert.deepEqual(calls, ["lock", "release"]); assert.equal(f.bitmap.field11c.fieldc.length, 0);
});
test("same-depth highcolor writes sprite storage, retains input lock and never releases destination", () => {
  const row = Array.from({ length: 12 }, (_, i) => i + 1), f = fixture(24, 4, 1, row);
  const output = new Uint8Array(12);
  f.bitmap.fieldc = 1; f.bitmap.field148 = { field84: [sprite(24, output)], field88: 1 };
  f.world.unlockNativeBitmapPixels = () => assert.fail("437d20 retains destination");
  f.api.decode(f.bitmap, f.input);
  assert.deepEqual([...output], row); assert.ok(f.bitmap.field11c.fieldc.every(v => v === 0));
  assert.equal(f.input.fieldc, 1);
});
test("highcolor indexed sprite uses source-width destination stride, not sprite bounds", () => {
  const f = fixture(24, 4, 2, Array(12).fill(1)), output = new Uint8Array(8);
  f.bitmap.fieldc = 1; f.bitmap.field148 = { field84: [sprite(8, output)], field88: 1 };
  f.api.decode(f.bitmap, f.input);
  assert.deepEqual([...output], Array(8).fill(71)); assert.equal(f.bitmap.field11c.field8, 24);
});
test("differing display depth resolves sprite pixels then live depth after scratch conversion", () => {
  const f = fixture(32, 2, 1, [255, 0, 0, 255, 0, 255, 0, 255]), output = new Uint8Array(4);
  f.world.getShlGlobals = () => ({ field298: 16 });
  f.bitmap.fieldc = 1; f.bitmap.field148 = { field84: [sprite(16, output)], field88: 1 };
  f.api.decode(f.bitmap, f.input);
  assert.deepEqual([...output], [31, 0, 224, 3]);
  assert.ok(f.bitmap.field11c.fieldc.every(v => v === 0));
});
test("differing-depth pixel callback can change kind; destination pointer stays captured but stride reloads kind", () => {
  const f = fixture(32, 2, 2, [255, 0, 0, 255, 0, 255, 0, 255]);
  f.world.getShlGlobals = () => ({ field298: 16 });
  f.bitmap.field148 = { field84: [sprite(16, new Uint8Array(8).fill(90))], field88: 1 };
  f.world.lockNativeBitmapPixels = () => {
    const captured = f.bitmap.field11c.fieldc;
    f.bitmap.fieldc = 1;
    return captured;
  };
  f.api.decode(f.bitmap, f.input);
  assert.deepEqual([...f.bitmap.field11c.fieldc], [31, 0, 224, 3, 31, 0, 224, 3, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.ok(f.bitmap.field148.field84[0].field8.every(v => v === 90));
});
for (const bits of [16, 32]) {
  test(`same-depth${bits} snapshots input before first pixel virtual and re-locks before masking`, () => {
    const row = bits === 16 ? [255, 255, 255, 255] : Array(8).fill(255);
    const f = fixture(bits, 2, 1, row), first = new Uint8Array(row.length), second = new Uint8Array(row);
    let calls = 0;
    f.world.lockNativeBitmapPixels = function(bitmap) {
      assert.equal(this, f.world); assert.equal(bitmap, f.bitmap);
      if (++calls === 1) { f.input.field4 = new Uint8Array(f.input.field18.length); return first; }
      return second;
    };
    f.api.decode(f.bitmap, f.input);
    assert.equal(calls, 2); assert.deepEqual([...first], row);
    assert.deepEqual([...second], bits === 16 ? [255, 127, 255, 127] : [255, 255, 255, 0, 255, 255, 255, 0]);
  });
}
test("foreign vtables require explicit synchronous virtuals; direct depth does not invent a virtual", () => {
  const f = fixture(); f.bitmap.field8 = { address: 123 };
  assert.throws(() => f.api.decode(f.bitmap, f.input), /lockNativeBitmapPixels/);
  const api = createNativeBitmapSurface({ lockNativeBitmapPixels: () => Promise.resolve(null) });
  assert.throws(() => api.lock(f.bitmap), /synchronous lockNativeBitmapPixels/);
  f.bitmap.fieldc = 2; f.bitmap.field11c.field8 = 24;
  assert.equal(api.depth(f.bitmap), 24);
  assert.throws(() => api.unlock(f.bitmap), /unlockNativeBitmapPixels/);
});
test("indexed release reloads a vtable changed by the pixel virtual after writing captured pixels", () => {
  const f = fixture(), output = new Uint8Array(4);
  f.world.lockNativeBitmapPixels = () => { f.bitmap.field8 = {}; return output; };
  assert.throws(() => f.api.decode(f.bitmap, f.input), /unlockNativeBitmapPixels/);
  assert.deepEqual([...output], [1, 2, 3, 4]);
  assert.equal(f.events.filter(e => e[0] === "globalFree").length, 0);
});
