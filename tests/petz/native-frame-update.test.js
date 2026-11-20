import { createNativeFrameUpdate, NATIVE_FRAME_UPDATE_SCOPE } from "/petz/native-frame-update.js";
import { createNativeStackCommandStep } from "/petz/native-stack-playback.js";
import { createNativeScriptQueue } from "/petz/native-script-queue.js";
import { createNativeStackBlocks } from "/petz/native-stack-blocks.js";

export default async function(test, equal, assert) {
  const ALIGN = 0x40000003, END = 0x40000063;
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  }
  // Explicitly inert external frame/swing/geometry/physics effects. This is a
  // control fixture, NOT a frame renderer or production geometry implementation.
  // Its frames all have alignment 64 and the same rectangle; publication and
  // queue insertion are real mutations, reference copy is the reached subset.
  function fixture(words = [7, 8, 9]) {
    const raw = { words: [...words, ...Array(32).fill(null)], field90: words.length,
      field94: words.length, field98: 0, field84: -1, savedPositions: [] };
    const actor = {
      execution: {
        flag2d49: 0, field3068: 99, field306c: 99,
        field2d64: 0, flag2d60: 0, field31b8: 4, field3084: 3,
        field31bc: 0, field3088: 0, field31f8: 20,
        field2f94: 0, field304c: 12, field302c: 55, field3028: 77,
        field3374: null, field3384: null, field2f90: 0,
        field2df4: 0, field2df0: 0, field3364: 0, field2d54: 0,
        flag2dc4: 0, field32ec: 0, field3080: { field150: 3 },
      },
      stackReset: { activeStack: "main", stacks: { main: raw } },
      fudgers: {
        "0xb38": { field8: 0, field4: 0, field20: 99 },
        "0xa80": { field8: 0, field4: 0, field20: 99 },
      },
      drawRect: { left: 10, top: 20, right: 30, bottom: 40 },
    };
    const events = [], contexts = [], queue = createNativeScriptQueue(actor, {});
    const world = {
      getFrameUpdateDrawRect(a) { assert(a === actor); events.push("snapshot"); return a.drawRect; },
      saveStackPlaybackReference(a, increment) {
        events.push(["reference", increment]);
        a.execution.field3084 = a.execution.field31b8;
        a.execution.field3088 = a.execution.field31bc;
        a.execution.flag2d49 = 1;
        if (increment) a.execution.field31bc = (a.execution.field31bc + 1) | 0;
      },
      stepStackCommands(a, context) {
        events.push("core"); contexts.push(context);
        equal([a.execution.flag2d49, a.execution.field3068, a.execution.field306c], [0, 0, 0]);
        return core.stepCommands(context);
      },
      updateFrameUpdateFrame() { events.push("frame"); },
      getFrameUpdateAlignment(a, resources, frame) {
        assert(resources === a.execution.field3080);
        events.push(["alignment", frame]); return 64;
      },
      moveStackPlaybackRect(a, context) { events.push("geometry"); assert(contexts.includes(context)); },
      getFrameUpdateHoldPoint(a, target) {
        events.push(target === a ? "hold" : "target");
        return target === a ? { x: 20, y: 30 } : target.point;
      },
      constrainFrameUpdateRect() { events.push("constraints"); },
      contactFrameUpdate(a, mask) { events.push(["contacts", mask]); },
      publishFrameUpdateRect(a, context) {
        events.push("publish"); a.drawRect = { ...context.drawRect };
      },
      queueFrameUpdateAlignment(a, self, align, end) {
        assert(a === self && a === actor); events.push(["queue", align, end]);
        queue.queueStackWords([align, end]);
      },
      getStackPlaybackResources(a) { return a.execution.field3080; },
      getStackPlaybackGlueBall(a, requested) { events.push(["glue", requested]); return 1; },
      checkStackPlaybackAlignment(a, frame, reference) {
        events.push(["check", frame, reference]); return 0;
      },
      moveStackPlaybackRectBall(a, resources, context, ball) {
        assert(resources === a.execution.field3080);
        events.push(["geometry-ball", ball]); assert(contexts.includes(context));
      },
    };
    const core = createNativeStackCommandStep(actor, world);
    const update = createNativeFrameUpdate(actor, world);
    return { actor, state: actor.execution, raw, world, events, contexts,
      update: update.popScript, petUpdate: update.popPetScript };
  }

  await test("pet frame update: repeated shell tick skips before reading output or advancing queues", () => {
    const f = fixture(), output = { value: 91 };
    f.state.field3e18 = 12;
    f.world.getPetFrameUpdateTick = a => { assert(a === f.actor); return 12; };
    equal(f.petUpdate(output), true);
    equal(output.value, 91);
    equal(f.petUpdate(null), true);
    equal([f.raw.field98, f.state.field31bc, f.events], [0, 0, []]);
  });
  await test("pet frame update: actual frame dispatch publishes mask then reads the current shell tick", () => {
    const f = fixture(), output = { value: 91 }, calls = [];
    f.state.field3e18 = 11;
    let tick = 12;
    f.world.getPetFrameUpdateTick = () => { calls.push(output.value); return tick; };
    const publish = f.world.publishFrameUpdateRect;
    f.world.publishFrameUpdateRect = (...args) => { publish(...args); tick = 13; };
    equal(f.petUpdate(output), false);
    equal(calls, [91, 0]);
    equal([output.value, f.state.field3e18, f.raw.field98, f.state.field31bc], [0, 13, 1, 1]);
    equal(f.petUpdate(output), true);
    equal([f.raw.field98, f.state.field31bc], [1, 1]);
    tick = 14;
    equal(f.petUpdate(output), false);
    equal([output.value, f.raw.field98, f.state.field31bc], [0, 2, 2]);
  });
  await test("pet frame update: completion may dispatch again within the same shell tick", () => {
    const f = fixture([7]), output = { value: 91 };
    f.state.field3e18 = -1;
    let reads = 0;
    f.world.getPetFrameUpdateTick = () => { reads++; return 0; };
    equal(f.petUpdate(output), false);
    equal([output.value, f.state.field3e18, reads], [1, -1, 1]);
    equal(f.petUpdate(output), false);
    equal([output.value, f.state.field3e18, reads], [1, -1, 2]);
    equal(f.events.filter(e => Array.isArray(e) && e[0] === "queue").length, 2);
  });
  await test("pet frame update: target mask does not masquerade as primary completion", () => {
    const f = fixture(), output = {};
    f.state.field3e18 = 4;
    f.world.getPetFrameUpdateTick = () => 5;
    f.state.field3374 = { point: { x: 1, y: 1 } };
    Object.assign(f.state, { field305c: 0, field3060: 0, field3064: 0 });
    f.state.field3080.fieldc = { field184: { field874: 0 } };
    f.world.frameUpdatePointC0 = () => {};
    f.world.getFrameUpdateTargetRect = () => ({ left: 0, top: 0, right: 2, bottom: 2 });
    equal(f.petUpdate(output), false);
    equal([output.value, f.state.field3e18], [2, 5]);
    equal(f.petUpdate(output), true);
  });
  await test("pet frame update: signed tick rollover is equality-based, not ordered", () => {
    const f = fixture(), output = {};
    f.state.field3e18 = 2147483647;
    f.world.getPetFrameUpdateTick = () => -2147483648;
    equal(f.petUpdate(output), false);
    equal(f.state.field3e18, -2147483648);
    equal(f.petUpdate(output), true);
  });
  await test("pet frame update: absent or asynchronous clock/state fails rather than supplying a fake tick", () => {
    const f = fixture();
    throws(() => f.petUpdate({}), "getPetFrameUpdateTick");
    f.world.getPetFrameUpdateTick = () => Promise.resolve(1);
    throws(() => f.petUpdate({}), "synchronous");
    f.world.getPetFrameUpdateTick = () => 1;
    throws(() => f.petUpdate({}), "field3e18");
    f.state.field3e18 = 0;
    f.world.getPetFrameUpdateTick = () => NaN;
    throws(() => f.petUpdate({}), "shell.field368");
    equal(f.events, []);
  });
  await test("pet frame update: failures keep native partial execution and never mark the tick consumed", () => {
    const f = fixture(), output = { value: 91 };
    f.state.field3e18 = 11;
    f.world.getPetFrameUpdateTick = () => 12;
    f.world.publishFrameUpdateRect = () => { throw new Error("publication failed"); };
    throws(() => f.petUpdate(output), "publication failed");
    equal([output.value, f.state.field3e18, f.raw.field98], [91, 11, 1]);
    const g = fixture(), other = { value: 91 };
    g.state.field3e18 = 11;
    let reads = 0;
    g.world.getPetFrameUpdateTick = () => {
      if (++reads === 2) throw new Error("shell unavailable");
      return 12;
    };
    throws(() => g.petUpdate(other), "shell unavailable");
    equal([other.value, g.state.field3e18, g.raw.field98], [0, 11, 1]);
  });

  await test("frame update: user gaze re-aim follows suffix heading correction only outside tolerance", () => {
    for (const delta of [-7, -6, 6, 7]) {
      const f = fixture();
      f.actor.fudgers["0x408"] = { field0: 1, field8: 0, field10: 77 };
      f.world.enableGazeDialog = true;
      const step = f.world.stepStackCommands;
      f.world.stepStackCommands = (a, context) => {
        context.callFlags.lookAtUser = true;
        context.glueBall = 1;
        return step(a, context);
      };
      f.world.checkStackPlaybackAlignment = () => delta;
      f.update();
      const changed = Math.abs(delta) > 6;
      equal([f.state.field31f8, f.actor.fudgers["0x408"].field10,
        f.actor.fudgers["0x408"].field8], changed ? [20 + delta, -20 - delta, 2] : [20, 77, 0]);
    }
  });

  await test("frame update: dialog blend reader uses canonical captured storage instead of a stale copy", () => {
    const f = fixture();
    Object.assign(f.state, { field2df4: 1, field2df0: 3, field2df8: [90, 91, 92] });
    f.actor.stackReset.capturedValues = [4, 5, 6];
    f.world.getFrameUpdateBlendFrames = a => {
      assert(a === f.actor);
      equal(a.execution.field2df4, 2);
      return a.stackReset.capturedValues;
    };
    f.update();
    equal([f.state.field3244, f.state.field3248], [5, 50]);
    equal(f.state.field2df8, [90, 91, 92]);
  });

  await test("frame update: multiple ticks return actual masks and enqueue completion after publication", () => {
    const f = fixture(), { state, actor, events, contexts, raw } = f;
    const backing = raw.words;
    equal([f.update(), f.update(), f.update(), f.update()], [0, 0, 1, 1]);
    assert(raw.words === backing);
    equal([raw.field98, raw.field90, raw.words[0]], [0, 1, ALIGN]);
    equal([state.field2f94, state.field3258, state.field3028, state.field32dc], [4, 12, 55, 20]);
    equal([state.field31b8, state.field3084, state.flag2d60, state.field31bc], [9, 9, 1, 4]);
    equal([state.field1d0, state.field1d4, actor.fudgers["0xa80"].field20, actor.fudgers["0xb38"].field20],
      [20, 30, 0, 0]);
    equal(events.slice(0, 10), ["snapshot", ["reference", 1], "core", "frame", ["alignment", 7],
      "geometry", "hold", "constraints", ["contacts", 0], "publish"]);
    equal(events.filter(e => Array.isArray(e) && e[0] === "queue"),
      [["queue", ALIGN, END], ["queue", ALIGN, END]]);
    for (let i = 0; i < events.length; i++) {
      if (Array.isArray(events[i]) && events[i][0] === "queue") equal(events[i - 1], "publish");
    }
    assert(contexts.every((c, index) => index === 0 || c !== contexts[index - 1]));
    equal(contexts[0].callFlags, { lookAtUser: false, initializeAlignment: false, initializeThrow: false });
    equal(actor.drawRect, { left: 10, top: 20, right: 30, bottom: 40 });
  });
  await test("frame update: prefix snapshots before optional reference advance and clears only native fields", () => {
    const f = fixture();
    f.state.flag2d49 = 255;
    equal(f.update(), 0);
    equal(f.events.slice(0, 2), ["snapshot", "core"]);
    equal(f.state.field31bc, 0);
    equal(f.state.field3028, 77);
    const g = fixture();
    const save = g.world.saveStackPlaybackReference;
    g.world.saveStackPlaybackReference = (...args) => {
      g.actor.drawRect.left = 1000;
      save(...args);
    };
    g.update();
    equal(g.actor.drawRect.left, 10);
  });
  await test("frame update: signed counter wraps and prediction skips only constraint/contact callbacks", () => {
    const f = fixture([]);
    f.state.field2f94 = 2147483647; f.state.field32ec = 123;
    delete f.world.constrainFrameUpdateRect; delete f.world.contactFrameUpdate;
    equal(f.update(), 1);
    equal(f.state.field2f94, -2147483648);
    equal(f.events.slice(-3), ["hold", "publish", ["queue", ALIGN, END]]);
  });
  await test("frame update: live snapshot pointers suppress contacts while null pointers retain them", () => {
    for (const snapshot of [{}, new Uint8Array(16), null]) {
      const f = fixture([]); f.state.field32ec = snapshot;
      equal(f.update(), 1);
      equal(f.events.includes("constraints"), snapshot === null);
      equal(f.events.some(e => Array.isArray(e) && e[0] === "contacts"), snapshot === null);
      assert(f.events.includes("publish"));
    }
  });
  await test("frame update: target uses two live point queries and half-open bounds for bit two", () => {
    for (const [x, y, expected] of [[0, 0, 3], [9, 9, 3], [10, 9, 1], [9, 10, 1], [-1, 2, 1]]) {
      const f = fixture([]);
      f.state.field3374 = { point: { x, y } };
      Object.assign(f.state, { field305c: 11, field3060: 12, field3064: 13 });
      f.state.field3080.fieldc = { field184: { field874: 42 } };
      let queries = 0;
      f.world.getFrameUpdateHoldPoint = (a, target) => {
        if (a === target) return { x: 20, y: 30 };
        queries++; f.events.push("target"); return target.point;
      };
      f.world.frameUpdatePointC0 = (a, p) => { p.x = 100; f.events.push("look"); };
      f.world.getFrameUpdateTargetRect = (a, ...args) => {
        equal(args, [42, 11, 12, 13]); f.events.push("bounds");
        return { left: 0, top: 0, right: 10, bottom: 10 };
      };
      equal(f.update(), expected);
      equal(queries, 2);
      equal(f.state.field3374.point, { x, y });
      equal(f.events.slice(3, 7), ["target", "look", "bounds", "target"]);
    }
  });
  await test("frame update: target-only mask two does not queue completion", () => {
    const f = fixture();
    f.state.field3374 = { point: { x: 1, y: 1 } };
    Object.assign(f.state, { field305c: 0, field3060: 0, field3064: 0 });
    f.state.field3080.fieldc = { field184: { field874: 0 } };
    f.world.frameUpdatePointC0 = () => {};
    f.world.getFrameUpdateTargetRect = () => ({ left: 0, top: 0, right: 2, bottom: 2 });
    equal(f.update(), 2);
    assert(!f.events.some(e => Array.isArray(e) && e[0] === "queue"));
  });
  await test("frame update: first blend captures Ballz before glue, writes raw offset and clamps count", () => {
    const f = fixture(), original = f.state.field3080;
    Object.assign(f.state, { field2f90: 31, field2f8c: 99, field2df0: 4, field2df8: [18, 19],
      field2f88: -1 });
    f.world.getStackPlaybackGlueBall = () => {
      f.state.field3080 = { field150: 4 }; return 2;
    };
    f.world.getFrameUpdateRawOffset = (a, resources, ...args) => {
      assert(resources === original); equal(args, [7, 18, 2]);
      return { x: -4, y: 5, z: 6 };
    };
    f.world.getFrameUpdateFrameCount = () => 2;
    equal(f.update(), 0);
    equal([f.state.field2df4, f.state.field2df0, f.state.field3244, f.state.field3248], [1, 2, 18, 33]);
    equal([f.state.field324c, f.state.field3250, f.state.field3254], [-4, 5, 6]);
    equal(f.update(), 0);
    equal([f.state.field2df4, f.state.field3244, f.state.field3248], [2, 19, 66]);
  });
  await test("frame update: completed blend selects glue geometry and corrects only large angle differences", () => {
    for (const [delta, angle] of [[6, 20], [-6, 20], [7, 27], [-7, 13]]) {
      const f = fixture();
      Object.assign(f.state, { field2df4: 2, field2df0: 2, field2f88: 5 });
      f.world.checkStackPlaybackAlignment = () => delta;
      equal(f.update(), 0);
      equal([f.state.field2df4, f.state.field3244, f.state.field3248, f.state.field31f8, f.state.field32dc],
        [3, -1, 0, angle, 20]);
      assert(f.events.some(e => Array.isArray(e) && e[0] === "geometry-ball"));
    }
  });
  await test("frame update: out-of-range blend glue falls back to ordinary geometry", () => {
    for (const ball of [-1, 3]) {
      const f = fixture();
      Object.assign(f.state, { field2df4: 1, field2df0: 1, field2f88: -1 });
      f.world.getStackPlaybackGlueBall = () => ball;
      delete f.world.checkStackPlaybackAlignment; delete f.world.moveStackPlaybackRectBall;
      equal(f.update(), 0);
      assert(f.events.includes("geometry"));
    }
  });
  await test("frame update: tracked target runs both predicates and +54 overrides +58", () => {
    for (const flag of [0, 1]) {
      const f = fixture();
      f.state.field3384 = { point: { x: 7, y: 8 } }; f.state.flag3034 = flag;
      f.world.frameUpdateCompare58 = () => { f.events.push("compare58"); return 1; };
      f.world.frameUpdateCompare54 = () => { f.events.push("compare54"); return 255; };
      f.world.frameUpdatePointC4 = (a, p, side) => { equal(p, { x: 7, y: 8 }); equal(side, -1); f.events.push("pointC4"); };
      f.world.frameUpdatePointC8 = () => { f.events.push("pointC8"); };
      f.update();
      equal(f.events.slice(3, flag ? 5 : 7), flag ? ["target", "pointC8"] : ["target", "compare58", "compare54", "pointC4"]);
    }
  });
  await test("frame update: swing pointer accepts null, zero and opaque targets with one ordered read", () => {
    for (const target of [null, 0, { swing: true }]) {
      const f = fixture();
      let reads = 0;
      Object.defineProperty(f.state, "field3364", {
        get() {
          reads++;
          f.events.push("swing-pointer");
          return reads === 1 ? target : undefined;
        },
      });
      if (target !== null && target !== 0) {
        f.world.updateFrameUpdateSwing = () => { f.events.push("swing"); };
      }
      equal(f.update(), 0);
      equal(reads, 1);
      equal(f.events.slice(3, target ? 6 : 5),
        target ? ["swing-pointer", "swing", "frame"] : ["swing-pointer", "frame"]);
    }
    const f = fixture();
    delete f.state.field3364;
    throws(f.update, "requires field3364 pointer");
    assert(!f.events.includes("frame"));
  });
  await test("frame update: secondary callback owns loop, wrapper publishes exactly the live enable bytes", () => {
    const f = fixture();
    Object.assign(f.state, { field3364: 1, field2d54: 5, field2db8: 0x12345678,
      flag2dbc: 254, field3294: -1, flag3298: 1 });
    f.world.updateFrameUpdateSwing = () => { f.events.push("swing"); };
    f.world.stepSecondaryStackCommands = (a, context) => {
      assert(context === f.contexts[0]); f.events.push("secondary");
      // Controlled external-loop effect, not a fabricated wrapper result.
      a.execution.field2db8 = 0x01020304;
      return { continuation: 0x48513c };
    };
    f.update();
    equal(f.events.slice(3, 6), ["swing", "secondary", "frame"]);
    equal([f.state.field3294, f.state.flag3298], [0x01020304, 254]);
  });
  await test("frame update: secondary count zero after callback suppresses byte copies", () => {
    const f = fixture();
    f.state.field2d54 = 1;
    f.world.stepSecondaryStackCommands = a => {
      a.execution.field2d54 = 0; return { continuation: 0x48513c };
    };
    f.update();
    assert(f.state.field3294 === undefined);
  });
  await test("frame update: positional alignment, Y then X Fudgers, hold capture, constraints and contacts", () => {
    const f = fixture();
    f.state.flag2dc4 = 1;
    f.actor.fudgers["0xb38"].field8 = 1;
    f.actor.fudgers["0xa80"].field4 = 1;
    f.world.processFrameUpdateAlignRequest = (a, c) => {
      f.events.push("position"); c.drawRect.left += 1; c.drawRect.right += 1;
    };
    f.world.internalUpdateFudger = (a, offset, input) => {
      equal(input, 0); equal(a.fudgers[`0x${offset.toString(16)}`].field20, 0);
      f.events.push(["translation", offset]);
      return offset === 0xb38 ? 3 : -2;
    };
    f.world.constrainFrameUpdateRect = (a, c) => {
      equal(c.drawRect, { left: 9, top: 23, right: 29, bottom: 43 });
      equal([a.execution.field1d0, a.execution.field1d4], [20, 30]);
      a.execution.field3068 = 16; c.drawRect.top = 24;
      f.events.push("constraints");
    };
    f.update();
    equal(f.events.slice(6), ["position", ["translation", 0xb38], ["translation", 0xa80],
      "hold", "constraints", ["contacts", 16], "publish"]);
    equal(f.actor.drawRect.top, 24);
  });
  await test("frame update: publication cannot change already computed completion mask", () => {
    const f = fixture([]);
    f.world.publishFrameUpdateRect = a => {
      f.events.push("publish"); f.raw.field90 = 2; f.raw.words[0] = 15; f.raw.words[1] = 16;
    };
    equal(f.update(), 1);
    equal(f.raw.words.slice(0, f.raw.field90), [15, 16, ALIGN]);
  });
  await test("frame update: primary call-local glue selection reaches ball geometry in the same frame", () => {
    const f = fixture([0x40000014, 1, 7]);
    f.world.enableActionScheduling = true;
    equal(f.update(), 1);
    assert(f.events.some(event => Array.isArray(event) && event[0] === "geometry-ball" && event[1] === 1));
    assert(!f.events.includes("geometry"));
    equal(f.contexts[0].glueBall, 1);
  });
  await test("frame update: repeating endBlockAlign publishes its glue ball through the real command core", () => {
    const f = fixture([0x40000055, 2, 7, 0x40000012, 8]);
    f.state.field2fc0 = 0;
    f.world.enableActionScheduling = true;
    const blocks = createNativeStackBlocks(f.actor, f.world);
    f.world.executeStackBlock = (actor, opcode, operand, context) => blocks.execute(opcode, operand, context);
    f.update(); f.events.length = 0;
    f.update();
    equal(f.contexts[1].glueBall, 1);
    equal(f.state.field31b8, 7);
    assert(f.events.some(event => Array.isArray(event) && event[0] === "glue" && event[1] === -1));
    assert(f.events.some(event => Array.isArray(event) && event[0] === "geometry-ball" && event[1] === 1));
    assert(!f.events.includes("geometry"));
  });
  await test("frame update: deferred initializers run after publication and completion on the same rectangle", () => {
    const f = fixture([0x40000004, 8, 9, 10, 0x40000005, 0x40000062]);
    f.world.enableExtendedCommands = true; f.world.enableDeferredFrameRequests = true;
    f.actor.fudgers["0x350"] = { field8: 7 };
    f.actor.fudgers["0x298"] = { field8: 6 };
    f.world.initializeFrameUpdateAlignment = (a, context) => {
      assert(context === f.contexts[0]);
      equal(context.drawRect, f.actor.drawRect);
      equal(f.raw.words[0], ALIGN);
      context.drawRect.left = -123;
      f.events.push("initialize-align");
    };
    f.world.initializeFrameUpdateThrow = (a, context) => {
      assert(context === f.contexts[0]); equal(context.drawRect.left, -123);
      f.events.push("initialize-throw");
    };
    equal(f.update(), 1);
    equal(f.events.slice(-4), ["publish", ["queue", ALIGN, END], "initialize-align", "initialize-throw"]);
    equal(f.state.flag2dc5, 0);
  });
  await test("frame update: deferred flags are captured and missing initializers fail after publication", () => {
    const f = fixture([7]); f.world.enableDeferredFrameRequests = true;
    const step = f.world.stepStackCommands;
    f.world.stepStackCommands = (actor, context) => {
      const result = step(actor, context); context.callFlags.initializeThrow = true; return result;
    };
    f.world.publishFrameUpdateRect = (actor, context) => {
      f.events.push("publish"); context.callFlags.initializeThrow = false;
    };
    throws(f.update, "requires initializeFrameUpdateThrow");
    equal(f.events.slice(-2), ["publish", ["queue", ALIGN, END]]);
    equal(f.state.field2f94, 1);
  });
  await test("frame update: missing external stages fail reached-only without falsely completing suffix", () => {
    const f = fixture();
    delete f.world.updateFrameUpdateFrame;
    throws(f.update, "requires updateFrameUpdateFrame");
    equal(f.raw.field98, 1); equal(f.state.field2f94, 1);
    assert(!f.events.includes("publish"));
    const g = fixture(); g.state.field2d54 = 1;
    throws(g.update, "requires stepSecondaryStackCommands");
    assert(!g.events.includes("frame"));
  });
  await test("frame update: asynchronous stages, unsupported core and secondary continuations fail explicitly", () => {
    const f = fixture();
    f.world.updateFrameUpdateFrame = () => Promise.resolve();
    throws(f.update, "synchronous updateFrameUpdateFrame");
    const g = fixture([0x40000002]);
    throws(g.update, "unsupported reached opcode");
    equal(g.state.field2f94, 0);
    const h = fixture();
    h.state.field2d54 = 1; h.world.stepSecondaryStackCommands = () => ({ continuation: 0x485163 });
    throws(h.update, "secondary continuation");
    const i = fixture();
    i.world.stepStackCommands = () => ({ kind: "frame", continuation: 0x48535e });
    throws(i.update, "command-core continuation");
  });
  await test("frame update: unsupported call-local producers and unsafe blend memory fail at narrow boundary", () => {
    const f = fixture();
    f.world.stepStackCommands = (a, c) => {
      c.callFlags.initializeThrow = true;
      return { kind: "empty", frame: null, continuation: 0x484a86 };
    };
    throws(f.update, "unsupported call-local initializeThrow");
    const g = fixture();
    Object.assign(g.state, { field2df4: -1, field2df0: 1 });
    throws(g.update, "blend frame index");
    equal(g.state.field2df4, 0);
  });
  await test("frame update: blend IDIV failure preserves prior native writes", () => {
    const f = fixture();
    Object.assign(f.state, { field2df0: 2, field2df8: [22], field2f88: -1 });
    f.world.getFrameUpdateRawOffset = () => ({ x: 1, y: 2, z: 3 });
    f.world.getFrameUpdateFrameCount = () => -1;
    throws(f.update, "native blend IDIV fault");
    equal([f.state.field2df4, f.state.field2df0, f.state.field3244, f.state.field3254], [1, -1, 22, 3]);
  });
  await test("frame update: published scope distinguishes original body, core and external secondary", () => {
    equal(NATIVE_FRAME_UPDATE_SCOPE, { entry: 0x4826c0, coreEntry: 0x48272f, coreContinuation: 0x484a86,
      secondaryEntry: 0x484d0e, secondaryContinuation: 0x48513c, end: 0x48535e });
  });
}
