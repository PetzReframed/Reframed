import { resolveNativeStack } from "./native-stack-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { createNativeScriptSpriteSelection } from "./native-script-sprite-selection.js";

// Original Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile/Capstone spans [start,end), excluding alignment:
// StopWaitingForOtherPet 47ee80..47f046, 454 bytes,
// c8fede6af3233f7ea390eabbc33e29f14a7723bc670f5ccdab34c6fff7c90d56.
// Primary doneTalking1/0 482dfc..482e4b, 79 bytes,
// 9dcd00737cce7036aa624cff97b3ab77cf6c2f18cf4cbac8badba8a4eb0de427.
// GetOtherPetPtr 47c9e0..47c9eb, 11 bytes,
// 441dc2e8a7f495ef1d78e42cd5fdbd5d86787f1145f007df109bf35af567bb0c.
// Pins: 47eed3=8b9098000000 (cursor before depth write);
// 47ef4f=8b8e18340000, 47ef78=8b8e18340000 (live reloads);
// 47ef63=83f964 (100 captures, NOT scan termination);
// 47efb5=b805000000 (cap five AFTER restore); 47f019=6813000040;
// 482e2b=ff9018010000; 482e31=c786d801000000000000;
// 482e3b=8b10 (null peer faults AFTER sender state clear).
//
// actor.execution: field1d8, field3030, field2df0, field2df4, field3050,
// field3054, field2d64. Existing actor.stackReset owns activeStack,
// stackSlots[0..5], stacks[id], and capturedValues (+2df8, shared with reset
// and frame blending). Stacks retain words, field84, savedPositions[0..9],
// field90, field98 and field8c identities; no clones, allocation or defaults.
// Reached synchronous world callbacks (actor first):
// resolveStackRand(actor, stack), getStackVerbOperandCount(actor, opcode),
// skipStackOperands(actor, stack, count), queueStackWords(actor, words),
// resolveScriptSprite(actor, 3), notifyDialogPeer(actor, peer).
// notifyDialogPeer must invoke the peer's actual StopWaitingForOtherPet.
// execute handles primary 0d/0e only; context and sender are native-unused.
// Invalid projected memory fails after completed writes, without rollback.
// Scan dispatch budget is 4096, independent of the native capture cap.
export function createNativeDialogCoordination(actor, world) {
  const fail = message => { throw new Error(`Native dialog coordination ${message}.`); };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      fail(`requires signed i32 ${name}`);
    }
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const array = (value, name) => {
    if (!Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const state = () => record(actor?.execution, "actor.execution");
  const data = () => record(actor?.stackReset, "actor.stackReset");
  const read = (object, key) => integer(object[key], key);
  const stackAt = (records, id) => {
    if (id === undefined || id === null) fail("requires non-null stack identity");
    return record(resolveNativeStack(records, id), "stack record");
  };
  const active = () => {
    const records = data();
    return stackAt(records, records.activeStack);
  };
  const slot = (records, index) => {
    if (index < 0 || index > 5) fail("requires backed stack slot 0..5");
    const id = array(records.stackSlots, "stackSlots")[index];
    if (id === undefined) fail(`requires stackSlots[${index}]`);
    return id;
  };
  const sync = (value, name) => {
    if (value && typeof value.then === "function") fail(`requires synchronous ${name}`);
    return value;
  };
  const call = (name, ...args) => {
    // Shared-heap defaults: Pet+118(3) selection and the peer's own +a0 (47ee80).
    if (world?.[name] === undefined && nativeRuntimeMemoryFor(actor)) {
      if (name === "resolveScriptSprite") return createNativeScriptSpriteSelection(world).invoke(actor, state().field0, 0x118, args[0]);
      if (name === "notifyDialogPeer") return createNativeScriptSpriteSelection(world).invoke(args[0], args[0].execution.field0, 0xa0, actor);
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    return sync(world[name](actor, ...args), name);
  };
  const position = depth => {
    if (depth < 0 || depth > 9) fail("saved cursor outside slots 0..9");
    return depth;
  };
  const next = stack => {
    const cursor = read(stack, "field98"), words = array(stack.words, "stack.words");
    if (cursor < 0 || cursor >= words.length) fail("requires backed stack word");
    const word = integer(words[cursor], "stack word");
    if (word === 0x4000002f) return integer(call("resolveStackRand", stack), "resolved word");
    stack.field98 = (cursor + 1) | 0;
    return word;
  };

  function stopWaitingForOtherPet(sender) {
    const mode = read(state(), "field1d8");
    if (mode < 2 || mode > 4) return;
    state().field1d8 = mode === 4 ? 2 : 1;
    if (read(state(), "field3030") >= 0) {
      let stack = active();
      const depth = (read(stack, "field84") + 1) | 0, cursor = read(stack, "field98");
      stack.field84 = depth;
      position(depth);
      array(stack.savedPositions, "savedPositions")[depth] = cursor;
      stack = active();
      state().field2df0 = 0;
      state().field2df4 = 0;
      let iterations = 0;
      while (read(stack, "field90") > read(stack, "field98")) {
        if (++iterations > 4096) fail("scan exceeded 4096-dispatch budget");
        const word = next(stack);
        if (word === 0x40000001 || word === 0x40000016) break;
        if (word < 0x40000000) {
          const count = read(state(), "field2df0");
          if (count < 100) {
            state().field2df0 = (count + 1) | 0;
            if (count < 0) fail("requires captured value index 0..99");
            array(data().capturedValues, "capturedValues")[count] = word;
          }
        } else {
          const count = integer(call("getStackVerbOperandCount", word), "verb operand count");
          call("skipStackOperands", active(), count);
        }
        stack = active();
      }
      stack = active();
      const savedDepth = position(read(stack, "field84"));
      const saved = integer(array(stack.savedPositions, "savedPositions")[savedDepth], "saved cursor");
      stack.field98 = saved;
      stack.field84 = (savedDepth - 1) | 0;
      if (read(state(), "field2df0") > 5) state().field2df0 = 5;
    }
    const depth = (read(state(), "field3050") + 1) | 0;
    state().field2d64 = depth;
    const records = data(), id = slot(records, depth);
    records.activeStack = id;
    const selected = stackAt(records, id);
    selected.field98 = 0;
    selected.field90 = 0;
    state().field3030 = read(active(), "field8c");
    call("queueStackWords", [0x40000001, 0x40000063]);
    call("queueStackWords", [0x40000013, 0x40000063]);
    const previous = (read(state(), "field2d64") - 1) | 0;
    const cursor = read(state(), "field3054"), current = data();
    stackAt(current, slot(current, previous)).field98 = cursor;
  }

  function execute(opcode, readOperand, context) {
    if (opcode !== 0x4000000d && opcode !== 0x4000000e) return false;
    if (opcode === 0x4000000e) {
      if (typeof readOperand !== "function") fail("requires readOperand");
      sync(readOperand(), "readOperand");
    }
    const peer = call("resolveScriptSprite", 3);
    state().field1d8 = 0;
    record(peer, "non-null dialog peer");
    call("notifyDialogPeer", peer);
    return true;
  }

  return { stopWaitingForOtherPet, execute };
}
