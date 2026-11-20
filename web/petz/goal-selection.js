import { NATIVE_DEFAULT_GOAL_CODES, NATIVE_DEFAULT_GOAL_LIBRARY_ID } from "./native-goals.js";

const MAX_TOTAL = 0x7ffffffe;
const MAX_CANDIDATES = 4096;
export const isSignedInteger = value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff;
export const isShort = value => Number.isInteger(value) && value >= -32768 && value <= 32767;
export const isGuidHex = value => typeof value === "string" && /^[0-9a-f]{32}$/i.test(value);
export const ASSOCIATION_ITEM_LIMIT = 65536;

export const BEHAVIOR_TRAIT_NAMES = Object.freeze([
  "Liveliness", "Playfulness", "Independence", "Confidence", "Naughtiness", "Acrobaticness",
  "Patience", "Kindness", "Nurturing", "Finickiness", "Intelligence", "Messiness", "Quirkiness",
  "Insanity", "Constitution", "Metabolism", "Dogginess", "LoveDestiny", "Fertility", "LoveLoyalty",
  "Libido", "OffspringSex",
]);

function validateBehaviorValue(state, nextMilliseconds) {
  if (!state || !isSignedInteger(state.base) || !isSignedInteger(state.modifier) ||
      !Number.isInteger(state.period) || state.period < 1 || state.period > 71582788 ||
      !Number.isInteger(state.stamp) || state.stamp < 0 || state.stamp > 0xffffffff ||
      !Number.isInteger(state.flag12) || state.flag12 < 0 || state.flag12 > 255 ||
      typeof nextMilliseconds !== "function") {
    throw new Error("Behavior value requires signed base/modifier, period 1..71582788, unsigned stamp, byte flag12 and a clock callback.");
  }
}

