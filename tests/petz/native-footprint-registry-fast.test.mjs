// Footstep registry work (twelfth pass): GetUniqueID's snapshot re-reads the
// live registry count and array only after a callback or allocation, the
// unavailable predicates test toys and pets first, and the utility register
// scan reads base-allocation pointer slots directly. Seeded cases must give
// the same results, callbacks, heap contents and failures as the former code
// (*-twelfth-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import * as NEW_IDS from '../../web/petz/native-alpo-id-allocation.js';
import * as OLD_IDS from './native-alpo-id-allocation-twelfth-reference.js';
import * as NEW_SCENE from '../../web/petz/native-scene-membership.js';
import * as OLD_SCENE from './native-scene-membership-twelfth-reference.js';
import * as NEW_UTILITY from '../../web/petz/native-pet-utility-sprites.js';
import * as OLD_UTILITY from './native-pet-utility-sprites-twelfth-reference.js';
import { NATIVE_FOOTPRINT_TABLES } from '../../web/petz/native-footprint.js';
import { NATIVE_CASE_TABLES } from '../../web/petz/native-case-construction.js';
import { NATIVE_MOUSE_SPRITE_TABLES } from '../../web/petz/native-mouse-sprite-construction.js';
import { registerNativeExeFamilyRoomToy } from '../../web/petz/native-family-room-toy-construction.js';
import { registerNativeUtilitySpriteSubclass } from '../../web/petz/native-utility-sprite-tables.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const toy = { root: { address: 0x7b0001 }, host: { address: 0x7b0002 }, member: { address: 0x7b0003 } };
registerNativeExeFamilyRoomToy(toy, 'ball');
const utility = registerNativeUtilitySpriteSubclass({ address: 0x7b0031 });
const TABLES = [toy.root, toy.root, toy.root, utility, NATIVE_FOOTPRINT_TABLES.root, NATIVE_CASE_TABLES.root, NATIVE_MOUSE_SPRITE_TABLES.root,
  { address: 0x5b7e28 }, { address: 0x5bbe20 }, { address: 0x123456 }, { address: 0x654321 }];

function idsRun(IDS, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), log = [];
  const actor = () => ({ execution: { field0: pick(TABLES), field3694: int(4000, 4012), flag1c8: random() < 0.25 ? int(1, 255) : 0 } });
  const actors = Array.from({ length: int(0, 14) }, actor), mode = pick(['heap', 'words', 'array']);
  const build = list => {
    if (mode === 'array') return [...list];
    const raw = heap.hostServices.allocateNativePetConstruction(Math.max(4, list.length * 4)); list.forEach((a, i) => heap.writePointer(raw, i * 4, random() < 0.1 ? null : a));
    return mode === 'words' ? heap.pointerWords(raw) : raw;
  };
  const state = { actors: build(actors), count: actors.length };
  const extra = build([...actors, actor(), actor(), actor()]);
  const mutateAt = random() < 0.6 ? int(1, 10) : -1;
  let calls = 0;
  const mutate = () => {
    if (++calls !== mutateAt) return;
    log.push('mutate');
    const r = random();
    if (r < 0.4) { state.actors = extra; state.count = int(0, actors.length + 3); } else if (r < 0.65) state.count = int(0, actors.length); else if (r < 0.75) state.count = actors.length - 0.5; else state.count = actors.length + 3;
  };
  const registry = { get actors() { return state.actors; }, get count() { return state.count; }, minimumId: 100 };
  // Allocation callbacks too: the snapshot's first reserve may grow the
  // registry (so a later reserve runs inside the scan), that reserve may
  // shrink it, and either may install the predicate hook.
  const growAt = random() < 0.5 ? 2 : -1, hookAt = random() < 0.3 ? int(2, 4) : -1;
  let allocations = 0;
  const hook = (_owner, target) => {
    log.push(['unavailable', actors.indexOf(target)]); mutate();
    if (random() < 0.3) { log.push('resize'); state.count = int(0, actors.length + 3); }
    return random() < 0.3 ? 1 : 0;
  };
  const world = {
    allocateNativePetConstruction(n) {
      log.push(['allocate', n]); mutate(); allocations++;
      if (allocations === growAt) { log.push('grow'); state.actors = extra; state.count = actors.length + 3; }
      if (allocations === growAt + 1 && random() < 0.6) { log.push('shrink'); state.count = int(0, actors.length); }
      if (allocations === hookAt) { log.push('hook'); world.isAlpoRegistryActorUnavailable = hook; }
      return heap.hostServices.allocateNativePetConstruction(n);
    },
    freeNativePetConstruction(raw) { log.push(['free', raw.byteLength]); heap.hostServices.freeNativePetConstruction(raw); },
    getAlpoInitializationRegistry() { log.push('registry'); return registry; },
  };
  const reserved = Array.from({ length: int(0, 3) }, () => ({ field0: int(4000, 4014) }));
  world.getReservedAlpoInitializationIds = () => ({ entries: reserved, count: reserved.length });
  // Without the hook, known tables read flag1c8 and unknown ones fail.
  if (random() < 0.4) world.isAlpoRegistryActorUnavailable = hook;
  // Or the hook appears part way through the scan.
  else if (random() < 0.4) { const after = int(1, 8); let reads = 0; Object.defineProperty(world, 'isAlpoRegistryActorUnavailable', { configurable: true, get: () => ++reads > after ? hook : undefined, set(value) { Object.defineProperty(world, 'isAlpoRegistryActorUnavailable', { value, writable: true, configurable: true }); } }); }
  const api = IDS.createNativeAlpoIdAllocation({ execution: {} }, world);
  let result;
  try { result = api.getUniqueId(int(3998, 4006)); } catch (error) { result = 'error ' + error.message; }
  return [result, JSON.stringify(log), heap.diagnostics().heapAllocations];
}

