import { isSignedInteger } from "./goal-selection.js";

// CharacterSprite::GetDistanceToSprite1 [0x4b5050,0x4b512f), ordinal 4314.
// SHA256: 56452f41676cc7c740e923b3aa63da3707bb1ff0678ff056dfd5992c47aacd12.
// CharacterSprite::GetSpriteSpeed1 [0x4b5390,0x4b5483), ordinal 4925.
// SHA256: 26de52f69cfd5a32eeb106ecf7fe3891eca2072ac82edbea00717282776fe695.
// Distance: actor v+318(target) at 0x4b5064, then v+318(actor) at 0x4b5074.
// Speed: v+330 is IsSpriteBeingHeldByCursor1, not a cursor type test.
// Held: shell +2f8/+2fc at 0x4b53b6/bc, fresh shell +300/+304 at 0x4b53c9/d1.
// Otherwise v+27c (0x4b5474) is GetSpeed: 0x420b50 loads binary64 +3bd0.
// Rounding constants: binary64 0.5 at 0x5a9570, 0 at 0x5a9578;
// _ftol thunk 0x594300 -> IAT 0x5a73b0. Integer squares/add wrap before FSQRT.
// getSpriteVelocity returns {field3bd0}, the raw signed polar-velocity magnitude;
// do not reconstruct it from Cartesian velocity or supply the final integer speed.
// getSpriteLocation(actor,target) is the existing spatial-reader primitive boundary.
// All point callbacks return signed {x,y}; all callbacks are synchronous.
// No actor.execution fields, scene mutations, time stepping, or movement are implied.

function ftol(value) {
  // _ftol converts to signed 64-bit; callers consume only EAX. Invalid conversion
  // produces 0x8000000000000000, whose low dword is zero (masked x87 exceptions).
  return !Number.isFinite(value) || value < -(2 ** 63) || value >= 2 ** 63 ? 0 : Math.trunc(value) | 0;
}

export function nativeRoundedPointDistance(first, second) {
  const dy = (first.y - second.y) | 0, dx = (first.x - second.x) | 0;
  const squared = (Math.imul(dy, dy) + Math.imul(dx, dx)) | 0;
  // Both bodies FILD the signed, already-wrapped sum. Negative sums yield NaN;
  // the unordered comparisons and _ftol return zero, not sqrt(abs(sum)).
  const distance = Math.sqrt(squared);
  if (Number.isNaN(distance)) return 0;
  const integral = ftol(distance);
  return distance - integral < .5 ? integral : (integral + 1) | 0;
}

export function createNativeSpriteKinematics(actor, world) {
  const pointer = (value, name, nullable = false) => {
    if (nullable && value === null || value !== null && typeof value === "object" && !Array.isArray(value)) return value;
    throw new Error(`Native kinematics requires ${name} reference${nullable ? " or null" : ""}.`);
  };
  pointer(actor, "actor");
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native kinematics requires ${name}.`);
    const value = world[name](...args);
    if (value !== null && value !== undefined && typeof value.then === "function") {
      throw new Error(`Native kinematics requires synchronous ${name}.`);
    }
    return value;
  };
  const point = (name, ...args) => {
    const value = call(name, ...args);
    const x = value?.x, y = value?.y;
    if (!isSignedInteger(x) || !isSignedInteger(y)) throw new Error(`Native ${name} requires signed x/y.`);
    return { x, y };
  };
  function getDistanceToSprite(target) {
    pointer(target, "target", true);
    const destination = point("getSpriteLocation", actor, target);
    const origin = point("getSpriteLocation", actor, actor);
    return nativeRoundedPointDistance(destination, origin);
  }
  function getSpriteSpeed(target) {
    pointer(target, "target", true);
    if (target === null) return 0;
    const held = call("isSpriteBeingHeldByCursor", actor, target);
    if (typeof held !== "boolean") throw new Error("Native isSpriteBeingHeldByCursor requires a boolean.");
    if (held) {
      const current = point("getCursorPosition", actor);
      const previous = point("getPreviousCursorPosition", actor);
      return nativeRoundedPointDistance(current, previous);
    }
    const velocity = call("getSpriteVelocity", actor, target);
    const magnitude = velocity?.field3bd0;
    if (typeof magnitude !== "number") throw new Error("Native getSpriteVelocity requires binary64 field3bd0.");
    return ftol(magnitude);
  }
  return { getDistanceToSprite, getSpriteSpeed };
}
