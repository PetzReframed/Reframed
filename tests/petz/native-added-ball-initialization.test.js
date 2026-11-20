import { createNativeAddedBallInitialization } from "/petz/native-added-ball-initialization.js";
import { createNativeCartesianBuffers, createNativeCartesianRecordStorage } from "/petz/native-cartesian-buffers.js";
import { createNativeBaseBallSizes } from "/petz/native-base-ball-sizes.js";
import { createNativeFramePose } from "/petz/native-frame-pose.js";

export default async function runNativeAddedBallInitializationTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
  };
  const def = (group = 0, xyz = [10, 20, 30], size = 40, link = -1) =>
    ({ field4: xyz, field24: size, field2c: group, field34: link, field0: 0 });
  function fixture(base = 1, definitions = [def()]) {
    const actor = {}, calls = [], count = base + definitions.length;
    const params = {
      fieldc: definitions.length, field8: base, field1510c: 16,
      field15110: definitions, field74: new Array(count).fill(0),
      field1d270: Array.from({ length: count }, (_, index) => index + 20),
      field11904: new Array(count).fill(10), field12104: new Array(count).fill(30),
      field1b268: 0, field878: -1,
    };
    const ownerParams = { ...params, field15110: [], field118f0: 0, field118ec: 100,
      field118f8: 0, field118f4: 100 };
    const node = {
      field184: params, fieldc: { field184: ownerParams }, field150: base,
      field988: new Array(16).fill(77), field7b38: definitions.map(() => [91, 92, 93]),
      field188: new Array(count).fill(100), field9cc: new Array(definitions.length).fill(71),
      field9a20: new Array(512).fill(-7), field10c0: 77, field10c4: -1, field10c8: -1,
      field78e8: 0, field9214: 50, field9218: new Array(count).fill(999),
      field9a18: 0, field144: [777], field10cc: ["unconstructed"],
    };
    const world = {
      getRawFrameNode(a, key) {
        check(this === world && a === actor);
        calls.push(["getRawFrameNode", key]);
        return node;
      },
    };
    return { actor, calls, params, ownerParams, node, world,
      helper: createNativeAddedBallInitialization(actor, world) };
  }
  const run = f => f.helper.initialize("node-key");

  await test("added initialization: native offsets, sizes, groups, activity and last included count", () => {
    const f = fixture(2, [def(), def(2, [9, 8, 7]), def(3), def(0, [-1, 2, -3], 91)]);
    const before = JSON.stringify(f.params), weights = f.node.field988, offsets = f.node.field7b38;
    equal(run(f), undefined);
    equal(f.calls, [["getRawFrameNode", "node-key"]]);
    equal(f.node.field988, [100, -1, 0, 0, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1]);
    equal(f.node.field7b38, [[10, 20, 30], [0, 0, 0], [0, 0, 0], [-1, 2, -3]]);
    equal(f.node.field188, [100, 100, 40, 0, 0, 91]);
    equal(f.node.field9cc, [100, 0, 0, 100]);
    equal(f.node.field10c0, 4);
    equal([f.node.field10c4, f.node.field10c8, f.node.field78e8], [1, 0, 1]);
    equal(f.node.field9a20, Array.from({ length: 512 }, (_, i) => i));
    equal(JSON.stringify(f.params), before);
    check(f.node.field988 === weights && f.node.field7b38 === offsets);
    equal(f.node.field144, [777]); equal(f.node.field10cc, ["unconstructed"]);
  });

  await test("added initialization: empty, base-only and added-only storage", () => {
    for (const [base, definitions] of [[0, []], [3, []], [0, [def()]]]) {
      const f = fixture(base, definitions);
      run(f);
      equal(f.node.field10c0, definitions.length);
      equal(f.node.field9218, Array.from({ length: base + definitions.length }, (_, i) => i + 20));
      equal(f.node.field188, [...new Array(base).fill(100), ...definitions.map(d => d.field24)]);
      equal(f.node.field9a20.length, 512);
    }
  });

  await test("added initialization: signed nonpositive own counts skip definitions and offset storage", () => {
    for (const count of [0, -1, -2147483648]) {
      const f = fixture(0, []);
      f.params.fieldc = count;
      delete f.params.field15110; delete f.node.field7b38; delete f.node.field9cc;
      run(f); equal(f.node.field10c0, 0);
    }
  });

  await test("added initialization: head-only disabled tail remains within native added count", () => {
    for (let area = 0; area < 21; area++) {
      const f = fixture(1, [def(), def(1), def(2)]);
      f.params.field74[2] = area;
      run(f);
      const head = [8, 11, 12, 14, 15, 16, 17, 18, 20].includes(area);
      equal(f.node.field10c0, head ? 2 : 1);
      equal(f.node.field9cc, [100, 0, 0]);
    }
  });

  await test("added initialization: all disabled nonhead definitions produce zero added count", () => {
    const f = fixture(2, [def(1), def(15)]);
    run(f);
    equal(f.node.field10c0, 0); equal(f.node.field9cc, [0, 0]);
    equal(f.node.field188, [100, 100, 0, 0]);
    equal(f.node.field9218, [20, 21, 22, 23]);
  });

  await test("added initialization: unchanged masks preserve flag and avoid owner permutation reads", () => {
    const f = fixture(0, []);
    f.node.field10c4 = 1; f.node.field10c8 = 0; f.node.field78e8 = 7;
    let ownerReads = 0;
    Object.defineProperty(f.node, "fieldc", { get() { ownerReads++; return { field184: f.ownerParams }; } });
    run(f);
    equal(f.node.field78e8, 7);
    equal(ownerReads, 1); // Only SetFatness reads the owner.
  });

  await test("added initialization: masks use native signed low/high DWORD shifts", () => {
    const f = fixture(0, []);
    f.params.field1510c = 65;
    f.node.field988 = new Array(65).fill(-1);
    for (const group of [31, 32, 63, 64]) f.node.field988[group] = 1;
    run(f);
    equal([f.node.field10c4, f.node.field10c8], [-2147483647, -2147483647]);
  });

  await test("added initialization: real SetFatness is forced at an already-neutral value", () => {
    const f = fixture(2, [def(1)]);
    f.node.field9214 = 50;
    f.params.field1d270 = [-2147483648, 22, 2147483647];
    Object.defineProperty(f.params, "field11904", { get() { throw new Error("thin path must not run"); } });
    Object.defineProperty(f.params, "field12104", { get() { throw new Error("fat path must not run"); } });
    run(f);
    equal(f.node.field9214, 50); equal(f.node.field9218, [-2147483648, 22, 2147483647]);
    f.node.field9218.fill(9);
    run(f); equal(f.node.field9218, [-2147483648, 22, 2147483647]);
  });

  await test("added initialization: own definitions differ from owner counts and sizing categories", () => {
    const f = fixture(2, [def()]);
    f.ownerParams.fieldc = 0;
    f.params.field1d270 = [7, 8, 9];
    f.ownerParams.field1d270 = [800, 900];
    run(f);
    equal(f.node.field10c0, 1); equal(f.node.field9218, [7, 8, 999]);
    equal(f.node.field7b38, [[10, 20, 30]]);
  });

  await test("added initialization: current definition stays captured, own params reload each iteration", () => {
    const f = fixture(1, [def(), def(1)]);
    const replacement = { ...f.params, field15110: [def(), def(0, [4, 5, 6], 70)] };
    let size = f.node.field188[1];
    Object.defineProperty(f.node.field188, 1, {
      enumerable: true, configurable: true,
      get() { return size; },
      set(value) { size = value; f.node.field184 = replacement; },
    });
    run(f);
    equal(f.node.field7b38, [[10, 20, 30], [4, 5, 6]]);
    equal(f.node.field188, [100, 40, 70]);
    equal(f.node.field9cc, [100, 100]);
  });

  await test("added initialization: disabled group reload follows Z/Y/X and size stores", () => {
    const f = fixture(0, [def(2)]), log = [];
    f.node.field7b38[0] = new Proxy([1, 2, 3], {
      set(target, key, value) { log.push([key, value]); target[key] = value; return true; },
    });
    let size = 12;
    Object.defineProperty(f.node.field188, 0, {
      get() { return size; },
      set(value) { log.push(["size", value]); size = value; f.params.field15110[0].field2c = 3; },
    });
    run(f);
    equal(log, [["2", 0], ["1", 0], ["0", 0], ["size", 0]]);
    equal([f.node.field988[2], f.node.field988[3]], [-1, 0]);
  });

  await test("added initialization: morph link selector skips size rewrite but not offset conversion stores", () => {
    const f = fixture(0, [def(0, [3, -4, 5], 70, 1)]), sizes = [];
    let size = 99;
    Object.defineProperty(f.node.field188, 0, {
      get() { return size; }, set(value) { sizes.push(value); size = value; },
    });
    run(f); equal(sizes, [70]);
    f.params.field15110[0].field34 = -1;
    run(f); equal(sizes, [70, 70, 70]);
  });

  await test("added initialization: changed-mask permutation uses captured owner total", () => {
    const f = fixture(1, [def(1)]);
    let added = 77;
    Object.defineProperty(f.node, "field10c0", {
      get() { return added; },
      set(value) { added = value; f.node.field9a20[0] = 1; f.node.field9a20[1] = 0; },
    });
    run(f);
    equal(f.node.field9a20.slice(0, 4), [0, 1, 2, 3]);
    equal(f.node.field10c0, 0);
  });

  await test("added initialization: group reset faults at first missing explicit slot", () => {
    const f = fixture();
    f.node.field988 = [7, 7, 7];
    throws(() => run(f), "field988[3]");
    equal(f.node.field988, [100, -1, -1]);
    equal(f.node.field7b38, [[91, 92, 93]]);
  });

  await test("added initialization: null own params fail after group reset, never use owner fallback", () => {
    const f = fixture();
    f.node.field184 = null;
    throws(() => run(f), "own field184");
    equal(f.node.field988, [100, ...new Array(15).fill(-1)]);
    equal(f.node.field10c0, 77);
  });

  await test("added initialization: partial copy and invalid group retain native preceding writes", () => {
    const f = fixture(0, [def(0, [8, 9])]);
    throws(() => run(f), "field4[2]");
    equal(f.node.field7b38, [[8, 9, 93]]); equal(f.node.field188, [100]);
    const g = fixture(0, [def(16)]);
    throws(() => run(g), "field988[16]");
    equal(g.node.field7b38, [[0, 0, 0]]); equal(g.node.field188, [0]);
    equal(g.node.field9a20[0], -7);
  });

  await test("added initialization: short identity map preserves definition work and prefix writes", () => {
    const f = fixture();
    f.node.field9a20 = [9, 9, 9];
    throws(() => run(f), "field9a20[3]");
    equal(f.node.field9a20, [0, 1, 2]); equal(f.node.field188, [100, 40]);
    equal(f.node.field10c0, 77); equal(f.node.field9218, [999, 999]);
  });

  await test("added initialization: morph and fatness faults preserve completed initialization", () => {
    const f = fixture();
    delete f.params.field15110[0].field34;
    throws(() => run(f), "field34");
    equal(f.node.field9a20[511], 511); equal(f.node.field10c0, 0);
    equal(f.node.field9cc, [71]); equal(f.node.field9218, [999, 999]);
    const g = fixture();
    g.params.field1d270 = [6];
    throws(() => run(g), "field1d270[1]");
    equal(g.node.field9cc, [100]); equal(g.node.field10c0, 1);
    equal([g.node.field10c4, g.node.field10c8], [1, 0]);
    equal(g.node.field9218, [6, 999]); equal(g.node.field9214, 50);
  });

  await test("added initialization: callback receiver, missing callback and asynchronous rejection", () => {
    throws(() => createNativeAddedBallInitialization({}, {}).initialize("key"), "getRawFrameNode");
    throws(() => createNativeAddedBallInitialization({}, {
      getRawFrameNode() { return Promise.resolve({}); },
    }).initialize("key"), "synchronous getRawFrameNode");
    const f = fixture();
    let accesses = 0;
    f.world.getRawFrameNode = function (a, key) {
      check(this === f.world && a === f.actor); equal(key, "node-key");
      if (++accesses > 1) throw new Error("retargeted receiver");
      return f.node;
    };
    run(f); equal(accesses, 1);
  });

  await test("added initialization: explicit Int32Array fields integrate without conversion or replacement", () => {
    const f = fixture(1, [def(0, new Int32Array([-2147483648, 0, 2147483647]), -2147483648)]);
    for (const field of ["field988", "field188", "field9cc", "field9a20", "field9218"]) {
      f.node[field] = Int32Array.from(f.node[field]);
    }
    const offsets = f.node.field7b38[0] = new Int32Array(3);
    const sizes = f.node.field188;
    run(f);
    equal(Array.from(offsets), [-2147483648, 0, 2147483647]);
    equal(Array.from(sizes), [100, -2147483648]);
    check(sizes === f.node.field188 && offsets === f.node.field7b38[0]);
  });

  await test("added initialization: real base-size, buffer resize and pose integration for 0/base/added capacities", () => {
    for (const [base, definitions] of [[0, []], [1, []], [1, [def(), def(1)]], [67, [def(), def()]]]) {
      const f = fixture(base, definitions), allocations = [];
      const frame = { field544: null, field548: 0, field54c: 0, field144: new Int16Array(base + definitions.length) };
      const buffers = createNativeCartesianBuffers({
        allocateCartesianRecords(byteLength, target) {
          check(target === frame);
          allocations.push(byteLength);
          return createNativeCartesianRecordStorage(new Uint8Array(byteLength));
        },
        freeCartesianRecords() { throw new Error("unexpected old allocation"); },
      });
      createNativeBaseBallSizes(f.actor, f.world).initialize("node-key");
      run(f);
      equal(allocations, []); equal([frame.field548, frame.field54c], [0, 0]);
      const count = f.node.field150 + f.node.field10c0;
      buffers.resize(frame, count);
      equal(allocations, count ? [count * 10] : []);
      equal([frame.field548, frame.field54c], [count, count]);
      if (base > 0) {
        frame.field544.points[0][0] = 100;
        frame.field544.points[0][1] = 200;
        frame.field544.points[0][2] = 300;
        createNativeFramePose(f.actor, f.world).apply("node-key", { field50: 1 }, frame, frame.field544, count);
        if (definitions.length) equal(frame.field544.points[base], [110, 220, 330]);
      }
    }
  });
}
