import { isSignedInteger, randomSample, resolveSpriteTarget } from "./goal-selection.js";
import { createNativePetEmotions } from "./native-pet-emotions.js";

export function samplePercentChance(percent, nextRandom) {
  if (!isSignedInteger(percent) || typeof nextRandom !== "function") {
    throw new Error("Native percent chance requires a signed threshold and raw random provider.");
  }
  const raw = randomSample(nextRandom), draw = (raw >> 2) % 100;
  return { percent, raw, draw, passed: draw < percent };
}

export function createPetWillingness(actor, world, nextRandom) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet" || !world) throw new Error("Willingness requires an explicit pet actor and world queries.");
  const calls = [];
  const query = (name, ...args) => {
    let value;
    if (name === "getEmotion" && world[name] === undefined && actor.execution?.field3d54 !== undefined) {
      value = createNativePetEmotions(actor, world).getEmotion(actor.execution.field3d54, ...args);
    } else {
      if (typeof world[name] !== "function") throw new Error(`Willingness requires the world query ${name}.`);
      value = world[name](...args);
    }
    calls.push({ name, args: args.map(arg => arg === actor ? "actor"
      : arg !== null && typeof arg === "object" ? { kind: arg.kind, id: arg.id } : arg), value });
    return value;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Willingness query ${name} must return a signed integer.`);
    return value;
  };
  const predicate = (name, ...args) => {
    const value = query(name, ...args);
    if (typeof value !== "boolean") throw new Error(`Willingness query ${name} must return a boolean.`);
    return value;
  };
  const chance = percent => {
    const result = samplePercentChance(percent, nextRandom);
    calls.push({ name: "percentChance", ...result });
    return result.passed;
  };
  return {
    calls,
    amIOKToDoStuff() {
      calls.push({ name: "amIOKToDoStuff" });
      const first = integer("getBiorhythm", actor, 0);
      const second = integer("getBiorhythm", actor, 1);
      const third = integer("getBiorhythm", actor, 3);
      const firstOkay = first > 20 || chance(first);
      const secondOkay = second > 20 || chance(second);
      const thirdOkay = third < 50 || chance((100 - third) | 0);
      return firstOkay && secondOkay && thirdOkay;
    },
    feelOkay(sprite) {
      calls.push({ name: "feelOkay" });
      resolveSpriteTarget(sprite);
      if (sprite === null || sprite.kind === "empty") return true;
      const attitude = integer("relationshipField00", sprite, false);
      if (attitude < 50 && chance((100 - attitude) | 0)) return false;
      if (sprite.kind === "pet") {
        for (const channel of [2, 4, 6, 8, 10]) {
          if (integer("getEmotion", channel, sprite) > 50) return false;
        }
      }
      return true;
    },
    feelFinicky(sprite) {
      calls.push({ name: "feelFinicky" });
      resolveSpriteTarget(sprite);
      if (sprite === null) return false;
      if (integer("getTraitValue", actor, 9) <= 50) return false;
      const need = integer("getBiorhythm", actor, 1);
      const cursor = query("getCursor");
      resolveSpriteTarget(cursor);
      if (sprite === cursor && (need > 90 || chance(10)) && chance(25)) return true;
      if (integer("getAdjective", sprite, 12) > 0) return !predicate("meetsFoodRequirement", sprite);
      if (predicate("predicate20", sprite)) {
        if (integer("getAdjective", sprite, 29) > 0 || integer("getAdjective", sprite, 31) > 0) return false;
        return chance(50);
      }
      if (predicate("predicate1c", sprite)) return chance(90);
      if (sprite.kind === "pet") return integer("getTraitValue", sprite, 9) <= 50;
      return false;
    },
  };
}
