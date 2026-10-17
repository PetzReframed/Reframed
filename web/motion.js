export function normalizePetzAngle(angle) {
  if (!Number.isInteger(angle) || angle < -0x80000000 || angle > 0x7fffffff) {
    throw new Error("Petz angle must be a signed 32-bit integer");
  }
  if (angle < -128) angle += Math.floor((127 - angle) / 256) * 256;
  if (angle > 128) angle -= Math.floor((angle + 127) / 256) * 256;
  return angle;
}

function signedInteger(value, name) {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    throw new Error(`${name} must be a signed 32-bit integer`);
  }
}

export function nativeFudgerChannels(selector) {
  signedInteger(selector, "Fudger selector");
  if (selector < 0) throw new Error("Negative native Fudger selectors are unsafe and are not supported.");
  if (selector < 59) return [selector];
  switch (selector) {
    case 59: return [6, 7];
    case 60: return [8, 9];
    case 61: return [19, 20];
    case 72: return Array.from({ length: 59 }, (_, index) => index);
    default: return [];
  }
}

export function setNativeFudgerTargets(channels, selector, target) {
  const selected = nativeFudgerChannels(selector);
  signedInteger(target, "Fudger target");
  if (!Array.isArray(channels) || channels.length !== 59) {
    throw new Error("Native Fudger targets require an explicit 59-slot channel inventory.");
  }
  const next = [...channels];
  for (const index of selected) {
    const channel = channels[index];
    if (!channel || typeof channel !== "object" || Array.isArray(channel)) {
      throw new Error(`Native Fudger channel ${index} requires an explicit state; no target was applied.`);
    }
    signedInteger(channel.fudgeMode, `Fudger channel ${index} mode`);
    next[index] = { ...channel, mode: "aim",
      target: channel.fudgeMode === 1 || channel.fudgeMode === 2 ? normalizePetzAngle(target) : target };
  }
  return { channels: next, selected };
}

export function setNativeFudgerAlignmentTargets(channels, selector, target) {
  const selected = nativeFudgerChannels(selector);
  signedInteger(target, "Fudger alignment target");
  if (!Array.isArray(channels) || channels.length !== 59) {
    throw new Error("Native Fudger alignment targets require an explicit 59-slot channel inventory.");
  }
  const next = [...channels];
  for (const index of selected) {
    const channel = channels[index];
    if (!channel || typeof channel !== "object" || Array.isArray(channel) ||
        (channel.alignment !== undefined && (!channel.alignment || typeof channel.alignment !== "object" || Array.isArray(channel.alignment)))) {
      throw new Error(`Native Fudger channel ${index} requires an explicit state and valid alignment metadata.`);
    }
    next[index] = { ...channel, alignment: { ...channel.alignment, target, pending: true } };
  }
  return { channels: next, selected };
}

export function initializeNativeFudgerAlignment(channel, steps) {
  if (typeof channel?.alignment?.pending !== "boolean") {
    throw new Error("Native Fudger alignment initialization requires an explicit pending flag.");
  }
  if (!channel.alignment.pending) return channel;
  signedInteger(steps, "Fudger alignment steps");
  if (steps === 0) throw new Error("Native zero-step alignment produces a nonfinite increment and is unsupported.");
  signedInteger(channel.fudgeMode, "Fudger mode");
  let difference = 0;
  if ([0, 1, 2].includes(channel.fudgeMode)) {
    signedInteger(channel.value, "Fudger value");
    signedInteger(channel.alignment.target, "Fudger alignment target");
    difference = channel.fudgeMode === 1 ? minimumYawDifference(channel.value, channel.alignment.target) :
      (channel.value - channel.alignment.target) | 0;
  }
  return { ...channel, mode: "align", alignment: { ...channel.alignment,
    pending: false, steps, elapsed: 0, accumulated: 0, increment: difference / steps } };
}

