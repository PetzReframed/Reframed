import assert from "node:assert/strict";
import test from "node:test";
import { encodeAnimatedGif } from "../../web/shared/animated-gif.js";
import { encodePhotoRgbaPng } from "../../web/shared/browser-photo-encoding.js";
import {
  browserPictureJxlChosen,
  browserPictureJxlFileInfo,
  browserPictureJxlPhotoTurns,
  browserPictureJxlPixels,
  loadBrowserPictureJxl,
} from "../../web/shared/browser-picture-jxl.js";
import {
  PROVENANCE_FLAGS,
  PROVENANCE_FORMAT,
  PROVENANCE_GIF_APP_ID,
  PROVENANCE_PAIR_ROWS,
  PROVENANCE_PNG_CHUNK,
  PROVENANCE_TOOL,
  PROVENANCE_VERSION,
  attachJxlProvenance,
  attachPngProvenance,
  decodeProvenanceRecord,
  detectPixelWatermarkRgba,
  embedPixelWatermarkRgba,
  encodeProvenanceRecord,
  readContainerProvenance,
  readGifProvenance,
  readJxlProvenance,
  readPngProvenance,
} from "../../web/shared/image-provenance.js";

function makeSyntheticScene(width, height, { transparentBorder = false, textured = false } = {}) {
  const rgba = new Uint8ClampedArray(width * height * 4);
  let state = 0x13579bdf;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 24;
  };
  const palette = [
    [196, 152, 108],
    [120, 82, 54],
    [232, 224, 210],
    [48, 44, 42],
    [168, 198, 232],
    [92, 148, 96],
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (transparentBorder && (x < 12 || y < 12 || x >= width - 12 || y >= height - 12)) continue;
      if (textured) {
        rgba[at] = (x * 3 + next()) & 255;
        rgba[at + 1] = (y * 5 + next()) & 255;
        rgba[at + 2] = ((x ^ y) * 7 + next()) & 255;
        rgba[at + 3] = 255;
      } else {
        const band = ((x >> 4) + (y >> 4)) % palette.length;
        const [r, g, b] = palette[band];
        rgba[at] = r;
        rgba[at + 1] = g;
        rgba[at + 2] = b;
        rgba[at + 3] = 255;
      }
    }
  }
  return rgba;
}

function cropRgba(rgba, width, height, x0, y0, cropW, cropH) {
  const out = new Uint8ClampedArray(cropW * cropH * 4);
  for (let y = 0; y < cropH; y++) {
    const srcStart = ((y0 + y) * width + x0) * 4;
    out.set(rgba.subarray(srcStart, srcStart + cropW * 4), y * cropW * 4);
  }
  return out;
}

function upscaleNearestRgba(rgba, width, height, factor) {
  const outW = width * factor;
  const outH = height * factor;
  const out = new Uint8ClampedArray(outW * outH * 4);
  for (let y = 0; y < outH; y++) {
    const sy = Math.floor(y / factor);
    for (let x = 0; x < outW; x++) {
      const sx = Math.floor(x / factor);
      const s = (sy * width + sx) * 4;
      const d = (y * outW + x) * 4;
      out[d] = rgba[s];
      out[d + 1] = rgba[s + 1];
      out[d + 2] = rgba[s + 2];
      out[d + 3] = rgba[s + 3];
    }
  }
  return { rgba: out, width: outW, height: outH };
}

