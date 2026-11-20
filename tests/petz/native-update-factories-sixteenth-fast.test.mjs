// Sixteenth speed pass: the pet update builds its petting and goal-cleanup
// modules on first use, the pet update phases build their petting contact on
// first use, and the shared world routing keeps one world update for its hosts
// instead of building one per dispatch. That is only the same program when
// building those modules reads and changes nothing, and when one world update
// keeps no state between calls. The first test checks the builds against
// trapping proxies. The others run seeded fixtures through the former modules
// (*-sixteenth-reference.js) and the current ones behind transparent logging
// proxies, and require identical logs of every property read, write and call,
// identical results and identical failures. Services are removed (so the
// module's own body runs), turned into tasks, made to throw, or made to delete
// and restore other services in the middle of a run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetUpdate as NEW_UPDATE } from '../../web/petz/native-pet-update.js';
import { createNativePetUpdate as OLD_UPDATE } from './native-pet-update-sixteenth-reference.js';
import { createNativePetUpdatePhases as NEW_PHASES } from '../../web/petz/native-pet-update-phases.js';
import { createNativePetUpdatePhases as OLD_PHASES } from './native-pet-update-phases-sixteenth-reference.js';
import { createNativePetting } from '../../web/petz/native-petting.js';
import { createNativePettingCleanup } from '../../web/petz/native-petting-cleanup.js';
import { createNativePettingContact } from '../../web/petz/native-petting-contact.js';
import { createNativeWorldUpdate } from '../../web/petz/native-world-update.js';
import { NATIVE_REFERENCE_LINK_VTABLE } from '../../web/petz/native-reference-link.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativeAlpoConstruction } from '../../web/petz/native-alpo-construction.js';
import { createNativeUpdateInterfaceConstruction } from '../../web/petz/native-update-interface-construction.js';
import { createNativeHostInitialization } from '../../web/petz/native-host-initialization.js';
import { createNativeSceneMembership } from '../../web/petz/native-scene-membership.js';
import { createNativeOberonStorage, createNativeOberonConstruction, bindNativeOberonGlobals } from '../../web/petz/native-oberon-construction.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const failure = error => `error ${error?.constructor?.name} ${error?.message} ${error?.nativeCode ?? ''}`;

// Every trap of these proxies is a read or change the builds must not make.
function trapping(log, name) {
  const handler = {};
  for (const trap of ['get', 'set', 'has', 'deleteProperty', 'ownKeys', 'getOwnPropertyDescriptor', 'defineProperty', 'getPrototypeOf', 'setPrototypeOf', 'isExtensible', 'preventExtensions', 'apply', 'construct'])
    handler[trap] = (...args) => { log.push([name, trap, String(args[1])]); return Reflect[trap](...args); };
  return new Proxy(function () {}, handler);
}
test('the lazily built and shared modules read and change nothing while they are built', () => {
  const log = [], actor = trapping(log, 'actor'), world = trapping(log, 'world'), shell = trapping(log, 'shell');
  createNativePetting(actor, world); createNativePettingCleanup(actor, world); createNativePettingContact(actor, world);
  createNativeWorldUpdate(null, world); createNativeWorldUpdate(shell, world);
  assert.deepEqual(log, []);
});

