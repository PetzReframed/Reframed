import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureDrawing } from "../../web/petz/native-texture-drawing.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE } from "../../web/petz/native-texture-ownership.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

const rect = (x, y, right, bottom) => ({ field0: x, field4: y, field8: right, fieldc: bottom });
function fixture(depth = 24, width = 2, height = 2) {
  const events = [], destination = new Uint8Array(256).fill(0xee), surface = { field0: {} };
  const dib = { field20: 1, field0: height, field4: width, field8: depth,
    fieldc: Uint8Array.from({ length: 128 }, (_, i) => i + 1) };
  const world = {
    lockNativeTexturePixels(value) { assert.equal(this, world); assert.equal(value, surface); events.push("lock"); return destination; },
    getNativeTextureStride() { events.push("stride"); return 24; },
    getNativeTextureOrigin(_surface, out) { events.push("origin"); return Object.assign(out, { field0: 0, field4: 0 }); },
    getNativeTextureRectangle(_surface, out) { events.push("rectangle"); return Object.assign(out, rect(0, 0, 8, 4)); },
    getNativeTextureBitDepth() { events.push("depth"); return 24; },
    unlockNativeTexturePixels() { assert.fail("native blit never unlocks"); },
  };
  const api = createNativeTextureDrawing(world);
  return { world, api, dib, surface, destination, events,
    blit: (area = rect(0, 0, width, height), point = null) => api.blitDib(dib, surface, area, point) };
}

test("24-bit rectangle blit copies bottom-up with lock, stride, view, depth call order", () => {
  const f = fixture();
  assert.equal(f.blit(), true);
  assert.deepEqual([...f.destination.subarray(72, 78)], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...f.destination.subarray(48, 54)], [7, 8, 9, 10, 11, 12]);
  assert.deepEqual(f.events, ["lock", "stride", "origin", "rectangle", "origin", "rectangle", "rectangle", "depth"]);
});

test("24-bit private backdrop rows use one source range each and preserve destination padding", () => {
  const width = 20, rows = 3, stride = 64, f = fixture(24, width, rows);
  const source = Uint8Array.from({length: width * rows * 3}, (_, i) => i);
  f.dib.fieldc = source;
  f.world.getNativeTextureStride = () => stride;
  const expected = f.destination.slice();
  for (let y = 0; y < rows; y++) expected.set(source.subarray(y * 60, (y + 1) * 60), y * stride);
  const prototype = Object.getPrototypeOf(Uint8Array.prototype), subarray = prototype.subarray;
  let ranges = 0;
  prototype.subarray = function(...args) {
    if (this.buffer === source.buffer || this.buffer === f.destination.buffer) ranges++;
    return subarray.apply(this, args);
  };
  try { assert.equal(f.blit(null), true); }
  finally { prototype.subarray = subarray; }
  assert.deepEqual(f.destination, expected);
  assert.equal(ranges, rows);
});

test("null rectangle uses full live width and forward rows without origin calls", () => {
  const f = fixture();
  assert.equal(f.blit(null), true);
  assert.deepEqual([...f.destination.subarray(0, 6)], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...f.destination.subarray(24, 30)], [7, 8, 9, 10, 11, 12]);
  assert.deepEqual(f.events, ["lock", "stride", "rectangle", "rectangle", "depth"]);
});

test("rectangle limits copy width but not height; full captured source stride advances rows", () => {
  const f = fixture(24, 3, 2);
  f.blit(rect(0, 0, 1, 1));
  assert.deepEqual([...f.destination.subarray(72, 75)], [1, 2, 3]);
  assert.deepEqual([...f.destination.subarray(48, 51)], [10, 11, 12]);
  assert.equal(f.destination[75], 0xee);
});

test("source point shifts destination, not source; destination depth controls x byte offset", () => {
  const f = fixture();
  f.world.getNativeTextureBitDepth = () => 16;
  f.blit(rect(3, 1, 5, 2), { field0: 1, field4: 1 });
  assert.deepEqual([...f.destination.subarray(76, 82)], [1, 2, 3, 4, 5, 6]);
});

test("zero ready flag returns before accessing pointers or locking", () => {
  const f = fixture(); f.dib.field20 = 0;
  assert.equal(f.api.blitDib(f.dib, null, undefined, undefined), false);
  assert.deepEqual(f.events, []);
});

