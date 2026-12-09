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
import { nativeRuntimeSpan, createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeLineScanlines } from '../../web/petz/native-line-scanlines.js';
import { createNativeScreenSurface } from '../../web/petz/native-screen-surface.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { NATIVE_TEXTURE_VTABLE } from '../../web/petz/native-texture-images.js';

async function kernelOf(url, countFills = false) {
  const file = new URL(url, import.meta.url);
  let source = readFileSync(file, 'utf8').replace(/from '(\.\.?\/[^']+)'/g, (_, f) => `from '${new URL(f, file).href}'`);
  if (countFills) {
    // The kernel's import of native-palette-spans.js names other functions before this one (drawNativeBgrEdge).
    const renamed = source.replace(/(import \{[^}]*?)fillNativePaletteSpan,/, '$1fillNativePaletteSpan as actualFill,');
    assert.notEqual(renamed, source, 'fillNativePaletteSpan import anchor');
    source = renamed;
    source += `\nexport const fills = [], fillIndices = [];
      function fillNativePaletteSpan(pixels, colors, at, count, index) {
        fills.push([at, count]);
        fillIndices.push(index);
        actualFill(pixels, colors, at, count, index);
      }\n`;
  }
  if (source.includes('function frameSpan(')) source += '\nexport {frameSpan,frameRelease,frameError};\n';
  return import('data:text/javascript;base64,' + Buffer.from(source + '\nexport {line,surface,raster,prepareTexture};\n').toString('base64'));
}
const OLD = await kernelOf('./native-ballz-draw-kernel-seventeenth-reference.js'), NEW = await kernelOf('../../web/petz/native-ballz-draw-kernel.js');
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
test('fuzzed scanlines reuse each separate displacement and preserve overlapping edge writes', () => {
  function edges(kernel, alias) {
    const sc = scene(1, { replace: false }), rows = sc.alloc(32);
    const offsets = alias ? rows : sc.alloc(16), polygon = sc.alloc(0x34);
    sc.world.global663488 = rows;
    sc.world.global66348c = sc.world.global663490 = 4;
    sc.heap.writePointer(sc.world.global6634a0, 12, offsets);
    sc.d(sc.world.global6634a0, 16, 4);
    [2,0,5,0,5,3,2,3].forEach((word, n) => sc.d(polygon, n*4, word));
    sc.d(polygon, 0x2c, 4); sc.d(polygon, 0x30, 1);
    [-3,1,0,2].forEach((word, n) => sc.d(offsets, n*4, word));
    let reads = 0, fuzzing = false;
    const trace = [], get = DataView.prototype.getInt32, set = DataView.prototype.setInt32;
    DataView.prototype.getInt32 = function(...args) {
      // The polygon's +30 fuzz test follows the scan conversion. When rows
      // and offsets alias, earlier edge visits also read this same buffer.
      if (this.buffer === polygon.buffer && this.byteOffset + args[0] === polygon.byteOffset + 0x30) fuzzing = true;
      if (fuzzing && this.buffer === offsets.buffer) {
        reads++;
        trace.push(['read', this.byteOffset + args[0] - offsets.byteOffset]);
      }
      return get.apply(this, args);
    };
    DataView.prototype.setInt32 = function(...args) {
      if (fuzzing && this.buffer === rows.buffer) trace.push(['write', this.byteOffset + args[0] - rows.byteOffset, args[1]]);
      return set.apply(this, args);
    };
    try { kernel.raster(sc.K, nativeRuntimeSpan(polygon), 0); }
    finally { DataView.prototype.getInt32 = get; DataView.prototype.setInt32 = set; }
    if (kernel === NEW) assert.equal(sc.K.scan, null, 'existing scan and fuzz rows need no allocation service');
    const result = new DataView(rows.buffer, rows.byteOffset, rows.byteLength);
    return { reads, trace, pairs: Array.from({length:8}, (_, i) => result.getInt32(i*4, true)) };
  }
  const before = edges(OLD, false), after = edges(NEW, false);
  assert.deepEqual(after.pairs, [-1,2,3,6,2,5,4,7]);
  assert.deepEqual(after.pairs, before.pairs);
  assert.equal(before.reads, 8);
  assert.equal(after.reads, 4);
  const overlap = edges(NEW, true);
  assert.deepEqual(overlap.pairs, [4,9,7,10,4,7,7,10]);
  assert.equal(overlap.reads, 16, 'each row rereads the offset after writing its low edge');
  assert.deepEqual(overlap, edges(OLD, true));
});

