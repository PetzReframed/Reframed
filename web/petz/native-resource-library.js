import {createNativeModuleUnloading} from "./native-module-unloading.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// XLibraryList RTTI and vtables in the original executable, not an OS loader.
export const NATIVE_RESOURCE_LIBRARY_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x42aee0, 0x42afb1, "a45b48e6ebc9f7eedf4d01c8b44f11a567d389626d01c78446a42d84605c9f8d"],
    [0x42aff0, 0x42b025, "3c8f560ae87366c7851b571961688ecb2a731b76fe3554133b9daf3f42490640"],
    [0x42b030, 0x42b04e, "ba9ed906c5cb10e4adbf2b907726edd4088ba72287732eaf4a2b2c276647150c"],
    [0x42b050, 0x42b054, "108eb05660dfe1a041240deb6da273082575a75017fa45a5f13e0086c713bc3d"],
    [0x46d1c0, 0x46d2bd, "69473deb2e16ba1664d0419d466e455b34b95bb387842b30b16260326812aa81"],
    [0x46d440, 0x46d45e, "f2c908a090febe5ca0f9de8f182925c57b159faf07dcd29dbcb9ac2ff31de313"],
    [0x46d460, 0x46d603, "d1a9d4a3d73f4e006aca3d255b314cb6623b7a4c5c1f087a412b719a8e22c6a0"],
    [0x46d610, 0x46d6b5, "5afc873c4c154a5413185f64eb7d9e2a40dedb4d78035ae9184b77d944d45e87"],
    [0x46d8a0, 0x46d8fd, "50319c1476dd5602ef837fc58e3417c83539b3b3a11e3987796ff0f2a3664b35"],
    [0x46d900, 0x46d904, "74032ad0e931f3c4730df99da43479f9f5315cc898c7c8614278631cb2c16a62"],
  ],
});

