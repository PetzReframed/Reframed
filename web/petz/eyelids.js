import { advanceAim, normalizePetzAngle } from "./motion.js";
import { rotationBasis } from "../shared/texture-orientation.js";
import { randomSample } from "./goal-selection.js";
import { nativeCircleRows as surfaceCircleRows, NativeFuzzLookup, nativeBallSize, nativeBallMaterial, rasterNativeBall,
  rasterNativeClippedCircle, validateClippedMaterial, rgbColor } from "../shared/ball-surface.js";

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

const signed32 = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const point2 = (point, low, high) => point && ["x", "y"].every(key =>
  Number.isInteger(point[key]) && point[key] >= low && point[key] <= high);

export function nativeBallScreenPoint(ball, frameOrigin, drawOrigin) {
  if (!point2(ball, -32768, 32767) || !point2(frameOrigin, -32768, 32767) ||
      !point2(drawOrigin, -0x80000000, 0x7fffffff)) {
    throw new Error("Native ball screen points require signed-short ball/frame coordinates and a signed 32-bit draw origin.");
  }
  return { x: (ball.x - frameOrigin.x + drawOrigin.x) | 0,
    y: (ball.y - frameOrigin.y + drawOrigin.y) | 0 };
}

function screenTargetDelta(target, context) {
  if (!point2(target, -0x80000000, 0x7fffffff) ||
      !point2(context?.neck, -0x80000000, 0x7fffffff) || typeof context.reverse !== "boolean") {
    throw new Error("Screen targets require signed 32-bit target/neck points and an explicit reverse flag.");
  }
  const x = (context.neck.x - target.x) | 0, y = (context.neck.y - target.y) | 0;
  // Bound the research domain before x87 float conversion or distance arithmetic.
  if (Math.abs(x) > 65535 || Math.abs(y) > 65535) {
    throw new Error("Screen target deltas beyond -65535..65535 are not reconstructed.");
  }
  return context.reverse ? { x: -x, y: -y } : { x, y };
}

function irisTarget(delta) {
  return { mode: 1, x: Math.trunc(delta.x / -10) || 0, y: Math.trunc(delta.y / -10) || 0 };
}

export function irisTargetFromScreen(target, context) {
  if (target === null) return { mode: 1, x: 0, y: 0 };
  return irisTarget(screenTargetDelta(target, context));
}

export function headTargetFromScreen(target, context) {
  if (target === null) return { head: { yaw: 0, pitch: 0 }, iris: { mode: 1, x: 0, y: 0 } };
  const delta = screenTargetDelta(target, context);
  const { distanceDivisor, bodyAlignment, trackingMode, facing, yawLimits } = context;
  if (!signed32(distanceDivisor) || !Number.isInteger(bodyAlignment) || Math.abs(bodyAlignment) > 128 ||
      !signed32(trackingMode) || !signed32(facing) || !yawLimits ||
      !signed32(yawLimits.min) || !signed32(yawLimits.max) || yawLimits.min > yawLimits.max) {
    throw new Error("Head targets require a signed divisor/mode/facing, alignment from -128..128 and ordered signed yaw limits.");
  }
  let yaw = 0, pitch = 0;
  if (delta.x !== 0 || delta.y !== 0) {
    if (distanceDivisor === 0) throw new Error("Noncoincident head targets require a nonzero distance divisor.");
    const distance = Math.trunc(Math.sqrt(delta.x * delta.x + delta.y * delta.y));
    const magnitude = Math.max(-64, Math.min(64, Math.trunc(distance / distanceDivisor) * 6));
    const direction = Math.atan2(delta.y, delta.x);
    yaw = Math.trunc(Math.cos(direction) * magnitude) || 0;
    pitch = Math.trunc(Math.sin(direction) * magnitude) || 0;
    if (trackingMode === 1) {
      yaw = facing < 0 || (facing === 0 && Math.abs(bodyAlignment) > 64) ?
        normalizePetzAngle(128 - bodyAlignment - yaw) : normalizePetzAngle(yaw - bodyAlignment);
    } else {
      yaw -= bodyAlignment;
    }
  }
  if (trackingMode === 0) {
    const { min, max } = yawLimits;
    if (yaw > max && yaw > 130 && normalizePetzAngle((max - bodyAlignment) | 0) < -64) {
      yaw = max;
    } else if (yaw < max && yaw < -130 && normalizePetzAngle((min - bodyAlignment) | 0) > 64) {
      // The native negative-seam branch compares yaw to max, not min.
      yaw = min;
    }
  }
  return { head: { yaw: normalizePetzAngle(yaw), pitch }, iris: irisTarget(delta) };
}

