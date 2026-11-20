// Goal scoring fast paths (thirteenth pass): sprite attitudes stored through
// the spans of a fresh allocation and frame, the identity-row search of the
// relationship lookup and willingness adjustment read through the rows' span,
// one DataValue comparison per willingness compare, nativeGenomeValueAt, the
// +188 classification without the known() pass, the per-scan classification
// cache of the preferred-target registry walk, and the filter dispatch's single
// address read. Seeded cases must give the same results, callbacks, failures and
// bytes as the former code (*-thirteenth-reference.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { nativeGenomeValues, nativeGenomeValueAt } from '../../web/petz/native-genome-startup.js';
import * as NEW_TYPES from '../../web/petz/native-goal-target-types.js';
import * as OLD_TYPES from './native-goal-target-types-thirteenth-reference.js';
import * as NEW_TARGET from '../../web/petz/native-personality-preferred-target.js';
import * as OLD_TARGET from './native-personality-preferred-target-thirteenth-reference.js';
import * as NEW_SCORING from '../../web/petz/native-personality-goal-scoring.js';
import * as OLD_SCORING from './native-personality-goal-scoring-thirteenth-reference.js';
import * as NEW_WILLING from '../../web/petz/native-personality-willingness.js';
import * as OLD_WILLING from './native-personality-willingness-thirteenth-reference.js';
import * as NEW_FILTERS from '../../web/petz/native-goal-candidate-filters.js';
import * as OLD_FILTERS from './native-goal-candidate-filters-thirteenth-reference.js';
import { NATIVE_WEATHER_SPRITE_TABLES } from '../../web/petz/native-weather-sprite-construction.js';
import { NATIVE_WEATHER_PARTICLE_TABLES } from '../../web/petz/native-weather-particles.js';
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
const hash = bytes => { let h = 2166136261; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619); return h >>> 0; };

const toy = { root: { address: 0x7b0001 }, host: { address: 0x7b0002 }, member: { address: 0x7b0003 } };
registerNativeExeFamilyRoomToy(toy, 'ball');
const prop = { address: 0x7b0021 }; registerNativeScenePropTables('window', prop, { address: 0x7b0022 });
const utility = registerNativeUtilitySpriteSubclass({ address: 0x7b0031 });
// A Sprite_Hole table that is also a utility subclass, and one that is not known.
const knownHole = registerNativeUtilitySpriteSubclass({ address: 0x5b0040 }), unknownHole = { address: 0x5b0040 };
const TABLES = [toy.root, prop, utility, knownHole, unknownHole, NATIVE_FOOTPRINT_TABLES.root, NATIVE_CASE_TABLES.root, NATIVE_MOUSE_SPRITE_TABLES.root,
  NATIVE_BANNER_SPRITE_TABLES.root, NATIVE_HART_TABLES.root, NATIVE_DOOR_TABLES.root, NATIVE_WEATHER_PARTICLE_TABLES.rain.root,
  NATIVE_WEATHER_PARTICLE_TABLES.snow.root, NATIVE_WEATHER_SPRITE_TABLES.snow.root, NATIVE_WEATHER_SPRITE_TABLES.rain.root,
  ...[0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5b5510, 0x5b7648, 0x5bbe20, 0x5b64c8, 0x5b9e98].map(address => ({ address })),
  { address: 0x123456 }, null, 0, 17, undefined, {}];

test('nativeGoalTargetType188 equals the former known() and knownType188 for every table', () => {
  for (const table of TABLES) assert.equal(NEW_TYPES.nativeGoalTargetType188(table), OLD_TYPES.nativeGoalTargetType188(table), String(table?.address));
  assert.equal(NEW_TYPES.nativeGoalTargetType188(knownHole), 0xcf);
  assert.equal(NEW_TYPES.nativeGoalTargetType188(unknownHole), null);
});

