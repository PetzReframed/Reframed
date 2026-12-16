// Footprint pass (2026-11-03): GetUniqueID (4ac930) keeps the unavailable
// callback lookup, the registry's and the snapshot's pointer slots while no
// callback, allocation or registry getter has run, and Alpo destruction's unregister (4a6bf0's
// registry removal) and the event snapshot of 4cefd0 read base-allocation
// pointer slots through nativeRuntimePointerSlots instead of building
// pointerWords arrays. Seeded cases run the former module
// (*-w3-reference.js) and the current one on identical fresh heaps and
// require the same result or failure, the same callbacks, the same registry
// bytes and count, the same next pointer token and the same heap diagnostics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeOberonStorage } from '../../web/petz/native-oberon-construction.js';
import * as NEW_DESTRUCTION from '../../web/petz/native-alpo-destruction.js';
import * as OLD_DESTRUCTION from './native-alpo-destruction-w3-reference.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import * as NEW_IDS from '../../web/petz/native-alpo-id-allocation.js';
import * as OLD_IDS from './native-alpo-id-allocation-w3-reference.js';
import { NATIVE_FOOTPRINT_TABLES } from '../../web/petz/native-footprint.js';
import { NATIVE_WEATHER_PARTICLE_TABLES } from '../../web/petz/native-weather-particles.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const outcome = run => { try { return { value: run() }; } catch (error) { return { error: `${error.constructor.name}: ${error.message}` }; } };

function unregisterRun(D, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), log = [];
  const world = { ...heap.hostServices };
  // The actor is a view bound to its allocation; the raw allocation itself is
  // the same native pointer, an unbound object and a second heap's actor are not.
  const actorRaw = world.allocateNativePetConstruction(0x40), actor = heap.bindView({ execution: { field3b64: null } }, actorRaw);
  const otherRaw = world.allocateNativePetConstruction(0x40), other = heap.bindView({ execution: {} }, otherRaw);
  const foreignHeap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), foreign = foreignHeap.bindView({}, foreignHeap.hostServices.allocateNativePetConstruction(8));
  const values = [actor, actor, actorRaw, other, otherRaw, null, { plain: 1 }, foreign];
  const count = int(0, 9), list = Array.from({ length: count }, () => pick(values));
  const mode = pick(['raw', 'raw', 'words', 'odd', 'array', 'freed', 'replaced']);
  let storage = null;
  if (mode === 'array') storage = [...list];
  else {
    const size = Math.max(4, count * 4) + (mode === 'odd' ? 2 : 0), raw = world.allocateNativePetConstruction(size);
    list.forEach((value, i) => { if (value !== foreign) heap.writePointer(raw, i * 4, value); });
    storage = mode === 'words' ? heap.pointerWords(raw) : raw;
    if (mode === 'freed') world.freeNativePetConstruction(raw);
    if (mode === 'replaced') { const original = heap.readPointer; heap.readPointer = (...args) => { log.push('readPointer'); return original(...args); }; }
  }
  const field50 = int(0, count + 2);
  let manager;
  if (random() < 0.5 && storage instanceof Uint8Array && mode !== 'freed') {
    manager = createNativeOberonStorage(heap, world.allocateNativePetConstruction(0x64));
    manager.field4c = storage; manager.field50 = field50;
  } else manager = { field4c: storage, field50 };
  world.global66a810 = manager;
  const result = outcome(() => D.createNativeAlpoDestruction(world).unregister(actor) === actor);
  const bytes = storage instanceof Uint8Array && mode !== 'freed' ? [...heap.bytes(storage)] : Array.isArray(storage) ? storage.map(v => values.indexOf(v)) : null;
  return JSON.stringify({ result, log, field50: outcome(() => manager.field50), bytes, next: heap.token({}), diagnostics: heap.diagnostics() });
}

test('unregister reads registry slots as the former pointerWords path', () => {
  for (let seed = 1; seed <= 3000; seed++) assert.equal(unregisterRun(NEW_DESTRUCTION, seed), unregisterRun(OLD_DESTRUCTION, seed), `seed ${seed}`);
});

