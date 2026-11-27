import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { playsceneBmp } from "./playscene-fixture.mjs";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeTextureBitmap, createNativeTextureBitmapStorage } from "../../web/petz/native-texture-bitmap.js";
import { createNativeTextureCodec, createNativeBitmapPaletteTables } from "../../web/petz/native-texture-codec.js";
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { createNativeTextureDataStorage } from "../../web/petz/native-texture-images.js";
import { createNativeTextureCacheStorage } from "../../web/petz/native-texture-sources.js";
import { createNativeTextureOwnership, createNativeTextureStorage } from "../../web/petz/native-texture-ownership.js";
import { createNativeResourceModuleRegistry, registerNativeResourceModules } from "../../web/petz/native-texture-resources.js";

function installedBitmap(context, ...relativePath) {
  const game = process.env.PETZ_GAME_DIR;
  if (!game) {
    context.skip("Set PETZ_GAME_DIR for installed BMP integration");
    return null;
  }
  const path = join(game, ...relativePath);
  try {
    if (statSync(path).isFile()) return readFileSync(path);
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
  }
  context.skip(`Missing installed bitmap ${relativePath.join("/")}`);
  return null;
}

test("authored texture bitmap: resource loading converts padded 24-bit rows to native RGB555", () => {
  const file = new Uint8Array(54 + 24), header = new DataView(file.buffer);
  header.setUint16(0, 0x4d42, true);
  header.setUint32(2, file.length, true);
  header.setUint32(10, 54, true);
  header.setUint32(14, 40, true);
  header.setInt32(18, 3, true);
  header.setInt32(22, 2, true);
  header.setUint16(26, 1, true);
  header.setUint16(28, 24, true);
  header.setUint32(34, 24, true);
  file.set([
    255, 0, 0, 0, 255, 0, 0, 0, 255, 0xbb, 0xcc, 0xdd,
    255, 255, 255, 7, 7, 7, 19, 44, 65, 0xee, 0xff, 0xaa,
  ], 54);
  const sha256 = createHash("sha256").update(file).digest("hex");
  const registry = createNativeResourceModuleRegistry();
  const [module] = registerNativeResourceModules(registry, [{
    module: { container: "Authored.dll", size: file.length, sha256 },
    resources: [{
      metadata: { type: "BMP", name: "PAINT", language: "1033", offset: 0, size: file.length, sha256 },
      bytes: file,
    }],
  }]);
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const shell = { field298: 16, flag18: 0, field518: module, field52c: 0, field520: 0 };
  const world = { ...heap.hostServices, ...registry.hostServices, getShlGlobals: () => shell, updateInitGasGuage() {} };
  const bitmaps = createNativeTextureBitmap(world), baseline = heap.diagnostics();
  const bitmap = bitmaps.construct(world.allocateNativePetConstruction(0x150), null);
  assert.equal(bitmaps.load(bitmap, new TextEncoder().encode("Paint.bmp\0"), 1, 0, 0), true);
  const dib = bitmap.field11c;
  assert.deepEqual([bitmap.fieldc, bitmap.field110, dib.field4, dib.field0, dib.field8], [2, 1, 3, 2, 24]);
  assert.deepEqual(dib.fieldc, Uint8Array.of(
    0x1f, 0, 0xe0, 0x03, 0, 0x7c, 0, 0, 0, 0, 0, 0,
    0xff, 0x7f, 0, 0, 0xa2, 0x20,
  ));
  assert.deepEqual(registry.diagnostics(), { loads: 1, releases: 1, outstandingLoads: 0 });
  assert.deepEqual([heap.diagnostics().globalAllocations, heap.diagnostics().globalLocks], [0, 0]);
  bitmaps.destroy(bitmap, 1);
  assert.deepEqual(heap.diagnostics(), baseline);
});

