import { YawMotion, normalizePetzAngle } from "../motion.js";
import { nativeSignedRound } from "../../shared/native-arithmetic.js";

// The locomotion direction uses 256 units per turn. A pet facing the
// viewer travels down the screen at yaw zero.
export function headingTo(dx, dy) {
  if (dx === 0 && dy === 0) return 0;
  return normalizePetzAngle(nativeSignedRound(Math.atan2(-dy, -dx) * 128 / Math.PI) + 64);
}

export function walkYaws(from, to, count) {
  // Aim over the shortest arc in local coordinates. The native braking
  // calculation compares raw angles, so crossing ±128 must not split it.
  const delta = normalizePetzAngle(to - from), distance = Math.abs(delta);
  const motion = new YawMotion();
  motion.setTarget(0, distance);
  motion.enableAim(0, true);
  const path = [0];
  while (path.at(-1) < distance) {
    path.push(Math.min(distance, path.at(-1) + motion.advance().step));
  }

  // Keep the game's normal aim speed on a walk. If the available steps
  // are shorter, fit the complete acceleration and braking to those poses.
  const end = Math.min(path.length - 1, count - 1);
  return Array.from({ length: count }, (_, i) => {
    if (i >= end) return to;
    const t = i * (path.length - 1) / end, j = Math.floor(t);
    const progress = nativeSignedRound(path[j] + (t - j) * (path[j + 1] - path[j]));
    return normalizePetzAngle(from + Math.sign(delta) * progress);
  });
}

export function turnPlan(species, from, to) {
  // State 6 selects the rear paw from current minus desired yaw. The
  // species scripts enable aim after three poses and stop two before the end.
  const delta = normalizePetzAngle(from - to);
  const large = Math.abs(delta) > 64;
  const action = (large ? 40 : 39) - (delta > 0 ? 2 : 0);
  const pivot = species === "cat" ? (delta > 0 ? 53 : 50) : (delta > 0 ? 45 : 21);
  const yaws = [from, from, ...walkYaws(from, to, large ? 9 : 6), to, to];
  return { action: "turn" + action, pivot, yaws };
}
