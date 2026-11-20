import { createNativeFrameGeometry } from "/petz/native-frame-geometry.js";
import { createNativeStackCommandStep } from "/petz/native-stack-playback.js";

export default async function(test, equal, assert) {
  const CURRENT = 0x31b8, REFERENCE = 0x3084;
  const key = offset => `field${offset.toString(16)}`;
  function fixture() {
    const execution = {};
    for (const base of [CURRENT, REFERENCE]) {
      for (let offset = 0; offset < 0xe4; offset += 4) execution[key(base + offset)] = 0;
      execution[key(base + 0xa0)] = -1;
      execution[key(base + 0xe8)] = 0;
      execution[key(base + 0x100)] = 100;
    }
    execution.field31b8 = 4;
    execution.field3084 = 3;
    for (const [index, offset] of [0x40, 0x44, 0x48, 0x4c].entries()) {
      execution[key(CURRENT + offset)] = [120, 2, 3, 4][index];
      execution[key(REFERENCE + offset)] = [30, 8, 9, 10][index];
    }
    const resources = { field8: 1, field322c: 0 };
    const actor = { execution, stackReset: { resources } };
    const current = { points: [[12, 8, 9]], bounds: { left: -10, top: -20 } };
    const reference = { points: [[5, 6, 15]], bounds: { left: -15, top: -10 } };
    const currentBounds = [-10, -20, 30, 40], referenceBounds = [-15, -10, 20, 50];
    const data = { field158: 3, field154: 5, field144: [0, 0, 0, 0, 10] };
    data.field4 = data;
    const context = { rect: { left: 100, top: 200, right: 130, bottom: 240 }, tick: 1 };
    const calls = [];
    const world = {
      getFrameGeometryPose(a, resource, base) {
        assert(this === world && a === actor && resource === resources);
        calls.push(["pose", base]);
        const bounds = base === CURRENT ? currentBounds : referenceBounds;
        for (const [index, offset] of [0x104, 0x108, 0x10c, 0x110].entries()) {
          execution[key(base + offset)] = bounds[index];
        }
        return base === CURRENT ? current : reference;
      },
      getFrameGeometryData(a) {
        assert(this === world && a === actor);
        return data;
      },
    };
    return { actor, execution, resources, current, reference, currentBounds, referenceBounds,
      data, context, calls, world, geometry: createNativeFrameGeometry(actor, world) };
  }
  function throws(work, fragment) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${fragment}`);
    assert(error.message.includes(fragment), error.message);
    return error;
  }

  await test("frame geometry: gaze offset reuses the Cartesian pose and signed draw origin", () => {
    const f = fixture();
    equal(f.geometry.getGazeBallOffset(f.actor, f.resources, CURRENT, f.context.rect, 0), { x: 122, y: 228 });
    equal(f.calls, [["pose", CURRENT]]);
    equal(f.geometry.getGazeBallOffset(f.actor, f.resources, CURRENT,
      { left: 2147483647, top: -2147483648 }, 0), { x: -2147483627, y: -2147483620 });
    throws(() => f.geometry.getGazeBallOffset(f.actor, f.resources, CURRENT, f.context.rect, 1), "Cartesian ball");
  });

  await test("frame geometry: focus uses signed trig products, truncation and odd dimensions", () => {
    const f = fixture(), origin = { x: 100, y: 200 };
    Object.assign(f.execution, { field31f8: -64, field31fc: 0 });
    equal(f.geometry.makeFocusRect(f.actor, origin, 3, 4, 2), { left: 101, top: 198, right: 103, bottom: 202 });
    f.execution.field31fc = 64;
    equal(f.geometry.makeFocusRect(f.actor, origin, 3, 4, 2), { left: 99, top: 196, right: 101, bottom: 200 });
    equal(f.geometry.makeFocusRect(f.actor, origin, -3, -4, -2), { left: 101, top: 204, right: 99, bottom: 200 });
    Object.assign(f.execution, { field31f8: 64, field31fc: 0 });
    equal(f.geometry.makeFocusRect(f.actor, { x: 0, y: 0 }, 200000, 0, 1),
      { left: -103392, top: 0, right: 96608, bottom: 0 });
    throws(() => f.geometry.makeFocusRect(f.actor, origin, 3, 4, 0), "IDIV");
    throws(() => f.geometry.makeFocusRect(f.actor, origin, -2147483648, 0, -1), "IDIV");
  });

  await test("frame geometry: focus captures draw rectangle before Ballz and projects the supplied ball", () => {
    const f = fixture();
    Object.assign(f.execution, { field31f8: 64, field31fc: 0, field3080: null });
    f.world.getFrameGeometryDrawRect = a => {
      assert(a === f.actor);
      f.execution.field3080 = f.resources;
      return f.context.rect;
    };
    const getPose = f.world.getFrameGeometryPose;
    f.world.getFrameGeometryPose = (...args) => {
      f.context.rect.left = 900;
      return getPose.call(f.world, ...args);
    };
    equal(f.geometry.makeFocusRectBall(f.actor, 0, 101, 51, 2),
      { left: 16, top: 203, right: 116, bottom: 253 });
    equal(f.calls, [["pose", CURRENT]]);
  });

  await test("frame geometry: bounds translation temporarily overrides reference rotation", () => {
    const f = fixture(), { actor, execution, context, world, geometry, calls } = f;
    const rawPose = world.getFrameGeometryPose;
    execution.field30d4 = 0x123456ff;
    world.getFrameGeometryPose = function(a, resource, base) {
      if (base === REFERENCE) {
        equal([execution.field30c4, execution.field30c8, execution.field30cc, execution.field30d0],
          [120, 2, 3, 4]);
        equal(execution.field30d4, 0x12345601);
      }
      return rawPose.call(this, a, resource, base);
    };
    const rect = context.rect;
    equal(geometry.moveStackPlaybackRect(actor, context), undefined);
    equal(context.rect, { left: 105, top: 190, right: 145, bottom: 250 });
    assert(context.rect === rect);
    equal([execution.field30c4, execution.field30c8, execution.field30cc, execution.field30d0],
      [30, 8, 9, 10]);
    equal(execution.field30d4, 0x12345600);
    equal(execution.field3188, -15);
    equal(calls, [["pose", CURRENT], ["pose", REFERENCE]]);
  });

  await test("frame geometry: equality is exactly 57 raw DWORDs and bypasses observations", () => {
    const { actor, execution, geometry } = fixture();
    for (let offset = 0; offset < 0xe4; offset += 4) {
      execution[key(REFERENCE + offset)] = execution[key(CURRENT + offset)];
    }
    execution[key(CURRENT + 0xe4)] = NaN;
    execution[key(REFERENCE + 0xe4)] = 17;
    actor.stackReset = null;
    equal(geometry.moveStackPlaybackRect(actor, null), undefined);
    equal(geometry.moveStackPlaybackRectBall(actor, null, null, NaN), undefined);
    execution[key(CURRENT + 0xe0)] = 1;
    throws(() => geometry.moveStackPlaybackRect(actor, null), "stackReset.resources");
  });

  await test("frame geometry: compare stops on the first unequal word", () => {
    const { actor, execution, context, geometry } = fixture();
    execution[key(CURRENT + 0x20)] = NaN;
    execution[key(REFERENCE + 0x20)] = NaN;
    geometry.moveStackPlaybackRect(actor, context);
    equal(context.rect, { left: 105, top: 190, right: 145, bottom: 250 });
  });

  await test("frame geometry: glue move pins screen coordinates and adjusts optional z", () => {
    const { actor, execution, resources, context, geometry, calls } = fixture();
    execution[key(REFERENCE + 0xe8)] = 1;
    execution[key(CURRENT + 0xe8)] = NaN;
    geometry.moveStackPlaybackRectBall(actor, resources, context, 0);
    equal(context.rect, { left: 98, top: 188, right: 138, bottom: 248 });
    equal(execution[key(CURRENT + 0x100)], 106);
    equal(calls, [["pose", REFERENCE], ["pose", CURRENT], ["pose", CURRENT]]);
  });

  await test("frame geometry: ball move retains second-call dimensions and live pose z", () => {
    const { actor, execution, resources, context, geometry, world, reference } = fixture();
    execution[key(CURRENT + 0xe8)] = 1;
    const rawPose = world.getFrameGeometryPose;
    let currentCalls = 0;
    world.getFrameGeometryPose = function(a, resource, base) {
      const result = rawPose.call(this, a, resource, base);
      if (base === CURRENT && ++currentCalls === 2) {
        execution[key(CURRENT + 0x10c)] = 900;
        execution[key(CURRENT + 0x110)] = 800;
        reference.points[0] = [777, 888, 29];
      }
      return result;
    };
    geometry.moveStackPlaybackRectBall(actor, resources, context, 0);
    equal(context.rect, { left: 98, top: 188, right: 138, bottom: 248 });
    equal(execution[key(CURRENT + 0x100)], 120);
    equal(execution[key(CURRENT + 0x10c)], 900);
  });

  await test("frame geometry: unglued z is unread and resources are captured explicitly", () => {
    const { actor, resources, current, reference, execution, context, geometry } = fixture();
    current.points[0][2] = NaN;
    reference.points[0][2] = NaN;
    execution[key(CURRENT + 0x100)] = NaN;
    actor.stackReset.resources = { field8: 999, field322c: 998 };
    geometry.moveStackPlaybackRectBall(actor, resources, context, 0);
    equal(context.rect, { left: 98, top: 188, right: 138, bottom: 248 });
    assert(Number.isNaN(execution[key(CURRENT + 0x100)]));
  });

  await test("frame geometry: MoveFrameRect dispatches its explicit BallState glue selector", () => {
    const { actor, execution, context, geometry, calls, resources } = fixture();
    execution[key(CURRENT + 0xa0)] = 0;
    resources.field322c = 999;
    geometry.moveStackPlaybackRect(actor, context);
    equal(context.rect, { left: 98, top: 188, right: 138, bottom: 248 });
    equal(calls, [["pose", REFERENCE], ["pose", CURRENT], ["pose", CURRENT]]);
    equal(execution.field30c4, 30);
  });

  await test("frame geometry: optional native receiver is captured once before state comparison", () => {
    for (const glue of [-1, 0]) {
      const f = fixture(), captured = { native: true }, replacement = { native: false };
      f.execution.field3080 = captured;
      f.execution[key(CURRENT + 0xa0)] = glue;
      const rawPose = f.world.getFrameGeometryPose;
      let captures = 0, observed = 0;
      f.world.getFrameGeometryResources = function(a) {
        assert(this === f.world && a === f.actor);
        captures++;
        return a.execution.field3080;
      };
      f.world.getFrameGeometryPose = function(a, resource, base) {
        assert(resource === captured);
        observed++;
        a.execution.field3080 = replacement;
        return rawPose.call(this, a, f.resources, base);
      };
      f.geometry.moveStackPlaybackRect(f.actor, f.context);
      equal(captures, 1);
      equal(observed, glue < 0 ? 2 : 3);
      equal(f.context.rect, glue < 0
        ? { left: 105, top: 190, right: 145, bottom: 250 }
        : { left: 98, top: 188, right: 138, bottom: 248 });
      equal(f.geometry.getStackPlaybackGlueBall(f.actor, -1), 0);
      f.geometry.moveStackPlaybackRectBall(f.actor, captured, f.context, 0);
      equal(captures, 1);
    }
    const f = fixture();
    let captured = false;
    const frame = f.execution.field31b8;
    Object.defineProperty(f.execution, "field31b8", {
      get() { assert(captured, "Native receiver must precede the first comparison"); return frame; },
    });
    f.world.getFrameGeometryResources = () => { captured = true; return f.resources; };
    f.geometry.moveStackPlaybackRect(f.actor, f.context);
    f.world.getFrameGeometryResources = () => Promise.resolve(f.resources);
    throws(() => f.geometry.moveStackPlaybackRect(f.actor, f.context), "synchronous getFrameGeometryResources");
  });

  await test("frame geometry: screen and depth arithmetic wrap signed i32", () => {
    const f = fixture();
    f.context.rect.left = -2147483648;
    f.context.rect.top = -2147483648;
    f.execution[key(CURRENT + 0xe8)] = 1;
    f.execution[key(CURRENT + 0x100)] = 2147483647;
    f.geometry.moveStackPlaybackRectBall(f.actor, f.resources, f.context, 0);
    equal(f.context.rect, { left: 2147483646, top: 2147483636, right: -2147483610, bottom: -2147483600 });
    equal(f.execution[key(CURRENT + 0x100)], -2147483643);
  });

  await test("frame geometry: glue range is signed and default is not clamped", () => {
    const { actor, resources, geometry } = fixture();
    resources.field8 = 2;
    resources.field322c = 77;
    for (const selector of [0, 1]) equal(geometry.getStackPlaybackGlueBall(actor, selector), selector);
    for (const selector of [-2147483648, -1, 2, 2147483647]) {
      equal(geometry.getStackPlaybackGlueBall(actor, selector), 77);
    }
    resources.field322c = -9;
    resources.field8 = NaN;
    equal(geometry.getStackPlaybackGlueBall(actor, -1), -9);
    throws(() => geometry.getStackPlaybackGlueBall(actor, 0), "resources.field8");
  });

  await test("frame geometry: optional glue readers preserve lazy count and fresh default order", () => {
    const { actor, execution, world, geometry } = fixture(), events = [];
    actor.stackReset = null;
    execution.field322c = 17;
    world.getFrameGeometryResources = () => { throw new Error("Not a GetGlueBall reader"); };
    world.getFrameGeometryBallCount = function(a) {
      assert(this === world && a === actor);
      events.push("count");
      a.execution.field322c = -9;
      return 2;
    };
    world.getFrameGeometryDefaultGlueBall = function(a) {
      assert(this === world && a === actor);
      events.push("default");
      return a.execution.field322c;
    };
    equal(geometry.getStackPlaybackGlueBall(actor, -1), 17);
    equal(events, ["default"]);
    events.length = 0;
    equal(geometry.getStackPlaybackGlueBall(actor, 1), 1);
    equal(events, ["count"]);
    events.length = 0;
    equal(geometry.getStackPlaybackGlueBall(actor, 2), -9);
    equal(events, ["count", "default"]);
  });

  await test("frame geometry: glue reader overrides independently retain legacy fallbacks", () => {
    const f = fixture();
    f.world.getFrameGeometryBallCount = a => {
      a.stackReset.resources = { field8: 3, field322c: 27 };
      return 1;
    };
    equal(f.geometry.getStackPlaybackGlueBall(f.actor, 1), 27);
    delete f.world.getFrameGeometryBallCount;
    f.world.getFrameGeometryDefaultGlueBall = () => -7;
    equal(f.geometry.getStackPlaybackGlueBall(f.actor, 2), 2);
    equal(f.geometry.getStackPlaybackGlueBall(f.actor, 3), -7);
    delete f.world.getFrameGeometryDefaultGlueBall;
    Object.defineProperty(f.actor.stackReset.resources, "field8", {
      get() {
        f.actor.stackReset.resources = { field8: 100, field322c: 39 };
        return 0;
      },
    });
    equal(f.geometry.getStackPlaybackGlueBall(f.actor, 0), 39);
  });

  await test("frame geometry: glue reader validation is synchronous and branch-local", () => {
    const { actor, world, geometry } = fixture();
    world.getFrameGeometryBallCount = () => Promise.resolve(2);
    world.getFrameGeometryDefaultGlueBall = () => -12;
    equal(geometry.getStackPlaybackGlueBall(actor, -1), -12);
    throws(() => geometry.getStackPlaybackGlueBall(actor, 0), "synchronous getFrameGeometryBallCount");
    world.getFrameGeometryBallCount = () => 2;
    world.getFrameGeometryDefaultGlueBall = () => Promise.resolve(0);
    equal(geometry.getStackPlaybackGlueBall(actor, 1), 1);
    throws(() => geometry.getStackPlaybackGlueBall(actor, 2), "synchronous getFrameGeometryDefaultGlueBall");
    world.getFrameGeometryBallCount = () => NaN;
    throws(() => geometry.getStackPlaybackGlueBall(actor, 0), "signed getFrameGeometryBallCount result");
    world.getFrameGeometryDefaultGlueBall = () => 2147483648;
    throws(() => geometry.getStackPlaybackGlueBall(actor, -1), "signed getFrameGeometryDefaultGlueBall result");
  });

  await test("frame geometry: alignment searches both frame ranges and never normalizes", () => {
    const { actor, data, geometry } = fixture();
    const other = { field158: -2, field154: 2, field144: [-120, 9999], field4: data };
    data.field4 = other;
    data.field144[0] = 120;
    equal(geometry.checkStackPlaybackAlignment(actor, 3, -2), 240);
    equal(geometry.checkStackPlaybackAlignment(actor, -2, 3), -240);
    equal(geometry.checkStackPlaybackAlignment(actor, 3, -1), 0);
    equal(geometry.checkStackPlaybackAlignment(actor, -1, 3), 0);
    data.field144[0] = -2147483648;
    other.field144[0] = 1;
    equal(geometry.checkStackPlaybackAlignment(actor, 3, -2), 2147483647);
  });

  await test("frame geometry: lazy headings load and release before final subtraction", () => {
    const { actor, data, geometry, world } = fixture(), events = [];
    data.field144[0] = 9998;
    data.field144[4] = 9998;
    world.loadFrameGeometryRawFrame = function(a, node, frame) {
      assert(this === world && a === actor && node === data);
      events.push(["load", frame]);
      node.field144[frame - node.field158] = frame === 7 ? 17 : 8;
      if (frame === 3) node.field144[4] = 18;
      return { frame };
    };
    world.releaseFrameGeometryRawFrame = function(a, node, frame, lease) {
      assert(this === world && a === actor && node === data);
      equal(lease, { frame });
      events.push(["release", frame]);
    };
    equal(geometry.checkStackPlaybackAlignment(actor, 7, 3), 10);
    equal(events, [["load", 7], ["release", 7], ["load", 3], ["release", 3]]);
    events.length = 0;
    data.field144[0] = 9998;
    equal(geometry.checkStackPlaybackAlignment(actor, 3, 3), 0);
    equal(events, [["load", 3], ["release", 3]]);
  });

  await test("frame geometry: invalid ranges fail before lazy acquisition", () => {
    const { actor, data, geometry } = fixture();
    data.field144[0] = 9998;
    const error = throws(() => geometry.checkStackPlaybackAlignment(actor, 3, 8), "0x24");
    equal(error.nativeCode, 0x24);
    throws(() => geometry.checkStackPlaybackAlignment(actor, 2, 3), "frame 2");
    const broken = { field158: 100, field154: 1, field144: [0] };
    broken.field4 = broken;
    data.field4 = broken;
    throws(() => geometry.checkStackPlaybackAlignment(actor, 9, 3), "ring returning to its head");
  });

  await test("frame geometry: required raw observations reject missing and async readers", () => {
    const f = fixture();
    throws(() => f.geometry.getStackPlaybackGlueBall({}, 0), "bound actor");
    f.world.getFrameGeometryPose = () => Promise.resolve(f.current);
    throws(() => f.geometry.moveStackPlaybackRect(f.actor, f.context), "synchronous getFrameGeometryPose");
    f.world.getFrameGeometryData = () => Promise.resolve(f.data);
    throws(() => f.geometry.checkStackPlaybackAlignment(f.actor, 7, 3), "synchronous getFrameGeometryData");
    const g = fixture();
    g.current.points[0][0] = 32768;
    throws(() => g.geometry.moveStackPlaybackRectBall(g.actor, g.resources, g.context, 0), "signed-short");
    throws(() => g.geometry.moveStackPlaybackRectBall(g.actor, g.resources, g.context, -1), "signed ball");
    g.data.field144[0] = 9998;
    throws(() => g.geometry.checkStackPlaybackAlignment(g.actor, 3, 3), "loadFrameGeometryRawFrame");
    g.world.loadFrameGeometryRawFrame = () => ({});
    g.world.releaseFrameGeometryRawFrame = () => Promise.resolve();
    throws(() => g.geometry.checkStackPlaybackAlignment(g.actor, 3, 3), "synchronous releaseFrameGeometryRawFrame");
  });

  await test("frame geometry: command-core alignment executes real rectangle and angle arithmetic", () => {
    const { actor, execution, resources, context, geometry, world, calls } = fixture();
    Object.assign(execution, { flag2d60: 0, field2d64: 0 });
    execution[key(REFERENCE + 0xe8)] = 1;
    Object.assign(actor.stackReset, { activeStack: "main", stacks: {
      main: { words: [0x40000003, 7, 8], field98: 0, field90: 3 },
    } });
    Object.assign(world, geometry, {
      saveStackPlaybackReference(a, increment) {
        assert(a === actor);
        equal(increment, 0);
        equal(execution.field31f8, -126);
        equal(context.rect, { left: 103, top: 178, right: 143, bottom: 238 });
        for (let offset = 0; offset < 0xe4; offset += 4) {
          execution[key(REFERENCE + offset)] = execution[key(CURRENT + offset)];
        }
      },
    });
    equal(createNativeStackCommandStep(actor, world).stepCommands(context),
      { kind: "frame", frame: 8, continuation: 0x484a86 });
    equal(execution.field31b8, 8);
    equal(execution.field3084, 7);
    equal(execution.field31f8, -126);
    equal(execution[key(CURRENT + 0x100)], 106);
    assert(actor.stackReset.resources === resources);
    equal(calls, [["pose", CURRENT], ["pose", REFERENCE],
      ["pose", REFERENCE], ["pose", CURRENT], ["pose", CURRENT]]);
  });
}
