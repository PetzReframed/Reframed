import { inspectPetAppearance, savedBodyFatness } from "../pet-save.js";
import { identityStrings } from "../custom-breed-file.js";
import { clothesClosetCategory, clothingRows } from "../browser-clothes-closet-filter.js";
import { NATIVE_CLOTHING_CATEGORIES } from "../native-clothing-categories.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { browserPictureJxlUnpackTurns, loadBrowserPictureJxl } from "../../shared/browser-picture-jxl.js";
import { nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { restoredRoomInventory } from "../native-restored-room-inventory.js";
import { verifyRestoredRoomBytes } from "../native-restored-room-set.js";
import { createPreviewModels, looseLnzSections, validateTextureBitmap } from "../editor/preview-model.js";
import { previewDefinitions } from "../editor/saved-appearance.js";
import { encodeLnzText } from "../editor/lnz-text.js";
import { decodeRawFrameDirectory } from "../raw-frame-directory.js";
import {
  BaseTexturePreview,
  bodyTextureRequests,
  prepareBodyModel,
  prepareNativeDepthOrder,
  prepareNativeShading,
} from "../texture-body.js";
import { prepareNativeLiveCoordinateTransform } from "../native-live-coordinate-transform.js";
import { prepareNativeLiveHeadRotationModel } from "../native-live-head-rotation.js";
import { remapIndividualTexture } from "../individual-surface.js";
import { NativeSurfaceLookups } from "../../shared/line-surface.js";
import { NativeRandom } from "../../shared/native-random.js";
import { blinkTrace, eyelidExpressionTargets, irisGazeOffset } from "../eyelids.js";
import { HexFileError, playerHex } from "../player/hex.js";
import { pupilOffset } from "../player/look.js";
import { createBabyzAdapter } from "./babyz-actors.js";
import { animationClipLabel } from "./clip-names.js";
import { createOddballzAdapter } from "./oddballz-actors.js";
import { createPetzCatalogAdapter } from "./petz-catalog.js";
import {
  applyClothingToBody,
  blendAdjustClothing,
  extractClothingPaletteRouting,
  inspectUploadedCloth,
  parseAdjustClothing,
  parseLoadInfo1003,
} from "./clothes.js";
import {
  PALETTE_FILE_LIMITS,
  applyPartPalettesToShadedModel,
  applyPetzPaintToAppearance,
  inspectPetzPaintConfig,
  isolatePartPaletteTextures,
  paletteHexToRgbTable,
  parsePaletteBmpFile,
  serializePetzBodyPaintKey,
} from "./paint-palettes.js";
import {
  buildTextureDetailsList,
  extractLnzAuthoredTexturePaths,
  formatMissingPaletteNotice,
  formatMissingTexturesNotice,
} from "./texture-notices.js";
import { composeRoomProps, roomPropSpecs } from "./room-props.js";
import {
  CURATED_CLIPS,
  GIF_LIMITS,
  NEUTRAL_EYES,
  PETZ4_PLAYSCENES,
  PETZ5_PLAYSCENES,
  VIEW_PRESETS,
  buildFrameSchedule,
  parseHeadShot,
  standingLoopClips,
  wrapTurn,
} from "./presets.js";
import {
  normalizeConnectedToySpec,
  petz3dToyGrabSpec,
  petzAnchorBallForSocket,
  resolveAutoToySocket,
  transformConnectedToySprite,
} from "./toy-attachments.js";

const SHADOW_RGB = [0x24, 0x33, 0x1f];
const SHADOW_ALPHA = 0x30;
const FRAME_PADDING = 4;
const MAX_TEXTURE_BYTES = 4 * 1024 * 1024;

function normalizeTextureStem(fileName) {
  const leaf = String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "";
  return leaf.replace(/\.bmp$/i, "").trim().toUpperCase();
}

export function parseHexColor(hex) {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) {
    throw RangeError("Choose a valid hex background color.");
  }
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function bmpBitfieldChannel(mask) {
  mask >>>= 0;
  if (!mask) return () => 0;
  let shift = 0;
  while (((mask >>> shift) & 1) === 0) shift++;
  const max = (mask >>> shift) >>> 0;
  if (max !== 0xffffffff && ((max + 1) & max) !== 0) return null;
  return pixel => Math.round(((((pixel >>> 0) & mask) >>> shift) * 255) / max);
}

// Decode an uncompressed or BI_BITFIELDS 1/4/8/16/24/32-bit Windows BMP/DIB to RGBA.
export function decodeBmpRgba(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 40) {
    throw Error("Bitmap header is truncated.");
  }
  const hasFileHeader = bytes[0] === 0x42 && bytes[1] === 0x4d;
  const base = hasFileHeader ? 14 : 0;
  if (bytes.length < base + 40) throw Error("Bitmap header is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerSize = view.getUint32(base, true);
  const width = view.getInt32(base + 4, true);
  const rawHeight = view.getInt32(base + 8, true);
  const height = Math.abs(rawHeight);
  const planes = view.getUint16(base + 12, true);
  const bits = view.getUint16(base + 14, true);
  const compression = view.getUint32(base + 16, true);
  const used = view.getUint32(base + 32, true);
  const indexed = (bits === 1 || bits === 4 || bits === 8) && compression === 0;
  const direct = ((bits === 16 || bits === 24 || bits === 32) && compression === 0) ||
    ((bits === 16 || bits === 32) && compression === 3);
  if (headerSize < 40 || bytes.length < base + headerSize || planes !== 1 || (!indexed && !direct) ||
      width < 1 || width > GIF_LIMITS.maxSide || height < 1 || height > GIF_LIMITS.maxSide ||
      width * height > GIF_LIMITS.maxOutputPixels) {
    throw Error("Unsupported bitmap format.");
  }
  let rChannel = null, gChannel = null, bChannel = null;
  if (direct && (bits === 16 || compression === 3)) {
    if (compression === 3 && bytes.length < base + 52) throw Error("Bitmap header is truncated.");
    const rMask = compression === 3 ? view.getUint32(base + 40, true) : 0x7c00;
    const gMask = compression === 3 ? view.getUint32(base + 44, true) : 0x03e0;
    const bMask = compression === 3 ? view.getUint32(base + 48, true) : 0x001f;
    rChannel = bmpBitfieldChannel(rMask);
    gChannel = bmpBitfieldChannel(gMask);
    bChannel = bmpBitfieldChannel(bMask);
    if (!rChannel || !gChannel || !bChannel || (!rMask && !gMask && !bMask)) {
      throw Error("Unsupported bitmap format.");
    }
  }
  const paletteCount = indexed ? (used || (1 << bits)) : 0;
  if (indexed && (paletteCount < 1 || paletteCount > 256)) throw Error("Unsupported bitmap palette.");
  const paletteOffset = base + headerSize;
  const minDataOffset = compression === 3
    ? base + Math.max(headerSize, 52)
    : paletteOffset + paletteCount * 4;
  const dataOffset = hasFileHeader ? view.getUint32(10, true) : minDataOffset;
  const stride = ((width * bits + 31) >>> 5) * 4;
  if (paletteOffset + paletteCount * 4 > bytes.length ||
      dataOffset < minDataOffset || dataOffset + stride * height > bytes.length) {
    throw Error("Bitmap pixel data is truncated.");
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (indexed) {
    const palR = new Uint8Array(paletteCount);
    const palG = new Uint8Array(paletteCount);
    const palB = new Uint8Array(paletteCount);
    for (let i = 0; i < paletteCount; i++) {
      const at = paletteOffset + i * 4;
      palB[i] = bytes[at];
      palG[i] = bytes[at + 1];
      palR[i] = bytes[at + 2];
    }
    for (let y = 0; y < height; y++) {
      const srcY = rawHeight > 0 ? height - 1 - y : y;
      const srcRow = dataOffset + srcY * stride;
      let dst = y * width * 4;
      for (let x = 0; x < width; x++, dst += 4) {
        const idx = bits === 8
          ? bytes[srcRow + x]
          : bits === 4
            ? ((x & 1) === 0 ? (bytes[srcRow + (x >>> 1)] >>> 4) & 0x0f : bytes[srcRow + (x >>> 1)] & 0x0f)
            : (bytes[srcRow + (x >>> 3)] >>> (7 - (x & 7))) & 1;
        if (idx >= paletteCount) throw Error("Bitmap pixel exceeds palette.");
        rgba[dst] = palR[idx];
        rgba[dst + 1] = palG[idx];
        rgba[dst + 2] = palB[idx];
        rgba[dst + 3] = 255;
      }
    }
  } else if (bits === 24) {
    for (let y = 0; y < height; y++) {
      const srcY = rawHeight > 0 ? height - 1 - y : y;
      let src = dataOffset + srcY * stride;
      let dst = y * width * 4;
      for (let x = 0; x < width; x++, src += 3, dst += 4) {
        rgba[dst] = bytes[src + 2];
        rgba[dst + 1] = bytes[src + 1];
        rgba[dst + 2] = bytes[src];
        rgba[dst + 3] = 255;
      }
    }
  } else if (bits === 32 && compression === 0) {
    for (let y = 0; y < height; y++) {
      const srcY = rawHeight > 0 ? height - 1 - y : y;
      let src = dataOffset + srcY * stride;
      let dst = y * width * 4;
      for (let x = 0; x < width; x++, src += 4, dst += 4) {
        rgba[dst] = bytes[src + 2];
        rgba[dst + 1] = bytes[src + 1];
        rgba[dst + 2] = bytes[src];
        rgba[dst + 3] = 255;
      }
    }
  } else if (bits === 16) {
    for (let y = 0; y < height; y++) {
      const srcY = rawHeight > 0 ? height - 1 - y : y;
      let src = dataOffset + srcY * stride;
      let dst = y * width * 4;
      for (let x = 0; x < width; x++, src += 2, dst += 4) {
        const word = view.getUint16(src, true);
        rgba[dst] = rChannel(word);
        rgba[dst + 1] = gChannel(word);
        rgba[dst + 2] = bChannel(word);
        rgba[dst + 3] = 255;
      }
    }
  } else {
    for (let y = 0; y < height; y++) {
      const srcY = rawHeight > 0 ? height - 1 - y : y;
      let src = dataOffset + srcY * stride;
      let dst = y * width * 4;
      for (let x = 0; x < width; x++, src += 4, dst += 4) {
        const dword = view.getUint32(src, true);
        rgba[dst] = rChannel(dword);
        rgba[dst + 1] = gChannel(dword);
        rgba[dst + 2] = bChannel(dword);
        rgba[dst + 3] = 255;
      }
    }
  }
  return { width, height, rgba };
}

// Unit-scale RGBA compositor implementing the PosePixels drawing contract
// without requiring DOM canvases, plus a per-frame pixel budget guard.
export class GifPixels {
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
    if (width !== w || height !== h) throw Error("GIF frame layers require unit scale.");
    this.area += width * height;
    if (this.area > this.budget) {
      throw Object.assign(RangeError("This pet draws too many pixels in one frame."), { code: "limits" });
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

export function opaqueBounds(data, width, height) {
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

export function cropRgba(data, width, box) {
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

// Composite unified frames with optional solid background and ground shadow.
// On transparent backgrounds, shadow uses a 1-bit checkerboard stipple so GIF89a
// 1-bit transparency renders a light shadow instead of a solid dark silhouette.
export function compositeGifFrames(shots, {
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
        out[d + 3] = 255;
      }
    }
    return out;
  });

  return { width, height, frames };
}

export function gifAppearance(bytes) {
  const pet = inspectPetAppearance(bytes, { needs: "report", allowPetz4: true, savedColors: true });
  const need = name => Math.max(0, Math.min(100, pet.biorhythms.find(row => row.name === name).value));
  const definitions = previewDefinitions(pet, { loose: true, seed: pet.lnzVariationSeed });
  const adultSections = looseLnzSections(encodeLnzText(definitions.adult), pet.lnzVariationSeed);
  const juvenileSections = looseLnzSections(encodeLnzText(definitions.juvenile), pet.lnzVariationSeed);
  return {
    name: pet.name,
    species: pet.species,
    breedName: pet.breedName,
    definitionPath: pet.definitionPath,
    age: need("Age"),
    fatness: savedBodyFatness(bytes, pet),
    furSeed: pet.lnzVariationSeed ?? 1,
    headShot: parseHeadShot(adultSections, pet.species),
    adjustClothing: {
      adult: parseAdjustClothing(adultSections),
      juvenile: parseAdjustClothing(juvenileSections),
    },
    ...definitions,
  };
}

// Compute the ball bounds of a single transformed pose in pet coordinates.
function poseBounds(body) {
  const points = body.frames[0];
  const radii = body.frameRadii?.[0];
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  let originLeft = Infinity, originRight = -Infinity, originBottom = -Infinity;
  for (let i = 0; i < points.length; i++) {
    const ball = body.balls[i];
    if (!ball.visible) continue;
    if (body.frameAddedActivity && i >= body.baseBallCount && !body.frameAddedActivity[0][i - body.baseBallCount]) {
      continue;
    }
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

// Render a scheduled frame sequence from a prepared clip body model (exported for unit tests).
export function renderPreparedClip({
  preparedClip,
  textureSources,
  partPalettes = null,
  species,
  headShot,
  furSeed = 1,
  texturedIrises = false,
  enableTransparency = false,
  connectedToyProvider = null,
  options = {},
}) {
  const {
    start = 0,
    end = preparedClip.unscaledFrames.length,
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
    background = "transparent",
    color = "#d3e7ff",
    shadow = false,
    raw = false,
    maxFrames = GIF_LIMITS.maxFrames,
    maxSide = GIF_LIMITS.maxSide,
    pixelBudget = GIF_LIMITS.pixelBudget,
  } = options;

  const clampTurn = v => Math.max(-128, Math.min(128, Math.round(Number(v) || 0)));
  const clampInt = (v, min, max, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  };
  const isPortrait = view === "portrait";
  const preset = VIEW_PRESETS[view] ?? null;
  const baseYaw = yaw !== null && yaw !== undefined ? clampTurn(yaw) : (isPortrait ? headShot.actorRotation.yaw : (preset?.yaw ?? 0));
  const basePitch = pitch !== null && pitch !== undefined ? clampTurn(pitch) : (isPortrait ? headShot.actorRotation.pitch : (preset?.pitch ?? 0));
  const baseRoll = roll !== null && roll !== undefined ? clampTurn(roll) : (isPortrait ? headShot.actorRotation.roll : (preset?.roll ?? 0));
  const baseTilt = tilt !== null && tilt !== undefined
    ? clampTurn(tilt)
    : (isPortrait ? clampTurn(headShot.actorRotation.tilt ?? 0) : 0);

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
  const eyelidFrames = blink && !isFullyClosed && schedule.steps.length >= 6
    ? blinkTrace(baseEyes, schedule.steps.length, {
      initialCountdown: Math.floor(schedule.steps.length / 2),
      closeSample: 0,
      reopenSample: 0,
    }).map(row => row.eyes)
    : null;
  const hasHeadPivot = preparedClip.headRotation?.pivot !== null && preparedClip.headRotation?.pivot !== undefined;
  let headRotation = null;
  if (hasHeadPivot) {
    if (Array.isArray(customHeadRotation) && customHeadRotation.length === 3) {
      const triple = customHeadRotation.map(clampTurn);
      if (isPortrait || triple.some(v => v !== 0)) headRotation = triple;
    } else if (isPortrait) {
      headRotation = headShot.headRotation;
    }
  }
  const gaze = customGaze && typeof customGaze === "object" && [0, 1, 2].includes(customGaze.mode)
    ? (customGaze.mode === 1
      ? { mode: 1, x: clampInt(customGaze.x, -32767, 32767, 0), y: clampInt(customGaze.y, -32767, 32767, 0) }
      : { mode: customGaze.mode })
    : (isPortrait ? headShot.gaze : null);

  // Precompute torso X/Z displacement so walking or lunging clips can animate in place.
  const cat = species === "cat";
  const chest = cat ? 6 : 50;
  const hip = cat ? 3 : 49;
  const pointScale = preparedClip.scaleStats?.points ?? 256;
  const travelOffsets = new Map();
  if (inPlace) {
    let originX = null, originZ = null;
    for (let f = schedule.start; f < schedule.end; f++) {
      const scaled = prepareNativeLiveCoordinateTransform(
        { ...preparedClip, frames: [preparedClip.unscaledFrames[f]] },
        { pointScale },
      )[0];
      const cx = (scaled[chest][0] + scaled[hip][0]) / 2;
      const cz = (scaled[chest][2] + scaled[hip][2]) / 2;
      if (originX === null) {
        originX = cx;
        originZ = cz;
      }
      travelOffsets.set(f, [Math.round(originX - cx), Math.round(originZ - cz)]);
    }
  }

  const random = new NativeRandom(furSeed);
  const surfaces = new NativeSurfaceLookups(() => random.next()).forPort(true);
  const pixels = new Map();
  const depthHistory = {};
  const textureHistory = { balls: [], paint: [] };
  let shadingState;

  const shots = schedule.steps.map((step, index) => {
    let body = {
      ...preparedClip,
      frames: [preparedClip.unscaledFrames[step.frame]],
      frameRotations: [preparedClip.frameRotations[step.frame]],
      frameRadii: [preparedClip.frameRadii[step.frame]],
      ...(preparedClip.frameAddedActivity ? { frameAddedActivity: [preparedClip.frameAddedActivity[step.frame]] } : {}),
    };
    if (headRotation) body = prepareNativeLiveHeadRotationModel(body, [headRotation]);

    const actorRotations = [{ yaw: clampTurn(step.yaw), pitch: clampTurn(step.pitch), roll: clampTurn(step.roll), tilt: baseTilt }];
    let scaleForTurn = pointScale;
    if (inPlace) {
      const [dx, dz] = travelOffsets.get(step.frame) ?? [0, 0];
      body.frames = prepareNativeLiveCoordinateTransform(body, { pointScale });
      for (const point of body.frames[0]) {
        point[0] = ((point[0] + dx) << 16) >> 16;
        point[2] = ((point[2] + dz) << 16) >> 16;
      }
      scaleForTurn = 256;
    }
    body.frames = prepareNativeLiveCoordinateTransform(body, { pointScale: scaleForTurn, actorRotations });
    body.actorRotationFrames = actorRotations;

    const petBounds = poseBounds(body);
    if (!Number.isFinite(petBounds.left + petBounds.right + petBounds.top + petBounds.bottom)) {
      throw Error("This animation frame has no visible balls.");
    }

    const conn = typeof connectedToyProvider === "function"
      ? connectedToyProvider({
        step,
        stepIndex: index,
        totalSteps: schedule.steps.length,
        body,
        petBounds,
        headRotation,
        baseTilt,
      })
      : null;

    const bounds = conn
      ? {
        left: Math.min(petBounds.left, conn.drawX),
        right: Math.max(petBounds.right, conn.drawX + conn.layer.width),
        top: Math.min(petBounds.top, conn.drawY),
        bottom: Math.max(petBounds.bottom, conn.drawY + conn.layer.height),
      }
      : petBounds;
    if (bounds.right - bounds.left > maxSide || bounds.bottom - bounds.top > maxSide) {
      throw Object.assign(RangeError(`The pet exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`), { code: "limits" });
    }

    const rawShaded = prepareNativeShading(
      prepareNativeDepthOrder(body, depthHistory),
      preparedClip.shading?.contrast ?? 0,
      shadingState,
    );
    shadingState = rawShaded.nativeShading.states[0];
    const prepared = partPalettes ? applyPartPalettesToShadedModel(rawShaded, partPalettes) : rawShaded;

    const requests = bodyTextureRequests(prepared, {
      lineCoats: true,
      paintballs: true,
      eyePass: true,
      texturedIrises,
    });
    for (const [id, request] of requests) {
      if (!pixels.has(id)) {
        const texPal = partPalettes?.textures?.get(request.index) ?? preparedClip.palette;
        pixels.set(id, remapIndividualTexture(textureSources.get(request.index), request.color, texPal));
      }
    }

    const eyelids = eyelidFrames ? eyelidFrames[index] : baseEyes;
    const shadowBounds = conn && (conn.socket === "ride" || conn.socket === "floor-front") ? bounds : petBounds;
    const drawOnce = margin => {
      const canvasW = Math.ceil(bounds.right - bounds.left) + margin * 2;
      const canvasH = Math.ceil(bounds.bottom - bounds.top) + margin * 2;
      if (canvasW * canvasH > pixelBudget) {
        throw Object.assign(RangeError("This pet draws too many pixels in one frame."), { code: "limits" });
      }
      const tx = margin - bounds.left;
      const ty = margin - bounds.top;
      const buffer = new GifPixels(canvasW, canvasH, pixelBudget);
      const renderer = new BaseTexturePreview(prepared, pixels, {
        ...surfaces,
        paintballs: true,
        nativeWhiskers: true,
        textureHistory,
        eyelids,
        gaze,
        texturedIrises,
        transparentIndex: enableTransparency ? 253 : null,
      });
      try {
        if (headRotation && preparedClip.eyes) {
          for (const side of ["left", "right"]) {
            const eye = preparedClip.eyes[side];
            if (body.headRotationBalls?.includes(eye.ball) && body.headRotationBalls.includes(eye.iris)) {
              const offset = pupilOffset(preparedClip.unscaledFrames[step.frame], eye, headRotation, actorRotations[0], pointScale);
              renderer.eyelids.offsets[0][side] = irisGazeOffset(offset, gaze);
            }
          }
        }
        renderer.draw(buffer, 0, true, {
          angle: 0,
          viewScale: 1,
          shadow: false,
          clear: false,
          surface: layer => layer,
          x: tx + (petBounds.originLeft + petBounds.originRight) / 2,
          y: ty + petBounds.originBottom,
          ...(conn
            ? (conn.beforeBalls
              ? {
                beforeBalls: ctx => {
                  ctx.drawImage(conn.layer, conn.drawX, conn.drawY, conn.layer.width, conn.layer.height);
                },
              }
              : {
                attachedBalls: new Set([conn.anchorBall]),
                onAttachment: ctx => {
                  ctx.drawImage(conn.layer, conn.drawX, conn.drawY, conn.layer.width, conn.layer.height);
                },
              })
            : {}),
        });
      } finally {
        renderer.dispose();
      }
      const box = opaqueBounds(buffer.data, canvasW, canvasH);
      if (!box) throw Error("This animation frame drew no pixels.");
      const clipped = box.left === 0 || box.top === 0 || box.right === canvasW || box.bottom === canvasH;
      if (clipped && margin < 512) return drawOnce(margin < 256 ? 256 : 512);
      return {
        width: box.right - box.left,
        height: box.bottom - box.top,
        rgba: cropRgba(buffer.data, canvasW, box),
        origin: { x: Math.round(box.left - tx), y: Math.round(box.top - ty) },
        shadow: {
          cx: (shadowBounds.left + shadowBounds.right) / 2,
          cy: shadowBounds.bottom - 2,
          rx: Math.max(24, (shadowBounds.right - shadowBounds.left) * 0.42),
          ry: 9,
        },
      };
    };
    return drawOnce(64);
  });

  pixels.clear();
  if (raw) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const shot of shots) {
      left = Math.min(left, shot.origin.x);
      top = Math.min(top, shot.origin.y);
      right = Math.max(right, shot.origin.x + shot.width);
      bottom = Math.max(bottom, shot.origin.y + shot.height);
    }
    const bounds = { left, top, right, bottom };
    return {
      shots,
      bounds,
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top),
      frameCount: shots.length,
      cycles: schedule.cycles,
      truncated: schedule.truncated,
    };
  }
  const composited = compositeGifFrames(shots, { background, color, shadow });
  return {
    width: composited.width,
    height: composited.height,
    frames: composited.frames,
    frameCount: composited.frames.length,
    cycles: schedule.cycles,
    truncated: schedule.truncated,
    transparent: background !== "solid",
  };
}

// Shared cross-game actor, toy, clothes, wallpaper, and playscene workspace inside the Image Maker worker.
// Keeps shared bundle handles and caches species libraries, catalogs, clothes, wallpapers, and playscenes
// so composing up to 200 Petz, Oddballz, and Babyz characters or toys never re-downloads loaded assets.
export function createImageWorkspace({ fetch } = {}) {
  let keeper = null;
  let bundlePromise = null;
  let bundle = null;
  let payload = null;
  let defaultPalette = null;
  let defaultPaletteBgra = null;
  const speciesLibraries = new Map();
  const petSessions = new Map();
  let wallpaperList = null;
  const wallpaperByName = new Map();
  const playsceneCache = new Map();
  let clothesCatalog = null;
  const bundledGarments = new Map();
  const customGarments = new Map();
  let commonClothBitmaps = null;
  let nextCustomClothId = 1;
  const palettesById = new Map();
  const paletteIdByLowerName = new Map();
  let nextCustomPaletteId = 1;
  const uploadedTexturesByStem = new Map();
  const localTexturesByStem = new Map();
  let customTextureVersion = 0;
  const connectedPetzToys = new Map();
  const customConnectedToys = new Map();
  let nextCustomConnectedToyId = 1;
  let petzCatalog = null;
  let oddballz = null;
  let babyz = null;

  function ensureKeeper() {
    if (!keeper) keeper = createBrowserPictureKeeper({ slots: 1, Worker: null });
    return keeper;
  }

  async function ensureBundle() {
    if (bundle) return { bundle, payload };
    if (!bundlePromise) {
      bundlePromise = (async () => {
        const opened = await openNativeApplicationBundle({
          pictureKeeper: ensureKeeper(),
          cacheStorage: null,
          ...(fetch ? { fetchImpl: fetch } : {}),
        });
        const data = opened.payload({ partial: true });
        bundle = opened;
        payload = data;
        return { bundle: opened, payload: data };
      })();
      bundlePromise.catch(() => {
        bundlePromise = null;
      });
    }
    return bundlePromise;
  }

  async function attachRows(rows) {
    const { bundle: activeBundle } = await ensureBundle();
    const files = new Set();
    for (const row of rows) {
      const ref = row?.encoded?.$nativeBytes;
      if (ref && !activeBundle.present(ref[0])) files.add(ref[0]);
    }
    for (const file of files) await activeBundle.loadModules([file]);
    activeBundle.attach(rows);
    for (const row of rows) {
      if (typeof row?.encoded === "string") {
        row.encoded = Uint8Array.from(atob(row.encoded), c => c.charCodeAt(0));
      }
    }
  }

  async function ensurePalette() {
    if (defaultPalette) return defaultPalette;
    const { payload: data } = await ensureBundle();
    const paletteRow = data.palette.resources.find(row => row.name === "PALETTE");
    await attachRows([paletteRow]);
    defaultPaletteBgra = paletteRow.encoded.slice(54, 54 + 1024);
    defaultPalette = Array.from({ length: 256 }, (_, index) => {
      const start = 54 + 4 * index;
      return "#" + [2, 1, 0].map(c => paletteRow.encoded[start + c].toString(16).padStart(2, "0")).join("");
    });
    return defaultPalette;
  }

  async function loadClothesCatalog() {
    if (clothesCatalog) return clothesCatalog;
    const { payload: data } = await ensureBundle();
    const modules = (data.garments?.modules ?? []).filter(mod =>
      /\.clo$/i.test(mod.container ?? "") || (mod.resources ?? []).some(r => r.type.toUpperCase() === "CLZ"));
    const rowsToAttach = [];
    const staged = [];
    for (const mod of modules) {
      const resources = mod.resources ?? [];
      const strRow = resources.find(r => r.type === "6" && r.name === "63");
      const infoRow = resources.find(r => r.type === "10" && r.name === "1003");
      const clzRows = resources.filter(r => r.type.toUpperCase() === "CLZ");
      if (!clzRows.length) continue;
      if (strRow) rowsToAttach.push(strRow);
      if (infoRow) rowsToAttach.push(infoRow);
      for (const clz of clzRows) rowsToAttach.push(clz);
      staged.push({ mod, resources, strRow, infoRow, clzRows });
    }
    await attachRows(rowsToAttach);

    const rawItems = [];
    const nameCounts = new Map();
    for (const { mod, resources, strRow, infoRow, clzRows } of staged) {
      const strings = strRow?.encoded ? identityStrings(strRow.encoded) : new Map();
      const info = infoRow?.encoded ? parseLoadInfo1003(infoRow.encoded) : null;
      const preferredClz = strings.get(1002)?.toUpperCase();
      const clzRow = (preferredClz && clzRows.find(r => r.name.toUpperCase() === preferredClz)) || clzRows[0];
      if (!clzRow?.encoded) continue;

      const stem = (mod.container ?? "").split("/").pop().replace(/\.clo$/i, "").trim();
      const baseName = strings.get(1001)?.trim() || info?.displayName || stem;
      const hasAway = resources.some(r => r.type.toUpperCase() === "SPR" && r.name.toUpperCase().endsWith("_AWAY"));
      const rows = clothingRows(clzRow.encoded);
      const slots = [...new Set(rows.map(r => {
        const idx = NATIVE_CLOTHING_CATEGORIES.indexOf(r.slot);
        return idx < 0 ? 18 : idx + 1;
      }))];
      const bmpRows = new Map();
      for (const r of resources) {
        if (r.type.toUpperCase() === "BMP") {
          const upper = r.name.toUpperCase();
          if (!bmpRows.has(upper)) bmpRows.set(upper, r);
        }
      }
      const id = mod.container;
      nameCounts.set(baseName, (nameCounts.get(baseName) ?? 0) + 1);
      rawItems.push({
        id,
        baseName,
        stem,
        hasAway,
        category: clothesClosetCategory(rows),
        slots,
        clzBytes: clzRow.encoded,
        bmpRows,
      });
    }

    const list = [];
    for (const item of rawItems) {
      const duplicate = (nameCounts.get(item.baseName) ?? 0) > 1;
      const displayName = duplicate && item.stem && item.stem.toLowerCase() !== item.baseName.toLowerCase()
        ? `${item.baseName} (${item.stem})`
        : item.baseName;
      bundledGarments.set(item.id, {
        id: item.id,
        name: displayName,
        category: item.category,
        slots: item.slots,
        clzBytes: item.clzBytes,
        bmpRows: item.bmpRows,
        bitmaps: null,
      });
      list.push({
        id: item.id,
        name: displayName,
        category: item.category,
        slots: item.slots,
        hostOnly: !item.hasAway,
        custom: false,
      });
    }
    list.sort((a, b) => a.name.localeCompare(b.name, "en"));
    clothesCatalog = list;
    return list;
  }

  function addCustomPalette(bytes, fileName, { source = "upload" } = {}) {
    const parsed = parsePaletteBmpFile(bytes, fileName);
    const lower = parsed.name.toLowerCase();
    const existingId = paletteIdByLowerName.get(lower);
    const id = existingId ?? `pal:${nextCustomPaletteId++}`;
    paletteIdByLowerName.set(lower, id);
    const entry = {
      id,
      name: parsed.name,
      source,
      bgra: parsed.bgra,
      hex: parsed.hex,
      rgb768: parsed.rgb768,
      oddballzRgb: parsed.oddballzRgb,
      rgbTable: paletteHexToRgbTable(parsed.hex),
      previewStops: parsed.previewStops,
      petzBands: parsed.petzBands,
      oddballzRamps: parsed.oddballzRamps,
    };
    palettesById.set(id, entry);
    return {
      id,
      name: entry.name,
      source: entry.source,
      previewStops: [...entry.previewStops],
      petzBands: entry.petzBands,
      oddballzRamps: entry.oddballzRamps,
    };
  }

  function listPalettes() {
    return [...palettesById.values()].map(entry => ({
      id: entry.id,
      name: entry.name,
      source: entry.source,
      previewStops: [...entry.previewStops],
      petzBands: entry.petzBands,
      oddballzRamps: entry.oddballzRamps,
    }));
  }

  function resolvePaletteRecord(ref) {
    if (!ref || typeof ref !== "string") return null;
    if (palettesById.has(ref)) return palettesById.get(ref);
    const byName = paletteIdByLowerName.get(ref.toLowerCase().replace(/\.bmp$/i, ""));
    return byName ? (palettesById.get(byName) ?? null) : null;
  }

  function resolveCustomTexture(stemOrName, excludedStems = null) {
    const stem = normalizeTextureStem(stemOrName);
    if (!stem) return null;
    if (!excludedStems?.has(stem) && uploadedTexturesByStem.has(stem)) {
      return uploadedTexturesByStem.get(stem);
    }
    if (localTexturesByStem.has(stem)) {
      return localTexturesByStem.get(stem);
    }
    return null;
  }

  function addCustomTexture(bytes, fileName, { source = "upload" } = {}) {
    const leaf = (String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "").trim();
    if (!/\.bmp$/i.test(leaf)) {
      throw new HexFileError("Choose .bmp files for textures.");
    }
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > MAX_TEXTURE_BYTES) {
      throw new HexFileError(
        `Couldn’t read ${leaf}. Use an uncompressed Windows BMP up to 1024 × 1024 pixels.`,
      );
    }
    try {
      validateTextureBitmap(bytes);
    } catch {
      throw new HexFileError(
        `Couldn’t read ${leaf}. Use an uncompressed Windows BMP up to 1024 × 1024 pixels.`,
      );
    }
    const stem = normalizeTextureStem(leaf);
    if (!stem) throw new HexFileError("Choose a named .bmp file for textures.");
    const target = source === "localFiles" ? localTexturesByStem : uploadedTexturesByStem;
    const entry = { stem, name: leaf, source, bytes };
    target.set(stem, entry);
    customTextureVersion++;
    return { stem, name: entry.name, source: entry.source };
  }

  function removeCustomTexture(stemOrName, { source = "upload" } = {}) {
    const stem = normalizeTextureStem(stemOrName);
    if (!stem) return false;
    let removed = false;
    if (!source || source === "upload") {
      removed = uploadedTexturesByStem.delete(stem) || removed;
    }
    if (!source || source === "localFiles") {
      removed = localTexturesByStem.delete(stem) || removed;
    }
    if (removed) customTextureVersion++;
    return removed;
  }

  function clearCustomTextures({ source = "upload" } = {}) {
    let changed = false;
    if (!source || source === "upload") {
      if (uploadedTexturesByStem.size) {
        uploadedTexturesByStem.clear();
        changed = true;
      }
    }
    if (!source || source === "localFiles") {
      if (localTexturesByStem.size) {
        localTexturesByStem.clear();
        changed = true;
      }
    }
    if (changed) customTextureVersion++;
    return changed;
  }

  function listCustomTextures() {
    const out = [];
    for (const entry of uploadedTexturesByStem.values()) {
      out.push({ stem: entry.stem, name: entry.name, source: entry.source });
    }
    for (const entry of localTexturesByStem.values()) {
      if (!uploadedTexturesByStem.has(entry.stem)) {
        out.push({ stem: entry.stem, name: entry.name, source: entry.source });
      }
    }
    out.sort((a, b) => a.name.localeCompare(b.name, "en"));
    return out;
  }

  async function resolveNonPetzHexOptions(rawHexOptions = null) {
    if (!rawHexOptions || typeof rawHexOptions !== "object") return null;
    let paletteHex = Array.isArray(rawHexOptions.paletteHex) && rawHexOptions.paletteHex.length >= 256
      ? rawHexOptions.paletteHex
      : null;
    let paletteRgb = rawHexOptions.paletteRgb instanceof Uint8Array && rawHexOptions.paletteRgb.length >= 768
      ? rawHexOptions.paletteRgb
      : null;

    if (!paletteHex && !paletteRgb && rawHexOptions.palette) {
      const pal = rawHexOptions.palette;
      let bytes;
      let palName = "palette.bmp";
      if (pal instanceof Uint8Array) {
        bytes = pal;
      } else if (pal && typeof pal.arrayBuffer === "function") {
        palName = pal.name || palName;
        if (!pal.size || pal.size > PALETTE_FILE_LIMITS.fileBytes) {
          throw new HexFileError("Choose a .palette.json, .bmp, or .act palette file no larger than 8 MB.");
        }
        bytes = new Uint8Array(await pal.arrayBuffer());
      }
      if (bytes) {
        try {
          const parsed = parsePaletteBmpFile(bytes, palName);
          paletteHex = parsed.hex;
          paletteRgb = parsed.oddballzRgb;
        } catch (error) {
          throw new HexFileError(error?.message || "Couldn’t open this palette file. Use a .palette.json, 256-color .bmp, or .act palette.");
        }
      }
    }

    const textures = new Map();
    const rawTextures = rawHexOptions.textures;
    if (rawTextures instanceof Map) {
      for (const [key, bytes] of rawTextures) {
        const stem = normalizeTextureStem(key);
        if (stem && bytes instanceof Uint8Array) textures.set(stem, bytes);
      }
    } else if (Array.isArray(rawTextures)) {
      for (const item of rawTextures) {
        if (!item) continue;
        let bytes = null;
        let name = "";
        if (item.bytes instanceof Uint8Array) {
          bytes = item.bytes;
          name = item.name || item.fileName || "";
        } else if (typeof item.arrayBuffer === "function") {
          name = item.name || "";
          if (!/\.bmp$/i.test(name)) {
            throw new HexFileError("Choose .bmp files for textures.");
          }
          if (!item.size || item.size > MAX_TEXTURE_BYTES) {
            throw new HexFileError(
              `Couldn’t read ${name}. Use an uncompressed Windows BMP up to 1024 × 1024 pixels.`,
            );
          }
          bytes = new Uint8Array(await item.arrayBuffer());
        }
        if (!bytes) continue;
        try {
          validateTextureBitmap(bytes);
        } catch {
          throw new HexFileError(
            `Couldn’t read ${name || "texture.bmp"}. Use an uncompressed Windows BMP up to 1024 × 1024 pixels.`,
          );
        }
        const stem = normalizeTextureStem(name);
        if (stem) textures.set(stem, bytes);
      }
    }

    const excludedStems = new Set(
      (rawHexOptions.excludedTextures ?? rawHexOptions.excludedStems ?? [])
        .map(normalizeTextureStem)
        .filter(Boolean),
    );
    return {
      ...(paletteHex ? { paletteHex } : {}),
      ...(paletteRgb ? { paletteRgb } : {}),
      textures,
      excludedStems,
    };
  }

  async function enrichSessionRenderOptions(session, options = {}) {
    let next = options;
    const isOddballz = session?.game === "oddballz";
    const itemPal = options?.itemPalette;
    if (itemPal && typeof itemPal === "object") {
      const baseRecord = resolvePaletteRecord(itemPal.palette);
      const addKey = itemPal.addballz === undefined ? ":same" : String(itemPal.addballz);
      let addballzPaletteHex;
      if (addKey !== ":same") {
        if (addKey === "") {
          addballzPaletteHex = baseRecord ? await ensurePalette() : undefined;
        } else {
          const addRecord = resolvePaletteRecord(addKey);
          if (addRecord) addballzPaletteHex = addRecord.hex;
        }
      }
      if (baseRecord || addballzPaletteHex !== undefined) {
        next = {
          ...next,
          ...(baseRecord
            ? {
              itemPaletteId: baseRecord.id,
              itemPaletteHex: baseRecord.hex,
              itemPaletteRgb: isOddballz ? baseRecord.oddballzRgb : baseRecord.rgb768,
              itemPaletteRgbTable: baseRecord.rgbTable,
            }
            : {}),
          addballzPaletteKey: addKey,
          ...(addballzPaletteHex !== undefined ? { addballzPaletteHex } : {}),
        };
      }
    }
    if (typeof options?.coatPalette === "string" && options.coatPalette) {
      const coatRecord = resolvePaletteRecord(options.coatPalette);
      if (coatRecord) {
        next = {
          ...next,
          coatPaletteHex: coatRecord.hex,
          coatPaletteRgb: isOddballz ? coatRecord.oddballzRgb : coatRecord.rgb768,
        };
      }
    }
    if (session?.game === "babyz" && options?.clothPalettes && typeof options.clothPalettes === "object") {
      const resolvedClothPalettes = Object.create(null);
      let hasAnyClothPal = false;
      for (const [cid, row] of Object.entries(options.clothPalettes)) {
        if (!row || typeof row !== "object") continue;
        const baseRec = resolvePaletteRecord(row.palette);
        const addKey = row.addballz === undefined ? ":same" : String(row.addballz);
        let addballzHex;
        if (addKey !== ":same") {
          if (addKey === "") {
            addballzHex = baseRec ? null : undefined;
          } else {
            const addRec = resolvePaletteRecord(addKey);
            if (addRec) addballzHex = addRec.hex;
          }
        }
        if (baseRec || addballzHex !== undefined) {
          resolvedClothPalettes[cid] = {
            paletteId: baseRec?.id ?? "",
            paletteHex: baseRec?.hex ?? null,
            addballzKey: addKey,
            addballzHex,
          };
          hasAnyClothPal = true;
        }
      }
      if (hasAnyClothPal) {
        next = { ...next, resolvedClothPalettes };
      }
    }
    if (options?.connectedToy && typeof options.connectedToy === "object" && options.connectedToy.palette) {
      const connPal = resolvePaletteRecord(options.connectedToy.palette);
      if (connPal) {
        next = {
          ...next,
          connectedToyPaletteId: connPal.id,
          connectedToyPaletteHex: connPal.hex,
          connectedToyPaletteRgb: isOddballz ? connPal.oddballzRgb : connPal.rgb768,
        };
      }
    }
    return next;
  }

  function wrapSessionPalettes(session) {
    if (!session || session._paletteWrapped) return session;
    if (!session.supportsItemPalette && session.game !== "oddballz" && session.game !== "babyz") return session;
    const rawRender = session.render.bind(session);
    session.render = async (options = {}) => rawRender(await enrichSessionRenderOptions(session, options));
    session._paletteWrapped = true;
    return session;
  }

  function addCustomPetzCloth(bytes, filename) {
    const inspected = inspectUploadedCloth(bytes, filename);
    const id = `custom:${nextCustomClothId++}`;
    customGarments.set(id, {
      id,
      name: inspected.name,
      category: inspected.category,
      slots: inspected.slots,
      clzBytes: inspected.clzBytes,
      bitmaps: inspected.bitmaps,
    });
    return {
      id,
      name: inspected.name,
      category: inspected.category,
      slots: inspected.slots,
      hostOnly: false,
      custom: true,
    };
  }

  function addCustomCloth(bytes, filename, preferredGame = "petz") {
    if (preferredGame === "babyz") {
      try {
        const item = ensureBabyz().addCustomCloth(bytes, filename);
        return { ...item, game: "babyz" };
      } catch (babyzError) {
        try {
          const item = addCustomPetzCloth(bytes, filename);
          return { ...item, game: "petz" };
        } catch {
          throw babyzError;
        }
      }
    }
    const item = addCustomPetzCloth(bytes, filename);
    if (item.slots.length === 1 && item.slots[0] === 18) {
      try {
        const babyzItem = ensureBabyz().addCustomCloth(bytes, filename);
        customGarments.delete(item.id);
        return { ...babyzItem, game: "babyz" };
      } catch {
        // Keep Petz custom cloth entry if not a Babyz garment.
      }
    }
    return { ...item, game: "petz" };
  }

  async function ensureCommonClothBitmaps() {
    if (commonClothBitmaps) return commonClothBitmaps;
    const { payload: data } = await ensureBundle();
    const map = new Map();
    const rows = [];
    const rezRows = data.clothes?.[0]?.modules?.[1]?.resources ?? [];
    for (const r of rezRows) {
      if (r.type === "BMP") rows.push({ name: r.name.toUpperCase(), row: r });
    }
    for (const f of data.files ?? []) {
      if (/\/Downloaded_Textures\/[^/]+\.bmp$/i.test(f.path ?? "")) {
        const stem = f.path.split("/").pop().slice(0, -4).toUpperCase();
        rows.push({ name: stem, row: f });
      }
    }
    await attachRows(rows.map(item => item.row));
    for (const { name, row } of rows) {
      if (row.encoded && !map.has(name)) map.set(name, row.encoded);
    }
    commonClothBitmaps = map;
    return map;
  }

  async function resolveGarments(clothesIds) {
    if (!clothesIds?.length) return [];
    if (clothesIds.some(id => !String(id).startsWith("custom:"))) {
      await loadClothesCatalog();
    }
    await ensureCommonClothBitmaps();
    const resolved = [];
    for (const id of clothesIds) {
      const custom = customGarments.get(id);
      if (custom) {
        resolved.push(custom);
        continue;
      }
      const stock = bundledGarments.get(id);
      if (!stock) continue;
      if (!stock.bitmaps) {
        const rows = [...stock.bmpRows.values()];
        if (rows.length) await attachRows(rows);
        stock.bitmaps = new Map();
        for (const [name, row] of stock.bmpRows) {
          if (row.encoded) stock.bitmaps.set(name, row.encoded);
        }
      }
      resolved.push(stock);
    }
    return resolved;
  }

  const resolveGarmentBitmapRecord = (garment, upperName, explicitPictures = null, uploadedByStem = null, excludedStems = null) => {
    if (garment.bitmaps?.has(upperName)) {
      return { bytes: garment.bitmaps.get(upperName), status: "bundled" };
    }
    if (explicitPictures?.has(upperName)) {
      return {
        bytes: explicitPictures.get(upperName),
        status: uploadedByStem?.has(upperName) ? "uploaded" : "bundled",
      };
    }
    const shared = resolveCustomTexture(upperName, excludedStems);
    if (shared?.bytes instanceof Uint8Array) {
      return {
        bytes: shared.bytes,
        status: shared.source === "localFiles" ? "localFiles" : "uploaded",
      };
    }
    if (commonClothBitmaps?.has(upperName)) {
      return { bytes: commonClothBitmaps.get(upperName), status: "bundled" };
    }
    return null;
  };

  async function ensureSpeciesLibrary(species, packet) {
    if (speciesLibraries.has(species)) return speciesLibraries.get(species);
    const kind = species.toUpperCase();
    const library = packet.modules[1].resources.filter(row => {
      const type = row.type.toUpperCase();
      const name = row.name.toUpperCase();
      return (type === "BHD" && name === kind) ||
        (type === "LNZ" && name === kind + "MASTER") ||
        (type === "BDT" && name.startsWith(kind));
    });
    await attachRows(library);
    const libraryMap = new Map(library.map(row => [row.type.toUpperCase() + ":" + row.name.toUpperCase(), row.encoded]));
    const directory = decodeRawFrameDirectory(libraryMap.get("BHD:" + kind));
    const clips = directory.groups
      .map((offsets, clip) => {
        const label = animationClipLabel("petz", kind, clip);
        return {
          clip,
          frames: offsets.length,
          first: clip === 0 ? 0 : (directory.groupEnds?.[clip - 1] ?? 0),
          ...(label ? { label } : {}),
        };
      })
      .filter(row => row.frames > 0 && libraryMap.has("BDT:" + kind + row.clip));
    const entry = { kind, libraryMap, directory, clips, standingCache: null };
    speciesLibraries.set(species, entry);
    return entry;
  }

  async function addPet(petId, appearance, hexOptions, onLoading = () => {}) {
    const { species, age, fatness } = appearance;
    const excludedStems = new Set(
      (hexOptions?.excludedTextures ?? []).map(normalizeTextureStem).filter(Boolean),
    );
    const hex = await playerHex(appearance, hexOptions ?? {}, {
      keepAllTextures: true,
      suppressPaletteNotice: true,
    });
    const {
      names,
      pictures: explicitPictures,
      uploadedByStem,
      requestedPalette,
      custom,
      notices: staticNotices,
      paletteOverride,
      texturedIrises,
      enableTransparency,
    } = hex;
    const adultSectionsForHints = looseLnzSections(encodeLnzText(appearance.adult), appearance.furSeed);
    const authoredCoatPaths = extractLnzAuthoredTexturePaths(adultSectionsForHints.get("texture list"));

    const { payload: data } = await ensureBundle();
    const breeds = data.breeds.filter(packet => packet.species === species);
    const matches = name => name && breeds.find(packet =>
      packet.modules[0].container.split("/").pop().split(".")[0].toLowerCase() === name.toLowerCase());
    const pathStem = appearance.definitionPath?.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "");
    const own = matches(custom?.parent) ?? matches(appearance.breedName) ?? matches(pathStem);
    const needsCustomBreed = !own && !custom;
    const packet = nativeBunnyLooksPacket(own ?? matches(species === "cat" ? "Calico" : "Scottie"), data.bunnyLooks);

    const stock = new Map();
    const collectStock = source => {
      for (const row of source?.resources ?? []) {
        if (row.type !== "BMP") continue;
        const name = row.name.toUpperCase();
        if (names.has(name) && !explicitPictures.has(name) && !stock.has(name)) stock.set(name, row);
      }
    };
    const needsMoreStock = () => {
      for (const name of names) {
        if (!explicitPictures.has(name) && !stock.has(name)) return true;
      }
      return false;
    };
    for (const [index, module] of packet.modules.entries()) {
      if (!index && custom) continue;
      const sources = index ? [module, ...data.breeds.map(other => other.modules[index])
        .filter(other => other.container === module.container)] : [module];
      for (const source of sources) collectStock(source);
    }
    collectStock(data.clothes?.[0]?.modules[1]);
    if (needsMoreStock()) {
      collectStock(data.bunnyLooks);
      for (const other of data.breeds) {
        for (const module of other.modules) collectStock(module);
        if (other.restored) collectStock({ resources: other.restored });
        if (other.port) collectStock({ resources: other.port });
      }
    }
    if (needsMoreStock()) {
      for (const fileRow of data.files ?? []) {
        if (!/\/(?:Downloaded_Textures|Textures)\/[^/]+\.bmp$/i.test(fileRow.path ?? "")) continue;
        const stem = fileRow.path.split("/").pop().slice(0, -4).toUpperCase();
        if (names.has(stem) && !explicitPictures.has(stem) && !stock.has(stem)) stock.set(stem, fileRow);
      }
      for (const mod of data.garments?.modules ?? []) collectStock(mod);
    }

    const palette = await ensurePalette();
    const speciesLib = await ensureSpeciesLibrary(species, packet);
    const rowsToAttach = [...stock.values()];
    if (!custom) rowsToAttach.push(packet.breedModule);
    await attachRows(rowsToAttach);

    const stockPictures = new Map();
    for (const [name, row] of stock) {
      if (row?.encoded instanceof Uint8Array) stockPictures.set(name, row.encoded);
    }
    const moduleBytes = custom?.bytes ?? packet.breedModule.encoded;
    const breed = { id: packet.breedId, species, container: packet.modules[0].container };
    if (!own) {
      staticNotices.push("Using " + breed.container.split("/").pop() + " until you add the breed file for " + appearance.breedName + ".");
    }
    onLoading();

    function resolveCoatBitmapRecord(stem) {
      if (uploadedByStem.has(stem) && explicitPictures.has(stem)) {
        return { bytes: explicitPictures.get(stem), status: "uploaded" };
      }
      const shared = resolveCustomTexture(stem, excludedStems);
      if (shared?.bytes instanceof Uint8Array) {
        return {
          bytes: shared.bytes,
          status: shared.source === "localFiles" ? "localFiles" : "uploaded",
        };
      }
      if (explicitPictures.has(stem)) {
        return { bytes: explicitPictures.get(stem), status: "bundled" };
      }
      if (stockPictures.has(stem)) {
        return { bytes: stockPictures.get(stem), status: "bundled" };
      }
      return null;
    }

    const modelsByPalette = new Map();
    let modelsTextureVersion = customTextureVersion;
    function getModelsForPalette(palKey, overrideHex) {
      if (modelsTextureVersion !== customTextureVersion) {
        modelsByPalette.clear();
        modelsTextureVersion = customTextureVersion;
      }
      if (modelsByPalette.has(palKey)) return modelsByPalette.get(palKey);
      const instance = createPreviewModels(request => ({
        ready: true,
        module: moduleBytes,
        resources: request.resources.map(({ type, name }) => ({
          type,
          name,
          bytes: type === "BMP"
            ? [resolveCoatBitmapRecord(name)?.bytes]
            : [null, speciesLib.libraryMap.get(type.toUpperCase() + ":" + name.toUpperCase())],
        })),
      }), {
        missingTextures: "undrawn",
        looseTextures: true,
        loose: true,
        paletteOverride: overrideHex ?? paletteOverride,
        defaultPalette: palette,
        enableTransparency,
      });
      modelsByPalette.set(palKey, instance);
      return instance;
    }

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
      zScale: false,
      fuzzDelta: true,
    });
    const bodyDefaults = Object.freeze({
      age,
      fatness,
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

    const clampBodyInt = (value, min, max, fallback) => {
      const n = Number(value);
      return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
    };
    const normalizeBodyLook = raw => ({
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
      fuzzDelta: clampBodyInt(raw?.fuzzDelta, -4, 6, 0),
    });

    function applyPetBodyProportions(model, look) {
      let next = model;
      if (look.headSize !== 100) {
        next = {
          ...next,
          head: { ...next.head, percent: Math.max(15, Math.round((next.head.percent * look.headSize) / 100)) },
        };
      }
      if (look.earLength !== 100) {
        next = {
          ...next,
          ears: { ...next.ears, percent: Math.max(15, Math.round((next.ears.percent * look.earLength) / 100)) },
        };
      }
      if (look.pawSize !== 100) {
        next = {
          ...next,
          feet: { ...next.feet, percent: Math.max(15, Math.round((next.feet.percent * look.pawSize) / 100)) },
        };
      }
      if (look.bodyLength !== 0 || look.faceLength !== 0) {
        next = {
          ...next,
          extensions: {
            body: (next.extensions.body + look.bodyLength) | 0,
            face: (next.extensions.face + look.faceLength) | 0,
          },
        };
      }
      if (look.legLength !== 0) {
        next = {
          ...next,
          legs: {
            front: (next.legs.front + look.legLength) | 0,
            hind: (next.legs.hind + look.legLength) | 0,
          },
        };
      }
      if (look.fuzzDelta !== 0) {
        const eyeBalls = new Set(
          [next.eyes?.left?.ball, next.eyes?.right?.ball, next.eyes?.left?.iris, next.eyes?.right?.iris]
            .filter(Number.isInteger),
        );
        const shiftFuzz = val => Math.max(0, Math.min(12, (val + look.fuzzDelta) | 0));
        next = {
          ...next,
          balls: next.balls.map((ball, idx) => (eyeBalls.has(idx) ? ball : { ...ball, fuzz: shiftFuzz(ball.fuzz) })),
          lines: next.lines.map(line => ({ ...line, fuzz: shiftFuzz(line.fuzz) })),
          paintballs: next.paintballs.map(mark => ({ ...mark, fuzz: shiftFuzz(mark.fuzz) })),
          attachments: {
            ...next.attachments,
            balls: next.attachments.balls.map(ball => ({ ...ball, fuzz: shiftFuzz(ball.fuzz) })),
            lines: next.attachments.lines.map(line => ({ ...line, fuzz: shiftFuzz(line.fuzz) })),
            paintballs: next.attachments.paintballs.map(mark => ({ ...mark, fuzz: shiftFuzz(mark.fuzz) })),
          },
        };
      }
      return next;
    }

    function applyPetBodyScales(model, look) {
      if (look.bodyScale === 100 && look.ballScale === 100) return model;
      const pFactor = look.bodyScale / 100;
      const bFactor = pFactor * (look.ballScale / 100);
      const scaleVal = (v, factor) => Math.max(10, Math.round(v * factor));
      const scales = {
        points: scaleVal(model.scales.points, pFactor),
        balls: scaleVal(model.scales.balls, bFactor),
      };
      const ageScales = model.ageScales
        ? {
            ...model.ageScales,
            adult: { ...scales },
            juvenile: {
              points: scaleVal(model.ageScales.juvenile.points, pFactor),
              balls: scaleVal(model.ageScales.juvenile.balls, bFactor),
            },
          }
        : undefined;
      return {
        ...model,
        scales,
        ...(ageScales ? { ageScales } : {}),
      };
    }

    const activePetPalette = paletteOverride ??
      (requestedPalette ? resolvePaletteRecord(requestedPalette)?.hex : null) ??
      palette;
    const paintConfig = inspectPetzPaintConfig(
      appearance.adult,
      species,
      appearance.furSeed,
      activePetPalette,
    );

    let cachedClipKey = null;
    let cachedClipData = null;
    let cachedLoadedClip = null;
    let cachedLoadedPaintKey = null;
    let cachedLoadedCoatPalKey = null;
    let cachedLoadedTexVer = -1;
    let cachedLoadedModel = null;
    let cachedCustomPaint = null;
    let lastCoatMissingSet = new Set();
    let lastGarmentTextureRows = [];
    let lastConnectedToySession = null;
    let lastCoatPaletteSatisfied = false;

    function computeTextureDetails() {
      const rows = [];
      for (const stem of names) {
        const authored = authoredCoatPaths.get(stem);
        const rec = resolveCoatBitmapRecord(stem);
        const isMissing = !rec || lastCoatMissingSet.has(stem);
        rows.push({
          stem,
          fileName: authored?.fileName,
          hintPath: authored?.hintPath,
          status: isMissing ? "missing" : rec.status,
          source: "coat",
        });
      }
      for (const gRow of lastGarmentTextureRows) {
        rows.push(gRow);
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

    function computeNotices(sessionKind = "pet") {
      const out = [...staticNotices];
      const details = computeTextureDetails();
      const usedStems = new Set(details.map(d => d.stem));
      const unusedUploaded = [];
      for (const [stem, fileName] of uploadedByStem) {
        if (!usedStems.has(stem)) unusedUploaded.push(fileName);
      }
      if (unusedUploaded.length) {
        out.push("This pet doesn’t use " + unusedUploaded.join(", ") + ".");
      }
      if (requestedPalette) {
        const palSatisfied = Boolean(
          paletteOverride ||
          lastCoatPaletteSatisfied ||
          resolvePaletteRecord(requestedPalette),
        );
        if (!palSatisfied) {
          const palMsg = formatMissingPaletteNotice({
            game: "petz",
            paletteName: requestedPalette,
            kind: sessionKind,
          });
          if (palMsg && !out.includes(palMsg)) out.push(palMsg);
        }
      }
      const texMsg = formatMissingTexturesNotice({
        game: "petz",
        kind: sessionKind,
        breedName: appearance.breedName,
        needsCustomBreed,
        details,
      });
      if (texMsg && !out.includes(texMsg)) out.push(texMsg);
      return out;
    }

    function serializeClothPalettesKey(clothesIds, rawClothPalettes) {
      if (!clothesIds.length || !rawClothPalettes || typeof rawClothPalettes !== "object") return "";
      const parts = [];
      for (const cid of clothesIds) {
        const row = rawClothPalettes[cid];
        if (!row) continue;
        const p = row.palette ?? "";
        const a = row.addballz ?? ":same";
        if (p || a !== ":same") parts.push(`${cid}=${p}:${a}`);
      }
      return parts.join(";");
    }

    function buildGarmentPalettesMap(clothesIds, rawClothPalettes) {
      if (!clothesIds.length || !rawClothPalettes || typeof rawClothPalettes !== "object") return null;
      const map = new Map();
      for (const cid of clothesIds) {
        const row = rawClothPalettes[cid];
        if (!row) continue;
        const baseRec = resolvePaletteRecord(row.palette);
        const addKey = row.addballz === undefined ? ":same" : String(row.addballz);
        let addballzHex;
        if (addKey !== ":same") {
          if (addKey === "") {
            addballzHex = baseRec ? palette : undefined;
          } else {
            const addRec = resolvePaletteRecord(addKey);
            if (addRec) addballzHex = addRec.hex;
          }
        }
        if (baseRec || addballzHex !== undefined) {
          map.set(cid, {
            paletteHex: baseRec?.hex ?? null,
            addballzHex,
          });
        }
      }
      return map.size ? map : null;
    }

    async function ensureClip(
      clip,
      clothesIds = [],
      rawBody = null,
      rawBodyPaint = null,
      rawClothPalettes = null,
      rawCoatPalette = "",
    ) {
      const look = normalizeBodyLook(rawBody);
      const bodyKey = `${look.age},${look.fatness},${look.bodyScale},${look.ballScale},${look.headSize},${look.earLength},${look.pawSize},${look.bodyLength},${look.faceLength},${look.legLength},${look.fuzzDelta}`;
      const explicitCoatPalRec = rawCoatPalette ? resolvePaletteRecord(rawCoatPalette) : null;
      lastCoatPaletteSatisfied = Boolean(explicitCoatPalRec);
      const autoRequestedPalRec = !explicitCoatPalRec && !paletteOverride && requestedPalette
        ? resolvePaletteRecord(requestedPalette)
        : null;
      const effectiveCoatPalRec = explicitCoatPalRec ?? autoRequestedPalRec ?? null;
      const coatPalKey = effectiveCoatPalRec?.id ?? "";
      const effectivePetPalette = effectiveCoatPalRec?.hex ?? paletteOverride ?? palette;
      const paintKey = serializePetzBodyPaintKey(rawBodyPaint);
      const clothPalKey = serializeClothPalettesKey(clothesIds, rawClothPalettes);
      const texVer = customTextureVersion;
      const key = `${clip}|${coatPalKey}|${clothesIds.join(",")}|${clothPalKey}|${texVer}|${bodyKey}|${paintKey}`;
      if (cachedClipKey === key && cachedClipData) return cachedClipData;
      if (
        cachedLoadedClip !== clip ||
        cachedLoadedPaintKey !== paintKey ||
        cachedLoadedCoatPalKey !== coatPalKey ||
        cachedLoadedTexVer !== texVer ||
        !cachedLoadedModel
      ) {
        const painted = paintKey
          ? applyPetzPaintToAppearance(appearance, rawBodyPaint, effectivePetPalette)
          : { appearance, customPaint: null };
        const activeModels = getModelsForPalette(coatPalKey, effectiveCoatPalRec?.hex ?? null);
        cachedLoadedModel = await activeModels.load({ ...painted.appearance, breed, animation: clip });
        cachedCustomPaint = painted.customPaint;
        cachedLoadedClip = clip;
        cachedLoadedPaintKey = paintKey;
        cachedLoadedCoatPalKey = coatPalKey;
        cachedLoadedTexVer = texVer;
      }
      const loaded = cachedLoadedModel;
      lastCoatMissingSet = new Set(loaded.missingTextures ?? []);
      const garmentRows = [];
      const textureSources = new Map();
      for (const [index, tile] of loaded.textureSources) {
        textureSources.set(index, {
          width: tile.width,
          height: tile.height,
          indices: tile.indices,
          remaps: tile.remaps,
          transparentIndex: enableTransparency ? 253 : null,
          ...(tile.surfaceWidth !== undefined ? { surfaceWidth: tile.surfaceWidth } : {}),
          ...(tile.surfaceHeight !== undefined ? { surfaceHeight: tile.surfaceHeight } : {}),
        });
      }
      const garments = await resolveGarments(clothesIds);
      const garmentPalettes = buildGarmentPalettesMap(clothesIds, rawClothPalettes);
      const clothingTexturePalettes = garmentPalettes ? new Map() : null;
      const adjustments = appearance.adjustClothing
        ? blendAdjustClothing(appearance.adjustClothing.adult, appearance.adjustClothing.juvenile, look.age)
        : null;
      const hasBodyMods =
        look.headSize !== 100 || look.earLength !== 100 || look.pawSize !== 100 ||
        look.bodyLength !== 0 || look.faceLength !== 0 || look.legLength !== 0 ||
        look.fuzzDelta !== 0 || look.bodyScale !== 100 || look.ballScale !== 100;
      const rawPrepared = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
        attachments: true,
        projections: true,
        moves: true,
        head: true,
        extensions: true,
        legs: true,
        ears: true,
        feet: true,
        sizes: true,
        scales: true,
        ageAnatomy: true,
        age: look.age,
        fatness: look.fatness,
        retainUnscaledFrames: true,
        allowInactiveProjections: true,
        afterAgeAnatomy: garments.length || hasBodyMods
          ? model => {
            let working = applyPetBodyProportions(model, look);
            if (garments.length) {
              working = applyClothingToBody(working, {
                species,
                age: look.age,
                garments,
                garmentPalettes,
                clothingTexturePalettes,
                adjustments,
                textureSources,
                resolveBitmap: (garment, upperName, def) => {
                  const found = resolveGarmentBitmapRecord(
                    garment,
                    upperName,
                    explicitPictures,
                    uploadedByStem,
                    excludedStems,
                  );
                  if (upperName) {
                    garmentRows.push({
                      stem: upperName,
                      fileName: def?.fileName,
                      hintPath: def?.hintPath,
                      status: found ? found.status : "missing",
                      source: `clothes: ${garment.name}`,
                    });
                  }
                  return found?.bytes ?? null;
                },
                originalPalette: palette,
                enableTransparency,
              });
            }
            return applyPetBodyScales(working, look);
          }
          : null,
      });
      lastGarmentTextureRows = garmentRows;
      const clothingRouting = garments.length && garmentPalettes
        ? extractClothingPaletteRouting(rawPrepared, clothingTexturePalettes)
        : null;
      const { bodyModel: body, partPalettes } = isolatePartPaletteTextures(rawPrepared, textureSources, {
        customPaint: cachedCustomPaint,
        clothingPalettes: clothingRouting,
      });
      cachedClipKey = key;
      cachedClipData = { preparedClip: body, textureSources, partPalettes };
      return cachedClipData;
    }

    const defaultPreset = CURATED_CLIPS[species][0];
    await ensureClip(defaultPreset.clip, [], null, null, null);

    const session = {
      petId,
      game: "petz",
      kind: "pet",
      is3d: true,
      supportsHex: true,
      supportsClothes: false,
      supportsBody: true,
      bodyFeatures,
      bodyDefaults,
      supportsPaint: paintConfig.parts.length > 0,
      paintConfig,
      equippedClothes: "",
      name: appearance.name,
      species,
      breedName: appearance.breedName,
      headShot: appearance.headShot,
      presets: CURATED_CLIPS[species],
      clips: speciesLib.clips,
      lastRender: null,
      get notices() {
        return computeNotices(session.kind ?? "pet");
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
      standingLoops() {
        if (!speciesLib.standingCache) {
          speciesLib.standingCache = standingLoopClips(
            speciesLib.directory,
            clip => speciesLib.libraryMap.get("BDT:" + speciesLib.kind + clip) ?? null,
            species,
          );
        }
        return speciesLib.standingCache;
      },
      async render(options) {
        const clip = Number.isInteger(options?.clip) ? options.clip : defaultPreset.clip;
        const clothesIds = Array.isArray(options?.clothes) ? options.clothes : [];
        const { preparedClip, textureSources, partPalettes } = await ensureClip(
          clip,
          clothesIds,
          options?.body ?? null,
          options?.bodyPaint ?? null,
          options?.clothPalettes ?? null,
          options?.coatPalette ?? "",
        );
        let connectedToyProvider = null;
        const connSpec = options?.connectedToy
          ? normalizeConnectedToySpec(options.connectedToy, "petz")
          : null;
        if (!connSpec) {
          lastConnectedToySession = null;
        }
        if (connSpec) {
          const toySession = await resolvePetzConnectedToySession(connSpec.toyId);
          lastConnectedToySession = toySession && toySession.is3d ? toySession : null;
          if (toySession && typeof toySession.renderConnectedFrame === "function") {
            const resolvedSocket = connSpec.socket === "auto"
              ? resolveAutoToySocket({
                game: "petz",
                species,
                clipId: clip,
                toyId: connSpec.toyId,
                toyLabel: toySession.name,
              })
              : connSpec.socket;
            const anchorBall = petzAnchorBallForSocket(species, resolvedSocket);
            const connPal = connSpec.palette ? resolvePaletteRecord(connSpec.palette) : null;
            const grabSpec = toySession.is3d
              ? petz3dToyGrabSpec(toySession.modelStem, resolvedSocket, clip)
              : { grabBall: 0, auxYaw: 0, hideBalls: null };

            connectedToyProvider = ({ step, stepIndex, totalSteps, body, petBounds, headRotation, baseTilt }) => {
              let toyYaw = wrapTurn(step.yaw + grabSpec.auxYaw);
              let toyPitch = wrapTurn(step.pitch);
              let toyRoll = wrapTurn(step.roll);
              let toyTilt = baseTilt;
              if (toySession.is3d) {
                if (resolvedSocket === "mouth") {
                  toyYaw = wrapTurn(step.yaw + (headRotation?.[0] ?? 0) + grabSpec.auxYaw);
                  toyPitch = wrapTurn(step.pitch + (headRotation?.[1] ?? 0));
                  toyRoll = wrapTurn(step.roll + (headRotation?.[2] ?? 0));
                } else if (resolvedSocket === "suckle") {
                  toyYaw = wrapTurn(step.yaw + (headRotation?.[0] ?? 0));
                  toyPitch = wrapTurn(step.pitch + 48);
                  toyRoll = wrapTurn(step.roll + (step.yaw >= 0 ? 20 : -20));
                }
              }
              const rawToy = toySession.renderConnectedFrame({
                stepIndex,
                totalSteps,
                clip: connSpec.clip,
                socket: resolvedSocket,
                yaw: toyYaw,
                pitch: toyPitch,
                roll: toyRoll,
                tilt: toyTilt,
                grabBall: grabSpec.grabBall,
                hideBalls: grabSpec.hideBalls,
                itemPaletteHex: connPal?.hex ?? null,
                itemPaletteId: connPal?.id ?? "",
              });
              const layer = transformConnectedToySprite(rawToy, connSpec);
              if (!layer) return null;

              const safeAnchor = Math.min(Math.max(0, anchorBall), body.frames[0].length - 1);
              const pt = body.frames[0][safeAnchor] ?? [0, 0];
              if (resolvedSocket === "ride") {
                return {
                  layer,
                  socket: resolvedSocket,
                  anchorBall: safeAnchor,
                  beforeBalls: true,
                  drawX: Math.round((petBounds.left + petBounds.right) / 2 - layer.grabX + connSpec.offsetX),
                  drawY: Math.round(petBounds.bottom - layer.grabY + connSpec.offsetY),
                };
              }
              if (resolvedSocket === "floor-front") {
                return {
                  layer,
                  socket: resolvedSocket,
                  anchorBall: safeAnchor,
                  beforeBalls: false,
                  drawX: Math.round(pt[0] - layer.grabX + connSpec.offsetX),
                  drawY: Math.round(petBounds.bottom - layer.height + 2 + connSpec.offsetY),
                };
              }
              return {
                layer,
                socket: resolvedSocket,
                anchorBall: safeAnchor,
                beforeBalls: false,
                drawX: Math.round(pt[0] - layer.grabX + connSpec.offsetX),
                drawY: Math.round(pt[1] - layer.grabY + connSpec.offsetY),
              };
            };
          }
        }
        const rendered = renderPreparedClip({
          preparedClip,
          textureSources,
          partPalettes,
          species,
          headShot: appearance.headShot,
          furSeed: appearance.furSeed,
          texturedIrises,
          enableTransparency,
          connectedToyProvider,
          options: options ?? {},
        });
        if (options?.raw) session.lastRender = rendered;
        return { ...rendered, notices: computeNotices(session.kind ?? "pet") };
      },
      dispose() {
        cachedClipData = null;
        cachedClipKey = null;
        cachedLoadedClip = null;
        cachedLoadedPaintKey = null;
        cachedLoadedCoatPalKey = null;
        cachedLoadedTexVer = -1;
        cachedLoadedModel = null;
        cachedCustomPaint = null;
        session.lastRender = null;
        modelsByPalette.clear();
        explicitPictures.clear();
        stockPictures.clear();
      },
    };
    petSessions.get(petId)?.dispose?.();
    petSessions.set(petId, session);
    return session;
  }

  function storeSession(petId, session) {
    wrapSessionPalettes(session);
    const prior = petSessions.get(petId);
    if (prior && prior !== session) prior.dispose?.();
    petSessions.set(petId, session);
    return session;
  }

  function ensurePetzCatalog() {
    if (!petzCatalog) {
      petzCatalog = createPetzCatalogAdapter({
        ensureBundle,
        attachRows,
        ensurePalette,
        ensureSpeciesLibrary,
        addPetSession: addPet,
        getCustomTexture: stem => resolveCustomTexture(stem)?.bytes ?? null,
        resolveCustomTexture,
        getCustomTextureVersion: () => customTextureVersion,
      });
    }
    return petzCatalog;
  }

  function ensureOddballz() {
    if (!oddballz) {
      oddballz = createOddballzAdapter({
        ...(fetch ? { fetch } : {}),
        unpack: (packed, opts) => ensureKeeper().unpack(packed, opts),
        resolveCustomTexture,
        getCustomTextureVersion: () => customTextureVersion,
        resolvePaletteRecord,
      });
    }
    return oddballz;
  }

  function ensureBabyz() {
    if (!babyz) {
      babyz = createBabyzAdapter({
        ...(fetch ? { fetch } : {}),
        unpack: (packed, opts) => ensureKeeper().unpack(packed, opts),
        resolveCustomTexture,
        getCustomTextureVersion: () => customTextureVersion,
        resolvePaletteRecord,
      });
    }
    return babyz;
  }

  function removePet(petId) {
    petSessions.get(petId)?.dispose?.();
    petSessions.delete(petId);
  }

  async function resolvePetzConnectedToySession(toyId) {
    const key = String(toyId ?? "").trim();
    if (!key) return null;
    if (customConnectedToys.has(key)) {
      return customConnectedToys.get(key).session;
    }
    const tabMatch = /^tab-toy:(\d+)$/.exec(key);
    if (tabMatch) {
      const tabSession = petSessions.get(Number(tabMatch[1])) ?? null;
      if (tabSession?.game === "petz" && tabSession?.kind === "toy") return tabSession;
    }
    const lower = key.toLowerCase();
    if (!connectedPetzToys.has(lower)) {
      const pending = ensurePetzCatalog().addBundledToy(`__petz_connected__:${lower}`, { toyId: key });
      connectedPetzToys.set(lower, pending);
      pending.catch(() => {
        if (connectedPetzToys.get(lower) === pending) connectedPetzToys.delete(lower);
      });
    }
    return connectedPetzToys.get(lower);
  }

  async function addCustomConnectedToy(bytes, fileName = "") {
    const id = `custom-toy:${nextCustomConnectedToyId++}`;
    const session = await ensurePetzCatalog().addUploadedToy(id, { bytes, fileName });
    const entry = {
      id,
      label: session.name,
      is3d: Boolean(session.is3d),
      custom: true,
      session,
    };
    customConnectedToys.set(id, entry);
    return {
      id: entry.id,
      label: entry.label,
      is3d: entry.is3d,
      custom: true,
      clips: [...(session.clips ?? [])],
    };
  }

  function listCustomConnectedToys() {
    return [...customConnectedToys.values()].map(item => ({
      id: item.id,
      label: item.label,
      is3d: item.is3d,
      custom: true,
    }));
  }

  async function inspectConnectedToy(game, toyId) {
    if (game === "babyz") return ensureBabyz().inspectToy(toyId);
    if (game === "oddballz") return ensureOddballz().inspectToy(toyId);
    const session = await resolvePetzConnectedToySession(toyId);
    if (!session) throw Error(`Unknown Petz toy: ${toyId}.`);
    return {
      toyId: String(toyId),
      label: session.name,
      is3d: Boolean(session.is3d),
      clips: [...(session.clips ?? [])],
    };
  }

  async function listCatalog(game) {
    if (game === "petz") {
      const base = await ensurePetzCatalog().listCatalog();
      return {
        ...base,
        customToys: listCustomConnectedToys(),
      };
    }
    if (game === "oddballz") return ensureOddballz().listCatalog();
    if (game === "babyz") return ensureBabyz().listCatalog();
    throw Error("Unknown catalog game.");
  }

  async function addCatalogActor(petId, spec, hexOptions = {}, onLoading = () => {}) {
    const game = spec?.game ?? "petz";
    const isToy = spec?.kind === "toy";
    if (game === "petz") {
      if (isToy) {
        const resolvedHex = await resolveNonPetzHexOptions(hexOptions);
        const session = await ensurePetzCatalog().addBundledToy(
          petId,
          { toyId: spec.toyId ?? spec.itemId, hexOptions: resolvedHex },
          onLoading,
        );
        return storeSession(petId, session);
      }
      removePet(petId);
      const session = await ensurePetzCatalog().addStockBreed(
        petId,
        {
          breedId: spec.breedId ?? spec.itemId,
          ...(spec.seed !== undefined ? { seed: spec.seed } : {}),
          name: spec.name,
        },
        hexOptions ?? {},
        onLoading,
      );
      const base = petSessions.get(petId);
      if (base && base !== session && !session.dispose && base.dispose) {
        session.dispose = () => base.dispose();
      }
      petSessions.set(petId, session);
      return session;
    }
    if (game === "oddballz") {
      const resolvedHex = await resolveNonPetzHexOptions(hexOptions);
      if (isToy) {
        const session = await ensureOddballz().addToy(
          petId,
          { toyId: spec.toyId ?? spec.itemId, hexOptions: resolvedHex },
          onLoading,
        );
        return storeSession(petId, session);
      }
      const session = await ensureOddballz().addStockCreature(
        petId,
        {
          code: spec.code ?? spec.itemId,
          littleOne: Boolean(spec.littleOne),
          ...(spec.seed !== undefined ? { seed: spec.seed } : {}),
          name: spec.name,
          hexOptions: resolvedHex,
        },
        onLoading,
      );
      return storeSession(petId, session);
    }
    if (game === "babyz") {
      const resolvedHex = await resolveNonPetzHexOptions(hexOptions);
      if (isToy) {
        const session = await ensureBabyz().addToy(
          petId,
          { toyId: spec.toyId ?? spec.itemId, hexOptions: resolvedHex },
          onLoading,
        );
        return storeSession(petId, session);
      }
      const session = await ensureBabyz().addStockBaby(
        petId,
        {
          babyId: spec.babyId ?? spec.itemId,
          ...(spec.seed !== undefined ? { seed: spec.seed } : {}),
          clothesSlug: spec.clothesSlug ?? "",
          name: spec.name,
          hexOptions: resolvedHex,
        },
        onLoading,
      );
      return storeSession(petId, session);
    }
    throw Error("Unknown catalog game.");
  }

  async function addUploadedPetzToy(petId, { bytes, fileName, hexOptions = null }, onLoading = () => {}) {
    const resolvedHex = await resolveNonPetzHexOptions(hexOptions);
    const session = await ensurePetzCatalog().addUploadedToy(petId, { bytes, fileName, hexOptions: resolvedHex }, onLoading);
    return storeSession(petId, session);
  }

  async function addUploadedCreature(petId, { bytes, fileName, hexOptions = null }, onLoading = () => {}) {
    const resolvedHex = await resolveNonPetzHexOptions(hexOptions);
    const session = await ensureOddballz().addUploadedCreature(petId, { bytes, fileName, hexOptions: resolvedHex }, onLoading);
    return storeSession(petId, session);
  }

  async function addUploadedBaby(petId, { bytes, fileName, clothesSlug = "", hexOptions = null }, onLoading = () => {}) {
    const resolvedHex = await resolveNonPetzHexOptions(hexOptions);
    const session = await ensureBabyz().addUploadedBaby(petId, { bytes, fileName, clothesSlug, hexOptions: resolvedHex }, onLoading);
    return storeSession(petId, session);
  }

  async function setPetClothes(petId, clothesSlug = "") {
    const session = petSessions.get(petId);
    if (!session || typeof session.setClothes !== "function") {
      throw Error("This character does not support Babyz clothes.");
    }
    await session.setClothes(clothesSlug);
    return session;
  }

  async function loadWallpapers() {
    if (wallpaperList) return wallpaperList;
    const { payload: data } = await ensureBundle();
    const rows = data.files.filter(row => /\/Wallpaper\/[^/]+\.bmp$/i.test(row.path));
    await attachRows(rows);
    const list = [];
    for (const { path, encoded } of rows) {
      const name = path.split("/").pop().slice(0, -4);
      const decoded = decodeBmpRgba(encoded);
      list.push({ name, ...decoded });
    }
    list.sort((a, b) => (a.name === "Logo") - (b.name === "Logo") || a.name.localeCompare(b.name, "en"));
    wallpaperList = list;
    for (const item of list) wallpaperByName.set(item.name, item);
    return list;
  }

  function rememberPlayscene(key, decoded) {
    if (playsceneCache.has(key)) playsceneCache.delete(key);
    playsceneCache.set(key, decoded);
    while (playsceneCache.size > 4) {
      const oldest = playsceneCache.keys().next().value;
      playsceneCache.delete(oldest);
    }
    return decoded;
  }

  function findSharedToySpriteRow(data, upperName) {
    for (const packet of [
      data?.familyToys,
      data?.adoptionToys,
      data?.toys,
      data?.case,
      data?.caseToys,
      data?.enchantedBox,
    ]) {
      for (const mod of packet?.modules ?? []) {
        for (const r of mod?.resources ?? []) {
          if (r.type?.toUpperCase() === "SPR" && r.name?.toUpperCase() === upperName) {
            return r;
          }
        }
      }
    }
    return null;
  }

  async function loadPlayscene(set, id, variant = "day", fixture = "band") {
    const hasFixtures = (set === "petz5" && id === "circus") || (set === "petz4" && id === "Gypsy Circus");
    const activeFixture = hasFixtures ? (fixture || "band") : "";
    const cacheKey = activeFixture ? `${set}:${id}:${variant}:${activeFixture}` : `${set}:${id}:${variant}`;
    if (playsceneCache.has(cacheKey)) return playsceneCache.get(cacheKey);

    if (set === "petz5") {
      await ensurePalette();
      const specs = roomPropSpecs(set, id, variant, activeFixture || "band");
      const neededSprs = [...new Set(specs.map(spec => spec.spr))];
      const entry = PETZ5_PLAYSCENES.find(item => item.id === id);
      if (!entry) throw Error("Unknown Petz 5 playscene.");
      const bmpName = entry.variants[variant] ?? entry.variants.day;
      const { payload: data } = await ensureBundle();
      const packet = data[entry.id];
      const allResources = packet?.modules?.flatMap(m => m.resources ?? []) ?? [];
      const row = allResources.find(r => r.type === "BMP" && r.name.toUpperCase() === bmpName);
      if (!row) throw Error("Playscene art is not available in this bundle.");
      const sprRows = new Map();
      for (const name of neededSprs) {
        const found = allResources.find(r => r.type.toUpperCase() === "SPR" && r.name.toUpperCase() === name)
          ?? findSharedToySpriteRow(data, name);
        if (found) sprRows.set(name, found);
      }
      await attachRows([row, ...sprRows.values()]);
      const decoded = decodeBmpRgba(row.encoded);
      const composed = composeRoomProps({
        set,
        id,
        variant,
        fixture: activeFixture || "band",
        baseRgba: decoded.rgba,
        width: decoded.width,
        height: decoded.height,
        getSpriteBytes: name => sprRows.get(name)?.encoded ?? null,
        paletteBgra: defaultPaletteBgra,
      });
      return rememberPlayscene(cacheKey, {
        key: cacheKey,
        width: decoded.width,
        height: decoded.height,
        rgba: composed.rgba,
        foregroundRgba: composed.foregroundRgba,
      });
    }
    if (set === "petz4") {
      await ensurePalette();
      const specs = roomPropSpecs(set, id, variant, activeFixture || "band");
      const neededSprs = [...new Set(specs.map(spec => spec.spr))];
      const entry = PETZ4_PLAYSCENES.find(item => item.id === id);
      const inv = entry && restoredRoomInventory[entry.id];
      if (!inv) throw Error("Unknown Petz 4 playscene.");
      const doFetch = fetch ?? globalThis.fetch;
      const fetchFile = async (filename, pin) => {
        const url = "/petz/restored-rooms/" + encodeURIComponent(entry.id) + "/" + filename;
        const response = await doFetch(url);
        if (!response.ok) throw Error("Couldn’t load playscene " + entry.label + ".");
        const bytes = new Uint8Array(await response.arrayBuffer());
        await verifyRestoredRoomBytes(bytes, pin, entry.id + "/" + filename);
        return bytes;
      };
      const sprEntries = neededSprs.filter(name => inv.props?.["SPR:" + name]);
      const sharedSprNames = neededSprs.filter(name => !inv.props?.["SPR:" + name]);
      const [image, recipeBytes, ...sprBuffers] = await Promise.all([
        fetchFile(inv.day + ".jxl", inv.image),
        fetchFile(inv.day + ".json", inv.recipe),
        ...sprEntries.map(name => fetchFile(name + ".spr", inv.props["SPR:" + name])),
      ]);
      await loadBrowserPictureJxl();
      const recipe = JSON.parse(new TextDecoder().decode(recipeBytes));
      const bmpBytes = await browserPictureJxlUnpackTurns({ recipe, jxl: image });
      await verifyRestoredRoomBytes(bmpBytes, inv.bitmap, entry.id + "/" + inv.day);
      const decoded = decodeBmpRgba(bmpBytes);
      const sprMap = new Map(sprEntries.map((name, idx) => [name, sprBuffers[idx]]));
      if (sharedSprNames.length) {
        const { payload: data } = await ensureBundle();
        const extraRows = [];
        for (const name of sharedSprNames) {
          const found = findSharedToySpriteRow(data, name);
          if (found) extraRows.push([name, found]);
        }
        if (extraRows.length) {
          await attachRows(extraRows.map(([, r]) => r));
          for (const [name, r] of extraRows) {
            if (r.encoded instanceof Uint8Array) sprMap.set(name, r.encoded);
          }
        }
      }
      const composed = composeRoomProps({
        set,
        id,
        variant: "day",
        fixture: activeFixture || "band",
        baseRgba: decoded.rgba,
        width: decoded.width,
        height: decoded.height,
        getSpriteBytes: name => sprMap.get(name) ?? null,
        paletteBgra: defaultPaletteBgra,
      });
      return rememberPlayscene(cacheKey, {
        key: cacheKey,
        width: decoded.width,
        height: decoded.height,
        rgba: composed.rgba,
        foregroundRgba: composed.foregroundRgba,
      });
    }
    if (set === "oddballz") {
      const scene = await ensureOddballz().loadPlayscene(id);
      const key = scene.key ?? cacheKey;
      return rememberPlayscene(key, { ...scene, key });
    }
    if (set === "babyz") {
      const scene = await ensureBabyz().loadPlayscene(id);
      const key = scene.key ?? cacheKey;
      return rememberPlayscene(key, { ...scene, key });
    }
    throw Error("Unknown playscene set.");
  }

  return {
    addPet,
    listCatalog,
    addCatalogActor,
    addUploadedPetzToy,
    addUploadedCreature,
    addUploadedBaby,
    setPetClothes,
    removePet,
    getPet: petId => petSessions.get(petId) ?? null,
    loadWallpapers,
    getWallpaper: name => wallpaperByName.get(name) ?? null,
    loadPlayscene,
    getPlayscene: key => playsceneCache.get(key) ?? null,
    loadClothesCatalog: (game = "petz") => (game === "babyz" ? ensureBabyz().loadClothesCatalog() : loadClothesCatalog()),
    addCustomCloth,
    addCustomConnectedToy,
    listCustomConnectedToys,
    inspectConnectedToy,
    addCustomPalette,
    listPalettes,
    addCustomTexture,
    removeCustomTexture,
    clearCustomTextures,
    listCustomTextures,
    dispose() {
      for (const session of petSessions.values()) session.dispose?.();
      petSessions.clear();
      for (const pending of connectedPetzToys.values()) {
        Promise.resolve(pending).then(s => s?.dispose?.()).catch(() => {});
      }
      connectedPetzToys.clear();
      for (const entry of customConnectedToys.values()) entry.session?.dispose?.();
      customConnectedToys.clear();
      speciesLibraries.clear();
      wallpaperByName.clear();
      wallpaperList = null;
      playsceneCache.clear();
      clothesCatalog = null;
      bundledGarments.clear();
      customGarments.clear();
      palettesById.clear();
      paletteIdByLowerName.clear();
      uploadedTexturesByStem.clear();
      localTexturesByStem.clear();
      commonClothBitmaps = null;
      petzCatalog = null;
      oddballz = null;
      babyz = null;
      keeper?.close();
      keeper = null;
      bundle = null;
      payload = null;
      bundlePromise = null;
    },
  };
}

export async function createGifSession(appearance, hexOptions, onLoading = () => {}) {
  const workspace = createImageWorkspace();
  const pet = await workspace.addPet(0, appearance, hexOptions, onLoading);
  return {
    species: pet.species,
    breedName: pet.breedName,
    headShot: pet.headShot,
    presets: pet.presets,
    clips: pet.clips,
    get notices() {
      return pet.notices;
    },
    standingLoops: () => pet.standingLoops(),
    render: options => pet.render(options),
    dispose: () => workspace.dispose(),
  };
}
