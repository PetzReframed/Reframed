import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureSprite } from "../../web/petz/native-texture-sprite.js";
import { createNativeTextureSpritePixels } from "../../web/petz/native-texture-sprite-pixels.js";

const rect = (field0, field4, field8, fieldc) => ({ field0, field4, field8, fieldc });
function fixture(mode = 2, payload = [2,10,20,30,40,50,60,2,70,80,90,100,110,120], width = 2, height = 2) {
  const field18 = new Uint8Array(24), descriptor = new DataView(field18.buffer);
  descriptor.setUint16(8, height, true); descriptor.setUint16(10, width, true);
  descriptor.setUint32(20, mode, true);
  const field8 = new Uint8Array(4 + payload.length);
  new DataView(field8.buffer).setUint32(0, field8.length, true); field8.set(payload, 4);
  const sprite = { field14: 0, field1c: 1, field18, field8 };
  const pixels = new Uint8Array(48).fill(9), palette = new Uint8Array(1024), events = [];
  for (let i = 0; i < 256; i++) palette.set([i, (i + 1) & 255, (i + 2) & 255, 0], i * 4);
  const surface = {}, world = {}, views = {
    lock(value) { assert.equal(value, surface); events.push("lock"); return pixels; },
    stride() { events.push("stride"); return 12; },
    origin(_surface, out) { events.push("origin"); return Object.assign(out, { field0: 0, field4: 0 }); },
    rectangle(_surface, out) { events.push("rectangle"); return Object.assign(out, rect(0, 0, 4, 4)); },
    bitDepth() { events.push("depth"); return 24; },
    unlock(value) { assert.equal(value, surface); events.push("unlock"); },
    palette() { events.push("palette"); return palette; },
  };
  const area = rect(0, 0, width, height), point = { field0: 0, field4: 0 };
  const api = createNativeTextureSpritePixels(world, views);
  return { world, views, pixels, palette, events, sprite, descriptor, surface, area, point,
    draw: () => api.blit(sprite, 0, surface, area, point) };
}

test("43a970 mode2 writes the original length-prefixed 2x2 BGR rows bottom-up and unlocks", () => {
  const f = fixture();
  assert.equal(f.draw(), true);
  const expected = new Uint8Array(48).fill(9);
  expected.set([10,20,30,40,50,60], 36); expected.set([70,80,90,100,110,120], 24);
  assert.deepEqual(f.pixels, expected);
  assert.deepEqual(f.events, ["lock","stride","origin","rectangle","origin","rectangle","rectangle","rectangle","depth","unlock"]);
});

test("restored shelf posts clip each encoded sprite mode at either edge",()=>{
 for(const [mode,run] of [[1,[2,1,2]],[2,[2,10,20,30,40,50,60]],
                         [3,[130,10,20,30,40,50,60]],[4,[130,2]]]){
  const reference=fixture(mode,[...run,...run]);reference.draw();
  for(const column of [0,1]){
   const f=fixture(mode,[...run,...run]),api=createNativeTextureSprite(f.world,f.views);
   const area=rect(column,1,column+1,2),point={field0:column,field4:1};
   assert.equal(api.blit(f.sprite,0,f.surface,area,point,true),true);
   const expected=new Uint8Array(48).fill(9),at=24+column*3;
   expected.set(reference.pixels.subarray(at,at+3),at);
   assert.deepEqual(f.pixels,expected,`mode ${mode} column ${column}`);
  }
 }
});

test("43a8d0 defaults to the native pixels with injected shared views and keeps synchronous override", () => {
  const f = fixture(), api = createNativeTextureSprite(f.world, f.views);
  assert.equal(api.blit(f.sprite, 0, f.surface, f.area, f.point), true);
  f.world.blitNativeBitmapSpriteFrame = function (...args) {
    assert.equal(this, f.world); assert.deepEqual(args, [null, -23, null, null, null]); return 71;
  };
  assert.equal(api.blit(null, -23, null, null, null), 71);
  f.world.blitNativeBitmapSpriteFrame = () => Promise.resolve(true);
  assert.throws(() => api.blit(null, -23, null, null, null), /synchronous blitNativeBitmapSpriteFrame/);
});

test("frame signed range and null encoded pointer reject before destination calls", () => {
  const f = fixture(), api = createNativeTextureSpritePixels(f.world, f.views);
  for (const frame of [-1, 1, 2147483647]) assert.equal(api.blit(f.sprite, frame, null, null, null), false);
  f.sprite.field1c = -1;
  assert.equal(api.blit(f.sprite, 0, null, null, null), false);
  f.sprite.field1c = 0xffffffff;
  assert.equal(api.blit(f.sprite, 0, null, null, null), false);
  f.sprite.field1c = 1; f.sprite.field8 = null;
  assert.equal(f.draw(), false);
  assert.deepEqual(f.events, []);
});

