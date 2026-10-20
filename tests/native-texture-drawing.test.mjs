import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureDrawing } from "../web/native-texture-drawing.js";
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE } from "../web/native-texture-ownership.js";
import { createNativeRawMemory } from "../web/native-raw-memory.js";

const rect = (left, top, right, bottom) => ({ field0: left, field4: top, field8: right, fieldc: bottom });
function fixture(width = 6, height = 4, stride = 8) {
  const events = [], bytes = new Uint8Array(stride * height).fill(0xee);
  const world = {
    getShlGlobals: () => null,
    globalLock(handle) { events.push("lock"); return handle.bytes; },
    globalUnlock() { events.push("unlock"); },
  };
  const surface = createNativeTextureStorage(new Uint8Array(0x144));
  Object.assign(surface, { field0: NATIVE_TEXTURE_VTABLE, field8: 0, fieldc: width,
    field10: height, field14: stride, field138: 0, field13c: -1, field140: -1 });
  const memory = createNativeRawMemory(world).construct({}, null);
  memory.field18 = { bytes }; memory.field8 = bytes.length;
  surface.field134 = { field134: memory };
  const dib = { field20: 1, field8: 8, field0: 2, field4: 3, fieldc: Uint8Array.of(1,2,3,4,5,6) };
  const bitmap = { fieldc: 2, field11c: dib };
  return { world, surface, memory, bytes, events, dib, bitmap, api: createNativeTextureDrawing(world) };
}

test("known texture rectangle, zero origin and stride use native live storage", () => {
  const f = fixture();
  const out = {};
  assert.equal(f.api.rectangle(f.surface, out), out);
  assert.deepEqual(out, rect(0, 0, 6, 4));
  assert.deepEqual(f.api.origin(f.surface, {}), { field0: 0, field4: 0 });
  f.surface.field14 = 12; assert.equal(f.api.stride(f.surface), 12);
});

test("indexed blitter copies bottom-up into destination and intentionally retains the pixel lock", () => {
  const f = fixture();
  assert.equal(f.api.blitIndexed(f.dib, f.surface, rect(1, 0, 4, 2), null), true);
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(17, 20)], [4,5,6]);
  assert.equal(f.bytes[24], 0xee); assert.equal(f.bytes[28], 0xee);
  assert.equal(f.memory.fieldc, 1); assert.deepEqual(f.events, ["lock"]);
});

test("indexed fast path copies the entire DIB row even when the supplied rectangle is narrower", () => {
  const f = fixture();
  f.api.blitIndexed(f.dib, f.surface, rect(1, 0, 2, 2), null);
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(17, 20)], [4,5,6]);
});

test("source point shifts destination placement, not the source pixel pointer", () => {
  const f = fixture();
  f.api.blitIndexed(f.dib, f.surface, rect(2, 1, 5, 3), { field0: 1, field4: 1 });
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(17, 20)], [4,5,6]);
});

test("row count uses unsigned minimum and leaves uncopied rows intact", () => {
  const f = fixture();
  f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 3, 1), null);
  assert.deepEqual([...f.bytes.subarray(24, 27)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(16, 19)], [0xee,0xee,0xee]);
});

test("ready flag and indexed format reject early without touching destination", () => {
  const f = fixture(); f.dib.field20 = 0;
  assert.equal(f.api.blitIndexed(f.dib, null, null, null), false);
  f.dib.field20 = 1; f.dib.field8 = 32;
  assert.equal(f.api.blitIndexed(f.dib, null, null, null), false);
  assert.deepEqual(f.events, []);
});

test("zero rows still acquire pixels but never dereference source or destination data", () => {
  const f = fixture(); f.dib.field0 = 0; f.dib.fieldc = null;
  f.world.lockNativeTexturePixels = () => null;
  assert.equal(f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 3, 2), null), true);
});

test("copy is forward DWORDs then tail bytes, preserving aliasing instead of memmove", () => {
  const f = fixture(8, 1, 8);
  f.bytes.set([1,2,3,4,5,6,7,8]);
  Object.assign(f.dib, { field4: 5, field0: 1, fieldc: f.bytes });
  f.api.blitIndexed(f.dib, f.surface, rect(1, 0, 6, 1), null);
  assert.deepEqual([...f.bytes], [1,1,2,3,4,4,7,8]);
});

test("pixel lock callback can change live row advance without changing captured copy width or source", () => {
  const f = fixture();
  f.world.lockNativeTexturePixels = () => {
    f.dib.field4 = 2; f.dib.fieldc = new Uint8Array(20).fill(99); return f.bytes;
  };
  f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 3, 2), null);
  assert.deepEqual([...f.bytes.subarray(24, 27)], [1,2,3]);
  assert.deepEqual([...f.bytes.subarray(16, 19)], [3,4,5]);
});

test("truncated destination fails after completed writes and does not silently clip or unlock", () => {
  const f = fixture(2, 1, 2); f.dib.field0 = 1;
  assert.throws(() => f.api.blitIndexed(f.dib, f.surface, rect(0, 0, 2, 1), null), /in-bounds pixel/);
  assert.deepEqual([...f.bytes], [1,2]);
  assert.equal(f.memory.fieldc, 1); assert.deepEqual(f.events, ["lock"]);
});

