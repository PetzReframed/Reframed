// Oddballz creatures, .ini saves, 2D/3D Toyz, and playpen backgrounds adapter
// for Image Maker (port addition, web/petz/image).

import { blinkTrace, eyelidExpressionTargets } from "../eyelids.js";
import {
  oddballzColourLookup,
  readOddballzBitmapFrame,
  readOddballzPalette,
} from "../../oddballz/art.js";
import {
  blendOddballzFrames,
  createOddballzBallz,
  oddballzAngleOf,
  paintOddballzBall,
  paintableBalls,
  poseOddballzFrame,
  readOddballzBallzFrames,
  readOddballzBallzHeader,
  realizeOddballzMaterials,
  resetOddballzPaint,
  setOddballzAddedGroup,
} from "../../oddballz/ballz.js";
import {
  createOddballzDrawState,
  drawOddballzBallzFrame,
} from "../../oddballz/draw.js";
import {
  applyOddballzLnzModel,
  emptyOddballzLnzModel,
  readOddballzLnz,
  readOddballzLnzModel,
  remapOddballzSpeckles,
} from "../../oddballz/lnz.js";
import {
  ODDBALLZ_FUZZ_SEED,
  ODDBALLZ_RAMPS,
  createOddballzRandom,
  createOddballzSpanTables,
} from "../../oddballz/raster.js";
import { shapeOddballzFrames } from "../../oddballz/shape.js";
import { ODDBALLZ_TEXTURE, readOddballzTexture } from "../../oddballz/texture.js";
import {
  isReframedOddballzEggBytes,
  readReframedOddballzEggProfile,
} from "../../oddballz/egg-profile-import.js";
import {
  IMAGE_LIMITS,
  NEUTRAL_EYES,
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
import { inspectOddballzPaintConfig } from "./paint-palettes.js";
import {
  buildTextureDetailsList,
  formatMissingPaletteNotice,
  formatMissingTexturesNotice,
  normalizeTextureStem,
} from "./texture-notices.js";
import { animationClipLabel } from "./clip-names.js";
import {
  blitRgbaOver,
  normalizeConnectedToySpec,
  resolveAutoToySocket,
  transformConnectedToySprite,
} from "./toy-attachments.js";

const ODDBALLZ_STAGE_WIDTH = 640;
const ODDBALLZ_STAGE_HEIGHT = 480;
const ODDBALLZ_INI_MAX_BYTES = 65536;
const TRANSPARENT_SENTINEL = 256;
const MAX_CUSTOM_TEXTURE_SIDE = 1024;
const ODDBALLZ_HEX_CAPABILITIES = Object.freeze({
  breed: false,
  palette: true,
  textures: true,
  irises: false,
  transparency: false,
});
const ODDBALLZ_TOY_HEX_CAPABILITIES = Object.freeze({
  breed: false,
  palette: false,
  textures: true,
  irises: false,
  transparency: false,
});

const rampLutByRgb = new WeakMap();

function oddballzRampIndexLut(rgb) {
  let lut = rampLutByRgb.get(rgb);
  if (lut) return lut;
  const { first, textureLast } = ODDBALLZ_RAMPS;
  lut = new Uint8Array(4096);
  for (let key = 0; key < 4096; key++) {
    const r = ((key >> 8) & 15) * 17;
    const g = ((key >> 4) & 15) * 17;
    const b = (key & 15) * 17;
    let best = first;
    let bestDist = Infinity;
    for (let i = first; i <= textureLast; i++) {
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
  rampLutByRgb.set(rgb, lut);
  return lut;
}

function decodeCustomOddballzTexture(bmpBytes, art, activeRgb = null) {
  if (!(bmpBytes instanceof Uint8Array) || !bmpBytes.length) return null;
  const { first, textureLast } = ODDBALLZ_RAMPS;
  const { width, height } = ODDBALLZ_TEXTURE;
  const rgb = activeRgb instanceof Uint8Array && activeRgb.length >= 768 ? activeRgb : art.rgb;
  const colours = rgb === art.rgb ? art.colours : oddballzColourLookup(rgb);
  try {
    const native = readOddballzTexture(bmpBytes, rgb, colours);
    let inRampRange = true;
    for (let i = 0; i < native.length; i++) {
      if (native[i] < first || native[i] > textureLast) {
        inRampRange = false;
        break;
      }
    }
    if (inRampRange) return native;
  } catch {
    // Fall through to 8-bit ramp-indexed or general BMP decoding.
  }
  // Preserve raw ramp indices (10..170) on uncompressed 8-bit 128 x 64 textures
  // saved with a custom 256-color palette table.
  if (bmpBytes.length >= 54 + 1024 + width * height && bmpBytes[0] === 0x42 && bmpBytes[1] === 0x4d) {
    const view = new DataView(bmpBytes.buffer, bmpBytes.byteOffset, bmpBytes.byteLength);
    const bmpW = view.getInt32(18, true);
    const rawH = view.getInt32(22, true);
    const bmpH = Math.abs(rawH);
    const topDown = rawH < 0;
    if (
      view.getUint32(14, true) >= 40 &&
      view.getUint16(26, true) === 1 &&
      view.getUint16(28, true) === 8 &&
      view.getUint32(30, true) === 0 &&
      bmpW === width &&
      bmpH === height
    ) {
      const dataOff = view.getUint32(10, true);
      if (dataOff >= 54 && dataOff + width * height <= bmpBytes.length) {
        const rawPixels = new Uint8Array(width * height);
        let inRamps = true;
        for (let y = 0; y < height; y++) {
          const srcRow = dataOff + (topDown ? y : height - 1 - y) * width;
          const dstRow = y * width;
          for (let x = 0; x < width; x++) {
            const v = bmpBytes[srcRow + x];
            if (v < first || v > textureLast) {
              inRamps = false;
              break;
            }
            rawPixels[dstRow + x] = v;
          }
          if (!inRamps) break;
        }
        if (inRamps) return rawPixels;
      }
    }
  }
  let decoded;
  try {
    decoded = decodeBmpRgba(bmpBytes);
  } catch {
    return null;
  }
  if (
    decoded.width < 1 || decoded.height < 1 ||
    decoded.width > MAX_CUSTOM_TEXTURE_SIDE || decoded.height > MAX_CUSTOM_TEXTURE_SIDE
  ) {
    return null;
  }
  const lut = oddballzRampIndexLut(rgb);
  const pixels = new Uint8Array(width * height);
  const rgba = decoded.rgba;
  const srcW = decoded.width;
  const srcH = decoded.height;
  for (let y = 0; y < height; y++) {
    const sy = y % srcH;
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const sx = x % srcW;
      const at = (sy * srcW + sx) * 4;
      const key = ((rgba[at] >> 4) << 8) | ((rgba[at + 1] >> 4) << 4) | (rgba[at + 2] >> 4);
      pixels[rowOff + x] = lut[key];
    }
  }
  return pixels;
}

const BINARY_EXTENSIONS = /\.(?:pet|dog|cat|baby|toy|clz|bmp|png|jxl|gif|wav|flh|flm|bhd|bdt)$/i;

const STOCK_NUMERIC_INI_KEYS = new Map([
  ["liveliness", [0, 100]],
  ["energy", [0, 100]],
  ["independence", [0, 100]],
  ["seriousness", [0, 100]],
  ["fullness", [0, 100]],
  ["analness", [0, 100]],
  ["fleas", [0, 100]],
  ["fear", [0, 100]],
  ["sickness", [0, 100]],
  ["proper diet", [0, 100]],
  ["talkative", [0, 100]],
  ["happiness", [0, 100]],
  ["normal walk", [0, 100]],
  ["fast walk", [0, 100]],
  ["age", [0, 100]],
  ["last day", [1, 31]],
  ["last month", [1, 12]],
  ["last year", [0, 32767]],
  ["first time", [0, 1]],
  ["brand new egg", [0, 1]],
]);

const EXTENDED_NUMERIC_INI_KEYS = new Map([
  ["uniquie seed", [-0x80000000, 0xffffffff]],
  ["unique seed", [-0x80000000, 0xffffffff]],
  ["adopt seed", [-0x80000000, 0xffffffff]],
  ["seed", [-0x80000000, 0xffffffff]],
  ["brush color index", [0, 15]],
  ["scale", [10, 500]],
  ["master scale", [10, 500]],
  ["ball scale", [10, 500]],
  ["z scale", [-200, 400]],
  ["zscale", [-200, 400]],
  ["fatness", [0, 100]],
  ["color", [0, 255]],
  ["ball color", [0, 255]],
  ["eyelid color", [0, 255]],
  ["pupil color", [0, 255]],
]);

const BOOLEAN_INI_KEYS = new Set(["little one", "littleone"]);

const TEXT_INI_KEYS = new Set([
  "oddball name",
  "code",
  "creature",
  "breed",
  "egg",
  "last oddball",
  "palette",
  "custom palette",
  "textures",
  "texture",
]);

const RECOGNIZED_ODDBALLZ_LNZ_SECTIONS = new Set([
  "[texture list]",
  "[ballz info]",
  "[add ball]",
  "[linez]",
  "[256 ball color]",
  "[ball texture]",
  "[ball size diffs]",
  "[outline type]",
  "[outline color]",
  "[speckle color]",
  "[fuzz]",
  "[body area]",
  "[omissions]",
  "[whiskers]",
  "[default scales]",
  "[leg extension]",
  "[body extension]",
  "[face extension]",
  "[head enlargement]",
  "[feet enlargement]",
  "[ear extension]",
  "[move up]",
  "[move foward]",
  "[move sideways]",
  "[project ball]",
  "[256 eyelid color]",
  "[pupil color]",
  "[get info]",
  "[key balls]",
  "[eyes]",
]);

const SHELF_FILMSTRIP_LABELS = Object.freeze([
  ["RGUN", "Transformer"],
  ["BALL", "Seismo-Ball"],
  ["MAGN", "Gravitron"],
  ["MOLE", "Atomic Ball"],
  ["JACK", "Pop Box"],
  ["WIND", "Robo Pogo"],
  ["FIRE", "Sno-Blaster"],
  ["FOOD", "Liqui-Food"],
  ["DROP", "Flavorizer"],
  ["VIEW", "Flavorizer Selector"],
  ["RBUL", "Transformer Ray"],
  ["QURK", "Atomic Quark"],
  ["FUNL", "Funnel"],
]);

const PLAYPEN_LABELS = Object.freeze({
  AGAR: "Agar",
  AREA_51: "Area 51",
  BIOLAB: "Biolab",
  BULLSEYE: "Bullseye",
  CLOUDS: "Clouds",
  DARKRAIN: "Dark Rain",
  DOTS: "Dots",
  EMERALD: "Emerald",
  FLOWER: "Flower",
  GRN_SAND: "Green Sand",
  GRY_SAND: "Gray Sand",
  JADE: "Jade",
  LAVALAMP: "Lava Lamp",
  LAVENDER: "Lavender",
  LIGHTS: "Lights",
  LILAC: "Lilac",
  NIGHTSKY: "Night Sky",
  NON_SKID: "Non-Skid",
  ODDBALL1: "Oddball 1",
  ODDBALL2: "Oddball 2",
  ODDBALL3: "Oddball 3",
  ODDBALL4: "Oddball 4",
  ODDBALL5: "Oddball 5",
  ODD_MOON: "Odd Moon",
  OIC: "OIC",
  PATIO: "Patio",
  PLAIN: "Plain",
  PLANET_Z: "Planet Z",
  RUBY: "Ruby",
  SAND: "Sand",
  SQUARES: "Squares",
  XENA: "Xena",
  YELLOW: "Yellow",
});

// Creature-specific signature presets recovered from each creature's <CODE>.scp actions,
// [Locomote Types], [Vocal Type] / [Sing Type] overlays, and [Add Ball] prop groups.
const CREATURE_SIGNATURE_PRESETS = Object.freeze({
  HK: Object.freeze([
    Object.freeze({ id: "honk-music", label: "Play music (honk nose)", clip: 252, overlay: Object.freeze({ clip: 10 }) }),
    Object.freeze({ id: "nose-honk", label: "Honk nose", clip: 258, overlay: Object.freeze({ clip: 10 }) }),
    Object.freeze({ id: "bunny-dance", label: "Bunny costume dance", clip: 331, start: 7, end: 42, addedGroups: Object.freeze([16]), requiresGroups: true }),
    Object.freeze({ id: "tail-glow", label: "Light-up tail", clip: 247, start: 14, end: 29, addedGroups: Object.freeze([18, 19]), requiresGroups: true }),
    Object.freeze({ id: "honker-walk", label: "Honker strut", clip: 34, start: 0, end: 19, inPlace: true }),
  ]),
  QP: Object.freeze([
    Object.freeze({ id: "devil-horns", label: "Devil horns & tail", clip: 76, start: 25, end: 58, addedGroups: Object.freeze([16, 21, 24]), requiresGroups: true }),
    Object.freeze({ id: "spit-spray", label: "Spit spray", clip: 18, start: 7, end: 22, addedGroups: Object.freeze([18, 19, 20]), requiresGroups: true }),
    Object.freeze({ id: "santa-bow", label: "Santa hat & bowtie", clip: 108, start: 0, end: 36, addedGroups: Object.freeze([22, 23]), requiresGroups: true }),
    Object.freeze({ id: "tentacle-crawl", label: "Tentacle crawl", clip: 72, start: 0, end: 17, inPlace: true }),
  ]),
  NV: Object.freeze([
    Object.freeze({ id: "cry-tears", label: "Cry gushing tears", clip: 75, start: 0, end: 21, addedGroups: Object.freeze([14, 16, 17, 18, 19, 20, 21, 22]), requiresGroups: true }),
    Object.freeze({ id: "propeller-fly", label: "Propeller beanie", clip: 61, start: 0, end: 21, addedGroups: Object.freeze([23, 24, 25]), requiresGroups: true }),
    Object.freeze({ id: "bright-idea", label: "Bright idea", clip: 75, start: 0, end: 21, addedGroups: Object.freeze([32, 33, 34]), requiresGroups: true }),
    Object.freeze({ id: "norvil-sing", label: "Sing to music", clip: 252, start: 0, end: 26, addedGroups: Object.freeze([27, 28, 29, 30, 31]) }),
    Object.freeze({ id: "ceiling-hang", label: "Ceiling cling", clip: 116, start: 0, end: 55 }),
  ]),
  AN: Object.freeze([
    Object.freeze({ id: "zott-code", label: "Transmit Zott Code", clip: 247, start: 14, end: 29, addedGroups: Object.freeze([19, 20, 21, 22, 23]), requiresGroups: true }),
    Object.freeze({ id: "antenna-lightning", label: "Antenna lightning", clip: 247, start: 0, end: 29, addedGroups: Object.freeze([29, 30, 31, 32, 33, 34, 35]), requiresGroups: true }),
    Object.freeze({ id: "star-gaze", label: "Stars & comet", clip: 133, start: 24, end: 55, addedGroups: Object.freeze([16, 17, 18]), requiresGroups: true }),
    Object.freeze({ id: "zott-glide", label: "Alien stride", clip: 330, start: 5, end: 20, inPlace: true }),
  ]),
  JE: Object.freeze([
    Object.freeze({ id: "juggle-show", label: "Juggle & acrobatics", clip: 339, addedGroups: Object.freeze([21, 24, 27]) }),
    Object.freeze({ id: "jester-sing", label: "Play music & wink", clip: 252, overlay: Object.freeze({ clip: 10, start: 13, end: 23 }) }),
    Object.freeze({ id: "eye-pop", label: "Pop eyeballs", clip: 75, start: 0, end: 21, addedGroups: Object.freeze([16, 20]), requiresGroups: true }),
    Object.freeze({ id: "nose-flower", label: "Groucho & nose flower", clip: 75, start: 0, end: 21, addedGroups: Object.freeze([17, 19]), requiresGroups: true }),
  ]),
  SM: Object.freeze([
    Object.freeze({ id: "snowman-dress", label: "Top hat & candy cane", clip: 98, start: 5, end: 20, inPlace: true, addedGroups: Object.freeze([16, 17, 18, 20, 22]), requiresGroups: true }),
    Object.freeze({ id: "holiday-tree", label: "Holiday tree dance", clip: 76, start: 25, end: 58, addedGroups: Object.freeze([23]), requiresGroups: true }),
    Object.freeze({ id: "snowball-cheer", label: "Snowball cheer", clip: 252, start: 0, end: 26, addedGroups: Object.freeze([18, 20, 21]) }),
    Object.freeze({ id: "flipper-swat", label: "Snowman swat", clip: 12, start: 0, end: 22 }),
  ]),
  WA: Object.freeze([
    Object.freeze({ id: "bomb-trick", label: "Lit bomb trick", clip: 75, start: 0, end: 21, addedGroups: Object.freeze([16, 17]), requiresGroups: true }),
    Object.freeze({ id: "carrot-swat", label: "Carrot flipper swat", clip: 12, start: 0, end: 22, addedGroups: Object.freeze([22]) }),
    Object.freeze({ id: "snow-shake", label: "Snowball shake-off", clip: 325, start: 0, end: 29 }),
    Object.freeze({ id: "walret-waddle", label: "Walret waddle", clip: 93, start: 7, end: 16, inPlace: true }),
  ]),
  DI: Object.freeze([
    Object.freeze({ id: "kangaroo-hop", label: "Kangaroo hop", clip: 7, start: 9, end: 22, inPlace: true }),
    Object.freeze({ id: "beanie-spin", label: "Propeller beanie", clip: 61, start: 0, end: 21, addedGroups: Object.freeze([20, 21, 22, 23, 24]), requiresGroups: true }),
    Object.freeze({ id: "sunshine-pose", label: "Sunshine & bowtie", clip: 247, start: 0, end: 29, addedGroups: Object.freeze([18, 25, 26, 27]), requiresGroups: true }),
    Object.freeze({ id: "boxing-swat", label: "Kangaroo swat", clip: 12, start: 0, end: 22 }),
  ]),
  AE: Object.freeze([
    Object.freeze({ id: "beatnik-groove", label: "Beatnik music groove", clip: 252, start: 0, end: 26, addedGroups: Object.freeze([16, 17, 18, 19, 20]) }),
    Object.freeze({ id: "rainbow-magic", label: "Rainbow & moon", clip: 247, start: 14, end: 29, addedGroups: Object.freeze([21, 22, 23, 24, 25, 26, 27, 28]), requiresGroups: true }),
    Object.freeze({ id: "cool-shades", label: "Cool shades strut", clip: 77, start: 14, end: 43, addedGroups: Object.freeze([20]), requiresGroups: true }),
  ]),
  LP: Object.freeze([
    Object.freeze({ id: "sing-chatter", label: "Sing & chatter", clip: 252, start: 0, end: 26, overlay: Object.freeze({ clip: 14, start: 4, end: 14 }) }),
    Object.freeze({ id: "giant-tongue", label: "Giant tongue", clip: 75, start: 0, end: 21, overlay: Object.freeze({ clip: 14, start: 4, end: 11 }), addedGroups: Object.freeze([17]), requiresGroups: true }),
    Object.freeze({ id: "wild-hair", label: "Wild hair antics", clip: 76, start: 25, end: 58, addedGroups: Object.freeze([20]), requiresGroups: true }),
    Object.freeze({ id: "lips-hop", label: "Lips hop", clip: 330, start: 5, end: 20, inPlace: true }),
  ]),
  PF: Object.freeze([
    Object.freeze({ id: "breathe-fire", label: "Breathe dragon fire", clip: 311, start: 72, end: 121, addedGroups: Object.freeze([16, 17, 18]), requiresGroups: true }),
    Object.freeze({ id: "flame-roar", label: "Flame roar", clip: 5, start: 0, end: 25, addedGroups: Object.freeze([19, 20, 21]), requiresGroups: true }),
    Object.freeze({ id: "tail-flame", label: "Rear flame blast", clip: 323, start: 17, end: 30, addedGroups: Object.freeze([22, 23, 24]), requiresGroups: true }),
    Object.freeze({ id: "baby-tantrum", label: "Baby bonnet & rattle", clip: 96, start: 4, end: 19, addedGroups: Object.freeze([25]), requiresGroups: true }),
  ]),
  DA: Object.freeze([
    Object.freeze({ id: "puppy-bark", label: "Puppy bark & wag", clip: 77, start: 0, end: 43, overlay: Object.freeze({ clip: 44, start: 0, end: 15 }) }),
    Object.freeze({ id: "puppy-shake", label: "Head shake & paw", clip: 231, start: 6, end: 24 }),
    Object.freeze({ id: "puppy-fetch", label: "Playful pounce", clip: 166, start: 7, end: 20 }),
    Object.freeze({ id: "puppy-gallop", label: "Dalmatian gallop", clip: 32, start: 8, end: 24, inPlace: true }),
  ]),
  GZ: Object.freeze([
    Object.freeze({ id: "punk-rock", label: "Punk Mohawk rock", clip: 331, start: 7, end: 60, addedGroups: Object.freeze([28, 29, 31, 32, 33]) }),
    Object.freeze({ id: "grinnz-sing", label: "Sing & grin", clip: 252, start: 0, end: 26, overlay: Object.freeze({ clip: 14, start: 10, end: 14 }), addedGroups: Object.freeze([28, 32, 33]) }),
    Object.freeze({ id: "antenna-glow", label: "Antenna flash", clip: 141, start: 0, end: 46, addedGroups: Object.freeze([16, 17, 29]), requiresGroups: true }),
    Object.freeze({ id: "ceiling-hang", label: "Ceiling cling", clip: 116, start: 0, end: 55 }),
  ]),
});

const CURATED_ODDBALLZ_CLIPS = Object.freeze([
  Object.freeze({ id: "pop-dance", label: "Pop Box dance", clip: 331, start: 7, end: 42 }),
  Object.freeze({ id: "blimp", label: "Blimp float", clip: 322, start: 15, end: 44 }),
  Object.freeze({ id: "locopop", label: "Suckle Locopop", clip: 103, start: 15, end: 27 }),
  Object.freeze({ id: "roar", label: "Monster roar", clip: 16, start: 0, end: 12 }),
  Object.freeze({ id: "hatch", label: "Hatch from egg", clip: 2, start: 0, end: 38 }),
  Object.freeze({ id: "walk", label: "Walk", clip: 97, start: 10, end: 30, inPlace: true }),
  Object.freeze({ id: "trot", label: "Trot", clip: 98, start: 5, end: 20, inPlace: true }),
  Object.freeze({ id: "bounce", label: "Bounce", clip: 28, inPlace: true }),
  Object.freeze({ id: "play", label: "Play", clip: 76, start: 25, end: 58 }),
  Object.freeze({ id: "sleep", label: "Deep sleep", clip: 70, start: 24, end: 48 }),
  Object.freeze({ id: "look", label: "Look around", clip: 75 }),
  Object.freeze({ id: "gesture", label: "Gesture", clip: 38 }),
  Object.freeze({ id: "greet", label: "Stretch & greet", clip: 0 }),
]);

const ansiDecoder = new TextDecoder("windows-1252");

let runtimeModulesPromise = null;

function loadOddballzRuntimeModules() {
  if (!runtimeModulesPromise) {
    runtimeModulesPromise = Promise.all([
      import("../../oddballz/bundle.js"),
      import("../../oddballz/model.js"),
      import("../../oddballz/egg-profile-import.js"),
    ]).then(([bundleModule, modelModule, profileModule]) => ({
      openOddballzBundle: bundleModule.openOddballzBundle,
      reconstructOddballzAgeModel: modelModule.reconstructOddballzAgeModel,
      readOddballzEggProfile: profileModule.readOddballzEggProfile,
    }));
    runtimeModulesPromise.catch(() => {
      runtimeModulesPromise = null;
    });
  }
  return runtimeModulesPromise;
}

const s16 = value => (value << 16) >> 16;
const clampAngle = value => Math.max(-128, Math.min(128, Math.round(Number(value) || 0)));
const trimIni = value => value.replace(/^[ \t]+|[ \t]+$/g, "");

function unquoteIni(value) {
  if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.at(-1) === value[0]) {
    return value.slice(1, -1);
  }
  return value;
}

function hasUtf8Bom(bytes) {
  return bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
}

function hasBinaryControlBytes(bytes) {
  if (bytes.length >= 2 && ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff))) {
    return true;
  }
  const start = hasUtf8Bom(bytes) ? 3 : 0;
  for (let i = start; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0 || (b < 0x20 && b !== 9 && b !== 10 && b !== 13) || b === 0x7f) return true;
  }
  return false;
}

