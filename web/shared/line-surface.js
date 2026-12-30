import { NativeFuzzLookup, fuzzLevel, nativeBallSize, nativeViewportContains, rgbColor } from "./ball-surface.js";
import { randomSample } from "./native-random.js";
import { nativeSignedRound } from "./native-arithmetic.js";
import { TILE_SIZE, validateTextureSource } from "./texture-placement.js";

const MAX_EXTENT = 2048;

function validateEndpoints(a, b) {
  for (const point of [a, b]) {
    if (!point || ![point.x, point.y].every(value => Number.isInteger(value) && value >= -32768 && value <= 32767)) {
      throw new Error("Native line endpoints require signed-16-bit integer coordinates.");
    }
  }
}

function validateSurfaceSize(width, height) {
  if (width > MAX_EXTENT || height > MAX_EXTENT || width * height > 1048576) {
    throw new Error("Native line surface exceeds 2048 pixels per axis or 1048576 pixels total.");
  }
}

function percentage(factor) {
  const value = Math.round(factor * 100);
  if (!Number.isFinite(factor) || value < 0 || value > 0x7fffffff || value / 100 !== factor) {
    throw new Error("Native line widths require nonnegative signed-32-bit integer percentages.");
  }
  return value;
}

export function nativeLineViewport(viewport, fuzz = 0) {
  nativeViewportContains(viewport, viewport);
  fuzz = fuzzLevel(fuzz);
  if (viewport.right - viewport.left <= fuzz || viewport.bottom <= viewport.top) {
    throw new Error("Native line viewport must have positive height and width greater than its clamped fuzz.");
  }
  return { left: viewport.left + Math.trunc(fuzz / 2), top: viewport.top,
    right: viewport.right - Math.ceil(fuzz / 2) - 1, bottom: viewport.bottom - 1 };
}

export function nativeLineGeometry({ a, b, startRadius, endRadius, startWidth, endWidth, fuzz = 0, viewport = null }) {
  validateEndpoints(a, b);
  const start = nativeBallSize(startRadius, 0), end = nativeBallSize(endRadius, 0);
  let first = Math.trunc(Math.imul(start.size, percentage(startWidth)) / 100);
  let last = Math.trunc(Math.imul(end.size, percentage(endWidth)) / 100);
  fuzz = fuzzLevel(fuzz);
  const clip = viewport === null ? null : nativeLineViewport(viewport, fuzz);
  const dx = b.x - a.x, dy = b.y - a.y, squared = dx * dx + dy * dy;
  if (squared > 0x7fffffff) throw new Error("Native line distance overflows the supported signed-32-bit square.");
  if (!start.extent || !end.extent || !squared || (first < 1 && last < 1)) return null;
  first = Math.max(1, first);
  last = Math.max(1, last);
  if (first > MAX_EXTENT || last > MAX_EXTENT) throw new Error("Native line thickness exceeds 2048 pixels.");
  const length = Math.sqrt(squared);
  const round = value => Math.sign(value) * Math.round(Math.abs(value));
  const corners = (point, width) => {
    const x = round((width - 1) * dy / (2 * length));
    const y = round((width - 1) * -dx / (2 * length));
    return [{ x: point.x - 1 - x, y: point.y - 1 - y },
      { x: point.x - 1 + x, y: point.y - 1 + y }];
  };
  const [al, ar] = corners(a, first), [bl, br] = corners(b, last);
  const vertices = [al, ar, br, bl].map(point => clip ? {
    x: Math.max(clip.left, Math.min(clip.right, point.x)),
    y: Math.max(clip.top, Math.min(clip.bottom, point.y)),
  } : point);
  const quad = quadGeometry(vertices, fuzz);
  return quad && { ...quad, startWidth: first, endWidth: last };
}

// The surface rectangle of a quadrilateral, widened by its fuzz. Four corners on one point draw nothing
// (Vertex4List::CalcBounds, Babyz.exe VA 0x4a66ca). An unclipped line's corners never meet.
function quadGeometry(vertices, fuzz) {
  if (vertices.every(point => point.x === vertices[0].x && point.y === vertices[0].y)) return null;
  const minX = Math.min(...vertices.map(point => point.x)), top = Math.min(...vertices.map(point => point.y));
  const width = Math.max(...vertices.map(point => point.x)) - minX + fuzz + 1;
  const height = Math.max(...vertices.map(point => point.y)) - top + 1;
  validateSurfaceSize(width, height);
  return { vertices, left: minX - Math.trunc(fuzz / 2), top, width, height, fuzz };
}

function walkEdge(a, b, visit) {
  let x = a.x, y = a.y;
  const dx = Math.abs(b.x - x) * 2, dy = Math.abs(b.y - y) * 2;
  const sx = b.x >= x ? 1 : -1, sy = b.y >= y ? 1 : -1;
  visit(x, y);
  if (dx > dy) {
    let error = dy - dx / 2;
    while (x !== b.x) {
      if (error >= 0) { y += sy; error -= dx; }
      x += sx;
      error += dy;
      visit(x, y);
    }
  } else {
    let error = dx - dy / 2;
    while (y !== b.y) {
      if (error >= 0) { x += sx; error -= dy; }
      y += sy;
      error += dx;
      visit(x, y);
    }
  }
}

