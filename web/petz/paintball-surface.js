import { nativeBallSize, nativeClippedCircleGeometry, rasterNativeClippedCircle, validateClippedMaterial } from "../shared/ball-surface.js";
import { preparePaintballFrames } from "../shared/paintball-geometry.js";
import { traceTexturePlacement, validateTextureSource } from "../shared/texture-placement.js";
import { nativePaintballColor } from "./color-state.js";
import { validateAddedActivityFrames, ballVisibleAtFrame } from "../shared/renderer.js";

function markings(model) {
  const rows = model.paintballs === undefined ? [] : model.paintballs;
  if (!Array.isArray(rows) || rows.length > 4096) throw new Error("Paintball rendering requires at most 4096 explicit markings.");
  for (const mark of rows) {
    if (!mark || !Number.isInteger(mark.ball) || mark.ball < 0 || mark.ball >= model.balls.length ||
        !Number.isInteger(mark.texture) || mark.texture < -1 ||
        !Number.isInteger(mark.colorIndex) || mark.colorIndex < 0 || mark.colorIndex > 255) {
      throw new Error("Paintball rendering has invalid parent, texture or color metadata.");
    }
    validateClippedMaterial(mark, true);
  }
  if (model.nativeColorState === undefined) return rows;
  if (!Array.isArray(model.palette) || model.palette.length < 245 || model.palette.length > 256) {
    throw new Error("Paintball color snapshots require an explicit 245..256-color palette.");
  }
  return rows.map(mark => {
    const color = nativePaintballColor(mark, model.nativeColorState?.groupColors, 0);
    const resolved = { ...mark, colorIndex: color.colorIndex, color: model.palette[color.paletteIndex] };
    validateClippedMaterial(resolved, true);
    return resolved;
  });
}

function activeParent(model, mark) {
  const ball = model.balls[mark.ball];
  return ball.visible && !ball.whiskerTip && model.frameRadii.some((frame, index) =>
    ballVisibleAtFrame(model, mark.ball, index) &&
    nativeBallSize(frame[mark.ball], ball.fuzz, ball.outline).size >= 4);
}

const samplesCoat = mark => mark.texture >= 0 && mark.colorIndex >= 10 && mark.colorIndex < 150;

function markingFrames(model) {
  if (model.nativeShading === undefined) return [markings(model)];
  const frames = model.nativeShading?.frames;
  if (!Array.isArray(frames) || frames.length !== model.frames?.length) {
    throw new Error("Shaded paint materials must align with the geometry timeline.");
  }
  return frames.map(frame => markings({ ...model, paintballs: frame.paintballs, nativeColorState: undefined }));
}

export function paintballTextureRequests(model) {
  validateAddedActivityFrames(model);
  if (!model.frameRadii) throw new Error("Paintball coats require native frame sizing.");
  const requests = new Map();
  for (const rows of markingFrames(model)) {
    for (const mark of rows) {
      if (activeParent(model, mark) && samplesCoat(mark)) {
        requests.set(`${mark.texture}:${mark.colorIndex}`, { index: mark.texture, color: mark.colorIndex });
      }
    }
  }
  return requests;
}

export function paintballClipGeometry(parent, geometry, fuzz) {
  const clip = nativeClippedCircleGeometry(parent, geometry, fuzz, true);
  return clip && clip.parentSize >= 4 ? clip : null;
}

export function rasterNativePaintball({ parent, geometry, mark, lookup, source = null, horizontal = 0, vertical = 0,
  transparentIndex = null }) {
  const size = nativeBallSize(parent.radius, parent.fuzz, parent.outline).size;
  return rasterNativeClippedCircle({ parent, geometry: size >= 4 ? geometry : null,
    material: mark, lookup, source, horizontal, vertical, transparentIndex, paint: true });
}

