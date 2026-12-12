// Two conversions the drawing code of Petz 5 and Babyz shares: an angle in 256ths of a turn brought into -128..128,
// and a float rounded to a signed integer with halves away from zero.
const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;

export function normalizePetzAngle(angle) {
  if (!Number.isInteger(angle) || angle < -0x80000000 || angle > 0x7fffffff) {
    throw new Error("Petz angle must be a signed 32-bit integer");
  }
  if (angle < -128) angle += Math.floor((127 - angle) / 256) * 256;
  if (angle > 128) angle -= Math.floor((angle + 127) / 256) * 256;
  return angle;
}

export function nativeSignedRound(value) {
  if (!Number.isFinite(value)) throw new Error("Native signed rounding requires a finite value.");
  const integer = Math.trunc(value);
  const fraction = value - integer;
  const rounded = fraction >= .5 ? integer + 1 : fraction <= -.5 ? integer - 1 : integer;
  if (!signed32(rounded)) throw new Error("Native signed rounding exceeds the supported integer range.");
  return rounded || 0;
}
