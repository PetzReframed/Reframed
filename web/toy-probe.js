import { createTugProbeSample } from "./tug-goal.js";
import { resolveSpriteTarget, randomSample } from "./goal-selection.js";
import { createSpriteSpatialReaders } from "./sprite-scene.js";
import { createNativeSpriteContext } from "./sprite-context.js";
import { collectSceneToys, genericFindToyMatch } from "./toy-search.js";
import { findFavoriteToy } from "./favorite-toy.js";

export function createToyProbeSample() {
  const snapshot = createTugProbeSample();
  snapshot.preferFavorite = true;
  snapshot.match = { tests: [{ adjective: 2, test: 0, value: 35 }], mode: 0 };
  snapshot.globalSprites = ["toy", "partner"];
  snapshot.epochSeconds = 1700000000;
  snapshot.randomSequence = [100];
  snapshot.foodScene.children = ["toy", "partner"];
  for (const value of Object.values(snapshot.sprites)) if (value.scene) value.scene.hostEnabled = false;
  snapshot.sprites.toy.adjectives[0] = 6;
  Object.assign(snapshot.personality.associations, {
    spriteKeys: [{ id: 100, guidHex: "0".repeat(32), indices: [0] }], values: [0], timestamps: [0] });
  return snapshot;
}

export function probeToySearch(snapshot) {
  if (!snapshot || !snapshot.sprites || !Array.isArray(snapshot.randomSequence) ||
      !Number.isInteger(snapshot.milliseconds) || snapshot.milliseconds < 0 || snapshot.milliseconds > 0xffffffff) {
    throw new Error("Toy probe requires sprites, randomSequence and unsigned milliseconds.");
  }
  const sprite = key => {
    if (key === null) return null;
    if (typeof key !== "string" || !Object.hasOwn(snapshot.sprites, key)) throw new Error("Unknown toy probe sprite reference.");
    const value = snapshot.sprites[key]; resolveSpriteTarget(value); return value;
  };
  const references = values => {
    if (!Array.isArray(values) || values.length > 65536) throw new Error("Toy probe requires a sprite reference array within 65536 entries.");
    return values.map(sprite);
  };
  const byteFlag = (value, field) => {
    const flag = value.scene?.[field];
    if (!Number.isInteger(flag) || flag < 0 || flag > 255) throw new Error(`Toy probe requires byte ${field}.`);
    return flag !== 0;
  };
  const actor = sprite("actor"), personality = { ...snapshot.personality,
    spriteDescriptor: Array.isArray(snapshot.personality?.spriteDescriptor)
      ? snapshot.personality.spriteDescriptor.map(value => ({ ...value })) : snapshot.personality?.spriteDescriptor };
  const favorites = [], collections = [], randomSamples = [];
  const world = {
    getGlobalSprites: () => references(snapshot.globalSprites),
    getClassId: value => value.id, isPet: value => value.kind === "pet",
    getAdjective: (value, index) => {
      if (!Array.isArray(value.adjectives) || value.adjectives.length !== 37) throw new Error("Toy probe requires 37 adjective values.");
      return value.adjectives[index];
    },
    getEpochSeconds: () => snapshot.epochSeconds, getEmptySprite: () => sprite("empty"),
    getAreaChildren: () => references(snapshot.foodScene?.children),
    getHostChildren: value => references(value.scene?.children),
    getHostEnabled: value => {
      if (typeof value.scene?.hostEnabled !== "boolean") throw new Error("Toy probe requires boolean hostEnabled.");
      return value.scene.hostEnabled;
    },
    getShouldIBeDeleted: value => byteFlag(value, "deleteFlag"),
    getRooted: value => value.scene?.rooted,
    getCase: () => sprite(snapshot.foodScene?.case), getArea: () => snapshot.foodScene?.area,
    getHostAsArea: value => value.scene?.hostArea, getCaseState: value => value.scene?.caseState,
    getHostAsSprite: value => sprite(value.scene?.hostSprite),
    getCursor: () => sprite("cursor"), getGrabbing: value => sprite(value.scene?.grabbing),
    getControlSprite: value => sprite(value.scene?.controlSprite),
  };
  const spatial = createSpriteSpatialReaders(actor, world);
  const context = createNativeSpriteContext(actor, world);
  Object.assign(world, {
    isShelfHere: spatial.isShelfHere, isShelfMinimized: spatial.isShelfMinimized,
    isSpriteInContainer: (_actor, value) => context.isSpriteInContainer(value),
    getAllToys: request => {
      const collection = collectSceneToys(request.holder, world, request);
      collections.push({ request, ...collection }); return collection.matches;
    },
    getFavoriteToy: () => {
      const favorite = findFavoriteToy(personality, world, () => snapshot.milliseconds);
      favorites.push(favorite); personality.spriteDescriptor = favorite.spriteDescriptor;
      return favorite.selected;
    },
  });
  const result = genericFindToyMatch(actor, snapshot.match, snapshot.preferFavorite, personality, world, () => {
    if (randomSamples.length >= snapshot.randomSequence.length) throw new Error("Toy probe randomSequence exhausted.");
    const raw = randomSample(() => snapshot.randomSequence[randomSamples.length]);
    randomSamples.push(raw); return raw;
  });
  return { ...result, favorites, collections, randomSamples, spatialCalls: spatial.calls,
    contextCalls: context.calls, spriteDescriptor: personality.spriteDescriptor };
}
