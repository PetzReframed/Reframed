import { createNativeRawFrameOffsets } from "/petz/native-raw-frame-offsets.js";
import { createCachedRawFrameStorage } from "/petz/native-raw-frame-storage.js";
import { createNativeFrameGeometry } from "/petz/native-frame-geometry.js";

export default async function(test, equal, assert) {
  function fixture(angle = 0) {
    const actor = {}, resources = {}, calls = [];
    const from = { points: [[100, -200, 300], [-32768, 0, 32767]] };
    const to = { points: [[11, 22, -33], [32767, -32768, -32768]] };
    const head = { field158: -2, field154: 3 };
    const tail = { field158: 1, field154: 3, field4: head };
    head.field4 = tail;
    const frames = new Map([[-2, from], [1, to]]);
    const world = {
      acquireRawOffsetFrame(a, r, frame) {
        assert(this === world && a === actor && r === resources);
        calls.push(["acquire", frame]);
        const raw = frames.get(frame);
        if (!raw) {
          const error = new Error(`Missing frame ${frame}`);
          error.nativeCode = 0x24;
          throw error;
        }
        return raw;
      },
      getRawOffsetAlignment(a, r, first, second) {
        assert(this === world && a === actor && r === resources);
        calls.push(["alignment", first, second]);
        return angle;
      },
      getRawOffsetData(a, r) {
        assert(this === world && a === actor && r === resources);
        calls.push(["data"]);
        return head;
      },
      releaseRawOffsetRootFrame(a, r, frame, raw, node) {
        assert(this === world && a === actor && r === resources && node === head);
        assert(raw === frames.get(frame));
        calls.push(["root", frame]);
      },
      releaseRawOffsetFrame(a, r, frame, raw, node) {
        assert(this === world && a === actor && r === resources && node === tail);
        assert(raw === frames.get(frame));
        calls.push(["node", frame]);
      },
    };
    return { actor, resources, calls, from, to, frames, head, tail, world,
      helper: createNativeRawFrameOffsets(actor, world) };
  }
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
    return error;
  }
  const run = (f, from = -2, to = 1, ball = 0) => f.helper.getRawOffset(f.resources, from, to, ball);

  await test("raw offsets: captured receiver, frame order and seeded point difference", () => {
    const f = fixture();
    equal(run(f), { x: 89, y: -222, z: 333 });
    equal(f.calls, [["acquire", -2], ["acquire", 1], ["alignment", -2, 1],
      ["data"], ["root", -2], ["node", 1]]);
    equal(f.from.points[0], [100, -200, 300]);
    equal(f.to.points[0], [11, 22, -33]);
  });

  await test("raw offsets: packed coordinates stay live across alignment and respect frame bounds", () => {
    const f = fixture();
    const bytes = new Uint8Array(76);
    const from = createCachedRawFrameStorage(bytes.subarray(1, 37), 2);
    const to = createCachedRawFrameStorage(bytes.subarray(39, 75), 2);
    f.frames.set(-2, from);
    f.frames.set(1, to);
    from.points[1] = [-32768, 0, 32767];
    f.world.getRawOffsetAlignment = () => {
      const data = new DataView(bytes.buffer, 39);
      data.setInt16(24, 32767, true);
      data.setInt16(26, -32768, true);
      data.setInt16(28, -32768, true);
      return 0;
    };
    equal(run(f, -2, 1, 1), { x: -65535, y: 32768, z: 65535 });
    throws(() => run(f, -2, 1, 2), "requires raw ball 2");
  });

  await test("raw offsets: same frame is acquired and released twice, not short-circuited", () => {
    const f = fixture();
    delete f.world.releaseRawOffsetFrame;
    equal(run(f, -2, -2), { x: 0, y: 0, z: 0 });
    equal(f.calls, [["acquire", -2], ["acquire", -2], ["alignment", -2, -2],
      ["data"], ["root", -2], ["root", -2]]);
    equal(run(fixture(64), -2, -2), { x: -200, y: 0, z: 400 });
  });

  await test("raw offsets: reversed frame arguments reverse zero-alignment difference and releases", () => {
    const f = fixture();
    equal(run(f, 1, -2), { x: -89, y: 222, z: -333 });
    equal(f.calls, [["acquire", 1], ["acquire", -2], ["alignment", 1, -2],
      ["data"], ["node", 1], ["root", -2]]);
  });

  await test("raw offsets: native geometry alignment materializes before point captures", () => {
    const f = fixture(), lease = {};
    f.head.field144 = [9998, 0, 0];
    f.tail.field144 = [0, 0, 0];
    const geometry = createNativeFrameGeometry(f.actor, {
      getFrameGeometryData: () => f.head,
      loadFrameGeometryRawFrame(a, node, frame) {
        assert(a === f.actor && node === f.head);
        equal(frame, -2);
        f.calls.push(["heading acquire", frame]);
        f.head.field144[0] = 64;
        f.from.points[0] = [50, 60, 70];
        return lease;
      },
      releaseFrameGeometryRawFrame(a, node, frame, acquired) {
        assert(acquired === lease && node === f.head);
        f.calls.push(["heading release", frame]);
        f.to.points[0] = [1, 2, 3];
      },
    });
    f.world.getRawOffsetAlignment = (a, r, from, to) => {
      assert(r === f.resources);
      return geometry.checkStackPlaybackAlignment(a, from, to);
    };
    equal(run(f), { x: 47, y: 58, z: 71 });
    equal(f.calls, [["acquire", -2], ["acquire", 1], ["heading acquire", -2],
      ["heading release", -2], ["data"], ["root", -2], ["node", 1]]);
    f.head.field144[0] = 9999;
    equal(run(f), { x: 49, y: 58, z: 67 });
  });

  await test("raw offsets: fixed trig seams, negative wrap and fractional low bits", () => {
    const cases = [
      [0, 89, 333], [256, 89, 333], [-256, 89, 333],
      [64, 133, 311], [-64, 67, 289], [320, 133, 311], [-320, 67, 289],
      [128, 111, 267], [-128, 111, 267], [384, 111, 267], [-384, 111, 267],
      [127, 112, 268], [-129, 112, 268], [-127, 111, 267], [129, 111, 267],
      [1, 90, 334], [-1, 89, 333], [32, 116, 332], [-32, 69, 316],
    ];
    for (const [angle, x, z] of cases) {
      const f = fixture(angle);
      equal(run(f), { x, y: -222, z });
    }
  });

  await test("raw offsets: rotated shorts wrap before signed 32-bit subtraction", () => {
    const f = fixture(32);
    f.from.points[0] = [-32768, 32767, -32768];
    f.to.points[0] = [32767, -32768, 32767];
    equal(run(f), { x: -13566, y: 65535, z: -32768 });
    equal(f.to.points[0], [32767, -32768, 32767]);
    const g = fixture(64);
    g.to.points[0] = [-32768, -32768, -32768];
    equal(run(g), { x: 32868, y: 32568, z: 33068 });
    equal(run(f, -2, 1, 1), { x: -32767, y: 32768, z: 13567 });
  });

  await test("raw offsets: seed 0x4552b0 fixed-point arithmetic fixture", () => {
    // Seven MSVC LCG high-word signed shorts per case: from XYZ, to XYZ, angle.
    // Expected values independently computed with integer floor division and
    // signed-short modulo, not this helper or rotateRawPoint.
    const cases = [
      [1, [24925, -8338, -16548], [5787, -9353, -8692], [19342, 1015, -7720]],
      [12, [1399, -26174, -1337], [19000, 24533, -16160], [-12113, -50707, 19621]],
      [68, [-29744, -20967, -11728], [-22773, 32584, 25495], [-57363, -53551, -31922]],
      [27, [-31907, -22814, -12968], [-18026, 24042, 24056], [-32436, -46856, -43004]],
      [58, [-14730, -10742, 1171], [-1125, 32583, -22550], [7723, -43325, 3407]],
      [-28, [12560, -533, 4914], [17672, 27384, 21884], [12741, -27917, -23194]],
      [-48, [24066, -24553, 10045], [-1913, 9127, 3005], [27581, -33680, 10666]],
      [-24, [1158, 6600, -8889], [27817, 17875, -23143], [30713, -11275, -5063]],
    ];
    for (const [angle, first, second, [x, y, z]] of cases) {
      const f = fixture(angle);
      f.from.points[0] = first;
      f.to.points[0] = second;
      equal(run(f), { x, y, z });
    }
  });

  await test("raw offsets: alignment sees captured pointers, then points are read live", () => {
    const f = fixture(64);
    f.world.getRawOffsetAlignment = function(a, r, first, second) {
      assert(this === f.world && a === f.actor && r === f.resources);
      equal([first, second], [-2, 1]);
      f.actor.resources = {};
      f.from.points = [[50, 60, 70]];
      f.to.points[0] = [1, 2, 3];
      f.frames.set(-2, { points: [[900, 900, 900]] });
      f.frames.set(1, { points: [[900, 900, 900]] });
      return 64;
    };
    f.world.releaseRawOffsetRootFrame = (a, r, frame, raw, node) => {
      assert(r === f.resources && raw === f.from && node === f.head);
    };
    f.world.releaseRawOffsetFrame = (a, r, frame, raw, node) => {
      assert(r === f.resources && raw === f.to && node === f.tail);
    };
    equal(run(f), { x: 47, y: 58, z: 71 });
  });

  await test("raw offsets: second acquisition may reuse and mutate the first pointer", () => {
    const f = fixture();
    f.world.acquireRawOffsetFrame = (a, r, frame) => {
      if (frame === 1) f.from.points[0] = [7, 8, 9];
      return f.from;
    };
    f.frames.set(1, f.from);
    equal(run(f), { x: 0, y: 0, z: 0 });
  });

  await test("raw offsets: second point copied first; release cannot alter captured differences", () => {
    const f = fixture(64), reads = [];
    function observed(name, values) {
      return values.map((value, index) => ({ value, index })).reduce((point, item) => {
        Object.defineProperty(point, item.index, { get() { reads.push(`${name}${item.index}`); return item.value; } });
        return point;
      }, new Array(3));
    }
    f.from.points[0] = observed("from", [100, -200, 300]);
    f.to.points[0] = observed("to", [11, 22, -33]);
    const release = f.world.releaseRawOffsetRootFrame;
    f.world.releaseRawOffsetRootFrame = function(...args) {
      release.apply(this, args);
      equal(reads, ["to0", "to1", "to2", "from0", "from1", "from2"]);
      f.from.points = f.to.points = [[32767, 32767, 32767]];
    };
    equal(run(f), { x: 133, y: -222, z: 311 });
    equal(reads.length, 6);
  });

  await test("raw offsets: second release restarts at head with live range and ring fields", () => {
    const f = fixture();
    f.world.releaseRawOffsetRootFrame = function(a, r, frame, raw, node) {
      assert(node === f.head && r === f.resources);
      f.calls.push(["root", frame]);
      if (frame === -2) {
        f.head.field158 = 1;
        f.head.field154 = 1;
        f.head.field4 = f.head;
      }
    };
    delete f.world.releaseRawOffsetFrame;
    equal(run(f), { x: 89, y: -222, z: 333 });
    equal(f.calls.slice(-2), [["root", -2], ["root", 1]]);
  });

  await test("raw offsets: alignment mutations control first release ownership", () => {
    const f = fixture();
    f.world.getRawOffsetAlignment = () => {
      f.head.field158 = 20;
      f.tail.field158 = -2;
      f.tail.field154 = 4;
      return 0;
    };
    delete f.world.releaseRawOffsetRootFrame;
    equal(run(f), { x: 89, y: -222, z: 333 });
    equal(f.calls.slice(-2), [["node", -2], ["node", 1]]);
  });

  await test("raw offsets: first release can replace the second release's nonroot owner", () => {
    const f = fixture(), replacement = { field158: 1, field154: 1, field4: f.head };
    f.world.releaseRawOffsetRootFrame = (a, r, frame, raw, node) => {
      assert(node === f.head && raw === f.from);
      f.head.field4 = replacement;
      f.world.getRawOffsetData = () => { throw new Error("must not recapture receiver"); };
    };
    f.world.releaseRawOffsetFrame = (a, r, frame, raw, node) => {
      assert(node === replacement && raw === f.to);
      equal(frame, 1);
    };
    equal(run(f), { x: 89, y: -222, z: 333 });
  });

  await test("raw offsets: missing acquisition propagates XApex and does not unwind", () => {
    const f = fixture();
    equal(throws(() => run(f, -2, 99), "Missing frame").nativeCode, 0x24);
    equal(f.calls, [["acquire", -2], ["acquire", 99]]);
  });

  await test("raw offsets: ring exhaustion before either release preserves reached effects", () => {
    const f = fixture();
    f.head.field154 = 0;
    equal(throws(() => run(f), "missing frame -2").nativeCode, 0x24);
    equal(f.calls.at(-1), ["data"]);
    const g = fixture();
    g.world.releaseRawOffsetRootFrame = () => { g.tail.field154 = 0; g.calls.push(["released"]); };
    equal(throws(() => run(g), "missing frame 1").nativeCode, 0x24);
    equal(g.calls.at(-1), ["released"]);
  });

  await test("raw offsets: signed range overflow and lower-bound short circuit", () => {
    const f = fixture();
    f.head.field158 = 0x7fffffff;
    Object.defineProperty(f.head, "field154", { get() { throw new Error("unreached count"); } });
    f.tail.field158 = -2;
    f.tail.field154 = 4;
    equal(run(f), { x: 89, y: -222, z: 333 });
    const g = fixture();
    g.tail.field158 = 1;
    g.tail.field154 = 0x7fffffff;
    equal(throws(() => run(g), "missing frame 1").nativeCode, 0x24);
    equal(g.calls.at(-1), ["root", -2]);
  });

  await test("raw offsets: ball bounds and signed short observations checked after alignment", () => {
    for (const ball of [-1, 2, 0.5]) {
      const f = fixture();
      throws(() => run(f, -2, 1, ball), "ball");
      equal(f.calls.at(-1), ["alignment", -2, 1]);
    }
    const f = fixture();
    f.to.points[0][0] = 32768;
    throws(() => run(f), "raw x");
    equal(f.calls.at(-1), ["alignment", -2, 1]);
  });

  await test("raw offsets: callback requirements are lazy and synchronous at every boundary", () => {
    for (const name of ["acquireRawOffsetFrame", "getRawOffsetAlignment", "getRawOffsetData",
      "releaseRawOffsetRootFrame", "releaseRawOffsetFrame"]) {
      const f = fixture();
      delete f.world[name];
      throws(() => run(f), name);
      const g = fixture();
      g.world[name] = () => Promise.resolve(null);
      throws(() => run(g), `synchronous ${name}`);
    }
    const f = fixture();
    f.world.getRawOffsetAlignment = () => { throw new Error("alignment failure"); };
    delete f.world.getRawOffsetData;
    throws(() => run(f), "alignment failure");
    equal(f.calls, [["acquire", -2], ["acquire", 1]]);
    const g = fixture();
    g.world.releaseRawOffsetRootFrame = () => { throw new Error("root unlock failure"); };
    delete g.world.releaseRawOffsetFrame;
    throws(() => run(g), "root unlock failure");
  });
}
