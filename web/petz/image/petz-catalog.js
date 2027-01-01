// Stock Petz breed catalog and bundled or uploaded .toy rendering adapter for
// Image Maker (port addition, web/petz/image). Reuses the shared native
// application bundle handle from render.js for breeds, palettes, and toy packets.

import { identityStrings } from "../custom-breed-file.js";
import { isReframedItemBytes, prepareReframedItemResources } from "../reframed-item-format.js";
import { createNativeBunnyLooks, nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { createNativeBitmapPaletteTables } from "../native-texture-codec.js";
import { nativeDefinitionColor } from "../color-state.js";
import { decodeRawBallFrame } from "../raw-frame-data.js";
import {
  looseColorTableIndex,
  looseLnzSections,
  previewTextureList,
  previewTextureRequests,
  previewTextureSources,
} from "../editor/preview-model.js";
import { previewDefinitions } from "../editor/saved-appearance.js";
import { encodeLnzText } from "../editor/lnz-text.js";
import { createLnzVariationState, lnzNumberTokens, overrideColorIndex } from "../editor/lnz-fields.js";
import {
  BaseTexturePreview,
  bodyTextureRequests,
  prepareBodyModel,
  prepareNativeShading,
} from "../texture-body.js";
import { prepareNativeLiveCoordinateTransform } from "../native-live-coordinate-transform.js";
import { NativeSurfaceLookups } from "../../shared/line-surface.js";
import { NativeRandom } from "../../shared/native-random.js";
import { readBallzAnimationFrames, readBallzDirectory } from "../../shared/ballz-animations.js";
import {
  GIF_LIMITS,
  VIEW_PRESETS,
  buildFrameSchedule,
  parseHeadShot,
} from "./presets.js";
import { parseAdjustClothing } from "./clothes.js";
import { animationClipLabel } from "./clip-names.js";
import {
  applyPartPalettesToShadedModel,
  build3dToyAddballzRouting,
} from "./paint-palettes.js";
import {
  buildTextureDetailsList,
  extractLnzAuthoredTexturePaths,
  formatMissingTexturesNotice,
} from "./texture-notices.js";

const PET_HEADER_BYTES = 0x330;
const PET_FORMAT_V5 = 0x0acb0003;
const PET_FORMAT_V4 = 0x0acb0002;
const MAX_TOY_FILE_BYTES = GIF_LIMITS.maxToyBytes;
const MAX_PE_SECTIONS = 32;
const MAX_RESOURCE_ENTRIES = 4096;
const TRANSPARENT_INDEX = 253;
const FRAME_PADDING = 4;
const SHADOW_RGB = [0x24, 0x33, 0x1f];
const SHADOW_ALPHA = 0x30;

const NON_TOY_EXTENSION = /\.(?:pet|baby|zot|cat|dog|pig|bunny|clo|env|bmp|png|gif|jxl|jpg|jpeg|ini|txt|lnz|wav)$/i;

// Starter toys whose 3D LNZ/BHD/BDT resources live in Petz 5 Rez.dll or inside
// their own .toy module (native-adoption-starter-toy-initialization.js).
const SHARED_3D_TOY_MODELS = Object.freeze({
  "toyz/milk bottle.toy": "MILK",
  "toyz/bone.toy": "BONE",
  "toyz/fish bone.toy": "BONE_F1",
  "toyz/stick.toy": "STIC",
  "toyz/driftwood.toy": "STIC_D1",
  "toyz/tug toy.toy": "TUGS",
  "toyz/auto-rolling ball.toy": "BALL_A1",
});

// Shared 3D prop models stored in Petz 5 Rez.dll without standalone .toy containers.
const SHARED_REZ_3D_PROP_TOYS = Object.freeze([
  Object.freeze({ id: "rez3d:MOUSE", stem: "MOUSE", label: "Mouse", category: "adoption" }),
  Object.freeze({ id: "rez3d:CLOTHES", stem: "CLOTHES", label: "Folded Clothes", category: "family" }),
  Object.freeze({ id: "rez3d:DIRT", stem: "DIRT", label: "Dirt Mound", category: "family" }),
  Object.freeze({ id: "rez3d:GRASS", stem: "GRASS", label: "Grass Mound", category: "family" }),
  Object.freeze({ id: "rez3d:SAND", stem: "SAND", label: "Sand Mound", category: "family" }),
]);

const DEFAULT_TOY_HEAD_SHOT = Object.freeze({
  source: "toy",
  frame: 0,
  actorRotation: Object.freeze({ yaw: 32, pitch: 0, roll: 0, tilt: 0 }),
  headRotation: Object.freeze([0, 0, 0]),
  eyelids: Object.freeze({ leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 }),
  gaze: null,
});

const PETZ_3D_TOY_HEX_CAPABILITIES = Object.freeze({
  breed: false,
  palette: false,
  textures: true,
  irises: false,
  transparency: false,
});

const BALLZ_INFO_DEFAULTS = Object.freeze([248, 244, 0, 0, 2, 0, -1, -1]);
const ADD_BALL_DEFAULTS = Object.freeze([-1, 0, 0, 0, 248, -1, 0, 0, -1, -1, 0, 0, 0, -1, -1]);
const PAINT_BALL_DEFAULTS = Object.freeze([0, 0, 0, 0, 0, 244, 244, 0, -1, -1, -1, 1]);

const windows1252Decoder = new TextDecoder("windows-1252");

function clampInt32(value) {
  return Math.max(-2147483648, Math.min(2147483647, Math.trunc(value))) + 0;
}

function clampInt16(value) {
  return Math.max(-32768, Math.min(32767, Math.trunc(value))) + 0;
}

function parseHexColor(hex) {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) {
    throw RangeError("Choose a valid hex background color.");
  }
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function paletteRgbTable(palette) {
  return Array.from({ length: 256 }, (_, index) => {
    const hex = palette?.[index];
    if (typeof hex === "string" && /^#[0-9a-f]{6}$/i.test(hex)) {
      const value = Number.parseInt(hex.slice(1), 16);
      return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    }
    return [index, index, index];
  });
}

function fallbackHexPalette() {
  return Array.from({ length: 256 }, (_, index) => {
    const channel = index.toString(16).padStart(2, "0");
    return `#${channel}${channel}${channel}`;
  });
}

function fileStem(pathText) {
  const leaf = String(pathText ?? "").trim().split(/[\\/]/).pop() ?? "";
  return leaf.replace(/\.[^.]+$/, "").trim();
}

function normalizeContainerKey(pathText) {
  return String(pathText ?? "").trim().replace(/\\/g, "/").toLowerCase();
}

function stripNulPadding(bytes) {
  let end = bytes.indexOf(0);
  if (end < 0) end = bytes.length;
  return bytes.subarray(0, end);
}

function decodeWindows1252Text(bytes) {
  return windows1252Decoder.decode(stripNulPadding(bytes));
}

function isPetSaveBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < PET_HEADER_BYTES) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(0x318, true);
  return version === PET_FORMAT_V5 || version === PET_FORMAT_V4;
}

// Bounded PE32 resource reader accepting retail, hexed, and synthetic .toy modules.
function readPe32Container(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 256 || bytes.length > MAX_TOY_FILE_BYTES) {
    return null;
  }
  const length = bytes.length;
  const view = new DataView(bytes.buffer, bytes.byteOffset, length);
  const inBounds = (offset, size) =>
    Number.isSafeInteger(offset) && Number.isSafeInteger(size) &&
    offset >= 0 && size >= 0 && offset <= length - size;
  if (!inBounds(0, 64) || view.getUint16(0, true) !== 0x5a4d) return null;
  const pe = view.getUint32(0x3c, true);
  if (!inBounds(pe, 24) || view.getUint32(pe, true) !== 0x00004550 || view.getUint16(pe + 4, true) !== 0x014c) {
    return null;
  }
  const sectionCount = view.getUint16(pe + 6, true);
  const optionalSize = view.getUint16(pe + 20, true);
  const optional = pe + 24;
  if (sectionCount < 1 || sectionCount > MAX_PE_SECTIONS || optionalSize < 96 || !inBounds(optional, optionalSize)) {
    return null;
  }
  if (view.getUint16(optional, true) !== 0x010b) return null;
  const dirCount = view.getUint32(optional + 92, true);
  if (dirCount < 3 || dirCount > 16 || optionalSize < 96 + dirCount * 8) return null;

  const sectionTable = optional + optionalSize;
  if (!inBounds(sectionTable, sectionCount * 40)) return null;
  const sections = [];
  for (let i = 0; i < sectionCount; i++) {
    const entry = sectionTable + i * 40;
    const virtualSize = view.getUint32(entry + 8, true);
    const rva = view.getUint32(entry + 12, true);
    const rawSize = view.getUint32(entry + 16, true);
    const offset = view.getUint32(entry + 20, true);
    if (rawSize > 0 && !inBounds(offset, rawSize)) return null;
    sections.push({ virtualSize, rva, rawSize, offset });
  }

  const mapRva = (rva, size) => {
    for (const section of sections) {
      const span = Math.max(section.rawSize, section.virtualSize);
      const delta = rva - section.rva;
      if (delta >= 0 && delta < section.rawSize && size <= section.rawSize - delta && delta < span) {
        return section.offset + delta;
      }
    }
    return -1;
  };

  const rsrcRva = view.getUint32(optional + 96 + 2 * 8, true);
  const rsrcSize = view.getUint32(optional + 100 + 2 * 8, true);
  if (!rsrcRva || rsrcSize < 16) return null;
  const base = mapRva(rsrcRva, rsrcSize);
  if (base < 0) return null;

  const inside = (rel, size) => (rel >= 0 && size >= 0 && rel <= rsrcSize - size ? base + rel : -1);
  const readIdentifier = value => {
    if (!(value & 0x80000000)) return String(value);
    const rel = value & 0x7fffffff;
    const lenPos = inside(rel, 2);
    if (lenPos < 0) return null;
    const units = view.getUint16(lenPos, true);
    if (units < 1 || units > 255) return null;
    const charsPos = inside(rel + 2, units * 2);
    if (charsPos < 0) return null;
    let text = "";
    for (let i = 0; i < units; i++) {
      text += String.fromCharCode(view.getUint16(charsPos + i * 2, true));
    }
    return text;
  };

  const resources = [];
  let totalEntries = 0;
  let valid = true;

  function visit(relOffset, trail) {
    if (!valid) return;
    const header = inside(relOffset, 16);
    if (header < 0) {
      valid = false;
      return;
    }
    const total = view.getUint16(header + 12, true) + view.getUint16(header + 14, true);
    totalEntries += total;
    if (totalEntries > MAX_RESOURCE_ENTRIES || inside(relOffset + 16, total * 8) < 0) {
      valid = false;
      return;
    }
    for (let i = 0; i < total; i++) {
      const id = readIdentifier(view.getUint32(header + 16 + i * 8, true));
      if (id === null) {
        valid = false;
        return;
      }
      const child = view.getUint32(header + 20 + i * 8, true);
      const nextTrail = [...trail, id];
      if (child & 0x80000000) {
        if (nextTrail.length > 2) {
          valid = false;
          return;
        }
        visit(child & 0x7fffffff, nextTrail);
      } else {
        if (nextTrail.length !== 3) {
          valid = false;
          return;
        }
        const leaf = inside(child, 16);
        if (leaf < 0) {
          valid = false;
          return;
        }
        const dataRva = view.getUint32(leaf, true);
        const size = view.getUint32(leaf + 4, true);
        const fileOffset = mapRva(dataRva, size);
        if (fileOffset < 0) {
          valid = false;
          return;
        }
        resources.push({
          type: nextTrail[0],
          name: nextTrail[1],
          language: nextTrail[2],
          bytes: bytes.subarray(fileOffset, fileOffset + size),
        });
      }
    }
  }

  visit(0, []);
  if (!valid || !resources.length) return null;
  return { kind: "pe32", resources };
}

function parseNeNameTable(data) {
  const typeNames = new Map();
  const itemNames = new Map();
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let pos = 0;
  while (pos + 2 <= data.length) {
    const entrySize = view.getUint16(pos, true);
    if (entrySize === 0) break;
    if (entrySize < 8 || pos + entrySize > data.length) break;
    const rawType = view.getUint16(pos + 2, true);
    const rawId = view.getUint16(pos + 4, true);
    if (rawType & 0x8000) {
      const typeNum = rawType & 0x7fff;
      const typeEnd = data.indexOf(0, pos + 7);
      if (typeEnd >= 0 && typeEnd < pos + entrySize) {
        const typeText = windows1252Decoder.decode(data.subarray(pos + 7, typeEnd));
        if (typeText) typeNames.set(typeNum, typeText);
        const nameStart = typeEnd + 1;
        const nameEnd = data.indexOf(0, nameStart);
        if ((rawId & 0x8000) && nameEnd >= 0 && nameEnd <= pos + entrySize) {
          const nameText = windows1252Decoder.decode(data.subarray(nameStart, nameEnd));
          if (nameText) itemNames.set(`${typeNum}:${rawId & 0x7fff}`, nameText);
        }
      }
    }
    pos += entrySize;
  }
  return { typeNames, itemNames };
}

function trimNeResourceBytes(type, slice) {
  const upper = type.toUpperCase();
  if (upper === "BDT" && slice.length >= 7) {
    const view = new DataView(slice.buffer, slice.byteOffset, slice.byteLength);
    const exact = view.getUint32(0, true);
    if (exact >= 7 && exact <= slice.length) return slice.subarray(0, exact);
  }
  if (upper === "FLH" && slice.length >= 12) {
    const view = new DataView(slice.buffer, slice.byteOffset, slice.byteLength);
    if (view.getUint32(0, true) === 101) {
      const exact = 12 + view.getUint16(4, true) * 40;
      if (exact <= slice.length) return slice.subarray(0, exact);
    }
  }
  if (upper === "LNZ") {
    return stripNulPadding(slice);
  }
  return slice;
}