test('nativeGenomeValueAt is the record nativeGenomeValues indexes', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }), raw = heap.hostServices.allocateNativePetConstruction(41 * 32);
  for (const stride of [32, 20, 16]) for (const i of [0, 1, 7, 40]) if (i * stride + stride <= raw.length) assert.equal(nativeGenomeValueAt(raw, stride, i), nativeGenomeValues(raw, stride)[i]);
  const other = heap.hostServices.allocateNativePetConstruction(64), first = nativeGenomeValueAt(other, 32, 1);
  assert.equal(nativeGenomeValues(other, 32)[1], first, 'a record made first by nativeGenomeValueAt is the one the Proxy returns');
  assert.throws(() => nativeGenomeValueAt(other, 32, 2), /allocated receiver backing/);
  assert.throws(() => nativeGenomeValues(other, 32)[2], /allocated receiver backing/);
  const plain = [{ field0: 1 }, { field0: 2 }];
  assert.equal(nativeGenomeValueAt(plain, 32, 1), plain[1]);
  heap.hostServices.freeNativePetConstruction(raw);
  assert.throws(() => nativeGenomeValueAt(raw, 32, 3).field4, /not been freed/);
});

// 52fe20 over a seeded registry, remembered-sprite rows, relationship rows and
// trait rows. Callbacks may replace the registry, the relationship rows, the
// attitudes allocation or the frame bytes, free storage, or answer adjectives
// with non-numbers; every allocation and frame is hashed at the end.
const REGISTRY_TABLES = [toy.root, toy.root, toy.root, { address: 0x5b64c8 }, { address: 0x5bbe20 }, utility, knownHole, unknownHole, NATIVE_FOOTPRINT_TABLES.root,
  NATIVE_CASE_TABLES.root, NATIVE_MOUSE_SPRITE_TABLES.root, NATIVE_WEATHER_PARTICLE_TABLES.snow.root, { address: 0x777 }];
