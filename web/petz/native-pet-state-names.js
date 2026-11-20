import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { createNativeMemoryResourceLoading } from "./native-memory-resource-loading.js";

// StateMachine::LoadStateNames48fd10..48fe7b, including the ErrorType catch.
// Virtual+18 in base5ab4b4, pet5b7dc0 and global5b87d4 tables. Returns void.
// field38/field3c remain uint32 XMemory pointers, as native-pet-state requires.
// Allocations need host-registered pointerToken metadata; no identity is invented.
// Shared synchronous world services (this=world):
// allocateNativePetConstruction(32), freeNativePetConstruction(allocation),
// resolveRawMemoryPointer(token), and existing native-raw-memory services.
// loadRawMemoryResource(memory,"STBL",resourceID,0,1) is442460, NOT XLoad:
// direct numeric resource ID, first library/base module, binary bytes, throw=true.
// Its default is native-memory-resource-loading.js using real module/IO services.
// A genuine override must leave actual backing; its ErrorType result is ignored.
// allocateRawMemory(memory,bytes,1) optionally overrides virtual+4; unknown
// memory tables require it. destroyRawMemory(memory,1) optionally overrides+0.
// Only the first allocation/constructor/load/lock has a native ErrorType catch.
// Constructor unwind frees its raw receiver; later failures retain loaded/locked
// names and any published index allocation. Ordinary host errors are not native
// exceptions and propagate with the completed prefix intact. No extra cleanup.
export function createNativePetStateNames(actor, world) {
  const fail = name => { throw new Error(`Native pet state names requires ${name}.`); };
  const record = value => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
    return value;
  };
  const signed = value => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
    return value;
  };
  const token = value => {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) fail("uint32 XMemory pointer");
    return value;
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const memory = createNativeRawMemory(world);
  const resolved = value => {
    token(value);
    return value === 0 ? null : record(call("resolveRawMemoryPointer", value));
  };
  const address = value => {
    if (value === null) return 0;
    const result = token(record(value).pointerToken);
    if (result === 0) fail("nonnull registered XMemory pointerToken");
    return result;
  };
  function construct() {
    const allocation = call("allocateNativePetConstruction", 0x20);
    if (allocation === null) return null;
    record(allocation);
    try { return memory.construct(allocation, null); }
    catch (error) {
      if (Number.isInteger(error?.nativeCode)) call("freeNativePetConstruction", allocation);
      throw error;
    }
  }
  function bytes(value) {
    if (value instanceof Uint8Array) return value;
    if (value instanceof DataView) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    fail("locked byte backing");
  }
  function load(machine, resourceID, count) {
    record(machine);
    signed(resourceID);
    let names;
    try {
      const allocation = construct();
      machine.field38 = address(allocation);
      if (world?.loadRawMemoryResource === undefined) {
        createNativeMemoryResourceLoading(world).load(allocation, "STBL", resourceID, 0, 1);
      } else call("loadRawMemoryResource", allocation, "STBL", resourceID, 0, 1);
      names = memory.lock(resolved(machine.field38), 0, 0);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      call("reportRawMemoryDiagnostic", 0x64447c);
      const state = record(call("getRawMemoryErrorState"));
      state.previousCode = signed(state.code);
      state.code = 0;
      const owner = resolved(machine.field38);
      if (owner !== null) {
        if (world?.destroyRawMemory !== undefined || owner.field0 !== NATIVE_RAW_MEMORY_VTABLE) {
          call("destroyRawMemory", owner, 1);
        } else {
          const deletionWorld = {
            globalUnlock: handle => call("globalUnlock", handle),
            globalFree: handle => call("globalFree", handle),
            deleteRawMemoryLibrary: (library, flags) => call("deleteRawMemoryLibrary", library, flags),
            freeRawMemoryObject: value => call("freeNativePetConstruction", value),
          };
          createNativeMemoryDestruction(deletionWorld).deleteMemory(owner, 1);
        }
        machine.field38 = 0;
      }
      return;
    }
    const allocation = construct();
    signed(count);
    machine.field3c = address(allocation);
    record(allocation);
    if (world?.allocateRawMemory === undefined && allocation.field0 === NATIVE_RAW_MEMORY_VTABLE) {
      memory.allocate(allocation, (count * 4) | 0, 1);
    } else call("allocateRawMemory", allocation, (count * 4) | 0, 1);
    const backing = bytes(memory.lock(resolved(machine.field3c), 0, 0));
    const offsets = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    const slot = index => {
      if (index < 0 || index * 4 + 4 > offsets.byteLength) fail("in-bounds offset DWORD");
      return index * 4;
    };
    offsets.setUint32(slot(0), 0, true);
    for (let index = 1; index < count; index++) {
      const input = bytes(names), start = offsets.getUint32(slot(index - 1), true);
      let end = start;
      for (;;) {
        if (end >= input.length) fail("terminated state name within loaded bytes");
        if (input[end++] === 0) break;
      }
      const length = end - start;
      if (length === 1) break;
      offsets.setUint32(slot(index), (start + length) >>> 0, true);
    }
    memory.unlock(resolved(machine.field38));
    memory.unlock(resolved(machine.field3c));
  }
  return { load };
}
