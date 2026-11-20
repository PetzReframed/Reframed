import { createNativeDialogCoordination } from "/petz/native-dialog-coordination.js";
import { createNativeScriptQueue } from "/petz/native-script-queue.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";
import { createNativeStackOperands } from "/petz/native-stack-operands.js";

export default async function(test, equal, assert) {
  const BASE = 0x40000000, DONE = BASE + 1, GLUE = BASE + 0x13;
  const LOOP = BASE + 0x16, RAND = BASE + 0x2f, END = BASE + 0x63;
  const stack = (words = [], cursor = 0) => ({
    words, field98: cursor, field90: words.length, field94: 77,
    field84: -1, savedPositions: [], field8c: 72,
  });
  const fixture = (words = [11, 12, DONE], cursor = 0) => ({
    execution: { field1d8: 3, field3030: 9, field2df0: 8, field2df4: 7,
      field2d64: 0, field3050: 0, field3054: 91 },
    stackReset: { activeStack: "main", stackSlots: ["main", "next"],
      stacks: { main: stack(words, cursor), next: stack(Array(12).fill(99), 4) },
      capturedValues: [] },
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
      stackCommands: Array.from({ length: 100 }, (_, index) => ({
        argument_count: index === 2 ? 1 : 0,
      })),
    });
    const rand = createNativeStackRand(() => { calls.push(["random"]); return 8; });
    const world = {
      resolveStackRand(a, target) {
        assert(a === actor); calls.push(["rand", target.field98]); return rand(target);
      },
      getStackVerbOperandCount(a, word) {
        assert(a === actor); calls.push(["count", word]);
        return operands.getStackVerbOperandCount(word);
      },
      skipStackOperands(a, target, count) {
        assert(a === actor); calls.push(["skip", target.field98, count]);
        operands.skipStackOperands(target, count);
      },
      queueStackWords(a, words) {
        assert(a === actor); calls.push(["queue", ...words]); queue.queueStackWords(words);
      },
    };
    const queue = createNativeScriptQueue(actor, world);
    return { world, calls, api: createNativeDialogCoordination(actor, world) };
  };

  await test("dialog: actual queue, RAND and Skip compose with shared captures and cursor storage", () => {
    const actor = fixture([999, RAND, 20, 22, BASE + 2, RAND, {}, undefined, -8, DONE, 123], 1);
    const { main, next } = actor.stackReset.stacks;
    const words = next.words, positions = main.savedPositions, captures = actor.stackReset.capturedValues;
    const { api, calls } = wiring(actor);
    equal(api.stopWaitingForOtherPet(null), undefined);
    equal(calls, [["rand", 1], ["random"], ["count", BASE + 2], ["skip", 5, 1],
      ["queue", DONE, END], ["queue", GLUE, END]]);
    equal(captures, [22, -8]);
    equal(actor.execution, { field1d8: 1, field3030: 72, field2df0: 2, field2df4: 0,
      field2d64: 1, field3050: 0, field3054: 91 });
    equal([main.field98, main.field84, next.field98, next.field90, next.field94],
      [91, -1, 0, 2, 77]);
    equal(next.words.slice(0, 4), [DONE, GLUE, 99, 99]);
    equal(positions, [1]);
    assert(next.words === words && main.savedPositions === positions);
    assert(actor.stackReset.capturedValues === captures);
    assert(!("field2df8" in actor.execution));
  });
  await test("dialog: only modes 2/3/4 act and sender is never read", () => {
    for (const mode of [-2147483648, -1, 0, 1, 5, 2147483647]) {
      const actor = { execution: { field1d8: mode } };
      const bomb = new Proxy({}, { get() { throw new Error("unreached"); } });
      equal(createNativeDialogCoordination(actor, bomb).stopWaitingForOtherPet(bomb), undefined);
      equal(actor.execution, { field1d8: mode });
    }
    for (const [mode, result] of [[2, 1], [3, 1], [4, 2]]) {
      const actor = fixture();
      actor.execution.field1d8 = mode;
      wiring(actor).api.stopWaitingForOtherPet(new Proxy({}, { get() { throw Error("sender"); } }));
      equal(actor.execution.field1d8, result);
    }
  });
  await test("dialog: negative current action leaves all capture storage untouched", () => {
    const actor = fixture();
    actor.execution.field3030 = -1;
    delete actor.stackReset.capturedValues;
    delete actor.stackReset.stacks.main.field84;
    delete actor.stackReset.stacks.main.words;
    wiring(actor).api.stopWaitingForOtherPet();
    equal([actor.execution.field2df0, actor.execution.field2df4], [8, 7]);
    equal(actor.stackReset.stacks.main.field98, 91);
  });
  await test("dialog: scans to native stop after 100 writes then caps count to five", () => {
    const actor = fixture([...Array.from({ length: 110 }, (_, i) => i), BASE + 2, RAND, null, null, DONE]);
    actor.stackReset.capturedValues = Array(104).fill(-700);
    const { api, world } = wiring(actor), skip = world.skipStackOperands;
    world.skipStackOperands = (a, target, count) => {
      equal([a.execution.field2df0, target.field98], [100, 111]);
      skip(a, target, count);
    };
    const queue = world.queueStackWords;
    world.queueStackWords = (a, words) => {
      equal(a.execution.field2df0, 5);
      equal(a.stackReset.stacks.main.field84, -1);
      queue(a, words);
    };
    api.stopWaitingForOtherPet();
    equal(actor.stackReset.capturedValues.slice(0, 100), Array.from({ length: 100 }, (_, i) => i));
    equal(actor.stackReset.capturedValues.slice(100), [-700, -700, -700, -700]);
    equal(actor.execution.field2df0, 5);
  });
  await test("dialog: DONE/LOOP terminate, END is a counted command, signed frames stay signed", () => {
    for (const stop of [DONE, LOOP]) {
      const actor = fixture([-2147483648, END, stop, undefined]);
      const { api, calls } = wiring(actor);
      api.stopWaitingForOtherPet();
      equal(actor.stackReset.capturedValues, [-2147483648]);
      equal(calls[0], ["count", END]);
      equal(calls[1], ["skip", 2, 0]);
    }
    const actor = fixture([]);
    delete actor.stackReset.stacks.main.words;
    delete actor.stackReset.capturedValues;
    wiring(actor).api.stopWaitingForOtherPet();
    equal([actor.execution.field2df0, actor.execution.field2df4], [0, 0]);
  });
  await test("dialog: restore uses active pointer reloaded after RAND returning a terminator", () => {
    const actor = fixture([RAND, 1, 2]), records = actor.stackReset;
    const alternate = records.stacks.alternate = stack([90], 1);
    alternate.field84 = 2; alternate.savedPositions = [5, 6, 7];
    const { api, world } = wiring(actor);
    world.resolveStackRand = (a, target) => {
      assert(target === records.stacks.main);
      target.field98 = 3; records.activeStack = "alternate"; return DONE;
    };
    api.stopWaitingForOtherPet();
    equal([alternate.field98, alternate.field84], [7, 1]);
    equal(records.stacks.main.field84, 0);
  });
  await test("dialog: descriptor and skip callbacks reload active pointer in instruction order", () => {
    const actor = fixture([BASE + 2]), records = actor.stackReset;
    const other = records.stacks.other = stack([333, DONE]);
    other.field84 = 0; other.savedPositions = [41];
    const { api, world } = wiring(actor), log = [];
    world.getStackVerbOperandCount = (a, opcode) => {
      equal(opcode, BASE + 2); records.activeStack = "other"; log.push("count"); return 0;
    };
    world.skipStackOperands = (a, target, count) => {
      assert(target === other); equal(count, 0); log.push("skip");
    };
    api.stopWaitingForOtherPet();
    equal(log, ["count", "skip"]);
    equal(actor.stackReset.capturedValues, [333]);
    equal([other.field98, other.field84], [41, -1]);
    equal(records.stacks.main.field84, 0);
  });
  await test("dialog: scan caches initial pointer before resetting frame fields", () => {
    const actor = fixture([17, DONE]), records = actor.stackReset;
    records.stacks.other = stack([DONE]);
    records.stacks.other.field84 = 0; records.stacks.other.savedPositions = [66];
    let count = 8;
    Object.defineProperty(actor.execution, "field2df0", {
      get() { return count; },
      set(value) { count = value; if (value === 0) records.activeStack = "other"; },
    });
    wiring(actor).api.stopWaitingForOtherPet();
    equal(actor.stackReset.capturedValues, [17]);
    equal(records.stacks.other.field98, 66);
    equal(records.stacks.main.field84, 0);
  });
  await test("dialog: capture aliases are in-place and trailing cells are untouched", () => {
    const actor = fixture([900, 11, 12, DONE, 500], 1), records = actor.stackReset;
    records.capturedValues = records.stacks.main.words;
    records.stackSlots[1] = "main";
    const alias = records.capturedValues;
    wiring(actor).api.stopWaitingForOtherPet();
    assert(records.capturedValues === alias && records.stacks.main.words === alias);
    equal(alias, [DONE, GLUE, 12, DONE, 500]);
    equal([records.stacks.main.field98, records.stacks.main.field90], [91, 2]);
  });
  await test("dialog: queue callbacks reload method, primary depth and saved cursor after both calls", () => {
    const actor = fixture(), records = actor.stackReset;
    actor.execution.field3030 = -1;
    const replacement = records.stacks.replacement = stack();
    records.stackSlots.push("replacement");
    const { api, world } = wiring(actor), log = [];
    world.queueStackWords = (a, words) => {
      equal(words, [DONE, END]); log.push("done");
      world.queueStackWords = (b, following) => {
        equal(following, [GLUE, END]); log.push("glue");
        b.execution.field2d64 = 3; b.execution.field3054 = 808;
        records.stackSlots[2] = "replacement";
      };
    };
    api.stopWaitingForOtherPet();
    equal(log, ["done", "glue"]);
    equal(replacement.field98, 808);
    equal(records.stacks.main.field98, 0);
  });
  await test("dialog: selected pointer stays captured for both clears, metadata reloads active", () => {
    const actor = fixture(), records = actor.stackReset;
    actor.execution.field3030 = -1;
    records.stacks.main.field8c = 414;
    const next = records.stacks.next;
    Object.defineProperty(next, "field98", { get() { return 0; }, set(value) {
      equal(value, 0); records.activeStack = "main";
    } });
    const api = createNativeDialogCoordination(actor, { queueStackWords() {} });
    api.stopWaitingForOtherPet();
    equal(next.field90, 0);
    equal(actor.execution.field3030, 414);
  });
  await test("dialog: cursor depth 9 works; overflow writes depth before failure", () => {
    const actor = fixture([DONE]);
    actor.stackReset.stacks.main.field84 = 8;
    wiring(actor).api.stopWaitingForOtherPet();
    equal(actor.stackReset.stacks.main.field84, 8);
    equal(actor.stackReset.stacks.main.savedPositions[9], 0);
    for (const before of [-2, 9, 2147483647]) {
      const broken = fixture();
      broken.stackReset.stacks.main.field84 = before;
      throws(() => wiring(broken).api.stopWaitingForOtherPet(), "saved cursor");
      equal(broken.stackReset.stacks.main.field84, (before + 1) | 0);
      equal([broken.execution.field1d8, broken.execution.field2df0], [1, 8]);
    }
  });
  await test("dialog: cursor read precedes save-depth write and restore captures depth once", () => {
    const actor = fixture([DONE]), main = actor.stackReset.stacks.main;
    let depth = -1, cursor = 0;
    const log = [];
    Object.defineProperty(main, "field84", {
      get() { return depth; }, set(value) { log.push(["depth", value]); depth = value; },
    });
    Object.defineProperty(main, "field98", {
      get() { log.push(["cursor", depth]); return cursor; },
      set(value) { cursor = value; if (value === 0) depth = 9; },
    });
    wiring(actor).api.stopWaitingForOtherPet();
    equal(log.slice(0, 2), [["cursor", -1], ["depth", 0]]);
    equal(main.field84, -1);
    const missing = fixture();
    delete missing.stackReset.stacks.main.field98;
    throws(() => wiring(missing).api.stopWaitingForOtherPet(), "field98");
    equal(missing.stackReset.stacks.main.field84, -1);
  });
  await test("dialog: primary slot boundaries and failures preserve prior writes", () => {
    const actor = fixture();
    actor.execution.field3030 = -1; actor.execution.field3050 = 4;
    actor.stackReset.stackSlots = Array(6).fill("next");
    wiring(actor).api.stopWaitingForOtherPet();
    equal(actor.execution.field2d64, 5);
    for (const before of [-2, 5, 2147483647]) {
      const broken = fixture();
      broken.execution.field3030 = -1; broken.execution.field3050 = before;
      throws(() => wiring(broken).api.stopWaitingForOtherPet(), "backed stack slot");
      equal(broken.execution.field2d64, (before + 1) | 0);
      equal(broken.execution.field1d8, 1);
    }
    const nullSlot = fixture();
    nullSlot.stackReset.stackSlots[1] = null;
    throws(() => wiring(nullSlot).api.stopWaitingForOtherPet(), "non-null stack");
    equal([nullSlot.execution.field2d64, nullSlot.stackReset.activeStack], [1, null]);
    const missing = fixture();
    delete missing.stackReset.stacks.next.field8c;
    throws(() => wiring(missing).api.stopWaitingForOtherPet(), "field8c");
    equal([missing.stackReset.stacks.next.field98, missing.stackReset.stacks.next.field90], [0, 0]);
  });
  await test("dialog: frame count increments before missing capture storage faults", () => {
    const actor = fixture([12]);
    delete actor.stackReset.capturedValues;
    throws(() => wiring(actor).api.stopWaitingForOtherPet(), "capturedValues");
    equal([actor.execution.field2df0, actor.execution.field2df4,
      actor.stackReset.stacks.main.field98, actor.stackReset.stacks.main.field84], [1, 0, 1, 0]);
  });
  await test("dialog: missing restore cell fails before cap and selection", () => {
    const actor = fixture([...Array(8).fill(1), BASE + 2]), records = actor.stackReset;
    const { api, world } = wiring(actor);
    world.getStackVerbOperandCount = () => {
      records.stacks.main.savedPositions[0] = undefined; return 0;
    };
    throws(() => api.stopWaitingForOtherPet(), "saved cursor");
    equal([actor.execution.field2df0, records.activeStack, records.stacks.main.field84], [8, "main", 0]);
  });
  await test("dialog: stalled callbacks hit independent bounded scan, not capture limit", () => {
    const actor = fixture([RAND]), { api, world } = wiring(actor);
    let calls = 0;
    world.resolveStackRand = () => { calls++; return 4; };
    throws(() => api.stopWaitingForOtherPet(), "4096-dispatch budget");
    equal(calls, 4096);
    equal([actor.execution.field2df0, actor.stackReset.stacks.main.field84], [100, 0]);
  });
  await test("dialog: only reached callbacks required; async callbacks preserve partial writes", () => {
    const actor = fixture([DONE]);
    const api = createNativeDialogCoordination(actor, { queueStackWords() { return Promise.resolve(); } });
    throws(() => api.stopWaitingForOtherPet(), "synchronous queueStackWords");
    equal([actor.execution.field1d8, actor.execution.field2d64, actor.execution.field3030], [1, 1, 72]);
    equal(actor.stackReset.stacks.main.field98, 0);
    const malformed = fixture([BASE + 2]);
    throws(() => createNativeDialogCoordination(malformed, {}).stopWaitingForOtherPet(),
      "getStackVerbOperandCount");
    equal([malformed.stackReset.stacks.main.field98, malformed.stackReset.stacks.main.field84], [1, 0]);
  });
  await test("dialog: doneTalking0/1 notify a real peer and consume zero/one operand", () => {
    for (const opcode of [BASE + 0x0d, BASE + 0x0e]) {
      const actor = fixture([RAND, 40, 42]), peer = fixture([19, DONE]);
      const peerApi = wiring(peer).api, { world } = wiring(actor), calls = [];
      actor.peer = peer; peer.peer = actor;
      world.resolveScriptSprite = (a, selector) => {
        assert(a === actor); equal(selector, 3); equal(a.execution.field1d8, 3);
        calls.push("lookup"); return peer;
      };
      world.notifyDialogPeer = (a, target) => {
        assert(a === actor && target === peer); equal(a.execution.field1d8, 0);
        calls.push("notify"); peerApi.stopWaitingForOtherPet(a);
      };
      const api = createNativeDialogCoordination(actor, world);
      const context = Object.freeze({});
      equal(api.execute(opcode, () => {
        calls.push("operand"); return world.resolveStackRand(actor, actor.stackReset.stacks.main);
      }, context), true);
      equal(calls, opcode === BASE + 0x0d ? ["lookup", "notify"] : ["operand", "lookup", "notify"]);
      equal(actor.stackReset.stacks.main.field98, opcode === BASE + 0x0d ? 0 : 3);
      equal(peer.execution.field1d8, 1);
      equal(peer.stackReset.stacks.next.words.slice(0, 2), [DONE, GLUE]);
      assert(peer.peer === actor && actor.peer === peer);
    }
  });
  await test("dialog: null and missing peer fail after lookup and sender clear, never notify", () => {
    for (const peer of [null, undefined]) {
      const actor = { execution: { field1d8: 4 } };
      const api = createNativeDialogCoordination(actor, {
        resolveScriptSprite() { equal(actor.execution.field1d8, 4); return peer; },
        notifyDialogPeer() { throw Error("must not notify"); },
      });
      throws(() => api.execute(BASE + 0x0d), "non-null dialog peer");
      equal(actor.execution.field1d8, 0);
    }
    const actor = { execution: { field1d8: 4 } };
    throws(() => createNativeDialogCoordination(actor, {}).execute(BASE + 0x0d), "resolveScriptSprite");
    equal(actor.execution.field1d8, 4);
  });
  await test("dialog: unknown opcodes and failed operand/lookup never reach later state writes", () => {
    equal(createNativeDialogCoordination(null, null).execute(BASE + 0x55), false);
    const actor = { execution: { field1d8: 3 } };
    const api = createNativeDialogCoordination(actor, {
      resolveScriptSprite() { return Promise.resolve({}); },
    });
    throws(() => api.execute(BASE + 0x0e), "readOperand");
    throws(() => api.execute(BASE + 0x0e, () => Promise.resolve(2)), "synchronous readOperand");
    throws(() => api.execute(BASE + 0x0d), "synchronous resolveScriptSprite");
    equal(actor.execution.field1d8, 3);
    const other = createNativeDialogCoordination(actor, {
      resolveScriptSprite() { return {}; }, notifyDialogPeer() { return Promise.resolve(); },
    });
    throws(() => other.execute(BASE + 0x0d), "synchronous notifyDialogPeer");
    equal(actor.execution.field1d8, 0);
  });
}
