import { drawModel } from "./renderer.js";
import { rawOrientationTrace, rotateRawPoint } from "./texture-orientation.js";
import { sampleTexture } from "./texture-placement.js";

export const BODY_SCALE = .75;

export function bodyTextureRequests(model) {
  const count = model.balls.length;
  if (!Number.isInteger(model.baseBallCount) || model.baseBallCount < 1 || model.baseBallCount > 256 ||
      count < model.baseBallCount || count > 512 ||
      (count !== model.baseBallCount && model.attachmentMode !== "raw-parent-offsets") || !Array.isArray(model.frames) ||
      model.frames.length < 1 || model.frames.length > 256 ||
      !Array.isArray(model.frameRotations) || model.frameRotations.length !== model.frames.length ||
      model.frames.some(frame => frame.length !== count ||
        frame.some(point => point.length !== 3 || point.some(value => !Number.isFinite(value)))) ||
      model.frameRotations.some(frame => frame.length !== count ||
        frame.some(rotation => !Array.isArray(rotation) || rotation.length !== 3 ||
          rotation.some(value => !Number.isInteger(value) || value < -128 || value > 127))) ||
      model.lines.some(line => !Number.isInteger(line.start) || !Number.isInteger(line.end) ||
        line.start < 0 || line.end < 0 || line.start >= count || line.end >= count)) {
    throw new Error("Body preview requires matching skeleton geometry and rotation frames (1 through 256).");
  }
  if (model.frameRadii !== undefined && (!Array.isArray(model.frameRadii) ||
      model.frameRadii.length !== model.frames.length || model.frameRadii.some(frame =>
        !Array.isArray(frame) || frame.length !== count ||
        frame.some(radius => !Number.isInteger(radius) || radius < 0 || radius > 64)))) {
    throw new Error("Native frame radii must align with geometry and be integers from 0 through 64.");
  }
  const requests = new Map();
  model.balls.forEach((ball, index) => {
    if (!Number.isFinite(ball.radius) || ball.radius < 0 || !Number.isInteger(ball.texture) ||
        ball.texture < -1 || !Number.isInteger(ball.colorIndex) || ball.colorIndex < 0 || ball.colorIndex > 255) {
      throw new Error("Body preview has invalid ball size, texture or color metadata.");
    }
    const active = model.frameRadii ? model.frameRadii.some(frame => frame[index] > 0) : ball.radius > 0;
    if (!ball.visible || !active || ball.texture < 0 || ball.colorIndex < 10 || ball.colorIndex >= 150) return;
    requests.set(`${ball.texture}:${ball.colorIndex}`, { index: ball.texture, color: ball.colorIndex });
  });
  if (requests.size > 64) throw new Error("Body preview exceeds the 64-texture limit.");
  return requests;
}

export function rawAttachmentModel(base) {
  bodyTextureRequests(base);
  if (base.balls.length !== base.baseBallCount || !base.attachments ||
      !Array.isArray(base.attachments.balls) || !Array.isArray(base.attachments.lines) ||
      base.baseBallCount + base.attachments.balls.length > 512) {
    throw new Error("Raw attachments require a base-only model and at most 512 total balls.");
  }
  const balls = [...base.balls, ...base.attachments.balls];
  for (let index = base.baseBallCount; index < balls.length; index++) {
    const ball = balls[index];
    if (!Number.isInteger(ball.parent) || ball.parent < 0 || ball.parent >= index ||
        !Number.isInteger(ball.addGroup) || ball.addGroup < 0 ||
        (ball.addGroup !== 0 && ball.visible)) {
      throw new Error(`Invalid or active unsupported attachment group at ball ${index}.`);
    }
    if (ball.addGroup === 0 && ball.parent >= base.baseBallCount && balls[ball.parent].addGroup !== 0) {
      throw new Error(`Attachment ${index} depends on inactive group ball ${ball.parent}.`);
    }
    rotateRawPoint(ball.offset, [0, 0, 0]);
  }
  const frames = [], frameRotations = [];
  base.frames.forEach((frame, frameIndex) => {
    const points = frame.map(point => [...point]);
    const rotations = base.frameRotations[frameIndex].map(rotation => [...rotation]);
    for (let index = base.baseBallCount; index < balls.length; index++) {
      const ball = balls[index];
      const rotation = rotations[ball.parent];
      if (ball.addGroup !== 0) {
        // Native inactive groups get sentinel positions; their rotation bytes are not updated.
        points.push([0x5000, 0x5000, 0x5000]);
        rotations.push([0, 0, 0]);
        continue;
      }
      const parent = points[ball.parent];
      if (parent.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error(`Attachment ${index} requires signed 16-bit parent coordinates.`);
      }
      const offset = rotateRawPoint(ball.offset, rotation);
      // The native routine adds the rotated offsets directly to signed 16-bit XYZ fields.
      points.push(parent.map((value, axis) => ((value + offset[axis]) << 16) >> 16));
      rotations.push([...rotation]);
    }
    frames.push(points);
    frameRotations.push(rotations);
  });
  const model = {
    ...base, balls, lines: [...base.lines, ...base.attachments.lines], frames, frameRotations,
    attachmentMode: "raw-parent-offsets",
    limitations: [
      "Added group-0 balls inherit parent rotations and use rotated local offsets, including chained attachments.",
      "Inactive groups remain hidden placeholders; their native stale rotation state is not simulated.",
      "Breed colors and radii still use the prototype geometry decoder.",
      base.moveStats ? "Move offsets use raw reference-ball rotations." : "Move offsets remain fixed XYZ prototype shifts.",
      "Raw species rotations only: head tracking, actor/species adjustments, morphing and Project Ball are excluded.",
      "Lines remain flat colored; circle coverage, depth sorting and preview sizing are approximate. No fuzz or paintballs.",
    ],
  };
  bodyTextureRequests(model);
  return model;
}

