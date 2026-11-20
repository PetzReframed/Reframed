import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeLnzStorage, nativeLnzPointerVector } from './native-lnz-storage.js';
import { createNativeLnzConstruction, NATIVE_LNZ_VTABLES } from './native-lnz-construction.js';
import { createNativeLnzLoading } from './native-lnz-loading.js';
import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeMemoryLoading } from './native-memory-loading.js';
import { createNativeMemoryDestruction } from './native-memory-destruction.js';
import { createNativeResourceLibrary } from './native-resource-library.js';
import { createNativePetLnzCleanup } from './native-pet-lnz-cleanup.js';
import { createNativeLnzClothingConstruction } from './native-lnz-clothing-construction.js';
import { createNativeLnzFurLifecycle } from './native-lnz-fur-lifecycle.js';
import { nativeLnzAdjustmentAllocationOwner } from './native-lnz-clothing-loading.js';
import { createNativeTextureOwnership } from './native-texture-ownership.js';
import { createNativeReferenceLink } from './native-reference-link.js';
import { createNativeLnzCopy } from './native-lnz-copy.js';
import { nativeActorRetainedView, createNativeHeapRecordViews } from './native-actor-storage.js';

//4c7640 selects a separately loaded raw_ juvenile or the live juvenile on
//XExists failure.4703c0 tests existence (441c40), never loads bytes merely
//to test it.46dc30 releases the temporary LnZ's real owned members.
const fail = detail => { throw new Error(`Native genome LnZ requires ${detail}.`); };
const nil = value => value === null || value === 0;
function ansi(value) {
  if (typeof value === 'string') return value.split('\0')[0];
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail('NUL-terminated bytes');
  return String.fromCharCode(...value.subarray(0, value.indexOf(0)));
}
export function createNativeGenomeLnz(actor, world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === 'function') fail(`synchronous ${name}`);
    return result;
  };
  const free = raw => call('freeNativePetConstruction', raw);
  const libraries = createNativeResourceLibrary(world), links = createNativeReferenceLink(world);
  const constructionWorld = Object.create(world);
  if (world?.invokeNativeLnzSourceVirtual8 === undefined) constructionWorld.invokeNativeLnzSourceVirtual8 = source =>
    world?.getRawMemoryLibrary !== undefined ? call('getRawMemoryLibrary', source) : libraries.clone(source);
  const construction = createNativeLnzConstruction(constructionWorld), loading = createNativeLnzLoading(world);
  function destroy(lnz) {
    lnz.field0 = NATIVE_LNZ_VTABLES.root;
    if (!nil(lnz.field3218)) { createNativeLnzClothingConstruction(world).destroy(lnz.field3218, 1); lnz.field3218 = null; }
    if (!nil(lnz.field3210)) { free(nativeLnzAdjustmentAllocationOwner(lnz.field3210)); lnz.field3210 = null; }
    if (!nil(lnz.field3214)) { createNativeLnzFurLifecycle(world).delete(lnz.field3214, 1); lnz.field3214 = null; }
    const owned = lnz.field8cc, allocation = nativeLnzPointerVector(owned.field0), count = owned.field4;
    for (let i = 0; i < count; i++) if (!nil(allocation[i])) {
      if (world?.destroyNativeLnzOwnedEntry !== undefined) call('destroyNativeLnzOwnedEntry', allocation[i], 1);
      else createNativeTextureOwnership(world).destroy(allocation[i], 1);
      allocation[i] = null;
    }
    owned.field4 = 0; lnz.field8d8 = 0;
    if (!nil(lnz.field8b8)) {
      if (world?.deleteRawMemoryLibrary !== undefined) call('deleteRawMemoryLibrary', lnz.field8b8, 1);
      else libraries.deleteLibrary(lnz.field8b8, 1);
      lnz.field8b8 = null;
    }
    const section = lnz.field8b0;
    if (!nil(section)) {
      createNativePetLnzCleanup(actor, world).clearSection(section);
      for (const vector of [section.field198, section.field17c, section.field170]) {
        if (!nil(vector.field0)) { free(vector.field0); vector.field0 = null; }
      }
      free(section); lnz.field8b0 = null;
    }
    if (!nil(lnz.field8b4)) call('destroyNativeGenomeLnzOutputStream', lnz);
    const pose = lnz.field30dc, token = pose.fielde4;
    if (token !== 0) {
      const heap = nativeRuntimeMemoryFor(lnz);
      const rawRetained = heap ? heap.resolvePointer(token) : call('getBallStateRetained', token);
      const retained = rawRetained?.fieldc && typeof rawRetained.fieldc === 'object'
        ? rawRetained : nativeActorRetainedView(rawRetained);
      links.destroy(retained.fieldc, 0);
      const stored = retained.field0, retainedCount = retained.field4;
      const storageHeap = nativeRuntimeMemoryFor(stored);
      const records = storageHeap && retainedCount ? createNativeHeapRecordViews(storageHeap, stored) : null;
      if (records) for (let i = 0; i < retainedCount * 16; i += 4) records.pointers.add(i);
      for (let i = 0; i < retainedCount; i++) call('destroyRetainedReference', records ? records.record(i * 16, 16) : stored[i], 0);
      if (!nil(retained.field0)) { free(retained.field0); retained.field0 = null; }
      free(retained); pose.fielde4 = 0;
    }
    for (let i = 511; i >= 0; i--) {
      const vector = lnz.field8dc[i].field8;
      if (!nil(vector.field0)) { free(vector.field0); vector.field0 = null; }
    }
    if (!nil(owned.field0)) { free(owned.field0); owned.field0 = null; }
    lnz.field8bc.field0 = NATIVE_LNZ_VTABLES.reference;
    createNativeLnzCopy(world).assignBallz(lnz.field8bc, null);
    links.destroy(lnz.field8bc, 0); lnz.field0 = NATIVE_LNZ_VTABLES.base;
  }
  function exists(memory, path) {
    if (world?.nativeGenomeLnzExists !== undefined) return call('nativeGenomeLnzExists', memory, path, 'rt', 4);
    const globals = call('getShlGlobals');
    const absolute = /^[a-zA-Z]:/.test(path) || path.startsWith('\\\\');
    const full = (absolute ? '' : ansi(globals.field38)) + path;
    if (full.length >= 300) fail('native filename capacity');
    const file = call('fopen', full, 'rt');
    if (!nil(file)) { call('fclose', file); return 0; }
    const module = { value: null }, resource = { value: null };
    const modules = nil(memory.field1c) ? null : world?.getRawMemoryLibraryHandles !== undefined
      ? call('getRawMemoryLibraryHandles', memory.field1c) : libraries.handles(memory.field1c);
    createNativeMemoryLoading(world).findResource(path, module, resource, modules);
    return nil(resource.value) ? 6 : 0;
  }
  function select(temporary, juvenile) {
    const seed = juvenile.field8b0.field104, name = ansi(juvenile.field8b0.field0);
    //490480 basename,4904f0 directory stripping (unchanged if no slash).
    const base = name.slice(name.lastIndexOf('\\') + 1);
    let directory = name;
    if (directory.includes('\\')) directory = directory.slice(0, directory.lastIndexOf('\\') + 1);
    if (directory.includes('/')) directory = directory.slice(0, directory.lastIndexOf('/') + 1);
    const path = directory + 'raw_' + base;
    if (path.length >= 260 || base.length >= 64) fail('native raw_ filename capacity');
    const memory = createNativeRawMemory(world).construct({}, temporary.field8b8);
    let status;
    try {
      construction.reset(temporary);
      status = exists(memory, path);
      if (status === 0) {
        //4703c0 passes the actual ANSI filename buffer to470570. The full
        // normal-breed path reaches raw_ loading; a JS string is not that pointer.
        const filename = Uint8Array.from([...path].map(character => character.charCodeAt(0)).concat(0));
        loading.loadWithSections(temporary, filename, seed, 0, temporary.field8b0);
      }
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) createNativeMemoryDestruction(world).destroy(memory);
      throw error;
    }
    createNativeMemoryDestruction(world).destroy(memory);
    return status === 0 ? temporary : juvenile;
  }
  function use(callback) {
    const heap = nativeRuntimeMemoryFor(actor) ?? nativeRuntimeMemoryFor(actor.execution);
    if (!heap) fail('actor shared heap');
    const raw = call('getNativeGenomeStackBytes', 0x1e274);
    if (!(raw instanceof Uint8Array) || raw.length !== 0x1e274) fail('actual uninitialized LnZ stack backing');
    heap.registerStackStorage(raw);
    const temporary = createNativeLnzStorage(heap, raw);
    // The library source is captured before construction, aggregate afterwards.
    construction.construct(temporary, actor.execution.field4);
    let result;
    try {
      const juvenile = actor.execution.field4b64.field1414.field1e274;
      result = callback(select(temporary, juvenile));
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) { destroy(temporary); heap.releaseStackStorage(raw); }
      throw error;
    }
    destroy(temporary); heap.releaseStackStorage(raw); return result;
  }
  return { use, select, destroy };
}
