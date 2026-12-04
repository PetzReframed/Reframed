import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';
import { nativeOberonSceneReferences, NATIVE_OBERON_REFERENCE_VTABLE } from './native-oberon-construction.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeAreaLookup } from './native-area-lookup.js';

// Oberon::AddArea4cd430, reference initialization4cf1a0, reserve4cf390,
// and assignment4cf150. The manager owns16-byte intrusive references, not
// scene pointers copied into a parallel inventory. Actual callers own Areas.
const fail = detail => { throw new Error(`Native Area registration requires ${detail}.`); };
const integer = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD');
  return value;
};
const nil = value => value === null || value === 0;
const object = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
export function createNativeAreaRegistration(world) {
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  };
  const entry = (storage, index) => {
    const rows = nativeOberonSceneReferences(storage);
    if (!Number.isInteger(index) || index < 0 || index >= rows.length) fail('allocated16-byte reference backing');
    return object(rows[index]);
  };
  function head(scene) {
    const offset = (integer(object(scene.field4).field4) + 4) | 0;
    if (world?.resolveWorldSceneReferenceHead !== undefined) return call('resolveWorldSceneReferenceHead', scene, offset);
    return object(scene[`field${offset.toString(16)}`]);
  }
  function assign(reference, scene) {
    if (reference.fieldc === scene) return;
    links.detach(reference); reference.fieldc = scene;
    if (!nil(scene)) {
      const target = head(object(scene));
      if (reference.field0?.address === 0x5b5fec) links.link(reference, target);
      else call('linkNativeAreaReference', reference, target);
    }
  }
  function initialize(storage, first, count) {
    const memory = nativeRuntimeMemoryFor(storage);
    // 4cf1a0 zeroes the complete range before any constructor stores.
    if (memory) memory.bytes(storage, first * 16, (count * 16) >>> 0).fill(0);
    else for (let i = 0; i < (count >>> 0); i++) {
      const row = entry(storage, first + i);
      row.field0 = 0; row.field4 = 0; row.field8 = 0; row.fieldc = 0;
    }
    for (let i = 0; i < (count >>> 0); i++) {
      const row = entry(storage, first + i);
      row.field8 = row; row.field4 = row; row.fieldc = null; row.field0 = NATIVE_OBERON_REFERENCE_VTABLE;
    }
  }
  function destroyRows(storage, count) {
    for (let i = 0; i < (count >>> 0); i++) {
      const row = entry(storage, i);
      if (row.field0?.address === 0x5b5fec) links.destroy(row, 0);
      else call('destroyRetainedReference', row, 0);
    }
  }
  function reserve(manager, capacity) {
    const old = manager.field34;
    manager.field3c = capacity;
    const next = call('allocateNativePetConstruction', (capacity * 16) >>> 0);
    const initialized = integer(manager.field38);
    manager.field34 = next;
    initialize(next, 0, initialized);
    const copied = integer(manager.field38), destination = manager.field34;
    for (let i = 0; i < copied; i++) assign(entry(destination, i), entry(old, i).fieldc);
    destroyRows(old, integer(manager.field38));
    if (!nil(old)) call('freeNativePetConstruction', nativeRuntimeMemoryFor(old)?.owner(old) ?? old);
  }
  function add(manager, scene) {
    object(manager);
    const count = integer(manager.field38), old = manager.field34;
    for (let i = 0; i < count; i++) if (entry(old, i).fieldc === scene) return scene;
    const memory = nativeRuntimeMemoryFor(manager) ?? nativeRuntimeMemoryFor(scene);
    // All16 bytes are written by the original reference constructor. Unlike
    // Area's partially initialized0x34-byte local, no supplied old bytes enter
    // this temporary's behavior. Its pointer tokens still need stack lifetime.
    const frame = memory ? memory.registerStackStorage(new Uint8Array(16)) : null;
    let temporary = {};
    if (frame) {
      const view = createNativeHeapRecordViews(memory, frame);
      for (const offset of [0, 4, 8, 12]) view.pointers.add(offset);
      temporary = view.record(0, 16);
    }
    temporary.field8 = temporary; temporary.field4 = temporary;
    temporary.fieldc = null; temporary.field0 = NATIVE_OBERON_REFERENCE_VTABLE;
    try {
      if (!nil(scene)) { temporary.fieldc = scene; links.link(temporary, head(object(scene))); }
      const needed = (integer(manager.field38) + 1) | 0, capacity = integer(manager.field3c);
      if (needed > capacity) reserve(manager, Math.max(needed, 1, (capacity * 2) | 0));
      const size = (integer(manager.field38) + 1) | 0, output = manager.field34;
      manager.field38 = size;
      initialize(output, size - 1, 1);
      assign(entry(output, size - 1), temporary.fieldc);
      // Normal return only repairs neighbors; EH installs the base table and
      // self links. These differ for observers of the transient reference.
      const next = temporary.field4;
      if (next !== temporary) { object(next).field8 = temporary.field8; object(temporary.field8).field4 = temporary.field4; }
      if (frame) memory.releaseStackStorage(frame);
      return scene;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        temporary.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE; links.detach(temporary);
        if (frame) memory.releaseStackStorage(frame);
      }
      throw error;
    }
  }
  // Oberon::RemArea4cd710. Removing the final reference reuses the backing;
  // removing an interior reference reconstructs the vector at its old capacity.
  // This returns the Area without destroying it: the caller owns that decision.
  function remove(manager, name) {
    const scene = createNativeAreaLookup(world).find(manager, name);
    return removeScene(manager, scene);
  }
  function removeScene(manager, scene) {
    const count = integer(manager.field38), old = manager.field34;
    let index = 0;
    while (index < count && !(entry(old, index).fieldc === scene ||
      (nil(entry(old, index).fieldc) && nil(scene)))) index++;
    if (index === count) return scene;
    if (index === count - 1) {
      manager.field38 = count - 1;
      const row = entry(manager.field34, count - 1);
      if (row.field0?.address === 0x5b5fec) links.destroy(row, 0);
      else call('destroyRetainedReference', row, 0);
    } else {
      const next = call('allocateNativePetConstruction', (integer(manager.field3c) * 16) >>> 0);
      manager.field34 = next; manager.field38 = count - 1;
      initialize(next, 0, count - 1);
      for (let i = 0; i < count - 1; i++) assign(entry(next, i), entry(old, i < index ? i : i + 1).fieldc);
      destroyRows(old, count);
      if (!nil(old)) call('freeNativePetConstruction', nativeRuntimeMemoryFor(old)?.owner(old) ?? old);
    }
    return scene;
  }
  return { add, assign, remove, removeScene };
}
