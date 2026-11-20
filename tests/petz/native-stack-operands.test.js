import { createNativeStackOperands } from "/petz/native-stack-operands.js";

export default async function(test, equal, assert) {
  const RAND = 0x4000002f, BASE = 0x40000000;
  const makeStack = (words, field98 = 0) => ({
    words, field98, field84: -1, field90: words.length, field94: words.length,
    savedPositions: [12, 34],
  });
  const api = createNativeStackOperands();
  function throws(work, text) {
    let failure;
    try { work(); } catch (error) { failure = error; }
    assert(failure instanceof Error, `Expected ${text}`);
    assert(failure.message.includes(text), failure.message);
  }
  await test("stack operands: scalar and RAND heads advance exactly one and three words", () => {
    const stack = makeStack([17, RAND, 8, 9, -7, RAND, -3, 1, 20]);
    const original = JSON.stringify({ ...stack, field98: 8 });
    equal(api.skipStackOperands(stack, 4), undefined);
    equal(stack.field98, 8);
    equal(JSON.stringify(stack), original);
    api.skipStackOperands(stack, 1);
    equal(stack.field98, 9);
  });
  await test("stack operands: no recursion, group evaluation, boundary stopping, or RNG", () => {
    const world = new Proxy({}, { get() { throw new Error("Unexpected world read"); } });
    const stack = makeStack([RAND, RAND, 0x40000063, 0x40000001, 0x40000016, 0x40000063]);
    createNativeStackOperands(world).skipStackOperands(stack, 4);
    equal(stack.field98, 6);
  });
  await test("stack operands: skipped RAND payload need not exist or be valid memory", () => {
    const words = [RAND];
    Object.defineProperty(words, 1, { get() { throw new Error("Read RAND lower bound"); } });
    Object.defineProperty(words, 2, { get() { throw new Error("Read RAND upper bound"); } });
    const stack = makeStack(words);
    api.skipStackOperands(stack, 1);
    equal(stack.field98, 3);
    const truncated = makeStack([RAND]);
    api.skipStackOperands(truncated, 1);
    equal(truncated.field98, 3);
    throws(() => api.skipStackOperands(truncated, 1), "stack word index");
    equal(truncated.field98, 3);
  });
  await test("stack operands: native ignores watermarks, saved positions and unreachable words", () => {
    const stack = { words: [1, RAND, null, NaN, undefined], field98: 0 };
    for (const key of ["field84", "field90", "field94", "savedPositions"]) {
      Object.defineProperty(stack, key, { get() { throw new Error(`Read ${key}`); } });
    }
    api.skipStackOperands(stack, 2);
    equal(stack.field98, 4);
    throws(() => api.skipStackOperands(stack, 1), "stack word");
    equal(stack.field98, 4);
  });
  await test("stack operands: zero and negative counts touch neither stack nor metadata", () => {
    const forbidden = new Proxy({}, { get() { throw new Error("Read stack"); } });
    for (const count of [0, -1, -2147483648]) {
      equal(api.skipStackOperands(forbidden, count), undefined);
      equal(api.skipStackOperands(null, count), undefined);
    }
  });
  await test("stack operands: only signed integer counts are accepted", () => {
    for (const count of [undefined, null, "1", NaN, Infinity, 0.5, 2147483648, -2147483649]) {
      throws(() => api.skipStackOperands(null, count), "count");
    }
    const stack = makeStack([11]);
    throws(() => api.skipStackOperands(stack, 2147483647), "stack word index");
    equal(stack.field98, 1);
  });
  await test("stack operands: missing reached inputs fail without swallowing prior mutation", () => {
    throws(() => api.skipStackOperands(null, 1), "stack.words");
    throws(() => api.skipStackOperands({ words: {} }, 1), "stack.words");
    for (const field98 of [undefined, -1, 0.5, 2147483648]) {
      throws(() => api.skipStackOperands({ words: [2], field98 }, 1),
        field98 === -1 ? "stack word index" : "stack.field98");
    }
    for (const word of [undefined, NaN, "3", 2147483648, -2147483649]) {
      const stack = makeStack([7, word]);
      throws(() => api.skipStackOperands(stack, 2), "stack word");
      equal(stack.field98, 1);
    }
  });
  await test("stack operands: sparse reached memory fails but skipped sparse payload is opaque", () => {
    const words = [RAND, , , -2147483648, 2147483647, , 99];
    const stack = makeStack(words);
    api.skipStackOperands(stack, 3);
    equal(stack.field98, 5);
    throws(() => api.skipStackOperands(stack, 1), "stack word");
    equal(stack.field98, 5);
  });
  await test("stack operands: pointer is cached and RAND performs both native cursor writes", () => {
    const writes = [], words = [RAND, 0, 0, 5];
    let reads = 0;
    const stack = new Proxy({
      get words() { reads++; return words; }, field98: 0,
    }, { set(target, key, value) { writes.push([key, value]); target[key] = value; return true; } });
    api.skipStackOperands(stack, 2);
    equal(reads, 1);
    equal(writes, [["field98", 1], ["field98", 3], ["field98", 4]]);
  });
  await test("stack operands: signed cursor increments wrap without clamping", () => {
    for (const word of [7, RAND]) {
      const words = [];
      words[2147483647] = word;
      const stack = makeStack(words, 2147483647);
      api.skipStackOperands(stack, 1);
      equal(stack.field98, word === RAND ? -2147483646 : -2147483648);
      throws(() => api.skipStackOperands(stack, 1), "stack word index");
    }
  });
  await test("stack operands: reuse native CommandSpec argument_count, not name or signature arity", () => {
    const commands = [];
    const fixtures = [
      [0, "startPos", 0, ""], [1, "actionDone0", 0, ""],
      [22, "interruptionsEnable0", 0, ""], [47, "rand2", 2, "##"],
      [50, "resumeLayerRotation1", 1, "#"], [55, "setFudgeAimDefaults5", 5, "f#####"],
      [57, "setFudgerRate2", 2, "f#"], [99, "endPos", 0, ""],
    ];
    for (const [index, name, argument_count, type_signature] of fixtures) {
      commands[index] = { opcode: BASE + index, name, argument_count, type_signature,
        file_offset: 2366190 + index * 48 };
    }
    const lookup = createNativeStackOperands({ stackCommands: commands }).getStackVerbOperandCount;
    for (const [index, , count] of fixtures) equal(lookup(BASE + index), count);
    commands[47].argument_count = 3;
    equal(lookup(RAND), 3);
  });
  await test("stack operands: descriptor lookup models the wrapping LEA and SHL", () => {
    const commands = [];
    commands[47] = { argument_count: 2 };
    const lookup = createNativeStackOperands({ stackCommands: commands }).getStackVerbOperandCount;
    for (const opcode of [0x4000002f, 0x5000002f, 0x6000002f, 0x7000002f]) equal(lookup(opcode), 2);
    throws(() => lookup(0x48000000), "does not address a descriptor count");
    throws(() => lookup(0x40000030), "stackCommands[48]");
  });
  await test("stack operands: metadata is lazy and only the reached DWORD is validated", () => {
    const commands = [];
    commands[0] = { argument_count: -2147483648 };
    Object.defineProperty(commands, 1, { get() { throw new Error("Unreached descriptor"); } });
    Object.defineProperty(commands[0], "opcode", { get() { throw new Error("Informational field"); } });
    const world = {};
    const lookup = createNativeStackOperands(world).getStackVerbOperandCount;
    throws(() => lookup(BASE), "world.stackCommands");
    world.stackCommands = commands;
    equal(lookup(BASE), -2147483648);
    commands[0].argument_count = 2147483647;
    equal(lookup(BASE), 2147483647);
    for (const argument_count of [undefined, null, 0.5, NaN, 2147483648, -2147483649]) {
      commands[0].argument_count = argument_count;
      throws(() => lookup(BASE), "argument_count");
    }
  });
  await test("stack operands: invalid opcode fails before metadata access", () => {
    const world = new Proxy({}, { get() { throw new Error("Metadata accessed"); } });
    const lookup = createNativeStackOperands(world).getStackVerbOperandCount;
    for (const opcode of [undefined, "1073741824", BASE - 1, -1, NaN, Infinity, BASE + 0.5, 2147483648]) {
      throws(() => lookup(opcode), "opcode");
    }
  });
}
