import { createNativeReferenceLink } from './native-reference-link.js';
import { nativeRuntimeMemoryFor, nativeRuntimeByteDataView, nativeRuntimePointerGetter } from '../shared/native-runtime-memory.js';

// Static initializer4cc7f0, constructor4cc820, destructor4cc9b0, and reached
// vector/ref helpers. The caller supplies the actual0x64-byte static backing;
// projection never initializes it. initialize uses the existing global66a810.
// bindNativeOberonGlobals is explicit installation, not an implicit world.
// global66a820 aliases manager+10 (field4.fieldc), never a second pointer.
//
// Existing synchronous world services: allocate/freeNativePetConstruction,
// registerNativeExitHandler, getPettingScene [global66ab54], and, only for a
// nonnull petting resource, resolveReferenceLinkHead(resource,adjustedOffset).
// Unknown scene-reference virtual+8 requires destroyRetainedReference(ref,0).
// Native-code exceptions unwind completed members; host/backing faults retain
// reached writes and ownership. No scene or actor is created by this constructor.
export const NATIVE_OBERON_VTABLE = Object.freeze({ address: 0x5b7af4 });
export const NATIVE_OBERON_REFERENCE_VTABLE = Object.freeze({ address: 0x5b5fec });
const PETTING_REFERENCE_VTABLE = Object.freeze({ address: 0x5b1524 });
const fail = detail => { throw new Error(`Native Oberon construction requires ${detail}.`); };
const object = value => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('live receiver');
  return value;
};
const nil = value => value === null || value === 0;
const key = offset => `field${offset.toString(16)}`;
const integer = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD');
  return value;
};
const nativeError = error => Number.isInteger(error?.nativeCode);
const roots = new WeakMap(), arrays = new WeakMap();
function referenceStorage(memory, backing, target = {}) {
  Object.defineProperty(target, 'backing', { value: backing });
  for (const offset of [0, 4, 8, 12]) Object.defineProperty(target, key(offset), {
    enumerable: true, get: nativeRuntimePointerGetter(memory, backing, offset),
    set: value => memory.writePointer(backing, offset, value),
  });
  memory.bindView(target, memory.owner(backing));
  return target;
}
export function nativeOberonSceneReferences(storage) {
  if (Array.isArray(storage)) return storage;
  const memory = nativeRuntimeMemoryFor(storage);
  if (!memory) fail('owned scene-reference vector');
  const raw = memory.bytes(storage);
  if (raw.byteOffset % 4 || raw.length % 16) fail('aligned16-byte scene-reference backing');
  if (!arrays.has(storage)) {
    const result = [];
    Object.defineProperty(result, 'backing', { value: raw });
    for (let offset = 0; offset < raw.length; offset += 16) {
      // The allocation pointer may already have been tokenized before its first
      // record is initialized. Decorate that same owner at offset0 so the first
      // record's self pointers resolve to a usable record at the same address.
      result.push(referenceStorage(memory, raw.subarray(offset, offset + 16), offset === 0 ? raw : {}));
    }
    arrays.set(storage, result);
  }
  return arrays.get(storage);
}
export function createNativeOberonStorage(memory, allocation) {
  if (roots.has(allocation)) return roots.get(allocation);
  const backing = memory.bytes(allocation);
  if (backing.length !== 0x64 || backing.byteOffset % 4) fail('aligned0x64-byte manager backing');
  const manager = memory.bindView({ backing }, allocation);
  for (const offset of [4, 0x14, 0x24]) Object.defineProperty(manager, key(offset), {
    enumerable: true, value: referenceStorage(memory, backing.subarray(offset, offset + 16)),
  });
  for (const offset of [0, 0x34, 0x40, 0x4c, 0x58]) Object.defineProperty(manager, key(offset), {
    enumerable: true, get: nativeRuntimePointerGetter(memory, backing, offset),
    set: value => memory.writePointer(backing, offset, value),
  });
  // When memory is the heap that owns backing, nativeRuntimeByteDataView(backing)
  // is a DataView over memory.bytes(backing), with the same checks and failures.
  const owned = nativeRuntimeMemoryFor(backing) === memory;
  const data = () => { if (owned) return nativeRuntimeByteDataView(backing); const raw = memory.bytes(backing); return new DataView(raw.buffer, raw.byteOffset, raw.length); };
  for (const offset of [0x38, 0x3c, 0x44, 0x48, 0x50, 0x54, 0x5c, 0x60]) Object.defineProperty(manager, key(offset), {
    enumerable: true, get() { return data().getInt32(offset, true); },
    set(value) { data().setInt32(offset, integer(value), true); },
  });
  Object.defineProperties(manager, {
    actors: { get: () => memory.pointerWords(manager.field4c) },
    actorCount: { get: () => manager.field50, set: value => { manager.field50 = value; } },
    sceneReferences: { get: () => nativeOberonSceneReferences(manager.field34) },
  });
  roots.set(allocation, manager);
  return manager;
}
export function bindNativeOberonGlobals(world, manager) {
  object(world); object(manager);
  world.global66a810 = manager;
  Object.defineProperty(world, 'global66a820', { configurable: true, enumerable: true,
    get: () => world.global66a810.field4.fieldc,
    set: value => { world.global66a810.field4.fieldc = value; },
  });
  // 66a840: g_Oberon +30, the previous-scene reference (+24) target (MovePetz 4af86f reads it).
  Object.defineProperty(world, 'global66a840', { configurable: true, enumerable: true,
    get: () => world.global66a810.field24.fieldc,
    set: value => { world.global66a810.field24.fieldc = value; },
  });
  for(const [global,field] of [['global66a85c','field4c'],['global66a860','field50'],['global66a864','field54']])Object.defineProperty(world,global,{configurable:true,enumerable:true,get:()=>world.global66a810[field],set:value=>{world.global66a810[field]=value;}});
  return manager;
}

