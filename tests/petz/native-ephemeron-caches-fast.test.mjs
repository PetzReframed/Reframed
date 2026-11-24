// Eleventh speed pass: caches that were WeakMap entries (ephemerons, marked in
// each mark-compact's serial final-pause fixpoint) or per-call WeakMaps now live
// on their keys or in instance slots. Each case runs the same seeded operations
// against the former code (the *-reference.js copies) and the current code and
// requires identical results, failures, object identities and bytes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as NEW_MEMORY from '../../web/shared/native-runtime-memory.js';
import * as OLD_MEMORY from './native-runtime-memory-attachments-reference.js';
import { createNativeRuntimeMemory, nativeRuntimeAttachments } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews, createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import * as NEW_STACK from '../../web/petz/native-stack-storage.js';
import * as OLD_STACK from './native-stack-storage-reference.js';
import * as NEW_BALLZ from '../../web/petz/native-ballz-storage.js';
import * as OLD_BALLZ from './native-ballz-storage-reference.js';
import * as NEW_GROUPS from '../../web/petz/native-raw-frame-groups.js';
import * as OLD_GROUPS from './native-raw-frame-groups-reference.js';
import * as NEW_POINTS from '../../web/petz/native-frame-point-virtuals.js';
import * as OLD_POINTS from './native-frame-point-virtuals-reference.js';
import * as NEW_PHYSICS from '../../web/petz/native-alpo-physics.js';
import * as OLD_PHYSICS from './native-alpo-physics-reference.js';
import * as NEW_REGIONS from '../../web/petz/native-region-add.js';
import * as OLD_REGIONS from './native-region-add-reference.js';
import { NATIVE_MOUSE_SPRITE_TABLES } from '../../web/petz/native-mouse-sprite-construction.js';
import { NATIVE_BANNER_SPRITE_TABLES } from '../../web/petz/native-banner-sprite-construction.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from '../../web/petz/native-pet-utility-sprites.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// A trace recorder: objects become first-seen indexes, failures their class and message.
function recorder() {
  const ids = new Map(), out = [];
  const id = v => (v !== null && (typeof v === 'object' || typeof v === 'function')) ? (ids.has(v) ? ids.get(v) : (ids.set(v, ids.size), ids.size - 1)) : v;
  const run = (label, work) => { try { out.push([label, id(work())]); } catch (error) { out.push([label, `ERR:${error?.constructor?.name}:${error?.message}`]); } };
  return { id, run, out };
}
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