// Bounded 16-bit NE resource reader with RT_NAMETABLE (type 15) resolution.
function readNe16Container(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 128 || bytes.length > MAX_TOY_FILE_BYTES) {
    return null;
  }
  const length = bytes.length;
  const view = new DataView(bytes.buffer, bytes.byteOffset, length);
  if (view.getUint16(0, true) !== 0x5a4d) return null;
  const ne = view.getUint32(0x3c, true);
  if (ne < 2 || ne > length - 0x40 || view.getUint16(ne, true) !== 0x454e) return null;

  const rsrcRel = view.getUint16(ne + 0x24, true);
  const residentRel = view.getUint16(ne + 0x26, true);
  const table = ne + rsrcRel;
  if (rsrcRel === residentRel || table < 0 || table + 4 > length) return null;
  const shift = view.getUint16(table, true);
  if (shift > 15) return null;

  const readPascalLabel = relOffset => {
    const at = table + relOffset;
    if (at < 0 || at >= length) return null;
    const size = bytes[at];
    if (size < 1 || at + 1 + size > length) return null;
    return windows1252Decoder.decode(bytes.subarray(at + 1, at + 1 + size));
  };

  const rawEntries = [];
  let cursor = table + 2;
  while (cursor + 2 <= length) {
    const rawType = view.getUint16(cursor, true);
    if (rawType === 0) break;
    if (cursor + 8 > length) return null;
    const count = view.getUint16(cursor + 2, true);
    cursor += 8;
    if (count > MAX_RESOURCE_ENTRIES || cursor + count * 12 > length) return null;
    const typeId = (rawType & 0x8000) ? (rawType & 0x7fff) : readPascalLabel(rawType);
    if (typeId === null) return null;

    for (let i = 0; i < count; i++) {
      const offset = view.getUint16(cursor, true) << shift;
      const size = view.getUint16(cursor + 2, true) << shift;
      const rawName = view.getUint16(cursor + 6, true);
      cursor += 12;
      if (offset < 0 || size < 0 || offset + size > length) return null;
      const nameId = (rawName & 0x8000) ? (rawName & 0x7fff) : readPascalLabel(rawName);
      if (nameId === null) return null;
      rawEntries.push({
        typeId,
        nameId,
        bytes: bytes.subarray(offset, offset + size),
      });
      if (rawEntries.length > MAX_RESOURCE_ENTRIES) return null;
    }
  }

  if (!rawEntries.length) return null;
  let typeNames = new Map();
  let itemNames = new Map();
  const nameTable = rawEntries.find(entry => entry.typeId === 15);
  if (nameTable) {
    ({ typeNames, itemNames } = parseNeNameTable(nameTable.bytes));
  }

  const resources = [];
  for (const entry of rawEntries) {
    if (entry.typeId === 15) continue;
    const resolvedType = typeof entry.typeId === "number"
      ? (typeNames.get(entry.typeId) ?? String(entry.typeId))
      : entry.typeId;
    const resolvedName = typeof entry.typeId === "number" && typeof entry.nameId === "number"
      ? (itemNames.get(`${entry.typeId}:${entry.nameId}`) ?? String(entry.nameId))
      : String(entry.nameId);
    resources.push({
      type: resolvedType,
      name: resolvedName,
      language: "0",
      bytes: trimNeResourceBytes(resolvedType, entry.bytes),
    });
  }
  return resources.length ? { kind: "ne16", resources } : null;
}

function readToyContainer(bytes) {
  if (isReframedItemBytes(bytes)) {
    try {
      const prepared = prepareReframedItemResources(bytes);
      if (prepared?.resources?.length) {
        return {
          kind: "pe32",
          resources: prepared.resources.map(row => ({
            type: String(row.type),
            name: String(row.name),
            language: "1033",
            bytes: row.encoded,
          })),
        };
      }
    } catch {
      return null;
    }
  }
  return readPe32Container(bytes) ?? readNe16Container(bytes);
}

function readWin16IdentityStrings(block) {
  const out = new Map();
  let at = 0;
  for (let index = 0; index < 16 && at < block.length; index++) {
    const len = block[at++];
    if (at + len > block.length) break;
    if (len > 0) {
      out.set(992 + index, windows1252Decoder.decode(block.subarray(at, at + len)));
    }
    at += len;
  }
  return out;
}

function readModuleStrings(resources, kind = "pe32") {
  const row = resources.find(item => String(item.type) === "6" && String(item.name) === "63");
  const bytes = row?.bytes ?? row?.encoded;
  if (!(bytes instanceof Uint8Array) || !bytes.length) return new Map();
  if (kind === "ne16") return readWin16IdentityStrings(bytes);
  try {
    return identityStrings(bytes);
  } catch {
    return new Map();
  }
}

function readNativeItemRecordId(resources) {
  const row = resources.find(item => String(item.type) === "10" && String(item.name) === "1003");
  const bytes = row?.bytes ?? row?.encoded;
  if (!(bytes instanceof Uint8Array) || bytes.length !== 76) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getInt32(0, true) !== 1) return null;
  return view.getInt32(68, true);
}

function validToyItemId(id) {
  return Number.isInteger(id) && ((id >= 10000 && id < 15000) || (id >= 20000 && id <= 32767));
}

function isBreedOnlyResources(resources) {
  const types = new Set(resources.map(row => String(row.type).toUpperCase()));
  if (types.has("SPR") || types.has("FLH") || types.has("BHD")) return false;
  for (const row of resources) {
    if (String(row.type).toUpperCase() !== "LNZ") continue;
    const bytes = row.bytes ?? row.encoded;
    if (!(bytes instanceof Uint8Array)) continue;
    const sections = looseLnzSections(stripNulPadding(bytes), 1);
    const speciesVal = looseInt(sections.get("species")?.[0], 0);
    if ((speciesVal === 1 || speciesVal === 2) && (sections.get("ballz info")?.length ?? 0) >= 67) {
      return true;
    }
  }
  return false;
}

function hasUsableToyContainerResources(parsed) {
  const types = new Set(parsed.resources.map(row => String(row.type).toUpperCase()));
  if (types.has("CLZ")) return false;

  const itemId = readNativeItemRecordId(parsed.resources);
  if (itemId !== null) {
    if (itemId >= 15000 && itemId < 20000) return false;
    if (itemId >= 1 && itemId < 10000 && !types.has("SPR") && !types.has("FLH") && !types.has("BHD")) {
      return false;
    }
    if (validToyItemId(itemId) && (types.has("SPR") || types.has("FLH") || types.has("LNZ") || types.has("BHD"))) {
      return true;
    }
  }

  if (isBreedOnlyResources(parsed.resources)) return false;
  if (types.has("SPR")) return true;
  if (types.has("FLH") && types.has("FLM")) return true;
  if (types.has("LNZ") && types.has("BHD") && types.has("BDT")) return true;
  return false;
}

export function isPetzToyBytes(bytes, fileName = "") {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) return false;
  if (isPetSaveBytes(bytes)) return false;

  const cleanName = typeof fileName === "string" ? fileName.trim() : "";
  if (/\.toy(?:\.json|\.zip)?$/i.test(cleanName)) return true;
  if (NON_TOY_EXTENSION.test(cleanName)) return false;

  const parsed = readToyContainer(bytes);
  if (!parsed) return false;
  return hasUsableToyContainerResources(parsed);
}

// Unit-scale RGBA surface implementing the PosePixels drawing contract without DOM dependencies.
class ToyPixels {
  constructor(width, height, pixelBudget = GIF_LIMITS.pixelBudget) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
    this.words = new Uint32Array(this.data.buffer);
    this.x = 0;
    this.y = 0;
    this.stack = [];
    this.area = 0;
    this.budget = pixelBudget;
  }

  save() {
    this.stack.push(this.x, this.y);
  }

  restore() {
    this.y = this.stack.pop();
    this.x = this.stack.pop();
  }

  translate(x, y) {
    this.x += x;
    this.y += y;
  }

  drawImage({ data, width, height }, x, y, w, h) {
    if (width !== w || height !== h) throw Error("Toy frame layers require unit scale.");
    this.area += width * height;
    if (this.area > this.budget) {
      throw Object.assign(RangeError("This toy draws too many pixels in one frame."), { code: "limits" });
    }
    x = Math.round(x + this.x);
    y = Math.round(y + this.y);
    const stride = this.width;
    const source = new Uint32Array(data.buffer, data.byteOffset, width * height);
    const start = Math.max(0, -x);
    const end = Math.min(width, stride - x);
    const bottom = Math.min(height, this.height - y);
    for (let row = Math.max(0, -y); row < bottom; row++) {
      let from = row * width + start;
      let to = (y + row) * stride + x + start;
      for (let col = start; col < end; col++, from++, to++) {
        if (data[from * 4 + 3]) this.words[to] = source[from];
      }
    }
  }
}

function opaqueBounds(data, width, height) {
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] === 0) continue;
      if (x < left) left = x;
      if (x + 1 > right) right = x + 1;
      if (y < top) top = y;
      if (y + 1 > bottom) bottom = y + 1;
    }
  }
  return left < right ? { left, top, right, bottom } : null;
}

function cropRgba(data, width, box) {
  const outWidth = box.right - box.left;
  const outHeight = box.bottom - box.top;
  const out = new Uint8ClampedArray(outWidth * outHeight * 4);
  const span = outWidth * 4;
  for (let y = 0; y < outHeight; y++) {
    const from = ((box.top + y) * width + box.left) * 4;
    out.set(data.subarray(from, from + span), y * span);
  }
  return out;
}

function compositeToyFrames(shots, {
  background = "transparent",
  color = "#d3e7ff",
  shadow = false,
  padding = FRAME_PADDING,
} = {}) {
  const solidRgb = background === "solid" ? parseHexColor(color) : null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const shot of shots) {
    left = Math.min(left, shot.origin.x);
    top = Math.min(top, shot.origin.y);
    right = Math.max(right, shot.origin.x + shot.width);
    bottom = Math.max(bottom, shot.origin.y + shot.height);
    if (shadow && shot.shadow) {
      left = Math.min(left, Math.floor(shot.shadow.cx - shot.shadow.rx));
      right = Math.max(right, Math.ceil(shot.shadow.cx + shot.shadow.rx) + 1);
      top = Math.min(top, Math.floor(shot.shadow.cy - shot.shadow.ry));
      bottom = Math.max(bottom, Math.ceil(shot.shadow.cy + shot.shadow.ry) + 1);
    }
  }
  left -= padding;
  top -= padding;
  right += padding;
  bottom += padding;
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const blendedShadow = solidRgb ? [
    Math.round((SHADOW_RGB[0] * SHADOW_ALPHA + solidRgb[0] * (255 - SHADOW_ALPHA)) / 255),
    Math.round((SHADOW_RGB[1] * SHADOW_ALPHA + solidRgb[1] * (255 - SHADOW_ALPHA)) / 255),
    Math.round((SHADOW_RGB[2] * SHADOW_ALPHA + solidRgb[2] * (255 - SHADOW_ALPHA)) / 255),
  ] : SHADOW_RGB;

  const frames = shots.map(shot => {
    const out = new Uint8ClampedArray(width * height * 4);
    if (solidRgb) {
      const [r, g, b] = solidRgb;
      for (let at = 0; at < out.length; at += 4) {
        out[at] = r;
        out[at + 1] = g;
        out[at + 2] = b;
        out[at + 3] = 255;
      }
    }
    if (shadow && shot.shadow) {
      const cx = shot.shadow.cx - left;
      const cy = shot.shadow.cy - top;
      const rx = shot.shadow.rx;
      const ry = shot.shadow.ry;
      const yMin = Math.max(0, Math.floor(cy - ry));
      const yMax = Math.min(height - 1, Math.ceil(cy + ry));
      const xMin = Math.max(0, Math.floor(cx - rx));
      const xMax = Math.min(width - 1, Math.ceil(cx + rx));
      const [sr, sg, sb] = blendedShadow;
      for (let y = yMin; y <= yMax; y++) {
        const dy = (y - cy) / ry;
        const dy2 = dy * dy;
        if (dy2 > 1) continue;
        const row = y * width;
        for (let x = xMin; x <= xMax; x++) {
          if (!solidRgb && ((x + y) & 1) !== 0) continue;
          const dx = (x - cx) / rx;
          if (dx * dx + dy2 > 1) continue;
          const at = (row + x) * 4;
          out[at] = sr;
          out[at + 1] = sg;
          out[at + 2] = sb;
          out[at + 3] = 255;
        }
      }
    }
    const dx = shot.origin.x - left;
    const dy = shot.origin.y - top;
    for (let y = 0; y < shot.height; y++) {
      const srcRow = y * shot.width * 4;
      const dstRow = ((y + dy) * width + dx) * 4;
      for (let x = 0; x < shot.width; x++) {
        const s = srcRow + x * 4;
        if (shot.rgba[s + 3] === 0) continue;
        const d = dstRow + x * 4;
        out[d] = shot.rgba[s];
        out[d + 1] = shot.rgba[s + 1];
        out[d + 2] = shot.rgba[s + 2];
        out[d + 3] = shot.rgba[s + 3];
      }
    }
    return out;
  });

  return { width, height, frames };
}

function readBmpPaletteHex(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 40) return null;
  const hasFileHeader = bytes[0] === 0x42 && bytes[1] === 0x4d;
  const base = hasFileHeader ? 14 : 0;
  if (bytes.length < base + 40) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(base, true) !== 40 || view.getUint16(base + 14, true) !== 8) return null;
  const count = view.getUint32(base + 32, true) || 256;
  if (count < 1 || count > 256 || base + 40 + count * 4 > bytes.length) return null;
  const colors = new Array(count);
  for (let i = 0; i < count; i++) {
    const at = base + 40 + i * 4;
    const b = bytes[at].toString(16).padStart(2, "0");
    const g = bytes[at + 1].toString(16).padStart(2, "0");
    const r = bytes[at + 2].toString(16).padStart(2, "0");
    colors[i] = `#${r}${g}${b}`;
  }
  return colors;
}

