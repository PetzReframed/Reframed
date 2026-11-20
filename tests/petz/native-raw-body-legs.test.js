import { createNativeRawBodyLegs } from "/petz/native-raw-body-legs.js";

export default async function runNativeRawBodyLegsTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
    return error;
  };
  const wrap = value => (value << 16) >> 16;
  const rules = {
    cat: {
      from: 6, to: 3, belly: 2,
      body: [3, 43, 44, 45, 46, 47, 48, 26, 25, 33, 32, 1, 0, 42, 41, 52, 53, 54, 49, 50, 51, 34, 35],
      back: [[42, 1, 33, 26], [41, 0, 32, 25]],
      front: [[42, 64, 13, 39], [41, 63, 12, 38]],
      rear: [3, 43, 44, 45, 46, 47, 48],
      fore: [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30, 55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65],
    },
    dog: {
      from: 50, to: 49, belly: 48,
      body: [49, 57, 58, 59, 60, 61, 62, 0, 24, 12, 36, 19, 43, 20, 21, 22, 44, 45, 46, 40, 16],
      back: [[36, 24, 40, 43], [12, 0, 16, 19]],
      front: [[37, 47, 31, 42], [13, 23, 7, 18]],
      rear: [49, 57, 58, 59, 60, 61, 62],
      fore: [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14, 52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65],
    },
  };
  const raw = () => ({
    points: Array.from({ length: 67 }, (_, ball) => [ball * 17 - 400, ball % 9 * 37 - 127, ball * 11 - 213]),
    rotations: Array.from({ length: 67 }, () => [-128, 127, 0]), fieldc: 123,
  });
  const clonePoints = points => points.map(point => [...point]);
  function fixture() {
    const actor = {}, calls = [], locked = {};
    const node = { field164: "root", fieldc: { field184: {} }, field144: [9999] };
    const header = { fieldae: [1], field496: ["group"], fieldc66: [14] };
    const frames = new Map([[14, raw()]]);
    const world = {
      getRawFrameNode(a, key) {
        check(a === actor && this === world); calls.push(["node", key]); return node;
      },
      getRawModificationHeader(a, key) {
        check(a === actor && this === world); calls.push(["header", key]); return header;
      },
      lockRawFrameMemory(a, key, first, second) {
        check(a === actor && this === world); calls.push(["lock", key, first, second]); return locked;
      },
      getRawFramePointer(a, group, offset) {
        check(a === actor && this === world && group === locked);
        calls.push(["frame", offset]); return frames.get(offset);
      },
      unlockRawFrameMemory(a, key) {
        check(a === actor && this === world); calls.push(["unlock", key]);
      },
    };
    return { actor, calls, node, header, frames, world, frame: frames.get(14),
      helper: createNativeRawBodyLegs(actor, world) };
  }
  const run = (f, method, species, a = 15, b = -9, group = 0) => f.helper[method]("node-key", group, species, a, b);
  const prefix = [["node", "node-key"], ["header", "root"], ["lock", "group", false, false]];
  const noUnlock = f => check(!f.calls.some(call => call[0] === "unlock"));

  // Independent BigInt IMUL/IDIV reference, with an intentionally simple
  // geometry traversal rather than the implementation's x86 load schedule.
  const muldiv = (a, b, denominator) =>
    wrap(Number(BigInt.asIntN(32, BigInt(a) * BigInt(b)) / BigInt(denominator)));
  const difference = (a, b) => a.map((value, axis) => wrap(value - b[axis]));
  const mid = (a, b) => a.map((value, axis) => Math.trunc((value + b[axis]) / 2) || 0);
  const scaled = (v, amount, extend = false) => {
    const size = Math.floor(Math.sqrt(v.reduce((sum, value) => sum + value ** 2, 0)));
    return size === 0 ? v : v.map(value => muldiv(value, extend ? (size + amount) | 0 : amount, size));
  };
  const translate = (points, ids, delta) => {
    for (const id of ids) points[id] = points[id].map((value, axis) => wrap(value + delta[axis]));
  };
  function reference(points, species, method, a, b) {
    const r = rules[species], result = clonePoints(points);
    if (method === "extendBody") {
      const delta = scaled(difference(result[r.from], result[r.to]), -a | 0);
      translate(result, r.body, delta);
      translate(result, [r.belly], delta.map(value => Math.trunc(value / 2)));
    } else {
      const pair = (chains, amount) => {
        const before = mid(result[chains[0][3]], result[chains[1][3]]);
        for (const ids of chains) {
          const vectors = ids.slice(1).map((id, i) => difference(result[id], result[ids[i]]));
          const deltas = vectors.map((v, i) => scaled(v, i === 0 ? Math.trunc(amount / 5) : amount, true));
          for (let i = 0; i < 3; i++) result[ids[i + 1]] =
            result[ids[i]].map((value, axis) => wrap(value + deltas[i][axis]));
        }
        return difference(mid(result[chains[0][3]], result[chains[1][3]]), before);
      };
      const back = pair(r.back, b);
      translate(result, r.rear, back);
      const front = pair(r.front, a);
      translate(result, r.fore, front);
      translate(result, [r.belly], mid(front, back));
    }
    return result;
  }
  function monitor(points, trace) {
    points.forEach((point, ball) => {
      for (let axis = 0; axis < 3; axis++) {
        let value = point[axis];
        Object.defineProperty(point, axis, {
          configurable: true,
          get() { trace.push(["read", ball, axis]); return value; },
          set(next) { trace.push(["write", ball, axis]); value = next; },
        });
      }
    });
  }

  for (const species of ["cat", "dog"]) {
    const r = rules[species];
    for (const method of ["extendBody", "extendLegs"]) {
      const label = `${species} ${method}`;
      await test(`${label}: actor-first lifecycle, live identities and untouched metadata`, () => {
        const f = fixture(), points = f.frame.points, identities = [...points], rotations = f.frame.rotations;
        const expected = reference(points, species, method, 15, -9);
        equal(run(f, method, species), undefined);
        equal(f.frame.points, expected);
        check(f.frame.points === points && points.every((point, index) => point === identities[index]));
        check(f.frame.rotations === rotations); equal(f.frame.fieldc, 123); equal(f.node.field144, [9999]);
        equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      });

      await test(`${label}: no params, rotations, counts or unrelated points required`, () => {
        const f = fixture(); delete f.node.fieldc; delete f.frame.rotations;
        delete f.frame.points[66]; run(f, method, species);
        equal(f.calls.at(-1), ["unlock", "group"]);
      });

      await test(`${label}: empty and decreasing signed ranges still lock/unlock`, () => {
        for (const ends of [[0], [-32768], [3, 1]]) {
          const f = fixture(); f.header.fieldae = ends; f.header.field496 = ["group", "group"];
          delete f.header.fieldc66; delete f.world.getRawFramePointer; delete f.node.fieldc;
          run(f, method, species, 15, -9, ends.length - 1);
          equal(f.calls, [...prefix, ["unlock", "group"]]);
        }
      });

      await test(`${label}: positive group uses captured count and live offsets/unlock key`, () => {
        const f = fixture(), get = f.world.getRawFramePointer;
        f.header.fieldae = [1, 3]; f.header.field496 = ["unused", "group"];
        f.header.fieldc66 = [999, 14, 999]; f.frames.set(24, raw());
        f.world.getRawFramePointer = function(...args) {
          const frame = get.apply(this, args);
          f.header.fieldae[1] = 100; f.header.fieldc66[2] = 24;
          f.header.field496[1] = "updated"; f.node.field164 = "other-root";
          return frame;
        };
        run(f, method, species, 15, -9, 1);
        equal(f.calls, [...prefix, ["frame", 14], ["frame", 24], ["unlock", "updated"]]);
        equal(f.frames.get(24).points, f.frame.points);
      });

      await test(`${label}: aliased frame offsets consume prior mutation`, () => {
        const f = fixture(); f.header.fieldae = [2]; f.header.fieldc66 = [14, 14];
        let expected = reference(f.frame.points, species, method, 15, -9);
        expected = reference(expected, species, method, 15, -9);
        run(f, method, species); equal(f.frame.points, expected);
      });

      await test(`${label}: short wraps and signed IMUL match BigInt oracle`, () => {
        for (const [a, b] of [[0, 0], [-1, -4], [2147483647, -2147483648], [-2147483648, 2147483647]]) {
          const f = fixture();
          f.frame.points = f.frame.points.map((_, ball) =>
            [wrap(32760 + ball * 13001), wrap(-32760 - ball * 21901), wrap(ball * 30011)]);
          const expected = reference(f.frame.points, species, method, a, b);
          run(f, method, species, a, b); equal(f.frame.points, expected);
        }
      });

      await test(`${label}: deterministic full-range geometry corpus agrees with BigInt oracle`, () => {
        let state = 0x21436587;
        const random = () => { state = (Math.imul(state, 1664525) + 1013904223) | 0; return state; };
        for (let sample = 0; sample < 32; sample++) {
          const f = fixture();
          f.frame.points = Array.from({ length: 67 }, () => [wrap(random() >>> 9), wrap(random() >>> 7), wrap(random() >>> 5)]);
          const a = random(), b = random();
          const expected = reference(f.frame.points, species, method, a, b);
          run(f, method, species, a, b); equal(f.frame.points, expected);
        }
      });

      await test(`${label}: zero vectors and typed signed-short points`, () => {
        const f = fixture(); f.frame.points = Array.from({ length: 67 }, () => new Int16Array([32767, -32768, 7]));
        run(f, method, species);
        equal(f.frame.points.map(point => [...point]), Array.from({ length: 67 }, () => [32767, -32768, 7]));
      });

      await test(`${label}: zero amount visits and writes instead of preview skip`, () => {
        const f = fixture(), trace = []; monitor(f.frame.points, trace);
        run(f, method, species, 0, 0);
        check(trace.some(event => event[0] === "write"));
        equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      });

      await test(`${label}: negative group/start fail at reached table without clamping`, () => {
        const f = fixture(); throws(() => run(f, method, species, 1, 1, -1), "negative fieldae");
        equal(f.calls, prefix.slice(0, 2));
        const g = fixture(); g.header.fieldae = [-1, 1]; g.header.field496 = ["other", "group"];
        throws(() => run(g, method, species, 1, 1, 1), "negative fieldc66");
        equal(g.calls, prefix);
      });

      await test(`${label}: strict reached short and DWORD observations`, () => {
        for (const end of [undefined, 32768, -32769, 1.5]) {
          const f = fixture(); f.header.fieldae[0] = end;
          throws(() => run(f, method, species), end === undefined ? "fieldae" : "signed group end");
          equal(f.calls, prefix.slice(0, 2));
        }
        for (const offset of [undefined, -1, 0x100000000, .5]) {
          const f = fixture(); f.header.fieldc66[0] = offset;
          throws(() => run(f, method, species), offset === undefined ? "fieldc66" : "unsigned frame offset");
          equal(f.calls, prefix);
        }
      });

      await test(`${label}: UINT_MAX frame offset is passed without sign conversion`, () => {
        const f = fixture(); f.frames.set(0xffffffff, f.frame); f.header.fieldc66[0] = 0xffffffff;
        run(f, method, species); equal(f.calls[3], ["frame", 0xffffffff]);
      });

      await test(`${label}: second-frame failure retains first mutation and lock`, () => {
        const f = fixture(); f.header.fieldae[0] = 2; f.header.fieldc66.push(24);
        const expected = reference(f.frame.points, species, method, 15, -9);
        throws(() => run(f, method, species), "frame"); equal(f.frame.points, expected); noUnlock(f);
      });

      await test(`${label}: callback exceptions are unchanged and never unlock on failure`, () => {
        for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
          "getRawFramePointer", "unlockRawFrameMemory"]) {
          const f = fixture(), marker = new Error(name);
          f.world[name] = () => { throw marker; };
          check(throws(() => run(f, method, species), name) === marker); noUnlock(f);
        }
      });

      await test(`${label}: missing and asynchronous reached callbacks fail synchronously`, () => {
        for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
          "getRawFramePointer", "unlockRawFrameMemory"]) {
          const f = fixture(); delete f.world[name];
          throws(() => run(f, method, species), name); noUnlock(f);
          const g = fixture(); g.world[name] = () => Promise.resolve({});
          throws(() => run(g, method, species), `synchronous ${name}`); noUnlock(g);
        }
      });

      await test(`${label}: no eager world validation and invalid species rejection`, () => {
        const helper = createNativeRawBodyLegs({}, {});
        throws(() => helper[method]("key", 0, "bird", 0, 0), "cat/dog species");
        throws(() => helper[method]("key", 0, species, 0, 0), "getRawFrameNode");
      });
    }

    await test(`${species} body: source XYZ load and full/half target store order`, () => {
      const f = fixture(), trace = []; monitor(f.frame.points, trace);
      run(f, "extendBody", species);
      equal(trace.slice(0, 6), [0, 1, 2].flatMap(axis => [["read", r.from, axis], ["read", r.to, axis]]));
      equal(trace.filter(event => event[0] === "write"),
        [...r.body, r.belly].flatMap(ball => [0, 1, 2].map(axis => ["write", ball, axis])));
    });

    await test(`${species} body: signed odd half offsets truncate toward zero`, () => {
      const f = fixture(); f.frame.points[r.from] = [1, 1, 1]; f.frame.points[r.to] = [0, 0, 0];
      f.frame.points[r.belly] = [0, 0, 0];
      run(f, "extendBody", species, 5);
      equal(f.frame.points[r.to], [-5, -5, -5]); equal(f.frame.points[r.belly], [-2, -2, -2]);
    });

    await test(`${species} body: bad target Y preserves X store and lock`, () => {
      const f = fixture(), target = r.body[1];
      const expected = reference(f.frame.points, species, "extendBody", 15, 0);
      f.frame.points[target][1] = 32768;
      throws(() => run(f, "extendBody", species), "signed-short coordinate");
      equal(f.frame.points[r.to], expected[r.to]); equal(f.frame.points[target][0], expected[target][0]);
      equal(f.frame.points[target][1], 32768); noUnlock(f);
    });

    await test(`${species} body: amount only required in positive range after lock`, () => {
      const empty = fixture(); empty.header.fieldae[0] = 0;
      empty.helper.extendBody("node-key", 0, species, undefined);
      for (const amount of [null, 0x80000000, -2147483649, .5, NaN]) {
        const f = fixture();
        throws(() => run(f, "extendBody", species, amount), "body amount"); equal(f.calls, prefix);
      }
    });

    await test(`${species} body: aliased target arrays receive sequential, repeated addition`, () => {
      const f = fixture();
      f.frame.points[r.from] = [10, 0, 0]; f.frame.points[r.to] = [0, 0, 0];
      f.frame.points[r.body[1]] = f.frame.points[r.to];
      run(f, "extendBody", species, 5);
      equal(f.frame.points[r.to], [-10, 0, 0]);
      check(f.frame.points[r.to] === f.frame.points[r.body[1]]);
    });

    await test(`${species} legs: chain/rear/front/duplicate utility/belly store order`, () => {
      const f = fixture(), trace = []; monitor(f.frame.points, trace);
      run(f, "extendLegs", species);
      const ids = [...r.back.flatMap(chain => chain.slice(1)), ...r.rear,
        ...r.front.flatMap(chain => chain.slice(1)), ...r.fore, r.belly];
      equal(trace.filter(event => event[0] === "write"), ids.flatMap(ball => [0, 1, 2].map(axis => ["write", ball, axis])));
      equal(trace.filter(event => event[0] === "write" && event[1] === 65).length, 6);
    });

    await test(`${species} legs: front/back amounts independent with one-fifth first segments`, () => {
      const f = fixture();
      f.frame.points = Array.from({ length: 67 }, () => [0, 0, 0]);
      for (const ids of [...r.back, ...r.front]) ids.forEach((id, i) => { f.frame.points[id] = [0, i * 100, 0]; });
      run(f, "extendLegs", species, 10, 25);
      equal(f.frame.points[r.back[0][1]], [0, 105, 0]);
      equal(f.frame.points[r.back[0][2]], [0, 230, 0]);
      equal(f.frame.points[r.back[0][3]], [0, 355, 0]);
      equal(f.frame.points[r.front[0][1]], [0, 102, 0]);
      equal(f.frame.points[r.front[0][3]], [0, 322, 0]);
      equal(f.frame.points[r.rear[0]], [0, 55, 0]);
      equal(f.frame.points[r.fore[0]], [0, 22, 0]);
      equal(f.frame.points[65], [0, 44, 0]);
      equal(f.frame.points[r.belly], [0, 38, 0]);
    });

    await test(`${species} legs: midpoint then x86 interleaved first-hind load order`, () => {
      const f = fixture(), trace = []; monitor(f.frame.points, trace); run(f, "extendLegs", species);
      const c = r.back[0], left = r.back[1][3];
      const expected = [0, 1, 2].flatMap(axis => [["read", c[3], axis], ["read", left, axis]]);
      const loads = [[1, 2], [0, 2], [1, 1], [0, 1], [1, 0], [2, 1], [1, 1], [0, 0],
        [2, 0], [2, 2], [1, 2], [3, 0], [3, 2], [2, 2], [3, 1], [1, 0], [2, 0], [2, 1]];
      equal(trace.slice(0, 24), [...expected, ...loads.map(([segment, axis]) => ["read", c[segment], axis])]);
    });

    await test(`${species} legs: invalid rear source fails before any frame store`, () => {
      const f = fixture(), trace = [];
      f.frame.points[r.back[0][1]][2] = 32768; monitor(f.frame.points, trace);
      throws(() => run(f, "extendLegs", species), "signed-short coordinate");
      equal(trace.filter(event => event[0] === "write"), []); noUnlock(f);
    });

    await test(`${species} legs: late front failure retains rear writes`, () => {
      const f = fixture(), expected = reference(f.frame.points, species, "extendLegs", 15, -9);
      f.frame.points[r.front[0][1]][2] = 32768;
      throws(() => run(f, "extendLegs", species), "signed-short coordinate");
      for (const id of [...r.back.flatMap(chain => chain.slice(1)), ...r.rear]) equal(f.frame.points[id], expected[id]);
      noUnlock(f);
    });

    await test(`${species} legs: first-hind tip X uses cached middle X, other axes reload`, () => {
      const f = fixture(), c = r.back[0], trace = []; monitor(f.frame.points, trace);
      run(f, "extendLegs", species);
      const tipX = trace.findIndex(event => event[0] === "write" && event[1] === c[3] && event[2] === 0);
      const middleZ = trace.findIndex(event => event[0] === "write" && event[1] === c[2] && event[2] === 2);
      equal(tipX, middleZ + 1);
      equal(trace[tipX + 1], ["read", c[2], 1]);
    });

    await test(`${species} legs: second-hind interleaved load order`, () => {
      const f = fixture(), trace = [], c = r.back[1]; monitor(f.frame.points, trace);
      run(f, "extendLegs", species);
      const previous = trace.findIndex(event => event[0] === "write" && event[1] === r.back[0][3] && event[2] === 2);
      const loads = [[1, 2], [0, 2], [1, 1], [0, 1], [1, 0], [2, 0], [1, 0], [0, 0],
        [3, 0], [2, 1], [1, 1], [3, 1], [2, 2], [1, 2], [2, 0], [2, 1], [3, 2], [2, 2]];
      equal(trace.slice(previous + 1, previous + 19), loads.map(([segment, axis]) => ["read", c[segment], axis]));
    });

    await test(`${species} legs: front captures three original vectors before reconstruction`, () => {
      const f = fixture(), trace = [], c = r.front[0]; monitor(f.frame.points, trace);
      run(f, "extendLegs", species);
      const lastRear = trace.findIndex(event => event[0] === "write" && event[1] === r.rear.at(-1) && event[2] === 2);
      const midpointReads = [0, 1, 2].flatMap(axis => [["read", c[3], axis], ["read", r.front[1][3], axis]]);
      const vectors = [0, 1, 2].flatMap(segment =>
        [0, 1, 2].flatMap(axis => [["read", c[segment + 1], axis], ["read", c[segment], axis]]));
      equal(trace.slice(lastRear + 1, lastRear + 25), [...midpointReads, ...vectors]);
    });

    await test(`${species} legs: empty range still evaluates back before front amount`, () => {
      const f = fixture(); f.header.fieldae[0] = 0;
      throws(() => f.helper.extendLegs("node-key", 0, species, NaN, NaN), "back amount");
      equal(f.calls, prefix);
      const g = fixture(); g.header.fieldae[0] = 0;
      throws(() => g.helper.extendLegs("node-key", 0, species, NaN, 0), "front amount");
      equal(g.calls, prefix);
    });
  }
}
