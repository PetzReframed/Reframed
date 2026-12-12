import { rotateHeadPoint } from "../shared/texture-orientation.js";

// GetCartesianCoordinates 4569e1..456a4f: XYZ loads, DoHeadRotation, XYZ short
// stores; rotation bytes and the fourth record byte are not touched. The full
// 4566d4..456a8f range and DoHeadRotation 456170..456291 have native hash pins
// in test_sprite_inventory.py; test_eye_update_order.py pins the short stores.
// Callbacks expose only this reached point-storage stage, not a fabricated
// actor packet or a claim that added composition / automatic tilt ran.
export function rotateNativeHeadPointStorage(storage) {
  const fail = () => { throw new Error("Native head point storage requires explicit point, pivot, angle and destination callbacks."); };
  if (!storage || !["getPoint", "getPivot", "getAngle", "getDestination"]
    .every(name => typeof storage[name] === "function")) fail();
  const short = (point, axis) => {
    const value = point?.[axis];
    if (!Number.isInteger(value) || value < -32768 || value > 32767) fail();
    return value;
  };
  const source = storage.getPoint(), coordinates = [0, 1, 2].map(axis => short(source, axis));
  const pivot = storage.getPivot();
  const relative = coordinates.map((value, axis) => (value - short(pivot, axis)) | 0);
  const roll = storage.getAngle(2), pitch = storage.getAngle(1), yaw = storage.getAngle(0);
  const result = rotateHeadPoint(relative, [yaw, pitch, roll])
    .map((value, axis) => (value + short(pivot, axis)) | 0);
  const destination = storage.getDestination();
  for (let axis = 0; axis < 3; axis++) destination[axis] = (result[axis] << 16) >> 16;
}

// Call after Move/attachments/projections, before scale/actor transforms.
// The caller retains bodyTextureRequests validation for unrelated render data.
// headRotation is parser-resolved neck membership, NOT head enlargement's
// fixed pivot or reconstructed body-area IDs. Only addGroup===0 is live here;
// this static preparation API does not infer per-frame activity or look state.
export function prepareNativeLiveHeadRotationModel(base, rotations) {
  const fail = () => { throw new Error("Live native head rotation requires signed-short frames, explicit angles and valid neck/head membership."); };
  const integer = (value, low, high) => Number.isInteger(value) && value >= low && value <= high;
  const vector = (value, low, high) => Array.isArray(value) && value.length === 3 &&
    Array.from(value).every(item => integer(item, low, high));
  const count = base?.balls?.length, baseCount = base?.baseBallCount;
  const total = baseCount + (base?.attachments?.balls.length ?? 0), spec = base?.headRotation;
  if (!Array.isArray(base?.balls) || !integer(baseCount, 1, 256) ||
      !integer(count, baseCount, 512) || !Array.isArray(base.frames) ||
      !integer(base.frames.length, 1, 256) ||
      !Array.from(base.frames).every(frame => Array.isArray(frame) && frame.length === count &&
        Array.from(frame).every(point => vector(point, -32768, 32767))) ||
      !Array.isArray(rotations) || rotations.length !== base.frames.length ||
      !Array.from(rotations).every(rotation => vector(rotation, -128, 128)) ||
      !spec || !integer(spec.pivot, 0, baseCount - 1) || !Array.isArray(spec.balls) ||
      spec.balls.length > total || new Set(spec.balls).size !== spec.balls.length ||
      !Array.from(spec.balls).every(ball => integer(ball, 0, total - 1))) fail();
  const members = spec.balls.filter(ball => ball < count &&
    (ball < baseCount || base.balls[ball].addGroup === 0));
  const selected = new Set(members);
  const frames = base.frames.map((frame, index) => {
    const points = frame.map(point => [...point]);
    for (let ball = 0; ball < count; ball++) {
      if (!selected.has(ball)) continue;
      rotateNativeHeadPointStorage({
        getPoint: () => points[ball],
        getPivot: () => points[spec.pivot],
        getAngle: axis => rotations[index][axis],
        getDestination: () => points[ball],
      });
    }
    return points;
  });
  return { ...base, frames, headRotationFrames: rotations.map(rotation => [...rotation]),
    headRotationBalls: members, headRotationStats: { pivot: spec.pivot, balls: members.length } };
}