export function setNativeFudgerSwing(channel, target, alternate, length, damping) {
  if (!channel || typeof channel.mode !== "string" || typeof alternate !== "boolean" || !Number.isFinite(damping)) {
    throw new Error("Native swing setup requires a controller, explicit mode flag and finite damping.");
  }
  signedInteger(channel.target, "Previous swing target");
  signedInteger(target, "Swing target");
  signedInteger(length, "Swing length");
  const mode = alternate ? "swing-alt" : "swing";
  const retained = channel.mode === mode;
  if (retained && !Number.isFinite(channel.swing?.velocity)) {
    throw new Error("Continuing native swing requires its existing finite angular velocity.");
  }
  return { ...channel, mode, target, swing: { previousTarget: retained ? channel.target : target,
    velocity: retained ? channel.swing.velocity : 0, length: Math.max(5, length), damping: Math.max(.001, damping) } };
}

function yawChannel(channel) {
  if (channel !== 0) throw new Error(`Unsupported Fudger channel ${channel}; only global yaw (0) is implemented`);
}

function roundAwayFromZero(value) {
  return value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5);
}

function minimumYawDifference(from, to) {
  // Native MinDiffAngle subtracts at most one turn after folding descending targets.
  let value = to;
  if (to < from) value = ((((from - to + 255) >>> 8) << 8) + to) | 0;
  const difference = (value - from) | 0;
  return difference > 128 ? (difference - 256) | 0 : difference;
}