// Transparent proxies over a fixture graph: each read, write, has and call is
// logged by path, values are described by kind so that logs of the two module
// versions compare, and the same target always gets the same proxy.
function logger(log) {
  const proxies = new WeakMap(), paths = new WeakMap();
  const describe = value => {
    if (value === null || value === undefined) return String(value);
    if (typeof value === 'object' || typeof value === 'function') return paths.get(value) ?? (typeof value === 'function' ? 'fn' : 'obj');
    return `${typeof value}:${String(value)}`;
  };
  const wrap = (value, path) => {
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return value;
    if (paths.has(value)) return value;
    let proxy = proxies.get(value);
    if (proxy) return proxy;
    proxy = new Proxy(value, {
      get(target, key, receiver) { const result = Reflect.get(target, key, receiver); if (typeof key === 'symbol') return result; log.push(['get', path, key, describe(result)]); return wrap(result, `${path}.${key}`); },
      set(target, key, v, receiver) { log.push(['set', path, String(key), describe(v)]); return Reflect.set(target, key, v, receiver); },
      has(target, key) { const result = Reflect.has(target, key); log.push(['has', path, String(key), result]); return result; },
      deleteProperty(target, key) { log.push(['delete', path, String(key)]); return Reflect.deleteProperty(target, key); },
      apply(target, self, args) { log.push(['call', path, args.map(describe)]); return wrap(Reflect.apply(target, self, args), `${path}()`); },
    });
    proxies.set(value, proxy); paths.set(proxy, path);
    return proxy;
  };
  return { wrap, describe };
}
function reference(target = null, vtable = NATIVE_REFERENCE_LINK_VTABLE) {
  const value = { field0: vtable, fieldc: target };
  value.field4 = value; value.field8 = value;
  return value;
}
// One seeded variant of a service: present (records its call), absent (the
// module's own body runs), a task, a failure, or a callback that removes or
// restores another service of the world. Focus services (those whose own
// bodies use the lazily built modules) are absent about half the time; the
// others rarely, so that runs reach them.
function services(random, world, names, events, result, focus = []) {
  const saved = {}, pick = list => list[Math.floor(random() * list.length)];
  for (const name of names) {
    const scale = focus.includes(name) ? 1 : 0.12, r = random(), plain = function (...args) { events.push([name, args.length]); return result(name); };
    if (r < 0.45 * scale) continue;
    if (r < 0.55 * scale) { world[`${name}Task`] = function* (...args) { events.push([`${name}Task`, args.length]); if (random() < 0.3) yield { kind: 'suspend' }; return result(name); }; continue; }
    if (r < 0.6 * scale) { world[name] = function () { events.push([name, 'throws']); throw random() < 0.5 ? { nativeCode: 7 } : new Error(`${name} failed`); }; continue; }
    if (r < 0.7 * scale) {
      const other = pick(names);
      world[name] = function (...args) {
        events.push([name, 'mutates', other]);
        if (other in saved) { world[other] = saved[other]; delete saved[other]; } else { saved[other] = world[other]; delete world[other]; delete world[`${other}Task`]; }
        return plain(...args);
      };
      continue;
    }
    world[name] = plain;
  }
  return saved;
}
const UPDATE_SERVICES = ['runAlpoUpdate', 'updatePetLifecycle', 'handleCatnipped', 'handleEvents', 'handleMiscEnvironment', 'handleMiscLayering', 'handleSocialAwareness',
  'handleUserTugging', 'handlePetting', 'handleBiorhythms', 'updatePetEmotions', 'updatePetGoals', 'updatePetGlobalState', 'updatePetState', 'handleCaseZSort',
  'updatePetSliders', 'updateShiftSprite', 'updatePetCarriedSprite', 'getPetUpdateTargetAdjective', 'getModelBall', 'getCursorSprite'];
function updateRun(UPDATE, seed) {
  const random = rng(seed), log = [], events = [], int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const carried = random() < 0.5 ? { execution: { field0: { address: 0x5b5000 } } } : null;
  const actor = { kind: 'pet', id: 1, guidHex: 'ab'.repeat(16),
    stateMachine: { field4: [0x34, 0x18, 0x1b, 3][int(0, 3)], flag40: 0, flag41: 0 }, execution: {
      field4b64: { flag5bc80: random() < 0.9 ? 1 : 0, field9b0: {}, field5bbb8: {} },
      field4bd4: 7, field3e1c: 0, flag4912: int(0, 1), flag4913: 1, field3ed0: 3,
      flag3ed4: 0, flag4916: 0, field4930: reference(), field4928: 0,
      field3d54: {}, field3d50: { flag20: 0 }, field3d48: {},
      field3d4c: random() < 0.3 ? {} : null, field330c: carried, field3310: int(0, 4), flag490c: 1, flag496c: int(0, 1),
      field3430: { field0: { address: 0x5b888c } },
    } };
  const shell = { flag19: 0, flag2da: int(0, 1), field540: {} };
  const world = { getPetUpdateSceneName: () => pick(['Family Room', 'Salon', 'Kitchen']), getScriptCallbackGlobals: () => shell, getAdjValue: () => 0 };
  const pick = list => list[Math.floor(random() * list.length)];
  services(random, world, UPDATE_SERVICES, events, name => name === 'getPetUpdateTargetAdjective' ? pick([6, 100, 5]) : name === 'getModelBall' ? int(0, 4) : name === 'getCursorSprite' ? null : undefined, ['handlePetting', 'updatePetGoals', 'getModelBall', 'updatePetCarriedSprite']);
  const { wrap } = logger(log), phase = wrap((receiver, slot) => { events.push(['phase', slot]); if (random() < 0.05) throw new Error('phase failed'); }, 'phase');
  const outcomes = [];
  try {
    const api = UPDATE(wrap(actor, 'actor'), wrap(world, 'world'), random() < 0.9 ? phase : undefined);
    for (let run = 0, runs = int(1, 3); run < runs; run++) {
      try { outcomes.push(String(random() < 0.7 ? api.runUpdate() : api.runAlpoUpdate())); } catch (error) { outcomes.push(failure(error)); }
    }
  } catch (error) { outcomes.push(failure(error)); }
  const defaults = ['handlePetting', 'updatePetGoals'].filter(name => log.some(e => e[0] === 'get' && e[1] === 'world' && e[2] === name && e[3] === 'undefined'));
  return { log, events, outcomes, defaults };
}
test('pet update with lazily built petting and goal modules matches the former module over 1,500 seeds', () => {
  const reached = { handlePetting: 0, updatePetGoals: 0 }, outcomes = new Map();
  for (let seed = 1; seed <= 1500; seed++) {
    const a = updateRun(OLD_UPDATE, seed), b = updateRun(NEW_UPDATE, seed);
    for (const o of b.outcomes) outcomes.set(o.slice(0, 80), (outcomes.get(o.slice(0, 80)) ?? 0) + 1);
    assert.deepEqual(b.outcomes, a.outcomes, `seed ${seed}`); assert.deepEqual(b.events, a.events, `seed ${seed}`); assert.deepEqual(b.log, a.log, `seed ${seed}`);
    for (const name of b.defaults) reached[name]++;
  }
  // The modules' own petting and goal bodies (the lazy builds) were reached.
  assert.ok(reached.handlePetting >= 100 && reached.updatePetGoals >= 50, JSON.stringify([reached, [...outcomes].sort((x, y) => y[1] - x[1]).slice(0, 12)]));
});

