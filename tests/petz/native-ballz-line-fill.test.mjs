// The line pixel stage (web/petz/native-ballz-line-fill.js) against the per-row
// loop it takes rows from. The surface line routine 4684a0 in the Ballz drawing
// kernel (web/petz/native-ballz-draw-kernel.js) collects the rows of a line and
// draws them with drawNativeLineRows. This test loads the kernel twice from its
// source: as it is, and with the stage switched off, so that every row takes the
// per-row code. Both copies count the stage's draws. On identical seeded heaps
// they must give the same outcome or error, pixels, bytes of every allocation
// and automatic frame, random draws, and world reads, writes and calls in order:
// - single lines whose world logs every property read and write, over palettes
//   republished between reads, absent (the palette service), failing or not
//   usable by the stage, rows outside the pixels or the texture, short, medium
//   and packed texture spans, zero and overlapping strides, scan rows that the
//   world replaces, aliased and shared storage, and a line drawn from inside a
//   palette read;
// - seeded surface lines and Ballz lines (45a570) over random pens, surfaces,
//   textures and palettes;
// - seeded Ballz drawn through the coordinator (native-ballz-drawing.js) over
//   poses, ball sizes, clip rectangles, surface sizes and palettes, with faults
//   at the shell, texture lock and stack calls.
// The Ballz here are synthetic. A check over every stock breed and clothes
// resource needs the imported originals (resources/petz, absent from an
// asset-free checkout) and the project Python, as the built-pet fixture
// (native-built-pet-fixture.js) has them, to build a pet of each breed through
// the port's adoption. Each pet's world would then be drawn once over each copy
// of the kernel, over its animations and dressed in each clothes resource, with
// the world's coordinator loading the switched copy through a module hook. That
// check is not written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNativeRuntimeMemory, nativeRuntimeMemoryFor, nativeRuntimeSpan } from '../../web/shared/native-runtime-memory.js';
import { createNativeLineScanlines } from '../../web/petz/native-line-scanlines.js';
import { createNativeScreenSurface } from '../../web/petz/native-screen-surface.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWorldRendererSurfaces } from '../../web/petz/native-world-renderer-surfaces.js';
import { createBrowserSurfacePlatform } from '../../web/petz/browser-surface-platform.js';
import { prepareNativeBallzStorage, nativeBallzFrameStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE } from '../../web/petz/native-texture-ownership.js';
import { createNativeTextureImages, createNativeTextureDataStorage } from '../../web/petz/native-texture-images.js';
import { createNativeRawMemory } from '../../web/petz/native-raw-memory.js';

const web = new URL('../../web/petz/', import.meta.url);
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const absolute = source => source.replace(/from '(\.\.?\/[^']+)'/g, (_, file) => `from '${new URL(file, web).href}'`);
const KERNEL = absolute(readFileSync(new URL('native-ballz-draw-kernel.js', web), 'utf8'));
const COORDINATOR = readFileSync(new URL('native-ballz-drawing.js', web), 'utf8');
// A copy of the kernel with its line routines exported and the stage's draws
// counted (draws, rows, the most rows in one draw), and a coordinator over it.
// In the switched copy no line has a job, so every row takes the per-row code.
async function copy(staged) {
  let source = KERNEL.replace('import {drawNativeLineRows} from', 'import {drawNativeLineRows as drawStagedRows} from');
  assert.notEqual(source, KERNEL, 'the pixel stage import');
  if (!staged) {
    const switched = source.replace('const job=steady?lineJob(', 'const job=false?lineJob(');
    assert.notEqual(switched, source, 'the pixel stage switch');
    source = switched;
  }
  source += `
export {line,surface};
export const stage={draws:0,rows:0,most:0};
function drawNativeLineRows(job,selective,shift){stage.draws++;stage.rows+=job.count;stage.most=Math.max(stage.most,job.count);drawStagedRows(job,selective,shift);}
`;
  const url = moduleUrl(source), kernel = await import(url);
  const { createNativeBallzDrawing } = await import(moduleUrl(COORDINATOR.replace(/from '(\.\.?\/[^']+)'/g,
    (_, file) => `from '${file === './native-ballz-draw-kernel.js' ? url : new URL(file, web).href}'`)));
  return { kernel, stage: kernel.stage, createDrawing: createNativeBallzDrawing };
}
const STAGED = await copy(true), PER_ROW = await copy(false);

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const between = (random, low, high) => low + Math.floor(random() * (high - low + 1));
const d = (p, o, v) => new DataView(p.buffer, p.byteOffset, p.byteLength).setInt32(o, v, true);
const SURFACE = Object.freeze({ address: 0x5aa34c }), TEXTURE = Object.freeze({ address: 0x5ab550 }), OTHER = Object.freeze({ address: 0x5a0000 });
// Texels with runs of one index and stretches of varied ones, some below 10.
const pattern = b => { for (let i = 0; i < b.length; i++) b[i] = (i >> 6) % 3 === 0 ? 17 : (Math.imul(i, 37) + (i >> 8)) & 255; return b; };

