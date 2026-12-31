// GIF89a encoder (port addition). Exact palettes up to 255/256 colors; wider palettes
// use weighted median-cut quantization matching web/shared/browser-photo-encoding.js.

import {
  PROVENANCE_FLAGS,
  PROVENANCE_PAIR_ROWS,
  buildGifProvenanceExtension,
  planGifWatermarkPalette,
} from "./image-provenance.js";

const GIF_MAX_SIDE = 65535;
const GIF_WATERMARK_RESERVE = 48;
const LZW_TABLE_MASK = 8191;
const HISTOGRAM_SIZE = 32768;
export const GIF_TRANSPARENT_MAX_COLORS = 255;
export const GIF_OPAQUE_MAX_COLORS = 256;

class ByteWriter {
  #data = new Uint8Array(1 << 16);
  length = 0;

  #grow(extra) {
    if (this.length + extra <= this.#data.length) return;
    let size = this.#data.length * 2;
    while (size < this.length + extra) size *= 2;
    const next = new Uint8Array(size);
    next.set(this.#data.subarray(0, this.length));
    this.#data = next;
  }

  byte(value) {
    this.#grow(1);
    this.#data[this.length++] = value;
  }

  word(value) {
    this.byte(value & 255);
    this.byte((value >> 8) & 255);
  }

  bytes(values) {
    this.#grow(values.length);
    this.#data.set(values, this.length);
    this.length += values.length;
  }

  ascii(text) {
    for (let i = 0; i < text.length; i++) this.byte(text.charCodeAt(i));
  }

  take() {
    return this.#data.slice(0, this.length);
  }
}

function lzwEncode(indices, length, minimum, out, keys, codes) {
  const clear = 1 << minimum;
  const end = clear + 1;
  let size = minimum + 1;
  let next = end + 1;
  let word = 0;
  let bits = 0;

  const write = code => {
    word |= code << bits;
    bits += size;
    while (bits >= 8) {
      out.byte(word & 255);
      word >>>= 8;
      bits -= 8;
    }
  };
  const emit = code => {
    write(code);
    if (next >= (1 << size) && size < 12) size++;
  };
  const reset = () => {
    write(clear);
    keys.fill(-1);
    size = minimum + 1;
    next = end + 1;
  };

  keys.fill(-1);
  write(clear);
  let prefix = indices[0];
  for (let i = 1; i < length; i++) {
    const index = indices[i];
    const key = (prefix << 8) | index;
    let slot = (Math.imul(key, 2654435761) >>> 19) & LZW_TABLE_MASK;
    let known = -1;
    while (keys[slot] !== -1) {
      if (keys[slot] === key) {
        known = codes[slot];
        break;
      }
      slot = (slot + 1) & LZW_TABLE_MASK;
    }
    if (known !== -1) {
      prefix = known;
      continue;
    }
    emit(prefix);
    if (next < 4096) {
      keys[slot] = key;
      codes[slot] = next++;
    } else {
      reset();
    }
    prefix = index;
  }
  emit(prefix);
  write(end);
  if (bits) out.byte(word & 255);
}

function writeSubBlocks(data, out) {
  for (let at = 0; at < data.length; at += 255) {
    const part = data.subarray(at, at + 255);
    out.byte(part.length);
    out.bytes(part);
  }
  out.byte(0);
}

function quantizeColors(count, readFrame, maxColors, transparent) {
  const counts = new Uint32Array(HISTOGRAM_SIZE);
  const sumR = new Float64Array(HISTOGRAM_SIZE);
  const sumG = new Float64Array(HISTOGRAM_SIZE);
  const sumB = new Float64Array(HISTOGRAM_SIZE);
  for (let i = 0; i < count; i++) {
    const data = readFrame(i);
    for (let at = 0; at < data.length; at += 4) {
      if (transparent && data[at + 3] === 0) continue;
      const r = data[at], g = data[at + 1], b = data[at + 2];
      const key = ((r >>> 3) << 10) | ((g >>> 3) << 5) | (b >>> 3);
      counts[key]++;
      sumR[key] += r;
      sumG[key] += g;
      sumB[key] += b;
    }
  }

  const items = [];
  for (let key = 0; key < HISTOGRAM_SIZE; key++) {
    const c = counts[key];
    if (!c) continue;
    items.push({ key, count: c, sum: [sumR[key], sumG[key], sumB[key]], rgb: [0, 0, 0] });
  }
  if (!items.length) return { colors: [], lookup: new Uint8Array(HISTOGRAM_SIZE) };

  const makeBox = list => {
    const min = [255, 255, 255], max = [0, 0, 0];
    let total = 0;
    for (const item of list) {
      total += item.count;
      item.rgb[0] = item.sum[0] / item.count;
      item.rgb[1] = item.sum[1] / item.count;
      item.rgb[2] = item.sum[2] / item.count;
      for (let c = 0; c < 3; c++) {
        if (item.rgb[c] < min[c]) min[c] = item.rgb[c];
        if (item.rgb[c] > max[c]) max[c] = item.rgb[c];
      }
    }
    const ranges = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    let channel = 0;
    if (ranges[1] > ranges[channel]) channel = 1;
    if (ranges[2] > ranges[channel]) channel = 2;
    return { items: list, count: total, channel, score: list.length > 1 ? ranges[channel] * total : 0 };
  };

  const boxes = [makeBox(items)];
  while (boxes.length < maxColors) {
    let best = 0;
    for (let i = 1; i < boxes.length; i++) {
      if (boxes[i].score > boxes[best].score) best = i;
    }
    const current = boxes[best];
    if (!current.score) break;
    current.items.sort((a, b) => a.rgb[current.channel] - b.rgb[current.channel] || a.key - b.key);
    let split = 0, weight = 0;
    while (split < current.items.length - 1 && weight < current.count / 2) {
      weight += current.items[split++].count;
    }
    boxes.splice(best, 1, makeBox(current.items.slice(0, split)), makeBox(current.items.slice(split)));
  }

  const offset = transparent ? 1 : 0;
  const colors = boxes.map(box => [0, 1, 2].map(c =>
    Math.round(box.items.reduce((sum, item) => sum + item.sum[c], 0) / box.count)));
  const colorCounts = Uint32Array.from(boxes, box => box.count);
  const lookup = new Uint8Array(HISTOGRAM_SIZE);
  for (const item of items) {
    let best = 0, bestError = Infinity;
    for (let i = 0; i < colors.length; i++) {
      const dr = colors[i][0] - item.rgb[0];
      const dg = colors[i][1] - item.rgb[1];
      const db = colors[i][2] - item.rgb[2];
      const error = dr * dr + dg * dg + db * db;
      if (error < bestError) {
        bestError = error;
        best = i;
      }
    }
    lookup[item.key] = best + offset;
  }
  return { colors, counts: colorCounts, lookup };
}

function buildPalette(count, readFrame, transparent, reserveForWatermark = 0) {
  const maxColors = transparent ? GIF_TRANSPARENT_MAX_COLORS : GIF_OPAQUE_MAX_COLORS;
  const offset = transparent ? 1 : 0;
  const exact = new Map();
  const exactCounts = new Uint32Array(maxColors);
  let overflow = false;

  for (let i = 0; i < count && !overflow; i++) {
    const data = readFrame(i);
    for (let at = 0; at < data.length; at += 4) {
      if (transparent && data[at + 3] === 0) continue;
      const key = (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
      let index = exact.get(key);
      if (index === undefined) {
        if (exact.size === maxColors) {
          overflow = true;
          break;
        }
        index = exact.size + offset;
        exact.set(key, index);
      }
      exactCounts[index - offset]++;
    }
  }

  if (!overflow) {
    const colors = Array.from(exact.keys(), key => [(key >> 16) & 255, (key >> 8) & 255, key & 255]);
    return { colors, counts: exactCounts.subarray(0, colors.length), exact, lookup: null, quantized: false };
  }

  const baseLimit = reserveForWatermark > 0 ? Math.max(16, maxColors - reserveForWatermark) : maxColors;
  const { colors, counts, lookup } = quantizeColors(count, readFrame, baseLimit, transparent);
  return { colors, counts, exact: null, lookup, quantized: true };
}

function mapFrameToIndices(data, out, transparent, exact, lookup) {
  const pixelCount = out.length;
  if (exact) {
    for (let pixel = 0, at = 0; pixel < pixelCount; pixel++, at += 4) {
      if (transparent && data[at + 3] === 0) {
        out[pixel] = 0;
        continue;
      }
      out[pixel] = exact.get((data[at] << 16) | (data[at + 1] << 8) | data[at + 2]);
    }
  } else {
    for (let pixel = 0, at = 0; pixel < pixelCount; pixel++, at += 4) {
      if (transparent && data[at + 3] === 0) {
        out[pixel] = 0;
        continue;
      }
      out[pixel] = lookup[((data[at] >>> 3) << 10) | ((data[at + 1] >>> 3) << 5) | (data[at + 2] >>> 3)];
    }
  }
}

export function gifFrameDelayCs(delay, frameIndex = 0) {
  if (Number.isInteger(delay)) return delay;
  return Math.min(
    GIF_MAX_SIDE,
    Math.max(0, Math.round((frameIndex + 1) * delay) - Math.round(frameIndex * delay)),
  );
}

export function encodeAnimatedGif({
  width,
  height,
  frames,
  frameCount,
  renderFrame,
  delay = 5,
  loop = 0,
  scale = 1,
  transparent = true,
  provenance = null,
}) {
  if (!Number.isInteger(scale) || scale < 1 || !Number.isInteger(width) || !Number.isInteger(height) ||
      width < 1 || height < 1 || width * scale > GIF_MAX_SIDE || height * scale > GIF_MAX_SIDE) {
    throw RangeError("A GIF is 1 to 65535 pixels on each side.");
  }
  const expectedLength = width * height * 4;
  let count, readFrame;
  if (typeof renderFrame === "function") {
    if (!Number.isInteger(frameCount) || frameCount < 1) {
      throw TypeError("A GIF requires one or more RGBA frames matching its dimensions.");
    }
    count = frameCount;
    const scratch = new Uint8ClampedArray(expectedLength);
    readFrame = index => {
      const result = renderFrame(index, scratch) ?? scratch;
      if (!(result instanceof Uint8Array || result instanceof Uint8ClampedArray) || result.length !== expectedLength) {
        throw TypeError("A GIF requires one or more RGBA frames matching its dimensions.");
      }
      return result;
    };
  } else {
    if (!Array.isArray(frames) || !frames.length ||
        frames.some(data => !(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== expectedLength)) {
      throw TypeError("A GIF requires one or more RGBA frames matching its dimensions.");
    }
    count = frames.length;
    readFrame = index => frames[index];
  }
  if (typeof delay !== "number" || !Number.isFinite(delay) || delay < 0 || delay > GIF_MAX_SIDE ||
      !Number.isInteger(loop) || loop < 0 || loop > GIF_MAX_SIDE) {
    throw RangeError("A GIF delay and loop count must be numbers from 0 to 65535.");
  }
  if (typeof transparent !== "boolean") {
    throw TypeError("GIF transparency must be a boolean.");
  }

  const pixelCount = width * height;
  const maxColors = transparent ? GIF_TRANSPARENT_MAX_COLORS : GIF_OPAQUE_MAX_COLORS;
  const mark = provenance && typeof provenance === "object" ? provenance : null;
  const { colors, counts, exact, lookup, quantized } = buildPalette(
    count,
    readFrame,
    transparent,
    mark ? GIF_WATERMARK_RESERVE : 0,
  );
  const watermark = mark ? planGifWatermarkPalette(colors, counts, maxColors, transparent) : null;
  const outWidth = width * scale;
  const outHeight = height * scale;
  const totalEntries = transparent ? colors.length + 1 : Math.max(1, colors.length);
  const bits = Math.max(1, Math.ceil(Math.log2(totalEntries)));
  const minimum = Math.max(2, bits);
  const offset = transparent ? 1 : 0;

  const out = new ByteWriter();
  out.ascii("GIF89a");
  out.word(outWidth);
  out.word(outHeight);
  out.byte(0x80 | ((bits - 1) << 4) | (bits - 1));
  out.byte(0);
  out.byte(0);

  const table = new Uint8Array(3 << bits);
  for (let i = 0; i < colors.length; i++) table.set(colors[i], (i + offset) * 3);
  out.bytes(table);

  out.bytes([0x21, 0xff, 11]);
  out.ascii("NETSCAPE2.0");
  out.bytes([3, 1]);
  out.word(loop);
  out.byte(0);

  if (mark) {
    const flags = (mark.flags ?? 0) | (watermark.pairedPixels > 0 ? PROVENANCE_FLAGS.watermarked : 0);
    out.bytes(buildGifProvenanceExtension({
      ...mark,
      width: outWidth,
      height: outHeight,
      frameCount: count,
      scale,
      flags,
    }, mark.nonce ? { nonce: mark.nonce } : undefined));
  }

  // Transparent frames restore to background (disposal 2); opaque frames keep previous pixels
  // (disposal 1) so frames after the first only encode their changed bounding rectangle.
  const gceFlags = transparent ? ((2 << 2) | 1) : (1 << 2);
  let current = new Uint8Array(pixelCount);
  let previous = transparent ? null : new Uint8Array(pixelCount);
  const subBuffer = new Uint8Array(outWidth * outHeight);
  const lzwKeys = new Int32Array(LZW_TABLE_MASK + 1);
  const lzwCodes = new Int16Array(LZW_TABLE_MASK + 1);

  for (let i = 0; i < count; i++) {
    mapFrameToIndices(readFrame(i), current, transparent, exact, lookup);
    let minX = 0, minY = 0, maxX = width - 1, maxY = height - 1;
    if (!transparent && i > 0) {
      minX = width; minY = height; maxX = -1; maxY = -1;
      for (let y = 0; y < height; y++) {
        const row = y * width;
        for (let x = 0; x < width; x++) {
          if (current[row + x] !== previous[row + x]) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX) { minX = maxX = minY = maxY = 0; }
    }

    const subW = (maxX - minX + 1) * scale;
    const subH = (maxY - minY + 1) * scale;
    const fullFrame = minX === 0 && minY === 0 && maxX === width - 1 && maxY === height - 1;
    let source, length;
    if (fullFrame && scale === 1 && !watermark) {
      source = current;
      length = pixelCount;
    } else {
      for (let y = minY; y <= maxY; y++) {
        const srcRow = y * width;
        const dstRow = (y - minY) * scale * subW;
        if (scale === 1) {
          subBuffer.set(current.subarray(srcRow + minX, srcRow + maxX + 1), dstRow);
        } else {
          for (let x = minX; x <= maxX; x++) {
            const start = dstRow + (x - minX) * scale;
            subBuffer.fill(current[srcRow + x], start, start + scale);
          }
          for (let k = 1; k < scale; k++) {
            subBuffer.copyWithin(dstRow + k * subW, dstRow, dstRow + subW);
          }
        }
      }
      if (watermark && watermark.pairedPixels > 0) {
        const baseX = minX * scale;
        const baseY = minY * scale;
        const { evenIndex, oddIndex } = watermark;
        for (let ly = 0; ly < subH; ly++) {
          const rowBits = PROVENANCE_PAIR_ROWS[(baseY + ly) & 31];
          const rowOff = ly * subW;
          for (let lx = 0; lx < subW; lx++) {
            const idx = subBuffer[rowOff + lx];
            if (transparent && idx === 0) continue;
            const gx = baseX + lx;
            const pairBit = (rowBits >>> ((gx & 31) >>> 1)) & 1;
            const desired = (gx & 1) === 0 ? pairBit : (pairBit ^ 1);
            subBuffer[rowOff + lx] = desired ? oddIndex[idx] : evenIndex[idx];
          }
        }
      }
      source = subBuffer;
      length = subW * subH;
    }

    out.bytes([0x21, 0xf9, 4, gceFlags]);
    out.word(gifFrameDelayCs(delay, i));
    out.bytes([0, 0]);
    out.byte(0x2c);
    out.word(minX * scale);
    out.word(minY * scale);
    out.word(subW);
    out.word(subH);
    out.byte(0);
    out.byte(minimum);

    const compressed = new ByteWriter();
    lzwEncode(source, length, minimum, compressed, lzwKeys, lzwCodes);
    writeSubBlocks(compressed.take(), out);

    if (previous) {
      const swap = previous;
      previous = current;
      current = swap;
    }
  }
  out.byte(0x3b);
  return { bytes: out.take(), width: outWidth, height: outHeight, colors: colors.length, quantized };
}
