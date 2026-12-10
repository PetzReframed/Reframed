// The production-world shortcut of the Ballz drawing kernel
// (web/petz/native-ballz-draw-kernel.js, docs petz/performance/ballz-drawing.md)
// against its strict path. This test loads the kernel twice from its source: as
// it is ('page'), and with the shortcut's gate switched off ('strict'). Both
// copies count their kernel draws. In a shortcut draw they also count the
// deferred unlocks, the locks that take one back, the unlocks made at a flush,
// the checks that end the shortcut, the fallbacks to module code and the
// routines it runs, and whether GlobalLock is a lock recorder where the draw
// starts and where a lock takes an unlock back. A coordinator
// (native-ballz-drawing.js) over each copy draws the same seeded Ballz on
// separate fixtures whose world is made as the page makes its own: the page's
// stack providers (the automatic allocator itself where the page gives it, and
// elsewhere a closure that returns fresh bytes, here filled with 0xa5 and kept
// so that they are compared), no hooks, the heap's own methods, a palette
// 662cd8 published as one value and a plain destination surface, registered
// with markNativeBallzPageWorld. The two must give the same outcome or error,
// pixels, bytes and held pointer tokens of every heap and global allocation,
// automatic frames, frame and heap counts, scanline rows and row count, fuzz
// vectors, random draws, callback calls, last errors and next pointer token,
// over:
// - Eyes, whiskers, textures, paint, lines of every style and mode, attached
//   resources and the clip rectangle's restore (state +e8), on four surface
//   sizes, with the palette published as one value, under 1,024 bytes or in the
//   pixels' buffer.
// - Reuse scenes, whose balls all carry one or two textures in one variant
//   each, so that a draw locks each variant three or more times with nothing
//   that flushes between the locks, as a pet's textured balls do: with no
//   callback at all, or with attached resources between the balls.
// - Pose capture in half the draws, as the page makes it for a pet that the
//   pose worker draws (observe and drawn in browser-ballz-pose-frames.js):
//   before the kernel its lock recorder (recordLocks in
//   browser-ballz-pose-source.js, copied here and registered with
//   markNativeBallzLockRecorder) becomes GlobalLock and nextRandom notes each
//   value, and the coordinator's finally puts both back. The handles each
//   recorder noted, in order and named by their blocks, and the values noted
//   must be the same too.
// - Worlds the shortcut declines: not registered, with a hook, a wrapped
//   GlobalLock (in some with a recorder over it), another destination table,
//   behind a proxy, with another provider or replaced heap methods, or with a
//   palette republished between reads or served by the palette service.
// - Faults at the nth callback (a polygon, an ellipse, a virtual call, the clip
//   restore's frame or a raw memory diagnostic): freed or moved storage,
//   replaced heap methods, a hook, a wrapped GlobalLock, another palette,
//   provider or destination table, freed texture blocks, frames released early
//   and a lock recorder installed, removed or replaced.
// The shortcut must run in most draws and never in the strict copy, start
// every recorded draw it takes under the recorder, and take back more than 100
// deferred unlocks, more than 50 of them under a recorder. The pet draw bench
// (benchmark-native-pet-draw.mjs) prints how many of its timed draws took it,
// and native-ballz-page-shortcut-original.test.mjs draws built pets through both
// paths.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createNativeRuntimeMemory, nativeRuntimeMemoryFor, nativeRuntimeHeldToken, allocateNativeAutomaticBytes } from '../../web/shared/native-runtime-memory.js';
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
// The stack providers the page sets to the automatic allocator itself (the
// kernel reuses the frames of three of them). It gives every other one a closure.
const OWN = new Set([...readFileSync(new URL('browser-native-application.js', web), 'utf8').matchAll(/\bworld\.getNative(\w+)StackBytes=automaticBytes;/g)].map(m => m[1]));
// The shortcut's gate. The strict copy's never opens.
const GATE = ' if(pageWorlds.has(world)&&pageNow(K)){';
// What a shortcut draw counts: a deferred unlock taken back by the next lock
// (recorded where GlobalLock is then a lock recorder), an unlock deferred, one
// made at a flush, a check after a callback that ends the shortcut, a fallback
// to module code, the clip restore, the mode of each line that reaches its
// pixel stage, and a draw that starts with a lock recorder as GlobalLock
// (recorders). The shortcut runs only where GlobalLock is the heap's own or a
// recorder registered over it.
const STEPS = [
  ['{E.pending=false;return E.locked;}', '{E.pending=false;steps.reused++;if(K.world.globalLock!==K.memory.hostServices.globalLock)steps.recorded++;return E.locked;}'],
  ['{E.pending=true;return;}', '{E.pending=true;steps.deferred++;return;}'],
  ['if(E.pending)xUnlock(K,variant);', 'if(E.pending){steps.flushed++;xUnlock(K,variant);}'],
  ['function back(K){if(K.page===true)K.page=pageNow(K);}', 'function back(K){if(K.page===true){K.page=pageNow(K);if(!K.page)steps.backs++;}}'],
  ['function stop(K){if(K.page===true){', 'function stop(K){if(K.page===true){steps.stops++;'],
  ['{effect=true;away(K);effectDraw();back(K);}', '{effect=true;if(K.page===true)steps.effect++;away(K);effectDraw();back(K);}'],
  ['const mode=spanInt(L,4+0x38);', 'const mode=spanInt(L,4+0x38);if(K.page===true)steps.modes[mode]=(steps.modes[mode]??0)+1;'],
  ['K.held=new Map();nativeBallzShortcutDraws++;}', 'K.held=new Map();nativeBallzShortcutDraws++;if(world.globalLock!==memory.hostServices.globalLock)steps.recorders++;}'],
];
// The kernel routines a shortcut draw runs, counted at their heads.
const ROUTINES = [['eyes', 'function drawIris(K,h,index,radius){'], ['whiskers', 'function whiskers(K,h,index){'], ['lines', 'function line(K,h,index){'],
  ['paint', 'function paint(K,h,index){'], ['clipped', 'function clipped(K,surface,pen,P){'], ['textures', 'function lockPixels(K,T){']];
