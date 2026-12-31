import { IMAGE_LIMITS } from "./presets.js";
import { parseHexColor } from "./render.js";

const SHADOW_RGB = [0x24, 0x33, 0x1f];
const SHADOW_ALPHA = 0x30;
const FRAME_PADDING = 4;

const HANDLE_SPECS = Object.freeze([
  Object.freeze({ id: "nw", kind: "corner", sx: -1, sy: -1, baseAngle: -135 }),
  Object.freeze({ id: "n", kind: "edge", sx: 0, sy: -1, baseAngle: -90 }),
  Object.freeze({ id: "ne", kind: "corner", sx: 1, sy: -1, baseAngle: -45 }),
  Object.freeze({ id: "e", kind: "edge", sx: 1, sy: 0, baseAngle: 0 }),
  Object.freeze({ id: "se", kind: "corner", sx: 1, sy: 1, baseAngle: 45 }),
  Object.freeze({ id: "s", kind: "edge", sx: 0, sy: 1, baseAngle: 90 }),
  Object.freeze({ id: "sw", kind: "corner", sx: -1, sy: 1, baseAngle: 135 }),
  Object.freeze({ id: "w", kind: "edge", sx: -1, sy: 0, baseAngle: 180 }),
]);

const RESIZE_CURSORS = Object.freeze(["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"]);

