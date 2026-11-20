import { createNativePickupAction } from "/petz/native-pickup-action.js";

export default async function (test, equal, assert) {
  const object = id => ({ kind: "object", id });
  const make = (primary = null, secondary = null) => {
    const actor = { kind: "pet", id: 1, guidHex: "1".repeat(32), execution: {
      field4b30: -3, flag4b88: 254,
      field4b89: 123, field302c: 17, unrelated: { keep: true },
    } };
    const references = { field4b1c: primary, field4b2c: secondary };
    const refField = offset => {
      assert(offset === 0x4b10 || offset === 0x4b20, "native node offset");
      return offset === 0x4b10 ? "field4b1c" : "field4b2c";
    };
    const events = [];
    const linked = new Map([[0x4b10, false], [0x4b20, false]]);
    const snapshot = () => ({
      primary: references.field4b1c, secondary: references.field4b2c,
      action: actor.execution.field4b30, consume: actor.execution.flag4b88,
    });
    const world = {
      getSmartReferenceTarget(owner, offset) {
        assert(owner === actor, "target observation actor");
        return references[refField(offset)];
      },
      setSmartReferenceTarget(owner, offset, target) {
        assert(owner === actor, "target store actor");
        references[refField(offset)] = target;
      },
      isSmartReferenceLinked(owner, offset) {
        assert(owner === actor, "link observation actor");
        events.push(["linked", offset, snapshot()]);
        return linked.get(offset);
      },
      unlinkSmartReference(owner, offset) {
        assert(owner === actor, "unlink actor");
        events.push(["unlink", offset, snapshot()]);
        linked.set(offset, false);
      },
      attachSmartReference(owner, offset, target) {
        assert(owner === actor, "attach actor");
        assert(references[refField(offset)] === target,
          "pointer must be stored before attach");
        events.push(["attach", offset, target, snapshot()]);
        linked.set(offset, true);
      },
      setAction(owner, mode, priority) {
        assert(owner === actor, "action actor");
        events.push(["action", mode, priority, snapshot()]);
      },
      newState(owner, state) {
        assert(owner === actor, "state actor");
        events.push(["state", state, snapshot()]);
      },
    };
    return { actor, references, world, events, linked, snapshot,
      run: (...args) => createNativePickupAction(actor, world).pickUpSprite(...args) };
  };
  const throws = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(text), `Expected error containing ${text}`);
  };

  await test("pickup assigns primary then secondary, action dword, consume byte, action then state", () => {
    const oldPrimary = object(2), oldSecondary = object(3), target = object(4), secondary = object(5);
    const f = make(oldPrimary, oldSecondary), unrelated = f.actor.execution.unrelated;
    f.linked.set(0x4b10, true); f.linked.set(0x4b20, true);
    equal(f.run(target, 90, secondary, true), undefined);
    equal(f.events, [
      ["linked", 0x4b10, { primary: oldPrimary, secondary: oldSecondary, action: -3, consume: 254 }],
      ["unlink", 0x4b10, { primary: oldPrimary, secondary: oldSecondary, action: -3, consume: 254 }],
      ["attach", 0x4b10, target, { primary: target, secondary: oldSecondary, action: -3, consume: 254 }],
      ["linked", 0x4b20, { primary: target, secondary: oldSecondary, action: -3, consume: 254 }],
      ["unlink", 0x4b20, { primary: target, secondary: oldSecondary, action: -3, consume: 254 }],
      ["attach", 0x4b20, secondary, { primary: target, secondary, action: -3, consume: 254 }],
      ["action", 0, 5, { primary: target, secondary, action: 90, consume: 1 }],
      ["state", 0x18, { primary: target, secondary, action: 90, consume: 1 }],
    ]);
    assert(f.actor.execution.unrelated === unrelated, "unrelated object identity");
    equal([f.actor.execution.field302c, f.actor.execution.field4b89], [17, 123]);
    assert(!("heldSprite" in f.actor), "must not simulate holding");
  });

  await test("pickup covers unchanged, changed-null, linked and self-linked references independently", () => {
    for (const primaryMode of ["same", "null", "new"]) {
      for (const secondaryMode of ["same", "null", "new"]) {
        for (const primaryLinked of [false, true]) {
          for (const secondaryLinked of [false, true]) {
            const a = object(2), b = object(3), f = make(a, b);
            f.linked.set(0x4b10, primaryLinked); f.linked.set(0x4b20, secondaryLinked);
            const target = primaryMode === "same" ? a : primaryMode === "null" ? null : object(4);
            const secondary = secondaryMode === "same" ? b : secondaryMode === "null" ? null : object(5);
            f.run(target, -2147483648, secondary, false);
            const expected = [];
            for (const [mode, linked, offset] of [
              [primaryMode, primaryLinked, 0x4b10], [secondaryMode, secondaryLinked, 0x4b20],
            ]) {
              if (mode === "same") continue;
              expected.push(["linked", offset]);
              if (linked) expected.push(["unlink", offset]);
              if (mode === "new") expected.push(["attach", offset]);
            }
            expected.push(["action", 0], ["state", 0x18]);
            equal(f.events.map(event => event.slice(0, 2)), expected);
            assert(f.references.field4b1c === target && f.references.field4b2c === secondary,
              "exact pointer identity");
            equal([f.actor.execution.field4b30, f.actor.execution.flag4b88], [-2147483648, 0]);
          }
        }
      }
    }
  });

  await test("pickup unchanged null pointers need no smart-reference observations", () => {
    const f = make();
    delete f.world.isSmartReferenceLinked;
    delete f.world.unlinkSmartReference;
    delete f.world.attachSmartReference;
    f.run(null, 2147483647, null, false);
    equal(f.events.map(event => event[0]), ["action", "state"]);
  });

  await test("pickup exposes every reference boundary and writes scalar fields in native order", () => {
    const a = object(2), b = object(3), target = object(4), secondary = object(5), f = make(a, b);
    const order = [];
    for (const name of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
      "setSmartReferenceTarget", "attachSmartReference", "setAction", "newState"]) {
      const effect = f.world[name];
      f.world[name] = (...args) => {
        order.push([name, ...args.slice(1)]);
        return effect(...args);
      };
    }
    for (const name of ["field4b30", "flag4b88"]) {
      let value = f.actor.execution[name];
      Object.defineProperty(f.actor.execution, name, {
        enumerable: true,
        get() { return value; },
        set(next) { order.push([name, next]); value = next; },
      });
    }
    f.linked.set(0x4b10, true); f.linked.set(0x4b20, true);
    f.run(target, 90, secondary, true);
    equal(order, [
      ["getSmartReferenceTarget", 0x4b10], ["isSmartReferenceLinked", 0x4b10],
      ["unlinkSmartReference", 0x4b10], ["setSmartReferenceTarget", 0x4b10, target],
      ["attachSmartReference", 0x4b10, target],
      ["getSmartReferenceTarget", 0x4b20], ["isSmartReferenceLinked", 0x4b20],
      ["unlinkSmartReference", 0x4b20], ["setSmartReferenceTarget", 0x4b20, secondary],
      ["attachSmartReference", 0x4b20, secondary],
      ["field4b30", 90], ["flag4b88", 1], ["setAction", 0, 5], ["newState", 0x18],
    ]);
  });

  await test("pickup needs no old scalar values and leaves cyclic sprite references outside execution", () => {
    const f = make(), target = object(2);
    target.self = target;
    delete f.actor.execution.field4b30;
    delete f.actor.execution.flag4b88;
    f.run(target, 76, null, false);
    assert(f.references.field4b1c === target, "external reference retains exact pointer");
    equal(JSON.parse(JSON.stringify(f.actor.execution)), {
      field4b89: 123, field302c: 17, unrelated: { keep: true }, field4b30: 76, flag4b88: 0,
    });
  });

  await test("pickup compares pointer identity, not IDs, and treats empty sentinel as non-null", () => {
    const f = make(object(2)), target = object(2), empty = { kind: "empty" };
    f.run(target, 76, empty, true);
    assert(f.references.field4b1c === target && f.references.field4b2c === empty, "identity");
    equal(f.events.map(event => event[0]), ["linked", "attach", "linked", "attach", "action", "state"]);
  });

  await test("pickup reads secondary after synchronous primary effects and state after action effects", () => {
    const f = make(), target = object(2), secondary = object(3);
    f.world.attachSmartReference = (owner, offset, value) => {
      equal([offset, value], [0x4b10, target]);
      f.references.field4b2c = secondary;
    };
    f.world.setAction = (owner, mode, priority) => {
      equal([mode, priority, owner.execution.field4b30, owner.execution.flag4b88], [0, 5, 76, 1]);
      owner.execution.field4b30 = 1234;
    };
    f.world.newState = (owner, state) => equal([state, owner.execution.field4b30], [24, 1234]);
    f.run(target, 76, secondary, true);
    equal(f.events.map(event => event[0]), ["linked"]);
  });

  await test("pickup requires reached pointer observations and validates API scalars", () => {
    throws(() => createNativePickupAction(null, {}), "pet actor");
    throws(() => createNativePickupAction(object(2), {}), "pet actor");
    const f = make();
    delete f.actor.execution;
    throws(() => f.run(null, 76, null, false), "actor.execution");
    for (const field of ["field4b1c", "field4b2c"]) {
      const sample = make();
      delete sample.references[field];
      throws(() => sample.run(null, 76, null, false), "explicit null");
    }
    for (const bad of [undefined, {}, 0]) {
      throws(() => make().run(bad, 76, null, false), "explicit null");
      throws(() => make().run(null, 76, bad, false), "explicit null");
    }
    for (const bad of [undefined, 1.5, 2147483648, -2147483649, true]) {
      throws(() => make().run(null, bad, null, false), "signed action");
    }
    for (const bad of [undefined, 0, 1, 255, "true"]) {
      throws(() => make().run(null, 76, null, bad), "boolean consume");
    }
  });

  await test("pickup missing reached callbacks fail at the native boundary without rollback", () => {
    for (const missing of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
      "setSmartReferenceTarget", "attachSmartReference",
      "setAction", "newState"]) {
      const old = object(2), target = object(3), f = make(old);
      f.linked.set(0x4b10, true);
      delete f.world[missing];
      throws(() => f.run(target, 91, null, true), missing);
      const stored = ["attachSmartReference", "setAction", "newState"].includes(missing);
      assert(f.references.field4b1c === (stored ? target : old), "partial pointer state");
      equal(f.actor.execution.field4b30, ["setAction", "newState"].includes(missing) ? 91 : -3);
      assert(!f.events.some(event => event[0] === "state"), "no subsequent state callback");
    }
  });

  await test("pickup rejects missing boolean link observations and asynchronous callbacks", () => {
    for (const result of [undefined, null, 0, 1, "false"]) {
      const f = make();
      f.world.isSmartReferenceLinked = () => result;
      throws(() => f.run(object(2), 76, null, false), "boolean isSmartReferenceLinked");
      equal(f.references.field4b1c, null);
    }
    for (const name of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
      "setSmartReferenceTarget", "attachSmartReference",
      "setAction", "newState"]) {
      const f = make();
      f.linked.set(0x4b10, true);
      f.world[name] = () => Promise.resolve(true);
      throws(() => f.run(object(2), 76, null, false), `synchronous ${name}`);
    }
  });

  await test("pickup propagates callback exceptions and preserves completed earlier reference effects", () => {
    const f = make(), target = object(2), secondary = object(3);
    f.world.isSmartReferenceLinked = (owner, offset) => {
      if (offset === 0x4b20) throw new Error("secondary unavailable");
      return false;
    };
    throws(() => f.run(target, 76, secondary, false), "secondary unavailable");
    assert(f.references.field4b1c === target, "first reference completed");
    equal([f.references.field4b2c, f.actor.execution.field4b30, f.actor.execution.flag4b88],
      [null, -3, 254]);
  });
}
