export class SimulationClock {
  constructor() {
    this.paused = false;
    this.speed = 1;
    this.lastTime = null;
  }

  reset() {
    this.lastTime = null;
  }

  setPaused(paused) {
    if (typeof paused !== "boolean") throw new Error("Simulation pause must be a boolean");
    this.paused = paused;
    this.reset();
  }

  setSpeed(speed) {
    if (![1, 2, 3].includes(speed)) throw new Error("Simulation speed must be 1, 2 or 3");
    this.speed = speed;
    this.reset();
  }

  advance(time, enabled = true) {
    if (!Number.isFinite(time) || time < 0 || (this.lastTime !== null && time < this.lastTime)) {
      throw new Error("Simulation timestamps must be finite, nonnegative and monotonic");
    }
    if (typeof enabled !== "boolean") throw new Error("Simulation enabled must be a boolean");
    const delta = this.lastTime === null ? 0 : Math.min(0.05, (time - this.lastTime) / 1000);
    this.lastTime = time;
    // Repeat the original bounded step instead of enlarging physics integration steps.
    return enabled && !this.paused && delta > 0 ? Array(this.speed).fill(delta) : [];
  }
}
