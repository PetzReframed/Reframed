import { createNativeRawBallModifiers } from "/petz/native-raw-ball-modifiers.js";

export default async function runNativeRawBallModifiersTests(test, equal) {
  const check = (condition, message = "assertion") => equal(Boolean(condition), true, message);
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    check(error instanceof Error, `Expected ${text}`);
    check(error.message.includes(text), error.message);
    return error;
  };
  const move = (target = 1, x = 10, y = 20, z = 30, reference = 0) =>
    ({ field0: target, field4: x, field8: y, fieldc: z, field10: reference });
  const project = (anchor = 0, target = 1, percent = 50) =>
    ({ field0: anchor, field4: target, field8: percent });
  const raw = () => ({ points: [[100, 200, 300], [10, 20, 30]], rotations: [[0, 0, 0], [0, 0, 0]], fieldc: 31 });
  function fixture() {
    const actor = {}, calls = [], groupHeader = {};
    const params = { field12904: 1, field12908: [move()], field1b26c: 1, field1b270: [project()] };
    const node = { field164: "root", fieldc: { field184: params }, field150: 2, field144: [17] };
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
    return { actor, node, params, header, frames, world, calls, frame: frames.get(14),
      helper: createNativeRawBallModifiers(actor, world) };
  }
  const run = (f, kind, group = 0) => f.helper[kind]("node-key", group);
  const prefix = [["node", "node-key"], ["header", "root"], ["lock", "group", false, false]];
  const noUnlock = f => check(!f.calls.some(call => call[0] === "unlock"));
  const short = value => (value << 16) >> 16;

  for (const kind of ["moveBallz", "projectBallz"]) {
    await test(`${kind}: actor-first live group lifecycle and untouched metadata`, () => {
      const f = fixture(), points = f.frame.points, target = points[1];
      equal(run(f, kind), undefined);
      equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      equal(target, kind === "moveBallz" ? [20, 40, 60] : [55, 110, 165]);
      check(f.frame.points === points && points[1] === target);
      equal(f.frame.fieldc, 31); equal(f.node.field144, [17]);
    });

    await test(`${kind}: empty and negative frame counts still lock and unlock`, () => {
      for (const end of [0, -1, -32768]) {
        const f = fixture(); f.header.fieldae = [end]; delete f.node.fieldc;
        delete f.header.fieldc66; delete f.world.getRawFramePointer;
        run(f, kind); equal(f.calls, [...prefix, ["unlock", "group"]]);
      }
    });

    await test(`${kind}: positive group uses cumulative signed ends, not absolute count`, () => {
      const f = fixture(); f.header.fieldae = [1, 3]; f.header.field496 = ["other", "group"];
      f.header.fieldc66 = [999, 14, 24]; f.frames.set(24, raw());
      run(f, kind, 1);
      equal(f.calls, [...prefix, ["frame", 14], ["frame", 24], ["unlock", "group"]]);
      equal(f.frames.get(24).points[1], f.frame.points[1]);
    });

    await test(`${kind}: decreasing ends do not visit offsets`, () => {
      const f = fixture(); f.header.fieldae = [3, 1]; f.header.field496 = ["other", "group"];
      delete f.header.fieldc66; delete f.node.fieldc; run(f, kind, 1);
      equal(f.calls, [...prefix, ["unlock", "group"]]);
    });

    await test(`${kind}: negative group is unsupported at table access, after header capture`, () => {
      const f = fixture(); f.header.fieldae[-1] = 0;
      throws(() => run(f, kind, -1), "negative fieldae");
      equal(f.calls, prefix.slice(0, 2));
    });

    await test(`${kind}: negative cumulative start is not clamped`, () => {
      const f = fixture(); f.header.fieldae = [-1, 1]; f.header.field496 = ["other", "group"];
      throws(() => run(f, kind, 1), "negative fieldc66"); equal(f.calls, prefix);
    });

    await test(`${kind}: captured root header, live unlock group slot`, () => {
      const f = fixture(), lock = f.world.lockRawFrameMemory;
      f.world.lockRawFrameMemory = function(...args) {
        const result = lock.apply(this, args);
        f.node.field164 = "replacement-root"; f.header.field496 = ["replacement-group"];
        return result;
      };
      run(f, kind);
      equal(f.calls, [...prefix, ["frame", 14], ["unlock", "replacement-group"]]);
    });

    await test(`${kind}: zero or negative row count requires no row/frame contents`, () => {
      for (const count of [0, -1, -2147483648]) {
        const f = fixture(); f.params.field12904 = f.params.field1b26c = count;
        delete f.params.field12908; delete f.params.field1b270;
        f.frames.set(14, null); delete f.node.field150;
        run(f, kind); equal(f.calls, [...prefix, ["frame", 14], ["unlock", "group"]]);
      }
    });

    await test(`${kind}: successive rows and aliased frames consume prior stores`, () => {
      const f = fixture(); f.params.field12904 = f.params.field1b26c = 2;
      f.params.field12908.push(move()); f.params.field1b270.push(project());
      f.header.fieldae = [2]; f.header.fieldc66 = [14, 14];
      run(f, kind);
      equal(f.frame.points[1], kind === "moveBallz" ? [50, 100, 150] : [95, 189, 284]);
    });

    await test(`${kind}: failure in second row preserves first row and group lock`, () => {
      const f = fixture(); f.params.field12904 = f.params.field1b26c = 2;
      throws(() => run(f, kind), "rows[1]");
      equal(f.frame.points[1], kind === "moveBallz" ? [20, 40, 60] : [55, 110, 165]); noUnlock(f);
    });

    await test(`${kind}: invalid y preserves completed x store`, () => {
      const f = fixture(); f.frame.points[1][1] = 32768;
      throws(() => run(f, kind), "signed-short coordinate");
      equal(f.frame.points[1], [kind === "moveBallz" ? 20 : 55, 32768, 30]); noUnlock(f);
    });

    await test(`${kind}: params receiver is reread after a row's stores`, () => {
      const f = fixture(), point = f.frame.points[1];
      let z = point[2];
      Object.defineProperty(point, 2, { get: () => z, set(value) {
        z = value;
        f.node.fieldc = { field184: { field12904: 2, field12908: [null, move(1, 1, 2, 3)],
          field1b26c: 2, field1b270: [null, project(0, 1, 0)] } };
      } });
      run(f, kind);
      equal([...point], kind === "moveBallz" ? [21, 42, 63] : [100, 200, 300]);
    });

    await test(`${kind}: reached callback failures propagate without cleanup`, () => {
      for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
        "getRawFramePointer", "unlockRawFrameMemory"]) {
        const f = fixture(), marker = new Error(name);
        f.world[name] = () => { throw marker; };
        check(throws(() => run(f, kind), name) === marker); noUnlock(f);
      }
    });

    await test(`${kind}: reached callbacks must exist and be synchronous`, () => {
      for (const name of ["getRawFrameNode", "getRawModificationHeader", "lockRawFrameMemory",
        "getRawFramePointer", "unlockRawFrameMemory"]) {
        const absent = fixture(); delete absent.world[name];
        throws(() => run(absent, kind), name); noUnlock(absent);
        const async = fixture(); async.world[name] = () => Promise.resolve({});
        throws(() => run(async, kind), `synchronous ${name}`); noUnlock(async);
      }
    });

    await test(`${kind}: no eager validation of later offsets or rows`, () => {
      const f = fixture(); f.header.fieldae = [2]; f.header.fieldc66 = [14, 0xffffffff];
      Object.defineProperty(f.params, kind === "moveBallz" ? "field12908" : "field1b270", {
        get() { f.frames.set(0xffffffff, f.frame); return kind === "moveBallz" ? [move()] : [project()]; },
      });
      run(f, kind); check(f.calls.some(call => call[0] === "frame" && call[1] === 0xffffffff));
    });
  }

  await test("move/project: native fieldc capture differs around frame offset resolution", () => {
    for (const kind of ["moveBallz", "projectBallz"]) {
      const f = fixture();
      Object.defineProperty(f.header.fieldc66, 0, { get() {
        f.node.fieldc = { field184: { field12904: 0, field1b26c: 0 } }; return 14;
      } });
      run(f, kind);
      equal(f.frame.points[1], kind === "moveBallz" ? [20, 40, 60] : [10, 20, 30]);
    }
  });

  await test("move/project: only Move rereads field184 between count and row", () => {
    for (const kind of ["moveBallz", "projectBallz"]) {
      const f = fixture(), field = kind === "moveBallz" ? "field12904" : "field1b26c";
      Object.defineProperty(f.params, field, { get() {
        f.node.fieldc.field184 = { field12904: 1, field12908: [move(1, 1, 2, 3)],
          field1b26c: 1, field1b270: [project(0, 1, 0)] }; return 1;
      } });
      run(f, kind);
      equal(f.frame.points[1], kind === "moveBallz" ? [11, 22, 33] : [55, 110, 165]);
    }
  });

  await test("move: offsets, reference, rotation bytes 0/2/1, target, XYZ read/store ordering", () => {
    const f = fixture(), events = [], row = f.params.field12908[0];
    for (const key of ["field4", "field8", "fieldc", "field10", "field0"]) {
      const value = row[key]; Object.defineProperty(row, key, { get() { events.push(key); return value; } });
    }
    const rotation = f.frame.rotations[0], point = f.frame.points[1];
    for (let axis = 0; axis < 3; axis++) {
      Object.defineProperty(rotation, axis, { get() { events.push(`r${axis}`); return 0; } });
      let value = point[axis];
      Object.defineProperty(point, axis, { get() { events.push(`p${axis}`); return value; },
        set(next) { events.push(`s${axis}`); value = next; } });
    }
    run(f, "moveBallz");
    equal(events, ["field4", "field8", "fieldc", "field10", "r0", "r2", "r1",
      "field0", "p0", "s0", "p1", "s1", "p2", "s2"]);
  });

  await test("move: rotation reads can change the live target after row capture", () => {
    const f = fixture(); Object.defineProperty(f.frame.rotations[0], 1, { get() {
      f.params.field12908[0].field0 = 0; return 0;
    } });
    run(f, "moveBallz"); equal(f.frame.points, [[110, 220, 330], [10, 20, 30]]);
  });

  await test("move: signed-32 offsets, signed-short wrap and no baseballcount guard", () => {
    const f = fixture(); delete f.node.field150;
    f.params.field12908 = [move(1, 2147483647, -2147483648, 65536)];
    f.frame.points[1] = [32767, -32768, -1];
    run(f, "moveBallz"); equal(f.frame.points[1], [32766, -32768, -1]);
  });

  await test("move: fixed-point x86 rotation order, signed shifts and multiply overflow", () => {
    const round = n => n < 0 ? -Math.floor(-n + .5) : Math.floor(n + .5);
    function stage(a, b, angle) {
      if (!angle) return [a, b];
      const c = round(Math.cos(angle * Math.PI / 128) * 256);
      const s = round(Math.sin(angle * Math.PI / 128) * 256);
      return [(Math.imul(c, a) + Math.imul(s, b)) >> 8,
        (Math.imul(c, b) - Math.imul(s, a)) >> 8];
    }
    for (const rotation of [[0, 64, 0], [0, 0, 64], [64, 0, 0], [-128, 127, -1], [31, -17, 59]]) {
      for (const xyz of [[100, 200, 300], [-1, -1, -1], [2147483647, -2147483648, 2147483646]]) {
        const f = fixture(); f.params.field12908 = [move(1, ...xyz)];
        f.frame.rotations[0] = rotation;
        let [x, y, z] = xyz;
        [x, z] = stage(x, z, rotation[1]); [x, y] = stage(x, y, rotation[2]); [y, z] = stage(y, z, rotation[0]);
        run(f, "moveBallz"); equal(f.frame.points[1], [short(10 + x), short(20 + y), short(30 + z)]);
      }
    }
  });

  await test("move: negative reference and target are unsupported, not clamped", () => {
    for (const field of ["field10", "field0"]) {
      const f = fixture(); f.params.field12908[0][field] = -1;
      throws(() => run(f, "moveBallz"), "negative"); noUnlock(f);
    }
  });

  await test("project: signed upper-only guards short circuit missing fields", () => {
    for (const [count, row] of [[2, { field0: 2 }], [-1, { field0: 0 }],
      [0, { field0: 0 }], [2, { field0: 0, field4: 2 }]]) {
      const f = fixture(); f.node.field150 = count; f.params.field1b270 = [row];
      delete f.frame.points; run(f, "projectBallz"); check(f.calls.at(-1)[0] === "unlock");
    }
  });

  await test("project: baseballcount is captured once per row before target read", () => {
    const f = fixture(); let reads = 0;
    Object.defineProperty(f.node, "field150", { get() { reads++; return reads === 1 ? 2 : 0; } });
    run(f, "projectBallz"); equal(reads, 1); equal(f.frame.points[1], [55, 110, 165]);
  });

  await test("project: negative indices that pass signed guards fail only on pointer access", () => {
    for (const row of [project(-1, 1), project(0, -1)]) {
      const f = fixture(), events = []; f.params.field1b270 = [row];
      Object.defineProperty(row, "field8", { get() { events.push("percent"); return 50; } });
      throws(() => run(f, "projectBallz"), "negative points"); equal(events, ["percent"]); noUnlock(f);
    }
    const f = fixture(); f.node.field150 = -2; f.params.field1b270 = [project(-1, -1)];
    run(f, "projectBallz"); equal(f.frame.points, [[100, 200, 300], [10, 20, 30]]);
  });

  await test("project: signed multiply wraps before division, truncation is toward zero", () => {
    for (const percent of [0, 1, -1, 33, 100, 101, 100000, 2147483647, -2147483648]) {
      const f = fixture(); f.params.field1b270 = [project(0, 1, percent)];
      f.frame.points = [[-32768, 32767, 10], [32767, -32768, 9]];
      const expected = f.frame.points[0].map((a, axis) =>
        short(a + Math.trunc(Math.imul(f.frame.points[1][axis] - a, percent) / 100)));
      run(f, "projectBallz"); equal(f.frame.points[1], expected);
    }
  });

  await test("project: anchor-target identity is not skipped and coordinates stay live", () => {
    const f = fixture(); f.params.field1b270 = [project(1, 1, -2147483648)];
    const point = f.frame.points[1], events = [];
    for (let axis = 0; axis < 3; axis++) {
      let value = point[axis];
      Object.defineProperty(point, axis, { get() { events.push(`r${axis}`); return value; },
        set(next) { events.push(`w${axis}`); value = next; } });
    }
    run(f, "projectBallz");
    equal(events, ["r0", "r0", "w0", "r1", "r1", "w1", "r2", "r2", "w2"]);
  });

  await test("project: per-axis alias effects and captured points survive table replacement", () => {
    const f = fixture(), from = f.frame.points[0], to = f.frame.points[1];
    let x = to[0];
    Object.defineProperty(to, 0, { get: () => x, set(value) {
      x = value; from[1] = 1000; f.frame.points = [raw().points[0], raw().points[1]];
    } });
    run(f, "projectBallz");
    equal([...to], [55, 510, 165]); equal(f.frame.points[1], [10, 20, 30]);
  });

  for (const kind of ["moveBallz", "projectBallz"]) {
    await test(`${kind}: captured group length but live next-frame offsets`, () => {
      const f = fixture(), to = f.frame.points[1]; f.header.fieldae = [2]; f.header.fieldc66 = [14, 999];
      const second = raw(); f.frames.set(24, second);
      let x = to[0];
      Object.defineProperty(to, 0, { get: () => x, set(value) {
        x = value; f.header.fieldae[0] = 0; f.header.fieldc66[1] = 24;
      } });
      run(f, kind);
      equal(f.calls, [...prefix, ["frame", 14], ["frame", 24], ["unlock", "group"]]);
      equal(second.points[1], kind === "moveBallz" ? [20, 40, 60] : [55, 110, 165]);
    });

    await test(`${kind}: count shrink suppresses unreached malformed rows`, () => {
      const f = fixture(), point = f.frame.points[1], field = kind === "moveBallz" ? "field12904" : "field1b26c";
      f.params[field] = 2147483647;
      let z = point[2];
      Object.defineProperty(point, 2, { get: () => z, set(value) { z = value; f.params[field] = 0; } });
      run(f, kind); check(f.calls.at(-1)[0] === "unlock");
    });

    await test(`${kind}: reached scalar bounds and missing offsets reject without synthetic defaults`, () => {
      const cases = [
        [f => { f.header.fieldae = [32768]; }, "signed group end", false],
        [f => { f.header.fieldc66 = []; }, "fieldc66[0]", true],
        [f => { f.header.fieldc66 = [-1]; }, "unsigned frame offset", true],
        [f => { f.params.field12904 = f.params.field1b26c = 2147483648; },
          kind === "moveBallz" ? "field12904" : "field1b26c", true],
        [f => { delete f.node.fieldc.field184; }, "field184 params", true],
      ];
      for (const [mutate, text, locked] of cases) {
        const f = fixture(); mutate(f); throws(() => run(f, kind), text); noUnlock(f);
        equal(f.calls.some(call => call[0] === "lock"), locked);
      }
    });
  }

  await test("factory: construction does not eagerly observe node or world", () => {
    const helper = createNativeRawBallModifiers(null, null);
    equal(Object.keys(helper), ["moveBallz", "projectBallz"]);
    throws(() => helper.moveBallz("key", 0), "getRawFrameNode");
    throws(() => helper.projectBallz("key", 0), "getRawFrameNode");
  });
}
