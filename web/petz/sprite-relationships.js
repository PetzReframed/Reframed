import { ASSOCIATION_ITEM_LIMIT, isGuidHex, isShort, isSignedInteger,
  resolveSpriteTarget, validateGoalAssociations, projectSpriteAttitude } from "./goal-selection.js";
import { samplePercentChance } from "./pet-willingness.js";

export function knowsSprite(matrix, target) {
  resolveSpriteTarget(target);
  validateGoalAssociations(matrix);
  if (target === null || matrix.spriteKeys.length === 0) return false;
  if (target.kind === "empty" && !isShort(target.id)) {
    throw new Error("EmptySprite familiarity requires its explicit signed class ID.");
  }
  return matrix.spriteKeys.some(row => target.kind === "pet"
    ? row.guidHex.toLowerCase() === target.guidHex.toLowerCase() : row.id === target.id);
}

export function lookupSpriteAffinity(affinities, guidHex) {
  if (!isGuidHex(guidHex) || !Array.isArray(affinities) || affinities.length > ASSOCIATION_ITEM_LIMIT ||
      Array.from(affinities).some(row => !row || !isGuidHex(row.guidHex) ||
        ![row.field10, row.field14, row.field18, row.field1c].every(isSignedInteger) ||
        !Number.isInteger(row.flag20) || row.flag20 < 0 || row.flag20 > 255)) {
    throw new Error("Affinity lookup requires a GUID and at most 65536 records with four signed fields and a byte flag.");
  }
  const index = affinities.findIndex(row => row.guidHex.toLowerCase() === guidHex.toLowerCase());
  if (index === -1) return { found: false, index: null, type: 1, modifier: 0, temporary: false };
  const row = affinities[index], temporary = row.flag20 !== 0;
  return { found: true, index, type: temporary ? row.field18 : row.field10,
    modifier: temporary ? row.field1c : row.field14, temporary };
}

export function isTrainableTreat(target, getAdjective) {
  resolveSpriteTarget(target);
  if (target === null) return false;
  const read = index => {
    if (typeof getAdjective !== "function") throw new Error("Trainable-treat test requires an adjective reader.");
    const value = getAdjective(target, index);
    if (!isSignedInteger(value)) throw new Error("Trainable-treat adjective must be a signed integer.");
    return value;
  };
  return read(11) >= 90 && read(2) !== 5 && read(12) === 100;
}

export function getSpriteRelationship(personality, target, suppressNovelty, world, nextRandom, nextMilliseconds) {
  if (!personality || !world || typeof suppressNovelty !== "boolean") {
    throw new Error("Relationship evaluation requires personality, world queries and a boolean novelty-suppression flag.");
  }
  const known = knowsSprite(personality.associations, target);
  const result = { field00: 50, known, field08: 1, field0c: 0, attitude: null, affinity: null,
    calls: [], events: [], spriteDescriptor: Array.isArray(personality.spriteDescriptor)
      ? personality.spriteDescriptor.map(entry => ({ ...entry })) : personality.spriteDescriptor };
  const query = (name, ...args) => {
    if (typeof world[name] !== "function") throw new Error(`Relationship evaluation requires the world query ${name}.`);
    const value = world[name](...args);
    result.calls.push({ name, args: args.map(arg => arg === target ? "target" : arg), value });
    return value;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Relationship query ${name} must return a signed integer.`);
    return value;
  };
  const shellOverride = () => {
    const first = query("getShell");
    if (first === null) return false;
    if (typeof first !== "object") throw new Error("Relationship shell query must return an object or null.");
    const second = query("getShell");
    if (!second || !Number.isInteger(second.flag2b) || second.flag2b < 0 || second.flag2b > 255) {
      throw new Error("Relationship shell byte +0x2b is unavailable or invalid on the second read.");
    }
    return second.flag2b !== 0;
  };
  if (known && !shellOverride()) {
    const classified = target.kind === "object"
      ? { ...target, getAdjective: index => integer("getAdjective", target, index) } : target;
    result.attitude = projectSpriteAttitude(personality.associations, classified, result.spriteDescriptor, nextMilliseconds);
    result.field00 = result.attitude.value;
    if (result.attitude.comparison !== null) result.spriteDescriptor = result.attitude.comparison.receiver;
    if (target.kind === "pet") {
      result.affinity = lookupSpriteAffinity(personality.associations.affinities, target.guidHex);
      result.field08 = result.affinity.type;
      result.field0c = result.affinity.modifier;
    }
    return result;
  }
  if (suppressNovelty || target?.kind === "pet") return result;
  if (isTrainableTreat(target, (sprite, index) => integer("getAdjective", sprite, index))) return result;
  if (shellOverride()) return result;
  if (target === null) throw new Error("Native relationship novelty path would dereference a null target.");
  if (integer("getAdjective", target, 2) === 12) return result;
  const percent = integer("mapTraitToRange", 3, 50, 10);
  const chance = samplePercentChance(percent, nextRandom);
  result.calls.push({ name: "percentChance", ...chance });
  if (chance.passed) {
    const empty = query("getEmptySprite");
    if (empty?.kind !== "empty") throw new Error("Projected novelty event requires the explicit EmptySprite singleton.");
    result.events.push({ eventName: 22, primary: target, secondary: empty });
  }
  return result;
}
