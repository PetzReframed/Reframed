// Build Babyz live ballz forms and 3D toy models directly in the browser from binary version-14 BHD/BDT animation
// resources and LNZ appearance texts, matching the pose preparation of tools/babyz/baby_model.py,
// tools/babyz/baby_appearance.py, tools/babyz/pose_preview.py and tools/babyz/doll_model.py.
import {readBallzAnimationFrames, readBallzDirectory} from "../shared/ballz-animations.js";
import {rotateRawOffset} from "../shared/texture-orientation.js";

export const LAZY_FRAMES = Symbol.for("babyz.lazyFrames");
export const LAZY_LAYERS = Symbol.for("babyz.lazyLayers");
export const RAW_POSE_SOURCE = Symbol.for("babyz.rawPoseSource");

const AFTER_TILT_BASE = -7;
const TILE = 256;
const MAX_TILE = 1024;
const TRANSPARENT = 253;
const TEAR_LEVEL = 10;
const TOY_LANDING_BALL = 122;
const MAX_LASHES = 30;
const BROW_MARKS = 645;
const MAX_LNZ_RANDOM_VALUES = 65536;
const HEAD_AREAS = new Set([8, 11, 12, 14, 15, 16, 17, 18, 20]);
const FOOT_BALLS = [47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 88, 89, 90, 91, 92, 93, 98, 99, 100, 101, 119];

// XTexture::CreateRemap shade table (Babyz.exe VA 0x789364).
const TEXTURE_SHADES = [
  [0, 1, 1, 2, 2, 3, 3, 4, 4, 5], [0, 1, 1, 2, 3, 3, 4, 5, 5, 6],
  [0, 1, 2, 2, 3, 4, 5, 6, 6, 7], [0, 1, 2, 3, 4, 5, 5, 6, 7, 8],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 5, 5, 6, 7, 8, 9],
  [2, 3, 4, 4, 5, 6, 7, 7, 8, 9], [3, 4, 4, 5, 6, 6, 7, 8, 8, 9],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9], [5, 5, 6, 6, 7, 7, 8, 8, 9, 9],
];

const short = value => (value << 16) >> 16;
const signedRound = value => (value < 0 ? -Math.floor(-value + 0.5) : Math.floor(value + 0.5)) || 0;

function decodeText(input) {
  if (typeof input === "string") return input;
  if (input instanceof Uint8Array) return new TextDecoder("windows-1252").decode(input);
  throw new TypeError("LNZ text must be a string or Uint8Array.");
}

function createLnzDraws(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 214013) + 2531011) >>> 0;
    return (state >>> 18) & 8191;
  };
}

export function parseLnzNumbers(line) {
  const prefix = /^[\s,\d.+-]+/.exec(line);
  if (!prefix) return [];
  return (prefix[0].match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g) ?? []).map(Number);
}

export function parseLnzSections(input, {variationSeed = null} = {}) {
  if (variationSeed !== null && (!Number.isInteger(variationSeed) || variationSeed < 0 || variationSeed > 0xffffffff)) {
    throw new RangeError("LNZ variation seed must be an unsigned 32-bit integer.");
  }
  const text = decodeText(input);
  const sections = Object.create(null);
  let current = null;
  let inVariation = false;
  let inSection = false;
  let branch = 0;
  let chosen = 0;
  let sequential = 0;
  const indexed = [];
  const nextRandom = variationSeed === null ? null : createLnzDraws(variationSeed);
  const letters = [];
  if (variationSeed !== null) {
    const nextLetter = createLnzDraws((variationSeed + 1) >>> 0);
    for (let i = 0; i < 26; i++) letters.push(nextLetter());
    letters.reverse();
  }
  const lines = text.split(/\r\n|\r|\n/);
  for (let lineNumber = 1; lineNumber <= lines.length; lineNumber++) {
    const raw = lines[lineNumber - 1];
    if (!raw.trim()) {
      current = null;
      inSection = false;
      continue;
    }
    const line = raw.split(/;|\/\//, 1)[0].trim();
    if (!line) continue;
    const header = /^\[([^\]]+)\]/.exec(line);
    if (header) {
      inSection = true;
      const name = header[1].toLowerCase();
      current = Object.hasOwn(sections, name) ? null : (sections[name] = []);
      if (variationSeed === null) inVariation = false;
    } else if (line.startsWith("#")) {
      if (variationSeed === null) {
        inVariation = line !== "##";
      } else if (inSection) {
        if (/^#\s*#/.test(line)) {
          branch = 0;
          chosen = 0;
        } else {
          const marker = /^#\s*([0-9]{1,10})(?![0-9])/.exec(line);
          const count = marker ? Number(marker[1]) : 0;
          if (!marker || count < 1 || count > 0x7fffffff) {
            throw new RangeError(`Invalid LNZ variation count at line ${lineNumber}.`);
          }
          if (branch === 0) {
            const suffix = line.slice(marker[0].length);
            let value;
            if (suffix.length >= 2 && suffix[0] === "." && /^[a-zA-Z]/.test(suffix[1])) {
              value = letters[suffix[1].toLowerCase().charCodeAt(0) - 97];
            } else {
              let index;
              if (suffix.startsWith(".")) {
                const indexMatch = /^\.([0-9]{1,10})(?![0-9])/.exec(suffix);
                if (!indexMatch) {
                  throw new RangeError(`Invalid LNZ variation cache index at line ${lineNumber}.`);
                }
                index = Number(indexMatch[1]);
              } else {
                index = sequential++;
              }
              if (index >= MAX_LNZ_RANDOM_VALUES) {
                throw new RangeError(`LNZ variation cache index exceeds ${MAX_LNZ_RANDOM_VALUES} at line ${lineNumber}.`);
              }
              while (indexed.length <= index) indexed.push(nextRandom());
              value = indexed[index];
            }
            chosen = (value % count) + 1;
          }
          branch = count;
        }
        inVariation = branch !== 0 && branch !== chosen;
      }
    } else if (current !== null && !inVariation) {
      current.push(line);
    }
  }
  return sections;
}

function parseDefaultScales(sections, {required = false} = {}) {
  const rows = sections["default scales"] ?? [];
  if (!rows.length) {
    if (required) throw new Error("LNZ does not declare [Default Scales].");
    return {points: 100, balls: 130};
  }
  if (rows.length !== 2) throw new Error("[Default Scales] requires point and ball factors on two lines.");
  const [points, balls] = rows.map(row => {
    const values = parseLnzNumbers(row);
    if (!/^\s*[+-]?[0-9]+(?:\s|$)/.test(row) || values.length !== 1 || !Number.isInteger(values[0])) {
      throw new Error("Invalid [Default Scales] factor.");
    }
    return values[0];
  });
  return {points, balls};
}

function parseDrawSmallBalls(sections) {
  const rows = sections["draw small balls"] ?? [];
  if (!rows.length) return true;
  const values = parseLnzNumbers(rows[0]);
  if (rows.length !== 1 || values.length !== 1 || !Number.isInteger(values[0])) {
    throw new Error("Invalid [Draw Small Balls] row.");
  }
  return values[0] !== 0;
}

function parseDrawLinesBeforeBalls(sections, hasLines, {defaultBefore = false} = {}) {
  const rows = sections["draw linez before ballz"] ?? [];
  if (!rows.length) {
    if (!defaultBefore && hasLines) throw new Error("Missing [Draw Linez Before Ballz] section.");
    return defaultBefore;
  }
  const values = parseLnzNumbers(rows[0]);
  if (rows.length !== 1 || values.length !== 1 || (values[0] !== 0 && values[0] !== 1)) {
    throw new Error("Invalid [Draw Linez Before Ballz] row.");
  }
  return hasLines ? values[0] !== 0 : (defaultBefore ? values[0] !== 0 : false);
}

function parseKeyBall(sections, ballCount, slot) {
  const rows = sections["key balls"];
  if (!rows || rows.length <= slot) return -1;
  const values = parseLnzNumbers(rows[slot]);
  if (!values.length || !Number.isInteger(values[0]) || values[0] >= ballCount) {
    throw new Error("Invalid [Key Balls] reference.");
  }
  return values[0];
}

export function parseMoveSpecs(sections, baseCount) {
  const rows = sections.move ?? [];
  return rows.map(line => {
    const row = parseLnzNumbers(line);
    if ((row.length !== 4 && row.length !== 5) || !row.every(Number.isInteger)) {
      throw new Error("Invalid [Move] row.");
    }
    const target = row[0];
    const reference = row.length === 5 ? row[4] : target;
    if (target < 0 || target >= baseCount || reference < 0 || reference >= baseCount) {
      throw new Error("[Move] target and reference must be base balls.");
    }
    const offset = [row[1], row[2], row[3]];
    if (offset.some(value => value < -32768 || value > 32767)) {
      throw new Error("[Move] offset exceeds signed 16-bit range.");
    }
    return {target, reference, offset};
  });
}

export function parseProjectBallSpecs(sections, totalCount) {
  const rows = sections["project ball"] ?? [];
  return rows.map(line => {
    const row = parseLnzNumbers(line);
    if (row.length !== 3 || !row.every(Number.isInteger)) {
      throw new Error("Invalid [Project Ball] row.");
    }
    const [anchor, target, percent] = row;
    if (anchor < 0 || anchor >= totalCount || target < 0 || target >= totalCount) {
      throw new Error("[Project Ball] endpoint is outside ball range.");
    }
    return {anchor, target, percent};
  });
}

function parseEnlargement(rows) {
  if (rows.length !== 2 || !rows.every(row => /^[+-]?\d{1,6}$/.test(row.trim()))) {
    throw new Error("Invalid head or feet enlargement.");
  }
  const scale = Number(rows[0]) + Number(rows[1]);
  if (scale < 50 || scale > 150) throw new Error("Enlargement percentage must be 50..150.");
  return scale;
}

function computeEnlargedSizes(sections, baseSizes) {
  const sizes = Array.from(baseSizes, Number);
  const headRows = sections["head enlargement"];
  if (headRows) {
    const scale = parseEnlargement(headRows);
    for (const row of sections["head balls"] ?? []) {
      const index = Math.trunc(parseLnzNumbers(row)[0]);
      if (index >= 0 && index < sizes.length) sizes[index] = Math.trunc(sizes[index] * scale / 100);
    }
  }
  const feetRows = sections["feet enlargement"];
  if (feetRows) {
    const scale = parseEnlargement(feetRows);
    for (const index of FOOT_BALLS) {
      if (index >= 0 && index < sizes.length) sizes[index] = Math.trunc(sizes[index] * scale / 100);
    }
  }
  return sizes;
}

