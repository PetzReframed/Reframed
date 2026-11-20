// Fifteenth speed pass: the GetUniqueID registry predicate and the scene
// enumeration predicate test the two weather particle tables third. Each
// seeded case runs the former modules (*-fifteenth-reference.js) and the
// current ones over the same actors and requires identical answers, failures
// and observed reads: besides the known tables, actors carry tables whose
// address, module and other properties are logging getters or proxies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import * as NEW_IDS from '../../web/petz/native-alpo-id-allocation.js';
import * as OLD_IDS from './native-alpo-id-allocation-fifteenth-reference.js';
import * as NEW_SCENE from '../../web/petz/native-scene-membership.js';
import * as OLD_SCENE from './native-scene-membership-fifteenth-reference.js';
import { NATIVE_FOOTPRINT_TABLES } from '../../web/petz/native-footprint.js';
import { NATIVE_CASE_TABLES } from '../../web/petz/native-case-construction.js';
import { NATIVE_MOUSE_SPRITE_TABLES } from '../../web/petz/native-mouse-sprite-construction.js';
import { NATIVE_WEATHER_PARTICLE_TABLES } from '../../web/petz/native-weather-particles.js';
import { NATIVE_WEATHER_SPRITE_TABLES } from '../../web/petz/native-weather-sprite-construction.js';
import { registerNativeExeFamilyRoomToy } from '../../web/petz/native-family-room-toy-construction.js';
import { registerNativeUtilitySpriteSubclass } from '../../web/petz/native-utility-sprite-tables.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const toy = { root: { address: 0x7c0001 }, host: { address: 0x7c0002 }, member: { address: 0x7c0003 } };
registerNativeExeFamilyRoomToy(toy, 'ball');
const utility = registerNativeUtilitySpriteSubclass({ address: 0x7c0031 });
const reads = [];
// Tables whose property reads are seen: a getter address (a known one or not),
// a getter module, and a proxy that logs every get.
const getterTable = address => Object.defineProperty({}, 'address', { get() { reads.push(['address', address]); return address; } });
const moduleTable = Object.defineProperty({}, 'module', { get() { reads.push('module'); return undefined; } });
const proxyTable = new Proxy({ address: 0x5b5510 }, { get(t, k, r) { reads.push(['proxy', String(k)]); return Reflect.get(t, k, r); } });
const TABLES = [NATIVE_WEATHER_PARTICLE_TABLES.rain.root, NATIVE_WEATHER_PARTICLE_TABLES.snow.root, NATIVE_WEATHER_PARTICLE_TABLES.rain.root,
  NATIVE_WEATHER_SPRITE_TABLES.snow.root, NATIVE_WEATHER_PARTICLE_TABLES.base.root, toy.root, utility, NATIVE_FOOTPRINT_TABLES.root, NATIVE_CASE_TABLES.root,
  NATIVE_MOUSE_SPRITE_TABLES.root, { address: 0x5b7e28 }, { address: 0x123456 }, getterTable(0x5b7648), getterTable(0x654321), moduleTable, proxyTable, null, 0, 7];

function idsRun(IDS, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), log = [];
  reads.length = 0;
  const actors = Array.from({ length: int(0, 16) }, () => ({ execution: { field0: pick(TABLES), field3694: int(4000, 4012), flag1c8: random() < 0.25 ? int(1, 255) : random() < 0.05 ? 300 : 0 } }));
  const raw = heap.hostServices.allocateNativePetConstruction(Math.max(4, actors.length * 4));
  actors.forEach((a, i) => heap.writePointer(raw, i * 4, random() < 0.1 ? null : a));
  const registry = { actors: random() < 0.5 ? raw : heap.pointerWords(raw), count: actors.length, minimumId: 100 };
  const world = {
    allocateNativePetConstruction(n) { log.push(['allocate', n]); return heap.hostServices.allocateNativePetConstruction(n); },
    freeNativePetConstruction(p) { log.push(['free', p.byteLength]); heap.hostServices.freeNativePetConstruction(p); },
    getAlpoInitializationRegistry: () => registry,
    getReservedAlpoInitializationIds: () => ({ entries: [], count: 0 }),
  };
  if (random() < 0.6) world.isAlpoRegistryActorUnavailable = (_owner, target) => { log.push(['unavailable', actors.indexOf(target)]); return target.execution.field3694 & 1; };
  let result;
  try { result = IDS.createNativeAlpoIdAllocation({ execution: {} }, world).getUniqueId(int(3998, 4006)); } catch (error) { result = 'error ' + error.message; }
  return [result, JSON.stringify(log), JSON.stringify(reads)];
}

function sceneRun(SCENE, seed) {
  const local = rng(seed), calls = [];
  reads.length = 0;
  const world = local() < 0.3 ? { isNativeSceneActorUnavailable(actor) { calls.push(['scene', actor.execution.field3694]); return actor.execution.field3694 & 1; } } : {};
  const scene = SCENE.createNativeSceneMembership(world);
  for (let i = 0; i < 10; i++) {
    const actor = { execution: { field0: TABLES[Math.floor(local() * TABLES.length)], flag1c8: Math.floor(local() * 3), field3694: Math.floor(local() * 100) } };
    try { calls.push(scene.isActorUnavailable(actor)); } catch (error) { calls.push('error ' + error.message); }
  }
  return [JSON.stringify(calls), JSON.stringify(reads)];
}

test('GetUniqueID and scene unavailable predicates match the former disjunctions, reads included', () => {
  let particles = 0, getters = 0, failed = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = idsRun(OLD_IDS, seed), after = idsRun(NEW_IDS, seed);
    assert.deepEqual(after, before, `ids seed ${seed}`);
    const b = sceneRun(OLD_SCENE, seed), a = sceneRun(NEW_SCENE, seed);
    assert.deepEqual(a, b, `scene seed ${seed}`);
    if (before[2] !== '[]' || b[1] !== '[]') getters++;
    if (String(before[0]).startsWith('error')) failed++;
  }
  for (let seed = 1; seed <= 50; seed++) particles += sceneRun(NEW_SCENE, seed)[0].includes('true') ? 1 : 0;
  assert.ok(getters > 500 && failed > 100 && particles > 10, `coverage getters ${getters}, failed ${failed}, particles ${particles}`);
});
