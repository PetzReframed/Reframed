import { NativeFuzzLookup, fuzzLevel, nativeBallSize, nativeInsetSpan, nativeTexturePixel, rgbColor } from "./ball-surface.js";
import { preparePaintballFrames } from "./paintball-geometry.js";
import { texturePlacement, validateTextureSource } from "./texture-placement.js";

function validateMaterial(mark) {
  rgbColor(mark.color);
  if (mark.outlineColor !== null) rgbColor(mark.outlineColor);
  fuzzLevel(mark.fuzz);
  if (!Number.isInteger(mark.outline) || (mark.outline !== -1 && (mark.outline < 2 || mark.outline > 0x40000000))) {
    throw new Error("Clipped paintballs currently support outline -1 or integer thickness modes 2..1073741824.");
  }
}

function markings(model) {
  const rows = model.paintballs === undefined ? [] : model.paintballs;
  if (!Array.isArray(rows) || rows.length > 512) throw new Error("Paintball rendering requires at most 512 explicit markings.");
  for (const mark of rows) {
    if (!mark || !Number.isInteger(mark.ball) || mark.ball < 0 || mark.ball >= model.balls.length ||
        !Number.isInteger(mark.texture) || mark.texture < -1 ||
        !Number.isInteger(mark.colorIndex) || mark.colorIndex < 0 || mark.colorIndex > 255) {
      throw new Error("Paintball rendering has invalid parent, texture or color metadata.");
    }
    validateMaterial(mark);
    if (model.balls[mark.ball].outline === -3) throw new Error("Paintballs on layered-highlight parents are not yet supported.");
  }
  return rows;
}

function activeParent(model, mark) {
  const ball = model.balls[mark.ball];
  return ball.visible && !ball.whiskerTip && model.frameRadii.some(frame =>
    nativeBallSize(frame[mark.ball], ball.fuzz, ball.outline).size >= 4);
}

const samplesCoat = mark => mark.texture >= 0 && mark.colorIndex >= 10 && mark.colorIndex < 150;

export function paintballTextureRequests(model) {
  if (!model.frameRadii) throw new Error("Paintball coats require native frame sizing.");
  const requests = new Map();
  for (const mark of markings(model)) {
    if (activeParent(model, mark) && samplesCoat(mark)) {
      requests.set(`${mark.texture}:${mark.colorIndex}`, { index: mark.texture, color: mark.colorIndex });
    }
  }
  return requests;
}

export function paintballClipGeometry(parent, geometry, fuzz) {
  const { extent: parentExtent, size: parentSize, fuzz: parentFuzz } = nativeBallSize(parent.radius, parent.fuzz, parent.outline);
  if (parent.outline === -3) throw new Error("Paintballs on layered-highlight parents are not yet supported.");
  fuzz = fuzzLevel(fuzz);
  if (geometry === null || parentSize < 4) return null;
  const bounds = geometry?.bounds;
  if (!Number.isInteger(geometry?.extent) || geometry.extent < 2 || geometry.extent > 128 ||
      !bounds || !["left", "top", "right", "bottom"].every(key =>
        Number.isInteger(bounds[key]) && bounds[key] >= -32768 && bounds[key] <= 32767) ||
      bounds.right - bounds.left !== geometry.extent || bounds.bottom - bounds.top !== geometry.extent) {
    throw new Error("Paintball clipping requires bounded, square native candidate bounds.");
  }
  const extent = Math.min(geometry.extent, 128 - fuzz), size = extent - 1;
  let { left, top } = bounds;
  if (extent !== geometry.extent) {
    left = Math.trunc((bounds.left + bounds.right) / 2) - Math.trunc(extent / 2);
    top = Math.trunc((bounds.top + bounds.bottom) / 2) - Math.trunc(extent / 2);
  }
  const parentLeft = -Math.trunc(parentExtent / 2), parentTop = parentLeft;
  const inset = Math.max(0, (parent.outline ?? -1) - 1);
  const firstY = Math.max(top, parentTop + inset), endY = Math.min(top + size, parentTop + parentSize - inset);
  if (firstY >= endY || left >= parentLeft + parentExtent - inset || left + extent <= parentLeft + inset) return null;
  return { extent, size, fuzz, left, top, firstY, endY, inset, parentExtent, parentSize, parentFuzz, parentLeft, parentTop };
}

