import {
  createNativeCartesianPoseCache,
  createNativeCartesianPoseFrame,
  createNativeCartesianPoseState,
} from "/petz/native-cartesian-pose-cache.js";
import { createNativeFrameBounds } from "/petz/native-frame-bounds.js";

function publish(state, frame, [x0, y0, z0, x1, y1, z1]) {
  const rect = [(x0 - 5) | 0, (y0 - 5) | 0, (x1 + 5) | 0, (y1 + 5) | 0];
  [frame.field114, frame.field118, frame.field11c, frame.field120] = rect;
  [state.field104, state.field108, state.field10c, state.field110] = rect;
  frame.bounds.set([rect[0], rect[1], z0, rect[2], rect[3], z1]);
  frame.field124 = state.field114 = z0;
  frame.field128 = state.field118 = z1;
  frame.field12c = state.field11c = (z1 - z0) | 0;
}

function fixture() {
  const actor = {}, calls = [];
  const state = createNativeCartesianPoseState(new Uint32Array(77));
  state.field0 = 27;
  state.fielde4 = 100;
  const frames = Array.from({ length: 4 }, (_, index) => {
    const frame = createNativeCartesianPoseFrame(new Uint8Array(0x144));
    frame.fieldf4 = 200 + index;
    frame.field144 = new Int16Array([3]);
    frame.field544 = { points: [[0, 0, 0]], rotations: [[1, 2, 3]], trailingBytes: [4] };
    return frame;
  });
  const node = { field150: 1, field10c0: 2, field10cc: frames, field7b28: -1, field7b2c: 0 };
  const retained = { field18: 900 };
  const world = {
    getRawFrameNode(a, key) {
      if (a !== actor || key !== "node") throw new Error("wrong receiver");
      calls.push("node");
      return node;
    },
    copyCartesianPoseRetainedState(a, dst, src) { calls.push(["copy", dst, src]); },
    getCartesianPoseRetainedState(a, src) { calls.push(["retained", src]); return retained; },
    linkCartesianPoseRetainedState(a, dst, link) { calls.push(["link", dst, link]); },
    computeCartesianPoseGeometry(a, key, input, frame, count) {
      calls.push(["geometry", key, count, frame.field130, input === state]);
      frame.field544.points[0][0] = 42;
    },
    computeCartesianPoseBounds(a, key, input, frame, count) {
      calls.push(["bounds", count, frame.field544.points[0][0]]);
      publish(input, frame, [-10, -20, -30, 40, 50, 60]);
    },
    releaseCartesianPoseRawFrame(a, key, number) {
      calls.push(["release", key, number, state.field104, frames[node.field7b28].field12c]);
    },
  };
  return { actor, calls, state, frames, node, retained, world,
    api: createNativeCartesianPoseCache(actor, world) };
}

