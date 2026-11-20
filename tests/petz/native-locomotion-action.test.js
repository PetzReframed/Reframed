import { createNativeLocomotionAction } from "/petz/native-locomotion-action.js";

export default async function (test, equal, assert) {
  const fixture = () => {
    const target = {}, reference = { target: null }, calls = [];
    const actor = { execution: { field302c: -7, flag3d10: 255, unrelated: { keep: true } } };
    const world = {
      getSmartReferenceTarget(...args) { calls.push(["get", ...args]); return reference.target; },
      isSmartReferenceLinked(...args) { calls.push(["linked", ...args]); return false; },
      unlinkSmartReference(...args) { calls.push(["unlink", ...args]); },
      setSmartReferenceTarget(...args) { calls.push(["set", ...args]); reference.target = args[2]; },
      attachSmartReference(...args) { calls.push(["attach", ...args]); },
      setAction(...args) { calls.push(["setAction", ...args]); },
      newState(...args) { calls.push(["newState", ...args]); },
    };
    const invoke = value => createNativeLocomotionAction(actor, world).locomoteToSprite(value);
    return { target, reference, actor, calls, world, invoke };
  };
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  const names = calls => calls.map(call => call[0]).join(",");

  await test("native locomotion unchanged target skips reference modification readers but still requests action and state", () => {
    for (const target of [null, {}]) {
      const f = fixture();
      f.reference.target = target;
      delete f.world.isSmartReferenceLinked;
      delete f.world.unlinkSmartReference;
      delete f.world.setSmartReferenceTarget;
      delete f.world.attachSmartReference;
      equal(f.invoke(target), undefined);
      equal(names(f.calls), "get,setAction,newState");
      equal(f.calls[0][1], f.actor); equal(f.calls[0][2], 0x3dc8);
      equal(f.calls[1][1], f.actor); equal(f.calls[1][2], 0); equal(f.calls[1][3], 5);
      equal(f.calls[2][1], f.actor); equal(f.calls[2][2], 3);
    }
  });
  await test("native locomotion reference-change matrix preserves unlink store attach action state ordering", () => {
    for (const linked of [false, true]) {
      for (const target of [null, {}]) {
        const f = fixture(), oldTarget = {};
        f.reference.target = oldTarget;
        f.world.isSmartReferenceLinked = (actor, offset) => {
          equal(actor, f.actor); equal(offset, 0x3dc8);
          equal(f.reference.target, oldTarget); f.calls.push(["linked"]); return linked;
        };
        f.world.unlinkSmartReference = (actor, offset) => {
          equal(actor, f.actor); equal(offset, 0x3dc8);
          equal(f.reference.target, oldTarget); f.calls.push(["unlink"]);
        };
        f.world.setSmartReferenceTarget = (actor, offset, observedTarget) => {
          equal(actor, f.actor); equal(offset, 0x3dc8); equal(observedTarget, target);
          f.reference.target = target; f.calls.push(["set"]);
        };
        f.world.attachSmartReference = (actor, offset, observedTarget) => {
          equal(actor, f.actor); equal(offset, 0x3dc8); equal(observedTarget, target);
          equal(f.reference.target, target); f.calls.push(["attach"]);
        };
        if (!linked) delete f.world.unlinkSmartReference;
        if (target === null) delete f.world.attachSmartReference;
        f.invoke(target);
        equal(names(f.calls), `get,linked,${linked ? "unlink," : ""}set,${target === null ? "" : "attach,"}setAction,newState`);
        equal(f.reference.target, target);
      }
    }
  });
  await test("native locomotion captured input survives unlink and setter mutations while downstream effects remain live", () => {
    const f = fixture(), replacement = {};
    f.world.isSmartReferenceLinked = () => { f.reference.target = {}; return true; };
    f.world.unlinkSmartReference = () => { f.reference.target = null; };
    f.world.setSmartReferenceTarget = (actor, offset, target) => {
      equal(target, f.target); f.reference.target = replacement;
    };
    f.world.attachSmartReference = (actor, offset, target) => {
      equal(target, f.target); equal(f.reference.target, replacement);
      actor.execution.field302c = 20;
    };
    f.world.setAction = (actor, mode, value) => {
      equal(f.reference.target, replacement);
      equal(actor.execution.field302c, 20); equal(mode, 0); equal(value, 5);
      actor.execution.field302c = 21;
      f.world.newState = (actor, value) => {
        equal(actor.execution.field302c, 21); equal(value, 3); actor.execution.field302c = 22;
      };
    };
    f.invoke(f.target);
    equal(f.reference.target, replacement);
    equal(f.actor.execution.field302c, 22);
  });
  await test("native locomotion reads current target and callback lookup afresh on repeated calls", () => {
    const f = fixture(), action = createNativeLocomotionAction(f.actor, f.world);
    action.locomoteToSprite(f.target);
    equal(names(f.calls), "get,linked,set,attach,setAction,newState");
    f.calls.length = 0;
    delete f.world.isSmartReferenceLinked;
    delete f.world.attachSmartReference;
    action.locomoteToSprite(f.target);
    equal(names(f.calls), "get,setAction,newState");
  });
  await test("native locomotion rejects absent targets and missing observations without synthesizing defaults", () => {
    const f = fixture();
    for (const target of [undefined, 0, false, "sprite"]) fails(() => f.invoke(target), "target");
    equal(f.calls.length, 0);
    for (const target of [undefined, 0, false, "sprite"]) {
      f.world.getSmartReferenceTarget = () => target;
      fails(() => f.invoke(f.target), "getSmartReferenceTarget");
    }
  });
  await test("native locomotion callback requirements fail only at reached operation and preserve prior effects", () => {
    for (const [missing, prior] of [
      ["getSmartReferenceTarget", ""], ["isSmartReferenceLinked", "get"],
      ["unlinkSmartReference", "get,linked"], ["setSmartReferenceTarget", "get,linked,unlink"],
      ["attachSmartReference", "get,linked,unlink,set"],
      ["setAction", "get,linked,unlink,set,attach"],
      ["newState", "get,linked,unlink,set,attach,setAction"],
    ]) {
      const f = fixture();
      f.world.isSmartReferenceLinked = () => { f.calls.push(["linked"]); return true; };
      delete f.world[missing];
      fails(() => f.invoke(f.target), missing);
      equal(names(f.calls), prior);
      equal(f.reference.target, prior.split(",").includes("set") ? f.target : null);
    }
  });
  await test("native locomotion requires an explicit boolean linkage observation", () => {
    for (const linked of [undefined, null, 0, 1, "false", {}]) {
      const f = fixture();
      f.world.isSmartReferenceLinked = () => linked;
      fails(() => f.invoke(f.target), "boolean isSmartReferenceLinked");
      equal(f.reference.target, null);
      equal(names(f.calls), "get");
    }
  });
  await test("native locomotion rejects asynchronous callbacks and stops on downstream exceptions", () => {
    for (const name of ["getSmartReferenceTarget", "isSmartReferenceLinked", "unlinkSmartReference",
      "setSmartReferenceTarget", "attachSmartReference", "setAction", "newState"]) {
      const f = fixture();
      f.world.isSmartReferenceLinked = () => true;
      f.world[name] = () => Promise.resolve(0);
      fails(() => f.invoke(f.target), `synchronous ${name}`);
    }
    const f = fixture();
    f.world.setAction = () => { throw new Error("downstream failed"); };
    fails(() => f.invoke(f.target), "downstream failed");
    equal(names(f.calls), "get,linked,set,attach");
    equal(f.reference.target, f.target);
  });
  await test("native locomotion leaves all execution state and target objects untouched and serializable", () => {
    const f = fixture(), unrelated = f.actor.execution.unrelated;
    const before = JSON.stringify(f.actor.execution);
    f.invoke(f.target);
    equal(JSON.stringify(f.actor.execution), before);
    equal(f.actor.execution.unrelated, unrelated);
    equal(Object.keys(f.target).length, 0);
    f.actor.execution = Object.freeze({});
    f.invoke(f.target);
    equal(Object.keys(f.actor.execution).length, 0);
  });
}