function formatSequenceLabel(rawName, spriteName, isAway) {
  const clean = String(rawName ?? "").trim() || String(spriteName ?? "").trim() || "Idle";
  const words = clean
    .replace(/_+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(word => /^[A-Z0-9]+$/.test(word) ? word[0] + word.slice(1).toLowerCase() : word);
  const base = words.join(" ") || "Idle";
  if (isAway && !/\baway\b|\bshelf\b/i.test(base)) {
    return `${base} (Shelf)`;
  }
  return base;
}

function slugifyId(text, index) {
  const slug = String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug ? `${slug}-${index}` : `clip-${index}`;
}

// Decode one Petz 5 SPR frame (modes 1..5) to uncropped top-down RGBA.
// Each non-blank frame at frameStart begins with its 32-bit total byte length
// including that length DWORD (43a970, native-texture-sprite-pixels.js).
function decodeSprFrameRgba(bytes, frameStart, width, height, encoding, rgbTable, transparentIndex = TRANSPARENT_INDEX) {
  const totalPixels = width * height;
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  if (encoding === 5 || width <= 0 || height <= 0) return rgba;
  if (frameStart < 0 || frameStart + 4 > bytes.length) {
    throw Error("SPR frame header is out of bounds.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const byteLength = view.getUint32(frameStart, true);
  if (byteLength < 4 || frameStart + byteLength > bytes.length) {
    throw Error("SPR frame payload is truncated.");
  }

  let pos = frameStart + 4;
  const end = frameStart + byteLength;
  let pixel = 0;

  if (encoding === 1) {
    while (pixel < totalPixels && pos < end) {
      const cmd = bytes[pos++];
      const run = Math.min(totalPixels - pixel, (cmd & 0x7f) || 128);
      if (cmd & 0x80) {
        pixel += run;
      } else {
        for (let i = 0; i < run && pos < end; i++, pixel++) {
          const idx = bytes[pos++];
          if (idx === transparentIndex) continue;
          const [r, g, b] = rgbTable[idx];
          const at = pixel * 4;
          rgba[at] = r;
          rgba[at + 1] = g;
          rgba[at + 2] = b;
          rgba[at + 3] = 255;
        }
      }
    }
    return rgba;
  }

  if (encoding === 2) {
    while (pixel < totalPixels && pos < end) {
      const cmd = bytes[pos++];
      const run = Math.min(totalPixels - pixel, (cmd & 0x7f) || 128);
      if (cmd & 0x80) {
        pixel += run;
      } else {
        for (let i = 0; i < run && pos + 2 < end; i++, pixel++) {
          const at = pixel * 4;
          rgba[at] = bytes[pos + 2];
          rgba[at + 1] = bytes[pos + 1];
          rgba[at + 2] = bytes[pos];
          rgba[at + 3] = 255;
          pos += 3;
        }
      }
    }
    return rgba;
  }

  if (encoding === 3) {
    while (pixel < totalPixels && pos < end) {
      const cmd = bytes[pos++];
      const op = cmd >>> 6;
      const run = Math.min(totalPixels - pixel, (cmd & 0x3f) || 64);
      if (op === 0) {
        pixel += run;
      } else {
        const alpha = op * 85;
        for (let i = 0; i < run && pos + 2 < end; i++, pixel++) {
          const at = pixel * 4;
          rgba[at] = bytes[pos + 2];
          rgba[at + 1] = bytes[pos + 1];
          rgba[at + 2] = bytes[pos];
          rgba[at + 3] = alpha;
          pos += 3;
        }
      }
    }
    return rgba;
  }

  if (encoding === 4) {
    while (pixel < totalPixels && pos < end) {
      const cmd = bytes[pos++];
      const run = Math.min(totalPixels - pixel, (cmd & 0x7f) || 128);
      if (cmd & 0x80) {
        if (pos >= end) break;
        const idx = bytes[pos++];
        if (idx !== transparentIndex) {
          const [r, g, b] = rgbTable[idx];
          for (let i = 0; i < run; i++) {
            const at = (pixel + i) * 4;
            rgba[at] = r;
            rgba[at + 1] = g;
            rgba[at + 2] = b;
            rgba[at + 3] = 255;
          }
        }
        pixel += run;
      } else {
        for (let i = 0; i < run && pos < end; i++, pixel++) {
          const idx = bytes[pos++];
          if (idx === transparentIndex) continue;
          const [r, g, b] = rgbTable[idx];
          const at = pixel * 4;
          rgba[at] = r;
          rgba[at + 1] = g;
          rgba[at + 2] = b;
          rgba[at + 3] = 255;
        }
      }
    }
    return rgba;
  }

  throw Error(`Unsupported SPR frame encoding: ${encoding}.`);
}

function cropSpriteShot(x, y, width, height, rgba) {
  const box = width > 0 && height > 0 ? opaqueBounds(rgba, width, height) : null;
  if (!box) {
    return {
      width: 1,
      height: 1,
      rgba: new Uint8ClampedArray(4),
      origin: { x, y },
      shadow: null,
    };
  }
  const outWidth = box.right - box.left;
  const outHeight = box.bottom - box.top;
  const originX = x + box.left;
  const originY = y + box.top;
  return {
    width: outWidth,
    height: outHeight,
    rgba: cropRgba(rgba, width, box),
    origin: { x: originX, y: originY },
    shadow: {
      cx: originX + outWidth / 2,
      cy: originY + outHeight - 2,
      rx: Math.max(12, outWidth * 0.42),
      ry: Math.max(4, Math.min(9, Math.round(outHeight * 0.12))),
    },
  };
}

function decodeSprResource(bytes, spriteName, rgbTable, transparentIndex = TRANSPARENT_INDEX) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 8) {
    throw Error(`SPR resource ${spriteName} is truncated.`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(0, true);
  const base = 4 + count * 4;
  if (count < 1 || count > 512 || base > bytes.length) {
    throw Error(`SPR resource ${spriteName} has an invalid sequence directory.`);
  }
  const isAway = /_away$/i.test(spriteName);
  const sequences = [];

  for (let s = 0; s < count; s++) {
    const at = base + view.getUint32(4 + s * 4, true);
    if (at < base || at >= bytes.length) throw Error(`SPR sequence ${s} in ${spriteName} is out of bounds.`);
    const nameLen = bytes[at];
    const header = nameLen === 0 ? at + 1 : at + 2 + nameLen;
    if (header + 12 > bytes.length || (nameLen !== 0 && bytes[at + 1 + nameLen] !== 0)) {
      throw Error(`SPR sequence ${s} in ${spriteName} has an invalid name header.`);
    }
    const seqName = nameLen === 0 ? "" : windows1252Decoder.decode(bytes.subarray(at + 1, at + 1 + nameLen));
    const frameCount = view.getUint32(header + 4, true);
    const records = header + 8;
    const payloadLengthOffset = records + frameCount * 24;
    if (frameCount < 1 || frameCount > 4096 || payloadLengthOffset + 4 > bytes.length) {
      throw Error(`SPR sequence ${seqName || s} in ${spriteName} has invalid frame records.`);
    }
    const payloadSize = view.getUint32(payloadLengthOffset, true);
    const payloadStart = payloadLengthOffset + 4;
    if (payloadStart + payloadSize > bytes.length) {
      throw Error(`SPR sequence ${seqName || s} in ${spriteName} is truncated.`);
    }

    const shots = new Array(frameCount);
    for (let f = 0; f < frameCount; f++) {
      const rec = records + f * 24;
      const x = view.getInt16(rec, true);
      const y = view.getInt16(rec + 2, true);
      const height = view.getUint16(rec + 8, true);
      const width = view.getUint16(rec + 10, true);
      const relOffset = view.getUint32(rec + 12, true);
      const encoding = view.getUint32(rec + 20, true);
      if (width > GIF_LIMITS.maxSide || height > GIF_LIMITS.maxSide ||
          width * height > GIF_LIMITS.maxOutputPixels || (encoding !== 5 && relOffset > payloadSize)) {
        throw Error(`SPR frame ${f} in ${spriteName} exceeds bounds.`);
      }
      const rgba = decodeSprFrameRgba(bytes, payloadStart + relOffset, width, height, encoding, rgbTable, transparentIndex);
      shots[f] = cropSpriteShot(x, y, width, height, rgba);
    }

    sequences.push({
      rawName: seqName,
      spriteName,
      label: formatSequenceLabel(seqName, spriteName, isAway),
      shots,
    });
  }
  return sequences;
}

// Decode legacy Petz FLH + FLM filmstrip pairs (bottom-up rows, keyed index 253).
function decodeFlhFlmResource(flhBytes, flmBytes, spriteName, rgbTable, transparentIndex = TRANSPARENT_INDEX) {
  if (!(flhBytes instanceof Uint8Array) || !(flmBytes instanceof Uint8Array) || flhBytes.length < 12) {
    throw Error(`Filmstrip ${spriteName} is truncated.`);
  }
  const view = new DataView(flhBytes.buffer, flhBytes.byteOffset, flhBytes.byteLength);
  if (view.getUint32(0, true) !== 101) {
    throw Error(`Filmstrip ${spriteName} has an unsupported FLH version.`);
  }
  const count = view.getUint16(4, true);
  if (count < 1 || count > 4096 || 12 + count * 40 > flhBytes.length) {
    throw Error(`Filmstrip ${spriteName} has an invalid frame count.`);
  }
  const isAway = /_away$/i.test(spriteName);
  const groups = [];
  let current = null;

  for (let i = 0; i < count; i++) {
    const rec = 12 + i * 40;
    const left = view.getInt16(rec, true);
    const top = view.getInt16(rec + 2, true);
    const right = view.getInt16(rec + 4, true);
    const bottom = view.getInt16(rec + 6, true);
    const width = right - left;
    const height = bottom - top;
    if (width < 0 || height < 0 || width > GIF_LIMITS.maxSide || height > GIF_LIMITS.maxSide ||
        width * height > GIF_LIMITS.maxOutputPixels) {
      throw Error(`Filmstrip ${spriteName} frame ${i} has invalid bounds.`);
    }
    const nameSlice = flhBytes.subarray(rec + 16, rec + 32);
    const nul = nameSlice.indexOf(0);
    const name = windows1252Decoder.decode(nul >= 0 ? nameSlice.subarray(0, nul) : nameSlice).trim();
    const flags = view.getUint32(rec + 32, true);
    const offset = view.getUint32(rec + 36, true);
    const stride = (width + 3) & ~3;
    if (width > 0 && height > 0 && offset + stride * height > flmBytes.length) {
      throw Error(`Filmstrip ${spriteName} pixel data is truncated.`);
    }

    const rgba = new Uint8ClampedArray(Math.max(1, width) * Math.max(1, height) * 4);
    if (width > 0 && height > 0) {
      for (let y = 0; y < height; y++) {
        const srcRow = offset + (height - 1 - y) * stride;
        let dst = y * width * 4;
        for (let x = 0; x < width; x++, dst += 4) {
          const idx = flmBytes[srcRow + x];
          if (idx === transparentIndex) continue;
          const [r, g, b] = rgbTable[idx];
          rgba[dst] = r;
          rgba[dst + 1] = g;
          rgba[dst + 2] = b;
          rgba[dst + 3] = 255;
        }
      }
    }

    if (name || !current) {
      current = { rawName: name, shots: [] };
      groups.push(current);
    }
    current.shots.push(cropSpriteShot(left, top, width, height, rgba));
    if (flags & 4) current = null;
  }

  return groups
    .filter(group => group.shots.length > 0)
    .map(group => ({
      rawName: group.rawName,
      spriteName,
      label: formatSequenceLabel(group.rawName, spriteName, isAway),
      shots: group.shots,
    }));
}

function cloneShot(shot) {
  return {
    width: shot.width,
    height: shot.height,
    rgba: shot.rgba.slice(),
    origin: { x: shot.origin.x, y: shot.origin.y },
    shadow: shot.shadow ? { ...shot.shadow } : null,
  };
}

function create2dToySession({
  petId,
  name,
  breedName,
  sequences,
  decodeWithPalette = null,
  notices,
}) {
  function disambiguateSequences(rawList) {
    const seenLabels = new Map();
    return rawList.map((seq, index) => {
      const count = (seenLabels.get(seq.label) ?? 0) + 1;
      seenLabels.set(seq.label, count);
      const label = count > 1 ? `${seq.label} (${seq.spriteName})` : seq.label;
      return {
        id: slugifyId(label, index),
        label,
        rawName: seq.rawName ?? "",
        isAway: /_away$/i.test(seq.spriteName ?? ""),
        shots: seq.shots,
      };
    });
  }

  const disambiguated = disambiguateSequences(sequences);
  const paletteSequenceCache = new Map();

  const clips = disambiguated.map((seq, clip) => ({
    clip,
    frames: seq.shots.length,
    label: seq.label,
  }));
  const presets = disambiguated.map((seq, clip) => ({
    id: seq.id,
    label: seq.label,
    clip,
  }));

  const session = {
    petId,
    game: "petz",
    kind: "toy",
    is3d: false,
    supportsHex: false,
    supportsClothes: false,
    supportsItemPalette: true,
    supportsAddballzPalette: false,
    name,
    species: "petz toy",
    breedName,
    headShot: null,
    presets,
    clips,
    lastRender: null,
    get notices() {
      return [...notices];
    },
    get textureNames() {
      return [];
    },
    get missingTextures() {
      return [];
    },
    standingLoops() {
      return new Set();
    },
    async render(options = {}) {
      const {
        clip = 0,
        start = 0,
        end,
        motion = "still",
        background = "transparent",
        color = "#d3e7ff",
        shadow = false,
        raw = true,
        maxFrames = GIF_LIMITS.maxFrames,
      } = options ?? {};

      let activeList = disambiguated;
      if (decodeWithPalette && Array.isArray(options?.itemPaletteHex) && options.itemPaletteHex.length >= 256) {
        const cacheKey = typeof options.itemPaletteId === "string" && options.itemPaletteId
          ? options.itemPaletteId
          : options.itemPaletteHex.slice(10, 26).join("");
        if (!paletteSequenceCache.has(cacheKey)) {
          const decoded = decodeWithPalette(options.itemPaletteHex);
          if (decoded.length) {
            paletteSequenceCache.set(cacheKey, disambiguateSequences(decoded));
          }
        }
        activeList = paletteSequenceCache.get(cacheKey) ?? disambiguated;
      }

      const clipIndex = Number.isInteger(clip) && clip >= 0 && clip < activeList.length ? clip : 0;
      const sequence = activeList[clipIndex];
      const schedule = buildFrameSchedule({
        clipFrames: sequence.shots.length,
        start,
        end: end ?? sequence.shots.length,
        motion,
        baseYaw: 0,
        pitch: 0,
        roll: 0,
        maxFrames,
      });

      const shots = schedule.steps.map(step => cloneShot(sequence.shots[step.frame]));
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const shot of shots) {
        left = Math.min(left, shot.origin.x);
        top = Math.min(top, shot.origin.y);
        right = Math.max(right, shot.origin.x + shot.width);
        bottom = Math.max(bottom, shot.origin.y + shot.height);
      }
      const bounds = { left, top, right, bottom };
      const rawResult = {
        shots,
        bounds,
        width: Math.max(1, right - left),
        height: Math.max(1, bottom - top),
        frameCount: shots.length,
        cycles: schedule.cycles,
        truncated: schedule.truncated,
        notices: [...notices],
      };
      session.lastRender = rawResult;

      if (!raw) {
        const composited = compositeToyFrames(shots, { background, color, shadow });
        return {
          width: composited.width,
          height: composited.height,
          frames: composited.frames,
          frameCount: composited.frames.length,
          cycles: schedule.cycles,
          truncated: schedule.truncated,
          transparent: background !== "solid",
          notices: [...notices],
        };
      }
      return rawResult;
    },
    renderConnectedFrame({
      stepIndex = 0,
      clip = null,
      socket = "mouth",
      itemPaletteHex = null,
      itemPaletteId = "",
    } = {}) {
      let activeList = disambiguated;
      if (decodeWithPalette && Array.isArray(itemPaletteHex) && itemPaletteHex.length >= 256) {
        const cacheKey = typeof itemPaletteId === "string" && itemPaletteId
          ? itemPaletteId
          : itemPaletteHex.slice(10, 26).join("");
        if (!paletteSequenceCache.has(cacheKey)) {
          const decoded = decodeWithPalette(itemPaletteHex);
          if (decoded.length) {
            paletteSequenceCache.set(cacheKey, disambiguateSequences(decoded));
          }
        }
        activeList = paletteSequenceCache.get(cacheKey) ?? disambiguated;
      }

      let clipIndex = Number.isInteger(clip) && clip >= 0 && clip < activeList.length ? clip : -1;
      if (clipIndex < 0) {
        const patterns = socket === "floor-front"
          ? [/^(?:full|eat|drink|used)/i, /^(?:rest|idle|normal|sit)/i]
          : socket === "ride"
            ? [/^(?:rest|occupied|used|idle|normal)/i]
            : socket === "prop"
              ? [/^(?:used|play|roll|spin|bounce|anim)/i, /^(?:grabbed|held|rest|idle)/i]
              : [/^(?:grabbed|chew|carried|held|tug)/i, /^(?:used|play|active|anim)/i, /^(?:rest|idle|normal|full)/i];
        for (const pattern of patterns) {
          const found = activeList.findIndex(seq => !seq.isAway && pattern.test(`${seq.rawName} ${seq.label}`));
          if (found >= 0) {
            clipIndex = found;
            break;
          }
        }
        if (clipIndex < 0) {
          const firstNonAway = activeList.findIndex(seq => !seq.isAway);
          clipIndex = firstNonAway >= 0 ? firstNonAway : 0;
        }
      }

      const sequence = activeList[clipIndex] ?? activeList[0];
      const count = sequence.shots.length;
      const frameIdx = ((Math.trunc(stepIndex) % count) + count) % count;
      const shot = sequence.shots[frameIdx];
      let grabX = Math.trunc(shot.width / 2);
      let grabY = Math.trunc(shot.height / 2);
      if (socket === "mouth") {
        grabY = Math.min(Math.max(0, shot.height - 1), 10);
      } else if (socket === "suckle") {
        grabY = Math.min(Math.max(0, shot.height - 1), 6);
      } else if (socket === "floor-front") {
        grabY = Math.trunc(shot.height * 0.42);
      } else if (socket === "ride") {
        grabY = Math.trunc(shot.height * 0.58);
      }
      return {
        width: shot.width,
        height: shot.height,
        rgba: shot.rgba,
        grabX,
        grabY,
      };
    },
    dispose() {
      paletteSequenceCache.clear();
      session.lastRender = null;
    },
  };
  return session;
}

// Read both retail 0xc66/0xd70 v14/v15 BHDs (via ballz-animations.js) and
// compact v14/v15 synthetic BHDs whose frame table starts right after groupEnds.
function readToyBhdDirectory(bytes) {
  try {
    return readBallzDirectory(bytes);
  } catch (primaryError) {
    if (!(bytes instanceof Uint8Array) || bytes.length < 44) throw primaryError;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const frameTableOffset = view.getUint16(0, true);
    const fixedFrameHeaderSize = view.getUint16(2, true);
    const version = view.getUint16(4, true);
    const ballCount = view.getUint16(6, true);
    if ((version !== 14 && version !== 15) || fixedFrameHeaderSize !== 14 || ballCount < 1 || ballCount > 256) {
      throw primaryError;
    }
    const groupCountOffset = 38 + ballCount * 2;
    if (groupCountOffset + 2 > bytes.length || frameTableOffset > bytes.length) throw primaryError;
    const groupCount = view.getUint16(groupCountOffset, true);
    const groupEndsOffset = groupCountOffset + 2;
    if (groupCount < 1 || groupCount > 500 || groupEndsOffset + groupCount * 2 > frameTableOffset) {
      throw primaryError;
    }
    const groupEnds = new Uint16Array(groupCount);
    let previous = 0;
    for (let i = 0; i < groupCount; i++) {
      const end = view.getUint16(groupEndsOffset + i * 2, true);
      if (end < previous) throw primaryError;
      groupEnds[i] = end;
      previous = end;
    }
    const frameCount = previous;
    if (frameTableOffset + frameCount * 4 > bytes.length) throw primaryError;
    const bounds = new Int16Array(6);
    for (let i = 0; i < 6; i++) bounds[i] = view.getInt16(20 + i * 2, true);
    const sizes = new Int16Array(ballCount);
    for (let i = 0; i < ballCount; i++) sizes[i] = view.getInt16(38 + i * 2, true);
    const frameOffsets = new Uint32Array(frameCount);
    for (let i = 0; i < frameCount; i++) {
      frameOffsets[i] = view.getUint32(frameTableOffset + i * 4, true);
    }
    const groups = new Array(groupCount);
    let first = 0;
    for (let i = 0; i < groupCount; i++) {
      const end = groupEnds[i];
      groups[i] = { first, count: end - first, offsets: frameOffsets.slice(first, end) };
      first = end;
    }
    return {
      version,
      ballCount,
      frameCount,
      groupCount,
      frameTableOffset,
      fixedFrameHeaderSize,
      bounds,
      sizes,
      groupEnds,
      frameOffsets,
      groups,
    };
  }
}

function readToyClipFrames(bdtBytes, directory, clipIndex) {
  const { ballCount } = directory;
  try {
    const decoded = readBallzAnimationFrames(bdtBytes, directory, clipIndex);
    return decoded.frames.map(frame => ({
      points: Array.from({ length: ballCount }, (_, b) => [
        frame.positions[3 * b],
        frame.positions[3 * b + 1],
        frame.positions[3 * b + 2],
      ]),
      rotations: Array.from({ length: ballCount }, (_, b) => (frame.rotations ? [
        frame.rotations[3 * b],
        frame.rotations[3 * b + 1],
        frame.rotations[3 * b + 2],
      ] : [0, 0, 0])),
      changes: frame.sizeChanges.map(([ball, delta]) => ({ ball, delta })),
    }));
  } catch (primaryError) {
    const group = directory.groups?.[clipIndex];
    if (!group?.offsets?.length) throw primaryError;
    return Array.from(group.offsets, offset => {
      const raw = decodeRawBallFrame(bdtBytes, offset, ballCount);
      return {
        points: raw.points,
        rotations: raw.rotations,
        changes: raw.sizeChanges,
      };
    });
  }
}

function numbersInRow(line, section) {
  return Array.from(lnzNumberTokens(line, section), match => Number(match[0]));
}

function looseInt(line, fallback = 0) {
  if (typeof line !== "string") return fallback;
  const value = numbersInRow(line)[0];
  return value !== undefined && Number.isFinite(value) ? clampInt32(value) : fallback;
}

// Resolve an LNZ definition and any [Default Linez File] chain with MSVCRT variation seeding.
function resolveLnzChain(startStem, lnzMap, seed = 1) {
  const merged = new Map();
  const headers = new Map();
  const order = [];
  const visited = new Set();
  let currentKey = String(startStem ?? "").trim().split(/[\\/]/).pop().replace(/\.lnz$/i, "").toUpperCase();

  while (currentKey && !visited.has(currentKey)) {
    visited.add(currentKey);
    const bytes = lnzMap.get(currentKey);
    if (!(bytes instanceof Uint8Array)) break;

    const fileSections = new Map();
    const fileHeaders = new Map();
    const variation = createLnzVariationState(seed);
    const text = decodeWindows1252Text(bytes);
    let activeRows = null;

    for (const raw of text.split(/\r\n|\r|\n/)) {
      if (!/[^ \t]/.test(raw)) {
        activeRows = null;
        variation.reset();
        continue;
      }
      const line = raw.split(/;|\/\//, 1)[0].replace(/^[ \t]+|[ \t]+$/g, "");
      if (!line) continue;
      const heading = /^\[([^\]]+)\]/.exec(line);
      if (heading) {
        const rawTitle = heading[1].trim();
        const lower = rawTitle.toLowerCase();
        activeRows = null;
        if (!fileSections.has(lower)) {
          activeRows = [];
          fileSections.set(lower, activeRows);
          fileHeaders.set(lower, rawTitle);
        }
        variation.reset();
      } else if (line.startsWith("#")) {
        variation.directive(line);
      } else if (activeRows !== null && variation.active()) {
        activeRows.push(line);
      }
    }

    let nextParent = null;
    for (const [lower, rows] of fileSections) {
      if (lower === "default linez file") {
        if (!nextParent && rows[0]) nextParent = rows[0];
        continue;
      }
      if (!merged.has(lower)) {
        merged.set(lower, rows);
        headers.set(lower, fileHeaders.get(lower) ?? lower);
        order.push(lower);
      }
    }

    if (!nextParent) break;
    currentKey = nextParent.trim().split(/[\\/]/).pop().replace(/\.lnz$/i, "").toUpperCase();
  }

  return { sections: merged, headers, order };
}

function serializeResolvedLnz({ sections, headers, order }, extraSections = []) {
  const chunks = [];
  const emitted = new Set();
  for (const lower of order) {
    const rows = sections.get(lower);
    if (!rows) continue;
    emitted.add(lower);
    const title = headers.get(lower) ?? lower;
    chunks.push(`[${title}]\r\n${rows.join("\r\n")}\r\n`);
  }
  for (const [title, rows] of extraSections) {
    const lower = title.toLowerCase();
    if (emitted.has(lower) || !rows?.length) continue;
    chunks.push(`[${title}]\r\n${rows.join("\r\n")}\r\n`);
  }
  return chunks.join("\r\n");
}

function remapToyTextureTile(source, color, palette) {
  const colors = paletteRgbTable(palette);
  const data = new Uint8ClampedArray(source.indices.length * 4);
  const offset = (color - 10) * 256;
  for (let pixel = 0; pixel < source.indices.length; pixel++) {
    const mapped = source.remaps[offset + source.indices[pixel]];
    const [r, g, b] = colors[mapped];
    const at = pixel * 4;
    data[at] = r;
    data[at + 1] = g;
    data[at + 2] = b;
    data[at + 3] = mapped === source.transparentIndex ? 0 : 255;
  }
  return { data, width: source.width, height: source.height };
}

function poseBounds(body) {
  const points = body.frames[0];
  const radii = body.frameRadii?.[0];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  let originLeft = Infinity, originRight = -Infinity, originBottom = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const ball = body.balls[i];
    if (!ball.visible) continue;
    if (i >= body.baseBallCount && ball.addGroup !== 0) continue;
    const [x, y] = points[i];
    const baseR = ball.radius;
    const r = Math.max(baseR, radii?.[i] ?? baseR);
    if (x - r < left) left = x - r;
    if (x + r > right) right = x + r;
    if (y - r < top) top = y - r;
    if (y + r > bottom) bottom = y + r;
    if (x - baseR < originLeft) originLeft = x - baseR;
    if (x + baseR > originRight) originRight = x + baseR;
    if (y + baseR > originBottom) originBottom = y + baseR;
  }
  return { left, right, top, bottom, originLeft, originRight, originBottom };
}

// Assemble a loose 3D ballz toy model supporting arbitrary BHD ball counts (1..256).
function build3dToyPreparedClip({ sections, directory, rawClipFrames, bitmapsMap, palette }) {
  const count = directory.ballCount;
  const sizes = Array.from(directory.sizes, value => Number(value));
  const frames = rawClipFrames.slice(0, 256);
  const rows = name => sections.get(name) ?? [];

  const textures = previewTextureList(sections, { looseTextures: true, loose: true });
  const textureCount = textures.length;
  const clampTexture = idx => (!Number.isInteger(idx) || idx < -1 || idx >= textureCount ? -1 : idx);
  const ballColorIndex = val => (val < 0 || val >= 256 ? looseColorTableIndex(val, palette.length) : nativeDefinitionColor(val));
  const resolveColor = (val, allowNone = false) => {
    if (allowNone && val === -1) return null;
    return palette[ballColorIndex(val)] ?? palette[0];
  };
  const resolveOutlineColor = (val, mode) => {
    if (val === -1) return mode !== -1 && mode !== -3 ? palette[0] : null;
    if (val < 0 || val >= 256) {
      return mode !== -1 && mode !== -3 ? palette[looseColorTableIndex(val, palette.length)] : null;
    }
    return resolveColor(val, true);
  };
  const normalizeOutline = mode => (mode === -4 ? -1 : mode < -4 ? 1 : mode);

  const rawBallRows = rows("ballz info");
  const baseBallValues = Array.from({ length: count }, (_, i) => {
    const line = rawBallRows[i];
    if (line === undefined) return [...BALLZ_INFO_DEFAULTS];
    const parsed = numbersInRow(line);
    return BALLZ_INFO_DEFAULTS.map((fallback, col) => (col < parsed.length ? clampInt32(parsed[col]) : fallback));
  });

  const rawAddRows = rows("add ball").slice(0, Math.max(0, 512 - count));
  const addBallValues = rawAddRows.map(line => {
    const parsed = numbersInRow(line);
    return ADD_BALL_DEFAULTS.map((fallback, col) => (col < parsed.length ? clampInt32(parsed[col]) : fallback));
  });

  // Flatten chained added-ball parents before applying [Add Ball Override].
  for (let i = 0; i < addBallValues.length; i++) {
    const row = addBallValues[i];
    if (row[0] >= count && row[0] < count + i) {
      const parent = addBallValues[row[0] - count];
      row[0] = parent[0];
      row[1] = (row[1] + parent[1]) | 0;
      row[2] = (row[2] + parent[2]) | 0;
      row[3] = (row[3] + parent[3]) | 0;
    }
  }

  for (const line of rows("color info override")) {
    const parsed = numbersInRow(line);
    if (parsed.length < 2) continue;
    const index = clampInt32(parsed[0]);
    const color = overrideColorIndex(clampInt32(parsed[1]));
    const tex = parsed.length >= 4 ? clampInt32(parsed[3]) : undefined;
    if (index >= 0 && index < count) {
      baseBallValues[index][0] = color;
      if (tex !== undefined && tex >= -1) baseBallValues[index][7] = tex;
    } else if (index >= count && index < count + addBallValues.length) {
      addBallValues[index - count][4] = color;
      if (tex !== undefined && tex >= -1) addBallValues[index - count][13] = tex;
    }
  }

  for (const line of rows("outline color override")) {
    const parsed = numbersInRow(line);
    if (parsed.length < 2) continue;
    const index = clampInt32(parsed[0]);
    const outlineColor = clampInt32(parsed[1]);
    if (index >= 0 && index < count) baseBallValues[index][1] = outlineColor;
    else if (index >= count && index < count + addBallValues.length) addBallValues[index - count][5] = outlineColor;
  }

  for (const line of rows("fuzz override")) {
    const parsed = numbersInRow(line);
    if (parsed.length < 2) continue;
    const index = clampInt32(parsed[0]);
    const fuzz = clampInt32(parsed[1]);
    if (index >= 0 && index < count) baseBallValues[index][3] = fuzz;
    else if (index >= count && index < count + addBallValues.length) addBallValues[index - count][7] = fuzz;
  }

  for (const line of rows("add ball override")) {
    const parsed = numbersInRow(line);
    if (parsed.length < 4) continue;
    const index = clampInt32(parsed[0]);
    if (index >= count && index < count + addBallValues.length) {
      const target = addBallValues[index - count];
      target[1] = clampInt32(parsed[1]);
      target[2] = clampInt32(parsed[2]);
      target[3] = clampInt32(parsed[3]);
    }
  }

  const sizeOffsets = baseBallValues.map(row => clampInt16(row[5]));
  const overrides = [];
  for (const line of rows("ball size override").slice(0, 512)) {
    const parsed = numbersInRow(line);
    if (parsed.length < 2) continue;
    const ball = clampInt32(parsed[0]);
    const size = clampInt32(parsed[1]);
    if (ball >= 0 && ball < count + addBallValues.length) {
      overrides.push({ ball, size });
      if (ball < count) sizeOffsets[ball] = clampInt16(size);
      else addBallValues[ball - count][10] = size;
    }
  }

  const balls = baseBallValues.map((row, idx) => {
    const outline = normalizeOutline(row[4]);
    const outOfRange = row[0] < 0 || row[0] >= 256;
    const texture = outOfRange ? -1 : clampTexture(row[7]);
    return {
      radius: Math.max(0, (sizes[idx] + sizeOffsets[idx]) / 2),
      color: resolveColor(row[0]),
      colorIndex: ballColorIndex(Math.trunc(row[0])),
      outlineColor: resolveOutlineColor(row[1], row[4]),
      fuzz: row[3],
      outline,
      texture,
      visible: true,
      omitted: false,
      parent: null,
    };
  });

  for (const row of addBallValues) {
    let parent = row[0];
    let offset = [clampInt16(row[1]), clampInt16(row[2]), clampInt16(row[3])];
    let invalidParent = false;
    if (parent < 0 || parent >= balls.length) {
      parent = 0;
      offset = [0, 0, 0];
      invalidParent = true;
    } else if (parent >= count) {
      const prev = balls[parent];
      parent = prev.parent;
      offset = offset.map((val, axis) => clampInt16((val + prev.offset[axis]) | 0));
    }
    const reference = row[14] >= 0 && row[14] < count ? row[14] : null;
    const diameter = row[10] + (reference !== null ? balls[reference].radius * 2 : 0);
    const outline = normalizeOutline(row[9]);
    const outOfRange = row[4] < 0 || row[4] >= 256;
    const texture = outOfRange ? -1 : clampTexture(row[13]);
    const addGroup = row[12] !== 0 ? 1 : 0;
    balls.push({
      radius: Math.max(0, diameter / 2),
      sizeValue: row[10],
      color: resolveColor(row[4]),
      colorIndex: ballColorIndex(Math.trunc(row[4])),
      outlineColor: resolveOutlineColor(row[5], row[9]),
      fuzz: row[7],
      outline,
      texture,
      visible: !invalidParent && addGroup === 0,
      omitted: invalidParent,
      parent,
      offset,
      addGroup,
      sizeReference: reference,
    });
  }

  for (const line of rows("omissions")) {
    const parsed = numbersInRow(line);
    if (!parsed.length) continue;
    const id = clampInt32(parsed[0]);
    if (id >= 0 && id < balls.length) {
      balls[id].visible = false;
      balls[id].omitted = true;
    }
  }

  const noRotateRows = rows("no texture rotate");
  for (let i = 0; i < noRotateRows.length; i++) {
    const ball = Number.parseInt(noRotateRows[i], 10) || 0;
    if (i === 0 && ball === -1) {
      for (const item of balls) item.noTextureRotate = true;
      break;
    }
    if (ball >= 0 && ball < balls.length) balls[ball].noTextureRotate = true;
  }

  const beforeRows = sections.has("draw linez before ballz") ? rows("draw linez before ballz") : ["1"];
  const defaultDrawAfter = (beforeRows.length ? looseInt(beforeRows[0], 1) : 1) === 0;
  const thicknessRow = rows("default linez thickness")[0];
  const defaultThickness = thicknessRow !== undefined ? (Number.parseInt(thicknessRow, 10) || 0) : 100;

  const allLines = [];
  for (const line of rows("linez")) {
    if (allLines.length >= 512) break;
    const parsed = numbersInRow(line);
    if (parsed.length < 2) continue;
    let row = parsed.map(clampInt32);
    const defaults = [0, 0, 0, -1, 244, 244, defaultThickness, defaultThickness];
    if (row.length < 8) row = [...row, ...defaults.slice(row.length)];
    const [start, end] = row;
    if (start < 0 || end < 0 || start >= balls.length || end >= balls.length ||
        balls[start].omitted || balls[end].omitted) {
      continue;
    }
    const fill = row[3] < -1 ? -2 : row[3];
    const textureBall = fill === -1 ? start : fill === -2 ? end : null;
    let drawAfter = defaultDrawAfter;
    if (row.length > 9 && row[9] !== -1) drawAfter = row[9] !== 0;
    const hiddenOutline = row.length > 8 && ![-2, -1, 0, 1].includes(row[8]);
    allLines.push({
      start,
      end,
      fuzz: row[2],
      color: textureBall !== null ? balls[textureBall].color : resolveColor(fill),
      textureBall,
      colorIndex: textureBall !== null ? fill : ballColorIndex(Math.trunc(fill)),
      leftColor: resolveColor(row[4] < -1 ? -1 : row[4], true),
      rightColor: resolveColor(row[5] < -1 ? -1 : row[5], true),
      startWidth: hiddenOutline ? 0 : Math.max(0, row[6]) / 100,
      endWidth: hiddenOutline ? 0 : Math.max(0, row[7]) / 100,
      drawAfter,
      extra: hiddenOutline ? [-1] : row.slice(8),
    });
  }

  const allWhiskers = [];
  for (const line of rows("whiskers").slice(0, 16)) {
    const parsed = numbersInRow(line);
    if (parsed.length < 2) continue;
    const start = clampInt32(parsed[0]);
    const end = clampInt32(parsed[1]);
    if (start === end) break;
    if (start >= 0 && start < balls.length && end >= 0 && end < balls.length) {
      allWhiskers.push({ start, end });
      balls[end].whiskerTip = true;
    }
  }

  const allPaintballs = [];
  for (const line of rows("paint ballz").slice(0, 4096)) {
    const parsed = numbersInRow(line, "paint ballz");
    if (parsed.length < 6 || !parsed.slice(0, 12).every(Number.isFinite)) continue;
    const row = PAINT_BALL_DEFAULTS.map((fallback, col) => {
      if (col >= parsed.length) return fallback;
      return col >= 2 && col < 5 ? parsed[col] : clampInt32(parsed[col]);
    });
    const ball = row[0];
    if (ball < 0 || ball >= balls.length) continue;
    const len = Math.hypot(row[2], row[3], row[4]);
    if (len === 0 || !Number.isFinite(len)) continue;
    let [fill, edge, fuzz, outline, group, texture] = row.slice(5, 11);
    const rawFill = fill;
    texture = clampTexture(texture);
    if (fill < 0 || fill > 255) {
      const mapped = looseColorTableIndex(fill, palette.length);
      fill = mapped === 0 && palette.length > 245 ? 245 : mapped;
      texture = -1;
    }
    if (edge < -1) edge = -1;
    if (outline < -4) outline = -4;
    if (group >= 15) group = -1;
    allPaintballs.push({
      ball,
      sizePercent: row[1],
      direction: row.slice(2, 5),
      colorIndex: fill,
      color: resolveColor(rawFill),
      outlineColorIndex: edge,
      outlineColor: [-1, -3, -4].includes(outline) ? null : resolveColor(edge, true),
      fuzz,
      outline,
      colorGroup: group,
      texture,
      project: parsed.length >= 12 ? row[11] !== 0 : true,
    });
  }

  const moves = [];
  for (const line of rows("move").slice(0, 512)) {
    const parsed = numbersInRow(line);
    if (parsed.length < 4) continue;
    const target = clampInt32(parsed[0]);
    const reference = parsed.length >= 5 ? clampInt32(parsed[4]) : target;
    if (target >= 0 && target < count && reference >= 0 && reference < count) {
      moves.push({
        target,
        reference,
        offset: [clampInt16(parsed[1]), clampInt16(parsed[2]), clampInt16(parsed[3])],
      });
    }
  }

  const projections = [];
  for (const line of rows("project ball").slice(0, 512)) {
    const parsed = numbersInRow(line);
    if (parsed.length < 3) continue;
    const anchor = clampInt32(parsed[0]);
    const target = clampInt32(parsed[1]);
    const percent = clampInt32(parsed[2]);
    if (anchor >= 0 && anchor < balls.length && target >= 0 && target < balls.length) {
      projections.push({ anchor, target, percent });
    }
  }

  const scaleRows = rows("default scales");
  const scales = scaleRows.length
    ? { points: looseInt(scaleRows[0], 100), balls: scaleRows.length >= 2 ? looseInt(scaleRows[1], 130) : 130 }
    : { points: 100, balls: 130 };
  const smallRows = rows("draw small balls");
  const drawSmallBalls = smallRows.length ? looseInt(smallRows[0], 1) !== 0 : true;

  const keyBallRows = rows("key balls");
  const keySlot = idx => {
    if (keyBallRows.length <= idx) return -1;
    const val = looseInt(keyBallRows[idx], -1);
    return val >= -1 && val < count ? val : -1;
  };
  const contrast = Number.parseInt(rows("z shade slope")[0] ?? "0", 10) || 0;

  const missingTextureIndices = new Set();
  for (let i = 0; i < textures.length; i++) {
    const texName = textures[i].name;
    if (!texName || !(bitmapsMap.get(texName) instanceof Uint8Array)) {
      missingTextureIndices.add(i);
    }
  }
  const missingTextureNames = [...new Set(
    [...missingTextureIndices].map(i => textures[i].name).filter(Boolean),
  )];
  if (missingTextureIndices.size) {
    for (const ball of balls) {
      if (missingTextureIndices.has(ball.texture)) ball.texture = -1;
    }
    for (const mark of allPaintballs) {
      if (missingTextureIndices.has(mark.texture)) mark.texture = -1;
    }
  }

  const splitConnections = list => {
    const baseList = [];
    const addedList = [];
    const positions = [];
    list.forEach((item, index) => {
      if (item.start < count && item.end < count) baseList.push(item);
      else {
        addedList.push(item);
        positions.push(index);
      }
    });
    return [baseList, addedList, positions[0] < baseList.length ? positions : undefined];
  };

  const [lines, addedLines, linePositions] = splitConnections(allLines);
  const [whiskers, addedWhiskers, whiskerPositions] = splitConnections(allWhiskers);

  const rawPoints = frames.map(frame => frame.points.map(pt => [clampInt16(pt[0]), clampInt16(pt[1]), clampInt16(pt[2])]));
  const baseModel = {
    baseBallCount: count,
    species: "toy",
    balls: balls.slice(0, count),
    lines,
    whiskers,
    paintballs: allPaintballs.filter(mark => mark.ball < count),
    frames: rawPoints.map(frame => frame.map(pt => [...pt])),
    rawFrames: rawPoints,
    frameRotations: frames.map(frame => frame.rotations.map(rot => [...rot])),
    palette,
    scales,
    sizing: {
      baseSizes: sizes,
      sizeOffsets,
      drawSmallBalls,
      overrides,
      thinFat: [],
      changes: frames.map(frame => frame.changes),
    },
    moves,
    projections,
    shading: {
      referenceBalls: [keySlot(1), keySlot(8)],
      contrast: clampInt32(contrast),
    },
    attachments: {
      balls: balls.slice(count),
      lines: addedLines,
      ...(linePositions ? { linePositions } : {}),
      whiskers: addedWhiskers,
      ...(whiskerPositions ? { whiskerPositions } : {}),
      paintballs: allPaintballs.filter(mark => mark.ball >= count),
    },
  };

  const requests = previewTextureRequests(baseModel, textureCount, { loose: true });
  const bitmapLists = new Map();
  for (const [name, bytes] of bitmapsMap) {
    if (bytes instanceof Uint8Array) bitmapLists.set(name, [bytes]);
  }
  const rawSources = previewTextureSources(requests, textures, bitmapLists, palette);
  const textureSources = new Map();
  for (const [index, tile] of rawSources) {
    textureSources.set(index, {
      width: tile.width,
      height: tile.height,
      indices: tile.indices,
      remaps: tile.remaps,
      transparentIndex: null,
    });
  }

  const preparedClip = prepareBodyModel(baseModel, {
    attachments: true,
    projections: true,
    moves: true,
    sizes: true,
    scales: true,
    retainUnscaledFrames: true,
    allowInactiveProjections: true,
  });

  return { preparedClip, textureSources, missingTextureNames };
}

function frameHasVisibleGeometry(preparedClip, frameIdx) {
  const radii = preparedClip.frameRadii?.[frameIdx];
  for (let i = 0; i < preparedClip.balls.length; i++) {
    const ball = preparedClip.balls[i];
    if (!ball?.visible) continue;
    if (i >= preparedClip.baseBallCount && ball.addGroup !== 0) continue;
    const r = radii ? radii[i] : ball.radius;
    if (r > 0) return true;
  }
  return false;
}

function visibleFrameIndices(preparedClip) {
  const total = preparedClip.unscaledFrames?.length ?? 0;
  const indices = [];
  for (let f = 0; f < total; f++) {
    if (frameHasVisibleGeometry(preparedClip, f)) indices.push(f);
  }
  return indices;
}

function render3dToyClip({ preparedClip, textureSources, partPalettes = null, headShot, options = {} }) {
  const visibleFrames = visibleFrameIndices(preparedClip);
  if (!visibleFrames.length) {
    throw Error("This toy animation frame has no visible balls.");
  }

  const {
    start = 0,
    end = preparedClip.unscaledFrames.length,
    view = "portrait",
    yaw = null,
    pitch = null,
    roll = null,
    motion = "still",
    background = "transparent",
    color = "#d3e7ff",
    shadow = false,
    raw = true,
    maxFrames = GIF_LIMITS.maxFrames,
    maxSide = GIF_LIMITS.maxSide,
    pixelBudget = GIF_LIMITS.pixelBudget,
  } = options;

  const isPortrait = view === "portrait";
  const preset = VIEW_PRESETS[view] ?? null;
  const fallbackRot = headShot?.actorRotation ?? DEFAULT_TOY_HEAD_SHOT.actorRotation;
  const clampTurn = v => Math.max(-128, Math.min(128, Math.round(Number(v) || 0)));
  const baseYaw = yaw !== null && yaw !== undefined ? clampTurn(yaw) : (isPortrait ? fallbackRot.yaw : (preset?.yaw ?? 0));
  const basePitch = pitch !== null && pitch !== undefined ? clampTurn(pitch) : (isPortrait ? fallbackRot.pitch : (preset?.pitch ?? 0));
  const baseRoll = roll !== null && roll !== undefined ? clampTurn(roll) : (isPortrait ? fallbackRot.roll : (preset?.roll ?? 0));
  const baseTilt = options.tilt !== null && options.tilt !== undefined
    ? clampTurn(options.tilt)
    : (isPortrait ? clampTurn(fallbackRot.tilt ?? 0) : 0);

  const schedule = buildFrameSchedule({
    clipFrames: preparedClip.unscaledFrames.length,
    start,
    end,
    motion,
    baseYaw,
    pitch: basePitch,
    roll: baseRoll,
    maxFrames,
  });

  const singleFullClipSample =
    schedule.steps.length === 1 &&
    start === 0 &&
    (options.end === undefined || options.end >= preparedClip.unscaledFrames.length);
  const fallbackVisibleFrame = visibleFrames[Math.floor(visibleFrames.length / 2)];

  const pointScale = preparedClip.scaleStats?.points ?? 256;
  const random = new NativeRandom(1);
  const surfaces = new NativeSurfaceLookups(() => random.next()).forPort(true);
  const pixels = new Map();
  const textureHistory = { balls: [], paint: [] };
  let shadingState;

  const rawShots = schedule.steps.map(step => {
    const frameIdx = singleFullClipSample && !frameHasVisibleGeometry(preparedClip, step.frame)
      ? fallbackVisibleFrame
      : step.frame;
    if (!frameHasVisibleGeometry(preparedClip, frameIdx)) {
      return {
        empty: true,
        hadGeometry: false,
        width: 1,
        height: 1,
        rgba: new Uint8ClampedArray(4),
        origin: { x: 0, y: 0 },
        shadow: null,
      };
    }

    const actorRotations = [{ yaw: clampTurn(step.yaw), pitch: clampTurn(step.pitch), roll: clampTurn(step.roll), tilt: baseTilt }];
    const body = {
      ...preparedClip,
      frames: [preparedClip.unscaledFrames[frameIdx]],
      frameRotations: [preparedClip.frameRotations[frameIdx]],
      frameRadii: [preparedClip.frameRadii[frameIdx]],
    };
    body.frames = prepareNativeLiveCoordinateTransform(body, { pointScale, actorRotations });
    body.actorRotationFrames = actorRotations;

    const bounds = poseBounds(body);
    if (!Number.isFinite(bounds.left + bounds.right + bounds.top + bounds.bottom)) {
      return {
        empty: true,
        hadGeometry: false,
        width: 1,
        height: 1,
        rgba: new Uint8ClampedArray(4),
        origin: { x: 0, y: 0 },
        shadow: null,
      };
    }
    if (bounds.right - bounds.left > maxSide || bounds.bottom - bounds.top > maxSide) {
      throw Object.assign(RangeError(`The toy exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`), { code: "limits" });
    }

    const rawShaded = prepareNativeShading(body, preparedClip.shading?.contrast ?? 0, shadingState);
    shadingState = rawShaded.nativeShading.states[0];
    const prepared = partPalettes ? applyPartPalettesToShadedModel(rawShaded, partPalettes) : rawShaded;

    const requests = bodyTextureRequests(prepared, {
      lineCoats: true,
      paintballs: true,
      eyePass: false,
      texturedIrises: false,
    });
    for (const [id, request] of requests) {
      if (!pixels.has(id)) {
        const texPal = partPalettes?.textures?.get(request.index) ?? preparedClip.palette;
        pixels.set(id, remapToyTextureTile(textureSources.get(request.index), request.color, texPal));
      }
    }

    const drawOnce = margin => {
      const canvasW = Math.ceil(bounds.right - bounds.left) + margin * 2;
      const canvasH = Math.ceil(bounds.bottom - bounds.top) + margin * 2;
      if (canvasW * canvasH > pixelBudget) {
        throw Object.assign(RangeError("This toy draws too many pixels in one frame."), { code: "limits" });
      }
      const tx = margin - bounds.left;
      const ty = margin - bounds.top;
      const buffer = new ToyPixels(canvasW, canvasH, pixelBudget);
      const renderer = new BaseTexturePreview(prepared, pixels, {
        ...surfaces,
        paintballs: true,
        nativeWhiskers: true,
        textureHistory,
        eyelids: null,
        gaze: null,
      });
      try {
        renderer.draw(buffer, 0, true, {
          angle: 0,
          viewScale: 1,
          shadow: false,
          clear: false,
          surface: layer => layer,
          x: tx + (bounds.originLeft + bounds.originRight) / 2,
          y: ty + bounds.originBottom,
        });
      } finally {
        renderer.dispose();
      }
      const box = opaqueBounds(buffer.data, canvasW, canvasH);
      if (!box) {
        return {
          empty: true,
          hadGeometry: true,
          width: 1,
          height: 1,
          rgba: new Uint8ClampedArray(4),
          origin: { x: 0, y: 0 },
          shadow: null,
        };
      }
      const clipped = box.left === 0 || box.top === 0 || box.right === canvasW || box.bottom === canvasH;
      if (clipped && margin < 512) return drawOnce(margin < 256 ? 256 : 512);
      return {
        empty: false,
        hadGeometry: true,
        width: box.right - box.left,
        height: box.bottom - box.top,
        rgba: cropRgba(buffer.data, canvasW, box),
        origin: { x: Math.round(box.left - tx), y: Math.round(box.top - ty) },
        shadow: {
          cx: (bounds.left + bounds.right) / 2,
          cy: bounds.bottom - 2,
          rx: Math.max(16, (bounds.right - bounds.left) * 0.42),
          ry: 7,
        },
      };
    };
    return drawOnce(64);
  });

  pixels.clear();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let drawnCount = 0;
  let failedGeometryCount = 0;
  for (const shot of rawShots) {
    if (shot.empty) {
      if (shot.hadGeometry) failedGeometryCount++;
      continue;
    }
    drawnCount++;
    left = Math.min(left, shot.origin.x);
    top = Math.min(top, shot.origin.y);
    right = Math.max(right, shot.origin.x + shot.width);
    bottom = Math.max(bottom, shot.origin.y + shot.height);
  }
  if (drawnCount === 0) {
    if (failedGeometryCount > 0) {
      throw Error("This toy animation frame drew no pixels.");
    }
    left = 0;
    top = 0;
    right = 1;
    bottom = 1;
  }
  const shots = rawShots.map(shot => ({
    width: shot.width,
    height: shot.height,
    rgba: shot.rgba,
    origin: shot.empty ? { x: left, y: top } : shot.origin,
    shadow: shot.shadow,
  }));
  const rawResult = {
    shots,
    bounds: { left, top, right, bottom },
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
    frameCount: shots.length,
    cycles: schedule.cycles,
    truncated: schedule.truncated,
  };

  if (!raw) {
    const composited = compositeToyFrames(shots, { background, color, shadow });
    return {
      rawResult,
      output: {
        width: composited.width,
        height: composited.height,
        frames: composited.frames,
        frameCount: composited.frames.length,
        cycles: schedule.cycles,
        truncated: schedule.truncated,
        transparent: background !== "solid",
      },
    };
  }
  return { rawResult, output: rawResult };
}

function matchBdtMapForBhd(bhdName, bdtMap, directory) {
  const stem = bhdName.toUpperCase();
  const matched = new Map();
  for (let clip = 0; clip < directory.groups.length; clip++) {
    const group = directory.groups[clip];
    if (!group || group.count <= 0) continue;
    const direct = bdtMap.get(`${stem}${clip}`);
    if (direct instanceof Uint8Array) {
      matched.set(clip, direct);
      continue;
    }
    if (clip === 0 && directory.groups.filter(g => g.count > 0).length === 1) {
      const fallback = bdtMap.get(stem) ?? (bdtMap.size === 1 ? [...bdtMap.values()][0] : null);
      if (fallback instanceof Uint8Array) matched.set(clip, fallback);
    }
  }
  return matched;
}

function create3dToySession({
  petId,
  name,
  breedName,
  modelStem = "",
  sections,
  directory,
  bdtByClip,
  bitmapsMap,
  perToyTextures = new Map(),
  excludedStems = new Set(),
  lookupCustomTexture = () => null,
  getCustomTextureVersion = () => 0,
  palette,
  notices,
}) {
  const ownHeadShot = sections.has("head shot") ? parseHeadShot(sections, "dog") : null;
  const headShot = ownHeadShot?.source === "definition" ? ownHeadShot : DEFAULT_TOY_HEAD_SHOT;
  const authoredPaths = extractLnzAuthoredTexturePaths(sections.get("texture list"));

  const toyTextureNames = [...new Set(
    previewTextureList(sections, { looseTextures: true, loose: true })
      .map(t => t.name)
      .filter(Boolean),
  )].sort();

  const clips = [];
  for (const [clip, bytes] of [...bdtByClip.entries()].sort((a, b) => a[0] - b[0])) {
    if (!(bytes instanceof Uint8Array)) continue;
    const count = directory.groups[clip]?.count ?? 0;
    if (count > 0) {
      const named = animationClipLabel("petz", modelStem, clip);
      clips.push({
        clip,
        frames: count,
        label: named || (clips.length === 0 ? (count > 1 ? "Idle" : "Pose") : `Clip ${clip}`),
      });
    }
  }
  if (!clips.length) throw Error(`3D toy ${name} has no playable animation clips.`);

  let cachedClipKey = null;
  let cachedPrepared = null;
  let lastMissingTextures = [];
  let lastTextureDetails = [];

  function buildActiveBitmapsAndStatus() {
    const activeMap = new Map(bitmapsMap);
    const statusByStem = new Map();
    for (const stem of bitmapsMap.keys()) {
      statusByStem.set(stem, "bundled");
    }
    for (const texName of toyTextureNames) {
      const explicit = perToyTextures.get(texName);
      if (explicit instanceof Uint8Array) {
        activeMap.set(texName, explicit);
        statusByStem.set(texName, "uploaded");
        continue;
      }
      const customRec = lookupCustomTexture(texName, excludedStems);
      if (customRec?.bytes instanceof Uint8Array) {
        activeMap.set(texName, customRec.bytes);
        statusByStem.set(texName, customRec.source);
      }
    }
    return { activeMap, statusByStem };
  }

  function computeNotices() {
    const out = [...notices];
    const texMsg = formatMissingTexturesNotice({
      game: "petz",
      kind: "toy",
      details: lastTextureDetails,
    });
    if (texMsg && !out.includes(texMsg)) out.push(texMsg);
    return out;
  }

  function ensurePreparedClip(clipIndex, paletteHex = null, addballzHex = undefined, palKey = "") {
    const activeBasePal = Array.isArray(paletteHex) && paletteHex.length >= 256 ? paletteHex : palette;
    const activeAddPal = addballzHex === undefined
      ? null
      : (Array.isArray(addballzHex) && addballzHex.length >= 256 ? addballzHex : palette);
    const texVer = getCustomTextureVersion();
    const fullKey = `${clipIndex}|${palKey}|${texVer}`;
    if (cachedClipKey === fullKey && cachedPrepared) return cachedPrepared;
    const bdtBytes = bdtByClip.get(clipIndex);
    if (!(bdtBytes instanceof Uint8Array)) {
      throw RangeError(`Toy ${name} has no BDT data for clip ${clipIndex}.`);
    }
    const { activeMap, statusByStem } = buildActiveBitmapsAndStatus();
    const rawClipFrames = readToyClipFrames(bdtBytes, directory, clipIndex);
    const built = build3dToyPreparedClip({
      sections,
      directory,
      rawClipFrames,
      bitmapsMap: activeMap,
      palette: activeBasePal,
    });
    const missingSet = new Set(built.missingTextureNames);
    lastMissingTextures = [...built.missingTextureNames];
    lastTextureDetails = buildTextureDetailsList(
      toyTextureNames.map(stem => {
        const authored = authoredPaths.get(stem);
        return {
          stem,
          fileName: authored?.fileName,
          hintPath: authored?.hintPath,
          status: missingSet.has(stem) ? "missing" : (statusByStem.get(stem) ?? "bundled"),
          source: "toy",
        };
      }),
    );
    let finalClip = built.preparedClip;
    let partPalettes = null;
    if (activeAddPal && activeAddPal !== activeBasePal) {
      const routed = build3dToyAddballzRouting(built.preparedClip, built.textureSources, activeAddPal);
      finalClip = routed.bodyModel;
      partPalettes = routed.partPalettes;
    }
    cachedClipKey = fullKey;
    cachedPrepared = {
      preparedClip: finalClip,
      textureSources: built.textureSources,
      partPalettes,
      remappedPixels: new Map(),
    };
    return cachedPrepared;
  }

  const presets = clips.slice(0, 12).map((row, index) => {
    const prepared = ensurePreparedClip(row.clip).preparedClip;
    const visible = visibleFrameIndices(prepared);
    const trim = visible.length > 0 && (visible[0] > 0 || visible[visible.length - 1] < row.frames - 1)
      ? { start: visible[0], end: visible[visible.length - 1] + 1 }
      : {};
    return {
      id: index === 0 ? "default" : `clip-${row.clip}`,
      label: row.label || (index === 0 ? (row.frames > 1 ? "Idle" : "Pose") : `Animation ${row.clip}`),
      clip: row.clip,
      ...trim,
    };
  });

  ensurePreparedClip(clips[0].clip);

  const upperModelStem = String(modelStem ?? "").toUpperCase();
  const connectedSurfaces = new NativeSurfaceLookups(() => 0).forPort(true);

  const session = {
    petId,
    game: "petz",
    kind: "toy",
    is3d: true,
    modelStem: upperModelStem,
    supportsHex: toyTextureNames.length > 0,
    ...(toyTextureNames.length > 0 ? { hexCapabilities: PETZ_3D_TOY_HEX_CAPABILITIES } : {}),
    supportsClothes: false,
    supportsItemPalette: true,
    supportsAddballzPalette: true,
    name,
    species: "petz toy",
    breedName,
    headShot,
    presets,
    clips,
    lastRender: null,
    get notices() {
      return computeNotices();
    },
    get textureNames() {
      return [...toyTextureNames];
    },
    get missingTextures() {
      return [...lastMissingTextures];
    },
    get textureDetails() {
      return [...lastTextureDetails];
    },
    standingLoops() {
      return new Set();
    },
    async render(options = {}) {
      const requested = options?.clip;
      const clipIndex = Number.isInteger(requested) && bdtByClip.has(requested)
        ? requested
        : clips[0].clip;
      const palKey = `${options?.itemPaletteId ?? ""}:${options?.addballzPaletteKey ?? ":same"}`;
      const { preparedClip, textureSources, partPalettes } = ensurePreparedClip(
        clipIndex,
        options?.itemPaletteHex ?? null,
        options?.addballzPaletteHex,
        palKey,
      );
      const { rawResult, output } = render3dToyClip({
        preparedClip,
        textureSources,
        partPalettes,
        headShot,
        options: options ?? {},
      });
      const currentNotices = computeNotices();
      const enrichedRaw = { ...rawResult, notices: currentNotices };
      session.lastRender = enrichedRaw;
      return options?.raw === false ? { ...output, notices: currentNotices } : enrichedRaw;
    },
    renderConnectedFrame({
      stepIndex = 0,
      totalSteps = 1,
      clip = null,
      socket = "mouth",
      yaw = 0,
      pitch = 0,
      roll = 0,
      tilt = 0,
      grabBall = 0,
      hideBalls = null,
      itemPaletteHex = null,
      addballzPaletteHex = undefined,
      itemPaletteId = "",
      addballzPaletteKey = ":same",
      maxSide = GIF_LIMITS.maxSide,
      pixelBudget = GIF_LIMITS.pixelBudget,
    } = {}) {
      let clipIndex = Number.isInteger(clip) && bdtByClip.has(clip) ? clip : -1;
      let dangleTail = false;
      if (clipIndex < 0) {
        if (upperModelStem === "MOUSE" && socket === "mouth" && bdtByClip.has(1)) {
          clipIndex = 1;
          dangleTail = true;
        } else {
          clipIndex = clips[0].clip;
        }
      }
      const palKey = `${itemPaletteId ?? ""}:${addballzPaletteKey ?? ":same"}`;
      const { preparedClip, textureSources, partPalettes, remappedPixels } = ensurePreparedClip(
        clipIndex,
        itemPaletteHex,
        addballzPaletteHex,
        palKey,
      );
      const frameCount = preparedClip.unscaledFrames.length;
      let frameIdx = ((Math.trunc(stepIndex) % frameCount) + frameCount) % frameCount;
      if (!frameHasVisibleGeometry(preparedClip, frameIdx)) {
        if (totalSteps > 1) return null;
        const visible = visibleFrameIndices(preparedClip);
        if (!visible.length) return null;
        frameIdx = visible[Math.floor(visible.length / 2)];
      }
      const clampTurn = v => Math.max(-128, Math.min(128, Math.round(Number(v) || 0)));
      const actorRotations = [{
        yaw: clampTurn(yaw),
        pitch: clampTurn(pitch),
        roll: clampTurn(roll),
        tilt: clampTurn(tilt),
      }];
      const balls = hideBalls instanceof Set && hideBalls.size > 0
        ? preparedClip.balls.map((b, idx) => (hideBalls.has(idx) ? { ...b, visible: false } : b))
        : preparedClip.balls;
      const body = {
        ...preparedClip,
        balls,
        frames: [preparedClip.unscaledFrames[frameIdx]],
        frameRotations: [preparedClip.frameRotations[frameIdx]],
        frameRadii: [preparedClip.frameRadii[frameIdx]],
      };
      const pointScale = preparedClip.scaleStats?.points ?? 256;
      body.frames = prepareNativeLiveCoordinateTransform(body, { pointScale, actorRotations });
      body.actorRotationFrames = actorRotations;

      const bounds = poseBounds(body);
      if (!Number.isFinite(bounds.left + bounds.right + bounds.top + bounds.bottom)) {
        return null;
      }
      if (bounds.right - bounds.left > maxSide || bounds.bottom - bounds.top > maxSide) {
        throw Object.assign(RangeError(`The connected toy exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`), { code: "limits" });
      }

      const rawShaded = prepareNativeShading(body, preparedClip.shading?.contrast ?? 0);
      const prepared = partPalettes ? applyPartPalettesToShadedModel(rawShaded, partPalettes) : rawShaded;
      const requests = bodyTextureRequests(prepared, {
        lineCoats: true,
        paintballs: true,
        eyePass: false,
        texturedIrises: false,
      });
      for (const [id, request] of requests) {
        if (!remappedPixels.has(id)) {
          const texPal = partPalettes?.textures?.get(request.index) ?? preparedClip.palette;
          remappedPixels.set(id, remapToyTextureTile(textureSources.get(request.index), request.color, texPal));
        }
      }

      const random = new NativeRandom(1);
      const surfaces = new NativeSurfaceLookups(() => random.next()).forPort(true) ?? connectedSurfaces;
      const drawOnce = margin => {
        const canvasW = Math.ceil(bounds.right - bounds.left) + margin * 2;
        const canvasH = Math.ceil(bounds.bottom - bounds.top) + margin * 2;
        if (canvasW * canvasH > pixelBudget) {
          throw Object.assign(RangeError("This connected toy draws too many pixels in one frame."), { code: "limits" });
        }
        const tx = margin - bounds.left;
        const ty = margin - bounds.top;
        const buffer = new ToyPixels(canvasW, canvasH, pixelBudget);
        const renderer = new BaseTexturePreview(prepared, remappedPixels, {
          ...surfaces,
          paintballs: true,
          nativeWhiskers: true,
          textureHistory: { balls: [], paint: [] },
          eyelids: null,
          gaze: null,
        });
        try {
          renderer.draw(buffer, 0, true, {
            angle: 0,
            viewScale: 1,
            shadow: false,
            clear: false,
            surface: layer => layer,
            x: tx + (bounds.originLeft + bounds.originRight) / 2,
            y: ty + bounds.originBottom,
          });
        } finally {
          renderer.dispose();
        }
        const box = opaqueBounds(buffer.data, canvasW, canvasH);
        if (!box) return null;
        const clipped = box.left === 0 || box.top === 0 || box.right === canvasW || box.bottom === canvasH;
        if (clipped && margin < 512) return drawOnce(margin < 256 ? 256 : 512);
        const outW = box.right - box.left;
        const outH = box.bottom - box.top;
        if (dangleTail) {
          return {
            width: outW,
            height: outH,
            rgba: cropRgba(buffer.data, canvasW, box),
            grabX: Math.round(outW / 2),
            grabY: Math.min(Math.max(0, outH - 1), 3),
          };
        }
        const safeGrab = Number.isInteger(grabBall) && grabBall >= 0 && grabBall < body.frames[0].length
          ? grabBall
          : 0;
        const [gxModel, gyModel] = body.frames[0][safeGrab] ?? [0, 0];
        return {
          width: outW,
          height: outH,
          rgba: cropRgba(buffer.data, canvasW, box),
          grabX: Math.round(tx + gxModel - box.left),
          grabY: Math.round(ty + gyModel - box.top),
        };
      };
      return drawOnce(64);
    },
    dispose() {
      cachedClipKey = null;
      cachedPrepared = null;
      session.lastRender = null;
    },
  };
  return session;
}

export function createPetzCatalogAdapter({
  ensureBundle,
  attachRows,
  ensurePalette,
  ensureSpeciesLibrary,
  addPetSession,
  getCustomTexture = null,
  resolveCustomTexture = null,
  getCustomTextureVersion = () => 0,
}) {
  if (typeof ensureBundle !== "function" || typeof attachRows !== "function" ||
      typeof ensurePalette !== "function" || typeof addPetSession !== "function") {
    throw TypeError("Petz catalog adapter requires bundle, row attachment, palette, and pet session hooks.");
  }

  function lookupCustomTexture(stem, excludedStems = null) {
    if (typeof resolveCustomTexture === "function") {
      const rec = resolveCustomTexture(stem, excludedStems);
      if (rec?.bytes instanceof Uint8Array) {
        return {
          bytes: rec.bytes,
          source: rec.source === "localFiles" ? "localFiles" : "uploaded",
        };
      }
      return null;
    }
    if (!excludedStems?.has(stem) && typeof getCustomTexture === "function") {
      const bytes = getCustomTexture(stem);
      if (bytes instanceof Uint8Array) {
        return { bytes, source: "uploaded" };
      }
    }
    return null;
  }

  function collectBundledToys(payload) {
    const packetSources = [
      [payload?.adoptionToys, "adoption"],
      [payload?.toys, "adoption"],
      [payload?.familyToys, "family"],
      [payload?.enchantedBox, "nursery"],
      [payload?.case, "case"],
      [payload?.caseToys, "case"],
    ];

    const sharedRows = new Map();
    const entriesByKey = new Map();

    for (const [packet, category] of packetSources) {
      for (const module of packet?.modules ?? []) {
        const container = String(module?.container ?? module?.id ?? "").trim();
        if (!container) continue;
        const normKey = normalizeContainerKey(container);
        if (!normKey.endsWith(".toy")) {
          for (const row of module?.resources ?? []) {
            const rKey = `${String(row.type).toUpperCase()}:${String(row.name).toUpperCase()}`;
            if (!sharedRows.has(rKey)) sharedRows.set(rKey, row);
          }
          continue;
        }

        let entry = entriesByKey.get(normKey);
        if (!entry) {
          entry = {
            id: String(module.id ?? container),
            container,
            normKey,
            label: String(module.label ?? fileStem(container)),
            category,
            rowsByKey: new Map(),
          };
          entriesByKey.set(normKey, entry);
        } else if (entry.category === "case" && category !== "case") {
          entry.category = category;
        }

        for (const row of module?.resources ?? []) {
          const rKey = `${String(row.type).toUpperCase()}:${String(row.name).toUpperCase()}`;
          if (!entry.rowsByKey.has(rKey)) entry.rowsByKey.set(rKey, row);
        }
      }
    }

    // Include shared Rez.dll 3D models (LNZ/BHD/BDT) and BMP textures from breed, Rez, bunnyLooks, garment, and Downloaded_Textures packets.
    for (const row of payload?.clothes?.[0]?.modules?.[1]?.resources ?? []) {
      const type = String(row?.type ?? "").toUpperCase();
      if (type !== "BMP" && type !== "LNZ" && type !== "BHD" && type !== "BDT") continue;
      const rKey = `${type}:${String(row.name).toUpperCase()}`;
      if (!sharedRows.has(rKey)) sharedRows.set(rKey, row);
    }
    const indexSharedBmpResources = resources => {
      for (const row of resources ?? []) {
        if (String(row?.type).toUpperCase() !== "BMP") continue;
        const rKey = `BMP:${String(row.name).toUpperCase()}`;
        if (!sharedRows.has(rKey)) sharedRows.set(rKey, row);
      }
    };
    indexSharedBmpResources(payload?.bunnyLooks?.resources);
    for (const packet of payload?.breeds ?? []) {
      for (const module of packet?.modules ?? []) {
        indexSharedBmpResources(module?.resources);
      }
      indexSharedBmpResources(packet?.restored);
      indexSharedBmpResources(packet?.port);
    }
    for (const mod of payload?.garments?.modules ?? []) {
      indexSharedBmpResources(mod?.resources);
    }
    for (const fileRow of payload?.files ?? []) {
      if (!/\/(?:Downloaded_Textures|Textures)\/[^/]+\.bmp$/i.test(fileRow?.path ?? "")) continue;
      const stem = fileRow.path.split("/").pop().slice(0, -4).toUpperCase();
      const rKey = `BMP:${stem}`;
      if (!sharedRows.has(rKey)) sharedRows.set(rKey, fileRow);
    }

    const resolveToy3dInfo = entry => {
      const ownLnz = [];
      const ownBhd = new Set();
      const ownBdt = [];
      let has2d = false;
      let hasFlh = false;
      let hasFlm = false;

      for (const row of entry.rowsByKey.values()) {
        const type = String(row.type).toUpperCase();
        const name = String(row.name).toUpperCase();
        if (type === "LNZ") ownLnz.push(name);
        else if (type === "BHD") ownBhd.add(name);
        else if (type === "BDT") ownBdt.push(name);
        else if (type === "SPR") has2d = true;
        else if (type === "FLH") hasFlh = true;
        else if (type === "FLM") hasFlm = true;
      }
      if (hasFlh && hasFlm) has2d = true;

      for (const lnzName of ownLnz) {
        if (ownBhd.has(lnzName) && ownBdt.some(bdt => bdt.startsWith(lnzName))) {
          return { is3d: true, modelStem: lnzName, usesSharedModel: false, has2d };
        }
      }
      if (ownLnz.length === 1 && ownBhd.size === 1 && ownBdt.length > 0) {
        return { is3d: true, modelStem: [...ownBhd][0], usesSharedModel: false, has2d };
      }

      const sharedStem = SHARED_3D_TOY_MODELS[entry.normKey]?.toUpperCase() ?? null;
      if (sharedStem) {
        const hasLnz = entry.rowsByKey.has(`LNZ:${sharedStem}`) || sharedRows.has(`LNZ:${sharedStem}`);
        const hasBhd = entry.rowsByKey.has(`BHD:${sharedStem}`) || sharedRows.has(`BHD:${sharedStem}`);
        const hasBdt = [...entry.rowsByKey.keys(), ...sharedRows.keys()]
          .some(key => key.startsWith(`BDT:${sharedStem}`));
        if (hasLnz && hasBhd && hasBdt) {
          return { is3d: true, modelStem: sharedStem, usesSharedModel: true, has2d };
        }
      }
      return { is3d: false, modelStem: null, usesSharedModel: false, has2d };
    };

    const toys = [];
    for (const entry of entriesByKey.values()) {
      const info = resolveToy3dInfo(entry);
      if (!info.is3d && !info.has2d) continue;
      entry.is3d = info.is3d;
      entry.modelStem = info.modelStem;
      entry.usesSharedModel = info.usesSharedModel;
      toys.push(entry);
    }

    // Expose shared Petz 5 Rez.dll 3D prop models (Mouse, Dirt/Grass/Sand mounds, Folded Clothes) when present.
    const existingLabels = new Set(toys.map(t => t.label.toLowerCase()));
    const sharedKeys = [...sharedRows.keys()];
    for (const prop of SHARED_REZ_3D_PROP_TOYS) {
      if (existingLabels.has(prop.label.toLowerCase())) continue;
      if (
        sharedRows.has(`LNZ:${prop.stem}`) &&
        sharedRows.has(`BHD:${prop.stem}`) &&
        sharedKeys.some(key => key.startsWith(`BDT:${prop.stem}`))
      ) {
        const entry = {
          id: prop.id,
          container: prop.id,
          normKey: prop.id.toLowerCase(),
          label: prop.label,
          category: prop.category,
          rowsByKey: new Map(),
          is3d: true,
          modelStem: prop.stem,
          usesSharedModel: true,
        };
        entriesByKey.set(entry.normKey, entry);
        toys.push(entry);
      }
    }

    toys.sort((a, b) => a.label.localeCompare(b.label, "en") || a.id.localeCompare(b.id, "en"));
    return { toys, entriesByKey, sharedRows };
  }

  function breedCatalogEntry(packet) {
    const container = packet?.modules?.[0]?.container ?? packet?.container ?? "";
    let label = packet?.label ?? packet?.breedName ?? fileStem(container);
    if (!label) {
      const row63 = packet?.modules?.[0]?.resources?.find(r => String(r.type) === "6" && String(r.name) === "63");
      if (row63?.encoded instanceof Uint8Array) {
        const strings = readModuleStrings([{ type: "6", name: "63", bytes: row63.encoded }]);
        label = strings.get(1004) ?? strings.get(1001) ?? "";
      }
    }
    const id = String(packet?.breedId ?? container ?? label);
    const species = packet?.species === "dog" ? "dog" : "cat";
    return { id, label: String(label || id), species, container, packet };
  }

  async function listCatalog() {
    const { payload } = await ensureBundle();

    const breedById = new Map();
    for (const rawPacket of payload?.breeds ?? []) {
      const entry = breedCatalogEntry(rawPacket);
      if (!breedById.has(entry.id)) {
        breedById.set(entry.id, { id: entry.id, label: entry.label, species: entry.species });
      }
    }
    const breeds = [...breedById.values()].sort(
      (a, b) => a.label.localeCompare(b.label, "en") || a.species.localeCompare(b.species, "en"),
    );

    const { toys: toyEntries } = collectBundledToys(payload);
    const toys = toyEntries.map(entry => ({
      id: entry.id,
      label: entry.label,
      category: entry.category,
      is3d: entry.is3d,
    }));

    return { breeds, toys };
  }

  async function addStockBreed(petId, { breedId, seed = 1, name } = {}, hexOptions = {}, onLoading = () => {}) {
    const { payload } = await ensureBundle();
    const needle = String(breedId ?? "").trim().toLowerCase();
    if (!needle) throw Error("Choose a stock Petz breed.");

    const entries = (payload?.breeds ?? []).map(breedCatalogEntry);
    const matched = entries.find(item =>
      item.id.toLowerCase() === needle ||
      item.label.toLowerCase() === needle ||
      normalizeContainerKey(item.container) === needle.replace(/\\/g, "/"),
    );
    if (!matched) throw Error(`Unknown Petz breed: ${breedId}.`);

    const resolvedSeed = Number.isInteger(seed)
      ? seed
      : (Number.isFinite(Number(seed)) ? Math.trunc(Number(seed)) : 1);

    const rawPacket = matched.packet;
    const packet = nativeBunnyLooksPacket(rawPacket, payload?.bunnyLooks);
    const species = matched.species;
    if (typeof ensureSpeciesLibrary === "function" && packet.modules?.[1]) {
      await ensureSpeciesLibrary(species, packet);
    }

    const rowsToAttach = [];
    for (const module of packet.modules ?? []) {
      for (const row of module?.resources ?? []) {
        const type = String(row.type).toUpperCase();
        if (type === "LNZ" || (type === "6" && String(row.name) === "63")) {
          rowsToAttach.push(row);
        }
      }
    }
    const isBunny = packet?.modules?.[0]?.container === "Catz/Bunny.cat";
    const paletteRow = payload?.palette?.resources?.find(row => row.name === "PALETTE");
    if (isBunny && payload?.bunnyLooks?.resources?.length) {
      rowsToAttach.push(...payload.bunnyLooks.resources);
      if (paletteRow) rowsToAttach.push(paletteRow);
    }
    if (rowsToAttach.length) await attachRows(rowsToAttach);

    const lnzMap = new Map();
    for (const module of packet.modules ?? []) {
      for (const row of module?.resources ?? []) {
        if (String(row.type).toUpperCase() !== "LNZ" || !(row.encoded instanceof Uint8Array)) continue;
        const key = String(row.name).toUpperCase();
        if (!lnzMap.has(key)) lnzMap.set(key, row.encoded);
      }
    }

    if (isBunny && payload?.bunnyLooks?.resources?.length) {
      try {
        const bunnyHelper = createNativeBunnyLooks([rawPacket], payload.bunnyLooks, {
          palette: paletteRow?.encoded instanceof Uint8Array && paletteRow.encoded.length >= 54 + 1024
            ? () => {
              const dibPalette = paletteRow.encoded.subarray(54, 54 + 1024);
              const { lookup } = createNativeBitmapPaletteTables(dibPalette);
              return { palette: dibPalette, lookup };
            }
            : undefined,
        });
        const mergedBn = bunnyHelper?.text(Uint8Array.from("bn.lnz\0", c => c.charCodeAt(0)), resolvedSeed);
        if (mergedBn instanceof Uint8Array) {
          lnzMap.set("BN", stripNulPadding(mergedBn));
        }
      } catch {
        // Synthetic or partial Bunny packets fall back to their direct BN LNZ resource.
      }
    }

    const declaredEntries = [
      ...(packet.lnz?.entry ? [packet.lnz.entry] : []),
      ...(packet.lnz?.entries ?? []),
    ];
    let adultStem = declaredEntries
      .map(item => fileStem(item).toUpperCase())
      .find(stem => stem && !stem.startsWith("RAW_") && lnzMap.has(stem))
      ?? declaredEntries.map(item => fileStem(item).toUpperCase()).find(stem => stem && lnzMap.has(stem));

    if (!adultStem) {
      const module0Lnz = (packet.modules?.[0]?.resources ?? [])
        .filter(row => String(row.type).toUpperCase() === "LNZ")
        .map(row => String(row.name).toUpperCase());
      adultStem = module0Lnz.find(stem => !stem.endsWith("KIT") && !stem.endsWith("PUP")) ?? module0Lnz[0];
    }
    if (!adultStem || !lnzMap.has(adultStem)) {
      throw Error(`Breed ${matched.label} has no loadable adult LNZ definition.`);
    }

    const expectedSpeciesRow = species === "dog" ? "2" : "1";
    const resolvedAdult = resolveLnzChain(adultStem, lnzMap, resolvedSeed);
    const rawAdultText = serializeResolvedLnz(resolvedAdult, [["Species", [expectedSpeciesRow]]]);

    const littleRaw = resolvedAdult.sections.get("little one")?.[0]?.trim() ?? "";
    const littleStem = fileStem(littleRaw).toUpperCase();
    const rawJuvenileText = littleStem && littleStem !== "X" && lnzMap.has(littleStem)
      ? serializeResolvedLnz(resolveLnzChain(littleStem, lnzMap, resolvedSeed), [["Species", [expectedSpeciesRow]]])
      : rawAdultText;

    const definitions = previewDefinitions({
      appearance: {
        ballColors: null,
        groupColors: null,
        eyelidOverride: null,
        adult: { text: rawAdultText },
        juvenile: { text: rawJuvenileText },
      },
    }, { loose: true, seed: resolvedSeed });

    const strings = readModuleStrings(
      (packet.modules?.[0]?.resources ?? []).map(row => ({
        type: row.type,
        name: row.name,
        bytes: row.encoded,
      })),
    );
    const breedName = strings.get(1004) ?? strings.get(1001) ?? matched.label;
    const defaultPetName = strings.get(1000) ?? breedName;
    const chosenName = typeof name === "string" && name.trim() ? name.trim() : defaultPetName;
    const speciesFolder = species === "dog" ? "dog" : "cat";
    const definitionPath = `\\ptzfiles\\${speciesFolder}\\${adultStem.toLowerCase()}.lnz`;
    const adultSections = looseLnzSections(encodeLnzText(definitions.adult), resolvedSeed);
    const juvenileSections = looseLnzSections(encodeLnzText(definitions.juvenile), resolvedSeed);
    const headShot = parseHeadShot(adultSections, species);

    const appearance = {
      name: chosenName,
      species,
      breedName,
      definitionPath,
      age: 100,
      fatness: 50,
      furSeed: resolvedSeed,
      headShot,
      adjustClothing: {
        adult: parseAdjustClothing(adultSections),
        juvenile: parseAdjustClothing(juvenileSections),
      },
      adult: definitions.adult,
      juvenile: definitions.juvenile,
    };

    const session = await addPetSession(petId, appearance, hexOptions ?? {}, onLoading);
    session.game = "petz";
    session.kind = "breed";
    session.is3d = true;
    session.supportsHex = true;
    session.supportsClothes = false;
    return session;
  }

  async function resolveActivePalette(bmpResources = []) {
    let basePalette = null;
    try {
      const loaded = await ensurePalette();
      if (Array.isArray(loaded) && loaded.length >= 256) basePalette = loaded;
    } catch {
      basePalette = null;
    }

    for (const bmpBytes of bmpResources) {
      const embedded = readBmpPaletteHex(bmpBytes);
      if (embedded && embedded.length >= 245 && !basePalette) {
        const padded = fallbackHexPalette();
        for (let i = 0; i < embedded.length; i++) padded[i] = embedded[i];
        return padded;
      }
    }
    return basePalette ?? fallbackHexPalette();
  }

  async function buildToySessionFromResources({
    petId,
    displayName,
    breedName,
    ownResources,
    sharedRows = new Map(),
    preferredModelStem = null,
    containerKind = "pe32",
    hexOptions = null,
    onLoading = () => {},
  }) {
    const notices = [];
    const lnzMap = new Map();
    const bhdMap = new Map();
    const bdtMap = new Map();
    const bmpMap = new Map();
    const sprRows = [];
    const flhMap = new Map();
    const flmMap = new Map();

    for (const row of ownResources) {
      const bytes = row.bytes ?? row.encoded;
      if (!(bytes instanceof Uint8Array)) continue;
      const type = String(row.type).toUpperCase();
      const name = String(row.name).toUpperCase();
      if (type === "LNZ" && !lnzMap.has(name)) lnzMap.set(name, bytes);
      else if (type === "BHD" && !bhdMap.has(name)) bhdMap.set(name, bytes);
      else if (type === "BDT" && !bdtMap.has(name)) bdtMap.set(name, bytes);
      else if (type === "BMP" && !bmpMap.has(name)) bmpMap.set(name, bytes);
      else if (type === "SPR") sprRows.push({ name: String(row.name), upper: name, bytes });
      else if (type === "FLH" && !flhMap.has(name)) flhMap.set(name, bytes);
      else if (type === "FLM" && !flmMap.has(name)) flmMap.set(name, bytes);
    }

    const strings = readModuleStrings(ownResources, containerKind);
    const resolvedName = strings.get(1004) ?? strings.get(1001) ?? displayName;
    const resolvedBreedName = breedName || resolvedName;

    // Identify 3D model stem from own resources or shared Petz 5 Rez.dll rows.
    let modelStem = preferredModelStem ? preferredModelStem.toUpperCase() : null;
    if (!modelStem) {
      for (const lnzName of lnzMap.keys()) {
        if (bhdMap.has(lnzName) || sharedRows.has(`BHD:${lnzName}`)) {
          modelStem = lnzName;
          break;
        }
      }
      if (!modelStem && lnzMap.size === 1 && bhdMap.size === 1) {
        modelStem = [...bhdMap.keys()][0];
      }
    }

    if (modelStem) {
      const sharedToAttach = [];
      if (!lnzMap.has(modelStem) && sharedRows.has(`LNZ:${modelStem}`)) {
        sharedToAttach.push(sharedRows.get(`LNZ:${modelStem}`));
      }
      if (!bhdMap.has(modelStem) && sharedRows.has(`BHD:${modelStem}`)) {
        sharedToAttach.push(sharedRows.get(`BHD:${modelStem}`));
      }
      for (const [key, row] of sharedRows) {
        if (key.startsWith(`BDT:${modelStem}`) && !bdtMap.has(key.slice(4))) {
          sharedToAttach.push(row);
        }
      }
      if (sharedToAttach.length) {
        await attachRows(sharedToAttach);
        for (const row of sharedToAttach) {
          if (!(row.encoded instanceof Uint8Array)) continue;
          const type = String(row.type).toUpperCase();
          const name = String(row.name).toUpperCase();
          if (type === "LNZ" && !lnzMap.has(name)) lnzMap.set(name, row.encoded);
          else if (type === "BHD" && !bhdMap.has(name)) bhdMap.set(name, row.encoded);
          else if (type === "BDT" && !bdtMap.has(name)) bdtMap.set(name, row.encoded);
        }
      }

      const lnzStem = lnzMap.has(modelStem) ? modelStem : [...lnzMap.keys()][0];
      const bhdBytes = bhdMap.get(modelStem);
      if (lnzStem && bhdBytes instanceof Uint8Array) {
        const resolved = resolveLnzChain(lnzStem, lnzMap, 1);
        const perToyTextures = hexOptions?.textures instanceof Map ? hexOptions.textures : new Map();
        const excludedStems = hexOptions?.excludedStems instanceof Set ? hexOptions.excludedStems : new Set();
        const wantedTextures = previewTextureList(resolved.sections, { looseTextures: true, loose: true })
          .map(t => t.name)
          .filter(Boolean);
        const missingBmpRows = [];
        for (const texName of wantedTextures) {
          if (bmpMap.has(texName)) continue;
          if (sharedRows.has(`BMP:${texName}`)) {
            missingBmpRows.push({ texName, row: sharedRows.get(`BMP:${texName}`) });
          }
        }
        if (missingBmpRows.length) {
          await attachRows(missingBmpRows.map(item => item.row));
          for (const { texName, row } of missingBmpRows) {
            if (row?.encoded instanceof Uint8Array && !bmpMap.has(texName)) {
              bmpMap.set(texName, row.encoded);
            }
          }
        }

        const directory = readToyBhdDirectory(bhdBytes);
        const bdtByClip = matchBdtMapForBhd(modelStem, bdtMap, directory);
        if (bdtByClip.size > 0) {
          const paletteSources = [
            ...bmpMap.values(),
            ...perToyTextures.values(),
            ...wantedTextures.map(stem => lookupCustomTexture(stem, excludedStems)?.bytes).filter(Boolean),
          ];
          const palette = await resolveActivePalette(paletteSources);
          onLoading();
          return create3dToySession({
            petId,
            name: resolvedName,
            breedName: resolvedBreedName,
            modelStem,
            sections: resolved.sections,
            directory,
            bdtByClip,
            bitmapsMap: bmpMap,
            perToyTextures,
            excludedStems,
            lookupCustomTexture,
            getCustomTextureVersion,
            palette,
            notices,
          });
        }
      }
    }

    // 2D sprite (SPR) or legacy filmstrip (FLH + FLM) path.
    let palette = await resolveActivePalette([...bmpMap.values()]);
    if (bmpMap.size > 0) {
      for (const bmpBytes of bmpMap.values()) {
        const customColors = readBmpPaletteHex(bmpBytes);
        if (customColors && customColors.length >= 2) {
          palette = palette.slice();
          for (let i = 0; i < customColors.length; i++) palette[i] = customColors[i];
          break;
        }
      }
    }
    const rgbTable = paletteRgbTable(palette);
    onLoading();

    const orderedSpr = [...sprRows].sort(
      (a, b) => Number(/_away$/i.test(a.upper)) - Number(/_away$/i.test(b.upper)),
    );
    const decodeSequencesForTable = table => {
      const decodedSprNames = new Set();
      const seqList = [];
      for (const spr of orderedSpr) {
        const list = decodeSprResource(spr.bytes, spr.name, table, TRANSPARENT_INDEX);
        if (list.length) {
          decodedSprNames.add(spr.upper);
          seqList.push(...list);
        }
      }
      const orderedFlh = [...flhMap.entries()]
        .filter(([upper]) => !decodedSprNames.has(upper) && flmMap.has(upper))
        .sort(([a], [b]) => Number(/_away$/i.test(a)) - Number(/_away$/i.test(b)));
      for (const [upper, flhBytes] of orderedFlh) {
        const list = decodeFlhFlmResource(flhBytes, flmMap.get(upper), upper, table, TRANSPARENT_INDEX);
        if (list.length) seqList.push(...list);
      }
      return seqList;
    };

    const sequences = decodeSequencesForTable(rgbTable);
    if (!sequences.length) {
      throw Error(`Toy ${resolvedName} contains no playable sprite or 3D ballz resources.`);
    }

    return create2dToySession({
      petId,
      name: resolvedName,
      breedName: resolvedBreedName,
      sequences,
      decodeWithPalette: customHex => decodeSequencesForTable(paletteRgbTable(customHex)),
      notices,
    });
  }

  async function addBundledToy(petId, { toyId, hexOptions = null } = {}, onLoading = () => {}) {
    const { payload } = await ensureBundle();
    const needle = String(toyId ?? "").trim().toLowerCase();
    if (!needle) throw Error("Choose a bundled Petz toy.");

    const { toys, sharedRows } = collectBundledToys(payload);
    const entry = toys.find(item =>
      item.id.toLowerCase() === needle ||
      item.label.toLowerCase() === needle ||
      item.normKey === needle.replace(/\\/g, "/"),
    );
    if (!entry) throw Error(`Unknown bundled Petz toy: ${toyId}.`);

    const ownRows = [...entry.rowsByKey.values()];
    if (ownRows.length) await attachRows(ownRows);

    return buildToySessionFromResources({
      petId,
      displayName: entry.label,
      breedName: entry.label,
      ownResources: ownRows,
      sharedRows,
      preferredModelStem: entry.is3d ? entry.modelStem : null,
      containerKind: "pe32",
      hexOptions,
      onLoading,
    });
  }

  async function addUploadedToy(petId, { bytes, fileName = "", hexOptions = null } = {}, onLoading = () => {}) {
    if (!(bytes instanceof Uint8Array) || bytes.length === 0) {
      throw TypeError("Uploaded Petz toy requires non-empty file bytes.");
    }
    if (isPetSaveBytes(bytes)) {
      throw Error("This file is a saved pet (.pet), not a Petz .toy file.");
    }
    const parsed = readToyContainer(bytes);
    const types = parsed ? new Set(parsed.resources.map(r => String(r.type).toUpperCase())) : null;
    if (!parsed || (!hasUsableToyContainerResources(parsed) && !(types.has("LNZ") && !isBreedOnlyResources(parsed.resources) && !types.has("CLZ")))) {
      throw Error("Couldn’t read this .toy file. Try a Petz 3, Petz 4, or Petz 5 .toy module.");
    }

    let sharedRows = new Map();
    const hasOwnBhd = types.has("BHD");
    const hasOwnLnz = types.has("LNZ");
    const perToyTextures = hexOptions?.textures instanceof Map ? hexOptions.textures : new Map();
    const excludedStems = hexOptions?.excludedStems instanceof Set ? hexOptions.excludedStems : new Set();
    const ownBmpNames = new Set(
      parsed.resources
        .filter(r => String(r.type).toUpperCase() === "BMP")
        .map(r => String(r.name).toUpperCase()),
    );
    let needsExternalBmps = false;
    if (hasOwnLnz) {
      for (const r of parsed.resources) {
        if (String(r.type).toUpperCase() !== "LNZ") continue;
        const bytesSlice = r.bytes ?? r.encoded;
        if (!(bytesSlice instanceof Uint8Array)) continue;
        const secs = looseLnzSections(stripNulPadding(bytesSlice), 1);
        for (const tex of previewTextureList(secs, { looseTextures: true, loose: true })) {
          if (!tex.name || ownBmpNames.has(tex.name) || perToyTextures.has(tex.name)) continue;
          const customRec = lookupCustomTexture(tex.name, excludedStems);
          if (!(customRec?.bytes instanceof Uint8Array)) {
            needsExternalBmps = true;
            break;
          }
        }
        if (needsExternalBmps) break;
      }
    }
    const leafLower = (String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "").toLowerCase();
    const sharedStem = leafLower ? (SHARED_3D_TOY_MODELS[`toyz/${leafLower}`] ?? null) : null;
    if ((hasOwnLnz && !hasOwnBhd) || (sharedStem && !hasOwnBhd) || needsExternalBmps) {
      try {
        const { payload } = await ensureBundle();
        ({ sharedRows } = collectBundledToys(payload));
      } catch {
        sharedRows = new Map();
      }
    }

    const fallbackLabel = fileStem(fileName) || "Petz Toy";
    return buildToySessionFromResources({
      petId,
      displayName: fallbackLabel,
      breedName: fallbackLabel,
      ownResources: parsed.resources,
      sharedRows,
      preferredModelStem: hasOwnLnz ? null : sharedStem,
      containerKind: parsed.kind,
      hexOptions,
      onLoading,
    });
  }

  return {
    listCatalog,
    addStockBreed,
    addBundledToy,
    addUploadedToy,
  };
}
