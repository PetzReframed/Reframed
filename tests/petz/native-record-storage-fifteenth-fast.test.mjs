// Fifteenth speed pass: a registration lookup skips the fallback WeakMap
// until a value that cannot take the private field is registered; record
// scalar stores reuse the parse of a names array and skip the prototype walk
// for names that already have accessors; the direct-field check indexes a
// plain array whose iterator is the original one. Each seeded case runs the
// same operations against the former pair (*-fifteenth-reference.js) and the
// current pair and requires identical results, failures, object identities,
// bytes and observed reads. Beyond the fourteenth pass's operations, cases
// reuse, mutate and proxy names arrays (getter elements, logging proxies,
// changed lengths, an own iterator), patch the array iterator, give records
// own names or other prototypes, and register frozen values in later seeds.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as NEW_MEMORY from '../../web/shared/native-runtime-memory.js';
import * as NEW_STORAGE from '../../web/petz/native-actor-storage.js';
import * as OLD_MEMORY from './native-runtime-memory-fifteenth-reference.js';
import * as OLD_STORAGE from './native-actor-storage-fifteenth-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function recorder() {
  const ids = new Map(), out = [];
  const id = v => (v !== null && (typeof v === 'object' || typeof v === 'function')) ? (ids.has(v) ? ids.get(v) : (ids.set(v, ids.size), ids.size - 1)) : v;
  const run = (label, work) => { try { out.push([label, id(work())]); } catch (error) { out.push([label, `ERR:${error?.constructor?.name}:${error?.message}`]); } };
  return { id, run, out };
}
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

function memoryCase(M, S, seed, frozenValues) {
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
  // Names arrays kept for the whole case, so later stores and checks reuse
  // (or must not reuse) an earlier parse.
  const log = [], rotating = ['field0', 'field4', 'flag1', 'field8'];
  let turn = 0;
  const getterNames = ['field0', 'field4']; Object.defineProperty(getterNames, 1, { get: () => rotating[turn++ % rotating.length], enumerable: true });
  const namePool = [['field0', 'field4'], ['field8', 'fieldc', 'flag1'], Object.freeze(['field0', 'flag4', 'field8']), ['field04', 'flag01', 'field4'], ['field2', 'field6'], getterNames,
    new Proxy(['field0', 'fieldc', 'flag7'], { get(t, k, r) { log.push(String(k)); return Reflect.get(t, k, r); } }), ['field10', 'field0'], [], ['field0', 'field0', 'field4']];
  const iterated = ['field0', 'field4', 'field8']; iterated[Symbol.iterator] = function* () { log.push('own iterator'); yield* ['field4', 'field0']; }; namePool.push(iterated);
  const valuesFor = names => { const n = random() < 0.1 ? names.length + 1 : names.length, v = []; for (let i = 0; i < n; i++) v.push(random() < 0.05 ? pick(['1', null, 1.5]) : (random() * 0x7fffffff) | 0); return v; };
  const ARRAY_ITERATOR = Object.getPrototypeOf([][Symbol.iterator]());
  const withIterator = (mode, work) => {
    if (mode === 0) return work();
    const next = ARRAY_ITERATOR.next;
    if (mode === 1) ARRAY_ITERATOR.next = function () { log.push('next'); return next.call(this); };
    else ARRAY_ITERATOR.return = function () { log.push('return'); return { done: true }; };
    try { return work(); } finally { if (mode === 1) ARRAY_ITERATOR.next = next; else delete ARRAY_ITERATOR.return; }
  };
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
    else if (r < 0.9) { const raw = pick(allocations); run('free', () => { const handle = host.globalHandle(raw); if (handle) return host.globalFree(handle); try { return host.freeNativePetConstruction(raw); } catch { return memory.releaseStackStorage(raw); } }); }
    else if (r < 0.95 && records.length) { const rec = pick(records), names = pick(namePool), receiver = random() < 0.8 ? rec : pick(receivers(rec)), values = valuesFor(names); run('scalars', () => { const ok = S.tryWriteNativeHeapRecordScalars(receiver, names, values); return JSON.stringify([ok, ok ? hash(memory.bytes(rec)) : null, log.splice(0).join()]); }); }
    else if (r < 0.97 && records.length) { const rec = pick(records), names = pick(namePool), mode = random() < 0.85 ? 0 : 1 + int(2), receiver = random() < 0.9 ? rec : pick(receivers(rec)), scalar = random() < 0.5; run('direct', () => JSON.stringify([withIterator(mode, () => S.nativeHeapRecordHasDirectFields(receiver, names, scalar)), log.splice(0).join()])); }
    else if (r < 0.98) { const names = pick(namePool.slice(0, 5)), op = int(4), index = int(names.length + 1), name = pick(FIELD_NAMES); run('mutateNames', () => { if (Object.isFrozen(names)) return 'frozen'; if (op === 0) names[index] = name; else if (op === 1) names.push(name); else if (op === 2) names.pop(); else names.length = index; return names.join(); }); }
    else if (r < 0.985 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES); run('ownName', () => { Object.defineProperty(rec, name, { value: 5, configurable: true, writable: true }); return rec[name]; }); }
    else if (r < 0.99 && records.length) { const rec = pick(records), other = pick(records), plain = random() < 0.5; run('prototype', () => { Object.setPrototypeOf(rec, plain ? Object.prototype : Object.getPrototypeOf(other)); return Object.getPrototypeOf(rec) === Object.prototype; }); }
    else if (r < 0.995) { const raw = pick(allocations), value = Object.freeze(random() < 0.5 ? {} : { backing: raw.subarray(0, 4) }); run('frozen', () => { if (frozenValues) { memory.bindView(value, raw); views.push(value); } return JSON.stringify([M.nativeRuntimeMemoryFor(value) === memory, M.nativeRuntimeMemoryFor(new Proxy(value, {})) === memory, M.nativeRuntimeMemoryFor(Object.preventExtensions({})) === memory]); }); }
    else if (r < 0.998 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES); run('has', () => name in rec); }
    else { const v = pick(views); run('hash', () => hash(memory.bytes(v))); }
  }
  for (const raw of allocations) run('final', () => hash(raw));
  run('diagnostics', () => JSON.stringify(memory.diagnostics()));
  return out;
}

