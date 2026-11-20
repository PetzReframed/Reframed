import { isSignedInteger, isShort, isGuidHex, resolveSpriteTarget, validateGoalAssociations,
  lookupSpriteAssociation } from "./goal-selection.js";
import { samplePercentChance } from "./pet-willingness.js";

export function reinforceAssociation(matrix, target, learningKey, strength, nextEpochSeconds) {
  validateGoalAssociations(matrix);
  const identity = target === null ? { id: -1, guidHex: "0".repeat(32) } : target;
  if (!identity || !isShort(identity.id) || !isGuidHex(identity.guidHex) || !isShort(learningKey) ||
      !isSignedInteger(strength) || typeof nextEpochSeconds !== "function") {
    throw new Error("Reinforcement requires a sprite identifier, short learning key, signed strength and epoch clock.");
  }
  const result = structuredClone(matrix);
  let spriteIndex = result.spriteKeys.findIndex(key =>
    key.id === identity.id && key.guidHex.toLowerCase() === identity.guidHex.toLowerCase());
  let goalIndex = result.goalKeys.findIndex(key => key.id === learningKey);
  const createdSprite = spriteIndex === -1, createdGoal = goalIndex === -1;
  if (createdSprite) {
    spriteIndex = result.spriteKeys.length;
    result.spriteKeys.push({ id: identity.id, guidHex: identity.guidHex.toLowerCase(), indices: [] });
  }
  if (createdGoal) {
    goalIndex = result.goalKeys.length;
    result.goalKeys.push({ id: learningKey, indices: [] });
  }
  const sprite = result.spriteKeys[spriteIndex], goal = result.goalKeys[goalIndex];
  const goalIndices = new Set(goal.indices);
  let index = sprite.indices.find(value => goalIndices.has(value));
  const createdCell = index === undefined;
  const before = createdCell ? null : result.values[index];
  const after = Math.max(-100, Math.min(100, createdCell ? strength : (before + strength) | 0));
  if (createdCell) {
    index = result.values.length;
    sprite.indices.push(index); goal.indices.push(index);
    result.values.push(after); result.timestamps.push(0);
  } else result.values[index] = after;
  validateGoalAssociations(result);
  const timestamp = nextEpochSeconds();
  if (!isSignedInteger(timestamp)) throw new Error("Reinforcement epoch seconds must be a signed 32-bit integer.");
  result.timestamps[index] = timestamp;
  return { associations: result, change: { identity: { ...identity }, learningKey, strength,
    spriteIndex, goalIndex, index, createdSprite, createdGoal, createdCell, before, after, timestamp } };
}

// Only the (positive=true, fixedStrength=true, banner=false) tug reward path.
export function createTugRewardLearning(actor, associations, world, nextRandom, nextEpochSeconds) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet") throw new Error("Tug reward learning requires a pet owner.");
  let matrix = structuredClone(associations), remaining = 512;
  const evaluations = [], updates = [];
  const enter = () => {
    if (--remaining < 0) throw new Error("Tug learning exceeds the 512-entry control budget.");
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Tug learning requires ${name}.`);
    return world[name](...args);
  };
  const sprite = (name, ...args) => {
    const value = call(name, ...args); resolveSpriteTarget(value); return value;
  };
  const registered = id => {
    if (!isSignedInteger(id)) throw new Error("Tug learning requires a signed goal ID.");
    const value = id < 0 ? null : call("getRegisteredGoal", id);
    if (!value) throw new Error("Native reinforcement would dereference a null registered goal.");
    return value;
  };
  const instanceId = value => {
    const id = call("getInstanceId", value);
    if (!isShort(id)) throw new Error("Tug learning requires signed short field3694, not a class ID fallback.");
    return id;
  };
  const freshToken = (primary, secondary = null) => ({ id: -1, primary, secondary, plan: { primary: null } });
  function reinforceToken(token, source, changes) {
    enter();
    const copy = { id: token.id, primary: token.primary, secondary: token.secondary };
    if (!isSignedInteger(copy.id)) throw new Error("Tug learning requires a signed goal ID.");
    for (const field of ["primary", "secondary"]) {
      let target = copy[field];
      resolveSpriteTarget(target);
      if (target !== null && (target === sprite("getEmptySprite") || instanceId(target) === instanceId(actor))) target = null;
      const learningKey = copy.id === -1 ? 20000 : registered(copy.id).learningKey;
      const projected = reinforceAssociation(matrix, resolveSpriteTarget(target), learningKey, 1, nextEpochSeconds);
      matrix = projected.associations;
      const change = { source, field, ...projected.change };
      changes.push(change); updates.push(change);
    }
  }
  function learn(token, source, result) {
    enter();
    if (!token || !isSignedInteger(token.id)) throw new Error("Tug learning requires an active goal with a signed ID.");
    let enabled = true;
    if (token.id !== -1) {
      const value = registered(token.id).field16;
      if (!Number.isInteger(value) || value < 0 || value > 255) throw new Error("Registered goal requires byte field16.");
      enabled = value !== 0;
    }
    result.learning.push({ source, id: token.id, main: enabled ? "reinforced" : "goal-disabled" });
    if (enabled) reinforceToken(token, source, result.changes);
    if (!token.plan || !Object.hasOwn(token.plan, "primary")) throw new Error("Tug learning requires the embedded plan primary.");
    const planPrimary = token.plan.primary;
    const control = sprite("getControlSprite", actor);
    if (control !== null && control !== planPrimary) reinforceToken(freshToken(control), `${source}-control`, result.changes);
  }
  function handleTugReward(primary, secondary) {
    enter();
    resolveSpriteTarget(primary); resolveSpriteTarget(secondary);
    const result = { reason: "empty-targets", gate: null, learning: [], changes: [] };
    if (primary === sprite("getEmptySprite") && secondary === sprite("getEmptySprite")) {
      evaluations.push(result); return result;
    }
    result.gate = samplePercentChance(95, nextRandom);
    if (result.gate.passed) {
      result.reason = "chance95-skipped";
    } else {
      result.reason = "reinforced";
      learn(call("getActiveGoal"), "active", result);
      learn(freshToken(primary, secondary), "temporary", result);
    }
    evaluations.push(result);
    return result;
  }
  function preferences() {
    const seen = new Set(), result = [];
    for (const { identity } of updates) {
      const key = `${identity.id}:${identity.guidHex.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ identity: { ...identity }, association: lookupSpriteAssociation(matrix, identity) });
    }
    return result;
  }
  return { handleTugReward, evaluations, preferences, get associations() { return matrix; } };
}