// ------------------------------------------------------------- runtime memory
// Pointer slots of interior views now use the allocation's own DataView, and
// nativeByteDataView keeps a registered view's DataView in a private slot.
function memoryCase(M, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], { id, run, out } = recorder();
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => { const pad = random() < 0.5 ? 4 * Math.floor(random() * 4) : 0, b = new Uint8Array(new ArrayBuffer(n + pad + 8), pad, n); for (let i = 0; i < n; i++) b[i] = (random() * 256) | 0; return b; } });
  const host = memory.hostServices, allocations = [], views = [], targets = [{ field4: 1, field8: 2, fieldc: 3 }, { address: 0x401000 }, { plain: 1 }];
  const allocate = () => {
    const kind = random();
    if (kind < 0.6) { const raw = host.allocateNativePetConstruction(4 * (1 + Math.floor(random() * 12)) + (random() < 0.15 ? 2 : 0)); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.8) { const handle = host.globalAlloc(random() < 0.5 ? 2 : 0, 4 * (1 + Math.floor(random() * 8))), raw = host.globalLock(handle); allocations.push(raw); views.push(raw); return raw; }
    const raw = memory.registerStackStorage(new Uint8Array(4 * (2 + Math.floor(random() * 6)))); allocations.push(raw); views.push(raw); return raw;
  };
  for (let i = 0; i < 4; i++) allocate();
  for (let step = 0; step < 90; step++) {
    const r = random();
    if (r < 0.08) run('alloc', allocate);
    else if (r < 0.2) { const raw = pick(allocations), off = 4 * Math.floor(random() * 3), len = random() < 0.3 ? undefined : 4 * Math.floor(random() * 3); run('bytes', () => { const v = memory.bytes(raw, off, len); views.push(v); return v; }); }
    else if (r < 0.26) { const raw = pick(allocations), a = Math.floor(random() * 3) * (random() < 0.8 ? 4 : 1); run('subarray', () => { const v = raw.subarray(a, a + 4 * (1 + Math.floor(random() * 3))); views.push(v); return v; }); }
    else if (r < 0.31) { const raw = pick(allocations); run('backed', () => { const v = { backing: raw.subarray(4, raw.length) }; views.push(v); return v; }); }
    else if (r < 0.35) { const raw = pick(allocations); run('bound', () => { const v = memory.bindView({ backing: raw }, raw); views.push(v); return v; }); }
    else if (r < 0.5) { const v = pick(views), off = random() < 0.85 ? 4 * Math.floor(random() * 4) : 2; run('read', () => memory.readPointer(v, off)); }
    else if (r < 0.65) { const v = pick(views), off = random() < 0.85 ? 4 * Math.floor(random() * 4) : 1, p = random() < 0.2 ? null : random() < 0.5 ? pick(views) : random() < 0.5 ? pick(targets) : (random() * 0x7fffffff) | 0; run('write', () => memory.writePointer(v, off, p)); }
    else if (r < 0.72) { const v = pick(views), i = Math.floor(random() * 3); run('words', () => { const w = memory.pointerWords(v); return random() < 0.5 ? w[i] : (w[i] = pick(views), w[i]); }); }
    else if (r < 0.8) { const v = pick(views); run('byteData', () => { const b = ArrayBuffer.isView(v) ? v : memory.bytes(v), d = M.nativeByteDataView(b); return [id(d), d.byteLength >= 4 ? d.getInt32(0, true) : null, d.byteOffset - b.byteOffset]; }); }
    else if (r < 0.86) { const v = pick(views); run('runtimeByteData', () => { const d = M.nativeRuntimeByteDataView(v); return d && [id(d), d.byteLength, d.byteLength >= 4 ? d.getUint32(0, true) : null]; }); }
    else if (r < 0.9) { const v = pick(views); run('token', () => memory.token(v)); }
    else if (r < 0.95) { const raw = pick(allocations); run('free', () => { const record = host.globalHandle(raw); if (record) return host.globalFree(record); try { return host.freeNativePetConstruction(raw); } catch { return memory.releaseStackStorage(raw); } }); }
    else { const v = pick(views); run('hash', () => hash(memory.bytes(v))); }
  }
  for (const raw of allocations) run('final', () => hash(raw));
  run('diagnostics', () => JSON.stringify(memory.diagnostics()));
  return out;
}
test('runtime memory pointer slots and byte DataViews match the former code over seeded cases', () => {
  let reads = 0, failures = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const before = memoryCase(OLD_MEMORY, seed), after = memoryCase(NEW_MEMORY, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    reads += before.filter(([l, v]) => l === 'read' && typeof v === 'number').length;
    failures += before.filter(([, v]) => typeof v === 'string' && v.startsWith('ERR')).length;
  }
  assert.ok(reads > 1200 && failures > 1000, `coverage ${reads} reads, ${failures} failures`);
});

test('attachments are one object per registered value or projection, null otherwise', () => {
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), raw = memory.hostServices.allocateNativePetConstruction(16);
  const slot = nativeRuntimeAttachments(raw);
  assert.ok(slot && Object.getPrototypeOf(slot) === null); assert.equal(nativeRuntimeAttachments(raw), slot);
  assert.equal(nativeRuntimeAttachments(raw.subarray(4)), null, 'an unregistered view has none');
  const registered = memory.bytes(raw, 4, 8); assert.notEqual(nativeRuntimeAttachments(registered), slot);
  for (const value of [null, undefined, 0, 'x', 1n, {}]) assert.equal(nativeRuntimeAttachments(value), null);
  const record = createNativeHeapRecordViews(memory, raw).record(0, 8), own = nativeRuntimeAttachments(record);
  assert.ok(own && own !== slot); assert.equal(nativeRuntimeAttachments(record), own);
  memory.bindView(record, raw); assert.equal(nativeRuntimeAttachments(record), own, 'a projection keeps its slot once also registered');
  // pointerWords arrays made before a view gained attachments are still found.
  const sub = raw.subarray(4, 12), words = memory.pointerWords(sub); assert.equal(nativeRuntimeAttachments(sub), null);
  memory.bindView(sub, raw); assert.ok(nativeRuntimeAttachments(sub)); assert.equal(memory.pointerWords(sub), words);
  const other = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), raw2 = other.hostServices.allocateNativePetConstruction(8);
  assert.equal(memory.pointerWords(raw), memory.pointerWords(raw)); assert.notEqual(other.pointerWords(raw2), memory.pointerWords(raw));
  memory.hostServices.freeNativePetConstruction(raw); assert.equal(nativeRuntimeAttachments(raw), slot, 'kept for the value lifetime');
});

