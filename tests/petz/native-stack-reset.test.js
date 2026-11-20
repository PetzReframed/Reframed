import { createNativeStackReset } from "/petz/native-stack-reset.js";

export default async function(test, equal, assert) {
  const END = 0x40000001, ALT_END = 0x40000016, RAND = 0x4000002f, VERB = 0x40000032;
  const zeroWords = [0x4000000b, 0, VERB, -1, 0x40000003, 0x40000063];
  const finishWords = resource => [0x4000000b, 0, 0x40000014, resource, 0x40000063];
  function fixture(fields = {}, words = [10, 20, END, 90]) {
    const events = [];
    const raw = {
      field3030: 0, field33a4: 1, field2f94: 1, flag3014: 1, field2d64: 0,
      field302c: 70, field3028: 71, field2df0: 72, field2df4: 73, field2f88: 74,
      field2fc0: 75, field1d8: 76, field3244: 77, field3248: 78, flag3015: 255,
      flag2dc4: 254, flag2dc5: 253, field2db8: 79, flag2dbc: 252,
      field3016: 345, field2dbd: 346, ...fields,
    };
    const stack = { field84: -1, field90: words.length, field94: 200, field98: 0,
      savedPositions: [], words: [...words], keep: 91 };
    const extra = { field84: -1, field90: 4, field94: 8, field98: 2,
      savedPositions: [], words: [1, 2, 3, 4], keep: 92 };
    const records = {
      activeStack: "main", stackSlots: ["main", "extra"], stacks: { main: stack, extra },
      normalActions: [{ field8: 80, fieldc: 81, field10: 3, field14: 0 }],
      specialActions: [{ field8: 82, fieldc: 83, field10: 4, field14: 0 }],
      resources: { field8: 10, field322c: 2, field150: 10 }, capturedValues: [999, 998, 997, 996],
    };
    const actor = { kind: "pet", id: 1, execution: new Proxy(raw, {
      set(target, key, value) { events.push(["write", key, value]); target[key] = value; return true; },
    }), stackReset: records };
    const world = {
      resetStackFudger(pet, offset) { assert(pet === actor); events.push(["fudger", offset]); },
      resolveStackRand(pet, current) {
        assert(pet === actor); events.push(["rand", current.field98]);
        const value = current.words[current.field98 + 1]; current.field98 += 3; return value;
      },
      getStackVerbOperandCount(pet, verb) { assert(pet === actor); events.push(["arity", verb]); return 1; },
      skipStackOperands(pet, current, count) {
        assert(pet === actor); events.push(["skip", current.field98, count]); current.field98 += count;
      },
      compressStack(pet, current) {
        assert(pet === actor); events.push(["compress", current.field98, current.field90, current.field94]);
      },
      queueStackWords(pet, values) { assert(pet === actor); events.push(["queue", values]); },
      getStackResetGlobals(pet) { assert(pet === actor); events.push(["globals"]); },
      resetStack(pet, type, flags) {
        assert(pet === actor); events.push(["virtual", type, flags]); api.resetStack(type, flags);
      },
    };
    const api = createNativeStackReset(actor, world);
    return { actor, raw, stack, extra, records, world, events, api };
  }
  const queues = f => f.events.filter(event => event[0] === "queue").map(event => event[1]);
  function throws(work, part) {
    let failure;
    try { work(); } catch (error) { failure = error; }
    assert(failure instanceof Error, `Expected ${part}`);
    assert(failure.message.includes(part), failure.message);
  }
  await test("stack reset: Pet wrapper precedes every Script write; unknown types only clear two DWORDs", () => {
    const f = fixture();
    const before = JSON.stringify(f.records);
    f.api.resetStack(-2147483648, 2147483647);
    equal(f.events, [["fudger", 0x1828], ["write", "field2fc0", 0], ["write", "field1d8", 0]]);
    equal(JSON.stringify(f.records), before);
    equal(f.raw.field3028, 71);
  });
  await test("stack reset: Script entry does not reset Pet Fudger and needs no records for unknown type", () => {
    const f = fixture();
    delete f.actor.stackReset;
    delete f.world.resetStackFudger;
    f.api.resetScriptStack(2147483647, -2147483648);
    equal(f.events, [["write", "field2fc0", 0], ["write", "field1d8", 0]]);
  });
  for (const stop of [END, ALT_END]) {
    await test(`stack reset: type zero selectively truncates at ${stop.toString(16)} and restores cursor`, () => {
      const f = fixture({}, [11, VERB, 444, stop, 55]);
      f.stack.field98 = 1;
      const original = [...f.stack.words];
      f.api.resetStack(0, -9);
      equal(f.stack.field98, 1);
      equal(f.stack.field90, 4);
      equal(f.stack.field94, 200);
      equal(f.stack.field84, -1);
      equal(f.stack.savedPositions, [1]);
      equal(f.stack.words, original);
      equal(f.events.filter(event => ["arity", "skip", "compress", "queue"].includes(event[0])),
        [["arity", VERB], ["skip", 2, 1], ["compress", 1, 4, 200], ["queue", zeroWords]]);
      equal(f.raw.field3028, 81);
      equal(f.raw.field302c, 70);
      equal(f.raw.field2df0, 72);
      equal(f.raw.flag3015, 255);
    });
  }
  await test("stack reset: type zero extends watermark after forced read at logical end", () => {
    const f = fixture({ field3030: -1 }, [END]);
    f.stack.field90 = 0;
    f.stack.field94 = 0;
    f.api.resetStack(0, 0);
    equal(f.stack.field90, 1);
    equal(f.stack.field94, 1);
    equal(f.raw.field3028, 70);
  });
  await test("stack reset: type zero swaps selected pointer after compress, preserving other stacks", () => {
    const f = fixture({ field2d64: 1, field3030: 100000 });
    f.records.activeStack = "extra";
    const originalMain = JSON.stringify(f.stack);
    f.api.resetStack(0, 0);
    equal(f.records.stackSlots, ["extra", "main"]);
    equal(f.records.activeStack, "extra");
    equal(f.raw.field2d64, 0);
    equal(f.raw.field3028, 83);
    equal(JSON.stringify(f.stack), originalMain);
    equal(f.extra.field98, 2);
  });
  for (const type of [1, 2]) {
    await test(`stack reset: type ${type} full ordered body captures values without erasing backing records`, () => {
      const f = fixture({}, [10, VERB, 9999, -2147483648, ALT_END, 100]);
      const extraBefore = JSON.stringify(f.extra);
      f.api.resetStack(type, 1);
      equal(f.events, [
        ["fudger", 0x1828], ["write", "field2fc0", 0], ["write", "field1d8", 0],
        ["write", "field3244", -1], ["write", "field3248", 0],
        ["write", "field2df0", 0], ["write", "field2df4", 0],
        ["write", "field2df0", 1], ["arity", VERB], ["skip", 2, 1],
        ["write", "field2df0", 2], ["write", "field302c", 80], ["write", "field3028", 80],
        ["globals"], ["write", "field2df0", 1], ["write", "field2f88", 3],
        ...(type === 2 ? [["write", "field2df4", 0], ["write", "field2df0", 0]] : []),
        ["write", "field2fc0", 0], ["write", "flag3015", 0], ["write", "field2d64", 0],
        ["write", "flag2dc4", 0], ["write", "flag2dc5", 0],
        ["queue", [END, 0x40000063]], ["queue", finishWords(3)],
        ["write", "field2db8", 0], ["write", "flag2dbc", 0],
      ]);
      equal(f.records.capturedValues, [10, -2147483648, 997, 996]);
      equal(f.stack.words, [10, VERB, 9999, -2147483648, ALT_END, 100]);
      equal([f.stack.field98, f.stack.field90, f.stack.field94, f.stack.field84], [0, 0, 200, -1]);
      equal(JSON.stringify(f.extra), extraBefore);
      equal([f.raw.field3016, f.raw.field2dbd], [345, 346]);
      assert(JSON.parse(JSON.stringify(f.actor.stackReset)).activeStack === "main");
    });
  }
  for (const fields of [
    { field3030: -1, flag3014: 0, field2f94: 2 },
    { field3030: 0, flag3014: 0, field2f94: 2 },
    { field3030: 100000, flag3014: 255, field2f94: 2 },
  ]) {
    await test(`stack reset: type one delegates virtual reset(0,5), index ${fields.field3030}`, () => {
      const f = fixture(fields);
      f.records.specialActions[0].field14 = -32768;
      f.api.resetStack(1, 90);
      equal(f.events.slice(0, 5), [
        ["fudger", 0x1828], ["write", "field2fc0", 0], ["write", "field1d8", 0],
        ["virtual", 0, 5], ["fudger", 0x1828],
      ]);
      equal(queues(f), [zeroWords]);
      equal(f.raw.field3244, 77);
    });
  }
  await test("stack reset: type one BYTE bypass avoids unread counter for no action", () => {
    const f = fixture({ field3030: -1, flag3014: 255 });
    delete f.raw.field2f94;
    delete f.records.normalActions;
    delete f.records.resources.field8;
    delete f.world.getStackResetGlobals;
    f.api.resetStack(1, 0);
    equal(queues(f), [finishWords(2)]);
    equal(f.raw.field2df0, 72);
    equal(f.raw.field2df4, 73);
    equal(f.raw.field2f88, 74);
  });
  await test("stack reset: type one action flag overrides nonzero BYTE and threshold one stays full reset", () => {
    const f = fixture({ flag3014: 255, field2f94: 1 });
    f.records.normalActions[0].field14 = 32767;
    f.api.resetStack(1, 8);
    equal(queues(f), [[END, 0x40000063], finishWords(3)]);
  });
  await test("stack reset: type two negative action preserves capture fields and tolerates null primary", () => {
    const f = fixture({ field3030: -1 });
    delete f.raw.flag3014;
    delete f.raw.field2f94;
    delete f.records.stacks;
    f.records.activeStack = null;
    f.records.stackSlots[0] = null;
    f.api.resetStack(2, 5);
    equal([f.raw.field2df0, f.raw.field2df4, f.raw.field2f88], [72, 73, 74]);
    equal(queues(f), [finishWords(2)]);
  });
  await test("stack reset: special action table, <= threshold chooses fieldc and negative flags stay signed", () => {
    const f = fixture({ field3030: 100000, field2f94: 3 });
    f.api.resetStack(1, -2147483648);
    equal(f.raw.field3028, 83);
    equal(f.raw.field2df0, -2147483648);
    equal(f.raw.field2f88, 4);
    equal(queues(f), [[END, 0x40000063], finishWords(4)]);
  });
  await test("stack reset: no remaining words skips type-two scan; flags above count do not extend", () => {
    const f = fixture({}, []);
    f.api.resetStack(2, 2147483647);
    equal(f.raw.field3028, 81);
    equal(f.records.capturedValues, [999, 998, 997, 996]);
    equal(f.stack.savedPositions, [0]);
  });
  await test("stack reset: capture caps storage at 100 but comparison counts every frame", () => {
    const f = fixture({ field2f94: 100 }, [...Array(103).fill(7), END]);
    f.api.resetStack(1, 101);
    equal(f.raw.field2df0, 100);
    equal(f.raw.field3028, 80);
    equal(f.records.capturedValues.length, 100);
  });
  await test("stack reset: scan falls off logical end without sentinel", () => {
    const f = fixture({}, [3, 4]);
    f.api.resetStack(0, 0);
    equal(f.stack.field90, 2);
    equal(queues(f), [zeroWords]);
  });
  for (const type of [0, 2]) {
    await test(`stack reset: type ${type} RAND resolves through reached external callback`, () => {
      const f = fixture({}, [RAND, 17, 17, END]);
      f.api.resetStack(type, 0);
      equal(f.events.filter(event => event[0] === "rand"), [["rand", 0]]);
      if (type === 2) equal(f.records.capturedValues[0], 17);
      else equal(f.stack.field90, 4);
    });
  }
  await test("stack reset: RAND may yield stop or command, not only literal frames", () => {
    const f = fixture({}, [RAND, VERB, VERB, 44, RAND, ALT_END, ALT_END, 9]);
    f.api.resetStack(0, 0);
    equal(f.stack.field90, 7);
    equal(f.events.filter(event => ["arity", "skip", "rand"].includes(event[0])),
      [["rand", 0], ["arity", VERB], ["skip", 3, 1], ["rand", 4]]);
  });
  for (const [selector, count, fallback, total, expected] of [
    [-32768, undefined, 2, 10, 2], [10, 10, 2, 10, 2],
    [32767, 32768, 2, 32768, 32767], [3, 10, 2, 3, 2],
    [3, 10, -1, 0, -1],
  ]) {
    await test(`stack reset: signed WORD/resource bounds ${selector}/${count}/${total}`, () => {
      const f = fixture();
      f.records.normalActions[0].field10 = selector;
      f.records.resources = { field8: count, field322c: fallback, field150: total };
      f.api.resetStack(2, 0);
      equal(queues(f).at(-1), finishWords(expected));
    });
  }
  await test("stack reset: callbacks can change active stack and post-queue action, both are reread live", () => {
    const f = fixture({}, [RAND, 1, 1, END]);
    f.extra.words = [88, END, 77, 66];
    f.extra.field98 = 0;
    f.extra.field84 = 0;
    f.extra.savedPositions = [2];
    f.world.resolveStackRand = () => { f.records.activeStack = "extra"; return 7; };
    f.world.queueStackWords = (_pet, values) => {
      f.events.push(["queue", values]); f.raw.field3030 = 100000;
    };
    f.api.resetStack(2, 0);
    equal(f.records.capturedValues.slice(0, 2), [7, 88]);
    equal(f.extra.field98, 2);
    equal(f.stack.field84, 0);
    equal(queues(f).at(-1), finishWords(4));
  });
  await test("stack reset: valid resource never reads a missing default", () => {
    const f = fixture();
    delete f.records.resources.field322c;
    f.api.resetStack(2, 0);
    equal(queues(f).at(-1), finishWords(3));
  });
  await test("stack reset: post-globals capture count and action are read live", () => {
    const f = fixture();
    f.world.getStackResetGlobals = () => {
      f.raw.field2df0 = 8;
      f.raw.field3030 = 100000;
    };
    f.api.resetStack(1, 5);
    equal(f.raw.field2df0, 5);
    equal(f.raw.field3028, 80);
    equal(f.raw.field2f88, 4);
    equal(queues(f).at(-1), finishWords(4));
  });
  await test("stack reset: invalid reached callback values do not coerce", () => {
    for (const name of ["resolveStackRand", "getStackVerbOperandCount"]) {
      const f = fixture({}, name === "resolveStackRand" ? [RAND, 1, 1] : [VERB, 9]);
      f.world[name] = () => 2147483648;
      throws(() => f.api.resetStack(0, 0), name === "resolveStackRand" ? "resolveStackRand result" : "verb operand count");
      equal(f.raw.field3028, 71);
    }
  });
  for (const [name, type, words, fields] of [
    ["resetStackFudger", 999, [END], {}], ["compressStack", 0, [END], {}],
    ["queueStackWords", 0, [END], {}], ["getStackResetGlobals", 2, [END], {}],
    ["resolveStackRand", 0, [RAND, 1, 1], {}],
    ["getStackVerbOperandCount", 0, [VERB, 1], {}],
    ["skipStackOperands", 0, [VERB, 1], {}],
    ["resetStack", 1, [END], { flag3014: 0, field2f94: 2 }],
  ]) {
    await test(`stack reset: missing reached ${name} fails without recovery`, () => {
      const f = fixture(fields, words);
      delete f.world[name];
      throws(() => f.api.resetStack(type, 0), name === "getStackResetGlobals" ? "getShlGlobals" : name);
      if (name === "resetStackFudger") equal(f.raw.field2fc0, 75);
      else equal(f.raw.field1d8, 0);
    });
  }
  await test("stack reset: canonical shell fallback has actor-less ABI and preserves missing-service failure prefix", () => {
    const f = fixture({}, [END]);delete f.world.getStackResetGlobals;
    let calls=0;f.world.getShlGlobals=(...args)=>{equal(args,[]);calls++;return {};};
    f.api.resetStack(2,0);equal(calls,1);equal(f.raw.field1d8,0);
  });
  await test("stack reset: missing reached scalar/WORD/BYTE/resource readers are not defaulted", () => {
    for (const [target, name, type] of [
      ["raw", "field3030", 0], ["raw", "flag3014", 1], ["raw", "field2f94", 2],
      ["action", "field14", 1], ["action", "field10", 2], ["resources", "field8", 2],
      ["resources", "field150", 2],
    ]) {
      const f = fixture();
      const object = target === "action" ? f.records.normalActions[0]
        : target === "resources" ? f.records.resources : f.raw;
      delete object[name];
      throws(() => f.api.resetStack(type, 0), name);
    }
  });
  await test("stack reset: flags/types require signed DWORD, BYTE/WORD widths reject coercion", () => {
    for (const value of [undefined, NaN, Infinity, 1.5, "1", true, 2147483648, -2147483649]) {
      const f = fixture();
      throws(() => f.api.resetStack(value, 0), "type");
      throws(() => f.api.resetStack(0, value), "flags");
      equal(f.events, []);
    }
    for (const value of [-1, 256, true]) {
      const f = fixture({ flag3014: value });
      throws(() => f.api.resetStack(1, 0), "flag3014");
    }
    for (const name of ["field10", "field14"]) {
      const f = fixture(); f.records.normalActions[0][name] = 32768;
      throws(() => f.api.resetStack(1, 0), name);
    }
  });
  await test("stack reset: missing stack word does not pretend empty type-zero program", () => {
    const f = fixture({}, []);
    throws(() => f.api.resetStack(0, 0), "stack word cursor");
    equal(f.stack.field84, 0);
    equal(f.stack.field90, 0);
  });
  await test("stack reset: stale RAND cursor and backward Skip cycles are bounded", () => {
    for (const rand of [true, false]) {
      const f = fixture({}, rand ? [RAND, 1, 1] : [VERB, 5]);
      if (rand) f.world.resolveStackRand = () => 7;
      else f.world.skipStackOperands = (_pet, stack) => { stack.field98 = 0; };
      throws(() => f.api.resetStack(0, 0), "bounded progress");
    }
  });
  await test("stack reset: acyclic scans have explicit finite 4096-word work bound", () => {
    const f = fixture({}, Array(4097).fill(1));
    throws(() => f.api.resetStack(0, 0), "bounded progress");
    equal(f.stack.field98, 4096);
  });
  await test("stack reset: recursive virtual cycles are bounded and guard unwinds", () => {
    const f = fixture({ flag3014: 0, field2f94: 2 });
    f.world.resetStack = () => f.api.resetStack(1, 0);
    throws(() => f.api.resetStack(1, 0), "bounded recursion");
    f.api.resetStack(99, 0);
    equal(f.raw.field1d8, 0);
  });
  await test("stack reset: callbacks must be synchronous and exceptions retain prior writes", () => {
    const f = fixture();
    f.world.compressStack = () => Promise.resolve();
    throws(() => f.api.resetStack(0, 0), "synchronous compressStack");
    equal(f.stack.field90, 3);
    equal(f.raw.field3028, 71);
    const marker = new Error("native external failure");
    f.world.compressStack = () => { throw marker; };
    throws(() => f.api.resetStack(0, 0), marker.message);
  });
  await test("stack reset: saved cursor capacity and pointer identity bounds are explicit", () => {
    const f = fixture(); f.stack.field84 = 9;
    throws(() => f.api.resetStack(0, 0), "saved cursor depth");
    const g = fixture({ field2d64: 9 });
    throws(() => g.api.resetStack(0, 0), "selected stack index");
    const h = fixture(); delete h.records.stacks.main;
    throws(() => h.api.resetStack(0, 0), "active stack record");
  });
}
