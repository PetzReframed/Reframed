import { createTugProbeSample } from "./tug-goal.js";
import { isSignedInteger, randomSample, resolveSpriteTarget } from "./goal-selection.js";
import { lookupSpriteAffinity } from "./sprite-relationships.js";
import { createNativeSpriteContext } from "./sprite-context.js";
import { createSpriteSpatialReaders } from "./sprite-scene.js";
import { createTugExecution, createTugPlanToken } from "./tug-execution.js";
import { createTugRewardLearning } from "./tug-reward.js";
import { createNativeActionResets } from "./native-action-resets.js";
import { createNativeDockingActions } from "./native-docking-actions.js";
import { createNativePickupAction } from "./native-pickup-action.js";
import { createNativePlayActions } from "./native-play-actions.js";
import { createNativeLocomotionAction } from "./native-locomotion-action.js";
import { createNativeSpriteKinematics } from "./native-sprite-kinematics.js";
import { createNativePetState } from "./native-pet-state.js";
import { createNativeToyMouthDistance } from "./native-toy-mouth-distance.js";
import { createNativeLocomotionReached } from "./native-locomotion-reached.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativeStackRand } from "./native-stack-rand.js";
import { createNativeStackOperands } from "./native-stack-operands.js";
import { compressNativeStack } from "./native-stack-compress.js";
import { createNativeScriptQueue, NATIVE_STACK_QUEUE_WORD_LIMIT } from "./native-script-queue.js";
import { createNativeFudgerSetup } from "./native-fudger-setup.js";
import { saveNativeStackState, restoreNativeStackState } from "./native-stack-state.js";
import { createNativeFudgerPass } from "./native-fudger-pass.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { createNativeFudgerStep } from "./native-fudger-step.js";
import { createNativeStackCommandStep } from "./native-stack-playback.js";
import { createNativeFrameReference, copyNativeBallStateRaw } from "./native-frame-reference.js";
import { createNativePlaybackContext, NATIVE_REQUESTED_FUDGER_OFFSETS } from "./native-playback-context.js";
import { createNativeFrameGeometry } from "./native-frame-geometry.js";
import { createNativeLightFrameUpdate } from "./native-light-frame-update.js";
import { createNativeFrameUpdate } from "./native-frame-update.js";
import { createNativeSecondaryPlayback } from "./native-secondary-playback.js";
import { createNativeStackControllerCommands } from "./native-stack-controller-commands.js";
import { createNativeStackEffects } from "./native-stack-effects.js";
import { createNativeFrameRequests } from "./native-frame-requests.js";
import { createNativeStackBlocks } from "./native-stack-blocks.js";
import { createNativeLayeredActions } from "./native-layered-actions.js";
import { createNativeStackScheduling } from "./native-stack-scheduling.js";
import { createNativeScriptCallbacks } from "./native-script-callbacks.js";
import { samplePercentChance } from "./pet-willingness.js";
import { createNativeStoredActions } from "./native-stored-actions.js";
import { createNativePrimaryActionCommands } from "./native-primary-action-commands.js";
import { createNativeActionTransitions } from "./native-action-transitions.js";
import { createNativeGazeTargets } from "./native-gaze-targets.js";
import { createNativeGazeCommands } from "./native-gaze-commands.js";
import { createNativeDialogCoordination } from "./native-dialog-coordination.js";
import { createNativeSpatialCommands } from "./native-spatial-commands.js";
import { createNativeRawFrameOffsets } from "./native-raw-frame-offsets.js";
import { createNativeSpriteSelectors } from "./native-sprite-selectors.js";
import { createNativeSoundPlayback } from "./native-sound-playback.js";
import { createNativeSoundNames } from "./native-sound-names.js";
import { createNativeSoundCache } from "./native-sound-cache.js";
import { createNativeFrameData } from "./native-frame-data.js";
import { createNativeScriptStorage } from "./native-script-storage.js";
import { createNativeActionResidency } from "./native-action-residency.js";
import { createNativeFrameDataDestruction } from "./native-frame-data-destruction.js";
import { createNativeRawFrameCache, NativeRawFrameCacheError, NATIVE_RAW_FRAME_SIGNATURE } from "./native-raw-frame-cache.js";
import { createNativeRawFrameRelease } from "./native-raw-frame-release.js";
import { createNativeRawFrameModification } from "./native-raw-frame-modification.js";
import { createNativeRawBallModifiers } from "./native-raw-ball-modifiers.js";
import { createNativeRawFrameAlignment } from "./native-raw-frame-alignment.js";
import { createNativeRawFrameComposition } from "./native-raw-frame-composition.js";
import { createNativeCartesianPoseCache, createNativeCartesianPoseFrame, createNativeCartesianPoseState, createNativeExecutionCartesianPoseState } from "./native-cartesian-pose-cache.js";
import { createNativeFrameBounds } from "./native-frame-bounds.js";
import { createCartesianLifecycleHost } from "./cartesian-lifecycle-host.js";
import { createNativeCartesianInvalidation } from "./native-cartesian-invalidation.js";
import { createNativeAddedBallInitialization } from "./native-added-ball-initialization.js";
import { createNativeGeometryRebuild } from "./native-geometry-rebuild.js";
import { createNativeRawBodyLegs } from "./native-raw-body-legs.js";
import { createNativeRawFaceHead } from "./native-raw-face-head.js";
import { createNativeRawEarsFeet } from "./native-raw-ears-feet.js";
import { readRawFrameGroupHeader, decodeRawBallFrame } from "./raw-frame-data.js";
import { createNativeBaseBallSizes } from "./native-base-ball-sizes.js";
import { decodeRawFrameDirectory } from "./raw-frame-directory.js";
import { decodeRawFrameSizeChanges } from "./raw-frame-size-data.js";
import { createNativeFatnessOffsets } from "./native-fatness-offsets.js";
import { createNativeInitialFrameSizing } from "./native-initial-frame-sizing.js";
import { createNativeFramePose } from "./native-frame-pose.js";
import { createNativeCatLegExtensions } from "./native-cat-leg-extensions.js";
import { createNativeDogLegExtensions } from "./native-dog-leg-extensions.js";
import { createNativeSpeciesPoseMods } from "./native-species-pose-mods.js";
import { createNativeDynamicBallSizes } from "./native-dynamic-ball-sizes.js";

export function createTugExecutionSample() {
  const source = createTugProbeSample();
  source.sprites.toy.scene.grabbing = "cursor";
  source.sprites.actor.execution = { field3e04: 20, field3310: -1, flag3d88: 0, field302c: 0,
    field31fc: 0, field3200: 0, field3030: 0, field33a4: 1,
    field2f94: 1, flag3014: 1, field2d64: 0 };
  source.sprites.actor.stateMachine = { field4: 40, field8: 41,
    fieldc: 10, field10: 11, field14: 12, field18: 13, field1c: 14, field20: 15,
    field24: 16, field28: 17, field2c: 18, field30: 19, field34: 99, field38: 0,
    field3c: 0, flag40: 0, flag41: 0 };
  source.sprites.actor.stackReset = { activeStack: "main", stackSlots: ["main"],
    stacks: { main: { field84: -1, field90: 1, field94: 1, field98: 0,
      savedPositions: [], words: [0x40000001] } },
    normalActions: [{ field8: 0, fieldc: 0, field10: 0, field14: 0 }],
    specialActions: [], resources: { field8: 1, field322c: 0, field150: 1 }, capturedValues: [] };
  source.sprites.case.willingness = { predicate1c: false };
  source.sprites.dock = structuredClone(source.sprites.support);
  source.sprites.dock.id = 105;
  Object.values(source.sprites).forEach((value, index) => {
    if (value.kind !== "empty") value.field3694 = index + 1;
    if (value.scene) Object.assign(value.scene, { speed: 0, distance: 0, field3bd0: 0, attachedToActor: false,
      juxtaposedWithShelf: false, predicate0c: false, isMouse: false, ledge: null,
      field3c68: 0, snapToUBall: 0, uballToBall: { 0: 0 }, aboveHorizon: false, rotation: -64,
      cartesianPose: { points: [[0, 0, 0]], bounds: { left: 0, top: 0 } } });
  });
  source.sprites.actor.scene.cartesianPose.points[0][0] = 19;
  return { sprites: source.sprites, foodScene: source.foodScene, personality: source.personality,
    relationshipShell: source.relationshipShell, useNativeAcquisitionPlans: false, useNativeActionSetup: false,
    useNativeActionRuntime: false, useNativeStackMachinery: false, useNativePlayback: false,
    useNativeFrameLifecycle: false,
    runtimeInputs: { milliseconds: 1700000000, pointAngle: 0,
      cursorPosition: { x: 0, y: 0 }, previousCursorPosition: { x: 0, y: 0 } },
    acquisition: { asleep: false, predicate398: false, predicate39c: false, dogLieDownNeutral: false,
      mappedBalls: { 0: 0, 3: 3, 6: 6, 17: 17, 20: 20, 22: 22 }, patienceRange: 8, swatCone: 32, shelfSwatCone: 64,
      floorHeight: 0, dockingSprite: "dock" },
    actionReferences: Object.fromEntries(["3358", "3dc8", "3dd8", "4b10", "4b20"].map(key =>
      [key, { target: null, linked: false }])),
    ledges: { ledge: { flag28: 1 } },
    useNativeRewardLearning: false, epochSeconds: 1700000000, registeredGoals: [],
    goal: { id: -1, status: 0, stage: 0, field28: -1, flag138: 0, flag139: 0,
      primary: "toy", secondary: "cursor", plan: createTugPlanToken("toy", "cursor") },
    observations: { locomotionTargetReached: 1, mouthDistance: 19, shellField2b4: 640, rotation: -64 },
    randomSequence: [0],
    operations: [{ op: "goal" }, { op: "plan", goalStatus: 1 }, { op: "plan", status: 3 },
      { op: "plan" }, { op: "plan", status: 3 }, { op: "goal" }] };
}

export function createTugAcquisitionSample(kind) {
  if (kind !== "pickup" && kind !== "swat") throw new Error("Acquisition sample must be pickup or swat.");
  const sample = createTugExecutionSample();
  sample.useNativeAcquisitionPlans = true;
  sample.sprites.toy.scene.grabbing = null;
  if (kind === "swat") sample.sprites.toy.scene.hostSprite = "support";
  sample.operations = [{ op: "goal" }, { op: "plan", goalStatus: 1 }, { op: "plan", status: 3 },
    ...(kind === "pickup" ? [{ op: "plan", status: 3 }] : []), { op: "plan", status: 3 }, { op: "goal" }];
  return sample;
}

export function createTugStackSample(kind, stackCommands) {
  const sample = kind === "tug" ? createTugExecutionSample() : createTugAcquisitionSample(kind);
  Object.assign(sample, { useNativeActionSetup: true, useNativeActionRuntime: true,
    useNativeStackMachinery: true, stackCommands: structuredClone(stackCommands) });
  const actor = sample.sprites.actor;
  Object.assign(actor.stackReset.stacks.main, { field94: 64, words: [0x40000001, ...Array(63).fill(0)] });
  actor.stackReset.selectorValues = Array(150).fill(0);
  actor.execution.field2dc0 = 0;
  const raw = { field0: 1, field20: 120, field30: 300,
    field40: 0, field44: 0x3ff00000, field50: 0, field54: 0x40000000,
    field60: 0, field64: 0x3fe00000, field78: -120, field7c: 1 };
  actor.fudgers = Object.fromEntries(["0x1828", "0x350", "0x298"].map(offset => [offset, { ...raw }]));
  return sample;
}

export function createTugPlaybackSample(kind, stackCommands) {
  const sample = createTugStackSample(kind, stackCommands), actor = sample.sprites.actor;
  sample.useNativePlayback = true;
  const channels = [
    [0x1e0, 0x31f8], [0x298, 0x3200], [0x350, 0x31fc], [0xe18, 0x31f4], [0xed0, 0x31cc],
    [0x1de8, 0x325c], [0x1ea0, 0x3264], [0x1f58, 0x3260],
    [0xbf0, 0x31c0], [0xca8, 0x31c4], [0xd60, 0x31c8],
    [0x408, 0x320c], [0x4c0, 0x3210], [0x578, 0x3214], [0x858, 0x3218],
    [0x7a0, 0x321c], [0x6e8, 0x322c], [0x630, 0x3228], [0x910, 0x3238], [0x9c8, 0x323c],
    [0x1828, 0x31d4], [0x2b90, null], [0xf88, 0x3224], [0x1040, 0x3220],
  ];
  const raw = { ...actor.fudgers["0x350"], field4: 0, field8: 0, field14: -128, field18: 128,
    field34: 0, field28: 0, field2c: 0, field6c: 0 };
  actor.execution.field3080 = { fieldc: { field184: { field11900: 0, field118fc: 0 } } };
  actor.execution.field2d5c = 0;
  for (const [offset, destination] of channels) {
    actor.fudgers[`0x${offset.toString(16)}`] = { ...raw };
    if (destination !== null) actor.execution[`field${destination.toString(16)}`] = 0;
  }
  for (let index = 0; index < 15; index++) {
    actor.fudgers[`0x${(0x20c8 + index * 0xb8).toString(16)}`] = { ...raw, field10: 0 };
    actor.execution.field3080[`field${(0x98c + index * 4).toString(16)}`] = 0;
  }
  actor.fudgers["0x2b90"].field20 = 0;
  Object.assign(actor.execution, { field31fc: 120, field3200: 120, field301e: 0,
    flag3389: 0, flag2d60: 0, field2d54: 5, field2db8: -1, flag2dbc: 255,
    field31b8: 4, field3084: 3, field31f8: 120 });
  Object.assign(actor.stackReset.stacks.main, { field4: 0, savedStates: [], savedWords: [],
    field58: 0, field88: 0, field8c: 0, savedPositions: Array(10).fill(0) });
  actor.stackReset.requestedFudgers = Array(59).fill(null);
  sample.runtimeInputs.stackPlayback = { alignment: 10, glueBall: 2, otherPet: null,
    requestedFudgerLists: { 0: Array(59).fill(null) } };
  sample.operations.push(
    { op: "queueScript", words: [7, 8, 9, 0x40000063] }, { op: "saveStack" },
    { op: "scriptStep" }, { op: "scriptStep" }, { op: "scriptStep" }, { op: "restoreStack" },
    ...Array.from({ length: 6 }, () => ({ op: "fudgerPass" })),
    { op: "fudgerControl", method: "setDriftTarget", offset: 0x1e0, args: [5] },
    { op: "fudgerPass" }, { op: "fudgerPass" });
  return sample;
}

export function createTugFrameSample(kind, stackCommands) {
  const sample = createTugPlaybackSample(kind, stackCommands), actor = sample.sprites.actor, state = actor.execution;
  sample.useNativeFrameLifecycle = true;
  for (const base of [0x3084, 0x31b8]) {
    for (let offset = 0; offset < 0x134; offset += 4) {
      const key = `field${(base + offset).toString(16)}`;
      if (!Object.hasOwn(state, key)) state[key] = 0;
    }
    state[`field${(base + 0xe4).toString(16)}`] = { field0: null, field4: 0, field8: 0, fieldc: { fieldc: null } };
    state[`field${(base + 0xa0).toString(16)}`] = -1;
    state[`field${(base + 0xe8).toString(16)}`] = 0;
    state[`field${(base + 0x100).toString(16)}`] = 100;
  }
  Object.assign(state, { flag2d49: 0, field3068: 99, field306c: 99,
    field31bc: 0, field3088: 0, field2f94: 0, field304c: 12,
    field3374: null, field3384: null, field2f90: 0, field2df4: 0, field2df0: 0,
    field3364: null, field2d54: 0, flag2dc4: 0, field32ec: 0,
    flag2d38: 0, flag2d39: 0, flag2d3a: 0, field2d3c: 16, field2d40: 0, field2d44: 0x3fe00000 });
  Object.assign(state.field3080, { field150: 16, field9a1c: 1 });
  Object.assign(state.field3080.fieldc.field184, { field874: 0, field8: 1, field322c: 0 });
  for (const offset of NATIVE_REQUESTED_FUDGER_OFFSETS) {
    const key = `0x${offset.toString(16)}`;
    if (!Object.hasOwn(actor.fudgers, key)) {
      actor.fudgers[key] = { ...actor.fudgers["0x350"], field0: 0, field20: 0 };
    }
  }
  sample.runtimeInputs.frameLifecycle = {
    drawRect: { left: 100, top: 200, right: 130, bottom: 240 }, holdPoint: { x: 10, y: 20 },
    frameCount: 16, rawOffset: { x: 0, y: 0, z: 0 },
    frameAlignments: Object.fromEntries(Array.from({ length: 16 }, (_, frame) => [frame, 64])),
    frameData: [{ field158: 0, field154: 16, field144: Array.from({ length: 16 }, (_, frame) => frame === 7 ? 10 : 0) }],
    poses: {
      "0x31b8": { points: [[12, 8, 9]], bounds: { left: -10, top: -20 },
        rect: { left: -10, top: -20, right: 30, bottom: 40 } },
      "0x3084": { points: [[5, 6, 15]], bounds: { left: -15, top: -10 },
        rect: { left: -15, top: -10, right: 20, bottom: 50 } },
    },
    swing: { x: 8, y: -6 },
  };
  sample.operations = sample.operations.filter(operation => ["goal", "plan"].includes(operation.op));
  sample.operations.push({ op: "queueScript", words: [7, 8, 9, 0x40000063] },
    ...Array.from({ length: 4 }, () => ({ op: "frameStep" })),
    { op: "lightFrame" }, { op: "holdFrame" });
  return sample;
}

export function createTugLayeredSample(kind, stackCommands) {
  const sample = createTugFrameSample(kind, stackCommands), actor = sample.sprites.actor;
  sample.useNativeLayeredPlayback = true;
  Object.assign(actor.execution, { field2d54: 2, flag2dc5: 0, field8: 0, fieldc: 0, field10: 0, flag14: 0 });
  sample.randomSequence.push(0);
  sample.runtimeInputs.layeredPlayback = { soundGlobal: 1, conditionResults: { "1,2": 0 },
    frameRequestGlobals: { field2f8: 310, field2fc: -190, field300: 100,
      field304: 10, field308: 80, field30c: 40 } };
  actor.stackReset.secondaryStacks = ["layer0", "layer1"];
  for (let index = 0; index < 5; index++) {
    for (const [base, value] of [[0x2d68, index < 2 ? index + 3 : -1],
      [0x2d7c, index < 2 ? index + 10 : -1], [0x2d90, 1], [0x2da4, 0],
      [0x326c, -1], [0x3280, -1]]) {
      actor.execution[`field${(base + index * 4).toString(16)}`] = value;
    }
  }
  for (let index = 0; index < 2; index++) {
    const words = index === 0 ? [0x40000009, 3, 6, 7]
      : [0x40000046, 7, 0x40000056, 1, 2, 0x40000009, 5, 0x40000011, 7, 8];
    actor.stackReset.stacks[`layer${index}`] = {
      words: [...words, ...Array(12).fill(null)], field84: -1, field90: words.length,
      field94: words.length, field98: 0, savedPositions: [],
    };
  }
  sample.operations.find(operation => operation.op === "queueScript").words =
    [7, 0x40000037, 0, 500, 5, 100, 0,
      0x4000003b, 0, 300, 0x4000003a, 0, 300,
      0x4000005c, 0, 0x40000031, 0, 0x4000000f, 0,
      0x4000005d, -1, 0x40000009, 5, 8, 9, 0x40000063];
  return sample;
}

export function createTugSchedulingSample(kind, stackCommands) {
  const sample = createTugLayeredSample(kind, stackCommands), actor = sample.sprites.actor;
  sample.useNativeActionScheduling = true;
  Object.assign(actor.execution, { field2fc0: 0, field33c4: 100, field3390: 200, field33a4: 100 });
  sample.randomSequence = [0, 0, 0];
  sample.runtimeInputs.actionScheduling = { canSoundAdult: 1, callbackGlobals: { field30: 0 },
    sourceWords: { 100: [4, 6, 7, 0x40000063, 3, 8, 0x40000063],
      200: [3, 9, 0x40000063] } };
  actor.stackReset.normalActions[0] = { ...actor.stackReset.normalActions[0], field4: 2, field1a: 0, field1c: 0 };
  actor.stackReset.normalActions[1] = { ...actor.stackReset.normalActions[1], field4: 1, field1a: 1, field1c: 0 };
  for (let index = 0; index < 2; index++) {
    actor.execution[`field${(0x2d68 + index * 4).toString(16)}`] = -1;
    const stack = actor.stackReset.stacks[`layer${index}`];
    Object.assign(stack, { words: Array(32).fill(0), field90: 0, field94: 32, field98: 0 });
  }
  sample.operations = sample.operations.filter(operation => ["goal", "plan"].includes(operation.op));
  sample.operations.push({ op: "queueScript", words: [
    7, 0x4000002b, 0, 3, 0, 8, 0x4000002b, 1, 2, 1, 9, 0x4000005d, -1,
    0x40000055, 2, 0x40000056, 2, 0, 0x40000055, 2, 8, 0x40000011, 0x40000011,
    0x40000059, 10, 0x40000011, 0x40000057, 50, 9, 0x40000011, 0x40000011, 10, 0x40000063,
  ] }, ...Array.from({ length: 10 }, () => ({ op: "frameStep" })),
  { op: "stackRemaining" }, { op: "layerRemaining", slot: 0 }, { op: "lightFrame" }, { op: "holdFrame" });
  return sample;
}

