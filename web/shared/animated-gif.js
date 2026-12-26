// Browser-side animated GIF89a encoder (port addition, Petz Image Maker).
// Preserves exact RGB colors whenever all frames fit the GIF palette (at most 255 opaque colors with a
// transparent background, or 256 with an opaque background). Frames with wider color sets fall back to
// deterministic weighted median-cut quantization, matching web/shared/browser-photo-encoding.js.
// Integer scaling expands one reusable indexed buffer per frame so large scales do not duplicate RGBA frames.

const GIF_MAX_SIDE = 65535;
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

function lzwEncode(indices, minimum, out) {
  const clear = 1 << minimum;
  const end = clear + 1;
  const table = new Map();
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
    table.clear();
    size = minimum + 1;
    next = end + 1;
  };

  write(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const index = indices[i];
    const key = (prefix << 8) | index;
    const known = table.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    emit(prefix);
    if (next < 4096) table.set(key, next++);
    else reset();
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

function quantizeColors(frames, maxColors, transparent) {
  const bins = new Map();
  for (const data of frames) {
    for (let at = 0; at < data.length; at += 4) {
      if (transparent && data[at + 3] === 0) continue;
      const r = data[at], g = data[at + 1], b = data[at + 2];
      const key = ((r >>> 3) << 10) | ((g >>> 3) << 5) | (b >>> 3);
      let entry = bins.get(key);
      if (!entry) {
        entry = { key, count: 0, sum: [0, 0, 0] };
        bins.set(key, entry);
      }
      entry.count++;
      entry.sum[0] += r;
      entry.sum[1] += g;
      entry.sum[2] += b;
    }
  }
  if (!bins.size) return { colors: [], lookup: new Map() };

  const makeBox = items => {
    const min = [255, 255, 255], max = [0, 0, 0];
    let count = 0;
    for (const item of items) {
      count += item.count;
      item.rgb = [item.sum[0] / item.count, item.sum[1] / item.count, item.sum[2] / item.count];
      for (let c = 0; c < 3; c++) {
        if (item.rgb[c] < min[c]) min[c] = item.rgb[c];
        if (item.rgb[c] > max[c]) max[c] = item.rgb[c];
      }
    }
    const ranges = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    let channel = 0;
    if (ranges[1] > ranges[channel]) channel = 1;
    if (ranges[2] > ranges[channel]) channel = 2;
    return { items, count, channel, score: items.length > 1 ? ranges[channel] * count : 0 };
  };

  const boxes = [makeBox([...bins.values()])];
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
  const lookup = new Map();
  for (const item of bins.values()) {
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
    lookup.set(item.key, best + offset);
  }
  return { colors, lookup };
}

function indexFrames(frames, pixelCount, transparent) {
  const maxColors = transparent ? GIF_TRANSPARENT_MAX_COLORS : GIF_OPAQUE_MAX_COLORS;
  const offset = transparent ? 1 : 0;
  const exact = new Map();
  let overflow = false;

  for (const data of frames) {
    for (let at = 0; at < data.length; at += 4) {
      if (transparent && data[at + 3] === 0) continue;
      const key = (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
      if (!exact.has(key)) {
        if (exact.size === maxColors) {
          overflow = true;
          break;
        }
        exact.set(key, exact.size + offset);
      }
    }
    if (overflow) break;
  }

  if (!overflow) {
    const colors = Array.from(exact.keys(), key => [(key >> 16) & 255, (key >> 8) & 255, key & 255]);
    const indexed = frames.map(data => {
      const indices = new Uint8Array(pixelCount);
      for (let pixel = 0, at = 0; pixel < pixelCount; pixel++, at += 4) {
        if (transparent && data[at + 3] === 0) continue;
        indices[pixel] = exact.get((data[at] << 16) | (data[at + 1] << 8) | data[at + 2]);
      }
      return indices;
    });
    return { colors, indexed, quantized: false };
  }

  const { colors, lookup } = quantizeColors(frames, maxColors, transparent);
  const indexed = frames.map(data => {
    const indices = new Uint8Array(pixelCount);
    for (let pixel = 0, at = 0; pixel < pixelCount; pixel++, at += 4) {
      if (transparent && data[at + 3] === 0) continue;
      indices[pixel] = lookup.get(((data[at] >>> 3) << 10) | ((data[at + 1] >>> 3) << 5) | (data[at + 2] >>> 3));
    }
    return indices;
  });
  return { colors, indexed, quantized: true };
}

export function encodeAnimatedGif({ width, height, frames, delay = 5, loop = 0, scale = 1, transparent = true }) {
  if (!Number.isInteger(scale) || scale < 1 || !Number.isInteger(width) || !Number.isInteger(height) ||
      width < 1 || height < 1 || width * scale > GIF_MAX_SIDE || height * scale > GIF_MAX_SIDE) {
    throw RangeError("A GIF is 1 to 65535 pixels on each side.");
  }
  if (!Array.isArray(frames) || !frames.length ||
      frames.some(data => !(data instanceof Uint8Array || data instanceof Uint8ClampedArray) || data.length !== width * height * 4)) {
    throw TypeError("A GIF requires one or more RGBA frames matching its dimensions.");
  }
  if (!Number.isInteger(delay) || delay < 0 || delay > GIF_MAX_SIDE ||
      !Number.isInteger(loop) || loop < 0 || loop > GIF_MAX_SIDE) {
    throw RangeError("A GIF delay and loop count must be whole numbers from 0 to 65535.");
  }
  if (typeof transparent !== "boolean") {
    throw TypeError("GIF transparency must be a boolean.");
  }

  const { colors, indexed, quantized } = indexFrames(frames, width * height, transparent);
  const outWidth = width * scale;
  const outHeight = height * scale;
  const enlarged = scale > 1 ? new Uint8Array(outWidth * outHeight) : null;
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

  // Transparent frames restore to background (disposal 2); solid frames overwrite in place (disposal 1).
  const gceFlags = transparent ? ((2 << 2) | 1) : (1 << 2);
  for (const indices of indexed) {
    out.bytes([0x21, 0xf9, 4, gceFlags]);
    out.word(delay);
    out.bytes([0, 0]);
    out.byte(0x2c);
    out.word(0);
    out.word(0);
    out.word(outWidth);
    out.word(outHeight);
    out.byte(0);
    out.byte(minimum);

    const compressed = new ByteWriter();
    if (enlarged) {
      for (let y = 0; y < height; y++) {
        const row = y * scale * outWidth;
        for (let x = 0; x < width; x++) {
          const start = row + x * scale;
          enlarged.fill(indices[y * width + x], start, start + scale);
        }
        for (let k = 1; k < scale; k++) enlarged.copyWithin(row + k * outWidth, row, row + outWidth);
      }
    }
    lzwEncode(enlarged ?? indices, minimum, compressed);
    writeSubBlocks(compressed.take(), out);
  }
  out.byte(0x3b);
  return { bytes: out.take(), width: outWidth, height: outHeight, colors: colors.length, quantized };
}
