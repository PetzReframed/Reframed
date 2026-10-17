import { isSignedInteger, resolveSpriteTarget, createDefaultDataValue, assignDataValue,
  stepBehaviorValue } from "./goal-selection.js";

export function alleleHasState(mask, state) {
  if (![mask, state].every(isSignedInteger)) throw new Error("Allele membership requires signed mask and state.");
  return mask === -1 || (mask & (1 << (state & 31))) !== 0;
}

export function allelePickState(mask) {
  if (!isSignedInteger(mask)) throw new Error("Allele selection requires a signed mask.");
  if (mask === -1) return -1;
  if (mask === 0) throw new Error("Native PickState would not terminate for a zero mask.");
  return 31 - Math.clz32(mask & -mask);
}

export function meetFoodFinickinessRequirement(actor, target, personality, world, nextMilliseconds) {
  resolveSpriteTarget(actor);
  resolveSpriteTarget(target);
  if (actor?.kind !== "pet" || !world) throw new Error("Food acceptance requires an explicit pet actor and world queries.");
  const result = { accepted: false, reason: null, category: null, preferred: null, policy: null,
    copies: [], thresholdUpdate: null, placement: null, calls: [],
    spriteDescriptor: Array.isArray(personality?.spriteDescriptor)
      ? personality.spriteDescriptor.map(entry => ({ ...entry })) : personality?.spriteDescriptor };
  const finish = (accepted, reason) => Object.assign(result, { accepted, reason });
  const query = (name, ...args) => {
    if (typeof world[name] !== "function") throw new Error(`Food acceptance requires the world query ${name}.`);
    const value = world[name](...args);
    const observed = Array.isArray(value) ? [...value] : value && typeof value === "object" ? { ...value } : value;
    result.calls.push({ name, args: args.map(arg => arg === actor ? "actor" : arg === target ? "target" : arg), value: observed });
    return observed;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Food acceptance query ${name} must return a signed integer.`);
    return value;
  };
  const copy = (index, destination = createDefaultDataValue()) => {
    if (!Array.isArray(result.spriteDescriptor) || result.spriteDescriptor.length !== 41) {
      throw new Error("Food acceptance requires exactly 41 sprite-attitude records.");
    }
    const assignment = assignDataValue(destination, result.spriteDescriptor[index], nextMilliseconds);
    result.spriteDescriptor[index] = assignment.source.state;
    result.copies.push({ index, ...assignment });
    result.calls.push({ name: "getSpriteAttitude", index });
    return assignment.state;
  };
  if (target === null) return finish(false, "null-target");
  const category = integer("getAdjective", target, 7);
  result.category = category;
  result.preferred = alleleHasState(copy(7).base, category);
  let policy = copy(40);
  const restrictedFirst = category === 1 && integer("getAdjective", target, 2) === 5 &&
    integer("getTraitValue", actor, 16) === 0 &&
    (integer("getTraitValue", actor, 2) < 50 || integer("getTraitValue", actor, 9) > 0);
  const restrictedSeventh = category === 7 &&
    (integer("getTraitValue", actor, 10) > 90 || integer("getTraitValue", actor, 0) > 80);
  if (!result.preferred && (restrictedFirst || restrictedSeventh)) return finish(false, "category-restriction");
  if (category === 14 || category === 6 || result.preferred) return finish(true, "preferred-or-exempt");
  result.thresholdUpdate = stepBehaviorValue(policy, nextMilliseconds);
  policy = result.thresholdUpdate.state;
  if (integer("getBiorhythm", actor, 1) <= result.thresholdUpdate.value) return finish(true, "need-threshold");
  policy = copy(39, policy);
  result.policy = allelePickState(policy.base);
  if (result.policy === 1) return finish(false, "policy-reject");
  if (result.policy === 2) return finish(integer("getAdjective", target, 14) > 0, "adjective14-policy");
  if (result.policy === 4) return finish(integer("getBiorhythm", actor, 4) > 0, "biorhythm4-policy");
  if (result.policy !== 3) return finish(true, "default-policy");
  const request = { tests: [{ adjective: 8, test: 1, value: 75 }, { adjective: 23, test: 1, value: 75 }],
    flag: false, mode: 0, searchArguments: [0, 0] };
  const candidates = query("findFoodPlacementCandidates", request);
  if (!Array.isArray(candidates)) throw new Error("Food placement query must return an explicit ordered candidate array.");
  const point = query("getSpriteLocation", actor, target);
  if (!point || ![point.x, point.y].every(isSignedInteger)) throw new Error("Food location requires signed x/y coordinates.");
  result.placement = { request, point: { ...point }, rectangles: [] };
  let contained = false;
  for (const candidate of candidates) {
    resolveSpriteTarget(candidate);
    const rect = query("getSpriteDrawRect", actor, candidate);
    if (!rect || ![rect.left, rect.top, rect.right, rect.bottom].every(isSignedInteger)) {
      throw new Error("Food draw rectangle requires four signed bounds.");
    }
    const inset = { ...rect, left: (rect.left + 20) | 0, right: (rect.right - 20) | 0 };
    const inside = inset.left <= point.x && point.x < inset.right && inset.top <= point.y && point.y < inset.bottom;
    result.placement.rectangles.push({ candidate, rect: { ...rect }, inset, inside });
    if (inside) contained = true;
  }
  return finish(contained, "placement-policy");
}
