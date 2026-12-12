import { createNativeRawFrameComposition } from "/petz/native-raw-frame-composition.js";
import { rotateRawOffset } from "/shared/texture-orientation.js";
import { decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { decodeRawFrameSizeChanges } from "/petz/raw-frame-size-data.js";

export default async function(test, equal, assert) {
  const frame = (count = 4) => ({
    field0: -1, field2: 2, field4: -3, field6: 4, field8: -5, fielda: 6, fieldc: 65535,
    points: Array.from({ length: count }, (_, i) => [10 + i * 10, 20 + i * 10, 30 + i * 10]),
    rotations: Array.from({ length: count }, () => [0, 0, 0]),
    trailingBytes: Array.from({ length: count }, (_, i) => 240 + i),
    sizeChangeCount: 0, sizeChanges: [],
  });
  const changes = (raw, list, count = list.length) => {
    raw.sizeChanges = list.map(([ball, delta]) => ({ ball, delta }));
    raw.sizeChangeCount = count;
    return raw;
  };
  const state = (weight = 50) => ({
    field0: 10, field8c: 20, field90: weight, field94: 0, field98: 0, field9c: 0,
  });
  const fixture = (count = 4) => {
    const actor = {}, calls = [], base = frame(count), from = frame(count), to = frame(count);
    const scratch = frame(count), node = { field150: count, field7b34: scratch,
      field184: { field89e: 0, field74: Array(count).fill(0) } };
    const frames = new Map([[10, from], [20, to]]);
    const world = {
      getRawFrameNode(who, key) {
        assert(this === world && who === actor && key === "node", "Node callback receiver");
        return node;
      },
      acquireRawFrame(who, key, number) {
        assert(this === world && who === actor && key === "node", "Acquire callback receiver");
        calls.push(["acquire", number]); return frames.get(number);
      },
      releaseRawFrame(who, key, number) {
        assert(this === world && who === actor && key === "node", "Release callback receiver");
        calls.push(["release", number]);
      },
      getRawFrameAlignment(who, key, first, second) {
        assert(this === world && who === actor && key === "node", "Alignment callback receiver");
        calls.push(["alignment", first, second]); return 0;
      },
    };
    const api = createNativeRawFrameComposition(actor, world);
    return { actor, calls, base, from, to, scratch, node, frames, world, api,
      diff: (flag = true, input = base) => api.generateDiffFrame("node", input, 10, 20, flag),
      blend: (value = state(), input = base) => api.generateBlendFrame("node", input, value) };
  };
  const outputChanges = raw => raw.sizeChanges.slice(0, Math.max(0, raw.sizeChangeCount));
  const rejects = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error?.message.includes(text), `Expected ${text}, got ${error?.message}`);
    return error;
  };
  const special = f => Object.assign(f.node.field184, {
    field89e: 1, field880: 0, field884: 1, field888: 2,
    field74: [0, 16, 16, 0],
  });
  // Independent value oracle: BigInt ALU/division and table construction, not
  // the live kernel's packed copy/rotation/normalization helpers.
  const signed = (bits, value) => Number(BigInt.asIntN(bits, BigInt(value)));
  const trig = angle => [Math.cos(angle * Math.PI / 128), Math.sin(angle * Math.PI / 128)]
    .map(value => BigInt(value < 0 ? -Math.floor(-value * 256 + .5) : Math.floor(value * 256 + .5)));
  function rotated(point, rotation) {
    const result = [...point];
    for (const [angle, a, b] of [[rotation[1], 0, 2], [rotation[2], 0, 1], [rotation[0], 1, 2]]) {
      if (angle === 0) continue;
      const [c, s] = trig(angle), x = BigInt(result[a]), y = BigInt(result[b]);
      result[a] = Number(BigInt.asIntN(32, c * x + s * y) >> 8n);
      result[b] = Number(BigInt.asIntN(32, c * y - s * x) >> 8n);
    }
    return result;
  }
  function referenceDiff(base, from, to, spec, flag) {
    const result = JSON.parse(JSON.stringify(base)), n = base.points.length;
    const sizes = Array(n).fill(0), extra = Array(n).fill(0), original = Array(n).fill(0);
    for (const row of from.sizeChanges) sizes[row.ball] = signed(32, sizes[row.ball] - row.delta);
    for (const row of to.sizeChanges) sizes[row.ball] = signed(32, sizes[row.ball] + row.delta);
    const ends = spec.tongue ? [spec.tongue.first, spec.tongue.second] : [];
    for (const ball of ends) extra[ball] = sizes[ball] = Math.max(0, sizes[ball]);
    for (const { ball, delta } of base.sizeChanges) {
      if (spec.maxSizeBalls.includes(ball)) {
        original[ball] = Math.max(0, delta);
        sizes[ball] = Math.max(sizes[ball], original[ball]);
      } else sizes[ball] = signed(32, sizes[ball] + delta);
    }
    for (let ball = 0; ball < n; ball++) {
      let delta = to.points[ball].map((value, axis) => value - from.points[ball][axis]);
      if (!flag) delta = rotated(delta, base.rotations[ball]);
      result.points[ball] = base.points[ball].map((value, axis) => signed(16, value + delta[axis]));
    }
    if (ends.some(ball => sizes[ball] > 0)) {
      const pivot = spec.tongue.jaw;
      for (const ball of ends) {
        const before = base.points[ball].map((value, axis) => value - base.points[pivot][axis]);
        let delta = to.points[ball].map((value, axis) => value - from.points[pivot][axis]);
        if (!flag) delta = rotated(delta, base.rotations[pivot]);
        const total = signed(32, original[ball] + extra[ball]);
        if (total > 0) {
          const weight = BigInt.asIntN(32, BigInt(extra[ball]) * 100n) / BigInt(total);
          delta = delta.map((value, axis) => signed(32,
            BigInt.asIntN(32, BigInt(signed(32, value - before[axis])) * weight) / 100n + BigInt(before[axis])));
        }
        result.points[ball] = base.points[pivot].map((value, axis) => signed(16, value + delta[axis]));
        result.rotations[ball] = [...base.rotations[pivot]];
        result.trailingBytes[ball] = base.trailingBytes[pivot];
      }
    }
    result.sizeChanges = sizes.flatMap((delta, ball) => delta ? [{ ball, delta: signed(16, delta) }] : []);
    result.sizeChangeCount = result.sizeChanges.length;
    return result;
  }
  function referenceBlend(base, from, to, value, angle) {
    const result = JSON.parse(JSON.stringify(base)), [c, s] = trig(angle);
    const weight = BigInt(value.field90), other = BigInt(signed(32, 100n - weight));
    const offsets = [value.field94, value.field98, value.field9c];
    result.points = to.points.map(([x, y, z], ball) => {
      const aligned = angle === 0 ? [x, y, z] : [
        signed(16, BigInt.asIntN(32, c * BigInt(x) + s * BigInt(z)) >> 8n), y,
        signed(16, BigInt.asIntN(32, c * BigInt(z) - s * BigInt(x)) >> 8n),
      ];
      return aligned.map((part, axis) => signed(16, BigInt.asIntN(32,
        BigInt(signed(32, part + offsets[axis])) * other + BigInt(from.points[ball][axis]) * weight) / 100n));
    });
    result.sizeChangeCount = 0;
    result.sizeChanges = [];
    return result;
  }

  for (const method of ["diff", "blend"]) {
    for (const count of [1, 2, 3, 4]) {
      await test(`composition ${method}: ${count}-ball packed fixed copy preserves live storage`, () => {
        const f = fixture(count), points = f.scratch.points, rotations = f.scratch.rotations;
        const point = points[0], rotation = rotations[0], tail = f.scratch.trailingBytes;
        f.base.rotations[0] = [-128, 127, -1];
        const result = f[method]();
        assert(result === f.scratch && points === result.points && rotations === result.rotations &&
          point === points[0] && rotation === rotations[0] && tail === result.trailingBytes,
        "Scratch and nested storage identities remain stable");
        for (const key of ["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc",
          "points", "rotations", "trailingBytes"]) equal(result[key], f.base[key]);
        equal(f.calls, method === "diff" ? [
          ["acquire", 10], ["acquire", 20], ["release", 10], ["release", 20],
        ] : [["acquire", 10], ["acquire", 20], ["alignment", 10, 20], ["release", 10], ["release", 20]]);
      });
    }
    await test(`composition ${method}: scratch aliases base without touching unused header`, () => {
      const f = fixture();
      Object.defineProperty(f.scratch, "field0", { get() { throw new Error("unused header"); } });
      assert(f[method](method === "diff" ? true : state(), f.scratch) === f.scratch, "Aliased scratch");
    });
    await test(`composition ${method}: second acquire mutation is visible through first lease`, () => {
      const f = fixture(), original = f.world.acquireRawFrame;
      f.world.acquireRawFrame = function(...args) {
        const value = original.apply(this, args);
        if (args[2] === 20) f.from.points[0][0] = 100;
        return value;
      };
      f[method]();
      equal(f.scratch.points[0][0], method === "diff" ? -80 : 55);
    });
    await test(`composition ${method}: acquisition failure has no release or scratch copy`, () => {
      const f = fixture(), original = f.world.acquireRawFrame, error = new Error("second acquire");
      f.scratch.field0 = 99;
      f.world.acquireRawFrame = function(...args) {
        if (args[2] === 20) throw error;
        return original.apply(this, args);
      };
      assert(rejects(() => f[method](), "second acquire") === error, "Exception identity");
      equal(f.scratch.field0, 99);
      equal(f.calls, [["acquire", 10]]);
    });
    await test(`composition ${method}: first release failure preserves output and skips second`, () => {
      const f = fixture(), error = new Error("release failure");
      f.to.points[0][0] = 40;
      f.world.releaseRawFrame = () => { throw error; };
      assert(rejects(() => f[method](), "release failure") === error, "Release exception identity");
      equal(f.scratch.points[0][0], method === "diff" ? 40 : 25);
      assert(!f.calls.some(row => row[0] === "release"), "No second release");
    });
    await test(`composition ${method}: return rereads scratch after both releases`, () => {
      const f = fixture(), other = frame(), original = f.world.releaseRawFrame;
      f.world.releaseRawFrame = function(...args) {
        original.apply(this, args);
        if (args[2] === 20) f.node.field7b34 = other;
      };
      assert(f[method]() === other, "Post-release scratch identity");
    });
    await test(`composition ${method}: reached promise callback fails without cleanup`, () => {
      const f = fixture();
      f.world.acquireRawFrame = () => Promise.resolve(f.from);
      rejects(() => f[method](), "requires synchronous acquireRawFrame");
      equal(f.calls, []);
    });
    await test(`composition ${method}: stale trailer capacity survives zero output count`, () => {
      const f = fixture();
      changes(f.scratch, [[3, 99]]);
      const capacity = f.scratch.sizeChanges, entry = capacity[0];
      f[method]();
      equal(f.scratch.sizeChangeCount, 0);
      assert(f.scratch.sizeChanges === capacity && capacity[0] === entry, "Trailer storage retained");
      equal(entry, { ball: 3, delta: 99 });
    });
    await test(`composition ${method}: zero-ball alias takes native empty loop path`, () => {
      const f = fixture(0);
      assert(f[method](method === "diff" ? true : state(), f.scratch) === f.scratch, "Zero-ball scratch");
      equal(f.scratch.sizeChangeCount, 0);
    });
  }

  await test("diff: positional differences wrap short stores, preserve rotations/header", () => {
    const f = fixture(1);
    f.base.points[0] = [32767, -32768, 123];
    f.from.points[0] = [-32768, 32767, 50]; f.to.points[0] = [32767, -32768, -50];
    f.diff();
    equal(f.scratch.points[0], [32766, -32767, 23]);
    equal(f.scratch.fieldc, 65535);
  });
  for (const rotation of [[0, 64, 0], [0, 0, -64], [64, 0, 0], [-31, 17, 51]]) {
    await test(`diff: shared native rotation byte order ${rotation}`, () => {
      const f = fixture(1);
      f.base.rotations[0] = rotation;
      f.from.points[0] = [-10, 15, 30]; f.to.points[0] = [7, -18, 70];
      const delta = rotateRawOffset([17, -33, 40], rotation);
      f.diff(false);
      equal(f.scratch.points[0], delta.map((v, i) => v + f.base.points[0][i]));
    });
  }
  await test("diff: flag skips rotation reads on aliased scratch", () => {
    const f = fixture();
    f.scratch.rotations = null;
    f.to.points[0][0] = 20;
    f.diff(true, f.scratch);
    equal(f.scratch.points[0][0], 20);
  });
  await test("diff: zero displacement skips rotation even when flag false", () => {
    const f = fixture();
    f.scratch.rotations = null;
    f.diff(false, f.scratch);
    equal(f.scratch.points[0], [10, 20, 30]);
  });
  await test("diff: signed trailer accumulation, duplicates, ascending emission and packed wrap", () => {
    const f = fixture();
    changes(f.base, [[3, 4], [0, 32767]]);
    changes(f.from, [[1, -2], [3, 6]]);
    changes(f.to, [[0, 32767], [1, 1], [1, -1], [3, 2]]);
    f.diff();
    equal(outputChanges(f.scratch), [{ ball: 0, delta: -2 }, { ball: 1, delta: 2 }]);
  });
  await test("diff: nonzero accumulator wrapping to zero still emits a record", () => {
    const f = fixture();
    changes(f.to, [[0, 32767], [0, 32767], [0, 2]]);
    f.diff();
    equal(outputChanges(f.scratch), [{ ball: 0, delta: 0 }]);
  });
  await test("diff: negative size counts do not read records or ball types", () => {
    const f = fixture();
    for (const raw of [f.base, f.from, f.to]) { raw.sizeChangeCount = -1; raw.sizeChanges = null; }
    delete f.node.field184.field74;
    f.diff(); equal(f.scratch.sizeChangeCount, 0);
  });
  await test("diff: empty trailers never read unused record storage", () => {
    const f = fixture();
    for (const raw of [f.base, f.from, f.to, f.scratch]) {
      Object.defineProperty(raw, "sizeChanges", { get() { throw new Error("unused trailer storage"); } });
    }
    f.diff(); equal(f.scratch.sizeChangeCount, 0);
  });
  await test("diff: coordinate captures match x86 load order without duplicate getter reads", () => {
    const f = fixture(1), reads = [];
    for (const [label, raw] of [["from", f.from], ["to", f.to]]) {
      for (let axis = 0; axis < 3; axis++) {
        const value = raw.points[0][axis];
        Object.defineProperty(raw.points[0], axis, { get() { reads.push(`${label}${axis}`); return value; } });
      }
    }
    f.diff();
    equal(reads, ["from0", "to0", "to1", "to2", "from1", "from2"]);
  });
  await test("diff: type16 uses max positive base rather than addition", () => {
    const f = fixture();
    f.node.field184.field74[1] = 16;
    changes(f.base, [[1, -4], [1, 10], [1, 3]]);
    changes(f.to, [[1, 5]]);
    f.diff();
    equal(outputChanges(f.scratch), [{ ball: 1, delta: 10 }]);
  });
  await test("diff: base scratch alias preserves its existing sizes", () => {
    const f = fixture();
    changes(f.scratch, [[0, 7]]); changes(f.to, [[0, 5]]);
    f.diff(true, f.scratch);
    equal(outputChanges(f.scratch), [{ ball: 0, delta: 12 }]);
  });
  await test("diff: acquired scratch lease observes count reset before trailer capture", () => {
    const f = fixture();
    changes(f.scratch, [[0, 7]]);
    f.frames.set(10, f.scratch);
    f.diff();
    equal(f.scratch.sizeChangeCount, 0);
  });
  await test("diff: same acquired frame identity cancels differences and leases twice", () => {
    const f = fixture();
    changes(f.from, [[0, 20]]);
    f.frames.set(20, f.from);
    f.diff();
    equal(f.scratch.points, f.base.points); equal(f.scratch.sizeChangeCount, 0);
    equal(f.calls.slice(-2), [["release", 10], ["release", 20]]);
  });
  await test("diff: special negative deltas clamp before base merge", () => {
    const f = fixture(); special(f);
    changes(f.from, [[1, 30], [2, 2]]);
    changes(f.base, [[1, -4], [2, -5]]);
    f.diff();
    equal(f.scratch.sizeChangeCount, 0);
    equal(f.scratch.points, f.base.points);
  });
  await test("diff: special endpoints combine relative positions with integer size weighting", () => {
    const f = fixture(); special(f);
    changes(f.base, [[1, 3], [2, 6]]);
    changes(f.to, [[1, 7], [2, 4]]);
    f.base.points = [[10, 20, 30], [30, 50, 70], [50, 70, 90], [1, 2, 3]];
    f.from.points[0] = [2, 3, 4];
    f.to.points[1] = [102, 203, 304]; f.to.points[2] = [202, 303, 404];
    f.base.rotations[0] = [-7, 8, 9]; f.base.trailingBytes[0] = 199;
    f.diff();
    equal(f.scratch.points[1], [86, 169, 252]);
    equal(f.scratch.points[2], [114, 170, 226]);
    equal(f.scratch.rotations[1], [-7, 8, 9]); equal(f.scratch.rotations[2], [-7, 8, 9]);
    equal(f.scratch.trailingBytes.slice(0, 3), [199, 199, 199]);
    equal(outputChanges(f.scratch), [{ ball: 1, delta: 7 }, { ball: 2, delta: 6 }]);
  });
  await test("diff: one positive endpoint processes both, zero-total endpoint uses raw relative delta", () => {
    const f = fixture(); special(f);
    changes(f.to, [[1, 2]]);
    f.to.points[2] = [100, 200, 300];
    f.diff();
    equal(f.scratch.points[2], [100, 200, 300]);
    equal(f.scratch.trailingBytes[2], f.base.trailingBytes[0]);
  });
  await test("diff: special rotation is pivot rotation, not endpoint rotation", () => {
    const f = fixture(); special(f);
    changes(f.to, [[1, 1]]);
    f.base.rotations[0] = [0, 64, 0]; f.base.rotations[1] = [0, -64, 0];
    f.to.points[1] = [110, 20, 30];
    f.diff(false);
    equal(f.scratch.points[1], [10, 20, -70]);
    equal(f.scratch.rotations[1], [0, 64, 0]);
  });
  await test("diff: special base scratch alias uses live pivot after ordinary displacement", () => {
    const f = fixture(); special(f);
    changes(f.to, [[1, 1]]);
    f.to.points[0][0] += 100;
    f.diff(true, f.scratch);
    equal(f.scratch.points[0][0], 110);
    equal(f.scratch.points[1][0], 120);
  });
  await test("diff: coincident special endpoints process one position copy", () => {
    const f = fixture(); special(f); f.node.field184.field888 = 1;
    changes(f.to, [[1, 1]]);
    let writes = 0, byte = f.scratch.trailingBytes[1];
    Object.defineProperty(f.scratch.trailingBytes, 1, {
      get() { return byte; }, set(value) { byte = value; writes++; },
    });
    f.diff();
    equal(writes, 2); // Initial fixed copy, then one pivot record copy.
  });
  await test("diff: direct receiver definition required, no fallback to base fieldc", () => {
    const f = fixture();
    f.node.fieldc = { field184: f.node.field184 }; delete f.node.field184;
    rejects(() => f.diff(), "direct field184");
    equal(f.calls, [["acquire", 10], ["acquire", 20]]);
  });

  for (const weight of [0, 25, 50, 100, 125, -25]) {
    await test(`blend: native unclamped weight ${weight}, truncation and offset order`, () => {
      const f = fixture(1), value = state(weight);
      Object.assign(value, { field94: 4, field98: -7, field9c: 2 });
      f.from.points[0] = [101, -101, 3]; f.to.points[0] = [-99, 99, -2];
      f.blend(value);
      equal(f.scratch.points[0], [0, 1, 2].map(axis => {
        const offset = [4, -7, 2][axis];
        return Math.trunc(((f.to.points[0][axis] + offset) * (100 - weight) +
          f.from.points[0][axis] * weight) / 100) || 0;
      }));
      equal(f.calls[2], ["alignment", 10, 20]);
    });
  }
  await test("blend: aligned second point rotates with signed-short narrowing", () => {
    const f = fixture(1);
    f.world.getRawFrameAlignment = () => 64;
    f.to.points[0] = [100, -20, 300];
    f.blend(state(0));
    equal(f.scratch.points[0], [300, -20, -100]);
  });
  await test("blend: trig sum wraps short before weighting", () => {
    const f = fixture(1);
    f.world.getRawFrameAlignment = () => 32;
    f.to.points[0] = [32767, 0, 32767];
    f.blend(state(0));
    equal(f.scratch.points[0], [-19202, 0, 0]);
  });
  await test("blend: arithmetic wraps signed DWORD products before divide100", () => {
    const f = fixture(1), value = state(0x7fffffff);
    value.field94 = 0x7fffffff;
    f.from.points[0] = [32767, -32768, 1]; f.to.points[0] = [-32768, 32767, -1];
    f.blend(value);
    const short = v => (v << 16) >> 16;
    equal(f.scratch.points[0], f.from.points[0].map((v, axis) =>
      short(Math.trunc(((Math.imul(v, value.field90) +
        Math.imul((f.to.points[0][axis] + (axis === 0 ? value.field94 : 0)) | 0,
          (100 - value.field90) | 0)) | 0) / 100))));
  });
  await test("blend: no size trailers required on sources or base", () => {
    const f = fixture();
    for (const raw of [f.base, f.from, f.to]) {
      delete raw.sizeChangeCount; delete raw.sizeChanges;
    }
    f.blend(); equal(f.scratch.sizeChangeCount, 0);
  });
  await test("blend: both packed source points captured before scratch stores under aliasing", () => {
    const f = fixture(1);
    f.frames.set(10, f.scratch); f.frames.set(20, f.scratch);
    f.blend();
    equal(f.scratch.points[0], [10, 20, 30]);
  });
  await test("blend: packed source copies capture second then first including every rotation byte", () => {
    const f = fixture(1), reads = [];
    for (const [label, raw] of [["from", f.from], ["to", f.to]]) {
      for (const [field, indices] of [["points", [0, 1, 2]], ["rotations", [0, 1, 2]]]) {
        for (const axis of indices) {
          const value = raw[field][0][axis];
          Object.defineProperty(raw[field][0], axis, {
            get() { reads.push(`${label}:${field}${axis}`); return value; },
          });
        }
      }
      const value = raw.trailingBytes[0];
      Object.defineProperty(raw.trailingBytes, 0, {
        get() { reads.push(`${label}:tail`); return value; },
      });
    }
    f.blend();
    equal(reads, ["to", "from"].flatMap(label =>
      ["points0", "points1", "points2", "rotations0", "rotations1", "rotations2", "tail"]
        .map(field => `${label}:${field}`)));
  });
  await test("blend: unused rotation bytes are still loaded by native 10-byte point copies", () => {
    const f = fixture(1); f.to.rotations[0][2] = 128;
    rejects(() => f.blend(state(100)), "packed frame component");
    equal(f.calls, [["acquire", 10], ["acquire", 20], ["alignment", 10, 20]]);
  });
  await test("blend: state frame/weight/offset capture precedes respective callback effects", () => {
    const f = fixture(1), value = state(25), original = f.world.acquireRawFrame;
    f.world.acquireRawFrame = function(...args) {
      const result = original.apply(this, args);
      if (args[2] === 10) { value.field8c = 30; value.field90 = 100; f.frames.set(30, f.to); }
      else Object.assign(value, { field0: 40, field8c: 50, field94: 100 });
      return result;
    };
    f.world.getRawFrameAlignment = (_actor, key, from, to) => {
      equal([key, from, to], ["node", 40, 50]);
      Object.assign(value, { field0: 60, field8c: 70, field94: 1000 });
      return 0;
    };
    const release = f.world.releaseRawFrame;
    f.world.releaseRawFrame = function(...args) {
      release.apply(this, args);
      if (args[2] === 60) value.field8c = 80;
    };
    f.blend(value);
    equal(f.scratch.points[0][0], 85);
    equal(f.calls, [["acquire", 10], ["acquire", 30], ["release", 60], ["release", 80]]);
  });
  await test("blend: missing alignment fails after fixed copy and count clear", () => {
    const f = fixture();
    changes(f.scratch, [[1, 9]]); f.scratch.field0 = 100;
    delete f.world.getRawFrameAlignment;
    rejects(() => f.blend(), "requires getRawFrameAlignment");
    equal(f.scratch.field0, -1); equal(f.scratch.sizeChangeCount, 0);
    equal(f.calls, [["acquire", 10], ["acquire", 20]]);
  });
  for (const [species, name, expectedFrames, expectedRecords, sha256] of [
    ["cat", "Alley Cat", 21, 26, "de3803529434fa4e054fd3934ffda0bbb8a1da6bd5ef21d9bd029878449bdec1"],
    ["dog", "Bulldog", 17, 27, "dbdb3b30cd845a94f20567c41b36d72b6c1c3d762d37b6964f4aeebaa0392297"],
  ]) {
    await test(`composition original ${species.toUpperCase()}0: all cyclic pairs, five flags, three blend weights`, async () => {
      const read = async url => {
        const response = await fetch(url);
        assert(response.ok, `Original read-only API ${url}`);
        return response.json();
      };
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(value => value.species === species && value.name === name);
      assert(breed, `Original ${name} breed`);
      const [source, model] = await Promise.all([
        read(`/api/raw-frames/${breed.id}?animation=0`),
        read(`/api/texture-model/${breed.id}?animation=0`),
      ]);
      equal(source.species, species); equal(source.animation, 0); equal(source.ballCount, 67);
      equal(source.frameOffsets.length, expectedFrames); equal(source.sha256, sha256);
      equal(source.source.resource, `${species.toUpperCase()}0`);
      const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0));
      const originalBytes = [...bytes];
      const originals = source.frameOffsets.map((offset, i) => {
        const raw = decodeRawBallFrame(bytes, offset, 67);
        raw.sizeChanges = decodeRawFrameSizeChanges(bytes, offset,
          source.frameOffsets[i + 1] ?? bytes.length, 67);
        raw.sizeChangeCount = raw.sizeChanges.length;
        return raw;
      });
      equal(originals.reduce((sum, raw) => sum + raw.sizeChangeCount, 0), expectedRecords);
      const before = JSON.stringify(originals), spec = model.frameComposition;
      const types = Array(67).fill(0);
      for (const ball of spec.maxSizeBalls) types[ball] = 16;
      let cases = 0, acquisitions = 0, releases = 0;
      for (let i = 0; i < expectedFrames; i++) {
        const next = (i + 1) % expectedFrames, baseIndex = (i + 3) % expectedFrames;
        const base = originals[baseIndex], from = originals[i], to = originals[next];
        const heading = model.frameHeadings[i] - model.frameHeadings[next];
        for (const [method, profile] of [
          ...[false, true, 0, 1, 255].map(flag => ["diff", flag]),
          ...[0, 37, 100].map(weight => ["blend", weight]),
        ]) {
          const f = fixture(67), leases = new Map(), calls = [];
          f.frames.set(10, from); f.frames.set(20, to);
          f.node.field184 = { field74: types, field89e: spec.tongue ? 1 : 0,
            ...(spec.tongue ? { field880: spec.tongue.jaw,
              field884: spec.tongue.first, field888: spec.tongue.second } : {}) };
          f.world.acquireRawFrame = (_actor, key, id) => {
            equal(key, "node"); acquisitions++;
            leases.set(id, (leases.get(id) ?? 0) + 1); calls.push(["acquire", id]);
            return f.frames.get(id);
          };
          f.world.releaseRawFrame = (_actor, key, id) => {
            equal(key, "node"); assert(leases.get(id) > 0, "Matching live acquisition");
            releases++; leases.set(id, leases.get(id) - 1); calls.push(["release", id]);
          };
          f.world.getRawFrameAlignment = (_actor, key, first, second) => {
            equal([key, first, second], ["node", 10, 20]);
            return heading;
          };
          const value = { ...state(profile), field94: 7, field98: -11, field9c: 3 };
          const expected = method === "diff" ? referenceDiff(base, from, to, spec, profile) :
            referenceBlend(base, from, to, value, heading);
          const output = method === "diff" ?
            f.api.generateDiffFrame("node", base, 10, 20, profile) :
            f.api.generateBlendFrame("node", base, value);
          assert(output === f.scratch, "Live scratch result");
          for (const field of ["field0", "field2", "field4", "field6", "field8", "fielda", "fieldc",
            "points", "rotations", "trailingBytes", "sizeChangeCount", "sizeChanges"]) {
            equal(output[field], expected[field]);
          }
          equal(JSON.stringify(originals), before, "All original source fields/trailers preserved");
          equal([...leases.values()], [0, 0], "Balanced frame leases");
          equal(calls, [["acquire", 10], ["acquire", 20], ["release", 10], ["release", 20]]);
          cases++;
        }
      }
      equal(cases, expectedFrames * 8); equal(acquisitions, cases * 2); equal(releases, acquisitions);
      equal([...bytes], originalBytes, "Original encoded bytes preserved");
      equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        value => value.toString(16).padStart(2, "0")).join(""), sha256);
    });
  }
}