function projectFrame(points, rules) {
  for (const { anchor, target, percent } of rules) {
    const origin = points[anchor];
    points[target] = points[target].map((value, axis) => {
      // Native imul wraps to 32 bits, /100 truncates toward zero, and the result is stored as a short.
      const delta = Math.trunc(Math.imul(value - origin[axis], percent) / 100);
      return ((origin[axis] + delta) << 16) >> 16;
    });
  }
}

// Both native face routines offset utility ball 65 twice; this is not a deduplicated set.
const EXTENSION_RULES = {
  cat: {
    body: { from: 6, to: 3, balls: [3, 43, 44, 45, 46, 47, 48, 26, 25, 33, 32, 1, 0, 42, 41, 52, 53, 54, 49, 50, 51, 34, 35], half: 2 },
    face: { from: 29, to: 37, balls: [37, 40, 7, 31, 30, 55, 56, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65] },
  },
  dog: {
    body: { from: 50, to: 49, balls: [49, 57, 58, 59, 60, 61, 62, 0, 24, 12, 36, 19, 43, 20, 21, 22, 44, 45, 46, 40, 16], half: 48 },
    face: { from: 53, to: 55, balls: [55, 56, 51, 39, 15, 63, 64, 17, 41, 65, 65] },
  },
};

const LEG_RULES = {
  cat: {
    // Native cat front chains deliberately share the hind chains' reference balls.
    hind: [[42, 1, 33, 26], [41, 0, 32, 25]],
    front: [[42, 64, 13, 39], [41, 63, 12, 38]],
    rear: [3, 43, 44, 45, 46, 47, 48],
    fore: [10, 11, 8, 9, 15, 28, 14, 27, 24, 29, 7, 40, 31, 30, 55, 56, 36, 37, 6, 4, 5, 57, 58, 59, 60, 61, 62, 65, 65],
    belly: 2,
  },
  dog: {
    hind: [[36, 24, 40, 43], [12, 0, 16, 19]],
    front: [[37, 47, 31, 42], [13, 23, 7, 18]],
    rear: [49, 57, 58, 59, 60, 61, 62],
    fore: [1, 2, 3, 25, 26, 27, 4, 5, 6, 28, 29, 30, 32, 38, 8, 14, 52, 53, 51, 56, 39, 15, 63, 64, 54, 55, 50, 17, 41, 65, 65],
    belly: 48,
  },
};

function rawVectorLength(vector) {
  return Math.trunc(Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)));
}

function scaleRawVector(vector, numerator, denominator) {
  return denominator === 0 ? vector : vector.map(value =>
    (Math.trunc(Math.imul(value, numerator) / denominator) << 16) >> 16);
}

function rawDifference(a, b) {
  return a.map((value, axis) => ((value - b[axis]) << 16) >> 16);
}

function rawSum(a, b) {
  return a.map((value, axis) => ((value + b[axis]) << 16) >> 16);
}

function rawMidpoint(a, b) {
  return a.map((value, axis) => Math.trunc((value + b[axis]) / 2));
}

function translatePoints(points, targets, offset) {
  for (const target of targets) points[target] = rawSum(points[target], offset);
}