for (const [name, area, point, rectangles] of [
  ["negative x", rect(-1, 0, 1, 2), null, 2],
  ["x at right edge", rect(8, 0, 10, 2), null, 2],
  ["negative y", rect(0, 4, 2, 6), null, 3],
  ["y at height", rect(0, 0, 2, 2), { field0: 0, field4: 1 }, 3],
]) {
  test(`unsigned ${name} rejects only after acquiring pixels`, () => {
    const f = fixture();
    assert.equal(f.blit(area, point), false);
    assert.deepEqual(f.events.slice(0, 2), ["lock", "stride"]);
    assert.equal(f.events.filter(x => x === "rectangle").length, rectangles);
    assert.equal(f.events.includes("depth"), false);
    assert.ok(f.destination.every(x => x === 0xee));
  });
}

test("24-bit upward traversal stops successfully below captured destination base", () => {
  const f = fixture(24, 1, 5);
  f.blit(rect(0, 3, 1, 4));
  assert.deepEqual([...f.destination.subarray(0, 3)], [1, 2, 3]);
  assert.ok(f.destination.subarray(3).every(x => x === 0xee));
});

test("unsupported source depth still locks, validates coordinates, queries depth and succeeds", () => {
  const f = fixture(16); f.dib.fieldc = null;
  assert.equal(f.blit(), true);
  assert.equal(f.events.at(-1), "depth");
  assert.ok(f.destination.every(x => x === 0xee));
});

test("zero rows and zero copy width never dereference null pointers", () => {
  const f = fixture(24, 2, 0);
  f.world.lockNativeTexturePixels = () => null; f.dib.fieldc = null;
  assert.equal(f.blit(null), true);
  f.dib.field4 = 0; f.dib.field0 = 2;
  assert.equal(f.blit(null), true);
});

test("source pointer and row stride precede lock; width follows stride; depth follows depth virtual", () => {
  const f = fixture(24, 3, 2), original = f.dib.fieldc;
  f.world.lockNativeTexturePixels = () => {
    f.dib.fieldc = new Uint8Array(128).fill(99); f.dib.field4 = 4; return f.destination;
  };
  f.world.getNativeTextureStride = () => { f.dib.field4 = 1; return 24; };
  f.world.getNativeTextureBitDepth = () => { f.dib.field8 = 24; return 24; };
  f.blit(null);
  assert.deepEqual([...f.destination.subarray(0, 3)], [...original.subarray(0, 3)]);
  assert.deepEqual([...f.destination.subarray(24, 27)], [...original.subarray(9, 12)]);
  assert.equal(f.destination[3], 0xee);
});

test("origin callback can mutate the returned bounds before y is evaluated", () => {
  const f = fixture(24, 1, 1); let bounds, origins = 0;
  f.world.getNativeTextureRectangle = (_s, out) => { bounds = out; return Object.assign(out, rect(0, 0, 8, 4)); };
  f.world.getNativeTextureOrigin = (_s, out) => {
    if (++origins === 2) bounds.fieldc = 3;
    return Object.assign(out, { field0: 0, field4: 0 });
  };
  f.blit();
  assert.deepEqual([...f.destination.subarray(48, 51)], [1, 2, 3]);
});

test("24-bit overlapping copy uses forward DWORDs then bytes, not memmove", () => {
  const f = fixture(24, 2, 1);
  f.destination.set([1, 2, 3, 4, 5, 6, 7, 8]);
  f.dib.fieldc = f.destination;
  f.world.getNativeTextureBitDepth = () => 8;
  f.blit(rect(1, 3, 3, 4));
  assert.deepEqual([...f.destination.subarray(0, 8)], [1, 1, 2, 3, 4, 4, 4, 8]);
});

test("32-bit branch consumes four times width pixels and skips every fourth source byte", () => {
  const f = fixture(32, 1, 1);
  f.blit(null);
  assert.deepEqual([...f.destination.subarray(0, 12)], [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]);
  assert.equal(f.destination[12], 0xee);
});

