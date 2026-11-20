// Nineteenth speed pass: the heap's token maps are keyed by small integers
// (tokenKey), an allocation's offset-0 token is a record slot (token0) instead
// of a per-allocation Map, writePointer keeps the base record word() found, a
// record projection's byte access returns the allocation when the projection
// has no view backing, and the DWORD-copy eligibility (dwordRuns) reads each
// record's prototype once per range. Each seeded case runs the same operations
// against the former pair (*-nineteenth-reference.js) and the current pair and
// requires identical results (pointer tokens included), failures, object
// identities, diagnostics and bytes of every allocation.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as NEW_MEMORY from '../../web/shared/native-runtime-memory.js';
import * as NEW_STORAGE from '../../web/petz/native-actor-storage.js';
import * as OLD_MEMORY from './native-runtime-memory-nineteenth-reference.js';
import * as OLD_STORAGE from './native-actor-storage-nineteenth-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function recorder() {
  const ids = new Map(), out = [];
  const id = v => (v !== null && (typeof v === 'object' || typeof v === 'function')) ? (ids.has(v) ? ids.get(v) : (ids.set(v, ids.size), ids.size - 1)) : v;
  const run = (label, work) => { try { out.push([label, id(work())]); } catch (error) { out.push([label, `ERR:${error?.constructor?.name}:${error?.message}`]); } };
  return { id, run, out };
}
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

