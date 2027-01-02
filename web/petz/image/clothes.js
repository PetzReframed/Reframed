import { readItemModule, identityStrings } from "../custom-breed-file.js";
import { inspectReframedItem, isReframedItemBytes } from "../reframed-item-format.js";
import { clothesClosetCategory, clothingRows, CLOTHES_CLOSET_CATEGORIES } from "../browser-clothes-closet-filter.js";
import { NATIVE_CLOTHING_CATEGORIES } from "../native-clothing-categories.js";
import { NATIVE_HEAD_FLAGS } from "../native-base-ball-sizes.js";
import { NATIVE_BASE_BODY_AREAS } from "../native-lnz-ball-groups.js";
import { nativeDefinitionColor } from "../color-state.js";
import { nativeLnzAddedClothingScale } from "../native-lnz-clothing-added-geometry.js";
import { normalizedDirection } from "../paintball-direction.js";
import { createNativeBitmapPaletteTables } from "../native-texture-codec.js";
import { indexedBitmap, looseColorTableIndex, textureRemaps } from "../editor/preview-model.js";
import { NativeRandom } from "../../shared/native-random.js";
import { sanitizeAuthoredTexturePath } from "./texture-notices.js";

export const CLOTHING_CATEGORIES = CLOTHES_CLOSET_CATEGORIES;
export const CLOTHING_CATEGORY_LABELS = Object.freeze({
  hats: "Hats",
  glasses: "Glasses",
  face: "Face",
  shirts: "Shirts",
  pants: "Pants",
  socks: "Socks & shoes",
  accessories: "Accessories",
  other: "Other",
});

const LATIN1 = new TextDecoder("windows-1252");
const MAX_CLOTHING_BYTES = 8 * 1024 * 1024;
const MAX_BALLS = 512;
const MAX_LINES = 512;

function clampInt32(value) {
  const n = Math.trunc(Number(value) || 0);
  return Math.max(-0x80000000, Math.min(0x7fffffff, n));
}

function roundHalfAway(value) {
  if (!Number.isFinite(value)) return 0;
  const i = Math.trunc(value) | 0;
  if (value > 0) return value - i < 0.5 ? i : (i + 1) | 0;
  if (value < 0) return i - value < 0.5 ? i : (i - 1) | 0;
  return 0;
}

function nativeAgeWeight(age) {
  const clamped = Math.max(0, Math.min(100, Math.trunc(age ?? 100)));
  return clamped < 15 ? 100 : clamped >= 100 ? 0 : Math.trunc(((100 - clamped) * 100) / 85);
}

function nativeAgeValue(adult, juvenile, weight) {
  return (adult + Math.trunc(Math.imul(juvenile - adult, weight) / 100)) | 0;
}

function scaledBhdSize(size, percent) {
  return Math.trunc(Math.imul(size, percent) / 100) | 0;
}

function parseInts(line) {
  const prefix = /^[\s,\d.+-]+/.exec(line ?? "");
  if (!prefix) return [];
  return Array.from(prefix[0].matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), m => Number(m[0]));
}

function stripComment(line) {
  let cut = line.length;
  const semi = line.indexOf(";");
  if (semi >= 0 && semi < cut) cut = semi;
  const slash = line.indexOf("//");
  if (slash >= 0 && slash < cut) cut = slash;
  return line.slice(0, cut).trim();
}

function slotIndexOf(name) {
  const index = NATIVE_CLOTHING_CATEGORIES.indexOf(name);
  return index < 0 ? 18 : index + 1;
}

// Native LnZ section splitter (433450): stops each section on the first blank line,
// skips full-line comments, and evaluates #2.A / #1 / ## species branches.
function parseNativeClzSections(bytes, species) {
  const text = typeof bytes === "string" ? bytes : LATIN1.decode(bytes);
  const rawLines = text.split(/\r?\n/);
  const sections = new Map();
  const rng = new NativeRandom(1);
  const randoms = [];
  const nextRand = index => {
    while (index >= randoms.length) randoms.push((rng.next() >> 2) | 0);
    return randoms[index];
  };
  let randCursor = 0;
  let current = null;
  let duplicate = false;
  let branch = 0;
  let selected = 0;

  for (const raw of rawLines) {
    const trimmedStart = raw.trimStart();
    if (trimmedStart.startsWith(";") || trimmedStart.startsWith("//")) continue;
    if (trimmedStart === "" || trimmedStart.startsWith("[")) {
      current = null;
      duplicate = false;
      branch = 0;
      selected = 0;
      if (trimmedStart === "") continue;
      const close = trimmedStart.indexOf("]");
      if (close < 0) continue;
      const key = trimmedStart.slice(1, close).trim().toLowerCase();
      if (sections.has(key)) {
        duplicate = true;
      } else {
        current = [];
        sections.set(key, current);
      }
      continue;
    }
    if (!current || duplicate) continue;
    if (trimmedStart.startsWith("#")) {
      const rest = trimmedStart.slice(1).trimStart();
      if (rest.startsWith("#")) {
        branch = 0;
        selected = 0;
        continue;
      }
      const m = /^(\d+)(?:\.([A-Za-z]|\d+))?/.exec(rest);
      if (!m) continue;
      const count = Number.parseInt(m[1], 10);
      if (branch <= 0 && count > 0) {
        let value = 0;
        if (m[2] !== undefined) {
          if (/^\d+$/.test(m[2])) value = nextRand(Number.parseInt(m[2], 10));
          else if (m[2].toLowerCase() === "a") value = species === "dog" ? 1 : 0;
        } else if (count === 2) {
          value = species === "dog" ? 1 : 0;
        } else {
          value = nextRand(randCursor++);
        }
        selected = (value % count) + 1;
      }
      branch = count;
      continue;
    }
    if (branch > 0 && branch !== selected) continue;
    const cleaned = stripComment(trimmedStart);
    if (cleaned) current.push(cleaned);
  }
  return sections;
}

