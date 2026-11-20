// Goal enumeration fast paths (twelfth pass): shared goal-target-type
// predicates and the +188 type body, lazily built social-object internals,
// the preferred-target registry scan (live count and storage re-read only
// after a callback), and the allocation-free weather kinds. Seeded cases must
// give the same results, callbacks, registry reads and failures as the former
// code (*-twelfth-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { nativeGenomeValues } from '../../web/petz/native-genome-startup.js';
import * as NEW_TYPES from '../../web/petz/native-goal-target-types.js';
import * as OLD_TYPES from './native-goal-target-types-twelfth-reference.js';
import * as NEW_SOCIAL from '../../web/petz/native-pet-social-objects.js';
import * as OLD_SOCIAL from './native-pet-social-objects-twelfth-reference.js';
import * as NEW_TARGET from '../../web/petz/native-personality-preferred-target.js';
import * as OLD_TARGET from './native-personality-preferred-target-twelfth-reference.js';
import { NATIVE_WEATHER_SPRITE_TABLES, nativeWeatherSpriteKind } from '../../web/petz/native-weather-sprite-construction.js';
import { NATIVE_WEATHER_PARTICLE_TABLES, nativeWeatherParticleKind } from '../../web/petz/native-weather-particles.js';
import { NATIVE_FOOTPRINT_TABLES } from '../../web/petz/native-footprint.js';
import { NATIVE_CASE_TABLES } from '../../web/petz/native-case-construction.js';
import { NATIVE_MOUSE_SPRITE_TABLES } from '../../web/petz/native-mouse-sprite-construction.js';
import { NATIVE_BANNER_SPRITE_TABLES } from '../../web/petz/native-banner-sprite-construction.js';
import { NATIVE_HART_TABLES } from '../../web/petz/native-hart-construction.js';
import { NATIVE_DOOR_TABLES } from '../../web/petz/native-adoption-door.js';
import { registerNativeExeFamilyRoomToy } from '../../web/petz/native-family-room-toy-construction.js';
import { registerNativeScenePropTables } from '../../web/petz/native-kitchen-prop-tables.js';
import { registerNativeUtilitySpriteSubclass } from '../../web/petz/native-utility-sprite-tables.js';

