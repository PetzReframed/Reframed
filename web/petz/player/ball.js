import { selectNativeBallStrip } from "../native-ball-filmstrip.js";
import { stepNativeAlpo2D } from "../native-alpo-physics-motion.js";
import { diskPasses, diskSpeed, diskDrift, diskReturnY, diskLandingTicks, diskLoop } from "../native-disk-flight.js";

// Slots follow the generator checkboxes and the visual packets. Ground drag
// uses (100 - adjective 10) / 100, taking the midpoint of a random range.
export const playerToys = [
  { title: "Throw the rubber star ball", x: 65, y: 332, drag: 0.98, speed: 11, rise: 12, fetch: true, bounce: 0.45 },
  { title: "Roll the yarn ball", x: 324, y: 302, drag: 0.95, speed: 10 },
  { title: "Offer milk", x: 300, y: 166, drag: 0.60 },
  { title: "Toss the bone", x: 198, y: 356, drag: 0.60, speed: 12, rise: 10, chew: true },
  { title: "Throw the tennis ball", x: 355, y: 220, drag: 0.94, speed: 13, rise: 13, fetch: true, bounce: 0.38 },
  { title: "Kick the soccer ball", x: 58, y: 180, drag: 0.96, speed: 13, rise: 5, bounce: 0.26 },
  { title: "Throw the flying disk", x: 128, y: 296, drag: 0.80, speed: 16, fetch: true },
  { title: "Tease with the red feather", x: 158, y: 130, drag: 0.08, speed: 5 },
  { title: "Offer the wool chew doll", x: 275, y: 377, drag: 0.70, chew: true },
];

// Sprite_Toss 4a5240 uses a free flight rather than Alpo ground physics.
// The pen is half the native scale. Both flight strips last ten updates.
function* flyDisk(x, y, direction, strength, top) {
  const rand = () => Math.floor(Math.random() * 8192);
  let passes = diskPasses(strength), drift = 0, ticks = 0, frame = 0;
  let strip = diskLoop(true, rand);
  for (;;) {
    const speed = diskSpeed(passes) / 2;
    x += Math.cos(direction) * speed;
    drift = diskDrift(drift, !passes, rand());
    y += Math.sin(direction) * speed + drift / 2;
    frame = (frame + 1) % 10;
    if (passes) {
      ticks++;
      // The green disk is 48 pixels wide. Wait until the whole sprite
      // clears the edge before reversing, even on a diagonal throw.
      if (x <= -24 || x >= 424 || y <= 0 || y >= 418) {
        strip = diskLoop(false, rand);
        y = diskReturnY(Math.round(y * 2), 200, rand()) / 2;
        const right = direction > -Math.PI / 2 && direction < Math.PI / 2;
        x = right ? 425 : -25;
        direction = right ? Math.PI : 0;
        drift = -drift;
        passes--;
        // Leave one full strip for the landing before the next wall.
        ticks = passes ? 0 : Math.min(30, diskLandingTicks(ticks, rand));
        if (!passes && y < top) y = top + 50 + (rand() % 100) / 2;
        yield { x, y, height: 0, speed, outside: true };
        for (let wait = 0; wait < 14; wait++) yield { x, y, height: 0, speed, outside: true };
        continue;
      }
    } else {
      ticks--;
      y = Math.min(371, y);
      if (ticks <= 0 && !frame && x >= 26 && x <= 374) return { x, y: y + 13, direction };
    }
    yield { x, y, height: 0, speed, frame, strip, outside: false, returning: !passes };
  }
}

export function createPlayerToy(index, x, y, vx, vy, top, height = 0, rise = 0, size = index ? 32 : 36, edge = 22) {
  const screen = { left: edge - 16, top: top - 32, right: 416 - edge, bottom: 384 };
  const { bounce, drag } = playerToys[index];
  const disk = index === 6, feather = index === 7, doll = index === 8;
  const gravity = 3.25;
  height = Math.min(height, y - size);
  const fields = { 0x3bd0: Math.hypot(vx, vy), 0x3bd8: Math.atan2(vy, vx), 0x3be0: 0, 0x3be8: 0 };
  const read = offset => fields[offset], write = (offset, value) => { fields[offset] = value; };
  const box = () => ({ field0: x - 16, field4: y - 32, field8: x + 16, fieldc: y });
  let rect = box();
  const strength = fields[0x3bd0] * 2;
  let flight = disk && strength >= 30 ? flyDisk(x, y - height, fields[0x3bd8], strength, top) : null;
  if (flight) {
    y -= height;
    height = rise = 0;
  }
  const speed = () => height || rise ? Math.max(1, fields[0x3bd0]) : fields[0x3bd0];
  function advance() {
    let hit = false, landed = false;
    if (flight) {
      const { value, done } = flight.next();
      if (!done) return value;
      flight = null;
      x = value.x;
      y = value.y;
      rect = box();
      fields[0x3bd8] = value.direction;
      fields[0x3bd0] = 5;
      return { x, y, height: 0, speed: 5, outside: false, flying: false, strip: "DroppedA", frame: 0, landed: true };
    }
    // Surface drag starts on contact. A thrown bone should keep its
    // forward motion in the air and stop quickly when it hits the floor.
    const friction = height || rise ? 0.99 : drag;
    const next = stepNativeAlpo2D(rect, screen, friction, read, write, Math.trunc, () => { hit = true; });
    if (next) {
      // The native routine reflects on the tick after crossing an edge.
      // Keep that rectangle for physics and clip the visible contact point.
      const tx = Math.max(edge, Math.min(400 - edge, next.field0 + 16));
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
        rise = bounce && rise < -8 ? -rise * bounce : 0;
        fields[0x3bd0] *= bounce ? 0.78 : 0.55;
      }
    } else {
      fields[0x3bd0] -= bounce ? 0.5 : 0.65;
    }
    if (hit) fields[0x3bd0] *= bounce ? 0.55 : 0.35;
    if (fields[0x3bd0] < 1) fields[0x3bd0] = 0;
    return { x, y, height, speed: speed(), direction: fields[0x3bd8], hit, landed };
  }

  // Keep the future positions the pet saw when it chose where to meet
  // the ball. Playback consumes exactly those same physics ticks.
  const queue = [];
  return {
    index, milk: index === 2, x, y, height, speed: speed(), angle: 0,
    flying: !!flight, strip: flight ? "UsedB" : "RestingA", frame: 0,
    predict(ticks) {
      while (queue.length < ticks && (queue.at(-1) ?? this).speed) queue.push(advance());
      return queue[ticks - 1] ?? queue.at(-1) ?? this;
    },
    step(strips) {
      const airborne = this.flying;
      if (this.speed) Object.assign(this, queue.shift() ?? advance());
      if (airborne) return;
      if (index === 3) {
        this.angle = this.height && vx ? this.angle + Math.sign(vx) * Math.PI / 6 : 0;
        return;
      }
      if (strips && (disk || feather || doll)) {
        if (++this.frame >= strips[this.strip].length) {
          this.frame = 0;
          this.strip = feather && this.strip === "RestingA" && Math.random() < 0.002 ? "Blown" : "RestingA";
        }
        return;
      }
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
