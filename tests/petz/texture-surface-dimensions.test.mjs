import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "../../web/petz/native-actor-storage.js";
import { createNativeWorldRendererSurfaces } from "../../web/petz/native-world-renderer-surfaces.js";
import { createNativeCircleTexture } from "../../web/petz/native-circle-texture.js";
import { texturePlacement, optionalTexturePlacement, traceTexturePlacement,
  sampleTexture, validateTextureSource } from "../../web/shared/texture-placement.js";
import { NativeFuzzLookup, nativeTexturePixel, rasterNativeBall,
  rasterNativeClippedCircle } from "../../web/shared/ball-surface.js";
import { NativeLineFuzzLookup, rasterNativeLine } from "../../web/shared/line-surface.js";
import { rawOrientationTrace } from "../../web/shared/texture-orientation.js";
import { previewTextureList, previewTextureSources } from "../../web/petz/editor/preview-model.js";
import { remapIndividualTexture, validateTextureSource as validateIndexedSource } from "../../web/petz/individual-surface.js";
import { createBrowserPetEditorPreview } from "../../web/petz/browser-pet-editor-tool.js";
import { createNativeResourceModuleRegistry, registerNativeResourceModules } from "../../web/petz/native-texture-resources.js";
import { NativeRandom } from "../../web/petz/goal-selection.js";
import { installSoftwareCanvas } from "../../tools/petz/pet_picture/canvas.mjs";

const hex = value => value.toString(16).padStart(2, "0");
const PALETTE = Array.from({ length: 256 }, (_, i) =>
  i === 245 ? "#ffffff" : i === 80 ? "#ff4200" : `#${hex(255 - i)}${hex((i * 3) & 255)}${hex(i)}`);

function bmp8(width, height, indices) {
  const stride = (width + 3) & ~3, start = 14 + 40 + 256 * 4;
  const bytes = new Uint8Array(start + stride * height), view = new DataView(bytes.buffer);
  bytes[0] = 0x42; bytes[1] = 0x4d;
  view.setUint32(2, bytes.length, true); view.setUint32(10, start, true);
  view.setUint32(14, 40, true); view.setInt32(18, width, true); view.setInt32(22, height, true);
  view.setUint16(26, 1, true); view.setUint16(28, 8, true);
  for (let i = 0; i < 256; i++) {
    const color = PALETTE[i], at = 54 + i * 4;
    bytes[at] = parseInt(color.slice(5, 7), 16);
    bytes[at + 1] = parseInt(color.slice(3, 5), 16);
    bytes[at + 2] = parseInt(color.slice(1, 3), 16);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) bytes[start + (height - 1 - y) * stride + x] = indices[y * width + x];
  }
  return bytes;
}

function nativeFixture(bmpWidth, bmpHeight, surfaceWidth, surfaceHeight) {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const world = { ...heap.hostServices, getNativeCircleTextureStackBytes: n => new Uint8Array(n).fill(0xa5) };
  const alloc = n => world.allocateNativePetConstruction(n);
  const view = (raw, length, pointers = []) => {
    const v = createNativeHeapRecordViews(heap, raw);
    for (const offset of pointers) v.pointers.add(offset);
    return v.record(0, length);
  };
  const s = createNativeWorldRendererSurfaces(world).constructSurface(alloc(0xac));
  s.field1c = 300;
  const stride = (surfaceWidth + 3) & ~3;
  const pixels = alloc(stride * surfaceHeight);
  const texture = view(alloc(0x138), 0x138, [0, 0x134]);
  const source = view(alloc(0x184), 0x184);
  const pen = view(alloc(64), 64, [0x10, 0x30]);
  const angles = view(alloc(8), 8);
  const out = view(alloc(4), 4);
  const table = { address: 123 };
  const period = (size, extent) => {
    const count = Math.trunc(extent / size);
    return count >= 2 && count * size === extent ? size * Math.trunc(count / 2) : Math.trunc(extent / 2);
  };
  source.field17c = period(bmpWidth, surfaceWidth);
  source.field180 = period(bmpHeight, surfaceHeight);
  texture.field134 = source;
  texture.field0 = table;
  pen.field10 = texture;
  pen.field30 = angles;
  world.invokeNativeTextureSurfaceVirtual = (receiver, captured, slot, rect) => {
    assert.equal(receiver, texture);
    assert.equal(captured, table);
    if (slot === 4) return pixels;
    if (slot === 0x10) return stride;
    if (slot === 0xc) {
      Object.assign(rect, { field0: 0, field4: 0, field8: surfaceWidth, fieldc: surfaceHeight });
      return rect;
    }
    assert.fail(`unexpected slot ${slot}`);
  };
  return { heap, world, s, stride, pixels, pen, angles, out, api: createNativeCircleTexture(world) };
}

