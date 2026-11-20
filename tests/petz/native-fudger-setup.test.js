import { createNativeFudgerSetup } from "/petz/native-fudger-setup.js";

export default async function (test, equal, assert) {
  const fixture = () => {
    const state = {
      field0: 1, field8: 9, field10: 5, field20: 120, field30: 300,
      field38: 9, field3c: 9, field40: 0, field44: 0x3ff00000,
      field48: 9, field4c: 9, field50: 0, field54: 0x40000000,
      field58: 9, field5c: 9, field60: 0, field64: 0x3fe00000,
      field78: -120, field7c: 1, field80: 9, field84: 9,
      field88: 9, field8c: 9, field90: 9, field94: 9, unrelated: "keep",
    };
    const actor = { fudgers: { "0x1828": state, "0x350": { ...state }, "0x298": { ...state } } };
    // Any unexpected native boundary is a test failure, not a silently empty stub.
    const world = new Proxy({}, { get() { throw new Error("Unexpected world callback"); } });
    return { actor, state, api: createNativeFudgerSetup(actor, world) };
  };
  const increment = state => {
    const view = new DataView(new ArrayBuffer(8));
    view.setUint32(0, state.field90, true); view.setUint32(4, state.field94, true);
    return view.getFloat64(0, true);
  };
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };

  await test("Fudger reset copies raw double halves and normalizes angular reset targets", () => {
    for (const kind of [0, 1, 2, 3, -1]) {
      const { state, api } = fixture();
      state.field0 = kind;
      equal(api.resetStackFudger(0x1828), undefined);
      equal(state.field48, 0); equal(state.field4c, 0x40000000);
      equal(state.field38, 0); equal(state.field3c, 0x3ff00000);
      equal(state.field58, 0); equal(state.field5c, 0x3fe00000);
      equal(state.field10, kind === 1 || kind === 2 ? 44 : 300);
      equal(state.field8, 2); equal(state.field20, 120);
      equal(state.field7c, 1); equal(state.unrelated, "keep");
    }
  });
  await test("Fudger reset sentinel skips kind and leaves target and alignment untouched", () => {
    const { state, api } = fixture();
    delete state.field0;
    state.field30 = 0x7fffffff;
    state.field50 = 0xffffffff; state.field54 = 0xfff80000;
    api.resetStackFudger(0x1828);
    equal(state.field8, 0); equal(state.field10, 5); equal(state.field7c, 1);
    equal(state.field48, 0xffffffff); equal(state.field4c, 0xfff80000);
  });
  await test("Fudger reset preserves inclusive half turns and i32 extreme normalization", () => {
    for (const [target, expected] of [[-128, -128], [128, 128], [-129, 127],
      [129, -127], [-384, -128], [384, 128], [-0x80000000, 0], [0x7ffffffe, -2]]) {
      const { state, api } = fixture();
      state.field30 = target;
      api.resetStackFudger(0x1828);
      equal(state.field10, expected);
    }
  });
  await test("Fudger reset preserves native load capture and chronological stores", () => {
    const { actor, state, api } = fixture(), stores = [];
    actor.fudgers["0x1828"] = new Proxy(state, {
      set(object, key, value) {
        stores.push(key);
        object[key] = value;
        if (key === "field48") { object.field54 = 99; object.field40 = 99; object.field44 = 123; }
        if (key === "field58") object.field30 = -129;
        if (key === "field10") object.field0 = 0;
        return true;
      },
    });
    api.resetStackFudger(0x1828);
    equal(stores.join(","), "field48,field4c,field38,field58,field3c,field5c,field10,field8,field10");
    equal(state.field4c, 0x40000000); equal(state.field38, 0);
    equal(state.field3c, 123); equal(state.field10, 127);
  });
  await test("Fudger setup sets byte before raw target and isolates embedded offsets", () => {
    const { actor, state, api } = fixture(), stores = [];
    actor.fudgers["0x350"] = new Proxy({}, {
      set(object, key, value) { stores.push([key, value]); object[key] = value; return true; },
    });
    equal(api.setupStateAlignment(0x350, 0x7fffffff), undefined);
    equal(JSON.stringify(stores), JSON.stringify([["field7c", 1], ["field78", 0x7fffffff]]));
    equal(state.field78, -120); equal(actor.fudgers["0x298"].field78, -120);
    api.setupStateAlignment(0x298, -0x80000000);
    equal(actor.fudgers["0x298"].field78, -0x80000000);
  });
  await test("Fudger inactive alignment reads no other fields or step argument", () => {
    const actor = { fudgers: { "0x350": { field7c: 0 } } };
    const api = createNativeFudgerSetup(actor);
    equal(api.startStateAlignment(0x350, undefined), undefined);
    equal(JSON.stringify(actor.fudgers["0x350"]), '{"field7c":0}');
  });
  await test("Fudger alignment kind matrix preserves signed differences and raw byte truth", () => {
    for (const kind of [0, 1, 2, 3, -0x80000000, 0x7fffffff]) {
      for (const pending of [1, 2, 128, 255]) {
        const { state, api } = fixture();
        state.field0 = kind; state.field7c = pending;
        if (![0, 1, 2].includes(kind)) { delete state.field20; delete state.field78; }
        equal(api.startStateAlignment(0x1828, 4), undefined);
        equal(increment(state), kind === 1 ? 4 : kind === 0 || kind === 2 ? 60 : 0);
        equal(state.field7c, 0); equal(state.field8, 4); equal(state.field80, 4);
        equal(state.field84, 0); equal(state.field88, 0); equal(state.field8c, 0);
        equal(state.field10, 5); equal(state.unrelated, "keep");
        const before = JSON.stringify(state);
        api.startStateAlignment(0x1828, 100);
        equal(JSON.stringify(state), before);
      }
    }
  });
  await test("Fudger alignment wraps i32 subtraction and uses one-turn angular folding", () => {
    for (const [kind, value, target, expected] of [
      [0, -0x80000000, 1, 0x7fffffff], [2, 0x7fffffff, -1, -0x80000000],
      [1, 0, 128, 128], [1, 0, -128, 128], [1, 0, 1024, 768],
      [1, 1024, 0, 0], [1, -0x80000000, 0x7fffffff, -1],
      [1, 0x7fffffff, -0x80000000, 1],
    ]) {
      const { state, api } = fixture();
      Object.assign(state, { field0: kind, field20: value, field78: target });
      api.startStateAlignment(0x1828, 1);
      equal(increment(state), expected);
    }
  });
  await test("Fudger alignment division allows negative, extreme and fractional increments", () => {
    for (const steps of [-0x80000000, -7, -1, 1, 3, 0x7fffffff]) {
      const { state, api } = fixture();
      api.startStateAlignment(0x1828, steps);
      equal(increment(state), 16 / steps);
      equal(state.field80, steps);
    }
    const { state, api } = fixture();
    state.field0 = 9;
    api.startStateAlignment(0x1828, -1);
    assert(Object.is(increment(state), -0));
    equal(state.field90, 0); equal(state.field94, 0x80000000);
  });
  await test("Fudger zero-step FDIV produces serializable raw infinity or x87 indefinite", () => {
    for (const [value, high, expected] of [[1, 0x7ff00000, Infinity],
      [-1, 0xfff00000, -Infinity], [0, 0xfff80000, NaN]]) {
      const { state, api } = fixture();
      Object.assign(state, { field0: 0, field20: value, field78: 0 });
      api.startStateAlignment(0x1828, 0);
      equal(state.field90, 0); equal(state.field94, high);
      equal(state.field8, 4); equal(state.field7c, 0);
      const restored = JSON.parse(JSON.stringify(state));
      if (Number.isNaN(expected)) assert(Number.isNaN(increment(restored)));
      else equal(increment(restored), expected);
    }
  });
  await test("Fudger alignment preserves chronological stores and captured kind", () => {
    const { actor, state, api } = fixture(), stores = [];
    actor.fudgers["0x1828"] = new Proxy(state, {
      set(object, key, value) {
        stores.push(key); object[key] = value;
        if (key === "field7c") { object.field0 = 0; object.field78 = 124; }
        if (key === "field8") { object.field20 = 999; object.field80 = 999; }
        return true;
      },
    });
    api.startStateAlignment(0x1828, 2);
    equal(stores.join(","), "field88,field80,field7c,field84,field8c,field8,field90,field94");
    equal(increment(state), 2);
  });
  await test("Fudger methods reload the selected record and validate only reached raw fields", () => {
    const { actor, state, api } = fixture();
    actor.fudgers["0x1828"] = { field7c: 0 };
    api.startStateAlignment(0x1828, 4);
    equal(state.field8, 9);
    fails(() => api.resetStackFudger(0x298 + 0.1), "offset");
    fails(() => api.resetStackFudger(0x999), "0x999");
    fails(() => api.setupStateAlignment(0x350, 2147483648), "target");
    equal(actor.fudgers["0x350"].field7c, 1);
    for (const flag of [undefined, true, -1, 256, 1.5]) {
      actor.fudgers["0x1828"] = { field7c: flag };
      fails(() => api.startStateAlignment(0x1828, 4), "field7c");
    }
    actor.fudgers["0x1828"] = { field7c: 1 };
    fails(() => api.startStateAlignment(0x1828, NaN), "steps");
    equal(actor.fudgers["0x1828"].field88, undefined);
    fails(() => api.startStateAlignment(0x1828, 3), "field0");
    equal(actor.fudgers["0x1828"].field88, 0);
    equal(actor.fudgers["0x1828"].field80, 3);
    equal(actor.fudgers["0x1828"].field7c, 1);
  });
  await test("Fudger reset rejects absent or incorrectly signed raw halves at their reached load", () => {
    const { state, api } = fixture();
    delete state.field44;
    fails(() => api.resetStackFudger(0x1828), "field44");
    equal(state.field48, 0); equal(state.field4c, 9);
    state.field44 = -1;
    fails(() => api.resetStackFudger(0x1828), "field44");
    state.field44 = 0xffffffff;
    api.resetStackFudger(0x1828);
    equal(state.field3c, 0xffffffff);
  });
}
