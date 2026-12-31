export const TILE_SIZE = 256;
const MAX_SURFACE_SIZE = 1024;
const MAX_ANGLE = 32767;

function integer(value, low, high, label) {
  if (!Number.isInteger(value) || value < low || value > high) {
    throw new Error(`${label} must be an integer from ${low} through ${high}`);
  }
}

function surfaceExtent(value, label) {
  if (value === undefined) return TILE_SIZE;
  integer(value, 1, MAX_SURFACE_SIZE, label);
  return value;
}

function axisPlacement(size, diameter, angle, surfaceSize = TILE_SIZE) {
  const repeats = Math.trunc(surfaceSize / size);
  const period = repeats >= 2 && repeats * size === surfaceSize
    ? size * Math.trunc(repeats / 2) : Math.trunc(surfaceSize / 2);
  const center = Math.trunc((surfaceSize - diameter) / 2);
  const requested = center + Math.trunc(Math.imul(angle, diameter) / 128);
  let origin = requested;
  if (period > 0) {
    if (origin < 0) origin += Math.ceil(-origin / period) * period;
    if (origin + diameter > surfaceSize) {
      origin -= Math.ceil((origin + diameter - surfaceSize) / period) * period;
    }
  }
  const fits = origin >= 0 && origin + diameter <= surfaceSize;
  return { origin, requested, center, period, fits };
}

export function texturePlacement(width, height, diameter, horizontal = 0, vertical = 0,
  surfaceWidth = TILE_SIZE, surfaceHeight = TILE_SIZE) {
  return placementFor(width, height, diameter, horizontal, vertical, -MAX_ANGLE, MAX_ANGLE,
    surfaceWidth, surfaceHeight, false);
}

// Like texturePlacement, but returns null instead of throwing when a valid
// sampling diameter or wrapped window cannot fit inside a custom smaller tile.
export function optionalTexturePlacement(width, height, diameter, horizontal = 0, vertical = 0,
  surfaceWidth = TILE_SIZE, surfaceHeight = TILE_SIZE) {
  return placementFor(width, height, diameter, horizontal, vertical, -MAX_ANGLE, MAX_ANGLE,
    surfaceWidth, surfaceHeight, true);
}

// A hidden marking can accumulate signed DWORD angles until the next sample.
// CircleTexture 4643d0 wraps the signed product and rebases both angles together.
// The rasterizer needs bounded angles that reach this sample's exact pixel.
// Rounding away from zero reverses the truncation in axisPlacement.
export function traceTexturePlacement(width, height, diameter, horizontal, vertical, live,
  surfaceWidth = TILE_SIZE, surfaceHeight = TILE_SIZE, allowOverflow = false) {
  if (!live || (Math.abs(horizontal) <= MAX_ANGLE && Math.abs(vertical) <= MAX_ANGLE)) {
    const placement = placementFor(width, height, diameter, horizontal, vertical, -MAX_ANGLE, MAX_ANGLE,
      surfaceWidth, surfaceHeight, allowOverflow);
    return { horizontal, vertical, placement };
  }
  const sw = surfaceExtent(surfaceWidth, "Texture surface width");
  const sh = surfaceExtent(surfaceHeight, "Texture surface height");
  const placement = placementFor(width, height, diameter, horizontal, vertical, -0x80000000, 0x7fffffff,
    sw, sh, allowOverflow);
  if (!placement) return { horizontal, vertical, placement: null };
  const centerX = Math.trunc((sw - diameter) / 2);
  const centerY = Math.trunc((sh - diameter) / 2);
  const angle = (origin, center) => Math.sign(origin - center) * Math.ceil(Math.abs(origin - center) * 128 / diameter);
  return { horizontal: angle(placement.x, centerX), vertical: angle(placement.y, centerY), placement };
}

function placementFor(width, height, diameter, horizontal, vertical, low, high,
  surfaceWidth = TILE_SIZE, surfaceHeight = TILE_SIZE, allowOverflow = false) {
  const sw = surfaceExtent(surfaceWidth, "Texture surface width");
  const sh = surfaceExtent(surfaceHeight, "Texture surface height");
  integer(width, 1, sw, "Texture width");
  integer(height, 1, sh, "Texture height");
  integer(diameter, 1, 128, "Sampling diameter");
  integer(horizontal, low, high, "Horizontal texture angle");
  integer(vertical, low, high, "Vertical texture angle");
  const x = axisPlacement(width, diameter, horizontal, sw);
  const y = axisPlacement(height, diameter, vertical, sh);
  if (!x.fits || !y.fits) {
    if (allowOverflow) return null;
    throw new Error("Texture sampling window cannot fit inside the native tile");
  }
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
  const sw = surfaceExtent(source.surfaceWidth, "Texture surface width");
  const sh = surfaceExtent(source.surfaceHeight, "Texture surface height");
  integer(source.width, 1, sw, "Texture width");
  integer(source.height, 1, sh, "Texture height");
  if (!(source.data instanceof Uint8ClampedArray) || source.data.length !== source.width * source.height * 4) {
    throw new Error("Texture source must contain one RGBA pixel per source image pixel");
  }
}

export function sampleTexture(source, diameter, horizontal = 0, vertical = 0) {
  validateTextureSource(source);
  const placement = texturePlacement(source.width, source.height, diameter, horizontal, vertical,
    source.surfaceWidth, source.surfaceHeight);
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
