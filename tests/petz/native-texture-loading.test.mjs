import test from "node:test";
import assert from "node:assert/strict";
import { createNativeTextureBitmap, createNativeTextureBitmapStorage } from "../../web/petz/native-texture-bitmap.js";
import { createNativeTextureLoading } from "../../web/petz/native-texture-loading.js";
import { createNativeTextureOwnership, createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";

const nativeError = code => Object.assign(new Error("native"), { nativeCode: code });
function fixture(width = 4, height = 4, tileWidth = 2, tileHeight = 2, tilePixels = Uint8Array.of(10, 19, 20, 29)) {
  const events = [], state = { code: 0, parameter: "", previousCode: 0 };
  const cache = { field0: null, field4: 0, field8: 0 }, module = {};
  const file = Uint8Array.of(0x42, 0x4d, 1, 2, 3);
  const globals = { flag18: 0, field518: module, field52c: 0, field520: 0 };
  const world = {
    getNativeTextureCache: () => cache,
    getShlGlobals: () => globals,
    updateInitGasGuage: () => events.push(["progress"]),
    allocateNativeTextureCache: size => createNativeTextureCacheStorage(new Uint8Array(size)),
    freeNativeTextureCache: value => events.push(["free-cache", value]),
    allocateNativePetConstruction(size) {
      assert.equal(this, world);
      const value = size === 0x150 ? createNativeTextureBitmapStorage(new Uint8Array(size).fill(0x55))
        : size === 0x184 ? createNativeTextureDataStorage(new Uint8Array(size)) : {};
      events.push(["allocate-object", size, value]); return value;
    },
    freeNativePetConstruction: value => events.push(["free-object", value]),
    freeRawMemoryObject: value => events.push(["free-memory-object", value]),
    getRawMemoryErrorState: () => state,
    reportRawMemoryDiagnostic: (...args) => events.push(["diagnostic", ...args]),
    getLastError: () => 0,
    findResource(owner, name, type) {
      assert.equal(owner, module); assert.equal(name, "Coat"); assert.equal(type, "bmp"); return file;
    },
    sizeofResource: (_owner, resource) => resource.length,
    loadResource: (_owner, resource) => resource,
    lockResource: resource => resource,
    freeResource: resource => events.push(["free-resource", resource]),
    globalAlloc: (flags, size) => {
      const handle = { bytes: new Uint8Array(size).fill(0x77), locks: 0 };
      events.push(["allocate-handle", flags, size, handle]); return handle;
    },
    globalLock(handle) { handle.locks++; return handle.bytes; },
    globalUnlock(handle) { handle.locks--; events.push(["unlock", handle]); },
    globalFree(handle) {
      assert.equal(handle.locks, 0); events.push(["free-handle", handle]);
    },
    decodeNativeBitmapMemory(bitmap, input, transparent, forcePalette) {
      assert.equal(this, world); assert.equal(transparent, 250); assert.equal(forcePalette, 1);
      assert.equal(bitmap.fieldc, 2);
      const bytes = memory.lock(input, 0, 0);
      assert.deepEqual(bytes, file);
      memory.unlock(input);
      bitmap.field11c.field0 = tileHeight; bitmap.field11c.field4 = tileWidth;
      bitmap.field11c.field8 = 8; bitmap.field11c.field20 = 1;
      bitmap.field11c.fieldc = tilePixels;
      events.push(["decode", bitmap, input]);
    },
    drawNativeBitmap(bitmap, frame, owner, area, clip, color) {
      assert.equal(this, world); assert.equal(frame, 0); assert.equal(clip, null); assert.equal(color, -1);
      assert.equal(owner, texture);
      events.push(["draw", { ...area }]);
      const pixels = owners.lockPixels(owner);
      for (let y = area.field4; y < Math.min(area.fieldc, height); y++) {
        for (let x = area.field0; x < Math.min(area.field8, width); x++) {
          pixels[y * owner.field14 + x] = bitmap.field11c.fieldc[((y - area.field4) % 2) * 2 + ((x - area.field0) % 2)];
        }
      }
      owners.unlockPixels(owner);
    },
  };
  const memory = createNativeRawMemory(world), owners = createNativeTextureOwnership(world);
  const texture = owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144)), null,
    Uint8Array.from([... "Coat.bmp"].map(c => c.charCodeAt(0)).concat(0)), width, height, 1, -1);
  const data = texture.field134, api = createNativeTextureLoading(world), bitmaps = createNativeTextureBitmap(world);
  events.length = 0;
  return { events, state, world, memory, owners, texture, data, api, bitmaps, file, cache };
}
const allocatedBitmap = f => f.events.find(e => e[0] === "allocate-object" && e[1] === 0x150)?.[2];