export function createTugPrimaryActionSample(kind, stackCommands) {
  const sample = createTugSchedulingSample(kind, stackCommands), actor = sample.sprites.actor;
  sample.useNativePrimaryActions = true;
  Object.assign(actor.execution, { field301a: -999, field301e: -1, field3028: 0, field302c: 0,
    field1d8: 0, field339c: 4, flag3015: 0, field3016: 2, field3022: 0, field33ec: 2, field33f0: 0 });
  actor.stackReset.lastScriptIndices = [-1, -1, -1, -1];
  actor.stackReset.normalActions[0] = { field4: 2, field8: 0, fieldc: 0, field10: -2,
    field14: 0, field16: 3, field18: 0, field1a: 0, field1c: 0 };
  actor.stackReset.normalActions[1] = { field4: 2, field8: 0, fieldc: 0, field10: -2,
    field14: 0, field16: 3, field18: 2, field1a: 1, field1c: 0 };
  actor.stackReset.normalActions[2] = { ...actor.stackReset.normalActions[0], field4: 1, fieldc: 1, field1c: 17 };
  actor.stackReset.normalActions[3] = { ...actor.stackReset.normalActions[0], field4: 1, field8: 1, field1c: 21 };
  actor.stackReset.neutralGraph = { normalWords: [0, 2, 3, 0], normalToSpecialWords: [], specialWords: [] };
  actor.stackReset.selectorValues[0] = 1;
  actor.stackReset.selectorValues[1] = 1;
  for (const id of ["main", "call1", "call2"]) {
    actor.stackReset.stacks[id] = { ...actor.stackReset.stacks.main,
      words: Array(256).fill(0), field90: id === "main" ? 1 : 0, field94: 256, field98: 0,
      field84: -1, savedPositions: Array(10).fill(0), savedStates: [], savedWords: [] };
  }
  actor.stackReset.stacks.main.words[0] = 0x40000001;
  actor.stackReset.stackSlots = ["main", "call1", "call2"];
  sample.runtimeInputs.actionScheduling.sourceWords = {
    100: [11, 0x4000002b, 1, 2, 0, 9, 0x40000029, 1, 1, 7, 0x40000063,
      6, 0x40000028, 1, 1, 8, 0x40000063, 4, 13, 14, 0x40000063, 3, 14, 0x40000063],
    200: [4, 9, 10, 0x40000063, 4, 11, 12, 0x40000063],
  };
  sample.randomSequence = [0];
  sample.operations = sample.operations.filter(operation => ["goal", "plan"].includes(operation.op));
  sample.operations.push({ op: "pushStoredAction", action: 0, baseFrame: 0, flag: false },
    { op: "pushStoredAction", action: 0, baseFrame: 1, flag: false },
    ...Array.from({ length: 6 }, () => ({ op: "frameStep" })),
    { op: "transitionToState", state: 1 },
    ...Array.from({ length: 3 }, () => ({ op: "frameStep" })),
    { op: "dialogElements", action: 1 }, { op: "stackRemaining" }, { op: "lightFrame" }, { op: "holdFrame" });
  return sample;
}

export function createTugGazeDialogSample(kind, stackCommands) {
  const sample = createTugPrimaryActionSample(kind, stackCommands), actor = sample.sprites.actor;
  sample.useNativeGazeDialog = true;
  Object.assign(actor.execution, { field303c: 20, field3040: 20, field3044: 0,
    flag3048: 0, flag3034: 0, field3240: 1, field3230: 0, field2f88: -1,
    field337c: "head", field3380: "head", field3384: null,
    field336c: "body", field3370: "body", field3374: null });
  Object.assign(actor.execution.field3080.fieldc.field184, { field87c: 0, field898: 0, field874: 0 });
  Object.assign(actor.fudgers["0x408"], { field14: -60, field18: 60 });
  const controls = createNativeFudgerControls(actor, {});
  for (const offset of [0x1e0, 0x408, 0x4c0, 0x910, 0x9c8]) {
    controls.setDefaultAimRate(offset, 500, 5, 50, 0);
  }
  actor.scriptReferences = { selfNodes: { "0x3378": "head", "0x3368": "body" },
    nodes: { "partner-refs": { field4: "partner-refs", field8: "partner-refs" } } };
  actor.stackReset.capturedValues = Array(100).fill(0);
  sample.sprites.partner.execution = { field1d8: 4, field3030: 0, field2d64: 0,
    field3050: 0, field3054: 2, field2df0: 0, field2df4: 0, field339c: 4 };
  const peerStack = (words, action) => ({ words: [...words, ...Array(32 - words.length).fill(0)],
    field90: words.length, field94: 32, field98: 0, field84: -1, savedPositions: Array(10).fill(0),
    field8c: action });
  sample.sprites.partner.stackReset = { activeStack: "main", stackSlots: ["main", "next"],
    stacks: { main: peerStack([4, 5, 6, 7, 8, 9, 0x40000063], 0), next: peerStack([], -1) },
    capturedValues: Array(100).fill(0), lastScriptIndices: [-1, -1, -1, -1] };
  sample.runtimeInputs.stackPlayback.otherPet = "partner";
  sample.runtimeInputs.gazeDialog = { spriteSelectors: { actor: { 3: "partner", "-1": null }, partner: { 3: "actor" } },
    referenceHeads: { partner: "partner-refs" },
    globals: { field2ac: 0, field2b4: 400, field2b0: 0, field2b8: 300 } };
  Object.assign(sample.runtimeInputs.frameLifecycle, {
    holdPoints: { partner: { x: 220, y: 80 } }, compare58: 0, compare54: 0,
  });
  sample.randomSequence = [0, 0, 32767, 10000, 20000, 1234];
  const words = [
    0x4000003c, 12, 0x4000003d, 1, 0x40000041, 0, 0x40000019, 0x4000001a,
    0x40000017, 240, 180, 7, 0x40000018, 180, 160, 8,
    0x4000001d, 0x40000003, 7, 9,
    0x4000001b, 3, 0x40000061, 3, 1000, 1000, 10, 10,
    0x4000001c, 3, 11,
    0x4000001e, 0x4000001f, 0x40000061, -1, 0, 0, 1,
    0x4000000e, 0x4000002f, 1, 1, 0x40000002, 0,
    0x40000054, 0x4000005a, 12, 13, 14, 0x40000063,
  ];
  for (let index = 0; index < words.length; index += NATIVE_STACK_QUEUE_WORD_LIMIT) {
    sample.operations.push({ op: "queueScript", words: words.slice(index, index + NATIVE_STACK_QUEUE_WORD_LIMIT) });
  }
  sample.operations.push(...Array.from({ length: 5 }, () => ({ op: "frameStep" })),
    { op: "stopWaitingForOtherPet", receiver: "actor", sender: "partner" },
    ...Array.from({ length: 3 }, () => ({ op: "frameStep" })));
  return sample;
}

export function createTugSpatialSample(kind, stackCommands) {
  const sample = createTugGazeDialogSample(kind, stackCommands), actor = sample.sprites.actor;
  sample.useNativeSpatialPlayback = true;
  Object.assign(actor.execution, { field3cdc: null, field335c: "swing", field3360: "swing", field3364: null });
  actor.execution.field3080.field9a1c = 2;
  for (const key of ["0x298", "0x350"]) actor.fudgers[key].field10 = 0;
  actor.scriptReferences.selfNodes["0x3358"] = "swing";
  sample.sprites.partner.execution.field3cdc = null;
  sample.sprites.busyPet = { kind: "pet", id: 3, guidHex: "3".repeat(32), field3694: 305 };
  for (const [index, key] of ["actor", "toy", "partner", "cursor", "case"].entries()) {
    sample.sprites[key].field3694 = 300 + index;
  }
  for (const key of ["actor", "toy", "cursor", "case", "busyPet"]) {
    const id = `${key}-refs`;
    sample.runtimeInputs.gazeDialog.referenceHeads[key] = id;
    actor.scriptReferences.nodes[id] = { field4: id, field8: id };
  }
  delete sample.runtimeInputs.gazeDialog.spriteSelectors;
  delete sample.runtimeInputs.stackPlayback.otherPet;
  delete sample.runtimeInputs.frameLifecycle.rawOffset;
  delete sample.runtimeInputs.frameLifecycle.swing;
  const frameInputs = sample.runtimeInputs.frameLifecycle;
  const headings = frameInputs.frameData[0].field144;
  frameInputs.frameData = [
    { field158: 0, field154: 8, field144: headings.slice(0, 8) },
    { field158: 8, field154: 8, field144: headings.slice(8) },
  ];
  Object.assign(frameInputs.holdPoints, { toy: { x: 30, y: 40 }, cursor: { x: 15, y: 25 }, case: { x: 50, y: 20 } });
  sample.runtimeInputs.spatialPlayback = {
    registry: { entries: ["actor", "toy", "partner", "cursor", "case", "busyPet"], count: 6 },
    caseSprite: "case",
    candidates: { actor: { entries: ["busyPet", "partner"], available: true },
      partner: { entries: ["actor"], available: true } },
    petPredicates: { actor: 1, partner: 1, busyPet: 1, cursor: 0, toy: 0, case: 0 },
    busyPredicates: { actor: 0, partner: 0, busyPet: 1 },
    rawFrames: Object.fromEntries(Array.from({ length: 16 }, (_, frame) =>
      [frame, { points: [[frame * 3 + 10, frame * 2 - 5, 40 - frame]] }])),
  };
  for (const token of [1, 2, 3, 301, 65838, 999]) {
    sample.operations.push({ op: "spriteSelector", receiver: "actor", token });
  }
  sample.operations.push({ op: "rawFrameOffset", from: 7, to: 8, ball: 0 });
  const words = [
    0x4000003f, 25, 0x40000042, 0, 0x40000010, 301, 0x40000008, 9, 10, 40,
    0x40000036, 9, 10, 0, 12, 13, 0x4000000a, 99, 0x4000005e, 2, 0x4000005f, 9, 0x40000060, 1,
    0x4000000c, 0x40000040, 11, 35, 14, 0x4000003f, 0, 0x40000008, 8, 9, 60, 7, 8, 0x40000063,
  ];
  for (let index = 0; index < words.length; index += NATIVE_STACK_QUEUE_WORD_LIMIT) {
    sample.operations.push({ op: "queueScript", words: words.slice(index, index + NATIVE_STACK_QUEUE_WORD_LIMIT) });
  }
  sample.operations.push(...Array.from({ length: 6 }, () => ({ op: "frameStep" })),
    { op: "lightFrame" }, { op: "holdFrame" }, { op: "spatialResources" });
  return sample;
}

export function createTugSoundSample(kind, stackCommands) {
  const sample = createTugSpatialSample(kind, stackCommands), state = sample.sprites.actor.execution;
  sample.useNativeSoundPlayback = true;
  Object.assign(state, {
    field8: 75, fieldc: 100, field10: -15, flag14: 1, flag18: 1,
    field1c: 9, field20: { cursor: 0, locks: 0, lines: ["9\n", ...Array.from({ length: 9 }, (_, id) => `${id}.wav\n`)] },
    field24: { field8: 0, locks: 0, data: null }, field28: { id: "mixer" }, field2c: "Sounds",
  });
  const slot = (id, busy) => ({
    field0: `Sounds\\${id}.wav`, field120: `buffer-${id}`, field124: -2500,
    field128: 10000, field12c: -150, field134: 0,
    handle: [id - 7, id + 80, 1, 0, id + 100], field14c: busy, flag150: 1,
  });
  sample.runtimeInputs.soundPlayback = {
    shlGlobals: { flag2b: 0, flag2e: 0, flag3ec: 1, flag3ee: 0, flag28: 1, field274: 0 },
    ssvGlobals: { flag8: 1 }, nameBuffer: { value: "" },
    cache: { count: 2, slots: [slot(7, 0), slot(8, 1)] },
    bufferResults: { "buffer-7": 0, "buffer-8": 0 },
    loads: { "Sounds\\8.wav": { error: 0, size: 4, data: [1, 2, 3, 4] } },
    coldPlays: { "Sounds\\8.wav": { slotIndex: 1, slot: slot(8, 0), handle: [1, 88, 1, 0, 108] } },
  };
  sample.randomSequence.push(0, 0);
  sample.operations.push({ op: "queueScript", words: [
    0x40000044, 1, 0x40000045, 100, 0x40000050, -15, 0x40000052, 75,
    0x40000046, 7, 0x4000004b, 7, 0x40000043, 0x40000053, 8, 0x40000063,
  ] }, { op: "frameStep" }, { op: "soundName", id: 8 }, { op: "soundPlay", id: 8, owner: 0 },
    { op: "soundPlay", id: 8, owner: 0 }, { op: "soundResources" });
  return sample;
}

export function createTugResourceSample(kind, stackCommands) {
  const sample = createTugSoundSample(kind, stackCommands), actor = sample.sprites.actor, state = actor.execution;
  sample.useNativeResourceLifecycle = true;
  for (const action of actor.stackReset.normalActions) action.field0 = 0;
  actor.stackReset.baseActions = structuredClone(actor.stackReset.normalActions);
  actor.stackReset.baseActions.push(...Array.from({ length: 2 }, () => ({
    field0: 0, field4: 0, field8: 0, fieldc: 0, field10: 0,
    field14: 0, field16: 0, field18: 0, field1a: 0, field1c: 0,
  })));
  actor.stackReset.specialActions = [];
  actor.stackReset.downloadActionIndices = [41, 42];
  actor.stackReset.downloadOffsets = [51, 52];
  Object.assign(state, { flag3389: 1, flag3388: 0, field338c: 17, field3394: 19,
    field33a4: 4, field33a8: 4, field33b0: 0, field33b4: 0,
    field33bc: 6, field33c0: 6, field33d8: 2, field33dc: 2, field33e4: 2, field33e8: 2 });
  state.field3080.field17c = "downloaded";
  const [root, base] = sample.runtimeInputs.frameLifecycle.frameData;
  sample.runtimeInputs.resourceLifecycle = {
    root: "root",
    nodes: {
      root: { ...root, field0: 0x5a955c, field4: "base", field8: "downloaded" },
      base: { ...base, field0: 0x5a94f8, field4: "downloaded", field8: "root" },
      downloaded: { field0: 0x5a94d4, field4: "root", field8: "base", field158: 16, field154: 4,
        field144: [0, 0, 0, 0], field138: [21, 22], field15c: 2, field164: "download-cache",
        field10: "download-source" },
    },
    memories: {
      "download-cache": { locks: 0, header: { field496: ["cached-16", "cached-17"] } },
      "download-source": { locks: 0, header: null },
    },
    errorState: { parameter: "", code: 0 },
  };
  delete sample.runtimeInputs.frameLifecycle.frameData;
  sample.operations.push({ op: "resolveFrameData", frame: 8, required: false },
    { op: "resolveFrameData", frame: 16, required: false }, { op: "resourceLifetimes" });
  return sample;
}

export function createTugFrameCacheSample(kind, stackCommands) {
  const sample = createTugResourceSample(kind, stackCommands);
  sample.useNativeRawFrameCache = true;
  const resources = sample.runtimeInputs.resourceLifecycle, { root, base, downloaded } = resources.nodes;
  const rawFrames = sample.runtimeInputs.spatialPlayback.rawFrames;
  const offset = index => 0x54 + index * 24;
  const header = (first, count) => ({
    field0: 512, field4: 15, field6: NATIVE_RAW_FRAME_SIGNATURE,
    frames: Object.fromEntries(Array.from({ length: count }, (_, index) => {
      const frame = first + index;
      return [offset(index), { ...(rawFrames[frame] ?? { points: [[frame * 3 + 10, frame * 2 - 5, 40 - frame]] }),
        fieldc: (index === 0 ? 1 : 0) | (index === count - 1 ? 2 : 0) }];
    })),
  });
  const group = (next, previous, data) => ({
    field8: data ? 512 : 0, fieldc: 0, field24: next, field28: previous, field2c: "manager", header: data,
  });
  for (const memory of Object.values(resources.memories)) {
    memory.fieldc = memory.locks; delete memory.locks;
  }
  for (const [key, node] of [["root", root], ["base", base]]) {
    Object.assign(node, { fieldc: { field180: "manager" }, field10: 0,
      field14: "Frames\\", field118: `${key}\\`, field138: Array(8).fill(0), field164: `${key}-cache` });
    resources.memories[`${key}-cache`] = { fieldc: 0, header: {
      field496: [key === "root" ? "root-group" : 0], fieldc66: Array.from({ length: 8 }, (_, index) => offset(index)),
    } };
  }
  Object.assign(downloaded, { fieldc: { field180: 0 }, field138: [0, 0, 1, 1] });
  resources.memories["download-cache"].header.fieldc66 = [offset(0), offset(1), offset(0), offset(1)];
  resources.memories["root-group"] = group("stale-group", "manager", header(0, 8));
  resources.memories["stale-group"] = { ...group("manager", "root-group", {}), field8: 128 };
  for (const [key, first] of [["cached-16", 16], ["cached-17", 18]]) {
    resources.memories[key] = { field8: 512, fieldc: 0, field2c: 0, header: header(first, 2) };
  }
  sample.runtimeInputs.rawFrameCache = {
    managers: { manager: { field24: "root-group", field28: "stale-group", field34: 640, field38: 1024 } },
    generationState: { lastBdtFileNotFoundBase: 0, lastBdtLoadErrorCode: 0 },
    allocations: { base: { key: "base-group", memory: group("base-group", "base-group", null) } },
    loads: { "Frames\\base\\0.bdt": { size: 512, header: header(8, 8) } },
    modifications: { base: { 0: { headings: Object.fromEntries(base.field144.map((value, index) => [index, value])) } } },
    evictions: { "stale-group": { size: 0, header: null } },
  };
  base.field144[0] = 9998;
  delete sample.runtimeInputs.spatialPlayback.rawFrames;
  delete sample.runtimeInputs.rawFrames;
  delete sample.runtimeInputs.frameLifecycle.rawHeadings;
  sample.operations.unshift({ op: "acquireRawFrame", frame: 16 }, { op: "releaseRawFrame", frame: 16 });
  sample.operations.push({ op: "rawFrameCacheResources" });
  return sample;
}

function packRawFrameSample(frames, ballCount) {
  const stride = 14 + ballCount * 10 + 2;
  const size = 84 + frames.reduce((total, frame) => total + stride + (frame.sizeChanges?.length ?? 0) * 4, 0);
  const bytes = new Uint8Array(size), data = new DataView(bytes.buffer);
  data.setInt32(0, size, true); data.setInt16(4, 15, true);
  for (let index = 0; index < NATIVE_RAW_FRAME_SIGNATURE.length; index++) bytes[6 + index] = NATIVE_RAW_FRAME_SIGNATURE.charCodeAt(index);
  let position = 84;
  const frameOffsets = frames.map(frame => {
    const offset = position, changes = frame.sizeChanges ?? [];
    position += stride + changes.length * 4;
    data.setUint16(offset + 12, frame.fieldc, true);
    frame.points.forEach((point, ball) => {
      point.forEach((value, axis) => data.setInt16(offset + 14 + ball * 10 + axis * 2, value, true));
    });
    frame.rotations.forEach((rotation, ball) => {
      rotation.forEach((value, axis) => data.setInt8(offset + 20 + ball * 10 + axis, value));
    });
    data.setInt16(offset + stride - 2, changes.length, true);
    changes.forEach(({ ball, delta }, index) => {
      data.setInt16(offset + stride + index * 4, ball, true);
      data.setInt16(offset + stride + index * 4 + 2, delta, true);
    });
    return offset;
  });
  return { size, load: { encoded: btoa(String.fromCharCode(...bytes)), ballCount, frameOffsets } };
}

export function createTugRawModificationSample(kind, stackCommands) {
  const sample = createTugFrameCacheSample(kind, stackCommands);
  sample.useNativeRawFrameModification = true;
  const resources = sample.runtimeInputs.resourceLifecycle, cache = sample.runtimeInputs.rawFrameCache;
  const node = resources.nodes.base, load = cache.loads["Frames\\base\\0.bdt"];
  const { size, load: packed } = packRawFrameSample(Object.values(load.header.frames).map(frame => ({
    fieldc: frame.fieldc, points: [frame.points[0], [0, 0, 0]], rotations: [[0, 0, 0], [0, 0, 0]],
  })), 2);
  cache.loads["Frames\\base\\0.bdt"] = packed;
  cache.managers.manager.field38 = 512 + size;
  delete cache.modifications;
  node.field150 = 2;
  node.field144.fill(0);
  node.fieldc.field184 = {
    field18: 0, field12904: 1, field12908: [{ field0: 0, field4: 10, field8: 0, fieldc: -5, field10: 1 }],
    field1b26c: 1, field1b270: [{ field0: 1, field4: 0, field8: 150 }],
  };
  resources.nodes.root.fieldc.field184 = 0;
  resources.nodes.downloaded.fieldc.field184 = 0;
  Object.assign(resources.memories["base-cache"].header, { fieldae: [8], fieldc66: packed.frameOffsets });
  resources.memories["root-cache"].header.fieldae = [8];
  resources.memories["download-cache"].header.fieldae = [2, 4];
  sample.operations.push({ op: "rawFrameOffset", from: 7, to: 8, ball: 0 }, { op: "rawFrameCacheResources" });
  return sample;
}

