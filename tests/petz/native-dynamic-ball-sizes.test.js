import { createCachedRawFrameStorage } from "/petz/native-raw-frame-storage.js";
import { createNativeDynamicBallSizes } from "/petz/native-dynamic-ball-sizes.js";

export default async function runNativeDynamicBallSizesTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
  };
  function fixture() {
    const actor = {}, calls = [];
    const params = { field323c: 0, field8a0: -1, field8a4: -1, field15108: 0,
      field15110: [{ field34: 0 }, { field34: 2 }] };
    const node = { field150: 2, field10c0: 2, field184: params,
      field188: [20, 40, 2, 4], field9218: [0, 0, 0, 0] };
    const state = { field3c: 256, field6c: 3, field68: -2 };
    const raw = { sizeChangeCount: 0, sizeChanges: [] }, radii = [10, 20, 30, 40, 777];
    const world = { getRawFrameNode(a, key) {
      check(a === actor && this === world); calls.push(key); return node;
    } };
    return { actor, calls, params, node, state, raw, radii, world,
      helper: createNativeDynamicBallSizes(actor, world) };
  }
  const run = f => f.helper.apply("dynamic-key", f.state, f.raw, f.radii);
  const trap = (object, key) => Object.defineProperty(object, key, {
    configurable: true, get() { throw new Error(`unreached ${key}`); },
  });
  const watch = (object, key, label, log) => {
    let value = object[key];
    Object.defineProperty(object, key, { configurable: true,
      get() { log.push(label); return value; },
      set(next) { log.push(`${label}=${next}`); value = next; },
    });
  };
  const s16 = value => Number(BigInt.asIntN(16, BigInt(value)));
  const multiplyShift = (left, right, shift) =>
    Number(BigInt.asIntN(32, BigInt(left) * BigInt(right)) >> BigInt(shift));
  const clamp = value => Math.max(0, Math.min(64, value));

  await test("dynamic sizes: actor-first callback, void return, live in-place active prefix", () => {
    const f = fixture(), radii = f.radii;
    f.radii.splice(0, 4, -3, 100, 64, 0);
    equal(run(f), undefined); equal(f.calls, ["dynamic-key"]);
    check(f.radii === radii); equal(f.radii, [0, 64, 64, 0, 777]);
  });
  await test("dynamic sizes: invalid native counts skip params, state, rows and all radii", () => {
    for (const count of [-32768, -1, 3, 32767]) {
      const f = fixture(); f.raw.sizeChangeCount = count;
      trap(f.raw, "sizeChanges"); trap(f.node, "field184"); trap(f.node, "field188");
      f.state = null; f.radii = null;
      equal(run(f), undefined);
    }
  });
  await test("dynamic sizes: signed base count and wrapped total are captured before count", () => {
    const f = fixture(), log = [];
    f.node.field150 = -1; f.raw.sizeChangeCount = 0;
    watch(f.node, "field150", "base", log); watch(f.node, "field10c0", "added", log);
    watch(f.raw, "sizeChangeCount", "rows", log); trap(f.node, "field184");
    run(f); equal(log, ["base", "added", "rows"]);
    const g = fixture(); g.node.field150 = 2147483647; g.node.field10c0 = 1;
    g.radii = null; g.state = null; run(g);
  });
  await test("dynamic sizes: count is explicit i16 and does not default to array length", () => {
    for (const value of [undefined, 1.5, -32769, 32768, "0"]) {
      const f = fixture(); f.raw.sizeChangeCount = value;
      throws(() => run(f), "sizeChangeCount");
    }
  });
  await test("dynamic sizes: zero records needs no rows, diameter, scale or disabled eye sources", () => {
    const f = fixture(); delete f.raw.sizeChanges; delete f.node.field188;
    delete f.node.field9218; f.state = null; run(f);
    equal(f.radii, [10, 20, 30, 40, 777]);
  });
  await test("dynamic sizes: packed rows use the frame's own count and read the delta after the diameter", () => {
    const f = fixture(), bytes = new Uint8Array(40).subarray(6);
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    f.raw = createCachedRawFrameStorage(bytes, 1);
    f.raw.sizeChangeCount = 2;
    data.setInt16(26, 1, true);
    data.setInt16(32, 10, true);
    Object.defineProperty(f.node.field188, 1, { get() {
      data.setInt16(28, -6, true);
      return 40;
    } });
    run(f);
    equal(f.radii, [15, 17, 30, 40, 777]);
  });
  await test("dynamic sizes: short packed trailers apply complete rows before the missing row fails", () => {
    const f = fixture();
    f.raw = createCachedRawFrameStorage(new Uint8Array(40).subarray(0, 30), 1);
    f.raw.sizeChangeCount = 2;
    f.raw.sizeChanges[0] = { ball: 1, delta: 10 };
    throws(() => run(f), "sizeChanges[1]");
    equal(f.radii, [10, 25, 30, 40, 777]);
  });
  await test("dynamic sizes: records overwrite, duplicate targets last-win, tail ignored", () => {
    const f = fixture();
    f.raw.sizeChangeCount = 2; f.raw.sizeChanges = [{ ball: 0, delta: 10 }, { ball: 0, delta: 30 }, null];
    run(f); equal(f.radii, [25, 20, 30, 40, 777]);
  });
  await test("dynamic sizes: record target is not validated against base count", () => {
    const f = fixture(); f.raw.sizeChangeCount = 1; f.raw.sizeChanges = [{ ball: 3, delta: 20 }];
    run(f); equal(f.radii[3], 12);
  });
  await test("dynamic sizes: DrawSmallBalls requires positive wrapped sum and nonpositive shifted product", () => {
    for (const [diameter, scale, flag, expected] of [
      [1, 1, 1, 1], [1, 1, 0, 0], [1, -512, -1, 1],
      [0, 512, 1, 0], [-1, 512, 1, 0], [10, 512, 1, 10],
      [2147483647, 512, 1, 1],
    ]) {
      const f = fixture(); f.node.field188[0] = diameter; f.state.field3c = scale;
      f.params.field323c = flag; f.raw.sizeChangeCount = 1; f.raw.sizeChanges = [{ ball: 0, delta: 0 }];
      run(f); equal(f.radii[0], expected);
    }
  });
  await test("dynamic sizes: exact i32 sums, multiplication, arithmetic shifts and short stores", () => {
    for (const [diameter, offset, delta, scale] of [
      [2147483647, 1, 0, 1], [-2147483648, -1, 1, 2147483647],
      [123456789, -987654321, -32768, 1999999999], [33553920, 0, 0, 512],
      [-3, 0, 0, 256], [65536, 0, 0, 512], [2147483647, 2147483647, 32767, -2147483648],
    ]) {
      const f = fixture(); f.node.field188[0] = diameter; f.node.field9218[0] = offset;
      f.raw.sizeChangeCount = 1; f.raw.sizeChanges = [{ ball: 0, delta }]; f.state.field3c = scale;
      const sum = Number(BigInt.asIntN(32, BigInt(diameter) + BigInt(offset) + BigInt(delta)));
      run(f); equal(f.radii[0], clamp(s16(multiplyShift(sum, scale, 9))));
    }
  });
  await test("dynamic sizes: own params used, never owner params", () => {
    const f = fixture(); trap(f.node, "fieldc");
    f.params.field8a0 = 0; f.params.field8a4 = 1;
    run(f); equal(f.radii.slice(0, 2), [13, 18]);
  });
  await test("dynamic sizes: colliding eyes add sequentially with signed short stores", () => {
    const f = fixture(); f.params.field8a0 = 0; f.params.field8a4 = 0;
    f.radii[0] = 32767; f.state.field6c = 1; f.state.field68 = -32768;
    run(f); equal(f.radii[0], 0);
  });
  await test("dynamic sizes: eye source loads before radius and params reload between eyes", () => {
    const f = fixture(), log = []; f.params.field8a0 = 0;
    watch(f.state, "field6c", "offset", log); watch(f.radii, 0, "radius", log);
    const next = { field8a4: 0, field15108: 0 };
    Object.defineProperty(f.radii, 0, { configurable: true,
      get() { log.push("radius"); return 10; },
      set(value) { log.push(`radius=${value}`); f.node.field184 = next; },
    });
    watch(f.state, "field68", "offset2", log);
    run(f); equal(log.slice(0, 6), ["offset", "radius", "radius=13", "offset2", "radius", "radius=8"]);
  });
  await test("dynamic sizes: references see eye mods and pre-clamped previous references", () => {
    const f = fixture(); f.params.field15108 = 1; f.params.field8a0 = 0; f.state.field6c = 100;
    f.node.field188[2] = -50; f.node.field188[3] = -10;
    run(f); equal(f.radii, [64, 20, 60, 50, 777]);
  });
  await test("dynamic sizes: self, forward and backward references are live not snapshotted", () => {
    for (const [refs, expected] of [[[2, 2], [32, 36]], [[3, 2], [42, 46]], [[0, 3], [12, 44]]]) {
      const f = fixture(); f.params.field15108 = 255;
      f.params.field15110 = refs.map(field34 => ({ field34 }));
      run(f); equal(f.radii.slice(2, 4), expected);
    }
  });
  await test("dynamic sizes: negative references skip diameter, scale and destination", () => {
    const f = fixture(); f.params.field15108 = 1;
    f.params.field15110 = [{ field34: -2147483648 }, { field34: -1 }];
    delete f.node.field188; f.state = null; run(f);
    equal(f.radii.slice(2, 4), [30, 40]);
  });
  await test("dynamic sizes: disabled byte gate never rereads added count or rows", () => {
    const f = fixture(); delete f.params.field15110;
    let reads = 0; Object.defineProperty(f.node, "field10c0", { get() {
      if (++reads > 1) throw new Error("unexpected count reread"); return 2;
    } });
    run(f); equal(reads, 1);
  });
  await test("dynamic sizes: enabled gate with nonpositive added count skips rows", () => {
    for (const count of [0, -1, -2147483648]) {
      const f = fixture(); f.params.field15108 = 1; f.node.field10c0 = count;
      delete f.params.field15110; f.state = null; run(f);
    }
  });
  await test("dynamic sizes: reference i32 product, sar8, short addition independent oracle", () => {
    for (const [diameter, scale, source] of [
      [2147483647, 2147483647, 7], [-2147483648, -1, 32767],
      [123456789, 1999999999, -30000], [-3, 128, 10], [8388607, 256, -32768],
    ]) {
      const f = fixture(); f.params.field15108 = 1; f.node.field10c0 = 1;
      f.node.field188[2] = diameter; f.state.field3c = scale; f.radii[0] = source;
      run(f); equal(f.radii[2], clamp(s16(multiplyShift(diameter, scale, 8) + source)));
    }
  });
  await test("dynamic sizes: active count captured once but references reread live base and count", () => {
    const f = fixture(); f.params.field15108 = 1;
    let radius = f.radii[2];
    Object.defineProperty(f.radii, 2, { get() { return radius; }, set(value) {
      radius = value; f.node.field150 = 1; f.node.field10c0 = 1;
    } });
    f.radii[3] = 100; run(f);
    equal(f.radii, [10, 20, 12, 64, 777]);
  });
  await test("dynamic sizes: reference params and scale reload each row", () => {
    const f = fixture(); f.params.field15108 = 1;
    let radius = 30;
    Object.defineProperty(f.radii, 2, { get() { return radius; }, set(value) {
      radius = value; f.state.field3c = 512;
      f.node.field184 = { field15110: [null, { field34: 1 }] };
    } });
    run(f); equal(f.radii[3], 28);
  });
  await test("dynamic sizes: record scalar read/write order and subsequent record live reads", () => {
    const f = fixture(), log = []; f.raw.sizeChangeCount = 2;
    f.raw.sizeChanges = [{ ball: 0, delta: 1 }, { ball: 0, delta: 2 }];
    for (const [object, key, label] of [
      [f.raw.sizeChanges[0], "ball", "ball"], [f.node.field9218, 0, "offset"],
      [f.node.field188, 0, "diameter"], [f.raw.sizeChanges[0], "delta", "delta"],
      [f.state, "field3c", "scale"], [f.params, "field323c", "small"],
    ]) watch(object, key, label, log);
    let radius = 10;
    Object.defineProperty(f.radii, 0, { get() { return radius; }, set(value) {
      log.push(`write=${value}`); radius = value; f.node.field188[0] = 40;
    } });
    run(f); equal(log.slice(0, 8), ["ball", "offset", "diameter", "delta", "scale", "small", "write=10", "diameter=40"]);
    equal(f.radii[0], 21);
  });
  await test("dynamic sizes: shared typed memory preserves record-to-diameter aliasing", () => {
    const f = fixture(), memory = new ArrayBuffer(16);
    f.node.field188 = new Int32Array(memory); f.node.field188.set([20, 40, 2, 4]);
    f.radii = new Int16Array(memory); f.raw.sizeChangeCount = 2;
    f.raw.sizeChanges = [{ ball: 0, delta: 0 }, { ball: 0, delta: 0 }];
    run(f); equal(Array.from(f.radii.slice(0, 4)), [5, 0, 40, 0]);
  });
  await test("dynamic sizes: in-range clamp rereads then short-stores without reclamping", () => {
    const f = fixture(); f.node.field150 = 1; f.node.field10c0 = 0;
    let reads = 0, stored;
    Object.defineProperty(f.radii, 0, { get() { return ++reads === 1 ? 10 : -20; }, set(value) { stored = value; } });
    run(f); equal(reads, 2); equal(stored, -20);
  });
  await test("dynamic sizes: out-of-range clamp reads once, always stores, and ignores tail", () => {
    const f = fixture(), log = []; f.radii.splice(0, 4, -1, 65, 0, 64);
    for (let i = 0; i < 4; i++) watch(f.radii, i, `${i}`, log);
    trap(f.radii, 4); run(f);
    equal(log, ["0", "0=0", "1", "1=64", "2", "2", "2=0", "3", "3", "3=64"]);
  });
  await test("dynamic sizes: missing later record preserves writes and skips eye/clamp", () => {
    const f = fixture(); f.raw.sizeChangeCount = 2; f.raw.sizeChanges = [{ ball: 0, delta: 300 }];
    f.params.field8a0 = 0; throws(() => run(f), "sizeChanges[1]");
    equal(f.radii, [160, 20, 30, 40, 777]);
  });
  await test("dynamic sizes: failed reference preserves eyes and prior un-clamped reference stores", () => {
    const f = fixture(); f.params.field15108 = 1; f.params.field8a0 = 0; f.state.field6c = 100;
    f.params.field15110[1].field34 = 99;
    throws(() => run(f), "radii[99]"); equal(f.radii, [110, 20, 112, 40, 777]);
  });
  await test("dynamic sizes: destination store failure does not trigger cleanup or clamp", () => {
    const f = fixture(); f.params.field8a0 = 0; f.params.field8a4 = 1; f.state.field6c = 100;
    Object.defineProperty(f.radii, 1, { get() { return 20; }, set() { throw new Error("store failure"); } });
    throws(() => run(f), "store failure"); equal(f.radii[0], 110);
  });
  await test("dynamic sizes: short prefix failure preserves preceding clamp stores", () => {
    const f = fixture(); f.radii = [-1, 65];
    throws(() => run(f), "radii[2]"); equal(f.radii, [0, 64]);
  });
  await test("dynamic sizes: reached inputs require scalar widths and array-backed storage", () => {
    const cases = [
      [f => { f.node.field150 = 2147483648; }, "field150"],
      [f => { f.node.field10c0 = 1.5; }, "field10c0"],
      [f => { f.params.field15108 = 256; }, "field15108 byte"],
      [f => { f.params.field8a0 = 0; f.state.field6c = 32768; }, "field6c"],
      [f => { f.radii[0] = 32768; }, "signed-short radius"],
      [f => { f.raw.sizeChangeCount = 1; f.raw.sizeChanges = [{ ball: -1, delta: 0 }]; }, "negative field9218"],
      [f => { f.raw.sizeChangeCount = 1; f.raw.sizeChanges = [{ ball: 0, delta: 32768 }]; }, "size change delta"],
      [f => { f.raw.sizeChangeCount = 1; f.raw.sizeChanges = [{ ball: 0, delta: 0 }]; f.state.field3c = NaN; }, "field3c"],
      [f => { f.radii = new DataView(new ArrayBuffer(10)); }, "radii[0]"],
    ];
    for (const [change, message] of cases) { const f = fixture(); change(f); throws(() => run(f), message); }
  });
  await test("dynamic sizes: callback validation and errors propagate", () => {
    throws(() => createNativeDynamicBallSizes({}, {}).apply("key"), "getRawFrameNode");
    for (const value of [null, [], Promise.resolve({})]) {
      const helper = createNativeDynamicBallSizes({}, { getRawFrameNode() { return value; } });
      throws(() => helper.apply("key"), value instanceof Promise ? "synchronous" : "receiver");
    }
    const helper = createNativeDynamicBallSizes({}, { getRawFrameNode() { throw new Error("world failure"); } });
    throws(() => helper.apply("key"), "world failure");
  });
  await test("dynamic sizes: deterministic 32-bit full pipeline matches independent BigInt model", () => {
    let seed = 0x457010;
    const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return seed; };
    for (let sample = 0; sample < 192; sample++) {
      const f = fixture();
      f.node.field188 = Array.from({ length: 4 }, random);
      f.node.field9218 = Array.from({ length: 4 }, random);
      f.state.field3c = random(); f.state.field6c = s16(random()); f.state.field68 = s16(random());
      f.radii = Array.from({ length: 5 }, () => s16(random()));
      f.params.field323c = sample % 3 - 1; f.params.field8a0 = 0; f.params.field8a4 = sample % 4;
      f.params.field15108 = 1;
      f.params.field15110 = Array.from({ length: 2 }, () => ({ field34: (random() >>> 0) % 4 }));
      f.raw.sizeChangeCount = 2;
      f.raw.sizeChanges = Array.from({ length: 2 }, () => ({ ball: (random() >>> 0) % 4, delta: s16(random()) }));
      const expected = [...f.radii];
      for (const { ball, delta } of f.raw.sizeChanges) {
        const sum = Number(BigInt.asIntN(32, BigInt(f.node.field188[ball]) + BigInt(f.node.field9218[ball]) + BigInt(delta)));
        let value = multiplyShift(sum, f.state.field3c, 9);
        if (f.params.field323c && value <= 0 && sum > 0) value = 1;
        expected[ball] = s16(value);
      }
      expected[0] = s16(expected[0] + f.state.field6c);
      expected[f.params.field8a4] = s16(expected[f.params.field8a4] + f.state.field68);
      for (let i = 0; i < 2; i++) expected[2 + i] =
        s16(multiplyShift(f.node.field188[2 + i], f.state.field3c, 8) + expected[f.params.field15110[i].field34]);
      for (let i = 0; i < 4; i++) expected[i] = clamp(expected[i]);
      run(f); equal(f.radii, expected);
    }
  });
  await test("dynamic sizes: added loop can grow live while final clamp retains original prefix", () => {
    const f = fixture(); f.node.field10c0 = 1; f.params.field15108 = 1;
    let radius = 30;
    Object.defineProperty(f.radii, 2, { get() { return radius; }, set(value) {
      radius = value; f.node.field10c0 = 2;
    } });
    f.node.field188[3] = 100; run(f);
    equal(f.radii, [10, 20, 12, 112, 777]);
  });
  await test("dynamic sizes: reference loads row, base, diameter, scale, source, then stores", () => {
    const f = fixture(), log = []; f.params.field15108 = 1; f.node.field10c0 = 1;
    for (const [object, key, label] of [
      [f.params.field15110[0], "field34", "reference"], [f.node, "field150", "base"],
      [f.node.field188, 2, "diameter"], [f.state, "field3c", "scale"],
      [f.radii, 0, "source"], [f.radii, 2, "target"],
    ]) watch(object, key, label, log);
    run(f); equal(log.slice(0, 7), ["base", "reference", "base", "diameter", "scale", "source", "target=12"]);
  });
  await test("dynamic sizes: base-plus-added destination wraps i32 without extending storage", () => {
    const f = fixture(); f.params.field15108 = 1;
    let reads = 0;
    Object.defineProperty(f.node, "field150", { get() { return ++reads === 1 ? 2 : 2147483647; } });
    f.params.field15110[0].field34 = -1;
    throws(() => run(f), "negative field188 index -2147483648");
    equal(f.radii, [10, 20, 30, 40, 777]);
  });
  await test("dynamic sizes: nonpositive captured active count still performs valid eyes and references", () => {
    const f = fixture(); f.node.field150 = 0; f.node.field10c0 = -1;
    f.params.field8a0 = 4; f.state.field6c = 100;
    run(f); equal(f.radii[4], 877);
  });
}
