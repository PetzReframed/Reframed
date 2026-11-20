import { isSignedInteger, resolveSpriteTarget, matchBehaviorTrait, matchSpriteAttitude,
  createSpriteDescriptor, randomSample, mapTraitToRange } from "./goal-selection.js";
import { createPetWillingness } from "./pet-willingness.js";
import { getSpriteRelationship } from "./sprite-relationships.js";
import { meetFoodFinickinessRequirement } from "./food-acceptance.js";
import { findFoodSceneCandidates, createSpriteSpatialReaders } from "./sprite-scene.js";
import { collectSceneToys, genericFindToyMatch } from "./toy-search.js";
import { createNativeSpriteContext } from "./sprite-context.js";

function target(value) {
  resolveSpriteTarget(value);
  return value;
}

export function nearbyPetInteractionChance(field3e1c) {
  if (!isSignedInteger(field3e1c)) throw new Error("Nearby-pet chance requires signed pet field +0x3e1c.");
  return field3e1c < 600 ? 90 : field3e1c < 1200 ? 70 : 40;
}

export function findTugToy(findMatchingToy) {
  if (typeof findMatchingToy !== "function") throw new Error("Tug search requires an explicit toy-match query.");
  for (const value of [35, 29]) {
    const found = target(findMatchingToy({ adjective: 2, test: 0, value, flag: false }));
    if (found !== null) return found;
  }
  return null;
}