// Head-to-body alignment angle of a raw Babyz frame from base balls 4 and 81 before LNZ moves/projections
// (tools/babyz/base_pose.py decode_baby_animation_group, XBallzData::CheckAlignment VA 0x4826b6).
export function babyFrameAlignment(positions, ballCount = Math.trunc(positions.length / 3)) {
  if (ballCount <= 81) return null;
  const dx = positions[4 * 3] - positions[81 * 3];
  const dz = positions[4 * 3 + 2] - positions[81 * 3 + 2];
  const distSq = (Math.imul(dx, dx) + Math.imul(dz, dz)) | 0;
  if (distSq < 500) return null;
  return signedRound(Math.atan2(dz, dx) * 256 / (2 * Math.PI));
}

// BabyModifyRawBallzData / ModifyRawBallzData (VA 0x47fe60): apply all [Move] offsets rotated by each row's
// reference ball frame angles, accumulating signed 16-bit positions, then apply [Project Ball] rows between base balls
// truncating division toward zero on each axis.
export function modifyRawPosePositions(positions, rotations, ballCount, moves = [], projections = []) {
  const out = new Int16Array(3 * ballCount);
  out.set(positions.subarray(0, 3 * ballCount));
  for (const {target, reference, offset} of moves) {
    const rBase = 3 * reference;
    const delta = rotateRawOffset(offset, [rotations[rBase], rotations[rBase + 1], rotations[rBase + 2]]);
    const tBase = 3 * target;
    out[tBase] = short(out[tBase] + delta[0]);
    out[tBase + 1] = short(out[tBase + 1] + delta[1]);
    out[tBase + 2] = short(out[tBase + 2] + delta[2]);
  }
  for (const {anchor, target, percent} of projections) {
    if (anchor >= ballCount || target >= ballCount) continue;
    const aBase = 3 * anchor, tBase = 3 * target;
    for (let axis = 0; axis < 3; axis++) {
      const start = out[aBase + axis], end = out[tBase + axis];
      out[tBase + axis] = short(start + Math.trunc(Math.imul(end - start, percent) / 100));
    }
  }
  return out;
}

// XBallz::GenerateDiffFrame (VA 0x4864e5-0x48669e): per-ball delta between two modified frames.
export function generateLayerDiff(referencePositions, targetPositions, ballCount) {
  const moves = [];
  for (let ball = 0; ball < ballCount; ball++) {
    const base = 3 * ball;
    const dx = targetPositions[base] - referencePositions[base];
    const dy = targetPositions[base + 1] - referencePositions[base + 1];
    const dz = targetPositions[base + 2] - referencePositions[base + 2];
    if (dx || dy || dz) moves.push([ball, dx, dy, dz]);
  }
  return moves;
}

function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function packFrameRecords(records) {
  const out = new Uint8Array(9 * records.length);
  const view = new DataView(out.buffer);
  for (let i = 0; i < records.length; i++) {
    const row = records[i], at = 9 * i;
    view.setInt16(at, row[0], true);
    view.setInt16(at + 2, row[1], true);
    view.setInt16(at + 4, row[2], true);
    view.setInt8(at + 6, row[3]);
    view.setInt8(at + 7, row[4]);
    view.setInt8(at + 8, row[5]);
  }
  return bytesToBase64(out);
}

function base64ToBytes(text) {
  return Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
}

function roomMapping(source, palette) {
  const room = palette.map(color => parseInt(color.slice(1), 16));
  const mask = 0xf0f0f0;
  const system = new Map();
  for (const i of [...Array(10).keys(), 238, 239, 240, 241, 242, 243, 244, 245, 246, 247]) {
    if (i < room.length) system.set(room[i] & mask, i);
  }
  const mapping = new Uint8Array(256);
  for (let i = 0; i < source.length && i < 256; i++) {
    const rgb = parseInt(source[i].slice(1), 16);
    if (i === TRANSPARENT && (rgb === room[TRANSPARENT] || rgb === 0xff00ff)) {
      mapping[i] = TRANSPARENT;
      continue;
    }
    if (source.length <= 16 && rgb === 0xff00ff) {
      mapping[i] = TRANSPARENT;
      continue;
    }
    if (i > 0 && i < 255 && i !== TRANSPARENT && rgb === room[i]) {
      mapping[i] = i;
      continue;
    }
    const bucket = rgb & mask;
    if (system.has(bucket)) {
      mapping[i] = system.get(bucket);
      continue;
    }
    const center = bucket | (bucket >> 4);
    let best = 1, bestDist = Infinity;
    const limit = Math.min(255, room.length);
    for (let j = 1; j < limit; j++) {
      if (j === TRANSPARENT) continue;
      const dr = ((room[j] >> 16) & 255) - ((center >> 16) & 255);
      const dg = ((room[j] >> 8) & 255) - ((center >> 8) & 255);
      const db = (room[j] & 255) - (center & 255);
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = j;
      }
    }
    mapping[i] = best;
  }
  return mapping;
}

const opaquePaletteLutCache = new WeakMap();

function opaquePaletteNearestLut(palette) {
  let lut = opaquePaletteLutCache.get(palette);
  if (lut) return lut;
  const room = palette.map(color => parseInt(color.slice(1), 16));
  const limit = Math.min(255, room.length);
  lut = new Uint8Array(32768);
  for (let key = 0; key < 32768; key++) {
    const r = Math.round(((key >> 10) & 31) * 255 / 31);
    const g = Math.round(((key >> 5) & 31) * 255 / 31);
    const b = Math.round((key & 31) * 255 / 31);
    let best = 1, bestDist = Infinity;
    for (let j = 1; j < limit; j++) {
      if (j === TRANSPARENT) continue;
      const dr = ((room[j] >> 16) & 255) - r;
      const dg = ((room[j] >> 8) & 255) - g;
      const db = (room[j] & 255) - b;
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = j;
        if (dist === 0) break;
      }
    }
    lut[key] = best;
  }
  opaquePaletteLutCache.set(palette, lut);
  return lut;
}

function textureBitfieldChannel(mask) {
  mask >>>= 0;
  if (!mask) return () => 0;
  let shift = 0;
  while (((mask >>> shift) & 1) === 0) shift++;
  const max = (mask >>> shift) >>> 0;
  if (max !== 0xffffffff && ((max + 1) & max) !== 0) return null;
  return pixel => Math.round(((((pixel >>> 0) & mask) >>> shift) * 255) / max);
}

export function decodeBabyzTextureBitmap(bytes, palette = null) {
  if (!(bytes instanceof Uint8Array)) return bytes;
  const offset = bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d ? 14 : 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (offset + 40 > bytes.length) {
    throw new Error("Unsupported texture bitmap header.");
  }
  const headerSize = view.getUint32(offset, true);
  if (![40, 52, 56, 108, 124].includes(headerSize) || offset + headerSize > bytes.length) {
    throw new Error("Unsupported texture bitmap header.");
  }
  const width = view.getInt32(offset + 4, true);
  const rawHeight = view.getInt32(offset + 8, true);
  const height = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  const planes = view.getUint16(offset + 12, true);
  const bits = view.getUint16(offset + 14, true);
  const compression = view.getUint32(offset + 16, true);
  const used = view.getUint32(offset + 32, true);
  const indexed = (bits === 1 || bits === 4 || bits === 8) && compression === 0;
  const direct = ((bits === 16 || bits === 24 || bits === 32) && compression === 0) ||
    ((bits === 16 || bits === 32) && compression === 3);
  if (planes !== 1 || (!indexed && !direct) || width <= 0 || height <= 0 ||
      width > MAX_TILE || height > MAX_TILE) {
    throw new Error("Texture bitmap must be an uncompressed Windows DIB or BMP up to 1024 × 1024.");
  }
  const stride = ((width * bits + 31) >>> 5) * 4;
  if (indexed) {
    const paletteCount = used || (1 << bits);
    if (paletteCount < 1 || paletteCount > 256) {
      throw new Error("Unsupported texture bitmap palette.");
    }
    const paletteOffset = offset + headerSize;
    const minPixelOffset = paletteOffset + paletteCount * 4;
    const pixelOffset = offset ? view.getUint32(10, true) : minPixelOffset;
    if (paletteOffset + paletteCount * 4 > bytes.length || pixelOffset < minPixelOffset ||
        pixelOffset + stride * height > bytes.length) {
      throw new Error("Truncated indexed texture bitmap.");
    }
    const sourcePalette = new Array(paletteCount);
    for (let i = 0; i < paletteCount; i++) {
      const b = bytes[paletteOffset + i * 4];
      const g = bytes[paletteOffset + i * 4 + 1];
      const r = bytes[paletteOffset + i * 4 + 2];
      sourcePalette[i] = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
    }
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const srcRow = topDown ? y : height - 1 - y;
      const rowAt = pixelOffset + srcRow * stride;
      const dstRow = y * width;
      if (bits === 8) {
        for (let x = 0; x < width; x++) {
          const idx = bytes[rowAt + x];
          if (idx >= paletteCount) throw new Error("Texture pixel exceeds bitmap palette.");
          pixels[dstRow + x] = idx;
        }
      } else if (bits === 4) {
        for (let x = 0; x < width; x++) {
          const byte = bytes[rowAt + (x >>> 1)];
          const idx = (x & 1) === 0 ? (byte >>> 4) & 0x0f : byte & 0x0f;
          if (idx >= paletteCount) throw new Error("Texture pixel exceeds bitmap palette.");
          pixels[dstRow + x] = idx;
        }
      } else {
        for (let x = 0; x < width; x++) {
          const idx = (bytes[rowAt + (x >>> 3)] >>> (7 - (x & 7))) & 1;
          if (idx >= paletteCount) throw new Error("Texture pixel exceeds bitmap palette.");
          pixels[dstRow + x] = idx;
        }
      }
    }
    return {width, height, pixels, palette: sourcePalette};
  }

  if (!Array.isArray(palette) || !palette.length) {
    throw new Error("Direct-color texture bitmaps require a Babyz room palette.");
  }
  let rChannel = null, gChannel = null, bChannel = null;
  if (bits === 16 || compression === 3) {
    if (compression === 3 && offset + 52 > bytes.length) {
      throw new Error("Truncated bitfield texture bitmap.");
    }
    const rMask = compression === 3 ? view.getUint32(offset + 40, true) : 0x7c00;
    const gMask = compression === 3 ? view.getUint32(offset + 44, true) : 0x03e0;
    const bMask = compression === 3 ? view.getUint32(offset + 48, true) : 0x001f;
    rChannel = textureBitfieldChannel(rMask);
    gChannel = textureBitfieldChannel(gMask);
    bChannel = textureBitfieldChannel(bMask);
    if (!rChannel || !gChannel || !bChannel || (!rMask && !gMask && !bMask)) {
      throw new Error("Unsupported bitfield texture bitmap.");
    }
  }
  const minPixelOffset = compression === 3 ? offset + Math.max(headerSize, 52) : offset + headerSize;
  const pixelOffset = offset ? view.getUint32(10, true) : minPixelOffset;
  if (pixelOffset < minPixelOffset || pixelOffset + stride * height > bytes.length) {
    throw new Error("Truncated direct-color texture bitmap.");
  }
  const lut = opaquePaletteNearestLut(palette);
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const srcRow = topDown ? y : height - 1 - y;
    let src = pixelOffset + srcRow * stride;
    let dst = y * width;
    for (let x = 0; x < width; x++, dst++) {
      let r, g, b;
      if (bits === 24) {
        b = bytes[src]; g = bytes[src + 1]; r = bytes[src + 2];
        src += 3;
      } else if (bits === 32 && compression === 0) {
        b = bytes[src]; g = bytes[src + 1]; r = bytes[src + 2];
        src += 4;
      } else if (bits === 16) {
        const word = view.getUint16(src, true);
        r = rChannel(word); g = gChannel(word); b = bChannel(word);
        src += 2;
      } else {
        const dword = view.getUint32(src, true);
        r = rChannel(dword); g = gChannel(dword); b = bChannel(dword);
        src += 4;
      }
      if (r === 255 && g === 0 && b === 255) {
        pixels[dst] = TRANSPARENT;
      } else {
        const r5 = Math.round(r * 31 / 255);
        const g5 = Math.round(g * 31 / 255);
        const b5 = Math.round(b * 31 / 255);
        pixels[dst] = lut[(r5 << 10) | (g5 << 5) | b5];
      }
    }
  }
  return {width, height, pixels, palette: null};
}