function isEndToken(line) {
  return /^end$/i.test(line);
}

function isTextureEnd(line) {
  return /^end/i.test(line);
}

function parseTextureRow(line) {
  const parts = line.trim().split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return null;
  const info = sanitizeAuthoredTexturePath(parts[0]);
  if (!info.stem) return null;
  const mode = parts[1] !== undefined ? clampInt32(Number.parseInt(parts[1], 10)) : 0;
  const width = parts[2] !== undefined ? Math.max(1, Math.min(1024, Math.trunc(Number(parts[2]) || 256))) : 256;
  const height = parts[3] !== undefined ? Math.max(1, Math.min(1024, Math.trunc(Number(parts[3]) || 256))) : 256;
  return {
    name: info.stem,
    rawPath: parts[0],
    fileName: info.fileName,
    hintPath: info.hintPath,
    mode,
    width,
    height,
  };
}

function parseLineEntry(line) {
  const nums = parseInts(line);
  if (nums.length < 2) return null;
  const defaults = [0, 0, 0, -1, 244, 244, 100, 100];
  const row = nums.map(clampInt32);
  while (row.length < 8) row.push(defaults[row.length]);
  return {
    start: row[0],
    end: row[1],
    fuzz: row[2],
    fill: row[3],
    leftColor: row[4],
    rightColor: row[5],
    startWidth: row[6],
    endWidth: row[7],
    extra: row.slice(8),
  };
}

function parsePaintEntry(line) {
  const nums = parseInts(line);
  if (nums.length < 7) return null;
  const ball = clampInt32(nums[0]);
  const sizePercent = Math.max(1, clampInt32(nums[1]));
  const dx = Number(nums[2]) || 0;
  const dy = Number(nums[3]) || 0;
  const dz = Number(nums[4]) || 0;
  const dirLen = Math.hypot(dx, dy, dz);
  const project = nums.length > 11 ? clampInt32(nums[11]) !== 0 : true;
  if (!Number.isFinite(dirLen) || (dirLen === 0 && project)) return null;
  const color = nativeDefinitionColor(clampInt32(nums[5]));
  const outlineColor = nativeDefinitionColor(clampInt32(nums[6]));
  const fuzz = nums.length > 7 ? clampInt32(nums[7]) : 0;
  const outline = nums.length > 8 ? clampInt32(nums[8]) : -1;
  const colorGroup = nums.length > 9 ? clampInt32(nums[9]) : -1;
  const texture = nums.length > 10 ? clampInt32(nums[10]) : -1;
  return {
    ball,
    sizePercent,
    direction: dirLen ? normalizedDirection(dx, dy, dz) : [0, 0, 0],
    colorIndex: color,
    outlineColorIndex: outlineColor,
    outline,
    fuzz,
    colorGroup,
    texture,
    project,
  };
}

export function parseClzClothing(bytes, species) {
  const sections = parseNativeClzSections(bytes, species);
  const flat = [];
  const added = [];

  const flatLines = sections.get("flat clothing");
  if (flatLines?.length) {
    let i = 0;
    while (i < flatLines.length) {
      const slotName = flatLines[i++];
      if (!slotName || isEndToken(slotName)) break;
      const category = slotIndexOf(slotName);
      const textures = [];
      while (i < flatLines.length && !isTextureEnd(flatLines[i])) {
        const tex = parseTextureRow(flatLines[i++]);
        if (tex) textures.push(tex);
      }
      if (i < flatLines.length && isTextureEnd(flatLines[i])) i++;

      const parts = [];
      const partByBall = new Map();
      while (i < flatLines.length && !isEndToken(flatLines[i])) {
        const nums = parseInts(flatLines[i++]);
        if (nums.length < 2) continue;
        const row = nums.map(clampInt32);
        const part = {
          ball: row[0],
          color: nativeDefinitionColor(row[1] ?? 0),
          outlineColor: nativeDefinitionColor(row[2] ?? -1),
          fuzz: row[3] ?? 0,
          outline: row[4] ?? -1,
          sizeDiff: row[5] ?? 0,
          group: row[6] ?? 0,
          texture: row[7] ?? -1,
          paintballs: [],
        };
        if (!partByBall.has(part.ball)) partByBall.set(part.ball, part);
        parts.push(part);
      }
      if (i < flatLines.length && isEndToken(flatLines[i])) i++;

      while (i < flatLines.length && !isEndToken(flatLines[i])) {
        const paint = parsePaintEntry(flatLines[i++]);
        if (!paint) continue;
        const owner = partByBall.get(paint.ball);
        if (owner) owner.paintballs.push(paint);
      }
      if (i < flatLines.length && isEndToken(flatLines[i])) i++;

      const lines = [];
      while (i < flatLines.length && !isEndToken(flatLines[i])) {
        const entry = parseLineEntry(flatLines[i++]);
        if (entry) lines.push(entry);
      }
      if (i < flatLines.length && isEndToken(flatLines[i])) i++;

      flat.push({ category, slotName, textures, parts, lines });
    }
  }

  const addLines = sections.get("add clothing");
  if (addLines?.length) {
    let i = 0;
    while (i < addLines.length) {
      const slotName = addLines[i++];
      if (!slotName || isEndToken(slotName)) break;
      const category = slotIndexOf(slotName);
      const textures = [];
      while (i < addLines.length && !isTextureEnd(addLines[i])) {
        const tex = parseTextureRow(addLines[i++]);
        if (tex) textures.push(tex);
      }
      if (i < addLines.length && isTextureEnd(addLines[i])) i++;
      if (i >= addLines.length) break;

      const dims = parseInts(addLines[i++]).map(clampInt32);
      const petScale = dims[0] ?? 256;
      const ballScale = dims[1] ?? 256;
      const baseBallSize = dims[2] ?? 0;
      const numPetBalls = dims.length > 3 ? dims[3] : -1;
      const numPetLines = dims.length > 4 ? dims[4] : -1;

      const balls = [];
      while (i < addLines.length && !isEndToken(addLines[i])) {
        const nums = parseInts(addLines[i++]).map(clampInt32);
        if (nums.length < 4) continue;
        balls.push({
          parent: nums[0],
          x: nums[1] ?? 0,
          y: nums[2] ?? 0,
          z: nums[3] ?? 0,
          color: nativeDefinitionColor(nums[4] ?? 248),
          outlineColor: nativeDefinitionColor(nums[5] ?? -1),
          fuzz: nums[6] ?? 0,
          group: nums[7] ?? -1,
          outline: nums[8] ?? -1,
          size: nums[9] ?? 0,
          texture: nums[10] ?? -1,
        });
      }
      if (i < addLines.length && isEndToken(addLines[i])) i++;

      const lines = [];
      while (i < addLines.length && !isEndToken(addLines[i])) {
        const entry = parseLineEntry(addLines[i++]);
        if (entry) lines.push(entry);
      }
      if (i < addLines.length && isEndToken(addLines[i])) i++;

      const remaps = [];
      while (i < addLines.length && !isEndToken(addLines[i])) {
        const nums = parseInts(addLines[i++]).map(clampInt32);
        if (nums.length >= 2) remaps.push({ ball: nums[0], petBall: nums[1] });
      }
      if (i < addLines.length && isEndToken(addLines[i])) i++;

      added.push({
        category,
        slotName,
        textures,
        petScale,
        ballScale,
        baseBallSize,
        numPetBalls: numPetBalls >= 0 ? numPetBalls : balls.length,
        numPetLines: numPetLines >= 0 ? numPetLines : lines.length,
        balls,
        lines,
        remaps,
      });
    }
  }

  return { flat, added };
}

