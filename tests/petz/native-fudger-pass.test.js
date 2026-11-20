import { createNativeFudgerPass } from "/petz/native-fudger-pass.js";

// Complete union of the native pass's reachable controller/destination offsets.
const always = [[0x1e0, 0x31f8], [0x298, 0x3200], [0x350, 0x31fc],
  [0xe18, 0x31f4], [0xed0, 0x31cc]];
const typeTwo = [[0x1de8, 0x325c], [0x1ea0, 0x3264], [0x1f58, 0x3260]];
const shared = [[0xbf0, 0x31c0], [0xca8, 0x31c4], [0xd60, 0x31c8]];
const typeZero = [[0x408, 0x320c], [0x4c0, 0x3210], [0x578, 0x3214],
  [0x858, 0x3218], [0x7a0, 0x321c], [0x6e8, 0x322c], [0x630, 0x3228],
  [0x910, 0x3238], [0x9c8, 0x323c], [0x1828, 0x31d4], [0x2b90, null],
  [0xf88, 0x3224], [0x1040, 0x3220]];
const groupOffsets = Array.from({ length: 15 }, (_, index) => 0x20c8 + index * 0xb8);
const key = offset => `0x${offset.toString(16)}`;
const field = offset => `field${offset.toString(16)}`;

// Minimum fixture with every branch's required inventory. field20 is only an
// input at 0x2b90; the pass creates it elsewhere. field4 is needed for mode zero.
export function fullPassFixture(mode = 0, controllerMode = 0) {
  const scales = { field11900: 0, field118fc: 0 };
  const ballz = { fieldc: { field184: scales } };
  const actor = { execution: { field2d5c: mode, field3080: ballz }, fudgers: {} };
  for (const [offset, destination] of [...always, ...typeTwo, ...shared, ...typeZero]) {
    actor.fudgers[key(offset)] = { field8: controllerMode, field4: 0 };
    if (destination !== null) actor.execution[field(destination)] = destination;
  }
  actor.fudgers["0x2b90"].field20 = 58;
  for (const offset of groupOffsets) actor.fudgers[key(offset)] = { field10: 9, field8: controllerMode, field4: 0 };
  for (let group = 1; group <= 15; group++) ballz[field(0x988 + group * 4)] = group;
  const calls = [];
  const world = {
    internalUpdateFudger(currentActor, offset, input) {
      calls.push({ kind: "step", receiver: this, actor: currentActor, offset, input });
      return (input + 1) | 0;
    },
    morphAddedBallz(currentActor, currentBallz, group, value, force) {
      calls.push({ kind: "morph", receiver: this, actor: currentActor, ballz: currentBallz, group, value, force });
      currentBallz[field(0x988 + group * 4)] = value;
    },
  };
  return { actor, ballz, scales, world, calls, api: createNativeFudgerPass(actor, world) };
}

