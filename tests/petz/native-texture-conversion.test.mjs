import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureCodec } from "../../web/petz/native-texture-codec.js";
import { createNativeTextureConversion } from "../../web/petz/native-texture-conversion.js";

function bmp(width, height, bits, rows) {
  const stride = (width * bits / 8 + 3) & ~3, start = bits === 8 ? 1078 : 54;
  const bytes = new Uint8Array(start + stride * height), view = new DataView(bytes.buffer);
  view.setUint32(14, 40, true); view.setInt32(18, width, true); view.setInt32(22, height, true);
  view.setUint16(26, 1, true); view.setUint16(28, bits, true);
  // Deliberately invalid bfOffBits/compression are ignored by437d20.
  view.setUint32(10, 9999, true); view.setUint32(30, 777, true);
  rows.forEach((row, y) => bytes.set(row, start + y * stride));
  return bytes;
}
function fixture(file, depth, reserve = 0, scratchReserve = 0) {
  const events = [], globals = { field298: depth }, errorState = {};
  const input = { field18: file, field4: null, field8: file.length, fieldc: 0 };
  const bitmap = { field4: null, fieldc: 2, field11c: { fieldc: null } };
  const palette = new Uint8Array(1024), lookup = new Uint8Array(4096).fill(17);
  const world = {
    getShlGlobals() { assert.equal(this, world); events.push(["globals"]); return globals; },
    updateInitGasGuage(value) { assert.equal(value, globals); },
    globalAlloc(flags, size) {
      events.push(["globalAlloc", flags, size]);
      return new Uint8Array(size + scratchReserve).fill(0xcc);
    },
    globalLock(handle) { events.push(["lock", handle]); return handle; },
    globalUnlock(handle) { events.push(["unlock", handle]); },
    globalFree(handle) { events.push(["globalFree", handle]); },
    allocateNativePetConstruction(size) {
      events.push(["allocate", size]); return new Uint8Array(size + reserve).fill(0xee);
    },
    freeNativePetConstruction(pointer) { events.push(["free", pointer]); },
    getRawMemoryErrorState() { return errorState; },
    getLastError() { events.push(["lastError"]); },
    reportRawMemoryDiagnostic(...args) { events.push(["diagnostic", ...args]); },
    getNativeBitmapDibPalette() { return palette; },
    getNativeBitmapPaletteLookup() { return lookup; },
  };
  return { world, globals, input, bitmap, events, errorState, palette, lookup, api: createNativeTextureCodec(world) };
}
const decode = f => f.api.decode(f.bitmap, f.input, -1, 1);
const pixels = f => [...f.bitmap.field11c.fieldc];

