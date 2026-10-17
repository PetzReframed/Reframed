import { isSignedInteger, resolveSpriteTarget } from "./goal-selection.js";

function queryReader(world, calls) {
  return (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native scene requires the world query ${name}.`);
    let value = world[name](...args);
    if ((name === "getLocation" || name === "getDrawRect") && value && typeof value === "object") value = { ...value };
    calls.push({ name, args, value });
    return value;
  };
}

export function testAdjectiveValue(actual, operation, expected) {
  if (!isSignedInteger(operation)) throw new Error("Adjective operation must be a signed integer.");
  if (operation < 0 || operation > 5) return false;
  if (![actual, expected].every(isSignedInteger)) throw new Error("Adjective comparison requires signed values.");
  switch (operation) {
    case 0: return actual === expected;
    case 1: return actual >= expected;
    case 2: return actual <= expected;
    case 3: return actual !== expected;
    default: return (Math.abs((actual - expected) | 0) | 0) < (operation === 4 ? 10 : 20);
  }
}

export function screenAdjectiveMatch(target, tests, mode, world) {
  if (!Array.isArray(tests) || !isSignedInteger(mode)) throw new Error("Adjective match requires a test array and signed mode.");
  resolveSpriteTarget(target);
  const result = { matched: false, calls: [], tests: [] };
  const query = queryReader(world, result.calls);
  if (target === null) return result;
  const deleted = query("getShouldIBeDeleted", target);
  if (typeof deleted !== "boolean") throw new Error("Deletion query must return a boolean.");
  if (deleted || mode < 0 || mode > 2) return result;
  for (const test of tests) {
    if (!test || !isSignedInteger(test.test)) throw new Error("Adjective test requires a signed operation.");
    let actual = null, passed = false;
    if (test.test >= 0 && test.test <= 5) {
      if (!isSignedInteger(test.adjective)) throw new Error("Adjective index must be a signed integer.");
      actual = query("getAdjective", target, test.adjective);
      passed = testAdjectiveValue(actual, test.test, test.value);
    }
    result.tests.push({ ...test, actual, passed });
    if (mode === 0 && !passed || mode === 2 && passed) return result;
    if (mode === 1 && passed) return { ...result, matched: true };
  }
  result.matched = mode !== 1;
  return result;
}

export function findFoodSceneCandidates(children, request, world) {
  if (!Array.isArray(children) || children.length > 65536 ||
      !Array.isArray(request?.searchArguments) || request.searchArguments.length !== 2 ||
      request.searchArguments.some(value => value !== 0)) {
    throw new Error("Food scene search requires at most 65536 host entries and the native zero/zero search arguments.");
  }
  return scanHostChildren(children, value => screenAdjectiveMatch(value, request.tests, request.mode, world));
}

export function screenPetMatch(target, world) {
  resolveSpriteTarget(target);
  const result = { matched: false, calls: [] };
  const query = queryReader(world, result.calls);
  if (target === null) return result;
  const deleted = query("getShouldIBeDeleted", target);
  if (typeof deleted !== "boolean") throw new Error("Deletion query must return a boolean.");
  if (deleted) return result;
  const pet = query("isPet", target);
  if (typeof pet !== "boolean") throw new Error("Pet classification query must return a boolean.");
  result.matched = pet;
  return result;
}

export function scanHostChildren(children, screen) {
  if (!Array.isArray(children) || children.length > 65536 || typeof screen !== "function") {
    throw new Error("Host scan requires at most 65536 entries and a screen callback.");
  }
  const result = { matches: [], screenings: [] };
  for (let index = 0; index < children.length; index++) {
    if (index >= 65536) throw new Error("Food scene scan exceeded the 65536-entry inspection budget.");
    const screened = children[index];
    resolveSpriteTarget(screened);
    const screening = screen(screened);
    if (!screening || typeof screening.matched !== "boolean") throw new Error("Host screen must return an explicit matched boolean.");
    result.screenings.push({ index, target: screened, ...screening });
    if (screening.matched) {
      // The zero-flag Host path reloads the original slot after screening.
      resolveSpriteTarget(children[index]);
      result.matches.push(children[index]);
    }
  }
  return result;
}

export function scanRecursiveHostChildren(children, screen, getChildren, limit = 65536) {
  if (typeof screen !== "function" || typeof getChildren !== "function" ||
      !Number.isInteger(limit) || limit < 0 || limit > 65536) {
    throw new Error("Recursive host scan requires callbacks and an inspection limit within 65536.");
  }
  const frame = children => {
    if (!Array.isArray(children) || children.length > 65536) throw new Error("Recursive host children exceed the 65536-entry budget or are missing.");
    return { children, index: 0 };
  };
  const stack = [frame(children)], result = { matches: [], screenings: [], inspected: 0 };
  while (stack.length) {
    const current = stack[stack.length - 1];
    if (current.index >= current.children.length) { stack.pop(); continue; }
    if (++result.inspected > limit) throw new Error("Recursive host scan exceeded the 65536-entry aggregate inspection budget.");
    const index = current.index++, target = current.children[index];
    resolveSpriteTarget(target);
    if (target === null) continue;
    const screening = screen(target);
    if (!screening || typeof screening.matched !== "boolean") throw new Error("Host screen must return an explicit matched boolean.");
    result.screenings.push({ index, depth: stack.length - 1, target, ...screening });
    if (screening.matched) {
      resolveSpriteTarget(current.children[index]);
      result.matches.push(current.children[index]);
    }
    const reloaded = current.children[index];
    resolveSpriteTarget(reloaded);
    if (reloaded === null) throw new Error("Native recursive host flag reader would dereference a null sprite.");
    const nested = getChildren(reloaded);
    if (nested !== null) stack.push(frame(nested));
  }
  return result;
}

export function createSpriteSpatialReaders(actor, world) {
  resolveSpriteTarget(actor);
  if (actor === null || actor.kind === "empty") throw new Error("Spatial readers require an explicit actor.");
  const calls = [];
  const query = queryReader(world, calls);
  const sprite = (name, ...args) => {
    const value = query(name, ...args);
    resolveSpriteTarget(value);
    return value;
  };
  const required = (value, name) => {
    if (value === null) throw new Error(`Native ${name} would dereference a null sprite.`);
    return value;
  };
  const identity = (name, ...args) => {
    const value = query(name, ...args);
    if (value !== null && (typeof value !== "string" || value.length === 0) && typeof value !== "object") {
      throw new Error(`Native ${name} requires an explicit host identity or null.`);
    }
    return value;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Native ${name} must return a signed integer.`);
    return value;
  };
  const getCase = () => sprite("getCase");
  const point = value => {
    required(value, "location reader");
    const result = query("getLocation", value);
    if (!result || ![result.x, result.y].every(isSignedInteger)) throw new Error("Native location requires signed x/y.");
    return { x: result.x, y: result.y };
  };
  const rectangle = value => {
    required(value, "rectangle reader");
    const result = query("getDrawRect", value);
    if (!result || ![result.left, result.top, result.right, result.bottom].every(isSignedInteger)) {
      throw new Error("Native rectangle requires four signed bounds.");
    }
    return { left: result.left, top: result.top, right: result.right, bottom: result.bottom };
  };
  const shellField = field => {
    const shell = query("getShell");
    if (!shell || !isSignedInteger(shell[field])) throw new Error(`Native shelf substitution requires shell ${field}.`);
    return shell[field];
  };
  function isShelfHere() {
    if (getCase() === null) return false;
    const shelf = required(getCase(), "shelf host reader");
    return identity("getHostAsArea", shelf) === identity("getArea");
  }
  function isShelfMinimized() {
    if (!isShelfHere()) return false;
    return integer("getCaseState", required(getCase(), "shelf state reader")) === 0;
  }
  function isSpriteInShelf(value) {
    resolveSpriteTarget(value);
    if (value !== null) {
      const special = query("predicate1c", value);
      if (typeof special !== "boolean") throw new Error("Native shelf predicate1c must return a boolean.");
      if (special) return integer("getTargetShelfState", value) === 1;
    }
    if (!isShelfHere()) return false;
    return value !== null && sprite("getHostAsSprite", value) === getCase();
  }
  function shelfPoint() {
    const useCase = shellField("field274") !== 0 && shellField("field30") !== 0;
    return point(useCase ? getCase() : sprite("getShelfFallback"));
  }
  return {
    calls, isShelfHere, isShelfMinimized, isSpriteInShelf,
    getSpriteLocation(value) {
      resolveSpriteTarget(value);
      if (value === null) return point(actor);
      if (isSpriteInShelf(value) && isShelfMinimized()) return shelfPoint();
      return point(value);
    },
    getSpriteDrawRect(value) {
      resolveSpriteTarget(value);
      if (value === null) return rectangle(sprite("getCursor"));
      if (isSpriteInShelf(value) && isShelfMinimized()) {
        const { x, y } = shelfPoint();
        return { left: (x - 10) | 0, top: (y - 10) | 0, right: (x + 10) | 0, bottom: (y + 10) | 0 };
      }
      return rectangle(value);
    },
  };
}