function parseOddballzIniEntries(bytes, fileName = "") {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > ODDBALLZ_INI_MAX_BYTES) {
    return null;
  }
  if (typeof fileName === "string" && BINARY_EXTENSIONS.test(fileName.trim())) {
    return null;
  }
  if (hasBinaryControlBytes(bytes)) return null;

  const body = hasUtf8Bom(bytes) ? bytes.subarray(3) : bytes;
  const lines = ansiDecoder.decode(body).split(/\r\n|[\r\n]/);
  const entries = new Map();
  let sawSection = false;
  let inOddballz = false;
  let hasEmbeddedLnz = false;
  let recognizedCount = 0;
  let hasStockField = false;

  for (const raw of lines) {
    const line = trimIni(raw);
    if (!line || line.startsWith(";")) continue;
    if (line.startsWith("[")) {
      if (!line.endsWith("]")) return null;
      const lowerSection = line.toLowerCase();
      inOddballz = lowerSection === "[oddballz]";
      if (inOddballz) sawSection = true;
      else if (RECOGNIZED_ODDBALLZ_LNZ_SECTIONS.has(lowerSection)) hasEmbeddedLnz = true;
      continue;
    }
    const eq = line.indexOf("=");
    if (eq < 1) {
      if (inOddballz) return null;
      continue;
    }
    if (!inOddballz) continue;

    const key = trimIni(line.slice(0, eq)).toLowerCase();
    const rawValue = trimIni(line.slice(eq + 1));
    if (!key) return null;

    if (STOCK_NUMERIC_INI_KEYS.has(key)) {
      const [min, max] = STOCK_NUMERIC_INI_KEYS.get(key);
      const n = Number(rawValue);
      if (!/^\+?\d+$/.test(rawValue) || !Number.isInteger(n) || n < min || n > max) return null;
      entries.set(key, n);
      recognizedCount++;
      hasStockField = true;
    } else if (EXTENDED_NUMERIC_INI_KEYS.has(key)) {
      const [min, max] = EXTENDED_NUMERIC_INI_KEYS.get(key);
      const n = Number(rawValue);
      if (!/^[+-]?\d+$/.test(rawValue) || !Number.isInteger(n) || n < min || n > max) return null;
      entries.set(key, n);
      recognizedCount++;
    } else if (BOOLEAN_INI_KEYS.has(key)) {
      const lower = unquoteIni(rawValue).trim().toLowerCase();
      if (lower === "1" || lower === "true" || lower === "yes") entries.set(key, true);
      else if (lower === "0" || lower === "false" || lower === "no") entries.set(key, false);
      else return null;
      recognizedCount++;
    } else if (TEXT_INI_KEYS.has(key)) {
      const value = unquoteIni(rawValue);
      const maxLen = key === "textures" || key === "texture" ? 1024 : 128;
      if (!value || value.length > maxLen || /[\u0000-\u001f\u007f-\u009f]/.test(value)) return null;
      entries.set(key, value);
      recognizedCount++;
      if (key === "oddball name") hasStockField = true;
    }
  }

  if (!sawSection || recognizedCount === 0) return null;
  const textureText = entries.get("textures") ?? entries.get("texture") ?? "";
  const declaredTextures = textureText
    ? textureText
      .split(/[,;]+/)
      .map(part => unquoteIni(part.trim()).trim())
      .filter(Boolean)
      .map(name => ({ name, flag: 1 }))
    : [];
  return {
    kind: "ini",
    entries,
    body,
    hasStockField,
    lnzBytes: hasEmbeddedLnz ? ensureTrailingNewlineBytes(body) : null,
    declaredTextures,
    embeddedBitmaps: null,
  };
}

function ensureTrailingNewlineBytes(bytes) {
  if (!bytes?.length) return null;
  const last = bytes[bytes.length - 1];
  if (last === 0x0a || last === 0x00) return bytes;
  const out = new Uint8Array(bytes.length + 1);
  out.set(bytes, 0);
  out[bytes.length] = 0x0a;
  return out;
}

function encodeAsciiLnzBytes(text) {
  const normalized = String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!normalized.trim()) return null;
  const withNewline = normalized.endsWith("\n") ? normalized : `${normalized}\n`;
  const out = new Uint8Array(withNewline.length);
  for (let i = 0; i < withNewline.length; i++) {
    out[i] = withNewline.charCodeAt(i) & 0xff;
  }
  return out;
}

function parseOddballzEggJsonSave(bytes) {
  if (!isReframedOddballzEggBytes(bytes)) return null;
  let doc;
  try {
    doc = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return null;
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || doc.format !== "reframed-oddballz-egg-v1" || doc.version !== 1) {
    return null;
  }
  const allowedTop = new Set([
    "format",
    "version",
    "creature",
    "name",
    "sliders",
    "lastVisit",
    "firstTime",
    "brandNewEgg",
    "extras",
  ]);
  for (const key of Object.keys(doc)) {
    if (!allowedTop.has(key)) return null;
  }

  const hasStockFields =
    (doc.name !== undefined && doc.name !== null) ||
    doc.sliders !== undefined ||
    (doc.lastVisit !== undefined && doc.lastVisit !== null) ||
    doc.firstTime !== undefined ||
    doc.brandNewEgg !== undefined;

  let parsedProfile = null;
  if (hasStockFields) {
    try {
      parsedProfile = readReframedOddballzEggProfile(bytes);
    } catch {
      return null;
    }
  } else if (
    (typeof doc.creature !== "string" || !doc.creature.trim()) &&
    (!doc.extras || typeof doc.extras !== "object" || Array.isArray(doc.extras))
  ) {
    return null;
  }

  const entries = new Map();
  if (typeof doc.creature === "string" && doc.creature.trim()) {
    entries.set("creature", doc.creature.trim());
  }
  if (parsedProfile?.name !== undefined) {
    entries.set("oddball name", parsedProfile.name);
  }
  for (const [id, val] of parsedProfile?.values ?? []) {
    if (id === 20) entries.set("age", val);
  }

  const extras = doc.extras && typeof doc.extras === "object" && !Array.isArray(doc.extras)
    ? doc.extras
    : null;
  let lnzBytes = null;
  const declaredTextures = [];
  const embeddedBitmaps = new Map();

  if (extras) {
    const extraByLower = new Map();
    for (const [k, v] of Object.entries(extras)) {
      extraByLower.set(k.trim().toLowerCase(), v);
    }
    const readExtraInt = (keys, min, max) => {
      for (const k of keys) {
        const val = extraByLower.get(k);
        if (Number.isInteger(val) && val >= min && val <= max) return val;
      }
      return undefined;
    };
    const readExtraText = (keys, maxLen = 128) => {
      for (const k of keys) {
        const val = extraByLower.get(k);
        if (typeof val === "string" && val.trim() && val.trim().length <= maxLen && !/[\u0000-\u001f\u007f-\u009f]/.test(val)) {
          return val.trim();
        }
      }
      return undefined;
    };

    if (!entries.has("creature")) {
      const c = readExtraText(["creature", "code", "breed", "egg"]);
      if (c) entries.set("creature", c);
    }
    if (!entries.has("oddball name")) {
      const nm = readExtraText(["oddball name", "oddballname", "name"]);
      if (nm) entries.set("oddball name", nm);
    }
    const little = extraByLower.get("littleone") ?? extraByLower.get("little one");
    if (typeof little === "boolean") entries.set("little one", little);
    else if (little === 1 || little === 0) entries.set("little one", Boolean(little));

    if (!entries.has("age")) {
      const age = readExtraInt(["age"], 0, 100);
      if (age !== undefined) entries.set("age", age);
    }
    const seed = readExtraInt(["seed", "uniqueseed", "unique seed", "uniquie seed", "adoptseed", "adopt seed"], -0x80000000, 0xffffffff);
    if (seed !== undefined) entries.set("seed", seed);
    const scale = readExtraInt(["scale", "masterscale", "master scale"], 10, 500);
    if (scale !== undefined) entries.set("scale", scale);
    const ballScale = readExtraInt(["ballscale", "ball scale"], 10, 500);
    if (ballScale !== undefined) entries.set("ball scale", ballScale);
    const fatness = readExtraInt(["fatness"], 0, 100);
    if (fatness !== undefined) entries.set("fatness", fatness);
    const zScale = readExtraInt(["zscale", "z scale"], -200, 400);
    if (zScale !== undefined) entries.set("z scale", zScale);
    const brush = readExtraInt(["brushcolorindex", "brush color index"], 0, 15);
    if (brush !== undefined) entries.set("brush color index", brush);
    const colour = readExtraInt(["color", "ballcolor", "ball color"], 0, 255);
    if (colour !== undefined) entries.set("color", colour);
    const lid = readExtraInt(["eyelidcolor", "eyelid color"], 0, 255);
    if (lid !== undefined) entries.set("eyelid color", lid);
    const pupil = readExtraInt(["pupilcolor", "pupil color"], 0, 255);
    if (pupil !== undefined) entries.set("pupil color", pupil);

    const pal = readExtraText(["palette", "custompalette", "custom palette"]);
    if (pal) entries.set("palette", pal);

    const rawLnz = extraByLower.get("lnz");
    if (typeof rawLnz === "string" && rawLnz.trim()) {
      lnzBytes = encodeAsciiLnzBytes(rawLnz);
    } else if (Array.isArray(rawLnz) && rawLnz.every(line => typeof line === "string")) {
      lnzBytes = encodeAsciiLnzBytes(rawLnz.join("\n"));
    }

    const rawTextures = extraByLower.get("textures") ?? extraByLower.get("texturelist") ?? extraByLower.get("texture list");
    if (typeof rawTextures === "string" && rawTextures.trim()) {
      for (const item of rawTextures.split(/[,;]+/)) {
        const trimmed = item.trim();
        if (trimmed) declaredTextures.push({ name: trimmed, flag: 1 });
      }
    } else if (Array.isArray(rawTextures)) {
      for (const item of rawTextures) {
        if (typeof item === "string" && item.trim()) {
          declaredTextures.push({ name: item.trim(), flag: 1 });
        } else if (item && typeof item === "object" && typeof item.name === "string" && item.name.trim()) {
          const flag = Number.isInteger(item.flag) ? item.flag : 1;
          declaredTextures.push({ name: item.name.trim(), flag });
        }
      }
    } else if (rawTextures && typeof rawTextures === "object") {
      for (const [texKey, entryVal] of Object.entries(rawTextures)) {
        const b64 = typeof entryVal === "string" ? entryVal : entryVal?.base64;
        const stem = normalizeTextureStem(texKey);
        if (!stem || typeof b64 !== "string" || !b64.trim()) continue;
        try {
          const rawBmp = Uint8Array.from(atob(b64.trim()), c => c.charCodeAt(0));
          if (rawBmp.length > 0 && rawBmp.length <= 4 * 1024 * 1024) {
            embeddedBitmaps.set(stem, rawBmp);
          }
        } catch {}
      }
    }

    const rawBitmaps = extraByLower.get("bitmaps");
    if (rawBitmaps && typeof rawBitmaps === "object" && !Array.isArray(rawBitmaps)) {
      for (const [texKey, entryVal] of Object.entries(rawBitmaps)) {
        const b64 = typeof entryVal === "string" ? entryVal : entryVal?.base64;
        const stem = normalizeTextureStem(texKey);
        if (!stem || typeof b64 !== "string" || !b64.trim()) continue;
        try {
          const rawBmp = Uint8Array.from(atob(b64.trim()), c => c.charCodeAt(0));
          if (rawBmp.length > 0 && rawBmp.length <= 4 * 1024 * 1024) {
            embeddedBitmaps.set(stem, rawBmp);
          }
        } catch {}
      }
    }
  }

  return {
    kind: "egg-json",
    entries,
    body: null,
    hasStockField: false,
    lnzBytes,
    declaredTextures,
    embeddedBitmaps: embeddedBitmaps.size ? embeddedBitmaps : null,
  };
}

