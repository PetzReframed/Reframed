export function normalizePetzAngle(angle) {
  if (!Number.isInteger(angle) || angle < -0x80000000 || angle > 0x7fffffff) {
    throw new Error("Petz angle must be a signed 32-bit integer");
  }
  if (angle < -128) angle += Math.floor((127 - angle) / 256) * 256;
  if (angle > 128) angle -= Math.floor((angle + 127) / 256) * 256;
  return angle;
}

export class YawDrift {
  constructor() {
    this.yaw = 0;
    this.drift = 0;
  }

  set(channel, drift) {
    if (channel !== 0) throw new Error(`Unsupported Fudger channel ${channel}; only global yaw drift (0) is implemented`);
    if (!Number.isInteger(drift) || drift < -0x80000000 || drift > 0x7fffffff) {
      throw new Error("Yaw drift must be a signed 32-bit integer");
    }
    this.drift = drift;
  }

  advance() {
    this.yaw = normalizePetzAngle((this.yaw + this.drift) | 0);
    return { yaw: this.yaw, step: this.drift };
  }

  snapshot() {
    return { yaw: this.yaw, drift: this.drift };
  }
}