export function tugGoalFilter(input, personality, world, nextRandom, nextMilliseconds) {
  if (!input || ![input.age, input.petField4900, input.petField3e1c, input.searchContext,
    input.eventName, input.shellField30].every(isSignedInteger) || input.age < 0 || input.age > 100 ||
    input.petField4900 < -32768 || input.petField4900 > 32767 || !input.goalFlags ||
    ![input.goalFlags.field19, input.goalFlags.field1a, input.goalFlags.field1b].every(value =>
      Number.isInteger(value) && value >= 0 && value <= 255) || !world || !personality) {
    throw new Error("Tug filter requires age 0..100, signed short +0x4900, signed context/event/shell/+0x3e1c fields, three byte goal flags and explicit personality/world inputs.");
  }
  if (target(input.actor)?.kind !== "pet") throw new Error("Tug filter actor must be an explicit pet.");
  const state = { ...personality, spriteDescriptor: Array.isArray(personality.spriteDescriptor)
    ? personality.spriteDescriptor.map(entry => ({ ...entry })) : personality.spriteDescriptor };
  if (typeof world === "function") world = world(state);
  if (!world || typeof world !== "object") throw new Error("Tug world factory must return explicit world queries.");
  target(input.primary); target(input.secondary); target(world.cursor);
  const result = { passedGates: false, filterValue: 0, priority: null, reason: null,
    primary: input.primary, secondary: input.secondary, draw: null, chance: null, calls: [],
    traitMatches: [], targetMatches: [], spriteDescriptor: state.spriteDescriptor, components: null };
  const finish = () => { result.spriteDescriptor = state.spriteDescriptor; return result; };
  const reject = reason => { result.reason = reason; return finish(); };
  const query = (name, ...args) => {
    if (typeof world[name] !== "function") throw new Error(`Tug filter requires the world query ${name}.`);
    result.calls.push({ name, args: args.map(arg => arg === input.actor ? "actor"
      : arg === result.primary ? "primary" : arg === result.secondary ? "secondary" : arg) });
    return world[name](...args);
  };
  const predicate = (name, ...args) => {
    const value = query(name, ...args);
    if (typeof value !== "boolean") throw new Error(`Tug query ${name} must return a boolean.`);
    return value;
  };
  const integer = (name, ...args) => {
    const value = query(name, ...args);
    if (!isSignedInteger(value)) throw new Error(`Tug query ${name} must return a signed integer.`);
    return value;
  };
  const traitMatch = (index, width) => {
    const trait = index === 0 ? state.liveliness : state.playfulness;
    const value = matchBehaviorTrait(trait, 100, width);
    result.traitMatches.push({ index, width, value });
    return value;
  };
  const adultTo = (first, second) => integer("getAge", first, first) >= 50 && integer("getAge", first, second) <= 30;
  if (input.petField4900 !== -1 && input.goalFlags.field19 === 0) return reject("pet-field-4900");
  if (input.age < 6 && input.goalFlags.field1a === 0) return reject("newborn");
  if (input.age >= 6 && input.age < 12 && input.goalFlags.field1b === 0) return reject("infant");
  if (input.searchContext !== 0) return reject("search-context");
  if (integer("getAdjective", input.actor, 1) !== 1) return reject("actor-adjective-1");
  if (input.shellField30 === 0) return reject("shell-field-30");
  if (!predicate("amIOKToDoStuff")) return reject("not-okay-to-do-stuff");
  if (result.primary !== null) {
    if (integer("getAdjective", result.primary, 0) === 4) return reject("primary-adjective-0-four");
    if (integer("getAdjective", result.primary, 0) === 5) return reject("primary-adjective-0-five");
  }
  let petTraits = 0, userTraits = 0, bonus = 0;
  if (input.eventName === 19) {
    if (result.secondary?.kind !== "pet") return reject("secondary-not-pet");
    if (!predicate("secondaryPredicate18", result.secondary)) return reject("secondary-predicate-18");
    result.chance = nearbyPetInteractionChance(input.petField3e1c);
    if (typeof nextRandom !== "function") throw new Error("Pet-event tug filtering requires a raw random provider.");
    const raw = randomSample(nextRandom);
    result.draw = (raw >> 2) % 100;
    if (result.draw >= result.chance) return reject("nearby-pet-chance");
    if (predicate("alreadyInvolvedWith", result.secondary, 19, false)) return reject("already-involved");
    if (result.primary !== null && result.primary.kind !== "empty") return reject("primary-already-present");
    result.primary = findTugToy(request => query("findMatchingToy", request));
    if (result.primary === null) return reject("no-toy-found");
    if (adultTo(input.actor, result.secondary) || adultTo(result.secondary, input.actor)) return reject("adult-relationship-range");
    const forward = integer("relationshipField08", input.actor, result.secondary);
    const reverse = integer("relationshipField08", result.secondary, input.actor);
    if (!predicate("feelOkay", result.secondary)) return reject("relationship-not-okay");
    if (predicate("feelFinicky", result.secondary)) return reject("relationship-finicky");
    if (forward < 1 || forward > 2 || reverse < 1 || reverse > 2) return reject("relationship-field08-range");
    petTraits = ((traitMatch(1, 100) + traitMatch(0, 100)) | 0);
    petTraits = Math.trunc(petTraits / 2) | 0;
  } else if (input.eventName === 20) {
    if (result.primary === null || result.primary.kind === "empty") return reject("missing-user-toy");
    if (predicate("isSpriteInStrongContainer", result.primary)) return reject("strong-container");
    if (integer("getAdjective", result.primary, 2) !== 35) return reject("not-user-tug-toy");
    if (result.secondary !== world.cursor) return reject("secondary-not-cursor");
    bonus = 500;
    userTraits = (traitMatch(0, 50) + traitMatch(1, 50)) | 0;
    userTraits = Math.trunc(userTraits / 6) | 0;
  } else return reject("event");

  for (const [label, sprite] of [["primary", result.primary], ["secondary", result.secondary]]) {
    if (!predicate("feelOkay", sprite)) return reject(`${label}-not-okay`);
    if (predicate("feelFinicky", sprite)) return reject(`${label}-finicky`);
    let match = null;
    if (sprite?.kind !== "empty") {
      const classified = sprite === null ? null
        : { ...sprite, getAdjective: index => integer("getAdjective", sprite, index) };
      match = matchSpriteAttitude(state.associations, classified, state.spriteDescriptor,
        100, 100, nextMilliseconds);
      if (match.comparison !== null) state.spriteDescriptor = match.comparison.receiver;
    }
    result.targetMatches.push({ target: label, value: match === null ? 0 : match.score, match });
  }
  const primary = Math.trunc(result.targetMatches[0].value / 3) | 0;
  const secondary = Math.trunc(result.targetMatches[1].value / 3) | 0;
  result.components = { primary, secondary, petTraits, userTraits, bonus };
  result.priority = 98;
  result.filterValue = (primary + secondary + petTraits + userTraits + bonus) | 0;
  result.passedGates = true;
  return finish();
}

