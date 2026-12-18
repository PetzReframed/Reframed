// The eyelids Petz 5 and Babyz share (XBallz::DrawEyeball, the eyelid Fudgers of ScriptSprite and
// CharacterSprite::HandleBlinkingHiccupingBurping): where a lid's edge lies on the eye and how far the lid comes down,
// the pixels it covers, the iris it pushes away, the blink and the step toward an expression. Each game keeps what
// differs: Petz 5 in web/petz/eyelids.js, Babyz in web/babyz/eyes.mjs.
import { nativeCircleRows } from "./ball-surface.js";
import { advanceAim } from "./fudger-aim.js";
import { nativeSignedRound, normalizePetzAngle } from "./native-arithmetic.js";
import { randomSample } from "./native-random.js";

const angle = (y, x) => x === 0 && y === 0 ? 0 : nativeSignedRound(Math.atan2(y, x) * 256 / (2 * Math.PI));

// The state of both eyes' lids: how far each is closed, in percent, and how far its edge is tilted, in 256ths of a
// turn.
export function validateEyelids(state) {
  if (!state || !["leftClosure", "rightClosure"].every(key => Number.isInteger(state[key]) &&
      state[key] >= -0x80000000 && state[key] <= 0x7fffffff) ||
      !["leftSlant", "rightSlant"].every(key => Number.isInteger(state[key]) &&
      state[key] >= -128 && state[key] <= 128)) {
    throw new Error("Eyelids require signed 32-bit closure values and slants from -128 through 128.");
  }
}

// What the lids take from the way the eyes look. DrawEyeball averages the two eyes' rotated bases, truncating each
// component, and `up` and `across` are the rows of that average.
export function eyelidDirection(up, across) {
  const inclination = 4 * angle(up[2], nativeSignedRound(Math.hypot(up[0], up[1])));
  const magnitude = Math.abs(inclination);
  const upAngle = angle(up[0], up[1]);
  const acrossAngle = angle(across[1], across[0]);
  const base = magnitude <= 64 ? -upAngle : magnitude >= 192 ? acrossAngle
    : Math.trunc((acrossAngle * magnitude - upAngle * (256 - magnitude)) / 256);
  return { inclination, base, across: angle(across[2], nativeSignedRound(Math.hypot(across[0], across[1]))) };
}

// The angle of an eye's upper lid, not yet folded into one turn, and its closure, for a closure from 1 through 100 and
// a slant that the caller has turned round for the eye it belongs to. A small slant leans with the head and can close
// the lid more: `narrowed(closure, amount)` gives the closure that the game's own float steps make of that amount.
export function slantedEyelid(direction, closure, slant, narrowed) {
  const remaining = 100 - closure;
  const lean = Math.trunc(slant * remaining / 100);
  if (Math.abs(lean) > 9) return { closure, angle: direction.base + lean };
  const correction = Math.trunc(((lean > 0 ? direction.across : -direction.across) + 27) * lean / 27) -
    Math.trunc(direction.across / 3);
  return { closure: correction > 0 ? narrowed(closure, correction * 3 * remaining * remaining) : closure,
    angle: direction.base + correction };
}

