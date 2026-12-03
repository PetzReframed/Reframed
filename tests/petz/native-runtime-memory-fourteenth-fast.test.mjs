// Fourteenth speed pass: record field accessors carry the bodies of stateOf,
// access and read/write (byte names in their own literal), and the heap's
// pointer word lookup takes a registered or bound value's own allocation
// instead of locating its byte view again. Each seeded case runs the same
// operations against the former pair (*-fourteenth-reference.js) and the
// current pair and requires identical results, failures, object identities
// and bytes. Cases include accessors reached through other receivers, set
// layouts, out-of-range names, overlapping allocations, and a wrapping memory
// whose callbacks free storage, re-back records or return non-numbers.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as NEW_MEMORY from '../../web/shared/native-runtime-memory.js';
import * as NEW_STORAGE from '../../web/petz/native-actor-storage.js';
import * as OLD_MEMORY from './native-runtime-memory-fourteenth-reference.js';
import * as OLD_STORAGE from './native-actor-storage-fourteenth-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function recorder() {
  const ids = new Map(), out = [];
  const id = v => (v !== null && (typeof v === 'object' || typeof v === 'function')) ? (ids.has(v) ? ids.get(v) : (ids.set(v, ids.size), ids.size - 1)) : v;
  const run = (label, work) => { try { out.push([label, id(work())]); } catch (error) { out.push([label, `ERR:${error?.constructor?.name}:${error?.message}`]); } };
  return { id, run, out };
}
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

