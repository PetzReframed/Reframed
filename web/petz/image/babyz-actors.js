// Babyz actor, clothing, toy, chest, and room adapter for Image Maker (port addition, web/petz/image).
// Loads web/babyz/*.mjs lazily on demand so startup stays self-contained when the game chooser is disabled.

import {
  BROWSER_PICTURE_JXL_LIMITS,
  browserPictureJxlUnpackTurns,
  loadBrowserPictureJxl,
  readBrowserPictureJxlPackage,
} from "../../shared/browser-picture-jxl.js";
import {
  browserPictureKeptInfo,
  createBrowserPictureKeeper,
} from "../../shared/browser-picture-keep.js";
import {
  readBallzDirectory,
} from "../../shared/ballz-animations.js";
import {
  createNativeDepthOrderState,
  updateNativeDepthOrderGroups,
} from "../../shared/renderer.js";
import {
  rotateNativeAddedOffsetInPlace,
  rotateRawOffset,
} from "../../shared/texture-orientation.js";
import {
  GIF_LIMITS,
  VIEW_PRESETS,
  buildFrameSchedule,
  wrapTurn,
} from "./presets.js";
import {
  compositeGifFrames,
  cropRgba,
  decodeBmpRgba,
  opaqueBounds,
} from "./render.js";
import { readItemModule, identityStrings } from "../custom-breed-file.js";
import { inspectReframedItem, isReframedItemBytes } from "../reframed-item-format.js";
import { parseLoadInfo1003 } from "./clothes.js";
import {
  applyBabyzBodyPaintToForm,
  babyzClothCategoryForKind,
  extractBabyzPaintMembership,
  inspectBabyzPaintConfig,
  serializeBabyzBodyPaintKey,
} from "./paint-palettes.js";
import {
  buildTextureDetailsList,
  formatMissingPaletteNotice,
  formatMissingTexturesNotice,
  sanitizeAuthoredTexturePath,
} from "./texture-notices.js";
import { animationClipLabel } from "./clip-names.js";
import {
  babyz2dHoldPoint,
  blitRgbaOver,
  normalizeConnectedToySpec,
  resolveAutoToySocket,
  transformConnectedToySprite,
} from "./toy-attachments.js";

const SAVE_HEADER_SIZE = 0x435;
const SAVE_MAGIC = 0x0acb0002;
const SAVE_BODY_MARKER = Uint8Array.of(0x70, 0x66, 0x6d, 0x61, 0x67, 0x69, 0x63, 0x31, 0x00); // "pfmagic1\0"
const SAVE_CACHE_END = Uint8Array.of(0x00, 0xaa, 0xcc, 0xbb, 0x03);
const SAVE_BRAINS_OFFSET = 0xde8;
const SAVE_COLORS_FLAGS_OFFSET = 3600;
const SAVE_CACHE_MARKER_OFFSET = 6907;
const SAVE_FIRST_CACHE_OFFSET = 6916;
const SAVE_RECORD_SIZE = 196;
const SAVE_MODULE_SIZE = 64;
const FILMSTRIP_TRANSPARENT = 253;
const TILE_SIDE = 256;
const MAX_TILE_SIDE = 1024;
const BABYZ_HEX_CAPABILITIES = Object.freeze({
  breed: false,
  palette: true,
  textures: true,
  irises: false,
  transparency: false,
});
const BABYZ_TOY_HEX_CAPABILITIES = Object.freeze({
  breed: false,
  palette: false,
  textures: true,
  irises: false,
  transparency: false,
});
const WHITE_DIAPER = "White Diaper";
const BABYZ_FOOT_BALLS = new Set([
  47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 88, 89, 90, 91, 92, 93, 98, 99, 100, 101, 119,
]);

const LNZ_COLOR_ALIASES = Object.freeze({ 0: 244, 255: 245, 8: 248, 9: 7 });

const FLAT_CLOTHING_KINDS = Object.freeze([
  "Diaper", "Coveralls", "Jumper", "Onesie", "Pants", "Shirt", "Socks",
]);
const ALL_CLOTHING_KINDS = Object.freeze([
  ...FLAT_CLOTHING_KINDS,
  "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses",
  "EarringL", "EarringR", "EarringL2", "EarringR2", "Tail",
  "Bubble1", "Bubble2", "Bubble3",
]);
const CLOTHING_LINE_DEFAULTS = Object.freeze([0, -1, 0xf4, 0xf4, 100, 100, -2, 0]);

const TEXTURE_SHADES = Object.freeze([
  [0, 1, 1, 2, 2, 3, 3, 4, 4, 5], [0, 1, 1, 2, 3, 3, 4, 5, 5, 6],
  [0, 1, 2, 2, 3, 4, 5, 6, 6, 7], [0, 1, 2, 3, 4, 5, 5, 6, 7, 8],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 5, 5, 6, 7, 8, 9],
  [2, 3, 4, 4, 5, 6, 7, 7, 8, 9], [3, 4, 4, 5, 6, 6, 7, 8, 8, 9],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9], [5, 5, 6, 6, 7, 7, 8, 8, 9, 9],
]);

export const STOCK_BABY_STYLES = Object.freeze([
  Object.freeze({ id: "AB", label: "Style AB (Boy)" }),
  Object.freeze({ id: "ABX", label: "Style ABX (Boy, Variant)" }),
  Object.freeze({ id: "AG", label: "Style AG (Girl)" }),
  Object.freeze({ id: "AGX", label: "Style AGX (Girl, Variant)" }),
  Object.freeze({ id: "BB", label: "Style BB (Boy)" }),
  Object.freeze({ id: "BBX", label: "Style BBX (Boy, Variant)" }),
  Object.freeze({ id: "BG", label: "Style BG (Girl)" }),
  Object.freeze({ id: "BGX", label: "Style BGX (Girl, Variant)" }),
  Object.freeze({ id: "BRB", label: "Style BRB (Boy)" }),
  Object.freeze({ id: "BRBX", label: "Style BRBX (Boy, Variant)" }),
  Object.freeze({ id: "BRG", label: "Style BRG (Girl)" }),
  Object.freeze({ id: "BRGX", label: "Style BRGX (Girl, Variant)" }),
  Object.freeze({ id: "WB", label: "Style WB (Boy)" }),
  Object.freeze({ id: "WBX", label: "Style WBX (Boy, Variant)" }),
  Object.freeze({ id: "WG", label: "Style WG (Girl)" }),
  Object.freeze({ id: "WGX", label: "Style WGX (Girl, Variant)" }),
]);

const STOCK_BABY_LABELS = new Map(STOCK_BABY_STYLES.map(item => [item.id, item.label]));

const CURATED_BABYZ_PRESETS = Object.freeze([
  Object.freeze({ id: "sit", label: "Sit & breathe", clip: 325 }),
  Object.freeze({ id: "portrait", label: "Portrait idle", clip: 62 }),
  Object.freeze({ id: "stand", label: "Stand", clip: 382 }),
  Object.freeze({ id: "walk", label: "Walk", clip: 389, inPlace: true }),
  Object.freeze({ id: "crawl", label: "Crawl", clip: 39, inPlace: true }),
  Object.freeze({ id: "wave", label: "Wave", clip: 364 }),
  Object.freeze({ id: "clap", label: "Clap & greet", clip: 340 }),
  Object.freeze({ id: "laugh", label: "Laugh & giggle", clip: 411 }),
  Object.freeze({ id: "bounce", label: "Bounce to music", clip: 245 }),
  Object.freeze({ id: "dance", label: "Stand & dance", clip: 379, start: 5, end: 25 }),
  Object.freeze({ id: "reach", label: "Reach out", clip: 352 }),
  Object.freeze({ id: "sleep", label: "Sleep", clip: 400 }),
]);

const KNOWN_BABYZ_STANDING_LOOPS = Object.freeze([
  62, 81, 207, 325, 369, 377, 378, 380, 381, 382,
]);

const KNOWN_3D_TOYS = Object.freeze({
  "big-teddy-bear": Object.freeze({ skeleton: "DOLL", lnz: "BIGWHITETEDDY", outlined: true, roll: 0, activeGroups: [0, 1], restingClip: 4 }),
  "brown-rag-doll": Object.freeze({ skeleton: "DOLL", lnz: "DOLLY2", outlined: true, roll: 0, activeGroups: [0, 1], restingClip: 4 }),
  "bunny": Object.freeze({ skeleton: "BUNNY", lnz: "BUNNY", outlined: true, roll: 0, activeGroups: [0], restingClip: 0 }),
  "clown-doll": Object.freeze({ skeleton: "DOLL", lnz: "CLOWN", outlined: true, roll: 0, activeGroups: [0, 1], restingClip: 4 }),
  "food-blob": Object.freeze({ skeleton: "FOODBLOB", lnz: "FOODBLOB", outlined: false, roll: 0, activeGroups: [0], restingClip: 0 }),
  "medicine-dropper": Object.freeze({ skeleton: "DROPPER", lnz: "DROPPER", outlined: true, roll: 0, activeGroups: [0], restingClip: 0 }),
  "milk-bottle": Object.freeze({ skeleton: "MILK", lnz: "MILK", outlined: false, roll: 64, activeGroups: [0], restingClip: 0 }),
  "panda-bear": Object.freeze({ skeleton: "DOLL", lnz: "PANDA", outlined: true, roll: 0, activeGroups: [0, 1], restingClip: 4 }),
  "pink-rag-doll": Object.freeze({ skeleton: "DOLL", lnz: "DOLLY", outlined: true, roll: 0, activeGroups: [0, 1], restingClip: 4 }),
  "rattle": Object.freeze({ skeleton: "RATTLE", lnz: "RATTLE", outlined: true, roll: -64, activeGroups: [0], restingClip: 0 }),
  "spoon": Object.freeze({ skeleton: "SPOON", lnz: "SPOON", outlined: true, roll: 0, activeGroups: [0], restingClip: 0 }),
  "teddy-bear": Object.freeze({ skeleton: "DOLL", lnz: "BROWNTEDDY", outlined: true, roll: 0, activeGroups: [0, 1], restingClip: 4 }),
});

const DEFAULT_BABYZ_HEAD_SHOT_ROWS = Object.freeze([
  "1123", "-43", "0", "-1", "43", "7", "0", "32 32", "26 26", "1 -2",
]);

// Room props constructed by each Babyz Area::InitTempAlpo on room entry
// (tools/babyz/room_preview.py, nursery_preview.py, kitchen_preview.py).
// NURSERY_CRIB Front is kept on foregroundRgba so characters placed in the crib stand behind its bars.
export const BABYZ_ROOM_PROPS = Object.freeze({
  playroom: Object.freeze([
    Object.freeze({ stem: "PLAYROOM_WIND", frame: "Window_State0", bounds: "Window_State1" }),
    Object.freeze({ stem: "PLAYROOM_STATIC_WINDOW", frame: "Static_Wind", bounds: "Static_Wind" }),
  ]),
  nursery: Object.freeze([
    Object.freeze({ stem: "NURSERY_L_WIND", frame: "L_Wind_State0", bounds: "L_Wind_State1" }),
    Object.freeze({ stem: "NURSERY_R_WIND", frame: "R_Wind_State0", bounds: "R_Wind_State1" }),
    Object.freeze({ stem: "NURSERY_SPACE_MOBILE", frame: "Normal", bounds: "Normal" }),
    Object.freeze({ stem: "NURSERY_CRIB", frame: "Front", bounds: "Front", foreground: true }),
  ]),
  kitchen: Object.freeze([
    Object.freeze({ stem: "KITCHEN_MWAVE", frame: "MWave_Closed", bounds: "MWave_Entire", ox: 37, oy: 8 }),
    Object.freeze({ stem: "KITCHEN_FR_WIND", frame: "FR_Wind_State0", bounds: "FR_Wind_State1" }),
    Object.freeze({ stem: "KITCHEN_R_WIND", frame: "R_Wind_State0", bounds: "R_Wind_State1" }),
    Object.freeze({ stem: "KITCHEN_L_WIND", frame: "L_Wind_State0", bounds: "L_Wind_State1" }),
    Object.freeze({ stem: "KITCHEN_CLOSET", frame: "CabClosed", bounds: "EntireArea" }),
    Object.freeze({ stem: "KITCHEN_FREEZER_CABINET", frame: "CabClosed", bounds: "EntireArea" }),
    Object.freeze({ stem: "KITCHEN_FRIDGE_CABINET", frame: "CabClosed", bounds: "EntireArea" }),
    Object.freeze({ stem: "KITCHEN_L_CABINET", frame: "CabClosed", bounds: "EntireArea" }),
    Object.freeze({ stem: "KITCHEN_M_CABINET", frame: "CabClosed", bounds: "EntireArea" }),
  ]),
  "family-room": Object.freeze([
    Object.freeze({ stem: "RECORD_CLOSET_MASK", frame: "Mask", bounds: "Mask" }),
    Object.freeze({ stem: "FAMILYROOM_WIND", frame: "Window_State0", bounds: "Window_State1" }),
    Object.freeze({ stem: "FAMILYROOM_FIRE", frame: "FireNormal", bounds: "FireNormal" }),
  ]),
  "clothes-closet": Object.freeze([
    Object.freeze({ stem: "CHANGEROOM_MIRROR", frame: "EntireArea", bounds: "EntireArea", mirror: 215 }),
    Object.freeze({ stem: "CHANGEROOM_DIAPER_GENIE", frame: "Closed", bounds: "Closed" }),
    Object.freeze({ stem: "CHANGEROOM_CLOTHESCLOS", frame: "EntireArea", bounds: "EntireArea" }),
    Object.freeze({ stem: "CHANGEROOM_CLOTHESCLOS_BOTTOM", frame: "EntireArea", bounds: "EntireArea" }),
    Object.freeze({ stem: "CHANGEROOM_MEDCAB", frame: "CabClosed", bounds: "EntireArea" }),
  ]),
  attic: Object.freeze([
    Object.freeze({ stem: "ATTIC_WINDOW", frame: "Window_State0", bounds: "Window_State1" }),
  ]),
  "back-yard": Object.freeze([
    Object.freeze({ stem: "BACKYARD_DINO", frame: "Dino", bounds: "Dino" }),
  ]),
});

function extractRoomBmpPaletteRgb(bmpBytes, fallbackRgb) {
  if (!(bmpBytes instanceof Uint8Array) || bmpBytes.length < 54 || bmpBytes[0] !== 0x42 || bmpBytes[1] !== 0x4d) {
    return fallbackRgb;
  }
  const view = new DataView(bmpBytes.buffer, bmpBytes.byteOffset, bmpBytes.byteLength);
  if (view.getUint32(14, true) !== 40 || view.getUint16(28, true) !== 8) {
    return fallbackRgb;
  }
  const used = Math.min(256, view.getUint32(46, true) || 256);
  if (54 + used * 4 > bmpBytes.length) return fallbackRgb;
  const rgb = fallbackRgb ? new Uint8Array(fallbackRgb) : new Uint8Array(256 * 3);
  for (let i = 0; i < used; i++) {
    const at = 54 + i * 4;
    rgb[i * 3] = bmpBytes[at + 2];
    rgb[i * 3 + 1] = bmpBytes[at + 1];
    rgb[i * 3 + 2] = bmpBytes[at];
  }
  return rgb;
}

function blitBabyzRoomPropFrame(dest, width, height, frame, dx, dy, palRgb, mirrorStrip = 0, mirrorSource = null) {
  if (!frame || frame.width <= 0 || frame.height <= 0) return;
  const left = frame.left + dx;
  const top = frame.top + dy;
  const snapshot = mirrorStrip > 0 ? (mirrorSource ?? dest.slice()) : null;
  for (let fy = 0; fy < frame.height; fy++) {
    const y = top + fy;
    if (y < 0 || y >= height) continue;
    const srcRow = (frame.height - 1 - fy) * frame.stride;
    for (let fx = 0; fx < frame.width; fx++) {
      const x = left + fx;
      if (x < 0 || x >= width) continue;
      const idx = frame.pixels[srcRow + fx];
      const dst = (y * width + x) * 4;
      if (idx === FILMSTRIP_TRANSPARENT) {
        if (mirrorStrip > 0 && snapshot) {
          const srcX = left - mirrorStrip + frame.width - 1 - fx;
          if (srcX >= 0 && srcX < width) {
            const s = (y * width + srcX) * 4;
            dest[dst] = snapshot[s];
            dest[dst + 1] = snapshot[s + 1];
            dest[dst + 2] = snapshot[s + 2];
            dest[dst + 3] = 255;
          }
        }
        continue;
      }
      const p = idx * 3;
      dest[dst] = palRgb[p];
      dest[dst + 1] = palRgb[p + 1];
      dest[dst + 2] = palRgb[p + 2];
      dest[dst + 3] = 255;
    }
  }
}

const short = value => (value << 16) >> 16;

function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return null;
}

function matchesBytes(bytes, at, marker) {
  if (at < 0 || at + marker.length > bytes.length) return false;
  for (let i = 0; i < marker.length; i++) {
    if (bytes[at + i] !== marker[i]) return false;
  }
  return true;
}

function findSequence(bytes, marker, from = 0) {
  const limit = bytes.length - marker.length;
  outer: for (let at = Math.max(0, from); at <= limit; at++) {
    for (let i = 0; i < marker.length; i++) {
      if (bytes[at + i] !== marker[i]) continue outer;
    }
    return at;
  }
  return -1;
}

function babySaveHeaderChecksum(bytes) {
  let total = 0;
  for (let i = 0; i < SAVE_HEADER_SIZE; i++) {
    if (i !== 0x31c && i !== 0x31d) total += bytes[i];
  }
  return total & 0xffff;
}

function hasValidBabyzSaveHeader(bytes) {
  if (!bytes || bytes.length < SAVE_HEADER_SIZE + SAVE_BODY_MARKER.length) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0x318, true) !== SAVE_MAGIC) return false;
  if (view.getUint16(0x31c, true) !== babySaveHeaderChecksum(bytes)) return false;
  const nameEnd = bytes.indexOf(0, 2);
  if (nameEnd < 3 || nameEnd >= 0x102) return false;
  return matchesBytes(bytes, SAVE_HEADER_SIZE, SAVE_BODY_MARKER);
}

export function isBabyzSaveBytes(bytes, fileName = "") {
  if (typeof fileName === "string" && /\.(?:pet|dog|cat|toy|ini)$/i.test(fileName.trim())) {
    return false;
  }
  const data = toBytes(bytes);
  if (!data || data.length === 0) return false;
  return hasValidBabyzSaveHeader(data);
}

let babyzModulesPromise = null;