export function stepBehaviorValue(state, nextMilliseconds) {
  validateBehaviorValue(state, nextMilliseconds);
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

export function lookupSpriteAssociation(matrix, target) {
  validateGoalAssociations(matrix);
  if (!target || !isShort(target.id) || !isGuidHex(target.guidHex)) {
    throw new Error("Sprite association lookup requires a signed 16-bit class ID and a 16-byte GUID.");
  }
  const sprite = matrix.spriteKeys.find(key =>
    key.id === target.id && key.guidHex.toLowerCase() === target.guidHex.toLowerCase());
  if (!sprite) return { value: 0, timestamp: 0, indices: [] };
  if (!sprite.indices.length) throw new Error("Native sprite association lookup would divide by zero for this empty sprite key.");
  let sum = 0, timestamp = 0;
  for (const index of sprite.indices) {
    sum = (sum + matrix.values[index]) | 0;
    timestamp = Math.max(timestamp, matrix.timestamps[index]);
  }
  return { value: Math.trunc(sum / sprite.indices.length) | 0, timestamp, indices: [...sprite.indices] };
}

export function createDefaultDataValue() {
  return { base: -1, field08: 0, flag12: 0, field0c: 100, flag10: 1, flag11: 0,
    modifier: 0, period: 60, stamp: 0 };
}

export function assignDataValue(destination, source, nextMilliseconds) {
  validateOverlapState(destination, nextMilliseconds);
  validateOverlapState(source, nextMilliseconds);
  if (!isSignedInteger(source.field0c) || ![source.flag10, source.flag11].every(value =>
    Number.isInteger(value) && value >= 0 && value <= 255)) {
    throw new Error("DataValue assignment requires signed field0c and byte flags10/11.");
  }
  const updated = stepBehaviorValue(source, nextMilliseconds);
  const value = updated.state;
  return { source: updated, state: { ...(destination === source ? value : destination),
    base: value.base, field08: value.flag12 === 0 ? value.field08 : destination.field08,
    flag12: value.flag12, field0c: value.field0c, flag10: value.flag10, flag11: value.flag11,
    modifier: value.modifier, period: value.period } };
}

export function createSpriteDescriptor(getAdjective) {
  if (typeof getAdjective !== "function") throw new Error("Sprite descriptor requires an adjective reader.");
  const read = index => {
    const value = getAdjective(index);
    if (!isSignedInteger(value)) throw new Error(`Sprite adjective ${index} must be a signed 32-bit integer.`);
    return value;
  };
  return Array.from({ length: 41 }, (_, index) => {
    const entry = createDefaultDataValue();
    if (index < 37) {
      entry.flag12 = index < 8 ? 1 : 0;
      if (read(index) !== -1) {
        const value = read(index);
        entry.base = index < 8 ? 1 << (value & 31) : value;
      }
    }
    return entry;
  });
}

function validateOverlapState(state, nextMilliseconds) {
  validateBehaviorValue(state, nextMilliseconds);
  if (!isSignedInteger(state.field08)) throw new Error("DataValue overlap requires a signed field08.");
}

function numericOverlap(value, field08, desiredValue, desiredField08) {
  const divisor = (field08 + desiredField08 + 1) | 0;
  const numerator = Math.imul(Math.abs((value - desiredValue) | 0), 100);
  if (divisor === 0 || (numerator === -0x80000000 && divisor === -1)) {
    throw new Error("Native trait overlap would fault on signed integer division.");
  }
  return Math.max(0, (100 - Math.trunc(numerator / divisor)) | 0);
}

export function overlapDataValues(receiver, desired, nextMilliseconds) {
  validateOverlapState(receiver, nextMilliseconds);
  validateOverlapState(desired, nextMilliseconds);
  const shared = receiver === desired;
  let left = stepBehaviorValue(receiver, nextMilliseconds).state;
  let right = shared ? left : { ...desired };
  let value = 50;
  if (left.base !== -1 && right.base !== -1) {
    if (left.flag12 !== 0) value = (left.base & right.base) !== 0 ? 100 : 0;
    else {
      // Overlap updates its receiver, then GetValue updates the desired value before the receiver again.
      right = stepBehaviorValue(right, nextMilliseconds).state;
      const desiredValue = (right.base + right.modifier) | 0;
      left = stepBehaviorValue(shared ? right : left, nextMilliseconds).state;
      if (shared) right = left;
      value = numericOverlap((left.base + left.modifier) | 0, left.field08,
        desiredValue, right.field08);
    }
  }
  return { value, receiver: left, desired: right };
}

export function descriptorSimilarity(left, right, nextMilliseconds) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length > 41 ||
      right.length > 41 || right.length < left.length) {
    throw new Error("Descriptor comparison requires at most 41 entries and a right entry for every left entry.");
  }
  for (const entry of [...left, ...right]) {
    validateOverlapState(entry, nextMilliseconds);
    if (!isSignedInteger(entry.field0c) || !Number.isInteger(entry.flag10) || entry.flag10 < 0 || entry.flag10 > 255) {
      throw new Error("Descriptor entries require signed field0c weights and byte flag10 modes.");
    }
  }
  const receiver = left.map(entry => ({ ...entry }));
  const desired = left === right ? receiver : right.map(entry => ({ ...entry }));
  const entries = [];
  let weightSum = 0, weightedSum = 0;
  for (let index = 0; index < receiver.length; index++) {
    const entry = receiver[index];
    if (entry.field0c === 0 || entry.base === -1 || desired[index].base === -1) continue;
    const overlap = overlapDataValues(entry, desired[index], nextMilliseconds);
    receiver[index] = overlap.receiver;
    desired[index] = overlap.desired;
    const scaled = Math.trunc(Math.imul(entry.field0c, overlap.value) / 100) | 0;
    const adjustedWeight = entry.flag10 === 2 ? (entry.field0c - scaled) | 0 : scaled;
    weightSum = (weightSum + adjustedWeight) | 0;
    weightedSum = (weightedSum + Math.imul(adjustedWeight, overlap.value)) | 0;
    entries.push({ index, overlap: overlap.value, adjustedWeight });
  }
  return { value: entries.length && weightSum > 0 ? Math.trunc(weightedSum / weightSum) | 0 : 50,
    weightSum, weightedSum, entries, receiver, desired };
}

export function matchSpriteAttitude(matrix, target, descriptor, desiredBase, desiredField08, nextMilliseconds) {
  if (!isSignedInteger(desiredBase) || !isSignedInteger(desiredField08)) {
    throw new Error("Sprite attitude matching requires signed desired base and field08 values.");
  }
  const attitude = projectSpriteAttitude(matrix, target, descriptor, nextMilliseconds);
  return { ...attitude,
    score: matchBehaviorTrait({ base: attitude.value, field08: 0, flag12: 0 }, desiredBase, desiredField08) };
}

