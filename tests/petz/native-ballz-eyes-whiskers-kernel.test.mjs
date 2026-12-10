// The eyes (459ba0) and whiskers (458f00, 467e50, 467bf0) of the Ballz drawing
// kernel (web/petz/native-ballz-draw-kernel.js) against the iris and whiskers
// modules they stand in for (native-ballz-iris.js, native-ballz-whiskers.js).
// This test loads the kernel twice from its source: as it is, and with its eye
// and whisker dispatch switched back to the coordinator's call, which runs the
// modules. Both copies count the calls of the kernel's eye and whisker routines.
// A coordinator (native-ballz-drawing.js) over each copy draws the same seeded
// Ballz on separate fixtures whose world logs every property read and write.
// The two must give the same outcome or error, pixels, bytes of every
// allocation and automatic frame, frame and heap counts, random draws, hook
// calls, and world reads and writes in order, over:
// - Eyes closed, half closed and open, looking ahead, at the iris balls and at
//   the iris balls moved by the state's offset, slanted either way, with the
//   angle globals 6631a0/6631a8 absent, doubles or floats.
// - Whiskers with and without jitter, of zero length and partly outside the
//   surface, over palettes published as one value, republished between reads,
//   absent (the palette service, which can fail), under 1,024 bytes or in the
//   pixels' buffer.
// - A destination whose table is not the plain surface's, served by the
//   world's virtual calls.
// - Hooks for the iris, the whiskers, a whisker line (also one that stores a
//   heap value into the pen it receives and one that removes itself after its
//   first line), the whisker raster and the surface circle (also one that
//   stores a heap value into an iris pen).
// - The faults of the kernel test (native-ballz-draw-kernel.test.mjs) at the
//   shell, texture lock and stack calls.
// The Ballz are synthetic. The pet draw bench (benchmark-native-pet-draw.mjs)
// prints a hash of the back surface after drawing the built cat pair, which two
// revisions can compare. It needs the imported originals and the project Python.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createNativeRuntimeMemory, nativeRuntimeMemoryFor } from '../../web/shared/native-runtime-memory.js';
import { createNativeLineScanlines } from '../../web/petz/native-line-scanlines.js';
import { createNativeScreenSurface } from '../../web/petz/native-screen-surface.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWorldRendererSurfaces } from '../../web/petz/native-world-renderer-surfaces.js';
import { createBrowserSurfacePlatform } from '../../web/petz/browser-surface-platform.js';
import { prepareNativeBallzStorage, nativeBallzFrameStorage } from '../../web/petz/native-ballz-storage.js';
import { createNativeTextureStorage, NATIVE_TEXTURE_VTABLE } from '../../web/petz/native-texture-ownership.js';
import { createNativeTextureImages, createNativeTextureDataStorage } from '../../web/petz/native-texture-images.js';
import { createNativeRawMemory } from '../../web/petz/native-raw-memory.js';
import { createNativeBallzIris } from '../../web/petz/native-ballz-iris.js';
import { createNativeBallzWhiskers } from '../../web/petz/native-ballz-whiskers.js';
import { createNativeSurfaceCircle } from '../../web/petz/native-surface-circle.js';

const web = new URL('../../web/petz/', import.meta.url);
const moduleUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const absolute = source => source.replace(/from '(\.\.?\/[^']+)'/g, (_, file) => `from '${new URL(file, web).href}'`);
const KERNEL = absolute(readFileSync(new URL('native-ballz-draw-kernel.js', web), 'utf8'));
const COORDINATOR = readFileSync(new URL('native-ballz-drawing.js', web), 'utf8');
// The kernel's eye and whisker dispatch, and the coordinator calls it took the place of.
const DISPATCH = [
  ["if(iris){if(world.drawNativeBallzIris459ba0===undefined)drawIris(K,h,index,radius);else callIn(C,world,'drawNativeBallzIris459ba0',actor,ballz,destination,frame,state,index,pen,radius,point);}",
    "if(iris)call('drawNativeBallzIris459ba0',actor,ballz,destination,frame,state,index,pen,radius,point);"],
  ["if(I(K,C,zModel(K),0x100d4+index*12)>0){if(world.drawNativeBallzWhiskers458f00===undefined)whiskers(K,h,index);else callIn(C,world,'drawNativeBallzWhiskers458f00',actor,ballz,destination,state,frame,index,offset);}",
    "if(I(K,C,zModel(K),0x100d4+index*12)>0)call('drawNativeBallzWhiskers458f00',actor,ballz,destination,state,frame,index,offset);"],
];
// The kernel routines whose calls each copy counts.
const ROUTINES = [['drawIris', 'function drawIris(K,h,index,radius){'], ['whiskers', 'function whiskers(K,h,index){'],
  ['whiskerLine', 'function whiskerLine(K,surface,X,record){'], ['whiskerRaster', 'function whiskerRaster(K,surface,L,raw,color){']];