const PHASE_SERVICES = ['getModelBall', 'getPettingCartesianPose', 'isPettingSceneConstrained', 'getCursorSprite', 'grabPetUpdateSprite', 'petStateMachineNewState',
  'findPetUpdateScene', 'allocatePetUpdateRectHistory', 'freePetUpdateRectHistory'];
function phaseRun(PHASES, seed) {
  const random = rng(seed), log = [], events = [], int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const cursor = {}, salon = {};
  const frame = { field0: 0, field2: 0, field144: [10], field544: { points: [[50, 50, 0]] } };
  const resources = { fieldc: { field184: { field8: 1, fieldc: 0 } }, field150: 1, field9a20: [0], field9cc: [], field184: { field35cc: [0], field74: [19], field3218: null } };
  const actor = { kind: 'pet', id: 1, guidHex: 'ab'.repeat(16), field130: { field4: 0 }, stateMachine: { field4: int(0, 1) ? 0 : 13 }, execution: {
    field3430: { field0: { address: 0x5b888c }, flag8: 1, field10c: 3, field114: 0, field110: [] },
    field140: 0, field144: 0, field148: int(60, 140), field14c: int(60, 140),
    field3c38: null, flag3e0c: Number(random() < 0.2), field3ed8: reference(null, { address: 0x5b6400 }), field3b64: null,
    field3080: resources, field31cc: int(1, 200), field3b6c: 0, field4b64: { field462c: {}, field12d10: 150 },
    field3ba0: null, field3ba4: int(0, 3), field3ba8: int(0, 3) } };
  const onBall = random() < 0.6, shell = { field2f8: onBall ? 50 : int(0, 120), field2fc: onBall ? 50 : int(0, 120), flag2da: int(0, 1), flag2db: int(0, 1), flag2d0: Number(random() < 0.7), flag2d1: Number(random() < 0.2), field30: int(0, 1) };
  const world = { global66a088: reference(), global66a098: reference(), global66a810: { field4: reference(salon) }, global66a678: 0, getScriptCallbackGlobals: () => shell, getAdjValue: () => 0, getPettingScene: () => null };
  services(random, world, PHASE_SERVICES, events, name => {
    if (name === 'getModelBall') return int(0, 2);
    if (name === 'getPettingCartesianPose') return frame;
    if (name === 'isPettingSceneConstrained') return random() < 0.3;
    if (name === 'getCursorSprite') return cursor;
    if (name === 'findPetUpdateScene') return salon;
    if (name === 'allocatePetUpdateRectHistory') return Array(16).fill(777);
    if (name === 'getPetUpdateHolder') return null;
    return undefined;
  }, ['getModelBall']);
  const { wrap } = logger(log), base = wrap((receiver, slot) => { events.push(['base', slot]); if (random() < 0.05) throw new Error('base failed'); }, 'base');
  const outcomes = [];
  try {
    const api = PHASES(wrap(actor, 'actor'), wrap(world, 'world'), base);
    for (let run = 0, runs = int(1, 3); run < runs; run++) {
      try { outcomes.push(String(random() < 0.7 ? api.runInputPhase() : api.runHistoryPhase())); } catch (error) { outcomes.push(failure(error)); }
    }
  } catch (error) { outcomes.push(failure(error)); }
  // The contact's own bodies: its getModelBall, or its pickCartesianBall failing.
  const reached = log.some(e => e[0] === 'get' && e[1] === 'world' && e[2] === 'getModelBall' && e[3] === 'undefined');
  return { log, events, outcomes, reached };
}
test('pet update phases with a lazily built petting contact match the former module over 1,500 seeds', () => {
  let reached = 0; const outcomes = new Map();
  for (let seed = 1; seed <= 1500; seed++) {
    const a = phaseRun(OLD_PHASES, seed), b = phaseRun(NEW_PHASES, seed);
    for (const o of b.outcomes) outcomes.set(o.slice(0, 80), (outcomes.get(o.slice(0, 80)) ?? 0) + 1);
    assert.deepEqual(b.outcomes, a.outcomes, `seed ${seed}`); assert.deepEqual(b.events, a.events, `seed ${seed}`); assert.deepEqual(b.log, a.log, `seed ${seed}`);
    reached += b.reached;
  }
  assert.ok(reached >= 20, JSON.stringify([reached, [...outcomes].sort((x, y) => y[1] - x[1]).slice(0, 12)]));
});