test('runtime memory and record scalar stores match the former pair over seeded cases', () => {
  let reads = 0, failures = 0; const counts = { scalarsOk: 0, scalarsNo: 0, directTrue: 0, directFalse: 0, logged: 0, frozen: 0 };
  // Frozen values are registered only in the second half, so the first half
  // runs with the fallback registry never used.
  for (let seed = 1; seed <= 1200; seed++) {
    const frozenValues = seed > 600, before = memoryCase(OLD_MEMORY, OLD_STORAGE, seed, frozenValues), after = memoryCase(NEW_MEMORY, NEW_STORAGE, seed, frozenValues);
    assert.deepEqual(after, before, `seed ${seed}`);
    reads += before.filter(([l, v]) => (l === 'read' || l === 'get') && typeof v === 'number').length;
    failures += before.filter(([, v]) => typeof v === 'string' && v.startsWith('ERR')).length;
    for (const [l, raw] of before) {
      const v = typeof raw === 'string' && raw.startsWith('[') ? JSON.parse(raw) : raw;
      if (l === 'scalars' && Array.isArray(v)) { counts[v[0] ? 'scalarsOk' : 'scalarsNo']++; if (v[2]) counts.logged++; }
      if (l === 'direct' && Array.isArray(v)) { counts[v[0] ? 'directTrue' : 'directFalse']++; if (v[1]) counts.logged++; }
      if (l === 'frozen' && Array.isArray(v) && v[0]) counts.frozen++;
    }
  }
  assert.ok(reads > 4000 && failures > 3000 && counts.scalarsOk > 300 && counts.scalarsNo > 1000 && counts.directTrue > 200 && counts.directFalse > 200 && counts.logged > 100 && counts.frozen > 50,
    `coverage ${reads} reads, ${failures} failures, ${JSON.stringify(counts)}`);
});
