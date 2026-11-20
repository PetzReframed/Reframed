import { createNativeGazeTargets } from "/petz/native-gaze-targets.js";

export default async function (test, equal, assert) {
  const fixture = () => {
    const model = { field87c: 2, field898: 9 };
    const resources = { fieldc: { field184: model } };
    const execution = { field3080: resources, field303c: 10, field3040: 20,
      field3044: 2, field32dc: 0, field3240: 7, field3230: 8, flag3034: 1, flag3048: 0 };
    const fudgers = Object.fromEntries(["0x1e0", "0x408", "0x4c0", "0x910", "0x9c8"]
      .map(key => [key, { field0: 0, field8: 7, field10: 99, field20: 88, field48: 123 }]));
    Object.assign(fudgers["0x408"], { field14: -60, field18: 60 });
    const actor = { execution, fudgers }, events = [];
    const rect = { left: 10, top: 20, right: 30, bottom: 40 };
    const origin = { x: 0, y: 0 };
    let api;
    const world = {
      getGazeDrawRect(value) { assert(value === actor); events.push("rect"); return rect; },
      getGazeBallOffset(value, resource, base, copy, ball) {
        assert(value === actor); assert(resource === resources); assert(copy !== rect);
        equal(copy, rect); equal(base, 0x31b8); events.push(`ball:${ball}`);
        return origin;
      },
      setEyesTarget(value, point) {
        assert(value === actor); assert(point === null); events.push("eyes:null");
        api.setEyesTarget(point);
      },
    };
    api = createNativeGazeTargets(actor, world);
    const targets = () => ["0x1e0", "0x408", "0x4c0", "0x910", "0x9c8"]
      .map(key => fudgers[key].field10);
    return { actor, execution, fudgers, model, resources, events, rect, origin, world, api, targets };
  };
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  const delta = (x, y) => ({ x: -x, y: -y });

  await test("Native gaze exposes exactly five lazy bound methods", () => {
    equal(Object.keys(createNativeGazeTargets()).sort(),
      ["resetEyes", "resetHeadEyes", "setEyesTarget", "setHeadTarget", "setTargetLocation"]);
    fails(() => createNativeGazeTargets().resetEyes(), "actor.execution");
  });
  await test("Native target location cardinal and quadrant angles use key ball nine", () => {
    for (const [x, y, expected] of [[100, 0, 64], [0, 100, 128], [-100, 0, -64],
      [0, -100, 0], [100, 100, 96], [-100, 100, -96], [-100, -100, -32], [100, -100, 32]]) {
      const f = fixture();
      equal(f.api.setTargetLocation(delta(x, y)), undefined);
      equal(f.targets(), [expected, 99, 99, 99, 99]);
      equal(f.events, ["rect", "ball:9"]);
      equal(f.fudgers["0x1e0"].field8, 2);
      equal(f.fudgers["0x1e0"].field20, 88);
      equal(f.fudgers["0x1e0"].field48, 123);
      equal(f.execution.field3240, 7);
    }
  });
  await test("Native target location rounds both signs across half-angle bounds", () => {
    for (const [y, expected] of [[12272462, 64], [12272463, 65],
      [-12272462, 64], [-12272463, 63]]) {
      const f = fixture();
      f.api.setTargetLocation(delta(1000000000, y));
      equal(f.targets()[0], expected);
    }
    const f = fixture();
    f.origin.x = 0x7fffffff;
    f.api.setTargetLocation({ x: -1, y: 0 });
    equal(f.targets()[0], -64);
    delete f.actor.fudgers;
    f.origin.x = 0;
    f.api.setTargetLocation({ x: 0, y: 0 });
    equal(f.execution.field3240, 7);
  });
  await test("Native iris truncation and reversal preserve eye X versus Y float asymmetry", () => {
    for (const sign of [1, -1]) {
      for (const reverse of [0, 1, 255]) {
        const f = fixture(); f.execution.flag3048 = reverse;
        f.api.setEyesTarget(delta(sign * 16777219, sign * 16777219));
        const multiplier = reverse ? -sign : sign;
        equal(f.targets(), [99, 99, 99, -1677721 * multiplier, -1677722 * multiplier]);
        equal(f.events, ["rect", "ball:2"]);
        equal(f.execution.field3240, 1);
      }
    }
    for (const [n, expected] of [[9, 0], [10, -1], [19, -1], [20, -2], [-9, 0], [-10, 1]]) {
      const f = fixture(); f.api.setEyesTarget(delta(n, n));
      equal(f.targets().slice(3), [expected, expected]);
    }
  });
  await test("Native float32 and FTOL low-EAX wrap at signed boundaries", () => {
    const f = fixture();
    f.api.setEyesTarget({ x: -0x7fffffff, y: -0x7fffffff });
    equal(f.targets().slice(3), [-214748364, 214748364]);
    f.execution.flag3048 = 1;
    f.api.setEyesTarget({ x: -0x7fffffff, y: -0x7fffffff });
    equal(f.targets().slice(3), [214748364, 214748364]);
    f.api.setHeadTarget({ x: -0x7fffffff, y: -0x7fffffff });
    equal(f.targets().slice(3), [214748364, 214748364]);
  });
  await test("Native head cardinal and quadrant vector projection uses binary32 deltas", () => {
    for (const [x, y, yaw, pitch] of [[100, 0, 60, 0], [0, 100, 0, 60],
      [-100, 0, -60, 0], [0, -100, 0, -60], [100, 100, 45, 45],
      [-100, 100, -45, 45], [-100, -100, -45, -45], [100, -100, 45, -45]]) {
      const f = fixture(); f.api.setHeadTarget(delta(x, y));
      equal(f.targets(), [99, yaw, pitch, Math.trunc(x / -10) || 0, Math.trunc(y / -10) || 0]);
    }
    const f = fixture(); f.api.setHeadTarget(delta(16777219, 0));
    equal(f.targets(), [99, 64, 0, -1677722, 0]);
    f.execution.flag3048 = 255; f.api.setHeadTarget(delta(100, 0));
    equal(f.targets(), [99, -60, 0, 10, 0]);
  });
  await test("Native head acuteness truncates distance, divides, wraps then clamps", () => {
    for (const [x, divisor, expected] of [[9, 10, 0], [10, 10, 6], [109, 10, 60],
      [110, 10, 64], [100, -10, -60], [110, -10, -64], [360000000, 1, -64]]) {
      const f = fixture(); f.execution.field303c = divisor;
      f.api.setHeadTarget(delta(x, 0)); equal(f.targets()[1], expected);
    }
    const f = fixture(); f.execution.field303c = 5;
    f.api.setHeadTarget(delta(3, 4)); equal(f.targets().slice(1, 3), [3, 4]);
    f.execution.field303c = 0;
    fails(() => f.api.setHeadTarget(delta(10, 0)), "division fault");
    equal(f.targets().slice(3), [-1, 0]); equal(f.execution.field3240, 1);
    f.execution.field303c = -1;
    fails(() => f.api.setHeadTarget({ x: -0x7fffffff, y: 0 }), "division fault");
  });
  await test("Native head mode-one side and signed absolute alignment branches", () => {
    for (const [alignment, side, expected] of [[0, -1, 68], [0, 0, 60], [0, 1, 60],
      [64, 0, -4], [65, 0, 3], [-64, 0, 124], [-65, 0, -123],
      [128, -1, -60], [-0x80000000, 0, 60]]) {
      const f = fixture(); Object.assign(f.execution, { field3044: 1, field32dc: alignment });
      f.api.setHeadTarget(delta(100, 0), side); equal(f.targets()[1], expected);
    }
    const f = fixture(); f.execution.field3044 = 1;
    fails(() => f.api.setHeadTarget(delta(100, 0)), "side");
    f.execution.field3044 = 3;
    f.execution.field32dc = 0x7fffffff;
    f.api.setHeadTarget(delta(-100, 0));
    equal(f.targets()[1], -59);
  });
  await test("Native seam clamps compare upper limit on both branches and use captured aliases", () => {
    for (const [x, alignment, lower, upper, expected] of [
      [100, -100, -60, 60, 60], [100, -70, -60, 60, -126],
      [-100, 100, -60, 60, -60], [-100, 70, -60, 60, 126],
      [-100, 100, -60, -170, 96], [-100, 100, 100, 60, 96],
    ]) {
      const f = fixture(); Object.assign(f.execution, { field3044: 0, field32dc: alignment });
      Object.assign(f.fudgers["0x408"], { field14: lower, field18: upper });
      f.api.setHeadTarget(delta(x, 0)); equal(f.targets()[1], expected);
    }
    const f = fixture(); Object.assign(f.execution, { field3044: 0, field32dc: -100 });
    const original = f.world.getGazeDrawRect;
    f.world.getGazeDrawRect = value => {
      f.fudgers["0x408"].field18 = 17; return original(value);
    };
    f.api.setHeadTarget(delta(100, 0));
    equal(f.targets()[1], 60); equal(f.fudgers["0x408"].field18, 17);
    assert(!Object.hasOwn(f.execution, "field41c") && !Object.hasOwn(f.execution, "field420"));
  });
  await test("Native zero vector skips acuteness alignment side and only reads final mode", () => {
    const f = fixture(); delete f.execution.field303c; delete f.execution.field32dc;
    for (const mode of [0, 1, 2]) {
      f.execution.field3044 = mode;
      f.api.setHeadTarget({ x: 0, y: 0 });
      equal(f.targets(), [99, 0, 0, 0, 0]);
    }
  });
  await test("Native null branches skip resources flags mode and unread side", () => {
    const f = fixture(); f.actor.execution = {};
    f.api.setEyesTarget(null);
    equal(f.targets(), [99, 99, 99, 0, 0]);
    f.api.setHeadTarget(null);
    equal(f.targets(), [99, 0, 0, 0, 0]); equal(f.events, []);
    equal(f.actor.execution, { field3240: 1 });
    delete f.fudgers["0x408"].field14;
    fails(() => f.api.setHeadTarget(null), "head lower limit");
    fails(() => f.api.setEyesTarget(undefined), "execution.field3080");
  });
  await test("Native draw copy reads receiver before bottom and model after bottom", () => {
    const f = fixture(); const point = { x: 0, y: 0 };
    const replacement = { fieldc: { field184: { field87c: 44 } } };
    Object.defineProperty(f.rect, "bottom", { get() {
      f.execution.field3080 = replacement;
      f.resources.fieldc.field184 = { field87c: 33 };
      return 40;
    } });
    f.world.getGazeBallOffset = (a, resources, base, copy, ball) => {
      assert(a === f.actor); assert(resources === f.resources); equal(base, 0x31b8);
      equal(copy, { left: 10, top: 20, right: 30, bottom: 40 }); equal(ball, 33);
      point.x = -100; point.y = -200;
      f.execution.flag3048 = 1;
      f.rect.left = 77; assert(copy.left === 10);
      return { x: 0, y: 0 };
    };
    f.api.setEyesTarget(point);
    equal(f.targets().slice(3), [10, 20]);
    assert(f.execution.field3080 === replacement);
  });
  await test("Native callbacks mutate target and acuteness before head observations", () => {
    const f = fixture(); const point = { x: 99, y: 99 };
    f.world.getGazeBallOffset = () => {
      point.x = -100; point.y = 0; f.execution.field303c = 20;
      f.execution.field3044 = 1; f.execution.field32dc = 10;
      return { x: 0, y: 0 };
    };
    f.api.setHeadTarget(point, 1); equal(f.targets(), [99, 20, 0, -10, 0]);
  });
  await test("Native head field and Fudger stores keep native ordering and reread mode", () => {
    const f = fixture(), order = [];
    for (const key of ["0x408", "0x4c0", "0x910", "0x9c8"]) {
      f.actor.fudgers[key] = new Proxy(f.fudgers[key], {
        get(state, field) { order.push(`${key}:get:${field}`); return state[field]; },
        set(state, field, value) { order.push(`${key}:set:${field}`); state[field] = value; return true; },
      });
    }
    f.actor.execution = new Proxy(f.execution, {
      get(state, key) { order.push(`get:${key}`); return state[key]; },
      set(state, key, value) { order.push(`set:${key}`); state[key] = value; return true; },
    });
    f.api.setHeadTarget(null);
    equal(order, ["0x408:get:field14", "0x408:get:field18",
      ...["0x408", "0x4c0", "0x910", "0x9c8"].flatMap(k =>
        [`${k}:get:field0`, `${k}:set:field10`, `${k}:set:field8`]), "set:field3240"]);
    order.length = 0; let modeReads = 0;
    Object.defineProperty(f.execution, "field3044", { get() { return ++modeReads === 1 ? 2 : 0; } });
    f.execution.field32dc = -100;
    f.api.setHeadTarget(delta(100, 0));
    equal(modeReads, 2); equal(f.targets()[1], 60);
    assert(order.indexOf("set:field3240") < order.indexOf("get:field303c"));
  });
  await test("Native resets preserve head targets and perform stores before virtual eyes reset", () => {
    const f = fixture(); f.api.resetEyes();
    equal(f.execution.field3240, 1); equal(f.execution.field3230, 0);
    equal(f.targets(), [99, 99, 99, 99, 99]); equal(f.events, []);
    f.world.setEyesTarget = (a, point) => {
      assert(a === f.actor); assert(point === null);
      equal(f.execution.field303c, 20); equal(f.execution.field3240, 1);
      equal(f.execution.field3230, 0); equal(f.execution.flag3034, 0);
      equal(f.targets(), [99, 99, 99, 99, 99]); f.api.setEyesTarget(point);
    };
    f.api.resetHeadEyes(); equal(f.targets(), [99, 99, 99, 0, 0]);
    equal(f.execution.flag3048, 0);
  });
  await test("Native unsupported data and asynchronous callbacks fail only when reached", () => {
    const f = fixture(); f.world.getGazeDrawRect = () => Promise.resolve(f.rect);
    f.api.setEyesTarget(null); f.api.resetEyes();
    fails(() => f.api.setEyesTarget({ x: 0, y: 0 }), "synchronous getGazeDrawRect");
    f.world.getGazeDrawRect = () => f.rect;
    f.world.getGazeBallOffset = () => Promise.resolve({ x: 0, y: 0 });
    fails(() => f.api.setTargetLocation({ x: 0, y: 0 }), "synchronous getGazeBallOffset");
    f.world.getGazeBallOffset = () => ({ x: 0, y: 0 });
    fails(() => f.api.setTargetLocation(null), "target point");
    fails(() => f.api.setEyesTarget({ x: .5, y: 0 }), "point.x");
    delete f.model.field87c;
    fails(() => f.api.setEyesTarget({ x: 0, y: 0 }), "field87c");
    f.api.setTargetLocation({ x: 0, y: 0 });
    f.world.setEyesTarget = () => Promise.resolve();
    fails(() => f.api.resetHeadEyes(), "synchronous setEyesTarget");
    equal(f.execution.flag3034, 0); equal(f.execution.field303c, 20);
    delete f.world.setEyesTarget;
    fails(() => f.api.resetHeadEyes(), "requires setEyesTarget");
  });
  await test("Native gaze aims reuse angular Fudger normalization without changing current state", () => {
    const f = fixture(); f.fudgers["0x910"].field0 = 1;
    f.fudgers["0x9c8"].field0 = 2;
    f.api.setEyesTarget(delta(2000, -2000));
    equal(f.targets().slice(3), [56, -56]);
    for (const key of ["0x910", "0x9c8"]) {
      equal(f.fudgers[key].field8, 2); equal(f.fudgers[key].field20, 88);
      equal(f.fudgers[key].field48, 123);
    }
    delete f.fudgers["0x9c8"];
    fails(() => f.api.setEyesTarget(null), "0x9c8");
    equal(f.fudgers["0x910"].field10, 0);
  });
}
