// Seventeenth speed pass: the Ballz kernel's line routines (45a570 line and
// 4684a0 surface line, with the 468470 raster's fuzz path) and the circle
// texture window (4643d0) no longer make reader closures per call, and the
// raster makes the scanline accessor object only to grow the fuzz vector.
// The former kernel
// (native-ballz-draw-kernel-seventeenth-reference.js) and the current one are
// loaded with their internal routines exported and run on identical seeded
// heaps whose world logs every property read and write in order. Surfaces,
// textures and receivers take the direct, projected and callback paths; some
// cases install world hooks, make a callback replace the heap's view method,
// republish the palette between reads, free storage or use short receivers. World logs, outcomes, every touched
// byte, released frames and RNG draws must match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nativeRuntimeSpan, createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeLineScanlines } from '../web/native-line-scanlines.js';
import { createNativeScreenSurface } from '../web/native-screen-surface.js';
import { createNativeHeapRecordViews } from '../web/native-actor-storage.js';
import { NATIVE_TEXTURE_VTABLE } from '../web/native-texture-images.js';

const web = new URL('../web/', import.meta.url).href;
async function kernelOf(url) {
  const source = readFileSync(new URL(url, import.meta.url), 'utf8').replace(/from '(?:\.\.\/web\/|\.\/)([^']+)'/g, (_, f) => `from '${web}${f}'`);
  return import('data:text/javascript;base64,' + Buffer.from(source + '\nexport {line,surface,raster,prepareTexture};\n').toString('base64'));
}
const OLD = await kernelOf('./native-ballz-draw-kernel-seventeenth-reference.js'), NEW = await kernelOf('../web/native-ballz-draw-kernel.js');
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SURFACE = Object.freeze({ address: 0x5aa34c }), TEXTURE = Object.freeze({ address: 0x5ab550 }), OTHER = Object.freeze({ address: 0x5a0000 });