// The single-line world of the seventeenth speed pass test
// (native-ballz-line-seventeenth-fast.test.mjs), with large surfaces and
// textures and the palettes of kindOf. Its world logs every property read and
// write, and its callbacks log their calls. kind.large: surfaces and textures up
// to about 400 pixels wide. kind.short: pixels shorter than the surface.
// kind.replace: a texture lock replaces the heap's view method. kind.fixed: no
// random hooks.
function scene(seed, kind = {}) {
  const random = rng(seed), int = (a, b) => between(random, a, b), chance = p => random() < p, large = kind.large === true;
  const log = [], allocations = [], stacks = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n).fill(int(0, 255)); if (n <= 0x8000) for (let i = 0; i < n; i++) b[i] = int(0, 255); allocations.push(b); return b; } });
  const alloc = heap.hostServices.allocateNativePetConstruction;
  const fill = p => { for (let i = 0; i < p.length; i++) p[i] = int(0, 255); return p; };
  const world = { ...heap.hostServices, global663328: alloc(96), global663388: fill(alloc(256)), global662cd8: fill(alloc(1024)) };
  let draws = 0; world.nextRandom = () => (Math.imul(++draws, 0x9e3779b1) >>> 17) & 32767;
  createNativeScreenSurface(world).constructGlobals(world.global663328);
  createNativeLineScanlines(world).constructGlobals(alloc(12), alloc(96));
  const frame = n => { const b = new Uint8Array(n).fill(int(0, 255)); stacks.push(b); return b; };
  world.getNativeSurfaceLineStackBytes = n => frame(n);
  world.getNativeBallzLineDrawingStackBytes = n => frame(n);
  const shell = alloc(16); shell[4] = chance(0.08) ? 1 : 0; shell[5] = chance(0.05) ? 1 : 0; world.getShell = () => shell;
  // A surface: table +0, origin +c/+10, size +14/+18, stride +1c, pixels +94.
  // A fifth of the strides overlap rows or are zero.
  const surface = (table, size) => {
    const s = alloc(size), w = large ? int(150, 400) : int(20, 70), h = large ? int(10, 60) : int(20, 70), r = random();
    const stride = r < 0.8 ? w * 3 + int(0, 3) : r < 0.93 ? int(1, w * 3 - 1) : 0, bytes = Math.max(stride, w * 3) * h + 64;
    if (size >= 0x98) { heap.writePointer(s, 0, table); heap.writePointer(s, 0x94, alloc(kind.short ? int(1, bytes) : bytes)); }
    d(s, 0xc, int(-4, 4)); d(s, 0x10, int(-4, 4)); d(s, 0x14, w); d(s, 0x18, h); d(s, 0x1c, stride);
    return s;
  };
  // A texture: table +0, rectangle +4..+10, stride +14, recolor fields +11c..+140.
  const texture = () => {
    const wide = large && chance(0.7), t = alloc(chance(0.1) ? 0x60 : 0x150), w = wide ? int(150, 420) : int(4, 90), h = wide ? int(4, 40) : int(4, 90);
    if (t.length >= 0xa0) heap.writePointer(t, 0, chance(0.9) ? TEXTURE : chance(0.5) ? SURFACE : OTHER);
    d(t, 4, int(-2, 2)); d(t, 8, int(-2, 2)); d(t, 0xc, w); d(t, 0x10, h); d(t, 0x14, int(w, w + 8));
    if (t.length >= 0x144) { t[0x11c] = int(0, 1); d(t, 0x120, int(-1, 3)); d(t, 0x13c, int(0, 9)); d(t, 0x140, int(-1, 8)); }
    return t;
  };
  let replaced = false;
  const callback = name => (...args) => {
    log.push(`${name}(${args.map(a => typeof a === 'number' ? a : a === null ? 'null' : typeof a).join(',')})`);
    if (name === 'textures.invoke' && args[2] === 4 && kind.replace && !replaced) { replaced = true; const bind = heap.bindView; heap.bindView = (...a) => { log.push('bindView'); return bind(...a); }; }
    const slot = args[2];
    if (slot === 4) { const b = alloc(large ? int(8000, 60000) : int(4000, 30000)); return b.length > 0x8000 ? pattern(b) : b; }
    if (slot === 0x10) return large ? int(150, 430) : int(30, 300);
    if (slot === 0xc) { const out = args[3]; if (out && typeof out === 'object') { out.field0 = int(-3, 3); out.field4 = int(-3, 3); out.field8 = large ? int(150, 420) : int(10, 90); out.fieldc = large ? int(10, 60) : int(10, 90); return out; } return null; }
    return undefined;
  };
  if (kind.fixed) world.invokeNativeSurfaceLineVirtual = callback('invokeNativeSurfaceLineVirtual');
  else {
    if (chance(0.1)) world.invokeNativeSurfaceLineVirtual = callback('invokeNativeSurfaceLineVirtual');
    else world.invokeNativeSurfaceLineVirtual = (...a) => { const v = callback('invokeNativeSurfaceLineVirtual')(...a); return a[2] === 0xc && chance(0.5) ? a[3] : v; };
    if (chance(0.15)) world.invokeNativeTextureSurfaceVirtual = callback('invokeNativeTextureSurfaceVirtual');
    if (chance(0.05)) world.drawNativeSurfacePolygon43f670 = callback('drawNativeSurfacePolygon43f670');
    if (chance(0.05)) world.recolorNativeBallzLineTexture492360 = callback('recolorNativeBallzLineTexture492360');
    if (chance(0.03)) world.drawNativeSurfaceLine4684a0 = callback('drawNativeSurfaceLine4684a0');
  }
  const logged = new Proxy(world, {
    get(t, k, rec) { if (typeof k === 'string') log.push(`get ${k}`); return Reflect.get(t, k, rec); },
    set(t, k, v, rec) { log.push(`set ${String(k)}`); return Reflect.set(t, k, v, rec); },
  });
  const K = { world: logged, memory: heap, methods: [heap.bytes, heap.createByteAccess, heap.readPointer, heap.writePointer, heap.bindView], spans: new Map(),
    textures: { invoke: callback('textures.invoke') }, lineDrawing: null, surfaceLine: null, scan: null };
  // The line pen at +4 of a 64-byte line frame, its texture pointer slot at +14.
  // In a large scene two lines in five are within a row of horizontal.
  const pen = raw => {
    const s = (o, v) => d(raw, 4 + o, v), x = large ? 410 : 80, y = large ? 70 : 80;
    s(0, chance(0.9) ? 0 : int(1, 3)); s(4, int(0, 255)); s(8, chance(0.3) ? -1 : int(0, 255)); s(0xc, int(-2, 12));
    heap.writePointer(raw, 0x14, chance(0.45) ? texture() : null); s(0x14, int(-3, 3)); raw[4 + 0x18] = int(0, 1);
    const y1 = int(-10, y); s(0x1c, int(-10, x)); s(0x20, y1); s(0x24, int(-10, x)); s(0x28, large && chance(0.4) ? y1 + int(-1, 1) : int(-10, y));
    s(0x2c, int(1, 9)); s(0x30, int(1, 9)); s(0x34, chance(0.3) ? -1 : int(0, 255)); s(0x38, [-1, 0, 1, 1, 2][int(0, 4)]);
  };
  // The palette 662cd8 as kindOf names it. every: the read that publishes the
  // other owner. failAt: the palette service call that throws.
  const publish = (palette, pixels, every = 3, failAt = palette === 'failing' ? int(1, 12) : 0) => {
    const first = world.global662cd8;
    if (palette === 'republished') { const other = fill(alloc(1024)); let reads = 0; Object.defineProperty(world, 'global662cd8', { configurable: true, enumerable: true, get: () => (++reads % every === 0 ? other : first) }); }
    else if (palette === 'service' || palette === 'failing') {
      delete world.global662cd8; let calls = 0;
      world.getNativeBitmapDibPalette = () => { log.push('palette service'); if (++calls === failAt) throw new RangeError('palette service failed'); return first; };
    }
    else if (palette === 'short') world.global662cd8 = fill(alloc(int(64, 1020)));
    else if (palette === 'alias' && pixels) world.global662cd8 = pixels;
    else if (palette === 'shared') { const shared = new Uint8Array(new SharedArrayBuffer(1024)); for (let i = 0; i < shared.length; i++) shared[i] = int(0, 255); world.global662cd8 = heap.registerStackStorage(shared); }
    return first;
  };
  return { random, int, chance, log, heap, alloc, world, K, surface, texture, pen, publish, stacks, allocations, draws: () => draws };
}
const fnv = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return (h >>> 0).toString(16) + ':' + b.length; };
// A frame's state after the call: live, or gone (released, or a kernel frame
// that was never registered, both of which refuse access).
const GONE = new Set(['Native runtime memory requires allocation that has not been freed.', 'Native runtime memory requires owned allocation.']);
function snapshot(sc) {
  const read = f => { try { return f(); } catch (error) { return error.message; } };
  const frame = s => { const state = read(() => (sc.heap.bytes(s), 'live')); return GONE.has(state) ? 'gone' : state; };
  return JSON.stringify([sc.draws(), sc.stacks.map(s => fnv(s) + frame(s)), sc.allocations.map(fnv),
    read(() => [sc.world.global66348c, sc.world.global663490, sc.world.global665620])]);
}

