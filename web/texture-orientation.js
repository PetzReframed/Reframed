import { texturePlacement } from "./texture-placement.js";

const identity = () => [[256, 0, 0], [0, 256, 0], [0, 0, 256]];
const rounded = value => value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5);
const trig = angle => {
  const radians = angle * Math.PI / 128;
  return [rounded(Math.cos(radians) * 256), rounded(Math.sin(radians) * 256)];
};

export function rotateRawPoint(point, rotation) {
  if (!integerVector(rotation, -128, 127)) {
    throw new Error("Raw point rotation requires three signed bytes");
  }
  if (!integerVector(point, -32768, 32767)) {
    throw new Error("Raw point rotation requires three signed 16-bit coordinates");
  }
  return rotateRawVector(point, rotation);
}

export function rotateRawOffset(offset, rotation) {
  if (!integerVector(offset, -65535, 65535) || !integerVector(rotation, -128, 127)) {
    throw new Error("Raw frame offsets require signed-short differences and three signed rotation bytes.");
  }
  return rotateRawVector(offset, rotation);
}

export function rotateNativeAddedOffset(offset, rotation) {
  if (!integerVector(offset, -0x80000000, 0x7fffffff) || !integerVector(rotation, -128, 127)) {
    throw new Error("Native added offsets require signed 32-bit coordinates and signed rotation bytes.");
  }
  return rotateRawVector(offset, rotation);
}

function rotateRawVector(point, rotation) {
  // RotateBallPoint passes bytes 7, 8, 6 to the XZ, XY, YZ stages.
  let [x, y, z] = point;
  let c, s;
  if (rotation[1] !== 0) {
    [c, s] = trig(rotation[1]);
    [x, z] = [(c * x + s * z) >> 8, (c * z - s * x) >> 8];
  }
  if (rotation[2] !== 0) {
    [c, s] = trig(rotation[2]);
    [x, y] = [(c * x + s * y) >> 8, (c * y - s * x) >> 8];
  }
  if (rotation[0] !== 0) {
    [c, s] = trig(rotation[0]);
    [y, z] = [(c * y + s * z) >> 8, (c * z - s * y) >> 8];
  }
  return [x, y, z];
}

function integerVector(value, low, high) {
  return Array.isArray(value) && value.length === 3 &&
    [0, 1, 2].every(index => Number.isInteger(value[index]) && value[index] >= low && value[index] <= high);
}

export function rotateHeadPoint(point, rotation, pivot = null) {
  if (!integerVector(point, -0x80000000, 0x7fffffff) ||
      !integerVector(rotation, -128, 128) ||
      (pivot !== null && !integerVector(pivot, -32768, 32767))) {
    throw new Error("Head rotation requires signed 32-bit XYZ, three angles from -128 through 128 and an optional signed 16-bit pivot.");
  }
  let [x, y, z] = point.map((value, axis) => (value - (pivot?.[axis] ?? 0)) | 0);
  let c, s;
  // DoHeadRotation uses XY, YZ, XZ, unlike the raw animation rotation order.
  if (rotation[2] !== 0) {
    [c, s] = trig(rotation[2]);
    [x, y] = [(Math.imul(c, x) + Math.imul(s, y)) >> 8,
      (Math.imul(c, y) - Math.imul(s, x)) >> 8];
  }
  if (rotation[1] !== 0) {
    [c, s] = trig(rotation[1]);
    [y, z] = [(Math.imul(c, y) + Math.imul(s, z)) >> 8,
      (Math.imul(c, z) - Math.imul(s, y)) >> 8];
  }
  if (rotation[0] !== 0) {
    [c, s] = trig(rotation[0]);
    [x, z] = [(Math.imul(c, x) + Math.imul(s, z)) >> 8,
      (Math.imul(c, z) - Math.imul(s, x)) >> 8];
  }
  return [x, y, z].map((value, axis) => (value + (pivot?.[axis] ?? 0)) | 0);
}

export function rotationBasis(rotation, headRotation = null) {
  return identity().map(point => {
    const raw = rotateRawPoint(point, rotation);
    return headRotation === null ? raw : rotateHeadPoint(raw, headRotation);
  });
}

export function rawOrientationTrace(rotations, width, height, diameter, headRotations = null, sampling = null) {
  if (!Array.isArray(rotations) || rotations.length < 1 || rotations.length > 4096) {
    throw new Error("Raw orientation trace requires 1 through 4096 frames");
  }
  if (headRotations !== null && (!Array.isArray(headRotations) || headRotations.length !== rotations.length ||
      !Array.from(headRotations).every(rotation => integerVector(rotation, -128, 128)))) {
    throw new Error("Head orientation trace requires one valid head rotation per raw frame.");
  }
  if (sampling !== null && (!Array.isArray(sampling) || sampling.length !== rotations.length ||
      !Array.from(sampling).every(value => typeof value === "boolean"))) {
    throw new Error("Texture sampling gates require one explicit boolean per raw frame.");
  }
  const diameters = Array.isArray(diameter) ? diameter : null;
  if (diameters) {
    if (diameters.length !== rotations.length ||
        diameters.some(value => !Number.isInteger(value) || value < 0 || value > 128)) {
      throw new Error("Per-frame sampling diameters must align with rotations and be integers from 0 through 128");
    }
    texturePlacement(width, height, 1);
  } else {
    texturePlacement(width, height, diameter);
  }
  let previous = identity();
  let horizontal = 0, vertical = 0;
  return rotations.map((rotation, index) => {
    const headRotation = headRotations?.[index] ?? null;
    const basis = rotationBasis(rotation, headRotation);
    const head = headRotation === null ? {} : { headRotation: [...headRotation] };
    const currentDiameter = diameters ? diameters[index] : diameter;
    // The native zero-radius draw guard skips both basis updates and sampling.
    if (diameters && currentDiameter === 0) {
      return { rotation: [...rotation], ...head, deltaX: 0, deltaY: 0, horizontal, vertical, placement: null };
    }
    const relativeZ = [0, 1, 2].map(column =>
      // Native integer zero has no sign; JS -0 would reverse atan2 at the seam.
      Math.trunc(previous.reduce((sum, row, i) => sum + row[2] * basis[i][column], 0) / 256) || 0);
    const [x, y, z] = relativeZ;
    const deltaX = x === 0 && z === 0 ? 0 : rounded(Math.atan2(x, z) * 256 / (2 * Math.PI));
    // The native vertical guard also reads the current first basis vector's Y.
    const deltaY = y === 0 && basis[0][1] === 0 ? 0 : rounded(Math.atan2(y, z) * 256 / (2 * Math.PI));
    horizontal += deltaX;
    vertical += deltaY;
    const placement = sampling?.[index] === false ? null : texturePlacement(width, height, currentDiameter, horizontal, vertical);
    const frame = { rotation: [...rotation], ...head, deltaX, deltaY, horizontal, vertical, placement };
    if (placement) {
      horizontal = placement.horizontal;
      vertical = placement.vertical;
    }
    previous = basis;
    return frame;
  });
}