async function copy(switched) {
  let source = KERNEL;
  if (switched) for (const [current, former] of DISPATCH) { const next = source.replace(current, former); assert.notEqual(next, source, 'the eye and whisker dispatch'); source = next; }
  for (const [name, head] of ROUTINES) { const next = source.replace(head, `${head}routines.${name}++;`); assert.notEqual(next, source, `the ${name} routine`); source = next; }
  source += `\nexport const routines={${ROUTINES.map(([name]) => `${name}:0`).join(',')}};\n`;
  const url = moduleUrl(source), kernel = await import(url);
  const { createNativeBallzDrawing } = await import(moduleUrl(COORDINATOR.replace(/from '(\.\.?\/[^']+)'/g,
    (_, file) => `from '${file === './native-ballz-draw-kernel.js' ? url : new URL(file, web).href}'`)));
  return { name: switched ? 'switched' : 'current', routines: kernel.routines, createDrawing: createNativeBallzDrawing };
}
const CURRENT = await copy(false), SWITCHED = await copy(true);

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const between = (random, low, high) => low + Math.floor(random() * (high - low + 1));
const BALL_COUNT = 12, LINE_ROWS = 8;
const STACKS = ['BallzDrawing', 'BallzLineDrawing', 'SurfaceLine', 'BallzPen', 'BallzPaint', 'BallzWhiskers', 'WhiskerLine', 'BallzIris', 'BallzClip', 'BallzDrawOrder', 'FilledCircle', 'ThinCircle', 'ThickCircle', 'ClippedCircle', 'CircleTexture', 'HighlightCircle', 'SurfaceBlit'];
// The destination's virtual calls where its table is not the plain surface's (0x5aa34c).
const VIRTUALS = ['invokeNativeSurfaceCircleVirtual', 'invokeNativeClippedCircleVirtual', 'invokeNativeFilledCircleVirtual', 'invokeNativeThinCircleVirtual',
  'invokeNativeThickCircleVirtual', 'invokeNativeRotatedCircleVirtual', 'invokeNativeSurfaceLineVirtual', 'invokeNativeWhiskerSurfaceVirtual'];
const HOOKS = ['drawNativeBallzIris459ba0', 'drawNativeBallzWhiskers458f00', 'drawNativeWhiskerLine467e50', 'drawNativeWhiskerRaster467bf0', 'drawNativeSurfaceCircle467500', ...VIRTUALS];
const OTHER_TABLE = Object.freeze({ address: 0x5a1234 });
// 6631a0 (a turn in radians) and 6631a8 (a Petz angle step in radians): absent, so
// that the routine's defaults serve, as doubles, or rounded to floats.
const ANGLES = [[undefined, undefined], [6.283185307179586, 0.02454369260617026], [Math.fround(6.283185307179586), Math.fround(0.02454369260617026)]];

