import { createNativeStackBlocks, NATIVE_STACK_BLOCK_OPCODES } from "/petz/native-stack-blocks.js";
import { createNativeStackEffects } from "/petz/native-stack-effects.js";
import { createNativeStackOperands } from "/petz/native-stack-operands.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";

export default async function(test, equal, assert) {
  const END = 0x40000011, ALIGN = 0x40000012, SYNC = 0x40000054;
  const BLOCK = 0x40000055, IF = 0x40000056, RANDOM = 0x40000057;
  const LISTEN = 0x40000058, ELSE = 0x40000059, REPEAT = 0x4000005a, RAND = 0x4000002f;
  function fixture(words = []) {
    const raw = { words: [...words], field84: -1, field90: words.length, field98: 0, savedPositions: [] };
    const actor = { execution: { field2fc0: 0, field1d8: 7, field2d64: 2, field302c: 91 },
      stackReset: { activeStack: "main", stacks: { main: raw } } };
    const events = [], samples = [];
    const world = {
      stackCommands: Array.from({ length: 100 }, (_, i) => ({
        argument_count: i === 0x56 ? 2 : i === 0x55 || i === 0x57 ? 1 : 0,
      })),
      nextRandom() { const value = samples.shift(); events.push(["rng", raw.field98, value]); return value; },
    };
    const operands = createNativeStackOperands(world);
    const rand = createNativeStackRand(() => world.nextRandom());
    world.resolveStackRand = (a, s) => { assert(a === actor); return rand(s); };
    world.getStackVerbOperandCount = (a, opcode) => operands.getStackVerbOperandCount(opcode);
    world.skipStackOperands = (a, s, n) => operands.skipStackOperands(s, n);
    const effects = createNativeStackEffects(actor, world);
    world.skipStackLoop = (a, s) => {
      assert(a === actor);
      events.push(["skip", s.field98]);
      effects.skipToEndOfLoop(s);
    };
    const blocks = createNativeStackBlocks(actor, world);
    const operand = () => {
      const stack = actor.stackReset.stacks[actor.stackReset.activeStack];
      if (stack.field98 < 0 || stack.field98 >= stack.words.length) throw new Error("operand bounds");
      const word = stack.words[stack.field98];
      if (word === RAND) return rand(stack);
      stack.field98 = (stack.field98 + 1) | 0;
      return word;
    };
    const context = {};
    const step = () => {
      for (let budget = 0; budget < 100; budget++) {
        if (raw.field98 >= raw.field90) return null;
        const word = operand();
        if (word < 0x40000000) return word;
        assert(blocks.execute(word, operand, context), `Unknown test opcode ${word}`);
      }
      throw new Error("test step budget");
    };
    return { actor, state: actor.execution, raw, world, events, samples, blocks, operand, context, step };
  }
  function throws(work, text) {
    let caught;
    try { work(); } catch (error) { caught = error; }
    assert(caught instanceof Error, `Expected ${text}`);
    assert(caught.message.includes(text), caught.message);
  }
  await test("stack blocks: exact nine primary opcodes; unknown does not read state or operands", () => {
    equal(NATIVE_STACK_BLOCK_OPCODES, [END, ALIGN, SYNC, BLOCK, IF, RANDOM, LISTEN, ELSE, REPEAT]);
    assert(Object.isFrozen(NATIVE_STACK_BLOCK_OPCODES));
    const poison = new Proxy({}, { get() { throw new Error("unexpected state"); } });
    const blocks = createNativeStackBlocks(poison, poison);
    for (const code of [0, 0x40000013, 0x4000005b, null, NaN]) {
      equal(blocks.execute(code, poison, poison), false);
    }
  });
  await test("stack blocks: nested native queue crosses multiple frame yields with live scalar counts", () => {
    const f = fixture([BLOCK, 2, 7, BLOCK, 2, 8, END, 9, END, 10]);
    const words = f.raw.words, saved = f.raw.savedPositions, frames = [], snapshots = [];
    for (let frame; (frame = f.step()) !== null;) {
      frames.push(frame);
      snapshots.push([f.state.field2fc0, f.state.field2f9c, f.state.field2fa0]);
    }
    equal(frames, [7, 8, 8, 9, 7, 8, 8, 9, 10]);
    equal(snapshots.slice(0, 4), [[1, 2, undefined], [2, 2, 2], [2, 2, 1], [1, 2, 0]]);
    equal([f.state.field2fc0, f.state.field2fc8, f.state.field2fcc], [0, 2, 5]);
    equal(f.raw.field98, 10);
    assert(f.raw.words === words && f.raw.savedPositions === saved);
    assert(!("blockCounts" in f.state) && !("blockPositions" in f.state));
  });
  await test("stack blocks: zero skips actual nested body including opaque RAND operands", () => {
    const f = fixture([BLOCK, 0, BLOCK, RAND, "opaque", {}, 33, END, 44, ALIGN, 12]);
    equal(f.step(), 12);
    equal(f.state.field2fc0, 0);
    equal(f.state.field2fec, 0);
    equal(f.events, [["skip", 2]]);
  });
  await test("stack blocks: negative counts enter once; zero alone is false", () => {
    for (const count of [-1, -999, -2147483647]) {
      const f = fixture([BLOCK, count, 5, END, 6]);
      equal(f.step(), 5);
      equal(f.state.field2f9c, count);
      equal(f.step(), 6);
      equal(f.state.field2f9c, count - 1);
      equal(f.state.field2fc0, 0);
    }
  });
  await test("stack blocks: INT_MIN decrements with wrapping; 999 remains infinite", () => {
    const f = fixture([BLOCK, -2147483648, 5, END]);
    equal(f.step(), 5); equal(f.step(), 5);
    equal(f.state.field2f9c, 2147483647);
    const g = fixture([BLOCK, 999, 4, END]);
    for (let i = 0; i < 5; i++) equal(g.step(), 4);
    equal(g.state.field2f9c, 999); equal(g.state.field2fc0, 1);
  });
  await test("stack blocks: IF consumes both operands before callback; return is signed count", () => {
    const f = fixture([IF, 12, -4, 5, END, 6]);
    f.world.evaluateStackCondition = (actor, type, parameter) => {
      assert(actor === f.actor); equal(f.raw.field98, 3);
      equal([type, parameter], [12, -4]); return 2;
    };
    equal([f.step(), f.step(), f.step()], [5, 5, 6]);
    const g = fixture([IF, 0, 0, BLOCK, 9, 88, END, 99, END, 7]);
    g.world.evaluateStackCondition = () => 0;
    equal(g.step(), 7); equal(g.events, [["skip", 3]]);
  });
  await test("stack blocks: invalid conditions and missing operands preserve reached cursor changes", () => {
    for (const value of [true, undefined, 0x80000000]) {
      const f = fixture([7, 8]);
      f.world.evaluateStackCondition = () => value;
      throws(() => f.blocks.execute(IF, f.operand), "condition result");
      equal(f.raw.field98, 2); equal(f.state.field2fec, undefined);
    }
    const f = fixture([7]);
    throws(() => f.blocks.execute(IF, f.operand), "operand bounds");
    equal(f.raw.field98, 1);
  });
  await test("stack blocks: ELSE complements parent result after END, including repeated ELSE", () => {
    for (const [first, expected] of [[0, [2, 3]], [1, [1, 3]]]) {
      const f = fixture([BLOCK, first, 1, END, ELSE, 2, END, 3]);
      const frames = [];
      for (let frame; (frame = f.step()) !== null;) frames.push(frame);
      equal(frames, expected); equal(f.state.field2fc0, 0);
      equal(f.state.field2fec, first === 0 ? 1 : 0);
    }
    const f = fixture([ELSE, 5, END, ELSE, 6, END, 7]);
    f.state.field2fec = -9;
    equal([f.step(), f.step()], [6, 7]);
  });
  await test("stack blocks: ELSE writes the complement twice in native order", () => {
    const f = fixture();
    f.state.field2fec = 0;
    const writes = [];
    f.actor.execution = new Proxy(f.state, { set(target, name, value) {
      writes.push([name, value]); target[name] = value; return true;
    } });
    f.blocks.execute(ELSE);
    equal(writes, [["field2fec", 1], ["field2fec", 1], ["field2fc0", 1],
      ["field2f9c", 1], ["field2fc8", 0]]);
  });
  await test("stack blocks: probability uses strict threshold, shifted sample and percent wrapping", () => {
    for (const [sample, threshold, expected] of [[0, 0, 0], [0, 1, 1], [399, 99, 0],
      [399, 100, 1], [400, 1, 1], [32767, 91, 0], [32767, 92, 1],
      [0, -2147483648, 0], [32767, 2147483647, 1]]) {
      const f = fixture([threshold, END]);
      f.samples.push(sample);
      f.blocks.execute(RANDOM, f.operand);
      equal(f.state.field2fec, expected);
      equal(f.events[0], ["rng", 1, sample]);
    }
  });
  await test("stack blocks: operand RAND and probability share one ordered raw stream", () => {
    const f = fixture([RAND, 0, 99, END]);
    f.samples.push(200, 196);
    f.blocks.execute(RANDOM, f.operand);
    equal(f.state.field2fec, 1);
    equal(f.events, [["rng", 3, 200], ["rng", 3, 196]]);
    equal(f.samples, []);
  });
  await test("stack blocks: bad RNG fails after operand, not by coercing samples", () => {
    for (const sample of [-1, 32768, 1.5, undefined]) {
      const f = fixture([1]);
      f.samples.push(sample);
      throws(() => f.blocks.execute(RANDOM, f.operand), "nextRandom sample");
      equal(f.raw.field98, 1); equal(f.state.field2fec, undefined);
    }
  });
  await test("stack blocks: END depth zero needs no active stack, count or callbacks", () => {
    const actor = { execution: { field2fc0: 0 } };
    const blocks = createNativeStackBlocks(actor);
    equal(blocks.execute(END), true); equal(blocks.execute(ALIGN), true);
  });
  await test("stack blocks: repeating EndBlockAlign rewinds before glue lookup and exports suffix ball", () => {
    const f = fixture([BLOCK, 2, 5, ALIGN, 6]);
    f.world.getStackPlaybackGlueBall = (actor, selector) => {
      assert(actor === f.actor); equal(selector, -1);
      equal([f.raw.field98, f.state.field2f9c], [2, 1]); return -7;
    };
    equal(f.step(), 5); equal(f.step(), 5); equal(f.context.glueBall, -7);
    delete f.world.getStackPlaybackGlueBall;
    equal(f.step(), 6);
    equal(f.context.glueBall, -7);
  });
  await test("stack blocks: missing glue/context retains decrement and rewind", () => {
    const f = fixture();
    Object.assign(f.state, { field2fc0: 1, field2f9c: 2, field2fc8: 9 });
    throws(() => f.blocks.execute(ALIGN), "getStackPlaybackGlueBall");
    equal([f.state.field2f9c, f.raw.field98], [1, 9]);
    f.state.field2f9c = 2;
    f.world.getStackPlaybackGlueBall = () => 8;
    throws(() => f.blocks.execute(ALIGN), "context");
    equal([f.state.field2f9c, f.raw.field98], [1, 9]);
  });
  await test("stack blocks: SYNC resolves other first, ignores null, needs no stack/depth", () => {
    const actor = { execution: {} }, events = [];
    const world = { getStackPlaybackOtherPet(a) {
      assert(a === actor); events.push(a.execution.field1d8); return null;
    } };
    equal(createNativeStackBlocks(actor, world).execute(SYNC), true);
    equal(events, [undefined]); equal(actor.execution.field1d8, 2);
    delete world.getStackPlaybackOtherPet; delete actor.execution.field1d8;
    throws(() => createNativeStackBlocks(actor, world).execute(SYNC), "getStackPlaybackOtherPet");
    equal(actor.execution.field1d8, undefined);
  });
  await test("stack blocks: LISTEN dereferences other; null fails without actor writes", () => {
    const f = fixture();
    f.world.getStackPlaybackOtherPet = () => null;
    const before = JSON.stringify(f.actor);
    throws(() => f.blocks.execute(LISTEN), "other pet");
    equal(JSON.stringify(f.actor), before);
  });
  await test("stack blocks: ready LISTEN notifies first, reloads local status, then skips body", () => {
    for (const status of [3, 4]) for (const local of [3, 4, 9]) {
      const f = fixture([55, END, 7]), other = { execution: { field1d8: status } };
      f.world.getStackPlaybackOtherPet = () => other;
      f.world.notifyStackPlaybackOtherPet = (actor, pointer) => {
        assert(actor === f.actor && pointer === other);
        equal(f.state.field1d8, 7);
        f.state.field1d8 = local;
        f.events.push(["notify"]);
      };
      f.blocks.execute(LISTEN);
      equal(f.state.field1d8, local === 3 ? 1 : local === 4 ? 2 : 9);
      equal(f.events, [["notify"], ["skip", 0]]);
      equal([f.raw.field98, f.state.field2fec, f.state.field2fc0], [2, 0, 0]);
      equal(f.state.field3050, undefined);
    }
  });
  await test("stack blocks: waiting LISTEN marks end/depth/time and restores cursor before infinite block", () => {
    for (const opcode of [LISTEN, REPEAT]) {
      const f = fixture([opcode, 7, BLOCK, 2, 8, END, END, 9]);
      f.world.getStackPlaybackOtherPet = () => opcode === LISTEN
        ? { execution: { field1d8: 2 } } : null;
      equal(f.step(), 7);
      equal([f.state.field3050, f.state.field3054, f.state.field3058], [2, 7, 91]);
      equal([f.raw.field84, f.raw.savedPositions, f.state.field2f9c, f.state.field2fc8],
        [-1, [1], 999, 1]);
      equal(f.state.field1d8, opcode === LISTEN ? 7 : 2);
      equal([f.step(), f.step(), f.step()], [8, 8, 7]);
      equal(f.events, [["skip", 1]]);
    }
  });
  await test("stack blocks: listen errors preserve sequential marks and unrestored cursor", () => {
    const f = fixture([REPEAT, 7, END]);
    f.world.getStackPlaybackOtherPet = () => null;
    delete f.state.field302c;
    throws(() => f.step(), "field302c");
    equal([f.state.field1d8, f.raw.field84, f.raw.savedPositions, f.raw.field98], [2, 0, [1], 3]);
    equal([f.state.field3050, f.state.field3054, f.state.field3058], [2, 3, undefined]);
    equal(f.state.field2fc0, 0); equal(f.state.field2fec, undefined);
  });
  await test("stack blocks: listen saved depth increments before reached cursor validation", () => {
    const f = fixture();
    f.world.getStackPlaybackOtherPet = () => null;
    delete f.raw.field98;
    throws(() => f.blocks.execute(REPEAT), "stack.field98");
    equal(f.raw.field84, 0); equal(f.state.field1d8, 2);
    equal(f.raw.savedPositions, []);
  });
  await test("stack blocks: listen reloads active stack after skip and restores that record", () => {
    const f = fixture([7, END]);
    const other = { field84: 0, field98: 20, savedPositions: [11] };
    f.actor.stackReset.stacks.other = other;
    f.world.getStackPlaybackOtherPet = () => null;
    f.world.skipStackLoop = (a, stack) => {
      assert(stack === f.raw); equal(stack.savedPositions, [0]);
      f.actor.stackReset.activeStack = "other";
    };
    f.blocks.execute(REPEAT);
    equal([f.state.field3054, other.field98, other.field84, f.state.field2fc8], [20, 11, -1, 11]);
    equal(f.raw.field84, 0);
  });
  await test("stack blocks: cursor save index ten aliases stack.field84, not an extra array cell", () => {
    const f = fixture([7, END]);
    f.raw.field84 = 9;
    f.raw.savedPositions[0] = 33;
    f.world.getStackPlaybackOtherPet = () => null;
    f.blocks.execute(REPEAT);
    equal([f.raw.field84, f.raw.field98], [-1, 33]);
    equal(f.raw.savedPositions, [33]);
    equal(f.state.field2fc8, 33);
  });
  await test("stack blocks: count[10] aliases depth; position index reloads after overwrite", () => {
    const f = fixture();
    f.state.field2fc0 = 9;
    f.raw.field98 = 17;
    f.blocks.execute(BLOCK, () => 1);
    equal([f.state.field3010, f.state.field2fc0, f.state.field2fc8], [1, 1, 17]);
    equal(f.state.field2fec, undefined);
  });
  await test("stack blocks: native depth assertion happens after aliased result/count/position writes", () => {
    const f = fixture();
    f.state.field2fc0 = 9; f.raw.field98 = 17;
    throws(() => f.blocks.execute(BLOCK, () => 10), "native block-depth assertion");
    equal([f.state.field3010, f.state.field2fc0, f.state.field2fec], [10, 10, 17]);
    const g = fixture(); g.state.field2fc0 = 9;
    throws(() => g.blocks.execute(BLOCK, () => 999), "unprojected block DWORD");
    equal([g.state.field3010, g.state.field2fc0], [999, 999]);
  });
  await test("stack blocks: END reloads count depth alias and does not impose premature depth limits", () => {
    const f = fixture();
    Object.assign(f.state, { field2fc0: 10, field2fbc: 2, field2fe8: 12 });
    f.blocks.execute(END);
    equal([f.state.field2fc0, f.raw.field98], [9, 12]);
    const g = fixture();
    Object.assign(g.state, { field2fc0: 0x40000001, field2f9c: 1 });
    g.blocks.execute(END);
    equal([g.state.field2f9c, g.state.field2fc0], [0, 0x40000000]);
  });
  await test("stack blocks: unprojected memory and missing reached cells fail without fake defaults", () => {
    const f = fixture();
    f.state.field2fc0 = -100;
    throws(() => f.blocks.execute(END), "unprojected block DWORD");
    f.state.field2fc0 = 1;
    throws(() => f.blocks.execute(END), "field2f9c");
    equal(f.state.field2fc0, 1);
    const g = fixture();
    delete g.actor.stackReset;
    throws(() => g.blocks.execute(BLOCK, () => 1), "actor.stackReset");
    equal([g.state.field2fec, g.state.field2fc0, g.state.field2f9c], [1, 1, 1]);
  });
  await test("stack blocks: missing or asynchronous native callbacks fail at their reached boundary", () => {
    const f = fixture([END]);
    delete f.world.skipStackLoop;
    throws(() => f.blocks.execute(BLOCK, () => 0), "skipStackLoop");
    equal(f.state.field2fec, 0);
    const g = fixture([1, 2]);
    g.world.evaluateStackCondition = () => Promise.resolve(1);
    throws(() => g.blocks.execute(IF, g.operand), "synchronous evaluateStackCondition");
    equal(g.raw.field98, 2); equal(g.state.field2fec, undefined);
    const h = fixture();
    h.world.getStackPlaybackOtherPet = () => ({ execution: { field1d8: 3 } });
    throws(() => h.blocks.execute(LISTEN), "notifyStackPlaybackOtherPet");
    equal(h.state.field1d8, 7); equal(h.state.field2fec, undefined);
  });
}
