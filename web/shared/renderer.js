import { normalizePetzAngle } from "./native-arithmetic.js";

const glueLayouts = new WeakMap();

export function validateAddedActivityFrames(model) {
  if (model.frameAddedActivity === undefined) return;
  if (!Number.isInteger(model.baseBallCount) || model.baseBallCount < 1 ||
      !Array.isArray(model.balls) || model.balls.length < model.baseBallCount || model.balls.length > 512 ||
      !Array.isArray(model.frames) || !model.frames.length ||
      !Array.isArray(model.frameRadii) || model.frameRadii.length !== model.frames.length ||
      !Array.from(model.frameRadii).every(row => Array.isArray(row) && row.length === model.balls.length &&
        Array.from(row).every(radius => Number.isInteger(radius) && radius >= 0 && radius <= 64)) ||
      !Array.isArray(model.frameAddedActivity) || model.frameAddedActivity.length !== model.frames.length ||
      !Array.from(model.frameAddedActivity).every(row => Array.isArray(row) &&
        row.length === model.balls.length - model.baseBallCount &&
        Array.from(row).every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)) ||
      model.motionFrames !== undefined || model.frameGlueBalls !== undefined) {
    throw new Error("Added activity requires dense signed cache rows and bounded radii for every prepared frame, without unapplied motion/glue.");
  }
}

export function ballActiveAtFrame(model, ball, frame) {
  return model.frameAddedActivity === undefined || ball < model.baseBallCount ||
    model.frameAddedActivity[frame][ball - model.baseBallCount] > 0;
}

export function ballVisibleAtFrame(model, ball, frame) {
  return model.balls[ball].visible && ballActiveAtFrame(model, ball, frame);
}

export function createNativeDepthOrder(count, maxBalls = 512) {
  if (!Number.isInteger(count) || count < 1 || count > maxBalls) {
    throw new Error(`Native depth order requires 1 through ${maxBalls} ball slots.`);
  }
  return Array.from({ length: count }, (_, index) => index);
}

export function validateNativeDepthOrder(order, count, maxBalls = 512) {
  if (!Array.isArray(order) || count < 1 || count > maxBalls || order.length !== count ||
      !Array.from(order).every(value => Number.isInteger(value) && value >= 0 && value < count) ||
      new Set(order).size !== count) {
    throw new Error(`Native depth order requires a complete permutation of 1 through ${maxBalls} ball slots.`);
  }
}

function repairDepthOrderPrefix(order, activeCount) {
  for (let slot = 0; slot < activeCount; slot++) {
    if (order[slot] < activeCount) continue;
    // A complete permutation guarantees a replacement in the stored tail.
    const replacement = order.findIndex((ball, index) => index >= activeCount && ball < activeCount);
    [order[slot], order[replacement]] = [order[replacement], order[slot]];
  }
}

export function createNativeDepthOrderState(baseBallCount, totalCount, maxBalls = 512) {
  if (!Number.isInteger(baseBallCount) || baseBallCount < 1 || baseBallCount > 256 || baseBallCount > totalCount) {
    throw new Error("Native depth-order state requires 1 through 256 base slots inside its storage.");
  }
  return { baseBallCount, order: createNativeDepthOrder(totalCount, maxBalls), activeCount: baseBallCount,
    groupActivity: Array(16).fill(0), groupMasks: [-1, -1], pendingReset: true };
}

export function validateNativeDepthOrderState(state, maxBalls = 512) {
  validateNativeDepthOrder(state?.order, state?.order?.length, maxBalls);
  if (!Number.isInteger(state.baseBallCount) || state.baseBallCount < 1 || state.baseBallCount > 256 ||
      !Number.isInteger(state.activeCount) || state.activeCount < state.baseBallCount ||
      state.activeCount > state.order.length ||
      state.order.slice(0, state.activeCount).some(ball => ball >= state.activeCount) ||
      !Array.isArray(state.groupMasks) || state.groupMasks.length !== 2 ||
      !Array.from(state.groupMasks).every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff) ||
      !Array.isArray(state.groupActivity) || state.groupActivity.length !== 16 ||
      !Array.from(state.groupActivity).every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff) ||
      typeof state.pendingReset !== "boolean") {
    throw new Error("Native depth-order state requires valid base/prefix counts, 16 signed activities, two signed group masks and a pending-reset flag.");
  }
}

