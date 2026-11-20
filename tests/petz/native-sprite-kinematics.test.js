import { createNativeSpriteKinematics } from "/petz/native-sprite-kinematics.js";

export default async function (test, equal, assert) {
  const fixture = () => {
    const actor = {}, target = { kind: "empty" }, calls = [];
    const geometry = {
      origin: { x: 0, y: 0 }, destination: { x: 3, y: 4 },
      current: { x: 9, y: 12 }, previous: { x: 6, y: 8 },
      velocity: { field3bd0: 4.9 }, held: false,
    };
    const world = {
      getSpriteLocation(receiver, value) {
        calls.push(["location", receiver, value]);
        return value === actor ? geometry.origin : geometry.destination;
      },
      isSpriteBeingHeldByCursor(receiver, value) {
        calls.push(["held", receiver, value]); return geometry.held;
      },
      getCursorPosition(receiver) { calls.push(["current", receiver]); return geometry.current; },
      getPreviousCursorPosition(receiver) { calls.push(["previous", receiver]); return geometry.previous; },
      getSpriteVelocity(receiver, value) { calls.push(["velocity", receiver, value]); return geometry.velocity; },
    };
    return { actor, target, calls, geometry, world, api: createNativeSpriteKinematics(actor, world) };
  };
  const names = calls => calls.map(call => call[0]).join(",");
  const fails = (work, text) => {
    let message;
    try { work(); } catch (error) { message = error.message; }
    assert(typeof message === "string" && message.includes(text), `Expected ${text}, got ${message}`);
  };

  await test("native distance reads target then actor and computes integer geometry", () => {
    const f = fixture();
    equal(f.api.getDistanceToSprite(f.target), 5);
    equal(names(f.calls), "location,location");
    equal(f.calls[0][1], f.actor); equal(f.calls[0][2], f.target);
    equal(f.calls[1][1], f.actor); equal(f.calls[1][2], f.actor);
    f.geometry.destination = { x: -3, y: -4 };
    equal(f.api.getDistanceToSprite(f.target), 5);
    equal(f.api.getDistanceToSprite(f.actor), 0);
  });
  await test("native distance rounding straddles half boundaries without intermediate coordinate rounding", () => {
    const f = fixture();
    // Integer squared distances cannot equal (integer + .5)^2 exactly.
    for (const [x, y, expected] of [[0, 0, 0], [1, 1, 1], [2, 1, 2], [2, 2, 3],
      [10, 3, 10], [10, 4, 11], [46340, 0, 46340]]) {
      f.geometry.destination = { x, y };
      equal(f.api.getDistanceToSprite(f.target), expected);
    }
  });
  await test("native distance preserves signed subtraction multiplication and sum overflow", () => {
    const f = fixture();
    for (const [destination, origin, expected] of [
      [{ x: 0x7fffffff, y: 0 }, { x: -0x80000000, y: 0 }, 1],
      [{ x: -0x80000000, y: 0 }, { x: 0, y: 0 }, 0],
      [{ x: 65536, y: 7 }, { x: 0, y: 0 }, 7],
      [{ x: 46341, y: 0 }, { x: 0, y: 0 }, 0],
      [{ x: 32768, y: 32768 }, { x: 0, y: 0 }, 0],
      [{ x: 65537, y: 0 }, { x: 0, y: 0 }, 362],
    ]) {
      f.geometry.destination = destination; f.geometry.origin = origin;
      equal(f.api.getDistanceToSprite(f.target), expected);
    }
  });
  await test("null distance still reads both locations while null speed reads nothing", () => {
    const f = fixture();
    equal(f.api.getDistanceToSprite(null), 5);
    equal(f.calls[0][2], null); equal(f.calls[1][2], f.actor);
    equal(createNativeSpriteKinematics(f.actor, {}).getSpriteSpeed(null), 0);
    // Null location substitution belongs to the spatial primitive, not this body.
    f.world.getSpriteLocation = () => f.geometry.origin;
    equal(f.api.getDistanceToSprite(null), 0);
  });
  await test("empty and cursor-labelled references are not silently treated as null or held", () => {
    const f = fixture();
    for (const target of [{ kind: "empty" }, { kind: "cursor" }, {}]) {
      equal(f.api.getDistanceToSprite(target), 5);
      equal(f.api.getSpriteSpeed(target), 4);
      equal(f.calls.at(-1)[2], target);
    }
  });
  await test("nonheld speed truncates raw signed polar velocity instead of rounding or hypot", () => {
    const f = fixture();
    delete f.world.getCursorPosition; delete f.world.getPreviousCursorPosition;
    for (const [value, expected] of [[4.49, 4], [4.5, 4], [4.999999999999999, 4], [5, 5],
      [-4.9, -4], [-.5, 0], [-0, 0], [0x7fffffff + .75, 0x7fffffff],
      [0x80000000, -0x80000000], [0x100000001, 1], [-0x100000001, -1],
      [2 ** 63, 0], [2 ** 63 + 2048, 0], [-(2 ** 63), 0], [NaN, 0], [Infinity, 0], [-Infinity, 0]]) {
      f.geometry.velocity.field3bd0 = value;
      equal(f.api.getSpriteSpeed(f.target), expected);
      equal(f.calls.at(-2)[0], "held"); equal(f.calls.at(-1)[0], "velocity");
      equal(f.calls.at(-1)[1], f.actor); equal(f.calls.at(-1)[2], f.target);
    }
  });
  await test("held sprite speed measures current then previous cursor positions", () => {
    const f = fixture(); f.geometry.held = true;
    delete f.world.getSpriteVelocity;
    equal(f.api.getSpriteSpeed(f.target), 5);
    equal(names(f.calls), "held,current,previous");
    f.calls.forEach(call => equal(call[1], f.actor));
    f.geometry.current = { x: 8, y: 10 };
    equal(f.api.getSpriteSpeed(f.target), 3);
    f.geometry.current = { x: 32768, y: 32768 }; f.geometry.previous = { x: 0, y: 0 };
    equal(f.api.getSpriteSpeed(f.target), 0);
  });
  await test("point results snapshot before subsequent world reads mutate shared observations", () => {
    const f = fixture(), shared = { x: 3, y: 4 };
    f.world.getSpriteLocation = (actor, target) => {
      if (target === actor) { shared.x = 0; shared.y = 0; }
      return shared;
    };
    equal(f.api.getDistanceToSprite(f.target), 5);
    f.geometry.held = true;
    f.world.getCursorPosition = () => { shared.x = 3; shared.y = 4; return shared; };
    f.world.getPreviousCursorPosition = () => { shared.x = 0; shared.y = 0; return shared; };
    equal(f.api.getSpriteSpeed(f.target), 5);
  });
  await test("native kinematics performs fresh downstream callback lookup on every call", () => {
    const f = fixture();
    f.world.getSpriteLocation = () => {
      f.world.getSpriteLocation = () => ({ x: 0, y: 0 });
      return { x: 3, y: 4 };
    };
    equal(f.api.getDistanceToSprite(f.target), 5);
    equal(f.api.getDistanceToSprite(f.target), 0);
    f.world.isSpriteBeingHeldByCursor = () => {
      f.world.getSpriteVelocity = () => ({ field3bd0: -7.9 }); return false;
    };
    equal(f.api.getSpriteSpeed(f.target), -7);
    f.world.isSpriteBeingHeldByCursor = () => true;
    f.world.getCursorPosition = () => {
      f.world.getPreviousCursorPosition = () => ({ x: 0, y: 0 }); return { x: 6, y: 8 };
    };
    equal(f.api.getSpriteSpeed(f.target), 10);
  });
  await test("missing readers fail exactly when reached without supplied final answers", () => {
    const f = fixture();
    const api = createNativeSpriteKinematics(f.actor, { getDistanceToSprite: () => 5, getSpriteSpeed: () => 4 });
    fails(() => api.getDistanceToSprite(f.target), "getSpriteLocation");
    fails(() => api.getSpriteSpeed(f.target), "isSpriteBeingHeldByCursor");
    delete f.world.getSpriteVelocity;
    fails(() => f.api.getSpriteSpeed(f.target), "getSpriteVelocity");
    f.geometry.held = true; delete f.world.getCursorPosition;
    fails(() => f.api.getSpriteSpeed(f.target), "getCursorPosition");
    f.world.getCursorPosition = () => ({ x: 0, y: 0 });
    delete f.world.getPreviousCursorPosition;
    fails(() => f.api.getSpriteSpeed(f.target), "getPreviousCursorPosition");
  });
  await test("malformed points booleans velocity and references are rejected explicitly", () => {
    const f = fixture();
    for (const value of [undefined, 0, false, "sprite", []]) {
      fails(() => f.api.getDistanceToSprite(value), "target");
      fails(() => f.api.getSpriteSpeed(value), "target");
    }
    equal(f.calls.length, 0);
    for (const value of [null, {}, { x: .5, y: 0 }, { x: 0, y: 0x80000000 }, { x: NaN, y: 0 }]) {
      f.world.getSpriteLocation = () => value;
      fails(() => f.api.getDistanceToSprite(f.target), "signed x/y");
    }
    for (const value of [0, 1, null, undefined]) {
      f.world.isSpriteBeingHeldByCursor = () => value;
      fails(() => f.api.getSpriteSpeed(f.target), "boolean");
    }
    f.world.isSpriteBeingHeldByCursor = () => false;
    for (const value of [4.9, {}, { x: 3, y: 4 }, { field3bd0: "4.9" }]) {
      f.world.getSpriteVelocity = () => value;
      fails(() => f.api.getSpriteSpeed(f.target), "field3bd0");
    }
    fails(() => createNativeSpriteKinematics(null, {}), "actor");
  });
  await test("every native observation boundary rejects asynchronous callbacks", () => {
    for (const name of ["getSpriteLocation", "isSpriteBeingHeldByCursor", "getCursorPosition",
      "getPreviousCursorPosition", "getSpriteVelocity"]) {
      const f = fixture();
      f.geometry.held = name.includes("CursorPosition");
      f.world[name] = () => Promise.resolve({});
      fails(() => name === "getSpriteLocation" ? f.api.getDistanceToSprite(f.target) :
        f.api.getSpriteSpeed(f.target), `synchronous ${name}`);
    }
  });
  await test("kinematics never reads execution fields or mutates frozen caller inputs", () => {
    const f = fixture();
    Object.defineProperty(f.actor, "execution", { get() { throw new Error("Unexpected execution read"); } });
    for (const value of [f.actor, f.target, f.geometry.origin, f.geometry.destination,
      f.geometry.current, f.geometry.previous, f.geometry.velocity, f.world]) Object.freeze(value);
    const before = JSON.stringify(f.geometry);
    equal(f.api.getDistanceToSprite(f.target), 5);
    equal(f.api.getSpriteSpeed(f.target), 4);
    equal(JSON.stringify(f.geometry), before);
    f.geometry.held = true;
    equal(f.api.getSpriteSpeed(f.target), 5);
  });
}