export const NATIVE_RESOURCE_LIBRARY_BASE_VTABLE = 0x5a89f4;
export const NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE = 0x5a896c;
export const NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE = 0x5aa474;
const fail = message => { throw new Error(`Native resource library requires ${message}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live library record");
  return value;
};
const count = value => {
  if (!Number.isInteger(value) || value < 0 || value > 0x1fffffff) fail("bounded pointer count");
  return value;
};
const array = (value, size) => {
  if (!Array.isArray(value) || value.length < size) fail("allocated pointer array");
  return value;
};
const inlineHandles = new WeakMap();
const heapLibraries = new WeakSet(), heapLinks = new WeakMap();

// The Small +4 intrusive link occupies the same bytes as Large's vector.
// Keep the malloc receiver itself; all aliases resolve through its heap.
export function nativeResourceLibraryStorage(allocation) {
  const memory = nativeRuntimeMemoryFor(allocation);
  if (!memory || heapLibraries.has(allocation)) return allocation;
  const backing = memory.bytes(allocation);
  if (backing.length !== 0x1c) fail("allocated 28-byte library storage");
  const data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
  Object.defineProperty(allocation, "backing", { value: backing, configurable: true });
  const link = { backing: memory.bytes(allocation, 4, 12) };
  for (const offset of [0, 4, 8]) Object.defineProperty(link, `field${offset.toString(16)}`, {
    enumerable: true,
    get: () => memory.readPointer(link.backing, offset),
    set: value => memory.writePointer(link.backing, offset, value),
  });
  heapLinks.set(allocation, link);
  for (const offset of [0, 4, 8, 12, 16, 20, 24]) Object.defineProperty(allocation, `field${offset.toString(16)}`, {
    enumerable: true, configurable: true,
    get() {
      memory.bytes(allocation);
      const small = data.getUint32(0, true) === NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE;
      if (offset === 4 && small) return link;
      return offset === 4 || offset === 16 || (small && offset >= 20)
        ? memory.readPointer(allocation, offset) : data.getUint32(offset, true);
    },
    set(value) {
      memory.bytes(allocation);
      const small = data.getUint32(0, true) === NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE;
      if (offset === 4 || offset === 16 || (small && offset >= 20)) memory.writePointer(allocation, offset, value);
      else data.setUint32(offset, value, true);
    },
  });
  heapLibraries.add(allocation);
  return allocation;
}

export function createNativeResourceLibraryStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length !== 0x1c) fail("allocated 28-byte library storage");
  if (nativeRuntimeMemoryFor(backing)) return nativeResourceLibraryStorage(backing);
  return { backing };
}

export function createNativeResourceLibraryPointerStorage(backing) {
  if (!(backing instanceof Uint8Array) || backing.length % 4) fail("allocated DWORD pointer storage");
  const memory = nativeRuntimeMemoryFor(backing);
  if (memory) return memory.pointerWords(backing);
  const storage = new Array(backing.length / 4);
  Object.defineProperty(storage, "backing", { value: backing });
  return storage;
}

// Optional synchronous allocation overrides (this=world). Defaults use the
// shared allocateNativePetConstruction/freeNativePetConstruction heap:
// allocateNativeResourceLibraryObject(28) -> live record|null/0
// allocateNativeResourceLibraryPointers(byteCount) -> Array (including malloc(0))
// freeNativeResourceLibraryObject(record), freeNativeResourceLibraryPointers(Array)
// Optional queueNativeResourceLibraryModule(handle) overrides the actual
// deferred queue default, using getNativeResourceLibraryModuleQueue and the
// ordinary PetConstruction allocator. This is NOT immediate FreeLibrary.
// Unknown virtual classes require cloneNativeResourceLibraryVirtual(library),
// getNativeResourceLibraryHandlesVirtual(library), or
// deleteNativeResourceLibraryVirtual(library, flags).
// Host failures retain the reached mutation prefix. Native ErrorType failures
// (integer nativeCode) follow the verified constructor/vector unwind tables.
export function createNativeResourceLibrary(world) {
  const unloading = createNativeModuleUnloading(world);
  const call = (name, ...args) => {
    if (world?.[name] === undefined) {
      if (name === "allocateNativeResourceLibraryObject") return allocateObject(...args);
      if (name === "allocateNativeResourceLibraryPointers") return allocatePointers(...args);
      if (name === "freeNativeResourceLibraryObject" || name === "freeNativeResourceLibraryPointers") return call("freeNativePetConstruction", ...args);
    }
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function allocateObject(size) {
    if (world?.allocateNativePetConstruction === undefined) fail("allocateNativeResourceLibraryObject or allocateNativePetConstruction");
    const value = pointer(call("allocateNativePetConstruction", size));
    if (!nil(value) && !nativeRuntimeMemoryFor(value)) fail("allocateNativeResourceLibraryObject or shared heap storage");
    return nil(value) ? value : nativeResourceLibraryStorage(value);
  }
  function allocatePointers(size) {
    if (world?.allocateNativePetConstruction === undefined) fail("allocateNativeResourceLibraryPointers or allocateNativePetConstruction");
    const value = pointer(call("allocateNativePetConstruction", size));
    if (!nil(value) && !nativeRuntimeMemoryFor(value)) fail("allocateNativeResourceLibraryPointers or shared heap storage");
    return nil(value) ? value : createNativeResourceLibraryPointerStorage(value);
  }
  function constructSmall(library, first, second) {
    library = nativeResourceLibraryStorage(library);
    record(library);
    const link = heapLinks.get(library) ?? { field0: 0x5a895c };
    link.field0 = 0x5a895c;
    link.field4 = link; link.field8 = link;
    if (!heapLinks.has(library)) library.field4 = link;
    library.field0 = NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE;
    library.field10 = pointer(first);
    library.field14 = pointer(second);
    library.field18 = null;
    return library;
  }
  function handles(library) {
    record(library);
    if (library.field0 === NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE) return pointer(library.field10);
    if (library.field0 !== NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE) {
      return pointer(call("getNativeResourceLibraryHandlesVirtual", library));
    }
    if (!inlineHandles.has(library)) {
      const view = [];
      for (const [index, field] of ["field10", "field14", "field18"].entries()) {
        Object.defineProperty(view, index, {
          enumerable: true, get: () => library[field], set: value => { library[field] = pointer(value); },
        });
      }
      inlineHandles.set(library, view);
    }
    return inlineHandles.get(library);
  }
  function reserveChildren(library, requested) {
    if (requested <= count(library.fieldc)) return;
    const old = pointer(library.field4);
    const capacity = Math.max(1, library.fieldc * 2, requested);
    library.fieldc = count(capacity);
    const storage = pointer(call("allocateNativeResourceLibraryPointers", capacity * 4));
    library.field4 = storage;
    array(storage, count(library.field8));
    for (let i = 0; i < library.field8; i++) storage[i] = null;
    for (let i = 0; i < library.field8; i++) storage[i] = array(old, library.field8)[i];
    if (!nil(old)) call("freeNativeResourceLibraryPointers", old);
  }
  function clone(library) {
    record(library);
    const kind = library.field0;
    if (kind !== NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE && kind !== NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE) {
      return pointer(call("cloneNativeResourceLibraryVirtual", library));
    }
    const target = nativeResourceLibraryStorage(pointer(call("allocateNativeResourceLibraryObject", 0x1c)));
    if (nil(target)) return null;
    record(target);
    target.field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
    if (kind === NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE) {
      constructSmall(target, library.field10, library.field14);
      target.field18 = pointer(library.field18);
      const source = record(library.field4), link = target.field4;
      link.field4 = record(source.field4);
      link.field4.field8 = link;
      link.field8 = source;
      source.field4 = link;
      return target;
    }
    let stage = 0;
    try {
      target.fieldc = count(library.field8);
      target.field4 = null;
      target.field8 = 0;
      target.field4 = pointer(call("allocateNativeResourceLibraryPointers", target.fieldc * 4));
      target.field10 = null;
      target.field14 = count(library.field14);
      target.field18 = target.field14;
      stage = 1;
      const storage = pointer(call("allocateNativeResourceLibraryPointers", target.field14 * 4));
      target.field10 = storage;
      array(storage, target.field14);
      for (let i = 0; i < target.field14; i++) storage[i] = null;
      for (let i = 0; i < target.field14; i++) storage[i] = pointer(array(library.field10, target.field14)[i]);
      target.field0 = NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE;
      stage = 2;
      for (let i = 0; i < count(library.field8); i++) {
        const child = pointer(array(library.field4, library.field8)[i]);
        if (nil(child)) continue;
        const copied = clone(child);
        reserveChildren(target, count(target.field8) + 1);
        const index = target.field8++;
        array(target.field4, target.field8)[index] = null;
        target.field4[index] = copied;
      }
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      // 596503/5964f8 destroy pointer vectors, NOT their child library pointees.
      if (stage >= 2) releaseArray(target, "field10");
      if (stage >= 1) releaseArray(target, "field4");
      target.field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
      call("freeNativeResourceLibraryObject", target);
      throw error;
    }
    return target;
  }
  function releaseArray(library, field) {
    if (!nil(pointer(library[field]))) {
      call("freeNativeResourceLibraryPointers", library[field]);
      library[field] = null;
    }
  }
  function detachSmall(link) {
    link.field0 = 0x5a76ac;
    if (link.field4 !== link) {
      record(link.field4).field8 = link.field8;
      record(link.field8).field4 = link.field4;
      link.field8 = link; link.field4 = link;
    }
  }
  function destroy(library) {
    record(library);
    if (library.field0 === NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE) {
      const link = record(library.field4);
      link.field0 = 0x5a895c;
      try {
        if (link.field4 === link) {
          for (const field of ["field10", "field14"]) {
            const handle = pointer(library[field]);
            if (!nil(handle)) {
              if (world?.queueNativeResourceLibraryModule === undefined) unloading.append(() => library[field]);
              else call("queueNativeResourceLibraryModule", handle);
            }
          }
        }
      } catch (error) {
        if (!Number.isInteger(error?.nativeCode)) throw error;
        detachSmall(link);
        library.field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
        throw error;
      }
      detachSmall(link);
    } else if (library.field0 === NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE) {
      const length = count(library.field8), children = pointer(library.field4);
      let stage = 2;
      try {
        for (let i = 0; i < length; i++) {
          const child = pointer(array(children, length)[i]);
          if (!nil(child)) {
            deleteLibrary(child, 1);
            children[i] = null;
          }
        }
        stage = 1;
        releaseArray(library, "field10");
        stage = 0;
        releaseArray(library, "field4");
      } catch (error) {
        if (!Number.isInteger(error?.nativeCode)) throw error;
        if (stage >= 2) releaseArray(library, "field10");
        if (stage >= 1) releaseArray(library, "field4");
        library.field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
        throw error;
      }
    } else if (library.field0 !== NATIVE_RESOURCE_LIBRARY_BASE_VTABLE) {
      fail("known non-deleting library destructor");
    }
    library.field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
  }
  function deleteLibrary(library, flags) {
    record(library);
    if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) fail("unsigned deleting flags");
    if (![NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
      NATIVE_RESOURCE_LIBRARY_BASE_VTABLE].includes(library.field0)) {
      return call("deleteNativeResourceLibraryVirtual", library, flags);
    }
    destroy(library);
    if (flags & 1) call("freeNativeResourceLibraryObject", library);
    return library;
  }
  return { constructSmall, clone, handles, destroy, deleteLibrary,
    allocateObject: size => nativeResourceLibraryStorage(call("allocateNativeResourceLibraryObject", size)),
    allocatePointers: size => call("allocateNativeResourceLibraryPointers", size),
    freeObject: value => call("freeNativeResourceLibraryObject", value),
    freePointers: value => call("freeNativeResourceLibraryPointers", value) };
}

// Host-side imported view, NOT a native constructor or a module acquisition.
// Large owns its child vector separately from its borrowed HMODULE vector.
// Only clones are native-owned: the opaque root must never be deleted.
export function createBorrowedNativeResourceLibrary(modules) {
  if (!Array.isArray(modules) || modules.some(value => nil(pointer(value)))) fail("borrowed non-null modules");
  return {
    field0: NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
    field4: null, field8: 0, fieldc: 0,
    field10: Object.freeze([...modules, null]), field14: modules.length + 1, field18: modules.length + 1,
  };
}