function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function normalizeRotation(degrees) {
  const n = Number(degrees) || 0;
  if (!Number.isFinite(n)) return 0;
  let wrapped = (((n + 180) % 360) + 360) % 360 - 180;
  if (wrapped === -180 && n > 0) wrapped = 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

export function clampPetScale(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(IMAGE_LIMITS.minPetScale, Math.min(IMAGE_LIMITS.maxPetScale, n));
}

function layerScales(layer) {
  const base = Number.isFinite(layer.scale) && layer.scale > 0 ? layer.scale : 1;
  const sx = Number.isFinite(layer.scaleX) && layer.scaleX > 0 ? layer.scaleX : base;
  const sy = Number.isFinite(layer.scaleY) && layer.scaleY > 0 ? layer.scaleY : base;
  return { sx, sy };
}

function resizeCursorForAngle(degrees) {
  const norm = (((degrees % 180) + 180) % 180);
  const sector = Math.round(norm / 45) % 4;
  return RESIZE_CURSORS[sector];
}

export function computeSceneFrameCount(counts, maxFrames = IMAGE_LIMITS.maxFrames) {
  const valid = counts.filter(n => Number.isInteger(n) && n > 0);
  if (!valid.length) return 0;
  const cap = Math.max(1, Math.trunc(maxFrames));
  let lcm = valid[0];
  for (let i = 1; i < valid.length; i++) {
    lcm = (lcm / gcd(lcm, valid[i])) * valid[i];
    if (lcm > cap) return Math.min(cap, Math.max(...valid));
  }
  return Math.min(cap, lcm);
}

export function resolveLayerShotState(layer, frameIndex = 0) {
  const shotCount = layer?.shots?.length ?? 0;
  if (shotCount <= 0) return { visible: false, shotIndex: -1 };
  const offset = (((Math.trunc(layer.frameOffset) || 0) % shotCount) + shotCount) % shotCount;
  if (layer.paused) return { visible: true, shotIndex: offset };

  const startDelay = Math.max(0, Math.min(IMAGE_LIMITS.maxChainStartDelay, Math.trunc(Number(layer.startDelay) || 0)));
  const endMode = layer.endMode || "loop";
  const f = Math.max(0, Math.trunc(Number(frameIndex) || 0));

  if (endMode === "hide") {
    if (f < startDelay || f >= startDelay + shotCount) {
      return { visible: false, shotIndex: -1 };
    }
    return { visible: true, shotIndex: f - startDelay };
  }
  if (endMode === "hold") {
    if (f < startDelay) return { visible: true, shotIndex: 0 };
    return { visible: true, shotIndex: Math.min(shotCount - 1, f - startDelay) };
  }
  if (endMode === "pingpong") {
    if (f < startDelay || shotCount <= 1) return { visible: true, shotIndex: 0 };
    const period = shotCount * 2 - 2;
    const pos = (((f - startDelay + offset) % period) + period) % period;
    return { visible: true, shotIndex: pos < shotCount ? pos : period - pos };
  }
  if (startDelay > 0 && f < startDelay) {
    return { visible: true, shotIndex: 0 };
  }
  const rel = f - startDelay + offset;
  return { visible: true, shotIndex: ((rel % shotCount) + shotCount) % shotCount };
}

export function computeTimelineSceneFrameCount(layers, maxFrames = IMAGE_LIMITS.maxChainFrames) {
  const active = (layers ?? []).filter(layer => !layer.paused && (layer.shots?.length ?? 0) > 0);
  if (!active.length) return 1;
  const cap = Math.max(1, Math.trunc(Number(maxFrames) || IMAGE_LIMITS.maxChainFrames));
  const cycleCounts = [];
  let minSpan = 1;
  for (const layer of active) {
    const count = layer.shots.length;
    const delay = Math.max(0, Math.min(IMAGE_LIMITS.maxChainStartDelay, Math.trunc(Number(layer.startDelay) || 0)));
    const mode = layer.endMode || "loop";
    if (mode === "hold" || mode === "hide") {
      minSpan = Math.max(minSpan, delay + count);
    } else if (mode === "pingpong") {
      const cycle = count > 1 ? count * 2 - 2 : 1;
      cycleCounts.push(cycle);
      minSpan = Math.max(minSpan, delay + cycle);
    } else {
      cycleCounts.push(count);
      minSpan = Math.max(minSpan, delay + count);
    }
  }
  if (!cycleCounts.length) return Math.min(cap, minSpan);
  const cycleLcm = computeSceneFrameCount(cycleCounts, cap);
  if (cycleLcm >= minSpan) return Math.min(cap, cycleLcm);
  if (cycleLcm > 0) {
    const multiple = Math.ceil(minSpan / cycleLcm) * cycleLcm;
    if (multiple <= cap) return multiple;
  }
  return Math.min(cap, Math.max(minSpan, cycleLcm));
}

export function fitBackgroundSize(width, height, maxSide = IMAGE_LIMITS.maxBackgroundSide) {
  const w = Math.round(Number(width) || 0);
  const h = Math.round(Number(height) || 0);
  if (w < 1 || h < 1) throw RangeError("Background image dimensions must be positive.");
  if (w <= maxSide && h <= maxSide) return { width: w, height: h, scaled: false };
  const ratio = maxSide / Math.max(w, h);
  return {
    width: Math.max(1, Math.round(w * ratio)),
    height: Math.max(1, Math.round(h * ratio)),
    scaled: true,
  };
}

export function suggestPetScale(petHeight, canvasWidth, canvasHeight) {
  const target = Math.min(canvasWidth, canvasHeight) * 0.45;
  const raw = target / Math.max(1, petHeight);
  const snapped = Math.round(raw * 4) / 4;
  return Math.max(IMAGE_LIMITS.minPetScale, Math.min(2, snapped));
}

function rotatedQuadBounds(cx, cy, localLeft, localTop, w, h, cos, sin) {
  const x0 = localLeft, x1 = localLeft + w;
  const y0 = localTop, y1 = localTop + h;
  const xs = [
    cx + x0 * cos - y0 * sin,
    cx + x1 * cos - y0 * sin,
    cx + x1 * cos - y1 * sin,
    cx + x0 * cos - y1 * sin,
  ];
  const ys = [
    cy + x0 * sin + y0 * cos,
    cy + x1 * sin + y0 * cos,
    cy + x1 * sin + y1 * cos,
    cy + x0 * sin + y1 * cos,
  ];
  return {
    left: Math.floor(Math.min(...xs)),
    top: Math.floor(Math.min(...ys)),
    right: Math.ceil(Math.max(...xs)),
    bottom: Math.ceil(Math.max(...ys)),
  };
}

function rotatedShadowGeometry(cx, cy, boxW, boxH, shadowRelX, shot, sx, sy, cos, sin) {
  const localShadowX = -boxW / 2 + shadowRelX * sx;
  const rotatedHalfH = (Math.abs(boxW * sin) + Math.abs(boxH * cos)) / 2;
  return {
    cx: cx + localShadowX * cos,
    cy: cy + rotatedHalfH,
    rx: Math.max(1, shot.shadow.rx * (sx * Math.abs(cos) + sy * Math.abs(sin))),
    ry: Math.max(1, shot.shadow.ry * Math.min(sx, sy)),
  };
}

export function computeAutoSceneBounds(layers, { shadow = false, padding = FRAME_PADDING } = {}) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const expandForShotPlacement = (layerBounds, shot, pl) => {
    const { sx, sy } = layerScales(pl);
    const flipX = Boolean(pl.flipX);
    const rotation = normalizeRotation(pl.rotation ?? 0);
    const bw = layerBounds.right - layerBounds.left;
    const bh = layerBounds.bottom - layerBounds.top;
    if (rotation === 0) {
      const boxLeft = Math.round(pl.x - (bw * sx) / 2);
      const boxTop = Math.round(pl.y - bh * sy);
      const shotRelX = flipX
        ? (layerBounds.right - (shot.origin.x + shot.width))
        : (shot.origin.x - layerBounds.left);
      const shotLeft = boxLeft + Math.round(shotRelX * sx);
      const shotTop = boxTop + Math.round((shot.origin.y - layerBounds.top) * sy);
      const shotW = Math.max(1, Math.round(shot.width * sx));
      const shotH = Math.max(1, Math.round(shot.height * sy));
      if (shotLeft < left) left = shotLeft;
      if (shotTop < top) top = shotTop;
      if (shotLeft + shotW > right) right = shotLeft + shotW;
      if (shotTop + shotH > bottom) bottom = shotTop + shotH;
      if (shadow && shot.shadow) {
        const shadowRelX = flipX
          ? (layerBounds.right - shot.shadow.cx)
          : (shot.shadow.cx - layerBounds.left);
        const scx = boxLeft + shadowRelX * sx;
        const scy = boxTop + (shot.shadow.cy - layerBounds.top) * sy;
        const rx = shot.shadow.rx * sx;
        const ry = shot.shadow.ry * sy;
        if (Math.floor(scx - rx) < left) left = Math.floor(scx - rx);
        if (Math.ceil(scx + rx) + 1 > right) right = Math.ceil(scx + rx) + 1;
        if (Math.floor(scy - ry) < top) top = Math.floor(scy - ry);
        if (Math.ceil(scy + ry) + 1 > bottom) bottom = Math.ceil(scy + ry) + 1;
      }
      return;
    }

    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const boxW = Math.max(1, bw * sx);
    const boxH = Math.max(1, bh * sy);
    const cx = pl.x;
    const cy = pl.y - boxH / 2;
    const shotRelX = flipX
      ? (layerBounds.right - (shot.origin.x + shot.width))
      : (shot.origin.x - layerBounds.left);
    const localLeft = -boxW / 2 + shotRelX * sx;
    const localTop = -boxH / 2 + (shot.origin.y - layerBounds.top) * sy;
    const shotW = Math.max(1, shot.width * sx);
    const shotH = Math.max(1, shot.height * sy);
    const q = rotatedQuadBounds(cx, cy, localLeft, localTop, shotW, shotH, cos, sin);
    if (q.left < left) left = q.left;
    if (q.top < top) top = q.top;
    if (q.right > right) right = q.right;
    if (q.bottom > bottom) bottom = q.bottom;
    if (shadow && shot.shadow) {
      const shadowRelX = flipX
        ? (layerBounds.right - shot.shadow.cx)
        : (shot.shadow.cx - layerBounds.left);
      const sg = rotatedShadowGeometry(cx, cy, boxW, boxH, shadowRelX, shot, sx, sy, cos, sin);
      if (Math.floor(sg.cx - sg.rx) < left) left = Math.floor(sg.cx - sg.rx);
      if (Math.ceil(sg.cx + sg.rx) + 1 > right) right = Math.ceil(sg.cx + sg.rx) + 1;
      if (Math.floor(sg.cy - sg.ry) < top) top = Math.floor(sg.cy - sg.ry);
      if (Math.ceil(sg.cy + sg.ry) + 1 > bottom) bottom = Math.ceil(sg.cy + sg.ry) + 1;
    }
  };

  for (const layer of layers) {
    const fps = Array.isArray(layer.framePlacements) ? layer.framePlacements : null;
    if (fps) {
      for (let i = 0; i < layer.shots.length; i++) {
        expandForShotPlacement(layer.bounds, layer.shots[i], fps[i] ?? layer);
      }
    } else {
      const seen = new Set();
      for (const shot of layer.shots) {
        if (seen.has(shot)) continue;
        seen.add(shot);
        expandForShotPlacement(layer.bounds, shot, layer);
      }
    }
  }
  if (!Number.isFinite(left)) return { left: 0, top: 0, right: 1, bottom: 1, width: 1, height: 1 };
  left -= padding;
  top -= padding;
  right += padding;
  bottom += padding;
  return {
    left,
    top,
    right,
    bottom,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

function blendShadowPixel(out, at, stipple, x, y, step) {
  if (stipple) {
    if (((Math.floor(x / step) + Math.floor(y / step)) & 1) !== 0) return;
    out[at] = SHADOW_RGB[0];
    out[at + 1] = SHADOW_RGB[1];
    out[at + 2] = SHADOW_RGB[2];
    out[at + 3] = 255;
    return;
  }
  const da = out[at + 3];
  const sa = SHADOW_ALPHA;
  if (da === 0) {
    out[at] = SHADOW_RGB[0];
    out[at + 1] = SHADOW_RGB[1];
    out[at + 2] = SHADOW_RGB[2];
    out[at + 3] = sa;
    return;
  }
  if (da === 255) {
    const inv = 255 - sa;
    out[at] = Math.round((SHADOW_RGB[0] * sa + out[at] * inv) / 255);
    out[at + 1] = Math.round((SHADOW_RGB[1] * sa + out[at + 1] * inv) / 255);
    out[at + 2] = Math.round((SHADOW_RGB[2] * sa + out[at + 2] * inv) / 255);
    return;
  }
  const outA = sa + (da * (255 - sa)) / 255;
  const inv = (da * (255 - sa)) / 255;
  out[at] = Math.round((SHADOW_RGB[0] * sa + out[at] * inv) / outA);
  out[at + 1] = Math.round((SHADOW_RGB[1] * sa + out[at + 1] * inv) / outA);
  out[at + 2] = Math.round((SHADOW_RGB[2] * sa + out[at + 2] * inv) / outA);
  out[at + 3] = Math.round(outA);
}

export function compositeSceneFrame({
  width,
  height,
  originX = 0,
  originY = 0,
  background = "transparent",
  color = "#d3e7ff",
  wallpaper = null,
  bgImage = null,
  bgForeground = null,
  layers = [],
  frameIndex = 0,
  shadow = false,
  shadowMode = "auto",
  outputScale = 1,
  out = null,
}) {
  const outW = Math.max(1, Math.round(width * outputScale));
  const outH = Math.max(1, Math.round(height * outputScale));
  const target = out && out.length === outW * outH * 4 ? out : new Uint8ClampedArray(outW * outH * 4);

  if ((background === "image" || background === "playscene") && bgImage) {
    if (bgImage.width === outW && bgImage.height === outH) {
      target.set(bgImage.rgba);
    } else {
      for (let y = 0; y < outH; y++) {
        const sy = Math.min(bgImage.height - 1, Math.floor((y * bgImage.height) / outH));
        for (let x = 0; x < outW; x++) {
          const sx = Math.min(bgImage.width - 1, Math.floor((x * bgImage.width) / outW));
          const s = (sy * bgImage.width + sx) * 4;
          const d = (y * outW + x) * 4;
          target[d] = bgImage.rgba[s];
          target[d + 1] = bgImage.rgba[s + 1];
          target[d + 2] = bgImage.rgba[s + 2];
          target[d + 3] = bgImage.rgba[s + 3];
        }
      }
    }
  } else if (background === "tile" && wallpaper?.rgba && wallpaper.width > 0 && wallpaper.height > 0) {
    const tw = wallpaper.width;
    const th = wallpaper.height;
    const src = wallpaper.rgba;
    if (outputScale === 1) {
      const tileRowBytes = tw * 4;
      for (let y = 0; y < outH; y++) {
        const srcRow = (y % th) * tileRowBytes;
        const dstRow = y * outW * 4;
        for (let x = 0; x < outW; x += tw) {
          const span = Math.min(tw, outW - x) * 4;
          target.set(src.subarray(srcRow, srcRow + span), dstRow + x * 4);
        }
      }
    } else {
      for (let y = 0; y < outH; y++) {
        const sy = Math.floor(y / outputScale) % th;
        const srcRow = sy * tw * 4;
        const dstRow = y * outW * 4;
        for (let x = 0; x < outW; x++) {
          const sx = Math.floor(x / outputScale) % tw;
          const s = srcRow + sx * 4;
          const d = dstRow + x * 4;
          target[d] = src[s];
          target[d + 1] = src[s + 1];
          target[d + 2] = src[s + 2];
          target[d + 3] = 255;
        }
      }
    }
  } else if (background === "solid") {
    const [r, g, b] = parseHexColor(color);
    for (let at = 0; at < target.length; at += 4) {
      target[at] = r;
      target[at + 1] = g;
      target[at + 2] = b;
      target[at + 3] = 255;
    }
  } else {
    target.fill(0);
  }

  const resolvedMode = shadowMode === "auto"
    ? (background === "transparent" ? "alpha" : "blend")
    : shadowMode;
  const stipple = resolvedMode === "stipple";
  const step = Math.max(1, outputScale);

  const placed = layers.flatMap(layer => {
    const state = resolveLayerShotState(layer, frameIndex);
    if (!state.visible) return [];
    const shotIndex = state.shotIndex;
    const shot = layer.shots[shotIndex];
    const pl = layer.framePlacements?.[shotIndex] ?? layer;
    const { sx: rawSx, sy: rawSy } = layerScales(pl);
    const flipX = Boolean(pl.flipX);
    const sx = rawSx * outputScale;
    const sy = rawSy * outputScale;
    const rotation = normalizeRotation(pl.rotation ?? 0);
    const bw = layer.bounds.right - layer.bounds.left;
    const bh = layer.bounds.bottom - layer.bounds.top;
    const shotRelX = flipX
      ? (layer.bounds.right - (shot.origin.x + shot.width))
      : (shot.origin.x - layer.bounds.left);
    const shadowRelX = shot.shadow
      ? (flipX ? (layer.bounds.right - shot.shadow.cx) : (shot.shadow.cx - layer.bounds.left))
      : 0;
    if (rotation === 0) {
      const boxW = Math.max(1, Math.round(bw * sx));
      const boxH = Math.max(1, Math.round(bh * sy));
      const boxLeft = Math.round((pl.x - originX) * outputScale - (bw * sx) / 2);
      const boxTop = Math.round((pl.y - originY) * outputScale - bh * sy);
      const shotLeft = boxLeft + Math.round(shotRelX * sx);
      const shotTop = boxTop + Math.round((shot.origin.y - layer.bounds.top) * sy);
      const shotW = Math.max(1, Math.round(shot.width * sx));
      const shotH = Math.max(1, Math.round(shot.height * sy));
      const cx = boxLeft + boxW / 2;
      const cy = boxTop + boxH / 2;
      return [{
        id: layer.id,
        shot,
        shotIndex,
        sx,
        sy,
        scaleX: rawSx,
        scaleY: rawSy,
        flipX,
        shadowRelX,
        rotation: 0,
        cos: 1,
        sin: 0,
        bounds: layer.bounds,
        cx,
        cy,
        boxW,
        boxH,
        left: boxLeft,
        top: boxTop,
        width: boxW,
        height: boxH,
        localShotLeft: shotLeft - cx,
        localShotTop: shotTop - cy,
        shotLeft,
        shotTop,
        shotW,
        shotH,
      }];
    }

    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const boxW = Math.max(1, bw * sx);
    const boxH = Math.max(1, bh * sy);
    const cx = (pl.x - originX) * outputScale;
    const cy = (pl.y - originY) * outputScale - boxH / 2;
    const localShotLeft = -boxW / 2 + shotRelX * sx;
    const localShotTop = -boxH / 2 + (shot.origin.y - layer.bounds.top) * sy;
    const shotW = Math.max(1, shot.width * sx);
    const shotH = Math.max(1, shot.height * sy);
    return [{
      id: layer.id,
      shot,
      shotIndex,
      sx,
      sy,
      scaleX: rawSx,
      scaleY: rawSy,
      flipX,
      shadowRelX,
      rotation,
      cos,
      sin,
      bounds: layer.bounds,
      cx,
      cy,
      boxW,
      boxH,
      left: Math.round(cx - boxW / 2),
      top: Math.round(cy - boxH / 2),
      width: Math.max(1, Math.round(boxW)),
      height: Math.max(1, Math.round(boxH)),
      localShotLeft,
      localShotTop,
      shotLeft: Math.round(cx + localShotLeft),
      shotTop: Math.round(cy + localShotTop),
      shotW,
      shotH,
    }];
  });

  if (shadow) {
    for (const item of placed) {
      if (!item.shot.shadow) continue;
      let cx, cy, rx, ry;
      if (item.rotation === 0) {
        cx = item.left + item.shadowRelX * item.sx;
        cy = item.top + (item.shot.shadow.cy - item.bounds.top) * item.sy;
        rx = Math.max(1, item.shot.shadow.rx * item.sx);
        ry = Math.max(1, item.shot.shadow.ry * item.sy);
      } else {
        ({ cx, cy, rx, ry } = rotatedShadowGeometry(
          item.cx, item.cy, item.boxW, item.boxH,
          item.shadowRelX, item.shot, item.sx, item.sy, item.cos, item.sin,
        ));
      }
      const yMin = Math.max(0, Math.floor(cy - ry));
      const yMax = Math.min(outH - 1, Math.ceil(cy + ry));
      const xMin = Math.max(0, Math.floor(cx - rx));
      const xMax = Math.min(outW - 1, Math.ceil(cx + rx));
      for (let y = yMin; y <= yMax; y++) {
        const dy = (y - cy) / ry;
        const dy2 = dy * dy;
        if (dy2 > 1) continue;
        const row = y * outW;
        for (let x = xMin; x <= xMax; x++) {
          const dx = (x - cx) / rx;
          if (dx * dx + dy2 > 1) continue;
          blendShadowPixel(target, (row + x) * 4, stipple, x, y, step);
        }
      }
    }
  }

  for (const item of placed) {
    const { shot, shotW, shotH } = item;
    if (item.rotation === 0) {
      const { shotLeft, shotTop } = item;
      const xStart = Math.max(0, -shotLeft);
      const xEnd = Math.min(shotW, outW - shotLeft);
      const yStart = Math.max(0, -shotTop);
      const yEnd = Math.min(shotH, outH - shotTop);
      if (xStart >= xEnd || yStart >= yEnd) continue;
      const unitScale = shotW === shot.width && shotH === shot.height;
      for (let dy = yStart; dy < yEnd; dy++) {
        const sy = unitScale ? dy : Math.floor((dy * shot.height) / shotH);
        const srcRow = sy * shot.width * 4;
        const dstRow = ((shotTop + dy) * outW + shotLeft) * 4;
        for (let dx = xStart; dx < xEnd; dx++) {
          const rawSx = unitScale ? dx : Math.floor((dx * shot.width) / shotW);
          const sx = item.flipX ? (shot.width - 1 - rawSx) : rawSx;
          const s = srcRow + sx * 4;
          if (shot.rgba[s + 3] === 0) continue;
          const d = dstRow + dx * 4;
          target[d] = shot.rgba[s];
          target[d + 1] = shot.rgba[s + 1];
          target[d + 2] = shot.rgba[s + 2];
          target[d + 3] = 255;
        }
      }
      continue;
    }

    const { cx, cy, cos, sin, localShotLeft, localShotTop } = item;
    const q = rotatedQuadBounds(cx, cy, localShotLeft, localShotTop, shotW, shotH, cos, sin);
    const xMin = Math.max(0, q.left);
    const xMax = Math.min(outW - 1, q.right - 1);
    const yMin = Math.max(0, q.top);
    const yMax = Math.min(outH - 1, q.bottom - 1);
    if (xMin > xMax || yMin > yMax) continue;
    const localShotRight = localShotLeft + shotW;
    const localShotBottom = localShotTop + shotH;
    const scaleToSrcX = shot.width / shotW;
    const scaleToSrcY = shot.height / shotH;
    for (let py = yMin; py <= yMax; py++) {
      const dy = py + 0.5 - cy;
      const dySin = dy * sin;
      const dyCos = dy * cos;
      const dstRow = py * outW * 4;
      for (let px = xMin; px <= xMax; px++) {
        const dx = px + 0.5 - cx;
        const lx = dx * cos + dySin;
        if (lx < localShotLeft || lx >= localShotRight) continue;
        const ly = -dx * sin + dyCos;
        if (ly < localShotTop || ly >= localShotBottom) continue;
        const rawSrcX = Math.min(shot.width - 1, Math.floor((lx - localShotLeft) * scaleToSrcX));
        const srcX = item.flipX ? (shot.width - 1 - rawSrcX) : rawSrcX;
        const srcY = Math.min(shot.height - 1, Math.floor((ly - localShotTop) * scaleToSrcY));
        const s = (srcY * shot.width + srcX) * 4;
        if (shot.rgba[s + 3] === 0) continue;
        const d = dstRow + px * 4;
        target[d] = shot.rgba[s];
        target[d + 1] = shot.rgba[s + 1];
        target[d + 2] = shot.rgba[s + 2];
        target[d + 3] = 255;
      }
    }
  }

  if ((background === "image" || background === "playscene") && bgForeground?.rgba) {
    const fg = bgForeground.rgba;
    const fgW = bgForeground.width;
    const fgH = bgForeground.height;
    const sameSize = fgW === outW && fgH === outH;
    for (let y = 0; y < outH; y++) {
      const sy = sameSize ? y : Math.min(fgH - 1, Math.floor((y * fgH) / outH));
      const srcRow = sy * fgW * 4;
      const dstRow = y * outW * 4;
      for (let x = 0; x < outW; x++) {
        const sx = sameSize ? x : Math.min(fgW - 1, Math.floor((x * fgW) / outW));
        const s = srcRow + sx * 4;
        const sa = fg[s + 3];
        if (sa === 0) continue;
        const d = dstRow + x * 4;
        if (sa === 255) {
          target[d] = fg[s];
          target[d + 1] = fg[s + 1];
          target[d + 2] = fg[s + 2];
          target[d + 3] = 255;
        } else if (sa === 85 && target[d + 3] === 255) {
          target[d] = Math.imul(fg[s] + target[d] * 2, 0x5556) >>> 16;
          target[d + 1] = Math.imul(fg[s + 1] + target[d + 1] * 2, 0x5556) >>> 16;
          target[d + 2] = Math.imul(fg[s + 2] + target[d + 2] * 2, 0x5556) >>> 16;
        } else if (sa === 170 && target[d + 3] === 255) {
          target[d] = Math.imul(target[d] + fg[s] * 2, 0x5556) >>> 16;
          target[d + 1] = Math.imul(target[d + 1] + fg[s + 1] * 2, 0x5556) >>> 16;
          target[d + 2] = Math.imul(target[d + 2] + fg[s + 2] * 2, 0x5556) >>> 16;
        } else {
          const da = target[d + 3];
          const inv = 255 - sa;
          const outA = sa + (da * inv) / 255;
          target[d] = Math.round((fg[s] * sa + target[d] * da * inv / 255) / outA);
          target[d + 1] = Math.round((fg[s + 1] * sa + target[d + 1] * da * inv / 255) / outA);
          target[d + 2] = Math.round((fg[s + 2] * sa + target[d + 2] * da * inv / 255) / outA);
          target[d + 3] = Math.round(outA);
        }
      }
    }
  }

  return { width: outW, height: outH, rgba: target, hitBoxes: placed };
}

export function hitTestPet(hitBoxes, px, py) {
  for (let i = hitBoxes.length - 1; i >= 0; i--) {
    const item = hitBoxes[i];
    if (!item.rotation) {
      if (px < item.shotLeft || px >= item.shotLeft + item.shotW ||
          py < item.shotTop || py >= item.shotTop + item.shotH) continue;
      const rawSx = Math.min(item.shot.width - 1, Math.floor(((px - item.shotLeft) * item.shot.width) / item.shotW));
      const sx = item.flipX ? (item.shot.width - 1 - rawSx) : rawSx;
      const sy = Math.min(item.shot.height - 1, Math.floor(((py - item.shotTop) * item.shot.height) / item.shotH));
      if (item.shot.rgba[(sy * item.shot.width + sx) * 4 + 3] > 0) return item.id;
      continue;
    }
    const dx = px - item.cx;
    const dy = py - item.cy;
    const lx = dx * item.cos + dy * item.sin;
    const ly = -dx * item.sin + dy * item.cos;
    if (lx < item.localShotLeft || lx >= item.localShotLeft + item.shotW ||
        ly < item.localShotTop || ly >= item.localShotTop + item.shotH) continue;
    const rawSx = Math.min(item.shot.width - 1, Math.floor(((lx - item.localShotLeft) * item.shot.width) / item.shotW));
    const sx = item.flipX ? (item.shot.width - 1 - rawSx) : rawSx;
    const sy = Math.min(item.shot.height - 1, Math.floor(((ly - item.localShotTop) * item.shot.height) / item.shotH));
    if (item.shot.rgba[(sy * item.shot.width + sx) * 4 + 3] > 0) return item.id;
  }
  for (let i = hitBoxes.length - 1; i >= 0; i--) {
    const item = hitBoxes[i];
    if (!item.rotation) {
      if (px >= item.left && px <= item.left + item.width &&
          py >= item.top && py <= item.top + item.height) {
        return item.id;
      }
      continue;
    }
    const hw = (item.boxW ?? item.width) / 2;
    const hh = (item.boxH ?? item.height) / 2;
    const dx = px - item.cx;
    const dy = py - item.cy;
    const lx = dx * item.cos + dy * item.sin;
    const ly = -dx * item.sin + dy * item.cos;
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return item.id;
  }
  return null;
}

export function selectionBoxHandles(box, {
  stemLength = 18,
  canvasWidth = Infinity,
  canvasHeight = Infinity,
  margin = 6,
} = {}) {
  const rotation = normalizeRotation(box.rotation ?? 0);
  const rad = (rotation * Math.PI) / 180;
  const cos = box.cos ?? Math.cos(rad);
  const sin = box.sin ?? Math.sin(rad);
  const w = Math.max(1, box.boxW ?? box.width);
  const h = Math.max(1, box.boxH ?? box.height);
  const cx = box.cx ?? (box.left + w / 2);
  const cy = box.cy ?? (box.top + h / 2);
  const hw = w / 2;
  const hh = h / 2;
  const toCanvas = (lx, ly) => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  });

  const corners = [
    toCanvas(-hw, -hh),
    toCanvas(hw, -hh),
    toCanvas(hw, hh),
    toCanvas(-hw, hh),
  ];

  const handles = HANDLE_SPECS.map(spec => {
    const pt = toCanvas(spec.sx * hw, spec.sy * hh);
    return {
      id: spec.id,
      kind: spec.kind,
      sx: spec.sx,
      sy: spec.sy,
      x: pt.x,
      y: pt.y,
      cursor: resizeCursorForAngle(spec.baseAngle + rotation),
    };
  });

  const topMid = toCanvas(0, -hh);
  let rotPt = toCanvas(0, -hh - stemLength);
  const fitsCanvas = pt =>
    pt.x >= margin && pt.x <= canvasWidth - margin &&
    pt.y >= margin && pt.y <= canvasHeight - margin;
  if (!fitsCanvas(rotPt)) {
    const inward = toCanvas(0, -hh + Math.min(stemLength, Math.max(8, hh * 0.65)));
    if (fitsCanvas(inward)) {
      rotPt = inward;
    } else if (Number.isFinite(canvasWidth) && Number.isFinite(canvasHeight)) {
      rotPt = {
        x: Math.max(margin, Math.min(canvasWidth - margin, rotPt.x)),
        y: Math.max(margin, Math.min(canvasHeight - margin, rotPt.y)),
      };
    }
  }

  handles.push({
    id: "rotate",
    kind: "rotate",
    sx: 0,
    sy: -1,
    x: rotPt.x,
    y: rotPt.y,
    stemX: topMid.x,
    stemY: topMid.y,
    cursor: "crosshair",
  });

  return { cx, cy, width: w, height: h, rotation, cos, sin, corners, handles };
}

