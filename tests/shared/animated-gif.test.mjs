import assert from "node:assert/strict";
import test from "node:test";
import { encodeAnimatedGif, GIF_OPAQUE_MAX_COLORS, GIF_TRANSPARENT_MAX_COLORS, gifFrameDelayCs } from "../../web/shared/animated-gif.js";

function decodeGif(bytes) {
  assert.equal(String.fromCharCode(...bytes.subarray(0, 6)), "GIF89a");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  const packed = bytes[10];
  assert.ok(packed & 0x80, "Expected global color table");
  const tableSize = 2 << (packed & 7);
  let at = 13;
  const palette = [];
  for (let i = 0; i < tableSize; i++, at += 3) palette.push([bytes[at], bytes[at + 1], bytes[at + 2]]);

  let loop = null;
  let gce = null;
  const frames = [];
  while (at < bytes.length) {
    const marker = bytes[at++];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[at++];
      if (label === 0xff) {
        const size = bytes[at++];
        const app = String.fromCharCode(...bytes.subarray(at, at + size));
        at += size;
        const subLen = bytes[at++];
        if (app === "NETSCAPE2.0" && subLen === 3 && bytes[at] === 1) loop = view.getUint16(at + 1, true);
        at += subLen;
        assert.equal(bytes[at++], 0);
      } else if (label === 0xf9) {
        assert.equal(bytes[at++], 4);
        const flags = bytes[at++];
        const delay = view.getUint16(at, true);
        at += 2;
        const transparentIndex = bytes[at++];
        assert.equal(bytes[at++], 0);
        gce = { disposal: (flags >> 2) & 7, hasTransparency: Boolean(flags & 1), delay, transparentIndex };
      } else {
        throw Error("Unexpected extension: " + label);
      }
      continue;
    }
    assert.equal(marker, 0x2c);
    const left = view.getUint16(at, true);
    const top = view.getUint16(at + 2, true);
    const w = view.getUint16(at + 4, true);
    const h = view.getUint16(at + 6, true);
    const localFlags = bytes[at + 8];
    at += 9;
    assert.equal(localFlags, 0);
    const minimum = bytes[at++];
    const chunks = [];
    for (;;) {
      const n = bytes[at++];
      if (!n) break;
      chunks.push(bytes.subarray(at, at + n));
      at += n;
    }
    const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
    const stream = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) { stream.set(c, offset); offset += c.length; }

    // Standard GIF LZW decode
    const clear = 1 << minimum;
    const end = clear + 1;
    let codeSize = minimum + 1;
    let next = end + 1;
    const dict = [];
    const resetDict = () => {
      dict.length = 0;
      for (let i = 0; i < clear; i++) dict[i] = [i];
      codeSize = minimum + 1;
      next = end + 1;
    };
    resetDict();

    let bit = 0;
    let prev = null;
    const indices = [];
    while (bit + codeSize <= stream.length * 8) {
      let code = 0;
      for (let i = 0; i < codeSize; i++, bit++) code |= ((stream[bit >>> 3] >>> (bit & 7)) & 1) << i;
      if (code === clear) {
        resetDict();
        prev = null;
        continue;
      }
      if (code === end) break;
      let entry;
      if (code < dict.length) {
        entry = dict[code];
      } else if (code === next && prev !== null) {
        entry = [...prev, prev[0]];
      } else {
        throw Error(`Invalid LZW code ${code} at next=${next}`);
      }
      for (const value of entry) indices.push(value);
      if (prev !== null && next < 4096) {
        dict[next++] = [...prev, entry[0]];
        if (next === (1 << codeSize) && codeSize < 12) codeSize++;
      }
      prev = entry;
    }
    assert.equal(indices.length, w * h);
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i];
      if (gce?.hasTransparency && idx === gce.transparentIndex) continue;
      rgba.set([...palette[idx], 255], i * 4);
    }
    frames.push({ left, top, width: w, height: h, gce, rgba });
    gce = null;
  }
  assert.equal(at, bytes.length);
  return { width, height, palette, loop, frames };
}