export function isOddballzSaveBytes(bytes, fileName = "") {
  return parseOddballzEggJsonSave(bytes) !== null || parseOddballzIniEntries(bytes, fileName) !== null;
}

function formatTitleWords(stem) {
  return String(stem)
    .split("_")
    .filter(Boolean)
    .map(part => (/^\d+$/.test(part) ? part : part[0].toUpperCase() + part.slice(1).toLowerCase()))
    .join(" ");
}

function formatPlaypenLabel(stem) {
  return PLAYPEN_LABELS[stem] ?? formatTitleWords(stem);
}

function stemOfPath(path) {
  return String(path || "")
    .split(/[\\/]/)
    .pop()
    .replace(/\.[^.]*$/, "")
    .toUpperCase();
}

function cleanFileStem(fileName) {
  const base = String(fileName || "")
    .split(/[\\/]/)
    .pop()
    .replace(/\.(?:ini|egg\.json)$/i, "")
    .trim();
  return base;
}

async function sha256Hex(bytes) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

async function sliceVerifiedParts(bytes, parts, label) {
  if (!Array.isArray(parts) || !parts.length) {
    throw Error(`The Oddballz bundle has no ${label} parts.`);
  }
  const out = new Array(parts.length);
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const end = offset + part.size;
    if (end > bytes.length) throw Error(`The Oddballz bundle ${label} part ${i} is truncated.`);
    const slice = bytes.subarray(offset, end);
    if ((await sha256Hex(slice)) !== part.sha256) {
      throw Error(`The Oddballz bundle ${label} part ${i} does not match its manifest hash.`);
    }
    out[i] = slice;
    offset = end;
  }
  if (offset !== bytes.length) {
    throw Error(`The Oddballz bundle ${label} set has unrecorded trailing bytes.`);
  }
  return out;
}

async function readBundleResource(bundle, key, { padded = false } = {}) {
  const bytes = await bundle.file(key);
  const resourceSize = bundle.manifest.files?.[key]?.resource?.size;
  if (!padded && Number.isInteger(resourceSize) && resourceSize > 0 && resourceSize < bytes.length) {
    return bytes.subarray(0, resourceSize);
  }
  return bytes;
}

function neutralHeadShot() {
  return {
    source: "default",
    frame: 0,
    actorRotation: { yaw: 0, pitch: 0, roll: 0, tilt: 0 },
    headRotation: [0, 0, 0],
    eyelids: { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 },
    gaze: null,
  };
}

function buildCreatureHeadShot(adultModel) {
  const info = adultModel?.getInfo;
  if (!info) {
    return {
      source: "species",
      frame: 0,
      actorRotation: { yaw: 32, pitch: 0, roll: 0, tilt: 0 },
      headRotation: [-24, 0, -8],
      eyelids: { ...NEUTRAL_EYES },
      gaze: null,
    };
  }
  const lid = Math.max(0, Math.min(100, info.eyelid ?? 20));
  const slant = Math.max(-100, Math.min(100, info.eyelidTilt ?? 0));
  return {
    source: "definition",
    frame: Math.max(0, info.first ?? 0),
    actorRotation: { yaw: wrapTurn(info.pan ?? 32), pitch: 0, roll: 0, tilt: 0 },
    headRotation: [wrapTurn(info.rotation ?? 0), wrapTurn(info.tilt ?? 0), wrapTurn(info.cock ?? 0)],
    eyelids: {
      leftClosure: lid,
      rightClosure: lid,
      leftSlant: slant,
      rightSlant: slant,
    },
    gaze: null,
  };
}

function findClipForGlobalFrame(header, globalFrame) {
  if (!Number.isInteger(globalFrame) || globalFrame < 0) return null;
  for (let clip = 0; clip < header.animations.length; clip++) {
    const range = header.animations[clip];
    if (range.count > 0 && globalFrame >= range.first && globalFrame < range.first + range.count) {
      return { clip, frame: globalFrame - range.first, count: range.count };
    }
  }
  return null;
}

function buildCreaturePresets(header, adultModel, creatureEntry, manifestCreature) {
  const presets = [];
  const usedIds = new Set();
  const availableGroups = new Set((adultModel?.added ?? []).map(row => row.group));

  const addPreset = ({
    id,
    label,
    clip,
    start = 0,
    end,
    inPlace = false,
    addedGroups = null,
    overlay = null,
    requiresGroups = false,
  }) => {
    const range = header.animations[clip];
    if (!range || range.count < 1 || usedIds.has(id) || start >= range.count) return;
    const validGroups = Array.isArray(addedGroups)
      ? addedGroups.filter(g => Number.isInteger(g) && g > 0 && availableGroups.has(g))
      : [];
    if (requiresGroups && !validGroups.length) return;

    let resolvedOverlay = null;
    if (overlay && Number.isInteger(overlay.clip)) {
      const ovRange = header.animations[overlay.clip];
      const ovStart = Math.max(0, overlay.start ?? 0);
      if (ovRange && ovRange.count > ovStart + 1) {
        const ovEnd = overlay.end !== undefined
          ? Math.max(ovStart + 1, Math.min(ovRange.count, overlay.end))
          : ovRange.count;
        resolvedOverlay = Object.freeze({
          clip: overlay.clip,
          ...(ovStart > 0 ? { start: ovStart } : {}),
          ...(ovEnd < ovRange.count ? { end: ovEnd } : {}),
        });
      }
    }

    const clampedStart = Math.max(0, Math.min(range.count - 1, start));
    const clampedEnd = end !== undefined ? Math.max(clampedStart + 1, Math.min(range.count, end)) : undefined;
    usedIds.add(id);
    presets.push(Object.freeze({
      id,
      label,
      clip,
      ...(clampedStart > 0 || clampedEnd !== undefined ? { start: clampedStart } : {}),
      ...(clampedEnd !== undefined ? { end: clampedEnd } : {}),
      ...(inPlace ? { inPlace: true } : {}),
      ...(validGroups.length ? { addedGroups: Object.freeze(validGroups) } : {}),
      ...(resolvedOverlay ? { overlay: resolvedOverlay } : {}),
    }));
  };

  const defaultClip = Number.isInteger(manifestCreature?.animation) && header.animations[manifestCreature.animation]?.count > 0
    ? manifestCreature.animation
    : header.animations.findIndex(r => r.count > 0);
  if (defaultClip >= 0) {
    addPreset({ id: "idle", label: "Idle", clip: defaultClip });
  }

  const creatureCode = String(creatureEntry?.code ?? "").toUpperCase();
  const signatureList = CREATURE_SIGNATURE_PRESETS[creatureCode] ?? [];
  for (const signature of signatureList) {
    addPreset(signature);
  }

  const info = adultModel?.getInfo;
  if (info && info.count > 0) {
    const hit = findClipForGlobalFrame(header, info.first);
    const sameAsStandardWalk = hit && hit.clip === 97 && hit.frame === 10 && Math.min(hit.count, hit.frame + info.count) === 30 &&
      header.animations[97]?.count >= 30;
    if (hit && !sameAsStandardWalk && !(hit.clip === defaultClip && hit.frame === 0 && hit.count <= info.count)) {
      addPreset({
        id: "showcase",
        label: "Showcase",
        clip: hit.clip,
        start: hit.frame,
        end: Math.min(hit.count, hit.frame + info.count),
        inPlace: Boolean(info.center),
      });
    }
  }

  if (creatureEntry?.animationOverrides?.clips) {
    for (const idText of Object.keys(creatureEntry.animationOverrides.clips).sort((a, b) => Number(a) - Number(b))) {
      const clip = Number(idText);
      if (header.animations[clip]?.count > 0 && !presets.some(p => p.clip === clip && !p.overlay)) {
        addPreset({
          id: `special-${clip}`,
          label: `${creatureEntry.name} special (${clip})`,
          clip,
        });
      }
    }
  }

  for (const candidate of CURATED_ODDBALLZ_CLIPS) {
    const range = header.animations[candidate.clip];
    if (!range || range.count < 1) continue;
    if (candidate.start !== undefined && candidate.start >= range.count) continue;
    if (presets.some(p => !p.addedGroups && !p.overlay && p.clip === candidate.clip && (p.start ?? 0) === (candidate.start ?? 0))) {
      continue;
    }
    addPreset(candidate);
  }

  if (presets.length < 3) {
    for (let clip = 0; clip < header.animations.length && presets.length < 4; clip++) {
      if (header.animations[clip].count > 0 && !presets.some(p => p.clip === clip)) {
        addPreset({ id: `clip-${clip}`, label: `Clip ${clip}`, clip });
      }
    }
  }

  return Object.freeze(presets);
}

function computeOddballzStandingLoops(header, getClipBytes, model, defaultClip) {
  const count = header.balls;
  const { chest, butt } = model.keyBalls;
  const hasTorso = chest >= 0 && chest < count && butt >= 0 && butt < count;

  const readFrames = clip => {
    try {
      const bytes = getClipBytes(clip);
      return bytes ? readOddballzBallzFrames(bytes, header, clip) : null;
    } catch {
      return null;
    }
  };

  const stanceClip = Number.isInteger(defaultClip) && header.animations[defaultClip]?.count > 0
    ? defaultClip
    : header.animations.findIndex(r => r.count > 0);
  const stanceFrames = stanceClip >= 0 ? readFrames(stanceClip) : null;
  if (!stanceFrames?.length) return new Set();
  const stance = stanceFrames[0].positions;

  const activeBalls = [];
  for (let i = 0; i < count; i++) {
    if (!model.omitted[i]) activeBalls.push(i);
  }
  const sampleBalls = activeBalls.length ? activeBalls : Array.from({ length: count }, (_, i) => i);

  const meanDist = (a, b) => {
    let sum = 0;
    for (const i of sampleBalls) {
      const j = i * 3;
      sum += Math.hypot(a[j] - b[j], a[j + 1] - b[j + 1], a[j + 2] - b[j + 2]);
    }
    return sum / sampleBalls.length;
  };

  const torsoCenter = pos => {
    if (hasTorso) {
      return [
        (pos[chest * 3] + pos[butt * 3]) / 2,
        (pos[chest * 3 + 1] + pos[butt * 3 + 1]) / 2,
        (pos[chest * 3 + 2] + pos[butt * 3 + 2]) / 2,
      ];
    }
    let sx = 0, sy = 0, sz = 0;
    for (const i of sampleBalls) {
      sx += pos[i * 3];
      sy += pos[i * 3 + 1];
      sz += pos[i * 3 + 2];
    }
    return [sx / sampleBalls.length, sy / sampleBalls.length, sz / sampleBalls.length];
  };

  const loops = new Set();
  for (let clip = 0; clip < header.animations.length; clip++) {
    const len = header.animations[clip].count;
    if (len < 4 || len > 96) continue;
    const frames = clip === stanceClip ? stanceFrames : readFrames(clip);
    if (!frames || frames.length < 2) continue;
    const first = frames[0].positions;
    const last = frames[frames.length - 1].positions;
    if (meanDist(first, last) > 16) continue;
    if (meanDist(first, stance) > 22 || meanDist(last, stance) > 22) continue;

    const origin = torsoCenter(first);
    let maxTravel = 0;
    let maxMotion = 0;
    for (let f = 1; f < frames.length; f++) {
      const pos = frames[f].positions;
      const center = torsoCenter(pos);
      const travel = Math.hypot(center[0] - origin[0], center[2] - origin[2]);
      if (travel > maxTravel) maxTravel = travel;
      const motion = meanDist(pos, first);
      if (motion > maxMotion) maxMotion = motion;
    }
    if (maxTravel <= 32 && (maxMotion >= 1.5 || clip === stanceClip)) {
      loops.add(clip);
    }
  }
  return loops;
}

function computeShotsBounds(shots) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const shot of shots) {
    left = Math.min(left, shot.origin.x);
    top = Math.min(top, shot.origin.y);
    right = Math.max(right, shot.origin.x + shot.width);
    bottom = Math.max(bottom, shot.origin.y + shot.height);
  }
  if (!Number.isFinite(left)) return { left: 0, top: 0, right: 1, bottom: 1 };
  return { left, top, right, bottom };
}

function finalizeSessionRender(session, shots, schedule, notices, options = {}) {
  const bounds = computeShotsBounds(shots);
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
  session.lastRender = rawResult;
  if (options.raw === false) {
    const background = options.background ?? "transparent";
    const composited = compositeGifFrames(shots, {
      background,
      color: options.color ?? "#d3e7ff",
      shadow: Boolean(options.shadow),
    });
    return {
      ...rawResult,
      width: composited.width,
      height: composited.height,
      frames: composited.frames,
      transparent: background !== "solid",
    };
  }
  return rawResult;
}

function frameHorizontalAnchor(frame, ballz, model) {
  const { chest, butt } = model.keyBalls;
  const p = frame.positions;
  if (chest >= 0 && chest < ballz.balls && butt >= 0 && butt < ballz.balls) {
    return [(p[chest * 3] + p[butt * 3]) / 2, (p[chest * 3 + 2] + p[butt * 3 + 2]) / 2];
  }
  let sx = 0, sz = 0, n = 0;
  for (let i = 0; i < ballz.balls; i++) {
    if (model.omitted[i]) continue;
    sx += p[i * 3];
    sz += p[i * 3 + 2];
    n++;
  }
  if (!n) return [p[0] ?? 0, p[2] ?? 0];
  return [sx / n, sz / n];
}

function shiftFrameHorizontal(frame, balls, dx, dz) {
  if (dx === 0 && dz === 0) return frame;
  const positions = Int16Array.from(frame.positions);
  for (let i = 0; i < balls; i++) {
    positions[i * 3] = s16(positions[i * 3] + dx);
    positions[i * 3 + 2] = s16(positions[i * 3 + 2] + dz);
  }
  return { ...frame, positions };
}

