import { createNativeFudgerStep } from "/petz/native-fudger-step.js";
import { createNativeFudgerSetup } from "/petz/native-fudger-setup.js";
import { advanceAim, stepNativeFudger } from "/petz/motion.js";

export default async function (test, equal, assert) {
  const put = (s, low, high, value) => {
    const bits = new DataView(new ArrayBuffer(8));
    bits.setFloat64(0, value, true);
    s[low] = bits.getUint32(0, true);
    s[high] = bits.getUint32(4, true);
  };
  const get = (s, low, high) => {
    const bits = new DataView(new ArrayBuffer(8));
    bits.setUint32(0, s[low], true);
    bits.setUint32(4, s[high], true);
    return bits.getFloat64(0, true);
  };
  const fixture = (patch = {}) => {
    const state = {
      field0: 0, field4: 0, field8: 0, field10: 10,
      field14: -0x80000000, field18: 0x7fffffff, field1c: -999, field20: 0,
      field34: 0, field6c: 0, field74: 0, field78: 0, field7c: 0,
      field80: 4, field84: 0, field98: 1, field9c: 10, fielda8: 20,
      unrelated: "keep",
    };
    for (const [lo, hi, value] of [["28", "2c", 0], ["38", "3c", 1], ["48", "4c", 5],
      ["58", "5c", .5], ["88", "8c", 0], ["90", "94", 1], ["a0", "a4", 0], ["b0", "b4", .1]]) {
      put(state, `field${lo}`, `field${hi}`, value);
    }
    Object.assign(state, patch);
    const actor = { fudgers: { "0x1828": state, "0x350": { ...state } } };
    const world = new Proxy({}, { get() { throw new Error("Unexpected world callback"); } });
    return { state, actor, api: createNativeFudgerStep(actor, world), setup: createNativeFudgerSetup(actor, world) };
  };
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  const trace = (actor, state, mutate = () => {}) => {
    const writes = [];
    actor.fudgers["0x1828"] = new Proxy(state, {
      set(object, key, value) {
        writes.push(key);
        object[key] = value;
        mutate(object, key, value);
        return true;
      },
    });
    return writes;
  };

  await test("InternalUpdate minimum idle record saves old value and clamps input", () => {
    for (const mode of [0, 1]) {
      const state = { field20: 19, field4: 0, field8: mode, field14: -5, field18: 5 };
      const api = createNativeFudgerStep({ fudgers: { "0x350": state } });
      equal(api.internalUpdate(0x350, 10), 5);
      equal(state.field1c, 19);
      equal(api.internalUpdate(0x350, -10), -5);
      equal(state.field1c, 5);
      equal(state.field8, mode);
    }
  });
  await test("InternalUpdate modes outside unsigned 0..7 preserve old value before clamps", () => {
    for (const mode of [-0x80000000, -1, 8, 100, 0x7fffffff]) {
      const { state, api } = fixture({ field8: mode, field20: 42 });
      delete state.field0;
      equal(api.internalUpdate(0x1828, 100), 42);
      equal(state.field1c, 42); equal(state.field8, mode);
    }
  });
  await test("InternalUpdate forced targets consume any nonzero byte before dispatch", () => {
    for (const flag of [1, 2, 128, 255]) {
      const { state, actor, api } = fixture({ field4: flag, field20: -10, field10: 300, field0: 1 });
      delete state.field8;
      const writes = trace(actor, state, (s, key) => { if (key === "field4") s.field10 = 999; });
      equal(api.internalUpdate(0x1828, 44), 300);
      equal(state.field1c, -10); equal(state.field4, 0);
      equal(writes.join(","), "field1c,field4,field20");
    }
  });
  await test("InternalUpdate clamp stores are ordered and do not reorder inverted limits", () => {
    const { state, actor, api } = fixture({ field14: 10, field18: -10 });
    const writes = trace(actor, state);
    equal(api.internalUpdate(0x1828, 0), -10);
    equal(writes.join(","), "field1c,field20,field20,field20");
  });
  await test("InternalUpdate uses independent embedded offsets without replacing records", () => {
    const { state, actor, api } = fixture();
    const other = actor.fudgers["0x350"];
    equal(api.internalUpdate(0x350, 123), 123);
    equal(actor.fudgers["0x350"], other); equal(state.field20, 0);
    equal(other.unrelated, "keep");
  });
  await test("Aim suspension copies input without reading kind target or floating state", () => {
    for (const flag of [1, 255]) {
      const state = { field20: -3, field4: 0, field8: 2, field34: flag, field14: -20, field18: 20 };
      const api = createNativeFudgerStep({ fudgers: { "0x350": state } });
      equal(api.internalUpdate(0x350, 30), 20);
      equal(state.field1c, -3); equal(state.field34, flag); equal(state.field8, 2);
    }
  });
  await test("Drift wraps signed addition and normalizes only kinds 1 and 2", () => {
    for (const kind of [0, 1, 2, 9]) {
      for (const [input, drift, raw, angle] of [[120, 16, 136, -120],
        [0x7fffffff, 1, -0x80000000, 0], [-128, 0, -128, -128], [128, 0, 128, 128]]) {
        const { api } = fixture({ field8: 3, field0: kind, field74: drift });
        equal(api.internalUpdate(0x1828, input), kind === 1 || kind === 2 ? angle : raw);
      }
    }
  });
  await test("Native setup plus six alignment ticks returns 124,128,-124,-120,-120,-120", () => {
    const state = { field0: 1, field4: 0, field8: 0, field20: 120, field14: -128, field18: 128, field7c: 0 };
    const actor = { fudgers: { "0x1828": state } };
    const api = createNativeFudgerStep(actor), setup = createNativeFudgerSetup(actor);
    setup.setupStateAlignment(0x1828, -120);
    setup.startStateAlignment(0x1828, 4);
    const outputs = [], previous = [];
    for (let i = 0; i < 6; i++) {
      outputs.push(api.internalUpdate(0x1828, state.field20));
      previous.push(state.field1c);
    }
    equal(outputs.join(","), "124,128,-124,-120,-120,-120");
    equal(previous.join(","), "120,124,128,-124,-120,-120");
    equal(state.field8, 0); equal(state.field84, 4);
    equal(get(state, "field88", "field8c"), 16);
  });
  await test("Alignment truncates cumulative fractional motion rather than individual increments", () => {
    for (const sign of [-1, 1]) {
      const { state, api } = fixture({ field8: 4, field80: 6 });
      put(state, "field90", "field94", sign * .4);
      const outputs = [];
      for (let i = 0; i < 6; i++) outputs.push(api.internalUpdate(0x1828, state.field20));
      equal(outputs.join(","), [0, 0, sign, sign, sign * 2, sign * 2].join(","));
      equal(state.field84, 6); equal(state.field8, 0);
    }
  });
  await test("Alignment updates external input, not the stored prior output", () => {
    const { state, api } = fixture({ field8: 4, field20: 999 });
    equal(api.internalUpdate(0x1828, 10), 11);
    equal(state.field1c, 999);
    equal(api.internalUpdate(0x1828, -20), -19);
    equal(state.field1c, 11);
  });
  await test("Alignment stores sum elapsed mode value and captures steps before elapsed store", () => {
    const { state, actor, api } = fixture({ field8: 4, field80: 1 });
    const writes = trace(actor, state, (s, key) => {
      if (key === "field84") s.field80 = 999;
      if (key === "field88") s.field90 = 999;
    });
    equal(api.internalUpdate(0x1828, 20), 21);
    equal(writes.join(","), "field1c,field88,field8c,field84,field8,field20");
    equal(state.field8, 0);
  });
  await test("Alignment signed elapsed wrap and zero/negative steps follow signed comparisons", () => {
    for (const [elapsed, steps, next, mode] of [[0x7fffffff, 1, -0x80000000, 4], [0, 0, 1, 0], [0, -10, 1, 0]]) {
      const { state, api } = fixture({ field8: 4, field84: elapsed, field80: steps });
      api.internalUpdate(0x1828, 0);
      equal(state.field84, next); equal(state.field8, mode);
    }
  });
  await test("Alignment _ftol consumes low i64 word, including invalid conversions", () => {
    for (const [increment, expected] of [[2 ** 32 + 3, 3], [2 ** 31, -0x80000000],
      [Infinity, 0], [-Infinity, 0], [NaN, 0], [2 ** 63, 0]]) {
      const { state, api } = fixture({ field8: 4 });
      put(state, "field90", "field94", increment);
      equal(api.internalUpdate(0x1828, 0), expected);
    }
  });
  await test("Alignment converts the live extended sum, not its rounded qword store", () => {
    for (const sign of [-1, 1]) {
      const { state, api } = fixture({ field8: 4 });
      put(state, "field88", "field8c", sign * 2 ** 53);
      put(state, "field90", "field94", sign);
      equal(api.internalUpdate(0x1828, 0), sign);
      equal(get(state, "field88", "field8c"), sign * 2 ** 53);
    }
    const { state, api } = fixture({ field8: 4 });
    put(state, "field88", "field8c", 1 - 2 ** -53);
    put(state, "field90", "field94", 2 ** -54);
    equal(api.internalUpdate(0x1828, 0), 0);
    equal(get(state, "field88", "field8c"), 1);
  });
  await test("Alignment extended sums preserve subnormals and overflow stores independently of conversion", () => {
    const { state, api } = fixture({ field8: 4 });
    put(state, "field88", "field8c", Number.MIN_VALUE);
    put(state, "field90", "field94", Number.MIN_VALUE);
    equal(api.internalUpdate(0x1828, 0), 0);
    equal(state.field88, 2); equal(state.field8c, 0);
    put(state, "field88", "field8c", Number.MAX_VALUE);
    put(state, "field90", "field94", Number.MAX_VALUE);
    equal(api.internalUpdate(0x1828, 0), 0);
    equal(get(state, "field88", "field8c"), Infinity);
  });
  await test("Alignment preserves negative zero and quiets signaling NaN payload on arithmetic", () => {
    const { state, api } = fixture({ field8: 4 });
    put(state, "field88", "field8c", -0);
    put(state, "field90", "field94", -0);
    equal(api.internalUpdate(0x1828, 4), 4);
    equal(state.field88, 0); equal(state.field8c, 0x80000000);
    state.field90 = 0x1234; state.field94 = 0x7ff00000;
    equal(api.internalUpdate(0x1828, 4), 4);
    equal(state.field88, 0x1234); equal(state.field8c, 0x7ff80000);
    const restored = JSON.parse(JSON.stringify(state));
    equal(restored.field88, 0x1234); equal(restored.field8c, 0x7ff80000);
  });
  await test("Zero-step native setup indefinite and infinite increments remain operable", () => {
    for (const [value, high] of [[0, 0xfff80000], [1, 0x7ff00000], [-1, 0xfff00000]]) {
      const { state, setup, api } = fixture({ field20: value });
      setup.setupStateAlignment(0x1828, 0);
      setup.startStateAlignment(0x1828, 0);
      equal(state.field94, high);
      equal(api.internalUpdate(0x1828, 3), 3);
      equal(state.field8, 0); equal(state.field84, 1);
      equal(state.field8c, high);
    }
  });
  await test("Aim ordinary finite math matches verified motion helper across directions and braking", () => {
    for (const input of [-10, 0, 10]) for (const target of [-20, 0, 20]) {
      for (const velocity of [-4, -1, 0, 1, 4]) for (const braking of [0, 2]) {
        const { state, api } = fixture({ field8: 2, field10: target, field6c: braking });
        put(state, "field28", "field2c", velocity);
        const expected = advanceAim({ value: input, target, velocity, rate: 5, acceleration: 1, damping: .5, braking });
        equal(api.internalUpdate(0x1828, input), expected.value);
        equal(get(state, "field28", "field2c"), expected.velocity);
      }
    }
  });
  await test("Aim capture writes value then clears velocity then damps before inclusive limits", () => {
    const { state, actor, api } = fixture({ field8: 2, field10: 10, field18: 10 });
    const writes = trace(actor, state);
    equal(api.internalUpdate(0x1828, 10), 10);
    equal(writes.join(","), "field1c,field20,field28,field2c,field28,field2c,field28,field20,field2c");
  });
  await test("Aim velocity stores precede rounded value and damping and angular normalization", () => {
    const { state, actor, api } = fixture({ field8: 2, field0: 1, field10: -120 });
    const writes = trace(actor, state);
    equal(api.internalUpdate(0x1828, 120), 121);
    equal(writes.join(","), "field1c,field28,field2c,field20,field28,field2c,field20");
    equal(get(state, "field28", "field2c"), .5);
  });
  await test("Aim signed braking overflow and 10000-iteration non-progress loop are bounded", () => {
    const { state, actor, api } = fixture({ field8: 2, field6c: 0x7fffffff, field10: 100 });
    put(state, "field38", "field3c", 0);
    put(state, "field28", "field2c", 1);
    let reads = 0;
    actor.fudgers["0x1828"] = new Proxy(state, {
      get(object, key) { if (key === "field38") reads++; return object[key]; },
    });
    equal(api.internalUpdate(0x1828, 0), 1);
    assert(reads >= 10000 && reads <= 10005, `Unbounded stopping loop: ${reads}`);
  });
  await test("Aim unordered capture and nonfinite damping retain masked IEEE behavior", () => {
    const { state, api } = fixture({ field8: 2, field10: 10 });
    put(state, "field28", "field2c", NaN);
    put(state, "field58", "field5c", Infinity);
    equal(api.internalUpdate(0x1828, 100), 10);
    assert(Number.isNaN(get(state, "field28", "field2c")));
    equal(state.field2c, 0xfff80000);
  });
  await test("Decay rounds halves away from zero and stops only when positive sign changes", () => {
    for (const [velocity, expected, next, mode] of [[1.5, 2, .5, 5], [.5, 1, -.5, 0],
      [-.5, -1, .5, 0], [-1, -1, 0, 5], [0, 0, 1, 0]]) {
      const { state, api } = fixture({ field8: 5 });
      put(state, "field28", "field2c", velocity);
      equal(api.internalUpdate(0x1828, 0), expected);
      equal(get(state, "field28", "field2c"), next); equal(state.field8, mode);
    }
  });
  await test("Decay normalizes before drift, wraps signed deceleration, and stores in order", () => {
    const { state, actor, api } = fixture({ field8: 5, field0: 1, field74: 300, field98: -0x80000000 });
    put(state, "field28", "field2c", 1);
    const writes = trace(actor, state);
    equal(api.internalUpdate(0x1828, 128), 173);
    equal(get(state, "field28", "field2c"), -2147483647);
    equal(writes.join(","), "field1c,field28,field2c,field8,field20");
  });
  await test("Decay raw nonfinite conversion follows _ftol and subsequent signed adjustment", () => {
    for (const [velocity, expected] of [[Infinity, 1], [-Infinity, -1], [NaN, 0], [2 ** 31, -2147483647]]) {
      const { state, api } = fixture({ field8: 5 });
      put(state, "field28", "field2c", velocity);
      equal(api.internalUpdate(0x1828, 0), expected);
    }
  });
  await test("Swing and alternate mode reuse verified finite physics and retain previous target", () => {
    for (const mode of [6, 7]) for (const input of [-64, 0, 64]) {
      const { state, actor, api } = fixture({ field8: mode, field10: 25, field9c: 10 });
      put(state, "fielda0", "fielda4", .125);
      const writes = trace(actor, state);
      const expected = stepNativeFudger({
        mode: "swing", forceTarget: false, fudgeMode: 0, value: 0, previousValue: 0,
        min: -0x80000000, max: 0x7fffffff, target: 25,
        swing: { length: 20, previousTarget: 10, velocity: .125, damping: .1 },
      }, input);
      equal(api.internalUpdate(0x1828, input), expected.value);
      equal(get(state, "fielda0", "fielda4"), expected.state.swing.velocity);
      equal(state.field9c, 10); equal(state.field8, mode);
      equal(writes.join(","), "field1c,fielda0,fielda4,field20");
    }
  });
  await test("Swing raw zero length and negative damping do not invent setter clamps", () => {
    const { state, api } = fixture({ field8: 6, fielda8: 0 });
    equal(api.internalUpdate(0x1828, 0), 0);
    assert(Number.isNaN(get(state, "fielda0", "fielda4")));
    const other = fixture({ field8: 7 });
    put(other.state, "fieldb0", "fieldb4", -1);
    equal(other.api.internalUpdate(0x1828, 0), 0);
  });
  await test("Swing supports full signed inputs and raw infinite angular velocities", () => {
    for (const mode of [6, 7]) {
      const { state, api } = fixture({ field8: mode });
      assert(Number.isInteger(api.internalUpdate(0x1828, 0x7fffffff)));
      put(state, "fielda0", "fielda4", Infinity);
      assert(Number.isInteger(api.internalUpdate(0x1828, 0)));
      assert(Number.isNaN(get(state, "fielda0", "fielda4")));
    }
  });
  await test("Raw step rejects missing reached fields and out-of-schema integers", () => {
    const { state, api } = fixture();
    fails(() => api.internalUpdate(0x99, 0), 'actor.fudgers["0x99"]');
    fails(() => api.internalUpdate(-1, 0), "offset");
    fails(() => api.internalUpdate(0x1828, 1.5), "input");
    state.field4 = 256;
    fails(() => api.internalUpdate(0x1828, 0), "field4");
    state.field4 = 0; state.field8 = 4; state.field88 = -1;
    fails(() => api.internalUpdate(0x1828, 0), "field88");
    state.field88 = 0; delete state.field94;
    fails(() => api.internalUpdate(0x1828, 0), "field94");
  });
}
