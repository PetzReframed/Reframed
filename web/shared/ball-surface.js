import { randomSample } from "./native-random.js";
import { TILE_SIZE, optionalTexturePlacement, validateTextureSource } from "./texture-placement.js";

const circles = new Map();
export const NATIVE_FUZZ_SAMPLE_COUNT = 129 * 130 / 2 * 7;

export function nativeCircleRows(size) {
  if (!Number.isInteger(size) || size < 1 || size > 129) {
    throw new Error("Native circle lookup size must be an integer from 1 through 129.");
  }
  if (!circles.has(size)) {
    const radius = size / 2;
    const integral = x => .5 * (x * Math.sqrt(radius * radius - x * x) + radius * radius * Math.asin(x / radius));
    const rows = [];
    for (let row = 1; row <= Math.trunc((size + 1) / 2); row++) {
      const height = radius - row;
      const root = -Math.sqrt(radius * radius - height * height);
      let offset = Math.floor(radius + root);
      if (height >= 0) {
        let area = integral(offset + 1 - radius) - integral(root) - height;
        while (area < .5) {
          offset++;
          area = integral(offset + 1 - radius) - integral(offset - radius) - height;
        }
      }
      rows.push(Object.freeze({ start: offset, end: size - offset }));
    }
    while (rows.length < size) rows.push(rows[size - rows.length - 1]);
    circles.set(size, Object.freeze(rows));
  }
  return circles.get(size);
}

export function fuzzLevel(value) {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    throw new Error("Surface fuzz must be a signed 32-bit integer.");
  }
  return Math.max(0, Math.min(7, value));
}

function outlineMode(value) {
  if (!Number.isInteger(value) || value < -3 || value > 0x40000000) {
    throw new Error("Native ball outline must be an integer from -3 through 1073741824; overflowing thickness and eyelid modes are unsupported.");
  }
  return value;
}

export function rgbColor(color) {
  if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) {
    throw new Error("Native surface colors must be six-digit hexadecimal RGB values.");
  }
  return [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16));
}

export function nativeBallMaterial(outline, outlineColor, palette) {
  outlineMode(outline);
  if (outline === -3) {
    if (!Array.isArray(palette) || palette.length < 245 || palette.length > 256) {
      throw new Error("Native highlight balls require 245..256 explicit breed palette colors.");
    }
    return { edge: null, highlights: [244, 27, 20, 19, 17, 14, 12, 10].map(index => rgbColor(palette[index])) };
  }
  return { edge: outline === -1 ? null : rgbColor(outlineColor), highlights: null };
}

export function nativeBallSize(radius, fuzz, outline = -1) {
  if (!Number.isInteger(radius) || radius < 0 || radius > 64) {
    throw new Error("Native ball radius must be an integer from 0 through 64.");
  }
  fuzz = fuzzLevel(fuzz);
  outlineMode(outline);
  const extent = Math.min(radius * 2, 128 - fuzz);
  const size = extent ? extent - 1 : 0;
  return { extent, size, fuzz, diameter: extent ? size + fuzz : 0,
    samplesTexture: extent > 0 && outline !== -3 && (outline <= 1 || size > 2 * (outline - 1)) };
}

export class NativeFuzzLookup {
  #offsets;
  #rows = new Map();

  constructor(nextRandom) {
    this.#offsets = Array.from({ length: 8 }, () => new Int8Array(129 * 130 / 2));
    let index = 0;
    for (let size = 1; size <= 129; size++) {
      for (const row of nativeCircleRows(size)) {
        this.#offsets[0][index] = row.start;
        for (let fuzz = 1; fuzz < 8; fuzz++) {
          const span = Math.min(fuzz, Math.trunc((size + 1) / 2) - 1);
          this.#offsets[fuzz][index] = row.start + (randomSample(nextRandom) >> 2) % (span + 1) - Math.trunc(span / 2);
        }
        index++;
      }
    }
  }