function decodeGifFirstFrame(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10];
  const tableSize = 2 << (packed & 7);
  let at = 13;
  const palette = [];
  for (let i = 0; i < tableSize; i++, at += 3) palette.push([bytes[at], bytes[at + 1], bytes[at + 2]]);
  let gce = null;
  while (at < bytes.length) {
    const marker = bytes[at++];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[at++];
      if (label === 0xf9) {
        at++;
        const flags = bytes[at++];
        at += 2;
        const transparentIndex = bytes[at++];
        at++;
        gce = { hasTransparency: Boolean(flags & 1), transparentIndex };
      } else {
        while (bytes[at]) at += 1 + bytes[at];
        at++;
      }
      continue;
    }
    assert.equal(marker, 0x2c);
    const w = view.getUint16(at + 4, true);
    const h = view.getUint16(at + 6, true);
    const localFlags = bytes[at + 8];
    at += 9;
    if (localFlags & 0x80) at += (2 << (localFlags & 7)) * 3;
    const minimum = bytes[at++];
    const chunks = [];
    for (;;) {
      const n = bytes[at++];
      if (!n) break;
      chunks.push(bytes.subarray(at, at + n));
      at += n;
    }
    const stream = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0));
    let off = 0;
    for (const c of chunks) { stream.set(c, off); off += c.length; }
    const clear = 1 << minimum, end = clear + 1;
    let codeSize = minimum + 1, next = end + 1;
    const dict = [];
    const reset = () => { dict.length = 0; for (let i = 0; i < clear; i++) dict[i] = [i]; codeSize = minimum + 1; next = end + 1; };
    reset();
    let bit = 0, prev = null;
    const indices = [];
    while (bit + codeSize <= stream.length * 8) {
      let code = 0;
      for (let i = 0; i < codeSize; i++, bit++) code |= ((stream[bit >>> 3] >>> (bit & 7)) & 1) << i;
      if (code === clear) { reset(); prev = null; continue; }
      if (code === end) break;
      const entry = code < dict.length ? dict[code] : [...prev, prev[0]];
      for (const value of entry) indices.push(value);
      if (prev !== null && next < 4096) {
        dict[next++] = [...prev, entry[0]];
        if (next === (1 << codeSize) && codeSize < 12) codeSize++;
      }
      prev = entry;
    }
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      if (gce?.hasTransparency && idx === gce.transparentIndex) continue;
      rgba.set([...palette[idx], 255], i * 4);
    }
    return { width, height, rgba };
  }
  throw Error("GIF had no frame.");
}

test("32x16 pair matrix is row-balanced and column-balanced", () => {
  assert.equal(PROVENANCE_PAIR_ROWS.length, 32);
  for (let r = 0; r < 32; r++) {
    const bits = PROVENANCE_PAIR_ROWS[r].toString(2).replace(/0/g, "").length;
    assert.equal(bits, 8);
  }
  for (let c = 0; c < 16; c++) {
    let sum = 0;
    for (let r = 0; r < 32; r++) sum += (PROVENANCE_PAIR_ROWS[r] >>> c) & 1;
    assert.equal(sum, 16);
  }
});

test("masked binary provenance record round-trips, rejects tampering and contains no readable tool strings", () => {
  const meta = {
    format: PROVENANCE_FORMAT.png,
    scale: 2,
    layerCount: 3,
    width: 640,
    height: 480,
    frameCount: 24,
    flags: PROVENANCE_FLAGS.transparent | PROVENANCE_FLAGS.shadow | PROVENANCE_FLAGS.watermarked,
    toolId: PROVENANCE_TOOL.petzImage,
    timestampMinutes: 29970000,
  };
  const nonceA = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
  const nonceB = Uint8Array.from([8, 7, 6, 5, 4, 3, 2, 1]);
  const recA = encodeProvenanceRecord(meta, { nonce: nonceA });
  const recB = encodeProvenanceRecord(meta, { nonce: nonceB });
  assert.equal(recA.length, 32);
  assert.notDeepEqual(recA.subarray(8), recB.subarray(8));

  const decoded = decodeProvenanceRecord(recA);
  assert.deepEqual(decoded, { version: PROVENANCE_VERSION, ...meta });

  const tampered = recA.slice();
  tampered[15] ^= 1;
  assert.equal(decodeProvenanceRecord(tampered), null);

  const ascii = Buffer.from(recA).toString("latin1").toLowerCase();
  for (const forbidden of ["reframed", "petz", "maker", "gif", "ai"]) {
    assert.ok(!ascii.includes(forbidden), `unexpected literal ${forbidden}`);
  }
});