for (const reverse of [false, true]) {
  test(`32-bit ${reverse ? "reverse" : "forward"} row adjustment preserves native arithmetic`, () => {
    const f = fixture(32, 1, 2);
    f.blit(reverse ? rect(0, 0, 1, 2) : null);
    const first = reverse ? 72 : 0, second = reverse ? 63 : 33;
    assert.deepEqual([...f.destination.subarray(first, first + 3)], reverse ? [29, 30, 31] : [1, 2, 3]);
    assert.deepEqual([...f.destination.subarray(second, second + 3)], [17, 18, 19]);
  });
}

test("32-bit reads interleave with writes when source and destination alias", () => {
  const f = fixture(32, 1, 1);
  f.destination.set(Array.from({ length: 20 }, (_, i) => i + 1));
  f.dib.fieldc = f.destination; f.world.getNativeTextureBitDepth = () => 8;
  f.blit(rect(1, 3, 2, 4));
  assert.deepEqual([...f.destination.subarray(0, 13)], [1, 1, 1, 1, 5, 6, 7, 9, 10, 11, 13, 14, 15]);
});

test("32-bit inner loop rereads source depth after each converted pixel", () => {
  const f = fixture(32, 1, 1); let reads = 0;
  Object.defineProperty(f.dib, "field8", { get() { return ++reads <= 2 ? 32 : 8; } });
  f.blit(null);
  assert.deepEqual([...f.destination.subarray(0, 4)], [1, 2, 3, 0xee]);
});

test("32-bit short source exposes partial writes and propagates bounds failure", () => {
  const f = fixture(32, 1, 1); f.dib.fieldc = Uint8Array.of(1, 2, 3, 4, 5, 6);
  assert.throws(() => f.blit(null), /in-bounds pixel access/);
  assert.deepEqual([...f.destination.subarray(0, 6)], [1, 2, 3, 5, 6, 0xee]);
});

test("8-bit direct branch expands BGR0 entries and leaves index250 transparent", () => {
  const f = fixture(8, 3, 1);
  f.dib.fieldc = Uint8Array.of(1, 250, 2);
  const palette = new Uint8Array(1024); let calls = 0;
  f.world.getNativeBitmapDibPalette = function () { assert.equal(this, f.world); calls++; return palette; };
  palette.set([11, 12, 13, 99, 21, 22, 23, 88], 4);
  f.blit(null);
  assert.deepEqual([...f.destination.subarray(0, 9)], [11, 12, 13, 0xee, 0xee, 0xee, 21, 22, 23]);
  assert.equal(calls, 1);
});

test("8-bit direct palette contract is required only on reached nontransparent loads", () => {
  const f = fixture(8, 2, 1); f.dib.fieldc = Uint8Array.of(250, 1);
  assert.throws(() => f.blit(null), /getNativeBitmapDibPalette/);
  f.world.getNativeBitmapDibPalette = () => Promise.resolve(new Uint8Array(1024));
  assert.throws(() => f.blit(null), /synchronous getNativeBitmapDibPalette/);
  f.world.getNativeBitmapDibPalette = () => new Uint8Array(1016);
  assert.throws(() => f.blit(null), /1024 BGR0 bytes/);
  f.dib.fieldc[1] = 250;
  assert.equal(f.blit(null), true);
});

test("8-bit reverse rows use doubled copied width in row adjustment", () => {
  const f = fixture(8, 1, 2); f.dib.fieldc = Uint8Array.of(1, 2);
  const palette = new Uint8Array(1024);
  f.world.getNativeBitmapDibPalette = () => palette;
  palette.set([11, 12, 13, 0, 21, 22, 23, 0], 4);
  f.blit();
  assert.deepEqual([...f.destination.subarray(72, 75)], [11, 12, 13]);
  assert.deepEqual([...f.destination.subarray(54, 57)], [21, 22, 23]);
});

test("8-bit forward rows advance destination stride and consume clipped source width", () => {
  const f = fixture(8, 1, 2); f.dib.fieldc = Uint8Array.of(1, 2);
  const palette = new Uint8Array(1024);
  f.world.getNativeBitmapDibPalette = () => palette;
  palette.set([11, 12, 13, 0, 21, 22, 23, 0], 4);
  f.blit(null);
  assert.deepEqual([...f.destination.subarray(0, 3)], [11, 12, 13]);
  assert.deepEqual([...f.destination.subarray(24, 27)], [21, 22, 23]);
});

