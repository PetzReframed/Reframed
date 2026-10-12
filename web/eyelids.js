import { advanceAim, normalizePetzAngle } from "./motion.js";
import { rotationBasis } from "./texture-orientation.js";
import { randomSample } from "./goal-selection.js";

const round = value => (value < 0 ? -Math.floor(-value + .5) : Math.floor(value + .5)) || 0;
const angle = (y, x) => x === 0 && y === 0 ? 0 : round(Math.atan2(y, x) * 256 / (2 * Math.PI));
const triple = (value, low, high) => Array.isArray(value) && value.length === 3 &&
  [0, 1, 2].every(i => Number.isInteger(value[i]) && value[i] >= low && value[i] <= high);

function validateState(state) {
  if (!state || !["leftClosure", "rightClosure"].every(key => Number.isInteger(state[key]) &&
      state[key] >= -0x80000000 && state[key] <= 0x7fffffff) ||
      !["leftSlant", "rightSlant"].every(key => Number.isInteger(state[key]) &&
      state[key] >= -128 && state[key] <= 128)) {
    throw new Error("Eyelids require signed 32-bit closure values and slants from -128 through 128.");
  }
}

export function eyelidExpressionTargets(state, expression) {
  validateState(state);
  let closure, slant;
  switch (expression) {
    case "normal": closure = 20; slant = 10; break;
    case "closed": closure = 100; break;
    case "wide": closure = 0; break;
    case "sad": closure = 30; slant = 40; break;
    case "mean": closure = 30; slant = -40; break;
    case "pleased": closure = 65; slant = 20; break;
    case "tired": closure = 70; slant = 10; break;
    default: throw new Error(`Unknown native eyelid expression: ${expression}`);
  }
  return { leftClosure: closure, rightClosure: closure,
    leftSlant: slant ?? state.leftSlant, rightSlant: slant ?? state.rightSlant };
}

export function stepBlink(state, context, nextRandom, playSound) {
  const signed = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if (!state || !["countdown", "leftClosure", "rightClosure", "savedClosure"].every(key => signed(state[key])) ||
      typeof state.closed !== "boolean" || typeof state.special !== "boolean" || !context ||
      !signed(context.shellField30) || typeof context.asleep !== "boolean" ||
      !["fullness", "fatness"].every(key => Number.isInteger(context[key]) && context[key] >= 0 && context[key] <= 100) ||
      typeof nextRandom !== "function" || typeof playSound !== "function") {
    throw new Error("Blink stepping requires explicit signed state, flags, shell/asleep/need context and random/sound callbacks.");
  }
  const next = { ...state };
  if (next.countdown > 0) {
    next.countdown--;
    return { state: next, transition: null };
  }
  const chance = percent => (randomSample(nextRandom) >> 2) % 100 < percent;
  if (!next.closed) {
    next.savedClosure = next.leftClosure;
    next.leftClosure = next.rightClosure = 100;
    next.countdown = (randomSample(nextRandom) >> 2) % 2 + 2;
    next.closed = true;
    return { state: next, transition: "closed" };
  }
  next.leftClosure = next.rightClosure = next.savedClosure;
  next.countdown = (randomSample(nextRandom) >> 2) % 100 + 30;
  next.closed = false;
  if (next.special && context.shellField30 !== 0 && !context.asleep) {
    // Sound dispatch precedes both chance draws and may itself consume randomness.
    playSound(10);
    if (chance(50)) next.countdown *= 2;
    if (chance(5)) next.special = false;
  } else if ((context.fullness >= 98 || context.fatness >= 90) && chance(10)) {
    playSound(4);
  }
  return { state: next, transition: "opened" };
}

export function blinkTrace(eyes, frames, { initialCountdown, closeSample, reopenSample }) {
  return eyeControllerTrace(eyes, frames, null, { initialCountdown, closeSample, reopenSample });
}

