import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { NATIVE_STACK_VTABLE } from "./native-stack-storage.js";

// Stack48d5c0 and deleting virtual48d520. Original saved-state depth is live;
// each header is freed before its data, then the current words and optional root.
// The field84 diagnostic calls4098f0 (RET), so it requires no invented backend.
// These bodies have no exception handler; failures retain the completed prefix.
const fail = detail => { throw new Error(`Native stack destruction requires ${detail}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
  return value;
};
const nil = value => value === null || value === 0;
export function createNativeStackDestruction(world) {
  function free(stack, pointer) {
    const callback = world?.freeNativePetConstruction ?? nativeRuntimeMemoryFor(stack)?.hostServices.freeNativePetConstruction;
    if (typeof callback !== "function") fail("freeNativePetConstruction");
    const result = callback.call(world, pointer);
    if (result && typeof result.then === "function") fail("synchronous freeNativePetConstruction");
  }
  function clear(stack, name, index) {
    const slots = stack[name];
    if (!Array.isArray(slots) || index >= slots.length || index >= 10) fail("backed saved-state slot");
    const pointer = slots[index];
    if (pointer === undefined) fail("saved-state pointer or null");
    if (!nil(pointer)) { free(stack, pointer); slots[index] = null; }
  }
  function destroy(stack) {
    if (!stack || typeof stack !== "object" || Array.isArray(stack)) fail("stack record");
    let count = signed(stack.field4);
    stack.field0 = NATIVE_STACK_VTABLE;
    for (let index = 0; index < count; index++) {
      clear(stack, "savedStates", index);
      clear(stack, "savedWords", index);
      count = signed(stack.field4);
    }
    signed(stack.field84); // diagnostic-only read;4098f0 is RET
    const heap = nativeRuntimeMemoryFor(stack);
    const words = heap ? heap.readPointer(stack, 0x9c) : stack.words;
    if (words === undefined) fail("words pointer or null");
    if (!nil(words)) { free(stack, words); stack.words = null; }
  }
  function deleteStack(stack, flags = 1) {
    if (!Number.isInteger(flags) || flags < 0 || flags > 0xffffffff) fail("unsigned deleting flags");
    destroy(stack);
    if (flags & 1) free(stack, stack);
    return stack;
  }
  return { destroy, deleteStack };
}