// A pen at +4 of a 64-byte line frame: these fields over a solid mode 0 line of
// width 5 in colour 14 from (2,3) to (30,15).
function setPen(raw, fields) {
  const pen = { type: 0, fill: 14, left: -1, right: -1, thickness: 0, shift: 0, selective: 0, from: [2, 3], to: [30, 15], widths: [5, 5], mode: 0, ...fields };
  const s = (o, v) => d(raw, 4 + o, v);
  s(0, pen.type); s(4, pen.fill); s(8, pen.left); s(0xc, pen.thickness); s(0x14, pen.shift); raw[4 + 0x18] = pen.selective;
  s(0x1c, pen.from[0]); s(0x20, pen.from[1]); s(0x24, pen.to[0]); s(0x28, pen.to[1]); s(0x2c, pen.widths[0]); s(0x30, pen.widths[1]); s(0x34, pen.right); s(0x38, pen.mode);
}
// A 24-bit surface record (SURFACE table) over pixels, at origin 0,0.
function surfaceAt(heap, s, pixels, width, height, stride) {
  heap.writePointer(s, 0, SURFACE); heap.writePointer(s, 0x94, pixels);
  for (const [offset, value] of [[0xc, 0], [0x10, 0], [0x14, width], [0x18, height], [0x1c, stride]]) d(s, offset, value);
  return s;
}
// One line through 4684a0 of a copy of the kernel, in a scene without random
// hooks, where colours 14, 15 and 16 map to those palette indices. o names the
// surface (width, height, stride, pixelBytes, sharedPixels), the pen fields
// (pen), a texture ({width, height, stride, bytes}, whose lock returns a
// patterned bitmap, or with alias the pixels), the palette (palette, every,
// failAt), scan rows that the world hands the row loop (rows) or keeps in the
// pixels' buffer (rowsInPixels), and the palette read on which a second line is
// drawn into another surface (nested).
function drawLine(copy, o) {
  const sc = scene(3, { fixed: true }), { heap, alloc, world, log } = sc;
  const width = o.width ?? 40, height = o.height ?? 24, stride = o.stride ?? width * 3;
  const bytes = o.pixelBytes ?? Math.max(stride, width * 3) * height + 512;
  const pixels = o.sharedPixels ? heap.registerStackStorage(new Uint8Array(new SharedArrayBuffer(bytes))) : alloc(bytes);
  const destination = surfaceAt(heap, alloc(0xac), pixels, width, height, stride);
  for (const color of [14, 15, 16]) world.global663388[color] = color;
  const raw = new Uint8Array(0x40); heap.registerStackStorage(raw); setPen(raw, o.pen);
  sc.K.Z = nativeRuntimeSpan(destination);
  if (o.texture) {
    const { width: w, height: h, stride: ts = w, bytes: size = ts * h, alias } = o.texture, t = alloc(0x150);
    heap.writePointer(t, 0, TEXTURE); d(t, 4, 0); d(t, 8, 0); d(t, 0xc, w); d(t, 0x10, h); d(t, 0x14, ts);
    const bitmap = alias ? pixels : pattern(alloc(size));
    sc.K.textures = { invoke: (value, table, slot) => { log.push(`texture slot ${slot}`); return slot === 4 ? bitmap : undefined; } };
    heap.writePointer(raw, 0x14, t);
  }
  const colors = sc.publish(o.palette, pixels, o.every, o.failAt);
  if (o.rowsInPixels) { world.global663488 = pixels; world.global66348c = world.global663490 = pixels.length >> 3; }
  if (o.rows) {
    const crafted = alloc(o.rows.length * 8), map = world.global663388, scan = Object.getOwnPropertyDescriptor(world, 'global663488');
    o.rows.forEach(([start, end], i) => { d(crafted, i * 8, start); d(crafted, i * 8 + 4, end); });
    // The colour map is first read after the raster, before the row loop takes the rows.
    let mapped = false;
    Object.defineProperty(world, 'global663388', { configurable: true, enumerable: true, get: () => { mapped = true; return map; } });
    Object.defineProperty(world, 'global663488', { configurable: true, enumerable: true, get: () => mapped ? crafted : scan.get(), set: value => scan.set(value) });
  }
  let nested = null;
  if (o.nested) {
    nested = alloc(120 * 24 + 512);
    const other = surfaceAt(heap, alloc(0xac), nested, 40, 24, 120), inner = new Uint8Array(0x40);
    heap.registerStackStorage(inner); setPen(inner, { from: [4, 20], to: [36, 2], widths: [3, 7], left: 15, right: 16 });
    let reads = 0;
    Object.defineProperty(world, 'global662cd8', { configurable: true, enumerable: true, get: () => { if (++reads === o.nested) copy.kernel.surface(sc.K, other, inner, nativeRuntimeSpan(inner)); return colors; } });
  }
  let outcome = 'ok';
  try { copy.kernel.surface(sc.K, destination, raw, nativeRuntimeSpan(raw)); } catch (error) { outcome = String(error.message); }
  return { outcome, pixels: new Uint8Array(pixels), nested: nested && new Uint8Array(nested), log, state: snapshot(sc) };
}
// A texture 400 texels wide and 20 high: the lines below that use it fit it.
const WIDE = Object.freeze({ width: 400, height: 20, stride: 400 });
// Scan rows that the world hands the row loop: spans, empty rows, rows of one
// and two pixels, rows that start left of the polygon or run past the surface's
// width, and at index 1 (the second-last row taken) a row whose pixel count
// wraps to 0.
const CRAFTED = Array.from({ length: 64 }, (_, i) => i === 1 ? [-0x80000000, 0x7fffffff] : [[5, 20], [10, 9], [12, 3], [7, 7], [7, 8], [-3, 6], [0, 39], [35, 60], [6, 9]][i % 9]);
// [name, options, what the stage does with the line's rows]
const CASES = [
  ['a solid row in the fill colour', {}, 'draws'],
  ['bordered rows', { pen: { left: 15, right: 16 } }, 'draws'],
  ['rows of one and two pixels', { pen: { from: [20, 2], to: [21, 21], widths: [1, 1], left: 15, right: 16 } }, 'draws'],
  ['mode -1 rows', { pen: { mode: -1, left: 15, right: 16 } }, 'draws'],
  ['mode 1 rows and their outline edges', { pen: { mode: 1, thickness: 2, left: 15, right: 16 } }, 'draws'],
  ['a thick, fuzzy, tapered line', { pen: { thickness: 7, widths: [9, 3], left: 15, right: 16 } }, 'draws'],
  ['a tall line whose rows outgrow the first row record', { height: 140, pen: { from: [8, 2], to: [30, 136], widths: [9, 9] } }, 'draws'],
  ['short texture spans', { texture: WIDE, pen: { from: [20, 10], to: [34, 10] } }, 'draws'],
  ['medium texture spans, selective and shifted', { width: 400, texture: WIDE, pen: { from: [20, 10], to: [140, 12], selective: 1, shift: 3 } }, 'draws'],
  ['packed texture spans, shifted', { width: 400, texture: WIDE, pen: { from: [20, 10], to: [380, 10], shift: -2 } }, 'draws'],
  ['packed texture spans between border colours, selective', { width: 400, texture: WIDE, pen: { from: [20, 10], to: [380, 11], left: 15, right: 16, selective: 1, shift: 250 } }, 'draws'],
  ['long solid spans', { width: 400, pen: { from: [20, 10], to: [380, 10], left: 15 } }, 'draws'],
  ['a zero stride: every row on the same pixels', { stride: 0, pen: { left: 15, right: 16 } }, 'draws'],
  ['an overlapping stride', { stride: 61, pen: { left: 15, right: 16 } }, 'draws'],
  ['a palette republished on every other read', { palette: 'republished', every: 2, pen: { left: 15 } }, 'one row a draw'],
  ['a palette republished on every third read, textured', { palette: 'republished', every: 3, width: 400, texture: WIDE, pen: { from: [20, 4], to: [200, 16] } }, 'draws'],
  ['an absent palette, from the palette service', { palette: 'service', pen: { left: 15, right: 16 } }, 'one row a draw'],
  ['a palette service that fails in the middle of a line', { palette: 'failing', failAt: 5, pen: { left: 15, right: 16 } }, 'one row a draw'],
  ['rows past the end of the pixels', { pixelBytes: 120 * 14, pen: { from: [2, 3], to: [30, 20], left: 15 } }, 'draws'],
  ['texels past the end of the texture', { width: 400, texture: { ...WIDE, bytes: 2819 + 2 * 400 + 200 }, pen: { from: [20, 10], to: [380, 10] } }, 'draws'],
  ['scan rows that the world replaces', { rows: CRAFTED, pen: { left: 15, right: 16 } }, 'draws'],
  ['scan rows that the world replaces, textured', { rows: CRAFTED, texture: WIDE, pen: { left: 15, right: 16 } }, 'draws'],
  ['a line drawn into another surface from inside a palette read', { nested: 4, pen: { left: 15, right: 16 } }, 'draws'],
  ['a palette under 1,024 bytes', { palette: 'short', pen: { left: 15 } }, 'declines'],
  ["a palette in the pixels' buffer", { palette: 'alias', pen: { left: 15 } }, 'declines'],
  ['a shared palette', { palette: 'shared' }, 'declines'],
  ['shared pixels', { sharedPixels: true, pen: { left: 15, right: 16 } }, 'declines'],
  ["a texture in the pixels' buffer", { pixelBytes: 8000, texture: { ...WIDE, alias: true } }, 'declines'],
  ["scan rows in the pixels' buffer", { rowsInPixels: true, pen: { left: 15, right: 16 } }, 'declines'],
];
for (const [name, options, stage] of CASES) {
  test(`a line draws the same with and without the pixel stage: ${name}`, () => {
    const { draws, rows } = STAGED.stage; STAGED.stage.most = 0;
    const staged = drawLine(STAGED, options), drawn = STAGED.stage.rows - rows;
    assert.deepEqual(staged, drawLine(PER_ROW, options));
    assert.equal(PER_ROW.stage.draws, 0, 'the switched copy draws no rows through the stage');
    if (stage === 'declines') assert.equal(STAGED.stage.draws, draws, 'the stage takes no row of this line');
    else assert.ok(drawn > 0, 'the stage draws rows of this line');
    if (stage === 'one row a draw') assert.equal(STAGED.stage.most, 1, 'each palette reacquisition draws the row before it');
  });
}

