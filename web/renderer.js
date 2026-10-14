import { normalizePetzAngle } from "./motion.js";

const glueLayouts = new WeakMap();

export function prepareTraceModel(model, trace) {
  const count = model.frames.length;
  if (trace.motionFrames.length !== count || trace.frameGlueBalls.length !== count ||
      !Array.isArray(model.frameIds) || model.frameIds.length !== count ||
      model.frameIds.some((id, i) => id !== trace.frameIds[i])) {
    throw new Error("Trace geometry does not match the motion/glue timeline");
  }
  trace.frameGlueBalls.forEach((ball, i) => {
    if (ball !== null && (!Number.isInteger(model.baseBallCount) ||
        !Number.isInteger(ball) || ball < 0 || ball >= model.baseBallCount || i === 0)) {
      throw new Error("Invalid glue anchor or missing preceding pose");
    }
  });
  return { ...model, motionFrames: trace.motionFrames, frameGlueBalls: trace.frameGlueBalls };
}

function framePoint(model, frame, ball, angle) {
  const [x, y, z] = model.frames[frame][ball];
  const yaw = angle * Math.PI / 180 + (model.motionFrames?.[frame].yaw ?? 0) * Math.PI / 128;
  return { x: x * Math.cos(yaw) + z * Math.sin(yaw), y };
}

function glueLayout(model, angle) {
  if (!model.frameGlueBalls?.some(ball => ball !== null)) return null;
  const cached = glueLayouts.get(model);
  if (cached?.angle === angle) return cached;
  const offsets = [{ x: 0, y: 0 }];
  for (let i = 1; i < model.frames.length; i++) {
    let { x, y } = offsets[i - 1];
    const ball = model.frameGlueBalls[i];
    if (ball !== null) {
      const previous = framePoint(model, i - 1, ball, angle);
      const next = framePoint(model, i, ball, angle);
      x += previous.x - next.x;
      y += previous.y - next.y;
    }
    offsets.push({ x, y });
  }
  const result = { angle, offsets };
  glueLayouts.set(model, result);
  return result;
}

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

export function projectModel(model, time, angle, scale, frame = null) {
  const frameNumber = frame ?? Math.floor(time * 15) % model.frames.length;
  const nextNumber = (frameNumber + 1) % model.frames.length;
  const blend = frame === null ? (time * 15) % 1 : 0;
  let scriptYaw = 0;
  if (model.motionFrames) {
    const current = model.motionFrames[frameNumber];
    const next = model.motionFrames[nextNumber];
    // Keep the commanded direction, including large turns, between adjacent trace frames.
    const step = nextNumber === 0 ? normalizePetzAngle(next.yaw - current.yaw) : next.step;
    scriptYaw = (current.yaw + step * blend) * Math.PI / 128;
  }
  const yaw = angle * Math.PI / 180 + scriptYaw;
  const projected = model.frames[frameNumber].map((ball, index) => {
    const next = model.frames[nextNumber][index];
    const [x, y, z] = ball.map((value, axis) => value + (next[axis] - value) * blend);
    return {
      x: (x * Math.cos(yaw) + z * Math.sin(yaw)) * scale,
      y: y * scale, depth: z * Math.cos(yaw) - x * Math.sin(yaw), index,
    };
  });
  const layout = glueLayout(model, angle);
  if (layout) {
    const from = layout.offsets[frameNumber], to = layout.offsets[nextNumber];
    let dx = (from.x + (to.x - from.x) * blend) * scale;
    let dy = (from.y + (to.y - from.y) * blend) * scale;
    const anchor = nextNumber === 0 ? null : model.frameGlueBalls[nextNumber];
    if (anchor !== null) {
      // Preserve the projected anchor during interpolation, not just at integer frames.
      const previous = framePoint(model, frameNumber, anchor, angle);
      dx = (previous.x + from.x) * scale - projected[anchor].x;
      dy = (previous.y + from.y) * scale - projected[anchor].y;
    }
    for (const point of projected) {
      point.x += dx;
      point.y += dy;
    }
  }
  return projected;
}

export function validateWhiskers(model) {
  const rows = model.whiskers === undefined ? [] : model.whiskers;
  if (!Array.isArray(rows) || rows.length > 16 || rows.some(row => !row ||
    !Number.isInteger(row.start) || !Number.isInteger(row.end) || row.start < 0 || row.end < 0 ||
    row.start >= model.balls.length || row.end >= model.balls.length || row.start === row.end ||
    model.balls[row.end].whiskerTip !== true)) {
    throw new Error("Whiskers require at most 16 valid connections with classified tip balls.");
  }
  return rows;
}