export function createTugRawAnatomySample(kind, stackCommands, species = kind === "pickup" ? "cat" : "dog") {
  if (species !== "cat" && species !== "dog") throw new Error("Raw anatomy sample requires cat or dog species.");
  const sample = createTugRawModificationSample(kind, stackCommands);
  // Native stack execution only consumes descriptor arities. Omit display metadata
  // in this larger fixture so all eight 67-ball frames fit the inspector budget.
  sample.stackCommands = sample.stackCommands.map(({ argument_count }) => ({ argument_count }));
  const resources = sample.runtimeInputs.resourceLifecycle, cache = sample.runtimeInputs.rawFrameCache;
  const previous = cache.loads["Frames\\base\\0.bdt"];
  const bytes = Uint8Array.from(atob(previous.encoded), value => value.charCodeAt(0));
  const frames = previous.frameOffsets.map((offset, index) => ({
    fieldc: decodeRawBallFrame(bytes, offset, previous.ballCount).fieldc,
    points: Array.from({ length: 67 }, (_, ball) => [
      (ball * 19 % 97) - 48 + index, (ball * 11 % 67) - 33, (ball * 31 % 113) - 56 + index * 2,
    ]),
    rotations: Array.from({ length: 67 }, () => [7, -13, 21]),
  }));
  const { size, load } = packRawFrameSample(frames, 67);
  cache.loads["Frames\\base\\0.bdt"] = load;
  cache.managers.manager.field38 = 512 + size;
  resources.memories["base-cache"].header.fieldc66 = load.frameOffsets;
  resources.nodes.base.field150 = 67;
  Object.assign(resources.nodes.base.fieldc.field184, {
    field18: species === "cat" ? 1 : 2,
    field118d8: 8, field118e4: 10, field118e8: -5, field118dc: 6,
    field118ec: 120, field118f0: 0, field118e0: 125, field118f4: 115, field118f8: 0,
    field74: Array.from({ length: 67 }, (_, ball) => ball % 3 === 0 ? 8 : 0),
  });
  return sample;
}

export function createTugBaseSizesSample(kind, stackCommands, species = kind === "pickup" ? "cat" : "dog") {
  const sample = createTugRawAnatomySample(kind, stackCommands, species);
  sample.useNativeBaseBallSizes = true;
  const resources = sample.runtimeInputs.resourceLifecycle, cache = sample.runtimeInputs.rawFrameCache;
  const previous = cache.loads["Frames\\base\\0.bdt"];
  const bytes = Uint8Array.from(atob(previous.encoded), value => value.charCodeAt(0));
  const frames = previous.frameOffsets.map(offset => ({
    ...decodeRawBallFrame(bytes, offset, previous.ballCount),
    sizeChanges: [{ ball: 0, delta: -3 }, { ball: 1, delta: 7 }, { ball: 0, delta: 2 }],
  }));
  const { size, load } = packRawFrameSample(frames, 67);
  cache.loads["Frames\\base\\0.bdt"] = load;
  cache.managers.manager.field38 = 512 + size;
  const directory = new Uint8Array(3174 + frames.length * 4), view = new DataView(directory.buffer);
  view.setUint16(0, 3174, true); view.setUint16(2, 14, true);
  view.setUint16(4, 15, true); view.setUint16(6, 67, true); view.setUint16(12, frames.length, true);
  for (let ball = 0; ball < 67; ball++) view.setUint16(38 + ball * 2, 40 + ball, true);
  view.setUint16(172, 1, true); view.setUint16(174, frames.length, true);
  load.frameOffsets.forEach((offset, index) => view.setUint32(3174 + index * 4, offset, true));
  sample.runtimeInputs.baseBallSizes = { directories: { base: { encoded: btoa(String.fromCharCode(...directory)) } } };
  resources.nodes.base.field184 = {};
  resources.nodes.base.fieldc.field184.field74 = Array.from({ length: 67 }, (_, ball) => ball % 3 === 0 ? 8 : ball % 3 === 1 ? 4 : 0);
  sample.operations = [
    { op: "loadRawFrameDirectory", node: "base" },
    { op: "acquireRawFrame", frame: 8 }, { op: "releaseRawFrame", frame: 8 },
    { op: "acquireRawFrame", frame: 8 }, { op: "releaseRawFrame", frame: 8 },
    { op: "rawFrameOffset", from: 7, to: 8, ball: 0 }, { op: "rawFrameCacheResources" },
  ];
  return sample;
}

export function createTugFrameSizingSample(kind, stackCommands) {
  const sample = createTugBaseSizesSample(kind, stackCommands);
  sample.useNativeFrameSizing = true;
  const node = sample.runtimeInputs.resourceLifecycle.nodes.base;
  node.field184 = {
    field323c: 1, field8a0: 0, field8a4: 1, field15108: 1,
    field15110: [{ field34: 0 }, { field34: 1 }],
    field1d270: Array(69).fill(0), field11904: Array(69).fill(0), field12104: Array(69).fill(0),
  };
  node.field184.field1d270[0] = 3; node.field184.field1d270[1] = -2;
  node.field184.field11904[0] = -15; node.field184.field12104[1] = 20;
  Object.assign(node.fieldc.field184, { field8: 67, fieldc: 2 });
  Object.assign(node, { field188: [...Array(67).fill(0), 4, 10], field10c0: 2,
    field9cc: [1, 0], field9214: 50, field9218: Array(69).fill(0) });
  sample.runtimeInputs.frameSizing = { base: {
    state: { field8: 64, fieldc: -32, field10: 128, field14: 256, field3c: 256,
      field40: 0, field44: 0, field48: 0, field4c: 0,
      fielda4: 0, fielda8: 0, fieldac: 0, fieldb0: 0, field68: -2, field6c: 3 },
    addedPoints: [[10, 20, 30], [40, 50, 60]], addedRotations: [[0, 0, 0], [0, 0, 0]],
  } };
  sample.operations = [sample.operations[0],
    { op: "sizeRawFrame", frame: 8, fatness: 25, force: false },
    { op: "sizeRawFrame", frame: 8, fatness: 25, force: false },
    { op: "sizeRawFrame", frame: 9, fatness: 75, force: false },
    { op: "rawFrameCacheResources" }];
  return sample;
}

export function createTugFramePoseSample(kind, stackCommands) {
  const sample = createTugFrameSizingSample(kind, stackCommands);
  sample.useNativeFramePose = true;
  const node = sample.runtimeInputs.resourceLifecycle.nodes.base;
  Object.assign(node, { field7b38: [[10, 20, 30], [4, -6, 8]], field9a18: 10, field9cc: [1, 1] });
  Object.assign(node.field184, {
    field74: Array.from({ length: 69 }, (_, ball) => ball === 0 || ball >= 67 ? 8 : 0),
    field87c: 1, field878: 0,
    field15110: [{ field0: 0, field34: 0 }, { field0: 67, field34: 1 }],
    field1b268: 1, field1b26c: 1, field1b270: [{ field0: 0, field4: 67, field8: 150 }],
  });
  const inputs = sample.runtimeInputs.frameSizing.base;
  Object.assign(inputs.state, { field1c: 0, field20: 0, field50: 0, field54: 16, field58: -8, field5c: 4, field40: 12 });
  delete inputs.addedPoints;
  delete inputs.addedRotations;
  inputs.addedCapacity = 2;
  // Native SetFatness does not read force on these two changed-fatness calls.
  delete sample.operations[1].force;
  delete sample.operations[3].force;
  return sample;
}

export function createTugCartesianSample(kind, stackCommands) {
  const sample = createTugFramePoseSample(kind, stackCommands);
  sample.useNativeCartesianPose = true;
  // These direct Cartesian operations never step the actor's Fudger inventory.
  delete sample.sprites.actor.fudgers;
  const node = sample.runtimeInputs.resourceLifecycle.nodes.base;
  Object.assign(node.field184, { field35cc: Array(69).fill(0), field89e: 0 });
  const state = sample.runtimeInputs.frameSizing.base.state;
  Object.assign(state, { field0: 8, field1c: 12, field20: -8, field4c: 4, fielde4: 1 });
  const words = Array(77).fill(0);
  for (const [field, value] of Object.entries(state)) words[parseInt(field.slice(5), 16) / 4] = value >>> 0;
  for (let index = 0; index < 10; index++) words[0xb4 / 4 + index] = 0xffffffff;
  const blend = [...words], diff = [...words], both = [...words], changed = [...words];
  blend[0x8c / 4] = 9; blend[0x90 / 4] = 128;
  diff[0xb4 / 4] = 8; diff[0xc8 / 4] = 9;
  both[0xb4 / 4] = 8; both[0xc8 / 4] = 9;
  both[0x8c / 4] = 9; both[0x90 / 4] = 128;
  changed[0x1c / 4] = 20;
  sample.runtimeInputs.cartesianPose = { base: {
    states: { base: words, blend, diff, both, changed },
    slotRetained: [2, 3, 4, 5], retained: Object.fromEntries(
      [1, 2, 3, 4, 5].map(pointer => [pointer, { field18: 100 + pointer }])),
    next: -1, fatness: 25, force: false,
  } };
  sample.operations = [sample.operations[0],
    ...["base", "base", "blend", "diff", "both", "changed", "base"].map(state =>
      ({ op: "cartesianFrame", node: "base", state })),
    { op: "rawFrameCacheResources" }];
  return sample;
}

export function createTugCartesianLifecycleSample(kind, stackCommands) {
  const sample = createTugCartesianSample(kind, stackCommands);
  sample.useNativeCartesianLifecycle = true;
  const inputs = sample.runtimeInputs.cartesianPose.base;
  inputs.lifecycle = {
    resources: { toy: { displacement: 0 }, partner: { displacement: 16 } },
    retained: {
      1: { capacity: 2, records: ["toy", "partner"], resource: "toy" },
      2: { capacity: 0, records: [], resource: null },
      3: { capacity: 0, records: [], resource: null },
      4: { capacity: 0, records: [], resource: null },
      5: { capacity: 0, records: [], resource: null },
      6: { capacity: 1, records: ["partner"], resource: "partner" },
    },
  };
  inputs.states.relinked = [...inputs.states.base];
  inputs.states.relinked[0xe4 / 4] = 6;
  inputs.states.relinked[0x1c / 4] = 24;
  sample.operations.splice(-1, 0, { op: "cartesianFrame", node: "base", state: "relinked" },
    { op: "invalidateCartesianCache", node: "base" },
    { op: "cartesianFrame", node: "base", state: "base" },
    { op: "cartesianFrame", node: "base", state: "base" });
  return sample;
}

export function createTugBallzInitializationSample(kind, stackCommands) {
  const sample = createTugCartesianLifecycleSample(kind, stackCommands);
  sample.useNativeBallzInitialization = true;
  const config = sample.runtimeInputs.cartesianPose.base;
  config.frameAllocationFill = 0x7f;
  config.fatness = 50;
  config.textureLoads = [true];
  const node = sample.runtimeInputs.resourceLifecycle.nodes.base;
  Object.assign(node, { field988: Array(16).fill(0), field9a20: Array(512).fill(0),
    field10c4: -1, field10c8: -1 });
  Object.assign(node.field184, { fieldc: 2, field1510c: 16 });
  node.field184.field15110.forEach((row, index) => Object.assign(row, {
    field4: [...node.field7b38[index]], field24: node.field188[67 + index], field2c: 0, field34: -1,
  }));
  node.field7b38 = [[999, 999, 999], [999, 999, 999]];
  node.field9cc = [-7, -7];
  node.field188[67] = -300; node.field188[68] = -300;
  node.field9218.fill(777);
  sample.operations.splice(-1, 0, { op: "clothesAddBallzChanged", node: "base" },
    { op: "cartesianFrame", node: "base", state: "base" },
    { op: "cartesianFrame", node: "base", state: "base" });
  return sample;
}

export function createTugActorCacheSample(kind, stackCommands) {
  const sample = createTugBallzInitializationSample(kind, stackCommands);
  sample.useNativeActorCache = true;
  sample.runtimeInputs.cartesianPose.base.scratchAllocationFill = 0x5a;
  return sample;
}

export function createTugLiveCartesianSample(kind, stackCommands) {
  const sample = createTugCartesianLifecycleSample(kind, stackCommands);
  sample.useNativeExecutionCartesianPose = true;
  const config = sample.runtimeInputs.cartesianPose.base, execution = sample.sprites.actor.execution;
  // Explicit fixture words (including scales), not production state defaults.
  for (const [base, words] of [[0x3084, config.states.base], [0x31b8, config.states.changed]]) {
    words.forEach((value, index) => {
      execution[`field${(base + index * 4).toString(16)}`] = index === 57 ? null : value | 0;
    });
  }
  config.executionRetained = { current: 1, next: 6 };
  delete config.states;
  delete sample.runtimeInputs.frameLifecycle.poses;
  sample.operations = [sample.operations[0],
    { op: "cartesianFrame", node: "base", executionState: "current" },
    { op: "cartesianFrame", node: "base", executionState: "next" },
    { op: "cartesianFrame", node: "base", executionState: "next" },
    { op: "invalidateBallState" },
    { op: "cartesianFrame", node: "base", executionState: "next" },
    { op: "advanceReference", increment: false },
    { op: "cartesianFrame", node: "base", executionState: "current" },
    { op: "rawFrameCacheResources" }];
  return sample;
}

