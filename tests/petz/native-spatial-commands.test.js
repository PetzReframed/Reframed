import { createNativeSpatialCommands, NATIVE_SPATIAL_OPCODES } from "/petz/native-spatial-commands.js";
import { createNativeGazeCommands } from "/petz/native-gaze-commands.js";
import { createNativeRawFrameOffsets } from "/petz/native-raw-frame-offsets.js";

export default async function(test, equal, assert) {
  const throws = (work, text) => {
    let caught;
    try { work(); } catch (error) { caught = error; }
    assert(caught instanceof Error && caught.message.includes(text),
      `Expected ${text}, got ${caught?.message}`);
  };
  const poison = new Proxy({}, { get() { throw new Error("unreached observation"); } });
  const fixture = () => {
    const actor = {
      execution: {
        field31b8: 101, field3244: -1, field3248: 0,
        field324c: 11, field3250: 12, field3254: 13,
        field2f8c: 0, field2f90: 0, field304c: -1,
        flag2d3a: 0, field2d3c: 55,
        field335c: "swing", field3360: "swing", field3364: null,
      },
      scriptReferences: {
        selfNodes: { "0x3358": "swing" },
        nodes: {
          headA: { field4: "headA", field8: "headA" },
          headB: { field4: "headB", field8: "headB" },
        },
      },
    };
    const events = [], rectangle = { bottom: 80, top: 10 };
    const world = {
      resolveSpatialSprite(a, selector) {
        assert(a === actor);
        events.push(["select", selector]);
        return selector === -1 ? null : selector === 1 ? "spriteA" : "spriteB";
      },
      getGazeReferenceHead(a, target) {
        assert(a === actor);
        events.push(["head", target]);
        return target === "spriteA" ? "headA" : "headB";
      },
      attachGazeReference(a, base, target) {
        assert(a === actor);
        events.push(["attach", base, target, a.execution.field3364]);
        refs.attachReference(base, target);
      },
      detachGazeReference(a, base) {
        assert(a === actor);
        events.push(["detach", base]);
        refs.detachReference(base);
      },
      assignSpatialReference(a, base, target) {
        assert(a === actor);
        events.push(["assign", base, target]);
        refs.assignReference(base, target);
      },
      clearSpatialReference(a, base) {
        assert(a === actor);
        events.push(["clear", base]);
        refs.clearReference(base);
      },
      getFrameRect(a) {
        assert(a === actor);
        events.push(["rect", a.execution.field3364]);
        return rectangle;
      },
    };
    const refs = createNativeGazeCommands(actor, world);
    const api = createNativeSpatialCommands(actor, world);
    const run = (opcode, words = [], context) => {
      let cursor = 0;
      const handled = api.execute(opcode, () => {
        if (cursor >= words.length) throw new Error("operand exhausted");
        const value = words[cursor++];
        events.push(["read", value]);
        return value;
      }, context);
      return { handled, cursor };
    };
    return { actor, world, events, rectangle, api, refs, run };
  };

  await test("spatial: exact verified primary family; unsupported opcodes observe nothing", () => {
    equal(NATIVE_SPATIAL_OPCODES, [
      0x40000008, 0x4000000a, 0x4000000c, 0x40000010, 0x40000036, 0x4000003f,
      0x40000040, 0x40000042, 0x4000005e, 0x4000005f, 0x40000060,
    ]);
    assert(Object.isFrozen(NATIVE_SPATIAL_OPCODES));
    const api = createNativeSpatialCommands(poison, poison);
    for (let low = 0; low <= 0x63; low++) {
      const opcode = 0x40000000 + low;
      if (!NATIVE_SPATIAL_OPCODES.includes(opcode)) equal(api.execute(opcode, poison, poison), false);
    }
    for (const opcode of [null, undefined, "1073741832", 8, -1, 0x80000000]) {
      equal(api.execute(opcode, poison, poison), false);
    }
  });
  await test("spatial: blend reads exactly three operands before ordered raw stores", () => {
    const f = fixture(), writes = [], original = f.actor.execution;
    f.actor.execution = new Proxy(original, {
      set(target, name, value) {
        writes.push([name, value, f.events.length]);
        target[name] = value;
        return true;
      },
    });
    equal(f.run(0x40000008, [-0x80000000, 0x7fffffff, -100, 7], poison), { handled: true, cursor: 3 });
    equal(writes, [["field31b8", -0x80000000, 3], ["field3244", 0x7fffffff, 3], ["field3248", -100, 3]]);
    equal(original.field324c, 11);
    equal(original.field304c, -1);
    // The caller, not this command, yields and executes the common frame tail.
    equal(f.events, [["read", -0x80000000], ["read", 0x7fffffff], ["read", -100]]);
  });
  await test("spatial: truncated blend has no command writes", () => {
    for (const words of [[], [4], [4, 5]]) {
      const f = fixture(), before = { ...f.actor.execution };
      throws(() => f.run(0x40000008, words), "operand exhausted");
      equal(f.actor.execution, before);
    }
  });
  await test("spatial: blend preserves callback mutations rather than copying state", () => {
    const f = fixture(), original = f.actor.execution;
    let cursor = 0;
    f.api.execute(0x40000008, () => {
      original.field324c += 1;
      original.field31b8 = 999;
      return [12, 13, 14][cursor++];
    }, poison);
    assert(f.actor.execution === original);
    equal([original.field31b8, original.field3244, original.field3248, original.field324c], [12, 13, 14, 14]);
  });
  for (const [opcode, words, frame] of [
    [0x4000003f, [-500], 101],
    [0x40000040, [-0x80000000, -500], -0x80000000],
  ]) {
    await test(`spatial: ${opcode.toString(16)} native operand count and ordered motion stores`, () => {
      const f = fixture(), writes = [];
      f.actor.execution = new Proxy(f.actor.execution, {
        set(target, name, value) {
          writes.push([name, value, f.events.length]);
          target[name] = value;
          return true;
        },
      });
      equal(f.run(opcode, [...words, 777]), { handled: true, cursor: words.length });
      equal(writes, [["field2f8c", frame, words.length], ["field2f90", -500, words.length],
        ["field324c", 0, words.length], ["field3250", 0, words.length], ["field3254", 0, words.length]]);
      equal(f.actor.execution.field31b8, 101);
    });
  }
  await test("spatial: 3f captures frame before RAND/cursor callback can mutate it", () => {
    const f = fixture();
    f.api.execute(0x4000003f, () => { f.actor.execution.field31b8 = 999; return 80; });
    equal([f.actor.execution.field2f8c, f.actor.execution.field31b8], [101, 999]);
  });
  await test("spatial: 40 never reads current frame", () => {
    const actor = { execution: {} };
    Object.defineProperty(actor.execution, "field31b8", { get() { throw new Error("unreached frame"); } });
    let cursor = 0;
    equal(createNativeSpatialCommands(actor, poison).execute(0x40000040, () => [0, -1][cursor++]), true);
    equal(actor.execution.field2f8c, 0);
  });
  await test("spatial: missing 3f frame precedes operand callback, truncated 40 writes nothing", () => {
    const f = fixture();
    delete f.actor.execution.field31b8;
    throws(() => f.run(0x4000003f, [5]), "field31b8");
    equal(f.events, []);
    const g = fixture(), before = { ...g.actor.execution };
    throws(() => g.run(0x40000040, [5]), "operand exhausted");
    equal(g.actor.execution, before);
  });
  await test("spatial: pivot stores one signed DWORD with no unrelated observations", () => {
    const actor = { execution: {} }, api = createNativeSpatialCommands(actor, poison);
    for (const value of [-0x80000000, -1, 0, 0x7fffffff]) {
      equal(api.execute(0x40000042, () => value, poison), true);
      equal(actor.execution, { field304c: value });
    }
  });
  for (const opcode of [0x4000000a, 0x4000005e, 0x4000005f, 0x40000060]) {
    await test(`spatial: ${opcode.toString(16)} is exactly one ignored operand, no state/callback`, () => {
      const api = createNativeSpatialCommands(poison, poison);
      let reads = 0;
      equal(api.execute(opcode, () => { reads++; return -0x80000000; }, poison), true);
      equal(reads, 1);
      throws(() => api.execute(opcode), "readOperand");
    });
  }
  await test("spatial: operands own live cursor/shared RAND without pre-reading or fallback RNG", () => {
    const f = fixture(), RAND = 0x4000002f;
    const queues = [[RAND, 12], [RAND, 13, RAND, 14]];
    let active = 0, cursor = 0, randomCalls = 0;
    f.api.execute(0x40000008, () => {
      equal(queues[active][cursor++], RAND);
      randomCalls++;
      const value = queues[active][cursor++];
      if (active === 0) { active = 1; cursor = 0; }
      return value;
    });
    equal([randomCalls, active, cursor], [3, 1, 4]);
    equal([f.actor.execution.field31b8, f.actor.execution.field3244, f.actor.execution.field3248], [12, 13, 14]);
  });
  await test("spatial: enable swing uses real shared reference helper and stable identities", () => {
    const f = fixture(), original = f.actor.execution, nodes = f.actor.scriptReferences.nodes;
    equal(f.run(0x40000010, [1, 777], poison), { handled: true, cursor: 1 });
    assert(f.actor.execution === original && f.actor.scriptReferences.nodes === nodes);
    equal([original.field335c, original.field3360, original.field3364], ["headA", "headA", "spriteA"]);
    equal(nodes.headA, { field4: "swing", field8: "swing" });
    equal(f.events, [["read", 1], ["select", 1], ["assign", 0x3358, "spriteA"],
      ["attach", 0x3358, "spriteA", "spriteA"], ["head", "spriteA"]]);
    f.run(0x40000010, [2]);
    equal(nodes.headA, { field4: "headA", field8: "headA" });
    equal(nodes.headB, { field4: "swing", field8: "swing" });
    equal(original.field3364, "spriteB");
  });
  await test("spatial: same swing target skips relinking but still recomputes automatic length", () => {
    const f = fixture();
    f.run(0x40000010, [1]);
    f.events.length = 0;
    f.actor.execution.flag2d3a = 255;
    f.run(0x40000010, [1]);
    equal(f.events, [["read", 1], ["select", 1], ["assign", 0x3358, "spriteA"], ["rect", "spriteA"]]);
    equal(f.actor.execution.field2d3c, 35);
  });
  await test("spatial: null target detaches and still runs automatic length", () => {
    const f = fixture();
    f.run(0x40000010, [1]);
    f.actor.execution.flag2d3a = 1;
    f.run(0x40000010, [-1]);
    equal([f.actor.execution.field3364, f.actor.execution.field335c, f.actor.execution.field3360],
      [null, "swing", "swing"]);
    equal(f.actor.execution.field2d3c, 35);
    equal(f.actor.scriptReferences.nodes.headA, { field4: "headA", field8: "headA" });
  });
  await test("spatial: disable needs no operand, flag, frame, or swing/Fudger state", () => {
    const f = fixture();
    f.run(0x40000010, [1]);
    delete f.actor.execution.flag2d3a;
    equal(f.api.execute(0x4000000c, poison, poison), true);
    equal(f.actor.execution.field3364, null);
    equal(f.actor.execution.field2d3c, 55);
    delete f.actor.scriptReferences;
    // Native skips even link observations once target is null.
    equal(f.api.execute(0x4000000c, poison, poison), true);
  });
  await test("spatial: attach callback changes flag before the native automatic-length branch", () => {
    const f = fixture(), attach = f.world.attachGazeReference;
    f.world.attachGazeReference = (a, base, target) => {
      equal(a.execution.field3364, target);
      a.execution.flag2d3a = 1;
      attach(a, base, target);
    };
    f.run(0x40000010, [1]);
    equal(f.actor.execution.field2d3c, 35);
  });
  await test("spatial: rectangle callback can mutate target; native writes length afterwards", () => {
    const f = fixture();
    f.actor.execution.flag2d3a = 1;
    f.world.getFrameRect = a => {
      f.refs.clearReference(0x3358);
      a.execution.field2d3c = 999;
      return f.rectangle;
    };
    f.run(0x40000010, [1]);
    equal([f.actor.execution.field3364, f.actor.execution.field2d3c], [null, 35]);
  });
  for (const [bottom, top, expected] of [
    [0, 3, -1], [3, 0, 1], [0x7fffffff, -1, -1073741824],
    [-0x80000000, 1, 1073741823], [-1, 0, 0],
  ]) {
    await test(`spatial: wrapped signed half-height ${bottom} minus ${top}`, () => {
      const f = fixture();
      f.actor.execution.flag2d3a = 1;
      f.rectangle.bottom = bottom;
      f.rectangle.top = top;
      f.run(0x40000010, [-1]);
      equal(f.actor.execution.field2d3c, expected);
      assert(!Object.is(f.actor.execution.field2d3c, -0));
    });
  }
  await test("spatial: rectangle bottom is captured before top observation", () => {
    const f = fixture(), reads = [];
    f.actor.execution.flag2d3a = 1;
    f.world.getFrameRect = () => ({
      get bottom() { reads.push("bottom"); return 12; },
      get top() { reads.push("top"); return 3; },
    });
    f.run(0x40000010, [1]);
    equal(reads, ["bottom", "top"]);
    equal(f.actor.execution.field2d3c, 4);
  });
  await test("spatial: reached-only callback requirements preserve prior effects", () => {
    const f = fixture();
    delete f.world.resolveSpatialSprite;
    throws(() => f.run(0x40000010, [1]), "resolveSpatialSprite");
    equal(f.events, [["read", 1]]);
    const g = fixture();
    delete g.world.assignSpatialReference;
    throws(() => g.run(0x40000010, [1]), "assignSpatialReference");
    equal(g.events, [["read", 1], ["select", 1]]);
    const h = fixture();
    h.actor.execution.flag2d3a = 1;
    delete h.world.getFrameRect;
    throws(() => h.run(0x40000010, [1]), "getFrameRect");
    equal(h.actor.execution.field3364, "spriteA");
    equal(h.actor.execution.field2d3c, 55);
    delete h.world.clearSpatialReference;
    throws(() => h.run(0x4000000c), "clearSpatialReference");
  });
  await test("spatial: invalid reached state is explicit after native target writes", () => {
    for (const flag of [undefined, -1, 256, true]) {
      const f = fixture();
      f.actor.execution.flag2d3a = flag;
      throws(() => f.run(0x40000010, [1]), "flag2d3a");
      equal(f.actor.execution.field3364, "spriteA");
    }
    const f = fixture();
    f.actor.execution.flag2d3a = 1;
    delete f.rectangle.top;
    throws(() => f.run(0x40000010, [1]), "rectangle.top");
    equal(f.actor.execution.field3364, "spriteA");
    equal(f.actor.execution.field2d3c, 55);
  });
  await test("spatial: attachment failure retains unlink and target store but not length", () => {
    const f = fixture();
    f.run(0x40000010, [1]);
    f.actor.execution.flag2d3a = 1;
    f.world.attachGazeReference = () => { throw new Error("virtual attach failure"); };
    throws(() => f.run(0x40000010, [2]), "virtual attach failure");
    equal([f.actor.execution.field335c, f.actor.execution.field3360, f.actor.execution.field3364],
      ["swing", "swing", "spriteB"]);
    equal(f.actor.scriptReferences.nodes.headA, { field4: "headA", field8: "headA" });
    equal(f.actor.execution.field2d3c, 55);
  });
  await test("spatial: synchronous callback checks do not undo completed callback mutations", () => {
    for (const name of ["resolveSpatialSprite", "assignSpatialReference", "getFrameRect", "clearSpatialReference"]) {
      const f = fixture(), original = f.world[name];
      f.actor.execution.flag2d3a = 1;
      f.world[name] = (...args) => { original(...args); return Promise.resolve(); };
      throws(() => f.run(name === "clearSpatialReference" ? 0x4000000c : 0x40000010, [1]), `synchronous ${name}`);
      if (name === "assignSpatialReference" || name === "getFrameRect") {
        equal(f.actor.execution.field3364, "spriteA");
        equal(f.actor.execution.field2d3c, 55);
      }
    }
  });
  await test("spatial: invalid sprite keys fail after selection before attachment", () => {
    for (const target of [undefined, {}, [], "", 0, Promise.resolve("spriteA")]) {
      const f = fixture();
      f.world.resolveSpatialSprite = () => target;
      throws(() => f.run(0x40000010, [1]), target instanceof Promise ? "synchronous" : "stable sprite key");
      equal(f.actor.execution.field3364, null);
    }
  });
  await test("spatial: operand validation never guesses coercions or unsigned aliases", () => {
    for (const opcode of NATIVE_SPATIAL_OPCODES.filter(value => value !== 0x4000000c)) {
      for (const value of [undefined, null, true, "1", 1.5, NaN, 0x80000000, -0x80000001]) {
        const f = fixture();
        throws(() => f.run(opcode, [value]), "signed i32 operand");
        equal(f.actor.execution.field3364, null);
        equal(f.actor.execution.field31b8, 101);
      }
    }
  });
  await test("spatial: failed later store preserves earlier native writes", () => {
    for (const [opcode, words, blocked, expected] of [
      [0x40000008, [4, 5, 6], "field3244", ["field31b8", 4]],
      [0x40000040, [4, 5], "field3250", ["field324c", 0]],
    ]) {
      const f = fixture(), original = f.actor.execution;
      f.actor.execution = new Proxy(original, {
        set(target, name, value) {
          if (name === blocked) throw new Error("write failure");
          target[name] = value;
          return true;
        },
      });
      throws(() => f.run(opcode, words), "write failure");
      equal(original[expected[0]], expected[1]);
      if (opcode === 0x40000040) equal(original.field3254, 13);
    }
  });
  await test("spatial: 36 captures operands, resolves glue, then reloads Ballz exactly once", () => {
    const f = fixture(), before = {}, replacement = {}, later = {}, events = [];
    let live = before;
    Object.defineProperty(f.actor.execution, "field3080", {
      get() { events.push("resources"); return live; },
    });
    f.world.getStackPlaybackGlueBall = (a, selector) => {
      assert(a === f.actor);
      equal(selector, -1);
      equal(f.events, [["read", -0x80000000], ["read", 0x7fffffff], ["read", -1]]);
      events.push("glue");
      live = replacement;
      a.execution.field31b8 = 333;
      return 7;
    };
    f.world.getSpatialRawOffset = (a, resources, from, to, ball) => {
      assert(a === f.actor && resources === replacement && resources !== before);
      equal([from, to, ball], [-0x80000000, 0x7fffffff, 7]);
      events.push("raw");
      live = later;
      return { x: -0x80000000, y: 0x7fffffff, z: -99 };
    };
    equal(f.run(0x40000036, [-0x80000000, 0x7fffffff, -1, 777], poison), { handled: true, cursor: 3 });
    equal(events, ["glue", "resources", "raw"]);
    equal([f.actor.execution.field324c, f.actor.execution.field3250, f.actor.execution.field3254],
      [-0x80000000, 0x7fffffff, -99]);
    equal([f.actor.execution.field31b8, f.actor.execution.field3244, f.actor.execution.field3248], [333, -1, 0]);
  });
  await test("spatial: 36 live RAND reads own queue switching before glue resolution", () => {
    const f = fixture(), resources = {}, RAND = 0x4000002f;
    const queues = [[RAND, 12], [RAND, 13, RAND, -4]];
    let active = 0, cursor = 0, calls = 0;
    f.actor.execution.field3080 = resources;
    f.world.getStackPlaybackGlueBall = (a, selector) => {
      equal([calls, active, cursor, selector], [3, 1, 4, -4]);
      active = 0;
      cursor = 99;
      return 8;
    };
    f.world.getSpatialRawOffset = (a, receiver, from, to, ball) => {
      assert(receiver === resources && a === f.actor);
      equal([from, to, ball, active, cursor], [12, 13, 8, 0, 99]);
      return { x: 1, y: 2, z: 3 };
    };
    equal(f.api.execute(0x40000036, () => {
      equal(queues[active][cursor++], RAND);
      calls++;
      const value = queues[active][cursor++];
      if (active === 0) { active = 1; cursor = 0; }
      return value;
    }), true);
    equal(calls, 3);
  });
  await test("spatial: 36 operand truncation does not touch glue, resources or offsets", () => {
    for (const words of [[], [1], [1, 2]]) {
      const f = fixture(), before = { ...f.actor.execution };
      f.world.getStackPlaybackGlueBall = () => { throw new Error("unreached glue"); };
      Object.defineProperty(f.actor.execution, "field3080", { get() { throw new Error("unreached resource"); } });
      throws(() => f.run(0x40000036, words), "operand exhausted");
      equal({ ...f.actor.execution }, before);
    }
  });
  await test("spatial: 36 interleaves coordinate reads and native stores", () => {
    const f = fixture(), events = [];
    f.actor.execution.field3080 = {};
    f.world.getStackPlaybackGlueBall = () => 0;
    f.world.getSpatialRawOffset = () => ({
      get x() { events.push("x"); return 101; },
      get y() {
        events.push("y");
        equal(f.actor.execution.field324c, 101);
        equal(f.actor.execution.field3250, 12);
        return 202;
      },
      get z() {
        events.push("z");
        equal(f.actor.execution.field3250, 202);
        equal(f.actor.execution.field3254, 13);
        return 303;
      },
    });
    f.run(0x40000036, [1, 2, 3]);
    equal(events, ["x", "y", "z"]);
    equal(f.actor.execution.field3254, 303);
  });
  await test("spatial: 36 missing reached callbacks and resource fail in native order", () => {
    const f = fixture();
    throws(() => f.run(0x40000036, [1, 2, 3]), "getStackPlaybackGlueBall");
    equal(f.events.length, 3);
    f.world.getStackPlaybackGlueBall = () => { f.actor.execution.field304c = 9; return 0; };
    throws(() => f.run(0x40000036, [1, 2, 3]), "field3080");
    equal(f.actor.execution.field304c, 9);
    f.actor.execution.field3080 = {};
    throws(() => f.run(0x40000036, [1, 2, 3]), "getSpatialRawOffset");
    equal([f.actor.execution.field324c, f.actor.execution.field3250, f.actor.execution.field3254], [11, 12, 13]);
  });
  await test("spatial: 36 callback failures and thenables preserve effects but do not publish offsets", () => {
    for (const name of ["getStackPlaybackGlueBall", "getSpatialRawOffset"]) {
      for (const async of [false, true]) {
        const f = fixture();
        f.actor.execution.field3080 = {};
        f.world.getStackPlaybackGlueBall = () => 0;
        f.world[name] = () => {
          f.actor.execution.field304c = 77;
          if (async) return Promise.resolve();
          throw new Error("callback failure");
        };
        throws(() => f.run(0x40000036, [1, 2, 3]), async ? `synchronous ${name}` : "callback failure");
        equal(f.actor.execution.field304c, 77);
        equal([f.actor.execution.field324c, f.actor.execution.field3250, f.actor.execution.field3254], [11, 12, 13]);
      }
    }
  });
  await test("spatial: 36 invalid glue/coordinate observations fail only when reached", () => {
    const f = fixture();
    f.world.getStackPlaybackGlueBall = () => undefined;
    throws(() => f.run(0x40000036, [1, 2, 3]), "glue ball");
    f.actor.execution.field3080 = {};
    f.world.getStackPlaybackGlueBall = () => 0;
    f.world.getSpatialRawOffset = () => ({ x: -8, y: undefined, z: 3 });
    throws(() => f.run(0x40000036, [1, 2, 3]), "raw offset.y");
    equal([f.actor.execution.field324c, f.actor.execution.field3250, f.actor.execution.field3254], [-8, 12, 13]);
    f.world.getSpatialRawOffset = () => ({ x: -9, y: -10, z: 0x80000000 });
    throws(() => f.run(0x40000036, [1, 2, 3]), "raw offset.z");
    equal([f.actor.execution.field324c, f.actor.execution.field3250, f.actor.execution.field3254], [-9, -10, 13]);
  });
  await test("spatial: 36 composes real raw helper and publishes only after both native releases", () => {
    const f = fixture(), resources = {}, replacement = {};
    const from = { points: [[100, -200, 300]] }, to = { points: [[11, 22, -33]] };
    const head = { field158: 1, field154: 2 };
    head.field4 = head;
    const events = [];
    f.world.getStackPlaybackGlueBall = (a, selector) => {
      equal(selector, -1);
      a.execution.field3080 = resources;
      return 0;
    };
    const raw = createNativeRawFrameOffsets(f.actor, {
      acquireRawOffsetFrame(a, r, frame) {
        assert(a === f.actor && r === resources);
        a.execution.field3080 = replacement;
        events.push(["acquire", frame]);
        return frame === 1 ? from : to;
      },
      getRawOffsetAlignment(a, r, first, second) {
        assert(a === f.actor && r === resources);
        equal([first, second], [1, 2]);
        events.push(["alignment"]);
        return 0;
      },
      getRawOffsetData(a, r) {
        assert(a === f.actor && r === resources);
        return head;
      },
      releaseRawOffsetRootFrame(a, r, frame, pointer, node) {
        assert(a === f.actor && r === resources && node === head);
        assert(pointer === (frame === 1 ? from : to));
        equal([a.execution.field324c, a.execution.field3250, a.execution.field3254], [11, 12, 13]);
        events.push(["release", frame]);
        // Native differences were already captured before releases.
        from.points[0] = [0, 0, 0];
        to.points[0] = [0, 0, 0];
      },
    });
    f.world.getSpatialRawOffset = (a, r, first, second, ball) => {
      assert(a === f.actor && r === resources);
      return raw.getRawOffset(r, first, second, ball);
    };
    f.run(0x40000036, [1, 2, -1]);
    equal(events, [["acquire", 1], ["acquire", 2], ["alignment"], ["release", 1], ["release", 2]]);
    equal([f.actor.execution.field324c, f.actor.execution.field3250, f.actor.execution.field3254], [89, -222, 333]);
    assert(f.actor.execution.field3080 === replacement);
  });
}