export function drawModel(ctx, model, { time, angle, scale, x, y, centered = false, ballImages = null, eyeImages = null, ballSurfaces = null, lineSurfaces = null, frame = null }) {
  const whiskers = validateWhiskers(model);
  const projected = projectModel(model, time, angle, scale, frame);
  const visible = projected.filter((point) => model.balls[point.index].visible);
  const bottom = Math.max(...visible.map((point) => point.y + model.balls[point.index].radius * scale));
  const left = Math.min(...visible.map((point) => point.x - model.balls[point.index].radius * scale));
  const right = Math.max(...visible.map((point) => point.x + model.balls[point.index].radius * scale));
  const top = Math.min(...visible.map((point) => point.y - model.balls[point.index].radius * scale));
  let originLeft = left, originRight = right, originBottom = bottom;
  if (glueLayout(model, angle)) {
    const initial = projectModel(model, 0, angle, scale).filter(point => model.balls[point.index].visible);
    const initialRadius = point => model.frameRadii?.[0][point.index] ?? model.balls[point.index].radius;
    originLeft = Math.min(...initial.map(point => point.x - initialRadius(point) * scale));
    originRight = Math.max(...initial.map(point => point.x + initialRadius(point) * scale));
    originBottom = Math.max(...initial.map(point => point.y + initialRadius(point) * scale));
  }
  if (centered) x -= (originLeft + originRight) / 2;
  const bounds = { x: x + (left + right) / 2, y: y + bottom - originBottom, width: right - left, height: bottom - top };
  const irises = new Set(eyeImages ? [...eyeImages.values()].map(eye => eye.iris) : []);
  const orderedBalls = visible.filter(point => model.balls[point.index].radius > 0 &&
    !model.balls[point.index].whiskerTip && !irises.has(point.index)).sort((a, b) => b.depth - a.depth);
  const connections = model.balls.map(() => []);
  model.lines.forEach((line, index) => {
    if (line.drawAfter !== undefined && typeof line.drawAfter !== "boolean") {
      throw new Error("Line drawAfter must be a boolean when supplied.");
    }
    if (model.balls[line.start].visible && model.balls[line.end].visible &&
        model.balls[line.start].radius > 0 && model.balls[line.end].radius > 0) {
      connections[line.start].push(index);
      connections[line.end].push(index);
    }
  });
  const shapes = [], drawnLines = new Set(), drawnBalls = new Set();
  const queueLines = (ball, after) => {
    const rows = connections[ball];
    for (let i = rows.length - 1; i >= 0; i--) {
      const index = rows[i], line = model.lines[index];
      if (drawnLines.has(index) || (line.drawAfter ?? false) !== after ||
          (after && (!drawnBalls.has(line.start) || !drawnBalls.has(line.end)))) continue;
      if (lineSurfaces !== null && (!lineSurfaces.has(index) ||
          (lineSurfaces.get(index) !== null && !lineSurfaces.get(index)?.image))) {
        throw new Error("Native line surfaces must explicitly contain every rendered connection.");
      }
      shapes.push({ kind: "line", line, index });
      drawnLines.add(index);
    }
  };
  for (const point of orderedBalls) {
    // Native connectors are endpoint-owned, not independent average-depth shapes.
    queueLines(point.index, false);
    shapes.push({ kind: "ball", point });
    drawnBalls.add(point.index);
    queueLines(point.index, true);
  }
  ctx.save();
  ctx.fillStyle = "#24331f30";
  ctx.beginPath();
  ctx.ellipse(centered ? bounds.x : x, y + 3, Math.max(35, (right - left) * 0.45), 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y - originBottom);
  for (const shape of shapes) {
    if (shape.kind === "line") {
      const line = shape.line;
      const a = projected[line.start], b = projected[line.end];
      if (lineSurfaces !== null) {
        const surface = lineSurfaces.get(shape.index);
        if (surface === null) continue;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(surface.image, a.x + surface.offsetX * scale, a.y + surface.offsetY * scale,
          surface.image.width * scale, surface.image.height * scale);
        ctx.restore();
        continue;
      }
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
      const eye = eyeImages?.get(point.index);
      const surface = ballSurfaces?.get(point.index);
      if (eye?.image) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(eye.image, point.x - radius, point.y - radius, radius * 2, radius * 2);
        ctx.restore();
      } else if (surface) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(surface.image, point.x + surface.offsetX * scale, point.y + surface.offsetY * scale,
          surface.image.width * scale, surface.image.height * scale);
        ctx.restore();
      } else {
        ctx.fillStyle = ball.color;
        ctx.beginPath(); ctx.arc(point.x, point.y, radius, 0, Math.PI * 2); ctx.fill();
        const image = ballImages?.get(point.index);
        if (image) {
          ctx.save();
          ctx.clip();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(image, point.x - radius, point.y - radius, radius * 2, radius * 2);
          ctx.restore();
        } else {
          const shade = ctx.createRadialGradient(point.x - radius * .25, point.y - radius * .3, radius * .1, point.x, point.y, radius);
          shade.addColorStop(0, "#ffffff20"); shade.addColorStop(.7, "#ffffff00"); shade.addColorStop(1, "#00000022");
          ctx.fillStyle = shade; ctx.fill();
        }
      }
      for (let i = whiskers.length - 1; i >= 0; i--) {
        const whisker = whiskers[i];
        if (whisker.start !== point.index) continue;
        const tip = model.balls[whisker.end], end = projected[whisker.end];
        if ((tip.addGroup !== undefined && tip.addGroup !== 0) || (point.x === end.x && point.y === end.y)) continue;
        ctx.strokeStyle = tip.color;
        ctx.lineWidth = 1;
        ctx.lineCap = "butt";
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  return bounds;
}