const retail = process.env.PETZ_VERIFY_RETAIL === "1";
const wallpapers = [
  ["Autumn.bmp", 4, 3],
  ["Beach.bmp", 5, 2],
  ["Blue Carpet.bmp", 7, 4],
];
for (const [name, authoredWidth, authoredHeight] of wallpapers) {
  test(`${retail ? "installed" : "authored texture bitmap:"} ${name} decodes through direct DIB and real source drawing with owned cleanup`,
    context => {
      const input = retail ? installedBitmap(context, "Resource", "Wallpaper", name)
        : playsceneBmp(authoredWidth, authoredHeight, 8);
      if (input === null) return;
      if (!retail) {
        // Distinct palette colours and the reserved indices for black, white and transparency.
        for (let index = 0; index < 256; index++) input.set([index, 255 - index, index ^ 85, 0], 54 + index * 4);
        for (const index of [0, 245]) input.fill(0, 54 + index * 4, 57 + index * 4);
        // The codec fills row padding with the palette mapping of its key (250).
        for (const index of [247, 250, 255]) input.fill(255, 54 + index * 4, 57 + index * 4);
        input.set([0, 253, 255, 3], 1078);
      }
      const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
      const width = view.getInt32(18, true), height = view.getInt32(22, true);
      assert.equal(view.getUint16(28, true), 8);
      assert.equal(view.getUint32(30, true), 0);
      const pixelOffset = view.getUint32(10, true), stride = (width + 3) & ~3;
      const module = {}, handles = new Set(), allocations = new Set();
      const world = {
        getShlGlobals: () => ({ flag18: 0, field518: module, field52c: 0, field520: 0 }),
        updateInitGasGuage() {},
        getLastError: () => 0,
        reportRawMemoryDiagnostic() {},
        findResource(owner, resource, type) {
          assert.equal(owner, module); assert.equal(resource, "Coat"); assert.equal(type, "bmp");
          return input;
        },
        sizeofResource: () => input.length,
        loadResource: () => input,
        lockResource: () => input,
        freeResource() {},
        allocateNativePetConstruction(size) {
          const bytes = new Uint8Array(size);
          allocations.add(bytes); return bytes;
        },
        freeNativePetConstruction(bytes) { assert.ok(allocations.delete(bytes)); },
        globalAlloc(_flags, size) {
          const handle = { bytes: new Uint8Array(size), locks: 0 };
          handles.add(handle); return handle;
        },
        globalLock(handle) { handle.locks++; return handle.bytes; },
        globalUnlock(handle) { handle.locks--; },
        globalFree(handle) { assert.equal(handle.locks, 0); assert.ok(handles.delete(handle)); },
      };
      const api = createNativeTextureBitmap(world);
      const bitmap = api.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
      const path = new TextEncoder().encode("Coat.bmp\0");
      for (const preserveRows of [0, 1]) {
        assert.equal(api.load(bitmap, path, 0, 0, preserveRows), true);
        const dib = bitmap.field11c;
        assert.deepEqual([bitmap.fieldc, bitmap.field110, dib.field4, dib.field0, dib.field8],
          [2, 1, width, height, 32]);
        const expected = new Uint8Array(width * height * 4);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const sourceY = preserveRows ? y : height - 1 - y;
            const index = input[pixelOffset + sourceY * stride + x];
            const offset = (y * width + x) * 4;
            expected.set(input.subarray(54 + index * 4, 57 + index * 4), offset);
            expected[offset + 3] = index === 253 ? 0 : 255;
          }

        }
        assert.deepEqual(dib.fieldc, expected);
        assert.equal(handles.size, 0);
        assert.equal(allocations.size, 1);
      }
      api.destroy(bitmap, 0);
      assert.equal(allocations.size, 0);
      assert.equal(handles.size, 0);

      const palette = input.slice(54, 1078), tables = createNativeBitmapPaletteTables(palette);
      const cache = { field0: null, field4: 0, field8: 0 };
      world.getNativeTextureCache = () => cache;
      world.allocateNativeTextureCache = size => createNativeTextureCacheStorage(new Uint8Array(size));
      world.getNativeBitmapDibPalette = () => palette;
      world.getNativeBitmapPaletteLookup = () => tables.lookup;
      world.getNativeBitmapColorMap = () => tables.colorMap;
      world.allocateNativePetConstruction = size => {
        const bytes = new Uint8Array(size), value = size === 0x150 ? createNativeTextureBitmapStorage(bytes)
          : size === 0x184 ? createNativeTextureDataStorage(bytes) : bytes;
        allocations.add(value); return value;
      };
      const owners = createNativeTextureOwnership(world);
      const texture = owners.constructSource(createNativeTextureStorage(new Uint8Array(0x144)),
        null, path, width, height, 1, -1);
      allocations.add(texture);
      const pixels = owners.lockPixels(texture), expected = new Uint8Array(stride * height);
      expected.fill(retail ? tables.colorMap[250] : 247);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const index = input[pixelOffset + (height - 1 - y) * stride + x];
          expected[y * stride + x] = index === 0 ? 245 : index === 255 ? 247 : index;
        }
      }
      assert.deepEqual(pixels, expected);
      assert.deepEqual([texture.field134.field17c, texture.field134.field180],
        [Math.trunc(width / 2), Math.trunc(height / 2)]);
      assert.equal(texture.field134.field134.fieldc, 2);
      assert.equal(handles.size, 1);
      owners.unlockPixels(texture);
      owners.destroy(texture);
      assert.equal(handles.size, 0);
      assert.equal(allocations.size, 0);
      assert.equal(cache.field0[0].fieldc, null);
    });
}

