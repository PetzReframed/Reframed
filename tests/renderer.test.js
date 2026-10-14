import { drawModel, lineVertices, prepareTraceModel, projectModel } from "/renderer.js";
import { YawMotion, advanceAim } from "/motion.js";
import { sampleTexture, texturePlacement } from "/texture-placement.js";
import { NativeFuzzLookup, NATIVE_FUZZ_SAMPLE_COUNT, nativeBallSize, rasterNativeBall } from "/ball-surface.js";
import { NativeLineFuzzLookup, nativeLineGeometry, rasterNativeLine } from "/line-surface.js";
import { nativePaintballGeometry, preparePaintballFrames } from "/paintball-geometry.js";
import { paintballClipGeometry, rasterNativePaintball, preparePaintballRendering } from "/paintball-surface.js";
import { rawOrientationTrace, rotationBasis, rotateRawPoint, rotateHeadPoint } from "/texture-orientation.js";
import { BaseTexturePreview, bodyTextureRequests, rawAttachmentModel, prepareBodyModel,
  nativeFrameBounds, nativeLookGeometry, moveNativeDrawRect, nativeBallStatesEqual,
  NativeFrameBoundsCache, moveNativeDrawRectFromStates, readNativeLookState, withNativeLookState,
  nativeFrameSelection, stepNativeSecondaryFrames, selectNativeSecondaryVariant,
  initializeNativeScriptSelector, resetNativeScriptSelectorCursor, readNativeScriptOperand,
  prepareNativeFrameSequence, prepareNativeFrameProgram, readNativeStackOperand } from "/texture-body.js";
import { eyelidExpressionTargets, eyelidPose, nativeCircleRows, eyelidRows, irisPosition, rasterEye,
  stepBlink, blinkTrace, eyelidAimTrace, petEyelidUpdateTrace, irisGazeOffset, irisAimTrace,
  nativeBallScreenPoint, irisTargetFromScreen, headTargetFromScreen, refreshTrackedLookTargets } from "/eyelids.js";

const results = [];
const neutralEyes = { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 };
const blinkState = { countdown: 0, closed: false, special: false, leftClosure: 20, rightClosure: 40, savedClosure: 0 };
const blinkContext = { shellField30: 0, asleep: false, fullness: 50, fatness: 50 };
const petEyeOptions = { initialCountdown: 0, closeSample: 0, reopenSample: 0, lastScriptFrame: -1 };
const lookContext = { neck: { x: 0, y: 0 }, reverse: false, distanceDivisor: 24,
  bodyAlignment: 0, trackingMode: 0, facing: 0, yawLimits: { min: -64, max: 64 } };
const previousLook = { head: { yaw: 12, pitch: -8 }, iris: { mode: 2, x: 7, y: -9 } };
const trackedLookInput = {
  tracked: { holdPoint: { x: 76, y: 100 }, drawBottom: 300 }, eyesOnly: false,
  geometry: { neckBall: { x: 20, y: 10 }, frameOrigin: { x: 10, y: 20 },
    drawOrigin: { x: 90, y: 110 }, drawBottom: 200 },
  context: { reverse: false, distanceDivisor: 24, bodyAlignment: 100,
    trackingMode: 1, yawLimits: { min: -64, max: 64 } },
};
test("tracked look refresh uses hold-point and pre-easing neck geometry, not rectangle center", () => {
  const refreshed = refreshTrackedLookTargets(previousLook, trackedLookInput);
  assert(JSON.stringify(refreshed.neck) === '{"x":100,"y":100}', "Neck did not use frame/draw translation");
  assert(JSON.stringify(refreshed.target) === '{"x":76,"y":100}', "Virtual hold point was replaced by a guessed center");
  assert(refreshed.refreshed === "head" && refreshed.facing === 1, "Behind relation was inverted");
  assert(refreshed.targets.head.yaw === -94 && refreshed.targets.head.pitch === 0 &&
    refreshed.targets.iris.mode === 1 && refreshed.targets.iris.x === -2 && refreshed.targets.iris.y === 0,
  "Tracked target conversion did not consume the sampled geometry");
  const override = refreshTrackedLookTargets(previousLook, { ...trackedLookInput,
    context: { ...trackedLookInput.context, neck: { x: 900, y: 900 }, facing: -1 } });
  assert(JSON.stringify(override) === JSON.stringify(refreshed), "Caller-supplied neck/facing overrode the native geometry");
});
test("tracked pet depth uses strict rectangle-bottom comparisons and equal depth selects automatic facing", () => {
  for (const [drawBottom, facing, yaw] of [[199, -1, 22], [200, 0, 22], [201, 1, -94],
    [-0x80000000, -1, 22], [0x7fffffff, 1, -94]]) {
    const result = refreshTrackedLookTargets(previousLook, { ...trackedLookInput,
      tracked: { ...trackedLookInput.tracked, drawBottom } });
    assert(result.facing === facing && result.targets.head.yaw === yaw, "Native before/behind/equal-depth choice differs");
  }
  const equal = refreshTrackedLookTargets(previousLook, { ...trackedLookInput,
    tracked: { ...trackedLookInput.tracked, drawBottom: 200 },
    context: { ...trackedLookInput.context, bodyAlignment: 64 } });
  assert(equal.facing === 0 && equal.targets.head.yaw === -58, "Equal depth bypassed the existing alignment threshold");
});
test("eyes-only tracking does not require depth or head context and preserves both head targets", () => {
  const result = refreshTrackedLookTargets(previousLook, {
    tracked: { holdPoint: { x: 450, y: -130 } }, eyesOnly: true,
    geometry: { ...trackedLookInput.geometry, drawBottom: undefined }, context: { reverse: false },
  });
  assert(result.refreshed === "eyes" && result.facing === null, "Eye-only path attempted depth comparison");
  assert(JSON.stringify(result.targets) === '{"head":{"yaw":12,"pitch":-8},"iris":{"mode":1,"x":35,"y":-23}}',
    "Eye tracking reset or refreshed head targets");
  assert(result.targets.head !== previousLook.head, "Retained head target aliases input");
});
test("missing tracked sprite retains targets rather than calling null-target setters", () => {
  const result = refreshTrackedLookTargets(previousLook, { tracked: null });
  assert(result.refreshed === "none" && result.neck === null && result.target === null && result.facing === null,
    "Absent tracking still sampled geometry");
  assert(JSON.stringify(result.targets) === JSON.stringify(previousLook), "Losing a tracked sprite reset targets or gaze mode");
  result.targets.head.yaw = 99;
  result.targets.iris.x = 99;
  assert(previousLook.head.yaw === 12 && previousLook.iris.x === 7, "No-refresh state is shared");
  assert(headTargetFromScreen(null).head.yaw === 0 && irisTargetFromScreen(null).mode === 1,
    "Explicit null-target setter behavior was changed to match the no-tracked-sprite gate");
});
test("moving actor geometry refreshes iris targets before each composed aim step without clearing velocity", () => {
  const targetXs = [], outputXs = [], velocities = [];
  let previous = previousLook, channel = { value: 0, velocity: 0 };
  for (const x of [20, 40, 60]) {
    const result = refreshTrackedLookTargets(previous, { ...trackedLookInput, eyesOnly: true,
      tracked: { holdPoint: { x: 500, y: 100 } },
      geometry: { ...trackedLookInput.geometry, neckBall: { x, y: 10 } } });
    targetXs.push(result.targets.iris.x);
    channel = advanceAim({ ...channel, target: result.targets.iris.x,
      rate: 10, acceleration: 10, damping: .9, braking: 0 });
    outputXs.push(channel.value);
    velocities.push(channel.velocity);
    previous = result.targets;
  }
  assert(JSON.stringify(targetXs) === "[40,38,36]" && JSON.stringify(outputXs) === "[10,20,36]",
    "Target refresh used stale or post-easing geometry");
  assert(JSON.stringify(velocities) === "[9,9,0]", "Refresh cleared iris velocity between updates");
  const held = refreshTrackedLookTargets(previous, { tracked: null });
  assert(held.targets.iris.x === 36, "Tracking loss invented a neutral target");
});
test("tracked refresh is isolated across head, eye-only and tracking-loss transitions", () => {
  const previous = Object.freeze({ head: Object.freeze({ ...previousLook.head }), iris: Object.freeze({ ...previousLook.iris }) });
  const input = Object.freeze({ ...trackedLookInput, tracked: Object.freeze({ ...trackedLookInput.tracked,
    holdPoint: Object.freeze({ ...trackedLookInput.tracked.holdPoint }) }) });
  const head = refreshTrackedLookTargets(previous, input);
  const eyes = refreshTrackedLookTargets(head.targets, { ...input, eyesOnly: true, context: { reverse: true } });
  const held = refreshTrackedLookTargets(eyes.targets, { tracked: null });
  assert(head.targets.head.yaw === eyes.targets.head.yaw && eyes.targets.iris.x === 2 &&
    JSON.stringify(held.targets) === JSON.stringify(eyes.targets), "Refresh transition changed unrelated state");
  const repeat = refreshTrackedLookTargets(previous, input);
  head.targets.head.yaw = 99;
  head.targets.iris.x = 99;
  head.neck.x = 99;
  head.target.x = 99;
  assert(repeat.targets.head.yaw === -94 && eyes.targets.head.yaw === -94 && repeat.neck.x === 100 &&
    input.tracked.holdPoint.x === 76, "Refresh snapshots share caller or prior result data");
});
test("tracked refresh rejects missing snapshots and invalid active inputs without guessing", () => {
  const calls = [
    ...[null, {}, { ...previousLook, head: { yaw: 129, pitch: 0 } }, { ...previousLook, iris: { mode: 3, x: 0, y: 0 } },
      { ...previousLook, iris: { mode: 1, x: 32768, y: 0 } }]
      .map(previous => () => refreshTrackedLookTargets(previous, trackedLookInput)),
    ...[null, {}, { tracked: undefined }, { tracked: {} }, { ...trackedLookInput, eyesOnly: 1 },
      { ...trackedLookInput, geometry: null }, { ...trackedLookInput, context: null },
      { ...trackedLookInput, tracked: { holdPoint: { x: NaN, y: 0 }, drawBottom: 1 } },
      { ...trackedLookInput, tracked: { holdPoint: { x: 0, y: 0 } } },
      { ...trackedLookInput, geometry: { ...trackedLookInput.geometry, drawBottom: 0x80000000 } },
      { ...trackedLookInput, geometry: { ...trackedLookInput.geometry, neckBall: { x: .5, y: 0 } } }]
      .map(input => () => refreshTrackedLookTargets(previousLook, input)),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Malformed tracked refresh produced a success-shaped snapshot");
  }
});
test("native ball screen lookup subtracts frame origin before adding draw origin", () => {
  const ball = Object.freeze({ x: 120, y: -40 }), frame = Object.freeze({ x: 20, y: -60 });
  const draw = Object.freeze({ x: 400, y: 300 });
  const neck = nativeBallScreenPoint(ball, frame, draw);
  assert(JSON.stringify(neck) === '{"x":500,"y":320}', "Native frame/draw translation differs");
  assert(JSON.stringify(irisTargetFromScreen({ x: 525, y: 285 }, { neck, reverse: false })) ===
    '{"mode":1,"x":2,"y":-3}', "Target conversion used model zero rather than the translated neck");
  assert(JSON.stringify(nativeBallScreenPoint({ x: 1, y: -1 }, { x: 0, y: 0 },
    { x: 0x7fffffff, y: -0x80000000 })) === '{"x":-2147483648,"y":2147483647}', "Native screen addition did not wrap");
  assert(ball.x === 120 && frame.y === -60 && draw.x === 400, "Screen lookup mutated input geometry");
});
test("iris screen targets divide neck-minus-target by negative ten with truncation", () => {
  for (const [delta, expected] of [[-11, 1], [-10, 1], [-9, 0], [0, 0], [9, 0], [10, -1], [11, -1],
    [-65535, 6553], [65535, -6553]]) {
    for (const reverse of [false, true]) {
      const result = irisTargetFromScreen({ x: -delta, y: delta }, { ...lookContext, reverse });
      const x = reverse ? -expected : expected;
      assert(result.mode === 1 && result.x === x && result.y === -x, "Iris truncation, sign or reversal differs");
      assert(!Object.is(result.x, -0) && !Object.is(result.y, -0), "Native integer zero retained a JS sign");
    }
  }
  const wrapped = irisTargetFromScreen({ x: 0x7fffffff, y: -0x80000000 },
    { neck: { x: -0x80000000, y: 0x7fffffff }, reverse: false });
  assert(wrapped.x === 0 && wrapped.y === 0, "Native delta subtraction did not wrap before range validation");
});
test("null targets zero only the requested channels without requiring projected geometry", () => {
  assert(JSON.stringify(irisTargetFromScreen(null)) === '{"mode":1,"x":0,"y":0}', "Null eye target differs");
  assert(JSON.stringify(headTargetFromScreen(null)) ===
    '{"head":{"yaw":0,"pitch":0},"iris":{"mode":1,"x":0,"y":0}}', "Null head target changed roll or omitted iris targets");
  const coincident = headTargetFromScreen({ x: 0, y: 0 },
    { ...lookContext, distanceDivisor: 0, bodyAlignment: 100, trackingMode: 1, facing: -1 });
  assert(coincident.head.yaw === 0 && coincident.head.pitch === 0, "Coincident target subtracted alignment or divided by zero");
  const near = headTargetFromScreen({ x: -1, y: 0 }, { ...lookContext, bodyAlignment: 30 });
  assert(near.head.yaw === -30, "Noncoincident zero-magnitude target incorrectly used the coincident branch");
});
test("head target radial magnitude divides before multiplying and clamps at 64", () => {
  for (const [distance, yaw] of [[23, 0], [24, 6], [25, 6], [47, 6], [48, 12], [263, 60], [264, 64], [65535, 64]]) {
    const target = headTargetFromScreen({ x: -distance, y: 0 }, lookContext);
    assert(target.head.yaw === yaw && target.head.pitch === 0, "Distance quantization or magnitude cap differs");
    assert(JSON.stringify(target.iris) === JSON.stringify(irisTargetFromScreen({ x: -distance, y: 0 }, lookContext)),
      "Head target uses different iris conversion within the supported domain");
  }
  const negative = headTargetFromScreen({ x: -48, y: 0 }, { ...lookContext, distanceDivisor: -24 });
  assert(negative.head.yaw === -12 && negative.iris.x === -4, "Signed divisor changed iris targets or lost signed magnitude");
  assert(headTargetFromScreen({ x: -65535, y: 0 }, { ...lookContext, distanceDivisor: -1 }).head.yaw === -64,
    "Negative radial magnitude was not capped");
});
test("head target quadrants, reversal and vertical direction use the native neck delta", () => {
  for (const [x, y, yaw, pitch] of [
    [24, 0, 6, 0], [-24, 0, -6, 0], [0, 24, 0, 6], [0, -24, 0, -6],
    [71, 71, 16, 16], [-71, 71, -16, 16], [-71, -71, -16, -16], [71, -71, 16, -16],
    [300, 400, 38, 51], [-300, 400, -38, 51],
  ]) {
    const target = { x: -x, y: -y };
    const result = headTargetFromScreen(target, lookContext);
    assert(result.head.yaw === yaw && result.head.pitch === pitch, "Head target quadrant or truncation differs");
    const reversed = headTargetFromScreen(target, { ...lookContext, reverse: true });
    assert(reversed.head.yaw === -yaw && reversed.head.pitch === -pitch, "Reverse flag failed to negate both target axes");
  }
});
test("tracking mode one honors explicit facing and the strict absolute-alignment threshold", () => {
  for (const [bodyAlignment, facing, expected] of [
    [100, 1, -36], [100, -1, -36], [64, 0, 0], [65, 0, -1], [-64, 0, 128], [-65, 0, -127],
  ]) {
    const result = headTargetFromScreen({ x: -264, y: 0 }, { ...lookContext, trackingMode: 1, bodyAlignment, facing });
    assert(result.head.yaw === expected, "Tracking facing/64-unit threshold differs");
  }
  for (const [facing, expected] of [[1, -94], [-1, 22], [0, 22]]) {
    assert(headTargetFromScreen({ x: -24, y: 0 },
      { ...lookContext, trackingMode: 1, bodyAlignment: 100, facing }).head.yaw === expected,
    "Explicit facing did not override the automatic choice");
  }
});
test("mode-zero yaw seam correction preserves strict 130 and 64 comparisons rather than clamping", () => {
  for (const [x, bodyAlignment, expected] of [
    [-264, -66, -126], [-264, -67, 64], [264, 66, 126], [264, 67, -64],
    [-264, -128, -64], [264, 128, 64],
  ]) {
    assert(headTargetFromScreen({ x, y: 0 }, { ...lookContext, bodyAlignment }).head.yaw === expected,
      "Yaw seam correction threshold differs");
  }
  const atSeam = { ...lookContext, bodyAlignment: 100 };
  assert(headTargetFromScreen({ x: 264, y: 0 }, atSeam).head.yaw === -64, "Mode zero missed its lower seam correction");
  for (const trackingMode of [1, 2, -1]) {
    const result = headTargetFromScreen({ x: 264, y: 0 }, { ...atSeam, trackingMode, facing: 1 });
    assert(result.head.yaw === 92, "Nonzero mode incorrectly used mode-zero bounds");
  }
  const unusual = headTargetFromScreen({ x: 264, y: 0 },
    { ...atSeam, yawLimits: { min: -300, max: 64 } });
  assert(unusual.head.yaw === -44, "Native negative seam branch was replaced with an ordinary lower-bound clamp");
});
test("screen target helpers compose with iris aiming and do not mutate or alias explicit inputs", () => {
  const context = Object.freeze({ ...lookContext, neck: Object.freeze({ x: 100, y: 100 }),
    yawLimits: Object.freeze({ min: -64, max: 64 }) });
  const point = Object.freeze({ x: 450, y: -130 });
  const targets = headTargetFromScreen(point, context);
  assert(targets.iris.x === 35 && targets.iris.y === -23, "Screen target units differ from iris aim units");
  assert(JSON.stringify(irisAimTrace({ x: 0, y: 0 }, targets.iris, 3).map(({ x, y }) => [x, y])) ===
    "[[10,-10],[20,-23],[35,-23]]", "Converted target does not compose with the existing iris solver");
  const again = headTargetFromScreen(point, context);
  targets.head.yaw = 99;
  targets.iris.x = 99;
  assert(again.iris.x === 35 && context.neck.x === 100 && point.x === 450, "Targets share caller or prior result state");
});
test("screen target helpers reject malformed geometry and unsupported numerical domains", () => {
  const point = { x: 1, y: 0 };
  const calls = [
    () => nativeBallScreenPoint({ x: 32768, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }),
    () => nativeBallScreenPoint({ x: 0, y: 0 }, null, { x: 0, y: 0 }),
    () => nativeBallScreenPoint({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0x80000000, y: 0 }),
    ...[undefined, {}, { x: NaN, y: 0 }, { x: .5, y: 0 }, { x: 0x80000000, y: 0 },
      { x: 65536, y: 0 }, { x: 0, y: -65536 }].flatMap(target => [
      () => irisTargetFromScreen(target, lookContext), () => headTargetFromScreen(target, lookContext)]),
    ...[null, {}, { neck: point, reverse: 0 }, { ...lookContext, neck: { x: Infinity, y: 0 } }]
      .flatMap(context => [() => irisTargetFromScreen(point, context), () => headTargetFromScreen(point, context)]),
    ...[{ distanceDivisor: 0 }, { distanceDivisor: .5 }, { bodyAlignment: 129 }, { trackingMode: "1" },
      { facing: NaN }, { yawLimits: null }, { yawLimits: { min: 10, max: -10 } },
      { yawLimits: { min: -0x80000001, max: 0 } }].map(invalid =>
      () => headTargetFromScreen(point, { ...lookContext, ...invalid })),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Invalid screen target input received invented output");
  }
});
test("normal pet update slice blinks before state-script eyelid easing", () => {
  const updates = Array.from({ length: 7 }, (_, shellFrame) => ({ shellFrame, scriptResults: [0] }));
  const trace = petEyelidUpdateTrace(neutralEyes, neutralEyes, updates, petEyeOptions);
  assert(JSON.stringify(trace.map(frame => frame.eyes.leftClosure)) === "[83,51,39,20,20,20,20]",
    "Native blink-before-state-script feedback or retained velocity differs");
  assert(JSON.stringify(trace.map(frame => frame.afterBlink.eyes.leftClosure)) === "[100,83,51,20,20,20,20]",
    "Blink snapshot ran after the Fudgers");
  assert(JSON.stringify(trace.map(frame => frame.countdown)) === "[2,1,0,30,29,28,27]", "Blink call count differs");
  assert(Math.abs(trace[0].velocities.leftClosure + 15) < 1e-10 &&
    Math.abs(trace[1].velocities.leftClosure + 28.5) < 1e-10,
    "Script calls lost closure velocity");
  assert(trace[3].transition === "opened" && trace[3].velocities.leftClosure === 0,
    "Reopen feedback did not reach the aim solver");
  const explicit = eyelidAimTrace(neutralEyes, neutralEyes, 7, petEyeOptions);
  assert(explicit[0].eyes.leftClosure === 100 && explicit[1].eyes.leftClosure === 83,
    "Existing explicit aim-before-blink experiment changed");
});
test("same-tick script gate neither advances channels nor suppresses a separate blink call", () => {
  const trace = petEyelidUpdateTrace(neutralEyes, neutralEyes, [
    { shellFrame: 10, scriptResults: [0, 1] },
    { shellFrame: 10, scriptResults: [0] },
    { shellFrame: 11, scriptResults: [0] },
  ], petEyeOptions);
  assert(trace[0].scriptCalls[0].result === 0 && trace[0].scriptCalls[1].result === null &&
    trace[0].scriptCalls[1].skipped && trace[1].scriptCalls[0].skipped, "Stamp did not guard repeated attempts");
  assert(trace[0].lastScriptFrame === 10 && trace[1].lastScriptFrame === 10 && trace[2].lastScriptFrame === 11,
    "Wrong stamp retained");
  assert(trace[0].eyes.leftClosure === 83 && trace[1].eyes.leftClosure === 83 && trace[2].eyes.leftClosure === 51,
    "Skipped script advanced or reset the Fudgers");
  assert(trace[1].countdown === 1 && trace[2].countdown === 0, "Script gate incorrectly gated blinking");
  const held = petEyelidUpdateTrace(neutralEyes, neutralEyes, [{ shellFrame: 10, scriptResults: [0] }],
    { ...petEyeOptions, lastScriptFrame: 10 });
  assert(held[0].eyes.leftClosure === 100 && held[0].velocities.leftClosure === 0,
    "Explicit initial same-tick stamp was ignored");
});
test("completion bit allows repeated script updates before a non-completion stamps the tick", () => {
  const trace = petEyelidUpdateTrace(neutralEyes, neutralEyes, [
    { shellFrame: 7, scriptResults: [1, 3, 2, 0] },
    { shellFrame: 8, scriptResults: [] },
  ], petEyeOptions);
  assert(JSON.stringify(trace[0].scriptCalls.map(call => call.eyes.leftClosure)) === "[83,51,39,39]",
    "Multiple base-script calls were collapsed to one rendered-frame step");
  assert(JSON.stringify(trace[0].scriptCalls.map(call => call.skipped)) === "[false,false,false,true]",
    "Gate used whole-result truthiness rather than bit zero");
  assert(trace[0].lastScriptFrame === 7 && trace[1].lastScriptFrame === 7 &&
    trace[1].eyes.leftClosure === 39 && trace[1].countdown === 1, "No-script update invented an aim step or stamp");
  const completed = petEyelidUpdateTrace(neutralEyes, neutralEyes,
    [{ shellFrame: 7, scriptResults: [1, -1] }], petEyeOptions);
  assert(completed[0].lastScriptFrame === -1, "Completion-only calls wrote a stamp");
});
test("normal eye slice preserves asymmetry until blink and copies every exposed snapshot", () => {
  const eyes = Object.freeze({ ...neutralEyes, rightClosure: 40 });
  const updates = Object.freeze([
    Object.freeze({ shellFrame: 0x7fffffff, scriptResults: Object.freeze([0]) }),
    Object.freeze({ shellFrame: -0x80000000, scriptResults: Object.freeze([0]) }),
  ]);
  const options = Object.freeze({ ...petEyeOptions, initialCountdown: 1 });
  const trace = petEyelidUpdateTrace(eyes, eyes, updates, options);
  assert(trace[0].eyes.rightClosure === 40 && trace[1].afterBlink.eyes.rightClosure === 100 &&
    !trace[1].scriptCalls[0].skipped, "Asymmetry or signed tick rollover changed");
  assert(JSON.stringify(trace) === JSON.stringify(petEyelidUpdateTrace(eyes, eyes, updates, options)),
    "Trace depends on previous calls");
  trace[0].afterBlink.eyes.leftClosure = 91;
  trace[0].scriptCalls[0].eyes.leftClosure = 92;
  trace[0].scriptCalls[0].velocities.leftClosure = 93;
  trace[0].eyes.leftClosure = 94;
  assert(eyes.leftClosure === 20 && trace[1].eyes.leftClosure === 83 && trace[0].velocities.leftClosure === 0,
    "Snapshots alias inputs, one another or subsequent updates");
});
test("normal eye slice rejects malformed, sparse and over-budget scheduling inputs", () => {
  const update = { shellFrame: 0, scriptResults: [0] };
  for (const [initial, target, updates, options] of [
    [null, neutralEyes, [update], petEyeOptions],
    [neutralEyes, { ...neutralEyes, leftClosure: 101 }, [update], petEyeOptions],
    [neutralEyes, neutralEyes, [], petEyeOptions],
    [neutralEyes, neutralEyes, new Array(1), petEyeOptions],
    [neutralEyes, neutralEyes, Array(257).fill(update), petEyeOptions],
    [neutralEyes, neutralEyes, [{ shellFrame: 0, scriptResults: new Array(1) }], petEyeOptions],
    [neutralEyes, neutralEyes, [{ shellFrame: 0, scriptResults: Array(33).fill(0) }], petEyeOptions],
    ...[null, {}, { shellFrame: 0 }, { shellFrame: 0.5, scriptResults: [] },
      { shellFrame: 0x80000000, scriptResults: [] }, { shellFrame: 0, scriptResults: [NaN] },
      { shellFrame: 0, scriptResults: [0x80000000] }].map(bad => [neutralEyes, neutralEyes, [bad], petEyeOptions]),
    ...[null, {}, { ...petEyeOptions, lastScriptFrame: undefined }, { ...petEyeOptions, closeSample: 32768 },
      { ...petEyeOptions, reopenSample: -1 }, { ...petEyeOptions, initialCountdown: 257 }]
      .map(bad => [neutralEyes, neutralEyes, [update], bad]),
  ]) {
    let rejected = false;
    try { petEyelidUpdateTrace(initial, target, updates, options); } catch { rejected = true; }
    assert(rejected, "Malformed pet eye schedule was accepted");
  }
  const boundary = petEyelidUpdateTrace(neutralEyes, neutralEyes,
    Array.from({ length: 256 }, (_, shellFrame) => ({ shellFrame, scriptResults: Array(32).fill(1) })), petEyeOptions);
  assert(boundary.length === 256 && boundary.every(frame => frame.scriptCalls.length === 32),
    "Valid research budget boundary rejected");
});
test("native iris aim retains velocity and captures targets using eye-specific defaults", () => {
  const trace = irisAimTrace({x:0,y:0}, {x:35,y:-23}, 5);
  assert(JSON.stringify(trace.map(({x,y}) => [x,y])) === "[[10,-10],[20,-23],[35,-23],[35,-23],[35,-23]]",
    "Eye rate, acceleration, retained damping or capture differs");
  assert(trace.every(frame => frame.mode === 1), "Iris aiming lost the offset mode");
  const mirrored = irisAimTrace({x:0,y:0}, {x:-35,y:23}, 5);
  assert(mirrored.every((frame,i) => frame.x === -trace[i].x && frame.y === -trace[i].y), "Signed iris aiming differs");
  const linear = irisAimTrace({x:200,y:-200}, {x:235,y:-223}, 3);
  assert(linear[2].x === 235 && linear[2].y === -223, "Eye channels were angle-normalized");
  const distant = irisAimTrace({x:0,y:0}, {x:32767,y:-32767}, 256);
  assert(distant[255].x === 2560 && distant[255].y === -2560, "Long iris target was clamped or snapped");
});
test("iris aim captures explicit initial state without mutating inputs or sharing frames", () => {
  const initial = Object.freeze({x:12,y:-4}), target = Object.freeze({x:12,y:-4});
  const trace = irisAimTrace(initial, target, 2);
  assert(JSON.stringify(trace) === JSON.stringify(irisAimTrace(initial,target,2)), "Iris aim depends on previous calls");
  trace[0].x = 90;
  assert(trace[1].x === 12 && initial.x === 12, "Iris frames share state");
  assert(irisAimTrace({x:32767,y:-32767},{x:32767,y:-32767},1)[0].x === 32767, "Valid boundary rejected");
});
test("iris aiming rejects malformed coordinates and frame counts", () => {
  for (const [initial,target,frames] of [
    [null,{x:0,y:0},1], [{x:0,y:0},null,1], [{x:0,y:0},{x:32768,y:0},1],
    [{x:0,y:0},{x:0,y:-32768},1], [{x:1.5,y:0},{x:0,y:0},1],
    [{x:0,y:NaN},{x:0,y:0},1], [{x:0,y:0},{x:0},1],
    [{x:0,y:0},{x:0,y:0},0], [{x:0,y:0},{x:0,y:0},257],
    [{x:0,y:0},{x:0,y:0},1.5],
  ]) {
    let rejected = false;
    try { irisAimTrace(initial,target,frames); } catch { rejected = true; }
    assert(rejected, "Invalid iris aim was accepted");
  }
});
test("native gaze modes preserve animation, add offsets before clamping, or center the iris", () => {
  const offset = Object.freeze([30, -40]);
  assert(JSON.stringify(irisGazeOffset(offset)) === "[30,-40]", "Default gaze changed animation");
  assert(JSON.stringify(irisGazeOffset(offset, { mode: 0 })) === "[30,-40]", "Mode zero changed animation");
  assert(JSON.stringify(irisGazeOffset(offset, { mode: 1, x: -30, y: 40 })) === "[0,0]", "Offsets did not cancel before clamping");
  assert(JSON.stringify(irisGazeOffset(offset, { mode: 2 })) === "[0,0]", "Mode two did not discard the animated offset");
  const open = { closure: 0, angle: null };
  assert(JSON.stringify(irisPosition(10, irisGazeOffset(offset, { mode: 1, x: -30, y: 40 }), open)) === "[0,0]",
    "Gaze offsets were applied after radial clamping");
  assert(JSON.stringify(irisPosition(5, irisGazeOffset([3,4], { mode: 1, x: 3, y: 4 }), open)) === "[3,4]",
    "Combined offset did not clamp to the eye radius");
  assert(JSON.stringify(irisGazeOffset([0x7fffffff, -0x80000000], { mode: 1, x: 1, y: -1 })) ===
    "[-2147483648,2147483647]", "Native signed addition differs");
  assert(irisGazeOffset(offset) !== offset && offset[0] === 30, "Gaze reused or mutated its input");
});
test("centered iris still follows closing lids and excessive combined offsets fail explicitly", () => {
  const centered = irisGazeOffset([23, -17], { mode: 2 });
  assert(JSON.stringify(irisPosition(10, centered, { closure: 80, angle: 0 })) === "[0,6]",
    "Center mode incorrectly bypassed closing-lid displacement");
  let rejected = false;
  try { irisPosition(10, irisGazeOffset([32767,0], { mode: 1, x: 1, y: 0 }), { closure: 0, angle: null }); }
  catch (error) { rejected = /Iris offset/.test(error.message); }
  assert(rejected, "Unsupported combined offset was silently accepted");
});
test("gaze validation rejects malformed modes, coordinates and sparse animation offsets", () => {
  for (const [offset, gaze] of [
    [[0,0], {mode:3}], [[0,0], {mode:"1",x:0,y:0}], [[0,0], {}],
    [[0,0], {mode:1,x:1.5,y:0}], [[0,0], {mode:1,x:32768,y:0}],
    [[0,0], {mode:1,x:0,y:NaN}], [[0,0], {mode:1}],
    [[0], null], [new Array(2), {mode:2}], [[Infinity,0], {mode:2}],
  ]) {
    let rejected = false;
    try { irisGazeOffset(offset, gaze); } catch { rejected = true; }
    assert(rejected, "Malformed native gaze input was accepted");
  }
});
test("linear eyelid aim preserves native closure rates and slower slant overshoot", () => {
  const closed = eyelidAimTrace(neutralEyes, eyelidExpressionTargets(neutralEyes, "closed"), 6);
  assert(JSON.stringify(closed.map(frame => frame.eyes.leftClosure)) === "[37,69,81,100,100,100]", "Closure acceleration/capture differs");
  assert(closed.every(frame => frame.eyes.leftSlant === 10 && frame.countdown === null && !frame.closed), "Aim-only trace enabled blinking or changed held slants");
  const sad = eyelidAimTrace(neutralEyes, eyelidExpressionTargets(neutralEyes, "sad"), 12);
  assert(sad.every(frame => frame.eyes.leftClosure === 30 && frame.eyes.rightClosure === 30), "Nearby closure target failed native capture");
  assert(JSON.stringify(sad.map(frame => frame.eyes.leftSlant)) === "[13,19,28,33,41,45,45,42,40,40,40,40]", "Slant acceleration, overshoot or damping differs");
  assert(sad.every(frame => frame.eyes.leftSlant === frame.eyes.rightSlant), "Equal channels diverged");
  const wide = eyelidAimTrace(neutralEyes, eyelidExpressionTargets(neutralEyes, "wide"), 3);
  assert(JSON.stringify(wide.map(frame => frame.eyes.leftClosure)) === "[3,0,0]", "Opening motion differs");
});
test("linear aim kernel does not normalize values and preserves half-away rounding and work failures", () => {
  const settings = { rate: 50, acceleration: 50 / 3, damping: .9, braking: 0, velocity: 0 };
  assert(advanceAim({ ...settings, value: 200, target: 300 }).value === 217, "Linear value was angle-normalized");
  assert(advanceAim({ ...settings, value: -200, target: -300 }).value === -217, "Negative linear value differs");
  for (const sign of [-1, 1]) {
    const next = advanceAim({ ...settings, value: 0, target: sign * 20, rate: 2.5, acceleration: 2.5 });
    assert(next.value === sign * 3 && next.velocity === sign * 2.25, "Signed half rounding or damping differs");
  }
  const input = Object.freeze({ ...settings, value: 20, target: 100, velocity: 15 });
  const failure = new Error("Aim work exhausted");
  let caught;
  try { advanceAim(input, 80, () => { throw failure; }); } catch (error) { caught = error; }
  assert(caught === failure && input.velocity === 15, "Shared aim solver swallowed failure or mutated state");
});
test("explicit eyelid-before-blink ordering feeds closure back while preserving channel velocity", () => {
  const options = { initialCountdown: 4, closeSample: 0, reopenSample: 0 };
  const trace = eyelidAimTrace(neutralEyes, neutralEyes, 10, options);
  assert(JSON.stringify(trace.map(frame => frame.eyes.leftClosure)) === "[20,20,20,20,100,83,51,20,20,20]", "Blink was incorrectly held at 100 or Fudgers ran after it");
  assert(trace[5].closed && trace[5].countdown === 1 && trace[7].transition === "opened", "Fudger updates changed blink scheduling");
  const asymmetric = { ...neutralEyes, rightClosure: 40 };
  const restored = eyelidAimTrace(asymmetric, asymmetric, 10, options);
  assert(restored[7].eyes.rightClosure === 20 && restored[8].eyes.rightClosure === 26 && restored[9].eyes.rightClosure === 40,
    "Blink restoration lost the retained right-channel velocity");
  const blinkOnly = blinkTrace(neutralEyes, 10, options);
  assert(blinkOnly[5].eyes.leftClosure === 100 && blinkOnly[6].eyes.leftClosure === 100, "Existing blink-only mode changed");
});
test("eyelid aim traces are deterministic, isolated and converge for every expression", () => {
  const initial = Object.freeze({ ...neutralEyes });
  for (const expression of ["normal", "closed", "wide", "sad", "mean", "pleased", "tired"]) {
    const target = Object.freeze(eyelidExpressionTargets(initial, expression));
    const trace = eyelidAimTrace(initial, target, 256);
    assert(JSON.stringify(trace) === JSON.stringify(eyelidAimTrace(initial, target, 256)), "Aim trace depends on previous calls");
    assert(JSON.stringify(trace[255].eyes) === JSON.stringify(target), `Expression failed to settle: ${expression}`);
    trace[0].eyes.leftClosure = -1;
    assert(trace[1].eyes.leftClosure !== -1 && initial.leftClosure === 20, "Aim frames share source or output state");
  }
});
test("invalid eyelid aim input and malformed blink timing fail explicitly", () => {
  for (const attempt of [
    () => eyelidAimTrace(null, neutralEyes, 1),
    () => eyelidAimTrace(neutralEyes, { ...neutralEyes, leftClosure: 101 }, 1),
    () => eyelidAimTrace(neutralEyes, { ...neutralEyes, rightSlant: NaN }, 1),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 0),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 257),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 1, {}),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 1, { initialCountdown: 0, closeSample: 0, reopenSample: 32768 }),
    () => advanceAim({ value: 0, target: 1, velocity: 0, rate: 10, acceleration: 0, damping: .9, braking: 0 }),
  ]) {
    let failed = false;
    try { attempt(); } catch { failed = true; }
    assert(failed, "Invalid controller input was accepted");
  }
});
test("native blink counter transitions only after a zero-count update and restores the saved left closure to both eyes", () => {
  const untouched = JSON.stringify(blinkState);
  let draws = 0;
  const random = () => { draws++; return 0; };
  const noSound = () => { throw new Error("Unexpected blink sound"); };
  let result = stepBlink(blinkState, blinkContext, random, noSound);
  assert(result.transition === "closed" && result.state.countdown === 2, "Closing timer differs");
  assert(result.state.leftClosure === 100 && result.state.rightClosure === 100 && result.state.savedClosure === 20, "Closing state differs");
  for (const countdown of [1, 0]) {
    result = stepBlink(result.state, blinkContext, random, noSound);
    assert(result.transition === null && result.state.closed && result.state.countdown === countdown, "Blink changed on a decrement-only call");
  }
  assert(draws === 1, "Countdown consumed random values");
  result = stepBlink(result.state, blinkContext, random, noSound);
  assert(result.transition === "opened" && !result.state.closed && result.state.countdown === 30, "Reopening timer differs");
  assert(result.state.leftClosure === 20 && result.state.rightClosure === 20, "Native single-value restoration differs");
  assert(draws === 2 && JSON.stringify(blinkState) === untouched, "Blink mutated its input or consumed extra random values");
});
test("native blink duration sampling is exhaustive over the MSVCRT sample domain", () => {
  const noSound = () => { throw new Error("Unexpected sound"); };
  for (let sample = 0; sample <= 32767; sample++) {
    let calls = 0;
    const random = () => { calls++; return sample; };
    const close = stepBlink(blinkState, blinkContext, random, noSound);
    assert(close.state.countdown === (sample >> 2) % 2 + 2, "Close sample mapping differs");
    const open = stepBlink({ ...close.state, countdown: 0 }, blinkContext, random, noSound);
    assert(open.state.countdown === (sample >> 2) % 100 + 30 && calls === 2, "Reopen sample mapping differs");
  }
});
test("special blink sound precedes chance draws, including callback random consumption", () => {
  const sequence = [396, 123, 196, 16];
  const events = [];
  const random = () => { const value = sequence.shift(); events.push(value); return value; };
  const result = stepBlink({ ...blinkState, closed: true, special: true, savedClosure: 13 },
    { ...blinkContext, shellField30: 1, fullness: 100 }, random, kind => {
      events.push(`sound ${kind}`);
      random();
    });
  assert(JSON.stringify(events) === '[396,"sound 10",123,196,16]', "Native sound/random ordering changed");
  assert(result.state.countdown === 258 && !result.state.special && result.state.leftClosure === 13, "Special blink branch differs");
  const samples = [0, 200, 20], sounds = [];
  const boundary = stepBlink({ ...blinkState, closed: true, special: true },
    { ...blinkContext, shellField30: -1 }, () => samples.shift(), kind => sounds.push(kind));
  assert(boundary.state.countdown === 30 && boundary.state.special && sounds[0] === 10, "Strict 50%/5% boundaries differ");
});
test("reopening sound gates use fullness 98 or fatness 90 and preserve native fallback precedence", () => {
  for (let fullness = 0; fullness <= 100; fullness++) {
    for (let fatness = 0; fatness <= 100; fatness++) {
      let draws = 0;
      const sounds = [];
      stepBlink({ ...blinkState, closed: true }, { ...blinkContext, fullness, fatness },
        () => { draws++; return 0; }, kind => sounds.push(kind));
      const eligible = fullness >= 98 || fatness >= 90;
      assert(draws === (eligible ? 2 : 1) && sounds.length === (eligible ? 1 : 0), "Need threshold or sample count differs");
      if (eligible) assert(sounds[0] === 4, "Wrong fallback sound type");
    }
  }
  for (const context of [{ ...blinkContext, shellField30: 0, fullness: 98 },
    { ...blinkContext, shellField30: 1, asleep: true, fatness: 90 }]) {
    const samples = [0, 36], sounds = [];
    stepBlink({ ...blinkState, closed: true, special: true }, context, () => samples.shift(), kind => sounds.push(kind));
    assert(JSON.stringify(sounds) === "[4]", "Suppressed special branch did not fall through to need branch");
  }
  const samples = [0, 40], sounds = [];
  stepBlink({ ...blinkState, closed: true }, { ...blinkContext, fullness: 98 }, () => samples.shift(), kind => sounds.push(kind));
  assert(sounds.length === 0, "Chance 10 included its upper endpoint");
});
test("special blink chance results are independent and retain exact boundary behavior", () => {
  for (const doubleSample of [196, 199, 200, 203]) {
    for (const clearSample of [16, 19, 20, 23]) {
      const samples = [0, doubleSample, clearSample], sounds = [];
      const result = stepBlink({ ...blinkState, closed: true, special: true },
        { ...blinkContext, shellField30: 1 }, () => samples.shift(), kind => sounds.push(kind));
      assert(result.state.countdown === (doubleSample < 200 ? 60 : 30), "Doubling boundary differs");
      assert(result.state.special === (clearSample >= 20), "Independent special-flag chance differs");
      assert(samples.length === 0 && JSON.stringify(sounds) === "[10]", "Special branch skipped an independent chance");
    }
  }
});
test("positive blink countdown preserves external eye updates and callback failures propagate without input mutation", () => {
  const unexpected = () => { throw new Error("Countdown invoked callback"); };
  const holding = { ...blinkState, closed: true, special: true, countdown: 1, leftClosure: 63, rightClosure: 71 };
  const held = stepBlink(holding, { ...blinkContext, shellField30: 1, fullness: 100 }, unexpected, unexpected);
  assert(held.state.leftClosure === 63 && held.state.rightClosure === 71 && held.state.countdown === 0, "Countdown reasserted closed eyes");
  const opening = { ...holding, countdown: -1 }, before = JSON.stringify(opening);
  const failure = new Error("Controlled callback failure");
  for (const failingCallback of ["random", "sound", "post-sound-random"]) {
    let draws = 0, sounds = 0, caught;
    try {
      stepBlink(opening, { ...blinkContext, shellField30: 1 }, () => {
        draws++;
        if (failingCallback === "random" || (failingCallback === "post-sound-random" && draws === 2)) throw failure;
        return 0;
      }, () => { sounds++; if (failingCallback === "sound") throw failure; });
    } catch (error) { caught = error; }
    assert(caught === failure && JSON.stringify(opening) === before, "Callback failure was swallowed or mutated input");
    assert(sounds === (failingCallback === "random" ? 0 : 1), "External callback effects were unexpectedly reordered");
  }
});
test("bounded blink traces preserve slants and exact close/reopen frame indices", () => {
  const eyes = { ...neutralEyes, rightClosure: 40, leftSlant: -17, rightSlant: 23 };
  const trace = blinkTrace(eyes, 40, { initialCountdown: 0, closeSample: 0, reopenSample: 0 });
  assert(JSON.stringify(trace.flatMap((value, frame) => value.transition ? [[frame, value.transition]] : [])) ===
    '[[0,"closed"],[3,"opened"],[34,"closed"],[37,"opened"]]', "Blink trace scheduling differs");
  assert(trace.every(frame => frame.eyes.leftSlant === -17 && frame.eyes.rightSlant === 23), "Blink changed slants");
  assert(trace[3].eyes.leftClosure === 20 && trace[3].eyes.rightClosure === 20 && eyes.rightClosure === 40, "Restore or source immutability differs");
  trace[0].eyes.leftSlant = 0;
  assert(trace[1].eyes.leftSlant === -17, "Trace frames share mutable state");
});
test("blink input failures are explicit and do not return partially changed state", () => {
  const before = JSON.stringify(blinkState);
  for (const attempt of [
    () => stepBlink({ ...blinkState, closed: 1 }, blinkContext, () => 0, () => {}),
    () => stepBlink(blinkState, { ...blinkContext, fatness: 101 }, () => 0, () => {}),
    () => stepBlink(blinkState, blinkContext, () => 32768, () => {}),
    () => stepBlink(blinkState, blinkContext, () => NaN, () => {}),
    () => stepBlink(blinkState, blinkContext, () => 0, null),
    () => blinkTrace(neutralEyes, 257, { initialCountdown: 0, closeSample: 0, reopenSample: 0 }),
    () => blinkTrace(neutralEyes, 1, { initialCountdown: -1, closeSample: 0, reopenSample: 0 }),
    () => blinkTrace(neutralEyes, 1, { initialCountdown: 0, closeSample: 0, reopenSample: -1 }),
  ]) {
    let failed = false;
    try { attempt(); } catch { failed = true; }
    assert(failed, "Invalid blink input was accepted");
  }
  assert(JSON.stringify(blinkState) === before, "Failed blink call mutated state");
});
test("native fuzz lookup consumes every size-row-level sample once and shifts without changing widths", () => {
  let calls = 0;
  const lookup = new NativeFuzzLookup(() => (calls++ * 4) % 32768);
  assert(calls === 58695 && calls === NATIVE_FUZZ_SAMPLE_COUNT, "Native lookup draw count changed");
  for (let size = 1; size <= 129; size++) for (let fuzz = 0; fuzz < 8; fuzz++) {
    const plain = lookup.rows(size, 0), rows = lookup.rows(size, fuzz);
    const amplitude = Math.min(fuzz, Math.floor((size + 1) / 2) - 1);
    for (let row = 0; row < size; row++) {
      const sampleIndex = (size * (size - 1) / 2 + row) * 7 + fuzz - 1;
      const shift = fuzz ? (sampleIndex % 8192) % (amplitude + 1) - Math.floor(amplitude / 2) : 0;
      assert(rows[row].start === plain[row].start + shift &&
        rows[row].end - rows[row].start === plain[row].end - plain[row].start, "Fuzz changed row width or sample order");
    }
    assert(Object.isFrozen(rows) && rows.every(Object.isFrozen) && rows === lookup.rows(size, fuzz), "Lookup is mutable or unstable");
  }
  assert(calls === 58695, "Drawing rows consumed fresh randomness");
});
test("native fuzz validates raw providers and propagates errors without retry", () => {
  for (const invalid of [-1, 32768, 1.5, NaN, Promise.resolve(1)]) {
    let calls = 0, rejected = false;
    try { new NativeFuzzLookup(() => { calls++; return invalid; }); } catch { rejected = true; }
    assert(rejected && calls === 1, "Invalid lookup sample was replaced or retried");
  }
  const failure = Error("lookup source failed");
  let calls = 0, caught;
  try { new NativeFuzzLookup(() => { if (++calls === 17) throw failure; return 0; }); } catch (error) { caught = error; }
  assert(caught === failure && calls === 17, "Raw provider failure was swallowed");
});
test("native ball sizing clamps fuzz and combined sampling extent using native limits", () => {
  for (const fuzz of [-1, 0, 1, 7, 20]) {
    const level = Math.max(0, Math.min(7, fuzz)), sized = nativeBallSize(64, fuzz);
    assert(sized.fuzz === level && sized.extent === 128 - level && sized.size === 127 - level &&
      sized.diameter === 127, "Combined fuzz/diameter limit differs");
    assert(nativeBallSize(0, fuzz).diameter === 0, "Zero-radius balls acquired a sampling window");
  }
  for (const [radius, fuzz] of [[65, 0], [-1, 0], [1.5, 0], [1, undefined], [1, 1.5], [1, 0x80000000]]) {
    let rejected = false;
    try { nativeBallSize(radius, fuzz); } catch { rejected = true; }
    assert(rejected, "Invalid native sizing accepted");
  }
});
test("native outline modes select distinct left, right and thickness-dependent borders", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  for (const [outline, expected] of [[-1, "FFFFFFF."], [-2, "FFFFFFE."], [0, "EFFFFFF."],
    [1, "EFFFFFE."], [2, "EFFFFFE."], [3, "EEFFFEE."], [4, "EEEFEEE."], [0x40000000, "EEEEEEE."]]) {
    const result = rasterNativeBall({ radius: 4, fuzz: 0, color: "#ff0000", outlineColor: "#0000ff", outline, lookup });
    const row = Array.from({ length: 8 }, (_, x) => {
      const at = (3 * result.width + x) * 4;
      return !result.data[at + 3] ? "." : result.data[at] ? "F" : "E";
    }).join("");
    assert(row === expected, `Native outline ${outline} differs: ${row}`);
    if (outline === 2) {
      for (let x = 0; x < result.width; x++) {
        const at = (6 * result.width + x) * 4;
        assert(!result.data[at + 3] || result.data[at + 2] === 255, "Thick outline omitted its solid cap");
      }
    }
  }
});
test("native left-edge outlines shift texture texels but right and two-sided outlines do not", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  const source = { width: 256, height: 1, data: new Uint8ClampedArray(1024) };
  for (let x = 0; x < 256; x++) source.data.set([x, 42, 0, 255], x * 4);
  for (const [outline, firstX, expectedRed] of [[0, 1, 125], [-2, 0, 125], [1, 1, 126]]) {
    const result = rasterNativeBall({ radius: 3, fuzz: 0, color: "#ff0000", outlineColor: "#0000ff", outline, lookup, source });
    const at = (2 * result.width + firstX) * 4;
    assert(result.data[at] === expectedRed && result.data[at + 1] === 42, "Outline texture start advanced incorrectly");
  }
  const options = { radius: 1, fuzz: 0, color: "#ff0000", outlineColor: "#0000ff", outline: 1, lookup };
  const flat = rasterNativeBall(options), textured = rasterNativeBall({ ...options, source });
  assert(flat.data.filter((_, i) => i % 4 === 3 && flat.data[i]).length === 1 &&
    textured.data.filter((_, i) => i % 4 === 3 && textured.data[i]).length === 2 &&
    textured.data.slice(0, 8).join() === "0,0,255,255,0,0,255,255",
    "Lost the native one-pixel textured two-edge write");
});
test("fuzzy thick outlines use the inner lookup and native asymmetric left-edge clamp", () => {
  let calls = 0, low = 0, high = 0;
  const lookup = new NativeFuzzLookup(() => calls++ % 3 ? 0 : 32764);
  for (const radius of [4, 8, 16, 32, 64]) for (const fuzz of [3, 7]) for (const outline of [2, 3, 4]) {
    const result = rasterNativeBall({ radius, fuzz, outline, color: "#ff0000", outlineColor: "#0000ff", lookup });
    const { size } = nativeBallSize(radius, fuzz), inset = outline - 1, padding = Math.ceil(fuzz / 2);
    const outer = lookup.rows(size, fuzz), inner = size > 2 * inset ? lookup.rows(size - 2 * inset, fuzz) : [];
    for (let row = 0; row < size; row++) {
      const middle = inner[row - inset], span = outer[row], width = span.end - span.start;
      let first = span.start, last = first;
      if (middle) {
        const count = middle.end - middle.start, difference = width - count;
        const candidate = middle.start - span.start + inset;
        low += candidate < 1;
        high += candidate >= 1 && candidate > difference;
        first += candidate < 1 ? 1 : candidate > difference ? difference : candidate;
        last = first + count;
      }
      for (let x = span.start; x < Math.max(span.end, last); x++) {
        const at = ((size - 1 - row) * result.width + x + padding) * 4;
        assert(result.data[at + 3] === 255 && result.data[at] === (x >= first && x < last ? 255 : 0),
          "Fuzzy border used a concentric smooth circle or lost its native clamp");
      }
    }
  }
  assert(low > 0 && high > 0 && calls === 58695,
    `Clamp branches or stable lookup reuse were not exercised: low=${low}, high=${high}, draws=${calls}`);
});
const nativeLineFixture = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, startRadius: 4, endRadius: 4,
  startWidth: 1, endWidth: 1, fuzz: 0, color: "#123456" };
const paintGeometryFixture = { parentExtent: 21, sizePercent: 50, direction: [0, 0, -3] };
test("paintball geometry uses parent extent minus one, normalized direction and integer percentages", () => {
  const result = nativePaintballGeometry(paintGeometryFixture);
  assert(result.point.join() === "0,0,-10" && result.diameter === 10 && result.extent === 11 &&
    JSON.stringify(result.bounds) === '{"left":-5,"top":-5,"right":6,"bottom":6}', "Front-facing paintball size or centering changed");
  const angled = nativePaintballGeometry({ parentExtent: 20, sizePercent: 55, direction: [1,0,-1] });
  assert(angled.point.join() === "6,0,-6" && angled.diameter === 6 &&
    JSON.stringify(angled.bounds) === '{"left":3,"top":-3,"right":10,"bottom":4}', "Parent radius or projected percentage rounded too early");
});
test("projected paintballs cull the back, tangent and sub-two-pixel projected diameters", () => {
  for (const direction of [[0,0,1],[1,0,0],[1,0,-.15]]) {
    assert(nativePaintballGeometry({ ...paintGeometryFixture, direction }) === null, "Hidden/tiny projected marking was retained");
  }
  for (const parentExtent of [0,1,2,3,4]) {
    assert(nativePaintballGeometry({ ...paintGeometryFixture, parentExtent }) === null, "Too-small parent received a marking");
  }
  assert(nativePaintballGeometry({ ...paintGeometryFixture, parentExtent: 5 }).extent === 3, "Smallest supported parent was culled");
  assert(nativePaintballGeometry({ ...paintGeometryFixture, sizePercent: 0, project: false }) === null, "Zero-sized marking was rendered");
});
test("unprojected rear paintballs move beyond the rim instead of scaling down or flipping forward", () => {
  for (const sign of [-1, 1]) {
    const result = nativePaintballGeometry({ ...paintGeometryFixture, direction: [3 * sign, 0, 4], project: false });
    assert(result.point.join() === [6 * sign, 0, 8].join() && result.center.join() === [18 * sign, 0].join() &&
      result.extent === 11, "Rear-rim placement ignored positive depth or changed marking size");
  }
  assert(nativePaintballGeometry({ ...paintGeometryFixture, direction: [0,0,1], project: false }) === null,
    "Rear pole with no planar direction was accepted");
  assert(nativePaintballGeometry({ ...paintGeometryFixture, direction: [1,0,0], project: false }).center[0] === 10,
    "Disabling projection still culled the tangent");
});
test("paintball offsets round halves away from zero before raw and head rotations", () => {
  for (const sign of [-1,1]) {
    const result = nativePaintballGeometry({ parentExtent: 11, sizePercent: 50,
      direction: [sign,sign * Math.sqrt(3),0], project: false });
    assert(result.point.join() === [3 * sign,4 * sign,0].join(), "Paintball half case used asymmetric JS rounding");
  }
  const result = nativePaintballGeometry({ ...paintGeometryFixture, project: false,
    rotation: [0,64,0], headRotation: [0,0,64] });
  assert(result.point.join() === "0,10,0", "Head rotation ran before the raw parent transform");
});
test("paintball frame preparation follows radii, fuzz, head membership and hidden parents immutably", () => {
  const model = { balls: [{ visible: true, fuzz: 7 }, { visible: false, fuzz: 0 }],
    paintballs: [{ ball: 0, sizePercent: 50, direction: [0,0,-1], project: false },
      { ball: 1, sizePercent: 50, direction: [0,0,-1], project: true }],
    frameRadii: [[64,64],[0,64],[11,64]],
    frameRotations: [[[0,0,0],[0,0,0]],[[0,0,0],[0,0,0]],[[0,64,0],[0,0,0]]],
    headRotationBalls: [0], headRotationFrames: [[0,0,0],[0,0,0],[0,0,64]] };
  const before = JSON.stringify(model), frames = preparePaintballFrames(model);
  assert(frames.length === 3 && frames[0][0].point.join() === "0,0,-60" && frames[0][0].extent === 61,
    "Paintball size ignored the parent fuzz-capped extent");
  assert(frames[1][0] === null && frames.every(frame => frame[1] === null) && frames[2][0].point.join() === "0,10,0",
    "Hidden/zero-size parents or frame/head rotations were mishandled");
  assert(JSON.stringify(model) === before && JSON.stringify(preparePaintballFrames(model)) === JSON.stringify(frames),
    "Paintball preparation mutated its source or depended on previous frames");
});
test("paintball geometry and frame inputs fail explicitly when malformed or outside the supported envelope", () => {
  for (const patch of [{ parentExtent: 129 }, { parentExtent: .5 }, { sizePercent: 101 }, { sizePercent: -1 },
    { sizePercent: .5 }, { direction: [0,0,0] }, { direction: [NaN,0,1] }, { direction: new Array(3) },
    { project: 0 }, { rotation: [0,128,0] }, { headRotation: [0,129,0] }]) {
    let rejected = false;
    try { nativePaintballGeometry({ ...paintGeometryFixture, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid paintball geometry was accepted");
  }
  const model = { balls: [{ visible: false, fuzz: 0 }], frameRadii: [[4]], frameRotations: [[[0,0,0]]],
    paintballs: [{ ball: 0, sizePercent: 50, direction: [0,0,-1], project: true }] };
  for (const patch of [{ frameRadii: undefined }, { frameRadii: [[65]] }, { frameRadii: [new Array(1)] },
    { frameRotations: [new Array(1)] }, { paintballs: [{ ...model.paintballs[0], ball: 1 }] },
    { paintballs: [{ ...model.paintballs[0], direction: [0,0,0] }] }, { paintballs: new Array(513) },
    { paintballs: null }, { headRotationBalls: null },
    { headRotationBalls: [0] }, { headRotationBalls: [1], headRotationFrames: [[0,0,0]] },
    { motionFrames: [{ yaw: 1 }] }]) {
    let rejected = false;
    try { preparePaintballFrames({ ...model, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid or unsupported paintball frame state was silently accepted");
  }
});
const lineTextureFixture = { width: 3, height: 5, data: new Uint8ClampedArray(3 * 5 * 4) };
for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
  lineTextureFixture.data.set([x, y, x + y, 255], (y * 3 + x) * 4);
}
const paintMaterial = { ball: 0, sizePercent: 100, direction: [0,0,-1], project: false,
  color: "#00ff00", colorIndex: 65, outlineColor: "#ff0000", outline: -1, fuzz: 0, texture: -1, colorGroup: -1 };
const paintLookup = new NativeFuzzLookup(() => 32764);
test("native paintballs intersect both circle spans and retain the empty final row", () => {
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const coverage = image => Array.from({ length: image.height }, (_, y) =>
    Array.from({ length: image.width }, (_, x) => image.data[(y * image.width + x) * 4 + 3] ? "1" : "0").join("")).join(",");
  const render = direction => rasterNativePaintball({ parent, mark: paintMaterial, lookup: paintLookup,
    geometry: nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction, project: false }) });
  const full = render([0,0,-1]), right = render([1,0,0]), down = render([0,1,0]);
  assert(coverage(full) === "011100,111110,111110,111110,011100,000000" && full.paintedPixels === 21,
    "Full paint did not match native parent coverage");
  assert(coverage(right) === "000100,001110,001110,001110,000100,000000" && right.paintedPixels === 11,
    "Side paint leaked outside the parent or used a circular Canvas clip");
  assert(coverage(down) === "000000,000000,011100,111110,011100,000000", "Vertical clipping was off by one row");
});
test("paint clipping uses parent outline insets, not parent alpha or a smaller fuzzy circle", () => {
  for (const fuzz of [0,1,3,7]) for (const outline of [-2,-1,0,1,3]) {
    const parent = { radius: 8, fuzz, outline };
    const geometry = nativePaintballGeometry({ parentExtent: 16, sizePercent: 100, direction: [0,0,-1], project: false });
    const paint = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, fuzz }, lookup: paintLookup });
    const rows = paintLookup.rows(15, fuzz), padding = Math.ceil(fuzz / 2), inset = Math.max(0, outline - 1);
    for (let y = 0; y < paint.height; y++) for (let x = 0; x < paint.width; x++) {
      const span = rows[14-y];
      const covered = y >= inset && y < 15-inset && span && x-padding >= span.start+inset && x-padding < span.end-inset;
      assert(Boolean(paint.data[(y*paint.width+x)*4+3]) === Boolean(covered), "Parent clipping lost its row inset/fuzz rule");
    }
  }
  const parent = { radius: 64, fuzz: 0, outline: -1 };
  const clip = paintballClipGeometry(parent, { extent: 127, bounds: { left: -65, top: -65, right: 62, bottom: 62 } }, 7);
  assert(clip.extent === 121 && clip.left === -61 && clip.top === -61, "Fuzz cap did not recenter with signed truncation");
});
test("flat paintball thick outlines share independent inner fuzz and fall back to edge-only tiny fills", () => {
  const parent = { radius: 8, fuzz: 0, outline: -1 };
  const geometry = { extent: 8, bounds: { left: -4, top: -4, right: 4, bottom: 4 } };
  const image = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline: 3 }, lookup: paintLookup });
  let green = 0, red = 0;
  for (let at = 0; at < image.data.length; at += 4) {
    if (!image.data[at+3]) continue;
    if (image.data[at+1]) green++; else red++;
  }
  assert(green === 9 && red === 28, "Paintball outline thickness or inner circle coverage changed");
  const tiny = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline: 9 }, lookup: paintLookup });
  assert(tiny.data.every((value, i) => i%4!==1 || value===0), "Fully covered paint still retained interior fill");
});
test("textured paint clips advance source X without restarting, stretching or retaining flat outlines", () => {
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const geometry = nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction: [-1,0,0], project: false });
  const image = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline: 3 },
    lookup: paintLookup, source: lineTextureFixture });
  assert(image.placement.x === 125 && image.placement.y === 125 && image.paintedPixels === 11, "Paint coat window changed");
  const at = (2*image.width)*4;
  assert([...image.data.slice(at,at+4)].join() === "1,2,3,255", "Clipped texture restarted from the first child texel");
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const to = (y*image.width+x)*4;
    if (!image.data[to+3]) continue;
    const sx = (125+x+2)%3, sy = 4-((125+4-y)%5);
    assert([...image.data.slice(to,to+4)].join() === [sx,sy,sx+sy,255].join(), "Paint coat lost bottom-up orientation");
  }
});
test("paint texture offsets persist across culled frames and rebase after native placement", () => {
  const model = { balls: [{ radius: 10, visible: true, fuzz: 0, outline: -1 }],
    paintballs: [{ ...paintMaterial, direction: [0,0,1], project: true, texture: 1 }],
    frameRadii: [[10],[10],[10],[10]],
    frameRotations: [[[0,0,0]],[[0,0,0]],[[0,-128,0]],[[0,-128,0]]] };
  const pixels = new Map([["1:65",lineTextureFixture]]);
  const parentTextures = new Map([[0,{ trace: Array.from({length:4},()=>({horizontal:1000,vertical:0})) }]]);
  const before = JSON.stringify(model), prepared = preparePaintballRendering(model,pixels,parentTextures);
  assert(prepared.frames[0][0] === null && prepared.frames[1][0] === null && prepared.frames[2][0].horizontal === 3000,
    "Culled marks reset or skipped parent angle accumulation");
  assert(prepared.frames[2][0].placement.rebased &&
    prepared.frames[3][0].horizontal === prepared.frames[2][0].placement.horizontal+1000,
    "Paint offset did not retain placement rebasing");
  assert(JSON.stringify(model) === before &&
    JSON.stringify(preparePaintballRendering(model,pixels,parentTextures).frames) === JSON.stringify(prepared.frames),
    "Paint texture replay mutated source geometry or depended on prior rendering");
});
test("paintball pixels reject unsupported materials, malformed sources and invalid clipping bounds", () => {
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const geometry = nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction: [0,0,-1], project: false });
  for (const patch of [{ mark: { ...paintMaterial, outline: 0 } }, { mark: { ...paintMaterial, color: "green" } },
    { parent: { ...parent, outline: -3 } }, { source: { ...lineTextureFixture, data: [] } },
    { geometry: { ...geometry, extent: 129 } }, { geometry: { ...geometry, bounds: { ...geometry.bounds, right: 99 } } }]) {
    let rejected = false;
    try { rasterNativePaintball({ parent, geometry, mark: paintMaterial, lookup: paintLookup, ...patch }); }
    catch { rejected = true; }
    assert(rejected, "Invalid paint input silently produced a fallback marking");
  }
  assert(rasterNativePaintball({ parent, geometry: null, mark: paintMaterial, lookup: paintLookup }) === null,
    "A culled marking was rendered");
});
test("native line coats center odd rectangular windows in a bottom-up repeated 256 tile", () => {
  const lookup = new NativeLineFuzzLookup(() => 0), before = lineTextureFixture.data.slice();
  const image = rasterNativeLine({ ...nativeLineFixture, lookup, source: lineTextureFixture });
  assert(image.width === 11 && image.height === 7 && image.placement.x === 122 && image.placement.y === 124,
    "Line coat was centered in the small source bitmap or a square ball window");
  assert([...image.data.slice(0, 8)].join() === "2,4,6,255,0,4,4,255" &&
    [...image.data.slice(-4)].join() === "0,0,0,255", "Odd crop rounding, bottom-up orientation or repetition changed");
  const even = rasterNativeLine({ ...nativeLineFixture, b: { x: 9, y: 0 }, lookup, source: lineTextureFixture });
  assert(even.placement.x === 123 && [...even.data.slice(0, 4)].join() === "0,4,4,255", "Even crop was shifted");
  const wide = rasterNativeLine({ ...nativeLineFixture, b: { x: 255, y: 0 }, lookup, source: lineTextureFixture });
  assert(wide.width === 256 && wide.placement.x === 0, "Rectangular line sampling inherited the 128-pixel ball limit");
  assert(lineTextureFixture.data.every((value, i) => value === before[i]), "Line rendering modified source pixels");
});
test("textured line mode zero preserves sides without the ball mode-zero texel displacement", () => {
  const lookup = new NativeLineFuzzLookup(() => 0), options = { ...nativeLineFixture, lookup, source: lineTextureFixture };
  const normal = rasterNativeLine(options);
  const edged = rasterNativeLine({ ...options, outline: 0, leftColor: "#ff0000", rightColor: "#0000ff" });
  for (let y = 0; y < edged.height; y++) for (let x = 0; x < edged.width; x++) {
    const at = (y * edged.width + x) * 4;
    const expected = x === 0 ? [255, 0, 0, 255] : x === edged.width - 1 ? [0, 0, 255, 255] : normal.data.slice(at, at + 4);
    assert(expected.every((value, i) => value === edged.data[at + i]), "Line coat shifted or overwrote its side colors");
  }
  const thin = rasterNativeLine({ ...options, b: { x: 2, y: 4 }, startRadius: 1, endRadius: 1,
    outline: 0, leftColor: "#ff0000", rightColor: "#0000ff" });
  for (let at = 0; at < thin.data.length; at += 4) {
    if (thin.data[at + 3]) assert([...thin.data.slice(at, at + 4)].join() === "255,0,0,255",
      "A one/two-pixel row sampled the coat instead of the left edge color");
  }
});
test("textured line fuzz samples actual shifted X positions before straight mode-one sides", () => {
  const image = rasterNativeLine({ ...nativeLineFixture, b: { x: 0, y: 4 }, startRadius: 1, endRadius: 1,
    fuzz: 7, outline: 1, source: lineTextureFixture, leftColor: "#ff0000", rightColor: "#0000ff",
    lookup: new NativeLineFuzzLookup(() => 32764) });
  assert(image.placement.x === 124 && image.placement.y === 125, "Fuzz padding was excluded from the texture window");
  for (let y = 0; y < 5; y++) {
    const side = (y * 8 + 3) * 4, fill = (y * 8 + 7) * 4;
    assert([...image.data.slice(side, side + 4)].join() === "0,0,255,255", "Texturing replaced straight side overlays");
    assert([...image.data.slice(fill, fill + 4)].join() === [2, y, 2 + y, 255].join(),
      "Coat stretched with fuzz or did not sample the displaced pixel");
  }
});
test("native line coats reject malformed pixels and oversized windows before consuming fuzz", () => {
  let draws = 0;
  const lookup = new NativeLineFuzzLookup(() => draws++), options = { ...nativeLineFixture, lookup, fuzz: 1 };
  for (const patch of [{ source: {} }, { source: { ...lineTextureFixture, width: 0 } },
    { source: { ...lineTextureFixture, width: 257 } }, { source: { ...lineTextureFixture, data: [] } },
    { source: { ...lineTextureFixture, data: new Uint8ClampedArray(4) } },
    { source: lineTextureFixture, b: { x: 256, y: 0 } },
    { source: lineTextureFixture, b: { x: 0, y: 256 }, startRadius: 1, endRadius: 1 }]) {
    let rejected = false;
    try { rasterNativeLine({ ...options, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid line coat silently fell back to flat fill or stretched pixels");
  }
  assert(draws === 0, "Invalid coats advanced the line fuzz stream");
});
test("native lines use odd diameters, integer percentages, pixel-center offsets and symmetric rounding", () => {
  const geometry = nativeLineGeometry(nativeLineFixture);
  assert(geometry.width === 11 && geometry.height === 7 && geometry.left === -1 && geometry.top === -4,
    "Native line size still used Canvas radius-based widths");
  assert(JSON.stringify(geometry.vertices) === JSON.stringify([{x:-1,y:2},{x:-1,y:-4},{x:9,y:-4},{x:9,y:2}]),
    "Native quadrilateral vertex order or pixel-center offset changed");
  const wide = nativeLineGeometry({ ...nativeLineFixture, startRadius: 64, endRadius: 64, startWidth: .95, endWidth: .95 });
  assert(wide.startWidth === 120 && wide.height === 121 && wide.top === -61, "Half-integer offsets did not round away from zero");
  const tapered = nativeLineGeometry({ ...nativeLineFixture, startWidth: 0 });
  assert(tapered.startWidth === 1 && tapered.vertices[0].y === -1 && tapered.vertices[1].y === -1,
    "A single zero-percent end was not promoted to one pixel");
});
test("native lines skip zero radii, coincident points and two subpixel widths", () => {
  for (const patch of [{ startRadius: 0 }, { endRadius: 0 }, { b: { x: 0, y: 0 } },
    { startWidth: 0, endWidth: 0 }, { startWidth: .01, endWidth: .01 }]) {
    assert(nativeLineGeometry({ ...nativeLineFixture, ...patch }) === null, "Inactive native line was not suppressed");
  }
});
test("line fuzz tables grow lazily by row capacity and preserve per-level prefixes", () => {
  let draws = 0;
  const lookup = new NativeLineFuzzLookup(() => draws++ * 4);
  assert(lookup.offsets(3, 0).join() === "0,0,0" && draws === 0, "Zero fuzz consumed random draws");
  const prefix = lookup.offsets(2, 1);
  assert(prefix.join() === "0,1" && draws === 3 && Object.isFrozen(prefix), "First level did not use row capacity");
  lookup.offsets(4, 0);
  lookup.offsets(2, 1);
  assert(draws === 3, "A covered prefix grew eagerly after another level");
  assert(lookup.offsets(4, 1).join() === "0,1,0,1" && draws === 6, "Growth replaced an existing fuzz prefix");
  assert(lookup.offsets(4, 3).join() === "1,2,-1,0" && draws === 12, "Fuzz levels shared offsets or used circle amplitude clamping");
  lookup.offsets(7, 3);
  assert(draws === 18 && lookup.offsets(2, 1).join() === prefix.join(), "Capacity doubling or replay mutated earlier samples");
});
test("native edge walking keeps inclusive coverage and opposite-direction tie pixels", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  const flat = rasterNativeLine({ ...nativeLineFixture, lookup });
  assert(flat.data.filter((value, i) => i % 4 === 3 && value === 255).length === 77, "Inclusive rectangle coverage changed");
  const thin = rasterNativeLine({ ...nativeLineFixture, b: { x: 2, y: 4 }, startRadius: 1, endRadius: 1, lookup });
  const rows = Array.from({ length: thin.height }, (_, y) =>
    Array.from({ length: thin.width }, (_, x) => thin.data[(y * thin.width + x) * 4 + 3] ? "1" : "0").join(""));
  assert(rows.join() === "100,110,010,011,001", "Native >=0 edge-walk ties became a generic Canvas/Bresenham stroke");
});
test("native line fuzz shifts whole scanlines even for one-pixel widths", () => {
  const image = rasterNativeLine({ ...nativeLineFixture, b: { x: 0, y: 4 }, startRadius: 1, endRadius: 1,
    fuzz: 7, lookup: new NativeLineFuzzLookup(() => 32764) });
  assert(image.width === 8 && image.height === 5 && image.offsetX === -4, "Line fuzz bounds changed");
  for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
    assert(image.data[(y * 8 + x) * 4 + 3] === (x === 7 ? 255 : 0), "Line fuzz shrank with width or added hair dots");
  }
});
test("native line mode zero uses scanline edges and left color for rows at most two pixels wide", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  const image = rasterNativeLine({ ...nativeLineFixture, lookup, leftColor: "#ff0000", rightColor: "#0000ff" });
  const at = x => [...image.data.slice(x * 4, x * 4 + 3)].join();
  assert(at(0) === "255,0,0" && at(1) === "18,52,86" && at(10) === "0,0,255", "Mode-zero edge colors changed");
  const thin = rasterNativeLine({ ...nativeLineFixture, b: { x: 2, y: 4 }, startRadius: 1, endRadius: 1,
    lookup, leftColor: "#ff0000", rightColor: "#0000ff" });
  for (let at = 0; at < thin.data.length; at += 4) {
    if (thin.data[at + 3]) assert(thin.data[at] === 255 && thin.data[at + 2] === 0, "Tiny row used the right edge instead of left");
  }
});
test("native line mode one draws straight sides after fuzzy fill", () => {
  const image = rasterNativeLine({ ...nativeLineFixture, b: { x: 0, y: 4 }, startRadius: 1, endRadius: 1,
    fuzz: 7, outline: 1, leftColor: "#ff0000", rightColor: "#0000ff", lookup: new NativeLineFuzzLookup(() => 32764) });
  for (let y = 0; y < 5; y++) {
    const side = (y * 8 + 3) * 4, fill = (y * 8 + 7) * 4;
    assert(image.data[side + 2] === 255 && image.data[side + 3] === 255 &&
      image.data[fill] === 18 && image.data[fill + 3] === 255, "Straight sides were fuzzed or drawn before the fill");
  }
});
test("native flat line coverage is translation and endpoint-reversal invariant in every octant", () => {
  const lookup = new NativeLineFuzzLookup(() => 12344);
  for (const [x, y] of [[12,5],[5,12],[-5,12],[-12,5],[-12,-5],[-5,-12],[5,-12],[12,-5]]) {
    const options = { ...nativeLineFixture, b: { x, y }, endRadius: 2, fuzz: 3, lookup, outline: -1 };
    const image = rasterNativeLine(options);
    const reversed = rasterNativeLine({ ...options, a: options.b, b: options.a, startRadius: 2, endRadius: 4 });
    const shifted = rasterNativeLine({ ...options, a: { x: 100, y: -100 }, b: { x: x + 100, y: y - 100 } });
    for (const other of [reversed, shifted]) assert(image.width === other.width && image.height === other.height &&
      image.data.every((value, i) => value === other.data[i]), "Octant, translation or endpoint order changed line coverage");
  }
});
test("native line inputs and raw random failures are explicit and bounded", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  for (const patch of [{ a: { x: .5, y: 0 } }, { b: { x: 32768, y: 0 } }, { startRadius: 65 },
    { startWidth: -.1 }, { startWidth: .005 }, { endWidth: Infinity }, { fuzz: .5 }, { outline: 2 },
    { color: "red" }, { leftColor: "#bad" }, { b: { x: 3000, y: 0 } }]) {
    let rejected = false;
    try { rasterNativeLine({ ...nativeLineFixture, lookup, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid native line metadata was silently rendered");
  }
  for (const sample of [-1, 32768, .5, NaN, Promise.resolve(0)]) {
    let rejected = false;
    try { new NativeLineFuzzLookup(() => sample).offsets(1, 1); } catch { rejected = true; }
    assert(rejected, "Invalid raw line sample was accepted");
  }
  const failure = Error("line provider");
  let caught;
  try { new NativeLineFuzzLookup(() => { throw failure; }).offsets(1, 1); } catch (error) { caught = error; }
  assert(caught === failure, "Line provider failure was swallowed");
});

test("native highlight material matches signed multiply-shift rectangle arithmetic and fixed palette layers", () => {
  const lookup = new NativeFuzzLookup(() => 32764);
  const palette = Array.from({ length: 255 }, (_, i) => `#${i.toString(16).padStart(2, "0").repeat(3)}`);
  const quotient = (value, multiplier, shift) => {
    const high = Number((BigInt(value) * BigInt(multiplier)) >> 32n) >> shift;
    return high + (high >>> 31);
  };
  for (const radius of [1, 4, 31, 64]) for (const fuzz of [0, 7]) {
    const result = rasterNativeBall({ radius, fuzz, color: "#ff0000", outline: -3, palette, lookup,
      source: { get width() { throw Error("Highlight material inspected texture"); } } });
    const expected = new Uint8ClampedArray(result.data.length);
    let rect = [0, 0, result.width, result.height];
    const draw = color => {
      const size = rect[2] - rect[0] - 1;
      if (size < 1) return;
      const rows = nativeCircleRows(size);
      for (let row = 0; row < size; row++) for (let x = rows[row].start; x < rows[row].end; x++) {
        const at = ((rect[3] - 2 - row) * result.width + rect[0] + x) * 4;
        expected.set([color, color, color, 255], at);
      }
    };
    draw(244);
    let delta = quotient(rect[2] - rect[0], -1717986919, 2);
    rect = rect.map(value => value + delta);
    delta = quotient(rect[2] - rect[0], -1717986919, 1);
    rect = rect.map((value, index) => value + (index < 2 ? -delta : delta));
    for (const color of [27, 20, 19, 17, 14, 12, 10]) {
      delta = quotient(rect[2] - rect[0], -715827883, 1);
      rect = rect.map(value => value + delta);
      delta = quotient(rect[2] - rect[0], -715827883, 0);
      rect = rect.map((value, index) => value + (index < 2 ? -delta : delta));
      if (rect[3] - rect[1] > 1) draw(color);
    }
    assert(result.placement === null && result.data.every((value, i) => value === expected[i]),
      "Highlight material used a generic gradient, texture, fur, wrong palette or rounding");
  }
});
test("outline material validation is strict and opaque borders never sample an unused texture", () => {
  const lookup = new NativeFuzzLookup(() => 0), base = { radius: 4, fuzz: 0, color: "#ff0000", lookup };
  for (const patch of [{ outline: -4 }, { outline: .5 }, { outline: 0x40000001 }, { outline: NaN },
    { outline: 0 }, { outline: 1, outlineColor: "#bad" }, { outline: -3 },
    { outline: -3, palette: Array(244).fill("#000000") },
    { outline: -3, palette: Array(257).fill("#000000") },
    { outline: -3, palette: Array(256).fill("invalid") }]) {
    let rejected = false;
    try { rasterNativeBall({ ...base, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid material silently used normal fill or invented a color");
  }
  for (const length of [245, 255, 256]) {
    const palette = Array(length).fill("#123456");
    const highlight = rasterNativeBall({ ...base, outline: -3, palette });
    assert(highlight.placement === null && highlight.data.some((value, i) => i % 4 === 3 && value === 255),
      "A valid declared palette size was rejected or produced no highlight");
  }
  for (const index of [244, 27, 20, 19, 17, 14, 12, 10]) {
    const palette = Array(255).fill("#123456");
    delete palette[index];
    let rejected = false;
    try { rasterNativeBall({ ...base, outline: -3, palette }); } catch { rejected = true; }
    assert(rejected, `Missing highlight palette index ${index} was silently replaced`);
  }
  const result = rasterNativeBall({ ...base, outline: 5, outlineColor: "#0000ff",
    source: { get width() { throw Error("Opaque outline sampled"); } } });
  assert(result.placement === null && !nativeBallSize(4, 0, 5).samplesTexture &&
    nativeBallSize(4, 0, 4).samplesTexture, "Exact full-outline threshold changed");
});
test("native ball surfaces preserve shifted row coverage, bottom-up order and exact palette colors", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  for (const fuzz of [0, 1, 7, 20, -1]) {
    const result = rasterNativeBall({ radius: 10, fuzz, color: "#123456", lookup });
    const { size } = nativeBallSize(10, fuzz), rows = lookup.rows(size, fuzz);
    const padding = Math.ceil(Math.max(0, Math.min(7, fuzz)) / 2);
    let pixels = 0;
    for (let y = 0; y < result.height; y++) for (let x = 0; x < result.width; x++) {
      const row = rows[size - 1 - y], index = (y * result.width + x) * 4;
      const inside = row && x - padding >= row.start && x - padding < row.end;
      assert(result.data[index + 3] === (inside ? 255 : 0), "Circle clipped fur, changed widths or inverted lookup rows");
      if (inside) {
        pixels++;
        assert(result.data.slice(index, index + 3).join() === "18,52,86", "Native fill added browser shading");
      }
    }
    assert(pixels === rows.reduce((sum, row) => sum + row.end - row.start, 0), "Fuzzy edge pixels were lost");
    const repeated = rasterNativeBall({ radius: 10, fuzz, color: "#123456", lookup });
    assert(repeated.data.every((value, i) => value === result.data[i]), "Redraw regenerated fur");
  }
});
test("native fuzzy textures sample the padded window at original scale with bottom-up tile addressing", () => {
  const lookup = new NativeFuzzLookup(() => 0), source = { width: 4, height: 4, data: new Uint8ClampedArray(64) };
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) source.data.set([x, y, x + y * 4, 255], (y * 4 + x) * 4);
  const before = source.data.join();
  const result = rasterNativeBall({ radius: 4, fuzz: 3, color: "#123456", lookup, source });
  assert(result.placement.diameter === 10 && result.placement.x === 123 && result.placement.y === 123,
    "Sampling omitted fuzz or used display-scaled diameter");
  const rows = lookup.rows(7, 3);
  for (let row = 0; row < 7; row++) for (let x = rows[row].start; x < rows[row].end; x++) {
    const index = ((6 - row) * result.width + x + 2) * 4;
    const sx = (123 + x) % 4, sy = 3 - (123 + row) % 4;
    assert(result.data.slice(index, index + 4).join() === [sx, sy, sx + sy * 4, 255].join(), "Texture stretched or lost native tile orientation");
  }
  assert(source.data.join() === before, "Surface generation changed source pixels");
  let rejected = false;
  try { rasterNativeBall({ radius: 4, fuzz: 3, color: "#123456", lookup, source: { ...source, data: new Uint8ClampedArray(3) } }); }
  catch { rejected = true; }
  assert(rejected, "Malformed RGBA source accepted");
});
test("native zero-fuzz circle rows preserve area threshold, symmetry and immutable caching", () => {
  for (const [size, widths] of [[1, [1]], [2, [2, 2]], [3, [3, 3, 3]],
    [5, [3, 5, 5, 5, 3]], [7, [3, 5, 7, 7, 7, 5, 3]]]) {
    assert(JSON.stringify(nativeCircleRows(size).map(row => row.end - row.start)) === JSON.stringify(widths),
      `Circle ${size} coverage differs`);
  }
  for (const [size, width] of [[63, 11], [64, 12], [127, 15]]) {
    const first = nativeCircleRows(size)[0];
    assert(first.end - first.start === width, `Circle ${size} did not integrate each trimmed edge pixel separately`);
  }
  for (let size = 1; size <= 127; size++) {
    const rows = nativeCircleRows(size);
    assert(rows.length === size && Object.isFrozen(rows), "Circle cache has wrong size or is mutable");
    for (let y = 0; y < size; y++) {
      const { start, end } = rows[y];
      assert(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start <= end && end <= size, "Invalid circle span");
      assert(start === size - end && start === rows[size - y - 1].start, "Circle symmetry lost");
      assert(Object.isFrozen(rows[y]), "Cached circle span can be mutated");
    }
  }
});
test("native lid coverage preserves pixel-height guards and top-down orientation", () => {
  const count = rows => rows.reduce((sum, row) => sum + row.end - row.start, 0);
  assert(count(eyelidRows(4, { closure: 0, angle: null })) === 0, "Open lids draw pixels");
  assert(count(eyelidRows(4, { closure: 24, angle: 0 })) === 0, "Native sub-two-pixel guard missing");
  assert(count(eyelidRows(4, { closure: 25, angle: 0 })) === 3, "First covered row differs");
  assert(count(eyelidRows(4, { closure: 50, angle: 0 })) === 15, "Half closure row count differs");
  assert(count(eyelidRows(4, { closure: 100, angle: 0 })) === 37, "Closed eye does not cover whole circle");
  const upper = eyelidRows(4, { closure: 50, angle: 0 });
  const lower = eyelidRows(4, { closure: 50, angle: 128 });
  assert(JSON.stringify(upper) === JSON.stringify([...lower].reverse()), "DIB bottom-up row conversion failed");
  const diagonal = eyelidRows(4, { closure: 50, angle: 32 });
  assert(JSON.stringify(diagonal.map(row => row.end - row.start)) === "[3,3,3,2,1,0,0]",
    "Rotated native scanline intersections differ");
  for (const radius of [1, 2, 4, 16, 64]) {
    const circle = nativeCircleRows(radius * 2 - 1);
    for (let angle = -128; angle <= 128; angle++) {
      for (const closure of [1, 20, 50, 99, 100]) {
        const rows = eyelidRows(radius, { closure, angle });
        rows.forEach((row, y) => assert(Number.isInteger(row.start) && Number.isInteger(row.end) &&
          row.start >= circle[y].start && row.start <= row.end && row.end <= circle[y].end,
        "Rotated lid escaped its circle or produced a fractional pixel"));
        if (closure === 100) assert(JSON.stringify(rows) === JSON.stringify(circle), "Full lid depends on angle");
      }
    }
  }
});
test("iris projection uses native truncating radial clamp and rounded lid-edge displacement", () => {
  assert(JSON.stringify(irisPosition(5, [8, 6], { closure: 0, angle: null })) === "[4,3]", "Iris radial clamp differs");
  assert(JSON.stringify(irisPosition(5, [-8, -6], { closure: 0, angle: null })) === "[-4,-3]", "Negative radial clamp differs");
  assert(JSON.stringify(irisPosition(5, [0, 0], { closure: 80, angle: 0 })) === "[0,3]", "Lid does not push iris below its edge");
  assert(JSON.stringify(irisPosition(5, [0, 0], { closure: 100, angle: 0 })) === "[0,5]", "Closed iris displacement differs");
});
test("eye raster clips the iris and guarantees lid precedence with exact RGBA output", () => {
  const input = { radius: 4, irisRadius: 3, offset: [0, 0], eyeColor: "#ffffff", irisColor: "#0000ff", lidColor: "#ff0000" };
  const open = rasterEye({ ...input, pose: { closure: 0, angle: null } });
  const shut = rasterEye({ ...input, pose: { closure: 100, angle: 0 } });
  assert(open.width === 8 && open.height === 8 && open.data.length === 256, "Wrong raster shape");
  let visible = 0, blue = 0;
  for (let pixel = 0; pixel < 64; pixel++) {
    const offset = pixel * 4;
    assert(open.data[offset + 3] === shut.data[offset + 3], "Closing changes circle silhouette");
    if (shut.data[offset + 3]) {
      visible++;
      assert(shut.data[offset] === 255 && shut.data[offset + 1] === 0 && shut.data[offset + 2] === 0,
        "Iris/white pixels leak through closed lid");
      if (open.data[offset] === 0 && open.data[offset + 2] === 255) blue++;
    }
    if (pixel % 8 === 7 || Math.floor(pixel / 8) === 7) assert(open.data[offset + 3] === 0, "Native diameter-minus-one extent lost");
  }
  assert(visible === 37 && blue > 0 && blue < visible, "Missing iris or circle pixels");
  const outside = rasterEye({ ...input, irisRadius: 64, offset: [32767, 0], pose: { closure: 0, angle: null } });
  assert(outside.data.filter((_, i) => i % 4 === 3 && outside.data[i] === 255).length === 37, "Oversized iris escaped clipping");
});
test("eye raster rejects malformed radii, colors, offsets and sparse coordinate arrays", () => {
  for (const attempt of [
    () => nativeCircleRows(128),
    () => eyelidRows(0, { closure: 0, angle: null }),
    () => eyelidRows(4, { closure: 0, angle: 0 }),
    () => irisPosition(4, new Array(2), { closure: 0, angle: null }),
    () => irisPosition(4, [32768, 0], { closure: 0, angle: null }),
    () => rasterEye({ radius: 4, irisRadius: 65, offset: [0, 0], pose: { closure: 0, angle: null } }),
    () => rasterEye({ radius: 4, irisRadius: 2, offset: [0, 0], pose: { closure: 0, angle: null },
      eyeColor: "red", irisColor: "#000000", lidColor: "#ffffff" }),
  ]) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Invalid raster input was accepted");
  }
});
test("native eyelid expression targets preserve independent slants for closed and wide eyes", () => {
  const input = { leftClosure: 12, rightClosure: 34, leftSlant: -17, rightSlant: 23 };
  for (const [expression, closure, slant] of [
    ["normal", 20, 10], ["closed", 100, null], ["wide", 0, null], ["sad", 30, 40],
    ["mean", 30, -40], ["pleased", 65, 20], ["tired", 70, 10],
  ]) {
    const target = eyelidExpressionTargets(input, expression);
    assert(target.leftClosure === closure && target.rightClosure === closure, `${expression} closure`);
    assert(target.leftSlant === (slant ?? -17) && target.rightSlant === (slant ?? 23), `${expression} slant`);
  }
  assert(input.leftClosure === 12 && input.leftSlant === -17, "Expression mutated input");
});
test("eyelid neutral-pose fixtures retain the native asymmetric small-slant correction", () => {
  for (const [expression, expected] of [
    ["normal", { left: { closure: 25, angle: 8 }, right: { closure: 20, angle: -8 } }],
    ["sad", { left: { closure: 30, angle: 28 }, right: { closure: 30, angle: -28 } }],
    ["mean", { left: { closure: 30, angle: -28 }, right: { closure: 30, angle: 28 } }],
    ["pleased", { left: { closure: 68, angle: 7 }, right: { closure: 65, angle: -7 } }],
    ["tired", { left: { closure: 71, angle: 3 }, right: { closure: 70, angle: -3 } }],
    ["closed", { left: { closure: 100, angle: 0 }, right: { closure: 100, angle: 0 } }],
    ["wide", { left: { closure: 0, angle: null }, right: { closure: 0, angle: null } }],
  ]) {
    const pose = eyelidPose(eyelidExpressionTargets(neutralEyes, expression), [0, 0, 0], [0, 0, 0]);
    assert(JSON.stringify(pose) === JSON.stringify(expected), `${expression}: ${JSON.stringify(pose)}`);
  }
});
test("eyelid pose uses both eyes and composes the verified head stage", () => {
  const yaw = eyelidPose(neutralEyes, [0, 32, 0], [0, 32, 0]);
  assert(JSON.stringify(yaw) === JSON.stringify({
    left: { closure: 25, angle: 9 }, right: { closure: 20, angle: -7 },
  }), "Yaw compensation mismatch");
  assert(JSON.stringify(yaw) === JSON.stringify(eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0], [32, 0, 0])),
    "Head yaw did not reach both eye bases");
  const opposed = eyelidPose(neutralEyes, [0, 32, 0], [0, -32, 0]);
  assert(JSON.stringify(opposed) === JSON.stringify(eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0])),
    "Eye bases were not averaged before calculating compensation");
  const rolled = eyelidPose(neutralEyes, [0, 0, 64], [0, 0, 64]);
  assert(rolled.left.angle === -56 && rolled.right.angle === -72, "Lids did not follow eye roll");
});
test("native lid inclination boundaries and closed-eye clipping remain bounded", () => {
  const small = eyelidPose({ ...neutralEyes, leftSlant: 12 }, [0, 0, 0], [0, 0, 0]);
  const large = eyelidPose({ ...neutralEyes, leftSlant: 13 }, [0, 0, 0], [0, 0, 0]);
  assert(small.left.angle === 9 && small.left.closure === 25, "Small-slant boundary at 9 was skipped");
  assert(large.left.angle === 10 && large.left.closure === 20, "Large-slant boundary at 10 used compensation");
  for (const [pitch, leftClosure, rightClosure] of [
    [-16, 43, 40], [-32, 62, 60], [-48, 81, 80], [32, 1, 1],
  ]) {
    const pose = eyelidPose(neutralEyes, [pitch, 0, 0], [pitch, 0, 0]);
    assert(pose.left.closure === leftClosure && pose.right.closure === rightClosure,
      `Pitch ${pitch}: ${JSON.stringify(pose)}`);
  }
  const input = { ...neutralEyes, leftClosure: -1, rightClosure: 101 };
  assert(eyelidPose(input, [0, 0, 0], [0, 0, 0]).left.angle === null, "Native open guard missing");
  assert(eyelidPose(input, [0, 0, 0], [0, 0, 0]).right.closure === 100, "Native closure clamp missing");
  const before = JSON.stringify(input);
  for (let value = -128; value < 128; value++) {
    for (const rotation of [[value, 0, 0], [0, value, 0], [0, 0, value]]) {
      for (const closure of [0, 1, 20, 99, 100]) {
        const pose = eyelidPose({ ...input, leftClosure: closure, rightClosure: closure },
          rotation, [0, 0, 0], [32, -16, 8]);
        for (const eye of Object.values(pose)) {
          assert(Number.isInteger(eye.closure) && eye.closure >= 0 && eye.closure <= 100, "Invalid output closure");
          assert(eye.angle === null ? eye.closure === 0 :
            Number.isInteger(eye.angle) && eye.angle >= -128 && eye.angle <= 128, "Invalid output angle");
        }
      }
    }
  }
  assert(JSON.stringify(input) === before, "Pose mutated source state");
});
test("eyelid pose rejects invalid state, sparse rotations and unknown expressions", () => {
  for (const attempt of [
    () => eyelidExpressionTargets(neutralEyes, "blink"),
    () => eyelidExpressionTargets(null, "normal"),
    () => eyelidPose({ ...neutralEyes, leftClosure: NaN }, [0, 0, 0], [0, 0, 0]),
    () => eyelidPose({ ...neutralEyes, rightClosure: 0x80000000 }, [0, 0, 0], [0, 0, 0]),
    () => eyelidPose({ ...neutralEyes, leftSlant: 129 }, [0, 0, 0], [0, 0, 0]),
    () => eyelidPose(neutralEyes, new Array(3), [0, 0, 0]),
    () => eyelidPose(neutralEyes, [0, 128, 0], [0, 0, 0]),
    () => eyelidPose(neutralEyes, [0, 0, 0], [0, .5, 0]),
    () => eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0], [0, 0, 129]),
  ]) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Invalid eyelid input accepted");
  }
});
test("head rotation uses native XY then YZ then XZ order around an optional pivot", () => {
  const point = [10, 20, 30], pivot = [1, 2, 3];
  assert(JSON.stringify(rotateHeadPoint(point, [64, 64, 64])) === "[10,30,-20]", "Incorrect native head axis order");
  assert(JSON.stringify(rotateHeadPoint(point, [64, 64, 64], pivot)) === "[10,29,-15]", "Incorrect head pivot");
  assert(JSON.stringify(point) === "[10,20,30]" && JSON.stringify(pivot) === "[1,2,3]", "Mutated head inputs");
});
test("head fixed-point stages preserve arithmetic shifts and signed overflow", () => {
  assert(JSON.stringify(rotateHeadPoint([-1, 0, 0], [32, 0, 0])) === "[-1,0,0]", "Negative product did not shift arithmetically");
  assert(JSON.stringify(rotateHeadPoint([0x7fffffff, 0, 0], [64, 0, 0])) === "[0,0,1]", "Native 32-bit product wrap missing");
  for (let angle = -128; angle <= 128; angle++) {
    const point = [127, -93, 62];
    for (const [head, raw] of [
      [[angle, 0, 0], [0, angle === 128 ? -128 : angle, 0]],
      [[0, angle, 0], [angle === 128 ? -128 : angle, 0, 0]],
      [[0, 0, angle], [0, 0, angle === 128 ? -128 : angle]],
    ]) {
      assert(JSON.stringify(rotateHeadPoint(point, head)) === JSON.stringify(rotateRawPoint(point, raw)), "Single-axis table mismatch");
    }
  }
});
test("head orientation composes after raw basis without rewriting animation bytes", () => {
  const raw = [16, -32, 24], head = [32, 16, -8];
  assert(JSON.stringify(rotationBasis(raw, head)) ===
    JSON.stringify(rotationBasis(raw).map(point => rotateHeadPoint(point, head))), "Incorrect orientation composition");
  const rotations = [[0, 0, 0], raw, [0, 0, 0]];
  const plain = rawOrientationTrace(rotations, 32, 32, 64);
  const neutral = rawOrientationTrace(rotations, 32, 32, 64, rotations.map(() => [0, 0, 0]));
  assert(JSON.stringify(plain) === JSON.stringify(neutral.map(({ headRotation, ...frame }) => frame)), "Neutral head changed existing output");
  const trace = rawOrientationTrace([[0, 0, 0]], 32, 32, 64, [[64, 0, 0]]);
  assert(trace[0].deltaX === 64, "Head yaw not reflected in texture delta");
  assert(JSON.stringify(trace[0].rotation) === "[0,0,0]", "Raw rotation bytes were replaced");
});
test("head trace keeps zero-radius history and rejects malformed inputs", () => {
  const trace = rawOrientationTrace([[0, 0, 0], [0, 0, 0]], 32, 32, [0, 64], [[64, 0, 0], [0, 0, 0]]);
  assert(trace[0].placement === null && trace[1].deltaX === 0, "Hidden frame advanced the basis");
  for (const attempt of [
    () => rotateHeadPoint([0, 0, 0], [129, 0, 0]),
    () => rotateHeadPoint([0, 0, 0], new Array(3)),
    () => rotateHeadPoint([0, 0, 0], [0, 0, 0], [32768, 0, 0]),
    () => rotateHeadPoint([0.5, 0, 0], [0, 0, 0]),
    () => rawOrientationTrace([[0, 0, 0]], 32, 32, 64, []),
    () => rawOrientationTrace([[0, 0, 0]], 32, 32, 64, new Array(1)),
  ]) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Invalid head input accepted");
  }
});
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
test("connecting wedges stay behind both endpoint balls, including depth ties", () => {
  const canvas = new OffscreenCanvas(200, 200), ctx = canvas.getContext("2d");
  for (const depths of [[10, 0], [0, 10], [0, 0]]) {
    const source = {
      balls: [{ radius: 30, color: "#ff0000", visible: true }, { radius: 5, color: "#ff0000", visible: true }],
      frames: [[[0, 0, depths[0]], [10, 0, depths[1]]]],
      lines: [{ start: 0, end: 1, startWidth: 1, endWidth: 1, color: "#0000ff", leftColor: null, rightColor: null }],
    };
    for (const drawAfter of [undefined, false, true]) {
      source.lines[0].drawAfter = drawAfter;
      ctx.clearRect(0, 0, 200, 200);
      drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 90, y: 100 });
      const pixel = ctx.getImageData(92, 85, 1, 1).data;
      assert(drawAfter ? pixel[2] === 255 && pixel[0] === 0 : pixel[0] > 200 && pixel[2] < 50,
        `Connector painted over an endpoint or ignored draw-after at depths ${depths}`);
    }
  }
});
test("connections visit each endpoint's rows backwards and draw each row once", () => {
  const canvas = new OffscreenCanvas(200, 200), ctx = canvas.getContext("2d");
  const source = { ...model, lines: [
    { ...model.lines[0], color: "#0000ff", drawAfter: true },
    { ...model.lines[0], color: "#00ff00", drawAfter: true },
  ] };
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  const pixel = ctx.getImageData(70, 60, 1, 1).data;
  assert(pixel[2] === 255 && pixel[1] === 0, "Connection list order was not reversed");
  let fills = 0;
  const fill = ctx.fill.bind(ctx);
  ctx.fill = (...args) => { if (ctx.fillStyle === "#0000ff") fills++; fill(...args); };
  drawModel(ctx, { ...model, lines: [model.lines[0]] }, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(fills === 1, "Connection was drawn again at its second endpoint");
});
test("zero-radius endpoints suppress connecting triangles and invalid layering fails explicitly", () => {
  const canvas = new OffscreenCanvas(200, 200), ctx = canvas.getContext("2d");
  const source = { ...model, balls: model.balls.map((ball, i) => i === 1 ? { ...ball, radius: 0 } : ball) };
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(70, 60, 1, 1).data[3] === 0, "Collapsed endpoint left a connecting triangle");
  for (const drawAfter of [null, 0, "false"]) {
    let rejected = false;
    try { drawModel(ctx, { ...model, lines: [{ ...model.lines[0], drawAfter }] },
      { time: 0, angle: 0, scale: 1, x: 50, y: 70 }); } catch (error) {
      rejected = error.message.includes("drawAfter");
    }
    assert(rejected, "Malformed line layering was silently accepted");
  }
});
test("rendering leaves its source model unchanged", () => {
  const before = JSON.stringify(model);
  const canvas = new OffscreenCanvas(200, 200);
  drawModel(canvas.getContext("2d"), model, { time: 0, angle: 35, scale: 1, x: 50, y: 70 });
  assert(JSON.stringify(model) === before, "Renderer mutated source geometry");
});
function whiskerModel() {
  return {
    balls: [{ radius: 8, color: "#204060", visible: true },
      { radius: 6, color: "#ff0000", visible: true, whiskerTip: true }],
    lines: [], whiskers: [{ start: 0, end: 1 }],
    frames: [[[0, 0, 10], [40, 0, -10]], [[0, 0, 10], [20, -20, -10]]],
  };
}
test("whiskers render thin tip-colored connections without floating tip circles", () => {
  const source = whiskerModel(), before = JSON.stringify(source);
  const ctx = new OffscreenCanvas(160, 120).getContext("2d", { willReadFrequently: true });
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 40, y: 80 });
  const line = ctx.getImageData(60, 71, 1, 1).data;
  assert(line[0] === 255 && line[1] === 0 && line[3] > 0, "Whisker did not use the tip color");
  assert(ctx.getImageData(60, 74, 1, 1).data[3] <= 48 && ctx.getImageData(80, 75, 1, 1).data[3] === 0,
    "Whisker inherited ball thickness or rendered its tip circle");
  assert(JSON.stringify(source) === before, "Whisker rendering mutated geometry or radii");
});
test("whiskers draw after root textures and at root depth rather than averaged endpoint depth", () => {
  const source = whiskerModel(), image = new OffscreenCanvas(2, 2);
  const paint = image.getContext("2d"); paint.fillStyle = "#0000ff"; paint.fillRect(0, 0, 2, 2);
  source.balls.push({ radius: 6, color: "#00ff00", visible: true });
  source.frames.forEach(frame => frame.push([20, 0, 5]));
  const ctx = new OffscreenCanvas(160, 120).getContext("2d", { willReadFrequently: true });
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 40, y: 80, ballImages: new Map([[0, image]]) });
  const root = ctx.getImageData(43, 72, 1, 1).data, front = ctx.getImageData(60, 72, 1, 1).data;
  assert(root[0] > 100 && root[2] > 50, "Root texture covered the whisker");
  assert(front[1] > 150 && front[0] < 50, "Whisker was drawn over a nearer ball");
});
test("whiskers follow interpolated and rotated endpoints, keep one-pixel width and reverse source order", () => {
  const source = whiskerModel();
  source.balls.push({ ...source.balls[1], color: "#0000ff" });
  source.frames.forEach(frame => frame.push([...frame[1]]));
  source.whiskers.push({ start: 0, end: 2 });
  const ctx = new OffscreenCanvas(160, 120).getContext("2d");
  const strokes = []; let path = [];
  ctx.moveTo = (x, y) => { path = [[x, y]]; };
  ctx.lineTo = (x, y) => { path.push([x, y]); };
  ctx.stroke = () => strokes.push({ color: ctx.strokeStyle, width: ctx.lineWidth, path });
  const options = { time: 1 / 30, angle: 90, scale: 2, x: 40, y: 80 };
  const projected = projectModel(source, options.time, options.angle, options.scale);
  drawModel(ctx, source, options);
  assert(strokes.length === 2 && strokes[0].color === "#0000ff" && strokes[1].color === "#ff0000",
    "Per-root source order changed");
  assert(strokes.every(stroke => stroke.width === 1), "Whisker thickness scaled with ball radii");
  for (const [index, point] of [projected[0], projected[1]].entries()) {
    near(strokes[1].path[index][0], point.x); near(strokes[1].path[index][1], point.y);
  }
});
test("whisker root visibility and radius gate drawing but an omitted zero-radius tip remains an endpoint", () => {
  for (const [root, tip, expected] of [
    [{}, { radius: 0, visible: false }, 1], [{ visible: false }, {}, 0],
    [{ radius: 0 }, {}, 0], [{}, { addGroup: 1, visible: false }, 0],
  ]) {
    const source = whiskerModel();
    Object.assign(source.balls[0], root); Object.assign(source.balls[1], tip);
    const ctx = new OffscreenCanvas(160, 120).getContext("2d"); let strokes = 0;
    ctx.stroke = () => { strokes++; };
    drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 40, y: 80 });
    assert(strokes === expected, "Whisker root/tip visibility guard changed");
  }
});
test("malformed whisker metadata is rejected rather than drawing dangling or unclassified tips", () => {
  for (const rows of [null, [{ start: 0, end: 2 }], [{ start: -1, end: 1 }], [{ start: 0, end: .5 }],
    [{ start: 0, end: 0 }], Array(17).fill({ start: 0, end: 1 })]) {
    const source = { ...whiskerModel(), whiskers: rows };
    let message = "";
    try {
      drawModel(new OffscreenCanvas(160, 120).getContext("2d"), source, { time: 0, angle: 0, scale: 1, x: 40, y: 80 });
    } catch (error) { message = error.message; }
    assert(message.includes("Whiskers require"), "Invalid whisker connections accepted");
  }
  const source = whiskerModel(); delete source.balls[1].whiskerTip;
  let rejected = false;
  try { drawModel(new OffscreenCanvas(160, 120).getContext("2d"), source, { time: 0, angle: 0, scale: 1, x: 0, y: 80 }); }
  catch { rejected = true; }
  assert(rejected, "Unclassified whisker endpoint accepted");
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
test("accelerated yaw output is applied and interpolated by the shared renderer", () => {
  const motion = new YawMotion();
  motion.setDefaults(0, 1000, 5, 100, 0);
  motion.setTarget(0, 20);
  motion.enableAim(0, true);
  const turned = { ...model, motionFrames: [motion.advance(), motion.advance()] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, 50 * Math.cos(4 * Math.PI / 128));
  near(point.depth, -50 * Math.sin(4 * Math.PI / 128));
});
test("timed alignment's cumulative steps rotate visible pixels", () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 128);
  motion.beginAlignment(2);
  const turned = { ...model, motionFrames: [motion.advance(), motion.advance()] };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(90, 60, 1, 1).data[3] > 0, "Plain endpoint not visible");
  ctx.clearRect(0, 0, 200, 200);
  drawModel(ctx, turned, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(90, 60, 1, 1).data[3] === 0, "Quarter-turn endpoint did not move");
  assert(ctx.getImageData(50, 60, 1, 1).data[3] > 0, "Turned pet not visible");
});
const glueGeometry = {
  ...model, baseBallCount: 4, frameIds: [0, 1, 2], lines: [],
  balls: model.balls.map((ball, i) => ({ ...ball, radius: 5, color: i === 0 ? "#ff0000" : "#0000ff", visible: i < 2 })),
  frames: [
    [[10, -20, 30], [70, -50, 10], [400, 400, 0], [0, 0, 0]],
    [[40, 10, 90], [190, -20, 0], [400, 400, 0], [0, 0, 0]],
    [[60, 20, 100], [210, -10, 10], [400, 400, 0], [0, 0, 0]],
  ],
};
const glueTrace = { frameIds: [0, 1, 2], frameGlueBalls: [null, 0, null],
  motionFrames: [{ yaw: 0, step: 0 }, { yaw: 64, step: 64 }, { yaw: 64, step: 0 }] };
const glued = prepareTraceModel(glueGeometry, glueTrace);

test("glue preserves projected X and Y throughout a turning join at multiple camera angles", () => {
  for (const angle of [-80, 0, 35, 90, -80]) {
    for (const scale of [.3, 1, 2]) {
      const anchor = projectModel(glued, 0, angle, scale)[0];
      for (let step = 0; step <= 20; step++) {
        const point = projectModel(glued, step / 300, angle, scale)[0];
        near(point.x, anchor.x); near(point.y, anchor.y);
      }
    }
  }
});
test("glue correction persists but does not pin the anchor on later unglued frames", () => {
  const join = projectModel(glued, 1 / 15, 0, 1)[0];
  const later = projectModel(glued, 2 / 15, 0, 1)[0];
  near(later.x - join.x, 10); near(later.y - join.y, 10);
});
test("projected glue does not invent depth anchoring", () => {
  const plain = { ...glueGeometry, motionFrames: glueTrace.motionFrames };
  near(projectModel(glued, 1 / 15, 0, 1)[0].depth, projectModel(plain, 1 / 15, 0, 1)[0].depth);
});
test("omitted base balls can still anchor visible geometry", () => {
  const hidden = prepareTraceModel(glueGeometry, { ...glueTrace, frameGlueBalls: [null, 2, null] });
  const before = projectModel(hidden, 0, -30, 1)[2], after = projectModel(hidden, 1 / 15, -30, 1)[2];
  near(before.x, after.x); near(before.y, after.y);
});
test("traces without glue preserve the original centered rendering exactly", () => {
  const noGlue = prepareTraceModel(glueGeometry, { ...glueTrace, frameGlueBalls: [null, null, null] });
  const plain = { ...glueGeometry, motionFrames: glueTrace.motionFrames };
  const a = new OffscreenCanvas(300, 300).getContext("2d");
  const b = new OffscreenCanvas(300, 300).getContext("2d");
  const options = { time: 1 / 30, angle: -30, scale: 1, x: 150, y: 220, centered: true };
  drawModel(a, noGlue, options); drawModel(b, plain, options);
  const first = a.getImageData(0, 0, 300, 300).data, second = b.getImageData(0, 0, 300, 300).data;
  assert(first.every((value, i) => value === second[i]), "No-glue rendering changed");
});
test("fixed-reference drawing keeps anchor pixels stationary despite changing pose bounds", () => {
  const ctx = new OffscreenCanvas(400, 400).getContext("2d");
  const center = time => {
    ctx.clearRect(0, 0, 400, 400);
    drawModel(ctx, glued, { time, angle: 0, scale: 1, x: 200, y: 240, centered: true });
    const pixels = ctx.getImageData(0, 0, 400, 400).data;
    let count = 0, x = 0, y = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 180 && pixels[i + 1] < 40 && pixels[i + 2] < 40 && pixels[i + 3] > 200) {
        count++; x += i / 4 % 400; y += Math.floor(i / 4 / 400);
      }
    }
    assert(count > 20, "Anchor is not visibly rasterized");
    return { x: x / count, y: y / count };
  };
  const first = center(0);
  for (const time of [1 / 60, 1 / 30, 1 / 15]) {
    const next = center(time);
    assert(Math.hypot(first.x - next.x, first.y - next.y) < .25,
      "Rasterized anchor moved by at least a quarter pixel");
  }
});
test("trace preparation rejects mismatches and does not mutate input geometry", () => {
  const before = JSON.stringify(glueGeometry);
  for (const change of [{ frameIds: [2, 1, 0] }, { frameGlueBalls: [null] }, { frameGlueBalls: [0, null, null] },
    { frameGlueBalls: [null, 4, null] }]) {
    let rejected = false;
    try { prepareTraceModel(glueGeometry, { ...glueTrace, ...change }); } catch { rejected = true; }
    assert(rejected, "Invalid timeline accepted");
  }
  projectModel(glued, 1 / 30, 40, 1);
  assert(JSON.stringify(glueGeometry) === before, "Glue mutated geometry");
});

test("native texture window is centered in a 256px tile, not stretched to the ball", () => {
  const placement = texturePlacement(32, 64, 64);
  near(placement.x, 96); near(placement.y, 96);
  near(placement.periodX, 128); near(placement.periodY, 128);
  assert(!placement.rebased, "Unrotated texture should not rebase");
});
test("odd texture sampling diameter truncates the centered origin", () => {
  near(texturePlacement(32, 32, 63).x, 96);
  near(texturePlacement(32, 32, 1).x, 127);
});
test("texture angle scrolling truncates toward zero on both sides", () => {
  const positive = texturePlacement(32, 32, 63, 3, 0);
  const negative = texturePlacement(32, 32, 63, -3, 0);
  near(positive.x, 97); near(negative.x, 95);
  near(positive.horizontal, 3); near(negative.horizontal, -3);
});
test("positive texture wrapping reports native accumulated-angle rebasing", () => {
  const p = texturePlacement(32, 32, 64, 256, 0);
  near(p.x, 96); near(p.horizontal, 0);
  assert(p.rebased, "Expected positive wrap");
});
test("negative texture wrapping retains the native single-pass wrap order", () => {
  const p = texturePlacement(32, 32, 64, -256, 0);
  near(p.x, 96); near(p.horizontal, 0);
  assert(p.rebased, "Expected negative wrap");
});
test("wrapping either texture axis requantizes both native angle channels", () => {
  const p = texturePlacement(32, 32, 63, 256, 3);
  near(p.x, 94); near(p.y, 97);
  near(p.horizontal, -4); near(p.vertical, 2);
  const untouched = texturePlacement(32, 32, 63, 0, 3);
  near(untouched.vertical, 3);
});
test("texture wrapping happens only when the full window exceeds the tile", () => {
  const edge = texturePlacement(128, 128, 128, 64, -64);
  near(edge.x, 128); near(edge.y, 0);
  assert(!edge.rebased, "Exact boundary should not wrap");
  const wrapped = texturePlacement(128, 128, 128, 65, -65);
  near(wrapped.x, 1); near(wrapped.y, 127);
  near(wrapped.horizontal, -63); near(wrapped.vertical, 63);
});
test("non-dividing texture dimensions use the native half-tile fallback period", () => {
  const p = texturePlacement(96, 160, 64, 256, -256);
  near(p.periodX, 128); near(p.periodY, 128);
  near(p.x, 96); near(p.y, 96);
});
test("bounded texture arithmetic agrees with native loop-shaped wrapping", () => {
  function reference(size, diameter, angle) {
    const count = Math.trunc(256 / size);
    const period = count >= 2 && count * size === 256 ? size * Math.trunc(count / 2) : 128;
    let position = Math.trunc((256 - diameter) / 2) + Math.trunc(angle * diameter / 128);
    while (position < 0) position += period;
    while (position + diameter > 256) position -= period;
    return position;
  }
  for (const size of [1, 32, 64, 96, 128, 160, 256]) {
    for (const diameter of [1, 2, 31, 63, 64, 127, 128]) {
      for (const angle of [-32767, -513, -256, -3, 0, 3, 256, 513, 32767]) {
        const p = texturePlacement(size, size, diameter, angle, -angle);
        near(p.x, reference(size, diameter, angle)); near(p.y, reference(size, diameter, -angle));
      }
    }
  }
});
const textureFixture = { width: 32, height: 64, data: new Uint8ClampedArray(32 * 64 * 4) };
for (let y = 0; y < textureFixture.height; y++) {
  for (let x = 0; x < textureFixture.width; x++) {
    textureFixture.data.set([x, y, (x + y) % 256, 255], (y * textureFixture.width + x) * 4);
  }
}
test("texture sampling repeats original pixels without rescaling or mutation", () => {
  const before = textureFixture.data.slice();
  const result = sampleTexture(textureFixture, 64);
  near(result.width, 64); near(result.height, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const offset = (y * 64 + x) * 4;
      near(result.data[offset], (96 + x) % 32);
      near(result.data[offset + 1], (96 + y) % 64);
      near(result.data[offset + 3], 255);
    }
  }
  assert(before.every((value, index) => value === textureFixture.data[index]), "Source pixels changed");
});
test("texture sampling advances source texels with manual accumulated angles", () => {
  const result = sampleTexture(textureFixture, 64, 2, -2);
  near(result.data[0], 1); near(result.data[1], 31);
});
test("texture placement rejects unsupported bounds and malformed pixels", () => {
  const attempts = [
    () => texturePlacement(0, 32, 64), () => texturePlacement(257, 32, 64),
    () => texturePlacement(32, 32, 129), () => texturePlacement(32, 32, 0),
    () => texturePlacement(32, 32, 64, NaN), () => texturePlacement(32, 32, 64, 32768),
    () => texturePlacement(32, 32, 64, 1.5), () => texturePlacement(32, 32, 64, 0, Infinity),
    () => sampleTexture({ ...textureFixture, data: new Uint8ClampedArray(4) }, 64),
    () => sampleTexture({ ...textureFixture, data: [] }, 64),
  ];
  for (const attempt of attempts) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Unsupported texture input accepted");
  }
});

test("packed rotations use native signed-byte axis order", () => {
  assert(JSON.stringify(rotationBasis([0, 0, 0])) === JSON.stringify([[256, 0, 0], [0, 256, 0], [0, 0, 256]]), "Identity mismatch");
  const yaw = rotationBasis([0, 64, 0]);
  near(yaw[0][2], -256); near(yaw[2][0], 256);
  const pitch = rotationBasis([64, 0, 0]);
  near(pitch[1][2], -256); near(pitch[2][1], 256);
  const roll = rotationBasis([0, 0, 64]);
  near(roll[0][1], -256); near(roll[1][0], 256);
});
test("packed rotations preserve native arithmetic right-shift rounding", () => {
  const basis = rotationBasis([1, 1, 1]);
  assert(JSON.stringify(basis) === JSON.stringify([[256, -7, -6], [6, 256, -6], [6, 5, 256]]),
    `Unexpected quantized basis ${JSON.stringify(basis)}`);
});
test("raw texture trace starts from identity and accumulates frame-relative changes", () => {
  const trace = rawOrientationTrace([[0, 32, 0], [0, 64, 0], [0, 64, 0]], 32, 32, 64);
  near(trace[0].deltaX, 32); near(trace[1].deltaX, 32); near(trace[2].deltaX, 0);
  near(trace[2].horizontal, 64);
});
test("raw texture trace handles signed-byte seam without a full turn", () => {
  const trace = rawOrientationTrace([[0, 127, 0], [0, -128, 0], [0, -127, 0]], 32, 32, 64);
  near(trace[1].deltaX, 1); near(trace[2].deltaX, 1);
});
test("integer-zero matrix truncation cannot become negative-zero atan2", () => {
  const trace = rawOrientationTrace([[23, -69, -118], [52, 123, 87]], 32, 32, 64);
  near(trace[1].deltaY, 128);
});
test("raw texture trace carries wrapped state into the following frame", () => {
  const trace = rawOrientationTrace([[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0], [0, 64, 0]], 32, 32, 128);
  near(trace[0].horizontal, 64);
  near(trace[1].horizontal, 128);
  near(trace[1].placement.horizontal, 0);
  near(trace[2].horizontal, 64);
  near(trace[4].horizontal, 64);
});
test("visible unsampled material frames advance texture bases without rebasing their angles", () => {
  const rotations = [[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0]];
  const sampling = [true, false, true, true], before = JSON.stringify([rotations, sampling]);
  const trace = rawOrientationTrace(rotations, 32, 32, 128, null, sampling);
  assert(trace[1].placement === null && trace[1].horizontal === 128 && trace[2].deltaX === 64 &&
    trace[2].horizontal === 192 && trace[2].placement !== null, "Suppressed sampling skipped the basis update or rebased angles");
  assert(JSON.stringify([rotations, sampling]) === before, "Material trace changed its input");
  for (const mask of [[], [true], new Array(4), [true, 0, true, false]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations, 32, 32, 128, null, mask); } catch { rejected = true; }
    assert(rejected, "Malformed material sampling gate accepted");
  }
  let rejected = false;
  try { rawOrientationTrace(rotations, 0, 32, 128, null, [false, false, false, false]); } catch { rejected = true; }
  assert(rejected, "No-sampling gates bypassed texture configuration validation");
});
test("raw texture trace vertical channel uses relative basis and preserves pure roll", () => {
  const pitch = rawOrientationTrace([[32, 0, 0], [64, 0, 0]], 32, 32, 64);
  near(pitch[0].deltaY, 32); near(pitch[1].deltaY, 32);
  const roll = rawOrientationTrace([[0, 0, 32], [0, 0, 64]], 32, 32, 64);
  near(roll[0].deltaX, 0); near(roll[0].deltaY, 0);
  near(roll[1].deltaX, 0); near(roll[1].deltaY, 0);
});
test("raw texture traces are deterministic for scrubbing and do not mutate input", () => {
  const rotations = [[12, -45, 9], [14, -46, 10], [20, -43, 12]];
  const original = JSON.stringify(rotations);
  const first = rawOrientationTrace(rotations, 32, 64, 63);
  const second = rawOrientationTrace(rotations, 32, 64, 63);
  assert(JSON.stringify(first) === JSON.stringify(second), "Scrub trace depends on previous run");
  assert(JSON.stringify(rotations) === original, "Raw rotations mutated");
});
test("raw orientation rejects unbounded and malformed input", () => {
  for (const rotations of [[], new Array(4097).fill([0, 0, 0]), [[128, 0, 0]], [[0, -129, 0]], [[1.5, 0, 0]], [[0, 0]], [[0, 0, NaN]]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations, 32, 32, 64); } catch { rejected = true; }
    assert(rejected, "Malformed raw orientation accepted");
  }
});

const baseBody = {
  baseBallCount: 1, balls: [{ radius: 16, color: "#ff0000", colorIndex: 65, texture: 0, visible: true }],
  lines: [], frames: [[[0, 0, 0]], [[10, 0, 0]]],
  frameRotations: [[[0, 0, 0]], [[0, 32, 0]]],
};
test("paintball preview loads paint-only coats, composites reverse order and preserves toggles and replay", () => {
  const model = { baseBallCount: 1,
    balls: [{ radius: 3, color: "#123456", colorIndex: 65, texture: -1, visible: true, fuzz: 0, outline: -1, outlineColor: null }],
    lines: [], frames: [[[0,0,0]],[[0,0,0]]], frameRotations: [[[0,0,0]],[[0,64,0]]], frameRadii: [[3],[3]],
    paintballs: [{ ...paintMaterial, texture: 1 }, { ...paintMaterial, color: "#ff0000" }] };
  const before = JSON.stringify(model), pixels = new Map([["1:65",lineTextureFixture]]);
  assert(bodyTextureRequests(model).size === 0 && bodyTextureRequests(model,{paintballs:true}).has("1:65"),
    "Paint-only coat request was omitted or leaked into opt-out");
  let rejected = false;
  try { new BaseTexturePreview(model,new Map(),{fur:paintLookup,paintballs:true}); }
  catch (error) { rejected = error.message.includes("Missing required"); }
  assert(rejected, "Missing paint coat used a success-shaped flat fallback");
  rejected = false;
  try { new BaseTexturePreview(model,pixels,{paintballs:true}); } catch { rejected = true; }
  assert(rejected, "Paintballs did not require native parent surfaces");
  const preview = new BaseTexturePreview(model,pixels,{fur:paintLookup,paintballs:true});
  const ctx = new OffscreenCanvas(64,64).getContext("2d");
  const data = () => {
    const image = preview.surfaces.get(0).image;
    return image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  };
  preview.draw(ctx,0,true);
  const coat = data(), image = preview.surfaces.get(0).image;
  assert(preview.paintballStats.markings === 2 && preview.paintballStats.pixels === 42, "Paint composition missed a source row");
  preview.draw(ctx,0,true);
  assert(preview.surfaces.get(0).image === image, "Unchanged paint frame missed the surface cache");
  preview.draw(ctx,0,false);
  const flat = data();
  assert(flat.some((value,i)=>value!==coat[i]), "Texture toggle kept coated paint pixels");
  for (let at=0;at<flat.length;at+=4) if(flat[at+3]) {
    assert([...flat.slice(at,at+4)].join() === "0,255,0,255", "Later definition overpainted the first row instead of reverse traversal");
  }
  preview.draw(ctx,1,true);
  preview.draw(ctx,0,true);
  assert(data().every((value,i)=>value===coat[i]) && JSON.stringify(model)===before, "Paint replay was stateful or mutated its model");
  rejected = false;
  try { preview.draw(ctx,0,true,{angle:1}); } catch (error) { rejected = error.message.includes("neutral preview camera"); }
  assert(rejected, "Paintball camera rotation silently used unrotated markings");
  new BaseTexturePreview(model,new Map(),{fur:paintLookup}).draw(ctx,0,true);
});
test("native line previews cache by frame and camera, retain replay and respect zero-sized endpoints", () => {
  const source = { baseBallCount: 2,
    balls: [{ radius: 4, color: "#ff0000", colorIndex: 244, texture: -1, visible: true },
      { radius: 3, color: "#ff0000", colorIndex: 244, texture: -1, visible: true }],
    lines: [{ start: 0, end: 1, startWidth: 1, endWidth: 1, fuzz: 3, color: "#123456",
      leftColor: null, rightColor: null, extra: [-1] }],
    frames: [[[0,0,0],[16,7,0]],[[0,0,0],[16,7,0]]],
    frameRotations: [[[0,0,0],[0,0,0]],[[0,0,0],[0,0,0]]], frameRadii: [[4,3],[3,0]] };
  let draws = 0;
  const before = JSON.stringify(source), lookup = new NativeLineFuzzLookup(() => draws++ * 4);
  const preview = new BaseTexturePreview(source, new Map(), { lineFur: lookup });
  const ctx = new OffscreenCanvas(128,128).getContext("2d");
  preview.draw(ctx, 0, false);
  const first = ctx.getImageData(0,0,128,128).data, image = preview.lineSurfaces.get(0).image, samples = draws;
  preview.draw(ctx, 0, false, {viewScale:1});
  assert(preview.lineSurfaces.get(0).image === image && draws === samples, "Display scale changed native line preparation");
  preview.draw(ctx, 1, false);
  assert(preview.lineSurfaces.get(0) === null, "Zero-radius endpoint retained its line");
  preview.draw(ctx, 0, false, {angle:90});
  assert(preview.lineSurfaces.get(0).image.width !== image.width, "Camera angle did not invalidate line pixels");
  preview.draw(ctx, 0, false);
  assert(ctx.getImageData(0,0,128,128).data.every((value,i)=>value===first[i]) && JSON.stringify(source) === before,
    "Native line replay changed pixels or source data");
  let rejected = false;
  try { new BaseTexturePreview({ ...source, frameRadii: undefined }, new Map(), { lineFur: lookup }); }
  catch { rejected = true; }
  assert(rejected, "Line surfaces accepted prototype-only radii");
});
test("body texture requests include only visible eligible base balls and deduplicate", () => {
  const requests = bodyTextureRequests(baseBody);
  assert(requests.size === 1 && requests.has("0:65"), "Missing texture request");
  for (const change of [{ visible: false }, { radius: 0 }, { texture: -1 }, { colorIndex: 244 }]) {
    assert(bodyTextureRequests({ ...baseBody, balls: [{ ...baseBody.balls[0], ...change }] }).size === 0,
      "Ineligible ball requested a texture");
  }
});
test("line-only coats load independently of ball traces and invalidate texture toggles with exact replay", () => {
  const model = { baseBallCount: 2,
    balls: [{ radius: 4, color: "#123456", colorIndex: 65, texture: 0, visible: true, whiskerTip: true },
      { radius: 4, color: "#123456", colorIndex: 65, texture: -1, visible: true }],
    lines: [{ ...nativeLineFixture, start: 0, end: 1, textureBall: 0, fuzz: 3 }],
    frames: [[[0,0,0],[10,0,0]],[[0,0,0],[10,0,0]]],
    frameRotations: [[[0,64,0],[0,0,0]],[[0,-128,0],[0,0,0]]], frameRadii: [[4,4],[4,4]] };
  const before = JSON.stringify(model), pixels = new Map([["0:65", lineTextureFixture]]);
  assert(bodyTextureRequests(model).size === 0 && bodyTextureRequests(model, { lineCoats: true }).has("0:65"),
    "Line-only coat requests relied on ball-circle eligibility or changed legacy requests");
  let missing = false;
  try { new BaseTexturePreview(model, new Map(), { lineFur: new NativeLineFuzzLookup(() => 0) }); }
  catch (error) { missing = error.message.includes("Missing required body texture"); }
  assert(missing, "Missing inherited line source silently used a flat color");
  new BaseTexturePreview(model, new Map());
  let draws = 0;
  const preview = new BaseTexturePreview(model, pixels, { lineFur: new NativeLineFuzzLookup(() => draws++ * 4) });
  assert(preview.traces.size === 0 && preview.lineTextures.get(0) === lineTextureFixture, "Line source depended on rotated ball traces");
  const ctx = new OffscreenCanvas(64,64).getContext("2d");
  const imageData = () => {
    const image = preview.lineSurfaces.get(0).image;
    return image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  };
  preview.draw(ctx, 0, true);
  const coated = imageData(), first = preview.lineSurfaces.get(0).image, samples = draws;
  preview.draw(ctx, 0, true, { viewScale: 1 });
  assert(preview.lineSurfaces.get(0).image === first, "Display scale invalidated the line coat");
  preview.draw(ctx, 0, false);
  assert(preview.lineSurfaces.get(0).placement === null && imageData().some((value, i) => value !== coated[i]),
    "Texture toggle reused a cached coated connector");
  preview.draw(ctx, 1, true);
  assert(imageData().every((value, i) => value === coated[i]), "Endpoint rotations moved the centered connector coat");
  preview.draw(ctx, 0, true);
  assert(imageData().every((value, i) => value === coated[i]) && draws === samples && JSON.stringify(model) === before,
    "Line coat replay changed source state, random draws or pixels");
});
test("native line coats select only explicit endpoint metadata and reject invalid owners", () => {
  const model = { baseBallCount: 2,
    balls: [{ ...baseBody.balls[0], texture: 0 }, { ...baseBody.balls[0], texture: 1 }],
    lines: [{ ...nativeLineFixture, start: 0, end: 1, color: baseBody.balls[0].color }],
    frames: [[[0,0,0],[10,0,0]]], frameRotations: [[[0,0,0],[0,0,0]]], frameRadii: [[4,4]] };
  const end = { width: 1, height: 1, data: new Uint8ClampedArray([210, 40, 70, 255]) };
  const pixels = new Map([["0:65", lineTextureFixture], ["1:65", end]]);
  const options = { lineFur: new NativeLineFuzzLookup(() => 0) };
  for (const owner of [undefined, null, 0, 1]) {
    const input = { ...model, lines: [{ ...model.lines[0], textureBall: owner }] };
    const preview = new BaseTexturePreview(input, pixels, options);
    assert(preview.lineTextures.get(0) === (owner === 0 ? lineTextureFixture : owner === 1 ? end : undefined),
      "Inherited endpoint selection was inferred from RGB or always selected the start ball");
  }
  for (const owner of [-1, 2, .5, "0", true]) {
    let rejected = false;
    try { new BaseTexturePreview({ ...model, lines: [{ ...model.lines[0], textureBall: owner }] }, pixels, options); }
    catch (error) { rejected = error.message.includes("line endpoints"); }
    assert(rejected, "Malformed inherited endpoint was accepted");
  }
});
test("body preview fails rather than rendering a partial missing coat", () => {
  let rejected = false;
  try { new BaseTexturePreview(baseBody, new Map()); } catch { rejected = true; }
  assert(rejected, "Missing body texture was silently skipped");
});
test("native body surfaces use original outlines and suppress only material texture sampling", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  const model = { ...baseBody, balls: [{ ...baseBody.balls[0], fuzz: 0, outline: 5, outlineColor: "#0000ff" }],
    frameRadii: [[1], [16]] };
  const pixels = new Map([["0:65", textureFixture]]), before = JSON.stringify(model);
  const preview = new BaseTexturePreview(model, pixels, { fur: lookup });
  const trace = preview.traces.get(0).trace;
  assert(trace[0].placement === null && trace[1].placement !== null && trace[1].deltaX === 32,
    "Material sampling mask was not connected to body orientation");
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0, true);
  const image = preview.surfaces.get(0).image, data = image.getContext("2d").getImageData(0, 0, image.width, image.height).data;
  assert(data.some((value, i) => i % 4 === 3 && value === 255) &&
    data.every((value, i) => i % 4 > 1 || value === 0), "Opaque native outline did not use the imported outline color");
  assert(JSON.stringify(model) === before, "Native material preparation changed model metadata");
  for (const patch of [{ outline: -4 }, { outlineColor: null }, { outline: 1.5 }]) {
    let rejected = false;
    try { new BaseTexturePreview({ ...model, balls: [{ ...model.balls[0], ...patch }] }, pixels, { fur: lookup }); }
    catch { rejected = true; }
    assert(rejected, "Invalid outline metadata was deferred until a partial draw");
  }
});
test("body preview draws recolored pixels and leaves source model unchanged", () => {
  const before = JSON.stringify(baseBody);
  const texture = { width: 32, height: 32, data: new Uint8ClampedArray(32 * 32 * 4) };
  for (let i = 0; i < texture.data.length; i += 4) texture.data.set([20, 180, 70, 255], i);
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", texture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0);
  const pixel = ctx.getImageData(64, 71, 1, 1).data;
  assert(pixel[0] === 20 && pixel[1] === 180 && pixel[2] === 70, "Texture pixel was tinted by prototype gradient");
  assert(JSON.stringify(baseBody) === before, "Body preview mutated geometry");
});
test("body preview flat-color switch preserves previous renderer behavior exactly", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const a = new OffscreenCanvas(128, 128).getContext("2d");
  const b = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(a, 0, false);
  drawModel(b, { ...baseBody, frames: [baseBody.frames[0]] },
    { time: 0, angle: 0, scale: .75, x: 64, y: 83, centered: true });
  const pa = a.getImageData(0, 0, 128, 128).data;
  const pb = b.getImageData(0, 0, 128, 128).data;
  assert(pa.every((value, i) => value === pb[i]), "Flat comparison changed baseline pixels");
});
test("body display placement preserves defaults and native sampling scale", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(256, 256).getContext("2d");
  preview.draw(ctx, 0);
  const before = ctx.getImageData(0, 0, 256, 256).data;
  const image = preview.images.get(0);
  preview.draw(ctx, 0, true, { clear: true, x: 128, y: 211, angle: 0, viewScale: .75 });
  const after = ctx.getImageData(0, 0, 256, 256).data;
  assert(before.every((value, index) => value === after[index]), "Explicit defaults changed preview output");
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(0, 0, 256, 256);
  const bounds = preview.draw(ctx, 0, true, { clear: false, x: 80, y: 140, angle: 30, viewScale: 2 });
  assert(ctx.getImageData(0, 0, 1, 1).data.join() === "255,0,0,255", "Body draw erased the scene");
  assert(bounds.x === 80 && bounds.y === 140 && bounds.width === 64, "Display bounds ignored placement/zoom");
  assert(preview.images.get(0) === image && image.width === 24, "Display zoom changed native texture sampling");
});
test("body display rejects invalid placement without clearing the canvas", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(0, 0, 128, 128);
  for (const placement of [{ x: NaN }, { y: Infinity }, { angle: NaN },
    { viewScale: 0 }, { viewScale: -1 }, { viewScale: 4.01 }]) {
    let caught = false;
    try { preview.draw(ctx, 0, true, placement); } catch { caught = true; }
    assert(caught, "Invalid placement accepted");
    assert(ctx.getImageData(0, 0, 1, 1).data.join() === "255,0,0,255", "Rejected draw cleared the scene");
  }
});
test("body preview scrubbing is deterministic and changes original sampled pixels", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 128, 128).data;
  const images = preview.images;
  preview.draw(ctx, 0);
  assert(preview.images === images, "Same frame rebuilt cached sampled images");
  preview.draw(ctx, 1);
  const second = ctx.getImageData(0, 0, 128, 128).data;
  assert(first.some((value, i) => value !== second[i]), "Raw frame rotation did not change sampled coat");
  preview.draw(ctx, 0);
  const again = ctx.getImageData(0, 0, 128, 128).data;
  assert(first.every((value, i) => value === again[i]), "Backward scrub lost orientation state");
});
test("discrete frame projection selects the exact pose without time rounding or interpolation", () => {
  const source = { ...model, frames: Array.from({ length: 256 }, (_, i) => [[i, i * 2, i * 3]]) };
  for (let frame = 0; frame < 256; frame++) {
    const point = projectModel(source, 123.456, 0, 1, frame)[0];
    near(point.x, frame);
    near(point.y, frame * 2);
    near(point.depth, frame * 3);
  }
});
test("body traces retain full yaw/glue history and frame-zero anchoring with changing radii", () => {
  const source = {
    ...glued,
    balls: glued.balls.map(ball => ({ ...ball, texture: -1, colorIndex: 244 })),
    frameRotations: glued.frames.map(frame => frame.map(() => [0, 0, 0])),
    frameRadii: [[5, 5, 5, 5], [9, 4, 5, 5], [7, 4, 5, 5]],
  };
  const before = JSON.stringify(source);
  const preview = new BaseTexturePreview(source, new Map());
  const a = new OffscreenCanvas(400, 320).getContext("2d");
  const b = new OffscreenCanvas(400, 320).getContext("2d");
  const arcs = [], arc = a.arc.bind(a);
  a.arc = (x, y, radius, ...args) => {
    const point = new DOMPoint(x, y).matrixTransform(a.getTransform());
    arcs.push({ x: point.x, y: point.y, radius });
    arc(x, y, radius, ...args);
  };
  for (const frame of [0, 1, 2, 1, 0]) {
    arcs.length = 0;
    const bounds = preview.draw(a, frame, false, { x: 200, y: 240, viewScale: 1 });
    b.clearRect(0, 0, 400, 320);
    const reference = drawModel(b, {
      ...source, balls: source.balls.map((ball, i) => ({ ...ball, radius: source.frameRadii[frame][i] })),
    }, { time: frame / 15, frame, angle: 0, scale: 1, x: 200, y: 240, centered: true });
    const pixels = a.getImageData(0, 0, 400, 320).data;
    const expected = b.getImageData(0, 0, 400, 320).data;
    assert(pixels.every((value, i) => value === expected[i]),
      "Body trace lost yaw, glue or the selected frame");
    near(bounds.x, reference.x);
    near(bounds.y, reference.y);
    if (frame < 2) {
      assert(arcs.some(point => Math.abs(point.x - 170) < 1e-6 && Math.abs(point.y - 235) < 1e-6 &&
        point.radius === source.frameRadii[frame][0]), "Glue anchor moved when its radius changed");
    }
  }
  assert(JSON.stringify(source) === before, "Trace playback mutated anatomy");
});
test("body preview rejects mismatched frames, attachments and unsupported sizes", () => {
  const invalid = [
    { ...baseBody, baseBallCount: 2 },
    { ...baseBody, frameRotations: [] },
    { ...baseBody, frameRotations: [[[0, 128, 0]], [[0, 0, 0]]] },
    { ...baseBody, lines: [{ start: 0, end: 1 }] },
    { ...baseBody, balls: [{ ...baseBody.balls[0], radius: 100 }] },
  ];
  for (const model of invalid) {
    let rejected = false;
    try { new BaseTexturePreview(model, new Map([["0:65", textureFixture]])); } catch { rejected = true; }
    assert(rejected, "Invalid body preview accepted");
  }
});

const attachmentBall = {
  radius: 8, visible: true, texture: 0, colorIndex: 65, color: "#ff0000",
  parent: 0, offset: [10, 0, 0], addGroup: 0,
};
const attachmentBody = {
  ...baseBody,
  frames: [[[100, 200, 300]], [[100, 200, 300]]],
  frameRotations: [[[0, 0, 0]], [[0, 64, 0]]],
  attachments: { balls: [attachmentBall], lines: [] },
};
function secondaryModel() {
  const rawFrames = [
    [[10, 20, 30], [20, 20, 30], [30, 20, 30]],
    [[0, 0, 0], [10, 0, 0], [20, 0, 0]],
    [[2, 4, 6], [14, 0, 0], [28, 0, 0]],
  ];
  return { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    rawFrames, frames: rawFrames.map(frame => frame.map(point => [...point])),
    frameRotations: [[[0, 64, 0], [0, 64, 0], [0, 0, 0]],
      [[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0], [0, 0, 0]]],
    sizing: { baseSizes: [10, 10, 10], sizeOffsets: [0, 0, 0], drawSmallBalls: false,
      changes: [[{ ball: 0, delta: 2 }, { ball: 1, delta: 4 }, { ball: 2, delta: 2 }],
        [{ ball: 0, delta: 1 }, { ball: 1, delta: 1 }, { ball: 2, delta: 1 }],
        [{ ball: 0, delta: 5 }, { ball: 1, delta: 5 }, { ball: 2, delta: 3 }]] },
    frameComposition: { maxSizeBalls: [1, 2], tongue: null },
    moves: [], projections: [], attachments: { balls: [], lines: [] },
    headRotation: { pivot: 0, balls: [0, 1, 2] } };
}
const secondaryPair = { reference: 1, target: 2, unrotated: true };
const secondaryOptions = { sizes: true, moves: true, secondaryFrames: [[secondaryPair], [], []] };
test("secondary frames apply raw coordinate differences and native size merging before prepared geometry", () => {
  const source = secondaryModel(), before = JSON.stringify(source);
  const result = prepareBodyModel(source, secondaryOptions);
  assert(JSON.stringify(result.rawFrames[0]) === "[[12,24,36],[24,20,30],[38,20,30]]", "Wrong secondary delta sign");
  assert(JSON.stringify(result.sizing.changes[0]) ===
    '[{"ball":0,"delta":6},{"ball":1,"delta":4},{"ball":2,"delta":2}]', "Additive/max size paths differ");
  assert(result.frameRadii[0].join() === "8,7,6", "Composed sizes did not reach native radii");
  const geometry = nativeLookGeometry(result, 0, { left: 100, top: 100, right: 160, bottom: 150 });
  assert(geometry.frameOrigin.x === -1 && geometry.frameOrigin.y === 8, "Look geometry ignored composed bounds");
  assert(JSON.stringify(source) === before, "Composition mutated its source");
  assert(JSON.stringify(result.frameRotations) === JSON.stringify(source.frameRotations), "Secondary rotations were added");
  const off = prepareBodyModel(source, { sizes: true, moves: true });
  assert(JSON.stringify(off.rawFrames) === JSON.stringify(source.rawFrames), "Default preparation composed secondary frames");
});
test("secondary offsets use primary ball rotations and keep full signed-short differences until storage", () => {
  const source = secondaryModel();
  const options = { ...secondaryOptions, secondaryFrames: [[{ ...secondaryPair, unrotated: false }], [], []] };
  assert(JSON.stringify(prepareBodyModel(source, options).rawFrames[0]) ===
    "[[16,24,28],[20,20,26],[38,20,30]]", "Offset rotation used secondary angles or wrong axis order");
  source.rawFrames[0][0] = [0, 0, 0];
  source.rawFrames[1][0] = [-32768, 0, 0];
  source.rawFrames[2][0] = [32767, 0, 0];
  assert(prepareBodyModel(source, secondaryOptions).rawFrames[0][0].join() === "-1,0,0", "Delta was clamped before addition");
  assert(prepareBodyModel(source, options).rawFrames[0][0].join() === "0,0,1", "Wide rotated delta wrapped too early");
});
test("secondary tongue positioning blends about the original jaw and copies its rotation bytes", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  const result = prepareBodyModel(source, secondaryOptions);
  assert(JSON.stringify(result.rawFrames[0]) === "[[12,24,36],[22,20,30],[34,20,30]]",
    "Tongue blend used updated jaw or additive rather than weighted offsets");
  assert(result.frameRotations[0][2].join() === "0,64,0", "Tongue did not inherit the copied jaw record");
  const rotated = prepareBodyModel(source, { ...secondaryOptions,
    secondaryFrames: [[{ ...secondaryPair, unrotated: false }], [], []] });
  assert(JSON.stringify(rotated.rawFrames[0]) === "[[16,24,28],[15,20,23],[20,20,16]]",
    "Tongue candidate was not rotated in the jaw basis");
});
test("successive secondary pairs preserve native scratch-frame aliasing during tongue correction", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  const result = prepareBodyModel(source, { ...secondaryOptions,
    secondaryFrames: [[secondaryPair, secondaryPair], [], []] });
  assert(JSON.stringify(result.rawFrames[0]) === "[[14,28,42],[27,24,36],[42,24,36]]",
    "Later pair used an immutable prior-frame copy instead of the native scratch source");
  assert(result.sizing.changes[0][0].delta === 10 && result.secondaryFrameStats.applied === 2,
    "Later pair lost the preceding size records");
});
test("secondary tongue weights quantize the percentage before signed coordinate division", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  source.sizing.changes[2][1].delta = 3;
  for (const [targetX, expectedX] of [[16, 21], [4, 19]]) {
    source.rawFrames[2][1][0] = targetX;
    assert(prepareBodyModel(source, secondaryOptions).rawFrames[0][1][0] === expectedX,
      "Tongue blending skipped integer percent quantization or rounded negative division down");
  }
});
test("secondary tongue size deltas clamp before blending and zero sizes skip the jaw-copy path", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  source.sizing.changes[2] = [];
  const held = prepareBodyModel(source, secondaryOptions);
  assert(held.rawFrames[0][1].join() === "20,20,30" && held.sizing.changes[0][1].delta === 4,
    "Negative tongue contribution reduced the primary tongue");
  source.sizing.changes[0] = [];
  const skipped = prepareBodyModel(source, secondaryOptions);
  assert(skipped.rawFrames[0][1].join() === "24,20,30" && skipped.frameRotations[0][2].join() === "0,0,0",
    "Zero tongue sizes still copied or blended the jaw");
});
test("secondary size output accumulates duplicate rows and preserves a nonzero accumulator that wraps to zero", () => {
  const source = secondaryModel();
  source.sizing.changes = [[], [], [{ ball: 0, delta: 32767 }, { ball: 0, delta: 32767 }, { ball: 0, delta: 2 }]];
  const result = prepareBodyModel(source, secondaryOptions);
  assert(JSON.stringify(result.sizing.changes[0]) === '[{"ball":0,"delta":0}]', "Native short-zero record was discarded");
  source.sizing.changes = [[{ ball: 0, delta: -4 }, { ball: 1, delta: -4 }], [], []];
  assert(JSON.stringify(prepareBodyModel(source, secondaryOptions).sizing.changes[0]) === '[{"ball":0,"delta":-4}]',
    "Area-16 size maximum incorrectly added a negative primary change");
});
test("secondary equal-frame gates use native frame identity, and at most five pairs run in order", () => {
  const source = secondaryModel();
  source.frameIds = [100, 101, 101];
  const skipped = prepareBodyModel(source, secondaryOptions);
  assert(skipped.secondaryFrameStats.applied === 0 &&
    JSON.stringify(skipped.sizing.changes) === JSON.stringify(source.sizing.changes), "Equal frame IDs still composed");
  delete source.frameIds;
  const result = prepareBodyModel(source, { ...secondaryOptions,
    secondaryFrames: [Array(5).fill(secondaryPair), [], []] });
  assert(result.secondaryFrameStats.applied === 5 && result.rawFrames[0][0].join() === "20,40,60",
    "Five-slot composition did not retain all ordered differences");
});
test("secondary composition precedes rotated Move and rejects incomplete or ambiguous snapshots", () => {
  const source = secondaryModel();
  source.moves = [{ target: 1, reference: 0, offset: [4, 0, 0] }];
  const result = prepareBodyModel(source, secondaryOptions);
  assert(result.frames[0][1].join() === "24,20,26" && result.rawFrames[0][1].join() === "24,20,30",
    "Move was applied before composition or contaminated the raw frame");
  const badOptions = [
    { ...secondaryOptions, sizes: false }, { ...secondaryOptions, moves: false },
    { ...secondaryOptions, secondaryFrames: new Array(3) },
    { ...secondaryOptions, secondaryFrames: [[{ ...secondaryPair, target: 3 }], [], []] },
    { ...secondaryOptions, secondaryFrames: [[{ ...secondaryPair, unrotated: 1 }], [], []] },
    { ...secondaryOptions, secondaryFrames: [Array(6).fill(secondaryPair), [], []] },
  ];
  const badModels = [
    { ...source, frameComposition: null },
    { ...source, frameComposition: { maxSizeBalls: [1, 1], tongue: null } },
    { ...source, frameComposition: { maxSizeBalls: [], tongue: { jaw: 0, first: 0, second: 1 } } },
    { ...source, rawFrames: [new Array(3), ...source.rawFrames.slice(1)] },
    { ...source, frameRotations: [new Array(3), ...source.frameRotations.slice(1)] },
    { ...source, frameIds: [100, null, 102] },
    { ...source, sizing: { ...source.sizing, changes: [new Array(1), [], []] } },
  ];
  for (const call of [...badOptions.map(options => () => prepareBodyModel(source, options)),
    ...badModels.map(model => () => prepareBodyModel(model, secondaryOptions))]) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Invalid composition succeeded with partial geometry");
  }
});
function lookGeometryModel() {
  return { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    frames: [[[0, 0, 0], [-40, 0, 0], [10, 10, 0]]], frameRadii: [[2, 3, 1]],
    frameRotations: [[[0, 0, 0], [0, 0, 0], [0, 0, 0]]],
    headRotation: { pivot: 0, balls: [0, 1] }, attachments: { balls: [], lines: [] } };
}
const lookDrawRect = { left: 100, top: 100, right: 165, bottom: 120 };
function ballState(frame = 0) {
  const state = new Uint8Array(0x134), view = new DataView(state.buffer);
  view.setInt32(0, frame, true);
  view.setInt32(0xa0, -1, true);
  return state;
}
const cacheBounds = { left: -48, top: -8, right: 16, bottom: 16 };
function frameSelectionState(primaryId, slots = []) {
  const state = ballState(primaryId), view = new DataView(state.buffer);
  for (let slot = 0; slot < 5; slot++) {
    view.setInt32(0xb4 + slot * 4, slots[slot]?.[0] ?? -1, true);
    view.setInt32(0xc8 + slot * 4, slots[slot]?.[1] ?? -1, true);
    state[0xdc + slot] = slots[slot]?.[2] ?? 0;
  }
  return state;
}
const secondaryScriptSlot = (patch = {}) => ({
  referenceId: 100, actionId: 42, repeats: 1, cursor: 0, words: [200, 300], flag: 255, ...patch,
});
const secondarySelector = (cursor = 0) => ({ cursor, values: Array.from({ length: 150 }, (_, i) => i) });
test("native frame sequences expand both directions inclusively without reading a selector for literals", () => {
  const selector = { get cursor() { throw Error("Literal sequence sampled"); } };
  for (const [start, end, expected] of [[10, 13, [10, 11, 12, 13]], [13, 10, [13, 12, 11, 10]],
    [0, 0, [0]], [0x3fffffff, 0x3fffffff, [0x3fffffff]]]) {
    const input = [42, 0x40000033, start, end, 777], before = input.join();
    const prepared = prepareNativeFrameSequence(input, 1, selector);
    assert(prepared.words.join() === expected.join() && prepared.cursor === 4 &&
      prepared.selector === null && prepared.samples.every(sample => sample === null),
      "Literal sequence excluded an endpoint, skipped a word or consumed selector state");
    prepared.words[0] = 999;
    assert(input.join() === before, "Expanded frame storage aliases its source");
  }
});
test("native random endpoints consume the shared table first-to-last across wrap before expansion", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 2;
  selector.values[0] = 1;
  const input = [0x40000033, 0x4000002f, 100, 102, 0x4000002f, 99, 101, 777];
  const before = JSON.stringify([input, selector]);
  const prepared = prepareNativeFrameSequence(input, 0, selector);
  assert(prepared.words.join() === "102,101,100" && prepared.cursor === 7 &&
    prepared.samples.join() === "2,1" && prepared.selector.cursor === 1,
    "Endpoint order, random consumption, descending expansion or source cursor differs");
  prepared.selector.values[0] = 999;
  assert(JSON.stringify([input, selector]) === before, "Sequence preparation changed or aliased inputs");
});
test("native mixed and fixed-range endpoints consume only the required draws", () => {
  for (const [input, samples, cursor] of [
    [[0x40000033, 0x4000002f, 20, 20, 22], [3, null], 4],
    [[0x40000033, 20, 0x4000002f, 22, 22], [null, 3], 4],
    [[0x40000033, 0x4000002f, 20, 20, 0x4000002f, 22, 22], [3, 4], 5],
  ]) {
    const prepared = prepareNativeFrameSequence(input, 0, secondarySelector(3));
    assert(prepared.words.join() === "20,21,22" && prepared.cursor === input.length &&
      prepared.selector.cursor === cursor && JSON.stringify(prepared.samples) === JSON.stringify(samples),
      "Fixed range skipped a draw or a literal consumed one");
  }
});
test("native sequences preserve signed rand2 behavior before enforcing supported frame endpoints", () => {
  const selector = secondarySelector();
  selector.values[0] = -1;
  const prepared = prepareNativeFrameSequence([0x40000033, 0x4000002f, 10, 12, 10], 0, selector);
  assert(prepared.words.join() === "9,10", "Negative remainder was clamped back into the raw bounds");
  const reversed = prepareNativeFrameSequence([0x40000033, 0x4000002f, 10, 8, 12], 0, selector);
  assert(reversed.words.join() === "10,11,12" && reversed.selector.cursor === 1,
    "Reversed random bounds were reordered or skipped instead of using the native span clamp");
});
test("native sequence output limit accepts exactly 4096 frames and rejects 4097 in both directions", () => {
  for (const [start, end] of [[0, 4095], [4095, 0]]) {
    const prepared = prepareNativeFrameSequence([0x40000033, start, end], 0);
    assert(prepared.words.length === 4096 && prepared.words[0] === start && prepared.words.at(-1) === end,
      "Exact sequence budget or inclusive endpoints differ");
  }
  for (const [start, end] of [[0, 4096], [4096, 0], [0, 0x3fffffff]]) {
    let rejected = false;
    try { prepareNativeFrameSequence([0x40000033, start, end], 0); }
    catch (error) { rejected = error.message.includes("4096-frame"); }
    assert(rejected, "Over-budget sequence was expanded");
  }
  const padded = Array(4096).fill(0);
  padded.splice(4093, 3, 0x40000033, 5, 5);
  const prepared = prepareNativeFrameSequence(padded, 4093);
  assert(prepared.cursor === 4096 && prepared.words.join() === "5", "Exact source-word budget rejected");
});
test("native sequence preparation rejects malformed or unsupported inputs without committing partial draws", () => {
  const selector = secondarySelector(149), before = JSON.stringify(selector);
  const randomFirst = [0x40000033, 0x4000002f, 10, 10];
  for (const [input, cursor] of [[null, 0], [[], 0], [[0x40000033, 1, 2], -1],
    [[0x40000033, 1, 2], .5], [[0x40000033, 1, 2], 3], [[123, 1, 2], 0],
    [new Array(3), 0], [[0x40000033, NaN, 2], 0], [Array(4097).fill(0), 0],
    [[0x40000033], 0], [[0x40000033, 1], 0], [randomFirst, 0],
    [[...randomFirst, 0x4000002f, 10], 0], [[...randomFirst, -1], 0],
    [[0x40000033, -1, 2], 0], [[0x40000033, 0x40000000, 0x40000000], 0],
    [[0x40000033, 0x7fffffff, 0x7fffffff], 0], [[...randomFirst, 5000], 0]]) {
    let rejected = false;
    try { prepareNativeFrameSequence(input, cursor, selector); } catch { rejected = true; }
    assert(rejected && JSON.stringify(selector) === before, "Invalid preparation succeeded or consumed input state");
  }
  let rejected = false;
  try { prepareNativeFrameSequence([...randomFirst, 10], 0); } catch { rejected = true; }
  assert(rejected, "Random endpoint accepted a missing selector");
});
test("prepared random sequences emit fixed frames then pass their selector to secondary restart", () => {
  const selector = secondarySelector(148);
  selector.values[148] = 1;
  selector.values[149] = 2;
  selector.values[0] = 1;
  const prepared = prepareNativeFrameSequence(
    [0x40000033, 0x4000002f, 199, 201, 0x4000002f, 200, 202], 0, selector);
  const snapshot = JSON.stringify(prepared);
  let state = frameSelectionState(100);
  let slots = [secondaryScriptSlot({ referenceId: 200, words: prepared.words, repeats: 2, pendingBaseFrame: true })];
  for (const expected of [200, 201, 202]) {
    const step = stepNativeSecondaryFrames(state, slots);
    state = step.state;
    slots = step.slots;
    assert(new DataView(state.buffer).getInt32(0xc8, true) === expected && step.selector === null,
      "Prepared sequence resampled endpoints while stepping or emitted incorrect frames");
  }
  const restart = stepNativeSecondaryFrames(state, slots, {
    selector: prepared.selector, actions: [{ id: 42, variants: [[300], [400]] }],
  });
  assert(restart.events[0].sample === 1 && restart.events[0].variant === 1 &&
    restart.selector.cursor === 1 && JSON.stringify(prepared) === snapshot && selector.cursor === 148,
    "Restart did not follow both endpoint draws or mutated prepared state");
  const replay = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ referenceId: 200, words: prepared.words }),
  ]);
  assert(new DataView(replay.state.buffer).getInt32(0xc8, true) === 200 && replay.selector === null,
    "Replaying a prepared sequence consumed fresh randomness");
});
test("native frame programs preserve literal and multiple-sequence ordering with shared draws", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 2;
  selector.values[0] = 1;
  selector.values[1] = 0;
  selector.values[2] = 2;
  const source = [77, 0x40000033, 0x4000002f, 100, 102, 0x4000002f, 99, 101,
    88, 0x40000033, 0x4000002f, 50, 50, 0x4000002f, 52, 52, 77];
  const before = JSON.stringify([source, selector]);
  const result = prepareNativeFrameProgram(source, selector);
  assert(result.words.join() === "77,102,101,100,88,50,51,52,77" &&
    result.cursor === source.length && result.samples.join() === "2,1,0,2" && result.selector.cursor === 3,
    "Program reordered commands, resampled literals or lost endpoint draws across sequences");
  result.words[0] = result.selector.values[0] = 999;
  assert(JSON.stringify([source, selector]) === before, "Prepared program aliases its inputs");
});
test("native literal programs and repeated literal frames do not read a selector", () => {
  const selector = { get cursor() { throw Error("Literal program sampled"); } };
  const result = prepareNativeFrameProgram([9, 9, 0x40000033, 4, 2, 0x40000033, 2, 3, 9], selector);
  assert(result.words.join() === "9,9,4,3,2,2,3,9" && result.selector === null &&
    result.samples.length === 4 && result.samples.every(sample => sample === null),
    "Literal boundaries lost duplicates or consumed randomness");
  const frames = prepareNativeFrameProgram(Array(4096).fill(7), selector);
  assert(frames.words.length === 4096 && frames.cursor === 4096 && frames.samples.length === 0,
    "Exact literal-only input/output budget rejected");
});
test("native frame programs enforce a cumulative 4096-frame budget including literals", () => {
  for (const source of [[9, 0x40000033, 0, 4093, 9],
    [0x40000033, 0, 2047, 0x40000033, 2047, 0]]) {
    assert(prepareNativeFrameProgram(source).words.length === 4096, "Exact cumulative frame budget rejected");
  }
  for (const source of [[0x40000033, 0, 4095, 9], [9, 0x40000033, 0, 4095],
    [0x40000033, 0, 2047, 0x40000033, 0, 2048]]) {
    let rejected = false;
    try { prepareNativeFrameProgram(source); }     catch (error) { rejected = error.message.includes("cumulative 4096 queue-word"); }
    assert(rejected, "Program applied a separate budget per sequence or omitted literal frames");
  }
});
test("native frame programs reject later malformed commands before sampling and preserve inputs on evaluation failure", () => {
  for (const tail of [[0x40000063], [0x4000002f, 1], [-1], [0x40000033, 1], [NaN]]) {
    let rejected = false;
    try {
      prepareNativeFrameProgram([0x40000033, 0x4000002f, 10, 10, 11, ...tail],
        { get cursor() { throw Error("Sampled before syntax validation"); } });
    } catch (error) { rejected = !error.message.includes("Sampled before"); }
    assert(rejected, "Program ignored invalid trailing instructions or sampled before whole-program validation");
  }
  const selector = secondarySelector(), before = JSON.stringify(selector);
  let rejected = false;
  try { prepareNativeFrameProgram([0x40000033, 0x4000002f, 10, 10, 11,
    0x40000033, 0x4000002f, -1, -1, 1], selector); } catch { rejected = true; }
  assert(rejected && JSON.stringify(selector) === before, "Later preparation failure committed endpoint draws");
});
test("mixed frame programs are prepared only after variant selection and emitted without further draws", () => {
  const selector = secondarySelector();
  selector.values[0] = 1;
  const actions = [{ id: 42, sequenceVariants: [
    [0x40000033, 0, 4096],
    [200, 0x40000033, 0x4000002f, 201, 201, 202, 202, 0x40000033, 204, 203],
  ] }];
  const result = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [], repeats: 2 }),
  ], { selector, actions });
  assert(result.slots[0].words.join() === "200,201,202,202,204,203" &&
    result.selector.cursor === 2 && result.slots[0].pendingBaseFrame, "Selected program preparation consumed wrong draws or frames");
  let next = result;
  for (const frame of result.slots[0].words) {
    next = stepNativeSecondaryFrames(next.state, next.slots);
    assert(next.selector === null && new DataView(next.state.buffer).getInt32(0xc8, true) === frame,
      "Prepared program resampled while emitting");
  }
  assert(stepNativeSecondaryFrames(next.state, next.slots).events[0].kind === "completed", "Program completion timing differs");
});
test("sequence inventories enforce a cumulative encoded-word budget independently of output expansion", () => {
  const slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const variants = [Array(2048).fill(100), Array(2048).fill(200)];
  const result = stepNativeSecondaryFrames(ballState(), slots, {
    selector: secondarySelector(), actions: [{ id: 42, sequenceVariants: variants }],
  });
  assert(result.slots[0].words.length === 2048, "Exact encoded inventory budget rejected");
  variants[1].push(200);
  let rejected = false;
  try {
    stepNativeSecondaryFrames(ballState(), slots, { actions: [{ id: 42, sequenceVariants: variants }],
      get selector() { throw Error("Selector read before input budget check"); } });
  } catch (error) { rejected = error.message.includes("4096-word"); }
  assert(rejected, "Oversized encoded inventory was sampled or accepted");
});
test("program preparation retains runtime rand2 triples but eagerly samples sequence endpoints", () => {
  const source = [0x4000002f, 100, 102, 0x40000033, 0x4000002f, 200, 202, 203, 0x4000002f, 300, 302];
  const selector = secondarySelector(1), before = JSON.stringify([source, selector]);
  const result = prepareNativeFrameProgram(source, selector);
  assert(result.words.join() === [0x4000002f, 100, 102, 201, 202, 203, 0x4000002f, 300, 302].join() &&
    result.selector.cursor === 2 && result.samples.length === 2 && result.samples[0] === 1 &&
    result.samples[1] === null && result.cursor === source.length, "Runtime tokens were evaluated or sequence endpoints were deferred");
  result.words[1] = 999;
  assert(JSON.stringify([source, selector]) === before, "Prepared runtime queue aliases input");
  const deferred = prepareNativeFrameProgram([0x4000002f, 5, -1],
    { get cursor() { throw Error("Deferred runtime token inspected table"); } });
  assert(deferred.words.join() === [0x4000002f, 5, -1].join() && deferred.selector === null &&
    deferred.samples.length === 0, "Runtime-only program consumed a table sample or rejected signed bounds");
});
test("prepared runtime tokens count as three queue words at the exact cumulative output boundary", () => {
  const result = prepareNativeFrameProgram([0x40000033, 0, 4092, 0x4000002f, 10, 12]);
  assert(result.words.length === 4096 && result.words.slice(-3).join() === [0x4000002f, 10, 12].join(),
    "Exact queue-word budget rejected or token was collapsed into one frame");
  for (const source of [[0x40000033, 0, 4093, 0x4000002f, 10, 12],
    [0x4000002f, 10, 12, 0x40000033, 0, 4093]]) {
    let rejected = false;
    try { prepareNativeFrameProgram(source); } catch (error) { rejected = error.message.includes("4096 queue-word"); }
    assert(rejected, "Expanded queue exceeded slot storage limit despite fewer than 4096 frame tokens");
  }
});
test("runtime token preparation rejects truncated and command-shaped bounds without evaluating earlier endpoints", () => {
  for (const tail of [[0x4000002f], [0x4000002f, 100],
    [0x4000002f, 0x4000002f, 100], [0x4000002f, 100, 0x40000033],
    [0x4000002f, 0x40000063, 100], [0x4000002f, 100, 0x7fffffff]]) {
    let rejected = false;
    try {
      prepareNativeFrameProgram([0x40000033, 0x4000002f, 200, 200, 201, ...tail],
        { get cursor() { throw Error("Premature table read"); } });
    } catch (error) { rejected = !error.message.includes("Premature"); }
    assert(rejected, "Invalid runtime bounds reached preparation or consumed selector state");
  }
});
test("selected mixed programs defer raw draws until base lookup and playback after restart", () => {
  const action = { id: 42, sequenceVariants: [
    [0x4000002f, 100, 102, 0x40000033, 0x4000002f, 200, 202, 203, 0x4000002f, 300, 302],
  ] };
  const before = JSON.stringify(action), selector = secondarySelector();
  let result = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [], repeats: 2 }),
  ], { selector, actions: [action] }, () => { throw Error("Restart consumed a raw draw"); });
  assert(result.selector.cursor === 2 && result.slots[0].pendingBaseFrame &&
    result.slots[0].cursor === 0 && result.slots[0].words[0] === 0x4000002f,
    "Restart failed to preserve runtime tokens or shared selector ordering");
  const raw = [4, 8, 0];
  let calls = 0;
  for (const frame of [102, 201, 202, 203, 300]) {
    result = stepNativeSecondaryFrames(result.state, result.slots, null, () => raw[calls++]);
    assert(result.events[0].referenceId === 101 && result.events[0].targetId === frame && result.selector === null,
      "Runtime base scan/playback or prepared sequence emission consumed the wrong source");
  }
  result = stepNativeSecondaryFrames(result.state, result.slots, null, () => { throw Error("Completion sampled"); });
  assert(result.events[0].kind === "completed" && calls === 3 && JSON.stringify(action) === before &&
    selector.cursor === 0, "Mixed queue did not finish atomically or mutated source inventories");
});
test("native operand reader consumes one literal without inspecting the selector or dispatching commands", () => {
  const selector = { get cursor() { throw Error("Literal inspected selector"); } };
  const words = [42, -0x80000000, 0x7fffffff, 0x40000033, -1];
  for (let cursor = 0; cursor < words.length; cursor++) {
    const result = readNativeScriptOperand(words, cursor, selector);
    assert(result.value === words[cursor] && result.cursor === cursor + 1 &&
      result.sample === null && result.selector === null, "Literal was dispatched, sampled or advanced incorrectly");
  }
});
test("native stack rand2 shifts a fresh raw sample instead of reading the selector table", () => {
  for (const [low, high, raw, expected] of [[100, 102, 8, 102], [10, 5, 28, 8],
    [10, 9, 32767, 10], [10, 8, 32767, 8], [5, 5, 32767, 5]]) {
    let calls = 0;
    const result = readNativeStackOperand([0x4000002f, low, high, 999], 0, () => { calls++; return raw; });
    assert(result.value === expected && result.sample === raw >> 2 && result.cursor === 3 && calls === 1,
      "Stack rand2 reused selector arithmetic, skipped a fixed range or consumed the wrong raw sample");
  }
  const literal = readNativeStackOperand([-1], 0, () => { throw Error("Literal sampled"); });
  assert(literal.value === -1 && literal.cursor === 1 && literal.sample === null, "Literal stack operand drew randomness");
});
test("native stack rand2 matches signed span branching and wrapped addition at extreme bounds", () => {
  const bounds = [-0x80000000, -0x7fffffff, -17, -1, 0, 1, 17, 0x7ffffffe, 0x7fffffff];
  for (const low of bounds) for (const high of bounds) for (const raw of [0, 3, 4, 32767]) {
    const span = BigInt.asIntN(32, BigInt(high) - BigInt(low) + 1n);
    const divisor = span < 0n ? span : span < 1n ? 1n : span;
    const expected = Number(BigInt.asIntN(32, BigInt(span < 0n ? high : low) + BigInt(raw >> 2) % divisor));
    const result = readNativeStackOperand([0x4000002f, low, high], 0, () => raw);
    assert(result.value === expected, `Stack arithmetic differs for ${low}, ${high}, ${raw}`);
  }
});
test("runtime random base lookup restores the queue cursor but not its raw draw before frame emission", () => {
  const state = frameSelectionState(100);
  const slots = [secondaryScriptSlot({ words: [0x4000002f, 100, 102], pendingBaseFrame: true })];
  const before = JSON.stringify([Array.from(state), slots]);
  const raw = [4, 8];
  let calls = 0;
  const result = stepNativeSecondaryFrames(state, slots, {
    get selector() { throw Error("Runtime frame accessed table"); },
    get actions() { throw Error("Runtime frame accessed inventory"); },
  }, () => raw[calls++]);
  const view = new DataView(result.state.buffer);
  assert(calls === 2 && view.getInt32(0xb4, true) === 101 && view.getInt32(0xc8, true) === 102 &&
    result.slots[0].cursor === 3 && !result.slots[0].pendingBaseFrame && result.selector === null,
    "Base lookup reused a random result, rewound raw state or failed to restore word cursor");
  assert(JSON.stringify([Array.from(state), slots]) === before, "Random stepping mutated snapshots");
  const next = stepNativeSecondaryFrames(result.state, result.slots, null, () => { throw Error("Completion sampled"); });
  assert(next.events[0].kind === "completed", "Random last frame did not retain delayed completion");
});
test("runtime draws are shared across slots but independent of intervening selector-based restart preparation", () => {
  const slots = [
    secondaryScriptSlot({ words: [0x4000002f, 10, 12] }),
    secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ words: [0x4000002f, 20, 22], pendingBaseFrame: true }),
  ];
  const raw = [4, 8, 0];
  let calls = 0;
  const selector = secondarySelector(149);
  const result = stepNativeSecondaryFrames(frameSelectionState(100), slots, {
    selector, actions: [{ id: 42, sequenceVariants: [[0x40000033, 0x4000002f, 300, 302, 303]] }],
  }, () => raw[calls++]);
  assert(result.events.map(event => event.kind).join() === "frame,restarted,frame" &&
    result.events[0].targetId === 11 && result.events[2].referenceId === 22 && result.events[2].targetId === 20 &&
    calls === 3 && result.selector.cursor === 1 && result.slots[1].words.join() === "300,301,302,303" &&
    selector.cursor === 149, "Runtime and table consumers were merged or reordered");
});
test("runtime frame validation rejects malformed streams and operand-interior cursors before sampling", () => {
  for (const patch of [{ words: [0x4000002f] }, { words: [0x4000002f, 100] },
    { words: [0x4000002f, 100, 102], cursor: 1 }, { words: [0x4000002f, 100, 102], cursor: 2 },
    { words: [0x4000002f, 100, 102, 0x40000033, 100, 102] },
    { words: [0x4000002f, 100, 102, -1], pendingBaseFrame: true }]) {
    let calls = 0, rejected = false;
    try { stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot(patch)], null, () => { calls++; return 0; }); }
    catch { rejected = true; }
    assert(rejected && calls === 0, "Invalid stream or word cursor consumed raw randomness");
  }
  const queue = [200, 0x4000002f, 100, 102];
  const first = stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ words: queue })]);
  assert(first.slots[0].cursor === 1, "A future valid random frame demanded a provider too early");
  let rejected = false;
  try { stepNativeSecondaryFrames(first.state, first.slots); } catch (error) { rejected = error.message.includes("provider"); }
  assert(rejected, "Encountered random token silently invented a provider");
});
test("runtime frame failures preserve snapshots but cannot undo already consumed raw draws", () => {
  const state = frameSelectionState(100);
  const slots = [secondaryScriptSlot({ words: [0x4000002f, 100, 102], pendingBaseFrame: true })];
  const before = JSON.stringify([Array.from(state), slots]), failure = Error("Raw source failed");
  let calls = 0, caught;
  try {
    stepNativeSecondaryFrames(state, slots, null, () => { if (++calls === 2) throw failure; return 4; });
  } catch (error) { caught = error; }
  assert(caught === failure && calls === 2 && JSON.stringify([Array.from(state), slots]) === before,
    "Raw source error was swallowed, retried or committed state");
  for (const raw of [-1, 32768, 1.5, NaN, Promise.resolve(1)]) {
    let rejected = false;
    try { readNativeStackOperand([0x4000002f, 100, 102], 0, () => raw); } catch { rejected = true; }
    assert(rejected, "Invalid raw sample was accepted");
  }
  for (const frame of [-1, 0x40000000]) {
    let rejected = false;
    try { stepNativeSecondaryFrames(state, [secondaryScriptSlot({ words: [0x4000002f, frame, frame] })], null, () => 0); }
    catch (error) { rejected = error.message.includes("plain-frame IDs"); }
    assert(rejected, "Random frame result entered unsupported negative/control dispatch");
  }
});
test("signed random bounds are not mistaken for negative literal frames during pending base lookup", () => {
  let calls = 0;
  const result = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [0x4000002f, 5, -1], pendingBaseFrame: true }),
  ], null, () => [16, 12][calls++]);
  assert(calls === 2 && result.events[0].referenceId === 3 && result.events[0].targetId === 2,
    "Raw negative bounds were rejected as literal frames or used selector span clamping");
});
test("boundary sequences include both ends, walk resource IDs and stop on header bits, not array edges", () => {
  const inventory = { resourceFrameIds: [103, 100, 104, 102, 101], frameFlags: [0x8000, 1, 3, 0x82, 0] };
  for (const [opcode, start, expected] of [[0x40000034, 100, "100,101,102"], [0x40000035, 103, "103,102,101,100"],
    [0x40000034, 102, "102"], [0x40000035, 100, "100"], [0x40000034, 104, "104"], [0x40000035, 104, "104"]]) {
    const result = prepareNativeFrameSequence([999, opcode, start, 888], 1, null, inventory);
    assert(result.words.join() === expected && result.cursor === 3 && result.samples.length === 1 &&
      result.samples[0] === null && result.selector === null, "Boundary traversal inferred an endpoint or excluded a flag frame");
  }
});
test("mixed boundary programs sample starts in order and preserve deferred runtime triples", () => {
  const inventory = { resourceFrameIds: [100, 101, 102, 103], frameFlags: [1, 0, 0, 2] };
  const selector = secondarySelector(149);
  selector.values[149] = 1;
  selector.values[0] = -1;
  const words = [9, 0x40000034, 0x4000002f, 100, 102, 0x4000002f, 10, 11,
    0x40000035, 0x4000002f, 103, 104, 0x40000033, 8, 7];
  const before = JSON.stringify([words, selector, inventory]);
  const result = prepareNativeFrameProgram(words, selector, inventory);
  assert(result.words.join() === [9, 101, 102, 103, 0x4000002f, 10, 11, 102, 101, 100, 8, 7].join() &&
    result.selector.cursor === 1 && JSON.stringify(result.samples) === "[1,-1,null,null]" &&
    result.cursor === words.length, "Boundary starts sampled runtime randomness or used normalized signed remainder");
  result.selector.values[0] = 999;
  result.words[0] = 999;
  assert(JSON.stringify([words, selector, inventory]) === before, "Boundary preparation aliased or changed inputs");
});
test("boundary inventories reject ambiguity, missing frames and nonterminal array edges", () => {
  for (const inventory of [null, {}, { resourceFrameIds: [], frameFlags: [] },
    { resourceFrameIds: [100, 100], frameFlags: [1, 2] }, { resourceFrameIds: [100], frameFlags: [] },
    { resourceFrameIds: [100], frameFlags: [65536] }, { resourceFrameIds: [100], frameFlags: [-1] },
    { resourceFrameIds: [100], frameFlags: [1.5] }, { resourceFrameIds: [100], frameFlags: new Array(1) },
    { resourceFrameIds: new Array(1), frameFlags: [2] }, { resourceFrameIds: [-1], frameFlags: [2] },
    { resourceFrameIds: [0x40000000], frameFlags: [2] }]) {
    let rejected = false;
    try { prepareNativeFrameProgram([0x40000034, 100], null, inventory); }
    catch (error) { rejected = error.message.includes("resourceFrameIds"); }
    assert(rejected, "Malformed flag inventory was accepted");
  }
  for (const ids of [[100], [100, 102], [101, 102]]) {
    let rejected = false;
    try { prepareNativeFrameProgram([0x40000034, 100], null, { resourceFrameIds: ids, frameFlags: ids.map(id => id === 102 ? 2 : 0) }); }
    catch (error) { rejected = error.message.includes("native availability is unknown"); }
    assert(rejected, "Incomplete resources were silently treated as a sequence endpoint");
  }
  for (const [opcode, id] of [[0x40000035, 0], [0x40000034, 0x3fffffff]]) {
    let rejected = false;
    try { prepareNativeFrameProgram([opcode, id], null, { resourceFrameIds: [id], frameFlags: [0] }); }
    catch (error) { rejected = error.message.includes("frame domain"); }
    assert(rejected, "Traversal crossed the supported frame domain");
  }
});
test("boundary programs enforce exact 4096-frame and cumulative queue-word limits", () => {
  const inventory = { resourceFrameIds: Array.from({ length: 4096 }, (_, i) => i), frameFlags: Array(4096).fill(0) };
  inventory.frameFlags[0] = 1;
  inventory.frameFlags[4095] = 2;
  for (const [opcode, start, last] of [[0x40000034, 0, 4095], [0x40000035, 4095, 0]]) {
    const result = prepareNativeFrameProgram([opcode, start], null, inventory);
    assert(result.words.length === 4096 && result.words[0] === start && result.words.at(-1) === last, "Exact boundary budget rejected");
    let rejected = false;
    try { prepareNativeFrameProgram([7, opcode, start], null, inventory); }
    catch (error) { rejected = error.message.includes("cumulative 4096"); }
    assert(rejected, "Earlier queue words were excluded from the budget");
  }
  const exact = prepareNativeFrameProgram([0x4000002f, 9, 9, 0x40000034, 3], null, inventory);
  assert(exact.words.length === 4096, "Deferred token word storage was miscounted");
  inventory.frameFlags[4095] = 0;
  let rejected = false;
  try { prepareNativeFrameProgram([0x40000034, 0], null, inventory); }
  catch (error) { rejected = error.message.includes("4096-frame"); }
  assert(rejected, "Unterminated sequence escaped the expansion budget");
});
test("boundary restarts prepare only selected programs with variant then start draws", () => {
  const frameInventory = { resourceFrameIds: [100, 101, 102], frameFlags: [1, 0, 2] };
  const selector = secondarySelector(149);
  selector.values[149] = 0;
  selector.values[0] = 1;
  const restart = { selector, frameInventory, actions: [{ id: 42,
    sequenceVariants: [[0x40000034, 0x4000002f, 100, 101], [0x40000035, 999]] }] };
  const state = frameSelectionState(100), slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const before = JSON.stringify([Array.from(state), slots, restart]);
  const result = stepNativeSecondaryFrames(state, slots, restart, () => { throw Error("Boundary preparation drew raw randomness"); });
  assert(result.selector.cursor === 1 && result.slots[0].words.join() === "101,102" &&
    result.slots[0].pendingBaseFrame && result.events[0].sample === 0, "Selection evaluated an unselected boundary or emitted early");
  assert(JSON.stringify([Array.from(state), slots, restart]) === before, "Boundary restart mutated snapshots");
  const first = stepNativeSecondaryFrames(result.state, result.slots);
  assert(first.events[0].referenceId === 101 && first.events[0].targetId === 101, "Prepared boundary queue did not initialize its base");
  selector.values[149] = 1;
  const failureBefore = JSON.stringify([Array.from(state), slots, restart]);
  let rejected = false;
  try { stepNativeSecondaryFrames(state, slots, restart); }
  catch (error) { rejected = error.message.includes("native availability is unknown"); }
  assert(rejected && JSON.stringify([Array.from(state), slots, restart]) === failureBefore, "Missing selected boundary failed nonatomically");
});
test("boundary syntax is validated before selector access and no-boundary programs ignore flag metadata", () => {
  const selector = { get cursor() { throw Error("Unexpected selector access"); } };
  for (const words of [[0x40000034], [0x40000035, 0x4000002f, 100],
    [0x40000034, -1], [0x40000035, 0x40000033],
    [0x40000034, 0x4000002f, 100, 102, 0x40000035]]) {
    let rejected = false;
    try { prepareNativeFrameProgram(words, selector); }
    catch (error) { rejected = !error.message.includes("Unexpected selector access"); }
    assert(rejected, "Malformed boundary program consumed selector state");
  }
  const inventory = { get frameFlags() { throw Error("Unexpected inventory access"); } };
  assert(prepareNativeFrameProgram([0x40000033, 7, 8], selector, inventory).words.join() === "7,8",
    "Legacy sequence expansion demanded frame metadata");
});
test("native rand2 consumes three words and one shared table entry using inclusive signed remainder", () => {
  const words = [999, 0x4000002f, 10, 12, 888], before = words.join();
  for (const [sample, value] of [[0, 10], [1, 11], [2, 12], [3, 10], [8191, 11], [-1, 9], [-5, 8]]) {
    const selector = secondarySelector(149);
    selector.values[149] = sample;
    const result = readNativeScriptOperand(words, 1, selector);
    assert(result.value === value && result.sample === sample && result.cursor === 4 &&
      result.selector.cursor === 150, "rand2 used floating scaling, exclusive bounds or positive modulo");
    result.selector.values[149] = 777;
    assert(selector.cursor === 149 && selector.values[149] === sample && words.join() === before,
      "Evaluation changed or aliased its inputs");
  }
});
test("native rand2 clamps wrapped nonpositive spans to one but still consumes a sample", () => {
  for (const [low, high, value] of [[7, 7, 7], [7, 3, 7], [0, 0x7fffffff, 0],
    [-0x80000000, 0x7fffffff, -0x80000000], [0x7fffffff, -0x80000000, -0x80000000]]) {
    const selector = secondarySelector(150);
    selector.values[0] = 1;
    const result = readNativeScriptOperand([0x4000002f, low, high], 0, selector);
    assert(result.value === value && result.sample === 1 && result.selector.cursor === 1,
      "Reordered bounds, missed signed overflow or skipped a fixed-result sample");
  }
});
test("native rand2 matches independent signed-dword arithmetic across extreme bounds and samples", () => {
  const bounds = [-0x80000000, -0x7fffffff, -17, -1, 0, 1, 17, 0x7ffffffe, 0x7fffffff];
  for (const low of bounds) for (const high of bounds) for (const sample of bounds) {
    const selector = secondarySelector();
    selector.values[0] = sample;
    const wrapped = BigInt.asIntN(32, BigInt(high) - BigInt(low) + 1n);
    const span = wrapped < 1n ? 1n : wrapped;
    const expected = Number(BigInt.asIntN(32, BigInt(low) + BigInt(sample) % span));
    const result = readNativeScriptOperand([0x4000002f, low, high], 0, selector);
    assert(result.value === expected && !Object.is(result.value, -0),
      `Signed rand2 arithmetic differs for ${low}, ${high}, ${sample}`);
  }
});
test("native operand reader does not recursively interpret raw rand2 bounds", () => {
  const selector = secondarySelector();
  selector.values[0] = 1;
  const result = readNativeScriptOperand([0x4000002f, 0x4000002f, 0x40000030, 123], 0, selector);
  assert(result.value === 0x40000030 && result.cursor === 3 && result.selector.cursor === 1,
    "Command-shaped bound was recursively evaluated instead of treated as a dword");
});
test("native operand reader rejects malformed inputs and truncated random operands without mutating snapshots", () => {
  const selector = secondarySelector(149), before = JSON.stringify(selector);
  for (const [words, cursor] of [[null, 0], [[], 0], [[1], -1], [[1], .5], [[1], 1],
    [new Array(3), 0], [[0x80000000], 0], [[NaN], 0], [[0x4000002f], 0],
    [[0x4000002f, 1], 0], [Array(4097).fill(0), 0]]) {
    let rejected = false;
    try { readNativeScriptOperand(words, cursor, selector); } catch { rejected = true; }
    assert(rejected && JSON.stringify(selector) === before, "Invalid operand returned success or modified selector");
  }
  for (const invalid of [null, secondarySelector(-1), { cursor: 0, values: [1] }]) {
    let rejected = false;
    try { readNativeScriptOperand([0x4000002f, 1, 2], 0, invalid); } catch { rejected = true; }
    assert(rejected, "Random operand accepted a malformed table snapshot");
  }
});
test("random operands and secondary restarts share ordered table consumption through cursor wrap", () => {
  const selector = secondarySelector(148);
  selector.values[148] = 4;
  selector.values[149] = 2;
  const before = JSON.stringify(selector);
  const operand = readNativeScriptOperand([0x4000002f, 200, 202], 0, selector);
  const first = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [operand.value], repeats: 2 }),
  ]);
  assert(new DataView(first.state.buffer).getInt32(0xc8, true) === 201,
    "Explicit random frame did not reach the rendered pair");
  const restarted = stepNativeSecondaryFrames(first.state, first.slots, {
    selector: operand.selector, actions: [{ id: 42, variants: [[100], [200], [300]] }],
  });
  assert(restarted.events[0].variant === 2 && restarted.events[0].sample === 2 &&
    restarted.selector.cursor === 150, "Restart did not consume the entry following operand evaluation");
  const next = readNativeScriptOperand([0x4000002f, 50, 50], 0, restarted.selector);
  assert(next.value === 50 && next.sample === 0 && next.selector.cursor === 1,
    "Fixed-range operand failed to consume the wrapped entry");
  const emitted = stepNativeSecondaryFrames(restarted.state, restarted.slots);
  assert(new DataView(emitted.state.buffer).getInt32(0xb4, true) === 300 &&
    new DataView(emitted.state.buffer).getInt32(0xc8, true) === 300 &&
    JSON.stringify(selector) === before, "Shared consumption corrupted the deferred base frame or source snapshot");
});
test("native selector initialization consumes exactly 150 shifted raw samples and preserves the explicit cursor", () => {
  let calls = 0;
  const selector = initializeNativeScriptSelector(151, () => calls++ * 4 + 3);
  assert(calls === 150 && selector.cursor === 151 && selector.values.length === 150 &&
    selector.values.every((value, i) => value === i), "Table fill count, order, shift or cursor preservation differs");
  assert(selectNativeSecondaryVariant(selector, 3).sample === 0 && calls === 150,
    "Selection refilled the table or failed to wrap an existing cursor");
});
test("native table shift matches every MSVCRT raw sample without modulo or rounding", () => {
  for (let first = 0; first <= 32767; first += 150) {
    let index = 0;
    const selector = initializeNativeScriptSelector(0, () => Math.min(32767, first + index++));
    assert(selector.values.every((value, i) => value === Math.floor(Math.min(32767, first + i) / 4)),
      `Incorrect raw-to-selector mapping at ${first}`);
  }
  const highest = initializeNativeScriptSelector(0, () => 32767);
  assert(highest.values.every(value => value === 8191), "15-bit raw values did not produce a 13-bit table");
});
test("native cursor reset consumes one new raw sample without refilling or aliasing the table", () => {
  const selector = secondarySelector(149);
  for (const [sample, expected] of [[0, 0], [3, 0], [4, 1], [599, 149], [600, 0], [32767, 91]]) {
    let calls = 0;
    const reset = resetNativeScriptSelectorCursor(selector, () => { calls++; return sample; });
    assert(calls === 1 && reset.cursor === expected && reset.values.join() === selector.values.join(),
      "Cursor reset used the wrong shift/modulo order or replaced the table");
    reset.values[0] = 999;
    assert(selector.cursor === 149 && selector.values[0] === 0, "Reset mutated its input");
  }
});
test("native selector generation and reset reject invalid samples without consuming subsequent draws", () => {
  for (const invalid of [-1, 32768, 1.5, NaN, undefined, Promise.resolve(1)]) {
    let calls = 0, rejected = false;
    try { initializeNativeScriptSelector(0, () => ++calls === 7 ? invalid : 4); } catch { rejected = true; }
    assert(rejected && calls === 7, "Invalid raw sample was accepted or extra samples were consumed after failure");
    calls = 0;
    rejected = false;
    try { resetNativeScriptSelectorCursor(secondarySelector(), () => { calls++; return invalid; }); }
    catch { rejected = true; }
    assert(rejected && calls === 1, "Reset silently accepted an invalid raw sample");
  }
  const failure = Error("Random source failed");
  let caught;
  try { initializeNativeScriptSelector(0, () => { throw failure; }); } catch (error) { caught = error; }
  assert(caught === failure, "Random source exception was swallowed or replaced");
  for (const cursor of [-1, 1.5, 0x80000000, undefined]) {
    let calls = 0, rejected = false;
    try { initializeNativeScriptSelector(cursor, () => { calls++; return 0; }); } catch { rejected = true; }
    assert(rejected && calls === 0, "Invalid cursor consumed random input");
  }
  let rejected = false;
  try { resetNativeScriptSelectorCursor({ cursor: 0, values: [] }, () => { throw Error("Unexpected sample"); }); }
  catch (error) { rejected = error.message.includes("150-value"); }
  assert(rejected, "Malformed selector was sampled before validation");
});
test("generated selector tables drive shared restart choices without drawing again on wrap", () => {
  let calls = 0;
  const nextRandom = () => { const index = calls++; return index < 150 ? index * 4 : 596; };
  let selector = resetNativeScriptSelectorCursor(initializeNativeScriptSelector(0, nextRandom), nextRandom);
  const restart = { selector, actions: [{ id: 42, variants: [[100], [200], [300]] }] };
  const state = stepNativeSecondaryFrames(ballState(), [
    secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ words: [], repeats: 2 }),
  ], restart);
  assert(calls === 151 && state.events.map(event => event.variant).join() === "2,0" &&
    state.events.map(event => event.sample).join() === "149,0" && state.selector.cursor === 1,
    "Generated table did not feed ordered native variant selection through wrap");
  selector = state.selector;
  for (let i = 0; i < 300; i++) selector = selectNativeSecondaryVariant(selector, 1).selector;
  assert(calls === 151 && selector.cursor === 1, "Repeated cycles regenerated randomness or advanced incorrectly");
});
test("secondary variant selection uses signed remainder, including negative samples selecting the first record", () => {
  for (const [sample, variant] of [[0, 0], [1, 1], [5, 2], [6, 0], [-1, 0], [-5, 0],
    [-0x80000000, 0], [0x7fffffff, 1]]) {
    const selector = secondarySelector();
    selector.values[0] = sample;
    const selected = selectNativeSecondaryVariant(selector, 3);
    assert(selected.variant === variant && selected.sample === sample &&
      selected.selector.cursor === 1 && selector.cursor === 0, "Used normalized modulo/random scaling or mutated selector");
  }
});
test("secondary selector wraps before sampling at 150 and still consumes for a single variant", () => {
  for (const [cursor, sample, next] of [[149, 149, 150], [150, 0, 1], [151, 0, 1], [0x7fffffff, 0, 1]]) {
    const selector = secondarySelector(cursor), selected = selectNativeSecondaryVariant(selector, 1);
    assert(selected.variant === 0 && selected.sample === sample && selected.selector.cursor === next,
      "Selector wrapped after the read, normalized a large cursor modulo150 or skipped a one-variant draw");
    selected.selector.values[0] = 12345;
    assert(selector.values[0] === 0, "Returned table aliases input");
  }
});
test("secondary selector rejects incomplete tables, invalid cursors and zero variants", () => {
  for (const selector of [null, secondarySelector(-1), secondarySelector(1.5),
    { cursor: 0, values: new Array(150) }, { cursor: 0, values: [0] },
    { cursor: 0, values: Array(150).fill(0x80000000) }]) {
    let rejected = false;
    try { selectNativeSecondaryVariant(selector, 2); } catch { rejected = true; }
    assert(rejected, "Invalid selector accepted");
  }
  for (const count of [0, -1, 1.5, 257, NaN]) {
    let rejected = false;
    try { selectNativeSecondaryVariant(secondarySelector(), count); } catch { rejected = true; }
    assert(rejected, "Invalid variant count accepted");
  }
});
test("secondary restart reselects a variant, retains last rendered pair and defers base prefix until next update", () => {
  const state = frameSelectionState(100, [[100, 300, 7]]);
  const slots = [secondaryScriptSlot({ cursor: 2, repeats: 2, flag: 7 })];
  const restart = { selector: secondarySelector(1), actions: [{ id: 42, variants: [[400], [500, 600]] }] };
  const before = JSON.stringify([Array.from(state), slots, restart]);
  const first = stepNativeSecondaryFrames(state, slots, restart);
  assert(first.events[0].kind === "restarted" && first.events[0].variant === 1 &&
    first.selector.cursor === 2 && first.slots[0].words.join() === "500,600" &&
    first.slots[0].cursor === 0 && first.slots[0].pendingBaseFrame && first.slots[0].referenceId === 100,
    "Restart rewound the old variant or resolved the new base too early");
  assert(first.state.every((v, i) => v === state[i]) && first.slots[0].repeats === 1,
    "Restart emitted a frame or changed retained pair/flag");
  const next = stepNativeSecondaryFrames(first.state, first.slots);
  const nextView = new DataView(next.state.buffer);
  assert(nextView.getInt32(0xb4, true) === 500 && nextView.getInt32(0xc8, true) === 500 &&
    next.slots[0].referenceId === 500 && !next.slots[0].pendingBaseFrame && next.slots[0].cursor === 1 &&
    next.selector === null, "Inferred base scan consumed the first frame twice or drew a new selector value");
  const third = stepNativeSecondaryFrames(next.state, next.slots);
  assert(third.slots[0].referenceId === 500 && new DataView(third.state.buffer).getInt32(0xc8, true) === 600,
    "New reference drifted after prefix processing");
  const completed = stepNativeSecondaryFrames(third.state, third.slots);
  assert(completed.events[0].kind === "completed" && completed.slots[0].repeats === 0, "Finite repeat did not finish");
  assert(JSON.stringify([Array.from(state), slots, restart]) === before, "Restart mutated supplied snapshots or variants");
});
test("sequence restart selects before endpoint draws and finishes preparation before selecting the next slot", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 1;
  selector.values[0] = 2;
  selector.values[1] = 1;
  selector.values[2] = 0;
  const actions = [
    { id: 42, sequenceVariants: [
      [0x40000033, 0x4000002f, 100, 100, 0x4000002f, 101, 101],
      [0x40000033, 0x4000002f, 300, 302, 0x4000002f, 303, 305],
    ] },
    { id: 43, variants: [[600], [700]] },
  ];
  const state = frameSelectionState(100, [[100, 200, 255], [100, 300, 255]]);
  const slots = [secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ actionId: 43, words: [], repeats: 2 })];
  const before = JSON.stringify([Array.from(state), slots, actions, selector]);
  const result = stepNativeSecondaryFrames(state, slots, { selector, actions });
  assert(result.events.map(event => `${event.variant}:${event.sample}`).join() === "1:1,0:0" &&
    result.slots[0].words.join() === "302,303,304" && result.slots[1].words.join() === "600" &&
    result.selector.cursor === 3, "Prepared unselected variants or selected all slots before their endpoint draws");
  assert(result.state.every((value, index) => value === state[index]) &&
    result.slots.every(slot => slot.pendingBaseFrame && slot.cursor === 0 && slot.referenceId === 100),
    "Sequence preparation emitted a frame or changed its deferred reference");
  const next = stepNativeSecondaryFrames(result.state, result.slots);
  assert(new DataView(next.state.buffer).getInt32(0xb4, true) === 302 &&
    new DataView(next.state.buffer).getInt32(0xc8, true) === 302 && next.selector === null,
    "First prepared frame was consumed twice or sampled again");
  result.slots[0].words[0] = 999;
  result.selector.values[0] = 999;
  assert(JSON.stringify([Array.from(state), slots, actions, selector]) === before,
    "Prepared output aliases the source state, inventory or selector");
});
test("repeating a sequence variant resamples only at restart rather than replaying cached endpoints", () => {
  let selector = secondarySelector();
  selector.values.fill(0);
  selector.values[4] = selector.values[5] = 1;
  const actions = [{ id: 42, sequenceVariants: [
    [0x40000033, 0x4000002f, 200, 201, 0x4000002f, 202, 203],
  ] }];
  let result = stepNativeSecondaryFrames(frameSelectionState(100),
    [secondaryScriptSlot({ words: [], repeats: 999 })], { selector, actions });
  assert(result.slots[0].words.join() === "200,201,202" && result.selector.cursor === 3 &&
    result.slots[0].repeats === 999, "Initial preparation skipped single-variant selection or repeat sentinel");
  selector = result.selector;
  for (const frame of [200, 201, 202]) {
    result = stepNativeSecondaryFrames(result.state, result.slots, { selector, actions });
    assert(result.selector === null && new DataView(result.state.buffer).getInt32(0xc8, true) === frame,
      "Playback consumed selector entries");
  }
  result = stepNativeSecondaryFrames(result.state, result.slots, { selector, actions });
  assert(result.slots[0].words.join() === "201,202,203" && result.selector.cursor === 6 &&
    result.events[0].kind === "restarted" && result.slots[0].repeats === 999,
    "Repeated variant reused stale endpoint expansion or incorrect draw ordering");
});
test("literal sequence restarts match pre-expanded variants without consuming extra selector entries", () => {
  const state = frameSelectionState(100), slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const selector = secondarySelector();
  for (const [start, end, words] of [[202, 200, [202, 201, 200]], [200, 202, [200, 201, 202]], [0, 0, [0]]]) {
    const literal = stepNativeSecondaryFrames(state, slots, { selector,
      actions: [{ id: 42, sequenceVariants: [[0x40000033, start, end]] }] });
    const prepared = stepNativeSecondaryFrames(state, slots, { selector,
      actions: [{ id: 42, variants: [words] }] });
    assert(JSON.stringify(literal) === JSON.stringify(prepared), "Literal sequence changed existing prepared-variant behavior");
  }
});
test("sequence inventory validation rejects unsupported unselected structures before reading the selector", () => {
  const invalid = [[], [0x40000063], [0x40000033], [0x40000033, 1],
    [0x40000033, 0x4000002f, 1, 1], [0x40000033, 1, 0x4000002f, 2],
    [0x40000033, 1, 2, 0x4000002f, 1], [0x40000033, -1, 1], [0x40000033, 1, 0x40000063],
    [0x40000033, 0x4000002f, NaN, 1, 2], new Array(3), Array(4097).fill(1)];
  for (const bad of invalid) {
    const actions = [{ id: 42, sequenceVariants: [[0x40000033, 1, 2], bad] }];
    let rejected = false;
    try {
      stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ words: [], repeats: 2 })], {
        actions, get selector() { throw Error("Selector read before validation"); },
      });
    } catch (error) { rejected = !error.message.includes("Selector read"); }
    assert(rejected, "Unsupported unselected structure was ignored or evaluated with a selector");
  }
});
test("unselected random endpoint results are not evaluated or charged against the selected expansion budget", () => {
  const variants = [[0x40000033, 0x4000002f, -1, -1, 100],
    [0x40000033, 0, 4096], [0x40000033, 100, 101]];
  const result = stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ words: [], repeats: 2 })], {
    selector: secondarySelector(2), actions: [{ id: 42, sequenceVariants: variants }],
  });
  assert(result.events[0].variant === 2 && result.selector.cursor === 3 && result.slots[0].words.join() === "100,101",
    "Evaluated an unselected random endpoint or expanded an unselected oversized sequence");
});
test("selected sequence failures discard earlier slot changes and intermediate selector draws", () => {
  for (const sequence of [[0x40000033, 0x4000002f, -1, -1, 100],
    [0x40000033, 0x4000002f, 0, 0, 4096]]) {
    const state = frameSelectionState(100);
    const slots = [secondaryScriptSlot({ words: [], repeats: 2 }),
      secondaryScriptSlot({ actionId: 43, words: [], repeats: 2 })];
    const restart = { selector: secondarySelector(), actions: [
      { id: 42, sequenceVariants: [[0x40000033, 0x4000002f, 200, 200, 201]] },
      { id: 43, sequenceVariants: [sequence] },
    ] };
    const before = JSON.stringify([Array.from(state), slots, restart]);
    let rejected = false;
    try { stepNativeSecondaryFrames(state, slots, restart); } catch { rejected = true; }
    assert(rejected && JSON.stringify([Array.from(state), slots, restart]) === before,
      "A failed selected sequence returned a partial update or mutated caller state");
  }
});
test("sequence restart inventories enforce exclusive formats and exact variant and frame limits", () => {
  const sequence = [0x40000033, 0, 4095], slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const valid = stepNativeSecondaryFrames(ballState(), slots, { selector: secondarySelector(),
    actions: [{ id: 42, sequenceVariants: Array.from({ length: 256 }, () => sequence) }] });
  assert(valid.slots[0].words.length === 4096 && valid.slots[0].words.at(-1) === 4095,
    "Exact sequence variant/frame budget rejected");
  for (const action of [
    { id: 42, variants: [[100]], sequenceVariants: [sequence] },
    { id: 42, sequenceVariants: null }, { id: 42, sequenceVariants: [] },
    { id: 42, sequenceVariants: new Array(1) },
    { id: 42, sequenceVariants: Array(257).fill(sequence) },
  ]) {
    let rejected = false;
    try { stepNativeSecondaryFrames(ballState(), slots, { selector: secondarySelector(), actions: [action] }); }
    catch { rejected = true; }
    assert(rejected, "Ambiguous or oversized sequence inventory was accepted");
  }
});
test("multiple secondary restarts share selector order and wrap across slots", () => {
  const selector = secondarySelector(149);
  const restart = { selector, actions: [
    { id: 42, variants: [[100], [200], [300]] }, { id: 43, variants: [[400], [500]] },
  ] };
  const result = stepNativeSecondaryFrames(ballState(), [
    secondaryScriptSlot({ words: [], repeats: 999 }),
    secondaryScriptSlot({ actionId: 43, words: [], repeats: 1000 }),
  ], restart);
  assert(result.events.map(e => `${e.variant}:${e.sample}`).join() === "2:149,0:0" &&
    result.selector.cursor === 1 && result.slots.every(slot => slot.repeats === 999),
    "Each slot used its own cursor, sample ordering changed or repeat sentinel was lost");
  result.slots[0].words[0] = 9999;
  assert(restart.actions[0].variants[2][0] === 300 && selector.cursor === 149, "Restart output retained mutable inventory");
});
test("secondary restart inputs remain lazy when streams advance, are inactive or complete", () => {
  const restart = { get actions() { throw Error("Unused action inventory read"); },
    get selector() { throw Error("Unused selector read"); } };
  const output = stepNativeSecondaryFrames(ballState(), [
    secondaryScriptSlot(), secondaryScriptSlot({ referenceId: -1 }), secondaryScriptSlot({ words: [] }),
  ], restart);
  assert(output.selector === null && output.events.map(e => e.kind).join() === "frame,inactive,completed",
    "Nonrestart paths read action selection inputs");
});
test("secondary restart rejects missing actions, ambiguous inventories and unprepared variants without partial results", () => {
  const valid = { selector: secondarySelector(), actions: [{ id: 42, variants: [[200]] }] };
  const invalid = [
    {}, { ...valid, actions: [] }, { ...valid, actions: [{ id: 43, variants: [[200]] }] },
    { ...valid, actions: [valid.actions[0], valid.actions[0]] },
    { ...valid, selector: secondarySelector(-1) },
  ];
  for (const variants of [[], [[]], [[-1]], [[200, 0x40000000]], [[200], [0x4000002f]],
    new Array(1), [new Array(1)], [Array(4097).fill(200)]]) {
    invalid.push({ ...valid, actions: [{ id: 42, variants }] });
  }
  for (const restart of invalid) {
    const state = frameSelectionState(100), slots = [secondaryScriptSlot(), secondaryScriptSlot({ words: [], repeats: 2 })];
    const before = JSON.stringify([Array.from(state), slots, restart]);
    let rejected = false;
    try { stepNativeSecondaryFrames(state, slots, restart); } catch { rejected = true; }
    assert(rejected && JSON.stringify([Array.from(state), slots, restart]) === before,
      "Invalid restart silently succeeded, fell back to an action or mutated earlier slot state");
  }
});
test("pending secondary base prefixes reject invalid frame streams and cursor states", () => {
  for (const patch of [{ words: [] }, { words: [-1] }, { cursor: 1 }, { pendingBaseFrame: 1 }]) {
    let rejected = false;
    try { stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ pendingBaseFrame: true, ...patch })]); }
    catch { rejected = true; }
    assert(rejected, "Invalid deferred prefix state was accepted");
  }
});
test("reselected secondary variant flows through composition, retains restart geometry and removes it after completion", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 900] }, cache = new NativeFrameBoundsCache();
  let state = frameSelectionState(700), slots = [secondaryScriptSlot({ referenceId: 12, words: [900], repeats: 2, flag: 1 })];
  let selector = secondarySelector(1);
  const actions = [{ id: 42, variants: [[12], [700, 900]] }];
  const poses = [], events = [], hits = [];
  for (let tick = 0; tick < 5; tick++) {
    const step = stepNativeSecondaryFrames(state, slots, { actions, selector });
    state = step.state;
    slots = step.slots;
    selector = step.selector ?? selector;
    const selection = nativeFrameSelection(source, state), timeline = source.frames.map(() => []);
    timeline[selection.primary] = selection.secondaryFrames;
    const prepared = prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline });
    poses.push(prepared.rawFrames[0]);
    events.push(step.events[0].kind);
    hits.push(cache.query(state, () => nativeFrameBounds(prepared, 0).computed).cacheHit);
  }
  assert(events.join() === "frame,restarted,frame,frame,completed" && hits[1],
    "Restart changed rendered state or emitted a frame too soon");
  assert(JSON.stringify(poses[0]) === JSON.stringify(poses[1]) &&
    JSON.stringify(poses[2]) === JSON.stringify(source.rawFrames[0]) &&
    JSON.stringify(poses[3]) === JSON.stringify(source.rawFrames[2]) &&
    JSON.stringify(poses[4]) === JSON.stringify(source.rawFrames[0]), "Reselected base/target IDs did not reach composition");
});
test("secondary frame stepping emits one token per slot and completes only on the next call", () => {
  const input = frameSelectionState(100), slot = secondaryScriptSlot();
  const first = stepNativeSecondaryFrames(input, [slot]);
  const second = stepNativeSecondaryFrames(first.state, first.slots);
  const third = stepNativeSecondaryFrames(second.state, second.slots);
  const fourth = stepNativeSecondaryFrames(third.state, third.slots);
  const pair = state => [0xb4, 0xc8].map(at => new DataView(state.buffer).getInt32(at, true));
  assert(JSON.stringify([pair(first.state), pair(second.state), pair(third.state)]) === "[[100,200],[100,300],[-1,-1]]",
    "Last frame was cleared immediately or reference drifted to the previous target");
  assert(first.slots[0].cursor === 1 && second.slots[0].cursor === 2 && second.slots[0].repeats === 1 &&
    third.slots[0].cursor === 2 && third.slots[0].repeats === 0 &&
    third.slots[0].referenceId === -1 && third.slots[0].actionId === -1, "Cursor/repeat/completion fields differ");
  assert(first.state[0xdc] === 255 && second.state[0xdc] === 255 && third.state[0xdc] === 0 &&
    fourth.events[0].kind === "inactive" && fourth.slots[0].repeats === 0, "Completion did not clear flag or inactive slot kept decrementing");
  assert(slot.cursor === 0 && new DataView(input.buffer).getInt32(0xc8, true) === -1, "Input snapshots were mutated");
});
test("secondary slots advance independently in slot order and copy flags even for inactive slots", () => {
  const state = frameSelectionState(100, [[12, 13], [14, 15], [16, 17], [18, 19], [20, 21]]);
  const result = stepNativeSecondaryFrames(state, [
    secondaryScriptSlot({ words: [201] }),
    secondaryScriptSlot({ referenceId: -2, flag: 7, words: [0x4000002f], repeats: 99 }),
    secondaryScriptSlot({ words: [], flag: 9 }),
    secondaryScriptSlot({ words: [500, 600], cursor: 1, flag: 0 }),
    secondaryScriptSlot({ referenceId: -1, flag: 128 }),
  ]);
  assert(result.events.map(event => `${event.slot}:${event.kind}`).join() ===
    "0:frame,1:inactive,2:completed,3:frame,4:inactive", "Slots were reordered or processed as one queue");
  assert([0, 1, 2, 3, 4].map(i => result.state[0xdc + i]).join() === "255,7,0,0,128",
    "Post-loop flag copy omitted inactive slots");
  const view = new DataView(result.state.buffer);
  assert(view.getInt32(0xc8 + 4, true) === 15 && view.getInt32(0xb4 + 4, true) === 14 &&
    view.getInt32(0xc8 + 12, true) === 600 && result.slots[1].repeats === 99,
    "Inactive pair was cleared or an active cursor was ignored");
});
test("secondary stepping writes only counted slot pairs and flag bytes and respects offset views", () => {
  const storage = Uint8Array.from({ length: 0x144 }, (_, i) => i & 255), input = storage.subarray(8, 0x13c);
  const before = new Uint8Array(input);
  const result = stepNativeSecondaryFrames(input, [secondaryScriptSlot()]);
  for (let i = 0; i < input.length; i++) {
    assert(input[i] === before[i], "Input subview changed");
    if (!(i >= 0xb4 && i < 0xb8) && !(i >= 0xc8 && i < 0xcc) && i !== 0xdc) {
      assert(result.state[i] === before[i], `Uncounted state byte ${i} changed`);
    }
  }
  assert(new DataView(result.state.buffer).getInt32(0xb4, true) === 100, "Subview offset was ignored");
  const empty = stepNativeSecondaryFrames(input, []);
  assert(empty.state !== input && empty.state.every((v, i) => v === input[i]) && empty.events.length === 0,
    "Zero-slot loop changed state");
});
test("secondary end checks use cursor >= length and signed wrapping repeat subtraction", () => {
  for (const [repeats, expected] of [[1, 0], [0, -1], [-1, -2], [-2147483647, -2147483648]]) {
    const result = stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ cursor: 0x7fffffff, repeats })]);
    assert(result.events[0].kind === "completed" && result.slots[0].repeats === expected,
      "End check required exact length or repeat arithmetic did not match signed subtraction");
  }
});
test("secondary repeats require native reselection, including sentinel 999 and signed underflow", () => {
  for (const [repeats, remaining] of [[2, 1], [999, 999], [1000, 999], [-0x80000000, 0x7fffffff]]) {
    const state = frameSelectionState(100), slot = secondaryScriptSlot({ words: [], repeats });
    const before = JSON.stringify([Array.from(state), slot]);
    let message = "";
    try { stepNativeSecondaryFrames(state, [slot]); } catch (error) { message = error.message; }
    assert(message.includes("action reselection for action 42") && message.includes(`repeat count ${remaining}`),
      "Repeat was rewound, treated as completion or lost native sentinel handling");
    assert(JSON.stringify([Array.from(state), slot]) === before, "Restart rejection partially mutated input");
  }
});
test("secondary prepared streams reject hidden commands and truncated random tokens atomically", () => {
  for (const word of [0x40000000, 0x4000002f, 0x4000003e, 0x7fffffff]) {
    const state = frameSelectionState(100), slots = [secondaryScriptSlot(), secondaryScriptSlot({ words: [200, word] })];
    const before = JSON.stringify([Array.from(state), slots]);
    let message = "";
    try { stepNativeSecondaryFrames(state, slots); } catch (error) { message = error.message; }
    const expected = word === 0x4000002f ? "requires two following literal signed bounds" : "unsupported control words";
    assert(message.includes(expected) && JSON.stringify([Array.from(state), slots]) === before,
      "Unreached control word was ignored or earlier slot writes leaked");
  }
});
test("negative plain tokens are stored and then skipped by geometry selection, not treated as script completion", () => {
  const source = { frames: [[]], resourceFrameIds: [100] };
  const step = stepNativeSecondaryFrames(frameSelectionState(100), [secondaryScriptSlot({ words: [-12] })]);
  assert(step.events[0].kind === "frame" && step.events[0].targetId === -12 &&
    step.slots[0].referenceId === 100 && step.slots[0].cursor === 1 &&
    nativeFrameSelection(source, step.state).secondaryFrames.length === 0,
    "Signed plain token was misclassified as a command or end marker");
});
test("secondary slot and stream validation rejects sparse, oversized and invalid values", () => {
  const invalidSlots = [null, new Array(1), Array(6).fill(secondaryScriptSlot())];
  for (const patch of [{ words: new Array(2) }, { words: [NaN] }, { words: Array(4097).fill(1) },
    { cursor: -1 }, { cursor: 1.5 }, { repeats: 0x80000000 }, { actionId: undefined },
    { referenceId: "100" }, { flag: true }, { flag: 256 }]) invalidSlots.push([secondaryScriptSlot(patch)]);
  for (const slots of invalidSlots) {
    let rejected = false;
    try { stepNativeSecondaryFrames(ballState(), slots); } catch { rejected = true; }
    assert(rejected, "Invalid slot snapshot succeeded");
  }
  let rejected = false;
  try { stepNativeSecondaryFrames(new Uint8Array(0xe4), []); } catch { rejected = true; }
  assert(rejected, "Truncated state was accepted");
  const original = secondaryScriptSlot(), output = stepNativeSecondaryFrames(ballState(), [original]);
  output.slots[0].words[0] = 999;
  output.slots[0].cursor = 999;
  assert(original.words[0] === 200 && original.cursor === 0, "Returned script state aliases caller storage");
});
test("secondary script frame, exhaustion and inactive states feed composition and cache without guessed pairs", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 900] };
  let state = frameSelectionState(700), slots = [secondaryScriptSlot({ referenceId: 12, words: [900], flag: 1 })];
  const cache = new NativeFrameBoundsCache(), applied = [];
  for (let tick = 0; tick < 3; tick++) {
    const step = stepNativeSecondaryFrames(state, slots);
    state = step.state;
    slots = step.slots;
    const selection = nativeFrameSelection(source, state);
    const timeline = source.frames.map(() => []);
    timeline[selection.primary] = selection.secondaryFrames;
    const prepared = prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline });
    applied.push(prepared.secondaryFrameStats.applied);
    const query = cache.query(state, () => nativeFrameBounds(prepared, selection.primary).computed);
    assert(query.cacheHit === (tick === 2), "Completion and later inactive state produced incorrect cache reuse");
    assert(prepared.rawFrames[0][0].join() === (tick === 0 ? "12,24,36" : "10,20,30"),
      "Completed secondary script kept deforming the primary pose");
  }
  assert(applied.join() === "1,0,0", "Script output was not wired through selection and composition");
});
test("native frame selection resolves resource IDs rather than local indices and keeps slot order", () => {
  const model = { frames: [[], [], []], resourceFrameIds: [700, 12, 900] };
  const state = frameSelectionState(900, [[12, 900, 0], [-1, 9999, 0], [9999, 9999, 1], [700, 12, 255]]);
  const before = Array.from(state), result = nativeFrameSelection(model, state);
  assert(result.primary === 2 && result.primaryId === 900, "Primary resource ID was treated as a local index");
  assert(JSON.stringify(result.secondaryFrames) ===
    '[{"slot":0,"reference":1,"target":2,"unrotated":false},{"slot":3,"reference":0,"target":1,"unrotated":true}]',
    "Active pairs were reordered or a nonzero flag was treated as false");
  assert(JSON.stringify(result.skipped) ===
    '[{"slot":1,"reason":"negative"},{"slot":2,"reason":"equal"},{"slot":4,"reason":"negative"}]',
    "Skipped slot evidence was lost");
  const storage = new Uint8Array(0x144), subview = storage.subarray(8, 0x13c);
  subview.set(state);
  assert(JSON.stringify(nativeFrameSelection(model, subview)) === JSON.stringify(result) &&
    state.every((v, i) => v === before[i]), "Selection ignored byte offsets or mutated input");
});
test("native negative and equal secondary IDs skip before imported-resource lookup", () => {
  const model = { frames: [[]], resourceFrameIds: [100] };
  const result = nativeFrameSelection(model, frameSelectionState(100,
    [[-1, 9999], [9999, -2], [9999, 9999], [-0x80000000, -0x80000000], [100, 100]]));
  assert(result.secondaryFrames.length === 0 &&
    result.skipped.map(row => row.reason).join() === "negative,negative,equal,negative,equal",
    "Inactive slots attempted resolution or used the wrong skip precedence");
});
test("missing imports are explicit unknown availability errors, never native missing-resource skips", () => {
  const model = { frames: [[], []], resourceFrameIds: [100, 200] };
  for (const [primary, slots, missing] of [[0, [], 0], [-1, [], -1], [999, [], 999],
    [100, [[999, 200]], 999], [100, [[200, 999]], 999]]) {
    let message = "";
    try { nativeFrameSelection(model, frameSelectionState(primary, slots)); } catch (error) { message = error.message; }
    assert(message.includes(`Native frame ${missing}`) && message.includes("availability is unknown"),
      "Unimported frame was guessed, silently skipped or substituted by index");
  }
});
test("native frame selection rejects ambiguous or incomplete resource inventories", () => {
  for (const ids of [undefined, [], [100], [100, 100], [100, -1], [100, 0x80000000], [100, 1.5], new Array(2)]) {
    let rejected = false;
    try { nativeFrameSelection({ frames: [[], []], resourceFrameIds: ids, frameIds: [100, 200] }, frameSelectionState(100)); }
    catch { rejected = true; }
    assert(rejected, "Invalid inventory was accepted or legacy labels supplied a guessed fallback");
  }
  let rejected = false;
  try { nativeFrameSelection({ frames: [[]], resourceFrameIds: [100] }, new Uint8Array(0xe4)); } catch { rejected = true; }
  assert(rejected, "Truncated BallState was accepted");
});
test("state-selected resource pairs feed native composition and size records without source mutation", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 900] }, before = JSON.stringify(source);
  const selected = nativeFrameSelection(source, frameSelectionState(700, [[12, 900, 9]]));
  const timeline = source.frames.map(() => []);
  timeline[selected.primary] = selected.secondaryFrames;
  const result = prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline });
  assert(JSON.stringify(result.rawFrames[0]) === "[[12,24,36],[24,20,30],[38,20,30]]" &&
    result.frameRadii[0].join() === "8,7,6" && result.secondaryFrameStats.applied === 1,
    "Resolved native IDs did not reach raw composition and native radii");
  assert(JSON.stringify(source) === before, "Selection/composition mutated the imported inventory");
});
test("composition uses imported resource identity while retaining legacy explicit-pair behavior", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 12] };
  const skipped = prepareBodyModel(source, secondaryOptions);
  assert(skipped.secondaryFrameStats.applied === 0 &&
    JSON.stringify(skipped.rawFrames) === JSON.stringify(source.rawFrames), "Same resource was composed as distinct frame indices");
  source.resourceFrameIds = [700, 12, 900];
  source.frameIds = [0, 1, 1];
  assert(prepareBodyModel(source, secondaryOptions).secondaryFrameStats.applied === 1,
    "Legacy trace labels overrode explicit imported resource identity");
  const malformed = { ...source, resourceFrameIds: [700] };
  let rejected = false;
  try { prepareBodyModel(malformed, secondaryOptions); } catch { rejected = true; }
  assert(rejected, "Composition accepted incomplete resource identities");
});
const nativeLookOutput = { headRotation: [-128, 64, 128],
  eyelids: { leftClosure: 123, rightClosure: -17, leftSlant: 11, rightSlant: -22 },
  gaze: { mode: 1, x: -32767, y: 32767 } };
test("look outputs use exact native head, asymmetric eye and iris field offsets", () => {
  const state = Uint8Array.from({ length: 0x134 }, (_, i) => i & 255);
  const before = new Uint8Array(state), patched = withNativeLookState(state, nativeLookOutput);
  const fields = [[0x54, -128], [0x58, 64], [0x5c, 128], [0x60, 11], [0x64, -22],
    [0x70, -17], [0x74, 123], [0x80, -32767], [0x84, 32767], [0x88, 1]];
  const view = new DataView(patched.buffer), touched = new Set();
  for (const [offset, expected] of fields) {
    assert(view.getInt32(offset, true) === expected, `Incorrect look output at ${offset}`);
    for (let byte = offset; byte < offset + 4; byte++) touched.add(byte);
  }
  for (let byte = 0; byte < state.length; byte++) {
    assert(state[byte] === before[byte], "Look patch mutated the input snapshot");
    if (!touched.has(byte)) assert(patched[byte] === before[byte], `Unrelated byte ${byte} changed`);
  }
  const look = readNativeLookState(patched);
  assert(look.headRotation.join() === "-128,64,128" &&
    Object.keys(nativeLookOutput.eyelids).every(key => look.eyelids[key] === nativeLookOutput.eyelids[key]) &&
    Object.keys(nativeLookOutput.gaze).every(key => look.gaze[key] === nativeLookOutput.gaze[key]), "Decoded field roles differ");
});
test("look snapshot reads respect byte offsets and expose no mutable aliases", () => {
  const storage = new Uint8Array(0x144).fill(0xaa), subview = storage.subarray(8, 0x13c);
  subview.set(withNativeLookState(ballState(), nativeLookOutput));
  const decoded = readNativeLookState(subview), output = withNativeLookState(subview, decoded);
  decoded.headRotation[0] = 0;
  decoded.eyelids.leftClosure = 0;
  decoded.gaze.x = 0;
  assert(readNativeLookState(output).headRotation[0] === -128 &&
    readNativeLookState(subview).eyelids.leftClosure === 123 && storage[7] === 0xaa &&
    storage[0x13c] === 0xaa, "Snapshot or decoded output retained mutable storage");
});
test("look field serialization is lossless signed32 storage rather than renderer clamping", () => {
  for (const value of [-0x80000000, 0x7fffffff]) {
    const look = { headRotation: [value, value, value],
      eyelids: { leftClosure: value, rightClosure: value, leftSlant: value, rightSlant: value },
      gaze: { mode: value, x: value, y: value } };
    const encoded = withNativeLookState(ballState(), look), decoded = readNativeLookState(encoded);
    assert(decoded.headRotation.every(v => v === value) && Object.values(decoded.eyelids).every(v => v === value) &&
      Object.values(decoded.gaze).every(v => v === value), "Native outputs were normalized or clamped");
    assert(withNativeLookState(encoded, decoded).every((v, i) => v === encoded[i]), "Signed storage did not round trip");
    let rejected = false;
    try { irisGazeOffset([0, 0], decoded.gaze); } catch { rejected = true; }
    assert(rejected, "Lossless decoding bypassed the renderer's narrower gaze domain");
  }
});
test("look fields require complete dense outputs, including inactive iris offsets", () => {
  const invalid = [null, {}, { ...nativeLookOutput, headRotation: new Array(3) },
    { ...nativeLookOutput, headRotation: [0, 0] },
    { ...nativeLookOutput, gaze: { mode: 2, x: 0 } },
    { ...nativeLookOutput, eyelids: { ...nativeLookOutput.eyelids, rightSlant: undefined } }];
  for (const value of [0x80000000, -0x80000001, 1.5, NaN, Infinity, "1"]) {
    invalid.push({ ...nativeLookOutput, gaze: { ...nativeLookOutput.gaze, x: value } });
  }
  for (const look of invalid) {
    let rejected = false;
    try { withNativeLookState(ballState(), look); } catch { rejected = true; }
    assert(rejected, "Partial or noninteger look output was accepted");
  }
  for (const state of [null, [], new Uint8Array(0xe4), new Uint8Array(0x135)]) {
    for (const operation of [() => readNativeLookState(state), () => withNativeLookState(state, nativeLookOutput)]) {
      let rejected = false;
      try { operation(); } catch { rejected = true; }
      assert(rejected, "Invalid state packet was accepted by the look bridge");
    }
  }
});
test("eyelid-only output changes drive cache misses and rectangle resizing without cache invalidation", () => {
  const cache = new NativeFrameBoundsCache();
  const previous = withNativeLookState(ballState(), nativeLookOutput);
  cache.query(previous, () => cacheBounds);
  const current = withNativeLookState(previous, { ...nativeLookOutput,
    eyelids: { ...nativeLookOutput.eyelids, leftClosure: 99 } });
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous, cache,
    computeBounds: () => cacheBounds });
  assert(result.changed && !result.currentQuery.cacheHit &&
    JSON.stringify(result.drawRect) === '{"left":100,"top":100,"right":164,"bottom":124}',
    "Equal Cartesian geometry bypassed changed eye state or retained stale extents");
  assert(cache.query(previous).cacheHit, "Look update cleared still-valid old cache entries");
});
test("inactive gaze offsets still participate in the native state cache key", () => {
  const a = withNativeLookState(ballState(), { ...nativeLookOutput, gaze: { mode: 2, x: 0, y: 0 } });
  const b = withNativeLookState(a, { ...readNativeLookState(a), gaze: { mode: 2, x: 9, y: -4 } });
  assert(irisGazeOffset([7, 8], readNativeLookState(a).gaze).join() === "0,0" &&
    irisGazeOffset([7, 8], readNativeLookState(b).gaze).join() === "0,0" &&
    !nativeBallStatesEqual(a, b), "Rendered gaze equivalence was substituted for key equality");
  const cache = new NativeFrameBoundsCache();
  cache.query(a, () => cacheBounds);
  assert(!cache.query(b, () => cacheBounds).cacheHit && cache.query(a).cacheHit, "Inactive output bytes were dropped from lookup");
});
test("normal-update eyelid outputs bridge into state keys without applying targets on skipped calls", () => {
  const trace = petEyelidUpdateTrace(neutralEyes, { ...neutralEyes, leftClosure: 100, rightClosure: 100 },
    [{ shellFrame: 7, scriptResults: [0] }, { shellFrame: 7, scriptResults: [0] }, { shellFrame: 8, scriptResults: [0] }],
    { ...petEyeOptions, initialCountdown: 20 });
  const packets = trace.map(update => withNativeLookState(ballState(), { ...nativeLookOutput, eyelids: update.eyes }));
  assert(trace[1].scriptCalls[0].skipped && nativeBallStatesEqual(packets[0], packets[1]) &&
    !nativeBallStatesEqual(packets[1], packets[2]), "Skipped script call advanced stored eye outputs");
  for (let index = 0; index < trace.length; index++) {
    const decoded = readNativeLookState(packets[index]);
    assert(Object.keys(neutralEyes).every(key => decoded.eyelids[key] === trace[index].eyes[key]),
      "Target values replaced the actual post-update eye outputs");
  }
});
test("native state equality compares every key byte and ignores the entire trailing record", () => {
  const state = ballState();
  for (let byte = 0; byte < 0x134; byte++) {
    const other = new Uint8Array(state);
    other[byte] ^= 1;
    assert(nativeBallStatesEqual(state, other) === (byte >= 0xe4), `Incorrect comparison boundary at ${byte}`);
  }
  const storage = new Uint8Array(0x144), subview = storage.subarray(8, 0x13c);
  subview.set(state);
  assert(nativeBallStatesEqual(state, subview), "Byte offset was ignored");
});
test("native bounds cache fills slots 1,2,3,0 and hits do not promote replacement order", () => {
  const cache = new NativeFrameBoundsCache(), states = [0, 1, 2, 3, 4].map(ballState);
  const misses = states.slice(0, 4).map(state => cache.query(state, () => cacheBounds));
  assert(misses.map(result => result.slot).join() === "1,2,3,0" && misses.every(result => !result.cacheHit),
    "Cache did not start empty at native cursor zero");
  for (const [frame, slot] of [[0, 1], [1, 2]]) {
    const hit = cache.query(states[frame]);
    assert(hit.cacheHit && hit.slot === slot, "Resident state missed or moved");
  }
  assert(cache.query(states[4], () => cacheBounds).slot === 1, "Hit advanced the miss cursor");
  assert(cache.query(states[2]).cacheHit, "Unrelated resident was evicted");
  const evicted = cache.query(states[0], () => cacheBounds);
  assert(!evicted.cacheHit && evicted.slot === 2, "Recently hit slot was protected as if this were LRU");
});
test("cache hits restore signed-short bounds into the caller's offset byte view", () => {
  const storage = new Uint8Array(0x144).fill(0xaa), state = storage.subarray(8, 0x13c);
  state.set(ballState());
  const cache = new NativeFrameBoundsCache();
  const wide = { left: 9994, top: -32837, right: 32836, bottom: -9994 };
  const fresh = cache.query(state, () => wide);
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  assert(!fresh.cacheHit && view.getInt32(0x108, true) === -32837, "Miss narrowed the fresh field");
  state[0xe4] = 99;
  state[0x120] = 0;
  const hit = cache.query(state);
  assert(hit.cacheHit && JSON.stringify(hit.bounds) === '{"left":9994,"top":32699,"right":-32700,"bottom":-9994}',
    "Tail bytes affected lookup or cached shorts were not sign-extended");
  for (const [index, field] of ["left", "top", "right", "bottom"].entries()) {
    assert(view.getInt32(0x104 + 4 * index, true) === hit.bounds[field], "Bound field offset/endian differs");
  }
  assert(storage[7] === 0xaa && storage[0x13c] === 0xaa && state[0x103] === 0 &&
    state[0x114] === 0 && state[0xe4] === 99, "Query changed unrelated bytes");
});
test("cache captures the pre-generation key rather than rewritten transform fields", () => {
  const cache = new NativeFrameBoundsCache(), state = ballState(), original = new Uint8Array(state);
  const compute = working => {
    new DataView(working.buffer, working.byteOffset).setInt32(0x4c, 123, true);
    return cacheBounds;
  };
  assert(cache.query(state, compute).slot === 1, "First miss slot differs");
  const second = cache.query(state, compute);
  assert(!second.cacheHit && second.slot === 2, "Mutated state matched a post-generation key");
  assert(cache.query(state).cacheHit && cache.query(original).slot === 1, "Original or rewritten key was lost");
});
test("cache key and rectangle storage do not alias callers or returned samples", () => {
  const cache = new NativeFrameBoundsCache(), state = ballState(), bounds = { ...cacheBounds };
  const fresh = cache.query(state, () => bounds);
  bounds.left = 1000;
  fresh.bounds.top = 1000;
  state[0] = 99;
  const hit = cache.query(ballState());
  assert(hit.cacheHit && JSON.stringify(hit.bounds) === JSON.stringify(cacheBounds), "Cache retained mutable input");
  hit.bounds.right = 999;
  assert(cache.query(ballState()).bounds.right === 16, "Hit exposed cache storage");
});
test("explicit cache invalidation clears all residents without resetting the replacement cursor", () => {
  const cache = new NativeFrameBoundsCache();
  for (const frame of [0, 1, 2]) cache.query(ballState(frame), () => cacheBounds);
  cache.invalidate();
  for (const [frame, slot] of [[0, 0], [1, 1], [2, 2]]) {
    const result = cache.query(ballState(frame), () => cacheBounds);
    assert(!result.cacheHit && result.slot === slot, "Invalidation retained a key or reset the cursor");
  }
});
test("invalid snapshots and failed computations do not create cache entries or consume slots", () => {
  const cache = new NativeFrameBoundsCache();
  for (const state of [null, [], new Uint8Array(0xe4), new Uint8Array(0x135), new Int8Array(0x134)]) {
    let rejected = false;
    try { cache.query(state, () => cacheBounds); } catch { rejected = true; }
    assert(rejected, "Invalid snapshot accepted");
  }
  const failure = Error("Geometry failed");
  const computes = [undefined, () => null, () => ({ ...cacheBounds, right: 0x80000000 }),
    () => Promise.resolve(cacheBounds), () => cache.query(ballState(), () => cacheBounds),
    () => cache.invalidate(), () => { throw failure; }];
  for (const compute of computes) {
    let error;
    try { cache.query(ballState(), compute); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Failed computation silently succeeded");
    if (compute === computes.at(-1)) assert(error === failure, "Computation error was swallowed or replaced");
  }
  const result = cache.query(ballState(), () => cacheBounds);
  assert(!result.cacheHit && result.slot === 1, "Failed computation partially committed the cache");
});
test("state-driven rectangle equality skips glue, cache and transforms even when tail fields differ", () => {
  const current = ballState(), previous = new Uint8Array(current);
  new DataView(current.buffer).setInt32(0xa0, 0, true);
  new DataView(previous.buffer).setInt32(0xa0, 0, true);
  previous[0x104] = 99;
  current[0x50] = previous[0x50] = 7;
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous,
    get cache() { throw Error("Skipped cache read"); } });
  assert(!result.changed && result.currentQuery === null && result.previousQuery === null &&
    JSON.stringify(result.drawRect) === JSON.stringify(lookDrawRect), "Equal key performed rectangle work");
  assert(result.currentState !== current && result.previousState !== previous &&
    result.previousState[0x50] === 7 && result.previousState[0x104] === 99, "Equality gate changed state");
});
test("state-driven rectangle queries current then rebased previous and restores transform fields", () => {
  const current = ballState(1), previous = ballState(0), calls = [];
  for (const [state, fields] of [[current, [10, 20, 30, 40]], [previous, [1, 2, 3, 4]]]) {
    const view = new DataView(state.buffer);
    fields.forEach((value, index) => view.setInt32(0x40 + 4 * index, value, true));
  }
  previous[0x50] = 7;
  const before = JSON.stringify([Array.from(current), Array.from(previous)]);
  const result = moveNativeDrawRectFromStates({ left: 100, top: 200, right: 999, bottom: 999 }, {
    currentState: current, previousState: previous, cache: new NativeFrameBoundsCache(),
    computeBounds: state => {
      const view = new DataView(state.buffer);
      calls.push([view.getInt32(0, true), ...[0x40, 0x44, 0x48, 0x4c].map(at => view.getInt32(at, true)), state[0x50]]);
      if (!state[0x50]) view.setInt32(0x4c, 99, true);
      return view.getInt32(0, true) === 1 ? { left: -20, top: 5, right: 70, bottom: 60 } :
        { left: -10, top: -20, right: 50, bottom: 40 };
    },
  });
  assert(JSON.stringify(calls) === "[[1,10,20,30,40,0],[0,10,20,30,99,1]]", "Query order or current transform rebasing differs");
  assert(JSON.stringify(result.drawRect) === '{"left":90,"top":225,"right":180,"bottom":280}', "Cached query bounds were not applied");
  const restored = new DataView(result.previousState.buffer);
  assert([0x40, 0x44, 0x48, 0x4c].map(at => restored.getInt32(at, true)).join() === "1,2,3,4" &&
    result.previousState[0x50] === 0 && restored.getInt32(0x108, true) === -20, "Restoration lost fields or bound side effects");
  assert(new DataView(result.currentState.buffer).getInt32(0x4c, true) === 99 &&
    JSON.stringify([Array.from(current), Array.from(previous)]) === before, "Output mutation leaked into input snapshots");
});
test("state-driven rectangle uses a real miss followed by a prewarmed rebased cache hit", () => {
  const cache = new NativeFrameBoundsCache(), previous = ballState(), current = ballState(1);
  const rebased = new Uint8Array(previous);
  rebased[0x50] = 1;
  cache.query(rebased, () => ({ left: 9994, top: -32837, right: 32836, bottom: -9994 }));
  let calls = 0;
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous, cache,
    computeBounds: () => { calls++; return cacheBounds; } });
  assert(calls === 1 && !result.currentQuery.cacheHit && result.previousQuery.cacheHit, "Rebased query missed its resident state");
  assert(JSON.stringify(result.drawRect) === '{"left":-9942,"top":-32607,"right":-9878,"bottom":-32583}',
    "Movement used fresh rather than cache-restored previous minima");
});
test("state-driven head feedback keeps neck gaze stable through a cache-backed round trip", () => {
  const source = lookGeometryModel(), turned = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  const models = [source, turned], cache = new NativeFrameBoundsCache();
  const computeBounds = state => nativeFrameBounds(models[new DataView(state.buffer).getInt32(0, true)], 0).computed;
  let previous = ballState(), rect = { left: 100, top: 100, right: 164, bottom: 124 };
  cache.query(previous, computeBounds);
  for (const frame of [1, 0]) {
    const result = moveNativeDrawRectFromStates(rect, { currentState: ballState(frame), previousState: previous, cache, computeBounds });
    rect = result.drawRect;
    previous = result.currentState;
    assert(cache.query(previous).cacheHit, "Post-movement look query lost the current cache entry");
    const look = refreshTrackedLookTargets(previousLook, { eyesOnly: true,
      geometry: nativeLookGeometry(models[frame], 0, rect), context: { reverse: false },
      tracked: { holdPoint: { x: 500, y: 100 } } });
    assert(look.neck.x === 148 && look.targets.iris.x === 35, "Cached state movement introduced head-bound drift");
  }
  assert(JSON.stringify(rect) === '{"left":100,"top":100,"right":164,"bottom":124}', "Round trip accumulated drift");
});
test("state-driven movement rejects glue and malformed active inputs before computing geometry", () => {
  for (const glue of [0, 1, 0x7fffffff]) {
    const state = ballState(1);
    new DataView(state.buffer).setInt32(0xa0, glue, true);
    let rejected = false;
    try {
      moveNativeDrawRectFromStates(lookDrawRect, { currentState: state, previousState: ballState(),
        get cache() { throw Error("Glue read the cache"); } });
    } catch (error) { rejected = error.message.includes("Glued native"); }
    assert(rejected, "Glue dispatch was guessed or evaluated too late");
  }
  for (const input of [null, {}, { currentState: ballState(1), previousState: ballState(), cache: {} }]) {
    let rejected = false;
    try { moveNativeDrawRectFromStates(lookDrawRect, input); } catch { rejected = true; }
    assert(rejected, "Missing active state/cache input succeeded");
  }
});
test("native frame bounds include padded maxima and keep computed/cache snapshots independent", () => {
  const source = lookGeometryModel(), before = JSON.stringify(source);
  const bounds = nativeFrameBounds(source, 0);
  assert(JSON.stringify(bounds.computed) === '{"left":-48,"top":-8,"right":16,"bottom":16}' &&
    JSON.stringify(bounds.cached) === JSON.stringify(bounds.computed), "Native padded bounds differ");
  bounds.computed.left = 99;
  assert(bounds.cached.left === -48 && JSON.stringify(source) === before, "Bounds share input or cache storage");
  source.balls[2].visible = false;
  assert(nativeFrameBounds(source, 0).computed.right === 7, "Omitted ball enlarged the maximum");
  source.frameRadii[0][2] = 0;
  source.balls[2].visible = true;
  assert(nativeFrameBounds(source, 0).computed.right === 15, "Visible zero-radius ball was skipped by maxima");
});
test("native bounds distinguish fresh 32-bit fields from signed-short cache restoration", () => {
  const source = lookGeometryModel();
  source.frames[0] = Array.from({ length: 3 }, () => [32767, -32768, 0]);
  source.frameRadii[0] = [64, 64, 64];
  const bounds = nativeFrameBounds(source, 0);
  assert(JSON.stringify(bounds.computed) === '{"left":9994,"top":-32837,"right":32836,"bottom":-9994}',
    "Native extrema seeds or full-width field storage differ");
  assert(JSON.stringify(bounds.cached) === '{"left":9994,"top":32699,"right":-32700,"bottom":-9994}',
    "Cached bounds did not sign-extend all four header shorts");
  const zero = { left: 0, top: 0, right: 0, bottom: 0 };
  for (const currentBounds of [bounds.computed, bounds.cached]) {
    const result = moveNativeDrawRect(zero, { changed: true, glueBall: -1,
      currentBounds, previousBoundsAtCurrentTransform: zero });
    assert(JSON.stringify(result) === JSON.stringify(currentBounds), "Movement silently chose a different cache representation");
  }
  const geometry = nativeLookGeometry(source, 0, zero);
  assert(geometry.frameOrigin.x === bounds.cached.left && geometry.frameOrigin.y === bounds.cached.top,
    "Look geometry used the wider BallState fields instead of header shorts");
});
test("native rectangle movement uses rebased minima then replaces the width and height", () => {
  const rect = Object.freeze({ left: 100, top: 200, right: 999, bottom: 999 });
  const previous = Object.freeze({ left: -10, top: -20, right: 50, bottom: 40 });
  const current = Object.freeze({ left: -20, top: 5, right: 70, bottom: 60 });
  const result = moveNativeDrawRect(rect, { changed: true, glueBall: -1,
    currentBounds: current, previousBoundsAtCurrentTransform: previous,
    previousBounds: { left: -100, top: -100, right: 1, bottom: 1 } });
  assert(JSON.stringify(result) === '{"left":90,"top":225,"right":180,"bottom":280}',
    "Used stale prior bounds, reversed origin delta, or retained the old rectangle size");
  assert(rect.right === 999 && previous.left === -10 && current.left === -20, "Movement mutated its snapshots");
});
test("unchanged native state skips glue and geometry while equal bounds alone do not skip resizing", () => {
  const input = { changed: false,
    get glueBall() { throw Error("Skipped glue was read"); },
    get currentBounds() { throw Error("Skipped geometry was read"); } };
  const retained = moveNativeDrawRect(lookDrawRect, input);
  assert(retained !== lookDrawRect && JSON.stringify(retained) === JSON.stringify(lookDrawRect), "No-op did not return an independent rectangle");
  assert(moveNativeDrawRect(lookDrawRect, { changed: false, glueBall: 0 }).right === 165, "Glue gate ran before equality gate");
  const bounds = nativeFrameBounds(lookGeometryModel(), 0).computed;
  const resized = moveNativeDrawRect(lookDrawRect, { changed: true, glueBall: -1,
    currentBounds: bounds, previousBoundsAtCurrentTransform: bounds });
  assert(resized.left === 100 && resized.top === 100 && resized.right === 164 && resized.bottom === 124,
    "Geometry equality was substituted for native BallState equality");
});
test("native draw-rectangle feedback cancels head-bound drift in the next neck/iris lookup", () => {
  const source = lookGeometryModel(), turned = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  const firstBounds = nativeFrameBounds(source, 0).computed, nextBounds = nativeFrameBounds(turned, 0).computed;
  const firstRect = { left: 100, top: 100, right: 164, bottom: 124 };
  const nextRect = moveNativeDrawRect(firstRect, { changed: true, glueBall: -1,
    currentBounds: nextBounds, previousBoundsAtCurrentTransform: firstBounds });
  assert(JSON.stringify(nextRect) === '{"left":140,"top":100,"right":164,"bottom":124}', "Head bounds did not move/resize the rectangle");
  const snapshots = [[source, firstRect], [turned, firstRect], [turned, nextRect]];
  const looks = snapshots.map(([model, rect]) => refreshTrackedLookTargets(previousLook, {
    tracked: { holdPoint: { x: 500, y: 100 } }, eyesOnly: true,
    geometry: nativeLookGeometry(model, 0, rect), context: { reverse: false },
  }));
  assert(looks.map(look => look.targets.iris.x).join() === "35,39,35" &&
    looks.map(look => look.neck.x).join() === "148,108,148", "Next look used a stale draw origin");
  const returned = moveNativeDrawRect(nextRect, { changed: true, glueBall: -1,
    currentBounds: firstBounds, previousBoundsAtCurrentTransform: nextBounds });
  assert(JSON.stringify(returned) === JSON.stringify(firstRect), "Head-only round trip accumulated origin drift");
});
test("native rectangle size feedback can change facing while preserving the neck screen point", () => {
  const source = lookGeometryModel(), enlarged = { ...source, frameRadii: [[20, 3, 1]] };
  const rect = { left: 100, top: 100, right: 164, bottom: 124 };
  const updated = moveNativeDrawRect(rect, { changed: true, glueBall: -1,
    currentBounds: nativeFrameBounds(enlarged, 0).computed,
    previousBoundsAtCurrentTransform: nativeFrameBounds(source, 0).computed });
  const samples = [[source, rect], [enlarged, updated]].map(([model, drawRect]) =>
    refreshTrackedLookTargets(previousLook, { eyesOnly: false,
      tracked: { holdPoint: { x: 76, y: 100 }, drawBottom: 130 },
      geometry: nativeLookGeometry(model, 0, drawRect), context: trackedLookInput.context }));
  assert(updated.bottom === 133 && samples[0].facing === 1 && samples[1].facing === -1,
    "Updated draw bottom did not feed the next strict depth comparison");
  assert(JSON.stringify(samples[0].neck) === JSON.stringify(samples[1].neck) &&
    samples[0].targets.head.yaw === -83 && samples[1].targets.head.yaw === 11, "Facing feedback used a shifted neck");
});
test("native rectangle differences, translation and extents wrap as signed 32-bit arithmetic", () => {
  const current = { left: -0x80000000, top: 0x7fffffff, right: -2147483640, bottom: -2147483640 };
  const previous = { left: 0x7fffffff, top: -0x80000000, right: 0, bottom: 0 };
  const rect = { left: 0x7fffffff, top: -0x80000000, right: 0, bottom: 0 };
  const moved = moveNativeDrawRect(rect, { changed: true, glueBall: -2,
    currentBounds: current, previousBoundsAtCurrentTransform: previous });
  assert(JSON.stringify(moved) === JSON.stringify(current), "Native integer wrap was replaced with unbounded or normalized rectangles");
});
test("native rectangle movement rejects unsupported glue and missing rebased/cache samples", () => {
  const bounds = nativeFrameBounds(lookGeometryModel(), 0).computed;
  const input = { changed: true, glueBall: -1, currentBounds: bounds, previousBoundsAtCurrentTransform: bounds };
  const calls = [
    ...[null, {}, { ...lookDrawRect, right: 0x80000000 }].map(rect => () => moveNativeDrawRect(rect, input)),
    ...[null, {}, { ...input, changed: 1 }, { ...input, glueBall: null }, { ...input, glueBall: 0 },
      { ...input, glueBall: 67 }, { ...input, glueBall: -0x80000001 }, { ...input, currentBounds: null },
      { ...input, currentBounds: nativeFrameBounds(lookGeometryModel(), 0) },
      { ...input, previousBoundsAtCurrentTransform: undefined, previousBounds: bounds },
      { ...input, previousBoundsAtCurrentTransform: { ...bounds, left: NaN } }]
      .map(sample => () => moveNativeDrawRect(lookDrawRect, sample)),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Unsupported native movement returned guessed geometry");
  }
});
test("prepared look geometry derives padded native frame origin before screen translation", () => {
  const source = lookGeometryModel(), before = JSON.stringify(source);
  const geometry = nativeLookGeometry(source, 0, lookDrawRect);
  assert(JSON.stringify(geometry) === '{"neckBall":{"x":0,"y":0},"frameOrigin":{"x":-48,"y":-8},' +
    '"drawOrigin":{"x":100,"y":100},"drawBottom":120}', "Native minimum/radius/margin or draw snapshot differs");
  const result = refreshTrackedLookTargets(previousLook, { tracked: { holdPoint: { x: 500, y: 100 } },
    eyesOnly: true, geometry, context: { reverse: false } });
  assert(result.neck.x === 148 && result.neck.y === 108 && result.targets.iris.x === 35,
    "Prepared geometry did not reach the tracked target converter");
  geometry.neckBall.x = 99; geometry.frameOrigin.x = 99; geometry.drawOrigin.x = 99;
  assert(JSON.stringify(source) === before && lookDrawRect.left === 100, "Geometry snapshot aliases its inputs");
});
test("pre-easing look geometry cannot be replaced by the final head pose with the same draw rectangle", () => {
  const source = lookGeometryModel();
  const turned = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  assert(turned.frames[0][0].join() === source.frames[0][0].join(), "Neck pivot moved during head rotation");
  const before = nativeLookGeometry(source, 0, lookDrawRect), after = nativeLookGeometry(turned, 0, lookDrawRect);
  assert(before.frameOrigin.x === -48 && after.frameOrigin.x === -8, "Head turn did not change the whole-frame origin");
  const xs = [before, after].map(geometry => refreshTrackedLookTargets(previousLook, {
    tracked: { holdPoint: { x: 500, y: 100 } }, eyesOnly: true, geometry, context: { reverse: false },
  }).targets.iris.x);
  assert(xs.join() === "35,39", "Final-pose substitution did not expose the changed look target");
});
test("native look bounds include visible zero-radius balls but exclude omissions", () => {
  const source = lookGeometryModel();
  source.frameRadii[0][1] = 0;
  assert(nativeLookGeometry(source, 0, lookDrawRect).frameOrigin.x === -45, "Zero radius was treated as an omission");
  source.balls[1].visible = false;
  assert(nativeLookGeometry(source, 0, lookDrawRect).frameOrigin.x === -7, "Omitted ball enlarged native bounds");
  source.balls[0].visible = false;
  assert(nativeLookGeometry(source, 0, lookDrawRect).neckBall.x === 0, "Hidden neck lost its coordinate");
});
test("native look bounds retain whisker tips and active added balls, not inactive sentinel geometry", () => {
  const source = lookGeometryModel();
  source.attachments.balls = [
    { ...attachmentBall, offset: [-80, 0, 0], whiskerTip: true },
    { ...attachmentBall, visible: false, addGroup: 1 },
  ];
  source.attachments.whiskers = [{ start: 0, end: 3 }];
  delete source.frameRadii;
  const prepared = prepareBodyModel(source, { attachments: true });
  prepared.frameRadii = [[2, 3, 1, 0, 64]];
  assert(nativeLookGeometry(prepared, 0, lookDrawRect).frameOrigin.x === -85, "Added whisker tip was excluded from bounds");
  prepared.frames[0][4] = [-32768, -32768, 0];
  assert(nativeLookGeometry(prepared, 0, lookDrawRect).frameOrigin.x === -85, "Inactive group leaked into frame origin");
  prepared.balls[4].visible = true;
  let rejected = false;
  try { nativeLookGeometry(prepared, 0, lookDrawRect); } catch { rejected = true; }
  assert(rejected, "Unreconstructed active nonzero group was silently omitted");
});
test("native look origin retains the 9999 seed and signed-short header wrap", () => {
  const source = lookGeometryModel();
  source.frames[0] = [[30000, -32768, 0], [30000, -32768, 0], [30000, -32768, 0]];
  source.frameRadii[0] = [64, 64, 64];
  const geometry = nativeLookGeometry(source, 0, lookDrawRect);
  assert(geometry.frameOrigin.x === 9994 && geometry.frameOrigin.y === 32699,
    "Native bounds seed or signed-short storage was replaced by unbounded preview bounds");
});
test("native look geometry samples frame-specific radii without advancing or retaining mutable state", () => {
  const source = lookGeometryModel();
  source.frames.push(source.frames[0].map(point => [...point]));
  source.frameRotations.push(source.frameRotations[0].map(rotation => [...rotation]));
  source.frameRadii.push([2, 13, 1]);
  const first = nativeLookGeometry(source, 0, lookDrawRect);
  assert(nativeLookGeometry(source, 1, lookDrawRect).frameOrigin.x === -58, "Second frame used static ball radius");
  assert(JSON.stringify(nativeLookGeometry(source, 0, lookDrawRect)) === JSON.stringify(first),
    "Scrubbing changed the geometry sample");
});
test("native look geometry rejects incomplete or unapplied geometry rather than using preview bounds", () => {
  const source = lookGeometryModel();
  const invalid = [
    { ...source, frameRadii: undefined }, { ...source, headRotation: { pivot: 3 } },
    { ...source, frames: [[[.5, 0, 0], [-40, 0, 0], [10, 10, 0]]] },
    { ...source, frames: [new Array(3)] }, { ...source, frameRadii: [new Array(3)] },
    { ...source, frameRadii: [[2, 65, 1]] },
    { ...source, balls: source.balls.map(ball => ({ ...ball, visible: false })) },
    { ...source, balls: source.balls.map(ball => ({ ...ball, visible: 1 })) },
    { ...source, attachments: { balls: [attachmentBall], lines: [] } },
    { ...source, motionFrames: [{ yaw: 64, step: 0 }] },
    { ...source, frameGlueBalls: [null] },
  ];
  const calls = invalid.map(model => () => nativeLookGeometry(model, 0, lookDrawRect));
  calls.push(...[-1, .5, 1].map(frame => () => nativeLookGeometry(source, frame, lookDrawRect)),
    ...[null, {}, { ...lookDrawRect, left: 0x80000000 }].map(rect => () => nativeLookGeometry(source, 0, rect)));
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Unsupported geometry produced a guessed tracking snapshot");
  }
});
test("body head geometry rotates head members about neck while coat basis uses the origin", () => {
  const source = { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    frames: [[[10, 20, 30], [20, 20, 30], [30, 40, 50]]],
    frameRotations: [[[0, 0, 0], [0, 0, 0], [0, 0, 0]]],
    headRotation: { pivot: 0, balls: [0, 1] }, attachments: { balls: [], lines: [] } };
  const before = JSON.stringify(source);
  const prepared = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  assert(prepared.frames[0][0].join() === "10,20,30", "Neck pivot moved");
  assert(prepared.frames[0][1].join() === "10,20,20", "Head did not turn around neck");
  assert(prepared.frames[0][2].join() === "30,40,50", "Body moved with the head");
  const preview = new BaseTexturePreview(prepared, new Map([["0:65", textureFixture]]));
  assert(preview.traces.get(1).trace[0].deltaX === 64, "Head coat basis did not turn");
  assert(preview.traces.get(2).trace[0].deltaX === 0, "Body coat basis turned");
  assert(prepared.frameRotations[0][1].join() === "0,0,0", "Raw rotation bytes overwritten");
  assert(JSON.stringify(source) === before, "Head rotation mutated source model");
  const neutral = prepareBodyModel(source, { headRotations: [[0, 0, 0]] });
  assert(JSON.stringify(neutral.frames) === JSON.stringify(source.frames), "Neutral head moved points");
});
test("head rotation follows attachments and projections, preserving inactive placeholders and whisker lines", () => {
  const source = { ...attachmentBody,
    attachments: { balls: [{ ...attachmentBall, whiskerTip: true },
      { ...attachmentBall, visible: false, addGroup: 1 }], lines: [], whiskers: [{ start: 0, end: 1 }] },
    projections: [{ anchor: 0, target: 1, percent: 200 }],
    headRotation: { pivot: 0, balls: [0, 1, 2] } };
  const prepared = prepareBodyModel(source, {
    attachments: true, projections: true, headRotations: [[64, 0, 0], [0, 0, 0]],
  });
  assert(prepared.frames[0][1].join() === "100,200,280", "Head rotation must follow added projection");
  assert(prepared.frames[0][2].join() === "20480,20480,20480", "Inactive attachment moved");
  assert(prepared.headRotationBalls.join() === "0,1", "Inactive attachment entered coat tracking");
  assert(prepared.whiskers[0].end === 1 && prepared.balls[1].whiskerTip, "Whisker lost");
  assert(prepareBodyModel(source, { headRotations: [[64, 0, 0], [0, 0, 0]] }).balls.length === 1,
    "Head rotation enabled excluded attachments");
});
test("body head rotation wraps final short coordinates and validates all timeline entries", () => {
  const source = { ...baseBody, baseBallCount: 2, balls: [baseBody.balls[0], baseBody.balls[0]],
    frames: [[[32767, 0, 0], [-32768, 0, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
    headRotation: { pivot: 0, balls: [0, 1] }, attachments: { balls: [], lines: [] } };
  assert(prepareBodyModel(source, { headRotations: [[128, 0, 0]] }).frames[0][1][0] === 32766,
    "Head output was not stored as a signed short");
  for (const [model, rotations] of [
    [source, []], [source, new Array(1)], [source, [[0, 0, 129]]],
    [{ ...source, headRotation: { pivot: null, balls: [0] } }, [[0, 0, 0]]],
    [{ ...source, headRotation: { pivot: 0, balls: [0, 0] } }, [[0, 0, 0]]],
    [{ ...source, headRotation: { pivot: 0, balls: [2] } }, [[0, 0, 0]]],
    [{ ...source, frames: [[[0.5, 0, 0], [0, 0, 0]]] }, [[0, 0, 0]]],
  ]) {
    let rejected = false;
    try { prepareBodyModel(model, { headRotations: rotations }); } catch { rejected = true; }
    assert(rejected, "Malformed head geometry/timeline accepted");
  }
});
test("added whiskers follow attachment inventory and their tips never request or advance textures", () => {
  const source = { ...attachmentBody, balls: [{ ...baseBody.balls[0], texture: -1 }], whiskers: [],
    attachments: { balls: [{ ...attachmentBall, whiskerTip: true }], lines: [], whiskers: [{ start: 0, end: 1 }] } };
  const before = JSON.stringify(source);
  const off = prepareBodyModel(source);
  assert(off.whiskers.length === 0 && off.balls.length === 1, "Disabled added whiskers leaked into the base model");
  const added = prepareBodyModel(source, { attachments: true });
  assert(added.whiskers.length === 1 && added.balls[1].whiskerTip, "Added whisker or tip classification lost");
  assert(bodyTextureRequests(added).size === 0, "Whisker tip requested a coat texture");
  const preview = new BaseTexturePreview(added, new Map());
  const ctx = new OffscreenCanvas(200, 300).getContext("2d");
  preview.draw(ctx, 0, true); preview.draw(ctx, 1, true); preview.draw(ctx, 0, false);
  assert(preview.traces.size === 0 && preview.images.size === 0, "Whisker tip advanced texture orientation");
  assert(JSON.stringify(source) === before, "Whisker preparation mutated attachment data");
  for (const whiskers of [null, [{ start: 0, end: 2 }]]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, attachments: { ...source.attachments, whiskers } }, { attachments: true }); }
    catch { rejected = true; }
    assert(rejected, "Invalid added-whisker inventory accepted");
  }
});
test("raw attachment rotation uses the native axis order and per-stage signed shifts", () => {
  for (const [rotation, expected] of [
    [[0, 64, 0], [41, -23, -17]],
    [[0, 0, 64], [-23, -17, 41]],
    [[64, 0, 0], [17, 41, 23]],
    [[1, 1, 1], [16, -24, 40]],
  ]) {
    assert(JSON.stringify(rotateRawPoint([17, -23, 41], rotation)) === JSON.stringify(expected),
      `Incorrect attachment rotation for ${rotation}`);
  }
  const basis = rotationBasis([1, 1, 1]);
  const matrixResult = [0, 1, 2].map(axis =>
    Math.floor([17, -23, 41].reduce((sum, value, i) => sum + value * basis[i][axis], 0) / 256));
  assert(JSON.stringify(matrixResult) !== JSON.stringify([16, -24, 40]), "Fixture must distinguish rounded matrix shortcut");
});
test("raw point rotation preserves inputs and rejects fractional or out-of-range offsets", () => {
  const point = [17, -23, 41], rotation = [1, 1, 1];
  rotateRawPoint(point, rotation);
  assert(point.join() === "17,-23,41" && rotation.join() === "1,1,1", "Input changed");
  for (const point of [[0, .5, 0], [32768, 0, 0], [0, 0], [NaN, 0, 0]]) {
    let rejected = false;
    try { rotateRawPoint(point, rotation); } catch { rejected = true; }
    assert(rejected, "Unsupported offset was silently rounded");
  }
});
test("paintball attachment merging preserves parent IDs, per-parent source order and base-only opt-out", () => {
  const first = { ball: 0, sizePercent: 50, direction: [0,0,-1], project: true };
  const added = { ...first, ball: 1, project: false };
  const source = { ...attachmentBody, paintballs: [first],
    attachments: { ...attachmentBody.attachments, paintballs: [added, { ...added, sizePercent: 40 }] } };
  const before = JSON.stringify(source), model = rawAttachmentModel(source);
  assert(model.paintballs.map(mark => mark.ball).join() === "0,1,1" &&
    model.paintballs.map(mark => mark.sizePercent).join() === "50,50,40", "Attachment merge renumbered or reordered markings");
  assert(prepareBodyModel(source).paintballs.length === 1 && JSON.stringify(source) === before,
    "Base-only preview included added markings or changed its source");
  for (const paintballs of [null, {}, new Array(513)]) {
    let rejected = false;
    try { rawAttachmentModel({ ...source, attachments: { ...source.attachments, paintballs } }); }
    catch (error) { rejected = error.message.includes("Paintball attachments"); }
    assert(rejected, "Malformed attachment markings were silently discarded");
  }
});
test("raw added balls inherit parent bytes and rotate offsets before translating", () => {
  const before = JSON.stringify(attachmentBody);
  const model = rawAttachmentModel(attachmentBody);
  assert(model.frames[0][1].join() === "110,200,300", "Identity attachment translation");
  assert(model.frames[1][1].join() === "100,200,290", "Rotated attachment translation");
  assert(model.frameRotations[1][1].join() === "0,64,0", "Rotation bytes not inherited");
  assert(model.frameRotations[1][1] !== model.frameRotations[1][0], "Child rotation aliases parent");
  assert(JSON.stringify(attachmentBody) === before, "Base-only model was mutated");
});
test("raw chained attachments use the immediate parent without rotating its position twice", () => {
  const model = rawAttachmentModel({
    ...attachmentBody,
    attachments: { balls: [attachmentBall, { ...attachmentBall, parent: 1, offset: [0, 0, 20] }], lines: [] },
  });
  assert(model.frames[1][2].join() === "120,200,290", "Chained attachment misplaced");
  assert(model.frameRotations[1][2].join() === "0,64,0", "Chained rotation compounded instead of copied");
});
test("raw attachments preserve omitted parents but keep inactive groups hidden", () => {
  const model = rawAttachmentModel({
    ...attachmentBody, balls: [{ ...baseBody.balls[0], visible: false }],
    attachments: { balls: [attachmentBall, { ...attachmentBall, addGroup: 1, visible: false }], lines: [] },
  });
  assert(model.balls[1].visible && model.frames[1][1].join() === "100,200,290", "Omitted parent lost attachment");
  assert(!model.balls[2].visible && model.frames[1][2].join() === "20480,20480,20480", "Inactive group lacks sentinel");
});
test("raw attachment coordinates reproduce native signed 16-bit addition wrap", () => {
  const model = rawAttachmentModel({
    ...attachmentBody, frames: [[[32760, -32760, 0]]], frameRotations: [[[0, 0, 0]]],
    attachments: { balls: [{ ...attachmentBall, offset: [20, -20, 0] }], lines: [] },
  });
  assert(model.frames[0][1].join() === "-32756,32756,0", "Native signed word wrap missing");
});
test("raw attachments reject forward references, cycles and inactive ancestors", () => {
  const invalid = [
    [{ ...attachmentBall, parent: 1 }],
    [{ ...attachmentBall, parent: -1 }],
    [{ ...attachmentBall, addGroup: 1 }],
    [{ ...attachmentBall, visible: false, addGroup: 1 }, { ...attachmentBall, parent: 1 }],
    [{ ...attachmentBall, offset: [0, 1.25, 0] }],
  ];
  for (const balls of invalid) {
    let rejected = false;
    try { rawAttachmentModel({ ...attachmentBody, attachments: { balls, lines: [] } }); }
    catch { rejected = true; }
    assert(rejected, "Invalid attachment graph accepted");
  }
});
test("raw attachment lines retain base IDs and reject absent endpoints", () => {
  const line = { start: 0, end: 1, startWidth: 1, endWidth: 1, color: "#112233", leftColor: null, rightColor: null };
  const model = rawAttachmentModel({ ...attachmentBody, attachments: { balls: [attachmentBall], lines: [line] } });
  assert(model.lines[0] === line && model.balls.length === 2 && model.baseBallCount === 1, "Ball/line IDs shifted");
  let rejected = false;
  try { rawAttachmentModel({ ...attachmentBody, attachments: { balls: [attachmentBall], lines: [{ ...line, end: 2 }] } }); }
  catch { rejected = true; }
  assert(rejected, "Missing line endpoint accepted");
});
test("added-ball coats get independent traces and preserve backward scrubbing", () => {
  const model = rawAttachmentModel(attachmentBody);
  const preview = new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  assert(preview.traces.size === 2, "Added-ball coat trace missing");
  assert(preview.traces.get(0).diameter === 24 && preview.traces.get(1).diameter === 12,
    "Child did not use its own sampling diameter");
  const ctx = new OffscreenCanvas(128, 128).getContext("2d", { willReadFrequently: true });
  preview.draw(ctx, 0);
  const a = ctx.getImageData(0, 0, 128, 128).data;
  preview.draw(ctx, 1);
  const b = ctx.getImageData(0, 0, 128, 128).data;
  preview.draw(ctx, 0);
  const again = ctx.getImageData(0, 0, 128, 128).data;
  assert(a.some((v, i) => v !== b[i]) && a.every((v, i) => v === again[i]), "Attachment scrub is not deterministic");
});

const projectionBody = {
  ...baseBody, baseBallCount: 2, balls: [baseBody.balls[0], baseBody.balls[0]],
  frames: [[[0, 0, 0], [100, 0, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
  attachments: { balls: [{ ...attachmentBall, parent: 1 }], lines: [] },
  projections: [{ anchor: 0, target: 1, percent: 50 }],
};
test("Project Ball preserves prior modes exactly when disabled", () => {
  assert(prepareBodyModel(projectionBody) === projectionBody, "Default preview changed");
  assert(JSON.stringify(prepareBodyModel(projectionBody, { attachments: true })) ===
    JSON.stringify(rawAttachmentModel(projectionBody)), "Raw attachment mode changed");
});
test("Project Ball uses anchor-relative signed truncation on all coordinates", () => {
  const model = prepareBodyModel({
    ...projectionBody, frames: [[[10, 20, 30], [7, 27, -1]]],
  }, { projections: true });
  assert(model.frames[0][0].join() === "10,20,30", "Anchor was moved");
  assert(model.frames[0][1].join() === "9,23,15", "Projection used floor or rounded absolute coordinates");
});
test("Project Ball preserves duplicate rows and sequential dependencies", () => {
  const model = prepareBodyModel({
    ...projectionBody, projections: [
      { anchor: 0, target: 1, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
      { anchor: 1, target: 0, percent: 0 },
    ],
  }, { projections: true });
  assert(model.frames[0][0][0] === 25 && model.frames[0][1][0] === 25, "Rows were deduplicated or applied simultaneously");
});
test("Project Ball accepts zero, identity, expansion, negative and self projections", () => {
  for (const [percent, expected] of [[0, 0], [100, 100], [150, 150], [-50, -50]]) {
    const model = prepareBodyModel({
      ...projectionBody, projections: [{ anchor: 0, target: 1, percent }],
    }, { projections: true });
    assert(model.frames[0][1][0] === expected, `Incorrect projection percentage ${percent}`);
  }
  const model = prepareBodyModel({
    ...projectionBody, projections: [{ anchor: 1, target: 1, percent: -2147483648 }],
  }, { projections: true });
  assert(model.frames[0][1][0] === 100, "Self projection changed position");
});
test("Project Ball reproduces native signed product overflow and coordinate wrapping", () => {
  const overflow = prepareBodyModel({
    ...projectionBody, frames: [[[32767, 0, 0], [-32768, 0, 0]]],
    projections: [{ anchor: 0, target: 1, percent: 2147483647 }],
  }, { projections: true });
  assert(overflow.frames[0][1][0] === -11142, "32-bit product overflow differs from native");
  const wrap = prepareBodyModel({
    ...projectionBody, frames: [[[30000, 0, 0], [32760, 0, 0]]],
    projections: [{ anchor: 0, target: 1, percent: 200 }],
  }, { projections: true });
  assert(wrap.frames[0][1][0] === -30016, "Signed short result did not wrap");
});
test("Project Ball separates base and added passes even when their rows are interleaved", () => {
  const source = { ...projectionBody, projections: [
    { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
  ] };
  const model = prepareBodyModel(source, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 50 && model.frames[0][2][0] === 30, "Attachment was not built between passes");
  assert(model.projectionStats.base === 1 && model.projectionStats.added === 1 && model.projectionStats.excluded === 0,
    "Projection pass counts are wrong");
  const base = prepareBodyModel(source, { projections: true });
  assert(base.frames[0].length === 2 && base.frames[0][1][0] === 50 &&
    base.projectionStats.excluded === 1 && base.projectionStats.added === 0, "Base-only mode silently applied added rows");
});
test("Project Ball does not rebuild children after moving an attachment", () => {
  const model = prepareBodyModel({
    ...projectionBody,
    attachments: { balls: [{ ...attachmentBall, parent: 1 }, { ...attachmentBall, parent: 2 }], lines: [] },
    projections: [{ anchor: 0, target: 2, percent: 50 }],
  }, { projections: true, attachments: true });
  assert(model.frames[0][2][0] === 55 && model.frames[0][3][0] === 120, "Children were incorrectly reattached after projection");
});
test("Project Ball supports added-to-base rules only in the second pass", () => {
  const model = prepareBodyModel({
    ...projectionBody, projections: [{ anchor: 2, target: 1, percent: 50 }],
  }, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 105 && model.frames[0][2][0] === 110, "Added-to-base projection order is wrong");
});
test("Project Ball retains hidden base anchors, sizes, rotation bytes and source models", () => {
  const source = { ...projectionBody, balls: [{ ...baseBody.balls[0], visible: false }, baseBody.balls[0]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 50 && model.frames[0][2][0] === 60, "Hidden anchor was ignored");
  assert(model.balls[0].radius === source.balls[0].radius && !model.balls[0].visible, "Ball properties changed");
  assert(JSON.stringify(model.frameRotations[0].slice(0, 2)) === JSON.stringify(source.frameRotations[0]), "Rotation bytes changed");
  assert(JSON.stringify(source) === before, "Input model changed");
});
test("Project Ball rejects malformed metadata, unsupported points and inactive group references", () => {
  const invalid = [
    { ...projectionBody, projections: undefined },
    { ...projectionBody, projections: Array(513).fill(projectionBody.projections[0]) },
    { ...projectionBody, projections: [{ anchor: 0, target: 3, percent: 50 }] },
    { ...projectionBody, projections: [{ anchor: -1, target: 1, percent: 50 }] },
    { ...projectionBody, projections: [{ anchor: 0, target: 1, percent: 50.5 }] },
    { ...projectionBody, projections: [{ anchor: 0, target: 1, percent: 2147483648 }] },
    { ...projectionBody, frames: [[[.5, 0, 0], [100, 0, 0]]] },
    { ...projectionBody, frames: [[[32768, 0, 0], [100, 0, 0]]] },
    { ...projectionBody, attachments: { balls: [{ ...attachmentBall, addGroup: 1, visible: false }], lines: [] },
      projections: [{ anchor: 2, target: 1, percent: 50 }] },
  ];
  for (const source of invalid) {
    let rejected = false;
    try { prepareBodyModel(source, { projections: true, attachments: true }); } catch { rejected = true; }
    assert(rejected, "Invalid Project Ball input accepted");
  }
});
test("Project Ball moves rendered textured geometry without changing per-ball texture traces", () => {
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(prepareBodyModel(projectionBody, { attachments: true }), pixels);
  const projected = new BaseTexturePreview(prepareBodyModel(projectionBody, { attachments: true, projections: true }), pixels);
  const ctx = new OffscreenCanvas(256, 128).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const before = ctx.getImageData(0, 0, 256, 128).data;
  projected.draw(ctx, 0);
  const after = ctx.getImageData(0, 0, 256, 128).data;
  assert(before.some((value, i) => value !== after[i]), "Projection did not affect drawn pixels");
  assert(JSON.stringify(raw.traces.get(2).trace) === JSON.stringify(projected.traces.get(2).trace), "Projection altered coat rotation");
});

const movementBody = {
  ...projectionBody,
  frames: [[[0, 0, 0], [110, 0, 0]], [[0, 0, 0], [110, 0, 0]]],
  rawFrames: [[[0, 0, 0], [100, 0, 0]], [[0, 0, 0], [100, 0, 0]]],
  frameRotations: [[[0, 64, 0], [0, 0, 0]], [[0, 0, 64], [0, 64, 0]]],
  moves: [{ target: 1, reference: 0, offset: [10, 0, 0] }],
};
test("native Move uses the declared reference rotation, not the target rotation", () => {
  const model = prepareBodyModel(movementBody, { moves: true });
  assert(model.frames[0][1].join() === "100,0,-10", "Reference yaw ignored");
  assert(model.frames[1][1].join() === "100,-10,0", "Reference roll ignored or target yaw used");
  assert(model.moveStats.rules === 1, "Move count absent");
});
test("native Move replaces fixed shifts from fresh raw coordinates rather than applying both", () => {
  const model = prepareBodyModel({ ...movementBody, frames: [[[999, 0, 0], [999, 0, 0]], [[999, 0, 0], [999, 0, 0]]] },
    { moves: true });
  assert(model.frames[0][0][0] === 0 && model.frames[0][1].join() === "100,0,-10", "Prototype shifts leaked into raw Move");
  assert(prepareBodyModel(movementBody) === movementBody, "Opt-out changed baseline");
});
test("native Move self references use target bytes and hidden references stay usable", () => {
  const model = prepareBodyModel({
    ...movementBody, balls: [{ ...movementBody.balls[0], visible: false }, movementBody.balls[1]],
    moves: [{ target: 1, reference: 1, offset: [10, 0, 0] }, { target: 1, reference: 0, offset: [10, 0, 0] }],
  }, { moves: true });
  assert(model.frames[0][1].join() === "110,0,-10", "Self/hidden reference Move failed");
});
test("native Move does not translate by the reference position or change reference angles", () => {
  const model = prepareBodyModel({
    ...movementBody,
    moves: [{ target: 0, reference: 1, offset: [5, 0, 0] }, movementBody.moves[0]],
  }, { moves: true });
  assert(model.frames[0][0][0] === 5 && model.frames[0][1].join() === "100,0,-10", "Reference position affected offset rotation");
  assert(JSON.stringify(model.frameRotations) === JSON.stringify(movementBody.frameRotations), "Move changed rotation bytes");
});
test("native Move preserves repeated rows and wraps signed 16-bit position writes", () => {
  const move = { target: 1, reference: 0, offset: [20, -20, 0] };
  const model = prepareBodyModel({
    ...movementBody, frames: [[[0, 0, 0], [0, 0, 0]]],
    rawFrames: [[[0, 0, 0], [32760, -32760, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
    moves: [move, move],
  }, { moves: true });
  assert(model.frames[0][1].join() === "-32736,32736,0", "Repeated Move or word wrapping changed");
});
test("native Move runs before both projection passes and attachment construction", () => {
  const model = prepareBodyModel({
    ...movementBody, projections: [
      { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
    ],
  }, { moves: true, projections: true, attachments: true });
  assert(model.frames[0][1].join() === "50,0,-5", "Base projection did not use moved coordinates");
  assert(model.frames[0][2].join() === "30,0,-2", "Attachment/projection order is wrong");
  assert(model.moveStats.rules === 1 && model.projectionStats.added === 1, "Pipeline stats were lost");
});
test("native Move preserves input frames, rules, colors, sizes and texture traces", () => {
  const before = JSON.stringify(movementBody);
  const model = prepareBodyModel(movementBody, { moves: true, attachments: true });
  assert(JSON.stringify(movementBody) === before, "Move mutated source metadata or frames");
  assert(model.balls[1] === movementBody.balls[1], "Move replaced ball appearance");
  const pixels = new Map([["0:65", textureFixture]]);
  const a = new BaseTexturePreview(prepareBodyModel(movementBody, { attachments: true }), pixels);
  const b = new BaseTexturePreview(model, pixels);
  assert(JSON.stringify(a.traces.get(1).trace) === JSON.stringify(b.traces.get(1).trace), "Move changed texture orientation");
});
test("native Move accepts an empty rule list and reports zero rather than inventing shifts", () => {
  const model = prepareBodyModel({ ...movementBody, moves: [] }, { moves: true });
  assert(model.moveStats.rules === 0 && JSON.stringify(model.frames) === JSON.stringify(movementBody.rawFrames),
    "Empty Move did not preserve raw input");
});
test("native Move rejects malformed metadata and mismatched or fractional raw frames", () => {
  const invalid = [
    { ...movementBody, rawFrames: undefined },
    { ...movementBody, rawFrames: [movementBody.rawFrames[0]] },
    { ...movementBody, rawFrames: [[[0, 0, 0]], [[0, 0, 0]]] },
    { ...movementBody, rawFrames: [[[.5, 0, 0], [0, 0, 0]], movementBody.rawFrames[1]] },
    { ...movementBody, moves: Array(513).fill(movementBody.moves[0]) },
    { ...movementBody, moves: [{ target: 1, reference: 2, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 2, reference: 0, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 1, reference: -1, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 1, reference: 0, offset: [.5, 0, 0] }] },
  ];
  for (const source of invalid) {
    let rejected = false;
    try { prepareBodyModel(source, { moves: true }); } catch { rejected = true; }
    assert(rejected, "Invalid native Move input accepted");
  }
});
test("native Move changes visible geometry and remains deterministic while scrubbing", () => {
  const preview = new BaseTexturePreview(prepareBodyModel(movementBody, { moves: true, attachments: true }),
    new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  const next = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== next[i]) && first.every((v, i) => v === back[i]), "Move scrub lost deterministic geometry");
});

const headBody = {
  ...movementBody,
  balls: [{ ...baseBody.balls[0], radius: 16 }, { ...baseBody.balls[0], radius: 18 }],
  head: { percent: 120, balance: 10, pivot: 0, balls: [1], baseSizes: [32, 31], sizeOffsets: [0, 5] },
  attachments: {
    ...movementBody.attachments,
    balls: [{ ...movementBody.attachments.balls[0], sizeValue: 4, sizeReference: 1, radius: 20 }],
  },
};
test("head enlargement separates point percentage from BHD size percentage", () => {
  const model = prepareBodyModel(headBody, { head: true, moves: true });
  assert(model.frames[0][1].join() === "110,0,-10", "Head spacing/balance or Move order is wrong");
  assert(model.balls[1].radius === 22.5, "Must truncate 31 * 130/100 before adding breed delta 5");
  assert(model.balls[0].radius === 16 && model.frames[0][0].join() === "0,0,0", "Nonhead changed");
  assert(model.headStats.pointPercent === 110 && model.headStats.sizePercent === 130, "Head stats lost");
});
test("head caller skips point enlargement at 100 even with nonzero balance", () => {
  for (const [balance, radius] of [[10, 19.5], [-3, 17.5]]) {
    const source = { ...headBody, head: { ...headBody.head, percent: 100, balance } };
    const model = prepareBodyModel(source, { head: true, moves: true });
    assert(model.frames[0][1].join() === "100,0,-10" && !model.headStats.positions, "Native caller guard ignored");
    assert(model.balls[1].radius === radius, "Caller guard incorrectly skipped size scaling");
  }
});
test("head enlargement uses raw frames then fixed shifts when native Move is off", () => {
  const model = prepareBodyModel(headBody, { head: true });
  assert(model.frames[0][1].join() === "120,0,0", "Fixed Move applied before head or applied twice");
  assert(!model.moveStats, "Fixed Move incorrectly reported as native");
  assert(prepareBodyModel(headBody) === headBody, "Head opt-out changed baseline");
});
test("head enlargement precedes both projection passes and attachment construction", () => {
  const source = {
    ...headBody, projections: [
      { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
    ],
  };
  const model = prepareBodyModel(source, { head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][1].join() === "55,0,-5", "Base projection lost head/Move changes");
  assert(model.frames[0][2].join() === "32,0,-2", "Second projection/attachment order is wrong");
  assert(model.balls[2].radius === 24.5, "Added reference did not follow adjusted preview radius");
  assert(model.headStats && model.moveStats && model.projectionStats, "Combined statistics lost");
});
test("head projection preserves negative truncation, signed overflow and hidden pivots", () => {
  const source = {
    ...headBody, balls: [{ ...headBody.balls[0], visible: false }, headBody.balls[1]],
    frames: [[[0, 0, 0], [0, 0, 0]]], rawFrames: [[[10, 20, 30], [7, 27, -1]]],
    frameRotations: [[[0, 0, 0], [0, 0, 0]]], moves: [],
    head: { ...headBody.head, percent: 50, balance: 0 },
  };
  const model = prepareBodyModel(source, { head: true, moves: true });
  assert(model.frames[0][1].join() === "9,23,15", "Head used floor rather than signed truncation");
  assert(model.balls[1].radius === 10, "BHD size truncation is wrong");
  const overflow = prepareBodyModel({
    ...source, rawFrames: [[[32767, 0, 0], [-32768, 0, 0]]],
    head: { ...source.head, percent: 2147483647 },
  }, { head: true, moves: true });
  assert(overflow.frames[0][1][0] === -11142, "Native signed product overflow lost");
});
test("head scale sum and difference use signed 32-bit arithmetic", () => {
  const model = prepareBodyModel({
    ...headBody, moves: [],
    head: { ...headBody.head, percent: 2147483647, balance: -1, baseSizes: [32, 2], sizeOffsets: [0, 0] },
  }, { head: true, moves: true });
  assert(model.headStats.pointPercent === -2147483648 && model.balls[1].radius === 0, "Head arithmetic did not wrap");
});
test("head enlargement is pure and changes sampling diameter without changing raw rotations", () => {
  const before = JSON.stringify(headBody);
  const model = prepareBodyModel(headBody, { head: true, moves: true, attachments: true });
  assert(JSON.stringify(headBody) === before, "Head mutated input data");
  assert(JSON.stringify(model.frameRotations.slice(0).map(frame => frame.slice(0, 2))) ===
    JSON.stringify(headBody.frameRotations), "Head altered base rotation bytes");
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(headBody, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  assert(raw.traces.get(1).diameter === 27 && preview.traces.get(1).diameter === 34,
    "Texture sampler did not use head-adjusted diameter");
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Head preview did not change pixels or scrub deterministically");
});
test("head enlargement rejects malformed membership, sizes, raw frames and attachment references", () => {
  for (const change of [
    { head: undefined }, { head: { ...headBody.head, balls: [1, 1] } },
    { head: { ...headBody.head, balls: [-1] } }, { head: { ...headBody.head, pivot: 2 } },
    { head: { ...headBody.head, percent: 1.5 } }, { head: { ...headBody.head, balance: 2147483648 } },
    { head: { ...headBody.head, baseSizes: [32] } }, { head: { ...headBody.head, sizeOffsets: [0, NaN] } },
    { rawFrames: undefined }, { rawFrames: [[[.5, 0, 0], [0, 0, 0]], headBody.rawFrames[1]] },
    { attachments: { balls: [{ ...headBody.attachments.balls[0], sizeReference: 2 }], lines: [] } },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...headBody, ...change }, { head: true }); } catch { rejected = true; }
    assert(rejected, "Invalid head metadata was accepted");
  }
});
test("head enlargement refuses oversized texture samples instead of silently clamping", () => {
  let rejected = false;
  try {
    const model = prepareBodyModel({ ...headBody, head: { ...headBody.head, percent: 1000 } }, { head: true });
    new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  } catch { rejected = true; }
  assert(rejected, "Oversized head texture was silently clamped");
});

function extensionBody(species = "cat", body = 10, face = 5) {
  const frames = [[3, 4, 0], [4, 0, 3]].map(direction => {
    const points = Array.from({ length: 67 }, () => [0, 0, 0]);
    points[species === "cat" ? 6 : 50] = [...direction];
    points[species === "cat" ? 29 : 53] = [...direction];
    return points;
  });
  return {
    species, baseBallCount: 67, balls: Array.from({ length: 67 }, () => ({ ...baseBody.balls[0] })),
    frames, rawFrames: frames, frameRotations: frames.map(() => Array.from({ length: 67 }, () => [0, 0, 0])),
    lines: [], attachments: { balls: [], lines: [] }, moves: [], projections: [], extensions: { body, face },
  };
}
test("body extension moves the exact species rear/tail/limb set and half-shifts the belly", () => {
  for (const [species, ids, belly] of [
    ["cat", [0, 1, 3, 25, 26, 32, 33, 34, 35, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54], 2],
    ["dog", [0, 12, 16, 19, 20, 21, 22, 24, 36, 40, 43, 44, 45, 46, 49, 57, 58, 59, 60, 61, 62], 48],
  ]) {
    const source = extensionBody(species, 10, 0);
    const model = prepareBodyModel(source, { extensions: true });
    source.rawFrames[0].forEach((point, id) => {
      const delta = ids.includes(id) ? [-6, -8, 0] : id === belly ? [-3, -4, 0] : [0, 0, 0];
      assert(model.frames[0][id].join() === point.map((v, axis) => v + delta[axis]).join(),
        `${species} body changed wrong ball ${id}`);
    });
    assert(model.frames[1][species === "cat" ? 3 : 49].join() === "-8,0,-6", "Extension ignored changing pose direction");
  }
});
test("face extension preserves exact species targets including the native duplicate ball 65", () => {
  for (const [species, ids] of [
    ["cat", [4, 5, 7, 30, 31, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62]],
    ["dog", [15, 17, 39, 41, 51, 55, 56, 63, 64]],
  ]) {
    const source = extensionBody(species, 0, 5);
    source.balls[65].visible = false;
    const model = prepareBodyModel(source, { extensions: true });
    source.rawFrames[0].forEach((point, id) => {
      const delta = ids.includes(id) ? [-3, -4, 0] : id === 65 ? [-6, -8, 0] : [0, 0, 0];
      assert(model.frames[0][id].join() === point.map((v, axis) => v + delta[axis]).join(),
        `${species} face changed wrong ball ${id}`);
    });
    assert(model.frames[0][66].join() === "0,0,0", "Duplicate ball 65 was incorrectly changed to ball 66");
  }
});
test("extensions truncate vector length before division and half-offsets toward zero", () => {
  const source = extensionBody("cat", 2, 0);
  source.rawFrames[0][6] = [1, 1, 1];
  const model = prepareBodyModel(source, { extensions: true });
  assert(model.frames[0][3].join() === "-2,-2,-2", "Used untruncated Euclidean length");
  const odd = prepareBodyModel(extensionBody("cat", 4, 0), { extensions: true });
  assert(odd.frames[0][3].join() === "-2,-3,0" && odd.frames[0][2].join() === "-1,-1,0",
    "Used floor or halved extension amount before normalizing");
});
test("negative extension shortens and coincident anchors remain a native no-op", () => {
  const source = extensionBody("dog", -5, -5);
  const model = prepareBodyModel(source, { extensions: true });
  assert(model.frames[0][49].join() === "3,4,0" && model.frames[0][55].join() === "3,4,0", "Negative sign lost");
  source.rawFrames[0][50] = [0, 0, 0];
  source.rawFrames[0][53] = [0, 0, 0];
  const zero = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(zero.frames[0]) === JSON.stringify(source.rawFrames[0]), "Coincident anchors invented a direction");
});
test("extensions wrap vector differences before normalizing and offset shorts before halving", () => {
  const source = extensionBody("cat", 1, 0);
  source.rawFrames[0][6] = [32767, 0, 0];
  source.rawFrames[0][3] = [-32768, 0, 0];
  const difference = prepareBodyModel(source, { extensions: true });
  assert(difference.frames[0][3].join() === "-32767,0,0", "Vector difference was not a signed short");
  source.rawFrames[0][6] = [32761, 0, 0];
  source.rawFrames[0][3] = [32760, 0, 0];
  source.extensions.body = 40000;
  const offset = prepareBodyModel(source, { extensions: true });
  assert(offset.frames[0][3].join() === "-7240,0,0" && offset.frames[0][2].join() === "12768,0,0",
    "Offset or position did not wrap before belly half-offset");
});
test("extension products and negation use native signed 32-bit arithmetic", () => {
  for (const amount of [2147483647, -2147483648]) {
    const model = prepareBodyModel(extensionBody("cat", amount, 0), { extensions: true });
    assert(model.frames[0][3].join() === "26215,0,0", "Native product overflow or negation changed");
  }
});
test("extensions start from untouched frames and preserve zero/default opt-out behavior", () => {
  const source = extensionBody("cat", 0, 0);
  source.frames = source.frames.map(frame => frame.map(() => [999, 999, 999]));
  const model = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(source.rawFrames), "Prototype shifts leaked into extensions");
  assert(model.extensionStats.body === 0 && model.extensionStats.face === 0, "Neutral extension stats missing");
  assert(prepareBodyModel(source) === source, "Opt-out changed prior preview");
  const missing = { ...source, extensions: undefined };
  assert(prepareBodyModel(missing) === missing, "Disabled option inspected unsupported metadata");
});
test("extensions run before head, Move, both projection passes and raw attachments", () => {
  const source = extensionBody();
  source.head = { percent: 200, balance: 0, pivot: 24, balls: [3, 37], baseSizes: Array(67).fill(32), sizeOffsets: Array(67).fill(0) };
  source.moves = [{ target: 3, reference: 6, offset: [10, 0, 0] }];
  source.frameRotations[0][6] = [0, 64, 0];
  source.attachments = { balls: [{ ...attachmentBall, parent: 3, sizeReference: null }], lines: [] };
  source.projections = [{ anchor: 24, target: 67, percent: 50 }, { anchor: 24, target: 3, percent: 50 }];
  const model = prepareBodyModel(source, { extensions: true, head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][3].join() === "-6,-8,-5", "Body/head/Move/base projection order wrong");
  assert(model.frames[0][37].join() === "-6,-8,0", "Face was not extended before head enlargement");
  assert(model.frames[0][67].join() === "2,-4,-2", "Attachment/second projection order wrong");
  assert(model.extensionStats && model.headStats && model.moveStats && model.projectionStats, "Combined stats lost");
  const fixed = prepareBodyModel(source, { extensions: true });
  assert(fixed.frames[0][3].join() === "4,-8,0" && !fixed.moveStats, "Fixed Move double-applied or rotated");
});
test("extension metadata and raw frame validation reject malformed inputs", () => {
  const source = extensionBody();
  for (const change of [
    { species: "rabbit" }, { species: "__proto__" }, { baseBallCount: 66 }, { extensions: undefined },
    { extensions: { body: 0 } }, { extensions: { body: 1.5, face: 0 } },
    { extensions: { body: 0, face: 2147483648 } }, { extensions: { body: NaN, face: 0 } },
    { rawFrames: undefined }, { rawFrames: [source.rawFrames[0]] },
    { rawFrames: [source.rawFrames[0].slice(1), source.rawFrames[1]] },
    { rawFrames: [source.rawFrames[0].map(() => [.5, 0, 0]), source.rawFrames[1]] },
    { rawFrames: [source.rawFrames[0].map(() => [32768, 0, 0]), source.rawFrames[1]] },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { extensions: true }); } catch { rejected = true; }
    assert(rejected, "Invalid extension metadata was accepted");
  }
});
test("extensions preserve source data, sizes, colors and texture traces while moving pixels", () => {
  const source = extensionBody();
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(source) === before && model.balls === source.balls &&
    model.frameRotations === source.frameRotations, "Extensions mutated source or appearance");
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  for (const [id, state] of preview.traces) {
    assert(JSON.stringify(state.trace) === JSON.stringify(raw.traces.get(id).trace), "Extension changed texture rotation");
  }
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Extensions did not change pixels or remain deterministic");
});

const legChains = {
  cat: { hind: [[42, 1, 33, 26], [41, 0, 32, 25]], front: [[42, 64, 13, 39], [41, 63, 12, 38]] },
  dog: { hind: [[36, 24, 40, 43], [12, 0, 16, 19]], front: [[37, 47, 31, 42], [13, 23, 7, 18]] },
};
function legBody(species = "cat", front = 10, hind = 5) {
  const model = extensionBody(species, 0, 0);
  model.legs = { front, hind };
  model.rawFrames = model.frames = [Array.from({ length: 67 }, () => [0, 0, 0])];
  model.frameRotations = [Array.from({ length: 67 }, () => [0, 0, 0])];
  for (const pair of Object.values(legChains[species])) {
    pair.forEach((chain, side) => chain.forEach((id, joint) => {
      model.rawFrames[0][id] = [side ? 10 : -10, [0, 5, 15, 25][joint], 0];
    }));
  }
  return model;
}
test("static legs rebuild all species chains and translate exactly the native torso sets", () => {
  for (const [species, rear, fore, belly] of [
    ["cat", [3, 43, 44, 45, 46, 47, 48],
      [4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 24, 27, 28, 29, 30, 31, 36, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62, 65, 65], 2],
    ["dog", [49, 57, 58, 59, 60, 61, 62],
      [1, 2, 3, 4, 5, 6, 8, 14, 15, 17, 25, 26, 27, 28, 29, 30, 32, 38, 39, 41, 50, 51, 52, 53, 54, 55, 56, 63, 64, 65, 65], 48],
  ]) {
    const source = legBody(species);
    const expected = structuredClone(source.rawFrames[0]);
    for (const chain of legChains[species].hind) chain.slice(1).forEach((id, joint) => { expected[id][1] = [6, 21, 36][joint]; });
    for (const chain of legChains[species].front) chain.slice(1).forEach((id, joint) => { expected[id][1] = [7, 27, 47][joint]; });
    for (const id of rear) expected[id][1] += 11;
    for (const id of fore) expected[id][1] += 22;
    expected[belly][1] += 16;
    const model = prepareBodyModel(source, { legs: true });
    assert(JSON.stringify(model.frames[0]) === JSON.stringify(expected), `${species} native chain/torso membership differs`);
    assert(model.legStats.front === 10 && model.legStats.hind === 5 && !model.extensionStats, "Independent leg stats lost");
  }
});
test("front and hind parameters remain independent and negative fifths truncate toward zero", () => {
  for (const species of ["cat", "dog"]) {
    const frontOnly = prepareBodyModel(legBody(species, 10, 0), { legs: true });
    const hindOnly = prepareBodyModel(legBody(species, 0, 5), { legs: true });
    const chain = legChains[species];
    assert(frontOnly.frames[0][chain.hind[0][3]][1] === 25 && frontOnly.frames[0][chain.front[0][3]][1] === 47,
      "Front extension changed hind chain");
    assert(hindOnly.frames[0][chain.front[0][3]][1] === 25 && hindOnly.frames[0][chain.hind[0][3]][1] === 36,
      "Hind extension changed front chain");
    const negative = prepareBodyModel(legBody(species, -3, -3), { legs: true });
    for (const pair of Object.values(chain)) {
      assert(negative.frames[0][pair[0][1]][1] === 5 && negative.frames[0][pair[0][3]][1] === 19,
        "Negative one-fifth extension was floored instead of truncated");
    }
  }
});
test("static legs capture original segment directions before reconstructing a bent chain", () => {
  const source = legBody("dog", 0, 10);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, i) => { source.rawFrames[0][id] = [[0, 0, 0], [3, 4, 0], [3, 10, 8], [3, 10, 18]][i]; });
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][chain[1]].join() === "4,5,0" &&
    model.frames[0][chain[2]].join() === "4,17,16" &&
    model.frames[0][chain[3]].join() === "4,17,36", "Bent chain directions were recaptured after earlier joints moved");
});
test("leg shortening rescales whole vectors and does not clamp negative target lengths", () => {
  const source = legBody("dog", 0, -20);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, i) => { source.rawFrames[0][id] = [[0, 0, 0], [3, 4, 0], [3, 10, 8], [3, 10, 18]][i]; });
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][chain[1]].join() === "0,0,0", "Used old vector plus a separately rounded extension");
  assert(model.frames[0][chain[3]].join() === "0,-6,-18", "Negative segment lengths were silently clamped");
});
test("leg torso shifts use differences of truncated joint midpoints, not averaged displacements", () => {
  const source = legBody("dog", 0, 1);
  legChains.dog.hind.forEach((chain, side) => chain.forEach((id, joint) => {
    source.rawFrames[0][id] = [-5 + side + joint, 0, 0];
  }));
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][43][0] === 0 && model.frames[0][19][0] === 1, "Fixture should move both hips by two");
  assert(model.frames[0][49].join() === "1,0,0" && model.frames[0][48].join() === "0,0,0",
    "Midpoint rounding order changed the torso shift");
});
test("leg chains preserve signed-short differences, reconstructed positions and zero-length segments", () => {
  const source = legBody("dog", 0, 5);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, joint) => { source.rawFrames[0][id] = [[32767, 0, 0], [-32768, 0, 0], [-32767, 0, 0], [-32766, 0, 0]][joint]; });
  const wrapped = prepareBodyModel(source, { legs: true });
  assert(wrapped.frames[0][chain[1]][0] === -32767 && wrapped.frames[0][chain[3]][0] === -32755,
    "Leg vector difference or addition did not wrap");
  chain.forEach((id, joint) => { source.rawFrames[0][id] = [0, [0, 0, 10, 20][joint], 0]; });
  const zero = prepareBodyModel(source, { legs: true });
  assert(zero.frames[0][chain[1]][1] === 0 && zero.frames[0][chain[3]][1] === 30,
    "Zero-length segment invented a direction or prevented later reconstruction");
});
test("leg length numerators preserve signed 32-bit overflow", () => {
  for (const [amount, first, end] of [[2147483647, -26214, -26214], [-2147483648, 26216, 26218]]) {
    const source = legBody("dog", amount, 0);
    for (const chain of legChains.dog.front) {
      chain.forEach((id, joint) => { source.rawFrames[0][id] = [0, joint, 0]; });
    }
    const model = prepareBodyModel(source, { legs: true });
    assert(model.frames[0][47][1] === first && model.frames[0][42][1] === end,
      "Leg length addition, product or signed-word output lost native overflow");
  }
});
test("static leg opt-out and neutral parameters preserve existing modes without source mutation", () => {
  const source = legBody("cat", 0, 0);
  source.frames = source.frames.map(frame => frame.map(() => [999, 999, 999]));
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { legs: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(source.rawFrames), "Zero leg parameters changed raw coordinates");
  assert(JSON.stringify(source) === before && prepareBodyModel(source) === source, "Opt-out or source preservation failed");
  const missing = { ...source, legs: undefined };
  assert(prepareBodyModel(missing) === missing, "Disabled leg option validated unused metadata");
  assert(model.balls === source.balls && model.frameRotations === source.frameRotations, "Static legs changed size or rotation");
});
test("leg reconstruction uses the output of body extension rather than resetting to raw frames", () => {
  const source = legBody("cat", 7, 8);
  source.extensions.body = 10;
  source.rawFrames[0][6] = [40, 0, 0];
  const body = prepareBodyModel(source, { extensions: true });
  const expected = prepareBodyModel({ ...source, rawFrames: body.frames }, { legs: true });
  const combined = prepareBodyModel(source, { extensions: true, legs: true });
  assert(JSON.stringify(combined.frames) === JSON.stringify(expected.frames), "Body-before-legs stage output was lost");
  const legsFirst = prepareBodyModel(source, { legs: true });
  const reversed = prepareBodyModel({ ...source, rawFrames: legsFirst.frames }, { extensions: true });
  assert(JSON.stringify(combined.frames) !== JSON.stringify(reversed.frames), "Fixture does not distinguish wrong stage order");
});
test("legs precede face, head, Move, both projection passes and attachments", () => {
  const source = legBody();
  source.extensions.face = 5;
  source.rawFrames[0][37] = [0, -5, 0];
  source.head = { percent: 200, balance: 0, pivot: 24, balls: [37], baseSizes: Array(67).fill(32), sizeOffsets: Array(67).fill(0) };
  source.moves = [{ target: 37, reference: 0, offset: [0, 3, 0] }];
  source.attachments = { balls: [{ ...attachmentBall, parent: 37, sizeReference: null }], lines: [] };
  source.projections = [{ anchor: 24, target: 67, percent: 50 }, { anchor: 24, target: 37, percent: 50 }];
  const model = prepareBodyModel(source, { legs: true, extensions: true, head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][37].join() === "0,14,0" && model.frames[0][67].join() === "5,18,0",
    "Leg/face/head/Move/projection/attachment order is wrong");
  assert(model.legStats && model.extensionStats && model.headStats && model.moveStats && model.projectionStats,
    "Combined leg pipeline statistics lost");
});
test("leg metadata and raw-frame bounds fail explicitly", () => {
  const source = legBody();
  for (const change of [
    { legs: undefined }, { legs: { front: 0 } }, { legs: { front: "5", hind: 0 } },
    { legs: { front: 0, hind: .5 } }, { legs: { front: NaN, hind: 0 } },
    { legs: { front: 0, hind: 2147483648 } }, { legs: { front: -2147483649, hind: 0 } },
    { species: "rabbit" }, { baseBallCount: 66 }, { rawFrames: [] },
    { rawFrames: [source.rawFrames[0].map(() => [32768, 0, 0])] },
    { rawFrames: [source.rawFrames[0].map(() => [.5, 0, 0])] },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { legs: true }); } catch { rejected = true; }
    assert(rejected, "Invalid leg preview metadata accepted");
  }
});
test("static legs change rendered pixels but preserve texture traces and deterministic scrubbing", () => {
  const source = legBody();
  source.rawFrames.push(source.rawFrames[0].map(point => [point[0], point[2], point[1]]));
  source.frameRotations.push(source.frameRotations[0].map(rotation => [...rotation]));
  const model = prepareBodyModel(source, { legs: true });
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  for (const [id, state] of preview.traces) {
    assert(JSON.stringify(state.trace) === JSON.stringify(raw.traces.get(id).trace), "Leg stage changed texture orientation");
  }
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Leg preview did not change pixels or scrub deterministically");
});

const footMembers = {
  cat: [16, 17, 18, 19, 20, 21, 22, 23, 34, 35, 41, 42, 49, 50, 51, 52, 53, 54],
  dog: [9, 10, 11, 12, 13, 20, 21, 22, 33, 34, 35, 36, 37, 44, 45, 46],
};
function extremityBody(species = "cat", percent = 120, balance = 10) {
  const source = extensionBody(species, 0, 0);
  source.balls = source.balls.map(ball => ({ ...ball, radius: 18 }));
  source.ears = { percent: species === "cat" ? 55 : 120 };
  source.feet = { percent, balance, balls: [...footMembers[species]],
    baseSizes: Array(67).fill(31), sizeOffsets: Array(67).fill(5) };
  return source;
}
test("cat ears project only balls 9 and 11 around head 24 with signed XYZ truncation", () => {
  const source = extremityBody();
  source.rawFrames[0][24] = [10, 20, 30];
  source.rawFrames[0][9] = [21, -3, 32];
  source.rawFrames[0][11] = [-1, 43, 28];
  source.balls[24].visible = false;
  const model = prepareBodyModel(source, { ears: true });
  assert(model.frames[0][9].join() === "16,8,31" && model.frames[0][11].join() === "4,32,29",
    "Cat ear spacing, pivot visibility or signed truncation is wrong");
  source.rawFrames[0].forEach((point, id) => {
    if (![9, 11].includes(id)) assert(model.frames[0][id].join() === point.join(), `Unexpected ear ball ${id}`);
  });
  assert(model.balls === source.balls && model.earStats.balls === 2, "Ears changed sizes or wrong point count");
});
test("dog ear tips use their already-projected intermediate points", () => {
  const source = extremityBody("dog");
  for (const [id, x] of [[52, 10], [5, 30], [29, -10], [6, 50], [30, -30]]) source.rawFrames[0][id] = [x, 0, 0];
  const model = prepareBodyModel(source, { ears: true });
  assert([5, 29, 6, 30].map(id => model.frames[0][id][0]).join() === "34,-14,53,-33", "Dog ear writes were not sequential");
  source.rawFrames[0].forEach((point, id) => {
    if (![5, 29, 6, 30].includes(id)) assert(model.frames[0][id].join() === point.join(), `Unexpected dog ear ball ${id}`);
  });
  assert(model.earStats.balls === 4, "Dog ear statistics lost");
});
test("ear percentage supports native neutral, zero, negative and overflow arithmetic", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [1, -1, 0];
  for (const [percent, expected] of [[100, 1], [0, 0], [-100, -1], [-2147483648, 20972]]) {
    source.ears.percent = percent;
    const model = prepareBodyModel(source, { ears: true });
    assert(model.frames[0][9][0] === expected, `Ear arithmetic failed at ${percent}`);
    assert(model.earStats.positions === (percent !== 100), "Neutral ear guard ignored");
  }
  source.ears.percent = 2147483647;
  source.rawFrames[0][24] = [32767, 0, 0];
  source.rawFrames[0][9] = [-32768, 0, 0];
  assert(prepareBodyModel(source, { ears: true }).frames[0][9][0] === -11142, "Ear signed product/wrapping lost");
});
test("feet project exactly twelve toe points but size all native hand and foot members", () => {
  for (const [species, targets] of [
    ["cat", [19, 20, 21, 16, 17, 18, 52, 53, 54, 49, 50, 51]],
    ["dog", [33, 34, 35, 9, 10, 11, 44, 45, 46, 20, 21, 22]],
  ]) {
    const source = extremityBody(species);
    source.rawFrames[0] = Array.from({ length: 67 }, (_, id) => [id * 10, -id * 10, id]);
    const model = prepareBodyModel(source, { feet: true });
    const first = targets[0];
    assert(model.frames[0][first].join() === [first * 10 - 4, -first * 10 + 4, first].join(), "Wrong front paw pivot/spacing");
    for (let id = 0; id < 67; id++) {
      const changed = model.frames[0][id].join() !== source.rawFrames[0][id].join();
      assert(changed === targets.includes(id), `${species} wrong foot position target ${id}`);
      assert(model.balls[id].radius === (footMembers[species].includes(id) ? 22.5 : 18), `${species} wrong foot size member ${id}`);
    }
    assert(model.feetStats.pointPercent === 110 && model.feetStats.sizePercent === 130, "Foot balance lost");
  }
});
test("foot spacing pivots are exact for all four paws in both species", () => {
  for (const [species, groups] of [
    ["cat", [[23, [19, 20, 21]], [22, [16, 17, 18]], [42, [52, 53, 54]], [41, [49, 50, 51]]]],
    ["dog", [[37, [33, 34, 35]], [13, [9, 10, 11]], [36, [44, 45, 46]], [12, [20, 21, 22]]]],
  ]) {
    const source = extremityBody(species, 50, 0);
    for (const [anchor, targets] of groups) {
      source.rawFrames[0][anchor] = [anchor, -anchor, 20];
      source.balls[anchor].visible = false;
      for (const target of targets) source.rawFrames[0][target] = [anchor + 11, -anchor - 23, 23];
    }
    const model = prepareBodyModel(source, { feet: true });
    for (const [anchor, targets] of groups) {
      for (const target of targets) {
        assert(model.frames[0][target].join() === [anchor + 5, -anchor - 11, 21].join(), `${species} wrong paw pair ${anchor}/${target}`);
      }
    }
  }
});
test("foot position targets ignore custom size membership", () => {
  const source = extremityBody();
  source.feet.balls = [0];
  source.rawFrames[0][19] = [100, 0, 0];
  const model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 110 && model.frames[0][0].join() === "0,0,0", "Foot areas incorrectly replaced fixed toe rules");
  assert(model.balls[0].radius === 22.5 && model.balls[19].radius === 18, "Foot sizing ignored custom membership");
});
test("foot caller guard uses first percentage while BHD size uses percentage plus balance", () => {
  const source = extremityBody("cat", 100, 10);
  source.rawFrames[0][19] = [100, 0, 0];
  let model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 100 && !model.feetStats.positions && model.balls[19].radius === 19.5,
    "Foot guard incorrectly skipped sizing or changed spacing");
  source.feet.percent = 90;
  source.feet.balance = -10;
  model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 100 && model.feetStats.positions && model.balls[19].radius === 14.5,
    "Foot scale signs or effective-100 spacing are wrong");
});
test("foot arithmetic preserves wide differences, scale overflow and zero-radius results", () => {
  const source = extremityBody("cat", 50, 0);
  source.rawFrames[0][23] = [32767, 0, 0];
  source.rawFrames[0][19] = [-32768, 0, 0];
  assert(prepareBodyModel(source, { feet: true }).frames[0][19][0] === 0, "Foot difference was shortened before multiplication");
  source.rawFrames[0][23] = [0, 0, 0];
  source.rawFrames[0][19] = [1, 0, 0];
  source.feet.percent = 2147483647;
  source.feet.balance = -1;
  source.feet.baseSizes.fill(2);
  source.feet.sizeOffsets.fill(0);
  const model = prepareBodyModel(source, { feet: true });
  assert(model.feetStats.pointPercent === -2147483648 && model.feetStats.sizePercent === 2147483646,
    "Foot scales did not wrap as signed 32-bit values");
  assert(model.frames[0][19][0] === 20972 && model.balls[19].radius === 0, "Foot integer overflow lost");
});
test("ears and feet stay opt-in and apply fixed Move only after raw geometry", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [100, 0, 0];
  source.rawFrames[0][19] = [100, 0, 0];
  source.moves = [{ target: 9, reference: 0, offset: [10, 0, 0] }, { target: 19, reference: 0, offset: [10, 0, 0] }];
  const model = prepareBodyModel(source, { ears: true, feet: true });
  assert(model.frames[0][9][0] === 65 && model.frames[0][19][0] === 120, "Ear/feet stages reset prior frames or doubled Move");
  assert(!model.moveStats, "Fixed shifts reported as native Move");
  source.ears = source.feet = undefined;
  assert(prepareBodyModel(source) === source, "Disabled ear/feet options altered baseline or validated unused metadata");
});
test("complete anatomy keeps leg/head changes and sizes through ears, feet, Move and both projection passes", () => {
  const source = legBody();
  const metadata = extremityBody();
  source.feet = metadata.feet;
  source.ears = { percent: 50 };
  source.head = { ...metadata.feet, percent: 120, balance: 10, pivot: 24, balls: [9] };
  source.rawFrames[0][9] = [100, 0, 0];
  source.rawFrames[0][19] = [100, 0, 0];
  source.moves = [{ target: 9, reference: 0, offset: [10, 0, 0] }, { target: 19, reference: 0, offset: [10, 0, 0] }];
  source.attachments = { balls: [
    { ...attachmentBall, parent: 19, sizeReference: 19, sizeValue: 4, radius: 20 },
    { ...attachmentBall, parent: 9, sizeReference: 9, sizeValue: 4, radius: 20 },
  ], lines: [] };
  source.projections = [19, 9, 67].map(target => ({ anchor: 24, target, percent: 50 }));
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, {
    extensions: true, legs: true, head: true, ears: true, feet: true, moves: true, projections: true, attachments: true,
  });
  assert(model.frames[0][26][1] === 36, "Ear/feet stage reset leg extension");
  assert(model.frames[0][9].join() === "32,22,0" && model.frames[0][19].join() === "60,11,0", "Head/ears/feet/Move/base projection order wrong");
  assert(model.frames[0][67].join() === "35,17,0" && model.frames[0][68].join() === "42,22,0", "Attachment/second projection order wrong");
  assert(model.balls[9].radius === 22.5 && model.balls[19].radius === 22.5 &&
    model.balls[67].radius === 24.5 && model.balls[68].radius === 24.5, "Feet reset head sizing or attachment references");
  assert(JSON.stringify(source) === before, "Combined anatomy mutated source data");
  assert(model.extensionStats && model.legStats && model.headStats && model.earStats && model.feetStats &&
    model.moveStats && model.projectionStats, "Combined statistics lost");
});
test("ear and foot metadata and raw-frame bounds fail explicitly", () => {
  const source = extremityBody();
  for (const option of ["ears", "feet"]) {
    const invalid = [
      { [option]: undefined }, { [option]: { ...source[option], percent: "100" } },
      { [option]: { ...source[option], percent: .5 } }, { [option]: { ...source[option], percent: NaN } },
      { [option]: { ...source[option], percent: 2147483648 } }, { [option]: { ...source[option], percent: -2147483649 } },
      { species: "rabbit" }, { baseBallCount: 66 }, { rawFrames: [] },
      { rawFrames: source.rawFrames.map(frame => frame.map(() => [32768, 0, 0])) },
      { rawFrames: source.rawFrames.map(frame => frame.map(() => [.5, 0, 0])) },
    ];
    if (option === "feet") invalid.push(
      ...[{ balance: Infinity }, { balls: [19, 19] }, { balls: [-1] }, { balls: [67] }, { baseSizes: [31] },
        { baseSizes: Array(67).fill(32768) }, { sizeOffsets: Array(67).fill(.5) }].map(change => ({ feet: { ...source.feet, ...change } })),
      { attachments: { balls: [{ ...attachmentBall, sizeReference: 67, sizeValue: 4 }], lines: [] } },
    );
    for (const change of invalid) {
      let rejected = false;
      try { prepareBodyModel({ ...source, ...change }, { [option]: true }); } catch { rejected = true; }
      assert(rejected, `Invalid ${option} metadata accepted`);
    }
  }
});
test("combined head and feet reject contradictory size memberships", () => {
  const source = extremityBody();
  source.head = { ...source.feet, pivot: 24, balls: [19] };
  let rejected = false;
  try { prepareBodyModel(source, { head: true, feet: true }); } catch { rejected = true; }
  assert(rejected, "Contradictory head/foot areas accepted");
});
test("feet refuse oversized texture samples rather than silently clamping", () => {
  let rejected = false;
  try {
    new BaseTexturePreview(prepareBodyModel(extremityBody("cat", 1000, 0), { feet: true }),
      new Map([["0:65", textureFixture]]));
  } catch { rejected = true; }
  assert(rejected, "Oversized foot texture sample accepted");
});
test("ear and foot previews preserve rotations, change pixels and scrub deterministically", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [70, 70, 0];
  source.rawFrames[0][11] = [-70, 70, 0];
  source.rawFrames[0][19] = [-90, -50, 0];
  source.rawFrames[0][23] = [-30, -50, 0];
  source.rawFrames[1] = source.rawFrames[0].map(([x, y, z]) => [z, y, x]);
  const before = JSON.stringify(source);
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  for (const options of [{ ears: true }, { feet: true }, { ears: true, feet: true }]) {
    const model = prepareBodyModel(source, options);
    const preview = new BaseTexturePreview(model, pixels);
    assert(JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Ear/feet changed rotation bytes");
    for (const [id, state] of preview.traces) {
      const resized = options.feet && footMembers.cat.includes(id);
      assert(state.diameter === (resized ? 34 : 27), "Foot sampling did not follow adjusted BHD size");
      const expected = resized
        ? rawOrientationTrace(source.frameRotations.map(frame => frame[id]), textureFixture.width, textureFixture.height, 34)
        : raw.traces.get(id).trace;
      assert(JSON.stringify(state.trace) === JSON.stringify(expected), "Ear/feet texture orientation used wrong bytes or diameter");
    }
    preview.draw(ctx, 0);
    const first = ctx.getImageData(0, 0, 256, 256).data;
    preview.draw(ctx, 1);
    preview.draw(ctx, 0);
    const back = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
      "Ear/foot option did not change pixels or scrub deterministically");
  }
  assert(JSON.stringify(source) === before, "Ear/feet preview mutated source data");
});

function sizingBody() {
  return { ...headBody, moves: [],
    sizing: { baseSizes: [32, 31], sizeOffsets: [0, 5], drawSmallBalls: true, changes: [[], []] } };
}
function ageBody() {
  return { ...sizingBody(), scales: { points: 110, balls: 110 },
    ageScales: { adult: { points: 110, balls: 110 }, juvenile: { points: 87, balls: 96 } } };
}
function ageAnatomyBody() {
  const source = extremityBody("cat", 80, 10);
  source.extensions = { body: -5, face: -5 };
  source.legs = { front: 0, hind: 0 };
  source.ears = { percent: 95 };
  source.head = { percent: 115, balance: 0, pivot: 24, balls: [9, 24],
    baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, thinFat: [], changes: [[], []] };
  source.scales = { points: 110, balls: 110 };
  const adult = { extensions: { ...source.extensions }, legs: { ...source.legs }, ears: { ...source.ears },
    head: { percent: 115, balance: 0 }, feet: { percent: 80, balance: 10 }, sizeOffsets: [...source.sizing.sizeOffsets],
    moves: [], thinFat: [], projections: [], added: [] };
  const juvenile = { extensions: { body: -14, face: -2 }, legs: { front: -3, hind: 0 }, ears: { percent: 100 },
    head: { percent: 123, balance: 0 }, feet: { percent: 110, balance: 0 }, sizeOffsets: [...adult.sizeOffsets],
    moves: [], thinFat: [], projections: [], added: [] };
  juvenile.sizeOffsets[24] = -4;
  juvenile.sizeOffsets[19] = 0;
  source.ageScales = { scope: "partial-anatomy", adult: { ...source.scales }, juvenile: { points: 87, balls: 96 },
    anatomy: { adult, juvenile } };
  return source;
}
function setAgeAdded(source, juvenile = null) {
  const adult = [];
  for (const ball of source.attachments.balls) {
    ball.fuzz ??= 0;
    let parent = ball.parent, offset = [...ball.offset];
    if (parent >= source.baseBallCount) {
      const previous = adult[parent - source.baseBallCount];
      parent = previous.parent;
      offset = offset.map((value, axis) => (value + previous.offset[axis]) | 0);
    }
    adult.push({ parent, offset, fuzz: ball.fuzz, sizeValue: ball.sizeValue });
  }
  source.ageScales.anatomy.adult.added = adult;
  source.ageScales.anatomy.juvenile.added = juvenile ?? structuredClone(adult);
}
function ageAddedBody() {
  const source = ageAnatomyBody();
  source.attachments.balls = [{ ...headBody.attachments.balls[0], parent: 0, offset: [5, -7, 9],
    sizeReference: null, sizeValue: 20, fuzz: 7 }];
  setAgeAdded(source, [{ parent: 3, offset: [0, 0, -4], sizeValue: 9, fuzz: 0 }]);
  return source;
}
test("age added numeric fields blend by position and retain adult structural and whisker metadata", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].whiskerTip = true;
  source.attachments.whiskers = [{ start: 0, end: 67 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { attachments: true, sizes: true, scales: true, age: 56, ageAnatomy: true });
  const ball = model.balls[67], original = source.attachments.balls[0];
  assert(ball.offset.join() === "3,-4,3" && ball.sizeValue === 15 && ball.fuzz === 4, "Incorrect positional blend");
  for (const field of ["parent", "texture", "colorIndex", "color", "addGroup", "sizeReference", "visible", "whiskerTip"]) {
    assert(ball[field] === original[field], `Age replaced adult ${field}`);
  }
  assert(model.whiskers.some(row => row.start === 0 && row.end === 67), "Added whisker connection lost");
  assert(model.frameRadii[0][67] === (15 * model.sizeStats.scale >> 9), "Own size blended after radius quantization");
  assert(model.ageAnatomyStats.added.changedOffsets === 1 && model.ageAnatomyStats.added.changedSizes === 1 &&
    model.ageAnatomyStats.added.changedFuzz === 1 && model.ageAnatomyStats.added.compatible, "Missing added stats");
  assert(JSON.stringify(source) === before, "Age added preparation mutated its source");
});
test("age added count mismatch retains adult numeric fields instead of fading or appending rows", () => {
  for (const juvenileCount of [0, 2]) {
    const source = ageAddedBody();
    source.ageScales.anatomy.juvenile.added = Array.from({ length: juvenileCount },
      () => ({ parent: 1, offset: [30, 40, 50], sizeValue: 100, fuzz: 10 }));
    const model = prepareBodyModel(source, { attachments: true, sizes: true, scales: true, age: 12, ageAnatomy: true });
    const ball = model.balls[67], stats = model.ageAnatomyStats.added;
    assert(model.balls.length === 68 && ball.offset.join() === "5,-7,9" && ball.sizeValue === 20 && ball.fuzz === 7,
      "Mismatched added lists did not retain all adult parameters");
    assert(!stats.compatible && stats.adultCount === 1 && stats.juvenileCount === juvenileCount &&
      stats.changedOffsets === 0 && stats.changedSizes === 0 && stats.changedFuzz === 0 &&
      model.limitations.some(text => text.includes("count mismatch")), "Mismatch warning or stats missing");
  }
});
test("partial age flattens added chains before rotating while old profiles preserve chained rounding", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].offset = [1, 1, 1];
  source.attachments.balls.push({ ...source.attachments.balls[0], parent: 67, offset: [1, 1, 1] });
  setAgeAdded(source);
  for (const frame of source.frameRotations) frame[0] = [13, 27, -19];
  source.scales = { points: 256, balls: 256 };
  source.ageScales.adult = { ...source.scales };
  source.ageScales.juvenile = { ...source.scales };
  const flags = { attachments: true, sizes: true, scales: true };
  const actual = prepareBodyModel(source, { ...flags, age: 100, ageAnatomy: true });
  const manual = structuredClone(source);
  manual.attachments.balls[1].parent = 0;
  manual.attachments.balls[1].offset = [2, 2, 2];
  const flat = prepareBodyModel(manual, flags), old = prepareBodyModel(source, flags);
  assert(actual.balls[68].parent === 0 && actual.balls[68].offset.join() === "2,2,2" &&
    actual.ageAnatomyStats.added.flattened === 1, "Chain was not flattened");
  assert(JSON.stringify(actual.frames) === JSON.stringify(flat.frames), "Offsets rotated separately before flattening");
  assert(JSON.stringify(actual.frames) !== JSON.stringify(old.frames), "Fixture did not exercise chain rounding");
  assert(JSON.stringify(prepareBodyModel(source, { ...flags, age: 100 }).frames) === JSON.stringify(old.frames),
    "Scale-only profile changed chained behavior");
  source.ageScales.anatomy.juvenile.added[1].offset = [4, 6, 8];
  const halfway = prepareBodyModel(source, { ...flags, age: 56, ageAnatomy: true });
  assert(halfway.balls[68].offset.join() === "3,4,5", "Flattened endpoints did not blend by list position");
});
test("age added sizes feed reference replacement and preserve inactive groups", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].sizeReference = 0;
  source.attachments.balls.push({ ...source.attachments.balls[0], sizeReference: null, addGroup: 1, visible: false });
  setAgeAdded(source);
  source.ageScales.anatomy.juvenile.added.forEach(ball => { ball.sizeValue = 40; });
  const model = prepareBodyModel(source, { attachments: true, sizes: true, scales: true, age: 56, ageAnatomy: true });
  for (const frame of model.frameRadii) {
    assert(frame[67] === frame[0] + (30 * model.sizeStats.scale >> 8), "Reference ignored blended own size");
    assert(frame[68] === 0, "Inactive added group became sized");
  }
  assert(!model.balls[68].visible && model.balls[68].addGroup === 1, "Inactive adult group changed");
});
test("age added endpoints have no early anatomical offset and attachments remain optional", () => {
  const source = ageAddedBody(), flags = { sizes: true, scales: true, ageAnatomy: true };
  for (const age of [0, 6, 12]) {
    const model = prepareBodyModel(source, { ...flags, age });
    const ball = model.attachments.balls[0];
    assert(ball.offset.join() === "0,0,-4" && ball.sizeValue === 9 && ball.fuzz === 0, "Early offset changed added anatomy");
    assert(model.balls.length === source.baseBallCount, "Disabled attachments were constructed");
  }
  const grown = prepareBodyModel(source, { ...flags, age: 100 });
  assert(grown.attachments.balls[0].offset.join() === "5,-7,9" && grown.attachments.balls[0].sizeValue === 20,
    "Age 100 did not restore adult added numeric values");
});
test("age added own sizes and fuzz preserve signed product overflow even at juvenile endpoints", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].sizeValue = -2000000000;
  source.attachments.balls[0].fuzz = 2000000000;
  setAgeAdded(source, [{ parent: 0, offset: [0, 0, 0], sizeValue: 2000000000, fuzz: -2000000000 }]);
  const blend = (a, j, w) => Number(BigInt.asIntN(32, BigInt(a) +
    BigInt.asIntN(32, BigInt.asIntN(32, BigInt(j) - BigInt(a)) * BigInt(w)) / 100n));
  for (const [age, weight] of [[12, 100], [56, 50], [100, 0]]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    const ball = model.attachments.balls[0];
    assert(ball.sizeValue === blend(-2000000000, 2000000000, weight) &&
      ball.fuzz === blend(2000000000, -2000000000, weight), "Added signed interpolation overflow changed");
  }
});
test("malformed age added metadata and adult disagreement fail without affecting older profiles", () => {
  for (const change of [
    source => { source.ageScales.anatomy.juvenile.added = null; },
    source => { source.ageScales.anatomy.adult.added = []; },
    source => { source.ageScales.anatomy.adult.added[0].sizeValue++; },
    source => { source.ageScales.anatomy.juvenile.added[0].offset[0] = 32768; },
    source => { source.ageScales.anatomy.juvenile.added[0].parent = 67; },
    source => { source.ageScales.anatomy.juvenile.added[0].fuzz = 1.5; },
    source => { delete source.attachments.balls[0].fuzz; },
  ]) {
    const source = ageAddedBody();
    change(source);
    let failed = false;
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true }); }
    catch { failed = true; }
    assert(failed, "Malformed added metadata was silently accepted");
    assert(prepareBodyModel(source, { sizes: true, scales: true, age: 56 }).balls.length === 67,
      "Malformed partial metadata broke scale-only preview");
  }
});
test("partial age anatomy uses adult-based signed interpolation independently for every channel", () => {
  const model = prepareBodyModel(ageAnatomyBody(), { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(model.extensions.body === -9 && model.extensions.face === -4 &&
    model.legs.front === -1 && model.legs.hind === 0 && model.ears.percent === 97 &&
    model.head.percent === 119 && model.head.balance === 0 && model.feet.percent === 95 && model.feet.balance === 5,
    "Incorrect anatomical blend or reversed rounding");
  assert(model.sizing.sizeOffsets[24] === 1 && model.sizing.sizeOffsets[19] === 3 &&
    model.ageAnatomyStats.changedBaseOffsets === 2, "Base offset interpolation is incorrect");
});
test("partial anatomy is blended before existing geometry and radius stages and honors their toggles", () => {
  const source = ageAnatomyBody(), before = JSON.stringify(source);
  const flags = { extensions: true, legs: true, head: true, ears: true, feet: true, moves: true,
    attachments: true, projections: true, sizes: true, scales: true };
  const offsets = [...source.sizing.sizeOffsets];
  offsets[24] = 1; offsets[19] = 3;
  const expected = { ...source, extensions: { body: -9, face: -4 }, legs: { front: -1, hind: 0 },
    ears: { percent: 97 }, head: { ...source.head, percent: 119, balance: 0, sizeOffsets: offsets },
    feet: { ...source.feet, percent: 95, balance: 5, sizeOffsets: offsets },
    sizing: { ...source.sizing, sizeOffsets: offsets }, scales: { points: 99, balls: 103 } };
  for (const options of [flags, { sizes: true, scales: true }, { ...flags, head: false, feet: false }]) {
    const actual = prepareBodyModel(source, { ...options, age: 56, ageAnatomy: true });
    const manual = prepareBodyModel(expected, options);
    assert(JSON.stringify(actual.frames) === JSON.stringify(manual.frames) &&
      JSON.stringify(actual.frameRadii) === JSON.stringify(manual.frameRadii), "Blend ran after geometry or ignored toggles");
  }
  assert(JSON.stringify(source) === before, "Partial anatomy mutated source data");
});
test("partial anatomy uses the same juvenile parameters before age 12 without early anatomical offsets", () => {
  const source = ageAnatomyBody();
  for (const age of [0, 6, 11, 12]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    const juvenile = source.ageScales.anatomy.juvenile;
    for (const area of ["extensions", "legs", "ears", "head", "feet"]) {
      for (const key of Object.keys(juvenile[area])) assert(model[area][key] === juvenile[area][key], "Early offset altered anatomy");
    }
    assert(model.sizing.sizeOffsets.join() === juvenile.sizeOffsets.join(), "Early offset altered base sizes");
  }
});
test("partial anatomy without juvenile-only Move preserves adult output at 100 and leaves scale-only unchanged", () => {
  const source = ageAnatomyBody();
  const flags = { sizes: true, scales: true, head: true, feet: true, ears: true, extensions: true, legs: true };
  const adult = prepareBodyModel(source, flags);
  const grown = prepareBodyModel(source, { ...flags, age: 100, ageAnatomy: true });
  assert(JSON.stringify(adult.frames) === JSON.stringify(grown.frames) &&
    JSON.stringify(adult.frameRadii) === JSON.stringify(grown.frameRadii), "Adult endpoint regressed");
  const scalesOnly = prepareBodyModel(source, { ...flags, age: 0 });
  assert(scalesOnly.head.percent === source.head.percent && !scalesOnly.ageAnatomyStats &&
    scalesOnly.sizing.sizeOffsets.join() === source.sizing.sizeOffsets.join(), "Scale-only profile changed anatomy");
  assert(prepareBodyModel(source) === source, "All-off identity changed");
});
test("interpolated enlargement still obeys the native first-percentage caller guard", () => {
  const model = prepareBodyModel(ageAnatomyBody(), { sizes: true, scales: true, feet: true,
    age: 41, ageAnatomy: true });
  assert(model.feet.percent === 100 && model.feet.balance === 4 &&
    !model.feetStats.positions && model.feetStats.pointPercent === 96 && model.feetStats.sizePercent === 104,
    "Age interpolation bypassed the native guard or combined percentage/balance before blending");
});
test("partial age anatomy keeps added definitions and inherited Thin/Fat while references use blended base radii", () => {
  const source = ageAnatomyBody();
  source.sizing.thinFat = [{ ball: 24, thin: -7, fat: 13 }, { ball: 67, thin: -100, fat: 100 }];
  source.ageScales.anatomy.adult.thinFat = source.ageScales.anatomy.juvenile.thinFat = source.sizing.thinFat;
  source.sizing.changes[0] = [{ ball: 24, delta: 11 }];
  source.attachments.balls = [{ ...headBody.attachments.balls[0], parent: 24, sizeReference: 24 }];
  setAgeAdded(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, feet: true,
    attachments: true, age: 56, ageAnatomy: true, fatness: 100 });
  assert(model.frameRadii[0][24] === 12 && model.frameRadii[0][67] === 13 &&
    model.frameRadii[1][24] === 10 && model.frameRadii[1][67] === 11, "Incorrect order of blended offsets, fatness or references");
  assert(model.balls[67].sizeValue === 4 && JSON.stringify(model.sizing.thinFat) === JSON.stringify(source.sizing.thinFat),
    "Partial profile changed inherited sizing channels");
});
test("partial anatomy preserves signed product overflow at the juvenile endpoint", () => {
  const source = ageAnatomyBody();
  source.extensions.body = source.ageScales.anatomy.adult.extensions.body = 0;
  source.ageScales.anatomy.juvenile.extensions.body = 2147483647;
  source.ageScales.anatomy.juvenile.sizeOffsets[0] = 2147483647;
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true });
  assert(model.extensions.body === -1 && model.sizing.sizeOffsets[0] === -1,
    "Juvenile endpoint bypassed signed subtraction/product overflow");
});
test("partial anatomy validates scope, alignment, adult agreement and explicit age dependency", () => {
  const flags = { sizes: true, scales: true, age: 12, ageAnatomy: true };
  for (const mutate of [
    source => { source.ageScales.scope = "scales-only"; },
    source => { delete source.ageScales.anatomy; },
    source => { source.ageScales.anatomy.adult.head.percent++; },
    source => { source.ageScales.anatomy.juvenile.feet.balance = .5; },
    source => { source.ageScales.anatomy.juvenile.legs.front = 2147483648; },
    source => { source.ageScales.anatomy.juvenile.sizeOffsets.pop(); },
    source => { source.feet.sizeOffsets[0]++; },
  ]) {
    const source = ageAnatomyBody(); mutate(source);
    let message = "";
    try { prepareBodyModel(source, flags); } catch (error) { message = error.message; }
    assert(message.includes("Partial age anatomy requires"), "Malformed anatomy accepted");
  }
  for (const options of [{ ageAnatomy: true }, { ...flags, sizes: false }, { ...flags, scales: false },
    { ...flags, ageAnatomy: "yes" }]) {
    let rejected = false;
    try { prepareBodyModel(ageAnatomyBody(), options); } catch { rejected = true; }
    assert(rejected, "Invalid partial age dependency accepted");
  }
});
function ageMoveBody(adult, juvenile) {
  const source = ageAnatomyBody();
  source.moves = source.ageScales.anatomy.adult.moves = adult;
  source.ageScales.anatomy.juvenile.moves = juvenile;
  return source;
}
function ageProjectionBody(adult, juvenile) {
  const source = ageAnatomyBody();
  source.projections = source.ageScales.anatomy.adult.projections = adult;
  source.ageScales.anatomy.juvenile.projections = juvenile;
  source.scales = source.ageScales.adult = source.ageScales.juvenile = { points: 256, balls: 256 };
  source.rawFrames[0][0] = [0, 0, 0];
  source.rawFrames[0][1] = [10, 0, 0];
  source.frameRotations[0][1] = [0, 0, 0];
  source.frames = source.rawFrames.map(frame => frame.map(point => [...point]));
  return source;
}
test("age Project Ball blends positional duplicates independently before sequential projection", () => {
  const source = ageProjectionBody([
    { anchor: 0, target: 1, percent: 100 }, { anchor: 0, target: 1, percent: 80 },
  ], [
    { anchor: 0, target: 1, percent: 50 }, { anchor: 0, target: 1, percent: 30 },
  ]);
  const before = JSON.stringify(source);
  const flags = { sizes: true, scales: true, age: 56, ageAnatomy: true };
  const model = prepareBodyModel(source, { ...flags, projections: true });
  assert(model.projections.map(row => row.percent).join() === "75,55" && model.frames[0][1][0] === 3,
    "Projection rows were deduplicated, matched by key, reordered or applied before blending");
  const off = prepareBodyModel(source, flags);
  assert(off.frames[0][1][0] === 10 && !off.projectionStats, "Projection checkbox was ignored");
  assert(JSON.stringify(model.frameRadii) === JSON.stringify(off.frameRadii) &&
    JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Projection changed sizes or rotations");
  assert(JSON.stringify(model.ageAnatomyStats.projections) ===
    JSON.stringify({ matched: 2, mismatched: [], adultOnly: 0, juvenileOnly: 0 }), "Incorrect projection statistics");
  assert(JSON.stringify(source) === before, "Age projection mutated source metadata or frames");
});
test("age Project Ball mismatched slots fade adult rules and report ignored juvenile endpoints without searching", () => {
  const source = ageProjectionBody([
    { anchor: 0, target: 1, percent: 80 }, { anchor: 1, target: 2, percent: 70 },
  ], [
    { anchor: 1, target: 2, percent: 20 }, { anchor: 0, target: 1, percent: 40 },
  ]);
  for (const [age, expected] of [[0, "100,100"], [12, "100,100"], [56, "90,85"], [100, "80,70"]]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.projections.map(row => row.percent).join() === expected &&
      model.projections.map(row => row.target).join() === "1,2", "Mismatch was searched, appended or faded incorrectly");
    assert(model.ageAnatomyStats.projections.matched === 0 &&
      model.ageAnatomyStats.projections.mismatched.join() === "0,1" &&
      model.limitations.some(text => text.includes("mismatch in source rows 1, 2")), "Mismatch warning was lost");
  }
});
test("age Project Ball fades adult-only and juvenile-only rows to and from neutral 100 percent", () => {
  const row = { anchor: 0, target: 1, percent: 40 };
  for (const [age, adultPercent, childPercent] of [[0, 100, 40], [12, 100, 40], [56, 70, 70], [100, 40, 100]]) {
    for (const [adult, child, expected, side] of [[[row], [], adultPercent, "adultOnly"], [[], [row], childPercent, "juvenileOnly"]]) {
      const model = prepareBodyModel(ageProjectionBody(adult, child), { sizes: true, scales: true, age, ageAnatomy: true });
      assert(model.projections.length === 1 && model.projections[0].percent === expected &&
        model.ageAnatomyStats.projections[side] === 1, "Unmatched Project Ball did not fade toward neutrality");
    }
  }
  const source = ageProjectionBody([], [row]);
  const flags = { sizes: true, scales: true, projections: true };
  const adult = prepareBodyModel(source, flags);
  const grown = prepareBodyModel(source, { ...flags, age: 100, ageAnatomy: true });
  assert(JSON.stringify(adult.frames) === JSON.stringify(grown.frames), "Neutral juvenile-only row changed the adult endpoint");
});
test("age Project Ball preserves signed interpolation overflow and blends percentages rather than final coordinates", () => {
  for (const [adult, child, age, expected] of [[0, 2147483647, 12, -1], [100, 99, 56, 100],
    [-2147483648, 2147483647, 56, -2147483648]]) {
    const source = ageProjectionBody([{ anchor: 0, target: 1, percent: adult }], [{ anchor: 0, target: 1, percent: child }]);
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.projections[0].percent === expected, "Native signed subtraction, product or truncation changed");
  }
  const source = ageProjectionBody([{ anchor: 0, target: 1, percent: 100 }], [{ anchor: 0, target: 1, percent: 0 }]);
  source.rawFrames[0][1] = [3, -3, 0];
  const model = prepareBodyModel(source, { sizes: true, scales: true, projections: true, age: 56, ageAnatomy: true });
  assert(model.frames[0][1].join() === "1,-1,0", "Final adult/juvenile coordinates were interpolated instead of the percentage");
});
test("age Project Ball keeps two-pass order and does not rebuild children after added or added-to-base projection", () => {
  const adult = [{ anchor: 0, target: 67, percent: 100 }, { anchor: 67, target: 1, percent: 100 },
    { anchor: 0, target: 1, percent: 100 }];
  const source = ageProjectionBody(adult, adult.map(row => ({ ...row, percent: 0 })));
  source.rawFrames[0][1] = [100, 0, 0];
  source.attachments.balls = [
    { ...headBody.attachments.balls[0], parent: 1, offset: [10, 0, 0], sizeReference: null },
    { ...headBody.attachments.balls[0], parent: 67, offset: [10, 0, 0], sizeReference: null },
  ];
  setAgeAdded(source);
  const flags = { sizes: true, scales: true, projections: true, age: 56, ageAnatomy: true };
  const model = prepareBodyModel(source, { ...flags, attachments: true });
  assert([1, 67, 68].map(id => model.frames[0][id][0]).join() === "40,30,70", "Age rules broke the native two-pass pipeline");
  assert(model.projectionStats.base === 1 && model.projectionStats.added === 2, "Wrong pass counts");
  const base = prepareBodyModel(source, flags);
  assert(base.frames[0][1][0] === 50 && base.projectionStats.excluded === 2, "Disabled attachments still received projections");
  source.attachments.balls[0].addGroup = 1;
  let message = "";
  try { prepareBodyModel(source, { ...flags, attachments: true }); } catch (error) { message = error.message; }
  assert(message.includes("inactive attachment groups"), "Age rules bypassed unsupported-group validation");
});
test("age Project Ball validates all metadata but old profiles remain independent of juvenile projections", () => {
  const row = { anchor: 0, target: 1, percent: 100 };
  for (const rows of [undefined, [null], [{ ...row, target: 67 }], [{ ...row, anchor: -1 }],
    [{ ...row, percent: .5 }], [{ ...row, percent: 2147483648 }], Array(513).fill(row)]) {
    const source = ageProjectionBody([row], rows);
    let message = "";
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
    assert(message.includes("Project Ball"), "Invalid age projection metadata accepted while projection was off");
    for (const age of [null, 12, 100]) {
      const model = prepareBodyModel(source, { sizes: true, scales: true, projections: true, age });
      assert(model.projections === source.projections && !model.ageAnatomyStats, "Old profile inspected juvenile metadata");
    }
  }
  for (const changed of [[{ ...row, percent: 90 }], [{ ...row, anchor: 1 }], []]) {
    const source = ageProjectionBody([row], [row]);
    source.ageScales.anatomy.adult.projections = changed;
    let message = "";
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
    assert(message.includes("does not match the adult rows"), "Adult projection disagreement was accepted");
  }
  const source = ageProjectionBody(Array(511).fill(row), Array(512).fill(row));
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(model.projections.length === 512 && model.ageAnatomyStats.projections.juvenileOnly === 1,
    "Valid maximum-length lists were unioned or truncated");
});
test("age Move matches target and reference rather than row number and retains unmatched rows", () => {
  const source = ageMoveBody([
    { target: 1, reference: 0, offset: [10, 0, 0] },
    { target: 1, reference: 1, offset: [20, 0, 0] },
    { target: 2, reference: 2, offset: [5, 0, 0] },
  ], [
    { target: 1, reference: 1, offset: [40, 0, 0] },
    { target: 1, reference: 0, offset: [0, 0, 0] },
    { target: 3, reference: 3, offset: [7, -3, 1] },
  ]);
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(model.moves.map(row => row.offset[0]).join() === "5,30,5,7" &&
    model.moves.map(row => row.reference).join() === "0,1,2,3", "Move matching/order or unmatched policy is incorrect");
  assert(JSON.stringify(model.ageAnatomyStats.moves) === JSON.stringify({ matched: 2, adultOnly: 1, juvenileOnly: 1 }),
    "Age Move statistics are incorrect");
  assert(JSON.stringify(source) === before, "Move averaging mutated source rows");
});
test("age Move preserves adult duplicates, first juvenile matches and juvenile-only duplicates at every age", () => {
  const source = ageMoveBody([
    { target: 1, reference: 0, offset: [10, 0, 0] },
    { target: 1, reference: 0, offset: [20, 0, 0] },
  ], [
    { target: 1, reference: 0, offset: [30, 0, 0] },
    { target: 1, reference: 0, offset: [99, 0, 0] },
    { target: 3, reference: 3, offset: [5, 0, 0] },
    { target: 3, reference: 3, offset: [7, 0, 0] },
  ]);
  for (const [age, expected] of [[0, "30,30,5,7"], [12, "30,30,5,7"], [56, "20,25,5,7"], [100, "10,20,5,7"]]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.moves.map(row => row.offset[0]).join() === expected, `Native duplicate semantics lost at ${age}`);
    assert(model.limitations.some(text => text.includes("even at age 100")), "Native endpoint difference was not disclosed");
  }
});
test("empty age Move lists retain the other endpoint without fading and signed-short interpolation rounds natively", () => {
  const row = { target: 1, reference: 0, offset: [-32768, 32767, 0] };
  for (const [adult, juvenile] of [[[row], []], [[], [row]], [[], []]]) {
    const source = ageMoveBody(adult, juvenile);
    const model = prepareBodyModel(source, { sizes: true, scales: true, age: 100, ageAnatomy: true });
    assert(JSON.stringify(model.moves) === JSON.stringify([...adult, ...juvenile]), "Unmatched endpoint faded away");
  }
  const source = ageMoveBody([row], [{ ...row, offset: [32767, -32768, 0] }]);
  assert(prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true }).moves[0].offset.join() === "-1,0,0",
    "Move interpolation used reversed rounding");
});
test("age Move replaces prototype shifts even with all geometry toggles off and supports rotated comparison", () => {
  const source = ageMoveBody([{ target: 1, reference: 0, offset: [10, 0, 0] }],
    [{ target: 1, reference: 0, offset: [20, 0, 0] }]);
  source.rawFrames[0][1] = [100, 0, 0];
  source.frames = source.rawFrames.map(frame => frame.map(point => [...point]));
  source.frames.forEach(frame => { frame[1][0] += 10; });
  source.frameRotations[0][0] = [0, 64, 0];
  const flags = { sizes: true, scales: true, age: 56, ageAnatomy: true };
  const fixed = prepareBodyModel(source, flags);
  assert(fixed.frames[0][1][0] === 44 && !fixed.moveStats, "Blended fixed Move was omitted or added twice");
  const manual = { ...source, moves: [{ target: 1, reference: 0, offset: [15, 0, 0] }],
    scales: { points: 99, balls: 103 } };
  assert(JSON.stringify(prepareBodyModel(source, { ...flags, moves: true }).frames) ===
    JSON.stringify(prepareBodyModel(manual, { sizes: true, scales: true, moves: true }).frames),
    "Rotated age Move used the wrong stage or reference");
});
test("age Move validates both lists, adult agreement and the combined preview limit", () => {
  for (const mutate of [
    source => { source.ageScales.anatomy.juvenile.moves = null; },
    source => { source.ageScales.anatomy.adult.moves = [{ target: 1, reference: 0, offset: [1, 0, 0] }]; },
    source => { source.ageScales.anatomy.juvenile.moves = [{ target: 67, reference: 0, offset: [0, 0, 0] }]; },
    source => { source.ageScales.anatomy.juvenile.moves = [{ target: 0, reference: 0, offset: [32768, 0, 0] }]; },
  ]) {
    const source = ageAnatomyBody(); mutate(source);
    let rejected = false;
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch { rejected = true; }
    assert(rejected, "Invalid age Move metadata accepted");
  }
  const source = ageMoveBody(Array.from({ length: 512 }, () => ({ target: 0, reference: 0, offset: [0, 0, 0] })),
    [{ target: 1, reference: 1, offset: [0, 0, 0] }]);
  let message = "";
  try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
  assert(message.includes("union exceeds the 512-rule"), "Oversized native union was silently truncated");
});
test("age Thin/Fat zero-fills missing entries and resolves duplicate rows before interpolating", () => {
  const source = ageAnatomyBody();
  source.sizing.thinFat = source.ageScales.anatomy.adult.thinFat = [
    { ball: 0, thin: -15, fat: 18 }, { ball: 1, thin: -4, fat: 8 },
  ];
  source.ageScales.anatomy.juvenile.thinFat = [{ ball: 1, thin: -6, fat: 4 }, { ball: 1, thin: -8, fat: 2 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true, fatness: 25 });
  assert(JSON.stringify(model.sizing.thinFat) === JSON.stringify([
    { ball: 0, thin: -8, fat: 9 }, { ball: 1, thin: -6, fat: 5 },
  ]) && model.ageAnatomyStats.changedThinFat === 2, "Thin/Fat table interpolation or reset semantics are incorrect");
  const neutral = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(neutral.frames), "Fatness changed coordinates");
  assert(JSON.stringify(source) === before, "Thin/Fat interpolation mutated source metadata");
});
test("age Thin/Fat interpolation precedes fatness rounding and respects added-reference exceptions", () => {
  const source = ageAnatomyBody();
  source.scales = source.ageScales.adult = source.ageScales.juvenile = { points: 256, balls: 256 };
  for (const spec of [source.sizing, source.head, source.feet]) spec.baseSizes[0] = 1;
  for (const spec of [source.sizing, source.head, source.feet, source.ageScales.anatomy.adult, source.ageScales.anatomy.juvenile]) {
    spec.sizeOffsets[0] = 0;
  }
  source.sizing.drawSmallBalls = false;
  source.attachments.balls = [
    { ...headBody.attachments.balls[0], parent: 0, sizeReference: 0 },
    { ...headBody.attachments.balls[0], parent: 0, sizeReference: null },
  ];
  setAgeAdded(source);
  source.ageScales.anatomy.juvenile.thinFat = [
    { ball: 0, thin: 0, fat: 2 }, { ball: 67, thin: 0, fat: 200 }, { ball: 68, thin: 0, fat: 200 },
  ];
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true, age: 56, ageAnatomy: true, fatness: 75 });
  assert(model.frameRadii[0][0] === 1 && model.frameRadii[0][67] === 5 && model.frameRadii[0][68] === 27,
    "Fatness was interpolated after adjustment or a referenced added ball used its own Thin/Fat offset");
  const neutral = prepareBodyModel(source, { sizes: true, scales: true, attachments: true, age: 56, ageAnatomy: true });
  assert(neutral.frameRadii[0][0] === 0, "Neutral fatness applied a juvenile offset");
});
test("age Thin/Fat retains signed product overflow at juvenile ages and rejects invalid endpoint metadata", () => {
  const source = ageAnatomyBody();
  source.ageScales.anatomy.juvenile.thinFat = [{ ball: 0, thin: 2147483647, fat: 2147483647 }];
  for (const age of [0, 12]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.sizing.thinFat[0].thin === -1 && model.sizing.thinFat[0].fat === -1, "Native endpoint product overflow skipped");
  }
  for (const rows of [null, [{ ball: 67, thin: 0, fat: 0 }], [{ ball: 0, thin: .5, fat: 0 }],
    [{ ball: 0, thin: 0, fat: 2147483648 }]]) {
    const bad = ageAnatomyBody(); bad.ageScales.anatomy.juvenile.thinFat = rows;
    let rejected = false;
    try { prepareBodyModel(bad, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch { rejected = true; }
    assert(rejected, "Invalid age Thin/Fat metadata accepted");
  }
  const mismatch = ageAnatomyBody();
  mismatch.ageScales.anatomy.adult.thinFat = [{ ball: 0, thin: -1, fat: 1 }];
  let message = "";
  try { prepareBodyModel(mismatch, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
  assert(message.includes("does not match the adult tables"), "Adult Thin/Fat disagreement accepted");
});
test("resolved size overrides compose with BHD enlargement, fatness, frame deltas and added references", () => {
  const source = sizingBody();
  source.sizing = { ...source.sizing, sizeOffsets: [0, -5],
    thinFat: [{ ball: 1, thin: -7, fat: 13 }, { ball: 2, thin: -100, fat: 100 }],
    changes: [[{ ball: 1, delta: 3 }], []] };
  source.head = { ...source.head, sizeOffsets: [0, -5] };
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: 8 }] };
  source.scales = { points: 110, balls: 130 };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100 });
  assert(model.frameRadii[0].join() === "8,12,16" && model.frameRadii[1].join() === "8,12,16",
    "Override replaced BHD diameter, added to the old offset or changed referenced own-size arithmetic");
  const thin = prepareBodyModel(source, { sizes: true, head: true, attachments: true, fatness: 0 });
  assert(thin.frameRadii[0].join() === "16,15,23" && thin.frameRadii[1].join() === "16,14,22",
    "Thin/Fat did not use the replaced offset or referenced ball used its own Thin/Fat row");
  assert(JSON.stringify(source) === before, "Resolved overrides mutated the source");
});
test("resolved negative added size overrides remain signed and do not turn inactive groups visible", () => {
  const source = sizingBody();
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: -10, sizeReference: null }] };
  assert(prepareBodyModel(source, { attachments: true, sizes: true }).frameRadii[0][2] === 0,
    "Negative own-size override was treated as an absent value");
  source.attachments.balls[0] = { ...source.attachments.balls[0], sizeValue: 40, addGroup: 1, visible: false };
  const inactive = prepareBodyModel(source, { attachments: true, sizes: true });
  assert(inactive.frameRadii[0][2] === 0 && inactive.frames[0][2].every(value => value === 0x5000),
    "Override activated a hidden group");
});
test("native age scales use the juvenile threshold, adult-based interpolation and early offsets", () => {
  for (const [age, points, balls, weight, offset] of [
    [0, 63, 72, 100, -24], [6, 75, 84, 100, -12], [11, 85, 94, 100, -2],
    [12, 87, 96, 100, 0], [13, 88, 97, 99, 0], [30, 92, 99, 80, 0],
    [56, 99, 103, 50, 0], [99, 110, 110, 2, 0], [100, 110, 110, 0, 0],
  ]) {
    const model = prepareBodyModel(ageBody(), { sizes: true, scales: true, age });
    assert(model.scaleStats.points === points && model.scaleStats.balls === balls &&
      model.ageStats.juvenileWeight === weight && model.ageStats.earlyOffset === offset, `Wrong age curve at ${age}`);
  }
});
test("age-adjusted factors drive coordinates and pre-quantization radii without mutating adult metadata", () => {
  const source = { ...ageBody(), frames: [[[257, -257, 256], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 0 });
  assert(model.frames[0][0].join() === "63,-64,63" && model.frameRadii[0].join() === "4,5",
    "Age affected only statistics or scaled already-quantized radii");
  assert(JSON.stringify(source) === before &&
    JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Age changed source or rotations");
});
test("age 100 is identical to the adult scale profile while disabled age needs no juvenile metadata", () => {
  const source = ageBody();
  const old = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true });
  const grown = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, age: 100 });
  assert(JSON.stringify(old.frames) === JSON.stringify(grown.frames) &&
    JSON.stringify(old.frameRadii) === JSON.stringify(grown.frameRadii) && !old.ageStats, "Adult compatibility changed");
  source.ageScales = null;
  assert(prepareBodyModel(source) === source &&
    prepareBodyModel(source, { sizes: true, scales: true }).scaleStats.points === 110, "Unused age metadata became mandatory");
});
test("age scale interpolation retains signed product overflow even at the juvenile endpoint", () => {
  const source = { ...sizingBody(), scales: { points: 0, balls: 130 },
    ageScales: { adult: { points: 0, balls: 130 }, juvenile: { points: 2147483647, balls: 130 } } };
  assert(prepareBodyModel(source, { sizes: true, scales: true, age: 12 }).scaleStats.points === -1 &&
    prepareBodyModel(source, { sizes: true, scales: true, age: 0 }).scaleStats.points === -25,
    "Juvenile endpoint bypassed native imul overflow");
});
test("age scales do not assume juvenile point factors are smaller than adult factors", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
    ageScales: { adult: { points: 100, balls: 130 }, juvenile: { points: 105, balls: 115 } } };
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56 });
  assert(model.scaleStats.points === 102 && model.scaleStats.balls === 123, "Growth incorrectly forced monotonic enlargement");
});
test("age scales compose with adult head enlargement, fatness and added size references", () => {
  const source = ageBody();
  source.sizing.thinFat = [{ ball: 1, thin: -7, fat: 13 }];
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100, age: 0 });
  assert(model.frameRadii[0].join() === "4,8,9", "Age factor applied at the wrong sizing stage");
  assert(model.headStats.sizePercent === 130 && model.sizeStats.fatness === 100, "Scale-only profile changed adult anatomy");
});
test("age validates its parameter, profile dependency and endpoint metadata", () => {
  for (const age of [-1, 101, .5, NaN, false, "12"]) {
    let message = "";
    try { prepareBodyModel(ageBody(), { sizes: true, scales: true, age }); } catch (error) { message = error.message; }
    assert(message.includes("integer from 0 through 100"), "Invalid native age accepted");
  }
  for (const flags of [{}, { sizes: true }, { scales: true }]) {
    let message = "";
    try { prepareBodyModel(ageBody(), { ...flags, age: 12 }); } catch (error) { message = error.message; }
    assert(message.includes("Age scales require"), "Age silently ignored without its required profile");
  }
  for (const ageScales of [null, {}, { adult: { points: 111, balls: 110 }, juvenile: { points: 87, balls: 96 } },
    { adult: { points: 110, balls: 110 }, juvenile: { points: .5, balls: 96 } },
    { adult: { points: 110, balls: 110 }, juvenile: { points: 87, balls: 2147483648 } }]) {
    let rejected = false;
    try { prepareBodyModel({ ...ageBody(), ageScales }, { sizes: true, scales: true, age: 12 }); } catch { rejected = true; }
    assert(rejected, "Invalid or mismatched age endpoint metadata accepted");
  }
});
test("native fatness uses two endpoint curves with subtraction after signed division", () => {
  const source = sizingBody();
  source.sizing.baseSizes[0] = 33;
  source.sizing.thinFat = [{ ball: 0, thin: -15, fat: 18 }];
  const before = JSON.stringify(source);
  for (const [fatness, expected] of [[0, 9], [1, 9], [25, 12], [49, 16], [50, 16], [51, 17], [75, 21], [100, 25]]) {
    const model = prepareBodyModel(source, { sizes: true, fatness });
    assert(model.frameRadii[0].join() === `${expected},18` && model.sizeStats.fatness === fatness,
      `Wrong native Thin/Fat subtraction or rounding at ${fatness}`);
    assert(JSON.stringify(model.frames) === JSON.stringify(source.frames) &&
      JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Fatness moved geometry or rotations");
  }
  assert(JSON.stringify(source) === before, "Fatness accumulated offsets in source metadata");
});
test("neutral fatness preserves old models without requiring Thin/Fat metadata", () => {
  const source = sizingBody();
  source.sizing.thinFat = null;
  assert(prepareBodyModel(source) === source, "Default opt-out changed");
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0].join() === "16,18", "Neutral compatibility lost");
  source.sizing.thinFat = [{ ball: 0, thin: -2147483648, fat: 2147483647 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 50 }).frameRadii[0][0] === 16,
    "Neutral branch evaluated an overflowing endpoint product");
});
test("fatness endpoint products overflow before signed division", () => {
  const source = sizingBody();
  source.sizing.thinFat = [{ ball: 0, thin: -2147483648, fat: 2147483647 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 75 }).frameRadii[0][0] === 64 &&
    prepareBodyModel(source, { sizes: true, fatness: 25 }).frameRadii[0][0] === 0, "Native imul overflow lost");
});
test("fatness precedes frame changes and breed factors without enlarging the offsets", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 175 } };
  source.sizing.thinFat = [{ ball: 1, thin: -7, fat: 13 }, { ball: 2, thin: -100, fat: 300 }];
  source.sizing.changes[0] = [{ ball: 1, delta: 5 }, { ball: 1, delta: 3 }];
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100 });
  assert(model.frameRadii[0].join() === "10,20,22" && model.frameRadii[1].join() === "10,19,21",
    "Fatness was enlarged with BHD sizes, applied after scale, accumulated, or leaked into referenced own size");
});
test("unreferenced added balls use their own fatness while references replace it", () => {
  for (const [group, reference, expected] of [[0, null, 17], [0, 1, 27], [1, null, 0], [1, 1, 23]]) {
    const source = sizingBody();
    source.sizing.thinFat = [{ ball: 1, thin: 0, fat: 10 }, { ball: 2, thin: 0, fat: 30 }];
    source.attachments = { ...source.attachments, balls: [
      { ...source.attachments.balls[0], addGroup: group, visible: group === 0, sizeReference: reference },
    ] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true, fatness: 100 });
    assert(model.frameRadii[0][2] === expected, "Wrong active/inactive or referenced added fatness");
    if (group) assert(!model.balls[2].visible && model.frames[0][2].join() === "20480,20480,20480", "Fatness activated group");
  }
});
test("Thin/Fat duplicates overwrite and excluded added rows do not change base balls", () => {
  const source = sizingBody();
  source.sizing.thinFat = [{ ball: 0, thin: -10, fat: 30 }, { ball: 0, thin: 0, fat: 0 },
    { ball: 2, thin: -100, fat: 100 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 100 }).frameRadii[0].join() === "16,18",
    "Duplicate records accumulated or excluded additions changed base radii");
  source.sizing.thinFat = [];
  assert(prepareBodyModel(source, { sizes: true, fatness: 0 }).frameRadii[0].join() === "16,18", "Missing rows were not zero");
});
test("fatness validates its bounded parameter and native sizing dependency", () => {
  for (const fatness of [-1, 101, 1.5, NaN, Infinity, "50", null]) {
    let message = "";
    try { prepareBodyModel(sizingBody(), { sizes: true, fatness }); } catch (error) { message = error.message; }
    assert(message.includes("integer from 0 through 100"), "Invalid fatness accepted");
  }
  let message = "";
  try { prepareBodyModel(sizingBody(), { fatness: 0 }); } catch (error) { message = error.message; }
  assert(message.includes("requires native frame sizing"), "Non-neutral fatness silently ignored without sizing");
});
test("non-neutral fatness rejects malformed Thin/Fat metadata", () => {
  for (const thinFat of [undefined, null, {}, [null], [{ ball: 3, thin: 0, fat: 0 }],
    [{ ball: -1, thin: 0, fat: 0 }], [{ ball: 0, thin: .5, fat: 0 }],
    [{ ball: 0, thin: 0, fat: 2147483648 }], [{ ball: 0, thin: 0, fat: NaN }],
    Array(513).fill({ ball: 0, thin: 0, fat: 0 })]) {
    const source = sizingBody();
    source.sizing.thinFat = thinFat;
    let rejected = false;
    try { prepareBodyModel(source, { sizes: true, fatness: 75 }); } catch { rejected = true; }
    assert(rejected, "Malformed Thin/Fat data accepted");
  }
});
test("breed default scaling uses separate /256 coordinate and ball factors", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
    frames: [[[257, -257, 3], [0, 0, 0]], [[-3, 3, 256], [0, 0, 0]]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true });
  assert(model.frames[0][0].join() === "100,-101,1" && model.frames[1][0].join() === "-2,1,100",
    "Point factors used percentages or truncation instead of signed shifts");
  assert(model.frameRadii[0].join() === "8,9" && model.sizeStats.scale === 130 &&
    model.scaleStats.points === 100, "Ball factor applied after quantizing radius or confused with point factor");
  assert(JSON.stringify(source) === before, "Scaling mutated source");
});
test("neutral scale profile remains unchanged and does not require breed metadata", () => {
  const source = { ...sizingBody(), scales: null };
  assert(prepareBodyModel(source) === source, "Opt-out identity changed");
  const neutral = prepareBodyModel(source, { sizes: true });
  const explicit = prepareBodyModel({ ...source, scales: { points: 256, balls: 256 } }, { sizes: true, scales: true });
  assert(JSON.stringify(neutral.frames) === JSON.stringify(explicit.frames) &&
    JSON.stringify(neutral.frameRadii) === JSON.stringify(explicit.frameRadii) &&
    neutral.sizeStats.scale === 256 && !neutral.scaleStats, "Neutral arithmetic changed");
});
test("breed point scaling preserves signed product overflow and short storage", () => {
  for (const [factor, point, expected] of [[512, 32767, -2], [2147483647, 2, -1],
    [-256, 3, -3], [0, 123, 0], [-2147483648, 1, 0]]) {
    const source = { ...sizingBody(), scales: { points: factor, balls: 256 },
      frames: [[[point, point, point], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frames[0][0].every(value => value === expected),
      "Native fixed-point coordinate overflow or storage changed");
  }
});
test("breed scaling runs after Move, both projection passes and added parent offsets", () => {
  const source = { ...sizingBody(), moves: headBody.moves, scales: { points: 100, balls: 130 },
    projections: [{ anchor: 0, target: 1, percent: 125 }, { anchor: 1, target: 2, percent: 80 }] };
  const options = { head: true, moves: true, attachments: true, projections: true, sizes: true };
  const neutral = prepareBodyModel(source, options);
  const model = prepareBodyModel(source, { ...options, scales: true });
  const expected = neutral.frames.map(frame => frame.map(point => point.map(value => (Math.imul(value, 100) >> 8) << 16 >> 16)));
  assert(JSON.stringify(model.frames) === JSON.stringify(expected), "Scaling ran before native geometry stages");
  assert(JSON.stringify(model.frameRotations) === JSON.stringify(neutral.frameRotations), "Uniform scale changed rotations");
  assert(model.frameRadii[0].join() === "8,11,13", "Head and added reference did not use original diameters");
});
test("breed ball factors apply to deltas and referenced own sizes before final clamping", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 128 } };
  source.sizing.baseSizes[0] = 600;
  source.sizing.changes[1] = [{ ball: 0, delta: -4 }];
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: -200, sizeReference: 0 }] };
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true });
  assert(model.frameRadii[0].join() === "64,9,50" && model.frameRadii[1].join() === "64,9,49",
    "Breed sizes were scaled after clamping or lost the full own-size offset");
});
test("zero and negative breed ball factors retain native small-ball correction order", () => {
  for (const balls of [0, -1, 2147483647]) {
    const source = { ...sizingBody(), scales: { points: 256, balls } };
    source.sizing.baseSizes = [2, 0];
    source.sizing.sizeOffsets = [0, 0];
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "1,0",
      "Small-ball correction lost after signed factor multiplication");
    source.sizing.drawSmallBalls = false;
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "0,0",
      "Disabled correction still forced a visible ball");
  }
});
test("breed scaling leaves inactive attachment sentinel coordinates hidden and unscaled", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 } };
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], visible: false, addGroup: 1 }] };
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true });
  assert(model.frames.every(frame => frame[2].join() === "20480,20480,20480") &&
    !model.balls[2].visible && model.frameRadii[0][2] === 9, "Scaling moved or activated an inactive group");
});
test("breed sizing multiplies odd original diameters before any radius quantization", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 175 } };
  source.sizing.baseSizes = [3, 5];
  source.sizing.sizeOffsets = [0, 0];
  source.sizing.drawSmallBalls = false;
  assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "1,1",
    "Breed factor multiplied already-quantized neutral radii");
});
test("breed scaling composes disjoint head and feet sizes before dynamic changes", () => {
  const source = extremityBody();
  source.scales = { points: 150, balls: 175 };
  source.head = { ...source.feet, pivot: 24, balls: [9] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, changes: [[{ ball: 9, delta: 3 }, { ball: 19, delta: 3 }], []] };
  const model = prepareBodyModel(source, { head: true, feet: true, sizes: true, scales: true });
  assert(model.frameRadii[0][9] === 16 && model.frameRadii[0][19] === 16 &&
    model.frameRadii[0][0] === 12 && model.frameRadii[1][19] === 15, "Breed scale reset or doubled enlargement");
});
test("breed scales reject invalid metadata, unsupported coordinates and missing native sizing", () => {
  for (const scales of [undefined, null, {}, { points: 100 }, { points: .5, balls: 130 },
    { points: 100, balls: NaN }, { points: 2147483648, balls: 130 }, { points: 100, balls: -2147483649 }]) {
    let rejected = false;
    try { prepareBodyModel({ ...sizingBody(), scales }, { sizes: true, scales: true }); } catch { rejected = true; }
    assert(rejected, "Invalid breed factors accepted");
  }
  for (const sizes of [false, true]) {
    const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
      frames: [[[32768, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
    let rejected = false;
    try { prepareBodyModel(source, { sizes, scales: true }); } catch { rejected = true; }
    assert(rejected, "Missing sizing or non-short input accepted");
  }
});
test("native frame sizes quantize odd diameters, retain small positive balls and clamp radii", () => {
  const source = sizingBody();
  source.sizing.baseSizes = [1, 200];
  source.sizing.sizeOffsets = [0, 0];
  let model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii[0].join() === "1,64", "Minimum radius or native upper clamp lost");
  source.sizing.drawSmallBalls = false;
  model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii[0].join() === "0,64", "Draw Small Balls off did not allow zero");
  source.sizing.baseSizes = [0, 31];
  source.sizing.sizeOffsets = [0, 0];
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0].join() === "0,15", "Native half-size truncation incorrect");
});
test("BDT size records overwrite original diameters and reset on each frame", () => {
  const source = sizingBody();
  source.sizing.changes[0] = [{ ball: 1, delta: 5 }, { ball: 1, delta: -3 }];
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii.map(frame => frame[1]).join() === "16,18", "Duplicate or later-frame size records accumulated");
  assert(model.sizeStats.records === 2 && model.sizeStats.scale === 256, "Sizing statistics lost");
});
test("native frame deltas use negative original diameters rather than clamped preview radii", () => {
  const source = sizingBody();
  source.balls = [source.balls[0], { ...source.balls[1], radius: 0 }];
  source.sizing.sizeOffsets[1] = -40;
  source.sizing.changes[1] = [{ ball: 1, delta: 11 }];
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii.map(frame => frame[1]).join() === "0,1", "Negative baseline was lost before animation change");
});
test("added native sizes use full own offsets for references but half sizes without references", () => {
  for (const [sizeValue, reference, expected] of [[4, 1, 22], [-4, 1, 14], [-1, 1, 17], [4, null, 2]]) {
    const source = sizingBody();
    source.attachments = { ...source.attachments,
      balls: [{ ...source.attachments.balls[0], sizeValue, sizeReference: reference }] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true });
    assert(model.frameRadii[0][2] === expected, "Added native offset interpreted as a diameter delta");
  }
});
test("native added references use unclamped signed-short base radii before final clamping", () => {
  for (const [size, offset, own, baseRadius, addedRadius] of [
    [200, 0, -50, 64, 50], [0, -10, 10, 0, 5], [32767, 32767, 1, 64, 0],
  ]) {
    const source = sizingBody();
    source.sizing.baseSizes[0] = size;
    source.sizing.sizeOffsets[0] = offset;
    source.attachments = { ...source.attachments,
      balls: [{ ...source.attachments.balls[0], sizeValue: own, sizeReference: 0 }] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true });
    assert(model.frameRadii[0][0] === baseRadius && model.frameRadii[0][2] === addedRadius,
      "Reference used clamped radius or omitted signed-short wrapping");
  }
});
test("neutral native sizing retains fixed-point product overflow and small-ball correction order", () => {
  const source = sizingBody();
  source.sizing.baseSizes[0] = 0;
  source.sizing.sizeOffsets[0] = 8388608;
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0][0] === 1, "Positive-size correction ran before signed product");
  source.sizing.drawSmallBalls = false;
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0][0] === 0, "Native signed-short storage was omitted");
});
test("frame sizing follows head BHD enlargement, breed offsets and dynamic base references without changing geometry", () => {
  const source = sizingBody();
  source.sizing.changes[0] = [{ ball: 1, delta: 1 }];
  const before = JSON.stringify(source);
  const legacy = prepareBodyModel(source, { head: true, attachments: true, moves: true });
  const model = prepareBodyModel(source, { sizes: true, head: true, attachments: true, moves: true });
  assert(model.frameRadii[0].join() === "16,23,27" && model.frameRadii[1].join() === "16,22,26",
    "Head/offset/frame delta/reference order wrong");
  assert(JSON.stringify(model.frames) === JSON.stringify(legacy.frames) &&
    JSON.stringify(model.frameRotations) === JSON.stringify(legacy.frameRotations), "Sizing changed coordinates or rotation bytes");
  assert(JSON.stringify(source) === before && prepareBodyModel(source) === source, "Sizing mutated input or changed opt-out");
});
test("native frame sizing composes head and foot membership without double enlargement", () => {
  const source = extremityBody();
  source.head = { ...source.feet, pivot: 24, balls: [9] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, changes: [[{ ball: 9, delta: 1 }, { ball: 19, delta: 1 }], []] };
  const model = prepareBodyModel(source, { head: true, feet: true, sizes: true });
  assert(model.frameRadii[0][9] === 23 && model.frameRadii[0][19] === 23 &&
    model.frameRadii[0][0] === 18 && model.frameRadii[1][19] === 22, "Head/feet sizing was reset or applied twice");
});
test("inactive attachment groups keep zero own native size even when their references change", () => {
  const source = sizingBody();
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], visible: false, addGroup: 1, sizeValue: 100 }] };
  const model = prepareBodyModel(source, { attachments: true, sizes: true });
  assert(!model.balls[2].visible && model.frameRadii[0][2] === 18, "Inactive group used its active own size");
  assert(model.frames[0][2].join() === "20480,20480,20480", "Sizing activated hidden attachment geometry");
});
test("native sizing metadata rejects invalid flags, sizes, records and added references", () => {
  const source = sizingBody();
  for (const change of [
    { sizing: undefined },
    ...[{ drawSmallBalls: 1 }, { baseSizes: [32] }, { baseSizes: [32, 32768] }, { sizeOffsets: [0, .5] },
      { sizeOffsets: [0, 2147483648] }, { changes: [] }, { changes: [null, []] },
      { changes: [[{ ball: 2, delta: 0 }], []] }, { changes: [[{ ball: 1, delta: 32768 }], []] },
      { changes: [[{ ball: 1, delta: .5 }], []] }, { changes: [[null], []] },
      { changes: [Array(3).fill({ ball: 1, delta: 0 }), []] }].map(sizing => ({ sizing: { ...source.sizing, ...sizing } })),
    ...[{ sizeValue: .5 }, { sizeReference: 2 }, { sizeReference: undefined }].map(added =>
      ({ attachments: { ...source.attachments, balls: [{ ...source.attachments.balls[0], ...added }] } })),
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { sizes: true, attachments: true }); } catch { rejected = true; }
    assert(rejected, "Invalid native size metadata accepted");
  }
  let rejected = false;
  try { prepareBodyModel({ ...source, sizing: { ...source.sizing, baseSizes: [32, 32] } }, { sizes: true, head: true }); }
  catch { rejected = true; }
  assert(rejected, "Conflicting BHD metadata accepted");
});
test("per-frame radius payloads must be bounded integers and align with every frame and ball", () => {
  const source = sizingBody();
  for (const frameRadii of [null, [], [[1, 2]], [[1], [1, 2]], [[1, 65], [1, 2]],
    [[1, -1], [1, 2]], [[1, .5], [1, 2]], [[1, NaN], [1, 2]]]) {
    let rejected = false;
    try { bodyTextureRequests({ ...source, frameRadii }); } catch { rejected = true; }
    assert(rejected, "Invalid per-frame radius matrix accepted");
  }
});
test("texture orientation carries state across changing sampling diameters", () => {
  const rotations = [[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0], [0, 64, 0], [0, -128, 0]];
  const trace = rawOrientationTrace(rotations, 32, 32, [128, 32, 64, 16, 128, 32]);
  assert(trace.map(frame => frame.horizontal).join() === "64,128,192,256,320,128", "Changing diameter reset accumulated angles");
  assert(trace[4].placement.horizontal === 64 &&
    trace.map(frame => frame.placement.x).join() === "128,144,192,152,128,144", "Texture wrapping used a stale diameter");
});
test("zero-radius frames freeze native texture basis and angles until the ball reappears", () => {
  const rotations = [[0, 32, 0], [0, 64, 0], [0, 96, 0], [0, -128, 0]];
  const trace = rawOrientationTrace(rotations, 32, 32, [64, 0, 32, 0]);
  const visible = rawOrientationTrace([rotations[0], rotations[2]], 32, 32, [64, 32]);
  assert(JSON.stringify(trace[2]) === JSON.stringify(visible[1]) && trace[2].deltaX === 64, "Zero frame advanced previous basis");
  assert(trace[1].placement === null && trace[1].horizontal === trace[0].horizontal &&
    trace[3].placement === null && trace[3].horizontal === trace[2].horizontal, "Zero frame sampled/rebased texture");
  for (const diameters of [[64], [64, -1], [64, 129], [64, .5]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations.slice(0, 2), 32, 32, diameters); } catch { rejected = true; }
    assert(rejected, "Invalid per-frame sampling diameter accepted");
  }
});
test("balls appearing after frame zero require textures and use current radii in both drawing modes", () => {
  const source = sizingBody();
  source.balls = [{ ...source.balls[0], visible: false }, source.balls[1]];
  source.sizing.baseSizes = [0, 0];
  source.sizing.sizeOffsets = [0, 0];
  source.sizing.changes[1] = [{ ball: 1, delta: 20 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.balls[1].radius === 0 && bodyTextureRequests(model).has("0:65"), "Future-visible coat was not requested");
  let missing = false;
  try { new BaseTexturePreview(model, new Map()); } catch { missing = true; }
  assert(missing, "Missing future-visible texture silently ignored");
  const preview = new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  assert(preview.traces.get(1).diameters.join() === "0,15", "Texture diameter did not follow frame radii");
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  for (const textured of [true, false]) {
    preview.draw(ctx, 0, textured);
    assert(!ctx.getImageData(0, 0, 256, 256).data.some((value, index) => index % 4 === 3 && value > 48),
      "Zero-size frame drew a ball rather than only the prototype shadow");
    preview.draw(ctx, 1, textured);
    const first = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.some((value, index) => index % 4 === 3 && value > 48), "Positive-size frame stayed invisible");
    if (textured) assert(preview.images.get(1).width === 15, "Sampled wrong image diameter");
    preview.draw(ctx, 0, textured);
    preview.draw(ctx, 1, textured);
    const again = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.every((value, index) => value === again[index]), "Size scrubbing was nondeterministic");
  }
  assert(JSON.stringify(source) === before, "Dynamic sizing/drawing mutated source");
});

const failed = results.filter((line) => line.startsWith("FAIL")).length;
document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.length - failed} passed; ${failed} failed`;
document.body.dataset.testStatus = failed ? "failed" : "passed";
if (failed) throw new Error(`${failed} renderer regression tests failed`);