test('growing line rows and their fuzz offsets reuses one scanline service', () => {
  function draw(kernel) {
    const sc = scene(1, { replace: false });
    const polygon = sc.alloc(0x34);
    [2,0,5,0,5,3,2,3].forEach((value,i) => sc.d(polygon,i*4,value));
    sc.d(polygon,0x2c,4);
    // First grow the scan vector, then enable fuzz with the scan vector in place.
    sc.d(polygon,0x30,0);
    kernel.raster(sc.K,nativeRuntimeSpan(polygon),0);
    const service = sc.K.scan;
    assert.ok(service);
    sc.d(polygon,0x30,1);
    kernel.raster(sc.K,nativeRuntimeSpan(polygon),0);
    assert.equal(sc.K.scan,service);
    const rows = sc.world.global663488;
    return [Array.from(rows.subarray(0,32)),snapshot(sc),sc.draws(),sc.log];
  }
  assert.deepEqual(draw(NEW),draw(OLD));
});

test('canonical Ballz line frames share their initial lifetime marker and still release or escape independently', () => {
  const sc = scene(1, { replace: false });
  const pen = new Uint8Array(0x40), polygon = new Uint8Array(0x94);
  const outer = NEW.frameSpan(sc.K, pen), inner = NEW.frameSpan(sc.K, polygon);
  const liveMarkers = new Set([outer.life, inner.life]);
  outer.data.setInt32(8, 244, true);
  inner.data.setInt32(0x34, 17, true);
  NEW.frameRelease(sc.K, inner, polygon);
  assert.equal(inner.life.freed, true);
  assert.equal(outer.life.freed, false);
  NEW.frameError(sc.K, outer, pen, new RangeError('draw fault'), false);
  assert.equal(new DataView(sc.heap.bytes(pen).buffer).getInt32(8, true), 244);
  assert.equal(new DataView(polygon.buffer).getInt32(0x34, true), 17);
  NEW.frameRelease(sc.K, outer, pen);
  assert.equal(outer.life.freed, true);
  assert.throws(() => sc.heap.bytes(polygon), error => GONE.has(error.message));
  assert.throws(() => sc.heap.bytes(pen), error => GONE.has(error.message));
  assert.equal(liveMarkers.size, 1, 'the nested line and polygon frames need no separate live-marker allocations');
});

test('a line clamped to one corner releases its frame before surface dispatch', () => {
  function draw(kernel) {
    const sc = scene(1, { replace: false });
    const raw = new Uint8Array(0x40);
    sc.heap.registerStackStorage(raw);
    sc.pen(null, raw);
    // Distinct endpoints left and above the clip collapse to the same corner.
    for (const [offset, value] of [[0,0],[0xc,0],[0x1c,-300],[0x20,-300],[0x24,-250],[0x28,-250],[0x2c,1],[0x30,1]]) {
      sc.d(raw, 4 + offset, value);
    }
    kernel.surface(sc.K, sc.destination, raw, nativeRuntimeSpan(raw));
    assert.equal(sc.stacks.length, 1, 'the line used one automatic polygon frame');
    assert.throws(() => sc.heap.bytes(sc.stacks[0]), error => GONE.has(error.message));
    assert.ok(!sc.log.some(entry => entry.startsWith('invokeNativeSurfaceLineVirtual(')), 'no surface virtual call');
    if (kernel === NEW) assert.equal(sc.K.scan, null, 'a clipped line needs no scanline service');
    return [sc.log, snapshot(sc)];
  }
  assert.deepEqual(draw(NEW), draw(OLD));
});

