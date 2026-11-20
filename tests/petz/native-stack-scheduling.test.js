import { createNativeStackScheduling } from "/petz/native-stack-scheduling.js";
import { createNativePlaybackContext } from "/petz/native-playback-context.js";
import { createNativeStackOperands } from "/petz/native-stack-operands.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";

export default async function(test, equal, assert) {
  const RAND = 0x4000002f, BASE = 0x40000000, END = BASE + 1;
  const stack = (words = [], cursor = 0) => ({
    words, field90: words.length, field98: cursor, field84: -1, savedPositions: [],
  });
  const fixture = (main = stack()) => ({
    execution: { field2d64: 0, field3028: 12, field302c: 34, field3030: 56 },
    stackReset: { activeStack: "main", stackSlots: ["main", "next"],
      secondaryStacks: ["main"], stacks: { main, next: stack([9], 1) } },
  });
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  };
  const wiring = actor => {
    const calls = [];
    const operands = createNativeStackOperands({
      stackCommands: Array.from({ length: 100 }, (_, i) => ({ argument_count: i === 2 ? 1 : 0 })),
    });
    const world = {
      getStackVerbOperandCount(a, opcode) {
        assert(a === actor);
        calls.push(["count", opcode]);
        return operands.getStackVerbOperandCount(opcode);
      },
      skipStackOperands(a, selected, count) {
        assert(a === actor);
        calls.push(["skip", selected.field98, count]);
        operands.skipStackOperands(selected, count);
      },
    };
    return { world, calls, api: createNativeStackScheduling(actor, world) };
  };
  await test("scheduling: push/pop preserve identity and restore only selected metadata", () => {
    const actor = fixture(stack([1, 2], 1));
    const { main, next } = actor.stackReset.stacks;
    next.field84 = 4; next.savedPositions = [91]; next.field94 = 19;
    const words = next.words, saved = next.savedPositions;
    const api = createNativeStackScheduling(actor, {});
    equal(api.pushStackList(), undefined);
    equal(actor.execution, { field2d64: 1, field3028: 34, field302c: 34, field3030: 56 });
    equal([main.field88, main.field8c, main.field98, main.field90], [12, 56, 1, 2]);
    equal([next.field98, next.field90, next.field84, next.field94], [0, 0, 4, 19]);
    assert(next.words === words && next.savedPositions === saved);
    assert(actor.stackReset.stacks.next === next);
    actor.execution.field3028 = 900; actor.execution.field3030 = 901;
    createNativePlaybackContext(actor, {}).popStackList();
    equal([actor.stackReset.activeStack, actor.execution.field2d64,
      actor.execution.field3028, actor.execution.field3030], ["main", 0, 12, 56]);
    equal([main.field98, main.field90], [1, 2]);
  });
  await test("scheduling: push re-reads active before saving second metadata, caches selected", () => {
    const actor = fixture(), records = actor.stackReset;
    const main = records.stacks.main, next = records.stacks.next, other = stack();
    records.stacks.other = other;
    Object.defineProperty(main, "field88", { set(value) {
      equal(value, 12); records.activeStack = "other";
    } });
    Object.defineProperty(next, "field98", { set(value) {
      equal(value, 0); records.activeStack = "main";
    } });
    createNativeStackScheduling(actor, {}).pushStackList();
    equal(other.field8c, 56);
    equal(next.field90, 0);
    equal(main.field8c, undefined);
    equal(actor.execution.field3028, 34);
  });
  await test("scheduling: metadata source getters cannot replace captured destination pointers", () => {
    const actor = fixture(), { main, next } = actor.stackReset.stacks;
    Object.defineProperty(actor.execution, "field3028", {
      get() { actor.stackReset.activeStack = "next"; return 71; },
      set(value) { equal(value, 34); },
    });
    Object.defineProperty(actor.execution, "field3030", {
      get() { actor.stackReset.activeStack = "main"; return 81; },
    });
    createNativeStackScheduling(actor, {}).pushStackList();
    equal([main.field88, main.field8c, next.field88, next.field8c], [71, undefined, undefined, 81]);
  });
  await test("scheduling: push supports first/last backed slots; overflow preserves saves and depth", () => {
    for (const [before, after] of [[-1, 0], [4, 5]]) {
      const actor = fixture();
      actor.execution.field2d64 = before;
      actor.stackReset.stackSlots = Array(6).fill("next");
      createNativeStackScheduling(actor, {}).pushStackList();
      equal(actor.execution.field2d64, after);
      equal(actor.stackReset.activeStack, "next");
    }
    for (const before of [-2, 5, 2147483647]) {
      const actor = fixture();
      actor.execution.field2d64 = before;
      throws(() => createNativeStackScheduling(actor, {}).pushStackList(), "backed stack slot");
      equal(actor.execution.field2d64, (before + 1) | 0);
      equal([actor.stackReset.stacks.main.field88, actor.stackReset.stacks.main.field8c], [12, 56]);
      equal(actor.stackReset.activeStack, "main");
    }
  });
  await test("scheduling: push missing selected pointer or final metadata fails after prior writes", () => {
    const actor = fixture(), api = createNativeStackScheduling(actor, {});
    actor.stackReset.stackSlots[1] = null;
    throws(() => api.pushStackList(), "non-null stack");
    equal([actor.execution.field2d64, actor.stackReset.activeStack], [1, null]);
    const second = fixture();
    delete second.execution.field302c;
    throws(() => createNativeStackScheduling(second, {}).pushStackList(), "field302c");
    equal([second.stackReset.activeStack, second.stackReset.stacks.next.field98,
      second.stackReset.stacks.next.field90, second.execution.field3028], ["next", 0, 0, 12]);
  });
  await test("scheduling: remaining is signed wrapping subtraction on one captured pointer", () => {
    const actor = fixture({ field90: -2147483648, field98: 1 });
    const api = createNativeStackScheduling(actor, {});
    equal(api.getStackRemaining(), 2147483647);
    actor.stackReset.stacks.main = { get field90() {
      actor.stackReset.activeStack = "next"; return 3;
    }, field98: 9 };
    equal(api.getStackRemaining(), -6);
    actor.stackReset.activeStack = "main";
    delete actor.stackReset.stacks.main.field98;
    throws(() => api.getStackRemaining(), "field98");
    for (const value of [undefined, 2147483648, -2147483649, 0.5, NaN, "1"]) {
      actor.stackReset.stacks.next.field90 = value;
      actor.stackReset.activeStack = "next";
      throws(() => api.getStackRemaining(), "field90");
    }
  });
  await test("scheduling: backwards returns post-read offsets across END and loop sentinels", () => {
    const source = [17, BASE + 2, RAND, null, null, END, 29, BASE + 0x16, -9];
    for (const [count, result] of [[1, 9], [2, 7], [3, 1], [4, 0], [2147483647, 0],
      [0x40000001, 9], [-2147483647, 9]]) {
      const main = stack(source, 6), actor = fixture(main), { api, calls } = wiring(actor);
      equal(api.walkFramesBackwards(main, count), result);
      equal([main.field98, main.field84, main.savedPositions], [6, -1, [6]]);
      equal(calls, [["count", BASE + 2], ["skip", 2, 1],
        ["count", END], ["skip", 6, 0], ["count", BASE + 0x16], ["skip", 8, 0]]);
      assert(main.words === source);
    }
  });
  await test("scheduling: backwards captures input stack across mutating callback identities", () => {
    const main = stack([RAND, 3, 3, END, 77], 2), actor = fixture(main);
    const other = actor.stackReset.stacks.next;
    const calls = [];
    const api = createNativeStackScheduling(actor, {
      resolveStackRand(a, selected) {
        assert(a === actor && selected === main);
        actor.stackReset.activeStack = "next"; main.field98 = 3;
        calls.push("rand"); return -7;
      },
      getStackVerbOperandCount(a, word) {
        assert(a === actor); equal(word, END); calls.push("count"); return 0;
      },
      skipStackOperands(a, selected, count) {
        assert(a === actor && selected === main && selected !== other);
        equal(count, 0); calls.push("skip");
      },
    });
    equal(api.walkFramesBackwards(main, 2), 3);
    equal(calls, ["rand", "count", "skip"]);
    equal([main.field98, main.field84, actor.stackReset.activeStack], [2, -1, "next"]);
  });
  await test("scheduling: real RAND consumes samples, repeated scans restore cursors not RNG", () => {
    for (const method of ["walk", "layer"]) {
      const main = stack([RAND, 10, 20, RAND, END, END, 45]);
      const actor = fixture(main), { api, world, calls } = wiring(actor);
      let draws = 0;
      const rand = createNativeStackRand(() => { draws++; return 16; });
      world.resolveStackRand = (a, selected) => {
        assert(a === actor && selected === main);
        return rand(selected);
      };
      for (let i = 1; i <= 2; i++) {
        equal(method === "walk" ? api.walkFramesBackwards(main, 2) :
          api.getLayeredFramesRemaining(0), method === "walk" ? 3 : 1);
        equal(draws, method === "walk" ? i * 2 : i);
        equal([main.field98, main.field84], [0, -1]);
      }
      equal(calls.length, method === "walk" ? 4 : 0);
    }
  });
  await test("scheduling: backwards saves before zeroing, signed end, zero-count fault ordering", () => {
    for (const end of [0, -1, -2147483648]) {
      const main = { field90: end, field98: -3, field84: -1, savedPositions: [] };
      equal(createNativeStackScheduling({}, {}).walkFramesBackwards(main, 3), 0);
      equal([main.field98, main.field84, main.savedPositions], [-3, -1, [-3]]);
    }
    const main = stack([5], 9), api = createNativeStackScheduling({}, {});
    throws(() => api.walkFramesBackwards(main, 0), "scratch memmove");
    equal([main.field98, main.field84, main.savedPositions], [1, 0, [9]]);
    const empty = stack([], 4);
    throws(() => api.walkFramesBackwards(empty, 0), "scratch result");
    equal([empty.field98, empty.field84, empty.savedPositions], [4, -1, [4]]);
    for (const count of [null, undefined, 0.1, 2147483648]) {
      throws(() => api.walkFramesBackwards(null, count), "count");
    }
  });
  await test("scheduling: layered returns existence, restores cursor, scans sentinels and opaque RAND operands", () => {
    for (const [words, expected] of [[[END, BASE + 0x16], 0],
      [[END, 9, 10], 1], [[BASE + 2, RAND, null, null], 0], [[-2147483648], 1]]) {
      const main = stack(words), actor = fixture(main), { api } = wiring(actor);
      equal(api.getLayeredFramesRemaining(0), expected);
      equal([main.field98, main.field84, main.savedPositions], [0, -1, [0]]);
    }
    for (const [end, cursor] of [[0, 0], [-1, 0], [1, 2]]) {
      const actor = fixture({ field90: end, field98: cursor });
      equal(createNativeStackScheduling(actor, {}).getLayeredFramesRemaining(0), 0);
    }
  });
  await test("scheduling: layered reloads after RAND, descriptor, skip, and at restoration", () => {
    const first = stack([RAND], 0), second = stack([], 6), third = stack([], 7);
    second.field84 = 0; second.savedPositions = [22];
    third.field84 = 0; third.savedPositions = [33];
    const actor = fixture(first), records = actor.stackReset;
    Object.assign(records.stacks, { second, third });
    const api = createNativeStackScheduling(actor, {
      resolveStackRand(a, selected) {
        assert(a === actor && selected === first);
        first.field98 = 3; records.secondaryStacks[0] = "second"; return END;
      },
      getStackVerbOperandCount(a, word) {
        assert(a === actor); equal(word, END);
        records.secondaryStacks[0] = "third"; return 2;
      },
      skipStackOperands(a, selected, count) {
        assert(a === actor && selected === third); equal(count, 2);
        records.secondaryStacks[0] = "second";
      },
    });
    equal(api.getLayeredFramesRemaining(0), 0);
    equal([first.field84, first.field98, second.field84, second.field98, third.field98],
      [0, 3, -1, 22, 7]);
  });
  await test("scheduling: layered RAND frame restores newly selected pointer without bounds read", () => {
    const first = stack([RAND]), other = { field84: 0, savedPositions: [19] };
    const actor = fixture(first);
    actor.stackReset.stacks.other = other;
    const api = createNativeStackScheduling(actor, {
      resolveStackRand(a, selected) {
        assert(selected === first && a === actor);
        first.field98 = 3; actor.stackReset.secondaryStacks[0] = "other"; return -5;
      },
    });
    equal(api.getLayeredFramesRemaining(0), 1);
    equal([first.field84, first.field98, other.field84, other.field98], [0, 3, -1, 19]);
  });
  await test("scheduling: saved-position min/max depth and partial overflowing writes", () => {
    for (const method of ["walk", "layer"]) {
      for (const depth of [-1, 8]) {
        const main = stack([8], 0), actor = fixture(main);
        main.field84 = depth; main.savedPositions = Array(10).fill(72);
        const api = createNativeStackScheduling(actor, {});
        equal(method === "walk" ? api.walkFramesBackwards(main, 1) : api.getLayeredFramesRemaining(0), 1);
        equal([main.field84, main.field98, main.savedPositions[depth + 1]], [depth, 0, 0]);
      }
      for (const depth of [-3, 9, 2147483647]) {
        const main = stack([8]), actor = fixture(main);
        main.field84 = depth;
        const api = createNativeStackScheduling(actor, {});
        throws(() => method === "walk" ? api.walkFramesBackwards(main, 1) :
          api.getLayeredFramesRemaining(0), "saved cursor write");
        equal(main.field84, (depth + 1) | 0);
        equal(main.field98, 0);
      }
    }
  });
  await test("scheduling: layered slots span zero to four, unsupported addresses never fabricated", () => {
    const actor = fixture(stack([1]));
    actor.stackReset.secondaryStacks = Array(5).fill("main");
    equal(createNativeStackScheduling(actor, {}).getLayeredFramesRemaining(4), 1);
    for (const slot of [-1, 5]) {
      throws(() => createNativeStackScheduling(actor, {}).getLayeredFramesRemaining(slot), "backed secondary");
    }
    actor.stackReset.secondaryStacks[2] = null;
    throws(() => createNativeStackScheduling(actor, {}).getLayeredFramesRemaining(2), "non-null stack");
  });
  await test("scheduling: getter ordering and repeated cursor reads match each save variant", () => {
    for (const method of ["walk", "layer"]) {
      const events = [];
      let cursor = 2, depth = -1;
      const main = {
        get field90() { events.push("end"); return 3; },
        get field98() { events.push("cursor"); return cursor; },
        set field98(value) { events.push(["cursor=", value]); cursor = value; },
        get field84() { events.push("depth"); return depth; },
        set field84(value) { events.push(["depth=", value]); depth = value; },
        savedPositions: [], words: [1, 2, 3],
      };
      const api = createNativeStackScheduling(fixture(main), {});
      if (method === "walk") api.walkFramesBackwards(main, 1);
      else api.getLayeredFramesRemaining(0);
      equal(events.slice(0, method === "walk" ? 5 : 5), method === "walk" ?
        ["depth", ["depth=", 0], "cursor", "end", ["cursor=", 0]] :
        ["end", "cursor", "depth", "cursor", ["depth=", 0]]);
      equal(events.slice(-3), ["depth", ["cursor=", 2], ["depth=", -1]]);
    }
  });
  await test("scheduling: initial end getter failure precedes backwards cursor reset", () => {
    const main = stack([1], 7);
    Object.defineProperty(main, "field90", { get() { throw new Error("end failure"); } });
    throws(() => createNativeStackScheduling({}, {}).walkFramesBackwards(main, 1), "end failure");
    equal([main.field98, main.field84, main.savedPositions], [7, 0, [7]]);
  });
  await test("scheduling: live bounds and restore use captured pointers and captured saved depth", () => {
    const main = stack([END], 0), other = stack([1], 0);
    other.field84 = 0; other.savedPositions = [12];
    const actor = fixture(main);
    actor.stackReset.stacks.other = other;
    let reads = 0;
    Object.defineProperty(main, "field90", { get() {
      if (++reads === 2) actor.stackReset.secondaryStacks[0] = "other";
      return 1;
    } });
    let restored;
    Object.defineProperty(other, "field98", { set(value) {
      restored = value; other.field84 = 8;
    } });
    const { api } = wiring(actor);
    equal(api.getLayeredFramesRemaining(0), 0);
    equal([restored, other.field84, main.field84, main.field98], [12, -1, 0, 1]);
  });
  await test("scheduling: reached missing words and restoration errors do not rollback", () => {
    const main = stack([END], 0), actor = fixture(main);
    const api = createNativeStackScheduling(actor, {
      getStackVerbOperandCount: () => 0,
      skipStackOperands: (_a, selected) => { selected.field84 = -1; },
    });
    throws(() => api.getLayeredFramesRemaining(0), "saved cursor read");
    equal([main.field98, main.field84], [1, -1]);
    const missing = stack([7]); missing.field90 = 2;
    throws(() => createNativeStackScheduling({}, {}).walkFramesBackwards(missing, 1), "stack word index");
    equal([missing.field98, missing.field84], [1, 0]);
  });
  await test("scheduling: failures preserve partial cursor/state and reject async native calls", () => {
    for (const method of ["walk", "layer"]) {
      for (const [words, world, message, cursor] of [
        [[RAND], {}, "resolveStackRand", 0],
        [[END], {}, "getStackVerbOperandCount", 1],
        [[END], { getStackVerbOperandCount: () => 0 }, "skipStackOperands", 1],
        [[RAND], { resolveStackRand: (_a, s) => { s.field98 = 3; return Promise.resolve(1); } },
          "synchronous resolveStackRand", 3],
        [[END], { getStackVerbOperandCount: () => Promise.resolve(0) },
          "synchronous getStackVerbOperandCount", 1],
        [[END], { getStackVerbOperandCount: () => 0,
          skipStackOperands: (_a, s) => { s.field98 = 5; return Promise.resolve(); } },
          "synchronous skipStackOperands", 5],
        [[undefined], {}, "stack word", 0],
      ]) {
        const main = stack(words), api = createNativeStackScheduling(fixture(main), world);
        throws(() => method === "walk" ? api.walkFramesBackwards(main, 1) :
          api.getLayeredFramesRemaining(0), message);
        equal([main.field84, main.field98, main.savedPositions], [0, cursor, [0]]);
      }
    }
  });
}
