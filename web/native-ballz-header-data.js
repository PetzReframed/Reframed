import { createNativeRawMemory, NATIVE_RAW_MEMORY_VTABLE } from "./native-raw-memory.js";

// InitBallSize452640..45268c and _PurgeAllBallData452690..4526e5.
// Actual locked BHD memory supplies signed WORD sizes at26 and registered
// cached BDT object pointers at496. Purge frees BDT CONTENTS, not the objects
// or BHD pointer slots. Both loops reread native counts after each iteration.
// Header lock/unlock uses the existing actor-first overrides; other services
// are shared actor-free. Unlock rereads node.field164 and runs only on success.
// Zero/nonpositive counts still lock/unlock without dereferencing locked bytes.
const fail = name => { throw new Error(`Native Ballz header data requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => { if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record"); return value; };
const signed = value => { if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed count"); return value; };
const pointer = value => { if (value === undefined || typeof value === "boolean") fail("explicit pointer or null"); return value; };
function bytes(value) {
  if (value instanceof DataView) return value;
  if (value instanceof Uint8Array) return new DataView(value.buffer, value.byteOffset, value.byteLength);
  fail("locked BHD bytes");
}
export function createNativeBallzHeaderData(actor, world) {
  const memory = createNativeRawMemory(world);
  function call(name, ...args) {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const lock = node => world?.lockNativeBallzHeader === undefined
    ? memory.lock(node.field164, 0, 0) : call("lockNativeBallzHeader", actor, node.field164, 0, 0);
  const unlock = node => world?.unlockNativeBallzHeader === undefined
    ? memory.unlock(node.field164) : call("unlockNativeBallzHeader", actor, node.field164);
  function sizes(node, destination) {
    record(node);
    const locked = lock(node);
    if (signed(node.field150) > 0) {
      const data = bytes(locked);
      for (let index = 0; ; index++) {
        const value = data.getInt16(0x26 + index * 2, true);
        if ((!Array.isArray(destination) && !(destination instanceof Int32Array)) || index >= destination.length) fail("allocated size DWORD");
        destination[index] = value;
        if (index + 1 >= signed(node.field150)) break;
      }
    }
    unlock(node);
  }
  function purge(node) {
    record(node);
    const locked = lock(node);
    if (signed(node.field15c) > 0) {
      const data = bytes(locked);
      for (let index = 0; ; index++) {
        const token = data.getUint32(0x496 + index * 4, true);
        if (token !== 0) {
          const entry = record(call("resolveRawMemoryPointer", token));
          if (!nil(pointer(entry.field18))) {
            if (world?.freeRawMemory === undefined && entry.field0 === NATIVE_RAW_MEMORY_VTABLE) memory.free(entry);
            else call("freeRawMemory", entry);
          }
        }
        if (index + 1 >= signed(node.field15c)) break;
      }
    }
    unlock(node);
  }
  return { sizes, purge };
}