function findRun(M, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const arrays = [], heap = createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n).fill(0x5c); arrays.push(b); return b; } }), alloc = heap.hostServices.allocateNativePetConstruction, heads = new Map(), log = [];
  const late = { address: 0x778 }, tables = [...REGISTRY_TABLES, late, late];
  const make = () => {
    const a = createNativeActorStorage(heap, alloc(0x4be4), 'pet'), s = a.execution;
    s.field0 = pick(tables); s.field3692 = int(40, 46); s.flag1c8 = 0;
    for (let k = 0; k < 37; k++) s[`field${(0x3ac4 + k * 4).toString(16)}`] = k === 0 ? pick([6, 6, 5]) : k === 2 ? pick([1, 1, 3, 5]) : int(-1, 4);
    const guid = heap.bytes(a.execution).subarray(0x39b4, 0x39c4); for (let k = 0; k < 16; k++) guid[k] = random() < 0.7 ? 0 : int(0, 3);
    a.field130 = { field4: 0 }; const h = {}; h.field4 = h; h.field8 = h; heads.set(a, h); return a;
  };
  const owner = make(), count = int(0, 9), actors = Array.from({ length: count }, make), rowsCount = int(0, 6);
  const personality = alloc(24), manager = alloc(72), traits = alloc(16), traitRows = alloc(41 * 32), categories = alloc(40);
  const relationRows = () => {
    const rows = alloc(Math.max(36, rowsCount * 36)), indices = alloc(Math.max(4, rowsCount * 4));
    for (let i = 0; i < rowsCount; i++) {
      heap.writePointer(rows, i * 36 + 4, heap.bytes(indices, i * 4, 4)); new DataView(rows.buffer).setInt32(i * 36 + 8, int(0, 1) || 1, true);
      for (let k = 16; k < 32; k++) rows[i * 36 + k] = random() < 0.8 ? 0 : int(0, 3);
      new DataView(rows.buffer).setUint16(i * 36 + 32, int(40, 47), true); new DataView(indices.buffer).setInt32(i * 4, i & 1, true);
    }
    return rows;
  };
  const rows = relationRows(), spareRows = relationRows(), values = alloc(8), times = alloc(8);
  const storage = n => { const raw = alloc(Math.max(4, n * 4)); for (let i = 0; i < n; i++) heap.writePointer(raw, i * 4, actors[i % Math.max(1, actors.length)] ?? null); return raw; };
  const registry = storage(count), other = storage(int(0, count + 2));
  heap.writePointer(personality, 20, owner); owner.execution.field4b64 = { field5bb7c: manager, field5bb80: traits, field5bb84: traits };
  heap.writePointer(manager, 12, rows); new DataView(manager.buffer).setInt32(16, rowsCount, true); heap.writePointer(manager, 36, values); heap.writePointer(manager, 48, times);
  heap.writePointer(manager, 24, categories); new DataView(manager.buffer).setInt32(28, 0, true);
  new Int32Array(values.buffer).set([int(-20, 60), int(-20, 60)]); new Int32Array(times.buffer).set([int(0, 200), int(0, 200)]);
  heap.writePointer(traits, 4, traitRows); new DataView(traits.buffer).setInt32(8, 41, true);
  for (let i = 0; i < 41; i++) { const r = nativeGenomeValues(traitRows, 32)[i]; r.field0 = 0x5b68a0; r.field4 = random() < 0.4 ? -1 : int(0, 100); r.field8 = int(0, 5); r.fieldc = pick([0, 100, 50]); r.flag10 = pick([1, 2]); r.flag12 = pick([0, 0, 1]); r.field14 = random() < 0.15 ? int(-3, 3) : 0; r.field18 = 60; r.field1c = int(0, 50); }
  const embedded = random() < 0.25, mutateAt = random() < 0.5 ? int(1, 14) : -1, oddAt = random() < 0.3 ? int(1, 60) : -1, kind = int(0, 5);
  let calls = 0, adjectives = 0, attitudes = null;const frames = [];
  const world = { ...heap.hostServices, global66acf8: null,
    allocateNativePetConstruction(n) { const p = alloc(n); if (n === 0x520) attitudes = p; return p; },
    getNativePersonalityPreferredTargetStackBytes: n => { const b = new Uint8Array(n).fill(0xa5); arrays.push(b); return b; },
    getNativeSpriteAttitudesStackBytes: n => { const b = new Uint8Array(n).fill(0xa5); arrays.push(b); frames.push(b); return b; },
    getNativePersonalityWillingnessStackBytes: n => { const b = new Uint8Array(n).fill(0xa5); arrays.push(b); return b; },
    resolveReferenceLinkHead: t => heads.get(t), nextUnixTime: () => { log.push('time'); return 123; }, nextMilliseconds: () => { log.push('ms'); return 170000; },
    uuidEqual: (a, b) => { log.push(['uuid', hash(b)]); mutate(); return Number(a.every((v, i) => v === b[i])); },
    invokeUnknownNativeGoalTargetTypes(actor, table, slot) { log.push(['unknown', slot, actors.indexOf(actor)]); if (table === late && random() < 0.5) { log.push('register late'); registerNativeUtilitySpriteSubclass(late); } mutate(); return slot === 0x188 ? actor.execution.field3692 : 0; },
    invokeUnknownNativePetCandidateActorVirtual(actor, table, slot, index) { log.push(['adjective', slot, index]); return odd(index === 0 ? 6 : 1); },
    castNativePreferredTargetToAlpo(target) { log.push(['cast', actors.indexOf(target)]); mutate(); return target; },
  };
  // An adjective callback may answer a non-number, change the frame or the
  // attitudes pointer, or free the attitudes.
  function odd(value) {
    if (++adjectives !== oddAt) return value;
    log.push(['odd', kind]);
    if (kind === 0) return null;
    if (kind === 1) return { valueOf() { log.push('valueOf'); return 2; } };
    if (kind === 2) return '3';
    const frame = frames.at(-1);
    if (kind === 3 && frame) { for (const o of [4, 36, 68]) frame[o + 18] = 0; new DataView(frame.buffer).setInt32(4 + 20, 7, true); new DataView(frame.buffer).setInt32(36 + 20, 7, true); new DataView(frame.buffer).setInt32(68 + 20, 7, true); return value; }
    if (kind === 4 && attitudes) { heap.hostServices.freeNativePetConstruction(attitudes); attitudes = null; return value; }
    return value;
  }
  function mutate() {
    if (++calls !== mutateAt) return;
    log.push('mutate');
    const r = random();
    if (r < 0.2) { heap.writePointer(manager, 12, spareRows); return; }
    if (r < 0.3) { log.push('free rows'); heap.hostServices.freeNativePetConstruction(heap.readPointer(manager, 12)); return; }
    if (r < 0.45) { log.push('register'); registerNativeUtilitySpriteSubclass(late); return; }
    if (embedded) world.global66a85c = { field0: other, field4: int(0, count + 2) };
    else if (random() < 0.5) world.global66a85c = other; else world.global66a860 = int(0, count);
  }
  if (embedded) world.global66a85c = { field0: registry, field4: count }; else { world.global66a85c = registry; world.global66a860 = count; }
  if (random() < 0.25) world.invokeNativePersonalityGoalTargetVirtual = (t, table, slot, index) => {
    log.push(['hook', slot]); if (slot === 0x188) { mutate(); return t.execution.field3692; } if (slot === 0x26c) return 0; if (slot === 0x18c) return odd(index === 0 ? 6 : index === 2 ? 1 : index < 12 ? -1 : index % 5); throw Error('slot');
  };
  let result;
  try { result = M.TARGET.createNativePersonalityPreferredTarget(world).find(personality, 6); } catch (error) { result = 'error ' + error.message; }
  return [typeof result === 'string' ? result : result === null ? null : actors.indexOf(result), JSON.stringify(log), heap.stackDiagnostics().frames, arrays.map(hash).join(',')];
}
const NEW = { TARGET: NEW_TARGET }, OLD = { TARGET: OLD_TARGET };

