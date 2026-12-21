import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeFootprintTable,NATIVE_FOOTPRINT_TABLES} from './native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {isNativeAdoptionBackgroundTable} from './native-adoption-background-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import { isNativeAdoptionSpriteTable } from "./native-adoption-sprite-construction.js";
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { createNativeScriptStorage } from "./native-script-storage.js";
import { isNativeDirectCandidate, nativeActorPointers } from "./native-actor-storage.js";
import { canBorrowNativeSnapshot, nativeActorCollector, nativeRuntimeMemoryFor, nativeRuntimePointerWordsAreDirect, nativeRuntimePointerSlots } from "../shared/native-runtime-memory.js";
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import { nativeEditorOutlineKind } from './native-editor-outline.js';

// GetUniqueID 4ac930..4aca53: snapshot screened actor pointers, then repeatedly
// scan live WORD IDs and the reserved LoadInfo records. This is not a GUID.
// Reached snapshot specialization: 4c9720 with flag0 and 5a79b8 predicate
// (fieldc=0, +14 -> 40d200 true), including native reserve/copy/free ordering.
// Services are synchronous, actor-first except shared allocation/free:
// getAlpoInitializationRegistry() -> live {actors,count,minimumId};
// getReservedAlpoInitializationIds() -> live {entries,count}; entries contain
// field0 WORD IDs (native 0x430-stride records). Reserved count is captured once;
// its backing is reloaded each pass. Actor IDs remain live through the snapshot.
// isAlpoRegistryActorUnavailable(target) -> byte/bool: unknown +68 virtual only.
// Known Alpo/Character/Pet/Utility +68 -> 420c90 reads execution.flag1c8.
// allocateNativePetConstruction(bytes), freeNativePetConstruction(allocation).
// Snapshot/registry pointers may use shared-heap bytes or existing pointer Arrays.
// Zero-byte calls are retained and freed even for an empty registry. Native
// snapshot exceptions unwind the live vector; host service diagnostics retain it. A full WORD namespace raises explicitly
// instead of reproducing the native infinite loop.
const fail = name => { throw new Error(`Native Alpo ID allocation requires ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
  if (!Number.isInteger(value) || value < low || value > high) fail(name);
  return value;
};
const word = value => integer(value, "WORD ID", -32768, 65535) & 65535;
const slot = (array, index) => {
  if (!Array.isArray(array) || index < 0 || index >= array.length) fail("allocated pointer/record backing");
  return index;
};
const bound = index => {
  if (index >= 1048576) fail("bounded registry walk");
};
// Slot i of nativeActorPointers(value), checked as slot() does. When the heap's
// byte and pointer methods are its own, heap storage is read and written with
// readPointer/writePointer after pointerWordCount, which performs pointerWords'
// checks, instead of building an accessor array for every new snapshot.
const directMemory = value => {
  if (Array.isArray(value)) return null;
  const memory = nativeRuntimeMemoryFor(value);
  return memory && nativeRuntimePointerWordsAreDirect(memory) ? memory : null;
};
const directSlot = (memory, value, index) => {
  if (index < 0 || index >= memory.pointerWordCount(value)) fail("allocated pointer/record backing");
  return index * 4;
};
// Footstep pass: nativeRuntimePointerSlots(storage) for a live base
// allocation, or for the heap's own pointerWords(storage) array of the same
// length (the Oberon registry's actors). That array's index accessors are
// fixed (non-configurable) and read the heap's readPointer(storage, i * 4),
// so once it is the heap's cached array its reads are the slots' reads.
// Null otherwise; callers keep the checked path and its failures. Slots are
// valid only until other code runs, so each read obtains them again.
const ownPointerArrays = new WeakSet();
const fastSlots = value => {
  if (!Array.isArray(value)) return nativeRuntimePointerSlots(value);
  const storage = value.backing, slots = nativeRuntimePointerSlots(storage);
  if (!slots || value.length !== slots.count) return null;
  if (!ownPointerArrays.has(value)) {
    if (slots.memory.pointerWords(storage) !== value) return null;
    ownPointerArrays.add(value);
  }
  return slots;
};
const fastSlot = (slots, index) => {
  if (index < 0 || index >= slots.count) fail("allocated pointer/record backing");
  return index * 4;
};
// The snapshot's captured source value, read after allocation as before:
// through fresh slots when they still hold, else by the captured choice.
const loadSource = (value, captured, memory, array, index) => {
  const now = captured && fastSlots(value);
  if (now) return now.read(index * 4);
  return memory ? memory.readPointer(value, index * 4) : array[index];
};
const readSlot = (value, index) => {
  const slots = fastSlots(value);
  if (slots) return slots.read(fastSlot(slots, index));
  const memory = directMemory(value);
  if (memory) return memory.readPointer(value, directSlot(memory, value, index));
  const array = nativeActorPointers(value);
  return array[slot(array, index)];
};

export function createNativeAlpoIdAllocation(actor, world) {
  let storage;
  const invoke = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const call = (name, ...args) => invoke(name, actor, ...args);
  const allocate = bytes => {
    const value = invoke("allocateNativePetConstruction", bytes);
    if (value !== null && (!value || typeof value !== "object")) fail("allocation or null");
    return value;
  };
  // A known predicate reads the actor's flag1c8. A callback leaves no
  // reusable screening record and invalidates the registry slots.
  let screened = null;
  function unavailable(target) {
    screened = null;
    const state = record(record(target, "registered actor").execution, "registered actor.execution");
    let value;
    if (world?.isAlpoRegistryActorUnavailable !== undefined) {
      value = call("isAlpoRegistryActorUnavailable", target);
    } else {
      const table = state.field0; //4c935c captures the receiver vtable once
      // Each footstep builds another snapshot. Match the fixed footprint
      // table before the registry queries, keeping the editor subclass
      // and the live availability byte on their ordinary paths.
      if (table === NATIVE_FOOTPRINT_TABLES.root ||
          nativeWeatherParticleKind(table) || nativeFamilyRoomToyKind(table) || isNativeBreedVtable(table) || isNativeEnchantedBoxTable(table) || (nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table)) || isNativeFootprintTable(table) || table===NATIVE_MOUSE_SPRITE_TABLES.root || isNativeCaseTable(table) || nativeFamilyRoomBackgroundKind(table) || isNativeLairTable(table) || table===NATIVE_CURSOR_TABLES.root || table===NATIVE_HART_TABLES.root || table===NATIVE_BANNER_SPRITE_TABLES.root || (nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)) || nativeAdoptionBallKind(table) || isNativeBreedVtable(table) || (isNativeAdoptionBackgroundTable(table)||nativeWeatherSpriteKind(table)||nativeWeatherParticleKind(table)) || isNativeAdoptionSpriteTable(table) || ([0x5b5510, 0x5b7648, 0x5b7e28, 0x5bbe20, 0x5b9e98, 0x5bad18].includes(table?.address)||isNativeUtilitySpriteSubclass(table)) || nativeEditorOutlineKind(table)) { // Editor.env outlines import 4883 too
        value = state.flag1c8; screened = state;
      } else value = call("isAlpoRegistryActorUnavailable", target);
    }
    return typeof value === "boolean" ? value : (integer(value, "unavailable byte", 0, 255) !== 0);
  }
  function snapshot() {
    let backing = allocate(0), count = 0, capacity = 0;
    try {
    let backingRead = false, backingSlots = null;
    const registry = record(call("getAlpoInitializationRegistry"), "actor registry");
    function reserve(next) {
      const old = backing;
      capacity = next;
      backing = allocate((next * 4) >>> 0);
      const to = directMemory(backing), from = directMemory(old);
      // Both snapshots are heap storage holding count words: zero then copy.
      if (to && from && count <= 1048576 && count <= to.pointerWordCount(backing) && count <= from.pointerWordCount(old)) {
        for (let i = 0; i < count; i++) to.writePointer(backing, i * 4, 0);
        for (let i = 0; i < count; i++) to.writePointer(backing, i * 4, from.readPointer(old, i * 4));
        if (old !== null) invoke("freeNativePetConstruction", old);
        return;
      }
      const destinationWords = nativeActorPointers(backing);
      if (count > 0) {
        storage ??= createNativeScriptStorage(actor, world);
        storage.zeroWords(destinationWords, count);
      }
      for (let i = 0; i < count; i++) {
        bound(i);
        const destination = nativeActorPointers(backing), source = nativeActorPointers(old);
        destination[slot(destination, i)] = source[slot(source, i)];
      }
      if (old !== null) invoke("freeNativePetConstruction", old);
    }
    const initial = integer(registry.count, "registry count");
    if (initial === 0) return { backing, count };
    if (initial > capacity) reserve(initial);
    // The live count and array are re-read at each step, as 4c9720 does. A
    // step that only reads fields cannot change them, so the values read
    // before it stand until a callback or an allocation runs.
    // Footprint pass: fastSlots(array) and nativeRuntimePointerSlots(backing)
    // are kept while no code that could change them has run (until stale or
    // a reserve); within that stretch every call would return the same.
    let liveCount = null, liveActors, actorsRead = false, slotsRead = false, liveSlots = null, collect;
    const registryCount = () => liveCount ??= integer(registry.count, "registry count");
    const registryActors = () => { if (!actorsRead) { liveActors = registry.actors; actorsRead = true; } return liveActors; };
    const registrySlots = () => { const value = registryActors(); if (!slotsRead) { liveSlots = fastSlots(value); slotsRead = true; } return liveSlots; };
    const stale = () => { liveCount = null; actorsRead = false; slotsRead = false; backingRead = false; collect = undefined; };
    for (let i = 0; i < registryCount(); i++) {
      bound(i);
      const registrySlot = registrySlots();
      const target = registrySlot ? registrySlot.read(fastSlot(registrySlot, i)) : readSlot(registryActors(), i);
      if (target === null || target === 0) continue;
      const skip = unavailable(target);
      if (!screened) stale();
      // A skipped or non-direct actor can replace the registry reader
      // from its availability getter. Recheck it on the next append.
      if (skip) { collect = undefined; continue; }
      // The predicate may replace the live array. Capture the post-predicate
      // source slot before reserve; its value is loaded after allocation.
      const sourceSlots = registrySlots(), sourceValue = liveActors;
      // After the first ordinary append, copy an unchanged actor token into
      // the private snapshot. The screen reads its table and predicate from
      // the same execution record. IDs and pointer liveness stay deferred
      // until after the reserved-ID callback.
      if (screened && sourceSlots && count > 0 && i < capacity) {
        if (collect === undefined) {
          const source = Array.isArray(sourceValue) ? sourceValue.backing : sourceValue;
          collect = canBorrowNativeSnapshot(sourceSlots.memory, world)
            ? nativeActorCollector(backing, source, capacity, screened, screened, isNativeDirectCandidate) : null;
        }
        if (collect) {
          if (collect(i, count, target)) { count++; continue; }
          collect = undefined;
        }
      }
      let sourceMemory, source, index;
      // The fast slots make the checks and choices below: a non-array is
      // its heap's direct storage, an array is its own pointer array.
      if (sourceSlots) {
        index = fastSlot(sourceSlots, i) / 4;
        if (Array.isArray(sourceValue)) { sourceMemory = null; source = sourceValue; } else sourceMemory = sourceSlots.memory;
      } else if ((sourceMemory = directMemory(sourceValue))) index = directSlot(sourceMemory, sourceValue, i) / 4;
      else { source = nativeActorPointers(sourceValue); index = slot(source, i); }
      let reserved = false;
      if (count + 1 > capacity) { reserve(Math.max((count + 1) | 0, 1, (capacity * 2) | 0)); stale(); reserved = true; }
      count = (count + 1) | 0;
      if (!backingRead) { backingSlots = nativeRuntimePointerSlots(backing); backingRead = true; }
      const slots = backingSlots;
      if (slots) {
        const out = fastSlot(slots, count - 1);
        slots.write(out, 0);
        // Without a reserve nothing ran since sourceSlots, so fastSlots(sourceValue) is sourceSlots.
        if (sourceSlots && !reserved) slots.write(out, sourceSlots.read(index * 4));
        else slots.memory.writePointer(backing, out, loadSource(sourceValue, sourceSlots, sourceMemory, source, index));
        continue;
      }
      const memory = directMemory(backing);
      if (memory) {
        const out = directSlot(memory, backing, count - 1);
        memory.writePointer(backing, out, 0);
        memory.writePointer(backing, out, loadSource(sourceValue, sourceSlots, sourceMemory, source, index));
        continue;
      }
      const destination = nativeActorPointers(backing), out = slot(destination, count - 1);
      destination[out] = 0;
      destination[out] = loadSource(sourceValue, sourceSlots, sourceMemory, source, index);
    }
    return { backing, count };
    } catch (error) {
      // GetUniqueID's EH state1 unwinds Match, then vector state0 (482160).
      // A reserve failure retains the old pointer until PetzNew returns.
      // Host diagnostics retain the reached owner for inspection.
      if (Number.isInteger(error?.nativeCode) && backing !== null) {
        invoke("freeNativePetConstruction", backing); backing = null;
      }
      throw error;
    } finally {
      screened = null;
    }
  }
  function getUniqueId(start) {
    const { backing, count } = snapshot();
    const reserved = record(call("getReservedAlpoInitializationIds"), "reserved ID registry");
    const reservedCount = integer(reserved.count, "reserved ID count");
    let candidate = integer(start, "start DWORD", -0x80000000, 0xffffffff) | 0, increments = 0;
    const advance = () => {
      candidate = (candidate + 1) | 0;
      if (++increments === 65536) fail("a free WORD ID (namespace exhausted)");
    };
    // Earlier ID getters can mutate later actors. Materialize IDs in original
    // pointer order, retaining each observation for subsequent comparisons.
    // With no reserved callbacks, at most count occupied WORDs can form a
    // consecutive run from start. Values beyond that window cannot be reached.
    const inactive=world.nativeInactiveRoomIds;
    const snapshotOnly = reservedCount <= 0 && !inactive?.size, firstWord = candidate & 65535;
    const windowSize = Math.min(count, 65536);
    let occupied = null, firstBits = 0, changed, firstPass = true, ids = null;
    do {
      changed = false;
      if (firstPass) {
        firstPass=false;
        if (!snapshotOnly) ids = new Array(count);
        // Footprint pass: only record fields are read in this loop, so the
        // snapshot's slots stay as fastSlots(backing) returned them.
        const scan = count > 0 ? fastSlots(backing) : null;
        for (let i = 0; i < count; i++) {
          bound(i);
          const target = record(scan ? scan.read(fastSlot(scan, i)) : readSlot(backing, i), "snapshot actor");
          const id = word(record(target.execution, "snapshot actor.execution").field3694);
          if (snapshotOnly) {
            const distance = (id - firstWord) & 65535;
            if (distance < windowSize) {
              if (windowSize > 32) {
                occupied ??= new Uint32Array(Math.ceil(windowSize / 32));
                occupied[distance >>> 5] |= 1 << (distance & 31);
              } else firstBits |= 1 << distance;
            }
          } else ids[i] = id;
          if ((candidate & 65535) === id) {
            advance(); changed = true;
          }
        }
      } else if (snapshotOnly) {
        // All live getters ran in the original order on the first pass.
        while (increments < windowSize) {
          const bits = occupied ? occupied[increments >>> 5] : firstBits;
          if (!(bits & (1 << (increments & 31)))) break;
          advance();
        }
      } else {
        for (let i = 0; i < count; i++) {
          bound(i);
          if ((candidate & 65535) === ids[i]) {
            advance(); changed = true;
          }
        }
      }
      if (reservedCount > 0) {
        const entries = reserved.entries;
        for (let i = 0; i < reservedCount; i++) {
          bound(i);
          if ((candidate & 65535) === word(record(entries[slot(entries, i)], "reserved record").field0)) {
            advance(); changed = true;
          }
        }
      }
      if(inactive?.has(candidate&65535)){advance();changed=true;}
    } while (changed);
    if (backing !== null) invoke("freeNativePetConstruction", backing);
    return (candidate << 16) >> 16;
  }
  return { getUniqueId };
}
