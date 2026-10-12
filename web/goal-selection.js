const MAX_TOTAL = 0x7ffffffe;
const MAX_CANDIDATES = 4096;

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