test("default source load uses native bitmap/XLoad and inclusive tiles with source lock retained", () => {
  const f = fixture();
  const pixels = f.owners.lockPixels(f.texture);
  assert.deepEqual([...pixels], [10,19,10,19,20,29,20,29,10,19,10,19,20,29,20,29]);
  assert.equal(f.events.filter(e => e[0] === "draw").length, 9);
  assert.deepEqual(f.events.filter(e => e[0] === "draw").map(e => [e[1].field0, e[1].field4]),
    [[0,0],[2,0],[4,0],[0,2],[2,2],[4,2],[0,4],[2,4],[4,4]]);
  assert.deepEqual([f.data.field17c, f.data.field180], [2, 2]);
  assert.equal(f.data.field134.fieldc, 1);
  assert.ok(f.events.some(e => e[0] === "free-object" && e[1] === allocatedBitmap(f)));
  f.owners.unlockPixels(f.texture);
  assert.equal(f.data.field134.field18.locks, 0);
});

test("cold variant composes source loading/drawing with remapping and balanced locks", () => {
  const f = fixture(4, 2);
  f.texture.field13c = 0; f.texture.field140 = 0;
  assert.deepEqual([...f.owners.lockPixels(f.texture)], [10,15,10,15,10,15,10,15]);
  assert.equal(f.texture.field138, 0); assert.equal(f.data.field134.fieldc, 0);
  assert.equal(f.data.field154[0].fieldc, 1);
  f.owners.unlockPixels(f.texture);
  f.owners.destroy(f.texture);
  assert.equal(f.cache.field0[0].fieldc, null);
});

test("nonmultiples use half extent and preserve row padding rather than clearing it", () => {
  const f = fixture(5, 3);
  const pixels = f.owners.lockPixels(f.texture);
  assert.equal(pixels.length, 24);
  assert.deepEqual([...pixels.subarray(5, 8)], [0x77, 0x77, 0x77]);
  assert.deepEqual([f.data.field17c, f.data.field180], [2, 1]);
  const diagnostics = f.events.filter(e => e[0] === "diagnostic");
  assert.ok(diagnostics.some(e => e[1] === 0x644ea0 && e[3] === 2 && e[4] === 5));
  assert.ok(diagnostics.some(e => e[1] === 0x644e5c && e[3] === 2 && e[4] === 3));
});

test("odd exact repeat counts use half repeat count times tile size, not half total extent", () => {
  const f = fixture(6, 10);
  f.owners.lockPixels(f.texture);
  assert.deepEqual([f.data.field17c, f.data.field180], [2, 4]);
});

test("single-repeat offsets take diagnostic branch despite exact divisibility", () => {
  const f = fixture(2, 2);
  f.owners.lockPixels(f.texture);
  assert.deepEqual([f.data.field17c, f.data.field180], [1, 1]);
  assert.equal(f.events.filter(e => e[0] === "diagnostic").length, 3);
});

