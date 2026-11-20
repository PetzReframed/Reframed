import { createNativeFatnessOffsets } from "/petz/native-fatness-offsets.js";

export default async function runNativeFatnessOffsetsTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
    return error;
  };
  function fixture(originals = [100, -100, 30], thin = [20, -21, 9], fat = [40, -41, 19]) {
    const actor = {}, calls = [], params = { field1d270: originals, field11904: thin, field12104: fat };
    const counts = { field8: originals.length, fieldc: 0 };
    const node = { field9214: 50, field9218: originals.map(() => 999),
      field184: params, fieldc: { field184: counts }, field144: [11] };
    const world = { getRawFrameNode(a, key) {
      check(a === actor && this === world);
      calls.push(key);
      return node;
    } };
    return { actor, calls, node, params, counts, world, api: createNativeFatnessOffsets(actor, world) };
  }
  const run = (f, value = 25, force = false) => f.api.setFatness("node-key", value, force);
  const watch = (target, key, label, log) => {
    let value = target[key];
    Object.defineProperty(target, key, { configurable: true,
      get() { log.push(label); return value; },
      set(next) { log.push(`${label}=${next}`); value = next; },
    });
  };
  const unreachable = (target, ...keys) => {
    for (const key of keys) Object.defineProperty(target, key, { configurable: true,
      get() { throw new Error(`unreached ${key}`); },
    });
  };
  const expected = (original, amount, value) => {
    const i32 = n => BigInt.asIntN(32, n);
    const factor = value < 50 ? BigInt(value) : i32(100n - BigInt(value));
    return Number(i32(BigInt(original) + i32(BigInt(amount) - i32(BigInt(amount) * factor) / 50n)));
  };

  await test("fatness: exact actor-first synchronous API, in-place writes and untouched fields", () => {
    const f = fixture(), offsets = f.node.field9218, snapshot = JSON.stringify(f.params);
    equal(Object.keys(f.api), ["setFatness"]);
    equal(run(f), undefined);
    equal(f.calls, ["node-key"]); equal(f.node.field9214, 25);
    equal(offsets, [110, -111, 35]); check(offsets === f.node.field9218);
    equal(JSON.stringify(f.params), snapshot); equal(f.node.field144, [11]);
  });

  await test("fatness: unchanged low-zero force skips ALL pointers and writes", () => {
    for (const force of [false, 0, 256, -256, 0xffffff00, -2147483648]) {
      const f = fixture(), log = [];
      watch(f.node, "field9214", "previous", log);
      unreachable(f.node, "fieldc", "field184", "field9218");
      equal(run(f, 50, force), undefined);
      equal(log, ["previous"]);
    }
    const f = fixture();
    unreachable(f.node, "fieldc");
    equal(f.api.setFatness("node-key", 50), undefined);
  });

  await test("fatness: every nonzero force byte recalculates unchanged values", () => {
    for (const force of [true, 1, 2, 128, 255, 257, -1, 0xffffffff, -2147483647]) {
      const f = fixture();
      equal(run(f, 50, force), undefined); equal(f.node.field9218, [100, -100, 30]);
    }
  });

  await test("fatness: force validation is lazy but rejects invalid reached bytes", () => {
    for (const force of [null, "1", {}, 0.5, NaN, Infinity, 0x100000000, -2147483649]) {
      const f = fixture();
      run(f, 25, force); equal(f.node.field9218, [110, -111, 35]);
      throws(() => run(f, 25, force), "force byte");
    }
  });

  await test("fatness: exact copy/adjustment read-write order and distinct parameter owners", () => {
    const f = fixture([100], [21], [41]), log = [];
    for (const key of ["field9214", "fieldc", "field184", "field9218"]) watch(f.node, key, key, log);
    watch(f.node.fieldc, "field184", "count params", log);
    watch(f.counts, "fieldc", "extra", log); watch(f.counts, "field8", "base", log);
    for (const key of ["field1d270", "field11904"]) watch(f.params, key, key, log);
    watch(f.params.field1d270, 0, "original", log);
    watch(f.params.field11904, 0, "thin", log);
    watch(f.node.field9218, 0, "offset", log);
    log.length = 0;
    run(f);
    equal(log, ["field9214", "fieldc", "count params", "extra", "base", "field184", "field1d270",
      "field9214=25", "field9218", "original", "offset=100",
      "field184", "field11904", "thin", "field9218", "offset", "field9218", "offset=111"]);
  });

  await test("fatness: neutral value copies only, thin/fat never observed", () => {
    const f = fixture();
    unreachable(f.params, "field11904", "field12104");
    run(f, 50, true); equal(f.node.field9218, [100, -100, 30]);
  });

  await test("fatness: only the selected adjustment array is read", () => {
    const thin = fixture(), fat = fixture();
    unreachable(thin.params, "field12104"); run(thin, 0);
    equal(thin.node.field9218, [120, -121, 39]);
    unreachable(fat.params, "field11904"); run(fat, 100);
    equal(fat.node.field9218, [140, -141, 49]);
  });

  await test("fatness: nonpositive wrapped counts retain setup/store but touch no slots", () => {
    for (const [base, extra] of [[0, 0], [-1, 0], [-2147483648, 0], [2147483647, 1], [-1, -1]]) {
      const f = fixture(), log = [];
      f.counts.field8 = base; f.counts.fieldc = extra;
      delete f.params.field1d270; delete f.node.field9218;
      unreachable(f.params, "field11904", "field12104");
      watch(f.node, "field184", "params", log);
      watch(f.node, "field9214", "previous", log);
      run(f); equal(log, ["previous", "params", "previous=25"]);
    }
  });

  await test("fatness: signed count wrap may turn two negatives into a positive count", () => {
    const f = fixture([100], [20], [40]);
    f.counts.field8 = -2147483648; f.counts.fieldc = -2147483647;
    run(f); equal(f.node.field9218, [110]);
  });

  await test("fatness: empty counts permit null source pointers, positive counts fail only at copy", () => {
    for (const pointer of [null, 0, undefined]) {
      const f = fixture();
      f.counts.field8 = 0; f.node.field184 = pointer; f.node.field9218 = null;
      run(f); equal(f.node.field9214, 25);
      f.counts.field8 = 1;
      throws(() => run(f, 0), "field1d270[0]"); equal(f.node.field9214, 0);
    }
  });

  await test("fatness: count params are captured once, c precedes 8, count persists through both loops", () => {
    const f = fixture([100, 200], [20, 40], [0, 0]), old = f.counts;
    Object.defineProperty(old, "fieldc", { get() {
      f.node.fieldc = { field184: { field8: 0, fieldc: 0 } };
      return 0;
    } });
    Object.defineProperty(f.params.field1d270, 0, { get() { old.field8 = 0; return 100; } });
    run(f); equal(f.node.field9218, [110, 220]);
  });

  await test("fatness: source captured before previous store, copy destination captured after store", () => {
    const f = fixture([100, 200], [20, 40], [0, 0]), oldSource = f.params.field1d270;
    const destination = [0, 0];
    Object.defineProperty(f.node, "field9214", { get: () => 50, set() {
      f.params.field1d270 = [800, 900]; f.node.field9218 = destination;
    } });
    Object.defineProperty(oldSource, 0, { get() {
      f.params.field1d270 = [700, 700]; return 100;
    } });
    run(f); equal(destination, [110, 220]);
  });

  await test("fatness: copy destination identity is fixed while adjustment uses current destination", () => {
    const f = fixture([100, 200], [20, 40], [0, 0]), original = f.node.field9218, replacement = [500, 600];
    let first = 999;
    Object.defineProperty(original, 0, { get: () => first, set(value) {
      first = value; f.node.field9218 = replacement;
    } });
    run(f); equal([...original], [100, 200]); equal(replacement, [510, 620]);
  });

  await test("fatness: own params reload for every adjustment, not from count owner", () => {
    const f = fixture([100, 200], [20, 40], [0, 0]);
    Object.defineProperty(f.params.field11904, 0, { get() {
      f.node.field184 = { field11904: [1000, 80] };
      return 20;
    } });
    run(f); equal(f.node.field9218, [110, 240]);
  });

  await test("fatness: selected array is fetched per ball and amount precedes destination read", () => {
    const f = fixture([100, 200], [20, 40], [0, 0]);
    Object.defineProperty(f.params.field11904, 0, { get() {
      f.params.field11904 = [1000, 80]; f.node.field9218[0] = 500; return 20;
    } });
    run(f); equal(f.node.field9218, [510, 240]);
  });

  await test("fatness: destination store reloads after its read, with amount captured", () => {
    const f = fixture([100], [20], [0]), replacement = [800];
    let first = 999;
    Object.defineProperty(f.node.field9218, 0, { get() {
      f.node.field9218 = replacement; f.params.field11904[0] = 1000; return first;
    }, set(value) { first = value; } });
    run(f); equal(replacement, [110]); equal(first, 100);
  });

  await test("fatness: originals and offsets may alias without snapshotting", () => {
    const backing = new Int32Array([100, 200, 300, 400]);
    const f = fixture(Array.from(backing.subarray(0, 3)), [0, 0, 0], [0, 0, 0]);
    f.params.field1d270 = backing.subarray(0, 3); f.node.field9218 = backing.subarray(1, 4);
    run(f, 50, true); equal([...backing], [100, 100, 100, 100]);
  });

  await test("fatness: copy completes before adjustments and thin storage can alias destination", () => {
    const f = fixture([100, 200], [0, 0], [0, 0]);
    f.params.field11904 = f.node.field9218;
    run(f); equal(f.node.field9218, [150, 300]);
  });

  await test("fatness: overlapping adjustment arrays observe prior stores", () => {
    const backing = new Int32Array([20, 0, 0]);
    const f = fixture([100, 200], [0, 0], [0, 0]);
    f.params.field11904 = backing.subarray(0, 2); f.node.field9218 = backing.subarray(1, 3);
    run(f); equal([...backing], [20, 110, 255]);
  });

  await test("fatness: repeated calls reset originals rather than compound or run once", () => {
    const f = fixture();
    run(f); equal(f.node.field9218, [110, -111, 35]);
    f.node.field9218[0] = 777;
    run(f); equal(f.node.field9218, [777, -111, 35]);
    run(f, 25, true); equal(f.node.field9218, [110, -111, 35]);
    run(f, 75); equal(f.node.field9218, [120, -121, 40]);
    run(f, 50); equal(f.node.field9218, [100, -100, 30]);
  });

  await test("fatness: signed extremes, out-of-UI values, wrapped products and /50 truncation", () => {
    const values = [-2147483648, -2147483600, -101, -1, 0, 1, 24, 25, 49, 50, 51, 75, 99, 100,
      101, 200, 2147483600, 2147483647];
    const amounts = [-2147483648, -2147483647, -101, -51, -49, -1, 0, 1, 49, 51, 101, 2147483647];
    for (const value of values) {
      const originals = amounts.map((_, i) => [2147483647, -2147483648, -100, 100][i % 4]);
      const f = fixture(originals, amounts, amounts);
      f.node.field9218 = new Int32Array(amounts.length);
      run(f, value, true);
      equal([...f.node.field9218], originals.map((original, i) =>
        value === 50 ? original : expected(original, amounts[i], value)));
      equal(f.node.field9214, value);
    }
  });

  await test("fatness: deterministic arithmetic probes agree with independent BigInt reference", () => {
    let seed = 0x1badf00d;
    const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
    for (let trial = 0; trial < 250; trial++) {
      const original = next(), amount = next(), value = next();
      const f = fixture([original], [amount], [amount]);
      run(f, value, true);
      equal(f.node.field9218, [value === 50 ? original : expected(original, amount, value)]);
    }
  });

  await test("fatness: copy error preserves previous store and prior copies, no adjustment runs", () => {
    const f = fixture([100, undefined, 300]);
    unreachable(f.params, "field11904");
    throws(() => run(f), "field1d270[1]");
    equal(f.node.field9214, 25); equal(f.node.field9218, [100, 999, 999]);
  });

  await test("fatness: short destination fails at its reached store after the source read", () => {
    const f = fixture(), log = [];
    f.node.field9218 = [999];
    watch(f.params.field1d270, 1, "second source", log);
    throws(() => run(f), "field9218[1]");
    equal(log, ["second source"]); equal(f.node.field9218, [100]); equal(f.node.field9214, 25);
  });

  await test("fatness: adjustment error retains full originals and preceding adjusted slots", () => {
    const f = fixture();
    f.params.field11904[1] = NaN;
    throws(() => run(f), "field11904[1]");
    equal(f.node.field9218, [110, -100, 30]); equal(f.node.field9214, 25);
    run(f); equal(f.node.field9218, [110, -100, 30]);
  });

  await test("fatness: failed destination setter propagates same error without rollback", () => {
    const f = fixture(), error = new Error("store failed");
    Object.defineProperty(f.node.field9218, 1, { get: () => 999, set() { throw error; } });
    check(throws(() => run(f), "store failed") === error);
    equal([...f.node.field9218], [100, 999, 999]); equal(f.node.field9214, 25);
  });

  await test("fatness: failed setup does not update previous value", () => {
    for (const mutate of [
      f => { f.node.fieldc = null; },
      f => { f.node.fieldc.field184 = null; },
      f => { f.counts.fieldc = 0.5; },
      f => { f.counts.field8 = 0x80000000; },
    ]) {
      const f = fixture();
      mutate(f); throws(() => run(f), "requires");
      equal(f.node.field9214, 50); equal(f.node.field9218, [999, 999, 999]);
    }
  });

  await test("fatness: invalid integer observations are not coerced, rounded, defaulted or clamped", () => {
    for (const value of [undefined, null, true, "25", 25.5, NaN, Infinity, -2147483649, 2147483648]) {
      const f = fixture();
      throws(() => f.api.setFatness("node-key", value, false), "fatness");
      equal(f.node.field9214, 50);
    }
    const f = fixture();
    f.node.field9214 = undefined; throws(() => run(f), "field9214");
    f.node.field9214 = 50; f.params.field1d270 = new Uint8Array([1, 2, 3]);
    throws(() => run(f), "signed-i32 field1d270");
  });

  await test("fatness: negative zero is stored as native integer zero", () => {
    const f = fixture();
    run(f, -0);
    check(Object.is(f.node.field9214, 0));
    equal(f.node.field9218, [120, -121, 39]);
  });

  await test("fatness: sparse destination can be filled but sparse source slots fail lazily", () => {
    const f = fixture();
    f.node.field9218 = new Array(3);
    run(f); equal(f.node.field9218, [110, -111, 35]);
    delete f.params.field1d270[1];
    throws(() => run(f, 0), "field1d270[1]");
    equal(f.node.field9218, [100, -111, 35]);
  });

  await test("fatness: missing storage is allowed only when slots are not reached", () => {
    const f = fixture();
    delete f.params.field1d270;
    throws(() => run(f), "field1d270[0]"); equal(f.node.field9214, 25);
    const g = fixture();
    delete g.node.field9218;
    throws(() => run(g), "field9218[0]"); equal(g.node.field9214, 25);
  });

  await test("fatness: missing/asynchronous callbacks and receivers fail explicitly", () => {
    throws(() => createNativeFatnessOffsets({}, {}).setFatness("key", 0, false), "getRawFrameNode");
    const f = fixture();
    for (const result of [null, undefined, [], 12]) {
      f.world.getRawFrameNode = () => result; throws(() => run(f), "receiver");
    }
    f.world.getRawFrameNode = () => Promise.resolve(f.node);
    throws(() => run(f), "synchronous getRawFrameNode");
    const error = new Error("lookup failed");
    f.world.getRawFrameNode = () => { throw error; };
    check(throws(() => run(f), "lookup failed") === error);
  });
}
