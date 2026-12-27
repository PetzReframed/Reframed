// The paint parser and age interpolation use the same direction calculation at 474495..4744d3.
// The x87 control word selects 53 significand bits and retains the extended
// exponent range. Each operation rounds the mantissa once. A subnormal
// store to binary64 rounds the register result a second time.
export function normalizedDirection(x, y, z) {
  if (![x, y, z].every(Number.isFinite) || (x === 0 && y === 0 && z === 0)) {
    const inverse = 1 / Math.sqrt((x * x + y * y) + z * z);
    return [inverse * x, inverse * y, inverse * z];
  }
  const bits = new DataView(new ArrayBuffer(8));
  const normalize = (m, e) => m >= 2 ? { m: m / 2, e: e + 1 } :
    m < 1 && m !== 0 ? { m: m * 2, e: e - 1 } : { m, e };
  const parts = value => {
    const magnitude = Math.abs(value);
    if (magnitude === 0) return { m: 0, e: 0 };
    bits.setFloat64(0, magnitude, true);
    let exponent = (bits.getUint32(4, true) >>> 20) & 2047;
    if (exponent === 0) {
      // Exact scaling normalizes even the smallest binary64 subnormal.
      bits.setFloat64(0, magnitude * 2 ** 52, true);
      exponent = ((bits.getUint32(4, true) >>> 20) & 2047) - 52;
    }
    bits.setUint32(4, (bits.getUint32(4, true) & 0xfffff) | 0x3ff00000, true);
    return { m: bits.getFloat64(0, true), e: exponent - 1023 };
  };
  const multiply = (a, b) => a.m === 0 || b.m === 0 ? { m: 0, e: 0 } :
    normalize(a.m * b.m, a.e + b.e);
  const add = (a, b) => {
    if (a.m === 0) return b;
    if (b.m === 0) return a;
    if (a.e < b.e) [a, b] = [b, a];
    // Beyond 53 exponent bits the smaller positive addend is strictly below
    // half an ULP of a. At exactly 53 bits, retain ties for nearest-even.
    return a.e - b.e > 53 ? a : normalize(a.m + b.m * 2 ** (b.e - a.e), a.e);
  };
  const store = value => {
    if (value.m === 0) return 0;
    if (value.e >= -1022) return value.m * 2 ** value.e;
    bits.setFloat64(0, value.m, true);
    const significand = (bits.getBigUint64(0, true) & ((1n << 52n) - 1n)) | (1n << 52n);
    const shift = BigInt(-1022 - value.e);
    const whole = significand >> shift, remainder = significand - (whole << shift);
    const half = 1n << (shift - 1n);
    const rounded = whole + BigInt(remainder > half || (remainder === half && (whole & 1n) !== 0n));
    return Number(rounded) * Number.MIN_VALUE;
  };
  const values = [x, y, z].map(parts);
  const sum = add(add(multiply(values[0], values[0]), multiply(values[1], values[1])), multiply(values[2], values[2]));
  const odd = sum.e & 1;
  const root = normalize(Math.sqrt(sum.m * (odd ? 2 : 1)), (sum.e - odd) / 2);
  const inverse = normalize(1 / root.m, -root.e);
  return values.map((value, index) => {
    const result = store(multiply(value, inverse));
    return [x, y, z][index] < 0 || Object.is([x, y, z][index], -0) ? -result : result;
  });
}