function memoryCase(M, S, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { id, run, out } = recorder();
  const shared = new ArrayBuffer(4096); let sharedAt = 0, lastSize = 0;
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => { const pad = random() < 0.5 ? 4 * int(4) : random() < 0.1 ? 2 : 0, b = new Uint8Array(new ArrayBuffer(n + pad + 8), pad, n); for (let i = 0; i < n; i++) b[i] = int(256); return b; } });
  const host = memory.hostServices, allocations = [], views = [], records = [], targets = [{ field4: 1, field8: 2, fieldc: 3 }, { address: 0x401000 }, { plain: 1 }, Object.freeze({ address: 0x5b68a0 })];
  const allocate = () => {
    const kind = random();
    if (kind < 0.5) { const raw = host.allocateNativePetConstruction(4 * (1 + int(12)) + (random() < 0.15 ? 2 : 0)); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.65) { const handle = host.globalAlloc(random() < 0.5 ? 2 : 0x42, 4 * (1 + int(8))), raw = host.globalLock(handle); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.85) { const n = 4 * (2 + int(6)), adjacent = random() < 0.4 && lastSize > 0 && sharedAt + lastSize + 64 < 4096, at = adjacent ? sharedAt + lastSize + (random() < 0.3 ? -4 : 0) : (sharedAt = (sharedAt + 64) % 3968) + (random() < 0.2 ? 2 : 0); if (adjacent) sharedAt = at; lastSize = n; const raw = memory.registerStackStorage(new Uint8Array(shared, at, n)); allocations.push(raw); views.push(raw); return raw; }
    const raw = memory.registerStackStorage(new Uint8Array(4 * (2 + int(6)))); allocations.push(raw); views.push(raw); return raw;
  };
  // A memory whose callbacks run user code mid-access: they may free an
  // allocation, re-back a record, or answer with a non-number.
  const wrapped = {
    bytes: (v, ...a) => { const r = random(); if (r < 0.04) { const raw = pick(allocations); try { host.freeNativePetConstruction(raw); } catch { try { memory.releaseStackStorage(raw); } catch {} } } else if (r < 0.07 && records.length) pick(records).backing = pick(allocations).subarray(0, 8); return memory.bytes(v, ...a); },
    createByteAccess: undefined,
    readPointer: (v, o) => { const r = random(); return r < 0.08 ? 'not a pointer' : r < 0.12 ? 1.5 : memory.readPointer(v, o); },
    writePointer: (v, o, p) => { if (random() < 0.08) return undefined; return memory.writePointer(v, o, p); },
    bindView: (v, a) => memory.bindView(v, a), token: v => memory.token(v), resolvePointer: v => memory.resolvePointer(v), owner: v => memory.owner(v),
  };
  const layouts = [undefined, { words: [0], bytes: [4], unsigned: [8] }, { words: new Set([0, 6]), bytes: [4, 9], unsigned: new Set([8]) }, { bytes: [0, 1, 2, 3], words: [], unsigned: [] }, { words: [2.5], bytes: [-1], unsigned: [12] }];
  const project = () => {
    const raw = pick(allocations), v = S.createNativeHeapRecordViews(random() < 0.2 ? wrapped : memory, raw), off = 4 * int(3), len = random() < 0.1 ? 1 + int(3) : 4 * (1 + int(3));
    if (random() < 0.5) v.pointers.add(off + 4 * int(2));
    const r = v.record(off, len, pick(layouts)); records.push(r); views.push(r); return r;
  };
  const FIELD_NAMES = ['field0', 'field4', 'field8', 'fieldc', 'field2', 'field6', 'field9', 'field10', 'flag1', 'flag4', 'flag7', 'flagb', 'flag0', 'field04', 'field008', 'flag01'];
  const receivers = rec => [rec, Object.create(rec), new Proxy(rec, {}), {}, Object.create(null), 7, undefined];
  const foreign = M.createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), alien = foreign.hostServices.allocateNativePetConstruction(16); views.push(alien);
  for (let i = 0; i < 4; i++) run('alloc', allocate);
  for (let step = 0; step < 110; step++) {
    const r = random();
    if (r < 0.06) run('alloc', allocate);
    else if (r < 0.1) run('overlap', () => memory.registerStackStorage(pick(allocations).subarray(0, 4)));
    else if (r < 0.15) { const raw = pick(allocations), off = 4 * int(3), len = random() < 0.3 ? undefined : 4 * int(3); run('bytes', () => { const v = memory.bytes(raw, off, len); views.push(v); return v; }); }
    else if (r < 0.19) { const raw = pick(allocations), a = int(3) * (random() < 0.8 ? 4 : 1); run('subarray', () => { const v = raw.subarray(a, a + 4 * (1 + int(3))); views.push(v); return v; }); }
    else if (r < 0.22) { const raw = pick(allocations), a = 4 * int(2); run('dataview', () => { const v = new DataView(raw.buffer, raw.byteOffset + a, Math.max(0, raw.byteLength - a)); views.push(v); return v; }); }
    else if (r < 0.25) { const raw = pick(allocations); run('backed', () => { const v = { backing: random() < 0.3 ? new DataView(raw.buffer, raw.byteOffset, raw.byteLength) : raw.subarray(4, raw.length) }; views.push(v); return v; }); }
    else if (r < 0.27) run('project', project);
    else if (r < 0.29) { const raw = pick(allocations), a = 4 * int(2); run('boundData', () => { const v = memory.bindView({ backing: random() < 0.6 ? new DataView(raw.buffer, raw.byteOffset + a, Math.max(0, raw.byteLength - a)) : raw.subarray(a) }, raw); views.push(v); return v; }); }
    else if (r < 0.31 && records.length) { const rec = pick(records), raw = pick(allocations); run('rebacking', () => { rec.backing = random() < 0.5 ? raw.subarray(0, 8) : new DataView(raw.buffer, raw.byteOffset, raw.byteLength); return null; }); }
    else if (r < 0.36 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES); run('get', () => rec[name]); }
    else if (r < 0.38 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES), receiver = pick(receivers(rec)); run('getVia', () => Reflect.get(rec, name, receiver)); }
    else if (r < 0.42 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES), value = random() < 0.25 ? pick(views) : random() < 0.1 ? null : random() < 0.1 ? pick([1.5, -1, 0x1ffff, '12', NaN]) : (random() * 0x7fffffff) | 0; run('set', () => { rec[name] = value; return rec[name]; }); }
    else if (r < 0.44 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES), receiver = pick(receivers(rec)), value = random() < 0.3 ? pick(views) : (random() * 0x7fff) | 0; run('setVia', () => [Reflect.set(rec, name, value, receiver), Reflect.get(rec, name)]); }
    else if (r < 0.52) { const v = pick(views), off = random() < 0.85 ? 4 * int(4) : 2; run('read', () => memory.readPointer(v, off)); }
    else if (r < 0.6) { const v = pick(views), off = random() < 0.85 ? 4 * int(4) : 1, p = random() < 0.2 ? null : random() < 0.5 ? pick(views) : random() < 0.5 ? pick(targets) : (random() * 0x7fffffff) | 0; run('write', () => memory.writePointer(v, off, p)); }
    else if (r < 0.64) { const v = pick(views), i = int(3); run('words', () => { const w = memory.pointerWords(v); return random() < 0.5 ? w[i] : (w[i] = pick(views), w[i]); }); }
    else if (r < 0.66) { const v = pick(views); run('wordCount', () => memory.pointerWordCount(v)); }
    else if (r < 0.7) { const v = pick(views); run('span', () => { const s = M.nativeRuntimeSpan(v); return s && JSON.stringify([s.offset, s.length, s.backed, id(s.held), id(s.bytes), s.direct(), s.life.freed]); }); }
    else if (r < 0.73) { const v = pick(views); run('slots', () => { const s = M.nativeRuntimePointerSlots(v); return s && JSON.stringify([s.count, s.count ? id(s.read(0)) : null]); }); }
    else if (r < 0.77) { const v = pick(views); run('runtimeByteData', () => { const d = M.nativeRuntimeByteDataView(v); return d && JSON.stringify([d.byteLength, d.byteLength >= 4 ? d.getUint32(0, true) : null]); }); }
    else if (r < 0.8) { const v = pick(views); run('access', () => { const a = memory.createByteAccess(v); const b = a(); return JSON.stringify([id(b), b.byteOffset - v.byteOffset, b.length]); }); }
    else if (r < 0.84) { const v = random() < 0.8 ? pick(views) : pick(targets); run('token', () => memory.token(v)); }
    else if (r < 0.86) { const v = pick(views); run('memoryFor', () => M.nativeRuntimeMemoryFor(v) === memory); }
    else if (r < 0.88) { const raw = pick(allocations); run('realloc', () => { const h = host.globalHandle(raw); return h ? host.globalReAlloc(h, 4 * (1 + int(6)), 2) && host.globalSize(h) : null; }); }
    else if (r < 0.92) { const raw = pick(allocations); run('free', () => { const handle = host.globalHandle(raw); if (handle) return host.globalFree(handle); try { return host.freeNativePetConstruction(raw); } catch { return memory.releaseStackStorage(raw); } }); }
    else { const v = pick(views); run('hash', () => hash(memory.bytes(v))); }
  }
  for (const raw of allocations) run('final', () => hash(raw));
  run('diagnostics', () => JSON.stringify(memory.diagnostics()));
  return out;
}