// The world of the kernel test with its palette 662cd8 published as one value
// ('plain'), republished with another owner on every third read
// ('republished'), absent so that every reader calls the palette service, which
// can fail at a chosen call ('service'), under 1,024 bytes ('short') or in the
// pixels' buffer ('alias'). The drawing's world is a proxy that logs every
// property read and write. Hooks and faults change the world under it.
function fixture(copy, W, H, palette) {
  const random = rng(0x5eed), heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), platform = createBrowserSurfacePlatform(heap);
  const alloc = n => heap.hostServices.allocateNativePetConstruction(n), info = alloc(1064); info.fill(0);
  const header = new DataView(info.buffer, info.byteOffset, info.length); header.setUint32(0, 40, true); header.setUint16(12, 1, true);
  const stacks = [], calls = [], log = [], irisFrames = new Set(), f = { copy: copy.name, heap, alloc, stacks, calls, log, irisFrames, inject: null, at: null, W, H, paletteReads: 0, paletteCalls: 0, paletteFault: 0 };
  const world = { ...heap.hostServices, ...platform.hostServices, global662cb0: info, global6626b4: platform.createDisplayContext(), getShlGlobals: () => null };
  for (const name of STACKS) world[`getNative${name}StackBytes`] = n => { const raw = new Uint8Array(n).fill(0xa5); stacks.push(raw); if (name === 'BallzIris') irisFrames.add(raw); if (f.at === 'stack' && stacks.length === f.nth) f.fire(); return raw; };
  // The surface platform reads the shell's +298 depth while surfaces are built.
  world.getShell = () => { if (f.at === 'shell' && ++f.shells === f.nth) f.fire(); return f.shell ?? { field298: 24 }; };
  const surfaces = createNativeWorldRendererSurfaces(world), s = surfaces.constructSurface(alloc(0xac));
  surfaces.initializeSurface(s, { field0: 0, field4: 0, field8: W, fieldc: H }, 24, 0, 1, 1);
  world.global663328 = alloc(96); world.global663530 = alloc(8385); world.global66561c = 0;
  let draws = 0; world.nextRandom = () => (Math.imul(++draws, 0x9e3779b1) >>> 17) & 32767; f.draws = () => draws;
  const screen = createNativeScreenSurface(world); screen.constructGlobals(world.global663328); screen.initializeNativeScreenSurface464790(s);
  createNativeLineScanlines(world).constructGlobals(alloc(12), alloc(96));
  world.global663388 = Uint8Array.from({ length: 256 }, () => random() * 256 | 0);
  const pixels = s.field94; for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256 | 0;
  const colors = Uint8Array.from({ length: 1024 }, () => random() * 256 | 0), other = Uint8Array.from({ length: 1024 }, () => random() * 256 | 0);
  if (palette === 'service') world.getNativeBitmapDibPalette = () => { if (++f.paletteCalls === f.paletteFault) throw new RangeError('palette service failed'); return colors; };
  else if (palette === 'republished') Object.defineProperty(world, 'global662cd8', { configurable: true, enumerable: true, get: () => ++f.paletteReads % 3 === 0 ? other : colors });
  else world.global662cd8 = palette === 'short' ? colors.subarray(0, between(random, 64, 1020)) : palette === 'alias' ? pixels : colors;
  world.drawNativeSurfacePolygon43f670 = (surface, polygon, a, b) => { calls.push(['polygon', [...heap.bytes(polygon)], a, b]); };
  world.drawNativeSurfaceEllipse43f8e0 = (surface, rect, a, b) => { calls.push(['ellipse', [...heap.bytes(rect)], a, b]); };
  const lock = world.globalLock; world.globalLock = handle => { if (f.at === 'lock' && ++f.locks === f.nth) f.fire(); if (f.nullLock) { f.nullLock = false; return null; } return lock(handle); };
  world.reportRawMemoryDiagnostic = (...args) => { calls.push(['diagnostic', ...args]); };
  world.getNativeBallzDrawingCartesian = () => f.frame;
  world.invokeNativeBallzDrawingVirtual = (actor, value, table, slot, destination, part) => { calls.push(['virtual', table.address, slot, part]); };
  const logged = new Proxy(world, {
    get(t, k, receiver) { if (typeof k === 'string') log.push(k); return Reflect.get(t, k, receiver); },
    set(t, k, v, receiver) { log.push(`=${String(k)}`); return Reflect.set(t, k, v, receiver); },
  });
  f.fire = () => { const fault = f.inject; f.inject = null; fault?.(f); };
  Object.assign(f, { world, s, pixels, surface: s, table: heap.readPointer(s, 0), api: copy.createDrawing(logged),
    modules: { iris: createNativeBallzIris(logged), whiskers: createNativeBallzWhiskers(logged), circle: createNativeSurfaceCircle(logged) },
    methods: { bytes: heap.bytes, readPointer: heap.readPointer, writePointer: heap.writePointer }, images: createNativeTextureImages(world), raw: createNativeRawMemory(world) });
  return f;
}
const record = (f, n, at = 0, size = n) => { const raw = f.alloc(size); raw.fill(0); return createNativeHeapRecordViews(f.heap, raw).record(at, n); };
const put = (f, p, o, v, size = 4) => { const a = f.heap.bytes(p), view = new DataView(a.buffer, a.byteOffset, a.length); if (size === 4) view.setInt32(o, v, true); else if (size === 2) view.setInt16(o, v, true); else view.setUint8(o, v); };
// A real XTexture (5ab550) over a 32x32 source, locked through its variants.
function texture(f, random) {
  const raw = f.alloc(0x144); raw.fill(0); const t = createNativeTextureStorage(raw); t.field0 = NATIVE_TEXTURE_VTABLE; t.fieldc = 32; t.field10 = 32; t.field14 = 32; t.field120 = between(random, -1, 3); t.field11c = random() < 0.5 ? 1 : 0;
  const source = createNativeTextureDataStorage(f.alloc(0x184)); f.images.constructData(source, null, t.field4); t.field134 = source; source.field17c = between(random, 8, 32); source.field180 = between(random, 8, 32);
  f.raw.allocate(source.field134, 32 * 32, 2); const texels = f.raw.lock(source.field134, 0, 0); for (let i = 0; i < texels.length; i++) texels[i] = between(random, 0, 160); f.raw.unlock(source.field134);
  return raw;
}
// The scene of the kernel test with eyes in most scenes and whiskers on about
// half the balls, fewer paint rows, and both eyes well inside the surface.
function scene(f, random) {
  const { heap, W, H } = f, int = (low, high) => between(random, low, high), chance = p => random() < p;
  const count = int(4, BALL_COUNT), added = int(0, Math.min(3, BALL_COUNT - count)), total = count + added;
  const ballz = prepareNativeBallzStorage(heap, f.alloc(0xb220)); heap.bytes(ballz).fill(0);
  const model = record(f, 0x1e274, 0x20, 0x1e2a0), state = record(f, 0x134, 0x40, 0x200), retained = record(f, 0x20), shell = record(f, 8), textures = f.alloc(BALL_COUNT * 4); textures.fill(0);
  const frame = chance(0.5) ? nativeBallzFrameStorage(f.alloc(0x550)) : record(f, 0x550), points = f.alloc(BALL_COUNT * 10);
  const pool = Array.from({ length: int(1, 3) }, () => texture(f, random)), paints = [];
  heap.bytes(frame).fill(0); points.fill(0); heap.writePointer(frame, 0x544, points); if (!Object.hasOwn(frame, 'field544')) Object.defineProperty(frame, 'field544', { get: () => heap.readPointer(frame, 0x544) });
  heap.writePointer(state, 0xe4, retained); put(f, state, 0xe8, 0, 1); put(f, state, 0x78, chance(0.2) ? int(1, 3) : 0);
  for (const o of [0x40, 0x44, 0x48, 0x4c, 0x54, 0x58, 0x5c]) put(f, state, o, int(-128, 128));
  put(f, shell, 4, chance(0.1) ? 1 : 0, 1); put(f, shell, 5, chance(0.1) ? 1 : 0, 1);
  ballz.field184 = model; ballz.field150 = count; ballz.field10c0 = added; ballz.field10dc = textures; put(f, ballz, 0x78e8, chance(0.5) ? 1 : 0, 1); put(f, ballz, 0x9c8, chance(0.05) ? 1 : 0, 1);
  for (let i = 0; i < total; i++) ballz.field9a20[i] = i;
  for (let i = 0; i < added; i++) ballz.field9cc[i] = int(-1, 2);
  // The XColor type of every ball and iris: a circle, or now and then an ellipse (1, 2).
  put(f, model, 0x3224, chance(0.08) ? int(1, 2) : 0); put(f, model, 0x3228, chance(0.05) ? int(1, 3) : 0); put(f, model, 0x3230, int(0, 5));
  for (const o of [0x870, 0x874, 0x878, 0x880, 0x884, 0x888, 0x88c, 0x894, 0x8a0, 0x8a4, 0x8a8, 0x8ac]) put(f, model, o, -1);
  put(f, frame, 0, int(-4, 4), 2); put(f, frame, 2, int(-4, 4), 2); put(f, frame, 0x12c, int(0, 40));
  for (let i = 0; i < total; i++) {
    put(f, frame, 0x144 + i * 2, chance(0.1) ? 0 : int(1, 14), 2); put(f, points, i * 10, int(4, W - 4), 2); put(f, points, i * 10 + 2, int(4, H - 4), 2); put(f, points, i * 10 + 4, int(-40, 40), 2);
    for (let k = 6; k < 9; k++) put(f, points, i * 10 + k, int(-128, 127), 1);
    put(f, model, 0x74 + i * 4, chance(0.2) ? [8, 11, 12, 14][int(0, 3)] : 0); put(f, model, 0xd7d4 + i * 4, int(-2, 160)); put(f, model, 0xe7d4 + i * 4, int(-1, 255));
    put(f, model, 0x1da70 + i * 4, int(0, 4)); put(f, model, 0x1ca70 + i * 4, int(0, 4)); put(f, model, 0xefd4 + i * 4, [-1, -1, -1, 0, -2, 1, 3, -1][int(0, 7)]);
    put(f, model, 0x35cc + i, 0, 1); put(f, model, 0x8e0 + i * 20, chance(0.5) ? 1 : 0, 1); ballz.fielda220[i] = int(-6, 6); put(f, ballz, 0x78e9 + i, chance(0.3) ? 1 : 0, 1); put(f, ballz, 0x10f0 + i * 52, int(-300, 300)); put(f, ballz, 0x10f4 + i * 52, int(-300, 300));
    for (let j = 0; j < 9; j++) put(f, ballz, 0x10f8 + i * 52 + j * 4, (j % 4 === 0 ? 256 : 0) + int(-90, 90));
    if (chance(0.5)) heap.writePointer(textures, i * 4, pool[int(0, pool.length - 1)]);
    // PaintBall rows (474640/4748d0): direction, size, colour, texture and placement fields.
    if (chance(0.12)) { const rows = int(1, 3), storage = f.alloc(rows * 0x90); storage.fill(0);
      for (let r = 0; r < rows; r++) { const view = new DataView(storage.buffer, storage.byteOffset + r * 0x90, 0x90);
        for (let k = 0; k < 3; k++) view.setFloat64(k * 8, random() * 2 - 1, true);
        view.setInt32(0x18, int(10, 90), true); view.setInt32(0x1c, chance(0.5) ? 0 : int(4, 30), true); view.setInt32(0x34, int(-1, 2), true); view.setInt32(0x38, int(0, 160), true);
        view.setInt32(0x3c, int(-120, 120), true); view.setInt32(0x40, int(-120, 120), true); view.setUint8(0x44, chance(0.2) ? 1 : 0); view.setInt32(0x48, chance(0.3) ? int(0, 14) : -1, true);
        view.setInt32(0x54, int(-1, 255), true); view.setInt32(0x58, int(0, 7), true); view.setInt32(0x68, [-1, -1, 1, 2][int(0, 3)], true); }
      heap.writePointer(model, 0x8e4 + i * 20, storage); put(f, model, 0x8e8 + i * 20, rows); paints.push(storage); }
    // Whiskers (458f00): one to three lines from this ball, by row id.
    if (chance(0.45)) { const n = int(1, 3); put(f, model, 0x100d4 + i * 12, n); for (let k = 0; k < n; k++) put(f, model, 0x100d8 + i * 12 + k, int(0, 3), 1); }
    const lines = chance(0.4) ? int(1, 3) : 0; put(f, model, 0x87d4 + i * 40, lines); put(f, model, 0x87f8 + i * 40, chance(0.3) ? 1 : 0, 1);
    for (let k = 0; k < lines; k++) put(f, model, 0x87d4 + i * 40 + 4 + k, int(0, LINE_ROWS - 1), 1);
  }
  // Whisker rows: the target ball (also the drawing ball itself, a line of zero
  // length) and the colour. The pen's first word, the BallState's +4, jitters
  // each line by one random draw when it is a multiple of 6.
  for (let id = 0; id < 4; id++) { put(f, model, 0x10014 + id * 12 + 4, int(0, total - 1)); put(f, model, 0x10014 + id * 12 + 8, chance(0.1) ? -1 : int(0, 255)); }
  put(f, state, 4, chance(0.5) ? 6 * int(0, 42) : int(0, 255)); for (let k = 0; k < 15; k++) put(f, ballz, 0x7aec + k * 4, int(-1, 160));
  if (chance(0.5)) { const paintTextures = f.alloc(12); paintTextures.fill(0); for (let k = 0; k < 3; k++) if (chance(0.7)) heap.writePointer(paintTextures, k * 4, pool[int(0, pool.length - 1)]); heap.writePointer(model, 0x8cc, paintTextures); }
  // Attached resources (retained rows +c) on some balls, and the head resource at +18.
  if (chance(0.25)) { const attached = int(1, total), rows = f.alloc(attached * 16); rows.fill(0); heap.writePointer(retained, 0, rows); put(f, retained, 4, attached);
    for (let k = 0; k < attached; k++) if (chance(0.5)) { const r = f.alloc(4); heap.writePointer(r, 0, { address: 0x1000 + k }); heap.writePointer(rows, k * 16 + 12, r); }
    if (chance(0.5)) { const r = f.alloc(4); heap.writePointer(r, 0, { address: 0x2000 }); heap.writePointer(retained, 0x18, r); }
    for (let i = 0; i < total; i++) if (chance(0.1)) put(f, model, 0x35cc + i, 1, 1); }
  // Eyes (459ba0): two base balls inside the surface (whatever the clip
  // rectangle's offset below), each with an iris ball near it. Each eye is
  // closed (0), open (100 and over) or between, and looks at its iris ball
  // (mode 0), at the iris ball moved by +80/+84 (mode 1) or ahead (mode 2).
  if (chance(0.85)) {
    const [leftEye, rightEye, leftIris, rightIris] = [...Array(count).keys()].sort(() => random() - 0.5);
    put(f, model, 0x8a0, leftEye); put(f, model, 0x8a4, rightEye); put(f, model, 0x8a8, leftIris); put(f, model, 0x8ac, rightIris);
    for (const [eye, iris] of [[leftEye, leftIris], [rightEye, rightIris]]) {
      const r = int(5, 14), x = int(r + 16, W - r - 16), y = int(r + 16, H - r - 16);
      put(f, frame, 0x144 + eye * 2, r, 2); put(f, points, eye * 10, x, 2); put(f, points, eye * 10 + 2, y, 2);
      put(f, model, 0x74 + eye * 4, chance(0.3) ? 8 : 0); put(f, model, 0x35cc + eye, 0, 1);
      put(f, frame, 0x144 + iris * 2, int(1, r), 2); put(f, points, iris * 10, x + int(-r, r), 2); put(f, points, iris * 10 + 2, y + int(-r, r), 2);
    }
    put(f, model, 0x35c0, int(0, 160)); for (const o of [0x60, 0x64]) put(f, state, o, int(-40, 40)); for (const o of [0x80, 0x84]) put(f, state, o, int(-8, 8));
    for (const o of [0x70, 0x74]) put(f, state, o, chance(0.25) ? 0 : chance(0.15) ? int(100, 120) : int(1, 99)); put(f, state, 0x88, int(0, 2));
  }
  // Line rows (458e30): their two balls, style, widths and colours.
  for (let id = 0; id < LINE_ROWS; id++) { const row = 0x37d4 + id * 40;
    for (const [o, v] of [[0, int(0, total - 1)], [4, int(0, total - 1)], [8, int(-2, 9)], [0xc, int(-10, 150)], [0x10, int(-10, 150)], [0x14, int(-1, 160)], [0x18, int(-1, 255)], [0x1c, int(-1, 255)], [0x20, int(-1, 2)]]) put(f, model, row + o, v);
    put(f, model, row + 0x24, chance(0.3) ? 1 : 0, 1);
  }
  const left = int(-4, 8), top = int(-4, 8);
  Object.assign(f, { ballz, model, state, frame, points, shell, textures, paints, list: [...Array(total).keys()].map(i => heap.readPointer(textures, i * 4)).filter(Boolean), bounds: { field0: left, field4: top, field8: left + int(20, W), fieldc: top + int(20, H) } });
}
// The world of one case: its angle globals, the destination's table and its
// hooks. Each hook logs its call and hands it to its module, so that the draw goes on.
const KINDS = ['none', 'none', 'none', 'iris', 'whiskers', 'line', 'line pointer', 'line once', 'raster', 'circle', 'circle pointer', 'table'];
function prepare(f, kind, angles) {
  const { world, heap, calls, modules: { iris, whiskers, circle } } = f;
  for (const name of HOOKS) delete world[name];
  ANGLES[angles].forEach((value, i) => { const name = i === 0 ? 'global6631a0' : 'global6631a8'; if (value === undefined) delete world[name]; else world[name] = value; });
  heap.writePointer(f.surface, 0, kind === 'table' ? OTHER_TABLE : f.table);
  if (kind === 'iris') world.drawNativeBallzIris459ba0 = (...args) => { calls.push(['iris', args[5], args[7]]); return iris.draw(...args); };
  else if (kind === 'whiskers') world.drawNativeBallzWhiskers458f00 = (...args) => { calls.push(['whiskers', args[5]]); return whiskers.draw(...args); };
  else if (kind.startsWith('line')) {
    let lines = 0;
    world.drawNativeWhiskerLine467e50 = (surface, pen) => {
      calls.push(['line', [...heap.bytes(pen)]]);
      if (kind === 'line once') delete world.drawNativeWhiskerLine467e50;
      const result = whiskers.line(surface, pen);
      // A heap value stored into the pen makes that word a pointer slot of its record.
      if (kind === 'line pointer') pen[++lines % 2 ? 'field0' : 'field14'] = f.points;
      return result;
    };
  } else if (kind === 'raster') world.drawNativeWhiskerRaster467bf0 = (surface, first, second, color) => { calls.push(['raster', first.field0, first.field4, second.field0, second.field4, color]); return whiskers.raster(surface, first, second, color); };
  else if (kind.startsWith('circle')) world.drawNativeSurfaceCircle467500 = (surface, pen) => {
    calls.push(['circle', [...heap.bytes(pen)]]);
    const result = circle.draw(surface, pen);
    // An iris pen's rotation word, written after its first circle, becomes a pointer slot.
    if (kind === 'circle pointer' && f.irisFrames.has(heap.owner(pen))) pen.field34 = f.points;
    return result;
  };
  else if (kind === 'table') for (const name of VIRTUALS) world[name] = (surface, table, slot, out) => {
    calls.push([name, slot]);
    const bytes = heap.bytes(surface), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    if (slot === 4) return heap.readPointer(surface, 0x94);
    if (slot === 0x10) return view.getInt32(0x1c, true);
    if (slot === 0xc) { out.field0 = 0; out.field4 = 0; out.field8 = view.getInt32(0x14, true); out.fieldc = view.getInt32(0x18, true); return out; }
  };
}
const free = (f, v) => f.heap.hostServices.freeNativePetConstruction(f.heap.owner(v));
const faults = {
  none: null, nullLock: f => { f.nullLock = true; }, ballz: f => free(f, f.ballz), model: f => free(f, f.model), frame: f => free(f, f.frame), points: f => free(f, f.points), state: f => free(f, f.state), texture: f => f.list.forEach(t => free(f, t)),
  shifted: f => { f.model.backing = f.heap.bytes(f.heap.owner(f.model), 0x24, 0x1e274); }, foreign: f => { f.model.backing = f.heap.bytes(f.points); },
  bytes: f => { const bytes = f.heap.bytes; f.heap.bytes = (...args) => bytes(...args); }, readPointer: f => { const read = f.heap.readPointer; f.heap.readPointer = (...args) => read(...args); },
  writePointer: f => { const write = f.heap.writePointer; f.heap.writePointer = (...args) => write(...args); },
  // The previous automatic frame released early. A frame of the current copy
  // that nothing else reaches stays the provider's own bytes, which no callback
  // can release, so both runs release it only where the current copy's run
  // (the first of the pair) had registered it.
  release: f => { const raw = f.stacks.at(-2); if (f.copy === 'current') f.shared.release = raw !== undefined && nativeRuntimeMemoryFor(raw) !== null; if (f.shared.release) try { f.heap.releaseStackStorage(raw); } catch {} },
  releaseDraw: f => { try { f.heap.releaseStackStorage(f.stacks[0]); } catch {} },
};
function run(f) {
  const { heap } = f, live = v => { try { return new Uint8Array(heap.bytes(v)); } catch (error) { return error.message; } };
  f.calls.length = 0; f.stacks.length = 0; f.log.length = 0; f.irisFrames.clear(); f.paletteReads = 0; f.paletteCalls = 0; let outcome;
  try { outcome = { value: f.api.draw({}, f.ballz, f.surface, f.bounds, f.state) ?? null }; } catch (error) { outcome = { error: `${error.name}: ${error.message}` }; }
  const log = f.log.join(';');
  Object.assign(heap, f.methods);
  const textures = f.list.map(t => { const all = [live(t)]; try { const data = heap.readPointer(t, 0x134); all.push(live(data)); for (let k = 0; k < 10; k++) { const v = heap.readPointer(data, 0x154 + k * 4); if (v) all.push(live(v), live(heap.readPointer(v, 4))); } } catch (error) { all.push(error.message); } return all; });
  return { outcome, log, pixels: new Uint8Array(f.pixels), ballz: live(f.ballz), model: (() => { try { return live(heap.owner(f.model)); } catch (error) { return error.message; } })(), frame: live(f.frame), points: live(f.points), state: live(f.state), textures, paints: f.paints.map(live),
    stacks: f.stacks.map(raw => new Uint8Array(raw)), frames: heap.stackDiagnostics(), heap: heap.diagnostics(), draws: f.draws(), calls: f.calls, scan: f.world.global665620, rows: live(f.world.global663488) };
}
// The world logs first, at the first access that differs, then everything else.
function same(current, switched, label) {
  if (current.log !== switched.log) {
    const a = current.log.split(';'), b = switched.log.split(';'); let i = 0; while (i < a.length && a[i] === b[i]) i++;
    assert.fail(`${label}: world access ${i} differs (${JSON.stringify(current.outcome)} against ${JSON.stringify(switched.outcome)}): ${JSON.stringify(a.slice(Math.max(0, i - 4), i + 4))} against ${JSON.stringify(b.slice(Math.max(0, i - 4), i + 4))}`);
  }
  assert.deepEqual({ ...switched, log: null }, { ...current, log: null }, label);
}

