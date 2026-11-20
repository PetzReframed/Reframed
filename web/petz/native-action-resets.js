import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { isNativeBreedVtable } from "./native-breed-startup-values.js";
import { clearNativeReferenceTarget } from "./native-reference-link.js";
import { createNativePettingContact } from "./native-petting-contact.js";

// Native bodies (inclusive RET, excluding alignment), SHA-256:
// 004f5a70, 295 bytes: ea403b431c27e7f3c169e7ab66e1ae138c4ed9499ce48b100bfa5648e1acf9e5
// 004f5ba0, 151 bytes: ae333dc0ce4e434802fbfc1c2a923cae060d51263486c6bf9838c66a4aea4e8f
// 004f5c40,  31 bytes: f580816e1ed9dc96f32b609b1d4406d6783e1abc78d5293511f631fdb1f84ae8
// Pins: 004f5a76=8b86043e0000; 004f5ab4=39580c; 004f5b29=ff90e8000000;
// 004f5bde=c786803c000019fcffff; 004f5c10=39580c; 004f5c51=ff90e8000000.
export function createNativeActionResets(actor, world) {
  const native = nativeRuntimeMemoryFor(actor) !== null && isNativeBreedVtable(actor?.execution?.field0);
  if (!native) resolveSpriteTarget(actor);
  if ((!native && actor?.kind !== "pet") || !actor.execution || typeof actor.execution !== "object") {
    throw new Error("Native action resets require a pet actor with execution fields.");
  }
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native action resets require ${name}.`);
    return world[name](...args);
  };
  const integer = (value, name) => {
    if (!isSignedInteger(value)) throw new Error(`Native action resets require signed ${name}.`);
    return value;
  };
  // PetSprite vtable 005b7e28 +0xe8 -> 0057d6d0, MapFromUBall(UBall).
  // Resolve every selector live; readActionValue is the world's MapFromUBall adapter.
  const readActionValue = selector => integer(native && world?.readActionValue === undefined
    ? createNativePettingContact(actor, world).getModelBall(selector)
    : call("readActionValue", actor, selector), "readActionValue");
  const clearReference = offset => {
    if (native && world?.getSmartReferenceTarget === undefined) {
      clearNativeReferenceTarget(actor.execution[`field${offset.toString(16)}`]);
      return;
    }
    const target = call("getSmartReferenceTarget", actor, offset);
    resolveSpriteTarget(target);
    if (target === null) return;
    const linked = call("isSmartReferenceLinked", actor, offset);
    if (typeof linked !== "boolean") {
      throw new Error("Native action resets require boolean isSmartReferenceLinked.");
    }
    // The owner performs prev->next=next, next->prev=prev, node->next=node,
    // node->prev=node, in that order. We neither synthesize nor own intrusive links.
    if (linked) call("unlinkSmartReference", actor, offset);
    // The +0xc pointer store is external too: execution snapshots contain only scalars.
    call("setSmartReferenceTarget", actor, offset, null);
  };
  function resetLocomoteVariables() {
    const state = actor.execution;
    // 004f5a76 loads this DWORD before the first store (unlike decompiler order).
    const speed = integer(state.field3e04, "field3e04");
    state.field3d6c = 1;
    state.field3d5c = speed;
    state.field3d64 = 128;
    state.field3d68 = 128;
    state.field3d60 = -128;
    state.flag3d71 = 1;
    clearReference(0x3dd8);
    state.flag3d70 = 0;
    state.flag3d72 = 0;
    state.flag3d73 = 0;
    state.flag3d74 = 0;
    state.flag3d75 = 0;
    state.field3d80 = 0;
    state.field3d78 = 10000;
    state.flag3d7c = 0;
    state.flag3d7d = 0;
    state.field3da4 = 0;
    state.field3da8 = 0;
    state.field3dac = 0;
    state.field3db0 = readActionValue(0);
    state.field3cb0 = readActionValue(3);
    state.flag3db4 = 1;
    state.field3db8 = 0;
    state.field3dbc = 0;
    state.field3dc0 = 0;
    state.field3d84 = 0;
    state.flag3d88 = 0;
    state.field3d8c = -1;
    state.flag3dc4 = 0;
    state.field3d90 = 0;
    state.field3d94 = 0;
    state.field3d98 = 0;
    state.field3d9c = 0;
  }
  function resetDockingVariables() {
    const state = actor.execution;
    state.field3c6c = 1;
    state.flag3c74 = 0;
    state.field3c78 = readActionValue(0x16);
    state.field3c7c = readActionValue(0x11);
    state.field3c80 = -999;
    state.field3c84 = 0;
    state.field3c88 = 0;
    state.field3cb0 = readActionValue(3);
    state.field3c70 = 2;
    clearReference(0x4b20);
  }
  function resetPickUpVariables() {
    const state = actor.execution;
    state.field3cbc = 0;
    state.field3cc0 = readActionValue(3);
  }
  return { resetLocomoteVariables, resetDockingVariables, resetPickUpVariables };
}