export function probeTugExecution(input) {
  if (input?.useNativeExecutionCartesianPose !== undefined && typeof input.useNativeExecutionCartesianPose !== "boolean") {
    throw new Error("useNativeExecutionCartesianPose must be a boolean.");
  }
  if (input?.useNativeExecutionCartesianPose && input.useNativeCartesianLifecycle !== true) {
    throw new Error("Native execution Cartesian pose requires useNativeCartesianLifecycle: true.");
  }
  if (input?.useNativeActorCache !== undefined && typeof input.useNativeActorCache !== "boolean") {
    throw new Error("useNativeActorCache must be a boolean.");
  }
  if (input?.useNativeActorCache && input.useNativeBallzInitialization !== true) {
    throw new Error("Native actor cache allocation requires useNativeBallzInitialization: true.");
  }
  if (input?.useNativeBallzInitialization !== undefined && typeof input.useNativeBallzInitialization !== "boolean") {
    throw new Error("useNativeBallzInitialization must be a boolean.");
  }
  if (input?.useNativeBallzInitialization && input.useNativeCartesianLifecycle !== true) {
    throw new Error("Native Ballz initialization requires useNativeCartesianLifecycle: true.");
  }
  if (input?.useNativeCartesianLifecycle !== undefined && typeof input.useNativeCartesianLifecycle !== "boolean") {
    throw new Error("useNativeCartesianLifecycle must be a boolean.");
  }
  if (input?.useNativeCartesianLifecycle && input.useNativeCartesianPose !== true) {
    throw new Error("Native Cartesian lifecycle requires useNativeCartesianPose: true.");
  }
  if (input?.useNativeCartesianPose !== undefined && typeof input.useNativeCartesianPose !== "boolean") {
    throw new Error("useNativeCartesianPose must be a boolean.");
  }
  if (input?.useNativeCartesianPose && input.useNativeFramePose !== true) {
    throw new Error("Native Cartesian pose requires useNativeFramePose: true.");
  }
  if (input?.useNativeFramePose !== undefined && typeof input.useNativeFramePose !== "boolean") {
    throw new Error("useNativeFramePose must be a boolean.");
  }
  if (input?.useNativeFramePose && input.useNativeFrameSizing !== true) {
    throw new Error("Native frame pose requires useNativeFrameSizing: true.");
  }
  if (input?.useNativeFrameSizing !== undefined && typeof input.useNativeFrameSizing !== "boolean") {
    throw new Error("useNativeFrameSizing must be a boolean.");
  }
  if (input?.useNativeFrameSizing && input.useNativeBaseBallSizes !== true) {
    throw new Error("Native frame sizing requires useNativeBaseBallSizes: true.");
  }
  if (input?.useNativeBaseBallSizes !== undefined && typeof input.useNativeBaseBallSizes !== "boolean") {
    throw new Error("useNativeBaseBallSizes must be a boolean.");
  }
  if (input?.useNativeBaseBallSizes && input.useNativeRawFrameCache !== true) {
    throw new Error("Native base ball sizes require useNativeRawFrameCache: true.");
  }
  if (input?.useNativeRawFrameModification !== undefined && typeof input.useNativeRawFrameModification !== "boolean") {
    throw new Error("useNativeRawFrameModification must be a boolean.");
  }
  if (input?.useNativeRawFrameModification && input.useNativeRawFrameCache !== true) {
    throw new Error("Native raw-frame modification requires useNativeRawFrameCache: true.");
  }
  if (input?.useNativeRawFrameCache !== undefined && typeof input.useNativeRawFrameCache !== "boolean") {
    throw new Error("useNativeRawFrameCache must be a boolean.");
  }
  if (input?.useNativeRawFrameCache && input.useNativeResourceLifecycle !== true) {
    throw new Error("Native raw-frame cache requires useNativeResourceLifecycle: true.");
  }
  if (input?.useNativeResourceLifecycle !== undefined && typeof input.useNativeResourceLifecycle !== "boolean") {
    throw new Error("useNativeResourceLifecycle must be a boolean.");
  }
  if (input?.useNativeResourceLifecycle && input.useNativePrimaryActions !== true) {
    throw new Error("Native resource lifecycle requires useNativePrimaryActions: true.");
  }
  if (input?.useNativeSoundPlayback !== undefined && typeof input.useNativeSoundPlayback !== "boolean") {
    throw new Error("useNativeSoundPlayback must be a boolean.");
  }
  if (input?.useNativeSoundPlayback && input.useNativeLayeredPlayback !== true) {
    throw new Error("Native sound playback requires useNativeLayeredPlayback: true.");
  }
  if (input?.useNativeSpatialPlayback !== undefined && typeof input.useNativeSpatialPlayback !== "boolean") {
    throw new Error("useNativeSpatialPlayback must be a boolean.");
  }
  if (input?.useNativeSpatialPlayback && input.useNativeGazeDialog !== true) {
    throw new Error("Native spatial playback requires useNativeGazeDialog: true.");
  }
  if (input?.useNativeGazeDialog !== undefined && typeof input.useNativeGazeDialog !== "boolean") {
    throw new Error("useNativeGazeDialog must be a boolean.");
  }
  if (input?.useNativeGazeDialog && input.useNativePrimaryActions !== true) {
    throw new Error("Native gaze/dialog requires useNativePrimaryActions: true.");
  }
  if (input?.useNativePrimaryActions !== undefined && typeof input.useNativePrimaryActions !== "boolean") {
    throw new Error("useNativePrimaryActions must be a boolean.");
  }
  if (input?.useNativePrimaryActions && input.useNativeActionScheduling !== true) {
    throw new Error("Native primary actions require useNativeActionScheduling: true.");
  }
  if (input?.useNativeActionScheduling !== undefined && typeof input.useNativeActionScheduling !== "boolean") {
    throw new Error("useNativeActionScheduling must be a boolean.");
  }
  if (input?.useNativeActionScheduling && input.useNativeLayeredPlayback !== true) {
    throw new Error("Native action scheduling requires useNativeLayeredPlayback: true.");
  }
  if (input?.useNativeLayeredPlayback !== undefined && typeof input.useNativeLayeredPlayback !== "boolean") {
    throw new Error("useNativeLayeredPlayback must be a boolean.");
  }
  if (input?.useNativeLayeredPlayback && input.useNativeFrameLifecycle !== true) {
    throw new Error("Native layered playback requires useNativeFrameLifecycle: true.");
  }
  if (input?.useNativeFrameLifecycle !== undefined && typeof input.useNativeFrameLifecycle !== "boolean") {
    throw new Error("useNativeFrameLifecycle must be a boolean.");
  }
  if (input?.useNativeFrameLifecycle && input.useNativePlayback !== true) {
    throw new Error("Native frame lifecycle requires useNativePlayback: true.");
  }
  if (input?.useNativePlayback !== undefined && typeof input.useNativePlayback !== "boolean") {
    throw new Error("useNativePlayback must be a boolean.");
  }
  if (input?.useNativePlayback && input.useNativeStackMachinery !== true) {
    throw new Error("Native playback requires useNativeStackMachinery: true.");
  }
  if (input?.useNativeStackMachinery !== undefined && typeof input.useNativeStackMachinery !== "boolean") {
    throw new Error("useNativeStackMachinery must be a boolean.");
  }
  if (input?.useNativeStackMachinery && input.useNativeActionRuntime !== true) {
    throw new Error("Native stack machinery requires useNativeActionRuntime: true.");
  }
  if (input?.useNativeActionRuntime !== undefined && typeof input.useNativeActionRuntime !== "boolean") {
    throw new Error("useNativeActionRuntime must be a boolean.");
  }
  if (input?.useNativeActionRuntime && input.useNativeActionSetup !== true) {
    throw new Error("Native action runtime requires useNativeActionSetup: true.");
  }
  if (input?.useNativeActionSetup !== undefined && typeof input.useNativeActionSetup !== "boolean") {
    throw new Error("useNativeActionSetup must be a boolean.");
  }
  if (input?.useNativeAcquisitionPlans !== undefined && typeof input.useNativeAcquisitionPlans !== "boolean") {
    throw new Error("useNativeAcquisitionPlans must be a boolean.");
  }
  if (input?.useNativeRewardLearning !== undefined && typeof input.useNativeRewardLearning !== "boolean") {
    throw new Error("useNativeRewardLearning must be a boolean.");
  }
  if (!input?.sprites || !input.goal?.plan || !Array.isArray(input.randomSequence) ||
      !Array.isArray(input.operations) || input.operations.length > 256) {
    throw new Error("Execution probe requires sprites, goal.plan, randomSequence and at most 256 operations.");
  }
  const snapshot = structuredClone(input);
  const sprite = key => {
    if (key === null) return null;
    if (typeof key !== "string" || !Object.hasOwn(snapshot.sprites, key)) throw new Error("Unknown execution sprite reference.");
    const value = snapshot.sprites[key]; resolveSpriteTarget(value); return value;
  };
  const references = keys => {
    if (!Array.isArray(keys) || keys.length > 65536) throw new Error("Execution scene requires at most 65536 references.");
    return keys.map(sprite);
  };
  const actor = sprite("actor"), goal = snapshot.goal, plan = goal.plan;
  let executionLifecycle = null;
  const executionSnapshot = (memory = actor.execution) => {
    if (!executionLifecycle || memory !== actor.execution) return structuredClone(memory);
    const projected = { ...memory };
    for (const base of [0x3084, 0x31b8]) {
      const key = `field${(base + 0xe4).toString(16)}`;
      projected[key] = { retainedToken: executionLifecycle.getExecutionRetainedToken(memory, base, memory[key]) };
    }
    return structuredClone(projected);
  };
  for (const token of [goal, plan]) for (const name of ["primary", "secondary"]) token[name] = sprite(token[name]);
  const world = {
    getCursor: () => sprite("cursor"), getGrabbing: value => sprite(value.scene?.grabbing),
    getAreaChildren: () => references(snapshot.foodScene?.children),
    getControlSprite: value => sprite(value.scene?.controlSprite), isPet: value => value?.kind === "pet",
    getShouldIBeDeleted: value => {
      const flag = value.scene?.deleteFlag;
      if (!Number.isInteger(flag) || flag < 0 || flag > 255) throw new Error("Execution scene requires byte deleteFlag.");
      return flag !== 0;
    },
    getHostAsSprite: value => sprite(value.scene?.hostSprite), getRooted: value => value.scene?.rooted,
    getCase: () => sprite(snapshot.foodScene?.case), getArea: () => snapshot.foodScene?.area,
    getHostAsArea: value => value.scene?.hostArea, getCaseState: value => value.scene?.caseState,
    predicate1c: value => value.willingness?.predicate1c, getTargetShelfState: value => value.scene?.shelfState,
    getAdjective: (value, index) => value.adjectives?.[index], getField3c6c: value => value.scene?.field3c6c,
    getBiorhythm: (value, index) => value.willingness?.biorhythms?.[index],
    getField353c: value => value.scene?.field353c, getGrabable: value => value.scene?.grabable,
    predicate264: value => value.scene?.predicate264,
    getLocation: value => value.scene?.point, getDrawRect: value => value.scene?.drawRect,
    getShell: () => snapshot.relationshipShell, getShelfFallback: () => sprite(snapshot.foodScene?.fallback),
  };
  const spatial = createSpriteSpatialReaders(actor, world), context = createNativeSpriteContext(actor, world);
  Object.assign(world, {
    isShelfHere: spatial.isShelfHere, isShelfMinimized: spatial.isShelfMinimized,
    getSpriteHoldingSprite: context.getSpriteHoldingSprite,
    isSpriteInContainer: context.isSpriteInContainer, isSpriteInStrongContainer: context.isSpriteInStrongContainer,
    isSpriteBeingHeldByCursor: value => value !== null &&
      (world.getGrabbing(value) === world.getCursor() || value === world.getCursor()),
    isLocomotionTargetReached: () => snapshot.observations?.locomotionTargetReached,
    getToyDistFromPetMouth: () => snapshot.observations?.mouthDistance,
    getAffinityType: (_actor, value) => lookupSpriteAffinity(snapshot.personality?.associations?.affinities, value.guidHex).type,
    getSpriteDrawRect: (_reader, value) => snapshot.useNativeAcquisitionPlans
      ? spatial.getSpriteDrawRect(value) : value.scene?.drawRect,
    getShellField2b4: () => snapshot.observations?.shellField2b4,
    getSpriteRotation: () => snapshot.observations?.rotation,
    getActiveGoal: () => goal, getEmptySprite: () => sprite("empty"),
    mapPlan: id => id, planCount: 107,
    getRegisteredPlan: id => {
      if (id === 106) return (_actor, token) => driver.executeTugPlan(token);
      if (snapshot.useNativeAcquisitionPlans && id === 64) return (_actor, token) => driver.executePickUpPlan(token);
      if (snapshot.useNativeAcquisitionPlans && id === 96) return (_actor, token) => driver.executeSwatPlan(token);
      throw new Error(`Native plan ${id} is outside this tug execution probe.`);
    },
    getLedge: value => {
      const key = value.scene?.ledge;
      if (key === null) return null;
      if (typeof key !== "string" || !snapshot.ledges || !Object.hasOwn(snapshot.ledges, key)) {
        throw new Error("Unknown acquisition ledge reference.");
      }
      return snapshot.ledges[key];
    },
    getLedgeEnabled: ledge => {
      if (!Number.isInteger(ledge.flag28) || ledge.flag28 < 0 || ledge.flag28 > 255) throw new Error("Ledge requires byte flag28.");
      return ledge.flag28 !== 0;
    },
    getPetBiorhythm: context.getPetBiorhythm,
    amIAttachedToSprite: (_actor, value) => value.scene?.attachedToActor,
    mapFromUBall: (_actor, ball) => snapshot.acquisition?.mappedBalls?.[ball],
    areWeAsleep: () => snapshot.acquisition?.asleep,
    predicate398: () => snapshot.acquisition?.predicate398, predicate39c: () => snapshot.acquisition?.predicate39c,
    isSpriteJuxtaposedWithShelf: value => value.scene?.juxtaposedWithShelf,
    getSpriteSpeed: value => value.scene?.speed, predicate0c: value => value.scene?.predicate0c,
    isDogLieDownNeutral: () => snapshot.acquisition?.dogLieDownNeutral,
    getDistanceToSprite: value => value.scene?.distance,
    mapTraitToRange: () => snapshot.acquisition?.patienceRange,
    getSpriteLocation: spatial.getSpriteLocation, getFloorHeight: () => snapshot.acquisition?.floorHeight,
    getDockingSprite: () => sprite(snapshot.acquisition?.dockingSprite),
    getSwatCone: (_actor, shelf) => shelf ? snapshot.acquisition?.shelfSwatCone : snapshot.acquisition?.swatCone,
    isSpriteInShelf: spatial.isSpriteInShelf,
    isMouse: value => {
      const result = value.scene?.isMouse;
      if (typeof result !== "boolean") throw new Error("Acquisition requires boolean scene.isMouse.");
      return result;
    },
  });
  const requests = [], randomSamples = [], frames = [];
  const nextRandom = () => {
    if (randomSamples.length >= snapshot.randomSequence.length) throw new Error("Execution randomSequence exhausted.");
    const raw = randomSample(() => snapshot.randomSequence[randomSamples.length]);
    randomSamples.push(raw); return raw;
  };
  const label = value => Object.entries(snapshot.sprites).find(([, entry]) => entry === value)?.[0] ?? value;
  for (const name of ["resetLocomoteVariables", "locomoteToSprite", "waitAndWatchSprite", "eyesMean",
    "userTugSprite", "handleRewarded", "bounceToRotation", "lookAtSprite", "pushEvent",
    "cleanUpAfterPreviousGoal", "updateGoals", "printOutGoals", "detachSprites", "resetPickUpVariables",
    "pickUpSprite", "resetDockingVariables", "blendDockToSprite", "bounceDockToSprite", "pounceOnSprite",
    "playUAction", "resetStack", "newState", "setDockingSpriteLocation", "setLedgeTarget", "leanOnLedge", "swatSprite"]) {
    world[name] = (...args) => requests.push({ name, args: args.map(label) });
  }
  let actionSetup = null, nativeWorld = null;
  if (snapshot.useNativeActionSetup) {
    const evaluations = [];
    const reference = offset => {
      const key = offset.toString(16);
      if (!snapshot.actionReferences || !Object.hasOwn(snapshot.actionReferences, key)) {
        throw new Error(`Action setup requires explicit reference ${key}.`);
      }
      const value = snapshot.actionReferences[key];
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error(`Action setup reference ${key} must be a record.`);
      }
      return value;
    };
    nativeWorld = {
      readActionValue: world.mapFromUBall,
      getSmartReferenceTarget: (_actor, offset) => sprite(reference(offset).target),
      isSmartReferenceLinked: (_actor, offset) => reference(offset).linked,
      unlinkSmartReference: (_actor, offset) => {
        reference(offset).linked = false;
        requests.push({ name: "unlinkSmartReference", args: ["actor", offset], projected: true });
      },
      setSmartReferenceTarget: (_actor, offset, target) => {
        reference(offset).target = label(target);
        requests.push({ name: "setSmartReferenceTarget", args: ["actor", offset, label(target)], projected: true });
      },
      attachSmartReference: (_actor, offset, target) => {
        reference(offset).linked = true;
        requests.push({ name: "attachSmartReference", args: ["actor", offset, label(target)], projected: true });
      },
      setAction: (_actor, action, flags) => {
        world.resetStack(_actor, action, flags);
      },
      newState: (_actor, state) => {
        world.newState(_actor, state);
      },
    };
    const actions = {
      ...createNativeActionResets(actor, nativeWorld),
      ...createNativeDockingActions(actor, nativeWorld),
      ...createNativePickupAction(actor, nativeWorld),
      ...createNativePlayActions(actor, nativeWorld),
      ...createNativeLocomotionAction(actor, nativeWorld),
    };
    for (const [name, execute] of Object.entries(actions)) world[name] = (_actor, ...args) => {
      requests.push({ name, args: ["actor", ...args.map(label)], projected: true });
      execute(...args);
      evaluations.push({ name, args: args.map(label), fields: executionSnapshot(),
        references: structuredClone(snapshot.actionReferences) });
    };
    actionSetup = { evaluations, references: snapshot.actionReferences };
  }
  let actionRuntime = null, stackMachinery = null, nativeQueue = null, rawCacheAccess = null;
  if (snapshot.useNativeActionRuntime) {
    const evaluations = [], readings = [];
    const stackWorld = {};
    let fudgerSetup = null;
    const projectMachinery = (name, execute) => (...args) => {
      const recordedArgs = args.map(value => value === actor ? "actor" : structuredClone(value));
      requests.push({ name, args: recordedArgs, projected: true });
      const result = execute(...args);
      stackMachinery.evaluations.push({ name, args: recordedArgs, result,
        stackReset: structuredClone(actor.stackReset), fudgers: structuredClone(actor.fudgers) });
      return result;
    };
    for (const name of ["resetStackFudger", "compressStack", "queueStackWords", "getStackResetGlobals"]) {
      stackWorld[name] = (...args) => {
        requests.push({ name, args: args.map(value => value === actor ? "actor" : structuredClone(value)) });
      };
    }
    if (snapshot.useNativeStackMachinery) {
      stackMachinery = { evaluations: [], stackReset: actor.stackReset, fudgers: actor.fudgers };
      fudgerSetup = createNativeFudgerSetup(actor, {});
      stackWorld.resetStackFudger = projectMachinery("resetStackFudger",
        (_actor, offset) => fudgerSetup.resetStackFudger(offset));
      const resolveRand = createNativeStackRand(nextRandom);
      const operands = createNativeStackOperands({ stackCommands: snapshot.stackCommands });
      nativeQueue = createNativeScriptQueue(actor, {
        ...(snapshot.useNativeActionScheduling ? { getStackQueueResources: () => actor.execution.field3080 } : {}),
        getStackRawFrame: (_actor, resources, frame) => rawCacheAccess
          ? rawCacheAccess.acquire(frame, resources) : snapshot.runtimeInputs?.rawFrames?.[frame],
        releaseStackRawFrame: (_actor, resources, frame) => {
          if (rawCacheAccess) rawCacheAccess.release(frame, resources);
          requests.push({ name: "releaseStackRawFrame", args: ["actor", frame] });
        },
      });
      stackWorld.resolveStackRand = projectMachinery("resolveStackRand", (_actor, stack) => resolveRand(stack));
      stackWorld.getStackVerbOperandCount = projectMachinery("getStackVerbOperandCount",
        (_actor, opcode) => operands.getStackVerbOperandCount(opcode));
      stackWorld.skipStackOperands = projectMachinery("skipStackOperands",
        (_actor, stack, count) => operands.skipStackOperands(stack, count));
      stackWorld.compressStack = projectMachinery("compressStack", (_actor, stack) => compressNativeStack(stack));
      stackWorld.queueStackWords = projectMachinery("queueStackWords", (_actor, words) => nativeQueue.queueStackWords(words));
    }
    const stackReset = createNativeStackReset(actor, stackWorld);
    world.resetStack = (_actor, type, flags) => {
      requests.push({ name: "resetStack", args: ["actor", type, flags], projected: true });
      stackReset.resetStack(type, flags);
      evaluations.push({ name: "resetStack", args: [type, flags], fields: executionSnapshot(),
        stackReset: structuredClone(actor.stackReset),
        ...(stackMachinery ? { fudgers: structuredClone(actor.fudgers) } : {}) });
    };
    stackWorld.resetStack = world.resetStack;
    const stateWorld = {
      ...nativeWorld,
      dispatchPetState: (_actor, machine, enter, exit) => {
        requests.push({ name: "dispatchPetState", args: ["actor", structuredClone(machine), enter, exit] });
      },
      unlockStateMemory: (_actor, handle) => {
        requests.push({ name: "unlockStateMemory", args: ["actor", handle] });
      },
      nextMilliseconds: () => snapshot.runtimeInputs?.milliseconds,
      setupStateAlignment: (_actor, offset, value) => {
        requests.push({ name: "setupStateAlignment", args: ["actor", offset, value] });
      },
      startStateAlignment: (_actor, offset, value) => {
        requests.push({ name: "startStateAlignment", args: ["actor", offset, value] });
      },
    };
    if (fudgerSetup) {
      stateWorld.setupStateAlignment = projectMachinery("setupStateAlignment",
        (_actor, offset, value) => fudgerSetup.setupStateAlignment(offset, value));
      stateWorld.startStateAlignment = projectMachinery("startStateAlignment",
        (_actor, offset, value) => fudgerSetup.startStateAlignment(offset, value));
    }
    const petState = createNativePetState(actor, stateWorld);
    stateWorld.petStateMachineNewState = (_actor, state) => petState.baseNewState(state);
    world.newState = (_actor, state) => {
      requests.push({ name: "newState", args: ["actor", state], projected: true });
      petState.newState(state);
      evaluations.push({ name: "newState", args: [state], fields: executionSnapshot(),
        stateMachine: structuredClone(actor.stateMachine),
        ...(stackMachinery ? { fudgers: structuredClone(actor.fudgers) } : {}) });
    };
    const kinematics = createNativeSpriteKinematics(actor, {
      getSpriteLocation: (_actor, value) => spatial.getSpriteLocation(value),
      isSpriteBeingHeldByCursor: (_actor, value) => world.isSpriteBeingHeldByCursor(value),
      getCursorPosition: () => snapshot.runtimeInputs?.cursorPosition,
      getPreviousCursorPosition: () => snapshot.runtimeInputs?.previousCursorPosition,
      getSpriteVelocity: (_actor, value) => ({ field3bd0: value?.scene?.field3bd0 }),
    });
    for (const name of ["getDistanceToSprite", "getSpriteSpeed"]) world[name] = value => {
      const result = kinematics[name](value);
      readings.push({ name, args: [label(value)], result });
      return result;
    };
    const mouth = createNativeToyMouthDistance({
      getToyMouthBall: value => value.scene?.field3c68,
      getDrawRect: value => value.scene?.drawRect,
      getCartesianPose: value => value.scene?.cartesianPose,
      getSnapToUBall: value => value.scene?.snapToUBall,
      convertUBallToBall: (value, selector) => value.scene?.uballToBall?.[selector],
    });
    world.getToyDistFromPetMouth = (toy, pet) => {
      const result = mouth.getToyDistFromPetMouth(toy, pet);
      readings.push({ name: "getToyDistFromPetMouth", args: [label(toy), label(pet)], result });
      return result;
    };
    const reached = createNativeLocomotionReached(actor, {
      getSpriteLocation: (_actor, value) => spatial.getSpriteLocation(value),
      getSpriteDrawRect: (_actor, value) => spatial.getSpriteDrawRect(value),
      isSpriteInShelf: (_actor, value) => spatial.isSpriteInShelf(value),
      isSpriteAboveHorizon: (_actor, value) => value?.scene?.aboveHorizon,
      getSpriteRotation: (_actor, value) => value?.scene?.rotation,
      getSmartReferenceTarget: nativeWorld.getSmartReferenceTarget,
      ptToPtAngle: () => snapshot.runtimeInputs?.pointAngle,
    });
    world.isLocomotionTargetReached = (_actor, target) => {
      const result = reached.isLocomotionTargetReached(target);
      readings.push({ name: "isLocomotionTargetReached", args: [label(target)], result });
      return result ? 1 : 0;
    };
    actionRuntime = { evaluations, readings, stateMachine: actor.stateMachine, stackReset: actor.stackReset };
  }
  const playback = snapshot.useNativePlayback ? { evaluations: [], readings: [] } : null;
  let frameLifecycle = null, layeredPlayback = null, actionScheduling = null, primaryActions = null, gazeDialog = null,
    spatialPlayback = null, soundPlayback = null, resourceLifecycle = null, rawFrameCache = null, rawFrameModification = null,
    baseBallSizes = null, frameSizing = null;
  const playbackOperations = {};
  if (playback) {
    const activeStack = () => {
      const data = actor.stackReset;
      if (!data || !Object.hasOwn(data.stacks ?? {}, data.activeStack)) {
        throw new Error("Native playback requires an allocated active stack.");
      }
      return data.stacks[data.activeStack];
    };
    const controls = createNativeFudgerControls(actor, {});
    const stepper = createNativeFudgerStep(actor, {});
    const stepFudger = (_actor, offset, input) => {
      const result = stepper.internalUpdate(offset, input);
      playback.readings.push({ name: "internalUpdateFudger", offset, input, result });
      return result;
    };
    const pass = createNativeFudgerPass(actor, {
      internalUpdateFudger: stepFudger,
      morphAddedBallz: (_actor, _ballz, group, value, flag) => {
        requests.push({ name: "morphAddedBallz", args: ["actor", group, value, flag] });
      },
    });
    const supplied = name => snapshot.runtimeInputs?.stackPlayback?.[name];
    const resolveRand = createNativeStackRand(nextRandom);
    let notifyNativeDialog, resolveNativeSprite;
    const commandWorld = {
      resolveStackRand: (_actor, stack) => resolveRand(stack),
      updateRequestedFudgerList: (_actor, type) => {
        const observed = supplied("requestedFudgerLists")?.[type];
        if (!Array.isArray(observed) || observed.length !== 59) {
          throw new Error("Native playback requires an observed 59-entry requested Fudger list.");
        }
        actor.stackReset.requestedFudgers = [...observed];
        requests.push({ name: "updateRequestedFudgerList", args: ["actor", type], observation: true });
      },
      getStackPlaybackOtherPet: receiver => snapshot.useNativeSpatialPlayback
        ? sprite(resolveNativeSprite(receiver, 3)) : sprite(supplied("otherPet")),
      notifyStackPlaybackOtherPet: (_actor, other) => {
        if (snapshot.useNativeGazeDialog) return notifyNativeDialog(actor, other);
        requests.push({ name: "notifyStackPlaybackOtherPet", args: ["actor", label(other)] });
      },
      checkStackPlaybackAlignment: () => supplied("alignment"),
      getStackPlaybackGlueBall: () => supplied("glueBall"),
      restoreStackPlayback: () => { throw new Error("Native playback does not implement nested stack restoration."); },
    };
    for (const name of ["moveStackPlaybackRect", "moveStackPlaybackRectBall", "saveStackPlaybackReference"]) {
      commandWorld[name] = (...args) => {
        requests.push({ name, args: args.map(value => value === actor ? "actor" : structuredClone(value)) });
      };
    }
    const commandStep = createNativeStackCommandStep(actor, commandWorld);
    if (snapshot.useNativeFrameLifecycle) {
      const inputs = snapshot.runtimeInputs?.frameLifecycle;
      frameLifecycle = { evaluations: [], drawRect: structuredClone(inputs?.drawRect),
        holdPoint: structuredClone(inputs?.holdPoint) };
      const projected = (name, work) => (...args) => {
        const recorded = args.map(value => value === actor ? "actor" : structuredClone(value));
        requests.push({ name, args: recorded, projected: true });
        const result = work(...args);
        frameLifecycle.evaluations.push({ name, args: recorded, result });
        return result;
      };
      const context = createNativePlaybackContext(actor, {});
      const referenceWorld = {};
      const reference = createNativeFrameReference(actor, referenceWorld);
      let frameData = null, resourceGeometryRoot = null;
      const geometryWorld = {
        getFrameGeometryDrawRect: () => frameLifecycle.drawRect,
        getFrameGeometryResources: () => actor.execution.field3080,
        getFrameGeometryBallCount: () => actor.execution.field3080?.fieldc?.field184?.field8,
        getFrameGeometryDefaultGlueBall: () => actor.execution.field3080?.fieldc?.field184?.field322c,
        getFrameGeometryData: () => {
          if (resourceGeometryRoot) return resourceGeometryRoot();
          if (frameData) return frameData[0];
          if (!Array.isArray(inputs?.frameData) || inputs.frameData.length === 0 || inputs.frameData.length > 256) {
            throw new Error("Native frame lifecycle requires 1..256 frame-data observations.");
          }
          frameData = structuredClone(inputs.frameData);
          frameLifecycle.frameData = frameData.map(node => ({ ...node }));
          frameData.forEach((node, index) => { node.field4 = frameData[(index + 1) % frameData.length]; });
          return frameData[0];
        },
        getFrameGeometryPose: (_actor, _resources, base) => {
          const pose = inputs?.poses?.[`0x${base.toString(16)}`];
          if (!pose?.rect || !["left", "top", "right", "bottom"].every(key => isSignedInteger(pose.rect[key]))) {
            throw new Error("Native frame lifecycle requires an explicit signed Cartesian cache rectangle.");
          }
          ["left", "top", "right", "bottom"].forEach((key, index) => {
            actor.execution[`field${(base + 0x104 + index * 4).toString(16)}`] = pose.rect[key];
          });
          return pose;
        },
        loadFrameGeometryRawFrame: (_actor, node, frame) => {
          if (rawCacheAccess) return rawCacheAccess.acquire(frame);
          const heading = inputs?.rawHeadings?.[frame];
          if (!isSignedInteger(heading)) throw new Error("Native frame lifecycle requires a raw heading observation.");
          node.field144[frame - node.field158] = heading;
          requests.push({ name: "loadFrameGeometryRawFrame", args: ["actor", frame], observation: true });
          return { frame };
        },
        releaseFrameGeometryRawFrame: (_actor, _node, frame) => {
          if (rawCacheAccess) return rawCacheAccess.release(frame);
          requests.push({ name: "releaseFrameGeometryRawFrame", args: ["actor", frame] });
        },
      };
      if (snapshot.useNativeResourceLifecycle) {
        const resourceInputs = snapshot.runtimeInputs?.resourceLifecycle;
        if (!resourceInputs?.nodes || typeof resourceInputs.nodes !== "object" ||
            Array.isArray(resourceInputs.nodes) || Object.keys(resourceInputs.nodes).length > 256 ||
            !resourceInputs.memories || typeof resourceInputs.memories !== "object" || Array.isArray(resourceInputs.memories)) {
          throw new Error("Native resource lifecycle requires a bounded node registry and memory observations.");
        }
        resourceLifecycle = { evaluations: [], storageLifetimes: [], dataLifetimes: [],
          nodes: resourceInputs.nodes, memories: resourceInputs.memories, errorState: resourceInputs.errorState };
        const fail = message => { throw new Error(`Native resource lifecycle ${message}.`); };
        const deletedNodes = new Set(), freedStorage = new Set(), liveStorage = new Set();
        const liveMemories = new Set(Object.keys(resourceInputs.memories)), liveCaches = new Set(), liveAllocations = new Set();
        for (const memory of Object.values(resourceInputs.memories)) {
          for (const pointer of memory?.header?.field496 ?? []) if (pointer !== null && pointer !== 0) liveCaches.add(pointer);
        }
        for (const node of Object.values(resourceInputs.nodes)) {
          if (!node || typeof node !== "object" || Array.isArray(node)) fail("requires frame-data records");
          for (const key of ["field144", "field138"]) {
            if (node[key] !== undefined && node[key] !== null && node[key] !== 0) liveAllocations.add(node[key]);
          }
        }
        for (const key of ["normalActions", "specialActions", "baseActions", "downloadActionIndices", "downloadOffsets"]) {
          const value = actor.stackReset[key];
          if (Array.isArray(value)) liveStorage.add(value);
        }
        const nodeFor = key => {
          if (typeof key !== "string" || !Object.hasOwn(resourceInputs.nodes, key) || deletedNodes.has(key)) {
            fail("requires a live frame-data node key");
          }
          return resourceInputs.nodes[key];
        };
        const lockField = snapshot.useNativeRawFrameCache ? "fieldc" : "locks";
        const memoryLocks = memory => {
          const count = memory?.[lockField];
          if (!isSignedInteger(count) || count < 0) fail("requires a nonnegative memory lock count");
          return count;
        };
        const memoryFor = key => {
          const memory = resourceInputs.memories[key];
          if (!liveMemories.has(key)) fail("requires live data memory");
          memoryLocks(memory);
          return memory;
        };
        const data = createNativeFrameData(actor, {
          getFrameDataNode: (_actor, key) => nodeFor(key),
          getFrameDataErrorState: () => resourceInputs.errorState,
        });
        const resources = actor.execution.field3080;
        const resolveData = (_actor, receiver, frame, required) => {
          if (receiver !== resources) fail("requires the observed Ballz receiver");
          const result = data.getRealData(resourceInputs.root, frame, required);
          resourceLifecycle.evaluations.push({ name: "resolveFrameData", frame, required, result });
          return result;
        };
        const views = new Map();
        const geometryView = key => {
          nodeFor(key);
          if (!views.has(key)) {
            const view = {};
            for (const field of ["field158", "field154", "field144"]) Object.defineProperty(view, field, {
              enumerable: true, get: () => nodeFor(key)[field], set: value => { nodeFor(key)[field] = value; },
            });
            Object.defineProperty(view, "field4", { enumerable: true, get: () => geometryView(nodeFor(key).field4) });
            views.set(key, view);
          }
          return views.get(key);
        };
        resourceGeometryRoot = () => geometryView(resourceInputs.root);
        frameLifecycle.frameData = Object.values(resourceInputs.nodes);
        const storage = createNativeScriptStorage(actor, {
          allocateScriptStorage: (_actor, base, capacity, byteSize) => {
            if (!Number.isInteger(capacity) || capacity < 0 || capacity > 65536) fail("exceeds the script-storage allocation budget");
            const actions = [0x33a0, 0x33ac, 0x33b8].includes(base);
            if (byteSize !== capacity * (actions ? 32 : 4)) fail("requires the native script-storage allocation size");
            const value = actions ? Array.from({ length: capacity }, () => ({})) : Array(capacity).fill(null);
            liveStorage.add(value);
            resourceLifecycle.storageLifetimes.push({ name: "allocate", base, capacity, byteSize });
            return value;
          },
          freeScriptStorage: (_actor, value, count) => {
            if (!liveStorage.delete(value)) fail("cannot free script storage twice or free unknown storage");
            freedStorage.add(value);
            resourceLifecycle.storageLifetimes.push({ name: "free", count });
          },
        });
        const lockMemory = (_actor, key, write, discard) => {
          const memory = memoryFor(key);
          if (!Object.hasOwn(memory, "header")) fail("requires a frame-data lock result");
          if (memory.header !== null) memory[lockField] = memoryLocks(memory) + 1;
          resourceLifecycle.dataLifetimes.push({ name: "lock", key, write, discard, acquired: memory.header !== null });
          return memory.header;
        };
        const unlockMemory = (_actor, key) => {
          const memory = memoryFor(key);
          if (memoryLocks(memory) === 0) fail("cannot unlock unheld frame-data memory");
          memory[lockField] = memoryLocks(memory) - 1;
          resourceLifecycle.dataLifetimes.push({ name: "unlock", key });
        };
        const destroyCachedGroup = (_actor, key, flags) => {
          if (snapshot.useNativeRawFrameCache) {
            if (memoryLocks(memoryFor(key)) !== 0) fail("cannot observe deletion of a locked cached frame");
            liveMemories.delete(key);
          }
          if (!liveCaches.delete(key)) fail("cannot destroy an unknown or freed cached frame");
          resourceLifecycle.dataLifetimes.push({ name: "cachedFrameDelete", key, flags });
        };
        const destruction = createNativeFrameDataDestruction(actor, {
          getFrameDataNode: (_actor, key) => nodeFor(key),
          lockFrameDataMemory: lockMemory,
          unlockFrameDataMemory: unlockMemory,
          destroyFrameDataCache: destroyCachedGroup,
          destroyFrameDataMemory: (_actor, key, flags) => {
            memoryFor(key); liveMemories.delete(key);
            resourceLifecycle.dataLifetimes.push({ name: "memoryDelete", key, flags });
          },
          freeFrameDataAllocation: (_actor, pointer) => {
            if (!liveAllocations.delete(pointer)) fail("cannot free an unknown or freed frame-data allocation");
            resourceLifecycle.dataLifetimes.push({ name: "allocationFree" });
          },
          freeFrameDataNode: (_actor, key) => {
            nodeFor(key); deletedNodes.add(key);
            resourceLifecycle.dataLifetimes.push({ name: "nodeFree", key });
          },
        });
        if (snapshot.useNativeRawFrameCache) {
          const cacheInputs = snapshot.runtimeInputs?.rawFrameCache;
          if (!cacheInputs || !cacheInputs.managers || !cacheInputs.generationState) {
            fail("requires raw-frame cache managers and generation state");
          }
          rawFrameCache = { events: [], managers: cacheInputs.managers, generationState: cacheInputs.generationState };
          const packedGroups = new WeakMap();
          const packedBytes = (encoded, name, byteLimit) => {
            if (typeof encoded !== "string" || encoded.length > 4 * Math.ceil(byteLimit / 3)) {
              fail(`requires bounded packed ${name} data`);
            }
            const bytes = Uint8Array.from(atob(encoded), value => value.charCodeAt(0));
            if (bytes.length > byteLimit) fail(`exceeds the ${byteLimit / (1024 * 1024)} MiB packed ${name} limit`);
            return bytes;
          };
          const observed = (table, key, name) => {
            const value = table?.[key];
            if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name} observation`);
            return value;
          };
          const cacheMemory = key => Object.hasOwn(cacheInputs.managers, key)
            ? observed(cacheInputs.managers, key, "cache manager") : memoryFor(key);
          const cacheWorld = {
            getRawFrameNode: (_actor, key) => nodeFor(key),
            getRawFrameMemory: (_actor, key) => cacheMemory(key),
            getRawFrameErrorState: () => resourceInputs.errorState,
            getRawFrameGenerationState: () => cacheInputs.generationState,
            destroyRawFrameGroup: destroyCachedGroup,
            lockRawFrameMemory: (_actor, key, write, discard) => {
              const result = lockMemory(actor, key, write, discard);
              rawFrameCache.events.push({ name: "lock", key, write, discard, acquired: result !== null });
              return result;
            },
            unlockRawFrameMemory: (_actor, key) => {
              unlockMemory(actor, key);
              rawFrameCache.events.push({ name: "unlock", key });
            },
            allocateRawFrameGroup: (_actor, nodeKey) => {
              const allocation = observed(cacheInputs.allocations, nodeKey, "raw-frame allocation");
              const key = allocation.key;
              if (typeof key !== "string" || Object.hasOwn(resourceInputs.memories, key)) fail("requires a fresh raw-frame memory key");
              resourceInputs.memories[key] = structuredClone(observed(allocation, "memory", "allocated raw-frame memory"));
              liveMemories.add(key); liveCaches.add(key);
              rawFrameCache.events.push({ name: "allocate", nodeKey, key });
              return key;
            },
            loadRawFrameGroup: (_actor, key, path, mode, kind, flag) => {
              const load = observed(cacheInputs.loads, path, "raw-frame file load"), memory = memoryFor(key);
              if (load.error !== undefined) {
                if (!isSignedInteger(load.error)) fail("requires a signed raw-frame load error");
                if (load.error !== 0) {
                  resourceInputs.errorState.parameter = path;
                  resourceInputs.errorState.code = load.error;
                  rawFrameCache.events.push({ name: "loadError", key, path, code: load.error });
                  throw new NativeRawFrameCacheError(load.error, path);
                }
              }
              if (Object.hasOwn(load, "encoded")) {
                const byteLimit = 16 * 1024 * 1024;
                if (Object.hasOwn(load, "header") ||
                    !Number.isInteger(load.ballCount) || load.ballCount < 1 || load.ballCount > 256 ||
                    !Array.isArray(load.frameOffsets) || load.frameOffsets.length < 1 || load.frameOffsets.length > 4096 ||
                    !load.frameOffsets.every(offset => isSignedInteger(offset) && offset >= 0)) {
                  fail("requires bounded packed raw-frame data, offsets and ball count");
                }
                const bytes = packedBytes(load.encoded, "raw-frame", byteLimit);
                let ends;
                if (snapshot.useNativeBaseBallSizes) {
                  if (load.frameOffsets.some((offset, index) => offset >= bytes.length ||
                      (index > 0 && offset <= load.frameOffsets[index - 1]))) {
                    fail("requires increasing packed offsets for frame-size trailers");
                  }
                  ends = new Map(load.frameOffsets.map((offset, index) => [offset, load.frameOffsets[index + 1] ?? bytes.length]));
                }
                const header = { ...readRawFrameGroupHeader(bytes), frames: {} };
                packedGroups.set(header, { bytes, ballCount: load.ballCount, offsets: new Set(load.frameOffsets), ends });
                memory.header = header;
                memory.field8 = bytes.length;
              } else {
                if (!Object.hasOwn(load, "header") || !isSignedInteger(load.size)) fail("requires raw-frame file data and size");
                memory.header = structuredClone(load.header);
                memory.field8 = load.size;
              }
              rawFrameCache.events.push({ name: "load", key, path, mode, kind, flag });
            },
            modifyRawBallzData: (_actor, nodeKey, group) => {
              const modification = observed(cacheInputs.modifications?.[nodeKey], group, "raw-frame modification");
              const headings = observed(modification, "headings", "raw-frame headings"), node = nodeFor(nodeKey);
              for (const [index, value] of Object.entries(headings)) {
                if (!/^(0|[1-9]\d*)$/.test(index) || Number(index) >= node.field144.length || !isSignedInteger(value)) {
                  fail("requires bounded raw-frame heading writes");
                }
                node.field144[index] = value;
              }
              rawFrameCache.events.push({ name: "modify", nodeKey, group });
            },
            getRawFramePointer: (_actor, header, offset) => {
              const packed = packedGroups.get(header);
              if (packed && !Object.hasOwn(header.frames, offset)) {
                if (!packed.offsets.has(offset)) fail("requires an indexed packed raw frame");
                const frame = decodeRawBallFrame(packed.bytes, offset, packed.ballCount);
                if (packed.ends) frame.sizeChanges = decodeRawFrameSizeChanges(packed.bytes, offset, packed.ends.get(offset), packed.ballCount);
                header.frames[offset] = frame;
              }
              const raw = observed(header?.frames, offset, "raw-frame pointer");
              rawFrameCache.events.push({ name: "pointer", offset });
              return raw;
            },
            freeRawFrameMemory: (_actor, key) => {
              const eviction = observed(cacheInputs.evictions, key, "raw-frame eviction"), memory = memoryFor(key);
              if (memoryLocks(memory) !== 0 || !isSignedInteger(eviction.size) || !Object.hasOwn(eviction, "header")) {
                fail("requires an unlocked raw-frame eviction observation");
              }
              memory.header = structuredClone(eviction.header);
              memory.field8 = eviction.size;
              rawFrameCache.events.push({ name: "evict", key });
            },
          };
          if (snapshot.useNativeBaseBallSizes) {
            baseBallSizes = { evaluations: [], directories: {} };
            const sizes = createNativeBaseBallSizes(actor, cacheWorld);
            const initialize = nodeKey => {
              sizes.initialize(nodeKey);
              baseBallSizes.evaluations.push({ name: "initializeBaseBallSizes", nodeKey });
            };
            playbackOperations.initializeBaseBallSizes = operation => initialize(operation.node);
            playbackOperations.loadRawFrameDirectory = operation => {
              const nodeKey = operation.node, node = nodeFor(nodeKey), memory = memoryFor(node.field164);
              if (memoryLocks(memory) !== 0 || !Array.isArray(memory.header?.field496) ||
                  memory.header.field496.some(key => key !== 0 && key !== null)) {
                fail("requires an unlocked empty cache before loading a raw frame directory");
              }
              const source = observed(snapshot.runtimeInputs.baseBallSizes?.directories, nodeKey, "raw frame directory");
              const directory = decodeRawFrameDirectory(packedBytes(source.encoded, "frame directory", 1024 * 1024));
              if (directory.fixedFrameHeaderSize !== 14) fail("requires a 14-byte fixed frame header");
              if (directory.groups.length > 500) fail("supports at most 500 raw frame groups in the cache adapter");
              if (directory.frameCount !== node.field154 || directory.groupEnds.some(end => end > 32767) ||
                  !Array.isArray(node.field138) || !Array.isArray(node.field144) ||
                  node.field138.length !== directory.frameCount || node.field144.length !== directory.frameCount) {
                fail("requires a raw frame directory matching the registered frame range and allocations");
              }
              const groupIndices = directory.groups.flatMap((frames, group) => frames.map(() => group));
              memory.header = { ...memory.header, fieldae: directory.groupEnds, fieldc66: directory.frameOffsets,
                field496: directory.groups.map(() => 0) };
              node.field138.splice(0, node.field138.length, ...groupIndices);
              node.field144.fill(9999);
              node.field150 = directory.ballCount;
              if (node.field188 === undefined) node.field188 = [];
              if (!Array.isArray(node.field188)) fail("requires a base-size backing array");
              directory.sizes.forEach((size, ball) => { node.field188[ball] = (size << 16) >> 16; });
              baseBallSizes.directories[nodeKey] = directory;
              baseBallSizes.evaluations.push({ name: "loadRawFrameDirectory", nodeKey,
                ballCount: directory.ballCount, groupCount: directory.groups.length, frameCount: directory.frameCount });
              initialize(nodeKey);
            };
          }
          if (snapshot.useNativeRawFrameModification) {
            rawFrameModification = { evaluations: [] };
            const modificationWorld = {
              ...cacheWorld,
              getRawModificationHeader: (_actor, key) => memoryFor(key).header,
            };
            const modifiers = createNativeRawBallModifiers(actor, modificationWorld);
            const alignment = createNativeRawFrameAlignment(actor, modificationWorld);
            const bodyLegs = createNativeRawBodyLegs(actor, modificationWorld);
            const faceHead = createNativeRawFaceHead(actor, modificationWorld);
            const earsFeet = createNativeRawEarsFeet(actor, modificationWorld);
            const recordStage = (name, work) => (_actor, nodeKey, group, ...args) => {
              const result = work(nodeKey, group, ...args);
              rawFrameModification.evaluations.push({ name, nodeKey, group, args });
              return result;
            };
            const modification = createNativeRawFrameModification(actor, {
              getRawFrameNode: cacheWorld.getRawFrameNode,
              moveRawBallz: recordStage("moveBallz", modifiers.moveBallz),
              projectRawBallz: recordStage("projectBallz", modifiers.projectBallz),
              updateRawFrameAlignment: recordStage("updateAlignment", alignment.updateAlignment),
              extendRawBody: recordStage("extendBody", bodyLegs.extendBody),
              extendRawLegs: recordStage("extendLegs", bodyLegs.extendLegs),
              extendRawFace: recordStage("extendFace", faceHead.extendFace),
              enlargeRawHead: recordStage("enlargeHead", faceHead.enlargeHead),
              extendRawEars: recordStage("extendEars", earsFeet.extendEars),
              enlargeRawFeet: recordStage("enlargeFeet", earsFeet.enlargeFeet),
            });
            cacheWorld.modifyRawBallzData = recordStage("modifyRawBallzData", modification.modify);
            playbackOperations.modifyRawFrames = operation =>
              cacheWorld.modifyRawBallzData(actor, operation.node, operation.group);
          }
          const release = createNativeRawFrameRelease(actor, cacheWorld);
          cacheWorld.touchRawFrameGroup = (_actor, nodeKey, groupKey) => release.touch(nodeKey, groupKey);
          const cache = createNativeRawFrameCache(actor, cacheWorld);
          const receiver = value => {
            if (value !== resources) fail("requires the observed raw-frame Ballz receiver");
          };
          rawCacheAccess = {
            acquire: (frame, value = resources) => {
              receiver(value);
              const raw = cache.acquire(resourceInputs.root, frame);
              rawFrameCache.events.push({ name: "acquire", frame });
              return raw;
            },
            release: (frame, value = resources) => {
              receiver(value); release.release(resourceInputs.root, frame);
              rawFrameCache.events.push({ name: "release", frame });
            },
          };
          playbackOperations.acquireRawFrame = operation => rawCacheAccess.acquire(operation.frame);
          playbackOperations.releaseRawFrame = operation => rawCacheAccess.release(operation.frame);
          playbackOperations.rawFrameCacheResources = () => ({
            liveGroups: [...liveCaches],
            outstandingLocks: [...liveMemories].reduce((sum, key) => sum + memoryLocks(memoryFor(key)), 0),
          });
          if (snapshot.useNativeFrameSizing) {
            frameSizing = { evaluations: [], frames: [] };
            const fatness = createNativeFatnessOffsets(actor, cacheWorld);
            const initial = createNativeInitialFrameSizing(actor, cacheWorld);
            const dynamic = createNativeDynamicBallSizes(actor, cacheWorld);
            const pose = snapshot.useNativeFramePose ? createNativeFramePose(actor, cacheWorld) : null;
            let speciesMods = null;
            if (pose) {
              frameSizing.poseEvaluations = [];
              frameSizing.speciesEvaluations = [];
              const catLegs = createNativeCatLegExtensions(actor, cacheWorld);
              const dogLegs = createNativeDogLegExtensions(actor, cacheWorld);
              speciesMods = createNativeSpeciesPoseMods(actor, {
                getRawFrameNode: cacheWorld.getRawFrameNode,
                extendCatLegs: (_actor, nodeKey, frame, fore, hind) => {
                  frameSizing.speciesEvaluations.push({ name: "catLegExtensions", nodeKey, fore, hind });
                  catLegs.apply(nodeKey, frame, fore, hind);
                },
                extendDogLegs: (_actor, nodeKey, frame, fore, hind) => {
                  frameSizing.speciesEvaluations.push({ name: "dogLegExtensions", nodeKey, fore, hind });
                  dogLegs.apply(nodeKey, frame, fore, hind);
                },
              });
            }
            const scratch = new Map();
            const sizingInputs = nodeKey => {
              const node = nodeFor(nodeKey), inputs = observed(snapshot.runtimeInputs.frameSizing, nodeKey, "frame sizing");
              if (!isSignedInteger(node.field150) || !isSignedInteger(node.field10c0) ||
                  (pose ? !Number.isInteger(inputs.addedCapacity) || inputs.addedCapacity < 0 :
                    !Array.isArray(inputs.addedPoints) || !Array.isArray(inputs.addedRotations) ||
                    inputs.addedPoints.length !== inputs.addedRotations.length)) {
                fail("requires sizing counts and matching added geometry observations");
              }
              const capacity = node.field150 + (pose ? inputs.addedCapacity : inputs.addedPoints.length);
              const count = (node.field150 + node.field10c0) | 0;
              if (capacity < 1 || capacity > 512 || count < 0 || count > capacity) {
                fail("requires a bounded sizing output capacity and active prefix");
              }
              return { node, inputs, capacity, count };
            };
            const size = (nodeKey, state, output, raw, count, capacity, inputs) => {
              const node = nodeFor(nodeKey);
              if (raw.points.length !== node.field150 || !Array.isArray(raw.sizeChanges)) {
                fail("requires matching base geometry and decoded frame-size changes");
              }
              if (output.field144.length < capacity) fail("requires sufficient sizing scratch capacity");
              if (pose) {
                output.field544 ??= {
                  points: Array.from({ length: capacity }, () => [0, 0, 0]),
                  rotations: Array.from({ length: capacity }, () => [0, 0, 0]),
                  trailingBytes: Array(capacity).fill(0),
                };
                for (let ball = 0; ball < node.field150; ball++) {
                  for (let axis = 0; axis < 3; axis++) {
                    output.field544.points[ball][axis] = raw.points[ball][axis];
                    output.field544.rotations[ball][axis] = raw.rotations[ball][axis];
                  }
                  output.field544.trailingBytes[ball] = raw.trailingBytes[ball];
                }
                speciesMods.apply(nodeKey, output, state);
                pose.apply(nodeKey, state, output, raw, count);
                frameSizing.poseEvaluations.push({ nodeKey, frame: state.field0, tilt: state.field4c });
              } else {
                output.field544 = {
                  points: structuredClone([...raw.points, ...inputs.addedPoints]),
                  rotations: structuredClone([...raw.rotations, ...inputs.addedRotations]),
                };
              }
              initial.apply(nodeKey, state, output, count);
              frameSizing.evaluations.push({ name: "initialFrameSizing", nodeKey, frame: state.field0, count });
              dynamic.apply(nodeKey, state, raw, output.field144);
              frameSizing.evaluations.push({ name: "dynamicBallSizes", nodeKey, frame: state.field0 });
            };
            const sizedSnapshot = (nodeKey, frame, count, output, state, capacity = output.field544.points.length) => {
              const result = { nodeKey, frame, count,
                points: structuredClone(output.field544.points.slice(0, capacity)),
                rotations: structuredClone(output.field544.rotations.slice(0, capacity)),
                radii: Array.from(output.field144).slice(0, capacity),
                sizeOffsets: [...nodeFor(nodeKey).field9218],
                ...(pose ? { trailingBytes: output.field544.trailingBytes.slice(0, capacity), tilt: state.field4c } : {}) };
              frameSizing.frames.push(result);
              return result;
            };
            playbackOperations.sizeRawFrame = operation => {
              if (snapshot.useNativeCartesianPose) fail("requires cartesianFrame operations while the pose cache is active");
              const nodeKey = data.getRealData(resourceInputs.root, operation.frame, true);
              const { inputs, capacity, count } = sizingInputs(nodeKey);
              fatness.setFatness(nodeKey, operation.fatness, operation.force);
              frameSizing.evaluations.push({ name: "setFatness", nodeKey, value: operation.fatness, force: operation.force });
              const raw = rawCacheAccess.acquire(operation.frame);
              if (!scratch.has(nodeKey)) scratch.set(nodeKey, { field144: Array(capacity).fill(0) });
              const output = scratch.get(nodeKey);
              const state = { ...inputs.state, field0: operation.frame };
              size(nodeKey, state, output, { ...raw, sizeChangeCount: raw.sizeChanges.length }, count, capacity, inputs);
              inputs.state.field4c = state.field4c;
              rawCacheAccess.release(operation.frame);
              return sizedSnapshot(nodeKey, operation.frame, count, output, inputs.state);
            };
            if (snapshot.useNativeCartesianPose) {
              frameSizing.cartesian = { evaluations: [], composition: [], retainedEvents: [] };
              const report = frameSizing.cartesian, nodes = new Map();
              if (snapshot.useNativeCartesianLifecycle) report.lifecycle = {};
              if (snapshot.useNativeBallzInitialization) report.initialization = [];
              const invalidation = createNativeCartesianInvalidation(actor, cacheWorld);
              const addedInitialization = createNativeAddedBallInitialization(actor, cacheWorld);
              const initializeAdded = nodeKey => {
                addedInitialization.initialize(nodeKey);
                const node = nodeFor(nodeKey);
                report.initialization.push({ name: "initializeAddedBallz", nodeKey, count: node.field10c0,
                  activity: [...node.field9cc], offsets: structuredClone(node.field7b38), fatness: node.field9214 });
              };
              const textureLoads = new Map();
              const rebuild = createNativeGeometryRebuild(actor, {
                getRawFrameNode: cacheWorld.getRawFrameNode,
                initAddedBallz: (_actor, nodeKey) => initializeAdded(nodeKey),
                loadTextures: (_actor, nodeKey, clothesOnly) => {
                  const observations = snapshot.runtimeInputs.cartesianPose[nodeKey].textureLoads;
                  const index = textureLoads.get(nodeKey) ?? 0;
                  if (!Array.isArray(observations) || observations[index] !== clothesOnly) {
                    fail("requires a matching texture-load observation");
                  }
                  textureLoads.set(nodeKey, index + 1);
                  report.initialization.push({ name: "loadTextures", nodeKey, clothesOnly, observation: true });
                },
              });
              const acquire = (nodeKey, frame) => {
                const raw = cache.acquire(nodeKey, frame);
                rawFrameCache.events.push({ name: "acquire", frame });
                // Packed BDT decoding establishes this count; composed scratch retains its own signed count.
                return { ...raw, sizeChangeCount: raw.sizeChanges.length };
              };
              const releaseFrame = (nodeKey, frame) => {
                release.release(nodeKey, frame);
                rawFrameCache.events.push({ name: "release", frame });
              };
              const composition = createNativeRawFrameComposition(actor, {
                getRawFrameNode: cacheWorld.getRawFrameNode,
                acquireRawFrame: (_actor, key, frame) => acquire(key, frame),
                releaseRawFrame: (_actor, key, frame) => releaseFrame(key, frame),
                getRawFrameAlignment: (_actor, key, from, to) => createNativeFrameGeometry(actor, {
                  ...geometryWorld,
                  getFrameGeometryData: () => geometryView(key),
                  loadFrameGeometryRawFrame: (_value, _node, frame) => acquire(key, frame),
                  releaseFrameGeometryRawFrame: (_value, _node, frame) => releaseFrame(key, frame),
                }).checkStackPlaybackAlignment(actor, from, to),
              });
              const bounds = createNativeFrameBounds(actor, cacheWorld);
              const initialize = nodeKey => {
                if (nodes.has(nodeKey)) return nodes.get(nodeKey);
                const { node, inputs, capacity } = sizingInputs(nodeKey);
                const config = observed(snapshot.runtimeInputs.cartesianPose, nodeKey, "Cartesian pose");
                const lifecycle = snapshot.useNativeCartesianLifecycle ? createCartesianLifecycleHost(config.lifecycle) : null;
                if (snapshot.useNativeBallzInitialization && !snapshot.useNativeActorCache) initializeAdded(nodeKey);
                if (!Array.isArray(config.slotRetained) || config.slotRetained.length !== 4 ||
                    !Number.isInteger(config.next) || config.next < -1 || config.next > 3) {
                  fail("requires four Cartesian retained pointers and a -1..3 cursor");
                }
                const retained = pointer => {
                  if (lifecycle) return lifecycle.getRetainedState(pointer);
                  if (!Number.isInteger(pointer) || pointer < 1 || pointer > 0xffffffff) fail("requires a retained pointer");
                  const record = observed(config.retained, pointer, "retained state");
                  if (!isSignedInteger(record.field18)) fail("requires a retained field18 observation");
                  return record;
                };
                const states = new Map(), executionStates = new Map();
                if (snapshot.useNativeExecutionCartesianPose && config.executionRetained) {
                  for (const [name, base] of [["current", 0x3084], ["next", 0x31b8]]) {
                    const token = config.executionRetained[name];
                    if (config.slotRetained.includes(token)) fail("requires execution retained tokens distinct from cache slots");
                    lifecycle.bindExecutionBallState(actor.execution, base, token);
                    executionStates.set(name, createNativeExecutionCartesianPoseState(actor.execution, base, lifecycle));
                  }
                  Object.assign(referenceWorld, lifecycle.executionReferenceWorld);
                  executionLifecycle = lifecycle;
                }
                for (const [name, words] of Object.entries(config.states ?? {})) {
                  if (!Array.isArray(words) || words.length !== 77 ||
                      !words.every(word => Number.isInteger(word) && word >= 0 && word <= 0xffffffff)) {
                    fail("requires 77 unsigned Cartesian state DWORDs");
                  }
                  const state = createNativeCartesianPoseState(Uint32Array.from(words));
                  retained(state.fielde4);
                  states.set(name, state);
                }
                if (snapshot.useNativeActorCache) {
                  node.field10cc = Array(4).fill(null);
                  lifecycle.setupFrameCache(node, config.slotRetained, config.frameAllocationFill, config.scratchAllocationFill);
                  report.initialization.push({ name: "setupFrameCache", nodeKey,
                    capacities: node.field10cc.map(frame => frame.field54c) });
                  initializeAdded(nodeKey);
                } else {
                  node.field10cc = config.slotRetained.map(pointer => {
                    retained(pointer);
                    if (snapshot.useNativeBallzInitialization) {
                      return lifecycle.constructFrame(pointer, capacity, config.frameAllocationFill);
                    }
                    const frame = createNativeCartesianPoseFrame(new Uint8Array(0x144));
                    frame.fieldf4 = pointer;
                    frame.field144 = Array(capacity).fill(0);
                    if (lifecycle) lifecycle.initializeFrame(frame, capacity);
                    return frame;
                  });
                }
                node.field7b28 = 0; node.field7b2c = config.next;
                if (!snapshot.useNativeActorCache) node.field7b34 = { field0: 0, field2: 0, field4: 0, field6: 0, field8: 0, fielda: 0, fieldc: 0,
                  points: Array.from({ length: node.field150 }, () => [0, 0, 0]),
                  rotations: Array.from({ length: node.field150 }, () => [0, 0, 0]),
                  trailingBytes: Array(node.field150).fill(0), sizeChangeCount: 0,
                  sizeChanges: Array.from({ length: 512 }, () => ({ ball: 0, delta: 0 })) };
                fatness.setFatness(nodeKey, config.fatness, config.force);
                frameSizing.evaluations.push({ name: "setFatness", nodeKey, value: config.fatness, force: config.force });
                const api = createNativeCartesianPoseCache(actor, {
                  getRawFrameNode: cacheWorld.getRawFrameNode,
                  copyCartesianPoseRetainedState: (_actor, destination, source) => {
                    if (lifecycle) lifecycle.copyRetainedState(destination, source);
                    else { retained(destination); retained(source); }
                    report.retainedEvents.push({ name: "copy", destination, source, observation: !lifecycle });
                  },
                  getCartesianPoseRetainedState: (_actor, source) => retained(source),
                  linkCartesianPoseRetainedState: (_actor, destination, field18) => {
                    if (lifecycle) lifecycle.linkRetainedState(destination, field18);
                    else retained(destination).field18 = field18;
                    report.retainedEvents.push({ name: "link", destination,
                      field18: lifecycle ? field18?.name ?? null : field18, observation: !lifecycle });
                  },
                  computeCartesianPoseGeometry: (_actor, key, state, output, count) => {
                    let raw = acquire(key, state.field0);
                    for (let index = 0; index < 5; index++) {
                      const from = state.words[0xb4 / 4 + index] | 0, to = state.words[0xc8 / 4 + index] | 0;
                      if (from >= 0 && to >= 0 && from !== to && data.getRealData(key, from, false) !== null &&
                          data.getRealData(key, to, false) !== null) {
                        raw = composition.generateDiffFrame(key, raw, from, to, state.bytes[0xdc + index] !== 0);
                        report.composition.push({ name: "diff", nodeKey: key, from, to, sizeChangeCount: raw.sizeChangeCount });
                      }
                    }
                    if (state.field90 !== 0) {
                      raw = composition.generateBlendFrame(key, raw, state);
                      report.composition.push({ name: "blend", nodeKey: key, weight: state.field90, sizeChangeCount: raw.sizeChangeCount });
                    }
                    const poseState = Object.create(state);
                    Object.defineProperty(poseState, "field50", { get: () => state.bytes[0x50] });
                    if (lifecycle) lifecycle.prepareFrame(output, count, nodeFor(key).field150);
                    size(key, poseState, output, raw, count, capacity, inputs);
                  },
                  computeCartesianPoseBounds: (_actor, key, state, output, count) =>
                    bounds.apply(key, state, output, count),
                  releaseCartesianPoseRawFrame: (_actor, key, frame) => releaseFrame(key, frame),
                });
                const entry = { api, states, executionStates, lifecycle, capacity };
                nodes.set(nodeKey, entry);
                return entry;
              };
              playbackOperations.cartesianFrame = operation => {
                const { api, states, executionStates, lifecycle, capacity } = initialize(operation.node);
                if (operation.executionState !== undefined && (!snapshot.useNativeExecutionCartesianPose || operation.state !== undefined)) {
                  fail("requires opt-in executionState without a named state");
                }
                const state = operation.executionState === undefined ? states.get(operation.state)
                  : executionStates.get(operation.executionState);
                if (!state) fail("requires a named Cartesian state or registered current/next executionState");
                const before = frameSizing.poseEvaluations.length;
                const output = api.get(operation.node, state), node = nodeFor(operation.node);
                const result = sizedSnapshot(operation.node, state.field0,
                  (node.field150 + node.field10c0) | 0, output, state, snapshot.useNativeActorCache ? capacity : undefined);
                Object.assign(result, { slot: node.field7b28, next: node.field7b2c,
                  hit: before === frameSizing.poseEvaluations.length,
                  rect: [state.field104, state.field108, state.field10c, state.field110],
                  depth: [state.field114, state.field118, state.field11c],
                  cachedRect: [output.field114, output.field118, output.field11c, output.field120],
                  shortBounds: [...output.bounds] });
                report.evaluations.push({ ...(operation.executionState === undefined ? { state: operation.state }
                  : { executionState: operation.executionState }), slot: result.slot, next: result.next, hit: result.hit });
                if (lifecycle) report.lifecycle[operation.node] = lifecycle.snapshot();
                return result;
              };
              playbackOperations.invalidateCartesianCache = operation => {
                initialize(operation.node);
                invalidation.invalidate(operation.node);
                const node = nodeFor(operation.node);
                return { slot: node.field7b28, next: node.field7b2c,
                  valid: node.field10cc.map(frame => frame.field130), frames: node.field10cc.map(frame => frame.field10) };
              };
              playbackOperations.clothesAddBallzChanged = operation => {
                if (!snapshot.useNativeBallzInitialization) fail("requires useNativeBallzInitialization for clothing rebuild");
                initialize(operation.node);
                rebuild.clothesChanged(operation.node);
                const node = nodeFor(operation.node);
                return { count: node.field10c0, slot: node.field7b28, next: node.field7b2c,
                  valid: node.field10cc.map(frame => frame.field130), frames: node.field10cc.map(frame => frame.field10) };
              };
              if (snapshot.useNativeExecutionCartesianPose) {
                const bound = Object.entries(snapshot.runtimeInputs.cartesianPose)
                  .filter(([, config]) => config.executionRetained);
                if (bound.length !== 1) fail("requires exactly one Cartesian node with executionRetained mappings");
                const [nodeKey] = bound[0], entry = initialize(nodeKey), executionResources = actor.execution.field3080;
                geometryWorld.getFrameGeometryPose = (_actor, resources, base) => {
                  if (resources !== executionResources) fail("requires the bound execution resource owner");
                  const name = base === 0x3084 ? "current" : base === 0x31b8 ? "next" : null;
                  if (name === null) fail("requires current or next execution state");
                  const state = entry.executionStates.get(name);
                  if (data.getRealData(resourceInputs.root, state.field0, true) !== nodeKey) {
                    fail("requires the registered execution Cartesian node");
                  }
                  const output = entry.api.get(nodeKey, state);
                  return { get points() { return output.field544.points; },
                    bounds: { get left() { return output.bounds[0]; }, get top() { return output.bounds[1]; } } };
                };
              }
            }
          }
        }
        const residency = createNativeActionResidency(actor, {
          resizeScriptWordVector: (_actor, base, count) => storage.resizeWords(base, count),
          getScriptStoragePointer: (_actor, base) => storage.pointer(base),
          zeroScriptWords: (_actor, pointer, count) => storage.zeroWords(pointer, count),
          clearScriptWordVector: (_actor, base) => storage.clearWords(base),
          resizeScriptActionVector: (_actor, base, count) => storage.resizeActions(base, count),
          copyScriptActions: (_actor, destination, source, count) => {
            if (freedStorage.has(destination) || freedStorage.has(source)) fail("cannot copy freed script storage");
            return storage.copyActions(destination, source, count);
          },
          clearScriptVectorLength: (_actor, base) => storage.clearLength(base),
          resolveFrameData: resolveData,
          destroyDownloadedFrameData: (_actor, key, flags) => destruction.destroy(key, flags),
        });
        commandWorld.enableResourceLifecycle = true;
        commandWorld.completeStackActionResidency = () => {
          const action = actor.execution.field3030, before = actor.execution.flag3389;
          residency.completeActionResidency();
          resourceLifecycle.evaluations.push({ name: "completeActionResidency", action,
            flag3388: actor.execution.flag3388, flag3389: actor.execution.flag3389, unloaded: before !== 0 && actor.execution.flag3389 === 0 });
        };
        playbackOperations.unloadScripts = () => {
          residency.unloadDownloadedScripts();
          resourceLifecycle.evaluations.push({ name: "unloadDownloadedScripts" });
        };
        playbackOperations.resolveFrameData = operation =>
          resolveData(actor, actor.execution.field3080, operation.frame, operation.required);
        playbackOperations.resourceLifetimes = () => ({
          liveStorageBuffers: liveStorage.size, freedStorageBuffers: freedStorage.size, deletedNodes: [...deletedNodes],
          liveDataMemories: [...liveMemories], liveCachedFrames: [...liveCaches], liveDataAllocations: liveAllocations.size,
          outstandingMemoryLocks: Object.values(resourceInputs.memories).reduce((sum, memory) => sum + memoryLocks(memory), 0),
        });
      }
      const geometry = createNativeFrameGeometry(actor, geometryWorld);
      if (snapshot.useNativeExecutionCartesianPose) {
        playbackOperations.moveExecutionFrameRect = () => {
          geometry.moveStackPlaybackRect(actor, { rect: frameLifecycle.drawRect });
          return { ...frameLifecycle.drawRect };
        };
      }
      const geometryContext = value => ({ rect: value?.drawRect ?? value?.rect });
      commandWorld.getStackPlaybackResources = () => actor.execution.field3080;
      commandWorld.updateRequestedFudgerList = projected("updateRequestedFudgerList",
        (_actor, type) => context.updateRequestedFudgerList(type));
      commandWorld.restoreStackPlayback = projected("restoreStackPlayback", () => context.popStackList());
      commandWorld.saveStackPlaybackReference = projected("saveStackPlaybackReference",
        (_actor, flag) => reference.advanceToNextBallState(flag !== 0));
      commandWorld.getStackPlaybackGlueBall = projected("getStackPlaybackGlueBall", geometry.getStackPlaybackGlueBall);
      commandWorld.checkStackPlaybackAlignment = projected("checkStackPlaybackAlignment", geometry.checkStackPlaybackAlignment);
      commandWorld.moveStackPlaybackRect = projected("moveStackPlaybackRect",
        (_actor, value) => geometry.moveStackPlaybackRect(actor, geometryContext(value)));
      commandWorld.moveStackPlaybackRectBall = projected("moveStackPlaybackRectBall",
        (_actor, resources, value, ball) => geometry.moveStackPlaybackRectBall(actor, resources, geometryContext(value), ball));
      const lightWorld = {
        getFrameRect: () => frameLifecycle.drawRect,
        getSwingInputs: (_actor, _target, point) => { point.x = inputs?.swing?.x; point.y = inputs?.swing?.y; },
        updateFudgers: projected("updateFudgers", () => pass.updateFudgers()),
        moveFrameRect: (_actor, _resources, rect) => commandWorld.moveStackPlaybackRect(actor, { rect }),
        setFrameRect: projected("setFrameRect", (_actor, rect) => { frameLifecycle.drawRect = { ...rect }; }),
        copyFrameState: projected("copyFrameState", (_actor, destination, source) => {
          copyNativeBallStateRaw(actor.execution, destination, actor.execution, source, referenceWorld);
        }),
        getHoldPoint: (_actor, point) => {
          point.x = frameLifecycle.holdPoint?.x; point.y = frameLifecycle.holdPoint?.y;
          return point;
        },
        setHoldPoint: projected("setHoldPoint", (_actor, _point, x, y) => { frameLifecycle.holdPoint = { x, y }; }),
      };
      const light = createNativeLightFrameUpdate(actor, lightWorld);
      lightWorld.updateSwing = projected("updateSwing", () => light.updateSwing());
      const frameWorld = {
        ...commandWorld,
        getFrameUpdateDrawRect: () => frameLifecycle.drawRect,
        stepStackCommands: (_actor, value) => commandStep.stepCommands(value),
        getFrameUpdateHoldPoint: (_actor, target) => target === actor
          ? frameLifecycle.holdPoint : inputs?.holdPoints?.[label(target)],
        getFrameUpdateTargetRect: () => inputs?.targetRect,
        getFrameUpdateRawOffset: () => inputs?.rawOffset,
        getFrameUpdateFrameCount: () => inputs?.frameCount,
        frameUpdateCompare58: () => inputs?.compare58,
        frameUpdateCompare54: () => inputs?.compare54,
        updateFrameUpdateSwing: lightWorld.updateSwing,
        updateFrameUpdateFrame: lightWorld.updateFudgers,
        getFrameUpdateAlignment: (_actor, _ballz, frame) => inputs?.frameAlignments?.[frame],
        internalUpdateFudger: stepFudger,
        publishFrameUpdateRect: projected("publishFrameUpdateRect", (_actor, value) => {
          frameLifecycle.drawRect = { ...value.drawRect };
        }),
        queueFrameUpdateAlignment: projected("queueFrameUpdateAlignment", (_actor, _receiver, alignment, end) => {
          nativeQueue.queueStackWords([alignment, end]);
        }),
      };
      for (const name of ["frameUpdatePointC0", "frameUpdatePointC4", "frameUpdatePointC8",
        "constrainFrameUpdateRect", "contactFrameUpdate"]) {
        frameWorld[name] = (...args) => {
          requests.push({ name, args: args.map(value => value === actor ? "actor" : structuredClone(value)) });
        };
      }
      if (snapshot.useNativeLayeredPlayback) {
        layeredPlayback = { evaluations: [], soundRequests: [] };
        const layerInputs = snapshot.runtimeInputs?.layeredPlayback;
        const operands = createNativeStackOperands({ stackCommands: snapshot.stackCommands });
        const layerWorld = {
          field668b38: layerInputs?.soundGlobal,
          nextRandom,
          resolveStackRand: (_actor, stack) => resolveRand(stack),
          getStackVerbOperandCount: (_actor, opcode) => operands.getStackVerbOperandCount(opcode),
          skipStackOperands: (_actor, stack, count) => operands.skipStackOperands(stack, count),
          evaluateStackCondition: (_actor, first, second) => layerInputs?.conditionResults?.[`${first},${second}`],
          playStackSound: (_actor, _result, soundId, fx, zero) => {
            const request = { name: "playStackSound", soundId,
              fx: { field8: fx.field8, fieldc: fx.fieldc, field10: fx.field10, flag14: fx.flag14 }, zero };
            layeredPlayback.soundRequests.push(request);
            requests.push(request);
          },
          queueStackSound: (_actor, soundId) => {
            requests.push({ name: "queueStackSound", soundId, nativeNoop: true, projected: true });
          },
        };
        if (snapshot.useNativeSoundPlayback) {
          const soundInputs = snapshot.runtimeInputs?.soundPlayback;
          soundPlayback = { evaluations: [], diagnostics: [], handles: [],
            cache: soundInputs?.cache, nameBuffer: soundInputs?.nameBuffer };
          let cacheDepth = 0;
          const soundError = message => { throw new Error(`Native sound playback observations ${message}.`); };
          const memoryRecord = memory => {
            if (!memory || typeof memory !== "object" || Array.isArray(memory) ||
                !Number.isInteger(memory.locks) || memory.locks < 0) soundError("require memory with a nonnegative lock count");
            return memory;
          };
          const lockMemory = (memory, kind) => {
            memoryRecord(memory).locks++;
            soundPlayback.evaluations.push({ name: `${kind}Lock`, locks: memory.locks });
          };
          const unlockMemory = (memory, kind) => {
            if (memoryRecord(memory).locks === 0) soundError("cannot unlock unheld memory");
            memory.locks--;
            soundPlayback.evaluations.push({ name: `${kind}Unlock`, locks: memory.locks });
          };
          const names = createNativeSoundNames(actor, {
            rewindSoundList: (_actor, memory) => {
              memoryRecord(memory).cursor = 0;
              soundPlayback.evaluations.push({ name: "listRewind" });
            },
            lockSoundList: (_actor, memory) => lockMemory(memory, "list"),
            readSoundListLine: (_actor, memory, buffer, capacity) => {
              memoryRecord(memory);
              buffer.value = "";
              if (!Array.isArray(memory.lines) || !Number.isInteger(memory.cursor) || memory.cursor < 0 ||
                  memory.cursor >= memory.lines.length || typeof memory.lines[memory.cursor] !== "string") {
                soundError("require a reached sound-list line");
              }
              const line = memory.lines[memory.cursor++];
              if (line.length >= capacity) soundError("require a sound-list read shorter than its buffer");
              buffer.value = line;
              soundPlayback.evaluations.push({ name: "listRead", cursor: memory.cursor });
            },
            unlockSoundList: (_actor, memory) => unlockMemory(memory, "list"),
            getSoundNameBuffer: () => soundInputs?.nameBuffer,
          });
          const cache = createNativeSoundCache(actor, {
            getSoundCache: () => soundInputs?.cache,
            enterSoundCache: () => { cacheDepth++; },
            leaveSoundCache: () => {
              if (cacheDepth === 0) soundError("cannot leave an unheld cache lock");
              cacheDepth--;
            },
            playSoundBuffer: (_actor, buffer, first, second, loop) => {
              const result = soundInputs?.bufferResults?.[buffer];
              if (!isSignedInteger(result)) soundError("require a signed buffer playback result");
              soundPlayback.evaluations.push({ name: "bufferPlay", buffer, first, second, loop, result });
              return result;
            },
            reportSoundError: (_actor, hresult) => {
              soundPlayback.diagnostics.push({ source: "cache", hresult,
                message: `Native cached sound failed: HRESULT 0x${(hresult >>> 0).toString(16)}.` });
            },
          });
          const sounds = createNativeSoundPlayback(actor, {
            getSoundShlGlobals: () => soundInputs?.shlGlobals,
            getSoundSSvGlobals: () => soundInputs?.ssvGlobals,
            getSoundName: (_actor, id) => names.getSoundName(id),
            playCachedSound: (_actor, mixer, name, fx, owner) => {
              const handle = cache.playCachedSound(mixer, name, fx, owner);
              soundPlayback.evaluations.push({ name: "cachePlay", filename: name?.value,
                fx: structuredClone(fx), owner, handle: [...handle] });
              return handle;
            },
            isSoundHandleValid: (_actor, handle) => cache.isValid(handle),
            loadSoundFile: (_actor, memory, name, mode, flags, option) => {
              memoryRecord(memory);
              const observed = soundInputs?.loads?.[name.value];
              if (!observed || !isSignedInteger(observed.error)) soundError("require a sound-file load result");
              soundPlayback.evaluations.push({ name: "fileLoad", filename: name.value, mode, flags, option,
                result: observed.error });
              if (observed.error === 0) {
                if (!Array.isArray(observed.data) || observed.size !== observed.data.length ||
                    observed.data.some(value => !Number.isInteger(value) || value < 0 || value > 255)) {
                  soundError("require matching loaded byte data and size");
                }
                memory.field8 = observed.size;
                memory.data = observed.data;
              }
              return observed.error;
            },
            lockSoundMemory: (_actor, memory) => {
              if (!Array.isArray(memoryRecord(memory).data)) soundError("require loaded memory data");
              lockMemory(memory, "file");
              return memory.data;
            },
            unlockSoundMemory: (_actor, memory) => unlockMemory(memory, "file"),
            cacheAndPlaySound: (_actor, mixer, name, data, size, fx, owner) => {
              const observed = soundInputs?.coldPlays?.[name.value], slots = soundInputs?.cache?.slots;
              if (!observed || !Array.isArray(slots) || !Number.isInteger(observed.slotIndex) ||
                  observed.slotIndex < 0 || observed.slotIndex >= soundInputs.cache.count ||
                  observed.slotIndex >= slots.length || !observed.slot ||
                  !Array.isArray(observed.handle) || observed.handle.length !== 5 ||
                  !observed.handle.every(isSignedInteger)) soundError("require a cold backend handle and observed cache-slot replacement");
              slots[observed.slotIndex] = structuredClone(observed.slot);
              soundPlayback.evaluations.push({ name: "coldPlay", filename: name.value, size,
                fx: structuredClone(fx), owner, slotIndex: observed.slotIndex, handle: [...observed.handle],
                externalBackend: true });
              return observed.handle;
            },
            reportSoundPlaybackError: (_actor, code, detail) => {
              soundPlayback.diagnostics.push({ source: "playback", code, detail: structuredClone(detail) });
            },
          });
          const playSound = (result, id, fx, owner) => {
            sounds.play(result, id, fx, owner);
            soundPlayback.handles.push([...result]);
            soundPlayback.evaluations.push({ name: "play", id, owner, handle: [...result] });
            return result;
          };
          layerWorld.playStackSound = (_actor, result, soundId, fx, owner) => {
            const request = { name: "playStackSound", soundId,
              fx: { field8: fx.field8, fieldc: fx.fieldc, field10: fx.field10, flag14: fx.flag14 },
              zero: owner, projected: true };
            layeredPlayback.soundRequests.push(request);
            requests.push(request);
            request.handle = [...playSound(result, soundId, fx, owner)];
          };
          playbackOperations.soundName = operation => names.getSoundName(operation.id).value;
          playbackOperations.soundPlay = operation => playSound(new Array(5), operation.id, actor.execution, operation.owner);
          playbackOperations.soundHandleValid = operation => cache.isValid(operation.handle);
          playbackOperations.soundResources = () => ({
            listLocks: memoryRecord(actor.execution.field20).locks,
            fileLocks: memoryRecord(actor.execution.field24).locks, cacheDepth,
          });
        }
        layeredPlayback.soundGlobal = layerWorld.field668b38;
        const effects = createNativeStackEffects(actor, layerWorld);
        layerWorld.handleStackSoundVerb = (_actor, opcode, stack) => {
          const result = effects.handleSoundVerb(opcode, stack);
          layeredPlayback.soundGlobal = layerWorld.field668b38;
          if (result) layeredPlayback.evaluations.push({ name: "soundVerb", opcode });
          return result;
        };
        layerWorld.skipStackLoop = (_actor, stack) => effects.skipToEndOfLoop(stack);
        const controllers = createNativeStackControllerCommands(actor, commandWorld);
        commandWorld.enableExtendedCommands = true;
        commandWorld.executeStackControllerCommand = (_actor, opcode, readOperand) => {
          const result = controllers.execute(opcode, readOperand);
          if (result) layeredPlayback.evaluations.push({ name: "controllerCommand", opcode });
          return result;
        };
        commandWorld.handleStackSoundVerb = layerWorld.handleStackSoundVerb;
        const secondary = createNativeSecondaryPlayback(actor, layerWorld);
        frameWorld.stepSecondaryStackCommands = projected("stepSecondaryStackCommands", (_actor, value) => {
          const result = secondary.stepCommands(value);
          layeredPlayback.evaluations.push({ name: "secondaryStep", result });
          return result;
        });
        playbackOperations.secondaryStep = () => frameWorld.stepSecondaryStackCommands(actor,
          { drawRect: frameLifecycle.drawRect });
        if (snapshot.useNativeActionScheduling) {
          actionScheduling = { evaluations: [] };
          const schedulingInputs = snapshot.runtimeInputs?.actionScheduling;
          const callbacks = createNativeScriptCallbacks(actor, {
            nextRandom,
            percentChance: (_actor, percent) => Number(samplePercentChance(percent, nextRandom).passed),
            canSoundAdult: () => schedulingInputs?.canSoundAdult,
            getScriptCallbackGlobals: () => schedulingInputs?.callbackGlobals,
          });
          const evaluate = (_actor, type, parameter) => {
            const result = callbacks.handlePetCallbacks(type, parameter);
            actionScheduling.evaluations.push({ name: "petScriptCallback", type, parameter, result });
            return result;
          };
          layerWorld.evaluateStackCondition = commandWorld.evaluateStackCondition = evaluate;
          const schedulingWorld = { ...layerWorld, ...commandWorld, evaluateStackCondition: evaluate };
          const recordScheduling = (name, work) => (...args) => {
            const result = work(...args);
            actionScheduling.evaluations.push({ name, args: structuredClone(args), result,
              actorFields: executionSnapshot(), stackReset: structuredClone(actor.stackReset) });
            return result;
          };
          const getActionWords = (_actor, sourceBase) => {
            if (!Number.isInteger(sourceBase) || !schedulingInputs?.sourceWords
                || !Object.hasOwn(schedulingInputs.sourceWords, sourceBase)) {
              throw new Error(`Action scheduling requires script words for source ${sourceBase}.`);
            }
            return schedulingInputs.sourceWords[sourceBase];
          };
          const installer = createNativeLayeredActions(actor, {
            getLayeredActionWords: getActionWords,
            queueStackWords: (_actor, words) => nativeQueue.queueStackWords(words),
            pushLayeredScript: (_actor, words, offset, length, destination) =>
              nativeQueue.pushScript(words, length, destination, offset),
          });
          const install = recordScheduling("pushLayeredAction", (...args) => installer.pushLayeredAction(...args));
          commandWorld.pushLayeredStackAction = (_actor, ...args) => install(...args);
          layerWorld.restartSecondaryStack = (_actor, ...args) => install(...args);
          playbackOperations.installLayer = operation => install(operation.action, operation.baseFrame,
            operation.repeats, operation.slot, operation.extra);
          const resetLayer = recordScheduling("resetLayeredAction", slot => installer.resetLayeredAction(slot));
          const resetLayers = recordScheduling("resetAllLayeredActions", () => installer.resetAllLayeredActions());
          playbackOperations.resetLayer = operation => resetLayer(operation.slot);
          playbackOperations.resetLayers = () => resetLayers();
          const blocks = createNativeStackBlocks(actor, schedulingWorld);
          commandWorld.enableActionScheduling = true;
          commandWorld.executeStackBlock = (_actor, opcode, readOperand, value) => {
            const result = blocks.execute(opcode, readOperand, value);
            if (result) actionScheduling.evaluations.push({ name: "blockCommand", opcode });
            return result;
          };
          const scheduling = createNativeStackScheduling(actor, schedulingWorld);
          playbackOperations.pushStack = recordScheduling("pushStackList", () => scheduling.pushStackList());
          playbackOperations.popStack = recordScheduling("popStackList", () => context.popStackList());
          playbackOperations.stackRemaining = recordScheduling("getStackRemaining", () => scheduling.getStackRemaining());
          playbackOperations.layerRemaining = recordScheduling("getLayeredFramesRemaining",
            operation => scheduling.getLayeredFramesRemaining(operation.slot));
          playbackOperations.walkFramesBackwards = recordScheduling("walkFramesBackwards",
            operation => scheduling.walkFramesBackwards(activeStack(), operation.count));
          playbackOperations.petScriptCallback = operation => evaluate(actor, operation.type, operation.parameter);
          playbackOperations.baseScriptCallback = recordScheduling("baseScriptCallback",
            operation => callbacks.handleBaseCallbacks(operation.type, operation.parameter));
          if (snapshot.useNativePrimaryActions) {
            primaryActions = { evaluations: [], diagnostics: [] };
            const recordPrimary = (name, work) => (...args) => {
              const result = work(...args);
              primaryActions.evaluations.push({ name, args: structuredClone(args), result,
                actorFields: executionSnapshot(), stackReset: structuredClone(actor.stackReset) });
              return result;
            };
            const primaryWorld = {
              ...schedulingWorld,
              getPrimaryActionWords: getActionWords,
              queueStackWords: (_actor, words) => nativeQueue.queueStackWords(words),
              pushPrimaryScript: (_actor, words, offset, length, destination) =>
                nativeQueue.pushScript(words, length, destination, offset),
              pushStackList: () => scheduling.pushStackList(),
              walkFramesBackwards: (_actor, stack, count) => scheduling.walkFramesBackwards(stack, count),
              primaryActionDiagnostic: (_actor, code, detail) => {
                primaryActions.diagnostics.push({ code, detail: structuredClone(detail) });
                requests.push({ name: "primaryActionDiagnostic", args: [code, structuredClone(detail)] });
              },
            };
            const transitions = createNativeActionTransitions(actor, primaryWorld);
            const stored = createNativeStoredActions(actor, primaryWorld);
            const pushStored = recordPrimary("pushStoredAction", (...args) => stored.pushStoredAction(...args));
            primaryWorld.pushStoredAction = primaryWorld.virtualPushStoredAction = (_actor, ...args) => pushStored(...args);
            const transitionToState = recordPrimary("pushTransitionToNeutralPos",
              state => transitions.pushTransitionToNeutralPos(state));
            const transitionToAction = recordPrimary("pushTransitionToAction",
              action => transitions.pushTransitionToAction(action));
            primaryWorld.pushTransitionToNeutralPos = (_actor, state) => transitionToState(state);
            primaryWorld.pushTransitionToAction = (_actor, action) => transitionToAction(action);
            const commands = createNativePrimaryActionCommands(actor, primaryWorld);
            commandWorld.enablePrimaryActions = true;
            commandWorld.nextRandom = nextRandom;
            commandWorld.executePrimaryActionCommand = (_actor, opcode, readOperand, value) => {
              const result = commands.execute(opcode, readOperand, value);
              if (result) primaryActions.evaluations.push({ name: "primaryActionCommand", opcode });
              return result;
            };
            playbackOperations.pushStoredAction = operation => pushStored(operation.action, operation.baseFrame, operation.flag);
            playbackOperations.transitionToState = operation => transitionToState(operation.state);
            playbackOperations.transitionToAction = operation => transitionToAction(operation.action);
            playbackOperations.suppressAutoTransition = recordPrimary("suppressNextAutoTransition",
              () => stored.suppressNextAutoTransition());
            playbackOperations.dialogElements = recordPrimary("getNumDialogElements",
              operation => stored.getNumDialogElements(operation.action));
            playbackOperations.buildTransition = recordPrimary("buildTransition", operation => {
              const success = transitions.buildTransition(operation.output, operation.from, operation.to);
              return { success, output: [...operation.output] };
            });
            if (snapshot.useNativeGazeDialog) {
              gazeDialog = { evaluations: [] };
              const gazeInputs = snapshot.runtimeInputs?.gazeDialog;
              const observe = (name, work) => (...args) => {
                const result = work(...args);
                gazeDialog.evaluations.push({ name, args: args.map(value =>
                  value === actor ? "actor" : structuredClone(value)), result });
                return result;
              };
              const selectedSprite = (receiver, selector) => {
                if (snapshot.useNativeSpatialPlayback) return resolveNativeSprite(receiver, selector);
                const selectors = gazeInputs?.spriteSelectors?.[label(receiver)];
                if (!selectors || !Object.hasOwn(selectors, selector)) {
                  throw new Error(`Native gaze/dialog requires sprite selector ${selector} for ${label(receiver)}.`);
                }
                const key = selectors[selector];
                sprite(key);
                return key;
              };
              const dialogInstances = new Map();
              const dialogFor = receiver => {
                if (!dialogInstances.has(receiver)) {
                  const queue = receiver === actor ? nativeQueue : createNativeScriptQueue(receiver, {});
                  dialogInstances.set(receiver, createNativeDialogCoordination(receiver, {
                    resolveStackRand: (_actor, stack) => resolveRand(stack),
                    getStackVerbOperandCount: (_actor, opcode) => operands.getStackVerbOperandCount(opcode),
                    skipStackOperands: (_actor, stack, count) => operands.skipStackOperands(stack, count),
                    queueStackWords: (_actor, words) => queue.queueStackWords(words),
                    resolveScriptSprite: (a, selector) => sprite(selectedSprite(a, selector)),
                    notifyDialogPeer: (sender, peer) => notifyNativeDialog(sender, peer),
                  }));
                }
                return dialogInstances.get(receiver);
              };
              notifyNativeDialog = (sender, peer) => {
                dialogFor(peer).stopWaitingForOtherPet(sender);
                gazeDialog.evaluations.push({ name: "stopWaitingForOtherPet", sender: label(sender), receiver: label(peer),
                  actorFields: structuredClone(peer.execution), stackReset: structuredClone(peer.stackReset) });
                requests.push({ name: "notifyStackPlaybackOtherPet", args: [label(sender), label(peer)], projected: true });
              };
              const targets = createNativeGazeTargets(actor, {
                getGazeDrawRect: () => frameLifecycle.drawRect,
                getGazeBallOffset: geometry.getGazeBallOffset,
                setEyesTarget: (_actor, point) => targets.setEyesTarget(point),
              });
              const gaze = createNativeGazeCommands(actor, {
                resetHeadEyes: observe("resetHeadEyes", () => targets.resetHeadEyes()),
                resetEyes: observe("resetEyes", () => targets.resetEyes()),
                setHeadTarget: observe("setHeadTarget", (_actor, point, side) => targets.setHeadTarget(point, side)),
                setEyesTarget: observe("setEyesTarget", (_actor, point) => targets.setEyesTarget(point)),
                resolveGazeSprite: selectedSprite,
                nextRandom,
                getShlGlobals: () => gazeInputs?.globals,
                getGazeReferenceHead: (_actor, target) => gazeInputs?.referenceHeads?.[target],
                attachGazeReference: (_actor, base, target) => gaze.attachReference(base, target),
                detachGazeReference: (_actor, base) => gaze.detachReference(base),
                attachExternalReference: (_actor, id, target) => gaze.attachExternalReference(id, target),
                detachExternalReference: (_actor, id) => gaze.detachExternalReference(id),
              });
              frameWorld.enableGazeDialog = commandWorld.enableGazeDialog = true;
              commandWorld.executeGazeDialogCommand = (_actor, opcode, readOperand, context) => {
                const handled = gaze.execute(opcode, readOperand, context)
                  || dialogFor(actor).execute(opcode, readOperand, context);
                if (handled) gazeDialog.evaluations.push({ name: "command", opcode });
                return handled;
              };
              frameWorld.getFrameUpdateBlendFrames = () => actor.stackReset.capturedValues;
              frameWorld.frameUpdatePointC0 = observe("setTargetLocation", (_actor, point) => targets.setTargetLocation(point));
              frameWorld.frameUpdatePointC4 = observe("setHeadTarget", (_actor, point, side) => targets.setHeadTarget(point, side));
              frameWorld.frameUpdatePointC8 = observe("setEyesTarget", (_actor, point) => targets.setEyesTarget(point));
              frameWorld.getFrameUpdateTargetRect = observe("makeFocusRectBall", geometry.makeFocusRectBall);
              frameWorld.getFrameUpdateHoldPoint = (_actor, target) => target === actor
                ? frameLifecycle.holdPoint : inputs?.holdPoints?.[typeof target === "string" ? target : label(target)];
              playbackOperations.stopWaitingForOtherPet = operation =>
                notifyNativeDialog(sprite(operation.sender), sprite(operation.receiver));
              if (snapshot.useNativeSpatialPlayback) {
                spatialPlayback = { evaluations: [], referenceLifetimes: [], rawFrameLifetimes: [] };
                const spatialInputs = snapshot.runtimeInputs?.spatialPlayback;
                const liveReferences = new Set(), liveArrays = new Set(), leases = new Map();
                let nextReference = 0;
                const allocateReference = (receiver, purpose) => {
                  const id = `@selector:${nextReference++}`, nodes = actor.scriptReferences?.nodes;
                  if (!nodes || Object.hasOwn(nodes, id)) throw new Error("Native spatial playback requires a free temporary reference ID.");
                  nodes[id] = { field4: id, field8: id, fieldc: null };
                  liveReferences.add(id);
                  spatialPlayback.referenceLifetimes.push({ name: "allocate", receiver: label(receiver), purpose, id });
                  return id;
                };
                const selectors = new Map();
                const selectorFor = receiver => {
                  if (!selectors.has(receiver)) selectors.set(receiver, createNativeSpriteSelectors(receiver, selectorWorld));
                  return selectors.get(receiver);
                };
                const selectorWorld = {
                  allocateScriptTemporaryReference: allocateReference,
                  readScriptReference: (_receiver, id) => {
                    if (!liveReferences.has(id)) throw new Error("Native spatial playback requires a live temporary reference.");
                    return actor.scriptReferences.nodes[id].fieldc;
                  },
                  assignScriptReference: (_receiver, id, key) => {
                    sprite(key);
                    if (!liveReferences.has(id)) throw new Error("Native spatial playback cannot assign a released reference.");
                    gaze.assignExternalReference(id, key);
                  },
                  releaseScriptTemporaryReference: (receiver, id, destruct) => {
                    if (!liveReferences.has(id)) throw new Error("Native spatial playback cannot release a reference twice.");
                    const node = actor.scriptReferences.nodes[id];
                    if (destruct) gaze.detachExternalReference(id);
                    else if (node.field4 !== id || node.field8 !== id || node.fieldc !== null) {
                      throw new Error("Native spatial playback cannot retire a linked reference without destruction.");
                    }
                    delete actor.scriptReferences.nodes[id];
                    liveReferences.delete(id);
                    spatialPlayback.referenceLifetimes.push({ name: "release", receiver: label(receiver), id, destruct });
                  },
                  allocateScriptCandidateArray: () => {
                    const array = { entries: [], count: 0 };
                    liveArrays.add(array);
                    return array;
                  },
                  enumerateSuitablePetCandidates: (receiver, array) => {
                    const observed = spatialInputs?.candidates?.[label(receiver)];
                    if (!observed || !Array.isArray(observed.entries) || observed.entries.length > 256) {
                      throw new Error("Native spatial playback requires at most 256 ordered candidate observations.");
                    }
                    for (const key of observed.entries) {
                      const id = allocateReference(receiver, "candidate");
                      selectorWorld.assignScriptReference(receiver, id, key);
                      array.entries.push(id);
                      array.count++;
                    }
                    return observed.available;
                  },
                  freeScriptCandidateArray: (_receiver, array, clearPointer) => {
                    if (!liveArrays.delete(array)) throw new Error("Native spatial playback cannot free a candidate array twice.");
                    if (clearPointer) array.entries = null;
                  },
                  getOtherSuitablePet: (receiver, output, chrz) => selectorFor(receiver).getOtherSuitablePet(output, chrz),
                  isScriptSpritePet: (_receiver, key) => spatialInputs?.petPredicates?.[key],
                  isScriptSpriteBusy: (_receiver, key) => spatialInputs?.busyPredicates?.[key],
                  getCursorSprite: () => { sprite("cursor"); return "cursor"; },
                  getCaseSprite: () => { sprite(spatialInputs?.caseSprite); return spatialInputs.caseSprite; },
                  getScriptSpriteRegistry: () => spatialInputs?.registry,
                  getScriptSprite: (_receiver, key) => sprite(key),
                };
                resolveNativeSprite = (receiver, token) => {
                  const result = selectorFor(receiver).getSpritePtrFromGenericType(token);
                  spatialPlayback.evaluations.push({ name: "spriteSelector", receiver: label(receiver), token, result });
                  return result;
                };
                const observedResources = actor.execution.field3080;
                const requireResources = resources => {
                  if (resources !== observedResources) throw new Error("Native spatial playback requires the observed Ballz receiver.");
                };
                const releaseFrame = (resources, frame, raw, root) => {
                  requireResources(resources);
                  const lease = leases.get(frame);
                  if (!lease || lease.raw !== raw || lease.count < 1) {
                    throw new Error("Native spatial playback requires a matching acquired raw frame.");
                  }
                  lease.count--;
                  spatialPlayback.rawFrameLifetimes.push({ name: "release", frame, root, count: lease.count });
                  if (lease.count === 0) leases.delete(frame);
                };
                const offsets = createNativeRawFrameOffsets(actor, {
                  acquireRawOffsetFrame: (_actor, resources, frame) => {
                    requireResources(resources);
                    const raw = rawCacheAccess ? rawCacheAccess.acquire(frame) : spatialInputs?.rawFrames?.[frame];
                    if (!raw) {
                      const error = new Error(`Native spatial playback raw frame ${frame} is absent (XApex error 0x24).`);
                      error.nativeCode = 0x24;
                      throw error;
                    }
                    const lease = leases.get(frame) ?? { raw, count: 0 };
                    lease.count++;
                    leases.set(frame, lease);
                    spatialPlayback.rawFrameLifetimes.push({ name: "acquire", frame, count: lease.count });
                    return raw;
                  },
                  getRawOffsetAlignment: (_actor, resources, from, to) => {
                    requireResources(resources);
                    return geometry.checkStackPlaybackAlignment(actor, from, to);
                  },
                  getRawOffsetData: (_actor, resources) => {
                    requireResources(resources);
                    return geometryWorld.getFrameGeometryData();
                  },
                  releaseRawOffsetRootFrame: (_actor, resources, frame, raw) => {
                    if (rawCacheAccess) rawCacheAccess.release(frame);
                    releaseFrame(resources, frame, raw, true);
                  },
                  releaseRawOffsetFrame: (_actor, resources, frame, raw) => {
                    if (rawCacheAccess) rawCacheAccess.release(frame);
                    releaseFrame(resources, frame, raw, false);
                  },
                });
                const rawOffset = (_actor, resources, from, to, ball) => {
                  const result = offsets.getRawOffset(resources, from, to, ball);
                  spatialPlayback.evaluations.push({ name: "rawOffset", from, to, ball, result });
                  return result;
                };
                const spatialCommands = createNativeSpatialCommands(actor, {
                  resolveSpatialSprite: selectedSprite,
                  assignSpatialReference: (_actor, base, target) => gaze.assignReference(base, target),
                  clearSpatialReference: (_actor, base) => gaze.clearReference(base),
                  getFrameRect: () => frameLifecycle.drawRect,
                  getStackPlaybackGlueBall: commandWorld.getStackPlaybackGlueBall,
                  getSpatialRawOffset: rawOffset,
                });
                commandWorld.enableSpatialPlayback = true;
                commandWorld.executeSpatialCommand = (_actor, opcode, readOperand, context) => {
                  const result = spatialCommands.execute(opcode, readOperand, context);
                  if (result) spatialPlayback.evaluations.push({ name: "command", opcode });
                  return result;
                };
                frameWorld.getFrameUpdateRawOffset = rawOffset;
                lightWorld.resolveLightFrameTarget = (_actor, raw) => raw === 0 ? null
                  : typeof raw === "string" ? sprite(raw) : raw;
                lightWorld.getSwingInputs = (_actor, target, point) => {
                  const hold = frameWorld.getFrameUpdateHoldPoint(actor, target);
                  if (!hold) throw new Error("Native spatial playback requires the swing target's hold point.");
                  point.x = hold.x; point.y = hold.y;
                };
                playbackOperations.spriteSelector = operation => resolveNativeSprite(sprite(operation.receiver), operation.token);
                playbackOperations.rawFrameOffset = operation =>
                  rawOffset(actor, actor.execution.field3080, operation.from, operation.to, operation.ball);
                playbackOperations.spatialResources = () => ({
                  liveReferences: [...liveReferences], liveCandidateArrays: liveArrays.size, liveRawFrames: [...leases.keys()],
                });
              }
            }
          }
        }
        const frameRequests = createNativeFrameRequests(actor, {
          ...layerWorld,
          getFrameRequestGlobals: () => layerInputs?.frameRequestGlobals,
        });
        const frameRequest = (name, method) => projected(name, (_actor, value) => {
          const result = method(value.drawRect);
          layeredPlayback.evaluations.push({ name });
          return result;
        });
        frameWorld.enableDeferredFrameRequests = true;
        frameWorld.processFrameUpdateAlignRequest = frameRequest("processFrameUpdateAlignRequest",
          frameRequests.processAlignRequest);
        frameWorld.initializeFrameUpdateAlignment = frameRequest("initializeFrameUpdateAlignment",
          frameRequests.initializeAlignRequest);
        frameWorld.initializeFrameUpdateThrow = frameRequest("initializeFrameUpdateThrow",
          frameRequests.initializeThrowRequest);
        for (const [op, name] of [["processAlignment", "processFrameUpdateAlignRequest"],
          ["initializeAlignment", "initializeFrameUpdateAlignment"], ["initializeThrow", "initializeFrameUpdateThrow"]]) {
          playbackOperations[op] = () => frameWorld[name](actor, { drawRect: frameLifecycle.drawRect });
        }
      }
      const update = createNativeFrameUpdate(actor, frameWorld);
      playbackOperations.frameStep = () => update.popScript();
      playbackOperations.lightFrame = () => light.popScriptLight();
      playbackOperations.holdFrame = () => light.popScriptOnHoldPoint();
      playbackOperations.swing = () => light.updateSwing();
      playbackOperations.advanceReference = operation => reference.advanceToNextBallState(operation.increment);
      playbackOperations.invalidateBallState = () => reference.invalidateBallState();
      playbackOperations.initBallStates = () => reference.initBallStates();
    }
    playbackOperations.scriptStep = operation => commandStep.stepCommands(operation.context);
    playbackOperations.fudgerTick = operation => stepFudger(actor, operation.offset, operation.input);
    playbackOperations.fudgerPass = () => pass.updateFudgers();
    playbackOperations.saveStack = () => saveNativeStackState(activeStack());
    playbackOperations.restoreStack = () => restoreNativeStackState(activeStack());
    playbackOperations.queueScript = operation => nativeQueue.queueStackWords(operation.words);
    playbackOperations.fudgerControl = operation => {
      if (!Object.hasOwn(controls, operation.method) || !Array.isArray(operation.args) || operation.args.length > 5) {
        throw new Error("Native playback requires a known Fudger control method and at most five args.");
      }
      return controls[operation.method](operation.offset, ...operation.args);
    };
  }
  const epochSamples = [];
  const learning = snapshot.useNativeRewardLearning ? createTugRewardLearning(actor, snapshot.personality?.associations, {
    getActiveGoal: world.getActiveGoal, getEmptySprite: world.getEmptySprite,
    getControlSprite: world.getControlSprite, getInstanceId: value => value.field3694,
    getRegisteredGoal: index => {
      if (!Array.isArray(snapshot.registeredGoals) || snapshot.registeredGoals.length > 65536) {
        throw new Error("Reward learning requires at most 65536 registered goal observations.");
      }
      return snapshot.registeredGoals[index];
    },
  }, nextRandom, () => { epochSamples.push(snapshot.epochSeconds); return snapshot.epochSeconds; }) : null;
  if (learning) world.handleRewarded = (_actor, primary, secondary, fixedStrength, banner) => {
    if (fixedStrength !== true || banner !== false) throw new Error("Only the fixed-strength tug reward path is implemented.");
    requests.push({ name: "handleRewarded", args: [_actor, primary, secondary, fixedStrength, banner].map(label),
      projected: true });
    learning.handleTugReward(primary, secondary);
  };
  const driver = createTugExecution(actor, world, nextRandom);
  for (const operation of snapshot.operations) {
    if (!operation || !["goal", "plan", "goto"].includes(operation.op) &&
        !Object.hasOwn(playbackOperations, operation.op)) throw new Error("Unknown execution operation.");
    for (const [field, token] of [["status", plan], ["goalStatus", goal]]) {
      if (Object.hasOwn(operation, field)) {
        if (!isSignedInteger(operation[field])) throw new Error(`Execution operation requires signed ${field}.`);
        token.status = operation[field];
      }
    }
    if (operation.op === "goal") driver.executeGoal(goal);
    else if (operation.op === "goto") driver.setupGoToStep(plan, operation.position);
    else if (operation.op === "plan") driver.updatePlan(plan);
    else {
      requests.push({ name: operation.op, args: [structuredClone(operation)], projected: true });
      const result = playbackOperations[operation.op](operation);
      playback.evaluations.push({ operation: structuredClone(operation), result,
        actorFields: executionSnapshot(), stackReset: structuredClone(actor.stackReset),
        fudgers: structuredClone(actor.fudgers) });
    }
    frames.push({ operation, goalStatus: goal.status, plan: { ...plan, primary: label(plan.primary),
      secondary: label(plan.secondary) }, requests: requests.length, randomSamples: randomSamples.length,
      ...(actionSetup ? { actorFields: executionSnapshot(),
        actionReferences: structuredClone(snapshot.actionReferences) } : {}),
      ...(actionRuntime ? { stateMachine: structuredClone(actor.stateMachine),
        stackReset: structuredClone(actor.stackReset) } : {}),
      ...(stackMachinery ? { fudgers: structuredClone(actor.fudgers) } : {}) });
  }
  if (primaryActions) {
    primaryActions.lastScriptIndices = Object.fromEntries(Object.entries(snapshot.sprites)
      .filter(([, value]) => Array.isArray(value?.stackReset?.lastScriptIndices))
      .map(([name, value]) => [name, structuredClone(value.stackReset.lastScriptIndices)]));
  }
  if (gazeDialog) {
    gazeDialog.sprites = Object.fromEntries(Object.entries(snapshot.sprites)
      .filter(([, value]) => value.execution)
      .map(([name, value]) => [name, { actorFields: executionSnapshot(value.execution),
        stackReset: structuredClone(value.stackReset), scriptReferences: structuredClone(value.scriptReferences) }]));
  }
  return { goal, actorFields: executionLifecycle ? executionSnapshot() : actor.execution, frames, requests, randomSamples, trace: driver.trace,
    contextCalls: context.calls, spatialCalls: spatial.calls, actionSetup, actionRuntime, stackMachinery, playback, frameLifecycle, layeredPlayback, actionScheduling, primaryActions, gazeDialog, spatialPlayback, soundPlayback, resourceLifecycle, rawFrameCache, rawFrameModification, baseBallSizes,
    frameSizing,
    rewardLearning: learning ? { evaluations: learning.evaluations, associations: learning.associations,
      preferences: learning.preferences(), epochSamples } : null,
    boundary: snapshot.useNativeExecutionCartesianPose
      ? "Opt-in current/next Cartesian operations and frame-geometry callbacks read and write live execution DWORDs/packed bytes. Retained pointers are registered lifecycle object identities; report-only retainedToken records are not runtime pointers. Native invalidate/advance, reference-capacity growth and cache bounds share that state. The host bounds retained allocations to 1024 records; playroom bootstrap, resource discovery and autonomous scheduling remain outside this bounded host."
      : snapshot.useNativeActorCache && frameSizing?.cartesian?.initialization
      ? "Native SetupBallzCache allocates four frame buffers and byte-backed raw scratch before added-ball initialization. Cartesian caching, difference/blend composition, sizing and rebuilds use those allocations. Native XMemory construction/allocation/locking runs over bounded browser storage and handles; original actor resource discovery and autonomous scheduling remain separate."
      : frameSizing?.cartesian?.initialization
      ? "Native BallFrameEx construction, added-ball initialization and clothing-change rebuild ordering feed the Cartesian pipeline. The forced group-zero morph and fatness reset are native; texture reloads remain explicit observations. Whole XBallz/resource construction and actor scheduling remain separate."
      : frameSizing?.cartesian?.lifecycle
      ? "Native retained-vector copying, reference linking, geometry buffer resizing/zeroing and explicit cache invalidation surround Cartesian composition and bounds. Browser storage and resource-address resolution are bounded host adapters; live playroom rendering, mutation-trigger scheduling and physics remain separate."
      : frameSizing?.cartesian
      ? "Native four-slot Cartesian caching composes difference/blend frames, species legs, added/head/tilt poses, sizing and bounds before balanced raw release. Frame storage and retained-object copy/link callbacks are explicit host observations, not native allocation or retained-object contents. This contained inspector does not yet drive playroom rendering or physics."
      : frameSizing?.poseEvaluations
      ? "Native species leg extensions, added-record composition, added projections, head rotation and automatic tilt feed initial and dynamic sizing without changing cached raw frames. The adapter initializes scratch storage. Frame blending, the four-slot pose cache, full Cartesian orchestration, native allocation/I/O, rendering and physics remain external."
      : frameSizing
      ? "Native fatness offsets, the Cartesian initial-size/transform pass and dynamic frame radii consume initialized BHD sizes and cached BDT changes. Added geometry and BallState inputs are explicit observations; cached raw points are not transformed in place. Earlier pose composition, full Cartesian orchestration, native allocation/I/O, rendering and physics remain external."
      : baseBallSizes
      ? "Packed BHD observations populate the shared empty-cache directory and native FirstTimeBallMods changes live base sizes. Packed BDT trailers expose ordered size-change records; coordinate modifiers still share cached frames. This adapter is not the native BHD file loader. Per-frame radius application, low-level allocation/I/O, rendering and physics remain external."
      : rawFrameModification
      ? "Native cat/dog body, legs, face, head, ears and feet modifications, Move/Project and heading generation operate in species-stage order on shared decoded cache data. This inspector does not substitute immutable preview transforms. Low-level file/memory operations, Cartesian pose generation, rendering and physics remain external."
      : rawFrameCache
      ? "Native raw-frame cache acquisition, load validation, typed-error cleanup/remapping, group accounting and ordered release share the live resource registry and downloaded-node destruction. File contents, raw-data modification and low-level memory operations remain explicit observations. Allocator-constructor unwinding, native diagnostics, resource decompression, rendering and physics remain external."
      : resourceLifecycle
      ? "Native action completion unloads downloaded scripts, restores original action tables, destroys frame-data nodes and repairs missing frame references on cloned live state. Shared frame lookup, geometry and raw offsets see the same ring. Lower-level memory allocation/deletion callbacks remain observed; archive downloading, rendering, pose generation and physics remain external."
      : soundPlayback
      ? "Native sound gates, names, effect conversion, cache selection and handle validation update cloned state. Native sound diagnostics are explicit. File loads and cold-backend cache writes are supplied observations; this probe emits no audio and does not emulate DirectSound allocation. Spatial pose generation, rendering and physics remain external."
      : spatialPlayback
      ? "Native sprite/peer selection, spatial commands, swing references and raw-frame offsets operate on cloned live state. Temporary references and raw-frame leases are released in native order. Candidate enumeration, singleton/registry inputs, raw frames and Cartesian poses are explicit observations; resource decompression, x87 equivalence, rendering and physics remain external."
      : gazeDialog
      ? "Native look commands, body/head/eye targets, focus geometry and dialog handoff mutate cloned references, controllers and peer queues. Selector/global inputs, Cartesian poses, blend offsets and stack allocations remain explicit observations. Bit-for-bit x87 floating-point equivalence, scene rendering, positional prediction, audio and contact physics are not claimed."
      : primaryActions
      ? "Native primary stored-action loading, transitions, call/store/recall and action-entry state change cloned queues and actor fields. Script resources, transition records and stack allocations are explicit observations. Downloaded-action residency, unsupported commands, dialog peer effects, positional prediction, audio output, generated geometry and physics remain external."
      : actionScheduling
      ? "Native primary blocks, pet/base callback dispatch, secondary action installation/restarts and stack scheduling helpers change cloned projections. Resource scripts and adult-sound/global inputs are explicit observations. Primary action installation, dialog peer effects, stack allocation, positional prediction, audio output, generated geometry and physics remain external."
      : layeredPlayback
      ? "Native primary controller commands, secondary queues, sound-request decoding and deferred frame requests change cloned projections. Audio output, secondary action-resource restarts, unsupported prediction callbacks, generated poses, rendering and contact physics remain external; unsupported primary commands still fail explicitly."
      : frameLifecycle
      ? "Native frame-state copying, requested-list selection, stack return, geometry arithmetic and supported update sequencing change cloned projections. Cartesian poses, raw-frame metadata and target observations remain supplied. Secondary interpretation, rendering, frame generation, constraints/contact physics, nonempty reference-resource management and unsupported primary branches remain external."
      : playback
      ? "Supported native command-core steps, Fudger controls/updates and stack snapshots change cloned state only. Full PopScript prefix/suffix, frame rendering, rectangle/reference updates, requested-list selection, added-ball morphing, animation, physics and automatic scheduling remain external."
      : stackMachinery
      ? `Native stack words, cursors, state bodies and Fudger setup update cloned projections. ${learning ? "Reward learning updates cloned memory. " : "Reward learning remains external. "}State handlers, queued-script playback, alignment stepping, animation, movement, attachment and UpdateGoals remain external.`
      : actionRuntime
      ? `Native reset/state bodies and execution readers update cloned projections. ${learning ? "Reward learning updates cloned memory. " : "Reward learning remains external. "}State handlers, stack compression/scheduling, alignment, animation, movement, attachment and UpdateGoals remain external requests.`
      : actionSetup
      ? `Native action setup updates cloned fields and logical references only. ${learning ? "Reward learning updates cloned memory. " : "Reward learning remains external. "}Action-stack execution, state transitions, movement, attachment, cleanup and UpdateGoals scheduling remain external.`
      : learning
      ? "Reward learning updates cloned memory only. Movement, animation, cleanup and UpdateGoals scheduling remain external."
      : "Explicit control calls only. Requests do not execute movement, animation, reward learning, cleanup or UpdateGoals scheduling." };
}