function loadBabyzModules() {
  babyzModulesPromise ??= Promise.all([
    import("../../babyz/bundle.mjs"),
    import("../../babyz/raw-poses.mjs"),
    import("../../babyz/ball-model-drawing.mjs"),
    import("../../babyz/clothing.mjs"),
    import("../../babyz/save-copy.mjs"),
    import("../../babyz/save-layout.mjs"),
  ]).then(
    ([bundleMod, rawPosesMod, drawingMod, clothingMod, saveCopyMod, saveLayoutMod]) => ({
      openBabyzBundle: bundleMod.openBabyzBundle,
      BABYZ_ROOMS: bundleMod.BABYZ_ROOMS,
      buildBabyLiveFormFromRaw: rawPosesMod.buildBabyLiveFormFromRaw,
      buildToyLiveModelFromRaw: rawPosesMod.buildToyLiveModelFromRaw,
      decodeBabyzTextureBitmap: rawPosesMod.decodeBabyzTextureBitmap,
      parseLnzNumbers: rawPosesMod.parseLnzNumbers,
      parseLnzSections: rawPosesMod.parseLnzSections,
      afterTilt: drawingMod.afterTilt,
      drawModelSurfaces: drawingMod.drawModelSurfaces,
      projectBallModel: drawingMod.projectBallModel,
      createWardrobe: clothingMod.createWardrobe,
      dressedForm: clothingMod.dressedForm,
      readBabySaveParts: saveCopyMod.readBabySaveParts,
      savedBabyAppearance: saveCopyMod.savedBabyAppearance,
      savedBabyCode: saveCopyMod.savedBabyCode,
      savedBabyLayout: saveLayoutMod.savedBabyLayout,
    }),
    error => {
      babyzModulesPromise = null;
      throw error;
    },
  );
  return babyzModulesPromise;
}

function decodeProgramPalette(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw Error("Unsupported Babyz palette resource.");
  }
  const bmpOffset = bytes.length >= 54 && bytes[0] === 0x42 && bytes[1] === 0x4d ? 14 : 0;
  if (bytes.length >= bmpOffset + 40 + 1024) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(bmpOffset, true) === 40 && view.getUint16(bmpOffset + 14, true) === 8) {
      return decodeIndexedTextureDib(bytes).palette;
    }
  }
  if (![768, 1024, 1028, 1032, 1048].includes(bytes.length)) {
    throw Error("Unsupported Babyz palette resource.");
  }
  const stride = bytes.length >= 1024 ? 4 : 3;
  const offset = bytes.length > 1024 ? bytes.length - 1024 : 0;
  return Array.from({ length: 256 }, (_, index) => {
    const at = offset + index * stride;
    const r = bytes[at];
    const g = bytes[at + 1];
    const b = bytes[at + 2];
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  });
}

function parsePaletteRgbTable(palette) {
  const rgb = new Uint8Array(palette.length * 3);
  for (let i = 0; i < palette.length; i++) {
    const value = parseInt(palette[i].slice(1), 16);
    rgb[i * 3] = (value >> 16) & 255;
    rgb[i * 3 + 1] = (value >> 8) & 255;
    rgb[i * 3 + 2] = value & 255;
  }
  return rgb;
}

function aliasLnzColor(value) {
  return Object.hasOwn(LNZ_COLOR_ALIASES, value) ? LNZ_COLOR_ALIASES[value] : value;
}

function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function roomMapping(source, palette) {
  const room = palette.map(color => parseInt(color.slice(1), 16));
  const mask = 0xf0f0f0;
  const system = new Map();
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 238, 239, 240, 241, 242, 243, 244, 245, 246, 247]) {
    if (i < room.length) system.set(room[i] & mask, i);
  }
  const mapping = new Uint8Array(256);
  for (let i = 0; i < source.length && i < 256; i++) {
    const rgb = parseInt(source[i].slice(1), 16);
    if (i > 0 && i < 255 && rgb === room[i]) {
      mapping[i] = i;
      continue;
    }
    const bucket = rgb & mask;
    if (system.has(bucket)) {
      mapping[i] = system.get(bucket);
      continue;
    }
    const center = bucket | (bucket >> 4);
    let best = 1;
    let bestDist = Infinity;
    const limit = Math.min(255, room.length);
    for (let j = 1; j < limit; j++) {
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

function decodeIndexedTextureDib(bytes) {
  const offset = bytes[0] === 0x42 && bytes[1] === 0x4d ? 14 : 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (offset + 40 > bytes.length || view.getUint32(offset, true) !== 40) {
    throw Error("Unsupported texture bitmap header.");
  }
  const width = view.getInt32(offset + 4, true);
  const rawHeight = view.getInt32(offset + 8, true);
  const height = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  const bits = view.getUint16(offset + 14, true);
  const compression = view.getUint32(offset + 16, true);
  const used = view.getUint32(offset + 32, true) || 256;
  if (bits !== 8 || compression !== 0 || width <= 0 || height <= 0 || used > 256) {
    throw Error("Texture bitmap must be an uncompressed 8-bit DIB or BMP.");
  }
  const paletteOffset = offset + 40;
  const pixelOffset = offset ? view.getUint32(10, true) : paletteOffset + used * 4;
  const stride = (width + 3) & ~3;
  if (paletteOffset + used * 4 > bytes.length || pixelOffset + stride * height > bytes.length) {
    throw Error("Truncated 8-bit texture bitmap.");
  }
  const sourcePalette = new Array(used);
  for (let i = 0; i < used; i++) {
    const b = bytes[paletteOffset + i * 4];
    const g = bytes[paletteOffset + i * 4 + 1];
    const r = bytes[paletteOffset + i * 4 + 2];
    sourcePalette[i] = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  }
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const srcRow = topDown ? y : height - 1 - y;
    pixels.set(bytes.subarray(pixelOffset + srcRow * stride, pixelOffset + srcRow * stride + width), y * width);
  }
  return { width, height, pixels, palette: sourcePalette };
}

function parseTextureListRows(rows) {
  return (rows ?? []).map(row => {
    const cleanRow = String(row ?? "").split(/;|\/\//, 1)[0].trim();
    const fields = cleanRow.split(/[\s,]+/).filter(Boolean);
    if (fields.length < 2 || !/^-?\d+$/.test(fields[1])) return null;
    const pathInfo = sanitizeAuthoredTexturePath(fields[0]);
    if (!pathInfo.stem) return null;
    const mode = Number(fields[1]);
    const tile = fields.length >= 4 && /^\d+$/.test(fields[2]) && /^\d+$/.test(fields[3])
      ? [Number(fields[2]), Number(fields[3])]
      : [TILE_SIDE, TILE_SIDE];
    return {
      name: pathInfo.stem,
      rawPath: fields[0],
      fileName: pathInfo.fileName,
      hintPath: pathInfo.hintPath,
      mode,
      tile,
    };
  }).filter(Boolean);
}

function mapTextureColor(bitmap, value, ballColor) {
  let group = Math.floor((ballColor - 10) / 10);
  const shade = (((ballColor - 10) % 10) + 10) % 10;
  if (!bitmap.remap) group = 0;
  let mapped = value;
  if (bitmap.remap && !bitmap.partial && mapped >= 10 && mapped <= 229) {
    mapped = TEXTURE_SHADES[shade][(mapped - 10) % 10] + 10;
  }
  if (bitmap.transparent && mapped === FILMSTRIP_TRANSPARENT) return -1;
  if (bitmap.partial) return mapped < 10 ? (mapped + group * 10 + 10) & 255 : mapped;
  return (mapped + group * 10) & 255;
}

const nearestPaletteLutCache = new WeakMap();

function paletteNearestIndexLut(palette) {
  let cached = nearestPaletteLutCache.get(palette);
  if (cached) return cached;
  const rgb = parsePaletteRgbTable(palette);
  const limit = Math.min(255, palette.length);
  const lut = new Uint8Array(32768);
  for (let key = 0; key < 32768; key++) {
    const r = Math.round(((key >> 10) & 31) * 255 / 31);
    const g = Math.round(((key >> 5) & 31) * 255 / 31);
    const b = Math.round((key & 31) * 255 / 31);
    let best = 1;
    let bestDist = Infinity;
    for (let i = 1; i < limit; i++) {
      if (i === FILMSTRIP_TRANSPARENT) continue;
      const dr = rgb[i * 3] - r;
      const dg = rgb[i * 3 + 1] - g;
      const db = rgb[i * 3 + 2] - b;
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
        if (dist === 0) break;
      }
    }
    lut[key] = best;
  }
  nearestPaletteLutCache.set(palette, lut);
  return lut;
}

function decodeBabyzTextureInput(rawBytes, palette, decodeBabyzTextureBitmap = null) {
  if (!rawBytes) return null;
  if (!(rawBytes instanceof Uint8Array)) return rawBytes;
  if (typeof decodeBabyzTextureBitmap === "function") {
    return decodeBabyzTextureBitmap(rawBytes, palette);
  }
  const offset = rawBytes[0] === 0x42 && rawBytes[1] === 0x4d ? 14 : 0;
  if (offset + 40 <= rawBytes.length) {
    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
    if (view.getUint32(offset, true) === 40 && view.getUint16(offset + 14, true) === 8) {
      return decodeIndexedTextureDib(rawBytes);
    }
  }
  const decoded = decodeBmpRgba(rawBytes);
  if (decoded.width > MAX_TILE_SIDE || decoded.height > MAX_TILE_SIDE) {
    throw Error("Texture bitmap exceeds 1024 × 1024 pixels.");
  }
  const lut = paletteNearestIndexLut(palette);
  const total = decoded.width * decoded.height;
  const pixels = new Uint8Array(total);
  const rgba = decoded.rgba;
  for (let i = 0; i < total; i++) {
    const at = i * 4;
    const r = rgba[at], g = rgba[at + 1], b = rgba[at + 2];
    if (r === 255 && g === 0 && b === 255) {
      pixels[i] = FILMSTRIP_TRANSPARENT;
    } else {
      const r5 = Math.round(r * 31 / 255);
      const g5 = Math.round(g * 31 / 255);
      const b5 = Math.round(b * 31 / 255);
      pixels[i] = lut[(r5 << 10) | (g5 << 5) | b5];
    }
  }
  return { width: decoded.width, height: decoded.height, pixels, palette: null };
}

function prepareNormalizedTextureBitmap(rawBytes, mode, tile, palette) {
  if (!rawBytes || !Array.isArray(tile) || tile.length < 2) return null;
  const surfaceWidth = tile[0];
  const surfaceHeight = tile[1];
  if (
    !Number.isInteger(surfaceWidth) || !Number.isInteger(surfaceHeight) ||
    surfaceWidth < 1 || surfaceWidth > MAX_TILE_SIDE || surfaceHeight < 1 || surfaceHeight > MAX_TILE_SIDE
  ) {
    return null;
  }
  let decoded;
  try {
    decoded = decodeBabyzTextureInput(rawBytes, palette);
  } catch {
    return null;
  }
  if (!decoded) return null;
  let { width, height, pixels } = decoded;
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
  if (Array.isArray(decoded.palette) && decoded.palette.length && palette.length) {
    const map = roomMapping(decoded.palette, palette);
    pixels = Uint8Array.from(pixels, idx => map[idx]);
  }
  let transparent = false;
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i] === FILMSTRIP_TRANSPARENT) {
      transparent = true;
      break;
    }
  }
  return {
    width,
    height,
    ...(surfaceWidth !== TILE_SIDE ? { surfaceWidth } : {}),
    ...(surfaceHeight !== TILE_SIDE ? { surfaceHeight } : {}),
    pixelsBase64: bytesToBase64(pixels),
    remap: mode > 0,
    partial: mode >= 2,
    transparent,
  };
}

function parseHeadShotRows(rows, source, frameCount, parseLnzNumbers) {
  if (!Array.isArray(rows) || rows.length < 10) return null;
  const readRow = (index, count) => {
    const values = parseLnzNumbers(rows[index] ?? "").slice(0, count);
    if (values.length !== count || !values.every(Number.isInteger)) return null;
    return values;
  };
  const frame = readRow(0, 1);
  const yaw = readRow(1, 1);
  const roll = readRow(2, 1);
  const tilt = readRow(3, 1);
  const headTurn = readRow(4, 1);
  const headNod = readRow(5, 1);
  const headCock = readRow(6, 1);
  const closure = readRow(7, 2);
  const slant = readRow(8, 2);
  const gaze = readRow(9, 2);
  if (!frame || !yaw || !roll || !tilt || !headTurn || !headNod || !headCock || !closure || !slant || !gaze) {
    return null;
  }
  const [rightClosure, leftClosure] = closure;
  const [rightSlant, leftSlant] = slant;
  const [gx, gy] = gaze;
  const safeFrame = frameCount > 0 ? Math.max(0, Math.min(frameCount - 1, frame[0])) : Math.max(0, frame[0]);
  return {
    source,
    frame: safeFrame,
    actorRotation: {
      yaw: wrapTurn(yaw[0]),
      pitch: wrapTurn(tilt[0]),
      roll: wrapTurn(roll[0]),
      tilt: 0,
    },
    headRotation: [wrapTurn(headTurn[0]), wrapTurn(headNod[0]), wrapTurn(headCock[0])],
    eyelids: {
      leftClosure: Math.max(0, Math.min(100, leftClosure)),
      rightClosure: Math.max(0, Math.min(100, rightClosure)),
      leftSlant: Math.max(-100, Math.min(100, leftSlant)),
      rightSlant: Math.max(-100, Math.min(100, rightSlant)),
    },
    gaze: gx || gy ? { mode: 1, x: gx, y: gy } : null,
  };
}

function parseBabyzHeadShot(sections, frameCount, parseLnzNumbers) {
  return (
    parseHeadShotRows(sections["head shot"], "definition", frameCount, parseLnzNumbers) ??
    parseHeadShotRows(DEFAULT_BABYZ_HEAD_SHOT_ROWS, "species", frameCount, parseLnzNumbers)
  );
}

function normalizeSeed(seed) {
  if (seed === null || seed === undefined || seed === "") return 1;
  const parsed = Number(seed);
  if (!Number.isInteger(parsed) || parsed < 1) return 1;
  return parsed > 0xffffffff ? (parsed >>> 0) || 1 : parsed;
}

// Resolve BABYMASTER + appearance LNZ variation branches and apply [Color Info Override],
// [Ball Size Override], [Outline Color Override], color aliases, and line outline defaults.
function resolveBabySections({
  masterText,
  appearanceText,
  seed,
  savedText = "",
  parseLnzSections,
  parseLnzNumbers,
}) {
  const resolvedSeed = normalizeSeed(seed);
  const master = masterText ? parseLnzSections(masterText, { variationSeed: resolvedSeed }) : {};
  const own = appearanceText ? parseLnzSections(appearanceText, { variationSeed: resolvedSeed }) : {};
  const sections = Object.create(null);
  for (const source of [master, own]) {
    for (const [key, rows] of Object.entries(source)) {
      sections[key] = rows.slice();
    }
  }
  if (savedText) {
    const saved = parseLnzSections(savedText, { variationSeed: null });
    for (const [key, rows] of Object.entries(saved)) {
      if (Array.isArray(rows) && rows.length > 0) sections[key] = rows.slice();
    }
  }

  const base = (sections["ballz info"] ?? []).slice();
  const added = (sections["add ball"] ?? []).slice();

  for (let i = 0; i < base.length; i++) {
    const fields = parseLnzNumbers(base[i]).map(Math.trunc);
    if (fields.length >= 8) {
      fields[0] = aliasLnzColor(fields[0]);
      if (fields[1] >= 0) fields[1] = aliasLnzColor(fields[1]);
      base[i] = fields.slice(0, 8).join(", ");
    }
  }

  for (let i = 0; i < added.length; i++) {
    const fields = parseLnzNumbers(added[i]).map(Math.trunc);
    if (fields.length === 13) fields.push(-1);
    if (fields.length >= 14) {
      fields[4] = aliasLnzColor(fields[4]);
      if (fields[5] >= 0) fields[5] = aliasLnzColor(fields[5]);
      added[i] = fields.slice(0, fields.length >= 15 ? 15 : 14).join(", ");
    }
  }

  sections["ballz info"] = base;
  sections["add ball"] = added;

  const paint = (sections["paint ballz"] ?? []).slice();
  for (let i = 0; i < paint.length; i++) {
    let values = parseLnzNumbers(paint[i]);
    if (values.length === 13 && values[12] === 0) values = values.slice(0, 12);
    if (values.length === 11 || values.length === 12) {
      values[5] = aliasLnzColor(Math.trunc(values[5]));
      paint[i] = values.join(", ");
    }
  }
  if (paint.length) sections["paint ballz"] = paint;

  const overrides = [
    ["color info override", 0, 4, true],
    ["ball size override", 5, 10, false],
    ["outline color override", 1, 5, true],
  ];
  for (const [name, baseColumn, addedColumn, isColor] of overrides) {
    const rows = sections[name] ?? [];
    delete sections[name];
    for (const row of rows) {
      const values = parseLnzNumbers(row);
      if (values.length < 2 || !Number.isInteger(values[0]) || !Number.isInteger(values[1])) continue;
      const ballIndex = values[0];
      const value = isColor && values[1] >= 0 ? aliasLnzColor(values[1]) : values[1];
      if (ballIndex >= 0 && ballIndex < base.length) {
        const fields = parseLnzNumbers(base[ballIndex]).map(Math.trunc);
        if (fields.length > baseColumn) {
          fields[baseColumn] = value;
          base[ballIndex] = fields.join(", ");
        }
      } else if (ballIndex >= base.length && ballIndex < base.length + added.length) {
        const slot = ballIndex - base.length;
        const fields = parseLnzNumbers(added[slot]).map(Math.trunc);
        if (fields.length > addedColumn) {
          fields[addedColumn] = value;
          added[slot] = fields.join(", ");
        }
      }
    }
  }

  const totalBallCount = base.length + added.length;
  if (sections.move) {
    sections.move = sections.move.filter(row => {
      const values = parseLnzNumbers(row);
      if ((values.length !== 4 && values.length !== 5) || !values.every(Number.isInteger)) return false;
      const target = values[0];
      const ref = values.length === 5 ? values[4] : target;
      return target >= 0 && target < base.length && ref >= 0 && ref < base.length;
    });
  }
  if (sections["project ball"]) {
    sections["project ball"] = sections["project ball"].filter(row => {
      const values = parseLnzNumbers(row);
      if (values.length !== 3 || !values.every(Number.isInteger)) return false;
      return values[0] >= 0 && values[0] < totalBallCount && values[1] >= 0 && values[1] < totalBallCount;
    });
  }

  if (sections.linez) {
    sections.linez = sections.linez.map(row => {
      const fields = parseLnzNumbers(row).map(Math.trunc);
      if (fields.length === 8) {
        fields.push(fields[4] === -1 && fields[5] === -1 ? -1 : 0);
      }
      if (fields.length === 9 || fields.length === 10) {
        if (fields[3] >= 0) fields[3] = aliasLnzColor(fields[3]);
        if (fields[4] >= 0) fields[4] = aliasLnzColor(fields[4]);
        if (fields[5] >= 0) fields[5] = aliasLnzColor(fields[5]);
        if (fields[8] === -2) fields[8] = fields[4] === -1 && fields[5] === -1 ? -1 : 0;
        return fields.join(", ");
      }
      return row;
    });
  }

  if (sections.polygons) {
    sections.polygons = sections.polygons.map(row => {
      const fields = parseLnzNumbers(row).map(Math.trunc);
      if (fields.length === 9 || fields.length === 10) {
        fields[4] = aliasLnzColor(fields[4]);
        if (fields[5] >= 0) fields[5] = aliasLnzColor(fields[5]);
        if (fields[6] >= 0) fields[6] = aliasLnzColor(fields[6]);
        return fields.join(", ");
      }
      return row;
    });
  }

  if (Array.isArray(sections["eyelash info"]) && sections["eyelash info"].length >= 4) {
    const lashRows = sections["eyelash info"].slice();
    const colorMatch = /^\s*([-+]?\d+)/.exec(lashRows[3]);
    if (colorMatch) {
      const rawColor = Number(colorMatch[1]);
      if (rawColor >= 0) {
        lashRows[3] = String(aliasLnzColor(rawColor));
        sections["eyelash info"] = lashRows;
      }
    }
  }

  return sections;
}

