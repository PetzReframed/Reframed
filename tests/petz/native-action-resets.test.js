import { createNativeActionResets } from "/petz/native-action-resets.js";

export default async function(test, equal, assert) {
  const target = { kind: "object", id: 12 };
  const locomoteWrites = [
    ["field3d6c", 1], ["field3d5c", -2147483648], ["field3d64", 128],
    ["field3d68", 128], ["field3d60", -128], ["flag3d71", 1],
    ["flag3d70", 0], ["flag3d72", 0], ["flag3d73", 0], ["flag3d74", 0],
    ["flag3d75", 0], ["field3d80", 0], ["field3d78", 10000], ["flag3d7c", 0],
    ["flag3d7d", 0], ["field3da4", 0], ["field3da8", 0], ["field3dac", 0],
    ["field3db0", -20], ["field3cb0", 2147483647], ["flag3db4", 1],
    ["field3db8", 0], ["field3dbc", 0], ["field3dc0", 0], ["field3d84", 0],
    ["flag3d88", 0], ["field3d8c", -1], ["flag3dc4", 0], ["field3d90", 0],
    ["field3d94", 0], ["field3d98", 0], ["field3d9c", 0],
  ];
  const dockingWrites = [
    ["field3c6c", 1], ["flag3c74", 0], ["field3c78", 220], ["field3c7c", 170],
    ["field3c80", -999], ["field3c84", 0], ["field3c88", 0],
    ["field3cb0", 2147483647], ["field3c70", 2],
  ];
  const eventWrites = writes => writes.map(([key, value]) => ["write", key, value]);
  function fixture(fields = {}, references = {}) {
    const events = [];
    const refs = { 0x3dd8: null, 0x4b20: null, ...references };
    const state = {
      ...Object.fromEntries([...locomoteWrites, ...dockingWrites, ["field3cbc"], ["field3cc0"]]
        .map(([key]) => [key, 91])),
      field3e04: -2147483648,
      field3d76: 42, field3d7e: 43, field3d89: 44, field3c75: 45,
      untouched: { keep: true }, ...fields,
    };
    const actor = {
      kind: "pet", id: 1, guidHex: "a".repeat(32),
      execution: new Proxy(state, {
        get(object, key) {
          events.push(["read", key]);
          return object[key];
        },
        set(object, key, value) {
          events.push(["write", key, value]);
          object[key] = value;
          return true;
        },
      }),
    };
    const world = {
      readActionValue(pet, selector) {
        assert(pet === actor);
        events.push(["action", selector]);
        return ({ 0: -20, 3: 2147483647, 22: 220, 17: 170 })[selector];
      },
      getSmartReferenceTarget(pet, offset) {
        assert(pet === actor);
        events.push(["readReference", offset]);
        return refs[offset];
      },
      isSmartReferenceLinked(pet, offset) {
        assert(pet === actor);
        events.push(["linked", offset]);
        return true;
      },
      unlinkSmartReference(pet, offset) {
        assert(pet === actor);
        events.push(["unlink", offset]);
      },
      setSmartReferenceTarget(pet, offset, value) {
        assert(pet === actor);
        events.push(["setReference", offset, value]);
        refs[offset] = value;
      },
    };
    const api = createNativeActionResets(actor, world);
    return { actor, state, refs, world, events, api };
  }
  function throws(work, message) {
    let failure;
    try { work(); } catch (error) { failure = error; }
    assert(failure instanceof Error, `Expected error: ${message}`);
    assert(failure.message.includes(message), failure.message);
  }
  function assertPreserved(state, before, writes) {
    const modified = new Set(writes.map(([key]) => key));
    for (const key of Object.keys(before)) {
      if (!modified.has(key)) assert(state[key] === before[key], `Unexpected mutation: ${key}`);
    }
  }
  await test("native locomote reset: every typed write and dynamic read in machine order", () => {
    const { state, events, api } = fixture();
    const before = { ...state };
    equal(api.resetLocomoteVariables(), undefined);
    equal(events, [
      ["read", "field3e04"], ...eventWrites(locomoteWrites.slice(0, 6)),
      ["readReference", 0x3dd8], ...eventWrites(locomoteWrites.slice(6, 18)),
      ["action", 0], ...eventWrites(locomoteWrites.slice(18, 19)),
      ["action", 3], ...eventWrites(locomoteWrites.slice(19)),
    ]);
    for (const [key, value] of locomoteWrites) equal(state[key], value);
    assertPreserved(state, before, locomoteWrites);
  });
  await test("native docking reset: every write, signed -999 and reader ordering", () => {
    const { state, events, api } = fixture();
    const before = { ...state };
    equal(api.resetDockingVariables(), undefined);
    equal(events, [
      ...eventWrites(dockingWrites.slice(0, 2)), ["action", 22],
      ...eventWrites(dockingWrites.slice(2, 3)), ["action", 17],
      ...eventWrites(dockingWrites.slice(3, 7)), ["action", 3],
      ...eventWrites(dockingWrites.slice(7)), ["readReference", 0x4b20],
    ]);
    for (const [key, value] of dockingWrites) equal(state[key], value);
    assertPreserved(state, before, dockingWrites);
  });
  await test("native pickup reset: only two writes around live +e8(3)", () => {
    const { state, events, api } = fixture();
    const before = { ...state };
    equal(api.resetPickUpVariables(), undefined);
    equal(events, [["write", "field3cbc", 0], ["action", 3], ["write", "field3cc0", 2147483647]]);
    assertPreserved(state, before, [["field3cbc"], ["field3cc0"]]);
  });
  for (const [method, offset] of [
    ["resetLocomoteVariables", 0x3dd8],
    ["resetDockingVariables", 0x4b20],
  ]) {
    for (const selfLinked of [false, true]) {
      await test(`${method}: explicit ${selfLinked ? "self-linked" : "linked"} reference effects`, () => {
        const { refs, world, events, api } = fixture({}, { [offset]: target });
        world.isSmartReferenceLinked = (actor, node) => {
          equal(node, offset);
          assert(refs[offset] === target);
          events.push(["linked", node]);
          return !selfLinked;
        };
        if (selfLinked) delete world.unlinkSmartReference;
        api[method]();
        const start = events.findIndex(event => event[0] === "readReference");
        equal(events.slice(start, start + (selfLinked ? 3 : 4)), [
          ["readReference", offset], ["linked", offset],
          ...(!selfLinked ? [["unlink", offset]] : []), ["setReference", offset, null],
        ]);
        equal(refs[offset], null);
      });
    }
    await test(`${method}: null reference skips all intrusive readers and writes`, () => {
      const { events, world, api } = fixture();
      delete world.isSmartReferenceLinked;
      delete world.unlinkSmartReference;
      delete world.setSmartReferenceTarget;
      api[method]();
      assert(!events.some(event => event[0] === "setReference"));
    });
    await test(`${method}: reached intrusive callbacks are required and fail without clearing target`, () => {
      for (const missing of ["getSmartReferenceTarget", "isSmartReferenceLinked",
        "unlinkSmartReference", "setSmartReferenceTarget"]) {
        const { refs, world, api } = fixture({}, { [offset]: target });
        delete world[missing];
        throws(() => api[method](), missing);
        assert(refs[offset] === target);
      }
      const { refs, world, api } = fixture({}, { [offset]: target });
      world.isSmartReferenceLinked = () => 1;
      throws(() => api[method](), "boolean isSmartReferenceLinked");
      assert(refs[offset] === target);
    });
    await test(`${method}: absent or invalid reference state never means null`, () => {
      for (const invalid of [undefined, 0, false, {}]) {
        const { api } = fixture({}, { [offset]: invalid });
        throws(() => api[method](), "Goal token target");
      }
    });
  }
  await test("native resets: action observations remain live between calls and reset invocations", () => {
    const { state, world, api } = fixture();
    let serial = 0;
    world.readActionValue = (actor, selector) => {
      serial++;
      if (serial === 1) {
        equal(state.field3da8, 0);
        state.field3e04 = 77;
      }
      if (serial === 2) equal(state.field3db0, 1);
      return serial;
    };
    api.resetLocomoteVariables();
    equal(state.field3d5c, -2147483648);
    equal(state.field3db0, 1);
    equal(state.field3cb0, 2);
    api.resetLocomoteVariables();
    equal(state.field3d5c, 77);
    equal(state.field3db0, 3);
    equal(state.field3cb0, 4);
    api.resetDockingVariables();
    equal([state.field3c78, state.field3c7c, state.field3cb0], [5, 6, 7]);
    api.resetPickUpVariables();
    equal(state.field3cc0, 8);
  });
  await test("native docking reset: read reference after action callbacks, never at factory creation", () => {
    const { actor, refs, world, events, api } = fixture();
    equal(events, []);
    world.readActionValue = (pet, selector) => {
      assert(pet === actor);
      events.push(["action", selector]);
      if (selector === 3) refs[0x4b20] = target;
      return selector;
    };
    api.resetDockingVariables();
    equal(events.slice(-4), [
      ["readReference", 0x4b20], ["linked", 0x4b20],
      ["unlink", 0x4b20], ["setReference", 0x4b20, null],
    ]);
    equal(refs[0x4b20], null);
  });
  await test("native reset effects: propagate callback errors without performing later stores", () => {
    const { state, refs, world, api } = fixture({}, { 0x3dd8: target });
    world.unlinkSmartReference = () => { throw new Error("owner unlink failed"); };
    throws(() => api.resetLocomoteVariables(), "owner unlink failed");
    equal(state.flag3d71, 1);
    equal(state.flag3d70, 91);
    assert(refs[0x3dd8] === target);
    const pickup = fixture();
    pickup.world.readActionValue = () => { throw new Error("virtual read failed"); };
    throws(() => pickup.api.resetPickUpVariables(), "virtual read failed");
    equal(pickup.state.field3cbc, 0);
    equal(pickup.state.field3cc0, 91);
  });
  await test("native resets: every reached +e8 reader fails at its native boundary", () => {
    for (const [method, calls, destinations] of [
      ["resetLocomoteVariables", 2, ["field3db0", "field3cb0"]],
      ["resetDockingVariables", 3, ["field3c78", "field3c7c", "field3cb0"]],
      ["resetPickUpVariables", 1, ["field3cc0"]],
    ]) {
      const absent = fixture();
      delete absent.world.readActionValue;
      throws(() => absent.api[method](), "readActionValue");
      for (let failAt = 1; failAt <= calls; failAt++) {
        for (const invalid of [undefined, null, true, 1.5, NaN, Infinity, 2147483648, -2147483649]) {
          const { state, world, api } = fixture();
          let callsMade = 0;
          world.readActionValue = () => ++callsMade === failAt ? invalid : 123;
          throws(() => api[method](), "signed readActionValue");
          equal(callsMade, failAt);
          equal(state[destinations[failAt - 1]], 91);
        }
      }
    }
  });
  await test("native locomote reset: speed must be an explicit signed DWORD before any write", () => {
    for (const invalid of [undefined, null, false, 1.5, NaN, 2147483648, -2147483649]) {
      const { events, api } = fixture({ field3e04: invalid });
      throws(() => api.resetLocomoteVariables(), "signed field3e04");
      equal(events, [["read", "field3e04"]]);
    }
  });
  await test("native resets: descriptor and execution state validation", () => {
    for (const actor of [null, { kind: "empty" }, { kind: "object", id: 1 },
      { kind: "pet", id: 1, guidHex: "a".repeat(32) }]) {
      throws(() => createNativeActionResets(actor, {}), "pet actor");
    }
    throws(() => createNativeActionResets({ kind: "pet", id: 1, guidHex: "bad", execution: {} }, {}),
      "GUID");
  });
}