test("a trial loads embedded textures and only opens a staged fallback on disk", () => {
  const embedded = fixture();
  embedded.world.trialTexturePath = () => null;
  embedded.world.localTexturePath = assert.fail;
  embedded.api.load(embedded.data, embedded.texture);
  assert.ok(embedded.events.some(event => event[0] === "decode"));
  for (const staged of [null, "C:\\Petz\\Resource\\Textures\\Coat.bmp"]) {
    const f = fixture(), opened = [];
    f.world.findResource = () => null;
    f.world.localTexturePath = assert.fail;
    f.world.trialTexturePath = () => staged;
    f.world.fopen = path => { opened.push(path); return null; };
    assert.throws(() => f.api.load(f.data, f.texture), error => error.nativeCode === 14);
    assert.deepEqual(opened, staged ? [staged] : []);
  }
});

test("draw callback mutates live area before native tile advancement", () => {
  const f = fixture(4, 2), draw = f.world.drawNativeBitmap;
  f.world.drawNativeBitmap = function (...args) {
    draw.apply(this, args);
    if (f.events.filter(e => e[0] === "draw").length === 1) args[3].field8 = 4;
  };
  f.api.load(f.data, f.texture);
  assert.deepEqual(f.events.filter(e => e[0] === "draw").map(e => [e[1].field0, e[1].field8]), [[0,2],[4,8],[0,4],[4,8]]);
});

test("native decoder failure destroys bitmap, frees source and rethrows live global code", () => {
  const f = fixture(), report = f.world.reportRawMemoryDiagnostic;
  f.world.decodeNativeBitmapMemory = () => { f.state.code = 8; throw nativeError(3); };
  f.world.reportRawMemoryDiagnostic = (...args) => {
    report(...args); if (args[2] === 0x74) f.state.code = 12;
  };
  assert.throws(() => f.api.load(f.data, f.texture), e => e.nativeCode === 12);
  assert.equal(f.data.field134.field18, null);
  assert.ok(f.events.some(e => e[0] === "free-object" && e[1] === allocatedBitmap(f)));
  assert.ok(f.events.some(e => e[0] === "diagnostic" && e[3] === 0x74 && e[4] === 8));
});

test("native drawing failure cleans allocated source and all nested locks", () => {
  const f = fixture();
  f.world.drawNativeBitmap = () => { f.state.code = 9; throw nativeError(9); };
  assert.throws(() => f.api.load(f.data, f.texture), e => e.nativeCode === 9);
  assert.equal(f.data.field134.field18, null); assert.equal(f.data.field134.fieldc, 0);
  assert.equal(f.events.filter(e => e[0] === "free-handle").length, 2);
});

test("ordinary drawing failure does not run native cleanup", () => {
  const f = fixture(), error = new Error("drawing unavailable");
  f.world.drawNativeBitmap = () => { throw error; };
  assert.throws(() => f.api.load(f.data, f.texture), e => e === error);
  assert.equal(f.data.field134.fieldc, 1);
  assert.equal(f.events.some(e => e[0] === "free-object" && e[1] === allocatedBitmap(f)), false);
});

test("offset-stage errors lie outside source catch and retain bitmap/source", () => {
  const f = fixture(); let calls = 0;
  f.world.getNativeBitmapRectangle = (_bitmap, output) => {
    if (++calls === 2) throw nativeError(6);
    Object.assign(output, { field0: 0, field4: 0, field8: 2, fieldc: 2 }); return output;
  };
  assert.throws(() => f.api.load(f.data, f.texture), e => e.nativeCode === 6);
  assert.equal(f.data.field134.fieldc, 1);
  assert.equal(f.events.some(e => e[0] === "free-object" && e[1] === allocatedBitmap(f)), false);
});

test("offset computation rereads rectangle for division, exactness and placement", () => {
  const f = fixture(6, 2); let calls = 0;
  f.world.getNativeBitmapRectangle = (_bitmap, output) => {
    calls++;
    Object.assign(output, { field0: 0, field4: 0, field8: calls === 4 ? 4 : 2, fieldc: 2 });
    return output;
  };
  f.api.load(f.data, f.texture);
  assert.equal(f.data.field17c, 4);
  assert.equal(calls, 6);
});