function validateDepthGroupObservation(state, groups) {
  const groupActivity = groups?.groupActivity, addedGroups = groups?.addedGroups, headBalls = groups?.headBalls;
  if (!Array.isArray(groupActivity) || groupActivity.length !== 16 ||
      !Array.from(groupActivity).every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff) ||
      !Array.isArray(addedGroups) || addedGroups.length !== state.order.length - state.baseBallCount ||
      !Array.from(addedGroups).every(group => Number.isInteger(group) && group >= 0 && group < 16) ||
      !Array.isArray(headBalls) || new Set(headBalls).size !== headBalls.length ||
      !Array.from(headBalls).every(ball => Number.isInteger(ball) && ball >= 0 && ball < state.order.length)) {
    throw new Error("Native group observations require 16 signed activities, one supported group per added slot and native head membership.");
  }
  return { groupActivity, addedGroups, headBalls };
}

export function updateNativeDepthOrderGroups(state, groups, maxBalls = 512) {
  validateNativeDepthOrderState(state, maxBalls);
  const { groupActivity, addedGroups, headBalls } = validateDepthGroupObservation(state, groups);
  const groupCount = addedGroups.length ? Math.max(...addedGroups) + 1 : 0;
  let mask = 0, activeCount = state.baseBallCount;
  for (let group = 0; group < groupCount; group++) {
    if (groupActivity[group] > 0) mask |= 1 << group;
  }
  const heads = new Set(headBalls);
  addedGroups.forEach((group, index) => {
    const ball = state.baseBallCount + index;
    if (groupActivity[group] > 0 || heads.has(ball)) activeCount = ball + 1;
  });
  const changed = state.groupMasks[0] !== mask || state.groupMasks[1] !== 0;
  const order = state.order.slice();
  if (changed) repairDepthOrderPrefix(order, activeCount);
  const next = { ...state, order, activeCount, groupActivity: groupActivity.slice(),
    groupMasks: [mask, 0], pendingReset: state.pendingReset || changed };
  validateNativeDepthOrderState(next, maxBalls);
  return next;
}

export function setNativeDepthOrderGroup(state, command, maxBalls = 512) {
  validateNativeDepthOrderState(state, maxBalls);
  const group = command?.group, value = command?.value, force = command?.force;
  if (!Number.isInteger(group) || group < 0 || group >= 16 ||
      !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff || typeof force !== "boolean") {
    throw new Error("Native group commands require a group from 0 through 15, a signed value and an explicit force flag.");
  }
  const observation = validateDepthGroupObservation(state, {
    groupActivity: state.groupActivity, addedGroups: command.addedGroups, headBalls: command.headBalls,
  });
  const current = state.groupActivity[group];
  if (current === -1 || (current === value && !force)) {
    return { updated: false, state: { ...state, order: state.order.slice(),
      groupActivity: state.groupActivity.slice(), groupMasks: state.groupMasks.slice() } };
  }
  const groupActivity = state.groupActivity.slice();
  groupActivity[group] = value;
  return { updated: true, state: updateNativeDepthOrderGroups(state, { ...observation, groupActivity }, maxBalls) };
}

export function stepNativeDepthOrderState(state, frame, maxBalls = 512) {
  validateNativeDepthOrderState(state, maxBalls);
  if (typeof frame?.forceReset !== "boolean") throw new Error("Native order draws require an explicit forced-reset flag.");
  const order = stepNativeDepthOrder(state.order, {
    ...frame, activeCount: state.activeCount, threshold: state.pendingReset || frame.forceReset ? 0 : 4,
  }, maxBalls);
  return { ...state, order, groupActivity: state.groupActivity.slice(), groupMasks: state.groupMasks.slice(), pendingReset: false };
}

