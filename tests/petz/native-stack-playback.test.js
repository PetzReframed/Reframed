import { createNativeStackCommandStep, NATIVE_STACK_COMMAND_SCOPE } from "/petz/native-stack-playback.js";
import { createNativeScriptQueue } from "/petz/native-script-queue.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";
import { createNativeSpatialCommands } from "/petz/native-spatial-commands.js";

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
  await test("stack playback: same-call user gaze is corrected after the alignment frame", () => {
    const f = fixture([0x4000001d, ALIGN, 7, 8]);
    f.actor.fudgers["0x408"] = { field0: 1, field10: -120, field8: 0 };
    f.world.enableGazeDialog = true;
    f.world.executeGazeDialogCommand = (actor, opcode, operand, context) => {
      assert(actor === f.actor);
      if (opcode !== 0x4000001d) return false;
      context.callFlags.lookAtUser = true;
      return true;
    };
    const context = { tick: 1, callFlags: { lookAtUser: false } };
    equal(f.core.stepCommands(context), { kind: "frame", frame: 8, continuation: 0x484a86 });
    equal([f.actor.execution.field31f8, f.actor.fudgers["0x408"].field10,
      f.actor.fudgers["0x408"].field8], [-126, 126, 2]);
    assert(context.callFlags.lookAtUser);
  });

  await test("stack playback: gaze dispatch stays opt-in and rejects nonboolean delegation", () => {
    const f = fixture([0x4000001d]);
    throws(() => f.core.stepCommands({}), "unsupported reached opcode");
    f.raw.field98 = 0;
    f.world.enableGazeDialog = true;
    f.world.executeGazeDialogCommand = () => undefined;
    throws(() => f.core.stepCommands({}), "boolean executeGazeDialogCommand");
  });

  await test("stack playback: spatial delegation owns operands and stays explicitly gated", () => {
    const f = fixture([0x40000042, 2, 7]);
    const context = { tick: 1 };
    throws(() => f.core.stepCommands(context), "unsupported reached opcode");
    f.raw.field98 = 0;
    f.world.enableSpatialPlayback = true;
    f.world.executeSpatialCommand = (a, opcode, operand, value) => {
      assert(a === f.actor && value === context);
      equal(opcode, 0x40000042); equal(operand(), 2);
      return true;
    };
    equal(f.core.stepCommands(context), { kind: "frame", frame: 7, continuation: 0x484a86 });
    f.raw.field98 = 0;
    f.world.executeSpatialCommand = () => undefined;
    throws(() => f.core.stepCommands(context), "boolean executeSpatialCommand");
  });
  await test("stack playback: native blend command yields immediately without consuming alignment", () => {
    const f = fixture([0x40000008, 4, 5, 60, 7, 8]);
    f.actor.execution.flag2d60 = 1;
    f.world.enableSpatialPlayback = true;
    const spatial = createNativeSpatialCommands(f.actor, {});
    f.world.executeSpatialCommand = (_actor, opcode, operand, context) => spatial.execute(opcode, operand, context);
    equal(f.core.stepCommands({ tick: 1 }), { kind: "frame", frame: 4, continuation: 0x484a86 });
    equal([f.raw.field98, f.actor.execution.field3244, f.actor.execution.field3248, f.actor.execution.flag2d60],
      [4, 5, 60, 1]);
    equal(f.events, []);
  });

  function primaryFixture(words) {
    const f = fixture(words);
    Object.assign(f.actor.execution, { field33a4: 1, field1d8: 0 });
    f.actor.stackReset.normalActions = [{ field10: -2, field8: 6, fieldc: 7, field16: 3 }];
    f.actor.stackReset.specialActions = [];
    f.world.enablePrimaryActions = true;
    f.world.executePrimaryActionCommand = () => false;
    return f;
  }
  await test("stack playback: primary action entry sets current action, counter and signed interruption metadata", () => {
    const f = primaryFixture([0x40000002, 0, 7]);
    equal(f.core.stepCommands().frame, 7);
    equal([f.actor.execution.field3030, f.actor.execution.field2f94,
      f.actor.execution.flag3014, f.actor.execution.field302c, f.actor.execution.field1d8], [0, 0, 1, 6, 0]);
    const g = fixture([0x40000002, 0, 7]);
    throws(() => g.core.stepCommands(), "unsupported reached opcode");
  });
  await test("stack playback: primary dialog roles preserve signed16 default and existing state branches", () => {
    for (const [role, expected] of [[0, 3], [1, 4], [3, 0], [-1, 0], [32767, 0]]) {
      const f = primaryFixture([0x40000002, 0, 7]);
      f.actor.stackReset.normalActions[0].field16 = role;
      f.core.stepCommands();
      equal(f.actor.execution.field1d8, expected);
    }
    const f = primaryFixture([0x40000002, 0, 7]);
    f.actor.execution.field1d8 = 5;
    delete f.actor.stackReset.normalActions[0].field16;
    f.core.stepCommands();
    equal(f.actor.execution.field1d8, 5);
  });
  await test("stack playback: action dialog role two reads the other pet and draws parity only for state five", () => {
    for (const [other, raw, expected, draws] of [[3, 4, 4, 0], [4, 4, 3, 0],
      [5, 4, 4, 1], [5, 0, 3, 1], [0, 4, 0, 0]]) {
      const f = primaryFixture([0x40000002, 0, 7]); let count = 0;
      f.actor.stackReset.normalActions[0].field16 = 2;
      f.world.getStackPlaybackOtherPet = () => ({ execution: { field1d8: other } });
      f.world.nextRandom = () => { count++; return raw; };
      f.core.stepCommands();
      equal([f.actor.execution.field1d8, count], [expected, draws]);
    }
  });
  await test("stack playback: primary special actions preserve the neutral sentinel without metadata fallbacks", () => {
    const f = primaryFixture([0x40000002, 100000, 7]);
    f.actor.stackReset.specialActions = [{ field10: 0, field8: 7, field16: 0 }];
    f.core.stepCommands();
    equal([f.actor.execution.field3030, f.actor.execution.flag3014, f.actor.execution.field302c], [100000, 0, 99]);
  });
  await test("stack playback: action entry retains its operand across live metadata mutations", () => {
    const f = primaryFixture([0x40000002, 0, 7]);
    Object.defineProperty(f.actor.stackReset.normalActions[0], "field10", { get() {
      equal([f.actor.execution.field3030, f.actor.execution.field2f94], [0, 0]);
      f.actor.execution.field3030 = 99;
      return -2;
    } });
    f.core.stepCommands();
    equal(f.actor.execution.field302c, 6);
  });
  await test("stack playback: action entry missing metadata or peers fails after reached native writes", () => {
    const f = primaryFixture([0x40000002, 1]);
    throws(() => f.core.stepCommands(), "action record");
    equal([f.actor.execution.field3030, f.actor.execution.field2f94, f.raw.field98], [1, 0, 2]);
    const g = primaryFixture([0x40000002, 0]);
    g.actor.stackReset.normalActions[0].field16 = 2;
    g.world.getStackPlaybackOtherPet = () => null;
    throws(() => g.core.stepCommands(), "other.execution");
    equal(g.actor.execution.field302c, 6);
  });
  await test("stack playback: null commands consume live RAND operands rather than encoded-word skipping", () => {
    for (let count = 1; count <= 6; count++) {
      const operands = Array.from({ length: count }, () => [RAND, 2, 3]).flat();
      const f = primaryFixture([0x40000020 + count, ...operands, 7]); let draws = 0;
      const resolve = createNativeStackRand(() => { draws++; return 4; });
      f.world.resolveStackRand = (_actor, raw) => resolve(raw);
      equal(f.core.stepCommands().frame, 7);
      equal([draws, f.raw.field98], [count, operands.length + 2]);
    }
  });
  await test("stack playback: primary action delegation requires an explicit boolean handled result", () => {
    const f = primaryFixture([0x40000027, 0, 1, 7]);
    f.world.executePrimaryActionCommand = (_actor, opcode, operand, context) => {
      equal(opcode, 0x40000027); equal([operand(), operand(), context], [0, 1, null]); return true;
    };
    equal(f.core.stepCommands().frame, 7);
    const g = primaryFixture([0x40000027]); g.world.executePrimaryActionCommand = () => 1;
    throws(() => g.core.stepCommands(), "boolean executePrimaryActionCommand");
  });

  await test("stack playback: extended request/event/layer producers remain explicitly opt-in", () => {
    for (const opcode of NATIVE_STACK_COMMAND_SCOPE.extendedOpcodes) {
      const f = fixture([opcode]);
      throws(() => f.core.stepCommands(), "unsupported reached opcode");
      equal(f.raw.field98, 1);
    }
    const f = fixture([0x40000004, 12, -3, 9, 0x40000005, 0x40000009, -1,
      0x4000005d, -1, 0x40000062, 7]);
    f.world.enableExtendedCommands = true;
    f.actor.execution.field3068 = 2;
    const context = { callFlags: { initializeAlignment: false, initializeThrow: false } };
    equal(f.core.stepCommands(context).frame, 7);
    equal(context.callFlags, { initializeAlignment: true, initializeThrow: true });
    equal([f.actor.execution.field2dc8, f.actor.execution.field2dcc, f.actor.execution.field2dd0,
      f.actor.execution.flag2dc5, f.actor.execution.field3068], [12, -3, 9, 0, -2147483646]);
    equal([f.actor.execution.field2db8, f.actor.execution.flag2dbc], [0x01010101, 1]);
    equal([f.actor.fudgers["0x350"].field8, f.actor.fudgers["0x298"].field8], [0, 0]);
  });
  await test("stack playback: layered action producers consume all arguments before dispatch", () => {
    for (const [opcode, operands, expected] of [
      [0x4000002a, [10, 2, 3], [10, -1, 2, 3, -1]],
      [0x4000002b, [10, 2, 3, 44], [10, -1, 2, 3, 44]],
      [0x4000002c, [2, 10, 20, 2, 3], [10, -1, 2, 3, -1]],
      [0x4000002d, [2, 10, 20, 2, 3, 44], [10, -1, 2, 3, 44]],
    ]) {
      const f = fixture([opcode, ...operands, 7]), calls = [];
      f.world.enableActionScheduling = true;
      f.world.evaluateStackCondition = (actor, type, parameter) => {
        equal([type, parameter, f.raw.field98], [2, 0, operands.length + 1]); return 7;
      };
      f.world.pushLayeredStackAction = (actor, ...args) => calls.push(args);
      equal(f.core.stepCommands().frame, 7);
      equal(calls, [expected]);
      const disabled = fixture([opcode, ...operands, 7]);
      throws(() => disabled.core.stepCommands(), "unsupported reached opcode");
    }
  });
  await test("stack playback: false conditional layered action selects operand three", () => {
    const f = fixture([0x4000002c, 0, 10, 20, 2, 3, 7]);
    f.world.enableActionScheduling = true;
    f.world.evaluateStackCondition = () => 0;
    f.world.pushLayeredStackAction = (actor, ...args) => equal(args, [20, -1, 2, 3, -1]);
    equal(f.core.stepCommands().frame, 7);
  });
  await test("stack playback: primary reference and glue commands update only their native destinations", () => {
    const f = fixture([0x4000003e, 9, 1, 0x40000014, 0, 7]);
    f.actor.execution.field2d6c = 3;
    f.world.enableActionScheduling = true;
    f.world.getStackPlaybackGlueBall = (actor, requested) => { equal(requested, 0); return 4; };
    const context = { glueBall: -1 };
    equal(f.core.stepCommands(context).frame, 7);
    equal([f.actor.execution.field2d6c, context.glueBall], [9, 4]);
    // PopScript 4826c0 case 0x4000003e: slot -1, or a slot whose +2d68 is negative, calls 4098f0 (RET).
    const g = fixture([0x4000003e, 9, -1, 7]); g.world.enableActionScheduling = true;
    equal(g.core.stepCommands().frame, 7);
    equal(g.raw.field98, 4);
    const h = fixture([0x4000003e, 9, 1, 7]); h.world.enableActionScheduling = true;
    h.actor.execution.field2d6c = -1;
    equal(h.core.stepCommands().frame, 7);
    equal(h.actor.execution.field2d6c, -1);
    const k = fixture([0x4000003e, 9, 5]); k.world.enableActionScheduling = true;
    throws(() => k.core.stepCommands(), "secondary slot index");
  });
  await test("stack playback: scheduling handler shares the live operand reader and rejects invalid returns", () => {
    const f = fixture([0x40000055, 2, 7]); f.world.enableActionScheduling = true;
    f.world.executeStackBlock = (actor, opcode, operand, context) => {
      equal(opcode, 0x40000055); equal(operand(), 2); equal(context, null); return true;
    };
    equal(f.core.stepCommands().frame, 7);
    const g = fixture([0x40000055]); g.world.enableActionScheduling = true;
    g.world.executeStackBlock = () => 1;
    throws(() => g.core.stepCommands(), "boolean executeStackBlock");
  });
  await test("stack playback: request parameters store sequentially and rearming clears the local initializer", () => {
    const f = fixture([0x40000005, 0x40000004, 1, 2, 3, 7]);
    f.world.enableExtendedCommands = true; f.actor.execution.flag2dc5 = 1;
    const context = { callFlags: { initializeAlignment: false } };
    f.core.stepCommands(context);
    equal([context.callFlags.initializeAlignment, f.actor.execution.flag2dc5], [false, 1]);
    const g = fixture([0x40000004, 6]);
    g.world.enableExtendedCommands = true;
    throws(() => g.core.stepCommands(context), "backing word index");
    equal(g.actor.execution.field2dc8, 6);
    equal(g.actor.execution.field2dcc, undefined);
    equal(g.raw.field98, 2);
    const h = fixture([0x40000005, 7]);
    h.world.enableExtendedCommands = true; h.actor.execution.flag2dc5 = 0;
    equal(h.core.stepCommands().frame, 7);
  });
  await test("stack playback: controller dispatch consumes operands before sound captures the live active stack", () => {
    const f = fixture([0x4000000c, 25, 0x40000015, 7]);
    f.world.enableExtendedCommands = true;
    const events = [];
    f.world.executeStackControllerCommand = (actor, opcode, operand) => {
      events.push(["controller", opcode]);
      if (opcode !== 0x4000000c) return false;
      equal(operand(), 25); return true;
    };
    f.world.handleStackSoundVerb = (actor, opcode, stack) => {
      assert(stack === f.raw); events.push(["sound", opcode]); return true;
    };
    equal(f.core.stepCommands().frame, 7);
    equal(events, [["controller", 0x4000000c], ["controller", 0x40000015], ["sound", 0x40000015]]);
    const g = fixture([0x40000002]); g.world.enableExtendedCommands = true;
    g.world.executeStackControllerCommand = () => false; g.world.handleStackSoundVerb = () => false;
    throws(() => g.core.stepCommands(), "unsupported reached opcode");
    const h = fixture([0x4000000c]); h.world.enableExtendedCommands = true;
    h.world.executeStackControllerCommand = () => 1;
    throws(() => h.core.stepCommands(), "boolean executeStackControllerCommand");
  });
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
      [0x40000000, DONE, ALIGN, 0x40000006, 0x40000009, CANCEL, 0x40000020, CLEAR, 0x40000061, END]);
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
  await test("stack playback: snapshot pointers gate residency and native null retains it", () => {
    for (const snapshot of [{}, new Uint8Array(16), null]) {
      const f = fixture([DONE]); f.actor.execution.flag3389 = 1;
      f.actor.execution.field32ec = snapshot; f.world.enableResourceLifecycle = true;
      let calls = 0; f.world.completeStackActionResidency = () => { calls++; };
      equal(f.core.stepCommands().kind, "empty"); equal(calls, snapshot === null ? 1 : 0);
      equal(f.actor.execution.flag3014, 1); equal(f.actor.execution.field3030, -1);
    }
    const disabled = fixture([DONE]); disabled.actor.execution.flag3389 = 0;
    Object.defineProperty(disabled.actor.execution, 'field32ec', {get() {throw new Error('unreached snapshot read');}});
    equal(disabled.core.stepCommands().kind, "empty");
  });
  await test("stack playback: resource lifecycle completes after prefix writes and before action clear", () => {
    const { actor, core, world } = fixture([DONE]);
    actor.execution.flag3389 = 1;
    actor.execution.field32ec = 0;
    world.enableResourceLifecycle = true;
    let calls = 0;
    world.completeStackActionResidency = receiver => {
      assert(receiver === actor);
      equal([actor.execution.flag3014, actor.execution.flag214, actor.execution.field304c], [1, 1, -2]);
      actor.execution.field3030 = 77;
      calls++;
    };
    equal(core.stepCommands().kind, "empty");
    equal([calls, actor.execution.field3030], [1, -1]);
    actor.stackReset.stacks.main.field98 = 0;
    actor.execution.field3030 = -1;
    world.completeStackActionResidency = () => { actor.execution.field3030 = 88; throw new Error("Unload failed"); };
    throws(() => core.stepCommands(), "Unload failed");
    equal(actor.execution.field3030, 88);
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