test("native bitmap constructor failure frees unpublished receiver before source handler", () => {
  const f = fixture(), library = {};
  f.data.field150 = library;
  f.world.getRawMemoryLibrary = () => { f.state.code = 4; throw nativeError(4); };
  assert.throws(() => f.api.load(f.data, f.texture), e => e.nativeCode === 4);
  const bitmap = allocatedBitmap(f);
  assert.equal(bitmap.field0.address, 0x5aa31c);
  assert.equal(f.events.filter(e => e[0] === "free-object" && e[1] === bitmap).length, 1);
});

test("a fully transparent texture reports a failed load before tiling", () => {
  const f = fixture(4, 4, 0, 0);
  assert.throws(() => f.api.load(f.data, f.texture), error => error.nativeCode === 9);
  assert.equal(f.state.code, 9);
  assert.equal(f.events.some(event => event[0] === "draw"), false);
  assert.equal(f.events.filter(event => event[0] === "free-object" && event[1] === allocatedBitmap(f)).length, 1);
});

test("zero-width tile fails explicitly rather than hanging or fabricating successful pixels", () => {
  const f = fixture(4, 4, 0, 2);
  assert.throws(() => f.api.load(f.data, f.texture), /positive bitmap tile width/);
  assert.equal(f.data.field134.fieldc, 1);
});

test("bitmap constructor clears only native fields; DIB dimensions and filename tail stay untouched", () => {
  const f = fixture(), bitmap = createNativeTextureBitmapStorage(new Uint8Array(0x150).fill(0x55));
  f.bitmaps.construct(bitmap, null);
  assert.deepEqual([bitmap.fieldc, bitmap.field110, bitmap.field112, bitmap.field118], [0,0,0,0]);
  assert.equal(bitmap.field10[0], 0); assert.equal(bitmap.field10[1], 0x55);
  assert.equal(bitmap.field11c.field0, 0x55555555); assert.equal(bitmap.field11c.field4, 0x55555555);
  assert.equal(bitmap.field11c.fieldc, null);
});

test("bitmap loading accepts null paths and forwards direct-DIB flags in reversed argument order", () => {
  const f = fixture(), bitmap = f.bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
  assert.equal(f.bitmaps.load(bitmap, null, 1, 3, 4), false);
  f.world.loadNativeBitmapDib = (_dib, bytes, third, second) => {
    assert.deepEqual(bytes, f.file); assert.deepEqual([third, second], [4, 3]); return 1;
  };
  assert.equal(f.bitmaps.load(bitmap, f.data.field24, 0, 3, 4), true);
  assert.deepEqual([bitmap.fieldc, bitmap.field110], [2, 1]);
});

test("failed direct DIB decode balances its lock and does not mark bitmap loaded", () => {
  const f = fixture(), bitmap = f.bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
  f.world.loadNativeBitmapDib = () => false;
  assert.equal(f.bitmaps.load(bitmap, f.data.field24, 0, 0, 0), false);
  assert.equal(bitmap.field110, 0);
  assert.equal(f.events.filter(e => e[0] === "free-handle").length, 1);
});

test("reload clears previous DIB and auxiliary ownership only after successful file acquisition", () => {
  const f = fixture(), bitmap = f.bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
  const pixels = new Uint8Array(7), auxiliary = {};
  bitmap.field110 = 1; bitmap.field11c.fieldc = pixels; bitmap.field114 = auxiliary;
  f.world.destroyNativeBitmapAuxiliary = (value, flags) => {
    assert.equal(value, auxiliary); assert.equal(flags, 1); f.events.push(["delete-aux"]);
  };
  assert.equal(f.bitmaps.load(bitmap, f.data.field24, 1, 0, 0), true);
  assert.ok(f.events.some(e => e[0] === "free-object" && e[1] === pixels));
  assert.equal(bitmap.field114, null);
});

