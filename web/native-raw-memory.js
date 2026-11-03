import { nativeMemoryStorage } from "./native-memory-storage.js";

// Original Petz 5.exe; Ghidra exports independently checked with PE/Capstone.
export const NATIVE_RAW_MEMORY_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x441980, 0x4419d6, "aa6f28b4d1d7a1f5ef906033d32a8996f9abddadda8a59ca2c21632ba27693d7"],
    [0x441b20, 0x441bdd, "e8a2c0d1b867b8b7f9da0847a6d7cb5428b0c9aea9678be170a02efd9218334b"],
    [0x441ad0, 0x441b19, "e35c84ffabc63873f835d1805304a05e6e7d725933cc303ce32892a41a1b18b2"],
    [0x4426b0, 0x4426f9, "51e160e04b90bbbd96a1695d223f1dff66a5dc116cfbfac6112392c6829e2ed1"],
    [0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"],
    [0x4783f0, 0x4783f6, "103c8e8f2c67d40ae19a57278377ec4ca48b525da4beff59a8efbdfb1285b967"],
    [0x5a8bac, 0x5a8bb8, "4ef95ffc840c7c15aa7c852c4735d06da2805ddf199fa51f0f0134f7d9fabf7d"],
  ],
  pins: [
    [0x441986, "c706ac8b5a00"], [0x441998, "885e10"],
    [0x4419a7, "e8446a0300"], [0x4419bd, "ff5008"],
    [0x441b33, "ff5008"], [0x441b6a, "ff15b0715a00"],
    [0x441b72, "894618"], [0x441b77, "ff15d4715a00"],
    [0x441b98, "c705c096660001000000"], [0x441bd4, "896e08"],
    [0x4426c4, "89560c"], [0x4426ca, "7f26"],
    [0x4426cd, "ff15b4715a00"], [0x4426d5, "894604"],
    [0x4426ef, "89460c"],
  ],
});

export const NATIVE_RAW_MEMORY_VTABLE = 0x5a8bac;

