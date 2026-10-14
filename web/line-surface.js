import { fuzzLevel, nativeBallSize, rgbColor } from "./ball-surface.js";
import { randomSample } from "./goal-selection.js";
import { TILE_SIZE, validateTextureSource } from "./texture-placement.js";

const MAX_EXTENT = 2048;

function percentage(factor) {
  const value = Math.round(factor * 100);
  if (!Number.isFinite(factor) || value < 0 || value > 0x7fffffff || value / 100 !== factor) {
    throw new Error("Native line widths require nonnegative signed-32-bit integer percentages.");
  }
  return value;
}

export function nativeLineGeometry({ a, b, startRadius, endRadius, startWidth, endWidth, fuzz = 0 }) {
  for (const point of [a, b]) {
    if (!point || ![point.x, point.y].every(value => Number.isInteger(value) && value >= -32768 && value <= 32767)) {
      throw new Error("Native line endpoints require signed-16-bit integer coordinates.");
    }
  }
  const start = nativeBallSize(startRadius, 0), end = nativeBallSize(endRadius, 0);
  let first = Math.trunc(Math.imul(start.size, percentage(startWidth)) / 100);
  let last = Math.trunc(Math.imul(end.size, percentage(endWidth)) / 100);
  fuzz = fuzzLevel(fuzz);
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
  const vertices = [al, ar, br, bl];
  const minX = Math.min(...vertices.map(point => point.x)), top = Math.min(...vertices.map(point => point.y));
  const width = Math.max(...vertices.map(point => point.x)) - minX + fuzz + 1;
  const height = Math.max(...vertices.map(point => point.y)) - top + 1;
  if (width > MAX_EXTENT || height > MAX_EXTENT || width * height > 1048576) {
    throw new Error("Native line surface exceeds 2048 pixels per axis or 1048576 pixels total.");
  }
  return { vertices, left: minX - Math.trunc(fuzz / 2), top, width, height, fuzz,
    startWidth: first, endWidth: last };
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

export function rasterNativeLine({ color, leftColor = null, rightColor = null, outline = -2, lookup,
  source = null, ...options }) {
  const fill = rgbColor(color), left = leftColor === null ? fill : rgbColor(leftColor);
  const right = rightColor === null ? fill : rgbColor(rightColor);
  if (outline === -2) outline = leftColor === null && rightColor === null ? -1 : 0;
  if (![-1, 0, 1].includes(outline)) throw new Error("Native line outline must be -2 (automatic), -1, 0 or 1.");
  if (!(lookup instanceof NativeLineFuzzLookup)) throw new Error("Native lines require an initialized line-fuzz lookup.");
  const geometry = nativeLineGeometry(options);
  if (!geometry) return null;
  const { width, height, fuzz } = geometry;
  let placement = null;
  if (source !== null) {
    validateTextureSource(source);
    if (width > TILE_SIZE || height > TILE_SIZE) {
      throw new Error("Native line texture window cannot fit inside the 256-pixel tile.");
    }
    placement = { x: Math.trunc((TILE_SIZE - width) / 2), y: Math.trunc((TILE_SIZE - height) / 2),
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
    data[at + 3] = 255;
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
        pixel(x, y, source.data.subarray(at, at + 3));
      } else {
        pixel(x, y, edge ?? fill);
      }
    }
  }
  if (outline === 1) {
    // This mode overlays straight, unfuzzed sides after the fuzzy fill.
    walkEdge(vertices[0], vertices[3], (x, y) => pixel(x, y, left));
    walkEdge(vertices[1], vertices[2], (x, y) => pixel(x, y, right));
  }
  return { width, height, data, placement,
    offsetX: geometry.left - options.a.x, offsetY: geometry.top - options.a.y };
}