// ------------------------------------------------------- stack and Ballz words
function wordsCase(S, B, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], { id, run, out } = recorder();
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(seed & 255) }), host = memory.hostServices;
  const values = [];
  const add = () => { const raw = host.allocateNativePetConstruction(4 * (1 + Math.floor(random() * 8)) + (random() < 0.1 ? 2 : 0)); values.push(raw); if (random() < 0.4) values.push(raw.subarray(4)); if (random() < 0.3) values.push(memory.bytes(raw, 0, 4)); };
  for (let i = 0; i < 4; i++) add();
  for (let step = 0; step < 80; step++) {
    const r = random(), v = pick(values), i = Math.floor(random() * 3);
    if (r < 0.06) add();
    else if (r < 0.3) run('stack', () => S.nativeStackWords(v));
    else if (r < 0.4) run('stackGet', () => S.nativeStackWords(v)[i]);
    else if (r < 0.48) run('stackSet', () => { const w = S.nativeStackWords(v); w[i] = (random() * 0xffffffff) | 0; return w[i]; });
    else if (r < 0.56) run('span', () => { const w = S.nativeStackWords(v); const span = S.nativeStackWordsSpan(w); return span && [id(span), span.offset, span.length]; });
    else if (r < 0.62) run('spanOther', () => S.nativeStackWordsSpan(v));
    else if (r < 0.8) run('ballz', () => B.nativeBallzDwords(v));
    else if (r < 0.88) run('ballzGet', () => B.nativeBallzDwords(v)[i]);
    else if (r < 0.93) run('ballzSet', () => { const w = B.nativeBallzDwords(v); w[i] = (random() * 0xffffffff) | 0; return w[i]; });
    else if (r < 0.96) run('bind', () => memory.bindView(v, memory.owner(v)) && null);
    else run('free', () => host.freeNativePetConstruction(memory.owner(v)));
  }
  for (const raw of values) run('final', () => hash(raw));
  return out;
}
test('stack and Ballz DWORD views match the former code, including views registered after first use', () => {
  let views = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const before = wordsCase(OLD_STACK, OLD_BALLZ, seed), after = wordsCase(NEW_STACK, NEW_BALLZ, seed);
    assert.deepEqual(after, before, `seed ${seed}`); views += before.filter(([l, v]) => (l === 'stack' || l === 'ballz') && typeof v === 'number').length;
  }
  assert.ok(views > 6000, `coverage ${views}`);
  // An unregistered view first cached in the WeakMap keeps that view once it gains attachments.
  for (const [S, words] of [[NEW_STACK, S => S.nativeStackWords], [NEW_BALLZ, B => B.nativeBallzDwords]]) {
    const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), raw = memory.hostServices.allocateNativePetConstruction(16), sub = raw.subarray(4, 12);
    const first = words(S)(sub); assert.equal(nativeRuntimeAttachments(sub), null);
    memory.bindView(sub, raw); assert.ok(nativeRuntimeAttachments(sub)); assert.equal(words(S)(sub), first);
  }
});

// ------------------------------------------------------------ raw frame host
function framesCase(G, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], { id, run, out } = recorder();
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) }), error = { code: 0, parameter: '', previousCode: 0 };
  const world = { ...heap.hostServices, getShlGlobals: () => null, getRawMemoryErrorState: () => error, reportRawMemoryDiagnostic() { throw Error('native diagnostic'); } };
  const api = G.createNativeRawFrameGroups(world), manager = { field34: 0 }, node = { fieldc: { field180: manager }, field10: null, field150: 2 + Math.floor(random() * 3) };
  const hosts = [G.createNativeRawFrameHost(world), G.createNativeRawFrameHost(world)], groups = [], headers = [], actor = {};
  const addGroup = () => { const group = api.allocate(node); api.link(group); api.allocateMemory(group, 64 + Math.floor(random() * 3) * 40, 2); groups.push(group); return group; };
  addGroup(); addGroup();
  for (let step = 0; step < 60; step++) {
    const r = random(), h = pick(hosts).hostServices;
    if (r < 0.05) run('group', addGroup);
    else if (r < 0.3) { const g = pick(groups); run('lock', () => { const header = h.lockRawFrameMemory(actor, g, false, false); headers.push(header); return header; }); }
    else if (r < 0.4) { const g = pick(groups); run('unlock', () => h.unlockRawFrameMemory(actor, g)); }
    else if (r < 0.48) { const g = pick(groups); run('modification', () => { const header = h.getRawModificationHeader(actor, g); if (header) headers.push(header); return header; }); }
    else if (r < 0.8 && headers.length) { const header = pick(headers), offset = 16 * Math.floor(random() * 3); run('frame', () => h.getRawFramePointer(actor, header, offset)); }
    else if (r < 0.9 && headers.length) { const header = pick(headers); run('frameRead', () => { const f = h.getRawFramePointer(actor, header, 0); return [f.field0, f.points[0][1], f.rotations[1][2]]; }); }
    else if (r < 0.95) run('foreign', () => h.getRawFramePointer(actor, { backing: new Uint8Array(64) }, 0));
    else { const g = pick(groups); run('free', () => world.freeRawMemory(g)); }
  }
  return out;
}
test('raw frame host headers and frame caches match the former code per host', () => {
  let frames = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const before = framesCase(OLD_GROUPS, seed), after = framesCase(NEW_GROUPS, seed);
    assert.deepEqual(after, before, `seed ${seed}`); frames += before.filter(([l, v]) => l === 'frame' && typeof v === 'number').length;
  }
  assert.ok(frames > 1500, `coverage ${frames}`);
});