test("texturePlacement matches native CircleTexture across custom surface dimensions", () => {
  const cases = [
    [32, 32, 32, 32, [[21, 0, 0, 0], [15, 0, 12, -16], [10, 2, 100, -140]]],
    [16, 16, 64, 32, [[21, 0, 0, 0], [16, 4, 90, -70], [12, 0, 320, -240]]],
    [32, 32, 512, 512, [[64, 0, 0, 0], [40, 5, 256, -256]]],
    [30, 30, 30, 30, [[15, 0, 0, 0], [11, 2, 20, -20]]],
  ];
  for (const [bw, bh, sw, sh, samples] of cases) {
    const f = nativeFixture(bw, bh, sw, sh);
    for (const [size, fuzz, ax, ay] of samples) {
      f.pen.fieldc = fuzz;
      f.angles.field0 = ax;
      f.angles.field4 = ay;
      const expected = texturePlacement(bw, bh, size + fuzz, ax, ay, sw, sh);
      const result = f.api.prepare(f.s, f.pen, size, f.out);
      assert.equal(result.byteOffset - f.pixels.byteOffset, expected.y * f.stride + expected.x);
      assert.deepEqual([f.angles.field0, f.angles.field4], [expected.horizontal, expected.vertical]);
    }
    assert.deepEqual(f.heap.stackDiagnostics(), { frames: 0, bytes: 0 });
  }
});

