import { createNativeFrameRequests } from "/petz/native-frame-requests.js";

// JSON-safe integration input; callbacks below are explicit fixture observations,
// never a replacement for the embedding application's recursive PopScript.
export const nativeFrameRequestFixture = {
  rect: { left: 10, top: 20, right: 20, bottom: 30 },
  execution: { flag2dc4: 0, field2dc8: 0, field2dcc: 30, field2dd0: 18,
    field32ec: 0, field3364: 0, field3038: 9 },
  words: [5, 6, 7, 0x40000001],
  pose: { points: [[7, -3, 0]], bounds: { left: -2, top: -8 } },
  globals: { field2f8: 310, field2fc: -190, field300: 100,
    field304: 10, field308: 80, field30c: 40 },
  expected: { alignment: { field2dd4: 3.6666667461395264, field2dd8: -2.3333332538604736,
    field2de8: 3 }, processedRect: { left: 21, top: 14, right: 31, bottom: 24 },
  throw: { steps: 2, xIncrement: 10, yIncrement: -6, xDecayValue: 86, yDecayValue: -83 } },
};

export default async function (test, equal, assert) {
  const json = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const copy = value => JSON.parse(JSON.stringify(value));
  const fails = (work, part) => {
    let caught;
    try { work(); } catch (error) { caught = error; }
    assert(caught && caught.message.includes(part), `Expected ${part}, got ${caught?.message}`);
    return caught;
  };
  const double = (s, lo, hi) => {
    const bits = new DataView(new ArrayBuffer(8));
    bits.setUint32(0, s[lo], true); bits.setUint32(4, s[hi], true);
    return bits.getFloat64(0, true);
  };
  const fixture = (words = nativeFrameRequestFixture.words) => {
    const stack = { field84: -1, field90: words.length, field98: 0, savedPositions: [], words: [...words] };
    const actor = { execution: copy(nativeFrameRequestFixture.execution),
      stackReset: { activeStack: "main", stacks: { main: stack } },
      fudgers: Object.fromEntries(Array.from({ length: 59 }, (_, i) =>
        [`0x${(0x1e0 + i * 0xb8).toString(16)}`, { field7c: 0 }])) };
    const world = {}, rect = copy(nativeFrameRequestFixture.rect), events = [];
    return { actor, stack, world, rect, events, api: createNativeFrameRequests(actor, world) };
  };
  const alignment = f => {
    const snapshot = {}, resource = {};
    f.actor.execution.field3080 = resource;
    Object.assign(f.world, {
      captureFrameRequestState(a, mode) {
        assert(this === f.world && a === f.actor); json(mode, 1);
        f.events.push("capture"); return snapshot;
      },
      advanceFrameRequestPrediction(a) {
        assert(a === f.actor); assert(a.execution.field32ec === snapshot);
        f.events.push("advance");
      },
      getFrameRequestRect(a) { assert(a === f.actor); f.events.push("rect"); return f.rect; },
      getFrameGeometryPose(a, receiver, base) {
        assert(a === f.actor && receiver === resource); json(base, 0x31b8);
        f.events.push("pose"); return copy(nativeFrameRequestFixture.pose);
      },
      restoreFrameRequestState(a, value) {
        assert(a === f.actor && value === snapshot); f.events.push("restore");
      },
      releaseFrameRequestState(a, value, mode) {
        assert(a === f.actor && value === snapshot); json(mode, 1); f.events.push("release");
      },
    });
    return { snapshot, resource };
  };
  const throwSetup = f => {
    f.actor.fudgers["0x350"] = { field0: 0, field20: 20, field7c: 0 };
    f.actor.fudgers["0x298"] = { field0: 0, field20: -12, field7c: 0 };
    f.world.getFrameRequestGlobals = function (a) {
      assert(this === f.world && a === f.actor); f.events.push("globals");
      return copy(nativeFrameRequestFixture.globals);
    };
  };
  const resettable = () => ({ field50: 11, field54: 12, field40: 13, field44: 14,
    field60: 15, field64: 16, field30: 0x7fffffff });

  await test("frame requests expose exactly the three native entries", () => {
    json(Object.keys(createNativeFrameRequests()), [
      "processAlignRequest", "initializeAlignRequest", "initializeThrowRequest"]);
  });
  await test("frame request finite Cartesian alignment and fractional processing fixture", () => {
    const f = fixture(); alignment(f);
    f.actor.fudgers["0x1e0"] = { field7c: 1, field0: 0, field20: 3, field78: 15 };
    equal(f.api.initializeAlignRequest(null), undefined);
    json(f.events, ["capture", "advance", "advance", "advance", "rect", "pose", "restore", "release"]);
    json(f.rect, nativeFrameRequestFixture.rect);
    json([f.stack.field98, f.stack.field84, f.stack.savedPositions], [0, -1, [0]]);
    json(double(f.actor.fudgers["0x1e0"], "field90", "field94"), -4);
    json(Object.fromEntries(Object.keys(nativeFrameRequestFixture.expected.alignment)
      .map(key => [key, f.actor.execution[key]])), nativeFrameRequestFixture.expected.alignment);
    json([f.actor.execution.flag2dc4, f.actor.execution.field32ec], [1, 0]);
    for (let i = 0; i < 3; i++) equal(f.api.processAlignRequest(f.rect), undefined);
    json(f.rect, nativeFrameRequestFixture.expected.processedRect);
    json([f.actor.execution.field2ddc, f.actor.execution.field2de0,
      f.actor.execution.field2de4, f.actor.execution.flag2dc4], [11, -7, 3, 0]);
  });
  await test("throw uses native align helpers, eight globals reads and independent decay values", () => {
    const f = fixture(); throwSetup(f);
    equal(f.api.initializeThrowRequest(undefined), undefined);
    json(f.events, Array(8).fill("globals"));
    const x = f.actor.fudgers["0xa80"], y = f.actor.fudgers["0xb38"];
    json({ steps: f.actor.fudgers["0x350"].field80,
      xIncrement: double(f.actor.fudgers["0x350"], "field90", "field94"),
      yIncrement: double(f.actor.fudgers["0x298"], "field90", "field94"),
      xDecayValue: double(x, "field28", "field2c"), yDecayValue: double(y, "field28", "field2c") },
    nativeFrameRequestFixture.expected.throw);
    json([x.field8, x.field74, x.field98, y.field8, y.field74, y.field98], [5, 0, 9, 5, 20, 9]);
    json([f.stack.field98, f.stack.field84, f.rect], [0, -1, nativeFrameRequestFixture.rect]);
  });
  await test("alignment stop words, do-while EOF, and -12 skip prediction only", () => {
    for (const stop of [0x40000001, 0x40000002, 0x40000006]) {
      const f = fixture([stop]); delete f.actor.fudgers; delete f.actor.execution;
      f.stack.field90 = 0;
      equal(f.api.initializeAlignRequest(null), undefined);
      json([f.stack.field98, f.stack.field84, f.stack.savedPositions], [0, -1, [0]]);
    }
    const f = fixture([1]); f.actor.execution = { field2dc8: -12 };
    f.actor.fudgers["0x1e0"] = { field7c: 1, field0: 0, field20: 2, field78: 8 };
    f.api.initializeAlignRequest(null);
    json(f.actor.execution, { field2dc8: -12 });
    json(double(f.actor.fudgers["0x1e0"], "field90", "field94"), -6);
  });
  await test("center arithmetic wraps signed sums and truncates toward zero", () => {
    const f = fixture([1]); alignment(f); f.actor.execution.field2dc8 = -11;
    Object.assign(f.rect, { left: 0x7fffffff, right: 2, top: -4, bottom: 1 });
    f.api.initializeAlignRequest(null);
    json([f.actor.execution.field2dd4, f.actor.execution.field2dd8], [1073741824, 19]);
    assert(!f.events.includes("pose"));
    for (const selector of [-1, -99]) {
      const g = fixture([1]); alignment(g); g.actor.execution.field2dc8 = selector;
      g.api.initializeAlignRequest(null);
      json([g.actor.execution.field2dd4, g.actor.execution.field2dd8], [30, 18]);
    }
  });
  await test("prediction callback selector changes and retained rect/resource observations", () => {
    const f = fixture([1]); alignment(f); f.actor.execution.field2dc8 = -11;
    const resource = {};
    f.world.getFrameRequestRect = () => {
      f.actor.execution.field2dc8 = 0; f.actor.execution.field3080 = resource;
      return f.rect;
    };
    f.world.getFrameGeometryPose = (a, receiver) => {
      assert(receiver === resource);
      f.rect.left = 900; f.rect.top = 800;
      return copy(nativeFrameRequestFixture.pose);
    };
    f.api.initializeAlignRequest(null);
    json([f.actor.execution.field2dd4, f.actor.execution.field2dd8], [11, -7]);
  });
  await test("snapshot restore rereads pointer for destruction and target after restore", () => {
    const f = fixture([1]); const { snapshot } = alignment(f), replacement = {};
    f.actor.execution.field32ec = snapshot;
    f.world.restoreFrameRequestState = (a, saved) => {
      assert(saved === snapshot); a.execution.field32ec = replacement;
      a.execution.field2dcc = 4; a.execution.field2dd0 = 8;
    };
    f.world.releaseFrameRequestState = (a, saved, mode) => {
      assert(saved === replacement); json(mode, 1); f.events.push("replacement");
    };
    f.api.initializeAlignRequest(null);
    json(f.events, ["advance", "rect", "pose", "replacement"]);
    json([f.actor.execution.field32ec, f.actor.execution.field2dd4, f.actor.execution.field2dd8], [0, -15, -17]);
  });
  await test("null capture and restore-cleared snapshot skip destructor without substitutes", () => {
    for (const value of [0, null]) {
      const f = fixture([1]); alignment(f);
      f.world.captureFrameRequestState = () => value;
      f.world.advanceFrameRequestPrediction = () => {};
      f.api.initializeAlignRequest(null);
      json(f.events, ["rect", "pose"]);
      assert(f.actor.execution.field32ec === value);
      const g = fixture([1]); alignment(g);
      g.world.restoreFrameRequestState = a => { a.execution.field32ec = value; };
      g.api.initializeAlignRequest(null);
      assert(!g.events.includes("release"));
      assert(g.actor.execution.field32ec === value);
    }
  });
  await test("RAND/Skip preserve effects and switch active stack with native read ordering", () => {
    const f = fixture([0x4000002f, 0x40000003, 99, 8, 0x40000006]);
    f.actor.execution.field2dc8 = -12;
    f.world.resolveStackRand = (a, stack) => { assert(stack === f.stack); stack.field98++; return -7; };
    f.world.getStackVerbOperandCount = (a, opcode) => {
      json(opcode, 0x40000003); f.events.push("count"); return 1;
    };
    f.world.skipStackOperands = (a, stack, count) => {
      assert(stack === f.stack); json(count, 1); stack.field98++; f.events.push("skip");
    };
    f.actor.fudgers["0x1e0"] = { field7c: 1, field0: 0, field20: 0, field78: 6 };
    f.api.initializeAlignRequest(null);
    json(f.events, ["count", "skip"]);
    json([f.stack.field98, f.actor.fudgers["0x1e0"].field80], [0, 2]);
    const g = fixture([0x40000003]), replacement = {
      field84: 0, field90: 1, field98: 0, savedPositions: [17], words: [0x40000001],
    };
    g.world.getStackVerbOperandCount = a => {
      a.stackReset.stacks.other = replacement; a.stackReset.activeStack = "other"; return 0;
    };
    g.world.skipStackOperands = (a, stack) => { assert(stack === replacement); };
    g.api.initializeAlignRequest(null);
    json([g.stack.field84, g.stack.field98, replacement.field84, replacement.field98], [0, 1, -1, 17]);
  });
  await test("throw detaches before scan, self link skips detach, absent target skips link reads", () => {
    for (const linked of [true, false]) {
      const f = fixture([1, 0x40000001]), target = {};
      f.actor.execution.field3364 = target;
      f.actor.fudgers["0x350"] = resettable(); f.actor.fudgers["0x298"] = resettable();
      f.world.isFrameRequestSwingLinked = (a, offset) => {
        assert(a.execution.field3364 === target); json(offset, 0x3358);
        f.events.push("linked"); return linked;
      };
      f.world.detachFrameRequestSwing = (a, offset) => {
        assert(a.execution.field3364 === target); json(offset, 0x3358); f.events.push("detach");
      };
      f.api.initializeThrowRequest(null);
      json(f.events, linked ? ["linked", "detach"] : ["linked"]);
      json([f.actor.execution.field3364, f.actor.fudgers["0x350"].field8,
        f.actor.fudgers["0x298"].field8], [0, 0, 0]);
    }
    for (const absent of [0, null]) {
      const f = fixture([0x40000001]); f.actor.execution.field3364 = absent;
      f.actor.fudgers["0x350"] = resettable(); f.actor.fudgers["0x298"] = resettable();
      f.api.initializeThrowRequest(null); assert(f.actor.execution.field3364 === absent);
    }
  });
  await test("throw globals pointer pairs are captured, not copied or cached", () => {
    const f = fixture(); throwSetup(f);
    let index = 0;
    const olderKeys = ["field300", "field304", "field308", "field30c"];
    const newerKeys = ["field2f8", "field2fc", "field300", "field304"];
    const observations = [], retained = {};
    f.world.getFrameRequestGlobals = () => {
      const n = index++, pair = n >> 1; observations.push(`call${n}`);
      if (!(n & 1)) return retained;
      retained[olderKeys[pair]] = 10;
      return new Proxy({}, { get(_, key) {
        if (key === "then") return undefined;
        observations.push(`new:${key}`); retained[olderKeys[pair]] = 20; return 120;
      } });
    };
    const old = new Proxy(retained, { get(o, key) {
      if (key === "then") return undefined;
      observations.push(`old:${key}`); return o[key];
    } });
    const get = f.world.getFrameRequestGlobals;
    f.world.getFrameRequestGlobals = () => {
      const result = get(); return result === retained ? old : result;
    };
    f.api.initializeThrowRequest(null);
    json(observations, olderKeys.flatMap((key, i) => [`call${i * 2}`, `call${i * 2 + 1}`,
      `new:${newerKeys[i]}`, `old:${key}`]));
    json([double(f.actor.fudgers["0xa80"], "field28", "field2c"),
      double(f.actor.fudgers["0xb38"], "field28", "field2c")], [50, 50]);
  });
  await test("throw clamps both signs and wraps signed coordinate differences", () => {
    const f = fixture(); throwSetup(f);
    f.world.getFrameRequestGlobals = () => ({ field2f8: 1000, field2fc: -1000,
      field300: 0, field304: 0, field308: 0, field30c: 0 });
    f.api.initializeThrowRequest(null);
    json([double(f.actor.fudgers["0xa80"], "field28", "field2c"),
      double(f.actor.fudgers["0xb38"], "field28", "field2c")], [125, -125]);
    const g = fixture(); throwSetup(g);
    g.world.getFrameRequestGlobals = () => ({ field2f8: -0x80000000, field2fc: 0x7fffffff,
      field300: 0x7fffffff, field304: -0x80000000, field308: 0x7fffffff, field30c: -0x80000000 });
    g.api.initializeThrowRequest(null);
    json([double(g.actor.fudgers["0xa80"], "field28", "field2c"),
      double(g.actor.fudgers["0xb38"], "field28", "field2c")], [0, 0]);
  });
  await test("process uses live pre-float-store sums, sign crossing, integer wrapping, no flag gate", () => {
    const f = fixture();
    f.actor.execution = { field2ddc: 0.75, field2de0: -0.75, field2dd4: -1,
      field2dd8: 1, field2de4: 0, field2de8: 1, flag2dc4: 0 };
    f.api.processAlignRequest(f.rect);
    json(f.rect, nativeFrameRequestFixture.rect);
    json([f.actor.execution.field2ddc, f.actor.execution.field2de0], [-0.25, 0.25]);
    Object.assign(f.actor.execution, { field2ddc: 16777216, field2dd4: 1,
      field2de0: 0, field2dd8: -1, field2de4: 0x7fffffff, field2de8: 1, flag2dc4: 9 });
    Object.assign(f.rect, { left: 0x7fffffff, right: 0, top: -0x80000000, bottom: 0 });
    f.api.processAlignRequest(f.rect);
    json(f.rect, { left: -0x80000000, top: 0x7fffffff, right: 1, bottom: -1 });
    json([f.actor.execution.field2ddc, f.actor.execution.field2de4, f.actor.execution.flag2dc4],
      [16777216, -0x80000000, 9]);
  });
  await test("process masked invalid float conversions and incomplete rect preserve native stores", () => {
    const f = fixture();
    f.actor.execution = { field2ddc: Infinity, field2de0: NaN, field2dd4: 0,
      field2dd8: 1, field2de4: 0, field2de8: 1 };
    f.api.processAlignRequest(f.rect); json(f.rect, nativeFrameRequestFixture.rect);
    assert(Number.isNaN(f.actor.execution.field2de0));
    Object.assign(f.actor.execution, { field2ddc: 0, field2de0: 0, field2dd4: 2, field2dd8: 3 });
    delete f.rect.bottom;
    fails(() => f.api.processAlignRequest(f.rect), "rect.bottom");
    json(f.rect, { left: 12, top: 23, right: 20 });
    json([f.actor.execution.field2ddc, f.actor.execution.field2de0, f.actor.execution.field2de4], [2, 3, 1]);
  });
  await test("callback failures and bad return types preserve cursor/link partial mutations", () => {
    for (const result of [undefined, Promise.resolve(1)]) {
      const f = fixture([0x4000002f]);
      f.world.resolveStackRand = (a, stack) => { stack.field98 = 7; return result; };
      fails(() => f.api.initializeAlignRequest(null), result === undefined ? "resolved word" : "synchronous");
      json([f.stack.field84, f.stack.field98, f.stack.savedPositions], [0, 7, [0]]);
    }
    const f = fixture(); const target = {}; f.actor.execution.field3364 = target;
    f.world.isFrameRequestSwingLinked = () => 1;
    fails(() => f.api.initializeThrowRequest(null), "boolean");
    assert(f.actor.execution.field3364 === target); json(f.stack.savedPositions, []);
    f.world.isFrameRequestSwingLinked = () => true;
    f.world.detachFrameRequestSwing = () => { f.events.push("detached"); throw new Error("detach failure"); };
    fails(() => f.api.initializeThrowRequest(null), "detach failure");
    assert(f.actor.execution.field3364 === target); json(f.events, ["detached"]);
  });
  await test("missing prediction is explicit and never rolls back capture/alignment setup", () => {
    const f = fixture([1]); const { snapshot } = alignment(f);
    delete f.world.advanceFrameRequestPrediction;
    fails(() => f.api.initializeAlignRequest(null), "advanceFrameRequestPrediction");
    assert(f.actor.execution.field32ec === snapshot);
    json(f.events, ["capture"]); json([f.stack.field98, f.stack.field84], [0, -1]);
    const g = fixture([1]); alignment(g);
    g.world.captureFrameRequestState = () => "not a pointer";
    fails(() => g.api.initializeAlignRequest(null), "pointer");
    json(g.actor.execution.field32ec, 0);
  });
  await test("pose/destructor errors do not restore or clear prematurely", () => {
    const f = fixture([1]); const { snapshot } = alignment(f);
    f.world.getFrameGeometryPose = () => ({ points: [[32768, 1, 0]], bounds: { left: 0, top: 0 } });
    fails(() => f.api.initializeAlignRequest(null), "signed-short");
    assert(f.actor.execution.field32ec === snapshot);
    assert(!f.events.includes("restore")); json(f.actor.execution.flag2dc4, 0);
    const g = fixture([1]); const saved = alignment(g).snapshot;
    g.world.releaseFrameRequestState = () => { throw new Error("release failure"); };
    fails(() => g.api.initializeAlignRequest(null), "release failure");
    assert(g.actor.execution.field32ec === saved); json(g.actor.execution.flag2dc4, 0);
  });
  await test("throw global errors preserve completed setup but not unperformed drift stores", () => {
    const f = fixture(); throwSetup(f);
    f.world.getFrameRequestGlobals = () => Promise.resolve({});
    fails(() => f.api.initializeThrowRequest(null), "synchronous getFrameRequestGlobals");
    json([f.actor.fudgers["0x350"].field8, f.actor.fudgers["0x298"].field8], [4, 4]);
    json(f.actor.fudgers["0xa80"], { field7c: 0 });
    const g = fixture(); throwSetup(g); delete g.actor.execution.field3038;
    fails(() => g.api.initializeThrowRequest(null), "field3038");
    json([g.actor.fudgers["0xa80"].field8, g.actor.fudgers["0xb38"].field8], [3, 3]);
  });
  await test("native target/step capture and decay rereads survive observable stores", () => {
    const f = fixture([1]); alignment(f);
    const execution = f.actor.execution;
    f.actor.execution = new Proxy(execution, {
      set(object, key, value) {
        object[key] = value;
        if (key === "flag2dc4") { object.field2dcc = 999; object.field2dd0 = 888; }
        if (key === "field2de4") object.field2de8 = -99;
        return true;
      },
    });
    f.api.initializeAlignRequest(null);
    json([execution.field2dd4, execution.field2dd8, execution.field2de8], [11, -7, 1]);
    execution.field2de8 = 2;
    f.api.processAlignRequest(f.rect);
    // Native captures steps before elapsed's store, even when that store aliases.
    json([execution.field2de4, execution.field2de8, execution.flag2dc4], [1, -99, 1]);
    const g = fixture(); throwSetup(g);
    g.actor.fudgers["0xa80"] = new Proxy({}, {
      set(object, key, value) {
        object[key] = value;
        if (key === "field98") g.actor.execution.field3038 = 12;
        return true;
      },
    });
    g.api.initializeThrowRequest(null);
    json([g.actor.fudgers["0xa80"].field98, g.actor.fudgers["0xb38"].field98], [9, 12]);
  });
  await test("signed-short Cartesian extremes retain signed i32 wrap at the draw origin", () => {
    const f = fixture([1]); alignment(f);
    f.rect.left = 0x7fffffff; f.rect.top = -0x80000000;
    f.world.getFrameGeometryPose = () => ({
      points: [[32767, -32768, 0]], bounds: { left: -32768, top: 32767 },
    });
    f.api.initializeAlignRequest(null);
    json([f.actor.execution.field2dd4, f.actor.execution.field2dd8],
      [Math.fround((30 - ((0x7fffffff + 65535) | 0)) | 0),
        Math.fround((18 - ((-0x80000000 - 65535) | 0)) | 0)]);
  });
}
