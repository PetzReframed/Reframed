import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";
import { scanHostChildren, screenPetMatch } from "./sprite-scene.js";

export function createNativeSpriteContext(actor, world) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet") throw new Error("Native world context requires a pet actor.");
  const calls = [];
  const query = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native world context requires ${name}.`);
    const value = world[name](...args);
    calls.push({ name, args, value });
    return value;
  };
  const predicate = (name, ...args) => {
    const value = query(name, ...args);
    if (typeof value !== "boolean") throw new Error(`Native ${name} must return a boolean.`);
    return value;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Native ${name} must return a signed integer.`);
    return value;
  };
  const byte = (name, ...args) => {
    const value = integer(name, ...args);
    if (value < 0 || value > 255) throw new Error(`Native ${name} must return a byte.`);
    return value;
  };
  const sprite = (name, ...args) => {
    const value = query(name, ...args);
    resolveSpriteTarget(value);
    return value;
  };
  const required = (value, name) => {
    if (value === null) throw new Error(`Native ${name} would dereference a null sprite.`);
    return value;
  };
  const slot = (pet, index) => {
    const value = query("getGoalSlot", pet, index);
    if (!value || !isSignedInteger(value.goalIndex)) throw new Error("Native goal slot requires a signed goalIndex.");
    return value;
  };
  const priority = value => {
    if (!isSignedInteger(value.priority)) throw new Error("Native goal slot requires signed priority.");
    return value.priority;
  };
  function getSpriteHoldingSprite(value) {
    resolveSpriteTarget(value);
    if (value === null) return null;
    if (value === sprite("getCursor") || sprite("getGrabbing", value) === sprite("getCursor")) {
      return sprite("getCursor");
    }
    const pets = scanHostChildren(query("getAreaChildren"), target => screenPetMatch(target, {
      getShouldIBeDeleted: target => predicate("getShouldIBeDeleted", target),
      isPet: target => predicate("isPet", target),
    })).matches;
    for (const pet of pets) {
      required(pet, "holder pet reader");
      if (sprite("getControlSprite", pet) === value) return pet;
    }
    return null;
  }
  function isSpriteInContainer(value) {
    resolveSpriteTarget(value);
    if (value === null) return false;
    const holder = getSpriteHoldingSprite(value);
    if (holder !== null && predicate("isPet", holder)) return false;
    if (sprite("getHostAsSprite", value) !== null &&
        !predicate("isPet", required(sprite("getHostAsSprite", value), "container host reader"))) return true;
    return predicate("getRooted", value);
  }
  function isSpriteInStrongContainer(value) {
    resolveSpriteTarget(value);
    if (value === null) return false;
    const holder = getSpriteHoldingSprite(value);
    if (holder !== null && predicate("isPet", holder)) return false;
    if (predicate("predicate1c", value)) return integer("getTargetShelfState", value) === 1;
    const closedTypeTen = integer("getAdjective", value, 2) === 10 && byte("getField3c6c", value) === 0;
    if (!predicate("getGrabable", value) && !predicate("predicate264", value)) return true;
    const host = sprite("getHostAsSprite", value);
    const minimizedShelf = host === sprite("getCase") && predicate("isShelfHere") && predicate("isShelfMinimized");
    if (minimizedShelf || predicate("getRooted", value) || closedTypeTen) return true;
    if (sprite("getHostAsSprite", value) === null) return false;
    const container = required(sprite("getHostAsSprite", value), "strong-container host reader");
    if (integer("getField353c", container) === 0) return true;
    // The final adjective belongs to the reader, not the target or its host.
    return integer("getAdjective", actor, 2) === 16;
  }
  function isPetInAlignmentGoal(pet) {
    resolveSpriteTarget(pet);
    if (pet?.kind !== "pet") throw new Error("Native alignment lookup requires a pet.");
    for (let index = 0; index < 10; index++) {
      const request = slot(pet, index);
      if (request.goalIndex === -1) return false;
      const secondary = sprite("getGoalTarget", request, "secondary");
      const weight = priority(request);
      if (secondary === null) continue;
      const goal = request.goalIndex < 0 ? null : query("getRegisteredGoal", request.goalIndex);
      if (!goal) throw new Error("Native alignment registry lookup would dereference a null goal.");
      if (!Number.isInteger(goal.field14) || goal.field14 < 0 || goal.field14 > 255) {
        throw new Error("Native registered goal requires byte field14.");
      }
      if (goal.field14 !== 0 && predicate("isPet", secondary) && (index === 0 || weight >= 98)) return true;
    }
    return false;
  }
  function alreadyInvolvedWith(value, eventName, override) {
    if (!isSignedInteger(eventName) || typeof override !== "boolean") {
      throw new Error("Native involvement requires a signed event and boolean override.");
    }
    if (eventName >= 24 && eventName <= 37 || override) return false;
    if (isPetInAlignmentGoal(value)) return true;
    for (let index = 0; index < 10; index++) {
      const request = slot(actor, index);
      if (request.goalIndex === -1 || request.goalIndex === 65 || priority(request) < 98) continue;
      if (sprite("getGoalTarget", request, "primary") === value) return true;
      if (sprite("getGoalTarget", request, "secondary") === value) return true;
    }
    return false;
  }
  function getPetBiorhythm(value, index) {
    resolveSpriteTarget(value);
    required(value, "pet biorhythm reader");
    if (!isSignedInteger(index)) throw new Error("Native biorhythm index must be signed.");
    return predicate("isPet", value) ? integer("getBiorhythm", value, index) : 50;
  }
  return { calls, getSpriteHoldingSprite, isSpriteInContainer, isSpriteInStrongContainer,
    isPetInAlignmentGoal, alreadyInvolvedWith, getPetBiorhythm };
}