test('seeded Ballz draw their eyes and whiskers through the kernel as the iris and whiskers modules draw them', context => {
  const random = rng(0x459ba0), names = Object.keys(faults), places = ['shell', 'lock', 'stack'];
  const sizes = [[96, 80], [160, 112], [128, 96]], palettes = ['plain', 'republished', 'service', 'short', 'alias', 'plain'], cases = 240;
  const outcomes = new Map(), kinds = new Map(); let pair, drawn = 0;
  for (let n = 0; n < cases; n++) {
    // A fixture pair serves eight successive draws and then retires.
    if (n % 8 === 0) { const [W, H] = sizes[(n >> 3) % sizes.length], palette = palettes[Math.floor(n / 24) % palettes.length]; pair = [CURRENT, SWITCHED].map(c => fixture(c, W, H, palette)); }
    // Every fault meets every place. The first quarter of the cases has none.
    const seed = between(random, 1, 1e9), fault = n < cases / 4 ? 'none' : names[n % names.length], at = places[Math.floor(n / names.length) % places.length], nth = between(random, 1, at === 'stack' ? 40 : 12);
    const kind = KINDS[between(random, 0, KINDS.length - 1)], angles = between(random, 0, ANGLES.length - 1), paletteFault = random() < 0.5 ? between(random, 1, 300) : 0, shared = {};
    const states = pair.map(f => { f.shared = shared; f.at = null; f.inject = null; f.nullLock = false; scene(f, rng(seed)); prepare(f, kind, angles); f.at = fault === 'none' ? null : at; f.nth = nth; f.shells = 0; f.locks = 0; f.inject = faults[fault]; f.paletteFault = paletteFault; return run(f); });
    same(states[0], states[1], `case ${n} (${kind} hooks, angles ${angles}, ${fault} at ${at} ${nth}, palette service fault ${paletteFault})`);
    const outcome = states[0].outcome.error ?? 'drawn';
    if (outcome === 'drawn') drawn++;
    outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1); kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  context.diagnostic(JSON.stringify({ drawn, current: CURRENT.routines, outcomes: [...outcomes], kinds: [...kinds] }));
  for (const [name, calls] of Object.entries(SWITCHED.routines)) assert.equal(calls, 0, `the switched copy runs no ${name}`);
  for (const [name, calls] of Object.entries(CURRENT.routines)) assert.ok(calls > cases / 8, `${name}: ${calls} calls in the current copy`);
  assert.ok(drawn > cases / 5, `${drawn} complete draws`);
});