test("strict whole-frame bounds reject equality and leave the acquired lock held", () => {
  for (const [x, y] of [[2,0], [0,2], [-1,0], [0,-1], [4,0], [0,4]]) {
    const f = fixture(); f.area.field0 = x; f.area.field4 = y;
    assert.equal(f.draw(), false, `origin ${x},${y}`);
    assert.equal(f.events[0], "lock"); assert.ok(!f.events.includes("unlock"));
    assert.ok(!f.events.includes("depth")); assert.ok(f.pixels.every(value => value === 9));
  }
});

test("sourcePoint offsets destination only; area right/bottom do not crop the run stream", () => {
  const f = fixture();
  f.area = Object.assign(f.area, rect(1,1,1,1)); f.point.field0 = 1; f.point.field4 = 1;
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [10,20,30,40,50,60]);
  assert.deepEqual([...f.pixels.subarray(24,30)], [70,80,90,100,110,120]);
});

test("mode1 skip runs preserve destination; literals 250 and 253 are NOT transparent", () => {
  const f = fixture(1, [0x81, 1,250, 2,253,7]);
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [9,9,9,250,251,252]);
  assert.deepEqual([...f.pixels.subarray(24,30)], [253,254,255,7,8,9]);
  assert.equal(f.events.filter(value => value === "palette").length, 1);
});

test("mode4 repeated and literal index253 skip; repeated colors and index250 copy", () => {
  const f = fixture(4, [0x82,253, 2,250,253]);
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [9,9,9,9,9,9]);
  assert.deepEqual([...f.pixels.subarray(24,30)], [250,251,252,9,9,9]);
  const repeated = fixture(4, [0x82,7, 0x82,8]);
  assert.equal(repeated.draw(), true);
  assert.deepEqual([...repeated.pixels.subarray(36,42)], [7,8,9,7,8,9]);
  assert.deepEqual([...repeated.pixels.subarray(24,30)], [8,9,10,8,9,10]);
});

test("mode2 high-bit runs skip without consuming any RGB payload", () => {
  const f = fixture(2, [0x82, 2,70,80,90,100,110,120]);
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [9,9,9,9,9,9]);
  assert.deepEqual([...f.pixels.subarray(24,30)], [70,80,90,100,110,120]);
});

test("mode3 skips, blends one/two-thirds with truncation, and copies opaque BGR", () => {
  const f = fixture(3, [1, 0x41,30,31,32, 0x81,30,31,32, 0xc1,70,80,90]);
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [9,9,9,16,16,16]);
  assert.deepEqual([...f.pixels.subarray(24,30)], [23,23,24,70,80,90]);
  assert.ok(!f.events.includes("palette"));
});

test("Desktop keeps partially transparent toy edges free of the green backdrop", () => {
  // The two partial opacities and edge colors occur together on the Bacon Treat Box.
  const width = 6, height = 3;
  const payload = [
    6,
    1, 0x41, 5,10,21, 0x82, 15,31,71, 7,19,62, 2,
    1, 0x41, 9,16,51, 0xc1, 14,29,105, 3,
  ];
  const f = fixture(3, payload, width, height);
  const stride = (width + 5) * 3, rows = height + 4;
  const pixels = new Uint8Array(stride * rows);
  f.views.lock = () => pixels;
  f.views.stride = () => stride;
  f.views.rectangle = (_surface, out) => Object.assign(out, rect(0, 0, stride / 3, rows));
  const key = [3, 254, 1];
  for (const [desktop, x, y] of [[false, 0, 0], [true, 0, 0], [true, 2, 2]]) {
    f.world.desktopSpriteCoverage = desktop;
    f.area.field0 = x;
    f.area.field4 = y;
    const offset = (sx, sy) => (rows - 1 - y - sy) * stride + (x + sx) * 3;
    for (let i = 0; i < pixels.length; i += 3) pixels.set(key, i);
    pixels.set([30, 60, 90], offset(3, 1)); // An object under the toy.
    assert.equal(f.draw(), true);
    const bgr = (sx, sy) => [...pixels.subarray(offset(sx, sy), offset(sx, sy) + 3)];
    assert.deepEqual(bgr(0, 1), key, "transparent run");
    assert.deepEqual(bgr(1, 1), desktop ? key : [3, 172, 7], "one-third edge");
    assert.deepEqual(bgr(2, 1), desktop ? [15, 31, 71] : [11, 105, 47], "two-thirds edge");
    assert.deepEqual(bgr(3, 1), [14, 32, 71], "two-thirds over another object");
    assert.deepEqual(bgr(1, 2), desktop ? [9, 16, 51] : [5, 174, 17], "neighboring one-third edge");
    assert.deepEqual(bgr(2, 2), [14, 29, 105], "opaque run");
  }
});

test("zero low-bit counts mean128 or64, and a spanning run performs only one row adjustment", () => {
  for (const [mode, payload, count] of [[1,[0x80,1,7],128], [2,[0x80,1,7,8,9],128],
    [3,[0,0xc1,7,8,9],64], [4,[0x80,253,1,7],128]]) {
    const f = fixture(mode, payload);
    const large = new Uint8Array(500).fill(9); f.views.lock = () => large;
    assert.equal(f.draw(), true);
    const offset = 36 + count * 3 - 12 - 6;
    assert.deepEqual([...large.subarray(offset, offset + 3)], [7,8,9]);
  }
});