// Heap operations: allocations (heap, global, stack, shared-buffer stack),
// views and projections, pointer reads and writes of allocations, interior
// views, temporaries (objects with field4/field8/fieldc), native addresses
// (some at or above 0x80000000, where synthetic tokens live), raw DWORD
// stores, token(), resolvePointer of arbitrary DWORDs, frees and reallocs.
function memoryCase(M, S, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { id, run, out } = recorder();
  const shared = new ArrayBuffer(4096); let sharedAt = 0;
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => { const b = random() < 0.5 ? new Uint8Array(n) : new Uint8Array(new ArrayBuffer(n + 8), 4 * int(2), n); for (let i = 0; i < n; i++) b[i] = int(256); return b; } });
  const host = memory.hostServices, allocations = [], views = [], records = [], handles = [], tokens = [];
  const temporary = () => ({ field4: int(9), field8: null, fieldc: null });
  const addresses = [0x401000, 0x5b68a0, 0x80000000, 0x80000002, 0x80000007, 0xfffffffe, 1];
  const targets = [temporary(), temporary(), { plain: 1 }, ...addresses.map(address => random() < 0.5 ? Object.freeze({ address }) : { address })];
  const allocate = () => {
    const kind = random();
    if (kind < 0.45) { const raw = host.allocateNativePetConstruction(4 * (1 + int(10)) + (random() < 0.1 ? 2 : 0)); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.6) { const handle = host.globalAlloc(random() < 0.5 ? 2 : 0x42, 4 * (1 + int(8))), raw = host.globalLock(handle); handles.push(handle); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.75) { const n = 4 * (2 + int(6)), at = (sharedAt = (sharedAt + 64) % 3968) + (random() < 0.15 ? 2 : 0); const raw = memory.registerStackStorage(new Uint8Array(shared, at, n)); allocations.push(raw); views.push(raw); return raw; }
    const raw = memory.registerStackStorage(new Uint8Array(4 * (2 + int(6)))); allocations.push(raw); views.push(raw); return raw;
  };
  const pointerValue = () => { const r = random(); return r < 0.12 ? null : r < 0.5 ? pick(views) : r < 0.75 ? pick(targets) : r < 0.85 && tokens.length ? pick(tokens) : (random() * 0x7fffffff) | 0; };
  const layouts = [undefined, { words: [0], bytes: [4], unsigned: [8] }, { bytes: [0, 1, 2, 3], words: [], unsigned: [] }];
  const project = () => {
    const base = random() < 0.25 && records.length ? pick(records) : pick(allocations), v = S.createNativeHeapRecordViews(memory, base), off = 4 * int(3), len = 4 * (1 + int(3));
    if (random() < 0.6) v.pointers.add(off + 4 * int(2));
    const r = v.record(off, len, pick(layouts)); records.push(r); views.push(r); return r;
  };
  const bound = () => { const raw = pick(allocations), backing = random() < 0.5 ? undefined : random() < 0.5 ? raw.subarray(4 * int(2)) : new DataView(raw.buffer, raw.byteOffset, raw.byteLength); const v = memory.bindView(backing === undefined ? {} : { backing }, raw); views.push(v); return v; };
  const FIELD_NAMES = ['field0', 'field4', 'field8', 'fieldc', 'flag4', 'field2', 'field10'];
  for (let i = 0; i < 5; i++) run('alloc', allocate);
  for (let step = 0; step < 140; step++) {
    const r = random();
    if (r < 0.06) run('alloc', allocate);
    else if (r < 0.1) { const raw = pick(allocations), off = 4 * int(3); run('bytes', () => { const v = memory.bytes(raw, off, random() < 0.5 ? undefined : 4 * int(3)); views.push(v); return v; }); }
    else if (r < 0.13) { const raw = pick(allocations), a = 4 * int(3); run('subarray', () => { const v = raw.subarray(a, a + 4 * (1 + int(3))); views.push(v); return v; }); }
    else if (r < 0.16) run('project', project);
    else if (r < 0.19) run('bound', bound);
    else if (r < 0.21 && records.length) { const rec = pick(records), raw = pick(allocations); run('rebacking', () => { rec.backing = random() < 0.5 ? raw.subarray(0, 8) : undefined; return null; }); }
    else if (r < 0.28 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES); run('get', () => rec[name]); }
    else if (r < 0.33 && records.length) { const rec = pick(records), name = pick(FIELD_NAMES), value = random() < 0.4 ? pointerValue() : (random() * 0x7fffffff) | 0; run('set', () => { rec[name] = value; return rec[name]; }); }
    else if (r < 0.43) { const v = pick(views), off = random() < 0.9 ? 4 * int(4) : 2; run('read', () => memory.readPointer(v, off)); }
    else if (r < 0.58) { const v = pick(views), off = random() < 0.9 ? 4 * int(4) : 1, p = pointerValue(); run('write', () => { memory.writePointer(v, off, p); return memory.readPointer(v, off); }); }
    else if (r < 0.62) { const v = pick(views), i = int(3); run('words', () => { const w = memory.pointerWords(v); return random() < 0.5 ? w[i] : (w[i] = pointerValue(), w[i]); }); }
    else if (r < 0.68) { const v = random() < 0.6 ? pick(views) : pick(targets); run('token', () => { const t = memory.token(v); tokens.push(t); return t; }); }
    else if (r < 0.72) { const value = random() < 0.4 && tokens.length ? pick(tokens) : random() < 0.5 ? 0x80000000 + int(64) : pick([0, 1, 0x401000, 0x5b68a0, 0xfffffffe, 0xffffffff, -1, 1.5]); run('resolve', () => memory.resolvePointer(value)); }
    else if (r < 0.76) { const raw = pick(allocations), at = 4 * int(3), value = random() < 0.6 && tokens.length ? pick(tokens) : 0x80000000 + int(64); run('rawStore', () => { const b = memory.bytes(raw); if (at + 4 <= b.length) new DataView(b.buffer, b.byteOffset, b.length).setUint32(at, value, true); return memory.readPointer(raw, at); }); }
    else if (r < 0.79) { run('temporary', () => { const t = temporary(); targets.push(t); return t; }); }
    else if (r < 0.82) { const v = pick(views); run('access', () => { const a = memory.createByteAccess(v); const b = a(); return JSON.stringify([id(b), b.byteOffset, b.length]); }); }
    else if (r < 0.85) { const v = pick(views); run('runtimeByteData', () => { const d = M.nativeRuntimeByteDataView(v); return d && JSON.stringify([d.byteOffset, d.byteLength]); }); }
    else if (r < 0.87) { const v = pick(views); run('slots', () => { const s = M.nativeRuntimePointerSlots(v); return s && JSON.stringify([s.count, s.count ? id(s.read(0)) : null]); }); }
    else if (r < 0.89 && handles.length) { const h = pick(handles); run('realloc', () => host.globalReAlloc(h, 4 * (1 + int(6)), 2) && host.globalSize(h)); }
    else if (r < 0.9 && handles.length) { const h = pick(handles); run('handleToken', () => { const t = memory.token(h); tokens.push(t); return t; }); }
    else if (r < 0.96) { const raw = pick(allocations); run('free', () => { const handle = host.globalHandle(raw); if (handle) return host.globalFree(handle); try { return host.freeNativePetConstruction(raw); } catch { return memory.releaseStackStorage(raw); } }); }
    else { const v = pick(views); run('hash', () => hash(memory.bytes(v))); }
  }
  for (const raw of allocations) run('final', () => hash(raw));
  run('diagnostics', () => JSON.stringify([memory.diagnostics(), memory.stackDiagnostics()]));
  return out;
}