export function eyelidAimTrace(initial, target, frames, blink = null) {
  validateState(initial);
  validateState(target);
  if (![initial, target].every(state => ["leftClosure", "rightClosure"].every(key => state[key] >= 0 && state[key] <= 100))) {
    throw new Error("Eyelid aiming requires initial and target closures from 0 through 100.");
  }
  return eyeControllerTrace(initial, frames, target, blink);
}

function eyeControllerTrace(eyes, frames, target, blink) {
  validateState(eyes);
  if (!Number.isInteger(frames) || frames < 1 || frames > 256) {
    throw new Error("Eye controller preview requires 1..256 frames.");
  }
  if (blink !== null) {
    if (!blink || !Number.isInteger(blink.initialCountdown) || blink.initialCountdown < 0 || blink.initialCountdown > 256) {
      throw new Error("Blink preview requires an initial countdown from 0 through 256.");
    }
    randomSample(() => blink.closeSample);
    randomSample(() => blink.reopenSample);
  }
  let current = { ...eyes };
  const velocities = { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 };
  let state = { countdown: blink?.initialCountdown ?? 0, closed: false, special: false,
    leftClosure: eyes.leftClosure, rightClosure: eyes.rightClosure, savedClosure: eyes.leftClosure };
  const context = { shellField30: 0, asleep: false, fullness: 0, fatness: 0 };
  return Array.from({ length: frames }, () => {
    if (target !== null) {
      for (const key of Object.keys(velocities)) {
        const rate = key.endsWith("Closure") ? 50 : 10;
        const next = advanceAim({ value: current[key], target: target[key], velocity: velocities[key],
          rate, acceleration: rate / 3, damping: .9, braking: 0 });
        current[key] = next.value;
        velocities[key] = next.velocity;
      }
      validateState(current);
    }
    let transition = null;
    if (blink !== null) {
      const result = stepBlink({ ...state, leftClosure: current.leftClosure, rightClosure: current.rightClosure },
        context, () => state.closed ? blink.reopenSample : blink.closeSample,
        () => { throw new Error("The sound-free blink preview unexpectedly requested audio."); });
      state = result.state;
      current.leftClosure = state.leftClosure;
      current.rightClosure = state.rightClosure;
      transition = result.transition;
    }
    return { eyes: { ...current }, countdown: blink === null ? null : state.countdown,
      closed: state.closed, transition };
  });
}

export function eyelidPose(state, leftRotation, rightRotation, headRotation = null, rightHeadRotation = headRotation) {
  validateState(state);
  if (!triple(leftRotation, -128, 127) || !triple(rightRotation, -128, 127) ||
      (headRotation !== null && !triple(headRotation, -128, 128)) ||
      (rightHeadRotation !== null && !triple(rightHeadRotation, -128, 128))) {
    throw new Error("Eyelid pose requires two raw signed-byte rotation triples and optional head angles from -128 through 128.");
  }
  const left = rotationBasis(leftRotation, headRotation);
  const right = rotationBasis(rightRotation, rightHeadRotation);
  // DrawEyeball averages the two eyes' rotated bases, truncating each component.
  const average = row => left[row].map((value, axis) => Math.trunc((value + right[row][axis]) / 2) || 0);
  const up = average(1), across = average(0);
  const inclination = 4 * angle(up[2], round(Math.hypot(up[0], up[1])));
  const magnitude = Math.abs(inclination);
  const upAngle = angle(up[0], up[1]);
  const acrossAngle = angle(across[1], across[0]);
  const baseAngle = magnitude <= 64 ? -upAngle : magnitude >= 192 ? acrossAngle
    : Math.trunc((acrossAngle * magnitude - upAngle * (256 - magnitude)) / 256);
  const acrossInclination = angle(across[2], round(Math.hypot(across[0], across[1])));

  const eye = side => {
    let closure = Math.max(0, Math.min(100, state[`${side}Closure`]));
    if (closure === 0) return { closure: 0, angle: null };
    const remaining = 100 - closure;
    const slant = Math.trunc(state[`${side}Slant`] * (side === "left" ? 1 : -1) * remaining / 100);
    let edgeAngle = baseAngle;
    if (Math.abs(slant) <= 9) {
      const correction = Math.trunc(((slant > 0 ? acrossInclination : -acrossInclination) + 27) * slant / 27) -
        Math.trunc(acrossInclination / 3);
      edgeAngle += correction;
      if (correction > 0) {
        // The multiplier is the original single-precision constant, promoted by x87.
        closure = round((Math.abs(correction * 3) * remaining * remaining * Math.fround(.0000015625) + 1) * closure);
      }
    } else {
      edgeAngle += slant;
    }
    closure += Math.trunc((100 - closure) * inclination / 256);
    return { closure: Math.max(1, Math.min(100, closure)), angle: normalizePetzAngle(edgeAngle) || 0 };
  };
  return { left: eye("left"), right: eye("right") };
}

