export const TILE_SIZE = 256;
const MAX_ANGLE = 32767;

function integer(value, low, high, label) {
  if (!Number.isInteger(value) || value < low || value > high) {
    throw new Error(`${label} must be an integer from ${low} through ${high}`);
  }
}

function axisPlacement(size, diameter, angle) {
  const repeats = Math.trunc(TILE_SIZE / size);
  const period = repeats >= 2 && repeats * size === TILE_SIZE
    ? size * Math.trunc(repeats / 2) : TILE_SIZE / 2;
  const center = Math.trunc((TILE_SIZE - diameter) / 2);
  const requested = center + Math.trunc(Math.imul(angle, diameter) / 128);
  let origin = requested;
  if (origin < 0) origin += Math.ceil(-origin / period) * period;
  if (origin + diameter > TILE_SIZE) {
    origin -= Math.ceil((origin + diameter - TILE_SIZE) / period) * period;
  }
  if (origin < 0 || origin + diameter > TILE_SIZE) {
    throw new Error("Texture sampling window cannot fit inside the native tile");
  }
  return { origin, requested, center, period };
}

export function texturePlacement(width, height, diameter, horizontal = 0, vertical = 0) {
  return placementFor(width, height, diameter, horizontal, vertical, -MAX_ANGLE, MAX_ANGLE);
}

// A hidden marking can accumulate signed DWORD angles until the next sample.
// CircleTexture 4643d0 wraps the signed product and rebases both angles together.
// The rasterizer needs bounded angles that reach this sample's exact pixel.
// Rounding away from zero reverses the truncation in axisPlacement.
export function traceTexturePlacement(width, height, diameter, horizontal, vertical, live) {
  if (!live || (Math.abs(horizontal) <= MAX_ANGLE && Math.abs(vertical) <= MAX_ANGLE)) {
    return { horizontal, vertical, placement: texturePlacement(width, height, diameter, horizontal, vertical) };
  }
  const placement = placementFor(width, height, diameter, horizontal, vertical, -0x80000000, 0x7fffffff);
  const center = Math.trunc((TILE_SIZE - diameter) / 2);
  const angle = origin => Math.sign(origin - center) * Math.ceil(Math.abs(origin - center) * 128 / diameter);
  return { horizontal: angle(placement.x), vertical: angle(placement.y), placement };
}

function placementFor(width, height, diameter, horizontal, vertical, low, high) {
  integer(width, 1, TILE_SIZE, "Texture width");
  integer(height, 1, TILE_SIZE, "Texture height");
  integer(diameter, 1, 128, "Sampling diameter");
  integer(horizontal, low, high, "Horizontal texture angle");
  integer(vertical, low, high, "Vertical texture angle");
  const x = axisPlacement(width, diameter, horizontal);
  const y = axisPlacement(height, diameter, vertical);
  const rebased = x.origin !== x.requested || y.origin !== y.requested;
  // Native wrapping rewrites both accumulated angles when either axis wraps.
  return {
    x: x.origin, y: y.origin, diameter, periodX: x.period, periodY: y.period, rebased,
    horizontal: rebased ? Math.trunc((x.origin - x.center) * 128 / diameter) : horizontal,
    vertical: rebased ? Math.trunc((y.origin - y.center) * 128 / diameter) : vertical,
  };
}

export function validateTextureSource(source) {
  if (!source) throw new Error("Texture source is required");
  integer(source.width, 1, TILE_SIZE, "Texture width");
  integer(source.height, 1, TILE_SIZE, "Texture height");
  if (!(source.data instanceof Uint8ClampedArray) || source.data.length !== source.width * source.height * 4) {
    throw new Error("Texture source must contain one RGBA pixel per source image pixel");
  }
}

export function sampleTexture(source, diameter, horizontal = 0, vertical = 0) {
  validateTextureSource(source);
  const placement = texturePlacement(source.width, source.height, diameter, horizontal, vertical);
  const data = new Uint8ClampedArray(diameter * diameter * 4);
  for (let y = 0; y < diameter; y++) {
    for (let x = 0; x < diameter; x++) {
      const from = (((placement.y + y) % source.height) * source.width +
        (placement.x + x) % source.width) * 4;
      const to = (y * diameter + x) * 4;
      data.set(source.data.subarray(from, from + 4), to);
    }
  }
  return { width: diameter, height: diameter, data, placement };
}
