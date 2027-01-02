import { nativeBallSize } from "./ball-surface.js";
import { rotateRawPoint, rotateNativeAddedOffset, rotateHeadPoint, rotateNativeActorPoint, validateNativeActorRotations,
  validateNativeCoordinateTransforms } from "./texture-orientation.js";
import { validateAddedActivityFrames, ballVisibleAtFrame } from "./renderer.js";

const round = value => Math.sign(value) * Math.floor(Math.abs(value) + .5);

export function nativePaintballGeometry({ parentExtent, sizePercent, direction, project = true, cancelledDirection = false,
  allowZeroDirection = false, rotation = [0, 0, 0], headRotation = null, torsoRotation = null, actorYaw = 0, cameraAngle = 0, actorRotation = null }, history = null) {
  if (!Number.isInteger(parentExtent) || parentExtent < 0 || parentExtent > 128 ||
      !Number.isInteger(sizePercent) || sizePercent < -0x80000000 || sizePercent > 0x7fffffff || typeof project !== "boolean") {
    throw new Error("Paintball geometry requires parent extent 0..128, a signed 32-bit size percentage and a boolean projection flag.");
  }
  if (!Array.isArray(direction) || direction.length !== 3 ||
      ![0, 1, 2].every(i => Number.isFinite(direction[i]))) {
    throw new Error("Paintball direction requires three finite coordinates.");
  }
  if (!Number.isInteger(actorYaw) || actorYaw < -128 || actorYaw > 128 || !Number.isFinite(cameraAngle)) {
    throw new Error("Paintball transforms require native yaw from -128 through 128 and a finite preview camera angle.");
  }
  if (actorRotation !== null && actorYaw !== 0) {
    throw new Error("Paintball actor rotation cannot be combined with legacy actor yaw.");
  }
  const length = Math.hypot(...direction);
  if (!Number.isFinite(length) || (!length && !allowZeroDirection)) {
    throw new Error("Paintball direction must have a finite nonzero length.");
  }
  const normal = length ? direction.map(value => value / length) : [0, 0, 0];
  const normalLength = length ? Math.hypot(...normal) : 1;
  const parentSize = parentExtent - 1, radius = Math.trunc(parentSize / 2);
  // PaintBall::Prepare stores the x87 indefinite signed integer on each
  // axis when averaging produced a zero normal. Rotate before projection.
  let point = cancelledDirection ? rotateNativeAddedOffset(Array(3).fill(-0x80000000), rotation)
    : rotateRawPoint(normal.map(value => round(value * radius / normalLength)), rotation);
  if (headRotation !== null) point = rotateHeadPoint(point, headRotation);
  if (torsoRotation !== null) point = rotateHeadPoint(point, torsoRotation);
  point = actorRotation === null ? rotateHeadPoint(point, [actorYaw, 0, 0]) : rotateNativeActorPoint(point, actorRotation);
  if (cameraAngle !== 0) {
    // The optional preview camera is not a native actor rotation.
    const radians = (cameraAngle % 360) * Math.PI / 180, [x, y, z] = point;
    point = [round(x * Math.cos(radians) + z * Math.sin(radians)), y,
      round(z * Math.cos(radians) - x * Math.sin(radians))];
  }
  if (parentSize < 4) return null;
  let diameter = Math.trunc(Math.imul(sizePercent, parentSize) / 100) | 0;
  const [x, y, z] = point;
  if (project) {
    if (z >= 0) return null;
    diameter = Math.trunc(Math.imul(diameter, Math.min(radius, (-z) | 0)) / radius) | 0;
    if (diameter <= 1) return null;
  }
  if (diameter < 1) return null;
  const extent = (diameter + 1) | 0, half = Math.trunc(extent / 2);
  const rejected = z > 0 && x === 0 && y === 0;
  let center = rejected ? [0, 0] : [x, y];
  if (z > 0 && !rejected) {
    const distance = Math.sqrt((Math.imul(x, x) + Math.imul(y, y)) | 0);
    center = [x, y].map(value => {
      const offset = Math.imul(value, radius + z) / distance;
      // The native rounding step starts at the indefinite integer for NaN or infinity.
      return Number.isFinite(offset) ? round(offset) : (-0x80000000 + (Math.sign(offset) || 0)) | 0;
    });
  }
  // 4748d0 reuses the unprojected rectangle even after clipping. With
  // opposed normals, adding its signed edges can wrap on the next pose.
  if (cancelledDirection && !project && history) {
    const previous = history.parentExtent === parentExtent ? history.start : [0, 0];
    center = center.map((value, axis) => {
      const start = previous[axis], midpoint = Math.trunc(((2 * start + extent) | 0) / 2);
      return (start - midpoint + half + value) | 0;
    });
    history.parentExtent = parentExtent;
    history.start = center.map(value => (Math.trunc(parentExtent / 2) - half + value) | 0);
  }
  if (rejected || (cancelledDirection && center.some(value => Math.abs(value) > 128))) return null;
  const left = center[0] - half, top = center[1] - half;
  return { point, center, diameter, extent, bounds: { left, top, right: left + extent, bottom: top + extent } };
}

