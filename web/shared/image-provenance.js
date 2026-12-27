// Dual-layer provenance marking and detection for exported GIF, PNG and JPEG XL images.
// Layer 1 embeds a nonce-masked 32-byte binary record in format-native ancillary containers
// (GIF89a Application Extension, PNG private ancillary chunk, JPEG XL ISO BMFF uuid box).
// Layer 2 embeds a 32x32 row- and column-balanced Manchester-paired blue-channel LSB pattern
// that survives metadata stripping, re-saving in lossless formats, cropping and integer scaling.

export const PROVENANCE_VERSION = 1;
export const PROVENANCE_RECORD_BYTES = 32;
export const PROVENANCE_FORMAT = Object.freeze({ gif: 1, png: 2, jxl: 3 });
export const PROVENANCE_TOOL = Object.freeze({ petzImage: 1, imageMaker: 2 });
export const PROVENANCE_FLAGS = Object.freeze({
  transparent: 1 << 0,
  playscene: 1 << 1,
  wallpaper: 1 << 2,
  customImage: 1 << 3,
  shadow: 1 << 4,
  clothes: 1 << 5,
  watermarked: 1 << 6,
});

export const PROVENANCE_GIF_APP_ID = "C8F2A91E001";
export const PROVENANCE_PNG_CHUNK = "pxDa";
export const PROVENANCE_JXL_UUID = Uint8Array.from([
  0x8a, 0x4c, 0x29, 0xf1, 0x73, 0xb6, 0x4e, 0x1d,
  0x9b, 0x52, 0x0e, 0xc4, 0x67, 0x3a, 0xd8, 0x15,
]);

// 32x16 pair polarity rows: 8 ones per row, 16 ones per column, low positive autocorrelation.
export const PROVENANCE_PAIR_ROWS = Uint16Array.from([
  0xdb0a, 0x8973, 0xb722, 0x5ad1, 0x2e53, 0xa574, 0xd561, 0x6656,
  0x78d2, 0x472e, 0xee06, 0x88be, 0x41f9, 0xc35c, 0x59b4, 0xc539,
  0x8aab, 0xbc54, 0x61ab, 0x59cc, 0x364d, 0x8ccb, 0x926d, 0x26f4,
  0x93d1, 0xa58b, 0x1c3e, 0x6e8c, 0x7323, 0x789a, 0x3d85, 0xb2a5,
]);

const RECORD_MAGIC = Uint8Array.from([0x93, 0x5a, 0xc1, 0x4e]);
const MASK_KEY = Uint32Array.from([
  0x4f71c3a9, 0x82e61d5b, 0xd4097b2e, 0x19a4f863,
  0x7c3e950d, 0xb6284a71, 0x5e8d0f4c, 0xa1936c82,
]);
const CHACHA_CONST = Uint32Array.from([0x61707865, 0x3320646e, 0x79622d32, 0x6b206574]);
const PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
const JXL_CONTAINER_SIG = Uint8Array.from([0, 0, 0, 12, 0x4a, 0x58, 0x4c, 0x20, 13, 10, 0x87, 10]);
const JXL_FTYP_BOX = Uint8Array.from([
  0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70,
  0x6a, 0x78, 0x6c, 0x20, 0, 0, 0, 0,
  0x6a, 0x78, 0x6c, 0x20,
]);

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  return c >>> 0;
});

