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

function yawChannel(channel) {
  if (channel !== 0) throw new Error(`Unsupported Fudger channel ${channel}; only global yaw (0) is implemented`);
}

function roundAwayFromZero(value) {
  return value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5);
}

function minimumYawDifference(from, to) {
  const difference = ((to - from) % 256 + 256) % 256;
  return difference > 128 ? difference - 256 : difference;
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
      const difference = minimumYawDifference(previous, this.target);
      let stoppingDistance = 0;
      let speed = this.velocity;
      const positive = speed > 0;
      if (speed !== 0) {
        for (let i = 0; i < 10000; i++) {
          work();
          stoppingDistance += speed;
          speed += positive ? -this.acceleration : this.acceleration;
          if ((speed > 0) !== positive) break;
        }
      }
      stoppingDistance /= this.braking + 1;
      const low = previous + this.velocity - this.acceleration;
      const high = previous + this.velocity + this.acceleration;
      let output;
      // Native capture/braking comparisons use raw target coordinates, not angular distance.
      if (Math.abs(this.velocity) <= this.acceleration && low <= this.target && this.target <= high) {
        output = this.target;
        this.velocity = 0;
      } else {
        const predicted = previous + stoppingDistance;
        const accelerate = (previous < this.target && predicted < this.target) ||
          (previous > this.target && predicted > this.target);
        const direction = accelerate ? (difference > 0 ? 1 : -1) : (this.velocity > 0 ? -1 : 1);
        this.velocity = Math.max(-this.rate, Math.min(this.rate, this.velocity + direction * this.acceleration));
        output = roundAwayFromZero(previous + this.velocity);
        this.velocity *= this.damping;
      }
      step = output - previous;
      this.yaw = normalizePetzAngle(output);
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
