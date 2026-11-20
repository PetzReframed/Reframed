import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";

// XMemory numeric resource loader442460..4426a8, including ErrorType catch.
// Unlike XLoad this searches only the first owned module, or shell.field518.
// id is truncated to WORD at FindResource, but diagnostics use its full DWORD.
// Shared synchronous world APIs are the native-memory-loading resource APIs:
// getRawMemoryLibraryHandles, getShlGlobals, findResource(module,id,type),
// sizeofResource, loadResource, lockResource, freeResource, raw memory services.
// allocateRawMemory optionally overrides virtual+4; unknown tables require it.
// Return ErrorType (0=success); throwFlag's low byte selects rethrow. No text
// conversion, appended NUL, backing cleanup, or substitute resource is inferred.
export function createNativeMemoryResourceLoading(world) {
  const fail = name => { throw new Error(`Native memory resource loading requires ${name}.`); };
  const record = value => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
    return value;
  };
  const pointer = value => {
    if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
    return value;
  };
  const nil = value => value === 0 || value === null;
  const dword = value => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail("DWORD");
    return value | 0;
  };
  const bytes = value => {
    if (value instanceof Uint8Array) return value;
    if (value instanceof DataView) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    fail("locked byte backing");
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name](...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const memoryOps = createNativeRawMemory(world);
  const state = () => record(call("getRawMemoryErrorState"));
  function error(line) {
    const current = state();
    call("reportRawMemoryDiagnostic", 0x63ac58, 0x63e678, line, dword(current.code));
    const live = state(), result = new Error(`Native memory resource load failed (${live.code}).`);
    result.nativeCode = result.code = dword(live.code);
    result.parameter = live.parameter;
    throw result;
  }
  function load(memory, type, id, flags, throwFlag) {
    record(memory);
    let module;
    const library = pointer(memory.field1c);
    if (!nil(library)) {
      const modules = call("getRawMemoryLibraryHandles", library);
      if (!Array.isArray(modules)) fail("module pointer array");
      module = pointer(modules[0]);
    } else module = pointer(record(call("getShlGlobals")).field518);
    let loaded = null;
    try {
      const resource = pointer(call("findResource", module, dword(id) & 65535, type));
      if (nil(resource)) {
        const current = state();
        current.parameter = String(dword(id)); current.code = 4;
        error(0x2d2);
      }
      const size = dword(call("sizeofResource", module, resource));
      loaded = pointer(call("loadResource", module, resource));
      if (nil(loaded)) {
        const current = state();
        current.parameter = String(dword(id)); current.code = 5;
        error(0x2da);
      }
      const allocationFlags = (dword(flags) & 0xfffffffe) >>> 0;
      if (world?.allocateRawMemory === undefined && memory.field0 === NATIVE_RAW_MEMORY_VTABLE) {
        memoryOps.allocate(memory, size, allocationFlags);
      } else call("allocateRawMemory", memory, size, allocationFlags);
      const destination = memoryOps.lock(memory, 0, 0);
      const source = call("lockResource", loaded);
      // Zero-length REP MOVS neither reads nor validates either pointer.
      if ((size >>> 0) !== 0) {
        const input = bytes(source), output = bytes(destination), length = size >>> 0;
        let offset = 0;
        for (; offset + 4 <= length; offset += 4) {
          if (offset + 4 > input.length || offset + 4 > output.length) fail("in-bounds resource DWORD copy");
          const word = input.slice(offset, offset + 4);
          output.set(word, offset);
        }
        for (; offset < length; offset++) {
          if (offset >= input.length || offset >= output.length) fail("in-bounds resource byte copy");
          output[offset] = input[offset];
        }
      }
      memoryOps.unlock(memory);
      call("freeResource", loaded);
      return 0;
    } catch (cause) {
      if (!Number.isInteger(cause?.nativeCode)) throw cause;
      if (!nil(loaded)) call("freeResource", loaded);
      if ((dword(throwFlag) & 255) !== 0) error(0x2e7);
      const current = state(), code = dword(current.code);
      current.code = 0; current.previousCode = code;
      return code;
    }
  }
  return { load };
}