function createBallzActorSession({
  petId,
  kind,
  name,
  species,
  breedName,
  skeletonKey = kind === "creature" ? "ODD" : "",
  creatureCode = "",
  header,
  getClipBytes,
  baseModel,
  resolveBodyState = null,
  supportsBody = false,
  bodyFeatures = null,
  bodyDefaults = null,
  textures,
  art,
  headShot,
  presets,
  defaultClip,
  ballzTilt = -7,
  zScaleOffset = 0,
  paintOverride = null,
  seed = ODDBALLZ_FUZZ_SEED,
  notices = [],
  requestedPalette = "",
  customPaletteRgb = null,
  customTextures = null,
  excludedStems = null,
  resolveCustomTexture = () => null,
  getCustomTextureVersion = () => 0,
  resolvePaletteRecord = () => null,
  toyId = "",
  getConnectedToySession = null,
}) {
  const perActorTextures = customTextures instanceof Map ? customTextures : new Map();
  const excludedSet = excludedStems instanceof Set ? excludedStems : new Set();
  const modelTextureStems = (baseModel.textureList ?? [])
    .map(entry => (entry?.name ? stemOfPath(entry.name) : ""))
    .filter(Boolean);
  const textureNames = Object.freeze([...new Set(modelTextureStems)].sort());

  const defaultDisplayRgb = customPaletteRgb instanceof Uint8Array && customPaletteRgb.length >= 768
    ? customPaletteRgb
    : art.rgb;
  let activeTextureRgb = defaultDisplayRgb;
  let lastAppliedCoatPaletteRgb = null;
  let lastConnectedToySession = null;

  let cachedTextureVersion = getCustomTextureVersion();
  const decodedOverrideCache = new Map();

  function resolveEffectiveDefaultRgb() {
    if (customPaletteRgb instanceof Uint8Array && customPaletteRgb.length >= 768) {
      return customPaletteRgb;
    }
    if (requestedPalette) {
      const rec = resolvePaletteRecord(requestedPalette);
      if (rec?.oddballzRgb instanceof Uint8Array && rec.oddballzRgb.length >= 768) {
        return rec.oddballzRgb;
      }
    }
    return art.rgb;
  }

  function resolveCustomTextureRecordForStem(stem) {
    if (!stem) return null;
    const upper = stem.toUpperCase();
    if (perActorTextures.has(upper)) {
      return { bytes: perActorTextures.get(upper), source: "uploaded" };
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

  function resolveCustomPixelsForStem(stem) {
    const rec = resolveCustomTextureRecordForStem(stem);
    if (!rec?.bytes) return null;
    const upper = stem.toUpperCase();
    const cached = decodedOverrideCache.get(upper);
    if (cached && cached.bytes === rec.bytes && cached.rgb === activeTextureRgb) return cached.pixels;
    const pixels = decodeCustomOddballzTexture(rec.bytes, art, activeTextureRgb);
    decodedOverrideCache.set(upper, { bytes: rec.bytes, rgb: activeTextureRgb, pixels });
    return pixels;
  }

  function resolveTextureForSlot(index) {
    const name = baseModel.textureList?.[index]?.name;
    const stem = name ? stemOfPath(name) : "";
    if (stem) {
      const override = resolveCustomPixelsForStem(stem);
      if (override) return override;
    }
    return typeof textures === "function" ? textures(index) : null;
  }

  function buildActivePaintPatterns() {
    const basePatterns = art.paintPatterns ?? [];
    const stems = art.patternStems ?? [];
    if (!basePatterns.length) return [];
    return basePatterns.map((entry, idx) => {
      const stem = stems[idx];
      const override = stem ? resolveCustomPixelsForStem(stem) : null;
      return override ? { ...entry, pixels: override } : entry;
    });
  }

  function currentTextureDetails() {
    const itemSource = kind === "toy" ? "toy" : "appearance";
    const rows = [];
    for (let i = 0; i < (baseModel.textureList?.length ?? 0); i++) {
      const rawPath = baseModel.textureList[i]?.name;
      if (!rawPath) continue;
      const stem = stemOfPath(rawPath);
      if (!stem) continue;
      const customRec = resolveCustomTextureRecordForStem(stem);
      const customPixels = customRec ? resolveCustomPixelsForStem(stem) : null;
      const bundledPixels = typeof textures === "function" ? textures(i) : null;
      let status = "missing";
      if (customPixels) status = customRec.source;
      else if (bundledPixels) status = "bundled";
      rows.push({ stem, rawPath, status, source: itemSource });
    }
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

  function currentMissingTextures() {
    return currentTextureDetails()
      .filter(d => d.status === "missing")
      .map(d => d.stem);
  }

  function currentTextureNames() {
    const set = new Set(textureNames);
    if (lastConnectedToySession?.textureNames) {
      for (const stem of lastConnectedToySession.textureNames) set.add(stem);
    }
    return [...set].sort();
  }

  function computeNotices() {
    const out = [...notices];
    if (requestedPalette) {
      const satisfied = Boolean(
        customPaletteRgb ||
        lastAppliedCoatPaletteRgb ||
        resolvePaletteRecord(requestedPalette),
      );
      if (!satisfied) {
        const palMsg = formatMissingPaletteNotice({
          game: "oddballz",
          paletteName: requestedPalette,
          kind,
        });
        if (palMsg && !out.includes(palMsg)) out.push(palMsg);
      }
    }
    const texMsg = formatMissingTexturesNotice({
      game: "oddballz",
      kind,
      details: currentTextureDetails(),
    });
    if (texMsg && !out.includes(texMsg)) out.push(texMsg);
    return out;
  }

  function syncAvailableModelTextures(model, ballz, originalTextures) {
    const total = ballz.balls + model.added.length;
    for (let i = 0; i < total; i++) {
      const n = originalTextures[i];
      if (n >= 0 && n < model.textureList.length && model.textureList[n]?.name && resolveTextureForSlot(n)) {
        model.textures[i] = n;
      } else {
        model.textures[i] = -1;
      }
    }
  }
  function applyInitialPaintOverride(model, ballz, scene) {
    if (paintOverride === null) return;
    if (paintOverride.mode === "ramp") {
      const being = { model, ballz, scene };
      for (const i of paintableBalls(ballz, model)) {
        paintOddballzBall(being, i, paintOverride.selector);
      }
      remapOddballzSpeckles(model);
    } else if (paintOverride.mode === "colour") {
      const { eyes, irises, keyBalls } = model;
      for (const i of paintableBalls(ballz, model)) {
        if (eyes.includes(i) || irises.includes(i) || i === keyBalls.nose || i === keyBalls.nostril1 || i === keyBalls.nostril2) {
          continue;
        }
        model.colours[i] = s16(paintOverride.colour);
        ballz.paintFlags[i] = 1;
      }
      remapOddballzSpeckles(model);
    }
  }

  function applyActorBodyPaint(actor, rawPaint) {
    const { model, ballz, scene } = actor;
    const areas = rawPaint?.areas;
    const entries = areas && typeof areas === "object"
      ? Object.entries(areas).filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== "default")
      : [];
    const shift = Boolean(rawPaint?.shift);
    const paintKey = entries.length
      ? `${shift ? 1 : 0}|${entries.map(([k, v]) => `${k}:${v}`).sort().join(",")}`
      : "";
    if (actor.appliedPaintKey === paintKey) return;

    resetOddballzPaint(ballz, model, scene);
    applyInitialPaintOverride(model, ballz, scene);

    if (entries.length) {
      const maxSelector = ODDBALLZ_RAMPS.count + (scene.paintPatterns?.length ?? 0);
      const areaSelectors = new Map();
      for (const [areaKey, rawVal] of entries) {
        const areaId = Number(areaKey);
        const selector = Number(rawVal);
        if (!Number.isInteger(areaId) || areaId < 0) continue;
        if (!Number.isInteger(selector) || selector < 0 || selector >= maxSelector) continue;
        areaSelectors.set(areaId, selector);
      }
      if (areaSelectors.size) {
        const being = { model, ballz, scene };
        const worldCtx = { scene, shell: { shift } };
        for (const i of paintableBalls(ballz, model)) {
          const area = model.areas[i];
          if (areaSelectors.has(area)) {
            paintOddballzBall(being, i, areaSelectors.get(area), worldCtx);
          }
        }
        remapOddballzSpeckles(model);
      }
    }
    actor.appliedPaintKey = paintKey;
  }

  function prepareActorState(sourceModel, activeZScale) {
    const model = structuredClone(sourceModel);
    const ballz = createOddballzBallz(header, model);
    const originalTextures = Int16Array.from(model.textures);
    ballz.tilt = ballzTilt;
    activeTextureRgb = resolveEffectiveDefaultRgb();
    syncAvailableModelTextures(model, ballz, originalTextures);
    const scene = {
      tables: art.tables,
      index: art.colours.index,
      textures: resolveTextureForSlot,
      paintPatterns: buildActivePaintPatterns(),
    };
    realizeOddballzMaterials(ballz, model, scene);
    applyInitialPaintOverride(model, ballz, scene);

    const shapedClips = new Map();
    function ensureShapedClip(clip) {
      if (!Number.isInteger(clip) || !header.animations[clip] || header.animations[clip].count < 1) {
        throw RangeError(`Oddballz clip ${clip} is not available.`);
      }
      let shaped = shapedClips.get(clip);
      if (!shaped) {
        const decoded = readOddballzBallzFrames(getClipBytes(clip), header, clip);
        shapeOddballzFrames(decoded, ballz, model);
        shaped = decoded;
        shapedClips.set(clip, shaped);
      }
      return shaped;
    }

    return {
      model,
      ballz,
      originalTextures,
      scene,
      shapedClips,
      ensureShapedClip,
      zScaleOffset: activeZScale,
      appliedPaintKey: "",
      appliedTextureVersion: cachedTextureVersion,
      appliedTextureRgb: activeTextureRgb,
    };
  }

  const defaultState = prepareActorState(baseModel, zScaleOffset);
  let cachedBodyKey = null;
  let cachedBodyState = null;

  function activeActorState(rawBody) {
    if (!resolveBodyState || !rawBody) return defaultState;
    const resolved = resolveBodyState(rawBody);
    if (resolved.isDefault) return defaultState;
    if (cachedBodyKey === resolved.key && cachedBodyState) return cachedBodyState;
    cachedBodyKey = resolved.key;
    cachedBodyState = prepareActorState(resolved.model, resolved.zScaleOffset);
    return cachedBodyState;
  }

  const clips = Object.freeze(
    header.animations
      .map((range, clip) => {
        if (range.count <= 0) return null;
        const label = animationClipLabel("oddballz", skeletonKey, clip, { creatureCode });
        return Object.freeze(label
          ? { clip, frames: range.count, first: range.first, label }
          : { clip, frames: range.count, first: range.first });
      })
      .filter(Boolean),
  );

  let standingSet = null;

  const paintConfig = kind === "creature"
    ? inspectOddballzPaintConfig(defaultState.model, header.balls, resolveEffectiveDefaultRgb(), art.patternStems ?? [])
    : null;

  const supportsHex = kind === "creature" || textureNames.length > 0;
  const hexCapabilities = kind === "creature"
    ? ODDBALLZ_HEX_CAPABILITIES
    : (textureNames.length > 0 ? ODDBALLZ_TOY_HEX_CAPABILITIES : null);

  const session = {
    petId,
    game: "oddballz",
    kind,
    ...(toyId ? { toyId } : {}),
    is3d: true,
    supportsHex,
    ...(hexCapabilities ? { hexCapabilities } : {}),
    supportsClothes: false,
    supportsBody,
    bodyFeatures,
    bodyDefaults,
    supportsPaint: Boolean(paintConfig?.parts?.length),
    paintConfig,
    supportsItemPalette: kind === "toy",
    equippedClothes: "",
    name,
    species,
    breedName,
    headShot,
    presets,
    clips,
    lastRender: null,
    get notices() {
      return computeNotices();
    },
    get textureNames() {
      return currentTextureNames();
    },
    get missingTextures() {
      return currentMissingTextures();
    },
    get textureDetails() {
      return currentTextureDetails();
    },
    standingLoops() {
      if (kind !== "creature") return new Set();
      if (!standingSet) {
        standingSet = computeOddballzStandingLoops(header, getClipBytes, defaultState.model, defaultClip);
      }
      return standingSet;
    },
    async render(options = {}) {
      const nextTextureVersion = getCustomTextureVersion();
      if (nextTextureVersion !== cachedTextureVersion) {
        cachedTextureVersion = nextTextureVersion;
        decodedOverrideCache.clear();
      }
      lastAppliedCoatPaletteRgb =
        kind === "creature" && options.coatPaletteRgb instanceof Uint8Array && options.coatPaletteRgb.length >= 768
          ? options.coatPaletteRgb
          : null;
      const rgb = kind === "toy" && options.itemPaletteRgb instanceof Uint8Array && options.itemPaletteRgb.length >= 768
        ? options.itemPaletteRgb
        : lastAppliedCoatPaletteRgb ?? resolveEffectiveDefaultRgb();
      activeTextureRgb = rgb;

      const actor = activeActorState(options.body ?? null);
      if (actor.appliedTextureVersion !== cachedTextureVersion || actor.appliedTextureRgb !== rgb) {
        syncAvailableModelTextures(actor.model, actor.ballz, actor.originalTextures);
        actor.scene.paintPatterns = buildActivePaintPatterns();
        realizeOddballzMaterials(actor.ballz, actor.model, actor.scene);
        if (actor.appliedPaintKey !== "") actor.appliedPaintKey = "__stale__";
        actor.appliedTextureVersion = cachedTextureVersion;
        actor.appliedTextureRgb = rgb;
      }
      if (kind === "creature") {
        applyActorBodyPaint(actor, options.bodyPaint ?? null);
      }
      const { model, ballz, scene, zScaleOffset: activeZScale } = actor;
      const totalSlots = ballz.balls + ballz.added;
      const canOrientEyelids = () =>
        model.eyes[0] >= 0 &&
        model.eyes[0] < totalSlots &&
        model.eyes[1] >= 0 &&
        model.eyes[1] < totalSlots &&
        model.keyBalls.nose >= 0 &&
        model.keyBalls.nose < totalSlots;

      const matchedPreset = typeof options.presetId === "string" && options.presetId
        ? presets.find(p => p.id === options.presetId) ?? null
        : null;
      const fallbackClip = matchedPreset?.clip ?? presets[0]?.clip ?? clips[0]?.clip ?? 0;
      const clipId = Number.isInteger(options.clip) ? options.clip : fallbackClip;
      const frames = actor.ensureShapedClip(clipId);

      const activeAddedGroups = Array.isArray(options.addedGroups)
        ? options.addedGroups
        : (matchedPreset?.addedGroups ?? []);
      const rawOverlay = options.overlay !== undefined ? options.overlay : (matchedPreset?.overlay ?? null);
      let overlayFrames = null;
      let overlayStart = 0;
      let overlaySpan = 0;
      if (rawOverlay && Number.isInteger(rawOverlay.clip) && header.animations[rawOverlay.clip]?.count > 0) {
        const shapedOverlay = actor.ensureShapedClip(rawOverlay.clip);
        const ovStart = Math.max(0, Math.min(shapedOverlay.length - 1, Math.trunc(rawOverlay.start ?? 0)));
        const ovEnd = rawOverlay.end !== undefined
          ? Math.max(ovStart + 1, Math.min(shapedOverlay.length, Math.trunc(rawOverlay.end)))
          : shapedOverlay.length;
        if (ovEnd - ovStart > 1) {
          overlayFrames = shapedOverlay;
          overlayStart = ovStart;
          overlaySpan = ovEnd - ovStart;
        }
      }

      const {
        start = matchedPreset?.start ?? 0,
        end = matchedPreset?.end ?? frames.length,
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
        maxFrames = IMAGE_LIMITS.maxFrames,
        maxSide = IMAGE_LIMITS.maxSide,
        pixelBudget = IMAGE_LIMITS.pixelBudget,
      } = options;

      const clampInt = (v, min, max, fallback) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
      };
      const isPortrait = view === "portrait";
      const preset = VIEW_PRESETS[view] ?? null;
      const baseYaw = yaw !== null && yaw !== undefined ? yaw : (isPortrait ? headShot.actorRotation.yaw : (preset?.yaw ?? 0));
      const basePitch = pitch !== null && pitch !== undefined ? pitch : (isPortrait ? headShot.actorRotation.pitch : (preset?.pitch ?? 0));
      const baseRoll = roll !== null && roll !== undefined ? roll : (isPortrait ? headShot.actorRotation.roll : (preset?.roll ?? 0));
      ballz.tilt = tilt !== null && tilt !== undefined ? clampAngle(tilt) : ballzTilt;

      const schedule = buildFrameSchedule({
        clipFrames: frames.length,
        start,
        end,
        motion,
        baseYaw,
        pitch: basePitch,
        roll: baseRoll,
        maxFrames,
      });

      const baseEyes = customEyelids && typeof customEyelids === "object"
        ? {
          leftClosure: clampInt(customEyelids.leftClosure, 0, 100, 20),
          rightClosure: clampInt(customEyelids.rightClosure, 0, 100, 20),
          leftSlant: clampInt(customEyelids.leftSlant, -128, 128, 10),
          rightSlant: clampInt(customEyelids.rightSlant, -128, 128, 10),
        }
        : expression === "portrait"
          ? (isPortrait ? headShot.eyelids : eyelidExpressionTargets(NEUTRAL_EYES, "normal"))
          : eyelidExpressionTargets(NEUTRAL_EYES, expression);
      const isFullyClosed = customEyelids
        ? (baseEyes.leftClosure >= 100 && baseEyes.rightClosure >= 100)
        : expression === "closed";
      const eyelidFrames = blink && !isFullyClosed && schedule.steps.length >= 6 && schedule.steps.length <= 256
        ? blinkTrace(baseEyes, schedule.steps.length, {
          initialCountdown: Math.floor(schedule.steps.length / 2),
          closeSample: 0,
          reopenSample: 0,
        }).map(row => row.eyes)
        : null;

      const shiftedFrames = new Map();
      if (inPlace) {
        const [originX, originZ] = frameHorizontalAnchor(frames[schedule.start], ballz, model);
        for (let f = schedule.start; f < schedule.end; f++) {
          const [cx, cz] = frameHorizontalAnchor(frames[f], ballz, model);
          const dx = Math.round(originX - cx);
          const dz = Math.round(originZ - cz);
          shiftedFrames.set(f, shiftFrameHorizontal(frames[f], ballz.balls, dx, dz));
        }
      }

      const headAngles = model.keyBalls.neck >= 0
        ? (Array.isArray(customHeadRotation) && customHeadRotation.length === 3
          ? customHeadRotation.map(v => clampAngle(Math.round(Number(v) || 0)))
          : (isPortrait ? headShot.headRotation : [0, 0, 0]))
        : [0, 0, 0];
      const lookMode = customGaze && typeof customGaze === "object" && [0, 1, 2].includes(customGaze.mode)
        ? customGaze.mode
        : 0;
      const lookOffset = lookMode === 1
        ? [clampInt(customGaze.x, -128, 128, 0), clampInt(customGaze.y, -128, 128, 0)]
        : [0, 0];
      const eyelidsSupported = canOrientEyelids();
      const drawRandom = createOddballzRandom(seed);
      const drawState = createOddballzDrawState(drawRandom);
      drawState.eyelidMemory = { angle: 0 };

      for (let g = 1; g < model.groupCount; g++) {
        if (ballz.groups[g] > 0) setOddballzAddedGroup(ballz, model, drawState, g, 0);
      }
      for (const g of activeAddedGroups) {
        if (Number.isInteger(g) && g > 0 && g < 256) {
          setOddballzAddedGroup(ballz, model, drawState, g, 100);
        }
      }

      const connSpec = kind === "creature" && options.connectedToy && typeof getConnectedToySession === "function"
        ? normalizeConnectedToySpec(options.connectedToy, "oddballz")
        : null;
      const connToySession = connSpec ? await getConnectedToySession(connSpec.toyId) : null;
      lastConnectedToySession = connToySession && connToySession.is3d ? connToySession : null;
      const baseAutoSocket = connSpec && connToySession && connSpec.socket === "auto"
        ? resolveAutoToySocket({
          game: "oddballz",
          species: "oddballz",
          clipId,
          toyId: connSpec.toyId,
          toyLabel: connToySession.name,
        })
        : (connSpec?.socket ?? null);

      const shots = [];
      for (let stepIndex = 0; stepIndex < schedule.steps.length; stepIndex++) {
        const step = schedule.steps[stepIndex];
        let sourceFrame = inPlace ? (shiftedFrames.get(step.frame) ?? frames[step.frame]) : frames[step.frame];
        if (overlayFrames) {
          const ovIndex = overlayStart + (stepIndex % overlaySpan);
          if (ovIndex !== overlayStart) {
            sourceFrame = blendOddballzFrames(
              sourceFrame,
              overlayFrames[overlayStart],
              overlayFrames[ovIndex],
              ballz.balls,
              model,
            );
          }
        }
        const activePan = clampAngle(wrapTurn(step.yaw));
        const activeTilt = clampAngle(step.pitch);
        const activeRoll = clampAngle(step.roll);
        const pose = poseOddballzFrame(sourceFrame, ballz, model, {
          scale: model.scale,
          axes: { x: 0, y: 0, z: activeZScale },
          ballScale: model.ballScale,
          pan: activePan,
          tilt: activeTilt,
          roll: activeRoll,
          head: headAngles,
          shape: null,
          margin: 0,
          eyeGrowth: [0, 0],
          areaGrowth: null,
        });

        const poseW = pose.bounds.right - pose.bounds.left;
        const poseH = pose.bounds.bottom - pose.bounds.top;
        if (poseW <= 0 || poseH <= 0) {
          throw Error("This Oddballz frame has no visible balls.");
        }
        if (poseW > maxSide || poseH > maxSide) {
          throw Object.assign(
            RangeError(`The Oddballz actor exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`),
            { code: "limits" },
          );
        }

        // Resolve per-frame Oddballz connected toy socket, including Clip 6 ("Eat Food From Paws")
        // paws (frames 0..10) -> mouth (frames 11..17) -> swallowed (frames 18+) transition in Auto mode.
        let frameSocket = baseAutoSocket;
        if (connSpec?.socket === "auto" && clipId === 6) {
          frameSocket = step.frame < 11 ? "paws" : (step.frame < 18 ? "mouth" : "hidden");
        }
        let connFrame = null;
        if (connToySession && connSpec && frameSocket && frameSocket !== "hidden") {
          const rawToy = await connToySession.renderConnectedFrame({
            stepIndex,
            clip: connSpec.clip,
            socket: frameSocket,
            creaturePose: pose,
            creaturePan: activePan,
            creatureTilt: activeTilt,
            creatureRoll: activeRoll,
            itemPaletteRgb: options.connectedToyPaletteRgb ?? null,
          });
          const toyLayer = transformConnectedToySprite(rawToy, connSpec);
          if (toyLayer) {
            let attachedBall = 66;
            let anchorBall = 66;
            let preDraw = false;
            if (frameSocket === "mouth") {
              attachedBall = 7;
              anchorBall = 7;
            } else if (frameSocket === "suckle") {
              attachedBall = 65;
              anchorBall = model.keyBalls.tongue1 >= 0 ? model.keyBalls.tongue1 : 65;
            } else if (frameSocket === "hand-right") {
              attachedBall = 23;
              anchorBall = 23;
            } else if (frameSocket === "hand-left") {
              attachedBall = 22;
              anchorBall = 22;
            } else if (frameSocket === "ride") {
              attachedBall = -1;
              anchorBall = 66;
              preDraw = true;
            } else if (frameSocket === "floor-behind") {
              attachedBall = -1;
              anchorBall = model.keyBalls.chest >= 0 ? model.keyBalls.chest : 6;
              preDraw = true;
            }
            const safeAnchor = Math.min(Math.max(0, anchorBall), Math.floor(pose.positions.length / 3) - 1);
            const toyPoseLeft = Math.round(pose.positions[3 * safeAnchor] - toyLayer.grabX + connSpec.offsetX);
            const toyPoseTop = Math.round(pose.positions[3 * safeAnchor + 1] - toyLayer.grabY + connSpec.offsetY);
            connFrame = {
              layer: toyLayer,
              socket: frameSocket,
              attachedBall,
              preDraw,
              toyPoseLeft,
              toyPoseTop,
            };
          }
        }

        const drawBounds = connFrame
          ? {
            left: Math.min(pose.bounds.left, connFrame.toyPoseLeft),
            top: Math.min(pose.bounds.top, connFrame.toyPoseTop),
            right: Math.max(pose.bounds.right, connFrame.toyPoseLeft + connFrame.layer.width),
            bottom: Math.max(pose.bounds.bottom, connFrame.toyPoseTop + connFrame.layer.height),
          }
          : pose.bounds;
        const drawW = drawBounds.right - drawBounds.left;
        const drawH = drawBounds.bottom - drawBounds.top;
        if (drawW > maxSide || drawH > maxSide) {
          throw Object.assign(
            RangeError(`The Oddballz actor exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`),
            { code: "limits" },
          );
        }

        const eyes = eyelidFrames ? eyelidFrames[stepIndex] : baseEyes;
        const eyeWiden = expression === "wide" ? 3 : 0;
        const drawWords = {
          margin: 0,
          eyeWiden: customEyelids ? 0 : eyeWiden,
          eyelids: eyelidsSupported
            ? [Math.round(eyes.leftClosure), Math.round(eyes.rightClosure)]
            : [0, 0],
          eyelidTilts: eyelidsSupported
            ? [Math.round(eyes.leftSlant), Math.round(eyes.rightSlant)]
            : [0, 0],
          lookMode,
          look: lookOffset,
        };

        const snapshotOrder = drawState.order.slice();
        const snapshotShade = drawState.shade.slice();
        const snapshotDepth = drawState.depth.slice();
        const snapshotFull = drawState.full;
        const snapshotWhisker = drawState.whiskerPhase;
        const snapshotRandomState = drawState.random.state;
        const snapshotEyelidAngle = drawState.eyelidMemory.angle;

        const drawOnce = margin => {
          const surfaceW = drawW + margin * 2;
          const surfaceH = drawH + margin * 2;
          if (surfaceW * surfaceH > pixelBudget) {
            throw Object.assign(RangeError("This Oddballz frame exceeds the pixel budget."), { code: "limits" });
          }
          const surface = {
            width: surfaceW,
            height: surfaceH,
            pixels: new Uint16Array(surfaceW * surfaceH).fill(TRANSPARENT_SENTINEL),
          };
          const rgba = new Uint8ClampedArray(surfaceW * surfaceH * 4);
          const flushSurfaceToRgba = () => {
            const indexed = surface.pixels;
            for (let i = 0; i < indexed.length; i++) {
              const paletteIndex = indexed[i];
              if (paletteIndex >= TRANSPARENT_SENTINEL) continue;
              const c = paletteIndex * 3;
              const d = i * 4;
              rgba[d] = rgb[c];
              rgba[d + 1] = rgb[c + 1];
              rgba[d + 2] = rgb[c + 2];
              rgba[d + 3] = 255;
              indexed[i] = TRANSPARENT_SENTINEL;
            }
          };

          const dstX = connFrame ? margin + (connFrame.toyPoseLeft - drawBounds.left) : 0;
          const dstY = connFrame ? margin + (connFrame.toyPoseTop - drawBounds.top) : 0;
          if (connFrame?.preDraw) {
            blitRgbaOver(
              rgba,
              surfaceW,
              surfaceH,
              connFrame.layer.data,
              connFrame.layer.width,
              connFrame.layer.height,
              dstX,
              dstY,
            );
          }

          let attachmentDrawn = Boolean(connFrame?.preDraw);
          const prevTongue = ballz.field14ea;
          if (connFrame?.socket === "suckle") {
            ballz.field14ea = 0;
          }
          try {
            drawOddballzBallzFrame(
              surface,
              scene,
              {
                pose,
                ballz,
                model,
                drawState,
                point: {
                  x: margin + (pose.bounds.left - drawBounds.left),
                  y: margin + (pose.bounds.top - drawBounds.top),
                },
                state: drawWords,
                ...(connFrame && !connFrame.preDraw
                  ? {
                    attachedBall: connFrame.attachedBall,
                    drawAttachment: () => {
                      flushSurfaceToRgba();
                      blitRgbaOver(
                        rgba,
                        surfaceW,
                        surfaceH,
                        connFrame.layer.data,
                        connFrame.layer.width,
                        connFrame.layer.height,
                        dstX,
                        dstY,
                      );
                      attachmentDrawn = true;
                    },
                  }
                  : {}),
              },
              true,
            );
          } finally {
            if (connFrame?.socket === "suckle") {
              ballz.field14ea = prevTongue;
            }
          }

          flushSurfaceToRgba();
          if (connFrame && !attachmentDrawn) {
            blitRgbaOver(
              rgba,
              surfaceW,
              surfaceH,
              connFrame.layer.data,
              connFrame.layer.width,
              connFrame.layer.height,
              dstX,
              dstY,
            );
          }

          const box = opaqueBounds(rgba, surfaceW, surfaceH);
          if (!box) throw Error("This Oddballz frame drew no pixels.");
          const clipped = box.left === 0 || box.top === 0 || box.right === surfaceW || box.bottom === surfaceH;
          if (clipped && margin < 512) {
            drawState.order.set(snapshotOrder);
            drawState.shade.set(snapshotShade);
            drawState.depth.set(snapshotDepth);
            drawState.full = snapshotFull;
            drawState.whiskerPhase = snapshotWhisker;
            drawState.random = createOddballzRandom(snapshotRandomState);
            drawState.eyelidMemory.angle = snapshotEyelidAngle;
            return drawOnce(margin < 192 ? 192 : 512);
          }

          return {
            width: box.right - box.left,
            height: box.bottom - box.top,
            rgba: cropRgba(rgba, surfaceW, box),
            origin: {
              x: Math.round(drawBounds.left - margin + box.left),
              y: Math.round(drawBounds.top - margin + box.top),
            },
            shadow: {
              cx: (pose.bounds.left + pose.bounds.right) / 2,
              cy: pose.bounds.bottom - 5,
              rx: Math.max(16, (poseW - 10) * 0.42),
              ry: 8,
            },
          };
        };

        shots.push(drawOnce(64));
      }

      return finalizeSessionRender(session, shots, schedule, computeNotices(), options);
    },
    renderConnectedFrame({
      stepIndex = 0,
      clip = null,
      socket = "paws",
      creaturePose = null,
      creaturePan = 0,
      creatureTilt = 0,
      creatureRoll = 0,
      itemPaletteRgb = null,
    } = {}) {
      const nextTextureVersion = getCustomTextureVersion();
      if (nextTextureVersion !== cachedTextureVersion) {
        cachedTextureVersion = nextTextureVersion;
        decodedOverrideCache.clear();
      }
      const activeRgb = itemPaletteRgb instanceof Uint8Array && itemPaletteRgb.length >= 768
        ? itemPaletteRgb
        : resolveEffectiveDefaultRgb();
      activeTextureRgb = activeRgb;
      const actor = defaultState;
      if (actor.appliedTextureVersion !== cachedTextureVersion || actor.appliedTextureRgb !== activeRgb) {
        syncAvailableModelTextures(actor.model, actor.ballz, actor.originalTextures);
        actor.scene.paintPatterns = buildActivePaintPatterns();
        realizeOddballzMaterials(actor.ballz, actor.model, actor.scene);
        actor.appliedTextureVersion = cachedTextureVersion;
        actor.appliedTextureRgb = activeRgb;
      }
      const { model, ballz, scene } = actor;
      const chosenClip = Number.isInteger(clip) && header.animations[clip]?.count > 0
        ? clip
        : (presets[0]?.clip ?? clips[0]?.clip ?? 0);
      const frames = actor.ensureShapedClip(chosenClip);
      const localIdx = ((Math.trunc(stepIndex) % frames.length) + frames.length) % frames.length;
      const sourceFrame = frames[localIdx];

      const isLollipop = skeletonKey === "lollipop" || String(toyId).toUpperCase() === "LOLP";
      const isSuckle = isLollipop && socket === "suckle";
      let pan = clampAngle(creaturePan);
      let tiltAngle = clampAngle(creatureTilt);
      let rollAngle = clampAngle(creatureRoll);
      let grabBall = isLollipop ? 1 : 0;

      if (isSuckle) {
        grabBall = ballz.balls > 7 ? 7 : 0;
        if (creaturePose?.positions?.length >= 3 * 67) {
          const dx = s16(creaturePose.positions[3 * 55] - creaturePose.positions[3 * 66]);
          const dy = s16(creaturePose.positions[3 * 55 + 1] - creaturePose.positions[3 * 66 + 1]);
          if (Math.abs(dx) + Math.abs(dy) > 2) {
            rollAngle = clampAngle(s16(oddballzAngleOf(dx, dy) + 64));
          } else {
            rollAngle = clampAngle(creaturePan >= 0 ? 44 : -44);
          }
        } else {
          rollAngle = clampAngle(creaturePan >= 0 ? 44 : -44);
        }
        pan = 0;
      }

      const pose = poseOddballzFrame(sourceFrame, ballz, model, {
        scale: model.scale,
        axes: { x: 0, y: 0, z: 0 },
        ballScale: model.ballScale,
        pan,
        tilt: tiltAngle,
        roll: rollAngle,
        head: [0, 0, 0],
        shape: null,
        margin: 0,
        eyeGrowth: [0, 0],
        areaGrowth: null,
      });
      const poseW = pose.bounds.right - pose.bounds.left;
      const poseH = pose.bounds.bottom - pose.bounds.top;
      if (poseW <= 0 || poseH <= 0) return null;

      const margin = 48;
      const surfaceW = poseW + margin * 2;
      const surfaceH = poseH + margin * 2;
      const surface = {
        width: surfaceW,
        height: surfaceH,
        pixels: new Uint16Array(surfaceW * surfaceH).fill(TRANSPARENT_SENTINEL),
      };
      const drawState = createOddballzDrawState(createOddballzRandom(seed));
      const savedOmitted = isSuckle ? model.drawOmitted.slice() : null;
      if (isSuckle) {
        for (let b = 2; b < Math.min(9, model.drawOmitted.length); b++) {
          model.drawOmitted[b] = 1;
        }
      }
      try {
        drawOddballzBallzFrame(
          surface,
          scene,
          {
            pose,
            ballz,
            model,
            drawState,
            point: { x: margin, y: margin },
            state: { margin: 0, eyeWiden: 0, eyelids: [0, 0], eyelidTilts: [0, 0], lookMode: 0, look: [0, 0] },
          },
          true,
        );
      } finally {
        if (savedOmitted) model.drawOmitted.set(savedOmitted);
      }

      const rgba = new Uint8ClampedArray(surfaceW * surfaceH * 4);
      const indexed = surface.pixels;
      for (let i = 0; i < indexed.length; i++) {
        const idx = indexed[i];
        if (idx >= TRANSPARENT_SENTINEL) continue;
        const c = idx * 3;
        const d = i * 4;
        rgba[d] = activeRgb[c];
        rgba[d + 1] = activeRgb[c + 1];
        rgba[d + 2] = activeRgb[c + 2];
        rgba[d + 3] = 255;
      }
      const box = opaqueBounds(rgba, surfaceW, surfaceH);
      if (!box) return null;
      const safeGrab = Math.min(Math.max(0, grabBall), Math.floor(pose.positions.length / 3) - 1);
      const gxSurface = margin - pose.bounds.left + pose.positions[3 * safeGrab];
      const gySurface = margin - pose.bounds.top + pose.positions[3 * safeGrab + 1];
      return {
        width: box.right - box.left,
        height: box.bottom - box.top,
        rgba: cropRgba(rgba, surfaceW, box),
        grabX: Math.round(gxSurface - box.left),
        grabY: Math.round(gySurface - box.top),
      };
    },
    dispose() {
      defaultState.shapedClips.clear();
      cachedBodyState?.shapedClips.clear();
      cachedBodyState = null;
      cachedBodyKey = null;
      session.lastRender = null;
    },
  };

  return session;
}

function buildFilmstripSequences(strip) {
  const frames = strip.frames;
  const hasFlagEnds = frames.some(frame => (frame.flags & 4) !== 0);
  const sequences = [];

  for (let i = 0; i < frames.length; i++) {
    const name = frames[i].name;
    if (!name) continue;
    let count = 1;
    if (hasFlagEnds) {
      for (let j = i; j < frames.length; j++) {
        if ((frames[j].flags & 4) !== 0) {
          count = j - i + 1;
          break;
        }
      }
    } else {
      let next = i + 1;
      while (next < frames.length && !frames[next].name) next++;
      count = next - i;
    }
    sequences.push({ name, start: i, count });
  }

  if (!sequences.length) {
    sequences.push({ name: "Default", start: 0, count: frames.length });
  } else if (frames.length > 1 && !(sequences.length === 1 && sequences[0].count === frames.length)) {
    sequences.push({ name: "All frames", start: 0, count: frames.length });
  }
  return sequences;
}

function pickPreferredSequenceIndex(sequences) {
  const preferred = [
    /^playloop/i,
    /^wobbles/i,
    /^idle/i,
    /^base/i,
    /^putaway/i,
    /^grabbed/i,
    /^dropped/i,
  ];
  for (const pattern of preferred) {
    const index = sequences.findIndex(seq => pattern.test(seq.name));
    if (index >= 0) return index;
  }
  return 0;
}

function renderFilmstripFrameToShot(frame, rgb, clearIndex) {
  const { width, height, stride, pixels } = frame;
  if (width <= 0 || height <= 0) {
    return {
      width: 1,
      height: 1,
      rgba: new Uint8ClampedArray(4),
      origin: { x: frame.left, y: frame.top },
      shadow: null,
    };
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * stride;
    const dstRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = pixels[srcRow + x];
      if (idx === clearIndex || idx === 253) continue;
      const c = idx * 3;
      const d = dstRow + x * 4;
      rgba[d] = rgb[c];
      rgba[d + 1] = rgb[c + 1];
      rgba[d + 2] = rgb[c + 2];
      rgba[d + 3] = 255;
    }
  }
  const box = opaqueBounds(rgba, width, height);
  if (!box) {
    return {
      width: 1,
      height: 1,
      rgba: new Uint8ClampedArray(4),
      origin: { x: frame.left, y: frame.top },
      shadow: null,
    };
  }
  return {
    width: box.right - box.left,
    height: box.bottom - box.top,
    rgba: cropRgba(rgba, width, box),
    origin: { x: frame.left + box.left, y: frame.top + box.top },
    shadow: {
      cx: frame.left + (box.left + box.right) / 2,
      cy: frame.top + box.bottom,
      rx: Math.max(10, (box.right - box.left) * 0.4),
      ry: 5,
    },
  };
}