test('preferred target, sprite attitudes, willingness and lookup match the former code over seeded cases', () => {
  let found = 0, odd = 0, errors = 0, uuid = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = findRun(OLD, seed), after = findRun(NEW, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (typeof before[0] === 'number' && before[0] >= 0) found++;
    if (before[1].includes('"odd"')) odd++;
    if (String(before[0]).startsWith('error')) errors++;
    if (before[1].includes('"uuid"')) uuid++;
  }
  assert.ok(found > 150 && odd > 100 && uuid > 300, `coverage found ${found}, odd ${odd}, errors ${errors}, uuid ${uuid}`);
});

// Sprite attitudes and the relationship lookup directly, with a target whose
// adjectives come from a hook, and storage that is not a heap base allocation.
function attitudesRun(SCORING, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const arrays = [], heap = createNativeRuntimeMemory({ allocateBytes: n => { const b = new Uint8Array(n).fill(int(0, 255)); arrays.push(b); return b; } }), log = [];
  const target = createNativeActorStorage(heap, heap.hostServices.allocateNativePetConstruction(0x4be4), 'pet'); target.execution.field0 = { address: 0x5b7e28 };
  const frame = heap.registerStackStorage(new Uint8Array(64)), views = createNativeHeapRecordViews(heap, frame); views.pointers.add(4); views.pointers.add(28);
  const destination = views.record(0, 16), reference = views.record(16, 16); reference.fieldc = target;
  let virtuals = 0; const swapAt = random() < 0.25 ? int(1, 60) : -1;
  const small = random() < 0.1, other = random() < 0.1 ? createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) }) : null;
  const world = {
    allocateNativePetConstruction(n) { log.push(['alloc', n]); if (other) return other.hostServices.allocateNativePetConstruction(n); return heap.hostServices.allocateNativePetConstruction(small ? 0x500 : n); },
    freeNativePetConstruction(p) { log.push('free'); heap.hostServices.freeNativePetConstruction(p); },
    getNativeSpriteAttitudesStackBytes: n => { const b = new Uint8Array(n).fill(0x77); arrays.push(b); return b; },
    nextMilliseconds: () => { log.push('ms'); return int(0, 1e6); },
    invokeNativeGoalAttitudeDestructor: (r, table) => log.push(['dtor', table]),
    invokeNativePersonalityGoalTargetVirtual(actor, table, slot, index) { log.push(['v', slot, index]); if (swapAt === ++virtuals) { log.push('swap'); destination.field4 = heap.hostServices.allocateNativePetConstruction(0x520); } return random() < 0.02 ? pick([null, '2', 1.5, { valueOf: () => 3 }]) : pick([-1, -1, 0, 1, 2, 5, 31, index & 3]); },
  };
  const scoring = SCORING.createNativePersonalityGoalScoring(world), out = [];
  try { scoring.spriteAttitudes(destination, reference); out.push('built', destination.field8); scoring.destroyAttitudes(destination); out.push('destroyed'); } catch (error) { out.push('error ' + error.message); }
  return [out, JSON.stringify(log), arrays.map(hash).join(','), hash(frame)];
}