function parseTextureList(rows) {
  return rows.map(row => {
    const fields = row.trim().split(/[\s,]+/).filter(Boolean);
    if (fields.length < 2 || !/^-?\d+$/.test(fields[1])) {
      throw new Error(`Unsupported [Texture List] row: ${row}`);
    }
    const stem = fields[0].replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "").toUpperCase();
    const mode = Number(fields[1]);
    const tile = fields.length >= 4 && /^\d+$/.test(fields[2]) && /^\d+$/.test(fields[3])
      ? [Number(fields[2]), Number(fields[3])] : [TILE, TILE];
    return {name: stem, mode, tile};
  });
}

function lookupRawTexture(textures, name) {
  if (!textures) return null;
  if (typeof textures === "function") return textures(name) ?? null;
  if (textures instanceof Map) {
    if (textures.has(name)) return textures.get(name);
    const lower = name.toLowerCase();
    for (const [key, value] of textures) {
      if (String(key).replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "").toLowerCase() === lower) return value;
    }
    return null;
  }
  if (Object.hasOwn(textures, name)) return textures[name];
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(textures)) {
    if (key.replace(/^.*[\\/]/, "").replace(/\.[^.]*$/, "").toLowerCase() === lower) return value;
  }
  return null;
}

function normalizeTextureBitmap(raw, mode, tile, palette) {
  if (!raw || !Array.isArray(tile) || tile.length < 2) return null;
  const surfaceWidth = tile[0];
  const surfaceHeight = tile[1];
  if (
    !Number.isInteger(surfaceWidth) || !Number.isInteger(surfaceHeight) ||
    surfaceWidth < 1 || surfaceWidth > MAX_TILE || surfaceHeight < 1 || surfaceHeight > MAX_TILE
  ) {
    return null;
  }
  if (raw instanceof Uint8Array) raw = decodeBabyzTextureBitmap(raw, palette);
  if (Array.isArray(raw.colors) && raw.colors.length === 256 && typeof raw.pixels === "string") {
    return {preconverted: raw};
  }
  let pixels = typeof raw.pixels === "string" ? base64ToBytes(raw.pixels) : Uint8Array.from(raw.pixels);
  let width = raw.width;
  let height = raw.height;
  if (pixels.length !== width * height) {
    throw new Error("Texture pixel count does not match width and height.");
  }
  if (width > surfaceWidth || height > surfaceHeight) {
    const clipW = Math.min(width, surfaceWidth);
    const clipH = Math.min(height, surfaceHeight);
    const clipped = new Uint8Array(clipW * clipH);
    const topOffset = height - clipH;
    for (let y = 0; y < clipH; y++) {
      const from = (topOffset + y) * width;
      clipped.set(pixels.subarray(from, from + clipW), y * clipW);
    }
    pixels = clipped;
    width = clipW;
    height = clipH;
  }
  if (Array.isArray(raw.palette) && raw.palette.length && palette.length) {
    const map = roomMapping(raw.palette, palette);
    pixels = Uint8Array.from(pixels, index => map[index]);
  }
  let transparent = false;
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] === TRANSPARENT) {
      transparent = true;
      break;
    }
  }
  return {
    width,
    height,
    ...(surfaceWidth !== TILE ? {surfaceWidth} : {}),
    ...(surfaceHeight !== TILE ? {surfaceHeight} : {}),
    pixels,
    pixelsBase64: typeof raw.pixels === "string" && !raw.palette && width === raw.width && height === raw.height
      ? raw.pixels
      : bytesToBase64(pixels),
    remap: mode > 0,
    partial: mode >= 2,
    transparent,
  };
}

export function preconvertBabyzTexture(raw, mode, tile, ballColor, palette) {
  if (ballColor < 10 || ballColor > 229) return null;
  const bitmap = normalizeTextureBitmap(raw, mode, tile, palette);
  if (!bitmap) return null;
  if (bitmap.preconverted) return bitmap.preconverted;
  return {
    width: bitmap.width,
    height: bitmap.height,
    ...(bitmap.surfaceWidth !== undefined ? {surfaceWidth: bitmap.surfaceWidth} : {}),
    ...(bitmap.surfaceHeight !== undefined ? {surfaceHeight: bitmap.surfaceHeight} : {}),
    pixels: bitmap.pixelsBase64,
    colors: Array.from({length: 256}, (_, value) => mapTextureColor(bitmap, value, ballColor)),
  };
}

function mapTextureColor(bitmap, value, ballColor) {
  let group = Math.floor((ballColor - 10) / 10);
  const shade = ((ballColor - 10) % 10 + 10) % 10;
  if (!bitmap.remap) group = 0;
  let mapped = value;
  if (bitmap.remap && !bitmap.partial && mapped >= 10 && mapped <= 229) {
    mapped = TEXTURE_SHADES[shade][(mapped - 10) % 10] + 10;
  }
  if (bitmap.transparent && mapped === TRANSPARENT) return -1;
  if (bitmap.partial) return mapped < 10 ? (mapped + group * 10 + 10) & 255 : mapped;
  return (mapped + group * 10) & 255;
}

function createTextureResolver(sections, textures, palette) {
  const list = parseTextureList(sections["texture list"] ?? []);
  const loaded = list.map(({name, mode, tile}) =>
    normalizeTextureBitmap(lookupRawTexture(textures, name), mode, tile, palette));
  const entries = new Map();
  const numbered = new Map();
  const formTextures = [];

  function shownBitmap(number, ballColor) {
    if (number < 0 || number >= loaded.length || ballColor < 10 || ballColor > 229) return null;
    return loaded[number];
  }

  function hasVisiblePixels(number, ballColor) {
    const bitmap = shownBitmap(number, ballColor);
    if (!bitmap) return true;
    if (bitmap.preconverted) {
      const raw = base64ToBytes(bitmap.preconverted.pixels);
      return raw.some(v => bitmap.preconverted.colors[v] >= 0);
    }
    const seen = new Uint8Array(256);
    for (let i = 0; i < bitmap.pixels.length; i++) {
      const v = bitmap.pixels[i];
      if (seen[v]) continue;
      seen[v] = 1;
      if (mapTextureColor(bitmap, v, ballColor) >= 0) return true;
    }
    return false;
  }

  function resolve(number, ballColor) {
    const cacheKey = `${number}:${ballColor}`;
    if (numbered.has(cacheKey)) return numbered.get(cacheKey);
    const bitmap = shownBitmap(number, ballColor);
    let slot = null;
    if (bitmap) {
      const entry = bitmap.preconverted ?? {
        width: bitmap.width,
        height: bitmap.height,
        ...(bitmap.surfaceWidth !== undefined ? {surfaceWidth: bitmap.surfaceWidth} : {}),
        ...(bitmap.surfaceHeight !== undefined ? {surfaceHeight: bitmap.surfaceHeight} : {}),
        pixels: bitmap.pixelsBase64,
        colors: Array.from({length: 256}, (_, value) => mapTextureColor(bitmap, value, ballColor)),
      };
      const dedupKey = `${number}:${entry.colors.join(",")}`;
      if (!entries.has(dedupKey)) {
        entries.set(dedupKey, formTextures.length);
        formTextures.push(entry);
      }
      slot = entries.get(dedupKey);
    }
    numbered.set(cacheKey, slot);
    return slot;
  }

  return {formTextures, resolve, hasVisiblePixels};
}

function modelBall(diameter, shown, fill, outline, outlineColor, fuzz, texture = null) {
  if (outline < -2) throw new Error(`Unsupported ball outline mode ${outline}.`);
  return {diameter, shown, fill, outline, outlineColor, fuzz, texture};
}

function modelLine(start, end, fill, left, right, startWidth, endWidth, outline, fuzz) {
  if (outline !== -1 && outline !== 0 && outline !== 1) return null;
  return {start, end, fill, left, right, startWidth, endWidth, outline, fuzz};
}

function parsePaintList(rows, totalCount) {
  return rows.map(row => {
    let values = parseLnzNumbers(row);
    if (values.length === 13 && values[12] === 0) values = values.slice(0, 12);
    if ((values.length !== 11 && values.length !== 12) || !values.every(Number.isFinite) ||
        ![0, 1, ...Array.from({length: values.length - 5}, (_, i) => i + 5)].every(i => Number.isInteger(values[i]))) {
      throw new Error("Invalid [Paint Ballz] row.");
    }
    const [ux, uy, uz] = values.slice(2, 5);
    const length = Math.hypot(ux, uy, uz);
    if (values[0] < 0 || values[0] >= totalCount || !Number.isFinite(length)) {
      throw new Error("[Paint Ballz] row needs a valid ball and direction.");
    }
    return {
      ball: values[0],
      diameterPercent: values[1],
      direction: length ? [ux / length, uy / length, uz / length] : [0, 0, 0],
      fill: values[5],
      fuzz: values[7],
      outline: values[8],
      texture: values[10],
      project: values.length === 12 ? Boolean(values[11]) : true,
    };
  });
}

