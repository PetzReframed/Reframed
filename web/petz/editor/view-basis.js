import { rotateNativeActorPoint } from "../../shared/texture-orientation.js";

// Tools > Editor (port addition): the view the preview is drawn in, as a matrix. The view turns the pet as the game
// turns an actor: the preview's renderer is built with the view's actor rotation (individual-model.js
// individualRenderer actorRotation: yaw, pitch and roll in 1/256 of a turn, tilt 0), so its frames are already turned
// (texture-orientation.js rotateNativeActorPoint, after the breed's point scale, before the signed-short store) and the
// editor draws, frames and hit tests them at camera angle 0 of renderer.js projectModel. The editor needs the same turn
// as a matrix to turn a drag on the canvas back into a change of the model's coordinates (ball-editor.js) and to draw
// the axis guide. Rows: screen x, screen y, depth; column i is model axis i turned.
// The matrix is rotateNativeActorPoint's own turn of scaled unit vectors: its stages in the native order (XZ, XY, YZ,
// then the tilt's YZ stage) with the game's whole-number sines and cosines. At this scale every product stays inside the
// signed 32-bit range the stages compute in, and only the roll and tilt stages' shifts round, together by less than
// 2^-20 of the unit length.
const UNIT = 1 << 22;
export function actorBasis(rotation) {
  const turned = [0, 1, 2].map(axis => rotateNativeActorPoint([0, 1, 2].map(i => i === axis ? UNIT : 0), rotation));
  return [0, 1, 2].map(row => turned.map(column => column[row] / UNIT));
}

// The allowance a check of where a drag put a ball makes for the view's rounding: each turned stage of
// rotateNativeActorPoint rounds two coordinates down by less than a unit, for the ball before the drag and again after
// it, so the drawn ball can lie up to the square root of 2 units per stage from where the drag's exact arithmetic puts
// it. Two units of the drawn frames per turned stage; none at the front view.
export function viewRounding(rotation) {
  return 2 * ["yaw", "pitch", "roll", "tilt"].filter(key => rotation[key] !== 0).length;
}

export function viewPoint(point, basis) {
  return basis.map(row => row.reduce((sum, value, axis) => sum + value * point[axis], 0));
}