const circleRows = new Map();

export function nativeCircleRows(size) {
  if (!Number.isInteger(size) || size < 1 || size > 127) {
    throw new Error("Native eye circle size must be an integer from 1 through 127.");
  }
  if (!circleRows.has(size)) {
    const radius = size / 2;
    const integral = x => .5 * (x * Math.sqrt(radius * radius - x * x) + radius * radius * Math.asin(x / radius));
    const rows = [];
    for (let row = 1; row <= Math.trunc((size + 1) / 2); row++) {
      const height = radius - row;
      const root = -Math.sqrt(radius * radius - height * height);
      let offset = Math.floor(radius + root);
      if (height >= 0) {
        let area = integral(offset + 1 - radius) - integral(root) - height;
        while (area < .5) {
          offset++;
          area = integral(offset + 1 - radius) - integral(offset - radius) - height;
        }
      }
      rows.push(Object.freeze({ start: offset, end: size - offset }));
    }
    while (rows.length < size) rows.push(rows[size - rows.length - 1]);
    circleRows.set(size, Object.freeze(rows));
  }
  return circleRows.get(size);
}

export function eyelidRows(radius, pose) {
  if (!Number.isInteger(radius) || radius < 1 || radius > 64 ||
      !pose || !Number.isInteger(pose.closure) || pose.closure < 0 || pose.closure > 100 ||
      (pose.closure === 0 ? pose.angle !== null :
        !Number.isInteger(pose.angle) || pose.angle < -128 || pose.angle > 128)) {
    throw new Error("Eyelid coverage requires radius 1..64 and a valid adjusted eyelid pose.");
  }
  const size = radius * 2 - 1;
  const circle = nativeCircleRows(size);
  const height = Math.trunc(radius * 2 * pose.closure / 100) - 1;
  const rotation = pose.angle === null ? 0 : normalizePetzAngle(128 - pose.angle);
  const magnitude = Math.abs(rotation);
  let slope = 0, intersection = 0;
  if (height >= 1 && height < size && magnitude >= 3 && magnitude <= 125) {
    const radians = normalizePetzAngle(rotation + 64) * Math.PI / 128;
    slope = -Math.tan(radians);
    const center = size / 2, distance = center - height;
    intersection = center - Math.cos(radians) * distance + (Math.sin(radians) * distance - center) * slope;
  }
  const rows = new Array(size);
  // Native DIB rows advance bottom-up; the returned rows use browser top-down Y.
  for (let row = 0; row < size; row++) {
    const span = circle[row];
    let start = span.start, end = span.end;
    if (height < 1) {
      end = start;
    } else if (height >= size || magnitude < 3) {
      if (row >= height) end = start;
    } else if (magnitude > 125) {
      if (row < size - height) end = start;
    } else {
      const cutoff = round(intersection);
      if (rotation > 0) start = Math.max(start, Math.min(end, cutoff));
      else end = Math.min(end, Math.max(start, cutoff));
      intersection += slope;
    }
    rows[size - row - 1] = { start, end };
  }
  return rows;
}

