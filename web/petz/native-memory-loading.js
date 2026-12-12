import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";

// XLoad441ce0, disk441dd0, library442030, FindResource442300, path helpers
// 4902d0/490320 and the reached nonthrowing fopen490090 specialization.
// Return native ErrorType (0=success), not a boolean. No host IO is invented.
// World services are synchronous, actor-free, this=world:
// getShlGlobals(): live {flag18,field38,field518,field528,field52c,field51c,field520};
// getRawMemoryLibraryHandles(library): virtual+4, null-terminated module Array;
// findResource(module,name,type), sizeofResource(module,resource),
// loadResource(module,resource), lockResource(handle), freeResource(handle);
// fopen(path,mode), fseek(file,offset,origin), ftell(file),
// fread(destination,1,count,file), fclose(file). FILE.flagc holds error bit0x20.
// Existing globalAlloc/Lock/Unlock/Free, error-state and diagnostic services.
// Error state additionally publishes previousCode (6696c4) on backend catches.
// allocateRawMemory(memory,size,flags)/freeRawMemory(memory) override virtuals;
// known XMemory tables default to the recovered bodies, unknown tables require
// real dispatch. Native ErrorType throws carry integer nativeCode; ordinary
// host errors are not remapped. Library errors intentionally do NOT free/close
// resources or memory. File catch closes, unlocks and calls virtual XFree.
const fail = name => { throw new Error(`Native memory loading requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const object = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live receiver");
  return value;
};
const integer = (value, low = -2147483648, high = 2147483647) => {
  if (!Number.isInteger(value) || value < low || value > high) fail("native integer");
  return value;
};
const byte = value => typeof value === "boolean" ? Number(value) : integer(value, 0, 255);
function ansi(value) {
  if (typeof value === "string") {
    const end = value.indexOf("\0");
    const result = end < 0 ? value : value.slice(0, end);
    for (const char of result) if (char.charCodeAt(0) > 255) fail("ANSI string");
    return result;
  }
  if (value instanceof Uint8Array || Array.isArray(value)) {
    const end = value.indexOf(0);
    if (end < 0) fail("NUL-terminated ANSI bytes");
    let result = "";
    for (let i = 0; i < end; i++) result += String.fromCharCode(integer(value[i], 0, 255));
    return result;
  }
  fail("ANSI path/mode");
}
function bounded(value, capacity) {
  if (value.length >= capacity) fail(`string fitting ${capacity}-byte native buffer`);
  return value;
}
function data(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof DataView) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  fail("actual memory bytes");
}
function cell(bytes, index) {
  if (index < 0 || index >= bytes.length) fail("in-bounds byte access");
  return index;
}

export function createNativeMemoryLoading(world) {
  const memoryOps = createNativeRawMemory(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const globals = () => object(call("getShlGlobals"));
  const moduleAt=(list,index)=>{const heap=nativeRuntimeMemoryFor(list);return heap?heap.readPointer(list,index*4):list[index];};
  const state = () => object(call("getRawMemoryErrorState"));
  const allocate = (memory, size, flags) => {
    if (world?.allocateRawMemory === undefined && memory.field0 === NATIVE_RAW_MEMORY_VTABLE) {
      memoryOps.allocate(memory, size, flags);
    } else call("allocateRawMemory", memory, size, flags);
  };
  const free = memory => {
    if (world?.freeRawMemory === undefined && memory.field0 === NATIVE_RAW_MEMORY_VTABLE) memoryOps.free(memory);
    else call("freeRawMemory", memory);
  };
  function throwNative(parameter, code, line) {
    const current = state();
    current.parameter = parameter.slice(0, 1023);
    current.code = code;
    call("reportRawMemoryDiagnostic", 0x63ac58, 0x63e678, line, code);
    const live = state(), error = new Error(`Native memory load failed (${live.code}): ${live.parameter}`);
    error.code = error.nativeCode = live.code;
    error.parameter = live.parameter;
    throw error;
  }
  function caughtCode(error, clearFirst = false) {
    if (!Number.isInteger(error?.nativeCode)) throw error;
    const current = state(), code = integer(current.code);
    if (clearFirst) current.code = 0;
    current.previousCode = code;
    if (!clearFirst) current.code = 0;
    return code;
  }
  function openFile(path, mode) {
    bounded(mode, 8);
    const absolute = /^[a-zA-Z]:/.test(path) || path.startsWith("\\\\");
    const resolved = bounded((absolute ? "" : ansi(globals().field38)) + path, 300);
    return pointer(call("fopen", resolved, mode));
  }
  function findResource(path, moduleOut, resourceOut, modules) {
    path = ansi(path);
    const dot = path.lastIndexOf(".");
    const type = bounded(dot < 0 ? "" : path.slice(dot + 1), 64);
    const slash = path.lastIndexOf("\\");
    let name = slash >= 0 && slash + 1 < path.length ? path.slice(slash + 1) : path;
    bounded(name, 128);
    const nameDot = name.lastIndexOf(".");
    if (nameDot >= 0) name = name.slice(0, nameDot);
    const find = module => {
      moduleOut.value = pointer(module);
      resourceOut.value = pointer(call("findResource", module, name, type));
    };
    resourceOut.value = null;
    if (!nil(pointer(modules))) {
      for (let i = 0; ; i++) {
        if (!Array.isArray(modules) || i >= modules.length || i >= 1048576) fail("terminated module array");
        const module = pointer(modules[i]);
        if (nil(module)) break;
        if (!nil(resourceOut.value)) return;
        find(module);
      }
    }
    if (!nil(resourceOut.value)) return;
    find(globals().field518);
    call("getLastError");
    // Native WAV search runs even if the base module just succeeded.
    if (type.toUpperCase() === "WAV") {
      for (let i = 0; i < integer(globals().field52c); i++) {
        if (i >= 1048576) fail("bounded WAV module walk");
        find(moduleAt(globals().field528,i));
        if (!nil(resourceOut.value)) break;
      }
    }
    if (!nil(resourceOut.value)) return;
    for (let i = 0; i < integer(globals().field520); i++) {
      if (i >= 1048576) fail("bounded module walk");
      find(moduleAt(globals().field51c,i));
      if (!nil(resourceOut.value)) break;
    }
    if (nil(resourceOut.value) && modules && type.toUpperCase() === "WAV") {
      const donor = world.nativeCatSoundFallback?.(modules, path);
      if (donor) find(donor);
    }
  }
  function loadFile(memory, path, mode, flags) {
    object(memory);
    flags = integer(flags, 0, 0xffffffff);
    if ((flags & 0x18) === 0x10) return 6;
    path = bounded(ansi(path), 260);
    const file = openFile(path, ansi(mode));
    if (nil(file)) return 6;
    call("fseek", file, 0, 2);
    const originalSize = integer(call("ftell", file));
    call("fseek", file, 0, 0);
    const size = (originalSize + ((flags & 4) ? 1 : 0)) | 0;
    try {
      allocate(memory, size, (flags & 0xfffffffe) >>> 0);
      memoryOps.lock(memory, 0, 0);
      const read = integer(call("fread", pointer(memory.field4), 1, originalSize >>> 0, file), 0, 0xffffffff) | 0;
      if (byte(object(file).flagc) & 0x20) throwNative(path, 8, 0x1ea);
      call("fclose", file);
      if (size > read) {
        const destination = data(memory.field4), length = (integer(memory.field8) - read) >>> 0;
        for (let i = 0; i < length; i++) destination[cell(destination, read + i)] = 0;
      }
      memoryOps.unlock(memory);
      return 0;
    } catch (error) {
      const code = caughtCode(error);
      call("fclose", file);
      memoryOps.unlock(memory);
      free(memory);
      return code;
    }
  }
  function loadLibrary(memory, path, mode, flags) {
    object(memory);
    flags = integer(flags, 0, 0xffffffff);
    if ((flags & 0x18) === 8 || nil(pointer(path)) || ansi(path) === "") return 14;
    try {
      const libraries = pointer(memory.field1c);
      const modules = nil(libraries) ? null : pointer(call("getRawMemoryLibraryHandles", libraries));
      const module = {}, resource = { value: null };
      findResource(path, module, resource, modules);
      if (nil(resource.value)) throwNative("-1", 4, 0x22d);
      const size = integer(call("sizeofResource", module.value, resource.value), 0, 0xffffffff);
      const handle = pointer(call("loadResource", module.value, resource.value));
      if (size === 0 || nil(handle)) throwNative("-1", 5, 0x234);
      const modeText = ansi(mode);
      if (modeText.length === 0) fail("readable second mode byte");
      if (modeText[1] === "b") {
        allocate(memory, size | 0, (flags & 0xfffffffe) >>> 0);
        const destinationPointer = memoryOps.lock(memory, 0, 0);
        const source = data(call("lockResource", handle)), destination = data(destinationPointer);
        let i = 0;
        // In bounds and in separate buffers, the DWORD copy below is one block copy.
        if (size <= source.length && size <= destination.length && source.buffer !== destination.buffer) {
          destination.set(source.subarray(0, size)); i = size;
        }
        for (; i + 4 <= size; i += 4) {
          const word = [0, 1, 2, 3].map(j => source[cell(source, i + j)]);
          for (let j = 0; j < 4; j++) destination[cell(destination, i + j)] = word[j];
        }
        for (; i < size; i++) destination[cell(destination, i)] = source[cell(source, i)];
      } else {
        const source = data(call("lockResource", handle));
        let length = (size + 1) | 0;
        // The same loops without per-byte bounds checks when every index is in bounds.
        const inSource = size <= source.length;
        if (inSource) { for (let i = 0; i < size; i++) if (source[i] === 13) length = (length - 1) | 0; }
        else for (let i = 0; i < size; i++) if (source[cell(source, i)] === 13) length = (length - 1) | 0;
        allocate(memory, length, (flags & 0xfffffffe) >>> 0);
        const destination = data(memoryOps.lock(memory, 0, 0));
        let out = 0;
        if (inSource && length <= destination.length) {
          for (let i = 0; i < size; i++) { const value = source[i]; if (value !== 13) destination[out++] = value; }
        } else for (let i = 0; i < size; i++) {
          const value = source[cell(source, i)];
          if (value !== 13) destination[cell(destination, out++)] = value;
        }
        destination[cell(destination, out)] = 0;
      }
      call("freeResource", handle);
      memoryOps.unlock(memory);
      return 0;
    } catch (error) {
      return caughtCode(error, true);
    }
  }
  function load(memory, path, mode, flags, throwing) {
    object(memory);
    if (!nil(pointer(memory.field18))) free(memory);
    const fileFirst = byte(globals().flag18) !== 0;
    if (fileFirst) {
      if (loadFile(memory, path, mode, flags) === 0) return 0;
      if (loadLibrary(memory, path, mode, flags) === 0) return 0;
    } else {
      if (loadLibrary(memory, path, mode, flags) === 0) return 0;
      if (loadFile(memory, path, mode, flags) === 0) {
        call("reportRawMemoryDiagnostic", 4, 0x63e6c4, path);
        return 0;
      }
    }
    if (byte(throwing)) throwNative(ansi(path), 14, 0x1b1);
    return 14;
  }
  return { load, loadFile, loadLibrary, findResource, openFile };
}