test('runtime memory tokens, pointer writes and projection access match the former pair over seeded cases', () => {
  const seen = { token: 0, resolve: 0, temporaryWrites: 0, failures: 0 };
  for (let seed = 1; seed <= 1500; seed++) {
    const before = memoryCase(OLD_MEMORY, OLD_STORAGE, seed), after = memoryCase(NEW_MEMORY, NEW_STORAGE, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    for (const [label, value] of before) {
      if (label === 'token' && typeof value === 'number') seen.token++;
      if (label === 'resolve' && !(typeof value === 'string' && value.startsWith('ERR'))) seen.resolve++;
      if (typeof value === 'string' && value.startsWith('ERR')) seen.failures++;
    }
  }
  assert.ok(seen.token > 3000 && seen.resolve > 1000 && seen.failures > 3000, JSON.stringify(seen));
});

// DWORD copy eligibility over actor records (Fudger alias and plain
// prototypes), own fields and aliases at names inside and outside the range,
// pointer slots, replaced prototypes, narrow layouts and an inherited
// Object.prototype field name.
function dwordCase(M, S, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { run, out } = recorder();
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 4) b[i] = int(256); return b; } }), host = memory.hostServices;
  const kind = pick(['alpo', 'pet', 'script', 'sprite']), size = { sprite: 0x1d8, script: 0x343c, alpo: 0x3c6c, pet: 0x4be4 }[kind];
  const actor = S.createNativeActorStorage(memory, host.allocateNativePetConstruction(size), kind), execution = actor.execution;
  const plain = S.createNativeHeapRecordViews(memory, host.allocateNativePetConstruction(0x400)), plainRecord = plain.record(0, 0x400, random() < 0.2 ? { words: [0x40 + 2 * int(8)] } : undefined);
  const fudger = 0x1e0 + 0xb8 * int(3) + 4 * int(10);
  const ranges = kind === 'sprite' ? [[0x40, 0x100], [0x100, 0x40], [0x60, 0x60]] : [[0x3084, 0x31b8], [0x31b8, 0x3084], [0x3084 + 232, 0x31b8 + 232], [fudger, fudger + 0x40], [0x40, 0x3084]];
  const define = (target, name) => Object.defineProperty(target, name, { configurable: true, enumerable: true, value: 7, writable: true });
  const inherit = random() < 0.08 ? `field${(ranges[0][0] + 4 * int(19)).toString(16)}` : null;
  if (inherit) Object.defineProperty(Object.prototype, inherit, { configurable: true, value: 3, writable: true });
  try {
    for (let step = 0; step < 12; step++) {
      const r = random(), [a, b] = pick(ranges), count = 1 + int(57), target = random() < 0.7 ? execution : plainRecord, source = random() < 0.7 ? execution : plainRecord;
      if (r < 0.08) run('own', () => define(pick([execution, plainRecord]), `field${(pick([a, b]) + 4 * int(60)).toString(16)}`) && null);
      else if (r < 0.12) run('pointer', () => { (target === execution ? S.nativeActorRecordViews(memory, actor) : plain).pointers.add(pick([a, b]) + 4 * int(60)); return null; });
      else if (r < 0.14) run('prototype', () => { Object.setPrototypeOf(pick([execution, plainRecord]), random() < 0.5 ? Object.prototype : Object.getPrototypeOf(plainRecord)); return null; });
      else if (r < 0.55) run('runs', () => { const runs = S.nativeHeapRecordDwordRuns(target, a % (target === execution ? size : 0x400), source, b % (source === execution ? size : 0x400), count); return runs && JSON.stringify(runs.slice(1).concat([runs[0] === runs[2]])); });
      else if (r < 0.8) run('equal', () => S.tryEqualNativeHeapRecordDwords(target, a, source, b, count));
      else run('copy', () => [S.tryCopyNativeHeapRecordDwords(target, a, source, b, count), hash(memory.bytes(memory.owner(execution))), hash(memory.bytes(memory.owner(plainRecord)))]);
    }
  } finally { if (inherit) delete Object.prototype[inherit]; }
  return out;
}

