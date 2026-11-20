// Fifteenth speed pass: willingness scalars and adjective predicate vectors
// read through nativeRuntimeByteDataView (one DataView per allocation or
// registered view) instead of a new DataView per read. Each seeded case runs
// against the former modules (*-fifteenth-reference.js) and the current ones
// on identical heaps and requires identical results, failures, callback logs
// and bytes. Callbacks replace or free storage and change counts mid-loop;
// some cases replace the heap's bytes() with a logging wrapper, and some
// storage is a record projection or an unaligned view.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { nativeGenomeValues } from '../../web/petz/native-genome-startup.js';
import * as NEW_WILLING from '../../web/petz/native-personality-willingness.js';
import * as OLD_WILLING from './native-personality-willingness-fifteenth-reference.js';
import * as NEW_ADJECTIVE from '../../web/petz/native-adjective-predicate.js';
import * as OLD_ADJECTIVE from './native-adjective-predicate-fifteenth-reference.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };
const failure = error => `error ${error?.constructor?.name} ${error?.message}`;

// Allocations may start at an unaligned offset of their buffer. A heap whose bytes() may be replaced by a logging wrapper that, at one
// call, frees an allocation.
function heapFor(random, int, log, arrays, unaligned = false) {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => { const pad = random() < 0.2 ? (unaligned ? 2 : 4) : 0, b = new Uint8Array(new ArrayBuffer(n + pad + 4), pad, n).fill(int(0, 255)); arrays.push(b); return b; } });
  const wrapped = random() < 0.25, freeAt = wrapped && random() < 0.3 ? int(1, 80) : -1, victims = [];
  if (wrapped) {
    const bytes = heap.bytes; let calls = 0;
    heap.bytes = function (...args) { calls++; log.push(['bytes', args.length]); if (calls === freeAt && victims.length) { log.push('free in bytes'); try { heap.hostServices.freeNativePetConstruction(victims[0]); } catch (error) { log.push(failure(error)); } } return bytes.apply(this, args); };
  }
  return { heap, victims };
}

// Willingness compare (5323d0) over seeded attitude rows; the DataValue
// comparison callback may change the count, replace the rows or free them.
function compareRun(WILLING, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const log = [], arrays = [], { heap, victims } = heapFor(random, int, log, arrays), alloc = heap.hostServices.allocateNativePetConstruction;
  const attitudes = n => {
    const holder = random() < 0.3 ? createNativeHeapRecordViews(heap, alloc(32)).record(4, 16) : alloc(16), rows = alloc(Math.max(32, n * 32 - (random() < 0.08 ? 32 : 0)));
    heap.writePointer(holder, 4, rows); new DataView(heap.bytes(holder).buffer, heap.bytes(holder).byteOffset).setInt32(8, n, true);
    for (let i = 0; i < Math.floor(rows.length / 32); i++) { const r = nativeGenomeValues(rows, 32)[i]; r.field4 = random() < 0.3 ? -1 : int(0, 9); r.fieldc = pick([0, 100, 50, 7]); r.flag10 = pick([1, 2]); r.field14 = int(-3, 3); }
    return { holder, rows };
  };
  const n = int(0, 24), mine = attitudes(n), theirs = attitudes(random() < 0.9 ? n : int(0, 24)), spare = attitudes(int(0, 24));
  victims.push(random() < 0.5 ? mine.rows : theirs.rows);
  const mutateAt = random() < 0.4 ? int(1, 12) : -1; let calls = 0;
  const world = { compareNativePersonalityDataValue4be290(a, b) {
    log.push(['compare', a.field4, b.field4]);
    if (++calls === mutateAt) {
      const r = random();
      if (r < 0.3) { log.push('count'); new DataView(heap.bytes(mine.holder).buffer, heap.bytes(mine.holder).byteOffset).setInt32(8, int(0, 30), true); }
      else if (r < 0.6) { log.push('swap'); heap.writePointer(random() < 0.5 ? mine.holder : theirs.holder, 4, spare.rows); }
      else { log.push('free'); heap.hostServices.freeNativePetConstruction(random() < 0.5 ? mine.rows : theirs.rows); }
    }
    return random() < 0.03 ? pick([null, '7', 1.5]) : int(-10, 110);
  } };
  let result;
  try { result = WILLING.createNativePersonalityWillingness(world).compare(mine.holder, theirs.holder); } catch (error) { result = failure(error); }
  return [result, JSON.stringify(log), arrays.map(hash).join(',')];
}

