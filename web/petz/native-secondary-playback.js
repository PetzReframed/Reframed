import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativeStackEffects} from './native-stack-effects.js';
import { resolveNativeStack } from "./native-stack-storage.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PopScript [4826c0,48535e), 11422 bytes:
// 9565982bc4b1abcd1211e827453e88bd9616b539bd885b751cf866b334eb5e61.
// Secondary phase [484d0e,48513c), 1070 bytes:
// 40e88d70846e2840d4b5b3bb092c1d1a792ce657e931b79f60950ea90412e9a9.
// Jump/selector tables [4854dc,485549), 109 bytes:
// f85c9810f896e529fe9fb9be575fda04a6287e374e1e781cd5e2546c6b558396.
// Pins: 484d2c=8b874cf9ffff; 484d85=ff92b8000000;
// 484dab=c68433b82d000000; 485035=8b8e18340000;
// 48502c=8984ae682d0000; 485110=8b874cf9ffff898750feffff89af64feffff.
//
// actor.execution uses signed DWORD fieldHEX and unsigned byte flagHEX.
// field2d54 is the live slot count (at most five backed slots). For slot i,
// actual scalar names are field<base+4*i in hex>, NOT arrays:
// 2d68=reference frame/negative inactive, 2d7c=restart action,
// 2d90=repeats, 2da4=condition result, 326c=reference output, 3280=frame output.
// Layer bytes remain the packed field2db8 (four bytes) and flag2dbc (fifth).
// stackReset.secondaryStacks[i] projects +341c+4*i as an ID into .stacks;
// .activeStack remains the PRIMARY pointer at +3418. Stack records use words,
// field90 (logical end), field98 (cursor), field84, savedPositions (ten slots).
// No queue copies or eager validation; only reached memory is required.
//
// World callbacks are synchronous, with world as `this` and actor first:
// resolveStackRand(actor, stack) -> i32, owns the entire RAND cursor advance.
// getStackVerbOperandCount(actor, opcode) -> i32, actual descriptor count.
// skipStackOperands(actor, stack, count) -> void, native Stack::Skip.
// handleStackSoundVerb(actor, opcode, stack) -> boolean.
// skipStackLoop(actor, stack) -> void, native SkipToEndOfLoop.
// evaluateStackCondition(actor, a, b) -> signed i32.
// restartSecondaryStack(actor, action, -1, repeats, slot, -1) -> void:
// optional override; shared actors use native PushLayeredAction480690.
// Legacy projections still require an explicit real queue restart provider.
// All pointers/counts are reloaded where x86 reloads them after callbacks.
// Lookahead saves/restores only the cursor, NOT random state; a reached RAND
// draws again on subsequent execution. Skip's descriptor count is re-read
// after the call, as at 484fe5. Failed scans retain partial saves/mutations.
//
// stepCommands(context) -> {continuation:0x48513c}; context is caller-owned
// but unused by this phase. No layer-byte copy, frame pass, or native RET.
// Nonpositive field2d54 is an inert call (native jumps straight to 485163).
// Explicit bounds reject unprojected memory only when reached. A shared
// 4096-iteration budget also rejects native command/scan loops without progress.
export const NATIVE_SECONDARY_PLAYBACK_SCOPE = Object.freeze({
  entry: 0x484d0e, continuation: 0x48513c, instructionLimit: 4096,
  opcodes: Object.freeze([0x40000009, 0x40000032, 0x4000003e,
    0x40000056, 0x40000059, 0x4000005d]),
});