function parseBabyEyelashes(sections, paletteLength) {
  const rows = sections["eyelash info"];
  if (!rows) return null;
  if (rows.length < 6) throw new Error("[Eyelash Info] requires six rows.");
  const items = row => {
    const values = [];
    const pattern = /\s*([-+]?\d+)\s*,?/y;
    while (true) {
      const match = pattern.exec(row);
      if (!match || Number(match[1]) === -1) break;
      values.push(Number(match[1]));
    }
    return values;
  };
  const single = row => {
    const match = /^\s*([-+]?\d+)/.exec(row);
    return match ? Number(match[1]) : -1;
  };
  const lengths = items(rows[0]);
  const angle = single(rows[1]);
  const spacing = single(rows[2]);
  const color = single(rows[3]);
  const left = items(rows[4]);
  const right = items(rows[5]);
  if (lengths.length === 1 || lengths.length > MAX_LASHES || Math.abs(angle) > 64 || color >= paletteLength ||
      ![...left, ...right].every(ball => ball >= 0 && ball < BROW_MARKS)) {
    throw new Error("[Eyelash Info] cannot be drawn.");
  }
  if (color < 0 || !lengths.length) return null;
  return {lengths, angle, spacing, color, brows: [left, right]};
}

function parseFixedTextures(rows) {
  if (!rows.length || rows.length > 645 || !rows.every(row => /^[+-]?\d{1,6}$/.test(row.trim()))) {
    throw new Error("Invalid [No Texture Rotate] section.");
  }
  const indices = rows.map(row => Number(row.trim()));
  if (!(indices.length === 1 && indices[0] === -1) && !indices.every(index => index >= 0 && index < 645)) {
    throw new Error("Invalid [No Texture Rotate] ball index.");
  }
  return indices;
}

function parseBabyHead(sections, baseCount) {
  const neck = parseKeyBall(sections, baseCount, 2);
  if (neck < 0 || !sections["head rotation limits"] || !sections["head tilt limits"]) return null;
  const parseLimits = name => {
    const rows = (sections[name] ?? []).map(parseLnzNumbers);
    if (rows.length !== 1 || rows[0].length !== 2 || !rows[0].every(Number.isInteger) ||
        !(rows[0][0] >= -128 && rows[0][0] <= 0 && rows[0][1] >= 0 && rows[0][1] <= 128)) {
      throw new Error(`Invalid [${name}] section.`);
    }
    return rows[0];
  };
  const balls = new Set((sections["head balls"] ?? []).map(row => Math.trunc(parseLnzNumbers(row)[0])));
  const omitted = new Set((sections.omissions ?? []).map(row => Math.trunc(parseLnzNumbers(row)[0])));
  const added = sections["add ball"] ?? [];
  for (let slot = 0; slot < added.length; slot++) {
    const index = baseCount + slot;
    const fields = parseLnzNumbers(added[slot]);
    const parent = Math.trunc(fields[0]), area = Math.trunc(fields[11]);
    if (!omitted.has(index) && (HEAD_AREAS.has(area) || (area === 0 && balls.has(parent)))) {
      balls.add(index);
    }
  }
  return {
    neck,
    balls: [...balls].sort((a, b) => a - b),
    yaw: parseLimits("head rotation limits"),
    pitch: parseLimits("head tilt limits"),
  };
}

function parseEyesAndLidColors(sections, materials, palette) {
  if (!sections.eyes) return {eyes: [], lidColors: null};
  const rows = sections.eyes;
  if (rows.length !== 2) throw new Error("[Eyes] requires two rows.");
  const pairs = rows.map(parseLnzNumbers);
  if (pairs.some(pair => pair.length !== 2 || pair.some(v => !Number.isInteger(v) || v < 0 || v >= materials.length))) {
    throw new Error("[Eyes] requires valid base ball indices.");
  }
  const ids = [pairs[0][0], pairs[0][1], pairs[1][0], pairs[1][1]];
  if (new Set(ids).size !== 4) throw new Error("[Eyes] requires four distinct eye and iris balls.");
  const eyes = [{eye: ids[0], iris: ids[2]}, {eye: ids[1], iris: ids[3]}];
  let lidIndex = 244;
  if (sections["256 eyelid color"]?.length) {
    const lidRows = sections["256 eyelid color"];
    const values = parseLnzNumbers(lidRows[0]);
    if (lidRows.length !== 1 || values.length < 1 || values.length > 2 || !values.every(Number.isInteger)) {
      throw new Error("Invalid [256 Eyelid Color] row.");
    }
    const defAlias = {0: 244, 255: 245, 8: 248, 9: 7};
    lidIndex = defAlias[values[0]] ?? values[0];
  }
  const renderAlias = {255: 244, 0: 245, 8: 7, 9: 248};
  const resolvedLid = renderAlias[lidIndex] ?? lidIndex;
  const headBall = parseKeyBall(sections, materials.length, 0);
  const lidColors = headBall >= 0 && palette.length > resolvedLid && palette.length > materials[headBall][0]
    ? {upper: palette[resolvedLid], skin: palette[materials[headBall][0]], left: ids[1]}
    : null;
  return {eyes, lidColors};
}

function locateFrameGroup(directory, frameNumber) {
  const ends = directory.groupEnds;
  let low = 0, high = ends.length - 1;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (frameNumber < ends[mid]) high = mid;
    else low = mid + 1;
  }
  return low;
}

function parseFrameIndex(key, frameCount) {
  if (typeof key === "symbol") return -1;
  const text = String(key);
  if (!/^\d+$/.test(text)) return -1;
  const index = Number(text);
  return Number.isSafeInteger(index) && index >= 0 && index < frameCount ? index : -1;
}

function createLazyFramesProxy(frameCount, resolveFrame, mapEntry = null) {
  const cache = new Map();
  const overrides = Object.create(null);
  const getEntry = index => {
    const key = String(index);
    if (Object.hasOwn(overrides, key)) return overrides[key];
    if (!cache.has(index)) {
      const base = resolveFrame(index);
      cache.set(index, mapEntry ? mapEntry(base, key) : base);
    }
    return cache.get(index);
  };
  const derive = nextMap => createLazyFramesProxy(
    frameCount,
    index => getEntry(index),
    nextMap,
  );
  return new Proxy(overrides, {
    get(target, prop, receiver) {
      if (prop === LAZY_FRAMES) return derive;
      if (prop === "length" || prop === "frameCount") return frameCount;
      const index = parseFrameIndex(prop, frameCount);
      if (index >= 0) return getEntry(index);
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      if (prop === LAZY_FRAMES) return true;
      if (parseFrameIndex(prop, frameCount) >= 0) return true;
      return Reflect.has(target, prop);
    },
    set(target, prop, value) {
      const index = parseFrameIndex(prop, frameCount);
      if (index >= 0) {
        target[String(index)] = value;
        cache.delete(index);
        return true;
      }
      target[prop] = value;
      return true;
    },
  });
}

export function createLazyLayersProxy(frameCount, getModifiedPositions, initialPatches = null) {
  const cache = new Map();
  const overrides = Object.assign(Object.create(null), initialPatches);
  const parsePair = key => {
    if (typeof key !== "string") return null;
    const match = /^(\d+):(\d+)$/.exec(key);
    if (!match) return null;
    const ref = Number(match[1]), target = Number(match[2]);
    if (ref < 0 || ref >= frameCount || target < 0 || target >= frameCount) return null;
    return [ref, target];
  };
  const derive = (patches = null) => createLazyLayersProxy(frameCount, getModifiedPositions, {...overrides, ...patches});
  return new Proxy(overrides, {
    get(target, prop, receiver) {
      if (prop === LAZY_LAYERS) return derive;
      if (typeof prop === "string" && Object.hasOwn(target, prop)) return target[prop];
      const pair = parsePair(prop);
      if (pair) {
        if (!cache.has(prop)) {
          const [ref, next] = pair;
          if (ref === next) cache.set(prop, []);
          else {
            const before = getModifiedPositions(ref), after = getModifiedPositions(next);
            cache.set(prop, generateLayerDiff(before, after, Math.trunc(before.length / 3)));
          }
        }
        return cache.get(prop);
      }
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      if (prop === LAZY_LAYERS) return true;
      if (typeof prop === "string" && (Object.hasOwn(target, prop) || parsePair(prop) !== null)) return true;
      return Reflect.has(target, prop);
    },
    set(target, prop, value) {
      target[prop] = value;
      cache.delete(prop);
      return true;
    },
  });
}

export function createLazyFrameLookup(frameCount, resolveValue) {
  const cache = new Map();
  const overrides = Object.create(null);
  const getEntry = index => {
    const key = String(index);
    if (Object.hasOwn(overrides, key)) return overrides[key];
    if (!cache.has(index)) cache.set(index, resolveValue(index));
    return cache.get(index);
  };
  return new Proxy(overrides, {
    get(target, prop, receiver) {
      const index = parseFrameIndex(prop, frameCount);
      if (index >= 0) return getEntry(index);
      return Reflect.get(target, prop, receiver);
    },
    has(target, prop) {
      const index = parseFrameIndex(prop, frameCount);
      if (index >= 0) return getEntry(index) !== undefined;
      return Reflect.has(target, prop);
    },
    set(target, prop, value) {
      const index = parseFrameIndex(prop, frameCount);
      if (index >= 0) {
        target[String(index)] = value;
        cache.delete(index);
        return true;
      }
      target[prop] = value;
      return true;
    },
  });
}

function createRawFrameReader(dir, getGroupFrames) {
  const decodedGroups = new Map();
  return frameNumber => {
    if (!Number.isInteger(frameNumber) || frameNumber < 0 || frameNumber >= dir.frameCount) {
      throw new RangeError(`Frame ${frameNumber} is outside 0..${dir.frameCount - 1}.`);
    }
    const groupIndex = locateFrameGroup(dir, frameNumber);
    if (!decodedGroups.has(groupIndex)) {
      decodedGroups.set(groupIndex, resolveDecodedGroup(getGroupFrames(groupIndex), dir, groupIndex));
    }
    const groupFrames = decodedGroups.get(groupIndex);
    const localIndex = frameNumber - dir.groups[groupIndex].first;
    const rawFrame = groupFrames[localIndex];
    if (!rawFrame) {
      throw new RangeError(`Group ${groupIndex} is missing local frame ${localIndex} (global ${frameNumber}).`);
    }
    return rawFrame;
  };
}