test('sprite attitudes match the former stores for seeded adjective answers and allocations', () => {
  let errors = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const before = attitudesRun(OLD_SCORING, seed), after = attitudesRun(NEW_SCORING, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (String(before[0].at(-1)).startsWith('error')) errors++;
  }
  assert.ok(errors > 20 && errors < 400, `errors ${errors}`);
});

// The filter dispatch reads the descriptor table's address once; every slot 0xc
// table still reaches the same filter (or the same failure).
const FILTER_ADDRESSES = [0x54b9a0, 0x5be4e8, 0x5be8a8, 0x5bea24, 0x5be40c, 0x5be3e4, 0x5be394, 0x5be358, 0x5be330, 0x5be31c, 0x5be2f4, 0x5be2a4, 0x5be290, 0x5be27c,
  0x5be22c, 0x5be218, 0x5be204, 0x5be470, 0x5be4c0, 0x5be4d4, 0x5be510, 0x5be4fc, 0x5be538, 0x5be560, 0x5be614, 0x5be59c, 0x5be628, 0x5be664, 0x5be678, 0x5be6a0,
  0x5be6b4, 0x5be6c8, 0x5be704, 0x5be740, 0x5be754, 0x5be77c, 0x5be790, 0x5be7a4, 0x5be7e0, 0x5be7f4, 0x5be808, 0x5be830, 0x5be858, 0x5be880, 0x5be894, 0x5be8e4,
  0x5be8f8, 0x5be920, 0x5be95c, 0x5be970, 0x5be9ac, 0x5be984, 0x5be998, 0x5be9c0, 0x5be9e8, 0x5be9fc, 0x5bea10, 0x123456];
function filterRun(FILTERS, address, slot, getter) {
  const log = [], world = new Proxy({}, { get(target, name) { if (typeof name === 'string') log.push(name); if (name === 'invokeUnknownNativeGoalCandidateDescriptorVirtual') return (d, t, s) => `unknown ${s}`; return undefined; }, has: () => false });
  let reads = 0;
  const table = getter ? { get address() { reads++; return address; } } : { address };
  let result;
  try { result = FILTERS.createNativeGoalCandidateFilters(world).invoke({ field20: 1 }, table, slot, null, [0, 30]); } catch (error) { result = 'error ' + error.constructor.name + ' ' + error.message; }
  return [result, log.slice(0, 12).join(','), getter ? reads > 0 : null];
}

test('goal candidate filter dispatch reaches the same filter for every table address', () => {
  for (const address of FILTER_ADDRESSES) for (const slot of [0xc, 0x10]) {
    const before = filterRun(OLD_FILTERS, address, slot, false), after = filterRun(NEW_FILTERS, address, slot, false);
    assert.deepEqual(after, before, `0x${address.toString(16)} slot ${slot}`);
    assert.deepEqual(filterRun(NEW_FILTERS, address, slot, true).slice(0, 2), filterRun(OLD_FILTERS, address, slot, true).slice(0, 2));
  }
  for (const table of [null, undefined, 0]) assert.deepEqual(filterRun(NEW_FILTERS, table, 0xc, false), filterRun(OLD_FILTERS, table, 0xc, false));
});