function crc32(bytes, start = 0, end = bytes.length) {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const rotl32 = (v, n) => ((v << n) | (v >>> (32 - n))) >>> 0;

function quarterRound(s, a, b, c, d) {
  s[a] = (s[a] + s[b]) >>> 0; s[d] = rotl32(s[d] ^ s[a], 16);
  s[c] = (s[c] + s[d]) >>> 0; s[b] = rotl32(s[b] ^ s[c], 12);
  s[a] = (s[a] + s[b]) >>> 0; s[d] = rotl32(s[d] ^ s[a], 8);
  s[c] = (s[c] + s[d]) >>> 0; s[b] = rotl32(s[b] ^ s[c], 7);
}

function keystream24(nonce) {
  const n0 = (nonce[0] | (nonce[1] << 8) | (nonce[2] << 16) | (nonce[3] << 24)) >>> 0;
  const n1 = (nonce[4] | (nonce[5] << 8) | (nonce[6] << 16) | (nonce[7] << 24)) >>> 0;
  const init = Uint32Array.from([
    CHACHA_CONST[0], CHACHA_CONST[1], CHACHA_CONST[2], CHACHA_CONST[3],
    MASK_KEY[0], MASK_KEY[1], MASK_KEY[2], MASK_KEY[3],
    MASK_KEY[4], MASK_KEY[5], MASK_KEY[6], MASK_KEY[7],
    1, 0, n0, n1,
  ]);
  const state = init.slice();
  for (let i = 0; i < 10; i++) {
    quarterRound(state, 0, 4, 8, 12);
    quarterRound(state, 1, 5, 9, 13);
    quarterRound(state, 2, 6, 10, 14);
    quarterRound(state, 3, 7, 11, 15);
    quarterRound(state, 0, 5, 10, 15);
    quarterRound(state, 1, 6, 11, 12);
    quarterRound(state, 2, 7, 8, 13);
    quarterRound(state, 3, 4, 9, 14);
  }
  const out = new Uint8Array(24);
  for (let i = 0; i < 6; i++) {
    const word = (state[i] + init[i]) >>> 0;
    out[i * 4] = word & 255;
    out[i * 4 + 1] = (word >>> 8) & 255;
    out[i * 4 + 2] = (word >>> 16) & 255;
    out[i * 4 + 3] = (word >>> 24) & 255;
  }
  return out;
}

function generateNonce(provided) {
  if (provided instanceof Uint8Array && provided.length === 8) return provided.slice();
  const nonce = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(nonce);
    return nonce;
  }
  let seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  for (let i = 0; i < 8; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    nonce[i] = (seed >>> 24) & 255;
  }
  return nonce;
}

const clampInt = (value, min, max) => Math.max(min, Math.min(max, Math.trunc(Number(value) || 0)));

export function encodeProvenanceRecord(meta = {}, { nonce } = {}) {
  const body = new Uint8Array(24);
  const view = new DataView(body.buffer);
  body.set(RECORD_MAGIC, 0);
  body[4] = PROVENANCE_VERSION;
  body[5] = clampInt(meta.format ?? PROVENANCE_FORMAT.png, 1, 3);
  body[6] = clampInt(meta.scale ?? 1, 1, 255);
  body[7] = clampInt(meta.layerCount ?? 1, 0, 255);
  view.setUint16(8, clampInt(meta.width ?? 0, 0, 65535), true);
  view.setUint16(10, clampInt(meta.height ?? 0, 0, 65535), true);
  view.setUint16(12, clampInt(meta.frameCount ?? 1, 0, 65535), true);
  body[14] = clampInt(meta.flags ?? 0, 0, 255);
  body[15] = clampInt(meta.toolId ?? PROVENANCE_TOOL.petzImage, 1, 255);
  const minutes = meta.timestampMinutes !== undefined
    ? (Math.trunc(Number(meta.timestampMinutes)) >>> 0)
    : (Math.floor(Date.now() / 60000) >>> 0);
  view.setUint32(16, minutes, true);
  view.setUint32(20, crc32(body, 0, 20), true);

  const iv = generateNonce(nonce);
  const mask = keystream24(iv);
  const record = new Uint8Array(PROVENANCE_RECORD_BYTES);
  record.set(iv, 0);
  for (let i = 0; i < 24; i++) record[8 + i] = body[i] ^ mask[i];
  return record;
}

export function decodeProvenanceRecord(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== PROVENANCE_RECORD_BYTES) return null;
  const mask = keystream24(bytes.subarray(0, 8));
  const body = new Uint8Array(24);
  for (let i = 0; i < 24; i++) body[i] = bytes[8 + i] ^ mask[i];
  for (let i = 0; i < 4; i++) if (body[i] !== RECORD_MAGIC[i]) return null;
  if (body[4] !== PROVENANCE_VERSION) return null;
  const format = body[5];
  if (format < 1 || format > 3) return null;
  const view = new DataView(body.buffer);
  if (view.getUint32(20, true) !== crc32(body, 0, 20)) return null;
  return {
    version: body[4],
    format,
    scale: body[6],
    layerCount: body[7],
    width: view.getUint16(8, true),
    height: view.getUint16(10, true),
    frameCount: view.getUint16(12, true),
    flags: body[14],
    toolId: body[15],
    timestampMinutes: view.getUint32(16, true),
  };
}

