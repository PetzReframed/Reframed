// Record-layer pass (2026-11-02): a pointer-slot bitmap inside each record
// views' pointer set; a record state's precomputed kinds, length and
// pointer-read bound; XMemory field access through the allocation's span;
// heap diagnostics kept as running totals. Each seeded case runs the same
// operations against the former modules (*-record-reference.js) and the
// current ones and requires identical results (pointer tokens included),
// failures, object identities, property shapes, diagnostics and bytes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as NEW_MEMORY from '../../web/shared/native-runtime-memory.js';
import * as NEW_STORAGE from '../../web/petz/native-actor-storage.js';
import * as NEW_XMEMORY from '../../web/petz/native-memory-storage.js';
import * as NEW_STACK from '../../web/petz/native-stack-storage.js';
import * as OLD_MEMORY from './native-runtime-memory-record-reference.js';
import * as OLD_STORAGE from './native-actor-storage-record-reference.js';
import * as OLD_XMEMORY from './native-memory-storage-record-reference.js';
import * as OLD_STACK from './native-stack-storage-record-reference.js';

const NEW = { M: NEW_MEMORY, S: NEW_STORAGE, X: NEW_XMEMORY, K: NEW_STACK }, OLD = { M: OLD_MEMORY, S: OLD_STORAGE, X: OLD_XMEMORY, K: OLD_STACK };
function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function recorder() {
  const ids = new Map(), out = [];
  const id = v => (v !== null && (typeof v === 'object' || typeof v === 'function')) ? (ids.has(v) ? ids.get(v) : (ids.set(v, ids.size), ids.size - 1)) : v;
  const run = (label, work) => { try { out.push([label, id(work())]); } catch (error) { out.push([label, `ERR:${error?.constructor?.name}:${error?.message}`]); } };
  return { id, run, out };
}
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
// Own property names in order with their attributes and accessor presence
// (accessor function identities differ by design).
// A record's own pointer-slot set, through its state symbol (former and current storage alike).
const slotsOf = record => record[Object.getOwnPropertySymbols(record).find(k => String(k) === 'Symbol(native heap record state)')].pointers;
const shape = value => JSON.stringify(Reflect.ownKeys(value).filter(k => typeof k === 'string').map(k => { const d = Object.getOwnPropertyDescriptor(value, k); return [k, d.enumerable, d.configurable, 'value' in d ? 'v' : `${d.get ? 'g' : ''}${d.set ? 's' : ''}`]; }));