export function createTugProbeSample() {
  const adjectives = (patch = {}) => Object.assign(Array(37).fill(-1), patch);
  const scene = (patch = {}) => ({ deleteFlag: 0, hostArea: "room", hostSprite: null, shelfState: 0, rooted: false, children: [],
    grabbing: null, controlSprite: null, grabable: true, predicate264: false, field3c6c: 1, field353c: 1,
    point: { x: 50, y: 50 }, drawRect: { left: 0, top: 0, right: 100, bottom: 100 }, ...patch });
  const willingness = () => ({ relationship00: 50, finickiness: 0, biorhythms: { 0: 50, 1: 50, 3: 0, 4: 0, 8: 30 },
    traits: { 0: 50, 2: 50, 10: 50, 16: 0 },
    emotions: { 2: 0, 4: 0, 6: 0, 8: 0, 10: 0 }, predicate20: false, predicate1c: false, meetsFoodRequirement: true });
  const actor = { kind: "pet", id: 1, guidHex: "1".repeat(32), adjectives: adjectives({ 1: 1 }),
    willingness: willingness(), scene: scene() };
  const goalSlots = () => Array.from({ length: 10 }, () => ({ goalIndex: -1, priority: 0, primary: null, secondary: null }));
  actor.goalSlots = goalSlots();
  const memory = () => ({ associations: { spriteKeys: [], goalKeys: [], values: [], timestamps: [], affinities: [] },
    spriteDescriptor: createSpriteDescriptor(() => -1),
    confidence: { base: 50, modifier: 0, period: 60, stamp: 0, flag12: 0 } });
  return {
    age: 30, petField4900: -1, petField3e1c: 0, searchContext: 0, eventName: 20, shellField30: 1,
    goalFlags: { field19: 0, field1a: 0, field1b: 0 },
    primary: "toy", secondary: "cursor", random: 0, milliseconds: 0,
    useNativeWillingness: false, useRelationshipMemory: false, useNativeFoodAcceptance: false, randomSequence: [0, 0, 0],
    useNativeFoodScene: false,
    useNativeToySearch: false,
    useNativeWorldContext: false, registeredGoals: [],
    foodPlacementCandidates: ["support"],
    foodScene: { children: ["support"], area: "room", case: "case", fallback: "shelfFallback" },
    relationshipShell: { flag2b: 0, field274: 0, field30: 1 }, relationshipPersonalities: { partner: memory() },
    sprites: { actor, toy: { kind: "object", id: 100, adjectives: adjectives({ 0: 0, 2: 35 }), willingness: willingness(),
      foodLocation: { x: 50, y: 50 }, scene: scene() },
      support: { kind: "object", id: 102, adjectives: adjectives({ 8: 75, 23: 75 }), willingness: willingness(),
        foodDrawRect: { left: 0, top: 0, right: 100, bottom: 100 }, scene: scene() },
      case: { kind: "object", id: 103, scene: scene({ caseState: 1, point: { x: 150, y: 150 } }) },
      shelfFallback: { kind: "object", id: 104, scene: scene({ point: { x: 250, y: 250 } }) },
      cursor: { kind: "object", id: 101, adjectives: adjectives(), willingness: willingness(), scene: scene() },
      partner: { kind: "pet", id: 2, guidHex: "2".repeat(32), adjectives: adjectives({ 1: 1 }),
        willingness: willingness(), scene: scene(), goalSlots: goalSlots() },
      empty: { kind: "empty" } },
    observations: { okayToDoStuff: true, secondaryPredicate18: true, alreadyInvolved: false,
      found35: "toy", found29: null, strongContainer: false, actorAge: 30, partnerAge: 30,
      forwardRelationship08: 1, reverseRelationship08: 1, feelOkay: true, feelFinicky: false },
    personality: { liveliness: { base: 50, field08: 0, flag12: 0 }, playfulness: { base: 50, field08: 0, flag12: 0 },
      ...memory() },
  };
}