// The conditions of a seeded line: about one scene in three is large, one in
// twenty has short pixels, one in seven has a texture lock that replaces the
// heap's view method, and the palette is published as a value (most),
// republished on every third read, absent (the palette service, which can fail),
// under 1,024 bytes, in the pixels' buffer or shared.
function kindOf(seed) {
  const random = rng(Math.imul(seed, 0x9e3779b1) ^ 0x5bd1e995), p = random();
  return { replace: seed % 7 === 0, large: random() < 0.35, short: random() < 0.05,
    palette: p < 0.62 ? 'plain' : p < 0.74 ? 'republished' : p < 0.84 ? 'service' : p < 0.9 ? 'failing' : p < 0.94 ? 'short' : p < 0.97 ? 'alias' : 'shared' };
}
const randomDestination = sc => { const r = sc.random(); return sc.surface(r < 0.8 ? SURFACE : r < 0.9 ? OTHER : TEXTURE, r > 0.97 ? 0x40 : 0xac); };
const pixelsOf = (sc, destination) => destination.length >= 0x98 ? sc.heap.readPointer(destination, 0x94) : null;
function runSurface(copy, seed) {
  const kind = kindOf(seed), sc = scene(seed, kind), destination = randomDestination(sc);
  sc.publish(kind.palette, pixelsOf(sc, destination));
  const raw = new Uint8Array(0x40).fill(sc.int(0, 255)); sc.stacks.push(raw); sc.heap.registerStackStorage(raw); sc.pen(raw);
  if (sc.chance(0.03)) sc.heap.releaseStackStorage(raw);
  if (sc.chance(0.03)) delete sc.world.global663388;
  let outcome = 'ok';
  try { const L = nativeRuntimeSpan(raw) ?? { life: { freed: true } }; copy.kernel.surface(sc.K, destination, raw, L); } catch (error) { outcome = String(error.message); }
  return { outcome, out: [outcome, sc.log.join(';'), snapshot(sc)] };
}
// 45a570 needs the coordinator context: the Ballz (model +184, textures +10dc,
// base +150, bytes +9c8/+78e9), the model's line rows +37d4, its frame's radii
// +144 and points (+544), and the coordinator's offset at +1c of its frame.
function runLine(copy, seed) {
  const kind = kindOf(seed), sc = scene(seed, kind), { int, chance, heap, alloc } = sc, destination = randomDestination(sc), reach = kind.large ? 400 : 60;
  sc.publish(kind.palette, pixelsOf(sc, destination));
  const ballz = alloc(0xb220), model = alloc(0xd900), textures = alloc(64), points = alloc(400), frame = alloc(0x600), coordinator = new Uint8Array(0x294).fill(int(0, 255));
  heap.registerStackStorage(coordinator); sc.stacks.push(coordinator);
  heap.writePointer(ballz, 0x184, model); heap.writePointer(ballz, 0x10dc, textures); d(ballz, 0x150, int(4, 12)); ballz[0x9c8] = chance(0.05) ? 1 : 0;
  for (let i = 0; i < 16; i++) { heap.writePointer(textures, i * 4, chance(0.6) ? sc.texture() : null); ballz[0x78e9 + i] = chance(0.15) ? 1 : 0; model[0x35cc + i] = chance(0.06) ? 1 : 0;
    new DataView(frame.buffer, frame.byteOffset).setInt16(0x144 + i * 2, chance(0.08) ? 0 : int(1, 20), true);
    new DataView(points.buffer, points.byteOffset).setInt16(i * 10, int(0, reach), true); new DataView(points.buffer, points.byteOffset).setInt16(i * 10 + 2, int(0, 60), true);
    d(model, 0xd7d4 + i * 4, int(0, 200)); }
  heap.writePointer(frame, 0x544, points); d(model, 0x3228, chance(0.9) ? 0 : int(1, 3));
  const index = int(0, 15), row = index * 40 + 0x37d4;
  d(model, row, int(0, 15)); d(model, row + 4, int(0, 15)); d(model, row + 8, int(-2, 9)); d(model, row + 0xc, int(0, 120)); d(model, row + 0x10, int(0, 120));
  d(model, row + 0x14, chance(0.2) ? -1 : chance(0.2) ? -2 : int(0, 200)); d(model, row + 0x18, chance(0.3) ? -1 : int(0, 255)); d(model, row + 0x1c, chance(0.3) ? -1 : int(0, 255)); d(model, row + 0x20, [-1, 0, 1, 1, 2][int(0, 4)]);
  d(coordinator, 0x1c, int(-5, 5)); d(coordinator, 0x20, int(-5, 5));
  const K = Object.assign(sc.K, { ballz, Z: nativeRuntimeSpan(ballz), S: nativeRuntimeSpan(coordinator), active: new Int32Array(16).map(() => chance(0.1) ? 0 : 1), shade: new Int32Array(16).map(() => int(-6, 6)), frame, frameDirect: true });
  let outcome = 'ok';
  try { copy.kernel.line(K, { destination, frame, offset: null }, index); } catch (error) { outcome = String(error.message); }
  return { outcome, out: [outcome, sc.log.join(';'), snapshot(sc)] };
}
for (const [name, run, seeds, least] of [['surface line (4684a0)', runSurface, 2000, 200], ['Ballz line (45a570)', runLine, 800, 1]]) {
  test(`a ${name} draws the same with and without the pixel stage over ${seeds} seeded heaps`, context => {
    const outcomes = new Map(); let staged = 0;
    for (let seed = 1; seed <= seeds; seed++) {
      const rows = STAGED.stage.rows, before = run(PER_ROW, seed), after = run(STAGED, seed);
      assert.deepEqual(after.out, before.out, `seed ${seed}`);
      if (STAGED.stage.rows > rows) staged++;
      outcomes.set(after.outcome, (outcomes.get(after.outcome) ?? 0) + 1);
    }
    assert.equal(PER_ROW.stage.draws, 0, 'the switched copy draws no rows through the stage');
    context.diagnostic(JSON.stringify({ staged, outcomes: [...outcomes] }));
    assert.ok(staged >= least, `${staged} seeds drew rows through the stage`);
    assert.ok((outcomes.get('ok') ?? 0) > seeds / 3 && outcomes.size >= 3, JSON.stringify([...outcomes]));
  });
}