export function hitTestSelectionHandle(box, px, py, {
  hitRadius = 8,
  stemLength = 18,
  canvasWidth = Infinity,
  canvasHeight = Infinity,
  margin = 6,
  allowMove = true,
} = {}) {
  if (!box) return null;
  const geom = selectionBoxHandles(box, { stemLength, canvasWidth, canvasHeight, margin });
  const r2 = hitRadius * hitRadius;

  const rot = geom.handles.find(h => h.id === "rotate");
  if (rot) {
    const dx = px - rot.x;
    const dy = py - rot.y;
    if (dx * dx + dy * dy <= r2 * 1.2) return rot;
  }

  if (allowMove) {
    const minSide = Math.min(geom.width, geom.height);
    if (minSide < hitRadius * 3) {
      const cdx = px - geom.cx;
      const cdy = py - geom.cy;
      const innerR = Math.max(3, minSide * 0.25);
      if (cdx * cdx + cdy * cdy < innerR * innerR) return null;
    }
  }

  let best = null;
  let bestDist2 = r2;
  for (const priority of ["corner", "edge"]) {
    for (const h of geom.handles) {
      if (h.kind !== priority) continue;
      const dx = px - h.x;
      const dy = py - h.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= bestDist2) {
        bestDist2 = d2;
        best = h;
      }
    }
    if (best) return best;
  }
  return null;
}

