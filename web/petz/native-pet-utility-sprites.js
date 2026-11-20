import { isNativeUtilitySpriteTable, NATIVE_UTILITY_SPRITE_ROOT } from './native-utility-sprite-tables.js';
import { createNativeAlpoConstruction, NATIVE_ALPO_CONSTRUCTION_VTABLES } from "./native-alpo-construction.js";
import { createNativeAlpoInitialization } from "./native-alpo-initialization.js";
import { createNativeAlpoIdAllocation } from "./native-alpo-id-allocation.js";
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from "./native-reference-link.js";
import { NATIVE_PET_CONSTRUCTION_VTABLES } from "./native-pet-construction.js";
import { createNativeSceneMembership } from "./native-scene-membership.js";
import { nativeRuntimeMemoryFor, nativeRuntimePointerSlots } from "../shared/native-runtime-memory.js";
import { createNativeActorStorage } from "./native-actor-storage.js";
import { nativeOberonSceneReferences } from "./native-oberon-construction.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Complete bodies/virtuals/unwind metadata are pinned by the Python evidence.
// 4d0a10 startup; 4ead00 constructor; 4eadf0 initializer; 4c8f70 LoadInfo;
// 4cdca0 registration, including 47b130 translation and 4cdf00 orchestration.
//
// allocateNativePetConstruction(0x3c6c) returns the actual actor owner with
// execution/fudgers/stackReset backing. Other allocations are shared pointer
// Arrays; zero-sized allocation/free calls are retained. No surrogate actor.
// world.global66a810 is the existing manager: field4c/50/54 is the live actor
// vector, field34/38 the scene-reference vector, field4.fieldc current scene.
// getAlpoInitializationRegistry's actors/count MUST alias that same vector.
// getScriptCallbackGlobals(actor) and comparePetLifecycleSceneNames(actor,a,b)
// use the existing shell/CRT-locale contracts. Names in scene/translation
// tables use the existing ANSI-string representation; LoadInfo uses bytes.
// Optional scene overrides, this=world, no pet prefix; recovered defaults:
// removeNativeUtilityFromScene(scene,utility) [4c21c0],
// addNativeUtilityToScene(scene,utility,-1) [4c1fd0],
// collectWorldSpriteOrdinals(manager) [4cda10, existing world-update ABI].
// Unknown initialization vtables require initializeNativeUtilitySprite(
// utility,capturedVtable,loadInfo,-1). No successful virtual placeholders.
// Constructor SEH cleans its virtual head; startup SEH frees its root owner.
// Existing shared base constructors still own their unrecovered member unwind;
// this module does not invent their destructor effects. Host contract errors
// retain completed stores. Only integer nativeCode exceptions enter native EH.
const table = address => Object.freeze({ address });
export const NATIVE_UTILITY_SPRITE_VTABLES = Object.freeze({
  root: NATIVE_UTILITY_SPRITE_ROOT, update: table(0x5bbdec), member364c: table(0x5bbddc), head: table(0x5bbdcc),
});
export const NATIVE_UTILITY_SPRITE_VBTABLE = Object.freeze({ address: 0x5bc100, field0: -0x130, field4: 0x3b30 });
export const NATIVE_UTILITY_UPDATE_VBTABLE = Object.freeze({ address: 0x5bc0f8, field0: -4, field4: 0x82c });
const fail = name => { throw new Error(`Native pet utility sprites require ${name}.`); };
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
  if (!Number.isInteger(value) || value < low || value > high) fail(name);
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const state = actor => record(record(actor, "actor owner").execution, "actor.execution");
const member = (owner, name) => {
  if (owner[name] === undefined) owner[name] = {};
  return record(owner[name], name);
};
const pointers = storage => Array.isArray(storage) ? storage : nativeRuntimeMemoryFor(storage)?.pointerWords(storage) ?? storage;
const slot = (storage, index) => {
  storage = pointers(storage);
  if (!Array.isArray(storage) || index < 0 || index >= storage.length) fail("allocated pointer backing");
  return index;
};
// A live base allocation's slots read as its pointerWords elements do, with
// the same count; other storage and indexes keep the checked path.
const at = (storage, index) => {
  const slots = nativeRuntimePointerSlots(storage);
  if (slots !== null && Number.isInteger(index) && index >= 0 && index < slots.count) return slots.read(index * 4);
  return pointers(storage)[slot(storage, index)];
};
const put = (storage, index, value) => { pointers(storage)[slot(storage, index)] = value; };
const ansi = value => {
  if (value instanceof Uint8Array) {
    let text = "";
    for (const byte of value) { if (byte === 0) return text; text += String.fromCharCode(byte); }
    fail("terminated ANSI scene name backing");
  }
  if (typeof value !== "string") fail("ANSI scene name");
  const result = value.split("\0", 1)[0];
  for (let i = 0; i < result.length; i++) if (result.charCodeAt(i) > 255) fail("ANSI scene byte");
  return result;
};

