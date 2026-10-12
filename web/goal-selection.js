const MAX_TOTAL = 0x7ffffffe;
const MAX_CANDIDATES = 4096;
const isSignedInteger = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
const isShort = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
const isGuidHex = value => typeof value === "string" && /^[0-9a-f]{32}$/i.test(value);
export const ASSOCIATION_ITEM_LIMIT = 65536;

export const BEHAVIOR_TRAIT_NAMES = Object.freeze([
  "Liveliness", "Playfulness", "Independence", "Confidence", "Naughtiness", "Acrobaticness",
  "Patience", "Kindness", "Nurturing", "Finickiness", "Intelligence", "Messiness", "Quirkiness",
  "Insanity", "Constitution", "Metabolism", "Dogginess", "LoveDestiny", "Fertility", "LoveLoyalty",
  "Libido", "OffspringSex",
]);

export function stepBehaviorValue(state, nextMilliseconds) {
  if (!state || !isSignedInteger(state.base) || !isSignedInteger(state.modifier) ||
      !Number.isInteger(state.period) || state.period < 1 || state.period > 71582788 ||
      !Number.isInteger(state.stamp) || state.stamp < 0 || state.stamp > 0xffffffff ||
      !Number.isInteger(state.flag12) || state.flag12 < 0 || state.flag12 > 255 ||
      typeof nextMilliseconds !== "function") {
    throw new Error("Behavior value requires signed base/modifier, period 1..71582788, unsigned stamp, byte flag12 and a clock callback.");
  }
  const next = { ...state };
  let tick = null, steps = 0, updated = false;
  if (next.flag12 === 0 && next.modifier !== 0) {
    const milliseconds = nextMilliseconds();
    if (!Number.isInteger(milliseconds) || milliseconds < 0 || milliseconds > 0xffffffff) {
      throw new Error("Behavior clock sample must be an unsigned 32-bit millisecond value.");
    }
    tick = Math.floor(milliseconds / 17);
    if (next.stamp < tick) {
      const duration = next.period * 60;
      steps = Math.floor((tick - next.stamp) / duration);
      if (next.modifier > 0) {
        next.modifier = steps > next.modifier ? 0 : next.modifier - steps;
      } else {
        // NEG and the following signed comparison retain the native INT_MIN edge case.
        const magnitude = (-next.modifier) | 0;
        next.modifier = steps > magnitude ? 0 : (next.modifier + steps) | 0;
      }
      next.stamp = (tick + duration) >>> 0;
      updated = true;
    }
  }
  return { state: next, value: (next.base + next.modifier) | 0, tick, steps, updated };
}

export function readBehaviorTrait(state, nextMilliseconds) {
  const usedDefault = state === null;
  const source = stepBehaviorValue(usedDefault
    ? { base: 50, modifier: 0, period: 60, stamp: 0, flag12: 0 }
    : state, nextMilliseconds);
  // GetTraitValue2 default-constructs its local; assignment does not copy the source stamp.
  const local = stepBehaviorValue({ ...source.state, stamp: 0 }, nextMilliseconds);
  return { value: local.value, usedDefault, source, local };
}

export function map0To100ToRange(value, first, last) {
  if (![value, first, last].every(isSignedInteger)) {
    throw new Error("Range mapping requires a signed 32-bit value and two signed 32-bit endpoints.");
  }
  const lower = Math.min(first, last);
  const span = (Math.max(first, last) - lower) | 0;
  const fraction = value * 0.01;
  const ratio = last > first ? fraction : 1 - fraction;
  // Retain native 53-bit operation order and truncate to EAX before the integer addition.
  const offset = Math.trunc(ratio * span) | 0;
  return (offset + lower) | 0;
}

export function mapTraitToRange(state, first, last, nextMilliseconds) {
  if (![first, last].every(isSignedInteger)) {
    throw new Error("Range mapping requires two signed 32-bit endpoints.");
  }
  const trait = readBehaviorTrait(state, nextMilliseconds);
  return { value: map0To100ToRange(trait.value, first, last), trait };
}