test("centered motif in a 32x32 surface renders centered and upright on a 21px ball", () => {
  installSoftwareCanvas();
  // 32x32 background (palette 80, orange) with an asymmetric centered white (245) badge:
  // a horizontal bar in top half (rows 11..13, cols 11..20) and a right dot in bottom half (rows 18..20, cols 18..20).
  const indices = new Uint8Array(32 * 32).fill(80);
  for (let y = 11; y <= 13; y++) for (let x = 11; x <= 20; x++) indices[y * 32 + x] = 245;
  for (let y = 18; y <= 20; y++) for (let x = 18; x <= 20; x++) indices[y * 32 + x] = 245;

  const list = previewTextureList(new Map([["texture list", ["\\resource\\textures\\custom\\badge.bmp 0 32 32"]]]), { looseTextures: true });
  assert.deepEqual(list, [{ name: "BADGE", mode: 0, width: 32, height: 32 }]);
  const sources = previewTextureSources([[0, 80]], list, new Map([["BADGE", [bmp8(32, 32, indices)]]]), PALETTE);
  const indexed = sources.get(0);
  assert.equal(indexed.surfaceWidth, 32);
  assert.equal(indexed.surfaceHeight, 32);
  const tile = remapIndividualTexture(indexed, 80, PALETTE);
  assert.equal(tile.surfaceWidth, 32);
  assert.equal(tile.surfaceHeight, 32);

  const random = new NativeRandom(1);
  const lookup = new NativeFuzzLookup(() => random.next());
  const ball = rasterNativeBall({
    radius: 11, fuzz: 0, color: PALETTE[80], lookup, source: tile,
    horizontal: 0, vertical: 0, colorIndex: 80, outline: -1,
  });
  assert.deepEqual([ball.placement.x, ball.placement.y], [5, 5]);

  const pixelAt = (x, y) => {
    const at = (y * ball.width + x) * 4;
    return [ball.data[at], ball.data[at + 1], ball.data[at + 2], ball.data[at + 3]];
  };
  // Top bar: source y=12, x=15 maps to screen y=7, x=10 inside the 21px ball (21px extent -> 22px height, rows 0..20).
  assert.deepEqual(pixelAt(10, 7), [255, 255, 255, 255], "top bar must appear in the upper half of the ball");
  // Bottom-right dot: source y=19, x=19 maps to screen y=14, x=14.
  assert.deepEqual(pixelAt(14, 14), [255, 255, 255, 255], "bottom-right dot must appear in the lower right");
  // Bottom-left quadrant (source y=19, x=12 -> screen y=14, x=7) must stay orange (verifying upright orientation).
  assert.deepEqual(pixelAt(7, 14), [255, 66, 0, 255], "lower left must stay orange");

  // SampleTexture and rasterNativeLine also center inside the 32x32 surface.
  const sampled = sampleTexture(tile, 21, 0, 0);
  assert.deepEqual([sampled.placement.x, sampled.placement.y], [5, 5]);
  const lineLookup = new NativeLineFuzzLookup(() => random.next());
  const line = rasterNativeLine({
    a: { x: 0, y: 0 }, b: { x: 0, y: 10 }, startRadius: 5, endRadius: 5,
    startWidth: 1, endWidth: 1, color: PALETTE[80], lookup: lineLookup, source: tile,
  });
  assert.equal(line.placement.x, Math.trunc((32 - line.width) / 2));
  assert.equal(line.placement.y, Math.trunc((32 - line.height) / 2));
});

test("large 512x512 custom surfaces are preserved and oversized balls on small surfaces fall back safely", () => {
  installSoftwareCanvas();
  const big = new Uint8Array(512 * 512).fill(80);
  big[300 * 512 + 300] = 245;
  const list = previewTextureList(new Map([["texture list", ["big.bmp 0 512 512"]]]), { looseTextures: true });
  const sources = previewTextureSources([[0, 80]], list, new Map([["BIG", [bmp8(512, 512, big)]]]), PALETTE);
  const indexed = sources.get(0);
  assert.deepEqual([indexed.width, indexed.height, indexed.surfaceWidth, indexed.surfaceHeight], [512, 512, 512, 512]);
  validateIndexedSource(indexed);
  const remapped = remapIndividualTexture(indexed, 80, PALETTE);
  validateTextureSource(remapped);
  assert.deepEqual([remapped.width, remapped.height, remapped.surfaceWidth, remapped.surfaceHeight], [512, 512, 512, 512]);
  assert.deepEqual(texturePlacement(512, 512, 64, 0, 0, 512, 512), {
    x: 224, y: 224, diameter: 64, periodX: 256, periodY: 256, rebased: false, horizontal: 0, vertical: 0,
  });

  // Oversized ball (diameter 39 > 32) on a 32x32 surface: strict texturePlacement throws,
  // while optional placement, orientation trace, ball and clipped-circle rasterizers fall back cleanly.
  const smallTile = Object.assign(new ImageData(new Uint8ClampedArray(32 * 32 * 4), 32, 32), { surfaceWidth: 32, surfaceHeight: 32 });
  assert.throws(() => texturePlacement(32, 32, 39, 0, 0, 32, 32), /cannot fit/);
  assert.equal(optionalTexturePlacement(32, 32, 39, 0, 0, 32, 32), null);
  assert.equal(traceTexturePlacement(32, 32, 39, 0, 0, true, 32, 32, true).placement, null);
  const trace = rawOrientationTrace([[0, 0, 0], [10, 0, 0]], 32, 32, 39, null, null, null, null, null, 32, 32);
  assert.equal(trace[0].placement, null);
  assert.equal(trace[1].placement, null);

  const random = new NativeRandom(2);
  const lookup = new NativeFuzzLookup(() => random.next());
  const ball = rasterNativeBall({
    radius: 20, fuzz: 0, color: PALETTE[80], lookup, source: smallTile,
    horizontal: 0, vertical: 0, colorIndex: 80, outline: -1,
  });
  assert.equal(ball.placement, null);
  // Center pixel falls back to solid fill color #ff4200.
  const mid = (Math.trunc(ball.height / 2) * ball.width + Math.trunc(ball.width / 2)) * 4;
  assert.deepEqual([...ball.data.subarray(mid, mid + 4)], [255, 66, 0, 255]);

  const clipped = rasterNativeClippedCircle({
    parent: { radius: 22, fuzz: 0, outline: -1 },
    geometry: { extent: 40, bounds: { left: -20, top: -20, right: 20, bottom: 20 } },
    material: { color: PALETTE[80], outlineColor: null, fuzz: 0, outline: -1, colorIndex: 80 },
    lookup, source: smallTile, horizontal: 0, vertical: 0,
  });
  assert.equal(clipped.placement, null);
  assert.ok(clipped.paintedPixels > 0);

  const lineLookup = new NativeLineFuzzLookup(() => random.next());
  const skippedLine = rasterNativeLine({
    a: { x: 0, y: 0 }, b: { x: 50, y: 0 }, startRadius: 5, endRadius: 5,
    startWidth: 1, endWidth: 1, color: PALETTE[80], lookup: lineLookup, source: smallTile,
    skipOversizedTexture: true,
  });
  assert.equal(skippedLine, null);
  // Non-multiple-of-4 surface width aligns stride to 4 bytes like native textures.
  const narrow = Object.assign(new ImageData(new Uint8ClampedArray(30 * 30 * 4).fill(255), 30, 30), { surfaceWidth: 30, surfaceHeight: 30 });
  const px = nativeTexturePixel(narrow, { x: 7, y: 7 }, 0, 0);
  assert.deepEqual([...px], [255, 255, 255, 255]);
});

