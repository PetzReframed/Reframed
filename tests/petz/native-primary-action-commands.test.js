import { createNativePrimaryActionCommands, NATIVE_PRIMARY_ACTION_OPCODES } from "/petz/native-primary-action-commands.js";
import { createNativeStackScheduling } from "/petz/native-stack-scheduling.js";
import { createNativeStackOperands } from "/petz/native-stack-operands.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";
import { createNativeScriptQueue } from "/petz/native-script-queue.js";

export default async function(test, equal, assert) {
  const END = 0x40000063, RAND = 0x4000002f, DIALOG = 0x4000000d, BEFORE = 0x4000000e;
  const PLAY = 0x40000027, RECALL = 0x40000028, STORE = 0x40000029;
  const throws = (fn, text) => {
    let caught;
    try { fn(); } catch (error) { caught = error; }
    assert(caught instanceof Error && caught.message.includes(text), `Expected ${text}: ${caught?.message}`);
  };
  const stack = values => ({
    words: [...values, ...Array(64 - values.length).fill(999)],
    field90: values.length, field94: 64, field98: 0,
    field84: -1, savedPositions: Array(10).fill(0),
  });
  const fixture = (values = [1, 1, END]) => {
    const stacks = { main: stack(values), sub: stack([]), nested: stack([]) };
    const actor = {
      execution: { field339c: 3, field3028: 10, field302c: 20, field3030: 77, field2d64: 0 },
      stackReset: {
        activeStack: "main", stacks, stackSlots: ["main", "sub", "nested"],
        lastScriptIndices: [-1, 7, -1],
      },
    };
    const events = [], scripts = { 1: [100, 101, 102, END] };
    const world = { stackCommands: Array.from({ length: 100 }, () => ({ argument_count: 0 })) };
    let draws = 0, result = 40;
    const random = createNativeStackRand(() => { draws++; return 8; });
    const operands = createNativeStackOperands(world);
    const scheduling = createNativeStackScheduling(actor, world);
    const queue = createNativeScriptQueue(actor, world);
    Object.assign(world, {
      resolveStackRand: (_, target) => random(target),
      getStackVerbOperandCount: (_, opcode) => operands.getStackVerbOperandCount(opcode),
      skipStackOperands: (_, target, count) => operands.skipStackOperands(target, count),
      pushStackList(a) { assert(a === actor); events.push(["push"]); scheduling.pushStackList(); },
      pushStoredAction(a, action, base, extra) {
        assert(a === actor);
        events.push(["action", action, base, extra]);
        queue.queueStackWords(scripts[action]);
        return result++;
      },
      pushTransitionToNeutralPos: (_, position) => events.push(["neutral", position]),
      pushTransitionToAction: (_, action) => events.push(["transition", action]),
      getStackPlaybackOtherPet: () => { events.push(["peer"]); return null; },
      queueStackWords: (_, words) => { events.push(["queue", ...words]); queue.queueStackWords(words); },
      walkFramesBackwards: (_, target, count) => scheduling.walkFramesBackwards(target, count),
      primaryActionDiagnostic: (_, code, detail) => events.push(["diagnostic", code, detail]),
    });
    const readOperand = () => {
      const target = stacks[actor.stackReset.activeStack], cursor = target.field98;
      if (cursor < 0 || cursor >= target.words.length) throw new Error("operand outside physical capacity");
      const word = target.words[cursor];
      if (word === RAND) return random(target);
      target.field98 = (cursor + 1) | 0;
      return word;
    };
    const api = createNativePrimaryActionCommands(actor, world);
    return { actor, stacks, events, scripts, world, api, readOperand,
      run: opcode => api.execute(opcode, readOperand, {}), draws: () => draws };
  };

  await test("primary actions: exact supported family and lazy unsupported dispatch", () => {
    equal(NATIVE_PRIMARY_ACTION_OPCODES, [PLAY, RECALL, STORE, 0x4000002e]);
    assert(Object.isFrozen(NATIVE_PRIMARY_ACTION_OPCODES));
    const poison = new Proxy({}, { get() { throw new Error("unreached"); } });
    const api = createNativePrimaryActionCommands(poison, poison);
    for (const opcode of [0x40000002, 0x40000015, 0x40000016, 0x40000021, 0x4000002a, 27, null]) {
      equal(api.execute(opcode, poison), false);
    }
  });
  await test("primary actions: repeated recall retains base index and caller return cursor", () => {
    const f = fixture([1, 3, END]), original = f.stacks.main.words;
    equal(f.run(RECALL), true);
    equal(f.events, [["push"], ...Array(3).fill(["action", 1, 7, 0]), ["neutral", 20]]);
    equal(f.stacks.main.field98, 2);
    equal(f.stacks.main.field84, -1);
    equal(f.stacks.main.savedPositions[0], 2);
    equal(f.stacks.sub.words.slice(0, f.stacks.sub.field90), [100, 101, 102, 100, 101, 102, 100, 101, 102]);
    assert(f.stacks.main.words === original);
    equal(f.actor.stackReset.lastScriptIndices, [-1, 7, -1]);
  });
  await test("primary actions: store final return to self and second peer lookup", () => {
    const f = fixture([1, 2, END]);
    const first = { execution: { field339c: 3 }, stackReset: { lastScriptIndices: [-1, -1, -1] } };
    const second = { execution: { field339c: 3 }, stackReset: { lastScriptIndices: [-1, -1, -1] } };
    let lookups = 0;
    f.world.getStackPlaybackOtherPet = () => lookups++ === 0 ? first : second;
    f.run(STORE);
    equal(lookups, 2);
    equal(f.actor.stackReset.lastScriptIndices[1], 41);
    equal(first.stackReset.lastScriptIndices[1], -1);
    equal(second.stackReset.lastScriptIndices[1], 41);
    equal(f.events.filter(e => e[0] === "action"), [["action", 1, -1, 0], ["action", 1, -1, 0]]);
  });
  await test("primary actions: zero and negative repeats do not select actions or read recall memory", () => {
    for (const count of [0, -1, -2147483648]) {
      const f = fixture([-999, count, END]);
      delete f.actor.stackReset.lastScriptIndices;
      delete f.world.pushStackList;
      delete f.world.pushStoredAction;
      f.run(RECALL);
      equal(f.stacks.main.field98, 2);
      equal(f.events, count === 0 ? [] : [["neutral", 10]]);
    }
  });
  await test("primary actions: dialog zero pushes a level, negative queues on original level", () => {
    for (const count of [0, -2, 1]) {
      const f = fixture([1, count, DIALOG, 555]);
      f.run(PLAY);
      equal(f.stacks.main.field98, count < 0 ? 0 : 3);
      equal(f.actor.stackReset.activeStack, count < 0 ? "main" : "sub");
      const target = f.stacks[f.actor.stackReset.activeStack];
      equal(target.words[target.field90 - 1], DIALOG);
      equal(f.events.filter(e => e[0] === "push").length, count < 0 ? 0 : 1);
    }
  });
  await test("primary actions: lookahead restores cursor but consumes RNG and sees source mutation", () => {
    const f = fixture([1, 0, RAND, 10, 12, END]);
    const words = f.stacks.main.words;
    f.run(PLAY);
    equal(f.draws(), 1);
    equal(f.stacks.main.field98, 2);
    words[3] = 20; words[4] = 22;
    equal(f.readOperand(), 22);
    equal(f.draws(), 2);
    assert(f.stacks.main.words === words);
  });
  await test("primary actions: RAND dialog and frame-count lookahead use original mutable reader", () => {
    const f = fixture([1, 1, RAND, BEFORE, BEFORE, RAND, 1, 1, END]);
    f.run(PLAY);
    equal(f.draws(), 2);
    equal(f.stacks.main.field98, 8);
    equal(f.stacks.sub.words.slice(0, 4), [100, 101, 102, DIALOG]);
    equal(f.stacks.sub.field84, -1);
    equal(f.stacks.sub.field98, 0);
  });
  await test("primary actions: scan skips command operands, consumes RAND again in backward walk", () => {
    const f = fixture([1, 1, BEFORE, 1, END]);
    f.world.stackCommands[7].argument_count = 1;
    f.world.pushStoredAction = () => {
      const target = f.stacks.sub;
      const words = [0x40000007, RAND, 1, 999, RAND, 100, 100, 101, 102];
      target.words.splice(0, words.length, ...words); target.field90 = words.length;
      return 1;
    };
    f.run(PLAY);
    equal(f.draws(), 2);
    equal(f.stacks.sub.words.slice(0, 10), [0x40000007, RAND, 1, 999, RAND, 100, 100, 101, 102, DIALOG]);
    equal(f.stacks.sub.field98, 0);
    equal(f.stacks.sub.field84, -1);
  });
  await test("primary actions: native diagnostic continuations remain explicit", () => {
    const recall = fixture([0, 1, END]);
    recall.scripts[0] = [10, 11, END];
    recall.run(RECALL);
    equal(recall.events[1], ["diagnostic", "recall-unset", { action: 0, index: -1 }]);
    equal(recall.events[2], ["action", 0, -1, 0]);
    const short = fixture([1, 1, BEFORE, 1, END]);
    short.scripts[1] = [100, END];
    short.run(PLAY);
    equal(short.events.find(e => e[0] === "diagnostic"), ["diagnostic", "dialog-no-frame", { start: 0 }]);
    equal(short.stacks.sub.words.slice(0, 2), [100, DIALOG]);
    equal(short.stacks.sub.field98, 0);
    const clamp = fixture([1, 1, BEFORE, 3, END]);
    clamp.run(PLAY);
    equal(clamp.events.find(e => e[0] === "diagnostic"), ["diagnostic", "dialog-clamped", { missing: 1 }]);
    equal(clamp.stacks.sub.words.slice(0, 4), [100, 101, DIALOG, 102]);
  });
  await test("primary actions: absent diagnostics preserve reached writes, not rollback", () => {
    const f = fixture([0, 1, END]);
    delete f.world.primaryActionDiagnostic;
    throws(() => f.run(RECALL), "recall-unset");
    equal(f.actor.execution.field2d64, 1);
    equal(f.actor.stackReset.activeStack, "sub");
    equal(f.stacks.main.field98, 2);
    equal(f.events, [["push"]]);
    const g = fixture([1, 1, BEFORE, 1, END]);
    g.scripts[1] = [10, END];
    delete g.world.primaryActionDiagnostic;
    throws(() => g.run(PLAY), "dialog-no-frame");
    equal(g.stacks.sub.field84, 0);
    equal(g.stacks.sub.field98, 1);
  });
  await test("primary actions: nested calls retain independent return positions and stack identities", () => {
    const f = fixture([1, 1, END]);
    f.scripts[1] = [1, 1, 222, END];
    f.run(PLAY);
    const first = f.stacks.main, second = f.stacks.sub;
    f.run(PLAY);
    equal(f.actor.stackReset.activeStack, "nested");
    equal(first.field98, 2); equal(second.field98, 2);
    equal(first.field84, -1); equal(second.field84, -1);
    equal(first.savedPositions[0], 2); equal(second.savedPositions[0], 2);
    f.actor.stackReset.activeStack = "sub";
    equal(f.readOperand(), 222);
    f.actor.stackReset.activeStack = "main";
    equal(f.readOperand(), END);
    assert(f.actor.stackReset.stacks.main === first && f.actor.stackReset.stacks.sub === second);
  });
  await test("primary actions: transition opcode reads once before push and preserves operand", () => {
    const f = fixture([RAND, 7, 7, END]);
    f.run(0x4000002e);
    equal(f.draws(), 1);
    equal(f.stacks.main.field98, 3);
    equal(f.events, [["push"], ["transition", 7]]);
  });
  await test("primary actions: SetLastScriptIndex signed count and physical backing", () => {
    const f = fixture(), table = f.actor.stackReset.lastScriptIndices;
    f.api.setLastScriptIndex(1, -9);
    equal(table[1], -9);
    f.actor.execution.field339c = -1;
    delete f.actor.stackReset.lastScriptIndices;
    f.api.setLastScriptIndex(0, undefined);
    throws(() => f.api.setLastScriptIndex(-2, 3), "lastScriptIndices");
    f.actor.execution.field339c = 5;
    f.actor.stackReset.lastScriptIndices = table;
    throws(() => f.api.setLastScriptIndex(3, 4), "physical capacity");
    throws(() => f.api.setLastScriptIndex(-1, 4), "physical capacity");
    equal(table.length, 3);
  });
  await test("primary actions: InsertElement overlapping memmove and no cursor/watermark change", () => {
    const f = fixture(), target = stack([10, 20, 30]), words = target.words;
    target.field98 = 2;
    f.api.insertElement(target, DIALOG, 1);
    equal(words.slice(0, 5), [10, DIALOG, 20, 30, 999]);
    equal([target.field90, target.field98, target.field94], [4, 2, 64]);
    assert(target.words === words);
    f.api.insertElement(target, 44, 4);
    equal(words.slice(0, 5), [10, DIALOG, 20, 30, 44]);
  });
  await test("primary actions: insert capacity, wrapped size, and partial memmove writes", () => {
    const f = fixture(), target = { words: [10, 20], field90: 2 };
    throws(() => f.api.insertElement(target, 30, 1), "physical capacity");
    equal(target, { words: [10, 20], field90: 2 });
    throws(() => f.api.insertElement(target, 30, 2), "physical capacity");
    equal(target.field90, 3);
    const partial = { words: [10, undefined, 30, 99], field90: 3 };
    throws(() => f.api.insertElement(partial, 7, 0), "signed DWORD");
    equal(partial.words[3], 30);
    equal(partial.field90, 3);
    const wrapped = { words: [5, 8], field90: 0x40000000 };
    f.api.insertElement(wrapped, 7, 0);
    equal(wrapped, { words: [7, 8], field90: 0x40000001 });
    throws(() => f.api.insertElement({ words: [1], field90: -1 }, 7, 0), "budget");
  });
  await test("primary actions: invalid operands, cursor depth, callbacks and peer preserve effects", () => {
    const invalid = fixture([NaN, 1, END]);
    throws(() => invalid.run(PLAY), "signed DWORD");
    equal(invalid.stacks.main.field98, 1);
    const depth = fixture(); depth.stacks.main.field84 = 9;
    throws(() => depth.run(PLAY), "saved cursor depth");
    equal(depth.stacks.main.field84, 10);
    equal(depth.stacks.main.field98, 2);
    const async = fixture();
    async.world.pushStackList = () => Promise.resolve();
    throws(() => async.run(PLAY), "synchronous pushStackList");
    equal(async.stacks.main.field98, 2);
    const peer = fixture();
    let calls = 0;
    peer.world.getStackPlaybackOtherPet = () => calls++ === 0 ? peer.actor : null;
    throws(() => peer.run(STORE), "second other pet");
    equal(peer.actor.stackReset.lastScriptIndices[1], 40);
  });
  await test("primary actions: post-walk insertion reloads the active stack", () => {
    const f = fixture([1, 1, BEFORE, 1, END]), replacement = f.stacks.nested;
    replacement.words.splice(0, 4, 11, 12, 13, 14); replacement.field90 = 4;
    f.world.walkFramesBackwards = (_, target) => {
      assert(target === f.stacks.sub);
      f.actor.stackReset.activeStack = "nested";
      return 2;
    };
    f.run(PLAY);
    equal(replacement.words.slice(0, 5), [11, 12, DIALOG, 13, 14]);
    equal(f.stacks.sub.words.slice(0, 3), [100, 101, 102]);
  });
  await test("primary actions: no-repeat dialog-before scans original stack without a push", () => {
    for (const count of [0, -1]) {
      const f = fixture([1, count, BEFORE, 1, END]), target = f.stacks.main;
      f.world.walkFramesBackwards = (_, captured, frames) => {
        assert(captured === target);
        equal(frames, 1);
        equal(target.field98, 4);
        return 2;
      };
      delete f.world.pushStackList;
      delete f.world.pushStoredAction;
      f.run(RECALL);
      equal(target.words.slice(0, 6), [1, count, DIALOG, BEFORE, 1, END]);
      equal(target.field98, 4);
      equal(target.field84, -1);
      equal(f.events, count === 0 ? [] : [["neutral", 10]]);
    }
  });
  await test("primary actions: saved cursor capacity and missing callbacks fail only when reached", () => {
    const f = fixture();
    f.stacks.main.savedPositions = [];
    throws(() => f.run(PLAY), "physical capacity");
    equal(f.stacks.main.savedPositions.length, 0);
    equal(f.stacks.main.field84, 0);
    equal(f.stacks.main.field98, 2);
    const g = fixture([1, 1, END]);
    delete g.world.pushStoredAction;
    throws(() => g.run(PLAY), "requires pushStoredAction");
    equal(g.actor.stackReset.activeStack, "sub");
    equal(g.stacks.main.field98, 2);
    const h = fixture([1, 2, END]);
    let calls = 0;
    h.world.pushStoredAction = () => {
      h.stacks.sub.words[calls] = ++calls;
      h.stacks.sub.field90 = calls;
      if (calls === 2) throw new Error("second action failed");
      return 5;
    };
    throws(() => h.run(STORE), "second action failed");
    equal(h.stacks.sub.words.slice(0, 2), [1, 2]);
    equal(h.actor.stackReset.lastScriptIndices[1], 7);
    equal(h.events, [["push"]]);
  });
}
