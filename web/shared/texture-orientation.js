import { TILE_SIZE, optionalTexturePlacement, texturePlacement, traceTexturePlacement } from "./texture-placement.js";
import { normalizePetzAngle } from "./native-arithmetic.js";

const identity = () => [[256, 0, 0], [0, 256, 0], [0, 0, 256]];
const rounded = value => value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5);
const trig = angle => {
  const radians = angle * Math.PI / 128;
  return [rounded(Math.cos(radians) * 256), rounded(Math.sin(radians) * 256)];
};
export { trig as nativeAngleTrig };
// trig() of every integer angle from -128 through 128, computed by trig() itself
// (Float64Array keeps a -0 result). Other angles use trig().
const TRIG_COS = new Float64Array(257), TRIG_SIN = new Float64Array(257);
for (let angle = -128; angle <= 128; angle++) { const [c, s] = trig(angle); TRIG_COS[angle + 128] = c; TRIG_SIN[angle + 128] = s; }
const tabled = angle => Number.isInteger(angle) && angle >= -128 && angle <= 128;
const cosOf = angle => tabled(angle) ? TRIG_COS[angle + 128] : trig(angle)[0];
const sinOf = angle => tabled(angle) ? TRIG_SIN[angle + 128] : trig(angle)[1];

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
  return rotateRaw(point[0], point[1], point[2], rotation[0], rotation[1], rotation[2]);
}
// RotateBallPoint passes bytes 7, 8, 6 to the XZ, XY, YZ stages. The same
// arithmetic as the array form, on scalars (tests/petz/texture-orientation-reference.js).
function rotateRaw(x, y, z, r0, r1, r2) {
  let c, s, t;
  if (r1 !== 0) { c = cosOf(r1); s = sinOf(r1); t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t; }
  if (r2 !== 0) { c = cosOf(r2); s = sinOf(r2); t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t; }
  if (r0 !== 0) { c = cosOf(r0); s = sinOf(r0); t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
  return [x, y, z];
}

function integerVector(value, low, high) {
  if (!Array.isArray(value) || value.length !== 3) return false;
  for (let index = 0; index < 3; index++) if (!(Number.isInteger(value[index]) && value[index] >= low && value[index] <= high)) return false;
  return true;
}

// The same reads as testing each of yaw, pitch, roll and tilt in turn, without
// a key array and test closure per call.
const actorAngle = (rotation, key) => Number.isInteger(rotation[key]) && rotation[key] >= -128 && rotation[key] <= 128;
function validActorRotation(rotation) {
  return rotation && typeof rotation === "object" && !Array.isArray(rotation) &&
    actorAngle(rotation, "yaw") && actorAngle(rotation, "pitch") && actorAngle(rotation, "roll") && actorAngle(rotation, "tilt");
}

export function nativeActorTilt(base, yaw, referenceRotation) {
  const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if (!signed32(base)) throw new Error("Native actor tilt requires an explicit signed 32-bit base value.");
  if (base === 0) return 0;
  if (!signed32(yaw)) throw new Error("Native actor tilt requires signed 32-bit yaw.");
  let heading = 0;
  if (referenceRotation !== null) {
    const [x, , z] = rotateRawPoint([0, 0, 100], referenceRotation);
    if (x !== 0 || z !== 0) heading = rounded(Math.atan2(x, z) * 256 / (2 * Math.PI));
  }
  const angle = normalizePetzAngle((yaw + heading) | 0);
  const distance = Math.abs(angle > 0 ? 64 - angle : angle + 64);
  return (base - Math.trunc(distance / 10)) | 0;
}

export function validateNativeActorRotations(rotations, count) {
  if (!Array.isArray(rotations) || rotations.length !== count ||
      !Array.from(rotations).every(validActorRotation)) {
    throw new Error("Actor rotations require explicit yaw, pitch, roll and resolved tilt from -128 through 128 for every frame.");
  }
}

export function rotateNativeActorPoint(point, rotation) {
  if (!integerVector(point, -0x80000000, 0x7fffffff) || !validActorRotation(rotation)) {
    throw new Error("Actor rotation requires signed 32-bit XYZ and explicit yaw, pitch, roll and resolved tilt from -128 through 128.");
  }
  // Native fields +0x40/+0x48/+0x44/+0x4c use XZ, XY, YZ, then a separate YZ stage.
  // Both stages on scalars; tilt is read after roll, yaw and pitch, as before.
  let x = point[0], y = point[1], z = point[2], c, s, t;
  const r0 = rotation.roll, r1 = rotation.yaw, r2 = rotation.pitch;
  if (r1 !== 0) { c = cosOf(r1); s = sinOf(r1); t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t; }
  if (r2 !== 0) { c = cosOf(r2); s = sinOf(r2); t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t; }
  if (r0 !== 0) { c = cosOf(r0); s = sinOf(r0); t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
  const tilt = rotation.tilt;
  if (tilt !== 0) { c = cosOf(tilt); s = sinOf(tilt); t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
  return [x, y, z];
}

function validCoordinateTransform(transform) {
  return transform && typeof transform === "object" && !Array.isArray(transform) &&
    integerVector(transform.scaleOffsets, -0x80000000, 0x7fffffff) &&
    validActorRotation(transform.auxiliaryRotation);
}

export function validateNativeCoordinateTransforms(transforms, count) {
  if (!Array.isArray(transforms) || transforms.length !== count ||
      !Array.from(transforms).every(validCoordinateTransform)) {
    throw new Error("Coordinate transforms require signed 32-bit XYZ scale offsets and an explicit numeric auxiliary rotation for every frame.");
  }
}

export function transformNativeActorPoint(point, pointScale, transform = null, actorRotation = null) {
  if (!integerVector(point, -32768, 32767) ||
      !Number.isInteger(pointScale) || pointScale < -0x80000000 || pointScale > 0x7fffffff ||
      (transform !== null && !validCoordinateTransform(transform))) {
    throw new Error("Native coordinate transforms require signed-short XYZ, a signed 32-bit point scale and valid coordinate modifiers.");
  }
  let scaled = point.map((value, axis) =>
    Math.imul(value, (pointScale + (transform?.scaleOffsets[axis] ?? 0)) | 0) >> 8);
  if (transform !== null) scaled = rotateNativeActorPoint(scaled, transform.auxiliaryRotation);
  // Keep full integers through both rotations; callers perform the final short writes.
  return actorRotation === null ? scaled : rotateNativeActorPoint(scaled, actorRotation);
}

export function rotateHeadPoint(point, rotation, pivot = null) {
  if (!integerVector(point, -0x80000000, 0x7fffffff) ||
      !integerVector(rotation, -128, 128) ||
      (pivot !== null && !integerVector(pivot, -32768, 32767))) {
    throw new Error("Head rotation requires signed 32-bit XYZ, three angles from -128 through 128 and an optional signed 16-bit pivot.");
  }
  let x = (point[0] - (pivot?.[0] ?? 0)) | 0, y = (point[1] - (pivot?.[1] ?? 0)) | 0, z = (point[2] - (pivot?.[2] ?? 0)) | 0;
  let c, s, t;
  // DoHeadRotation uses XY, YZ, XZ, unlike the raw animation rotation order.
  if (rotation[2] !== 0) {
    c = cosOf(rotation[2]); s = sinOf(rotation[2]);
    t = (Math.imul(c, x) + Math.imul(s, y)) >> 8; y = (Math.imul(c, y) - Math.imul(s, x)) >> 8; x = t;
  }
  if (rotation[1] !== 0) {
    c = cosOf(rotation[1]); s = sinOf(rotation[1]);
    t = (Math.imul(c, y) + Math.imul(s, z)) >> 8; z = (Math.imul(c, z) - Math.imul(s, y)) >> 8; y = t;
  }
  if (rotation[0] !== 0) {
    c = cosOf(rotation[0]); s = sinOf(rotation[0]);
    t = (Math.imul(c, x) + Math.imul(s, z)) >> 8; z = (Math.imul(c, z) - Math.imul(s, x)) >> 8; x = t;
  }
  return [(x + (pivot?.[0] ?? 0)) | 0, (y + (pivot?.[1] ?? 0)) | 0, (z + (pivot?.[2] ?? 0)) | 0];
}

// The Ballz pen's three rotations of a point (native-ballz-draw-kernel.js) in place: xyz is an Int32Array of three
// holding the point, rotated as rotateNativeAddedOffset, rotateHeadPoint without a pivot and rotateNativeActorPoint
// rotate it, with the same arithmetic and the same angle checks and failures, without the arrays they take and
// return. The pen's points are signed 32-bit words and its offset angles signed bytes (getInt32, getInt8), so the
// checks those can never fail are not repeated.
export function rotateNativeAddedOffsetInPlace(xyz, r0, r1, r2) {
  let x = xyz[0], y = xyz[1], z = xyz[2], c, s, t;
  if (r1 !== 0) { c = cosOf(r1); s = sinOf(r1); t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t; }
  if (r2 !== 0) { c = cosOf(r2); s = sinOf(r2); t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t; }
  if (r0 !== 0) { c = cosOf(r0); s = sinOf(r0); t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
  xyz[0] = x; xyz[1] = y; xyz[2] = z;
}
const headAngle = angle => Number.isInteger(angle) && angle >= -128 && angle <= 128;
export function rotateHeadPointInPlace(xyz, a0, a1, a2) {
  if (!headAngle(a0) || !headAngle(a1) || !headAngle(a2)) {
    throw new Error("Head rotation requires signed 32-bit XYZ, three angles from -128 through 128 and an optional signed 16-bit pivot.");
  }
  let x = xyz[0], y = xyz[1], z = xyz[2], c, s, t;
  if (a2 !== 0) { c = cosOf(a2); s = sinOf(a2); t = (Math.imul(c, x) + Math.imul(s, y)) >> 8; y = (Math.imul(c, y) - Math.imul(s, x)) >> 8; x = t; }
  if (a1 !== 0) { c = cosOf(a1); s = sinOf(a1); t = (Math.imul(c, y) + Math.imul(s, z)) >> 8; z = (Math.imul(c, z) - Math.imul(s, y)) >> 8; y = t; }
  if (a0 !== 0) { c = cosOf(a0); s = sinOf(a0); t = (Math.imul(c, x) + Math.imul(s, z)) >> 8; z = (Math.imul(c, z) - Math.imul(s, x)) >> 8; x = t; }
  xyz[0] = x; xyz[1] = y; xyz[2] = z;
}
export function rotateNativeActorPointInPlace(xyz, yaw, pitch, roll, tilt) {
  if (!headAngle(yaw) || !headAngle(pitch) || !headAngle(roll) || !headAngle(tilt)) {
    throw new Error("Actor rotation requires signed 32-bit XYZ and explicit yaw, pitch, roll and resolved tilt from -128 through 128.");
  }
  let x = xyz[0], y = xyz[1], z = xyz[2], c, s, t;
  if (yaw !== 0) { c = cosOf(yaw); s = sinOf(yaw); t = (c * x + s * z) >> 8; z = (c * z - s * x) >> 8; x = t; }
  if (pitch !== 0) { c = cosOf(pitch); s = sinOf(pitch); t = (c * x + s * y) >> 8; y = (c * y - s * x) >> 8; x = t; }
  if (roll !== 0) { c = cosOf(roll); s = sinOf(roll); t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
  if (tilt !== 0) { c = cosOf(tilt); s = sinOf(tilt); t = (c * y + s * z) >> 8; z = (c * z - s * y) >> 8; y = t; }
  xyz[0] = x; xyz[1] = y; xyz[2] = z;
}

export function rotationBasis(rotation, headRotation = null, actorRotation = null, torsoRotation = null) {
  return identity().map(point => {
    const raw = rotateRawPoint(point, rotation);
    let turned = headRotation === null ? raw : rotateHeadPoint(raw, headRotation);
    if (torsoRotation !== null) turned = rotateHeadPoint(turned, torsoRotation);
    return actorRotation === null ? turned : rotateNativeActorPoint(turned, actorRotation);
  });
}

export function rawOrientationTrace(rotations, width, height, diameter, headRotations = null, sampling = null,
                                    actorRotations = null, torsoRotation = null, history = null,
                                    surfaceWidth = TILE_SIZE, surfaceHeight = TILE_SIZE) {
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
  if (actorRotations !== null) validateNativeActorRotations(actorRotations, rotations.length);
  const diameters = Array.isArray(diameter) ? diameter : null;
  if (diameters) {
    if (diameters.length !== rotations.length ||
        diameters.some(value => !Number.isInteger(value) || value < 0 || value > 128)) {
      throw new Error("Per-frame sampling diameters must align with rotations and be integers from 0 through 128");
    }
    texturePlacement(width, height, 1, 0, 0, surfaceWidth, surfaceHeight);
  } else {
    optionalTexturePlacement(width, height, diameter, 0, 0, surfaceWidth, surfaceHeight);
  }
  let previous = history?.basis ?? identity();
  let horizontal = history?.horizontal ?? 0, vertical = history?.vertical ?? 0;
  const trace = rotations.map((rotation, index) => {
    const headRotation = headRotations?.[index] ?? null;
    const actorRotation = actorRotations?.[index] ?? null;
    const basis = rotationBasis(rotation, headRotation, actorRotation, torsoRotation);
    const head = headRotation === null ? {} : { headRotation: [...headRotation] };
    const actor = actorRotation === null ? {} : { actorRotation: { ...actorRotation } };
    const currentDiameter = diameters ? diameters[index] : diameter;
    // The native zero-radius draw guard skips both basis updates and sampling.
    if (diameters && currentDiameter === 0) {
      return { rotation: [...rotation], ...head, ...actor, deltaX: 0, deltaY: 0, horizontal, vertical, placement: null };
    }
    const relativeZ = [0, 1, 2].map(column =>
      // Native integer zero has no sign; JS -0 would reverse atan2 at the seam.
      Math.trunc(previous.reduce((sum, row, i) => sum + row[2] * basis[i][column], 0) / 256) || 0);
    const [x, y, z] = relativeZ;
    const deltaX = x === 0 && z === 0 ? 0 : rounded(Math.atan2(x, z) * 256 / (2 * Math.PI));
    const deltaY = y === 0 && z === 0 ? 0 : rounded(Math.atan2(y, z) * 256 / (2 * Math.PI));
    horizontal += deltaX;
    vertical += deltaY;
    if (history) {
      horizontal |= 0;
      vertical |= 0;
    }
    const sample = sampling?.[index] === false ? { horizontal, vertical, placement: null }
      : traceTexturePlacement(width, height, currentDiameter, horizontal, vertical, history !== null,
        surfaceWidth, surfaceHeight, true);
    if (sample.placement) {
      horizontal = sample.placement.horizontal;
      vertical = sample.placement.vertical;
    }
    previous = basis;
    return { rotation: [...rotation], ...head, ...actor, deltaX, deltaY, ...sample };
  });
  if (history) Object.assign(history, { basis: previous, horizontal, vertical });
  return trace;
}