function notifyRun(D, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xa5) }), log = [];
  const world = { ...heap.hostServices };
  const actors = Array.from({ length: int(0, 12) }, (_, i) => ({ id: i, execution: { field0: { address: pick([0x5b7e28, 123, 456]) }, flag1c8: random() < 0.2 ? 1 : 0 } }));
  const mode = pick(['raw', 'array', 'replaced']);
  const build = list => {
    if (mode === 'array') return [...list];
    const raw = world.allocateNativePetConstruction(Math.max(4, list.length * 4));
    list.forEach((value, i) => heap.writePointer(raw, i * 4, value));
    return raw;
  };
  world.global66a85c = build(actors); world.global66a860 = actors.length;
  if (mode === 'replaced') { const original = heap.readPointer; heap.readPointer = (...args) => { log.push('readPointer'); return original(...args); }; }
  const mutateAt = random() < 0.5 ? int(1, 8) : -1;
  let calls = 0;
  world.invokeNativeSceneCandidateActorVirtual = (actor, table, slot) => { log.push(['candidate', actor.id, slot]); return slot === 0x68 ? 0 : (random() < 0.7 ? 1 : 0); };
  world.invokeNativeAlpoDestructionVirtual = (actor, table, slot, ...args) => {
    log.push(['event', actor.id, slot, ...args.map(a => a?.id ?? a)]);
    if (++calls === mutateAt) { const next = actors.slice(int(0, actors.length)); world.global66a85c = build(next); world.global66a860 = next.length; log.push('mutate'); }
  };
  const allocate = world.allocateNativePetConstruction, free = world.freeNativePetConstruction;
  world.allocateNativePetConstruction = n => { log.push(['allocate', n]); return allocate(n); };
  world.freeNativePetConstruction = p => { log.push(['free', heap.bytes(p).length]); return free(p); };
  const [first, second, excluded] = [pick(actors) ?? null, pick(actors) ?? null, pick(actors) ?? null];
  const result = outcome(() => D.createNativeAlpoDestruction(world).notify(pick([11, 2, 7]), first, second, excluded));
  return JSON.stringify({ result, log, next: heap.token({}), diagnostics: heap.diagnostics() });
}

test('notification rereads the actor table, source slot and registry between callbacks', () => {
  function run(D) {
    const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
    const actor = address => ({ execution: { field0: { address } } });
    const initial = actor(1), mouse = actor(2), pet = actor(3), weather = actor(4);
    const log = [];
    const world = {
      ...heap.hostServices, global66a85c: [weather, initial], global66a860: 2,
      nativeWeatherDormancy: { particle: child => child === weather, unavailableByte() { log.push('weather'); return 0; } },
      invokeNativeSceneCandidateActorVirtual(child, table, slot) {
        log.push([table.address, slot]);
        if (child === initial && slot === 0x68) child.execution.field0 = { address: 5 };
        if (child === initial && slot === 0x1c) world.global66a85c = [weather, mouse];
        return slot === 0x68 ? 0 : 1;
      },
      invokeNativeAlpoDestructionVirtual(child, table, slot) {
        log.push([table.address, slot]);
        if (child === mouse) { world.global66a85c = [pet]; world.global66a860 = 1; }
      },
    };
    D.createNativeAlpoDestruction(world).notify(11, initial, null, null);
    assert.equal(heap.diagnostics().allocatedBytes, 0);
    return log;
  }
  const expected = ['weather', [1, 0x68], [5, 0x1c], [2, 0x460], [3, 0x68], [3, 0x10], [3, 0x790]];
  assert.deepEqual(run(OLD_DESTRUCTION), expected);
  assert.deepEqual(run(NEW_DESTRUCTION), expected);
});

test('event notification reads its snapshot slots as the former pointerWords path', () => {
  for (let seed = 1; seed <= 1500; seed++) assert.equal(notifyRun(NEW_DESTRUCTION, seed), notifyRun(OLD_DESTRUCTION, seed), `seed ${seed}`);
});

const TABLES = [NATIVE_WEATHER_PARTICLE_TABLES.rain.root, NATIVE_WEATHER_PARTICLE_TABLES.rain.root, NATIVE_FOOTPRINT_TABLES.root, { address: 0x5b7e28 }, { address: 0x123456 }];

// The seeded GetUniqueID case of native-footstep-fast.test.mjs.
function idsRun(IDS, seed, twice = false) {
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
  // A second call on the same allocation after the callback appears.
  if (twice) {
    const ids = IDS.createNativeAlpoIdAllocation({ execution: {} }, world);
    try { result += ' ' + ids.getUniqueId(4000); world.isAlpoRegistryActorUnavailable = hook; result += ' ' + ids.getUniqueId(4000); } catch (error) { result += ' error ' + error.message; }
  }
  return [result, JSON.stringify(log), JSON.stringify(heap.diagnostics())];
}

test('GetUniqueID kept slots and callback lookup match the former reads and writes', () => {
  let fast = 0, mutated = 0, failed = 0, grown = 0, hooked = 0;
  for (let seed = 1; seed <= 4000; seed++) {
    const before = idsRun(OLD_IDS, seed, seed % 3 === 0), after = idsRun(NEW_IDS, seed, seed % 3 === 0);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (before[1].includes('"free",')) fast++;
    if (before[1].includes('mutate')) mutated++;
    if (String(before[0]).startsWith('error')) failed++;
    if (before[1].includes('free grown')) grown++;
    if (before[1].includes('"hook"')) hooked++;
  }
  assert.ok(fast > 1600 && mutated > 800 && failed > 200 && grown > 40 && hooked > 100, `coverage fast ${fast}, mutated ${mutated}, failed ${failed}, grown ${grown}, hooked ${hooked}`);
});
