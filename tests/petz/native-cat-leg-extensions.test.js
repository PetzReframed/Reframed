import { createNativeCatLegExtensions } from "/petz/native-cat-leg-extensions.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";

export default async function runNativeCatLegExtensionsTests(test, equal, assert) {
  const check = assert || ((value, message) => equal(Boolean(value), true, message));
  const short = value => (value << 16) >> 16;
  const clone = points => points.map(point => [...point]);
  const rear = [3, 43, 44, 45, 46, 47, 48];
  const front = [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30,
    55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65];
  const chains = [[42, 1, 33, 26], [41, 0, 32, 25], [42, 64, 13, 39], [41, 63, 12, 38]];
  const raw = () => ({
    points: Array.from({ length: 67 }, (_, ball) => [ball * 17 - 400, ball % 9 * 37 - 127, ball * 11 - 213]),
    rotations: Array.from({ length: 67 }, () => [-128, 127, 0]),
    trailingBytes: Array.from({ length: 67 }, (_, i) => i * 3),
  });
  function fixture() {
    const actor = {}, node = {}, calls = [], frame = { field544: raw(), field0: 99 };
    const world = {
      getRawFrameNode(a, key) {
        check(a === actor && this === world, "actor-first callback and world receiver");
        calls.push(key); return node;
      },
    };
    return { actor, node, calls, frame, world, helper: createNativeCatLegExtensions(actor, world) };
  }
  const apply = (f, fore = 15, hind = -9) => f.helper.apply("cat", f.frame, fore, hind);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected failure: ${text}`);
    check(error.message.includes(text), error.message);
  };
  const monitor = (points, trace) => points.forEach((point, ball) => {
    for (let axis = 0; axis < 3; axis++) {
      let value = point[axis];
      Object.defineProperty(point, axis, {
        configurable: true,
        get() { trace.push(["r", ball, axis]); return value; },
        set(next) { trace.push(["w", ball, axis]); value = next; },
      });
    }
  });
  // Independent geometric oracle: integer square root and BigInt IMUL/IDIV,
  // deliberately not the implementation's native load scheduling.
  function reference(input, fore, hind) {
    const points = clone(input);
    const middle = (a, b) => a.map((v, i) => Number((BigInt(v) + BigInt(b[i])) / 2n));
    const diff = (a, b) => a.map((v, i) => short(v - b[i]));
    const isqrt = n => {
      let lo = 0n, hi = 56756n;
      while (lo + 1n < hi) {
        const mid = (lo + hi) / 2n;
        if (mid * mid <= n) lo = mid; else hi = mid;
      }
      return lo;
    };
    const move = (balls, delta) => balls.forEach(ball => {
      points[ball] = points[ball].map((v, i) => short(v + delta[i]));
    });
    const pair = (ids, amount) => {
      const before = middle(points[ids[0][3]], points[ids[1][3]]);
      for (const chain of ids) {
        const vectors = chain.slice(1).map((ball, i) => diff(points[ball], points[chain[i]]));
        vectors.forEach((vector, i) => {
          const size = isqrt(vector.reduce((sum, v) => sum + BigInt(v) ** 2n, 0n));
          if (size === 0n) return;
          const numerator = BigInt.asIntN(32, size + (i === 0 ? BigInt(amount) / 5n : BigInt(amount)));
          vectors[i] = vector.map(v => Number(BigInt.asIntN(16,
            BigInt.asIntN(32, BigInt(v) * numerator) / size)));
        });
        vectors.forEach((vector, i) => {
          points[chain[i + 1]] = points[chain[i]].map((v, axis) => short(v + vector[axis]));
        });
      }
      return diff(middle(points[ids[0][3]], points[ids[1][3]]), before);
    };
    const hindDelta = pair(chains.slice(0, 2), hind);
    move(rear, hindDelta);
    const foreDelta = pair(chains.slice(2), fore);
    move([2], middle(foreDelta, hindDelta)); move(front, foreDelta);
    return points;
  }

  await test("cat legs: full geometry, actor-first API and live identities", () => {
    const f = fixture(), header = f.frame.field544, points = header.points, rows = [...points];
    const rotations = header.rotations, tails = header.trailingBytes, before = clone(points);
    equal(apply(f), undefined);
    equal(points, reference(before, 15, -9));
    check(header === f.frame.field544 && points === header.points && rows.every((row, i) => row === points[i]));
    check(rotations === header.rotations && tails === header.trailingBytes);
    equal(rotations, Array.from({ length: 67 }, () => [-128, 127, 0]));
    equal(tails, Array.from({ length: 67 }, (_, i) => i * 3));
    equal(f.calls, ["cat"]); equal(f.frame.field0, 99); equal(f.node, {});
    equal(points[66], before[66]);
  });

  for (const [fore, hind] of [[0, 0], [-1, -4], [-6, 6], [31, -37], [32767, -32768],
    [0x7fffffff, -0x80000000], [-0x80000000, 0x7fffffff], [0x40000000, -0x40000000]]) {
    await test(`cat legs: exact signed arithmetic (${fore}, ${hind})`, () => {
      const f = fixture();
      f.frame.field544.points = Array.from({ length: 67 }, (_, i) =>
        [short(i * 7131 + 32767), short(i * 191 + 32768), short(i * 5139 - 32001)]);
      const expected = reference(f.frame.field544.points, fore, hind);
      apply(f, fore, hind); equal(f.frame.field544.points, expected);
    });
  }

  await test("cat legs: 64 deterministic full-short differential poses", () => {
    let seed = 0x51fa023;
    const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) | 0);
    for (let sample = 0; sample < 64; sample++) {
      const f = fixture(), fore = next(), hind = next();
      f.frame.field544.points = Array.from({ length: 67 }, () => [short(next()), short(next()), short(next())]);
      const expected = reference(f.frame.field544.points, fore, hind);
      apply(f, fore, hind); equal(f.frame.field544.points, expected, `pose ${sample}`);
    }
  });

  await test("cat legs: all zero-length gates still reconstruct and translate", () => {
    const f = fixture(), trace = [];
    f.frame.field544.points = Array.from({ length: 67 }, () => [-32768, 32767, -1]);
    monitor(f.frame.field544.points, trace);
    apply(f, 0x7fffffff, -0x80000000);
    equal(trace.filter(item => item[0] === "w").length, 147);
    equal(f.frame.field544.points, Array.from({ length: 67 }, () => [-32768, 32767, -1]));
  });

  await test("cat legs: each isolated zero-length segment", () => {
    for (const chain of chains) for (let segment = 0; segment < 3; segment++) {
      const f = fixture();
      f.frame.field544.points[chain[segment + 1]] = [...f.frame.field544.points[chain[segment]]];
      const expected = reference(f.frame.field544.points, -14, 17);
      apply(f, -14, 17); equal(f.frame.field544.points, expected);
    }
  });

  await test("cat legs: native read/store schedule and 129 field544 loads", () => {
    const f = fixture(), header = f.frame.field544, trace = [], expected = [];
    let loads = 0;
    Object.defineProperty(f.frame, "field544", { get() { loads++; return header; } });
    monitor(header.points, trace);
    const reads = entries => entries.forEach(([ball, axis]) => expected.push(["r", ball, axis]));
    const mid = (a, b) => reads([0, 1, 2].flatMap(axis => [[a, axis], [b, axis]]));
    const diff = (a, b) => mid(a, b);
    const reconstruct = ids => {
      for (let i = 0; i < 3; i++) for (let axis = 0; axis < 3; axis++) {
        expected.push(["r", ids[i], axis], ["w", ids[i + 1], axis]);
      }
    };
    const translate = ids => ids.forEach(ball => {
      for (let axis = 0; axis < 3; axis++) expected.push(["r", ball, axis], ["w", ball, axis]);
    });
    reads([[25, 0], [26, 0], [26, 1], [25, 1], [26, 2], [25, 2]]);
    reads([[1, 2], [42, 2], [1, 0], [1, 1], [26, 0], [33, 0], [1, 0], [26, 1],
      [42, 0], [42, 1], [33, 1], [1, 1], [33, 0], [33, 1], [33, 2], [1, 2], [26, 2], [33, 2]]);
    reconstruct(chains[0]);
    reads([[0, 2], [0, 0], [41, 2], [41, 0], [0, 1], [32, 0], [32, 1], [0, 1],
      [41, 1], [25, 0], [32, 2], [0, 2], [0, 0], [25, 1], [32, 1], [25, 2], [32, 2], [32, 0]]);
    reconstruct(chains[1]); mid(26, 25); translate(rear); mid(39, 38);
    for (const chain of chains.slice(2)) {
      for (let i = 0; i < 3; i++) diff(chain[i + 1], chain[i]);
      reconstruct(chain);
    }
    mid(39, 38); translate([2]); translate(front);
    apply(f, 0, 0);
    equal(trace, expected); equal(loads, 129);
    equal(trace.filter(item => item[0] === "w").length, 147);
    equal(trace.filter(item => item[0] === "r").length, 243);
  });

  await test("cat legs: point 65 receives the fore delta twice", () => {
    const f = fixture(), before = clone(f.frame.field544.points);
    apply(f, 100, 0);
    const points = f.frame.field544.points;
    const delta = points[10].map((v, i) => short(v - before[10][i]));
    check(delta.some(v => v !== 0));
    equal(points[65], before[65].map((v, i) => short(v + 2 * delta[i])));
  });

  await test("cat legs: typed short rows, no metadata or receiver fields required", () => {
    const f = fixture(), before = clone(f.frame.field544.points);
    f.frame.field544 = { points: before.map(row => Int16Array.from(row)) };
    // Only the adapter's synchronous-result check observes `then`.
    f.world.getRawFrameNode = () => new Proxy({}, { get(target, key) {
      if (key === "then") return undefined;
      throw new Error("receiver field read");
    } });
    apply(f); equal(clone(f.frame.field544.points), reference(before, 15, -9));
  });

  await test("cat legs: field544 changes between triples, not within reconstruction", () => {
    const f = fixture(), first = f.frame.field544, second = raw(), before = clone(first.points);
    let x = first.points[1][0];
    Object.defineProperty(first.points[1], 0, {
      get() { return x; },
      set(value) { x = value; f.frame.field544 = second; },
    });
    apply(f);
    const expected = reference(before, 15, -9);
    equal(first.points[1], expected[1]);
    equal(first.points[33], before[33]); equal(first.points[26], before[26]);
    check(second.points[33].some((v, i) => v !== before[33][i]));
    check(f.frame.field544 === second);
  });

  await test("cat legs: translation recaptures pointer for every axis", () => {
    const f = fixture(), first = f.frame.field544, second = raw(), before = clone(first.points);
    const expected = reference(before, 15, -9), delta = expected[3].map((v, i) => short(v - before[3][i]));
    let x = first.points[3][0];
    Object.defineProperty(first.points[3], 0, {
      get() { return x; },
      set(value) { x = value; f.frame.field544 = second; },
    });
    apply(f);
    equal(first.points[3], [expected[3][0], before[3][1], before[3][2]]);
    equal(second.points[3], [before[3][0], short(before[3][1] + delta[1]), short(before[3][2] + delta[2])]);
  });

  await test("cat legs: helper source reads interleave with aliasing stores", () => {
    const f = fixture(), header = f.frame.field544, before = clone(header.points);
    let anchorY = header.points[42][1];
    const point = header.points[64], x = point[0];
    let storedX = x;
    Object.defineProperty(point, 0, {
      get() { return storedX; },
      set(value) { storedX = value; anchorY = 30000; },
    });
    Object.defineProperty(header.points[42], 1, { get() { return anchorY; } });
    apply(f);
    const expected = reference(before, 15, -9);
    const deltaY = short(expected[64][1] - before[42][1]);
    equal(point[1], short(30000 + deltaY));
  });

  await test("cat legs: shared translated rows accumulate, not replaced or deduplicated", () => {
    const f = fixture(), header = f.frame.field544;
    header.points[11] = header.points[10];
    const before = clone(header.points), expected = reference(before, 15, -9);
    const delta = expected[10].map((v, axis) => short(v - before[10][axis]));
    apply(f);
    check(header.points[10] === header.points[11]);
    equal(header.points[10], before[10].map((v, axis) => short(v + 2 * delta[axis])));
  });

  await test("cat legs: missing later point fails lazily after hind writes", () => {
    const f = fixture(), header = f.frame.field544, before = clone(header.points);
    delete header.points[3];
    throws(() => apply(f), "coordinate");
    const expected = reference(before, 15, -9);
    for (const ball of [1, 33, 26, 0, 32, 25]) equal(header.points[ball], expected[ball]);
    equal(header.points[43], before[43]); equal(header.points[64], before[64]);
  });

  await test("cat legs: failing store leaves prior axes intact without rollback", () => {
    const f = fixture(), header = f.frame.field544, before = clone(header.points);
    const expected = reference(before, 15, -9);
    Object.defineProperty(header.points[1], 1, {
      get() { return before[1][1]; },
      set() { throw new Error("blocked y"); },
    });
    throws(() => apply(f), "blocked y");
    equal(header.points[1], [expected[1][0], before[1][1], before[1][2]]);
    equal(header.points[33], before[33]);
  });

  await test("cat legs: signed inputs and coordinates reject only reached malformed observations", () => {
    for (const [fore, hind, text] of [[0, undefined, "hind"], [0, 0x80000000, "hind"],
      [0, -0x80000001, "hind"], [0.5, 0, "fore"], [NaN, 0, "fore"]]) {
      const f = fixture();
      Object.defineProperty(f.frame, "field544", { get() { throw new Error("premature frame"); } });
      throws(() => f.helper.apply("cat", f.frame, fore, hind), text); equal(f.calls, ["cat"]);
    }
    const f = fixture(); f.frame.field544.points[25][0] = 32768;
    throws(() => apply(f), "signed-short");
  });

  await test("cat legs: no zero-amount early return or eager unrelated point reads", () => {
    const f = fixture();
    delete f.frame.field544.points[66]; delete f.frame.field544.rotations; delete f.frame.field544.trailingBytes;
    apply(f, 0, 0);
    delete f.frame.field544.points[65];
    throws(() => apply(f, 0, 0), "coordinate");
  });

  await test("cat legs: missing or asynchronous world observation is unsupported", () => {
    const f = fixture();
    delete f.world.getRawFrameNode; throws(() => apply(f), "getRawFrameNode");
    f.world.getRawFrameNode = () => Promise.resolve({});
    throws(() => apply(f), "synchronous getRawFrameNode");
    f.world.getRawFrameNode = () => null; throws(() => apply(f), "live receiver");
  });

  await test("cat legs: original CAT0 every frame across six signed extension profiles", async () => {
    const catalogResponse = await fetch("/api/catalog");
    check(catalogResponse.ok, "Original catalog available");
    const catalog = await catalogResponse.json(), breed = catalog.breeds.find(value => value.species === "cat");
    check(breed, "Original cat breed available");
    const response = await fetch(`/api/raw-frames/${breed.id}?animation=0`);
    check(response.ok, "Original CAT animation 0 available");
    const source = await response.json();
    equal(source.species, "cat"); equal(source.animation, 0);
    equal(source.ballCount, 67); equal(source.frameOffsets.length, 21);
    equal(source.sha256, "de3803529434fa4e054fd3934ffda0bbb8a1da6bd5ef21d9bd029878449bdec1");
    const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0));
    const originalBytes = Array.from(bytes);
    const profiles = [[0, 0], [15, -9], [-14, 17], [31, 37], [-31, -37], [32767, -32768]];
    let cases = 0;
    for (const offset of source.frameOffsets) {
      const decoded = decodeRawBallFrame(bytes, offset, source.ballCount), before = JSON.stringify(decoded);
      for (const [fore, hind] of profiles) {
        const f = fixture(), header = { ...decoded, points: clone(decoded.points),
          rotations: clone(decoded.rotations), trailingBytes: [...decoded.trailingBytes] };
        f.frame.field544 = header;
        const points = header.points, rows = [...points], rotations = header.rotations, tails = header.trailingBytes;
        const expected = reference(decoded.points, fore, hind);
        apply(f, fore, hind);
        equal(points, expected, `CAT0 offset ${offset}, fore ${fore}, hind ${hind}`);
        check(header === f.frame.field544 && header.points === points && rows.every((row, i) => row === points[i]));
        check(header.rotations === rotations && header.trailingBytes === tails);
        equal(rotations, decoded.rotations); equal(tails, decoded.trailingBytes);
        for (const key of ["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc"]) {
          equal(header[key], decoded[key]);
        }
        equal(JSON.stringify(decoded), before, "Original decoded frame preserved");
        cases++;
      }
    }
    equal(cases, 126);
    equal(Array.from(bytes), originalBytes, "Original encoded frame bytes preserved");
    equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      value => value.toString(16).padStart(2, "0")).join(""), source.sha256);
  });
}