export function validateGoalAssociations(matrix) {
  const arrays = matrix && [matrix.spriteKeys, matrix.goalKeys, matrix.values, matrix.timestamps];
  if (!arrays || !arrays.every(Array.isArray) || matrix.values.length !== matrix.timestamps.length) {
    throw new Error("Association matrix requires sprite/goal keys and equally sized value/timestamp arrays.");
  }
  let items = arrays.reduce((sum, array) => sum + array.length, 0);
  function budget() {
    if (items > ASSOCIATION_ITEM_LIMIT) throw new Error("Association matrix exceeds the 65536-item inspection budget.");
  }
  budget();
  for (const [keys, sprite] of [[matrix.spriteKeys, true], [matrix.goalKeys, false]]) {
    for (const key of Array.from(keys)) {
      if (!key || !isShort(key.id) || (sprite && !isGuidHex(key.guidHex)) || !Array.isArray(key.indices)) {
        throw new Error("Association keys require signed 16-bit IDs, index arrays and 16-byte sprite GUIDs.");
      }
      items += key.indices.length;
      budget();
      if (Array.from(key.indices).some(index => !Number.isInteger(index) || index < 0 || index >= matrix.values.length)) {
        throw new Error("Association key references an invalid value index.");
      }
    }
  }
  if (![...matrix.values, ...matrix.timestamps].every(isSignedInteger)) {
    throw new Error("Association values and timestamps must be signed 32-bit integers.");
  }
}

export function lookupGoalAssociation(matrix, goalCode, target) {
  validateGoalAssociations(matrix);
  if (!isShort(goalCode) || (target !== null && (!target || !isShort(target.id) || !isGuidHex(target.guidHex)))) {
    throw new Error("Association lookup requires a signed 16-bit goal key and an explicit sprite identifier or null target.");
  }
  const missing = { value: 0, timestamp: 0, indices: [] };
  const goal = matrix.goalKeys.find(key => key.id === goalCode);
  if (!goal) return missing;
  if (target !== null) {
    const sprite = matrix.spriteKeys.find(key => key.id === target.id && key.guidHex.toLowerCase() === target.guidHex.toLowerCase());
    if (!sprite) return missing;
    const goalIndices = new Set(goal.indices);
    const index = sprite.indices.find(candidate => goalIndices.has(candidate));
    return index === undefined ? missing : { value: matrix.values[index], timestamp: 0, indices: [index] };
  }
  if (!goal.indices.length) throw new Error("Native untargeted association lookup would divide by zero for this empty goal key.");
  let sum = 0, timestamp = 0;
  for (const index of goal.indices) {
    sum = (sum + matrix.values[index]) | 0;
    timestamp = Math.max(timestamp, matrix.timestamps[index]);
  }
  return { value: Math.trunc(sum / goal.indices.length) | 0, timestamp, indices: [...goal.indices] };
}

export function projectGoalAttitude(matrix, goalCode, target) {
  const association = lookupGoalAssociation(matrix, goalCode, target);
  // This getter compares against 22 freshly constructed don't-care values, so Similarity returns 50.
  const similarity = 50;
  const signedSum = (similarity + association.value) | 0;
  return { value: Math.max(0, Math.min(100, signedSum)), similarity, signedSum, association };
}

export function resolveGoalAssociationToken(goalCodes, token) {
  if (!Array.isArray(goalCodes) || goalCodes.length > ASSOCIATION_ITEM_LIMIT ||
      !Array.from(goalCodes).every(isShort)) {
    throw new Error("Goal registry requires at most 65536 signed 16-bit class codes in registration order.");
  }
  if (!token || !isSignedInteger(token.goalIndex) || token.goalIndex < -1 || token.goalIndex >= goalCodes.length) {
    throw new Error("Goal token index must be -1 or an existing registry index; native invalid-index dereferences are unsupported.");
  }
  const target = token.target;
  let identity = null;
  if (target !== null) {
    if (!target || !["empty", "pet", "object"].includes(target.kind)) {
      throw new Error("Goal token target requires explicit null, empty, pet or object classification.");
    }
    if (target.kind !== "empty") {
      if (!isShort(target.id) || (target.kind === "pet" && !isGuidHex(target.guidHex))) {
        throw new Error("Goal token target requires a signed 16-bit class ID and a 16-byte GUID for pets.");
      }
      identity = { id: target.id, guidHex: target.kind === "pet" ? target.guidHex.toLowerCase() : "0".repeat(32) };
    }
  }
  return { goalCode: token.goalIndex === -1 ? 20000 : goalCodes[token.goalIndex], target: identity };
}

