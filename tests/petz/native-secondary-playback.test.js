import { createNativeSecondaryPlayback, NATIVE_SECONDARY_PLAYBACK_SCOPE } from "/petz/native-secondary-playback.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";
import { createNativeStackOperands } from "/petz/native-stack-operands.js";

export default async function(test, equal, assert) {
  const CMD = 0x40000000, RAND = CMD + 0x2f, BIT = CMD + 9;
  const DISABLE = CMD + 0x32, REFERENCE = CMD + 0x3e;
  const CONDITION = CMD + 0x56, ELSE = CMD + 0x59, ENABLE = CMD + 0x5d;
  const MIN = -2147483648, MAX = 2147483647;
  const key = (base, index = 0) => `field${(base + index * 4).toString(16)}`;
  const stack = words => ({
    words, field84: -1, field90: words.length, field94: words.length,
    field98: 0, savedPositions: [],
  });
  function fixture(words = [12], primaryWords = []) {
    const state = { field2d54: 1, field2db8: -1, flag2dbc: 255, field306c: 0 };
    for (let index = 0; index < 5; index++) {
      for (const [base, value] of [[0x2d68, 40 + index], [0x2d7c, 60 + index],
        [0x2d90, 1], [0x2da4, 0], [0x326c, -7], [0x3280, -8]]) {
        state[key(base, index)] = value;
      }
    }
    const raw = stack(words), primary = stack(primaryWords);
    const actor = { execution: state, stackReset: {
      activeStack: "main", secondaryStacks: ["s0", "s1", "s2", "s3", "s4"],
      stacks: { main: primary, s0: raw, s1: stack([21]), s2: stack([22]),
        s3: stack([23]), s4: stack([24]) },
    } };
    const events = [];
    const world = { stackCommands: Array.from({ length: 100 }, (_, opcode) => ({
      opcode, name: `verb${opcode}`, argument_count: 0,
    })) };
    const operands = createNativeStackOperands(world);
    world.resolveStackRand = (a, s) => createNativeStackRand(() => {
      events.push(["draw", s.field98]); return 0;
    })(s);
    world.getStackVerbOperandCount = (a, opcode) => operands.getStackVerbOperandCount(opcode);
    world.skipStackOperands = (a, s, size) => operands.skipStackOperands(s, size);
    world.handleStackSoundVerb = (a, opcode, s) => {
      events.push(["sound", opcode, s.field98]); return false;
    };
    const core = createNativeSecondaryPlayback(actor, world);
    return { actor, state, raw, primary, world, events, core };
  }
  function throws(work, part) {
    let error;
    try { work(); } catch (failure) { error = failure; }
    assert(error instanceof Error, `Expected ${part}`);
    assert(error.message.includes(part), error.message);
  }
  const finish = f => equal(f.core.stepCommands({ opaque: true }), { continuation: 0x48513c });
  const outputs = (f, i = 0) => [f.state[key(0x326c, i)], f.state[key(0x3280, i)]];

  await test("secondary: nonpositive counts need no stack or unrelated fields", () => {
    for (const field2d54 of [0, -1, MIN]) {
      const actor = { execution: { field2d54 } };
      equal(createNativeSecondaryPlayback(actor, {}).stepCommands(), { continuation: 0x48513c });
      equal(actor.execution, { field2d54 });
    }
    equal(NATIVE_SECONDARY_PLAYBACK_SCOPE.entry, 0x484d0e);
  });
  await test("secondary: negative reference disables a slot, not its layer byte", () => {
    const f = fixture();
    f.state.field2d54 = 2;
    f.state.field2d68 = MIN;
    f.actor.stackReset.secondaryStacks[0] = null;
    finish(f);
    equal(outputs(f), [-7, -8]);
    equal(outputs(f, 1), [41, 21]);
    equal([f.state.field2db8, f.state.flag2dbc, f.state.field2d90], [-1, 255, 1]);
  });
  await test("secondary: all five slots use real scalar offsets and ignore enable bytes", () => {
    const f = fixture([-12]);
    f.state.field2d54 = 5;
    f.state.field2db8 = 0;
    f.state.flag2dbc = 0;
    const records = f.actor.stackReset.stacks, words = f.raw.words;
    finish(f);
    equal(Array.from({ length: 5 }, (_, i) => outputs(f, i)),
      [[40, -12], [41, 21], [42, 22], [43, 23], [44, 24]]);
    equal([f.state.field2d90, f.primary.field98], [1, 0]);
    assert(f.actor.stackReset.stacks === records && f.raw.words === words);
  });
  await test("secondary: a last frame yields before exhaustion and untouched trailing backing", () => {
    const f = fixture([MIN, 99]);
    f.raw.field90 = 1;
    finish(f);
    equal(outputs(f), [40, MIN]);
    equal([f.raw.field98, f.state.field2d90], [1, 1]);
    finish(f);
    equal([f.raw.field98, f.state.field2d90, f.state.field2d68], [1, 0, -1]);
    equal(f.state.field2db8, -256);
  });
  await test("secondary: entry exhaustion clears outputs, metadata, then only its layer byte", () => {
    const f = fixture([]);
    const writes = [], original = f.state;
    f.actor.execution = new Proxy(original, {
      set(target, name, value) { writes.push([name, value]); target[name] = value; return true; },
    });
    createNativeSecondaryPlayback(f.actor, f.world).stepCommands();
    equal(writes, [["field2d90", 0], ["field3280", -1], ["field326c", -1],
      ["field2d68", -1], ["field2d7c", -1], ["field2db8", -256]]);
    equal(f.state.field2da4, 0);
  });
  await test("secondary: exhaustion after verbs does not clear the layer byte", () => {
    const f = fixture([BIT, 4]);
    finish(f);
    equal([f.state.field306c, f.state.field2d90, f.state.field2d68], [16, 0, -1]);
    equal(outputs(f), [-1, -1]);
    equal([f.state.field2db8, f.state.flag2dbc], [-1, 255]);
  });
  await test("secondary: real restart receives five native arguments and waits until next call", () => {
    for (const words of [[], [BIT, 0]]) {
      const f = fixture(words);
      f.state.field2d90 = 3;
      f.world.restartSecondaryStack = function(a, ...args) {
        assert(this === f.world && a === f.actor);
        equal(args, [60, -1, 2, 0, -1]);
        equal(f.state.field2d90, 2);
        f.raw.words = [77]; f.raw.field90 = 1; f.raw.field98 = 0;
      };
      finish(f);
      equal(outputs(f), [-7, -8]);
      equal(f.raw.field98, 0);
      finish(f);
      equal(outputs(f), [40, 77]);
    }
  });
  await test("secondary: repeat 999 is sticky, 1000 reaches 999, signed decrement wraps", () => {
    for (const [before, after] of [[999, 999], [1000, 999], [998, 997], [MIN, MAX]]) {
      for (const words of [[], [BIT, 1]]) {
        const f = fixture(words);
        f.state.field2d90 = before;
        let received;
        f.world.restartSecondaryStack = (a, ...args) => { received = args; };
        finish(f);
        equal(received, [60, -1, after, 0, -1]);
        equal(f.state.field2d90, after);
      }
    }
  });
  await test("secondary: missing restart fails after repeat mutation, never invents success", () => {
    for (const words of [[], [BIT, 3]]) {
      const f = fixture(words);
      f.state.field2d90 = 999;
      throws(() => f.core.stepCommands(), "requires restartSecondaryStack");
      equal([f.state.field2d90, f.state.field2d68], [999, 40]);
      equal(outputs(f), [-7, -8]);
    }
  });
  await test("secondary: control shifts mask to five bits with signed DWORD results", () => {
    for (const [bit, expected] of [[-1, MIN], [31, MIN], [32, 1], [63, MIN],
      [MIN, 1], [MAX, MIN], [33, 2]]) {
      const f = fixture([BIT, bit, 9]);
      finish(f);
      equal(f.state.field306c, expected);
      equal(outputs(f), [40, 9]);
    }
    const f = fixture([BIT, 2, BIT, 31, 7]);
    f.state.field306c = 1;
    finish(f);
    equal(f.state.field306c, MIN + 5);
  });
  await test("secondary: RAND opcode and operand execute with live cursor before each draw", () => {
    const f = fixture([RAND, BIT, BIT, RAND, 31, 31, 19]);
    finish(f);
    equal(f.events, [["draw", 3], ["draw", 6]]);
    equal([f.raw.field98, f.state.field306c], [7, MIN]);
    equal(outputs(f), [40, 19]);
  });
  await test("secondary: enable and disable consume PRIMARY operands, not secondary operands", () => {
    const f = fixture([DISABLE, ENABLE, 73], [-1, 3, 900]);
    finish(f);
    equal([f.raw.field98, f.primary.field98], [3, 2]);
    equal(f.state.field2db8, 0x01ffff00);
    equal(outputs(f), [40, 73]);
  });
  await test("secondary: primary RAND resolves -1 to current only; fifth enable is a byte", () => {
    const f = fixture([ENABLE, 73], [RAND, 4, 4]);
    f.state.flag2dbc = 255;
    finish(f);
    equal([f.state.flag2dbc, f.state.field2db8, f.primary.field98], [1, -1, 3]);
    equal(f.events, [["draw", 3]]);
    const current = fixture();
    current.state.field2d54 = 5;
    current.actor.stackReset.stacks.s4 = stack([DISABLE, 29]);
    current.primary.words = [-1];
    finish(current);
    equal([current.state.flag2dbc, current.state.field2db8], [0, -1]);
  });
  await test("secondary: invalid layer indices fail after consuming both native streams", () => {
    for (const target of [-2, 5, MAX]) {
      const f = fixture([ENABLE, 19], [target]);
      throws(() => f.core.stepCommands(), "secondary slot index");
      equal([f.raw.field98, f.primary.field98, f.state.field2db8], [1, 1, -1]);
    }
  });
  await test("secondary: explicit reference writes current or cross-slot scalars only", () => {
    const f = fixture([REFERENCE, 81, -1, REFERENCE, -7, 4, 11]);
    f.actor.stackReset.secondaryStacks[4] = null;
    finish(f);
    equal(outputs(f), [81, 11]);
    equal(f.state.field2d78, -7);
    equal([f.state.field2d8c, f.state.field3290], [64, -8]);
  });
  await test("secondary: lookahead saves/restores cursor and preserves save backing identity", () => {
    const f = fixture([REFERENCE, -1, -1, 18, 19]);
    const saved = f.raw.savedPositions;
    f.raw.field84 = 1; saved.push(100, 200);
    finish(f);
    equal([f.state.field2d68, f.raw.field98, f.raw.field84], [18, 4, 1]);
    equal(saved, [100, 200, 3]);
    assert(f.raw.savedPositions === saved);
    equal(outputs(f), [18, 18]);
  });
  await test("secondary: lookahead RAND draws twice, restores cursor but never RNG", () => {
    const f = fixture([REFERENCE, -1, -1, RAND, 10, 12]);
    const samples = [4, 8], draws = [], writes = [];
    const resolve = createNativeStackRand(() => {
      draws.push([f.raw.field98, f.raw.field84]); return samples.shift();
    });
    const original = f.raw;
    f.raw = new Proxy(original, {
      set(target, name, value) { writes.push([name, value]); target[name] = value; return true; },
    });
    f.actor.stackReset.stacks.s0 = f.raw;
    f.world.resolveStackRand = (a, s) => { assert(s === f.raw); return resolve(s); };
    finish(f);
    equal(draws, [[6, 0], [6, -1]]);
    equal(outputs(f), [11, 12]);
    equal(writes, [["field98", 1], ["field98", 2], ["field98", 3], ["field84", 0],
      ["field98", 4], ["field98", 5], ["field98", 6], ["field98", 3], ["field84", -1],
      ["field98", 4], ["field98", 5], ["field98", 6]]);
  });
  await test("secondary: lookahead uses descriptor Skip even for explicit control verbs", () => {
    const f = fixture([REFERENCE, -1, -1, BIT, RAND, 1, 1, 27]);
    f.world.stackCommands[9].argument_count = 1;
    const counts = [];
    const get = f.world.getStackVerbOperandCount;
    f.world.getStackVerbOperandCount = (a, op) => { counts.push(op); return get(a, op); };
    finish(f);
    equal(counts, [BIT, BIT]);
    equal(f.events, [["draw", 7]]);
    equal([f.state.field306c, f.state.field2d68, f.raw.field84], [2, 27, -1]);
    equal(outputs(f), [27, 27]);
  });
  await test("secondary: lookahead zero remaining overrides scanned opcode with zero", () => {
    const f = fixture([REFERENCE, -1, 1, 7]);
    f.state.field2d54 = 1;
    const target = f.actor.stackReset.stacks.s1 = stack([CMD + 8, 100]);
    f.world.stackCommands[8].argument_count = 1;
    finish(f);
    equal(f.state.field2d6c, 0);
    equal([target.field98, target.field84, target.savedPositions[0]], [0, -1, 0]);
    equal(f.events, []);
  });
  await test("secondary: empty lookahead and signed exhausted target restore without word reads", () => {
    for (const [end, cursor] of [[0, 0], [MIN, MAX], [4, 9]]) {
      const f = fixture([REFERENCE, -1, 1, 7]);
      const target = f.actor.stackReset.stacks.s1 = { field90: end, field98: cursor,
        field84: -1, savedPositions: [] };
      finish(f);
      equal(f.state.field2d6c, 0);
      equal([target.field98, target.field84], [cursor, -1]);
    }
  });
  await test("secondary: condition stores full signed result and skips only for zero", () => {
    for (const result of [0, 1, -1, MIN, MAX]) {
      const f = fixture([CONDITION, RAND, -5, -5, 22, 9]);
      let skips = 0;
      f.world.evaluateStackCondition = function(a, left, right) {
        assert(this === f.world && a === f.actor);
        equal([left, right, f.raw.field98], [-5, 22, 5]);
        return result;
      };
      f.world.skipStackLoop = (a, s) => {
        assert(s === f.raw); equal(f.state.field2da4, 0); skips++;
      };
      finish(f);
      equal([f.state.field2da4, skips], [result, result === 0 ? 1 : 0]);
      equal(outputs(f), [40, 9]);
    }
  });
  await test("secondary: ELSE skips for any nonzero stored condition and has no operands", () => {
    for (const condition of [0, 1, -99]) {
      const f = fixture([ELSE, 42]);
      f.state.field2da4 = condition;
      let skips = 0;
      f.world.skipStackLoop = (a, s) => { equal(s.field98, 1); skips++; };
      finish(f);
      equal(skips, condition === 0 ? 0 : 1);
      equal(outputs(f), [40, 42]);
    }
  });
  await test("secondary: sound handler owns consumed operands when it returns true", () => {
    const f = fixture([CMD + 13, 999, 42]);
    delete f.world.getStackVerbOperandCount;
    delete f.world.skipStackOperands;
    f.world.handleStackSoundVerb = function(a, op, s) {
      assert(this === f.world && a === f.actor && s === f.raw);
      equal([op, s.field98], [CMD + 13, 1]);
      s.field98++;
      return true;
    };
    finish(f);
    equal(outputs(f), [40, 42]);
  });
  await test("secondary: unknown/END verbs use sound then actual descriptor Skip, not primary semantics", () => {
    const f = fixture([CMD + 3, RAND, null, {}, CMD + 0x63, 51]);
    f.world.stackCommands[3].argument_count = 1;
    f.world.stackCommands[3].name = "unrelated0";
    f.world.stackCommands[3].type_signature = "";
    delete f.world.resolveStackRand;
    finish(f);
    equal(f.events, [["sound", CMD + 3, 1], ["sound", CMD + 0x63, 5]]);
    equal(outputs(f), [40, 51]);
    equal(f.raw.field98, 6);
  });
  await test("secondary: every operand reloads secondary identity after a RAND callback", () => {
    const f = fixture([CONDITION, RAND, 0, 0]);
    const replacement = stack([23, 46]);
    f.world.resolveStackRand = (a, s) => {
      assert(s === f.raw); s.field98 = 4;
      f.actor.stackReset.stacks.replacement = replacement;
      f.actor.stackReset.secondaryStacks[0] = "replacement";
      return -8;
    };
    f.world.evaluateStackCondition = (a, left, right) => {
      equal([left, right], [-8, 23]); return -4;
    };
    finish(f);
    equal([f.raw.field98, replacement.field98, f.state.field2da4], [4, 2, -4]);
    equal(outputs(f), [40, 46]);
  });
  await test("secondary: condition callback mutation is visible to skip and subsequent fetch", () => {
    const f = fixture([CONDITION, 3, 4]);
    const replacement = stack([17]);
    f.world.evaluateStackCondition = () => {
      f.actor.stackReset.stacks.s0 = replacement; return 0;
    };
    f.world.skipStackLoop = (a, s) => { assert(s === replacement); s.words[0] = 28; };
    finish(f);
    equal(outputs(f), [40, 28]);
    equal(f.raw.field98, 3);
  });
  await test("secondary: default sound and descriptor callbacks each precede live stack reload", () => {
    const f = fixture([CMD + 10]);
    const middle = stack([123]), replacement = stack([456, 82]);
    f.world.handleStackSoundVerb = () => { f.actor.stackReset.stacks.s0 = middle; return false; };
    f.world.getStackVerbOperandCount = () => {
      assert(f.actor.stackReset.stacks.s0 === middle);
      f.actor.stackReset.stacks.s0 = replacement; return 1;
    };
    finish(f);
    equal([middle.field98, replacement.field98, f.raw.field98], [0, 2, 1]);
    equal(outputs(f), [40, 82]);
  });
  await test("secondary: lookahead rereads descriptor count after Skip", () => {
    const f = fixture([REFERENCE, -1, 1, 55]);
    f.actor.stackReset.stacks.s1 = stack([CMD + 8, 33]);
    const events = [];
    f.world.getStackVerbOperandCount = () => {
      const value = f.world.stackCommands[8].argument_count;
      events.push(["count", value]); return value;
    };
    f.world.skipStackOperands = (a, s, n) => {
      equal(n, 0); equal(s.field98, 1);
      f.world.stackCommands[8].argument_count = 1;
      events.push(["skip"]);
    };
    finish(f);
    equal(events, [["count", 0], ["skip"], ["count", 1]]);
    equal(f.state.field2d6c, 0);
  });
  await test("secondary: lookahead restores the live target pointer, not its saved original", () => {
    const f = fixture([REFERENCE, -1, 1, 10]);
    const target = f.actor.stackReset.stacks.s1 = stack([RAND, 4, 4]);
    const replacement = stack([]);
    replacement.field84 = 0; replacement.savedPositions = [71];
    f.world.resolveStackRand = (a, s) => {
      assert(s === target); s.field98 = 3;
      f.actor.stackReset.stacks.s1 = replacement; return 18;
    };
    finish(f);
    equal([target.field84, target.field98, replacement.field84, replacement.field98], [0, 3, -1, 71]);
    equal(f.state.field2d6c, 18);
  });
  await test("secondary: failed lookahead retains pushed save and consumed cursor", () => {
    const f = fixture([REFERENCE, -1, -1, CMD + 8]);
    delete f.world.getStackVerbOperandCount;
    throws(() => f.core.stepCommands(), "requires getStackVerbOperandCount");
    equal([f.raw.field84, f.raw.field98, f.state.field2d68], [0, 4, 40]);
    equal(f.raw.savedPositions, [3]);
  });
  await test("secondary: save overflow fails after native depth increment, without cursor rollback", () => {
    const f = fixture([REFERENCE, -1, -1, 8]);
    f.raw.field84 = 9;
    throws(() => f.core.stepCommands(), "saved cursor depth");
    equal([f.raw.field84, f.raw.field98], [10, 3]);
    const wrap = fixture([REFERENCE, -1, -1, 8]);
    wrap.raw.field84 = MAX;
    throws(() => wrap.core.stepCommands(), "saved cursor depth");
    equal(wrap.raw.field84, MIN);
  });
  await test("secondary: absent saved backing fails only after native save depth write", () => {
    const f = fixture([REFERENCE, -1, -1, 8]);
    delete f.raw.savedPositions;
    throws(() => f.core.stepCommands(), "requires stack.savedPositions");
    equal([f.raw.field84, f.raw.field98], [0, 3]);
  });
  await test("secondary: live slot count shrinks or grows after callbacks", () => {
    const f = fixture([BIT, RAND, 1, 1, 5]);
    f.state.field2d54 = 2;
    f.world.resolveStackRand = (a, s) => { s.field98 += 3; f.state.field2d54 = 1; return 2; };
    finish(f);
    equal(outputs(f, 1), [-7, -8]);
    const grow = fixture([]);
    grow.state.field2d90 = 2;
    grow.world.restartSecondaryStack = () => { grow.state.field2d54 = 2; };
    finish(grow);
    equal(outputs(grow, 1), [41, 21]);
  });
  await test("secondary: sixth unbacked slot errors after first five frame mutations", () => {
    const f = fixture();
    f.state.field2d54 = 6;
    throws(() => f.core.stepCommands(), "secondary slot index");
    equal(outputs(f, 4), [44, 24]);
    equal(f.raw.field98, 1);
  });
  await test("secondary: required callbacks are reached-only and preserve preceding writes", () => {
    const f = fixture([BIT, 2, ELSE, 9]);
    delete f.world.resolveStackRand;
    delete f.world.skipStackLoop;
    delete f.world.handleStackSoundVerb;
    finish(f);
    equal(f.state.field306c, 4);
    const missing = fixture([BIT, 5, CONDITION, 2, 3]);
    throws(() => missing.core.stepCommands(), "requires evaluateStackCondition");
    equal([missing.state.field306c, missing.raw.field98, missing.state.field2da4], [32, 5, 0]);
  });
  await test("secondary: synchronous and result type contracts reject without undoing effects", () => {
    const sound = fixture([CMD]);
    sound.world.handleStackSoundVerb = () => 1;
    throws(() => sound.core.stepCommands(), "boolean sound result");
    equal(sound.raw.field98, 1);
    const condition = fixture([CONDITION, 1, 2]);
    condition.world.evaluateStackCondition = () => 2147483648;
    throws(() => condition.core.stepCommands(), "condition result");
    equal([condition.raw.field98, condition.state.field2da4], [3, 0]);
    const asyncRand = fixture([RAND, 2, 2]);
    asyncRand.world.resolveStackRand = (a, s) => { s.field98 = 3; return Promise.resolve(2); };
    throws(() => asyncRand.core.stepCommands(), "synchronous resolveStackRand");
    equal(asyncRand.raw.field98, 3);
  });
  await test("secondary: unbacked operand errors after opcode; failed RAND keeps native increments", () => {
    const f = fixture([BIT]);
    throws(() => f.core.stepCommands(), "backing word index");
    equal([f.raw.field98, f.state.field306c], [1, 0]);
    const random = fixture([BIT, RAND, 2]);
    throws(() => random.core.stepCommands(), "outside stack.words");
    equal([random.raw.field98, random.state.field306c], [3, 0]);
    const invalid = fixture([NaN]);
    throws(() => invalid.core.stepCommands(), "stack word");
    equal(invalid.raw.field98, 0);
  });
  await test("secondary: invalid reference index consumes operands before failing", () => {
    for (const target of [-2, 5]) {
      const f = fixture([REFERENCE, 99, target, 8]);
      throws(() => f.core.stepCommands(), "secondary slot index");
      equal([f.raw.field98, f.state.field2d68], [3, 40]);
    }
  });
  await test("secondary: exhausted fifth slot clears only fifth byte; negative repeats still decrement", () => {
    const f = fixture();
    f.state.field2d54 = 5;
    f.actor.stackReset.stacks.s4 = stack([]);
    f.state.field2da0 = -4;
    finish(f);
    equal([f.state.flag2dbc, f.state.field2db8, f.state.field2da0], [0, -1, -5]);
    equal([f.state.field2d78, f.state.field2d8c, ...outputs(f, 4)], [-1, -1, -1, -1]);
  });
  await test("secondary: bounded command progress rejects callback cursor replay", () => {
    const f = fixture([CMD]);
    let calls = 0;
    f.world.handleStackSoundVerb = (a, op, s) => { calls++; s.field98 = 0; return true; };
    throws(() => f.core.stepCommands(), "bounded progress");
    equal([calls, f.raw.field98, f.state.field2d90], [4096, 0, 1]);
  });
  await test("secondary: bounded lookahead progress leaves save state intact", () => {
    const f = fixture([REFERENCE, -1, 1, 8]);
    const target = f.actor.stackReset.stacks.s1 = stack([CMD]);
    f.world.getStackVerbOperandCount = () => -1;
    f.world.skipStackOperands = (a, s) => { s.field98 = 0; };
    throws(() => f.core.stepCommands(), "bounded progress");
    equal([target.field84, target.field98, f.raw.field98, f.state.field2d6c], [0, 0, 3, 41]);
  });
}