test("indexed default draw writes pixels without any drawing service", () => {
  const f = fixture();
  assert.equal(f.api.draw(f.bitmap, 0, f.surface, rect(1, 0, 4, 2), null, -1), undefined);
  assert.deepEqual([...f.bytes.subarray(25, 28)], [1,2,3]);
  assert.equal(f.memory.fieldc, 1);
});

for (const [name, requested, clip, origin, expected, point] of [
  ["negative placement", [-2,-1,4,3], null, [0,0], [0,0,2,2], [2,1]],
  ["explicit clip", [0,0,4,3], [1,1,3,2], [0,0], [1,1,3,2], [1,1]],
  ["negative origin", [0,0,4,3], null, [-1,-2], [1,2,4,3], [1,2]],
  ["positive origin", [0,0,4,3], null, [2,1], [0,0,2,3], [0,0]],
  ["source extent cap", [1,1,9,9], null, [0,0], [1,1,4,4], [0,0]],
]) {
  test(`bitmap clip: ${name}`, () => {
    const f = fixture(4, 4, 4);
    Object.assign(f.dib, { field4: 4, field0: 3, field8: 32 });
    f.world.getNativeTextureOrigin = (_surface, out) => Object.assign(out, { field0: origin[0], field4: origin[1] });
    let calls = 0;
    f.world.blitNativeBitmapDib = (dib, surface, area, sourcePoint) => {
      assert.equal(dib, f.dib); assert.equal(surface, f.surface);
      assert.deepEqual(area, rect(...expected));
      assert.deepEqual(sourcePoint, { field0: point[0], field4: point[1] }); calls++;
    };
    const input = rect(...requested);
    f.api.draw(f.bitmap, 0, f.surface, input, clip && rect(...clip), -1);
    assert.equal(calls, 1); assert.deepEqual(input, rect(...requested));
  });
}

test("disjoint clipping rejects before invoking any destination surface virtual", () => {
  const f = fixture();
  f.world.getNativeTextureOrigin = () => assert.fail("surface should not be read");
  f.api.draw(f.bitmap, 0, f.surface, rect(0,0,3,2), rect(4,4,6,6), -1);
  assert.deepEqual(f.events, []);
});

test("offscreen and zero-size bitmaps do not acquire pixel locks", () => {
  const f = fixture();
  f.api.draw(f.bitmap, 0, f.surface, rect(6,0,9,2), null, -1);
  f.api.draw(f.bitmap, 0, f.surface, rect(0,4,3,6), null, -1);
  f.dib.field4 = 0;
  f.api.draw(f.bitmap, 0, null, rect(0,0,1,1), null, -1);
  assert.deepEqual(f.events, []);
});

test("equal clip values or the same rectangle retain zero source offset", () => {
  const f = fixture(); f.dib.field8 = 32;
  const input = rect(1,1,4,3);
  f.world.blitNativeBitmapDib = (_dib, _surface, area, point) => {
    assert.deepEqual(area, input); assert.deepEqual(point, { field0: 0, field4: 0 });
  };
  f.api.draw(f.bitmap, 0, f.surface, input, input, -1);
  f.api.draw(f.bitmap, 0, f.surface, input, { ...input }, -1);
});

test("truncated nonindexed pixels, unknown surfaces and sprite modes fail explicitly", () => {
  const f = fixture(); f.dib.field8 = 32;
  assert.throws(() => f.api.draw(f.bitmap, 0, f.surface, rect(0,0,3,2), null, -1), /in-bounds pixel/);
  f.dib.field8 = 8; f.surface.field0 = {};
  assert.throws(() => f.api.blitIndexed(f.dib, f.surface, rect(0,0,3,2), null), /getNativeTextureOrigin/);
  f.bitmap.fieldc = 1;
  assert.throws(() => f.api.draw(f.bitmap, 0, f.surface, rect(0,0,3,2), null, -1), /live record/);
});

test("reentrant mode change dispatches the sprite tail with already-clipped coordinates", () => {
  const f = fixture(); let called = false;
  f.world.getNativeTextureOrigin = (_surface, output) => {
    f.bitmap.fieldc = 1; return Object.assign(output, { field0: 0, field4: 0 });
  };
  f.world.drawNativeBitmapSpriteClipped = (bitmap, frame, surface, area, point) => {
    assert.equal(bitmap, f.bitmap); assert.equal(surface, f.surface); assert.equal(frame, 7);
    assert.deepEqual(area, rect(0,0,3,2)); assert.deepEqual(point, { field0: 0, field4: 0 }); called = true;
  };
  f.api.draw(f.bitmap, 7, f.surface, rect(0,0,3,2), null, -1);
  assert.equal(called, true);
});

test("asynchronous surface services fail after synchronous effects, without pixel cleanup", () => {
  const f = fixture();
  f.world.lockNativeTexturePixels = () => { f.events.push("effect"); return Promise.resolve(f.bytes); };
  assert.throws(() => f.api.blitIndexed(f.dib, f.surface, rect(0,0,3,2), null), /synchronous lockNativeTexturePixels/);
  assert.deepEqual(f.events, ["effect"]);
});