// One world update used for every call matches a new one per call: seeded
// phase sequences over constructed byte-backed Host actors whose dispatch
// callbacks remove actors from the scene, change the phase global, clear the
// world manager or fail.
function worldRun(shared, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1));
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const events = [], log = [];
  const world = { ...heap.hostServices, global66a678: 0,
    getScriptCallbackGlobals: () => ({ field278: 0, flag2b: 0, field378: 0 }),
    getPettingScene: () => null, resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    readNativeHostOption() {}, writeNativeHostOption() {},
    dispatchWorldSpriteUpdate(actor, receiver, phase) {
      events.push([actors.indexOf(actor), phase, world.global66a678]);
      const r = random();
      if (r < 0.08 && actors.length) { const victim = actors[int(0, actors.length - 1)]; events.push('remove'); try { membership.remove(scene, victim); } catch (error) { events.push(failure(error)); } }
      else if (r < 0.12) world.global66a678 = int(0, 3);
      else if (r < 0.15) throw new Error('dispatch failed');
      else if (r < 0.17) { events.push('manager'); try { world.global66a810 = null; } catch (error) { events.push(failure(error)); } }
    },
  };
  const manager = createNativeOberonStorage(heap, heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5)));
  bindNativeOberonGlobals(world, manager); createNativeOberonConstruction(world).construct(manager);
  const scene = createNativeUpdateInterfaceConstruction(world).construct(world.allocateNativePetConstruction(0x228), 1);
  createNativeHostInitialization({}, world).init(scene, 3, 0, 0);
  const actors = Array.from({ length: int(0, 4) }, () => { const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x3c6c), 'alpo'); createNativeAlpoConstruction(actor, world).construct(1); return actor; });
  const membership = createNativeSceneMembership(world);
  for (const actor of actors) membership.add(scene, actor, -1);
  manager.field4.fieldc = scene;
  const { wrap } = logger(log), logged = wrap(world, 'world');
  const one = createNativeWorldUpdate(null, logged), update = () => shared ? one : createNativeWorldUpdate(null, logged);
  for (let i = 0, n = int(1, 6); i < n; i++) {
    const slot = [0, 4, 8, 8, 12][int(0, 4)];
    try { events.push(String(update().updateScenePhase(scene, slot))); } catch (error) { events.push(failure(error)); }
  }
  return { events, log, bytes: [...heap.bytes(scene)], counts: actors.map(actor => actor.execution.field3b94) };
}
test('one world update for every host dispatch matches a new world update per dispatch over 300 seeds', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const a = worldRun(false, seed), b = worldRun(true, seed);
    assert.deepEqual(b, a, `seed ${seed}`);
  }
});