export function refreshTrackedLookTargets(previous, input) {
  if (!previous?.head || !["yaw", "pitch"].every(key => Number.isInteger(previous.head[key]) &&
      Math.abs(previous.head[key]) <= 128) || !previous.iris || ![0, 1, 2].includes(previous.iris.mode) ||
      !point2(previous.iris, -32767, 32767) || !input || !Object.hasOwn(input, "tracked")) {
    throw new Error("Tracked look refresh requires explicit head/iris targets and a tracked snapshot or null.");
  }
  const retained = { head: { ...previous.head }, iris: { ...previous.iris } };
  // An absent tracked sprite skips the setters; it is not a null-target reset.
  if (input.tracked === null) return { targets: retained, refreshed: "none", neck: null, target: null, facing: null };
  if (!point2(input.tracked?.holdPoint, -0x80000000, 0x7fffffff) || typeof input.eyesOnly !== "boolean") {
    throw new Error("Tracked look refresh requires a signed hold point and an explicit eyes-only flag.");
  }
  const geometry = input.geometry;
  const neck = nativeBallScreenPoint(geometry?.neckBall, geometry?.frameOrigin, geometry?.drawOrigin);
  const target = { ...input.tracked.holdPoint };
  if (input.eyesOnly) {
    const iris = irisTargetFromScreen(target, { neck, reverse: input.context?.reverse });
    return { targets: { head: retained.head, iris }, refreshed: "eyes", neck, target, facing: null };
  }
  if (!signed32(geometry.drawBottom) || !signed32(input.tracked.drawBottom)) {
    throw new Error("Head tracking requires explicit signed actor and target draw-rectangle bottoms.");
  }
  const facing = geometry.drawBottom < input.tracked.drawBottom ? 1 :
    geometry.drawBottom > input.tracked.drawBottom ? -1 : 0;
  const targets = headTargetFromScreen(target, { ...input.context, neck, facing });
  return { targets, refreshed: "head", neck, target, facing };
}

const scriptLookChannels = ["headYaw", "headPitch", "irisX", "irisY"];

function validateScriptLookState(state) {
  if (!signed32(state?.defaultDistanceDivisor) || typeof state.lookAtUserPending !== "boolean" ||
      !scriptLookChannels.every(key => state.channels?.[key] &&
        typeof state.channels[key] === "object" && !Array.isArray(state.channels[key]))) {
    throw new Error("Script look requires a signed default distance divisor, an explicit per-call look-at-user flag and four channel states.");
  }
}

export function applyScriptLookCommand(state, command, input, nextRandom) {
  if (!["lookAtRandomPt0", "lookAtUser0", "lookFoward0"].includes(command)) {
    throw new Error(`Unsupported script look command ${command}; no effects were skipped.`);
  }
  validateScriptLookState(state);
  let targets = headTargetFromScreen(null);
  if (command === "lookAtUser0") {
    if (!Number.isInteger(input?.bodyYaw) || Math.abs(input.bodyYaw) > 128) {
      throw new Error("Look at user requires the current body yaw from -128 through 128.");
    }
    targets.head.yaw = -input.bodyYaw || 0;
    targets.iris.mode = 2;
  } else if (command === "lookAtRandomPt0") {
    const rect = input?.shellRect;
    if (!rect || !["left", "top", "right", "bottom"].every(key => signed32(rect[key])) ||
        rect.right <= rect.left || rect.bottom <= rect.top ||
        rect.right - rect.left > 0x7fffffff || rect.bottom - rect.top > 0x7fffffff ||
        typeof nextRandom !== "function") {
      throw new Error("Random script look requires a nonempty signed shell rectangle with positive signed spans and a raw random provider.");
    }
    const target = {
      x: rect.left + (randomSample(nextRandom) >> 2) % (rect.right - rect.left),
      y: rect.top + (randomSample(nextRandom) >> 2) % (rect.bottom - rect.top),
    };
    const geometry = input.geometry;
    const neck = nativeBallScreenPoint(geometry?.neckBall, geometry?.frameOrigin, geometry?.drawOrigin);
    targets = headTargetFromScreen(target, { ...input.context, neck, facing: 0,
      distanceDivisor: state.defaultDistanceDivisor });
  }
  const values = [targets.head.yaw, targets.head.pitch, targets.iris.x, targets.iris.y];
  const channels = { ...state.channels };
  scriptLookChannels.forEach((key, index) => {
    channels[key] = { ...state.channels[key], mode: "aim", target: values[index] };
  });
  return { ...state, channels, distanceDivisor: state.defaultDistanceDivisor,
    gazeMode: targets.iris.mode, headMode: 0, eyesOnly: false, tracked: null,
    lookAtUserPending: state.lookAtUserPending || command === "lookAtUser0" };
}

