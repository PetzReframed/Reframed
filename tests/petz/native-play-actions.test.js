import { createNativePlayActions } from "/petz/native-play-actions.js";

export default async function nativePlayActionsTests(test, equal, assert) {
  const target = () => ({ kind: "object", id: 5 });
  function fixture(previous = null, linked = false) {
    const actor = { kind: "pet", id: 1, guidHex: "ab".repeat(16),
      execution: { field1234: 87, flag4321: 17 } };
    const refs = { target: previous }, calls = [];
    const world = {
      getSmartReferenceTarget(...args) { calls.push(["get", ...args]); return refs.target; },
      setSmartReferenceTarget(...args) { calls.push(["set", ...args]); refs.target = args[2]; },
      isSmartReferenceLinked(...args) { calls.push(["linked", ...args]); return linked; },
      unlinkSmartReference(...args) { calls.push(["unlink", ...args]); linked = false; },
      attachSmartReference(...args) { calls.push(["attach", ...args]); linked = true; },
      setAction(...args) { calls.push(["action", ...args]); },
      newState(...args) { calls.push(["state", ...args]); },
    };
    return { actor, world, calls, refs, actions: createNativePlayActions(actor, world) };
  }
  function fails(work, text) {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(text), `Expected error containing ${text}.`);
  }

  for (const [method, state] of [["pounceOnSprite", 0x20], ["swatSprite", 0x3e]]) {
    for (const linked of [false, true]) {
      for (const nextKind of ["null", "object", "pet", "empty"]) {
        await test(`native ${method}: changed ${nextKind}, linked=${linked}`, () => {
          const next = nextKind === "null" ? null : nextKind === "object" ? target()
            : nextKind === "pet" ? { kind: "pet", id: 2, guidHex: "cd".repeat(16) }
            : { kind: "empty" };
          const f = fixture(target(), linked);
          const execution = f.actor.execution;
          equal(f.actions[method](next), undefined);
          const assignment = [["get", f.actor, 0x4b10], ["linked", f.actor, 0x4b10],
            ...(linked ? [["unlink", f.actor, 0x4b10]] : []), ["set", f.actor, 0x4b10, next],
            ...(next !== null ? [["attach", f.actor, 0x4b10, next]] : [])];
          const action = ["action", f.actor, 0, 5];
          equal(f.calls, [...(method === "swatSprite" ? [action, ...assignment] : [...assignment, action]),
            ["state", f.actor, state]]);
          assert(f.actor.execution === execution, "Retains the execution object.");
          assert(f.refs.target === next, "Writes exact pointer identity.");
          equal(execution, { field1234: 87, flag4321: 17 });
        });
      }
    }

    for (const previous of [null, target(), { kind: "empty" }]) {
      await test(`native ${method}: identical ${previous?.kind ?? "null"} skips assignment hooks`, () => {
        const f = fixture(previous, true);
        delete f.world.isSmartReferenceLinked;
        delete f.world.unlinkSmartReference;
        delete f.world.setSmartReferenceTarget;
        delete f.world.attachSmartReference;
        f.actions[method](previous);
        equal(f.calls.map(([name]) => name),
          method === "swatSprite" ? ["action", "get", "state"] : ["get", "action", "state"]);
      });
    }

    await test(`native ${method}: unlink precedes pointer write, attachment follows it, mutations survive`, () => {
      const previous = target(), next = target(), replacement = target();
      const f = fixture(previous, true), seen = [];
      f.world.unlinkSmartReference = (actor, node) => {
        assert(f.refs.target === previous, "Unlinks before assignment.");
        equal(node, 0x4b10);
        f.refs.target = replacement;
        actor.execution.field1234 = 91;
        seen.push("unlink");
      };
      f.world.attachSmartReference = (actor, node, value) => {
        assert(f.refs.target === next && value === next, "Attachment observes assigned pointer.");
        equal(node, 0x4b10);
        f.refs.target = replacement;
        actor.execution.flag4321 = 19;
        seen.push("attach");
      };
      f.world.newState = actor => {
        assert(f.refs.target === replacement, "State sees callback mutation.");
        equal(actor.execution, { field1234: 91, flag4321: 19 });
        seen.push("state");
      };
      f.actions[method](next);
      equal(seen, ["unlink", "attach", "state"]);
    });

    await test(`native ${method}: reached boolean readers and missing callbacks fail without rollback`, () => {
      const next = target();
      for (const invalid of [undefined, 0, 1, null, "false", {}]) {
        const f = fixture();
        f.world.isSmartReferenceLinked = () => invalid;
        fails(() => f.actions[method](next), "boolean isSmartReferenceLinked");
        equal(f.refs.target, null);
        assert(!f.calls.some(([name]) => name === "state"), "No state after invalid reader.");
      }
      for (const missing of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
        "setSmartReferenceTarget", "attachSmartReference", "setAction", "newState"]) {
        const f = fixture(null, true);
        delete f.world[missing];
        fails(() => f.actions[method](next), missing);
        const assigned = missing === "attachSmartReference" || missing === "newState" ||
          (missing === "setAction" && method === "pounceOnSprite");
        assert(f.refs.target === (assigned ? next : null), "Retains preceding writes.");
      }
    });

    await test(`native ${method}: null skips attachment, unlinked skips unlink`, () => {
      const f = fixture(target(), false);
      delete f.world.unlinkSmartReference;
      delete f.world.attachSmartReference;
      f.actions[method](null);
      equal(f.refs.target, null);
    });

    await test(`native ${method}: asynchronous and throwing callbacks stop later work`, () => {
      for (const callback of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
        "setSmartReferenceTarget", "attachSmartReference", "setAction", "newState"]) {
        const f = fixture(null, true);
        f.world[callback] = () => Promise.resolve(true);
        fails(() => f.actions[method](target()), `synchronous ${callback}`);
        const g = fixture(null, true);
        g.world[callback] = () => { throw new Error(`stopped ${callback}`); };
        fails(() => g.actions[method](target()), `stopped ${callback}`);
        assert(!g.calls.some(([name]) => name === "state"), "No later state dispatch.");
      }
    });

    await test(`native ${method}: validates reached target and current-reference reader`, () => {
      for (const invalid of [undefined, false, {}, { kind: "object", id: 40000 }, { kind: "pet", id: 1 }]) {
        const f = fixture();
        fails(() => f.actions[method](invalid), "target requires");
        equal(f.calls.map(([name]) => name), method === "swatSprite" ? ["action"] : []);
        const g = fixture();
        g.refs.target = invalid;
        fails(() => g.actions[method](null), "target requires");
      }
      const f = fixture();
      delete f.actor.execution;
      f.actions[method](null);
      assert(!("execution" in f.actor), "These bodies never read/write execution scalar fields.");
    });

    await test(`native ${method}: live hooks are read at each call, target argument remains captured`, () => {
      const f = fixture(), next = target(), other = target(), seen = [];
      Object.freeze(f.actor.execution);
      f.world.isSmartReferenceLinked = () => {
        f.refs.target = next;
        f.world.setSmartReferenceTarget = (actor, node, value) => {
          assert(actor === f.actor && node === 0x4b10 && value === next, "Original argument is stored.");
          f.refs.target = other;
          f.world.attachSmartReference = (owner, offset, value) => {
            assert(owner === actor && offset === node && value === next, "Attach uses original argument.");
            assert(f.refs.target === other, "No hidden pointer restore after store callback.");
            seen.push("attach");
          };
          seen.push("set");
        };
        return false;
      };
      f.actions[method](next);
      equal(seen, ["set", "attach"]);
      equal(f.actor.execution, { field1234: 87, flag4321: 17 });
    });
  }

  await test("native play factory validates pet identity but does not read world callbacks", () => {
    for (const actor of [null, undefined, { kind: "empty" }, target(),
      { kind: "pet", id: 1, guidHex: "bad" }]) {
      fails(() => createNativePlayActions(actor, {}), actor?.kind === "empty" || actor?.kind === "object"
        || actor === null ? "pet actor" : "target requires");
    }
    const f = fixture();
    const actions = createNativePlayActions(f.actor, {});
    fails(() => actions.swatSprite(null), "setAction");
  });

  await test("native swat reads reference and target classification after setAction mutation", () => {
    const f = fixture(), next = {};
    f.world.setAction = () => {
      next.kind = "object"; next.id = 5;
      f.refs.target = next;
    };
    delete f.world.isSmartReferenceLinked;
    f.actions.swatSprite(next);
    equal(f.calls.map(([name]) => name), ["get", "state"]);
    const g = fixture(next);
    g.world.setAction = () => { g.refs.target = null; };
    g.actions.swatSprite(next);
    equal(g.calls.map(([name]) => name), ["get", "linked", "set", "attach", "state"]);
  });

  await test("native pounce binds before setAction and preserves its reference mutation", () => {
    const f = fixture(), next = target(), replacement = target();
    f.world.setAction = (actor, zero, five) => {
      assert(f.refs.target === next, "Pounce binding precedes setAction.");
      equal([zero, five], [0, 5]);
      f.refs.target = replacement;
    };
    f.world.newState = (actor, state) => {
      assert(f.refs.target === replacement, "State observes setAction mutation.");
      equal(state, 0x20);
    };
    f.actions.pounceOnSprite(next);
  });
}
