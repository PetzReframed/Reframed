import { createNativePetState, NATIVE_PET_STATE_TRANSITION_LIMIT } from "/petz/native-pet-state.js";

export default async function(test, equal, assert) {
  const historyKeys = Array.from({ length: 10 }, (_, i) => `field${(0xc + i * 4).toString(16)}`);
  const snapshot = value => JSON.parse(JSON.stringify(value));
  function fixture(fields = {}, machineFields = {}) {
    const actor = { kind: "pet", id: 1, guidHex: "a".repeat(32),
      execution: { field31fc: 0, field3200: 0, ...fields },
      stateMachine: { field4: 40, field8: 41, ...Object.fromEntries(historyKeys.map((key, i) => [key, i + 10])),
        field34: 99, field38: 0, field3c: 0, flag40: 0, flag41: 0, ...machineFields } };
    const events = [], references = { 0x3358: null };
    const world = {
      petStateMachineNewState(pet, state) {
        assert(pet === actor); events.push(["virtual", state]); api.baseNewState(state);
      },
      dispatchPetState(pet, machine, enter, exit) {
        assert(pet === actor && machine === actor.stateMachine);
        events.push(["dispatch", enter, exit, snapshot(machine)]);
      },
      nextMilliseconds() { events.push(["clock"]); return 1700; },
      unlockStateMemory(pet, handle) { assert(pet === actor); events.push(["unlock", handle]); },
      getSmartReferenceTarget(pet, offset) {
        assert(pet === actor); events.push(["reference", offset]); return references[offset];
      },
      isSmartReferenceLinked(pet, offset) {
        assert(pet === actor); events.push(["linked", offset]); return true;
      },
      unlinkSmartReference(pet, offset) { assert(pet === actor); events.push(["unlink", offset]); },
      setSmartReferenceTarget(pet, offset, target) {
        assert(pet === actor); events.push(["setReference", offset, target]); references[offset] = target;
      },
      setupStateAlignment(pet, offset, target) {
        assert(pet === actor); events.push(["setupAlign", offset, target]);
      },
      startStateAlignment(pet, offset, steps) {
        assert(pet === actor); events.push(["startAlign", offset, steps]);
      },
    };
    const api = createNativePetState(actor, world);
    return { actor, machine: actor.stateMachine, events, world, references, api };
  }
  function throws(work, text) {
    let error;
    try { work(); } catch (failure) { error = failure; }
    assert(error instanceof Error, `Expected failure: ${text}`);
    assert(error.message.includes(text), error.message);
  }
  await test("native state: normal exit/history/clock/entry order and exact stores", () => {
    const { actor, machine, world, events, api } = fixture();
    const writes = [];
    actor.stateMachine = new Proxy(machine, {
      set(object, key, value) { writes.push([key, value]); object[key] = value; return true; },
    });
    const before = snapshot(machine);
    equal(api.baseNewState(-2147483648), undefined);
    equal(events.map(event => event.slice(0, event[0] === "dispatch" ? 3 : 1)),
      [["dispatch", 0, 1], ["clock"], ["dispatch", 1, 0]]);
    const exit = events[0][3], entry = events[2][3];
    equal(exit, { ...before, field8: -2147483648, flag41: 1 });
    equal(entry.field4, -2147483648); equal(entry.field34, 100);
    equal(entry.flag40, 1); equal(entry.flag41, 0);
    equal(historyKeys.map(key => machine[key]), [-2147483648, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    equal(writes, [["flag41", 1], ["field8", -2147483648], ["flag41", 0],
      ...historyKeys.slice(1).reverse().map((key, i) => [key, 18 - i]),
      ["fieldc", -2147483648], ["field34", 100], ["field4", -2147483648],
      ["flag40", 1], ["flag40", 0]]);
    equal(machine.flag40, 0); equal(machine.field38, 0);
    assert(typeof world.nextMilliseconds === "function");
  });
  await test("native state: already entering takes alternate branch without clock", () => {
    const { machine, events, world, api } = fixture({}, { flag40: 255 });
    delete world.nextMilliseconds;
    api.baseNewState(7);
    equal(events.map(event => event.slice(0, 3)), [["dispatch", 0, 1], ["dispatch", 1, 0]]);
    equal(events[0][3].flag40, 0);
    equal(events[1][3].field34, 99);
    equal(machine.field34, 99); equal(machine.flag40, 0);
  });
  await test("native state: unlocks both resources in order and reads second live including zero", () => {
    const { machine, world, events, api } = fixture({}, { field38: 0xffffffff, field3c: 71 });
    world.unlockStateMemory = (actor, handle) => {
      events.push(["unlock", handle]);
      if (handle === 0xffffffff) { machine.field3c = 0; machine.flag40 = 1; }
    };
    delete world.nextMilliseconds;
    api.baseNewState(3);
    equal(events.slice(0, 2), [["unlock", 0xffffffff], ["unlock", 0]]);
    equal(machine.field38, 0xffffffff); equal(machine.field34, 99);
  });
  await test("native state: null first resource skips second input and unlock callback", () => {
    const { machine, world, api } = fixture();
    delete machine.field3c; delete world.unlockStateMemory;
    api.baseNewState(3);
    assert(!Object.hasOwn(machine, "field3c"));
  });
  await test("native state: exit mutation feeds history and entry observes requested state", () => {
    const { machine, world, api } = fixture();
    world.dispatchPetState = (actor, record, enter) => {
      if (!enter) { record.fieldc = -1; record.field2c = 2147483647; record.field8 = 25; }
      else { equal(record.field10, -1); equal(record.field30, 2147483647); equal(record.field4, 6); }
    };
    api.baseNewState(6);
    equal(machine.field8, 25); equal(machine.fieldc, 6);
  });
  await test("native state: clock mutation is observed before tick/current/entry stores", () => {
    const { machine, world, api } = fixture();
    world.nextMilliseconds = () => {
      equal(machine.fieldc, 4); equal(machine.field4, 40);
      machine.flag41 = 255; return 0xffffffff;
    };
    world.dispatchPetState = (actor, record, enter, exit) => {
      if (enter) { equal(exit, 255); equal(record.field34, 252645135); }
    };
    api.baseNewState(4); equal(machine.flag41, 255);
  });
  for (const requested of [9, 10, 17, 34]) {
    await test(`native pet new state: excluded ${requested} dispatches but never reads cleanup fields`, () => {
      const { actor, world, events, api } = fixture();
      actor.execution = {};
      world.petStateMachineNewState = (pet, state) => events.push(["virtual", state]);
      delete world.getSmartReferenceTarget;
      api.newState(requested);
      equal(events, [["virtual", requested]]);
    });
  }
  await test("native pet new state: virtual dispatch precedes live tilt/roll guard", () => {
    const { actor, world, events, api } = fixture();
    world.petStateMachineNewState = () => {
      events.push(["virtual"]); actor.execution.field31fc = -2147483648;
    };
    api.newState(-1);
    equal(events, [["virtual"], ["reference", 0x3358],
      ["setupAlign", 0x350, 0], ["startAlign", 0x350, 5]]);
    equal(actor.execution.field31fc, -2147483648);
  });
  await test("native pet new state: no tilt/roll skips reference and alignment callbacks", () => {
    const { world, events, api } = fixture();
    world.petStateMachineNewState = () => {};
    delete world.getSmartReferenceTarget;
    api.newState(0);
    equal(events, []);
  });
  for (const linked of [false, true]) {
    await test(`native pet new state: reference ${linked ? "detached" : "self-linked"} before both alignments`, () => {
      const { references, world, events, api } = fixture({ field31fc: -1, field3200: 2147483647 });
      references[0x3358] = { kind: "object", id: 4 };
      world.petStateMachineNewState = () => {};
      world.isSmartReferenceLinked = () => linked;
      if (!linked) delete world.unlinkSmartReference;
      api.newState(1);
      equal(events, [["reference", 0x3358], ...(linked ? [["unlink", 0x3358]] : []),
        ["setReference", 0x3358, null], ["setupAlign", 0x350, 0], ["startAlign", 0x350, 5],
        ["setupAlign", 0x298, 0], ["startAlign", 0x298, 5]]);
      equal(references[0x3358], null);
    });
  }
  await test("native pet new state: reference and first alignment mutations affect later guards", () => {
    const { actor, references, world, events, api } = fixture({ field31fc: 1, field3200: 1 });
    references[0x3358] = { kind: "object", id: 4 };
    world.petStateMachineNewState = () => {};
    world.unlinkSmartReference = () => { actor.execution.field3200 = 0; };
    world.startStateAlignment = (pet, offset, steps) => {
      events.push(["startAlign", offset, steps]); actor.execution.field3200 = -2;
    };
    api.newState(0);
    equal(events.slice(-4), [["setupAlign", 0x350, 0], ["startAlign", 0x350, 5],
      ["setupAlign", 0x298, 0], ["startAlign", 0x298, 5]]);
  });
  await test("native pet new state: null references require no intrusive callbacks", () => {
    const { world, api } = fixture({ field31fc: 0, field3200: 1 });
    delete world.isSmartReferenceLinked; delete world.unlinkSmartReference; delete world.setSmartReferenceTarget;
    api.newState(1);
  });
  await test("native state: entry reentrancy retains tick and callback mutations, without fake scheduling", () => {
    const { machine, world, api } = fixture();
    const calls = [];
    let nested = false;
    world.dispatchPetState = (actor, record, enter, exit) => {
      calls.push([record.field4, record.field8, enter, exit, record.flag40]);
      if (enter && !nested) { nested = true; api.baseNewState(8); }
    };
    api.baseNewState(7);
    equal(calls, [[40, 7, 0, 1, 0], [7, 7, 1, 0, 1],
      [7, 8, 0, 1, 0], [8, 8, 1, 0, 1]]);
    equal(machine.field4, 8); equal(machine.field8, 8); equal(machine.field34, 100);
    equal(historyKeys.slice(0, 3).map(key => machine[key]), [8, 7, 10]);
  });
  await test("native state: exit reentrancy runs nested normal transition then restores outer requested state", () => {
    const { machine, world, events, api } = fixture();
    let nested = false;
    world.dispatchPetState = (actor, record, enter) => {
      if (!enter && !nested) { nested = true; api.baseNewState(8); }
    };
    api.baseNewState(7);
    equal(events, [["clock"], ["clock"]]);
    equal(machine.field4, 7); equal(machine.field8, 8);
    equal(historyKeys.slice(0, 3).map(key => machine[key]), [7, 8, 10]);
  });
  await test("native state: recursive callbacks share finite budget and later calls recover", () => {
    const { world, api } = fixture();
    let calls = 0;
    world.petStateMachineNewState = () => { calls++; api.newState(9); };
    throws(() => api.newState(9), "budget exceeded");
    equal(calls, NATIVE_PET_STATE_TRANSITION_LIMIT);
    world.petStateMachineNewState = () => {};
    api.newState(9);
    calls = 0;
    world.dispatchPetState = () => { calls++; api.baseNewState(1); };
    throws(() => api.baseNewState(1), "budget exceeded");
    equal(calls, NATIVE_PET_STATE_TRANSITION_LIMIT);
  });
  await test("native state: missing reached callbacks fail explicitly", () => {
    for (const missing of ["petStateMachineNewState", "dispatchPetState", "nextMilliseconds",
      "unlockStateMemory", "getSmartReferenceTarget", "isSmartReferenceLinked",
      "unlinkSmartReference", "setSmartReferenceTarget", "setupStateAlignment", "startStateAlignment"]) {
      const { world, references, api } = fixture({ field31fc: 1 }, { field38: 1 });
      references[0x3358] = { kind: "object", id: 4 };
      delete world[missing];
      throws(() => api.newState(0), missing);
    }
  });
  await test("native state: asynchronous downstream effects are not accepted as completed", () => {
    for (const name of ["petStateMachineNewState", "dispatchPetState", "nextMilliseconds",
      "unlockStateMemory", "getSmartReferenceTarget", "isSmartReferenceLinked",
      "unlinkSmartReference", "setSmartReferenceTarget", "setupStateAlignment", "startStateAlignment"]) {
      const { world, references, api } = fixture({ field31fc: 1 }, { field38: 1 });
      references[0x3358] = { kind: "object", id: 4 };
      world[name] = () => Promise.resolve();
      throws(() => api.newState(0), `synchronous ${name}`);
    }
  });
  await test("native state: validates signed state and reached scalar widths", () => {
    for (const invalid of [undefined, null, true, 1.5, NaN, Infinity, -2147483649, 2147483648]) {
      const { api } = fixture();
      throws(() => api.newState(invalid), "signed state");
      throws(() => api.baseNewState(invalid), "signed state");
      for (const field of ["field31fc", "field3200"]) {
        const f = fixture({ [field]: invalid });
        throws(() => f.api.newState(0), `signed ${field}`);
      }
      const f = fixture({}, { field2c: invalid });
      throws(() => f.api.baseNewState(0), "stateMachine.field2c");
    }
    fixture().api.newState(2147483647);
  });
  await test("native state: validates reached unsigned resources, bytes, clock and explicit machine", () => {
    for (const invalid of [undefined, null, true, -1, 1.5, 0x100000000]) {
      for (const field of ["field38", "field3c", "flag40"]) {
        const { api } = fixture({}, { field38: 1, [field]: invalid });
        throws(() => api.baseNewState(0), `stateMachine.${field}`);
      }
      const { world, api } = fixture();
      world.nextMilliseconds = () => invalid;
      throws(() => api.baseNewState(0), "milliseconds");
    }
    const { api } = fixture({}, { flag40: 256 });
    throws(() => api.baseNewState(0), "flag40");
    for (const invalid of [undefined, null, [], 1]) {
      const f = fixture(); f.actor.stateMachine = invalid;
      throws(() => f.api.baseNewState(0), "stateMachine record");
    }
  });
  await test("native state: live flag41 validation and untouched inputs stay lazy", () => {
    const { machine, world, api } = fixture();
    delete machine.flag41; delete machine.field4; delete machine.field8;
    delete machine.field30; delete machine.field34;
    api.baseNewState(2);
    world.nextMilliseconds = () => { machine.flag41 = 256; return 0; };
    throws(() => api.baseNewState(3), "flag41");
  });
  await test("native state: invalid smart reference and linked observations never become defaults", () => {
    for (const invalid of [undefined, 0, false, {}]) {
      const { references, api } = fixture({ field31fc: 1 });
      references[0x3358] = invalid;
      throws(() => api.newState(1), "Goal token target");
    }
    const { references, world, api } = fixture({ field31fc: 1 });
    references[0x3358] = { kind: "object", id: 4 };
    world.isSmartReferenceLinked = () => 1;
    throws(() => api.newState(1), "boolean isSmartReferenceLinked");
    assert(references[0x3358] !== null);
  });
  await test("native state: callback failure preserves completed native stores without invented rollback", () => {
    const { machine, world, api } = fixture({}, { flag40: 1 });
    world.dispatchPetState = () => { throw new Error("downstream failure"); };
    throws(() => api.baseNewState(18), "downstream failure");
    equal(machine.flag40, 0); equal(machine.flag41, 1); equal(machine.field8, 18);
    equal(machine.field4, 40);
  });
}