function rng(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Registered tables of each family the classifiers know, plus unknown ones.
const toy = { root: { address: 0x7a0001 }, host: { address: 0x7a0002 }, member: { address: 0x7a0003 } };
registerNativeExeFamilyRoomToy(toy, 'ball');
const seedToy = { root: { address: 0x7a0011 }, host: { address: 0x7a0012 }, member: { address: 0x7a0013 } };
registerNativeExeFamilyRoomToy(seedToy, 'seed');
const prop = { address: 0x7a0021 }; registerNativeScenePropTables('window', prop, { address: 0x7a0022 });
const utility = registerNativeUtilitySpriteSubclass({ address: 0x7a0031 });
const TABLES = [toy.root, seedToy.root, prop, utility, NATIVE_FOOTPRINT_TABLES.root, NATIVE_CASE_TABLES.root, NATIVE_MOUSE_SPRITE_TABLES.root,
  NATIVE_BANNER_SPRITE_TABLES.root, NATIVE_HART_TABLES.root, NATIVE_DOOR_TABLES.root, NATIVE_WEATHER_PARTICLE_TABLES.rain.root,
  NATIVE_WEATHER_PARTICLE_TABLES.snow.root, NATIVE_WEATHER_SPRITE_TABLES.snow.root, NATIVE_WEATHER_SPRITE_TABLES.rain.root,
  ...[0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5b5510, 0x5b7648, 0x5bbe20, 0x5b64c8, 0x5b0040, 0x5b9e98].map(address => ({ address })),
  { address: 0x123456 }, { address: 0x5b7e28 + 1 }, null, 0, 17, undefined];
const SLOTS = [0x188, 0x26c, 0x270, 0xc, 0x10, 0x1c, 0x20, 0x214, 0x260, 0x264, 0x999];

test('weather kinds equal the former key searches for every table and value', () => {
  const oldSprite = root => Object.keys(NATIVE_WEATHER_SPRITE_TABLES).find(k => NATIVE_WEATHER_SPRITE_TABLES[k].root === root) ?? null;
  const oldParticle = t => ['rain', 'snow'].find(k => NATIVE_WEATHER_PARTICLE_TABLES[k].root === t) ?? null;
  const values = [...TABLES, ...Object.values(NATIVE_WEATHER_SPRITE_TABLES).flatMap(Object.values), ...Object.values(NATIVE_WEATHER_PARTICLE_TABLES).flatMap(Object.values), {}, 'snow', NaN];
  for (const value of values) {
    assert.equal(nativeWeatherSpriteKind(value), oldSprite(value));
    assert.equal(nativeWeatherParticleKind(value), oldParticle(value));
  }
});

function typesRun(TYPES, seed) {
  const random = rng(seed), pick = list => list[Math.floor(random() * list.length)], out = [];
  const hook = random() < 0.3;
  const world = {
    invokeUnknownNativeGoalTargetTypes(actor, table, slot, ...args) { out.push(['unknown', TABLES.indexOf(table), slot, args.length]); return slot * 3 + args.length; },
    ...(hook ? { invokeNativeGoalCandidateOwnerVirtual(actor, table, slot) { out.push(['owner', TABLES.indexOf(table), slot]); return slot & 7; } } : {}),
  };
  const actor = () => ({ execution: { field0: pick(TABLES), field3692: Math.floor(random() * 200000) - 50000, flag3667: Math.floor(random() * 256), flag3c70: Math.floor(random() * 65536) } });
  const types = TYPES.createNativeGoalTargetTypes(world);
  for (let i = 0; i < 12; i++) {
    const a = actor(), slot = pick(SLOTS), target = random() < 0.2 ? pick([null, 0]) : actor();
    try { out.push(['value', types.invoke(a, a.execution.field0, slot, target)]); } catch (error) { out.push(['error', error.message]); }
  }
  return out;
}

test('goal target types match the former factory for seeded tables and slots', () => {
  let unknown = 0;
  for (let seed = 1; seed <= 800; seed++) {
    const before = typesRun(OLD_TYPES, seed), after = typesRun(NEW_TYPES, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    unknown += before.filter(([kind]) => kind === 'unknown').length;
  }
  assert.ok(unknown > 500, `unknown calls ${unknown}`);
});

test('nativeGoalTargetType188 is the +188 body invoke runs', () => {
  const types = NEW_TYPES.createNativeGoalTargetTypes({ invokeUnknownNativeGoalTargetTypes: () => 'unknown' });
  for (const table of TABLES) {
    const actor = { execution: { field0: table, field3692: 0x12345 } }, type = NEW_TYPES.nativeGoalTargetType188(table), value = types.invoke(actor, table, 0x188);
    if (type === null) assert.equal(value, 'unknown');
    else assert.equal(value, type === NEW_TYPES.NATIVE_GOAL_TARGET_TYPE_FIELD ? 0x2345 : type);
  }
});

function socialRun(SOCIAL, seed) {
  const random = rng(seed), pick = list => list[Math.floor(random() * list.length)], out = [];
  const hook = random() < 0.2;
  const world = {
    invokeUnknownNativePetCandidateActorVirtual(actor, table, slot, ...args) { out.push(['unknown', TABLES.indexOf(table), slot, args]); return 7; },
    ...(hook ? { invokeNativePetCandidateActorVirtual(actor, table, slot, ...args) { out.push(['hook', slot, args]); return -3; } } : {}),
  };
  const social = SOCIAL.createNativePetSocialObjects(world);
  for (let i = 0; i < 16; i++) {
    const execution = { field0: pick(TABLES), flag1c8: Math.floor(random() * 256) };
    for (let k = 0; k < 70; k += 1 + Math.floor(random() * 5)) execution[`field${(0x3ac4 + k * 4).toString(16)}`] = Math.floor(random() * 1000) - 500;
    execution.field3ac0 = 'minus one';
    const actor = random() < 0.8 ? { execution } : execution, slot = pick([0x68, 0x18c, 0x18c, 0x18c, 0x190]);
    const index = pick([0, 1, 2, 3, 8, 12, 36, 63, 64, 69, -1, 2.5, '3', 'x']);
    try { out.push(['value', social.actorVirtual(actor, execution.field0, slot, index)]); } catch (error) { out.push(['error', error.message]); }
  }
  return out;
}

test('pet social actorVirtual matches the former factory, including adjective names', () => {
  for (let seed = 1; seed <= 600; seed++) assert.deepEqual(socialRun(NEW_SOCIAL, seed), socialRun(OLD_SOCIAL, seed), `seed ${seed}`);
});

// 52fe20 over a seeded registry and remembered-sprite rows. Registry actors
// carry known, unknown and pet-like tables; callbacks (the +188 hook, the
// unknown +188 body, unknown casts and adjectives) may replace the registry
// storage or count part way through a scan.
const REGISTRY_TABLES = [toy.root, toy.root, toy.root, seedToy.root, { address: 0x5b64c8 }, { address: 0x5bbe20 }, utility, NATIVE_FOOTPRINT_TABLES.root,
  NATIVE_CASE_TABLES.root, NATIVE_MOUSE_SPRITE_TABLES.root, NATIVE_WEATHER_PARTICLE_TABLES.snow.root, { address: 0x777 }];
function findRun(TARGET, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), alloc = heap.hostServices.allocateNativePetConstruction, heads = new Map(), log = [];
  const make = () => {
    const a = createNativeActorStorage(heap, alloc(0x4be4), 'pet'), s = a.execution;
    s.field0 = pick(REGISTRY_TABLES); s.field3692 = int(40, 46); s.flag1c8 = 0;
    for (let k = 0; k < 37; k++) s[`field${(0x3ac4 + k * 4).toString(16)}`] = k === 0 ? pick([6, 6, 5]) : k === 2 ? pick([1, 1, 3, 5]) : int(-1, 4);
    a.field130 = { field4: 0 }; const h = {}; h.field4 = h; h.field8 = h; heads.set(a, h); return a;
  };
  const owner = make(), count = int(0, 9), actors = Array.from({ length: count }, make), rowsCount = int(0, 5);
  const personality = alloc(24), manager = alloc(72), rows = alloc(Math.max(36, rowsCount * 36)), indices = alloc(Math.max(4, rowsCount * 4)), values = alloc(8), times = alloc(8), traits = alloc(16), traitRows = alloc(41 * 32);
  const storage = n => { const raw = alloc(Math.max(4, n * 4)); for (let i = 0; i < n; i++) heap.writePointer(raw, i * 4, actors[i % Math.max(1, actors.length)] ?? null); return raw; };
  const registry = storage(count), other = storage(int(0, count + 2));
  heap.writePointer(personality, 20, owner); owner.execution.field4b64 = { field5bb7c: manager, field5bb80: traits };
  heap.writePointer(manager, 12, rows); new DataView(manager.buffer).setInt32(16, rowsCount, true); heap.writePointer(manager, 36, values); heap.writePointer(manager, 48, times);
  for (let i = 0; i < rowsCount; i++) {
    heap.writePointer(rows, i * 36 + 4, heap.bytes(indices, i * 4, 4)); new DataView(rows.buffer).setInt32(i * 36 + 8, 1, true);
    new DataView(rows.buffer).setUint16(i * 36 + 32, int(40, 47), true); new DataView(indices.buffer).setInt32(i * 4, i & 1, true);
  }
  new Int32Array(values.buffer).set([int(-20, 60), int(-20, 60)]); heap.writePointer(traits, 4, traitRows); new DataView(traits.buffer).setInt32(8, 41, true);
  for (let i = 0; i < 41; i++) { const r = nativeGenomeValues(traitRows, 32)[i]; r.field4 = -1; r.fieldc = 100; }
  const embedded = random() < 0.25, mutateAt = random() < 0.5 ? int(1, 12) : -1;
  let calls = 0;
  const world = { ...heap.hostServices, global66acf8: null,
    getNativePersonalityPreferredTargetStackBytes: n => new Uint8Array(n).fill(0xa5), getNativeSpriteAttitudesStackBytes: n => new Uint8Array(n).fill(0xa5),
    resolveReferenceLinkHead: t => heads.get(t), nextUnixTime: () => { log.push('time'); return 123; }, uuidEqual: (a, b) => Number(a.every((v, i) => v === b[i])),
    invokeUnknownNativeGoalTargetTypes(actor, table, slot) { log.push(['unknown', slot, actors.indexOf(actor)]); mutate(); return slot === 0x188 ? actor.execution.field3692 : 0; },
    invokeUnknownNativePetCandidateActorVirtual(actor, table, slot, index) { log.push(['adjective', slot, index]); return index === 0 ? 6 : 1; },
    castNativePreferredTargetToAlpo(target) { log.push(['cast', actors.indexOf(target)]); mutate(); return target; },
  };
  // A callback may replace the registry storage or shrink/grow its count.
  function mutate() {
    if (++calls !== mutateAt) return;
    log.push('mutate');
    if (embedded) world.global66a85c = { field0: other, field4: int(0, count + 2) };
    else if (random() < 0.5) world.global66a85c = other; else world.global66a860 = int(0, count);
  }
  if (embedded) world.global66a85c = { field0: registry, field4: count }; else { world.global66a85c = registry; world.global66a860 = count; }
  if (random() < 0.25) world.invokeNativePersonalityGoalTargetVirtual = (t, table, slot, index) => {
    log.push(['hook', slot]); if (slot === 0x188) { mutate(); return t.execution.field3692; } if (slot === 0x26c) return 0; if (slot === 0x18c) return index === 0 ? 6 : index === 2 ? 1 : -1; throw Error('slot');
  };
  let result;
  try { result = TARGET.createNativePersonalityPreferredTarget(world).find(personality, 6); } catch (error) { result = 'error ' + error.message; }
  return [typeof result === 'string' ? result : result === null ? null : actors.indexOf(result), JSON.stringify(log), heap.stackDiagnostics().frames];
}

test('preferred target scan matches the former registry walk, including callbacks that replace the registry', () => {
  let found = 0, mutated = 0, unknown = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = findRun(OLD_TARGET, seed), after = findRun(NEW_TARGET, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (typeof before[0] === 'number' && before[0] >= 0) found++;
    if (before[1].includes('mutate')) mutated++;
    if (before[1].includes('unknown')) unknown++;
  }
  assert.ok(found > 150 && mutated > 150 && unknown > 200, `coverage found ${found}, mutated ${mutated}, unknown ${unknown}`);
});
