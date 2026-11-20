import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';

// PetSprite::IsLocomotionTargetReached [005285b0,00528812), 610 bytes including both RETs.
// SHA256: bd4c78252bd065f440798fc0b0c8a6f0130743ef29a6132ee9f2e2b9e9d37ccb.
// Pins: 005285cf=8b86043e0000; 00528660=03d1; 00528720=0f8fe0000000;
// 0052879e=8b86d43d0000; 005287c2=ff927c030000; 005287f8=7c0c.
// All world readers are synchronous and actor-first. Spatial readers correspond to
// actor v+318/+328, shelf/horizon to +348/+364, rotation to +374, point angle to +37c.
// Smart-reference offsets identify the embedded node: 3dc8's pointer is at 3dd4.
export function createNativeLocomotionReached(actor, world) {
  const validateTarget=target=>{if(!nativeRuntimeMemoryFor(target))resolveSpriteTarget(target);};
  validateTarget(actor);
  if ((!nativeRuntimeMemoryFor(actor)&&actor?.kind !== "pet") || !actor.execution || typeof actor.execution !== "object") {
    throw new Error("Native locomotion reached requires a pet actor with execution fields.");
  }
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native locomotion reached requires ${name}.`);
    const value = world[name](actor, ...args);
    if (value != null && typeof value.then === "function") {
      throw new Error(`Native locomotion reached requires synchronous ${name}.`);
    }
    return value;
  };
  const integer = (value, name) => {
    if (!isSignedInteger(value)) throw new Error(`Native locomotion reached requires signed ${name}.`);
    return value;
  };
  const byte = (value, name) => {
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new Error(`Native locomotion reached requires byte ${name}.`);
    }
    return value;
  };
  const predicate = (name, target) => {
    const value = call(name, target);
    if (typeof value !== "boolean") throw new Error(`Native locomotion reached requires boolean ${name}.`);
    return value;
  };
  const location = target => {
    const value = call("getSpriteLocation", target);
    return {
      x: integer(value?.x, "location x"),
      y: integer(value?.y, "location y"),
    };
  };
  const halfWidth = target => {
    const value = call("getSpriteDrawRect", target);
    const bounds = ["left", "top", "right", "bottom"].map(key => integer(value?.[key], `rectangle ${key}`));
    return Math.trunc(((bounds[2] - bounds[0]) | 0) / 2);
  };
  const rotation = () => integer(call("getSpriteRotation", actor), "rotation");
  function isLocomotionTargetReached(target) {
    validateTarget(target);
    if (target === null) return false;
    const state = actor.execution;
    let distanceLimit, lower, upper, tolerance, centerDistance;
    if (byte(state.flag3dc4, "flag3dc4") !== 0) {
      distanceLimit = integer(state.field3e04, "field3e04");
      lower = -128;
      upper = tolerance = 128;
      centerDistance = 0;
    } else {
      distanceLimit = integer(state.field3d5c, "field3d5c");
      lower = integer(state.field3d60, "field3d60");
      upper = integer(state.field3d64, "field3d64");
      tolerance = integer(state.field3d68, "field3d68");
      centerDistance = byte(state.flag3d7c, "flag3d7c");
    }
    const targetPoint = location(target);
    const actorPoint = location(actor);
    const dx = (targetPoint.x - actorPoint.x) | 0;
    const dy = (targetPoint.y - actorPoint.y) | 0;
    const squared = (Math.imul(dx, dx) + Math.imul(dy, dy)) | 0;
    // Signed IMUL/ADD precede FSQRT. Masked invalid sqrt reaches _ftol's
    // 64-bit indefinite (low EAX=0); unordered comparisons do not increment it.
    let distance = squared < 0 ? 0 : Math.floor(Math.sqrt(squared) + 0.5);
    if (centerDistance === 0) {
      distance = (distance - halfWidth(target)) | 0;
      distance = (distance - halfWidth(actor)) | 0;
    }
    if (distance > distanceLimit) return false;
    let rotationAccepted;
    if (predicate("isSpriteInShelf", target) || predicate("isSpriteAboveHorizon", target)) {
      rotationAccepted = !(rotation() < 64 && rotation() > -64);
    } else {
      if (lower > upper) upper = (upper + 256) | 0;
      rotationAccepted = rotation() >= lower && rotation() <= upper;
    }
    // These readers run even when rotationAccepted is false. The first location
    // remains the earlier actor snapshot; only the reference's location is fresh.
    const reference = call("getSmartReferenceTarget", 0x3dc8);
    validateTarget(reference);
    const referencePoint = location(reference);
    let angle = integer(call("ptToPtAngle", actorPoint, referencePoint), "point angle");
    if (angle === 0x7fff) angle = 0;
    let difference = normalizeAngle((rotation() - angle) | 0);
    if (difference < 0) difference = (-difference) | 0;
    return rotationAccepted && difference <= tolerance;
  }
  return { isLocomotionTargetReached };
}

// NormalizeAngleFunc [00490760,0049078d), 45 bytes, SHA256:
// af648e07eaf612c33d1138c7b1c481ca810979348bcde808fe07389262e28d96.
// Both signed endpoints survive; the shifts retain overflow at INT_MIN/MAX.
function normalizeAngle(value) {
  if (value < -128) value = (value + ((((127 - value) | 0) >>> 8) << 8)) | 0;
  if (value > 128) value = (value - ((((value + 127) | 0) >>> 8) << 8)) | 0;
  return value;
}