export function stepNativeDepthOrder(previous, frame, maxBalls = 512) {
  const count = previous?.length;
  validateNativeDepthOrder(previous, count, maxBalls);
  const activeCount = frame?.activeCount === undefined ? count : frame.activeCount;
  const array = (values, length, valid) => Array.isArray(values) &&
    values.length === length && Array.from(values).every(valid);
  const key = value => Number.isInteger(value) && value >= -0x80000000 && value < activeCount;
  if (!frame || !Number.isInteger(activeCount) || activeCount < 1 || activeCount > count ||
      !array(frame.depths, count, value => Number.isInteger(value) && value >= -32768 && value <= 32767) ||
      ![0, 4].includes(frame.threshold) || !key(frame.headBall) ||
      !array(frame.eyeBalls, 2, key) || !array(frame.mouthBalls, 4, key)) {
    throw new Error("Native depth order requires signed-short depths, a bounded active prefix, threshold 0 or 4, and head, eye and mouth keys inside that prefix.");
  }
  const order = previous.slice(), { depths, threshold, headBall, eyeBalls, mouthBalls } = frame;
  if (threshold === 0) repairDepthOrderPrefix(order, activeCount);
  else if (order.slice(0, activeCount).some(ball => ball >= activeCount)) {
    throw new Error("Native depth-order prefix changes require a zero-threshold repair.");
  }
  let changed;
  do {
    changed = false;
    for (let slot = 0; slot < activeCount - 1; slot++) {
      if (depths[order[slot + 1]] - depths[order[slot]] > threshold) {
        [order[slot], order[slot + 1]] = [order[slot + 1], order[slot]];
        changed = true;
      }
    }
  } while (changed);
  if (headBall < 0 || eyeBalls.some(ball => ball < 0) || mouthBalls[0] < 0) return order;

  const positions = Array(count);
  order.forEach((ball, slot) => { positions[ball] = slot; });
  const swap = (first, second) => {
    const a = positions[first], b = positions[second];
    [order[a], order[b]] = [order[b], order[a]];
    [positions[first], positions[second]] = [b, a];
  };
  // The second native eye field is repaired before the first.
  for (const eye of [eyeBalls[1], eyeBalls[0]]) {
    if (depths[eye] < depths[headBall] && positions[eye] < positions[headBall]) swap(eye, headBall);
  }
  if (mouthBalls.every(ball => ball >= 0)) {
    // Native visits prefixes of length 1, 2, 3; this is not a full mouth sort.
    for (let pass = 1; pass < 4; pass++) {
      for (let slot = 0; slot < pass; slot++) {
        const first = mouthBalls[slot], second = mouthBalls[slot + 1];
        if (positions[first] > positions[second]) swap(first, second);
      }
    }
  }
  return order;
}