export function randomSample(nextRandom) {
  const sample = nextRandom();
  if (!Number.isInteger(sample) || sample < 0 || sample > 32767) {
    throw new Error("Native MSVCRT rand sample must be an integer from 0 through 32767.");
  }
  return sample;
}

export function idleGoalFilter(age, searchContext, hasPrimaryTarget, hasSecondaryTarget) {
  if (!Number.isInteger(age) || age < 0 || age > 100 ||
      !Number.isInteger(searchContext) || searchContext < -0x80000000 || searchContext > 0x7fffffff ||
      typeof hasPrimaryTarget !== "boolean" || typeof hasSecondaryTarget !== "boolean") {
    throw new Error("Idle eligibility requires age 0 through 100, a signed search context and two explicit target-presence flags.");
  }
  let reason = null;
  if (age < 6) reason = "newborn";
  else if (searchContext !== 3) reason = "search-context";
  else if (hasPrimaryTarget) reason = "primary-target";
  else if (hasSecondaryTarget) reason = "secondary-target";
  return { eligible: reason === null, filterValue: reason === null ? 50 : 0,
    priority: reason === null ? 75 : null, reason };
}

export function initialIdlePlan(species, shellField30, goalParameter, nextRandom) {
  if (!["cat", "dog"].includes(species) ||
      !Number.isInteger(shellField30) || shellField30 < -0x80000000 || shellField30 > 0x7fffffff ||
      !Number.isInteger(goalParameter) || goalParameter < -0x80000000 || goalParameter > 0x7fffffff ||
      typeof nextRandom !== "function") {
    throw new Error("Idle planning requires a cat/dog species, signed shell and goal fields, and a random provider.");
  }
  if (species === "cat" && (randomSample(nextRandom) >> 2) % 100 < 50) {
    return { planIndex: 12, parameters: null };
  }
  const unifiedAction = shellField30 === 0 ? 601 : goalParameter === 0 ? 389 : 390;
  return { planIndex: 53, parameters: [unifiedAction, goalParameter === 0 ? 1 : 0, 0] };
}

export function idleActionForSpecies(species, unifiedAction) {
  const mappings = {
    cat: { 389: 816, 390: 1565, 601: 1148 },
    dog: { 389: 260, 390: 1542, 601: 1235 },
  };
  if (typeof species !== "string" || !Object.hasOwn(mappings, species) || !Number.isInteger(unifiedAction) ||
      !Object.hasOwn(mappings[species], unifiedAction)) {
    throw new Error("Idle action mapping requires cat/dog and a verified idle unified action (389, 390 or 601).");
  }
  return mappings[species][unifiedAction];
}

export function goalRequestWeight(filterValue, attitude) {
  if (!Number.isInteger(filterValue) || filterValue < 0 || filterValue > MAX_TOTAL ||
      !Number.isInteger(attitude) || attitude < 0 || attitude > 100) {
    throw new Error("Goal weighting requires a non-negative signed filter value and an attitude from 0 through 100.");
  }
  // SearchGoals converts the attitude multiplier to an integer before IMUL.
  const multiplier = Math.trunc((attitude - 50) * .02 + 1);
  const weight = filterValue * multiplier;
  if (weight > MAX_TOTAL) throw new Error("Goal weight exceeds the supported non-overflowing native range.");
  return weight;
}

export function chooseGoalRequest(weights, nextRandom) {
  if (!Array.isArray(weights) || weights.length > MAX_CANDIDATES ||
      Array.from(weights).some(weight => !Number.isInteger(weight) || weight < 0 || weight > MAX_TOTAL) ||
      typeof nextRandom !== "function") {
    throw new Error("Goal selection requires at most 4096 non-negative signed weights and a native-random sample provider.");
  }
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (total > MAX_TOTAL) throw new Error("Goal weight total exceeds the supported non-overflowing native range.");
  if (total === 0) return { index: null, total, draw: null };
  const sample = randomSample(nextRandom);
  const draw = (sample >> 2) % (total + 1);
  let remaining = draw;
  for (let index = 0; index < weights.length; index++) {
    const weight = weights[index];
    // Native rand2 includes both ends; the first positive candidate owns zero.
    if (weight !== 0 && remaining <= weight) return { index, total, draw };
    remaining -= weight;
  }
  throw new Error("Native goal selection did not resolve a candidate.");
}