test('runtime memory and record projections match the former pair over seeded cases', () => {
  let reads = 0, failures = 0, records = 0; const via = { ok: 0, failed: 0 };
  for (let seed = 1; seed <= 1000; seed++) {
    const before = memoryCase(OLD_MEMORY, OLD_STORAGE, seed), after = memoryCase(NEW_MEMORY, NEW_STORAGE, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    reads += before.filter(([l, v]) => (l === 'read' || l === 'get') && typeof v === 'number').length;
    failures += before.filter(([, v]) => typeof v === 'string' && v.startsWith('ERR')).length;
    records += before.filter(([l, v]) => (l === 'get' || l === 'getVia') && typeof v === 'number').length;
    for (const [l, v] of before) if (l === 'getVia' || l === 'setVia') via[typeof v === 'string' && v.startsWith('ERR') ? 'failed' : 'ok']++;
  }
  assert.ok(reads > 4000 && failures > 3000 && records > 1000 && via.ok > 250 && via.failed > 1000, `coverage ${reads} reads, ${records} record reads, ${failures} failures, ${JSON.stringify(via)}`);
});

test('allocation records share one hidden class whatever their later slots', () => {
  const memory = NEW_MEMORY.createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), raw = memory.hostServices.allocateNativePetConstruction(16);
  const handle = memory.hostServices.globalAlloc(2, 8), locked = memory.hostServices.globalLock(handle);
  const a = NEW_MEMORY.NativeRuntimeView.owner(NEW_STORAGE.createNativeHeapRecordViews(memory, raw).record(0, 4)), keys = Object.keys(a);
  assert.deepEqual(keys, ['raw', 'kind', 'fixed', 'freed', 'memory', 'locks', 'pointerTokens', 'token0', 'internal', 'view', 'slots', 'nonemptySlots', 'dataView', 'life', 'access', 'accessPublished', 'temporarySlots', 'handle', 'movable']);
  const b = NEW_MEMORY.NativeRuntimeView.owner(NEW_STORAGE.createNativeHeapRecordViews(memory, locked).record(0, 4));
  assert.deepEqual(Object.keys(b), keys);
  assert.equal(b.handle, handle); assert.equal(b.movable, true);
});