function extendFrame(points, rule, amount) {
  if (amount === 0) return;
  const vector = rawDifference(points[rule.from], points[rule.to]);
  const length = rawVectorLength(vector);
  // The native routine truncates length first, then wraps each normalized offset to a short.
  const offset = scaleRawVector(vector, -amount, length);
  translatePoints(points, rule.balls, offset);
  if (rule.half !== undefined) {
    points[rule.half] = rawSum(points[rule.half], offset.map(value => Math.trunc(value / 2)));
  }
}

function extendLegPair(points, chains, amount) {
  const [right, left] = chains;
  const before = rawMidpoint(points[right[3]], points[left[3]]);
  for (const chain of chains) {
    // Capture all three original directions before rebuilding from the fixed reference.
    const vectors = chain.slice(1).map((id, segment) => rawDifference(points[id], points[chain[segment]]));
    vectors.forEach((vector, segment) => {
      const length = rawVectorLength(vector);
      const extension = segment === 0 ? Math.trunc(amount / 5) : amount;
      const scaled = scaleRawVector(vector, (length + extension) | 0, length);
      points[chain[segment + 1]] = rawSum(points[chain[segment]], scaled);
    });
  }
  return rawDifference(rawMidpoint(points[right[3]], points[left[3]]), before);
}

function extendLegFrame(points, rules, legs) {
  // The native caller skips only when both parameters are zero.
  if (legs.front === 0 && legs.hind === 0) return;
  const rear = extendLegPair(points, rules.hind, legs.hind);
  translatePoints(points, rules.rear, rear);
  const fore = extendLegPair(points, rules.front, legs.front);
  translatePoints(points, rules.fore, fore);
  points[rules.belly] = rawSum(points[rules.belly], rawMidpoint(rear, fore));
}

function rawAnatomyModel(base, { extensions, legs }) {
  bodyTextureRequests(base);
  const validOffsets = (value, names) => value && names.every(name => Number.isInteger(value[name]) &&
    value[name] >= -2147483648 && value[name] <= 2147483647);
  if (!Object.hasOwn(EXTENSION_RULES, base.species) || base.baseBallCount !== 67 || base.balls.length !== 67 ||
      (extensions && !validOffsets(base.extensions, ["body", "face"])) ||
      (legs && !validOffsets(base.legs, ["front", "hind"])) ||
      !Array.isArray(base.rawFrames) || base.rawFrames.length !== base.frames.length) {
    throw new Error("Anatomical extensions require a stock cat/dog skeleton, integer offsets and aligned raw frames.");
  }
  bodyTextureRequests({ ...base, frames: base.rawFrames });
  const rules = EXTENSION_RULES[base.species];
  const frames = base.rawFrames.map(frame => {
    const points = frame.map(point => {
      if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error("Anatomical extensions require signed 16-bit raw coordinates.");
      }
      return [...point];
    });
    if (extensions) extendFrame(points, rules.body, base.extensions.body);
    if (legs) extendLegFrame(points, LEG_RULES[base.species], base.legs);
    if (extensions) extendFrame(points, rules.face, base.extensions.face);
    return points;
  });
  return {
    ...base, frames,
    ...(extensions ? { extensionStats: { body: base.extensions.body, face: base.extensions.face } } : {}),
    ...(legs ? { legStats: { front: base.legs.front, hind: base.legs.hind } } : {}),
  };
}

const EAR_RULES = {
  cat: [[24, 9], [24, 11]],
  dog: [[52, 5], [52, 29], [5, 6], [29, 30]],
};
const FEET_RULES = {
  cat: [[23, 19], [23, 20], [23, 21], [22, 16], [22, 17], [22, 18],
    [42, 52], [42, 53], [42, 54], [41, 49], [41, 50], [41, 51]],
  dog: [[37, 33], [37, 34], [37, 35], [13, 9], [13, 10], [13, 11],
    [36, 44], [36, 45], [36, 46], [12, 20], [12, 21], [12, 22]],
};

function projectRawFrames(base, source, rules, label) {
  if (!Array.isArray(source) || source.length !== base.frames.length) {
    throw new Error(`${label} requires aligned raw frames.`);
  }
  bodyTextureRequests({ ...base, frames: source });
  return source.map(frame => {
    const points = frame.map(point => {
      if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error(`${label} requires signed 16-bit raw coordinates.`);
      }
      return [...point];
    });
    projectFrame(points, rules);
    return points;
  });
}

