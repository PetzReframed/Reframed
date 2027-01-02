// Petz Reframed Carrying Case in Babyz Reframed:
// 24-bit skin/toolbar/grid renderer, CASEDOOR + LockA animation, searchable 3x3 toy catalog,
// stateful packed room-toy preservation, Tools > Toy Case lock manager, custom skin/color support,
// and cross-game Pick A Pet popup backed by the shared Petz roster and slot framework.

import {
  BUNNY16,
  BUNNY19,
  CASE_ARROW_WIDTH,
  CASE_BUTTON_HEIGHT,
  CASE_BUTTON_WIDTH,
  CASE_CLEAR_ROWS,
  CASE_MAGNIFIER_ROWS,
  CASE_MENU_ROWS,
  CASE_SEARCH_ROWS,
  CASE_TOOLBAR_WIDTHS,
  NATIVE_CASE_SKIN_CROPS,
  PIG16,
  PIG19,
  caseBadgeFrames,
  caseButtonOverrides,
  caseCameraFrames,
  caseContentStart,
  caseControlColors,
  caseToolbarGlyph,
  caseToolbarOpenings,
  scaleMenuImageBlackOnWhite,
  speciesMask16ToImage,
} from "../shared/browser-case-colors.js";
import {createBrowserI18n} from "../shared/browser-i18n.js";
import {createPetzCaseFramework} from "../shared/browser-petz-case-bridge.js";
import {
  BABYZ_PETZ_CASE_ENABLED_KEY,
  BABYZ_PETZ_CASE_HIDE_MENU_KEY,
  BABYZ_PETZ_CASE_HIDE_SEARCH_KEY,
  BABYZ_PETZ_CASE_LOCKS_KEY,
  BABYZ_PETZ_CASE_STATE_KEY,
  BABYZ_PETZ_DOOR_LOCKED_KEY,
  babyzCaseSkinStore,
  createBabyzCaseButtonColors,
  makeBottomUpSkinBmpBuffer,
  normalizeSelectedCaseSkin,
  readSelectedCaseSkin,
} from "./case-skins.mjs";
import {createBabyzCasePopups} from "./petz-case-popup.mjs";

const SEARCH_FIELD_HEIGHT = 23;
const SEARCH_GAP = 2;
const BUTTON_DEFAULTS = Object.freeze({
  fill: [11, 96, 158],
  edge: [88, 194, 243],
  glyph: [255, 255, 255],
  shadow: [13, 47, 63],
});
const ARROW_DEFAULTS = Object.freeze({
  fill: [0x0b, 0x60, 0x9e],
  edge: [0x58, 0xc2, 0xf3],
  glyph: [0x58, 0xc2, 0xf3],
  disabled: [0x47, 0x7e, 0x9e],
  shadow: [0x0d, 0x2f, 0x3f],
});
const UP_ARROW_GLYPH = Object.freeze(["...X...", "..XXX..", ".XXXXX.", "XXXXXXX"]);
const DOWN_ARROW_GLYPH = Object.freeze([...UP_ARROW_GLYPH].reverse());

const GO_TO_ROOMS = Object.freeze([
  Object.freeze({room: "Attic", label: "Attic"}),
  Object.freeze({room: "Clothes Closet", label: "Changing Room"}),
  Object.freeze({room: "Family Room", label: "Family Room"}),
  Object.freeze({room: "Kitchen", label: "Kitchen"}),
  Object.freeze({room: "Nursery", label: "Nursery"}),
  Object.freeze({room: "Playroom", label: "Play Room"}),
  Object.freeze({room: "Back Yard", label: "Back Yard"}),
]);

const insideRect = (x, y, r) => Boolean(r) && x >= r.left && x < r.right && y >= r.top && y < r.bottom;
const isTransparentSkinRgb = (r, g, b) => (r === 0 && g === 0 && b === 0) || (r === 255 && g === 0 && b === 255);

const cssBoxShadowGlyph = rows => {
  const white = [], shade = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === "X") {
        white.push(`${x}px ${y}px var(--case-ink,#fff)`);
        shade.push(`${x + 1}px ${y + 1}px var(--case-shadow,#0d2f3f)`);
      }
    }
  });
  return white.concat(shade).join(",");
};

function makeTopDownSkinBmpBuffer(rgba) {
  const bytes = new Uint8Array(54 + 800 * 600 * 3);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 800, true);
  view.setInt32(22, -600, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  for (let i = 0, p = 0, dst = 54; i < 800 * 600; i++, p += 4, dst += 3) {
    bytes[dst] = rgba[p + 2];
    bytes[dst + 1] = rgba[p + 1];
    bytes[dst + 2] = rgba[p];
  }
  return bytes;
}

export {makeBottomUpSkinBmpBuffer};

const CASE_CELL_MAX_PREVIEW = 44;
const TOYZA_SHELF_RANGES = Object.freeze([[0, 55], [56, 114], [115, 164]]);
const FALLBACK_ROOM_PALETTES = Object.freeze({
  Attic: [[182, 146, 104], [122, 92, 62]],
  "Clothes Closet": [[196, 214, 232], [118, 150, 184]],
  "Family Room": [[214, 182, 126], [148, 86, 62]],
  Kitchen: [[236, 218, 148], [148, 182, 198]],
  Nursery: [[238, 206, 196], [164, 196, 216]],
  Playroom: [[168, 212, 236], [218, 142, 96]],
  "Back Yard": [[142, 202, 244], [98, 174, 88]],
});

function makeFallbackRoomIcon(room) {
  const [upper, lower] = FALLBACK_ROOM_PALETTES[room] ?? [[180, 196, 212], [116, 134, 152]];
  const data = new Uint8ClampedArray(25 * 25 * 4);
  for (let y = 0; y < 25; y++) {
    const color = y < 15 ? upper : lower;
    for (let x = 0; x < 25; x++) {
      const border = x === 0 || y === 0 || x === 24 || y === 24;
      const at = (y * 25 + x) * 4;
      data[at] = border ? 48 : color[0];
      data[at + 1] = border ? 48 : color[1];
      data[at + 2] = border ? 48 : color[2];
      data[at + 3] = 255;
    }
  }
  return {width: 25, height: 25, data};
}

export function fitCasePreviewBounds(cell, minX, minY, maxX, maxY) {
  const cellW = Math.max(1, cell.right - cell.left);
  const cellH = Math.max(1, cell.bottom - cell.top);
  const groupW = Math.max(1, maxX - minX);
  const groupH = Math.max(1, maxY - minY);
  const maxW = Math.max(1, Math.min(CASE_CELL_MAX_PREVIEW, cellW - 6));
  const maxH = Math.max(1, Math.min(CASE_CELL_MAX_PREVIEW, cellH - 5));
  const scale = Math.min(1, maxW / groupW, maxH / groupH);
  const drawW = groupW * scale;
  const drawH = groupH * scale;
  const originX = Math.round((cell.left + cell.right - drawW) / 2);
  const originY = Math.round((cell.top + cell.bottom - drawH) / 2);
  return {scale, drawW, drawH, originX, originY};
}

let sharedFallbackSkin = null;
function getSharedFallbackSkin() {
  sharedFallbackSkin ??= parseCaseSkinRgba(makeFallbackSkinRgba(), "Default.bmp");
  return sharedFallbackSkin;
}

function makeFallbackSkinRgba() {
  const rgba = new Uint8ClampedArray(800 * 600 * 4);
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  const fillBox = (l, t, r, b, [cr, cg, cb]) => {
    for (let y = t; y < b; y++) {
      for (let x = l; x < r; x++) {
        const at = (y * 800 + x) * 4;
        rgba[at] = cr;
        rgba[at + 1] = cg;
        rgba[at + 2] = cb;
      }
    }
  };
  fillBox(26, 324, 156, 554, [244, 200, 66]);
  fillBox(275, 64, 582, 296, [244, 200, 66]);
  fillBox(603, 325, 748, 378, [244, 200, 66]);
  for (const [l, t, r, b] of [
    [296, 109, 381, 178], [47, 368, 132, 438], [686, 339, 731, 363],
    [511, 480, 535, 565], [344, 389, 364, 470], [212, 438, 261, 488],
  ]) {
    fillBox(l, t, r, b, [11, 96, 158]);
    fillBox(l, t, r, t + 1, [88, 194, 243]);
    fillBox(l, t, l + 1, b, [88, 194, 243]);
  }
  fillBox(397, 107, 549, 271, [166, 114, 56]);
  fillBox(344, 424, 363, 435, [11, 96, 158]);
  fillBox(511, 424, 530, 436, [8, 74, 124]);
  return rgba;
}

export function parseCaseSkinRgba(rgba, skinName = "Default.bmp") {
  const bmpBytes = makeTopDownSkinBmpBuffer(rgba);
  const badgeFrames = caseBadgeFrames(bmpBytes, false, NATIVE_CASE_SKIN_CROPS);
  const cameraFrames = caseCameraFrames(bmpBytes, false);
  const toolbarOpenings = caseToolbarOpenings(bmpBytes, false);
  const fittedToolbar = !/^(?:default|default\.bmp)$/i.test(String(skinName).trim());

  const sequences = new Map();
  const addCrop = (name, left, top, right, bottom, anchorX, anchorY, cropIndex = -1) => {
    const list = sequences.get(name) ?? [];
    list.push({
      name,
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top,
      offsetX: left - anchorX,
      offsetY: top - anchorY,
      cropIndex,
    });
    sequences.set(name, list);
  };

  NATIVE_CASE_SKIN_CROPS.forEach(([name, left, top, right, bottom, anchorX, anchorY], idx) => {
    addCrop(name, left, top, right, bottom, anchorX, anchorY, idx);
  });

  if (fittedToolbar) {
    for (const [name, left, top, right, bottom, anchorX, anchorY] of NATIVE_CASE_SKIN_CROPS) {
      const targetWidth = CASE_TOOLBAR_WIDTHS[name];
      if (!targetWidth) continue;
      const inset = Math.max(0, Math.floor((right - left - targetWidth) / 2));
      addCrop("Fit" + name, left + inset, top, Math.min(right, left + inset + targetWidth), bottom, anchorX + inset, anchorY);
    }
  }

  const buttD = sequences.get(fittedToolbar ? "FitButtD" : "ButtD")?.[0] ?? sequences.get("ButtD")?.[0];
  let skinColors = {...BUTTON_DEFAULTS};
  if (buttD && buttD.width >= 9 && buttD.height >= 7) {
    const sample = (sx, sy) => {
      const p = ((buttD.top + sy) * 800 + (buttD.left + sx)) * 4;
      return [rgba[p], rgba[p + 1], rgba[p + 2]];
    };
    skinColors = {
      fill: sample(4, 3),
      edge: sample(buttD.width >> 1, 0),
      glyph: [255, 255, 255],
      shadow: [13, 47, 63],
    };
  }

  return {
    name: skinName,
    rgba,
    bmpBytes,
    fittedToolbar,
    sequences,
    badgeFrames,
    cameraFrames,
    toolbarOpenings,
    skinColors,
  };
}

export function parseCaseSkinBmpBytes(bmpBytes, skinName = "Custom.bmp") {
  const view = new DataView(bmpBytes.buffer, bmpBytes.byteOffset, bmpBytes.byteLength);
  const height = view.getInt32(22, true);
  const bottomUp = height > 0;
  const rgba = new Uint8ClampedArray(800 * 600 * 4);
  for (let y = 0; y < 600; y++) {
    const srcRow = 54 + (bottomUp ? 599 - y : y) * 800 * 3;
    const dstRow = y * 800 * 4;
    for (let x = 0; x < 800; x++) {
      const s = srcRow + x * 3, d = dstRow + x * 4;
      rgba[d] = bmpBytes[s + 2];
      rgba[d + 1] = bmpBytes[s + 1];
      rgba[d + 2] = bmpBytes[s];
      rgba[d + 3] = 255;
    }
  }
  return parseCaseSkinRgba(rgba, skinName);
}

function readLocksState(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem(BABYZ_PETZ_CASE_LOCKS_KEY) ?? "null");
    if (parsed && typeof parsed === "object") {
      return {
        unlockAll: parsed.unlockAll !== false,
        keepDefaults: parsed.keepDefaults !== false,
        locked: new Set(Array.isArray(parsed.locked) ? parsed.locked.filter(x => typeof x === "string") : []),
      };
    }
  } catch {}
  return {unlockAll: true, keepDefaults: true, locked: new Set()};
}

function writeLocksState(storage, state) {
  try {
    storage?.setItem(BABYZ_PETZ_CASE_LOCKS_KEY, JSON.stringify({
      unlockAll: Boolean(state.unlockAll),
      keepDefaults: Boolean(state.keepDefaults),
      locked: [...state.locked].sort(),
    }));
  } catch {}
}

