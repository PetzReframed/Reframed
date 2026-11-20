import { isShort, isSignedInteger, resolveSpriteTarget, validateGoalAssociations,
  projectSpriteAttitude } from "./goal-selection.js";
import { collectSceneToys } from "./toy-search.js";

export function findFavoriteSprite(personality, type, world, nextMilliseconds) {
  validateGoalAssociations(personality?.associations);
  if (!isSignedInteger(type)) throw new Error("Favorite sprite type must be a signed integer.");
  const result = { selected: null, score: 0, rows: [], calls: [], spriteDescriptor:
    Array.isArray(personality.spriteDescriptor) ? personality.spriteDescriptor.map(value => ({ ...value })) : personality.spriteDescriptor };
  const query = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Favorite sprite lookup requires ${name}.`);
    const value = world[name](...args);
    result.calls.push({ name, args, value });
    return value;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Favorite ${name} must return a signed integer.`);
    return value;
  };
  const pet = value => {
    const answer = query("isPet", value);
    if (typeof answer !== "boolean") throw new Error("Favorite pet classification must return a boolean.");
    return answer;
  };
  let inspected = 0;
  const inspect = () => {
    if (++inspected > 65536) throw new Error("Favorite sprite lookup exceeded the 65536-entry inspection budget.");
  };
  for (const row of personality.associations.spriteKeys) {
    inspect();
    const keyId = row.id;
    const sprites = query("getGlobalSprites");
    if (!Array.isArray(sprites) || sprites.length > 65536) throw new Error("Favorite lookup requires at most 65536 global sprites.");
    let candidate = null;
    for (let index = 0; index < sprites.length; index++) {
      inspect();
      const value = sprites[index];
      resolveSpriteTarget(value);
      if (value === null) throw new Error("Native global sprite ID reader would dereference a null sprite.");
      const id = query("getClassId", value);
      if (!isShort(id)) throw new Error("Favorite class ID must be a signed short.");
      if (id === keyId) {
        candidate = sprites[index];
        resolveSpriteTarget(candidate);
        break;
      }
    }
    const observation = { id: keyId, candidate, attitude: null, value: null };
    result.rows.push(observation);
    if (candidate === null || pet(candidate) || integer("getAdjective", candidate, 0) !== type ||
        integer("getAdjective", candidate, 2) === 5 || integer("getAdjective", candidate, 2) === 3) continue;
    observation.epochSeconds = integer("getEpochSeconds");
    const empty = query("getEmptySprite");
    resolveSpriteTarget(empty);
    let value = 50;
    if (candidate !== empty) {
      const classified = { ...candidate, kind: pet(candidate) ? "pet" : "object",
        getAdjective: index => integer("getAdjective", candidate, index) };
      const attitude = projectSpriteAttitude(personality.associations, classified, result.spriteDescriptor, nextMilliseconds);
      observation.attitude = attitude;
      value = attitude.value;
      if (attitude.comparison !== null) result.spriteDescriptor = attitude.comparison.receiver;
    }
    observation.value = value;
    if (value > result.score) { result.score = value; result.selected = candidate; }
  }
  return result;
}

export function findFavoriteToy(personality, world, nextMilliseconds) {
  const favorite = findFavoriteSprite(personality, 6, world, nextMilliseconds);
  const collection = collectSceneToys(null, world, { recursive: true, excludeSpecial: true });
  const available = favorite.selected !== null && collection.matches.includes(favorite.selected);
  return { selected: available ? favorite.selected : null, favorite, collection,
    spriteDescriptor: favorite.spriteDescriptor, reason: available ? "available-favorite" : "favorite-unavailable" };
}