function resolveDirectory(directory) {
  return directory instanceof Uint8Array ? readBallzDirectory(directory) : directory;
}

function resolveDecodedGroup(rawGroup, directory, groupIndex) {
  if (rawGroup instanceof Uint8Array) return readBallzAnimationFrames(rawGroup, directory, groupIndex, {arena: true}).frames;
  if (Array.isArray(rawGroup)) return rawGroup;
  if (rawGroup && Array.isArray(rawGroup.frames)) return rawGroup.frames;
  throw new TypeError(`getGroupFrames(${groupIndex}) must return BDT Uint8Array bytes or decoded frames.`);
}

// Build a live Babyz form directly from a raw v14 BHD directory, an on-demand BDT group provider
// `getGroupFrames(groupIndex)` (returning BDT Uint8Array bytes or `readBallzAnimationFrames` output),
// `BABYMASTER` + appearance LNZ texts, a 256-color palette, and optional `[Texture List]` bitmaps.
// Any of the `0..directory.frameCount - 1` frames across all groups (and any `"ref:frame"` layer diff)
// is decoded lazily when first accessed through `form.frames[n]` or `form.layers["ref:frame"]`.
export function buildBabyLiveFormFromRaw({
  directory,
  getGroupFrames,
  rawFrameReader = null,
  onModifiedPositions = null,
  masterLnzText,
  appearanceLnzText = "",
  palette,
  textures = null,
  variationSeed = null,
  name = "CU",
  origin = [0, 0],
  groups = undefined,
  ballPoints = undefined,
}) {
  const dir = resolveDirectory(directory);
  if (!dir || typeof dir !== "object" || !Array.isArray(dir.groups)) {
    throw new TypeError("buildBabyLiveFormFromRaw requires a Ballz directory or BHD bytes.");
  }
  if (!rawFrameReader && typeof getGroupFrames !== "function") {
    throw new TypeError("buildBabyLiveFormFromRaw requires a getGroupFrames(groupIndex) function.");
  }
  if (!Array.isArray(palette)) {
    throw new TypeError("buildBabyLiveFormFromRaw requires a palette array.");
  }
  const masterSections = masterLnzText ? parseLnzSections(masterLnzText, {variationSeed}) : {};
  const ownSections = appearanceLnzText ? parseLnzSections(appearanceLnzText, {variationSeed}) : {};
  const sections = {...masterSections, ...ownSections};
  const scales = parseDefaultScales(sections, {required: true});
  const materials = (sections["ballz info"] ?? []).map(row => parseLnzNumbers(row).map(Math.trunc));
  const count = materials.length;
  if (count !== dir.ballCount) {
    throw new RangeError(`LNZ [Ballz Info] count (${count}) differs from BHD ballCount (${dir.ballCount}).`);
  }
  for (const row of materials) {
    if (row.length !== 8 || row[0] < 0 || row[0] >= palette.length || row[1] < -1 || row[1] >= palette.length) {
      throw new RangeError("Invalid [Ballz Info] material row.");
    }
  }
  const omitted = new Set((sections.omissions ?? []).map(row => Math.trunc(parseLnzNumbers(row)[0])));
  const addedRows = sections["add ball"] ?? [];
  const moves = parseMoveSpecs(sections, count);
  const projections = parseProjectBallSpecs(sections, count + addedRows.length);
  const {formTextures, resolve: resolveTexture, hasVisiblePixels} = createTextureResolver(sections, textures, palette);

  const addedGroups = addedRows.map(row => {
    const fields = parseLnzNumbers(row);
    if (fields.length < 13 || !Number.isInteger(fields[12]) || fields[12] < 0 || fields[12] >= 16) {
      throw new RangeError("Added ball names no group from 0 to 15.");
    }
    return fields[12];
  });

  const attachments = new Map();
  for (let slot = 0; slot < addedRows.length; slot++) {
    const fields = parseLnzNumbers(addedRows[slot]);
    if (fields.length === 13) fields.push(-1);
    if ((fields.length !== 14 && fields.length !== 15) || !fields.every(Number.isInteger)) continue;
    const [parent, x, y, z, color, edge] = fields;
    const diameter = fields[10], group = fields[12], texSlot = fields[13];
    const sizeReference = fields.length === 15 ? fields[14] : -1;
    const unomittedTooth = group === 1 && (slot === 4 || slot === 5) && !omitted.has(count + slot);
    if ((group === 0 || unomittedTooth) && sizeReference >= -1 && sizeReference < count &&
        edge >= -1 && edge < palette.length && parent >= 0 && parent < count &&
        color >= 0 && color < palette.length && (diameter > 0 || sizeReference >= 0) &&
        (slot >= 18 || unomittedTooth || texSlot === -1 || hasVisiblePixels(texSlot, color))) {
      attachments.set(count + slot, {
        index: count + slot, parent, offset: [x, y, z], diameter, color, edge,
        outline: fields[9], fuzz: fields[7], texture: texSlot, sizeReference,
      });
    }
  }

  const tears = new Map();
  if (addedRows.length >= 18) {
    try {
      const tearMaxima = [10, 12, 8, 8, 12, 10];
      for (let i = 0; i < 6; i++) {
        const slot = 12 + i;
        const fields = parseLnzNumbers(addedRows[slot]);
        if (fields.length === 13) fields.push(-1);
        if ((fields.length !== 14 && fields.length !== 15) || !fields.every(Number.isInteger)) {
          throw new Error("Invalid tear row.");
        }
        const [parent, x, y, z, color, edge] = fields;
        const group = fields[12], texSlot = fields[13];
        if (parent < 0 || parent >= count || color < 0 || color >= palette.length ||
            edge < -1 || edge >= palette.length || group !== (slot < 15 ? 4 : 5) || texSlot !== -1 ||
            (fields.length === 15 && fields[14] !== -1)) {
          throw new Error("Unsupported tear row.");
        }
        const index = count + slot;
        if (!omitted.has(index)) {
          tears.set(index, {
            index, parent, offset: [x, y, z], diameter: Math.trunc(tearMaxima[i] * TEAR_LEVEL / 100),
            color, edge, outline: fields[9], fuzz: fields[7], texture: -1, sizeReference: -1,
          });
        }
      }
    } catch {
      tears.clear();
    }
  }

  const addedBalls = [];
  const attached = {};
  for (let slot = 0; slot < addedRows.length; slot++) {
    const index = count + slot;
    const fields = parseLnzNumbers(addedRows[slot]);
    const group = addedGroups[slot];
    const ball = attachments.get(index) ?? tears.get(index) ?? null;
    const entry = ball === null
      ? modelBall(0, false, -1, -1, -1, 0, null)
      : modelBall(ball.diameter, !omitted.has(index) && !tears.has(index), Math.trunc(fields[4]),
                  ball.outline, Math.trunc(fields[5]), ball.fuzz, resolveTexture(ball.texture, ball.color));
    if (ball && ball.sizeReference >= 0) entry.sizeReference = ball.sizeReference;
    addedBalls.push(entry);

    const validPlace = fields.length >= 4 && fields.slice(0, 4).every(Number.isInteger) &&
      fields[0] >= 0 && fields[0] < count ? [fields[0], fields[1], fields[2], fields[3]] : null;
    if (index === TOY_LANDING_BALL) {
      if (validPlace && (group === 0 || group === 1)) attached[String(index)] = validPlace;
    } else if (validPlace && (ball !== null || group === 0)) {
      attached[String(index)] = validPlace;
    }
  }

  const enlargedSizes = computeEnlargedSizes(sections, dir.sizes);
  const baseBalls = materials.map((row, index) => {
    const [fill, edge, , fuzz, outline, difference, , listed] = row;
    return modelBall(enlargedSizes[index] + difference, !omitted.has(index), fill, outline, edge, fuzz,
                     resolveTexture(listed, fill));
  });
  const balls = baseBalls.concat(addedBalls);
  const restingDiameters = balls.map(ball => ball.diameter);

  const lineBallLimit = Math.max(count, ...[...attachments.keys(), ...tears.keys()].map(i => i + 1));
  const rawLineRows = [];
  for (const row of sections.linez ?? []) {
    const fields = parseLnzNumbers(row);
    if ((fields.length !== 9 && fields.length !== 10) || !fields.every(Number.isInteger)) {
      throw new Error("Invalid [Linez] row.");
    }
    const [start, end, fuzz, fill, left, right, startWidth, endWidth, outline] = fields;
    const mode = fields.length === 10 ? fields[9] : -1;
    if (start < 0 || end < 0 || startWidth < 0 || endWidth < 0 || mode < -1 || mode > 3) {
      throw new Error("Invalid [Linez] endpoint or mode.");
    }
    if (Math.max(start, end) >= lineBallLimit) continue;
    rawLineRows.push({start, end, fuzz, fill, left, right, startWidth, endWidth, outline, mode});
  }
  const drawLinesBeforeBalls = parseDrawLinesBeforeBalls(sections, rawLineRows.length > 0, {defaultBefore: false});
  const lines = [];
  for (const row of rawLineRows) {
    const line = modelLine(row.start, row.end, row.fill, row.left, row.right, row.startWidth, row.endWidth,
                           row.outline, row.fuzz);
    if (line) lines.push({...line, mode: row.mode});
  }

  const allPaints = parsePaintList(sections["paint ballz"] ?? [], count + addedRows.length);
  if (allPaints.some(paint => paint.fill < 0 || paint.fill >= palette.length)) {
    throw new RangeError("Paint ball color exceeds the room palette.");
  }
  const paintBalls = allPaints
    .filter(paint => paint.outline === -1 && paint.diameterPercent >= 0 && paint.diameterPercent <= 100)
    .map(paint => ({
      ball: paint.ball, size: paint.diameterPercent, direction: paint.direction, project: paint.project,
      fill: paint.fill, fuzz: paint.fuzz, texture: resolveTexture(paint.texture, paint.fill),
    }));

  const spots = [];
  let spotAt = 0;
  for (const paint of allPaints) {
    if (paint.diameterPercent === 0) break;
    const drawn = paint.outline === -1 && Math.abs(paint.diameterPercent) <= 100;
    if (paint.diameterPercent < 0) {
      spots.push(drawn ? {
        ball: paint.ball, size: -paint.diameterPercent, direction: paint.direction, project: paint.project,
        fill: paint.fill, fuzz: paint.fuzz, texture: resolveTexture(paint.texture, paint.fill), at: spotAt,
      } : null);
      if (spots.length === 17) break;
    } else if (drawn) {
      spotAt++;
    }
  }

  const totalBallCount = count + addedRows.length;
  const polygons = [];
  for (const row of sections.polygons ?? []) {
    const fields = parseLnzNumbers(row);
    if ((fields.length !== 9 && fields.length !== 10) || !fields.every(Number.isInteger)) {
      throw new Error("Invalid [Polygons] row.");
    }
    const [a, b, c, d, fill, left, right, fuzz, tex] = fields;
    const rawOutline = fields.length === 10 ? fields[9] : -1;
    const outline = rawOutline === -2 ? (left === -1 && right === -1 ? -1 : 0) : rawOutline;
    if (Math.min(a, b, c, d) < 0) throw new Error("Negative [Polygons] vertex.");
    if (Math.max(a, b, c, d) >= totalBallCount) continue;
    if (fill < 0 || fill >= palette.length || left < -1 || left >= palette.length ||
        right < -1 || right >= palette.length || fuzz < -1 || fuzz > 8 ||
        tex < -1 || outline < -1 || outline > 1) {
      throw new Error("Unsupported [Polygons] material.");
    }
    const poly = {vertices: [a, b, c, d], fill};
    if (left >= 0 && left !== fill) poly.left = left;
    if (right >= 0 && right !== fill) poly.right = right;
    if (fuzz > 0) poly.fuzz = fuzz;
    if (outline !== -1) poly.outline = outline;
    const resolvedTex = resolveTexture(tex, fill);
    if (resolvedTex !== null) poly.texture = resolvedTex;
    polygons.push(poly);
  }

  const {eyes, lidColors} = parseEyesAndLidColors(sections, materials, palette);
  const facer = parseKeyBall(sections, count, 12);
  const eyelashes = parseBabyEyelashes(sections, palette.length);
  const fixedTextures = sections["no texture rotate"] ? parseFixedTextures(sections["no texture rotate"]) : null;
  const thinFat = (sections["thin/fat"] ?? []).map(row => parseLnzNumbers(row).map(Math.trunc));
  const head = parseBabyHead(sections, count);

  const getRawFrame = rawFrameReader ?? createRawFrameReader(dir, getGroupFrames);
  const modifiedPositionsCache = new Map();

  function getModifiedPositions(frameNumber) {
    if (!modifiedPositionsCache.has(frameNumber)) {
      const rawFrame = getRawFrame(frameNumber);
      modifiedPositionsCache.set(
        frameNumber,
        modifyRawPosePositions(rawFrame.positions, rawFrame.rotations, count, moves, projections),
      );
    }
    return modifiedPositionsCache.get(frameNumber);
  }
  onModifiedPositions?.(getModifiedPositions);

  function decodeLiveFrame(frameNumber) {
    const rawFrame = getRawFrame(frameNumber);
    const alignment = babyFrameAlignment(rawFrame.positions, count);
    const positions = getModifiedPositions(frameNumber);
    const records = new Array(count);
    for (let i = 0; i < count; i++) {
      const base = 3 * i;
      records[i] = [
        positions[base], positions[base + 1], positions[base + 2],
        rawFrame.rotations[base], rawFrame.rotations[base + 1], rawFrame.rotations[base + 2],
      ];
    }
    let diameters = null;
    if (rawFrame.sizeChanges?.length) {
      const next = restingDiameters.slice();
      let differs = false;
      for (const [ball, delta] of rawFrame.sizeChanges) {
        next[ball] = restingDiameters[ball] + delta;
      }
      for (let i = 0; i < count; i++) {
        if (next[i] !== restingDiameters[i]) {
          differs = true;
          break;
        }
      }
      if (differs) diameters = next;
    }
    return {
      frame: records,
      ...(diameters ? {diameters} : {}),
      alignment,
      flags: rawFrame.flags,
    };
  }

  const frames = createLazyFramesProxy(dir.frameCount, decodeLiveFrame);
  const layers = createLazyLayersProxy(dir.frameCount, getModifiedPositions);

  return {
    name,
    palette: [...palette],
    roll: 0,
    actorTilt: {base: AFTER_TILT_BASE, referenceBall: facer},
    scales,
    drawSmallBalls: parseDrawSmallBalls(sections),
    drawLinesBeforeBalls,
    balls,
    lines,
    paintBalls,
    textures: formTextures,
    polygons,
    eyes,
    baseBallCount: count,
    addedGroups,
    attached,
    tears: [...tears.keys()],
    head,
    outline: true,
    origin: [...origin],
    frameCount: dir.frameCount,
    groupCount: dir.groupCount,
    frames,
    layers,
    ...(lidColors ? {lidColors} : {}),
    ...(fixedTextures?.length ? {fixedTextures} : {}),
    ...(thinFat.length ? {thinFat} : {}),
    ...(eyelashes ? {eyelashes} : {}),
    ...(spots.length ? {spots} : {}),
    ...(groups !== undefined ? {groups} : {}),
    ...(ballPoints !== undefined ? {ballPoints} : {}),
  };
}

