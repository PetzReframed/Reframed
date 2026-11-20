import { createNativePlaybackContext, NATIVE_REQUESTED_FUDGER_OFFSETS } from "/petz/native-playback-context.js";
import { createNativeStackCommandStep } from "/petz/native-stack-playback.js";

export default async function(test, equal, assert) {
  const offsets = [
    0x1e0, 0x298, 0x350, 0x408, 0x4c0, 0x578, 0x630, 0x6e8,
    0x7a0, 0x858, 0x910, 0x9c8, 0xa80, 0xb38, 0xbf0, 0xca8,
    0xd60, 0xe18, 0xed0, 0xf88, 0x1040, 0x10f8, 0x11b0, 0x1268,
    0x1320, 0x13d8, 0x1490, 0x1548, 0x1600, 0x16b8, 0x1770,
    0x1828, 0x18e0, 0x1998, 0x1a50, 0x1b08, 0x1bc0, 0x1c78,
    0x1d30, 0x1de8, 0x1ea0, 0x1f58, 0x2010, 0x20c8, 0x2180,
    0x2238, 0x22f0, 0x23a8, 0x2460, 0x2518, 0x25d0, 0x2688,
    0x2740, 0x27f8, 0x28b0, 0x2968, 0x2a20, 0x2ad8, 0x2b90,
  ];
  const ids = offsets.map(offset => `0x${offset.toString(16)}`);
  const stack = (words, field88, field8c) => ({
    words, field90: words.length, field98: 0, field88, field8c,
  });
  const fixture = () => ({
    execution: { field2d64: 2, field3028: 90, field3030: 99, flag2d60: 0 },
    fudgers: Object.fromEntries(ids.map(id => [id, { field34: 0 }])),
    stackReset: {
      stackSlots: ["root", "middle", "leaf"], activeStack: "leaf",
      stacks: {
        root: stack([17], 10, -1), middle: stack([], 20, 2), leaf: stack([], 30, 3),
      },
      requestedFudgers: Array(59).fill(null),
    },
  });
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  }
  const expected = selected => ids.map((id, index) => selected.includes(index) ? id : null);

  await test("playback context: all 59 individual pointer identities and inventory", () => {
    equal(NATIVE_REQUESTED_FUDGER_OFFSETS, offsets);
    assert(Object.isFrozen(NATIVE_REQUESTED_FUDGER_OFFSETS));
    const actor = fixture(), api = createNativePlaybackContext(actor);
    const pointers = actor.stackReset.requestedFudgers, records = actor.fudgers;
    for (let type = 0; type < 59; type++) {
      pointers.fill("stale");
      equal(api.updateRequestedFudgerList(type), undefined);
      equal(pointers, expected([type]));
      assert(actor.stackReset.requestedFudgers === pointers);
    }
    assert(actor.fudgers === records);
    equal(Object.values(records).map(record => record.field34), Array(59).fill(0));
  });
  await test("playback context: pairs all and unknown nonnegative enum values", () => {
    const actor = fixture(), api = createNativePlaybackContext(actor);
    for (const [type, selection] of [
      [59, [6, 7]], [60, [8, 9]], [61, [19, 20]], [72, ids.map((_, i) => i)],
      ...Array.from({ length: 10 }, (_, i) => [62 + i, []]),
      [73, []], [255, []], [2147483647, []],
    ]) {
      actor.stackReset.requestedFudgers.fill("stale");
      api.updateRequestedFudgerList(type);
      equal(actor.stackReset.requestedFudgers, expected(selection));
    }
  });
  await test("playback context: list clears only 59 words and never dereferences selected Fudgers", () => {
    const actor = { stackReset: { requestedFudgers: Array(60).fill("stale") } };
    const api = createNativePlaybackContext(actor, new Proxy({}, {
      get() { throw new Error("Neither native helper calls world"); },
    }));
    api.updateRequestedFudgerList(72);
    equal(actor.stackReset.requestedFudgers, [...ids, "stale"]);
    actor.stackReset = { requestedFudgers: Array(59) };
    api.updateRequestedFudgerList(0);
    equal(actor.stackReset.requestedFudgers, expected([0]));
  });
  await test("playback context: negative enums report native out-of-list writes after clearing", () => {
    const actor = fixture(), api = createNativePlaybackContext(actor);
    for (const type of [-1, -59, -2147483648]) {
      actor.stackReset.requestedFudgers.fill("stale");
      throws(() => api.updateRequestedFudgerList(type), "negative FudgerType");
      equal(actor.stackReset.requestedFudgers, Array(59).fill(null));
    }
    for (const type of [undefined, null, NaN, 0.5, "0", 2147483648]) {
      throws(() => api.updateRequestedFudgerList(type), "signed i32 FudgerType");
    }
  });
  await test("playback context: missing list backing is not synthesized", () => {
    for (const actor of [null, {}, { stackReset: {} },
      { stackReset: { requestedFudgers: null } },
      { stackReset: { requestedFudgers: Array(58) } }]) {
      throws(() => createNativePlaybackContext(actor).updateRequestedFudgerList(72),
        actor?.stackReset ? "requestedFudgers" : "actor.stackReset");
    }
  });
  await test("playback context: pop mutates live depth identity and saved fields but no cursor state", () => {
    const actor = fixture(), api = createNativePlaybackContext(actor);
    const records = actor.stackReset, slots = records.stackSlots, stacks = records.stacks;
    stacks.middle.field84 = 7;
    stacks.middle.savedPositions = [123];
    const before = JSON.stringify(stacks);
    equal(api.popStackList(), undefined);
    equal([actor.execution.field2d64, records.activeStack,
      actor.execution.field3028, actor.execution.field3030], [1, "middle", 20, 2]);
    api.popStackList();
    equal([actor.execution.field2d64, records.activeStack,
      actor.execution.field3028, actor.execution.field3030], [0, "root", 10, -1]);
    equal(JSON.stringify(stacks), before);
    assert(records.stackSlots === slots && records.stacks === stacks);
    actor.execution = { field2d64: 1 };
    records.stacks.root.field88 = -2147483648;
    records.stacks.root.field8c = 2147483647;
    api.popStackList();
    equal(actor.execution, { field2d64: 0, field3028: -2147483648, field3030: 2147483647 });
    for (const id of [0, ""]) {
      actor.execution.field2d64 = 1;
      records.stackSlots[0] = id;
      records.stacks[id] = records.stacks.root;
      api.popStackList();
      equal(records.activeStack, id);
      equal(actor.execution.field3028, -2147483648);
    }
  });
  await test("playback context: machine-order pointer capture and sequential field restoration", () => {
    const actor = fixture(), state = actor.execution, events = [];
    state.field2d64 = 1;
    const records = actor.stackReset, root = records.stacks.root;
    let depth = 1, active = "leaf", restored;
    Object.defineProperty(state, "field2d64", {
      get: () => depth, set(value) { events.push(["depth", value]); depth = value; },
    });
    Object.defineProperty(records, "activeStack", {
      get() { events.push(["read-active", active]); return active; },
      set(value) { events.push(["active", value]); active = value; },
    });
    Object.defineProperty(root, "field88", {
      get() { events.push(["read88"]); return 71; },
    });
    Object.defineProperty(state, "field3028", {
      get: () => restored,
      set(value) { events.push(["restore3028", value]); restored = value; active = "leaf"; },
    });
    Object.defineProperty(root, "field8c", {
      get() { events.push(["read8c", restored]); return 72; },
    });
    createNativePlaybackContext(actor).popStackList();
    equal(events, [["depth", 0], ["active", "root"], ["read-active", "root"],
      ["read88"], ["restore3028", 71], ["read8c", 71]]);
    equal(state.field3030, 72);
  });
  await test("playback context: missing stack data null and underflow retain preceding native writes", () => {
    for (const value of [null, "missing"]) {
      const actor = fixture();
      actor.stackReset.stackSlots[1] = value;
      throws(() => createNativePlaybackContext(actor).popStackList(),
        value === null ? "non-null selected stack" : "stack missing");
      equal(actor.execution.field2d64, 1);
      equal(actor.stackReset.activeStack, value);
      equal([actor.execution.field3028, actor.execution.field3030], [90, 99]);
    }
    for (const depth of [0, -1, -2147483648, 8]) {
      const actor = fixture();
      actor.execution.field2d64 = depth;
      throws(() => createNativePlaybackContext(actor).popStackList(), "backed stack slot");
      equal(actor.execution.field2d64, (depth - 1) | 0);
      equal(actor.stackReset.activeStack, "leaf");
    }
    for (const field of ["field88", "field8c"]) {
      const actor = fixture();
      delete actor.stackReset.stacks.middle[field];
      throws(() => createNativePlaybackContext(actor).popStackList(), `stack.${field}`);
      equal(actor.execution.field2d64, 1);
      equal(actor.stackReset.activeStack, "middle");
      equal(actor.execution.field3028, field === "field88" ? 90 : 20);
      equal(actor.execution.field3030, 99);
    }
    const actor = fixture();
    delete actor.stackReset.stackSlots[1];
    throws(() => createNativePlaybackContext(actor).popStackList(), "stackSlots[1]");
    equal(actor.execution.field2d64, 1);
    equal(actor.stackReset.activeStack, "leaf");
    delete actor.stackReset.stackSlots;
    actor.execution.field2d64 = 2;
    throws(() => createNativePlaybackContext(actor).popStackList(), "requires stackSlots");
    equal(actor.execution.field2d64, 1);
    delete actor.execution;
    throws(() => createNativePlaybackContext(actor).popStackList(), "actor.execution");
    actor.execution = {};
    throws(() => createNativePlaybackContext(actor).popStackList(), "signed i32 field2d64");
    actor.execution.field2d64 = 1;
    delete actor.stackReset;
    throws(() => createNativePlaybackContext(actor).popStackList(), "actor.stackReset");
    equal(actor.execution.field2d64, 0);
  });
  await test("playback context: existing command core unwinds nested empty stacks and cancels requested channels", () => {
    const actor = fixture(), api = createNativePlaybackContext(actor), events = [];
    actor.stackReset.stacks.root.words = [0x4000000b, 72, 17];
    actor.stackReset.stacks.root.field90 = 3;
    const world = {
      restoreStackPlayback(a) {
        assert(a === actor);
        api.popStackList();
        events.push([a.execution.field2d64, a.stackReset.activeStack,
          a.execution.field3028, a.execution.field3030]);
      },
      updateRequestedFudgerList(a, type) {
        assert(a === actor);
        api.updateRequestedFudgerList(type);
      },
    };
    equal(createNativeStackCommandStep(actor, world).stepCommands(),
      { kind: "frame", frame: 17, continuation: 0x484a86 });
    equal(events, [[1, "middle", 20, 2], [0, "root", 10, -1]]);
    equal(actor.stackReset.stacks.root.field98, 3);
    equal(actor.stackReset.requestedFudgers, ids);
    equal(Object.values(actor.fudgers).map(record => record.field34), Array(59).fill(1));
  });
  await test("playback context: selecting missing Fudgers fails only on the command core dereference", () => {
    const actor = fixture(), api = createNativePlaybackContext(actor);
    actor.execution.field2d64 = 0;
    actor.stackReset.activeStack = "root";
    actor.stackReset.stacks.root = stack([0x4000000b, 0], 10, -1);
    delete actor.fudgers["0x1e0"];
    throws(() => createNativeStackCommandStep(actor, {
      updateRequestedFudgerList(a, type) { api.updateRequestedFudgerList(type); },
    }).stepCommands(), "fudger 0x1e0");
    equal(actor.stackReset.requestedFudgers, expected([0]));
    equal(actor.stackReset.stacks.root.field98, 2);
  });
  await test("playback context: caller isolation comes from probe cloning not native helpers", () => {
    const caller = fixture(), before = JSON.stringify(caller);
    const clone = structuredClone(caller), api = createNativePlaybackContext(clone);
    api.popStackList();
    api.updateRequestedFudgerList(59);
    equal(JSON.stringify(caller), before);
    equal(clone.execution.field2d64, 1);
    equal(clone.stackReset.requestedFudgers, expected([6, 7]));
    createNativePlaybackContext(caller).popStackList();
    assert(JSON.stringify(caller) !== before);
  });
}
