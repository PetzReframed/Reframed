import { createNativeLightFrameUpdate } from "/petz/native-light-frame-update.js";

export default async function (test, equal, assert) {
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };
  const fixture = () => {
    const execution = { field3364: null, field3080: { field9a1c: 2 },
      flag2d38: 0, flag2d39: 1, flag2d3a: 0, field2d3c: 12,
      field2d40: 0, field2d44: 0x3ff00000 };
    for (const base of [0x3084, 0x31b8]) {
      for (let offset = 0; offset < 0xe4; offset += 4) execution[`field${(base + offset).toString(16)}`] = 0;
    }
    const actor = { execution, fudgers: {
      "0x298": { field8: 0, field10: 0 }, "0x350": { field8: 0, field10: 0 },
    } };
    const events = [], rect = { left: 1, top: 2, right: 21, bottom: 42 };
    const world = {
      getFrameRect(a) { assert(a === actor); events.push("rect"); return rect; },
      getSwingInputs(a, sprite, out) {
        assert(a === actor && sprite === execution.field3364);
        events.push("inputs"); out.x = 7; out.y = -9;
      },
      updateSwing(a) { assert(a === actor); events.push("swing"); api.updateSwing(); },
      updateFudgers(a) { assert(a === actor); events.push("fudgers"); },
      moveFrameRect(a, resources, moved, current, reference) {
        assert(a === actor && resources === execution.field3080 && moved !== rect);
        equal(current, 0x31b8); equal(reference, 0x3084); events.push("move");
      },
      setFrameRect(a, moved) { assert(a === actor && moved !== rect); events.push("setRect"); },
      copyFrameState(a, destination, source) {
        assert(a === actor); equal(destination, 0x3084); equal(source, 0x31b8);
        events.push(`copy:${execution.flag2d48}`);
        // Fixture-only copy of the compare window, not a BallState assignment.
        for (let offset = 0; offset < 0xe4; offset += 4) {
          execution[`field${(destination + offset).toString(16)}`] =
            execution[`field${(source + offset).toString(16)}`];
        }
      },
      getHoldPoint(a, out) { assert(a === actor); events.push("hold"); out.x = 3; out.y = 4; return out; },
      setHoldPoint(a, out, x, y) { assert(a === actor); events.push(`setHold:${x},${y}`); return out; },
    };
    const api = createNativeLightFrameUpdate(actor, world);
    return { actor, execution, world, api, events, rect };
  };

  await test("Light frame exposes exactly the three native entry points", () => {
    equal(Object.keys(createNativeLightFrameUpdate()).sort().join(","),
      "popScriptLight,popScriptOnHoldPoint,updateSwing");
  });
  await test("Swing null target touches no callbacks or unrelated fields", () => {
    const api = createNativeLightFrameUpdate({ execution: { field3364: null } },
      new Proxy({}, { get() { throw new Error("Unexpected callback"); } }));
    equal(api.updateSwing(), undefined);
  });
  await test("Swing hydrates a serialized target without replacing canonical pointer storage", () => {
    const f = fixture(), peer = { id: 7 };
    f.execution.field3364 = "peer";
    f.world.resolveLightFrameTarget = (a, raw) => {
      assert(a === f.actor); equal(raw, "peer"); return peer;
    };
    f.world.getSwingInputs = (a, target, out) => {
      assert(a === f.actor && target === peer); out.x = 7; out.y = -9;
    };
    f.api.updateSwing();
    equal(f.execution.field3364, "peer");
    equal([f.actor.fudgers["0x298"].field10, f.actor.fudgers["0x350"].field10], [-7, 4]);
  });
  await test("Swing pointer hydration rejects unresolved and asynchronous non-null references", () => {
    const f = fixture();
    f.execution.field3364 = "peer";
    fails(() => f.api.updateSwing(), "field3364 target");
    f.world.resolveLightFrameTarget = () => null;
    fails(() => f.api.updateSwing(), "resolved field3364 target");
    f.world.resolveLightFrameTarget = () => Promise.resolve({});
    fails(() => f.api.updateSwing(), "synchronous resolveLightFrameTarget");
    f.execution.field3364 = 0;
    f.world.resolveLightFrameTarget = () => null;
    equal(f.api.updateSwing(), undefined);
  });
  await test("Swing uses the written output, correct damping halves, and raw Fudgers", () => {
    const f = fixture(), first = f.actor.fudgers["0x298"], second = f.actor.fudgers["0x350"];
    f.execution.field3364 = {};
    const inputs = f.world.getSwingInputs;
    f.world.getSwingInputs = (...args) => { inputs(...args); return { x: 999, y: 999 }; };
    equal(f.api.updateSwing(), undefined);
    equal(f.events.join(","), "inputs");
    equal(first.field10, -7); equal(second.field10, 4);
    equal(first.field8, 6); equal(second.field8, 7);
    equal(first.fielda8, 12); equal(first.fieldb0, 0); equal(first.fieldb4, 0x3ff00000);
    assert(f.actor.fudgers["0x298"] === first && f.actor.fudgers["0x350"] === second);
  });
  await test("Swing growth uses signed wrapped height and truncation, not a stack address", () => {
    for (const [top, bottom, length, expected] of [[0, 101, 4, 50], [0, 100, 50, 50],
      [0, 100, 51, 51], [0, -11, -10, -5], [-0x80000000, 0x7fffffff, -4, 0],
      [0x7fffffff, -0x80000000, -4, 0]]) {
      const f = fixture();
      Object.assign(f.execution, { field3364: {}, flag2d3a: 255, field2d3c: length });
      Object.assign(f.rect, { top, bottom });
      f.api.updateSwing();
      equal(f.execution.field2d3c, expected);
      equal(f.actor.fudgers["0x298"].fielda8, Math.max(5, expected));
      equal(f.events.join(","), "inputs,rect");
    }
  });
  await test("Swing preserves NaN payloads and treats flags as unsigned bytes", () => {
    const f = fixture();
    Object.assign(f.execution, { field3364: {}, field2d40: 0x12345678, field2d44: 0x7ff01234,
      flag2d38: 128, flag2d39: 255 });
    f.api.updateSwing();
    for (const state of Object.values(f.actor.fudgers)) {
      equal(state.field8, 7); equal(state.fieldb0, 0x12345678); equal(state.fieldb4, 0x7ff01234);
    }
  });
  await test("Swing wraps negation and divides signed values before negating", () => {
    for (const [y, divisor, expected] of [[-9, 2, 4], [9, -2, 4], [-9, -2, -4],
      [-0x80000000, 1, -0x80000000], [0x7fffffff, -1, 0x7fffffff]]) {
      const f = fixture(); f.execution.field3364 = {}; f.execution.field3080.field9a1c = divisor;
      f.world.getSwingInputs = (a, target, out) => { out.x = -0x80000000; out.y = y; };
      f.api.updateSwing();
      equal(f.actor.fudgers["0x298"].field10, -0x80000000);
      equal(f.actor.fudgers["0x350"].field10, expected);
    }
  });
  await test("Swing division faults happen after the first controller is changed", () => {
    for (const [y, divisor] of [[1, 0], [-0x80000000, -1]]) {
      const f = fixture(); f.execution.field3364 = {}; f.execution.field3080.field9a1c = divisor;
      f.world.getSwingInputs = (a, target, out) => { out.x = 7; out.y = y; };
      fails(() => f.api.updateSwing(), "division fault");
      equal(f.actor.fudgers["0x298"].field10, -7);
      equal(f.actor.fudgers["0x350"].field10, 0);
    }
  });
  await test("Swing rereads damping length mode and resources after first-controller stores", () => {
    const f = fixture(); f.execution.field3364 = {};
    const first = f.actor.fudgers["0x298"];
    f.actor.fudgers["0x298"] = new Proxy(first, {
      set(state, key, value) {
        state[key] = value;
        if (key === "field10") Object.assign(f.execution, {
          field2d40: 0, field2d44: 0x40000000, field2d3c: 30, flag2d39: 0,
          field3080: { field9a1c: 3 },
        });
        return true;
      },
    });
    f.api.updateSwing();
    const second = f.actor.fudgers["0x350"];
    equal(first.fieldb4, 0x3ff00000); equal(first.fielda8, 12);
    equal(second.fieldb4, 0x40000000); equal(second.fielda8, 30);
    equal(second.field8, 6); equal(second.field10, 3);
  });
  await test("Light updates Fudgers before geometry, then synchronizes counter before comparing", () => {
    const f = fixture();
    f.execution.field31bc = 9; f.execution.field3088 = -1;
    f.world.updateFudgers = () => { f.events.push("fudgers"); f.execution.field31bc = 10; };
    const move = f.world.moveFrameRect;
    f.world.moveFrameRect = (...args) => {
      equal(f.execution.field31bc, 10); equal(f.execution.field3088, -1);
      move(...args); f.execution.field31bc = 11;
    };
    equal(f.api.popScriptLight(), undefined);
    equal(f.execution.field3088, 11); equal(f.execution.flag2d48, 0);
    equal(f.events.join(","), "rect,fudgers,move,copy:0");
  });
  await test("Light update dispatches virtual swing only with a target before Fudgers", () => {
    const f = fixture(); f.execution.field3364 = {};
    f.api.popScriptLight();
    equal(f.events.join(","), "rect,swing,inputs,fudgers,move,copy:0");
  });
  await test("Light update uses resources after Fudgers and one rect identity across callbacks", () => {
    const f = fixture(), changed = { field9a1c: 4 };
    let movedRect;
    f.world.updateFudgers = () => { f.execution.field3080 = changed; f.events.push("fudgers"); };
    f.world.moveFrameRect = (a, resources, rect) => {
      assert(resources === changed && rect !== f.rect); movedRect = rect; rect.left++; f.events.push("move");
    };
    f.world.setFrameRect = (a, rect) => {
      assert(a === f.actor && rect === movedRect); equal(rect.left, 2); f.events.push("setRect");
    };
    f.api.popScriptLight();
    equal(f.rect.left, 1); equal(f.execution.flag2d48, 0);
    equal(f.events.join(","), "rect,fudgers,move,setRect,copy:0");
  });
  await test("Light compare includes each of 57 DWORDs except the synchronized counter difference", () => {
    for (let offset = 0; offset < 0xe4; offset += 4) {
      const f = fixture(); f.execution[`field${(0x31b8 + offset).toString(16)}`] = 0x12345678;
      f.api.popScriptLight();
      equal(f.execution.flag2d48, offset === 4 ? 0 : 1);
      equal(f.events.includes("setRect"), offset !== 4);
    }
  });
  await test("Light compare ignores data after 57 DWORDs and compares DWORD bit patterns", () => {
    const f = fixture();
    f.execution.field3084 = -1; f.execution.field31b8 = 0xffffffff;
    f.execution.field3168 = 1; f.execution.field329c = 2;
    f.api.popScriptLight();
    equal(f.execution.flag2d48, 0); assert(!f.events.includes("setRect"));
    equal(f.execution.field3168, 1); equal(f.execution.field329c, 2);
  });
  await test("Light repeats comparison after SetRect rather than caching the first result", () => {
    for (const repair of [true, false]) {
      const f = fixture();
      if (repair) f.execution.field31b8 = 1;
      else f.world.moveFrameRect = (a, resources, rect) => { rect.top++; };
      f.world.setFrameRect = () => {
        f.events.push("setRect"); f.execution.field3084 = repair ? 1 : 2;
      };
      const copy = f.world.copyFrameState;
      f.world.copyFrameState = (...args) => {
        equal(f.execution.flag2d48, repair ? 0 : 1); copy(...args);
      };
      f.api.popScriptLight();
      equal(f.execution.flag2d48, repair ? 0 : 1);
    }
  });
  await test("Light comparisons short circuit and copy is delegated without full state validation", () => {
    const execution = { field3364: null, field3080: {}, field3084: 1, field31b8: 2, field31bc: 7 };
    let copies = 0, sets = 0;
    const api = createNativeLightFrameUpdate({ execution }, {
      getFrameRect: () => ({ left: 0, top: 0, right: 0, bottom: 0 }),
      updateFudgers() {},
      moveFrameRect() {},
      setFrameRect() { sets++; },
      copyFrameState(actor, destination, source) {
        copies++; equal(destination, 0x3084); equal(source, 0x31b8); equal(execution.flag2d48, 1);
      },
    });
    api.popScriptLight();
    equal(sets, 1); equal(copies, 1); equal(execution.field3088, 7);
  });
  await test("Hold-point wrapper returns zero and leaves equal points alone", () => {
    const f = fixture();
    equal(f.api.popScriptOnHoldPoint(), 0);
    equal(f.events.join(","), "hold,rect,fudgers,move,copy:0,hold");
  });
  await test("Hold-point wrapper restores original coordinates using the second output buffer", () => {
    for (const point of [{ x: 9, y: 4 }, { x: 3, y: 9 }]) {
      const f = fixture(), buffers = [];
      f.world.getHoldPoint = (a, out) => {
        buffers.push(out);
        Object.assign(out, { x: -123, y: 456 });
        // First returned pointer must be ignored; second returned pointer must be used.
        return buffers.length === 1 ? { x: 999, y: 999 } :
          { x: point.x === 9 ? 9 : -123, y: point.y === 9 ? 9 : 456 };
      };
      f.world.setHoldPoint = (a, out, x, y) => {
        assert(a === f.actor && out === buffers[1] && out !== buffers[0]);
        equal(x, -123); equal(y, 456); f.events.push("restored");
      };
      equal(f.api.popScriptOnHoldPoint(), 0); assert(f.events.includes("restored"));
    }
  });
  await test("Hold-point first result is ignored, and changed x short circuits returned y", () => {
    const f = fixture(); let calls = 0;
    f.world.getHoldPoint = (a, out) => {
      calls++;
      if (calls === 1) { out.x = -0x80000000; out.y = 0x7fffffff; return undefined; }
      return { x: 1, get y() { throw new Error("Unreached y"); } };
    };
    f.api.popScriptOnHoldPoint();
    assert(f.events.includes("setHold:-2147483648,2147483647"));
  });
  await test("Light frame rejects asynchronous callbacks when reached, including ignored returns", () => {
    for (const name of ["getFrameRect", "updateFudgers", "moveFrameRect", "copyFrameState"]) {
      const f = fixture(); f.world[name] = () => Promise.resolve();
      fails(() => f.api.popScriptLight(), `synchronous ${name}`);
    }
    for (const name of ["updateSwing", "getSwingInputs"]) {
      const f = fixture(); f.execution.field3364 = {}; f.world[name] = () => Promise.resolve();
      fails(() => f.api.popScriptLight(), `synchronous ${name}`);
    }
    const f = fixture(); f.world.getHoldPoint = () => Promise.resolve({ x: 1, y: 2 });
    fails(() => f.api.popScriptOnHoldPoint(), "synchronous getHoldPoint");
    const rect = fixture(); rect.execution.field31b8 = 1; rect.world.setFrameRect = () => Promise.resolve();
    fails(() => rect.api.popScriptLight(), "synchronous setFrameRect");
    const hold = fixture(); let first = true;
    hold.world.getHoldPoint = (a, out) => {
      out.x = first ? 1 : 2; out.y = 0; first = false; return out;
    };
    hold.world.setHoldPoint = () => Promise.resolve();
    fails(() => hold.api.popScriptOnHoldPoint(), "synchronous setHoldPoint");
  });
  await test("Light frame reports missing reached fields and callbacks without inventing defaults", () => {
    const f = fixture(); delete f.world.copyFrameState;
    fails(() => f.api.popScriptLight(), "copyFrameState");
    equal(f.execution.flag2d48, 0);
    const swing = fixture(); swing.execution.field3364 = {}; delete swing.execution.field2d40;
    fails(() => swing.api.updateSwing(), "field2d40");
    equal(swing.actor.fudgers["0x298"].field10, 0);
    const missing = createNativeLightFrameUpdate({ execution: {} }, {});
    fails(() => missing.updateSwing(), "field3364");
  });
  await test("Light does not advance BallState, increment its counter, or alter flag2d49", () => {
    const f = fixture();
    f.execution.field31bc = 0x7fffffff; f.execution.flag2d49 = 91;
    f.world.advanceToNextBallState = () => { throw new Error("Light has no v+120 call"); };
    f.api.popScriptLight();
    equal(f.execution.field31bc, 0x7fffffff); equal(f.execution.field3088, 0x7fffffff);
    equal(f.execution.flag2d49, 91);
  });
  await test("Light reads moved left before copying the counter and passes the same world receiver", () => {
    const f = fixture();
    f.world.moveFrameRect = function (a, resources, rect) {
      assert(this === f.world && a === f.actor);
      Object.defineProperty(rect, "left", { get() {
        f.execution.field31bc = 23; return 1;
      } });
    };
    f.api.popScriptLight();
    equal(f.execution.field3088, 23); equal(f.execution.flag2d48, 0);
  });
  await test("Shared equality projects unsigned DWORDs live without changing raw execution", () => {
    const f = fixture(), reads = [];
    f.execution.field3084 = -0x80000000; f.execution.field31b8 = 0x80000000;
    f.execution.field308c = -1; f.execution.field31c0 = 0xffffffff;
    for (const name of ["field3084", "field31b8", "field308c", "field31c0"]) {
      const value = f.execution[name];
      Object.defineProperty(f.execution, name, { get() { reads.push(name); return value; } });
    }
    f.world.copyFrameState = () => { equal(f.execution.flag2d48, 0); };
    f.api.popScriptLight();
    equal(reads.join(","), "field3084,field31b8,field308c,field31c0," +
      "field3084,field31b8,field308c,field31c0");
    equal(f.execution.field31b8, 0x80000000); equal(f.execution.field31c0, 0xffffffff);
    assert(!f.events.includes("setRect"));
  });
}