export function preparePaintballRendering(model, pixels, parentTextures, cameraAngle = 0, parentAdmission = null, history = null) {
  if (parentAdmission !== null && (!Array.isArray(parentAdmission) || parentAdmission.length !== model.frameRadii?.length ||
      !Array.from(parentAdmission).every(frame => Array.isArray(frame) && frame.length === model.balls.length &&
        Array.from(frame).every(value => typeof value === "boolean")))) {
    throw new Error("Paintball parent admission requires one boolean per ball and geometry frame.");
  }
  const materials = markingFrames(model), rows = materials[0], offsets = history ?? [];
  for (let i = 0; i < rows.length; i++) offsets[i] ??= { horizontal: 0, vertical: 0 };
  const geometry = preparePaintballFrames(model, cameraAngle, offsets, parentAdmission);
  const rowFrames = geometry.map((_, frame) => materials[model.nativeShading === undefined ? 0 : frame]);
  if (rowFrames.some(frame => frame.length !== rows.length ||
      frame.some((mark, index) => mark.ball !== rows[index].ball || mark.texture !== rows[index].texture))) {
    throw new Error("Shaded paint materials must retain their parent and original texture source.");
  }
  const sourceFrames = geometry.map(() => new Map()), byBall = new Map();
  for (const [index, mark] of rows.entries()) {
    if (!activeParent(model, mark)) continue;
    if (!byBall.has(mark.ball)) byBall.set(mark.ball, []);
    byBall.get(mark.ball).push(index);
    let original = null;
    for (const [frame, materials] of rowFrames.entries()) {
      if (!ballVisibleAtFrame(model, mark.ball, frame)) continue;
      const material = materials[index];
      if (!samplesCoat(material)) continue;
      const key = `${material.texture}:${material.colorIndex}`;
      if (!pixels.has(key)) throw new Error(`Missing required paintball texture ${key}`);
      const source = pixels.get(key);
      validateTextureSource(source);
      if (original && (source.width !== original.width || source.height !== original.height ||
          source.surfaceWidth !== original.surfaceWidth || source.surfaceHeight !== original.surfaceHeight)) {
        throw new Error("Per-frame paint remaps must retain the original texture dimensions.");
      }
      original = source;
      sourceFrames[frame].set(index, source);
    }
  }
  const frames = geometry.map((frame, frameIndex) => frame.map((candidate, index) => {
    const mark = rowFrames[frameIndex][index], ball = model.balls[mark.ball];
    const parent = { ...ball, radius: model.frameRadii[frameIndex][mark.ball] };
    if (!byBall.has(mark.ball) || !ballVisibleAtFrame(model, mark.ball, frameIndex) ||
        parentAdmission?.[frameIndex][mark.ball] === false ||
        nativeBallSize(parent.radius, parent.fuzz, parent.outline).size < 4) return null;
    const source = sourceFrames[frameIndex].get(index), state = offsets[index], trace = parentTextures.get(mark.ball)?.trace;
    if (source && trace) {
      const angles = trace[frameIndex];
      if (!angles || ![angles.deltaX, angles.deltaY].every(value =>
        Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)) {
        throw new Error("Paintball texture offsets require signed-integer parent rotation changes per frame.");
      }
      // Native paint adds the parent's change at 0x10e8 before culling. Each mark wraps its own offsets.
      state.horizontal = (state.horizontal + angles.deltaX) | 0;
      state.vertical = (state.vertical + angles.deltaY) | 0;
    }
    const clip = paintballClipGeometry(parent, candidate, mark.fuzz);
    if (!clip) return null;
    const horizontal = state.horizontal, vertical = state.vertical;
    if (!source) return { geometry: candidate, horizontal, vertical, placement: null };
    const sample = traceTexturePlacement(source.width, source.height, clip.size + clip.fuzz, horizontal, vertical,
      history !== null, source.surfaceWidth, source.surfaceHeight, true);
    if (sample.placement) {
      state.horizontal = sample.placement.horizontal;
      state.vertical = sample.placement.vertical;
    }
    return { geometry: candidate, ...sample };
  }));
  return { rows, rowFrames, sources: sourceFrames[0], sourceFrames, byBall, frames };
}