export function rasterNativePaintball({ parent, geometry, mark, lookup, source = null, horizontal = 0, vertical = 0 }) {
  validateMaterial(mark);
  if (!(lookup instanceof NativeFuzzLookup)) throw new Error("Paintballs require the parent's initialized native fuzz lookup.");
  if (source !== null) validateTextureSource(source);
  const clip = paintballClipGeometry(parent, geometry, mark.fuzz);
  if (!clip) return null;
  const { size, fuzz, left, top, parentSize, parentExtent, parentLeft, parentTop, inset } = clip;
  const padding = Math.ceil(clip.parentFuzz / 2), width = parentExtent + padding * 2;
  const data = new Uint8ClampedArray(width * parentExtent * 4);
  const placement = source === null ? null : texturePlacement(source.width, source.height, size + fuzz, horizontal, vertical);
  const fill = rgbColor(mark.color), edge = mark.outlineColor === null ? fill : rgbColor(mark.outlineColor);
  const rows = lookup.rows(size, fuzz), parentRows = lookup.rows(parentSize, clip.parentFuzz);
  const thickness = mark.outline === -1 ? 0 : mark.outline - 1;
  const inner = !placement && thickness && size > 2 * thickness ? lookup.rows(size - 2 * thickness, fuzz) : null;
  let paintedPixels = 0;
  for (let y = clip.firstY; y < clip.endY; y++) {
    const row = size - 1 - (y - top), span = rows[row];
    const parentSpan = parentRows[parentSize - 1 - (y - parentTop)];
    const start = Math.max(left + span.start, parentLeft + parentSpan.start + inset);
    const end = Math.min(left + span.end, parentLeft + parentSpan.end - inset);
    const middle = thickness ? nativeInsetSpan(span, inner?.[row - thickness], thickness) : span;
    for (let x = start; x < end; x++) {
      const at = ((y - parentTop) * width + x - parentLeft + padding) * 4;
      if (placement) {
        data.set(nativeTexturePixel(source, placement, x - left, row), at);
      } else {
        data.set(x - left >= middle.start && x - left < middle.end ? fill : edge, at);
      }
      data[at + 3] = 255;
      paintedPixels++;
    }
  }
  return { width, height: parentExtent, data, placement, paintedPixels, offsetX: parentLeft - padding, offsetY: parentTop };
}

export function preparePaintballRendering(model, pixels, parentTextures) {
  const rows = markings(model), geometry = preparePaintballFrames(model);
  const sources = new Map(), byBall = new Map();
  for (const [index, mark] of rows.entries()) {
    if (!activeParent(model, mark)) continue;
    if (!byBall.has(mark.ball)) byBall.set(mark.ball, []);
    byBall.get(mark.ball).push(index);
    if (samplesCoat(mark)) {
      const key = `${mark.texture}:${mark.colorIndex}`;
      if (!pixels.has(key)) throw new Error(`Missing required paintball texture ${key}`);
      const source = pixels.get(key);
      validateTextureSource(source);
      sources.set(index, source);
    }
  }
  const offsets = rows.map(() => ({ horizontal: 0, vertical: 0 }));
  const frames = geometry.map((frame, frameIndex) => frame.map((candidate, index) => {
    const mark = rows[index], ball = model.balls[mark.ball];
    const parent = { ...ball, radius: model.frameRadii[frameIndex][mark.ball] };
    if (!byBall.has(mark.ball) || nativeBallSize(parent.radius, parent.fuzz, parent.outline).size < 4) return null;
    const source = sources.get(index), state = offsets[index], trace = parentTextures.get(mark.ball)?.trace;
    if (source && trace) {
      const angles = trace[frameIndex];
      if (!angles || ![angles.horizontal, angles.vertical].every(value =>
        Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)) {
        throw new Error("Paintball texture offsets require an explicit signed-integer parent trace per frame.");
      }
      // Native paint offsets persist, including when CalcBounds later culls a back-facing mark.
      state.horizontal = (state.horizontal + angles.horizontal) | 0;
      state.vertical = (state.vertical + angles.vertical) | 0;
    }
    const clip = paintballClipGeometry(parent, candidate, mark.fuzz);
    if (!clip) return null;
    const horizontal = state.horizontal, vertical = state.vertical;
    const placement = source ? texturePlacement(source.width, source.height, clip.size + clip.fuzz, horizontal, vertical) : null;
    if (placement) {
      state.horizontal = placement.horizontal;
      state.vertical = placement.vertical;
    }
    return { geometry: candidate, horizontal, vertical, placement };
  }));
  return { rows, sources, byBall, frames };
}