test("literal runs may consume bytes beyond declared length but never beyond allocation", () => {
  const f = fixture(2, [2,10,20,30,40,50,60]);
  new DataView(f.sprite.field8.buffer).setUint32(0, 5, true);
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [10,20,30,40,50,60]);
  const truncated = fixture(2, [2,10,20,30,40]);
  assert.throws(() => truncated.draw(), /in-bounds/);
  assert.ok(!truncated.events.includes("unlock"));
});

test("empty data and unsupported mode still read the length header and unlock successfully", () => {
  for (const mode of [1,2,3,4,0,5,0xffffffff]) {
    const f = fixture(mode, []);
    assert.equal(f.draw(), true); assert.equal(f.events.at(-1), "unlock");
    assert.ok(!f.events.includes("palette"));
  }
  const f = fixture(9, []); f.sprite.field8 = new Uint8Array(3);
  assert.throws(() => f.draw(), /in-bounds/);
  assert.ok(!f.events.includes("unlock"));
});

test("descriptor offset and frame index use their packed native byte layout", () => {
  const f = fixture();
  const descriptors = new Uint8Array(48); descriptors.set(f.sprite.field18, 24);
  f.sprite.field18 = descriptors; f.sprite.field1c = 2;
  const encoded = new Uint8Array(f.sprite.field8.length + 9); encoded.set(f.sprite.field8, 9);
  f.sprite.field8 = encoded; new DataView(descriptors.buffer).setUint32(36, 9, true);
  assert.equal(createNativeTextureSpritePixels(f.world, f.views).blit(f.sprite, 1, f.surface, f.area, null), true);
  assert.deepEqual([...f.pixels.subarray(36,42)], [10,20,30,40,50,60]);
});

test("bitDepth only determines starting x byte offset; stores are always three-byte BGR", () => {
  const f = fixture(2, [2,10,20,30,40,50,60], 2, 1);
  f.views.bitDepth = () => 8; f.area.field0 = 1;
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(37,43)], [10,20,30,40,50,60]);
});

test("descriptor pointer captured before lock remains live despite replacement of field18", () => {
  const f = fixture();
  f.views.lock = () => {
    f.sprite.field18 = new Uint8Array(24);
    f.descriptor.setUint32(20, 0, true);
    return f.pixels;
  };
  assert.equal(f.draw(), true); assert.ok(f.pixels.every(value => value === 9));
});

test("palette/destination aliasing preserves component-by-component load/store ordering", () => {
  const f = fixture(1, [1,7], 1, 1);
  const shared = new Uint8Array(1024).fill(0);
  shared.set([10,20,30], 28);
  f.views.palette = () => shared;
  // Start at byte29: (surface y3)*stride9 + x2 at 8bpp; aliases palette+1.
  f.views.lock = () => shared;
  f.views.stride = () => 9; f.views.bitDepth = () => 8; f.area.field0 = 2;
  assert.equal(f.draw(), true);
  assert.deepEqual([...shared.subarray(29,32)], [10,10,10]);
});

test("native raw copy uses four-byte loads followed by byte loads, not memmove", () => {
  const f = fixture(2, [2,1,2,3,4,5,6], 2, 1);
  const shared = new Uint8Array(128).fill(9);
  shared.set(f.sprite.field8, 40); f.sprite.field8 = shared.subarray(40);
  f.views.lock = () => shared.subarray(10);
  assert.equal(f.draw(), true);
  assert.deepEqual([...shared.subarray(46,52)], [1,2,3,4,4,4]);
});

test("frame width rereads live descriptor after each run, without limiting by descriptor height", () => {
  const f = fixture(1, [2,1,2, 2,3,4], 2, 1);
  f.views.palette = () => { f.descriptor.setUint16(10, 3, true); return f.palette; };
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(36,48)], [1,2,3,2,3,4,3,4,5,4,5,6]);
});

test("zero row width with a nonempty run fails instead of hiding native divide-by-zero", () => {
  const f = fixture(2, [0x81], 0, 0);
  assert.throws(() => f.draw(), /nonzero run row divisor/);
  assert.ok(!f.events.includes("unlock"));
});

test("height equality succeeds, while origin rectangle objects remain live across callbacks", () => {
  const f = fixture(); f.area.field4 = 1;
  assert.equal(f.draw(), true);
  assert.deepEqual([...f.pixels.subarray(24,30)], [10,20,30,40,50,60]);
  const changed = fixture(), retained = rect(0,0,4,4);
  let originCalls = 0;
  changed.views.rectangle = () => retained;
  changed.views.origin = (_surface, out) => {
    if (++originCalls === 2) retained.fieldc = 5;
    return Object.assign(out, { field0: 0, field4: 0 });
  };
  const large = new Uint8Array(60).fill(9); changed.views.lock = () => large;
  assert.equal(changed.draw(), true);
  assert.deepEqual([...large.subarray(48,54)], [10,20,30,40,50,60]);
});
