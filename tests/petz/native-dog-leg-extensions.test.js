import { createNativeDogLegExtensions } from "/petz/native-dog-leg-extensions.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";

export default async function runNativeDogLegExtensionsTests(test, equal, assert) {
  const check = (value, message = "assertion") => {
    if (assert) assert(Boolean(value), message);
    else equal(Boolean(value), true, message);
  };
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
  };
  const wrap = value => (value << 16) >> 16;
  const mid = (a, b) => Math.trunc((a + b) / 2) || 0;
  const rear = [49, 57, 58, 59, 60, 61, 62];
  const front = [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14,
    52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65];
  const raw = () => ({
    points: Array.from({ length: 66 }, (_, i) => [i * 13 - 412, i % 7 * 53 - 177, 297 - i * 19]),
    rotations: Array.from({ length: 66 }, () => [-128, 0, 127]),
    trailingBytes: Array(66).fill(255),
  });
  function fixture() {
    const actor = {}, node = {}, calls = [], frame = { field544: raw() };
    const world = {
      getRawFrameNode(a, key) {
        check(this === world && a === actor);
        calls.push(key); return node;
      },
    };
    return { actor, node, calls, frame, world, helper: createNativeDogLegExtensions(actor, world) };
  }
  const run = (f, fore = 17, hind = -9) => f.helper.apply("live-node", f.frame, fore, hind);
  // Independent geometry traversal and BigInt signed IMUL/IDIV reference.
  // Mutating triples (not replacing them) preserves point aliases.
  function reference(points, fore, hind) {
    const diff = (a, b) => a.map((v, axis) => wrap(v - b[axis]));
    const middle = (a, b) => a.map((v, axis) => mid(v, b[axis]));
    const move = (id, delta) => {
      for (let axis = 0; axis < 3; axis++) points[id][axis] = wrap(points[id][axis] + delta[axis]);
    };
    const pair = (chains, amount) => {
      const before = middle(points[chains[0][3]], points[chains[1][3]]);
      for (const ids of chains) {
        const deltas = ids.slice(1).map((id, index) => {
          const vector = diff(points[id], points[ids[index]]);
          const size = Math.floor(Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0)));
          const numerator = (size + (index === 0 ? Math.trunc(amount / 5) : amount)) | 0;
          return size === 0 ? vector : vector.map(v =>
            wrap(Number(BigInt.asIntN(32, BigInt(v) * BigInt(numerator)) / BigInt(size))));
        });
        for (let i = 0; i < 3; i++) {
          for (let axis = 0; axis < 3; axis++)
            points[ids[i + 1]][axis] = wrap(points[ids[i]][axis] + deltas[i][axis]);
        }
      }
      return diff(middle(points[chains[0][3]], points[chains[1][3]]), before);
    };
    const back = pair([[36, 24, 40, 43], [12, 0, 16, 19]], hind);
    rear.forEach(ball => move(ball, back));
    const foreDelta = pair([[37, 47, 31, 42], [13, 23, 7, 18]], fore);
    move(48, middle(foreDelta, back));
    front.forEach(ball => move(ball, foreDelta));
    return points;
  }
  function monitor(header, trace) {
    header.points.forEach((row, ball) => {
      for (let axis = 0; axis < 3; axis++) {
        let value = row[axis];
        Object.defineProperty(row, axis, {
          configurable: true,
          get() { trace.push(["r", ball, axis]); return value; },
          set(next) { trace.push(["w", ball, axis]); value = next; },
        });
      }
    });
  }

  await test("dog pose legs: live actor-first API, stable identities, untouched bytes", () => {
    const f = fixture(), header = f.frame.field544, rows = [...header.points];
    const expected = reference(structuredClone(header.points), 17, -9);
    const rotations = header.rotations, bytes = [...header.trailingBytes];
    equal(run(f), undefined); equal(f.calls, ["live-node"]);
    equal(header.points, expected);
    check(header.points.every((row, i) => row === rows[i]));
    check(f.frame.field544 === header && header.rotations === rotations);
    equal(header.trailingBytes, bytes); equal(header.rotations, Array.from({ length: 66 }, () => [-128, 0, 127]));
  });

  for (const [fore, hind] of [[0, 0], [-4, 4], [-19, -27], [2147483647, -2147483648]]) {
    await test(`dog pose legs: signed extension arithmetic ${fore}/${hind}`, () => {
      const f = fixture();
      const expected = reference(structuredClone(f.frame.field544.points), fore, hind);
      run(f, fore, hind); equal(f.frame.field544.points, expected);
    });
  }

  await test("dog pose legs: randomized signed shorts and overflowing signed products", () => {
    let seed = 0x19362026;
    const random = () => seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    for (let iteration = 0; iteration < 80; iteration++) {
      const f = fixture();
      f.frame.field544.points = Array.from({ length: 66 }, () => [wrap(random()), wrap(random()), wrap(random())]);
      const fore = random(), hind = random();
      const expected = reference(structuredClone(f.frame.field544.points), fore, hind);
      run(f, fore, hind); equal(f.frame.field544.points, expected, `iteration ${iteration}`);
    }
  });

  await test("dog pose legs: zero-length vectors skip division but still store", () => {
    const f = fixture(), trace = [];
    f.frame.field544.points = Array.from({ length: 66 }, () => [-32768, 32767, -1]);
    monitor(f.frame.field544, trace);
    run(f, 2147483647, -2147483648);
    equal(trace.filter(event => event[0] === "w").length, 153);
    equal(f.frame.field544.points, Array.from({ length: 66 }, () => [-32768, 32767, -1]));
  });

  await test("dog pose legs: exact native point-read/store and header-reload schedule", () => {
    const f = fixture(), header = f.frame.field544, trace = [], expected = [];
    monitor(header, trace);
    Object.defineProperty(f.frame, "field544", { get() { trace.push(["p"]); return header; } });
    const p = () => expected.push(["p"]);
    const r = (ball, axis) => expected.push(["r", ball, axis]);
    const midpoint = (a, b, initial = false) => {
      for (let axis = 0; axis < 3; axis++) {
        r(initial && axis === 0 ? b : a, axis); r(initial && axis === 0 ? a : b, axis);
      }
    };
    const reads = list => list.forEach(([ball, axis]) => r(ball, axis));
    const store = (to, from) => {
      for (let axis = 0; axis < 3; axis++) { r(from, axis); expected.push(["w", to, axis]); }
    };
    const stores = (ids, initial = false) => {
      for (let i = 0; i < 3; i++) { if (i > 0 || initial) p(); store(ids[i + 1], ids[i]); }
    };
    const difference = (a, b) => midpoint(a, b);
    const translate = ball => {
      for (let axis = 0; axis < 3; axis++) { p(); r(ball, axis); expected.push(["w", ball, axis]); }
    };
    p(); midpoint(43, 19, true);
    reads([[24, 2], [36, 2], [24, 0], [24, 1], [43, 0], [40, 0], [24, 0],
      [43, 1], [36, 0], [36, 1], [40, 1], [24, 1], [40, 0], [40, 1],
      [40, 2], [24, 2], [43, 2], [40, 2]]);
    stores([36, 24, 40, 43]);
    p(); reads([[0, 2], [0, 0], [12, 2], [12, 0], [0, 1], [16, 0], [16, 1],
      [0, 1], [12, 1], [19, 0], [16, 2], [0, 2], [0, 0], [19, 1],
      [16, 1], [19, 2], [16, 2], [16, 0]]);
    stores([12, 0, 16, 19]);
    p(); midpoint(43, 19); rear.forEach(translate);
    p(); midpoint(42, 18); difference(47, 37); difference(31, 47); difference(42, 31);
    stores([37, 47, 31, 42]);
    for (const [a, b] of [[23, 13], [7, 23], [18, 7]]) { p(); difference(a, b); }
    stores([13, 23, 7, 18], true);
    p(); midpoint(42, 18); translate(48); front.forEach(translate);
    run(f, 0, 0); equal(trace, expected);
    equal(trace.filter(event => event[0] === "p").length, 134);
  });

  await test("dog pose legs: field544 replacement between chains retains the first store capture", () => {
    const f = fixture(), original = f.frame.field544, replacement = raw(), expected = [];
    let reads = 0;
    Object.defineProperty(f.frame, "field544", { get() { return ++reads === 1 ? original : replacement; } });
    let x = original.points[24][0];
    Object.defineProperty(original.points[24], 0, {
      get() { return x; }, set(value) { x = value; expected.push(value); },
    });
    run(f, 0, 20);
    equal(expected.length, 1); equal(reads, 134);
    check(original.points[24][0] !== raw().points[24][0]);
    equal(original.points[40], raw().points[40]);
    check(replacement.points[40][0] !== raw().points[40][0]);
  });

  await test("dog pose legs: per-axis translation rereads the header but RMW retains its pointer", () => {
    const f = fixture(), original = f.frame.field544, replacement = raw();
    let reads = 0;
    Object.defineProperty(f.frame, "field544", { get() {
      reads++; return reads === 9 ? replacement : original;
    } });
    const traceA = [], traceB = [];
    monitor(original, traceA); monitor(replacement, traceB);
    run(f);
    equal(traceB, [["r", 49, 1], ["w", 49, 1]]);
    check(!traceA.some(event => event[0] === "w" && event[1] === 49 && event[2] === 1));
  });

  await test("dog pose legs: aliased chain/body triples preserve sequential stores", () => {
    for (const aliases of [[[24, 36], [40, 43], [48, 65]], [[47, 31], [13, 7], [49, 37]]]) {
      const f = fixture(), points = f.frame.field544.points;
      for (const [a, b] of aliases) points[a] = points[b];
      const expected = reference(structuredClone(points), 39, -42);
      run(f, 39, -42); equal(points, expected);
      aliases.forEach(([a, b]) => check(points[a] === points[b]));
    }
  });

  await test("dog pose legs: repeated ball 65 receives two ordered translations", () => {
    const f = fixture(), trace = [], original = [...f.frame.field544.points[65]];
    const expected = reference(structuredClone(f.frame.field544.points), 34, 0);
    monitor(f.frame.field544, trace); run(f, 34, 0);
    equal(trace.filter(event => event[0] === "w" && event[1] === 65),
      [0, 1, 2, 0, 1, 2].map(axis => ["w", 65, axis]));
    equal(f.frame.field544.points[65], expected[65]);
    check(expected[65].some((v, axis) => v !== original[axis]));
  });

  await test("dog pose legs: no receiver fields, rotations, tails or unused points required", () => {
    const f = fixture();
    // Promise detection is the sole adapter read; it is not a native field.
    f.world.getRawFrameNode = () => new Proxy({}, { get(target, key) {
      if (key === "then") return undefined;
      throw new Error("receiver field");
    } });
    delete f.frame.field544.rotations; delete f.frame.field544.trailingBytes;
    for (const ball of [9, 10, 11, 21, 22, 33, 34, 35, 45, 46]) delete f.frame.field544.points[ball];
    run(f);
  });

  await test("dog pose legs: reached failures retain prior coordinate stores and skip later data", () => {
    const f = fixture(), header = f.frame.field544;
    const before = structuredClone(header.points);
    delete header.points[57];
    throws(() => run(f), "coordinate");
    check(header.points[24].some((v, axis) => v !== before[24][axis]));
    check(header.points[49].some((v, axis) => v !== before[49][axis]));
    equal(header.points[47], before[47]);
  });

  await test("dog pose legs: destination old value is not read and missing later axis keeps X write", () => {
    const f = fixture(), header = f.frame.field544;
    let pointerReads = 0, stored;
    Object.defineProperty(f.frame, "field544", { get() {
      if (++pointerReads === 2) {
        header.points[40] = [0];
        Object.defineProperty(header.points[40], 0, {
          get() { throw new Error("old destination read"); }, set(value) { stored = value; },
        });
      }
      return header;
    } });
    throws(() => run(f), "coordinate[1]");
    check(Number.isInteger(stored));
    equal(pointerReads, 2);
  });

  await test("dog pose legs: typed rows and lazy malformed observations", () => {
    const f = fixture();
    f.frame.field544.points = f.frame.field544.points.map(row => Int16Array.from(row));
    run(f);
    const bad = fixture(); bad.frame.field544.points[24][2] = 32768;
    throws(() => run(bad, 0, 0), "signed-short coordinate");
    const untouched = fixture(); delete untouched.frame.field544.points[19];
    throws(() => run(untouched), "coordinate");
  });

  await test("dog pose legs: explicit signed operands and synchronous live receiver required", () => {
    for (const [fore, hind] of [[undefined, 0], [0, 2147483648], [1.5, 0]]) {
      const f = fixture();
      throws(() => f.helper.apply("live-node", f.frame, fore, hind), "extension");
    }
    const f = fixture(); f.world.getRawFrameNode = () => Promise.resolve({});
    throws(() => run(f), "synchronous getRawFrameNode");
    delete f.world.getRawFrameNode;
    throws(() => run(f), "getRawFrameNode");
  });

  await test("dog pose legs: all original DOG animation-0 frames across six signed extension pairs", async () => {
    const read = async url => {
      const response = await fetch(url);
      check(response.ok, `${url}: HTTP ${response.status}`);
      return response.json();
    };
    const catalog = await read("/api/catalog");
    const breeds = catalog.breeds.filter(breed => breed.species === "dog");
    check(breeds.length > 0, "Original DOG breeds required");
    const pairs = [[0, 0], [15, 25], [-17, -9], [31, -22], [-28, 19], [1, -4]];
    for (const breed of breeds) {
      const group = await read(`/api/raw-frames/${breed.id}?animation=0`);
      equal(group.species, "dog"); equal(group.animation, 0);
      check(group.frameOffsets.length > 0, `${breed.name}: animation-0 frames required`);
      const bytes = Uint8Array.from(atob(group.encoded), char => char.charCodeAt(0));
      const originalBytes = bytes.slice();
      for (const offset of group.frameOffsets) {
        const source = decodeRawBallFrame(bytes, offset, group.ballCount);
        const originalSource = structuredClone(source);
        for (const [fore, hind] of pairs) {
          const f = fixture(), copied = structuredClone(source);
          f.frame.field544 = copied;
          const points = copied.points, rows = [...points];
          const rotations = copied.rotations, rotationRows = [...rotations], tails = copied.trailingBytes;
          const expected = reference(structuredClone(source.points), fore, hind);
          const label = `${breed.name}, offset ${offset}, fore ${fore}, hind ${hind}`;
          equal(run(f, fore, hind), undefined, label);
          equal(copied, { ...originalSource, points: expected }, label);
          equal(source, originalSource, `${label}: decoded source preserved`);
          check(f.frame.field544 === copied && copied.points === points &&
            points.every((row, index) => row === rows[index]), `${label}: live geometry identity`);
          check(copied.rotations === rotations &&
            rotations.every((row, index) => row === rotationRows[index]) &&
            copied.trailingBytes === tails, `${label}: packed-byte storage identity`);
          check(points.every((row, index) => row !== source.points[index]), `${label}: detached source geometry`);
        }
      }
      equal(bytes, originalBytes, `${breed.name}: original encoded frame bytes preserved`);
    }
  });
}
