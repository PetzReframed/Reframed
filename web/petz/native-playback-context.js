import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import { resolveNativeStack } from "./native-stack-storage.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// UpdateRequestedFudgerList [4813a0,48146b): 203 bytes through final RET,
// 41029470e920107108e86412880dcacd0852bd73261174a2efdb7e4d6b3ec05d.
// Its jump/selector tables [48146c,48148e): 34 bytes,
// 6de1f7902cd71e29d7adb0ec001c4d119f5effd88a0f9a9982b0ba6cba16315c.
// PopStackList [47f770,47f7a9): 57 bytes through RET,
// 52fceef855c68d999325ca204d799e0fcd5fbd66ce9d0637e7e652e5219a7c11.
// Pins: 4813b3=f3ab (clear 59), 4813bc=7d1b (SIGNED comparison),
// 4813cf=898c82482c0000, 481440=81c1b8000000 (stride 184),
// 47f777=8981642d0000, 47f784=898118340000,
// 47f78a=8b9118340000 (capture active BEFORE reading saved fields),
// 47f796=898128300000, 47f7a2=898130300000.
// PetSprite vtable 5b7e28 +12c = 5b7f54 contains 70f74700.
//
// requestedFudgers is existing writable backing storage for 59 pointers at
// +2c48. Null means native NULL; selected identities are actor.fudgers keys.
// Selection computes addresses, never reads/changes the Fudger records.
// Thus no Fudger fields (or even records) are required until a consumer reads
// them. Individual types 0..58; pairs 59=>6,7, 60=>8,9, 61=>19,20;
// 72=>all; every other nonnegative signed i32 clears without selecting.
// Negative types take the native individual branch and write BEFORE the list:
// unsupported out-of-projection memory writes throw AFTER clearing, not no-op.
//
// stackSlots/stacks/activeStack project +3400/+3418 identities, not copies.
// Pop decrements field2d64, selects the slot, restores field3028 from field88,
// then field3030 from field8c. No cursor/savedPositions mutation, no
// Stack::RestoreState call, no zero-depth guard, no NULL fallback.
// Missing reached data throws; earlier native writes remain visible.
// World is accepted for the common factory signature; neither body calls it.
export const NATIVE_REQUESTED_FUDGER_OFFSETS = Object.freeze(
  Array.from({ length: 59 }, (_, index) => 0x1e0 + index * 0xb8),
);

export function createNativePlaybackContext(actor, world) {
  const fail = message => { throw new Error(`Native playback context ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      fail(`requires signed i32 ${name}`);
    }
    return value;
  };
  const data = () => record(actor?.stackReset, "actor.stackReset");
  const stack = (records, id) => {
    if (id === null || id === undefined) fail("requires non-null selected stack");
    return record(resolveNativeStack(records, id), `stack ${id}`);
  };

  function updateRequestedFudgerList(type) {
    const pointers = data().requestedFudgers;
    if (!Array.isArray(pointers) || pointers.length < 59) {
      fail("requires requestedFudgers backing for 59 pointers");
    }
    for (let index = 0; index < 59; index++) pointers[index] = null;
    integer(type, "FudgerType");
    const select = index => {
      const key = `0x${NATIVE_REQUESTED_FUDGER_OFFSETS[index].toString(16)}`;
      pointers[index] = nativeRuntimeMemoryFor(actor) ? actor.fudgers[key] : key;
    };
    if (type < 59) {
      if (type < 0) fail("cannot project negative FudgerType write before requestedFudgers");
      select(type);
    } else if (type === 59) {
      select(6);
      select(7);
    } else if (type === 60) {
      select(8);
      select(9);
    } else if (type === 61) {
      select(19);
      select(20);
    } else if (type === 72) {
      for (let index = 0; index < 59; index++) select(index);
    }
  }

  function popStackList() {
    const state = record(actor?.execution, "actor.execution");
    const depth = (integer(state.field2d64, "field2d64") - 1) | 0;
    state.field2d64 = depth;
    const records = data(), slots = records.stackSlots;
    if (!Array.isArray(slots)) fail("requires stackSlots");
    if (depth < 0 || depth >= slots.length) fail("requires backed stack slot after decrement");
    const id = slots[depth];
    if (id === undefined) fail(`requires stackSlots[${depth}]`);
    records.activeStack = id;
    // EAX retains the selected pointer; EDX captures the active pointer before
    // either saved value is read. Do not re-read activeStack after field3028.
    const otherId = records.activeStack;
    const selected = stack(records, id), other = stack(records, otherId);
    state.field3028 = integer(selected.field88, "stack.field88");
    state.field3030 = integer(other.field8c, "stack.field8c");
  }

  return { updateRequestedFudgerList, popStackList };
}