test('GetUniqueID snapshots match the former live registry reads', () => {
  let mutated = 0, failed = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = idsRun(OLD_IDS, seed), after = idsRun(NEW_IDS, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (before[1].includes('mutate')) mutated++;
    if (String(before[0]).startsWith('error')) failed++;
  }
  assert.ok(mutated > 300 && failed > 20, `coverage mutated ${mutated}, failed ${failed}`);
});

test('scene and registry unavailable predicates match the former disjunctions', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const out = [[], []];
    for (const [k, SCENE] of [OLD_SCENE, NEW_SCENE].entries()) {
      const local = rng(seed), calls = out[k];
      const world = local() < 0.4 ? { isNativeSceneActorUnavailable(actor) { calls.push(['scene', actor.execution.field3694]); return actor.execution.field3694 & 1; } } : {};
      const scene = SCENE.createNativeSceneMembership(world);
      for (let i = 0; i < 8; i++) {
        const actor = { execution: { field0: TABLES[Math.floor(local() * TABLES.length)], flag1c8: Math.floor(local() * 3), field3694: Math.floor(local() * 100) } };
        try { calls.push(scene.isActorUnavailable(actor)); } catch (error) { calls.push('error ' + error.message); }
      }
    }
    assert.deepEqual(out[1], out[0], `seed ${seed}`);
  }
});

function utilityRun(UTILITY, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), log = [];
  const others = Array.from({ length: 6 }, (_, i) => ({ execution: { field3694: i } })), utility = { execution: { field0: {}, field3b64: null } };
  const words = int(0, 8), count = random() < 0.85 ? int(0, words) : int(words + 1, words + 2);
  const storage = random() < 0.9 ? heap.hostServices.allocateNativePetConstruction(Math.max(1, words) * 4) : null;
  if (storage) for (let i = 0; i < words; i++) heap.writePointer(storage, i * 4, random() < 0.2 ? utility : random() < 0.2 ? null : others[int(0, 5)]);
  if (storage && random() < 0.08) heap.hostServices.freeNativePetConstruction(storage);
  const manager = { field4: { fieldc: null }, field34: [], field38: 0, field4c: storage, field50: count, field54: random() < 0.7 ? words : int(count, count + 2) };
  const shell = { flag2b: 0, field378: 0, field380: [], field374: [] };
  const world = { global66a810: manager,
    allocateNativePetConstruction(n) { log.push(['allocate', n]); return heap.hostServices.allocateNativePetConstruction(n); },
    freeNativePetConstruction(raw) { log.push(['free', raw.byteLength]); heap.hostServices.freeNativePetConstruction(raw); },
    getScriptCallbackGlobals() { return shell; }, comparePetLifecycleSceneNames: () => 1,
    resolveReferenceLinkHead(target, offset) { return target.execution[`field${offset.toString(16)}`]; } };
  let result;
  try { result = UTILITY.createNativePetUtilitySprites({ execution: {} }, world).register(utility) === utility; } catch (error) { result = 'error ' + error.message; }
  const slots = raw => { try { return Array.from({ length: heap.bytes(raw).length / 4 }, (_, i) => { const v = heap.readPointer(raw, i * 4); return v === utility ? 'u' : v === null ? null : v.execution.field3694; }); } catch (error) { return 'freed'; } };
  return [result, JSON.stringify(log), manager.field50, manager.field54, manager.field4c === storage, manager.field4c ? JSON.stringify(slots(manager.field4c)) : null];
}

test('utility register registry scan matches the former pointerWords reads', () => {
  let found = 0, failed = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = utilityRun(OLD_UTILITY, seed), after = utilityRun(NEW_UTILITY, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (before[1] === '[]' && before[0] === true) found++;
    if (String(before[0]).startsWith('error')) failed++;
  }
  assert.ok(found > 200 && failed > 50, `coverage found ${found}, failed ${failed}`);
});