export function rasterNativeWhisker({ a, b, color, viewport = null, twitch = null, transparent = false }) {
  validateEndpoints(a, b);
  const rgb = rgbColor(color);
  if (twitch !== null && (!twitch || !Number.isInteger(twitch.counter) ||
      twitch.counter < -0x80000000 || twitch.counter > 0x7fffffff || typeof twitch.nextRandom !== "function")) {
    throw new Error("Native whisker twitch requires a signed-32-bit draw counter and an explicit raw-random provider.");
  }
  if (viewport !== null) nativeViewportContains(viewport, viewport);
  if (a.x === b.x && a.y === b.y) return null;
  if (twitch !== null && twitch.counter % 6 === 0) {
    const dx = a.x - b.x, dy = b.y - a.y, squared = dx * dx + dy * dy;
    if (squared > 0x7fffffff) throw new Error("Native whisker twitch distance overflows the supported signed-32-bit square.");
    const displacement = (randomSample(twitch.nextRandom) >> 2) % 6 - 3;
    const divisor = 2 * Math.sqrt(squared);
    b = { x: b.x + nativeSignedRound(dy * displacement / divisor),
      y: b.y + nativeSignedRound(dx * displacement / divisor) };
  }
  const left = Math.min(a.x, b.x), top = Math.min(a.y, b.y);
  const width = Math.abs(b.x - a.x) + 1, height = Math.abs(b.y - a.y) + 1;
  if (viewport !== null && !nativeViewportContains({
    left, top, right: left + width, bottom: top + height,
  }, viewport)) return null;
  // The game consumes a twitch sample even when the tip ink is transparent.
  if (transparent) return null;
  validateSurfaceSize(width, height);
  const data = new Uint8ClampedArray(width * height * 4);
  walkEdge(a, b, (x, y) => {
    const at = ((y - top) * width + x - left) * 4;
    data.set(rgb, at);
    data[at + 3] = 255;
  });
  return { width, height, data, offsetX: left - a.x, offsetY: top - a.y };
}

export class NativeLineFuzzLookup {
  #nextRandom;
  #capacity = 0;
  #tables = Array.from({ length: 8 }, () => []);

  constructor(nextRandom) {
    if (typeof nextRandom !== "function") throw new Error("Native line fuzz requires an explicit raw-random provider.");
    this.#nextRandom = nextRandom;
  }