const COUNTS = ['contexts', 'reused', 'deferred', 'flushed', 'backs', 'stops', 'effect', 'recorders', 'recorded', ...ROUTINES.map(([step]) => step)];
async function copy(name) {
  let source = KERNEL;
  const edits = [[GATE, ` steps.contexts++;if(${name === 'strict' ? 'false' : 'pageWorlds.has(world)&&pageNow(K)'}){`], ...STEPS,
    ...ROUTINES.map(([step, head]) => [head, `${head}if(K.page===true)steps.${step}++;`])];
  for (const [current, counted] of edits) { const next = source.replace(current, counted); assert.notEqual(next, source, current); source = next; }
  source += `\nexport const steps={${COUNTS.map(count => `${count}:0`).join(',')},modes:{}};\n`;
  const url = moduleUrl(source), kernel = await import(url);
  const { createNativeBallzDrawing } = await import(moduleUrl(COORDINATOR.replace(/from '(\.\.?\/[^']+)'/g,
    (_, file) => `from '${file === './native-ballz-draw-kernel.js' ? url : new URL(file, web).href}'`)));
  return { name, kernel, steps: kernel.steps, createDrawing: createNativeBallzDrawing };
}
const PAGE = await copy('page'), STRICT = await copy('strict');

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const between = (random, low, high) => low + Math.floor(random() * (high - low + 1));
const digest = bytes => createHash('sha1').update(bytes).digest('hex').slice(0, 16);
const BALL_COUNT = 12, LINE_ROWS = 8;
const STACKS = ['BallzDrawing', 'BallzLineDrawing', 'SurfaceLine', 'BallzPen', 'BallzPaint', 'BallzWhiskers', 'WhiskerLine', 'BallzIris', 'BallzClip', 'BallzDrawOrder', 'FilledCircle', 'ThinCircle', 'ThickCircle', 'ClippedCircle', 'CircleTexture', 'HighlightCircle', 'SurfaceBlit'];
// The destination's virtual calls where its table is not the plain surface's (0x5aa34c).
const VIRTUALS = ['invokeNativeSurfaceCircleVirtual', 'invokeNativeClippedCircleVirtual', 'invokeNativeFilledCircleVirtual', 'invokeNativeThinCircleVirtual',
  'invokeNativeThickCircleVirtual', 'invokeNativeRotatedCircleVirtual', 'invokeNativeSurfaceLineVirtual', 'invokeNativeWhiskerSurfaceVirtual', 'invokeNativeCircleTextureSurfaceVirtual'];
const HOOKS = ['drawNativeBallzIris459ba0', 'drawNativeBallzWhiskers458f00', 'drawNativeSurfaceCircle467500', ...VIRTUALS];
const OTHER_TABLE = Object.freeze({ address: 0x5a1234 });

