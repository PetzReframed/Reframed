// Sixteenth speed pass: the Ballz kernel's line raster (468470) no longer
// builds an accessor object and once() readers per call before its fuzz test.
// Its reads of the world's scanline vector, its stores and their order must be
// those of the former body. Both bodies are taken from their source files (the
// current kernel and native-ballz-draw-kernel-sixteenth-reference.js, the
// former one) with the helpers they use, and run on identical seeded heaps
// whose world logs every global read and write. Polygons are tall enough to
// grow the scanline and fuzz vectors; some cases remove a global, free the
// scanline storage or replace the CRT rand before a call.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nativeRuntimeSpan, nativeRuntimeMemoryFor, nativeRuntimeByteDataView, nativeByteDataView, createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { nativePlainHeapRecord } from '../../web/petz/native-actor-storage.js';
import { spanInt, spanPointer } from '../../web/petz/native-draw-spans.js';
import { createNativeLineScanlines } from '../../web/petz/native-line-scanlines.js';
import { createNativeScreenSurface } from '../../web/petz/native-screen-surface.js';

const between = (s, from, to) => { const a = s.indexOf(from), b = s.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return s.slice(a, b); };
function rasterOf(url) {
  const s = readFileSync(new URL(url, import.meta.url), 'utf8');
  const body = between(s, 'function checked(prefix', 'const DRAWING=') + between(s, 'const intact=', 'const fits=') + between(s, 'const recordSpan=', '\n')
    + (s.includes('const FRAME=') ? between(s, 'const FRAME=', '\n') : '')
    + '\nconst CX=[0,8,0x10,0x18],CY=[4,0xc,0x14,0x1c];\n' + between(s, "const SCAN=checked('Native line scanlines'", 'const resourceAt=').replace(/^export function /gm, 'function ') + '\nreturn raster;';
  return new Function('nativeRuntimeSpan', 'nativeRuntimeMemoryFor', 'nativeRuntimeByteDataView', 'nativeByteDataView', 'nativePlainHeapRecord', 'spanInt', 'spanPointer', 'createNativeLineScanlines', body)(
    nativeRuntimeSpan, nativeRuntimeMemoryFor, nativeRuntimeByteDataView, nativeByteDataView, nativePlainHeapRecord, spanInt, spanPointer, createNativeLineScanlines);
}
const NEW = rasterOf('../../web/petz/native-ballz-draw-kernel.js'), OLD = rasterOf('./native-ballz-draw-kernel-sixteenth-reference.js');
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function run(raster, seed) {
  const random = rng(seed), int = (a, b) => a + Math.floor(random() * (b - a + 1)), log = [], out = [];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(int(0, 255)) }), alloc = heap.hostServices.allocateNativePetConstruction;
  const world = { ...heap.hostServices, global663328: alloc(96) };
  let draws = 0; world.nextRandom = () => (Math.imul(++draws, 0x9e3779b1) >>> 17) & 32767;
  createNativeScreenSurface(world).constructGlobals(world.global663328);
  createNativeLineScanlines(world).constructGlobals(alloc(12), alloc(96));
  const logged = new Proxy(world, {
    get(t, k, r) { if (typeof k === 'string' && k.startsWith('global')) log.push(`get ${k}`); return Reflect.get(t, k, r); },
    set(t, k, v, r) { log.push(`set ${String(k)}`); return Reflect.set(t, k, v, r); },
  });
  const K = { world: logged, memory: heap, methods: [heap.bytes, heap.createByteAccess, heap.readPointer, heap.writePointer, heap.bindView], spans: new Map() };
  const outcomes = new Map();
  for (let call = 0, n = int(1, 6); call < n; call++) {
    const q = alloc(0x94), Q = nativeRuntimeSpan(q), d = new DataView(q.buffer, q.byteOffset, 0x94), height = int(1, random() < 0.2 ? 200 : 40);
    for (let j = 0; j < 4; j++) { d.setInt32(0x34 + [0, 8, 0x10, 0x18][j], int(0, 60), true); d.setInt32(0x34 + [4, 0xc, 0x14, 0x1c][j], int(0, height - 1), true); }
    d.setInt32(0x34 + 0x2c, height, true); d.setInt32(0x34 + 0x30, random() < 0.5 ? 0 : int(-1, 9), true);
    const r = random();
    if (r < 0.03) delete world.global66348c;
    else if (r < 0.05) world.global6634a0 = undefined;
    else if (r < 0.08) { try { heap.hostServices.freeNativePetConstruction(world.global663488); } catch { /* already freed */ } }
    else if (r < 0.1) world.nextRandom = () => 1.5;
    let outcome = 'ok';
    try { raster(K, Q, 0x34); } catch (error) { outcome = error.message; }
    out.push(outcome, log.join(',')); log.length = 0; outcomes.set(outcome, (outcomes.get(outcome) ?? 0) + 1);
    const read = f => { try { return f(); } catch (error) { return error.message; } };
    out.push(JSON.stringify([read(() => [world.global66348c, world.global663490, world.global665620]), read(() => [...heap.bytes(world.global663488)]), read(() => [...heap.bytes(heap.owner(world.global6634a0))]), draws]));
  }
  return { out, outcomes };
}
test('the kernel line raster matches the former body over 3,000 seeded heaps', () => {
  const outcomes = new Map();
  for (let seed = 1; seed <= 3000; seed++) {
    const a = run(OLD, seed), b = run(NEW, seed);
    assert.deepEqual(b.out, a.out, `seed ${seed}`);
    for (const [k, v] of b.outcomes) outcomes.set(k, (outcomes.get(k) ?? 0) + v);
  }
  assert.ok((outcomes.get('ok') ?? 0) > 5000 && outcomes.size >= 4, JSON.stringify([...outcomes]));
});
