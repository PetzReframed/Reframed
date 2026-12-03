export const NATIVE_COLOR_STATE_BYTES = 0xa44;
export const NATIVE_COLOR_GROUP_COUNT = 15;

const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const paletteIndex = value => Number.isInteger(value) && value >= 0 && value <= 255;
const circleColor = value => ({ 255: 244, 0: 245, 8: 7, 9: 248 })[value] ?? value;
const rgb = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

// The palette entry a circle is drawn with for a colour index (the draw-time aliases of 255, 0, 8 and 9).
export const nativeCircleColor = circleColor;

export function nativeDefinitionColor(value) {
  if (!signed32(value)) throw new Error("Native definition colors require a signed DWORD.");
  return ({ 0: 244, 255: 245, 8: 248, 9: 7 })[value] ?? value;
}

export function nativeSignedRound(value) {
  if (!Number.isFinite(value)) throw new Error("Native signed rounding requires a finite value.");
  const integer = Math.trunc(value);
  const fraction = value - integer;
  const rounded = fraction >= .5 ? integer + 1 : fraction <= -.5 ? integer - 1 : integer;
  if (!signed32(rounded)) throw new Error("Native signed rounding exceeds the supported integer range.");
  return rounded || 0;
}

export function createNativeShadeState() {
  return { shades: Array(512).fill(0), depthOffsets: Array(512).fill(9999) };
}

export function stepNativeShadeState(state, frame) {
  const boundedArray = (values, length, valid) => Array.isArray(values) &&
    values.length === length && Array.from(values).every(valid);
  const short = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
  if (!state || !boundedArray(state.shades, 512, value => Number.isInteger(value) && value >= -6 && value <= 6) ||
      !boundedArray(state.depthOffsets, 512, value => Number.isInteger(value) && value >= -65535 && value <= 65535)) {
    throw new Error("Native shading requires 512 bounded shade and cached depth-offset slots.");
  }
  if (!frame || !Array.isArray(frame.depths) || frame.depths.length < 1 || frame.depths.length > 512 ||
      !Array.from(frame.depths).every(short) || !Number.isInteger(frame.baseBallCount) ||
      frame.baseBallCount < 1 || frame.baseBallCount > 256 || frame.baseBallCount > frame.depths.length ||
      !boundedArray(frame.addedActivity, frame.depths.length - frame.baseBallCount, signed32) ||
      !boundedArray(frame.referenceBalls, 2, value => signed32(value) && value < frame.depths.length) ||
      !signed32(frame.depthScale) || !signed32(frame.contrast)) {
    throw new Error("Native shading requires explicit signed-short depths, added-group activity, reference balls, signed depth scale and contrast.");
  }
  const shades = state.shades.slice(), depthOffsets = state.depthOffsets.slice();
  if (frame.depthScale !== 0 && frame.referenceBalls.every(index => index >= 0)) {
    const center = Math.trunc((frame.depths[frame.referenceBalls[0]] + frame.depths[frame.referenceBalls[1]]) / 2);
    const factor = frame.contrast * .02 + 2.2;
    for (let index = 0; index < frame.depths.length; index++) {
      if (index >= frame.baseBallCount && frame.addedActivity[index - frame.baseBallCount] <= 0) continue;
      const offset = frame.depths[index] - center;
      if (Math.abs(offset - depthOffsets[index]) <= 10) continue;
      const value = (offset * 6) * factor / frame.depthScale;
      const rounded = nativeSignedRound(value);
      shades[index] = Math.max(-6, Math.min(6, rounded)) || 0;
      depthOffsets[index] = offset;
    }
  }
  return { shades, depthOffsets };
}

export function nativeShadedColor(colorIndex, shade) {
  if (!paletteIndex(colorIndex) || !signed32(shade)) {
    throw new Error("Native shade resolution requires a palette index and a signed shade.");
  }
  if (colorIndex >= 10 && colorIndex < 150) {
    const first = 10 + Math.trunc((colorIndex - 10) / 10) * 10, candidate = (colorIndex + shade) | 0;
    colorIndex = Math.max(first, Math.min(first + 9, candidate));
  }
  return { colorIndex, paletteIndex: circleColor(colorIndex) };
}