test("bitmap reset releases shared sprite elements at zero count but retains vector allocation", () => {
  const f = fixture(), bitmap = f.bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
  const first = {}, second = {}, shared = { field0: 1, field84: [first, null, second], field88: 3 };
  bitmap.field148 = shared;
  f.world.destroyNativeBitmapSpriteData = value => f.events.push(["sprite-destroy", value]);
  f.bitmaps.reset(bitmap);
  assert.deepEqual(f.events.filter(e => e[0] === "sprite-destroy").map(e => e[1]), [first, second]);
  assert.equal(shared.field88, 0); assert.equal(bitmap.field148, null);
  assert.equal(f.events.some(e => e[0] === "free-object" && (e[1] === shared || e[1] === shared.field84)), false);
});

test("truncated nonindexed pixels and asynchronous drawing override remain explicit failures", () => {
  const f = fixture(), decode = f.world.decodeNativeBitmapMemory;
  delete f.world.drawNativeBitmap;
  f.world.decodeNativeBitmapMemory = function (...args) {
    decode.apply(this, args); args[0].field11c.field8 = 32;
  };
  assert.throws(() => f.api.load(f.data, f.texture), /in-bounds pixel/);
  const g = fixture(); g.world.drawNativeBitmap = () => Promise.resolve();
  assert.throws(() => g.api.load(g.data, g.texture), /synchronous drawNativeBitmap/);
});

test("default indexed tile drawing writes native bottom-up pixels and retains the native nested locks", () => {
  const f = fixture(); delete f.world.drawNativeBitmap;
  assert.deepEqual([...f.owners.lockPixels(f.texture)],
    [20,29,20,29,10,19,10,19,20,29,20,29,10,19,10,19]);
  assert.equal(f.data.field134.fieldc, 5);
  f.owners.unlockPixels(f.texture);
  assert.equal(f.data.field134.fieldc, 4);
  f.texture.field13c = 0; f.texture.field140 = 0;
  assert.deepEqual([...f.owners.lockPixels(f.texture)], [10,15,10,15,10,15,10,15,10,15,10,15,10,15,10,15]);
  assert.equal(f.data.field134.fieldc, 4);
  f.owners.unlockPixels(f.texture);
  f.owners.destroy(f.texture);
  assert.equal(f.data.field134.field18, null);
  assert.equal(f.data.field154[0], null);
  assert.equal(f.cache.field0[0].fieldc, null);
});

test("a pet and a garment can share a bitmap name without sharing reversed rows", () => {
  const tile = Uint8Array.of(10, 11, 12, 13, 20, 21, 22, 23, 30, 31, 32, 33);
  const f = fixture(4, 8, 4, 3, tile);
  delete f.world.drawNativeBitmap;
  f.world.compareNativeTexturePaths = () => 0;
  const make = () => f.owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144)), null,
    new TextEncoder().encode("Coat.bmp\0"), 4, 8, 1, -1, true);
  const coat = make(), copy = make();
  assert.equal(coat.field134, copy.field134);
  const live = f.owners.lockPixels(coat), clothing = f.owners.lockPixels(f.texture);
  for (let row = 0; row < 8; row++) {
    const expected = tile.subarray(row % 3 * 4, row % 3 * 4 + 4);
    assert.deepEqual(live.subarray(row * 4, row * 4 + 4), expected);
    assert.deepEqual(clothing.subarray((7 - row) * 4, (8 - row) * 4), expected);
  }
  f.owners.unlockPixels(coat);
  f.owners.unlockPixels(f.texture);
  for (const texture of [copy, coat, f.texture]) f.owners.destroy(texture);
});

test("a 24-pixel garment pattern fills the partial right and bottom tiles of a 256-pixel texture", () => {
  const tile = Uint8Array.from({ length: 24 * 24 }, (_, i) => i % 251);
  const f = fixture(256, 256, 24, 24, tile);
  delete f.world.drawNativeBitmap;
  const pixels = f.owners.lockPixels(f.texture);
  for (let y = 0; y < 256; y++) {
    const start = (255 - y) * 256;
    const expected = Uint8Array.from({ length: 256 }, (_, x) => tile[(y % 24) * 24 + x % 24]);
    assert.deepEqual(pixels.subarray(start, start + 256), expected);
  }
  assert.deepEqual([f.data.field17c, f.data.field180], [128, 128]);
  f.owners.unlockPixels(f.texture);
  f.owners.destroy(f.texture);
  assert.equal(f.data.field134.field18, null);
  assert.equal(f.cache.field0[0].fieldc, null);
});