function serializeLnzSections(sections) {
  const chunks = [];
  for (const [name, rows] of Object.entries(sections)) {
    if (!Array.isArray(rows) || !rows.length) continue;
    chunks.push(`[${name}]\n${rows.join("\n")}`);
  }
  return chunks.join("\n\n") + "\n";
}

function parseClzGarment(text, garmentName, parseLnzNumbers) {
  const lines = text
    .split(/\r\n|\r|\n/)
    .map(raw => raw.split(/;|\/\//, 1)[0].trim())
    .filter(line => line && line !== "##");
  const isFlat = lines[0] === "[Flat Clothing]";
  if (
    lines.length < 2 ||
    (!isFlat && lines[0] !== "[Add Clothing]") ||
    !ALL_CLOTHING_KINDS.includes(lines[1]) ||
    isFlat !== FLAT_CLOTHING_KINDS.includes(lines[1]) ||
    lines.filter(line => line === "end").length < 2
  ) {
    throw Error(`Unsupported Babyz clothing description: ${garmentName}.`);
  }
  const parts = [[]];
  for (const line of lines.slice(2)) {
    if (line === "end") parts.push([]);
    else parts[parts.length - 1].push(line);
  }
  const kind = ALL_CLOTHING_KINDS.indexOf(lines[1]) + 1;
  const [textures, rows, paints] = parts;

  if (!isFlat) {
    const numRows = rows.map(row => parseLnzNumbers(row).map(Math.trunc));
    const [scalesRow, ...rawBallRows] = numRows;
    if (!scalesRow || (scalesRow.length !== 3 && scalesRow.length !== 5) || !rawBallRows.length) {
      throw Error(`Unsupported added clothing balls in ${garmentName}.`);
    }
    const ballRows = rawBallRows.map(row => row.slice(0, 11));
    if (ballRows.some(row => row.length < 11)) {
      throw Error(`Truncated added clothing ball row in ${garmentName}.`);
    }
    const balls = [];
    for (let index = 0; index < ballRows.length; index++) {
      const [baseIdx, rawX, rawY, rawZ, fill, edge, fuzz, group, outline, size, texture] = ballRows[index];
      const x = rawX + (index > 0 ? balls[baseIdx][0] : 0);
      const y = rawY + (index > 0 ? balls[baseIdx][1] : 0);
      const z = rawZ + (index > 0 ? balls[baseIdx][2] : 0);
      balls.push([
        x, y, z,
        aliasLnzColor(fill),
        edge >= 0 ? aliasLnzColor(edge) : edge,
        fuzz, outline, size, group, texture,
      ]);
    }
    const drawnLines = [];
    for (const rawLine of paints) {
      const fields = parseLnzNumbers(rawLine).map(Math.trunc);
      if (fields.length < 2 || fields.length > 10) {
        throw Error(`Unsupported clothing line in ${garmentName}.`);
      }
      const padded = [...fields, ...CLOTHING_LINE_DEFAULTS.slice(fields.length - 2)];
      const [start, end, fuzz, rawFill, rawLeft, rawRight, firstWidth, lastWidth, rawOutline, mode] = padded;
      const fill = rawFill >= 0 ? aliasLnzColor(rawFill) : rawFill;
      const left = rawLeft >= 0 ? aliasLnzColor(rawLeft) : rawLeft;
      const right = rawRight >= 0 ? aliasLnzColor(rawRight) : rawRight;
      const outline = rawOutline === -2 ? (left === -1 && right === -1 ? -1 : 0) : rawOutline;
      drawnLines.push([start, end, fill, left, right, firstWidth, lastWidth, outline, fuzz, mode]);
    }
    return {
      isFlat: false,
      kind,
      textures,
      parent: Math.abs(ballRows[0][0]),
      scales: [scalesRow[0], scalesRow[1], scalesRow[2]],
      balls,
      lines: drawnLines,
    };
  }

  const flatBalls = rows.map(row => {
    const fields = parseLnzNumbers(row).map(Math.trunc);
    if (fields.length !== 8) throw Error(`Unsupported flat clothing row in ${garmentName}.`);
    const [ball, fill, edge, fuzz, outline, difference, group, texture] = fields;
    return [
      ball,
      aliasLnzColor(fill),
      edge >= 0 ? aliasLnzColor(edge) : edge,
      fuzz, outline, difference, group, texture,
    ];
  });
  const flatPaints = [];
  for (const rawPaint of paints) {
    let values = parseLnzNumbers(rawPaint);
    if (values.length === 13 && values[12] === 0) values = values.slice(0, 12);
    if (values.length !== 11 && values.length !== 12) continue;
    const [ux, uy, uz] = values.slice(2, 5);
    const length = Math.hypot(ux, uy, uz);
    if (!Number.isFinite(length) || values[8] !== -1 || values[1] < 0 || values[1] > 100) continue;
    flatPaints.push({
      ball: Math.trunc(values[0]),
      size: Math.trunc(values[1]),
      direction: length ? [ux / length, uy / length, uz / length] : [0, 0, 0],
      fill: aliasLnzColor(Math.trunc(values[5])),
      fuzz: Math.trunc(values[7]),
      texture: Math.trunc(values[10]),
      project: values.length === 12 ? Boolean(values[11]) : true,
    });
  }
  return {
    isFlat: true,
    kind,
    textures,
    balls: flatBalls,
    paints: flatPaints,
  };
}

function displayGarmentLabelFromKey(garmentKey) {
  const m = /^custom-babyz:\d+:(.+)$/.exec(String(garmentKey ?? ""));
  return (m ? m[1] : String(garmentKey ?? "")).trim() || "Clothing";
}

function convertGarmentsForForm({
  parsedGarments,
  baseForm,
  palette,
  bitmapByStem,
  bitmapByGarmentKey = null,
  resolveBitmap = null,
  resolveBitmapRecord = null,
  clothingAdjustments = null,
  garmentPalettesByKey = null,
}) {
  const entries = new Map();
  const textures = [];
  const converted = Object.create(null);
  const headSet = new Set(baseForm.head?.balls ?? []);
  const textureNames = new Set();
  const missingTextures = new Set();
  const detailsByGarmentKey = new Map();

  for (const [name, garment] of Object.entries(parsedGarments)) {
    const palSpec = garmentPalettesByKey?.get(name) ?? null;
    const flatPalette = palSpec?.paletteHex ?? null;
    const addedPalette = palSpec
      ? (palSpec.addballzHex === undefined ? flatPalette : palSpec.addballzHex)
      : null;
    const boundPalette = garment.isFlat ? flatPalette : addedPalette;
    const activeGarmentPalette = boundPalette ?? palette;
    const palTag = boundPalette
      ? (garment.isFlat
        ? (palSpec?.paletteId || "custom-flat")
        : (palSpec?.addballzKey && palSpec.addballzKey !== ":same"
          ? palSpec.addballzKey
          : (palSpec?.paletteId || "custom-added")))
      : "default";

    const ownBitmaps = bitmapByGarmentKey?.get(name) ?? null;
    const texSpecs = parseTextureListRows(garment.textures);
    const garmentRows = [];
    const garmentSourceLabel = `clothes: ${displayGarmentLabelFromKey(name)}`;
    const normalizedBitmaps = texSpecs.map(spec => {
      textureNames.add(spec.name);
      let raw = null;
      let status = "missing";
      if (ownBitmaps?.get(spec.name)) {
        raw = ownBitmaps.get(spec.name);
        status = "bundled";
      } else if (typeof resolveBitmapRecord === "function") {
        const rec = resolveBitmapRecord(spec.name);
        if (rec?.bytes) {
          raw = rec.bytes;
          status = rec.source;
        }
      } else if (typeof resolveBitmap === "function") {
        const bytes = resolveBitmap(spec.name);
        if (bytes) {
          raw = bytes;
          status = "uploaded";
        }
      }
      if (!raw && bitmapByStem.get(spec.name)) {
        raw = bitmapByStem.get(spec.name);
        status = "bundled";
      }
      const prepared = raw
        ? prepareNormalizedTextureBitmap(raw, spec.mode, spec.tile, activeGarmentPalette)
        : null;
      if (!prepared) {
        status = "missing";
        missingTextures.add(spec.name);
      }
      garmentRows.push({
        stem: spec.name,
        fileName: spec.fileName,
        hintPath: spec.hintPath,
        status,
        source: garmentSourceLabel,
      });
      return prepared;
    });
    detailsByGarmentKey.set(name, garmentRows);

    const resolveClothingTexture = (number, fill) => {
      if (number < 0 || number >= normalizedBitmaps.length || fill < 10 || fill > 229) return -1;
      const bmp = normalizedBitmaps[number];
      if (!bmp) return -1;
      const colors = Array.from({ length: 256 }, (_, v) => mapTextureColor(bmp, v, fill));
      if (!colors.some(c => c >= 0)) return -1;
      const key = `${palTag}:${bmp.pixelsBase64}:${bmp.width}:${bmp.surfaceWidth ?? TILE_SIDE}x${bmp.surfaceHeight ?? TILE_SIDE}:${colors.join(",")}`;
      if (!entries.has(key)) {
        entries.set(key, textures.length);
        textures.push({
          width: bmp.width,
          height: bmp.height,
          ...(bmp.surfaceWidth !== undefined ? { surfaceWidth: bmp.surfaceWidth } : {}),
          ...(bmp.surfaceHeight !== undefined ? { surfaceHeight: bmp.surfaceHeight } : {}),
          pixels: bmp.pixelsBase64,
          colors,
          ...(boundPalette ? { palette: boundPalette } : {}),
        });
      }
      return entries.get(key);
    };

    if (!garment.isFlat) {
      const parent = garment.parent;
      const parentSize = baseForm.balls[parent]?.diameter ?? 40;
      const [points, balls, base] = garment.scales;
      const entry = {
        kind: garment.kind,
        balls: [],
        paintBalls: [],
        parent,
        head: headSet.has(parent),
        size: parentSize,
        scales: [points / baseForm.scales.points, balls / baseForm.scales.balls, base],
        lines: garment.lines,
        added: garment.balls.map(([x, y, z, fill, edge, fuzz, outline, size, , texNum]) => [
          x, y, z, size, fill, edge, fuzz, outline, resolveClothingTexture(texNum, fill),
        ]),
        addedPalette,
      };
      if (clothingAdjustments?.[garment.kind]) {
        entry.adjustment = clothingAdjustments[garment.kind];
      }
      converted[name] = entry;
    } else {
      converted[name] = {
        kind: garment.kind,
        flatPalette,
        balls: garment.balls
          .filter(([ball]) => ball >= 0 && ball < baseForm.balls.length)
          .map(([ball, fill, edge, fuzz, outline, difference, , texNum]) => [
            ball, fill, edge, fuzz, outline, difference, resolveClothingTexture(texNum, fill),
          ]),
        paintBalls: garment.paints
          .filter(paint => paint.ball >= 0 && paint.ball < baseForm.balls.length)
          .map(paint => ({
            ball: paint.ball,
            size: paint.size,
            direction: paint.direction,
            project: paint.project,
            fill: paint.fill,
            fuzz: paint.fuzz,
            texture: resolveClothingTexture(paint.texture, paint.fill),
          })),
      };
    }
  }

  return { garments: converted, textures, textureNames, missingTextures, detailsByGarmentKey };
}

function applyGarmentPalettesToDressedForm(dressed, baseForm, convertedGarments, wornKeys) {
  if (!wornKeys.length) return dressed;
  let ballsChanged = false;
  const balls = dressed.balls.slice();

  // 1. Flat garments restyle base balls: assign explicit flatPalette or clear any underlying body-paint custom palette.
  const coveredBaseBalls = new Set();
  for (const gKey of wornKeys) {
    const g = convertedGarments[gKey];
    if (!g || g.added) continue;
    const flatPal = g.flatPalette ?? null;
    for (const [ballIdx] of g.balls) {
      coveredBaseBalls.add(ballIdx);
      const cur = balls[ballIdx];
      if (!cur) continue;
      if (flatPal) {
        balls[ballIdx] = { ...cur, palette: flatPal, outlinePalette: flatPal };
        ballsChanged = true;
      } else if (cur.palette || cur.outlinePalette) {
        const nextBall = { ...cur };
        delete nextBall.palette;
        delete nextBall.outlinePalette;
        balls[ballIdx] = nextBall;
        ballsChanged = true;
      }
    }
  }

  // 2. Added garments append balls past baseForm.balls.length and lines past baseForm.lines.length in worn order.
  let addedBallCursor = baseForm.balls.length;
  let addedLineCursor = baseForm.lines.length;
  let lines = null;
  for (const gKey of wornKeys) {
    const g = convertedGarments[gKey];
    if (!g?.added) continue;
    const addPal = g.addedPalette ?? null;
    const ballCount = g.added.length;
    const lineCount = g.lines?.length ?? 0;
    if (addPal) {
      for (let i = 0; i < ballCount; i++) {
        const at = addedBallCursor + i;
        if (balls[at]) {
          balls[at] = { ...balls[at], palette: addPal, outlinePalette: addPal };
          ballsChanged = true;
        }
      }
      if (lineCount > 0) {
        lines ??= dressed.lines.slice();
        for (let i = 0; i < lineCount; i++) {
          const at = addedLineCursor + i;
          if (lines[at]) {
            lines[at] = { ...lines[at], palette: addPal, edgePalette: addPal };
          }
        }
      }
    }
    addedBallCursor += ballCount;
    addedLineCursor += lineCount;
  }

  // 3. Flat garment paintBalls follow kept baseForm paintBalls in worn order.
  const keptBasePaintsCount = baseForm.paintBalls.filter(p => !coveredBaseBalls.has(p.ball)).length;
  let paintCursor = keptBasePaintsCount;
  let paintBalls = null;
  for (const gKey of wornKeys) {
    const g = convertedGarments[gKey];
    if (!g || g.added) continue;
    const count = g.paintBalls?.length ?? 0;
    const flatPal = g.flatPalette ?? null;
    if (count > 0 && flatPal) {
      paintBalls ??= dressed.paintBalls.slice();
      for (let i = 0; i < count; i++) {
        const at = paintCursor + i;
        if (paintBalls[at]) {
          paintBalls[at] = { ...paintBalls[at], palette: flatPal };
        }
      }
    }
    paintCursor += count;
  }

  if (!ballsChanged && !lines && !paintBalls) return dressed;
  return {
    ...dressed,
    ...(ballsChanged ? { balls } : {}),
    ...(lines ? { lines } : {}),
    ...(paintBalls ? { paintBalls } : {}),
  };
}

function bodyFatnessLevel(fatness) {
  if (!Number.isFinite(fatness) || fatness < 0 || fatness > 100) return 50;
  if (fatness < 20) return 50 - Math.trunc(((20 - fatness) * 50) / 20);
  return fatness > 75 ? 50 + (fatness - 75) * 2 : 50;
}

function applyBodyFatness(form, fatness) {
  const level = bodyFatnessLevel(fatness);
  if (level === 50 || !form.thinFat?.length) return form;
  const balls = form.balls.slice();
  const grown = { ...form.grown };
  for (const [index, thin, fat] of form.thinFat) {
    if (index < 0 || index >= balls.length) continue;
    const change = level < 50 ? thin : fat;
    const delta = change - Math.trunc((change * (level < 50 ? level : 100 - level)) / 50);
    balls[index] = { ...balls[index], diameter: balls[index].diameter + delta };
    grown[index] = (form.grown?.[index] ?? 0) + delta;
  }
  return { ...form, balls, grown };
}

function applyBinaryColorOverrides(form, overrides) {
  if (!overrides) return form;
  let next = form;
  if (Array.isArray(overrides.fills) && overrides.fills.length) {
    const fills = overrides.fills;
    const balls = next.balls.map((ball, i) =>
      fills[i] === undefined ? ball : { ...ball, fill: fills[i], texture: null },
    );
    const lines = next.lines.map(line =>
      line.fill >= 0 && (fills[line.start] !== undefined || fills[line.end] !== undefined)
        ? { ...line, fill: -2 }
        : line,
    );
    let lidColors = next.lidColors;
    const skinBall = overrides.lidSkinBall ?? 63;
    if (lidColors && skinBall >= 0 && skinBall < balls.length) {
      lidColors = { ...lidColors, skin: next.palette[balls[skinBall].fill] };
    }
    next = { ...next, balls, lines, ...(lidColors ? { lidColors } : {}) };
  }
  if (overrides.lid !== undefined && next.lidColors && next.palette[overrides.lid]) {
    next = { ...next, lidColors: { ...next.lidColors, upper: next.palette[overrides.lid] } };
  }
  return next;
}

function readClothingSlotsAt(bytes, slotsAt) {
  if (!Number.isInteger(slotsAt) || slotsAt < 0 || slotsAt + 21 * SAVE_RECORD_SIZE > bytes.length) {
    return [];
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder("windows-1252");
  const worn = [];
  for (let kind = 1; kind <= 17; kind++) {
    const base = slotsAt + kind * SAVE_RECORD_SIZE;
    if (view.getInt32(base, true) !== kind) continue;
    const pathSlice = bytes.subarray(base + 4, base + 4 + SAVE_MODULE_SIZE);
    const end = pathSlice.indexOf(0);
    const rawPath = decoder.decode(end >= 0 ? pathSlice.subarray(0, end) : pathSlice).trim();
    if (!rawPath) continue;
    const stem = rawPath.split(/[\\/]/).pop().replace(/\.clo$/i, "").trim();
    if (stem) worn.push(stem);
  }
  return worn;
}

function extractSavedBabyData(bytes, mods) {
  const parts = mods.readBabySaveParts(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let layout = null;
  try {
    layout = mods.savedBabyLayout(bytes);
  } catch {
    layout = null;
  }
  let code = null;
  try {
    code = mods.savedBabyCode(bytes);
  } catch {
    code = null;
  }
  let appearanceCode = null;
  try {
    appearanceCode = mods.savedBabyAppearance(bytes, layout);
  } catch {
    appearanceCode = null;
  }

  const seed = (layout?.variationSeed ?? code?.seed ?? (view.byteLength >= 0x488 ? view.getUint32(0x484, true) : 0)) || 1;
  const rawFatness = parts.bodyEnd >= SAVE_BRAINS_OFFSET + 12 ? view.getInt32(SAVE_BRAINS_OFFSET + 8, true) : 50;
  const fatness = rawFatness >= 0 && rawFatness <= 100 ? rawFatness : (code?.fatness ?? 50);

  let savedLnzText = "";
  let slotsOffset = Array.isArray(layout?.wardrobeAt) ? layout.wardrobeAt[0] : -1;
  let binaryOverrides = null;

  if (parts.bodyEnd > SAVE_FIRST_CACHE_OFFSET && matchesBytes(bytes, SAVE_CACHE_MARKER_OFFSET, SAVE_BODY_MARKER)) {
    const firstEnd = findSequence(bytes, SAVE_CACHE_END, SAVE_FIRST_CACHE_OFFSET);
    if (firstEnd > SAVE_FIRST_CACHE_OFFSET && firstEnd < parts.bodyEnd) {
      const secondStart = firstEnd + SAVE_CACHE_END.length;
      const secondEnd = findSequence(bytes, SAVE_CACHE_END, secondStart);
      const cacheSlice = bytes.subarray(SAVE_FIRST_CACHE_OFFSET, firstEnd);
      savedLnzText = new TextDecoder("windows-1252").decode(cacheSlice);
      if (slotsOffset < 0 && secondEnd >= secondStart) {
        const candidateSlots = secondEnd + SAVE_CACHE_END.length + 4;
        if (candidateSlots + 21 * SAVE_RECORD_SIZE <= parts.bodyEnd) {
          slotsOffset = candidateSlots;
        }
      }
    }
    if (bytes[SAVE_COLORS_FLAGS_OFFSET] === 1 && bytes[SAVE_COLORS_FLAGS_OFFSET + 1] === 0) {
      const lid = view.getInt32(SAVE_COLORS_FLAGS_OFFSET + 2, true);
      const maskAt = SAVE_COLORS_FLAGS_OFFSET + 6 + 4;
      const ballsAt = maskAt + 645 + 4 + 60 + 4;
      const fills = [];
      if (ballsAt + 645 * 4 <= parts.bodyEnd) {
        for (let i = 0; i < 645; i++) {
          if (!bytes[maskAt + i]) continue;
          const fill = view.getInt32(ballsAt + i * 4, true);
          if (fill >= 0 && fill <= 255) fills[i] = fill;
        }
      }
      binaryOverrides = {
        ...(lid >= 0 && lid <= 255 ? { lid } : {}),
        ...(fills.length ? { fills } : {}),
        ...(layout?.materials?.lidSkinBall !== undefined ? { lidSkinBall: layout.materials.lidSkinBall } : {}),
      };
    }
  }

  if (!binaryOverrides && (layout?.materials?.fills || layout?.materials?.lid !== undefined)) {
    binaryOverrides = {
      ...(layout.materials.lid !== undefined ? { lid: layout.materials.lid } : {}),
      ...(layout.materials.fills ? { fills: layout.materials.fills } : {}),
      ...(layout.materials.lidSkinBall !== undefined ? { lidSkinBall: layout.materials.lidSkinBall } : {}),
    };
  }

  if (!appearanceCode && savedLnzText) {
    const match = /\[little one\]\s*[\r\n]+\s*([a-z]{2,4})\.lnz/i.exec(savedLnzText);
    if (match) appearanceCode = match[1].toUpperCase();
  }

  const childFallback = parts.loadType === 2 ? "SH" : parts.loadType === 3 ? "CR" : "CU";
  const wornClothes = slotsOffset >= 0 ? readClothingSlotsAt(bytes, slotsOffset) : [];

  return {
    name: parts.name,
    appearanceCode: appearanceCode || childFallback,
    seed,
    fatness,
    savedLnzText,
    wornClothes,
    binaryOverrides,
    clothingAdjustments: layout?.materials?.clothingAdjustments ?? null,
  };
}

function babyDepthOrder(form) {
  const groups = form.addedGroups;
  const maxBalls = Math.max(645, form.balls.length);
  const groupActivity = Array.from({ length: 16 }, (_, group) =>
    group === 0 ? 100 : groups.includes(group) ? 0 : -1,
  );
  return updateNativeDepthOrderGroups(
    createNativeDepthOrderState(form.baseBallCount, form.balls.length, maxBalls),
    { groupActivity, addedGroups: groups, headBalls: form.tears },
    maxBalls,
  );
}

const offsetScratch = new Int32Array(3);
const isOffsetWord = value => typeof value === "number" && Number.isInteger(value) && value >= -65535 && value <= 65535;
const isAngleByte = value => typeof value === "number" && ((value << 24) >> 24) === value;

function attachedRecord(records, place) {
  const [parent, dx, dy, dz] = place;
  const record = records[parent];
  if (!record) return null;
  if (
    record.length === 6 &&
    isOffsetWord(dx) && isOffsetWord(dy) && isOffsetWord(dz) &&
    isAngleByte(record[3]) && isAngleByte(record[4]) && isAngleByte(record[5])
  ) {
    offsetScratch[0] = dx;
    offsetScratch[1] = dy;
    offsetScratch[2] = dz;
    rotateNativeAddedOffsetInPlace(offsetScratch, record[3], record[4], record[5]);
    return [
      short(record[0] + offsetScratch[0]),
      short(record[1] + offsetScratch[1]),
      short(record[2] + offsetScratch[2]),
      record[3], record[4], record[5],
    ];
  }
  const turned = rotateRawOffset([dx, dy, dz], record.slice(3));
  return [
    short(record[0] + turned[0]),
    short(record[1] + turned[1]),
    short(record[2] + turned[2]),
    record[3], record[4], record[5],
  ];
}

function applyBabyBodyLook(baseDressed, look) {
  let form = applyBodyFatness(baseDressed, look.fatness);
  const ageRatio = look.age < 100 ? 0.72 + 0.28 * (look.age / 100) : 1;
  const ageHeadBoost = look.age < 100 ? 1 + 0.16 * (1 - look.age / 100) : 1;
  const pFactor = ageRatio * (look.bodyScale / 100);
  const bFactor = pFactor * (look.ballScale / 100);
  const headRatio = (look.headSize / 100) * ageHeadBoost;
  const pawRatio = look.pawSize / 100;

  if (Math.abs(pFactor - 1) < 1e-4 && Math.abs(bFactor - 1) < 1e-4 &&
      Math.abs(headRatio - 1) < 1e-4 && Math.abs(pawRatio - 1) < 1e-4 &&
      look.fuzzDelta === 0) {
    return form;
  }

  const headSet = new Set(form.head?.balls ?? []);
  const eyeSet = new Set((form.eyes ?? []).flatMap(e => [e.eye, e.iris]).filter(Number.isInteger));
  const balls = form.balls.map(b => ({ ...b }));
  const grown = { ...(form.grown ?? {}) };

  if (Math.abs(headRatio - 1) >= 1e-4) {
    for (const idx of headSet) {
      if (idx >= 0 && idx < balls.length && balls[idx].sizeReference === undefined) {
        const nextD = Math.max(1, Math.round(balls[idx].diameter * headRatio));
        grown[idx] = (grown[idx] ?? 0) + (nextD - balls[idx].diameter);
        balls[idx].diameter = nextD;
      }
    }
  }
  if (Math.abs(pawRatio - 1) >= 1e-4) {
    for (const idx of BABYZ_FOOT_BALLS) {
      if (idx >= 0 && idx < balls.length && balls[idx].sizeReference === undefined) {
        const nextD = Math.max(1, Math.round(balls[idx].diameter * pawRatio));
        grown[idx] = (grown[idx] ?? 0) + (nextD - balls[idx].diameter);
        balls[idx].diameter = nextD;
      }
    }
  }

  let lines = form.lines;
  let paintBalls = form.paintBalls;
  if (look.fuzzDelta !== 0) {
    const shiftFuzz = val => Math.max(0, Math.min(12, Math.round((val ?? 0) + look.fuzzDelta)));
    for (let i = 0; i < balls.length; i++) {
      if (!eyeSet.has(i)) balls[i].fuzz = shiftFuzz(balls[i].fuzz);
    }
    if (Array.isArray(lines)) {
      lines = lines.map(line => ({ ...line, fuzz: shiftFuzz(line.fuzz) }));
    }
    if (Array.isArray(paintBalls)) {
      paintBalls = paintBalls.map(mark => ({ ...mark, fuzz: shiftFuzz(mark.fuzz) }));
    }
  }

  let attached = form.attached;
  if (Math.abs(headRatio - 1) >= 1e-4 && attached) {
    const nextAttached = Array.isArray(attached) ? attached.slice() : { ...attached };
    for (const key of Object.keys(nextAttached)) {
      const idx = Number(key);
      const place = nextAttached[key];
      if (!place) continue;
      if (headSet.has(idx) || headSet.has(place[0])) {
        nextAttached[key] = [
          place[0],
          Math.round(place[1] * headRatio),
          Math.round(place[2] * headRatio),
          Math.round(place[3] * headRatio),
        ];
      }
    }
    attached = nextAttached;
  }

  const scales = {
    points: Math.max(10, Math.round(form.scales.points * pFactor)),
    balls: Math.max(10, Math.round(form.scales.balls * bFactor)),
  };

  return {
    ...form,
    balls,
    grown,
    lines,
    paintBalls,
    attached,
    scales,
    ...(Math.abs(headRatio - 1) >= 1e-4 ? { headRatio, headBallSet: headSet } : {}),
  };
}

function buildBabyFrameModel(form, globalFrame, {
  yaw = 0,
  roll = 0,
  rotationYZ = 0,
  tilt = null,
  headTurn = null,
  lids = null,
  travelDelta = null,
}) {
  const entry = form.frames[globalFrame];
  if (!entry) throw RangeError(`Babyz form has no frame ${globalFrame}.`);
  let baseRecords = entry.frame;
  if (travelDelta && (travelDelta[0] !== 0 || travelDelta[1] !== 0)) {
    const [dx, dz] = travelDelta;
    baseRecords = baseRecords.map(rec => [
      short(rec[0] + dx),
      rec[1],
      short(rec[2] + dz),
      rec[3], rec[4], rec[5],
    ]);
  }
  if (form.headRatio && form.headBallSet?.size && form.head?.neck !== undefined) {
    const neck = form.head.neck;
    const pivot = baseRecords[neck];
    if (pivot) {
      const ratio = form.headRatio;
      baseRecords = baseRecords.map((rec, idx) => {
        if (!rec || idx === neck || !form.headBallSet.has(idx)) return rec;
        return [
          short(pivot[0] + Math.round((rec[0] - pivot[0]) * ratio)),
          short(pivot[1] + Math.round((rec[1] - pivot[1]) * ratio)),
          short(pivot[2] + Math.round((rec[2] - pivot[2]) * ratio)),
          rec[3], rec[4], rec[5],
        ];
      });
    }
  }
  const balls = entry.diameters
    ? form.balls.map((ball, index) => ({
      ...ball,
      diameter: entry.diameters[index] === undefined
        ? ball.diameter
        : entry.diameters[index] + (form.grown?.[index] ?? 0),
    }))
    : form.balls;
  const frame = balls.map((_, index) => {
    if (index < form.baseBallCount) return baseRecords[index];
    if (form.tears.includes(index)) return null;
    const place = form.attached[index];
    return place ? attachedRecord(baseRecords, place) : null;
  });
  return {
    ...form,
    frame,
    balls,
    yaw: wrapTurn(yaw),
    roll: wrapTurn(roll),
    rotationYZ: wrapTurn(rotationYZ),
    ...(tilt !== null && tilt !== undefined ? { tilt: wrapTurn(tilt) } : {}),
    headTurn,
    ...(lids ? { lids } : {}),
  };
}

function eyelidsForExpression(expression, isPortrait, headShot) {
  switch (expression) {
    case "portrait":
      return isPortrait && headShot?.eyelids
        ? { ...headShot.eyelids }
        : { leftClosure: 32, rightClosure: 32, leftSlant: 15, rightSlant: 15 };
    case "wide":
      return { leftClosure: 20, rightClosure: 20, leftSlant: 26, rightSlant: 26 };
    case "pleased":
      return { leftClosure: 50, rightClosure: 50, leftSlant: 20, rightSlant: 20 };
    case "sad":
      return { leftClosure: 44, rightClosure: 44, leftSlant: 46, rightSlant: 46 };
    case "mean":
      return { leftClosure: 30, rightClosure: 30, leftSlant: -40, rightSlant: -40 };
    case "tired":
      return { leftClosure: 60, rightClosure: 60, leftSlant: 15, rightSlant: 15 };
    case "closed":
      return { leftClosure: 100, rightClosure: 100, leftSlant: 15, rightSlant: 15 };
    case "normal":
    default:
      return { leftClosure: 32, rightClosure: 32, leftSlant: 15, rightSlant: 15 };
  }
}

function buildBlinkFrames(baseLids, count) {
  const frames = Array.from({ length: count }, () => ({ ...baseLids }));
  const mid = Math.floor(count / 2);
  const applyClosure = (index, ratio) => {
    if (index < 0 || index >= count) return;
    frames[index] = {
      ...baseLids,
      leftClosure: Math.round(baseLids.leftClosure + (100 - baseLids.leftClosure) * ratio),
      rightClosure: Math.round(baseLids.rightClosure + (100 - baseLids.rightClosure) * ratio),
    };
  };
  applyClosure(mid - 1, 0.6);
  applyClosure(mid, 1);
  applyClosure(mid + 1, 0.45);
  return frames;
}

function shotFromSurface(whole, maxSide, pixelBudget) {
  if (whole.width * whole.height > pixelBudget) {
    throw Object.assign(RangeError("This actor draws too many pixels in one frame."), { code: "limits" });
  }
  const box = opaqueBounds(whole.data, whole.width, whole.height);
  if (!box) {
    return {
      width: 1,
      height: 1,
      rgba: new Uint8ClampedArray(4),
      origin: { x: Math.round(whole.x), y: Math.round(whole.y) },
      shadow: { cx: Math.round(whole.x), cy: Math.round(whole.y), rx: 20, ry: 8 },
    };
  }
  const cropWidth = box.right - box.left;
  const cropHeight = box.bottom - box.top;
  if (cropWidth > maxSide || cropHeight > maxSide) {
    throw Object.assign(
      RangeError(`The actor exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`),
      { code: "limits" },
    );
  }
  const originX = Math.round(whole.x + box.left);
  const originY = Math.round(whole.y + box.top);
  return {
    width: cropWidth,
    height: cropHeight,
    rgba: cropRgba(whole.data, whole.width, box),
    origin: { x: originX, y: originY },
    shadow: {
      cx: originX + cropWidth / 2,
      cy: originY + cropHeight - 2,
      rx: Math.max(20, cropWidth * 0.42),
      ry: 8,
    },
  };
}

function finalizeRenderResult(shots, schedule, notices, options = {}) {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const shot of shots) {
    left = Math.min(left, shot.origin.x);
    top = Math.min(top, shot.origin.y);
    right = Math.max(right, shot.origin.x + shot.width);
    bottom = Math.max(bottom, shot.origin.y + shot.height);
  }
  const bounds = shots.length
    ? { left, top, right, bottom }
    : { left: 0, top: 0, right: 1, bottom: 1 };
  const rawResult = {
    shots,
    bounds,
    width: Math.max(1, bounds.right - bounds.left),
    height: Math.max(1, bounds.bottom - bounds.top),
    frameCount: shots.length,
    cycles: schedule.cycles,
    truncated: schedule.truncated,
    notices: [...notices],
  };
  if (options.raw === false) {
    const background = options.background ?? "transparent";
    const color = options.color ?? "#d3e7ff";
    const shadow = Boolean(options.shadow);
    const composited = compositeGifFrames(shots, { background, color, shadow });
    return {
      rawResult,
      output: {
        ...rawResult,
        width: composited.width,
        height: composited.height,
        frames: composited.frames,
        frameCount: composited.frames.length,
        transparent: background !== "solid",
      },
    };
  }
  return { rawResult, output: rawResult };
}

function resolve3dToySpec(manifest, entry) {
  const animations = manifest.animations ?? {};
  const files = manifest.files ?? {};
  const known = KNOWN_3D_TOYS[entry.slug];
  if (known) {
    const lnzKey = `library/BabyzRez/lnz/${known.lnz}.lnz`;
    if (Object.hasOwn(animations, known.skeleton) && Object.hasOwn(files, lnzKey)) {
      return {
        skeleton: known.skeleton,
        lnzKey,
        outlined: known.outlined,
        roll: known.roll,
        activeGroups: known.activeGroups,
        restingClip: known.restingClip,
      };
    }
  }
  const upper = entry.slug.replace(/-/g, "_").toUpperCase();
  const ownLnz = Array.isArray(entry.lnz) && entry.lnz.find(key => Object.hasOwn(files, key));
  const sharedLnz = `library/BabyzRez/lnz/${upper}.lnz`;
  const lnzKey = ownLnz || (Object.hasOwn(files, sharedLnz) ? sharedLnz : null);
  if (lnzKey && upper !== "BABY" && upper !== "CLOTHES" && Object.hasOwn(animations, upper)) {
    return {
      skeleton: upper,
      lnzKey,
      outlined: true,
      roll: 0,
      activeGroups: [0],
      restingClip: 0,
    };
  }
  return null;
}

function buildBabyPresets(directory) {
  const available = CURATED_BABYZ_PRESETS.filter(preset =>
    preset.clip < directory.groupCount && directory.groups[preset.clip]?.count > 0,
  ).map(preset => {
    const count = directory.groups[preset.clip].count;
    if (preset.end !== undefined && preset.end > count) {
      return Object.freeze({ ...preset, start: Math.min(preset.start ?? 0, count - 1), end: count });
    }
    return preset;
  });
  if (available.length) return Object.freeze(available);
  const fallback = [{ id: "idle", label: "Idle", clip: 0 }];
  if (directory.groupCount > 1 && directory.groups[1]?.count > 0) {
    fallback.push({ id: "move", label: "Move", clip: 1, inPlace: true });
  }
  return Object.freeze(fallback);
}

function build3dToyPresets(directory, restingClip, modelName = "") {
  const firstClip = restingClip < directory.groupCount && directory.groups[restingClip]?.count > 0
    ? restingClip
    : 0;
  const labelFor = (clip, fallback) => animationClipLabel("babyz", modelName, clip) || fallback;
  const presets = [Object.freeze({ id: "resting", label: labelFor(firstClip, "Resting"), clip: firstClip })];
  if (firstClip !== 0 && directory.groups[0]?.count > 0) {
    presets.push(Object.freeze({ id: "pose-0", label: labelFor(0, "Clip 0"), clip: 0 }));
  }
  for (let clip = 1; clip < directory.groupCount && presets.length < 6; clip++) {
    if (clip === firstClip || !directory.groups[clip]?.count) continue;
    presets.push(Object.freeze({ id: `clip-${clip}`, label: labelFor(clip, `Action ${clip}`), clip }));
  }
  return Object.freeze(presets);
}

function decodeFilmstripFrameShot(frame, paletteRgb, maxSide, pixelBudget) {
  if (!frame.width || !frame.height) {
    return {
      width: 1,
      height: 1,
      rgba: new Uint8ClampedArray(4),
      origin: { x: frame.left ?? 0, y: frame.top ?? 0 },
      shadow: { cx: frame.left ?? 0, cy: frame.top ?? 0, rx: 16, ry: 6 },
    };
  }
  if (frame.width * frame.height > pixelBudget) {
    throw Object.assign(RangeError("This sprite frame exceeds the pixel budget."), { code: "limits" });
  }
  const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
  for (let y = 0; y < frame.height; y++) {
    // Babyz FLM scanlines are padded to 4 bytes and stored bottom-up, with index 253 masked transparent.
    const srcRow = (frame.height - 1 - y) * frame.stride;
    let dst = y * frame.width * 4;
    for (let x = 0; x < frame.width; x++, dst += 4) {
      const idx = frame.pixels[srcRow + x];
      if (idx === FILMSTRIP_TRANSPARENT) continue;
      const p = idx * 3;
      rgba[dst] = paletteRgb[p];
      rgba[dst + 1] = paletteRgb[p + 1];
      rgba[dst + 2] = paletteRgb[p + 2];
      rgba[dst + 3] = 255;
    }
  }
  return shotFromSurface(
    { x: frame.left, y: frame.top, width: frame.width, height: frame.height, data: rgba },
    maxSide,
    pixelBudget,
  );
}

function groupFilmstripsIntoClips(loadedStrips) {
  const ordered = [
    ...loadedStrips.filter(entry => !/_AWAY$/i.test(entry.stem)),
    ...loadedStrips.filter(entry => /_AWAY$/i.test(entry.stem)),
  ];
  const clips = [];
  for (const { stem, strip } of ordered) {
    const shortStem = stem.split("/").pop();
    const nonEmpty = strip.frames.filter(f => f.width > 0 && f.height > 0);
    if (!nonEmpty.length) continue;
    const sequences = [];
    let current = null;
    for (const frame of strip.frames) {
      if (!frame.width || !frame.height) continue;
      const trimmed = (frame.name ?? "").trim();
      if (!current || (trimmed && trimmed !== current.rawName)) {
        current = { rawName: trimmed, frames: [frame] };
        sequences.push(current);
      } else {
        current.frames.push(frame);
      }
    }
    for (let s = 0; s < sequences.length; s++) {
      const seq = sequences[s];
      const baseLabel = seq.rawName || (sequences.length === 1 ? shortStem : `${shortStem} #${s + 1}`);
      const label = ordered.length > 1 && seq.rawName ? `${shortStem}: ${baseLabel}` : baseLabel;
      clips.push({
        clip: clips.length,
        frames: seq.frames.length,
        label,
        rawName: seq.rawName,
        shortStem,
        isAway: /_AWAY$/i.test(stem),
        stripFrames: seq.frames,
      });
    }
  }
  if (!clips.length) {
    clips.push({
      clip: 0,
      frames: 1,
      label: "Default",
      rawName: "",
      isAway: false,
      stripFrames: [{ left: 0, top: 0, width: 0, height: 0, stride: 0, pixels: new Uint8Array(0) }],
    });
  }
  return clips;
}

function build2dToyPresets(clipEntries) {
  const preferred = ["RestingA", "FrontRest", "OnResting", "HangingA", "Open", "Closed", "Idle"];
  let primaryIndex = clipEntries.findIndex(c => !c.isAway && preferred.some(p => c.rawName.toLowerCase() === p.toLowerCase()));
  if (primaryIndex < 0) primaryIndex = clipEntries.findIndex(c => !c.isAway);
  if (primaryIndex < 0) primaryIndex = 0;

  const presets = [
    Object.freeze({
      id: "default",
      label: clipEntries[primaryIndex].label || "Default",
      clip: primaryIndex,
    }),
  ];
  for (let i = 0; i < clipEntries.length && presets.length < 8; i++) {
    if (i === primaryIndex) continue;
    presets.push(Object.freeze({
      id: `seq-${i}`,
      label: clipEntries[i].label || `Clip ${i}`,
      clip: i,
    }));
  }
  return Object.freeze(presets);
}

export function createBabyzAdapter({
  fetch = globalThis.fetch,
  unpack,
  resolveCustomTexture = () => null,
  getCustomTextureVersion = () => 0,
  resolvePaletteRecord = () => null,
} = {}) {
  let fallbackKeeper = null;
  let statePromise = null;
  let clothesCatalogPromise = null;
  const connectedToyCache = new Map();
  const customClothesById = new Map();
  let nextCustomBabyzClothId = 1;

  function parseInlineClzNumbers(line) {
    const prefix = /^[\s,\d.+-]+/.exec(line ?? "");
    if (!prefix) return [];
    return Array.from(prefix[0].matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), m => Number(m[0]));
  }

  function addCustomCloth(bytes, filename = "cloth.clo") {
    const MAX_CLOTH_BYTES = 8 * 1024 * 1024;
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_CLOTH_BYTES) {
      throw RangeError("Choose a .clo file no larger than 8 MB.");
    }
    if (isReframedItemBytes(bytes)) {
      const { info, rows: resRows } = inspectReframedItem(filename, bytes, false);
      if (info.kind !== "clothes") throw Error("Choose a clothing file.");
      const clzEntries = [...resRows.values()].filter(r => r.type === "CLZ");
      if (!clzEntries.length) throw Error("This clothing file has no CLZ definition.");
      const preferred = info.key?.toUpperCase();
      const clzRow = (preferred && clzEntries.find(r => r.name.toUpperCase() === preferred)) || clzEntries[0];
      const clzText = new TextDecoder("windows-1252").decode(clzRow.bytes);
      const name = info.name.slice(0, -4);
      const parsed = parseClzGarment(clzText, name, parseInlineClzNumbers);
      const bitmaps = new Map();
      for (const r of resRows.values()) {
        if (r.type === "BMP" && !bitmaps.has(r.name.toUpperCase())) bitmaps.set(r.name.toUpperCase(), r.bytes.slice());
      }
      const id = `custom-babyz:${nextCustomBabyzClothId++}`;
      const slotName = ALL_CLOTHING_KINDS[parsed.kind - 1] ?? "Other";
      const category = babyzClothCategoryForKind(parsed.kind);
      const record = { id, slug: id, name, garmentKey: `${id}:${name}`, category, kind: parsed.kind, slotName, parsed, bitmaps, sharedBitmapsLoaded: false, hostOnly: false, custom: true };
      customClothesById.set(id, record);
      return { id, slug: id, name, category, kind: parsed.kind, slotName, slots: [parsed.kind], hostOnly: false, custom: true };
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
    const clzText = new TextDecoder("windows-1252").decode(
      bytes.subarray(clzRow.offset, clzRow.offset + clzRow.size),
    );
    const name = strings.get(1001)?.trim() || info?.displayName || stem;
    const parsed = parseClzGarment(clzText, name, parseInlineClzNumbers);

    const bitmaps = new Map();
    for (const r of mod.resources) {
      if (r.type.toUpperCase() !== "BMP") continue;
      const bmpName = r.name.toUpperCase();
      if (!bitmaps.has(bmpName)) {
        bitmaps.set(bmpName, bytes.subarray(r.offset, r.offset + r.size).slice());
      }
    }

    const id = `custom-babyz:${nextCustomBabyzClothId++}`;
    const slotName = ALL_CLOTHING_KINDS[parsed.kind - 1] ?? "Other";
    const category = babyzClothCategoryForKind(parsed.kind);
    const garmentKey = `${id}:${name}`;
    const record = {
      id,
      slug: id,
      name,
      garmentKey,
      category,
      kind: parsed.kind,
      slotName,
      parsed,
      bitmaps,
      sharedBitmapsLoaded: false,
      hostOnly: false,
      custom: true,
    };
    customClothesById.set(id, record);
    return {
      id,
      slug: id,
      name,
      category,
      kind: parsed.kind,
      slotName,
      slots: [parsed.kind],
      hostOnly: false,
      custom: true,
    };
  }

  async function loadClothesCatalog() {
    if (!clothesCatalogPromise) {
      clothesCatalogPromise = (async () => {
        const { manifest, readCachedText } = await ensureState();
        const entries = manifest.clothes ?? [];
        const items = await Promise.all(entries.map(async entry => {
          let kind = 0;
          try {
            const texts = await Promise.all((entry.clz ?? []).map(key => readCachedText(key)));
            const lines = texts
              .join("\n")
              .split(/\r\n|\r|\n/)
              .map(raw => raw.split(/;|\/\//, 1)[0].trim())
              .filter(line => line && line !== "##");
            if (lines.length >= 2 && (lines[0] === "[Flat Clothing]" || lines[0] === "[Add Clothing]")) {
              kind = ALL_CLOTHING_KINDS.indexOf(lines[1]) + 1;
            }
          } catch {
            kind = 0;
          }
          const slotName = kind > 0 ? ALL_CLOTHING_KINDS[kind - 1] : "Other";
          return Object.freeze({
            id: entry.slug,
            slug: entry.slug,
            name: entry.name,
            category: babyzClothCategoryForKind(kind),
            kind,
            slotName,
            slots: kind > 0 ? [kind] : [],
            hostOnly: false,
            custom: false,
          });
        }));
        items.sort((a, b) => a.name.localeCompare(b.name));
        return Object.freeze(items);
      })();
      clothesCatalogPromise.catch(() => {
        clothesCatalogPromise = null;
      });
    }
    return clothesCatalogPromise;
  }

  async function getConnectedToySession(toyId) {
    const key = String(toyId ?? "").trim();
    if (!key) return null;
    if (!connectedToyCache.has(key)) {
      const pending = addToy(`__babyz_connected__:${key}`, { toyId: key });
      connectedToyCache.set(key, pending);
      pending.catch(() => {
        if (connectedToyCache.get(key) === pending) connectedToyCache.delete(key);
      });
    }
    return connectedToyCache.get(key);
  }

  async function workerSafeUnpack(packed, options = {}) {
    let info = null;
    try {
      info = browserPictureKeptInfo(packed);
    } catch (error) {
      if (typeof unpack !== "function") throw error;
    }
    if (info && (info.width > BROWSER_PICTURE_JXL_LIMITS.side || info.height > BROWSER_PICTURE_JXL_LIMITS.side)) {
      if (options?.signal?.aborted) throw options.signal.reason;
      await loadBrowserPictureJxl();
      if (options?.signal?.aborted) throw options.signal.reason;
      return browserPictureJxlUnpackTurns(readBrowserPictureJxlPackage(packed), { trusted: true });
    }
    if (typeof unpack === "function") return unpack(packed, options);
    fallbackKeeper ??= createBrowserPictureKeeper({ slots: 1, Worker: null });
    return fallbackKeeper.unpack(packed, options);
  }

  function ensureState() {
    if (!statePromise) {
      statePromise = (async () => {
        const mods = await loadBabyzModules();
        const bundle = await mods.openBabyzBundle({ fetch, unpack: workerSafeUnpack });
        const { manifest } = bundle;
        const paletteCandidates = [
          "program/bitmaps/PALETTE",
          manifest.ui?.palette ?? "program/palette",
          manifest.rooms?.find(room => room.backdrop)?.backdrop,
        ].filter(key => typeof key === "string" && Object.hasOwn(manifest.files, key));
        if (!paletteCandidates.length) {
          throw Error("The Babyz bundle has no 256-color game palette.");
        }
        let palette = null;
        for (const key of paletteCandidates) {
          try {
            palette = decodeProgramPalette(await bundle.file(key));
            if (palette?.length === 256) break;
          } catch {
            palette = null;
          }
        }
        if (!palette || palette.length !== 256) {
          throw Error("Couldn’t decode the Babyz 256-color game palette.");
        }
        const paletteRgb = parsePaletteRgbTable(palette);

        const sharedBitmapKeys = new Map();
        for (const fileKey of Object.keys(manifest.files)) {
          if (
            !fileKey.startsWith("library/BabyzRez/bitmaps/") &&
            !fileKey.startsWith("library/BabyzRez/rt-bitmaps/")
          ) {
            continue;
          }
          const stem = fileKey.replace(/^.*\//, "").replace(/\.[^.]*$/, "").toUpperCase();
          if (!sharedBitmapKeys.has(stem)) sharedBitmapKeys.set(stem, fileKey);
        }

        const bitmapBytesCache = new Map();
        async function loadBitmapsByStems(stems, extraKeys = []) {
          const localMap = new Map(sharedBitmapKeys);
          for (const extraKey of extraKeys) {
            if (!Object.hasOwn(manifest.files, extraKey)) continue;
            const stem = extraKey.replace(/^.*\//, "").replace(/\.[^.]*$/, "").toUpperCase();
            localMap.set(stem, extraKey);
          }
          const out = new Map();
          const unique = [...new Set(stems.map(s => s.toUpperCase()))].filter(stem => localMap.has(stem));
          await Promise.all(unique.map(async stem => {
            const fileKey = localMap.get(stem);
            if (!bitmapBytesCache.has(fileKey)) {
              bitmapBytesCache.set(fileKey, bundle.file(fileKey));
            }
            try {
              out.set(stem, await bitmapBytesCache.get(fileKey));
            } catch (error) {
              bitmapBytesCache.delete(fileKey);
              throw error;
            }
          }));
          return out;
        }

        const animStates = new Map();
        async function ensureAnimationModel(modelName) {
          if (animStates.has(modelName)) return animStates.get(modelName);
          const animEntry = manifest.animations?.[modelName];
          if (!animEntry) throw Error(`The Babyz bundle has no ${modelName} animation table.`);
          const headerBytes = await bundle.file(animEntry.header);
          const directory = readBallzDirectory(headerBytes);
          const clipPromises = new Map();
          const resolvedClips = new Map();
          async function ensureClip(clipIndex) {
            if (!Number.isInteger(clipIndex) || clipIndex < 0 || clipIndex >= animEntry.clips.length) {
              throw RangeError(`Animation ${modelName} has no clip ${clipIndex}.`);
            }
            if (resolvedClips.has(clipIndex)) return resolvedClips.get(clipIndex);
            if (!clipPromises.has(clipIndex)) {
              const p = bundle.file(animEntry.clips[clipIndex]).then(bytes => {
                resolvedClips.set(clipIndex, bytes);
                return bytes;
              }, error => {
                clipPromises.delete(clipIndex);
                throw error;
              });
              clipPromises.set(clipIndex, p);
            }
            return clipPromises.get(clipIndex);
          }
          const clips = directory.groups
            .map((group, clip) => {
              const label = animationClipLabel("babyz", modelName, clip);
              return label
                ? { clip, frames: group.count, first: group.first, label }
                : { clip, frames: group.count, first: group.first };
            })
            .filter(row => row.frames > 0 && row.clip < animEntry.clips.length);
          const modelState = { animEntry, directory, clips, resolvedClips, ensureClip };
          animStates.set(modelName, modelState);
          return modelState;
        }

        const parsedGarmentCache = new Map();
        const clothesBySlug = new Map();
        const clothesByName = new Map();
        for (const entry of manifest.clothes ?? []) {
          clothesBySlug.set(entry.slug, entry);
          clothesByName.set(entry.name, entry);
        }

        async function ensureParsedGarment(entry) {
          if (!entry || !Array.isArray(entry.clz) || !entry.clz.length) return null;
          if (parsedGarmentCache.has(entry.slug)) return parsedGarmentCache.get(entry.slug);
          const texts = await Promise.all(entry.clz.map(key => bundle.text(key)));
          const parsed = parseClzGarment(texts.join("\n"), entry.name, mods.parseLnzNumbers);
          const texRows = parseTextureListRows(parsed.textures);
          const bitmaps = await loadBitmapsByStems(
            texRows.map(r => r.name),
            entry.bitmaps ?? [],
          );
          const record = { entry, parsed, bitmaps };
          parsedGarmentCache.set(entry.slug, record);
          return record;
        }

        const textCache = new Map();
        function readCachedText(fileKey) {
          if (!textCache.has(fileKey)) {
            textCache.set(fileKey, bundle.text(fileKey).catch(err => {
              textCache.delete(fileKey);
              throw err;
            }));
          }
          return textCache.get(fileKey);
        }

        return {
          mods,
          bundle,
          manifest,
          palette,
          paletteRgb,
          loadBitmapsByStems,
          ensureAnimationModel,
          clothesBySlug,
          clothesByName,
          ensureParsedGarment,
          readCachedText,
        };
      })();
      statePromise.catch(() => {
        statePromise = null;
      });
    }
    return statePromise;
  }

  async function listCatalog() {
    const { mods, manifest } = await ensureState();
    const appearances = manifest.appearances ?? {};
    const babies = [];
    for (const style of STOCK_BABY_STYLES) {
      const key = appearances[style.id];
      if (key && Object.hasOwn(manifest.files, key)) {
        babies.push({ id: style.id, label: style.label });
      }
    }
    for (const [code, key] of Object.entries(appearances)) {
      if (!Object.hasOwn(manifest.files, key)) continue;
      if (STOCK_BABY_LABELS.has(code)) continue;
      if (babies.length > 0 && (code === "CU" || code === "CR" || code === "SH")) continue;
      babies.push({ id: code, label: `Style ${code}` });
    }

    const clothes = (manifest.clothes ?? []).map(entry => ({
      slug: entry.slug,
      label: entry.name,
    }));

    const toys = [];
    for (const entry of manifest.toys ?? []) {
      toys.push({
        id: entry.slug,
        label: entry.name,
        category: "toy",
        is3d: Boolean(resolve3dToySpec(manifest, entry)),
      });
    }
    for (const entry of manifest.chests ?? []) {
      const chestLabel = /chest$/i.test(entry.name) ? entry.name : `${entry.name} Chest`;
      toys.push({
        id: `chest:${entry.slug}`,
        label: chestLabel,
        category: "chest",
        is3d: false,
      });
    }

    const roomOrder = new Map(mods.BABYZ_ROOMS.map((slug, idx) => [slug, idx]));
    const playscenes = (manifest.rooms ?? [])
      .filter(room => room.backdrop && Object.hasOwn(manifest.files, room.backdrop))
      .slice()
      .sort((a, b) => (roomOrder.get(a.slug) ?? 999) - (roomOrder.get(b.slug) ?? 999))
      .map(room => ({ id: room.slug, label: room.name }));

    return { babies, clothes, toys, playscenes };
  }

  async function createBabySession(petId, {
    name,
    breedName,
    appearanceCode,
    seed,
    fatness = 50,
    savedLnzText = "",
    defaultWornNames = [],
    binaryOverrides = null,
    clothingAdjustments = null,
    clothesSlug = "",
    customPaletteHex = null,
    customTextures = null,
    excludedStems = null,
    onLoading = () => {},
  }) {
    const state = await ensureState();
    const {
      mods,
      manifest,
      palette,
      loadBitmapsByStems,
      ensureAnimationModel,
      clothesBySlug,
      clothesByName,
      ensureParsedGarment,
      readCachedText,
    } = state;

    const masterKey = manifest.ui?.babyMaster ?? "library/BabyzRez/lnz/BABYMASTER.lnz";
    if (!Object.hasOwn(manifest.files, masterKey)) {
      throw Error(`The Babyz bundle has no ${masterKey}.`);
    }
    const appearances = manifest.appearances ?? {};
    const appearanceKey = appearances[appearanceCode]
      ?? appearances.CU
      ?? (Object.hasOwn(manifest.files, `library/BabyzRez/lnz/${appearanceCode}.lnz`)
        ? `library/BabyzRez/lnz/${appearanceCode}.lnz`
        : Object.values(appearances).find(k => Object.hasOwn(manifest.files, k)));
    if (!appearanceKey || !Object.hasOwn(manifest.files, appearanceKey)) {
      throw Error(`Unknown Babyz appearance: ${appearanceCode}.`);
    }

    const [anim, masterText, appearanceText] = await Promise.all([
      ensureAnimationModel("BABY"),
      readCachedText(masterKey),
      readCachedText(appearanceKey),
    ]);

    const resolvedSections = resolveBabySections({
      masterText,
      appearanceText,
      seed,
      savedText: savedLnzText,
      parseLnzSections: mods.parseLnzSections,
      parseLnzNumbers: mods.parseLnzNumbers,
    });
    const headShot = parseBabyzHeadShot(resolvedSections, anim.directory.frameCount, mods.parseLnzNumbers);
    const textureSpecs = parseTextureListRows(resolvedSections["texture list"]);
    const requestedPalette = String(resolvedSections["palette"]?.[0] ?? "").split(/;|\/\//, 1)[0].trim();
    const stockTextures = await loadBitmapsByStems(textureSpecs.map(spec => spec.name));
    const resolvedLnzText = serializeLnzSections(resolvedSections);
    const perPetTextures = customTextures instanceof Map ? customTextures : new Map();
    const excludedSet = excludedStems instanceof Set ? excludedStems : new Set();

    function resolveOverrideTextureRecord(stem) {
      const upper = String(stem ?? "").toUpperCase();
      if (!upper) return null;
      if (perPetTextures.has(upper)) {
        return { bytes: perPetTextures.get(upper), source: "uploaded" };
      }
      const shared = resolveCustomTexture(upper, excludedSet);
      if (shared?.bytes instanceof Uint8Array) {
        return {
          bytes: shared.bytes,
          source: shared.source === "localFiles" ? "localFiles" : "uploaded",
        };
      }
      return null;
    }

    function resolveOverrideTextureBytes(stem) {
      return resolveOverrideTextureRecord(stem)?.bytes ?? null;
    }

    const loadedGarments = Object.create(null);
    const garmentBitmaps = new Map();
    const bitmapByGarmentKey = new Map();

    async function loadGarmentByEntry(entry) {
      if (!entry) return null;
      const record = await ensureParsedGarment(entry);
      if (!record) return null;
      loadedGarments[entry.name] = record.parsed;
      for (const [stem, bmp] of record.bitmaps) garmentBitmaps.set(stem, bmp);
      bitmapByGarmentKey.set(entry.name, record.bitmaps);
      return entry.name;
    }

    async function ensureClothesIdsLoaded(clothesIds) {
      const resolvedKeys = [];
      for (const rawId of clothesIds ?? []) {
        const cid = typeof rawId === "string" ? rawId.trim() : "";
        if (!cid) continue;
        if (customClothesById.has(cid)) {
          const customRec = customClothesById.get(cid);
          if (!customRec.sharedBitmapsLoaded) {
            const texRows = parseTextureListRows(customRec.parsed.textures);
            const missingStems = texRows
              .map(r => r.name)
              .filter(stem => !customRec.bitmaps.has(stem));
            if (missingStems.length) {
              const shared = await loadBitmapsByStems(missingStems);
              for (const [stem, bmp] of shared) {
                if (!customRec.bitmaps.has(stem)) customRec.bitmaps.set(stem, bmp);
              }
            }
            customRec.sharedBitmapsLoaded = true;
          }
          loadedGarments[customRec.garmentKey] = customRec.parsed;
          bitmapByGarmentKey.set(customRec.garmentKey, customRec.bitmaps);
          resolvedKeys.push({ id: cid, garmentKey: customRec.garmentKey });
          continue;
        }
        const stockEntry = clothesBySlug.get(cid) ?? clothesByName.get(cid) ?? null;
        if (stockEntry) {
          const gKey = await loadGarmentByEntry(stockEntry);
          if (gKey) resolvedKeys.push({ id: stockEntry.slug, garmentKey: gKey });
        }
      }
      return resolvedKeys;
    }

    if (clothesByName.has(WHITE_DIAPER)) {
      await loadGarmentByEntry(clothesByName.get(WHITE_DIAPER));
    }
    const defaultClothesIds = [];
    for (const wornName of defaultWornNames) {
      const entry = clothesByName.get(wornName);
      if (entry) {
        const loaded = await loadGarmentByEntry(entry);
        if (loaded && entry.name !== WHITE_DIAPER) {
          defaultClothesIds.push(entry.slug);
        }
      }
    }

    const initialFatness = Number.isFinite(fatness) ? Math.max(0, Math.min(100, Math.round(fatness))) : 50;
    const bodyFeatures = Object.freeze({
      age: true,
      fatness: true,
      bodyScale: true,
      ballScale: true,
      headSize: true,
      earLength: false,
      pawSize: true,
      bodyLength: false,
      faceLength: false,
      legLength: false,
      zScale: false,
      fuzzDelta: true,
    });
    const bodyDefaults = Object.freeze({
      age: 100,
      fatness: initialFatness,
      bodyScale: 100,
      ballScale: 100,
      headSize: 100,
      earLength: 100,
      pawSize: 100,
      bodyLength: 0,
      faceLength: 0,
      legLength: 0,
      zScale: 0,
      fuzzDelta: 0,
    });

    const defaultPalette = Array.isArray(customPaletteHex) && customPaletteHex.length >= 256
      ? customPaletteHex
      : palette;
    const defaultPaletteKey = defaultPalette === palette ? "default" : "hex";
    const paintMembership = extractBabyzPaintMembership(resolvedSections, mods.parseLnzNumbers);
    const paintConfig = inspectBabyzPaintConfig(resolvedSections, mods.parseLnzNumbers, defaultPalette);

    let baseForm = null;
    let dressedUnfat = null;
    let activeClothesIds = [...defaultClothesIds];
    let activeSlug = activeClothesIds[0] ?? "";
    let builtFormKey = "";
    let cachedBodyKey = "";
    let cachedBodyForm = null;
    let currentFormDetailRows = [];
    let lastConnectedToySession = null;
    let lastPaletteOverrideSatisfied = false;

    function resolveEffectiveBasePalette() {
      if (Array.isArray(customPaletteHex) && customPaletteHex.length >= 256) {
        return { hex: customPaletteHex, key: "hex" };
      }
      if (requestedPalette) {
        const rec = resolvePaletteRecord(requestedPalette);
        if (Array.isArray(rec?.hex) && rec.hex.length >= 256) {
          return { hex: rec.hex, key: `req:${rec.id}` };
        }
      }
      return { hex: defaultPalette, key: defaultPaletteKey };
    }

    function computeTextureDetails() {
      const rows = [...currentFormDetailRows];
      if (lastConnectedToySession?.textureDetails) {
        const connLabel = `connected item: ${lastConnectedToySession.name}`;
        for (const detail of lastConnectedToySession.textureDetails) {
          rows.push({
            stem: detail.stem,
            fileName: detail.fileName,
            hintPath: detail.hintPath,
            status: detail.status,
            source: connLabel,
          });
        }
      }
      return buildTextureDetailsList(rows);
    }

    function computeNotices() {
      const out = [...notices];
      if (requestedPalette) {
        const satisfied = Boolean(
          (Array.isArray(customPaletteHex) && customPaletteHex.length >= 256) ||
          lastPaletteOverrideSatisfied ||
          resolvePaletteRecord(requestedPalette),
        );
        if (!satisfied) {
          const palMsg = formatMissingPaletteNotice({
            game: "babyz",
            paletteName: requestedPalette,
            kind: "baby",
          });
          if (palMsg && !out.includes(palMsg)) out.push(palMsg);
        }
      }
      const texMsg = formatMissingTexturesNotice({
        game: "babyz",
        kind: "baby",
        details: computeTextureDetails(),
      });
      if (texMsg && !out.includes(texMsg)) out.push(texMsg);
      return out;
    }

    function serializeClothPalettesKey(resolvedEntries, resolvedClothPalettes) {
      if (!resolvedEntries.length || !resolvedClothPalettes || typeof resolvedClothPalettes !== "object") {
        return "";
      }
      const parts = [];
      for (const { id } of resolvedEntries) {
        const spec = resolvedClothPalettes[id];
        if (!spec) continue;
        const palHex = spec.paletteHex ?? (Array.isArray(spec.palette) ? spec.palette : null);
        const addHex = spec.addballzHex !== undefined
          ? spec.addballzHex
          : (Array.isArray(spec.addballz) ? spec.addballz : undefined);
        const p = spec.paletteId || (palHex ? `pal:${palHex[40] ?? palHex[20] ?? "x"}` : "");
        const a = spec.addballzKey ?? (addHex !== undefined ? `add:${addHex?.[40] ?? addHex?.[20] ?? "def"}` : ":same");
        if (p || a !== ":same") parts.push(`${id}=${p}:${a}`);
      }
      return parts.join(";");
    }

    function buildBaseAndDressedForms(
      activePalette,
      paletteKey,
      textureVersion,
      resolvedEntries = [],
      rawBodyPaint = null,
      resolvedClothPalettes = null,
    ) {
      const clothKey = resolvedEntries.map(e => e.garmentKey).join(",");
      const clothPalKey = serializeClothPalettesKey(resolvedEntries, resolvedClothPalettes);
      const paintKey = serializeBabyzBodyPaintKey(rawBodyPaint);
      const formKey = `${clothKey}|${clothPalKey}|${paletteKey}|${paintKey}|${textureVersion}`;
      if (builtFormKey === formKey && dressedUnfat) return;

      const resolvedBabyTextures = new Map();
      const formDetailRows = [];
      for (const spec of textureSpecs) {
        const overrideRec = resolveOverrideTextureRecord(spec.name);
        const stockBytes = stockTextures.get(spec.name) ?? null;
        let decoded = null;
        let status = "missing";
        if (overrideRec?.bytes) {
          try {
            decoded = decodeBabyzTextureInput(overrideRec.bytes, activePalette, mods.decodeBabyzTextureBitmap);
            if (decoded) status = overrideRec.source;
          } catch {
            decoded = null;
          }
        }
        if (!decoded && stockBytes) {
          try {
            decoded = decodeBabyzTextureInput(stockBytes, activePalette, mods.decodeBabyzTextureBitmap);
            if (decoded) status = "bundled";
          } catch {
            decoded = null;
          }
        }
        if (decoded) {
          resolvedBabyTextures.set(spec.name, decoded);
        }
        formDetailRows.push({
          stem: spec.name,
          fileName: spec.fileName,
          hintPath: spec.hintPath,
          status,
          source: "appearance",
        });
      }

      let workingBase = mods.buildBabyLiveFormFromRaw({
        directory: anim.directory,
        getGroupFrames: groupIndex => {
          const bytes = anim.resolvedClips.get(groupIndex);
          if (!bytes) throw Error(`Babyz clip ${groupIndex} must be loaded before decoding.`);
          return bytes;
        },
        masterLnzText: resolvedLnzText,
        appearanceLnzText: "",
        palette: activePalette,
        textures: resolvedBabyTextures,
        variationSeed: null,
        name: appearanceCode,
      });
      workingBase = applyBinaryColorOverrides(workingBase, binaryOverrides);
      baseForm = paintKey
        ? applyBabyzBodyPaintToForm(workingBase, paintMembership, rawBodyPaint, activePalette)
        : workingBase;

      if (Object.keys(loadedGarments).length === 0) {
        dressedUnfat = baseForm;
      } else {
        const garmentPalettesByKey = new Map();
        if (resolvedClothPalettes && typeof resolvedClothPalettes === "object") {
          for (const { id, garmentKey } of resolvedEntries) {
            const spec = resolvedClothPalettes[id];
            if (!spec) continue;
            const paletteHex = spec.paletteHex ?? (Array.isArray(spec.palette) ? spec.palette : null);
            const rawAddHex = spec.addballzHex !== undefined
              ? spec.addballzHex
              : (Array.isArray(spec.addballz) ? spec.addballz : undefined);
            garmentPalettesByKey.set(garmentKey, {
              paletteId: spec.paletteId ?? (paletteHex ? "inline" : ""),
              paletteHex,
              addballzKey: spec.addballzKey ?? (rawAddHex !== undefined ? "inline-add" : ":same"),
              addballzHex: rawAddHex === null ? activePalette : rawAddHex,
            });
          }
        }
        const converted = convertGarmentsForForm({
          parsedGarments: loadedGarments,
          baseForm,
          palette: activePalette,
          bitmapByStem: garmentBitmaps,
          bitmapByGarmentKey,
          resolveBitmap: resolveOverrideTextureBytes,
          resolveBitmapRecord: resolveOverrideTextureRecord,
          clothingAdjustments,
          garmentPalettesByKey: garmentPalettesByKey.size ? garmentPalettesByKey : null,
        });
        const wardrobe = mods.createWardrobe(
          { garments: converted.garments, worn: [] },
          baseForm.balls.length,
        );
        for (const { garmentKey } of resolvedEntries) {
          if (!wardrobe.put(garmentKey)) {
            // Replace conflicting earlier garments so explicit selections always take effect.
            const incomingKind = converted.garments[garmentKey]?.kind;
            const kept = wardrobe.state().worn.filter(k => k !== garmentKey);
            wardrobe.takeAll();
            for (const prevKey of kept) {
              if (prevKey !== garmentKey && converted.garments[prevKey]?.kind !== incomingKind) {
                wardrobe.put(prevKey);
              }
            }
            if (!wardrobe.put(garmentKey)) {
              wardrobe.takeAll();
              wardrobe.put(garmentKey);
            }
          }
        }
        wardrobe.need();
        const wornKeys = wardrobe.state().worn;
        for (const gKey of wornKeys) {
          const gRows = converted.detailsByGarmentKey.get(gKey);
          if (gRows?.length) formDetailRows.push(...gRows);
        }
        const withClothing = {
          ...baseForm,
          clothing: {
            garments: converted.garments,
            textures: converted.textures,
            worn: wornKeys,
          },
        };
        dressedUnfat = applyGarmentPalettesToDressedForm(
          mods.dressedForm(withClothing),
          baseForm,
          converted.garments,
          wornKeys,
        );
      }

      currentFormDetailRows = formDetailRows;
      builtFormKey = formKey;
      cachedBodyKey = "";
      cachedBodyForm = null;
    }

    const clampBodyInt = (value, min, max, fallback) => {
      const n = Number(value);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    };

    function resolveDressedForBody(rawBody) {
      const look = {
        age: clampBodyInt(rawBody?.age, 0, 100, bodyDefaults.age),
        fatness: clampBodyInt(rawBody?.fatness, 0, 100, bodyDefaults.fatness),
        bodyScale: clampBodyInt(rawBody?.bodyScale, 50, 180, 100),
        ballScale: clampBodyInt(rawBody?.ballScale, 50, 175, 100),
        headSize: clampBodyInt(rawBody?.headSize, 50, 175, 100),
        pawSize: clampBodyInt(rawBody?.pawSize, 50, 175, 100),
        fuzzDelta: clampBodyInt(rawBody?.fuzzDelta, -4, 6, 0),
      };
      const key = `${builtFormKey}|${look.age},${look.fatness},${look.bodyScale},${look.ballScale},${look.headSize},${look.pawSize},${look.fuzzDelta}`;
      if (cachedBodyKey === key && cachedBodyForm) return cachedBodyForm;
      cachedBodyKey = key;
      cachedBodyForm = applyBabyBodyLook(dressedUnfat, look);
      return cachedBodyForm;
    }

    async function applyClothesSelection(slugOrList) {
      let requestedList;
      if (Array.isArray(slugOrList)) {
        requestedList = slugOrList.map(s => String(s ?? "").trim()).filter(Boolean);
      } else {
        const single = typeof slugOrList === "string" ? slugOrList.trim() : "";
        if (single) {
          const found = customClothesById.get(single) ?? clothesBySlug.get(single) ?? clothesByName.get(single) ?? null;
          if (!found) throw Error(`Unknown Babyz clothing item: ${single}.`);
          requestedList = [
            ...defaultClothesIds.filter(id => id !== (found.slug ?? found.id)),
            found.slug ?? found.id,
          ];
        } else {
          requestedList = [...defaultClothesIds];
        }
      }
      const resolvedEntries = await ensureClothesIdsLoaded(requestedList);
      activeClothesIds = resolvedEntries.map(e => e.id);
      activeSlug = typeof slugOrList === "string" && slugOrList.trim()
        ? (resolvedEntries.at(-1)?.id ?? "")
        : (activeClothesIds[0] ?? "");
      builtFormKey = "";
      const initialBasePal = resolveEffectiveBasePalette();
      buildBaseAndDressedForms(
        initialBasePal.hex,
        initialBasePal.key,
        getCustomTextureVersion(),
        resolvedEntries,
        null,
        null,
      );
    }

    const notices = [];
    if (clothesSlug) {
      await applyClothesSelection(clothesSlug);
    } else {
      const initialEntries = await ensureClothesIdsLoaded(activeClothesIds);
      const initialBasePal = resolveEffectiveBasePalette();
      buildBaseAndDressedForms(
        initialBasePal.hex,
        initialBasePal.key,
        getCustomTextureVersion(),
        initialEntries,
        null,
        null,
      );
    }
    const presets = buildBabyPresets(anim.directory);
    await anim.ensureClip(presets[0].clip);
    onLoading();

    const standingCache = new Set(
      KNOWN_BABYZ_STANDING_LOOPS.filter(clip => clip < anim.directory.groupCount && anim.directory.groups[clip]?.count > 1),
    );
    if (!standingCache.size) {
      for (const row of anim.clips) {
        if (row.frames > 1) standingCache.add(row.clip);
      }
    }

    const session = {
      petId,
      game: "babyz",
      kind: "baby",
      is3d: true,
      supportsHex: true,
      hexCapabilities: BABYZ_HEX_CAPABILITIES,
      supportsClothes: true,
      supportsBody: true,
      supportsPaint: paintConfig.parts.length > 0,
      paintConfig,
      supportsItemPalette: false,
      bodyFeatures,
      bodyDefaults,
      defaultClothes: [...activeClothesIds],
      equippedClothes: activeSlug,
      name,
      species: "babyz",
      breedName,
      headShot,
      presets,
      clips: anim.clips,
      get notices() {
        return computeNotices();
      },
      get textureNames() {
        return computeTextureDetails().map(d => d.stem).sort();
      },
      get missingTextures() {
        return computeTextureDetails().filter(d => d.status === "missing").map(d => d.stem);
      },
      get textureDetails() {
        return computeTextureDetails();
      },
      lastRender: null,
      standingLoops() {
        return new Set(standingCache);
      },
      async setClothes(slugOrList = "") {
        await applyClothesSelection(slugOrList);
        session.equippedClothes = activeSlug;
        return Array.isArray(slugOrList) ? [...activeClothesIds] : session.equippedClothes;
      },
      async render(options = {}) {
        const hasExplicitPalette =
          (Array.isArray(options.itemPaletteHex) && options.itemPaletteHex.length >= 256) ||
          (Array.isArray(options.coatPaletteHex) && options.coatPaletteHex.length >= 256);
        lastPaletteOverrideSatisfied = hasExplicitPalette;
        const effectiveBase = resolveEffectiveBasePalette();
        const activePalette = (Array.isArray(options.itemPaletteHex) && options.itemPaletteHex.length >= 256
          ? options.itemPaletteHex
          : null) ??
          (Array.isArray(options.coatPaletteHex) && options.coatPaletteHex.length >= 256
            ? options.coatPaletteHex
            : null) ??
          effectiveBase.hex;
        const paletteKey = options.itemPaletteId
          ? `item:${options.itemPaletteId}`
          : options.coatPalette
            ? `coat:${options.coatPalette}`
            : effectiveBase.key;
        const requestedClothes = Array.isArray(options.clothes) ? options.clothes : activeClothesIds;
        const resolvedClothes = await ensureClothesIdsLoaded(requestedClothes);
        buildBaseAndDressedForms(
          activePalette,
          paletteKey,
          getCustomTextureVersion(),
          resolvedClothes,
          options.bodyPaint ?? null,
          options.resolvedClothPalettes ?? null,
        );
        const activeForm = resolveDressedForBody(options.body ?? null);
        const clip = Number.isInteger(options.clip) ? options.clip : presets[0].clip;
        if (clip < 0 || clip >= anim.directory.groupCount || !anim.directory.groups[clip]?.count) {
          throw RangeError(`Babyz has no animation clip ${clip}.`);
        }
        await anim.ensureClip(clip);
        const group = anim.directory.groups[clip];

        const {
          start = 0,
          end = group.count,
          view = "portrait",
          yaw = null,
          pitch = null,
          roll = null,
          tilt = null,
          headRotation: customHeadRotation = null,
          gaze: customGaze = null,
          eyelids: customEyelids = null,
          motion = "still",
          expression = "portrait",
          blink = true,
          inPlace = false,
          maxFrames = GIF_LIMITS.maxFrames,
          maxSide = GIF_LIMITS.maxSide,
          pixelBudget = GIF_LIMITS.pixelBudget,
        } = options;

        const clampInt = (v, min, max, fallback) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
        };
        const isPortrait = view === "portrait";
        const presetView = VIEW_PRESETS[view] ?? null;
        const baseYaw = yaw !== null && yaw !== undefined
          ? yaw
          : (isPortrait ? headShot.actorRotation.yaw : (presetView?.yaw ?? 0));
        const basePitch = pitch !== null && pitch !== undefined
          ? pitch
          : (isPortrait ? headShot.actorRotation.pitch : (presetView?.pitch ?? 0));
        const baseRoll = roll !== null && roll !== undefined
          ? roll
          : (isPortrait ? headShot.actorRotation.roll : (presetView?.roll ?? 0));
        const explicitTilt = tilt !== null && tilt !== undefined ? wrapTurn(Math.round(Number(tilt) || 0)) : null;

        const schedule = buildFrameSchedule({
          clipFrames: group.count,
          start,
          end,
          motion,
          baseYaw,
          pitch: basePitch,
          roll: baseRoll,
          maxFrames,
        });

        const baseLids = customEyelids && typeof customEyelids === "object"
          ? {
            leftClosure: clampInt(customEyelids.leftClosure, 0, 100, 32),
            rightClosure: clampInt(customEyelids.rightClosure, 0, 100, 32),
            leftSlant: clampInt(customEyelids.leftSlant, -128, 128, 15),
            rightSlant: clampInt(customEyelids.rightSlant, -128, 128, 15),
          }
          : eyelidsForExpression(expression, isPortrait, headShot);
        const isFullyClosed = customEyelids
          ? (baseLids.leftClosure >= 100 && baseLids.rightClosure >= 100)
          : expression === "closed";
        const lidFrames = blink && !isFullyClosed && schedule.steps.length >= 6
          ? buildBlinkFrames(baseLids, schedule.steps.length)
          : null;
        let headTurn = null;
        if (activeForm.head) {
          if (Array.isArray(customHeadRotation) && customHeadRotation.length === 3) {
            const triple = customHeadRotation.map(v => wrapTurn(Math.round(Number(v) || 0)));
            if (isPortrait || triple.some(v => v !== 0)) headTurn = triple;
          } else if (isPortrait) {
            headTurn = headShot.headRotation;
          }
        }
        let gazeFn = isPortrait && headShot.gaze
          ? () => [headShot.gaze.x, headShot.gaze.y]
          : null;
        let lookAtUser = isPortrait && !headShot.gaze;
        if (customGaze && typeof customGaze === "object" && [0, 1, 2].includes(customGaze.mode)) {
          if (customGaze.mode === 2) {
            lookAtUser = true;
            gazeFn = null;
          } else if (customGaze.mode === 1) {
            const gx = clampInt(customGaze.x, -128, 128, 0);
            const gy = clampInt(customGaze.y, -128, 128, 0);
            lookAtUser = false;
            gazeFn = from => [from[0] + gx, from[1] + gy];
          } else {
            lookAtUser = false;
            gazeFn = null;
          }
        }

        const anchorA = activeForm.baseBallCount > 4 ? 4 : 0;
        const anchorB = activeForm.baseBallCount > 10 ? 10 : anchorA;
        const travelOffsets = new Map();
        if (inPlace) {
          let originX = null;
          let originZ = null;
          for (let local = schedule.start; local < schedule.end; local++) {
            const globalFrame = group.first + local;
            const rec = activeForm.frames[globalFrame].frame;
            const cx = (rec[anchorA][0] + rec[anchorB][0]) / 2;
            const cz = (rec[anchorA][2] + rec[anchorB][2]) / 2;
            if (originX === null) {
              originX = cx;
              originZ = cz;
            }
            travelOffsets.set(local, [Math.round(originX - cx), Math.round(originZ - cz)]);
          }
        }

        const connSpec = options.connectedToy
          ? normalizeConnectedToySpec(options.connectedToy, "babyz")
          : null;
        const connToySession = connSpec ? await getConnectedToySession(connSpec.toyId) : null;
        lastConnectedToySession = connToySession && connToySession.is3d ? connToySession : null;
        const resolvedSocket = connSpec && connToySession
          ? (connSpec.socket === "auto"
            ? resolveAutoToySocket({
              game: "babyz",
              species: "babyz",
              clipId: clip,
              toyId: connSpec.toyId,
              toyLabel: connToySession.name,
            })
            : connSpec.socket)
          : null;

        let anchorBall = 119;
        let overBall = null;
        let splitInPlace = false;
        let drawBehindWhole = false;
        if (resolvedSocket === "hand") {
          anchorBall = 119;
          overBall = 119;
          splitInPlace = true;
        } else if (resolvedSocket === "belly") {
          anchorBall = 122;
          overBall = 122;
          splitInPlace = true;
        } else if (resolvedSocket === "mouth") {
          anchorBall = 123;
        } else if (resolvedSocket === "head-top") {
          anchorBall = 35;
        } else if (resolvedSocket === "floor-behind") {
          anchorBall = connToySession?.toySlug === "high-chair" ? 4 : 70;
          drawBehindWhole = true;
        }

        let depthOrder = babyDepthOrder(activeForm);
        const shots = [];
        for (let index = 0; index < schedule.steps.length; index++) {
          const step = schedule.steps[index];
          const globalFrame = group.first + step.frame;
          const lids = lidFrames ? lidFrames[index] : baseLids;
          const frameModel = buildBabyFrameModel(activeForm, globalFrame, {
            yaw: step.yaw,
            roll: step.roll,
            rotationYZ: step.pitch,
            tilt: explicitTilt,
            headTurn,
            lids,
            travelDelta: inPlace ? travelOffsets.get(step.frame) : null,
          });
          const rendered = mods.drawModelSurfaces(frameModel, {
            depthOrder,
            ...(overBall !== null ? { overBall, inPlace: splitInPlace } : {}),
            lids,
            lidColors: activeForm.lidColors ?? null,
            lookAtUser,
            gaze: gazeFn,
          });
          depthOrder = rendered.picture.depthOrder ?? depthOrder;

          if (!connToySession || !connSpec) {
            shots.push(shotFromSurface(rendered.whole, maxSide, pixelBudget));
            continue;
          }

          const rawToy = await connToySession.renderConnectedFrame({
            stepIndex: index,
            clip: connSpec.clip,
            socket: resolvedSocket,
            babyFrameModel: frameModel,
            babyYaw: step.yaw,
            babyPitch: step.pitch,
            babyRoll: step.roll,
            itemPaletteHex: options.connectedToyPaletteHex ?? null,
            itemPaletteRgb: options.connectedToyPaletteRgb ?? null,
          });
          const toyLayer = transformConnectedToySprite(rawToy, connSpec);
          if (!toyLayer) {
            shots.push(shotFromSurface(rendered.whole, maxSide, pixelBudget));
            continue;
          }

          const projected = mods.projectBallModel(frameModel);
          const safeAnchor = Math.min(Math.max(0, anchorBall), projected.points.length - 1);
          const anchorPt = projected.points[safeAnchor] ?? [0, 0];
          const toyX = Math.round(anchorPt[0] - toyLayer.grabX + connSpec.offsetX);
          const toyY = Math.round(anchorPt[1] - toyLayer.grabY + connSpec.offsetY);

          const whole = rendered.whole;
          const uLeft = Math.min(whole.x, toyX);
          const uTop = Math.min(whole.y, toyY);
          const uRight = Math.max(whole.x + whole.width, toyX + toyLayer.width);
          const uBottom = Math.max(whole.y + whole.height, toyY + toyLayer.height);
          const uW = Math.max(1, uRight - uLeft);
          const uH = Math.max(1, uBottom - uTop);
          if (uW * uH > pixelBudget) {
            throw Object.assign(RangeError("This Babyz frame exceeds the pixel budget."), { code: "limits" });
          }

          const unionData = new Uint8ClampedArray(uW * uH * 4);
          if (drawBehindWhole) {
            blitRgbaOver(unionData, uW, uH, toyLayer.data, toyLayer.width, toyLayer.height, toyX - uLeft, toyY - uTop);
            blitRgbaOver(unionData, uW, uH, whole.data, whole.width, whole.height, whole.x - uLeft, whole.y - uTop);
          } else if (rendered.parts?.over?.length) {
            const base = rendered.parts.base;
            const over = rendered.parts.over[0];
            blitRgbaOver(unionData, uW, uH, base.data, base.width, base.height, base.x - uLeft, base.y - uTop);
            blitRgbaOver(unionData, uW, uH, toyLayer.data, toyLayer.width, toyLayer.height, toyX - uLeft, toyY - uTop);
            blitRgbaOver(unionData, uW, uH, over.data, over.width, over.height, over.x - uLeft, over.y - uTop);
          } else {
            blitRgbaOver(unionData, uW, uH, whole.data, whole.width, whole.height, whole.x - uLeft, whole.y - uTop);
            blitRgbaOver(unionData, uW, uH, toyLayer.data, toyLayer.width, toyLayer.height, toyX - uLeft, toyY - uTop);
          }
          shots.push(shotFromSurface({ x: uLeft, y: uTop, width: uW, height: uH, data: unionData }, maxSide, pixelBudget));
        }

        const { rawResult, output } = finalizeRenderResult(shots, schedule, computeNotices(), options);
        session.lastRender = rawResult;
        return output;
      },
      dispose() {
        session.lastRender = null;
      },
    };
    return session;
  }

  async function addStockBaby(petId, {
    babyId,
    seed = null,
    clothesSlug = "",
    name = "",
    hexOptions = null,
  } = {}, onLoading = () => {}) {
    const state = await ensureState();
    const appearances = state.manifest.appearances ?? {};
    const requested = typeof babyId === "string" && babyId.trim()
      ? babyId.trim().toUpperCase()
      : (STOCK_BABY_STYLES.find(s => appearances[s.id])?.id ?? Object.keys(appearances)[0] ?? "AB");
    const breedName = STOCK_BABY_LABELS.get(requested) ?? `Style ${requested}`;
    const displayName = typeof name === "string" && name.trim() ? name.trim() : `Baby ${requested}`;
    return createBabySession(petId, {
      name: displayName,
      breedName,
      appearanceCode: requested,
      seed,
      clothesSlug,
      customPaletteHex: hexOptions?.paletteHex ?? null,
      customTextures: hexOptions?.textures ?? null,
      excludedStems: hexOptions?.excludedStems ?? null,
      onLoading,
    });
  }

  async function addUploadedBaby(petId, {
    bytes,
    fileName = "",
    clothesSlug = "",
    hexOptions = null,
  } = {}, onLoading = () => {}) {
    const raw = toBytes(bytes);
    if (!raw || !raw.length) {
      throw Error("Choose a non-empty Babyz .baby save file.");
    }
    const { mods } = await ensureState();
    const saved = extractSavedBabyData(raw, mods);
    const stemName = typeof fileName === "string" && fileName.trim()
      ? fileName.trim().replace(/^.*[\\/]/, "").replace(/\.baby$/i, "").trim()
      : "";
    const displayName = saved.name || stemName || "Baby";
    const breedName = STOCK_BABY_LABELS.get(saved.appearanceCode) ?? `Babyz (${saved.appearanceCode})`;
    return createBabySession(petId, {
      name: displayName,
      breedName,
      appearanceCode: saved.appearanceCode,
      seed: saved.seed,
      fatness: saved.fatness,
      savedLnzText: saved.savedLnzText,
      defaultWornNames: saved.wornClothes,
      binaryOverrides: saved.binaryOverrides,
      clothingAdjustments: saved.clothingAdjustments,
      clothesSlug,
      customPaletteHex: hexOptions?.paletteHex ?? null,
      customTextures: hexOptions?.textures ?? null,
      excludedStems: hexOptions?.excludedStems ?? null,
      onLoading,
    });
  }

  async function addToy(petId, { toyId, hexOptions = null } = {}, onLoading = () => {}) {
    const state = await ensureState();
    const {
      mods,
      bundle,
      manifest,
      palette,
      paletteRgb,
      loadBitmapsByStems,
      ensureAnimationModel,
      readCachedText,
    } = state;

    const rawId = typeof toyId === "string" ? toyId.trim() : "";
    if (!rawId) throw Error("Choose a Babyz toy or chest.");

    let entry = null;
    if (rawId.startsWith("chest:")) {
      const slug = rawId.slice("chest:".length);
      entry = (manifest.chests ?? []).find(item => item.slug === slug) ?? null;
    } else {
      entry = (manifest.toys ?? []).find(item => item.slug === rawId || item.name === rawId)
        ?? (manifest.chests ?? []).find(item => item.slug === rawId || item.name === rawId)
        ?? null;
    }
    if (!entry) throw Error(`Unknown Babyz toy: ${rawId}.`);

    const spec3d = resolve3dToySpec(manifest, entry);
    const notices = [];

    if (spec3d) {
      const [anim, lnzText] = await Promise.all([
        ensureAnimationModel(spec3d.skeleton),
        readCachedText(spec3d.lnzKey),
      ]);
      const lnzSections = mods.parseLnzSections(lnzText);
      const texSpecs = parseTextureListRows(lnzSections["texture list"]);
      const stockTextures = await loadBitmapsByStems(texSpecs.map(s => s.name), entry.bitmaps ?? []);
      const perToyTextures = hexOptions?.textures instanceof Map ? hexOptions.textures : new Map();
      const excludedSet = hexOptions?.excludedStems instanceof Set ? hexOptions.excludedStems : new Set();
      const toyTextureNames = [...new Set(texSpecs.map(s => s.name))].sort();
      let toyMissingTextures = [];
      let toyTextureDetails = [];

      function resolveToyTextures(activePalette) {
        const resolved = new Map();
        const missing = new Set();
        const detailRows = [];
        for (const spec of texSpecs) {
          let overrideRec = null;
          if (perToyTextures.has(spec.name)) {
            overrideRec = { bytes: perToyTextures.get(spec.name), source: "uploaded" };
          } else {
            const shared = resolveCustomTexture(spec.name, excludedSet);
            if (shared?.bytes instanceof Uint8Array) {
              overrideRec = {
                bytes: shared.bytes,
                source: shared.source === "localFiles" ? "localFiles" : "uploaded",
              };
            }
          }
          const stockBytes = stockTextures.get(spec.name) ?? null;
          let decoded = null;
          let status = "missing";
          if (overrideRec?.bytes) {
            try {
              decoded = decodeBabyzTextureInput(overrideRec.bytes, activePalette, mods.decodeBabyzTextureBitmap);
              if (decoded) status = overrideRec.source;
            } catch {
              decoded = null;
            }
          }
          if (!decoded && stockBytes) {
            try {
              decoded = decodeBabyzTextureInput(stockBytes, activePalette, mods.decodeBabyzTextureBitmap);
              if (decoded) status = "bundled";
            } catch {
              decoded = null;
            }
          }
          if (decoded) {
            resolved.set(spec.name, decoded);
          } else {
            missing.add(spec.name);
          }
          detailRows.push({
            stem: spec.name,
            fileName: spec.fileName,
            hintPath: spec.hintPath,
            status,
            source: "toy",
          });
        }
        toyMissingTextures = [...missing].sort();
        toyTextureDetails = buildTextureDetailsList(detailRows);
        return resolved;
      }

      function computeToyNotices() {
        const out = [...notices];
        const texMsg = formatMissingTexturesNotice({
          game: "babyz",
          kind: "toy",
          details: toyTextureDetails,
        });
        if (texMsg && !out.includes(texMsg)) out.push(texMsg);
        return out;
      }

      resolveToyTextures(palette);
      const presets = build3dToyPresets(anim.directory, spec3d.restingClip, spec3d.skeleton);
      await anim.ensureClip(presets[0].clip);
      onLoading();

      const headShot = {
        source: "species",
        frame: anim.directory.groups[presets[0].clip]?.first ?? 0,
        actorRotation: { yaw: 0, pitch: 0, roll: 0, tilt: 0 },
        headRotation: [0, 0, 0],
        eyelids: { leftClosure: 20, rightClosure: 20, leftSlant: 0, rightSlant: 0 },
        gaze: null,
      };

      const session = {
        petId,
        game: "babyz",
        kind: "toy",
        toySlug: entry.slug,
        is3d: true,
        supportsHex: toyTextureNames.length > 0,
        ...(toyTextureNames.length > 0 ? { hexCapabilities: BABYZ_TOY_HEX_CAPABILITIES } : {}),
        supportsClothes: false,
        supportsItemPalette: true,
        equippedClothes: "",
        name: entry.name,
        species: "babyz toy",
        breedName: entry.name,
        headShot,
        presets,
        clips: anim.clips,
        get notices() {
          return computeToyNotices();
        },
        get textureNames() {
          return [...toyTextureNames];
        },
        get missingTextures() {
          return [...toyMissingTextures];
        },
        get textureDetails() {
          return [...toyTextureDetails];
        },
        lastRender: null,
        standingLoops: () => new Set(),
        async render(options = {}) {
          const clip = Number.isInteger(options.clip) ? options.clip : presets[0].clip;
          if (clip < 0 || clip >= anim.directory.groupCount || !anim.directory.groups[clip]?.count) {
            throw RangeError(`${entry.name} has no animation clip ${clip}.`);
          }
          const bdtBytes = await anim.ensureClip(clip);
          const group = anim.directory.groups[clip];

          const {
            start = 0,
            end = group.count,
            view = "portrait",
            yaw = null,
            pitch = null,
            roll = null,
            motion = "still",
            inPlace = false,
            maxFrames = GIF_LIMITS.maxFrames,
            maxSide = GIF_LIMITS.maxSide,
            pixelBudget = GIF_LIMITS.pixelBudget,
          } = options;

          const presetView = VIEW_PRESETS[view] ?? null;
          const baseYaw = yaw !== null && yaw !== undefined ? yaw : (presetView?.yaw ?? 0);
          const basePitch = pitch !== null && pitch !== undefined ? pitch : (presetView?.pitch ?? 0);
          const baseRoll = roll !== null && roll !== undefined ? roll : (presetView?.roll ?? 0);

          const schedule = buildFrameSchedule({
            clipFrames: group.count,
            start,
            end,
            motion,
            baseYaw,
            pitch: basePitch,
            roll: baseRoll,
            maxFrames,
          });

          const activePalette = Array.isArray(options.itemPaletteHex) && options.itemPaletteHex.length >= 256
            ? options.itemPaletteHex
            : palette;
          const activeTextures = resolveToyTextures(activePalette);
          const modelsByLocal = new Map();
          const getToyModel = localFrame => {
            if (!modelsByLocal.has(localFrame)) {
              modelsByLocal.set(localFrame, mods.buildToyLiveModelFromRaw({
                directory: anim.directory,
                bdtBytes,
                groupIndex: clip,
                frameIndex: localFrame,
                lnzText,
                palette: activePalette,
                textures: activeTextures,
                outlined: spec3d.outlined,
                roll: spec3d.roll,
                activeGroups: spec3d.activeGroups,
                name: entry.name,
              }));
            }
            return modelsByLocal.get(localFrame);
          };

          const travelOffsets = new Map();
          if (inPlace) {
            let originX = null;
            let originZ = null;
            for (let local = schedule.start; local < schedule.end; local++) {
              const m = getToyModel(local);
              const rec = m.frame[0] ?? [0, 0, 0];
              if (originX === null) {
                originX = rec[0];
                originZ = rec[2];
              }
              travelOffsets.set(local, [Math.round(originX - rec[0]), Math.round(originZ - rec[2])]);
            }
          }

          let depthOrder = null;
          const shots = schedule.steps.map(step => {
            const baseModel = getToyModel(step.frame);
            let frameRecords = baseModel.frame;
            if (inPlace) {
              const [dx, dz] = travelOffsets.get(step.frame) ?? [0, 0];
              if (dx !== 0 || dz !== 0) {
                frameRecords = frameRecords.map(rec =>
                  rec ? [short(rec[0] + dx), rec[1], short(rec[2] + dz), rec[3], rec[4], rec[5]] : null,
                );
              }
            }
            const positioned = {
              ...baseModel,
              frame: frameRecords,
              yaw: wrapTurn(step.yaw),
              roll: wrapTurn(spec3d.roll + step.roll),
              rotationYZ: wrapTurn(step.pitch),
            };
            const rendered = mods.drawModelSurfaces(positioned, { depthOrder });
            depthOrder = rendered.picture.depthOrder ?? depthOrder;
            return shotFromSurface(rendered.whole, maxSide, pixelBudget);
          });

          const { rawResult, output } = finalizeRenderResult(shots, schedule, computeToyNotices(), options);
          session.lastRender = rawResult;
          return output;
        },
        async renderConnectedFrame({
          stepIndex = 0,
          clip = null,
          socket = "hand",
          babyFrameModel = null,
          babyYaw = 0,
          babyPitch = 0,
          babyRoll = 0,
          itemPaletteHex = null,
        } = {}) {
          let chosenClip = Number.isInteger(clip) && clip >= 0 && clip < anim.directory.groupCount &&
            anim.directory.groups[clip]?.count > 0
            ? clip
            : -1;
          if (chosenClip < 0) {
            if (spec3d.skeleton === "DOLL" && (socket === "hand" || socket === "mouth") && anim.directory.groups[16]?.count > 0) {
              chosenClip = 16;
            } else {
              chosenClip = presets[0].clip;
            }
          }
          const bdtBytes = await anim.ensureClip(chosenClip);
          const group = anim.directory.groups[chosenClip];
          const localFrame = ((Math.trunc(stepIndex) % group.count) + group.count) % group.count;
          const activePalette = Array.isArray(itemPaletteHex) && itemPaletteHex.length >= 256
            ? itemPaletteHex
            : palette;
          const activeTextures = resolveToyTextures(activePalette);
          const activeGroups = spec3d.skeleton === "SPOON"
            ? (socket === "hand" ? [0, 1] : [0])
            : spec3d.activeGroups;
          const baseModel = mods.buildToyLiveModelFromRaw({
            directory: anim.directory,
            bdtBytes,
            groupIndex: chosenClip,
            frameIndex: localFrame,
            lnzText,
            palette: activePalette,
            textures: activeTextures,
            outlined: spec3d.outlined,
            roll: spec3d.roll,
            activeGroups,
            name: entry.name,
          });

          let yaw = wrapTurn(babyYaw);
          let roll = wrapTurn(spec3d.roll + babyRoll);
          let rotationYZ = wrapTurn(babyPitch);
          let balls = baseModel.balls;
          let pointTransform;
          let grabBall = 0;

          if (spec3d.skeleton === "RATTLE") {
            const wrist = babyFrameModel?.frame?.[91];
            if (Array.isArray(wrist) && wrist.length >= 6) {
              yaw = wrapTurn(babyYaw + (wrist[3] ?? 0));
              rotationYZ = wrapTurn(babyPitch + (wrist[4] ?? 0));
              roll = wrapTurn(spec3d.roll + babyRoll + (wrist[5] ?? 0));
            }
          } else if (spec3d.skeleton === "DOLL") {
            grabBall = balls.length > 18 ? 18 : 0;
          } else if (spec3d.skeleton === "MILK") {
            if (socket === "mouth") {
              balls = balls.map((b, idx) => (idx === 3 ? { ...b, shown: false } : b));
              grabBall = balls.length > 3 ? 3 : 0;
              pointTransform = { auxiliaryRotation: { yaw: 0, pitch: 52, roll: 12, tilt: 0 } };
              roll = wrapTurn((babyYaw >= 0 ? 48 : -48) + babyRoll);
            } else {
              grabBall = 0;
            }
          } else if (spec3d.skeleton === "DROPPER") {
            if (socket === "mouth") {
              grabBall = 0;
              roll = wrapTurn((babyYaw >= 0 ? 40 : -40) + babyRoll);
            } else {
              grabBall = balls.length > 4 ? 4 : 0;
            }
          } else if (spec3d.skeleton === "SPOON") {
            if (socket === "mouth") {
              balls = balls.map((b, idx) => (idx >= 5 && idx <= 22 ? { ...b, shown: false } : b));
              grabBall = balls.length > 4 ? 4 : 0;
              roll = wrapTurn((babyYaw >= 0 ? 36 : -36) + babyRoll);
            } else {
              grabBall = balls.length > 2 ? 2 : 0;
              const wrist = babyFrameModel?.frame?.[91];
              if (Array.isArray(wrist) && wrist.length >= 4) {
                yaw = wrapTurn(babyYaw + Math.round((wrist[3] ?? 0) * 0.5));
              }
            }
          }

          const positioned = {
            ...baseModel,
            balls,
            yaw,
            roll,
            rotationYZ,
            ...(pointTransform ? { pointTransform } : {}),
          };
          const projected = mods.projectBallModel(positioned);
          const rendered = mods.drawModelSurfaces(positioned);
          const whole = rendered.whole;
          const box = opaqueBounds(whole.data, whole.width, whole.height);
          if (!box) return null;
          const safeGrab = Math.min(Math.max(0, grabBall), projected.points.length - 1);
          const [gxModel, gyModel] = projected.points[safeGrab] ?? [0, 0];
          return {
            width: box.right - box.left,
            height: box.bottom - box.top,
            rgba: cropRgba(whole.data, whole.width, box),
            grabX: Math.round(gxModel - whole.x - box.left),
            grabY: Math.round(gyModel - whole.y - box.top),
          };
        },
        dispose() {
          session.lastRender = null;
        },
      };
      return session;
    }

    const stems = entry.filmstrips ?? [];
    if (!stems.length) {
      throw Error(`${entry.name} has no playable filmstrips in the Babyz bundle.`);
    }
    const loadedStrips = await Promise.all(
      stems.map(async stem => ({ stem, strip: await bundle.filmstrip(stem) })),
    );
    const clipEntries = groupFilmstripsIntoClips(loadedStrips);
    const clips = clipEntries.map(({ clip, frames, label }) => ({ clip, frames, label }));
    const presets = build2dToyPresets(clipEntries);
    onLoading();

    const headShot = {
      source: "species",
      frame: 0,
      actorRotation: { yaw: 0, pitch: 0, roll: 0, tilt: 0 },
      headRotation: [0, 0, 0],
      eyelids: { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 },
      gaze: null,
    };

    const decodedShotCache = new Map();
    const session = {
      petId,
      game: "babyz",
      kind: "toy",
      toySlug: entry.slug,
      is3d: false,
      supportsHex: false,
      supportsClothes: false,
      supportsItemPalette: true,
      equippedClothes: "",
      name: entry.name,
      species: "babyz toy",
      breedName: entry.name,
      headShot,
      presets,
      clips,
      get notices() {
        return [...notices];
      },
      get textureNames() {
        return [];
      },
      get missingTextures() {
        return [];
      },
      get textureDetails() {
        return [];
      },
      lastRender: null,
      standingLoops: () => new Set(),
      async render(options = {}) {
        const clip = Number.isInteger(options.clip) ? options.clip : presets[0].clip;
        const chosen = clipEntries[clip];
        if (!chosen) throw RangeError(`${entry.name} has no filmstrip clip ${clip}.`);

        const {
          start = 0,
          end = chosen.frames,
          maxFrames = GIF_LIMITS.maxFrames,
          maxSide = GIF_LIMITS.maxSide,
          pixelBudget = GIF_LIMITS.pixelBudget,
        } = options;

        const schedule = buildFrameSchedule({
          clipFrames: chosen.frames,
          start,
          end,
          motion: "still",
          maxFrames,
        });

        const activePaletteRgb = options.itemPaletteRgb instanceof Uint8Array && options.itemPaletteRgb.length >= 768
          ? options.itemPaletteRgb
          : paletteRgb;
        const paletteKey = typeof options.itemPaletteId === "string" && options.itemPaletteId
          ? options.itemPaletteId
          : "default";
        const shots = schedule.steps.map(step => {
          const cacheKey = `${paletteKey}:${clip}:${step.frame}:${maxSide}:${pixelBudget}`;
          if (!decodedShotCache.has(cacheKey)) {
            decodedShotCache.set(
              cacheKey,
              decodeFilmstripFrameShot(chosen.stripFrames[step.frame], activePaletteRgb, maxSide, pixelBudget),
            );
          }
          return decodedShotCache.get(cacheKey);
        });

        const { rawResult, output } = finalizeRenderResult(shots, schedule, notices, options);
        session.lastRender = rawResult;
        return output;
      },
      async renderConnectedFrame({
        stepIndex = 0,
        clip = null,
        socket = "hand",
        itemPaletteRgb = null,
      } = {}) {
        let clipIdx = Number.isInteger(clip) && clip >= 0 && clip < clipEntries.length ? clip : -1;
        if (clipIdx < 0) {
          const slugLower = String(entry.slug ?? "").toLowerCase();
          const patterns = slugLower === "drum"
            ? [/^beats$/i, /^(?:used|play|anim)/i]
            : slugLower === "floor-piano"
              ? [/^key[1-7]$/i, /^(?:play|rest|normal)/i]
              : slugLower === "cookie-jar" && (socket === "hand" || socket === "mouth")
                ? [/cookie_x1|^cookie/i, /^(?:grabbed|used|open)/i]
                : slugLower === "cracker-box" && (socket === "hand" || socket === "mouth")
                  ? [/cracker_x1|^cracker/i, /^(?:grabbed|used|open)/i]
                  : socket === "mouth"
                    ? [/^(?:chew|eat|bite|used|grabbed)/i]
                    : socket === "floor-behind" || socket === "belly"
                      ? [/^(?:resting|frontrest|onresting|normal|open|idle)/i]
                      : [/^(?:used|scrubbing|animating|grabbed|held|play|open)/i, /^(?:resting|frontrest|onresting|idle)/i];
          for (const pat of patterns) {
            const hit = clipEntries.findIndex(c => !c.isAway && pat.test(`${c.rawName} ${c.shortStem ?? ""} ${c.label}`));
            if (hit >= 0) {
              clipIdx = hit;
              break;
            }
          }
          if (clipIdx < 0) clipIdx = presets[0]?.clip ?? 0;
        }
        const chosen = clipEntries[clipIdx] ?? clipEntries[0];
        const count = chosen.stripFrames.length;
        const frame = chosen.stripFrames[((Math.trunc(stepIndex) % count) + count) % count];
        if (!frame?.width || !frame?.height) return null;

        const palRgb = itemPaletteRgb instanceof Uint8Array && itemPaletteRgb.length >= 768
          ? itemPaletteRgb
          : paletteRgb;
        const rgba = new Uint8ClampedArray(frame.width * frame.height * 4);
        for (let y = 0; y < frame.height; y++) {
          const srcRow = (frame.height - 1 - y) * frame.stride;
          let dst = y * frame.width * 4;
          for (let x = 0; x < frame.width; x++, dst += 4) {
            const idx = frame.pixels[srcRow + x];
            if (idx === FILMSTRIP_TRANSPARENT) continue;
            const p = idx * 3;
            rgba[dst] = palRgb[p];
            rgba[dst + 1] = palRgb[p + 1];
            rgba[dst + 2] = palRgb[p + 2];
            rgba[dst + 3] = 255;
          }
        }
        const box = opaqueBounds(rgba, frame.width, frame.height);
        if (!box) return null;
        const hold = babyz2dHoldPoint(entry.slug, { ...frame, stemName: chosen.shortStem ?? "" }, socket);
        return {
          width: box.right - box.left,
          height: box.bottom - box.top,
          rgba: cropRgba(rgba, frame.width, box),
          grabX: Math.round(hold.grabX - box.left),
          grabY: Math.round(hold.grabY - box.top),
        };
      },
      dispose() {
        decodedShotCache.clear();
        session.lastRender = null;
      },
    };
    return session;
  }

  async function loadPlayscene(sceneId) {
    const { bundle, manifest, paletteRgb } = await ensureState();
    const normalized = typeof sceneId === "string" ? sceneId.trim() : "";
    const room = (manifest.rooms ?? []).find(entry => entry.slug === normalized || entry.name === normalized);
    if (!room || !room.backdrop || !Object.hasOwn(manifest.files, room.backdrop)) {
      throw Error(`Unknown Babyz room: ${sceneId}.`);
    }
    const bmpBytes = await bundle.file(room.backdrop);
    const decoded = decodeBmpRgba(bmpBytes);
    const roomPalRgb = extractRoomBmpPaletteRgb(bmpBytes, paletteRgb);
    const rgba = decoded.rgba instanceof Uint8ClampedArray
      ? decoded.rgba.slice()
      : new Uint8ClampedArray(decoded.rgba);
    let foregroundRgba = null;

    const specs = BABYZ_ROOM_PROPS[room.slug] ?? [];
    if (specs.length && Array.isArray(room.filmstrips) && room.filmstrips.length) {
      const stripByShort = new Map();
      for (const fullStem of room.filmstrips) {
        const short = String(fullStem).split("/").pop();
        if (short) stripByShort.set(short.toUpperCase(), fullStem);
      }
      const neededFullStems = [...new Set(
        specs.map(s => stripByShort.get(s.stem.toUpperCase())).filter(Boolean),
      )];
      const loadedStrips = new Map();
      await Promise.all(neededFullStems.map(async fullStem => {
        loadedStrips.set(fullStem, await bundle.filmstrip(fullStem));
      }));
      for (const spec of specs) {
        const fullStem = stripByShort.get(spec.stem.toUpperCase());
        const strip = fullStem ? loadedStrips.get(fullStem) : null;
        if (!strip?.frames?.length) continue;
        const frame = strip.frames.find(f => f.name === spec.frame);
        const bounds = strip.frames.find(f => f.name === (spec.bounds ?? spec.frame)) ?? frame;
        if (!frame || !bounds) continue;
        const dx = bounds.left + (spec.ox ?? 0) - frame.left;
        const dy = bounds.top + (spec.oy ?? 0) - frame.top;
        if (spec.foreground) {
          foregroundRgba ??= new Uint8ClampedArray(decoded.width * decoded.height * 4);
          blitBabyzRoomPropFrame(
            foregroundRgba,
            decoded.width,
            decoded.height,
            frame,
            dx,
            dy,
            roomPalRgb,
          );
        } else {
          const mirrorSnap = spec.mirror ? rgba.slice() : null;
          blitBabyzRoomPropFrame(
            rgba,
            decoded.width,
            decoded.height,
            frame,
            dx,
            dy,
            roomPalRgb,
            spec.mirror ?? 0,
            mirrorSnap,
          );
        }
      }
    }

    return {
      key: `babyz:${room.slug}:day`,
      width: decoded.width,
      height: decoded.height,
      rgba,
      foregroundRgba,
    };
  }

  function dispose() {
    for (const pending of connectedToyCache.values()) {
      Promise.resolve(pending).then(s => s?.dispose?.()).catch(() => {});
    }
    connectedToyCache.clear();
    customClothesById.clear();
    clothesCatalogPromise = null;
    fallbackKeeper?.close?.();
    fallbackKeeper = null;
    statePromise = null;
  }

  async function inspectToy(toyId) {
    const toy = await getConnectedToySession(toyId);
    if (!toy) throw Error(`Unknown Babyz toy: ${toyId}.`);
    return {
      toyId: String(toyId),
      label: toy.name,
      is3d: Boolean(toy.is3d),
      clips: [...(toy.clips ?? [])],
    };
  }

  return {
    listCatalog,
    loadClothesCatalog,
    addCustomCloth,
    addStockBaby,
    addUploadedBaby,
    addToy,
    inspectToy,
    loadPlayscene,
    dispose,
  };
}
