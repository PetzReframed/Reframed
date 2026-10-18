import { NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";

// Original executable and fresh pyghidra-live-cache-destruction.json.
// Deleting wrapper 4419e0 additionally verified directly from native PE bytes:
// inlined 441a60 body, flags&1, receiver pushed to PetzDelete463fe0, return this.
// PE import names independently resolve 5a71ac=GlobalUnlock, 5a71d0=GlobalFree.
// Ranges have exclusive ends and exclude alignment padding.
export const NATIVE_MEMORY_DESTRUCTION_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x4419e0, 0x441a5a, "08684e086766234b5315159f3edced945108016922c710118d1a75c29ac0cc4c"],
    [0x441a60, 0x441ac6, "1e3175b70f7833ae70268b6386c1edef1f48f1b5c3bc4e124054bfaa38478e2b"],
    [0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"],
    [0x463fe0, 0x463fed, "4726aaff10c190014e9717755951bcff4bd975aac582391c78bb14f76d3aa52c"],
    [0x5a8bac, 0x5a8bb8, "4ef95ffc840c7c15aa7c852c4735d06da2805ddf199fa51f0f0134f7d9fabf7d"],
  ],
  pins: [
    [0x4419e9, "c706ac8b5a00"], [0x441a24, "ff15d0715a00"],
    [0x441a43, "f644240c01"], [0x441a48, "740956e890250200"],
    [0x441a53, "8bc65f5ec20400"], [0x463fe0, "8b44240450ff15f0735a0059c3"],
    [0x5a8bac, "e0194400201b4400d01a4400"],
    [0x441a69, "c706ac8b5a00"], [0x441a7b, "8b1dac715a00"],
    [0x441a8e, "897e04"], [0x441a92, "ffd3"],
    [0x441aa4, "ff15d0715a00"], [0x441aaa, "897e18897e08897e0c"],
    [0x441abc, "6a01ff12"], [0x441ac0, "897e1c"],
    [0x44270a, "89410c"], [0x442712, "c7410400000000"],
    [0x44271a, "ff15ac715a00"],
  ],
});

// Live XMemory records use native-raw-memory's fields and host-owned pointers.
// Synchronous hooks (this=world), resolved only when reached:
// globalUnlock(handle)                 [IAT 5a71ac; result ignored]
// globalFree(handle)                   [IAT 5a71d0; result ignored]
// deleteRawMemoryLibrary(library, 1)    [field1c virtual +0; result ignored]
// freeRawMemoryObject(memory)          [PetzDelete463fe0; result ignored]
// These are browser-handle boundaries, not OS execution or invented heap state.
// destroy is the non-deleting destructor: it does NOT release its receiver.
// deleteMemory(memory, flags) destroys, conditionally frees the receiver when
// flags&1, then returns that same receiver. No guessed array-delete branch.
// No backing-byte zeroing, library guessing, rollback, or exception cleanup.
const fail = detail => { throw new Error(`Native memory destruction requires ${detail}.`); };
const receiver = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("a live receiver record");
};
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("a signed DWORD");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("an explicit pointer or null");
  return value;
};
const isNull = value => value === null || value === 0;

export function createNativeMemoryDestruction(world) {
  const call = (name, ...args) => {
    const hook = world?.[name];
    if (typeof hook !== "function") fail(name);
    const result = hook.call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
  };

  function unlock(memory) {
    receiver(memory);
    const count = signed(memory.fieldc);
    if (count > 0) {
      memory.fieldc = count - 1;
      if (count - 1 < 1) {
        const handle = pointer(memory.field18);
        memory.field4 = null;
        call("globalUnlock", handle);
      }
    }
  }

  function releaseHandle(memory) {
    let count = signed(memory.fieldc);
    while (count > 0) {
      memory.fieldc = count - 1;
      if (count - 1 < 1) {
        const handle = pointer(memory.field18);
        memory.field4 = null;
        call("globalUnlock", handle);
      }
      count = signed(memory.fieldc);
    }
    const handle = pointer(memory.field18);
    if (!isNull(handle)) call("globalFree", handle);
    memory.field18 = null;
    memory.field8 = 0;
    memory.fieldc = 0;
  }

  function destroy(memory) {
    receiver(memory);
    memory.field0 = NATIVE_RAW_MEMORY_VTABLE;
    if (!isNull(pointer(memory.field18))) releaseHandle(memory);
    const library = pointer(memory.field1c);
    if (!isNull(library)) {
      call("deleteRawMemoryLibrary", library, 1);
      memory.field1c = null;
    }
  }

  function deleteMemory(memory, flags) {
    if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) fail("unsigned flags");
    destroy(memory);
    if (flags & 1) call("freeRawMemoryObject", memory);
    return memory;
  }

  return { destroy, unlock, deleteMemory };
}