test('uniform solid line rows and horizontal outline edges use one fill and preserve edge order and partial writes', async () => {
  const counted = await kernelOf('../../web/petz/native-ballz-draw-kernel.js', true);
  function draw(kernel, variant) {
    const sc = scene(1, { replace: false });
    const destination = sc.alloc(0xac);
    const palette = variant === 'outline shared palette' ? sc.heap.registerStackStorage(new Uint8Array(new SharedArrayBuffer(1024))) : sc.alloc(variant === 'solid short palette' ? 64 : 1024);
    const outlined = variant.startsWith('outline');
    const outlineFault = variant.startsWith('outline short');
    const edgePixels = outlineFault ? sc.alloc(variant.endsWith('reverse') ? 70 : 58).fill(0) : null;
    const pixels = variant === 'outline shared pixels' ? sc.heap.registerStackStorage(new Uint8Array(new SharedArrayBuffer(192))) :
      variant === 'alias' || variant === 'outline alias' ? palette : sc.alloc(variant === 'short' ? 58 : 192);
    Object.defineProperty(sc.world, 'global662cd8', { configurable: true, value: palette });
    sc.world.global663388[14] = 14;
    sc.world.global663388[15] = 15;
    palette.set([81, 92, 103], 14 * 4);
    palette.set([51, 62, 73], 15 * 4);
    sc.heap.writePointer(destination, 0, outlineFault ? OTHER : SURFACE);
    if (outlineFault) {
      let locks = 0;
      sc.world.invokeNativeSurfaceLineVirtual = (receiver, table, slot) => {
        sc.log.push(`destination slot ${slot}`);
        if (slot === 4) return ++locks === 1 ? pixels : edgePixels;
        if (slot === 0x10) return 48;
        assert.fail(`unexpected slot ${slot}`);
      };
    }
    sc.heap.writePointer(destination, 0x94, pixels);
    for (const [offset, value] of [[0xc,0],[0x10,0],[0x14,16],[0x18,4],[0x1c,48]]) sc.d(destination, offset, value);
    const raw = new Uint8Array(0x40);
    const privatePen = kernel !== OLD && variant === 'solid';
    if (!privatePen) sc.heap.registerStackStorage(raw);
    // The coordinator supplies the token resolver to its private line and polygon frames.
    sc.K.Z = nativeRuntimeSpan(destination);
    const pen = privatePen ? kernel.frameSpan(sc.K, raw) : nativeRuntimeSpan(raw);
    // A horizontal, six-pixel row from (2,2) through (7,2).
    const reverse = variant.endsWith('reverse');
    for (const [offset, value] of [[4,14],[8,-1],[0x1c,reverse ? 7 : 2],[0x20,2],[0x24,reverse ? 2 : 7],[0x28,2],[0x2c,1],[0x30,1],[0x34,variant === 'mixed' || outlined ? 15 : -1],[0x38,outlined ? 1 : 0]]) {
      sc.d(raw, 4 + offset, value);
    }
    if (kernel.fills) kernel.fills.length = 0;
    const render = () => kernel.surface(sc.K, destination, raw, pen);
    if (variant === 'short' || outlineFault) assert.throws(render, RangeError);
    else render();
    if (outlineFault) {
      assert.deepEqual(Array.from(edgePixels.slice(reverse ? 69 : 54)), reverse ? [81] : [81,92,103,81]);
      assert.deepEqual(sc.log.filter(entry => entry.startsWith('destination slot')), [16,4,16,4,16].map(slot => `destination slot ${slot}`));
    }
    if (privatePen) {
      assert.equal(sc.stacks.length, 1);
      assert.throws(() => sc.heap.bytes(sc.stacks[0]), error => GONE.has(error.message));
      assert.equal(pen.life.freed, false, 'drawing and releasing the polygon keeps its enclosing line live');
      kernel.frameRelease(sc.K, pen, raw);
      assert.equal(pen.life.freed, true);
    }
    return { pixels: Array.from(pixels), log: sc.log, state: snapshot(sc) };
  }
  for (const variant of ['solid', 'solid short palette', 'mixed', 'alias', 'short', 'outline alias', 'outline shared pixels', 'outline shared palette', 'outline', 'outline reverse', 'outline short', 'outline short reverse']) {
    const actual = draw(counted, variant);
    assert.deepEqual(actual, draw(OLD, variant), variant);
    const singles = [[54,1],[57,1],[60,1],[63,1],[66,1],[69,1]];
    // The row drawn by the line pixel stage (native-ballz-line-fill.js) is not
    // a fill of the kernel's own: the solid and mixed rows and the outlined row.
    // A row the stage declines keeps the kernel's fills: a palette under 1,024
    // bytes (one fill), a palette in the pixels' buffer, a row outside the pixels,
    // shared storage.
    let spans = variant === 'solid short palette' ? [[54,6]] : variant === 'short' ? [[54,1],[57,4]] : variant === 'alias' ? [[54,1],[57,4],[69,1]] : [];
    if (['outline alias','outline shared pixels','outline shared palette'].includes(variant)) spans = [[54,6],...singles,...singles];
    if (variant === 'outline short') spans = [[54,1],[57,1]];
    if (variant === 'outline short reverse') spans = [[69,1]];
    if (variant === 'outline' || variant === 'outline reverse') {
      assert.deepEqual(actual.pixels.slice(54,72), Array(6).fill([51,62,73]).flat());
      spans = [[54,6],[54,6]];
    }
    assert.deepEqual(counted.fills, spans, variant);
    if (variant === 'short') assert.deepEqual(actual.pixels.slice(54), [81,92,103,81]);
    if (variant === 'mixed') assert.deepEqual(actual.pixels.slice(69,72), [51,62,73]);
  }
});