export function buildGifProvenanceExtension(meta = {}, options = {}) {
  const record = encodeProvenanceRecord({ ...meta, format: PROVENANCE_FORMAT.gif }, options);
  const out = new Uint8Array(3 + 11 + 1 + PROVENANCE_RECORD_BYTES + 1);
  out[0] = 0x21;
  out[1] = 0xff;
  out[2] = 11;
  for (let i = 0; i < 11; i++) out[3 + i] = PROVENANCE_GIF_APP_ID.charCodeAt(i);
  out[14] = PROVENANCE_RECORD_BYTES;
  out.set(record, 15);
  out[15 + PROVENANCE_RECORD_BYTES] = 0;
  return out;
}

export function readGifProvenance(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 14) return null;
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== "GIF89a" && header !== "GIF87a") return null;
  let at = 13;
  if (bytes[10] & 0x80) at += (2 << (bytes[10] & 7)) * 3;
  while (at < bytes.length) {
    const marker = bytes[at++];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      if (at >= bytes.length) return null;
      const label = bytes[at++];
      if (label === 0xff) {
        if (at >= bytes.length) return null;
        const blockLen = bytes[at++];
        if (at + blockLen > bytes.length) return null;
        const appId = blockLen === 11 ? String.fromCharCode(...bytes.subarray(at, at + 11)) : "";
        at += blockLen;
        const subBlocks = [];
        let total = 0;
        while (at < bytes.length) {
          const n = bytes[at++];
          if (n === 0) break;
          if (at + n > bytes.length) return null;
          if (appId === PROVENANCE_GIF_APP_ID) {
            subBlocks.push(bytes.subarray(at, at + n));
            total += n;
          }
          at += n;
        }
        if (appId === PROVENANCE_GIF_APP_ID && total === PROVENANCE_RECORD_BYTES) {
          const joined = new Uint8Array(total);
          let pos = 0;
          for (const part of subBlocks) { joined.set(part, pos); pos += part.length; }
          const decoded = decodeProvenanceRecord(joined);
          if (decoded) return decoded;
        }
      } else {
        while (at < bytes.length) {
          const n = bytes[at++];
          if (n === 0) break;
          if (at + n > bytes.length) return null;
          at += n;
        }
      }
    } else if (marker === 0x2c) {
      if (at + 9 > bytes.length) return null;
      const localFlags = bytes[at + 8];
      at += 9;
      if (localFlags & 0x80) at += (2 << (localFlags & 7)) * 3;
      if (at >= bytes.length) return null;
      at++; // LZW minimum code size
      while (at < bytes.length) {
        const n = bytes[at++];
        if (n === 0) break;
        if (at + n > bytes.length) return null;
        at += n;
      }
    } else {
      return null;
    }
  }
  return null;
}

export function attachPngProvenance(pngBytes, meta = {}, options = {}) {
  if (!(pngBytes instanceof Uint8Array) || pngBytes.length < 33) {
    throw TypeError("Expected a valid PNG byte stream.");
  }
  for (let i = 0; i < 8; i++) {
    if (pngBytes[i] !== PNG_SIGNATURE[i]) throw TypeError("Expected a valid PNG byte stream.");
  }
  const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  let at = 8;
  let iendAt = -1;
  while (at + 12 <= pngBytes.length) {
    const length = view.getUint32(at, false);
    if (length > pngBytes.length - at - 12) throw TypeError("Truncated PNG chunk.");
    const type = String.fromCharCode(...pngBytes.subarray(at + 4, at + 8));
    if (type === "IEND") {
      iendAt = at;
      break;
    }
    at += 12 + length;
  }
  if (iendAt < 0) throw TypeError("PNG is missing an IEND chunk.");

  const record = encodeProvenanceRecord({ ...meta, format: PROVENANCE_FORMAT.png }, options);
  const chunkLen = 12 + record.length;
  const out = new Uint8Array(pngBytes.length + chunkLen);
  out.set(pngBytes.subarray(0, iendAt), 0);
  const outView = new DataView(out.buffer);
  outView.setUint32(iendAt, record.length, false);
  for (let i = 0; i < 4; i++) out[iendAt + 4 + i] = PROVENANCE_PNG_CHUNK.charCodeAt(i);
  out.set(record, iendAt + 8);
  outView.setUint32(iendAt + 8 + record.length, crc32(out, iendAt + 4, iendAt + 8 + record.length), false);
  out.set(pngBytes.subarray(iendAt), iendAt + chunkLen);
  return out;
}