test("PNG provenance attaches pxDa chunk cleanly and pixel watermark survives stripping, cropping and upscaling", () => {
  const width = 160, height = 128;
  const rgba = makeSyntheticScene(width, height, { transparentBorder: true });
  const original = rgba.slice();
  embedPixelWatermarkRgba(rgba, width, height);

  // Verify visual invisibility: every channel differs by 0 except blue by at most 1 on opaque pixels.
  for (let i = 0; i < rgba.length; i += 4) {
    assert.equal(rgba[i], original[i]);
    assert.equal(rgba[i + 1], original[i + 1]);
    assert.equal(rgba[i + 3], original[i + 3]);
    assert.ok(Math.abs(rgba[i + 2] - original[i + 2]) <= (original[i + 3] === 255 ? 1 : 0));
  }

  const rawPng = encodePhotoRgbaPng(width, height, rgba, { preserveAlpha: true });
  assert.equal(readPngProvenance(rawPng), null);

  const markedPng = attachPngProvenance(rawPng, {
    width,
    height,
    frameCount: 1,
    scale: 2,
    layerCount: 2,
    flags: PROVENANCE_FLAGS.transparent | PROVENANCE_FLAGS.watermarked,
    toolId: PROVENANCE_TOOL.petzImage,
    timestampMinutes: 29970123,
  });
  assert.ok(Buffer.from(markedPng).includes(Buffer.from(PROVENANCE_PNG_CHUNK, "ascii")));
  const parsed = readContainerProvenance(markedPng);
  assert.equal(parsed?.format, PROVENANCE_FORMAT.png);
  assert.equal(parsed?.width, width);
  assert.equal(parsed?.height, height);
  assert.equal(parsed?.layerCount, 2);

  // Full image detection
  const fullDet = detectPixelWatermarkRgba(rgba, width, height);
  assert.equal(fullDet.detected, true);
  assert.equal(fullDet.offsetX, 0);
  assert.equal(fullDet.offsetY, 0);
  assert.equal(fullDet.scale, 1);

  // Cropped detection at arbitrary unaligned offset (19, 27) after metadata is stripped
  const cropped = cropRgba(rgba, width, height, 19, 27, 72, 64);
  const cropDet = detectPixelWatermarkRgba(cropped, 72, 64);
  assert.equal(cropDet.detected, true);
  assert.equal(cropDet.offsetX, 19);
  assert.equal(cropDet.offsetY, 27);

  // Upscaled 2x detection (simulating nearest-neighbor zoom or 2x screenshot)
  const scaled = upscaleNearestRgba(cropped, 72, 64, 2);
  const scaledDet = detectPixelWatermarkRgba(scaled.rgba, scaled.width, scaled.height);
  assert.equal(scaledDet.detected, true);
  assert.equal(scaledDet.scale, 2);
});

test("GIF provenance marks exact-palette and quantized animated GIFs cleanly without breaking decoding", () => {
  const width = 96, height = 80;
  const f0 = makeSyntheticScene(width, height, { transparentBorder: true });
  const f1 = makeSyntheticScene(width, height, { transparentBorder: true });
  const exactGif = encodeAnimatedGif({
    width,
    height,
    frames: [f0, f1],
    delay: 5,
    scale: 2,
    transparent: true,
    provenance: {
      layerCount: 1,
      flags: PROVENANCE_FLAGS.transparent,
      toolId: PROVENANCE_TOOL.petzImage,
      timestampMinutes: 29970200,
    },
  });
  assert.equal(exactGif.quantized, false);
  assert.ok(Buffer.from(exactGif.bytes).includes(Buffer.from(PROVENANCE_GIF_APP_ID, "ascii")));
  const rec = readGifProvenance(exactGif.bytes);
  assert.equal(rec?.format, PROVENANCE_FORMAT.gif);
  assert.equal(rec?.width, width * 2);
  assert.equal(rec?.height, height * 2);
  assert.equal(rec?.frameCount, 2);
  assert.ok((rec.flags & PROVENANCE_FLAGS.watermarked) !== 0);

  const decodedExact = decodeGifFirstFrame(exactGif.bytes);
  const detExact = detectPixelWatermarkRgba(decodedExact.rgba, decodedExact.width, decodedExact.height);
  assert.equal(detExact.detected, true);

  // Quantized GIF (>256 colors) preserves top paired clusters and detects strongly after decoding.
  const noisy = makeSyntheticScene(160, 128, { textured: true });
  const quantGif = encodeAnimatedGif({
    width: 160,
    height: 128,
    frames: [noisy],
    delay: 5,
    scale: 1,
    transparent: false,
    provenance: {
      layerCount: 2,
      flags: PROVENANCE_FLAGS.playscene,
      toolId: PROVENANCE_TOOL.petzImage,
      timestampMinutes: 29970201,
    },
  });
  assert.equal(quantGif.quantized, true);
  assert.equal(readContainerProvenance(quantGif.bytes)?.layerCount, 2);
  const decodedQuant = decodeGifFirstFrame(quantGif.bytes);
  const detQuant = detectPixelWatermarkRgba(decodedQuant.rgba, decodedQuant.width, decodedQuant.height);
  assert.equal(detQuant.detected, true);
});