// Willingness adjustment (5318a0) over seeded identity and category rows;
// uuidEqual may replace or free the identity rows part way through the search.
function adjustRun(WILLING, seed) {
  const random = rng(seed), int = (low, high) => low + Math.floor(random() * (high - low + 1)), pick = list => list[Math.floor(random() * list.length)];
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(new ArrayBuffer(n + 8), 4, n) }), alloc = heap.hostServices.allocateNativePetConstruction, log = [];
  const view = raw => new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const target = createNativeActorStorage(heap, alloc(0x4be4), 'pet'); target.execution.field0 = { address: 0x5b7e28 };
  const guid = heap.bytes(target.execution).subarray(0x39b4, 0x39c4); for (let k = 0; k < 16; k++) guid[k] = random() < 0.98 ? 0 : 1;
  const count = int(0, 6), identities = () => {
    const rows = alloc(Math.max(36, count * 36 - (random() < 0.1 ? 36 : 0))), d = view(rows);
    for (let i = 0; i < count && i * 36 + 36 <= rows.length; i++) {
      const indices = alloc(8); new Int32Array(indices.buffer, indices.byteOffset, 2).set([int(0, 2), int(0, 2)]);
      heap.writePointer(rows, i * 36 + 4, indices); d.setInt32(i * 36 + 8, int(0, 2), true);
      for (let k = 16; k < 32; k++) rows[i * 36 + k] = random() < 0.98 ? 0 : 1; d.setUint16(i * 36 + 32, int(40, 43), true);
    }
    return rows;
  };
  const manager = alloc(56), rows = identities(), spare = identities(), categories = alloc(60), values = alloc(12), times = alloc(12), m = view(manager);
  heap.writePointer(manager, 12, rows); m.setInt32(16, count, true); heap.writePointer(manager, 24, categories); m.setInt32(28, int(0, 3), true); heap.writePointer(manager, 36, values); heap.writePointer(manager, 48, times);
  for (let i = 0; i < 3; i++) { const c = alloc(8); new Int32Array(c.buffer, c.byteOffset, 2).set([int(0, 2), int(0, 2)]); heap.writePointer(categories, i * 20 + 4, c); view(categories).setInt32(i * 20 + 8, int(0, 2), true); view(categories).setUint16(i * 20 + 16, int(1, 3), true); }
  new Int32Array(values.buffer, values.byteOffset, 3).set([int(-50, 50), int(-50, 50), int(-50, 50)]); new Int32Array(times.buffer, times.byteOffset, 3).set([int(0, 99), int(0, 99), int(0, 99)]);
  const mutateAt = random() < 0.4 ? int(1, 5) : -1; let calls = 0;
  const world = { global66acf8: null,
    getNativeGoalRegistry: () => ({ field4: 3, field0: [{ field28: 1 }, { field28: 2 }, { field28: 3 }] }),
    invokeNativeWillingnessTargetVirtual(t, table, slot) { log.push(['v', slot]); return slot === 0x26c ? pick([0, 1, 1]) : int(40, 43); },
    uuidEqual(a, b) { log.push(['uuid', hash(b)]); if (++calls === mutateAt) { if (random() < 0.5) { log.push('swap'); heap.writePointer(manager, 12, spare); } else { log.push('free'); heap.hostServices.freeNativePetConstruction(heap.readPointer(manager, 12)); } } return Number(a.every((v, i) => v === b[i])); },
  };
  const token = { field4: int(-1, 2), field14: random() < 0.1 ? null : target }, time = { field0: 0 };
  let result;
  try { result = WILLING.createNativePersonalityWillingness(world).adjustment(manager, token, time); } catch (error) { result = 'error ' + error.message; }
  return [result, time.field0, JSON.stringify(log)];
}

test('willingness adjustment matches the former identity search for seeded rows', () => {
  let found = 0, mutated = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const before = adjustRun(OLD_WILLING, seed), after = adjustRun(NEW_WILLING, seed);
    assert.deepEqual(after, before, `seed ${seed}`);
    if (typeof before[0] === 'number' && before[0] !== 0) found++;
    if (/swap|free/.test(before[2])) mutated++;
  }
  assert.ok(found > 40 && mutated > 100, `coverage found ${found}, mutated ${mutated}`);
});

test('nativeGenomeValueAt makes a record with the unsigned +1c of nativeGenomeValues', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n).fill(0xff) }), raw = heap.hostServices.allocateNativePetConstruction(64);
  nativeGenomeValueAt(raw, 32, 0); assert.equal(nativeGenomeValues(raw, 32)[0].field1c, 0xffffffff);
  nativeGenomeValues(raw, 32)[1]; assert.equal(nativeGenomeValueAt(raw, 32, 1).field1c, 0xffffffff);
});