export function bindPetzCase(doc, {
  clock = doc?.defaultView ?? globalThis,
  storage = null,
  indexedDB = null,
  frameworkOptions = null,
} = {}) {
  const dataEl = doc?.getElementById?.("babyz-petz-case");
  const chestSvg = doc?.getElementById?.("babyz-chest");
  if (!dataEl || !chestSvg) return null;

  let activeStorage = storage;
  if (!activeStorage) {
    try {
      activeStorage = clock.localStorage ?? null;
      void activeStorage?.length;
    } catch {
      activeStorage = null;
    }
  }
  const activeIndexedDB = indexedDB ?? clock.indexedDB ?? globalThis.indexedDB ?? null;

  let bundle;
  try {
    bundle = JSON.parse(dataEl.textContent);
  } catch {
    return null;
  }

  const [, , roomWidth, roomHeight] = (chestSvg.getAttribute("viewBox") ?? "0 0 1024 768").split(" ").map(Number);
  const catalog = Array.isArray(bundle.catalog) ? bundle.catalog : [];
  const catalogByKind = new Map(catalog.map(item => [item.kind, item]));
  const badgePalette = bundle.badgePalette ?? {};
  const i18n = createBrowserI18n();
  const skinStore = activeIndexedDB ? babyzCaseSkinStore({indexedDB: activeIndexedDB, storage: activeStorage}) : null;

  // Image loader cache for bundled skin PNGs, CASEDOOR frames, menu icons, and toy #chest-picture-<kind> frames.
  const imageCache = new Map();
  let scheduleDraw = () => {};

  function loadImage(src, onLoad = null) {
    if (!src) return null;
    if (imageCache.has(src)) {
      const entry = imageCache.get(src);
      if (entry.loaded && onLoad) onLoad(entry.img);
      else if (onLoad) entry.waiters.push(onLoad);
      return entry.loaded ? entry.img : null;
    }
    const ImageCtor = doc.defaultView?.Image ?? globalThis.Image;
    if (typeof ImageCtor !== "function") return null;
    const img = new ImageCtor();
    const entry = {img, loaded: false, failed: false, waiters: onLoad ? [onLoad] : []};
    imageCache.set(src, entry);
    img.addEventListener("load", () => {
      entry.loaded = true;
      for (const fn of entry.waiters.splice(0)) fn(img);
      scheduleDraw();
    }, {once: true});
    img.addEventListener("error", () => {
      entry.failed = true;
      entry.waiters.length = 0;
    }, {once: true});
    img.src = src;
    return null;
  }

  function extractImagePixels(img, expectedWidth = img.naturalWidth || img.width, expectedHeight = img.naturalHeight || img.height) {
    if (!img || !expectedWidth || !expectedHeight) return null;
    const scratch = doc.createElement("canvas");
    scratch.width = expectedWidth;
    scratch.height = expectedHeight;
    const ctx = scratch.getContext?.("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, expectedWidth, expectedHeight);
    try {
      const data = ctx.getImageData(0, 0, expectedWidth, expectedHeight);
      return {width: expectedWidth, height: expectedHeight, data: data.data};
    } catch {
      return null;
    }
  }

  // Species 13x13 popup icons & 115x100 runaway stamp.
  const speciesIcons = {
    pig: scaleMenuImageBlackOnWhite(speciesMask16ToImage(PIG16), 13, 13),
    bunny: scaleMenuImageBlackOnWhite(speciesMask16ToImage(BUNNY16), 13, 13),
    dog: scaleMenuImageBlackOnWhite(speciesMask16ToImage(PIG16), 13, 13),
    cat: scaleMenuImageBlackOnWhite(speciesMask16ToImage(BUNNY16), 13, 13),
  };
  let runawayBitmap = null;

  // Skin state & cache (populated lazily when the Carrying Case is enabled so default Babyz chest startup stays instant).
  const parsedSkins = new Map();
  let currentSkinId = readSelectedCaseSkin(activeStorage);
  let activeSkin = null;
  let skinRequestSeq = 0;
  let caseAssetsRequested = false;

  function ensureActiveSkin() {
    activeSkin ??= getSharedFallbackSkin();
    return activeSkin;
  }

  function ensureCaseAssetsLoaded() {
    ensureActiveSkin();
    if (caseAssetsRequested) return;
    caseAssetsRequested = true;
    for (const [key, src] of Object.entries(bundle.menuIcons ?? {})) {
      loadImage(src, img => {
        if (key === "runaway") {
          runawayBitmap = extractImagePixels(img, 115, 100);
        } else {
          const raw = extractImagePixels(img, 16, 16);
          if (raw) speciesIcons[key] = scaleMenuImageBlackOnWhite(raw, 13, 13);
        }
      });
    }
    for (const {room} of GO_TO_ROOMS) {
      const scene = doc.querySelector?.(`section.house-room[data-room="${room}"] .scene, .scene[data-room="${room}"]`);
      const backdropSrc = scene?.querySelector?.("img.backdrop")?.getAttribute?.("src");
      if (backdropSrc) loadImage(backdropSrc, () => { roomIconCache.delete(room); });
    }
    void applySelectedSkin(currentSkinId);
  }

  const roomIconCache = new Map();

  function buildRoomIcons() {
    const icons = {};
    for (const {room} of GO_TO_ROOMS) {
      if (roomIconCache.has(room)) {
        icons[room] = roomIconCache.get(room);
        continue;
      }
      const scene = doc.querySelector?.(`section.house-room[data-room="${room}"] .scene, .scene[data-room="${room}"]`);
      const backdropEl = scene?.querySelector?.("img.backdrop") ?? null;
      const backdropSrc = backdropEl?.getAttribute?.("src") || backdropEl?.src || "";
      const backdropImg = backdropSrc ? loadImage(backdropSrc, () => { roomIconCache.delete(room); }) : null;
      const sourceImg = backdropImg ?? (backdropEl?.complete && (backdropEl.naturalWidth || backdropEl.width) ? backdropEl : null);
      const sw = sourceImg?.naturalWidth || sourceImg?.width || 0;
      const sh = sourceImg?.naturalHeight || sourceImg?.height || 0;
      if (sourceImg && sw > 0 && sh > 0) {
        const scratch = doc.createElement("canvas");
        scratch.width = 25;
        scratch.height = 25;
        const ctx = scratch.getContext?.("2d");
        if (ctx) {
          const side = Math.min(sw, sh);
          const sx = Math.trunc((sw - side) / 2);
          const sy = Math.trunc((sh - side) / 2);
          ctx.drawImage(sourceImg, sx, sy, side, side, 0, 0, 25, 25);
          for (const child of scene?.children ?? []) {
            if (child === backdropEl || child.hidden || child.tagName?.toLowerCase() !== "img") continue;
            if (child.hasAttribute?.("data-window-audio")) continue;
            const propSrc = child.getAttribute?.("src") || child.src || "";
            const propImg = propSrc ? loadImage(propSrc, () => { roomIconCache.delete(room); }) : null;
            const pImg = propImg ?? (child.complete && (child.naturalWidth || child.width) ? child : null);
            const pw = pImg?.naturalWidth || pImg?.width || 0;
            const ph = pImg?.naturalHeight || pImg?.height || 0;
            if (pImg && pw === sw && ph === sh) {
              ctx.drawImage(pImg, sx, sy, side, side, 0, 0, 25, 25);
            }
          }
          try {
            const imgData = ctx.getImageData(0, 0, 25, 25);
            const icon = {width: 25, height: 25, data: imgData.data};
            roomIconCache.set(room, icon);
            icons[room] = icon;
            continue;
          } catch {}
        }
      }
      icons[room] = makeFallbackRoomIcon(room);
    }
    return icons;
  }

  async function applySelectedSkin(nextId) {
    const normalized = normalizeSelectedCaseSkin(nextId);
    currentSkinId = normalized;
    const req = ++skinRequestSeq;
    if (parsedSkins.has(normalized)) {
      activeSkin = parsedSkins.get(normalized);
      scheduleDraw();
      return;
    }
    if (normalized.startsWith("custom:")) {
      if (skinStore) {
        try {
          const file = await skinStore.readSkin(normalized.slice(7));
          if (req !== skinRequestSeq) return;
          if (file?.bytes) {
            const parsed = parseCaseSkinBmpBytes(file.bytes, file.name);
            parsedSkins.set(normalized, parsed);
            activeSkin = parsed;
            scheduleDraw();
            return;
          }
        } catch {}
      }
      // Fall back to Default when a custom skin was deleted.
      if (normalized !== "Default") return applySelectedSkin("Default");
    }
    const bundled = (bundle.skins ?? []).find(s => s.id.toLowerCase() === normalized.toLowerCase()) ?? bundle.skins?.[0];
    if (!bundled?.src) {
      activeSkin = getSharedFallbackSkin();
      scheduleDraw();
      return;
    }
    const finishFromImg = img => {
      if (req !== skinRequestSeq) return;
      const extracted = extractImagePixels(img, 800, 600);
      if (extracted) {
        const parsed = parseCaseSkinRgba(extracted.data, bundled.name);
        parsedSkins.set(normalized, parsed);
        activeSkin = parsed;
        scheduleDraw();
      }
    };
    const ready = loadImage(bundled.src, finishFromImg);
    if (ready) finishFromImg(ready);
  }

  // Button colors setting.
  let colorOverrides = {};
  const buttonColorSetting = createBabyzCaseButtonColors(activeStorage, colors => {
    colorOverrides = caseButtonOverrides(colors);
    updateSearchTheme();
    scheduleDraw();
  });
  colorOverrides = caseButtonOverrides(buttonColorSetting.value);

  // Cross-game Petz roster + slot framework (allowTakeOut defaults to false in Babyz Reframed).
  const petzFramework = createPetzCaseFramework({
    allowTakeOut: false,
    maxPets: 50,
    indexedDB: activeIndexedDB,
    ...frameworkOptions,
    onChange: () => scheduleDraw(),
  });

  const popups = createBabyzCasePopups(doc, {
    getContainer: () => doc.getElementById("babyz-house") ?? chestSvg.closest(".scene") ?? doc.body,
    getRunawayBitmap: () => runawayBitmap,
  });

  // Persistent Case preferences & state.
  let enabled = false;
  let doorLocked = false;
  let hideSearch = false;
  let hideMenu = false;
  let size = 0; // 0 = Medium (130x230), 1 = Open (307x232), 2 = Folded (145x53)
  let x = Math.max(0, roomWidth - 220);
  let y = Math.max(0, roomHeight - 20 - 230);
  const locks = readLocksState(activeStorage);

  try {
    enabled = activeStorage?.getItem(BABYZ_PETZ_CASE_ENABLED_KEY) === "true";
    doorLocked = activeStorage?.getItem(BABYZ_PETZ_DOOR_LOCKED_KEY) === "true";
    hideSearch = activeStorage?.getItem(BABYZ_PETZ_CASE_HIDE_SEARCH_KEY) === "true";
    hideMenu = activeStorage?.getItem(BABYZ_PETZ_CASE_HIDE_MENU_KEY) === "true";
    const savedState = JSON.parse(activeStorage?.getItem(BABYZ_PETZ_CASE_STATE_KEY) ?? "null");
    if (savedState && typeof savedState === "object") {
      if ([0, 1, 2].includes(savedState.size)) size = savedState.size;
      if (Number.isInteger(savedState.x)) x = savedState.x;
      if (Number.isInteger(savedState.y)) y = savedState.y;
    }
  } catch {}

  // Door & Lock animation state (4e7700).
  let lockFrame = doorLocked ? 9 : 0;
  let lockTimer = null;
  let doorAnim = null; // {sequence: [...], index: 0, timer}

  // Toy inventory scroll, search, cooldowns, and stowed stateful room toys.
  let scrollCol = 0;
  let searchText = "";
  let searchOpen = false;
  let wheelRemainder = 0;
  const cooldowns = new Int32Array(9);
  let cooldownTimer = null;
  const occupied = new Map(); // slotIndex -> {slot, toy, frame, kind, name}

  // Active button / slider / handle drag state.
  let pressedButton = null; // number (0..6, 8..9) | 'arrowUp' | 'arrowDown' | 'search' | 'menu' | 'slider' | 'handle'
  let pointerOutsidePressed = false;
  let activeDrag = null;
  let motion = null;

  // DOM layers in active .scene.
  const canvas = doc.createElement("canvas");
  canvas.id = "babyz-petz-case-canvas";
  canvas.dataset.petzCaseLayer = "canvas";
  canvas.dataset.petzCaseCanvas = "true";
  Object.assign(canvas.style, {
    position: "absolute",
    pointerEvents: "none",
    imageRendering: "pixelated",
  });

  const hitPath = doc.createElementNS("http://www.w3.org/2000/svg", "rect");
  hitPath.setAttribute("data-petz-case-hit", "true");
  hitPath.setAttribute("fill", "transparent");
  hitPath.setAttribute("pointer-events", "all");
  hitPath.setAttribute("tabindex", "0");
  hitPath.setAttribute("role", "group");
  hitPath.setAttribute("aria-label", "Petz Carrying Case");
  hitPath.style.outline = "none";

  // Floating #0b609e Case Search box inside .scene.
  const searchWrap = doc.createElement("div");
  searchWrap.id = "babyz-petz-case-search";
  searchWrap.dataset.petzCaseLayer = "search";
  searchWrap.dataset.caseSearch = "true";
  searchWrap.setAttribute("role", "search");
  searchWrap.hidden = true;
  Object.assign(searchWrap.style, {
    position: "absolute",
    pointerEvents: "none",
  });
  const searchInput = doc.createElement("input");
  searchInput.type = "text";
  searchInput.id = "babyz-petz-case-search-input";
  searchInput.spellcheck = false;
  searchInput.autocomplete = "off";
  searchInput.setAttribute("aria-label", i18n.t("caseSearch.find"));
  Object.assign(searchInput.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    boxSizing: "border-box",
    margin: "0",
    padding: "0 18px 0 19px",
    background: "var(--case-fill,#0b609e)",
    borderTop: "1px solid var(--case-edge,#58c2f3)",
    borderLeft: "1px solid var(--case-edge,#58c2f3)",
    borderRight: "0",
    borderBottom: "0",
    borderRadius: "0",
    color: "var(--case-ink,#fff)",
    caretColor: "var(--case-ink,#fff)",
    font: '700 12px Tahoma,"Microsoft Sans Serif",Arial,sans-serif',
    outline: "none",
    pointerEvents: "auto",
  });
  const searchMagnifierSpan = doc.createElement("span");
  Object.assign(searchMagnifierSpan.style, {
    position: "absolute",
    left: "4px",
    top: "6px",
    width: "1px",
    height: "1px",
    pointerEvents: "none",
    boxShadow: cssBoxShadowGlyph(CASE_MAGNIFIER_ROWS),
  });
  const searchClearBtn = doc.createElement("button");
  searchClearBtn.type = "button";
  searchClearBtn.dataset.caseSearchClear = "true";
  searchClearBtn.setAttribute("aria-label", i18n.t("caseSearch.clear"));
  Object.assign(searchClearBtn.style, {
    position: "absolute",
    right: "0",
    top: "0",
    width: "17px",
    height: "100%",
    margin: "0",
    padding: "0",
    border: "0",
    background: "transparent",
    outline: "none",
    pointerEvents: "auto",
    cursor: "pointer",
  });
  const searchClearIcon = doc.createElement("span");
  Object.assign(searchClearIcon.style, {
    position: "absolute",
    left: "4px",
    top: "7px",
    width: "1px",
    height: "1px",
    pointerEvents: "none",
    boxShadow: cssBoxShadowGlyph(CASE_CLEAR_ROWS),
  });
  searchClearBtn.append(searchClearIcon);
  searchWrap.append(searchInput, searchMagnifierSpan, searchClearBtn);

  function updateSearchTheme() {
    const colors = caseControlColors(colorOverrides, BUTTON_DEFAULTS);
    searchWrap.style.setProperty("--case-ink", `rgb(${colors.glyph.join(",")})`);
    searchWrap.style.setProperty("--case-fill", `rgb(${colors.fill.join(",")})`);
    searchWrap.style.setProperty("--case-edge", `rgb(${colors.edge.join(",")})`);
    searchWrap.style.setProperty("--case-shadow", `rgb(${colors.shadow.join(",")})`);
  }
  updateSearchTheme();

  function closeSearch(focusCase = false) {
    if (!searchOpen && searchText === "") return;
    searchOpen = false;
    searchText = "";
    searchInput.value = "";
    searchWrap.hidden = true;
    scrollCol = 0;
    if (focusCase && hitPath.isConnected) hitPath.focus?.();
    scheduleDraw();
  }

  searchInput.addEventListener("input", () => {
    searchText = searchInput.value;
    scrollCol = 0;
    scheduleDraw();
  });
  searchInput.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      closeSearch(true);
    }
  });
  searchInput.addEventListener("blur", () => {
    if (searchOpen && searchInput.value === "") closeSearch(false);
  });
  searchClearBtn.addEventListener("click", () => closeSearch(true));
  for (const type of ["pointerdown", "pointermove", "pointerup", "click"]) {
    searchWrap.addEventListener(type, event => event.stopPropagation());
  }

  function currentScene() {
    return chestSvg.closest(".scene");
  }

  function saveCaseState() {
    try {
      activeStorage?.setItem(BABYZ_PETZ_CASE_STATE_KEY, JSON.stringify({x, y, size}));
    } catch {}
  }

  function playCaseSound(bank, sound, count = 1, fixedIndex = null) {
    const rand = (clock.Math ?? Math).random();
    const index = fixedIndex !== null ? fixedIndex : Math.floor(rand * 32768) % Math.max(1, count);
    doc.dispatchEvent(new CustomEvent("babyz-petz-case-sound", {detail: {bank, sound, index}}));
  }

  function bodySequenceName(targetSize = size) {
    return targetSize === 1 ? "SizeBA" : targetSize === 2 ? "SizeCA" : "SizeAA";
  }

  function bodyFrame(targetSize = size) {
    const skin = ensureActiveSkin();
    return skin.sequences.get(bodySequenceName(targetSize))?.[0] ??
      getSharedFallbackSkin().sequences.get(bodySequenceName(targetSize))[0];
  }

  function clampPosition(nx, ny, targetSize = size) {
    const body = bodyFrame(targetSize);
    return [
      Math.max(0, Math.min(roomWidth - body.width, Math.round(nx))),
      Math.max(0, Math.min(roomHeight - body.height, Math.round(ny))),
    ];
  }

  // Visible toy rows in the 3x3 ToyzA grid: unlocked catalog entries + any stowed room toys
  // whose kind is outside the catalog (e.g. picked flowers, records) or extra framed photos.
  function isUniqueAvailableInScene(kind, scene) {
    const copies = doc.querySelectorAll(`[data-toy-kind="${kind}"]`);
    return !Array.from(copies).some(toy =>
      toy.dataset.chestSlot === undefined &&
      toy.closest(".scene") === scene &&
      (toy.dataset.shelfSlot !== undefined || toy.ownerSVGElement?.getAttribute("display") !== "none"));
  }

  function stowedItemsForKind(kind) {
    const matches = [];
    for (const entry of occupied.values()) {
      if (entry.kind === kind) matches.push(entry);
    }
    return matches;
  }

  function filteredInventoryEntries() {
    const needle = searchText.trim().toLowerCase();
    const entries = [];
    for (const item of catalog) {
      const unlocked = locks.unlockAll || (locks.keepDefaults && item.starter) || !locks.locked.has(item.id);
      if (!unlocked) continue;
      if (needle && !item.name.toLowerCase().includes(needle)) continue;
      const stowed = stowedItemsForKind(item.kind);
      entries.push({
        type: "catalog",
        id: item.id,
        kind: item.kind,
        name: item.name,
        unique: item.unique,
        stowed: stowed[0] ?? null,
      });
      // If multiple stateful instances of a picture frame are stowed, surface the extra frames too.
      for (let extra = 1; extra < stowed.length; extra++) {
        if (stowed[extra].customVisual) {
          entries.push({
            type: "stowed",
            id: `${item.id}:stowed:${stowed[extra].slot}`,
            kind: item.kind,
            name: item.name,
            unique: false,
            stowed: stowed[extra],
          });
        }
      }
    }
    for (const entry of occupied.values()) {
      if (catalogByKind.has(entry.kind)) continue;
      if (needle && !entry.name.toLowerCase().includes(needle)) continue;
      entries.push({
        type: "stowed",
        id: `stowed:${entry.slot}`,
        kind: entry.kind,
        name: entry.name,
        unique: false,
        stowed: entry,
      });
    }
    return entries;
  }

  function computeLayout() {
    ensureActiveSkin();
    const body = bodyFrame(size);
    const bounds = {left: x, top: y, right: x + body.width, bottom: y + body.height, width: body.width, height: body.height};
    const opening = activeSkin.toolbarOpenings[size];
    const folded = size === 2;
    const tLeft = bounds.left + opening.left;
    const tRight = bounds.left + opening.right;
    const tTop = bounds.top + opening.top;
    const tBottom = bounds.top + opening.bottom;
    const toolbarBottom = folded ? tBottom : tTop + CASE_BUTTON_HEIGHT;

    const columnLeft = tRight - CASE_ARROW_WIDTH;
    const foldRight = folded ? tRight : columnLeft;
    const cameraRight = foldRight - (folded ? 19 : CASE_ARROW_WIDTH - 1);
    const cameraLeft = cameraRight - (folded ? 25 : CASE_BUTTON_WIDTH);

    const buttons = new Array(10).fill(null);
    buttons[folded ? 4 : 3] = {left: tLeft, top: tTop, right: cameraLeft, bottom: toolbarBottom};
    buttons[2] = {left: cameraLeft, top: tTop, right: cameraRight, bottom: toolbarBottom};
    buttons[6] = {left: cameraRight, top: tTop, right: foldRight, bottom: toolbarBottom};

    let arrowUp = null, arrowDown = null;
    if (!folded) {
      buttons[5] = {left: columnLeft, top: tTop, right: tRight, bottom: toolbarBottom};
      const middle = toolbarBottom + Math.ceil((tBottom - toolbarBottom) / 2);
      const visiblePets = petzFramework.visibleSlots();
      for (let i = 0; i < 2; i++) {
        const hasPet = Boolean(visiblePets[i]);
        const rowTop = i ? middle : toolbarBottom;
        const rowBottom = i ? tBottom : middle;
        buttons[i] = {left: tLeft + (hasPet ? 22 : 0), top: rowTop, right: columnLeft, bottom: rowBottom};
        buttons[8 + i] = hasPet ? {left: tLeft, top: rowTop, right: tLeft + 22, bottom: rowBottom} : null;
      }
      arrowUp = {left: columnLeft, top: buttons[0].top, right: columnLeft + CASE_ARROW_WIDTH, bottom: buttons[0].bottom};
      arrowDown = {left: columnLeft, top: buttons[1].top, right: columnLeft + CASE_ARROW_WIDTH, bottom: buttons[1].bottom};
    }

    // Pet door & padlock (size 0 and 1).
    let doorRect = null, lockRect = null;
    if (!folded) {
      const door0 = bundle.door?.DoorA?.[0] ?? {left: 30, top: 124, width: 84, height: 98};
      const lock0 = bundle.door?.LockA?.[0] ?? {left: 21, top: 189, width: 42, height: 28};
      doorRect = {
        left: bounds.left + door0.left - 9,
        top: bounds.top + door0.top - 6,
        right: bounds.left + door0.left - 9 + door0.width,
        bottom: bounds.top + door0.top - 6 + door0.height,
      };
      lockRect = {
        left: bounds.left + lock0.left - 9,
        top: bounds.top + lock0.top - 6,
        right: bounds.left + lock0.left - 9 + lock0.width,
        bottom: bounds.top + lock0.top - 6 + lock0.height,
      };
    }

    // ToyzA 3x3 grid and horizontal Scroll_Cursor knob (size 1).
    let gridRect = null, cells = [], sliderRect = null, trackStart = 0, trackEnd = 0;
    const entries = size === 1 ? filteredInventoryEntries() : [];
    const totalCols = Math.ceil(entries.length / 3);
    const scrollRange = Math.max(1, totalCols - 3 + 1);
    if (scrollCol >= scrollRange) scrollCol = Math.max(0, scrollRange - 1);

    if (size === 1) {
      const toyzCrop = activeSkin.sequences.get("ToyzA")?.[0];
      const gx = bounds.left + (toyzCrop?.offsetX ?? 125);
      const gy = bounds.top + (toyzCrop?.offsetY ?? 50);
      const gw = toyzCrop?.width ?? 152;
      const gh = toyzCrop?.height ?? 164;
      gridRect = {left: gx, top: gy, right: gx + gw, bottom: gy + gh, width: gw, height: gh};
      const cellW = Math.trunc(gw / 3);
      for (let i = 0; i < 9; i++) {
        const col = Math.trunc(i / 3);
        const row = i % 3;
        const [rTop, rBottom] = gh === 164
          ? TOYZA_SHELF_RANGES[row]
          : [Math.trunc((row * gh) / 3), Math.trunc(((row + 1) * gh) / 3)];
        cells.push({
          left: gx + col * cellW,
          top: gy + rTop,
          right: col === 2 ? gx + gw : gx + (col + 1) * cellW,
          bottom: gy + rBottom,
        });
      }
      const knobCrop = activeSkin.sequences.get("Scroll_Cursor")?.[pressedButton === "slider" && !pointerOutsidePressed ? 1 : 0] ??
        activeSkin.sequences.get("Scroll_Cursor")?.[0];
      const kw = knobCrop?.width ?? 19;
      const kh = knobCrop?.height ?? 11;
      const ky = bounds.top + (knobCrop?.offsetY ?? 213);
      trackStart = gx + 8;
      trackEnd = gx + gw - 12;
      const maxSteps = Math.max(1, scrollRange - 1);
      const knobCenterX = scrollRange <= 1
        ? gx + 5
        : gx + 5 + Math.trunc(((gw - 15) * scrollCol) / maxSteps);
      const kx = Math.round(knobCenterX - Math.trunc(kw / 2));
      sliderRect = {left: kx, top: ky, right: kx + kw, bottom: ky + kh, width: kw, height: kh};
    }

    // Extra Case controls: 22x24 Search Magnifier and 22x24 Menu Bar Toggle.
    const searchBtnRect = size === 1 && !hideSearch && gridRect
      ? {
          left: gridRect.right + 4,
          top: tTop,
          right: gridRect.right + 4 + CASE_BUTTON_WIDTH,
          bottom: tTop + CASE_BUTTON_HEIGHT,
        }
      : null;

    const menuBtnRect = (size === 0 || size === 1) && !hideMenu
      ? {
          left: size === 1 && gridRect ? gridRect.right + 4 : bounds.right - CASE_BUTTON_WIDTH - 2,
          top: bounds.bottom - CASE_BUTTON_HEIGHT - 8,
          right: (size === 1 && gridRect ? gridRect.right + 4 : bounds.right - CASE_BUTTON_WIDTH - 2) + CASE_BUTTON_WIDTH,
          bottom: bounds.bottom - 8,
        }
      : null;

    // Handle drag zone (4e26c0).
    const handleRect = folded
      ? {
          left: bounds.left,
          top: bounds.top + Math.trunc((bounds.height - 26) / 2),
          right: bounds.left + 22,
          bottom: bounds.bottom - Math.trunc((bounds.height - 26) / 2),
        }
      : {
          left: bounds.left + 20,
          top: bounds.top,
          right: bounds.right - 20,
          bottom: bounds.top + 25,
        };

    // Union surface bounds for canvas and SVG hit rect.
    let uLeft = bounds.left, uTop = bounds.top, uRight = bounds.right, uBottom = bounds.bottom;
    for (const r of [doorRect, lockRect, sliderRect, searchBtnRect, menuBtnRect]) {
      if (!r) continue;
      if (r.left < uLeft) uLeft = r.left;
      if (r.top < uTop) uTop = r.top;
      if (r.right > uRight) uRight = r.right;
      if (r.bottom > uBottom) uBottom = r.bottom;
    }

    return {
      body,
      bounds,
      buttons,
      arrowUp,
      arrowDown,
      doorRect,
      lockRect,
      gridRect,
      cells,
      entries,
      scrollRange,
      sliderRect,
      trackStart,
      trackEnd,
      searchBtnRect,
      menuBtnRect,
      handleRect,
      surface: {left: uLeft, top: uTop, right: uRight, bottom: uBottom, width: uRight - uLeft, height: uBottom - uTop},
    };
  }

  function syncScenePlacement(layout) {
    const scene = currentScene();
    if (!scene) return;
    const clearCaseDebug = () => {
      delete chestSvg.dataset.petzCaseActive;
      delete chestSvg.dataset.petzCaseGrid;
      delete chestSvg.dataset.petzCaseCells;
      delete chestSvg.dataset.petzCaseButtons;
      delete chestSvg.dataset.petzCaseDoor;
      delete chestSvg.dataset.petzCaseSlider;
    };
    if (!enabled) {
      canvas.remove();
      searchWrap.remove();
      hitPath.remove();
      clearCaseDebug();
      return;
    }
    chestSvg.dataset.petzCaseActive = "true";
    chestSvg.setAttribute("opacity", "0");
    chestSvg.setAttribute("pointer-events", "none");
    if (hitPath.parentNode !== chestSvg) chestSvg.append(hitPath);
    if (canvas.parentNode !== scene) scene.append(canvas);
    if (searchWrap.parentNode !== scene) scene.append(searchWrap);

    const {
      bounds, surface, gridRect, cells, buttons, arrowUp, arrowDown,
      doorRect, lockRect, sliderRect, searchBtnRect, menuBtnRect, handleRect,
    } = layout;
    const fmt = r => r ? `${r.left},${r.top},${r.right},${r.bottom}` : "";
    chestSvg.dataset.drawRect = fmt(bounds);
    if (size === 1 && gridRect) {
      chestSvg.dataset.petzCaseGrid = fmt(gridRect);
      chestSvg.dataset.petzCaseCells = (cells ?? []).map(fmt).filter(Boolean).join(";");
      if (sliderRect) chestSvg.dataset.petzCaseSlider = fmt(sliderRect);
      else delete chestSvg.dataset.petzCaseSlider;
    } else {
      delete chestSvg.dataset.petzCaseGrid;
      delete chestSvg.dataset.petzCaseCells;
      delete chestSvg.dataset.petzCaseSlider;
    }
    const btnRects = [...(buttons ?? []).filter(Boolean), arrowUp, arrowDown, searchBtnRect, menuBtnRect, handleRect]
      .map(fmt)
      .filter(Boolean);
    if (btnRects.length) chestSvg.dataset.petzCaseButtons = btnRects.join(";");
    else delete chestSvg.dataset.petzCaseButtons;
    const doorRects = [doorRect, lockRect].map(fmt).filter(Boolean);
    if (doorRects.length) chestSvg.dataset.petzCaseDoor = doorRects.join(";");
    else delete chestSvg.dataset.petzCaseDoor;
    hitPath.setAttribute("x", String(surface.left));
    hitPath.setAttribute("y", String(surface.top));
    hitPath.setAttribute("width", String(surface.width));
    hitPath.setAttribute("height", String(surface.height));

    canvas.style.left = `${(surface.left / roomWidth) * 100}%`;
    canvas.style.top = `${(surface.top / roomHeight) * 100}%`;
    canvas.style.width = `${(surface.width / roomWidth) * 100}%`;
    canvas.style.height = `${(surface.height / roomHeight) * 100}%`;
    canvas.style.zIndex = chestSvg.style.zIndex;

    if (size === 1 && searchOpen && !hideSearch && gridRect) {
      const sLeft = gridRect.left - 2;
      const sWidth = gridRect.width - 1;
      const sTop = bounds.top - SEARCH_FIELD_HEIGHT - SEARCH_GAP >= 0
        ? bounds.top - SEARCH_FIELD_HEIGHT - SEARCH_GAP
        : bounds.bottom + SEARCH_GAP;
      searchWrap.hidden = false;
      searchWrap.style.left = `${(sLeft / roomWidth) * 100}%`;
      searchWrap.style.top = `${(sTop / roomHeight) * 100}%`;
      searchWrap.style.width = `${(sWidth / roomWidth) * 100}%`;
      searchWrap.style.height = `${(SEARCH_FIELD_HEIGHT / roomHeight) * 100}%`;
      searchWrap.style.zIndex = chestSvg.style.zIndex;
    } else {
      searchWrap.hidden = true;
    }
  }

  function toyPreviewImages(entry) {
    const extractImages = node => {
      if (!node) return [];
      if (node.localName === "image" || node.tagName?.toLowerCase() === "image") return [node];
      return Array.from(node.querySelectorAll?.("image") ?? []);
    };
    if (entry.stowed?.customVisual && entry.stowed.frame) {
      const custom = extractImages(entry.stowed.frame);
      if (custom.length) return custom;
    }
    const def = doc.getElementById(`chest-picture-${entry.kind}`);
    const stock = extractImages(def);
    if (stock.length) return stock;
    return extractImages(entry.stowed?.frame);
  }

  function paintCase() {
    if (!enabled) {
      syncScenePlacement(null);
      return;
    }
    ensureCaseAssetsLoaded();
    const layout = computeLayout();
    syncScenePlacement(layout);

    const {surface, bounds, body, buttons, arrowUp, arrowDown, gridRect, cells, entries, sliderRect, searchBtnRect, menuBtnRect} = layout;
    const W = surface.width, H = surface.height;
    if (W <= 0 || H <= 0) return;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return;

    const out = new Uint8ClampedArray(W * H * 4);
    const ox = surface.left, oy = surface.top;
    const putRgb = (px, py, [r, g, b]) => {
      const lx = px - ox, ly = py - oy;
      if (lx < 0 || lx >= W || ly < 0 || ly >= H) return;
      const at = (ly * W + lx) * 4;
      out[at] = r;
      out[at + 1] = g;
      out[at + 2] = b;
      out[at + 3] = 255;
    };

    const blitSkinCrop = (crop, destLeft, destTop, clip = null) => {
      if (!crop) return;
      const src = activeSkin.rgba;
      for (let sy = 0; sy < crop.height; sy++) {
        const py = destTop + sy;
        if (clip && (py < clip.top || py >= clip.bottom)) continue;
        const srcRow = ((crop.top + sy) * 800 + crop.left) * 4;
        for (let sx = 0; sx < crop.width; sx++) {
          const px = destLeft + sx;
          if (clip && (px < clip.left || px >= clip.right)) continue;
          const p = srcRow + sx * 4;
          const r = src[p], g = src[p + 1], b = src[p + 2];
          if (isTransparentSkinRgb(r, g, b)) continue;
          putRgb(px, py, [r, g, b]);
        }
      }
    };

    // 1. Paint Case body.
    blitSkinCrop(body, bounds.left, bounds.top);

    const skinColors = activeSkin.skinColors;
    const buttonColors = caseControlColors(colorOverrides, skinColors);
    const toolbarColors = pressed => pressed
      ? {...buttonColors, fill: buttonColors.fill.map((c, k) => Math.round((c + buttonColors.shadow[k]) / 2))}
      : buttonColors;
    const isPressed = id => pressedButton === id && !pointerOutsidePressed;

    const paintFace = (cell, colors, glyph, pressed, toolbar = null) => {
      if (!cell) return;
      let gx = 0, gy = 0;
      if (glyph) {
        if (toolbar) {
          gx = caseContentStart(cell.left, cell.right, glyph[0].length, toolbar.last);
          gy = caseContentStart(cell.top, cell.bottom, glyph.length, toolbar.folded);
        } else {
          gx = Math.min(cell.right - 2 - glyph[0].length, cell.left + Math.floor((cell.right - cell.left - glyph[0].length) / 2) + Number(pressed));
          gy = cell.top + Math.floor((cell.bottom - cell.top - glyph.length) / 2) + Number(pressed);
        }
      }
      for (let py = cell.top; py < cell.bottom; py++) {
        for (let px = cell.left; px < cell.right; px++) {
          let c = colors.fill;
          if (toolbar) {
            if (px === cell.left || py === cell.top || (toolbar.last && px === cell.right - 1) || (toolbar.folded && py === cell.bottom - 1)) {
              c = colors.edge;
            }
          } else if (px === cell.left || py === cell.top) {
            c = pressed ? colors.shadow : colors.edge;
          } else if (px === cell.right - 1 || py === cell.bottom - 1) {
            c = pressed ? colors.edge : colors.shadow;
          }
          if (glyph && glyph[py - gy]?.[px - gx] === "#") c = colors.glyph;
          putRgb(px, py, c);
        }
      }
    };

    // 2. Paint pet slot rows, species badges, paging arrows, and connected grid (size 0 and 1).
    const pendingBadges = [];
    if (size === 0 || size === 1) {
      const visiblePets = petzFramework.visibleSlots();
      const rowLeft = buttons[3].left, rowRight = buttons[6].right;
      for (let i = 0; i < 2; i++) {
        const cell = buttons[i];
        const pet = visiblePets[i];
        const pressed = isPressed(i);
        const seq = activeSkin.sequences.get(i === 0 ? "ButtA" : "ButtB") ?? [];
        const crop = seq[(pet ? 2 : 0) + (pressed ? 1 : 0)] ?? seq[0];
        if (crop && crop.width > 4) {
          const fullRow = {left: rowLeft, top: cell.top, right: rowRight, bottom: cell.bottom};
          // Left 2px cap, tiled middle span, right 2px cap.
          blitSkinCrop({...crop, width: 2}, fullRow.left, fullRow.top, fullRow);
          for (let rx = fullRow.left + 2; rx < fullRow.right - 2;) {
            const span = Math.min(fullRow.right - 2 - rx, crop.width - 4);
            blitSkinCrop({...crop, left: crop.left + 2, width: span}, rx, fullRow.top, fullRow);
            rx += span;
          }
          blitSkinCrop({...crop, left: crop.left + crop.width - 2, width: 2}, fullRow.right - 2, fullRow.top, fullRow);
        }
        if (colorOverrides.nativeCaseBackgroundRgb) {
          paintFace(cell, buttonColors, null, pressed);
        }
        if (pet && buttons[8 + i]) {
          const iconCell = buttons[8 + i];
          const iconPressed = isPressed(8 + i);
          if (pet.species === "pig" || pet.species === "bunny") {
            pendingBadges.push({type: "special", iconCell, pet, pressed: iconPressed, lastRow: i === 1});
          } else {
            const baseIdx = (pet.female ? 0 : 4) + (pet.species === "dog" ? 2 : 0) + (iconPressed ? 1 : 0);
            const iconSeq = activeSkin.sequences.get(i === 0 ? "ButtIconA" : "ButtIconB") ?? [];
            const iconCrop = iconSeq[baseIdx];
            const stockBadge = iconCrop && activeSkin.badgeFrames[iconCrop.cropIndex];
            if (stockBadge) {
              pendingBadges.push({type: "stock", iconCell, badge: stockBadge, lastRow: i === 1});
            } else if (iconCrop) {
              const dx = 1;
              const dy = Math.max(0, Math.ceil((iconCell.bottom - iconCell.top - iconCrop.height) / 2));
              blitSkinCrop(iconCrop, iconCell.left + dx, iconCell.top + dy, iconCell);
            }
          }
        }
      }

      // Paging arrows (13px wide).
      const themedArrows = Boolean(colorOverrides.nativeCaseBackgroundRgb || colorOverrides.nativeCaseTextRgb);
      const arrowColors = caseControlColors(colorOverrides, themedArrows ? skinColors : ARROW_DEFAULTS);
      for (const [step, rect, key] of [[-1, arrowUp, "arrowUp"], [1, arrowDown, "arrowDown"]]) {
        if (!rect) continue;
        const on = petzFramework.canScroll(step);
        const pressed = isPressed(key);
        const glyph = step < 0 ? UP_ARROW_GLYPH : DOWN_ARROW_GLYPH;
        for (let py = rect.top; py < rect.bottom; py++) {
          for (let px = rect.left; px < rect.right; px++) {
            const c = (py === rect.top || px === rect.left)
              ? (pressed ? arrowColors.shadow : arrowColors.edge)
              : (py === rect.bottom - 1 || px === rect.right - 1)
                ? (pressed ? arrowColors.edge : arrowColors.shadow)
                : arrowColors.fill;
            putRgb(px, py, c);
          }
        }
        const gx = caseContentStart(rect.left, rect.right, glyph[0].length, true);
        const gy = caseContentStart(rect.top, rect.bottom, glyph.length, step > 0);
        for (let pass = 0; pass < 2; pass++) {
          for (let ry = 0; ry < glyph.length; ry++) {
            for (let rx = 0; rx < glyph[ry].length; rx++) {
              if (glyph[ry][rx] !== "X") continue;
              if (pass === 0) {
                if (on && !pressed) putRgb(gx + rx + 1, gy + ry + 1, arrowColors.shadow);
              } else {
                putRgb(gx + rx, gy + ry, on ? arrowColors.glyph : arrowColors.disabled);
              }
            }
          }
        }
      }

      // Connected grid cleanup and shared 1px dividers (4e40e0 createNativeCaseConnectedGrid).
      const gridCells = [buttons[3], buttons[2], buttons[6], buttons[5]];
      const leftEdge = buttons[3].left;
      for (let i = 0; i < 2; i++) {
        const row = buttons[i];
        if (row.left > leftEdge) {
          gridCells.push({left: leftEdge, top: row.top, right: row.left, bottom: row.bottom});
        }
        gridCells.push(row);
        gridCells.push(i === 0 ? arrowUp : arrowDown);
      }
      let gLeft = Infinity, gTop = Infinity, gRight = -Infinity, gBottom = -Infinity;
      for (const c of gridCells) {
        if (!c) continue;
        if (c.left < gLeft) gLeft = c.left;
        if (c.top < gTop) gTop = c.top;
        if (c.right > gRight) gRight = c.right;
        if (c.bottom > gBottom) gBottom = c.bottom;
        for (let py = c.top; py < c.bottom; py++) {
          for (let px = c.left; px < c.right; px++) {
            if (px < c.left + 2 || px >= c.right - 2 || py < c.top + 2 || py >= c.bottom - 2) {
              putRgb(px, py, buttonColors.fill);
            }
          }
        }
      }
      for (const c of gridCells) {
        if (!c) continue;
        for (let px = c.left; px < c.right; px++) putRgb(px, c.top, buttonColors.edge);
        for (let py = c.top; py < c.bottom; py++) putRgb(c.left, py, buttonColors.edge);
      }
      if (Number.isFinite(gLeft)) {
        for (let px = gLeft; px < gRight; px++) putRgb(px, gBottom - 1, buttonColors.edge);
        for (let py = gTop; py < gBottom; py++) putRgb(gRight - 1, py, buttonColors.edge);
      }
    }

    // 3. Paint stock/special species badges and toolbar faces (Go To, Camera, Fold, Inventory).
    for (const item of pendingBadges) {
      if (item.type === "stock") {
        const colors = {...toolbarColors(item.badge.pressed), glyph: item.badge.ink};
        paintFace(item.iconCell, colors, item.badge.glyph, item.badge.pressed, {last: false, folded: item.lastRow});
      } else {
        const mask = item.pet.species === "pig" ? PIG19 : BUNNY19;
        const colors = toolbarColors(item.pressed);
        paintFace(item.iconCell, colors, null, item.pressed, {last: false, folded: item.lastRow});
        const fillColor = item.pet.female
          ? (badgePalette[item.pressed ? "72" : "70"] ?? [234, 153, 216])
          : (badgePalette[item.pressed ? "154" : "152"] ?? [173, 201, 244]);
        const dx = Math.max(0, Math.ceil((item.iconCell.right - item.iconCell.left - 19) / 2));
        const dy = Math.max(0, Math.ceil((item.iconCell.bottom - item.iconCell.top - 18) / 2));
        for (let my = 0; my < 18; my++) {
          for (let mx = 0; mx < 19; mx++) {
            const sx = item.pressed ? mx - 1 : mx, sy = item.pressed ? my - 1 : my;
            if (sx >= 0 && sy >= 0 && mask[sy][sx] === "#") {
              putRgb(item.iconCell.left + dx + mx, item.iconCell.top + dy + my, fillColor);
            }
          }
        }
      }
    }

    const folded = size === 2;
    const toolbarIndices = folded ? [4, 2, 6] : [3, 2, 6, 5];
    for (const idx of toolbarIndices) {
      const cell = buttons[idx];
      if (!cell) continue;
      const pressed = isPressed(idx);
      const offset = (pressed ? 1 : 0) + (idx === 5 && size === 1 ? 2 : 0) + (idx === 6 && !folded ? 2 : 0);
      const glyph = idx === 5 || idx === 6 ? caseToolbarGlyph(idx, offset) : null;
      const colors = toolbarColors(pressed);
      paintFace(cell, colors, glyph, pressed, {last: idx === toolbarIndices.at(-1), folded});
      if (idx === 2) {
        const camSource = activeSkin.cameraFrames[pressed ? 1 : 0];
        const base = skinColors.fill;
        const weight = base.map(v => 255 - v);
        const square = weight.reduce((sum, w) => sum + w * w, 0);
        const cLeft = caseContentStart(cell.left, cell.right, 19);
        const cTop = caseContentStart(cell.top, cell.bottom, 18, folded);
        for (let cy = 0; cy < 18; cy++) {
          for (let cx = 0; cx < 19; cx++) {
            const s = (cy * 19 + cx) * 3;
            const light = (camSource[s] - base[0]) * weight[0] +
              (camSource[s + 1] - base[1]) * weight[1] +
              (camSource[s + 2] - base[2]) * weight[2];
            const alpha = square
              ? Math.max(0, Math.min(1, light / square))
              : 1 - Math.min(camSource[s], camSource[s + 1], camSource[s + 2]) / 255;
            putRgb(cLeft + cx, cTop + cy, [
              Math.round(colors.fill[0] + (colors.glyph[0] - colors.fill[0]) * alpha),
              Math.round(colors.fill[1] + (colors.glyph[1] - colors.fill[1]) * alpha),
              Math.round(colors.fill[2] + (colors.glyph[2] - colors.fill[2]) * alpha),
            ]);
          }
        }
      }
    }

    // 4. Paint Scroll_Cursor knob (size 1).
    if (size === 1 && sliderRect) {
      const knobSeq = activeSkin.sequences.get("Scroll_Cursor") ?? [];
      const knobCrop = knobSeq[isPressed("slider") ? 1 : 0] ?? knobSeq[0];
      blitSkinCrop(knobCrop, sliderRect.left, sliderRect.top);
    }

    // 5. Paint standalone 22x24 Search Magnifier and Menu Bar Toggle buttons.
    const extraColors = caseControlColors(colorOverrides, BUTTON_DEFAULTS);
    for (const [rect, rows, id] of [
      [searchBtnRect, CASE_SEARCH_ROWS, "search"],
      [menuBtnRect, CASE_MENU_ROWS, "menu"],
    ]) {
      if (!rect) continue;
      const pressed = isPressed(id);
      const fill = pressed
        ? extraColors.fill.map((c, k) => Math.round((c + extraColors.shadow[k]) / 2))
        : extraColors.fill;
      for (let py = 0; py < CASE_BUTTON_HEIGHT; py++) {
        for (let px = 0; px < CASE_BUTTON_WIDTH; px++) {
          const edge = px === 0 || px === CASE_BUTTON_WIDTH - 1 || py === 0 || py === CASE_BUTTON_HEIGHT - 1;
          putRgb(rect.left + px, rect.top + py, edge ? extraColors.edge : fill);
        }
      }
      const gLeft = Math.trunc((CASE_BUTTON_WIDTH - rows[0].length) / 2);
      const gTop = Math.trunc((CASE_BUTTON_HEIGHT - rows.length) / 2);
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === "X") putRgb(rect.left + gLeft + rx, rect.top + gTop + ry, extraColors.glyph);
        }
      });
    }

    // Flush pixel buffer to canvas.
    if (typeof ImageData === "function") {
      ctx.putImageData(new ImageData(out, W, H), 0, 0);
    } else {
      const imageData = ctx.createImageData(W, H);
      imageData.data.set(out);
      ctx.putImageData(imageData, 0, 0);
    }

    // 6. Draw crisp "Go To" and "Pick A Pet" / pet-name labels.
    ctx.save();
    ctx.font = '700 10px Tahoma, "Microsoft Sans Serif", sans-serif';
    ctx.fillStyle = `rgb(${buttonColors.glyph.join(",")})`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    const drawCellLabel = (cell, text, delta = 0) => {
      if (!cell) return;
      const cx = (cell.left + cell.right) / 2 - ox + delta;
      const cy = (cell.top + cell.bottom) / 2 - oy + delta;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cell.left + 1 - ox, cell.top - oy, Math.max(0, cell.right - cell.left - 2), cell.bottom - cell.top);
      ctx.clip();
      ctx.fillText(text, cx, cy + 0.5);
      ctx.restore();
    };

    const goToIdx = folded ? 4 : 3;
    drawCellLabel(buttons[goToIdx], "Go To", isPressed(goToIdx) ? 1 : 0);

    if (!folded) {
      const visiblePets = petzFramework.visibleSlots();
      for (let i = 0; i < 2; i++) {
        const label = visiblePets[i] ? visiblePets[i].name : "Pick A Pet";
        drawCellLabel(buttons[i], label, 0);
      }
    }
    ctx.restore();

    // 7. Draw CASEDOOR and animated LockA (size 0 and 1).
    if (!folded && bundle.door) {
      const currentDoorFrame = doorAnim
        ? doorAnim.frames[doorAnim.index]
        : bundle.door.DoorA?.[0];
      if (currentDoorFrame?.src) {
        const doorImg = loadImage(currentDoorFrame.src);
        if (doorImg) {
          ctx.drawImage(
            doorImg,
            bounds.left + currentDoorFrame.left - 9 - ox,
            bounds.top + currentDoorFrame.top - 6 - oy,
            currentDoorFrame.width,
            currentDoorFrame.height,
          );
        }
      }
      if (!doorAnim) {
        const lockEntry = bundle.door.LockA?.[lockFrame] ?? bundle.door.LockA?.[0];
        if (lockEntry?.src) {
          const lockImg = loadImage(lockEntry.src);
          if (lockImg) {
            ctx.drawImage(
              lockImg,
              bounds.left + lockEntry.left - 9 - ox,
              bounds.top + lockEntry.top - 6 - oy,
              lockEntry.width,
              lockEntry.height,
            );
          }
        }
      }
    }

    // 8. Draw 3x3 ToyzA inventory thumbnails (size 1).
    if (size === 1 && gridRect) {
      const scene = currentScene();
      ctx.save();
      ctx.beginPath();
      ctx.rect(gridRect.left - ox, gridRect.top - oy, gridRect.width, gridRect.height);
      ctx.clip();
      for (let i = 0; i < 9; i++) {
        if (cooldowns[i] > 0) continue;
        const shownIndex = scrollCol * 3 + i;
        if (shownIndex < 0 || shownIndex >= entries.length) continue;
        const entry = entries[shownIndex];
        if (entry.unique && !entry.stowed && scene && !isUniqueAvailableInScene(entry.kind, scene)) continue;
        const imgs = toyPreviewImages(entry);
        if (!imgs.length) continue;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        const parts = [];
        for (const node of imgs) {
          const href = node.getAttribute("href") ?? node.getAttribute("xlink:href") ?? "";
          const ix = Number(node.getAttribute("x") ?? 0);
          const iy = Number(node.getAttribute("y") ?? 0);
          const iw = Number(node.getAttribute("width") ?? 0);
          const ih = Number(node.getAttribute("height") ?? 0);
          if (!href || iw <= 0 || ih <= 0) continue;
          if (ix < minX) minX = ix;
          if (iy < minY) minY = iy;
          if (ix + iw > maxX) maxX = ix + iw;
          if (iy + ih > maxY) maxY = iy + ih;
          parts.push({href, ix, iy, iw, ih});
        }
        if (!parts.length) continue;
        const cell = cells[i];
        const {scale, originX, originY} = fitCasePreviewBounds(cell, minX, minY, maxX, maxY);
        ctx.save();
        ctx.beginPath();
        ctx.rect(cell.left - ox, cell.top - oy, cell.right - cell.left, cell.bottom - cell.top);
        ctx.clip();
        if ("imageSmoothingEnabled" in ctx) ctx.imageSmoothingEnabled = false;
        for (const part of parts) {
          const img = loadImage(part.href);
          if (!img) continue;
          const dx = Math.round(originX - ox + (part.ix - minX) * scale);
          const dy = Math.round(originY - oy + (part.iy - minY) * scale);
          const dw = Math.max(1, Math.round(part.iw * scale));
          const dh = Math.max(1, Math.round(part.ih * scale));
          ctx.drawImage(img, dx, dy, dw, dh);
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  scheduleDraw = paintCase;

  // LockA 10-frame animation (4e7700: 0 = unlocked, 9 = locked).
  function stepLockAnimation() {
    lockTimer = null;
    const target = doorLocked ? 9 : 0;
    if (lockFrame === target) return;
    const old = lockFrame;
    lockFrame = doorLocked ? Math.min(9, old + 1) : Math.max(0, old - 1);
    if (doorLocked && old === 1) playCaseSound("door", "lockOpen", 3);
    else if (!doorLocked && old === 8) playCaseSound("door", "lockShut", 3);
    paintCase();
    if (lockFrame !== target) {
      lockTimer = clock.setTimeout(stepLockAnimation, 30);
    }
  }

  function setDoorLocked(next, animate = true) {
    const locked = Boolean(next);
    if (doorLocked === locked && (!animate || lockFrame === (locked ? 9 : 0))) return;
    doorLocked = locked;
    try {
      activeStorage?.setItem(BABYZ_PETZ_DOOR_LOCKED_KEY, String(doorLocked));
    } catch {}
    if (lockTimer !== null) {
      clock.clearTimeout(lockTimer);
      lockTimer = null;
    }
    if (!animate || !enabled) {
      lockFrame = doorLocked ? 9 : 0;
      paintCase();
      return;
    }
    stepLockAnimation();
  }

  function swingPetDoor() {
    if (doorLocked || doorAnim) return;
    const openSeq = bundle.door?.OpenBackA ?? [];
    const restSeq = bundle.door?.BackA ?? [];
    const shutSeq = bundle.door?.ShutBackA ?? [];
    const frames = [...openSeq, ...restSeq, ...shutSeq];
    if (!frames.length) return;
    playCaseSound("door", "open", 8);
    doorAnim = {frames, index: 0, timer: null, playedShut: false};
    const advance = () => {
      if (!doorAnim) return;
      if (doorAnim.index === openSeq.length + restSeq.length && !doorAnim.playedShut) {
        doorAnim.playedShut = true;
        playCaseSound("door", "open", 8);
      }
      paintCase();
      doorAnim.index++;
      if (doorAnim.index < doorAnim.frames.length) {
        doorAnim.timer = clock.setTimeout(advance, 30);
      } else {
        doorAnim = null;
        paintCase();
      }
    };
    advance();
  }

  // 14-tick slot refill countdown (SpriteCloset / Sprite_Case).
  function startSlotCooldown(cellIndex) {
    cooldowns[cellIndex] = 14;
    paintCase();
    if (cooldownTimer !== null) return;
    const tick = () => {
      cooldownTimer = null;
      let any = false;
      for (let i = 0; i < 9; i++) {
        if (cooldowns[i] > 0) {
          if (cooldowns[i] === 1 && size === 1 && enabled) {
            playCaseSound("case", "open", 1, 0);
          }
          cooldowns[i]--;
          if (cooldowns[i] > 0) any = true;
        }
      }
      paintCase();
      if (any) cooldownTimer = clock.setTimeout(tick, 30);
    };
    cooldownTimer = clock.setTimeout(tick, 30);
  }

  // Floor physics (AlpoSprite::DoDefaultPhysics: cap 15, friction 70, floorOffset 20).
  function startFall(dx = 0, dy = 0, fromRest = false) {
    motion?.stop();
    motion = null;
    const scene = currentScene();
    if (!scene || !enabled) return;
    const speed = Math.hypot(dx, dy);
    const scale = speed > 15 ? 15 / speed : 1;
    const detail = {
      toy: chestSvg,
      scene,
      width: roomWidth,
      height: roomHeight,
      dx: dx * scale,
      dy: dy * scale,
      fromRest,
      landsOnLedges: false,
      elasticity: 0,
      friction: () => 70,
      position: () => [x, y],
      place([nx, ny]) {
        [x, y] = clampPosition(nx, ny);
        paintCase();
      },
      bounds() {
        const b = bodyFrame(size);
        return {left: 0, top: 0, right: b.width, bottom: b.height};
      },
      contact() {
        playCaseSound("case", "thud", 1);
      },
      rest() {
        motion = null;
        saveCaseState();
      },
    };
    doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail}));
    motion = detail.stop ? detail : null;
  }

  function setCaseSize(nextSize) {
    if (nextSize === size) return;
    const prevBody = bodyFrame(size);
    const prevBottom = y + prevBody.height;
    size = nextSize;
    if (size !== 1) closeSearch(false);
    popups.close();
    const nextBody = bodyFrame(size);
    if (size === 2) {
      // Folded Case keeps its top-left near the handle, then falls to the floor.
      [x, y] = clampPosition(x, y, 2);
      paintCase();
      startFall(0, 0, true);
    } else {
      // Unfolding near the floor stands the upright Case on the same floor line.
      const desiredY = prevBottom >= roomHeight - 25 ? prevBottom - nextBody.height : y;
      [x, y] = clampPosition(x, desiredY, size);
      paintCase();
      startFall(0, 0, true);
    }
    saveCaseState();
  }

  // Coordinate conversions.
  function roomPointFromEvent(event) {
    const scene = currentScene();
    const box = (scene ?? chestSvg).getBoundingClientRect?.();
    if (!box?.width || !box?.height) return [0, 0];
    return [
      Math.round(((event.clientX - box.left) * roomWidth) / box.width),
      Math.round(((event.clientY - box.top) * roomHeight) / box.height),
    ];
  }

  function popupPointFromRoom(rx, ry) {
    const container = doc.getElementById("babyz-house") ?? currentScene();
    const scene = currentScene();
    if (!container || !scene || container === scene) return [rx, ry];
    const cBox = container.getBoundingClientRect?.();
    const sBox = scene.getBoundingClientRect?.();
    if (!cBox?.width || !sBox?.width || !sBox?.height) return [rx, ry];
    return [
      sBox.left - cBox.left + (rx * sBox.width) / roomWidth,
      sBox.top - cBox.top + (ry * sBox.height) / roomHeight,
    ];
  }

  function isToolbarHidden() {
    const house = doc.getElementById("babyz-house");
    const bar = doc.getElementById("house-toolbar");
    return Boolean(house?.hasAttribute("data-toolbar-hidden") || bar?.hidden || bar?.style?.display === "none");
  }

  function toggleMenuBar(forceShow = null) {
    const house = doc.getElementById("babyz-house");
    const bar = doc.getElementById("house-toolbar");
    const hide = forceShow === true ? false : forceShow === false ? true : !isToolbarHidden();
    if (hide) {
      for (const openMenu of doc.querySelectorAll?.(".house-menu") ?? []) {
        if (openMenu.matches?.(":popover-open")) openMenu.hidePopover?.();
      }
    }
    if (house) {
      if (hide) house.setAttribute("data-toolbar-hidden", "true");
      else house.removeAttribute("data-toolbar-hidden");
    }
    if (bar) {
      bar.hidden = hide;
      if (bar.style) bar.style.display = hide ? "none" : "flex";
    }
    paintCase();
  }

  function openRightClickOptions(rx, ry) {
    const [px, py] = popupPointFromRoom(rx, ry);
    const items = [];
    if (isToolbarHidden()) {
      items.push({
        key: "showMenu",
        text: "Show Menu Bar",
        checked: false,
        toggle() {
          toggleMenuBar(true);
        },
      });
      items.push({separator: true});
    }
    items.push({
      key: "hideSearch",
      text: i18n.t("caseOptions.hideSearch"),
      checked: hideSearch,
      toggle() {
        hideSearch = !hideSearch;
        try {
          activeStorage?.setItem(BABYZ_PETZ_CASE_HIDE_SEARCH_KEY, String(hideSearch));
        } catch {}
        if (hideSearch) closeSearch(false);
        paintCase();
      },
    });
    items.push({
      key: "hideMenu",
      text: i18n.t("caseOptions.hideMenu"),
      checked: hideMenu,
      toggle() {
        hideMenu = !hideMenu;
        try {
          activeStorage?.setItem(BABYZ_PETZ_CASE_HIDE_MENU_KEY, String(hideMenu));
        } catch {}
        paintCase();
      },
    });
    popups.openContextMenu({x: px, y: py, items});
  }

  function isRightTapActive(event) {
    if (event?.babyzRightTap) return true;
    const rightTap = doc.getElementById("house-right-tap");
    if (rightTap?.getAttribute("aria-pressed") === "true") {
      rightTap.setAttribute("aria-pressed", "false");
      return true;
    }
    return false;
  }

  function handBusy() {
    const scene = currentScene();
    return Boolean(scene?.dataset.heldToy || scene?.querySelector?.('[data-held="true"]'));
  }

  function hitControlAt(layout, rx, ry) {
    if (insideRect(rx, ry, layout.searchBtnRect)) return {kind: "button", id: "search", rect: layout.searchBtnRect};
    if (insideRect(rx, ry, layout.menuBtnRect)) return {kind: "button", id: "menu", rect: layout.menuBtnRect};
    if (insideRect(rx, ry, layout.arrowUp) && petzFramework.canScroll(-1)) return {kind: "button", id: "arrowUp", rect: layout.arrowUp};
    if (insideRect(rx, ry, layout.arrowDown) && petzFramework.canScroll(1)) return {kind: "button", id: "arrowDown", rect: layout.arrowDown};
    for (const i of [0, 1, 2, 3, 4, 5, 6, 8, 9]) {
      if (insideRect(rx, ry, layout.buttons[i])) return {kind: "button", id: i, rect: layout.buttons[i]};
    }
    if (size === 1 && insideRect(rx, ry, layout.sliderRect)) {
      return {kind: "slider", id: "slider", rect: layout.sliderRect};
    }
    if (size === 1 && layout.sliderRect &&
        rx > layout.trackStart && rx < layout.trackEnd &&
        ry >= layout.sliderRect.top - 4 && ry <= layout.sliderRect.bottom + 4) {
      return {kind: "slider", id: "slider", rect: layout.sliderRect};
    }
    if (size === 1 && insideRect(rx, ry, layout.gridRect)) {
      const cellIndex = layout.cells.findIndex(cell => insideRect(rx, ry, cell));
      if (cellIndex >= 0) return {kind: "cell", index: cellIndex, rect: layout.cells[cellIndex]};
    }
    if (size !== 2 && !doorAnim && insideRect(rx, ry, layout.lockRect)) {
      return {kind: "lock", rect: layout.lockRect};
    }
    if (size !== 2 && insideRect(rx, ry, layout.doorRect)) {
      return {kind: "door", rect: layout.doorRect};
    }
    if (insideRect(rx, ry, layout.handleRect)) {
      return {kind: "handle", rect: layout.handleRect};
    }
    if (insideRect(rx, ry, layout.bounds)) {
      return {kind: "body", rect: layout.bounds};
    }
    return null;
  }

  function applySliderAt(layout, rx) {
    const {trackStart, trackEnd, scrollRange} = layout;
    if (trackEnd <= trackStart || scrollRange <= 1) return;
    const clamped = Math.max(trackStart + 1, Math.min(trackEnd - 1, rx));
    const nextCol = Math.min(
      scrollRange - 1,
      Math.max(0, Math.trunc(((clamped - trackStart) * scrollRange) / (trackEnd - trackStart))),
    );
    if (nextCol !== scrollCol) {
      scrollCol = nextCol;
    }
    paintCase();
  }

  function activateButton(id, layout) {
    if (id === "search") {
      if (searchOpen) closeSearch(true);
      else {
        searchOpen = true;
        paintCase();
        searchInput.focus?.({preventScroll: true});
      }
      return;
    }
    if (id === "menu") {
      playCaseSound("case", "button", 1);
      toggleMenuBar();
      return;
    }
    if (id === "arrowUp" || id === "arrowDown") {
      if (petzFramework.scroll(id === "arrowUp" ? -1 : 1)) {
        playCaseSound("case", "button", 1);
      }
      return;
    }
    if (id === 0 || id === 1) {
      playCaseSound("case", "button", 1);
      const cell = layout.buttons[id];
      const logicalSlot = petzFramework.visibleSlotIndex(id);
      const currentPet = petzFramework.slotAt(logicalSlot);
      if (currentPet) {
        void petzFramework.returnPetToCase(logicalSlot);
        return;
      }
      const [px, py] = popupPointFromRoom(cell.left, cell.bottom);
      void petzFramework.loadRoster().then(roster => {
        if (!enabled) return;
        popups.openPickAPet({
          x: px,
          y: py,
          roster,
          speciesIcons,
          framework: petzFramework,
          slotIndex: logicalSlot,
        });
      });
      return;
    }
    if (id === 2) {
      doc.dispatchEvent(new CustomEvent("babyz-house-camera-press"));
      return;
    }
    if (id === 3 || id === 4) {
      playCaseSound("case", "button", 1);
      const cell = layout.buttons[id];
      const [px, py] = popupPointFromRoom(cell.left, cell.bottom);
      const currentRoom = currentScene()?.dataset.room ?? doc.getElementById("house-room")?.textContent ?? "";
      popups.openGoTo({
        x: px,
        y: py,
        rooms: GO_TO_ROOMS,
        currentRoom,
        roomIcons: buildRoomIcons(),
        onSelectRoom(room) {
          doc.dispatchEvent(new CustomEvent("babyz-house-go-to", {detail: {room}}));
        },
      });
      return;
    }
    if (id === 5) {
      const next = size === 0 ? 1 : 0;
      setCaseSize(next);
      playCaseSound("case", next === 1 ? "open" : "shut", 2);
      return;
    }
    if (id === 6) {
      const next = size === 2 ? 0 : 2;
      setCaseSize(next);
      playCaseSound("case", "button", 1);
    }
  }

  function takeInventoryCell(layout, cellIndex, event, rx, ry) {
    if (cooldowns[cellIndex] > 0 || handBusy()) return;
    const shownIndex = scrollCol * 3 + cellIndex;
    if (shownIndex < 0 || shownIndex >= layout.entries.length) return;
    const entry = layout.entries[shownIndex];
    const scene = currentScene();
    if (!scene) return;

    if (entry.stowed) {
      const stowed = entry.stowed;
      const detail = {scene, pointer: event, taken: false};
      stowed.toy.dispatchEvent(new CustomEvent("babyz-chest-take", {detail}));
      if (detail.taken) {
        occupied.delete(stowed.slot);
        startSlotCooldown(cellIndex);
      }
      return;
    }

    if (entry.unique && !isUniqueAvailableInScene(entry.kind, scene)) return;
    const detail = {toy: entry.kind, pointer: event, point: [rx, ry], scene, anywhere: true, taken: false};
    doc.dispatchEvent(new CustomEvent("babyz-closet-take", {detail}));
    if (detail.taken || scene.dataset.heldToy || scene.querySelector?.('[data-held="true"]')) {
      startSlotCooldown(cellIndex);
    }
  }

  // Pointer & wheel handlers on hitPath.
  hitPath.addEventListener("contextmenu", event => {
    if (!enabled) return;
    event.preventDefault();
    event.stopPropagation();
    const [rx, ry] = roomPointFromEvent(event);
    const layout = computeLayout();
    const hit = hitControlAt(layout, rx, ry);
    if (hit?.kind === "button" && hit.id === 2) {
      doc.getElementById("babyz-photos-open")?.click();
      return;
    }
    if (hit) openRightClickOptions(rx, ry);
  });

  hitPath.addEventListener("pointerdown", event => {
    if (!enabled) return;
    const [rx, ry] = roomPointFromEvent(event);
    const layout = computeLayout();
    const hit = hitControlAt(layout, rx, ry);
    if (!hit) return;

    event.preventDefault();
    event.stopPropagation();
    popups.close();

    if (event.button === 2 || isRightTapActive(event)) {
      if (hit.kind === "button" && hit.id === 2) {
        doc.getElementById("babyz-photos-open")?.click();
      } else {
        openRightClickOptions(rx, ry);
      }
      return;
    }
    if (!event.isPrimary || event.button !== 0 || handBusy()) return;

    motion?.stop();
    motion = null;

    if (hit.kind === "lock") {
      setDoorLocked(!doorLocked, true);
      syncGeneralOptionsControls();
      return;
    }
    if (hit.kind === "door") {
      swingPetDoor();
      return;
    }
    if (hit.kind === "cell") {
      takeInventoryCell(layout, hit.index, event, rx, ry);
      return;
    }
    if (hit.kind === "slider") {
      pressedButton = "slider";
      pointerOutsidePressed = false;
      activeDrag = {kind: "slider", pointerId: event.pointerId};
      try { hitPath.setPointerCapture(event.pointerId); } catch {}
      applySliderAt(layout, rx);
      return;
    }
    if (hit.kind === "button") {
      pressedButton = hit.id;
      pointerOutsidePressed = false;
      activeDrag = {kind: "button", id: hit.id, rect: hit.rect, pointerId: event.pointerId};
      try { hitPath.setPointerCapture(event.pointerId); } catch {}
      paintCase();
      return;
    }
    if (hit.kind === "handle") {
      const scene = currentScene();
      activeDrag = {
        kind: "handle",
        pointerId: event.pointerId,
        scene,
        startX: x,
        startY: y,
        downX: rx,
        downY: ry,
        moved: false,
        tick: Math.floor((event.timeStamp || 0) / 30),
        at: [rx, ry],
        previous: [rx, ry],
      };
      if (scene) scene.dataset.heldToy = chestSvg.id;
      hitPath.style.cursor = "grabbing";
      try { hitPath.setPointerCapture(event.pointerId); } catch {}
    }
  });

  hitPath.addEventListener("pointermove", event => {
    if (!enabled) return;
    const [rx, ry] = roomPointFromEvent(event);
    if (!activeDrag) {
      if (event.pointerType !== "touch") {
        const hit = hitControlAt(computeLayout(), rx, ry);
        hitPath.style.cursor = hit?.kind === "handle"
          ? "grab"
          : hit && hit.kind !== "body"
            ? "pointer"
            : "default";
      }
      return;
    }
    if (event.pointerId !== activeDrag.pointerId) return;

    if (activeDrag.kind === "slider") {
      applySliderAt(computeLayout(), rx);
      return;
    }
    if (activeDrag.kind === "button") {
      const outside = !insideRect(rx, ry, activeDrag.rect);
      if (outside !== pointerOutsidePressed) {
        pointerOutsidePressed = outside;
        paintCase();
      }
      return;
    }
    if (activeDrag.kind === "handle") {
      const dx = rx - activeDrag.downX, dy = ry - activeDrag.downY;
      const tick = Math.floor((event.timeStamp || 0) / 30);
      if (tick !== activeDrag.tick) activeDrag.previous = activeDrag.at;
      activeDrag.tick = tick;
      activeDrag.at = [rx, ry];
      if (!activeDrag.moved && Math.hypot(dx, dy) < 3) return;
      activeDrag.moved = true;
      [x, y] = clampPosition(activeDrag.startX + dx, activeDrag.startY + dy);
      paintCase();
    }
  });

  function finishPointer(event) {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const drag = activeDrag;
    activeDrag = null;
    const [rx, ry] = event.type === "pointerup" ? roomPointFromEvent(event) : [0, 0];

    if (drag.kind === "slider") {
      pressedButton = null;
      pointerOutsidePressed = false;
      paintCase();
      return;
    }
    if (drag.kind === "button") {
      const activate = event.type === "pointerup" && insideRect(rx, ry, drag.rect);
      pressedButton = null;
      pointerOutsidePressed = false;
      const layout = computeLayout();
      paintCase();
      if (activate) activateButton(drag.id, layout);
      return;
    }
    if (drag.kind === "handle") {
      if (drag.scene) delete drag.scene.dataset.heldToy;
      hitPath.style.cursor = "default";
      if (event.type !== "pointerup") {
        [x, y] = clampPosition(drag.startX, drag.startY);
        paintCase();
      } else if (drag.moved) {
        startFall(drag.at[0] - drag.previous[0], drag.at[1] - drag.previous[1]);
        saveCaseState();
      }
    }
  }

  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    hitPath.addEventListener(type, finishPointer);
  }

  hitPath.addEventListener("wheel", event => {
    if (!enabled || size !== 1) return;
    const [rx, ry] = roomPointFromEvent(event);
    const layout = computeLayout();
    const inGrid = insideRect(rx, ry, layout.gridRect);
    const inTrack = layout.sliderRect &&
      rx > layout.trackStart && rx < layout.trackEnd &&
      ry >= layout.sliderRect.top - 6 && ry <= layout.sliderRect.bottom + 6;
    if (!inGrid && !inTrack) return;
    event.preventDefault();
    event.stopPropagation();
    wheelRemainder += event.deltaY;
    const notches = Math.trunc(wheelRemainder / 120);
    if (!notches) return;
    wheelRemainder -= notches * 120;
    const nextCol = Math.max(0, Math.min(layout.scrollRange - 1, scrollCol + Math.sign(notches) * Math.max(1, Math.abs(notches))));
    if (nextCol !== scrollCol) {
      scrollCol = nextCol;
      paintCase();
    }
  }, {passive: false});

  // Baby crawling bump and room travel listeners.
  chestSvg.addEventListener("babyz-chest-bump", ({detail: {dx, dy}}) => {
    if (!enabled || activeDrag) return;
    [x, y] = clampPosition(x + dx, y + dy);
    paintCase();
    saveCaseState();
  });

  function onRoomArrive() {
    if (!enabled) return;
    popups.close();
    closeSearch(false);
    const scene = currentScene();
    if (activeDrag?.kind === "handle" && activeDrag.scene !== scene) {
      finishPointer({type: "pointercancel", pointerId: activeDrag.pointerId});
    }
    if (motion && motion.scene !== scene) startFall(0, 0, true);
    paintCase();
  }
  for (const type of ["babyz-room-enter", "babyz-house-visit"]) {
    doc.addEventListener(type, onRoomArrive);
  }

  // Stowed stateful room-toy listeners (babyz-chest-drop, babyz-chest-restore, babyz-chest-remove).
  function classifyToy(toy, frame) {
    const kind = toy.dataset?.toyKind ||
      toy.dataset?.foodKind ||
      toy.dataset?.bottleKind ||
      toy.dataset?.spoonKind ||
      (toy.id?.startsWith("milk-bottle") ? "milk-bottle" : "") ||
      (toy.id === "kitchen-spoon" || toy.id?.startsWith("spoon-") ? "spoon" : "") ||
      (toy.dataset?.recordIndex !== undefined ? `record-${toy.dataset.recordIndex}` : "") ||
      toy.id ||
      "toy";
    const catalogItem = catalogByKind.get(kind);
    const rawLabel = catalogItem?.name || toy.getAttribute?.("aria-label") || kind.replace(/-/g, " ");
    const customVisual = Boolean(frame?.querySelector?.("[data-framed-photo]") || !catalogItem);
    return {kind, name: rawLabel, customVisual};
  }

  function nextFreeOccupiedSlot() {
    let slot = 0;
    while (occupied.has(slot)) slot++;
    return slot;
  }

  function stowRoomToy({toy, frame}, slot) {
    const info = classifyToy(toy, frame);
    occupied.set(slot, {slot, toy, frame, ...info});
  }

  doc.addEventListener("babyz-chest-drop", ({detail}) => {
    if (!enabled || size !== 1 || activeDrag) return;
    const layout = computeLayout();
    const [px, py] = detail.point;
    if (!insideRect(px, py, layout.gridRect) && !insideRect(px, py, layout.bounds)) return;
    const slot = nextFreeOccupiedSlot();
    stowRoomToy(detail, slot);
    detail.slot = slot;
    doc.dispatchEvent(new CustomEvent("babyz-event-to-all", {detail: {event: 1, toy: detail.toy, fromHand: true}}));
    playCaseSound("case", "shut", 2);
    paintCase();
  });

  doc.addEventListener("babyz-chest-restore", ({detail}) => {
    if (!enabled) return;
    const {slot} = detail;
    if (!Number.isInteger(slot) || slot < 0 || occupied.has(slot)) return;
    stowRoomToy(detail, slot);
    detail.accepted = true;
    paintCase();
  });

  doc.addEventListener("babyz-chest-remove", ({detail: {toy}}) => {
    if (!enabled) return;
    const slot = Number(toy.dataset?.chestSlot);
    if (occupied.get(slot)?.toy === toy) {
      occupied.delete(slot);
      paintCase();
    }
  });

  doc.addEventListener("babyz-toys-cleaned", () => {
    if (enabled) paintCase();
  });

  // Enable / disable transitions between Babyz ToyChests (Chest/Frog/Hippo) and Petz Carrying Case.
  function activatePetzCase(initialSync = false) {
    ensureCaseAssetsLoaded();
    const bridge = chestSvg.babyzToyChest;
    const suspended = bridge ? bridge.suspend() : {center: null, items: []};
    enabled = true;
    try {
      activeStorage?.setItem(BABYZ_PETZ_CASE_ENABLED_KEY, "true");
    } catch {}
    if (!initialSync && Array.isArray(suspended.center)) {
      const body = bodyFrame(size);
      [x, y] = clampPosition(
        suspended.center[0] - Math.trunc(body.width / 2),
        suspended.center[1] - Math.trunc(body.height / 2),
      );
      saveCaseState();
    }
    suspended.items.forEach((item, index) => {
      const slot = nextFreeOccupiedSlot();
      stowRoomToy(item, slot);
      if (index !== slot) {
        item.toy.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: currentScene(), slot}}));
      }
    });
    paintCase();
    if (!initialSync) startFall(0, 0, true);
  }

  function deactivatePetzCase(chosenChestName = null) {
    if (!enabled) return;
    popups.close();
    closeSearch(false);
    if (activeDrag) finishPointer({type: "pointercancel", pointerId: activeDrag.pointerId});
    motion?.stop();
    motion = null;
    const body = bodyFrame(size);
    const center = [x + Math.trunc(body.width / 2), y + Math.trunc(body.height / 2)];
    const items = Array.from(occupied.values())
      .sort((a, b) => a.slot - b.slot)
      .map(entry => ({toy: entry.toy, frame: entry.frame}));
    occupied.clear();
    enabled = false;
    try {
      activeStorage?.setItem(BABYZ_PETZ_CASE_ENABLED_KEY, "false");
    } catch {}
    if (isToolbarHidden()) toggleMenuBar(true);
    syncScenePlacement(null);
    chestSvg.babyzToyChest?.resume(items, center, chosenChestName);
  }

  // General Options (#house-options) & Tools > Toy Case (#house-toy-case) wiring.
  const optionsBlock = doc.getElementById("babyz-petz-case-options");
  const enabledCheckbox = doc.getElementById("babyz-petz-case-enabled");
  const doorLockedCheckbox = doc.getElementById("babyz-petz-door-locked");
  const chestChoice = doc.getElementById("babyz-chest-choice");
  const optionsForm = doc.getElementById("house-options-form");
  const optionsChestHolder = doc.getElementById("house-options-chest");

  function syncGeneralOptionsDraftUi() {
    if (!enabledCheckbox) return;
    const draftEnabled = enabledCheckbox.checked;
    const busyNow = Boolean(activeDrag || chestSvg.babyzToyChest?.isBusy?.());
    enabledCheckbox.disabled = busyNow;
    if (chestChoice) {
      chestChoice.disabled = draftEnabled || busyNow;
      for (const preview of doc.querySelectorAll("[data-chest-preview]")) {
        preview.hidden = draftEnabled || preview.dataset.chestPreview !== chestChoice.value;
      }
    }
    if (doorLockedCheckbox) doorLockedCheckbox.disabled = !draftEnabled;
  }

  function syncGeneralOptionsControls() {
    if (enabledCheckbox) enabledCheckbox.checked = enabled;
    if (doorLockedCheckbox) doorLockedCheckbox.checked = doorLocked;
    syncGeneralOptionsDraftUi();
  }

  if (optionsBlock && optionsChestHolder) {
    optionsBlock.hidden = false;
    optionsChestHolder.append(optionsBlock);
  }

  if (enabledCheckbox && optionsForm) {
    let openingCase = {enabled, doorLocked, chestName: chestChoice?.value ?? null};
    enabledCheckbox.addEventListener("change", () => {
      const wantEnabled = Boolean(enabledCheckbox.checked);
      if (wantEnabled && !enabled) {
        activatePetzCase(false);
      } else if (!wantEnabled && enabled) {
        deactivatePetzCase(chestChoice?.value ?? null);
      }
      syncGeneralOptionsDraftUi();
    });
    doorLockedCheckbox?.addEventListener("change", () => {
      setDoorLocked(Boolean(doorLockedCheckbox.checked), enabled);
    });
    optionsForm.addEventListener("babyz-options-open", () => {
      openingCase = {
        enabled,
        doorLocked,
        chestName: chestChoice?.value ?? null,
      };
      syncGeneralOptionsControls();
    });
    optionsForm.addEventListener("babyz-options-cancel", () => {
      if (openingCase.enabled && !enabled) {
        activatePetzCase(false);
      } else if (!openingCase.enabled && enabled) {
        deactivatePetzCase(openingCase.chestName);
      }
      setDoorLocked(openingCase.doorLocked, enabled);
      syncGeneralOptionsControls();
    });
    optionsForm.addEventListener("submit", () => {
      const wantEnabled = Boolean(enabledCheckbox.checked);
      const wantDoorLocked = Boolean(doorLockedCheckbox?.checked);
      if (wantEnabled && !enabled) {
        activatePetzCase(false);
      } else if (!wantEnabled && enabled) {
        deactivatePetzCase(chestChoice?.value ?? null);
      }
      setDoorLocked(wantDoorLocked, enabled);
    });
  }

  // Listen for File Manager skin selection / upload / deletion events (and cross-tab Petz Reframed changes).
  const refreshSkinFromStorage = () => {
    const next = readSelectedCaseSkin(activeStorage);
    parsedSkins.delete(next);
    currentSkinId = next;
    if (enabled || caseAssetsRequested) {
      void applySelectedSkin(next);
    }
  };
  const refreshColorsFromStorage = () => {
    const reloaded = createBabyzCaseButtonColors(activeStorage);
    colorOverrides = caseButtonOverrides(reloaded.value);
    updateSearchTheme();
    paintCase();
  };
  doc.addEventListener("babyz-case-skin-changed", refreshSkinFromStorage);
  doc.addEventListener("babyz-case-colors-changed", refreshColorsFromStorage);
  doc.defaultView?.addEventListener?.("storage", event => {
    const key = event?.key;
    if (key === null || key === "petz.case.buttonColors" || key === "babyz:petz-case-button-colors") {
      refreshColorsFromStorage();
    }
    if (key === null || key?.startsWith?.("petz-native.application.v1") || key === "babyz:petz-case-skin") {
      refreshSkinFromStorage();
    }
  });

  // Tools > Toy Case (#house-toy-case) dialog.
  const toyCaseDialog = doc.getElementById("house-toy-case");
  if (toyCaseDialog) {
    const countNode = doc.getElementById("babyz-toy-case-count");
    const statusNode = doc.getElementById("babyz-toy-case-status");
    const unlockAllBox = doc.getElementById("babyz-toy-case-unlock-all");
    const keepDefaultsBox = doc.getElementById("babyz-toy-case-keep-defaults");
    const toySelect = doc.getElementById("babyz-toy-case-select");
    const toggleBtn = doc.getElementById("babyz-toy-case-toggle");
    const unlockManyBtn = doc.getElementById("babyz-toy-case-unlock-many");
    const lockManyBtn = doc.getElementById("babyz-toy-case-lock-many");
    const refreshBtn = doc.getElementById("babyz-toy-case-refresh");

    const isItemUnlocked = item => locks.unlockAll || (locks.keepDefaults && item.starter) || !locks.locked.has(item.id);
    const selectedCatalogItem = () => catalog.find(item => item.id === toySelect?.value) ?? null;

    function syncToyCaseDialog(rebuildSelect = true) {
      const managed = !locks.unlockAll;
      if (unlockAllBox) unlockAllBox.checked = locks.unlockAll;
      if (keepDefaultsBox) {
        keepDefaultsBox.checked = locks.keepDefaults;
        keepDefaultsBox.disabled = !managed;
      }
      if (toySelect) {
        toySelect.disabled = !managed || !catalog.length;
        if (rebuildSelect) {
          const prev = toySelect.value;
          while (toySelect.firstChild) toySelect.firstChild.remove();
          const placeholder = doc.createElement("option");
          placeholder.value = "";
          placeholder.textContent = i18n.t("cheats.chooseToy");
          toySelect.append(placeholder);
          for (const item of catalog) {
            const opt = doc.createElement("option");
            opt.value = item.id;
            const unlocked = isItemUnlocked(item);
            opt.textContent = `${item.name} (${unlocked ? "Unlocked" : "Locked"})`;
            toySelect.append(opt);
          }
          toySelect.value = catalog.some(item => item.id === prev) ? prev : "";
        }
      }
      const chosen = selectedCatalogItem();
      const chosenUnlocked = chosen ? isItemUnlocked(chosen) : false;
      if (toggleBtn) {
        toggleBtn.textContent = chosenUnlocked ? i18n.t("cheats.lockToy") : i18n.t("cheats.unlockToy");
        toggleBtn.disabled = !managed || !chosen || (locks.keepDefaults && chosen.starter);
      }
      if (unlockManyBtn) unlockManyBtn.disabled = !managed;
      if (lockManyBtn) lockManyBtn.disabled = !managed;

      const availableCount = catalog.filter(isItemUnlocked).length;
      if (countNode) {
        countNode.textContent = i18n.t("cheats.inventoryCount", {
          label: i18n.t("cheats.toys"),
          available: availableCount,
          total: catalog.length,
        });
      }
    }

    function commitLocks(note = "") {
      writeLocksState(activeStorage, locks);
      syncToyCaseDialog(true);
      if (statusNode && note) statusNode.textContent = note;
      paintCase();
    }

    unlockAllBox?.addEventListener("change", () => {
      locks.unlockAll = unlockAllBox.checked;
      commitLocks(locks.unlockAll ? "All Toyz are unlocked in the Carrying Case." : "Custom Toy Case locks are active.");
    });
    keepDefaultsBox?.addEventListener("change", () => {
      locks.keepDefaults = keepDefaultsBox.checked;
      if (locks.keepDefaults) {
        for (const item of catalog) {
          if (item.starter) locks.locked.delete(item.id);
        }
      }
      commitLocks();
    });
    toySelect?.addEventListener("change", () => syncToyCaseDialog(false));
    toggleBtn?.addEventListener("click", () => {
      const item = selectedCatalogItem();
      if (!item || locks.unlockAll || (locks.keepDefaults && item.starter)) return;
      if (locks.locked.has(item.id)) {
        locks.locked.delete(item.id);
        commitLocks(`Unlocked ${item.name}.`);
      } else {
        locks.locked.add(item.id);
        commitLocks(`Locked ${item.name}.`);
      }
    });
    unlockManyBtn?.addEventListener("click", () => {
      locks.locked.clear();
      commitLocks("Unlocked all Toyz.");
    });
    lockManyBtn?.addEventListener("click", () => {
      for (const item of catalog) {
        if (locks.keepDefaults && item.starter) locks.locked.delete(item.id);
        else locks.locked.add(item.id);
      }
      commitLocks(locks.keepDefaults ? "Locked extra Toyz and kept default Toyz unlocked." : "Locked all Toyz.");
    });
    refreshBtn?.addEventListener("click", () => syncToyCaseDialog(true));
    toyCaseDialog.addEventListener("babyz-dialog-open", () => syncToyCaseDialog(true));
    syncToyCaseDialog(false);
  }

  // Initial startup activation: keep disabled-mode startup zero-cost (no 800x600 skin parse or IDB open).
  if (enabledCheckbox) enabledCheckbox.checked = enabled;
  if (doorLockedCheckbox) doorLockedCheckbox.checked = doorLocked;
  syncGeneralOptionsDraftUi();
  if (enabled) {
    activatePetzCase(true);
    for (const toy of doc.querySelectorAll("[data-chest-slot]")) {
      toy.dispatchEvent(new Event("babyz-chest-sync"));
    }
  }

  return {
    get enabled() {
      return enabled;
    },
    get size() {
      return size;
    },
    get position() {
      return [x, y];
    },
    get doorLocked() {
      return doorLocked;
    },
    get searchOpen() {
      return searchOpen;
    },
    get occupiedCount() {
      return occupied.size;
    },
    framework: petzFramework,
    popups,
    canvas,
    hitPath,
    searchWrap,
    searchInput,
    setEnabled(next) {
      if (next && !enabled) activatePetzCase(false);
      else if (!next && enabled) deactivatePetzCase();
    },
    setSize: setCaseSize,
    setDoorLocked: next => setDoorLocked(next, true),
    redraw: paintCase,
  };
}

if (typeof document !== "undefined" && document.getElementById("babyz-petz-case")) {
  bindPetzCase(document);
}
