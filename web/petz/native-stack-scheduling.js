import { resolveNativeStack } from "./native-stack-storage.js";

// Original Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only Capstone verification; spans include final RET, exclude padding:
// PushStackList [47f7b0,47f809), 89 bytes:
// 97c0c02e09d4bed79c3b5bb12169a24363df13e9ebfbc536b8dc1d5f4c1011a2.
// WalkFramesBackwards [481c20,481d27), 263 bytes:
// bf51880af8d173ce4347969d737c96ca6383dcc2622b6ad364ab9ab3c879acf2.
// GetStackRemaining [481b90,481ba5), 21 bytes:
// fb3181b93df8769b805e133640b39359b791ef8e47a28f5dfc1eca95141a81eb.
// GetLayeredFramesRemaining [480550,480620), 208 bytes:
// e1b1ad365b495322bf477271b1f0e9d90db2726af97dcddc5b9436606f0d6591.
// Pins: 47f7c2=8b8118340000 (reload active), 47f7ea=898118340000,
// 47f7f0=899098000000; 481c73=c7869800000000000000,
// 481cb0=7c16 (signed frame test), 481cf4=7f8f (signed end test),
// 481d0d=8b742bfc (post-word OFFSET, not frame); 481ba2=2bc2;
// 4805cf=8b8cbe1c340000, 4805fa=8bb4be1c340000 (reload layer).
//
// actor.execution: field2d64, field3028, field302c, field3030.
// actor.stackReset: activeStack ID, stackSlots[0..5] IDs,
// secondaryStacks[0..4] IDs, stacks[id] mutable records with words,
// field90 (logical end), field98 (cursor), field84, savedPositions[0..9],
// field88/field8c (saved actor metadata). Only reached fields are required.
// Push selects EXISTING stacks: no constructor, allocator, copying or fallback.
// walkFramesBackwards takes the actual stack record, not an identity.
// Its private zeroed offset history models the scratch DWORD buffer only,
// never an allocated Stack. Count*4 and the final index use DWORD arithmetic.
// Neither scan stops at END/loop sentinels: these remain ordinary opcodes.
// World callbacks (only required when reached, all synchronous):
// resolveStackRand(actor, stack)->signed i32, owns full RAND cursor mutation;
// getStackVerbOperandCount(actor, opcode)->signed i32, native descriptor count;
// skipStackOperands(actor, stack, count)->void, wire native Stack::Skip.
// Missing reached data/unprojectable memory throws, preserving prior writes.
// No finally restoration on failure; successful scans restore cursor only,
// not RNG or savedPositions. Layered returns 0/1, not a total frame count.
export function createNativeStackScheduling(actor, world) {
  const fail = message => { throw new Error(`Native stack scheduling ${message}.`); };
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
  const stackAt = (records, id) => {
    if (id === undefined || id === null) fail("requires non-null stack identity");
    return record(resolveNativeStack(records, id), `stack ${id}`);
  };
  const active = () => {
    const records = data();
    return stackAt(records, records.activeStack);
  };
  const secondary = slot => {
    const records = data();
    const ids = array(records.secondaryStacks, "secondaryStacks");
    if (slot < 0 || slot > 4 || slot >= ids.length) fail("requires backed secondary stack slot");
    return stackAt(records, ids[slot]);
  };
  const read = (stack, key) => integer(stack[key], `stack.${key}`);
  const call = (name, ...args) => {
    const callback = world?.[name];
    if (typeof callback !== "function") fail(`requires ${name}`);
    const result = callback.call(world, actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const save = (stack, depth, cursor) => {
    stack.field84 = depth;
    if (depth < 0 || depth > 9) fail("saved cursor write outside projected backing");
    array(stack.savedPositions, "stack.savedPositions")[depth] = cursor;
  };
  const restore = stack => {
    const depth = read(stack, "field84");
    if (depth < 0 || depth > 9) fail("saved cursor read outside projected backing");
    const cursor = integer(array(stack.savedPositions, "stack.savedPositions")[depth], "saved cursor");
    stack.field98 = cursor;
    stack.field84 = (depth - 1) | 0;
  };
  const next = stack => {
    const cursor = read(stack, "field98");
    const words = array(stack.words, "stack.words");
    if (cursor < 0 || cursor >= words.length) fail("requires backed stack word index");
    const word = integer(words[cursor], "stack word");
    if (word === 0x4000002f) return integer(call("resolveStackRand", stack), "resolved word");
    stack.field98 = (cursor + 1) | 0;
    return word;
  };

  function pushStackList() {
    let stack = active();
    stack.field88 = integer(state().field3028, "field3028");
    stack = active();
    stack.field8c = integer(state().field3030, "field3030");
    const execution = state();
    const depth = (integer(execution.field2d64, "field2d64") + 1) | 0;
    execution.field2d64 = depth;
    const records = data(), slots = array(records.stackSlots, "stackSlots");
    if (depth < 0 || depth > 5 || depth >= slots.length) fail("requires backed stack slot after increment");
    const id = slots[depth];
    if (id === undefined) fail(`requires stackSlots[${depth}]`);
    records.activeStack = id;
    stack = stackAt(records, id);
    stack.field98 = 0;
    stack.field90 = 0;
    execution.field3028 = integer(execution.field302c, "field302c");
  }

  function walkFramesBackwards(stack, count) {
    integer(count, "count");
    const capacity = (Math.imul(count, 4) >>> 0) / 4;
    const offsets = [];
    record(stack, "stack");
    const depth = (read(stack, "field84") + 1) | 0;
    // Unlike the layered helper, the increment precedes the cursor read.
    stack.field84 = depth;
    const cursor = read(stack, "field98");
    if (depth < 0 || depth > 9) fail("saved cursor write outside projected backing");
    array(stack.savedPositions, "stack.savedPositions")[depth] = cursor;
    const end = read(stack, "field90");
    stack.field98 = 0;
    if (end > 0) {
      do {
        const word = next(stack);
        if (word < 0x40000000) {
          if (capacity === 0) fail("scratch memmove outside projected backing");
          offsets.unshift(read(stack, "field98"));
          if (offsets.length > capacity) offsets.pop();
        } else {
          const operands = integer(call("getStackVerbOperandCount", word), "verb operand count");
          call("skipStackOperands", stack, operands);
        }
      } while (read(stack, "field90") > read(stack, "field98"));
    }
    restore(stack);
    if (capacity === 0) fail("scratch result outside projected backing");
    return offsets[capacity - 1] ?? 0;
  }

  function getStackRemaining() {
    const stack = active();
    return (read(stack, "field90") - read(stack, "field98")) | 0;
  }

  function getLayeredFramesRemaining(slot) {
    integer(slot, "slot");
    let stack = secondary(slot);
    if (read(stack, "field90") <= read(stack, "field98")) return 0;
    const depth = (read(stack, "field84") + 1) | 0;
    const cursor = read(stack, "field98");
    save(stack, depth, cursor);
    let result = 0;
    do {
      const word = next(secondary(slot));
      if (word < 0x40000000) {
        result = 1;
        break;
      }
      const operands = integer(call("getStackVerbOperandCount", word), "verb operand count");
      call("skipStackOperands", secondary(slot), operands);
      stack = secondary(slot);
      if (read(stack, "field90") <= read(stack, "field98")) break;
    } while (true);
    restore(secondary(slot));
    return result;
  }

  return { pushStackList, walkFramesBackwards, getStackRemaining, getLayeredFramesRemaining };
}