test('DWORD copy eligibility matches the former per-name checks over seeded cases', () => {
  const results = { eligible: 0, rejected: 0 };
  for (let seed = 1; seed <= 1200; seed++) {
    const before = dwordCase(OLD_MEMORY, OLD_STORAGE, seed), after = dwordCase(NEW_MEMORY, NEW_STORAGE, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    for (const [label, value] of before) if (label === 'runs') results[value === null ? 'rejected' : 'eligible']++;
  }
  assert.ok(results.eligible > 1000 && results.rejected > 1000, JSON.stringify(results));
});

// nativePlainHeapRecord's layout key, kept per frozen pointers array: frozen
// and unfrozen arrays with equal and different contents, a hole read through
// Array.prototype, a replaced join, and records broken by a pointer store.
function plainCase(M, S, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { id, run, out } = recorder();
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), host = memory.hostServices;
  const owners = [host.allocateNativePetConstruction(64), host.allocateNativePetConstruction(64)];
  const frozen = [Object.freeze([0]), Object.freeze([0]), Object.freeze([4, 8]), Object.freeze([4, 8]), Object.freeze([, 4]), Object.freeze([])], loose = [[0], [4, 8], [8]];
  const join = Array.prototype.join;
  try {
    for (let step = 0; step < 40; step++) {
      const r = random();
      if (r < 0.05) { Array.prototype[0] = pick([0, 4, 8]); run('proto', () => null); }
      else if (r < 0.08) { delete Array.prototype[0]; run('unproto', () => null); }
      else if (r < 0.1) { Array.prototype.join = function (...a) { return join.apply(this, a) + (random() < 0.5 ? '' : 'x'); }; run('join', () => null); }
      else if (r < 0.13) { Array.prototype.join = join; run('unjoin', () => null); }
      else if (r < 0.2) { const owner = pick(owners), p = pick(frozen); run('break', () => { const rec = S.nativePlainHeapRecord(memory, owner, 8, 16, p); rec.fieldc = null; rec.fieldc = int(9); return rec.fieldc; }); }
      else { const owner = pick(owners), offset = 4 * int(3), p = random() < 0.7 ? pick(frozen) : pick(loose); run('plain', () => { const rec = S.nativePlainHeapRecord(memory, owner, offset, pick([12, 16]), p); rec.field4 = random() < 0.5 ? null : int(99); return [id(rec), rec.field0, rec.field4]; }); }
    }
  } finally { Array.prototype.join = join; delete Array.prototype[0]; }
  return out;
}
test('plain heap record layout keys match the former keys over seeded cases', () => {
  for (let seed = 1; seed <= 600; seed++) assert.deepEqual(plainCase(NEW_MEMORY, NEW_STORAGE, seed), plainCase(OLD_MEMORY, OLD_STORAGE, seed), `seed ${seed}`);
});