export function preparePaintballFrames(model, cameraAngle = 0, history = [], parentAdmission = null) {
  validateAddedActivityFrames(model);
  const count = model.balls?.length, frames = model.frameRadii?.length;
  const markings = model.paintballs === undefined ? [] : model.paintballs;
  if (!Array.isArray(model.balls) || !Number.isInteger(count) || count < 1 || count > 512 ||
      Array.from(model.balls).some(ball => !ball || typeof ball.visible !== "boolean") ||
      !Number.isInteger(frames) || frames < 1 || frames > 256 ||
      !Array.isArray(model.frameRadii) || !Array.isArray(model.frameRotations) || model.frameRotations.length !== frames ||
      Array.from(model.frameRadii).some(row => !Array.isArray(row) || row.length !== count ||
        Array.from(row).some(radius => !Number.isInteger(radius) || radius < 0 || radius > 64)) ||
      Array.from(model.frameRotations).some(row => !Array.isArray(row) || row.length !== count) ||
      !Array.isArray(markings) || markings.length > 4096) {
    throw new Error("Paintball preparation requires bounded, aligned native radii, rotations and markings.");
  }
  if (!Number.isFinite(cameraAngle) || (model.motionFrames !== undefined &&
      (!Array.isArray(model.motionFrames) || model.motionFrames.length !== frames ||
      Array.from(model.motionFrames).some(frame => !frame || !Number.isInteger(frame.yaw) ||
        frame.yaw < -128 || frame.yaw > 128)))) {
    throw new Error("Paintball preparation requires aligned native actor yaw and a finite preview camera angle.");
  }
  if (model.actorRotationFrames !== undefined) {
    validateNativeActorRotations(model.actorRotationFrames, frames);
    if (model.motionFrames !== undefined || model.frameGlueBalls !== undefined) {
      throw new Error("Prepared actor rotations cannot be combined with unapplied script motion/glue.");
    }
  }
  if (model.coordinateTransformFrames !== undefined) {
    validateNativeCoordinateTransforms(model.coordinateTransformFrames, frames);
    if (model.motionFrames !== undefined || model.frameGlueBalls !== undefined) {
      throw new Error("Prepared coordinate transforms cannot be combined with unapplied script motion/glue.");
    }
  }
  const members = model.headRotationBalls === undefined ? [] : model.headRotationBalls;
  if (!Array.isArray(members) || new Set(members).size !== members.length ||
      Array.from(members).some(id => !Number.isInteger(id) || id < 0 || id >= count) ||
      (members.length && model.headRotationFrames === undefined) ||
      (model.headRotationFrames !== undefined && (!Array.isArray(model.headRotationFrames) || model.headRotationFrames.length !== frames))) {
    throw new Error("Paintball head transforms require matching frames and valid, unique membership.");
  }
  const head = new Set(members);
  for (let frame = 0; frame < frames; frame++) {
    for (const rotation of model.frameRotations[frame]) rotateRawPoint([0, 0, 0], rotation);
    if (model.headRotationFrames) rotateHeadPoint([0, 0, 0], model.headRotationFrames[frame]);
    model.balls.forEach((ball, id) => nativeBallSize(model.frameRadii[frame][id], ball.fuzz));
  }
  for (const mark of markings) {
    if (!mark || !Number.isInteger(mark.ball) || mark.ball < 0 || mark.ball >= count) {
      throw new Error("Paintball parent must reference a ball in the prepared model.");
    }
    nativePaintballGeometry({ ...mark, allowZeroDirection: !mark.cancelledDirection, parentExtent: 0 });
  }
  return model.frameRadii.map((radii, frame) => markings.map((mark, index) => {
    const ball = model.balls[mark.ball];
    if (!ballVisibleAtFrame(model, mark.ball, frame) || parentAdmission?.[frame][mark.ball] === false) return null;
    return nativePaintballGeometry({
      parentExtent: nativeBallSize(radii[mark.ball], ball.fuzz).extent,
      sizePercent: mark.sizePercent, direction: mark.direction, project: mark.project, cancelledDirection: mark.cancelledDirection,
      allowZeroDirection: !mark.cancelledDirection,
      rotation: model.frameRotations[frame][mark.ball],
      headRotation: head.has(mark.ball) ? model.headRotationFrames[frame] : null,
      actorYaw: model.motionFrames?.[frame].yaw ?? 0, cameraAngle,
      actorRotation: model.actorRotationFrames?.[frame] ?? null,
    }, mark.cancelledDirection && !mark.project ? (history[index] ??= {}) : null);
  }));
}
