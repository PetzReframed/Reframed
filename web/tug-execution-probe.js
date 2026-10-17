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
import { createNativeScriptQueue } from "./native-script-queue.js";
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

export function probeTugExecution(input) {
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
      evaluations.push({ name, args: args.map(label), fields: structuredClone(actor.execution),
        references: structuredClone(snapshot.actionReferences) });
    };
    actionSetup = { evaluations, references: snapshot.actionReferences };
  }
  let actionRuntime = null, stackMachinery = null, nativeQueue = null;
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
        getStackRawFrame: (_actor, _resources, frame) => snapshot.runtimeInputs?.rawFrames?.[frame],
        releaseStackRawFrame: (_actor, _resources, frame) => {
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
      evaluations.push({ name: "resetStack", args: [type, flags], fields: structuredClone(actor.execution),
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
      evaluations.push({ name: "newState", args: [state], fields: structuredClone(actor.execution),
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
  let frameLifecycle = null;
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
      getStackPlaybackOtherPet: () => sprite(supplied("otherPet")),
      notifyStackPlaybackOtherPet: (_actor, other) => {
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
      const reference = createNativeFrameReference(actor, {});
      let frameData = null;
      const geometry = createNativeFrameGeometry(actor, {
        getFrameGeometryResources: () => actor.execution.field3080,
        getFrameGeometryBallCount: () => actor.execution.field3080?.fieldc?.field184?.field8,
        getFrameGeometryDefaultGlueBall: () => actor.execution.field3080?.fieldc?.field184?.field322c,
        getFrameGeometryData: () => {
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
          const heading = inputs?.rawHeadings?.[frame];
          if (!isSignedInteger(heading)) throw new Error("Native frame lifecycle requires a raw heading observation.");
          node.field144[frame - node.field158] = heading;
          requests.push({ name: "loadFrameGeometryRawFrame", args: ["actor", frame], observation: true });
          return { frame };
        },
        releaseFrameGeometryRawFrame: (_actor, _node, frame) => {
          requests.push({ name: "releaseFrameGeometryRawFrame", args: ["actor", frame] });
        },
      });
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
          copyNativeBallStateRaw(actor.execution, destination, actor.execution, source, {});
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
      const update = createNativeFrameUpdate(actor, frameWorld);
      playbackOperations.frameStep = () => update.popScript();
      playbackOperations.lightFrame = () => light.popScriptLight();
      playbackOperations.holdFrame = () => light.popScriptOnHoldPoint();
      playbackOperations.swing = () => light.updateSwing();
      playbackOperations.advanceReference = operation => reference.advanceToNextBallState(operation.increment);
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
        actorFields: structuredClone(actor.execution), stackReset: structuredClone(actor.stackReset),
        fudgers: structuredClone(actor.fudgers) });
    }
    frames.push({ operation, goalStatus: goal.status, plan: { ...plan, primary: label(plan.primary),
      secondary: label(plan.secondary) }, requests: requests.length, randomSamples: randomSamples.length,
      ...(actionSetup ? { actorFields: structuredClone(actor.execution),
        actionReferences: structuredClone(snapshot.actionReferences) } : {}),
      ...(actionRuntime ? { stateMachine: structuredClone(actor.stateMachine),
        stackReset: structuredClone(actor.stackReset) } : {}),
      ...(stackMachinery ? { fudgers: structuredClone(actor.fudgers) } : {}) });
  }
  return { goal, actorFields: actor.execution, frames, requests, randomSamples, trace: driver.trace,
    contextCalls: context.calls, spatialCalls: spatial.calls, actionSetup, actionRuntime, stackMachinery, playback, frameLifecycle,
    rewardLearning: learning ? { evaluations: learning.evaluations, associations: learning.associations,
      preferences: learning.preferences(), epochSamples } : null,
    boundary: frameLifecycle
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
