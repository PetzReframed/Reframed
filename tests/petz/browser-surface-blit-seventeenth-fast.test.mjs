// Seventeenth speed pass: StretchBlt/BitBlt copies between equal formats read
// source rows in place, without the staging buffer, when every row lies in
// the source bytes and the destination is the display or another buffer.
// The former adapter (browser-surface-platform-seventeenth-reference.js) and
// the current one run the same seeded copies: 8- and 24-bit DIBs, top-down
// and bottom-up, compatible bitmaps, the display, a bitmap copied onto itself,
// palettes that differ, and clipped and out-of-range rectangles. Results, failures, every allocation's bytes, the ImageData put on
// the display and the display-write notices must match.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createBrowserSurfacePlatform as NEW } from '../../web/petz/browser-surface-platform.js';
import { createBrowserSurfacePlatform as OLD } from './browser-surface-platform-seventeenth-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const fnv = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); return (h >>> 0).toString(16) + ':' + b.length; };

function run(create, seed) {
  const random = rng(seed), int = (a, b) => a + Math.floor(random() * (b - a + 1)), chance = p => random() < p;
  const allocations = [], log = [];
  const memory = createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = int(0, 255); allocations.push(b); return b; } });
  const alloc = memory.hostServices.allocateNativePetConstruction;
  const canvas = { width: int(30, 90), height: int(30, 90) };
  const context = { canvas, createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData: (image, x, y) => log.push(`put ${x},${y} ${image.width}x${image.height} ${fnv(image.data)}`) };
  const platform = create(memory, { onDisplayWrite: (c, info) => log.push(`write ${c === canvas} ${JSON.stringify({ ...info, source: typeof info.source })}`) });
  const gdi = platform.hostServices, display = platform.bindWindow(1, context);
  const palette = () => { const p = new Uint8Array(1024); for (let i = 0; i < 1024; i++) p[i] = i % 4 === 3 ? int(0, 255) : int(0, 3) * 85; return p; };
  const shared = palette();
  const dib = (bits, own) => {
    const width = int(1, 70), height = int(1, 70), info = alloc(40 + (bits === 8 ? 1024 : 0)), out = alloc(4), d = new DataView(info.buffer, info.byteOffset, info.byteLength);
    d.setUint32(0, 40, true); d.setInt32(4, width, true); d.setInt32(8, chance(0.5) ? height : -height, true); d.setUint16(12, 1, true); d.setUint16(14, bits, true);
    d.setUint32(16, 0, true); d.setUint32(32, 0, true);
    if (bits === 8) info.set(own ? palette() : shared, 40);
    return gdi.createDIBSection(null, info, 0, out, null, 0);
  };
  const leased = gdi.getDC(1);
  const bitmaps = [];
  for (let i = 0, n = int(2, 4); i < n; i++) {
    const r = random();
    bitmaps.push(r < 0.35 ? dib(24) : r < 0.7 ? dib(8, chance(0.2)) : gdi.createCompatibleBitmap(display, int(1, 70), int(1, 70)));
  }
  const dcs = bitmaps.map(b => { const dc = gdi.createCompatibleDC(null); gdi.selectObject(dc, b); return dc; });
  const outcomes = [];
  for (let call = 0, n = int(1, 8); call < n; call++) {
    const source = int(0, dcs.length - 1), target = chance(0.35) ? -1 : chance(0.35) ? source : int(0, dcs.length - 1);
    // A copy onto its own bitmap is often shifted by a few pixels, so its
    // rectangles overlap.
    const near = target === source && chance(0.7), sx = int(-20, 60), sy = int(-20, 60);
    const w = int(-2, 60), h = int(-2, 60), args = [target < 0 ? leased : dcs[target], near ? sx + int(-3, 3) : int(-20, 60), near ? sy + int(-3, 3) : int(-20, 60), w, h, dcs[source], near ? Math.max(0, sx) : sx, near ? Math.max(0, sy) : sy];
    let outcome;
    // StretchBlt is called unscaled here: the reference refuses every scaled copy, and the current adapter
    // draws them (the Petz Photo preview), so a scaled call has no staged result to match. The draw is kept.
    try { outcome = String(chance(0.6) ? gdi.bitBlt(...args, 0xcc0020) : gdi.stretchBlt(...args, (chance(0.1), w), h, chance(0.03) ? 0x8800c6 : 0xcc0020)); }
    catch (error) { outcome = `${error.name}: ${error.message}`; }
    outcomes.push(outcome);
  }
  return { outcomes, out: [outcomes, log, allocations.map(fnv)] };
}

test('equal-format copies match the staged copy over 4,000 seeded scenes', context => {
  const counts = new Map();
  for (let seed = 1; seed <= 4000; seed++) {
    const a = run(OLD, seed), b = run(NEW, seed);
    assert.deepEqual(b.out, a.out, `seed ${seed}`);
    for (const o of b.outcomes) counts.set(o, (counts.get(o) ?? 0) + 1);
  }
  context.diagnostic(JSON.stringify([...counts]));
  assert.ok((counts.get('true') ?? 0) > 5000 && counts.size >= 4, JSON.stringify([...counts]));
});