// Parse BABYMASTER's single 3-branch [Project Ball] variation block (tools/babyz/adoption_variants.py
// adoption_projections). Branches are ordered for draw(0) % 3: #1, #2, #3.
export function parseMasterAdoptionProjections(masterLnzInput, count) {
  const marked = decodeText(masterLnzInput).replace(/^[ \t]*#/gm, "@#");
  let sections;
  try {
    sections = parseLnzSections(marked);
  } catch {
    return null;
  }
  let markerCount = 0;
  for (const rows of Object.values(sections)) {
    for (const row of rows) if (row.startsWith("@#")) markerCount++;
  }
  const rows = sections["project ball"] ?? [];
  if (markerCount !== 4 || rows.length < 7 ||
      rows[rows.length - 7] !== "@#3" || rows[rows.length - 5] !== "@#2" ||
      rows[rows.length - 3] !== "@#1" || rows[rows.length - 1] !== "@##") {
    return null;
  }
  const branchRows = [rows[rows.length - 2], rows[rows.length - 4], rows[rows.length - 6]];
  let rules;
  try {
    rules = parseProjectBallSpecs({"project ball": branchRows}, count);
  } catch {
    return null;
  }
  if (new Set(rules.map(rule => rule.target)).size !== 1) return null;
  const prefix = rows.slice(0, -7);
  return {
    ball: rules[0].target,
    rows: branchRows.map(choice => [...prefix, choice]),
  };
}

function collectLayerPairs(baseMeta) {
  const seen = new Set();
  const pairs = [];
  const scripts = [
    ...Object.values(baseMeta?.layerScripts ?? {}).flat(),
    ...Object.values(baseMeta?.face?.scripts ?? {}),
  ];
  for (const script of scripts) {
    for (const token of String(script).split(/\s+/)) {
      const match = /^(\d+):(\d+)$/.exec(token);
      if (!match) continue;
      const key = `${match[1]}:${match[2]}`;
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push([Number(match[1]), Number(match[2])]);
      }
    }
  }
  return pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

// Hydrate the stock house's `appearances` table so seed-one projected positions, expression layers,
// multi-branch BABYMASTER [Project Ball] patches and saved-baby face geometry cover every frame in
// `directory` lazily from the raw BHD/BDT resources without pre-baked frame tables.
export function hydrateBabyAppearancesFromRaw({
  directory,
  getGroupFrames,
  rawFrameReader = null,
  getCuModifiedPositions = null,
  masterLnzText,
  cuLnzText = "",
  appearanceLnzText = "",
  appearances,
  layerPairs = null,
  sharedProjection = true,
}) {
  if (!appearances || typeof appearances !== "object") return appearances;
  const dir = resolveDirectory(directory);
  const readRawFrame = rawFrameReader ?? createRawFrameReader(dir, getGroupFrames);
  const count = dir.ballCount;

  let cuPositions = getCuModifiedPositions;
  if (!cuPositions) {
    const cuSections = {
      ...(masterLnzText ? parseLnzSections(masterLnzText) : {}),
      ...(cuLnzText ? parseLnzSections(cuLnzText) : {}),
    };
    const cuMoves = parseMoveSpecs(cuSections, count);
    const cuProjections = parseProjectBallSpecs(cuSections, count + (cuSections["add ball"]?.length ?? 0));
    const cuCache = new Map();
    cuPositions = frameNumber => {
      if (!cuCache.has(frameNumber)) {
        const rawFrame = readRawFrame(frameNumber);
        cuCache.set(frameNumber, modifyRawPosePositions(rawFrame.positions, rawFrame.rotations, count, cuMoves, cuProjections));
      }
      return cuCache.get(frameNumber);
    };
  }

  const seed1Sections = {
    ...(masterLnzText ? parseLnzSections(masterLnzText, {variationSeed: 1}) : {}),
    ...(appearanceLnzText ? parseLnzSections(appearanceLnzText, {variationSeed: 1}) : {}),
  };
  const seed1Moves = parseMoveSpecs(seed1Sections, count);
  const seed1Total = count + (seed1Sections["add ball"]?.length ?? 0);
  const seed1Projections = parseProjectBallSpecs(seed1Sections, seed1Total);
  const seed1Cache = new Map();
  const getSeed1Positions = frameNumber => {
    if (!seed1Cache.has(frameNumber)) {
      const rawFrame = readRawFrame(frameNumber);
      seed1Cache.set(frameNumber, modifyRawPosePositions(rawFrame.positions, rawFrame.rotations, count, seed1Moves, seed1Projections));
    }
    return seed1Cache.get(frameNumber);
  };

  const positions = createLazyFrameLookup(dir.frameCount, frameNumber => {
    const cuPos = cuPositions(frameNumber);
    const s1Pos = getSeed1Positions(frameNumber);
    let changed;
    for (let ball = 0; ball < count; ball++) {
      const base = 3 * ball;
      if (s1Pos[base] !== cuPos[base] || s1Pos[base + 1] !== cuPos[base + 1] || s1Pos[base + 2] !== cuPos[base + 2]) {
        changed ??= {};
        changed[ball] = [s1Pos[base], s1Pos[base + 1], s1Pos[base + 2]];
      }
    }
    return changed;
  });

  const layers = createLazyLayersProxy(dir.frameCount, getSeed1Positions);

  let branchProjections = null;
  let projection;
  const canShareProjection = sharedProjection && appearances.projection !== null;
  const parsedProjection = canShareProjection && masterLnzText
    ? parseMasterAdoptionProjections(masterLnzText, count)
    : null;
  if (parsedProjection && (appearances.projection || !Object.hasOwn(appearances, "projection"))) {
    const {ball, rows} = parsedProjection;
    const seed1ProjectRows = seed1Sections["project ball"] ?? [];
    const sameRows = (a, b) => a.length === b.length && a.every((row, i) => row === b[i]);
    const branchRulesList = rows.map(selected => parseProjectBallSpecs({"project ball": selected}, seed1Total));
    branchProjections = branchRulesList;
    const choices = rows.map((selected, branchIndex) => {
      if (sameRows(selected, seed1ProjectRows)) return null;
      const branchRules = branchRulesList[branchIndex];
      const branchCache = new Map();
      const getBranchPositions = frameNumber => {
        if (!branchCache.has(frameNumber)) {
          const rawFrame = readRawFrame(frameNumber);
          branchCache.set(frameNumber, modifyRawPosePositions(rawFrame.positions, rawFrame.rotations, count, seed1Moves, branchRules));
        }
        return branchCache.get(frameNumber);
      };
      return {
        positions: createLazyFrameLookup(dir.frameCount, frameNumber => {
          const s1 = getSeed1Positions(frameNumber);
          const br = getBranchPositions(frameNumber);
          const base = 3 * ball;
          return br[base] !== s1[base] || br[base + 1] !== s1[base + 1] || br[base + 2] !== s1[base + 2]
            ? [br[base], br[base + 1], br[base + 2]]
            : undefined;
        }),
        layers: createLazyLayersProxy(dir.frameCount, getBranchPositions),
      };
    });

    let geometry = appearances.projection?.geometry ? {...appearances.projection.geometry} : null;
    if (!geometry) {
      const targets = seed1Moves.map(move => move.target);
      const anchor = branchRulesList[0]?.at(-1)?.anchor;
      if (targets.length >= 1 && targets.length <= 5 && targets.includes(ball) &&
          new Set(targets).size === targets.length &&
          seed1Moves.every(move => move.target === move.reference) &&
          anchor !== undefined && !targets.includes(anchor) &&
          branchRulesList.every(branch => branch.at(-1)?.anchor === anchor &&
            branch.slice(0, -1).every(rule => rule.target >= count))) {
        geometry = {
          indices: [anchor, ...targets],
          moves: seed1Moves.map(move => [move.target, ...move.offset]),
          percentages: branchRulesList.map(branch => branch.at(-1).percent),
          pairs: layerPairs ?? [],
        };
      }
    } else if (!Array.isArray(geometry.pairs) && layerPairs) {
      geometry.pairs = layerPairs;
    }
    if (geometry && Array.isArray(geometry.indices)) {
      const indices = geometry.indices;
      geometry.frames = createLazyFrameLookup(dir.frameCount, frameNumber => {
        const rawFrame = readRawFrame(frameNumber);
        return packFrameRecords(indices.map(i => [
          rawFrame.positions[3 * i], rawFrame.positions[3 * i + 1], rawFrame.positions[3 * i + 2],
          rawFrame.rotations[3 * i], rawFrame.rotations[3 * i + 1], rawFrame.rotations[3 * i + 2],
        ]));
      });
    }
    projection = {
      ball,
      choices,
      ...(geometry ? {geometry} : {}),
    };
  } else if (appearances.projection) {
    projection = appearances.projection;
  }

  const hydrated = {...appearances, positions, layers};
  if (projection !== undefined) hydrated.projection = projection;
  else delete hydrated.projection;
  Object.defineProperty(hydrated, RAW_POSE_SOURCE, {
    value: {
      directory: dir,
      readRawFrame,
      cuPositions,
      defaultMoves: seed1Moves,
      defaultProjections: seed1Projections,
      branchProjections,
    },
  });
  return hydrated;
}

function decodeProgramPalette(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new Error("Unsupported Babyz palette resource.");
  }
  const bmpOffset = bytes.length >= 54 && bytes[0] === 0x42 && bytes[1] === 0x4d ? 14 : 0;
  if (bytes.length >= bmpOffset + 40 + 1024) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(bmpOffset, true) === 40 && view.getUint16(bmpOffset + 14, true) === 8) {
      const palOffset = bmpOffset + 40;
      return Array.from({length: 256}, (_, index) => {
        const at = palOffset + index * 4;
        const b = bytes[at], g = bytes[at + 1], r = bytes[at + 2];
        return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
      });
    }
  }
  if (![768, 1024, 1028, 1032, 1048].includes(bytes.length)) {
    throw new Error("Unsupported Babyz palette resource.");
  }
  const stride = bytes.length >= 1024 ? 4 : 3;
  const offset = bytes.length > 1024 ? bytes.length - 1024 : 0;
  return Array.from({length: 256}, (_, index) => {
    const at = offset + index * stride;
    const r = bytes[at], g = bytes[at + 1], b = bytes[at + 2];
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  });
}