export function irisAimTrace(initial, target, frames) {
  if (!Number.isInteger(frames) || frames < 1 || frames > 256) {
    throw new Error("Iris aiming requires 1..256 frames.");
  }
  for (const state of [initial, target]) {
    irisGazeOffset([0, 0], { mode: 1, x: state?.x, y: state?.y });
  }
  let channels = ["x", "y"].map(key => ({ value: initial[key], velocity: 0, target: target[key],
    rate: 10, acceleration: 10, damping: .9, braking: 0 }));
  return Array.from({ length: frames }, () => {
    channels = channels.map(channel => ({ ...channel, ...advanceAim(channel) }));
    const gaze = { mode: 1, x: channels[0].value, y: channels[1].value };
    irisGazeOffset([0, 0], gaze);
    return gaze;
  });
}

export function irisGazeOffset(offset, gaze = null) {
  const signed = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if (!Array.isArray(offset) || offset.length !== 2 || ![0, 1].every(i => signed(offset[i]))) {
    throw new Error("Animated iris offsets require two signed 32-bit coordinates.");
  }
  if (gaze === null) return [...offset];
  if (!gaze || ![0, 1, 2].includes(gaze.mode) ||
      (gaze.mode === 1 && !["x", "y"].every(key => Number.isInteger(gaze[key]) && Math.abs(gaze[key]) <= 32767))) {
    throw new Error("Iris gaze requires mode 0, 1 or 2, with mode-1 integer offsets from -32767 through 32767.");
  }
  if (gaze.mode === 2) return [0, 0];
  if (gaze.mode === 1) return [(offset[0] + gaze.x) | 0, (offset[1] + gaze.y) | 0];
  return [...offset];
}

export function irisPosition(radius, offset, pose) {
  eyelidRows(radius, pose);
  if (!Array.isArray(offset) || offset.length !== 2 ||
      ![0, 1].every(i => Number.isInteger(offset[i]) && Math.abs(offset[i]) <= 32767) ||
      offset[0] * offset[0] + offset[1] * offset[1] > 0x7fffffff) {
    throw new Error("Iris offset requires two signed-short coordinates without squared-distance overflow.");
  }
  let [x, y] = offset;
  const distance = Math.hypot(x, y);
  if (distance > radius) {
    x = Math.trunc(x * radius / distance) || 0;
    y = Math.trunc(y * radius / distance) || 0;
  }
  if (pose.angle !== null) {
    const radians = pose.angle * Math.PI / 128;
    const sine = Math.sin(radians), negativeCosine = -Math.cos(radians);
    const separation = -(Math.trunc(radius * 2 * pose.closure / 100) - radius + x * sine + y * negativeCosine);
    if (separation < 0) {
      x += round(separation * sine);
      y += round(separation * negativeCosine);
    }
  }
  return [x, y];
}

export function rasterEye({ radius, irisRadius, offset, pose, eyeColor, irisColor, lidColor }) {
  const lids = eyelidRows(radius, pose);
  if (!Number.isInteger(irisRadius) || irisRadius < 0 || irisRadius > 64) {
    throw new Error("Native iris radius must be an integer from 0 through 64.");
  }
  const colors = [eyeColor, irisColor, lidColor].map(color => {
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) {
      throw new Error("Eye colors must be six-digit hexadecimal RGB values.");
    }
    return [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16));
  });
  const [dx, dy] = irisPosition(radius, offset, pose);
  const width = radius * 2, size = width - 1;
  const circle = nativeCircleRows(size);
  const iris = irisRadius ? nativeCircleRows(irisRadius * 2 - 1) : [];
  const irisX = radius + dx - irisRadius, irisY = radius + dy - irisRadius;
  const data = new Uint8ClampedArray(width * width * 4);
  for (let y = 0; y < size; y++) {
    const pupil = iris[y - irisY];
    for (let x = circle[y].start; x < circle[y].end; x++) {
      const color = x >= lids[y].start && x < lids[y].end ? colors[2] :
        pupil && x >= pupil.start + irisX && x < pupil.end + irisX ? colors[1] : colors[0];
      const to = (y * width + x) * 4;
      data.set(color, to);
      data[to + 3] = 255;
    }
  }
  return { width, height: width, data, irisOffset: [dx, dy] };
}