function createFilmstripToySession({
  petId,
  toyId = "",
  label,
  strip,
  art,
  customPaletteRgb = null,
  notices = [],
}) {
  const sequences = buildFilmstripSequences(strip);
  const preferredIndex = pickPreferredSequenceIndex(sequences);
  const ordered = preferredIndex === 0
    ? sequences
    : [sequences[preferredIndex], ...sequences.filter((_, i) => i !== preferredIndex)];

  const clips = Object.freeze(
    ordered.map((seq, clip) => Object.freeze({
      clip,
      frames: seq.count,
      label: seq.name,
    })),
  );
  const presets = Object.freeze(
    ordered.map((seq, clip) => Object.freeze({
      id: `seq-${clip}`,
      label: seq.name,
      clip,
    })),
  );
  const headShot = neutralHeadShot();
  const clearIndex = art.colours.index(253);
  const defaultDisplayRgb = customPaletteRgb instanceof Uint8Array && customPaletteRgb.length >= 768
    ? customPaletteRgb
    : art.rgb;

  const session = {
    petId,
    game: "oddballz",
    kind: "toy",
    ...(toyId ? { toyId } : {}),
    is3d: false,
    supportsHex: false,
    supportsClothes: false,
    supportsItemPalette: true,
    equippedClothes: "",
    name: label,
    species: "oddballz toy",
    breedName: label,
    headShot,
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
    get textureDetails() {
      return [];
    },
    standingLoops() {
      return new Set();
    },
    async render(options = {}) {
      const clipId = Number.isInteger(options.clip) ? options.clip : 0;
      const seq = ordered[clipId];
      if (!seq) throw RangeError(`Oddballz filmstrip sequence ${clipId} is not available.`);

      const schedule = buildFrameSchedule({
        clipFrames: seq.count,
        start: options.start ?? 0,
        end: options.end ?? seq.count,
        motion: "still",
        baseYaw: 0,
        pitch: 0,
        roll: 0,
        maxFrames: options.maxFrames ?? IMAGE_LIMITS.maxFrames,
      });

      const activeRgb = options.itemPaletteRgb instanceof Uint8Array && options.itemPaletteRgb.length >= 768
        ? options.itemPaletteRgb
        : defaultDisplayRgb;
      const shots = schedule.steps.map(step => {
        const frame = strip.frames[seq.start + step.frame];
        return renderFilmstripFrameToShot(frame, activeRgb, clearIndex);
      });

      return finalizeSessionRender(session, shots, schedule, notices, options);
    },
    renderConnectedFrame({
      stepIndex = 0,
      clip = null,
      socket = "paws",
      itemPaletteRgb = null,
    } = {}) {
      let clipIdx = Number.isInteger(clip) && clip >= 0 && clip < ordered.length ? clip : -1;
      if (clipIdx < 0) {
        const patterns = socket === "ride" || socket === "floor-behind"
          ? [/^(?:playloop|eat|full|wobbles|active|base|idle)/i]
          : [/^(?:grabloop|grabbed|held|carried)/i, /^(?:playloop|wobbles|idle|base)/i];
        for (const pat of patterns) {
          const hit = ordered.findIndex(seq => pat.test(seq.name ?? ""));
          if (hit >= 0) {
            clipIdx = hit;
            break;
          }
        }
        if (clipIdx < 0) clipIdx = 0;
      }
      const seq = ordered[clipIdx] ?? ordered[0];
      const localFrame = ((Math.trunc(stepIndex) % seq.count) + seq.count) % seq.count;
      const frame = strip.frames[seq.start + localFrame];
      const activeRgb = itemPaletteRgb instanceof Uint8Array && itemPaletteRgb.length >= 768
        ? itemPaletteRgb
        : defaultDisplayRgb;
      const shot = renderFilmstripFrameToShot(frame, activeRgb, clearIndex);
      let grabY = Math.trunc(shot.height / 2);
      if (socket === "ride") grabY = Math.trunc(shot.height * 0.55);
      else if (socket === "floor-behind") grabY = Math.trunc(shot.height * 0.45);
      else if (socket === "mouth") grabY = Math.min(Math.max(0, shot.height - 1), Math.trunc(shot.height * 0.35));
      return {
        width: shot.width,
        height: shot.height,
        rgba: shot.rgba,
        grabX: Math.trunc(shot.width / 2),
        grabY,
      };
    },
    dispose() {
      session.lastRender = null;
    },
  };

  return session;
}

