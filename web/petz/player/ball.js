import { stepNativeAlpo2D } from "../native-alpo-physics-motion.js";

// The Playpen has a flat surface. The star ball keeps its speed longer
// than yarn (adjective 10 in the two toy definitions).
export function createPlayerBall(index, x, y, vx, vy, top) {
  const screen = { left: 6, top: top - 32, right: 394, bottom: 384 };
  const drag = index === 0 ? 0.98 : 0.95;
  const fields = { 0x3bd0: Math.hypot(vx, vy), 0x3bd8: Math.atan2(vy, vx), 0x3be0: 0, 0x3be8: 0 };
  const read = offset => fields[offset], write = (offset, value) => { fields[offset] = value; };
  let rect = { field0: x - 16, field4: y - 32, field8: x + 16, fieldc: y }, angle = 0;
  function advance() {
    const next = stepNativeAlpo2D(rect, screen, drag, read, write, Math.trunc, () => {});
    if (next) {
      angle += (next.field0 - rect.field0) / 16;
      rect = next;
    }
    return { x: rect.field0 + 16, y: rect.fieldc, angle, speed: fields[0x3bd0] };
  }

  // Keep the future positions the pet saw when it chose where to meet
  // the ball. Playback consumes exactly those same physics ticks.
  const queue = [];
  return {
    index, x, y, angle, speed: fields[0x3bd0],
    predict(ticks) {
      while (queue.length < ticks && (queue.at(-1) ?? this).speed) queue.push(advance());
      return queue[ticks - 1] ?? queue.at(-1) ?? this;
    },
    step() {
      if (this.speed) Object.assign(this, queue.shift() ?? advance());
    },
  };
}