export function createNativePetUtilitySprites(actor, world) {
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = size => {
    const result = call("allocateNativePetConstruction", size);
    if (result !== null && (!result || typeof result !== "object")) fail("allocation object or null");
    return result;
  };
  const unique = start => world?.getUniqueAlpoInitializationId === undefined
    ? createNativeAlpoIdAllocation(actor, world).getUniqueId(start)
    : call("getUniqueAlpoInitializationId", actor, start);

  function destroyHead(head) {
    head.field0 = NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
    while (head.field4 !== head) {
      const reference = record(head.field4, "intrusive head link");
      if (reference.field0 === NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0 ||
          reference.field0 === NATIVE_ALPO_CONSTRUCTION_VTABLES.spriteReference) links.unlink(reference);
      else call("unlinkReferenceLink", reference, reference.field0);
    }
    head.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE;
    links.detach(head);
  }
  function construct(utility, virtualBaseFlag) {
    integer(virtualBaseFlag, "virtual-base flag DWORD", -0x80000000, 0xffffffff);
    if (utility instanceof Uint8Array && nativeRuntimeMemoryFor(utility)) {
      utility = createNativeActorStorage(nativeRuntimeMemoryFor(utility), utility, "utility");
    }
    const s = state(utility);
    let head;
    if (virtualBaseFlag !== 0) {
      s.field130 = NATIVE_UTILITY_SPRITE_VBTABLE;
      s.field3434 = NATIVE_UTILITY_UPDATE_VBTABLE;
      head = member(s, "field3c60");
      head.field8 = head; head.field4 = head;
      head.field0 = NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
    }
    try {
      createNativeAlpoConstruction(utility, world).construct(0);
      const base = s.field130;
      s.field0 = NATIVE_UTILITY_SPRITE_VTABLES.root;
      record(s.field3430, "constructed update interface").field0 = NATIVE_UTILITY_SPRITE_VTABLES.update;
      record(s.field364c, "constructed secondary interface").field0 = NATIVE_UTILITY_SPRITE_VTABLES.member364c;
      const displacement = integer(record(base, "virtual-base table").field4, "virtual-base displacement");
      record(s[key((displacement + 0x130) | 0)], "constructed virtual head").field0 = NATIVE_UTILITY_SPRITE_VTABLES.head;
      return utility;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode) && head) destroyHead(head);
      throw error;
    }
  }

  // Exact initialized ranges, no invented stack padding. A string crossing
  // its actual destination backing raises after the preceding DWORD copies.
  function copyName(destination, source) {
    if (!Array.isArray(source) && !(source instanceof Uint8Array)) fail("NUL-terminated name bytes");
    let count = 0;
    while (count < source.length && integer(source[count], "name byte", 0, 255) !== 0) count++;
    if (count === source.length) fail("NUL-terminated name bytes");
    count++;
    for (let index = 0; index < count;) {
      const width = index + 4 <= (count & ~3) ? 4 : 1;
      const values = [];
      for (let j = 0; j < width; j++) values.push(integer(source[index + j], "name byte", 0, 255));
      if (index + width > destination.length) fail("LoadInfo name backing (native unchecked copy)");
      for (let j = 0; j < width; j++) destination[index + j] = values[j];
      index += width;
    }
  }
  function loadInfo(id, name) {
    const info = { field0: -1, field2: new Uint8Array(256), field102: new Uint8Array(256),
      field202: new Uint8Array(260), field308: -1, field30c: -1, field310: -1,
      field314: 0, field318: 0x0acb0003, field31c: 0, field31e: 0 };
    if (name !== null) { copyName(info.field2, name); copyName(info.field102, name); }
    info.field320 = new Uint8Array(16);
    const value = (integer(id, "LoadInfo ID DWORD", -0x80000000, 0xffffffff) & 65535) === 65535 ? -1 : unique(id);
    info.field0 = (integer(value, "unique ID", -32768, 65535) << 16) >> 16;
    info.field330 = new Uint8Array(256);
    if (name !== null) copyName(info.field330, name);
    return info;
  }
  function crib(manager) {
    const shell = record(call("getScriptCallbackGlobals", actor), "ShlGlobals translation owner");
    let name = "Crib", index = 0;
    while (index < integer(shell.field378, "translation count", 0, 0xffffffff)) {
      const source = ansi(at(shell.field380, index));
      if (integer(call("comparePetLifecycleSceneNames", actor, name, source), "CRT comparison") === 0) break;
      index++;
    }
    if (index !== integer(shell.field378, "translation count", 0, 0xffffffff)) {
      name = ansi(at(shell.field374, index));
      if (name.length >= 256) fail("Crib local name backing (native unchecked copy)");
    }
    const count = integer(manager.field38, "scene count"), references = manager.field34;
    for (index = 0; index < count; index++) {
      const target = record(at(nativeOberonSceneReferences(references), index), "scene reference").fieldc;
      if (target !== null && ansi(record(target, "scene").field32a) === name) {
        return record(at(nativeOberonSceneReferences(manager.field34), index), "reloaded scene reference").fieldc;
      }
    }
    return null;
  }
  function register(utility) {
    const s = state(utility);
    s.flag3b68 = 1;
    const manager = record(world?.global66a810, "canonical global66a810");
    const scene = crib(manager), previous = s.field3b64;
    const membership = createNativeSceneMembership(world);
    if (previous !== null) {
      if (world?.removeNativeUtilityFromScene === undefined) membership.remove(record(previous, "previous scene"), utility);
      else call("removeNativeUtilityFromScene", record(previous, "previous scene"), utility);
    }
    // 4c1fd0 compares the live attachment before dereferencing its scene.
    if (s.field3b64 !== scene) {
      if (world?.addNativeUtilityToScene === undefined) membership.add(scene, utility, -1);
      else call("addNativeUtilityToScene", scene, utility, -1);
    }
    const current = record(manager.field4, "current scene reference").fieldc;
    if (current !== null) {
      record(current, "current scene");
      if (world?.collectWorldSpriteOrdinals === undefined) membership.collectOrdinals(manager);
      else call("collectWorldSpriteOrdinals", manager);
    }
    const count = integer(manager.field50, "actor count"), backing = manager.field4c;
    for (let i = 0; i < count; i++) if (at(backing, i) === utility) return utility;
    const needed = (integer(manager.field50, "actor count") + 1) | 0;
    const capacity = integer(manager.field54, "actor capacity");
    if (needed > capacity) {
      const next = Math.max(needed, 1, (capacity * 2) | 0), old = manager.field4c;
      manager.field54 = next;
      const replacement = allocate((next * 4) >>> 0);
      const zeroCount = integer(manager.field50, "actor count");
      manager.field4c = replacement;
      for (let i = 0; i < zeroCount; i++) put(replacement, i, 0);
      const copyCount = integer(manager.field50, "actor count"), destination = manager.field4c;
      for (let i = 0; i < copyCount; i++) { const value = at(old, i); put(destination, i, value); }
      integer(manager.field50, "actor count"); // free helper's evaluated second argument
      if (old !== null) call("freeNativePetConstruction", nativeRuntimeMemoryFor(old)?.owner(old) ?? old);
    }
    const size = (integer(manager.field50, "actor count") + 1) | 0, output = manager.field4c;
    manager.field50 = size;
    const index = slot(output, size - 1);
    put(output, index, 0); put(output, index, utility);
    return utility;
  }
  function initialize(utility, id, nameOrNull) {
    const capturedTable = state(utility).field0;
    const name = nameOrNull === null ? Uint8Array.of(85, 116, 105, 108, 105, 116, 121, 0) : nameOrNull;
    const info = loadInfo(id, name);
    if (isNativeUtilitySpriteTable(capturedTable)) {
      createNativeAlpoInitialization(utility, world).initAlpoSprite(info, -1);
    } else call("initializeNativeUtilitySprite", utility, capturedTable, info, -1);
    return register(utility);
  }
  function assign(reference, utility) {
    if (reference.field0 !== NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0) return links.assign(reference, utility);
    if (reference.fieldc !== utility) {
      links.detach(reference);
      reference.fieldc = utility;
      if (utility !== null) {
        const displacement = integer(record(utility.field130, "sprite virtual-base table").field4, "sprite displacement");
        const head = call("resolveReferenceLinkHead", utility, (0x130 + displacement) | 0);
        links.link(reference, head);
      }
    }
    return utility;
  }
  function setup() {
    for (const offset of [0x4ad0, 0x4ae0, 0x4af0]) {
      const allocation = allocate(0x3c6c);
      let utility = null;
      try { if (allocation !== null) utility = construct(allocation, 1); }
      catch (error) {
        if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
        throw error;
      }
      const s = state(actor);
      assign(record(s[key(offset)], "constructed utility reference"), utility);
      // Pet construction owns the embedded reference; its +c cell IS the
      // native flat4adc/4aec/4afc pointer, without a second pointer property.
      const published = record(s[key(offset)], "published utility reference").fieldc;
      const id = unique(4000);
      initialize(published, id, null);
    }
  }
  return { setup, construct, initialize, register };
}
