import { selectNativeBallStrip } from "../native-ball-filmstrip.js";
import { stepNativeAlpo2D } from "../native-alpo-physics-motion.js";

// The Playpen's drag is (100 - adjective 10) / 100 for the star ball,
// yarn and milk. The bottle uses the same ground motion without a filmstrip.
export function createPlayerToy(index, x, y, vx, vy, top, height = 0, rise = 0, size = index ? 32 : 36) {
  const screen = { left: 6, top: top - 32, right: 394, bottom: 384 };
  const rubber = index === 0, drag = [0.98, 0.95, 0.60][index];
  const gravity = 3.25;
  height = Math.min(height, y - size);
  const fields = { 0x3bd0: Math.hypot(vx, vy), 0x3bd8: Math.atan2(vy, vx), 0x3be0: 0, 0x3be8: 0 };
  const read = offset => fields[offset], write = (offset, value) => { fields[offset] = value; };
  let rect = { field0: x - 16, field4: y - 32, field8: x + 16, fieldc: y };
  const speed = () => height || rise ? Math.max(1, fields[0x3bd0]) : fields[0x3bd0];
  function advance() {
    let hit = false, landed = false;
    const next = stepNativeAlpo2D(rect, screen, drag, read, write, Math.trunc, () => { hit = true; });
    if (next) {
      // The native routine reflects on the tick after crossing an edge.
      // Keep that rectangle for physics and clip the visible contact point.
      const tx = Math.max(22, Math.min(378, next.field0 + 16));
      const ty = Math.max(top, Math.min(384, next.fieldc));
      x = tx;
      y = ty;
      rect = next;
    }
    // The ground point drives pursuit. Only the picture lifts above it.
    // Gravity is in logical pixels per 50 ms tick at half canvas scale.
    if (height || rise) {
      height += rise - gravity / 2;
      rise -= gravity;
      if (height > y - size) {
        height = y - size;
        rise = Math.min(0, rise);
      }
      if (height <= 0) {
        landed = true;
        height = 0;
        rise = rubber && rise < -8 ? -rise * 0.45 : 0;
        fields[0x3bd0] *= rubber ? 0.78 : 0.55;
      }
    } else {
      fields[0x3bd0] -= rubber ? 0.5 : 0.65;
    }
    if (hit) fields[0x3bd0] *= rubber ? 0.55 : 0.35;
    if (fields[0x3bd0] < 1) fields[0x3bd0] = 0;
    return { x, y, height, speed: speed(), direction: fields[0x3bd8], hit, landed };
  }

  // Keep the future positions the pet saw when it chose where to meet
  // the ball. Playback consumes exactly those same physics ticks.
  const queue = [];
  return {
    index, milk: index === 2, x, y, height, speed: speed(), strip: "RestingA", frame: 0,
    predict(ticks) {
      while (queue.length < ticks && (queue.at(-1) ?? this).speed) queue.push(advance());
      return queue[ticks - 1] ?? queue.at(-1) ?? this;
    },
    step(strips) {
      if (!this.speed) return;
      Object.assign(this, queue.shift() ?? advance());
      if (!strips || !this.speed) return;
      if (++this.frame === strips[this.strip].length || (this.hit && this.speed > 3)) {
        selectNativeBallStrip(scale => Math.PI * scale, () => this.direction, () => this.speed, name => {
          this.strip = name;
          this.frame = 0;
        });
      }
    },
  };
}