  rows(size, fuzz) {
    const circle = nativeCircleRows(size);
    fuzz = fuzzLevel(fuzz);
    const key = size * 8 + fuzz;
    if (!this.#rows.has(key)) {
      const offset = size * (size - 1) / 2;
      this.#rows.set(key, Object.freeze(circle.map((row, index) => {
        const start = this.#offsets[fuzz][offset + index];
        return Object.freeze({ start, end: start + row.end - row.start });
      })));
    }
    return this.#rows.get(key);
  }
}

export function nativeInsetSpan(span, middle, inset) {
  if (!middle) return { start: span.start, end: span.start };
  const width = middle.end - middle.start, difference = span.end - span.start - width;
  const candidate = middle.start - span.start + inset;
  const left = candidate < 1 ? 1 : candidate > difference ? difference : candidate;
  return { start: span.start + left, end: span.start + left + width };
}

export function nativeTexturePixel(source, placement, x, row) {
  const surfaceWidth = source.surfaceWidth ?? TILE_SIZE;
  const surfaceHeight = source.surfaceHeight ?? TILE_SIZE;
  const stride = (surfaceWidth + 3) & ~3;
  const tile = (placement.y + row) * stride + placement.x + x;
  if (tile < 0 || tile >= stride * surfaceHeight) throw new Error("Native fuzzy texture sample left the supported tile.");
  const sx = tile % stride % source.width;
  const sy = source.height - 1 - Math.trunc(tile / stride) % source.height;
  const from = (sy * source.width + sx) * 4;
  return source.data.subarray(from, from + 4);
}

export function validateClippedMaterial(material, paint = false) {
  rgbColor(material.color);
  if (material.outlineColor !== null) rgbColor(material.outlineColor);
  fuzzLevel(material.fuzz);
  if (!Number.isInteger(material.outline) || material.outline > 0x40000000 ||
      (material.outline !== -1 && material.outline < (paint ? -4 : 2))) {
    throw new Error("Unsupported clipped circle outline.");
  }
}

export function nativeClippedCircleGeometry(parent, geometry, fuzz, paint = false) {
  const { extent: parentExtent, size: parentSize, fuzz: parentFuzz } = nativeBallSize(parent.radius, parent.fuzz, parent.outline);
  if (parent.outline === -3 && !paint) throw new Error("Only paint can clip to a layered-highlight parent.");
  fuzz = fuzzLevel(fuzz);
  if (geometry === null || parentSize === 0) return null;
  const bounds = geometry?.bounds;
  if (!Number.isInteger(geometry?.extent) || geometry.extent < 2 || geometry.extent > 0x7fffffff ||
      !bounds || !["left", "top", "right", "bottom"].every(key =>
        Number.isInteger(bounds[key]) && bounds[key] >= -0x80000000 && bounds[key] <= 0x7fffffff) ||
      bounds.right - bounds.left !== geometry.extent || bounds.bottom - bounds.top !== geometry.extent) {
    throw new Error("Circle clipping requires bounded, square native candidate bounds.");
  }
  const extent = Math.min(geometry.extent, 128 - fuzz), size = extent - 1;
  let { left, top } = bounds;
  if (extent !== geometry.extent) {
    // 467500 halves positive backing-port coordinates, which floors parent-local sums.
    left = Math.floor((bounds.left + bounds.right) / 2) - Math.trunc(extent / 2);
    top = Math.floor((bounds.top + bounds.bottom) / 2) - Math.trunc(extent / 2);
  }
  const parentLeft = -Math.trunc(parentExtent / 2), parentTop = parentLeft;
  const inset = Math.max(0, (parent.outline ?? -1) - 1);
  const firstY = Math.max(top, parentTop + inset), endY = Math.min(top + size, parentTop + parentSize - inset);
  if (firstY >= endY || left >= parentLeft + parentExtent - inset || left + extent <= parentLeft + inset) return null;
  return { extent, size, fuzz, left, top, firstY, endY, inset, parentExtent, parentSize, parentFuzz, parentLeft, parentTop };
}

