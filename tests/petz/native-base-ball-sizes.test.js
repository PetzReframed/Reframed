import { createNativeBaseBallSizes } from "/petz/native-base-ball-sizes.js";

export default async function runNativeBaseBallSizesTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
    return error;
  };
  function fixture(areas = [8, 6, 0], sizes = [100, 200, 300]) {
    const actor = {}, calls = [];
    const params = { field118f0: 20, field118ec: 130, field118f8: 25, field118f4: 175, field74: areas };
    const node = { field184: { ignored: true }, fieldc: { field184: params },
      field150: areas.length, field188: sizes, field144: [99], field164: "not-used" };
    const world = {
      getRawFrameNode(a, key) {
        check(a === actor && this === world);
        calls.push(["node", key]);
        return node;
      },
    };
    return { actor, calls, params, node, world, helper: createNativeBaseBallSizes(actor, world) };
  }
  const run = f => f.helper.initialize("base-key");
  const expected = (size, balance, percent) =>
    Number(BigInt.asIntN(32, BigInt(size) * BigInt.asIntN(32, BigInt(balance) + BigInt(percent))) / 100n);
  const watch = (target, key, label, log) => {
    let value = target[key];
    Object.defineProperty(target, key, { configurable: true,
      get() { log.push(label); return value; },
      set(next) { log.push(`${label}=${next}`); value = next; },
    });
  };

  await test("base sizes: actor-first live receiver, in-place sizes and untouched metadata", () => {
    const f = fixture(), sizes = f.node.field188, params = JSON.stringify(f.params), gate = f.node.field184;
    equal(run(f), undefined);
    equal(f.calls, [["node", "base-key"]]);
    equal(sizes, [150, 400, 300]);
    check(sizes === f.node.field188 && gate === f.node.field184);
    equal(JSON.stringify(f.params), params);
    equal(f.node.field144, [99]); equal(f.node.field164, "not-used");
  });

  await test("base sizes: own null/zero gate skips all other fields and is read exactly once", () => {
    for (const gate of [null, 0]) {
      const f = fixture();
      let reads = 0;
      Object.defineProperty(f.node, "field184", { get() { reads++; return gate; } });
      for (const key of ["fieldc", "field150", "field188"]) {
        Object.defineProperty(f.node, key, { get() { throw new Error(`unreached ${key}`); } });
      }
      equal(run(f), undefined); equal(reads, 1);
      equal(f.calls, [["node", "base-key"]]);
    }
  });

  await test("base sizes: gate is distinct from owner parameters and may be an opaque pointer token", () => {
    const f = fixture();
    f.node.field184 = 1234;
    run(f); equal(f.node.field188, [150, 400, 300]);
    f.node.fieldc.field184 = null;
    throws(() => run(f), "owner.field184 params");
    f.node.field184 = null;
    equal(run(f), undefined);
  });

  await test("base sizes: all verified head categories and exact foot categories", () => {
    const areas = Array.from({ length: 21 }, (_, index) => index);
    const f = fixture(areas, areas.map(() => 100));
    run(f);
    equal(f.node.field188, [100, 100, 100, 100, 200, 200, 200, 200, 150, 100, 100,
      150, 150, 100, 150, 150, 150, 150, 150, 100, 150]);
  });

  await test("base sizes: default totals bypass counts, mapping and storage, but still read both factors", () => {
    const f = fixture(), log = [];
    f.params.field118ec = 80; f.params.field118f4 = 75;
    for (const key of ["field118f0", "field118ec", "field118f8", "field118f4"]) watch(f.params, key, key, log);
    for (const key of ["field150", "field188"]) {
      Object.defineProperty(f.node, key, { get() { throw new Error(`unreached ${key}`); } });
    }
    delete f.params.field74;
    run(f); equal(log, ["field118f0", "field118ec", "field118f8", "field118f4"]);
  });

  await test("base sizes: nonpositive signed count skips storage and areas but not factor reads", () => {
    for (const count of [0, -1, -2147483648]) {
      const f = fixture(), log = [];
      f.node.field150 = count;
      watch(f.node, "field150", "count", log);
      watch(f.params, "field118f8", "feet balance", log);
      delete f.node.field188; delete f.params.field74;
      run(f); equal(log, ["count", "feet balance", "count"]);
    }
  });

  await test("base sizes: exact live observation/store order across both passes", () => {
    const f = fixture([8], [100]), log = [], owner = f.node.fieldc, sizes = f.node.field188;
    const areas = f.params.field74;
    for (const key of ["field184", "fieldc", "field150", "field188"]) watch(f.node, key, `node.${key}`, log);
    watch(owner, "field184", "params", log);
    for (const key of ["field118f0", "field118ec", "field118f8", "field118f4", "field74"]) {
      watch(f.params, key, key, log);
    }
    watch(areas, 0, "area", log); watch(sizes, 0, "size", log);
    run(f);
    equal(log, ["node.field184", "node.fieldc", "params", "field118f0", "field118ec",
      "node.field150", "node.field188", "node.fieldc", "params", "field74", "area",
      "size", "size=150", "node.field150",
      "node.fieldc", "params", "field118f8", "field118f4", "node.field150", "node.field188",
      "node.fieldc", "params", "field74", "area", "node.field150"]);
  });

  await test("base sizes: balance and percent use one captured params pointer, then mapping reloads", () => {
    const f = fixture([0], [100]), old = f.params;
    const replacement = { field74: [8], field118f8: 0, field118f4: 100 };
    Object.defineProperty(old, "field118f0", { get() {
      f.node.fieldc = { field184: replacement };
      return 20;
    } });
    run(f); equal(f.node.field188, [150]);
  });

  await test("base sizes: per-pass factor stays captured while owner and mapping reload after stores", () => {
    const f = fixture([8, 0], [100, 100]);
    let value = 100;
    Object.defineProperty(f.node.field188, 0, { get: () => value, set(next) {
      value = next;
      f.node.fieldc = { field184: { field74: [8, 11], field118f0: 1000, field118ec: 1000,
        field118f8: 0, field118f4: 100 } };
    } });
    run(f); equal([...f.node.field188], [150, 150]);
  });

  await test("base sizes: each area's params and field74 array are observed live", () => {
    const f = fixture([8, 0], [100, 100]);
    Object.defineProperty(f.params.field74, 0, { get() {
      f.params.field74 = [0, 11];
      return 8;
    } });
    run(f); equal(f.node.field188, [150, 150]);
  });

  await test("base sizes: count can grow after a store and shrink after an unselected ball", () => {
    const f = fixture([8, 0, 8], [100, 200, 300]);
    let countReads = 0;
    f.params.field118f4 = 75;
    Object.defineProperty(f.node, "field150", { get() {
      return [1, 3, 2][countReads++];
    } });
    run(f); equal(f.node.field188, [150, 200, 300]); equal(countReads, 3);
  });

  await test("base sizes: foot factor and count are acquired only after head completion", () => {
    const f = fixture([8, 6], [100, 200]);
    let value = 100;
    Object.defineProperty(f.node.field188, 0, { get: () => value, set(next) {
      value = next; f.params.field118f8 = 25; f.params.field118f4 = 25;
      f.node.field150 = 2;
    } });
    f.node.field150 = 1;
    run(f); equal([...f.node.field188], [150, 100]);
  });

  await test("base sizes: changing mapping between passes can compound both scales on one ball", () => {
    const f = fixture([8], [100]);
    let value = 100;
    Object.defineProperty(f.node.field188, 0, { get: () => value, set(next) {
      value = next; f.params.field74[0] = 6;
    } });
    run(f); equal(value, 300);
  });

  await test("base sizes: embedded size-array identity is captured per active pass, not per ball", () => {
    const f = fixture([8, 11, 6], [100, 200, 300]), original = f.node.field188;
    let value = 100;
    Object.defineProperty(original, 0, { get: () => value, set(next) {
      value = next; f.node.field188 = [900, 800, 700];
    } });
    run(f); equal([...original], [150, 300, 300]); equal(f.node.field188, [900, 800, 1400]);
  });

  await test("base sizes: repeated direct calls compound and resolve the receiver again", () => {
    const f = fixture();
    run(f); run(f);
    equal(f.node.field188, [225, 800, 300]);
    equal(f.calls, [["node", "base-key"], ["node", "base-key"]]);
  });

  await test("base sizes: clear gate during head does not skip the already-entered foot pass", () => {
    const f = fixture([8, 6], [100, 200]);
    let value = 100;
    Object.defineProperty(f.node.field188, 0, { get: () => value, set(next) {
      value = next; f.node.field184 = null;
    } });
    run(f); equal([...f.node.field188], [150, 400]);
    run(f); equal([...f.node.field188], [150, 400]);
  });

  for (const area of [8, 6]) {
    await test(`base sizes: area ${area} uses wrapped i32 sums/products and signed truncation`, () => {
      const cases = [
        [101, 0, 33], [-101, 0, 33], [101, -100, 33], [-101, -100, 33],
        [2147483647, 1, 0], [-2147483648, 1, 0], [2147483647, 100, 100],
        [-2147483648, 100, 100], [2147483647, 2147483647, 2147483647],
        [123456789, -2147483648, -2147483648], [-1, 0, 1], [1, 0, -1],
        [3, 2147483647, 1], [100, 0, 0], [0, 0, -100],
      ];
      for (const [size, balance, percent] of cases) {
        const f = fixture([area], [size]);
        if (area === 8) { f.params.field118f0 = balance; f.params.field118ec = percent; }
        else { f.params.field118f8 = balance; f.params.field118f4 = percent; }
        run(f);
        equal(f.node.field188, [expected(size, balance, percent)]);
        check(!Object.is(f.node.field188[0], -0), "native integer zero");
      }
    });
  }

  await test("base sizes: deterministic boundary samples agree with independent BigInt oracle", () => {
    let seed = 0x2468ace;
    const random = () => seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    for (let index = 0; index < 128; index++) {
      const size = random(), balance = random(), percent = random(), f = fixture([8, 6], [size, size]);
      f.params.field118f0 = f.params.field118f8 = balance;
      f.params.field118ec = f.params.field118f4 = percent;
      run(f); equal(f.node.field188, [expected(size, balance, percent), expected(size, balance, percent)]);
    }
  });

  await test("base sizes: wrapped total 100 skips despite individually nondefault operands", () => {
    const f = fixture();
    f.params.field118f0 = f.params.field118f8 = -2147483648;
    f.params.field118ec = f.params.field118f4 = -2147483548;
    delete f.node.field150; delete f.node.field188; delete f.params.field74;
    run(f);
  });

  await test("base sizes: Int32Array sizes and mappings are mutated without replacement", () => {
    const f = fixture(new Int32Array([8, 4, 0]), new Int32Array([-101, 2147483647, -2147483648]));
    const sizes = f.node.field188;
    run(f);
    check(f.node.field188 === sizes);
    equal([...sizes], [expected(-101, 20, 130), expected(2147483647, 25, 175), -2147483648]);
  });

  await test("base sizes: zero factor still reads and writes selected slots", () => {
    const f = fixture([8, 6], [100, 200]), log = [];
    f.params.field118f0 = f.params.field118ec = f.params.field118f8 = f.params.field118f4 = 0;
    watch(f.node.field188, 0, "head", log); watch(f.node.field188, 1, "foot", log);
    run(f); equal(log, ["head", "head=0", "foot", "foot=0"]);
  });

  await test("base sizes: unused size slots are not inspected and unused storage is not validated", () => {
    const f = fixture([0, 9], []);
    delete f.node.field188;
    run(f);
    const g = fixture([8, 0], [100, NaN]);
    run(g); equal(g.node.field188[0], 150); check(Number.isNaN(g.node.field188[1]));
  });

  await test("base sizes: head out-of-table areas fail after previous stores, before feet", () => {
    for (const area of [-1, 21, 2147483647, -2147483648]) {
      const f = fixture([8, area, 6], [100, 200, 300]);
      throws(() => run(f), "head flags");
      equal(f.node.field188, [150, 200, 300]);
    }
  });

  await test("base sizes: feet accepts any signed area and only scales 6, 7, 4, 5", () => {
    const f = fixture([-2147483648, -1, 21, 2147483647, 6, 7, 4, 5], Array(8).fill(100));
    f.params.field118ec = 80;
    run(f); equal(f.node.field188, [100, 100, 100, 100, 200, 200, 200, 200]);
  });

  await test("base sizes: invalid current mapping or size preserves completed stores", () => {
    for (const bad of [undefined, null, NaN, Infinity, .5, 2147483648, -2147483649, "8"]) {
      const f = fixture([8, bad], [100, 200]);
      throws(() => run(f), "body area"); equal(f.node.field188, [150, 200]);
      const g = fixture([8, 8], [100, bad]);
      throws(() => run(g), "base ball size"); equal(g.node.field188[0], 150);
    }
  });

  await test("base sizes: malformed reached mapping/storage containers fail only when accessed", () => {
    for (const bad of [undefined, null, {}, new DataView(new ArrayBuffer(8))]) {
      const f = fixture([8], [100]); f.params.field74 = bad;
      throws(() => run(f), "field74");
      const g = fixture([8], [100]); g.node.field188 = bad;
      throws(() => run(g), "field188");
    }
    const f = fixture([8, 8], [100]);
    throws(() => run(f), "field188[1]"); equal(f.node.field188, [150]);
  });

  await test("base sizes: bad subsequent count preserves completed size and blocks feet", () => {
    const f = fixture([8, 6], [100, 200]);
    let reads = 0;
    Object.defineProperty(f.node, "field150", { get() { return reads++ === 0 ? 2 : undefined; } });
    throws(() => run(f), "field150"); equal(f.node.field188, [150, 200]);
  });

  await test("base sizes: bad foot parameter leaves completed head pass, without rollback", () => {
    const f = fixture(); delete f.params.field118f8;
    throws(() => run(f), "balance"); equal(f.node.field188, [150, 200, 300]);
  });

  await test("base sizes: reached factors and initial count require signed i32", () => {
    for (const bad of [undefined, null, false, NaN, Infinity, .5, 2147483648, -2147483649, "100"]) {
      for (const key of ["field118f0", "field118ec", "field118f8", "field118f4"]) {
        const f = fixture(); f.params[key] = bad;
        throws(() => run(f), key === "field118f0" || key === "field118f8" ? "balance" : "percent");
      }
      const f = fixture(); f.node.field150 = bad;
      throws(() => run(f), "field150");
    }
  });

  await test("base sizes: world/node/owner/gate errors are lazy and synchronous", () => {
    const helper = createNativeBaseBallSizes({}, {});
    throws(() => helper.initialize("key"), "getRawFrameNode");
    for (const node of [undefined, null, 0, [], Promise.resolve({}), { then() {} }]) {
      const f = fixture(); f.world.getRawFrameNode = () => node;
      throws(() => run(f), node && typeof node.then === "function" ? "synchronous" : "receiver");
    }
    const f = fixture(); delete f.node.field184;
    throws(() => run(f), "receiver.field184 gate");
    for (const owner of [undefined, null, 0, []]) {
      const g = fixture(); g.node.fieldc = owner;
      throws(() => run(g), "receiver.fieldc");
    }
    const error = new Error("callback failure"), g = fixture();
    g.world.getRawFrameNode = () => { throw error; };
    check(throws(() => run(g), "callback failure") === error);
  });
}