// XMemory construction/allocation/free/lock/unlock, not a heap or whole XMemory.
// memory is a live mutable record. field10 denotes ONLY byte +10; bytes +11..13
// and all unnamed storage are untouched. Pointer fields use null/0 for NULL;
// non-null OS handles, locked pointers and library results remain host-owned.
// Neither construction nor allocation creates/zeros any backing bytes.
//
// Synchronous world callbacks, looked up when reached with world as `this`:
// getShlGlobals() -> current 668a80                            [4783f0]
// updateInitGasGuage(globals)                                 [47acf0]
// getRawMemoryLibrary(libraries) -> virtual +8 result          [4419bd]
// freeRawMemory(memory) -> virtual +8, including any override  [441b33]
// globalAlloc(flags,bytes) -> handle|null/0                    [IAT 5a71b0]
// getLastError() -> ignored                                   [IAT 5a71d4]
// globalLock(handle) -> pointer|null/0                        [IAT 5a71b4]
// globalUnlock(handle) -> ignored                             [IAT 5a71ac]
// globalFree(handle) -> ignored                               [IAT 5a71d0]
// getRawMemoryErrorState() -> live {parameter,code}            [6444a8/6696c0]
// reportRawMemoryDiagnostic(formatAddress,...nativeArguments) [4098f0]
//
// The constructor does NOT itself register with an application: progress-gauge
// work and optional library virtual dispatch are explicit boundaries. Destruction,
// OS behavior, diagnostics implementation and C++ SEH are not emulated.
// Error/throw prefixes are retained; no finally, rollback, or compensating free.
const fail = name => { throw new Error(`Native raw memory requires ${name}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("a live receiver record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("a signed DWORD");
  return value;
};
const isNull = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || value === false || value === true) fail("an explicit pointer or null");
  return value;
};

export function createNativeRawMemory(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  // call(name, value) for the per-lock callbacks, without the argument array:
  // the same lookups (typeof, then the call through world[name]) and checks.
  const callOne = (name, value) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, value);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };

  function construct(memory, libraries = null) {
    memory = nativeMemoryStorage(memory);
    record(memory);
    memory.field0 = NATIVE_RAW_MEMORY_VTABLE;
    memory.field4 = null;
    memory.field8 = 0;
    memory.fieldc = 0;
    memory.field14 = 0;
    memory.field10 = 0;
    memory.field18 = null;
    if (!isNull(pointer(call("getShlGlobals")))) {
      call("updateInitGasGuage", pointer(call("getShlGlobals")));
    }
    memory.field1c = isNull(pointer(libraries)) ? null : pointer(call("getRawMemoryLibrary", libraries));
    return memory;
  }

  function allocate(memory, size, flags) {
    record(memory);
    signed(size);
    if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) fail("unsigned flags");
    if (!isNull(pointer(memory.field18))) {
      if (world?.freeRawMemory !== undefined || memory.field0 !== NATIVE_RAW_MEMORY_VTABLE) {
        call("freeRawMemory", memory);
      } else free(memory);
    }
    const osFlags = 0x2002 | ((flags & 1) ? 0x40 : 0) | ((flags & 2) ? 0x100 : 0);
    const handle = pointer(call("globalAlloc", osFlags, size > 1 ? size : 1));
    memory.field18 = handle;
    if (isNull(handle)) call("getLastError");
    if (isNull(pointer(memory.field18))) {
      const state = record(call("getRawMemoryErrorState"));
      state.parameter = String(size);
      state.code = 1;
      call("reportRawMemoryDiagnostic", 0x63ac58, 0x63e678, 0x141, 1);
      const error = new Error(`Native raw memory allocation failed (${state.code}).`);
      error.code = error.nativeCode = state.code;
      error.parameter = state.parameter;
      throw error;
    }
    memory.field8 = size;
  }

  function lock(memory, first, second) {
    record(memory);
    const handle = pointer(memory.field18);
    if (isNull(handle)) return handle;
    const count = (signed(memory.fieldc) + 1) | 0;
    memory.fieldc = count;
    if (count <= 1) {
      const locked = pointer(callOne("globalLock", handle));
      memory.field4 = locked;
      if (isNull(locked)) {
        call("reportRawMemoryDiagnostic", 0x63e6a0, memory.field8);
        memory.fieldc = (signed(memory.fieldc) - 1) | 0;
      }
    }
    return pointer(memory.field4);
  }

  function unlock(memory) {
    record(memory);
    const count = signed(memory.fieldc);
    if (count <= 0) return;
    memory.fieldc = (count - 1) | 0;
    if (count - 1 > 0) return;
    const handle = pointer(memory.field18);
    memory.field4 = null;
    callOne("globalUnlock", handle);
  }

  // lock and unlock for an XMemory receiver whose fields nativeMemoryStorage
  // installed over the span X (nativeMemoryStorageSpan(memory)), with every
  // field access made as its installed accessor makes it, without the
  // property lookup and accessor call: the same reads, writes, calls and
  // failures as lock and unlock.
  const xPointer = (memory, X, offset) => {
    if (X.direct()) { if (X.life.freed) X.access(); return X.resolvePointer(X.data.getUint32(offset, true)); }
    return X.memory.readPointer(memory, offset);
  };
  const xWord = (memory, X, offset) => {
    if (X.direct()) { if (X.life.freed) X.access(); return X.data.getInt32(offset, true); }
    return offset === 12 ? memory.fieldc : memory.field8;
  };
  const xSetCount = (memory, X, value) => {
    if (X.direct()) { if (X.life.freed) X.access(); X.data.setInt32(12, value, true); }
    else memory.fieldc = value;
  };
  function lockSpan(memory, first, second, X) {
    record(memory);
    const handle = pointer(xPointer(memory, X, 24));
    if (isNull(handle)) return handle;
    const count = (signed(xWord(memory, X, 12)) + 1) | 0;
    xSetCount(memory, X, count);
    if (count <= 1) {
      const locked = pointer(callOne("globalLock", handle));
      X.memory.writePointer(memory, 4, locked);
      if (isNull(locked)) {
        call("reportRawMemoryDiagnostic", 0x63e6a0, xWord(memory, X, 8));
        xSetCount(memory, X, (signed(xWord(memory, X, 12)) - 1) | 0);
      }
    }
    return pointer(xPointer(memory, X, 4));
  }

  function unlockSpan(memory, X) {
    record(memory);
    const count = signed(xWord(memory, X, 12));
    if (count <= 0) return;
    xSetCount(memory, X, (count - 1) | 0);
    if (count - 1 > 0) return;
    const handle = pointer(xPointer(memory, X, 24));
    X.memory.writePointer(memory, 4, null);
    callOne("globalUnlock", handle);
  }

  function free(memory) {
    record(memory);
    while (signed(memory.fieldc) > 0) unlock(memory);
    const handle = pointer(memory.field18);
    if (!isNull(handle)) call("globalFree", handle);
    memory.field18 = null;
    memory.field8 = 0;
    memory.fieldc = 0;
  }

  return { construct, allocate, lock, unlock, lockSpan, unlockSpan, free };
}