export function rasterNativeClippedCircle({ parent, geometry, material, lookup, source = null, horizontal = 0, vertical = 0,
  transparentIndex = null, paint = false }) {
  validateClippedMaterial(material, paint);
  if (!(lookup instanceof NativeFuzzLookup)) throw new Error("Clipped circles require the parent's initialized native fuzz lookup.");
  if (source !== null) validateTextureSource(source);
  const clip = nativeClippedCircleGeometry(parent, geometry, material.fuzz, paint);
  if (!clip) return null;
  const { size, fuzz, left, top, parentSize, parentExtent, parentLeft, parentTop, inset } = clip;
  const padding = Math.ceil(clip.parentFuzz / 2), width = parentExtent + padding * 2;
  const data = new Uint8ClampedArray(width * parentExtent * 4);
  const placement = source === null ? null : optionalTexturePlacement(source.width, source.height, size + fuzz,
    horizontal, vertical, source.surfaceWidth, source.surfaceHeight);
  const fill = rgbColor(material.color), edge = material.outlineColor === null ? fill : rgbColor(material.outlineColor);
  const rows = lookup.rows(size, fuzz), parentRows = lookup.rows(parentSize, clip.parentFuzz);
  // 466920 starts the inner circle at row zero even for negative thickness.
  // Outline 1 compares the row with itself and still forces the left edge.
  const thickness = material.outline - 1, innerSize = size - 2 * thickness;
  // A large -2 marking can exceed the native 129-row table. Keep its fill
  // when the edge has no defined row. Paint modes -3 and -4 have no edge.
  const outlined = !placement && material.outlineColor !== null && material.outline >= -2 &&
    material.outline !== -1 && innerSize <= 129;
  const inner = outlined && innerSize > 0 ? lookup.rows(innerSize, fuzz) : null;
  let paintedPixels = 0;
  for (let y = clip.firstY; y < clip.endY; y++) {
    const row = size - 1 - (y - top), span = rows[row];
    const parentSpan = parentRows[parentSize - 1 - (y - parentTop)];
    const start = Math.max(left + span.start, parentLeft + parentSpan.start + inset);
    const end = Math.min(left + span.end, parentLeft + parentSpan.end - inset);
    const middle = outlined ? nativeInsetSpan(span, inner?.[row - Math.max(0, thickness)], thickness) : span;
    for (let x = start; x < end; x++) {
      const at = ((y - parentTop) * width + x - parentLeft + padding) * 4;
      if (placement) {
        data.set(nativeTexturePixel(source, placement, x - left, row), at);
      } else {
        const inside = x - left >= middle.start && x - left < middle.end;
        const index = inside || material.outlineColor === null ? material.colorIndex : material.outlineColorIndex;
        if (transparentIndex !== null && index === transparentIndex) continue;
        data.set(inside ? fill : edge, at);
        data[at + 3] = 255;
      }
      paintedPixels++;
    }
  }
  return { width, height: parentExtent, data, placement, paintedPixels, offsetX: parentLeft - padding, offsetY: parentTop };
}

export function nativeViewportContains(bounds, viewport) {
  for (const rect of [bounds, viewport]) {
    if (!rect || !["left", "top", "right", "bottom"].every(key =>
      Number.isInteger(rect[key]) && rect[key] >= -0x80000000 && rect[key] <= 0x7fffffff) ||
      rect.left > rect.right || rect.top > rect.bottom) {
      throw new Error("Native viewport requires ordered signed-32-bit integer bounds.");
    }
  }
  return bounds.left >= viewport.left && bounds.right <= viewport.right &&
    bounds.top >= viewport.top && bounds.bottom <= viewport.bottom;
}