export function computeResizedPlacement(start, handleId, pointerSceneX, pointerSceneY, {
  freeAspect = false,
  fromCenter = false,
} = {}) {
  const spec = HANDLE_SPECS.find(h => h.id === handleId);
  if (!spec) {
    return {
      x: start.x,
      y: start.y,
      scaleX: start.scaleX,
      scaleY: start.scaleY,
      scale: Math.round(((start.scaleX + start.scaleY) / 2) * 100) / 100,
    };
  }

  const bw = Math.max(1, start.boundsWidth);
  const bh = Math.max(1, start.boundsHeight);
  const startScaleX = clampPetScale(start.scaleX);
  const startScaleY = clampPetScale(start.scaleY);
  const w0 = bw * startScaleX;
  const h0 = bh * startScaleY;
  const hw0 = w0 / 2;
  const hh0 = h0 / 2;
  const cx0 = start.x;
  const cy0 = start.y - hh0;
  const rad = (normalizeRotation(start.rotation ?? 0) * Math.PI) / 180;
  const ux = Math.cos(rad), uy = Math.sin(rad);
  const vx = -Math.sin(rad), vy = Math.cos(rad);

  const anchorX = fromCenter ? cx0 : cx0 - spec.sx * hw0 * ux - spec.sy * hh0 * vx;
  const anchorY = fromCenter ? cy0 : cy0 - spec.sx * hw0 * uy - spec.sy * hh0 * vy;
  const dx = pointerSceneX - anchorX;
  const dy = pointerSceneY - anchorY;
  const spanFactor = fromCenter ? 2 : 1;
  const spanX = spec.sx !== 0 ? spec.sx * (dx * ux + dy * uy) * spanFactor : w0;
  const spanY = spec.sy !== 0 ? spec.sy * (dx * vx + dy * vy) * spanFactor : h0;

  let newScaleX = startScaleX;
  let newScaleY = startScaleY;
  if (spec.kind === "edge") {
    if (spec.sx !== 0) newScaleX = clampPetScale(spanX / bw);
    if (spec.sy !== 0) newScaleY = clampPetScale(spanY / bh);
  } else if (freeAspect) {
    newScaleX = clampPetScale(spanX / bw);
    newScaleY = clampPetScale(spanY / bh);
  } else {
    const denom = w0 * w0 + h0 * h0;
    const rawK = denom > 0 ? (spanX * w0 + spanY * h0) / denom : 1;
    const minK = Math.max(IMAGE_LIMITS.minPetScale / startScaleX, IMAGE_LIMITS.minPetScale / startScaleY);
    const maxK = Math.min(IMAGE_LIMITS.maxPetScale / startScaleX, IMAGE_LIMITS.maxPetScale / startScaleY);
    const k = Math.max(minK, Math.min(maxK, rawK));
    newScaleX = clampPetScale(startScaleX * k);
    newScaleY = clampPetScale(startScaleY * k);
  }

  newScaleX = Math.round(newScaleX * 1000) / 1000;
  newScaleY = Math.round(newScaleY * 1000) / 1000;
  const hwNew = (bw * newScaleX) / 2;
  const hhNew = (bh * newScaleY) / 2;
  const cxNew = fromCenter ? cx0 : anchorX + spec.sx * hwNew * ux + spec.sy * hhNew * vx;
  const cyNew = fromCenter ? cy0 : anchorY + spec.sx * hwNew * uy + spec.sy * hhNew * vy;

  return {
    x: Math.round(cxNew * 100) / 100,
    y: Math.round((cyNew + hhNew) * 100) / 100,
    scaleX: newScaleX,
    scaleY: newScaleY,
    scale: Math.round(((newScaleX + newScaleY) / 2) * 100) / 100,
  };
}