export function parseAdjustClothing(sections) {
  const slots = Array.from({ length: 18 }, () => ({ active: false, x: 0, y: 0, z: 0, scale: 1 }));
  const rows = sections?.get?.("adjust clothing");
  if (!rows?.length) return slots;
  let lastName = null;
  for (const raw of rows) {
    const line = stripComment(raw);
    if (!line) continue;
    const match = /^([A-Za-z0-9_]+)\s*[,]?\s*(.*)$/.exec(line);
    let rest = line;
    if (match && NATIVE_CLOTHING_CATEGORIES.includes(match[1])) {
      lastName = match[1];
      rest = match[2];
    }
    if (!lastName) continue;
    const idx = slotIndexOf(lastName);
    if (idx < 1 || idx >= 18) continue;
    const nums = parseInts(rest);
    if (nums.length < 3) continue;
    slots[idx] = {
      active: true,
      x: clampInt32(nums[0]),
      y: clampInt32(nums[1]),
      z: clampInt32(nums[2]),
      scale: Number.isFinite(nums[3]) ? nums[3] : 1,
    };
  }
  return slots;
}

export function blendAdjustClothing(adultAdj, juvenileAdj, age) {
  const weight = nativeAgeWeight(age);
  return adultAdj.map((adult, index) => {
    const juv = juvenileAdj?.[index];
    if (!adult.active && !juv?.active) return { active: false, x: 0, y: 0, z: 0, scale: 1 };
    const a = adult.active ? adult : { x: 0, y: 0, z: 0, scale: 1 };
    const j = juv?.active ? juv : { x: 0, y: 0, z: 0, scale: 1 };
    return {
      active: true,
      x: nativeAgeValue(a.x, j.x, weight),
      y: nativeAgeValue(a.y, j.y, weight),
      z: nativeAgeValue(a.z, j.z, weight),
      scale: a.scale + ((j.scale - a.scale) * weight) / 100,
    };
  });
}

// Parse a 76-byte 10:1003 LoadInfo record: { internalName, displayName, id, flags }.
export function parseLoadInfo1003(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 76) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const readStr = (start, len) => {
    const slice = bytes.subarray(start, start + len);
    const nul = slice.indexOf(0);
    return LATIN1.decode(nul < 0 ? slice : slice.subarray(0, nul)).trim();
  };
  return {
    internalName: readStr(4, 32),
    displayName: readStr(36, 32),
    id: view.getInt32(68, true),
    flags: view.getInt32(72, true),
  };
}