function rawEarModel(base, source) {
  bodyTextureRequests(base);
  const percent = base.ears?.percent;
  if (!Object.hasOwn(EAR_RULES, base.species) || base.baseBallCount !== 67 || base.balls.length !== 67 ||
      !Number.isInteger(percent) || percent < -2147483648 || percent > 2147483647) {
    throw new Error("Ear extension requires a stock cat/dog skeleton and a signed 32-bit percentage.");
  }
  const rules = EAR_RULES[base.species].map(([anchor, target]) => ({ anchor, target, percent }));
  const frames = projectRawFrames(base, source, percent === 100 ? [] : rules, "Ear extension");
  return { ...base, frames, earStats: { balls: rules.length, percent, positions: percent !== 100 } };
}

function scaledBhdSize(size, percent) {
  return percent === 100 ? size : Math.trunc(Math.imul(size, percent) / 100);
}

function rawEnlargementModel(base, area, source) {
  bodyTextureRequests(base);
  const spec = base[area];
  const label = area === "head" ? "Head enlargement" : "Feet enlargement";
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (base.balls.length !== base.baseBallCount || !spec ||
      !int32(spec.percent) || !int32(spec.balance) ||
      (area === "head" && (!Number.isInteger(spec.pivot) || spec.pivot < 0 || spec.pivot >= base.baseBallCount)) ||
      (area === "feet" && (!Object.hasOwn(FEET_RULES, base.species) || base.baseBallCount !== 67)) ||
      !Array.isArray(spec.balls) || spec.balls.length > base.baseBallCount ||
      new Set(spec.balls).size !== spec.balls.length ||
      spec.balls.some(id => !Number.isInteger(id) || id < 0 || id >= base.baseBallCount) ||
      !Array.isArray(spec.baseSizes) || spec.baseSizes.length !== base.baseBallCount ||
      spec.baseSizes.some(size => !Number.isInteger(size) || size < -32768 || size > 32767) ||
      !Array.isArray(spec.sizeOffsets) || spec.sizeOffsets.length !== base.baseBallCount ||
      spec.sizeOffsets.some(size => !int32(size)) ||
      !Array.isArray(base.attachments?.balls)) {
    throw new Error(`${label} requires valid membership, species/pivot, BHD sizes and offsets.`);
  }
  if (area === "feet" && base.headStats && spec.balls.some(id => base.head.balls.includes(id))) {
    throw new Error("Head and feet size memberships must use disjoint native body areas.");
  }
  const pointPercent = (spec.percent - spec.balance) | 0;
  const sizePercent = (spec.percent + spec.balance) | 0;
  const pairs = area === "head" ? spec.balls.map(target => [spec.pivot, target]) : FEET_RULES[base.species];
  const rules = pairs.map(([anchor, target]) => ({ anchor, target, percent: pointPercent }));
  // The native caller tests the first value, not the effective percentage.
  const frames = projectRawFrames(base, source, spec.percent === 100 ? [] : rules, label);
  const members = new Set(spec.balls);
  const balls = base.balls.map((ball, index) => {
    if (area === "feet" && !members.has(index)) return ball;
    const size = members.has(index) ? scaledBhdSize(spec.baseSizes[index], sizePercent) : spec.baseSizes[index];
    return { ...ball, radius: Math.max(0, ((size + spec.sizeOffsets[index]) | 0) / 2) };
  });
  const added = base.attachments.balls.map(ball => {
    if (ball.sizeReference === null) return ball;
    if (!Number.isInteger(ball.sizeReference) || ball.sizeReference < 0 || ball.sizeReference >= balls.length ||
        !int32(ball.sizeValue)) {
      throw new Error(`${label} requires valid attachment size references and offsets.`);
    }
    return { ...ball, radius: Math.max(0, ball.sizeValue / 2 + balls[ball.sizeReference].radius) };
  });
  return {
    ...base, balls, frames, attachments: { ...base.attachments, balls: added },
    [`${area}Stats`]: { balls: spec.balls.length, positions: spec.percent !== 100, pointPercent, sizePercent },
  };
}

