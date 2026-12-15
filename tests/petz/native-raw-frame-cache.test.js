import {
  createNativeRawFrameCache, NativeRawFrameCacheError, NATIVE_RAW_FRAME_SIGNATURE,
} from "/petz/native-raw-frame-cache.js";

export async function runNativeRawFrameCacheTests(test, equal) {
  const throws = (work, text) => {
    let caught;
    try { work(); } catch (error) { caught = error; }
    equal(caught instanceof Error, true);
    if (text) equal(caught.message.includes(text), true);
    return caught;
  };
  function fixture(cold = false) {
    const actor = {}, calls = [], error = { parameter: "old", code: -1 };
    const generation = { lastBdtFileNotFoundBase: "old-base", lastBdtLoadErrorCode: -2 };
    const node = { field4: "root", field158: 10, field154: 2, field138: [0, 0],
      field164: "header", fieldc: { field180: "manager" }, field10: "source",
      field14: "Resource\\", field118: "Dog\\" };
    const header = { field496: [cold ? null : "group"], fieldc66: [0x54, 0x70] };
    const groupHeader = { field0: 128, field4: 15, field6: NATIVE_RAW_FRAME_SIGNATURE };
    const pointer = { points: [[1, 2, 3]] }, memory = { field8: 128, fieldc: 0 };
    const nodes = new Map([["root", node]]);
    const world = {
      getRawFrameNode(a, key) { calls.push(["node", key]); return nodes.get(key); },
      getRawFrameMemory(a, key) { calls.push(["memory", key]); return memory; },
      lockRawFrameMemory(a, key, write, discard) {
        calls.push(["lock", key, write, discard]);
        return key === "header" ? header : groupHeader;
      },
      unlockRawFrameMemory(a, key) { calls.push(["unlock", key]); },
      destroyRawFrameGroup(a, ...args) { calls.push(["destroy", ...args]); },
      allocateRawFrameGroup(a, key) { calls.push(["allocate", key]); return "group"; },
      loadRawFrameGroup(a, ...args) { calls.push(["load", ...args]); },
      modifyRawBallzData(a, ...args) { calls.push(["modify", ...args]); },
      touchRawFrameGroup(a, ...args) { calls.push(["touch", ...args]); },
      getRawFramePointer(a, locked, offset) {
        equal(locked === groupHeader, true);
        calls.push(["pointer", offset]);
        return pointer;
      },
      getRawFrameErrorState() { calls.push(["error"]); return error; },
      getRawFrameGenerationState() { calls.push(["generation"]); return generation; },
    };
    for (const [name, method] of Object.entries(world)) {
      world[name] = function(a, ...args) {
        equal(this === world, true);
        equal(a === actor, true);
        return method.call(this, a, ...args);
      };
    }
    return { actor, calls, error, generation, node, header, groupHeader, pointer,
      memory, nodes, world, cache: createNativeRawFrameCache(actor, world) };
  }
  const run = f => f.cache.acquire("root", 10);
  const warmCalls = [
    ["node", "root"], ["lock", "header", false, false], ["lock", "group", true, false],
    ["touch", "root", "group"], ["pointer", 0x54], ["unlock", "header"],
  ];
  const coldCalls = [
    ["node", "root"], ["lock", "header", false, false], ["generation"], ["allocate", "root"],
    ["load", "group", "Resource\\Dog\\0.bdt", "rb", 2, true],
    ["lock", "group", false, false], ["memory", "group"], ["modify", "root", 0],
    ["touch", "root", "group"], ["pointer", 0x54], ["unlock", "header"],
  ];

  await test("raw cache: warm order, live pointer identity and group lock remains held", () => {
    const f = fixture();
    equal(run(f) === f.pointer, true);
    equal(f.calls, warmCalls);
    equal(f.generation.lastBdtFileNotFoundBase, "old-base");
  });
  await test("raw cache: validate a foreign points getter before unlocking the header", () => {
    const f = fixture();
    Object.defineProperty(f.pointer, "points", { get() { f.calls.push(["points"]); return null; } });
    throws(() => run(f), "requires raw frame points");
    equal(f.calls, [...warmCalls.slice(0, -1), ["points"]]);
  });
  await test("raw cache: cold allocation, load ABI, validation and modify order", () => {
    const f = fixture(true);
    equal(run(f) === f.pointer, true);
    equal(f.calls, coldCalls);
    equal(f.header.field496, ["group"]);
    equal(f.generation.lastBdtFileNotFoundBase, null);
    equal(f.generation.lastBdtLoadErrorCode, -2);
    equal(f.error, { parameter: "old", code: -1 });
  });
  await test("raw cache: warm acquisition skips cold fields and callbacks", () => {
    const f = fixture();
    for (const name of ["getRawFrameGenerationState", "allocateRawFrameGroup",
      "loadRawFrameGroup", "getRawFrameMemory", "modifyRawBallzData",
      "destroyRawFrameGroup"]) delete f.world[name];
    delete f.groupHeader.field0;
    delete f.groupHeader.field4;
    delete f.groupHeader.field6;
    equal(run(f) === f.pointer, true);
  });
  await test("raw cache: failed warm lock uses existing slot without allocating", () => {
    const f = fixture(), lock = f.world.lockRawFrameMemory;
    f.world.lockRawFrameMemory = function(a, k, w, d) {
      const value = lock.call(this, a, k, w, d);
      return w ? null : value;
    };
    run(f);
    equal(f.calls, [coldCalls[0], coldCalls[1], warmCalls[2], coldCalls[2], ...coldCalls.slice(4)]);
  });
  await test("raw cache: failed warm lock rereads slot after generation reset callback", () => {
    const f = fixture(), lock = f.world.lockRawFrameMemory;
    f.world.lockRawFrameMemory = function(a, k, w, d) {
      const value = lock.call(this, a, k, w, d);
      if (w) { f.header.field496[0] = null; return 0; }
      return value;
    };
    f.world.getRawFrameGenerationState = () => {
      f.header.field496[0] = "replacement";
      return f.generation;
    };
    run(f);
    equal(f.calls.find(c => c[0] === "allocate"), undefined);
    equal(f.calls.filter(c => ["load", "memory", "touch"].includes(c[0])),
      [["load", "replacement", "Resource\\Dog\\0.bdt", "rb", 2, true],
        ["memory", "replacement"], ["touch", "root", "replacement"]]);
  });
  await test("raw cache: allocation stores into live header array, overwriting callback slot", () => {
    const f = fixture(true), old = f.header.field496;
    f.world.allocateRawFrameGroup = () => {
      equal(f.generation.lastBdtFileNotFoundBase, null);
      f.header.field496 = ["other"];
      return "allocated";
    };
    run(f);
    equal(old, [null]);
    equal(f.header.field496, ["allocated"]);
  });
  await test("raw cache: live group slot rereads after load and group lock", () => {
    const f = fixture(true), lock = f.world.lockRawFrameMemory;
    f.world.loadRawFrameGroup = () => { f.header.field496[0] = "loaded"; };
    f.world.lockRawFrameMemory = function(a, k, w, d) {
      const value = lock.call(this, a, k, w, d);
      if (k === "loaded") f.header.field496[0] = "validated";
      return value;
    };
    run(f);
    equal(f.calls.filter(c => ["lock", "memory", "touch"].includes(c[0])),
      [["lock", "header", false, false], ["lock", "loaded", false, false],
        ["memory", "validated"], ["touch", "root", "validated"]]);
  });
  await test("raw cache: local index captured before header lock, group index read after", () => {
    const f = fixture(), lock = f.world.lockRawFrameMemory;
    f.world.lockRawFrameMemory = function(a, k, w, d) {
      const value = lock.call(this, a, k, w, d);
      if (k === "header") {
        f.node.field158 = 100;
        f.node.field138 = [1];
        f.header.field496 = ["wrong", "new"];
      }
      return value;
    };
    run(f);
    equal(f.calls.filter(c => c[0] === "lock"),
      [["lock", "header", false, false], ["lock", "new", true, false]]);
    equal(f.calls.at(-2), ["pointer", 0x54]);
  });
  await test("raw cache: delegated owner restarts native range dispatch", () => {
    const f = fixture();
    f.node.field4 = "tail";
    const tail = { ...f.node, field4: "root", field158: 20 };
    f.nodes.set("tail", tail);
    equal(f.cache.acquire("root", 21) === f.pointer, true);
    equal(f.calls.slice(0, 3), [["node", "root"], ["node", "tail"], ["node", "tail"]]);
    equal(f.calls.at(-3), ["touch", "tail", "group"]);
    equal(f.calls.at(-2), ["pointer", 0x70]);
  });
  await test("raw cache: delegated node may change its range before recursive entry", () => {
    const f = fixture(), tail = { ...f.node, field158: 20, field4: "root" };
    f.node.field4 = "tail";
    f.nodes.set("tail", tail);
    const get = f.world.getRawFrameNode;
    let visits = 0;
    f.world.getRawFrameNode = function(a, k) {
      if (k === "tail" && ++visits === 2) tail.field158 = 30;
      return get.call(this, a, k);
    };
    equal(throws(() => f.cache.acquire("root", 20)).nativeCode, 0x24);
    equal(f.calls, [["node", "root"], ["node", "tail"], ["node", "tail"],
      ["node", "root"], ["error"]]);
  });
  await test("raw cache: missing frame writes decimal error parameter and typed code", () => {
    const f = fixture(), error = throws(() => f.cache.acquire("root", -5));
    equal(error instanceof NativeRawFrameCacheError, true);
    equal([error.nativeCode, error.code, error.parameter], [0x24, 0x24, "-5"]);
    equal(f.error, { parameter: "-5", code: 0x24 });
    equal(f.calls, [["node", "root"], ["error"]]);
  });
  await test("raw cache: signed range sum wraps and less-than-first skips count read", () => {
    const f = fixture();
    f.node.field158 = 0x7ffffffe;
    f.node.field154 = 4;
    equal(throws(() => f.cache.acquire("root", 0x7fffffff)).nativeCode, 0x24);
    Object.defineProperty(f.node, "field154", { get() { throw new Error("unexpected count"); } });
    equal(throws(() => run(f)).nativeCode, 0x24);
  });
  await test("raw cache: malformed ring cannot loop or become a native missing-frame error", () => {
    const f = fixture();
    f.node.field4 = "tail";
    f.nodes.set("tail", { field158: 30, field154: 2, field4: "tail" });
    equal(throws(() => f.cache.acquire("root", 50), "ring").nativeCode, undefined);
    equal(f.error.code, -1);
  });
  await test("raw cache: null and zero base gate skip all post-lock group reads", () => {
    for (const absent of [null, 0]) {
      const f = fixture(), lock = f.world.lockRawFrameMemory;
      delete f.world.touchRawFrameGroup;
      f.world.lockRawFrameMemory = function(a, k, w, d) {
        const value = lock.call(this, a, k, w, d);
        if (w) {
          f.node.fieldc = { field180: absent };
          Object.defineProperty(f.header, "field496", { get() { throw new Error("unexpected slot"); } });
        }
        return value;
      };
      run(f);
      equal(f.calls, [...warmCalls.slice(0, 3), ...warmCalls.slice(4)]);
    }
  });
  await test("raw cache: live gate and slot after modify, pointer retains locked identity", () => {
    const f = fixture(true);
    f.node.fieldc.field180 = null;
    f.world.modifyRawBallzData = () => {
      f.node.fieldc = { field180: "other-manager" };
      f.header.field496 = ["touched"];
    };
    f.world.touchRawFrameGroup = (a, k, g) => {
      equal([k, g], ["root", "touched"]);
      f.node.field164 = "new-header";
      f.header.fieldc66 = [77];
    };
    run(f);
    equal(f.calls.slice(-2), [["pointer", 77], ["unlock", "new-header"]]);
  });
  await test("raw cache: final unlock receiver is captured before offset and pointer reads", () => {
    const f = fixture();
    Object.defineProperty(f.header.fieldc66, "0", {
      get() { f.node.field164 = "after-offset"; return 99; },
    });
    f.world.getRawFramePointer = (a, h, offset) => {
      equal(h === f.groupHeader, true);
      equal(offset, 99);
      f.node.field164 = "after-pointer";
      return f.pointer;
    };
    run(f);
    equal(f.calls.at(-1), ["unlock", "header"]);
  });
  await test("raw cache: size/version/signature errors run typed validation cleanup in order", () => {
    const cases = [
      [{ field0: 129 }, 9], [{ field4: 14 }, 10], [{ field4: -1 }, 10],
      [{ field6: "bad" }, 9], [{ field6: NATIVE_RAW_FRAME_SIGNATURE + "x" }, 9],
    ];
    for (const [fields, code] of cases) {
      const f = fixture(true);
      Object.assign(f.groupHeader, fields);
      const error = throws(() => run(f));
      equal(error instanceof NativeRawFrameCacheError, true);
      equal(f.error, { parameter: "Resource\\Dog\\0.bdt", code });
      equal(f.header.field496, [0]);
      equal(f.calls.slice(-5), [["error"], ["unlock", "group"], ["destroy", "group", 1],
        ["unlock", "header"], ["error"]]);
      equal(f.calls.some(c => ["modify", "touch"].includes(c[0])), false);
    }
  });
  await test("raw cache: size is a signed comparison and no positive-size check is invented", () => {
    const f = fixture(true);
    f.memory.field8 = -1;
    f.groupHeader.field0 = -2;
    equal(run(f) === f.pointer, true);
    const bad = fixture(true);
    bad.memory.field8 = -1;
    equal(throws(() => run(bad)).nativeCode, 9);
  });
  await test("raw cache: declared-size error never reads later version/signature fields", () => {
    const f = fixture(true);
    f.groupHeader.field0 = 129;
    Object.defineProperty(f.groupHeader, "field4", { get() { throw new Error("unexpected version"); } });
    equal(throws(() => run(f)).nativeCode, 9);
  });
  await test("raw cache: null post-load lock sets native code6 without fabricated cleanup", () => {
    for (const absent of [null, 0]) {
      const f = fixture(true), lock = f.world.lockRawFrameMemory;
      f.world.lockRawFrameMemory = function(a, k, w, d) {
        const value = lock.call(this, a, k, w, d);
        return k === "header" ? value : absent;
      };
      equal(throws(() => run(f)).nativeCode, 6);
      equal(f.calls, [...coldCalls.slice(0, 6), ["error"]]);
      equal(f.header.field496, ["group"]);
    }
  });
  await test("raw cache: C byte-string paths and signature stop at NUL", () => {
    const f = fixture(true);
    f.node.field14 = "A\0ignored";
    f.node.field118 = "\xff\\";
    f.groupHeader.field6 += "\0ignored";
    run(f);
    equal(f.calls[4], ["load", "group", "A\xff\\0.bdt", "rb", 2, true]);
  });
  await test("raw cache: path is captured before load changes source fields", () => {
    const f = fixture(true);
    f.world.loadRawFrameGroup = () => { f.node.field14 = "changed"; };
    f.groupHeader.field4 = 12;
    equal(throws(() => run(f)).parameter, "Resource\\Dog\\0.bdt");
  });
  await test("raw cache: allocation null is stored before unsupported null load receiver", () => {
    for (const absent of [null, 0]) {
      const f = fixture(true);
      f.world.allocateRawFrameGroup = () => absent;
      equal(throws(() => run(f), "load group").nativeCode, undefined);
      equal(f.header.field496, [absent]);
      equal(f.generation.lastBdtFileNotFoundBase, null);
    }
  });
  await test("raw cache: absent header and out-of-range/sparse group arrays fail explicitly", () => {
    const cases = [
      f => { f.world.lockRawFrameMemory = () => null; },
      f => { f.node.field138 = []; },
      f => { f.node.field138 = [-1]; },
      f => { f.node.field138 = [1]; },
      f => { f.header.field496 = Array(1); },
    ];
    for (const change of cases) {
      const f = fixture();
      change(f);
      equal(throws(() => run(f)).nativeCode, undefined);
      equal(f.calls.some(c => c[0] === "unlock"), false);
    }
  });
  await test("raw cache: invalid final offset fails only after maintenance", () => {
    for (const offsets of [[], [-1], [0x100000000]]) {
      const f = fixture();
      f.header.fieldc66 = offsets;
      throws(() => run(f));
      equal(f.calls.at(-1), ["touch", "root", "group"]);
    }
    const f = fixture();
    f.header.fieldc66 = new Uint32Array([0xffffffff]);
    run(f);
    equal(f.calls.at(-2), ["pointer", 0xffffffff]);
  });
  await test("raw cache: overflowing or nonbyte path fails after allocation", () => {
    for (const path of ["x".repeat(260), "\u0100"]) {
      const f = fixture(true);
      f.node.field14 = path;
      throws(() => run(f));
      equal(f.header.field496, ["group"]);
      equal(f.calls.at(-1), ["allocate", "root"]);
    }
  });
  await test("raw cache: callback failures keep identity and mutation without finally cleanup", () => {
    for (const stage of ["allocateRawFrameGroup", "loadRawFrameGroup", "getRawFrameMemory",
      "modifyRawBallzData", "touchRawFrameGroup", "getRawFramePointer", "unlockRawFrameMemory"]) {
      const f = fixture(true), failure = new Error(stage);
      f.world[stage] = () => { f.memory.field8 = 999; throw failure; };
      equal(throws(() => run(f)) === failure, true);
      equal(f.memory.field8, 999);
      equal(f.generation.lastBdtFileNotFoundBase, null);
      equal(f.calls.some(c => c[0] === "unlock"), false);
    }
  });
  await test("raw cache: typed load6/14 unlock header, preserve old error and remap to7", () => {
    for (const code of [6, 14]) {
      const f = fixture(true), failure = new NativeRawFrameCacheError(code, "loader");
      f.world.loadRawFrameGroup = () => { f.error.code = code; throw failure; };
      const error = throws(() => run(f));
      equal(error instanceof NativeRawFrameCacheError, true);
      equal(error === failure, false);
      equal([error.nativeCode, error.parameter], [7, "Resource\\Dog\\0.bdt"]);
      equal(f.error, { parameter: "Resource\\Dog\\0.bdt", code: 7 });
      equal(f.generation.lastBdtFileNotFoundBase === f.node.fieldc, true);
      equal(f.generation.lastBdtLoadErrorCode, code);
      equal(f.header.field496, ["group"]);
      equal(f.calls.slice(-2), [["unlock", "header"], ["error"]]);
    }
  });
  await test("raw cache: synchronous boundaries reject thenables after callback mutations", () => {
    for (const stage of ["getRawFrameNode", "lockRawFrameMemory", "getRawFrameGenerationState",
      "allocateRawFrameGroup", "loadRawFrameGroup", "getRawFrameMemory", "modifyRawBallzData",
      "touchRawFrameGroup", "getRawFramePointer", "unlockRawFrameMemory"]) {
      const f = fixture(true);
      f.world[stage] = () => { f.memory.field8 = 999; return { then() {} }; };
      throws(() => run(f), `synchronous ${stage}`);
      equal(f.memory.field8, 999);
    }
  });
  await test("raw cache: required callbacks and observations never silently default", () => {
    const cases = [
      f => { delete f.world.touchRawFrameGroup; },
      f => { delete f.node.fieldc.field180; },
      f => { f.world.getRawFramePointer = () => ({}); },
      f => { f.world.lockRawFrameMemory = () => undefined; },
    ];
    for (const change of cases) {
      const f = fixture();
      change(f);
      throws(() => run(f));
      equal(f.calls.some(c => c[0] === "unlock"), false);
    }
  });
  await test("raw cache: validation cleanup rereads group after unlock and header after delete", () => {
    const f = fixture(true), unlock = f.world.unlockRawFrameMemory;
    f.groupHeader.field4 = 14;
    f.world.unlockRawFrameMemory = function(a, k) {
      unlock.call(this, a, k);
      if (k === "group") f.header.field496[0] = "replacement";
      else {
        equal(f.header.field496, [0]);
        f.error.code = 19;
        f.error.parameter = "after-header-unlock";
      }
    };
    f.world.destroyRawFrameGroup = (a, k, flag) => {
      equal([a === f.actor, k, flag], [true, "replacement", 1]);
      f.calls.push(["destroy", k, flag]);
      f.header.field496 = ["after-delete"];
      f.node.field164 = "live-header";
      f.error.code = 14;
    };
    const error = throws(() => run(f));
    equal([error.code, error.parameter], [19, "after-header-unlock"]);
    equal(f.calls.slice(-5), [["error"], ["unlock", "group"], ["destroy", "replacement", 1],
      ["unlock", "live-header"], ["error"]]);
  });
  await test("raw cache: absent validation slot skips group unlock/delete but still clears and unlocks header", () => {
    for (const absent of [0, null]) {
      const f = fixture(true);
      f.world.getRawFrameMemory = () => { f.header.field496[0] = absent; return f.memory; };
      f.groupHeader.field4 = 14;
      delete f.world.destroyRawFrameGroup;
      equal(throws(() => run(f)).code, 10);
      equal(f.header.field496, [0]);
      equal(f.calls.slice(-3), [["error"], ["unlock", "header"], ["error"]]);
    }
  });
  await test("raw cache: slot becoming absent during group unlock skips only deletion", () => {
    const f = fixture(true), unlock = f.world.unlockRawFrameMemory;
    f.groupHeader.field4 = 14;
    delete f.world.destroyRawFrameGroup;
    f.world.unlockRawFrameMemory = function(a, k) {
      unlock.call(this, a, k);
      if (k === "group") f.header.field496[0] = null;
    };
    equal(throws(() => run(f)).code, 10);
    equal(f.header.field496, [0]);
    equal(f.calls.slice(-4), [["error"], ["unlock", "group"], ["unlock", "header"], ["error"]]);
  });
  await test("raw cache: typed validation callback errors cleanup but never use load remapping", () => {
    const f = fixture(true), failure = new NativeRawFrameCacheError(9, "payload");
    f.world.getRawFrameMemory = () => {
      f.error.code = 6;
      f.error.parameter = "validation";
      throw failure;
    };
    const error = throws(() => run(f));
    equal([error.code, error.parameter], [6, "validation"]);
    equal(error === failure, false);
    equal(f.header.field496, [0]);
    equal(f.generation.lastBdtLoadErrorCode, -2);
    equal(f.generation.lastBdtFileNotFoundBase, null);
  });
  await test("raw cache: validation observation errors never invoke typed cleanup", () => {
    for (const change of [
      f => { f.groupHeader.field0 = NaN; },
      f => { f.groupHeader.field4 = undefined; },
      f => { f.groupHeader.field6 = {}; },
      f => { f.memory.field8 = undefined; },
    ]) {
      const f = fixture(true);
      change(f);
      equal(throws(() => run(f)) instanceof NativeRawFrameCacheError, false);
      equal(f.header.field496, ["group"]);
      equal(f.calls.some(c => ["unlock", "destroy"].includes(c[0])), false);
    }
  });
  await test("raw cache: deletion/header-unlock failures stop cleanup without restarting catch", () => {
    for (const stage of ["group-unlock", "destroy", "header-unlock"]) {
      for (const typed of [false, true]) {
        const f = fixture(true), failure = typed
          ? new NativeRawFrameCacheError(14, stage) : new Error(stage);
        f.groupHeader.field4 = 14;
        const unlock = f.world.unlockRawFrameMemory;
        f.world.unlockRawFrameMemory = function(a, k) {
          unlock.call(this, a, k);
          if ((stage === "group-unlock" && k === "group") ||
              (stage === "header-unlock" && k === "header")) throw failure;
        };
        f.world.destroyRawFrameGroup = (a, k, flag) => {
          f.calls.push(["destroy", k, flag]);
          if (stage === "destroy") throw failure;
        };
        equal(throws(() => run(f)) === failure, true);
        equal(f.header.field496, [stage === "header-unlock" ? 0 : "group"]);
        equal(f.calls.filter(c => c[0] === "error").length, 1);
      }
    }
  });
  await test("raw cache: deletion callback is required and synchronous only when reached", () => {
    for (const missing of [true, false]) {
      const f = fixture(true);
      f.groupHeader.field4 = 14;
      if (missing) delete f.world.destroyRawFrameGroup;
      else f.world.destroyRawFrameGroup = () => {
        f.memory.field8 = 55;
        return { then() {} };
      };
      throws(() => run(f), "destroyRawFrameGroup");
      equal(f.header.field496, ["group"]);
      equal(f.calls.at(-1), ["unlock", "group"]);
      if (!missing) equal(f.memory.field8, 55);
    }
  });
  await test("raw cache: native load catch reads error globals after live header unlock", () => {
    const f = fixture(true), failure = new NativeRawFrameCacheError(99, "ignored");
    f.world.loadRawFrameGroup = () => {
      f.node.field164 = "live-header";
      f.error.code = 9;
      throw failure;
    };
    f.world.unlockRawFrameMemory = (a, k) => {
      equal(k, "live-header");
      f.calls.push(["unlock", k]);
      f.error.code = 14;
    };
    equal(throws(() => run(f)).code, 7);
    equal(f.generation.lastBdtLoadErrorCode, 14);
    equal(f.calls.slice(-2), [["unlock", "live-header"], ["error"]]);
  });
  await test("raw cache: remap writes preserved code then zero then live base then path then7", () => {
    const f = fixture(true), writes = [], liveBase = { field180: "new-manager" };
    const generation = new Proxy(f.generation, {
      set(target, field, value) {
        writes.push([field, value === liveBase ? "live-base" : value]);
        target[field] = value;
        return true;
      },
    });
    const state = new Proxy(f.error, {
      set(target, field, value) {
        writes.push([field, value]);
        if (field === "code" && value === 0) f.node.fieldc = liveBase;
        target[field] = value;
        return true;
      },
    });
    f.world.getRawFrameGenerationState = () => generation;
    f.world.getRawFrameErrorState = () => state;
    f.world.loadRawFrameGroup = () => {
      f.error.code = 6;
      f.node.field14 = "changed";
      throw new NativeRawFrameCacheError(6, "load");
    };
    equal(throws(() => run(f)).code, 7);
    equal(writes, [["lastBdtFileNotFoundBase", null], ["lastBdtLoadErrorCode", 6],
      ["code", 0], ["lastBdtFileNotFoundBase", "live-base"],
      ["parameter", "Resource\\Dog\\0.bdt"], ["code", 7]]);
  });
  await test("raw cache: other typed load errors rethrow live state without clearing slot or globals", () => {
    const f = fixture(true), failure = new NativeRawFrameCacheError(6, "ignored");
    f.world.loadRawFrameGroup = () => {
      f.error.code = 12;
      f.error.parameter = "native-state";
      throw failure;
    };
    const error = throws(() => run(f));
    equal(error === failure, false);
    equal([error.code, error.parameter], [12, "native-state"]);
    equal(f.header.field496, ["group"]);
    equal(f.generation, { lastBdtFileNotFoundBase: null, lastBdtLoadErrorCode: -2 });
    equal(f.calls.slice(-2), [["unlock", "header"], ["error"]]);
  });
  await test("raw cache: allocation callback owns unwind before typed outer catch unlock", () => {
    const f = fixture(true);
    f.world.allocateRawFrameGroup = () => {
      f.calls.push(["constructor-unwind"]);
      f.error.code = 12;
      throw new NativeRawFrameCacheError(12, "allocator");
    };
    equal(throws(() => run(f)).code, 12);
    equal(f.header.field496, [null]);
    equal(f.calls.slice(-3), [["constructor-unwind"], ["unlock", "header"], ["error"]]);
  });
  await test("raw cache: allocation6 before path construction fails without fabricated filename", () => {
    const f = fixture(true);
    f.world.allocateRawFrameGroup = () => {
      f.error.code = 6;
      throw new NativeRawFrameCacheError(6, "allocator");
    };
    const error = throws(() => run(f), "constructed load path");
    equal(error instanceof NativeRawFrameCacheError, false);
    equal(f.error, { parameter: "old", code: 0 });
    equal(f.generation.lastBdtLoadErrorCode, 6);
    equal(f.generation.lastBdtFileNotFoundBase === f.node.fieldc, true);
  });
  await test("raw cache: typed post-load lock and Modify failures stay outside both catch regions", () => {
    for (const stage of ["lock", "modify"]) {
      const f = fixture(true), failure = new NativeRawFrameCacheError(6, stage);
      if (stage === "lock") {
        const lock = f.world.lockRawFrameMemory;
        f.world.lockRawFrameMemory = function(a, k, w, d) {
          if (k === "group") { f.error.code = 6; throw failure; }
          return lock.call(this, a, k, w, d);
        };
      } else {
        f.world.modifyRawBallzData = () => { f.error.code = 6; throw failure; };
      }
      equal(throws(() => run(f)) === failure, true);
      equal(f.header.field496, ["group"]);
      equal(f.generation.lastBdtLoadErrorCode, -2);
      equal(f.calls.some(c => ["unlock", "destroy"].includes(c[0])), false);
    }
  });
  await test("raw cache: load handler failure preserves partial state without attempting deletion", () => {
    const f = fixture(true), failure = new Error("header unlock failed");
    f.world.loadRawFrameGroup = () => {
      f.error.code = 6;
      throw new NativeRawFrameCacheError(6, "loader");
    };
    f.world.unlockRawFrameMemory = () => { throw failure; };
    equal(throws(() => run(f)) === failure, true);
    equal(f.error.code, 6);
    equal(f.generation.lastBdtLoadErrorCode, -2);
    equal(f.header.field496, ["group"]);
    equal(f.calls.some(c => ["error", "destroy"].includes(c[0])), false);
  });
  await test("raw cache: nativeCode properties alone never opt observation errors into typed catch", () => {
    for (const stage of ["loadRawFrameGroup", "getRawFrameMemory"]) {
      const f = fixture(true), failure = Object.assign(new Error("observation"),
        { nativeCode: 6, code: 6, parameter: "not-native-type" });
      f.world[stage] = () => { f.error.code = 6; throw failure; };
      equal(throws(() => run(f)) === failure, true);
      equal(f.error.code, 6);
      equal(f.generation.lastBdtLoadErrorCode, -2);
      equal(f.header.field496, ["group"]);
      equal(f.calls.some(c => ["unlock", "destroy"].includes(c[0])), false);
    }
  });
}

export default runNativeRawFrameCacheTests;