// ----------------------------------------------- frame point and Alpo physics
// Alpo physics results are recorded as 'A:<identity>:<actor>:<left>,<top>,<right>,<bottom>'
// with their own first-seen indexes, so frame-point identities are compared exactly.
function rectangleCase(P, A, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], { id, run, out } = recorder(), alpo = recorder().id;
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), world = { ...heap.hostServices };
  const tables = [{ address: 0x5b7e28 }, NATIVE_UTILITY_SPRITE_VTABLES.root, NATIVE_MOUSE_SPRITE_TABLES.root, NATIVE_BANNER_SPRITE_TABLES.root];
  const actors = Array.from({ length: 4 }, () => { const a = createNativeActorStorage(heap, heap.hostServices.allocateNativePetConstruction(0x4be4), 'pet'); a.execution.field0 = pick(tables); return a; });
  actors.push({ execution: 7 });
  const alpoValue = (rect, actor) => `A:${alpo(rect)}:${actors.indexOf(actor)}:${[rect.field0, rect.field4, rect.field8, rect.fieldc].join()}`;
  const points = [P.createNativeFramePointVirtuals(world), P.createNativeFramePointVirtuals(world)], physics = [A.createNativeAlpoPhysics(world), A.createNativeAlpoPhysics(world)];
  for (let step = 0; step < 70; step++) {
    const r = random(), a = pick(actors), b = pick(actors), p = random() < 0.3 ? points[0] : random() < 0.5 ? points[1] : (points.push(P.createNativeFramePointVirtuals(world)), points.at(-1));
    const f = random() < 0.4 ? physics[0] : random() < 0.5 ? physics[1] : (physics.push(A.createNativeAlpoPhysics(world)), physics.at(-1));
    if (r < 0.3) run('rect', () => p.invoke(a, a.execution?.field0 ?? tables[0], 0x28));
    else if (r < 0.38) run('rectWrite', () => { const rect = p.invoke(a, a.execution.field0, 0x28); rect.bottom = (random() * 400) | 0; return [rect.left, rect.top, rect.right, rect.bottom]; });
    else if (r < 0.45) run('compare', () => p.invoke(a, a.execution.field0, random() < 0.5 ? 0x54 : 0x58, b));
    else if (r < 0.5) run('point', () => JSON.stringify(p.invoke(a, a.execution.field0, 0x34)));
    else if (r < 0.75) run('alpoRect', () => alpoValue(f.invoke(a, NATIVE_BANNER_SPRITE_TABLES.root, 0x28), a));
    else if (r < 0.82) run('alpoMouse', () => alpoValue(f.invoke(a, NATIVE_MOUSE_SPRITE_TABLES.root, 0x30), a));
    else if (r < 0.87) run('alpoAlias', () => { const rect = f.invoke(a, NATIVE_BANNER_SPRITE_TABLES.root, 0x28); Object.defineProperty(rect, 'field4', { configurable: true, enumerable: true, value: 9, writable: true }); return rect.field4; });
    else if (r < 0.92) run('fields', () => { a.execution.field140 = (random() * 100) | 0; a.execution.field14c = (random() * 100) | 0; return a.execution.field14c; });
    else run('free', () => heap.hostServices.freeNativePetConstruction(heap.owner(a)));
  }
  return out;
}
// The outdoor-scenes pass (petz/performance/update-cost-scenes-and-weather.md, "Per-sprite passes in the outdoor scenes") keeps
// Alpo physics rectangle entries across physics instances. The original +28
// (420c10) returns this+0x140, the same pointer on every call, and every caller
// reads or copies the four fields, so only JS object identity across instances
// changes. Required here: frame-point RECT identities exactly as before; Alpo
// rectangles with the former values and failures on every use (an aliased,
// rebuilt or freed actor's entry is revalidated, never served stale); one
// rectangle object never serves two actors; and entries really are reused
// across instances. (An entry rebuilt by one instance after an alias replaces
// the shared one, so the former per-instance reuse pattern is not required.)
test('frame-point RECT views keep per-instance identity and Alpo physics rectangles keep the former values per actor', () => {
  let rects = 0, shared = 0;
  const alpo = value => typeof value === 'string' && value.startsWith('A:') ? value.split(':') : null;
  for (let seed = 1; seed <= 300; seed++) {
    const before = rectangleCase(OLD_POINTS, OLD_PHYSICS, seed), after = rectangleCase(NEW_POINTS, NEW_PHYSICS, seed);
    assert.equal(after.length, before.length, `seed ${seed}`);
    const owners = new Map(), instances = new Map();
    for (let i = 0; i < before.length; i++) {
      const [label, value] = before[i], old = alpo(value), now = alpo(after[i][1]);
      if (!old) { assert.deepEqual(after[i], before[i], `seed ${seed} step ${i}`); continue; }
      assert.ok(now, `seed ${seed} step ${i}: ${after[i][1]}`);
      assert.deepEqual([after[i][0], now[2], now[3]], [label, old[2], old[3]], `seed ${seed} step ${i} values`);
      if (owners.has(now[1])) assert.equal(owners.get(now[1]), now[2], `seed ${seed} step ${i} one actor per rectangle`);
      else owners.set(now[1], now[2]);
      // A new-code object the former code did not have for this use: reused from another instance.
      if (instances.has(now[1]) && !instances.get(now[1]).has(old[1])) shared++;
      (instances.get(now[1]) ?? instances.set(now[1], new Set()).get(now[1])).add(old[1]);
    }
    rects += before.filter(([l, v]) => (l === 'rect' && typeof v === 'number') || (l === 'alpoRect' && alpo(v))).length;
  }
  assert.ok(rects > 4500, `coverage ${rects}`);
  assert.ok(shared > 100, `cross-instance reuse ${shared}`);
});

