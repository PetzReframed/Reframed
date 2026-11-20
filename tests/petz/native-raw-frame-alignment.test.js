import { createNativeRawFrameAlignment } from "/petz/native-raw-frame-alignment.js";

export default async function runNativeRawFrameAlignmentTests(test, equal) {
  function frame(x, z, species = "cat", bx = 0, bz = 0) {
    const points = [];
    points[species === "cat" ? 3 : 49] = [x, 123, z];
    points[species === "cat" ? 36 : 54] = [bx, -456, bz];
    return { points };
  }
  function fixture(raw = [frame(100, 0)], ends = [raw.length]) {
    const actor = {}, calls = [], groupHeader = {};
    const node = { field164: "header", field144: new Array(raw.length).fill(9998) };
    const header = { fieldae: ends, field496: ends.map((_, i) => `group${i}`),
      fieldc66: raw.map((_, i) => i * 100) };
    const world = {
      getRawFrameNode(a, k) {
        equal(a === actor && this === world, true);
        calls.push(["node", k]); return node;
      },
      getRawModificationHeader(a, k) {
        equal(a === actor && this === world, true);
        calls.push(["header", k]); return header;
      },
      lockRawFrameMemory(a, k, write, discard) {
        equal(a === actor && this === world, true);
        calls.push(["lock", k, write, discard]); return groupHeader;
      },
      getRawFramePointer(a, h, offset) {
        equal(a === actor && this === world && h === groupHeader, true);
        calls.push(["frame", offset]); return raw[offset / 100];
      },
      unlockRawFrameMemory(a, k) {
        equal(a === actor && this === world, true);
        calls.push(["unlock", k]);
      },
    };
    const api = createNativeRawFrameAlignment(actor, world);
    return { actor, node, header, groupHeader, calls, world, raw, api };
  }
  const run = (f, group = 0, species = "cat") => f.api.updateAlignment("node", group, species);
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    equal(error instanceof Error, true);
    equal(error.message.includes(text), true);
    return error;
  }
  async function mathProbe(name, replacement, work) {
    const original = Math[name];
    Math[name] = replacement;
    let error;
    try { await work(); } catch (caught) { error = caught; }
    Math[name] = original;
    if (error) throw error;
  }

  await test("raw alignment: exact API and actor-first callback/lock contract", () => {
    const f = fixture();
    equal(Object.keys(f.api), ["updateAlignment"]);
    equal(run(f), undefined);
    equal(f.node.field144, [0]);
    equal(f.calls, [["node", "node"], ["header", "header"], ["lock", "group0", false, false],
      ["frame", 0], ["unlock", "group0"]]);
  });
  for (const species of ["cat", "dog"]) {
    await test(`raw alignment: ${species} axes/quadrants and exact point selection`, () => {
      const vectors = [[100, 0], [0, 100], [-100, 0], [0, -100],
        [100, 100], [-100, 100], [-100, -100], [100, -100]];
      const f = fixture(vectors.map(([x, z]) => frame(x, z, species)));
      run(f, 0, species);
      equal(f.node.field144, [0, 64, 128, -64, 32, 96, -96, -32]);
      equal(Object.is(f.node.field144[0], -0), false);
    });
    await test(`raw alignment: ${species} signed subtraction and overflow`, () => {
      const f = fixture([
        frame(-20000, 0, species, 30000, 0),
        frame(32767, 32767, species),
        frame(32767, 32767, species, -1, -1),
        frame(32767, 32767, species, -32768, -32768),
        frame(32767, 100, species, -32768, 0),
        frame(25000, 25000, species, -25000, -25000),
      ]);
      run(f, 0, species);
      // 50000² wraps negative; 32767²*2 remains positive; 32768²*2
      // wraps at signed INT_MIN. Unsigned and non-overflowing JS are wrong.
      equal(f.node.field144, [9999, 32, 9999, 9999, 9999, 32]);
    });
  }
  await test("raw alignment: natural threshold below/equal/above 500", () => {
    const f = fixture([frame(22, 3), frame(22, 4), frame(22, 5), frame(0, 0)]);
    run(f);
    equal(f.node.field144, [9999, 7, 9, 9999]);
  });
  await test("raw alignment: exact CMP boundary 499/500 arithmetic seam", async () => {
    // 499 is 3 mod 4, impossible for a sum of two integer squares, even
    // modulo 2^32. Substitute IMUL results to exercise this exact CMP input.
    for (const distance of [499, 500]) {
      let count = 0;
      await mathProbe("imul", () => count++ === 0 ? distance : 0, () => {
        const f = fixture();
        run(f);
        equal(count, 2);
        equal(f.node.field144, [distance === 499 ? 9999 : 0]);
      });
    }
  });
  await test("raw alignment: positive/negative rounding on either side of half", () => {
    const f = fixture([frame(1000, 12), frame(1000, 13), frame(1000, -12), frame(1000, -13),
      frame(1000, 36), frame(1000, 37), frame(1000, -36), frame(1000, -37)]);
    run(f);
    equal(f.node.field144, [0, 1, 0, -1, 1, 2, -1, -2]);
  });
  await test("raw alignment: exact half-away-from-zero rounding seam", async () => {
    for (const [angle, expected] of [[.5, 1], [-.5, -1], [1.5, 2], [-1.5, -2], [0, 0]]) {
      await mathProbe("atan2", () => angle * (2 * Math.PI) / 256, () => {
        const f = fixture();
        run(f);
        equal(f.node.field144, [expected]);
      });
    }
  });
  await test("raw alignment: zero sentinel stored twice, nonzero heading before threshold", () => {
    const f = fixture([frame(0, 0), frame(1, -1)]), writes = [];
    f.node.field144 = new Proxy(f.node.field144, {
      set(target, index, value) { writes.push([index, value]); target[index] = value; return true; },
    });
    run(f);
    equal(writes, [["0", 9999], ["0", 9999], ["1", -32], ["1", 9999]]);
  });
  await test("raw alignment: live heading backing re-read on threshold and next frame", () => {
    const f = fixture([frame(1, 1), frame(0, 100)]);
    const next = [9998, 9998], old = f.node.field144;
    f.node.field144 = new Proxy(old, {
      set(target, index, value) {
        target[index] = value;
        f.node.field144 = next;
        return true;
      },
    });
    run(f);
    equal(old, [32, 9998]);
    equal(next, [9999, 64]);
  });
  await test("raw alignment: group cumulative bounds captured before lock, offsets stay live", () => {
    const f = fixture([frame(1, 1), frame(100, 0), frame(0, 100)], [1, 3]);
    const lock = f.world.lockRawFrameMemory, pointer = f.world.getRawFramePointer;
    f.world.lockRawFrameMemory = function(...args) {
      f.header.fieldae = [0, 0];
      f.header.fieldc66[1] = 200;
      return lock.apply(this, args);
    };
    f.world.getRawFramePointer = function(...args) {
      f.header.fieldc66[2] = 100;
      f.node.field164 = "replacement-header";
      f.header.field496[1] = "replacement-group";
      return pointer.apply(this, args);
    };
    run(f, 1);
    equal(f.node.field144, [9998, 64, 0]);
    equal(f.calls, [["node", "node"], ["header", "header"], ["lock", "group1", false, false],
      ["frame", 200], ["frame", 100], ["unlock", "replacement-group"]]);
  });
  await test("raw alignment: live pointer mutation and unsigned DWORD offsets", () => {
    const f = fixture(), raw = f.raw[0];
    f.header.fieldc66[0] = 0xffffffff;
    f.world.getRawFramePointer = (a, header, offset) => {
      equal([a === f.actor, header === f.groupHeader, offset], [true, true, 0xffffffff]);
      raw.points[3] = [0, NaN, -100];
      return raw;
    };
    run(f);
    equal(f.node.field144, [-64]);
  });
  await test("raw alignment: native point read order, no eager coordinate/rotation read", () => {
    const f = fixture(), reads = [];
    for (const ball of [3, 36]) {
      f.raw[0].points[ball] = new Proxy(f.raw[0].points[ball], {
        get(target, property) {
          if (property === "0" || property === "2") reads.push([ball, property]);
          if (property === "1") throw new Error("Y must not be read");
          return target[property];
        },
      });
    }
    Object.defineProperty(f.raw[0], "rotations", { get() { throw new Error("rotations"); } });
    run(f);
    equal(reads, [[36, "0"], [3, "0"], [36, "2"], [3, "2"]]);
  });
  await test("raw alignment: coordinate getter mutation is observed in native load order", () => {
    const f = fixture();
    Object.defineProperty(f.raw[0].points[36], "0", {
      get() {
        f.raw[0].points[3] = [0, 0, 100];
        return 0;
      },
    });
    run(f);
    equal(f.node.field144, [64]);
  });
  await test("raw alignment: final unlock key is read after the final heading store", () => {
    const f = fixture(), writes = [];
    f.node.field144 = new Proxy(f.node.field144, {
      set(target, index, value) {
        writes.push(value);
        f.header.field496 = ["post-store-group"];
        target[index] = value;
        return true;
      },
    });
    run(f);
    equal(writes, [0]);
    equal(f.calls.at(-1), ["unlock", "post-store-group"]);
  });
  await test("raw alignment: invalid final unlock observation preserves heading and lock", () => {
    const f = fixture(), old = f.node.field144;
    f.node.field144 = new Proxy(old, {
      set(target, index, value) {
        target[index] = value;
        f.header.field496[0] = null;
        return true;
      },
    });
    throws(() => run(f), "group key");
    equal(old, [0]);
    equal(f.calls.at(-1), ["frame", 0]);
  });
  await test("raw alignment: empty/reversed signed counts still lock/unlock without frame access", () => {
    for (const [ends, group] of [[[0], 0], [[3, 3], 1], [[3, -1], 1], [[-1], 0]]) {
      const f = fixture([], ends);
      delete f.node.field144;
      delete f.header.fieldc66;
      delete f.world.getRawFramePointer;
      const lock = f.world.lockRawFrameMemory;
      f.world.lockRawFrameMemory = function(...args) {
        lock.apply(this, args);
        f.header.field496[group] = "new-empty-group";
        return null;
      };
      run(f, group);
      equal(f.calls, [["node", "node"], ["header", "header"],
        ["lock", `group${group}`, false, false], ["unlock", "new-empty-group"]]);
    }
  });
  await test("raw alignment: typed arrays are live and signed cumulative ends validated", () => {
    const f = fixture();
    f.header.fieldae = new Int16Array([1]);
    f.header.fieldc66 = new Uint32Array([0]);
    f.node.field144 = new Int32Array([9998]);
    run(f);
    equal(Array.from(f.node.field144), [0]);
    for (const invalid of [32768, -32769, 1.5, undefined]) {
      const g = fixture();
      g.header.fieldae[0] = invalid;
      throws(() => run(g), "signed-short group end");
      equal(g.calls.length, 2);
    }
  });
  await test("raw alignment: callback exceptions propagate with no invented unlock", () => {
    for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
      "getRawFramePointer", "unlockRawFrameMemory"]) {
      const f = fixture(), error = new Error(name), reached = [];
      for (const callback of Object.keys(f.world)) {
        const original = f.world[callback];
        f.world[callback] = function(...args) {
          reached.push(callback);
          if (callback === name) throw error;
          return original.apply(this, args);
        };
      }
      equal(throws(() => run(f), name) === error, true);
      equal(reached.at(-1), name);
      equal(f.node.field144, [name === "unlockRawFrameMemory" ? 0 : 9998]);
    }
  });
  await test("raw alignment: missing/asynchronous callbacks fail only when reached", () => {
    for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
      "getRawFramePointer", "unlockRawFrameMemory"]) {
      for (const asynchronous of [false, true]) {
        const f = fixture();
        if (asynchronous) f.world[name] = () => Promise.resolve({});
        else delete f.world[name];
        throws(() => run(f), `${asynchronous ? "synchronous " : ""}${name}`);
        equal(f.calls.some(call => call[0] === "unlock"), false);
      }
    }
  });
  await test("raw alignment: observation failure preserves earlier stores and lock", () => {
    const f = fixture([frame(0, 100), frame(0, 100)]);
    f.raw[1].points[3][2] = 32768;
    throws(() => run(f), "signed-short coordinate");
    equal(f.node.field144, [64, 9998]);
    equal(f.calls.at(-1), ["frame", 100]);
    const g = fixture([frame(1, 1)]);
    const old = [9998];
    g.node.field144 = new Proxy(old, {
      set(target, index, value) { target[index] = value; g.node.field144 = null; return true; },
    });
    throws(() => run(g), "field144");
    equal(old, [32]);
    equal(g.calls.at(-1), ["frame", 0]);
  });
  await test("raw alignment: invalid inputs are not silently defaulted", () => {
    const f = fixture();
    for (const args of [["", 0, "cat"], ["node", -1, "cat"], ["node", 0.5, "cat"],
      ["node", 0, undefined], ["node", 0, "catz"]]) {
      throws(() => f.api.updateAlignment(...args), "requires");
    }
    equal(f.calls, []);
    for (const offset of [-1, 0x100000000, 1.5, undefined]) {
      const g = fixture();
      g.header.fieldc66[0] = offset;
      throws(() => run(g), "DWORD frame offset");
      equal(g.calls.at(-1), ["lock", "group0", false, false]);
    }
  });
}
