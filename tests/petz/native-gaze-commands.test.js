import { createNativeGazeCommands, NATIVE_GAZE_OPCODES } from "/petz/native-gaze-commands.js";
import { createNativeStackRand } from "/petz/native-stack-rand.js";

export default async function(test, equal, assert) {
  const op = low => 0x40000000 + low;
  const throws = (fn, text) => {
    let caught;
    try { fn(); } catch (error) { caught = error; }
    assert(caught instanceof Error && caught.message.includes(text), `Expected ${text}: ${caught?.message}`);
  };
  const fixture = () => {
    const events = [];
    const actor = {
      execution: {
        field3384: "old", field337c: "left", field3380: "right",
        field3374: "oldBody", field336c: "bodyLeft", field3370: "bodyRight",
        field31f8: 150, field3034: 8, field303c: 4, field3040: 12,
        field3044: -1, field3048: 7, field3240: 9, field3230: 3,
        field305c: 91, field3060: 92, field3064: 93,
      },
      fudgers: { "0x408": { field0: 1 }, "0x4c0": { field0: 1 } },
      scriptReferences: {
        selfNodes: { "0x3378": "head", "0x3368": "body" },
        nodes: {
          left: { field4: "right", field8: "head" }, right: { field4: "head", field8: "left" },
          bodyLeft: { field4: "bodyRight", field8: "body" },
          bodyRight: { field4: "body", field8: "bodyLeft" },
        },
      },
    };
    const state = actor.execution, nodes = actor.scriptReferences.nodes;
    const globals = { field2ac: -10, field2b4: 90, field2b0: 20, field2b8: 70 };
    const world = {
      resetHeadEyes(a) { assert(a === actor); events.push(["resetHead"]); },
      resetEyes(a) { assert(a === actor); events.push(["resetEyes"]); },
      setHeadTarget(a, point, side) {
        assert(a === actor); events.push(["head", point, side, state.field3384]);
      },
      setEyesTarget(a, point) { assert(a === actor); events.push(["eyes", point, state.field3384]); },
      resolveGazeSprite(a, selector) {
        assert(a === actor); events.push(["resolve", selector]);
        return selector === -1 ? null : `sprite${selector}`;
      },
      attachGazeReference(a, offset, target) {
        assert(a === actor); events.push(["attach", offset, target]);
        const head = offset === 0x3378, self = head ? "head" : "body", node = `target:${target}`;
        assert(state[head ? "field3384" : "field3374"] === target);
        nodes[node] = { field4: self, field8: self };
        state[head ? "field337c" : "field336c"] = node;
        state[head ? "field3380" : "field3370"] = node;
      },
      nextRandom() { events.push(["random"]); return 40; },
      getShlGlobals() { events.push(["globals"]); return globals; },
    };
    const context = { callFlags: { lookAtUser: false } };
    const api = createNativeGazeCommands(actor, world);
    const run = (low, values = []) => {
      let cursor = 0;
      const result = api.execute(op(low), () => {
        events.push(["operand", cursor]); return values[cursor++];
      }, context);
      equal(cursor, values.length);
      return result;
    };
    return { actor, state, nodes, world, events, context, api, run, globals };
  };
  const assertUnlinked = f => {
    equal(f.state.field337c, "head"); equal(f.state.field3380, "head");
    equal(f.nodes.left.field8, "right"); equal(f.nodes.right.field4, "left");
    equal(f.state.field3384, null);
  };

  await test("gaze commands: exact lazy supported family", () => {
    equal(NATIVE_GAZE_OPCODES, [0x17, 0x18, 0x19, 0x1a, 0x1b, 0x1c, 0x1d, 0x1e, 0x1f, 0x3c, 0x3d, 0x41, 0x61].map(op));
    assert(Object.isFrozen(NATIVE_GAZE_OPCODES));
    const poison = new Proxy({}, { get() { throw new Error("unreached"); } });
    const api = createNativeGazeCommands(poison, poison);
    for (const value of [0x17, null, op(0x20), op(0x16)]) equal(api.execute(value, poison, poison), false);
  });
  await test("gaze commands: point commands reset then consume operands then aim then unlink", () => {
    for (const low of [0x17, 0x18]) {
      const f = fixture();
      equal(f.run(low, [-12, 55]), true);
      equal(f.events, [
        [low === 0x17 ? "resetHead" : "resetEyes"], ["operand", 0], ["operand", 1],
        low === 0x17 ? ["head", { x: -12, y: 55 }, 0, "old"] : ["eyes", { x: -12, y: 55 }, "old"],
      ]);
      assertUnlinked(f);
      assert(!Object.hasOwn(f.nodes, "head"));
    }
  });
  await test("gaze commands: forward null is passed through before unlink", () => {
    for (const low of [0x1e, 0x1f]) {
      const f = fixture();
      f.run(low);
      equal(f.events, low === 0x1e ? [["resetHead"], ["head", null, 0, "old"]] :
        [["resetEyes"], ["eyes", null, "old"]]);
      assertUnlinked(f);
    }
  });
  await test("gaze commands: point callback mutation changes the subsequent detach", () => {
    const f = fixture();
    f.world.setHeadTarget = () => {
      f.state.field3384 = null;
      delete f.actor.scriptReferences;
    };
    f.run(0x17, [1, 2]);
    equal(f.state.field337c, "left");
  });
  await test("gaze commands: random points draw x then y, six globals, detach before aim", () => {
    for (const low of [0x19, 0x1a]) {
      const f = fixture();
      f.run(low);
      equal(f.events, [
        [low === 0x19 ? "resetHead" : "resetEyes"],
        ["random"], ["globals"], ["globals"], ["globals"],
        ["random"], ["globals"], ["globals"], ["globals"],
        low === 0x19 ? ["head", { x: 0, y: 30 }, 0, null] : ["eyes", { x: 0, y: 30 }, null],
      ]);
      assertUnlinked(f);
    }
  });
  await test("gaze commands: random bounds are loaded live after third callback, with distinct origins", () => {
    const f = fixture(), order = [], first = {}, second = {};
    let calls = 0;
    Object.defineProperty(first, "field2b4", { get() { order.push("upper"); return 60; } });
    Object.defineProperty(second, "field2ac", { get() { order.push("lower"); return 50; } });
    f.world.getShlGlobals = () => {
      order.push(`get${++calls}`);
      if (calls === 1) return first;
      if (calls === 2) return second;
      if (calls === 3) return { get field2ac() { order.push("origin"); return 200; } };
      return f.globals;
    };
    f.world.nextRandom = () => { order.push("random"); return 92; };
    f.run(0x19);
    equal(order, ["random", "get1", "get2", "get3", "upper", "lower", "origin", "random", "get4", "get5", "get6"]);
    equal(f.events.at(-1), ["head", { x: 203, y: 43 }, 0, null]);
  });
  await test("gaze commands: random signed widths wrap, negative widths remain valid", () => {
    const f = fixture();
    Object.assign(f.globals, { field2ac: -2147483648, field2b4: 2147483647, field2b0: 50, field2b8: 40 });
    f.world.nextRandom = () => 32767;
    f.run(0x19);
    equal(f.events.at(-1)[1], { x: -2147483648, y: 51 });
  });
  await test("gaze commands: native random zero width faults before second draw and detach", () => {
    const f = fixture();
    f.globals.field2b4 = f.globals.field2ac;
    throws(() => f.run(0x19), "division by zero");
    equal(f.events, [["resetHead"], ["random"], ["globals"], ["globals"], ["globals"]]);
    equal(f.state.field3384, "old");
  });
  await test("gaze commands: live shared globals mutations during third lookup affect earlier references", () => {
    const f = fixture();
    let calls = 0;
    f.world.getShlGlobals = () => {
      if (++calls === 3) { f.globals.field2ac = 100; f.globals.field2b4 = 103; }
      return f.globals;
    };
    f.run(0x19);
    equal(f.events.at(-1)[1], { x: 101, y: 30 });
  });
  await test("gaze commands: sprite fallback attaches only nonnull resolved keys and stores raw booleans", () => {
    for (const low of [0x1b, 0x1c]) {
      const f = fixture();
      f.run(low, [-1]);
      equal(f.events, [["resetHead"], ["operand", 0], ["resolve", -1], ["resolve", 1], ["attach", 0x3378, "sprite1"]]);
      equal(f.state.field3384, "sprite1"); equal(f.state.field3034, Number(low === 0x1c));
      equal(f.nodes.left.field8, "right");
      equal(f.state.field337c, "target:sprite1");
      assert(typeof JSON.stringify(f.actor) === "string");
    }
  });
  await test("gaze commands: matching sprite leaves links untouched and double null never attaches", () => {
    const f = fixture();
    f.world.resolveGazeSprite = () => "old";
    delete f.actor.scriptReferences;
    f.run(0x1b, [4]);
    equal(f.state.field3384, "old"); equal(f.state.field337c, "left");
    const g = fixture();
    g.world.resolveGazeSprite = () => null;
    g.run(0x1c, [9]);
    assertUnlinked(g);
    equal(g.state.field3034, 1);
  });
  await test("gaze commands: attachment mutation is reloaded before fallback selection", () => {
    const f = fixture(), attach = f.world.attachGazeReference;
    f.world.attachGazeReference = (a, offset, target) => {
      attach(a, offset, target);
      if (target === "sprite8") f.state.field3384 = null;
    };
    f.run(0x1b, [8]);
    equal(f.events.filter(e => e[0] === "resolve"), [["resolve", 8], ["resolve", 1]]);
    equal(f.state.field3384, "sprite1");
    equal(f.nodes["target:sprite8"].field4, "target:sprite8");
    equal(f.nodes["target:sprite8"].field8, "target:sprite8");
  });
  await test("gaze commands: alias-safe actual unlink stores keep self fields canonical", () => {
    const f = fixture(), writes = [];
    f.state.field337c = "body"; f.state.field3380 = "right";
    f.actor.execution = new Proxy(f.state, { set(target, field, value) {
      writes.push([field, value]); target[field] = value; return true;
    } });
    f.run(0x1f);
    equal(writes, [["field3370", "right"], ["field3380", "head"], ["field337c", "head"], ["field3384", null]]);
    equal(f.nodes.right.field4, "body");
    assert(!Object.hasOwn(f.nodes, "body"));
  });
  await test("gaze commands: unlink reloads next and previous after first pointer store", () => {
    const f = fixture();
    f.nodes.left = new Proxy(f.nodes.left, { set(target, field, value) {
      target[field] = value;
      f.state.field3380 = "bodyRight"; f.state.field337c = "bodyLeft";
      return true;
    } });
    f.run(0x1e);
    equal(f.nodes.bodyRight.field4, "bodyLeft");
    equal(f.nodes.right.field4, "head");
    equal(f.state.field337c, "head"); equal(f.state.field3380, "head");
  });
  await test("gaze commands: null reference avoids unread links, self-linked reference avoids next", () => {
    const f = fixture();
    f.state.field3384 = null; delete f.actor.scriptReferences;
    f.run(0x1f);
    const g = fixture();
    g.state.field337c = "head"; delete g.state.field3380;
    g.run(0x1e);
    equal(g.state.field3384, null);
    assert(!Object.hasOwn(g.state, "field3380"));
  });
  await test("gaze commands: lookAtUser call flag precedes reset and survives later look commands", () => {
    const f = fixture();
    f.world.resetHeadEyes = () => {
      equal(f.context.callFlags.lookAtUser, true); f.state.field31f8 = 200;
    };
    f.run(0x1d);
    equal(f.actor.fudgers["0x408"].field10, 56);
    equal(f.actor.fudgers["0x4c0"].field10, 0);
    equal(f.actor.fudgers["0x408"].field8, 2);
    equal(f.state.field3240, 2); equal(f.state.field3230, 0);
    assertUnlinked(f);
    f.run(0x1f);
    equal(f.context.callFlags.lookAtUser, true);
  });
  await test("gaze commands: user negative yaw uses native signed negation overflow", () => {
    const f = fixture();
    f.state.field31f8 = -2147483648;
    f.actor.fudgers["0x408"].field0 = 0;
    f.run(0x1d);
    equal(f.actor.fudgers["0x408"].field10, -2147483648);
  });
  await test("gaze commands: scalar fields store signed operands, fallback and DWORD booleans", () => {
    const f = fixture();
    for (const value of [0, -9, 4]) {
      f.run(0x3c, [value]); equal(f.state.field303c, value < 1 ? 12 : value);
    }
    f.run(0x3d, [-2147483648]); equal(f.state.field3044, -2147483648);
    for (const value of [0, 1, -1, 256, -2147483648]) {
      f.run(0x41, [value]); equal(f.state.field3048, Number(value !== 0));
    }
  });
  await test("gaze commands: field303c fallback is loaded after initial operand store", () => {
    const f = fixture();
    f.actor.execution = new Proxy(f.state, { set(target, field, value) {
      target[field] = value;
      if (field === "field303c" && value === 0) target.field3040 = 74;
      return true;
    } });
    f.run(0x3c, [0]); equal(f.state.field303c, 74);
  });
  await test("gaze commands: targetSprite4 zero unlinks then consumes all ignored operands", () => {
    const f = fixture();
    f.run(0x61, [0, -5, 8, 10]);
    equal(f.state.field3374, null);
    equal(f.state.field336c, "body"); equal(f.state.field3370, "body");
    equal(f.nodes.bodyLeft.field8, "bodyRight"); equal(f.nodes.bodyRight.field4, "bodyLeft");
    equal([f.state.field305c, f.state.field3060, f.state.field3064], [91, 92, 93]);
    equal(f.events, [["operand", 0], ["operand", 1], ["operand", 2], ["operand", 3]]);
  });
  await test("gaze commands: targetSprite4 attaches before live coordinate reads, including null resolution", () => {
    for (const selector of [8, -1]) {
      const f = fixture(), values = [selector, 20, 30, 40];
      let cursor = 0;
      f.api.execute(op(0x61), () => {
        if (cursor === 1) equal(f.state.field3374, selector === -1 ? null : "sprite8");
        if (cursor === 2) equal(f.state.field305c, 20);
        if (cursor === 3) equal(f.state.field3060, 30);
        return values[cursor++];
      }, f.context);
      equal([f.state.field305c, f.state.field3060, f.state.field3064], [20, 30, 40]);
    }
  });
  await test("gaze commands: actual operand RAND shares draw ordering, including discarded targetSprite4 values", () => {
    const f = fixture(), draws = [3, 8, 11, 5, 9], seen = [], RAND = op(0x2f);
    const random = createNativeStackRand(() => { const n = draws.shift(); seen.push(n); return n; });
    const stack = { words: [0, RAND, 1, 3, RAND, 4, 6, RAND, 7, 9], field90: 10, field94: 10, field98: 0 };
    const read = () => stack.words[stack.field98] === RAND ? random(stack) : stack.words[stack.field98++];
    f.api.execute(op(0x61), read, f.context);
    equal(seen, [3, 8, 11]); equal(stack.field98, 10);
    f.world.nextRandom = () => { const n = draws.shift(); seen.push(n); return n; };
    f.run(0x19);
    equal(seen, [3, 8, 11, 5, 9]);
  });
  await test("gaze commands: point operands use the live reader and its own RAND resolution", () => {
    const f = fixture(), RAND = op(0x2f), values = [RAND, 10, 12, RAND, 20, 22];
    const first = { words: values, field98: 0 };
    const second = { words: [RAND, 30, 32], field98: 0 };
    let active = first, draws = 0;
    const random = createNativeStackRand(() => {
      if (++draws === 1) active = second;
      return 8;
    });
    f.api.execute(op(0x17), () => {
      const selected = active;
      return selected.words[selected.field98] === RAND ? random(selected) : selected.words[selected.field98++];
    }, f.context);
    equal(draws, 2); equal(first.field98, 3); equal(second.field98, 3);
    equal(f.events, [["resetHead"], ["head", { x: 12, y: 32 }, 0, "old"]]);
    assertUnlinked(f);
  });
  await test("gaze commands: missing memory and async callbacks fail explicitly without fabricating links", () => {
    const f = fixture();
    delete f.nodes.left;
    throws(() => f.run(0x1f), "reference left");
    const g = fixture();
    g.world.resolveGazeSprite = () => ({ execution: {} });
    throws(() => g.run(0x1b, [1]), "sprite");
    const h = fixture();
    h.world.attachGazeReference = () => Promise.resolve();
    throws(() => h.run(0x1b, [2]), "synchronous attachGazeReference");
    equal(h.state.field3384, "sprite2");
    const k = fixture();
    k.world.nextRandom = () => 32768;
    throws(() => k.run(0x19), "nextRandom");
  });
  const linkedFixture = () => {
    const f = fixture();
    f.nodes.list = { field4: "list", field8: "list" };
    f.nodes.otherList = { field4: "otherList", field8: "otherList" };
    f.world.getGazeReferenceHead = (a, target) => {
      assert(a === f.actor); f.events.push(["listHead", target]);
      return target === "other" ? "otherList" : "list";
    };
    f.world.detachGazeReference = (a, base) => {
      assert(a === f.actor); f.events.push(["detach", base]); f.api.detachReference(base);
    };
    f.world.attachGazeReference = (a, base, target) => {
      assert(a === f.actor); f.api.attachReference(base, target);
    };
    return f;
  };
  await test("script references: swing uses canonical aliases in the same target list", () => {
    const f = linkedFixture();
    f.actor.scriptReferences.selfNodes["0x3358"] = "swing";
    Object.assign(f.state, { field335c: "swing", field3360: "swing", field3364: null });
    f.api.assignReference(0x3358, "new");
    f.api.assignReference(0x3378, "new");
    equal([f.state.field3364, f.state.field335c, f.state.field3360], ["new", "list", "head"]);
    equal(f.nodes.list, { field4: "head", field8: "swing" });
    equal(f.state.field337c, "swing");
    f.api.clearReference(0x3358);
    equal([f.state.field3364, f.state.field335c, f.state.field3360], [null, "swing", "swing"]);
    equal(f.nodes.list, { field4: "head", field8: "head" });
    assert(!Object.hasOwn(f.nodes, "swing"));
  });
  await test("script references: temporary smart pointers attach, reassign and clear real links", () => {
    const f = linkedFixture();
    f.nodes.temporary = { field4: "temporary", field8: "temporary", fieldc: null };
    f.world.detachExternalReference = (a, id) => {
      assert(a === f.actor); f.events.push(["detachExternal", id]); f.api.detachExternalReference(id);
    };
    f.world.attachExternalReference = (a, id, target) => {
      assert(a === f.actor);
      equal(f.nodes[id].fieldc, target);
      f.api.attachExternalReference(id, target);
    };
    f.api.assignExternalReference("temporary", "new");
    equal(f.nodes.list, { field4: "temporary", field8: "temporary" });
    const calls = f.events.length;
    f.api.assignExternalReference("temporary", "new");
    equal(f.events.length, calls);
    f.api.assignExternalReference("temporary", "other");
    equal(f.nodes.list, { field4: "list", field8: "list" });
    equal(f.nodes.otherList, { field4: "temporary", field8: "temporary" });
    f.api.assignExternalReference("temporary", null);
    equal(f.nodes.temporary, { field4: "temporary", field8: "temporary", fieldc: null });
    equal(f.nodes.otherList, { field4: "otherList", field8: "otherList" });
  });
  await test("script references: temporary pointer failures preserve reached target stores", () => {
    const f = linkedFixture();
    f.nodes.temporary = { field4: "temporary", field8: "temporary", fieldc: null };
    throws(() => f.api.assignExternalReference("missing", "new"), "reference missing");
    throws(() => f.api.assignExternalReference("temporary", "new"), "attachExternalReference");
    equal(f.nodes.temporary.fieldc, "new");
    f.nodes.temporary.fieldc = null;
    f.world.attachExternalReference = () => Promise.resolve();
    throws(() => f.api.assignExternalReference("temporary", "new"), "synchronous attachExternalReference");
  });
  await test("gaze references: empty list attachment calls virtual detach and changes links only", () => {
    const f = linkedFixture();
    equal(f.api.attachReference(0x3378, "new"), undefined);
    equal(f.events, [["listHead", "new"], ["detach", 0x3378]]);
    equal(f.state.field337c, "list"); equal(f.state.field3380, "list");
    equal(f.nodes.list, { field4: "head", field8: "head" });
    equal(f.nodes.left.field8, "right"); equal(f.nodes.right.field4, "left");
    equal(f.state.field3384, "old");
  });
  await test("gaze references: isolated self inserts before nonempty head without virtual detach", () => {
    const f = linkedFixture();
    f.state.field337c = "head"; f.state.field3380 = "head";
    f.nodes.list = { field4: "tail", field8: "tail" };
    f.nodes.tail = { field4: "list", field8: "list" };
    delete f.world.detachGazeReference;
    f.api.attachReference(0x3378, "new");
    equal(f.events, [["listHead", "new"]]);
    equal(f.state.field337c, "tail"); equal(f.state.field3380, "list");
    equal(f.nodes.tail, { field4: "list", field8: "head" });
    equal(f.nodes.list, { field4: "head", field8: "tail" });
  });
  await test("gaze references: reattachment removes previous membership and supports same head", () => {
    const f = linkedFixture();
    f.api.attachReference(0x3378, "new");
    f.api.attachReference(0x3378, "other");
    equal(f.nodes.list, { field4: "list", field8: "list" });
    equal(f.nodes.otherList, { field4: "head", field8: "head" });
    f.api.attachReference(0x3378, "other");
    equal(f.nodes.otherList, { field4: "head", field8: "head" });
    equal(f.state.field337c, "otherList"); equal(f.state.field3380, "otherList");
    equal(f.events.filter(e => e[0] === "detach").length, 3);
  });
  await test("gaze references: command-bound head and body share one canonical list", () => {
    const f = linkedFixture();
    f.run(0x1b, [8]);
    f.run(0x61, [8, 1, 2, 3]);
    equal(f.state.field3384, "sprite8"); equal(f.state.field3374, "sprite8");
    equal(f.nodes.list, { field4: "body", field8: "head" });
    equal([f.state.field337c, f.state.field3380, f.state.field336c, f.state.field3370],
      ["list", "body", "head", "list"]);
    f.run(0x1f);
    equal(f.nodes.list, { field4: "body", field8: "body" });
    equal([f.state.field336c, f.state.field3370], ["list", "list"]);
    assert(!Object.hasOwn(f.nodes, "head")); assert(!Object.hasOwn(f.nodes, "body"));
    assert(typeof JSON.stringify(f.actor) === "string");
  });
  await test("gaze references: self-as-head alias is allowed and has all four native stores", () => {
    const f = linkedFixture(), stores = [];
    f.state.field337c = "head"; f.state.field3380 = "head";
    f.world.getGazeReferenceHead = () => "head";
    f.actor.execution = new Proxy(f.state, { set(target, field, value) {
      stores.push([field, value]); target[field] = value; return true;
    } });
    f.api.attachReference(0x3378, "self");
    equal(stores, [["field337c", "head"], ["field3380", "head"], ["field3380", "head"], ["field337c", "head"]]);
    equal(f.state.field3384, "old");
  });
  await test("gaze references: another canonical self can serve as destination head", () => {
    const f = linkedFixture();
    f.state.field336c = "body"; f.state.field3370 = "body";
    f.world.getGazeReferenceHead = () => "body";
    f.api.attachReference(0x3378, "bodySprite");
    equal([f.state.field337c, f.state.field3380, f.state.field336c, f.state.field3370],
      ["body", "body", "head", "head"]);
    f.api.detachReference(0x3378);
    equal([f.state.field337c, f.state.field3380, f.state.field336c, f.state.field3370],
      ["head", "head", "body", "body"]);
  });
  await test("gaze references: linked self used as head reloads its previous after detach", () => {
    const f = linkedFixture();
    f.world.getGazeReferenceHead = () => "head";
    f.api.attachReference(0x3378, "self");
    equal(f.events, [["detach", 0x3378]]);
    equal(f.state.field337c, "head"); equal(f.state.field3380, "head");
    equal(f.nodes.left.field8, "right"); equal(f.nodes.right.field4, "left");
    equal(f.state.field3384, "old");
  });
  await test("gaze references: capture destination ID before virtual detach, but previous after it", () => {
    const f = linkedFixture();
    f.nodes.tail = { field4: "list", field8: "list" };
    const detach = f.world.detachGazeReference;
    f.world.detachGazeReference = (a, base) => {
      detach(a, base);
      f.nodes.list.field4 = "tail";
      f.world.getGazeReferenceHead = () => "otherList";
    };
    f.api.attachReference(0x3378, "new");
    equal(f.events, [["listHead", "new"], ["detach", 0x3378]]);
    equal(f.state.field337c, "tail"); equal(f.state.field3380, "list");
    equal(f.nodes.tail.field8, "head");
    equal(f.nodes.otherList, { field4: "otherList", field8: "otherList" });
  });
  await test("gaze references: captured destination previous survives alias mutations during stores", () => {
    const f = linkedFixture(), stores = [];
    f.state.field337c = "head"; f.state.field3380 = "head";
    f.nodes.tail = { field4: "list", field8: "list" };
    f.nodes.list.field4 = "tail";
    f.actor.execution = new Proxy(f.state, { set(target, field, value) {
      stores.push([field, value]); target[field] = value;
      if (field === "field337c") f.nodes.list.field4 = "otherList";
      return true;
    } });
    for (const id of ["tail", "list"]) {
      f.nodes[id] = new Proxy(f.nodes[id], { set(target, field, value) {
        stores.push([`${id}.${field}`, value]); target[field] = value; return true;
      } });
    }
    f.api.attachReference(0x3378, "new");
    equal(stores, [
      ["field337c", "tail"], ["list.field4", "otherList"],
      ["tail.field8", "head"], ["field3380", "list"], ["list.field4", "head"],
    ]);
    equal(f.nodes.otherList.field8, "otherList");
  });
  await test("gaze references: detached helper preserves target and does not read isolated next", () => {
    const f = linkedFixture();
    f.state.field337c = "head"; delete f.state.field3380; delete f.actor.scriptReferences.nodes;
    f.api.detachReference(0x3378);
    equal(f.state.field3384, "old");
    assert(!Object.hasOwn(f.state, "field3380"));
  });
  await test("gaze references: missing and asynchronous dependencies fail at reached boundaries", () => {
    const f = linkedFixture();
    delete f.world.detachGazeReference;
    throws(() => f.api.attachReference(0x3378, "new"), "detachGazeReference");
    equal(f.state.field337c, "left");
    const g = linkedFixture();
    g.world.getGazeReferenceHead = () => "missing";
    throws(() => g.api.attachReference(0x3378, "new"), "reference missing");
    equal(g.state.field337c, "head");
    equal(g.state.field3384, "old");
    const h = linkedFixture();
    h.world.detachGazeReference = () => Promise.resolve();
    throws(() => h.api.attachReference(0x3378, "new"), "synchronous detachGazeReference");
    const i = linkedFixture();
    i.world.getGazeReferenceHead = () => Promise.resolve("list");
    throws(() => i.api.attachReference(0x3378, "new"), "synchronous getGazeReferenceHead");
    throws(() => i.api.detachReference(0x3388), "reference base");
  });
}