async function checkOutlinePath(path,vertical=false,reversePath=[...path].reverse()){
  const counted = await kernelOf('../../web/petz/native-ballz-draw-kernel.js', true);
  for (const reverse of [false, true]) {
    const visited=reverse?reversePath:path;
    const [x0,y0]=visited[0], [x1,y1]=visited.at(-1);
    function draw(kernel,storage='ordinary') {
      const sc = scene(1, {replace:false}), destination=sc.alloc(0xac);
      const stride=28;
      const palette=storage==='shared'?sc.heap.registerStackStorage(new Uint8Array(new SharedArrayBuffer(1024))):
        sc.alloc(storage==='short palette'?61:1024);
      const pixels=(storage==='alias'?palette:storage==='shared pixels'?
        sc.heap.registerStackStorage(new Uint8Array(new SharedArrayBuffer(stride*8))):sc.alloc(stride*8)).fill(211);
      Object.defineProperty(sc.world,'global662cd8',{configurable:true,value:palette});
      for (const color of [14,15]) sc.world.global663388[color]=color;
      palette.set([81,92,103],14*4);palette.set(storage==='short palette'?[51]:[51,62,73],15*4);
      const edgePixels=storage==='short pixels'?sc.alloc(y0*stride+x0*3+1).fill(211):null;
      sc.heap.writePointer(destination,0,edgePixels?OTHER:SURFACE);sc.heap.writePointer(destination,0x94,pixels);
      if(edgePixels){
        let locks=0;
        sc.world.invokeNativeSurfaceLineVirtual=(_receiver,_table,slot)=>{
          sc.log.push('destination slot '+slot);
          if(slot===4)return ++locks===1?pixels:edgePixels;
          if(slot===0x10)return stride;
          assert.fail('unexpected slot '+slot);
        };
      }
      for (const [offset,value] of [[0xc,0],[0x10,0],[0x14,8],[0x18,8],[0x1c,stride]]) sc.d(destination,offset,value);
      const raw=new Uint8Array(0x40);
      sc.heap.registerStackStorage(raw);sc.K.Z=nativeRuntimeSpan(destination);
      for (const [offset,value] of [[4,14],[8,-1],[0x1c,x0],[0x20,7-y0],[0x24,x1],[0x28,7-y1],[0x2c,1],[0x30,1],[0x34,15],[0x38,1]]) sc.d(raw,4+offset,value);
      if(kernel.fillIndices)kernel.fillIndices.length=0;
      const render=()=>kernel.surface(sc.K,destination,raw,nativeRuntimeSpan(raw));
      if(storage==='short palette'||edgePixels)assert.throws(render,RangeError);else render();
      return {pixels,edgePixels,log:sc.log};
    }
    const actual=draw(counted);assert.deepEqual(actual,draw(OLD));
    const expected=new Uint8Array(28*8).fill(211);
    for(const [x,y] of visited){
      expected.set([51,62,73],y*28+x*3);
      assert.deepEqual([...actual.pixels.subarray(y*28+x*3,y*28+x*3+3)],[51,62,73]);
    }
    if(vertical)assert.deepEqual(actual.pixels,expected);
    // The second outline alone uses index 15. Each scalar fill fetches B,G,R again.
    assert.equal(counted.fillIndices.filter(index=>index===15).length,0,'direct edge samples one BGR triplet without per-pixel fills');
    const short=draw(counted,'short pixels');
    assert.deepEqual(short,draw(OLD,'short pixels'));
    assert.equal(short.edgePixels.at(-1),81,'left outline publishes blue before the missing green byte');
    for(const storage of ['alias','shared','shared pixels','short palette']){
      const fallback=draw(counted,storage);
      assert.deepEqual(fallback,draw(OLD,storage),storage);
      assert.equal(counted.fillIndices.filter(index=>index===15).length,storage==='short palette'?1:path.length,storage);
      if(storage==='short palette'){
        const first=y0*28+x0*3;
        assert.deepEqual(Array.from(fallback.pixels.slice(first,first+3)),[51,92,103]);
      }
    }
  }
}
test('vertical outline edges paint both directions without fetching their palette entry per pixel', ()=>
  checkOutlinePath([[3,6],[3,5],[3,4],[3,3],[3,2],[3,1]],true));