export function readNativeColorState(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== NATIVE_COLOR_STATE_BYTES) {
    throw new Error("Native color snapshots require exactly 2628 bytes.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    header: Array.from(bytes.subarray(0, 4)),
    lidColor: view.getInt32(4, true),
    ballMask: Array.from(bytes.subarray(8, 0x208)),
    groupColors: Array.from({ length: NATIVE_COLOR_GROUP_COUNT }, (_, index) => view.getInt32(0x208 + index * 4, true)),
    ballColors: Array.from({ length: 512 }, (_, index) => view.getInt32(0x244 + index * 4, true)),
  };
}

export function nativeShadeMaterials(model, shades) {
  const count = model?.balls?.length;
  if (!Array.isArray(model?.balls) || count < 1 || count > 512 ||
      !Array.isArray(model.palette) || model.palette.length < 245 || model.palette.length > 256 ||
      !Array.from(model.palette).every(rgb) || !Array.isArray(shades) || shades.length !== 512 ||
      !Array.from(shades).every(value => Number.isInteger(value) && value >= -6 && value <= 6)) {
    throw new Error("Native shaded materials require bounded balls, a complete palette and 512 bounded shades.");
  }
  const mask = model.nativeColorState === undefined ? Array(512).fill(0) : model.nativeColorState?.ballMask;
  const groups = model.nativeColorState === undefined ? Array(15).fill(-1) : model.nativeColorState?.groupColors;
  if (!Array.isArray(mask) || mask.length !== 512 || !Array.from(mask).every(paletteIndex) ||
      !Array.isArray(groups) || groups.length !== 15 || !Array.from(groups).every(signed32)) {
    throw new Error("Native shaded materials require complete color masks and group state.");
  }
  const color = resolved => {
    const value = model.palette[resolved.paletteIndex];
    if (!rgb(value)) throw new Error(`Shaded palette entry ${resolved.paletteIndex} is unavailable.`);
    return value;
  };
  const eyes = new Set();
  if (model.eyes !== undefined) {
    for (const side of ["left", "right"]) {
      for (const key of ["ball", "iris"]) {
        const index = model.eyes?.[side]?.[key];
        if (!Number.isInteger(index) || index < 0 || index >= count || eyes.has(index)) {
          throw new Error("Native shaded eye materials require four distinct ball indices.");
        }
        eyes.add(index);
      }
    }
  }
  const balls = Array.from(model.balls, (ball, index) => {
    const resolved = nativeShadedColor(ball?.colorIndex, eyes.has(index) ? 0 : shades[index]);
    return { ...ball, colorIndex: resolved.colorIndex, color: color(resolved) };
  });
  if (!Array.isArray(model.lines) || model.lines.length > 4096) throw new Error("Native shaded lines require bounded line definitions.");
  const lines = Array.from(model.lines, line => {
    if (!line || ![line.start, line.end].every(index => Number.isInteger(index) && index >= 0 && index < count) ||
        !Number.isInteger(line.colorIndex) || line.colorIndex < -2 || line.colorIndex > 255) {
      throw new Error("Native shaded lines require endpoint indices and an explicit raw fill index.");
    }
    const fill = line.colorIndex;
    const owner = fill < 0 || mask[line.start] || mask[line.end] ? (fill === -1 ? line.start : line.end) : null;
    const shade = Math.trunc((shades[line.start] + shades[line.end]) / 2);
    const resolved = nativeShadedColor(owner === null ? fill : model.balls[owner].colorIndex, shade);
    return { ...line, color: color(resolved), textureBall: owner, textureColorIndex: resolved.colorIndex };
  });
  const marks = model.paintballs === undefined ? [] : model.paintballs;
  if (!Array.isArray(marks) || marks.length > 512) throw new Error("Native shaded paint requires bounded markings.");
  const paintballs = Array.from(marks, mark => {
    if (!mark || !Number.isInteger(mark.ball) || mark.ball < 0 || mark.ball >= count) {
      throw new Error("Native shaded paint requires a valid parent ball.");
    }
    const resolved = nativePaintballColor(mark, groups, shades[mark.ball]);
    return { ...mark, colorIndex: resolved.colorIndex, color: color(resolved) };
  });
  return { balls, lines, paintballs };
}