// Heap operations, including GlobalLock/Unlock/Free with locks held, growable
// stack frames and diagnostics after every step that can change them.
function memoryCase({ M }, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { id, run, out } = recorder();
  const shared = new ArrayBuffer(4096); let sharedAt = 0;
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => { const b = random() < 0.5 ? new Uint8Array(n) : new Uint8Array(new ArrayBuffer(n + 8), 4 * int(2), n); for (let i = 0; i < n; i++) b[i] = int(256); return b; } });
  const host = memory.hostServices, allocations = [], views = [], handles = [], growable = [], tokens = [];
  const targets = [{ field4: 1, field8: null, fieldc: null }, { plain: 1 }, Object.freeze({ address: 0x401000 }), { address: 0x80000002 }];
  const allocate = () => {
    const kind = random();
    if (kind < 0.35) { const raw = host.allocateNativePetConstruction(4 * (1 + int(10))); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.55) { const handle = host.globalAlloc(random() < 0.6 ? 2 : 0x42, 4 * (1 + int(8))); handles.push(handle); return handle; }
    if (kind < 0.7) { const n = 4 * (2 + int(6)), at = (sharedAt = (sharedAt + 64) % 3968); const raw = memory.registerStackStorage(new Uint8Array(shared, at, n)); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.8) { const buffer = new ArrayBuffer(16, { maxByteLength: 64 }); growable.push(buffer); const raw = memory.registerStackStorage(random() < 0.5 ? new Uint8Array(buffer) : new Uint8Array(buffer, 0, 8)); allocations.push(raw); views.push(raw); return raw; }
    if (kind < 0.88) { const buffer = new ArrayBuffer(16, { maxByteLength: 64 }); growable.push(buffer); const raw = memory.registerStaticStorage(new Uint8Array(buffer)); views.push(raw); return raw; }
    const raw = memory.registerStackStorage(new Uint8Array(4 * (2 + int(6)))); allocations.push(raw); views.push(raw); return raw;
  };
  const diagnostics = () => JSON.stringify([memory.diagnostics(), memory.stackDiagnostics()]);
  for (let i = 0; i < 5; i++) run('alloc', allocate);
  for (let step = 0; step < 120; step++) {
    const r = random();
    if (r < 0.12) run('alloc', allocate);
    else if (r < 0.2 && handles.length) { const h = pick(handles); run('lock', () => { const raw = host.globalLock(h); if (raw) { allocations.push(raw); views.push(raw); } return [raw, host.getLastError()]; }); }
    else if (r < 0.26 && handles.length) { const h = pick(handles); run('unlock', () => [host.globalUnlock(h), host.getLastError()]); }
    else if (r < 0.3 && handles.length) { const h = pick(handles); run('realloc', () => [host.globalReAlloc(h, 4 * int(6), random() < 0.5 ? 2 : 0x42), host.getLastError(), host.globalSize(h)]); }
    else if (r < 0.36 && handles.length) { const h = pick(handles); run('globalFree', () => [host.globalFree(h), host.getLastError()]); }
    else if (r < 0.42 && growable.length) { const b = pick(growable); run('resize', () => { b.resize(4 * int(16)); return b.byteLength; }); }
    else if (r < 0.52 && allocations.length) { const raw = pick(allocations); run('free', () => { const handle = host.globalHandle(raw); if (handle) return host.globalFree(handle); try { return host.freeNativePetConstruction(raw); } catch { return memory.releaseStackStorage(raw); } }); }
    else if (r < 0.62 && views.length) { const v = pick(views), p = random() < 0.5 ? pick(views) : pick(targets); run('write', () => { memory.writePointer(v, 4 * int(2), p); return memory.readPointer(v, 0); }); }
    else if (r < 0.7 && views.length) { const v = random() < 0.7 ? pick(views) : pick(targets); run('token', () => { const t = memory.token(v); tokens.push(t); return t; }); }
    else if (r < 0.76) { const value = tokens.length && random() < 0.6 ? pick(tokens) : 0x80000000 + int(40); run('resolve', () => memory.resolvePointer(value)); }
    else if (r < 0.84 && views.length) { const v = pick(views); run('span', () => { const s = M.nativeRuntimeSpan(v); return s && JSON.stringify([s.offset, s.length, s.backed, s.life.freed]); }); }
    else if (r < 0.9 && views.length) { const v = pick(views); run('slots', () => { const s = M.nativeRuntimePointerSlots(v); return s && s.count; }); }
    else if (views.length) { const v = pick(views); run('bytes', () => hash(memory.bytes(v))); }
    run('diagnostics', diagnostics);
  }
  return out;
}
test('heap diagnostics, global locks and growable frames match the former heap over seeded cases', () => {
  let locks = 0, resized = 0;
  for (let seed = 1; seed <= 800; seed++) {
    const before = memoryCase(OLD, seed), after = memoryCase(NEW, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    for (const [label, value] of before) { if (label === 'lock' && !String(value).startsWith('ERR')) locks++; if (label === 'resize') resized++; }
  }
  assert.ok(locks > 1000 && resized > 1000, JSON.stringify({ locks, resized }));
});

// Actor storages of every kind: fields, aliases (execution stack-reset and
// stack-slot names, the update members, actor.field130), stack-reset
// pointers, Fudger alias names, pointer-set changes (add, delete, clear and a
// custom has), receivers inheriting from a record, replaced heap methods and
// DataView reads, frees, and every object's property shape.
const ACTOR_NAMES = ['field0', 'field4', 'field20', 'field30', 'field130', 'field1c8', 'flag1c8', 'field3694', 'field3692', 'field33a0', 'field33ac', 'field3418', 'field33f4',
  'field3400', 'field3414', 'field341c', 'field342c', 'field3439', 'field354c', 'field3074', 'field3080', 'field1e4', 'flag1e4', 'field2c48', 'field3c60', 'field3d38', 'field3d3c', 'field3b64', 'field49ac'];
const RESET_NAMES = ['normalActions', 'specialActions', 'baseActions', 'transitions', 'downloadActionIndices', 'downloadOffsets', 'activeStack', 'selectorValues'];
function actorCase({ M, S }, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { id, run, out } = recorder();
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 16) b[i] = int(256); return b; } }), host = memory.hostServices;
  const SIZES = { sprite: 0x1d8, script: 0x343c, alpo: 0x3c6c, utility: 0x3c6c, door: 0x3ca4, pet: 0x4be4 };
  const actors = [], raws = [], others = [];
  const make = () => { const kind = pick(Object.keys(SIZES)), raw = host.allocateNativePetConstruction(SIZES[kind] + 4 * int(3)), actor = S.createNativeActorStorage(memory, raw, kind); actors.push(actor); raws.push(raw); return [kind, shape(actor), shape(actor.execution), shape(actor.stackReset)]; };
  const scalar = () => (random() * 0x100000000) | 0;
  const value = () => { const r = random(); return r < 0.15 ? null : r < 0.45 ? pick(raws) : r < 0.6 ? pick(actors).execution : r < 0.7 ? Object.freeze({ address: 0x5a0000 + 4 * int(8) }) : scalar(); };
  run('make', make); run('make', make);
  const originalRead = memory.readPointer, originalInt32 = DataView.prototype.getInt32;
  try {
    for (let step = 0; step < 90; step++) {
      const r = random(), actor = pick(actors), e = actor.execution;
      if (r < 0.06) run('make', make);
      else if (r < 0.32) { const name = pick(ACTOR_NAMES); run(`get ${name}`, () => e[name]); }
      else if (r < 0.48) { const name = pick(ACTOR_NAMES), v = value(); run(`set ${name}`, () => { e[name] = v; return e[name]; }); }
      else if (r < 0.54) { const name = pick(RESET_NAMES), v = random() < 0.5 ? value() : null; run(`reset ${name}`, () => { if (random() < 0.5) actor.stackReset[name] = v; return actor.stackReset[name]; }); }
      else if (r < 0.58) { const v = random() < 0.5 ? scalar() : value(); run('field130', () => { actor.field130 = v; return [actor.field130, e.field130]; }); }
      else if (r < 0.62) { const i = int(6); run('stackSlots', () => { actor.stackReset.stackSlots[i] = value(); return [e[`field${(0x3400 + 4 * i).toString(16)}`], actor.stackReset.stackSlots[i]]; }); }
      else if (r < 0.66) { const at = pick([0x30, 0x34, 0x1c8, 0x3694, 0x33a0, 0x3400]), op = int(3); run('pointers', () => { const pointers = slotsOf(e); if (op === 0) pointers.add(at); else if (op === 1) pointers.delete(at); else if (random() < 0.2) pointers.clear(); return [pointers.size, e[`field${at.toString(16)}`]]; }); }
      else if (r < 0.69) { const seen = []; run('customHas', () => { const pointers = slotsOf(e), original = Set.prototype.has; Object.defineProperty(pointers, 'has', { configurable: true, get() { seen.push('get'); return offset => { seen.push(offset); return random() < 0.5 && original.call(pointers, offset); }; } }); try { const read = [e.field0, e.field30, e.field4]; return JSON.stringify([read.map(id), seen]); } finally { delete pointers.has; } }); }
      else if (r < 0.73) { const name = pick(ACTOR_NAMES); run(`inherit ${name}`, () => { const child = Object.create(e); return random() < 0.5 ? child[name] : (child[name] = scalar(), e[name]); }); }
      else if (r < 0.76) { const name = pick(ACTOR_NAMES); run(`own ${name}`, () => { Object.defineProperty(e, name, { configurable: true, enumerable: true, writable: true, value: 9 }); return shape(e); }); }
      else if (r < 0.79) { run('replaceRead', () => { memory.readPointer = random() < 0.5 ? originalRead : (v, o) => { out.push(['readPointer', o]); return originalRead(v, o); }; return null; }); }
      else if (r < 0.81) { run('replaceInt32', () => { DataView.prototype.getInt32 = random() < 0.5 ? originalInt32 : function (o, l) { out.push(['getInt32', o]); return originalInt32.call(this, o, l); }; return null; }); }
      else if (r < 0.84) { const fudger = actor.fudgers?.['0x1e0']; run('fudger', () => fudger && [fudger.field8, fudger.flag4, e.field1e8, e.flag1e4]); }
      else if (r < 0.87) { const raw = pick(raws); run('raw', () => { const b = memory.bytes(raw); b.copyWithin(0x30, 0, 0x10); return hash(b); }); }
      else if (r < 0.9) { run('copy', () => S.tryCopyNativeHeapRecordDwords(pick(actors).execution, 0x40, e, 0x80, 1 + int(20))); }
      else if (r < 0.93) { run('equal', () => S.tryEqualNativeHeapRecordDwords(pick(actors).execution, 0x40, e, 0x80, 1 + int(20))); }
      else if (r < 0.96) { const raw = pick(raws); run('free', () => host.freeNativePetConstruction(raw)); }
      else { run('shapes', () => [shape(actor), shape(e), shape(actor.stackReset), Object.keys(actor.fudgers ?? {}).length]); }
    }
  } finally { memory.readPointer = originalRead; DataView.prototype.getInt32 = originalInt32; }
  for (const raw of raws) run('final', () => hash(raw));
  others.length = 0;
  run('diagnostics', () => JSON.stringify(memory.diagnostics()));
  return out;
}
test('actor storage fields, aliases, pointer slots and shapes match the former storage over seeded cases', () => {
  let failures = 0, reads = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const before = actorCase(OLD, seed), after = actorCase(NEW, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    for (const [label, value] of before) { if (typeof value === 'string' && value.startsWith('ERR')) failures++; else if (label.startsWith('get')) reads++; }
  }
  assert.ok(failures > 500 && reads > 3000, JSON.stringify({ failures, reads }));
});