function tileFrameToPlaypenStage(tile, rgb, width = ODDBALLZ_STAGE_WIDTH, height = ODDBALLZ_STAGE_HEIGHT) {
  if (!tile || tile.width < 1 || tile.height < 1) {
    throw Error("Oddballz playpen background tile is empty.");
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  const tileW = tile.width;
  const tileH = tile.height;
  const stride = tile.stride;
  const pixels = tile.pixels;

  for (let y = 0; y < height; y++) {
    const ty = y % tileH;
    const srcRow = (tileH - 1 - ty) * stride;
    const dstRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = pixels[srcRow + (x % tileW)];
      const c = idx * 3;
      const d = dstRow + x * 4;
      rgba[d] = rgb[c];
      rgba[d + 1] = rgb[c + 1];
      rgba[d + 2] = rgb[c + 2];
      rgba[d + 3] = 255;
    }
  }
  return { width, height, rgba };
}

function catalogCreaturesFromManifest(manifest) {
  if (Array.isArray(manifest.hatchable) && manifest.hatchable.length) {
    return manifest.hatchable.map(entry => ({
      id: entry.code,
      code: entry.code,
      label: entry.name,
      hasLittleOne: Boolean(entry.littleOne),
      record: entry,
    }));
  }
  if (Array.isArray(manifest.eggs) && manifest.eggs.length) {
    return manifest.eggs
      .filter(egg => Boolean(manifest.files?.[`creatures/${egg.code}/lnz`]))
      .map(egg => ({
        id: egg.code,
        code: egg.code,
        label: egg.name,
        hasLittleOne: Boolean(manifest.files?.[`creatures/${egg.code}/little_one`]),
        record: {
          code: egg.code,
          name: egg.name,
          textures: [],
          ...(manifest.files?.[`creatures/${egg.code}/little_one`]
            ? { littleOne: { name: `${egg.code}.LNZ`, file: `creatures/${egg.code}/little_one` } }
            : {}),
        },
      }));
  }
  if (manifest.creature && manifest.files?.["creature/lnz"]) {
    return [{
      id: manifest.creature.code,
      code: manifest.creature.code,
      label: manifest.creature.name,
      hasLittleOne: false,
      record: { ...manifest.creature, singleKey: "creature/lnz" },
    }];
  }
  return [];
}

function catalogToysFromManifest(manifest) {
  const files = manifest.files ?? {};
  const toys = [];

  if (files["lollipop/model"] && files["lollipop/header"] && files["lollipop/animation0"]) {
    toys.push({ id: "LOLP", label: "Lollipop", is3d: true, kind: "shelf3d", owner: "lollipop" });
  }
  if (files["snow/model"] && files["snow/header"] && files["snow/animation0"]) {
    toys.push({ id: "SNOW", label: "Snowball", is3d: true, kind: "shelf3d", owner: "snow" });
  }
  if (files["food/header"] && files["food/animations"] && (files["food/lnz/GRUB1"] || files["food/lnz/GRUB"])) {
    toys.push({
      id: "GRUB",
      label: "Grub",
      is3d: true,
      kind: "food3d",
      lnzKey: files["food/lnz/GRUB1"] ? "food/lnz/GRUB1" : "food/lnz/GRUB",
    });
  }
  if (files["food/header"] && files["food/animations"] && files["food/lnz/EYE"]) {
    toys.push({
      id: "EYE",
      label: "Eyeball",
      is3d: true,
      kind: "food3d",
      lnzKey: "food/lnz/EYE",
    });
  }

  const listedFilmstrips = new Set();
  for (const [stem, label] of SHELF_FILMSTRIP_LABELS) {
    if (files[`filmstrips/${stem}.flh`] && files[`filmstrips/${stem}.flm`]) {
      listedFilmstrips.add(stem);
      toys.push({ id: stem, label, is3d: false, kind: "filmstrip", stripKey: `filmstrips/${stem}` });
    }
  }
  for (const key of Object.keys(files).sort()) {
    const match = /^filmstrips\/([A-Z0-9_]+)\.flh$/.exec(key);
    if (!match) continue;
    const stem = match[1];
    if (stem === "PLAY" || stem === "SHLF" || listedFilmstrips.has(stem)) continue;
    if (!files[`filmstrips/${stem}.flm`]) continue;
    listedFilmstrips.add(stem);
    toys.push({
      id: stem,
      label: formatTitleWords(stem),
      is3d: false,
      kind: "filmstrip",
      stripKey: `filmstrips/${stem}`,
    });
  }

  for (const egg of manifest.eggs ?? []) {
    if (files[`eggs/${egg.code}.flh`] && files[`eggs/${egg.code}.flm`]) {
      toys.push({
        id: `egg:${egg.code}`,
        label: `${egg.name} Egg`,
        is3d: false,
        kind: "filmstrip",
        stripKey: `eggs/${egg.code}`,
      });
    }
  }

  return toys;
}

function catalogPlayscenesFromManifest(manifest) {
  const files = manifest.files ?? {};
  const scenes = [];
  if (files["filmstrips/PLAY.flh"] && files["filmstrips/PLAY.flm"]) {
    scenes.push({ id: "Logo", label: "Logo" });
  }
  for (const stem of manifest.playpens ?? []) {
    if (files[`playpens/${stem}.bmp`]) {
      scenes.push({ id: stem, label: formatPlaypenLabel(stem) });
    }
  }
  return scenes;
}

function matchCreatureRecord(creatures, query) {
  if (!query) return null;
  const trimmed = String(query).trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  const lower = trimmed.toLowerCase();
  return (
    creatures.find(c => c.code.toUpperCase() === upper) ??
    creatures.find(c => c.label.toLowerCase() === lower) ??
    null
  );
}

function resolveUploadedCreature(creatures, manifest, entries, fileName) {
  for (const key of ["code", "creature", "breed", "egg"]) {
    const hit = matchCreatureRecord(creatures, entries.get(key));
    if (hit) return hit;
  }

  const lastOddball = entries.get("last oddball");
  if (lastOddball !== undefined) {
    const direct = matchCreatureRecord(creatures, lastOddball);
    if (direct) return direct;
    if (/^\d+$/.test(String(lastOddball))) {
      const idx = Number(lastOddball);
      if (idx >= 1 && idx <= creatures.length) return creatures[idx - 1];
      if (idx === 0 && creatures.length) return creatures[0];
    }
  }

  const stem = cleanFileStem(fileName);
  if (stem) {
    const exact = matchCreatureRecord(creatures, stem);
    if (exact) return exact;
    const stemLower = stem.toLowerCase();
    const byName = [...creatures]
      .sort((a, b) => b.label.length - a.label.length)
      .find(c => stemLower.includes(c.label.toLowerCase()));
    if (byName) return byName;
    const tokens = stem.split(/[^A-Za-z0-9]+/).filter(Boolean);
    for (const token of tokens) {
      const tokenHit = matchCreatureRecord(creatures, token);
      if (tokenHit) return tokenHit;
    }
  }

  const byOddballName = matchCreatureRecord(creatures, entries.get("oddball name"));
  if (byOddballName) return byOddballName;

  if (manifest.creature?.code) {
    const fallback = matchCreatureRecord(creatures, manifest.creature.code);
    if (fallback) return fallback;
  }
  return creatures[0] ?? null;
}

