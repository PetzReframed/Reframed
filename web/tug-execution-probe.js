import { createTugProbeSample } from "./tug-goal.js";
import { isSignedInteger, randomSample, resolveSpriteTarget } from "./goal-selection.js";
import { lookupSpriteAffinity } from "./sprite-relationships.js";
import { createNativeSpriteContext } from "./sprite-context.js";
import { createSpriteSpatialReaders } from "./sprite-scene.js";
import { createTugExecution, createTugPlanToken } from "./tug-execution.js";
import { createTugRewardLearning } from "./tug-reward.js";

export function createTugExecutionSample() {
  const source = createTugProbeSample();
  source.sprites.toy.scene.grabbing = "cursor";
  source.sprites.actor.execution = { field3e04: 20 };
  Object.values(source.sprites).forEach((value, index) => {
    if (value.kind !== "empty") value.field3694 = index + 1;
  });
  return { sprites: source.sprites, foodScene: source.foodScene, personality: source.personality,
    useNativeRewardLearning: false, epochSeconds: 1700000000, registeredGoals: [],
    goal: { id: -1, status: 0, stage: 0, field28: -1, flag138: 0, flag139: 0,
      primary: "toy", secondary: "cursor", plan: createTugPlanToken("toy", "cursor") },
    observations: { locomotionTargetReached: 1, mouthDistance: 19, shellField2b4: 640, rotation: -64 },
    randomSequence: [0],
    operations: [{ op: "goal" }, { op: "plan", goalStatus: 1 }, { op: "plan", status: 3 },
      { op: "plan" }, { op: "plan", status: 3 }, { op: "goal" }] };
}

export function probeTugExecution(input) {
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
    getField353c: value => value.scene?.field353c, getGrabable: value => value.scene?.grabable,
    predicate264: value => value.scene?.predicate264,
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
    getSpriteDrawRect: value => value.scene?.drawRect,
    getShellField2b4: () => snapshot.observations?.shellField2b4,
    getSpriteRotation: () => snapshot.observations?.rotation,
    getActiveGoal: () => goal, getEmptySprite: () => sprite("empty"),
    mapPlan: id => id, planCount: 107,
    getRegisteredPlan: id => {
      if (id !== 106) throw new Error(`Native plan ${id} is outside this tug execution probe.`);
      return (_actor, token) => driver.executeTugPlan(token);
    },
  });
  const requests = [], randomSamples = [], frames = [];
  const label = value => Object.entries(snapshot.sprites).find(([, entry]) => entry === value)?.[0] ?? value;
  for (const name of ["resetLocomoteVariables", "locomoteToSprite", "waitAndWatchSprite", "eyesMean",
    "userTugSprite", "handleRewarded", "bounceToRotation", "lookAtSprite", "pushEvent",
    "cleanUpAfterPreviousGoal", "updateGoals", "printOutGoals"]) {
    world[name] = (...args) => requests.push({ name, args: args.map(label) });
  }
  const nextRandom = () => {
    if (randomSamples.length >= snapshot.randomSequence.length) throw new Error("Execution randomSequence exhausted.");
    const raw = randomSample(() => snapshot.randomSequence[randomSamples.length]);
    randomSamples.push(raw); return raw;
  };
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
    if (!operation || !["goal", "plan", "goto"].includes(operation.op)) throw new Error("Unknown execution operation.");
    for (const [field, token] of [["status", plan], ["goalStatus", goal]]) {
      if (Object.hasOwn(operation, field)) {
        if (!isSignedInteger(operation[field])) throw new Error(`Execution operation requires signed ${field}.`);
        token.status = operation[field];
      }
    }
    if (operation.op === "goal") driver.executeGoal(goal);
    else if (operation.op === "goto") driver.setupGoToStep(plan, operation.position);
    else driver.updatePlan(plan);
    frames.push({ operation, goalStatus: goal.status, plan: { ...plan, primary: label(plan.primary),
      secondary: label(plan.secondary) }, requests: requests.length, randomSamples: randomSamples.length });
  }
  return { goal, actorFields: actor.execution, frames, requests, randomSamples, trace: driver.trace,
    contextCalls: context.calls, spatialCalls: spatial.calls,
    rewardLearning: learning ? { evaluations: learning.evaluations, associations: learning.associations,
      preferences: learning.preferences(), epochSamples } : null,
    boundary: learning
      ? "Reward learning updates cloned memory only. Movement, animation, cleanup and UpdateGoals scheduling remain external."
      : "Explicit control calls only. Requests do not execute movement, animation, reward learning, cleanup or UpdateGoals scheduling." };
}