test("32->24 copies BGR and uninitialized scratch padding, retains source metadata and storage row order", () => {
  const f = fixture(bmp(2, 2, 32, [[1,2,3,253,4,5,6,0], [7,8,9,255,10,11,12,1]]), 24);
  decode(f);
  assert.deepEqual(pixels(f), [1,2,3,4,5,6,204,204,7,8,9,10,11,12,204,204]);
  assert.deepEqual([f.bitmap.field11c.field4, f.bitmap.field11c.field0, f.bitmap.field11c.field8], [2,2,32]);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate"), [["allocate",16]]);
  assert.deepEqual(f.events.filter(e => e[0] === "globalAlloc"), [["globalAlloc",0x2002,16]]);
  const freed = f.events.find(e => e[0] === "globalFree")[1];
  assert.deepEqual([...freed], pixels(f));
  assert.equal(f.events.filter(e => e[0] === "unlock" && e[1] === freed).length, 1);
  assert.equal(f.input.fieldc, 1);
});
test("24->16 uses555 and original24-bit padded destination stride without clearing source-depth field8", () => {
  const f = fixture(bmp(2, 2, 24, [[255,0,0,0,255,0,23,24], [0,0,255,255,255,255,25,26]]), 16);
  decode(f);
  assert.deepEqual(pixels(f), [31,0,224,3,0,0,0,0,0,124,255,127]);
  assert.equal(f.bitmap.field11c.field8, 24);
  assert.deepEqual(f.events.filter(e => e[0] === "globalAlloc"), [["globalAlloc",0x2002,16]]);
  assert.deepEqual([...f.events.find(e => e[0] === "globalFree")[1]],
    [255,0,0,0,255,0,23,24,0,0,255,255,255,255,25,26]);
});
test("16->24 expands555 without bit replication and preserves uninitialized row padding", () => {
  const f = fixture(bmp(2, 1, 16, [[255,255,0,128]]), 24, 4);
  decode(f);
  assert.deepEqual(pixels(f), [248,248,248,0,0,0,204,204]);
  assert.equal(f.bitmap.field11c.field8, 16);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate"), [["allocate",4]]);
});
test("24->32 forces zero alpha, retains source row stride and overwrites prior row tail", () => {
  const f = fixture(bmp(4, 2, 24, [[1,2,3,4,5,6,7,8,9,10,11,12],
    [21,22,23,24,25,26,27,28,29,30,31,32]]), 32, 4);
  decode(f);
  assert.deepEqual(pixels(f), [1,2,3,0,4,5,6,0,7,8,9,0,21,22,23,0,24,25,26,0,27,28,29,0,30,31,32,0]);
  assert.deepEqual(f.events.filter(e => e[0] === "allocate"), [["allocate",24]]);
  assert.equal(f.bitmap.field11c.field8, 24);
});
test("tight24->32 allocation stops at native overrun without fabricated cleanup or larger allocation", () => {
  const f = fixture(bmp(2, 1, 24, [[1,2,3,4,5,6,0,0]]), 32);
  assert.throws(() => decode(f), /in-bounds native byte pointer/);
  assert.deepEqual(pixels(f), [1,2,3,0,4,5]);
  assert.equal(f.input.fieldc, 1);
  assert.equal(f.events.filter(e => e[0] === "globalFree").length, 0);
});
test("16-bit output preserves the DWORD read beyond final packed24 pixel", () => {
  const file = bmp(4, 1, 24, [[255,255,255,255,255,255,255,255,255,255,255,255]]);
  const tight = fixture(file, 16);
  assert.throws(() => decode(tight), /in-bounds native byte pointer/);
  assert.deepEqual(pixels(tight), [255,127,255,127,255,127,0,0,0,0,0,0]);
  const backed = fixture(file, 16, 0, 1);
  decode(backed);
  assert.deepEqual(pixels(backed), [255,127,255,127,255,127,255,127,0,0,0,0]);
  assert.deepEqual(backed.events.filter(e => e[0] === "globalAlloc"), [["globalAlloc",0x2002,12]]);
});
test("display8 and other unmatched display depths really skip the native output switch but free scratch", () => {
  for (const depth of [8, 15, 0]) {
    const f = fixture(bmp(2, 1, 32, [[1,2,3,255,4,5,6,255]]), depth);
    decode(f);
    assert.deepEqual(pixels(f), Array(8).fill(0));
    assert.deepEqual([...f.events.find(e => e[0] === "globalFree")[1]], [1,2,3,4,5,6,204,204]);
  }
});
test("unsupported source depth still converts uninitialized native scratch rather than inventing an error", () => {
  const f = fixture(bmp(1, 1, 15, [[]]), 16, 1);
  decode(f);
  assert.deepEqual(pixels(f), [57,103]);
  assert.equal(f.bitmap.field11c.field8, 15);
});
test("scratch allocation failure preserves native error1, source lock, and published zero DIB", () => {
  const f = fixture(bmp(2, 1, 32, [[1,2,3,4,5,6,7,8]]), 24);
  f.world.globalAlloc = () => null;
  assert.throws(() => decode(f), e => e.nativeCode === 1 && e.parameter === "8");
  assert.deepEqual(f.events.filter(e => e[0] === "diagnostic"), [["diagnostic",0x63ac58,0x63e678,0x141,1]]);
  assert.deepEqual(pixels(f), Array(8).fill(0));
  assert.equal(f.input.fieldc, 1);
});
test("display depth is reread after scratch callbacks; output pointer and destination stride were already captured", () => {
  const f = fixture(bmp(2, 1, 32, [[1,2,3,99,4,5,6,88]]), 24);
  const get = f.world.getShlGlobals;
  let calls = 0, original;
  f.world.getShlGlobals = function () {
    const result = get.call(this);
    if (++calls === 6) {
      result.field298 = 32;
      original = f.bitmap.field11c.fieldc;
      f.bitmap.field11c.fieldc = new Uint8Array(1).fill(91);
      f.bitmap.field11c.field8 = 16;
    }
    return result;
  };
  decode(f);
  assert.deepEqual([...original], [1,2,3,0,4,5,6,0]);
  assert.deepEqual(pixels(f), [91]);
});
test("scratch allocation may replace input.field4; captured header and live pixel pointer are distinct", () => {
  const f = fixture(bmp(2, 1, 32, [[1,2,3,4,5,6,7,8]]), 24);
  const allocate = f.world.globalAlloc;
  f.world.globalAlloc = function (...args) {
    f.input.field4 = bmp(2, 1, 32, [[11,12,13,14,15,16,17,18]]);
    return allocate.apply(this, args);
  };
  decode(f);
  assert.deepEqual(pixels(f), [11,12,13,15,16,17,204,204]);
});
test("8-bit palette precheck can select437d20 whose unchanged8-bit DIB switch has no source8 case", () => {
  const file = bmp(4, 1, 8, [[1,2,3,4]]), f = fixture(file, 32);
  file.set([1,2,3], 54 + 10 * 4);
  f.api.decode(f.bitmap, f.input, -1, 0);
  assert.deepEqual(pixels(f), [0,0,0,0]);
  assert.equal(f.input.fieldc, 2);
  assert.equal(f.events.filter(e => e[0] === "globalAlloc").length, 0);
});
test("reentrant DIB allocator selects source8 palette expansion without index253 transparency", () => {
  const file = bmp(2, 1, 8, [[253,1]]), f = fixture(file, 16);
  file.set([8,16,24], 54 + 253 * 4); file.set([248,248,248], 54 + 4);
  file.set([1,2,3], 54 + 10 * 4);
  f.world.allocateNativePetConstruction = size => {
    assert.equal(size, 2);
    f.bitmap.field11c.field8 = 24;
    return new Uint8Array(6).fill(0xee);
  };
  f.api.decode(f.bitmap, f.input, -1, 0);
  assert.deepEqual(pixels(f), [65,12,255,127,0,0]);
});
test("source8 expansion uses nonzero clrUsed for the pixel start, independent of bfOffBits", () => {
  const file = bmp(2, 1, 8, [[253,253]]), f = fixture(file, 16);
  new DataView(file.buffer).setUint32(46, 12, true);
  file.set([255,0,0], 54); file.set([0,255,0], 58);
  file.set([1,2,3], 54 + 10 * 4);
  file.set([1,0], 54 + 12 * 4);
  f.world.allocateNativePetConstruction = () => {
    f.bitmap.field11c.field8 = 24;
    return new Uint8Array(6);
  };
  f.api.decode(f.bitmap, f.input, -1, 0);
  assert.deepEqual(pixels(f), [224,3,31,0,0,0]);
});
test("reentrant DIB allocator can reach direct indexed quantization with live per-pixel lookup", () => {
  for (const [bits, row] of [[16,[255,255,0,0]], [24,[255,255,255,0,0,0]], [32,[255,255,255,0,0,0,0,255]]]) {
    const f = fixture(bmp(2, 1, bits, [row]), 32);
    f.world.allocateNativePetConstruction = size => {
      f.bitmap.field11c.field8 = 8;
      return new Uint8Array(size).fill(0xee);
    };
    let calls = 0;
    f.world.getNativeBitmapPaletteLookup = () => {
      f.lookup.fill(++calls);
      return f.lookup;
    };
    decode(f);
    assert.deepEqual(pixels(f).slice(0,2), [1,2]);
    assert.ok(pixels(f).slice(2).every(value => value === 0xee));
    assert.equal(f.events.filter(e => e[0] === "globalAlloc").length, 0);
  }
});
test("reentrant constructor changes traversal dimensions but not captured DIB allocation arguments", () => {
  const file = bmp(4, 1, 32, [[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]]), f = fixture(file, 24);
  let updates = 0;
  f.world.updateInitGasGuage = () => {
    if (++updates === 2) new DataView(file.buffer).setInt32(18, 2, true);
  };
  decode(f);
  assert.equal(f.bitmap.field11c.field4, 4);
  assert.deepEqual(pixels(f), [1,2,3,5,6,7,204,204,0,0,0,0,0,0,0,0]);
});
test("asynchronous conversion service is an explicit boundary, not a successful empty conversion", () => {
  const f = fixture(bmp(2, 1, 32, [[1,2,3,4,5,6,7,8]]), 24);
  f.world.globalAlloc = () => Promise.resolve(new Uint8Array(8));
  assert.throws(() => decode(f), /synchronous globalAlloc/);
});
test("conversion surface adapter captures scratch pointer before lock, then resolves depth before globals", () => {
  const file = bmp(2, 1, 24, [[1,2,3,4,5,6,0,0]]), f = fixture(file, 32);
  f.input.field4 = file;
  f.bitmap.fieldc = 1;
  const temporary = { field18: null, field4: null, field8: 0, fieldc: 0 };
  const output = new Uint8Array(8), calls = [];
  const surface = {
    lock(bitmap) {
      assert.equal(bitmap, f.bitmap);
      calls.push("lock");
      temporary.field4 = new Uint8Array(8).fill(99);
      bitmap.fieldc = 2;
      return output;
    },
    depth(bitmap) {
      assert.equal(bitmap.fieldc, 2);
      calls.push("depth");
      return 32;
    },
  };
  f.world.getShlGlobals = () => { calls.push("globals"); return f.globals; };
  createNativeTextureConversion(f.world, surface).differing(f.bitmap, f.input, file, 2, 1, 8, temporary);
  assert.deepEqual(calls, ["lock", "depth", "globals"]);
  assert.deepEqual([...output], [1,2,3,0,4,5,6,0]);
});
test("indexed surface adapter locks after pixel pointer capture but before header depth read", () => {
  const file = bmp(2, 1, 32, [[0x10,0x20,0x30,0x40,0x50,0x60,0x70,0x80]]), f = fixture(file, 32);
  f.input.field4 = file;
  f.bitmap.fieldc = 1;
  const output = new Uint8Array(2), cells = [];
  f.lookup[0x123] = 21; f.lookup[0x456] = 22;
  f.world.getNativeBitmapPaletteLookup = () => { cells.push("lookup"); return f.lookup; };
  const surface = {
    lock(bitmap) {
      assert.equal(bitmap, f.bitmap);
      cells.push("lock");
      f.input.field4 = new Uint8Array(file.length).fill(0);
      new DataView(file.buffer).setUint16(28, 24, true);
      return output;
    },
    depth() { assert.fail("indexed conversion uses already captured destination stride"); },
  };
  createNativeTextureConversion(f.world, surface).indexed(f.bitmap, f.input, file, 2, 1, 8, 2);
  assert.deepEqual(cells, ["lock", "lookup", "lookup"]);
  assert.deepEqual([...output], [21,22]);
});
