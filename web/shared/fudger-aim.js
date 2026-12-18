// One update of a Fudger that aims at a target (Fudger::DoFudgeModeAim), which Petz 5 and Babyz share: the channel
// speeds up toward its target, slows down within its stopping distance and lands on the target.
export function signedInteger(value, name) {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    throw new Error(`${name} must be a signed 32-bit integer`);
  }
}

export function roundAwayFromZero(value) {
  return value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5);
}

export function advanceAim({ value, target, velocity, rate, acceleration, damping, braking },
  difference = target - value, work = () => {}) {
  signedInteger(value, "Aim value");
  signedInteger(target, "Aim target");
  signedInteger(difference, "Aim difference");
  if (!Number.isFinite(velocity) || !Number.isFinite(rate) || rate < 0 ||
      !Number.isFinite(acceleration) || acceleration < 1 || !Number.isFinite(damping) || damping < 0 || damping > 1 ||
      !Number.isInteger(braking) || braking < 0 || braking >= 0x7fffffff || typeof work !== "function") {
    throw new Error("Aim stepping requires finite velocity/rate, acceleration >= 1, damping 0..1 and " +
      "bounded nonnegative braking.");
  }
  let stoppingDistance = 0;
  let speed = velocity;
  const positive = speed > 0;
  if (speed !== 0) {
    for (let i = 0; i < 10000; i++) {
      work();
      stoppingDistance += speed;
      speed += positive ? -acceleration : acceleration;
      if ((speed > 0) !== positive) break;
    }
  }
  stoppingDistance /= braking + 1;
  const low = value + velocity - acceleration;
  const high = value + velocity + acceleration;
  // Native capture/braking comparisons use raw targets, even for circular channels.
  if (Math.abs(velocity) <= acceleration && low <= target && target <= high) {
    return { value: target, velocity: 0 };
  }
  const predicted = value + stoppingDistance;
  const accelerate = (value < target && predicted < target) || (value > target && predicted > target);
  const direction = accelerate ? (difference > 0 ? 1 : -1) : (velocity > 0 ? -1 : 1);
  velocity = Math.max(-rate, Math.min(rate, velocity + direction * acceleration));
  const output = roundAwayFromZero(value + velocity);
  signedInteger(output, "Aim output");
  return { value: output, velocity: velocity * damping };
}
