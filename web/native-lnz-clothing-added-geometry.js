import { createNativeLnzAddedBalls } from './native-lnz-added-balls.js';
import { updateNativeLnzBallGroups } from './native-lnz-ball-groups.js';
import { createNativeLnzLinesPaint } from './native-lnz-lines-paint.js';

//472230 transform/copy,472520 insertion and472750 removal. Definitions and
// lines retain their fourteen/ten-DWORD flat backing. The temporary vectors
// contain actual raw allocations, not rendering models. No heap is owned here.
// Adjustment records are24 bytes: flag,+4/+8/+c offsets,+10 double scale.
const fail = name => { throw new Error(`Native added clothing geometry requires ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD');
  return value;
};
const nil = value => value === null || value === 0;
export function nativeLnzAddedClothingData(pointer) {
  const bytes = ArrayBuffer.isView(pointer) ? pointer : pointer?.backing;
  if (!ArrayBuffer.isView(bytes)) fail('actual native byte backing');
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
const get = (pointer, index) => nativeLnzAddedClothingData(pointer).getInt32(index * 4, true);
const put = (pointer, index, value) => nativeLnzAddedClothingData(pointer).setInt32(index * 4, value, true);
const byte = (pointer, index, value) => nativeLnzAddedClothingData(pointer).setUint8(index, value);
const flag = (row, value) => {
  if (row.field4 instanceof Uint8Array) byte(row.field4, 0, value);
  else row.field4 = value;
};

//45b320 and its two inlined copies retain _ftol's low DWORD, even outside
// signed32 range. Invalid signed64 conversion yields8000000000000000.
function roundedInteger(value) {
  const integer = Number.isFinite(value) && value >= -(2 ** 63) && value < 2 ** 63 ? Math.trunc(value) | 0 : 0;
  if (value > 0) return value - integer < 0.5 ? integer : (integer + 1) | 0;
  if (value < 0) return integer - value < 0.5 ? integer : (integer - 1) | 0;
  return 0;
}
// The x87 precision is53 bits, but the adjustment multiply keeps its extended
// exponent until horizontal/vertical factors are stored as qwords. Retaining
// that exponent matters when a large adjustment is followed by a small ratio.
function shiftRound(n, shift) {
  if (shift <= 0) return n << BigInt(-shift);
  const bits = BigInt(shift), q = n >> bits, r = n - (q << bits), half = 1n << (bits - 1n);
  return q + BigInt(r > half || (r === half && (q & 1n) !== 0n));
}
function dyadic(value) {
  const data = new DataView(new ArrayBuffer(8)); data.setFloat64(0, value, true);
  const bits = data.getBigUint64(0, true), exponent = Number((bits >> 52n) & 2047n);
  let n = (bits & ((1n << 52n) - 1n)) | (exponent ? 1n << 52n : 0n);
  if (bits >> 63n) n = -n;
  return { n, e: exponent ? exponent - 1075 : -1074 };
}
function product(a, b) {
  const n = a.n * b.n, negative = n < 0n, magnitude = negative ? -n : n;
  let shift = Math.max(0, magnitude.toString(2).length - 53), result = shiftRound(magnitude, shift);
  // Round-to-even can carry into a54th bit. Normalize it before a later
  // qword store so minimum-normal values never evaluate2**-1075 first.
  if (result >= 1n << 53n) { result >>= 1n; shift++; }
  return { n: negative ? -result : result, e: a.e + b.e + shift };
}
//4722e3..4722f9: optional adjustment multiply followed by a scale multiply
// and a qword store. Exposed separately to verify the x87 boundary before
// the caller's integer rounding hides subnormal differences.
export function nativeLnzAddedClothingScale(scale, adjustment, ratio) {
  const fallback = (scale * adjustment) * ratio;
  if (![scale, adjustment, ratio].every(Number.isFinite)) return fallback;
  const value = product(product(dyadic(scale), dyadic(adjustment)), dyadic(ratio));
  if (value.n === 0n) return Object.is(fallback, -0) ? -0 : 0;
  const negative = value.n < 0n, magnitude = negative ? -value.n : value.n;
  const top = magnitude.toString(2).length - 1 + value.e;
  if (top > 1023) return negative ? -Infinity : Infinity;
  if (top >= -1022) return Number(value.n) * 2 ** value.e;
  const result = Number(shiftRound(magnitude, -1074 - value.e)) * Number.MIN_VALUE;
  return negative ? -result : result;
}

export function createNativeLnzAddedClothingGeometry(world) {
  const added = createNativeLnzAddedBalls(world), linesPaint = createNativeLnzLinesPaint(world, {});
  function transform(lnz, parameters, definitions, start) {
    const parent = get(definitions.field0, 0);
    const reference = signed(lnz.field18) !== 0
      ? Math.trunc(((get(lnz.field8c8?.field188, parent) + get(lnz.field1d270, parent)) | 0) / 2)
      : signed(parameters.fieldc);
    signed(parameters.fieldc); //4098f0 diagnostic is a verified RET.
    const width = signed(parameters.field4);
    const first = definitions.field0, base = signed(parameters.fieldc);
    const widthRatio = width / signed(lnz.field118fc), offset = get(first, 9), sum = (base + offset) | 0;
    const adjustment = lnz.field3210;
    const heightRatio = signed(parameters.field8) / signed(lnz.field11900);
    const scale = reference / (sum * heightRatio - offset * heightRatio);
    let multiplier = 1;
    if (!nil(adjustment)) {
      const at = signed(parameters.field0) * 24, data = nativeLnzAddedClothingData(adjustment);
      if (data.getUint8(at)) multiplier = data.getFloat64(at + 16, true);
    }
    const horizontal = nativeLnzAddedClothingScale(scale, multiplier, widthRatio), vertical = nativeLnzAddedClothingScale(scale, multiplier, heightRatio);
    const destination = lnz.field15110;
    for (let i = 0; i < signed(definitions.field4); i++) {
      byte(lnz.field35cc, (signed(lnz.field8) + i + start) | 0, 0);
      const source = definitions.field0, row = (start + i) * 14;
      for (let word = 0; word < 14; word++) put(destination, row + word, get(source, i * 14 + word));
      const ball = (signed(lnz.field8) + i + start) | 0;
      put(lnz.field87d4, ball * 10, 0); byte(lnz.field87d4, ball * 40 + 36, 0); byte(lnz.field87d4, ball * 40 + 37, 0);
      // The next coordinate is loaded before the previous coordinate store.
      const x = roundedInteger(get(destination, row + 1) * horizontal), yInput = get(destination, row + 2);
      put(destination, row + 1, x);
      const y = roundedInteger(yInput * vertical), zInput = get(destination, row + 3);
      put(destination, row + 2, y); put(destination, row + 3, roundedInteger(zInput * horizontal));
      const liveAdjustment = lnz.field3210;
      if (!nil(liveAdjustment)) {
        const at = signed(parameters.field0) * 24, data = nativeLnzAddedClothingData(liveAdjustment);
        if (data.getUint8(at)) {
          const dx = data.getInt32(at + 4, true), oldX = get(destination, row + 1), oldY = get(destination, row + 2), oldZ = get(destination, row + 3);
          put(destination, row + 1, (oldX + dx) | 0);
          put(destination, row + 2, (oldY + data.getInt32(at + 8, true)) | 0);
          put(destination, row + 3, (oldZ + data.getInt32(at + 12, true)) | 0);
        }
      }
      put(destination, row + 9, roundedInteger(get(destination, row + 9) * vertical));
    }
  }
  function findSpace(first, end, vacant, requested) {
    let start = first;
    while (start < end) {
      while (start < end && !vacant(start)) start++;
      if (start >= end) break;
      let last = start;
      while (last < end && vacant(last)) {
        if (((last - start + 1) | 0) >= requested()) break;
        last++;
      }
      // Native preserves the beginning of a short free tail and extends it.
      if (last >= end) break;
      if (((last - start + 1) | 0) >= requested() && vacant(last)) break;
      start = (last + 1) | 0;
    }
    return start;
  }
  function insert(lnz, parameters, definitions, addedOutput, lines, lineOutput) {
    addedOutput.value = signed(lnz.fieldc);
    const needed = signed(definitions.field4);
    if (needed <= 0) return;
    const end = signed(lnz.fieldc), first = signed(lnz.field10);
    const start = findSpace(first, end, index => get(lnz.field15110, index * 14 + 10) === 0, () => needed);
    transform(lnz, parameters, definitions, start);
    const count = signed(definitions.field4), oldCount = signed(lnz.fieldc);
    lnz.fieldc = Math.max(oldCount, (start + count) | 0);
    added.copy(lnz, start, signed(definitions.field4));
    updateNativeLnzBallGroups(lnz);
    addedOutput.value = start;
    const firstLine = signed(lnz.field37cc), endLine = signed(lnz.field37d0);
    const lineStart = findSpace(firstLine, endLine, index => get(lnz.field37d4, index * 10) < 0, () => signed(lines.field4));
    const destination = lnz.field37d4;
    for (let i = 0; i < signed(lines.field4); i++) {
      const source = lines.field0, row = (lineStart + i) * 10;
      for (let word = 0; word < 10; word++) put(destination, row + word, get(source, i * 10 + word));
      const addedStart = signed(addedOutput.value), left = get(destination, row), base = signed(lnz.field8);
      put(destination, row, (left + base + addedStart) | 0);
      const nextBase = signed(lnz.field8), nextStart = signed(addedOutput.value), right = get(destination, row + 1);
      put(destination, row + 1, (right + nextBase + nextStart) | 0);
      linesPaint.addLine(lnz, (lineStart + i) | 0);
    }
    const lineCount = signed(lines.field4), oldLines = signed(lnz.field37d0);
    lnz.field37d0 = Math.max(oldLines, (lineStart + lineCount) | 0);
    lineOutput.value = lineStart;
  }
  function remove(lnz, first, count, firstLine, lineCount) {
    const end = (signed(first) + signed(count)) | 0, oldCount = signed(lnz.fieldc);
    if (end >= oldCount) lnz.fieldc = (oldCount - count) | 0;
    else for (let index = first; index < end; index++) {
      byte(lnz.field35cc, (signed(lnz.field8) + index) | 0, 1);
      put(lnz.field15110, index * 14 + 9, 0); put(lnz.field15110, index * 14 + 10, 0);
      byte(lnz.field87d4, ((signed(lnz.field8) + index) | 0) * 40 + 37, 1);
      const row = lnz.field8dc?.[(signed(lnz.field8) + index) | 0];
      if (!row) fail('ball texture record');
      row.field0 = -1; flag(row, 1); signed(row.field8.field4); row.field8.field4 = 0;
    }
    for (let index = (signed(lnz.fieldc) - 1) | 0; index >= 0 && get(lnz.field15110, index * 14 + 10) === 0; index--) lnz.fieldc = (signed(lnz.fieldc) - 1) | 0;
    updateNativeLnzBallGroups(lnz);
    const lineEnd = (signed(firstLine) + signed(lineCount)) | 0, oldLines = signed(lnz.field37d0);
    if (lineEnd >= oldLines) lnz.field37d0 = (oldLines - lineCount) | 0;
    else for (let index = firstLine; index < lineEnd; index++) {
      put(lnz.field37d4, index * 10 + 1, -1); put(lnz.field37d4, index * 10, -1);
    }
    for (let index = (signed(lnz.field37d0) - 1) | 0; index >= 0 && get(lnz.field37d4, index * 10) < 0; index--) lnz.field37d0 = (signed(lnz.field37d0) - 1) | 0;
  }
  return { transform, insert, remove };
}