// Willingness adjustment (5318a0): identity and category rows, read through
// scalars; uuidEqual may replace or free the identity rows.
function adjustRun(WILLING, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const log = [], arrays = [], { heap, victims } = heapFor(random, int, log, arrays), alloc = heap.hostServices.allocateNativePetConstruction;
  const view = raw => new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const target = createNativeActorStorage(heap, alloc(0x4be4), 'pet'); target.execution.field0 = { address: 0x5b7e28 };
  const guid = heap.bytes(target.execution).subarray(0x39b4, 0x39c4); for (let k = 0; k < 16; k++) guid[k] = random() < 0.98 ? 0 : 1;
  const count = int(0, 6), identities = () => {
    const rows = alloc(Math.max(36, count * 36 - (random() < 0.1 ? 36 : 0))), d = view(rows);
    for (let i = 0; i < count && i * 36 + 36 <= rows.length; i++) {
      const indices = alloc(8); new Int32Array(indices.buffer, indices.byteOffset & ~3, 2); view(indices).setInt32(0, int(0, 2), true); view(indices).setInt32(4, int(0, 2), true);
      heap.writePointer(rows, i * 36 + 4, indices); d.setInt32(i * 36 + 8, int(0, 2), true);
      for (let k = 16; k < 32; k++) rows[i * 36 + k] = random() < 0.98 ? 0 : 1; d.setUint16(i * 36 + 32, int(40, 43), true);
    }
    return rows;
  };
  const manager = alloc(56), rows = identities(), spare = identities(), categories = alloc(60), values = alloc(12), times = alloc(12), m = view(manager);
  heap.writePointer(manager, 12, rows); m.setInt32(16, count, true); heap.writePointer(manager, 24, categories); m.setInt32(28, int(0, 3), true); heap.writePointer(manager, 36, values); heap.writePointer(manager, 48, times);
  for (let i = 0; i < 3; i++) { const c = alloc(8); view(c).setInt32(0, int(0, 2), true); view(c).setInt32(4, int(0, 2), true); heap.writePointer(categories, i * 20 + 4, c); view(categories).setInt32(i * 20 + 8, int(0, 2), true); view(categories).setUint16(i * 20 + 16, int(1, 3), true); }
  for (let i = 0; i < 3; i++) { view(values).setInt32(i * 4, int(-50, 50), true); view(times).setInt32(i * 4, int(0, 99), true); }
  victims.push(random() < 0.5 ? values : categories);
  const mutateAt = random() < 0.4 ? int(1, 5) : -1; let calls = 0;
  const world = { global66acf8: null,
    getNativeGoalRegistry: () => ({ field4: 3, field0: [{ field28: 1 }, { field28: 2 }, { field28: 3 }] }),
    invokeNativeWillingnessTargetVirtual(t, table, slot) { log.push(['v', slot]); return slot === 0x26c ? pick([0, 1, 1]) : int(40, 43); },
    uuidEqual(a, b) { log.push(['uuid', hash(b)]); if (++calls === mutateAt) { if (random() < 0.5) { log.push('swap'); heap.writePointer(manager, 12, spare); } else { log.push('free'); heap.hostServices.freeNativePetConstruction(heap.readPointer(manager, 12)); } } return Number(a.every((v, i) => v === b[i])); },
  };
  const token = { field4: int(-1, 2), field14: random() < 0.1 ? null : target }, time = { field0: 0 };
  let result;
  try { result = WILLING.createNativePersonalityWillingness(world).adjustment(manager, token, time); } catch (error) { result = failure(error); }
  return [result, time.field0, JSON.stringify(log), arrays.map(hash).join(',')];
}