test("JPEG XL ISOBMFF uuid container decodes through libjxl and preserves both provenance layers", async () => {
  await loadBrowserPictureJxl({ encoder: true });
  const width = 96, height = 80;
  const rgba = makeSyntheticScene(width, height, { transparentBorder: true });
  embedPixelWatermarkRgba(rgba, width, height);
  const rawPng = encodePhotoRgbaPng(width, height, rgba, { preserveAlpha: true });
  const { jxl } = await browserPictureJxlPhotoTurns(rawPng);
  const wrapped = attachJxlProvenance(jxl, {
    width,
    height,
    frameCount: 1,
    scale: 1,
    layerCount: 1,
    flags: PROVENANCE_FLAGS.transparent | PROVENANCE_FLAGS.watermarked,
    toolId: PROVENANCE_TOOL.petzImage,
    timestampMinutes: 29970300,
  });

  const rec = readJxlProvenance(wrapped);
  assert.equal(rec?.format, PROVENANCE_FORMAT.jxl);
  assert.equal(rec?.width, width);
  assert.equal(rec?.height, height);

  assert.deepEqual(browserPictureJxlFileInfo(wrapped), { width, height });
  const decoded = browserPictureJxlPixels(wrapped);
  assert.equal(decoded.width, width);
  assert.equal(decoded.height, height);
  assert.equal(browserPictureJxlChosen(wrapped).width, width);
  const det = detectPixelWatermarkRgba(decoded.rgba, decoded.width, decoded.height);
  assert.equal(det.detected, true);
});

test("pixel watermark detector produces zero false positives on unwatermarked scenes, noise, checkerboards and repeating 64x64 tiles", () => {
  // 1. Flat unwatermarked Petz-like scene
  const flat = makeSyntheticScene(256, 256);
  assert.equal(detectPixelWatermarkRgba(flat, 256, 256).detected, false);

  // 2. Random RGB noise
  const noise = makeSyntheticScene(256, 256, { textured: true });
  assert.equal(detectPixelWatermarkRgba(noise, 256, 256).detected, false);

  // 3. 1x1 checkerboard and 8x8 transparency checkerboard
  for (const period of [1, 8]) {
    const grid = new Uint8ClampedArray(128 * 128 * 4);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const at = (y * 128 + x) * 4;
        const c = ((Math.floor(x / period) + Math.floor(y / period)) & 1) ? 204 : 255;
        grid[at] = c; grid[at + 1] = c; grid[at + 2] = c; grid[at + 3] = 255;
      }
    }
    assert.equal(detectPixelWatermarkRgba(grid, 128, 128).detected, false);
  }

  // 4. Repeating 64x64 noisy wallpaper tiled 8x6 across 512x384 (must not inflate zTile!)
  const tile64 = makeSyntheticScene(64, 64, { textured: true });
  const tiled = new Uint8ClampedArray(512 * 384 * 4);
  for (let y = 0; y < 384; y++) {
    for (let x = 0; x < 512; x++) {
      const s = ((y & 63) * 64 + (x & 63)) * 4;
      const d = (y * 512 + x) * 4;
      tiled[d] = tile64[s]; tiled[d + 1] = tile64[s + 1]; tiled[d + 2] = tile64[s + 2]; tiled[d + 3] = 255;
    }
  }
  const tiledDet = detectPixelWatermarkRgba(tiled, 512, 384);
  assert.equal(tiledDet.detected, false);
});