export function prepareTraceModel(model, trace) {
  if (model.actorRotationFrames !== undefined || model.coordinateTransformFrames !== undefined) {
    throw new Error("Prepared actor/coordinate transforms cannot be combined with unapplied script motion/glue.");
  }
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

export function modelDrawSequence(model, projected, {
  frame = 0,
  ballOrder = null,
  irises = new Set(),
  attachedBalls = null,
} = {}) {
  const isVisible = index => ballVisibleAtFrame(model, index, frame);
  const hasAttachments = Boolean(attachedBalls?.size);
  const fullOrder = ballOrder === null
    ? [...projected].sort((a, b) => b.depth - a.depth)
    : ballOrder.map(index => projected[index]);
  const isDrawnBall = point => isVisible(point.index) &&
    model.balls[point.index].radius > 0 &&
    !model.balls[point.index].whiskerTip &&
    !irises.has(point.index);
  const orderedBalls = hasAttachments ? fullOrder : fullOrder.filter(isDrawnBall);
  const connections = model.balls.map(() => []);
  model.lines.forEach((line, index) => {
    if (line.drawAfter !== undefined && typeof line.drawAfter !== "boolean") {
      throw new Error("Line drawAfter must be a boolean when supplied.");
    }
    if (isVisible(line.start) && isVisible(line.end) &&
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
      shapes.push({ kind: "line", line, index });
      drawnLines.add(index);
    }
  };
  for (const point of orderedBalls) {
    if (hasAttachments && !isDrawnBall(point)) {
      if (attachedBalls.has(point.index) && ballActiveAtFrame(model, point.index, frame)) {
        shapes.push({ kind: "attachment", ball: point.index, point });
      }
      continue;
    }
    // Native connectors are endpoint-owned, not independent average-depth shapes.
    queueLines(point.index, false);
    shapes.push({ kind: "ball", point });
    drawnBalls.add(point.index);
    if (hasAttachments && attachedBalls.has(point.index)) {
      shapes.push({ kind: "attachment", ball: point.index, point });
    }
    queueLines(point.index, true);
  }
  return shapes;
}

export function drawModel(ctx, model, {
  time, angle, scale, x, y, centered = false, shadow = true,
  ballImages = null, eyeImages = null, ballSurfaces = null, lineSurfaces = null, whiskerSurfaces = null,
  frame = null, ballOrder = null, attachedBalls = null, onAttachment = null, beforeBalls = null,
}) {
  validateAddedActivityFrames(model);
  if (model.frameAddedActivity !== undefined && (frame === null ? model.frames.length !== 1 :
      !Number.isInteger(frame) || frame < 0 || frame >= model.frames.length)) {
    throw new Error("Prepared added activity requires an explicit geometry frame.");
  }
  const isVisible = index => ballVisibleAtFrame(model, index, frame ?? 0);
  if (ballOrder !== null) {
    validateNativeDepthOrder(ballOrder, model.balls.length);
    if (angle !== 0 || model.motionFrames !== undefined || model.frameGlueBalls !== undefined ||
        (frame === null && model.frames.length !== 1)) {
      throw new Error("Prepared depth order requires a neutral camera and an explicit pose without unapplied motion/glue.");
    }
  }
  const whiskers = validateWhiskers(model);
  const projected = projectModel(model, time, angle, scale, frame);
  const visible = projected.filter((point) => isVisible(point.index));
  if (model.frameAddedActivity !== undefined && !visible.length) {
    throw new Error("Prepared activity with no visible bounds is not reconstructed.");
  }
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
  const shapes = modelDrawSequence(model, projected, { frame: frame ?? 0, ballOrder, irises, attachedBalls });
  if (lineSurfaces !== null) {
    for (const { kind, index } of shapes) {
      if (kind === "line" && (!lineSurfaces.has(index) ||
          (lineSurfaces.get(index) !== null && !lineSurfaces.get(index)?.image))) {
        throw new Error("Native line surfaces must explicitly contain every rendered connection.");
      }
    }
  }
  ctx.save();
  if (shadow) {
    ctx.fillStyle = "#24331f30";
    ctx.beginPath();
    ctx.ellipse(centered ? bounds.x : x, y + 3, Math.max(35, (right - left) * 0.45), 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.translate(x, y - originBottom);
  if (typeof beforeBalls === "function") beforeBalls(ctx, projected);
  for (const shape of shapes) {
    if (shape.kind === "attachment") {
      if (typeof onAttachment === "function") onAttachment(ctx, shape.ball, shape.point, projected);
      continue;
    }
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
      if (surface === null) continue;
      if (eye?.image) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (eye.offsetX !== undefined && eye.offsetY !== undefined) {
          ctx.drawImage(eye.image, point.x + eye.offsetX * scale, point.y + eye.offsetY * scale,
            eye.image.width * scale, eye.image.height * scale);
        } else {
          ctx.drawImage(eye.image, point.x - radius, point.y - radius, radius * 2, radius * 2);
        }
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
        const inactive = model.frameAddedActivity === undefined
          ? tip.addGroup !== undefined && tip.addGroup !== 0 : !ballActiveAtFrame(model, whisker.end, frame ?? 0);
        if (inactive || (point.x === end.x && point.y === end.y)) continue;
        if (whiskerSurfaces !== null) {
          const surface = whiskerSurfaces.get(i);
          if (!whiskerSurfaces.has(i) || (surface !== null && !surface?.image)) {
            throw new Error("Native whisker surfaces must explicitly contain every rendered connection.");
          }
          if (surface === null) continue;
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(surface.image, point.x + surface.offsetX * scale, point.y + surface.offsetY * scale,
            surface.image.width * scale, surface.image.height * scale);
          ctx.restore();
          continue;
        }
        if (tip.whiskerTransparent) continue;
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