// XMemory and stack storage fields over heap allocations: reads and writes
// of every field, frees, replaced heap byte and pointer methods, and shapes.
const XMEMORY_NAMES = ['field0', 'field4', 'field8', 'fieldc', 'field10', 'field14', 'field18', 'field1c', 'pointerToken'];
const STACK_NAMES = ['field0', 'field4', 'field58', 'field84', 'field94', 'fielda0', 'words'];
function storageCase({ M, X, K }, seed) {
  const random = rng(seed), pick = a => a[Math.floor(random() * a.length)], int = n => Math.floor(random() * n), { id, run, out } = recorder();
  const memory = M.createNativeRuntimeMemory({ allocateBytes: n => random() < 0.8 ? new Uint8Array(n) : new Uint8Array(new ArrayBuffer(n + 4), 2, n) }), host = memory.hostServices;
  const xs = [], stacks = [], raws = [], originals = { bytes: memory.bytes, readPointer: memory.readPointer };
  const add = () => { if (random() < 0.5) { const raw = host.allocateNativePetConstruction(32 + 4 * int(3)); raws.push(raw); xs.push(X.nativeMemoryStorage(raw)); return shape(raw); } const raw = host.allocateNativePetConstruction(0xa4 + 4 * int(2)); raws.push(raw); stacks.push(K.nativeStackStorage(raw)); return shape(raw); };
  const value = () => random() < 0.3 ? null : random() < 0.6 ? pick(raws) : (random() * 0x100000000) | 0;
  run('add', add); run('add', add);
  try {
    for (let step = 0; step < 60; step++) {
      const r = random();
      if (r < 0.1) run('add', add);
      else if (r < 0.35 && xs.length) { const x = pick(xs), name = pick(XMEMORY_NAMES); run(`xget ${name}`, () => x[name]); }
      else if (r < 0.55 && xs.length) { const x = pick(xs), name = pick(XMEMORY_NAMES.slice(0, 8)), v = value(); run(`xset ${name}`, () => { x[name] = v; return x[name]; }); }
      else if (r < 0.65 && stacks.length) { const s = pick(stacks), name = pick(STACK_NAMES); run(`sget ${name}`, () => { const v = s[name]; return Array.isArray(v) ? v.length : v; }); }
      else if (r < 0.72 && stacks.length) { const s = pick(stacks), name = pick(STACK_NAMES.slice(0, 6)), v = random() < 0.5 ? value() : int(99); run(`sset ${name}`, () => { s[name] = v; return s[name]; }); }
      else if (r < 0.78) { const which = pick(['bytes', 'readPointer']); run(`replace ${which}`, () => { memory[which] = random() < 0.5 ? originals[which] : function (...a) { out.push([which, a.length]); return originals[which].apply(this, a); }; return null; }); }
      else if (r < 0.84 && xs.length) { const x = pick(xs); run('inherit', () => Object.create(x)[pick(XMEMORY_NAMES)]); }
      else if (r < 0.9 && raws.length) { const raw = pick(raws); run('free', () => host.freeNativePetConstruction(raw)); }
      else if (raws.length) { const raw = pick(raws); run('bytes', () => hash(raw)); }
    }
  } finally { memory.bytes = originals.bytes; memory.readPointer = originals.readPointer; }
  run('shapes', () => raws.map(shape).join('|'));
  return out;
}
test('XMemory and stack storage fields match the former storage over seeded cases', () => {
  let reads = 0;
  for (let seed = 1; seed <= 1200; seed++) {
    const before = storageCase(OLD, seed), after = storageCase(NEW, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    for (const [label, value] of before) if ((label.startsWith('xget') || label.startsWith('sget')) && !String(value).startsWith('ERR')) reads++;
  }
  assert.ok(reads > 5000, String(reads));
});
