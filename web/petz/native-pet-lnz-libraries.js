import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativePetDestruction} from './native-pet-destruction.js';
import {createNativeBreedDeletion} from './native-breed-deletion.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import { NATIVE_AREA_TABLES } from "./native-area-construction.js";
import { NATIVE_SPECIAL_AREA_TABLES } from "./native-special-area-construction.js";
import { isNativePlaypenAreaTable } from "./native-playpen-area-tables.js";
import { isNativeFamilyRoomAreaTable } from "./native-family-room-construction.js";
import { isNativeAdoptionAreaTable, NATIVE_DOWNLOAD_AREA_TABLES } from "./native-download-area-construction.js";
import {
  createNativeResourceLibrary, NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,
  NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
} from "./native-resource-library.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// LnzInfo::library preparation4c6e60..4c70f2, Large ctor46d2c0..46d440,
// add46d6c0..46d7bb. Verified executable SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Complete bytes/unwind evidence: tests/petz/test_native_pet_lnz_libraries.py.
// Canonical descriptors.fielddcc is the constructed vector {field0:Array of
// eight-byte rows {field0:WORD id,field4:NUL bytes},field4:count,field8:capacity}.
// fielddc8 owns the prepared Large library. The module argument is a library
// pointer, NOT an HMODULE; native Large clones it before borrowing its handles.
//
// Synchronous world services, this=world; actor-first only where shown:
// findPetLnzBreedResource(actor,id) [4bb880] -> registry record|null/0;
// loadPetLnzBreedResource(actor,0,record.field202,0) [463600] -> XDownload|null;
// castPetLnzBreedSprite(actor,download) [59430c, XDownload->PetSprite] -> sprite|null;
// deletePetLnzBreedSprite(actor,sprite,1) [virtual0]; sprite.field4 is library.
// getScriptCallbackGlobals(actor) [4783f0], live flag2b and native double query;
// getPetLnzFallbackLibrary(actor) [global66a820 virtual+a8] -> library|null.
// Existing resource-library allocation/free/virtual services are shared.
// allocateNativePetConstruction/freeNativePetConstruction own temporary ANSI
// strings. getRawMemoryErrorState/reportRawMemoryDiagnostic own native errors.
// Long missing-name text (>=1023 bytes) requires
// copyPetLnzLibraryErrorParameter(actor,bytes,1023) to implement490050 against
// actual global backing: its terminator writes at2045, not1022. Short text
// copies directly into shared .parameter. The callback owns that publication.
// Only nativeCode exceptions unwind. Contract failures preserve reached state.
const fail = name => { throw new Error(`Native pet LnZ libraries require ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !nativeRuntimeMemoryFor(value))) fail("live record");
  return value;
};
const integer = (value, low = -2147483648, high = 2147483647) => {
  if (!Number.isInteger(value) || value < low || value > high) fail("native integer");
  return value;
};
const array = (value, size) => {
  if (!Array.isArray(value) || value.length < size) fail("allocated pointer/row array");
  return value;
};
const bytes = (value, size) => {
  if (!(value instanceof Uint8Array) || value.length < size) fail("allocated ANSI bytes");
  return value;
};
const stringLength = value => {
  bytes(value, 1);
  const end = value.indexOf(0);
  if (end < 0) fail("NUL-terminated ANSI bytes");
  return end;
};

export function createNativePetLnzLibraries(actor, world) {
  const libraries = createNativeResourceLibrary(world);
  const call = (name, ...args) => {
    if (name === "allocateNativeResourceLibraryObject") return libraries.allocateObject(...args);
    if (name === "allocateNativeResourceLibraryPointers") return libraries.allocatePointers(...args);
    if (name === "freeNativeResourceLibraryObject") return libraries.freeObject(...args);
    if (name === "freeNativeResourceLibraryPointers") return libraries.freePointers(...args);
    if (world?.[name] === undefined) {
      const known=pet=>isNativeBreedVtable(pet?.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(pet?.execution?.field0?.address);
      if(name==='findPetLnzBreedResource')return createNativeDownloadRegistry(world,nativeRuntimeMemoryFor(actor)).find(0,row=>Number((row.field0&65535)===args[1]));
      if(name==='loadPetLnzBreedResource')return createNativeDownloadLoading(world,nativeRuntimeMemoryFor(actor)).load(...args.slice(1));
      if(name==='castPetLnzBreedSprite'){const loaded=args[1];if(nil(loaded)||known(loaded))return loaded;return call('castNativePetChildDownload',loaded,0,0x63bf48,0x6477a0,0);}
      if(name==='deletePetLnzBreedSprite'){const pet=args[1];if(known(pet)){const t=pet.execution.field0;return getNativeBreedVtableEvidence(t)?createNativeBreedDeletion(world).invoke(pet,t,0,args[2]):createNativePetDestruction(world).deletePet(pet,args[2]);}return call('invokeNativePetLnzBreedDestructor',pet,pet?.execution?.field0??pet.field0,0,args[2]);}
      if(name==='getScriptCallbackGlobals')return call('getShlGlobals');
    }
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function release(library, field) {
    if (!nil(pointer(library[field]))) {
      call("freeNativeResourceLibraryPointers", library[field]);
      library[field] = null;
    }
  }
  function append(library, field, count, capacity, value) {
    const length = integer(library[count], 0, 0x1fffffff);
    if (length + 1 > integer(library[capacity], 0, 0x1fffffff)) {
      const old = pointer(library[field]);
      library[capacity] = integer(Math.max(1, library[capacity] * 2, length + 1), 0, 0x1fffffff);
      library[field] = pointer(call("allocateNativeResourceLibraryPointers", library[capacity] * 4));
      const storage = array(library[field], length);
      for (let i = 0; i < length; i++) storage[i] = null;
      for (let i = 0; i < length; i++) storage[i] = array(old, length)[i];
      if (!nil(old)) call("freeNativeResourceLibraryPointers", old);
    }
    library[count] = length + 1;
    const storage = array(library[field], length + 1);
    storage[length] = null;
    storage[length] = value();
  }
  function add(library, source) {
    if (nil(pointer(source))) return library;
    // Native +8 clone is called before the target vector is dereferenced.
    const cloned = libraries.clone(source);
    record(library);
    append(library, "field4", "field8", "fieldc", () => cloned);
    const handles = libraries.handles(source);
    library.field14 = integer(library.field14) - 1;
    let index = 0, handle;
    do {
      append(library, "field10", "field14", "field18", () => {
        handle = pointer(array(handles, index + 1)[index++]);
        return handle;
      });
    } while (!nil(handle));
    return library;
  }
  function constructLarge(source) {
    const library = pointer(call("allocateNativeResourceLibraryObject", 0x1c));
    if (nil(library)) return null;
    // Evaluate the native source argument after allocation, before constructor.
    let stage = -1;
    try {
      const initial = pointer(source());
      record(library).field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
      stage = 0;
      library.field4 = null; library.field8 = 0; library.fieldc = 2;
      library.field4 = pointer(call("allocateNativeResourceLibraryPointers", 8));
      stage = 1;
      library.field10 = null; library.field14 = 0; library.field18 = 5;
      library.field10 = pointer(call("allocateNativeResourceLibraryPointers", 20));
      library.field0 = NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE;
      stage = 2;
      append(library, "field10", "field14", "field18", () => null);
      add(library, initial);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      // Constructor unwind destroys vectors only, not their library pointees.
      if (stage >= 2) release(library, "field10");
      if (stage >= 1) release(library, "field4");
      if (stage >= 0) library.field0 = NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;
      call("freeNativeResourceLibraryObject", library);
      throw error;
    }
    return library;
  }
  function clear(descriptors) {
    const library = pointer(descriptors.fielddc8);
    if (!nil(library)) {
      libraries.deleteLibrary(library, 1);
      descriptors.fielddc8 = null;
    }
  }
  function prepare(descriptors, module) {
    record(descriptors);
    clear(descriptors);
    const count = () => integer(record(descriptors.fielddcc).field4);
    const row = index => {const storage=descriptors.fielddcc.field0,heap=nativeRuntimeMemoryFor(storage);if(!heap)return record(array(storage,index+1)[index]);const base=heap.owner(storage),offset=heap.bytes(storage).byteOffset-heap.bytes(base).byteOffset+index*8,views=createNativeHeapRecordViews(heap,base);views.pointers.add(offset+4);return views.record(offset,8,{words:[0]});};
    if (count() > 1 || nil(pointer(module))) {
      let missing = pointer(call("allocateNativePetConstruction", 1));
      bytes(missing, 1)[0] = 0;
      let missingCount = 0, active = true;
      function appendName(name) {
        const left = stringLength(missing), right = stringLength(name);
        const next = pointer(call("allocateNativePetConstruction", left + right + 1));
        bytes(next, left + right + 1).set(missing.subarray(0, left + 1));
        next.set(name.subarray(0, right + 1), left);
        call("freeNativePetConstruction", missing);
        missing = next;
      }
      try {
        for (let index = 0; index < count(); index++) {
          const resource = pointer(call("findPetLnzBreedResource", actor, integer(row(index).field0, -32768, 65535) & 65535));
          let sprite = null;
          if (!nil(resource)) {
            const loaded = pointer(call("loadPetLnzBreedResource", actor, 0, record(resource).field202, 0));
            sprite = pointer(call("castPetLnzBreedSprite", actor, loaded));
          }
          if (nil(resource)) {
            // Native appends the separator BEFORE only the first missing name.
            if (missingCount === 0) appendName(Uint8Array.of(44, 32, 0));
            appendName(row(index).field4);
            missingCount++;
          } else if (missingCount === 0) {
            if (nil(pointer(descriptors.fielddc8))) {
              const constructed = constructLarge(() => record(sprite.execution??sprite).field4);
              clear(descriptors);
              descriptors.fielddc8 = constructed;
            } else add(descriptors.fielddc8, record(sprite.execution??sprite).field4);
          }
          if (!nil(sprite)) call("deletePetLnzBreedSprite", actor, sprite, 1);
        }
        if (missingCount !== 0) {
          clear(descriptors);
          const length = stringLength(missing);
          if (length >= 1023) call("copyPetLnzLibraryErrorParameter", actor, missing, 1023);
          else record(call("getRawMemoryErrorState")).parameter = String.fromCharCode(...missing.subarray(0, length));
          record(call("getRawMemoryErrorState")).code = 0x46;
          call("reportRawMemoryDiagnostic", 0x63ac58, 0x649248, 0xd8, 0x46);
          const state = record(call("getRawMemoryErrorState"));
          const error = new Error(`Native pet LnZ library load failed (${state.code}): ${state.parameter}`);
          error.code = error.nativeCode = integer(state.code);
          error.parameter = state.parameter;
          throw error;
        }
        active = false;
        if (!nil(missing)) call("freeNativePetConstruction", missing);
      } catch (error) {
        if (active && Number.isInteger(error?.nativeCode) && !nil(missing)) call("freeNativePetConstruction", missing);
        throw error;
      }
    }
    if (nil(pointer(descriptors.fielddc8))) {
      const constructed = constructLarge(() => module);
      clear(descriptors);
      descriptors.fielddc8 = constructed;
    }
    const shell = pointer(call("getScriptCallbackGlobals", actor));
    let useFallback = nil(shell);
    if (!useFallback) {
      const flag = record(call("getScriptCallbackGlobals", actor)).flag2b;
      useFallback = (typeof flag === "boolean" ? Number(flag) : integer(flag, 0, 255)) === 0;
    }
    if (useFallback) {
      const target = descriptors.fielddc8;
      let fallback;
      if (world?.getPetLnzFallbackLibrary !== undefined) fallback = pointer(call("getPetLnzFallbackLibrary", actor));
      else {
        const area = world?.global66a820;
        const table = area?.field0;
        if (table === NATIVE_DOWNLOAD_AREA_TABLES.root || isNativeFamilyRoomAreaTable(table) ||
            isNativeNurseryAreaTable(table) || isNativeSceneAreaTable(table) ||
            isNativeAdoptionAreaTable(table) || isNativeEditorAreaTable(table)) {
          fallback = pointer(area.fieldaec); // DownloadArea+a8 -> 4afe80: MOV EAX,[ECX+aec]; RET.
        } else if (table === NATIVE_AREA_TABLES.root || table === NATIVE_AREA_TABLES.crib ||
                   table === NATIVE_SPECIAL_AREA_TABLES.screenSaver || table === NATIVE_SPECIAL_AREA_TABLES.fullscreen ||
                   table === NATIVE_SPECIAL_AREA_TABLES.transitory || isNativePlaypenAreaTable(table)) {
          fallback = null; // Area+a8 -> 494610: XOR EAX,EAX; RET.
        } else {
          fail("getPetLnzFallbackLibrary");
        }
      }
      add(target, fallback);
    }
    return descriptors.fielddc8;
  }
  return { prepare };
}
