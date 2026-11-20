import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";
import { createNativeMemoryLoading } from "./native-memory-loading.js";
import { createNativeMemoryDestruction } from "./native-memory-destruction.js";
import { nativeLnzResourceVector } from "./native-lnz-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

export const NATIVE_LNZ_RESOURCE_EVIDENCE = Object.freeze({
  executableSha256: "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab",
  ranges: [
    [0x433120, 0x4332c1, "a1a6043d4cfed9f9e06fcad1ce5831aad3d29d3edeba52c6dff4c0b6bf1fa1b3"],
    [0x434380, 0x43442e, "95d6f919e2d1d2d9d4b0613630b151f66b548103e00753c671f35ad7be9af742"],
    [0x434430, 0x4344af, "9e59aae32497016bc6c2de35285ac1cd5f4ff82fe4704150f7b118f2437b2b77"],
    [0x4427e0, 0x442819, "37b875146339f8e24c72946d5f3de53aa14dbf12e32ad90adc71fe1ca7424492"],
    [0x433080, 0x433119, "ec557c8db60afb4a56930d5e1932eb348029ee566bac913a2e1318e6bdb3672d"],
    [0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"],
  ],
});

// 433120 owns section.field170: {field0:Array<XMemory>,field4:count,field8:capacity}.
// field18c is NOT that vector: it is section.field17c.field10 (selected header).
// read returns the owned resource's locked byte pointer, retaining one lock.
// reset is direct442700; destroy is virtual+0(flags), defaulting to4419e0.
// bind4427e0 frees memory before deleting/cloning the library, even for NULL.
//
// Reached world ABI: allocateNativePetConstruction(bytes), freeNativePetConstruction;
// getRawMemoryLibrary(libraries), deleteRawMemoryLibrary(library,1);
// destroyRawMemory(memory,flags), allocateRawMemory(memory,size,flags), freeRawMemory:
// optional virtual overrides for known XMemory, REQUIRED for unknown tables.
// Other hooks are native-raw-memory/loading/destruction's synchronous ABI.
// Diagnostics: the trace 4098f0 ("%s(%d) : Petz Exception %d thrown", empty in the
// release game), which the world serves as reportRawMemoryDiagnostic(format,file,
// line,liveCode); a world with reportNativeLnzSectionsDiagnostic (tests) gets that.
// Constructor/vector growth precede the ErrorType handler; only the resource
// binding/loading/copy/last-lock region removes its appended slot on nativeCode.
//
// Native434380 shallow-copies ownership, then destroys the old records. This
// can invalidate copied handles/libraries. Do not silently repair it with a
// transfer, clone, or fresh load; host handles must expose their real lifetime.
const fail = name => { throw new Error(`Native LnZ resource requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live record");
  return value;
};
const integer = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const slot = (backing, index) => {
  if (!Array.isArray(backing) || index < 0 || index >= backing.length) fail("allocated 0x20-byte resource slot");
  return record(backing[index]);
};
const storage = new WeakMap();
const copied = ["field4", "field8", "fieldc", "field10", "field14", "field18", "field1c"];

// Allocator adapter, not an allocator: supplied bytes remain caller-owned.
// Unconstructed slots preserve allocator bytes until native zero-initialization.
export function createNativeLnzResourceStorage(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length % 0x20 !== 0) fail("whole 0x20-byte resource storage");
  if (nativeRuntimeMemoryFor(bytes)) return nativeLnzResourceVector(bytes);
  return Array.from({ length: bytes.length / 0x20 }, (_, index) => {
    const backing = bytes.subarray(index * 0x20, (index + 1) * 0x20);
    const view = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    const memory = {};
    for (const [name, offset, width] of [
      ["field0", 0, 4], ["field8", 8, 4], ["fieldc", 12, 4],
      ["field10", 16, 1], ["field11", 17, 1], ["field12", 18, 1], ["field13", 19, 1],
      ["field14", 20, 4],
    ]) {
      Object.defineProperty(memory, name, { enumerable: true,
        get: () => width === 1 ? view.getUint8(offset) : view.getInt32(offset, true),
        set: value => width === 1 ? view.setUint8(offset, value) : view.setInt32(offset, value, true),
      });
    }
    storage.set(memory, backing);
    return memory;
  });
}

export function createNativeLnzResource(world) {
  const raw = createNativeRawMemory(world);
  const loading = createNativeMemoryLoading(world);
  const destruction = createNativeMemoryDestruction(world);
  const call = (name, ...args) => {
    const hook = world?.[name];
    if (typeof hook !== "function") fail(name);
    const result = hook.call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const zero = memory => {
    nativeRuntimeMemoryFor(memory)?.bytes(memory).fill(0);
    storage.get(memory)?.fill(0);
    for (const field of ["field0", ...copied, "field11", "field12", "field13"]) memory[field] = 0;
  };
  const free = memory => {
    if (world?.freeRawMemory === undefined && memory.field0 === NATIVE_RAW_MEMORY_VTABLE) raw.free(memory);
    else call("freeRawMemory", memory);
  };
  function destroy(memory, flags = 0) {
    record(memory);
    if (world?.destroyRawMemory === undefined && memory.field0 === NATIVE_RAW_MEMORY_VTABLE) {
      return destruction.deleteMemory(memory, flags);
    }
    return call("destroyRawMemory", memory, flags);
  }
  function reset(memory) {
    raw.unlock(record(memory));
  }
  function bind(memory, libraries) {
    record(memory);
    free(memory);
    const previous = pointer(memory.field1c);
    if (!nil(previous)) {
      call("deleteRawMemoryLibrary", previous, 1);
      memory.field1c = null;
    }
    memory.field1c = nil(pointer(libraries)) ? null : pointer(call("getRawMemoryLibrary", libraries));
  }
  function reserve(vector, requested) {
    record(vector); integer(requested);
    const capacity = integer(vector.field8);
    if (requested <= capacity) return;
    const old = pointer(vector.field0);
    const grown = Math.max(requested, 1, (capacity * 2) | 0);
    vector.field8 = grown;
    const allocated = nativeLnzResourceVector(pointer(call("allocateNativePetConstruction", (grown * 0x20) >>> 0)));
    const initialCount = integer(vector.field4) >>> 0;
    vector.field0 = allocated;
    for (let i = 0; i < initialCount; i++) zero(slot(allocated, i));
    for (let i = 0; i < initialCount; i++) raw.construct(slot(allocated, i), null);
    const count = integer(vector.field4), destination = vector.field0;
    for (let i = 0; i < count; i++) {
      const from = slot(old, i), to = slot(destination, i);
      for (const field of copied) to[field] = from[field];
    }
    const destroyedCount = integer(vector.field4) >>> 0;
    for (let i = 0; i < destroyedCount; i++) destroy(slot(old, i), 0);
    if (!nil(old)) call("freeNativePetConstruction", old);
  }
  function read(section, name, libraries, text = null) {
    const vector = record(record(section).field170);
    reserve(vector, (integer(vector.field4) + 1) | 0);
    const next = (integer(vector.field4) + 1) | 0;
    vector.field4 = next;
    const memory = slot(vector.field0, next - 1);
    zero(memory);
    raw.construct(memory, null);
    try {
      bind(memory, libraries);
      if (!nil(pointer(text))) {
        if (!(text instanceof Uint8Array) || text.indexOf(0) < 0) fail("NUL-terminated supplied text bytes");
        const length = text.indexOf(0) + 1;
        if (world?.allocateRawMemory === undefined && memory.field0 === NATIVE_RAW_MEMORY_VTABLE) {
          raw.allocate(memory, length, 0);
        } else call("allocateRawMemory", memory, length, 0);
        const locked = raw.lock(memory, 0, 0);
        const destination = locked instanceof DataView
          ? new Uint8Array(locked.buffer, locked.byteOffset, locked.byteLength) : locked;
        if (!(destination instanceof Uint8Array) || destination.length < length) fail("writable locked text bytes");
        destination.set(text.subarray(0, length));
        raw.unlock(memory);
      } else {
        loading.load(memory, name, "rt", 4, 1);
      }
      return raw.lock(memory, 0, 0);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      const live = record(section.field170);
      live.field4 = (integer(live.field4) - 1) | 0;
      destroy(slot(live.field0, live.field4), 0);
      const state = record(call("getRawMemoryErrorState"));
      call(world?.reportNativeLnzSectionsDiagnostic === undefined ? "reportRawMemoryDiagnostic" : "reportNativeLnzSectionsDiagnostic", 0x63ac58, 0x63e0d8, 0x9e, integer(state.code));
      const thrown = new Error("Native LnZ resource acquisition failed.");
      thrown.nativeCode = integer(record(call("getRawMemoryErrorState")).code);
      throw thrown;
    }
  }
  return { read, reset, destroy, bind, reserve };
}
