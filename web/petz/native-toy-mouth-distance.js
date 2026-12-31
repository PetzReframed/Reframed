import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";
import { nativeBallScreenPoint } from "./eyelids.js";

// ToySprite3D::GetToyDistFromPetMouth: [0x4ed570, 0x4ed61d), 173 bytes.
// SHA256: a8b2555e3976b730c452266d63cfa68bb69127467b866986882a9189ec2049bd.
// GetBallOffset 0x455140: signed-short Cartesian point - frame origin + draw origin.
// Its 80-byte body SHA256: acd51d89b5e452637c8f1637f509a6ca48a5f05931afad6d4e65b1eab36313d0.
// _ftol: 0x594300 -> IAT 0x5a73b0 -> MSVCRT.dll; return consumes its low EAX.
// Readers: getToyMouthBall(toy) observes +0x3c68; getSnapToUBall(toy) is slot
// 0x314; convertUBallToBall(pet, universal) is slot 0xe8. getDrawRect is slot 0x28.
// getCartesianPose(sprite) exposes GetCartesianCoordinates (0x4564b0) for
// XBallz +0x3080 / BallState +0x31b8: {points:[[x,y,z],...],bounds:{left,top}}.
// Those are final signed-short Cartesian coordinates, not untransformed model points.
export function createNativeToyMouthDistance(world) {
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native mouth distance requires ${name}.`);
    const result = world[name](...args);
    if (result !== null && result !== undefined && typeof result.then === "function") {
      throw new Error(`Native mouth distance requires synchronous ${name}.`);
    }
    return result;
  };
  const integer = (name, ...args) => {
    const result = call(name, ...args);
    if (!isSignedInteger(result)) throw new Error(`Native mouth distance requires signed ${name}.`);
    return result;
  };
  const requireSprite = (sprite, kind) => {
    resolveSpriteTarget(sprite);
    if (sprite?.kind !== kind) throw new Error(`Native mouth distance requires a non-null ${kind} sprite.`);
  };
  function ballPoint(sprite, index) {
    const rect = call("getDrawRect", sprite);
    if (!rect || !["left", "top", "right", "bottom"].every(key => isSignedInteger(rect[key]))) {
      throw new Error("Native mouth distance requires a signed getDrawRect rectangle.");
    }
    const pose = call("getCartesianPose", sprite);
    if (!Array.isArray(pose?.points) || index < 0 || index >= pose.points.length ||
        !Array.isArray(pose.points[index]) || pose.points[index].length < 2) {
      throw new Error("Native mouth distance model ball is absent from getCartesianPose.");
    }
    const [x, y] = pose.points[index];
    return nativeBallScreenPoint({ x, y }, { x: pose.bounds?.left, y: pose.bounds?.top },
      { x: rect.left, y: rect.top });
  }
  function getToyDistFromPetMouth(toy, pet) {
    requireSprite(toy, "object");
    const toyPoint = ballPoint(toy, integer("getToyMouthBall", toy));
    requireSprite(pet, "pet");
    const universal = integer("getSnapToUBall", toy);
    const petPoint = ballPoint(pet, integer("convertUBallToBall", pet, universal));
    return nativeMouthDistance(petPoint, toyPoint);
  }
  return { getToyDistFromPetMouth };
}

export function nativeMouthDistance(petPoint, toyPoint) {
  const dx = (petPoint.x - toyPoint.x) | 0, dy = (petPoint.y - toyPoint.y) | 0;
  // x87 retains exact integer squares here; binary64 sqrt alone can round up
  // just below an integer. Correct that boundary before the _ftol low-EAX return.
  const squared = BigInt(dx) ** 2n + BigInt(dy) ** 2n;
  let distance = BigInt(Math.floor(Math.sqrt(Number(squared))));
  if (distance * distance > squared) distance--;
  else if ((distance + 1n) ** 2n <= squared) distance++;
  return Number(distance) | 0;
}