test("8-bit loads a whole palette entry before aliased destination writes", () => {
  const f = fixture(8, 1, 1), backing = new Uint8Array(1024);
  backing.set([11, 12, 13, 0], 4);
  f.dib.fieldc = Uint8Array.of(1); f.world.getNativeBitmapDibPalette = () => backing;
  f.world.lockNativeTexturePixels = () => backing.subarray(5);
  f.blit(null);
  assert.deepEqual([...backing.subarray(4, 8)], [11, 11, 12, 13]);
});

test("24-bit destination failure retains completed copies rather than silently clipping", () => {
  const f = fixture(24, 2, 1);
  f.world.lockNativeTexturePixels = () => f.destination.subarray(0, 5);
  assert.throws(() => f.blit(null), /in-bounds pixel access/);
  assert.deepEqual([...f.destination.subarray(0, 6)], [1, 2, 3, 4, 5, 0xee]);
});

test("wrapped width-times-depth uses low DWORD before unsigned shift", () => {
  const f = fixture(24, 0x20000000, 1); f.dib.fieldc = null;
  f.world.lockNativeTexturePixels = () => null;
  assert.equal(f.blit(null), true);
});

test("native lock errors propagate unchanged and no later virtual is reached", () => {
  const f = fixture(), error = Object.assign(new Error("native"), { nativeCode: 6 });
  f.world.lockNativeTexturePixels = () => { throw error; };
  assert.throws(() => f.blit(), value => value === error);
  assert.deepEqual(f.events, []);
});

test("unknown surface requires synchronous depth virtual only after valid bounds", () => {
  const f = fixture(); delete f.world.getNativeTextureBitDepth;
  assert.throws(() => f.blit(), /getNativeTextureBitDepth/);
  f.world.getNativeTextureBitDepth = () => Promise.resolve(24);
  assert.throws(() => f.blit(), /synchronous getNativeTextureBitDepth/);
});

test("known XTexture supplies native depth8, draws nonindexed by default, and retains raw lock", () => {
  const bytes = new Uint8Array(24).fill(0xee);
  const world = { getShlGlobals: () => null, globalLock: handle => handle.bytes, globalUnlock: () => assert.fail("unlock") };
  const surface = createNativeTextureStorage(new Uint8Array(0x144));
  Object.assign(surface, { field0: NATIVE_TEXTURE_VTABLE, field8: 0, fieldc: 8,
    field10: 3, field14: 8, field138: 0, field13c: -1, field140: -1 });
  const memory = createNativeRawMemory(world).construct({}, null);
  memory.field18 = { bytes }; memory.field8 = bytes.length;
  surface.field134 = { field134: memory };
  const dib = { field20: 1, field8: 24, field0: 1, field4: 1, fieldc: Uint8Array.of(1, 2, 3) };
  const api = createNativeTextureDrawing(world);
  assert.equal(api.bitDepth(surface), 8);
  assert.equal(api.draw({ fieldc: 2, field11c: dib }, 0, surface, rect(1, 0, 2, 1), null, -1), undefined);
  assert.deepEqual([...bytes.subarray(17, 20)], [1, 2, 3]);
  assert.equal(memory.fieldc, 1);
});

test("explicit nonindexed override remains authoritative and synchronous", () => {
  const f = fixture();
  let calls = 0;
  f.world.blitNativeBitmapDib = function (dib, surface, area, point) {
    assert.equal(this, f.world); assert.equal(dib, f.dib); assert.equal(surface, f.surface);
    assert.deepEqual(area, rect(0, 0, 2, 2)); assert.deepEqual(point, { field0: 0, field4: 0 }); calls++;
  };
  f.api.draw({ fieldc: 2, field11c: f.dib }, 0, f.surface, rect(0, 0, 2, 2), null, -1);
  assert.equal(calls, 1); assert.equal(f.events.includes("lock"), false);
  f.world.blitNativeBitmapDib = () => Promise.resolve(true);
  assert.throws(() => f.api.draw({ fieldc: 2, field11c: f.dib }, 0, f.surface, rect(0, 0, 2, 2), null, -1),
    /synchronous blitNativeBitmapDib/);
});