export function projectSpriteAttitude(matrix, target, descriptor, nextMilliseconds) {
  const identity = resolveSpriteTarget(target);
  validateGoalAssociations(matrix);
  let similarity = 50, association = null, comparison = null;
  if (identity !== null) {
    if (target.kind === "object") {
      if (!Array.isArray(descriptor) || descriptor.length !== 41) {
        throw new Error("Object attitude matching requires all 41 sprite descriptor records.");
      }
      comparison = descriptorSimilarity(descriptor, createSpriteDescriptor(target.getAdjective), nextMilliseconds);
      similarity = comparison.value;
    }
    association = lookupSpriteAssociation(matrix, identity);
  }
  const signedSum = (similarity + (association === null ? 0 : association.value)) | 0;
  const value = Math.max(0, Math.min(100, signedSum));
  return { value, similarity, signedSum, association, comparison };
}

export function resolveGoalAssociationToken(goalCodes, token) {
  if (!Array.isArray(goalCodes) || goalCodes.length > ASSOCIATION_ITEM_LIMIT ||
      !Array.from(goalCodes).every(isShort)) {
    throw new Error("Goal registry requires at most 65536 signed 16-bit class codes in registration order.");
  }
  if (!token || !isSignedInteger(token.goalIndex) || token.goalIndex < -1 || token.goalIndex >= goalCodes.length) {
    throw new Error("Goal token index must be -1 or an existing registry index; native invalid-index dereferences are unsupported.");
  }
  return { goalCode: token.goalIndex === -1 ? 20000 : goalCodes[token.goalIndex], target: resolveSpriteTarget(token.target) };
}

export function resolveSpriteTarget(target) {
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
  return identity;
}

export function createDefaultGoalRegistry() {
  return NATIVE_DEFAULT_GOAL_CODES.map(classId => ({ libraryId: NATIVE_DEFAULT_GOAL_LIBRARY_ID, classId }));
}

export function registerGoalIdentity(registry, goal) {
  const validIdentity = entry => entry && isShort(entry.classId) &&
    Number.isInteger(entry.libraryId) && entry.libraryId >= 0 && entry.libraryId <= 0xffffffff;
  if (!Array.isArray(registry) || registry.length > ASSOCIATION_ITEM_LIMIT ||
      !Array.from(registry).every(validIdentity) || !validIdentity(goal)) {
    throw new Error("Goal registry identities require unsigned 32-bit library IDs, signed 16-bit class IDs and at most 65536 entries.");
  }
  const existing = registry.findIndex(entry => entry.libraryId === goal.libraryId && entry.classId === goal.classId);
  const added = existing === -1;
  if (added && registry.length === ASSOCIATION_ITEM_LIMIT) {
    throw new Error("Goal registry exceeds the 65536-entry projection budget.");
  }
  const next = registry.map(({ libraryId, classId }) => ({ libraryId, classId }));
  if (added) next.push({ libraryId: goal.libraryId, classId: goal.classId });
  return { registry: next, index: added ? registry.length : existing, added };
}

export function nativeTimerRandomSeed(milliseconds) {
  if (!Number.isInteger(milliseconds) || milliseconds < 0 || milliseconds > 0xffffffff) {
    throw new Error("Native random timer seeding requires an unsigned 32-bit millisecond sample.");
  }
  return Math.floor(milliseconds / 17) >>> 0;
}

export class NativeRandom {
  #state;

  constructor(seed) {
    this.reseed(seed);
  }

  get state() {
    return this.#state;
  }