export function applyNativeColorState(model, bytes) {
  if (model?.nativeShading !== undefined) throw new Error("Apply color snapshots before preparing native shading.");
  const state = readNativeColorState(bytes), baseCount = model?.baseBallCount;
  if (!Number.isInteger(baseCount) || baseCount < 1 || baseCount > 256 ||
      !Array.isArray(model.balls) || model.balls.length < baseCount || model.balls.length > 512 ||
      !Array.isArray(model.palette) || model.palette.length < 245 || model.palette.length > 256 ||
      !Array.from(model.palette).every(rgb)) {
    throw new Error("Color snapshot application requires bounded body geometry and an explicit 245..256-color palette.");
  }
  const renderColor = index => {
    const resolved = circleColor(index);
    if (resolved >= model.palette.length) throw new Error(`Color snapshot palette entry ${resolved} is unavailable.`);
    return model.palette[resolved];
  };
  const added = model.attachments?.balls;
  if (model.attachments !== undefined && (!Array.isArray(added) || baseCount + added.length > 512 ||
      (model.balls.length !== baseCount && model.balls.length !== baseCount + added.length))) {
    throw new Error("Color snapshot attachments must align with the base and combined ball indices.");
  }
  const updateBall = (ball, index) => {
    if (!ball || !paletteIndex(ball.colorIndex) || !rgb(ball.color)) {
      throw new Error("Color snapshot ball slots require explicit palette indices and RGB colors.");
    }
    if (!state.ballMask[index]) return { ...ball };
    const colorIndex = state.ballColors[index];
    if (!paletteIndex(colorIndex)) throw new Error(`Active color snapshot ball ${index} is outside the palette.`);
    return { ...ball, colorIndex, color: renderColor(colorIndex) };
  };
  const balls = Array.from(model.balls, updateBall);
  const addedBalls = added === undefined ? [] : Array.from(added, (ball, index) => updateBall(ball, baseCount + index));
  const allBalls = balls.length > baseCount ? balls : [...balls, ...addedBalls];
  const updateLines = lines => {
    if (!Array.isArray(lines) || lines.length > 4096) throw new Error("Color snapshots require bounded explicit line metadata.");
    return Array.from(lines, line => {
      if (!line || ![line.start, line.end].every(id => Number.isInteger(id) && id >= 0 && id < allBalls.length) ||
          (line.textureBall !== null && line.textureBall !== line.start && line.textureBall !== line.end)) {
        throw new Error("Color snapshot lines require explicit inherited endpoint or flat-color metadata.");
      }
      return line.textureBall === null ? { ...line } : { ...line, color: allBalls[line.textureBall].color };
    });
  };
  let eyes = model.eyes;
  if (eyes !== undefined) {
    if (!eyes || !paletteIndex(eyes.defaultColorIndex) || !["left", "right"].every(side =>
      eyes[side] && [eyes[side].ball, eyes[side].iris].every(id => Number.isInteger(id) && id >= 0 && id < baseCount))) {
      throw new Error("Color snapshots require valid eye indices and an explicit original eyelid color.");
    }
    const colorIndex = state.lidColor < 0 ? eyes.defaultColorIndex : state.lidColor;
    if (!paletteIndex(colorIndex)) throw new Error("Color snapshot eyelid color is outside the palette.");
    eyes = { ...eyes, colorIndex, lidColor: renderColor(colorIndex) };
    for (const side of ["left", "right"]) {
      const entry = eyes[side];
      eyes[side] = { ...entry, color: renderColor(balls[entry.ball].colorIndex),
        irisColor: renderColor(balls[entry.iris].colorIndex) };
    }
  }
  return { ...model, balls, lines: updateLines(model.lines), nativeColorState: state,
    ...(eyes === undefined ? {} : { eyes }),
    ...(model.attachments === undefined ? {} : { attachments: {
      ...model.attachments, balls: addedBalls, lines: updateLines(model.attachments.lines),
    } }),
  };
}

export function nativePaintballColor(definition, groupColors, parentShade) {
  if (!definition || !Number.isInteger(definition.colorIndex) || definition.colorIndex < 0 || definition.colorIndex > 255 ||
      !signed32(definition.colorGroup) || definition.colorGroup >= NATIVE_COLOR_GROUP_COUNT ||
      !Array.isArray(groupColors) || groupColors.length !== NATIVE_COLOR_GROUP_COUNT ||
      !Array.from(groupColors).every(signed32) || !signed32(parentShade)) {
    throw new Error("Paintball colors require a palette index, a signed group below 15, 15 explicit signed group values and a signed parent shade.");
  }
  // Definitions pass through PaintBallInfo::Parse aliases; runtime overrides do not.
  let color = nativeDefinitionColor(definition.colorIndex);
  if (definition.colorGroup >= 0 && groupColors[definition.colorGroup] >= 0) color = groupColors[definition.colorGroup];
  if (color > 255) throw new Error("Resolved paintball color is outside the supported palette.");
  return nativeShadedColor(color, parentShade);
}
