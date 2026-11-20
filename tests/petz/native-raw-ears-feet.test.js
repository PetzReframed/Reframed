import { createNativeRawEarsFeet } from "/petz/native-raw-ears-feet.js";

export default async function runNativeRawEarsFeetTests(test, equal) {
  const check = (condition, message = "assertion") => equal(Boolean(condition), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
  };
  const pairs = {
    cat: {
      extendEars: [[24, 9], [24, 11]],
      enlargeFeet: [[23, 19], [23, 20], [23, 21], [22, 16], [22, 17], [22, 18],
        [42, 52], [42, 53], [42, 54], [41, 49], [41, 50], [41, 51]],
    },
    dog: {
      extendEars: [[52, 5], [52, 29], [5, 6], [29, 30]],
      enlargeFeet: [[37, 33], [37, 34], [37, 35], [13, 9], [13, 10], [13, 11],
        [36, 44], [36, 45], [36, 46], [12, 20], [12, 21], [12, 22]],
    },
  };
  // Independent exact integer oracle: x86 low-product and signed division.
  const projection = (origin, target, percent) =>
    Number(BigInt.asIntN(16, BigInt(origin) +
      BigInt.asIntN(32, (BigInt(target) - BigInt(origin)) * BigInt(percent)) / 100n));
  const raw = () => ({
    points: Array.from({ length: 67 }, (_, i) => [i * 71 - 1200, 2700 - i * 103, i * 137 - 1700]),
    rotations: Array.from({ length: 67 }, (_, i) => [i - 60, 127 - i, -128 + i]),
    fieldc: 19,
  });
  function fixture() {
    const actor = {}, calls = [], groupHeader = {};
    const params = { field118f8: 7 };
    const node = { field164: "root", fieldc: { field184: params }, field144: [123] };
    const header = { fieldae: [1], field496: ["group"], fieldc66: [14] };
    const frames = new Map([[14, raw()]]);
    const world = {
      getRawFrameNode(a, key) {
        check(a === actor && this === world); calls.push(["node", key]); return node;
      },
      getRawModificationHeader(a, key) {
        check(a === actor && this === world); calls.push(["header", key]); return header;
      },
      lockRawFrameMemory(a, key, one, two) {
        check(a === actor && this === world); calls.push(["lock", key, one, two]); return groupHeader;
      },
      getRawFramePointer(a, group, offset) {
        check(a === actor && this === world && group === groupHeader);
        calls.push(["frame", offset]); return frames.get(offset);
      },
      unlockRawFrameMemory(a, key) {
        check(a === actor && this === world); calls.push(["unlock", key]);
      },
    };
    return { actor, calls, groupHeader, params, node, header, frames, world,
      frame: frames.get(14), api: createNativeRawEarsFeet(actor, world) };
  }
  const prefix = [["node", "node-key"], ["header", "root"], ["lock", "group", false, false]];
  const noUnlock = f => check(!f.calls.some(call => call[0] === "unlock"));
  const oracle = (points, rows, percent) => {
    const result = points.map(point => [...point]);
    for (const [anchor, target] of rows) {
      for (let axis = 0; axis < 3; axis++) {
        result[target][axis] = projection(result[anchor][axis], result[target][axis], percent);
      }
    }
    return result;
  };

  for (const species of ["cat", "dog"]) {
    for (const kind of ["extendEars", "enlargeFeet"]) {
      const rows = pairs[species][kind], feet = kind === "enlargeFeet";
      const run = (f, percent = 120, group = 0) => f.api[kind]("node-key", group, species, percent);
      const label = `${species} ${kind}`;

      await test(`${label}: live actor-first lifecycle, exact targets, no metadata edits`, () => {
        const f = fixture(), points = f.frame.points, identities = [...points];
        const expected = oracle(points, rows, feet ? 113 : 120);
        const rotations = f.frame.rotations.map(p => [...p]);
        equal(run(f), undefined);
        equal(f.frame.points, expected);
        check(f.frame.points === points && points.every((point, i) => point === identities[i]));
        equal(f.frame.rotations, rotations); equal(f.frame.fieldc, 19); equal(f.node.field144, [123]);
        equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      });

      await test(`${label}: negative, zero, neutral, large and overflowing products`, () => {
        for (const percent of [-2147483648, -150, -1, 0, 1, 33, 100, 101, 150, 2147483647]) {
          const f = fixture(); f.params.field118f8 = 0;
          for (let i = 0; i < f.frame.points.length; i++) {
            f.frame.points[i] = i % 2 ? [32767, -32768, -1] : [-32768, 32767, 2];
          }
          const expected = oracle(f.frame.points, rows, percent);
          run(f, percent); equal(f.frame.points, expected, `percent ${percent}`);
        }
      });

      await test(`${label}: direct neutral invocation still observes and stores every target`, () => {
        const f = fixture(); f.params.field118f8 = 0;
        const writes = [];
        for (const [, target] of rows) {
          f.frame.points[target] = new Proxy(f.frame.points[target], {
            set(point, axis, value) { writes.push([target, Number(axis)]); point[axis] = value; return true; },
          });
        }
        run(f, 100);
        equal(writes, rows.flatMap(([, target]) => [0, 1, 2].map(axis => [target, axis])));
      });

      await test(`${label}: empty and decreasing groups still lock and unlock`, () => {
        for (const end of [0, -1, -32768]) {
          const f = fixture(); f.header.fieldae[0] = end;
          delete f.header.fieldc66; delete f.world.getRawFramePointer;
          run(f); equal(f.calls, [...prefix, ["unlock", "group"]]);
        }
        const f = fixture(); f.header.fieldae = [2, 1]; f.header.field496 = ["other", "group"];
        delete f.header.fieldc66; run(f, 120, 1);
        equal(f.calls, [...prefix, ["unlock", "group"]]);
      });

      await test(`${label}: signed cumulative ends select only the requested group`, () => {
        const f = fixture(); f.header.fieldae = new Int16Array([1, 3]);
        f.header.field496 = ["unvisited", "group"]; f.header.fieldc66 = new Uint32Array([999, 14, 24]);
        f.frames.set(24, raw());
        run(f, 120, 1);
        equal(f.calls, [...prefix, ["frame", 14], ["frame", 24], ["unlock", "group"]]);
        equal(f.frames.get(24).points, f.frame.points);
      });

      await test(`${label}: captured counts survive lock changes; offsets and unlock key stay live`, () => {
        const f = fixture(); f.header.fieldae = [2]; f.header.fieldc66 = [14, 999];
        f.frames.set(24, raw());
        const lock = f.world.lockRawFrameMemory;
        f.world.lockRawFrameMemory = function (...args) {
          f.header.fieldae[0] = 0; return lock.apply(this, args);
        };
        const pointer = f.world.getRawFramePointer;
        f.world.getRawFramePointer = function (...args) {
          f.header.fieldc66[1] = 24; f.header.field496[0] = "changed";
          return pointer.apply(this, args);
        };
        run(f);
        equal(f.calls, [...prefix, ["frame", 14], ["frame", 24], ["unlock", "changed"]]);
      });

      await test(`${label}: repeated raw offsets mutate the same frame twice`, () => {
        const f = fixture(); f.header.fieldae = [2]; f.header.fieldc66 = [14, 14];
        const effective = feet ? 113 : 120;
        const expected = oracle(oracle(f.frame.points, rows, effective), rows, effective);
        run(f); equal(f.frame.points, expected);
      });

      await test(`${label}: only reached coordinates required, rotations and unrelated balls absent`, () => {
        const f = fixture(); delete f.frame.rotations; delete f.node.field144;
        const needed = new Set(rows.flat());
        for (let i = 0; i < f.frame.points.length; i++) {
          if (!needed.has(i)) f.frame.points[i] = undefined;
        }
        if (!feet) delete f.node.fieldc;
        run(f); check(f.calls.at(-1)[0] === "unlock");
      });

      await test(`${label}: typed signed-short views preserve aliases and short stores`, () => {
        const f = fixture(); f.params.field118f8 = 0;
        f.frame.points = f.frame.points.map(point => new Int16Array(point));
        const [anchor, target] = rows[0];
        f.frame.points[target] = f.frame.points[anchor];
        const shared = f.frame.points[anchor], initial = [...shared];
        run(f, -2147483648);
        equal([...shared], initial);
        check(f.frame.points[anchor] === f.frame.points[target]);
      });

      await test(`${label}: signed table and unsigned offset validation, no silent clamping`, () => {
        for (const end of [32768, -32769, 1.5, undefined]) {
          const f = fixture(); f.header.fieldae[0] = end;
          throws(() => run(f), end === undefined ? "fieldae[0]" : "signed group end");
          check(!f.calls.some(call => call[0] === "lock"));
        }
        for (const offset of [-1, 0x100000000, 1.5]) {
          const f = fixture(); f.header.fieldc66[0] = offset;
          throws(() => run(f), "unsigned frame offset"); noUnlock(f);
        }
        const f = fixture(); f.header.fieldc66[0] = 0xffffffff;
        f.frames.set(0xffffffff, f.frame); run(f);
        equal(f.calls[3], ["frame", 0xffffffff]);
      });

      await test(`${label}: negative table accesses reject after native preceding observations`, () => {
        const f = fixture(); throws(() => run(f, 120, -1), "negative fieldae");
        equal(f.calls, prefix.slice(0, 2));
        const g = fixture(); g.header.fieldae = [-1, 1]; g.header.field496 = ["other", "group"];
        throws(() => run(g, 120, 1), "negative fieldc66"); noUnlock(g);
        equal(g.calls, prefix);
      });

      await test(`${label}: missing later coordinate preserves earlier stores and lock`, () => {
        const f = fixture(), [anchor, target] = rows[0];
        const old = [...f.frame.points[target]], origin = f.frame.points[anchor][0];
        f.frame.points[target][1] = undefined;
        throws(() => run(f), "point[1]");
        equal(f.frame.points[target][0], projection(origin, old[0], feet ? 113 : 120));
        equal(f.frame.points[target][2], old[2]); noUnlock(f);
      });

      await test(`${label}: callback failures preserve original error and reached locks`, () => {
        for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
          "getRawFramePointer", "unlockRawFrameMemory"]) {
          const f = fixture(), marker = new Error(name);
          f.world[name] = () => { throw marker; };
          let actual; try { run(f); } catch (error) { actual = error; }
          check(actual === marker);
          if (name !== "unlockRawFrameMemory") noUnlock(f);
        }
      });

      await test(`${label}: missing and asynchronous callbacks never silently succeed`, () => {
        for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
          "getRawFramePointer", "unlockRawFrameMemory"]) {
          const f = fixture(); delete f.world[name]; throws(() => run(f), `requires ${name}`);
          const g = fixture(); g.world[name] = () => Promise.resolve({});
          throws(() => run(g), `synchronous ${name}`);
        }
      });

      await test(`${label}: every coordinate read/store follows x86 ordering`, () => {
        const f = fixture(), log = [];
        f.frame.points = f.frame.points.map((point, ball) => new Proxy(point, {
          get(array, axis) {
            if (["0", "1", "2"].includes(axis)) log.push(["read", ball, Number(axis)]);
            return array[axis];
          },
          set(array, axis, value) {
            log.push(["write", ball, Number(axis)]); array[axis] = value; return true;
          },
        }));
        run(f);
        const expected = [];
        rows.forEach(([anchor, target], index) => {
          for (let axis = 0; axis < 3; axis++) {
            const order = feet && index === 0 && axis === 0 ? [target, anchor] : [anchor, target];
            expected.push(...order.map(ball => ["read", ball, axis]), ["write", target, axis]);
          }
        });
        equal(log, expected);
      });

      await test(`${label}: axis writes affect later live anchor reads`, () => {
        const f = fixture(), [anchor, target] = rows[0];
        f.frame.points[anchor] = [10, 20, 30]; f.frame.points[target] = [40, 50, 60];
        f.frame.points[target] = new Proxy(f.frame.points[target], {
          set(point, axis, value) {
            point[axis] = value;
            if (axis === "0") f.frame.points[anchor][1] = 500;
            if (axis === "1") f.frame.points[anchor][2] = -500;
            return true;
          },
        });
        run(f);
        equal(f.frame.points[target], [projection(10, 40, feet ? 113 : 120),
          projection(500, 50, feet ? 113 : 120), projection(-500, 60, feet ? 113 : 120)]);
      });

      if (feet) {
        await test(`${label}: native params/header/balance/end observation order and capture`, () => {
          const f = fixture(), log = [], captured = f.params;
          Object.defineProperty(f.node, "field164", { get() { log.push("root"); return "root"; } });
          Object.defineProperty(f.node, "fieldc", { get() {
            log.push("owner"); return { get field184() { log.push("params"); return captured; } };
          } });
          Object.defineProperty(captured, "field118f8", { get() { log.push("balance"); return 7; } });
          Object.defineProperty(f.header.fieldae, 0, { get() { log.push("end"); return 0; } });
          const getHeader = f.world.getRawModificationHeader;
          f.world.getRawModificationHeader = function (...args) {
            log.push("header"); return getHeader.apply(this, args);
          };
          run(f); equal(log, ["root", "owner", "params", "header", "balance", "end"]);
        });

        await test(`${label}: header lookup cannot replace captured params, lock cannot change balance`, () => {
          const f = fixture(), captured = f.params;
          const header = f.world.getRawModificationHeader;
          f.world.getRawModificationHeader = function (...args) {
            f.node.fieldc = { field184: { field118f8: 99 } };
            return header.apply(this, args);
          };
          const lock = f.world.lockRawFrameMemory;
          f.world.lockRawFrameMemory = function (...args) {
            captured.field118f8 = -100; return lock.apply(this, args);
          };
          const expected = oracle(f.frame.points, rows, 113);
          run(f); equal(f.frame.points, expected);
        });

        await test(`${label}: empty groups still require balance, not raw frames`, () => {
          const f = fixture(); f.header.fieldae = [0]; delete f.params.field118f8;
          throws(() => run(f), "field118f8"); equal(f.calls, prefix.slice(0, 2));
          const g = fixture(); delete g.node.fieldc;
          throws(() => run(g), "node.fieldc"); equal(g.calls, prefix.slice(0, 1));
        });

        await test(`${label}: effective percentage subtraction wraps signed 32-bit`, () => {
          for (const [percent, balance] of [[2147483647, -1], [-2147483648, 1], [100, 25]]) {
            const f = fixture(); f.params.field118f8 = balance;
            const effective = Number(BigInt.asIntN(32, BigInt(percent) - BigInt(balance)));
            const expected = oracle(f.frame.points, rows, effective);
            run(f, percent); equal(f.frame.points, expected);
          }
        });

        await test(`${label}: helper keeps live XYZ pointers and never short-narrows differences`, () => {
          const f = fixture(); f.params.field118f8 = 0;
          const [anchor, target] = rows[5];
          f.frame.points[anchor] = [-32768, -32768, -32768];
          f.frame.points[target] = new Proxy([32767, 32767, 32767], {
            set(point, axis, value) {
              point[axis] = value;
              if (axis === "0") f.frame.points[anchor][1] = 123;
              return true;
            },
          });
          run(f, 50);
          equal(f.frame.points[target], [-1, 16445, -1]);
        });

        await test(`${label}: failure in helper keeps all five inline projections`, () => {
          const f = fixture(), expected = oracle(f.frame.points, rows.slice(0, 5), 113);
          f.frame.points[rows[5][1]][0] = undefined;
          throws(() => run(f), "point[0]");
          for (const [, target] of rows.slice(0, 5)) equal(f.frame.points[target], expected[target]);
          noUnlock(f);
        });
      }
    }
  }

  await test("dog ears: tips project around already-mutated roots, not original roots", () => {
    const f = fixture();
    for (const [ball, x] of [[52, 10], [5, 30], [29, 30], [6, 50], [30, 50]]) {
      f.frame.points[ball] = [x, x, x];
    }
    f.api.extendEars("node-key", 0, "dog", 120);
    equal(f.frame.points[5], [34, 34, 34]); equal(f.frame.points[29], [34, 34, 34]);
    equal(f.frame.points[6], [53, 53, 53]); equal(f.frame.points[30], [53, 53, 53]);
  });

  await test("ear/feet API rejects unknown species without invoking native world", () => {
    for (const name of ["extendEars", "enlargeFeet"]) {
      const f = fixture(); throws(() => f.api[name]("node-key", 0, "ferret", 120), "cat/dog species");
      equal(f.calls, []);
    }
  });
}
