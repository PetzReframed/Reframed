import { walkNativeYarnStrand } from "../native-yarn-strand.js";

// The ball records one displacement per game tick, including when held.
// Only the current centre is interpolated between ticks.
export function createYarnStrand(colors) {
  const state = { field3c70: 0, field3cc8: 300, field3ccc: 0 };
  const bytes = new Uint8Array(10 * 8), samples = new DataView(bytes.buffer);
  let previousX, previousY;
  function step(x, y) {
    x = Math.round(x);
    y = Math.round(y);
    bytes.copyWithin(8, 0, 72);
    samples.setInt32(0, (previousX ?? x) - x, true);
    samples.setInt32(4, (previousY ?? y) - y, true);
    previousX = x;
    previousY = y;
    state.field3ccc ^= 1;
  }
  function draw(ctx, x, y) {
    state.field3c70 = 0;
    ctx.save();
    walkNativeYarnStrand(state, samples, Math.round(x), Math.round(y), (px, py, rng) => {
      if (py < 0 || py >= 400) return;
      // The yarn module alternates palette entries 80 and 89.
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = colors[rng() % 2];
        ctx.fillRect(px + i, py, 1, 1);
      }
    });
    ctx.restore();
  }
  return { step, draw };
}
