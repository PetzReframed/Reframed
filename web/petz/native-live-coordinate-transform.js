import {
  transformNativeActorPoint, validateNativeActorRotations, validateNativeCoordinateTransforms,
} from "../shared/texture-orientation.js";

// Point-only projection of native-initial-frame-sizing's active-ball path:
// signed axis scale -> auxiliary -> primary rotation -> signed-short store.
// The existing coordinate helper shares that kernel's rotation primitive and
// keeps signed 32-bit intermediates until the final store. No radius pass,
// raw rotations/trailing bytes, automatic tilt or actor state are synthesized.
// Inactive added balls retain the live viewer's all-axis sentinel, not the
// native sizing loop's scratch-Z store (whose incoming state is unavailable).
export function prepareNativeLiveCoordinateTransform(base, {
  pointScale = 256, actorRotations = null, coordinateTransforms = null,
} = {}) {
  const i32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  const i16 = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
  const vector = (values, length, valid) => Array.isArray(values) && values.length === length &&
    Array.from(values).every(valid);
  const count = base?.baseBallCount, total = base?.balls?.length;
  if (!Number.isInteger(count) || count < 1 || !Number.isInteger(total) || total < count || total > 512 ||
      !Array.isArray(base.balls) || !Array.from(base.balls.slice(count)).every(ball => ball && i32(ball.addGroup)) ||
      !i32(pointScale) || !Array.isArray(base.frames) || base.frames.length < 1 || base.frames.length > 32767 ||
      !Array.from(base.frames).every(points => vector(points, total, point => vector(point, 3, i16)))) {
    throw new Error("Live native coordinate transforms require bounded frames, signed-short coordinates, added groups and a signed 32-bit point scale.");
  }
  if (actorRotations !== null) validateNativeActorRotations(actorRotations, base.frames.length);
  if (coordinateTransforms !== null) validateNativeCoordinateTransforms(coordinateTransforms, base.frames.length);
  return base.frames.map((points, frame) => points.map((point, ball) => {
    if (ball >= count && base.balls[ball].addGroup !== 0) return [0x5000, 0x5000, 0x5000];
    return transformNativeActorPoint(point, pointScale,
      coordinateTransforms?.[frame] ?? null, actorRotations?.[frame] ?? null)
      .map(value => (value << 16) >> 16);
  }));
}
