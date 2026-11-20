import { createNativeStackEffects } from "/petz/native-stack-effects.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";
import { createNativeStackOperands } from "/petz/native-stack-operands.js";

export default async function(test, equal, assert) {
  const RAND = 0x4000002f, MIN = -2147483648, MAX = 2147483647;
  const stackOf = words => ({ words, field90: words.length, field98: 0 });
  function throws(work, part) {
    let caught;
    try { work(); } catch (error) { caught = error; }
    assert(caught instanceof Error, `Expected ${part}`);
    assert(caught.message.includes(part), caught.message);
    return caught;
  }
  function fixture(words = [], samples = []) {
    const actor = { execution: { field8: 80, fieldc: 90, field10: 100, flag14: 7, field32ec: 0 } };
    const stack = stackOf(words), events = [];
    let draws = 0;
    const world = {
      field668b38: 17,
      stackCommands: Array.from({ length: 100 }, (_, opcode) => ({ opcode, argument_count: 0 })),
      nextRandom() {
        events.push(["draw", stack.field98]);
        if (draws >= samples.length) throw new Error("RNG budget exhausted");
        return samples[draws++];
      },
      resolveStackRand(receiver, target) {
        assert(receiver === actor && target === stack);
        events.push(["rand", stack.field98]);
        return resolve(target);
      },
      getStackVerbOperandCount(receiver, opcode) {
        assert(receiver === actor);
        events.push(["count", opcode, stack.field98]);
        return operands.getStackVerbOperandCount(opcode);
      },
      skipStackOperands(receiver, target, count) {
        assert(receiver === actor && target === stack);
        events.push(["skip", count, stack.field98]);
        operands.skipStackOperands(target, count);
      },
      playStackSound(receiver, result, sound, fx, zero) {
        assert(receiver === actor && fx === actor.execution);
        equal(result.length, 5);
        equal(Object.keys(result), []);
        equal(zero, 0);
        events.push(["play", sound, stack.field98, world.field668b38]);
      },
      queueStackSound(receiver, sound, fx) {
        assert(receiver === actor && fx === actor.execution);
        events.push(["queue", sound, stack.field98, world.field668b38]);
        return false;
      },
    };
    const resolve = createNativeStackRand(() => world.nextRandom());
    const operands = createNativeStackOperands(world);
    return { actor, stack, world, events, draws: () => draws,
      effects: createNativeStackEffects(actor, world) };
  }

  await test("stack effects: unknown opcodes and native RET/no-op cases do not consume or require state", () => {
    const untouched = new Proxy({}, { get() { throw new Error("unexpected read"); } });
    const effects = createNativeStackEffects(untouched, untouched);
    for (const opcode of [MIN, -1, 0, 0x40000042, 0x40000054, MAX, 0x140000046,
      NaN, Infinity, 0x40000046 + 0.5, undefined, null, "1073741894"]) {
      equal(effects.handleSoundVerb(opcode, untouched), false);
    }
    equal(effects.handleSoundVerb(0x40000043, untouched), true);
    equal(effects.handleSoundVerb(0x40000053, untouched), true);
  });
  await test("stack effects: all selector opcodes literal and RAND branches, signed and byte writes", () => {
    for (const [opcode, field] of [[0x44, "flag14"], [0x45, "fieldc"],
      [0x50, "field10"], [0x51, "field10"], [0x52, "field8"]]) {
      for (const value of [MIN, -1, 0, 1, MAX]) {
        for (const random of [false, true]) {
          const f = fixture(random ? [RAND, value, value] : [value], random ? [32767] : []);
          const before = { ...f.actor.execution };
          equal(f.effects.handleSoundVerb(0x40000000 + opcode, f.stack), true);
          equal(f.actor.execution, { ...before, [field]: field === "flag14" ? +(value !== 0) : value });
          equal(f.stack.field98, random ? 3 : 1);
          equal(f.draws(), +random);
          equal(f.world.field668b38, opcode === 0x45 ? 1 : 17);
        }
      }
    }
  });
  await test("stack effects: snapshot pointers consume operands without sound or RNG, null permits playback", () => {
    for (const snapshot of [{}, new Uint8Array(16), null]) {
      const f = fixture([7], snapshot === null ? [0] : []);
      f.actor.execution.field32ec = snapshot;
      equal(f.effects.handleSoundVerb(0x40000046, f.stack), true);
      equal(f.stack.field98, 1); equal(f.draws(), snapshot === null ? 1 : 0);
      if (snapshot !== null) equal(f.events, []);
    }
  });
  await test("stack effects: ten candidate opcodes, every negative mask and shifted selection", () => {
    for (let opcode = 0x40000046; opcode <= 0x4000004f; opcode++) {
      const play = opcode < 0x4000004b, count = (opcode - 0x40000046) % 5 + 1;
      for (let mask = 0; mask < 1 << count; mask++) {
        const words = Array.from({ length: count }, (_, i) => mask & (1 << i) ? i * 11 : -1);
        const kept = words.filter(word => word >= 0);
        for (const sample of [0, 3, 4, 8, 12, 16, 32767]) {
          const f = fixture(words, kept.length ? [sample] : []);
          if (!kept.length) delete f.actor.execution.field32ec;
          equal(f.effects.handleSoundVerb(opcode, f.stack), true);
          equal(f.stack.field98, count);
          equal(f.draws(), kept.length ? 1 : 0);
          equal(f.events, kept.length
            ? [["draw", count], [play ? "play" : "queue", kept[(sample >> 2) % kept.length], count, 17]]
            : []);
          equal(f.world.field668b38, play && kept.length ? 0 : 17);
        }
      }
    }
  });
  await test("stack effects: candidate RAND repeats, consumption precedes gate and selection", () => {
    for (const gate of [MIN, -1, 0, 1, MAX]) {
      const f = fixture([RAND, 10, 12, RAND, -2, -1, RAND, 20, 22, RAND, 30, 32, RAND, 40, 42],
        [4, 0, 8, 4, 0, 8]);
      f.actor.execution.field32ec = gate;
      equal(f.effects.handleSoundVerb(0x4000004a, f.stack), true);
      equal(f.stack.field98, 15);
      equal(f.draws(), gate === 0 ? 6 : 5);
      equal(f.events.slice(0, 10), [
        ["rand", 0], ["draw", 3], ["rand", 3], ["draw", 6], ["rand", 6], ["draw", 9],
        ["rand", 9], ["draw", 12], ["rand", 12], ["draw", 15],
      ]);
      equal(f.events.slice(10), gate === 0 ? [["draw", 15], ["play", 31, 15, 17]] : []);
    }
  });
  await test("stack effects: exact word/cursor order, live operands, captured FX, shared global and ignored results", () => {
    const f = fixture([RAND, 9, 9, 22], [0, 4]), events = [];
    const original = f.actor.execution;
    original.self = original;
    const raw = f.stack;
    const observed = new Proxy(raw, {
      get(target, key) {
        if (key === "field98" || key === "words") events.push(["get", key]);
        return target[key];
      },
      set(target, key, value) { events.push(["set", key, value]); target[key] = value; return true; },
    });
    raw.words = new Proxy(raw.words, {
      get(target, key) {
        if (/^\d+$/.test(String(key))) events.push(["word", Number(key)]);
        return target[key];
      },
    });
    f.world.resolveStackRand = (actor, target) => {
      assert(actor === f.actor && target === observed);
      events.push(["resolve"]);
      target.field98 = 3;
      raw.words[3] = MAX;
      return 9;
    };
    f.world.nextRandom = () => {
      events.push(["draw"]);
      f.actor.execution = { field8: 999 };
      original.field8 = 123;
      f.world.field668b38 = 55;
      return 4;
    };
    let previousBuffer;
    f.world.playStackSound = (actor, buffer, sound, fx, zero) => {
      assert(actor === f.actor && fx === original && fx.self === fx);
      assert(buffer !== previousBuffer);
      previousBuffer = buffer;
      equal([sound, fx.field8, zero, f.world.field668b38], [MAX, 123, 0, 55]);
      events.push(["play"]);
      buffer[0] = original;
      return false;
    };
    equal(f.effects.handleSoundVerb(0x40000047, observed), true);
    equal(events, [["get", "field98"], ["get", "words"], ["word", 0], ["resolve"],
      ["set", "field98", 3], ["get", "field98"], ["get", "words"], ["word", 3],
      ["set", "field98", 4], ["draw"], ["play"]]);
    equal(f.world.field668b38, 0);
    f.actor.execution = original;
    raw.field98 = 0;
    equal(f.effects.handleSoundVerb(0x40000047, observed), true);
  });
  await test("stack effects: a single candidate still draws, queue captures identity and never clears global", () => {
    const f = fixture([7], [0]);
    const state = f.actor.execution;
    f.world.nextRandom = () => { f.actor.execution = {}; return 32767; };
    f.world.queueStackSound = (receiver, sound, fx) => {
      assert(receiver === f.actor && fx === state);
      equal(sound, 7);
      f.world.field668b38 = -2;
      return false;
    };
    equal(f.effects.handleSoundVerb(0x4000004b, f.stack), true);
    equal(f.world.field668b38, -2);
  });
  await test("stack effects: RAND mutation changes live gate and selectors write before shared global", () => {
    const gated = fixture([RAND, 8, 8], [0]);
    const resolve = gated.world.resolveStackRand;
    gated.world.resolveStackRand = (actor, stack) => {
      const value = resolve(actor, stack);
      actor.execution.field32ec = -1;
      return value;
    };
    gated.effects.handleSoundVerb(0x40000046, gated.stack);
    equal(gated.draws(), 1);
    equal(gated.events, [["rand", 0], ["draw", 3]]);
    const f = fixture([RAND, 8, 8], [0]), events = [];
    const state = f.actor.execution;
    f.actor.execution = new Proxy(state, {
      set(target, key, value) { events.push([key, value, f.stack.field98]); target[key] = value; return true; },
    });
    Object.defineProperty(f.world, "field668b38", {
      set(value) { events.push(["global", value, state.fieldc]); },
    });
    f.effects.handleSoundVerb(0x40000045, f.stack);
    equal(events, [["fieldc", 8, 3], ["global", 1, 8]]);
    const failed = fixture([9], [0]), fault = new Error("native adapter fault");
    failed.world.playStackSound = (actor, result, sound, fx) => {
      fx.field10 = -123;
      failed.world.field668b38 = 81;
      throw fault;
    };
    assert(throws(() => failed.effects.handleSoundVerb(0x40000046, failed.stack), "adapter fault") === fault);
    equal([failed.stack.field98, failed.actor.execution.field10, failed.world.field668b38], [1, -123, 81]);
  });
  await test("stack effects: failed/async callbacks and bad reached data preserve partial mutations", () => {
    for (const name of ["nextRandom", "playStackSound", "queueStackSound"]) {
      for (const kind of ["missing", "throw", "async"]) {
        const f = fixture([12], [0]);
        if (kind === "missing") delete f.world[name];
        if (kind === "throw") f.world[name] = () => { throw new Error("callback fault"); };
        if (kind === "async") f.world[name] = () => Promise.resolve(0);
        throws(() => f.effects.handleSoundVerb(name === "queueStackSound" ? 0x4000004b : 0x40000046, f.stack),
          kind === "throw" ? "callback fault" : name);
        equal(f.stack.field98, 1);
        equal(f.world.field668b38, 17);
      }
    }
    for (const sample of [-1, 32768, 0.5, null, undefined, NaN]) {
      const f = fixture([1], [sample]);
      throws(() => f.effects.handleSoundVerb(0x40000046, f.stack), "MSVCRT");
      equal(f.stack.field98, 1);
      equal(f.world.field668b38, 17);
    }
    const f = fixture([8, undefined]);
    throws(() => f.effects.handleSoundVerb(0x40000047, f.stack), "stack word");
    equal(f.stack.field98, 1);
    equal(f.draws(), 0);
    const gate = fixture([3]);
    delete gate.actor.execution.field32ec;
    throws(() => gate.effects.handleSoundVerb(0x40000046, gate.stack), "field32ec");
    equal(gate.stack.field98, 1);
    const setter = fixture([55]);
    Object.defineProperty(setter.world, "field668b38", { set() { throw new Error("global fault"); } });
    throws(() => setter.effects.handleSoundVerb(0x40000045, setter.stack), "global fault");
    equal(setter.actor.execution.fieldc, 55);
    equal(setter.stack.field98, 1);
    const partial = fixture([RAND, 1]);
    throws(() => partial.effects.handleSoundVerb(0x40000052, partial.stack), "bounds");
    equal(partial.stack.field98, 2);
    equal(partial.actor.execution.field8, 80);
    for (const value of [null, NaN, MAX + 1, MIN - 1, 0.5]) {
      const resolved = fixture([RAND]);
      resolved.world.resolveStackRand = (actor, stack) => { stack.field98 = 1; return value; };
      throws(() => resolved.effects.handleSoundVerb(0x40000052, resolved.stack), "resolved word");
      equal([resolved.stack.field98, resolved.actor.execution.field8], [1, 80]);
    }
  });
  await test("stack effects: every nesting IF and both stopping markers, including nested marker skips", () => {
    for (let opener = 0x40000055; opener <= 0x40000059; opener++) {
      for (const marker of [0x40000011, 0x40000012]) {
        const f = fixture([opener, 123, opener, 124, marker, 10, marker, 20, marker, 999]);
        f.world.stackCommands[opener - 0x40000000].argument_count = 1;
        f.world.stackCommands[marker - 0x40000000].argument_count = 1;
        equal(f.effects.skipToEndOfLoop(f.stack), undefined);
        equal(f.stack.field98, 9);
        equal(f.events, [["count", opener, 1], ["skip", 1, 1],
          ["count", opener, 3], ["skip", 1, 3],
          ["count", marker, 5], ["skip", 1, 5],
          ["count", marker, 7], ["skip", 1, 7]]);
        equal(f.draws(), 0);
      }
    }
  });
  await test("stack effects: skip's top-level RAND is live and repeated, skipped RAND draws no RNG", () => {
    const f = fixture([RAND, 0x40000055, 0x40000055, RAND, {}, undefined,
      RAND, 0x40000011, 0x40000011, RAND, 0x40000012, 0x40000012, 900], [0, 4, 8]);
    f.world.stackCommands[0x55].argument_count = 1;
    equal(f.effects.skipToEndOfLoop(f.stack), undefined);
    equal(f.stack.field98, 12);
    equal(f.draws(), 3);
    equal(f.events, [["rand", 0], ["draw", 3], ["count", 0x40000055, 3], ["skip", 1, 3],
      ["rand", 6], ["draw", 9], ["count", 0x40000011, 9], ["skip", 0, 9],
      ["rand", 9], ["draw", 12]]);
    assert(f.stack.words[4] !== undefined);
  });
  await test("stack effects: no entry end check; stops consume marker but skip neither operands nor end reads", () => {
    for (const marker of [0x40000011, 0x40000012]) {
      const f = fixture([marker, 99]);
      Object.defineProperty(f.stack, "field90", { get() { throw new Error("end read"); } });
      delete f.world.getStackVerbOperandCount;
      delete f.world.skipStackOperands;
      equal(f.effects.skipToEndOfLoop(f.stack), undefined);
      equal(f.stack.field98, 1);
      equal(f.events, []);
    }
    for (const end of [MIN, -1, 0, 1]) {
      const f = fixture([9]);
      f.stack.field90 = end;
      equal(f.effects.skipToEndOfLoop(f.stack), undefined);
      equal(f.stack.field98, 1);
    }
    const f = fixture([0x40000063, 77, -5, 0x40000012, 999]);
    f.world.stackCommands[0x63].argument_count = 1;
    f.effects.skipToEndOfLoop(f.stack);
    equal(f.stack.field98, 4);
    equal(f.events, [["count", 0x40000063, 1], ["skip", 1, 1]]);
  });
  await test("stack effects: descriptor wrapped aliases, zero/negative counts, operand tails outside logical end", () => {
    const f = fixture([0x50000055, RAND, null, null, 0x40000012]);
    f.world.stackCommands[0x55].argument_count = 1;
    f.stack.field90 = 2;
    f.effects.skipToEndOfLoop(f.stack);
    equal(f.stack.field98, 4);
    equal(f.events, [["count", 0x50000055, 1], ["skip", 1, 1]]);
    for (const count of [MIN, -1, 0]) {
      const g = fixture([0x40000054, 0x40000011]);
      g.world.stackCommands[0x54].argument_count = count;
      g.effects.skipToEndOfLoop(g.stack);
      equal(g.stack.field98, 2);
      equal(g.events, [["count", 0x40000054, 1], ["skip", count, 1]]);
    }
  });
  await test("stack effects: skip callback/read ordering is live and logical end loads before cursor", () => {
    const f = fixture([0x40000054, 9, 9]), events = [];
    let cursor = 0;
    Object.defineProperty(f.stack, "field98", {
      get() { events.push("cursor"); return cursor; },
      set(value) { events.push(["cursor=", value]); cursor = value; },
    });
    Object.defineProperty(f.stack, "field90", {
      get() { events.push("end"); return 2; },
    });
    f.world.getStackVerbOperandCount = (actor, opcode) => {
      assert(actor === f.actor);
      equal(opcode, 0x40000054);
      events.push("count");
      f.stack.words[1] = 0x40000012;
      return 0;
    };
    f.world.skipStackOperands = (actor, stack, count) => {
      assert(actor === f.actor && stack === f.stack);
      equal(count, 0);
      events.push("skip");
    };
    f.effects.skipToEndOfLoop(f.stack);
    equal(events, ["cursor", ["cursor=", 1], "count", "skip", "end", "cursor",
      "cursor", ["cursor=", 2]]);
  });
  await test("stack effects: malformed streams, descriptor/RAND failures and iteration bound are explicit", () => {
    for (const words of [[], [null], [NaN], [MAX + 1], [MIN - 1]]) {
      const f = fixture(words);
      throws(() => f.effects.skipToEndOfLoop(f.stack), words.length ? "stack word" : "bounds");
      equal(f.stack.field98, 0);
    }
    for (const cursor of [MIN, -1, MAX, 0.5, NaN]) {
      const f = fixture([0]);
      f.stack.field98 = cursor;
      throws(() => f.effects.skipToEndOfLoop(f.stack), Number.isInteger(cursor) ? "bounds" : "signed32");
      assert(Object.is(f.stack.field98, cursor));
    }
    for (const name of ["resolveStackRand", "getStackVerbOperandCount", "skipStackOperands"]) {
      for (const result of [undefined, Promise.resolve(0)]) {
        const f = fixture([name === "resolveStackRand" ? RAND : 0x40000054]);
        if (result === undefined) delete f.world[name];
        else f.world[name] = () => result;
        throws(() => f.effects.skipToEndOfLoop(f.stack), name);
        equal(f.stack.field98, name === "resolveStackRand" ? 0 : 1);
      }
    }
    const badCount = fixture([0x40000054]);
    badCount.world.stackCommands[0x54].argument_count = null;
    throws(() => badCount.effects.skipToEndOfLoop(badCount.stack), "argument_count");
    equal(badCount.stack.field98, 1);
    const partial = fixture([0x40000054, 8]);
    partial.world.stackCommands[0x54].argument_count = 2;
    throws(() => partial.effects.skipToEndOfLoop(partial.stack), "word index");
    equal(partial.stack.field98, 2);
    const end = fixture([7]);
    end.stack.field90 = undefined;
    throws(() => end.effects.skipToEndOfLoop(end.stack), "field90");
    equal(end.stack.field98, 1);
    const loop = fixture([RAND]);
    let calls = 0;
    loop.world.resolveStackRand = () => { calls++; return 9; };
    throws(() => loop.effects.skipToEndOfLoop(loop.stack), "bounded progress (4096)");
    equal(calls, 4096);
    equal(loop.stack.field98, 0);
  });
}
