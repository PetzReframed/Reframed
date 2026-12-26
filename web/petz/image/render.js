// Local pet loading and unit-scale RGBA frame rendering for Petz Image Maker
// (port addition, web/petz/image). Shares the native ballz, depth order, shading,
// head rotation, eyelid and hex-file pipelines with Petz Player and the editor.

import { inspectPetAppearance, savedBodyFatness } from "../pet-save.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { createPreviewModels, looseLnzSections } from "../editor/preview-model.js";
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
import { playerHex } from "../player/hex.js";
import { pupilOffset } from "../player/look.js";
import {
  CURATED_CLIPS,
  GIF_LIMITS,
  NEUTRAL_EYES,
  VIEW_PRESETS,
  buildFrameSchedule,
  parseHeadShot,
  standingLoopClips,
} from "./presets.js";

const SHADOW_RGB = [0x24, 0x33, 0x1f];
const SHADOW_ALPHA = 0x30;
const FRAME_PADDING = 4;

export function parseHexColor(hex) {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) {
    throw RangeError("Choose a valid hex background color.");
  }
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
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
  return {
    species: pet.species,
    breedName: pet.breedName,
    definitionPath: pet.definitionPath,
    age: need("Age"),
    fatness: savedBodyFatness(bytes, pet),
    furSeed: pet.lnzVariationSeed ?? 1,
    headShot: parseHeadShot(looseLnzSections(encodeLnzText(definitions.adult), pet.lnzVariationSeed), pet.species),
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
  species,
  headShot,
  furSeed = 1,
  texturedIrises = false,
  enableTransparency = false,
  options = {},
}) {
  const {
    start = 0,
    end = preparedClip.unscaledFrames.length,
    view = "portrait",
    yaw = null,
    pitch = null,
    roll = null,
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

  const isPortrait = view === "portrait";
  const preset = VIEW_PRESETS[view] ?? null;
  const baseYaw = yaw !== null && yaw !== undefined ? yaw : (isPortrait ? headShot.actorRotation.yaw : (preset?.yaw ?? 0));
  const basePitch = pitch !== null && pitch !== undefined ? pitch : (isPortrait ? headShot.actorRotation.pitch : (preset?.pitch ?? 0));
  const baseRoll = roll !== null && roll !== undefined ? roll : (isPortrait ? headShot.actorRotation.roll : (preset?.roll ?? 0));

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

  const baseEyes = expression === "portrait"
    ? (isPortrait ? headShot.eyelids : eyelidExpressionTargets(NEUTRAL_EYES, "normal"))
    : eyelidExpressionTargets(NEUTRAL_EYES, expression);
  const eyelidFrames = blink && expression !== "closed" && schedule.steps.length >= 6
    ? blinkTrace(baseEyes, schedule.steps.length, {
      initialCountdown: Math.floor(schedule.steps.length / 2),
      closeSample: 0,
      reopenSample: 0,
    }).map(row => row.eyes)
    : null;
  const headRotation = isPortrait && preparedClip.headRotation?.pivot !== null ? headShot.headRotation : null;
  const gaze = isPortrait ? headShot.gaze : null;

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

    const actorRotations = [{ yaw: step.yaw, pitch: step.pitch, roll: step.roll, tilt: 0 }];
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

    const bounds = poseBounds(body);
    if (!Number.isFinite(bounds.left + bounds.right + bounds.top + bounds.bottom)) {
      throw Error("This animation frame has no visible balls.");
    }
    if (bounds.right - bounds.left > maxSide || bounds.bottom - bounds.top > maxSide) {
      throw Object.assign(RangeError(`The pet exceeds the ${maxSide} × ${maxSide} pixel drawing limit.`), { code: "limits" });
    }

    const prepared = prepareNativeShading(
      prepareNativeDepthOrder(body, depthHistory),
      preparedClip.shading?.contrast ?? 0,
      shadingState,
    );
    shadingState = prepared.nativeShading.states[0];

    const requests = bodyTextureRequests(prepared, {
      lineCoats: true,
      paintballs: true,
      eyePass: true,
      texturedIrises,
    });
    for (const [id, request] of requests) {
      if (!pixels.has(id)) {
        pixels.set(id, remapIndividualTexture(textureSources.get(request.index), request.color, preparedClip.palette));
      }
    }

    const eyelids = eyelidFrames ? eyelidFrames[index] : baseEyes;
    const drawOnce = margin => {
      const canvasW = Math.ceil(bounds.right - bounds.left) + margin * 2;
      const canvasH = Math.ceil(bounds.bottom - bounds.top) + margin * 2;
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
          x: tx + (bounds.originLeft + bounds.originRight) / 2,
          y: ty + bounds.originBottom,
        });
      } finally {
        renderer.dispose();
      }
      const box = opaqueBounds(buffer.data, canvasW, canvasH);
      if (!box) throw Error("This animation frame drew no pixels.");
      const clipped = box.left === 0 || box.top === 0 || box.right === canvasW || box.bottom === canvasH;
      if (clipped && margin < 256) return drawOnce(256);
      return {
        width: box.right - box.left,
        height: box.bottom - box.top,
        rgba: cropRgba(buffer.data, canvasW, box),
        origin: { x: Math.round(box.left - tx), y: Math.round(box.top - ty) },
        shadow: {
          cx: (bounds.left + bounds.right) / 2,
          cy: bounds.bottom - 2,
          rx: Math.max(24, (bounds.right - bounds.left) * 0.42),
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

// Resolve only names in the game manifest; nothing from the save is used in a URL or cache key.
async function loadBundleResources({ species, breedName, definitionPath }, { names, pictures, custom }, pictureKeeper) {
  const kind = species.toUpperCase();
  const bundle = await openNativeApplicationBundle({ pictureKeeper, cacheStorage: null });
  const payload = bundle.payload({ partial: true });
  const breeds = payload.breeds.filter(packet => packet.species === species);
  const matches = name => name && breeds.find(packet =>
    packet.modules[0].container.split("/").pop().split(".")[0].toLowerCase() === name.toLowerCase());
  const pathStem = definitionPath?.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "");
  const own = matches(custom?.parent) ?? matches(breedName) ?? matches(pathStem);
  const packet = nativeBunnyLooksPacket(own ?? matches(species === "cat" ? "Calico" : "Scottie"), payload.bunnyLooks);
  const palette = payload.palette.resources.find(row => row.name === "PALETTE");

  // Every species BHD, master LNZ, and BDT clip lives in the single species library byte file.
  const library = packet.modules[1].resources.filter(row => {
    const type = row.type.toUpperCase();
    const name = row.name.toUpperCase();
    return (type === "BHD" && name === kind) ||
      (type === "LNZ" && name === kind + "MASTER") ||
      (type === "BDT" && name.startsWith(kind));
  });

  const stock = new Map();
  const collectStock = source => {
    for (const row of source?.resources ?? []) {
      if (row.type !== "BMP") continue;
      const name = row.name.toUpperCase();
      if (names.has(name) && !pictures.has(name) && !stock.has(name)) stock.set(name, row);
    }
  };
  for (const [index, module] of packet.modules.entries()) {
    if (!index && custom) continue;
    const sources = index ? [module, ...payload.breeds.map(other => other.modules[index])
      .filter(other => other.container === module.container)] : [module];
    for (const source of sources) collectStock(source);
  }
  collectStock(payload.clothes?.[0]?.modules[1]);
  if (stock.size < names.size) {
    collectStock(payload.bunnyLooks);
    for (const other of payload.breeds) {
      for (const module of other.modules) collectStock(module);
      if (other.restored) collectStock({ resources: other.restored });
      if (other.port) collectStock({ resources: other.port });
    }
  }

  const rows = [palette, ...library, ...stock.values()];
  if (!custom) rows.push(packet.breedModule);
  const selected = new Set(rows);
  function discard(value) {
    if (!value || typeof value !== "object" || selected.has(value) || ArrayBuffer.isView(value)) return;
    if (value.encoded?.$nativeBytes) bundle.discard(value);
    else for (const child of Object.values(value)) discard(child);
  }
  discard(payload);

  const files = new Set(rows.filter(row => row.encoded.$nativeBytes).map(row => row.encoded.$nativeBytes[0]));
  for (const file of files) await bundle.loadModules([file]);
  bundle.attach(rows);
  for (const row of rows) {
    if (typeof row.encoded === "string") row.encoded = Uint8Array.from(atob(row.encoded), c => c.charCodeAt(0));
  }

  for (const [name, row] of stock) pictures.set(name, row.encoded);
  const defaultPalette = Array.from({ length: 256 }, (_, index) => {
    const start = 54 + 4 * index;
    return "#" + [2, 1, 0].map(c => palette.encoded[start + c].toString(16).padStart(2, "0")).join("");
  });
  const libraryMap = new Map(library.map(row => [row.type.toUpperCase() + ":" + row.name.toUpperCase(), row.encoded]));
  const breed = { id: packet.breedId, species, container: packet.modules[0].container };
  return {
    libraryMap,
    module: custom?.bytes ?? packet.breedModule.encoded,
    breed,
    fallback: !own,
    defaultPalette,
  };
}

export async function createGifSession(appearance, hexOptions, onLoading = () => {}) {
  const { species, age, fatness } = appearance;
  const hex = await playerHex(appearance, hexOptions);
  const { pictures, notices, paletteOverride, texturedIrises, enableTransparency } = hex;
  const keeper = createBrowserPictureKeeper({ slots: 1, Worker: null });
  const { libraryMap, module, breed, fallback, defaultPalette } =
    await loadBundleResources(appearance, hex, keeper).finally(() => keeper.close());

  if (fallback) {
    notices.push("Using " + breed.container.split("/").pop() + " until you add the breed file for " + appearance.breedName + ".");
  }
  onLoading();

  const kind = species.toUpperCase();
  const bhdBytes = libraryMap.get("BHD:" + kind);
  const directory = decodeRawFrameDirectory(bhdBytes);
  const clips = directory.groups
    .map((offsets, clip) => ({ clip, frames: offsets.length }))
    .filter(row => row.frames > 0 && libraryMap.has("BDT:" + kind + row.clip));

  const models = createPreviewModels(request => ({
    ready: true,
    module,
    resources: request.resources.map(({ type, name }) => ({
      type,
      name,
      bytes: type === "BMP"
        ? [pictures.get(name)]
        : [null, libraryMap.get(type.toUpperCase() + ":" + name.toUpperCase())],
    })),
  }), {
    missingTextures: "undrawn",
    looseTextures: true,
    loose: true,
    paletteOverride,
    defaultPalette,
    enableTransparency,
  });

  let standingCache = null;
  let cachedClipId = null;
  let cachedClipData = null;
  let missingTextureReported = false;

  async function ensureClip(clip) {
    if (cachedClipId === clip && cachedClipData) return cachedClipData;
    const loaded = await models.load({ ...appearance, breed, animation: clip });
    if (!missingTextureReported && loaded.missingTextures.length) {
      missingTextureReported = true;
      notices.push("Add " + loaded.missingTextures.map(name => name + ".bmp").join(", ") + " under Hex options to show the missing textures.");
    }
    const body = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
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
      age,
      fatness,
      retainUnscaledFrames: true,
      allowInactiveProjections: true,
    });
    const textureSources = new Map();
    for (const [index, tile] of loaded.textureSources) {
      textureSources.set(index, {
        width: tile.width,
        height: tile.height,
        indices: tile.indices,
        remaps: tile.remaps,
        transparentIndex: enableTransparency ? 253 : null,
      });
    }
    cachedClipId = clip;
    cachedClipData = { preparedClip: body, textureSources };
    return cachedClipData;
  }

  function standingLoops() {
    if (!standingCache) {
      standingCache = standingLoopClips(directory, clip => libraryMap.get("BDT:" + kind + clip) ?? null, species);
    }
    return standingCache;
  }

  const defaultPreset = CURATED_CLIPS[species][0];
  await ensureClip(defaultPreset.clip);

  return {
    species,
    breedName: appearance.breedName,
    headShot: appearance.headShot,
    presets: CURATED_CLIPS[species],
    clips,
    get notices() {
      return [...notices];
    },
    standingLoops,
    async render(options) {
      const clip = Number.isInteger(options.clip) ? options.clip : defaultPreset.clip;
      const { preparedClip, textureSources } = await ensureClip(clip);
      const rendered = renderPreparedClip({
        preparedClip,
        textureSources,
        species,
        headShot: appearance.headShot,
        furSeed: appearance.furSeed,
        texturedIrises,
        enableTransparency,
        options,
      });
      return { ...rendered, notices: [...notices] };
    },
    dispose() {
      cachedClipData = null;
      cachedClipId = null;
      standingCache = null;
      libraryMap.clear();
      pictures.clear();
    },
  };
}