export function computeRotatedAngle(start, pointerSceneX, pointerSceneY, { snap = false } = {}) {
  const dx = pointerSceneX - start.centerX;
  const dy = pointerSceneY - start.centerY;
  if (dx * dx + dy * dy < 4) return normalizeRotation(start.currentRotation ?? start.startRotation);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  let next = normalizeRotation(start.startRotation + (angle - start.startPointerAngle));
  if (snap) next = normalizeRotation(Math.round(next / 15) * 15);
  return Math.round(next);
}

export const PAIR_SPACING_LIMIT = 200;

export function clampPairSpacing(value) {
  const n = Math.round(Number(value) || 0);
  return Math.max(-PAIR_SPACING_LIMIT, Math.min(PAIR_SPACING_LIMIT, n));
}

export function computePairedAlignment({
  leaderX,
  leaderY,
  leaderWidth,
  followerWidth,
  leaderScaleX = 1,
  followerScaleX = 1,
  leaderScaleY = leaderScaleX,
  followerScaleY = followerScaleX,
  leaderBounds = null,
  followerBounds = null,
  sharedOrigin = false,
  overlapFactor = 0,
  spacingOffset = 0,
  backdropWidth = null,
  margin = 24,
}) {
  const sxA = Number.isFinite(leaderScaleX) && leaderScaleX > 0 ? leaderScaleX : 1;
  const sxB = Number.isFinite(followerScaleX) && followerScaleX > 0 ? followerScaleX : 1;
  const syA = Number.isFinite(leaderScaleY) && leaderScaleY > 0 ? leaderScaleY : sxA;
  const syB = Number.isFinite(followerScaleY) && followerScaleY > 0 ? followerScaleY : sxB;
  const wA = Math.max(1, Number(leaderWidth) || 0);
  const wB = Math.max(1, Number(followerWidth) || 0);
  const hasOriginBounds = Boolean(
    sharedOrigin &&
    leaderBounds &&
    followerBounds &&
    Number.isFinite(leaderBounds.left) &&
    Number.isFinite(leaderBounds.right) &&
    Number.isFinite(leaderBounds.bottom) &&
    Number.isFinite(followerBounds.left) &&
    Number.isFinite(followerBounds.right) &&
    Number.isFinite(followerBounds.bottom),
  );
  // Attached combat/wrestling states lock the responder's belly (UBall 16) to the initiator's
  // attachment ball (UBall 20) in native 3D actor coordinates, so both pets' (0, 0) actor
  // origins must map to the exact same canvas pixel regardless of asymmetric union crop bounds.
  const baseDx = hasOriginBounds
    ? Math.round(((followerBounds.left + followerBounds.right) / 2) * sxB - ((leaderBounds.left + leaderBounds.right) / 2) * sxA)
    : Math.round(((wA * sxA + wB * sxB) / 2) * (Number(overlapFactor) || 0));
  const baseDy = hasOriginBounds
    ? Math.round(followerBounds.bottom * syB - leaderBounds.bottom * syA)
    : 0;
  const spacing = clampPairSpacing(spacingOffset);
  const dx = baseDx + spacing;

  let lx = Math.round(Number(leaderX) || 0);
  const ly = Math.round(Number(leaderY) || 0);
  if (Number.isFinite(backdropWidth) && backdropWidth > 0) {
    const pad = Math.max(0, Math.min(margin, Math.floor(backdropWidth / 4)));
    const minLeaderX = Math.max(pad, pad - dx);
    const maxLeaderX = Math.min(backdropWidth - pad, backdropWidth - pad - dx);
    if (minLeaderX <= maxLeaderX) {
      lx = Math.max(minLeaderX, Math.min(maxLeaderX, lx));
    } else {
      lx = Math.round((backdropWidth - dx) / 2);
    }
  }
  return {
    leaderX: lx,
    leaderY: ly,
    followerX: Math.round(lx + dx),
    followerY: Math.round(ly + baseDy),
    baseDx,
    baseDy,
    spacingOffset: spacing,
    dx,
  };
}