function rawMoveModel(base, { frames: source = base.rawFrames, rotate = true } = {}) {
  bodyTextureRequests(base);
  if (base.balls.length !== base.baseBallCount || !Array.isArray(base.moves) || base.moves.length > 512 ||
      !Array.isArray(source) || source.length !== base.frames.length) {
    throw new Error("Native Move preview requires aligned raw base frames and at most 512 rules.");
  }
  bodyTextureRequests({ ...base, frames: source });
  for (const move of base.moves) {
    if (!move || !Number.isInteger(move.target) || move.target < 0 || move.target >= base.baseBallCount ||
        !Number.isInteger(move.reference) || move.reference < 0 || move.reference >= base.baseBallCount) {
      throw new Error("Move requires base-ball target and reference IDs.");
    }
    rotateRawPoint(move.offset, [0, 0, 0]);
  }
  const frames = source.map((frame, frameIndex) => {
    const points = frame.map(point => {
      if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
        throw new Error("Native Move preview requires signed 16-bit raw coordinates.");
      }
      return [...point];
    });
    for (const move of base.moves) {
      const offset = rotate ? rotateRawPoint(move.offset, base.frameRotations[frameIndex][move.reference]) : move.offset;
      points[move.target] = points[move.target].map((value, axis) =>
        rotate ? ((value + offset[axis]) << 16) >> 16 : value + offset[axis]);
    }
    return points;
  });
  return {
    ...base, frames, ...(rotate ? { moveStats: { rules: base.moves.length } } : {}),
    limitations: [
      "Move offsets rotate with raw reference-ball bytes and replace, rather than add to, prototype fixed shifts.",
      "Anatomical enlargement and extension stages are off; dynamic actor/head tracking remains unimplemented.",
      "Base skeleton only; added balls and Project Ball are disabled in this mode.",
      "Breed radii, circle coverage and depth sorting remain approximate. No fuzz or paintballs.",
    ],
  };
}

function nativeScaleModel(base, age) {
  bodyTextureRequests(base);
  let spec = base.scales;
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (!spec || !int32(spec.points) || !int32(spec.balls)) {
    throw new Error("Breed default scales require signed 32-bit point and ball factors.");
  }
  let ageStats = null;
  if (age !== null) {
    const data = base.ageScales;
    if (!data || data.adult?.points !== spec.points || data.adult?.balls !== spec.balls ||
        !int32(data.juvenile?.points) || !int32(data.juvenile?.balls)) {
      throw new Error("Age scales require matching adult factors and signed 32-bit juvenile factors.");
    }
    const juvenileWeight = age < 12 ? 100 : 100 - Math.trunc((age - 12) * 100 / 88);
    const earlyOffset = age < 12 ? -2 * (12 - age) : 0;
    const interpolate = key => (spec[key] +
      Math.trunc(Math.imul((data.juvenile[key] - spec[key]) | 0, juvenileWeight) / 100) + earlyOffset) | 0;
    spec = { points: interpolate("points"), balls: interpolate("balls") };
    ageStats = { age, juvenileWeight, earlyOffset };
  }
  const frames = base.frames.map(frame => frame.map((point, index) => {
    if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
      throw new Error("Breed point scaling requires signed-short coordinates after geometry adjustments.");
    }
    if (index >= base.baseBallCount && base.balls[index].addGroup !== 0) return [0x5000, 0x5000, 0x5000];
    return point.map(value => ((Math.imul(value, spec.points) >> 8) << 16) >> 16);
  }));
  return { ...base, frames, scaleStats: { points: spec.points, balls: spec.balls }, ...(ageStats ? { ageStats } : {}) };
}

function nativeFatnessOffsets(base, fatness) {
  const offsets = Array(base.balls.length).fill(0);
  if (fatness === 50) return offsets;
  const rows = base.sizing.thinFat;
  const additions = base.attachments?.balls;
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (!Array.isArray(additions) || base.baseBallCount + additions.length > 512 ||
      !Array.isArray(rows) || rows.length > 512 || rows.some(row => !row ||
        !Number.isInteger(row.ball) || row.ball < 0 || row.ball >= base.baseBallCount + additions.length ||
        !int32(row.thin) || !int32(row.fat))) {
    throw new Error("Native fatness requires bounded Thin/Fat rows with signed 32-bit offsets.");
  }
  for (const row of rows) {
    if (row.ball >= offsets.length) continue;
    const endpoint = fatness < 50 ? row.thin : row.fat;
    const factor = fatness < 50 ? fatness : 100 - fatness;
    offsets[row.ball] = (endpoint - Math.trunc(Math.imul(endpoint, factor) / 50)) | 0;
  }
  return offsets;
}