  reseed(seed) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new Error("Native random seeding requires an explicit unsigned 32-bit state.");
    }
    this.#state = seed >>> 0;
  }

  next() {
    this.#state = (Math.imul(this.#state, 214013) + 2531011) >>> 0;
    return (this.#state >>> 16) & 32767;
  }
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

export function matchBehaviorTrait(trait, desiredBase, desiredField08) {
  if (!trait || !isSignedInteger(trait.base) || !isSignedInteger(trait.field08) ||
      !Number.isInteger(trait.flag12) || trait.flag12 < 0 || trait.flag12 > 255 ||
      !isSignedInteger(desiredBase) || !isSignedInteger(desiredField08)) {
    throw new Error("Trait matching requires signed base/field08 values, a byte flag12 and signed comparison values.");
  }
  // MatchAttitude copy-constructs the trait: modifier becomes zero, unlike assignment.
  if (trait.base === -1 || desiredBase === -1) return 50;
  if (trait.flag12 !== 0) return (trait.base & desiredBase) !== 0 ? 100 : 0;
  return numericOverlap(trait.base, trait.field08, desiredBase, desiredField08);
}

export function distantDogBarkingFilter(input, confidence, nextMilliseconds, nextRandom) {
  validateBehaviorValue(confidence, nextMilliseconds);
  if (!input || !Number.isInteger(input.age) || input.age < 0 || input.age > 100 ||
      !isShort(input.petField4900) ||
      ![input.searchContext, input.adjective1, input.shellField30, input.eventName].every(isSignedInteger) ||
      typeof input.shellFlag2b !== "boolean" || typeof input.okayToDoStuff !== "boolean" ||
      typeof input.stimulusName !== "string" || input.stimulusName.includes("\0") || !isSignedInteger(confidence.field08) ||
      typeof nextRandom !== "function") {
    throw new Error("Distant barking requires age 0..100, a signed short pet field, signed context/adjective/shell/event fields, explicit flags, a stimulus name, confidence field08 and a random provider.");
  }
  const result = { eligible: false, filterValue: 0, priority: null, clearTargets: false,
    reason: null, confidence: { ...confidence }, draw: null };
  if (input.petField4900 !== -1) result.reason = "pet-field-4900";
  else if (input.age < 6) result.reason = "newborn";
  else if (input.age < 12) result.reason = "infant";
  else if (input.searchContext !== 0) result.reason = "search-context";
  else if (input.adjective1 !== 1) result.reason = "adjective-1";
  else if (input.shellFlag2b) result.reason = "shell-flag-2b";
  else if (input.shellField30 === 0) result.reason = "shell-field-30";
  else if (!input.okayToDoStuff) result.reason = "not-okay-to-do-stuff";
  else if (input.eventName !== 13) result.reason = "event";
  else if (input.stimulusName !== "DistantDog") result.reason = "stimulus-name";
  if (result.reason !== null) return result;
  result.clearTargets = true;
  result.priority = 98;
  const read = readBehaviorTrait(result.confidence, nextMilliseconds);
  result.confidence = read.source.state;
  if (read.value <= 75) {
    result.reason = "confidence";
    return result;
  }
  const mapped = mapTraitToRange(result.confidence, 0, 100, nextMilliseconds);
  result.confidence = mapped.trait.source.state;
  result.draw = (randomSample(nextRandom) >> 2) % 100;
  if (result.draw >= mapped.value) {
    result.reason = "random";
    return result;
  }
  result.filterValue = matchBehaviorTrait(result.confidence, 100, 75);
  result.eligible = result.filterValue !== 0;
  result.reason = result.eligible ? null : "confidence-match";
  return result;
}

export function distantDogBarkingPlan(status, petField338c, adjective1, patchDownloadedScripts) {
  if (![status, petField338c, adjective1].every(isSignedInteger) || typeof patchDownloadedScripts !== "function") {
    throw new Error("Distant barking dispatch requires signed status/pet/adjective fields and an explicit script-patch callback.");
  }
  const result = { status, patchRequest: null, plan: null };
  if (status !== 0) {
    if (status > 2 && status <= 4) result.status = 5;
    return result;
  }
  if (petField338c > 0) {
    result.status = 5;
    return result;
  }
  result.patchRequest = { script: adjective1 === 1 ? "\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp" : "none",
    flag: false };
  const patched = patchDownloadedScripts({ ...result.patchRequest });
  if (typeof patched !== "boolean") throw new Error("The external script-patch result must be an explicit boolean.");
  if (!patched) {
    result.status = 5;
    return result;
  }
  result.plan = { planIndex: 53, parameters: [100000, 0, 0], tokenFlag138: 1,
    copyPetField3ce0: true, detachSprites: [-1, 666] };
  return result;
}

export function patchBackYardScripts(state, input, request, nextMilliseconds, loadScripts) {
  const unsigned = value => Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
  const identity = value => typeof value === "string" && value.length > 0;
  if (!state || !Array.isArray(state.stamps) || state.stamps.length !== 8 ||
      !Array.from(state.stamps).every(unsigned) ||
      (state.patchedPetId !== null && !identity(state.patchedPetId)) || !isSignedInteger(state.patchedSlot) ||
      !input || !identity(input.petId) || !Array.isArray(input.matchedPetIds) ||
      input.matchedPetIds.length > MAX_CANDIDATES || !Array.from(input.matchedPetIds).every(identity) ||
      !isSignedInteger(input.downloadedActionCount) ||
      ![input.removeDownloadRequested, input.petFlag3e0c, input.controllerFlag20].every(value => typeof value === "boolean") ||
      !request || typeof request.script !== "string" || !request.script || request.script.includes("\0") ||
      typeof request.flag !== "boolean" || typeof nextMilliseconds !== "function" || typeof loadScripts !== "function") {
    throw new Error("Back Yard patching requires eight unsigned stamps, explicit owner/list identities (at most 4096 matches), signed count/slot, boolean flags, a script request, clock and loader.");
  }
  let slot = input.matchedPetIds.lastIndexOf(input.petId);
  if (slot < 0 || slot >= 8) slot = 0;
  const result = { loaded: false, reason: null, slot, tick: null, stampTick: null, loadAttempted: false,
    state: { stamps: [...state.stamps], patchedPetId: state.patchedPetId, patchedSlot: state.patchedSlot } };
  if (input.downloadedActionCount > 0) result.reason = "downloaded-actions";
  else if (input.removeDownloadRequested) result.reason = "remove-download-requested";
  else if (input.petFlag3e0c) result.reason = "pet-flag-3e0c";
  else if (!input.controllerFlag20) result.reason = "controller-flag-20";
  if (result.reason !== null) return result;
  const readTick = () => {
    const milliseconds = nextMilliseconds();
    if (!unsigned(milliseconds)) throw new Error("Back Yard clock sample must be an unsigned 32-bit millisecond value.");
    return Math.floor(milliseconds / 17);
  };
  result.tick = readTick();
  if (((state.stamps[slot] + 180) >>> 0) >= result.tick) {
    result.reason = "patch-delay";
    return result;
  }
  // Native stores a second sample before the loader, including failed load attempts.
  result.stampTick = readTick();
  result.state.stamps[slot] = result.stampTick;
  result.loadAttempted = true;
  const loaded = loadScripts({ ...request });
  if (typeof loaded !== "boolean") throw new Error("The downloaded-script loader result must be an explicit boolean.");
  result.loaded = loaded;
  if (loaded) {
    result.state.patchedPetId = input.petId;
    result.state.patchedSlot = slot;
  } else {
    result.reason = "load-failed";
  }
  return result;
}

export function evaluatePetScriptCallback(type, parameter, context, nextRandom) {
  if (!isSignedInteger(type) || !isSignedInteger(parameter)) {
    throw new Error("Pet script callbacks require signed type and parameter values.");
  }
  switch (type) {
    case 0:
      if (typeof nextRandom !== "function") throw new Error("Percent-chance callback requires a raw random provider.");
      return Number((randomSample(nextRandom) >> 2) % 100 < parameter);
    case 1: {
      if (typeof context?.canSoundAdult !== "function") {
        throw new Error("Adult-sound callback requires the native adult-sound predicate.");
      }
      const result = context.canSoundAdult();
      if (typeof result !== "boolean") throw new Error("Adult-sound predicate must return an explicit boolean.");
      return Number(result);
    }
    case 2:
      if (!isSignedInteger(context?.shellField30)) {
        throw new Error("Shell-mode callback requires an explicit signed shellField30.");
      }
      return Number(context.shellField30 === 0);
    default:
      return 0;
  }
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
    cat: { 1: 210, 2: 146, 27: 13, 389: 816, 390: 1565, 601: 1148 },
    dog: { 389: 260, 390: 1542, 601: 1235 },
  };
  if (typeof species !== "string" || !Object.hasOwn(mappings, species) || !Number.isInteger(unifiedAction) ||
      !Object.hasOwn(mappings[species], unifiedAction)) {
    throw new Error("Idle action mapping requires cat/dog and a verified species-specific idle unified action.");
  }
  return mappings[species][unifiedAction];
}