export function clampPairMoveDelta({
  startLeaderX,
  startLeaderY,
  startFollowerX,
  startFollowerY,
  dx,
  dy,
  backdropWidth = null,
  backdropHeight = null,
  maxBottomOverflow = 0,
}) {
  let clampedDx = Math.round(Number(dx) || 0);
  let clampedDy = Math.round(Number(dy) || 0);
  if (Number.isFinite(backdropWidth) && backdropWidth > 0) {
    const minX = Math.min(startLeaderX, startFollowerX);
    const maxX = Math.max(startLeaderX, startFollowerX);
    const lo = Math.min(0, -minX);
    const hi = Math.max(0, backdropWidth - maxX);
    if (minX + clampedDx < 0) clampedDx = Math.max(lo, -minX);
    if (maxX + clampedDx > backdropWidth) clampedDx = Math.min(hi, backdropWidth - maxX);
    if (minX >= 0 && maxX <= backdropWidth) {
      clampedDx = Math.max(-minX, Math.min(backdropWidth - maxX, clampedDx));
    }
  }
  if (Number.isFinite(backdropHeight) && backdropHeight > 0) {
    const maxYLimit = backdropHeight + Math.max(0, Math.round(Number(maxBottomOverflow) || 0));
    const minY = Math.min(startLeaderY, startFollowerY);
    const maxY = Math.max(startLeaderY, startFollowerY);
    if (minY >= 0 && maxY <= maxYLimit) {
      clampedDy = Math.max(-minY, Math.min(maxYLimit - maxY, clampedDy));
    }
  }
  return { dx: Math.round(clampedDx), dy: Math.round(clampedDy) };
}