test("transparent animated GIF preserves exact pixels, disposal, delay, and integer scaling", () => {
  const f0 = new Uint8ClampedArray([
    0, 0, 0, 0,        255, 0, 0, 255,
    0, 255, 0, 255,    0, 0, 255, 255,
  ]);
  const f1 = new Uint8ClampedArray([
    255, 255, 0, 255,  0, 0, 0, 0,
    0, 0, 0, 0,        255, 0, 0, 255,
  ]);
  const encoded = encodeAnimatedGif({ width: 2, height: 2, frames: [f0, f1], delay: 7, loop: 0, scale: 3, transparent: true });
  assert.equal(encoded.quantized, false);
  assert.equal(encoded.colors, 4);
  assert.equal(encoded.width, 6);
  assert.equal(encoded.height, 6);

  const decoded = decodeGif(encoded.bytes);
  assert.equal(decoded.width, 6);
  assert.equal(decoded.height, 6);
  assert.equal(decoded.loop, 0);
  assert.equal(decoded.frames.length, 2);
  for (const frame of decoded.frames) {
    assert.deepEqual(frame.gce, { disposal: 2, hasTransparency: true, delay: 7, transparentIndex: 0 });
  }
  for (let idx = 0; idx < 2; idx++) {
    const source = idx === 0 ? f0 : f1;
    const out = decoded.frames[idx].rgba;
    for (let y = 0; y < 6; y++) {
      for (let x = 0; x < 6; x++) {
        const s = (Math.floor(y / 3) * 2 + Math.floor(x / 3)) * 4;
        const d = (y * 6 + x) * 4;
        assert.deepEqual([...out.subarray(d, d + 4)], [...source.subarray(s, s + 4)]);
      }
    }
  }
});

test("opaque GIF allows 256 exact colors with disposal 1 and no transparent index", () => {
  const frame = new Uint8ClampedArray(16 * 16 * 4);
  for (let i = 0; i < 256; i++) {
    frame.set([i, (i * 3) & 255, (255 - i) & 255, 255], i * 4);
  }
  const encoded = encodeAnimatedGif({ width: 16, height: 16, frames: [frame], delay: 5, transparent: false });
  assert.equal(encoded.quantized, false);
  assert.equal(encoded.colors, GIF_OPAQUE_MAX_COLORS);
  const decoded = decodeGif(encoded.bytes);
  assert.deepEqual(decoded.frames[0].gce, { disposal: 1, hasTransparency: false, delay: 5, transparentIndex: 0 });
  assert.deepEqual([...decoded.frames[0].rgba], [...frame]);
});

test("frames exceeding the palette limit quantize deterministically while preserving transparency", () => {
  const width = 32, height = 32;
  const frame = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (x === 0 && y === 0) continue; // transparent corner
      frame.set([x * 8, y * 8, ((x + y) * 4) & 255, 255], at);
    }
  }
  const first = encodeAnimatedGif({ width, height, frames: [frame], transparent: true });
  const second = encodeAnimatedGif({ width, height, frames: [frame], transparent: true });
  assert.equal(first.quantized, true);
  assert.ok(first.colors <= GIF_TRANSPARENT_MAX_COLORS);
  assert.deepEqual(first.bytes, second.bytes);
  const decoded = decodeGif(first.bytes);
  assert.deepEqual([...decoded.frames[0].rgba.subarray(0, 4)], [0, 0, 0, 0]);
  assert.equal(decoded.frames[0].rgba[7], 255);
});

test("LZW dictionary resets cleanly past 4096 entries on large noisy frames", () => {
  const width = 96, height = 96;
  const frame = new Uint8ClampedArray(width * height * 4);
  let state = 12345;
  const next = () => ((state = (state * 1103515245 + 12345) & 0x7fffffff) >>> 16);
  const colors = [[20, 40, 60], [220, 180, 40], [90, 200, 120], [180, 60, 160], [250, 250, 250]];
  for (let i = 0; i < width * height; i++) {
    const c = colors[next() % colors.length];
    frame.set([c[0], c[1], c[2], 255], i * 4);
  }
  const encoded = encodeAnimatedGif({ width, height, frames: [frame], transparent: false });
  assert.equal(encoded.quantized, false);
  const decoded = decodeGif(encoded.bytes);
  assert.deepEqual([...decoded.frames[0].rgba], [...frame]);
});

test("handles completely transparent frames and validates arguments", () => {
  const blank = new Uint8ClampedArray(4 * 4 * 4);
  const encoded = encodeAnimatedGif({ width: 4, height: 4, frames: [blank], transparent: true });
  assert.equal(encoded.colors, 0);
  const decoded = decodeGif(encoded.bytes);
  assert.deepEqual([...decoded.frames[0].rgba], [...blank]);

  assert.throws(() => encodeAnimatedGif({ width: 0, height: 4, frames: [blank] }), RangeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [blank], scale: 0 }), RangeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [] }), TypeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [new Uint8ClampedArray(4)] }), TypeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [blank], delay: -1 }), RangeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [blank], delay: Number.NaN }), RangeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [blank], delay: "5" }), RangeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frames: [blank], transparent: "yes" }), TypeError);
  assert.throws(() => encodeAnimatedGif({ width: 4, height: 4, frameCount: 0, renderFrame: () => {} }), TypeError);
});