export function retargetScriptLookAfterGlue(state, { headingDifference, bodyYaw }) {
  validateScriptLookState(state);
  if (!signed32(headingDifference)) throw new Error("Look glue retarget requires a signed heading difference.");
  if (!state.lookAtUserPending || Math.abs(headingDifference) <= 6) return state;
  if (!Number.isInteger(bodyYaw) || Math.abs(bodyYaw) > 128) {
    throw new Error("Look glue retarget requires the corrected body yaw from -128 through 128.");
  }
  // This flag belongs to the whole PopScript call, even if a later look command changed its mode.
  return { ...state, channels: { ...state.channels,
    headYaw: { ...state.channels.headYaw, mode: "aim", target: -bodyYaw || 0 } } };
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
  validateAimStates(initial, target);
  return eyeControllerTrace(initial, frames, target, blink);
}

function validateAimStates(initial, target) {
  validateState(initial);
  validateState(target);
  if (![initial, target].every(state => ["leftClosure", "rightClosure"].every(key => state[key] >= 0 && state[key] <= 100))) {
    throw new Error("Eyelid aiming requires initial and target closures from 0 through 100.");
  }
}

function validateBlinkOptions(blink) {
  if (!blink || !Number.isInteger(blink.initialCountdown) || blink.initialCountdown < 0 || blink.initialCountdown > 256) {
    throw new Error("Blink preview requires an initial countdown from 0 through 256.");
  }
  randomSample(() => blink.closeSample);
  randomSample(() => blink.reopenSample);
}

function advanceEyelidChannels(current, target, velocities) {
  for (const key of Object.keys(velocities)) {
    const rate = key.endsWith("Closure") ? 50 : 10;
    const next = advanceAim({ value: current[key], target: target[key], velocity: velocities[key],
      rate, acceleration: rate / 3, damping: .9, braking: 0 });
    current[key] = next.value;
    velocities[key] = next.velocity;
  }
  validateState(current);
}

// A normal RunUpdate slice, not a scheduler: callers supply attempts and base-script results.
export function petEyelidUpdateTrace(initial, target, updates, options) {
  validateAimStates(initial, target);
  validateBlinkOptions(options);
  const signed = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
  if (!signed(options.lastScriptFrame) || !Array.isArray(updates) || updates.length < 1 || updates.length > 256 ||
      !Array.from(updates).every(update => update && signed(update.shellFrame) &&
        Array.isArray(update.scriptResults) && update.scriptResults.length <= 32 &&
        Array.from(update.scriptResults).every(signed))) {
    throw new Error("Pet eye updates require an explicit signed last-script frame, 1..256 updates and at most 32 signed script results per update.");
  }
  const current = { ...initial };
  const velocities = { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 };
  let lastScriptFrame = options.lastScriptFrame;
  let state = { countdown: options.initialCountdown, closed: false, special: false,
    leftClosure: initial.leftClosure, rightClosure: initial.rightClosure, savedClosure: initial.leftClosure };
  const context = { shellField30: 0, asleep: false, fullness: 0, fatness: 0 };
  const snapshot = () => ({ eyes: { ...current }, velocities: { ...velocities } });
  return updates.map(({ shellFrame, scriptResults }) => {
    const blink = stepBlink({ ...state, leftClosure: current.leftClosure, rightClosure: current.rightClosure },
      context, () => state.closed ? options.reopenSample : options.closeSample,
      () => { throw new Error("The sound-free pet eye trace unexpectedly requested audio."); });
    state = blink.state;
    current.leftClosure = state.leftClosure;
    current.rightClosure = state.rightClosure;
    const afterBlink = snapshot();
    const scriptCalls = scriptResults.map(result => {
      if (lastScriptFrame === shellFrame) return { skipped: true, result: null, ...snapshot() };
      advanceEyelidChannels(current, target, velocities);
      // Bit 0 set permits another base-script call during this same shell tick.
      if ((result & 1) === 0) lastScriptFrame = shellFrame;
      return { skipped: false, result, ...snapshot() };
    });
    return { shellFrame, afterBlink, scriptCalls, ...snapshot(), lastScriptFrame,
      countdown: state.countdown, closed: state.closed, transition: blink.transition };
  });
}

