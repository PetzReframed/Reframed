import {isNativeUtilitySpriteSubclass} from '../../web/petz/native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';
import {isNativeEnchantedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {nativeNurseryPropKind} from '../../web/petz/native-nursery-prop-construction.js';
import {isNativeFootprintTable} from '../../web/petz/native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from '../../web/petz/native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from '../../web/petz/native-family-room-picture-frame.js';
import {isNativeCaseTable} from '../../web/petz/native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from '../../web/petz/native-family-room-background.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {NATIVE_HART_TABLES} from '../../web/petz/native-hart-construction.js';
import {nativeWeatherSpriteKind} from '../../web/petz/native-weather-sprite-construction.js';
import {nativeWeatherParticleKind} from '../../web/petz/native-weather-particles.js';
import {isNativeAdoptionBackgroundTable} from '../../web/petz/native-adoption-background-construction.js';
import {nativeStarterToyKind} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import { isNativeAdoptionSpriteTable } from "../../web/petz/native-adoption-sprite-construction.js";
import { isNativeBreedVtable } from "../../web/petz/native-breed-startup-values.js";
import { createNativeScriptStorage } from "../../web/petz/native-script-storage.js";
import { nativeActorPointers } from "../../web/petz/native-actor-storage.js";
import { nativeRuntimeMemoryFor, nativeRuntimePointerWordsAreDirect, nativeRuntimePointerSlots } from "../../web/shared/native-runtime-memory.js";
import {isNativeKitchenCabinetTable} from '../../web/petz/native-kitchen-cabinet.js';
import { nativeEditorOutlineKind } from '../../web/petz/native-editor-outline.js';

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
  const storage = createNativeScriptStorage(actor, world);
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
  // pure is set when the predicate only read the actor's fields (a known
  // table's flag1c8); a callback leaves it clear.
  let pure = false;
  function unavailable(target) {
    pure = false;
    const state = record(record(target, "registered actor").execution, "registered actor.execution");
    let value;
    if (world?.isAlpoRegistryActorUnavailable !== undefined) {
      value = call("isAlpoRegistryActorUnavailable", target);
    } else {
      const table = state.field0; //4c935c captures the receiver vtable once
      // Every term is total and reads only registries; toys and pets, the
      // usual tables, are tested first without changing the disjunction.
      // Weather particles (hundreds at an Area entry) match two fixed frozen
      // tables, so testing them third skips only reads that cannot be seen.
      if (nativeFamilyRoomToyKind(table) || isNativeBreedVtable(table) || nativeWeatherParticleKind(table) || isNativeEnchantedBoxTable(table) || (nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table)) || isNativeFootprintTable(table) || table===NATIVE_MOUSE_SPRITE_TABLES.root || isNativeCaseTable(table) || nativeFamilyRoomBackgroundKind(table) || isNativeLairTable(table) || table===NATIVE_CURSOR_TABLES.root || table===NATIVE_HART_TABLES.root || table===NATIVE_BANNER_SPRITE_TABLES.root || (nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)) || nativeAdoptionBallKind(table) || isNativeBreedVtable(table) || (isNativeAdoptionBackgroundTable(table)||nativeWeatherSpriteKind(table)||nativeWeatherParticleKind(table)) || isNativeAdoptionSpriteTable(table) || ([0x5b5510, 0x5b7648, 0x5b7e28, 0x5bbe20, 0x5b9e98, 0x5bad18].includes(table?.address)||isNativeUtilitySpriteSubclass(table)) || nativeEditorOutlineKind(table)) { // Editor.env outlines import 4883 too
        value = state.flag1c8; pure = true;
      } else value = call("isAlpoRegistryActorUnavailable", target);
    }
    return typeof value === "boolean" ? value : (integer(value, "unavailable byte", 0, 255) !== 0);
  }
  function snapshot() {
    let backing = allocate(0), count = 0, capacity = 0;
    try {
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
      storage.zeroWords(nativeActorPointers(backing), count);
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
    let liveCount = null, liveActors, actorsRead = false;
    const registryCount = () => liveCount ??= integer(registry.count, "registry count");
    const registryActors = () => { if (!actorsRead) { liveActors = registry.actors; actorsRead = true; } return liveActors; };
    const stale = () => { liveCount = null; actorsRead = false; };
    for (let i = 0; i < registryCount(); i++) {
      bound(i);
      const target = readSlot(registryActors(), i);
      if (target === null || target === 0) continue;
      const skip = unavailable(target);
      if (!pure) stale();
      if (skip) continue;
      // The predicate may replace the live array. Capture the post-predicate
      // source slot before reserve; its value is loaded after allocation.
      const sourceValue = registryActors(), sourceSlots = fastSlots(sourceValue);
      let sourceMemory, source, index;
      // The fast slots make the checks and choices below: a non-array is
      // its heap's direct storage, an array is its own pointer array.
      if (sourceSlots) {
        index = fastSlot(sourceSlots, i) / 4;
        if (Array.isArray(sourceValue)) { sourceMemory = null; source = sourceValue; } else sourceMemory = sourceSlots.memory;
      } else if ((sourceMemory = directMemory(sourceValue))) index = directSlot(sourceMemory, sourceValue, i) / 4;
      else { source = nativeActorPointers(sourceValue); index = slot(source, i); }
      if (count + 1 > capacity) { reserve(Math.max((count + 1) | 0, 1, (capacity * 2) | 0)); stale(); }
      count = (count + 1) | 0;
      const slots = nativeRuntimePointerSlots(backing);
      if (slots) {
        const out = fastSlot(slots, count - 1);
        slots.memory.writePointer(backing, out, 0);
        slots.memory.writePointer(backing, out, loadSource(sourceValue, sourceSlots, sourceMemory, source, index));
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
    // The first pass reads each snapshot actor's ID live. Nothing in this loop
    // writes or calls out, so later passes compare the same IDs from that read.
    let changed, ids = null;
    do {
      changed = false;
      if (ids === null) {
        ids = new Array(count);
        for (let i = 0; i < count; i++) {
          bound(i);
          const target = record(readSlot(backing, i), "snapshot actor");
          const id = ids[i] = word(record(target.execution, "snapshot actor.execution").field3694);
          if ((candidate & 65535) === id) {
            advance(); changed = true;
          }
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
    } while (changed);
    if (backing !== null) invoke("freeNativePetConstruction", backing);
    return (candidate << 16) >> 16;
  }
  return { getUniqueId };
}
