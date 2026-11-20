// Footstep pass: GetUniqueID (4ac930) reads registry and snapshot slots
// through nativeRuntimePointerSlots when they are a live base allocation or
// the heap's own pointerWords array over one. Each seeded case runs the former
// module (*-footstep-reference.js) and the current one on identical fresh
// heaps and requires the same result or failure, the same callbacks, the same
// bytes in every snapshot allocation when it is freed and the same heap
// diagnostics. Registries cover base allocations, pointerWords arrays, plain
// arrays, arrays that only look like pointer arrays, odd-length storage,
// storage freed or replaced by callbacks, and replaced heap methods.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import * as NEW_IDS from '../../web/petz/native-alpo-id-allocation.js';
import * as OLD_IDS from './native-alpo-id-allocation-footstep-reference.js';
import { NATIVE_FOOTPRINT_TABLES } from '../../web/petz/native-footprint.js';
import { NATIVE_WEATHER_PARTICLE_TABLES } from '../../web/petz/native-weather-particles.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TABLES = [NATIVE_WEATHER_PARTICLE_TABLES.rain.root, NATIVE_WEATHER_PARTICLE_TABLES.rain.root, NATIVE_FOOTPRINT_TABLES.root, { address: 0x5b7e28 }, { address: 0x123456 }];

function idsRun(IDS, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const log = [], heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) });
  // Heap actors: execution is a record over the actor's allocation (field0
  // pointer, field3694 WORD, flag1c8 byte), the actor a view bound to it.
  const heapActor = () => {
    const raw = heap.hostServices.allocateNativePetConstruction(0x3698), views = createNativeHeapRecordViews(heap, raw);
    views.pointers.add(0);
    const execution = views.record(0, 0x3698, { words: [0x3694] });
    execution.field0 = pick(TABLES); execution.field3694 = int(4000, 4012); execution.flag1c8 = random() < 0.25 ? int(1, 255) : 0;
    return heap.bindView({ execution }, raw);
  };
  const plainActor = () => ({ execution: { field0: pick(TABLES), field3694: int(4000, 4012), flag1c8: random() < 0.25 ? int(1, 255) : 0 } });
  const actors = Array.from({ length: int(0, 14) }, () => random() < 0.5 ? heapActor() : plainActor());
  const mode = pick(['raw', 'words', 'words', 'array', 'odd', 'pushed', 'foreign']);
  const build = list => {
    if (mode === 'array') return [...list];
    const size = Math.max(4, list.length * 4) + (mode === 'odd' ? 2 : 0), raw = heap.hostServices.allocateNativePetConstruction(size);
    list.forEach((a, i) => heap.writePointer(raw, i * 4, random() < 0.1 ? null : a));
    if (mode === 'raw' || mode === 'odd') return mode === 'odd' && random() < 0.5 ? heap.pointerWords(raw) : raw;
    if (mode === 'foreign') return Object.defineProperty(list.map(a => a), 'backing', { value: raw });
    const words = heap.pointerWords(raw);
    if (mode === 'pushed') words.push(list[0] ?? null);
    return words;
  };
  const state = { actors: build(actors), count: actors.length };
  const extra = build([...actors, plainActor(), heapActor()]);
  const mutateAt = random() < 0.6 ? int(1, 10) : -1;
  let calls = 0;
  const mutate = () => {
    if (++calls !== mutateAt) return;
    log.push('mutate');
    const r = random();
    if (r < 0.3) { state.actors = extra; state.count = int(0, actors.length + 2); }
    else if (r < 0.45) state.count = int(0, actors.length);
    else if (r < 0.6) { const storage = state.actors.backing ?? state.actors; if (storage instanceof Uint8Array) { log.push('free registry'); heap.hostServices.freeNativePetConstruction(storage); } }
    else if (r < 0.7) { log.push('replace readPointer'); const original = heap.readPointer; heap.readPointer = (...args) => { log.push('readPointer'); return original(...args); }; }
    else if (r < 0.8) { log.push('replace writePointer'); const original = heap.writePointer; heap.writePointer = (...args) => { log.push('writePointer'); return original(...args); }; }
    else state.count = actors.length + 2;
  };
  const registry = { get actors() { return state.actors; }, get count() { return state.count; }, minimumId: 100 };
  const growAt = random() < 0.5 ? 2 : -1, hookAt = random() < 0.3 ? int(2, 4) : -1;
  let allocations = 0;
  const hook = (_owner, target) => {
    log.push(['unavailable', actors.indexOf(target)]); mutate();
    return random() < 0.3 ? 1 : 0;
  };
  const world = {
    allocateNativePetConstruction(n) {
      log.push(['allocate', n]); mutate(); allocations++;
      if (allocations === growAt) { log.push('grow'); state.actors = extra; state.count = actors.length + 2; }
      // The reserve inside the scan may free the source it then loads from.
      if (allocations === growAt + 1 && random() < 0.4) { const storage = state.actors.backing ?? state.actors; if (storage instanceof Uint8Array) { log.push('free grown'); heap.hostServices.freeNativePetConstruction(storage); } }
      if (allocations === hookAt) { log.push('hook'); world.isAlpoRegistryActorUnavailable = hook; }
      return random() < 0.1 ? new Array(n >>> 2).fill(0) : heap.hostServices.allocateNativePetConstruction(n);
    },
    freeNativePetConstruction(p) {
      if (Array.isArray(p)) { log.push(['free array', p.map(a => actors.indexOf(a))]); return; }
      log.push(['free', [...heap.bytes(p)].join(',')]); heap.hostServices.freeNativePetConstruction(p);
    },
    getAlpoInitializationRegistry() { log.push('registry'); return registry; },
  };
  const reserved = Array.from({ length: int(0, 3) }, () => ({ field0: int(4000, 4014) }));
  world.getReservedAlpoInitializationIds = () => ({ entries: reserved, count: reserved.length });
  if (random() < 0.3) world.isAlpoRegistryActorUnavailable = hook;
  let result;
  try { result = IDS.createNativeAlpoIdAllocation({ execution: {} }, world).getUniqueId(int(3998, 4006)); } catch (error) { result = 'error ' + error.message; }
  return [result, JSON.stringify(log), JSON.stringify(heap.diagnostics())];
}

test('GetUniqueID fast pointer slots match the former slot reads and writes', () => {
  let fast = 0, mutated = 0, failed = 0, grown = 0;
  for (let seed = 1; seed <= 2000; seed++) {
    const before = idsRun(OLD_IDS, seed), after = idsRun(NEW_IDS, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (before[1].includes('"free",')) fast++;
    if (before[1].includes('mutate')) mutated++;
    if (String(before[0]).startsWith('error')) failed++;
    if (before[1].includes('free grown')) grown++;
  }
  assert.ok(fast > 800 && mutated > 400 && failed > 100 && grown > 20, `coverage fast ${fast}, mutated ${mutated}, failed ${failed}, grown ${grown}`);
});