test(`${retail ? "installed" : "authored texture bitmap:"} 24-bit skin preserves native 555 output stride and final scratch DWORD overread`,
  context => {
    const file = retail ? installedBitmap(context, "Skinz", "Default.bmp") : playsceneBmp(4, 3, 24);
    if (file === null) return;
    const header = new DataView(file.buffer, file.byteOffset, file.byteLength);
    const width = header.getInt32(18, true), height = header.getInt32(22, true);
    assert.equal(header.getUint16(28, true), 24);
    assert.equal(header.getUint32(30, true), 0);
    const stride = (width * 3 + 3) & ~3, offset = header.getUint32(10, true);
    const expected = new Uint8Array(stride * height), output = new DataView(expected.buffer);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const source = offset + y * stride + x * 3;
        output.setUint16(y * stride + x * 2,
          (file[source] >>> 3) | ((file[source + 1] >>> 3) << 5) | ((file[source + 2] >>> 3) << 10), true);
      }
    }
    for (const exposedTail of [0, 1]) {
      const requests = [], scratch = new Set(), allocated = new Set(), locks = new Map();
      const world = {
        getShlGlobals: () => ({ field298: 16 }),
        updateInitGasGuage() {},
        globalAlloc(flags, size) {
          requests.push([flags, size]);
          const bytes = new Uint8Array(size + exposedTail);
          scratch.add(bytes); return bytes;
        },
        globalLock(bytes) { locks.set(bytes, (locks.get(bytes) ?? 0) + 1); return bytes; },
        globalUnlock(bytes) { locks.set(bytes, locks.get(bytes) - 1); },
        globalFree(bytes) { assert.equal(locks.get(bytes), 0); assert.ok(scratch.delete(bytes)); },
        allocateNativePetConstruction(size) {
          const bytes = new Uint8Array(size).fill(0xee); allocated.add(bytes); return bytes;
        },
        freeNativePetConstruction(bytes) { assert.ok(allocated.delete(bytes)); },
      };
      const bitmaps = createNativeTextureBitmap(world);
      const bitmap = bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
      bitmap.fieldc = 2;
      const input = { field18: file, field4: null, fieldc: 0, field8: file.length };
      const decode = () => createNativeTextureCodec(world).decode(bitmap, input, 250, 1);
      if (!exposedTail) {
        assert.throws(decode, /in-bounds/);
        assert.equal(scratch.size, 1);
        const lastPixel = (height - 1) * stride + (width - 1) * 2;
        assert.deepEqual(bitmap.field11c.fieldc.subarray(0, lastPixel), expected.subarray(0, lastPixel));
      } else {
        decode();
        assert.deepEqual(bitmap.field11c.fieldc, expected);
        assert.equal(scratch.size, 0);
      }
      assert.deepEqual(requests, [[0x2002, stride * height]]);
      assert.deepEqual([bitmap.field11c.field4, bitmap.field11c.field0, bitmap.field11c.field8],
        [width, height, 24]);
      assert.equal(input.fieldc, 1);
      createNativeRawMemory(world).unlock(input);
      assert.equal(locks.get(file), 0);
      bitmaps.destroy(bitmap, 0);
      assert.equal(allocated.size, 0);
    }
  });
