import { normalizePetzAngle } from "./motion.js";

export function lineVertices(a, b, startRadius, endRadius) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const nx = -dy / length, ny = dx / length;
  return [
    { x: a.x + nx * startRadius, y: a.y + ny * startRadius },
    { x: b.x + nx * endRadius, y: b.y + ny * endRadius },
    { x: b.x - nx * endRadius, y: b.y - ny * endRadius },
    { x: a.x - nx * startRadius, y: a.y - ny * startRadius },
  ];
}

export function projectModel(model, time, angle, scale) {
  const frameNumber = Math.floor(time * 15) % model.frames.length;
  const nextNumber = (frameNumber + 1) % model.frames.length;
  const blend = (time * 15) % 1;
  let scriptYaw = 0;
  if (model.motionFrames) {
    const current = model.motionFrames[frameNumber];
    const next = model.motionFrames[nextNumber];
    // Keep the commanded direction, including large turns, between adjacent trace frames.
    const step = nextNumber === 0 ? normalizePetzAngle(next.yaw - current.yaw) : next.step;
    scriptYaw = (current.yaw + step * blend) * Math.PI / 128;
  }
  const yaw = angle * Math.PI / 180 + scriptYaw;
  return model.frames[frameNumber].map((ball, index) => {
    const next = model.frames[nextNumber][index];
    const [x, y, z] = ball.map((value, axis) => value + (next[axis] - value) * blend);
    return {
      x: (x * Math.cos(yaw) + z * Math.sin(yaw)) * scale,
      y: y * scale, depth: z * Math.cos(yaw) - x * Math.sin(yaw), index,
    };
  });
}

export function drawModel(ctx, model, { time, angle, scale, x, y, centered = false }) {
  const projected = projectModel(model, time, angle, scale);
  const visible = projected.filter((point) => model.balls[point.index].visible);
  const bottom = Math.max(...visible.map((point) => point.y + model.balls[point.index].radius * scale));
  const left = Math.min(...visible.map((point) => point.x - model.balls[point.index].radius * scale));
  const right = Math.max(...visible.map((point) => point.x + model.balls[point.index].radius * scale));
  const top = Math.min(...visible.map((point) => point.y - model.balls[point.index].radius * scale));
  if (centered) x -= (left + right) / 2;
  const bounds = { x: x + (left + right) / 2, y, width: right - left, height: bottom - top };
  ctx.save();
  ctx.fillStyle = "#24331f30";
  ctx.beginPath();
  ctx.ellipse(centered ? bounds.x : x, y + 3, Math.max(35, (right - left) * 0.45), 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y - bottom);
  const shapes = visible.map((point) => ({ kind: "ball", depth: point.depth, point }));
  for (const line of model.lines) {
    if (model.balls[line.start].visible && model.balls[line.end].visible) {
      shapes.push({ kind: "line", depth: (projected[line.start].depth + projected[line.end].depth) / 2, line });
    }
  }
  shapes.sort((a, b) => b.depth - a.depth);
  for (const shape of shapes) {
    if (shape.kind === "line") {
      const line = shape.line;
      const a = projected[line.start], b = projected[line.end];
      const vertices = lineVertices(a, b,
        model.balls[line.start].radius * scale * line.startWidth,
        model.balls[line.end].radius * scale * line.endWidth);
      if (!vertices) continue; // Coincident endpoints have no connecting span.
      ctx.fillStyle = line.color;
      ctx.beginPath();
      vertices.forEach((point, index) => index === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y));
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1;
      for (const [color, from, to] of [[line.leftColor, 0, 1], [line.rightColor, 3, 2]]) {
        if (color !== null) {
          ctx.strokeStyle = color;
          ctx.beginPath(); ctx.moveTo(vertices[from].x, vertices[from].y);
          ctx.lineTo(vertices[to].x, vertices[to].y); ctx.stroke();
        }
      }
    } else {
      const point = shape.point;
      const ball = model.balls[point.index];
      const radius = ball.radius * scale;
      if (radius === 0) continue;
      ctx.fillStyle = ball.color;
      ctx.beginPath(); ctx.arc(point.x, point.y, radius, 0, Math.PI * 2); ctx.fill();
      const shade = ctx.createRadialGradient(point.x - radius * .25, point.y - radius * .3, radius * .1, point.x, point.y, radius);
      shade.addColorStop(0, "#ffffff20"); shade.addColorStop(.7, "#ffffff00"); shade.addColorStop(1, "#00000022");
      ctx.fillStyle = shade; ctx.fill();
    }
  }
  ctx.restore();
  return bounds;
}