// Adjective predicate construction, appends that grow the three vectors,
// pointer appends, tests against an actor and destruction. Allocation
// callbacks may free a vector; adjective answers come from a callback.
function adjectiveRun(ADJECTIVE, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const log = [], arrays = [], { heap, victims } = heapFor(random, int, log, arrays, true), alloc = heap.hostServices.allocateNativePetConstruction;
  let allocations = 0; const freeAt = random() < 0.15 ? int(3, 12) : -1, live = [];
  const world = { ...heap.hostServices,
    allocateNativePetConstruction(n) { log.push(['alloc', n]); const p = alloc(n); live.push(p); if (++allocations === freeAt && live.length > 1) { log.push('free early'); heap.hostServices.freeNativePetConstruction(live[live.length - 2]); } return p; },
    freeNativePetConstruction(p) { log.push('free'); heap.hostServices.freeNativePetConstruction(p); },
    invokeNativeAdjectivePredicateActorVirtual(actor, table, slot, adjective) { log.push(['adjective', slot, adjective]); return slot === 0x68 ? pick([0, 0, 0, 1]) : int(-5, 40); },
    getRawMemoryErrorState: () => ({}), reportRawMemoryDiagnostic: () => log.push('diagnostic'),
  };
  const api = ADJECTIVE.createNativeAdjectivePredicate(world), out = [];
  const holder = alloc(0x40), actor = { execution: { field0: { address: 0x5b7e28 } } };
  const step = (label, work) => { try { out.push([label, work()]); } catch (error) { out.push([label, failure(error)]); } };
  let r = null;
  step('construct', () => { r = api.construct(random() < 0.2 ? createNativeHeapRecordViews(heap, holder).record(4, 0x34) : holder, int(0, 3)); return r.fieldc; });
  if (r) {
    if (random() < 0.3) victims.push(r.field10);
    for (let i = 0, n = int(0, 12); i < n; i++) {
      if (random() < 0.25) { const cells = [alloc(4), alloc(4), alloc(4)]; for (const c of cells) new DataView(c.buffer, c.byteOffset, 4).setInt32(0, int(-5, 40), true); if (random() < 0.1) heap.hostServices.freeNativePetConstruction(pick(cells)); step('appendPointers', () => { api.appendPointers(r, ...cells); return r.field14; }); }
      else step('append', () => { api.append(r, int(0, 40), random() < 0.05 ? int(6, 9) : int(0, 5), int(-5, 40)); return [r.field14, r.field20, r.field2c].join(); });
    }
    for (let i = 0; i < 3; i++) step('test', () => { const v = api.test(r, random() < 0.1 ? null : actor); return v === actor ? 'actor' : v; });
    step('destroy', () => { api.destroy(r); return 'destroyed'; });
  }
  return [JSON.stringify(out), JSON.stringify(log), arrays.map(hash).join(',')];
}

test('willingness compare and adjustment match the former scalar reads over seeded cases', () => {
  let compared = 0, mutated = 0, wrapped = 0, failed = 0, adjusted = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = compareRun(OLD_WILLING, seed), after = compareRun(NEW_WILLING, seed);
    assert.deepEqual(after, before, `compare seed ${seed}`);
    if (typeof before[0] === 'number' && before[0] !== 50) compared++;
    if (/count|swap|free/.test(before[1])) mutated++;
    if (before[1].includes('"bytes"')) wrapped++;
    if (String(before[0]).startsWith('error')) failed++;
    const b = adjustRun(OLD_WILLING, seed), a = adjustRun(NEW_WILLING, seed);
    assert.deepEqual(a, b, `adjust seed ${seed}`);
    if (typeof b[0] === 'number' && b[0] !== 0) adjusted++;
  }
  assert.ok(compared > 400 && mutated > 200 && wrapped > 200 && failed > 30 && adjusted > 30, `coverage compared ${compared}, mutated ${mutated}, wrapped ${wrapped}, failed ${failed}, adjusted ${adjusted}`);
});

test('adjective predicate vectors match the former DataView reads over seeded cases', () => {
  let grown = 0, tested = 0, failed = 0, wrapped = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = adjectiveRun(OLD_ADJECTIVE, seed), after = adjectiveRun(NEW_ADJECTIVE, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if ((before[1].match(/"alloc"/g) ?? []).length > 5) grown++;
    if (before[0].includes('"actor"')) tested++;
    if (before[0].includes('error')) failed++;
    if (before[1].includes('"bytes"')) wrapped++;
  }
  assert.ok(grown > 300 && tested > 200 && failed > 50 && wrapped > 200, `coverage grown ${grown}, tested ${tested}, failed ${failed}, wrapped ${wrapped}`);
});
