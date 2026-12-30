import {hiddenWallDecoration} from './native-wall-decorations.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import { createNativeSceneMembership } from './native-scene-membership.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor, readNativeRuntimePointerWord, tryWriteNativeRuntimePointerWord } from '../shared/native-runtime-memory.js';
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';

// Collect4cf460 ->4c0c90 flags0/2; predicate4c9350 + virtual14=40d200.
// Recursive flags2 uses the recovered shared Host traversal.
export const NATIVE_WORLD_OUTPUT_PREDICATE = Object.freeze({ address: 0x5a79b8 });
const HEAD_BASE = Object.freeze({ address: 0x5a76d0 });
const nil = value => value === null || value === 0;
const fail = name => { throw new Error(`Native world frame output requires ${name}.`); };
const outputs = new WeakMap();
export function nativeWorldFrameOutputVector(manager) {
  const memory = nativeRuntimeMemoryFor(manager);
  if (!memory) return manager.field58; // explicit legacy trace receiver
  if (!outputs.has(manager)) {
    const views = createNativeHeapRecordViews(memory, memory.owner(manager));
    views.pointers.add(0x58); outputs.set(manager, views.record(0x58, 12));
  }
  return outputs.get(manager);
}
export function createNativeWorldFrameOutput(world) {
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args); if (value?.then) fail(`synchronous ${name}`); return value;
  };
  const allocate = size => {
    const value = call('allocateNativePetConstruction', Math.max(size >>> 0, 1));
    if (nil(value)) { call('reportNativeWorldFrameOutputAllocationFailure', size >>> 0); fail('non-returning PetzNew failure'); }
    const heap = nativeRuntimeMemoryFor(value); if (!heap) fail('shared heap allocation'); heap.bytes(value).fill(0); return value;
  };
  const release = value => { if (!nil(value)) call('freeNativePetConstruction', value); };
  const checkedSlot = (array, index) => {
    if (!Array.isArray(array) || index < 0 || index >= array.length) fail('reached vector slot'); return array[index];
  };
  const at = (value, index) => {
    const memory = nativeRuntimeMemoryFor(value);
    return memory ? readNativeRuntimePointerWord(memory, memory.pointerWords, value, index, checkedSlot) : checkedSlot(value, index);
  };
  const set = (value, index, item) => {
    const memory = nativeRuntimeMemoryFor(value), pointerWords = memory?.pointerWords;
    if (memory && tryWriteNativeRuntimePointerWord(memory, pointerWords, value, index, item)) return;
    const array = memory ? Reflect.apply(pointerWords, memory, [value]) ?? value : value;
    if (!Array.isArray(array) || index < 0 || index >= array.length) fail('reached vector slot'); array[index] = item;
  };
  // Reuse traversal primitives with the original PetzNew allocator while
  // every other callback remains live and retains this=the owning world.
  let adapter, scenes;
  const traversalWorld = () => adapter ??= new Proxy(world, { get(target, name) {
    if (name === 'allocateNativePetConstruction') return allocate;
    const value = Reflect.get(target, name, target); return typeof value === 'function' ? value.bind(world) : value;
  } });
  const membership = () => scenes ??= createNativeSceneMembership(traversalWorld());
  function invoke(predicate, capturedTable, slot, ...args) {
    if (capturedTable !== NATIVE_WORLD_OUTPUT_PREDICATE) return call('invokeNativeWorldScenePredicate', predicate, capturedTable, slot, ...args);
    if (slot === 0) return createNativeReferenceLink(world).detach(predicate);
    if (slot === 0x14) return true;
    if (slot !== 0xc) return call('invokeNativeWorldScenePredicate', predicate, capturedTable, slot, ...args);
    const actor = args[0], dormancy = world.nativeWeatherDormancy;
    // Port addition (Fast weather): a weather particle's +68 (parked or falling) is its byte +1c8.
    if (dormancy !== undefined && world.isNativeSceneActorUnavailable === undefined && dormancy.particle(actor)) { if (dormancy.unavailableByte(actor)) return null; }
    else if (nil(actor) || membership().isActorUnavailable(actor)) return null;
    const inverse = predicate.fieldc === 2;
    const accepted = invoke(predicate, predicate.field0, 0x14, actor, 0);
    return (inverse ? !(Number(accepted) & 255) : Boolean(Number(accepted) & 255)) ? actor : null;
  }
  // parked (port addition, Fast weather): collect leaves out a parked weather
  // particle, which draws nothing and whose AfterDraw changes only its counter
  // (native-weather-dormancy.js); the predicate reads nothing else.
  function enumerate(scene, vector, predicate, flags = 0, parked = null) {
    if (!Number.isInteger(flags)) fail('enumeration flags DWORD');
    if (flags & 0x10) { flags ^= 0x10; vector.field4 = 0; }
    if (flags === 2) return createNativeSceneCandidateQuery(traversalWorld()).enumerate(scene, vector, predicate, flags, null, invoke);
    if (flags !== 0) fail('recovered flags0/2 enumeration');
    const nativeOutput = { predicate, table: NATIVE_WORLD_OUTPUT_PREDICATE, parked };
    if (parked !== null) return membership().enumerateFlat(scene, vector, actor => parked(actor) ? null : invoke(predicate, predicate.field0, 0xc, actor), nativeOutput);
    return membership().enumerateFlat(scene, vector, actor => invoke(predicate, predicate.field0, 0xc, actor), nativeOutput);
  }
  function reserve(vector, capacity) {
    const previous = vector.field0; vector.field8 = capacity;
    const allocation = allocate(Math.imul(capacity, 4)), zeroCount = vector.field4;
    vector.field0 = allocation;
    for (let i = 0; i < zeroCount; i++) set(allocation, i, null);
    const count = vector.field4, destination = vector.field0;
    for (let i = 0; i < count; i++) set(destination, i, at(previous, i));
    release(previous);
  }
  function retire(predicate) {
    predicate.field0 = HEAD_BASE;
    while (predicate.field4 !== predicate) {
      const child = predicate.field4; invoke(child, child.field0, 0);
    }
  }
  function constructPredicate(predicate, mode = 0) {
    predicate.field8 = predicate; predicate.field4 = predicate;
    predicate.field0 = NATIVE_WORLD_OUTPUT_PREDICATE; predicate.fieldc = mode;
    return predicate;
  }
  function destroyPredicateBase(predicate) {
    const next = predicate.field4;
    predicate.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    if (next !== predicate) {
      next.field8 = predicate.field8; predicate.field8.field4 = predicate.field4;
      predicate.field8 = predicate; predicate.field4 = predicate;
    }
  }
  function destroyPredicate(predicate) {
    try { retire(predicate); }
    catch (error) {
      if (Number.isInteger(error?.nativeCode)) destroyPredicateBase(predicate);
      throw error;
    }
    destroyPredicateBase(predicate);
  }
  function collect(vector, flags) {
    if (!Number.isInteger(flags)) fail('collection flags DWORD');
    const memory = nativeRuntimeMemoryFor(vector);
    if (!memory) fail('actual output vector storage');
    const scratch = call('getNativeWorldFrameOutputStackBytes', 0x1c);
    const stack = memory.registerStackStorage(scratch), views = createNativeHeapRecordViews(memory, stack);
    for (const offset of [0, 12, 16, 20]) views.pointers.add(offset);
    const temporary = views.record(0, 12), predicate = views.record(12, 16);
    constructPredicate(predicate);
    const scene = world.global66a820;
    temporary.field0 = null; temporary.field4 = 0; temporary.field8 = 0;
    let vectorReady = false, headRetiring = false;
    try {
      temporary.field0 = allocate(0); vectorReady = true;
      if (flags & 0x10) { flags ^= 0x10; vector.field4 = 0; }
      const before = vector.field4;
      const dormancy = world.nativeWeatherDormancy;
      enumerate(scene, temporary, predicate, flags, dormancy === undefined || dormancy.count === 0 ? null : dormancy.parked);
      if (temporary.field4 !== 0) {
        const count = vector.field4, capacity = Math.max((count * 2) | 0, (count + temporary.field4) | 0);
        if (capacity > vector.field8) reserve(vector, capacity);
        for (let i = 0; i < temporary.field4; i++) {
          const actor = at(temporary.field0, i);
          if (hiddenWallDecoration(actor) || actor?.babyzHiddenProxy === true) continue;
          const needed = (vector.field4 + 1) | 0;
          if (needed > vector.field8) reserve(vector, Math.max(needed, 1, (vector.field8 * 2) | 0));
          const index = vector.field4, destination = vector.field0;
          vector.field4 = (index + 1) | 0; set(destination, index, null); set(destination, index, actor);
        }
      }
      const added = (vector.field4 - before) | 0;
      vectorReady = false; release(temporary.field0); temporary.field0 = null;
      headRetiring = true; retire(predicate); memory.releaseStackStorage(stack); return added;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (vectorReady) { release(temporary.field0); temporary.field0 = null; }
        if (!headRetiring) destroyPredicate(predicate);
        else destroyPredicateBase(predicate);
        memory.releaseStackStorage(stack);
      }
      throw error;
    }
  }
  return { collect, enumerate, constructPredicate, destroyPredicate, invokePredicate: invoke,
    hostServices: { collectWorldFrameOutput: collect } };
}