// The rows of an eye's circle of `extent` pixels that a lid of `height` pixels covers when its edge lies at `edge`,
// from the top one: the circle's one-pixel runs, cut by the edge.
export function eyelidHeightRows(extent, height, edge) {
  const size = extent - 1;
  const circle = nativeCircleRows(size);
  height--;
  const rotation = normalizePetzAngle(128 - edge);
  const magnitude = Math.abs(rotation);
  let slope = 0, intersection = 0;
  if (height >= 1 && height < size && magnitude >= 3 && magnitude <= 125) {
    const radians = normalizePetzAngle(rotation + 64) * Math.PI / 128;
    slope = -Math.tan(radians);
    const center = size / 2, distance = center - height;
    intersection = center - Math.cos(radians) * distance + (Math.sin(radians) * distance - center) * slope;
  }
  const rows = new Array(size);
  // Native DIB rows advance bottom-up; the returned rows use browser top-down Y.
  for (let row = 0; row < size; row++) {
    const span = circle[row];
    let start = span.start, end = span.end;
    if (height < 1) {
      end = start;
    } else if (height >= size || magnitude < 3) {
      if (row >= height) end = start;
    } else if (magnitude > 125) {
      if (row < size - height) end = start;
    } else {
      const cutoff = nativeSignedRound(intersection);
      if (rotation > 0) start = Math.max(start, Math.min(end, cutoff));
      else end = Math.min(end, Math.max(start, cutoff));
      intersection += slope;
    }
    rows[size - row - 1] = { start, end };
  }
  return rows;
}

// Where an iris lies once the upper lid, `height` pixels high at `edge`, has pushed it: an iris whose center the lid
// would cover moves along the lid's normal to its edge. `x` and `y` are the iris's offset from the center of an eye of
// half-width `half`.
export function pushedIris([x, y], half, height, edge) {
  const radians = edge * Math.PI / 128;
  const sine = Math.sin(radians), negativeCosine = -Math.cos(radians);
  const separation = -(height - half + x * sine + y * negativeCosine);
  if (separation >= 0) return [x, y];
  return [x + nativeSignedRound(separation * sine), y + nativeSignedRound(separation * negativeCosine)];
}

export function stepBlink(state, context, nextRandom, playSound) {
  const signed = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if (!state || !["countdown", "leftClosure", "rightClosure", "savedClosure"].every(key => signed(state[key])) ||
      typeof state.closed !== "boolean" || typeof state.special !== "boolean" || !context ||
      !signed(context.shellField30) || typeof context.asleep !== "boolean" ||
      !["fullness", "fatness"].every(key => Number.isInteger(context[key]) && context[key] >= 0 &&
        context[key] <= 100) ||
      typeof nextRandom !== "function" || typeof playSound !== "function") {
    throw new Error("Blink stepping requires explicit signed state, flags, shell/asleep/need context and " +
      "random/sound callbacks.");
  }
  const next = { ...state };
  if (next.countdown > 0) {
    next.countdown--;
    return { state: next, transition: null };
  }
  const chance = percent => (randomSample(nextRandom) >> 2) % 100 < percent;
  if (!next.closed) {
    next.savedClosure = next.leftClosure;
    next.leftClosure = next.rightClosure = 100;
    next.countdown = (randomSample(nextRandom) >> 2) % 2 + 2;
    next.closed = true;
    return { state: next, transition: "closed" };
  }
  next.leftClosure = next.rightClosure = next.savedClosure;
  next.countdown = (randomSample(nextRandom) >> 2) % 100 + 30;
  next.closed = false;
  if (next.special && context.shellField30 !== 0 && !context.asleep) {
    // Sound dispatch precedes both chance draws and may itself consume randomness.
    playSound(10);
    if (chance(50)) next.countdown *= 2;
    if (chance(5)) next.special = false;
  } else if ((context.fullness >= 98 || context.fatness >= 90) && chance(10)) {
    playSound(4);
  }
  return { state: next, transition: "opened" };
}

// One update of the four eyelid Fudgers toward `target`. `current` and `velocities`, what each channel moves in an
// update, change in place. The closures aim at rate 50 and the slants at 10 (Fudger::SetAimRate).
export function advanceEyelidChannels(current, target, velocities) {
  for (const key of Object.keys(velocities)) {
    const rate = key.endsWith("Closure") ? 50 : 10;
    const next = advanceAim({ value: current[key], target: target[key], velocity: velocities[key],
      rate, acceleration: rate / 3, damping: .9, braking: 0 });
    current[key] = next.value;
    velocities[key] = next.velocity;
  }
  validateEyelids(current);
}
