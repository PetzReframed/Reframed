import { createNativeToyMouthDistance } from "/petz/native-toy-mouth-distance.js";
import { rotateNativeActorPoint } from "/shared/texture-orientation.js";

export default async function (test, equal, assert) {
  const throws = (work, text) => {
    let error;
    try { work(); } catch (cause) { error = cause; }
    assert(error instanceof Error && error.message.includes(text), `Expected error containing ${text}`);
  };
  const make = () => {
    const toy = { kind: "object", id: 2 }, pet = { kind: "pet", id: 1, guidHex: "1".repeat(32) };
    const poses = new Map([
      [toy, { points: [[0, 0, 0]], bounds: { left: 0, top: 0 } }],
      [pet, { points: [[0, 0, 0]], bounds: { left: 0, top: 0 } }],
    ]);
    const rects = new Map([
      [toy, { left: 0, top: 0, right: 10, bottom: 10 }],
      [pet, { left: 3, top: 4, right: 13, bottom: 14 }],
    ]);
    const events = [], indices = { toy: 0, universal: 20, pet: 0 };
    const world = {
      getToyMouthBall(sprite) { events.push(["mouth", sprite]); return indices.toy; },
      getDrawRect(sprite) { events.push(["rect", sprite]); return rects.get(sprite); },
      getCartesianPose(sprite) { events.push(["pose", sprite]); return poses.get(sprite); },
      getSnapToUBall(sprite) { events.push(["snap", sprite]); return indices.universal; },
      convertUBallToBall(sprite, index) { events.push(["convert", sprite, index]); return indices.pet; },
    };
    return { toy, pet, poses, rects, events, indices, world,
      run: () => createNativeToyMouthDistance(world).getToyDistFromPetMouth(toy, pet) };
  };

  await test("mouth distance projects toy then converted pet ball in native callback order without mutation", () => {
    const f = make(), before = JSON.stringify([f.toy, f.pet, [...f.poses], [...f.rects]]);
    equal(f.run(), 5);
    equal(f.events, [
      ["mouth", f.toy], ["rect", f.toy], ["pose", f.toy], ["snap", f.toy],
      ["convert", f.pet, 20], ["rect", f.pet], ["pose", f.pet],
    ]);
    equal(JSON.stringify([f.toy, f.pet, [...f.poses], [...f.rects]]), before);
  });

  await test("mouth geometry uses selected balls, separate frame origins, draw origins and ignores depth", () => {
    const f = make();
    f.indices.toy = 1; f.indices.pet = 2;
    f.poses.set(f.toy, { points: [[999, 999], [10, 20, -30000]], bounds: { left: -5, top: 15 } });
    f.poses.set(f.pet, { points: [[999, 999], [999, 999], [14, 20, 30000]], bounds: { left: 2, top: 11 } });
    // Toy=(15,5), pet=(15,13), independent of draw rectangle width or depth.
    f.rects.get(f.toy).right = 1000;
    equal(f.run(), 8);
  });

  await test("mouth geometry consumes current oriented Cartesian pose without rotating it a second time", () => {
    const f = make(), point = [10, 0, 0];
    f.rects.set(f.pet, { ...f.rects.get(f.toy) });
    const pose = f.poses.get(f.toy);
    pose.points[0] = rotateNativeActorPoint(point, { yaw: 0, pitch: 0, roll: 0, tilt: 0 });
    equal(f.run(), 10);
    pose.points[0] = rotateNativeActorPoint(point, { yaw: 64, pitch: 0, roll: 0, tilt: 0 });
    equal(f.run(), 0);
    equal(point, [10, 0, 0]);
  });

  await test("mouth passes a signed universal selector through conversion rather than indexing it directly", () => {
    const f = make();
    f.indices.universal = -1;
    equal(f.run(), 5);
    equal(f.events[4], ["convert", f.pet, -1]);
  });

  await test("mouth distance truncates rather than half-away rounding and retains zero", () => {
    const f = make(), rect = f.rects.get(f.pet);
    for (const [x, y, expected] of [[0, 0, 0], [2, 2, 2], [-2, -2, 2], [1, 1, 1], [19, 6, 19]]) {
      rect.left = x; rect.top = y;
      equal(f.run(), expected);
    }
  });

  await test("mouth projection additions and endpoint subtraction wrap signed 32-bit coordinates", () => {
    const f = make(), toyRect = f.rects.get(f.toy), petRect = f.rects.get(f.pet);
    toyRect.left = 0x7fffffff; toyRect.top = 0;
    petRect.left = -0x80000000; petRect.top = 0;
    equal(f.run(), 1);
    f.poses.get(f.toy).points[0][0] = 1;
    equal(f.run(), 0);
    f.poses.get(f.toy).points[0][0] = -32768;
    f.poses.get(f.toy).bounds.left = 32767;
    equal(f.run(), 65536);
  });

  await test("mouth _ftol returns low EAX for distances exceeding INT_MAX", () => {
    const f = make(), rect = f.rects.get(f.pet);
    rect.left = -0x80000000; rect.top = 0;
    equal(f.run(), -0x80000000);
    rect.top = -0x80000000;
    equal(f.run(), -1257966797);
  });

  await test("mouth truncation preserves x87 precision just below a large integer", () => {
    const f = make(), rect = f.rects.get(f.pet);
    // (n-1)^2 + 65535^2 = n^2-2 for n=2147418114.
    rect.left = 2147418113; rect.top = 65535;
    equal(f.run(), 2147418113);
  });

  await test("mouth native dereference validation distinguishes null, empty and malformed sprites", () => {
    const f = make(), runtime = createNativeToyMouthDistance(f.world);
    for (const toy of [null, { kind: "empty" }, f.pet]) {
      throws(() => runtime.getToyDistFromPetMouth(toy, f.pet), "non-null object");
    }
    equal(f.events, []);
    throws(() => runtime.getToyDistFromPetMouth(undefined, f.pet), "classification");
    throws(() => runtime.getToyDistFromPetMouth({ kind: "object", id: 99999 }, f.pet), "class ID");
    for (const pet of [null, { kind: "empty" }, f.toy]) {
      f.events.length = 0;
      throws(() => runtime.getToyDistFromPetMouth(f.toy, pet), "non-null pet");
      equal(f.events.map(event => event[0]), ["mouth", "rect", "pose"]);
    }
  });

  await test("mouth requires each reached reader and rejects asynchronous observations", () => {
    for (const name of ["getToyMouthBall", "getDrawRect", "getCartesianPose", "getSnapToUBall", "convertUBallToBall"]) {
      const f = make();
      delete f.world[name];
      throws(f.run, name);
      f.world[name] = () => Promise.resolve(0);
      throws(f.run, `synchronous ${name}`);
    }
    const f = make();
    f.world.getCartesianPose = () => null;
    delete f.world.getSnapToUBall;
    throws(f.run, "getCartesianPose");
    assert(!f.events.some(event => event[0] === "snap"), "unreached readers are not requested");
  });

  await test("mouth validates reached native selectors, rectangles and signed-short Cartesian coordinates", () => {
    for (const key of ["toy", "universal", "pet"]) {
      for (const bad of [undefined, null, 0.5, 0x80000000]) {
        const f = make(); f.indices[key] = bad;
        throws(f.run, "signed");
      }
    }
    for (const index of [-1, 1]) {
      const f = make(); f.indices.toy = index;
      throws(f.run, "model ball");
    }
    for (const pose of [null, { points: [], bounds: {} }, { points: [null], bounds: {} }]) {
      const f = make(); f.poses.set(f.pet, pose);
      throws(f.run, "model ball");
    }
    for (const [key, value] of [["left", 0.5], ["top", undefined], ["right", 0x80000000]]) {
      const f = make(); f.rects.get(f.toy)[key] = value;
      throws(f.run, "rectangle");
    }
    for (const value of [32768, -32769, 0.5, NaN, undefined]) {
      const f = make(); f.poses.get(f.pet).points[0][0] = value;
      throws(f.run, "signed-short");
      f.poses.get(f.pet).points[0][0] = 0; f.poses.get(f.pet).bounds.top = value;
      throws(f.run, "signed-short");
    }
  });
}
