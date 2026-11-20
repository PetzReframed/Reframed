import { createNativeLocomotionReached } from "/petz/native-locomotion-reached.js";

export default async function(test, equal, assert) {
  const target = { kind: "object", id: 2 };
  const reference = { kind: "object", id: 3 };
  function fixture(fields = {}) {
    const events = [];
    const state = {
      flag3dc4: 0, field3d5c: 5, field3d60: -128, field3d64: 128,
      field3d68: 128, flag3d7c: 1, ...fields,
    };
    const actor = { kind: "pet", id: 1, guidHex: "a".repeat(32), execution: state };
    const options = {
      targetPoint: { x: 3, y: 4 }, actorPoint: { x: 0, y: 0 },
      referencePoint: { x: 10, y: 0 }, reference,
      targetRect: { left: 0, top: -20, right: 0, bottom: 20 },
      actorRect: { left: 0, top: -10, right: 0, bottom: 10 },
      shelf: false, horizon: false, rotations: [0, 0, 0], angle: 0,
    };
    const world = {
      getSpriteLocation(reader, value) {
        assert(reader === actor);
        events.push(["location", value]);
        return value === actor ? options.actorPoint : value === target ? options.targetPoint : options.referencePoint;
      },
      getSpriteDrawRect(reader, value) {
        assert(reader === actor);
        events.push(["rectangle", value]);
        return value === target ? options.targetRect : options.actorRect;
      },
      isSpriteInShelf(reader, value) {
        assert(reader === actor && value === target);
        events.push(["shelf"]);
        return options.shelf;
      },
      isSpriteAboveHorizon(reader, value) {
        assert(reader === actor && value === target);
        events.push(["horizon"]);
        return options.horizon;
      },
      getSpriteRotation(reader, value) {
        assert(reader === actor && value === actor);
        events.push(["rotation"]);
        return options.rotations.shift();
      },
      getSmartReferenceTarget(reader, offset) {
        assert(reader === actor);
        events.push(["reference", offset]);
        return options.reference;
      },
      ptToPtAngle(reader, first, second) {
        assert(reader === actor);
        events.push(["angle", { ...first }, { ...second }]);
        return options.angle;
      },
    };
    const api = createNativeLocomotionReached(actor, world);
    return { actor, state, options, world, events, api };
  }
  function throws(work, text) {
    let error;
    try { work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Expected ${text}`);
    assert(error.message.includes(text), error.message);
  }
  const read = f => f.api.isLocomotionTargetReached(target);
  await test("reached null short-circuits all fields and readers", () => {
    const f = fixture();
    f.actor.execution = new Proxy({}, { get() { throw Error("unexpected field"); } });
    equal(f.api.isLocomotionTargetReached(null), false);
    equal(f.events, []);
  });
  await test("reached inclusive distance and ordered full callback path without state writes", () => {
    const f = fixture();
    const before = { ...f.state };
    equal(read(f), true);
    equal(f.state, before);
    equal(f.events, [
      ["location", target], ["location", f.actor], ["shelf"], ["horizon"],
      ["rotation"], ["rotation"], ["reference", 0x3dc8], ["location", reference],
      ["angle", { x: 0, y: 0 }, { x: 10, y: 0 }], ["rotation"],
    ]);
    const tooFar = fixture({ field3d5c: 4 });
    equal(read(tooFar), false);
    equal(tooFar.events, [["location", target], ["location", tooFar.actor]]);
  });
  await test("reached native nearest rounding below and above half, zero, and signed overflow", () => {
    for (const [x, y, expectedDistance] of [
      [1, 1, 1], [2, 2, 3], [0, 0, 0], [3, 4, 5],
      [46340, 0, 46340], [46341, 0, 0], [65536, 0, 0],
      [-2147483648, 0, 0], [2147483647, 0, 1],
      [40000, 40000, 0], [65536, 3, 3],
    ]) {
      for (const delta of [-1, 0]) {
        const f = fixture({ field3d5c: expectedDistance + delta });
        f.options.targetPoint = { x, y };
        equal(read(f), delta === 0, `${x},${y} distance ${expectedDistance}`);
      }
    }
    const f = fixture({ field3d5c: 1 });
    f.options.targetPoint = { x: -2147483648, y: 0 };
    f.options.actorPoint = { x: 2147483647, y: 0 };
    equal(read(f), true);
  });
  await test("reached each radius truncates separately with negative, inverted and wrapped widths", () => {
    for (const [targetWidth, actorWidth, limit] of [
      [3, 3, 3], [-3, -3, 7], [3, -3, 5], [11, 11, -5],
      [-2147483648, 0, 1073741829],
    ]) {
      for (const delta of [-1, 0]) {
        const f = fixture({ flag3d7c: 0, field3d5c: limit + delta });
        f.options.targetRect.right = targetWidth;
        f.options.actorRect.right = actorWidth;
        equal(read(f), delta === 0);
        equal(f.events.slice(0, 4), [
          ["location", target], ["location", f.actor], ["rectangle", target], ["rectangle", f.actor],
        ]);
      }
    }
    const f = fixture({ flag3d7c: 0, field3d5c: 5 });
    f.options.targetRect.left = -2147483648;
    f.options.targetRect.right = 2147483647;
    equal(read(f), true);
  });
  await test("reached nonzero center flag skips rectangles; override uses only speed and defaults", () => {
    for (const flag of [1, 2, 255]) {
      const f = fixture({ flag3d7c: flag });
      delete f.world.getSpriteDrawRect;
      equal(read(f), true);
    }
    for (const flag of [1, 255]) {
      const f = fixture();
      f.actor.execution = { flag3dc4: flag, field3e04: 3 };
      f.options.targetRect.right = f.options.actorRect.right = 3;
      equal(read(f), true);
      equal(f.events.filter(e => e[0] === "rectangle").length, 2);
    }
  });
  await test("reached scalar load order and settings survive callback mutations", () => {
    const f = fixture({ flag3d7c: 0 });
    const loads = [];
    f.actor.execution = new Proxy(f.state, { get(object, key) { loads.push(key); return object[key]; } });
    const location = f.world.getSpriteLocation;
    f.world.getSpriteLocation = (reader, value) => {
      Object.assign(f.state, { field3d5c: -100, field3d60: 100, field3d64: -100, field3d68: -1, flag3d7c: 1 });
      return location(reader, value);
    };
    equal(read(f), true);
    equal(loads, ["flag3dc4", "field3d5c", "field3d60", "field3d64", "field3d68", "flag3d7c"]);
    equal(f.events.filter(e => e[0] === "rectangle").length, 2);
  });
  await test("reached override snapshots speed before callbacks and enforces default rotation limits", () => {
    for (const angle of [-129, -128, 128, 129]) {
      const f = fixture();
      const fields = { flag3dc4: 2, field3e04: 5 };
      const loads = [];
      f.actor.execution = new Proxy(fields, { get(object, key) { loads.push(key); return object[key]; } });
      const location = f.world.getSpriteLocation;
      f.world.getSpriteLocation = (...args) => {
        fields.field3e04 = -100;
        return location(...args);
      };
      f.options.rotations = [angle, angle, 0];
      equal(read(f), angle >= -128 && angle <= 128);
      equal(loads, ["flag3dc4", "field3e04"]);
    }
  });
  await test("reached radius outputs are captured before later rectangle reader mutations", () => {
    const f = fixture({ flag3d7c: 0, field3d5c: 2 });
    const rect = { left: 0, top: 0, right: 3, bottom: 0 };
    f.world.getSpriteDrawRect = (_reader, value) => {
      if (value === f.actor) rect.right = 5;
      return rect;
    };
    equal(read(f), true);
  });
  await test("reached ordinary rotation window inclusive endpoints and call short-circuit", () => {
    for (const [rotations, expected, count] of [
      [[-11, 0], false, 2], [[-10, -10, 0], true, 3],
      [[10, 10, 0], true, 3], [[0, 11, 0], false, 3],
      [[10, -100, 0], true, 3],
    ]) {
      const f = fixture({ field3d60: -10, field3d64: 10 });
      f.options.rotations = rotations;
      equal(read(f), expected);
      equal(f.events.filter(e => e[0] === "rotation").length, count);
      assert(f.events.some(e => e[0] === "angle"));
    }
  });
  await test("reached wrapped window adds 256 to upper only and retains signed overflow", () => {
    for (const [angle, expected] of [[99, false], [100, true], [156, true], [157, false], [-100, false]]) {
      const f = fixture({ field3d60: 100, field3d64: -100 });
      f.options.rotations = [angle, angle, 0];
      equal(read(f), expected);
    }
    const f = fixture({ field3d60: 2147483647, field3d64: 2147483646 });
    f.options.rotations = [2147483647, 2147483647, 0];
    equal(read(f), false);
  });
  await test("reached shelf/horizon gates have exact +/-64 bounds and short-circuit readers", () => {
    for (const shelf of [false, true]) {
      for (const [angle, expected] of [[-65, true], [-64, true], [-63, false], [0, false], [63, false], [64, true], [65, true]]) {
        const f = fixture({ field3d60: 1000, field3d64: 1000 });
        f.options.shelf = shelf;
        f.options.horizon = true;
        f.options.rotations = angle >= 64 ? [angle, 0] : [angle, angle, 0];
        equal(read(f), expected);
        equal(f.events.some(e => e[0] === "horizon"), !shelf);
      }
    }
    const f = fixture();
    f.options.shelf = true;
    delete f.world.isSpriteAboveHorizon;
    f.options.rotations = [0, -64, 0];
    equal(read(f), true);
  });
  await test("reached final facing normalization endpoints, sentinel and inclusive tolerance", () => {
    for (const [rotation, angle, difference] of [
      [0, 0, 0], [128, 0, 128], [-128, 0, 128], [129, 0, 127],
      [-129, 0, 127], [256, 0, 0], [-256, 0, 0], [384, 0, 128],
      [-384, 0, 128], [2147483647, 0, 1], [-2147483648, 0, 0],
      [-2147483648, 2147483647, 1], [0, 0x7fff, 0], [0, 0x7ffe, 2],
    ]) {
      for (const delta of [-1, 0]) {
        const f = fixture({ field3d68: difference + delta });
        f.options.rotations = [0, 0, rotation];
        f.options.angle = angle;
        equal(read(f), delta === 0, `${rotation}-${angle}`);
      }
    }
  });
  await test("reached final reads live reference but preserves the original point outputs", () => {
    const f = fixture();
    const shared = { x: 3, y: 4 };
    let calls = 0;
    f.world.getSpriteLocation = (_reader, value) => {
      calls++;
      if (calls === 2) Object.assign(shared, { x: 0, y: 0 });
      if (calls === 3) {
        assert(value === null);
        Object.assign(shared, { x: 20, y: 30 });
      }
      return shared;
    };
    const rotation = f.world.getSpriteRotation;
    f.world.getSpriteRotation = (...args) => {
      f.options.reference = null;
      Object.assign(shared, { x: 100, y: 100 });
      return rotation(...args);
    };
    equal(read(f), true);
    equal(f.events.find(e => e[0] === "angle"), ["angle", { x: 0, y: 0 }, { x: 20, y: 30 }]);
    equal(calls, 3);
  });
  await test("reached validates only reached readers, and still requires final readers after failed window", () => {
    const f = fixture({ field3d5c: 4 });
    for (const name of Object.keys(f.world)) if (name !== "getSpriteLocation") delete f.world[name];
    equal(read(f), false);
    const g = fixture({ field3d60: 10 });
    g.options.rotations = [0];
    delete g.world.getSmartReferenceTarget;
    throws(() => read(g), "getSmartReferenceTarget");
    const h = fixture({ flag3dc4: 1, field3e04: 5 });
    delete h.world.getSpriteDrawRect;
    throws(() => read(h), "getSpriteDrawRect");
  });
  await test("reached rejects missing or mistyped scalar inputs and identities", () => {
    for (const key of ["flag3dc4", "field3d5c", "field3d60", "field3d64", "field3d68", "flag3d7c"]) {
      for (const value of [undefined, null, true, 1.5, NaN, Infinity, 2147483648]) {
        const f = fixture({ [key]: value });
        throws(() => read(f), key);
      }
    }
    for (const value of [-1, 256]) {
      const f = fixture({ flag3dc4: value });
      throws(() => read(f), "flag3dc4");
    }
    throws(() => read(fixture({ flag3dc4: 1 })), "field3e04");
    const f = fixture();
    for (const value of [undefined, 1, {}, { kind: "object" }]) {
      throws(() => f.api.isLocomotionTargetReached(value), "target requires");
    }
    throws(() => createNativeLocomotionReached(null, {}), "pet actor");
    throws(() => createNativeLocomotionReached({ ...f.actor, execution: null }, {}), "execution");
  });
  await test("reached rejects missing callbacks, async readers and malformed callback results", () => {
    for (const name of [
      "getSpriteLocation", "getSpriteDrawRect", "isSpriteInShelf", "isSpriteAboveHorizon",
      "getSpriteRotation", "getSmartReferenceTarget", "ptToPtAngle",
    ]) {
      const f = fixture({ flag3d7c: 0 });
      delete f.world[name];
      throws(() => read(f), name);
      const g = fixture({ flag3d7c: 0 });
      g.world[name] = () => Promise.resolve(0);
      throws(() => read(g), `synchronous ${name}`);
    }
    for (const [name, result, message] of [
      ["getSpriteLocation", { x: 1 }, "location y"],
      ["getSpriteLocation", { x: 2147483648, y: 0 }, "location x"],
      ["getSpriteDrawRect", { left: 0, top: 0, right: 0 }, "rectangle bottom"],
      ["isSpriteInShelf", 0, "boolean"],
      ["isSpriteAboveHorizon", 1, "boolean"],
      ["getSpriteRotation", 0.5, "rotation"],
      ["getSmartReferenceTarget", undefined, "target requires"],
      ["ptToPtAngle", NaN, "point angle"],
    ]) {
      const f = fixture({ flag3d7c: 0 });
      f.world[name] = () => result;
      throws(() => read(f), message);
    }
  });
}