  offsets(height, fuzz) {
    if (!Number.isInteger(height) || height < 1 || height > MAX_EXTENT) {
      throw new Error("Native line fuzz height must be an integer from 1 through 2048.");
    }
    fuzz = fuzzLevel(fuzz);
    const capacity = height > this.#capacity ? Math.max(height, this.#capacity * 2) : this.#capacity;
    if (fuzz === 0) {
      this.#capacity = capacity;
      return Object.freeze(Array(height).fill(0));
    }
    if (this.#tables[fuzz].length < height) {
      const table = this.#tables[fuzz].slice();
      while (table.length < capacity) {
        table.push((randomSample(this.#nextRandom) >> 2) % (fuzz + 1) - Math.trunc(fuzz / 2));
      }
      this.#tables[fuzz] = table;
    }
    this.#capacity = capacity;
    return Object.freeze(this.#tables[fuzz].slice(0, height));
  }
}

export class NativeSurfaceLookups {
  #nextRandom;
  #fur = null;
  #lineFur;

  constructor(nextRandom) {
    if (typeof nextRandom !== "function") throw new Error("Native surface lookups require an explicit shared raw-random provider.");
    this.#nextRandom = nextRandom;
    this.#lineFur = new NativeLineFuzzLookup(nextRandom);
  }

  forPort(prepareBallLookup) {
    if (typeof prepareBallLookup !== "boolean") throw new Error("Native port lookup preparation requires an explicit boolean flag.");
    if (prepareBallLookup && this.#fur === null) this.#fur = new NativeFuzzLookup(this.#nextRandom);
    return { fur: prepareBallLookup ? this.#fur : null, lineFur: this.#lineFur };
  }
}

function lineMaterial({ color, leftColor, rightColor, outline, lookup, transparentIndex = null,
  colorIndex, leftColorIndex, rightColorIndex }) {
  const ink = (value, index) => transparentIndex !== null && index === transparentIndex ? [0, 0, 0, 0] : rgbColor(value);
  const fill = ink(color, colorIndex), left = leftColor === null ? fill : ink(leftColor, leftColorIndex);
  const right = rightColor === null ? fill : ink(rightColor, rightColorIndex);
  if (outline === -2) outline = leftColor === null && rightColor === null ? -1 : 0;
  if (![-1, 0, 1].includes(outline)) throw new Error("Native line outline must be -2 (automatic), -1, 0 or 1.");
  if (!(lookup instanceof NativeLineFuzzLookup)) throw new Error("Native lines require an initialized line-fuzz lookup.");
  return { fill, left, right, outline, lookup };
}

export function rasterNativeLine({ color, leftColor = null, rightColor = null, outline = -2, lookup,
  transparentIndex = null, colorIndex, textureColorIndex, leftColorIndex, rightColorIndex, source = null, ...options }) {
  const material = lineMaterial({ color, leftColor, rightColor, outline, lookup,
    transparentIndex, colorIndex: textureColorIndex ?? colorIndex, leftColorIndex, rightColorIndex });
  const geometry = nativeLineGeometry(options);
  if (!geometry) return null;
  if (source !== null) {
    validateTextureSource(source);
    const surfaceWidth = source.surfaceWidth ?? TILE_SIZE, surfaceHeight = source.surfaceHeight ?? TILE_SIZE;
    if (geometry.width > surfaceWidth || geometry.height > surfaceHeight) {
      if (options.skipOversizedTexture) return null;
      throw new Error("Native line texture window cannot fit inside the native tile.");
    }
  }
  return { ...fillQuad(geometry, material, source),
    offsetX: geometry.left - options.a.x, offsetY: geometry.top - options.a.y };
}

// A filled quadrilateral given by its four corners, with a line's colors, outline modes and fuzz, placed in the
// coordinates of its corners. Babyz fills the faces of [Polygons] so (DoDrawPolygon). Petz 5 has no faces.
export function rasterNativeQuad({ vertices, color, leftColor = null, rightColor = null, outline = -2, lookup,
  fuzz = 0, source = null, skipOversizedTexture = false }) {
  const material = lineMaterial({ color, leftColor, rightColor, outline, lookup });
  if (!Array.isArray(vertices) || vertices.length !== 4) throw new Error("A native quadrilateral requires four corners.");
  validateEndpoints(vertices[0], vertices[1]);
  validateEndpoints(vertices[2], vertices[3]);
  const geometry = quadGeometry(vertices.map(({ x, y }) => ({ x, y })), fuzzLevel(fuzz));
  if (!geometry) return null;
  if (source !== null) {
    validateTextureSource(source);
    const surfaceWidth = source.surfaceWidth ?? TILE_SIZE, surfaceHeight = source.surfaceHeight ?? TILE_SIZE;
    if (geometry.width > surfaceWidth || geometry.height > surfaceHeight) {
      if (skipOversizedTexture) return null;
      throw new Error("Native line texture window cannot fit inside the native tile.");
    }
  }
  return { ...fillQuad(geometry, material, source), offsetX: geometry.left, offsetY: geometry.top };
}

// Fills each row between the quadrilateral's edges, walked from its last corner back to its first.
function fillQuad(geometry, { fill, left, right, outline, lookup }, source) {
  const { width, height, fuzz } = geometry;
  let placement = null;
  if (source !== null) {
    const surfaceWidth = source.surfaceWidth ?? TILE_SIZE, surfaceHeight = source.surfaceHeight ?? TILE_SIZE;
    placement = { x: Math.trunc((surfaceWidth - width) / 2), y: Math.trunc((surfaceHeight - height) / 2),
      width, height };
  }
  const vertices = geometry.vertices.map(point => ({ x: point.x - geometry.left, y: point.y - geometry.top }));
  const rows = Array.from({ length: height }, () => ({ start: Infinity, end: -Infinity }));
  for (let i = 3; i >= 0; i--) {
    walkEdge(vertices[i], vertices[(i + 3) % 4], (x, y) => {
      rows[y].start = Math.min(rows[y].start, x);
      rows[y].end = Math.max(rows[y].end, x);
    });
  }
  const offsets = lookup.offsets(height, fuzz);
  const data = new Uint8ClampedArray(width * height * 4);
  const pixel = (x, y, color) => {
    if (x < 0 || x >= width || y < 0 || y >= height) throw new Error("Native line pixel left its prepared surface.");
    const at = (y * width + x) * 4;
    data.set(color, at);
    if (color.length === 3) data[at + 3] = 255;
  };
  for (let y = 0; y < height; y++) {
    const start = rows[y].start + offsets[y], end = rows[y].end + offsets[y];
    if (!Number.isFinite(start) || !Number.isFinite(end)) throw new Error("Native line edge walk left an uninitialized row.");
    for (let x = start; x <= end; x++) {
      const edge = outline === 0 ? (end - start < 2 || x === start ? left : x === end ? right : null) : null;
      if (placement && edge === null) {
        // Native tiles and source rows are bottom-up; decoded swatches are top-down.
        const sy = source.height - 1 - ((placement.y + height - 1 - y) % source.height);
        const sx = (placement.x + x) % source.width, at = (sy * source.width + sx) * 4;
        pixel(x, y, source.data.subarray(at, at + 4));
      } else {
        pixel(x, y, edge ?? fill);
      }
    }
  }
  if (outline === 1) {
    // This mode overlays straight, unfuzzed sides after the fuzzy fill.
    if (left[3] !== 0) walkEdge(vertices[0], vertices[3], (x, y) => pixel(x, y, left));
    if (right[3] !== 0) walkEdge(vertices[1], vertices[2], (x, y) => pixel(x, y, right));
  }
  return { width, height, data, placement };
}
