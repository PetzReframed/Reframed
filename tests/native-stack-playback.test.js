import { createNativeStackCommandStep, NATIVE_STACK_COMMAND_SCOPE } from "/native-stack-playback.js";
import { createNativeScriptQueue } from "/native-script-queue.js";
import { createNativeStackRand } from "/native-stack-rand.js";

export default async function(test, equal, assert) {
  const DONE = 0x40000001, ALIGN = 0x40000003, CANCEL = 0x4000000b;
  const RAND = 0x4000002f, CLEAR = 0x40000032, END = 0x40000063;
  const resetWords = [DONE, CANCEL, 0, CLEAR, -1, ALIGN];
  const stack = words => ({
    words, field84: -1, field90: words.length, field94: words.length,
    field98: 0, savedPositions: [],
  });
  function fixture(words = resetWords) {
    const actor = {
      execution: {
        field3030: -1, field2d64: 0, field301e: 7, field302c: 99,
        flag3014: 0, flag214: 0, field304c: 88, flag3389: 0,
        flag2d60: 0, field2d54: 5, field2db8: -1, flag2dbc: 255,
        field31b8: 4, field3084: 3, field31f8: 120,
        // Poisoned fields that belong to the unimplemented prefix/suffix.
        field2f94: NaN, field3258: NaN, field3028: NaN,
        flag2d49: NaN, field3068: NaN, field306c: NaN,
      },
      stackReset: {
        activeStack: "main", stackSlots: ["main"], stacks: { main: stack([...words]) },
        resources: { field8: 1, field322c: 0, field150: 1 },
        requestedFudgers: Array(59).fill(null),
      },
      fudgers: { "0x350": { field34: 0 }, "0x298": { field34: 0 } },
    };
    const events = [];
    const world = {
      updateRequestedFudgerList(a, kind) {
        assert(a === actor);
        events.push(["requested", kind, a.stackReset.stacks.main.field98]);
        a.stackReset.requestedFudgers[0] = "0x350";
        a.stackReset.requestedFudgers[58] = "0x298";
      },
      moveStackPlaybackRect(a, context) {
        events.push(["move", context.tick, a.execution.flag2d60, a.execution.field31b8]);
      },
      checkStackPlaybackAlignment(a, frame, reference) {
        events.push(["check", frame, reference, a.execution.field31b8]);
        return 10;
      },
      getStackPlaybackGlueBall(a, id) {
        events.push(["glue", id, a.execution.field31f8]);
        return 2;
      },
      moveStackPlaybackRectBall(a, resources, context, ball) {
        assert(resources === actor.stackReset.resources);
        events.push(["move-ball", context.tick, ball, a.execution.field31b8]);
      },
      saveStackPlaybackReference(a, increment) {
        events.push(["save", increment, a.execution.field31b8]);
        a.execution.field3084 = a.execution.field31b8;
      },
    };
    return { actor, world, events, raw: actor.stackReset.stacks.main,
      core: createNativeStackCommandStep(actor, world) };
  }
  function throws(work, part) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected failure: ${part}`);
    assert(error.message.includes(part), error.message);
  }

  await test("stack playback: default reset queue reaches suffix boundary without inventing a tick", () => {
    const { actor, core, raw, events } = fixture();
    const words = raw.words, saved = raw.savedPositions, state = actor.execution;
    equal(core.stepCommands(), { kind: "empty", frame: null, continuation: 0x484a86 });
    equal(raw.field98, 6);
    equal(raw.field90, 6);
    equal(raw.field94, 6);
    equal(raw.field84, -1);
    assert(raw.words === words && raw.savedPositions === saved);
    equal([state.field3030, state.flag3014, state.flag214, state.field304c], [-1, 1, 1, -2]);
    equal([state.field2db8, state.flag2dbc, state.flag2d60], [0, 0, 1]);
    equal(state.field31b8, 4);
    equal(actor.fudgers["0x350"].field34, 1);
    equal(actor.fudgers["0x298"].field34, 1);
    equal(events, [["requested", 0, 3]]);
    for (const key of ["field2f94", "field3258", "field3028", "flag2d49", "field3068", "field306c"]) {
      assert(Number.isNaN(state[key]), `Caller-owned ${key} must not be touched`);
    }
  });
  await test("stack playback: minimum mutable queue fixture yields across multiple explicit caller ticks", () => {
    const { actor, world, raw, core, events } = fixture([]);
    raw.words.push(...Array(32).fill(null));
    const backing = raw.words, queue = createNativeScriptQueue(actor, world);
    queue.queueStackWords([...resetWords, END]);
    queue.pushScript([7, 8, 9, END], 4);
    equal(raw.words.slice(0, raw.field90), [...resetWords, 7, 8, 9]);
    equal(raw.field90, 9);
    // These are command-phase ticks only. A real caller must run the documented
    // PopScript prefix/suffix around EACH invocation, not treat this as render.
    equal(core.stepCommands({ tick: 1 }), { kind: "frame", frame: 8, continuation: 0x484a86 });
    equal(raw.field98, 8);
    equal(actor.execution.field3084, 7);
    equal(core.stepCommands({ tick: 2 }), { kind: "frame", frame: 9, continuation: 0x484a86 });
    equal(raw.field98, 9);
    equal(core.stepCommands({ tick: 3 }), { kind: "empty", frame: null, continuation: 0x484a86 });
    assert(raw.words === backing);
    equal(events, [
      ["requested", 0, 3], ["move", 1, 0, 4], ["check", 7, 3, 7],
      ["glue", -1, -126], ["move-ball", 1, 2, 7], ["save", 0, 7],
    ]);
  });
  await test("stack playback: ordinary frames include native signed negatives and zero", () => {
    const { raw, core, actor, events } = fixture([0, -1, -2147483648, 1073741823]);
    for (const [index, value] of raw.words.entries()) {
      equal(core.stepCommands().frame, value);
      equal(raw.field98, index + 1);
      equal(actor.execution.field31b8, value);
    }
    equal(events, []);
    equal(core.stepCommands().kind, "empty");
  });
  await test("stack playback: optional live Ballz receiver is captured before glue lookup", () => {
    const { actor, world, core } = fixture([ALIGN, 7, 8]);
    const original = {}, replacement = {}, order = [];
    actor.execution.field3080 = original;
    world.getStackPlaybackResources = a => {
      assert(a === actor); order.push("resources"); return a.execution.field3080;
    };
    world.getStackPlaybackGlueBall = a => {
      order.push("glue"); a.execution.field3080 = replacement; return 2;
    };
    world.moveStackPlaybackRectBall = (a, resources, context, ball) => {
      assert(resources === original); assert(a.execution.field3080 === replacement);
      equal(ball, 2); order.push("move");
    };
    equal(core.stepCommands({ tick: 1 }), { kind: "frame", frame: 8, continuation: 0x484a86 });
    equal(order, ["resources", "glue", "move"]);
  });
  await test("stack playback: optional resource capture must be synchronous", () => {
    const { world, core } = fixture([ALIGN, 7]);
    world.getStackPlaybackResources = () => Promise.resolve({});
    throws(() => core.stepCommands({ tick: 1 }), "synchronous getStackPlaybackResources");
  });
  await test("stack playback: reached END and native no-ops do not terminate the queue", () => {
    const { core, raw } = fixture([END, 0x40000000, 0x40000006, 0x40000020, 12]);
    equal(core.stepCommands().frame, 12);
    equal(raw.field98, 5);
    equal(NATIVE_STACK_COMMAND_SCOPE.opcodes,
      [0x40000000, DONE, ALIGN, 0x40000006, CANCEL, 0x40000020, CLEAR, END]);
    equal(NATIVE_STACK_COMMAND_SCOPE.entry, 0x48272f);
    equal(NATIVE_STACK_COMMAND_SCOPE.continuation, 0x484a86);
  });
  await test("stack playback: reached RAND callback consumes native words and dynamically dispatches commands", () => {
    const { actor, raw, world, events } = fixture([RAND, CLEAR, CLEAR, RAND, -1, -1, RAND, 10, 12]);
    let draws = 0;
    const resolve = createNativeStackRand(() => { draws++; return 4; });
    world.resolveStackRand = (a, target) => {
      assert(a === actor && target === raw);
      events.push(["rand", target.field98]);
      return resolve(target);
    };
    equal(createNativeStackCommandStep(actor, world).stepCommands().frame, 11);
    equal(raw.field98, 9);
    equal(draws, 3);
    equal(events, [["rand", 0], ["rand", 3], ["rand", 6]]);
    equal(actor.execution.field2db8, 0);
    equal(actor.execution.flag2dbc, 0);
  });
  await test("stack playback: operand reads use physical capacity, not logical end", () => {
    const { actor, core, raw } = fixture([CLEAR, -1, NaN]);
    raw.field90 = 1;
    equal(core.stepCommands().kind, "empty");
    equal(raw.field98, 2);
    equal(actor.execution.field2db8, 0);
    equal(raw.field90, 1);
  });
  await test("stack playback: no pre-scan validates unreachable storage or future opcodes", () => {
    const { core, raw } = fixture([2, 0x40000002, NaN]);
    equal(core.stepCommands().frame, 2);
    equal(raw.field98, 1);
    throws(() => core.stepCommands(), "unsupported reached opcode 0x40000002 at word 1");
    equal(raw.field98, 2);
  });
  await test("stack playback: action completion ordering and ordinary/special action tables", () => {
    for (const selected of [0, 100000]) {
      const { actor, raw, world, core } = fixture([DONE, 8]);
      const state = actor.execution, calls = [];
      state.field3030 = selected;
      state.field33a4 = 1;
      state.field1d8 = 5;
      actor.stackReset.normalActions = [{ fieldc: 13 }];
      actor.stackReset.specialActions = [{ fieldc: 17 }];
      const other = { execution: { field1d8: 2 } };
      world.getStackPlaybackOtherPet = a => {
        calls.push(["other", a.execution.field1d8, raw.field98, a.execution.field302c]);
        return other;
      };
      world.notifyStackPlaybackOtherPet = (a, target) => {
        assert(target === other);
        calls.push(["notify", a.execution.flag3014, a.execution.field3030]);
      };
      equal(core.stepCommands().frame, 8);
      equal(calls, [["other", 0, 1, selected === 0 ? 13 : 17], ["notify", 0, selected]]);
      equal([state.field3030, state.flag3014, state.flag214, state.field304c], [-1, 1, 1, -2]);
    }
  });
  await test("stack playback: completion skips equal state updates and absent/idle partner notifications", () => {
    for (const other of [null, { execution: { field1d8: 3 } }]) {
      const { actor, core, world } = fixture([DONE]);
      actor.execution.field3030 = 0;
      actor.execution.field33a4 = 1;
      actor.stackReset.normalActions = [{ fieldc: 7 }];
      world.getStackPlaybackOtherPet = () => other;
      equal(core.stepCommands().kind, "empty");
      equal(actor.execution.field302c, 99);
    }
    const { actor, core } = fixture([DONE, 3]);
    actor.execution.field3030 = 0;
    actor.execution.field33a4 = 1;
    actor.execution.field2d64 = 1;
    actor.stackReset.normalActions = [{ fieldc: 7 }];
    equal(core.stepCommands().frame, 3); // No partner callback at nonzero depth.
  });
  await test("stack playback: unsupported residency branch fails after prior native writes", () => {
    const { actor, core, raw } = fixture([DONE, 1]);
    actor.execution.flag3389 = 2;
    actor.execution.field32ec = 0;
    throws(() => core.stepCommands(), "unsupported actionDone residency branch");
    equal(raw.field98, 1);
    equal(actor.execution.flag3014, 1);
    equal(actor.execution.field304c, -2);
    equal(actor.execution.field31b8, 4);
    const allowed = fixture([DONE]);
    allowed.actor.execution.flag3389 = 255;
    allowed.actor.execution.field32ec = 1;
    equal(allowed.core.stepCommands().kind, "empty");
  });
  await test("stack playback: layer bytes alias reset's packed fields and preserve untouched bytes", () => {
    for (let index = 0; index < 5; index++) {
      const { actor, core } = fixture([CLEAR, index]);
      actor.execution.field2db8 = 0x12345678;
      equal(core.stepCommands().kind, "empty");
      equal(actor.execution.field2db8, index === 4 ? 0x12345678 : 0x12345678 & ~(255 << (index * 8)));
      equal(actor.execution.flag2dbc, index === 4 ? 0 : 255);
    }
    for (const count of [-1, 0, 2, 5]) {
      const { actor, core } = fixture([CLEAR, -1]);
      actor.execution.field2d54 = count;
      core.stepCommands();
      equal(actor.execution.field2db8, count <= 0 ? -1 : count === 2 ? -65536 : 0);
      equal(actor.execution.flag2dbc, count === 5 ? 0 : 255);
    }
    const invalid = fixture([CLEAR, 5]);
    throws(() => invalid.core.stepCommands(), "layer byte index");
    equal(invalid.raw.field98, 2);
  });
  await test("stack playback: requested Fudger writes read live selected pointers after callback", () => {
    const { actor, core, world, raw } = fixture([CANCEL, 0, 8]);
    const selected = Array(59).fill(null);
    selected[0] = "0x350";
    const writes = [];
    actor.fudgers["0x350"] = new Proxy({ field34: 7 }, {
      set(target, key, value) {
        writes.push([key, value, raw.field98]);
        target[key] = value;
        selected[58] = "0x298";
        return true;
      },
    });
    world.updateRequestedFudgerList = () => { actor.stackReset.requestedFudgers = selected; };
    equal(core.stepCommands().frame, 8);
    equal(writes, [["field34", 1, 2]]);
    equal(actor.fudgers["0x298"].field34, 1);
  });
  await test("stack playback: restore callback is at exhausted-stack boundary and reloads active identity", () => {
    const { actor, core, world, raw } = fixture([]);
    const parent = stack([3]);
    actor.stackReset.stacks.parent = parent;
    actor.execution.field2d64 = 1;
    let restores = 0;
    world.restoreStackPlayback = a => {
      restores++;
      a.stackReset.activeStack = "parent";
      a.execution.field2d64 = 0;
    };
    equal(core.stepCommands().frame, 3);
    equal(restores, 1);
    equal(raw.field98, 0);
    equal(parent.field98, 1);
    equal(core.stepCommands().kind, "empty");
  });
  await test("stack playback: alignment tolerance and wrapped native addition reuse existing angle math", () => {
    for (const [delta, heading, expected] of [[-6, 120, 120], [6, 120, 120],
      [-7, -125, 124], [7, 125, -124], [1, 2147483647, 2147483647],
      [7, 2147483647, 6]]) {
      const { actor, core, world, raw } = fixture([ALIGN, 7, 8]);
      actor.execution.field31f8 = heading;
      world.checkStackPlaybackAlignment = () => delta;
      equal(core.stepCommands({ tick: 1 }).frame, 8);
      equal(actor.execution.field31f8, expected);
      equal(raw.field98, 3);
    }
  });
  await test("stack playback: alignment captures resource before glue callback and reloads stack after save", () => {
    const { actor, core, world, raw } = fixture([ALIGN, 7, 8]);
    const resources = actor.stackReset.resources, next = stack([99]);
    actor.stackReset.stacks.next = next;
    world.getStackPlaybackGlueBall = () => {
      actor.stackReset.resources = { field150: 100 };
      return 2;
    };
    world.moveStackPlaybackRectBall = (a, captured) => { assert(captured === resources); };
    world.saveStackPlaybackReference = a => { a.stackReset.activeStack = "next"; };
    equal(core.stepCommands({ tick: 1 }).frame, 99);
    equal(raw.field98, 2);
    equal(next.field98, 1);
  });
  await test("stack playback: missing/async callbacks and thrown calls never report success or rollback", () => {
    const missing = fixture([RAND, 1, 2]);
    throws(() => missing.core.stepCommands(), "requires resolveStackRand");
    equal(missing.raw.field98, 0);
    const asyncRand = fixture([RAND, 1, 2]);
    asyncRand.world.resolveStackRand = (a, target) => {
      target.field98 = 3;
      return Promise.resolve(1);
    };
    throws(() => asyncRand.core.stepCommands(), "synchronous resolveStackRand");
    equal(asyncRand.raw.field98, 3);
    const cancel = fixture([CANCEL, 0, 4]);
    cancel.world.updateRequestedFudgerList = () => Promise.resolve();
    throws(() => cancel.core.stepCommands(), "synchronous updateRequestedFudgerList");
    equal(cancel.raw.field98, 2);
    equal(cancel.actor.fudgers["0x350"].field34, 0);
    const align = fixture([ALIGN, 7, 8]);
    align.world.moveStackPlaybackRect = () => { throw new Error("geometry failure"); };
    throws(() => align.core.stepCommands({ tick: 1 }), "geometry failure");
    equal(align.raw.field98, 2);
    equal(align.actor.execution.flag2d60, 0);
    equal(align.actor.execution.field31b8, 4);
  });
  await test("stack playback: unsupported dynamic opcodes fail at consumed RAND cursor", () => {
    const { actor, world, raw } = fixture([RAND, 0, 0, 3]);
    world.resolveStackRand = (a, target) => { target.field98 = 3; return 0x40000027; };
    throws(() => createNativeStackCommandStep(actor, world).stepCommands(), "0x40000027 at word 0");
    equal(raw.field98, 3);
    equal(actor.execution.field31b8, 4);
  });
  await test("stack playback: finite budget rejects a frame-free loop and nonprogressing restore", () => {
    const words = Array(4097).fill(END), endless = fixture(words);
    throws(() => endless.core.stepCommands(), "bounded progress");
    equal(endless.raw.field98, 4096);
    const restore = fixture([]);
    restore.actor.execution.field2d64 = 1;
    let count = 0;
    restore.world.restoreStackPlayback = () => { count++; };
    throws(() => restore.core.stepCommands(), "bounded progress");
    equal(count, 4096);
  });
}
