import { IMAGE_LIMITS } from "./presets.js";
import { parseHexColor } from "./render.js";

const SHADOW_RGB = [0x24, 0x33, 0x1f];
const SHADOW_ALPHA = 0x30;
const FRAME_PADDING = 4;

function gcd(a, b) {
  let x = Math.abs(a), y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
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

export function computeAutoSceneBounds(layers, { shadow = false, padding = FRAME_PADDING } = {}) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const layer of layers) {
    const s = layer.scale ?? 1;
    const bw = layer.bounds.right - layer.bounds.left;
    const bh = layer.bounds.bottom - layer.bounds.top;
    const boxLeft = Math.round(layer.x - (bw * s) / 2);
    const boxTop = Math.round(layer.y - bh * s);
    for (const shot of layer.shots) {
      const shotLeft = boxLeft + Math.round((shot.origin.x - layer.bounds.left) * s);
      const shotTop = boxTop + Math.round((shot.origin.y - layer.bounds.top) * s);
      const shotW = Math.max(1, Math.round(shot.width * s));
      const shotH = Math.max(1, Math.round(shot.height * s));
      if (shotLeft < left) left = shotLeft;
      if (shotTop < top) top = shotTop;
      if (shotLeft + shotW > right) right = shotLeft + shotW;
      if (shotTop + shotH > bottom) bottom = shotTop + shotH;
      if (shadow && shot.shadow) {
        const cx = boxLeft + (shot.shadow.cx - layer.bounds.left) * s;
        const cy = boxTop + (shot.shadow.cy - layer.bounds.top) * s;
        const rx = shot.shadow.rx * s;
        const ry = shot.shadow.ry * s;
        if (Math.floor(cx - rx) < left) left = Math.floor(cx - rx);
        if (Math.ceil(cx + rx) + 1 > right) right = Math.ceil(cx + rx) + 1;
        if (Math.floor(cy - ry) < top) top = Math.floor(cy - ry);
        if (Math.ceil(cy + ry) + 1 > bottom) bottom = Math.ceil(cy + ry) + 1;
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

  const placed = layers.map(layer => {
    const shotCount = layer.shots.length;
    const offset = (((Math.trunc(layer.frameOffset) || 0) % shotCount) + shotCount) % shotCount;
    const shotIndex = layer.paused ? offset : (offset + frameIndex) % shotCount;
    const shot = layer.shots[shotIndex];
    const s = (layer.scale ?? 1) * outputScale;
    const bw = layer.bounds.right - layer.bounds.left;
    const bh = layer.bounds.bottom - layer.bounds.top;
    const boxLeft = Math.round((layer.x - originX) * outputScale - (bw * s) / 2);
    const boxTop = Math.round((layer.y - originY) * outputScale - bh * s);
    const shotLeft = boxLeft + Math.round((shot.origin.x - layer.bounds.left) * s);
    const shotTop = boxTop + Math.round((shot.origin.y - layer.bounds.top) * s);
    const shotW = Math.max(1, Math.round(shot.width * s));
    const shotH = Math.max(1, Math.round(shot.height * s));
    return {
      id: layer.id,
      shot,
      s,
      bounds: layer.bounds,
      left: boxLeft,
      top: boxTop,
      width: Math.max(1, Math.round(bw * s)),
      height: Math.max(1, Math.round(bh * s)),
      shotLeft,
      shotTop,
      shotW,
      shotH,
    };
  });

  if (shadow) {
    for (const item of placed) {
      if (!item.shot.shadow) continue;
      const cx = item.left + (item.shot.shadow.cx - item.bounds.left) * item.s;
      const cy = item.top + (item.shot.shadow.cy - item.bounds.top) * item.s;
      const rx = Math.max(1, item.shot.shadow.rx * item.s);
      const ry = Math.max(1, item.shot.shadow.ry * item.s);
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
    const { shot, shotLeft, shotTop, shotW, shotH } = item;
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
        const sx = unitScale ? dx : Math.floor((dx * shot.width) / shotW);
        const s = srcRow + sx * 4;
        if (shot.rgba[s + 3] === 0) continue;
        const d = dstRow + dx * 4;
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
    if (px < item.shotLeft || px >= item.shotLeft + item.shotW ||
        py < item.shotTop || py >= item.shotTop + item.shotH) continue;
    const sx = Math.min(item.shot.width - 1, Math.floor(((px - item.shotLeft) * item.shot.width) / item.shotW));
    const sy = Math.min(item.shot.height - 1, Math.floor(((py - item.shotTop) * item.shot.height) / item.shotH));
    if (item.shot.rgba[(sy * item.shot.width + sx) * 4 + 3] > 0) return item.id;
  }
  for (let i = hitBoxes.length - 1; i >= 0; i--) {
    const item = hitBoxes[i];
    if (px >= item.left && px <= item.left + item.width &&
        py >= item.top && py <= item.top + item.height) {
      return item.id;
    }
  }
  return null;
}

