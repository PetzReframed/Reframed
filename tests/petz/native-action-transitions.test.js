import { createNativeActionTransitions } from "/petz/native-action-transitions.js";

export default async function(test, equal, assert) {
  function fixture(count = 7) {
    const actor = {
      execution: {
        field3016: count, field3022: 0, field3028: 0, field301e: -2,
        field301a: -3, flag3015: 0, field33a4: 100, field33ec: count, field33f0: 0,
      },
      stackReset: {
        normalActions: [{ field8: -101, fieldc: -102 }], specialActions: [],
        neutralGraph: {
          normalWords: Array(count * count).fill(0),
          normalToSpecialWords: [], specialWords: [],
        },
      },
    };
    const pushes = [];
    const world = {
      virtualPushStoredAction(owner, id, selector, flags) {
        assert(owner === actor);
        pushes.push([id, selector, flags]);
        actor.execution.field3028 = actor.stackReset.normalActions[id].fieldc;
        return false;
      },
    };
    const api = createNativeActionTransitions(actor, world);
    const connect = (from, to, id) => {
      actor.stackReset.neutralGraph.normalWords[from * count + to] = id;
      actor.stackReset.normalActions[id] = { field8: from, fieldc: to };
    };
    const chain = length => {
      for (let i = 0; i < length; i++) connect(i, i + 1, i + 1);
    };
    return { actor, world, api, pushes, connect, chain };
  }
  const buffer = () => [-1, -1, -1, -1, -1];
  function throws(work, part) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${part}`);
    assert(error.message.includes(part), error.message);
  }
  await test("native transitions: direct only reads its cell twice and writes one word", () => {
    const { actor, api } = fixture(2);
    delete actor.execution.field3016;
    delete actor.execution.field3022;
    delete actor.execution.field33a4;
    delete actor.execution.field33f0;
    delete actor.stackReset.normalActions;
    delete actor.stackReset.neutralGraph.specialWords;
    const graph = actor.stackReset.neutralGraph.normalWords;
    let reads = 0;
    Object.defineProperty(graph, 1, { get: () => ++reads === 1 ? 12 : -2147483648 });
    const output = [9, 8, 7, 6, 5];
    equal(api.buildTransition(output, 0, 1), true);
    equal(output, [-2147483648, 8, 7, 6, 5]);
    equal(reads, 2);
  });
  for (const length of [2, 3, 4, 5]) {
    await test(`native transitions: ${length}-action path preserves fixed output tail`, () => {
      const { api, chain } = fixture();
      chain(length);
      const output = [99, 98, 97, 96, 95];
      equal(api.buildTransition(output, 0, length), true);
      equal(output, [1, 2, 3, 4, 5].slice(0, length).concat([99, 98, 97, 96, 95].slice(length)));
    });
  }
  await test("native transitions: exhaustion preserves outputs; wrapper returns true without queueing", () => {
    const { actor, world, api, pushes } = fixture(2);
    const output = [11, 12, 13, 14, 15];
    equal(api.buildTransition(output, 0, 1), false);
    equal(output, [11, 12, 13, 14, 15]);
    const before = JSON.stringify(actor.execution);
    let reads = 0;
    Object.defineProperty(actor.execution, "field3028", {enumerable:true, get(){reads++; return 0;}});
    delete world.virtualPushStoredAction;
    equal(api.pushTransitionToNeutralPos(1), true);
    equal(reads, 2); // entry capture and native diagnostic argument reload
    equal(JSON.stringify(actor.execution), before);
    equal(pushes, []);
  });
  await test("native transitions: direct zero differs from negative nonzero success", () => {
    const { actor, api, pushes } = fixture(2);
    actor.stackReset.neutralGraph.normalWords[1] = -1;
    equal(api.buildTransition(buffer(), 0, 1), true);
    equal(api.pushTransitionToNeutralPos(1), true);
    equal(pushes, []);
  });
  await test("native transitions: signed candidate counts are loaded once in machine order", () => {
    const { actor, api } = fixture(2);
    const events = [];
    Object.defineProperty(actor.execution, "field3022", {
      get() { events.push("3022"); return -2147483648; },
    });
    Object.defineProperty(actor.execution, "field3016", {
      get() { events.push("3016"); return -1; },
    });
    equal(api.buildTransition(buffer(), 0, 1), false);
    equal(events, ["3022", "3016"]);
  });
  await test("native transitions: three-hop middle zero is an action record, not absent edge", () => {
    const { actor, api, connect } = fixture(4);
    connect(0, 1, 1); connect(2, 3, 2);
    actor.stackReset.normalActions[0] = { field8: 1, fieldc: 2 };
    const output = buffer();
    equal(api.buildTransition(output, 0, 3), true);
    equal(output, [1, 0, 2, -1, -1]);
  });
  await test("native transitions: shortest compatible path wins, then native ascending order", () => {
    const { actor, api, connect } = fixture(6);
    connect(0, 1, 1); connect(1, 5, 2);
    connect(0, 2, 3); connect(2, 5, 4);
    const output = buffer();
    equal(api.buildTransition(output, 0, 5), true);
    equal(output, [1, 2, -1, -1, -1]);
    actor.stackReset.normalActions[1].fieldc = -200;
    equal(api.buildTransition(output, 0, 5), true);
    equal(output, [3, 4, -1, -1, -1]);
    connect(0, 5, 5);
    equal(api.buildTransition(output, 0, 5), true);
    equal(output, [5, 4, -1, -1, -1]);
  });
  await test("native transitions: four-hop tie order is first, last, then interior", () => {
    const { api, connect } = fixture(8);
    connect(0, 1, 1);
    connect(1, 2, 2); connect(2, 5, 3); connect(5, 7, 4);
    connect(1, 3, 5); connect(3, 4, 6); connect(4, 7, 7);
    const output = buffer();
    equal(api.buildTransition(output, 0, 7), true);
    equal(output, [1, 5, 6, 7, -1]);
  });
  for (const length of [2, 3, 4, 5]) {
    await test(`native transitions: ${length}-hop metadata loads follow x86 operand order`, () => {
      const { actor, api, chain } = fixture(6);
      chain(length);
      const reads = [];
      actor.stackReset.normalActions = actor.stackReset.normalActions.map((record, id) =>
        new Proxy(record, {
          get(object, key) { reads.push([id, key]); return object[key]; },
        }));
      equal(api.buildTransition(buffer(), 0, length), true);
      const expected = length === 2 ? [[2, "field8"], [1, "fieldc"]]
        : length === 3 ? [[2, "field8"], [1, "fieldc"], [3, "field8"], [2, "fieldc"]]
        : length === 4 ? [[1, "fieldc"], [2, "field8"], [2, "fieldc"], [3, "field8"],
          [4, "field8"], [3, "fieldc"]]
        : [[2, "field8"], [1, "fieldc"], [2, "fieldc"], [3, "field8"],
          [3, "fieldc"], [4, "field8"], [4, "fieldc"], [5, "field8"]];
      equal(reads.slice(-expected.length), expected);
    });
  }
  await test("native transitions: output stores are immediate, subsequent edge reads are live", () => {
    const { actor, api, chain } = fixture(4);
    chain(3);
    const values = buffer();
    const output = new Proxy(values, {
      set(object, key, value) {
        object[key] = value;
        if (key === "0") actor.stackReset.neutralGraph.normalWords[1 * 4 + 2] = -77;
        if (key === "1") actor.stackReset.neutralGraph.normalWords[2 * 4 + 3] = 0;
        return true;
      },
    });
    equal(api.buildTransition(output, 0, 3), true);
    equal(values, [1, -77, 0, -1, -1]);
  });
  await test("native transitions: captured action pointers survive live table replacement", () => {
    const { actor, api, chain } = fixture(3);
    chain(2);
    const old = actor.stackReset.normalActions, graph = actor.stackReset.neutralGraph.normalWords;
    let reads = 0;
    Object.defineProperty(graph, 5, {
      get() {
        if (++reads === 2) actor.stackReset.normalActions = [old[0], {}, old[2]];
        return 2;
      },
    });
    const output = buffer();
    equal(api.buildTransition(output, 0, 2), true);
    equal(output, [1, 2, -1, -1, -1]);
    assert(actor.stackReset.normalActions !== old);
  });
  await test("native transitions: fifth-hop inline pair shares dimension, output lookups reload it", () => {
    const { actor, api, chain } = fixture(6);
    chain(5);
    const reads = [];
    Object.defineProperty(actor.execution, "field33ec", {
      get() { reads.push("dimension"); return 6; },
    });
    actor.stackReset.neutralGraph.normalWords = new Proxy(actor.stackReset.neutralGraph.normalWords, {
      get(object, key) {
        if (/^\d+$/.test(String(key))) reads.push(Number(key));
        return object[key];
      },
    });
    equal(api.buildTransition(buffer(), 0, 5), true);
    equal(reads.slice(-13), [
      "dimension", 22, 29,
      "dimension", 1, "dimension", 8, "dimension", 15, "dimension", 22, "dimension", 29,
    ]);
  });
  await test("native transitions: downloaded graph quadrants, candidate jump, special actions", () => {
    const { actor, api } = fixture(2);
    Object.assign(actor.execution, { field3022: 2, field33f0: 2 });
    Object.assign(actor.stackReset.neutralGraph, {
      normalToSpecialWords: [100000, 0, 0, 0],
      specialWords: [0, 0, 0, 100001, 0, 100002, 0, 0],
    });
    actor.stackReset.specialActions = [
      { field8: 0, fieldc: 20000 },
      { field8: 20000, fieldc: 20001 },
      { field8: 20001, fieldc: 1 },
    ];
    const output = buffer();
    equal(api.buildTransition(output, 0, 1), true);
    equal(output, [100000, 100001, 100002, -1, -1]);
    equal(api.buildTransition(buffer(), 20000, 20001), true);
    equal(api.buildTransition(buffer(), 20001, 1), true);
  });
  await test("native transitions: suppression branches short-read missing graph and sentinel fields", () => {
    const cases = [
      [{ field3028: 3 }, 3, 3],
      [{ field3028: 3, flag3015: 255 }, 4, 3],
      [{ field3028: 3, flag3015: 0, field301e: 4 }, 4, 3],
      [{ field3028: 3, flag3015: 0, field301e: 3 }, 4, 3],
      [{ field3028: 3, flag3015: 0, field301e: -2, field301a: 4 }, 4, 4],
      [{ field3028: 3, flag3015: 0, field301e: -2, field301a: 3 }, 4, 3],
    ];
    for (const [execution, target, expected] of cases) {
      const actor = { execution };
      equal(createNativeActionTransitions(actor, {}).pushTransitionToNeutralPos(target), false);
      equal(actor.execution.field3028, expected);
    }
  });
  await test("native transitions: five pushes keep local sequence despite live callback mutations", () => {
    const { actor, world, api, chain, pushes } = fixture(6);
    chain(5);
    actor.self = actor;
    world.virtualPushStoredAction = (owner, id, selector, flags) => {
      assert(owner === actor && owner.self === owner);
      pushes.push([id, selector, flags]);
      actor.execution.field3028 = 99;
      actor.execution.flag3015 = 1;
      actor.stackReset.neutralGraph = null;
      world.virtualPushStoredAction = (pet, next, selected, bits) => {
        assert(pet === actor);
        pushes.push([next, selected, bits]);
        return false;
      };
      return false;
    };
    equal(api.pushTransitionToNeutralPos(5), true);
    equal(pushes, [1, 2, 3, 4, 5].map(id => [id, -1, 0]));
    equal(actor.execution.field3028, 99);
    equal(api.pushTransitionToNeutralPos(5), false);
    equal(pushes.length, 5);
  });
  await test("native transitions: push action reads only start and resolves tables on every call", () => {
    const { actor, api, connect, pushes } = fixture(3);
    connect(0, 1, 1);
    actor.stackReset.normalActions[2] = { field8: 1 };
    equal(api.pushTransitionToAction(2), true);
    equal(pushes, [[1, -1, 0]]);
    actor.stackReset.specialActions = [{ field8: -3 }];
    equal(api.pushTransitionToAction(100000), false);
    equal(actor.execution.field3028, -3);
    actor.stackReset.specialActions = [{ field8: -2 }];
    equal(api.pushTransitionToAction(100000), false);
    equal(actor.execution.field3028, -3);
  });
  await test("native transitions: physical bounds fail only on reached reads, never preflight graph", () => {
    const { actor, api } = fixture(2);
    actor.stackReset.neutralGraph.normalWords = [0, 7];
    equal(api.buildTransition(buffer(), 0, 1), true);
    throws(() => api.buildTransition(buffer(), 1, 1), "physical bounds");
    throws(() => api.buildTransition(buffer(), -1, 0), "physical bounds");
    throws(() => api.pushTransitionToAction(-1), "physical bounds");
    throws(() => api.pushTransitionToAction(100001), "physical bounds");
    throws(() => api.buildTransition([0], 0, 1), "five-output");
    actor.stackReset.neutralGraph.normalWords[1] = 2147483648;
    throws(() => api.buildTransition(buffer(), 0, 1), "signed");
    actor.stackReset.neutralGraph.normalWords[1] = undefined;
    throws(() => api.buildTransition(buffer(), 0, 1), "signed");
  });
  await test("native transitions: missing and async push callbacks fail after native preparation", () => {
    const { actor, world, api, connect } = fixture(2);
    connect(0, 1, 1);
    delete world.virtualPushStoredAction;
    throws(() => api.pushTransitionToNeutralPos(1), "require virtualPushStoredAction");
    world.virtualPushStoredAction = () => Promise.resolve();
    throws(() => api.pushTransitionToNeutralPos(1), "synchronous");
    equal(actor.execution.field3028, 0);
  });
  await test("native transitions: each virtual dispatch loads its callback once", () => {
    const { world, api, chain } = fixture(3);
    chain(2);
    const called = [];
    let loads = 0;
    Object.defineProperty(world, "virtualPushStoredAction", {
      get() {
        const load = ++loads;
        return function(owner, id, selector, flags) {
          assert(this === world);
          called.push([load, id, selector, flags]);
        };
      },
    });
    equal(api.pushTransitionToNeutralPos(2), true);
    equal(called, [[1, 1, -1, 0], [2, 2, -1, 0]]);
    equal(loads, 2);
  });
}