function eyeControllerTrace(eyes, frames, target, blink) {
  validateState(eyes);
  if (!Number.isInteger(frames) || frames < 1 || frames > 256) {
    throw new Error("Eye controller preview requires 1..256 frames.");
  }
  if (blink !== null) {
    validateBlinkOptions(blink);
  }
  let current = { ...eyes };
  const velocities = { leftClosure: 0, rightClosure: 0, leftSlant: 0, rightSlant: 0 };
  let state = { countdown: blink?.initialCountdown ?? 0, closed: false, special: false,
    leftClosure: eyes.leftClosure, rightClosure: eyes.rightClosure, savedClosure: eyes.leftClosure };
  const context = { shellField30: 0, asleep: false, fullness: 0, fatness: 0 };
  return Array.from({ length: frames }, () => {
    if (target !== null) {
      advanceEyelidChannels(current, target, velocities);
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

export function eyelidPose(state, leftRotation, rightRotation, headRotation = null, rightHeadRotation = headRotation, actorRotation = null) {
  validateState(state);
  if (!triple(leftRotation, -128, 127) || !triple(rightRotation, -128, 127) ||
      (headRotation !== null && !triple(headRotation, -128, 128)) ||
      (rightHeadRotation !== null && !triple(rightHeadRotation, -128, 128))) {
    throw new Error("Eyelid pose requires two raw signed-byte rotation triples and optional head angles from -128 through 128.");
  }
  const left = rotationBasis(leftRotation, headRotation, actorRotation);
  const right = rotationBasis(rightRotation, rightHeadRotation, actorRotation);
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

export function nativeCircleRows(size) {
  if (!Number.isInteger(size) || size < 1 || size > 127) {
    throw new Error("Native eye circle size must be an integer from 1 through 127.");
  }
  return surfaceCircleRows(size);
}

export function eyelidRows(radius, pose) {
  if (!Number.isInteger(radius) || radius < 1 || radius > 64) {
    throw new Error("Eyelid coverage requires radius 1..64.");
  }
  return eyelidExtentRows(radius * 2, pose);
}

export function eyelidExtentRows(extent, pose) {
  if (!Number.isInteger(extent) || extent < 2 || extent > 128 ||
      !pose || !Number.isInteger(pose.closure) || pose.closure < 0 || pose.closure > 100 ||
      (pose.closure === 0 ? pose.angle !== null :
        !Number.isInteger(pose.angle) || pose.angle < -128 || pose.angle > 128)) {
    throw new Error("Eyelid coverage requires extent 2..128 and a valid adjusted eyelid pose.");
  }
  const size = extent - 1;
  const circle = nativeCircleRows(size);
  const height = Math.trunc(extent * pose.closure / 100) - 1;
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

export function rasterNativeEye({ eye, iris, offset, pose, lidColor, lookup,
  source = null, horizontal = 0, vertical = 0, parentSurface = null }) {
  const { extent, fuzz } = nativeBallSize(eye.radius, eye.fuzz, eye.outline);
  if (extent === 0 || eye.outline === -3) {
    throw new Error("Native eyes require a nonzero radius and a non-highlight parent material.");
  }
  nativeBallSize(iris.radius, iris.fuzz, iris.outline);
  validateClippedMaterial(iris);
  rgbColor(eye.color);
  nativeBallMaterial(eye.outline, eye.outlineColor);
  if (!(lookup instanceof NativeFuzzLookup)) throw new Error("Native eyes require an initialized native fuzz lookup.");
  const lid = rgbColor(lidColor), lids = eyelidExtentRows(extent, pose);
  const [dx, dy] = irisPosition(eye.radius, offset, pose);
  let result;
  if (parentSurface !== null) {
    const width = extent + 2 * Math.ceil(fuzz / 2), top = -Math.trunc(extent / 2);
    if (source !== null || horizontal !== 0 || vertical !== 0 ||
        parentSurface.width !== width || parentSurface.height !== extent ||
        parentSurface.offsetX !== top - Math.ceil(fuzz / 2) || parentSurface.offsetY !== top ||
        !(parentSurface.data instanceof Uint8ClampedArray) || parentSurface.data.length !== width * extent * 4) {
      throw new Error("Prepared eye surfaces must match the native parent and cannot be combined with coat sampling inputs.");
    }
    result = { ...parentSurface, data: parentSurface.data.slice() };
  } else {
    result = rasterNativeBall({ ...eye, lookup, source, horizontal, vertical });
  }
  if (iris.radius) {
    const geometry = { extent: iris.radius * 2, bounds: {
      left: dx - iris.radius, top: dy - iris.radius, right: dx + iris.radius, bottom: dy + iris.radius,
    } };
    // DrawEyeball supplies the iris material and parent clip, but no texture source.
    const pupil = rasterNativeClippedCircle({ parent: eye, geometry, material: iris, lookup });
    if (pupil) {
      for (let at = 0; at < result.data.length; at += 4) {
        if (pupil.data[at + 3]) result.data.set(pupil.data.subarray(at, at + 4), at);
      }
    }
  }
  const padding = -Math.trunc(extent / 2) - result.offsetX;
  for (let y = 0; y < lids.length; y++) {
    for (let x = lids[y].start; x < lids[y].end; x++) {
      const at = (y * result.width + x + padding) * 4;
      result.data.set(lid, at);
      result.data[at + 3] = 255;
    }
  }
  return result;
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