test("Pet Editor preview resolves loose local textures only when breed modules lack the BMP", () => {
  const registry = createNativeResourceModuleRegistry();
  const stockBmp = Uint8Array.of(1, 2, 3, 4);
  const localBmp = Uint8Array.of(9, 8, 7, 6);
  const modules = registerNativeResourceModules(registry, [
    { module: { container: "Dogz/Testdog.dog", size: 4, sha256: "1".repeat(64) }, resources: [
      { metadata: Object.freeze({ name: "STOCK", type: "BMP", language: "1033", offset: 0, size: stockBmp.length, sha256: "2".repeat(64), container: "Dogz/Testdog.dog" }), bytes: stockBmp },
    ] },
    { module: { container: "Dogz 5 Rez.dll", size: 4, sha256: "3".repeat(64) }, resources: [] },
  ]);
  const provider = { breedId: "dog-test", species: "dog", modules, breedModuleBytes: Uint8Array.of(0) };
  const preview = createBrowserPetEditorPreview({
    breeds: [{ provider }], registry,
    localTexture: name => name === "CUSTOM" || name === "STOCK" ? localBmp : null,
  });
  const answer = preview.read("dog-test", { resources: [
    { type: "BMP", name: "STOCK" },
    { type: "BMP", name: "CUSTOM" },
    { type: "BMP", name: "MISSING" },
  ] });
  assert.deepEqual(answer.resources[0].bytes, [stockBmp, null], "module BMP takes precedence over local texture");
  assert.deepEqual(answer.resources[1].bytes, [localBmp], "missing module BMP falls back to local texture");
  assert.deepEqual(answer.resources[2].bytes, [null, null], "absent texture stays null");
  answer.resources[1].bytes[0][0] = 0;
  assert.equal(localBmp[0], 9, "preview returns a copy without mutating the source buffer");
});