export function probeTugGoal(snapshot) {
  if (snapshot?.useNativeWorldContext !== undefined && typeof snapshot.useNativeWorldContext !== "boolean") {
    throw new Error("useNativeWorldContext must be a boolean.");
  }
  if (snapshot?.useNativeToySearch !== undefined && typeof snapshot.useNativeToySearch !== "boolean") {
    throw new Error("useNativeToySearch must be a boolean.");
  }
  if (snapshot?.useNativeToySearch && !snapshot.useNativeWillingness) {
    throw new Error("Native toy search requires native willingness mode for its shared random stream.");
  }
  if (snapshot?.useNativeFoodScene !== undefined && typeof snapshot.useNativeFoodScene !== "boolean") {
    throw new Error("useNativeFoodScene must be a boolean.");
  }
  if (snapshot?.useNativeFoodScene && !snapshot.useNativeFoodAcceptance) {
    throw new Error("Native food scene requires native food acceptance mode.");
  }
  if (snapshot?.useNativeFoodAcceptance !== undefined && typeof snapshot.useNativeFoodAcceptance !== "boolean") {
    throw new Error("useNativeFoodAcceptance must be a boolean.");
  }
  if (snapshot?.useNativeFoodAcceptance && !snapshot.useNativeWillingness) {
    throw new Error("Native food acceptance requires native willingness mode.");
  }
  if (snapshot?.useRelationshipMemory !== undefined && typeof snapshot.useRelationshipMemory !== "boolean") {
    throw new Error("useRelationshipMemory must be a boolean.");
  }
  if (snapshot?.useRelationshipMemory && !snapshot.useNativeWillingness) {
    throw new Error("Relationship memory requires native willingness mode.");
  }
  if (snapshot?.useNativeWillingness !== undefined && typeof snapshot.useNativeWillingness !== "boolean") {
    throw new Error("useNativeWillingness must be a boolean.");
  }
  if (!snapshot || !snapshot.sprites || !snapshot.observations ||
      (!snapshot.useNativeWillingness && (!Number.isInteger(snapshot.random) || snapshot.random < 0 || snapshot.random > 32767)) ||
      !Number.isInteger(snapshot.milliseconds) ||
      snapshot.milliseconds < 0 || snapshot.milliseconds > 0xffffffff) {
    throw new Error("Tug probe requires explicit sprites, observations, raw random and unsigned millisecond samples.");
  }
  const sprite = key => {
    if (key === null) return null;
    if (typeof key !== "string" || !Object.hasOwn(snapshot.sprites, key)) throw new Error("Unknown tug probe sprite reference.");
    return target(snapshot.sprites[key]);
  };
  const actor = sprite("actor"), observations = snapshot.observations;
  const world = {
    cursor: sprite("cursor"),
    getAdjective: (value, index) => {
      if (!value || !Array.isArray(value.adjectives) || value.adjectives.length !== 37) {
        throw new Error("Probe sprites require exactly 37 explicit adjective values.");
      }
      return value.adjectives[index];
    },
    amIOKToDoStuff: () => observations.okayToDoStuff,
    secondaryPredicate18: () => observations.secondaryPredicate18,
    alreadyInvolvedWith: () => observations.alreadyInvolved,
    findMatchingToy: request => sprite(request.value === 35 ? observations.found35 : observations.found29),
    isSpriteInStrongContainer: () => observations.strongContainer,
    getAge: (_reader, value) => value === actor ? observations.actorAge : observations.partnerAge,
    relationshipField08: from => from === actor ? observations.forwardRelationship08 : observations.reverseRelationship08,
    feelOkay: () => observations.feelOkay,
    feelFinicky: () => observations.feelFinicky,
  };
  const randomSamples = [];
  let willingness = null;
  let willingnessWorld = null;
  let relationshipEvaluations = null, noveltyReads = null;
  const foodEvaluations = snapshot.useNativeFoodAcceptance ? [] : null;
  const foodSceneEvaluations = snapshot.useNativeFoodScene ? [] : null;
  let foodSpatialCalls = null;
  const toySearchEvaluations = snapshot.useNativeToySearch ? [] : null;
  const toyCollections = snapshot.useNativeToySearch ? [] : null;
  let toySpatialCalls = null;
  let nextRandom = () => snapshot.random;
  if (snapshot.useNativeWillingness) {
    if (!Array.isArray(snapshot.randomSequence)) throw new Error("Native willingness requires an explicit randomSequence array.");
    nextRandom = () => {
      if (randomSamples.length >= snapshot.randomSequence.length) throw new Error("Native willingness randomSequence exhausted.");
      const raw = randomSample(() => snapshot.randomSequence[randomSamples.length]);
      randomSamples.push(raw);
      return raw;
    };
    willingnessWorld = {
      getBiorhythm: (value, index) => value.willingness?.biorhythms?.[index],
      getTraitValue: (value, index) => index === 9 ? value.willingness?.finickiness : value.willingness?.traits?.[index],
      relationshipField00: value => value.willingness?.relationship00,
      getEmotion: (index, value) => value.willingness?.emotions?.[index],
      getCursor: () => world.cursor,
      getAdjective: world.getAdjective,
      meetsFoodRequirement: value => value.willingness?.meetsFoodRequirement,
      predicate20: value => value.willingness?.predicate20,
      predicate1c: value => value.willingness?.predicate1c,
    };
    willingness = createPetWillingness(actor, willingnessWorld, nextRandom);
    world.amIOKToDoStuff = willingness.amIOKToDoStuff;
    world.feelOkay = willingness.feelOkay;
    world.feelFinicky = willingness.feelFinicky;
  }
  const createSpatial = () => createSpriteSpatialReaders(actor, {
    getCase: () => sprite(snapshot.foodScene?.case),
    getArea: () => snapshot.foodScene?.area,
    getHostAsArea: value => value.scene?.hostArea,
    getHostAsSprite: value => sprite(value.scene?.hostSprite),
    getCaseState: value => value.scene?.caseState,
    predicate1c: value => value.willingness?.predicate1c,
    getTargetShelfState: value => value.scene?.shelfState,
    getShell: () => snapshot.relationshipShell,
    getShelfFallback: () => sprite(snapshot.foodScene?.fallback),
    getCursor: () => world.cursor,
    getLocation: value => value.scene?.point,
    getDrawRect: value => value.scene?.drawRect,
  });
  const sceneWorld = {
    getAdjective: world.getAdjective,
    getShouldIBeDeleted: value => {
      const flag = value.scene?.deleteFlag;
      if (!Number.isInteger(flag) || flag < 0 || flag > 255) throw new Error("Native scene requires a byte deleteFlag.");
      return flag !== 0;
    },
    getAreaChildren: () => {
      if (!Array.isArray(snapshot.foodScene?.children)) throw new Error("Native scene requires an explicit host children array.");
      return snapshot.foodScene.children.map(sprite);
    },
    getHostChildren: value => {
      if (!Array.isArray(value.scene?.children)) throw new Error("Native toy collection requires explicit sprite host children.");
      return value.scene.children.map(sprite);
    },
    isPet: value => value.kind === "pet",
  };
  let worldContextCalls = null, worldContextSpatialCalls = null;
  if (snapshot.useNativeWorldContext) {
    const spatial = createSpatial();
    worldContextSpatialCalls = spatial.calls;
    const context = createNativeSpriteContext(actor, {
      ...sceneWorld,
      getCursor: () => world.cursor,
      getGrabbing: value => sprite(value.scene?.grabbing),
      getControlSprite: value => sprite(value.scene?.controlSprite),
      getHostAsSprite: value => sprite(value.scene?.hostSprite),
      getRooted: value => value.scene?.rooted,
      predicate1c: value => value.willingness?.predicate1c,
      getTargetShelfState: value => value.scene?.shelfState,
      getField3c6c: value => value.scene?.field3c6c,
      getGrabable: value => value.scene?.grabable,
      predicate264: value => value.scene?.predicate264,
      getField353c: value => value.scene?.field353c,
      getCase: () => sprite(snapshot.foodScene?.case),
      isShelfHere: spatial.isShelfHere, isShelfMinimized: spatial.isShelfMinimized,
      getGoalSlot: (value, index) => {
        if (!Array.isArray(value.goalSlots) || !value.goalSlots[index]) throw new Error("Native context requires the reached goal slot.");
        return value.goalSlots[index];
      },
      getGoalTarget: (request, field) => sprite(request[field]),
      getRegisteredGoal: index => {
        if (!Array.isArray(snapshot.registeredGoals)) throw new Error("Native context requires an explicit registeredGoals array.");
        return snapshot.registeredGoals[index] ?? null;
      },
      getBiorhythm: (value, index) => value.willingness?.biorhythms?.[index],
    });
    worldContextCalls = context.calls;
    world.isSpriteInStrongContainer = context.isSpriteInStrongContainer;
    world.alreadyInvolvedWith = context.alreadyInvolvedWith;
    world.getAge = (_reader, value) => context.getPetBiorhythm(value, 8);
  }
  if (snapshot.useNativeToySearch) {
    const spatial = createSpatial();
    toySpatialCalls = spatial.calls;
    world.findMatchingToy = request => {
      const projected = genericFindToyMatch(actor, { tests: [request], mode: 0 }, request.flag, snapshot.personality, {
        ...sceneWorld,
        getAllToys: request => {
          const collected = collectSceneToys(request.holder, sceneWorld);
          toyCollections.push({ request, ...collected });
          return collected.matches;
        },
        getRooted: value => value.scene?.rooted,
        isShelfHere: spatial.isShelfHere,
        isShelfMinimized: spatial.isShelfMinimized,
        getCase: () => sprite(snapshot.foodScene?.case),
      }, nextRandom);
      toySearchEvaluations.push({ request, ...projected });
      return projected.selected;
    };
  }
  let filterWorld = world;
  if (snapshot.useRelationshipMemory || snapshot.useNativeFoodAcceptance) {
    relationshipEvaluations = snapshot.useRelationshipMemory ? [] : null;
    noveltyReads = snapshot.useRelationshipMemory ? [] : null;
    filterWorld = state => {
      const states = new Map([[actor, state]]);
      const relationship = (reader, value, suppressNovelty = false) => {
        if (!states.has(reader)) {
          const key = Object.keys(snapshot.sprites).find(key => snapshot.sprites[key] === reader);
          if (!snapshot.relationshipPersonalities || !Object.hasOwn(snapshot.relationshipPersonalities, key) ||
              !snapshot.relationshipPersonalities[key]) throw new Error("Missing relationship personality for the queried pet.");
          states.set(reader, { ...snapshot.relationshipPersonalities[key] });
        }
        const personality = states.get(reader);
        const projected = getSpriteRelationship(personality, value, suppressNovelty, {
          getShell: () => snapshot.relationshipShell,
          getAdjective: world.getAdjective,
          getEmptySprite: () => sprite("empty"),
          mapTraitToRange: (_index, first, last) => {
            const mapped = mapTraitToRange(personality.confidence, first, last, () => snapshot.milliseconds);
            personality.confidence = mapped.trait.source.state;
            noveltyReads.push({ reader: reader.id, ...mapped });
            return mapped.value;
          },
        }, nextRandom, () => snapshot.milliseconds);
        personality.spriteDescriptor = projected.spriteDescriptor;
        relationshipEvaluations.push({ reader: reader.id, target: value?.id ?? null, ...projected });
        return projected;
      };
      if (snapshot.useRelationshipMemory) {
        world.relationshipField08 = (reader, value) => relationship(reader, value).field08;
        willingnessWorld.relationshipField00 = (value, suppress) => relationship(actor, value, suppress).field00;
      }
      if (snapshot.useNativeFoodAcceptance) {
        const spatial = snapshot.useNativeFoodScene ? createSpatial() : null;
        foodSpatialCalls = spatial?.calls ?? null;
        willingnessWorld.meetsFoodRequirement = value => {
          const projected = meetFoodFinickinessRequirement(actor, value, state, {
            getAdjective: world.getAdjective,
            getTraitValue: willingnessWorld.getTraitValue,
            getBiorhythm: willingnessWorld.getBiorhythm,
            findFoodPlacementCandidates: request => {
              if (snapshot.useNativeFoodScene) {
                const projected = findFoodSceneCandidates(sceneWorld.getAreaChildren(), request, sceneWorld);
                foodSceneEvaluations.push(projected);
                return projected.matches;
              }
              if (!Array.isArray(snapshot.foodPlacementCandidates)) {
                throw new Error("Native food placement requires explicit foodPlacementCandidates.");
              }
              return snapshot.foodPlacementCandidates.map(sprite);
            },
            getSpriteLocation: (_reader, value) => spatial ? spatial.getSpriteLocation(value) : value?.foodLocation,
            getSpriteDrawRect: (_reader, value) => spatial ? spatial.getSpriteDrawRect(value) : value?.foodDrawRect,
          }, () => snapshot.milliseconds);
          state.spriteDescriptor = projected.spriteDescriptor;
          foodEvaluations.push({ target: value?.id ?? null, ...projected });
          return projected.accepted;
        };
      }
      return world;
    };
  }
  const result = tugGoalFilter({ ...snapshot, actor, primary: sprite(snapshot.primary), secondary: sprite(snapshot.secondary) },
    snapshot.personality, filterWorld, nextRandom, () => snapshot.milliseconds);
  return { ...result, willingnessCalls: willingness?.calls ?? null, randomSamples: willingness ? randomSamples : null,
    relationshipEvaluations, noveltyReads, noveltyEvents: relationshipEvaluations?.flatMap(entry => entry.events) ?? null,
    foodEvaluations, foodSceneEvaluations, foodSpatialCalls, toySearchEvaluations, toyCollections, toySpatialCalls,
    worldContextCalls, worldContextSpatialCalls };
}