export function readPngProvenance(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 33) return null;
  for (let i = 0; i < 8; i++) if (bytes[i] !== PNG_SIGNATURE[i]) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = view.getUint32(at, false);
    if (length > bytes.length - at - 12) return null;
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (type === PROVENANCE_PNG_CHUNK && length === PROVENANCE_RECORD_BYTES) {
      const expectedCrc = view.getUint32(at + 8 + length, false);
      if (crc32(bytes, at + 4, at + 8 + length) === expectedCrc) {
        const decoded = decodeProvenanceRecord(bytes.subarray(at + 8, at + 8 + length));
        if (decoded) return decoded;
      }
    }
    if (type === "IEND") break;
    at += 12 + length;
  }
  return null;
}

function makeIsoBox(type, payload) {
  const out = new Uint8Array(8 + payload.length);
  new DataView(out.buffer).setUint32(0, out.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(payload, 8);
  return out;
}

const isJxlContainer = bytes => bytes.length >= 12 && JXL_CONTAINER_SIG.every((b, i) => bytes[i] === b);

export function attachJxlProvenance(jxlBytes, meta = {}, options = {}) {
  if (!(jxlBytes instanceof Uint8Array) || jxlBytes.length < 2) {
    throw TypeError("Expected a valid JPEG XL byte stream.");
  }
  const record = encodeProvenanceRecord({ ...meta, format: PROVENANCE_FORMAT.jxl }, options);
  const uuidPayload = new Uint8Array(16 + PROVENANCE_RECORD_BYTES);
  uuidPayload.set(PROVENANCE_JXL_UUID, 0);
  uuidPayload.set(record, 16);
  const uuidBox = makeIsoBox("uuid", uuidPayload);

  if (isJxlContainer(jxlBytes)) {
    const out = new Uint8Array(jxlBytes.length + uuidBox.length);
    out.set(jxlBytes, 0);
    out.set(uuidBox, jxlBytes.length);
    return out;
  }
  if (jxlBytes[0] !== 0xff || jxlBytes[1] !== 0x0a) {
    throw TypeError("Expected a valid JPEG XL codestream or container.");
  }
  const jxlcBox = makeIsoBox("jxlc", jxlBytes);
  const out = new Uint8Array(JXL_CONTAINER_SIG.length + JXL_FTYP_BOX.length + jxlcBox.length + uuidBox.length);
  let at = 0;
  for (const part of [JXL_CONTAINER_SIG, JXL_FTYP_BOX, jxlcBox, uuidBox]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export function readJxlProvenance(bytes) {
  if (!(bytes instanceof Uint8Array) || !isJxlContainer(bytes)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 12;
  while (at + 8 <= bytes.length) {
    let size = view.getUint32(at, false);
    let head = 8;
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (size === 1) {
      if (at + 16 > bytes.length || view.getUint32(at + 8, false) !== 0) return null;
      size = view.getUint32(at + 12, false);
      head = 16;
    } else if (size === 0) {
      size = bytes.length - at;
    }
    if (size < head || size > bytes.length - at) return null;
    if (type === "uuid" && size - head === 16 + PROVENANCE_RECORD_BYTES) {
      const start = at + head;
      let match = true;
      for (let i = 0; i < 16; i++) {
        if (bytes[start + i] !== PROVENANCE_JXL_UUID[i]) { match = false; break; }
      }
      if (match) {
        const decoded = decodeProvenanceRecord(bytes.subarray(start + 16, start + 16 + PROVENANCE_RECORD_BYTES));
        if (decoded) return decoded;
      }
    }
    at += size;
  }
  return null;
}

export function readContainerProvenance(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return readPngProvenance(bytes);
  }
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return readGifProvenance(bytes);
  }
  if (isJxlContainer(bytes)) {
    return readJxlProvenance(bytes);
  }
  return null;
}

export function watermarkBitAt(x, y) {
  const row = PROVENANCE_PAIR_ROWS[y & 31];
  const pairBit = (row >>> ((x & 31) >>> 1)) & 1;
  return (x & 1) === 0 ? pairBit : (pairBit ^ 1);
}

export function embedPixelWatermarkRgba(rgba, width, height) {
  if (!(rgba instanceof Uint8Array || rgba instanceof Uint8ClampedArray) || rgba.length !== width * height * 4) {
    throw TypeError("Expected an RGBA pixel buffer matching width and height.");
  }
  for (let y = 0; y < height; y++) {
    const rowBits = PROVENANCE_PAIR_ROWS[y & 31];
    let at = y * width * 4;
    for (let x = 0; x < width; x++, at += 4) {
      if (rgba[at + 3] !== 255) continue;
      const pairBit = (rowBits >>> ((x & 31) >>> 1)) & 1;
      const desired = (x & 1) === 0 ? pairBit : (pairBit ^ 1);
      rgba[at + 2] = (rgba[at + 2] & 0xfe) | desired;
    }
  }
  return rgba;
}

// Pairs opaque GIF palette entries with their (R, G, B ^ 1) neighbors within spare palette headroom.
export function planGifWatermarkPalette(colors, counts, maxColors, transparent) {
  const offset = transparent ? 1 : 0;
  const evenIndex = new Uint8Array(256);
  const oddIndex = new Uint8Array(256);
  for (let i = 0; i < 256; i++) evenIndex[i] = oddIndex[i] = i;

  const byKey = new Map();
  for (let i = 0; i < colors.length; i++) {
    const [r, g, b] = colors[i];
    byKey.set((r << 16) | (g << 8) | b, i + offset);
  }

  const unpaired = [];
  let totalPixels = 0;
  let pairedPixels = 0;
  for (let i = 0; i < colors.length; i++) {
    const idx = i + offset;
    const count = counts ? (counts[i] || 0) : 1;
    totalPixels += count;
    const [r, g, b] = colors[i];
    const partnerKey = (r << 16) | (g << 8) | (b ^ 1);
    const partnerIdx = byKey.get(partnerKey);
    if (partnerIdx !== undefined) {
      if ((b & 1) === 0) {
        evenIndex[idx] = idx;
        oddIndex[idx] = partnerIdx;
      } else {
        evenIndex[idx] = partnerIdx;
        oddIndex[idx] = idx;
      }
      pairedPixels += count;
    } else {
      unpaired.push({ i, idx, r, g, b, count });
    }
  }

  unpaired.sort((a, b) => b.count - a.count || a.i - b.i);
  for (const item of unpaired) {
    if (colors.length >= maxColors) break;
    const partnerIdx = colors.length + offset;
    colors.push([item.r, item.g, item.b ^ 1]);
    byKey.set((item.r << 16) | (item.g << 8) | (item.b ^ 1), partnerIdx);
    if ((item.b & 1) === 0) {
      evenIndex[item.idx] = item.idx;
      oddIndex[item.idx] = partnerIdx;
      evenIndex[partnerIdx] = item.idx;
      oddIndex[partnerIdx] = partnerIdx;
    } else {
      evenIndex[item.idx] = partnerIdx;
      oddIndex[item.idx] = item.idx;
      evenIndex[partnerIdx] = partnerIdx;
      oddIndex[partnerIdx] = item.idx;
    }
    pairedPixels += item.count;
  }

  return { evenIndex, oddIndex, pairedPixels, totalPixels };
}

const DETECT_MIN_DIFF_PAIRS = 96;
const DETECT_MIN_ACTIVE_BINS = 64;
const DETECT_MIN_Z_PIXEL = 8.0;
const DETECT_MIN_Z_TILE = 7.5;

function scoreFoldedHistogram(diffSum, diffCount) {
  let best = {
    detected: false,
    zPixel: 0,
    zTile: 0,
    score: 0,
    diffPairs: 0,
    activeBins: 0,
    offsetX: 0,
    offsetY: 0,
  };

  for (let oy = 0; oy < 32; oy++) {
    for (let ox = 0; ox < 32; ox++) {
      let score = 0;
      let diffPairs = 0;
      let tileScore = 0;
      let tileVar = 0;
      let activeBins = 0;
      for (let r = 0; r < 32; r++) {
        const imgY = (r - oy) & 31;
        const rowBase = imgY * 32;
        const bits = PROVENANCE_PAIR_ROWS[r];
        for (let k = 0; k < 16; k++) {
          const imgX = ((k << 1) - ox) & 31;
          const idx = rowBase + imgX;
          const c = diffCount[idx];
          if (!c) continue;
          const s = ((bits >>> k) & 1) ? 1 : -1;
          const m = diffSum[idx];
          score += m * s;
          diffPairs += c;
          const norm = m / c;
          tileScore += norm * s;
          tileVar += norm * norm;
          activeBins++;
        }
      }
      if (score <= 0 || diffPairs < DETECT_MIN_DIFF_PAIRS || activeBins < DETECT_MIN_ACTIVE_BINS) continue;
      const zPixel = score / Math.sqrt(diffPairs);
      const zTile = tileVar > 0 ? tileScore / Math.sqrt(tileVar) : 0;
      const detected = zPixel >= DETECT_MIN_Z_PIXEL && zTile >= DETECT_MIN_Z_TILE;
      const rank = detected ? zTile * 1000 + zPixel : zTile;
      const bestRank = best.detected ? best.zTile * 1000 + best.zPixel : best.zTile;
      if (rank > bestRank) {
        best = { detected, zPixel, zTile, score, diffPairs, activeBins, offsetX: ox, offsetY: oy };
      }
    }
  }
  return best;
}

function scanSampledGrid(rgba, width, height, scale, phaseX, phaseY) {
  const gridW = Math.floor((width - phaseX) / scale);
  const gridH = Math.floor((height - phaseY) / scale);
  if (gridW < 16 || gridH < 8) return null;

  const diffSum = new Int32Array(1024);
  const diffCount = new Int32Array(1024);
  const strideX = scale * 4;
  for (let gy = 0; gy < gridH; gy++) {
    const sy = phaseY + gy * scale;
    const rowBin = (gy & 31) * 32;
    let at = (sy * width + phaseX) * 4;
    for (let gx = 0; gx < gridW - 1; gx++, at += strideX) {
      if (rgba[at + 3] !== 255 || rgba[at + strideX + 3] !== 255) continue;
      const d = (rgba[at + 2] & 1) - (rgba[at + strideX + 2] & 1);
      if (d !== 0) {
        const bin = rowBin + (gx & 31);
        diffSum[bin] += d;
        diffCount[bin]++;
      }
    }
  }
  const scored = scoreFoldedHistogram(diffSum, diffCount);
  return { ...scored, scale, phaseX, phaseY };
}

export function detectPixelWatermarkRgba(rgba, width, height, { maxScale = 4 } = {}) {
  if (!(rgba instanceof Uint8Array || rgba instanceof Uint8ClampedArray) || rgba.length !== width * height * 4) {
    throw TypeError("Expected an RGBA pixel buffer matching width and height.");
  }
  let best = {
    detected: false,
    zPixel: 0,
    zTile: 0,
    score: 0,
    diffPairs: 0,
    activeBins: 0,
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    phaseX: 0,
    phaseY: 0,
  };
  const limit = Math.max(1, Math.min(4, Math.trunc(maxScale)));
  for (let scale = 1; scale <= limit; scale++) {
    for (let phaseY = 0; phaseY < scale; phaseY++) {
      for (let phaseX = 0; phaseX < scale; phaseX++) {
        const candidate = scanSampledGrid(rgba, width, height, scale, phaseX, phaseY);
        if (!candidate) continue;
        if (candidate.detected) return candidate;
        if (candidate.zTile > best.zTile) best = candidate;
      }
    }
  }
  return best;
}
