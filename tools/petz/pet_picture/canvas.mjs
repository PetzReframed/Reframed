// A canvas in software, enough for the editor's preview drawing to run in Node (port tool: the pictures of a waiting
// pet, tools/petz/pet_picture). The preview (texture-body.js BaseTexturePreview.draw over renderer.js drawModel) rasters
// every ball, line, eye and paint mark itself and composes those rasters with drawImage, so a nearest-neighbour copy
// under a translation, with source-over alpha, gives its pixels. What else the drawing calls:
// - stroke: the whiskers (renderer.js drawModel strokes them when the native whisker pass is off, as it is for the
//   individual renderer). Here a whisker is a one-pixel line; the browser antialiases it.
// - fill: only the translucent shadow under the pet, which a picture on a transparent background leaves out. A fill
//   draws nothing and is counted (skipped.fill: one a frame). clip is counted too (skipped.clip). With the native ball
//   and line surfaces on, as the individual renderer always has them, neither paints any part of the pet.
// Any transform but a translation is refused, so a drawing this does not reproduce stops instead of drifting.
// The context counts the pixels its drawImage calls cover (area) and stops, with an error of code 'limits', at budget.
const MAX_PIXELS = 4096 * 4096, MAX_LINE = 65536;

function colourOf(value) {
 const match = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(value).trim());
 if (!match) throw Error(`The software canvas takes only #rgb, #rrggbb or #rrggbbaa colours: ${value}`);
 const hex = match[1].length === 3 ? [...match[1]].map(c => c + c).join('') : match[1], rgb = parseInt(hex.slice(0, 6), 16);
 return Uint8ClampedArray.of(rgb >> 16 & 255, rgb >> 8 & 255, rgb & 255, hex.length === 8 ? parseInt(hex.slice(6), 16) : 255);
}
// Source-over of one pixel (non-premultiplied RGBA).
function blend(target, at, source, from) {
 const alpha = source[from + 3];
 if (alpha === 0) return;
 if (alpha === 255) { target[at] = source[from]; target[at + 1] = source[from + 1]; target[at + 2] = source[from + 2]; target[at + 3] = 255; return; }
 const under = target[at + 3] * (255 - alpha) / 255, out = alpha + under;
 for (let c = 0; c < 3; c++) target[at + c] = Math.round((source[from + c] * alpha + target[at + c] * under) / out);
 target[at + 3] = Math.round(out);
}

export class SoftwareImageData {
 constructor(data, width, height) {
  if (typeof data === 'number') { height = width; width = data; data = new Uint8ClampedArray(width * height * 4); }
  if (!(data instanceof Uint8ClampedArray) || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      data.length !== width * height * 4) throw TypeError('ImageData takes RGBA bytes (Uint8ClampedArray) of its width and height.');
  this.data = data; this.width = width; this.height = height;
 }
}

export class SoftwareCanvas {
 constructor(width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > MAX_PIXELS) {
   throw RangeError(`A software canvas is 1 to ${MAX_PIXELS} pixels: ${width} x ${height}.`);
  }
  this.width = width; this.height = height; this.data = new Uint8ClampedArray(width * height * 4); this.context = null;
 }
 getContext(kind) {
  if (kind !== '2d') throw Error(`The software canvas has only a 2d context, not ${kind}.`);
  return this.context ??= new SoftwareContext(this);
 }
}