export function createNativeOberonConstruction(world) {
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  };
  const pointer = value => {
    if (value === undefined || typeof value === 'boolean') fail('explicit pointer or null');
    return value;
  };
  function initializeReference(reference) {
    reference.field8 = reference; reference.field4 = reference;
    reference.fieldc = null; reference.field0 = NATIVE_OBERON_REFERENCE_VTABLE;
  }
  function initializeVector(manager, offset) {
    manager[key(offset + 8)] = 0; manager[key(offset)] = null; manager[key(offset + 4)] = 0;
    manager[key(offset)] = pointer(call('allocateNativePetConstruction', 0));
  }
  function destroyReferences(storage, count) {
    count = integer(count) >>> 0;
    if (count === 0) return;
    const entries = nativeOberonSceneReferences(storage);
    for (let index = 0; index < count; index++) {
      const reference = object(entries[index]), table = reference.field0;
      if (table?.address === 0x5b5fec || table?.address === 0x5b1524) links.destroy(reference, 0);
      else call('destroyRetainedReference', reference, 0);
    }
  }
  function releaseVector(manager, offset) {
    if (offset === 0x34) { const count = manager.field38, storage = manager.field34; destroyReferences(storage, count); }
    const allocation = pointer(manager[key(offset)]);
    if (!nil(allocation)) { call('freeNativePetConstruction', allocation); manager[key(offset)] = null; }
  }
  function unwind(manager, state) {
    for (const [stage, offset] of [[6, 0x58], [5, 0x4c], [4, 0x40], [3, 0x34]]) if (state >= stage) releaseVector(manager, offset);
    for (const [stage, offset] of [[2, 0x24], [1, 0x14], [0, 4]]) if (state >= stage) links.destroy(manager[key(offset)], 0);
  }
  function pettingTemporary() {
    const temporary = { field0: PETTING_REFERENCE_VTABLE, fieldc: null };
    temporary.field8 = temporary; temporary.field4 = temporary;
    const target = pointer(call('getPettingScene'));
    try {
      if (!nil(target)) {
        temporary.fieldc = target;
        const offset = (integer(object(target.field130).field4) + 0x130) | 0;
        links.link(temporary, call('resolveReferenceLinkHead', target, offset));
      }
    } catch (error) {
      if (nativeError(error)) links.destroy(temporary, 0);
      throw error;
    }
    return temporary;
  }
  function construct(manager) {
    object(manager);
    let stage = -1, temporary;
    try {
      initializeReference(object(manager.field4)); stage = 0;
      initializeReference(object(manager.field14)); initializeReference(object(manager.field24)); stage = 2;
      initializeVector(manager, 0x34); stage = 3;
      initializeVector(manager, 0x40); stage = 4;
      initializeVector(manager, 0x4c); stage = 5;
      initializeVector(manager, 0x58);
      manager.field0 = NATIVE_OBERON_VTABLE;
      const firstTarget = manager.field4.fieldc; stage = 6;
      for (const offset of [4, 0x14, 0x24]) {
        const reference = manager[key(offset)], target = offset === 4 ? firstTarget : reference.fieldc;
        if (!nil(pointer(target))) { if (reference.field4 !== reference) links.detach(reference); reference.fieldc = null; }
      }
      const sceneCount = manager.field38, sceneStorage = manager.field34;
      destroyReferences(sceneStorage, sceneCount); manager.field38 = 0;
      manager.field50 = 0; manager.field5c = 0;
      temporary = pettingTemporary(); stage = 7;
      links.assign(temporary, null);
      stage = 6; temporary.field0 = PETTING_REFERENCE_VTABLE; links.destroy(temporary, 0);
      return manager;
    } catch (error) {
      if (nativeError(error)) { if (stage === 7) links.destroy(temporary, 0); unwind(manager, stage); }
      throw error;
    }
  }
  function destroy(manager) {
    object(manager);
    let stage = -1;
    try {
      manager.field0 = NATIVE_OBERON_VTABLE;
      stage = 5; releaseVector(manager, 0x58);
      stage = 4; releaseVector(manager, 0x4c);
      stage = 3; releaseVector(manager, 0x40);
      stage = 2; releaseVector(manager, 0x34);
      links.destroy(manager.field24, 0); links.destroy(manager.field14, 0); links.destroy(manager.field4, 0);
    } catch (error) { if (nativeError(error)) unwind(manager, stage); throw error; }
  }
  function initialize() {
    const manager = construct(object(world?.global66a810));
    call('registerNativeExitHandler', () => destroy(object(world.global66a810)));
    return manager;
  }
  return { construct, destroy, initialize };
}