test('sloped outline edges sample one private palette entry across shallow and steep native rows',async()=>{
  await checkOutlinePath([[1,6],[2,6],[3,5],[4,5],[5,4],[6,4]]);
  await checkOutlinePath([[1,1],[1,2],[2,3],[2,4],[3,5],[3,6]]);
  // A half-step tie takes the minor step in traversal order.
  await checkOutlinePath([[1,2],[2,3],[3,3],[4,4],[5,4]],false,[[5,4],[4,3],[3,3],[2,2],[1,2]]);
});

test('clipped fuzzy sloped outlines retain native pixels and random draws across unusual strides',async()=>{
  const counted=await kernelOf('../../web/petz/native-ballz-draw-kernel.js',true);
  function draw(kernel,stride,reverse){
    const sc=scene(1,{replace:false}),dst=sc.alloc(0xac),pixels=sc.alloc(448).fill(201);
    const colors=sc.alloc(1024);
    Object.defineProperty(sc.world,'global662cd8',{value:colors,configurable:true});
    for(const color of [14,15])sc.world.global663388[color]=color;
    colors.set([11,22,33],14*4);colors.set([41,52,63],15*4);
    sc.heap.writePointer(dst,0,SURFACE);sc.heap.writePointer(dst,0x94,pixels);
    for(const [offset,value] of [[0xc,0],[0x10,0],[0x14,11],[0x18,11],[0x1c,stride]])sc.d(dst,offset,value);
    sc.K.Z=nativeRuntimeSpan(dst);
    const raw=new Uint8Array(0x40);
    sc.heap.registerStackStorage(raw);
    // Both X endpoints are outside the clip. The positive fuzz changes the
    // native row spans before the two sloped edges are painted.
    for(const [offset,value] of [[4,14],[8,-1],[0xc,2],[0x1c,reverse?13:-2],[0x20,reverse?8:2],
      [0x24,reverse?-2:13],[0x28,reverse?2:8],[0x2c,1],[0x30,1],[0x34,15],[0x38,1]])sc.d(raw,4+offset,value);
    kernel.fillIndices?.splice(0);
    const counts=[];
    for(let pass=0;pass<2;pass++){
      const before=sc.draws();
      kernel.surface(sc.K,dst,raw,nativeRuntimeSpan(raw));
      counts.push(sc.draws()-before);
    }
    return {pixels:[...pixels],counts,log:sc.log};
  }
  // Padding, overlapping rows, and a degenerate zero pitch supplied by the
  // native surface. Zero pitch stays on the checked per-pixel path.
  for(const stride of [37,13,0])for(const reverse of [false,true]){
    const actual=draw(counted,stride,reverse);
    assert.deepEqual(actual,draw(OLD,stride,reverse));
    assert.ok(actual.counts[0]>0);
    assert.equal(actual.counts[1],0);
    assert.ok(actual.pixels.some((v,i)=>v===41&&actual.pixels[i+1]===52&&actual.pixels[i+2]===63));
    assert.equal(counted.fillIndices.includes(15),stride===0);
  }
});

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