export function createOddballzAdapter({
  fetch = globalThis.fetch,
  unpack,
  resolveCustomTexture = () => null,
  getCustomTextureVersion = () => 0,
  resolvePaletteRecord = () => null,
} = {}) {
  let bundlePromise = null;
  let artPromise = null;
  let creatureCorePromise = null;
  let foodCorePromise = null;

  const texturePixelsByKey = new Map();
  const creatureAssetCache = new Map();
  const shelfModelCache = new Map();
  const filmstripCache = new Map();
  const playsceneCache = new Map();
  const connectedToyCache = new Map();

  async function getConnectedToySession(toyId) {
    const key = String(toyId ?? "").trim();
    if (!key) return null;
    const cacheKey = key.toUpperCase();
    if (!connectedToyCache.has(cacheKey)) {
      const pending = addToy(`__oddballz_connected__:${cacheKey}`, { toyId: key });
      connectedToyCache.set(cacheKey, pending);
      pending.catch(() => {
        if (connectedToyCache.get(cacheKey) === pending) connectedToyCache.delete(cacheKey);
      });
    }
    return connectedToyCache.get(cacheKey);
  }

  function ensureBundle() {
    if (!bundlePromise) {
      bundlePromise = (async () => {
        const { openOddballzBundle } = await loadOddballzRuntimeModules();
        return openOddballzBundle({
          fetch,
          ...(unpack ? { unpack } : {}),
        });
      })();
      bundlePromise.catch(() => {
        bundlePromise = null;
      });
    }
    return bundlePromise;
  }

  function ensureArt() {
    if (!artPromise) {
      artPromise = (async () => {
        const bundle = await ensureBundle();
        const paletteBytes = await bundle.file("palette");
        const rgb = readOddballzPalette(paletteBytes);
        const colours = oddballzColourLookup(rgb);
        const tables = createOddballzSpanTables(createOddballzRandom(ODDBALLZ_FUZZ_SEED));
        const rawStems = Array.isArray(bundle.manifest?.paintPatterns) ? bundle.manifest.paintPatterns : [];
        const patternStems = rawStems.filter(stem =>
          typeof stem === "string" && Boolean(bundle.manifest?.files?.[`textures/${stem}.bmp`]),
        );
        const partialArt = { bundle, rgb, colours, tables, patternStems, paintPatterns: [] };
        if (patternStems.length) {
          const decodedPatterns = await Promise.all(
            patternStems.map(stem => loadDecodedTexture(partialArt, `textures/${stem}.bmp`)),
          );
          partialArt.paintPatterns = patternStems.map((stem, idx) => ({
            name: `\\art\\textures\\${stem}.BMP`,
            pixels: decodedPatterns[idx],
          }));
        }
        return partialArt;
      })();
      artPromise.catch(() => {
        artPromise = null;
      });
    }
    return artPromise;
  }

  function loadDecodedTexture(art, key) {
    let pending = texturePixelsByKey.get(key);
    if (!pending) {
      pending = art.bundle.file(key).then(bytes => readOddballzTexture(bytes, art.rgb, art.colours));
      texturePixelsByKey.set(key, pending);
      pending.catch(() => {
        if (texturePixelsByKey.get(key) === pending) texturePixelsByKey.delete(key);
      });
    }
    return pending;
  }

  async function buildTextureResolver(art, model, overrides = null) {
    const slots = new Array(model.textureList.length).fill(null);
    const pending = [];
    for (let i = 0; i < model.textureList.length; i++) {
      const name = model.textureList[i]?.name;
      if (!name) continue;
      const stem = stemOfPath(name);
      if (!stem) continue;
      const key = overrides?.[stem] ?? `textures/${stem}.bmp`;
      if (!art.bundle.manifest?.files?.[key]) continue;
      pending.push(
        loadDecodedTexture(art, key)
          .then(pixels => {
            slots[i] = pixels;
          })
          .catch(() => {
            slots[i] = null;
          }),
      );
    }
    await Promise.all(pending);
    return index => slots[index] ?? null;
  }

  function ensureCreatureCore() {
    if (!creatureCorePromise) {
      creatureCorePromise = (async () => {
        const art = await ensureArt();
        const { bundle } = art;
        const [masterBytes, headerBytes, animationSet] = await Promise.all([
          readBundleResource(bundle, "creature/master", { padded: true }),
          readBundleResource(bundle, "creature/header", { padded: false }),
          bundle.file("creature/animations"),
        ]);
        const masterText = readOddballzLnz(masterBytes);
        const header = readOddballzBallzHeader(headerBytes);
        const partRecords = bundle.manifest.files["creature/animations"]?.parts;
        const parts = await sliceVerifiedParts(animationSet, partRecords, "creature animation");
        if (parts.length !== header.animations.length) {
          throw Error("The Oddballz creature animation count does not match its header.");
        }
        return { art, masterText, header, parts };
      })();
      creatureCorePromise.catch(() => {
        creatureCorePromise = null;
      });
    }
    return creatureCorePromise;
  }

  function ensureCreatureAssets(creatureInfo) {
    let pending = creatureAssetCache.get(creatureInfo.code);
    if (!pending) {
      pending = (async () => {
        const core = await ensureCreatureCore();
        const { bundle } = core.art;
        const h = creatureInfo.record;
        const primaryKey = h.singleKey ?? `creatures/${h.code}/lnz`;
        const primaryBytes = await readBundleResource(bundle, primaryKey, { padded: true });
        const adultModel = readOddballzLnzModel(primaryBytes, applyOddballzLnzModel(core.masterText));

        let littleModel = null;
        if (h.littleOne?.file && bundle.manifest.files?.[h.littleOne.file]) {
          const littleBytes = await readBundleResource(bundle, h.littleOne.file, { padded: true });
          littleModel = readOddballzLnzModel(littleBytes, applyOddballzLnzModel(core.masterText));
        }

        let header = core.header;
        let getClipBytes = clip => {
          const bytes = core.parts[clip];
          if (!bytes) throw RangeError(`The Oddballz bundle has no animation ${clip}.`);
          return bytes;
        };

        if (h.animationOverrides) {
          const overrideHeaderBytes = await readBundleResource(bundle, h.animationOverrides.header, { padded: false });
          const overrideHeader = readOddballzBallzHeader(overrideHeaderBytes);
          const localClips = new Map();
          const entries = Object.entries(h.animationOverrides.clips ?? {});
          await Promise.all(entries.map(async ([clipText, key]) => {
            const clipNum = Number(clipText);
            const clipBytes = await readBundleResource(bundle, key, { padded: false });
            localClips.set(clipNum, clipBytes);
          }));
          header = overrideHeader;
          getClipBytes = clip => {
            if (!Number.isInteger(clip) || !overrideHeader.animations[clip]) {
              throw RangeError(`The ${h.code} header has no animation ${clip}.`);
            }
            return localClips.get(clip) ?? core.parts[clip];
          };
        }

        const textures = await buildTextureResolver(core.art, adultModel, h.textureOverrides ?? null);
        return {
          core,
          adultModel,
          littleModel,
          header,
          getClipBytes,
          textures,
        };
      })();
      creatureAssetCache.set(creatureInfo.code, pending);
      pending.catch(() => {
        if (creatureAssetCache.get(creatureInfo.code) === pending) creatureAssetCache.delete(creatureInfo.code);
      });
    }
    return pending;
  }

  function ensureShelf3dModel(owner) {
    let pending = shelfModelCache.get(owner);
    if (!pending) {
      pending = (async () => {
        const art = await ensureArt();
        const { bundle } = art;
        const files = bundle.manifest.files;
        const animKeys = [];
        for (let n = 0; files[`${owner}/animation${n}`]; n++) {
          animKeys.push(`${owner}/animation${n}`);
        }
        const [lnzBytes, bhdBytes, ...parts] = await Promise.all([
          readBundleResource(bundle, `${owner}/model`, { padded: true }),
          readBundleResource(bundle, `${owner}/header`, { padded: false }),
          ...animKeys.map(key => readBundleResource(bundle, key, { padded: false })),
        ]);
        const model = readOddballzLnzModel(lnzBytes);
        const header = readOddballzBallzHeader(bhdBytes);
        if (parts.length !== header.animations.length) {
          throw Error(`The Oddballz ${owner} animations do not match their header.`);
        }
        const textures = await buildTextureResolver(art, model);
        return {
          art,
          model,
          header,
          textures,
          getClipBytes: clip => {
            const bytes = parts[clip];
            if (!bytes) throw RangeError(`The ${owner} header has no animation ${clip}.`);
            return bytes;
          },
        };
      })();
      shelfModelCache.set(owner, pending);
      pending.catch(() => {
        if (shelfModelCache.get(owner) === pending) shelfModelCache.delete(owner);
      });
    }
    return pending;
  }

  function ensureFoodCore() {
    if (!foodCorePromise) {
      foodCorePromise = (async () => {
        const art = await ensureArt();
        const { bundle } = art;
        const [headerBytes, animationSet] = await Promise.all([
          readBundleResource(bundle, "food/header", { padded: false }),
          bundle.file("food/animations"),
        ]);
        const header = readOddballzBallzHeader(headerBytes);
        const parts = await sliceVerifiedParts(
          animationSet,
          bundle.manifest.files["food/animations"]?.parts,
          "food animation",
        );
        if (parts.length !== header.animations.length) {
          throw Error("The Oddballz food animation count does not match its header.");
        }
        return { art, header, parts };
      })();
      foodCorePromise.catch(() => {
        foodCorePromise = null;
      });
    }
    return foodCorePromise;
  }

  function ensureFilmstrip(stripKey) {
    let pending = filmstripCache.get(stripKey);
    if (!pending) {
      pending = (async () => {
        const art = await ensureArt();
        const strip = await art.bundle.filmstrip(stripKey);
        return { art, strip };
      })();
      filmstripCache.set(stripKey, pending);
      pending.catch(() => {
        if (filmstripCache.get(stripKey) === pending) filmstripCache.delete(stripKey);
      });
    }
    return pending;
  }

  async function listCatalog() {
    const bundle = await ensureBundle();
    const creatures = catalogCreaturesFromManifest(bundle.manifest).map(({ id, code, label, hasLittleOne }) => ({
      id,
      code,
      label,
      hasLittleOne,
    }));
    const toys = catalogToysFromManifest(bundle.manifest).map(({ id, label, is3d }) => ({
      id,
      label,
      is3d,
    }));
    const playscenes = catalogPlayscenesFromManifest(bundle.manifest);
    return { creatures, toys, playscenes };
  }

  async function buildCreatureSession(petId, {
    creatureInfo,
    age = 100,
    seed = 1,
    name,
    scaleOverride = null,
    ballScaleOverride = null,
    fatness = null,
    zScaleOffset = 0,
    eyelidColour = null,
    pupilColour = null,
    paintOverride = null,
    lnzBytes = null,
    declaredTextures = [],
    embeddedBitmaps = null,
    requestedPalette = "",
    notices = [],
    hexOptions = null,
  }, onLoading) {
    onLoading?.();
    const [{ reconstructOddballzAgeModel }, assets] = await Promise.all([
      loadOddballzRuntimeModules(),
      ensureCreatureAssets(creatureInfo),
    ]);

    let sourceAdultModel = assets.adultModel;
    let sourceLittleModel = assets.littleModel;
    let activeTexturesResolver = assets.textures;

    if ((lnzBytes instanceof Uint8Array && lnzBytes.length > 0) || declaredTextures.length > 0) {
      sourceAdultModel = structuredClone(assets.adultModel);
      if (sourceLittleModel) sourceLittleModel = structuredClone(sourceLittleModel);
      if (lnzBytes instanceof Uint8Array && lnzBytes.length > 0) {
        const parsedLnz = readOddballzLnz(lnzBytes);
        applyOddballzLnzModel(parsedLnz, sourceAdultModel);
        if (sourceLittleModel) applyOddballzLnzModel(parsedLnz, sourceLittleModel);
      }
      if (declaredTextures.length > 0) {
        const applyDeclaredTextureList = model => {
          let cursor = model.textureList.findIndex(entry => !entry?.name);
          if (cursor < 0) cursor = model.textureList.length;
          for (const decl of declaredTextures) {
            const stem = stemOfPath(decl.name);
            if (!stem) continue;
            const existing = model.textureList.findIndex(entry => entry?.name && stemOfPath(entry.name) === stem);
            if (existing >= 0) {
              model.textureList[existing] = { name: decl.name, flag: decl.flag ?? 1 };
            } else if (cursor < model.textureList.length) {
              model.textureList[cursor++] = { name: decl.name, flag: decl.flag ?? 1 };
            }
          }
        };
        applyDeclaredTextureList(sourceAdultModel);
        if (sourceLittleModel) applyDeclaredTextureList(sourceLittleModel);
      }
      activeTexturesResolver = await buildTextureResolver(
        assets.core.art,
        sourceAdultModel,
        creatureInfo.record.textureOverrides ?? null,
      );
    }

    let mergedCustomTextures = hexOptions?.textures instanceof Map ? hexOptions.textures : null;
    if (embeddedBitmaps instanceof Map && embeddedBitmaps.size > 0) {
      const combined = new Map(embeddedBitmaps);
      if (mergedCustomTextures) {
        for (const [k, v] of mergedCustomTextures) combined.set(k, v);
      }
      mergedCustomTextures = combined;
    }

    const clampedAge = Math.max(0, Math.min(100, Math.round(age)));
    const initialFatness = fatness !== null ? Math.max(0, Math.min(100, Math.round(fatness))) : 50;
    const initialZScale = Math.max(-200, Math.min(400, Math.round(zScaleOffset)));
    const safeSeed = (Number.isInteger(seed) ? seed : 1) >>> 0 || 1;

    const bodyFeatures = Object.freeze({
      age: true,
      fatness: true,
      bodyScale: true,
      ballScale: true,
      headSize: true,
      earLength: true,
      pawSize: true,
      bodyLength: true,
      faceLength: true,
      legLength: true,
      zScale: true,
      fuzzDelta: true,
    });
    const bodyDefaults = Object.freeze({
      age: clampedAge,
      fatness: initialFatness,
      bodyScale: 100,
      ballScale: 100,
      headSize: 100,
      earLength: 100,
      pawSize: 100,
      bodyLength: 0,
      faceLength: 0,
      legLength: 0,
      zScale: initialZScale,
      fuzzDelta: 0,
    });

    const clampBodyInt = (value, min, max, fallback) => {
      const n = Number(value);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    };

    function buildOddballzWorkingModel(look) {
      let workingModel;
      if (sourceLittleModel && look.age < 100) {
        workingModel = reconstructOddballzAgeModel(
          emptyOddballzLnzModel(),
          sourceAdultModel,
          sourceLittleModel,
          look.age,
          createOddballzRandom(safeSeed),
        );
      } else {
        workingModel = structuredClone(sourceAdultModel);
        if (!sourceLittleModel && look.age < 100) {
          const ageRatio = 0.58 + 0.42 * (look.age / 100);
          const headBoost = 1 + 0.22 * (1 - look.age / 100);
          workingModel.scale = s16(Math.max(10, Math.round(workingModel.scale * ageRatio)));
          workingModel.ballScale = s16(Math.max(10, Math.round(workingModel.ballScale * ageRatio)));
          workingModel.shape.head[0] = s16(Math.max(15, Math.round(workingModel.shape.head[0] * headBoost)));
        }
      }

      if (scaleOverride !== null) workingModel.scale = s16(scaleOverride);
      if (ballScaleOverride !== null) workingModel.ballScale = s16(ballScaleOverride);
      if (look.fatness !== 50 || fatness !== null) {
        const factor = 0.7 + 0.6 * (look.fatness / 100);
        workingModel.ballScale = s16(Math.max(10, Math.round(workingModel.ballScale * factor)));
      }
      if (look.bodyScale !== 100 || look.ballScale !== 100) {
        const pFactor = look.bodyScale / 100;
        const bFactor = pFactor * (look.ballScale / 100);
        workingModel.scale = s16(Math.max(10, Math.round(workingModel.scale * pFactor)));
        workingModel.ballScale = s16(Math.max(10, Math.round(workingModel.ballScale * bFactor)));
      }
      if (look.headSize !== 100) {
        workingModel.shape.head[0] = s16(Math.max(15, Math.round((workingModel.shape.head[0] * look.headSize) / 100)));
      }
      if (look.earLength !== 100) {
        workingModel.shape.ears = s16(Math.max(15, Math.round((workingModel.shape.ears * look.earLength) / 100)));
      }
      if (look.pawSize !== 100) {
        workingModel.shape.feet[0] = s16(Math.max(15, Math.round((workingModel.shape.feet[0] * look.pawSize) / 100)));
      }
      if (look.bodyLength !== 0) {
        workingModel.shape.body = s16(workingModel.shape.body + look.bodyLength);
      }
      if (look.faceLength !== 0) {
        workingModel.shape.face = s16(workingModel.shape.face + look.faceLength);
      }
      if (look.legLength !== 0) {
        workingModel.shape.legs[0] = s16(workingModel.shape.legs[0] + look.legLength);
        workingModel.shape.legs[1] = s16(workingModel.shape.legs[1] + look.legLength);
      }
      if (look.fuzzDelta !== 0) {
        const eyeSet = new Set([...workingModel.eyes, ...workingModel.irises]);
        for (let i = 0; i < workingModel.fuzz.length; i++) {
          if (eyeSet.has(i)) continue;
          workingModel.fuzz[i] = s16(Math.max(0, Math.min(12, workingModel.fuzz[i] + look.fuzzDelta)));
        }
        for (let i = 0; i < workingModel.linez.length; i++) {
          if (!workingModel.linez[i]) continue;
          workingModel.linez[i] = {
            ...workingModel.linez[i],
            fuzz: s16(Math.max(0, Math.min(12, workingModel.linez[i].fuzz + look.fuzzDelta))),
          };
        }
      }
      if (eyelidColour !== null) {
        workingModel.eyelidColour = s16(eyelidColour);
        workingModel.eyelidColourBackup = workingModel.eyelidColour;
      }
      if (pupilColour !== null) workingModel.pupilColour = s16(pupilColour);
      return workingModel;
    }

    const workingModel = buildOddballzWorkingModel(bodyDefaults);
    const resolveBodyState = raw => {
      const look = {
        age: clampBodyInt(raw?.age, 0, 100, bodyDefaults.age),
        fatness: clampBodyInt(raw?.fatness, 0, 100, bodyDefaults.fatness),
        bodyScale: clampBodyInt(raw?.bodyScale, 50, 180, 100),
        ballScale: clampBodyInt(raw?.ballScale, 50, 175, 100),
        headSize: clampBodyInt(raw?.headSize, 50, 175, 100),
        earLength: clampBodyInt(raw?.earLength, 50, 200, 100),
        pawSize: clampBodyInt(raw?.pawSize, 50, 175, 100),
        bodyLength: clampBodyInt(raw?.bodyLength, -50, 80, 0),
        faceLength: clampBodyInt(raw?.faceLength, -40, 60, 0),
        legLength: clampBodyInt(raw?.legLength, -45, 75, 0),
        zScale: clampBodyInt(raw?.zScale, -200, 400, bodyDefaults.zScale),
        fuzzDelta: clampBodyInt(raw?.fuzzDelta, -4, 6, 0),
      };
      const isDefault =
        look.age === bodyDefaults.age &&
        look.fatness === bodyDefaults.fatness &&
        look.bodyScale === 100 &&
        look.ballScale === 100 &&
        look.headSize === 100 &&
        look.earLength === 100 &&
        look.pawSize === 100 &&
        look.bodyLength === 0 &&
        look.faceLength === 0 &&
        look.legLength === 0 &&
        look.zScale === bodyDefaults.zScale &&
        look.fuzzDelta === 0;
      if (isDefault) return { isDefault: true, key: "default", model: workingModel, zScaleOffset: initialZScale };
      const key = `${look.age},${look.fatness},${look.bodyScale},${look.ballScale},${look.headSize},${look.earLength},${look.pawSize},${look.bodyLength},${look.faceLength},${look.legLength},${look.zScale},${look.fuzzDelta}`;
      return { isDefault: false, key, model: buildOddballzWorkingModel(look), zScaleOffset: look.zScale };
    };

    const manifestCreature = assets.core.art.bundle.manifest.creature;
    const headShot = buildCreatureHeadShot(sourceAdultModel);
    const presets = buildCreaturePresets(assets.header, sourceAdultModel, creatureInfo.record, manifestCreature);
    const defaultClip = presets[0]?.clip ?? 0;

    return createBallzActorSession({
      petId,
      kind: "creature",
      name: name || creatureInfo.label,
      species: "oddballz",
      breedName: creatureInfo.label,
      skeletonKey: "ODD",
      creatureCode: creatureInfo.code,
      header: assets.header,
      getClipBytes: assets.getClipBytes,
      baseModel: workingModel,
      resolveBodyState,
      supportsBody: true,
      bodyFeatures,
      bodyDefaults,
      textures: activeTexturesResolver,
      art: assets.core.art,
      headShot,
      presets,
      defaultClip,
      ballzTilt: -7,
      zScaleOffset: initialZScale,
      paintOverride,
      seed: safeSeed,
      notices,
      requestedPalette,
      customPaletteRgb: hexOptions?.paletteRgb ?? null,
      customTextures: mergedCustomTextures,
      excludedStems: hexOptions?.excludedStems ?? null,
      resolveCustomTexture,
      getCustomTextureVersion,
      resolvePaletteRecord,
      getConnectedToySession,
    });
  }

  async function addStockCreature(petId, { code, id, littleOne = false, seed = 1, name, hexOptions = null } = {}, onLoading = () => {}) {
    const bundle = await ensureBundle();
    const creatures = catalogCreaturesFromManifest(bundle.manifest);
    const creatureInfo = matchCreatureRecord(creatures, code ?? id);
    if (!creatureInfo) {
      throw Error(`Unknown Oddballz creature: ${code ?? id ?? ""}.`);
    }
    const notices = [];
    if (littleOne && !creatureInfo.hasLittleOne) {
      notices.push(`${creatureInfo.label} has no separate Little one model in this bundle.`);
    }
    return buildCreatureSession(petId, {
      creatureInfo,
      age: littleOne && creatureInfo.hasLittleOne ? 0 : 100,
      seed,
      name: name?.trim() || creatureInfo.label,
      notices,
      hexOptions,
    }, onLoading);
  }

  async function addUploadedCreature(petId, { bytes, fileName = "", hexOptions = null } = {}, onLoading = () => {}) {
    const parsed = parseOddballzEggJsonSave(bytes) ?? parseOddballzIniEntries(bytes, fileName);
    if (!parsed) {
      throw Error("This file is not a valid Oddballz .ini or .egg.json creature save.");
    }
    if (parsed.kind === "ini" && parsed.hasStockField) {
      const { readOddballzEggProfile } = await loadOddballzRuntimeModules();
      readOddballzEggProfile(parsed.body);
    }

    const bundle = await ensureBundle();
    const creatures = catalogCreaturesFromManifest(bundle.manifest);
    if (!creatures.length) {
      throw Error("This Oddballz bundle contains no creatures.");
    }
    const creatureInfo = resolveUploadedCreature(creatures, bundle.manifest, parsed.entries, fileName);
    if (!creatureInfo) {
      throw Error("Could not resolve an Oddballz creature for this save.");
    }

    const entries = parsed.entries;
    const explicitLittle = entries.get("little one") ?? entries.get("littleone");
    let age = 100;
    if (explicitLittle === true) age = 0;
    else if (entries.has("age")) age = entries.get("age");

    const seed =
      entries.get("seed") ??
      entries.get("unique seed") ??
      entries.get("uniquie seed") ??
      entries.get("adopt seed") ??
      1;
    const scaleOverride = entries.get("scale") ?? entries.get("master scale") ?? null;
    const ballScaleOverride = entries.get("ball scale") ?? null;
    const fatness = entries.has("fatness") ? entries.get("fatness") : null;
    const zScaleOffset = entries.get("z scale") ?? entries.get("zscale") ?? 0;
    const eyelidColour = entries.has("eyelid color") ? entries.get("eyelid color") : null;
    const pupilColour = entries.has("pupil color") ? entries.get("pupil color") : null;
    const requestedPalette = entries.get("palette") ?? entries.get("custom palette") ?? "";

    let paintOverride = null;
    if (entries.has("brush color index")) {
      paintOverride = { mode: "ramp", selector: entries.get("brush color index") };
    } else if (entries.has("color") || entries.has("ball color")) {
      const colour = entries.get("color") ?? entries.get("ball color");
      const { first, length, count } = ODDBALLZ_RAMPS;
      if (colour >= first && colour < first + length * count) {
        paintOverride = { mode: "ramp", selector: Math.trunc((colour - first) / length) };
      } else {
        paintOverride = { mode: "colour", colour };
      }
    }

    const customName =
      entries.get("oddball name") ||
      cleanFileStem(fileName) ||
      creatureInfo.label;

    return buildCreatureSession(petId, {
      creatureInfo,
      age,
      seed,
      name: customName,
      scaleOverride,
      ballScaleOverride,
      fatness,
      zScaleOffset,
      eyelidColour,
      pupilColour,
      paintOverride,
      lnzBytes: parsed.lnzBytes ?? null,
      declaredTextures: parsed.declaredTextures ?? [],
      embeddedBitmaps: parsed.embeddedBitmaps ?? null,
      requestedPalette,
      hexOptions,
    }, onLoading);
  }

  async function addToy(petId, { toyId, hexOptions = null } = {}, onLoading = () => {}) {
    if (!toyId || typeof toyId !== "string") {
      throw Error("Choose an Oddballz toy.");
    }
    const bundle = await ensureBundle();
    const toys = catalogToysFromManifest(bundle.manifest);
    const trimmed = toyId.trim();
    const upper = trimmed.toUpperCase();

    let spec =
      toys.find(item => item.id.toUpperCase() === upper) ??
      toys.find(item => item.label.toUpperCase() === upper) ??
      null;

    if (!spec) {
      const files = bundle.manifest.files ?? {};
      if (/^GRUB[123]$/.test(upper) && files["food/header"] && files["food/animations"] && files[`food/lnz/${upper}`]) {
        spec = { id: upper, label: `Grub (${upper})`, is3d: true, kind: "food3d", lnzKey: `food/lnz/${upper}` };
      } else if (upper.startsWith("EGGS/")) {
        const eggCode = upper.slice(5).replace(/\.FL[HM]$/, "");
        spec = toys.find(item => item.id.toUpperCase() === `EGG:${eggCode}`) ?? null;
      } else if (upper.startsWith("FILMSTRIPS/")) {
        const stem = upper.slice(11).replace(/\.FL[HM]$/, "");
        if (files[`filmstrips/${stem}.flh`] && files[`filmstrips/${stem}.flm`]) {
          spec = { id: stem, label: formatTitleWords(stem), is3d: false, kind: "filmstrip", stripKey: `filmstrips/${stem}` };
        }
      } else if (files[`filmstrips/${upper}.flh`] && files[`filmstrips/${upper}.flm`]) {
        spec = { id: upper, label: formatTitleWords(upper), is3d: false, kind: "filmstrip", stripKey: `filmstrips/${upper}` };
      } else if (files[`eggs/${upper}.flh`] && files[`eggs/${upper}.flm`]) {
        const egg = bundle.manifest.eggs?.find(e => e.code === upper);
        spec = { id: `egg:${upper}`, label: `${egg?.name ?? upper} Egg`, is3d: false, kind: "filmstrip", stripKey: `eggs/${upper}` };
      }
    }

    if (!spec) {
      throw Error(`Unknown Oddballz toy: ${toyId}.`);
    }

    onLoading?.();

    if (spec.kind === "shelf3d") {
      const loaded = await ensureShelf3dModel(spec.owner);
      const presets = Object.freeze(
        loaded.header.animations
          .map((range, clip) => {
            if (range.count <= 0) return null;
            const named = animationClipLabel("oddballz", spec.owner, clip);
            return Object.freeze({
              id: `clip-${clip}`,
              label: named || (clip === 0 ? "Default" : `Clip ${clip}`),
              clip,
            });
          })
          .filter(Boolean),
      );
      return createBallzActorSession({
        petId,
        kind: "toy",
        name: spec.label,
        species: "oddballz toy",
        breedName: spec.label,
        skeletonKey: spec.owner,
        header: loaded.header,
        getClipBytes: loaded.getClipBytes,
        baseModel: loaded.model,
        textures: loaded.textures,
        art: loaded.art,
        headShot: neutralHeadShot(),
        presets,
        defaultClip: presets[0]?.clip ?? 0,
        ballzTilt: 0,
        customPaletteRgb: hexOptions?.paletteRgb ?? null,
        customTextures: hexOptions?.textures ?? null,
        excludedStems: hexOptions?.excludedStems ?? null,
        resolveCustomTexture,
        getCustomTextureVersion,
        resolvePaletteRecord,
        toyId: spec.id,
      });
    }

    if (spec.kind === "food3d") {
      const foodCore = await ensureFoodCore();
      const lnzBytes = await readBundleResource(foodCore.art.bundle, spec.lnzKey, { padded: true });
      const model = readOddballzLnzModel(lnzBytes);
      const textures = await buildTextureResolver(foodCore.art, model);
      const presets = Object.freeze(
        foodCore.header.animations
          .map((range, clip) => {
            if (range.count <= 0) return null;
            const named = animationClipLabel("oddballz", "GRUB", clip);
            return Object.freeze({
              id: `clip-${clip}`,
              label: named || (clip === 0 ? "Idle" : `Clip ${clip}`),
              clip,
            });
          })
          .filter(Boolean)
          .slice(0, 8),
      );
      return createBallzActorSession({
        petId,
        kind: "toy",
        name: spec.label,
        species: "oddballz toy",
        breedName: spec.label,
        skeletonKey: "GRUB",
        header: foodCore.header,
        getClipBytes: clip => {
          const bytes = foodCore.parts[clip];
          if (!bytes) throw RangeError(`The food header has no animation ${clip}.`);
          return bytes;
        },
        baseModel: model,
        textures,
        art: foodCore.art,
        headShot: neutralHeadShot(),
        presets,
        defaultClip: presets[0]?.clip ?? 0,
        ballzTilt: -7,
        customPaletteRgb: hexOptions?.paletteRgb ?? null,
        customTextures: hexOptions?.textures ?? null,
        excludedStems: hexOptions?.excludedStems ?? null,
        resolveCustomTexture,
        getCustomTextureVersion,
        resolvePaletteRecord,
        toyId: spec.id,
      });
    }

    const { art, strip } = await ensureFilmstrip(spec.stripKey);
    return createFilmstripToySession({
      petId,
      toyId: spec.id,
      label: spec.label,
      strip,
      art,
      customPaletteRgb: hexOptions?.paletteRgb ?? null,
    });
  }

  async function loadPlayscene(sceneId) {
    if (!sceneId || typeof sceneId !== "string") {
      throw Error("Choose an Oddballz playpen background.");
    }
    const art = await ensureArt();
    const { manifest } = art.bundle;
    const trimmed = sceneId.trim();
    const canonical = trimmed.toLowerCase() === "logo" ? "Logo" : trimmed.toUpperCase();
    const cacheKey = `oddballz:${canonical}:day`;
    if (playsceneCache.has(cacheKey)) {
      return playsceneCache.get(cacheKey);
    }

    let tile;
    if (canonical === "Logo") {
      if (!manifest.files?.["filmstrips/PLAY.flh"] || !manifest.files?.["filmstrips/PLAY.flm"]) {
        throw Error("The Oddballz Logo background is not available in this bundle.");
      }
      const { strip } = await ensureFilmstrip("filmstrips/PLAY");
      tile = strip.frames[0];
    } else {
      if (!manifest.playpens?.includes(canonical) || !manifest.files?.[`playpens/${canonical}.bmp`]) {
        throw Error(`Unknown Oddballz playpen background: ${sceneId}.`);
      }
      const bmpBytes = await art.bundle.file(`playpens/${canonical}.bmp`);
      tile = readOddballzBitmapFrame(bmpBytes, art.rgb, art.colours);
    }

    const rendered = {
      key: cacheKey,
      ...tileFrameToPlaypenStage(tile, art.rgb, ODDBALLZ_STAGE_WIDTH, ODDBALLZ_STAGE_HEIGHT),
    };
    playsceneCache.set(cacheKey, rendered);
    while (playsceneCache.size > 6) {
      playsceneCache.delete(playsceneCache.keys().next().value);
    }
    return rendered;
  }

  async function inspectToy(toyId) {
    const toy = await getConnectedToySession(toyId);
    if (!toy) throw Error(`Unknown Oddballz toy: ${toyId}.`);
    return {
      toyId: String(toyId),
      label: toy.name,
      is3d: Boolean(toy.is3d),
      clips: [...(toy.clips ?? [])],
    };
  }

  return {
    listCatalog,
    addStockCreature,
    addUploadedCreature,
    addToy,
    inspectToy,
    loadPlayscene,
  };
}
