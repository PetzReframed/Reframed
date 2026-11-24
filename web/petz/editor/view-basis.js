// Tools > Editor (port addition): the view the preview is drawn in, as a matrix. The repository renderer turns the
// pet about its vertical axis only (renderer.js projectModel: screen x = x cos + z sin, screen y = y, depth =
// z cos - x sin, for the yaw in degrees). The editor needs the same view as a matrix to turn a drag on the canvas back
// into a change of the model's coordinates (ball-editor.js) and to draw the axis guide. Rows: screen x, screen y,
// depth.
export function cameraBasis(angle = 0) {
  if (!Number.isFinite(angle)) throw new Error("The view requires a finite yaw angle.");
  const yaw = angle * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw);
  return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
}

export function viewPoint(point, basis) {
  return basis.map(row => row.reduce((sum, value, axis) => sum + value * point[axis], 0));
}