function scene(seed, kind) {
  const random = rng(seed), int = (a, b) => a + Math.floor(random() * (b - a + 1)), chance = p => random() < p;
  const log = [], allocations = [], stacks = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n).fill(int(0, 255)); if (n <= 0x8000) for (let i = 0; i < n; i++) b[i] = int(0, 255); allocations.push(b); return b; } });
  const alloc = heap.hostServices.allocateNativePetConstruction;
  const d = (p, o, v) => new DataView(p.buffer, p.byteOffset, p.byteLength).setInt32(o, v, true);
  const fill = p => { for (let i = 0; i < p.length; i++) p[i] = int(0, 255); return p; };
  const world = { ...heap.hostServices, global663328: alloc(96), global663388: fill(alloc(256)), global662cd8: fill(alloc(1024)) };
  let draws = 0; world.nextRandom = () => (Math.imul(++draws, 0x9e3779b1) >>> 17) & 32767;
  createNativeScreenSurface(world).constructGlobals(world.global663328);
  createNativeLineScanlines(world).constructGlobals(alloc(12), alloc(96));
  // Some palettes are published anew between reads (another owner every third read).
  if (chance(0.1)) { const first = world.global662cd8, other = fill(alloc(1024)); let reads = 0; Object.defineProperty(world, 'global662cd8', { configurable: true, enumerable: true, get: () => (++reads % 3 === 0 ? other : first) }); }
  const frame = n => { const b = new Uint8Array(n).fill(int(0, 255)); stacks.push(b); return b; };
  world.getNativeSurfaceLineStackBytes = n => frame(n);
  world.getNativeBallzLineDrawingStackBytes = n => frame(n);
  const shell = alloc(16); shell[4] = chance(0.08) ? 1 : 0; shell[5] = chance(0.05) ? 1 : 0; world.getShell = () => shell;
  // A surface: table +0, origin +c/+10, size +14/+18, stride +1c, pixels +94.
  const surface = (table, size) => {
    const s = alloc(size), w = int(20, 70), h = int(20, 70), stride = w * 3 + int(0, 3);
    if (size >= 0x98) { heap.writePointer(s, 0, table); heap.writePointer(s, 0x94, alloc(stride * h + 64)); }
    d(s, 0xc, int(-4, 4)); d(s, 0x10, int(-4, 4)); d(s, 0x14, w); d(s, 0x18, h); d(s, 0x1c, stride);
    return s;
  };
  const r = random();
  const destination = surface(r < 0.8 ? SURFACE : r < 0.9 ? OTHER : TEXTURE, r > 0.97 ? 0x40 : 0xac);
  // A texture: table +0, rectangle +4..+10, stride +14, recolor fields +11c..+140.
  const texture = () => {
    const t = alloc(chance(0.1) ? 0x60 : 0x150), w = int(4, 90), h = int(4, 90);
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
    if (slot === 4) return alloc(int(4000, 30000));
    if (slot === 0x10) return int(30, 300);
    if (slot === 0xc) { const out = args[3]; if (out && typeof out === 'object') { out.field0 = int(-3, 3); out.field4 = int(-3, 3); out.field8 = int(10, 90); out.fieldc = int(10, 90); return out; } return null; }
    return undefined;
  };
  if (chance(0.1)) world.invokeNativeSurfaceLineVirtual = callback('invokeNativeSurfaceLineVirtual');
  else world.invokeNativeSurfaceLineVirtual = (...a) => { const v = callback('invokeNativeSurfaceLineVirtual')(...a); return a[2] === 0xc && chance(0.5) ? a[3] : v; };
  if (chance(0.15)) world.invokeNativeTextureSurfaceVirtual = callback('invokeNativeTextureSurfaceVirtual');
  if (chance(0.05)) world.drawNativeSurfacePolygon43f670 = callback('drawNativeSurfacePolygon43f670');
  if (chance(0.05)) world.recolorNativeBallzLineTexture492360 = callback('recolorNativeBallzLineTexture492360');
  if (chance(0.03)) world.drawNativeSurfaceLine4684a0 = callback('drawNativeSurfaceLine4684a0');
  const logged = new Proxy(world, {
    get(t, k, rec) { if (typeof k === 'string') log.push(`get ${k}`); return Reflect.get(t, k, rec); },
    set(t, k, v, rec) { log.push(`set ${String(k)}`); return Reflect.set(t, k, v, rec); },
  });
  const K = { world: logged, memory: heap, methods: [heap.bytes, heap.createByteAccess, heap.readPointer, heap.writePointer, heap.bindView], spans: new Map(),
    textures: { invoke: callback('textures.invoke') }, lineDrawing: null, surfaceLine: null, scan: null };
  // The line pen (+4 of a 64-byte line frame; its texture pointer slot is +14).
  const pen = (L, raw) => {
    const s = (o, v) => d(raw, 4 + o, v);
    s(0, chance(0.9) ? 0 : int(1, 3)); s(4, int(0, 255)); s(8, chance(0.3) ? -1 : int(0, 255)); s(0xc, int(-2, 12));
    heap.writePointer(raw, 0x14, chance(0.45) ? texture() : null); s(0x14, int(-3, 3)); raw[4 + 0x18] = int(0, 1);
    for (const o of [0x1c, 0x20, 0x24, 0x28]) s(o, int(-10, 80));
    s(0x2c, int(1, 9)); s(0x30, int(1, 9)); s(0x34, chance(0.3) ? -1 : int(0, 255)); s(0x38, [-1, 0, 1, 1, 2][int(0, 4)]);
  };
  return { random, int, chance, log, heap, alloc, d, world, K, destination, pen, texture, stacks, allocations, draws: () => draws, setDraws: v => { draws = v; } };
}
const fnv = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return (h >>> 0).toString(16) + ':' + b.length; };
// A frame's state after the call: live, or gone (released, or since the
// typed-array push a kernel frame that was never registered: both refuse access).
const GONE = new Set(['Native runtime memory requires allocation that has not been freed.', 'Native runtime memory requires owned allocation.']);
function snapshot(sc) {
  const read = f => { try { return f(); } catch (error) { return error.message; } };
  const frame = s => { const state = read(() => (sc.heap.bytes(s), 'live')); return GONE.has(state) ? 'gone' : state; };
  return JSON.stringify([sc.draws(), sc.stacks.map(s => fnv(s) + frame(s)), sc.allocations.map(fnv),
    read(() => [sc.world.global66348c, sc.world.global663490, sc.world.global665620])]);
}
function runSurface(kernel, seed) {
  const sc = scene(seed, { replace: seed % 7 === 0 });
  const raw = new Uint8Array(0x40).fill(sc.int(0, 255)); sc.stacks.push(raw); sc.heap.registerStackStorage(raw); sc.pen(null, raw);
  if (sc.chance(0.03)) sc.heap.releaseStackStorage(raw);
  if (sc.chance(0.03)) delete sc.world.global663388;
  let outcome = 'ok';
  try { const L = nativeRuntimeSpan(raw) ?? { life: { freed: true } }; kernel.surface(sc.K, sc.destination, raw, L); } catch (error) { outcome = String(error.message); }
  return { outcome, out: [outcome, sc.log.join(';'), snapshot(sc)] };
}
// 45a570 needs the coordinator context: the Ballz (model +184, textures +10dc,
// base +150, bytes +9c8/+78e9), the model's line rows +37d4, its frame's radii
// +144 and points (+544), and the coordinator's offset at +1c of its frame.
function runLine(kernel, seed) {
  const sc = scene(seed, { replace: seed % 5 === 0 }), { int, chance, heap, alloc, d } = sc;
  const ballz = alloc(0xb220), model = alloc(0xd900), textures = alloc(64), points = alloc(400), frame = alloc(0x600), coordinator = new Uint8Array(0x294).fill(int(0, 255));
  heap.registerStackStorage(coordinator); sc.stacks.push(coordinator);
  heap.writePointer(ballz, 0x184, model); heap.writePointer(ballz, 0x10dc, textures); d(ballz, 0x150, int(4, 12)); ballz[0x9c8] = chance(0.05) ? 1 : 0;
  for (let i = 0; i < 16; i++) { heap.writePointer(textures, i * 4, chance(0.6) ? sc.texture() : null); ballz[0x78e9 + i] = chance(0.15) ? 1 : 0; model[0x35cc + i] = chance(0.06) ? 1 : 0;
    new DataView(frame.buffer, frame.byteOffset).setInt16(0x144 + i * 2, chance(0.08) ? 0 : int(1, 20), true);
    new DataView(points.buffer, points.byteOffset).setInt16(i * 10, int(0, 60), true); new DataView(points.buffer, points.byteOffset).setInt16(i * 10 + 2, int(0, 60), true);
    d(model, 0xd7d4 + i * 4, int(0, 200)); }
  heap.writePointer(frame, 0x544, points); d(model, 0x3228, chance(0.9) ? 0 : int(1, 3));
  const index = int(0, 15), row = index * 40 + 0x37d4;
  d(model, row, int(0, 15)); d(model, row + 4, int(0, 15)); d(model, row + 8, int(-2, 9)); d(model, row + 0xc, int(0, 120)); d(model, row + 0x10, int(0, 120));
  d(model, row + 0x14, chance(0.2) ? -1 : chance(0.2) ? -2 : int(0, 200)); d(model, row + 0x18, chance(0.3) ? -1 : int(0, 255)); d(model, row + 0x1c, chance(0.3) ? -1 : int(0, 255)); d(model, row + 0x20, [-1, 0, 1, 1, 2][int(0, 4)]);
  d(coordinator, 0x1c, int(-5, 5)); d(coordinator, 0x20, int(-5, 5));
  const K = Object.assign(sc.K, { ballz, Z: nativeRuntimeSpan(ballz), S: nativeRuntimeSpan(coordinator), active: new Int32Array(16).map(() => chance(0.1) ? 0 : 1), shade: new Int32Array(16).map(() => int(-6, 6)), frame, frameDirect: true });
  let outcome = 'ok';
  try { kernel.line(K, { destination: sc.destination, frame, offset: null }, index); } catch (error) { outcome = String(error.message); }
  return { outcome, out: [outcome, sc.log.join(';'), snapshot(sc)] };
}
// 4643d0 for a body pen P (texture +10, fuzz +c, angle pair +30) over a
// surface, writing its stride output into the body frame O at +1c.
function runTexture(kernel, seed) {
  const sc = scene(seed, { replace: seed % 6 === 0 }), { int, chance, heap, alloc, d, world } = sc;
  world.getNativeCircleTextureStackBytes = n => { const b = new Uint8Array(n).fill(int(0, 255)); sc.stacks.push(b); return b; };
  if (chance(0.95)) world.invokeNativeCircleTextureSurfaceVirtual = (...a) => { sc.log.push(`circleSurface(${a[2]})`); return int(30, 300); };
  const coordinator = new Uint8Array(0x80).fill(int(0, 255)), scratch = new Uint8Array(0x30).fill(int(0, 255));
  for (const b of [coordinator, scratch]) { heap.registerStackStorage(b); sc.stacks.push(b); }
  const texture = sc.texture();
  if (texture.length >= 0x144 && chance(0.9)) { const data = alloc(0x184); d(data, 0x17c, chance(0.02) ? 0 : int(1, 40)); d(data, 0x180, chance(0.02) ? 0 : int(1, 40)); heap.writePointer(texture, 0x134, data); }
  if (texture.length >= 0xa0 && chance(0.1)) heap.writePointer(texture, 0, NATIVE_TEXTURE_VTABLE);
  heap.writePointer(coordinator, 0x40 + 0x10, texture); d(coordinator, 0x40 + 0xc, int(0, 7));
  const angles = chance(0.3) ? null : chance(0.95) ? alloc(8) : alloc(4);
  if (angles && angles.length >= 8) { d(angles, 0, chance(0.3) ? 0 : int(-128, 128)); d(angles, 4, chance(0.3) ? 0 : int(-128, 128)); }
  heap.writePointer(coordinator, 0x40 + 0x30, angles);
  const P = { ...nativeRuntimeSpan(coordinator) }; P.offset += 0x40; P.length = 0x40;
  const pen = () => createNativeHeapRecordViews(heap, coordinator).record(0x40, 0x40);
  let outcome = 'ok';
  try { const bytes = kernel.prepareTexture(sc.K, sc.destination, pen, P, int(1, 24), nativeRuntimeSpan(scratch), 0x1c, scratch); outcome = `ok ${bytes.length} ${bytes.byteOffset - heap.owner(bytes).byteOffset}`; } catch (error) { outcome = String(error.message); }
  return { outcome: outcome.startsWith('ok') ? 'ok' : outcome, out: [outcome, sc.log.join(';'), snapshot(sc)] };
}
for (const [name, run, seeds] of [['surface line (4684a0)', runSurface, 3000], ['Ballz line (45a570)', runLine, 1500], ['circle texture window (4643d0)', runTexture, 3000]]) {
  test(`the kernel ${name} matches the former body over ${seeds} seeded heaps`, context => {
    const outcomes = new Map();
    for (let seed = 1; seed <= seeds; seed++) {
      const a = run(OLD, seed), b = run(NEW, seed);
      assert.deepEqual(b.out, a.out, `seed ${seed}`);
      outcomes.set(b.outcome, (outcomes.get(b.outcome) ?? 0) + 1);
    }
    context.diagnostic(JSON.stringify([...outcomes]));
    assert.ok((outcomes.get('ok') ?? 0) > seeds / 2 && outcomes.size >= 3, JSON.stringify([...outcomes]));
  });
}