export function rasterNativeBall({ radius, fuzz, color, lookup, source = null, horizontal = 0, vertical = 0,
  transparentIndex = null, colorIndex, outlineColorIndex, paintParent = false,
  outline = -1, outlineColor = null, palette = null, viewport = null }) {
  const { extent, size, fuzz: level, diameter, samplesTexture } = nativeBallSize(radius, fuzz, outline);
  if (extent === 0) throw new Error("Zero-radius native balls must be skipped before rasterization.");
  if (!(lookup instanceof NativeFuzzLookup)) throw new Error("Native ball rendering requires an initialized fuzz lookup.");
  const rgb = rgbColor(color), material = nativeBallMaterial(outline, outlineColor, palette);
  const placement = samplesTexture && source !== null
    ? optionalTexturePlacement(source.width, source.height, diameter, horizontal, vertical, source.surfaceWidth, source.surfaceHeight)
    : null;
  if (samplesTexture && source !== null && (!(source.data instanceof Uint8ClampedArray) || source.data.length !== source.width * source.height * 4)) {
    throw new Error("Native ball texture must contain one RGBA pixel per source pixel.");
  }
  if (viewport !== null) {
    const first = -Math.trunc(extent / 2), last = first + extent;
    // Native admission tests the capped rectangle, not padded fuzz pixels or a cropped alpha mask.
    if (!nativeViewportContains({ left: first, top: first, right: last, bottom: last }, viewport)) return null;
  }
  // The highlight draws smooth layers, but paint clips to the original fuzzy pen.
  const padding = outline === -3 && !paintParent ? 0 : Math.ceil(level / 2), width = extent + padding * 2;
  const data = new Uint8ClampedArray(width * extent * 4);
  const result = { width, height: extent, data, placement,
    offsetX: -Math.trunc(extent / 2) - padding, offsetY: -Math.trunc(extent / 2) };
  if (material.highlights) {
    let left = padding, top = 0, diameter = extent;
    const circle = color => {
      if (diameter <= 1) return;
      const rows = lookup.rows(diameter - 1, 0);
      for (let row = 0; row < rows.length; row++) {
        for (let x = rows[row].start; x < rows[row].end; x++) {
          const to = ((top + diameter - 2 - row) * width + left + x) * 4;
          data.set(color, to);
          data[to + 3] = 255;
        }
      }
    };
    circle(material.highlights[0]);
    const translate = Math.trunc(diameter / 10), inset = Math.trunc(diameter / 5);
    left += inset - translate;
    top += inset - translate;
    diameter -= inset * 2;
    for (const color of material.highlights.slice(1)) {
      const translate = Math.trunc(diameter / 12), inset = Math.trunc(diameter / 6);
      left += inset - translate;
      top += inset - translate;
      diameter -= inset * 2;
      circle(color);
    }
    return result;
  }
  const rows = lookup.rows(size, level);
  const inset = outline > 1 ? outline - 1 : 0;
  const inner = inset && size > 2 * inset ? lookup.rows(size - 2 * inset, level) : null;
  for (let row = 0; row < size; row++) {
    const span = rows[row];
    let fillStart = span.start, fillEnd = span.end, end = span.end;
    if (outline === 0 || outline === 1) fillStart++;
    if (outline === -2 || outline === 1) fillEnd--;
    // The textured one-pixel two-sided case writes its second edge at start+1.
    if (outline === 1 && placement) end = Math.max(end, span.start + 2);
    if (inset) {
      const fill = nativeInsetSpan(span, inner?.[row - inset], inset);
      fillStart = fill.start;
      fillEnd = fill.end;
      end = Math.max(end, fillEnd);
    }
    for (let x = span.start; x < end; x++) {
      const to = ((size - 1 - row) * width + x + padding) * 4;
      const fill = x >= fillStart && x < fillEnd;
      if (placement && fill) {
        // Native tiles and draw-port rows are bottom-up; decoded RGBA is top-down.
        data.set(nativeTexturePixel(source, placement, x - (outline === 0 ? 1 : 0), row), to);
      } else {
        if (transparentIndex !== null && (fill ? colorIndex : outlineColorIndex) === transparentIndex) continue;
        data.set(fill ? rgb : material.edge, to);
        data[to + 3] = 255;
      }
    }
  }
  return result;
}