function catMomentRect(rect) {
  return rect && ["left", "top", "right", "bottom"].every(key => isSignedInteger(rect[key])) &&
    rect.right >= rect.left && rect.bottom >= rect.top &&
    rect.right - rect.left <= 0x7fffffff && rect.bottom - rect.top <= 0x7fffffff;
}

export function createCatMomentState(viewport, nextRandom) {
  if (!catMomentRect(viewport) || viewport.right > 0x7fffffa6 || viewport.bottom > 0x7fffffa6 ||
      typeof nextRandom !== "function") {
    throw new Error("CatMoment initialization requires a signed viewport with room for 89-pixel offsets and a random provider.");
  }
  const draw = span => (randomSample(nextRandom) >> 2) % span;
  const minimumCycles = draw(3) + 1;
  const left = viewport.left + draw(viewport.right - viewport.left || 1);
  const top = viewport.top + draw(viewport.bottom - viewport.top || 1);
  const right = left + draw(90), bottom = top + draw(90);
  return { cycles: 0, countdown: 0, unifiedAction: 1, minimumCycles, stopping: false,
    actorFlag3ea0: true, lookRect: { left, top, right: right === left ? right + 1 : right,
      bottom: bottom === top ? bottom + 1 : bottom } };
}

export function stepCatMoment(state, input, nextRandom) {
  if (!state || !isSignedInteger(state.cycles) || !Number.isInteger(state.countdown) ||
      state.countdown < 0 || state.countdown > 48 || ![1, 2, 27].includes(state.unifiedAction) ||
      !Number.isInteger(state.minimumCycles) || state.minimumCycles < 1 || state.minimumCycles > 3 ||
      typeof state.stopping !== "boolean" || state.actorFlag3ea0 !== true ||
      !catMomentRect(state.lookRect) || !input ||
      !["exiting", "scriptSkipped", "offscreenHandled"].every(key => typeof input[key] === "boolean") ||
      (input.scriptSkipped ? input.scriptResult !== null : !isSignedInteger(input.scriptResult)) ||
      typeof nextRandom !== "function") {
    throw new Error("CatMoment update requires initialized state and explicit exit, script-wrapper and offscreen results.");
  }
  const next = { ...state, lookRect: { ...state.lookRect } }, commands = [];
  const result = () => ({ state: next, commands });
  if (input.exiting) {
    commands.push({ type: "stop-social-diversion" }, { type: "head-roll-target", value: 0 },
      { type: "head-roll-reset" }, { type: "look-forward" });
    return result();
  }
  if (input.scriptSkipped) return result();
  if (input.offscreenHandled) {
    commands.push({ type: "plan-step-status", value: 3 });
    return result();
  }
  const draw = span => (randomSample(nextRandom) >> 2) % span;
  if (next.countdown === 0) {
    next.cycles = (next.cycles + 1) | 0;
    next.countdown = draw(40) + 9;
    if (draw(100) < 75) {
      const rect = next.lookRect;
      const x = rect.left + draw(rect.right - rect.left || 1);
      const y = rect.top + draw(rect.bottom - rect.top || 1);
      commands.push({ type: "look-forward" }, { type: "head-yaw-aim-rate", value: 2500 },
        { type: "head-pitch-aim-rate", value: 2500 }, { type: "head-target", point: { x, y }, mode: 0 });
    } else {
      commands.push({ type: "look-at-user" });
    }
    if (draw(100) < 70) {
      commands.push({ type: "head-roll-aim-rate", value: 2000 },
        { type: "head-roll-target", value: draw(20) - 10 });
    }
    if (next.cycles > 5 && draw(100) < 40) {
      next.unifiedAction = next.unifiedAction === 2 ? 27 : 2;
    }
  } else {
    next.countdown--;
  }
  if (!(input.scriptResult & 1)) return result();
  if (next.stopping) {
    commands.push({ type: "plan-step-status", value: 3 });
    return result();
  }
  if (next.cycles > next.minimumCycles && draw(100) < (next.cycles < 5 ? 25 : 90)) {
    next.stopping = true;
  }
  commands.push({ type: "push-action", unifiedAction: next.stopping ? 1 : next.unifiedAction },
    { type: "pop-script" });
  return result();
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
