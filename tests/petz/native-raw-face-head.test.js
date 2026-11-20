import { createNativeRawFaceHead } from "/petz/native-raw-face-head.js";

export default async function runNativeRawFaceHeadTests(test, equal) {
  const check = (value, message = "assertion") => equal(Boolean(value), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
    return error;
  };
  const short = value => (value << 16) >> 16;
  const rules = {
    cat: { from: 29, to: 37, pivot: 24, targets: [37, 40, 7, 31, 30, 55, 56, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65] },
    dog: { from: 53, to: 55, pivot: 52, targets: [55, 56, 51, 39, 15, 63, 64, 17, 41, 65, 65] },
  };
  const raw = species => {
    const points = Array.from({ length: 67 }, () => [10, 20, 30]);
    points[rules[species].from] = [13, 24, 30];
    points[rules[species].pivot] = [100, 200, 300];
    return { points, rotations: Array.from({ length: 67 }, () => [-128, 127, 1]), fieldc: 71 };
  };
  function fixture(species = "cat") {
    const actor = {}, calls = [], groupHeader = {}, frame = raw(species);
    const params = { field118f0: 20, field74: Array(67).fill(0) };
    params.field74[0] = 8;
    const node = { field164: "root", fieldc: { field184: params }, field150: 67, field144: [99] };
    const header = { fieldae: [1], field496: ["group"], fieldc66: [14] }, frames = new Map([[14, frame]]);
    const world = {
      getRawFrameNode(a, key) {
        check(a === actor && this === world); calls.push(["node", key]); return node;
      },
      getRawModificationHeader(a, key) {
        check(a === actor && this === world); calls.push(["header", key]); return header;
      },
      lockRawFrameMemory(a, key, first, second) {
        check(a === actor && this === world); calls.push(["lock", key, first, second]); return groupHeader;
      },
      getRawFramePointer(a, group, offset) {
        check(a === actor && this === world && group === groupHeader);
        calls.push(["frame", offset]); return frames.get(offset);
      },
      unlockRawFrameMemory(a, key) {
        check(a === actor && this === world); calls.push(["unlock", key]);
      },
    };
    return { actor, calls, frame, frames, params, node, header, world, species,
      helper: createNativeRawFaceHead(actor, world) };
  }
  const run = (f, kind, amount = kind === "extendFace" ? 10 : 70, group = 0) =>
    f.helper[kind]("node-key", group, f.species, amount);
  const prefix = [["node", "node-key"], ["header", "root"], ["lock", "group", false, false]];
  const noUnlock = f => check(!f.calls.some(call => call[0] === "unlock"));
  const snapshot = frame => frame.points.map(point => [...point]);
  const expectedFace = (original, species, amount) => {
    const rule = rules[species], points = original.map(point => [...point]);
    const v = original[rule.from].map((value, axis) => short(value - original[rule.to][axis]));
    const length = Math.trunc(Math.sqrt(v.reduce((sum, value) => sum + value * value, 0)));
    const factor = (-BigInt(amount)) & 0xffffffffn;
    const delta = v.map(value => length ? short(Number(BigInt.asIntN(32, BigInt(value) * factor) / BigInt(length))) : value);
    for (const target of rule.targets) points[target] = points[target].map((value, axis) => short(value + delta[axis]));
    return points;
  };

  for (const species of ["cat", "dog"]) {
    for (const kind of ["extendFace", "enlargeHead"]) {
      await test(`${species} ${kind}: actor-first lifecycle, in-place identity and untouched rotation/metadata`, () => {
        const f = fixture(species), points = f.frame.points, point = points[kind === "extendFace" ? rules[species].to : 0];
        const before = snapshot(f.frame), rotations = f.frame.rotations, rotationValues = rotations.map(value => [...value]);
        equal(run(f, kind), undefined);
        equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
        check(points === f.frame.points && point === points[kind === "extendFace" ? rules[species].to : 0]);
        if (kind === "extendFace") equal(points, expectedFace(before, species, 10));
        else { equal(points[0], [55, 110, 165]); equal(points.slice(1), before.slice(1)); }
        check(f.frame.rotations === rotations); equal(rotations, rotationValues);
        equal(f.frame.fieldc, 71); equal(f.node.field144, [99]);
      });

      await test(`${species} ${kind}: empty, negative, and decreasing counts still lock/unlock`, () => {
        for (const ends of [[0], [-1], [-32768], [4, 2]]) {
          const f = fixture(species), group = ends.length - 1;
          f.header.fieldae = ends; f.header.field496 = ends.map(() => "group");
          delete f.header.fieldc66; delete f.world.getRawFramePointer; delete f.node.field150; delete f.params.field74;
          if (kind === "extendFace") delete f.node.fieldc;
          run(f, kind, undefined, group); equal(f.calls, [...prefix, ["unlock", "group"]]);
        }
      });

      await test(`${species} ${kind}: captures cumulative ends and offset pointer; rereads offset slots and unlock key`, () => {
        const f = fixture(species), offsets = [999, 14, 24];
        f.header.fieldae = [1, 3]; f.header.field496 = ["other", "group"]; f.header.fieldc66 = offsets;
        f.frames.set(34, raw(species));
        const resolve = f.world.getRawFramePointer;
        f.world.getRawFramePointer = function(...args) {
          const result = resolve.apply(this, args);
          f.header.fieldae = [0, 0]; f.header.field496[1] = "new-group";
          f.header.fieldc66 = [999, 999, 999]; offsets[2] = 34; f.node.field164 = "new-root";
          return result;
        };
        run(f, kind, undefined, 1);
        equal(f.calls, [...prefix, ["frame", 14], ["frame", 34], ["unlock", "new-group"]]);
      });

      await test(`${species} ${kind}: offset pointer acquired after lock`, () => {
        const f = fixture(species), lock = f.world.lockRawFrameMemory;
        f.header.fieldc66 = [];
        f.world.lockRawFrameMemory = function(...args) {
          const result = lock.apply(this, args); f.header.fieldc66 = [14]; return result;
        };
        run(f, kind); equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      });

      await test(`${species} ${kind}: repeated frame pointer consumes prior stores`, () => {
        const f = fixture(species), expected = fixture(species);
        f.header.fieldae = [2]; f.header.fieldc66 = [14, 14];
        run(f, kind); run(expected, kind); run(expected, kind);
        equal(f.frame.points, expected.frame.points);
      });

      await test(`${species} ${kind}: invalid next frame preserves completed frame and lock`, () => {
        const f = fixture(species), expected = fixture(species);
        f.header.fieldae = [2]; f.header.fieldc66 = [14];
        throws(() => run(f, kind), "fieldc66[1]"); run(expected, kind);
        equal(f.frame.points, expected.frame.points); noUnlock(f);
      });

      await test(`${species} ${kind}: malformed Y leaves X stored and Z untouched`, () => {
        const f = fixture(species), target = kind === "extendFace" ? rules[species].targets[1] : 0;
        f.frame.points[target][1] = 32768;
        throws(() => run(f, kind), "signed-short coordinate");
        equal(f.frame.points[target], [kind === "extendFace" ? 4 : 55, 32768, 30]); noUnlock(f);
      });

      await test(`${species} ${kind}: signed group/offset boundaries fail without cleanup`, () => {
        const f = fixture(species);
        throws(() => run(f, kind, undefined, -1), "negative fieldae"); equal(f.calls, prefix.slice(0, 2));
        const g = fixture(species); g.header.fieldae = [-1, 1]; g.header.field496 = ["other", "group"];
        throws(() => run(g, kind, undefined, 1), "negative fieldc66"); equal(g.calls, prefix);
        for (const offset of [-1, 0x100000000, .5]) {
          const h = fixture(species); h.header.fieldc66[0] = offset;
          throws(() => run(h, kind), "unsigned frame offset"); equal(h.calls, prefix);
        }
      });
    }

    await test(`${species} face: zero/negative amounts and extreme wrapped products`, () => {
      for (const amount of [0, -10, 1, 2147483647, -2147483648]) {
        const f = fixture(species); f.frame.points[rules[species].from] = [32767, -32768, 29111];
        f.frame.points[rules[species].to] = [-32768, 32767, -19000];
        const before = snapshot(f.frame);
        run(f, "extendFace", amount); equal(f.frame.points, expectedFace(before, species, amount));
      }
    });

    await test(`${species} face: squared length does not wrap i32; length truncates before division`, () => {
      for (const vector of [[1, 1, 1], [-32768, -32768, -32768], [3, -4, 0]]) {
        const f = fixture(species); f.frame.points[rules[species].from] = vector;
        f.frame.points[rules[species].to] = [0, 0, 0];
        const before = snapshot(f.frame);
        run(f, "extendFace", 32767); equal(f.frame.points, expectedFace(before, species, 32767));
      }
    });

    await test(`${species} face: zero length still writes all targets and ball65 twice`, () => {
      const f = fixture(species), writes = [];
      f.frame.points[rules[species].from] = [...f.frame.points[rules[species].to]];
      for (const target of new Set(rules[species].targets)) {
        const point = f.frame.points[target];
        f.frame.points[target] = new Proxy(point, { set(array, axis, value) {
          writes.push([target, Number(axis)]); array[axis] = value; return true;
        } });
      }
      const before = snapshot(f.frame); run(f, "extendFace", 0);
      equal(writes, rules[species].targets.flatMap(target => [0, 1, 2].map(axis => [target, axis])));
      equal(f.frame.points, before);
    });

    await test(`${species} face: source reads interleave from/to XYZ before any target store`, () => {
      const f = fixture(species), events = [], rule = rules[species];
      for (const ball of [rule.from, rule.to]) {
        const point = f.frame.points[ball];
        f.frame.points[ball] = new Proxy(point, {
          get(array, axis) { if (/^[012]$/.test(String(axis))) events.push(["read", ball, Number(axis)]); return array[axis]; },
          set(array, axis, value) { events.push(["write", ball, Number(axis)]); array[axis] = value; return true; },
        });
      }
      run(f, "extendFace");
      equal(events.slice(0, 6), [0, 1, 2].flatMap(axis => [["read", rule.from, axis], ["read", rule.to, axis]]));
      equal(events.slice(6, 8), [["read", rule.to, 0], ["write", rule.to, 0]]);
    });

    await test(`${species} face: missing source Z prevents every write; no owner/count required`, () => {
      const f = fixture(species); delete f.node.fieldc; delete f.node.field150;
      f.frame.points[rules[species].from][2] = undefined;
      const target = [...f.frame.points[rules[species].to]];
      throws(() => run(f, "extendFace"), "point[2]");
      equal(f.frame.points[rules[species].to], target); noUnlock(f);
    });

    await test(`${species} head: verified 21-entry membership table with no inferred species membership`, () => {
      const f = fixture(species); f.node.field150 = 21; f.params.field74 = Array.from({ length: 21 }, (_, i) => i);
      run(f, "enlargeHead");
      const included = new Set([8, 11, 12, 14, 15, 16, 17, 18, 20]);
      for (let i = 0; i < 21; i++) equal(f.frame.points[i], included.has(i) ? [55, 110, 165] : [10, 20, 30]);
    });

    await test(`${species} head: widened subtraction, i32 factor/product wrapping, signed division and short store`, () => {
      for (const [percent, balance] of [[100, 20], [0, 0], [-1, 0], [2147483647, -1], [-2147483648, 1]]) {
        const f = fixture(species); f.params.field118f0 = balance;
        f.frame.points[0] = [-32768, 32767, -101]; f.frame.points[rules[species].pivot] = [32767, -32768, 100];
        const original = [...f.frame.points[0]], pivot = [...f.frame.points[rules[species].pivot]];
        const factor = BigInt.asIntN(32, BigInt(percent) - BigInt(balance));
        const expected = original.map((value, axis) => short(pivot[axis] +
          Number(BigInt.asIntN(32, BigInt(value - pivot[axis]) * factor) / 100n)));
        run(f, "enlargeHead", percent); equal(f.frame.points[0], expected);
      }
    });

    await test(`${species} head: zero and negative ball counts never inspect points or mappings`, () => {
      for (const count of [0, -1, -2147483648]) {
        const f = fixture(species); f.node.field150 = count; f.frames.set(14, null); delete f.params.field74;
        run(f, "enlargeHead"); equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      }
    });

    await test(`${species} head: capture params before header callback, balance after callback and before lock`, () => {
      const f = fixture(species), get = f.world.getRawModificationHeader, lock = f.world.lockRawFrameMemory;
      f.world.getRawModificationHeader = function(...args) {
        f.params.field118f0 = 10;
        f.node.fieldc = { field184: { field118f0: 900, field74: Array(67).fill(8) } };
        return get.apply(this, args);
      };
      f.world.lockRawFrameMemory = function(...args) { f.params.field118f0 = 1000; return lock.apply(this, args); };
      run(f, "enlargeHead", 60); equal(f.frame.points[0], [55, 110, 165]);
    });

    await test(`${species} head: fieldc then field164 then field184 then header and balance load order`, () => {
      const f = fixture(species), events = [], receiver = f.node.fieldc, p = f.params, header = f.world.getRawModificationHeader;
      Object.defineProperty(f.node, "fieldc", { get() { events.push("owner"); return receiver; } });
      Object.defineProperty(f.node, "field164", { get() { events.push("memory"); return "root"; } });
      Object.defineProperty(receiver, "field184", { get() { events.push("params"); return p; } });
      Object.defineProperty(p, "field118f0", { get() { events.push("balance"); return 20; } });
      f.world.getRawModificationHeader = function(...args) { events.push("header"); return header.apply(this, args); };
      f.header.fieldae = [0]; run(f, "enlargeHead");
      equal(events, ["owner", "memory", "params", "header", "balance"]);
    });

    await test(`${species} head: ball count and owner/params/mapping reread after each completed ball`, () => {
      const f = fixture(species); f.node.field150 = 1;
      let z = f.frame.points[0][2];
      Object.defineProperty(f.frame.points[0], 2, { get: () => z, set(value) {
        z = value; f.node.field150 = 2;
        f.node.fieldc = { field184: { field118f0: 10000, field74: [0, 8] } };
      } });
      run(f, "enlargeHead"); equal(f.frame.points[0], [55, 110, 165]); equal(f.frame.points[1], [55, 110, 165]);
    });

    await test(`${species} head: count shrink and nonmembers skip unread data`, () => {
      const f = fixture(species); f.node.field150 = 2; f.params.field74 = [0];
      Object.defineProperty(f.params.field74, 0, { get() { f.node.field150 = 0; return 0; } });
      f.frames.set(14, null); run(f, "enlargeHead");
      equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
    });

    await test(`${species} head: pivot reread per axis and each later ball, no snapshot`, () => {
      const f = fixture(species); f.node.field150 = 2; f.params.field74 = [8, 8];
      const pivot = f.frame.points[rules[species].pivot]; let x = f.frame.points[0][0];
      Object.defineProperty(f.frame.points[0], 0, { get: () => x, set(value) {
        x = value; pivot[0] = 200; pivot[1] = 400;
      } });
      run(f, "enlargeHead"); equal(f.frame.points[0], [55, 210, 165]); equal(f.frame.points[1], [105, 210, 165]);
    });

    await test(`${species} head: pivot target alias is valid and still writes`, () => {
      const f = fixture(species), pivot = rules[species].pivot, writes = [];
      f.params.field74.fill(0); f.params.field74[pivot] = 8;
      const point = f.frame.points[pivot];
      f.frame.points[pivot] = new Proxy(point, { set(array, axis, value) {
        writes.push(Number(axis)); array[axis] = value; return true;
      } });
      run(f, "enlargeHead", -2147483648); equal(point, [100, 200, 300]); equal(writes, [0, 1, 2]);
    });

    await test(`${species} head: invalid mapping preserves prior ball stores and lock`, () => {
      for (const mapping of [-1, 21, 2147483647, undefined]) {
        const f = fixture(species); f.node.field150 = 2; f.params.field74 = [8, mapping];
        throws(() => run(f, "enlargeHead"), mapping === undefined ? "field74[1]" : "head flags");
        equal(f.frame.points[0], [55, 110, 165]); equal(f.frame.points[1], [10, 20, 30]); noUnlock(f);
      }
    });
  }

  await test("head: missing captured balance fails before lock even for empty groups", () => {
    const f = fixture(); f.header.fieldae = [0]; delete f.params.field118f0;
    throws(() => run(f, "enlargeHead"), "field118f0"); equal(f.calls, prefix.slice(0, 2));
  });
  await test("face/head: synchronous callbacks only and original exceptions propagate without cleanup", () => {
    for (const kind of ["extendFace", "enlargeHead"]) {
      for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory", "getRawFramePointer", "unlockRawFrameMemory"]) {
        const f = fixture(); f.world[name] = () => Promise.resolve({});
        throws(() => run(f, kind), `synchronous ${name}`);
      }
      const f = fixture(), error = new Error("resolver failure");
      f.world.getRawFramePointer = () => { throw error; };
      check(throws(() => run(f, kind), "resolver failure") === error); equal(f.calls, prefix);
    }
  });
  await test("face/head: typed arrays and unsigned-high offsets accepted", () => {
    for (const kind of ["extendFace", "enlargeHead"]) {
      const f = fixture(); f.header.fieldae = new Int16Array([1]);
      f.header.fieldc66 = new Uint32Array([0xffffffff]); f.frames.set(0xffffffff, f.frame);
      f.params.field74 = new Int32Array(f.params.field74);
      f.frame.points = f.frame.points.map(point => new Int16Array(point));
      run(f, kind); equal([...f.frame.points[kind === "extendFace" ? 37 : 0]], kind === "extendFace" ? [4, 12, 30] : [55, 110, 165]);
    }
  });
}