function nativeFrameSizeModel(base, { head, feet, scale = 256, fatness = 50 }) {
  bodyTextureRequests(base);
  const spec = base.sizing;
  const count = base.baseBallCount;
  const int32 = value => Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
  if (!spec || typeof spec.drawSmallBalls !== "boolean" ||
      !Array.isArray(spec.baseSizes) || spec.baseSizes.length !== count ||
      spec.baseSizes.some(value => !Number.isInteger(value) || value < -32768 || value > 32767) ||
      !Array.isArray(spec.sizeOffsets) || spec.sizeOffsets.length !== count || spec.sizeOffsets.some(value => !int32(value)) ||
      !Array.isArray(spec.changes) || spec.changes.length !== base.frames.length ||
      spec.changes.some(frame => !Array.isArray(frame) || frame.length > count || frame.some(row => !row ||
        !Number.isInteger(row.ball) || row.ball < 0 || row.ball >= count ||
        !Number.isInteger(row.delta) || row.delta < -32768 || row.delta > 32767))) {
    throw new Error("Native frame sizing requires BHD sizes, breed offsets, a small-ball flag and aligned signed-short changes.");
  }
  const sizes = [...spec.baseSizes];
  for (const [area, enabled] of [["head", head], ["feet", feet]]) {
    if (!enabled) continue;
    const enlargement = base[area];
    if (spec.baseSizes.some((size, index) => size !== enlargement.baseSizes[index] ||
        spec.sizeOffsets[index] !== enlargement.sizeOffsets[index])) {
      throw new Error("Native frame sizing and enlargement metadata disagree on original sizes or offsets.");
    }
    for (const id of enlargement.balls) sizes[id] = scaledBhdSize(sizes[id], base[`${area}Stats`].sizePercent);
  }
  const fatnessOffsets = nativeFatnessOffsets(base, fatness);
  const diameters = sizes.map((size, index) => (size + ((spec.sizeOffsets[index] + fatnessOffsets[index]) | 0)) | 0);
  const additions = base.balls.slice(count);
  for (const ball of additions) {
    if (!int32(ball.sizeValue) || (ball.sizeReference !== null &&
        (!Number.isInteger(ball.sizeReference) || ball.sizeReference < 0 || ball.sizeReference >= count))) {
      throw new Error("Native frame sizing requires signed 32-bit added sizes and base-ball size references.");
    }
  }
  const radiusFor = diameter => {
    const radius = Math.imul(diameter, scale) >> 9;
    return ((spec.drawSmallBalls && diameter > 0 && radius <= 0 ? 1 : radius) << 16) >> 16;
  };
  const frameRadii = spec.changes.map(changes => {
    const radii = [...diameters.map(radiusFor), ...additions.map((ball, index) =>
      ball.addGroup === 0 ? radiusFor((ball.sizeValue + fatnessOffsets[count + index]) | 0) : 0)];
    for (const { ball, delta } of changes) radii[ball] = radiusFor((diameters[ball] + delta) | 0);
    additions.forEach((ball, index) => {
      if (ball.sizeReference === null) return;
      const size = ball.addGroup === 0 ? ball.sizeValue : 0;
      radii[count + index] = (((Math.imul(size, scale) >> 8) + radii[ball.sizeReference]) << 16) >> 16;
    });
    return radii.map(radius => Math.max(0, Math.min(64, radius)));
  });
  const model = {
    ...base, frameRadii, balls: base.balls.map((ball, index) => ({ ...ball, radius: frameRadii[0][index] })),
    sizeStats: { scale, fatness, records: spec.changes.reduce((sum, frame) => sum + frame.length, 0),
      references: additions.filter(ball => ball.sizeReference !== null).length, drawSmallBalls: spec.drawSmallBalls },
  };
  bodyTextureRequests(model);
  return model;
}