// ------------------------------------------------------------------ region add
function regionCase(R, seed) {
  const random = rng(seed), { run, out } = recorder();
  const memory = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  const world = { ...memory.hostServices, getNativeRegionAddStackBytes: n => new Uint8Array(n).fill(0xcc), getShell: () => ({ field288: 0, field28c: 0, field290: 640, field294: 480 }) };
  const alloc = n => { const raw = world.allocateNativePetConstruction(n); memory.bytes(raw).fill(0); return raw; };
  const targets = Array.from({ length: 6 }, () => {
    const views = createNativeHeapRecordViews(memory, alloc(0x34)); views.pointers.add(0); views.pointers.add(12);
    const target = views.record(0, 0x34), capacity = Math.floor(random() * 7);
    if (capacity) { target.field0 = alloc(capacity * 16); target.fieldc = alloc(capacity * 4); }
    target.field8 = target.field14 = capacity; target.field18 = (random() * 40) | 0; return target;
  });
  const instances = [R.createNativeRegionAdd(world)];
  for (let step = 0; step < 50; step++) {
    const target = targets[Math.floor(random() * targets.length)], api = random() < 0.6 ? instances[0] : (instances.push(R.createNativeRegionAdd(world)), instances.at(-1));
    const rect = createNativeHeapRecordViews(memory, alloc(16)).record(0, 16), x = (random() * 600) | 0, y = (random() * 440) | 0;
    [rect.field0, rect.field4, rect.field8, rect.fieldc] = [x, y, x + ((random() * 40) | 0) - 4, y + ((random() * 40) | 0) - 4];
    run('add', () => api.add(target, rect) === rect);
    run('state', () => {
      const rows = target.field4 > 0 ? memory.bytes(target.field0) : new Uint8Array(0), areas = target.field10 > 0 ? memory.bytes(target.fieldc) : new Uint8Array(0);
      return [target.field4, target.field8, target.field10, target.field14, target.field1c, target.field20, target.field24, target.field28, hash(rows.subarray(0, target.field4 * 16)), hash(areas.subarray(0, target.field10 * 4))].join();
    });
  }
  run('frames', () => JSON.stringify([memory.stackDiagnostics(), memory.diagnostics()]));
  return out;
}
test('region add matches the former code over seeded rectangle sequences', () => {
  let grown = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const before = regionCase(OLD_REGIONS, seed), after = regionCase(NEW_REGIONS, seed);
    assert.deepEqual(after, before, `seed ${seed}`); grown += before.filter(([l, v]) => l === 'state' && Number(String(v).split(',')[0]) >= 3).length;
  }
  assert.ok(grown > 1000, `coverage ${grown}`);
});
