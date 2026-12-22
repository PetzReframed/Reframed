import { advanceAim, normalizePetzAngle } from "../motion.js";
import { headTargetFromScreen } from "../../shared/look-targets.js";
import { rotationBasis } from "../../shared/texture-orientation.js";

const limit = (value, range) => Math.max(-range, Math.min(range, value));
const screen = { neck: { x: 0, y: 0 }, reverse: false, distanceDivisor: 10,
  bodyAlignment: 0, trackingMode: 0, facing: 0, yawLimits: { min: -64, max: 64 } };

// Retain the game's aim velocity between ticks. Use gentler acceleration
// for small glances than for looking ahead during a stepping turn.
export function createPlayerLook(initialYaw, random = Math.random) {
  let previousYaw = initialYaw, glance = null, wait = 0;
  const channels = [-initialYaw, 0, 0].map(value => ({ value, velocity: 0 }));
  function aim(axis, target, rate, acceleration) {
    const channel = channels[axis];
    channels[axis] = advanceAim({ ...channel, target, rate, acceleration, damping: 0.82, braking: 0 });
    return channels[axis].value;
  }

  return function look(action, yaw, watch, lead, stroke) {
    const idle = action === "idle" && Math.abs(yaw) <= 80;
    const turning = action.startsWith("turn") || action === "walk";
    let target = lead, nod = Math.round(6 * stroke), tilt = Math.round(9 * stroke);
    let gaze = { mode: 0 };
    if (!idle || watch) {
      glance = null;
      wait = 0;
    } else if (!wait) {
      wait = 12 + Math.floor(random() * 15);
    } else if (--wait <= 0) {
      // Hold a point between glances. Returning to the viewer is itself
      // a look, independent of where the idle animation loops.
      glance = !glance ? {
        x: (random() < 0.5 ? -1 : 1) * (20 + Math.floor(random() * 24)),
        y: Math.round(random() * 28 - 14),
      } : null;
      wait = 15 + Math.floor(random() * 23);
    }
    if (idle) {
      const focus = watch ?? glance;
      const { head, iris } = headTargetFromScreen(focus, screen);
      target = head.yaw - yaw;
      nod = limit(head.pitch, 15);
      tilt = limit(Math.round(-head.yaw / 8), 5) || 0;
      // Eyes find the new point first and relax as the muzzle follows.
      gaze = { mode: 1,
        x: limit(Math.round(iris.x / 3 + (channels[0].value - limit(target, 58)) / 9), 3),
        y: limit(Math.round(iris.y / 3 + (channels[1].value - nod) / 6), 2) };
    } else if (turning) {
      gaze = { mode: 1, x: limit(Math.round((channels[0].value - lead) / 12), 2), y: 0 };
    }

    // Let the shoulders carry some of the turn. The neck absorbs the
    // rest, including turns across the signed angle boundary.
    const delta = normalizePetzAngle(previousYaw - yaw);
    previousYaw = yaw;
    channels[0].value = limit(channels[0].value + Math.round(delta * 0.55), 67);
    const head = [aim(0, limit(target, 58), turning ? 9 : 6, turning ? 3 : 1.5),
      aim(1, nod, 3, 1), aim(2, tilt, 2, 1)];
    return { head, gaze };
  };
}

// Stepping turns already aim the skull into the turn. Preserve some of
// the clip's nod and tilt, then supply only the remaining horizontal aim.
// Raw clip rotations and live head rotations use different axis orders.
export function turnHead([yaw, pitch, roll], raw) {
  pitch -= Math.round(raw[0] * 0.7);
  roll -= Math.round(raw[2] * 0.7);
  const [x, , z] = rotationBasis(raw, [0, pitch, roll])[2];
  return [normalizePetzAngle(yaw - Math.round(Math.atan2(x, z) * 128 / Math.PI)), pitch, roll];
}
