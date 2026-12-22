import { advanceAim, normalizePetzAngle } from "../motion.js";
import { rotateHeadPoint, rotateNativeActorPoint, rotationBasis } from "../../shared/texture-orientation.js";

const limit = (value, range) => Math.max(-range, Math.min(range, value));
const scale = 16;

// Keep fractional angles through the game's aim and braking steps. Slow
// down over the last few degrees before rounding for the pose renderer.
export function createPlayerLook(initialYaw, random = Math.random) {
  let previousYaw = initialYaw, glance = null, wait = 0, irisX = 0, irisY = 0;
  const channels = [-initialYaw * scale, 0, 0].map(value => ({ value, velocity: 0 }));
  function aim(axis, target, rate, acceleration) {
    const channel = channels[axis];
    target = Math.round(target * scale);
    rate = Math.min(rate * scale, Math.max(1, Math.abs(target - channel.value) * 0.32));
    channels[axis] = advanceAim({ ...channel, target, rate, acceleration: acceleration * scale, damping: 0.85, braking: 0 });
    return Math.round(channels[axis].value / scale) || 0;
  }

  return function look(action, yaw, watch, lead, stroke) {
    const idle = action === "idle" && Math.abs(yaw) <= 80;
    const turning = action.startsWith("turn") || action === "walk";
    let target = lead, nod = 6 * stroke, tilt = 9 * stroke;
    let eyeX = 0, eyeY = 0;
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
        eyesOnly: random() < 0.4,
      } : null;
      wait = glance?.eyesOnly ? 4 + Math.floor(random() * 5) : 15 + Math.floor(random() * 23);
    }
    if (idle) {
      const focus = watch ?? glance;
      const dx = focus?.x ?? 0, dy = focus?.y ?? 0;
      // Use the screen look's six units per ten pixels continuously so
      // a slow pointer doesn't advance the muzzle in ten-pixel jumps.
      const horizontal = focus?.eyesOnly ? 0 : dx * 0.6;
      target = limit(-horizontal - yaw, 58);
      nod = focus?.eyesOnly ? 0 : limit(-dy * 0.6, 15);
      tilt = limit(horizontal / 10, 5);
      eyeX = dx / (focus?.eyesOnly ? 20 : 62) + (channels[0].value / scale - target) / 10;
      eyeY = dy / 32 + (channels[1].value / scale - nod) / 7;
    } else if (turning) {
      eyeX = limit((channels[0].value / scale - lead) / 12, 2);
      if (watch) {
        nod = -watch.y * 0.5;
        eyeY = watch.y / 18;
      }
    }
    // A glance takes a few ticks to cross the eye, even on a reversal.
    irisX += limit(limit(Math.round(eyeX), 3) - irisX, 2);
    irisY += limit(limit(Math.round(eyeY), 2) - irisY, 1);

    // Let the shoulders carry some of the turn. The neck absorbs the
    // rest, including turns across the signed angle boundary.
    const delta = normalizePetzAngle(previousYaw - yaw);
    previousYaw = yaw;
    channels[0].value = limit(channels[0].value + Math.round(delta * 0.55 * scale), 67 * scale);
    const head = [aim(0, limit(target, 58), turning ? 9 : 6, turning ? 3 : 1.5),
      aim(1, nod, 3, 0.9), aim(2, tilt, 1.5, 0.35)];
    return { head, gaze: { mode: 1, x: irisX, y: irisY } };
  };
}

// Rotate a pupil relative to its eye. Rounding the two screen positions
// independently makes a fixed gaze jitter when the head bobs.
export function pupilOffset(frame, { ball, iris }, head, actor, pointScale = 256) {
  const offset = frame[iris].map((v, i) => Math.trunc((v - frame[ball][i]) * pointScale / 4));
  const [x, y] = rotateNativeActorPoint(rotateHeadPoint(offset, head), actor);
  return [Math.round(x / 64) || 0, Math.round(y / 64) || 0];
}

// The native blink reserves three or four ticks. Close quickly and let
// the lids reopen more slowly over the current expression.
export function blinkAmount(previous, blink) {
  if (!blink.closed) return Math.max(0, previous - 0.3);
  return blink.countdown === 0 ? 0.5 : Math.min(1, previous + 0.6);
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
