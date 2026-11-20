import { createNativeStackRand } from "/petz/native-stack-rand.js";

export default async function(test, equal, assert) {
  const RAND = 0x4000002f, MIN = -2147483648, MAX = 2147483647;
  const fixture = (words = [RAND, 10, 12], field98 = 0) => ({
    words, field84: -1, field90: words.length, field94: words.length,
    field98, savedPositions: [71], keep: 99,
  });
  function source(samples) {
    let calls = 0;
    const nextRandom = () => {
      if (calls >= samples.length) throw new Error("RNG draw budget exhausted");
      return samples[calls++];
    };
    return { nextRandom, calls: () => calls };
  }
  function throws(work, part) {
    let failure;
    try { work(); } catch (error) { failure = error; }
    assert(failure instanceof Error, `Expected ${part}`);
    assert(failure.message.includes(part), failure.message);
  }
  await test("stack rand: complete signed-span branches, wraparound and exact one-draw budget", () => {
    const cases = [
      [10, 12, 0, 10], [10, 12, 3, 10], [10, 12, 4, 11],
      [10, 12, 8, 12], [10, 12, 12, 10], [10, 12, 32767, 11],
      [7, 7, 32767, 7], [7, 6, 32767, 7], [7, 5, 32767, 5],
      [7, 4, 32767, 5], [-10, -8, 8, -8], [-8, -10, 8, -10],
      [0, MAX - 1, 32767, 8191], [0, MAX, 4, MIN],
      [MIN, -1, 4, 0], [MIN, 0, 32767, 8191],
      [MIN, MAX, 32767, MIN], [MAX, MIN, 32767, MIN],
      [MAX, MAX - 2, 4, MAX - 2], [MIN + 2, MIN, 4, MIN],
    ];
    for (const [low, high, sample, expected] of cases) {
      const stack = fixture([RAND, low, high]);
      const rng = source([sample]);
      equal(createNativeStackRand(rng.nextRandom)(stack), expected);
      equal(stack.field98, 3);
      equal(rng.calls(), 1);
    }
  });
  await test("stack rand: all raw RNG thresholds agree with signed x86 arithmetic", () => {
    const bounds = [[10, 12], [7, 5], [7, 6], [MIN, MAX], [0, MAX], [MAX, MIN]];
    for (const [low, high] of bounds) {
      let raw = 0, draws = 0;
      const resolve = createNativeStackRand(() => { draws++; return raw; });
      const stack = fixture([RAND, low, high]);
      const span = BigInt.asIntN(32, BigInt(high) - BigInt(low) + 1n);
      const divisor = span < 0n ? span : span < 1n ? 1n : span;
      for (raw = 0; raw <= 32767; raw++) {
        stack.field98 = 0;
        const expected = Number(BigInt.asIntN(32,
          BigInt(span < 0n ? high : low) + (BigInt(raw) >> 2n) % divisor));
        equal(resolve(stack), expected);
        equal(stack.field98, 3);
      }
      equal(draws, 32768);
    }
  });
  await test("stack rand: live reads and three native cursor writes precede the draw", () => {
    const events = [];
    const raw = fixture([null, RAND, -6, -4, NaN], 1);
    const snapshot = { ...raw, words: raw.words, savedPositions: raw.savedPositions };
    const stack = new Proxy(raw, {
      set(target, key, value) { events.push([key, value]); target[key] = value; return true; },
    });
    stack.words = new Proxy(raw.words, {
      get(target, key) {
        if (key === "2" || key === "3") events.push(["read", Number(key), stack.field98]);
        return target[key];
      },
    });
    events.length = 0;
    const result = createNativeStackRand(() => { events.push(["draw", stack.field98]); return 8; })(stack);
    equal(result, -4);
    equal(events, [["field98", 2], ["read", 2, 2], ["field98", 3],
      ["read", 3, 3], ["field98", 4], ["draw", 4]]);
    equal({ ...raw, field98: snapshot.field98 }, snapshot);
    assert(raw.savedPositions === snapshot.savedPositions);
  });
  await test("stack rand: opcode is not read, bounds are literals, logical ends are not consulted", () => {
    const words = [undefined, RAND, RAND, { invalid: true }];
    const stack = fixture(words);
    stack.field84 = NaN;
    stack.field90 = 0;
    stack.field94 = -1;
    stack.savedPositions = null;
    const before = { ...stack };
    equal(createNativeStackRand(() => 32767)(stack), RAND);
    equal({ ...stack, field98: 0 }, before);
    assert(stack.words === words);
    const beforeZero = fixture([4, 5], -1);
    equal(createNativeStackRand(() => 4)(beforeZero), 5);
    equal(beforeZero.field98, 2);
  });
  await test("stack rand: each invocation reads the current stack and shared RNG without caching", () => {
    const stack = fixture([RAND, 10, 12, RAND, 100, 102]);
    const rng = source([4, 8]);
    const resolve = createNativeStackRand(rng.nextRandom);
    equal(resolve(stack), 11);
    stack.words[4] = 200;
    stack.words[5] = 202;
    equal(resolve(stack), 202);
    equal(stack.field98, 6);
    equal(rng.calls(), 2);
  });
  await test("stack rand: invalid reached bounds fail at the native cursor, before RNG", () => {
    for (const invalid of [undefined, null, NaN, Infinity, 1.5, MIN - 1, MAX + 1, "3", {}, [1]]) {
      for (const index of [1, 2]) {
        const stack = fixture();
        stack.words[index] = invalid;
        const rng = source([]);
        throws(() => createNativeStackRand(rng.nextRandom)(stack), "signed32");
        equal(stack.field98, index);
        equal(rng.calls(), 0);
      }
    }
    for (const [words, cursor, expected] of [
      [[], 0, 1], [[RAND], 0, 1], [[RAND, 1], 0, 2],
      [[RAND, 1, 2], -2, -1], [[RAND, 1, 2], MAX, MIN],
    ]) {
      const stack = fixture(words, cursor);
      const rng = source([]);
      throws(() => createNativeStackRand(rng.nextRandom)(stack), "bounds");
      equal(stack.field98, expected);
      equal(rng.calls(), 0);
    }
  });
  await test("stack rand: requires explicit provider, valid stack and signed cursor", () => {
    for (const provider of [undefined, null, 1, {}]) {
      throws(() => createNativeStackRand(provider), "explicit");
    }
    const resolve = createNativeStackRand(() => { throw new Error("unexpected RNG"); });
    for (const stack of [null, undefined, 1, []]) throws(() => resolve(stack), "stack record");
    for (const cursor of [undefined, null, NaN, 0.5, MIN - 1, MAX + 1]) {
      const stack = fixture();
      stack.field98 = cursor;
      throws(() => resolve(stack), "stack.field98");
      assert(Object.is(stack.field98, cursor));
    }
    const stack = fixture();
    stack.words = null;
    throws(() => resolve(stack), "stack.words");
    equal(stack.field98, 1);
  });
  await test("stack rand: RNG validation and budget faults propagate after all cursor writes", () => {
    for (const sample of [-1, 32768, NaN, Infinity, 0.5, undefined, null, "1", Promise.resolve(1)]) {
      const stack = fixture();
      const rng = source([sample]);
      throws(() => createNativeStackRand(rng.nextRandom)(stack), "MSVCRT");
      equal(stack.field98, 3);
      equal(rng.calls(), 1);
    }
    const stack = fixture();
    throws(() => createNativeStackRand(source([]).nextRandom)(stack), "budget");
    equal(stack.field98, 3);
    const fault = new Error("provider fault");
    let caught;
    stack.field98 = 0;
    try { createNativeStackRand(() => { throw fault; })(stack); } catch (error) { caught = error; }
    assert(caught === fault);
    equal(stack.field98, 3);
  });
}
