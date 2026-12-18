// Where a head and its eyes aim to look at a point of the screen, as Petz 5 and Babyz work it out
// (ScriptSprite::SetHeadTarget and SetEyesTarget, VA 0x4d9237 and 0x4d90ac in Babyz.exe): a yaw and a nod that grow
// with the point's distance from the neck, less the body's own turn, and a tenth of the distance for the irises. The
// two games keep their looks by rules of their own: web/petz/eyelids.js and web/babyz/look.mjs.
import { normalizePetzAngle } from "./native-arithmetic.js";

export const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
export const point2 = (point, low, high) => point && ["x", "y"].every(key =>
  Number.isInteger(point[key]) && point[key] >= low && point[key] <= high);

function screenTargetDelta(target, context) {
  if (!point2(target, -0x80000000, 0x7fffffff) ||
      !point2(context?.neck, -0x80000000, 0x7fffffff) || typeof context.reverse !== "boolean") {
    throw new Error("Screen targets require signed 32-bit target/neck points and an explicit reverse flag.");
  }
  const x = (context.neck.x - target.x) | 0, y = (context.neck.y - target.y) | 0;
  // Bound the research domain before x87 float conversion or distance arithmetic.
  if (Math.abs(x) > 65535 || Math.abs(y) > 65535) {
    throw new Error("Screen target deltas beyond -65535..65535 are not reconstructed.");
  }
  return context.reverse ? { x: -x, y: -y } : { x, y };
}

function irisTarget(delta) {
  return { mode: 1, x: Math.trunc(delta.x / -10) || 0, y: Math.trunc(delta.y / -10) || 0 };
}

export function irisTargetFromScreen(target, context) {
  if (target === null) return { mode: 1, x: 0, y: 0 };
  return irisTarget(screenTargetDelta(target, context));
}

export function headTargetFromScreen(target, context) {
  if (target === null) return { head: { yaw: 0, pitch: 0 }, iris: { mode: 1, x: 0, y: 0 } };
  const delta = screenTargetDelta(target, context);
  const { distanceDivisor, bodyAlignment, trackingMode, facing, yawLimits } = context;
  if (!signed32(distanceDivisor) || !Number.isInteger(bodyAlignment) || Math.abs(bodyAlignment) > 128 ||
      !signed32(trackingMode) || !signed32(facing) || !yawLimits ||
      !signed32(yawLimits.min) || !signed32(yawLimits.max) || yawLimits.min > yawLimits.max) {
    throw new Error("Head targets require a signed divisor/mode/facing, alignment from -128..128 and ordered signed yaw limits.");
  }
  let yaw = 0, pitch = 0;
  if (delta.x !== 0 || delta.y !== 0) {
    if (distanceDivisor === 0) throw new Error("Noncoincident head targets require a nonzero distance divisor.");
    const distance = Math.trunc(Math.sqrt(delta.x * delta.x + delta.y * delta.y));
    const magnitude = Math.max(-64, Math.min(64, Math.trunc(distance / distanceDivisor) * 6));
    const direction = Math.atan2(delta.y, delta.x);
    yaw = Math.trunc(Math.cos(direction) * magnitude) || 0;
    pitch = Math.trunc(Math.sin(direction) * magnitude) || 0;
    if (trackingMode === 1) {
      yaw = facing < 0 || (facing === 0 && Math.abs(bodyAlignment) > 64) ?
        normalizePetzAngle(128 - bodyAlignment - yaw) : normalizePetzAngle(yaw - bodyAlignment);
    } else {
      yaw -= bodyAlignment;
    }
  }
  if (trackingMode === 0) {
    const { min, max } = yawLimits;
    if (yaw > max && yaw > 130 && normalizePetzAngle((max - bodyAlignment) | 0) < -64) {
      yaw = max;
    } else if (yaw < max && yaw < -130 && normalizePetzAngle((min - bodyAlignment) | 0) > 64) {
      // The native negative-seam branch compares yaw to max, not min.
      yaw = min;
    }
  }
  return { head: { yaw: normalizePetzAngle(yaw), pitch }, iris: irisTarget(delta) };
}