export function prepareBodyModel(base, {
  attachments = false, projections = false, moves = false, head = false, extensions = false, legs = false,
  ears = false, feet = false, sizes = false, scales = false, fatness = 50, age = null,
} = {}) {
  if (age !== null) {
    if (!Number.isInteger(age) || age < 0 || age > 100) throw new Error("Native age must be an integer from 0 through 100.");
    if (!sizes || !scales) throw new Error("Age scales require native frame sizing and a breed scale profile.");
  }
  if (scales && !sizes) throw new Error("Breed default scales require native frame sizing.");
  if (!Number.isInteger(fatness) || fatness < 0 || fatness > 100) {
    throw new Error("Native fatness must be an integer from 0 through 100.");
  }
  if (fatness !== 50 && !sizes) throw new Error("Non-neutral fatness requires native frame sizing.");
  if (extensions || legs) base = rawAnatomyModel(base, { extensions, legs });
  if (head) base = rawEnlargementModel(base, "head", extensions || legs ? base.frames : base.rawFrames);
  if (ears) base = rawEarModel(base, head || extensions || legs ? base.frames : base.rawFrames);
  if (feet) base = rawEnlargementModel(base, "feet", ears || head || extensions || legs ? base.frames : base.rawFrames);
  if (head || extensions || legs || ears || feet) {
    base = rawMoveModel(base, { frames: base.frames, rotate: moves });
  } else if (moves) {
    base = rawMoveModel(base);
  }
  let model = projectBodyModel(base, { attachments, projections });
  if (scales) model = nativeScaleModel(model, age);
  if (sizes) model = nativeFrameSizeModel(model, { head, feet, scale: scales ? model.scaleStats.balls : 256, fatness });
  if (!head && !extensions && !legs && !ears && !feet && !sizes) return model;
  return {
    ...model,
    limitations: [
      extensions
        ? "Body and face extensions use pose-derived directions and native fixed ball lists before head enlargement and Move."
        : "Body and face extension are off.",
      legs
        ? "Static leg extension runs between body and face, rebuilds native limb chains and translates torso points from joint midpoints."
        : "Static leg extension is off.",
      ...(head ? [
        "Head spacing uses the native species pivot and head-area membership before Move, Project Ball and attachments.",
        "Head size scaling applies to BHD sizes before breed offsets.",
      ] : ["Head enlargement is off."]),
      ears ? "Ear extension uses native sequential base-point projections after head enlargement." : "Ear extension is off.",
      feet
        ? "Feet spacing uses fixed toe/paw pairs; BHD sizing follows hand/foot body areas before breed offsets. Both precede Move."
        : "Feet enlargement is off.",
      moves ? "Move uses raw reference-ball rotations." : "Move still uses prototype fixed XYZ shifts after the enabled anatomical stages.",
      projections ? "Project Ball uses its two native passes around attachment construction." : "Project Ball is off.",
      attachments ? "Group-0 attachments use raw parent offsets; inactive groups remain hidden." : "Added balls are excluded.",
      sizes
        ? `Native frame sizing uses BDT deltas, referenced added sizes and integer radii clamped to 0..64 at ball scale ${model.sizeStats.scale}/256.`
        : "Native frame sizing is off; preview radii remain static approximations.",
      ...(sizes ? [
        scales
          ? `Breed points use signed fixed-point scale ${model.scaleStats.points}/256 after attachments and both Project Ball passes; inactive groups remain hidden.`
          : "Breed default scales are off; point and ball factors remain neutral (256/256).",
        `Native fatness is ${fatness}/100 (50 is neutral); Thin/Fat offsets precede frame deltas and radius conversion.`,
        "Referenced added balls inherit the base radius but ignore their own Thin/Fat offset. Full anatomical growth, biorhythms and eye-expression offsets are not simulated.",
        ...(age !== null ? [
          "Age scales only: native age interpolation and early scale offsets apply, but adult anatomy, coats, attachments and Thin/Fat tables are retained.",
          "Native age is an internal value, not calendar days. Genetic variation and other actor scale channels remain excluded.",
        ] : ["Age-dependent scales and other actor scale channels are not applied."]),
      ] : []),
      "Dynamic leg adjustments, full anatomical growth and actor/head tracking remain unimplemented.",
      sizes
        ? "Native radius arithmetic is reconstructed; Canvas coverage and depth sorting remain approximate. No fuzz or paintballs."
        : "Final radius conversion, added-ball size offsets, circle coverage and depth sorting remain approximate. No fuzz or paintballs.",
    ],
  };
}

