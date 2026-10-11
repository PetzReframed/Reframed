import { drawModel, lineVertices, projectModel } from "/renderer.js";

const results = [];
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function near(actual, expected) {
  assert(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
}
function test(name, work) {
  try {
    work();
    results.push(`PASS ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
  }
}
const model = {
  balls: [
    { radius: 10, color: "#ff0000", visible: true },
    { radius: 5, color: "#ff0000", visible: true },
    { radius: 200, color: "#00ff00", visible: false },
    { radius: 0, color: "#0000ff", visible: true },
  ],
  lines: [{ start: 0, end: 1, startWidth: .5, endWidth: 1, color: "#0000ff", leftColor: null, rightColor: null }],
  frames: [[[0, 0, 0], [40, 0, 0], [400, 400, 0], [0, 0, 0]],
    [[20, 0, 0], [60, 0, 0], [400, 400, 0], [0, 0, 0]]],
};

test("taper respects independent endpoint widths", () => {
  const vertices = lineVertices({ x: 0, y: 0 }, { x: 20, y: 0 }, 10, 2);
  near(vertices[0].y, 10); near(vertices[1].y, 2);
  near(vertices[2].y, -2); near(vertices[3].y, -10);
});
test("zero-width endpoint forms a point", () => {
  const vertices = lineVertices({ x: 0, y: 0 }, { x: 20, y: 0 }, 0, 2);
  near(vertices[0].x, vertices[3].x); near(vertices[0].y, vertices[3].y);
});
test("coincident endpoints produce no span", () => {
  assert(lineVertices({ x: 1, y: 2 }, { x: 1, y: 2 }, 1, 1) === null, "Expected no span");
});
test("animation interpolation and loop", () => {
  near(projectModel(model, 1 / 30, 0, 1)[0].x, 10);
  near(projectModel(model, 2 / 15, 0, 1)[0].x, 0);
});
test("camera rotation preserves depth", () => {
  const point = projectModel(model, 0, 90, 2)[1];
  near(point.x, 0); near(point.depth, -40);
});
test("hidden utility geometry excluded from bounds", () => {
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  const bounds = drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  near(bounds.width, 55); near(bounds.height, 20);
});
test("connecting span uses explicit fill color", () => {
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  const pixel = ctx.getImageData(70, 60, 1, 1).data;
  assert(pixel[0] === 0 && pixel[1] === 0 && pixel[2] === 255, "Line color not applied");
});
test("hidden endpoint suppresses its connecting line", () => {
  const hidden = { ...model, balls: model.balls.map((ball, index) => ({ ...ball, visible: index === 0 })) };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, hidden, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(70, 60, 1, 1).data[3] === 0, "Hidden endpoint line was drawn");
});
test("rendering leaves its source model unchanged", () => {
  const before = JSON.stringify(model);
  const canvas = new OffscreenCanvas(200, 200);
  drawModel(canvas.getContext("2d"), model, { time: 0, angle: 35, scale: 1, x: 50, y: 70 });
  assert(JSON.stringify(model) === before, "Renderer mutated source geometry");
});
test("centered previews keep translated original poses visible", () => {
  const translated = { ...model, frames: model.frames.map(frame => frame.map(([x, y, z]) => [x + 1000, y, z])) };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  const bounds = drawModel(ctx, translated, { time: 0, angle: 0, scale: 1, x: 75, y: 70, centered: true });
  near(bounds.x, 75);
  assert(ctx.getImageData(75, 60, 1, 1).data[3] > 0, "Translated geometry remained outside the preview");
  assert(ctx.getImageData(75, 78, 1, 1).data[3] > 0, "Preview shadow did not track the centered pet");
});
test("native quarter-turn yaw rotates X toward negative Z", () => {
  const turned = { ...model, motionFrames: [{ yaw: 64, step: 64 }, { yaw: 64, step: 0 }] };
  const point = projectModel(turned, 0, 0, 1)[1];
  near(point.x, 0); near(point.depth, -40);
});
test("camera yaw is independent of script yaw and does not mutate motion", () => {
  const turned = { ...model, motionFrames: [{ yaw: 32, step: 32 }, { yaw: 32, step: 0 }] };
  const before = JSON.stringify(turned);
  const point = projectModel(turned, 0, 30, 1)[1];
  near(point.x, 40 * Math.cos(75 * Math.PI / 180));
  near(point.depth, -40 * Math.sin(75 * Math.PI / 180));
  assert(JSON.stringify(turned) === before, "Renderer mutated motion");
});
test("yaw interpolation crosses the signed half-turn boundary without snapping", () => {
  const turned = { ...model, motionFrames: [{ yaw: 126, step: 126 }, { yaw: -126, step: 4 }] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, -50); near(point.depth, 0);
});
test("large commanded yaw steps retain their direction during interpolation", () => {
  const turned = { ...model, motionFrames: [{ yaw: 0, step: 0 }, { yaw: -56, step: 200 }] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, 50 * Math.cos(100 * Math.PI / 128));
  near(point.depth, -50 * Math.sin(100 * Math.PI / 128));
});
test("zero yaw preserves existing geometry projections", () => {
  const still = { ...model, motionFrames: [{ yaw: 0, step: 0 }, { yaw: 0, step: 0 }] };
  assert(JSON.stringify(projectModel(still, 1 / 30, -30, .7)) ===
    JSON.stringify(projectModel(model, 1 / 30, -30, .7)), "Zero drift changed existing projections");
});
const failed = results.filter((line) => line.startsWith("FAIL")).length;
document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.length - failed} passed; ${failed} failed`;
document.body.dataset.testStatus = failed ? "failed" : "passed";
if (failed) throw new Error(`${failed} renderer regression tests failed`);
