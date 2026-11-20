import { resolveSpriteTarget, randomSample } from "./goal-selection.js";
import { samplePercentChance } from "./pet-willingness.js";
import { knowsSprite } from "./sprite-relationships.js";
import { scanHostChildren, scanRecursiveHostChildren, screenAdjectiveMatch, screenPetMatch } from "./sprite-scene.js";

const TOY_TESTS = Object.freeze([
  Object.freeze({ adjective: 0, test: 0, value: 6 }),
  Object.freeze({ adjective: 2, test: 3, value: 16 }),
  Object.freeze({ adjective: 2, test: 3, value: 28 }),
]);

function queries(world, calls) {
  const query = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Toy search requires the world query ${name}.`);
    const value = world[name](...args);
    calls.push({ name, args, value });
    return value;
  };
  const predicate = (name, ...args) => {
    const value = query(name, ...args);
    if (typeof value !== "boolean") throw new Error(`Toy search query ${name} must return a boolean.`);
    return value;
  };
  return { query, predicate };
}

export function collectSceneToys(holder, world, { recursive = false, excludeSpecial = false } = {}) {
  resolveSpriteTarget(holder);
  if (typeof recursive !== "boolean" || typeof excludeSpecial !== "boolean") throw new Error("Toy collection flags must be booleans.");
  const tests = excludeSpecial ? [...TOY_TESTS,
    { adjective: 2, test: 3, value: 33 }, { adjective: 8, test: 2, value: 99 }] : TOY_TESTS;
  const result = { matches: [], scans: [], calls: [] };
  const { query, predicate } = queries(world, result.calls);
  let inspected = 0;
  const scanChildren = (children, screen) => scanHostChildren(children, value => {
    if (++inspected > 65536) throw new Error("Toy collection exceeds the 65536-entry inspection budget.");
    return screen(value);
  });
  const scanToys = (children, source, recurse = recursive) => {
    const screen = value => screenAdjectiveMatch(value, tests, 0, world);
    const scan = recurse ? scanRecursiveHostChildren(children, screen, value =>
      predicate("getHostEnabled", value) ? query("getHostChildren", value) : null, 65536 - inspected)
      : scanChildren(children, screen);
    if (recurse) inspected += scan.inspected;
    if (result.matches.length + scan.matches.length > 65536) throw new Error("Toy collection exceeds the 65536-entry inspection budget.");
    result.matches = result.matches.concat(scan.matches);
    result.scans.push({ source, ...scan });
  };
  if (holder !== null) {
    scanToys(query("getHostChildren", holder), holder);
  } else {
    scanToys(query("getAreaChildren"), "area");
    const pets = scanChildren(query("getAreaChildren"), value => screenPetMatch(value, {
      getShouldIBeDeleted: target => predicate("getShouldIBeDeleted", target),
      isPet: target => predicate("isPet", target),
    }));
    result.scans.push({ source: "area-pets", ...pets });
    for (const pet of pets.matches) {
      if (pet === null) throw new Error("Native pet-host collection would dereference a null sprite.");
      scanToys(query("getHostChildren", pet), pet, false);
    }
  }
  result.matches = result.matches.filter(value => value !== null);
  return result;
}

export function genericFindToyMatch(actor, match, preferFavorite, personality, world, nextRandom) {
  resolveSpriteTarget(actor);
  if (actor?.kind !== "pet" || typeof preferFavorite !== "boolean") {
    throw new Error("Generic toy search requires a pet actor and an explicit favorite flag.");
  }
  const result = { selected: null, reason: null, calls: [], collections: [], familiarity: [],
    rooted: [], screenings: [], candidates: [], selection: null };
  const { query, predicate } = queries(world, result.calls);
  const chance = percent => {
    const sampled = samplePercentChance(percent, nextRandom);
    result.calls.push({ name: "percentChance", ...sampled });
    return sampled.passed;
  };
  const finish = reason => Object.assign(result, { reason });
  if (preferFavorite) {
    const favorite = query("getFavoriteToy", actor);
    resolveSpriteTarget(favorite);
    if (favorite !== null && !predicate("isSpriteInContainer", actor, favorite) && !chance(25)) {
      result.selected = favorite;
      return finish("favorite");
    }
  }
  const collect = (holder, append) => {
    const request = { recursive: false, holder, excludeSpecial: false, append };
    const entries = query("getAllToys", request);
    if (!Array.isArray(entries) || entries.length + (append ? result.candidates.length : 0) > 65536) {
      throw new Error("Toy collection must return an array within the 65536-entry inspection budget.");
    }
    for (const value of entries) resolveSpriteTarget(value);
    result.collections.push({ ...request, entries: [...entries] });
    result.candidates = append ? [...result.candidates, ...entries] : [...entries];
  };
  collect(null, false);
  if ((result.candidates.length === 0 || chance(50)) &&
      predicate("isShelfHere") && !predicate("isShelfMinimized")) {
    const shelf = query("getCase");
    resolveSpriteTarget(shelf);
    collect(shelf, true);
  }
  result.candidates = result.candidates.filter(value => {
    const known = knowsSprite(personality?.associations, value);
    result.familiarity.push({ target: value, known });
    return known;
  });
  result.candidates = result.candidates.filter(value => {
    const rooted = predicate("getRooted", value);
    result.rooted.push({ target: value, rooted });
    return !rooted;
  });
  if (result.candidates.length === 0) return finish("no-unrooted-known-toys");
  result.candidates = result.candidates.filter(value => {
    const screening = screenAdjectiveMatch(value, match?.tests, match?.mode, world);
    result.screenings.push({ target: value, ...screening });
    return screening.matched;
  });
  if (result.candidates.length === 0) return finish("no-match");
  const raw = randomSample(nextRandom), draw = raw >> 2, index = draw % result.candidates.length;
  result.selection = { raw, draw, count: result.candidates.length, index };
  result.selected = result.candidates[index];
  return finish("random-candidate");
}
