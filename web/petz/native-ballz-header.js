import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeScriptStorage } from "./native-script-storage.js";
import { createNativeMemoryLoading } from "./native-memory-loading.js";
import { nativeBallzDwords, tryZeroNativeBallzDwords, writeNativeBallzDword } from "./native-ballz-storage.js";

// _LoadBallzHeader 4519b0..451eed, including its ErrorType catch at451e9c.
// The packed BHD is live writable memory, not decodeRawFrameDirectory output.
// Fixed offsets, signed WORDs, old cache deletion and vector publication order
// intentionally differ from structural asset validation.
//
// Shared actor-free synchronous services (this=world):
// allocateNativePetConstruction(bytes), freeNativePetConstruction(allocation);
// Optional loadRawMemoryFile(memory,path,"rb",0,1) overrides XLoad441ce0;
// defaults to native-memory-loading.js with actual file/resource services.
// destroyRawMemory(memory,1): deleting virtual0, including backing destruction;
// resolveRawMemoryPointer(uint32): only reached for nonzero cached BDT pointers;
// getRawMemoryErrorState(), reportRawMemoryDiagnostic(format,...args).
// XLoad's native ErrorType exceptions use integer error.nativeCode, as XAllocate
// does. Only allocation/construction/XLoad are in the native catch region.
// Header lock/unlock overrides retain the existing actor-first ABI.
// No file/library lookup, pointer identity, allocation or successful IO is faked.
const fail = name => { throw new Error(`Native Ballz header requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
function text(value) {
  if (typeof value === "string") {
    const result = value.split("\0", 1)[0];
    if ([...result].some(char => char.charCodeAt(0) > 255)) fail("ANSI path/name");
    return result;
  }
  if (Array.isArray(value) || value instanceof Uint8Array) {
    const end = value.indexOf(0);
    if (end < 0) fail("NUL-terminated path/name");
    let result = "";
    for (let i = 0; i < end; i++) {
      if (!Number.isInteger(value[i]) || value[i] < 0 || value[i] > 255) fail("ANSI byte");
      result += String.fromCharCode(value[i]);
    }
    return result;
  }
  fail("path/name backing");
}
function bytes(value) {
  if (value instanceof DataView) return value;
  if (value instanceof Uint8Array) return new DataView(value.buffer, value.byteOffset, value.byteLength);
  fail("locked BHD bytes");
}
function wordSlot(array, index) {
  if (!Array.isArray(array) || index < 0 || index >= array.length || index >= 1048576) {
    fail("bounded allocated DWORD backing");
  }
  return index;
}
function writeWord(array, index, value) {
  array[wordSlot(array, index)] = value;
}

export function createNativeBallzHeader(actor, world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const memory = createNativeRawMemory(world);
  const storage = createNativeScriptStorage(actor, world);
  const destroy = target => world?.destroyRawMemory === undefined && target.field0 === NATIVE_RAW_MEMORY_VTABLE
    ? createNativeMemoryDestruction(world).deleteMemory(target, 1)
    : call("destroyRawMemory", target, 1);
  const lock = (value, a, b) => world?.lockNativeBallzHeader === undefined
    ? memory.lock(value, a, b) : call("lockNativeBallzHeader", actor, value, a, b);
  const unlock = value => world?.unlockNativeBallzHeader === undefined
    ? memory.unlock(value) : call("unlockNativeBallzHeader", actor, value);
  const state = () => record(call("getRawMemoryErrorState"), "shared error state");
  const throwError = current => {
    const error = new Error(`Native Ballz header load failed (${current.code}): ${current.parameter}`);
    error.code = error.nativeCode = current.code;
    error.parameter = current.parameter;
    throw error;
  };
  function invalid(path, line, format, ...args) {
    call("reportRawMemoryDiagnostic", format, ...args);
    const current = state();
    current.parameter = path.slice(0, 1023);
    current.code = 9;
    call("reportRawMemoryDiagnostic", 0x63ac58, 0x63fb90, line, 9);
    throwError(state());
  }
  function resize(node, pointer, count, capacity, requested) {
    const oldCapacity = signed(node[capacity]);
    if (requested > oldCapacity) {
      const old = node[pointer];
      const grown = Math.max(requested, 1, (oldCapacity * 2) | 0);
      node[capacity] = grown;
      const allocated = call("allocateNativePetConstruction", (grown * 4) >>> 0);
      const oldCount = signed(node[count]);
      node[pointer] = allocated;
      if (!tryZeroNativeBallzDwords(allocated, 0, oldCount)) storage.zeroWords(nativeBallzDwords(allocated), oldCount);
      const copyCount = signed(node[count]);
      if (copyCount > 0) storage.copyWords(nativeBallzDwords(node[pointer]), nativeBallzDwords(old), copyCount);
      if (!nil(old)) call("freeNativePetConstruction", old);
    }
    const previous = signed(node[count]);
    if (previous < requested) {
      const allocation = node[pointer];
      if (!tryZeroNativeBallzDwords(allocation, previous, requested)) {
        for (let i = previous; i < requested; i++) {
          if (i < 0 || i >= 1048576) fail("bounded allocated DWORD backing");
          writeNativeBallzDword(allocation, i, 0, writeWord);
        }
      }
    }
    node[count] = requested;
  }
  function load(node) {
    record(node, "Ballz receiver");
    if (!nil(node.field164)) {
      const locked = lock(node.field164, 1, 0);
      if (!nil(locked)) {
        const old = bytes(locked);
        for (let i = 0; i < signed(node.field15c); i++) {
          const offset = 0x496 + i * 4, pointer = old.getUint32(offset, true);
          if (pointer !== 0) {
            const target = record(call("resolveRawMemoryPointer", pointer), "cached BDT memory");
            destroy(target);
            old.setUint32(offset, 0, true);
          }
        }
        unlock(node.field164);
      }
      if (!nil(node.field164)) {
        destroy(node.field164);
        node.field164 = null;
      }
    }
    let path, pendingAllocation = null;
    try {
      const allocation = call("allocateNativePetConstruction", 0x20);
      pendingAllocation = allocation;
      const created = nil(allocation) ? null : memory.construct(allocation, node.field10);
      pendingAllocation = null;
      path = text(node.field14) + text(node.field118) + ".bhd";
      // Native wsprintf has a 260-byte destination, no bounded-copy fallback.
      if (path.length >= 260) fail("BHD path fitting the native 260-byte buffer");
      node.field164 = created;
      if (world?.loadRawMemoryFile === undefined) {
        createNativeMemoryLoading(world).load(created, path, "rb", 0, 1);
      } else call("loadRawMemoryFile", created, path, "rb", 0, 1);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (!nil(pendingAllocation)) call("freeNativePetConstruction", pendingAllocation);
      if (!nil(node.field164)) {
        destroy(node.field164);
        node.field164 = null;
      }
      call("reportRawMemoryDiagnostic", 0x63ac58, 0x63fb90, 0x135, state().code);
      throwError(state());
    }
    const data = bytes(lock(node.field164, 0, 0));
    const version = data.getInt16(4, true);
    if (version !== 15) invalid(path, 0x13e, 0x63fbb8, path, version, 15);
    const groups = data.getInt16(0xac, true);
    if (groups >= 500) invalid(path, 0x142, 0x63fb5c, groups);
    const headerSize = data.getInt16(0, true);
    if (headerSize !== 0xc66) invalid(path, 0x14a, 0x63fb18, headerSize, 0xc6a);
    const frameSize = data.getInt16(2, true);
    if (frameSize !== 14) invalid(path, 0x151, 0x63facc, frameSize, 24);
    node.field150 = data.getInt16(6, true);
    node.field154 = data.getInt32(0xc, true);
    node.field158 = data.getInt32(8, true);
    node.field15c = data.getInt16(0xac, true);
    node.field160 = data.getInt32(0x10, true);
    for (let i = 0; i < signed(node.field15c); i++) data.setUint32(0x496 + i * 4, 0, true);
    resize(node, "field138", "field13c", "field140", signed(node.field154));
    let frame = 0;
    for (let group = 0; group < signed(node.field15c); group++) {
      while (frame < data.getInt16(0xae + group * 2, true)) {
        const index = frame++;
        if (index < 0 || index >= 1048576) fail("bounded allocated DWORD backing");
        writeNativeBallzDword(node.field138, index, group, writeWord);
      }
    }
    resize(node, "field144", "field148", "field14c", signed(node.field154));
    for (let i = 0; i < signed(node.field154); i++) {
      if (i >= 1048576) fail("bounded allocated DWORD backing");
      writeNativeBallzDword(node.field144, i, 9998, writeWord);
    }
    unlock(node.field164);
  }
  return { load };
}