export function advanceAim({ value, target, velocity, rate, acceleration, damping, braking },
  difference = target - value, work = () => {}) {
  signedInteger(value, "Aim value");
  signedInteger(target, "Aim target");
  signedInteger(difference, "Aim difference");
  if (!Number.isFinite(velocity) || !Number.isFinite(rate) || rate < 0 ||
      !Number.isFinite(acceleration) || acceleration < 1 || !Number.isFinite(damping) || damping < 0 || damping > 1 ||
      !Number.isInteger(braking) || braking < 0 || braking >= 0x7fffffff || typeof work !== "function") {
    throw new Error("Aim stepping requires finite velocity/rate, acceleration >= 1, damping 0..1 and bounded nonnegative braking.");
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

export function stepNativeFudger(channel, inputValue, work = () => {}) {
  if (!channel || typeof channel.mode !== "string" || typeof channel.forceTarget !== "boolean" ||
      typeof work !== "function") {
    throw new Error("Native Fudger stepping requires explicit mode, forced-target flag and a synchronous work callback.");
  }
  for (const field of ["fudgeMode", "value", "previousValue", "min", "max"]) signedInteger(channel[field], `Fudger ${field}`);
  signedInteger(inputValue, "Fudger input");
  work();
  const state = { ...channel, value: inputValue };
  if (channel.mode === "idle" && !channel.forceTarget) return { state, value: inputValue, updated: false };
  state.previousValue = inputValue;
  const angular = channel.fudgeMode === 1 || channel.fudgeMode === 2;
  const normalize = value => angular ? normalizePetzAngle(value) : value;
  if (channel.forceTarget) {
    signedInteger(channel.target, "Forced Fudger target");
    state.forceTarget = false;
    state.value = channel.target;
  } else switch (channel.mode) {
    case "suspended": break;
    case "aim": {
      if (typeof channel.aimEnabled !== "boolean") throw new Error("Native aim stepping requires an explicit aim-enabled flag.");
      if (!channel.aimEnabled) break;
      signedInteger(channel.target, "Fudger target");
      const difference = channel.fudgeMode === 1 ? minimumYawDifference(inputValue, channel.target) :
        channel.fudgeMode === 0 || channel.fudgeMode === 2 ? (channel.target - inputValue) | 0 : 0;
      const next = advanceAim({ ...channel, value: inputValue }, difference, work);
      state.value = normalize(next.value);
      state.velocity = next.velocity;
      if (state.value <= channel.min) { state.value = channel.min; state.velocity = 0; }
      if (state.value >= channel.max) { state.value = channel.max; state.velocity = 0; }
      break;
    }
    case "drift":
      signedInteger(channel.drift, "Fudger drift");
      state.value = normalize((inputValue + channel.drift) | 0);
      break;
    case "align": {
      const alignment = channel.alignment;
      if (!alignment || !Number.isFinite(alignment.accumulated) || !Number.isFinite(alignment.increment)) {
        throw new Error("Native alignment stepping requires explicit finite accumulated motion and increment.");
      }
      signedInteger(alignment.steps, "Fudger alignment steps");
      signedInteger(alignment.elapsed, "Fudger alignment elapsed");
      const accumulated = alignment.accumulated + alignment.increment;
      const previous = Math.trunc(alignment.accumulated), current = Math.trunc(accumulated);
      signedInteger(previous, "Previous alignment truncation");
      signedInteger(current, "Current alignment truncation");
      const elapsed = (alignment.elapsed + 1) | 0;
      state.alignment = { ...alignment, accumulated, elapsed };
      state.value = normalize((inputValue + ((current - previous) | 0)) | 0);
      if (elapsed >= alignment.steps) state.mode = "idle";
      break;
    }
    case "coast": {
      if (!Number.isFinite(channel.velocity)) throw new Error("Native coasting requires finite velocity.");
      signedInteger(channel.coastDeceleration, "Fudger coast deceleration");
      signedInteger(channel.drift, "Fudger drift");
      const rounded = roundAwayFromZero(inputValue + channel.velocity);
      signedInteger(rounded, "Fudger coast output");
      state.value = (normalize(rounded) + channel.drift) | 0;
      state.velocity = channel.velocity + (channel.velocity > 0 ? (-channel.coastDeceleration) | 0 : channel.coastDeceleration);
      if (!Number.isFinite(state.velocity)) throw new Error("Native coasting velocity overflow is unsupported.");
      if ((state.velocity > 0) !== (channel.velocity > 0)) state.mode = "idle";
      break;
    }
    case "swing":
    case "swing-alt": {
      const swing = channel.swing;
      if (!swing || !Number.isFinite(swing.velocity) || !Number.isFinite(swing.damping) || swing.damping < .001) {
        throw new Error("Native swing stepping requires finite angular velocity and damping >= 0.001.");
      }
      signedInteger(channel.target, "Swing target");
      signedInteger(swing.previousTarget, "Previous swing target");
      signedInteger(swing.length, "Swing length");
      if (swing.length < 5) throw new Error("Native swing length must be at least 5.");
      const delta = (channel.target - swing.previousTarget) | 0;
      let angle = inputValue * (2 * Math.PI / 256);
      if (delta !== 0) angle = Math.atan2(Math.sin(angle) * swing.length + delta, Math.cos(angle) * swing.length);
      const acceleration = -Math.sin(angle) * (10 / swing.length) - swing.damping * swing.velocity;
      const velocity = swing.velocity + acceleration;
      const output = roundAwayFromZero((angle + swing.velocity + acceleration * .5) * (256 / (2 * Math.PI)));
      if (!Number.isFinite(velocity)) throw new Error("Native swing angular velocity overflow is unsupported.");
      signedInteger(output, "Swing output");
      state.swing = { ...swing, velocity };
      state.value = output;
      break;
    }
    default: throw new Error(`Native Fudger mode ${channel.mode} is not reconstructed; no controller effect was skipped.`);
  }
  state.value = Math.min(channel.max, Math.max(channel.min, state.value)) | 0;
  return { state, value: state.value, updated: true };
}

export class YawMotion {
  constructor() {
    this.yaw = 0;
    this.channelYaw = 0;
    this.drift = 0;
    this.mode = "idle";
    this.target = 0;
    this.aimEnabled = false;
    this.velocity = 0;
    this.accelerationFrames = 3;
    this.braking = 0;
    this.alignment = { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 };
    this.setDefaults(0, 1000, 3, 90, 0);
  }

  set(channel, drift) {
    yawChannel(channel);
    signedInteger(drift, "Yaw drift");
    this.drift = drift;
    this.mode = "drift";
  }

  setTarget(channel, target) {
    yawChannel(channel);
    this.target = normalizePetzAngle(target);
    this.mode = "aim";
  }

  enableAim(channel, enabled) {
    yawChannel(channel);
    this.aimEnabled = enabled;
  }

  setRate(channel, rate) {
    yawChannel(channel);
    signedInteger(rate, "Aim rate");
    if (rate < 0) throw new Error("Negative aim rates are not supported");
    this.rate = rate * .01;
    this.acceleration = Math.max(1, this.rate / this.accelerationFrames);
  }

  setDefaults(channel, rate, accelerationFrames, damping, braking) {
    yawChannel(channel);
    for (const value of [rate, accelerationFrames, damping, braking]) signedInteger(value, "Aim default");
    if (rate < 0 || accelerationFrames === 0 || damping > 100 || braking === 0x7fffffff) {
      throw new Error("Unsupported aim defaults: require nonnegative rate, nonzero acceleration frames, damping <= 100 and braking < INT_MAX");
    }
    // Negative optional fields retain their current settings in the native setter.
    if (accelerationFrames >= 0) this.accelerationFrames = accelerationFrames;
    if (damping >= 0) this.damping = damping * .01;
    if (braking >= 0) this.braking = braking;
    this.setRate(channel, rate);
    this.defaults = { rate: this.rate, acceleration: this.acceleration, damping: this.damping };
  }

  reset(channel) {
    yawChannel(channel);
    Object.assign(this, this.defaults);
    // Yaw's reset target is the native "no target" sentinel; velocity is not cleared.
    this.mode = "idle";
  }

  setupAlignment(channel, target) {
    yawChannel(channel);
    signedInteger(target, "Alignment target");
    if (target < -128 || target > 128) throw new Error("Alignment targets outside -128 to 128 are not supported");
    this.alignment.target = target;
    this.alignment.pending = true;
  }

  beginAlignment(steps) {
    signedInteger(steps, "Alignment frame count");
    if (steps < 0) throw new Error("Alignment frame count cannot be negative");
    if (!steps || !this.alignment.pending) return false;
    this.alignment = { target: this.alignment.target, pending: false, remaining: steps,
      increment: minimumYawDifference(this.channelYaw, this.alignment.target) / steps, accumulated: 0 };
    this.mode = "align";
    return true;
  }

  aimDifference(from, to) {
    return minimumYawDifference(from, to);
  }

  advance(work = () => {}) {
    work();
    let step = 0;
    if (this.mode === "drift") {
      step = this.drift;
      this.yaw = normalizePetzAngle((this.yaw + step) | 0);
    } else if (this.mode === "align") {
      const previous = Math.trunc(this.alignment.accumulated);
      this.alignment.accumulated += this.alignment.increment;
      step = Math.trunc(this.alignment.accumulated) - previous;
      this.yaw = normalizePetzAngle(this.yaw + step);
      if (--this.alignment.remaining === 0) this.mode = "idle";
    } else if (this.mode === "aim" && this.aimEnabled) {
      const previous = this.yaw;
      const next = advanceAim({ value: previous, target: this.target, velocity: this.velocity,
        rate: this.rate, acceleration: this.acceleration, damping: this.damping, braking: this.braking },
      this.aimDifference(previous, this.target), work);
      this.velocity = next.velocity;
      step = next.value - previous;
      this.yaw = normalizePetzAngle(next.value);
    }
    this.channelYaw = this.yaw;
    return { yaw: this.yaw, step };
  }

  correctFrameHeading(difference) {
    const correction = normalizePetzAngle(difference);
    this.yaw = normalizePetzAngle(this.yaw + difference);
    return correction;
  }

  snapshot() {
    return { yaw: this.yaw, channelYaw: this.channelYaw, drift: this.drift, mode: this.mode, target: this.target,
      aimEnabled: this.aimEnabled, velocity: this.velocity, rate: this.rate,
      acceleration: this.acceleration, damping: this.damping, braking: this.braking,
      alignment: { ...this.alignment } };
  }
}

class HeadYawMotion extends YawMotion {
  aimDifference(from, to) {
    return to - from;
  }
}

export function headAimTrace(initial, target, frames) {
  const angles = value => Array.isArray(value) && value.length === 3 &&
    [0, 1, 2].every(axis => Number.isInteger(value[axis]) && value[axis] >= -128 && value[axis] <= 128);
  if (!angles(initial) || !angles(target) || !Number.isInteger(frames) || frames < 1 || frames > 256) {
    throw new Error("Head aim requires initial/target angle triples from -128 through 128 and 1 through 256 frames.");
  }
  const channels = [new HeadYawMotion(), new YawMotion(), new YawMotion()];
  channels.forEach((channel, axis) => {
    channel.yaw = channel.channelYaw = initial[axis];
    channel.enableAim(0, true);
    channel.setTarget(0, target[axis]);
  });
  return Array.from({ length: frames }, () => channels.map(channel => channel.advance().yaw));
}