async function resolveBundlePalette(bundle) {
  const {manifest} = bundle;
  const candidates = [
    "program/bitmaps/PALETTE",
    manifest.ui?.palette ?? "program/palette",
    manifest.rooms?.find(room => room.backdrop)?.backdrop,
  ].filter(key => typeof key === "string" && Object.hasOwn(manifest.files, key));
  for (const key of candidates) {
    try {
      const decoded = decodeProgramPalette(await bundle.file(key));
      if (decoded?.length === 256) return decoded;
    } catch {}
  }
  throw new Error("Babyz live form hydration requires a 256-color room palette.");
}

// Hydrate the hosted stock house's live baby form at runtime from an opened `/api/babyz/bundle/`
// instance (`openBabyzBundle`), combining `BABY.bhd`, on-demand `BABY0..N.bdt` clips from `animations/BABY`,
// `BABYMASTER.lnz`, `CU.lnz`, stock appearance textures and lightweight `#baby-live` house metadata.
export async function hydrateBabyLiveFormFromBundle(bundle, baseMeta = null, {customTextures = null} = {}) {
  if (!bundle?.manifest || (typeof bundle.animationReader !== "function" && typeof bundle.animationModel !== "function")) {
    throw new TypeError("hydrateBabyLiveFormFromBundle requires an opened Babyz bundle.");
  }
  const {manifest} = bundle;
  const masterKey = manifest.ui?.babyMaster ?? "library/BabyzRez/lnz/BABYMASTER.lnz";
  if (!Object.hasOwn(manifest.files, masterKey)) {
    throw new Error(`The Babyz bundle has no ${masterKey}.`);
  }
  const appearancesMap = manifest.appearances ?? {};
  const cuKey = appearancesMap.CU ??
    (Object.hasOwn(manifest.files, "library/BabyzRez/lnz/CU.lnz") ? "library/BabyzRez/lnz/CU.lnz" : null);
  const formCodes = Object.keys(baseMeta?.appearances?.forms ?? {});
  const sampleCode = formCodes.find(code => appearancesMap[code] && Object.hasOwn(manifest.files, appearancesMap[code]))
    ?? Object.keys(appearancesMap).find(code => code !== "CU" && code !== "CR" && code !== "SH" &&
      Object.hasOwn(manifest.files, appearancesMap[code]))
    ?? null;
  const sampleKey = sampleCode ? appearancesMap[sampleCode] : null;

  const [babyAnim, masterLnzText, cuLnzText, sampleAppearanceLnzText, palette] = await Promise.all([
    typeof bundle.animationReader === "function" ? bundle.animationReader("BABY") : bundle.animationModel("BABY"),
    bundle.text(masterKey),
    cuKey ? bundle.text(cuKey) : Promise.resolve(""),
    sampleKey ? bundle.text(sampleKey) : Promise.resolve(""),
    Array.isArray(baseMeta?.palette) && baseMeta.palette.length
      ? Promise.resolve(baseMeta.palette)
      : resolveBundlePalette(bundle),
  ]);

  const dir = readBallzDirectory(babyAnim.header);
  const cuSections = {
    ...parseLnzSections(masterLnzText),
    ...(cuLnzText ? parseLnzSections(cuLnzText) : {}),
  };
  const textureRows = parseTextureList(cuSections["texture list"] ?? []);
  const bitmapByStem = new Map();
  for (const fileKey of Object.keys(manifest.files)) {
    if (!fileKey.startsWith("library/BabyzRez/bitmaps/") && !fileKey.startsWith("library/BabyzRez/rt-bitmaps/")) {
      continue;
    }
    const stem = fileKey.replace(/^.*\//, "").replace(/\.[^.]*$/, "").toUpperCase();
    if (!bitmapByStem.has(stem)) bitmapByStem.set(stem, fileKey);
  }
  const textures = new Map();
  const neededStems = [...new Set(textureRows.map(row => row.name))].filter(stem => bitmapByStem.has(stem));
  await Promise.all(neededStems.map(async stem => {
    textures.set(stem, await bundle.file(bitmapByStem.get(stem)));
  }));

  const getGroupFrames = typeof babyAnim.clip === "function"
    ? groupIndex => babyAnim.clip(groupIndex)
    : groupIndex => babyAnim.clips[groupIndex];
  const rawFrameReader = createRawFrameReader(dir, getGroupFrames);
  let getCuModifiedPositions = null;
  const rawForm = buildBabyLiveFormFromRaw({
    directory: dir,
    getGroupFrames,
    rawFrameReader,
    onModifiedPositions: getter => { getCuModifiedPositions = getter; },
    masterLnzText,
    appearanceLnzText: cuLnzText,
    palette,
    textures,
    name: baseMeta?.name ?? "CU",
    origin: baseMeta?.origin ?? [0, 0],
    groups: baseMeta?.groups,
    ballPoints: baseMeta?.ballPoints,
  });

  if (baseMeta && !Object.hasOwn(baseMeta, "lidColors")) {
    delete rawForm.lidColors;
  }
  if (baseMeta?.clothing !== undefined) rawForm.clothing = baseMeta.clothing;
  if (baseMeta?.layerScripts !== undefined) rawForm.layerScripts = baseMeta.layerScripts;
  if (baseMeta?.face !== undefined) rawForm.face = baseMeta.face;
  if (customTextures instanceof Map) rawForm.customTextures = customTextures;
  if (baseMeta?.appearances) {
    rawForm.appearances = hydrateBabyAppearancesFromRaw({
      directory: dir,
      getGroupFrames,
      rawFrameReader,
      getCuModifiedPositions,
      masterLnzText,
      cuLnzText,
      appearanceLnzText: sampleAppearanceLnzText,
      appearances: baseMeta.appearances,
      layerPairs: baseMeta.appearances.projection?.geometry?.pairs ?? collectLayerPairs(baseMeta),
    });
  }
  return rawForm;
}

// Build a live 3D toy, doll, bunny or clothes ballz model directly from a raw v14 BHD directory,
// a BDT group resource, and an LNZ appearance text (`DOLL`, `BUNNY`, `MILK`, `RATTLE`, `SPOON`,
// `DROPPER`, `FOODBLOB`, `CLOTHES`).
export function buildToyLiveModelFromRaw({
  directory,
  bdtBytes,
  groupIndex = 0,
  frameIndex = 0,
  lnzText,
  palette,
  textures = null,
  outlined = false,
  roll = 0,
  activeGroups = [0],
  variationSeed = null,
  name = "Toy",
}) {
  const dir = resolveDirectory(directory);
  if (!dir || typeof dir !== "object" || !Array.isArray(dir.groups)) {
    throw new TypeError("buildToyLiveModelFromRaw requires a Ballz directory or BHD bytes.");
  }
  if (!Array.isArray(palette)) {
    throw new TypeError("buildToyLiveModelFromRaw requires a palette array.");
  }
  const groupFrames = resolveDecodedGroup(bdtBytes, dir, groupIndex);
  const range = dir.groups[groupIndex];
  const localIndex = frameIndex >= range.first && frameIndex < range.first + range.count && groupIndex > 0
    ? frameIndex - range.first : frameIndex;
  const rawFrame = groupFrames[localIndex];
  if (!rawFrame) {
    throw new RangeError(`Group ${groupIndex} has no frame ${frameIndex}.`);
  }

  const sections = parseLnzSections(lnzText, {variationSeed});
  const materials = (sections["ballz info"] ?? []).map(row => parseLnzNumbers(row).map(Math.trunc));
  const count = materials.length;
  if (count !== dir.ballCount) {
    throw new RangeError(`Toy LNZ [Ballz Info] count (${count}) differs from BHD ballCount (${dir.ballCount}).`);
  }
  const declaredCounts = sections["num ballz"] ?? [];
  if (declaredCounts.length && (declaredCounts.length !== 1 || parseLnzNumbers(declaredCounts[0])[0] !== count)) {
    throw new RangeError("Toy [Num Ballz] differs from [Ballz Info] count.");
  }
  for (const row of materials) {
    if (row.length !== 8 || row[0] < 0 || row[0] >= palette.length || row[1] < -1 || row[1] >= palette.length) {
      throw new RangeError("Invalid toy [Ballz Info] material row.");
    }
  }

  const activeSet = new Set(activeGroups);
  const addedRows = sections["add ball"] ?? [];
  const addedSpecs = addedRows.map((row, slot) => {
    const fields = parseLnzNumbers(row);
    if (fields.length === 13) fields.push(-1);
    if ((fields.length !== 14 && fields.length !== 15) || !fields.every(Number.isInteger)) {
      throw new Error("Invalid toy [Add Ball] row.");
    }
    const [parent, x, y, z, fill, edge] = fields;
    if (parent < 0 || parent >= count + slot || (fields.length === 15 && fields[14] !== -1)) {
      throw new RangeError("Toy added ball requires an earlier parent and no size reference.");
    }
    if (fill < 0 || fill >= palette.length || edge < -1 || edge >= palette.length) {
      throw new RangeError("Toy added ball color exceeds palette.");
    }
    const group = fields[12];
    return {
      parent, offset: [x, y, z], baseSize: fields[10], group, active: activeSet.has(group),
      fill, outlineColor: edge, fuzz: fields[7], outline: fields[9], texture: fields[13],
    };
  });

  const totalCount = count + addedSpecs.length;
  const omitted = new Set((sections.omissions ?? []).map(row => {
    const values = parseLnzNumbers(row);
    if (values.length !== 1 || !Number.isInteger(values[0]) || values[0] < 0 || values[0] >= totalCount) {
      throw new RangeError("Toy omission refers to a missing ball.");
    }
    return values[0];
  }));

  const {formTextures, resolve: resolveTexture} = createTextureResolver(sections, textures, palette);
  const scales = parseDefaultScales(sections, {required: false});
  const drawSmallBalls = parseDrawSmallBalls(sections);
  const moves = parseMoveSpecs(sections, count);
  const projections = parseProjectBallSpecs(sections, totalCount);

  const modifiedPositions = modifyRawPosePositions(rawFrame.positions, rawFrame.rotations, count, moves, projections);
  const sizeDeltas = new Int32Array(count);
  for (const [ball, delta] of rawFrame.sizeChanges ?? []) {
    sizeDeltas[ball] = delta;
  }

  const balls = [];
  const frame = [];
  for (let i = 0; i < count; i++) {
    const [fill, edge, , fuzz, outline, delta, , tex] = materials[i];
    balls.push(modelBall(dir.sizes[i] + delta + sizeDeltas[i], !omitted.has(i), fill, outline, edge, fuzz,
                         resolveTexture(tex, fill)));
    const base = 3 * i;
    frame.push([
      modifiedPositions[base], modifiedPositions[base + 1], modifiedPositions[base + 2],
      rawFrame.rotations[base], rawFrame.rotations[base + 1], rawFrame.rotations[base + 2],
    ]);
  }

  const attached = [];
  for (let slot = 0; slot < addedSpecs.length; slot++) {
    const spec = addedSpecs[slot];
    const index = count + slot;
    balls.push(modelBall(spec.baseSize, spec.active && !omitted.has(index), spec.fill, spec.outline,
                         spec.outlineColor, spec.fuzz, resolveTexture(spec.texture, spec.fill)));
    if (!spec.active) {
      frame.push(null);
      attached.push(null);
      continue;
    }
    const parentRecord = frame[spec.parent];
    if (!parentRecord) {
      throw new Error("Active toy added ball has an inactive parent.");
    }
    const turned = rotateRawOffset(spec.offset, parentRecord.slice(3));
    frame.push([
      short(parentRecord[0] + turned[0]),
      short(parentRecord[1] + turned[1]),
      short(parentRecord[2] + turned[2]),
      parentRecord[3], parentRecord[4], parentRecord[5],
    ]);
    attached.push([spec.parent, ...spec.offset]);
  }

  const lines = [];
  for (const row of sections.linez ?? []) {
    const fields = parseLnzNumbers(row);
    // BUNNY.LNZ uses 8-field line rows where Linez::ParseALineSpec (VA 0x4c169e) infers outline -1 or 0.
    if (fields.length === 8) fields.push(fields[4] === -1 && fields[5] === -1 ? -1 : 0);
    if ((fields.length !== 9 && fields.length !== 10) || !fields.every(Number.isInteger)) {
      throw new Error("Invalid toy [Linez] row.");
    }
    const [start, end, fuzz, fill, left, right, startWidth, endWidth, outline] = fields;
    const mode = fields.length === 10 ? fields[9] : -1;
    if (start < 0 || start >= totalCount || end < 0 || end >= totalCount) {
      throw new RangeError("Toy line refers to a missing ball.");
    }
    if ((fill < -2 || fill >= palette.length) || left < -1 || left >= palette.length ||
        right < -1 || right >= palette.length) {
      throw new RangeError("Toy line color exceeds palette.");
    }
    const line = modelLine(start, end, fill, left, right, startWidth, endWidth, outline, fuzz);
    if (line) lines.push(fields.length === 10 ? {...line, mode} : line);
  }

  // Linez::SetDefaults draws lines before balls when a toy LNZ omits [Draw Linez Before Ballz] (VA 0x4b9052).
  const drawLinesBeforeBalls = parseDrawLinesBeforeBalls(sections, lines.length > 0, {defaultBefore: true});

  const allPaints = parsePaintList(sections["paint ballz"] ?? [], totalCount);
  const paintBalls = [];
  for (const paint of allPaints) {
    if (paint.fill < 0 || paint.fill >= palette.length) {
      throw new RangeError("Toy paint ball color exceeds palette.");
    }
    if (paint.outline !== -1 || paint.diameterPercent > 100) {
      throw new Error("Toy paint ball requires outline -1 and size up to 100 percent.");
    }
    if (paint.diameterPercent < 0) continue;
    paintBalls.push({
      ball: paint.ball, size: paint.diameterPercent, direction: paint.direction, project: paint.project,
      fill: paint.fill, fuzz: paint.fuzz, texture: resolveTexture(paint.texture, paint.fill),
    });
  }

  const polygons = [];
  for (const row of sections.polygons ?? []) {
    const fields = parseLnzNumbers(row);
    if ((fields.length !== 9 && fields.length !== 10) || !fields.every(Number.isInteger)) {
      throw new Error("Invalid toy [Polygons] row.");
    }
    const [a, b, c, d, fill, left, right, fuzz, tex] = fields;
    const rawOutline = fields.length === 10 ? fields[9] : -1;
    const outline = rawOutline === -2 ? (left === -1 && right === -1 ? -1 : 0) : rawOutline;
    if (Math.min(a, b, c, d) >= 0 && Math.max(a, b, c, d) < totalCount && fill >= 0 && fill < palette.length &&
        left >= -1 && left < palette.length && right >= -1 && right < palette.length &&
        fuzz >= -1 && fuzz <= 8 && tex >= -1 && outline >= -1 && outline <= 1) {
      const poly = {vertices: [a, b, c, d], fill};
      if (left >= 0 && left !== fill) poly.left = left;
      if (right >= 0 && right !== fill) poly.right = right;
      if (fuzz > 0) poly.fuzz = fuzz;
      if (outline !== -1) poly.outline = outline;
      const resolvedTex = resolveTexture(tex, fill);
      if (resolvedTex !== null) poly.texture = resolvedTex;
      polygons.push(poly);
    }
  }

  const {eyes, lidColors} = parseEyesAndLidColors(sections, materials, palette);
  const facer = parseKeyBall(sections, count, 12);

  return {
    name,
    palette: [...palette],
    roll,
    actorTilt: {base: AFTER_TILT_BASE, referenceBall: facer},
    scales,
    drawSmallBalls,
    drawLinesBeforeBalls,
    baseBallCount: count,
    attached,
    frame,
    balls,
    lines,
    paintBalls,
    textures: formTextures,
    ...(polygons.length ? {polygons} : {}),
    ...(eyes.length ? {eyes} : {}),
    ...(lidColors ? {lidColors} : {}),
    outline: Boolean(outlined),
  };
}