export default async function runNativeCartesianPoseCacheTests(test, equal, assert) {
  const same = (a, b) => equal(JSON.stringify(a), JSON.stringify(b));
  const throws = (work, text) => {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error);
    if (text) assert(error.message.includes(text));
    return error;
  };
  const get = f => f.api.get("node", f.state);

  await test("Cartesian cache: dense state byte/word/field aliases cover every copied DWORD", () => {
    const words = new Uint32Array(77), state = createNativeCartesianPoseState(words);
    state.field130 = -1;
    equal(words[76], 0xffffffff);
    equal(state.field130, -1);
    state.bytes[0xdc] = 0x81;
    equal(state.fielddc, 0x81);
    words[57] = 0xf1234567;
    equal(state.fielde4, 0xf1234567);
    throws(() => createNativeCartesianPoseState(new Uint32Array(76)), "77");
    throws(() => createNativeCartesianPoseFrame(new Uint8Array(0x143)), "aligned");
  });

  await test("Cartesian cache: frame pointer, validity and rect fields alias copied state", () => {
    const f = fixture(), frame = f.frames[0];
    equal(frame.state.fielde4, 200);
    frame.field130 = -2;
    equal(frame.state.field120, -2);
    frame.state.field104 = -876;
    equal(frame.field114, -876);
    frame.bounds[3] = 40000;
    equal(new DataView(frame.bytes.buffer).getInt16(6, true), -25536);
    equal(frame.field6, -25536);
    frame.fielda = -300;
    equal(frame.bounds[5], -300);
  });

  await test("Cartesian cache: cold lifecycle selects NEXT slot and publishes before release", () => {
    const f = fixture(), result = get(f);
    equal(result, f.frames[1]);
    equal(f.node.field7b28, 1);
    equal(f.node.field7b2c, 1);
    same(f.calls, ["node", ["copy", 201, 100], ["retained", 100], ["link", 201, 900],
      ["geometry", "node", 3, 1, true], ["bounds", 3, 42], ["release", "node", 27, -15, 90]]);
    same(Array.from(result.bounds), [-15, -25, -30, 45, 55, 60]);
    same([f.state.field104, f.state.field108, f.state.field10c, f.state.field110,
      f.state.field114, f.state.field118, f.state.field11c], [-15, -25, 45, 55, -30, 60, 90]);
    equal(result.fieldf4, 201);
    equal(result.field130, 1);
    same(result.field544.rotations, [[1, 2, 3]]);
    same(result.field544.trailingBytes, [4]);
  });

  await test("Cartesian cache: warm bypass needs no geometry, retained or release hooks", () => {
    const f = fixture(), frame = get(f);
    f.calls.length = 0;
    for (const name of Object.keys(f.world)) if (name !== "getRawFrameNode") delete f.world[name];
    f.state.fielde4 = 0;
    f.state.field118 = 987;
    equal(get(f), frame);
    same(f.calls, ["node"]);
    equal(f.state.field118, 987);
    equal(f.node.field7b2c, 1);
  });

  await test("Cartesian cache: all 57 compared words participate, including packed flags", () => {
    for (let word = 0; word < 57; word++) {
      const f = fixture();
      get(f);
      f.state.words[word] ^= 0x80000000;
      equal(get(f), f.frames[2]);
    }
  });

  await test("Cartesian cache: every copy-only word is ignored on a warm comparison", () => {
    for (let word = 57; word < 77; word++) {
      const f = fixture(), frame = get(f);
      f.state.words[word] ^= 0xfedcba98;
      equal(get(f), frame);
      equal(f.node.field7b2c, 1);
    }
  });

  await test("Cartesian cache: cold copies all 77 words before helper, preserving only pointer", () => {
    const f = fixture();
    for (let word = 0; word < 77; word++) f.state.words[word] = word * 1234;
    f.state.fielde4 = 100;
    f.world.copyCartesianPoseRetainedState = () => {
      for (let word = 0; word < 77; word++) {
        equal(f.frames[1].state.words[word], word === 57 ? 201 : f.state.words[word]);
      }
      throw new Error("stop");
    };
    throws(() => get(f), "stop");
  });

  await test("Cartesian cache: valid negative values count and first matching slot wins", () => {
    const f = fixture();
    for (const frame of f.frames) {
      frame.state.words.set(f.state.words);
      frame.field130 = -1;
    }
    f.frames[0].bounds[0] = -123;
    equal(get(f), f.frames[0]);
    equal(f.node.field7b28, 0);
    equal(f.state.field104, -123);
    same(f.calls, ["node"]);
  });

  await test("Cartesian cache: invalid matching slot is skipped; zero next wraps 1,2,3,0", () => {
    const f = fixture();
    f.frames[0].state.words.set(f.state.words);
    f.frames[0].field130 = 0;
    for (const slot of [1, 2, 3, 0, 1]) {
      f.state.field0++;
      equal(get(f), f.frames[slot]);
      equal(f.node.field7b2c, slot);
    }
  });

  await test("Cartesian cache: warm signed-short rectangle differs from cold wide bounds", () => {
    const f = fixture();
    f.world.computeCartesianPoseBounds = (a, k, state, frame) =>
      publish(state, frame, [-40000, -50000, -60000, 40000, 50000, 60000]);
    const frame = get(f);
    equal(f.state.field104, -40005);
    equal(frame.state.field104, -40005);
    equal(f.state.field11c, 120000);
    get(f);
    equal(f.state.field104, 25531);
    equal(f.state.field108, 15531);
    equal(f.state.field10c, -25531);
    equal(f.state.field110, -15531);
    equal(f.state.field114, -60000);
    equal(f.state.field118, 60000);
    equal(f.state.field11c, 120000);
  });

  await test("Cartesian cache: geometry mutations use live input but do not refresh saved key", () => {
    const f = fixture();
    f.world.computeCartesianPoseGeometry = (a, k, state) => { state.field4c++; state.field0++; };
    const frame = get(f);
    equal(frame.state.field0, 27);
    equal(frame.state.field4c, 0);
    equal(f.state.field0, 28);
    equal(f.calls.at(-1)[2], 28);
    equal(get(f), f.frames[2]);
  });

  await test("Cartesian cache: helper receives captured pointers and live post-copy link", () => {
    const f = fixture();
    f.world.copyCartesianPoseRetainedState = (a, dst, src) => {
      equal(a, f.actor); equal(dst, 201); equal(src, 100);
      f.state.fielde4 = 101;
      f.retained.field18 = 901;
    };
    get(f);
    same(f.calls.slice(1, 3), [["retained", 100], ["link", 201, 901]]);
  });

  await test("Cartesian cache: count captured at entry survives all callbacks and wraps i32", () => {
    const f = fixture();
    f.node.field150 = 0x7fffffff;
    f.node.field10c0 = 1;
    f.world.copyCartesianPoseRetainedState = () => { f.node.field150 = 0; f.node.field10c0 = 0; };
    get(f);
    equal(f.calls.find(c => c[0] === "geometry")[2], -0x80000000);
    equal(f.calls.find(c => c[0] === "bounds")[1], -0x80000000);
  });

  await test("Cartesian cache: bounds callback owns wide values without cache clamping", () => {
    const f = fixture();
    f.world.computeCartesianPoseBounds = (a, k, state, frame) =>
      publish(state, frame, [-0x80000000, -0x80000000, -0x80000000, 0x7fffffff, 0x7fffffff, 0x7fffffff]);
    get(f);
    equal(f.state.field104, 0x7ffffffb);
    equal(f.state.field10c, -0x7ffffffc);
    equal(f.state.field11c, -1);
  });

  await test("Cartesian cache: callback return values do not invent fallback publication", () => {
    const f = fixture();
    f.world.computeCartesianPoseBounds = () => [9999, 9999, 9999, -9999, -9999, -9999];
    const frame = get(f);
    same(Array.from(frame.bounds), [0, 0, 0, 0, 0, 0]);
    equal(f.state.field11c, 0);
  });

  await test("Cartesian cache: missing or asynchronous callbacks fail only when reached", () => {
    for (const name of ["copyCartesianPoseRetainedState", "getCartesianPoseRetainedState",
      "linkCartesianPoseRetainedState", "computeCartesianPoseGeometry",
      "computeCartesianPoseBounds", "releaseCartesianPoseRawFrame"]) {
      for (const async of [false, true]) {
        const f = fixture();
        if (async) f.world[name] = () => Promise.resolve();
        else delete f.world[name];
        throws(() => get(f), name);
        equal(f.node.field7b28, 1);
        equal(f.node.field7b2c, 1);
        equal(f.frames[1].field130, name.startsWith("compute") || name.startsWith("release") ? 1 : 0);
      }
    }
  });

  await test("Cartesian cache: geometry error keeps valid partial slot and allows native warm reuse", () => {
    const f = fixture();
    f.frames[1].bounds[0] = 321;
    f.world.computeCartesianPoseGeometry = () => { throw new Error("geometry"); };
    throws(() => get(f), "geometry");
    equal(f.frames[1].field130, 1);
    equal(f.state.field104, 0);
    f.calls.length = 0;
    equal(get(f), f.frames[1]);
    equal(f.state.field104, 321);
    same(f.calls, ["node"]);
  });

  await test("Cartesian cache: release failure keeps all published data without rollback", () => {
    const f = fixture();
    f.world.releaseCartesianPoseRawFrame = () => { throw new Error("release"); };
    throws(() => get(f), "release");
    equal(f.state.field104, -15);
    equal(f.frames[1].field128, 60);
    equal(f.frames[1].field130, 1);
    equal(get(f), f.frames[1]);
  });

  await test("Cartesian cache: bounds error preserves its partial stores and does not release", () => {
    const f = fixture();
    f.world.computeCartesianPoseBounds = (a, k, state, frame) => {
      frame.field118 = 765;
      state.field108 = 987;
      throw new Error("bounds");
    };
    throws(() => get(f), "bounds");
    equal(f.frames[1].field118, 765);
    equal(f.state.field108, 987);
    equal(f.frames[1].field130, 1);
    equal(f.calls.some(call => call[0] === "release"), false);
  });

  await test("Cartesian cache: forward overlapping copy is not memmove and keeps pointer restore", () => {
    const f = fixture(), bytes = new Uint8Array(0x144);
    const input = createNativeCartesianPoseState(new Uint32Array(bytes.buffer, 0, 77));
    const frame = createNativeCartesianPoseFrame(bytes);
    input.words.set(Array.from({ length: 77 }, (_, i) => i + 1));
    input.fielde4 = 100;
    frame.fieldf4 = 201;
    frame.field130 = 0;
    f.state = input;
    f.frames[1] = frame;
    f.world.copyCartesianPoseRetainedState = () => { throw new Error("copied"); };
    throws(() => get(f), "copied");
    same(Array.from(frame.state.words.slice(0, 8)), [1, 2, 3, 4, 1, 2, 3, 4]);
    equal(frame.fieldf4, 201);
    equal(input.fielde4, 2);
  });

  await test("Cartesian cache: aliased input/saved state can warm-hit without pointer copying", () => {
    const f = fixture(), frame = f.frames[0];
    frame.field130 = 1;
    frame.bounds[0] = -9;
    f.state = frame.state;
    equal(get(f), frame);
    equal(frame.state.field104, -9);
    same(f.calls, ["node"]);
  });

  await test("Cartesian cache: warm return rereads slot after caller rect writes", () => {
    const f = fixture(), old = get(f), replacement = f.frames[3];
    f.state = new Proxy(f.state, {
      set(target, name, value) {
        target[name] = value;
        if (name === "field104") f.frames[1] = replacement;
        return true;
      },
    });
    equal(get(f), replacement);
    equal(f.state.field108, old.field2);
    equal(f.node.field7b2c, 1);
  });

  await test("Cartesian cache: synchronous geometry can reenter the already-valid slot", () => {
    const f = fixture();
    let nested;
    f.world.computeCartesianPoseGeometry = (a, key, state, frame) => {
      frame.field0 = 123;
      nested = f.api.get(key, state);
      equal(nested, frame);
      equal(state.field104, 123);
    };
    equal(get(f), nested);
    equal(f.node.field7b2c, 1);
    equal(f.state.field104, -15);
  });

  await test("Cartesian cache plus real bounds: cold i32 publication, warm i16 rect and geometry bypass", () => {
    const f = fixture(), bounds = createNativeFrameBounds(f.actor, f.world);
    let geometryCount = 0, boundsCount = 0;
    f.node.field150 = 2;
    f.node.field10c0 = 0;
    f.node.field184 = { field35cc: new Uint8Array(2) };
    f.world.computeCartesianPoseGeometry = (actor, key, state, frame, count) => {
      equal(actor, f.actor); equal(key, "node"); equal(state, f.state); equal(count, 2);
      geometryCount++;
      frame.field144 = new Int16Array([32767, 32767]);
      frame.field544.points = [[-32768, -32768, -32768], [32767, 32767, 32767]];
    };
    f.world.computeCartesianPoseBounds = (actor, key, state, frame, count) => {
      equal(actor, f.actor);
      boundsCount++;
      return bounds.apply(key, state, frame, count);
    };
    const frame = get(f);
    same([f.state.field104, f.state.field108, f.state.field10c, f.state.field110],
      [-65540, -65540, 65539, 65539]);
    same([frame.state.field104, frame.state.field108, frame.state.field10c, frame.state.field110],
      [-65540, -65540, 65539, 65539]);
    same(Array.from(frame.bounds), [-4, -4, 1, 3, 3, -2]);
    same([f.state.field114, f.state.field118, f.state.field11c], [-65535, 65534, 131069]);
    equal(frame.field130, 1);
    same(f.calls.at(-1), ["release", "node", 27, -65540, 131069]);
    const points = frame.field544.points;
    equal(get(f), frame);
    same([f.state.field104, f.state.field108, f.state.field10c, f.state.field110], [-4, -4, 3, 3]);
    same([frame.state.field104, frame.state.field108, frame.state.field10c, frame.state.field110],
      [-65540, -65540, 65539, 65539]);
    same([f.state.field114, f.state.field118, f.state.field11c], [-65535, 65534, 131069]);
    equal(frame.field544.points, points);
    equal(geometryCount, 1);
    equal(boundsCount, 1);
    equal(f.calls.filter(call => call[0] === "release").length, 1);
    equal(f.node.field7b2c, 1);
  });
}
