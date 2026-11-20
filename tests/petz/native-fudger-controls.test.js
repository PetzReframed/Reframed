import { createNativeFudgerControls } from "/petz/native-fudger-controls.js";

export default async function (test, equal, assert) {
  const fixture = (state = {}) => {
    const actor = { fudgers: { "0x1828": state, "0x350": state, "0x298": {} } };
    const world = new Proxy({}, { get() { throw new Error("Unexpected world callback"); } });
    return { state, actor, api: createNativeFudgerControls(actor, world) };
  };
  const raw = value => {
    const bits = new DataView(new ArrayBuffer(8));
    bits.setFloat64(0, value, true);
    return { low: bits.getUint32(0, true), high: bits.getUint32(4, true) };
  };
  const double = (state, low, high) => {
    const bits = new DataView(new ArrayBuffer(8));
    bits.setUint32(0, state[low], true); bits.setUint32(4, state[high], true);
    return bits.getFloat64(0, true);
  };
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  const observe = (state, mutate = () => {}) => {
    const events = [];
    const proxy = new Proxy(state, {
      get(object, key) { events.push(`get:${key}`); return object[key]; },
      set(object, key, value) {
        events.push(`set:${key}`);
        object[key] = value;
        mutate(object, key, value);
        return true;
      },
    });
    return { ...fixture(proxy), state, events };
  };

  await test("Fudger controls expose exactly eleven bounded native methods", () => {
    equal(Object.keys(createNativeFudgerControls()).sort().join(","),
      "decayToTarget,resume,setAimRate,setAimTarget,setDefaultAimRate,setDriftTarget,setFudgerNow,setLowerLim,setSwingTarget,setUpperLim,suspend");
  });
  await test("Fudger immediate and limit controls require no constructor fields", () => {
    const { api, actor, state } = fixture({ unrelated: 17 });
    equal(api.setFudgerNow(0x1828, -0x80000000), undefined);
    equal(JSON.stringify(state), JSON.stringify({
      unrelated: 17, field8: 0, field4: 1, field10: -0x80000000, field20: -0x80000000,
    }));
    api.setLowerLim(0x350, 0x7fffffff);
    api.setUpperLim(0x350, -0x80000000);
    equal(state.field14, 0x7fffffff); equal(state.field18, -0x80000000);
    equal(JSON.stringify(actor.fudgers["0x298"]), "{}");
    api.setFudgerNow(0x298, 300);
    equal(actor.fudgers["0x298"].field20, 300);
    equal(state.field20, -0x80000000);
  });
  await test("Fudger immediate store order preserves captured target despite aliases", () => {
    const { api, state, events } = observe({ field10: 9 }, (object, key) => {
      if (key === "field10") object.field10 = 99;
    });
    api.setFudgerNow(0x1828, 256);
    equal(events.join(","), "set:field8,set:field4,set:field10,set:field20");
    equal(state.field20, 256);
  });
  await test("Fudger suspension captures arbitrary signed modes and is idempotent", () => {
    for (const mode of [-0x80000000, -1, 0, 2, 3, 4, 5, 6, 7, 0x7fffffff]) {
      const { api, state } = fixture({ field8: mode });
      api.suspend(0x1828);
      equal(state.field8, 1); equal(state.fieldc, mode);
      api.suspend(0x350);
      equal(state.fieldc, mode);
      api.resume(0x350);
      equal(state.field8, mode);
      delete state.fieldc;
      api.resume(0x1828);
      equal(state.field8, mode);
    }
  });
  await test("Fudger suspension and resume read only reached fields", () => {
    const suspended = observe({ field8: 1 });
    suspended.api.suspend(0x1828);
    equal(suspended.events.join(","), "get:field8");
    fails(() => suspended.api.resume(0x1828), "fieldc");
    const active = observe({ field8: 6 });
    active.api.resume(0x1828);
    equal(active.events.join(","), "get:field8");
    const restored = observe({ field8: 1, fieldc: 1 });
    restored.api.resume(0x1828);
    equal(restored.events.join(","), "get:field8,get:fieldc,set:field8");
    equal(restored.state.field8, 1);
  });
  await test("Fudger aim uses captured kind and inclusive angle normalization", () => {
    for (const kind of [0, 1, 2, -1, 0x7fffffff]) {
      for (const [target, normalized] of [[300, 44], [-129, 127], [-128, -128],
        [128, 128], [384, 128], [-384, -128], [-0x80000000, 0], [0x7fffffff, -1]]) {
        const { api, state } = fixture({ field0: kind, field8: 1, fieldc: 9 });
        api.setAimTarget(0x1828, target);
        equal(state.field10, kind === 1 || kind === 2 ? normalized : target);
        equal(state.field8, 2); equal(state.fieldc, 9);
        assert(!("field20" in state) && !("field4" in state));
      }
    }
    const { api, state, events } = observe({ field0: 1 }, (object, key) => {
      if (key === "field10") object.field0 = 0;
    });
    api.setAimTarget(0x1828, 300);
    equal(events.join(","), "get:field0,set:field10,set:field8,set:field10");
    equal(state.field10, 44);
  });
  await test("Fudger aim rate scales signed rates and clamps unordered or subunit acceleration", () => {
    for (const [rate, steps, acceleration] of [
      [1000, 2, 5], [100, 2, 1], [-1000, 2, 1], [-1000, -2, 5],
      [305, 3, 1.0166666666666668], [539, 5, 1.0779999999999998],
      [1000, 0, Infinity], [-1000, 0, 1], [0, 0, 1],
      [0, -2, 1], [0x7fffffff, 1, 0x7fffffff * .01], [-0x80000000, 1, 1],
    ]) {
      const { api, state } = fixture({ field68: steps, field8: 1, fieldc: 6, field70: 7 });
      equal(api.setAimRate(0x1828, rate), undefined);
      equal(double(state, "field48", "field4c"), rate * .01);
      equal(double(state, "field38", "field3c"), acceleration);
      equal(state.field8, 1); equal(state.fieldc, 6); equal(state.field70, 7);
      assert(!("field50" in state) && !("field58" in state));
      for (const key of ["field48", "field4c", "field38", "field3c"]) {
        assert(Number.isInteger(state[key]) && state[key] >= 0 && state[key] <= 0xffffffff);
      }
    }
  });
  await test("Fudger zero division writes native indefinite before unordered clamp", () => {
    const stores = [], state = new Proxy({ field68: 0 }, {
      set(object, key, value) { stores.push([key, value]); object[key] = value; return true; },
    });
    fixture(state).api.setAimRate(0x1828, 0);
    equal(JSON.stringify(stores), JSON.stringify([
      ["field48", 0], ["field4c", 0], ["field38", 0], ["field3c", 0xfff80000],
      ["field38", 0], ["field3c", 0x3ff00000],
    ]));
  });
  await test("Fudger default aim populates only the native default and working fields", () => {
    const { api, state } = fixture({ field8: 1 });
    api.setDefaultAimRate(0x1828, 1000, 2, 25, 7);
    equal(state.field70, 1); equal(state.field68, 2); equal(state.field6c, 7);
    equal(state.field8, 1);
    for (const [low, high, expected] of [
      ["field48", "field4c", 10], ["field50", "field54", 10],
      ["field38", "field3c", 5], ["field40", "field44", 5],
      ["field58", "field5c", .25], ["field60", "field64", .25],
    ]) equal(double(state, low, high), expected);
    api.setAimRate(0x1828, 2000);
    equal(double(state, "field48", "field4c"), 20);
    equal(double(state, "field50", "field54"), 10);
    equal(double(state, "field40", "field44"), 5);
  });
  await test("Fudger default aim negative sentinels preserve raw NaNs and do not read braking", () => {
    for (const negative of [-1, -2, -0x80000000]) {
      const { api, state } = fixture({ field68: 2, field58: 0xdeadbeef, field5c: 0xfff00001 });
      api.setDefaultAimRate(0x1828, 1000, negative, negative, negative);
      equal(state.field68, 2); assert(!("field6c" in state));
      equal(state.field60, 0xdeadbeef); equal(state.field64, 0xfff00001);
      equal(state.field58, 0xdeadbeef); equal(state.field5c, 0xfff00001);
      equal(JSON.parse(JSON.stringify(state)).field64, 0xfff00001);
    }
  });
  await test("Fudger default aim preserves chronological raw half captures", () => {
    const { api, state, events } = observe({ field68: 2, field58: 10, field5c: 20 }, (object, key) => {
      if (key === "field50") { object.field38 = 99; object.field3c = 99; }
      if (key === "field40") object.field58 = 30;
      if (key === "field44") { object.field58 = 40; object.field5c = 50; }
    });
    api.setDefaultAimRate(0x1828, 1000, -1, -1, -1);
    equal(events.join(","), "set:field70,set:field48,set:field4c,get:field68," +
      "set:field38,set:field3c,get:field38,get:field3c,set:field50,set:field54," +
      "set:field40,get:field58,set:field44,get:field5c,set:field60,set:field64");
    equal(state.field40, 0); equal(state.field44, raw(5).high);
    equal(state.field60, 30); equal(state.field64, 50);
  });
  await test("Fudger aim validates divisor only after rate stores and retains captured arithmetic", () => {
    const missing = fixture();
    fails(() => missing.api.setAimRate(0x1828, 1000), "field68");
    equal(double(missing.state, "field48", "field4c"), 10);
    const { api, state } = observe({ field68: 2 }, (object, key) => {
      if (key === "field4c") { object.field68 = 4; object.field48 = 99; }
      if (key === "field3c") object.field68 = 99;
    });
    api.setAimRate(0x1828, 1000);
    equal(double(state, "field38", "field3c"), 2.5);
  });
  await test("Fudger drift and decay ignore unrelated state and decay target", () => {
    const { api, state, events } = observe({ field10: 300, field8: 1 });
    api.setDriftTarget(0x1828, -0x80000000);
    equal(events.join(","), "set:field8,set:field74");
    equal(state.field8, 3); equal(state.field74, -0x80000000);
    events.length = 0;
    const unread = new Proxy({}, { get() { throw new Error("Unused argument read"); } });
    api.decayToTarget(0x1828, unread, -0x80000000, 0x7fffffff);
    equal(events.join(","), "set:field8,set:field98,set:field28,set:field2c");
    equal(state.field8, 5); equal(state.field98, 0x7fffffff);
    equal(double(state, "field28", "field2c"), -0x80000000);
    equal(state.field10, 300);
    api.decayToTarget(0x1828, undefined, 0x7fffffff, -1);
    equal(double(state, "field28", "field2c"), 0x7fffffff);
  });
  await test("Fudger swing truncates bool argument to its byte before testing", () => {
    for (const [alternate, expected] of [[false, 6], [true, 7], [0, 6], [256, 6],
      [-256, 6], [-0x80000000, 6], [0xffffff00, 6], [1, 7], [2, 7],
      [255, 7], [257, 7], [-1, 7], [0xffffffff, 7]]) {
      const { api, state } = fixture({ field8: 1, field10: 10 });
      api.setSwingTarget(0x1828, 300, alternate, -0x80000000, -1);
      equal(state.field8, expected); equal(state.field10, 300);
      equal(state.field9c, 300); equal(state.fielda8, 5);
      equal(state.fielda0, 0); equal(state.fielda4, 0);
      equal(double(state, "fieldb0", "fieldb4"), .001);
    }
  });
  await test("Fudger retained swing never reads or validates its raw velocity", () => {
    for (const mode of [6, 7]) {
      const { api, state, events } = observe({
        field8: mode, field10: -0x80000000, fielda0: 0xffffffff, fielda4: 0xfff80001,
      });
      api.setSwingTarget(0x1828, 0x7fffffff, mode === 7, 0x7fffffff, 2);
      equal(state.field9c, -0x80000000); equal(state.field10, 0x7fffffff);
      equal(state.fielda0, 0xffffffff); equal(state.fielda4, 0xfff80001);
      equal(state.fielda8, 0x7fffffff);
      equal(events.join(","), "get:field10,get:field8,set:field9c,set:field10," +
        "set:field8,set:fielda8,set:fieldb0,set:fieldb4");
      delete state.fielda0; delete state.fielda4;
      api.setSwingTarget(0x1828, 7, mode === 7, 6, .001);
      assert(!("fielda0" in state) && !("fielda4" in state));
      equal(state.field9c, 0x7fffffff);
    }
  });
  await test("Fudger swing new-mode write order uses captured previous mode", () => {
    const { api, state, events } = observe({ field10: 99, field8: 7 }, (object, key) => {
      if (key === "field9c") object.field8 = 6;
    });
    api.setSwingTarget(0x1828, 300, false, 8, .5);
    equal(events.join(","), "get:field10,get:field8,set:field9c,set:field10," +
      "set:field8,set:fielda8,set:fieldb0,set:fieldb4,set:fielda0,set:field9c,set:fielda4");
    equal(state.field9c, 300);
  });
  await test("Fudger swing damping preserves raw unordered payloads and clamps ordered negatives", () => {
    for (const damping of [
      { low: 0xdeadbeef, high: 0x7ff00000 }, { low: 0xffffffff, high: 0xfff80000 },
      raw(Infinity), raw(.001), raw(9.5),
    ]) {
      const { api, state } = fixture({ field8: 6, field10: 10 });
      api.setSwingTarget(0x1828, 20, false, 10, damping);
      equal(state.fieldb0, damping.low); equal(state.fieldb4, damping.high);
      const restored = JSON.parse(JSON.stringify(state));
      equal(restored.fieldb0, damping.low); equal(restored.fieldb4, damping.high);
    }
    for (const damping of [-Infinity, -1, -0, 0, .0009, raw(-Infinity), raw(-0)]) {
      const { api, state } = fixture({ field8: 6, field10: 10 });
      api.setSwingTarget(0x1828, 20, false, 10, damping);
      equal(double(state, "fieldb0", "fieldb4"), .001);
    }
    const { api, state } = fixture({ field8: 6, field10: 10 });
    api.setSwingTarget(0x1828, 20, false, 10, NaN);
    assert(Number.isNaN(double(state, "fieldb0", "fieldb4")));
  });
  await test("Fudger swing raw damping reloads selected halves around the low-half store", () => {
    const damping = raw(1), reads = [];
    const source = new Proxy(damping, {
      get(object, key) { reads.push(key); return object[key]; },
    });
    const { api, state } = observe({ field8: 6, field10: 10 }, (object, key) => {
      if (key === "fieldb0") damping.high = 0xfff00001;
    });
    api.setSwingTarget(0x1828, 20, false, 8, source);
    equal(reads.join(","), "low,high,low,high");
    equal(state.fieldb0, 0); equal(state.fieldb4, 0xfff00001);
    Object.assign(damping, raw(-1)); reads.length = 0;
    api.setSwingTarget(0x1828, 20, false, 8, source);
    equal(reads.join(","), "low,high");
    equal(double(state, "fieldb0", "fieldb4"), .001);
  });
  await test("Fudger controls reject missing offsets, malformed records and noninteger native longs", () => {
    const { api, actor, state } = fixture();
    for (const offset of [-1, 1.5, NaN, Infinity, 0x100000000, "0x1828"]) {
      fails(() => api.setFudgerNow(offset, 0), "offset");
    }
    fails(() => api.setFudgerNow(0, 0), 'actor.fudgers["0x0"]');
    for (const bad of [null, [], 3, "state"]) {
      actor.fudgers["0x298"] = bad;
      fails(() => api.setLowerLim(0x298, 0), 'actor.fudgers["0x298"]');
    }
    for (const value of [undefined, null, false, "1", .5, NaN, Infinity, -Infinity, -0x80000001, 0x80000000]) {
      fails(() => api.setFudgerNow(0x1828, value), "target");
      fails(() => api.setLowerLim(0x1828, value), "limit");
      fails(() => api.setUpperLim(0x1828, value), "limit");
      fails(() => api.setDriftTarget(0x1828, value), "target");
      fails(() => api.decayToTarget(0x1828, undefined, value, 0), "value");
    }
    equal(JSON.stringify(state), "{}");
  });
  await test("Fudger validation is lazy and leaves native partial writes visible on errors", () => {
    const { api, state } = fixture({ field0: "bad", field8: 1 });
    fails(() => api.setAimTarget(0x1828, 10), "field0");
    assert(!("field10" in state));
    fails(() => api.resume(0x1828), "fieldc");
    fails(() => api.setDefaultAimRate(0x1828, 10, undefined, 0, 0), "accelerationSteps");
    assert(!("field70" in state));
    fails(() => api.setDefaultAimRate(0x1828, 10, 2, undefined, 0), "damping");
    equal(state.field70, 1); equal(state.field68, 2);
    fails(() => api.setDefaultAimRate(0x1828, 10, -1, 25, undefined), "braking");
    equal(double(state, "field58", "field5c"), .25);
    fails(() => api.setDefaultAimRate(0x1828, undefined, -1, -1, 8), "rate");
    equal(state.field6c, 8);
    delete state.field58;
    fails(() => api.setDefaultAimRate(0x1828, 1000, -1, -1, -1), "field58");
    equal(double(state, "field50", "field54"), 10);
    equal(state.field40, raw(5).low);
  });
  await test("Fudger raw halves and swing parameters reject malformed values at reached reads", () => {
    const { api, state } = fixture({ field8: 6, field10: 10 });
    for (const flag of [undefined, null, "true", .5, NaN, Infinity, -0x80000001, 0x100000000]) {
      fails(() => api.setSwingTarget(0x1828, 20, flag, 5, 1), "alternate");
    }
    fails(() => api.setSwingTarget(0x1828, 20, false, 1.5, 1), "length");
    fails(() => api.setSwingTarget(0x1828, .5, false, 5, 1), "target");
    assert(!("field9c" in state));
    for (const damping of [undefined, null, "1", []]) {
      fails(() => api.setSwingTarget(0x1828, 20, false, 8, damping), "damping");
      equal(state.fielda8, 8); equal(state.field10, 20);
      assert(!("fieldb0" in state));
    }
    for (const low of [-1, .5, undefined, 0x100000000]) {
      fails(() => api.setSwingTarget(0x1828, 20, false, 8, { low, high: 0 }), "low");
    }
    fails(() => api.setSwingTarget(0x1828, 20, false, 8, { low: 0, high: -1 }), "high");
    state.field68 = 1; state.field58 = -1; state.field5c = 0;
    fails(() => api.setDefaultAimRate(0x1828, 1000, -1, -1, -1), "field58");
  });
  await test("Fudger overwritten state is not validated or filled from invented defaults", () => {
    const { api, state } = fixture({ field8: "old", field4: 999, field10: null, field20: [] });
    api.setFudgerNow(0x1828, -0);
    equal(state.field8, 0); equal(state.field4, 1);
    assert(Object.is(state.field10, 0) && Object.is(state.field20, 0));
    state.field68 = "old"; state.field58 = -1; state.field5c = -1;
    api.setDefaultAimRate(0x1828, 0, 0, 0, 0);
    equal(double(state, "field38", "field3c"), 1);
    equal(state.field58, 0); equal(state.field5c, 0);
  });
}