export default async function (test, equal, assert) {
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  const offsets = fixture => fixture.calls.filter(call => call.kind === "step").map(call => call.offset);
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));

  await test("Raw Fudger pass full minimum fixture and inactive controllers", () => {
    const f = fullPassFixture();
    equal(f.api.updateFudgers(), undefined);
    equal(Object.keys(f.actor.fudgers).length, 39);
    equal(f.calls.filter(call => call.kind === "step").length, 0);
    equal(f.calls.length, 14); // Group 9 already matches its target.
    for (const [offset, destination] of [...always, ...shared, ...typeZero]) {
      equal(f.actor.fudgers[key(offset)].field20, destination ?? 58);
    }
    for (const [offset] of typeTwo) assert(!Object.hasOwn(f.actor.fudgers[key(offset)], "field20"));
  });
  await test("Raw Fudger pass branch matrix and exact channel order", () => {
    for (const mode of [-0x80000000, -1, 0, 1, 2, 3, 0x7fffffff]) {
      const f = fullPassFixture(mode, 1);
      f.api.updateFudgers();
      const expected = [...always, ...(mode === 2 ? typeTwo : []),
        ...(mode === 0 || mode === 2 ? shared : []), ...(mode === 0 ? typeZero : [])].map(([offset]) => offset);
      if (mode === 0) expected.push(...groupOffsets.filter((_, index) => index !== 8));
      same(offsets(f), expected);
      for (const [offset, destination] of [...always, ...typeTwo, ...shared, ...typeZero]) {
        if (destination !== null) equal(f.actor.execution[field(destination)], destination + Number(expected.includes(offset)));
      }
    }
  });
  await test("Raw Fudger pass calls keep world, actor and Ballz identities", () => {
    const f = fullPassFixture(0, 1);
    f.api.updateFudgers();
    for (const call of f.calls) {
      equal(call.receiver, f.world); equal(call.actor, f.actor);
      if (call.kind === "morph") { equal(call.ballz, f.ballz); equal(call.force, false); }
    }
    for (let group = 1; group <= 15; group++) {
      if (group === 9) continue;
      const index = f.calls.findIndex(call => call.kind === "morph" && call.group === group);
      equal(f.calls[index - 1].offset, groupOffsets[group - 1]);
      equal(f.calls[index].value, group + 1);
    }
  });
  await test("Raw Fudger pass keeps callback-owned value distinct from returned output", () => {
    const f = fullPassFixture(1, 1);
    f.world.internalUpdateFudger = (actor, offset, input) => {
      equal(actor.fudgers[key(offset)].field20, input);
      actor.fudgers[key(offset)].field20 = -900;
      return -700;
    };
    f.api.updateFudgers();
    for (const [offset, destination] of always) {
      equal(f.actor.fudgers[key(offset)].field20, -900);
      equal(f.actor.execution[field(destination)], -700);
    }
  });
  await test("Raw Fudger pass inactive path captures mode before value store and reads byte afterward", () => {
    for (const initialMode of [0, 1]) {
      const f = fullPassFixture(1);
      const state = { field8: initialMode, field4: 0 };
      f.actor.fudgers["0x1e0"] = new Proxy(state, {
        set(object, name, value) {
          object[name] = value;
          if (name === "field20") { object.field8 = initialMode === 0 ? 1 : 0; object.field4 = initialMode === 0 ? 255 : 0; }
          return true;
        },
      });
      f.api.updateFudgers();
      same(offsets(f), [0x1e0]);
    }
    const f = fullPassFixture(1);
    f.actor.fudgers["0x1e0"] = new Proxy({ field8: 0, field4: 0 }, {
      set(object, name, value) { object[name] = value; if (name === "field20") object.field8 = 1; return true; },
    });
    f.api.updateFudgers();
    same(offsets(f), []);
  });
  await test("Raw Fudger pass native mode-before-input and input-before-mode loads", () => {
    const f = fullPassFixture(0), log = [];
    f.actor.execution = new Proxy(f.actor.execution, {
      get(object, name) { if (name !== "field3080") log.push(`read:${name}`); return object[name]; },
    });
    for (const [offset] of [...always, ...typeTwo, ...shared, ...typeZero]) {
      f.actor.fudgers[key(offset)] = new Proxy(f.actor.fudgers[key(offset)], {
        get(object, name) { log.push(`${key(offset)}:${name}`); return object[name]; },
      });
    }
    f.api.updateFudgers();
    for (const [offset, destination] of [...always.slice(0, 3), ...shared, ...typeZero.filter(pair => pair[1] !== null)]) {
      const modeIndex = log.indexOf(`${key(offset)}:field8`), valueIndex = log.indexOf(`read:${field(destination)}`);
      equal(modeIndex < valueIndex, [0x1e0, 0xbf0, 0x408, 0xf88].includes(offset));
    }
  });
  await test("Raw Fudger pass all nonzero signed modes short circuit absent activity bytes", () => {
    for (const mode of [-0x80000000, -1, 1, 4, 0x7fffffff]) {
      const f = fullPassFixture(0, mode);
      for (const state of Object.values(f.actor.fudgers)) delete state.field4;
      f.api.updateFudgers();
      equal(offsets(f).length, 35);
    }
  });
  await test("Raw Fudger pass every nonzero activity byte enables mode zero", () => {
    for (const byte of [0, 1, 2, 128, 255]) {
      const f = fullPassFixture(1);
      for (const [offset] of always) f.actor.fudgers[key(offset)].field4 = byte;
      f.api.updateFudgers();
      equal(offsets(f).length, byte === 0 ? 0 : 5);
    }
  });
  await test("Raw Fudger pass first branch discriminator is captured before points store", () => {
    const f = fullPassFixture(2, 1);
    f.actor.execution = new Proxy(f.actor.execution, {
      set(object, name, value) { object[name] = value; if (name === "field31cc") object.field2d5c = 1; return true; },
    });
    f.api.updateFudgers();
    same(offsets(f), [...always, ...typeTwo].map(([offset]) => offset));
  });
  await test("Raw Fudger pass rereads discriminator between blocks but not inside a block", () => {
    const f = fullPassFixture(2, 1), original = f.world.internalUpdateFudger;
    f.world.internalUpdateFudger = function (actor, offset, input) {
      if (offset === 0x1de8) actor.execution.field2d5c = 0;
      if (offset === 0xbf0) actor.execution.field2d5c = 1;
      return original.call(this, actor, offset, input);
    };
    f.api.updateFudgers();
    same(offsets(f), [...always, ...typeTwo, ...shared].map(([offset]) => offset));
  });
  await test("Raw Fudger pass visits every one of 39 controllers when live subtype changes", () => {
    const f = fullPassFixture(2, 1), original = f.world.internalUpdateFudger;
    f.ballz.field9ac = 100; // Group 9 must differ from its target as well.
    f.world.internalUpdateFudger = function (actor, offset, input) {
      if (offset === 0x1de8) actor.execution.field2d5c = 0;
      return original.call(this, actor, offset, input);
    };
    f.api.updateFudgers();
    same(offsets(f), [...always, ...typeTwo, ...shared, ...typeZero].map(([offset]) => offset).concat(groupOffsets));
    equal(f.calls.filter(call => call.kind === "morph").length, 15);
  });
  await test("Raw Fudger pass callbacks synchronously affect subsequent raw inputs and modes", () => {
    const f = fullPassFixture(1), original = f.world.internalUpdateFudger;
    f.actor.fudgers["0x1e0"].field8 = 1;
    f.world.internalUpdateFudger = function (actor, offset, input) {
      if (offset === 0x1e0) {
        actor.execution.field3200 = -0x80000000;
        actor.fudgers["0x298"].field8 = -1;
      }
      if (offset === 0x298) {
        equal(input, -0x80000000);
        actor.execution.field31fc = 0x7fffffff;
        actor.fudgers["0x350"].field4 = 255;
      }
      return original.call(this, actor, offset, input);
    };
    f.api.updateFudgers();
    same(offsets(f), [0x1e0, 0x298, 0x350]);
    equal(f.actor.execution.field3200, -0x7fffffff);
    equal(f.actor.execution.field31fc, -0x80000000);
  });
  await test("Raw Fudger pass shared zero-or-two test uses one discriminator load", () => {
    const f = fullPassFixture(1, 1);
    let reads = 0;
    Object.defineProperty(f.actor.execution, "field2d5c", { get() { return [1, 1, 0][reads++]; } });
    f.api.updateFudgers();
    equal(reads, 3);
    assert(!offsets(f).includes(0xbf0));
    assert(offsets(f).includes(0x408));
  });
  await test("Raw Fudger pass signed scale subtraction/addition wraps both extremes", () => {
    for (const [value, base, input, output, expected] of [
      [-0x80000000, 1, 0x7fffffff, 0x7fffffff, -0x80000000],
      [0x7fffffff, -1, -0x80000000, -0x80000000, 0x7fffffff],
      [-7, 5, -12, -9, -4],
    ]) {
      const f = fullPassFixture(1, 1);
      f.actor.execution.field31f4 = value; f.actor.execution.field31cc = value;
      f.scales.field11900 = base; f.scales.field118fc = base;
      f.world.internalUpdateFudger = (_, offset, actual) => {
        if (offset === 0xe18 || offset === 0xed0) { equal(actual, input); return output; }
        return actual;
      };
      f.api.updateFudgers();
      equal(f.actor.execution.field31f4, expected); equal(f.actor.execution.field31cc, expected);
    }
  });
  await test("Raw Fudger pass rereads captured scale pointer and resolves next breed pointer live", () => {
    const f = fullPassFixture(1, 1);
    f.actor.execution.field31f4 = 100; f.actor.execution.field31cc = 200;
    f.scales.field11900 = 10;
    const nextScales = { field118fc: 40 };
    f.world.internalUpdateFudger = (actor, offset, input) => {
      if (offset === 0xe18) {
        equal(input, 90); f.scales.field11900 = 20;
        actor.execution.field3080 = { fieldc: { field184: nextScales } };
        return 7;
      }
      if (offset === 0xed0) { equal(input, 160); nextScales.field118fc = 50; return 8; }
      return input;
    };
    f.api.updateFudgers();
    equal(f.actor.execution.field31f4, 27); equal(f.actor.execution.field31cc, 58);
  });
  await test("Raw Fudger pass scale pointer load order brackets destination load", () => {
    const f = fullPassFixture(1), log = [];
    f.ballz.fieldc = new Proxy(f.ballz.fieldc, {
      get(object, name) { log.push(name); return object[name]; },
    });
    f.actor.execution = new Proxy(f.actor.execution, {
      get(object, name) { if (name === "field31f4" || name === "field3080") log.push(name); return object[name]; },
    });
    f.api.updateFudgers();
    same(log.slice(0, 3), ["field3080", "field31f4", "field184"]);
  });
  await test("Raw Fudger pass self-valued controller discards return and preserves mutation", () => {
    for (const mutate of [false, true]) {
      const f = fullPassFixture(0, 1);
      f.world.internalUpdateFudger = (actor, offset, input) => {
        if (offset === 0x2b90) { equal(input, 58); if (mutate) actor.fudgers["0x2b90"].field20 = -99; }
        return -500;
      };
      f.api.updateFudgers();
      equal(f.actor.fudgers["0x2b90"].field20, mutate ? -99 : 58);
      assert(!Object.hasOwn(f.actor.execution, "field2bb0"));
    }
  });
  await test("Raw Fudger pass group target and minus-one locks avoid mode/value access", () => {
    for (const locked of [false, true]) {
      const f = fullPassFixture();
      for (let group = 1; group <= 15; group++) {
        f.actor.fudgers[key(groupOffsets[group - 1])] = { field10: group };
        f.ballz[field(0x988 + group * 4)] = locked ? -1 : group;
      }
      f.api.updateFudgers();
      equal(f.calls.length, 0);
      for (const offset of groupOffsets) assert(!Object.hasOwn(f.actor.fudgers[key(offset)], "field20"));
    }
  });
  await test("Raw Fudger pass locked groups still load explicit targets before activities", () => {
    const f = fullPassFixture();
    f.ballz.field98c = -1;
    delete f.actor.fudgers["0x20c8"].field10;
    fails(() => f.api.updateFudgers(), "field10");
  });
  await test("Raw Fudger pass group target is captured before live activity read", () => {
    const f = fullPassFixture(), state = f.actor.fudgers["0x20c8"];
    Object.defineProperty(f.ballz, "field98c", {
      get() { state.field10 = 1; return 1; }, set() {},
    });
    f.api.updateFudgers();
    equal(f.calls[0].kind, "morph"); equal(f.calls[0].group, 1);
    equal(state.field20, 1);
  });
  await test("Raw Fudger pass group morph reloads Ballz after step and sees later mutations", () => {
    const f = fullPassFixture(0, 1), next = { ...f.ballz }, seen = [];
    f.world.internalUpdateFudger = (actor, offset, input) => {
      if (offset === 0x20c8) actor.execution.field3080 = next;
      return input;
    };
    f.world.morphAddedBallz = (actor, current, group, value, force) => {
      equal(actor, f.actor); equal(current, next); equal(force, false);
      seen.push(group);
      if (group === 1) next.field990 = -1;
      if (group === 3) f.actor.execution.field2d5c = 1;
    };
    f.api.updateFudgers();
    same(seen, [1, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15]);
  });
  await test("Raw Fudger pass signed group words include negative and extreme non-sentinels", () => {
    for (const value of [-0x80000000, -2, 0, 0x7fffffff]) {
      const f = fullPassFixture(0, 1);
      f.ballz.field98c = value;
      f.api.updateFudgers();
      const step = f.calls.find(call => call.offset === 0x20c8);
      equal(step.input, value);
      equal(f.calls.find(call => call.kind === "morph").value, (value + 1) | 0);
    }
  });
  await test("Raw Fudger pass no eager requirements for unreachable fields or callbacks", () => {
    const f = fullPassFixture(1);
    for (const [offset, destination] of [...typeTwo, ...shared, ...typeZero]) {
      delete f.actor.fudgers[key(offset)];
      if (destination !== null) delete f.actor.execution[field(destination)];
    }
    for (const offset of groupOffsets) delete f.actor.fudgers[key(offset)];
    for (let group = 1; group <= 15; group++) delete f.ballz[field(0x988 + group * 4)];
    f.api = createNativeFudgerPass(f.actor);
    equal(f.api.updateFudgers(), undefined);
  });
  await test("Raw Fudger pass validates explicit signed fields, bytes and references", () => {
    for (const invalid of [undefined, null, true, 0.5, NaN, Infinity, 0x80000000, -0x80000001]) {
      const f = fullPassFixture(1);
      f.actor.execution.field31f8 = invalid;
      fails(() => f.api.updateFudgers(), "field31f8");
    }
    for (const invalid of [-1, 256, undefined, true]) {
      const f = fullPassFixture(1); f.actor.fudgers["0x1e0"].field4 = invalid;
      fails(() => f.api.updateFudgers(), "field4");
    }
    for (const [modify, text] of [
      [f => { delete f.actor.execution; }, "actor.execution"],
      [f => { delete f.actor.fudgers["0x1e0"]; }, "fudger 0x1e0"],
      [f => { delete f.actor.execution.field3080; }, "field3080"],
      [f => { delete f.ballz.fieldc; }, "Ballz.fieldc"],
      [f => { delete f.ballz.fieldc.field184; }, "field184"],
      [f => { delete f.scales.field11900; }, "field11900"],
      [f => { delete f.scales.field118fc; }, "field118fc"],
    ]) {
      const f = fullPassFixture(1); modify(f); fails(() => f.api.updateFudgers(), text);
    }
  });
  await test("Raw Fudger pass rejects missing or asynchronous callbacks and non-signed outputs", () => {
    const f = fullPassFixture(1, 1);
    delete f.world.internalUpdateFudger;
    fails(() => f.api.updateFudgers(), "internalUpdateFudger");
    for (const output of [undefined, null, false, 1.5, 0x80000000, -0x80000001, NaN]) {
      f.world.internalUpdateFudger = () => output;
      fails(() => f.api.updateFudgers(), "internalUpdateFudger output");
    }
    f.world.internalUpdateFudger = () => Promise.resolve(0);
    fails(() => f.api.updateFudgers(), "synchronous internalUpdateFudger");
    const g = fullPassFixture();
    delete g.world.morphAddedBallz;
    fails(() => g.api.updateFudgers(), "morphAddedBallz");
    g.world.morphAddedBallz = () => Promise.resolve();
    fails(() => g.api.updateFudgers(), "synchronous morphAddedBallz");
  });
  await test("Raw Fudger pass propagates callback failures without rollback or later reads", () => {
    const f = fullPassFixture(1, 1), failure = new Error("native callback failed");
    f.world.internalUpdateFudger = (actor, offset) => {
      if (offset === 0x298) { actor.fudgers["0x298"].field20 = -10; throw failure; }
      return -20;
    };
    let caught;
    try { f.api.updateFudgers(); } catch (error) { caught = error; }
    equal(caught, failure);
    equal(f.actor.execution.field31f8, -20);
    equal(f.actor.execution.field3200, 0x3200);
    equal(f.actor.fudgers["0x298"].field20, -10);
    assert(!Object.hasOwn(f.actor.fudgers["0x350"], "field20"));
  });
}