// Inspect a local .clo PE32 module without running code or requiring stock .text hashes.
export function inspectUploadedCloth(bytes, filename = "cloth.clo") {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_CLOTHING_BYTES) {
    throw RangeError("Choose a .clo file no larger than 8 MB.");
  }
  if (isReframedItemBytes(bytes)) {
    const { info, rows: resRows } = inspectReframedItem(filename, bytes, false);
    if (info.kind !== "clothes") throw Error("Choose a clothing (.clo, .clo.json or .clo.zip) file.");
    const clzEntries = [...resRows.values()].filter(r => r.type === "CLZ");
    if (!clzEntries.length) throw Error("This clothing file has no CLZ definition.");
    const preferred = info.key?.toUpperCase();
    const clzRow = (preferred && clzEntries.find(r => r.name.toUpperCase() === preferred)) || clzEntries[0];
    const bitmaps = new Map();
    for (const r of resRows.values()) {
      if (r.type === "BMP" && !bitmaps.has(r.name.toUpperCase())) bitmaps.set(r.name.toUpperCase(), r.bytes.slice());
    }
    const rows = clothingRows(clzRow.bytes);
    const slots = [...new Set(rows.map(r => slotIndexOf(r.slot)).filter(s => s >= 1 && s <= 18))];
    return {
      name: info.name.slice(0, -4),
      category: clothesClosetCategory(rows),
      slots,
      clzName: clzRow.name.toUpperCase(),
      clzBytes: clzRow.bytes.slice(),
      bitmaps,
    };
  }
  const mod = readItemModule(bytes);
  const stem = String(filename).replace(/\.clo$/i, "").trim() || "Custom item";
  const stringRow = mod.resources.find(r => r.type === "6" && r.name === "63");
  const strings = stringRow
    ? identityStrings(bytes.subarray(stringRow.offset, stringRow.offset + stringRow.size))
    : new Map();
  const infoRow = mod.resources.find(r => r.type === "10" && r.name === "1003");
  const info = infoRow ? parseLoadInfo1003(bytes.subarray(infoRow.offset, infoRow.offset + infoRow.size)) : null;

  const clzRows = mod.resources.filter(r => r.type.toUpperCase() === "CLZ");
  if (!clzRows.length) throw Error("This .clo file has no clothing definition (CLZ resource).");
  const preferredClz = strings.get(1002)?.toUpperCase();
  const clzRow = (preferredClz && clzRows.find(r => r.name.toUpperCase() === preferredClz)) || clzRows[0];
  const clzBytes = bytes.subarray(clzRow.offset, clzRow.offset + clzRow.size).slice();

  const bitmaps = new Map();
  for (const r of mod.resources) {
    if (r.type.toUpperCase() !== "BMP") continue;
    const name = r.name.toUpperCase();
    if (!bitmaps.has(name)) bitmaps.set(name, bytes.subarray(r.offset, r.offset + r.size).slice());
  }

  const rows = clothingRows(clzBytes);
  const slots = [...new Set(rows.map(r => slotIndexOf(r.slot)).filter(s => s >= 1 && s <= 18))];
  const name = strings.get(1001)?.trim() || info?.displayName || stem;
  return {
    name,
    category: clothesClosetCategory(rows),
    slots,
    clzName: clzRow.name.toUpperCase(),
    clzBytes,
    bitmaps,
  };
}

// Enforce Petz 5 slot conflicts (42a1c0): same slot replaces, and Pant_Long (17)
// conflicts with Pant (2), Sock_BackL (5), and Sock_BackR (6).
export function toggleWornGarment(wornIds, targetId, slotsOf) {
  if (wornIds.includes(targetId)) {
    return wornIds.filter(id => id !== targetId);
  }
  const incoming = new Set(slotsOf(targetId) ?? []);
  const conflicts = new Set(incoming);
  if (incoming.has(17)) {
    conflicts.add(2);
    conflicts.add(5);
    conflicts.add(6);
  }
  if (incoming.has(2) || incoming.has(5) || incoming.has(6)) {
    conflicts.add(17);
  }
  const kept = wornIds.filter(id => {
    const existing = slotsOf(id) ?? [];
    return !existing.some(slot => conflicts.has(slot));
  });
  return [...kept, targetId];
}

const hexBgr = color => [5, 3, 1].map(at => Number.parseInt(color.slice(at, at + 2), 16));

function buildPaletteLookup(palette) {
  const tables = new Uint8Array(1024);
  palette.forEach((color, index) => tables.set(hexBgr(color), index * 4));
  const { lookup } = createNativeBitmapPaletteTables(tables);
  return (blue, green, red) => lookup[((blue & 0xf0) << 4) | (green & 0xf0) | (red >>> 4)];
}

function decodeGarmentTextureTile(bmpBytes, def, palette, nearest, remapsCache, enableTransparency) {
  const file = bmpBytes.length >= 2 && bmpBytes[0] === 0x42 && bmpBytes[1] === 0x4d;
  const base = file ? 14 : 0;
  if (bmpBytes.length < base + 40) return null;
  const view = new DataView(bmpBytes.buffer, bmpBytes.byteOffset, bmpBytes.byteLength);
  const header = view.getUint32(base, true);
  const columns = view.getInt32(base + 4, true);
  const rawHeight = view.getInt32(base + 8, true);
  const rows = Math.abs(rawHeight);
  const bits = view.getUint16(base + 14, true);
  const compression = view.getUint32(base + 16, true);
  if (header !== 40 || compression !== 0 || columns <= 0 || rows <= 0 || columns > 1024 || rows > 1024) return null;

  let width, height, indices;
  if (bits === 8) {
    let decoded;
    try {
      decoded = indexedBitmap(bmpBytes);
    } catch {
      return null;
    }
    const w = Math.min(decoded.width, def.width ?? 256);
    const h = Math.min(decoded.height, def.height ?? 256);
    const read = decoded.colors.map((color, idx) =>
      idx !== 0 && idx !== 255 && color === palette[idx] ? idx : nearest(...hexBgr(color)));
    indices = new Uint8Array(w * h);
    const yOff = decoded.height - h;
    for (let y = 0; y < h; y++) {
      const src = (yOff + y) * decoded.width;
      const dst = y * w;
      for (let x = 0; x < w; x++) indices[dst + x] = read[decoded.indices[src + x]];
    }
    width = w;
    height = h;
  } else if (bits === 24) {
    const stride = (columns * 3 + 3) & ~3;
    const start = file ? view.getUint32(10, true) : base + 40;
    if (start + stride * rows > bmpBytes.length) return null;
    width = Math.min(columns, def.width ?? 256);
    height = Math.min(rows, def.height ?? 256);
    indices = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const at = start + (rawHeight > 0 ? height - 1 - y : rows - height + y) * stride;
      for (let x = 0, p = at; x < width; x++, p += 3) {
        indices[y * width + x] = nearest(bmpBytes[p], bmpBytes[p + 1], bmpBytes[p + 2]);
      }
    }
  } else {
    return null;
  }

  let remaps = remapsCache.get(def.mode);
  if (!remaps) {
    remaps = textureRemaps(def.mode);
    remapsCache.set(def.mode, remaps);
  }
  const surfaceWidth = def.width ?? 256;
  const surfaceHeight = def.height ?? 256;
  return {
    width,
    height,
    indices,
    remaps,
    transparentIndex: enableTransparency ? 253 : null,
    ...(surfaceWidth !== 256 || surfaceHeight !== 256 ? { surfaceWidth, surfaceHeight } : {}),
  };
}

