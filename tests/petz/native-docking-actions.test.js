import { createNativeDockingActions } from "/petz/native-docking-actions.js";

export default async function(test, equal, assert) {
  const object = id => ({ kind: "object", id });
  function fixture() {
    const old = object(1), target = object(2), untouched = {};
    const actor = { kind: "pet", id: 3, guidHex: "1".repeat(32), execution: {
      field3c7c: 73, field302c: 8,
      field4b14: 14, field4b18: 18, field4b24: 24, field4b28: 28,
      field3c88: 19, flag3c84: 1, untouched,
    } };
    const events = [], linked = new Map([[0x4b10, true], [0x4b20, true]]);
    const references = new Map([[0x4b10, old], [0x4b20, old]]);
    const record = (name, args) => {
      assert(args[0] === actor, `${name} actor argument`);
      events.push({ name, args: args.slice(1), first: references.get(0x4b10),
        second: references.get(0x4b20), index: actor.execution?.field3c7c });
    };
    const world = {
      getSmartReferenceTarget(...args) { record("get", args); return references.get(args[1]); },
      setSmartReferenceTarget(...args) { record("set", args); references.set(args[1], args[2]); },
      isSmartReferenceLinked(...args) { record("linked", args); return linked.get(args[1]); },
      unlinkSmartReference(...args) { record("unlink", args); },
      attachSmartReference(...args) { record("attach", args); },
      setAction(...args) { record("action", args); },
      newState(...args) { record("state", args); },
    };
    return { actor, old, target, events, linked, references, world, api: createNativeDockingActions(actor, world) };
  }
  function throws(work, message) {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error, "Expected explicit failure");
    if (message) assert(error.message.includes(message), error.message);
  }
  const run = (f, method, target, index = -17, ledge = null) => {
    if (method === "leanOnLedge") return f.api[method](ledge, target);
    return f.api[method](target, index);
  };
  for (const [method, mode, state, nodes] of [
    ["blendDockToSprite", 1, 0x12, [0x4b10]],
    ["bounceDockToSprite", 0, 0x13, [0x4b10, 0x4b20]],
    ["leanOnLedge", 0, 0x1d, [0x4b10]],
  ]) {
    for (const linked of [false, true]) {
      for (const kind of ["object", "empty", "null"]) {
        await test(`native docking ${method} changed ${kind}, linked=${linked}`, () => {
          const f = fixture(), before = { ...f.actor.execution };
          const target = kind === "null" ? null : kind === "empty" ? { kind: "empty" } : f.target;
          for (const node of nodes) f.linked.set(node, linked);
          equal(run(f, method, target), undefined);
          const expected = [];
          for (const node of nodes) {
            expected.push(["get", node], ["linked", node]);
            if (linked) expected.push(["unlink", node]);
            expected.push(["set", node, target]);
            if (target !== null) expected.push(["attach", node, target]);
          }
          expected.push(["action", mode, 5], ["state", state]);
          equal(f.events.map(e => [e.name, ...e.args]), expected);
          for (const event of f.events) {
            if (["get", "linked", "unlink", "set"].includes(event.name)) {
              assert((event.args[0] === 0x4b10 ? event.first : event.second) === f.old, "unlink before pointer store");
            }
            if (event.name === "attach") {
              assert((event.args[0] === 0x4b10 ? event.first : event.second) === target, "attach after pointer store");
            }
            if (event.args[0] === 0x4b20) assert(event.first === target, "first reference completed before second");
            if (event.name === "action") equal(event.index, before.field3c7c);
            if (event.name === "state") equal(event.index, nodes.length === 2 ? -17 : before.field3c7c);
          }
          equal(f.actor.execution, { ...before, ...(nodes.length === 2 ? { field3c7c: -17 } : {}) });
          assert(f.references.get(0x4b10) === target);
          assert(f.references.get(0x4b20) === (nodes.length === 2 ? target : f.old));
          assert(f.actor.execution.untouched === before.untouched, "unrelated identity preserved");
        });
      }
    }
    for (const targetKind of ["same", "null"]) {
      await test(`native docking ${method} unchanged ${targetKind} skips all reference callbacks`, () => {
        const f = fixture(), target = targetKind === "null" ? null : f.old;
        f.references.set(0x4b10, target);
        f.references.set(0x4b20, target);
        delete f.world.isSmartReferenceLinked;
        delete f.world.unlinkSmartReference;
        delete f.world.attachSmartReference;
        delete f.world.setSmartReferenceTarget;
        run(f, method, target);
        equal(f.events.map(e => [e.name, ...e.args]), [
          ...nodes.map(node => ["get", node]), ["action", mode, 5], ["state", state],
        ]);
      });
    }
  }
  await test("native docking compares pointer identity, not sprite descriptor identity", () => {
    const f = fixture(), other = { ...f.old };
    f.api.blendDockToSprite(other);
    equal(f.events.map(e => e.name), ["get", "linked", "unlink", "set", "attach", "action", "state"]);
    assert(f.references.get(0x4b10) === other);
  });
  await test("native docking bounce independently skips either unchanged reference", () => {
    for (const unchanged of [0x4b10, 0x4b20]) {
      const f = fixture();
      f.references.set(unchanged, f.target);
      f.api.bounceDockToSprite(f.target, 6);
      const node = unchanged === 0x4b10 ? 0x4b20 : 0x4b10;
      equal(f.events.filter(e => e.name !== "get").map(e => [e.name, ...e.args]),
        [["linked", node], ["unlink", node], ["set", node, f.target], ["attach", node, f.target],
          ["action", 0, 5], ["state", 0x13]]);
      equal(f.events.filter(e => e.name === "get").map(e => e.args), [[0x4b10], [0x4b20]]);
    }
  });
  await test("native docking bounce reads second reference after first attach callback", () => {
    const f = fixture(), original = f.world.attachSmartReference;
    f.world.attachSmartReference = (...args) => {
      original(...args);
      f.references.set(0x4b20, f.target);
    };
    f.api.bounceDockToSprite(f.target, 0);
    equal(f.events.map(e => e.name), ["get", "linked", "unlink", "set", "attach", "get", "action", "state"]);
  });
  await test("native docking lean never reads, assigns or validates its ledge argument", () => {
    for (const ledge of [null, undefined, 7, new Proxy({}, { get() { throw new Error("ledge read"); } })]) {
      const f = fixture();
      f.api.leanOnLedge(ledge, f.old);
      equal(f.events.map(e => [e.name, ...e.args]), [["get", 0x4b10], ["action", 0, 5], ["state", 0x1d]]);
    }
  });
  await test("native docking bounce signed index boundaries and native write ordering", () => {
    for (const index of [-0x80000000, -1, 0, 0x7fffffff]) {
      const f = fixture();
      f.world.setAction = () => { equal(f.actor.execution.field3c7c, 73); f.actor.execution.field3c7c = 42; };
      f.world.newState = (actor, state) => { equal([actor.execution.field3c7c, state], [index, 0x13]); };
      f.api.bounceDockToSprite(f.old, index);
    }
    for (const index of [undefined, null, false, "1", 1.5, NaN, Infinity, 0x80000000, -0x80000001]) {
      const f = fixture();
      throws(() => f.api.bounceDockToSprite(f.old, index), "signed index");
      equal(f.events.map(e => e.name), ["get", "get", "action"]);
      equal(f.actor.execution.field3c7c, 73);
    }
  });
  await test("native docking requires classified pet, explicit target and reached reference readers", () => {
    for (const actor of [null, undefined, {}, object(2), { kind: "pet", id: 3 }]) {
      throws(() => createNativeDockingActions(actor, {}));
    }
    for (const value of [undefined, false, 1, {}, { kind: "object" }]) {
      const f = fixture();
      throws(() => f.api.blendDockToSprite(value));
      equal(f.events, []);
      f.references.set(0x4b10, value);
      throws(() => f.api.blendDockToSprite(f.target));
      equal(f.events.map(e => e.name), ["get"]);
    }
    for (const value of [undefined, null, 1, []]) {
      const f = fixture();
      f.actor.execution = value;
      f.api.blendDockToSprite(f.old);
      f.api.leanOnLedge(null, f.old);
      throws(() => f.api.bounceDockToSprite(f.old, 1), "actor.execution");
      equal(f.events.map(e => e.name), ["get", "action", "state", "get", "action", "state", "get", "get", "action"]);
    }
    const f = fixture();
    f.references.delete(0x4b20);
    f.api.blendDockToSprite(f.old);
    f.api.leanOnLedge(null, f.old);
    throws(() => f.api.bounceDockToSprite(f.old, 1));
    equal(f.events.map(e => e.name), ["get", "action", "state", "get", "action", "state", "get", "get"]);
  });
  await test("native docking missing callbacks fail exactly when reached", () => {
    for (const [name, expected, stored] of [
      ["getSmartReferenceTarget", [], false],
      ["isSmartReferenceLinked", ["get"], false],
      ["unlinkSmartReference", ["get", "linked"], false],
      ["setSmartReferenceTarget", ["get", "linked", "unlink"], false],
      ["attachSmartReference", ["get", "linked", "unlink", "set"], true],
      ["setAction", ["get", "linked", "unlink", "set", "attach"], true],
      ["newState", ["get", "linked", "unlink", "set", "attach", "action"], true],
    ]) {
      const f = fixture();
      delete f.world[name];
      throws(() => f.api.blendDockToSprite(f.target), name);
      equal(f.events.map(e => e.name), expected);
      assert(f.references.get(0x4b10) === (stored ? f.target : f.old));
    }
    const f = fixture();
    f.linked.set(0x4b10, false);
    delete f.world.unlinkSmartReference;
    delete f.world.attachSmartReference;
    f.api.blendDockToSprite(null);
    equal(f.events.map(e => e.name), ["get", "linked", "set", "action", "state"]);
  });
  await test("native docking bounce downstream errors preserve native partial state", () => {
    const f = fixture();
    f.references.delete(0x4b20);
    throws(() => f.api.bounceDockToSprite(f.target, 5));
    assert(f.references.get(0x4b10) === f.target);
    equal(f.actor.execution.field3c7c, 73);
    equal(f.events.map(e => e.name), ["get", "linked", "unlink", "set", "attach", "get"]);
    for (const name of ["setAction", "newState"]) {
      const next = fixture();
      next.world[name] = () => { throw new Error(name); };
      throws(() => next.api.bounceDockToSprite(next.target, 5), name);
      assert(next.references.get(0x4b10) === next.target && next.references.get(0x4b20) === next.target);
      equal(next.actor.execution.field3c7c, name === "setAction" ? 73 : 5);
      equal(next.actor.execution.field302c, 8);
    }
  });
  await test("native docking bounce does not require an old index or reference fields in execution", () => {
    const f = fixture();
    f.actor.execution = {};
    f.api.bounceDockToSprite(f.old, 22);
    equal(f.actor.execution, { field3c7c: 22 });
    assert(f.references.get(0x4b10) === f.old && f.references.get(0x4b20) === f.old);
  });
  await test("native docking strict boolean and synchronous callback contracts", () => {
    for (const value of [undefined, null, 0, 1, "true", {}]) {
      const f = fixture();
      f.world.isSmartReferenceLinked = () => value;
      throws(() => f.api.blendDockToSprite(f.target), "boolean isSmartReferenceLinked");
      assert(f.references.get(0x4b10) === f.old);
      equal(f.events.map(e => e.name), ["get"]);
    }
    for (const name of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
      "setSmartReferenceTarget", "attachSmartReference", "setAction", "newState"]) {
      const f = fixture();
      f.world[name] = () => Promise.resolve(true);
      throws(() => f.api.blendDockToSprite(f.target), `synchronous ${name}`);
    }
  });
}