test("streaming frameCount + renderFrame matches frames array and crops opaque dirty rects", () => {
  const width = 20, height = 12;
  const makeFrame = shift => {
    const out = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        const sprite = x >= 4 + shift && x < 7 + shift && y >= 3 && y < 6;
        out[at] = sprite ? 220 : (x * 7) & 255;
        out[at + 1] = sprite ? 40 : (y * 15) & 255;
        out[at + 2] = sprite ? 40 : 120;
        out[at + 3] = 255;
      }
    }
    return out;
  };
  const frames = [makeFrame(0), makeFrame(1), makeFrame(1)];

  const fromArray = encodeAnimatedGif({ width, height, frames, delay: 5, scale: 2, transparent: false });
  const fromStream = encodeAnimatedGif({
    width,
    height,
    frameCount: frames.length,
    renderFrame: (index, out) => { out.set(frames[index]); },
    delay: 5,
    scale: 2,
    transparent: false,
  });
  assert.deepEqual(fromStream.bytes, fromArray.bytes);

  const decoded = decodeGif(fromStream.bytes);
  assert.equal(decoded.width, width * 2);
  assert.equal(decoded.height, height * 2);
  assert.equal(decoded.frames.length, 3);
  // Frame 0 covers full canvas; frame 1 crops to the changed sprite region; identical frame 2 crops to 1×1 unit (2×2 scaled).
  assert.equal(decoded.frames[0].width, width * 2);
  assert.equal(decoded.frames[0].height, height * 2);
  assert.ok(decoded.frames[1].width < width * 2 && decoded.frames[1].height < height * 2);
  assert.equal(decoded.frames[2].width, 2);
  assert.equal(decoded.frames[2].height, 2);

  // Compositing sub-frames onto a running canvas reproduces every pixel identically.
  const canvas = new Uint8ClampedArray(decoded.width * decoded.height * 4);
  for (let idx = 0; idx < decoded.frames.length; idx++) {
    const f = decoded.frames[idx];
    for (let y = 0; y < f.height; y++) {
      const srcRow = y * f.width * 4;
      const dstRow = ((f.top + y) * decoded.width + f.left) * 4;
      canvas.set(f.rgba.subarray(srcRow, srcRow + f.width * 4), dstRow);
    }
    const expected = frames[idx];
    for (let y = 0; y < decoded.height; y++) {
      for (let x = 0; x < decoded.width; x++) {
        const s = (Math.floor(y / 2) * width + Math.floor(x / 2)) * 4;
        const d = (y * decoded.width + x) * 4;
        assert.deepEqual([...canvas.subarray(d, d + 4)], [...expected.subarray(s, s + 4)]);
      }
    }
  }
});

test("fractional centisecond delays pace per-frame GIF89a GCE delays without cumulative drift", () => {
  const petz4DelayCs = 65536e2 / 1193182; // ~5.49254 cs (54.9254 ms, 18.2 fps)
  const frame = new Uint8ClampedArray([255, 120, 40, 255]);
  const frameCount = 20;
  const encoded = encodeAnimatedGif({
    width: 1,
    height: 1,
    frameCount,
    renderFrame: (_idx, out) => { out.set(frame); },
    delay: petz4DelayCs,
    transparent: true,
  });
  const decoded = decodeGif(encoded.bytes);
  assert.equal(decoded.frames.length, frameCount);
  const delays = decoded.frames.map(f => f.gce.delay);
  assert.deepEqual(
    delays,
    Array.from({ length: frameCount }, (_, i) => gifFrameDelayCs(petz4DelayCs, i)),
  );
  assert.ok(delays.every(d => d === 5 || d === 6), `Expected 5 or 6 cs delays, got ${delays.join(",")}`);
  assert.ok(delays.includes(5) && delays.includes(6), "Expected alternating 5 and 6 cs delays");
  const totalCs = delays.reduce((sum, d) => sum + d, 0);
  assert.equal(totalCs, Math.round(frameCount * petz4DelayCs));
});