function projectBodyModel(base, { attachments, projections }) {
  if (!projections) return attachments ? rawAttachmentModel(base) : base;
  bodyTextureRequests(base);
  if (base.balls.length !== base.baseBallCount || !Array.isArray(base.attachments?.balls) ||
      !Array.isArray(base.projections) || base.projections.length > 512) {
    throw new Error("Project Ball requires a base-only model, attachment metadata and at most 512 rules.");
  }
  const balls = [...base.balls, ...base.attachments.balls];
  if (balls.length > 512) throw new Error("Project Ball supports at most 512 balls.");
  const baseRules = [], addedRules = [];
  for (const row of base.projections) {
    if (!row || !Number.isInteger(row.anchor) || row.anchor < 0 || row.anchor >= balls.length ||
        !Number.isInteger(row.target) || row.target < 0 || row.target >= balls.length ||
        !Number.isInteger(row.percent) || row.percent < -2147483648 || row.percent > 2147483647) {
      throw new Error("Project Ball requires valid endpoint IDs and a signed 32-bit integer percentage.");
    }
    if (row.anchor < base.baseBallCount && row.target < base.baseBallCount) {
      baseRules.push(row);
    } else {
      if (attachments && [row.anchor, row.target].some(id => id >= base.baseBallCount && balls[id].addGroup !== 0)) {
        throw new Error("Project Ball involving inactive attachment groups is not supported.");
      }
      addedRules.push(row);
    }
  }
  const frames = base.frames.map(frame => frame.map(point => {
    if (point.some(value => !Number.isInteger(value) || value < -32768 || value > 32767)) {
      throw new Error("Project Ball requires signed 16-bit input coordinates.");
    }
    return [...point];
  }));
  frames.forEach(frame => projectFrame(frame, baseRules));
  let model = { ...base, frames };
  if (attachments) {
    model = rawAttachmentModel(model);
    model.frames.forEach(frame => projectFrame(frame, addedRules));
  }
  return {
    ...model,
    projectionStats: { base: baseRules.length, added: attachments ? addedRules.length : 0,
      excluded: attachments ? 0 : addedRules.length },
    limitations: [
      "Project Ball runs in native row order: base-only rules before attachments, then rules involving added balls.",
      attachments
        ? "Group-0 attachments use rotated parent offsets; later projections do not rebuild their children."
        : `${addedRules.length} added-ball projection rules are excluded because attachments are off.`,
      "Projection changes XYZ only, not sizes, rotation bytes, visibility or textures.",
      base.moveStats ? "Move offsets use raw reference-ball rotations before projection." : "Move offsets remain fixed XYZ prototype shifts.",
      "Anatomical enlargement and extension stages are off; dynamic actor/head adjustments remain unimplemented.",
      "Breed radii still use the prototype decoder; fuzz, paintballs and native circle rendering are absent.",
    ],
  };
}

export class BaseTexturePreview {
  constructor(model, pixels) {
    const requests = bodyTextureRequests(model);
    for (const key of requests.keys()) {
      if (!pixels.has(key)) throw new Error(`Missing required body texture ${key}`);
    }
    this.model = model;
    this.traces = new Map();
    this.images = new Map();
    this.lastFrame = -1;
    model.balls.forEach((ball, index) => {
      const diameters = model.frameRadii?.map(frame => frame[index] === 0 ? 0 : Math.max(1, Math.round(frame[index] * BODY_SCALE * 2)));
      if (!ball.visible || (diameters ? !diameters.some(value => value > 0) : ball.radius === 0) ||
          ball.texture < 0 || ball.colorIndex < 10 || ball.colorIndex >= 150) return;
      const source = pixels.get(`${ball.texture}:${ball.colorIndex}`);
      const diameter = diameters ? diameters[0] : Math.max(1, Math.round(ball.radius * BODY_SCALE * 2));
      const trace = rawOrientationTrace(model.frameRotations.map(frame => frame[index]),
        source.width, source.height, diameters || diameter);
      // Validate pixel payloads before any partial body can be drawn.
      sampleTexture(source, diameters ? diameters.find(value => value > 0) : diameter);
      this.traces.set(index, { source, diameter, diameters, trace });
    });
  }

  draw(context, frame, textured = true) {
    if (!Number.isInteger(frame) || frame < 0 || frame >= this.model.frames.length) {
      throw new Error("Body preview frame is out of range.");
    }
    if (this.lastFrame !== frame && textured) {
      const images = new Map();
      for (const [index, { source, diameter: fixedDiameter, diameters, trace }] of this.traces) {
        const diameter = diameters ? diameters[frame] : fixedDiameter;
        if (diameter === 0) continue;
        const state = trace[frame];
        const result = sampleTexture(source, diameter, state.horizontal, state.vertical);
        const canvas = new OffscreenCanvas(diameter, diameter);
        const target = canvas.getContext("2d");
        if (!target) throw new Error("Canvas 2D is required for body textures.");
        target.putImageData(new ImageData(result.data, diameter, diameter), 0, 0);
        images.set(index, canvas);
      }
      this.images = images;
      this.lastFrame = frame;
    }
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const balls = this.model.frameRadii
      ? this.model.balls.map((ball, index) => ({ ...ball, radius: this.model.frameRadii[frame][index] })) : this.model.balls;
    const model = { ...this.model, balls, frames: [this.model.frames[frame]] };
    return drawModel(context, model, {
      time: 0, angle: 0, scale: BODY_SCALE, x: context.canvas.width / 2,
      y: context.canvas.height - 45, centered: true, ballImages: textured ? this.images : null,
    });
  }
}