test("final bitmap deletion failure stays outside the source-memory cleanup handler", () => {
  const f = fixture();
  f.world.destroyNativeBitmap = () => { throw nativeError(5); };
  assert.throws(() => f.api.load(f.data, f.texture), e => e.nativeCode === 5);
  assert.equal(f.data.field134.fieldc, 1);
  assert.deepEqual([f.data.field17c, f.data.field180], [2, 2]);
  assert.equal(f.events.some(e => e[0] === "diagnostic" && e[3] === 0x74), false);
});

test("offset division by zero is an explicit x86 fault after allocation, not successful infinity", () => {
  const f = fixture(-1, -1, 0, 2);
  assert.throws(() => f.api.load(f.data, f.texture), /valid x86 signed division/);
  assert.equal(f.data.field134.fieldc, 1);
  assert.equal(f.events.some(e => e[0] === "free-object" && e[1] === allocatedBitmap(f)), false);
});

test("truncated bitmap input fails without marking a loaded image or silently substituting bytes", () => {
  const f = fixture(); delete f.world.decodeNativeBitmapMemory;
  assert.throws(() => f.api.load(f.data, f.texture), /in-bounds native byte pointer/);
  assert.equal(allocatedBitmap(f).field110, 0);
  assert.equal(f.data.field134.field18, null);
});

test("tiling matrix preserves inclusive edges and repeat-count centering thresholds", () => {
  const cases = [[0,1,0], [1,1,0], [2,1,1], [3,1,1], [5,2,2], [6,2,2], [8,3,4], [9,3,3]];
  for (const [width, tileWidth, x] of cases) {
    for (const [height, tileHeight, y] of cases) {
      const f = fixture(width, height, tileWidth, tileHeight);
      f.owners.lockPixels(f.texture);
      assert.deepEqual([f.data.field17c, f.data.field180], [x, y], `${width}x${height}, tiles ${tileWidth}x${tileHeight}`);
      assert.equal(f.events.filter(e => e[0] === "draw").length,
        (Math.floor(width / tileWidth) + 1) * (Math.floor(height / tileHeight) + 1));
      f.owners.destroy(f.texture);
      assert.equal(f.cache.field0[0].fieldc, null);
    }
  }
});

test("new rows rebase horizontal origin to zero rather than the initial bitmap rectangle left", () => {
  const f = fixture(); let calls = 0;
  f.world.getNativeBitmapRectangle = (_bitmap, output) => {
    Object.assign(output, ++calls === 1
      ? { field0: 1, field4: 1, field8: 3, fieldc: 3 }
      : { field0: 0, field4: 0, field8: 2, fieldc: 2 });
    return output;
  };
  f.api.load(f.data, f.texture);
  assert.deepEqual(f.events.filter(e => e[0] === "draw").map(e => [e[1].field0, e[1].field4]),
    [[1,1],[3,1],[0,3],[2,3],[4,3]]);
});

test("bitmap and file-memory library clones are released without releasing source library", () => {
  const f = fixture(), sourceLibrary = {}, deleted = [];
  f.data.field150 = sourceLibrary;
  f.world.getRawMemoryLibrary = parent => ({ parent });
  f.world.getRawMemoryLibraryHandles = () => [f.world.getShlGlobals().field518, null];
  f.world.deleteRawMemoryLibrary = (library, flags) => {
    assert.equal(flags, 1); deleted.push(library);
  };
  f.api.load(f.data, f.texture);
  assert.equal(deleted.length, 2);
  assert.equal(deleted[0].parent, deleted[1]);
  assert.equal(deleted[1].parent, sourceLibrary);
  assert.equal(f.data.field150, sourceLibrary);
});