// Seeded Ballz drawn through each coordinator, in the world of the kernel test
// (native-ballz-draw-kernel.test.mjs): its fixture and scene over a surface of
// W x H pixels, with the palette 662cd8 published as one value ('plain'),
// republished with another owner on every third read ('republished'), or absent,
// so that every reader calls the palette service, which can fail at a chosen
// call ('service'). The palette's reads and service calls are counted.
const BALL_COUNT = 12, LINE_ROWS = 8;
function ballzFixture(createDrawing, W, H, palette) {
  const random = rng(0x5eed), heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), platform = createBrowserSurfacePlatform(heap);
  const alloc = n => heap.hostServices.allocateNativePetConstruction(n), info = alloc(1064); info.fill(0);
  const header = new DataView(info.buffer, info.byteOffset, info.length); header.setUint32(0, 40, true); header.setUint16(12, 1, true);
  const stacks = [], calls = [], f = { heap, alloc, stacks, calls, inject: null, at: null, W, H, paletteReads: 0, paletteCalls: 0, paletteFault: 0 };
  const world = { ...heap.hostServices, ...platform.hostServices, global662cb0: info, global6626b4: platform.createDisplayContext(), getShlGlobals: () => null };
  for (const name of ['BallzDrawing', 'BallzLineDrawing', 'SurfaceLine', 'BallzPen', 'BallzPaint', 'BallzWhiskers', 'WhiskerLine', 'BallzIris', 'BallzClip', 'BallzDrawOrder', 'FilledCircle', 'ThinCircle', 'ThickCircle', 'ClippedCircle', 'CircleTexture', 'HighlightCircle', 'SurfaceBlit'])
    world[`getNative${name}StackBytes`] = n => { const raw = new Uint8Array(n).fill(0xa5); stacks.push(raw); if (f.at === 'stack' && stacks.length === f.nth) f.fire(); return raw; };
  // The surface platform reads the shell's +298 depth while surfaces are built.
  world.getShell = () => { if (f.at === 'shell' && ++f.shells === f.nth) f.fire(); return f.shell ?? { field298: 24 }; };
  const surfaces = createNativeWorldRendererSurfaces(world), s = surfaces.constructSurface(alloc(0xac));
  surfaces.initializeSurface(s, { field0: 0, field4: 0, field8: W, fieldc: H }, 24, 0, 1, 1);
  world.global663328 = alloc(96); world.global663530 = alloc(8385); world.global66561c = 0;
  let draws = 0; world.nextRandom = () => (Math.imul(++draws, 0x9e3779b1) >>> 17) & 32767; f.draws = () => draws;
  const screen = createNativeScreenSurface(world); screen.constructGlobals(world.global663328); screen.initializeNativeScreenSurface464790(s);
  createNativeLineScanlines(world).constructGlobals(alloc(12), alloc(96));
  world.global663388 = Uint8Array.from({ length: 256 }, () => random() * 256 | 0);
  let colors = Uint8Array.from({ length: 1024 }, () => random() * 256 | 0);
  const other = Uint8Array.from({ length: 1024 }, () => random() * 256 | 0);
  if (palette === 'service') world.getNativeBitmapDibPalette = () => { if (++f.paletteCalls === f.paletteFault) throw new RangeError('palette service failed'); return colors; };
  else Object.defineProperty(world, 'global662cd8', { configurable: true, enumerable: true, get: () => ++f.paletteReads % 3 === 0 && palette === 'republished' ? other : colors, set: value => { colors = value; } });
  const pixels = s.field94; for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256 | 0;
  world.drawNativeSurfacePolygon43f670 = (surface, polygon, a, b) => { calls.push(['polygon', [...heap.bytes(polygon)], a, b]); };
  world.drawNativeSurfaceEllipse43f8e0 = (surface, rect, a, b) => { calls.push(['ellipse', [...heap.bytes(rect)], a, b]); };
  const lock = world.globalLock; world.globalLock = handle => { if (f.at === 'lock' && ++f.locks === f.nth) f.fire(); if (f.nullLock) { f.nullLock = false; return null; } return lock(handle); };
  world.reportRawMemoryDiagnostic = (...args) => { calls.push(['diagnostic', ...args]); };
  world.getNativeBallzDrawingCartesian = () => f.frame;
  world.invokeNativeBallzDrawingVirtual = (actor, value, table, slot, destination, part) => { calls.push(['virtual', table.address, slot, part]); };
  f.fire = () => { const fault = f.inject; f.inject = null; fault?.(f); };
  Object.assign(f, { world, s, pixels, surface: s, api: createDrawing(world), methods: { bytes: heap.bytes, readPointer: heap.readPointer, writePointer: heap.writePointer }, images: createNativeTextureImages(world), raw: createNativeRawMemory(world) });
  return f;
}
const record = (f, n, at = 0, size = n) => { const raw = f.alloc(size); raw.fill(0); return createNativeHeapRecordViews(f.heap, raw).record(at, n); };
const put = (f, p, o, v, size = 4) => { const a = f.heap.bytes(p), view = new DataView(a.buffer, a.byteOffset, a.length); if (size === 4) view.setInt32(o, v, true); else if (size === 2) view.setInt16(o, v, true); else view.setUint8(o, v); };
// A real XTexture (5ab550) over a 32x32 source, locked through its variants.
function ballzTexture(f, random) {
  const raw = f.alloc(0x144); raw.fill(0); const t = createNativeTextureStorage(raw); t.field0 = NATIVE_TEXTURE_VTABLE; t.fieldc = 32; t.field10 = 32; t.field14 = 32; t.field120 = between(random, -1, 3); t.field11c = random() < 0.5 ? 1 : 0;
  const source = createNativeTextureDataStorage(f.alloc(0x184)); f.images.constructData(source, null, t.field4); t.field134 = source; source.field17c = between(random, 8, 32); source.field180 = between(random, 8, 32);
  f.raw.allocate(source.field134, 32 * 32, 2); const texels = f.raw.lock(source.field134, 0, 0); for (let i = 0; i < texels.length; i++) texels[i] = between(random, 0, 160); f.raw.unlock(source.field134);
  return raw;
}
function ballzScene(f, random) {
  const { heap, W, H } = f, int = (low, high) => between(random, low, high), count = int(2, BALL_COUNT), added = int(0, Math.min(3, BALL_COUNT - count)), total = count + added;
  const ballz = prepareNativeBallzStorage(heap, f.alloc(0xb220)); heap.bytes(ballz).fill(0);
  const model = record(f, 0x1e274, 0x20, 0x1e2a0), state = record(f, 0x134, 0x40, 0x200), retained = record(f, 0x20), shell = record(f, 8), textures = f.alloc(BALL_COUNT * 4); textures.fill(0);
  const frame = random() < 0.5 ? nativeBallzFrameStorage(f.alloc(0x550)) : record(f, 0x550), points = f.alloc(BALL_COUNT * 10);
  // A few textures shared by the balls, so variants are built once and locked again.
  const pool = Array.from({ length: int(1, 4) }, () => ballzTexture(f, random)), paints = [];
  heap.bytes(frame).fill(0); points.fill(0); heap.writePointer(frame, 0x544, points); if (!Object.hasOwn(frame, 'field544')) Object.defineProperty(frame, 'field544', { get: () => heap.readPointer(frame, 0x544) });
  heap.writePointer(state, 0xe4, retained); put(f, state, 0xe8, 0, 1); put(f, state, 0x78, random() < 0.2 ? int(1, 3) : 0);
  for (const o of [0x40, 0x44, 0x48, 0x4c, 0x54, 0x58, 0x5c]) put(f, state, o, int(-128, 128));
  put(f, shell, 4, random() < 0.1 ? 1 : 0, 1); put(f, shell, 5, random() < 0.1 ? 1 : 0, 1);
  ballz.field184 = model; ballz.field150 = count; ballz.field10c0 = added; ballz.field10dc = textures; put(f, ballz, 0x78e8, random() < 0.5 ? 1 : 0, 1); put(f, ballz, 0x9c8, random() < 0.05 ? 1 : 0, 1);
  for (let i = 0; i < total; i++) ballz.field9a20[i] = i;
  for (let i = 0; i < added; i++) ballz.field9cc[i] = int(-1, 2);
  put(f, model, 0x3224, 0); put(f, model, 0x3228, random() < 0.05 ? int(1, 3) : 0); put(f, model, 0x3230, int(0, 5));
  for (const o of [0x870, 0x874, 0x878, 0x880, 0x884, 0x888, 0x88c, 0x894, 0x8a0, 0x8a4, 0x8a8, 0x8ac]) put(f, model, o, -1);
  put(f, frame, 0, int(-4, 4), 2); put(f, frame, 2, int(-4, 4), 2); put(f, frame, 0x12c, int(0, 40));
  for (let i = 0; i < total; i++) {
    put(f, frame, 0x144 + i * 2, random() < 0.1 ? 0 : int(1, 14), 2); put(f, points, i * 10, int(4, W - 4), 2); put(f, points, i * 10 + 2, int(4, H - 4), 2); put(f, points, i * 10 + 4, int(-40, 40), 2);
    for (let k = 6; k < 9; k++) put(f, points, i * 10 + k, int(-128, 127), 1);
    put(f, model, 0x74 + i * 4, random() < 0.2 ? [8, 11, 12, 14][int(0, 3)] : 0); put(f, model, 0xd7d4 + i * 4, int(-2, 160)); put(f, model, 0xe7d4 + i * 4, int(-1, 255));
    put(f, model, 0x1da70 + i * 4, int(0, 4)); put(f, model, 0x1ca70 + i * 4, int(0, 4)); put(f, model, 0xefd4 + i * 4, [-1, -1, -1, 0, -2, 1, 3, -1][int(0, 7)]);
    put(f, model, 0x35cc + i, 0, 1); put(f, model, 0x8e0 + i * 20, random() < 0.5 ? 1 : 0, 1); ballz.fielda220[i] = int(-6, 6); put(f, ballz, 0x78e9 + i, random() < 0.3 ? 1 : 0, 1); put(f, ballz, 0x10f0 + i * 52, int(-300, 300)); put(f, ballz, 0x10f4 + i * 52, int(-300, 300));
    for (let j = 0; j < 9; j++) put(f, ballz, 0x10f8 + i * 52 + j * 4, (j % 4 === 0 ? 256 : 0) + int(-90, 90));
    if (random() < 0.7) heap.writePointer(textures, i * 4, pool[int(0, pool.length - 1)]);
    // PaintBall rows (474640/4748d0): direction, size, colour, texture and placement fields.
    if (random() < 0.3) { const rows = int(1, 3), storage = f.alloc(rows * 0x90); storage.fill(0);
      for (let r = 0; r < rows; r++) { const view = new DataView(storage.buffer, storage.byteOffset + r * 0x90, 0x90);
        for (let k = 0; k < 3; k++) view.setFloat64(k * 8, random() * 2 - 1, true);
        view.setInt32(0x18, int(10, 90), true); view.setInt32(0x1c, random() < 0.5 ? 0 : int(4, 30), true); view.setInt32(0x34, int(-1, 2), true); view.setInt32(0x38, int(0, 160), true);
        view.setInt32(0x3c, int(-120, 120), true); view.setInt32(0x40, int(-120, 120), true); view.setUint8(0x44, random() < 0.2 ? 1 : 0); view.setInt32(0x48, random() < 0.3 ? int(0, 14) : -1, true);
        view.setInt32(0x54, int(-1, 255), true); view.setInt32(0x58, int(0, 7), true); view.setInt32(0x68, [-1, -1, 1, 2][int(0, 3)], true); }
      heap.writePointer(model, 0x8e4 + i * 20, storage); put(f, model, 0x8e8 + i * 20, rows); paints.push(storage); }
    // Whiskers (458f00): line ids and their target balls and colours.
    if (random() < 0.2) { const n = int(1, 2); put(f, model, 0x100d4 + i * 12, n); for (let k = 0; k < n; k++) put(f, model, 0x100d8 + i * 12 + k, int(0, 3), 1); }
    const lines = random() < 0.6 ? int(1, 3) : 0; put(f, model, 0x87d4 + i * 40, lines); put(f, model, 0x87f8 + i * 40, random() < 0.3 ? 1 : 0, 1);
    for (let k = 0; k < lines; k++) put(f, model, 0x87d4 + i * 40 + 4 + k, int(0, LINE_ROWS - 1), 1);
  }
  for (let id = 0; id < 4; id++) { put(f, model, 0x10014 + id * 12 + 4, int(0, total - 1)); put(f, model, 0x10014 + id * 12 + 8, int(0, 255)); }
  put(f, state, 4, int(0, 255)); for (let k = 0; k < 15; k++) put(f, ballz, 0x7aec + k * 4, int(-1, 160));
  if (random() < 0.7) { const paintTextures = f.alloc(12); paintTextures.fill(0); for (let k = 0; k < 3; k++) if (random() < 0.7) heap.writePointer(paintTextures, k * 4, pool[int(0, pool.length - 1)]); heap.writePointer(model, 0x8cc, paintTextures); }
  // Attached resources (retained rows +c) on some balls, and the head resource at +18.
  if (random() < 0.4) { const attached = int(1, total), rows = f.alloc(attached * 16); rows.fill(0); heap.writePointer(retained, 0, rows); put(f, retained, 4, attached);
    for (let k = 0; k < attached; k++) if (random() < 0.5) { const r = f.alloc(4); heap.writePointer(r, 0, { address: 0x1000 + k }); heap.writePointer(rows, k * 16 + 12, r); }
    if (random() < 0.5) { const r = f.alloc(4); heap.writePointer(r, 0, { address: 0x2000 }); heap.writePointer(retained, 0x18, r); }
    for (let i = 0; i < total; i++) if (random() < 0.15) put(f, model, 0x35cc + i, 1, 1); }
  // Eyes (459ba0) on two balls, with their irises on two others.
  if (total >= 4 && random() < 0.3) { const eyes = [0, 1, 2, 3].sort(() => random() - 0.5); put(f, model, 0x8a0, eyes[0]); put(f, model, 0x8a4, eyes[1]); put(f, model, 0x8a8, eyes[2]); put(f, model, 0x8ac, eyes[3]);
    put(f, model, 0x35c0, int(0, 160)); for (const o of [0x60, 0x64, 0x80, 0x84]) put(f, state, o, int(-6, 6)); put(f, state, 0x70, int(0, 100)); put(f, state, 0x74, int(0, 100)); put(f, state, 0x88, int(0, 2)); }
  for (let id = 0; id < LINE_ROWS; id++) { const row = 0x37d4 + id * 40;
    for (const [o, v] of [[0, int(0, total - 1)], [4, int(0, total - 1)], [8, int(-2, 9)], [0xc, int(-10, 150)], [0x10, int(-10, 150)], [0x14, int(-1, 160)], [0x18, int(-1, 255)], [0x1c, int(-1, 255)], [0x20, int(-1, 2)]]) put(f, model, row + o, v);
    put(f, model, row + 0x24, random() < 0.3 ? 1 : 0, 1);
  }
  const left = int(-8, 20), top = int(-8, 20);
  Object.assign(f, { ballz, model, state, frame, points, shell, textures, paints, list: [...Array(total).keys()].map(i => heap.readPointer(textures, i * 4)).filter(Boolean), bounds: { field0: left, field4: top, field8: left + int(20, W), fieldc: top + int(20, H) } });
}
const free = (f, v) => f.heap.hostServices.freeNativePetConstruction(f.heap.owner(v));
// The kernel test's faults. Both copies register the same frames, so each run
// releases the previous automatic frame where its own run registered it.
const faults = {
  none: null, nullLock: f => { f.nullLock = true; }, ballz: f => free(f, f.ballz), model: f => free(f, f.model), frame: f => free(f, f.frame), points: f => free(f, f.points), state: f => free(f, f.state), texture: f => f.list.forEach(t => free(f, t)),
  shifted: f => { f.model.backing = f.heap.bytes(f.heap.owner(f.model), 0x24, 0x1e274); }, foreign: f => { f.model.backing = f.heap.bytes(f.points); },
  bytes: f => { const bytes = f.heap.bytes; f.heap.bytes = (...args) => bytes(...args); }, readPointer: f => { const read = f.heap.readPointer; f.heap.readPointer = (...args) => read(...args); },
  writePointer: f => { const write = f.heap.writePointer; f.heap.writePointer = (...args) => write(...args); },
  release: f => { const raw = f.stacks.at(-2); if (raw !== undefined && nativeRuntimeMemoryFor(raw) !== null) try { f.heap.releaseStackStorage(raw); } catch {} },
  releaseDraw: f => { try { f.heap.releaseStackStorage(f.stacks[0]); } catch {} },
};
function drawBallz(f) {
  const { heap } = f, live = v => { try { return new Uint8Array(heap.bytes(v)); } catch (error) { return error.message; } };
  f.calls.length = 0; f.stacks.length = 0; f.paletteReads = 0; f.paletteCalls = 0; let outcome;
  try { outcome = { value: f.api.draw({}, f.ballz, f.surface, f.bounds, f.state) ?? null }; } catch (error) { outcome = { error: `${error.name}: ${error.message}` }; }
  const palette = [f.paletteReads, f.paletteCalls];
  Object.assign(heap, f.methods);
  const textures = f.list.map(t => { const all = [live(t)]; try { const data = heap.readPointer(t, 0x134); all.push(live(data)); for (let k = 0; k < 10; k++) { const v = heap.readPointer(data, 0x154 + k * 4); if (v) all.push(live(v), live(heap.readPointer(v, 4))); } } catch (error) { all.push(error.message); } return all; });
  return { outcome, palette, pixels: new Uint8Array(f.pixels), ballz: live(f.ballz), model: (() => { try { return live(heap.owner(f.model)); } catch (error) { return error.message; } })(), frame: live(f.frame), points: live(f.points), state: live(f.state), textures, paints: f.paints.map(live),
    stacks: f.stacks.map(raw => new Uint8Array(raw)), frames: heap.stackDiagnostics(), heap: heap.diagnostics(), draws: f.draws(), calls: f.calls, scan: f.world.global665620, rows: live(f.world.global663488) };
}
test('seeded Ballz draw the same with and without the pixel stage over poses, ball sizes, clip rectangles, surface sizes and palettes', context => {
  const random = rng(0x4684a0), names = Object.keys(faults), places = ['shell', 'lock', 'stack'];
  const sizes = [[96, 80], [256, 120], [400, 64]], palettes = ['plain', 'republished', 'service', 'plain'], cases = 240;
  let pair, drawn = 0, staged = 0;
  for (let n = 0; n < cases; n++) {
    // A fixture pair serves eight successive draws and then retires.
    if (n % 8 === 0) { const [W, H] = sizes[(n >> 3) % sizes.length], palette = palettes[Math.floor(n / 24) % palettes.length]; pair = [PER_ROW, STAGED].map(c => ballzFixture(c.createDrawing, W, H, palette)); }
    // Every fault meets every place; the first quarter of the cases has none.
    const seed = between(random, 1, 1e9), fault = n < cases / 4 ? 'none' : names[n % names.length], at = places[Math.floor(n / names.length) % places.length], nth = between(random, 1, 12);
    const paletteFault = random() < 0.5 ? between(random, 1, 300) : 0, rows = STAGED.stage.rows;
    const states = pair.map(f => { f.at = null; f.inject = null; f.nullLock = false; ballzScene(f, rng(seed)); f.at = fault === 'none' ? null : at; f.nth = nth; f.shells = 0; f.locks = 0; f.inject = faults[fault]; f.paletteFault = paletteFault; return drawBallz(f); });
    assert.deepEqual(states[1], states[0], `case ${n} (${fault} at ${at} ${nth}, palette service fault ${paletteFault})`);
    if (!states[0].outcome.error) drawn++;
    if (STAGED.stage.rows > rows) staged++;
  }
  assert.equal(PER_ROW.stage.draws, 0, 'the switched copy draws no rows through the stage');
  context.diagnostic(JSON.stringify({ drawn, staged }));
  assert.ok(drawn > cases / 5, `${drawn} complete draws`);
  assert.ok(staged > cases / 16, `${staged} draws with rows through the stage`);
});