// The world of the page (see above) with its palette 662cd8 published as one
// value ('plain'), under 1,024 bytes ('short'), in the pixels' buffer ('alias'),
// republished with another owner on every third read ('republished'), or absent
// so that every reader calls the palette service, which can fail at a chosen
// call ('service'). Its callbacks log their calls and run the case's fault at
// its nth callback. The fixture keeps every heap and global allocation (owned).
function fixture(copy, W, H, palette) {
  const random = rng(0x5eed), owned = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => { const raw = new Uint8Array(n).fill(0xa5); owned.push(raw); return raw; } }), platform = createBrowserSurfacePlatform(heap);
  const alloc = n => heap.hostServices.allocateNativePetConstruction(n), info = alloc(1064); info.fill(0);
  const header = new DataView(info.buffer, info.byteOffset, info.length); header.setUint32(0, 40, true); header.setUint16(12, 1, true);
  const stacks = [], calls = [], f = { copy, palette, heap, alloc, owned, stacks, calls, inject: null, nth: 0, callbacks: 0, W, H, paletteReads: 0, paletteCalls: 0, paletteFault: 0, registered: true, unrecord: null };
  const world = { ...heap.hostServices, ...platform.hostServices, global662cb0: info, getShlGlobals: () => null };
  // The clip restore's surface copies select both surfaces into memory contexts.
  world.global6626b4 = world.createCompatibleDC(null); world.global6626b8 = world.createCompatibleDC(null);
  f.callback = () => { if (f.nth > 0 && ++f.callbacks === f.nth) { const fault = f.inject; f.inject = null; fault?.(f); } };
  for (const name of STACKS) world[`getNative${name}StackBytes`] = OWN.has(name) ? allocateNativeAutomaticBytes : n => { const raw = allocateNativeAutomaticBytes(n).fill(0xa5); stacks.push(raw); if (name === 'BallzClip') f.callback(); return raw; };
  // The surface platform reads the shell's +298 depth while surfaces are built.
  world.getShell = () => f.shell ?? { field298: 24 };
  const surfaces = createNativeWorldRendererSurfaces(world), s = surfaces.constructSurface(alloc(0xac));
  surfaces.initializeSurface(s, { field0: 0, field4: 0, field8: W, fieldc: H }, 24, 0, 1, 1);
  world.global663328 = alloc(96); world.global663530 = alloc(8385); world.global66561c = 0;
  let draws = 0; world.nextRandom = () => (Math.imul(++draws, 0x9e3779b1) >>> 17) & 32767; f.draws = () => draws;
  const screen = createNativeScreenSurface(world); screen.constructGlobals(world.global663328); screen.initializeNativeScreenSurface464790(s);
  createNativeLineScanlines(world).constructGlobals(alloc(12), alloc(96));
  world.global663388 = Uint8Array.from({ length: 256 }, () => random() * 256 | 0);
  const pixels = s.field94; for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256 | 0;
  const colors = Uint8Array.from({ length: 1024 }, () => random() * 256 | 0), other = Uint8Array.from({ length: 1024 }, () => random() * 256 | 0), short = colors.subarray(0, between(random, 64, 1020));
  world.getNativeBitmapDibPalette = () => { if (++f.paletteCalls === f.paletteFault) throw new RangeError('palette service failed'); return colors; };
  f.setPalette = () => {
    delete world.global662cd8;
    if (palette === 'republished') Object.defineProperty(world, 'global662cd8', { configurable: true, enumerable: true, get: () => ++f.paletteReads % 3 === 0 ? other : colors });
    else if (palette !== 'service') world.global662cd8 = palette === 'short' ? short : palette === 'alias' ? pixels : colors;
  };
  world.drawNativeSurfacePolygon43f670 = (surface, polygon, a, b) => { calls.push(['polygon', [...heap.bytes(polygon)], a, b]); f.callback(); };
  world.drawNativeSurfaceEllipse43f8e0 = (surface, rect, a, b) => { calls.push(['ellipse', [...heap.bytes(rect)], a, b]); f.callback(); };
  world.reportRawMemoryDiagnostic = (...args) => { calls.push(['diagnostic', ...args]); f.callback(); };
  world.getNativeBallzDrawingCartesian = () => f.frame;
  world.invokeNativeBallzDrawingVirtual = (actor, value, table, slot, destination, part) => { calls.push(['virtual', table?.address, slot, part]); f.callback(); };
  // Pose capture in a recorded case, as the page's (observe and drawn in
  // browser-ballz-pose-frames.js): before the kernel a lock recorder becomes
  // GlobalLock and nextRandom notes each value, and the coordinator's finally,
  // after the kernel's last flush, puts both back.
  world.nativeBallzPoseFrames = {
    observe() { if (!f.recorded) return; f.unrecord = recordLocks(f); world.nextRandom = () => { const value = f.nextRandom(); f.randoms.push(value); return value; }; },
    drawn() { f.unrecord?.(); f.unrecord = null; world.nextRandom = f.nextRandom; },
  };
  Object.assign(f, { world, pixels, other, surface: s, table: heap.readPointer(s, 0), lock: world.globalLock, nextRandom: world.nextRandom, api: copy.createDrawing(world), proxied: copy.createDrawing(new Proxy(world, {})),
    providers: Object.fromEntries(STACKS.map(name => [`getNative${name}StackBytes`, world[`getNative${name}StackBytes`]])),
    modules: { iris: createNativeBallzIris(world), whiskers: createNativeBallzWhiskers(world), circle: createNativeSurfaceCircle(world) },
    methods: { bytes: heap.bytes, readPointer: heap.readPointer, writePointer: heap.writePointer }, images: createNativeTextureImages(world), raw: createNativeRawMemory(world) });
  f.setPalette(); f.unmark = copy.kernel.markNativeBallzPageWorld(world);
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
// The scene of the eyes and whiskers kernel test (native-ballz-eyes-whiskers-kernel.test.mjs)
// with more callbacks (attached resources, the polygon line styles 1 and 2 and
// ellipse pens), more paint rows, and the clip rectangle's restore on about a
// fifth of the draws. A reuse scene ('quiet' or 'resources') draws only its six
// to twelve balls, all inside the surface and no wider with their fuzz than the
// 32x32 textures. Each ball carries one of one or two textures in a colour whose
// shade digit is that texture's own and is not shaded, so that each texture is
// drawn in one variant. There are no eyes, whiskers, lines, paint, ellipses,
// clip restore or texture angle. A quiet scene makes no callback, so that no
// fault reaches it, and a resources scene draws an attached resource after
// about a quarter of its balls, whose calls flush the held locks.
function scene(f, random, reuse) {
  const { heap, W, H } = f, int = (low, high) => between(random, low, high), chance = p => random() < p;
  const count = int(reuse ? 6 : 4, BALL_COUNT), added = reuse ? 0 : int(0, Math.min(3, BALL_COUNT - count)), total = count + added;
  const left = int(-4, 8), top = int(-4, 8), right = left + int(20, W), bottom = top + int(20, H);
  const ballz = prepareNativeBallzStorage(heap, f.alloc(0xb220)); heap.bytes(ballz).fill(0);
  const model = record(f, 0x1e274, 0x20, 0x1e2a0), state = record(f, 0x134, 0x40, 0x200), retained = record(f, 0x20), shell = record(f, 8), textures = f.alloc(BALL_COUNT * 4); textures.fill(0);
  const frame = chance(0.5) ? nativeBallzFrameStorage(f.alloc(0x550)) : record(f, 0x550), points = f.alloc(BALL_COUNT * 10);
  const pool = Array.from({ length: int(1, reuse ? 2 : 3) }, () => texture(f, random)), paints = [], digits = reuse ? pool.map(() => int(0, 9)) : null;
  heap.bytes(frame).fill(0); points.fill(0); heap.writePointer(frame, 0x544, points); if (!Object.hasOwn(frame, 'field544')) Object.defineProperty(frame, 'field544', { get: () => heap.readPointer(frame, 0x544) });
  heap.writePointer(state, 0xe4, retained); put(f, state, 0x78, chance(0.2) ? int(1, 3) : 0);
  // The clip rectangle's restore (459040): the strips of the bounds outside
  // +f0..+fc are copied back from before the draw, at the first ball whose depth
  // is under +ec plus +100, or after the last ball.
  if (!reuse && chance(0.2)) { const x = (left + right) >> 1, y = (top + bottom) >> 1; put(f, state, 0xe8, 1, 1); put(f, state, 0xec, int(-30, 30)); put(f, state, 0x100, int(-10, 10));
    put(f, state, 0xf0, int(left, x)); put(f, state, 0xf8, int(x, right)); put(f, state, 0xf4, int(top, y)); put(f, state, 0xfc, int(y, bottom)); }
  for (const o of [0x40, 0x44, 0x48, 0x4c, 0x54, 0x58, 0x5c]) put(f, state, o, int(-128, 128));
  put(f, shell, 4, !reuse && chance(0.1) ? 1 : 0, 1); put(f, shell, 5, chance(0.1) ? 1 : 0, 1);
  ballz.field184 = model; ballz.field150 = count; ballz.field10c0 = added; ballz.field10dc = textures; put(f, ballz, 0x78e8, chance(0.5) ? 1 : 0, 1); put(f, ballz, 0x9c8, chance(0.05) ? 1 : 0, 1);
  for (let i = 0; i < total; i++) ballz.field9a20[i] = i;
  for (let i = 0; i < added; i++) ballz.field9cc[i] = int(-1, 2);
  // The XColor type of every ball and iris: a circle, or now and then an
  // ellipse (1, 2) that the world draws. Line styles 1 and 2 are polygons that
  // the world draws, and style 3 draws nothing.
  put(f, model, 0x3224, !reuse && chance(0.12) ? int(1, 2) : 0); put(f, model, 0x3228, chance(0.2) ? int(1, 3) : 0); put(f, model, 0x3230, int(0, 5));
  for (const o of [0x870, 0x874, 0x878, 0x880, 0x884, 0x888, 0x88c, 0x894, 0x8a0, 0x8a4, 0x8a8, 0x8ac]) put(f, model, o, -1);
  put(f, frame, 0, int(-4, 4), 2); put(f, frame, 2, int(-4, 4), 2); put(f, frame, 0x12c, int(0, 40));
  for (let i = 0; i < total; i++) {
    const radius = reuse ? int(3, 11) : chance(0.1) ? 0 : int(1, 14), margin = reuse ? radius + 16 : 4;
    put(f, frame, 0x144 + i * 2, radius, 2); put(f, points, i * 10, int(margin, W - margin), 2); put(f, points, i * 10 + 2, int(margin, H - margin), 2); put(f, points, i * 10 + 4, int(-40, 40), 2);
    for (let k = 6; k < 9; k++) put(f, points, i * 10 + k, int(-128, 127), 1);
    put(f, model, 0x74 + i * 4, !reuse && chance(0.2) ? [8, 11, 12, 14][int(0, 3)] : 0); put(f, model, 0xd7d4 + i * 4, reuse ? 10 + 10 * int(0, 13) + digits[i % pool.length] : int(-2, 160)); put(f, model, 0xe7d4 + i * 4, int(-1, 255));
    put(f, model, 0x1da70 + i * 4, int(0, 4)); put(f, model, 0x1ca70 + i * 4, int(0, 4)); put(f, model, 0xefd4 + i * 4, [-1, -1, -1, 0, -2, 1, 3, -1][int(0, 7)]);
    put(f, model, 0x35cc + i, 0, 1); put(f, model, 0x8e0 + i * 20, !reuse && chance(0.5) ? 1 : 0, 1); ballz.fielda220[i] = reuse ? 0 : int(-6, 6); put(f, ballz, 0x78e9 + i, chance(0.3) ? 1 : 0, 1); put(f, ballz, 0x10f0 + i * 52, int(-300, 300)); put(f, ballz, 0x10f4 + i * 52, int(-300, 300));
    for (let j = 0; j < 9; j++) put(f, ballz, 0x10f8 + i * 52 + j * 4, (j % 4 === 0 ? 256 : 0) + int(-90, 90));
    if (reuse || chance(0.5)) heap.writePointer(textures, i * 4, pool[reuse ? i % pool.length : int(0, pool.length - 1)]);
    // PaintBall rows (474640/4748d0): direction, size, colour, texture and placement fields.
    if (!reuse && chance(0.2)) { const rows = int(1, 3), storage = f.alloc(rows * 0x90); storage.fill(0);
      for (let r = 0; r < rows; r++) { const view = new DataView(storage.buffer, storage.byteOffset + r * 0x90, 0x90);
        for (let k = 0; k < 3; k++) view.setFloat64(k * 8, random() * 2 - 1, true);
        view.setInt32(0x18, int(10, 90), true); view.setInt32(0x1c, chance(0.5) ? 0 : int(4, 30), true); view.setInt32(0x34, int(-1, 2), true); view.setInt32(0x38, int(0, 160), true);
        view.setInt32(0x3c, int(-120, 120), true); view.setInt32(0x40, int(-120, 120), true); view.setUint8(0x44, chance(0.2) ? 1 : 0); view.setInt32(0x48, chance(0.3) ? int(0, 14) : -1, true);
        view.setInt32(0x54, int(-1, 255), true); view.setInt32(0x58, int(0, 7), true); view.setInt32(0x68, [-1, -1, 1, 2][int(0, 3)], true); }
      heap.writePointer(model, 0x8e4 + i * 20, storage); put(f, model, 0x8e8 + i * 20, rows); paints.push(storage); }
    // Whiskers (458f00): one to three lines from this ball, by row id.
    if (!reuse && chance(0.45)) { const n = int(1, 3); put(f, model, 0x100d4 + i * 12, n); for (let k = 0; k < n; k++) put(f, model, 0x100d8 + i * 12 + k, int(0, 3), 1); }
    const lines = !reuse && chance(0.4) ? int(1, 3) : 0; put(f, model, 0x87d4 + i * 40, lines); put(f, model, 0x87f8 + i * 40, chance(0.3) ? 1 : 0, 1);
    for (let k = 0; k < lines; k++) put(f, model, 0x87d4 + i * 40 + 4 + k, int(0, LINE_ROWS - 1), 1);
  }
  // Whisker rows: the target ball and the colour. The BallState's +4 jitters
  // each line by one random draw when it is a multiple of 6.
  for (let id = 0; id < 4; id++) { put(f, model, 0x10014 + id * 12 + 4, int(0, total - 1)); put(f, model, 0x10014 + id * 12 + 8, chance(0.1) ? -1 : int(0, 255)); }
  put(f, state, 4, chance(0.5) ? 6 * int(0, 42) : int(0, 255)); for (let k = 0; k < 15; k++) put(f, ballz, 0x7aec + k * 4, int(-1, 160));
  if (chance(0.5)) { const paintTextures = f.alloc(12); paintTextures.fill(0); for (let k = 0; k < 3; k++) if (chance(0.7)) heap.writePointer(paintTextures, k * 4, pool[int(0, pool.length - 1)]); heap.writePointer(model, 0x8cc, paintTextures); }
  // Attached resources (retained rows +c) on some balls, and the head resource
  // at +18, each drawn through the world's virtual call.
  if (reuse ? reuse === 'resources' : chance(0.5)) { const attached = reuse ? total : int(1, total), rows = f.alloc(attached * 16); rows.fill(0); heap.writePointer(retained, 0, rows); put(f, retained, 4, attached);
    for (let k = 0; k < attached; k++) if (chance(reuse ? 0.25 : 0.5)) { const r = f.alloc(4); heap.writePointer(r, 0, { address: 0x1000 + k }); heap.writePointer(rows, k * 16 + 12, r); }
    if (chance(0.5)) { const r = f.alloc(4); heap.writePointer(r, 0, { address: 0x2000 }); heap.writePointer(retained, 0x18, r); }
    for (let i = 0; i < total; i++) if (!reuse && chance(0.1)) put(f, model, 0x35cc + i, 1, 1); }
  // Eyes (459ba0): two base balls inside the surface, each with an iris ball
  // near it, closed, open or between, looking at its iris ball, at the iris ball
  // moved by +80/+84 or ahead.
  if (!reuse && chance(0.85)) {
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
  // Line rows (458e30): their two balls, style, widths, colours and mode (+20).
  for (let id = 0; id < LINE_ROWS; id++) { const row = 0x37d4 + id * 40;
    for (const [o, v] of [[0, int(0, total - 1)], [4, int(0, total - 1)], [8, int(-2, 9)], [0xc, int(-10, 150)], [0x10, int(-10, 150)], [0x14, int(-1, 160)], [0x18, int(-1, 255)], [0x1c, int(-1, 255)], [0x20, int(-1, 2)]]) put(f, model, row + o, v);
    put(f, model, row + 0x24, chance(0.3) ? 1 : 0, 1);
  }
  Object.assign(f, { ballz, model, state, frame, points, shell, textures, paints, list: [...new Set([...Array(total).keys()].map(i => heap.readPointer(textures, i * 4)).filter(Boolean))], bounds: { field0: left, field4: top, field8: right, fieldc: bottom } });
}
// Each case starts in the page's world: no hook or virtual call, the page's
// providers and GlobalLock, the fixture's palette and the plain destination
// table, registered, drawn without a proxy, with nothing noted by pose capture.
function reset(f) {
  const { world } = f;
  for (const name of HOOKS) delete world[name];
  Object.assign(world, f.providers); world.globalLock = f.lock; f.setPalette(); f.heap.writePointer(f.surface, 0, f.table);
  if (!f.registered) { f.unmark = f.copy.kernel.markNativeBallzPageWorld(world); f.registered = true; }
  f.drawing = f.api; f.inject = null; f.nth = 0; f.recorders = []; f.randoms = [];
}
// Pose capture's lock recorder (recordLocks in browser-ballz-pose-source.js):
// GlobalLock called as it was called, with a handle's block noted at its first
// lock, registered with the copy's kernel. Each one keeps its own blocks and
// list (the page's share one per pose source), so that a lock left out under a
// recorder installed in mid-draw would show. Returns the function that puts
// back the GlobalLock it wraps.
function recordLocks(f) {
  const { world } = f, shared = world.globalLock, blocks = new WeakMap(), fresh = [];
  const recorder = function (handle) { const block = shared.call(this, handle); if (block instanceof Uint8Array && handle !== null && typeof handle === 'object' && !blocks.has(handle)) { blocks.set(handle, block); fresh.push(handle); } return block; };
  f.copy.kernel.markNativeBallzLockRecorder(recorder, shared); world.globalLock = recorder; f.recorders.push({ blocks, fresh });
  return () => { world.globalLock = shared; };
}
// A hook logs its call and hands it to its module, so that the draw goes on.
function hook(f, kind) {
  const { world, heap, calls, modules: { iris, whiskers, circle } } = f;
  if (kind === 'iris') world.drawNativeBallzIris459ba0 = (...args) => { calls.push(['iris', args[5], args[7]]); return iris.draw(...args); };
  else if (kind === 'whiskers') world.drawNativeBallzWhiskers458f00 = (...args) => { calls.push(['whiskers', args[5]]); return whiskers.draw(...args); };
  else world.drawNativeSurfaceCircle467500 = (surface, pen) => { calls.push(['circle', [...heap.bytes(pen)]]); return circle.draw(surface, pen); };
}
// The destination's table made another (5a1234), served by the world's virtual calls.
function otherTable(f) {
  const { world, heap, calls } = f;
  for (const name of VIRTUALS) world[name] = (surface, table, slot, out) => {
    calls.push([name, slot]);
    const bytes = heap.bytes(surface), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    if (slot === 4) return heap.readPointer(surface, 0x94);
    if (slot === 0x10) return view.getInt32(0x1c, true);
    if (slot === 0xc) { out.field0 = 0; out.field4 = 0; out.field8 = view.getInt32(0x14, true); out.fieldc = view.getInt32(0x18, true); return out; }
  };
  heap.writePointer(f.surface, 0, OTHER_TABLE);
}
const wrapWritePointer = f => { const write = f.heap.writePointer; f.heap.writePointer = (...args) => write(...args); };
const wrapLock = f => { f.world.globalLock = handle => f.lock(handle); };
const otherProvider = f => { f.world.getNativeBallzPaintStackBytes = n => f.providers.getNativeBallzPaintStackBytes(n); };
// The worlds the shortcut declines, before the draw. A palette republished
// between reads or served by its service declines every draw of its pair.
const DECLINES = ['unregistered', 'hooked', 'lock', 'table', 'proxy', 'provider', 'methods'];
function decline(f, kind, n) {
  if (kind === 'unregistered') { f.unmark(); f.registered = false; }
  else if (kind === 'hooked') hook(f, ['circle', 'whiskers', 'iris'][n % 3]);
  else if (kind === 'lock') wrapLock(f);
  else if (kind === 'table') otherTable(f);
  else if (kind === 'proxy') f.drawing = f.proxied;
  else if (kind === 'provider') otherProvider(f);
  else if (kind === 'methods') wrapWritePointer(f);
}
const free = (f, v) => f.heap.hostServices.freeNativePetConstruction(f.heap.owner(v));
// What a callback does at the case's nth callback.
const faults = {
  none: null, ballz: f => free(f, f.ballz), model: f => free(f, f.model), frame: f => free(f, f.frame), points: f => free(f, f.points), state: f => free(f, f.state), texture: f => f.list.forEach(t => free(f, t)),
  shifted: f => { f.model.backing = f.heap.bytes(f.heap.owner(f.model), 0x24, 0x1e274); }, foreign: f => { f.model.backing = f.heap.bytes(f.points); },
  bytes: f => { const bytes = f.heap.bytes; f.heap.bytes = (...args) => bytes(...args); }, readPointer: f => { const read = f.heap.readPointer; f.heap.readPointer = (...args) => read(...args); },
  writePointer: wrapWritePointer, hook: f => hook(f, 'circle'), lock: wrapLock, provider: otherProvider, table: otherTable,
  palette: f => { Object.defineProperty(f.world, 'global662cd8', { configurable: true, enumerable: true, writable: true, value: f.other }); },
  getter: f => { Object.defineProperty(f.world, 'global662cd8', { configurable: true, enumerable: true, get: () => f.other }); },
  // The memory blocks (XMemory +18) of the textures' variants freed.
  block: f => { const { heap, world } = f; for (const t of f.list) { const data = heap.readPointer(t, 0x134); for (let k = 0; k < 10; k++) { const v = heap.readPointer(data, 0x154 + k * 4); if (v) world.globalFree(heap.readPointer(v, 0x18)); } } },
  // The previous automatic frame released early. A frame that nothing else
  // reaches stays the provider's own bytes, which no callback can release, so
  // both runs release it only where the page copy's run (the first of the pair)
  // had registered it.
  release: f => { const raw = f.stacks.at(-2); if (f.copy === PAGE) f.shared.release = raw !== undefined && nativeRuntimeMemoryFor(raw) !== null; if (f.shared.release) try { f.heap.releaseStackStorage(raw); } catch {} },
  releaseDraw: f => { try { f.heap.releaseStackStorage(f.stacks[0]); } catch {} },
  // A lock recorder installed where the draw has none, and the draw's removed
  // (as a pet drawn inside another's draw ends its carrier's recording) or
  // replaced by another.
  recorder: f => { if (f.unrecord === null) f.unrecord = recordLocks(f); else { f.unrecord(); f.unrecord = null; } },
  swap: f => { f.unrecord?.(); f.unrecord = recordLocks(f); },
};
// The draw of a case and what it leaves: the last errors are read first, the
// heap's methods are then its own again, and the next pointer token is that of
// a probe allocation made last. Pose capture's drawn came before all of these,
// after the kernel's last flush, where the page settles a captured draw. A lock
// recorder's handles are named by their blocks, in the order it noted them.
function run(f) {
  const { heap, world } = f, live = v => { try { return digest(heap.bytes(v)); } catch (error) { return error.message; } };
  f.calls.length = 0; f.stacks.length = 0; f.callbacks = 0; f.paletteReads = 0; f.paletteCalls = 0;
  const contexts = f.copy.steps.contexts, shortcuts = f.copy.kernel.nativeBallzShortcutDraws;
  let outcome;
  try { outcome = { value: f.drawing.draw({}, f.ballz, f.surface, f.bounds, f.state) ?? null }; } catch (error) { outcome = { error: `${error.name}: ${error.message}` }; }
  const lastError = [heap.hostServices.getLastError(), world.getLastError()], took = f.copy.kernel.nativeBallzShortcutDraws - shortcuts, ran = f.copy.steps.contexts - contexts;
  Object.assign(heap, f.methods);
  const allocations = f.owned.map(raw => `${live(raw)} ${nativeRuntimeHeldToken(raw) ?? '-'}`);
  const scan = [world.global665620, world.global66348c, world.global663490, live(world.global663488)];
  const fuzz = [live(world.global6634a0), ...Array.from({ length: 8 }, (_, k) => { const rows = heap.readPointer(world.global6634a0, k * 12); return rows ? live(rows) : null; })];
  const probe = heap.hostServices.allocateNativePetConstruction(4), next = heap.token(probe); heap.hostServices.freeNativePetConstruction(probe);
  const recorders = f.recorders.map(({ blocks, fresh }) => fresh.map(handle => f.owned.indexOf(blocks.get(handle))));
  return { outcome, took, ran, lastError, pixels: digest(f.pixels), allocations, stacks: f.stacks.map(digest), frames: heap.stackDiagnostics(), heap: heap.diagnostics(), draws: f.draws(), calls: f.calls, scan, fuzz, recorders, randoms: f.randoms, next };
}

test('the Ballz drawing kernel draws a page world through its shortcut as through its strict path', context => {
  assert.ok(['BallzLineDrawing', 'SurfaceLine', 'BallzPen', 'FilledCircle'].every(name => OWN.has(name)), 'the page gives its line, pen and circle frames the automatic allocator itself');
  const random = rng(0x5aa34c), names = Object.keys(faults), cases = 256;
  const sizes = [[96, 80], [160, 112], [128, 96], [224, 168]];
  const palettes = ['plain', 'short', 'alias', 'plain', 'republished', 'plain', 'short', 'alias', 'plain', 'service', 'short', 'plain'];
  const outcomes = new Map(), unfaulted = new Map(), reuses = new Map(), declined = new Map(), changes = new Map(); let pair, taken = 0, drawn = 0, noted = 0;
  for (let n = 0; n < cases; n++) {
    // A fixture pair serves eight successive draws and then retires.
    if (n % 8 === 0) { const [W, H] = sizes[(n >> 3) % sizes.length]; pair = [PAGE, STRICT].map(c => fixture(c, W, H, palettes[(n >> 3) % palettes.length])); }
    // The last of a pair's eight draws declines, and so do all of them with a
    // palette republished between reads or served by its service.
    const { palette } = pair[0], kind = palette === 'republished' || palette === 'service' ? palette : n % 8 === 7 ? DECLINES[(n >> 3) % DECLINES.length] : null;
    // Three of a pair's eight draws are reuse scenes, two quiet and one with
    // resources, except where the palette is under 1,024 bytes: a colour beyond
    // it can end a draw at its first textured ball.
    const reuse = palette === 'short' ? null : n % 8 === 3 ? 'resources' : n % 4 === 1 ? 'quiet' : null;
    // Every fault meets callbacks one to six. The first quarter of the cases has
    // none. From there on a resources scene meets a lock recorder installed,
    // removed or replaced at its first callback, after one of its textured balls.
    const seed = between(random, 1, 1e9), fault = n < cases / 4 ? 'none' : reuse === 'resources' ? ['recorder', 'swap'][(n >> 5) & 1] : names[n % names.length], nth = between(random, 1, 6), paletteFault = palette === 'service' && random() < 0.5 ? between(random, 1, 300) : 0, shared = {};
    const at = fault === 'none' ? 0 : reuse === 'resources' ? 1 : nth;
    // Pose capture records half the draws, alternately within a pair and from
    // one pair to the next: the reuse scenes and the declined draw of even pairs,
    // and the other draws of odd ones.
    const recorded = (n + (n >> 3)) % 2 === 1, started = PAGE.steps.recorders;
    const [page, strict] = pair.map(f => { reset(f); f.shared = shared; scene(f, rng(seed), reuse); if (DECLINES.includes(kind)) decline(f, kind, n); f.nth = at; f.inject = faults[fault]; f.paletteFault = paletteFault; f.recorded = recorded; return run(f); });
    const label = `case ${n} (${palette} palette, ${kind ?? 'page world'}, ${reuse ?? 'mixed'} scene${recorded ? ' with its locks recorded' : ''}, ${fault} at callback ${at}, palette service fault ${paletteFault})`;
    assert.deepEqual({ ...strict, took: 0 }, { ...page, took: 0 }, label);
    assert.equal(strict.took, 0, `${label}: the strict copy takes no shortcut`);
    assert.equal(page.took, kind === null ? page.ran : 0, `${label}: the shortcut draws of the page copy`);
    assert.equal(PAGE.steps.recorders - started, recorded && kind === null ? page.ran : 0, `${label}: the shortcut draws that start under the lock recorder`);
    taken += page.took; noted += page.recorders.reduce((sum, handles) => sum + handles.length, 0);
    // The shortcut draws in which a lock recorder was installed, removed or
    // replaced at a callback.
    if (page.took > 0 && pair[0].inject === null && (fault === 'recorder' || fault === 'swap')) { const change = !recorded ? 'installed' : fault === 'recorder' ? 'removed' : 'replaced'; changes.set(change, (changes.get(change) ?? 0) + 1); }
    if (kind !== null) declined.set(kind, (declined.get(kind) ?? 0) + 1);
    const outcome = page.outcome.error ?? 'drawn';
    if (outcome === 'drawn') drawn++;
    outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1);
    // The draws that no fault reached (an error there comes from the scene or
    // the palette), and the reuse scenes drawn in the page's world.
    if (faults[fault] === null || pair[0].inject !== null) unfaulted.set(outcome, (unfaulted.get(outcome) ?? 0) + 1);
    if (reuse && kind === null) { const key = `${reuse}: ${outcome}`; reuses.set(key, (reuses.get(key) ?? 0) + 1); }
  }
  context.diagnostic(JSON.stringify({ taken, drawn, declined: [...declined], steps: PAGE.steps, outcomes: [...outcomes], unfaulted: [...unfaulted], reuse: [...reuses], noted, changes: [...changes] }));
  assert.equal(PAGE.kernel.nativeBallzShortcutDraws, taken, 'the counter counts the draws that took the shortcut');
  assert.equal(STRICT.kernel.nativeBallzShortcutDraws, 0, 'the strict copy takes no shortcut');
  assert.deepEqual({ ...STRICT.steps, contexts: 0 }, Object.fromEntries(Object.entries(STRICT.steps).map(([step, value]) => [step, typeof value === 'object' ? {} : 0])), 'the strict copy counts no shortcut step');
  assert.ok(taken > cases / 2, `${taken} of ${cases} draws took the shortcut`);
  for (const step of COUNTS.slice(1)) if (step !== 'stops') assert.ok(PAGE.steps[step] > 0, `shortcut draws: ${PAGE.steps[step]} ${step}`);
  // In a quiet scene each variant is locked once to build it and once to
  // remember the lock, and every later lock takes a deferred unlock back: six to
  // twelve textured balls in one or two variants in each of those draws.
  assert.ok(PAGE.steps.reused > 100, `shortcut draws: ${PAGE.steps.reused} reused`);
  // The quiet scenes of even pairs are recorded: each lock there that takes a
  // deferred unlock back leaves a call of the recorder out.
  assert.ok(PAGE.steps.recorded > 50, `shortcut draws: ${PAGE.steps.recorded} reused under a lock recorder`);
  for (const change of ['installed', 'removed', 'replaced']) assert.ok(changes.get(change) > 0, `shortcut draws with a lock recorder ${change} at a callback`);
  for (const mode of [-1, 0, 1]) assert.ok(PAGE.steps.modes[mode] > 0, `shortcut draws: ${PAGE.steps.modes[mode] ?? 0} lines of mode ${mode}`);
  for (const kind of [...DECLINES, 'republished', 'service']) assert.ok(declined.get(kind) > 0, `declined: ${kind}`);
  assert.ok(drawn > cases / 5, `${drawn} complete draws`);
});
