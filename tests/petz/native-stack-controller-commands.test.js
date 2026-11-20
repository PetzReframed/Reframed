import { createNativeStackControllerCommands, NATIVE_STACK_CONTROLLER_OPCODES } from "/petz/native-stack-controller-commands.js";
import { createNativePlaybackContext, NATIVE_REQUESTED_FUDGER_OFFSETS } from "/petz/native-playback-context.js";
import { createNativeFudgerControls } from "/petz/native-fudger-controls.js";
import { createNativeFudgerSetup } from "/petz/native-fudger-setup.js";

export default async function(test, equal, assert) {
  const key = index => `0x${NATIVE_REQUESTED_FUDGER_OFFSETS[index].toString(16)}`;
  const initial = () => ({
    field0: 1, field8: 3, fieldc: 6, field10: 12, field20: 9, field30: 300,
    field34: 255, field68: 2, field50: 0, field54: 0x40240000,
    field40: 0, field44: 0x40140000, field60: 0, field64: 0x3fd00000,
    field58: 0, field5c: 0x3fd00000,
  });
  const fixture = () => {
    const actor = {
      execution: {},
      stackReset: { requestedFudgers: Array(59).fill(null) },
      fudgers: Object.fromEntries(NATIVE_REQUESTED_FUDGER_OFFSETS.map((_, i) => [key(i), initial()])),
    };
    const events = [], context = createNativePlaybackContext(actor);
    const world = {
      updateRequestedFudgerList(a, type) {
        assert(a === actor, "Selection receives the original actor");
        events.push(["select", type]);
        context.updateRequestedFudgerList(type);
      },
    };
    const api = createNativeStackControllerCommands(actor, world);
    const run = (opcode, words) => {
      let cursor = 0;
      const handled = api.execute(opcode, () => {
        if (cursor >= words.length) throw new Error("operand exhausted");
        const value = words[cursor++];
        events.push(["read", value]);
        return value;
      });
      return { handled, cursor };
    };
    return { actor, world, api, events, run };
  };
  const throws = (work, part) => {
    let caught;
    try { work(); } catch (error) { caught = error; }
    assert(caught instanceof Error && caught.message.includes(part),
      `Expected ${part}, got ${caught?.message}`);
  };
  const scenarios = [
    [0x40000007, [300], (a, o) => createNativeFudgerSetup(a).setupStateAlignment(o, 300)],
    [0x4000000f, [], (a, o) => { a.fudgers[`0x${o.toString(16)}`].field34 = 0; }],
    [0x40000030, [], (a, o) => createNativeFudgerSetup(a).resetStackFudger(o)],
    [0x40000031, [], (a, o) => createNativeFudgerControls(a).resume(o)],
    [0x40000037, [1000, 2, 25, 7], (a, o) => createNativeFudgerControls(a).setDefaultAimRate(o, 1000, 2, 25, 7)],
    [0x40000038, [-300], (a, o) => createNativeFudgerControls(a).setDriftTarget(o, -300)],
    [0x40000039, [539], (a, o) => createNativeFudgerControls(a).setAimRate(o, 539)],
    [0x4000003a, [300], (a, o) => createNativeFudgerControls(a).setAimTarget(o, 300)],
    [0x4000003b, [300], (a, o) => createNativeFudgerControls(a).setFudgerNow(o, 300)],
    [0x4000005b, [], (a, o) => { a.fudgers[`0x${o.toString(16)}`].field8 = 0; }],
    [0x4000005c, [], (a, o) => createNativeFudgerControls(a).suspend(o)],
  ];

  await test("primary controllers: exact native opcode family and zero unsupported state access", () => {
    equal(NATIVE_STACK_CONTROLLER_OPCODES, scenarios.map(([opcode]) => opcode));
    assert(Object.isFrozen(NATIVE_STACK_CONTROLLER_OPCODES));
    const poison = new Proxy({}, { get() { throw new Error("unexpected state read"); } });
    const api = createNativeStackControllerCommands(poison, poison);
    for (let low = 0; low <= 0x63; low++) {
      const opcode = 0x40000000 + low;
      if (!NATIVE_STACK_CONTROLLER_OPCODES.includes(opcode)) equal(api.execute(opcode, poison), false);
    }
    for (const opcode of [undefined, null, "1073741883", -1, 7, 0x80000000]) {
      equal(api.execute(opcode, poison), false);
    }
  });
  for (const [opcode, values, apply] of scenarios) {
    await test(`primary controllers: ${opcode.toString(16)} uses existing helpers and captured operands`, () => {
      const f = fixture(), expected = fixture();
      const first = f.actor.fudgers[key(6)], last = f.actor.fudgers[key(7)];
      first.field8 = last.field8 = 1;
      expected.actor.fudgers[key(6)].field8 = expected.actor.fudgers[key(7)].field8 = 1;
      apply(expected.actor, NATIVE_REQUESTED_FUDGER_OFFSETS[6]);
      apply(expected.actor, NATIVE_REQUESTED_FUDGER_OFFSETS[7]);
      equal(f.run(opcode, [59, ...values, 999]), { handled: true, cursor: values.length + 1 });
      equal(f.actor.fudgers, expected.actor.fudgers);
      assert(first === f.actor.fudgers[key(6)] && last === f.actor.fudgers[key(7)]);
      equal(f.actor.stackReset.requestedFudgers.filter(x => x !== null), [key(6), key(7)]);
      const reads = values.map(value => ["read", value]);
      equal(f.events, opcode === 0x40000037
        ? [["read", 59], ["select", 59], ...reads]
        : [["read", 59], ...reads, ["select", 59]]);
      equal(f.actor.execution, opcode === 0x40000007 ? { field2dc8: -12, flag2dc5: 1 } : {});
    });
  }
  await test("primary controllers: every command reads its operands with an empty selected list", () => {
    for (const [opcode, values] of scenarios) {
      const f = fixture();
      delete f.actor.fudgers;
      equal(f.run(opcode, [73, ...values]), { handled: true, cursor: values.length + 1 });
      equal(f.actor.stackReset.requestedFudgers, Array(59).fill(null));
    }
  });
  await test("primary controllers: no selector fallback and reached callbacks fail explicitly", () => {
    for (const [opcode, values] of scenarios) {
      const f = fixture();
      delete f.world.updateRequestedFudgerList;
      throws(() => f.run(opcode, [0, ...values]), "requires updateRequestedFudgerList");
      equal(f.events.length, opcode === 0x40000037 ? 1 : values.length + 1);
    }
    const f = fixture();
    f.world.updateRequestedFudgerList = () => Promise.resolve();
    throws(() => f.run(0x40000037, [0, 1000, 2, 25, 7]), "synchronous");
    equal(f.events, [["read", 0]]);
  });
  await test("primary controllers: alignment writes precede even missing operands", () => {
    const f = fixture(), writes = [];
    f.actor.execution = new Proxy({}, {
      set(state, name, value) { writes.push([name, value]); state[name] = value; return true; },
    });
    throws(() => f.api.execute(0x40000007), "readOperand");
    equal(writes, [["field2dc8", -12], ["flag2dc5", 1]]);
    throws(() => f.run(0x40000007, [0]), "operand exhausted");
    equal(f.events, [["read", 0]]);
    delete f.actor.execution;
    throws(() => f.run(0x40000007, [0, 1]), "actor.execution");
  });
  await test("primary controllers: default-aim selects before truncation; other operands precede selection", () => {
    for (const [opcode, values] of scenarios.filter(([, args]) => args.length)) {
      const f = fixture();
      f.actor.stackReset.requestedFudgers[58] = key(58);
      throws(() => f.run(opcode, [59, ...values.slice(0, -1)]), "operand exhausted");
      equal(f.actor.stackReset.requestedFudgers.filter(x => x !== null),
        opcode === 0x40000037 ? [key(6), key(7)] : [key(58)]);
      equal(f.actor.fudgers[key(6)], initial());
    }
  });
  await test("primary controllers: RAND callback order and active-queue changes are not pre-read", () => {
    const f = fixture(), RAND = 0x4000002f;
    const queues = [[RAND, 59], [RAND, 1000, RAND, 2, RAND, 25, RAND, 7]];
    let active = 0, cursor = 0;
    f.world.updateRequestedFudgerList = (a, type) => {
      f.events.push(["select", type, active, cursor]);
      createNativePlaybackContext(a).updateRequestedFudgerList(type);
      active = 1; cursor = 0;
    };
    f.api.execute(0x40000037, () => {
      const queue = queues[active], start = cursor;
      assert(queue[cursor++] === RAND);
      const result = queue[cursor++];
      f.events.push(["rand", active, start, result]);
      return result;
    });
    equal(f.events, [
      ["rand", 0, 0, 59], ["select", 59, 0, 2],
      ["rand", 1, 0, 1000], ["rand", 1, 2, 2], ["rand", 1, 4, 25], ["rand", 1, 6, 7],
    ]);
    equal(cursor, 8);
    equal(f.actor.fudgers[key(6)].field68, 2);
    equal(f.actor.fudgers[key(7)].field6c, 7);
  });
  await test("primary controllers: sparse list and missing later target preserve earlier mutations", () => {
    for (const missing of ["hole", "record", "invalid"]) {
      const f = fixture();
      f.world.updateRequestedFudgerList = a => {
        const list = a.stackReset.requestedFudgers;
        list[0] = key(0);
        if (missing === "hole") delete list[58];
        else if (missing === "invalid") list[58] = "0x01e0";
        else { list[58] = key(58); delete a.fudgers[key(58)]; }
      };
      throws(() => f.run(0x4000003b, [0, -2147483648]),
        missing === "record" ? "actor.fudgers" : "requestedFudgers[58]");
      equal(f.actor.fudgers[key(0)].field20, -2147483648);
      equal(f.actor.fudgers[key(0)].field4, 1);
    }
  });
  await test("primary controllers: reached control failure preserves native partial stores", () => {
    const f = fixture();
    delete f.actor.fudgers[key(7)].field68;
    throws(() => f.run(0x40000039, [59, 1000]), "field68");
    equal(f.actor.fudgers[key(6)].field3c, 0x40140000);
    equal(f.actor.fudgers[key(7)].field4c, 0x40240000);
    equal(f.actor.fudgers[key(7)].field3c, undefined);
    const g = fixture();
    delete g.actor.fudgers[key(7)].field44;
    throws(() => g.run(0x40000030, [59]), "field44");
    equal(g.actor.fudgers[key(6)].field10, 44);
    equal(g.actor.fudgers[key(7)].field48, 0);
    equal(g.actor.fudgers[key(7)].field4c, undefined);
  });
  await test("primary controllers: no target pre-scan or list copy; aliases execute repeatedly", () => {
    const f = fixture(), list = f.actor.stackReset.requestedFudgers, writes = [];
    const state = new Proxy({}, {
      set(target, name, value) {
        writes.push([name, value]); target[name] = value;
        if (name === "field20") list[58] = key(0);
        return true;
      },
    });
    f.actor.fudgers[key(0)] = state;
    f.run(0x4000003b, [0, 300]);
    equal(writes, [
      ["field8", 0], ["field4", 1], ["field10", 300], ["field20", 300],
      ["field8", 0], ["field4", 1], ["field10", 300], ["field20", 300],
    ]);
    assert(f.actor.stackReset.requestedFudgers === list);
    assert(f.actor.fudgers[key(0)] === state);
  });
  await test("primary controllers: list backing is captured once after all operands", () => {
    const f = fixture(), original = f.actor.stackReset.requestedFudgers;
    f.actor.fudgers[key(0)] = new Proxy({}, {
      set(target, name, value) {
        target[name] = value;
        f.actor.stackReset.requestedFudgers = Array(59).fill(null);
        return true;
      },
    });
    f.world.updateRequestedFudgerList = () => { original[0] = key(0); original[58] = key(58); };
    f.run(0x4000003b, [0, 777]);
    equal(f.actor.fudgers[key(58)].field20, 777);
  });
  await test("primary controllers: fieldless immediate, clears and alignment do not construct controls", () => {
    for (const [opcode, values] of scenarios.filter(([op]) =>
      [0x40000007, 0x4000000f, 0x40000038, 0x4000003b, 0x4000005b].includes(op))) {
      const f = fixture();
      f.actor.fudgers = { [key(0)]: {} };
      f.run(opcode, [0, ...values]);
      assert(!("field0" in f.actor.fudgers[key(0)]));
    }
    const f = fixture();
    f.actor.fudgers[key(0)] = { field8: 1 };
    f.run(0x4000005c, [0]);
    throws(() => f.run(0x40000031, [0]), "fieldc");
    equal(f.actor.fudgers[key(0)], { field8: 1 });
  });
  await test("primary controllers: signed targets and controller-kind normalization remain native", () => {
    for (const kind of [0, 1, 2, -1]) {
      for (const [target, angle] of [[300, 44], [-129, 127], [128, 128], [-128, -128],
        [-2147483648, 0], [2147483647, -1]]) {
        const f = fixture();
        f.actor.fudgers[key(0)].field0 = kind;
        f.run(0x4000003a, [0, target]);
        equal(f.actor.fudgers[key(0)].field10, kind === 1 || kind === 2 ? angle : target);
        f.run(0x4000003b, [0, target]);
        equal(f.actor.fudgers[key(0)].field10, target);
        f.run(0x40000007, [0, target]);
        equal(f.actor.fudgers[key(0)].field78, target);
      }
    }
  });
  await test("primary controllers: validation occurs on reached data, not unrelated execution", () => {
    const f = fixture();
    delete f.actor.execution;
    f.run(0x4000003b, [0, 1]);
    for (const value of [undefined, null, 1.5, 0x80000000, -2147483649, NaN]) {
      throws(() => f.run(0x40000038, [0, value]), "signed i32 operand");
    }
    f.actor.stackReset.requestedFudgers[0] = key(0);
    throws(() => f.run(0x4000005b, [-1]), "negative FudgerType");
    equal(f.actor.stackReset.requestedFudgers, Array(59).fill(null));
    f.world.updateRequestedFudgerList = () => {};
    f.actor.stackReset.requestedFudgers = [];
    throws(() => f.run(0x4000003b, [0, 1]), "backing for 59");
    delete f.actor.stackReset;
    throws(() => f.run(0x4000003b, [0, 1]), "actor.stackReset");
  });
  await test("primary controllers: deterministic queue example survives JSON round trips", () => {
    const f = fixture();
    const queue = [0x4000003b, 0, 300, 0x4000003a, 0, 300,
      0x4000005c, 0, 0x40000031, 0, 0x4000000f, 0];
    let cursor = 0;
    while (cursor < queue.length) {
      const opcode = queue[cursor++];
      assert(f.api.execute(opcode, () => queue[cursor++]));
    }
    const state = JSON.parse(JSON.stringify(f.actor)).fudgers[key(0)];
    equal({ cursor, mode: state.field8, saved: state.fieldc, target: state.field10,
      value: state.field20, dirty: state.field4, cancel: state.field34 },
    { cursor: 12, mode: 2, saved: 2, target: 44, value: 300, dirty: 1, cancel: 0 });
  });
}