class SoftwareContext {
 #state = { x: 0, y: 0, fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', imageSmoothingEnabled: true };
 #stack = [];
 #path = [];
 constructor(canvas) { this.canvas = canvas; this.skipped = { fill: 0, clip: 0 }; this.area = 0; this.budget = Infinity; }
 get fillStyle() { return this.#state.fillStyle; } set fillStyle(value) { this.#state.fillStyle = value; }
 get strokeStyle() { return this.#state.strokeStyle; } set strokeStyle(value) { this.#state.strokeStyle = value; }
 get lineWidth() { return this.#state.lineWidth; } set lineWidth(value) { this.#state.lineWidth = value; }
 get lineCap() { return this.#state.lineCap; } set lineCap(value) { this.#state.lineCap = value; }
 get imageSmoothingEnabled() { return this.#state.imageSmoothingEnabled; } set imageSmoothingEnabled(value) { this.#state.imageSmoothingEnabled = value; }
 save() { this.#stack.push({ ...this.#state }); }
 restore() { if (this.#stack.length) this.#state = this.#stack.pop(); }
 translate(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw Error('translate takes finite numbers.');
  this.#state.x += x; this.#state.y += y;
 }
 scale() { throw Error('The software canvas draws under a translation only (scale).'); }
 rotate() { throw Error('The software canvas draws under a translation only (rotate).'); }
 transform() { throw Error('The software canvas draws under a translation only (transform).'); }
 setTransform() { throw Error('The software canvas draws under a translation only (setTransform).'); }
 setLineDash() {}
 createRadialGradient() { return { addColorStop() {} }; }
 beginPath() { this.#path = []; }
 moveTo(x, y) { this.#path.push({ move: true, x: x + this.#state.x, y: y + this.#state.y }); }
 lineTo(x, y) { this.#path.push({ move: false, x: x + this.#state.x, y: y + this.#state.y }); }
 closePath() {
  const start = this.#path.findLast(point => point.move);
  if (start) this.#path.push({ move: false, x: start.x, y: start.y });
 }
 arc() {}
 ellipse() {}
 fill() { this.skipped.fill++; }
 clip() { this.skipped.clip++; }
 stroke() {
  const colour = colourOf(this.#state.strokeStyle);
  let last = null;
  for (const point of this.#path) {
   if (!point.move && last) this.#line(last, point, colour);
   last = point;
  }
 }
 // Bresenham's line between the rounded ends, both ends drawn.
 #line(a, b, colour) {
  let x = Math.round(a.x), y = Math.round(a.y);
  const endX = Math.round(b.x), endY = Math.round(b.y), dx = Math.abs(endX - x), dy = -Math.abs(endY - y);
  if (dx > MAX_LINE || -dy > MAX_LINE) throw Error('A stroke is longer than the software canvas draws.');
  const stepX = x < endX ? 1 : -1, stepY = y < endY ? 1 : -1, { width, height, data } = this.canvas;
  for (let error = dx + dy;;) {
   if (x >= 0 && x < width && y >= 0 && y < height) blend(data, (y * width + x) * 4, colour, 0);
   if (x === endX && y === endY) break;
   const twice = 2 * error;
   if (twice >= dy) { error += dy; x += stepX; }
   if (twice <= dx) { error += dx; y += stepY; }
  }
 }
 clearRect(x, y, w, h) {
  const { width, height, data } = this.canvas;
  const left = Math.max(0, Math.round(x + this.#state.x)), top = Math.max(0, Math.round(y + this.#state.y));
  const right = Math.min(width, Math.round(x + this.#state.x + w)), bottom = Math.min(height, Math.round(y + this.#state.y + h));
  for (let row = top; row < bottom && left < right; row++) data.fill(0, (row * width + left) * 4, (row * width + right) * 4);
 }
 // As in a browser: no transform, no compositing.
 putImageData(image, dx, dy) {
  const { width, height, data } = this.canvas, x0 = Math.round(dx), y0 = Math.round(dy);
  if (x0 === 0 && y0 === 0 && image.width === width && image.height === height) { data.set(image.data); return; }
  for (let y = 0; y < image.height; y++) {
   const row = y0 + y;
   if (row < 0 || row >= height) continue;
   for (let x = 0; x < image.width; x++) {
    const column = x0 + x;
    if (column < 0 || column >= width) continue;
    data.set(image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4), (row * width + column) * 4);
   }
  }
 }
 getImageData(x, y, w, h) {
  const out = new SoftwareImageData(w, h), { width, height, data } = this.canvas;
  for (let row = 0; row < h; row++) for (let column = 0; column < w; column++) {
   const sx = x + column, sy = y + row;
   if (sx >= 0 && sx < width && sy >= 0 && sy < height) out.data.set(data.subarray((sy * width + sx) * 4, (sy * width + sx) * 4 + 4), (row * w + column) * 4);
  }
  return out;
 }
 // drawImage(canvas, dx, dy) or drawImage(canvas, dx, dy, dw, dh): nearest neighbour, source-over.
 drawImage(image, ...place) {
  if (!(image instanceof SoftwareCanvas)) throw TypeError('drawImage takes a canvas of the software canvas.');
  let dx, dy, dw = image.width, dh = image.height;
  if (place.length === 2) [dx, dy] = place;
  else if (place.length === 4) [dx, dy, dw, dh] = place;
  else throw Error('drawImage with a source rectangle is not supported by the software canvas.');
  if (![dx, dy, dw, dh].every(Number.isFinite)) throw Error('drawImage takes finite numbers.');
  const left = Math.round(dx + this.#state.x), top = Math.round(dy + this.#state.y), w = Math.round(dw), h = Math.round(dh);
  if (w <= 0 || h <= 0) return;
  this.area += w * h;
  if (this.area > this.budget) throw Object.assign(RangeError(`A drawing covers more than ${this.budget} pixels.`), { code: 'limits' });
  const { width, height, data } = this.canvas, source = image.data, sw = image.width, sh = image.height;
  for (let y = Math.max(0, top); y < Math.min(height, top + h); y++) {
   const sy = Math.floor((y - top + .5) * sh / h);
   for (let x = Math.max(0, left); x < Math.min(width, left + w); x++) {
    blend(data, (y * width + x) * 4, source, (sy * sw + Math.floor((x - left + .5) * sw / w)) * 4);
   }
  }
 }
}

// Makes the software canvas the OffscreenCanvas and ImageData of this process. Node has neither; a process that has
// another OffscreenCanvas is refused, since the drawing composes only canvases of this module.
export function installSoftwareCanvas() {
 globalThis.OffscreenCanvas ??= SoftwareCanvas;
 globalThis.ImageData ??= SoftwareImageData;
 if (globalThis.OffscreenCanvas !== SoftwareCanvas) throw Error('Another OffscreenCanvas is installed: the pet pictures draw only with the software canvas.');
}

// The box of the pixels that are not transparent ({left, top, right, bottom}, right and bottom excluded), or null.
export function opaqueBounds(data, width, height) {
 let left = width, top = height, right = 0, bottom = 0;
 for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
  if (!data[(y * width + x) * 4 + 3]) continue;
  if (x < left) left = x;
  if (x >= right) right = x + 1;
  if (y < top) top = y;
  bottom = y + 1;
 }
 return right ? { left, top, right, bottom } : null;
}

export function cropRgba(data, width, { left, top, right, bottom }) {
 const w = right - left, out = new Uint8ClampedArray(w * (bottom - top) * 4);
 for (let y = top; y < bottom; y++) out.set(data.subarray((y * width + left) * 4, (y * width + right) * 4), (y - top) * w * 4);
 return out;
}

// The enlargement of a picture for a chat: the smallest whole factor that makes its longer side at least `target`
// pixels, at most `max`; every pixel becomes a square of that many (nearest neighbour), so the game's pixels stay.
export function enlargementFactor(width, height, { target = 320, max = 4 } = {}) {
 return Math.min(max, Math.max(1, Math.ceil(target / Math.max(width, height))));
}

export function enlargeRgba(data, width, height, factor) {
 if (!Number.isInteger(factor) || factor < 1) throw RangeError('An enlargement is a whole factor of 1 or more.');
 if (factor === 1) return data.slice();
 const w = width * factor, out = new Uint8ClampedArray(w * height * factor * 4);
 for (let y = 0; y < height; y++) {
  const row = new Uint8ClampedArray(w * 4);
  for (let x = 0; x < width; x++) for (let k = 0; k < factor; k++) row.set(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4), (x * factor + k) * 4);
  for (let k = 0; k < factor; k++) out.set(row, (y * factor + k) * w * 4);
 }
 return out;
}

// The colours of the pixels that are not transparent, as 0xRRGGBB numbers.
export function opaqueColours(frames) {
 const colours = new Set();
 for (const data of frames) for (let at = 0; at < data.length; at += 4) if (data[at + 3]) colours.add(data[at] << 16 | data[at + 1] << 8 | data[at + 2]);
 return colours;
}

// Whether every pixel is either transparent or opaque (a GIF keeps nothing in between).
export function binaryAlpha(frames) {
 for (const data of frames) for (let at = 3; at < data.length; at += 4) if (data[at] !== 0 && data[at] !== 255) return false;
 return true;
}