// Attach worn garments onto a post-age-anatomy preview body model (4275a0 / 4286b0 / 472230).
export function applyClothingToBody(base, {
  species,
  age = 100,
  garments = [],
  garmentPalettes = null,
  clothingTexturePalettes = null,
  adjustments = null,
  textureSources,
  resolveBitmap,
  originalPalette,
  enableTransparency = false,
}) {
  if (!garments.length) return base;

  const baseCount = base.baseBallCount;
  const palette = base.palette;
  const sourcePalette = originalPalette ?? palette;
  const areas = NATIVE_BASE_BODY_AREAS[species];
  const normalizeBallOutline = mode => {
    if (mode === -4) return -1;
    if (mode < -4) return 1;
    return mode > 0x40000000 ? 0x40000000 : mode;
  };
  const resolvePaletteIndex = idx =>
    idx >= 0 && idx < palette.length ? idx : looseColorTableIndex(idx, palette.length);
  const resolveBallOutlineColor = (idx, outline) => {
    if (outline === -1 || outline === -3) return null;
    if (idx === -1) return palette[0];
    return palette[resolvePaletteIndex(idx)] ?? palette[0];
  };
  const resolveLineEdgeColor = rawIdx => {
    if (rawIdx < 0) return null;
    if (rawIdx < 256) {
      const def = nativeDefinitionColor(rawIdx);
      return palette[def < palette.length ? def : 0] ?? palette[0];
    }
    return palette[looseColorTableIndex(rawIdx, palette.length)] ?? palette[0];
  };

  const balls = base.balls.map(ball => ({ ...ball }));
  const addedBalls = base.attachments.balls.map(ball => ({ ...ball }));
  const lines = base.lines.map(line => ({ ...line }));
  const addedLines = base.attachments.lines.map(line => ({ ...line }));
  const linePositions = base.attachments.linePositions ? [...base.attachments.linePositions] : undefined;
  let basePaintballs = base.paintballs.map(mark => ({ ...mark }));
  let addedPaintballs = base.attachments.paintballs.map(mark => ({ ...mark }));
  const sizeOffsets = [...base.sizing.sizeOffsets];
  const headBallsSet = new Set(base.headRotation?.balls ?? []);
  const allNoRotate = balls.every(ball => ball.noTextureRotate) && addedBalls.every(ball => ball.noTextureRotate);

  // Register garment textures starting past the pet's highest texture index.
  let nextTexIndex = 0;
  for (const key of textureSources.keys()) if (key >= nextTexIndex) nextTexIndex = key + 1;
  for (const ball of balls) if (ball.texture >= nextTexIndex) nextTexIndex = ball.texture + 1;
  for (const ball of addedBalls) if (ball.texture >= nextTexIndex) nextTexIndex = ball.texture + 1;

  let nearest = null;
  const remapsCache = new Map();
  const loadTextureSlice = (garment, defs, boundPalette = null) => {
    const map = [];
    for (const def of defs) {
      const bmpBytes = resolveBitmap(garment, def.name, def);
      if (!bmpBytes) {
        map.push(-1);
        continue;
      }
      nearest ??= buildPaletteLookup(sourcePalette);
      const tile = decodeGarmentTextureTile(bmpBytes, def, sourcePalette, nearest, remapsCache, enableTransparency);
      if (!tile) {
        map.push(-1);
        continue;
      }
      const idx = nextTexIndex++;
      textureSources.set(idx, tile);
      if (boundPalette && clothingTexturePalettes) {
        clothingTexturePalettes.set(idx, boundPalette);
      }
      map.push(idx);
    }
    return map;
  };

  const resolveGarmentTables = garment => {
    const entry = garmentPalettes?.get(garment.id) ?? null;
    if (!entry) return { table: null, added: null };
    const table = entry.paletteHex ?? null;
    const added = entry.addballzHex === undefined ? table : entry.addballzHex;
    return { table, added };
  };

  // Parse all worn garments in order; native applies all flat rows first, then all added rows.
  const flatItems = [];
  const addedItems = [];
  for (const garment of garments) {
    const parsed = parseClzClothing(garment.clzBytes, species);
    for (const row of parsed.flat) flatItems.push({ garment, row });
    for (const row of parsed.added) addedItems.push({ garment, row });
  }

  const petAddedCount = addedBalls.length;

  // 1. Flat clothing (4275a0)
  for (const { garment, row } of flatItems) {
    const { table: garmentTable, added: garmentAdded } = resolveGarmentTables(garment);
    const texMap = loadTextureSlice(garment, row.textures, garmentTable);
    let addedTexMap = null;
    const mapTexFor = (raw, isAddedBall) => {
      if (isAddedBall && garmentAdded !== garmentTable) {
        addedTexMap ??= loadTextureSlice(garment, row.textures, garmentAdded);
        return raw >= 0 && raw < addedTexMap.length ? addedTexMap[raw] : -1;
      }
      return raw >= 0 && raw < texMap.length ? texMap[raw] : -1;
    };

    const partIndexByBall = new Map();
    row.parts.forEach((part, idx) => {
      if (!partIndexByBall.has(part.ball)) partIndexByBall.set(part.ball, idx);
    });

    const applyPart = (target, ballIndex, part) => {
      const isAddedBall = ballIndex >= baseCount;
      const partPalette = isAddedBall ? garmentAdded : garmentTable;
      const activePal = partPalette ?? palette;
      const resolveActiveIndex = idx =>
        idx >= 0 && idx < activePal.length ? idx : looseColorTableIndex(idx, activePal.length);
      const resolveActiveOutline = (idx, outline) => {
        if (outline === -1 || outline === -3) return null;
        if (idx === -1) return activePal[0];
        return activePal[resolveActiveIndex(idx)] ?? activePal[0];
      };
      const outOfRangeColor = part.color < 0 || part.color >= activePal.length;
      const colorIndex = resolveActiveIndex(part.color);
      const outline = normalizeBallOutline(part.outline);
      target.colorIndex = colorIndex;
      target.color = activePal[colorIndex] ?? activePal[0];
      target.outlineColorIndex = part.outlineColor;
      target.outlineColor = resolveActiveOutline(part.outlineColor, outline);
      target.fuzz = part.fuzz;
      target.outline = outline;
      target.texture = outOfRangeColor ? -1 : mapTexFor(part.texture, isAddedBall);
      target.garmentCovered = true;
      target.garmentPalette = partPalette;
      if (ballIndex < baseCount) {
        sizeOffsets[ballIndex] = (sizeOffsets[ballIndex] + part.sizeDiff) | 0;
      } else if (target.sizeReference === null) {
        target.sizeValue = (target.sizeValue + part.sizeDiff) | 0;
      }
      const newMarks = part.paintballs.map(mark => {
        const outOfRangeMark = mark.colorIndex < 0 || mark.colorIndex >= activePal.length;
        let markColorIndex = mark.colorIndex;
        if (outOfRangeMark) {
          const mapped = looseColorTableIndex(markColorIndex, activePal.length);
          markColorIndex = mapped === 0 && activePal.length > 245 ? 245 : mapped;
        }
        const markOutline = mark.outline < -4 ? -4 : mark.outline > 0x40000000 ? 0x40000000 : mark.outline;
        const markOutlineColor = [-1, -3, -4].includes(markOutline) || mark.outlineColorIndex === -1
          ? null
          : (activePal[resolveActiveIndex(mark.outlineColorIndex)] ?? activePal[0]);
        return {
          ball: ballIndex,
          sizePercent: mark.sizePercent,
          direction: mark.direction,
          colorIndex: markColorIndex,
          color: activePal[outOfRangeMark ? looseColorTableIndex(mark.colorIndex, activePal.length) : markColorIndex] ?? activePal[0],
          outlineColorIndex: mark.outlineColorIndex,
          outlineColor: markOutlineColor,
          outline: markOutline,
          fuzz: mark.fuzz,
          colorGroup: mark.colorGroup >= -1 && mark.colorGroup < 15 ? mark.colorGroup : -1,
          texture: outOfRangeMark ? -1 : mapTexFor(mark.texture, isAddedBall),
          project: mark.project,
          garmentPalette: partPalette,
        };
      });
      if (ballIndex < baseCount) {
        basePaintballs = basePaintballs.filter(m => m.ball !== ballIndex);
        if (newMarks.length) basePaintballs.push(...newMarks);
      } else {
        addedPaintballs = addedPaintballs.filter(m => m.ball !== ballIndex);
        if (newMarks.length) addedPaintballs.push(...newMarks);
      }
    };

    for (const part of row.parts) {
      if (part.ball >= 0 && part.ball < baseCount) {
        applyPart(balls[part.ball], part.ball, part);
      } else if (part.ball >= baseCount && part.ball - baseCount < addedBalls.length) {
        applyPart(addedBalls[part.ball - baseCount], part.ball, part);
      }
    }

    // Native propagation: pet added balls at index >= 10 inherit flat part from their base parent
    // when that parent appears at part index >= 1.
    for (let a = 10; a < petAddedCount; a++) {
      const pIdx = partIndexByBall.get(addedBalls[a].parent);
      if (pIdx !== undefined && pIdx >= 1) {
        applyPart(addedBalls[a], baseCount + a, row.parts[pIdx]);
      }
    }

    // Replace matching existing lines in place.
    for (const l of row.lines) {
      const targetList = l.start < baseCount && l.end < baseCount ? lines : addedLines;
      const existing = targetList.find(cur =>
        (cur.start === l.start && cur.end === l.end) || (cur.start === l.end && cur.end === l.start));
      if (!existing) continue;
      const activePal = garmentTable ?? palette;
      const resolveLineIdx = idx =>
        idx >= 0 && idx < activePal.length ? idx : looseColorTableIndex(idx, activePal.length);
      const resolveEdge = rawIdx => {
        if (rawIdx < 0) return null;
        if (rawIdx < 256) {
          const def = nativeDefinitionColor(rawIdx);
          return activePal[def < activePal.length ? def : 0] ?? activePal[0];
        }
        return activePal[looseColorTableIndex(rawIdx, activePal.length)] ?? activePal[0];
      };
      const fill = l.fill < -1 ? -2 : l.fill;
      const textureBall = fill === -1 ? existing.start : fill === -2 ? existing.end : null;
      const ownerBall = textureBall === null ? null : (textureBall < baseCount ? balls[textureBall] : addedBalls[textureBall - baseCount]);
      const resolvedFill = textureBall !== null
        ? fill
        : (fill < 256 ? resolveLineIdx(nativeDefinitionColor(fill)) : looseColorTableIndex(fill, activePal.length));
      const hiddenOutline = l.extra.length > 0 && ![-2, -1, 0, 1].includes(l.extra[0]);
      existing.fuzz = l.fuzz;
      existing.textureBall = textureBall;
      existing.colorIndex = resolvedFill;
      existing.color = textureBall !== null && ownerBall ? ownerBall.color : (activePal[resolvedFill] ?? activePal[0]);
      existing.leftColor = resolveEdge(l.leftColor);
      existing.rightColor = resolveEdge(l.rightColor);
      existing.rawLeftColor = l.leftColor;
      existing.rawRightColor = l.rightColor;
      existing.garmentPalette = garmentTable;
      if (enableTransparency) {
        existing.leftColorIndex = l.leftColor;
        existing.rightColorIndex = l.rightColor;
      }
      existing.startWidth = hiddenOutline ? 0 : Math.max(0, l.startWidth) / 100;
      existing.endWidth = hiddenOutline ? 0 : Math.max(0, l.endWidth) / 100;
      if (hiddenOutline) existing.extra = [-1];
      else if (l.extra.length) existing.extra = l.extra;
    }
  }

  // Compute post-Head/Feet-enlargement BHD diameters and age-blended default scales (without earlyOffset).
  const bhdScaled = [...base.sizing.baseSizes];
  const headPercent = (base.head.percent + base.head.balance) | 0;
  const feetPercent = (base.feet.percent + base.feet.balance) | 0;
  for (let i = 0; i < baseCount; i++) {
    const area = areas[i];
    if (NATIVE_HEAD_FLAGS[area] === 1) bhdScaled[i] = scaledBhdSize(bhdScaled[i], headPercent);
    else if (area >= 4 && area <= 7) bhdScaled[i] = scaledBhdSize(bhdScaled[i], feetPercent);
  }
  const weight = nativeAgeWeight(age);
  const adultScales = base.ageScales?.adult ?? base.scales;
  const juvScales = base.ageScales?.juvenile ?? adultScales;
  const petPointsScale = Math.max(1, nativeAgeValue(adultScales.points, juvScales.points, weight));
  const petBallsScale = Math.max(1, nativeAgeValue(adultScales.balls, juvScales.balls, weight));

  const liveColorOf = ballIdx => {
    if (ballIdx >= 0 && ballIdx < baseCount) return balls[ballIdx];
    const rel = ballIdx - baseCount;
    if (rel >= 0 && rel < addedBalls.length) return addedBalls[rel];
    return null;
  };

  // 2. Added clothing (4286b0 + 472230)
  for (const { garment, row } of addedItems) {
    if (!row.balls.length) continue;
    const { added: garmentAdded } = resolveGarmentTables(garment);
    const activePal = garmentAdded ?? palette;
    const resolveActiveIdx = idx =>
      idx >= 0 && idx < activePal.length ? idx : looseColorTableIndex(idx, activePal.length);
    const resolveActiveOutline = (idx, outline) => {
      if (outline === -1 || outline === -3) return null;
      if (idx === -1) return activePal[0];
      return activePal[resolveActiveIdx(idx)] ?? activePal[0];
    };
    const resolveActiveEdge = rawIdx => {
      if (rawIdx < 0) return null;
      if (rawIdx < 256) {
        const def = nativeDefinitionColor(rawIdx);
        return activePal[def < activePal.length ? def : 0] ?? activePal[0];
      }
      return activePal[looseColorTableIndex(rawIdx, activePal.length)] ?? activePal[0];
    };
    const texMap = loadTextureSlice(garment, row.textures, garmentAdded);
    const mapTex = raw => (raw >= 0 && raw < texMap.length ? texMap[raw] : -1);

    const flattened = row.balls.map(b => ({ ...b }));
    let rootParent = Math.abs(flattened[0].parent);
    if (rootParent >= baseCount && rootParent - baseCount < addedBalls.length) {
      const host = addedBalls[rootParent - baseCount];
      flattened[0].x += host.offset[0];
      flattened[0].y += host.offset[1];
      flattened[0].z += host.offset[2];
      rootParent = host.parent;
    }
    if (rootParent < 0 || rootParent >= baseCount) continue;
    flattened[0].parent = rootParent;

    for (let i = 1; i < flattened.length; i++) {
      const localParent = flattened[i].parent;
      if (localParent >= 0 && localParent < i) {
        flattened[i].x += flattened[localParent].x;
        flattened[i].y += flattened[localParent].y;
        flattened[i].z += flattened[localParent].z;
      }
      flattened[i].parent = rootParent;
    }

    for (const remap of row.remaps) {
      if (remap.ball < 0 || remap.ball >= flattened.length) continue;
      const src = liveColorOf(remap.petBall);
      if (src) flattened[remap.ball].color = src.colorIndex;
    }

    const ballCount = Math.min(flattened.length, Math.max(0, row.numPetBalls));
    const availableBalls = MAX_BALLS - (baseCount + addedBalls.length);
    const takeBalls = Math.min(ballCount, Math.max(0, availableBalls));
    if (!takeBalls) continue;

    const reference = Math.trunc(((bhdScaled[rootParent] + sizeOffsets[rootParent]) | 0) / 2);
    const widthRatio = row.petScale / petPointsScale;
    const heightRatio = row.ballScale / petBallsScale;
    const denom = (row.baseBallSize + flattened[0].size) * heightRatio - flattened[0].size * heightRatio;
    const scale = denom ? reference / denom : 1;
    const adj = adjustments?.[row.category];
    const multiplier = adj?.active ? adj.scale : 1;
    const dx = adj?.active ? adj.x : 0;
    const dy = adj?.active ? adj.y : 0;
    const dz = adj?.active ? adj.z : 0;
    const horizontal = nativeLnzAddedClothingScale(scale, multiplier, widthRatio);
    const vertical = nativeLnzAddedClothingScale(scale, multiplier, heightRatio);

    const addedStart = addedBalls.length;
    const isHeadAnchored = NATIVE_HEAD_FLAGS[areas[rootParent]] === 1;

    for (let i = 0; i < takeBalls; i++) {
      const b = flattened[i];
      const ballIndex = baseCount + addedStart + i;
      const x = (roundHalfAway(b.x * horizontal) + dx) | 0;
      const y = (roundHalfAway(b.y * vertical) + dy) | 0;
      const z = (roundHalfAway(b.z * horizontal) + dz) | 0;
      const sizeValue = roundHalfAway(b.size * vertical);
      const outOfRangeBallColor = b.color < 0 || b.color >= activePal.length;
      const ballColorIndex = resolveActiveIdx(b.color);
      const ballOutline = normalizeBallOutline(b.outline);
      const tex = outOfRangeBallColor ? -1 : mapTex(b.texture);
      addedBalls.push({
        parent: rootParent,
        offset: [x, y, z],
        colorIndex: ballColorIndex,
        color: activePal[ballColorIndex] ?? activePal[0],
        outlineColorIndex: b.outlineColor,
        outlineColor: resolveActiveOutline(b.outlineColor, ballOutline),
        fuzz: b.fuzz,
        group: b.group,
        outline: ballOutline,
        sizeValue,
        sizeReference: null,
        radius: Math.max(0, sizeValue / 2),
        texture: tex,
        addGroup: 0,
        visible: true,
        omitted: false,
        bodyArea: isHeadAnchored ? 20 : 19,
        noTextureRotate: allNoRotate,
        garmentCovered: true,
        garmentPalette: garmentAdded,
      });
      if (isHeadAnchored) headBallsSet.add(ballIndex);
    }

    const lineCount = Math.min(row.lines.length, Math.max(0, row.numPetLines));
    for (let i = 0; i < lineCount; i++) {
      if (lines.length + addedLines.length >= MAX_LINES) break;
      const l = row.lines[i];
      if (l.start < 0 || l.end < 0 || l.start >= takeBalls || l.end >= takeBalls) continue;
      const start = baseCount + addedStart + l.start;
      const end = baseCount + addedStart + l.end;
      const fill = l.fill < -1 ? -2 : l.fill;
      const textureBall = fill === -1 ? start : fill === -2 ? end : null;
      const ownerBall = textureBall === null ? null : addedBalls[textureBall - baseCount];
      const resolvedFill = textureBall !== null
        ? fill
        : (fill < 256 ? resolveActiveIdx(nativeDefinitionColor(fill)) : looseColorTableIndex(fill, activePal.length));
      const hiddenOutline = l.extra.length > 0 && ![-2, -1, 0, 1].includes(l.extra[0]);
      const totalBefore = lines.length + addedLines.length;
      if (linePositions) linePositions.push(totalBefore);
      addedLines.push({
        start,
        end,
        fuzz: l.fuzz,
        textureBall,
        colorIndex: resolvedFill,
        color: textureBall !== null && ownerBall ? ownerBall.color : (activePal[resolvedFill] ?? activePal[0]),
        leftColor: resolveActiveEdge(l.leftColor),
        rightColor: resolveActiveEdge(l.rightColor),
        rawLeftColor: l.leftColor,
        rawRightColor: l.rightColor,
        garmentPalette: garmentAdded,
        ...(enableTransparency && { leftColorIndex: l.leftColor, rightColorIndex: l.rightColor }),
        startWidth: hiddenOutline ? 0 : Math.max(0, l.startWidth) / 100,
        endWidth: hiddenOutline ? 0 : Math.max(0, l.endWidth) / 100,
        drawAfter: false,
        extra: hiddenOutline ? [-1] : l.extra,
      });
    }
  }

  return {
    ...base,
    balls,
    lines,
    paintballs: basePaintballs,
    head: { ...base.head, sizeOffsets },
    feet: { ...base.feet, sizeOffsets },
    sizing: { ...base.sizing, sizeOffsets },
    headRotation: base.headRotation
      ? { ...base.headRotation, balls: [...headBallsSet].sort((a, b) => a - b) }
      : base.headRotation,
    attachments: {
      ...base.attachments,
      balls: addedBalls,
      lines: addedLines,
      ...(linePositions ? { linePositions } : {}),
      paintballs: addedPaintballs,
    },
  };
}

export function extractClothingPaletteRouting(preparedBody, clothingTexturePalettes) {
  const coveredBalls = new Set();
  const balls = new Map();
  const lines = new Map();
  const paintballs = new Map();
  preparedBody.balls.forEach((ball, idx) => {
    if (ball.garmentCovered) coveredBalls.add(idx);
    if (ball.garmentPalette) balls.set(idx, ball.garmentPalette);
  });
  preparedBody.lines.forEach((line, idx) => {
    if (line.garmentPalette) lines.set(idx, line.garmentPalette);
  });
  (preparedBody.paintballs ?? []).forEach((mark, idx) => {
    if (mark.garmentPalette) paintballs.set(idx, mark.garmentPalette);
  });
  if (!balls.size && !lines.size && !paintballs.size && !(clothingTexturePalettes?.size > 0)) {
    return null;
  }
  return {
    coveredBalls,
    balls,
    lines,
    paintballs,
    textures: clothingTexturePalettes ?? new Map(),
  };
}