export function createNativeSecondaryPlayback(actor, world) {
  const fail = message => { throw new Error(`Native secondary playback ${message}.`); };
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      fail(`requires ${name} in ${low}..${high}`);
    }
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const state = record(actor?.execution, "actor.execution");
  const read = name => integer(state[name], name);
  const slotIndex = index => integer(index, "secondary slot index", 0, 4);
  const field = (base, index) => `field${(base + 4 * slotIndex(index)).toString(16)}`;
  const data = () => record(actor.stackReset, "actor.stackReset");
  const stackById = (records, id) => {
    if (id === null || id === undefined) fail("requires allocated stack identity");
    return record(resolveNativeStack(records, id), "stack record");
  };
  const secondary = index => {
    slotIndex(index);
    const records = data();
    if (!Array.isArray(records.secondaryStacks)) fail("requires secondaryStacks");
    return stackById(records, records.secondaryStacks[index]);
  };
  const primary = () => {
    const records = data();
    return stackById(records, records.activeStack);
  };
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      if(name==="restartSecondaryStack")return createNativeLayeredActions(actor,world).pushLayeredAction(...args);
      if(name==="handleStackSoundVerb")return createNativeStackEffects(actor,world).handleSoundVerb(...args);
      if(name==="skipStackLoop")return createNativeStackEffects(actor,world).skipToEndOfLoop(...args);
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const stackRead = (stack, name) => integer(stack[name], `stack.${name}`);
  const operand = stack => {
    const cursor = stackRead(stack, "field98"), words = stack.words;
    if (!Array.isArray(words)) fail("requires stack.words");
    integer(cursor, "backing word index", 0, words.length - 1);
    const word = integer(words[cursor], "stack word");
    if (word === 0x4000002f) return integer(call("resolveStackRand", stack), "resolved word");
    stack.field98 = (cursor + 1) | 0;
    return word;
  };
  const count = opcode => integer(call("getStackVerbOperandCount", opcode), "descriptor count");
  const setLayer = (index, enabled) => {
    slotIndex(index);
    if (index === 4) state.flag2dbc = enabled;
    else {
      const shift = index * 8;
      state.field2db8 = (read("field2db8") & ~(255 << shift)) | (enabled << shift);
    }
  };
  const exhausted = (index, onEntry) => {
    const repeatsField = field(0x2d90, index);
    const repeats = (read(repeatsField) - 1) | 0;
    state[repeatsField] = repeats;
    if (repeats > 0) {
      if (repeats === 998) state[repeatsField] = 999;
      const remaining = read(repeatsField), action = read(field(0x2d7c, index));
      call("restartSecondaryStack", action, -1, remaining, index, -1);
    } else {
      state[field(0x3280, index)] = -1;
      state[field(0x326c, index)] = -1;
      state[field(0x2d68, index)] = -1;
      state[field(0x2d7c, index)] = -1;
      if (onEntry) setLayer(index, 0);
    }
  };

  function stepCommands(context = null) {
    let operations = 0;
    const progress = () => {
      if (++operations > NATIVE_SECONDARY_PLAYBACK_SCOPE.instructionLimit) {
        fail("exceeded bounded progress (4096)");
      }
    };
    const lookahead = index => {
      let stack = secondary(index);
      const depth = (stackRead(stack, "field84") + 1) | 0;
      stack.field84 = depth;
      const cursor = stackRead(stack, "field98");
      integer(depth, "saved cursor depth", 0, 9);
      if (!Array.isArray(stack.savedPositions)) fail("requires stack.savedPositions");
      stack.savedPositions[depth] = cursor;
      stack = secondary(index);
      let remaining = (stackRead(stack, "field90") - stackRead(stack, "field98")) | 0;
      let value = -1;
      while (remaining !== 0) {
        progress();
        stack = secondary(index);
        if (stackRead(stack, "field90") <= stackRead(stack, "field98")) {
          remaining = 0;
          break;
        }
        value = operand(stack);
        if (value < 0x40000000) break;
        const size = count(value);
        call("skipStackOperands", secondary(index), size);
        remaining = (remaining + (-1 - count(value))) | 0;
      }
      stack = secondary(index);
      const savedDepth = integer(stackRead(stack, "field84"), "saved cursor depth", 0, 9);
      if (!Array.isArray(stack.savedPositions)) fail("requires stack.savedPositions");
      stack.field98 = integer(stack.savedPositions[savedDepth], "saved cursor");
      stack.field84 = (stackRead(stack, "field84") - 1) | 0;
      return remaining === 0 ? 0 : value;
    };

    for (let index = 0; index < read("field2d54"); index++) {
      if (read(field(0x2d68, index)) < 0) continue;
      let stack = secondary(index);
      if (stackRead(stack, "field90") <= stackRead(stack, "field98")) {
        exhausted(index, true);
        continue;
      }
      for (;;) {
        progress();
        const opcode = operand(stack);
        if (opcode < 0x40000000) {
          state[field(0x326c, index)] = read(field(0x2d68, index));
          state[field(0x3280, index)] = opcode;
          break;
        }
        switch (opcode) {
          case 0x40000009: {
            const bit = operand(secondary(index));
            state.field306c = read("field306c") | (1 << bit);
            break;
          }
          case 0x40000032:
          case 0x4000005d: {
            const target = operand(primary());
            setLayer(target === -1 ? index : target, opcode === 0x4000005d ? 1 : 0);
            break;
          }
          case 0x4000003e: {
            let value = operand(secondary(index));
            let target = operand(secondary(index));
            if (target === -1) target = index;
            if (value === -1) value = lookahead(target);
            state[field(0x2d68, target)] = value;
            break;
          }
          case 0x40000056: {
            const a = operand(secondary(index)), b = operand(secondary(index));
            const result = integer(call("evaluateStackCondition", a, b), "condition result");
            state[field(0x2da4, index)] = result;
            if (result === 0) call("skipStackLoop", secondary(index));
            break;
          }
          case 0x40000059:
            if (read(field(0x2da4, index)) !== 0) call("skipStackLoop", secondary(index));
            break;
          default: {
            const handled = call("handleStackSoundVerb", opcode, secondary(index));
            if (typeof handled !== "boolean") fail("requires boolean sound result");
            if (!handled) {
              const size = count(opcode);
              call("skipStackOperands", secondary(index), size);
            }
          }
        }
        stack = secondary(index);
        if (stackRead(stack, "field90") <= stackRead(stack, "field98")) {
          exhausted(index, false);
          break;
        }
      }
    }
    return { continuation: 0x48513c };
  }

  return { stepCommands };
}
