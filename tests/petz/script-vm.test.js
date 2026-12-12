import { runTrace, TRACE_LIMITS } from "/petz/script-vm.js";
import { traceAction } from "/petz/script-trace.js";
import { goalRequestWeight, chooseGoalRequest, idleGoalFilter, initialIdlePlan, idleActionForSpecies,
  BEHAVIOR_TRAIT_NAMES, stepBehaviorValue, readBehaviorTrait, map0To100ToRange, mapTraitToRange,
  lookupGoalAssociation, validateGoalAssociations, projectGoalAttitude, resolveGoalAssociationToken,
  createDefaultGoalRegistry, registerGoalIdentity, matchBehaviorTrait,
  lookupSpriteAssociation, createSpriteDescriptor, overlapDataValues, descriptorSimilarity, matchSpriteAttitude, projectSpriteAttitude,
  distantDogBarkingFilter, distantDogBarkingPlan, patchBackYardScripts,
  createCatMomentState, stepCatMoment, evaluatePetScriptCallback, NativeRandom, nativeTimerRandomSeed } from "/petz/goal-selection.js";
import { NATIVE_GOAL_LABELS, NATIVE_DEFAULT_GOAL_CODES, NATIVE_DEFAULT_GOAL_LIBRARY_ID,
  NATIVE_BACK_YARD_GOAL } from "/petz/native-goals.js";
import { nearbyPetInteractionChance, findTugToy, tugGoalFilter, createTugProbeSample, probeTugGoal } from "/petz/tug-goal.js";
import { createPetWillingness, samplePercentChance } from "/petz/pet-willingness.js";
import { knowsSprite, lookupSpriteAffinity, isTrainableTreat, getSpriteRelationship } from "/petz/sprite-relationships.js";
import { alleleHasState, allelePickState, meetFoodFinickinessRequirement } from "/petz/food-acceptance.js";
import { assignDataValue, createDefaultDataValue } from "/petz/goal-selection.js";
import { testAdjectiveValue, screenAdjectiveMatch, findFoodSceneCandidates, createSpriteSpatialReaders } from "/petz/sprite-scene.js";
import { collectSceneToys, genericFindToyMatch } from "/petz/toy-search.js";
import { createNativeSpriteContext } from "/petz/sprite-context.js";
import { scanRecursiveHostChildren } from "/petz/sprite-scene.js";
import { findFavoriteSprite, findFavoriteToy } from "/petz/favorite-toy.js";
import { createToyProbeSample, probeToySearch } from "/petz/toy-probe.js";
import { createTugExecution, createTugPlanToken, planPhasePosition } from "/petz/tug-execution.js";
import { createTugExecutionSample, createTugAcquisitionSample, createTugStackSample, createTugPlaybackSample, createTugFrameSample, createTugLayeredSample, createTugSchedulingSample, createTugPrimaryActionSample, createTugGazeDialogSample, createTugSpatialSample, createTugSoundSample, createTugResourceSample, createTugFrameCacheSample, createTugRawModificationSample, createTugRawAnatomySample, createTugBaseSizesSample, createTugFrameSizingSample, probeTugExecution } from "/petz/tug-execution-probe.js";
import { createTugRewardLearning, reinforceAssociation } from "/petz/tug-reward.js";
import runNativeResetTests from "/tests/petz/native-action-resets.test.js";
import runNativeTextureLoadingTests from "/tests/petz/native-texture-loading.test.js";
import runNativeLnzResourceBrowserTests from "/tests/petz/native-lnz-resource-browser.test.js";
import runNativePaletteBrowserTests from "/tests/petz/native-palette-browser.test.js";
import runNativeDockingTests from "/tests/petz/native-docking-actions.test.js";
import runNativePickupTests from "/tests/petz/native-pickup-action.test.js";
import runNativePlayTests from "/tests/petz/native-play-actions.test.js";
import runNativeLocomotionTests from "/tests/petz/native-locomotion-action.test.js";
import runNativePetStateTests from "/tests/petz/native-pet-state.test.js";
import runNativeStackResetTests from "/tests/petz/native-stack-reset.test.js";
import runNativeKinematicsTests from "/tests/petz/native-sprite-kinematics.test.js";
import runNativeReachedTests from "/tests/petz/native-locomotion-reached.test.js";
import runNativeMouthDistanceTests from "/tests/petz/native-toy-mouth-distance.test.js";
import runNativeStackRandTests from "/tests/petz/native-stack-rand.test.js";
import runNativeStackOperandTests from "/tests/petz/native-stack-operands.test.js";
import runNativeStackCompressTests from "/tests/petz/native-stack-compress.test.js";
import runNativeScriptQueueTests from "/tests/petz/native-script-queue.test.js";
import runNativeFudgerSetupTests from "/tests/petz/native-fudger-setup.test.js";
import runNativeFudgerStepTests from "/tests/petz/native-fudger-step.test.js";
import runNativeFudgerControlTests from "/tests/petz/native-fudger-controls.test.js";
import runNativeFudgerPassTests from "/tests/petz/native-fudger-pass.test.js";
import runNativeStackStateTests from "/tests/petz/native-stack-state.test.js";
import runNativeStackPlaybackTests from "/tests/petz/native-stack-playback.test.js";
import runNativeFrameReferenceTests from "/tests/petz/native-frame-reference.test.js";
import runNativePlaybackContextTests from "/tests/petz/native-playback-context.test.js";
import runNativeLightFrameTests from "/tests/petz/native-light-frame-update.test.js";
import runNativeFrameUpdateTests from "/tests/petz/native-frame-update.test.js";
import runNativeFrameGeometryTests from "/tests/petz/native-frame-geometry.test.js";
import runNativeSecondaryPlaybackTests from "/tests/petz/native-secondary-playback.test.js";
import runNativeStackControllerCommandTests from "/tests/petz/native-stack-controller-commands.test.js";
import runNativeStackEffectsTests from "/tests/petz/native-stack-effects.test.js";
import runNativeFrameRequestTests from "/tests/petz/native-frame-requests.test.js";
import runNativeStackBlockTests from "/tests/petz/native-stack-blocks.test.js";
import runNativeLayeredActionTests from "/tests/petz/native-layered-actions.test.js";
import runNativeStackSchedulingTests from "/tests/petz/native-stack-scheduling.test.js";
import runNativeScriptCallbackTests from "/tests/petz/native-script-callbacks.test.js";
import runNativeStoredActionTests from "/tests/petz/native-stored-actions.test.js";
import runNativePrimaryActionCommandTests from "/tests/petz/native-primary-action-commands.test.js";
import runNativeActionTransitionTests from "/tests/petz/native-action-transitions.test.js";
import runNativeGazeTargetTests from "/tests/petz/native-gaze-targets.test.js";
import runNativeGazeCommandTests from "/tests/petz/native-gaze-commands.test.js";
import runNativeDialogCoordinationTests from "/tests/petz/native-dialog-coordination.test.js";
import runNativeSpatialCommandTests from "/tests/petz/native-spatial-commands.test.js";
import runNativeRawFrameOffsetTests from "/tests/petz/native-raw-frame-offsets.test.js";
import runNativeSpriteSelectorTests from "/tests/petz/native-sprite-selectors.test.js";
import runNativeSoundPlaybackTests from "/tests/petz/native-sound-playback.test.js";
import runNativeSoundNameTests from "/tests/petz/native-sound-names.test.js";
import runNativeSoundCacheTests from "/tests/petz/native-sound-cache.test.js";
import runNativeFrameDataTests from "/tests/petz/native-frame-data.test.js";
import runNativeScriptStorageTests from "/tests/petz/native-script-storage.test.js";
import runNativeActionResidencyTests from "/tests/petz/native-action-residency.test.js";
import runNativeFrameDataDestructionTests from "/tests/petz/native-frame-data-destruction.test.js";
import runNativeRawFrameCacheTests from "/tests/petz/native-raw-frame-cache.test.js";
import runNativeRawFrameReleaseTests from "/tests/petz/native-raw-frame-release.test.js";
import runNativeRawFrameModificationTests from "/tests/petz/native-raw-frame-modification.test.js";
import runNativeRawBallModifiersTests from "/tests/petz/native-raw-ball-modifiers.test.js";
import runNativeRawFrameAlignmentTests from "/tests/petz/native-raw-frame-alignment.test.js";
import runRawFrameDataTests from "/tests/petz/raw-frame-data.test.js";
import runNativeRawBodyLegsTests from "/tests/petz/native-raw-body-legs.test.js";
import runNativeRawFaceHeadTests from "/tests/petz/native-raw-face-head.test.js";
import runNativeRawEarsFeetTests from "/tests/petz/native-raw-ears-feet.test.js";
import runNativeBaseBallSizesTests from "/tests/petz/native-base-ball-sizes.test.js";
import runRawFrameDirectoryTests from "/tests/petz/raw-frame-directory.test.js";
import runRawFrameSizeDataTests from "/tests/petz/raw-frame-size-data.test.js";
import runNativeFatnessOffsetsTests from "/tests/petz/native-fatness-offsets.test.js";
import runSimulationClockTests from "/tests/petz/simulation-clock.test.js";
import runNativeFramePoseTests from "/tests/petz/native-frame-pose.test.js";
import runNativeCatLegExtensionsTests from "/tests/petz/native-cat-leg-extensions.test.js";
import runNativeDogLegExtensionsTests from "/tests/petz/native-dog-leg-extensions.test.js";
import runNativeSpeciesPoseModsTests from "/tests/petz/native-species-pose-mods.test.js";
import runNativeRawFrameCompositionTests from "/tests/petz/native-raw-frame-composition.test.js";
import runNativeCartesianPoseCacheTests from "/tests/petz/native-cartesian-pose-cache.test.js";
import runNativeExecutionCartesianStateTests from "/tests/petz/native-execution-cartesian-state.test.js";
import runBrowserFileLibraryTests from "/tests/petz/browser-file-library.test.js";
import runBrowserFileBackupTests from "/tests/petz/browser-file-backup.test.js";
import runNativeRetainedVectorTests from "/tests/petz/native-retained-vector.test.js";
import runNativeRetainedDestructionTests from "/tests/petz/native-retained-destruction.test.js";
import runNativeReferenceLinkTests from "/tests/petz/native-reference-link.test.js";
import runNativeCartesianBuffersTests from "/tests/petz/native-cartesian-buffers.test.js";
import runNativeCartesianInvalidationTests from "/tests/petz/native-cartesian-invalidation.test.js";
import runNativeActorCacheHostTests from "/tests/petz/native-actor-cache-host.test.js";
import runCartesianLifecycleHostTests from "/tests/petz/cartesian-lifecycle-host.test.js";
import runNativeFrameBoundsTests from "/tests/petz/native-frame-bounds.test.js";
import runNativeLivePoseTests from "/tests/petz/native-live-pose.test.js";
import runNativeLiveFrameHostTests from "/tests/petz/native-live-frame-host.test.js";
import runNativeLiveAnatomyTests from "/tests/petz/native-live-anatomy.test.js";
import runNativeLiveHeadTests from "/tests/petz/native-live-head.test.js";
import runNativeLiveMoveProjectTests from "/tests/petz/native-live-move-project.test.js";
import runNativeLiveCoordinateTransformTests from "/tests/petz/native-live-coordinate-transform.test.js";
import runNativeLiveHeadRotationTests from "/tests/petz/native-live-head-rotation.test.js";
import runNativeLiveFeetTests from "/tests/petz/native-live-feet.test.js";
import runNativeLiveSizingTests from "/tests/petz/native-live-sizing.test.js";
import runNativeLiveAddedPoseTests from "/tests/petz/native-live-added-pose.test.js";
import runNativeBallStateConstructionTests from "/tests/petz/native-ball-state-construction.test.js";
import runNativeLiveCartesianCacheTests from "/tests/petz/native-live-cartesian-cache.test.js";
import runNativeRawFrameStorageTests from "/tests/petz/native-raw-frame-storage.test.js";
import runNativeLiveRawResourcesTests from "/tests/petz/native-live-raw-resources.test.js";
import runNativeIndividualResourcesTests from "/tests/petz/native-individual-resources.test.js";
import runNativeIndividualRenderingTests from "/tests/petz/native-individual-rendering.test.js";
import runNativeRawMemoryTests from "/tests/petz/native-raw-memory.test.js";
import runNativeMemoryDestructionTests from "/tests/petz/native-memory-destruction.test.js";
import runNativeGeometryRebuildTests from "/tests/petz/native-geometry-rebuild.test.js";
import runNativeAddedBallInitializationTests from "/tests/petz/native-added-ball-initialization.test.js";
import runNativeBallFrameConstructionTests from "/tests/petz/native-ball-frame-construction.test.js";
import runNativeBallFrameDestructionTests from "/tests/petz/native-ball-frame-destruction.test.js";
import runNativeBallzFrameAllocationTests from "/tests/petz/native-ballz-frame-allocation.test.js";
import runNativeInitialFrameSizingTests from "/tests/petz/native-initial-frame-sizing.test.js";
import runNativeDynamicBallSizesTests from "/tests/petz/native-dynamic-ball-sizes.test.js";
import { createNativeFatnessOffsets } from "/petz/native-fatness-offsets.js";
import { createNativeInitialFrameSizing } from "/petz/native-initial-frame-sizing.js";
import { createNativeDynamicBallSizes } from "/petz/native-dynamic-ball-sizes.js";
import { createNativeBaseBallSizes } from "/petz/native-base-ball-sizes.js";
import { decodeRawFrameDirectory } from "/petz/raw-frame-directory.js";
import { decodeRawFrameSizeChanges } from "/petz/raw-frame-size-data.js";
import { createNativeRawFrameModification } from "/petz/native-raw-frame-modification.js";
import { createNativeRawBallModifiers } from "/petz/native-raw-ball-modifiers.js";
import { createNativeRawFrameAlignment } from "/petz/native-raw-frame-alignment.js";
import { createNativeRawBodyLegs } from "/petz/native-raw-body-legs.js";
import { createNativeRawFaceHead } from "/petz/native-raw-face-head.js";
import { createNativeRawEarsFeet } from "/petz/native-raw-ears-feet.js";
import { readRawFrameGroupHeader, decodeRawBallFrame } from "/petz/raw-frame-data.js";
import { rotateNativeAddedOffset } from "/shared/texture-orientation.js";
import { createTransitionModel } from "/petz/transitions.js";
import { normalizePetzAngle, YawMotion, headAimTrace } from "/petz/motion.js";
import { createNativeDepthOrderState } from "/shared/renderer.js";
import { startNativeLayeredAction, stepNativeSecondaryFrames, applyNativeFudgerTarget,
  prepareNativePrimaryProgram, prepareNativeStoredAction, stepNativePrimaryCommands,
  dispatchNativeSceneContacts,
  consumeNativeDownloadAreaContact, rasterNativeFootSprite, setNativeActorDrawRect, setNativeActorHoldPoint,
  stepNativePrimaryUpdate, stepNativePostPublicationTail,
  NativeFrameBoundsCache, prepareBodyModel } from "/petz/texture-body.js";

const results = [];
const op = (command, ...args) => ({ command, arguments: args });
const rand = (low, high) => op("rand2", low, high);
const script = (body, id = 1, variant = 0) => ({
  action: { id }, scriptIndex: variant,
  script: { instructions: [op("startPos"), ...body, op("endPos")].map((item, i) => ({ ...item, word_offset: i })) },
});
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function equal(actual, expected) {
  assert(JSON.stringify(actual) === JSON.stringify(expected), `${JSON.stringify(actual)} != ${JSON.stringify(expected)}`);
}
async function test(name, work) {
  try { await work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}
const noCalls = async () => { throw new Error("Unexpected resolver call"); };
await runNativeTextureLoadingTests(test, equal, assert);
await runNativeLnzResourceBrowserTests(test, equal, assert);
await runNativePaletteBrowserTests(test, equal, assert);
await runNativeResetTests(test, equal, assert);
await runNativeDockingTests(test, equal, assert);
await runNativePickupTests(test, equal, assert);
await runNativePlayTests(test, equal, assert);
await runNativeLocomotionTests(test, equal, assert);
await runNativePetStateTests(test, equal, assert);
await runNativeStackResetTests(test, equal, assert);
await runNativeKinematicsTests(test, equal, assert);
await runNativeReachedTests(test, equal, assert);
await runNativeMouthDistanceTests(test, equal, assert);
await runNativeStackRandTests(test, equal, assert);
await runNativeStackOperandTests(test, equal, assert);
await runNativeStackCompressTests(test, equal, assert);
await runNativeScriptQueueTests(test, equal, assert);
await runNativeFudgerSetupTests(test, equal, assert);
await runNativeFudgerStepTests(test, equal, assert);
await runNativeFudgerControlTests(test, equal, assert);
await runNativeFudgerPassTests(test, equal, assert);
await runNativeStackStateTests(test, equal, assert);
await runNativeStackPlaybackTests(test, equal, assert);
await runNativeFrameReferenceTests(test, equal, assert);
await runNativePlaybackContextTests(test, equal, assert);
await runNativeLightFrameTests(test, equal, assert);
await runNativeFrameUpdateTests(test, equal, assert);
await runNativeFrameGeometryTests(test, equal, assert);
await runNativeSecondaryPlaybackTests(test, equal, assert);
await runNativeStackControllerCommandTests(test, equal, assert);
await runNativeStackEffectsTests(test, equal, assert);
await runNativeFrameRequestTests(test, equal, assert);
await runNativeStackBlockTests(test, equal, assert);
await runNativeLayeredActionTests(test, equal, assert);
await runNativeStackSchedulingTests(test, equal, assert);
await runNativeScriptCallbackTests(test, equal, assert);
await runNativeStoredActionTests(test, equal, assert);
await runNativePrimaryActionCommandTests(test, equal, assert);
await runNativeActionTransitionTests(test, equal, assert);
await runNativeGazeTargetTests(test, equal, assert);
await runNativeGazeCommandTests(test, equal, assert);
await runNativeDialogCoordinationTests(test, equal, assert);
await runNativeSpatialCommandTests(test, equal, assert);
await runNativeRawFrameOffsetTests(test, equal, assert);
await runNativeSpriteSelectorTests(test, equal, assert);
await runNativeSoundPlaybackTests(test, equal, assert);
await runNativeSoundNameTests(test, equal, assert);
await runNativeSoundCacheTests(test, equal, assert);
await runNativeFrameDataTests(test, equal, assert);
await runNativeScriptStorageTests(test, equal, assert);
await runNativeActionResidencyTests(test, equal, assert);
await runNativeFrameDataDestructionTests(test, equal, assert);
await runNativeRawFrameCacheTests(test, equal, assert);
await runNativeRawFrameReleaseTests(test, equal, assert);
await runNativeRawFrameModificationTests(test, equal, assert);
await runNativeRawBallModifiersTests(test, equal, assert);
await runNativeRawFrameAlignmentTests(test, equal, assert);
await runRawFrameDataTests(test, equal, assert);
await runNativeRawBodyLegsTests(test, equal, assert);
await runNativeRawFaceHeadTests(test, equal, assert);
await runNativeRawEarsFeetTests(test, equal, assert);
await runNativeBaseBallSizesTests(test, equal, assert);
await runRawFrameDirectoryTests(test, equal, assert);
await runRawFrameSizeDataTests(test, equal, assert);
await runNativeFatnessOffsetsTests(test, equal, assert);
await runSimulationClockTests(test, equal, assert);
await runNativeFramePoseTests(test, equal, assert);
await runNativeCatLegExtensionsTests(test, equal, assert);
await runNativeDogLegExtensionsTests(test, equal, assert);
await runNativeSpeciesPoseModsTests(test, equal, assert);
await runNativeRawFrameCompositionTests(test, equal, assert);
await runNativeCartesianPoseCacheTests(test, equal, assert);
await runNativeExecutionCartesianStateTests(test, equal, assert);
await runBrowserFileLibraryTests(test, equal, assert);
await runBrowserFileBackupTests(test, equal, assert);
await runNativeRetainedVectorTests(test, equal, assert);
await runNativeRetainedDestructionTests(test, equal, assert);
await runNativeReferenceLinkTests(test, equal, assert);
await runNativeCartesianBuffersTests(test, equal, assert);
await runNativeCartesianInvalidationTests(test, equal, assert);
await runNativeActorCacheHostTests(test, equal, assert);
await runCartesianLifecycleHostTests(test, equal, assert);
await runNativeFrameBoundsTests(test, equal, assert);
await runNativeLivePoseTests(test, equal, assert);
await runNativeLiveFrameHostTests(test, equal, assert);
await runNativeLiveAnatomyTests(test, equal, assert);
await runNativeLiveHeadTests(test, equal, assert);
await runNativeLiveMoveProjectTests(test, equal, assert);
await runNativeLiveCoordinateTransformTests(test, equal, assert);
await runNativeLiveHeadRotationTests(test, equal, assert);
await runNativeLiveFeetTests(test, equal, assert);
await runNativeLiveSizingTests(test, equal, assert);
await runNativeLiveAddedPoseTests(test, equal, assert);
await runNativeBallStateConstructionTests(test, equal, assert);
await runNativeLiveCartesianCacheTests(test, equal, assert);
await runNativeRawFrameStorageTests(test, equal, assert);
await runNativeLiveRawResourcesTests(test, equal, assert);
await runNativeIndividualResourcesTests(test, equal, assert);
await runNativeIndividualRenderingTests(test, equal, assert);
await runNativeRawMemoryTests(test, equal, assert);
await runNativeMemoryDestructionTests(test, equal, assert);
await runNativeGeometryRebuildTests(test, equal, assert);
await runNativeAddedBallInitializationTests(test, equal, assert);
await runNativeBallFrameConstructionTests(test, equal, assert);
await runNativeBallFrameDestructionTests(test, equal, assert);
await runNativeBallzFrameAllocationTests(test, equal, assert);
await runNativeInitialFrameSizingTests(test, equal, assert);
await runNativeDynamicBallSizesTests(test, equal, assert);
const run = (body, seed = 1) => runTrace(script(body), [], noCalls, seed);
const traitState = { base: 50, modifier: 12, period: 60, stamp: 0, flag12: 0 };
const barkingInput = Object.freeze({ age: 12, petField4900: -1, searchContext: 0, adjective1: 1,
  shellFlag2b: false, shellField30: 1, okayToDoStuff: true, eventName: 13, stimulusName: "DistantDog" });
const barkingConfidence = Object.freeze({ base: 80, field08: 0, modifier: 0, period: 60, stamp: 0, flag12: 0 });
const unexpectedSample = () => { throw new Error("Unexpected clock/random/patch call"); };
const patchState = Object.freeze({ stamps: Object.freeze([0,1,2,3,4,5,6,7]), patchedPetId: "previous", patchedSlot: 4 });
const patchInput = Object.freeze({ petId: "pet", matchedPetIds: Object.freeze(["pet"]), downloadedActionCount: 0,
  removeDownloadRequested: false, petFlag3e0c: false, controllerFlag20: true });
const patchRequest = Object.freeze({script:"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp",flag:false});
function foodCase() {
  const snapshot = createTugProbeSample();
  snapshot.useNativeWillingness = true;
  snapshot.useNativeFoodAcceptance = true;
  snapshot.randomSequence = [40];
  const actor = snapshot.sprites.actor, target = snapshot.sprites.toy;
  actor.willingness.finickiness = 51;
  target.adjectives[7] = 2;
  target.adjectives[12] = 1;
  const descriptor = snapshot.personality.spriteDescriptor;
  descriptor[7].base = 0;
  descriptor[40].base = 0;
  descriptor[39].base = 2;
  const world = {
    getAdjective: (value, index) => value.adjectives[index],
    getTraitValue: (value, index) => index === 9 ? value.willingness.finickiness : value.willingness.traits[index],
    getBiorhythm: (value, index) => value.willingness.biorhythms[index],
    findFoodPlacementCandidates: () => snapshot.foodPlacementCandidates.map(key => snapshot.sprites[key]),
    getSpriteLocation: (_reader, value) => value.foodLocation,
    getSpriteDrawRect: (_reader, value) => value.foodDrawRect,
  };
  return { snapshot, actor, target, descriptor, world,
    run: (clock = unexpectedSample) => meetFoodFinickinessRequirement(actor, target, snapshot.personality, world, clock) };
}
function rejectsFood(work, text) {
  let message = null;
  try { work(); } catch (error) { if (!(error instanceof Error)) throw error; message = error.message; }
  assert(message?.includes(text), `Expected ${text}, got ${message}`);
}
const foodSceneRequest = { tests: [{ adjective: 8, test: 1, value: 75 }, { adjective: 23, test: 1, value: 75 }],
  mode: 0, flag: false, searchArguments: [0, 0] };
function spatialCase() {
  const snapshot = createTugProbeSample(), sprites = snapshot.sprites;
  const world = {
    getCase: () => sprites.case, getArea: () => snapshot.foodScene.area,
    getHostAsArea: value => value.scene.hostArea,
    getHostAsSprite: value => value.scene.hostSprite === null ? null : sprites[value.scene.hostSprite],
    getCaseState: value => value.scene.caseState,
    predicate1c: value => value.willingness.predicate1c,
    getTargetShelfState: value => value.scene.shelfState,
    getShell: () => snapshot.relationshipShell,
    getShelfFallback: () => sprites.shelfFallback,
    getCursor: () => sprites.cursor,
    getLocation: value => value.scene.point, getDrawRect: value => value.scene.drawRect,
    getAdjective: (value, index) => value.adjectives[index],
    getShouldIBeDeleted: value => value.scene.deleteFlag !== 0,
  };
  return { snapshot, sprites, world, readers: createSpriteSpatialReaders(sprites.actor, world) };
}
function toySearchCase() {
  const fixture = spatialCase(), { snapshot, sprites } = fixture;
  sprites.toy.adjectives[0] = 6;
  Object.assign(snapshot, { useNativeWillingness: true, useNativeToySearch: true,
    eventName: 19, primary: null, secondary: "partner", randomSequence: [0, 200, 0] });
  snapshot.foodScene.children = ["toy", "partner"];
  Object.assign(snapshot.personality.associations, {
    spriteKeys: [{ id: 100, guidHex: "0".repeat(32), indices: [0] }], values: [0], timestamps: [0] });
  const world = { ...fixture.world,
    getAreaChildren: () => snapshot.foodScene.children.map(key => sprites[key]),
    getHostChildren: value => value.scene.children.map(key => sprites[key]),
    isPet: value => value.kind === "pet",
    getAllToys: () => [sprites.toy],
    getRooted: value => value.scene.rooted,
    isShelfHere: () => false, isShelfMinimized: () => false,
    getFavoriteToy: () => sprites.toy, isSpriteInContainer: () => false,
  };
  const match = { tests: [{ adjective: 2, test: 0, value: 35 }], mode: 0 }, consumed = [];
  const run = (samples = [200, 0], preferFavorite = false) => {
    consumed.length = 0;
    return genericFindToyMatch(sprites.actor, match, preferFavorite, snapshot.personality, world, () => {
      if (consumed.length >= samples.length) throw new Error("Test toy random exhausted.");
      const raw = samples[consumed.length]; consumed.push(raw); return raw;
    });
  };
  return { ...fixture, world, match, run, consumed };
}
function worldContextCase() {
  const fixture = spatialCase(), { sprites, snapshot } = fixture;
  const world = { ...fixture.world,
    getAreaChildren: () => snapshot.foodScene.children.map(key => sprites[key]),
    getCursor: () => sprites.cursor, getGrabbing: value => value.scene.grabbing === null ? null : sprites[value.scene.grabbing],
    getControlSprite: value => value.scene.controlSprite === null ? null : sprites[value.scene.controlSprite],
    isPet: value => value.kind === "pet",
    getRooted: value => value.scene.rooted, getGrabable: value => value.scene.grabable,
    predicate264: value => value.scene.predicate264, getField3c6c: value => value.scene.field3c6c,
    getField353c: value => value.scene.field353c,
    isShelfHere: fixture.readers.isShelfHere, isShelfMinimized: fixture.readers.isShelfMinimized,
    getGoalSlot: (value, index) => value.goalSlots[index],
    getGoalTarget: (request, field) => request[field] === null ? null : sprites[request[field]],
    getRegisteredGoal: index => snapshot.registeredGoals[index] ?? null,
    getBiorhythm: (value, index) => value.willingness.biorhythms[index],
  };
  return { ...fixture, world, context: createNativeSpriteContext(sprites.actor, world) };
}
function favoriteCase() {
  const snapshot = createToyProbeSample(), sprites = snapshot.sprites;
  const world = {
    getGlobalSprites: () => snapshot.globalSprites.map(key => sprites[key]),
    getClassId: value => value.id, isPet: value => value.kind === "pet",
    getAdjective: (value, index) => value.adjectives[index],
    getEpochSeconds: () => snapshot.epochSeconds, getEmptySprite: () => sprites.empty,
    getAreaChildren: () => snapshot.foodScene.children.map(key => sprites[key]),
    getHostChildren: value => value.scene.children.map(key => sprites[key]),
    getHostEnabled: value => value.scene.hostEnabled,
    getShouldIBeDeleted: value => value.scene.deleteFlag !== 0,
  };
  const second = (weight = 30) => {
    Object.assign(sprites.support.adjectives, { 0: 6, 2: 29 });
    snapshot.globalSprites.push("support");
    snapshot.foodScene.children.push("support");
    snapshot.personality.associations.spriteKeys.push({ id: 102, guidHex: "0".repeat(32), indices: [1] });
    snapshot.personality.associations.values.push(weight); snapshot.personality.associations.timestamps.push(0);
  };
  return { snapshot, sprites, world, second,
    rank: (clock = unexpectedSample) => findFavoriteSprite(snapshot.personality, 6, world, clock),
    available: () => findFavoriteToy(snapshot.personality, world, unexpectedSample) };
}
function rewardCase() {
  const sample = createTugExecutionSample(), { actor, toy, cursor, partner, empty } = sample.sprites;
  const goal = { id: -1, primary: toy, secondary: cursor, plan: { primary: toy } };
  const matrix = { spriteKeys: [], goalKeys: [], values: [], timestamps: [], affinities: [] };
  const clocks = [], draws = [], registry = [{ field16: 1, learningKey: 77 }];
  const world = { getActiveGoal: () => goal, getEmptySprite: () => empty, getControlSprite: () => null,
    getInstanceId: value => value.field3694, getRegisteredGoal: id => registry[id] };
  const learning = createTugRewardLearning(actor, matrix, world,
    () => { draws.push(380); return 380; }, () => { clocks.push(100 + clocks.length); return clocks.at(-1); });
  return { actor, toy, cursor, partner, empty, goal, matrix, world, learning, registry, clocks, draws };
}
const toyIdentity = { id: 100, guidHex: "0".repeat(32) };

await test("reinforcement inserts both sparse keys and one linked cell without mutating input", () => {
  const matrix = { spriteKeys: [], goalKeys: [], values: [], timestamps: [], affinities: [{ untouched: true }] };
  const before = JSON.stringify(matrix), result = reinforceAssociation(matrix, toyIdentity, 77, 1, () => 123);
  equal(result.associations, { spriteKeys: [{ ...toyIdentity, indices: [0] }], goalKeys: [{ id: 77, indices: [0] }],
    values: [1], timestamps: [123], affinities: [{ untouched: true }] });
  equal([result.change.createdSprite, result.change.createdGoal, result.change.createdCell], [true, true, true]);
  equal(JSON.stringify(matrix), before);
});
await test("reinforcement reuses first keys and sprite-ordered intersections, not goal order", () => {
  const matrix = { spriteKeys: [{ ...toyIdentity, indices: [2, 0] }, { ...toyIdentity, indices: [1] }],
    goalKeys: [{ id: 77, indices: [0, 2] }, { id: 77, indices: [1] }],
    values: [10, 20, 30], timestamps: [1, 2, 3] };
  const result = reinforceAssociation(matrix, toyIdentity, 77, 1, () => 9);
  equal(result.associations.values, [10, 20, 31]); equal(result.change.index, 2);
  equal(result.associations.spriteKeys[1].indices, [1]);
});
await test("reinforcement appends a missing pair without flattening existing cross-key indices", () => {
  const matrix = { spriteKeys: [{ ...toyIdentity, indices: [0] }], goalKeys: [{ id: 77, indices: [1] }],
    values: [20, 30], timestamps: [1, 2] };
  const result = reinforceAssociation(matrix, toyIdentity, 77, -3, () => 10);
  equal(result.associations.spriteKeys[0].indices, [0, 2]);
  equal(result.associations.goalKeys[0].indices, [1, 2]);
  equal(result.associations.values, [20, 30, -3]); equal(result.associations.timestamps, [1, 2, 10]);
});
await test("reinforcement distinguishes exact generic-null keys from untargeted averages", () => {
  const c = rewardCase();
  const first = reinforceAssociation(c.matrix, toyIdentity, 77, 20, () => 1).associations;
  const second = reinforceAssociation(first, null, 77, 4, () => 2).associations;
  equal(second.spriteKeys.map(key => key.id), [100, -1]);
  equal(second.values, [20, 4]);
  equal(lookupGoalAssociation(second, 77, null).value, 12);
  equal(lookupSpriteAssociation(second, { id: -1, guidHex: "0".repeat(32) }).value, 4);
});
await test("reinforcement clamps after signed addition and still refreshes saturated timestamps", () => {
  for (const [before, strength, after] of [[99, 1, 100], [100, 1, 100], [-100, -1, -100],
    [2147483647, 1, -100], [-2147483648, -1, 100]]) {
    const matrix = { spriteKeys: [{ ...toyIdentity, indices: [0] }], goalKeys: [{ id: 77, indices: [0] }],
      values: [before], timestamps: [0] };
    const result = reinforceAssociation(matrix, toyIdentity, 77, strength, () => -1);
    equal([result.associations.values[0], result.associations.timestamps[0]], [after, -1]);
  }
});
await test("new reinforcement clamps strength directly and matches GUID case insensitively", () => {
  const c = rewardCase(), identity = { id: 2, guidHex: "A".repeat(32) };
  const first = reinforceAssociation(c.matrix, identity, -32768, -2147483648, () => 0).associations;
  const second = reinforceAssociation(first, { ...identity, guidHex: "a".repeat(32) }, -32768, 2, () => 1);
  equal(second.associations.values, [-98]); equal(second.associations.spriteKeys.length, 1);
});
await test("reinforcement validates input and growth budgets before sampling time", () => {
  const c = rewardCase();
  rejectsFood(() => reinforceAssociation(c.matrix, toyIdentity, 32768, 1, unexpectedSample), "short learning key");
  rejectsFood(() => reinforceAssociation(c.matrix, toyIdentity, 1, 1, () => 2147483648), "epoch seconds");
  const full = { spriteKeys: [{ ...toyIdentity, indices: [0] }], goalKeys: [{ id: 1, indices: [0] }],
    values: Array(32766).fill(0), timestamps: Array(32766).fill(0) };
  equal(reinforceAssociation(full, toyIdentity, 1, 1, () => 7).associations.values[0], 1);
  rejectsFood(() => reinforceAssociation(full, { ...toyIdentity, id: 101 }, 1, 1, unexpectedSample), "65536-item");
  equal(full.values[0], 0);
});
await test("both empty singletons bypass reward randomness and all memory reads", () => {
  const c = rewardCase();
  const learning = createTugRewardLearning(c.actor, null, { getEmptySprite: () => c.empty },
    unexpectedSample, unexpectedSample);
  equal(learning.handleTugReward(c.empty, c.empty).reason, "empty-targets");
  equal(learning.preferences(), []);
});
await test("reward gate returns for bucket94 and reinforces for bucket95", () => {
  for (const [raw, reason, updates] of [[379, "chance95-skipped", 0], [380, "reinforced", 4], [399, "reinforced", 4]]) {
    const c = rewardCase();
    const learning = createTugRewardLearning(c.actor, c.matrix, c.world, () => raw, () => 1);
    const result = learning.handleTugReward(c.toy, c.empty);
    equal([result.reason, result.changes.length], [reason, updates]);
  }
});
await test("reward skip does not require a valid registry, matrix or epoch clock", () => {
  const c = rewardCase(); c.world.getActiveGoal = unexpectedSample;
  const learning = createTugRewardLearning(c.actor, null, c.world, () => 0, unexpectedSample);
  equal(learning.handleTugReward(c.toy, c.empty).reason, "chance95-skipped");
});
await test("reward reinforces active then fresh target-only tokens without deduplicating cells", () => {
  const c = rewardCase(), result = c.learning.handleTugReward(c.toy, c.empty);
  equal(result.changes.map(row => [row.source, row.field, row.identity.id, row.after]),
    [["active", "primary", 100, 1], ["active", "secondary", 101, 1],
      ["temporary", "primary", 100, 2], ["temporary", "secondary", -1, 1]]);
  equal(c.learning.associations.values, [2, 1, 1]); equal(c.clocks, [100, 101, 102, 103]);
  equal(c.learning.associations.timestamps, [102, 101, 103]); equal(c.draws, [380]);
  equal(c.matrix.values, []);
});
await test("null reward arguments are not empty-sprite sentinels", () => {
  const c = rewardCase(); c.goal.primary = null; c.goal.secondary = null;
  const result = c.learning.handleTugReward(null, null);
  equal(result.reason, "reinforced"); equal(c.learning.associations.values, [4]); equal(c.draws, [380]);
});
await test("self normalization compares instance IDs rather than class IDs or GUIDs", () => {
  const c = rewardCase(); c.toy.id = c.actor.id; c.goal.secondary = null;
  c.learning.handleTugReward(c.toy, c.empty);
  equal(c.learning.associations.spriteKeys.map(key => key.id), [c.actor.id, -1]);
  const d = rewardCase(); d.toy.field3694 = d.actor.field3694; d.goal.secondary = null;
  d.learning.handleTugReward(d.toy, d.empty);
  equal(d.learning.associations.spriteKeys.map(key => key.id), [-1]);
  equal(d.learning.associations.values, [4]);
});
await test("missing instance IDs error only when reached and never fall back to class IDs", () => {
  const c = rewardCase(); delete c.toy.field3694;
  rejectsFood(() => c.learning.handleTugReward(c.toy, c.empty), "field3694");
  equal(c.matrix.values, []);
});
await test("registered goals supply separate learning keys while temporary tokens stay generic", () => {
  const c = rewardCase(); c.goal.id = 0;
  const result = c.learning.handleTugReward(c.toy, c.empty);
  equal(result.changes.map(row => row.learningKey), [77, 77, 20000, 20000]);
  equal(c.learning.associations.goalKeys.map(key => key.id), [77, 20000]);
});
await test("zero eligibility skips only the main call, not control or temporary reinforcement", () => {
  const c = rewardCase(); c.goal.id = 0; c.registry[0] = { field16: 0 };
  c.world.getControlSprite = () => c.partner;
  const result = c.learning.handleTugReward(c.toy, c.empty);
  equal(result.learning[0].main, "goal-disabled");
  equal(result.changes.map(row => row.source),
    ["active-control", "active-control", "temporary", "temporary", "temporary-control", "temporary-control"]);
  equal(c.learning.associations.values, [2, 3, 1]);
});
await test("control comparison uses embedded plan primary and is independent for each outer call", () => {
  const c = rewardCase(); c.world.getControlSprite = () => c.toy;
  const result = c.learning.handleTugReward(c.toy, c.empty);
  equal(result.changes.length, 6);
  equal(result.changes.slice(-2).map(row => row.source), ["temporary-control", "temporary-control"]);
  const d = rewardCase(); d.goal.primary = d.partner; d.world.getControlSprite = () => d.partner;
  equal(d.learning.handleTugReward(d.toy, d.empty).changes.length, 8);
});
await test("control comparison captures plan primary before invoking the control getter", () => {
  const c = rewardCase();
  c.world.getControlSprite = () => { c.goal.plan.primary = c.partner; return c.partner; };
  equal(c.learning.handleTugReward(c.toy, c.empty).changes.length, 8);
});
await test("reinforcement copies token targets but re-reads each registered learning key", () => {
  const c = rewardCase(); c.goal.id = 0;
  let ticks = 0;
  const learning = createTugRewardLearning(c.actor, c.matrix, c.world, () => 380, () => {
    if (ticks++ === 0) { c.goal.secondary = c.empty; c.registry[0].learningKey = 88; }
    return ticks;
  });
  const result = learning.handleTugReward(c.toy, c.empty);
  equal(result.changes.slice(0, 2).map(row => [row.identity.id, row.learningKey]), [[100, 77], [101, 88]]);
});
await test("invalid goal registrations fail even when callbacks offer a negative-index entry", () => {
  const c = rewardCase(); c.goal.id = -2; c.world.getRegisteredGoal = () => c.registry[0];
  rejectsFood(() => c.learning.handleTugReward(c.toy, c.empty), "null registered goal");
  const d = rewardCase(); d.goal.id = 0; d.registry[0].field16 = 256;
  rejectsFood(() => d.learning.handleTugReward(d.toy, d.empty), "byte field16");
  const e = rewardCase(); e.goal.id = 0; e.registry[0].learningKey = 65535;
  rejectsFood(() => e.learning.handleTugReward(e.toy, e.empty), "short learning key");
});
await test("pet matrix identity retains GUID plus class and never edits affinity records", () => {
  const c = rewardCase(); c.goal.primary = c.partner;
  const learning = createTugRewardLearning(c.actor, { ...c.matrix, affinities: [{ unchanged: 5 }] },
    c.world, () => 380, () => 1);
  learning.handleTugReward(c.partner, c.empty);
  equal(learning.associations.spriteKeys[0].guidHex, c.partner.guidHex);
  equal(learning.associations.affinities, [{ unchanged: 5 }]);
});
await test("reward readback averages actual learned cells rather than reporting update counts", () => {
  const c = rewardCase(); c.goal.id = 0;
  const initial = reinforceAssociation(c.matrix, toyIdentity, 77, 50, () => 1).associations;
  const learning = createTugRewardLearning(c.actor, initial, c.world, () => 380, () => 2);
  learning.handleTugReward(c.toy, c.empty);
  const preference = learning.preferences().find(row => row.identity.id === 100);
  equal(preference.association.value, 26); equal(preference.association.indices.length, 2);
});
await test("learned reward memory changes the existing favorite finder winner", () => {
  const finder = createToyProbeSample();
  finder.sprites.other = structuredClone(finder.sprites.toy); finder.sprites.other.id = 105;
  finder.globalSprites = ["toy", "other"]; finder.foodScene.children = ["toy", "other"];
  const c = rewardCase();
  const initial = reinforceAssociation(c.matrix, { ...toyIdentity, id: 105 }, 20000, 1, () => 1).associations;
  finder.personality.associations = initial;
  equal(probeToySearch(finder).selected.id, 105);
  const learning = createTugRewardLearning(c.actor, initial, c.world, () => 380, () => 2);
  learning.handleTugReward(c.toy, c.empty);
  finder.personality.associations = learning.associations;
  equal(probeToySearch(finder).selected.id, 100);
});
await test("execution reward mode shares RNG, preserves input and completes after gated learning", () => {
  const sample = createTugExecutionSample(); sample.useNativeRewardLearning = true; sample.randomSequence = [0, 380];
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.goal.status, 5); equal(result.randomSamples, [0, 380]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.rewardLearning.epochSamples, Array(4).fill(1700000000));
  equal(result.rewardLearning.preferences.find(row => row.identity.id === 100).association.value, 2);
  equal(JSON.stringify(sample), before);
});
await test("execution reward skip still succeeds, and disabled mode retains one random draw", () => {
  const sample = createTugExecutionSample();
  equal(probeTugExecution(sample).rewardLearning, null);
  sample.useNativeRewardLearning = true; sample.randomSequence = [0, 376];
  const result = probeTugExecution(sample);
  equal(result.goal.status, 5); equal(result.rewardLearning.evaluations[0].reason, "chance95-skipped");
  equal(result.rewardLearning.epochSamples, []); equal(result.rewardLearning.associations.values, []);
});
await test("execution reward errors are explicit for flag, RNG, epoch and missing instance observations", () => {
  const sample = createTugExecutionSample(); sample.useNativeRewardLearning = "true";
  rejectsFood(() => probeTugExecution(sample), "must be a boolean");
  sample.useNativeRewardLearning = true;
  rejectsFood(() => probeTugExecution(sample), "randomSequence exhausted");
  sample.randomSequence = [0, 380]; sample.epochSeconds = "123";
  rejectsFood(() => probeTugExecution(sample), "epoch seconds");
  sample.epochSeconds = 1; delete sample.sprites.toy.field3694;
  rejectsFood(() => probeTugExecution(sample), "field3694");
  const c = rewardCase(); let recursive;
  recursive = createTugRewardLearning(c.actor, c.matrix, c.world,
    () => recursive.handleTugReward(c.toy, c.empty), unexpectedSample);
  rejectsFood(() => recursive.handleTugReward(c.toy, c.empty), "512-entry control budget");
});

function executionCase() {
  const sample = createTugExecutionSample(), { actor, toy, cursor, partner, empty } = sample.sprites;
  const plan = { ...createTugPlanToken(toy, cursor), id: 106, status: 1, position: 9 };
  const goal = { ...sample.goal, status: 1, stage: 2, primary: toy, secondary: cursor, plan };
  const calls = [], draws = [];
  const world = { planCount: 107, mapPlan: id => id, getRegisteredPlan: () => (_actor, token) => driver.executeTugPlan(token),
    getActiveGoal: () => goal, getEmptySprite: () => empty, getCursor: () => cursor,
    getSpriteHoldingSprite: () => cursor, isSpriteInStrongContainer: () => false, isSpriteInContainer: () => false,
    isPet: value => value?.kind === "pet", isSpriteBeingHeldByCursor: () => true,
    isLocomotionTargetReached: () => 1, getToyDistFromPetMouth: () => 19, getAffinityType: () => 1,
    getSpriteDrawRect: () => ({ left: 0, right: 100 }), getShellField2b4: () => 640, getSpriteRotation: () => -64 };
  for (const name of ["resetLocomoteVariables", "locomoteToSprite", "waitAndWatchSprite", "eyesMean",
    "userTugSprite", "handleRewarded", "bounceToRotation", "lookAtSprite", "pushEvent",
    "cleanUpAfterPreviousGoal", "updateGoals", "printOutGoals"]) world[name] = (...args) => calls.push({ name, args });
  const driver = createTugExecution(actor, world, () => { draws.push(0); return 0; });
  return { actor, toy, cursor, partner, empty, plan, goal, world, calls, draws, driver,
    names: () => calls.map(call => call.name) };
}

function acquisitionCase(kind = "pickup") {
  const c = executionCase();
  Object.assign(c.plan, { id: kind === "pickup" ? 64 : 96, position: 0, field2c: 0, limitSeconds: 20 });
  Object.assign(c.world, {
    getRegisteredPlan: id => (_actor, plan) => {
      if (id === 64) c.driver.executePickUpPlan(plan);
      else if (id === 96) c.driver.executeSwatPlan(plan);
      else c.driver.executeTugPlan(plan);
    },
    getSpriteHoldingSprite: () => null, getLedge: () => null, getLedgeEnabled: value => value.flag28 !== 0,
    getAdjective: (value, index) => value.adjectives[index], getPetBiorhythm: () => 30,
    amIAttachedToSprite: () => false, mapFromUBall: (_actor, ball) => ball,
    areWeAsleep: () => false, predicate39c: () => false, predicate398: () => false,
    isShelfHere: () => false, isSpriteJuxtaposedWithShelf: () => false, getSpriteSpeed: () => 0,
    predicate0c: () => false, isDogLieDownNeutral: () => false, getDistanceToSprite: () => 0,
    mapTraitToRange: () => 8, getSpriteLocation: () => ({ x: 50, y: 40 }), getFloorHeight: () => 100,
    getDockingSprite: () => c.cursor, getSwatCone: (_actor, shelf) => shelf ? 64 : 32,
    isSpriteInShelf: () => false, isMouse: () => false,
  });
  for (const name of ["detachSprites", "resetPickUpVariables", "pickUpSprite", "resetDockingVariables",
    "blendDockToSprite", "bounceDockToSprite", "pounceOnSprite", "playUAction", "resetStack",
    "setDockingSpriteLocation", "setLedgeTarget", "leanOnLedge", "swatSprite"]) {
    c.world[name] = (...args) => c.calls.push({ name, args });
  }
  return c;
}
await test("pickup entry initializes flags, requests detach and uses chance10", () => {
  for (const [raw, passed] of [[39, true], [40, false]]) {
    const c = acquisitionCase(); c.plan.status = 0; c.plan.flag6c = 255;
    c.driver = createTugExecution(c.actor, c.world, () => raw);
    c.world.areWeAsleep = () => true; c.actor.execution.field3d80 = 9;
    c.driver.updatePlan(c.plan);
    equal([c.plan.status, c.plan.position, c.plan.flag6c], [1, 1, 0]);
    equal([c.actor.execution.flag3d70, c.actor.execution.field3d80, c.actor.execution.field3d84,
      c.actor.execution.field3da4, c.actor.execution.field3d6c], [passed, 0, 1, 1, 2]);
    equal(c.names(), ["detachSprites", "resetLocomoteVariables", "locomoteToSprite"]);
    equal(c.calls[0].args, [c.actor, -1, 666]);
  }
});
await test("pickup rejects the empty singleton and null dereference without consuming RNG", () => {
  const c = acquisitionCase(); c.plan.primary = c.empty; c.driver.executePickUpPlan(c.plan);
  equal(c.goal.status, 4); equal(c.draws, []);
  const d = acquisitionCase(); d.plan.primary = null;
  rejectsFood(() => d.driver.executePickUpPlan(d.plan), "pickup target");
});
await test("pickup ledges require dog adjective and juvenile age twelve even when disabled", () => {
  for (const [species, age, status] of [[2, 30, 4], [1, 11, 4], [1, 12, 1]]) {
    const c = acquisitionCase(); c.world.getLedge = () => ({ flag28: 0 });
    c.world.getAdjective = () => species; c.world.getPetBiorhythm = () => age;
    c.driver.updatePlan(c.plan); equal(c.goal.status, status);
    equal(c.draws.length, status === 4 ? 0 : 1);
  }
});
await test("pickup enabled ledge stores the reloaded pointer and synchronously positions its proxy", () => {
  const c = acquisitionCase(), first = { flag28: 0 }, second = { flag28: 1 }; let reads = 0, floorPoint;
  c.world.getLedge = () => ++reads === 1 ? first : second;
  c.world.getFloorHeight = point => { floorPoint = point; return 100; };
  c.driver.updatePlan(c.plan);
  equal(c.plan.position, 37); assert(c.plan.ledge === second, "Must store the refreshed ledge");
  equal(floorPoint, { x: 25, y: 40 });
  equal(c.calls[0].args, [c.cursor, 25, 105]);
  equal(c.calls[2].name, "setLedgeTarget");
  equal([c.actor.execution.field3d60, c.actor.execution.field3d64], [100, -100]);
  equal(c.draws, []);
});
await test("ledge geometry preserves signed x subtraction and floor-height addition", () => {
  const c = acquisitionCase(); c.plan.position = 36;
  c.world.getSpriteLocation = () => ({ x: -2147483648, y: 20 }); c.world.getFloorHeight = () => 2147483647;
  c.driver.executePickUpPlan(c.plan);
  equal(c.calls[0].args.slice(1), [2147483623, -2147483644]);
});
await test("pickup attachment shortcuts use mapped balls and bypass ordinary locomotion", () => {
  for (const [ball, position, action] of [[3, 29, "handleRewarded"], [20, 21, "resetPickUpVariables"]]) {
    const c = acquisitionCase(); c.world.amIAttachedToSprite = () => true; c.actor.execution.field3310 = ball;
    c.driver.updatePlan(c.plan); equal(c.plan.position, position); equal(c.names()[0], action); equal(c.draws, []);
  }
});
await test("pickup holder cone and shelf retry use ordered independent observations", () => {
  const c = acquisitionCase(); c.plan.flag6c = 1; c.world.getSpriteHoldingSprite = () => c.cursor;
  c.world.isShelfHere = () => true; const queries = [];
  c.world.isSpriteJuxtaposedWithShelf = value => { queries.push(value); return value === c.actor; };
  c.driver.executePickUpPlan(c.plan);
  equal(queries, [c.toy, c.actor]); equal([c.actor.execution.field3d68, c.actor.execution.flag3d74], [32, 1]);
});
await test("pickup ongoing blend docking requires byte one and zero speed", () => {
  for (const [flag, speed, position] of [[1, 0, 5], [2, 0, 1], [1, 1, 1]]) {
    const c = acquisitionCase(); c.plan.position = 1; c.actor.execution.flag3d88 = flag;
    c.world.getSpriteSpeed = () => speed; c.driver.updatePlan(c.plan); equal(c.plan.position, position);
    if (position === 5) equal(c.names()[1], "blendDockToSprite");
  }
});
await test("pickup completion chooses bounce or pounce with strict speed five", () => {
  for (const [speed, pounce, position] of [[5, true, 9], [6, false, 9], [6, true, 17]]) {
    const c = acquisitionCase(); Object.assign(c.plan, { position: 1, status: 3 });
    c.world.getSpriteSpeed = () => speed; c.world.predicate398 = () => pounce;
    c.driver.updatePlan(c.plan); equal(c.plan.position, position);
    equal(c.names()[1], position === 17 ? "pounceOnSprite" : "bounceDockToSprite");
  }
});
await test("pickup waiting branch uses two holder reads and requests action610", () => {
  const c = acquisitionCase(); c.plan.position = 2; let reads = 0;
  c.world.getSpriteHoldingSprite = () => { reads++; return c.cursor; };
  c.driver.executePickUpPlan(c.plan); equal(reads, 2); equal([c.plan.position, c.plan.retries], [25, 0]);
  equal(c.calls[0].args, [c.actor, 610, false, c.toy, c.cursor, true]);
  const d = acquisitionCase(); d.plan.position = 2; let next = 0;
  d.world.getSpriteHoldingSprite = () => ++next === 1 ? d.cursor : d.actor;
  d.driver.executePickUpPlan(d.plan); equal(d.plan.position, 9);
});
await test("pickup docking completions jump to reward rather than general next-step arithmetic", () => {
  for (const position of [6, 14, 22]) {
    const c = acquisitionCase(); c.plan.position = position; c.driver.executePickUpPlan(c.plan);
    equal([c.plan.position, c.goal.status], [29, 3]); equal(c.names()[0], "handleRewarded");
  }
});
await test("pickup failure phases retry with the right persistent shelf flag", () => {
  for (const [position, expected] of [[7, 0], [11, 1], [19, 1]]) {
    const c = acquisitionCase(); c.plan.position = position; c.driver.executePickUpPlan(c.plan);
    equal([c.plan.position, c.plan.flag6c], [1, expected]); equal(c.goal.status, 1);
  }
});
await test("pickup action preserves its target while consumption clears goal and plan references", () => {
  const c = acquisitionCase(); Object.assign(c.plan, { position: 12, field28: 7, field2c: 1, resume: 99 });
  c.driver.executePickUpPlan(c.plan);
  assert(c.plan.primary === c.empty && c.goal.primary === c.empty, "Both matching targets must clear");
  equal(c.calls[1].args, [c.actor, c.toy, 76, null, true]);
  equal([c.plan.resume, c.actor.execution.field3cbc], [99, 7]);
});
await test("pickup predicate0c disables consumption and other nonzero flags do not clear references", () => {
  for (const [mode, predicate, consume] of [[1, true, false], [2, false, true], [-1, false, true]]) {
    const c = acquisitionCase(); Object.assign(c.plan, { position: 12, field2c: mode, resume: 99 });
    c.world.predicate0c = () => predicate;
    c.driver.executePickUpPlan(c.plan);
    assert(c.plan.primary === c.toy && c.goal.primary === c.toy, "Targets must remain");
    equal(c.plan.resume, 0); equal(c.calls[1].args[4], consume);
  }
});
await test("pickup consumption re-reads active goals and never clears a different goal target", () => {
  const c = acquisitionCase(); Object.assign(c.plan, { position: 12, field2c: 1 });
  c.goal.primary = c.partner; c.driver.executePickUpPlan(c.plan);
  assert(c.goal.primary === c.partner && c.plan.primary === c.empty, "Only plan target should clear");
  const d = acquisitionCase(), replacement = { primary: d.partner };
  Object.assign(d.plan, { position: 12, field2c: 1 }); let reads = 0;
  d.world.getActiveGoal = () => ++reads === 1 ? d.goal : replacement;
  d.driver.executePickUpPlan(d.plan);
  assert(replacement.primary === d.empty && d.goal.primary === d.toy, "Setter must use the refreshed active goal");
});
await test("pickup entry re-reads primary after the empty-sprite callback", () => {
  const c = acquisitionCase(); c.plan.position = 12;
  c.world.getEmptySprite = () => { c.plan.primary = c.empty; return c.empty; };
  c.driver.executePickUpPlan(c.plan); equal(c.goal.status, 4);
  assert(!c.names().includes("pickUpSprite"), "Empty callback replacement must fail");
});
await test("floor pickup chooses actions90/91 and captures flags before the dog predicate", () => {
  for (const [species, neutral, action] of [[1, false, 90], [1, true, 91], [2, true, 90]]) {
    const c = acquisitionCase(); Object.assign(c.plan, { position: 20, field2c: 2 });
    c.world.getAdjective = () => species;
    c.world.isDogLieDownNeutral = () => { c.plan.field2c = 0; return neutral; };
    c.driver.executePickUpPlan(c.plan);
    equal(c.calls[1].args, [c.actor, c.toy, action, null, true]);
  }
});
await test("pickup waiting stops on holder loss or distance strictly beyond doubled size", () => {
  for (const [holder, distance, position] of [[false, 0, 1], [true, 40, 25], [true, 41, 1]]) {
    const c = acquisitionCase(); c.plan.position = 25;
    c.world.getSpriteHoldingSprite = () => holder ? c.cursor : null;
    c.world.getDistanceToSprite = () => distance;
    c.driver.updatePlan(c.plan); equal(c.plan.position, position);
    equal(c.names().includes("resetStack"), position === 1);
  }
});
await test("pickup patience increments before comparison and fails strictly above mapped seconds times20", () => {
  for (const [retries, status] of [[159, 1], [160, 4]]) {
    const c = acquisitionCase(); Object.assign(c.plan, { position: 25, retries });
    c.world.getSpriteHoldingSprite = () => c.cursor;
    c.world.mapTraitToRange = (...args) => { equal(args, [c.actor, 2, 8, 2]); return 8; };
    c.driver.executePickUpPlan(c.plan); equal(c.goal.status, status); equal(c.plan.retries, retries + 1);
  }
  const c = acquisitionCase(); Object.assign(c.plan, { position: 25, retries: 2147483647 });
  c.world.getSpriteHoldingSprite = () => c.cursor;
  c.driver.executePickUpPlan(c.plan); equal(c.plan.retries, -2147483648); equal(c.goal.status, 1);
  const d = acquisitionCase(); d.plan.position = 25;
  d.world.getSpriteHoldingSprite = () => d.cursor;
  d.world.mapTraitToRange = () => { d.plan.retries = 161; return 8; };
  d.driver.executePickUpPlan(d.plan); equal(d.goal.status, 4);
});
await test("pickup waiting completion retries action610 without resetting patience", () => {
  const c = acquisitionCase(); Object.assign(c.plan, { position: 26, retries: 8 });
  c.driver.executePickUpPlan(c.plan); equal([c.plan.position, c.plan.retries], [25, 8]);
  equal(c.calls[0].args[1], 610);
});
await test("ledge docking maps ball6 and uses a strict ten-second retry threshold", () => {
  for (const [seconds, status, position] of [[10, 1, 41], [11, 4, 43]]) {
    const c = acquisitionCase(); Object.assign(c.plan, { position: 43, stepSeconds: seconds, stepTicks: seconds * 20 });
    c.driver.executePickUpPlan(c.plan); equal([c.goal.status, c.plan.position], [status, position]);
    if (status === 1) equal([c.actor.execution.field3cb0, c.actor.execution.field3c80], [6, 128]);
  }
});
await test("ledge leaning forwards the saved ledge, then terminal position48 rewards", () => {
  const c = acquisitionCase(); c.plan.position = 44; c.plan.ledge = { flag28: 1 };
  c.driver.executePickUpPlan(c.plan);
  equal(c.calls[0].args, [c.actor, c.plan.ledge, c.toy]); equal(c.plan.resume, 0);
  c.plan.position = 48; c.driver.executePickUpPlan(c.plan); equal(c.goal.status, 3);
});
await test("pickup actor-holder shortcut remains unreachable instead of granting false success", () => {
  for (const position of [1, 5, 9, 13, 17, 21, 29]) {
    const c = acquisitionCase(); c.plan.position = position;
    c.world.getSpriteHoldingSprite = () => c.actor; c.world.isSpriteInContainer = unexpectedSample;
    c.driver.executePickUpPlan(c.plan); equal(c.goal.status, 1);
  }
});
await test("pickup common gate fails containers and restricted holders, with live ID guards", () => {
  for (const container of [true, false]) {
    const c = acquisitionCase(); c.plan.position = 13;
    c.world.isSpriteInContainer = () => container; c.world.getSpriteHoldingSprite = () => c.cursor;
    c.world.predicate39c = () => true; c.driver.executePickUpPlan(c.plan); equal(c.goal.status, 4);
  }
  const c = acquisitionCase(); c.plan.position = 8;
  c.world.bounceDockToSprite = () => { c.plan.id = 106; c.plan.position = 3; };
  c.driver.executePickUpPlan(c.plan); equal(c.goal.status, 1);
});
await test("swat initialization samples inclusive durations in native cone/query order", () => {
  for (const [contained, sequence, limit] of [[true, [40], 30], [false, [0, 20], 15], [false, [200, 80], 30]]) {
    const c = acquisitionCase("swat"); c.plan.status = 0; const order = [];
    c.world.isSpriteInContainer = () => contained;
    c.world.getSwatCone = (_actor, shelf) => { order.push(shelf); return shelf ? 64 : 32; };
    let i = 0; c.driver = createTugExecution(c.actor, c.world, () => sequence[i++]);
    c.driver.updatePlan(c.plan);
    equal([c.plan.limitSeconds, i], [limit, sequence.length]); equal(order, contained ? [false, true] : [false]);
    equal(c.actor.execution.field3d68, contained ? 64 : 32);
  }
});
await test("swat shelf geometry uses target y minus case top and strict one hundred", () => {
  for (const [y, expected] of [[119, 20], [120, 10]]) {
    const c = acquisitionCase("swat"); c.world.isShelfHere = () => true; c.world.isSpriteInShelf = () => true;
    c.world.getCase = () => c.cursor;
    c.world.getSpriteDrawRect = (_actor, value) => { assert(value === c.cursor, "Must read the case"); return { top: 20 }; };
    c.world.getSpriteLocation = () => ({ x: -999, y });
    c.driver.executeSwatPlan(c.plan); equal(c.actor.execution.field3d5c, expected);
  }
  const c = acquisitionCase("swat"); c.actor.execution.field3e04 = -3;
  c.driver.executeSwatPlan(c.plan); equal(c.actor.execution.field3d5c, -1);
});
await test("swat retry transfers its flag, clears it, uses the normal cone and does not resample duration", () => {
  const c = acquisitionCase("swat"); c.plan.position = 5; c.world.getDistanceToSprite = () => 21;
  c.driver.executeSwatPlan(c.plan);
  equal([c.plan.position, c.plan.flag6c, c.actor.execution.flag3d74, c.actor.execution.field3d68], [1, 0, 1, 32]);
  equal(c.plan.limitSeconds, 20); equal(c.draws, []);
  const d = acquisitionCase("swat"); d.plan.position = 5; d.world.getDistanceToSprite = () => 20;
  d.driver.executeSwatPlan(d.plan); equal(d.plan.position, 5);
});
await test("swat entry requests the action, and completion synchronously rewards", () => {
  const c = acquisitionCase("swat"); c.plan.position = 4; c.driver.updatePlan(c.plan);
  equal(c.names(), ["swatSprite"]); equal(c.plan.resume, 0); equal(c.plan.position, 5);
  c.plan.status = 3; c.driver.updatePlan(c.plan); equal([c.plan.position, c.goal.status], [9, 3]);
});
await test("swat deadline uses total seconds, is strict and precedes mouse-container rejection", () => {
  for (const [seconds, expected] of [[20, 4], [21, 3]]) {
    const c = acquisitionCase("swat"); Object.assign(c.plan, { position: 1, totalSeconds: seconds, stepSeconds: 999 });
    c.world.isMouse = () => { assert(seconds === 20, "Deadline must short-circuit mouse query"); return true; };
    c.world.isSpriteInContainer = () => true;
    c.driver.executeSwatPlan(c.plan); equal(c.goal.status, expected);
  }
});
await test("swat failures and callback plan-ID changes do not invent completion", () => {
  const c = acquisitionCase("swat"); c.plan.position = 3; c.driver.executeSwatPlan(c.plan); equal(c.goal.status, 4);
  const d = acquisitionCase("swat"); d.plan.position = 4;
  d.world.swatSprite = () => { d.plan.id = 64; d.plan.position = 3; };
  d.driver.executeSwatPlan(d.plan); equal(d.goal.status, 1);
});
await test("acquisition templates complete their earlier stage and request a goal restart", () => {
  for (const [kind, positions, id] of [["pickup", [-1, 1, 9, 13, 29, 29], 64], ["swat", [-1, 1, 5, 9, 9], 96]]) {
    const sample = createTugAcquisitionSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
    equal(result.frames.map(frame => frame.plan.position), positions);
    equal([result.goal.status, result.goal.plan.id], [0, id]);
    equal(result.randomSamples, [0]); equal(JSON.stringify(sample), before);
    equal(result.requests.at(-1).name, "updateGoals");
  }
});
await test("acquisition reward learning shares the stream and preserves the explicit restart boundary", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = createTugAcquisitionSample(kind); sample.useNativeRewardLearning = true; sample.randomSequence = [0, 380];
    const result = probeTugExecution(sample); equal(result.randomSamples, [0, 380]); equal(result.goal.status, 0);
    equal(result.rewardLearning.associations.values, [2, 1, 1]);
  }
});
await test("acquisition mode uses native shelf substitution and validates newly reached inputs", () => {
  const sample = createTugAcquisitionSample("swat"); sample.operations = [{ op: "goal" }, { op: "plan", goalStatus: 1 }];
  sample.sprites.toy.scene.hostSprite = "case";
  sample.sprites.case.scene.drawRect.top = 200; sample.sprites.toy.scene.point.y = 299;
  const result = probeTugExecution(sample); equal(result.actorFields.field3d5c, 20);
  assert(result.spatialCalls.some(row => row.name === "getDrawRect"), "Must use shared native spatial readers");
  const invalid = createTugAcquisitionSample("pickup"); delete invalid.sprites.toy.scene.ledge;
  rejectsFood(() => probeTugExecution(invalid), "Unknown acquisition ledge");
  invalid.useNativeAcquisitionPlans = "true";
  rejectsFood(() => probeTugExecution(invalid), "must be a boolean");
});
await test("missing acquisition primitives, invalid bytes and callback cycles fail explicitly", () => {
  const c = acquisitionCase(); delete c.world.getLedge;
  rejectsFood(() => c.driver.executePickUpPlan(c.plan), "requires getLedge");
  const d = acquisitionCase("swat"); d.plan.flag6c = 256;
  rejectsFood(() => d.driver.executeSwatPlan(d.plan), "byte flag6c");
  const e = acquisitionCase(); e.plan.position = 8;
  e.world.bounceDockToSprite = () => e.driver.setupGoToStep(e.plan, 8);
  rejectsFood(() => e.driver.executePickUpPlan(e.plan), "512-entry control budget");
});
await test("acquisition common phases re-read callback-mutated positions and preserve signed remainder", () => {
  const c = acquisitionCase(); c.plan.position = 13;
  c.world.isSpriteInContainer = () => { c.plan.position = 10; return false; };
  c.driver.executePickUpPlan(c.plan); equal(c.plan.position, 13);
  assert(c.names().includes("pickUpSprite"), "Callback completion must enter pickup");
  const d = acquisitionCase("swat"); d.plan.position = 1;
  d.world.isMouse = () => { d.plan.position = 6; return false; };
  d.driver.executeSwatPlan(d.plan); equal([d.plan.position, d.goal.status], [9, 3]);
  for (const kind of ["pickup", "swat"]) {
    const e = acquisitionCase(kind); e.plan.position = -1;
    if (kind === "pickup") e.driver.executePickUpPlan(e.plan); else e.driver.executeSwatPlan(e.plan);
    equal(e.goal.status, 1); equal(e.names(), []);
  }
});
await test("pickup active-goal comparison reads the plan target after the callback", () => {
  const c = acquisitionCase(); Object.assign(c.plan, { position: 12, field2c: 1 });
  c.goal.primary = c.partner;
  c.world.getActiveGoal = () => { c.plan.primary = c.partner; return c.goal; };
  c.driver.executePickUpPlan(c.plan);
  assert(c.goal.primary === c.empty, "Comparison must use refreshed plan primary");
  equal(c.calls[1].args, [c.actor, c.toy, 76, null, true]);
});
await test("pickup probe executes the full ledge route using native biorhythm and spatial readers", () => {
  const sample = createTugAcquisitionSample("pickup");
  sample.sprites.toy.scene.ledge = "ledge"; sample.sprites.toy.scene.point = { x: 50, y: 40 };
  sample.randomSequence = [];
  const result = probeTugExecution(sample);
  equal(result.frames.map(frame => frame.plan.position), [-1, 37, 41, 45, 49, 49]);
  equal(result.goal.status, 0); equal(result.randomSamples, []);
  equal(result.requests.find(row => row.name === "setDockingSpriteLocation").args, ["dock", 25, 5]);
  equal(result.requests.find(row => row.name === "leanOnLedge").args, ["actor", { flag28: 1 }, "toy"]);
  assert(result.contextCalls.some(row => row.name === "getBiorhythm"), "Must use native pet biorhythm reader");
  delete sample.sprites.actor.willingness.biorhythms[8];
  rejectsFood(() => probeTugExecution(sample), "getBiorhythm");
});
await test("swat probe validates the mouse observation only on reached ongoing phases", () => {
  const sample = createTugAcquisitionSample("swat"); delete sample.sprites.toy.scene.isMouse;
  equal(probeTugExecution(sample).goal.status, 0);
  sample.operations.splice(2, 0, { op: "plan" });
  rejectsFood(() => probeTugExecution(sample), "scene.isMouse");
  sample.sprites.toy.scene.isMouse = true;
  sample.operations = sample.operations.slice(0, 3);
  equal(probeTugExecution(sample).goal.status, 4);
});

await test("native action setup remains opt-in and unused reference observations stay lazy", () => {
  const sample = createTugExecutionSample(); delete sample.actionReferences; delete sample.acquisition.mappedBalls;
  const result = probeTugExecution(sample);
  equal(result.actionSetup, null); equal(result.goal.status, 5);
  sample.useNativeActionSetup = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeActionSetup must be a boolean");
  sample.useNativeActionSetup = true; sample.operations = [];
  equal(probeTugExecution(sample).actionSetup.evaluations, []);
});
await test("pickup action setup wires all six primitives and preserves the restart boundary", () => {
  const sample = createTugAcquisitionSample("pickup"); sample.useNativeActionSetup = true;
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.actionSetup.evaluations.map(row => row.name), ["resetLocomoteVariables", "locomoteToSprite",
    "resetDockingVariables", "bounceDockToSprite", "resetPickUpVariables", "pickUpSprite"]);
  equal(result.requests.filter(row => row.name === "newState").map(row => row.args[1]), [3, 19, 24]);
  equal([result.actorFields.field4b30, result.actorFields.flag4b88, result.actorFields.field3c7c], [76, 0, -1]);
  equal(result.actionSetup.references["3dc8"], { target: "toy", linked: true });
  equal(result.actionSetup.references["4b10"], { target: "toy", linked: true });
  equal(result.actionSetup.references["4b20"], { target: null, linked: false });
  equal(result.goal.status, 0); equal(JSON.stringify(sample), before);
  equal(result.goal.primary.scene.grabbing, null);
});
await test("swat action setup preserves cone overrides and native state-request ordering", () => {
  const sample = createTugAcquisitionSample("swat"); sample.useNativeActionSetup = true;
  const result = probeTugExecution(sample);
  equal(result.actionSetup.evaluations.map(row => row.name), ["resetLocomoteVariables", "locomoteToSprite", "swatSprite"]);
  equal(result.requests.filter(row => row.name === "newState").map(row => row.args[1]), [3, 62]);
  equal([result.actorFields.field3d68, result.actorFields.field3d6c], [64, 2]);
  equal(result.frames.map(frame => frame.plan.position), [-1, 1, 5, 9, 9]);
  equal(result.randomSamples, [0]); equal(result.goal.status, 0);
});
await test("ledge action setup binds proxy and final target without pretending the proxy moved", () => {
  const sample = createTugAcquisitionSample("pickup"); sample.useNativeActionSetup = true;
  sample.sprites.toy.scene.ledge = "ledge"; sample.randomSequence = [];
  const result = probeTugExecution(sample);
  equal(result.frames.map(frame => frame.plan.position), [-1, 37, 41, 45, 49, 49]);
  equal(result.actionSetup.references["3dc8"], { target: "dock", linked: true });
  equal(result.actionSetup.references["4b10"], { target: "toy", linked: true });
  equal(result.actionSetup.references["4b20"], { target: "dock", linked: true });
  equal(result.requests.filter(row => row.name === "newState").map(row => row.args[1]), [3, 19, 29]);
  equal(result.actionSetup.evaluations.length, 5); equal(result.randomSamples, []);
  assert(result.requests.some(row => row.name === "setDockingSpriteLocation" && !row.projected),
    "Proxy placement must remain an external request");
});
await test("action setup snapshots retain earlier scalar and reference states", () => {
  const sample = createTugAcquisitionSample("pickup"); sample.useNativeActionSetup = true;
  const result = probeTugExecution(sample), evaluations = result.actionSetup.evaluations;
  equal(evaluations[0].references["3dc8"], { target: null, linked: false });
  equal(evaluations[1].references["3dc8"], { target: "toy", linked: true });
  equal(evaluations[3].references["4b20"], { target: "toy", linked: true });
  equal(evaluations[5].references["4b20"], { target: null, linked: false });
  assert(!Object.hasOwn(result.frames[0].actorFields, "field4b30"), "Initial frame must not alias later action writes");
  equal(result.frames[3].actorFields.field4b30, 76);
});
await test("action setup preserves identical bindings and clears linked secondary references", () => {
  const sample = createTugAcquisitionSample("pickup"); sample.useNativeActionSetup = true;
  sample.actionReferences["3dc8"] = { target: "toy", linked: true };
  sample.actionReferences["4b10"] = { target: "toy", linked: true };
  sample.actionReferences["4b20"] = { target: "partner", linked: true };
  const result = probeTugExecution(sample);
  const stores = result.requests.filter(row => row.name === "setSmartReferenceTarget");
  assert(stores.every(row => row.args[1] === 0x4b20), "Identical references must skip stores");
  equal(stores.map(row => row.args[2]), [null, "toy", null]);
  equal(result.requests.filter(row => row.name === "unlinkSmartReference").length, 2);
});
await test("action setup rejects reached missing mappings, references and invalid linkage", () => {
  const sample = createTugAcquisitionSample("pickup"); sample.useNativeActionSetup = true;
  delete sample.acquisition.mappedBalls[0];
  rejectsFood(() => probeTugExecution(sample), "signed readActionValue");
  sample.acquisition.mappedBalls[0] = 0;
  delete sample.actionReferences["3dc8"];
  rejectsFood(() => probeTugExecution(sample), "explicit reference 3dc8");
  sample.actionReferences["3dc8"] = { target: null, linked: "false" };
  rejectsFood(() => probeTugExecution(sample), "boolean isSmartReferenceLinked");
});
await test("action setup and reward learning compose without extra RNG or input mutations", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = createTugAcquisitionSample(kind);
    Object.assign(sample, { useNativeActionSetup: true, useNativeRewardLearning: true, randomSequence: [0, 380] });
    const before = JSON.stringify(sample), result = probeTugExecution(sample);
    equal(result.randomSamples, [0, 380]); equal(result.rewardLearning.associations.values, [2, 1, 1]);
    equal(result.goal.status, 0); equal(JSON.stringify(sample), before);
  }
});
await test("native pounce and floor pickup setup retain speed routing and dog action selection", () => {
  for (const neutral of [false, true]) {
    const sample = createTugAcquisitionSample("pickup"); sample.useNativeActionSetup = true;
    sample.sprites.toy.scene.speed = 6; sample.acquisition.predicate398 = true;
    sample.acquisition.dogLieDownNeutral = neutral;
    const result = probeTugExecution(sample);
    equal(result.frames.map(frame => frame.plan.position), [-1, 1, 17, 21, 29, 29]);
    equal(result.requests.filter(row => row.name === "newState").map(row => row.args[1]), [3, 32, 24]);
    equal(result.actorFields.field4b30, neutral ? 91 : 90); equal(result.goal.status, 0);
  }
});
await test("direct blend and consume setups preserve original target and explicit state boundaries", () => {
  const blend = createTugAcquisitionSample("pickup"); blend.useNativeActionSetup = true;
  blend.operations = [{ op: "goal" }, { op: "goto", position: 4 }];
  const blended = probeTugExecution(blend);
  equal(blended.requests.filter(row => row.name === "newState").map(row => row.args[1]), [18]);
  equal(blended.requests.find(row => row.name === "resetStack").args, ["actor", 1, 5]);
  equal(blended.actorFields.flag3c74, 1);
  const consume = createTugAcquisitionSample("pickup"); consume.useNativeActionSetup = true;
  Object.assign(consume.goal.plan, { id: 64, field2c: 1 });
  consume.operations = [{ op: "goto", position: 12 }];
  const consumed = probeTugExecution(consume);
  equal(consumed.goal.primary.kind, "empty"); equal(consumed.goal.plan.primary.kind, "empty");
  equal(consumed.actionSetup.references["4b10"], { target: "toy", linked: true });
  equal([consumed.actorFields.field4b30, consumed.actorFields.flag4b88], [76, 1]);
});

function runtimeSample(kind = "pickup") {
  return Object.assign(kind === "tug" ? createTugExecutionSample() : createTugAcquisitionSample(kind),
    { useNativeActionSetup: true, useNativeActionRuntime: true });
}
await test("native runtime requires explicit setup and leaves default execution unchanged", () => {
  const sample = createTugExecutionSample();
  equal(probeTugExecution(sample).actionRuntime, null);
  sample.useNativeActionRuntime = "true";
  rejectsFood(() => probeTugExecution(sample), "must be a boolean");
  sample.useNativeActionRuntime = true;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeActionSetup");
});
await test("native runtime integrates pickup and swat state histories and stack requests", () => {
  for (const [kind, states] of [["pickup", [3, 19, 24]], ["swat", [3, 62]]]) {
    const result = probeTugExecution(runtimeSample(kind));
    equal(result.actionRuntime.evaluations.filter(row => row.name === "newState").map(row => row.args[0]), states);
    equal(result.actionRuntime.stateMachine.field4, states.at(-1));
    equal(result.actionRuntime.evaluations.length, states.length * 2);
    equal(result.goal.status, 0);
    const queued = result.requests.filter(row => row.name === "queueStackWords");
    equal(queued.length, states.length);
    equal(queued[0].args, ["actor", [0x4000000b, 0, 0x40000032, -1, 0x40000003, 0x40000063]]);
    assert(queued.every(row => !row.projected), "Queue execution must remain external");
  }
});
await test("runtime state and stack snapshots do not alias later updates or original input", () => {
  const sample = runtimeSample(), before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.frames[0].stateMachine.field4, 40);
  equal(result.frames[1].stateMachine.field4, 3);
  equal(result.frames[2].stateMachine.field4, 19);
  equal(result.frames[3].stateMachine.field4, 24);
  equal(result.frames[0].stackReset.stacks.main.savedPositions, []);
  equal(result.frames[1].stackReset.stacks.main.savedPositions, [0]);
  equal(JSON.stringify(sample), before);
  equal(result.goal.primary.scene.grabbing, null);
});
await test("runtime user tug ignores supplied final reached and mouth-distance observations", () => {
  const sample = runtimeSample("tug");
  sample.observations.locomotionTargetReached = 0; sample.observations.mouthDistance = 999;
  const result = probeTugExecution(sample);
  equal(result.goal.status, 5); equal(result.randomSamples, [0]);
  equal(result.actionRuntime.readings.map(row => [row.name, row.result]),
    [["isLocomotionTargetReached", true], ["getToyDistFromPetMouth", 19]]);
});
await test("runtime mouth geometry preserves the strict nineteen-versus-twenty tug threshold", () => {
  for (const [distance, position] of [[19, 9], [20, 5]]) {
    const sample = runtimeSample("tug"); sample.operations = sample.operations.slice(0, 4);
    sample.sprites.actor.scene.cartesianPose.points[0][0] = distance;
    sample.observations.mouthDistance = 0;
    const result = probeTugExecution(sample);
    equal(result.goal.plan.position, position);
    equal(result.actionRuntime.readings.at(-1).result, distance);
  }
});
await test("runtime target geometry can reject a previously supplied successful reached result", () => {
  const sample = runtimeSample("tug"); sample.operations = sample.operations.slice(0, 4);
  sample.randomSequence = [0, 0];
  sample.sprites.toy.scene.point = { x: 1000, y: 1000 };
  sample.sprites.toy.scene.drawRect = { left: 1000, top: 1000, right: 1100, bottom: 1100 };
  const result = probeTugExecution(sample);
  equal(result.frames.map(frame => frame.plan.position), [-1, 1, 5, 1]);
  equal(result.actionRuntime.readings, [{ name: "isLocomotionTargetReached", args: ["toy"], result: false }]);
  equal(result.randomSamples, [0, 0]);
});
await test("runtime speed uses raw polar magnitude and cursor history instead of scene.speed", () => {
  const sample = runtimeSample(); sample.sprites.toy.scene.speed = 999;
  sample.sprites.toy.scene.field3bd0 = 6.9; sample.acquisition.predicate398 = true;
  const result = probeTugExecution(sample);
  equal(result.frames[2].plan.position, 17);
  equal(result.actionRuntime.readings[0].result, 6);
  const held = runtimeSample();
  Object.assign(held.goal.plan, { id: 64, status: 1, position: 1 });
  held.sprites.actor.execution.flag3d88 = 1;
  held.sprites.toy.scene.grabbing = "cursor";
  held.runtimeInputs.cursorPosition = { x: 3, y: 4 };
  held.operations = [{ op: "plan" }];
  equal(probeTugExecution(held).actionRuntime.readings[0].result, 5);
});
await test("runtime waiting-distance checks use spatial points at the doubled-size boundary", () => {
  for (const [distance, position] of [[40, 25], [41, 1]]) {
    const sample = runtimeSample();
    Object.assign(sample.goal.plan, { id: 64, status: 1, position: 25 });
    sample.sprites.actor.scene.point = { x: 0, y: 0 };
    sample.sprites.toy.scene.point = { x: distance, y: 0 };
    sample.sprites.toy.scene.grabbing = "cursor"; sample.sprites.toy.scene.distance = 999;
    sample.operations = [{ op: "plan" }];
    const result = probeTugExecution(sample);
    equal(result.goal.plan.position, position);
    equal(result.actionRuntime.readings[0].result, distance);
  }
});
await test("runtime rejects invalid clock and unsupported RAND scanning instead of fabricating effects", () => {
  const sample = runtimeSample(); sample.runtimeInputs.milliseconds = "0";
  rejectsFood(() => probeTugExecution(sample), "unsigned milliseconds");
  sample.runtimeInputs.milliseconds = 0;
  sample.sprites.actor.stackReset.stacks.main.words = [0x4000002f];
  rejectsFood(() => probeTugExecution(sample), "requires resolveStackRand");
});
await test("native runtime composes with reward learning without additional random consumption", () => {
  for (const kind of ["pickup", "swat", "tug"]) {
    const sample = runtimeSample(kind); sample.useNativeRewardLearning = true;
    sample.randomSequence = [0, 380];
    const before = JSON.stringify(sample), result = probeTugExecution(sample);
    equal(result.randomSamples, [0, 380]); equal(result.rewardLearning.associations.values, [2, 1, 1]);
    equal(result.goal.status, kind === "tug" ? 5 : 0);
    equal(JSON.stringify(sample), before);
  }
});

let stackCommands;
await test("stack machinery reuses all original command descriptors", async () => {
  const catalogResponse = await fetch("/api/catalog");
  assert(catalogResponse.ok, "Catalog request failed");
  const catalog = await catalogResponse.json();
  const response = await fetch(`/api/scripts/${catalog.breeds[0].id}`);
  assert(response.ok, "Command metadata request failed");
  stackCommands = (await response.json()).commands;
  equal(stackCommands.length, 100);
  equal(stackCommands[11].argument_count, 1);
});
const stackSample = (kind = "pickup") => createTugStackSample(kind, stackCommands);
await test("native playback rejects malformed modes and requires explicit stack machinery", () => {
  const sample = createTugExecutionSample();
  sample.useNativePlayback = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativePlayback must be a boolean");
  sample.useNativePlayback = true;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeStackMachinery");
});
await test("stack machinery is default off and requires an explicit runtime", () => {
  const sample = createTugExecutionSample();
  equal(probeTugExecution(sample).stackMachinery, null);
  sample.useNativeStackMachinery = "true";
  rejectsFood(() => probeTugExecution(sample), "must be a boolean");
  sample.useNativeStackMachinery = true;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeActionRuntime");
});
await test("stack machinery projects repeated pickup and swat queues without accumulating stale commands", () => {
  for (const [kind, count] of [["pickup", 3], ["swat", 2]]) {
    const sample = stackSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
    const stack = result.stackMachinery.stackReset.stacks.main;
    equal([stack.field90, stack.field98, stack.field94, stack.field84], [6, 0, 64, -1]);
    equal(stack.words.slice(0, 6), [0x40000001, 0x4000000b, 0, 0x40000032, -1, 0x40000003]);
    equal(stack.words.slice(6), Array(58).fill(0));
    equal(stack.savedPositions, [0]);
    equal(result.requests.filter(row => row.name === "queueStackWords" && row.projected).length, count);
    equal(result.goal.status, 0); equal(result.randomSamples, [0]);
    equal(JSON.stringify(sample), before);
  }
});
await test("stack mutation frames preserve historical words and untouched inactive stacks", () => {
  const sample = stackSample();
  const inactive = { field84: -1, field90: 1, field94: 2, field98: 0, savedPositions: [9], words: [77, 88] };
  sample.sprites.actor.stackReset.stacks.inactive = inactive;
  sample.sprites.actor.stackReset.stackSlots.push("inactive");
  const result = probeTugExecution(sample);
  equal(result.frames[0].stackReset.stacks.main.field90, 1);
  equal(result.frames[1].stackReset.stacks.main.field90, 6);
  equal(result.frames[0].stackReset.stacks.main.words[1], 0);
  equal(result.frames[1].stackReset.stacks.main.words[1], 0x4000000b);
  equal(result.stackMachinery.stackReset.stacks.inactive, inactive);
  equal(result.stackMachinery.stackReset.stackSlots, ["main", "inactive"]);
  result.frames[1].stackReset.stacks.main.words[1] = 999;
  equal(result.stackMachinery.stackReset.stacks.main.words[1], 0x4000000b);
});
await test("stack RAND shares locomotion and reward draws in actual callback order", () => {
  const sample = stackSample(), stack = sample.sprites.actor.stackReset.stacks.main;
  stack.words.splice(0, 3, 0x4000002f, 0x40000001, 0x40000001); stack.field90 = 3;
  sample.randomSequence = [0, 8, 9, 10, 380]; sample.useNativeRewardLearning = true;
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 8, 9, 10, 380]);
  equal(result.stackMachinery.evaluations.filter(row => row.name === "resolveStackRand").map(row => row.result),
    [0x40000001, 0x40000001, 0x40000001]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.stackMachinery.stackReset.stacks.main.field90, 8);
  equal(JSON.stringify(sample), before);
});
await test("stack operand skipping consumes encoded RAND width without drawing randomness", () => {
  const sample = stackSample(), stack = sample.sprites.actor.stackReset.stacks.main;
  stack.words.splice(0, 5, 0x4000000b, 0x4000002f, 88, 99, 0x40000001); stack.field90 = 5;
  const result = probeTugExecution(sample);
  equal(result.randomSamples, [0]);
  equal(result.stackMachinery.evaluations.filter(row => row.name === "getStackVerbOperandCount").map(row => row.result),
    [1, 1, 1]);
  equal(result.stackMachinery.evaluations.filter(row => row.name === "skipStackOperands").length, 3);
  equal(result.stackMachinery.stackReset.stacks.main.words.slice(0, 5),
    [0x4000000b, 0x4000002f, 88, 99, 0x40000001]);
  equal(result.stackMachinery.stackReset.stacks.main.field90, 10);
});
await test("stack compression composes with cursor restoration before inserting queued words", () => {
  const sample = stackSample(), stack = sample.sprites.actor.stackReset.stacks.main;
  stack.words.splice(0, 4, 777, 888, 42, 0x40000001); stack.field98 = 2; stack.field90 = 4;
  const result = probeTugExecution(sample), final = result.stackMachinery.stackReset.stacks.main;
  equal(final.words.slice(0, final.field90), [42, 0x40000001, 0x4000000b, 0, 0x40000032, -1, 0x40000003]);
  equal(result.frames[0].stackReset.stacks.main.field98, 2);
  equal(result.frames[1].stackReset.stacks.main.savedPositions, [2]);
  equal(final.field98, 0);
});
await test("stack machinery reports exhausted RAND input without modifying the supplied snapshot", () => {
  const sample = stackSample(), stack = sample.sprites.actor.stackReset.stacks.main;
  stack.words.splice(0, 3, 0x4000002f, 0x40000001, 0x40000001); stack.field90 = 3;
  const before = JSON.stringify(sample);
  rejectsFood(() => probeTugExecution(sample), "randomSequence exhausted");
  equal(JSON.stringify(sample), before);
});

await test("stack Fudger reset and state alignment setup preserve raw bits and callback ordering", () => {
  const sample = stackSample();
  Object.assign(sample.sprites.actor.execution, { field31fc: 1, field3200: 1 });
  const before = JSON.stringify(sample), result = probeTugExecution(sample), records = result.stackMachinery.fudgers;
  equal([records["0x1828"].field10, records["0x1828"].field8], [44, 2]);
  for (const offset of ["0x350", "0x298"]) {
    const record = records[offset];
    equal([record.field78, record.field7c, record.field80, record.field84, record.field8], [0, 0, 5, 0, 4]);
    equal([record.field90, record.field94], [0, 0xc0380000]);
    equal(record.field20, 120);
    equal(result.frames[0].fudgers[offset].field78, -120);
    equal(result.frames[1].fudgers[offset].field78, 0);
  }
  equal(result.stackMachinery.evaluations.filter(row => row.name.includes("Alignment")).map(row => [row.name, row.args]),
    Array.from({ length: 3 }, () => [
      ["setupStateAlignment", ["actor", 0x350, 0]], ["startStateAlignment", ["actor", 0x350, 5]],
      ["setupStateAlignment", ["actor", 0x298, 0]], ["startStateAlignment", ["actor", 0x298, 5]],
    ]).flat());
  assert(result.requests.filter(row => row.name.includes("Alignment")).every(row => row.projected),
    "Alignment setup must be projected");
  assert(result.boundary.includes("alignment stepping"), "Alignment playback must remain an explicit boundary");
  equal(JSON.stringify(sample), before);
});
await test("stack machinery leaves disabled alignment records untouched and copies reset snapshots", () => {
  const sample = stackSample(), result = probeTugExecution(sample);
  for (const offset of ["0x350", "0x298"]) equal(result.stackMachinery.fudgers[offset], sample.sprites.actor.fudgers[offset]);
  equal(result.frames[0].fudgers["0x1828"].field8, undefined);
  equal(result.frames[1].fudgers["0x1828"].field8, 2);
  result.frames[1].fudgers["0x1828"].field8 = 99;
  equal(result.stackMachinery.fudgers["0x1828"].field8, 2);
});
await test("stack machinery swaps the selected slot before queueing into its existing allocation", () => {
  const sample = stackSample(), data = sample.sprites.actor.stackReset;
  data.stackSlots.push("selected");
  data.stacks.selected = structuredClone(data.stacks.main);
  sample.sprites.actor.execution.field2d64 = 1;
  sample.operations = sample.operations.slice(0, 2);
  const result = probeTugExecution(sample), final = result.stackMachinery.stackReset;
  equal(final.stackSlots, ["selected", "main"]); equal(final.activeStack, "selected");
  equal(final.stacks.main.field90, 1); equal(final.stacks.selected.field90, 6);
  equal(result.actorFields.field2d64, 0);
  equal(final.stacks.selected.words.slice(0, 6), [0x40000001, 0x4000000b, 0, 0x40000032, -1, 0x40000003]);
});
await test("stack machinery rejects reached missing metadata, backing memory and invalid Fudger halves", () => {
  for (const [change, message] of [
    [sample => { sample.sprites.actor.stackReset.stacks.main.words = [0x40000001]; }, "backing capacity"],
    [sample => {
      sample.stackCommands = [];
      const stack = sample.sprites.actor.stackReset.stacks.main;
      stack.words.splice(0, 3, 0x4000000b, 0, 0x40000001); stack.field90 = 3;
    }, "stackCommands[11]"],
    [sample => { sample.sprites.actor.fudgers["0x1828"].field44 = -1; }, "field44 in 0..4294967295"],
  ]) {
    const sample = stackSample(); change(sample);
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
});

const playbackSample = (kind = "pickup") => createTugPlaybackSample(kind, stackCommands);
const frameSample = (kind = "pickup") => createTugFrameSample(kind, stackCommands);
const layeredSample = (kind = "pickup") => createTugLayeredSample(kind, stackCommands);
const schedulingSample = (kind = "pickup") => createTugSchedulingSample(kind, stackCommands);
const primarySample = (kind = "pickup") => createTugPrimaryActionSample(kind, stackCommands);
const gazeSample = (kind = "pickup") => createTugGazeDialogSample(kind, stackCommands);
const spatialSample = (kind = "pickup") => createTugSpatialSample(kind, stackCommands);
const nativeSoundSample = (kind = "pickup") => createTugSoundSample(kind, stackCommands);
const resourceSample = (kind = "pickup") => createTugResourceSample(kind, stackCommands);
const frameCacheSample = (kind = "pickup") => createTugFrameCacheSample(kind, stackCommands);
const rawModificationSample = (kind = "pickup") => createTugRawModificationSample(kind, stackCommands);
const rawAnatomySample = (kind = "pickup", species) => createTugRawAnatomySample(kind, stackCommands, species);
const baseSizesSample = (kind = "pickup") => createTugBaseSizesSample(kind, stackCommands);
const frameSizingSample = (kind = "pickup") => createTugFrameSizingSample(kind, stackCommands);
for (const kind of ["pickup", "swat"]) await test(`live ${kind} frame sizing combines BHD, fatness, changes, eyes and added references without modifying cached raw coordinates`, () => {
  const sample = frameSizingSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Live frame sizing must fit the actual inspector budget");
  equal(JSON.stringify(sample), before);
  const sized = result.frameSizing.frames;
  equal(sized.length, 3);
  equal(sized[0], sized[1]);
  equal(sized.map(frame => frame.radii.slice(0, 2)), [[25, 24], [25, 24], [29, 29]]);
  equal(sized.map(frame => frame.radii.slice(67)), [[29, 34], [29, 34], [33, 39]]);
  equal(sized[0].points[0], kind === "pickup" ? [-72, -62, -134] : [-68, -56, -137]);
  equal(sized[0].points[67], [12, 17, 45]);
  equal(sized[0].points[68], [20480, 20480, 45]);
  equal(sized[0].rotations.slice(67), [[0, 0, 0], [0, 0, 0]]);
  assert(sized.every(frame => frame.radii.every(radius => Number.isInteger(radius) && radius >= 0 && radius <= 64)), "Native radius clamp");
  equal(result.frameSizing.evaluations.map(row => row.name), Array.from({ length: 3 }, () =>
    ["setFatness", "initialFrameSizing", "dynamicBallSizes"]).flat());
  const baseline = probeTugExecution(baseSizesSample(kind));
  equal(result.resourceLifecycle.memories["base-group"].header.frames, baseline.resourceLifecycle.memories["base-group"].header.frames);
  equal(result.resourceLifecycle.nodes.base.field188.slice(67), [4, 10]);
  equal(result.resourceLifecycle.nodes.base.field9214, 75);
  equal(result.baseBallSizes.evaluations.length, 2);
  equal(result.rawFrameModification.evaluations.length, 10);
  equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  assert(Object.values(result.resourceLifecycle.memories).every(memory => memory.fieldc === 0), "Sizing releases its frame locks");
});
await test("live frame sizing is default-off and validates its explicit dependency", () => {
  equal(probeTugExecution(baseSizesSample()).frameSizing, null);
  const sample = frameSizingSample(); sample.useNativeFrameSizing = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeFrameSizing must be a boolean");
  sample.useNativeFrameSizing = true; sample.useNativeBaseBallSizes = false;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeBaseBallSizes");
});
await test("BHD import preserves the added-size tail and the native initializer only modifies base entries", () => {
  const sample = frameSizingSample(); sample.operations = [sample.operations[0], sample.operations[0]];
  const sizes = probeTugExecution(sample).resourceLifecycle.nodes.base.field188;
  equal(sizes.slice(0, 3), [48, 47, 42]); equal(sizes.slice(67), [4, 10]);
});
await test("sizing rejects missing state, geometry and unsupported output bounds without changing caller data", () => {
  for (const change of [
    sample => { delete sample.runtimeInputs.frameSizing.base.state.field3c; },
    sample => { sample.runtimeInputs.frameSizing.base.addedRotations.pop(); },
    sample => { sample.runtimeInputs.resourceLifecycle.nodes.base.field10c0 = 3; },
  ]) {
    const sample = frameSizingSample(); change(sample); const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), "requires");
    equal(JSON.stringify(sample), before);
  }
});
for (const kind of ["pickup", "swat"]) await test(`packed BHD ${kind} initializes native base sizes once and exposes ordered frame-size changes`, () => {
  const sample = baseSizesSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "BHD and BDT preset must fit the actual UI budget");
  equal(JSON.stringify(sample), before);
  equal(result.baseBallSizes.evaluations.map(row => row.name), ["loadRawFrameDirectory", "initializeBaseBallSizes"]);
  const directory = result.baseBallSizes.directories.base, node = result.resourceLifecycle.nodes.base;
  equal([directory.ballCount, directory.groups.length, directory.frameCount, directory.frameTableOffset], [67, 1, 8, 3174]);
  equal(directory.sizes, Array.from({ length: 67 }, (_, ball) => 40 + ball));
  equal(node.field188.slice(0, 9), [48, 47, 42, 51, 50, 45, 55, 54, 48]);
  equal(node.field138, Array(8).fill(0));
  const header = result.resourceLifecycle.memories["base-cache"].header;
  equal(header.fieldc66, directory.frameOffsets);
  equal(header.fieldae, [8]);
  equal(header.field496, ["base-group"]);
  const frames = Object.values(result.resourceLifecycle.memories["base-group"].header.frames);
  equal(frames.length, 8);
  for (const frame of frames) equal(frame.sizeChanges, [{ ball: 0, delta: -3 }, { ball: 1, delta: 7 }, { ball: 0, delta: 2 }]);
  equal(frames[0].points[0], kind === "pickup" ? [-57, -70, -89] : [-54, -64, -91]);
  equal(result.rawFrameModification.evaluations.length, 10);
  equal(result.rawFrameCache.managers.manager.field34, 6180);
  equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  assert(Object.values(result.resourceLifecycle.memories).every(memory => memory.fieldc === 0), "Balanced locks");
});
for (const kind of ["pickup", "swat"]) await test(`BHD-initialized ${kind} remains compatible with the complete anatomy/playback lifecycle`, () => {
  const sample = baseSizesSample(kind), baselineSample = rawAnatomySample(kind);
  sample.operations = [sample.operations[0], ...baselineSample.operations];
  const result = probeTugExecution(sample), baseline = probeTugExecution(baselineSample);
  const frames = value => value.playback.evaluations.filter(row => row.operation.op === "frameStep")
    .map(row => [row.result, row.actorFields.field31b8]);
  equal(frames(result), frames(baseline));
  equal(result.randomSamples, baseline.randomSamples);
  equal(result.soundPlayback.handles, baseline.soundPlayback.handles);
  equal(result.resourceLifecycle.nodes.downloaded.field4, "downloaded");
  equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
});
await test("base-size initialization is default-off and requires a boolean cache-enabled mode", () => {
  equal(probeTugExecution(rawAnatomySample()).baseBallSizes, null);
  const sample = baseSizesSample();
  sample.useNativeBaseBallSizes = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeBaseBallSizes must be a boolean");
  sample.useNativeBaseBallSizes = true; sample.useNativeRawFrameCache = false;
  rejectsFood(() => probeTugExecution(sample), "require useNativeRawFrameCache");
});
await test("explicit repeated native size initialization compounds but a fresh directory reload resets source sizes", () => {
  const sample = baseSizesSample(), load = sample.operations[0];
  sample.operations = [load, { op: "initializeBaseBallSizes", node: "base" }];
  equal(probeTugExecution(sample).resourceLifecycle.nodes.base.field188.slice(0, 3), [57, 54, 42]);
  sample.operations = [load, load];
  equal(probeTugExecution(sample).resourceLifecycle.nodes.base.field188.slice(0, 3), [48, 47, 42]);
  sample.runtimeInputs.resourceLifecycle.nodes.base.field184 = 0;
  sample.operations = [load];
  equal(probeTugExecution(sample).resourceLifecycle.nodes.base.field188.slice(0, 3), [40, 41, 42]);
});
await test("BHD binding sign-extends source size words before native signed32 initialization", () => {
  const sample = baseSizesSample(), source = sample.runtimeInputs.baseBallSizes.directories.base;
  const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0)), data = new DataView(bytes.buffer);
  for (const [ball, size] of [65535, 32768, 32767].entries()) data.setUint16(38 + ball * 2, size, true);
  source.encoded = btoa(String.fromCharCode(...bytes));
  sample.operations = [sample.operations[0]];
  const result = probeTugExecution(sample);
  equal(result.baseBallSizes.directories.base.sizes.slice(0, 3), [65535, 32768, 32767]);
  equal(result.resourceLifecycle.nodes.base.field188.slice(0, 3), [-1, -37683, 32767]);
  sample.runtimeInputs.resourceLifecycle.nodes.base.field184 = 0;
  equal(probeTugExecution(sample).resourceLifecycle.nodes.base.field188.slice(0, 3), [-1, -32768, 32767]);
});
await test("directory loading rejects cached groups, locks and mismatched frame allocations without changing caller input", () => {
  for (const change of [
    sample => sample.operations.push({ op: "loadRawFrameDirectory", node: "base" }),
    sample => { sample.runtimeInputs.resourceLifecycle.memories["base-cache"].fieldc = 1; },
    sample => { sample.runtimeInputs.resourceLifecycle.nodes.base.field144.pop(); },
    sample => { sample.runtimeInputs.resourceLifecycle.nodes.base.field154 = 9; },
    sample => {
      const source = sample.runtimeInputs.baseBallSizes.directories.base;
      const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0));
      new DataView(bytes.buffer).setUint16(2, 12, true);
      source.encoded = btoa(String.fromCharCode(...bytes));
    },
  ]) {
    const sample = baseSizesSample(); change(sample);
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), "requires");
    equal(JSON.stringify(sample), before);
  }
});
await test("BHD binding rejects an unsupported native cache group count", () => {
  const sample = baseSizesSample(), source = sample.runtimeInputs.baseBallSizes.directories.base;
  const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0)), data = new DataView(bytes.buffer);
  data.setUint16(172, 501, true); data.setUint16(174, 0, true); data.setUint16(1174, 8, true);
  source.encoded = btoa(String.fromCharCode(...bytes));
  rejectsFood(() => probeTugExecution(sample), "at most 500 raw frame groups");
});
await test("BHD transport checks the exact 1 MiB decoded boundary", () => {
  for (const extra of [0, 2]) {
    const sample = baseSizesSample(), source = sample.runtimeInputs.baseBallSizes.directories.base;
    const original = atob(source.encoded);
    source.encoded = btoa(original + "\0".repeat(1024 * 1024 + extra - original.length));
    sample.operations = [sample.operations[0]];
    if (extra) rejectsFood(() => probeTugExecution(sample), "1 MiB packed frame directory");
    else equal(probeTugExecution(sample).resourceLifecycle.nodes.base.field188[0], 48);
  }
});
await test("packed size trailers reject invalid rows and non-increasing frame bounds explicitly", () => {
  const sample = baseSizesSample(), load = sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"];
  const bytes = Uint8Array.from(atob(load.encoded), value => value.charCodeAt(0));
  new DataView(bytes.buffer).setInt16(84 + 14 + 67 * 10, 68, true);
  load.encoded = btoa(String.fromCharCode(...bytes));
  rejectsFood(() => probeTugExecution(sample), "count");
  const unordered = baseSizesSample();
  unordered.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"].frameOffsets[1] = 84;
  rejectsFood(() => probeTugExecution(unordered), "increasing packed offsets");
});
const anatomyStageNames = ["updateAlignment", "extendBody", "extendLegs", "extendFace", "enlargeHead",
  "extendEars", "enlargeFeet", "moveBallz", "projectBallz", "modifyRawBallzData"];
for (const species of ["cat", "dog"]) for (const kind of ["pickup", "swat"]) {
  await test(`raw ${species} anatomy ${kind} completes all stages on shared packed frames without changing scheduling`, () => {
    const sample = rawAnatomySample(kind, species), before = JSON.stringify(sample);
    assert(before.length < 65536, "All eight 67-ball frames must fit the actual input budget");
    equal(sample.stackCommands.map(row => row.argument_count), stackCommands.map(row => row.argument_count));
    assert(sample.stackCommands.every(row => Object.keys(row).join() === "argument_count"), "Only informational command fields omitted");
    const result = probeTugExecution(sample), baseline = probeTugExecution(rawModificationSample(kind));
    equal(JSON.stringify(sample), before);
    equal(result.rawFrameModification.evaluations.map(row => row.name), anatomyStageNames);
    equal(result.rawFrameModification.evaluations.slice(0, 7).map(row => row.args[0]), Array(7).fill(species));
    equal(result.randomSamples, baseline.randomSamples);
    equal(result.soundPlayback.handles, baseline.soundPlayback.handles);
    const playback = value => value.playback.evaluations.filter(row => row.operation.op === "frameStep")
      .map(row => [row.result, row.actorFields.field31b8]);
    equal(playback(result), playback(baseline));
    const memories = result.resourceLifecycle.memories, frames = memories["base-group"].header.frames;
    equal(Object.keys(frames).length, 8);
    for (const frame of Object.values(frames)) {
      equal(frame.points.length, 67);
      equal(frame.rotations, Array.from({ length: 67 }, () => [7, -13, 21]));
      assert(frame.points.every(point => point.every(value => Number.isInteger(value) && value >= -32768 && value <= 32767)),
        "Every modified coordinate remains a signed short");
    }
    equal(frames[84].points[0], species === "cat" ? [-57, -70, -89] : [-54, -64, -91]);
    equal(result.resourceLifecycle.nodes.base.field144, Array(8).fill(species === "cat" ? -5 : -62));
    equal(result.playback.evaluations.at(-2).result, species === "cat" ? { x: 117, y: 79, z: 96 } : { x: 110, y: 73, z: -37 });
    equal([result.rawFrameCache.managers.manager.field34, result.rawFrameCache.managers.manager.field38], [6084, 6084]);
    assert(Object.values(memories).every(memory => memory.fieldc === 0), "All raw/header locks balance");
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
}
for (const species of ["cat", "dog"]) await test(`raw ${species} anatomy warm cache does not compound transformations`, () => {
  const sample = rawAnatomySample("pickup", species);
  sample.operations = [{ op: "acquireRawFrame", frame: 8 }, { op: "releaseRawFrame", frame: 8 }];
  const cold = probeTugExecution(sample);
  sample.operations.push({ op: "acquireRawFrame", frame: 8 }, { op: "releaseRawFrame", frame: 8 });
  const warm = probeTugExecution(sample);
  equal(warm.rawFrameModification.evaluations.map(row => row.name), anatomyStageNames);
  equal(warm.resourceLifecycle.memories["base-group"].header.frames, cold.resourceLifecycle.memories["base-group"].header.frames);
  equal(warm.resourceLifecycle.nodes.base.field144, cold.resourceLifecycle.nodes.base.field144);
  assert(Object.values(warm.resourceLifecycle.memories).every(memory => memory.fieldc === 0), "Balanced warm locks");
});
await test("raw anatomy rejects unsupported species and missing reached parameters without mutating source snapshots", () => {
  rejectsFood(() => rawAnatomySample("pickup", "bird"), "cat or dog");
  const sample = rawAnatomySample();
  delete sample.runtimeInputs.resourceLifecycle.nodes.base.fieldc.field184.field118dc;
  const before = JSON.stringify(sample);
  rejectsFood(() => probeTugExecution(sample), "field118dc");
  equal(JSON.stringify(sample), before);
});
for (const kind of ["pickup", "swat"]) await test(`raw modification ${kind} decodes and mutates cold frames before shared playback reads`, () => {
  const sample = rawModificationSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Raw modification preset must fit the actual input budget");
  equal(JSON.stringify(sample), before);
  equal(sample.runtimeInputs.rawFrameCache.modifications, undefined);
  equal(sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"].header, undefined);
  equal(result.rawFrameModification.evaluations.map(row => row.name), ["moveBallz", "projectBallz", "modifyRawBallzData"]);
  const first = result.resourceLifecycle.memories["base-group"].header.frames[84];
  equal(first.points, [[66, 16, 40], [0, 0, 0]]);
  equal(first.rotations, [[0, 0, 0], [0, 0, 0]]);
  equal(first.trailingBytes, [0, 0]);
  equal(first.fieldc, 1);
  equal(result.playback.evaluations.at(-2).result, { x: -42, y: -7, z: 11 });
  equal(result.playback.evaluations.at(-1).result, { liveGroups: ["root-group", "base-group"], outstandingLocks: 0 });
  equal([result.rawFrameCache.managers.manager.field34, result.rawFrameCache.managers.manager.field38], [884, 884]);
  equal(result.resourceLifecycle.memories["base-group"].field8, 372);
  equal(result.rawFrameCache.events.filter(row => row.name === "load").length, 1);
  const baseline = probeTugExecution(frameCacheSample(kind));
  equal(result.randomSamples, baseline.randomSamples);
  equal(result.soundPlayback.handles, baseline.soundPlayback.handles);
  const frames = value => value.playback.evaluations.filter(row => row.operation.op === "frameStep")
    .map(row => [row.result, row.actorFields.field31b8]);
  equal(frames(result), frames(baseline));
});
await test("raw modification warm acquisitions retain modified pointer identity without reapplying rules", () => {
  const sample = rawModificationSample();
  sample.operations = [{ op: "acquireRawFrame", frame: 8 }, { op: "releaseRawFrame", frame: 8 },
    { op: "acquireRawFrame", frame: 8 }, { op: "releaseRawFrame", frame: 8 }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result.points[0], [66, 16, 40]);
  equal(result.playback.evaluations[2].result.points[0], [66, 16, 40]);
  equal(result.rawFrameModification.evaluations.filter(row => row.name === "modifyRawBallzData").length, 1);
  equal(result.resourceLifecycle.memories["base-group"].fieldc, 0);
});
await test("raw modification decoded frame flags also drive sequence expansion through the same cache", () => {
  const sample = rawModificationSample();
  sample.operations = [{ op: "queueScript", words: [0x40000034, 13, 0x40000063] }, { op: "rawFrameCacheResources" }];
  const result = probeTugExecution(sample);
  equal(result.rawFrameCache.events.filter(row => row.name === "acquire").map(row => row.frame), [13, 14, 15]);
  equal(result.rawFrameCache.events.filter(row => row.name === "release").map(row => row.frame), [13, 14, 15]);
  equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
});
await test("raw modification packed headers retain native validation and error codes", () => {
  for (const [change, expected] of [
    [bytes => { new DataView(bytes.buffer).setInt16(4, 14, true); }, 10],
    [bytes => { new DataView(bytes.buffer).setInt32(0, bytes.length + 1, true); }, 9],
    [bytes => { bytes[6] = 0; }, 9],
  ]) {
    const sample = rawModificationSample(), load = sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"];
    const bytes = Uint8Array.from(atob(load.encoded), value => value.charCodeAt(0));
    change(bytes); load.encoded = btoa(String.fromCharCode(...bytes));
    sample.operations = [{ op: "acquireRawFrame", frame: 8 }];
    const before = JSON.stringify(sample);
    let error;
    try { probeTugExecution(sample); } catch (cause) { error = cause; }
    equal(error?.nativeCode, expected);
    equal(JSON.stringify(sample), before);
  }
});
await test("raw modification malformed packed frames never fall back to observed geometry", () => {
  for (const [change, message] of [
    [load => { load.ballCount = 0; }, "bounded packed raw-frame"],
    [load => { load.frameOffsets = []; }, "bounded packed raw-frame"],
    [load => { load.frameOffsets = [0]; }, "indexed packed raw frame"],
    [load => { load.header = {}; }, "bounded packed raw-frame"],
  ]) {
    const sample = rawModificationSample();
    change(sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"]);
    sample.operations = [{ op: "acquireRawFrame", frame: 8 }];
    rejectsFood(() => probeTugExecution(sample), message);
  }
});
await test("raw modification is default-off and requires the raw-frame cache", () => {
  equal(probeTugExecution(frameCacheSample()).rawFrameModification, null);
  const sample = rawModificationSample();
  sample.useNativeRawFrameModification = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeRawFrameModification must be a boolean");
  sample.useNativeRawFrameModification = true; sample.useNativeRawFrameCache = false;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeRawFrameCache");
});
await test("packed raw-frame transport checks the exact decoded 16 MiB boundary", () => {
  const length = 4 * Math.ceil(16 * 1024 * 1024 / 3);
  for (const [tail, withinLimit] of [["AA==", true], ["AAAA", false]]) {
    const sample = rawModificationSample();
    sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"].encoded = "A".repeat(length - 4) + tail;
    sample.operations = [{ op: "acquireRawFrame", frame: 8 }];
    let error;
    try { probeTugExecution(sample); } catch (cause) { error = cause; }
    if (withinLimit) equal(error?.nativeCode, 10);
    else assert(error?.message.includes("16 MiB packed raw-frame limit"), "Two excess decoded bytes must be rejected");
  }
});
for (const species of ["cat", "dog"]) await test(`original ${species} packed frames match Python decoding and native modification inputs`, async () => {
  const catalogResponse = await fetch("/api/catalog");
  assert(catalogResponse.ok, "Catalog");
  const breed = (await catalogResponse.json()).breeds.find(value => value.species === species);
  assert(breed, `Installed ${species}`);
  const [rawResponse, modelResponse] = await Promise.all([
    fetch(`/api/raw-frames/${breed.id}?animation=0`), fetch(`/api/texture-model/${breed.id}?animation=0`),
  ]);
  assert(rawResponse.ok && modelResponse.ok, "Original packed data and independent Python model");
  const raw = await rawResponse.json(), model = await modelResponse.json();
  const bytes = Uint8Array.from(atob(raw.encoded), value => value.charCodeAt(0));
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join("");
  equal(digest, raw.sha256);
  const group = { ...readRawFrameGroupHeader(bytes), frames: {} };
  equal([group.field0, group.field4], [bytes.length, 15]);
  for (const offset of raw.frameOffsets) group.frames[offset] = decodeRawBallFrame(bytes, offset, raw.ballCount);
  equal(raw.frameOffsets.map(offset => group.frames[offset].points), model.rawFrames);
  equal(raw.frameOffsets.map(offset => group.frames[offset].rotations), model.frameRotations);
  const params = { field18: species === "cat" ? 1 : 2, field118d8: 0, field118e4: 0, field118e8: 0,
    field118dc: 0, field118ec: 100, field118e0: 100, field118f4: 100,
    field12904: 1, field12908: [{ field0: 0, field4: 3, field8: -2, fieldc: 1, field10: 0 }],
    field1b26c: 1, field1b270: [{ field0: 0, field4: 1, field8: 150 }] };
  const node = { field164: "header", field150: raw.ballCount, field144: raw.frameOffsets.map(() => 9998),
    fieldc: { field184: params } }, header = { fieldae: [raw.frameOffsets.length], field496: ["group"], fieldc66: raw.frameOffsets };
  let locks = 0;
  const actor = {}, world = {
    getRawFrameNode: () => node,
    getRawModificationHeader: (_actor, key) => { equal(key, "header"); return header; },
    lockRawFrameMemory: (_actor, key, write, discard) => {
      equal([key, write, discard], ["group", false, false]); locks++; return group;
    },
    unlockRawFrameMemory: (_actor, key) => { equal(key, "group"); assert(locks > 0, "Held lock"); locks--; },
    getRawFramePointer: (_actor, value, offset) => { assert(value === group, "Group identity"); return group.frames[offset]; },
  };
  const modifier = createNativeRawBallModifiers(actor, world), alignment = createNativeRawFrameAlignment(actor, world);
  createNativeRawFrameModification(actor, {
    getRawFrameNode: world.getRawFrameNode,
    updateRawFrameAlignment: (_actor, key, index, kind) => alignment.updateAlignment(key, index, kind),
    moveRawBallz: (_actor, key, index) => modifier.moveBallz(key, index),
    projectRawBallz: (_actor, key, index) => modifier.projectBallz(key, index),
  }).modify("node", 0);
  equal(node.field144, model.frameHeadings.map(value => value === null ? 9999 : value));
  const short = value => (value << 16) >> 16;
  raw.frameOffsets.forEach((offset, index) => {
    const original = model.rawFrames[index], rotation = model.frameRotations[index][0];
    const delta = rotateNativeAddedOffset([3, -2, 1], rotation);
    const moved = original[0].map((value, axis) => short(value + delta[axis]));
    const projected = original[1].map((value, axis) => short(moved[axis] + Math.trunc(Math.imul(value - moved[axis], 150) / 100)));
    equal(group.frames[offset].points[0], moved);
    equal(group.frames[offset].points[1], projected);
    equal(group.frames[offset].points.slice(2), original.slice(2));
  });
  equal(locks, 0);
  equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join(""), raw.sha256);
});
for (const species of ["cat", "dog"]) await test(`original ${species} full native anatomy matches independent preview coordinates on every frame`, async () => {
  const catalogResponse = await fetch("/api/catalog");
  assert(catalogResponse.ok, "Catalog");
  const breed = (await catalogResponse.json()).breeds.find(value => value.species === species);
  const [rawResponse, modelResponse] = await Promise.all([
    fetch(`/api/raw-frames/${breed.id}?animation=0`), fetch(`/api/texture-model/${breed.id}?animation=0`),
  ]);
  assert(rawResponse.ok && modelResponse.ok, "Original animation data");
  const raw = await rawResponse.json(), model = await modelResponse.json();
  const reference = {
    ...model, extensions: { body: 8, face: 6 }, legs: { front: 10, hind: -5 },
    head: { ...model.head, percent: 120, balance: 5 }, ears: { percent: 125 },
    feet: { ...model.feet, percent: 115, balance: 7 },
    moves: [{ target: 0, reference: 1, offset: [10, 0, -5] }],
    projections: [{ anchor: 1, target: 0, percent: 150 }],
  };
  const expected = prepareBodyModel(reference, {
    extensions: true, legs: true, head: true, ears: true, feet: true, moves: true, projections: true,
  });
  const bytes = Uint8Array.from(atob(raw.encoded), value => value.charCodeAt(0));
  const group = { ...readRawFrameGroupHeader(bytes), frames: {} };
  for (const offset of raw.frameOffsets) group.frames[offset] = decodeRawBallFrame(bytes, offset, raw.ballCount);
  const originalRecords = structuredClone(group.frames);
  const params = {
    field18: species === "cat" ? 1 : 2, field118d8: 8, field118e4: 10, field118e8: -5, field118dc: 6,
    field118ec: 120, field118f0: 5, field118e0: 125, field118f4: 115, field118f8: 7,
    field74: Array.from({ length: raw.ballCount }, (_, ball) => model.head.balls.includes(ball) ? 8 : 0),
    field12904: 1, field12908: [{ field0: 0, field4: 10, field8: 0, fieldc: -5, field10: 1 }],
    field1b26c: 1, field1b270: [{ field0: 1, field4: 0, field8: 150 }],
  };
  const node = { field164: "header", field150: raw.ballCount, field144: raw.frameOffsets.map(() => 9998), fieldc: { field184: params } };
  const header = { fieldae: [raw.frameOffsets.length], field496: ["group"], fieldc66: raw.frameOffsets };
  let locks = 0;
  const actor = {}, world = {
    getRawFrameNode: () => node,
    getRawModificationHeader: (_actor, key) => { equal(key, "header"); return header; },
    lockRawFrameMemory: (_actor, key, write, discard) => {
      equal([key, write, discard], ["group", false, false]); locks++; return group;
    },
    unlockRawFrameMemory: (_actor, key) => { equal(key, "group"); assert(locks > 0, "Held lock"); locks--; },
    getRawFramePointer: (_actor, value, offset) => { assert(value === group, "Group identity"); return group.frames[offset]; },
  };
  const body = createNativeRawBodyLegs(actor, world), face = createNativeRawFaceHead(actor, world);
  const ears = createNativeRawEarsFeet(actor, world), modifiers = createNativeRawBallModifiers(actor, world);
  const alignment = createNativeRawFrameAlignment(actor, world), stages = [];
  const recorded = (name, work) => (_actor, ...args) => { stages.push(name); return work(...args); };
  createNativeRawFrameModification(actor, {
    getRawFrameNode: world.getRawFrameNode,
    updateRawFrameAlignment: recorded("updateAlignment", alignment.updateAlignment),
    extendRawBody: recorded("extendBody", body.extendBody),
    extendRawLegs: recorded("extendLegs", body.extendLegs),
    extendRawFace: recorded("extendFace", face.extendFace),
    enlargeRawHead: recorded("enlargeHead", face.enlargeHead),
    extendRawEars: recorded("extendEars", ears.extendEars),
    enlargeRawFeet: recorded("enlargeFeet", ears.enlargeFeet),
    moveRawBallz: recorded("moveBallz", modifiers.moveBallz),
    projectRawBallz: recorded("projectBallz", modifiers.projectBallz),
  }).modify("node", 0);
  equal(stages, anatomyStageNames.slice(0, -1));
  equal(node.field144, model.frameHeadings.map(value => value === null ? 9999 : value));
  raw.frameOffsets.forEach((offset, index) => {
    equal(group.frames[offset].points, expected.frames[index]);
    const { points, ...unchanged } = group.frames[offset];
    const { points: originalPoints, ...originalUnchanged } = originalRecords[offset];
    equal(unchanged, originalUnchanged);
    assert(JSON.stringify(points) !== JSON.stringify(originalPoints), "Every source frame is transformed");
  });
  equal(locks, 0);
  equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join(""), raw.sha256);
});
for (const species of ["cat", "dog"]) await test(`original ${species} BHD sizes and BDT change records match independent Python metadata`, async () => {
  const catalogResponse = await fetch("/api/catalog");
  assert(catalogResponse.ok, "Catalog");
  const breed = (await catalogResponse.json()).breeds.find(value => value.species === species);
  const responses = await Promise.all([
    fetch(`/api/raw-frame-directory/${breed.id}`), fetch(`/api/raw-frames/${breed.id}?animation=0`),
    fetch(`/api/texture-model/${breed.id}?animation=0`),
  ]);
  assert(responses.every(response => response.ok), "Original header, frame and metadata responses");
  const [source, raw, model] = await Promise.all(responses.map(response => response.json()));
  const bytes = Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0));
  const directory = decodeRawFrameDirectory(bytes);
  equal([directory.ballCount, directory.groups.length, directory.frameCount], [source.ballCount, source.groupCount, source.frameCount]);
  equal(directory.sizes, model.sizing.baseSizes);
  equal(directory.groups[0], raw.frameOffsets);
  equal([directory.frameCount, directory.groups.length], species === "cat" ? [16040, 493] : [13457, 445]);
  assert(model.head.balls.every(ball => !model.feet.balls.includes(ball)), "Original head and feet areas are disjoint");
  const params = {
    field118ec: model.head.percent, field118f0: model.head.balance,
    field118f4: model.feet.percent, field118f8: model.feet.balance,
    field74: directory.sizes.map((_, ball) => model.head.balls.includes(ball) ? 8 : model.feet.balls.includes(ball) ? 4 : 0),
  };
  const node = { field184: {}, fieldc: { field184: params }, field150: directory.ballCount, field188: [...directory.sizes] };
  createNativeBaseBallSizes({}, {
    getRawFrameNode: (_actor, key) => { equal(key, "base"); return node; },
  }).initialize("base");
  const expected = directory.sizes.map((size, ball) => {
    const percent = model.head.balls.includes(ball) ? model.head.percent + model.head.balance
      : model.feet.balls.includes(ball) ? model.feet.percent + model.feet.balance : 100;
    return Math.trunc(size * percent / 100);
  });
  equal(node.field188, expected);
  equal(directory.sizes, model.sizing.baseSizes);
  const frames = Uint8Array.from(atob(raw.encoded), value => value.charCodeAt(0));
  equal(raw.frameOffsets.map((offset, index) => decodeRawFrameSizeChanges(frames, offset,
    raw.frameOffsets[index + 1] ?? frames.length, directory.ballCount)), model.sizing.changes);
  for (const [data, hash] of [[bytes, source.sha256], [frames, raw.sha256]]) {
    equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), value => value.toString(16).padStart(2, "0")).join(""), hash);
  }
});
for (const species of ["cat", "dog"]) await test(`original ${species} live radii agree with the independent preview across five fatness levels`, async () => {
  const catalogResponse = await fetch("/api/catalog");
  assert(catalogResponse.ok, "Catalog");
  const breed = (await catalogResponse.json()).breeds.find(value => value.species === species);
  const responses = await Promise.all([
    fetch(`/api/raw-frame-directory/${breed.id}`), fetch(`/api/raw-frames/${breed.id}?animation=0`),
    fetch(`/api/texture-model/${breed.id}?animation=0`),
  ]);
  assert(responses.every(response => response.ok), "Original sizing data");
  const [source, raw, model] = await Promise.all(responses.map(response => response.json()));
  const before = JSON.stringify(model), bytes = Uint8Array.from(atob(raw.encoded), value => value.charCodeAt(0));
  const directory = decodeRawFrameDirectory(Uint8Array.from(atob(source.encoded), value => value.charCodeAt(0)));
  const count = directory.ballCount;
  const ownerParams = {
    field8: count, fieldc: 0,
    field118ec: model.head.percent, field118f0: model.head.balance,
    field118f4: model.feet.percent, field118f8: model.feet.balance,
    field74: directory.sizes.map((_, ball) => model.head.balls.includes(ball) ? 8 : model.feet.balls.includes(ball) ? 4 : 0),
  };
  const params = { field323c: Number(model.sizing.drawSmallBalls), field8a0: -1, field8a4: -1, field15108: 0,
    field1d270: model.sizing.sizeOffsets, field11904: Array(count).fill(0), field12104: Array(count).fill(0) };
  for (const row of model.sizing.thinFat) if (row.ball < count) {
    params.field11904[row.ball] = row.thin; params.field12104[row.ball] = row.fat;
  }
  const node = { field184: params, fieldc: { field184: ownerParams }, field150: count, field10c0: 0,
    field188: directory.sizes.map(size => (size << 16) >> 16), field9cc: [], field9214: 50, field9218: Array(count).fill(0) };
  const actor = {}, world = { getRawFrameNode: () => node };
  createNativeBaseBallSizes(actor, world).initialize("base");
  const fatness = createNativeFatnessOffsets(actor, world), initial = createNativeInitialFrameSizing(actor, world);
  const dynamic = createNativeDynamicBallSizes(actor, world);
  const state = { field8: 0, fieldc: 0, field10: 0, field14: 320, field3c: 256,
    field40: 0, field44: 0, field48: 0, field4c: 0, fielda4: 0, fielda8: 0, fieldac: 0, fieldb0: 0 };
  for (const value of [0, 25, 50, 75, 100]) {
    fatness.setFatness("base", value, true);
    const expected = prepareBodyModel(model, { head: true, feet: true, sizes: true, fatness: value });
    raw.frameOffsets.forEach((offset, index) => {
      const frame = decodeRawBallFrame(bytes, offset, count);
      frame.sizeChanges = decodeRawFrameSizeChanges(bytes, offset, raw.frameOffsets[index + 1] ?? bytes.length, count);
      frame.sizeChangeCount = frame.sizeChanges.length;
      const output = { field544: structuredClone(frame), field144: Array(count).fill(0) };
      initial.apply("base", state, output, count);
      dynamic.apply("base", state, frame, output.field144);
      equal(output.field144, expected.frameRadii[index]);
      equal(output.field544.points, frame.points.map(point => point.map(coordinate => ((coordinate * 320 >> 8) << 16) >> 16)));
      equal(output.field544.rotations, frame.rotations);
    });
  }
  equal(JSON.stringify(model), before);
  equal(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join(""), raw.sha256);
});
for (const kind of ["pickup", "swat"]) await test(`raw-frame cache ${kind} shares acquisition, accounting and downloaded destruction without changing playback`, () => {
  const sample = frameCacheSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Frame cache preset must fit the UI input budget");
  equal(JSON.stringify(sample), before);
  equal(sample.runtimeInputs.spatialPlayback.rawFrames, undefined);
  equal(sample.runtimeInputs.rawFrames, undefined);
  equal(sample.runtimeInputs.frameLifecycle.rawHeadings, undefined);
  const baseline = probeTugExecution(resourceSample(kind));
  equal(result.randomSamples, baseline.randomSamples);
  equal(result.soundPlayback.handles, baseline.soundPlayback.handles);
  const frames = value => value.playback.evaluations.filter(row => row.operation.op === "frameStep")
    .map(row => [row.result, row.actorFields.field31b8]);
  equal(frames(result), frames(baseline));
  equal(result.spatialPlayback.evaluations.filter(row => row.name === "rawOffset"),
    baseline.spatialPlayback.evaluations.filter(row => row.name === "rawOffset"));
  const cache = result.rawFrameCache, memories = result.resourceLifecycle.memories;
  equal(cache.events.filter(row => row.name === "load").map(row => [row.key, row.path, row.mode, row.kind, row.flag]),
    [["base-group", "Frames\\base\\0.bdt", "rb", 2, true]]);
  equal(cache.events.filter(row => row.name === "allocate").length, 1);
  equal(cache.events.filter(row => row.name === "evict").map(row => row.key), ["stale-group"]);
  equal([cache.managers.manager.field34, cache.managers.manager.field38], [1024, 1024]);
  equal([memories["stale-group"].field8, memories["stale-group"].header], [0, null]);
  equal(memories["download-cache"].header.field496, [0, 0]);
  assert(Object.values(memories).every(memory => memory.fieldc === 0), "All raw/header locks must balance");
  const lifetimes = result.playback.evaluations.at(-1).result;
  equal(lifetimes.outstandingLocks, 0);
  equal([...lifetimes.liveGroups].sort(), ["base-group", "root-group"]);
  equal(result.resourceLifecycle.nodes.downloaded.field4, "downloaded");
});
await test("raw-frame cache shared warm group retains both frame locks until paired releases", () => {
  const sample = frameCacheSample();
  sample.operations = [{ op: "acquireRawFrame", frame: 0 }, { op: "acquireRawFrame", frame: 7 },
    { op: "rawFrameCacheResources" }, { op: "releaseRawFrame", frame: 0 }, { op: "rawFrameCacheResources" },
    { op: "releaseRawFrame", frame: 7 }, { op: "rawFrameCacheResources" }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.filter(row => row.operation.op === "rawFrameCacheResources")
    .map(row => row.result.outstandingLocks), [2, 1, 0]);
  equal(result.playback.evaluations[0].result.fieldc, 1);
  equal(result.playback.evaluations[1].result.fieldc, 2);
  equal(result.rawFrameCache.events.filter(row => ["load", "allocate", "evict"].includes(row.name)), []);
});
await test("raw-frame cache cross-node offset frees only the stale unlocked group", () => {
  const sample = frameCacheSample();
  sample.operations = [{ op: "rawFrameOffset", from: 7, to: 8, ball: 0 }, { op: "rawFrameCacheResources" }];
  const result = probeTugExecution(sample);
  equal(result.rawFrameCache.events.filter(row => row.name === "evict").map(row => row.key), ["stale-group"]);
  equal(result.rawFrameCache.managers.manager.field34, 1024);
  equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  equal(result.resourceLifecycle.memories["root-group"].field8, 512);
  equal(result.resourceLifecycle.memories["base-group"].field8, 512);
});
for (const [opcode, first, frames] of [[0x40000034, 5, [5, 6, 7]], [0x40000035, 2, [2, 1, 0]]]) {
  await test(`raw-frame cache sequence ${opcode.toString(16)} reads actual cached flags and releases each frame`, () => {
    const sample = frameCacheSample();
    sample.operations = [{ op: "queueScript", words: [opcode, first, 0x40000063] }, { op: "rawFrameCacheResources" }];
    const result = probeTugExecution(sample);
    equal(result.rawFrameCache.events.filter(row => row.name === "acquire").map(row => row.frame), frames);
    equal(result.rawFrameCache.events.filter(row => row.name === "release").map(row => row.frame), frames);
    equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
  });
}
await test("raw-frame cache missing or released observations fail explicitly and preserve input", () => {
  for (const operation of [{ op: "acquireRawFrame", frame: 99 }, { op: "releaseRawFrame", frame: 0 }]) {
    const sample = frameCacheSample();
    sample.operations = [operation];
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), operation.op === "acquireRawFrame" ? "0x24" : "unheld");
    equal(JSON.stringify(sample), before);
  }
  const sample = frameCacheSample();
  sample.operations = [{ op: "unloadScripts" }, { op: "acquireRawFrame", frame: 16 }];
  rejectsFood(() => probeTugExecution(sample), "0x24");
});
await test("raw-frame cache lazy geometry heading load acquires and releases through the shared registry", () => {
  const sample = frameCacheSample();
  sample.operations = [{ op: "queueScript", words: [0x40000003, 8, 0x40000063] },
    { op: "frameStep" }, { op: "rawFrameCacheResources" }];
  const result = probeTugExecution(sample);
  equal(result.rawFrameCache.events.filter(row => row.name === "acquire").map(row => row.frame), [8]);
  equal(result.rawFrameCache.events.filter(row => row.name === "release").map(row => row.frame), [8]);
  equal(result.resourceLifecycle.nodes.base.field144, Object.values(sample.runtimeInputs.rawFrameCache.modifications.base[0].headings));
  equal(result.playback.evaluations.at(-1).result.outstandingLocks, 0);
});
await test("raw-frame cache validates cold data instead of falling back to spatial observations", () => {
  for (const [change, code] of [
    [sample => { sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"].header.field4 = 14; }, 10],
    [sample => { sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"].header.field0 = 513; }, 9],
    [sample => { delete sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"]; }, null],
  ]) {
    const sample = frameCacheSample(); change(sample);
    sample.operations = [{ op: "acquireRawFrame", frame: 8 }];
    const before = JSON.stringify(sample);
    let thrown = false;
    try { probeTugExecution(sample); } catch (cause) {
      thrown = true;
      if (code !== null) equal(cause.nativeCode, code);
      else assert(cause.message.includes("raw-frame file load observation"), "Expected missing-load observation error");
    }
    assert(thrown, "Invalid cold cache input must not succeed");
    equal(JSON.stringify(sample), before);
  }
});
await test("raw-frame cache is default-off and requires resource lifecycle", () => {
  equal(probeTugExecution(resourceSample()).rawFrameCache, null);
  const sample = frameCacheSample();
  sample.useNativeRawFrameCache = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeRawFrameCache must be a boolean");
  sample.useNativeRawFrameCache = true; sample.useNativeResourceLifecycle = false;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeResourceLifecycle");
});
for (const code of [6, 14]) await test(`raw-frame cache publishes load error ${code} before native remapping`, () => {
  const sample = frameCacheSample();
  sample.runtimeInputs.rawFrameCache.loads["Frames\\base\\0.bdt"] = { error: code };
  sample.operations = [{ op: "acquireRawFrame", frame: 8 }];
  const before = JSON.stringify(sample);
  let caught;
  try { probeTugExecution(sample); } catch (cause) { caught = cause; }
  equal(caught?.nativeCode, 7);
  equal(JSON.stringify(sample), before);
});
const actionCells = record => ["field0", "field4", "field8", "fieldc", "field10",
  "field14", "field16", "field18", "field1a", "field1c"].map(key => record[key]);
const releasedDownloadResources = {
  liveStorageBuffers: 5, freedStorageBuffers: 1, deletedNodes: ["downloaded"],
  liveDataMemories: [], liveCachedFrames: [], liveDataAllocations: 2, outstandingMemoryLocks: 0,
};
for (const kind of ["pickup", "swat"]) await test(`resource ${kind} combines delayed unload, restored actions and live frame-ring cleanup`, () => {
  const sample = resourceSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Resource preset must fit the actual UI budget");
  equal(JSON.stringify(sample), before);
  const actor = result.gazeDialog.sprites.actor, lifecycle = result.resourceLifecycle;
  equal(lifecycle.evaluations.filter(row => row.name === "completeActionResidency")
    .map(row => [row.action, row.flag3388, row.unloaded]),
  [[0, 1, false], [1, 0, false], [0, 1, false], [1, 0, false], [0, 1, false], [2, 1, true]]);
  equal([actor.actorFields.flag3389, actor.actorFields.field338c, actor.actorFields.field3394,
    actor.actorFields.field33a4, actor.actorFields.field33a8, actor.actorFields.field3080.field17c], [0, 0, 0, 6, 8, 0]);
  equal(actor.stackReset.normalActions.slice(0, 6).map(actionCells),
    sample.sprites.actor.stackReset.baseActions.map(actionCells));
  equal(actor.stackReset.normalActions.slice(6), [{}, {}]);
  equal([actor.actorFields.field33d8, actor.actorFields.field33e4, actor.actorFields.field33b0], [0, 0, 0]);
  equal(actor.stackReset.downloadActionIndices, [41, 42]);
  equal(actor.stackReset.downloadOffsets, [51, 52]);
  equal(lifecycle.storageLifetimes, [{ name: "allocate", base: 0x33a0, capacity: 8, byteSize: 256 },
    { name: "free", count: 4 }]);
  equal(lifecycle.dataLifetimes.map(row => row.name), ["lock", "cachedFrameDelete", "cachedFrameDelete",
    "unlock", "memoryDelete", "memoryDelete", "allocationFree", "allocationFree", "nodeFree"]);
  equal(lifecycle.memories["download-cache"].header.field496, [0, 0]);
  const { root, base, downloaded } = lifecycle.nodes;
  equal([root.field4, root.field8, base.field4, base.field8], ["base", "base", "root", "root"]);
  equal([downloaded.field4, downloaded.field8, downloaded.field164, downloaded.field10,
    downloaded.field144, downloaded.field138, downloaded.field0], ["downloaded", "downloaded", 0, 0, 0, 0, 0x5a76ac]);
  equal(result.playback.evaluations.slice(-3).map(row => row.result), ["base", null, releasedDownloadResources]);
  const baseline = probeTugExecution(nativeSoundSample(kind));
  equal(result.playback.evaluations.filter(row => row.operation.op === "frameStep")
    .map(row => [row.result, row.actorFields.field31b8]),
  baseline.playback.evaluations.filter(row => row.operation.op === "frameStep")
    .map(row => [row.result, row.actorFields.field31b8]));
  equal(result.soundPlayback.handles, baseline.soundPlayback.handles);
  equal(result.spatialPlayback.evaluations.filter(row => row.name === "rawOffset"),
    baseline.spatialPlayback.evaluations.filter(row => row.name === "rawOffset"));
});
for (const [reference, current, expected] of [
  [16, 18, [0, 0]], [8, 18, [8, 8]], [16, 8, [0, 8]], [8, 9, [8, 9]],
]) await test(`resource unload repairs frame pair ${reference}/${current} against the unlinked live ring`, () => {
  const sample = resourceSample();
  sample.sprites.actor.execution.field3084 = reference;
  sample.sprites.actor.execution.field31b8 = current;
  sample.operations = [{ op: "unloadScripts" }, { op: "resourceLifetimes" }];
  const result = probeTugExecution(sample);
  equal([result.actorFields.field3084, result.actorFields.field31b8], expected);
  equal(result.playback.evaluations.at(-1).result, releasedDownloadResources);
});
await test("resource original-action restoration feeds the existing stored-action loader", () => {
  const sample = resourceSample();
  sample.sprites.actor.stackReset.normalActions[0].field4 = 0;
  sample.operations = [{ op: "unloadScripts" }, { op: "pushStoredAction", action: 0, baseFrame: -1, flag: 0 }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.at(-1).result, 1);
  equal(actionCells(result.gazeDialog.sprites.actor.stackReset.normalActions[0]),
    actionCells(sample.sprites.actor.stackReset.baseActions[0]));
});
await test("resource repeated explicit unload retains restored storage without double destruction", () => {
  const sample = resourceSample();
  sample.operations = [{ op: "unloadScripts" }, { op: "unloadScripts" }, { op: "resourceLifetimes" }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.at(-1).result, releasedDownloadResources);
  equal(result.resourceLifecycle.dataLifetimes.filter(row => row.name === "nodeFree").length, 1);
  equal(result.resourceLifecycle.storageLifetimes.filter(row => row.name === "allocate").length, 1);
});
await test("resource lookups distinguish a real downloaded frame from absence after destruction", () => {
  const sample = resourceSample();
  sample.operations = [{ op: "resolveFrameData", frame: 16, required: true }, { op: "unloadScripts" },
    { op: "resolveFrameData", frame: 16, required: false }];
  const result = probeTugExecution(sample);
  equal([result.playback.evaluations[0].result, result.playback.evaluations[2].result], ["downloaded", null]);
  sample.operations.at(-1).required = true;
  const before = JSON.stringify(sample);
  rejectsFood(() => probeTugExecution(sample), "XApex error 0x24");
  equal(JSON.stringify(sample), before);
});
await test("resource malformed observations and allocation overflow fail explicitly without touching input", () => {
  for (const [change, message] of [
    [sample => { delete sample.runtimeInputs.resourceLifecycle.memories["download-cache"].header; }, "frame-data lock result"],
    [sample => { sample.sprites.actor.execution.field33bc = 70000; }, "allocation budget"],
    [sample => { sample.sprites.actor.stackReset.baseActions.pop(); }, "Native script storage"],
    [sample => { sample.runtimeInputs.resourceLifecycle.nodes.downloaded.field4 = "missing"; }, "live frame-data node key"],
  ]) {
    const sample = resourceSample(); change(sample);
    sample.operations = [{ op: "unloadScripts" }];
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
});
await test("resource lifecycle is default-off and requires primary actions", () => {
  equal(probeTugExecution(nativeSoundSample()).resourceLifecycle, null);
  const sample = resourceSample();
  sample.useNativeResourceLifecycle = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeResourceLifecycle must be a boolean");
  sample.useNativeResourceLifecycle = true;
  sample.useNativePrimaryActions = false;
  rejectsFood(() => probeTugExecution(sample), "requires useNativePrimaryActions");
});
await test("resource lifetime inspection rejects malformed counters instead of returning NaN or string totals", () => {
  for (const locks of [undefined, "0", -1, NaN]) {
    const sample = resourceSample();
    sample.runtimeInputs.resourceLifecycle.memories["download-cache"].locks = locks;
    sample.operations = [{ op: "resourceLifetimes" }];
    rejectsFood(() => probeTugExecution(sample), "nonnegative memory lock count");
  }
  const sample = resourceSample();
  sample.runtimeInputs.resourceLifecycle.nodes.downloaded = null;
  sample.operations = [{ op: "resourceLifetimes" }];
  rejectsFood(() => probeTugExecution(sample), "frame-data records");
});
const noSoundLocks = { listLocks: 0, fileLocks: 0, cacheDepth: 0 };
for (const kind of ["pickup", "swat"]) await test(`native sound ${kind} integrates stack effects, cold loading and subsequent cache hits`, () => {
  const sample = nativeSoundSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Sound preset must fit the actual UI budget");
  equal(JSON.stringify(sample), before);
  equal(result.soundPlayback.handles, [[0, 87, 1, 0, 107], [1, 88, 1, 0, 108], [1, 88, 1, 0, 108]]);
  equal(result.soundPlayback.diagnostics, []);
  equal(result.randomSamples, [0, 0, 32767, 10000, 20000, 1234, 0, 0]);
  equal(result.playback.evaluations.at(-1).result, noSoundLocks);
  const events = result.soundPlayback.evaluations;
  equal(events.filter(row => ["bufferPlay", "fileLoad", "coldPlay"].includes(row.name)).map(row => row.name),
    ["bufferPlay", "fileLoad", "coldPlay", "bufferPlay"]);
  equal(events.filter(row => row.name === "cachePlay").map(row => [row.filename, row.fx]),
    ["Sounds\\7.wav", "Sounds\\8.wav", "Sounds\\8.wav"].map(name =>
      [name, { field0: -2500, field4: 10000, field8: -150, flagc: 1 }]));
  equal(events.filter(row => row.name === "fileLoad").map(row => [row.mode, row.flags, row.option]), [["rb", 4, false]]);
  equal(result.soundPlayback.cache.slots.map(slot => [slot.field134, slot.flag150]), [[1, 0], [0, 0]]);
  equal(result.soundPlayback.nameBuffer.value, "Sounds\\8.wav");
  equal(result.layeredPlayback.soundRequests.map(row => [row.soundId, row.projected, row.handle]),
    [[7, true, [0, 87, 1, 0, 107]]]);
  assert(result.requests.some(row => row.name === "queueStackSound" && row.nativeNoop));
  equal(result.playback.evaluations.findLast(row => row.operation.op === "spatialResources").result,
    { liveReferences: [], liveCandidateArrays: 0, liveRawFrames: [] });
});
for (const error of [6, 14, 17]) await test(`native sound load error ${error} records its native catch rather than invented playback`, () => {
  const sample = nativeSoundSample();
  sample.runtimeInputs.soundPlayback.loads["Sounds\\8.wav"] = { error };
  sample.operations = [{ op: "soundPlay", id: 8, owner: 0 }, { op: "soundResources" }];
  const result = probeTugExecution(sample);
  equal(result.soundPlayback.handles, [[0, 0, 0, 0, 0]]);
  equal(result.soundPlayback.diagnostics.map(row => [row.code, row.detail.error]),
    [[error === 17 ? "unknown-sound-file-error" : "sound-file-not-found", error]]);
  assert(!result.soundPlayback.evaluations.some(row => row.name === "coldPlay"));
  equal(result.playback.evaluations.at(-1).result, noSoundLocks);
});
await test("native sound cached HRESULT failure reports before the fallback load failure", () => {
  const sample = nativeSoundSample();
  sample.runtimeInputs.soundPlayback.bufferResults["buffer-7"] = -2147467259;
  sample.runtimeInputs.soundPlayback.loads["Sounds\\7.wav"] = { error: 6 };
  sample.operations = [{ op: "soundPlay", id: 7, owner: 0 }, { op: "soundResources" }];
  const result = probeTugExecution(sample);
  equal(result.soundPlayback.diagnostics.map(row => row.source), ["cache", "playback"]);
  equal(result.soundPlayback.diagnostics[0].hresult, -2147467259);
  equal(result.soundPlayback.handles, [[0, 0, 0, 0, 0]]);
  equal(result.playback.evaluations.at(-1).result, noSoundLocks);
});
await test("native sound genuine name exceptions use the caller's native catch", () => {
  const sample = nativeSoundSample();
  sample.operations = [{ op: "soundPlay", id: 99, owner: 0 }, { op: "soundResources" }];
  const result = probeTugExecution(sample);
  equal(result.soundPlayback.handles, [[0, 0, 0, 0, 0]]);
  equal(result.soundPlayback.diagnostics[0].code, "sound-name-error");
  assert(result.soundPlayback.diagnostics[0].detail.message.includes("Bad sound number"));
  equal(result.playback.evaluations.at(-1).result, noSoundLocks);
});
await test("native sound disabled gates leave caches and file memory untouched", () => {
  for (const disable of [
    sample => { sample.sprites.actor.execution.flag18 = 0; },
    sample => { sample.runtimeInputs.soundPlayback.shlGlobals.flag3ec = 0; },
  ]) {
    const sample = nativeSoundSample(); disable(sample);
    sample.operations = [{ op: "soundPlay", id: 999, owner: 0 }, { op: "soundResources" }];
    const result = probeTugExecution(sample);
    equal(result.soundPlayback.handles, [[0, 0, 0, 0, 0]]);
    equal(result.soundPlayback.diagnostics, []);
    equal(result.soundPlayback.evaluations.map(row => row.name), ["play"]);
    equal(result.playback.evaluations.at(-1).result, noSoundLocks);
  }
});
await test("native sound handle validation invalidates only the live handle's low validity byte", () => {
  const sample = nativeSoundSample();
  sample.operations = [{ op: "soundHandleValid", handle: [0, 999, 0x123401, 0, 107] }];
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result, 0);
  equal(result.playback.evaluations[0].operation.handle, [0, 999, 0x123400, 0, 107]);
  equal(result.soundPlayback.cache.slots[0].handle, [0, 87, 1, 0, 107]);
  equal(JSON.stringify(sample), before);
});
await test("native sound observation faults propagate without mutating input or masquerading as native catches", () => {
  for (const [change, message] of [
    [sample => { delete sample.runtimeInputs.soundPlayback.loads["Sounds\\8.wav"]; }, "sound-file load result"],
    [sample => { delete sample.runtimeInputs.soundPlayback.coldPlays["Sounds\\8.wav"]; }, "cold backend handle"],
    [sample => { sample.sprites.actor.execution.field20.lines.pop(); }, "reached sound-list line"],
  ]) {
    const sample = nativeSoundSample(); change(sample);
    sample.operations = [{ op: "soundPlay", id: 8, owner: 0 }];
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
});
await test("native sound is independent of spatial mode but requires layered playback and remains default-off", () => {
  equal(probeTugExecution(spatialSample()).soundPlayback, null);
  const sample = nativeSoundSample();
  sample.useNativeSpatialPlayback = false;
  sample.operations = [{ op: "soundPlay", id: 7, owner: 0 }];
  equal(probeTugExecution(sample).soundPlayback.handles, [[0, 87, 1, 0, 107]]);
  sample.useNativeSoundPlayback = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeSoundPlayback must be a boolean");
  sample.useNativeSoundPlayback = true;
  sample.useNativeLayeredPlayback = false;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeLayeredPlayback");
});
const noSpatialResources = { liveReferences: [], liveCandidateArrays: 0, liveRawFrames: [] };
for (const kind of ["pickup", "swat"]) await test(`spatial ${kind} preset computes offsets, swings and yields with balanced resources`, () => {
  const sample = spatialSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Spatial preset must fit the actual UI budget");
  equal(JSON.stringify(sample), before);
  assert(sample.operations.filter(row => row.op === "queueScript").every(row => row.words.length <= 31));
  const evaluations = result.playback.evaluations, steps = evaluations.filter(row => row.operation.op === "frameStep").slice(-6);
  equal(steps.map(row => row.result), [0, 0, 0, 0, 0, 1]);
  equal(steps.map(row => [row.actorFields.field31b8, row.actorFields.field3244, row.actorFields.field3248]),
    [[9, 12, 25], [13, 12, 25], [14, 11, 35], [8, 9, 60], [7, 9, 60], [8, 9, 60]]);
  equal(steps.map(row => row.actorFields.field3364), ["toy", "toy", null, null, null, null]);
  equal([steps[0].fudgers["0x298"].field10, steps[0].fudgers["0x350"].field10,
    steps[0].fudgers["0x298"].fielda8], [-30, -20, 16]);
  equal(steps.slice(0, 3).map(row => [row.actorFields.field324c, row.actorFields.field3250, row.actorFields.field3254]),
    [[0, 0, 0], [-3, -2, 1], [0, 0, 0]]);
  equal(evaluations.filter(row => row.operation.op === "spriteSelector").map(row => row.result),
    ["cursor", "case", "partner", "toy", "partner", null]);
  equal(result.spatialPlayback.evaluations.filter(row => row.name === "rawOffset")
    .map(row => [row.from, row.to, row.result]),
  [[12, 13, { x: -3, y: -2, z: 1 }], [7, 8, { x: -9, y: -2, z: 11 }], [9, 10, { x: -3, y: -2, z: 1 }]]);
  equal(evaluations.at(-1).result, noSpatialResources);
  const references = result.spatialPlayback.referenceLifetimes;
  equal(references.filter(row => row.name === "allocate").map(row => row.id).sort(),
    references.filter(row => row.name === "release").map(row => row.id).sort());
  const releases = result.spatialPlayback.rawFrameLifetimes.filter(row => row.name === "release");
  equal(releases.map(row => [row.frame, row.root, row.count]),
    [[12, false, 0], [13, false, 0], [7, true, 0], [8, false, 0], [9, false, 0], [10, false, 0]]);
  for (const [id, node] of Object.entries(result.gazeDialog.sprites.actor.scriptReferences.nodes)) {
    assert(!id.startsWith("@selector:"));
    equal([node.field4, node.field8], [id, id]);
  }
  equal([result.actorFields.field335c, result.actorFields.field3360], ["swing", "swing"]);
});
for (const [preferred, busy, entries, available, expected] of [
  ["busyPet", 1, ["busyPet", "partner"], true, "busyPet"],
  ["toy", 1, ["busyPet", "partner"], true, "partner"],
  [null, 1, ["busyPet"], true, null],
  [null, 0, [], true, null],
  [null, 0, [], false, null],
]) await test(`spatial peer selection ${JSON.stringify([preferred, busy, entries, available])} releases native references`, () => {
  const sample = spatialSample();
  sample.sprites.actor.execution.field3cdc = preferred;
  sample.runtimeInputs.spatialPlayback.busyPredicates.busyPet = busy;
  sample.runtimeInputs.spatialPlayback.candidates.actor = { entries, available };
  sample.operations = [{ op: "spriteSelector", receiver: "actor", token: 3 }, { op: "spatialResources" }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result, expected);
  equal(result.playback.evaluations[1].result, noSpatialResources);
});
await test("spatial same-frame acquisition retains both leases and releases the root twice", () => {
  const sample = spatialSample();
  sample.operations = [{ op: "rawFrameOffset", from: 7, to: 7, ball: 0 }, { op: "spatialResources" }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result, { x: 0, y: 0, z: 0 });
  equal(result.playback.evaluations[1].result, noSpatialResources);
  equal(result.spatialPlayback.rawFrameLifetimes.map(row => [row.name, row.count]),
    [["acquire", 1], ["acquire", 2], ["release", 1], ["release", 0]]);
});
await test("spatial swing follows the selected target hold point instead of legacy canned inputs", () => {
  const sample = spatialSample();
  sample.runtimeInputs.frameLifecycle.holdPoints.toy = { x: 18, y: -22 };
  sample.runtimeInputs.frameLifecycle.swing = { x: 900, y: 900 };
  const result = probeTugExecution(sample), steps = result.playback.evaluations.filter(row => row.operation.op === "frameStep");
  equal([steps.at(-6).fudgers["0x298"].field10, steps.at(-6).fudgers["0x350"].field10], [-18, 11]);
});
await test("spatial inputs fail explicitly without mutating the caller", () => {
  for (const [change, message] of [
    [sample => { delete sample.runtimeInputs.spatialPlayback.rawFrames[13]; }, "XApex error 0x24"],
    [sample => { delete sample.runtimeInputs.spatialPlayback.candidates.actor; }, "ordered candidate observations"],
    [sample => { sample.runtimeInputs.spatialPlayback.busyPredicates.busyPet = 256; }, "native boolean byte"],
    [sample => { delete sample.runtimeInputs.gazeDialog.referenceHeads.case; }, "list head node/key"],
    [sample => { delete sample.runtimeInputs.frameLifecycle.holdPoints.toy; }, "swing target's hold point"],
  ]) {
    const sample = spatialSample(); change(sample);
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
});
await test("spatial playback stays default-off and requires gaze/dialog", () => {
  equal(probeTugExecution(gazeSample()).spatialPlayback, null);
  for (const [change, message] of [
    [sample => { sample.useNativeSpatialPlayback = "true"; }, "useNativeSpatialPlayback must be a boolean"],
    [sample => { sample.useNativeGazeDialog = false; }, "requires useNativeGazeDialog"],
  ]) {
    const sample = spatialSample(); change(sample);
    rejectsFood(() => probeTugExecution(sample), message);
  }
});
for (const kind of ["pickup", "swat"]) await test(`gaze/dialog ${kind} preset follows targets and hands off real peer queues`, () => {
  const sample = gazeSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
  assert(before.length < 65536, "Gaze/dialog preset must fit the actual UI budget");
  assert(sample.operations.filter(row => row.op === "queueScript").every(row => row.words.length <= 31));
  assert(result.gazeDialog.evaluations.some(row => row.name === "command" && row.opcode === 0x4000001e),
    "The varargs boundary must not drop the forward-head command");
  equal(JSON.stringify(sample), before);
  const steps = result.playback.evaluations.filter(row => row.operation.op === "frameStep");
  equal(steps.map(row => row.result), [0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 2, 2, 0, 1, 1, 1]);
  equal(steps.map(row => row.actorFields.field31b8), [12, 12, 8, 8, 8, 8, 14, 14, 14, 8, 9, 10, 11, 12, 12, 12, 12]);
  equal(steps.slice(-3).map(row => [row.actorFields.field3244, row.actorFields.field3248]), [[13, 33], [14, 66], [-1, 0]]);
  equal(result.randomSamples, [0, 0, 32767, 10000, 20000, 1234]);
  const peer = result.gazeDialog.sprites.partner;
  equal([peer.actorFields.field1d8, peer.actorFields.field2df0, peer.actorFields.field2d64,
    peer.stackReset.activeStack, peer.stackReset.stacks.main.field98], [2, 5, 1, "next", 2]);
  equal(peer.stackReset.capturedValues.slice(0, 6), [4, 5, 6, 7, 8, 9]);
  equal(peer.stackReset.stacks.next.words.slice(0, peer.stackReset.stacks.next.field90), [0x40000001, 0x40000013]);
  equal(result.primaryActions.lastScriptIndices.partner, [-1, 1, -1, -1]);
  equal(result.gazeDialog.evaluations.filter(row => row.name === "stopWaitingForOtherPet")
    .map(row => [row.sender, row.receiver, row.actorFields.field1d8, row.actorFields.field2df0]),
  [["actor", "partner", 2, 5], ["partner", "actor", 1, 2]]);
  assert(result.requests.filter(row => row.name === "notifyStackPlaybackOtherPet").every(row => row.projected));
  assert(JSON.stringify(result).length > 0, "Raw links must remain serializable");
});
await test("gaze/dialog shared head/body reference list attaches and returns to self links", () => {
  const sample = gazeSample();
  sample.operations.splice(sample.operations.findIndex(row => row.op === "stopWaitingForOtherPet"));
  sample.operations.splice(-2);
  const attached = probeTugExecution(sample).gazeDialog.sprites.actor;
  equal(attached.scriptReferences.nodes["partner-refs"], { field4: "body", field8: "head" });
  equal([attached.actorFields.field337c, attached.actorFields.field3380,
    attached.actorFields.field336c, attached.actorFields.field3370], ["partner-refs", "body", "head", "partner-refs"]);
  equal([attached.actorFields.field3374, attached.actorFields.field3384], ["partner", "partner"]);
  const detached = probeTugExecution(gazeSample()).gazeDialog.sprites.actor;
  equal(detached.scriptReferences.nodes["partner-refs"], { field4: "partner-refs", field8: "partner-refs" });
  equal([detached.actorFields.field337c, detached.actorFields.field3380,
    detached.actorFields.field336c, detached.actorFields.field3370], ["head", "head", "body", "body"]);
});
await test("gaze/dialog same-frame alignment corrects user gaze before target following", () => {
  const result = probeTugExecution(gazeSample());
  const steps = result.playback.evaluations.filter(row => row.operation.op === "frameStep").slice(9);
  equal([steps[1].actorFields.field31f8, steps[1].fudgers["0x408"].field10], [-126, 126]);
  equal(steps.slice(2, 4).map(row => [row.actorFields.field3374, row.actorFields.field3384]), [
    ["partner", "partner"], ["partner", "partner"],
  ]);
  assert(result.gazeDialog.evaluations.some(row => row.name === "setTargetLocation"));
  assert(result.gazeDialog.evaluations.some(row => row.name === "makeFocusRectBall"));
});
await test("gaze/dialog canonical captures feed the frame pass even with a stale legacy array", () => {
  const sample = gazeSample();
  sample.sprites.actor.execution.field2df8 = [900, 901, 902];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.filter(row => row.operation.op === "frameStep")
    .slice(-3).map(row => row.actorFields.field3244), [13, 14, -1]);
  equal(result.actorFields.field2df8, [900, 901, 902]);
});
await test("gaze/dialog actionDone notifies a waiting peer through the native helper", () => {
  const sample = gazeSample();
  sample.sprites.partner.execution.field1d8 = 2;
  sample.operations.splice(sample.operations.findIndex(row => row.op === "queueScript"));
  const result = probeTugExecution(sample);
  equal([result.gazeDialog.sprites.partner.actorFields.field1d8,
    result.gazeDialog.sprites.partner.stackReset.activeStack], [1, "next"]);
  equal(result.gazeDialog.evaluations.filter(row => row.name === "stopWaitingForOtherPet").length, 1);
});
await test("gaze/dialog ready-loop block performs real handoff before skipping the loop", () => {
  const sample = gazeSample();
  Object.assign(sample.sprites.actor.stackReset.stacks.main, {
    words: [0x40000058, 7, 0x40000011, 8, ...Array(252).fill(0)], field90: 4, field98: 0,
  });
  sample.operations = [{ op: "scriptStep", context: {} }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result, { kind: "frame", frame: 8, continuation: 0x484a86 });
  equal([result.gazeDialog.sprites.partner.actorFields.field1d8,
    result.gazeDialog.sprites.partner.actorFields.field2df0], [2, 5]);
});
await test("gaze/dialog rejects missing observations and exhausted shared RNG without modifying input", () => {
  for (const [change, message] of [
    [sample => { delete sample.runtimeInputs.gazeDialog.referenceHeads.partner; }, "list head node/key"],
    [sample => { delete sample.runtimeInputs.gazeDialog.spriteSelectors.actor[3]; }, "sprite selector 3 for actor"],
    [sample => { sample.randomSequence.pop(); }, "randomSequence exhausted"],
  ]) {
    const sample = gazeSample(); change(sample);
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
});
await test("gaze/dialog null dialog peer is an explicit error, not a successful no-op", () => {
  const sample = gazeSample();
  Object.assign(sample.sprites.actor.stackReset.stacks.main, {
    words: [0x4000000e, 99, 7, ...Array(253).fill(0)], field90: 3, field98: 0,
  });
  sample.operations = [{ op: "scriptStep", context: {} }];
  sample.runtimeInputs.gazeDialog.spriteSelectors.actor[3] = null;
  rejectsFood(() => probeTugExecution(sample), "non-null dialog peer");
});
await test("gaze/dialog mode stays default-off and requires the complete primary-action chain", () => {
  equal(probeTugExecution(primarySample()).gazeDialog, null);
  for (const [change, message] of [
    [sample => { sample.useNativeGazeDialog = "true"; }, "useNativeGazeDialog must be a boolean"],
    [sample => { sample.useNativePrimaryActions = false; }, "requires useNativePrimaryActions"],
    [sample => { sample.useNativeGazeDialog = false; }, "unsupported reached opcode 0x4000003c"],
  ]) {
    const sample = gazeSample(); change(sample);
    rejectsFood(() => probeTugExecution(sample), message);
  }
});
await test("primary action presets compose stored variants, nested recall, layers and native transitions", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = primarySample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
    assert(before.length < 65536, "Primary preset must fit the UI budget");
    equal(JSON.stringify(sample), before);
    const steps = result.playback.evaluations.filter(row => row.operation.op === "frameStep");
    equal(steps.map(row => row.result), [0, 0, 1, 1, 1, 1, 0, 1, 1]);
    equal(steps.map(row => row.actorFields.field31b8), [12, 12, 8, 8, 8, 8, 14, 14, 14]);
    equal(steps.map(row => row.actorFields.field2d64), [1, 1, 0, 0, 0, 0, 0, 0, 0]);
    equal(steps.map(row => row.actorFields.field3280), [11, 12, 12, 9, 10, -1, -1, -1, -1]);
    equal(result.primaryActions.evaluations.filter(row => row.name === "pushStoredAction").map(row => row.args),
      [[0, 0, false], [0, 1, false], [1, -1, 0], [1, 1, 0], [2, -1, 0]]);
    equal(result.primaryActions.lastScriptIndices.actor, [-1, 1, -1, -1]);
    equal([result.actorFields.field2dc0, result.actorFields.field302c], [4, 1]);
    equal(result.primaryActions.diagnostics, []);
    equal(result.randomSamples, [0]);
    equal(result.frameLifecycle.drawRect, { left: 165, top: -10, right: 205, bottom: 50 });
  }
});
await test("primary stored scripts append native action boundaries and preserve the original source words", () => {
  const sample = primarySample();
  sample.operations = [{ op: "pushStoredAction", action: 1, baseFrame: 1, flag: false }];
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  const main = result.stackMachinery.stackReset.stacks.main;
  equal(main.words.slice(0, main.field90), [0x40000001, 0x40000002, 1, 11, 12, 0x40000003, 0x40000001]);
  equal(result.playback.evaluations[0].result, 1);
  equal(result.actorFields.field2dc0, 0);
  equal(JSON.stringify(sample), before);
});
await test("primary transition builder returns explicit five-word output without guessing missing edges", () => {
  const sample = primarySample();
  sample.operations = [{ op: "buildTransition", from: 0, to: 1, output: [-1, -1, -1, -1, -1] },
    { op: "buildTransition", from: 1, to: 0, output: [-1, -1, -1, -1, -1] }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.map(row => row.result),
    [{ success: true, output: [2, -1, -1, -1, -1] }, { success: true, output: [3, -1, -1, -1, -1] }]);
  sample.sprites.actor.stackReset.neutralGraph.normalWords.fill(0);
  equal(probeTugExecution(sample).playback.evaluations.map(row => row.result.success), [false, false]);
  equal(sample.operations[0].output, [-1, -1, -1, -1, -1]);
});
await test("primary transition suppression and stored-action exit share the same native byte", () => {
  const sample = primarySample();
  sample.operations = [{ op: "suppressAutoTransition" }, { op: "transitionToState", state: 1 },
    { op: "pushStoredAction", action: 2, baseFrame: 0, flag: false }];
  const result = probeTugExecution(sample), rows = result.playback.evaluations;
  equal(rows[0].actorFields.flag3015, 1);
  equal(rows[1].result, false);
  equal(rows[1].stackReset.stacks.main.field90, 1);
  equal([result.actorFields.flag3015, result.actorFields.field3028], [0, 1]);
  assert(!Object.hasOwn(result.actorFields, "field3015"), "Suppression must remain a byte projection");
});
await test("primary unset recall records a native diagnostic and uses the native selector continuation", () => {
  const sample = primarySample(), main = sample.sprites.actor.stackReset.stacks.main;
  Object.assign(main, { words: [0x40000028, 1, 1, 7, ...Array(252).fill(0)], field90: 4, field98: 0 });
  sample.operations = [{ op: "scriptStep" }];
  const result = probeTugExecution(sample);
  equal(result.primaryActions.diagnostics, [{ code: "recall-unset", detail: { action: 1, index: -1 } }]);
  equal(result.playback.evaluations[0].result.frame, 11);
  equal(result.actorFields.field2dc0, 1);
  assert(result.requests.some(row => row.name === "primaryActionDiagnostic"), "Diagnostic must be visible in the request trace");
});
await test("primary store mirrors the selected index into the real peer projection without changing input", () => {
  const sample = primarySample(), main = sample.sprites.actor.stackReset.stacks.main;
  Object.assign(main, { words: [0x40000029, 1, 1, 7, ...Array(252).fill(0)], field90: 4, field98: 0 });
  sample.runtimeInputs.stackPlayback.otherPet = "cursor";
  Object.assign(sample.sprites.cursor, { execution: { field339c: 4 },
    stackReset: { lastScriptIndices: [-1, -1, -1, -1] } });
  sample.operations = [{ op: "scriptStep" }];
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.primaryActions.lastScriptIndices, { actor: [-1, 1, -1, -1], cursor: [-1, 1, -1, -1] });
  equal(JSON.stringify(sample), before);
});
await test("primary resource command RAND composes with locomotion and reward on the same stream", () => {
  const sample = primarySample();
  sample.useNativeRewardLearning = true; sample.randomSequence = [0, 380, 8];
  const source = sample.runtimeInputs.actionScheduling.sourceWords[100];
  source.splice(1, 0, 0x40000021, 0x4000002f, 7, 9); source[0] += 4;
  sample.sprites.actor.stackReset.normalActions[2].field1c += 4;
  sample.sprites.actor.stackReset.normalActions[3].field1c += 4;
  const result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 380, 8]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.primaryActions.lastScriptIndices.actor[1], 1);
});
await test("primary action missing resource, allocation or prerequisite failures remain explicit and atomic to callers", () => {
  for (const [change, message] of [
    [sample => { sample.useNativePrimaryActions = "true"; }, "must be a boolean"],
    [sample => { sample.useNativeActionScheduling = false; }, "require useNativeActionScheduling"],
    [sample => { delete sample.runtimeInputs.actionScheduling.sourceWords[200]; }, "script words for source 200"],
    [sample => { sample.sprites.actor.stackReset.stackSlots[1] = null; }, "stack"],
    [sample => { delete sample.sprites.actor.stackReset.neutralGraph; }, "neutral graph"],
  ]) {
    const sample = primarySample(); change(sample); const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
  equal(probeTugExecution(schedulingSample()).primaryActions, null);
});
await test("primary absent own script source returns native minus one without reaching action metadata", () => {
  const sample = primarySample();
  sample.sprites.actor.execution.field33c4 = 0;
  sample.operations = [{ op: "pushStoredAction", action: 999, baseFrame: -1, flag: false }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result, -1);
  equal(result.actorFields.field2dc0, 0);
  equal(result.stackMachinery.stackReset.stacks.main.field90, 1);
});
await test("primary action histories and peer index readback are independent snapshots", () => {
  const sample = primarySample();
  sample.sprites.unused = null;
  const result = probeTugExecution(sample);
  const first = result.primaryActions.evaluations.find(row => row.name === "pushStoredAction");
  result.stackMachinery.stackReset.stacks.main.words[0] = 99;
  result.stackMachinery.stackReset.lastScriptIndices[1] = 99;
  equal(first.stackReset.stacks.main.words[0], 0x40000001);
  equal(first.stackReset.lastScriptIndices, [-1, -1, -1, -1]);
  equal(result.primaryActions.lastScriptIndices.actor, [-1, 1, -1, -1]);
  equal(sample.sprites.actor.stackReset.lastScriptIndices, [-1, -1, -1, -1]);
});
await test("scheduling presets compose nested primary blocks and actual secondary installs and restarts", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = schedulingSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
    assert(before.length < 65536, "Scheduling preset must fit the UI budget");
    equal(JSON.stringify(sample), before);
    equal(result.randomSamples, [0, 0, 0]);
    const steps = result.playback.evaluations.filter(row => row.operation.op === "frameStep");
    equal(steps.map(row => row.result), [0, 0, 0, 0, 0, 0, 1, 1, 1, 1]);
    equal(steps.map(row => row.actorFields.field2fc0), [3, 3, 2, 3, 3, 2, 0, 0, 0, 0]);
    equal(steps.map(row => [row.actorFields.field3280, row.actorFields.field3284]),
      [[6, 9], [7, 9], [7, 9], [6, -1], [7, -1], [7, -1], [6, -1], [7, -1], [-1, -1], [-1, -1]]);
    equal(result.actionScheduling.evaluations.filter(row => row.name === "pushLayeredAction").map(row => row.args),
      [[0, -1, 3, 0, 8], [1, -1, 2, 1, 9], [1, -1, 1, 1, -1],
        [0, -1, 2, 0, -1], [0, -1, 1, 0, -1]]);
    equal(result.frameLifecycle.drawRect, { left: 163, top: 58, right: 203, bottom: 118 });
  }
});
await test("scheduling callback dispatch preserves native receiver differences and one shared RNG stream", () => {
  const sample = schedulingSample();
  sample.operations = [{ op: "petScriptCallback", type: 0, parameter: 50 },
    { op: "baseScriptCallback", type: 1, parameter: 0 },
    { op: "petScriptCallback", type: 1, parameter: 0 },
    { op: "petScriptCallback", type: 2, parameter: 0 }];
  sample.randomSequence = [196, 4];
  sample.runtimeInputs.actionScheduling.canSoundAdult = 258;
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.map(row => row.result), [1, 1, 2, 1]);
  equal(result.randomSamples, [196, 4]);
});
await test("scheduling nested conditions and else paths resume the same primary cursor across yields", () => {
  for (const [global, expected] of [[0, [7, 7, 7, 7, 9]], [1, [8, 8, 9]]]) {
    const sample = schedulingSample();
    sample.runtimeInputs.actionScheduling.callbackGlobals.field30 = global;
    const words = [0x40000055, 2, 0x40000056, 2, 0, 0x40000055, 2, 7,
      0x40000011, 0x40000011, 0x40000059, 8, 0x40000011, 0x40000011, 9];
    Object.assign(sample.sprites.actor.stackReset.stacks.main, { words, field90: words.length, field98: 0 });
    sample.operations = expected.map(() => ({ op: "scriptStep" }));
    const result = probeTugExecution(sample);
    equal(result.playback.evaluations.map(row => row.result.frame), expected);
    equal(result.actorFields.field2fc0, 0);
    equal(result.randomSamples, []);
  }
});
await test("scheduling locomotion reward command sound pet callback and chance share ordered RNG", () => {
  const sample = schedulingSample();
  sample.useNativeRewardLearning = true;
  sample.randomSequence = [0, 380, 8, 0, 196, 0, 0];
  const words = sample.operations.find(row => row.op === "queueScript").words;
  words.splice(0, 1, 0x4000002f, 7, 9, 0x40000046, 7, 0x40000056, 0, 50, 0x40000011);
  const queueIndex = sample.operations.findIndex(row => row.op === "queueScript");
  sample.operations.splice(queueIndex, 1, { op: "queueScript", words: [...words.slice(0, 24), 0x40000063] },
    { op: "queueScript", words: words.slice(24) });
  const result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 380, 8, 0, 196, 0, 0]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.layeredPlayback.soundRequests[0].soundId, 7);
  equal(result.actionScheduling.evaluations.find(row => row.name === "petScriptCallback").result, 1);
});
await test("scheduling infinite blocks retain native 999 repeats but obey the bounded instruction budget", () => {
  const sample = schedulingSample();
  Object.assign(sample.sprites.actor.stackReset.stacks.main,
    { words: [0x40000055, 999, 0x40000011], field90: 3, field98: 0 });
  sample.operations = [{ op: "scriptStep" }];
  const before = JSON.stringify(sample);
  rejectsFood(() => probeTugExecution(sample), "4096");
  equal(JSON.stringify(sample), before);
});
await test("scheduling source variants install into existing queues and reset all native layer state", () => {
  const sample = schedulingSample();
  sample.operations = [{ op: "installLayer", action: 0, baseFrame: 1, repeats: 2, slot: 0, extra: 5 },
    { op: "layerRemaining", slot: 0 }, { op: "secondaryStep" }, { op: "resetLayer", slot: 0 },
    { op: "installLayer", action: 1, baseFrame: 0, repeats: 1, slot: 1, extra: 9 }, { op: "resetLayers" }];
  const result = probeTugExecution(sample), rows = result.playback.evaluations;
  equal(rows[0].stackReset.stacks.layer0.words.slice(0, 4), [0x4000003e, 5, 0, 8]);
  equal(rows[1].result, 1);
  equal(rows[2].actorFields.field3280, 8);
  equal([result.actorFields.field2d68, result.actorFields.field2d6c, result.actorFields.field2d90], [-1, -1, 0]);
  equal(result.stackMachinery.stackReset.stacks.layer1.field90, 0);
  equal(result.randomSamples, []);
});
await test("scheduling primary stack push/pop preserves allocated identity and backwards scans restore cursors", () => {
  const sample = schedulingSample(), data = sample.sprites.actor.stackReset;
  Object.assign(sample.sprites.actor.execution, { field3028: 0, field302c: 0 });
  data.stacks.extra = { words: [7, 8, 9], field90: 3, field98: 2, field84: -1, savedPositions: [] };
  data.stackSlots[1] = "extra";
  sample.operations = [{ op: "pushStack" }, { op: "queueScript", words: [7, 8, 9, 0x40000063] }, { op: "stackRemaining" },
    { op: "scriptStep" }, { op: "scriptStep" }, { op: "walkFramesBackwards", count: 1 }, { op: "popStack" }];
  const result = probeTugExecution(sample), rows = result.playback.evaluations;
  equal(rows[0].stackReset.activeStack, "extra");
  equal(rows[0].stackReset.stacks.extra.field90, 0);
  equal(rows[2].result, 3);
  equal(rows[5].result, 3);
  equal(rows[5].stackReset.stacks.extra.field98, 2);
  equal(result.stackMachinery.stackReset.activeStack, "main");
});
await test("scheduling callback conditions replace legacy observations and snapshots remain independent", () => {
  const sample = schedulingSample();
  delete sample.runtimeInputs.layeredPlayback.conditionResults;
  const result = probeTugExecution(sample);
  const first = result.actionScheduling.evaluations.find(row => row.name === "pushLayeredAction");
  result.stackMachinery.stackReset.stacks.layer0.words[0] = 99;
  equal(first.stackReset.stacks.layer0.words[0], 0x4000003e);
  equal(first.actorFields.field2d90, 3);
  equal(sample.sprites.actor.stackReset.stacks.layer0.words[0], 0);
});
await test("scheduling mode errors stay explicit and never mutate the input", () => {
  for (const [change, message] of [
    [sample => { sample.useNativeActionScheduling = "true"; }, "must be a boolean"],
    [sample => { sample.useNativeLayeredPlayback = false; }, "requires useNativeLayeredPlayback"],
    [sample => { delete sample.runtimeInputs.actionScheduling.sourceWords[100]; }, "script words for source 100"],
    [sample => { delete sample.runtimeInputs.actionScheduling.callbackGlobals; }, "globals.field30"],
    [sample => { sample.randomSequence = [0]; }, "randomSequence exhausted"],
  ]) {
    const sample = schedulingSample(); change(sample); const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message); equal(JSON.stringify(sample), before);
  }
  equal(probeTugExecution(layeredSample()).actionScheduling, null);
});
await test("layered presets combine original descriptors, primary controls and two independent queues", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = layeredSample(kind), before = JSON.stringify(sample);
    assert(before.length < 65536, "Layered preset exceeds actual input budget");
    assert(sample.operations.length <= 256, "Layered preset exceeds operation budget");
    const result = probeTugExecution(JSON.parse(before)), steps = result.playback.evaluations
      .filter(row => row.operation.op === "frameStep");
    equal(steps.map(row => row.result), [0, 1, 1, 1]);
    equal(steps.map(row => row.actorFields.field2f94), [1, 2, 3, 4]);
    equal(steps.map(row => [row.actorFields.field326c, row.actorFields.field3270,
      row.actorFields.field3280, row.actorFields.field3284]),
    [[3, 4, 6, 7], [3, 4, 7, 8], [-1, -1, -1, -1], [-1, -1, -1, -1]]);
    equal(steps.map(row => row.actorFields.field3294), [257, 257, 0, 0]);
    equal(steps.map(row => row.actorFields.field31f8), [44, 44, 44, 44]);
    equal(steps.map(row => [row.actorFields.field3068, row.actorFields.field306c]),
      [[32, 8], [0, 0], [0, 0], [0, 0]]);
    equal(result.frameLifecycle.drawRect, { left: 133, top: 118, right: 173, bottom: 178 });
    equal(JSON.stringify(sample), before);
    assert(JSON.stringify(result).length > 0, "Layered output must be JSON-safe");
  }
});
await test("layered controller sequence initializes native aim state and records only handled commands", () => {
  const result = probeTugExecution(layeredSample()), controller = result.stackMachinery.fudgers["0x1e0"];
  equal(result.layeredPlayback.evaluations.filter(row => row.name === "controllerCommand").map(row => row.opcode),
    [0x40000037, 0x4000003b, 0x4000003a, 0x4000005c, 0x40000031, 0x4000000f]);
  equal([controller.field10, controller.field20, controller.field8, controller.fieldc, controller.field34],
    [44, 44, 2, 2, 0]);
  equal([controller.field38, controller.field3c, controller.field48, controller.field4c,
    controller.field58, controller.field5c], [0, 0x3ff00000, 0, 0x40140000, 0, 0x3ff00000]);
});
await test("secondary sound decoding consumes shared selection RNG but only emits an external audio request", () => {
  const result = probeTugExecution(layeredSample());
  equal(result.randomSamples, [0, 0]);
  equal(result.layeredPlayback.soundGlobal, 0);
  equal(result.layeredPlayback.soundRequests,
    [{ name: "playStackSound", soundId: 7, fx: { field8: 0, fieldc: 0, field10: 0, flag14: 0 }, zero: 0 }]);
  const sound = result.requests.find(row => row.name === "playStackSound");
  assert(sound && !sound.projected, "Audio output must remain an external request");
});
await test("secondary conditional skip uses real descriptor arity and does not execute skipped control bits", () => {
  const sample = layeredSample();
  sample.operations = [{ op: "secondaryStep" }];
  sample.sprites.actor.execution.field306c = 0;
  const skipped = probeTugExecution(sample);
  equal(skipped.actorFields.field306c, 8);
  equal(skipped.actorFields.field2da8, 0);
  equal(skipped.stackMachinery.stackReset.stacks.layer1.field98, 9);
  sample.runtimeInputs.layeredPlayback.conditionResults["1,2"] = 1;
  const entered = probeTugExecution(sample);
  equal(entered.actorFields.field306c, 40);
  equal(entered.actorFields.field2da8, 1);
  equal(entered.actorFields.field3284, 7);
});
await test("secondary lookahead restores its cursor but consumes RAND again when yielding the frame", () => {
  const sample = layeredSample(), data = sample.sprites.actor.stackReset;
  sample.operations = [{ op: "secondaryStep" }];
  sample.randomSequence = [0, 8];
  sample.sprites.actor.execution.field2d54 = 1;
  Object.assign(data.stacks.layer0, { words: [0x4000003e, -1, -1, 0x4000002f, 10, 12], field90: 6 });
  const result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 8]);
  equal([result.actorFields.field326c, result.actorFields.field3280], [10, 12]);
  equal(result.stackMachinery.stackReset.stacks.layer0.field98, 6);
  equal(result.stackMachinery.stackReset.stacks.layer0.field84, -1);
});
await test("secondary layer-enable operands intentionally advance the primary stack", () => {
  const sample = layeredSample(), actor = sample.sprites.actor;
  sample.operations = [{ op: "secondaryStep" }];
  actor.execution.field2d54 = 1; actor.execution.field2db8 = 0;
  Object.assign(actor.stackReset.stacks.main, { words: [-1], field90: 1, field98: 0 });
  Object.assign(actor.stackReset.stacks.layer0, { words: [0x4000005d, 10], field90: 2 });
  const result = probeTugExecution(sample);
  equal(result.stackMachinery.stackReset.stacks.main.field98, 1);
  equal(result.stackMachinery.stackReset.stacks.layer0.field98, 2);
  equal(result.actorFields.field2db8, 1);
  equal(result.actorFields.field3280, 10);
});
await test("layered snapshots preserve secondary queues, FX state and reference-list histories", () => {
  const sample = layeredSample(), result = probeTugExecution(sample);
  const first = result.playback.evaluations[1];
  result.stackMachinery.stackReset.stacks.layer0.words[0] = 999;
  result.actorFields.field8 = 999;
  result.actorFields.field3168.fieldc.fieldc = 999;
  equal(first.stackReset.stacks.layer0.words[0], 0x40000009);
  equal(first.actorFields.field8, 0);
  equal(first.actorFields.field3168.fieldc.fieldc, null);
  equal(sample.sprites.actor.stackReset.stacks.layer0.field98, 0);
  equal(result.layeredPlayback.soundRequests[0].fx.field8, 0);
});
await test("layered playback keeps locomotion reward command and sound draws on one stream", () => {
  const sample = layeredSample();
  sample.useNativeRewardLearning = true; sample.randomSequence = [0, 380, 8, 0];
  const words = sample.operations.find(row => row.op === "queueScript").words;
  words.splice(0, 1, 0x4000002f, 7, 9);
  const result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 380, 8, 0]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.layeredPlayback.soundRequests[0].soundId, 7);
});
await test("layered playback rejects missing metadata, observation and restart stages without changing caller state", () => {
  for (const [change, message] of [
    [sample => { sample.stackCommands = []; }, "stackCommands[9]"],
    [sample => { sample.randomSequence = [0]; }, "randomSequence exhausted"],
    [sample => { delete sample.runtimeInputs.layeredPlayback.conditionResults; }, "condition result"],
    [sample => { sample.sprites.actor.execution.field2d90 = 2; }, "restartSecondaryStack"],
    [sample => { sample.operations.find(row => row.op === "queueScript").words = [0x40000002, 0x40000063]; },
      "unsupported reached opcode"],
  ]) {
    const sample = layeredSample(); change(sample); const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
  equal(probeTugExecution(frameSample()).layeredPlayback, null);
  const sample = layeredSample(); sample.useNativeLayeredPlayback = false;
  rejectsFood(() => probeTugExecution(sample), "unsupported reached opcode");
});
await test("native alignment processing preserves binary32 accumulator and live truncation behavior", () => {
  const sample = layeredSample();
  Object.assign(sample.sprites.actor.execution, { flag2dc4: 1, field2dd4: Math.fround(11 / 3),
    field2dd8: Math.fround(-7 / 3), field2ddc: 0, field2de0: 0, field2de4: 0, field2de8: 3 });
  sample.runtimeInputs.frameLifecycle.drawRect = { left: 10, top: 20, right: 20, bottom: 30 };
  sample.operations = Array.from({ length: 3 }, () => ({ op: "processAlignment" }));
  const result = probeTugExecution(sample);
  equal(result.frameLifecycle.drawRect, { left: 21, top: 14, right: 31, bottom: 24 });
  equal([result.actorFields.field2ddc, result.actorFields.field2de0,
    result.actorFields.field2de4, result.actorFields.flag2dc4], [11, -7, 3, 0]);
  equal(result.randomSamples, []);
});
await test("native alignment request producer starts pending channels after publication without fake prediction", () => {
  const sample = layeredSample(), actor = sample.sprites.actor;
  Object.assign(actor.execution, { field2d54: 0, field304c: -2 });
  Object.assign(actor.stackReset.stacks.main, {
    words: [0x40000004, -12, 0, 0, 0x40000005, 4, 5, 6, 7, 0x40000001], field90: 10,
  });
  sample.operations = [{ op: "frameStep" }];
  const result = probeTugExecution(sample), calls = result.requests.map(row => row.name);
  equal(calls.at(-1), "initializeFrameUpdateAlignment");
  equal(calls.at(-2), "publishFrameUpdateRect");
  equal(result.stackMachinery.fudgers["0x1e0"].field7c, 0);
  equal(result.stackMachinery.fudgers["0x1e0"].field80, 3);
  equal(result.actorFields.flag2dc5, 0);
  equal(result.actorFields.flag2dc4, 0);
  assert(!calls.some(name => name.includes("Prediction")), "Selector -12 must skip positional prediction");
});
await test("native throw producer initializes decay after publication and advances it on the next frame", () => {
  const sample = layeredSample(), actor = sample.sprites.actor;
  Object.assign(actor.execution, { field3038: 9, field2d54: 0, field304c: -2 });
  Object.assign(actor.stackReset.stacks.main, {
    words: [0x40000062, 4, 5, 6, 7, 0x40000001], field90: 6,
  });
  sample.operations = [{ op: "frameStep" }, { op: "frameStep" }];
  const result = probeTugExecution(sample), first = result.playback.evaluations[0];
  equal([first.fudgers["0xa80"].field8, first.fudgers["0xa80"].field98,
    first.fudgers["0xa80"].field28, first.fudgers["0xa80"].field2c], [5, 9, 0, 0x40558000]);
  equal([first.fudgers["0xb38"].field28, first.fudgers["0xb38"].field2c,
    first.fudgers["0xb38"].field74], [0, 0xc054c000, 20]);
  equal(result.frameLifecycle.drawRect, { left: 196, top: 117, right: 236, bottom: 177 });
  const calls = result.requests.map(row => row.name), initialize = calls.indexOf("initializeFrameUpdateThrow");
  equal(calls[initialize - 1], "publishFrameUpdateRect");
  equal(result.playback.evaluations.map(row => row.result), [0, 0]);
});
await test("explicit throw initialization restores the scan cursor and does not advance a frame", () => {
  const sample = layeredSample(), actor = sample.sprites.actor;
  actor.execution.field3038 = 9;
  Object.assign(actor.stackReset.stacks.main, { words: [5, 6, 7, 0x40000001], field90: 4 });
  sample.operations = [{ op: "initializeThrow" }];
  const result = probeTugExecution(sample);
  equal(result.actorFields.field2f94, 0);
  equal(result.stackMachinery.stackReset.stacks.main.field98, 0);
  equal(result.stackMachinery.stackReset.stacks.main.field84, -1);
  equal(result.frameLifecycle.drawRect, sample.runtimeInputs.frameLifecycle.drawRect);
  equal(result.randomSamples, []);
});
await test("positional prediction and reached swing-link management remain explicit missing native boundaries", () => {
  for (const [op, change, error] of [
    ["initializeAlignment", actor => { actor.execution.field2dc8 = -11; }, "captureFrameRequestState"],
    ["initializeThrow", actor => { actor.execution.field3364 = {}; }, "isFrameRequestSwingLinked"],
  ]) {
    const sample = layeredSample(), actor = sample.sprites.actor;
    Object.assign(actor.stackReset.stacks.main, { words: [5, 6, 7, 0x40000001], field90: 4 });
    sample.operations = [{ op }]; change(actor);
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), error);
    equal(JSON.stringify(sample), before);
  }
});
await test("native layered playback requires explicit lifecycle mode and a boolean flag", () => {
  const sample = createTugExecutionSample();
  sample.useNativeLayeredPlayback = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeLayeredPlayback must be a boolean");
  sample.useNativeLayeredPlayback = true;
  rejectsFood(() => probeTugExecution(sample), "requires useNativeFrameLifecycle");
});
await test("frame lifecycle presets roundtrip within actual input and operation budgets", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = frameSample(kind), encoded = JSON.stringify(sample);
    assert(encoded.length < 65536, "Frame preset exceeds the JSON input budget");
    assert(sample.operations.length <= 256, "Frame preset exceeds the operation budget");
    equal(Object.keys(sample.sprites.actor.fudgers).length, 59);
    const result = probeTugExecution(JSON.parse(encoded));
    equal(result.playback.evaluations.map(row => row.operation.op),
      ["queueScript", "frameStep", "frameStep", "frameStep", "frameStep", "lightFrame", "holdFrame"]);
    equal(result.playback.evaluations.slice(1, 5).map(row => row.result), [0, 1, 1, 1]);
    equal(result.actorFields.field2f94, 4);
    equal(result.frameLifecycle.drawRect, { left: 133, top: 118, right: 173, bottom: 178 });
    equal(result.frameLifecycle.holdPoint, { x: 10, y: 20 });
    equal(result.goal.status, 0); equal(result.randomSamples, [0]);
    equal(JSON.stringify(sample), encoded);
    assert(JSON.stringify(result).length > 0, "Trace must remain JSON-safe");
  }
});
await test("frame lifecycle copies reference counters in native order and leaves light counters unchanged", () => {
  const result = probeTugExecution(frameSample()), rows = result.playback.evaluations.slice(1);
  equal(rows.map(row => [row.actorFields.field2f94, row.actorFields.field31bc,
    row.actorFields.field3088, row.actorFields.flag2d49]),
  [[1, 1, 1, 1], [2, 1, 1, 0], [3, 2, 1, 0], [4, 3, 2, 0], [4, 3, 3, 0], [4, 3, 3, 0]]);
  equal(rows.at(-1).result, 0);
  const stack = result.stackMachinery.stackReset.stacks.main;
  equal([stack.field98, stack.field90, stack.words[0]], [0, 1, 0x40000003]);
  const calls = result.requests.map(row => row.name);
  const queued = calls.reduce((indices, name, index) =>
    name === "queueFrameUpdateAlignment" ? [...indices, index] : indices, []);
  equal(queued.length, 3);
  assert(queued.every(index => calls[index - 1] === "publishFrameUpdateRect"),
    "Completion must queue alignment after rectangle publication");
});
await test("reference copy preserves list identities and copies 77 words after comparing only 57", () => {
  const sample = frameSample(), state = sample.sprites.actor.execution;
  state.field31bc = 7;
  for (let offset = 0; offset < 57 * 4; offset += 4) {
    state[`field${(0x3084 + offset).toString(16)}`] = state[`field${(0x31b8 + offset).toString(16)}`];
  }
  state.field32e8 = 123; state.field31b4 = 0;
  sample.operations = [{ op: "advanceReference", increment: true }];
  const result = probeTugExecution(sample), fields = result.actorFields;
  equal([fields.field3088, fields.field31bc, fields.flag2d48, fields.flag2d49, fields.field31b4],
    [7, 8, 0, 1, 123]);
  assert(fields.field3168 !== fields.field329c, "Assignment must preserve the destination reference-list identity");
  sample.operations[0].increment = 1;
  rejectsFood(() => probeTugExecution(sample), "boolean");
});
await test("standalone light and hold updates preserve the primary queue and reference-copy flag", () => {
  const sample = frameSample();
  Object.assign(sample.sprites.actor.execution, { field31bc: 7, flag2d49: 77 });
  sample.operations = [{ op: "lightFrame" }, { op: "holdFrame" }];
  const before = structuredClone(sample.sprites.actor.stackReset), result = probeTugExecution(sample);
  equal(result.stackMachinery.stackReset, before);
  equal(result.playback.evaluations.map(row => [row.actorFields.field2f94, row.actorFields.field31bc,
    row.actorFields.field3088, row.actorFields.flag2d49]), [[0, 7, 7, 77], [0, 7, 7, 77]]);
  equal(result.frameLifecycle.holdPoint, { x: 10, y: 20 });
});
await test("active swing composes native signed targets and damping with the shared controllers", () => {
  const sample = frameSample(), state = sample.sprites.actor.execution;
  Object.assign(state, { field3364: {}, flag2d38: 0, flag2d39: 1, flag2d3a: 1,
    field2d3c: 12, field2d40: 0, field2d44: 0x3ff00000 });
  state.field3080.field9a1c = 2;
  for (const key of ["0x298", "0x350"]) sample.sprites.actor.fudgers[key].field10 = 0;
  Object.assign(sample.runtimeInputs.frameLifecycle, {
    drawRect: { left: 1, top: 2, right: 21, bottom: 42 }, swing: { x: 7, y: -9 },
  });
  sample.operations = [{ op: "swing" }];
  const result = probeTugExecution(sample), controllers = result.stackMachinery.fudgers;
  equal(result.actorFields.field2d3c, 20);
  equal([controllers["0x298"].field8, controllers["0x298"].field10,
    controllers["0x350"].field8, controllers["0x350"].field10], [6, -7, 7, 4]);
});
await test("lifecycle command core computes requested selections instead of consuming old observations", () => {
  for (const [type, indices] of [[0, [0]], [59, [6, 7]], [60, [8, 9]], [61, [19, 20]],
    [72, Array.from({ length: 59 }, (_, index) => index)]]) {
    const sample = frameSample();
    delete sample.runtimeInputs.stackPlayback.requestedFudgerLists;
    sample.operations = [{ op: "queueScript", words: [0x4000000b, type, 17, 0x40000063] }, { op: "scriptStep" }];
    const result = probeTugExecution(sample), selected = result.stackMachinery.stackReset.requestedFudgers;
    equal(selected.filter(value => value !== null), indices.map(index => `0x${(0x1e0 + index * 0xb8).toString(16)}`));
    assert(indices.every(index => result.stackMachinery.fudgers[`0x${(0x1e0 + index * 0xb8).toString(16)}`].field34 === 1),
      "Native command must write each selected target");
  }
});
await test("lifecycle restores the nested parent stack without rewinding its cursor", () => {
  const sample = frameSample(), actor = sample.sprites.actor, data = actor.stackReset;
  Object.assign(data.stacks.main, { field88: 55, field8c: -1, field90: 2, field98: 1 });
  data.stacks.main.words[1] = 12;
  data.stacks.child = { field90: 0, field98: 0, words: [] };
  data.stackSlots = ["main", "child"]; data.activeStack = "child"; actor.execution.field2d64 = 1;
  sample.operations = [{ op: "scriptStep" }];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations[0].result.frame, 12);
  equal([result.actorFields.field2d64, result.actorFields.field3028, result.actorFields.field3030], [0, 55, -1]);
  equal(result.stackMachinery.stackReset.activeStack, "main");
  equal(result.stackMachinery.stackReset.stacks.main.field98, 2);
});
await test("lifecycle geometry reads the actual Ballz default and publishes a flat lazy heading cache", () => {
  const sample = frameSample();
  sample.sprites.actor.execution.field322c = 99;
  sample.sprites.actor.stackReset.resources.field322c = 99;
  sample.runtimeInputs.frameLifecycle.frameData[0].field144[7] = 9998;
  sample.runtimeInputs.frameLifecycle.rawHeadings = { 7: 10 };
  const result = probeTugExecution(sample);
  equal(result.frameLifecycle.evaluations.find(row => row.name === "getStackPlaybackGlueBall").result, 0);
  equal(result.frameLifecycle.frameData[0].field144[7], 10);
  assert(!Object.hasOwn(result.frameLifecycle.frameData[0], "field4"), "Internal cache ring must not escape into JSON");
  equal(result.requests.filter(row => row.name === "loadFrameGeometryRawFrame").length, 1);
  equal(result.requests.filter(row => row.name === "releaseFrameGeometryRawFrame").length, 1);
  equal(sample.runtimeInputs.frameLifecycle.frameData[0].field144[7], 9998);
});
await test("frame target status uses half-open bounds and combines independently with queue exhaustion", () => {
  for (const [x, y, expected] of [[10, 10, [2, 3, 3, 3]], [19, 19, [2, 3, 3, 3]],
    [20, 15, [0, 1, 1, 1]], [15, 20, [0, 1, 1, 1]]]) {
    const sample = frameSample();
    Object.assign(sample.sprites.actor.execution, { field3374: sample.sprites.toy,
      field305c: 0, field3060: 0, field3064: 0, flag3034: 0 });
    Object.assign(sample.runtimeInputs.frameLifecycle, { holdPoints: { toy: { x, y } },
      targetRect: { left: 10, top: 10, right: 20, bottom: 20 }, compare58: 0, compare54: 0 });
    equal(probeTugExecution(sample).playback.evaluations.filter(row => row.operation.op === "frameStep")
      .map(row => row.result), expected);
  }
});
await test("lifecycle snapshots retain independent nested model and reference state", () => {
  const sample = frameSample(), result = probeTugExecution(sample), first = result.playback.evaluations[0];
  result.actorFields.field3080.fieldc.field184.field322c = 99;
  result.actorFields.field3168.fieldc.fieldc = 99;
  equal(first.actorFields.field3080.fieldc.field184.field322c, 0);
  equal(first.actorFields.field3168.fieldc.fieldc, null);
  equal(sample.sprites.actor.execution.field3168.fieldc.fieldc, null);
  equal(sample.sprites.actor.execution.field3080.fieldc.field184.field322c, 0);
});
await test("lifecycle composes locomotion, reward and command RAND on the same stream", () => {
  const sample = frameSample();
  sample.useNativeRewardLearning = true; sample.randomSequence = [0, 380, 8];
  sample.operations.find(row => row.op === "queueScript").words = [0x4000002f, 7, 9, 8, 9, 0x40000063];
  const result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 380, 8]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.playback.evaluations.filter(row => row.operation.op === "frameStep").map(row => row.result), [0, 1, 1, 1]);
});
await test("lifecycle rejects missing observations and unsupported stages without mutating input", () => {
  for (const [change, message] of [
    [sample => { sample.sprites.actor.execution.field2d54 = 1; }, "stepSecondaryStackCommands"],
    [sample => { sample.sprites.actor.execution.flag2dc4 = 1; }, "processFrameUpdateAlignRequest"],
    [sample => { delete sample.runtimeInputs.frameLifecycle.poses["0x31b8"].rect; }, "Cartesian cache rectangle"],
    [sample => { sample.runtimeInputs.frameLifecycle.frameData[0].field144[7] = 9998; }, "raw heading observation"],
  ]) {
    const sample = frameSample(); change(sample); const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
  equal(probeTugExecution(playbackSample()).frameLifecycle, null);
});
await test("native frame lifecycle requires an explicit playback mode and boolean flag", () => {
  const sample = createTugExecutionSample();
  sample.useNativeFrameLifecycle = "true";
  rejectsFood(() => probeTugExecution(sample), "useNativeFrameLifecycle must be a boolean");
  sample.useNativeFrameLifecycle = true;
  rejectsFood(() => probeTugExecution(sample), "requires useNativePlayback");
});
await test("playback presets fit the actual JSON inspection and operation budgets", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = playbackSample(kind);
    assert(JSON.stringify(sample).length < 65536, "Playback preset exceeds the input budget");
    assert(sample.operations.length <= 256, "Playback preset exceeds the operation budget");
    equal(Object.keys(sample.sprites.actor.fudgers).length, 39);
  }
});
await test("playback command core yields frames then empty without running native prefix or suffix", () => {
  for (const kind of ["pickup", "swat"]) {
    const sample = playbackSample(kind), before = JSON.stringify(sample), result = probeTugExecution(sample);
    const steps = result.playback.evaluations.filter(row => row.operation.op === "scriptStep");
    equal(steps.map(row => row.result), [
      { kind: "frame", frame: 8, continuation: 0x484a86 },
      { kind: "frame", frame: 9, continuation: 0x484a86 },
      { kind: "empty", frame: null, continuation: 0x484a86 },
    ]);
    equal(steps.map(row => row.stackReset.stacks.main.field98), [8, 9, 9]);
    equal(steps.map(row => row.actorFields.field2f94), [1, 1, 1]);
    equal(steps.map(row => row.actorFields.field3258), [undefined, undefined, undefined]);
    equal(result.goal.status, 0); equal(result.randomSamples, [0]);
    equal(JSON.stringify(sample), before);
    assert(result.boundary.includes("Full PopScript prefix/suffix"), "Do not claim full PopScript playback");
  }
});
await test("full sprite passes advance alignment to its target and continue aim and drift", () => {
  const result = probeTugExecution(playbackSample());
  const passes = result.playback.evaluations.filter(row => row.operation.op === "fudgerPass");
  equal(passes.map(row => row.actorFields.field31fc), [96, 72, 48, 24, 0, 0, 0, 0]);
  equal(passes.map(row => row.actorFields.field3200), [96, 72, 48, 24, 0, 0, 0, 0]);
  equal(passes.map(row => row.actorFields.field31d4), [1, 3, 5, 7, 9, 11, 13, 15]);
  equal(passes.map(row => row.actorFields.field31f8), [-126, -126, -126, -126, -126, -126, -121, -116]);
  equal(result.playback.readings.length, 20);
});
await test("full stack snapshots restore cursors and saved backing identity but not actor commands", () => {
  const result = probeTugExecution(playbackSample());
  const saved = result.playback.evaluations.find(row => row.operation.op === "saveStack");
  const restored = result.playback.evaluations.find(row => row.operation.op === "restoreStack");
  const stack = saved.stackReset.stacks.main, final = restored.stackReset.stacks.main;
  equal([stack.field4, stack.field84, stack.field98], [1, -1, 0]);
  assert(stack.savedStates[0][17] === stack.words, "Snapshot must retain its own backing pointer identity");
  equal([final.field4, final.field84, final.field98, final.field90], [0, -1, 0, 9]);
  equal(final.savedStates[0], null); equal(final.savedWords[0], null);
  equal(final.words.slice(0, 9), stack.words.slice(0, 9));
  equal(restored.actorFields.field31f8, -126);
});
await test("playback retains independent nested execution and controller histories", () => {
  const sample = playbackSample(), result = probeTugExecution(sample);
  const first = result.playback.evaluations[0], frame = result.frames[0];
  result.actorFields.field3080.field98c = 99;
  result.stackMachinery.fudgers["0x350"].field20 = 999;
  equal(first.actorFields.field3080.field98c, 0);
  equal(frame.actorFields.field3080.field98c, 0);
  equal(sample.sprites.actor.execution.field3080.field98c, 0);
  equal(first.fudgers["0x350"].field20, 120);
});
await test("playback geometry and reference requests do not fabricate external changes", () => {
  const result = probeTugExecution(playbackSample());
  equal(result.actorFields.field3084, 3);
  for (const name of ["moveStackPlaybackRect", "moveStackPlaybackRectBall", "saveStackPlaybackReference"]) {
    const calls = result.requests.filter(row => row.name === name);
    equal(calls.length, 1);
    assert(calls.every(row => !row.projected), `${name} is still an external boundary`);
  }
  assert(!result.requests.some(row => row.name === "morphAddedBallz"), "Inactive groups must not request morphs");
});
await test("playback consumes command RAND after earlier locomotion and reward draws", () => {
  const sample = playbackSample();
  sample.useNativeRewardLearning = true; sample.randomSequence = [0, 380, 8];
  sample.operations.find(row => row.op === "queueScript").words = [0x4000002f, 7, 9, 8, 9, 0x40000063];
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.randomSamples, [0, 380, 8]);
  equal(result.rewardLearning.associations.values, [2, 1, 1]);
  equal(result.playback.evaluations.filter(row => row.operation.op === "scriptStep").map(row => row.result.frame),
    [8, 9, null]);
  equal(JSON.stringify(sample), before);
});
await test("explicit controls compose immediate values, drift, suspension and resume with raw ticks", () => {
  const sample = playbackSample();
  const control = (method, ...args) => ({ op: "fudgerControl", method, offset: 0x350, args });
  const tick = input => ({ op: "fudgerTick", offset: 0x350, input });
  sample.operations = [control("setFudgerNow", 10), tick(0), control("setDriftTarget", 5), tick(10),
    control("suspend"), tick(15), control("resume"), tick(15)];
  const result = probeTugExecution(sample);
  equal(result.playback.evaluations.filter(row => row.operation.op === "fudgerTick").map(row => row.result),
    [10, 15, 15, 20]);
  equal(result.randomSamples, []);
  equal(result.stackMachinery.fudgers["0x350"].field8, 3);
});
await test("command core applies supplied requested-list observations before native target writes", () => {
  const sample = playbackSample();
  sample.runtimeInputs.stackPlayback.requestedFudgerLists[0][0] = "0x1e0";
  sample.operations = sample.operations.slice(0, sample.operations.findIndex(row => row.op === "scriptStep") + 1);
  const result = probeTugExecution(sample);
  equal(result.stackMachinery.fudgers["0x1e0"].field34, 1);
  equal(sample.sprites.actor.fudgers["0x1e0"].field34, 0);
  assert(result.requests.some(row => row.name === "updateRequestedFudgerList" && row.observation),
    "Requested-list selection must remain a supplied observation");
});
await test("playback rejects unsupported commands, nested restoration and missing requested lists", () => {
  for (const [change, message] of [
    [sample => { sample.operations.find(row => row.op === "queueScript").words = [0x40000002, 0x40000063]; },
      "unsupported reached opcode"],
    [sample => {
      sample.operations = [{ op: "scriptStep" }];
      sample.sprites.actor.execution.field2d64 = 1; sample.sprites.actor.stackReset.stacks.main.field90 = 0;
    }, "does not implement nested stack restoration"],
    [sample => { delete sample.runtimeInputs.stackPlayback.requestedFudgerLists; }, "observed 59-entry"],
  ]) {
    const sample = playbackSample(); change(sample);
    const before = JSON.stringify(sample);
    rejectsFood(() => probeTugExecution(sample), message);
    equal(JSON.stringify(sample), before);
  }
});
await test("playback does not dispatch inherited control properties or unknown operations", () => {
  const sample = playbackSample();
  sample.operations = [{ op: "fudgerControl", method: "constructor", offset: 0x350, args: [] }];
  rejectsFood(() => probeTugExecution(sample), "known Fudger control");
  sample.operations = [{ op: "constructor" }];
  rejectsFood(() => probeTugExecution(sample), "Unknown execution operation");
  sample.operations = [{ op: "fudgerTick", offset: 0x350, input: 0 }]; sample.useNativePlayback = false;
  rejectsFood(() => probeTugExecution(sample), "Unknown execution operation");
  equal(probeTugExecution(createTugExecutionSample()).playback, null);
});

await test("plan phase arithmetic uses signed remainder and wraps at int32", () => {
  equal([-5, -4, -3, -1, 0, 5, 2147483647].map(value => planPhasePosition(value, 2)),
    [-2, -2, 2, 2, 2, 6, 2147483646]);
  equal(planPhasePosition(2147483647, 4), -2147483648);
  rejectsFood(() => planPhasePosition(1.5, 0), "signed position");
});
await test("native plan initialization keeps status and position distinct", () => {
  const plan = createTugPlanToken(null, null);
  equal([plan.id, plan.status, plan.position, plan.resume, plan.field28, plan.field2c, plan.retries],
    [-1, 0, -1, -1, -1, -1, 0]);
});
await test("plan updates wrap tick counters and truncate negative seconds", () => {
  const c = executionCase(); c.world.getRegisteredPlan = () => () => {};
  Object.assign(c.plan, { totalTicks: 2147483647, stepTicks: -20 });
  c.driver.updatePlan(c.plan);
  equal([c.plan.totalTicks, c.plan.totalSeconds, c.plan.stepTicks, c.plan.stepSeconds],
    [-2147483648, -107374182, -19, 0]);
  assert(Object.is(c.plan.stepSeconds, 0), "Native integer zero must not become negative zero");
});
await test("plan status preprocessing preserves native resume and phase behavior", () => {
  for (const [status, resume, position, expectedStatus, ticks] of [
    [0, -1, 1, 0, 21], [2, -1, 9, 1, 21], [2, 17, 17, 1, 0],
    [3, -1, 10, 3, 21], [4, -1, 11, 4, 21], [5, 17, 13, 1, 0], [7, -1, 9, 7, 21]]) {
    const c = executionCase(); c.world.getRegisteredPlan = () => () => {};
    Object.assign(c.plan, { status, resume, stepTicks: 20 });
    c.driver.updatePlan(c.plan);
    equal([c.plan.position, c.plan.status, c.plan.stepTicks], [position, expectedStatus, ticks]);
    if (status === 5) equal(c.plan.resume, -1);
  }
});
await test("SetupGoToStep synchronously dispatches and resets only on a different step", () => {
  for (const [position, ticks] of [[8, 41], [12, 1]]) {
    const c = executionCase(); let observed;
    c.world.getRegisteredPlan = () => (_actor, plan) => { observed = [plan.position, plan.status, plan.stepTicks]; };
    c.plan.stepTicks = 40; c.driver.setupGoToStep(c.plan, position);
    equal(observed, [position, 1, ticks]); equal(c.plan.position, position + 1);
  }
});
await test("plan step notifications use signed quotient and the post-callback position", () => {
  const c = executionCase(); c.plan.position = -1;
  c.world.getRegisteredPlan = () => (_actor, plan) => { plan.position = 0; };
  c.driver.updatePlan(c.plan); equal(c.names(), []); equal(c.plan.position, 1);
  c.world.getRegisteredPlan = () => (_actor, plan) => { plan.position = 12; plan.id = 50; };
  c.driver.updatePlan(c.plan); equal(c.names(), ["printOutGoals"]); equal(c.plan.position, 13);
});
await test("mapped registry handles invalid and null entries without pretending to execute", () => {
  for (const mapped of [-1, 107, 106]) {
    const c = executionCase(); c.world.mapPlan = () => mapped; c.world.getRegisteredPlan = () => null;
    c.driver.updatePlan(c.plan);
    equal(c.driver.trace.at(-1).reason, mapped === 106 ? "null-registry-entry" : "registry-index");
  }
  const c = executionCase(); c.plan.id = 7; c.world.mapPlan = id => { equal(id, 7); return 106; };
  c.plan.position = 8; c.driver.updatePlan(c.plan);
  equal(c.names(), ["userTugSprite"]); equal(c.plan.id, 7);
});
await test("tug goal handoff preserves holder-dependent plan IDs and flags", () => {
  for (const [holder, contained, id, stage, field28] of [
    [null, true, 96, 0, -1], [null, false, 64, 1, 1],
    ["actor", false, 106, 2, 1], ["cursor", false, 106, 2, 0]]) {
    const c = executionCase(); c.goal.status = 0; c.goal.field28 = -1;
    c.world.getSpriteHoldingSprite = () => holder === null ? null : c[holder];
    c.world.isSpriteInContainer = () => contained; c.driver.executeGoal(c.goal);
    equal([c.plan.id, c.goal.stage, c.goal.field28, c.goal.flag139], [id, stage, field28, 1]);
    if (id === 64) equal([c.plan.field28, c.plan.field2c], [1, 0]);
    if (id === 106) equal(c.goal.flag138, 1);
  }
});
await test("strong-container rejection happens after holder lookup without touching the plan", () => {
  const c = executionCase(); const order = [];
  c.goal.status = 0; c.plan.id = 17;
  c.world.getSpriteHoldingSprite = () => { order.push("holder"); return null; };
  c.world.isSpriteInStrongContainer = () => { order.push("strong"); return true; };
  c.world.isSpriteInContainer = unexpectedSample;
  c.driver.executeGoal(c.goal);
  equal(order, ["holder", "strong"]); equal([c.goal.status, c.plan.id, c.goal.flag139], [5, 17, 1]);
});
await test("goal success restarts earlier stages but completes the tug stage", () => {
  for (const stage of [0, 1, 2]) {
    const c = executionCase(); Object.assign(c.goal, { status: 3, stage });
    c.driver.executeGoal(c.goal);
    equal(c.goal.status, stage < 2 ? 0 : 5);
    equal(c.names(), stage < 2 ? ["updateGoals"] : []);
  }
});
await test("goal failure restarts only for the current cursor holder and reloads the active goal", () => {
  const c = executionCase(), other = { status: 99 };
  c.goal.status = 4; c.world.getActiveGoal = () => other;
  c.driver.executeGoal(c.goal); equal(other.status, 0); equal(c.goal.status, 4);
  c.world.getSpriteHoldingSprite = () => c.actor;
  c.driver.executeGoal(c.goal); equal(c.goal.status, 5);
});
await test("inactive goal statuses only set flag139 and perform no world queries", () => {
  for (const status of [1, 2, 5, -1]) {
    const c = executionCase(); c.goal.status = status; c.world.getSpriteHoldingSprite = unexpectedSample;
    c.driver.executeGoal(c.goal); equal([c.goal.status, c.goal.flag139], [status, 1]);
  }
});
await test("user tug entry initializes aim fields and uses the exact chance50 boundary", () => {
  for (const [raw, passed] of [[199, true], [200, false]]) {
    const c = executionCase(); Object.assign(c.plan, { status: 0, position: -1, retries: 99 });
    const driver = createTugExecution(c.actor, c.world, () => raw);
    c.world.getRegisteredPlan = () => (_actor, plan) => driver.executeTugPlan(plan);
    driver.updatePlan(c.plan);
    equal([c.plan.position, c.plan.status, c.plan.retries], [1, 1, 0]);
    equal([c.actor.execution.field3d60, c.actor.execution.field3d64, c.actor.execution.field3d68,
      c.actor.execution.flag3d70], [-64, 64, 64, passed]);
    equal(c.names(), ["resetLocomoteVariables", "locomoteToSprite"]);
  }
});
await test("user tug success synchronously advances, rewards, cleans up and changes whole-goal status", () => {
  const c = executionCase(); c.plan.status = 3;
  c.driver.updatePlan(c.plan);
  equal([c.plan.position, c.plan.status, c.goal.status, c.plan.totalTicks], [13, 1, 3, 2]);
  equal(c.names(), ["handleRewarded", "cleanUpAfterPreviousGoal", "updateGoals", "printOutGoals", "printOutGoals"]);
  equal(c.calls[0].args, [c.actor, c.toy, c.empty, true, false]);
});
await test("reward reads the active goal target and cleanup precedes a fresh active-goal read", () => {
  const c = executionCase(), replacement = { status: 0 };
  c.goal.primary = c.partner; c.plan.position = 12;
  c.world.cleanUpAfterPreviousGoal = () => { c.world.getActiveGoal = () => replacement; };
  c.driver.executeTugPlan(c.plan);
  equal(c.calls[0].args[1], c.partner); equal(replacement.status, 3); equal(c.goal.status, 1);
});
await test("step five fails immediately when cursor release is observed", () => {
  const c = executionCase(); c.plan.position = 5; c.world.isSpriteBeingHeldByCursor = () => false;
  c.world.isLocomotionTargetReached = unexpectedSample; c.driver.updatePlan(c.plan);
  equal(c.goal.status, 4); equal(c.plan.status, 1);
  equal(c.names(), ["cleanUpAfterPreviousGoal", "updateGoals"]);
});
await test("step five accepts only byte one as reached and uses strict mouth distance twenty", () => {
  for (const reached of [0, 2]) {
    const c = executionCase(); c.plan.position = 5; c.world.isLocomotionTargetReached = () => reached;
    c.world.getToyDistFromPetMouth = unexpectedSample; c.driver.updatePlan(c.plan);
    equal(c.plan.position, 1); equal(c.draws, [0]);
  }
  for (const distance of [19, 20]) {
    const c = executionCase(); c.plan.position = 5; c.world.getToyDistFromPetMouth = () => distance;
    c.driver.updatePlan(c.plan); equal(c.plan.position, distance < 20 ? 9 : 5);
    equal(c.names().includes("userTugSprite"), distance < 20);
    if (distance < 20) equal(c.plan.resume, 0);
  }
});
await test("step six retries the waiting action rather than advancing directly to user tug", () => {
  const c = executionCase(); Object.assign(c.plan, { position: 5, status: 3, stepTicks: 40 });
  c.driver.updatePlan(c.plan);
  equal([c.plan.position, c.plan.stepTicks], [5, 42]);
  equal(c.names(), ["waitAndWatchSprite", "eyesMean"]);
  equal(c.calls[0].args, [c.actor, c.toy, 222, false]);
});
await test("pet secondary enters step44 synchronously and uses affinity and signed size doubling", () => {
  const c = executionCase(); Object.assign(c.plan, { status: 0, secondary: c.partner });
  c.world.getAffinityType = () => 0; c.actor.execution.field3e04 = 2147483647;
  c.driver.updatePlan(c.plan);
  equal([c.plan.position, c.plan.retries, c.actor.execution.flag3d71, c.actor.execution.field3d5c], [45, 0, 0, -2]);
  equal(c.names().slice(0, 3), ["eyesMean", "resetLocomoteVariables", "locomoteToSprite"]);
  equal(c.calls[2].args[1], c.partner); equal(c.draws, []);
});
await test("pet turn uses a strict 25-unit angle threshold and queues event33 before action266", () => {
  for (const difference of [24, 25]) {
    const c = executionCase(); c.plan.position = 48; c.plan.secondary = c.partner;
    c.world.getSpriteRotation = () => -64 + difference;
    c.driver.updatePlan(c.plan);
    equal(c.plan.position, difference < 25 ? 53 : 49);
    if (difference < 25) {
      equal(c.names().slice(0, 2), ["pushEvent", "waitAndWatchSprite"]);
      equal(c.calls[0].args, [c.partner, 33, c.empty, c.actor]);
      equal(c.calls[1].args, [c.actor, c.partner, 266, false]);
    } else {
      equal(c.names(), ["bounceToRotation", "lookAtSprite"]); equal(c.actor.execution.field303c, 4);
    }
  }
});
await test("pet turn preserves signed subtraction and native INT_MIN absolute overflow", () => {
  const c = executionCase(); c.plan.position = 48;
  c.world.getShellField2b4 = () => -2147483648; c.world.getSpriteDrawRect = () => ({ left: 0, right: 1 });
  c.world.getSpriteRotation = () => 2147483584;
  c.driver.updatePlan(c.plan); equal(c.plan.position, 53);
  const d = executionCase(); d.plan.position = 48;
  d.world.getShellField2b4 = () => 19; d.world.getSpriteRotation = () => 0;
  d.driver.updatePlan(d.plan); equal(d.calls[0].args[1], 64);
});
await test("rotation callback ID changes skip looking and actor state writes", () => {
  const c = executionCase(); c.plan.position = 48; c.world.getSpriteRotation = () => 0;
  c.world.bounceToRotation = () => { c.plan.id = 4; };
  c.driver.updatePlan(c.plan); equal(c.names(), []); equal(c.plan.position, 49);
  assert(!Object.hasOwn(c.actor.execution, "field303c"), "Must skip the actor write");
});
await test("pet turn uses the copied rectangle right edge, not the decompiler's left edge", () => {
  const c = executionCase(), rect = { left: 0, right: 630 }; c.plan.position = 48;
  c.world.getSpriteDrawRect = () => rect;
  c.world.getShellField2b4 = () => { rect.right = 0; return 640; };
  c.world.getSpriteRotation = () => 0;
  c.driver.updatePlan(c.plan); equal(c.calls[0].args[1], 64);
});
await test("waiting action ID changes still run EyesMean before the common identity guard", () => {
  const c = executionCase(); c.plan.position = 4;
  c.world.waitAndWatchSprite = () => { c.plan.id = 4; c.plan.position = 11; };
  c.driver.executeTugPlan(c.plan); equal(c.names(), ["eyesMean"]); equal(c.goal.status, 1);
});
await test("turn retry timeout is greater than ten, not greater than or equal", () => {
  for (const seconds of [10, 11]) {
    const c = executionCase(); Object.assign(c.plan, { position: 51, stepSeconds: seconds, stepTicks: seconds * 20 });
    c.driver.executeTugPlan(c.plan);
    equal(c.goal.status, seconds > 10 ? 4 : 1);
    equal(c.plan.position, seconds > 10 ? 51 : 53);
  }
});
await test("pet tug retry threshold is greater than five and increment wraps", () => {
  for (const retries of [5, 6]) {
    const c = executionCase(); Object.assign(c.plan, { position: 53, retries });
    c.driver.executeTugPlan(c.plan); equal(c.goal.status, retries > 5 ? 4 : 1);
  }
  const c = executionCase(); Object.assign(c.plan, { position: 54, retries: 2147483647 });
  c.driver.executeTugPlan(c.plan); equal([c.plan.retries, c.plan.position], [-2147483648, 53]);
});
await test("six pet completions queue six retries before the next ongoing phase fails", () => {
  const c = executionCase(); c.plan.position = 52; c.driver.updatePlan(c.plan);
  for (let index = 0; index < 6; index++) { c.plan.status = 3; c.driver.updatePlan(c.plan); }
  equal(c.names().filter(name => name === "pushEvent").length, 7);
  equal([c.plan.position, c.plan.retries, c.goal.status], [53, 6, 1]);
  c.driver.updatePlan(c.plan); equal(c.goal.status, 4);
});
await test("step56 rewards as well as step12, and ordinary phase3 fails", () => {
  const c = executionCase(); c.plan.position = 56; c.driver.executeTugPlan(c.plan);
  equal(c.names()[0], "handleRewarded"); equal(c.goal.status, 3);
  const d = executionCase(); d.plan.position = 11; d.driver.executeTugPlan(d.plan);
  equal(d.goal.status, 4);
});
await test("common container gate reloads callback-mutated phase before advancing", () => {
  const c = executionCase();
  c.world.isSpriteInContainer = () => { c.plan.position = 10; return false; };
  c.driver.executeTugPlan(c.plan); equal(c.goal.status, 3); equal(c.plan.position, 13);
  const d = executionCase(); d.world.isSpriteInContainer = () => true;
  d.driver.executeTugPlan(d.plan); equal(d.goal.status, 4);
});
await test("negative phases do not masquerade as positive failure or completion phases", () => {
  const c = executionCase(); c.world.isSpriteInContainer = unexpectedSample;
  for (const position of [-1, -2, -3]) { c.plan.position = position; c.driver.executeTugPlan(c.plan); }
  equal(c.names(), []); equal(c.goal.status, 1);
});
await test("execution fails explicitly on missing reached inputs and recursive callback cycles", () => {
  const c = executionCase(); c.plan.position = 5; delete c.world.getToyDistFromPetMouth;
  rejectsFood(() => c.driver.executeTugPlan(c.plan), "requires getToyDistFromPetMouth");
  const d = executionCase(); d.plan.position = 8;
  d.world.userTugSprite = () => d.driver.setupGoToStep(d.plan, 8);
  rejectsFood(() => d.driver.executeTugPlan(d.plan), "512-entry control budget");
  const e = executionCase(); e.world.updateGoals = () => e.driver.planSuccess();
  rejectsFood(() => e.driver.planSuccess(), "512-entry control budget");
  const f = executionCase(); f.goal.status = 0; f.world.getSpriteHoldingSprite = () => undefined;
  rejectsFood(() => f.driver.executeGoal(f.goal), "explicit null");
  const g = executionCase(); g.plan.position = 12; g.world.getEmptySprite = () => undefined;
  rejectsFood(() => g.driver.executeTugPlan(g.plan), "explicit null");
});
await test("execution probe completes the user sequence without mutating input or consuming reward RNG", () => {
  const sample = createTugExecutionSample(), before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.frames.map(frame => frame.plan.position), [-1, 1, 5, 9, 13, 13]);
  equal([result.goal.status, result.goal.plan.status], [5, 1]); equal(result.randomSamples, [0]);
  equal(result.requests.filter(row => row.name === "handleRewarded").length, 1);
  equal(JSON.stringify(sample), before);
});
await test("execution probe can inspect other handoffs but rejects running unimplemented plans", () => {
  const sample = createTugExecutionSample(); sample.sprites.toy.scene.grabbing = null;
  sample.operations = [{ op: "goal" }];
  equal(probeTugExecution(sample).goal.plan.id, 64);
  sample.operations.push({ op: "plan" });
  rejectsFood(() => probeTugExecution(sample), "outside this tug execution probe");
  const contained = createTugExecutionSample(); contained.operations = [{ op: "goal" }];
  contained.sprites.toy.scene.hostSprite = "support";
  equal(probeTugExecution(contained).goal.plan.id, 96);
  const held = createTugExecutionSample(); held.operations = [{ op: "goal" }];
  held.sprites.toy.scene.grabbing = null; held.foodScene.children = ["actor"];
  held.sprites.actor.scene.controlSprite = "toy";
  const result = probeTugExecution(held);
  equal([result.goal.plan.id, result.goal.field28], [106, 1]);
  const blocked = createTugExecutionSample(); blocked.operations = [{ op: "goal" }];
  blocked.sprites.toy.scene.rooted = true;
  equal([probeTugExecution(blocked).goal.status, probeTugExecution(blocked).goal.plan.id], [5, -1]);
});
await test("execution probe traces pet tug alignment, event request and explicit step advance to reward", () => {
  const sample = createTugExecutionSample();
  sample.goal.secondary = "partner"; sample.goal.plan.secondary = "partner";
  sample.operations = [{ op: "goal" }, { op: "plan", goalStatus: 1 }, { op: "plan", status: 3 },
    { op: "plan", status: 5 }, { op: "goal" }];
  const before = JSON.stringify(sample), result = probeTugExecution(sample);
  equal(result.frames.map(frame => frame.plan.position), [-1, 45, 53, 57, 57]);
  equal(result.goal.status, 5); equal(result.randomSamples, []);
  equal(result.requests.find(row => row.name === "pushEvent").args, ["partner", 33, "empty", "actor"]);
  equal(JSON.stringify(sample), before);
});
await test("execution probe rejects malformed operations, missing randomness and stale references", () => {
  const sample = createTugExecutionSample(); sample.randomSequence = [];
  rejectsFood(() => probeTugExecution(sample), "randomSequence exhausted");
  sample.operations = [{ op: "surprise" }]; rejectsFood(() => probeTugExecution(sample), "Unknown execution operation");
  sample.operations = [{ op: "plan", status: "3" }]; rejectsFood(() => probeTugExecution(sample), "signed status");
  sample.goal.primary = "missing"; rejectsFood(() => probeTugExecution(sample), "Unknown execution sprite reference");
});

await test("favorite ranking uses saved-key order and the highest raw attitude above zero", () => {
  const fixture = favoriteCase(); fixture.second(30);
  const result = fixture.rank();
  equal(result.rows.map(row => row.value), [50, 80]);
  equal(result.selected.id, 102); equal(result.score, 80);
  fixture.snapshot.personality.associations.values[1] = 0;
  equal(fixture.rank().selected.id, 100);
  fixture.snapshot.personality.associations.values = [-50, -100];
  equal(fixture.rank().selected, null);
});
await test("favorite global resolution uses the first class instance even if its type fails", () => {
  const fixture = favoriteCase(), wrong = { ...fixture.sprites.toy, adjectives: Array(37).fill(-1) };
  fixture.world.getGlobalSprites = () => [wrong, fixture.sprites.toy];
  equal(fixture.rank().selected, null);
  equal(fixture.rank().rows[0].candidate, wrong);
});
await test("favorite global selection reloads the matched slot and accepts a late null cast", () => {
  const fixture = favoriteCase(), values = [fixture.sprites.toy];
  fixture.world.getGlobalSprites = () => values;
  fixture.world.getClassId = value => { values[0] = null; return value.id; };
  equal(fixture.rank().selected, null);
  values[0] = fixture.sprites.toy;
  fixture.world.getClassId = value => { fixture.snapshot.personality.associations.spriteKeys[0].id = 102; return value.id; };
  const result = fixture.rank();
  equal(result.selected.id, 100);
  equal(result.rows[0].id, 100);
});
await test("favorite row GUID is not used for class resolution or as a shortcut to association weight", () => {
  const fixture = favoriteCase();
  fixture.snapshot.personality.associations.spriteKeys[0].guidHex = "f".repeat(32);
  fixture.snapshot.personality.associations.values[0] = 100;
  equal(fixture.rank().score, 50);
});
await test("favorite screening excludes pets wrong types and categories five and three in order", () => {
  for (const value of [5, 3, 35]) {
    const fixture = favoriteCase(); fixture.sprites.toy.adjectives[2] = value;
    const result = fixture.rank();
    equal(result.selected !== null, value === 35);
    equal(result.calls.filter(call => call.name === "getEpochSeconds").length, value === 35 ? 1 : 0);
    if (value !== 35) equal(result.calls.filter(call => call.name === "getAdjective" && call.args[1] === 2).length, value === 5 ? 1 : 2);
  }
  const fixture = favoriteCase(); fixture.world.isPet = () => true;
  equal(fixture.rank().selected, null);
});
await test("favorite ranking repeats pet classification and samples time before descriptor reads", () => {
  const fixture = favoriteCase(), result = fixture.rank();
  equal(result.calls.filter(call => call.name === "isPet").length, 2);
  const names = result.calls.map(call => call.name);
  assert(names.indexOf("getEpochSeconds") < names.indexOf("getEmptySprite"), "Time call moved after empty check");
  equal(result.rows[0].epochSeconds, 1700000000);
});
await test("favorite empty singleton uses fifty without association lookup or second pet test", () => {
  const fixture = favoriteCase();
  fixture.world.getEmptySprite = () => fixture.sprites.toy;
  fixture.snapshot.personality.associations.spriteKeys[0].indices = [];
  const result = fixture.rank();
  equal(result.score, 50);
  equal(result.rows[0].attitude, null);
  equal(result.calls.filter(call => call.name === "isPet").length, 1);
});
await test("favorite descriptor updates flow between rows without changing input personality", () => {
  const fixture = favoriteCase(); fixture.second();
  Object.assign(fixture.snapshot.personality.spriteDescriptor[8], { base: 50, modifier: 10, period: 1 });
  fixture.sprites.toy.adjectives[8] = 50;
  const before = JSON.stringify(fixture.snapshot);
  const result = fixture.rank(() => 1020);
  equal(result.spriteDescriptor[8].modifier, 9);
  equal(result.rows[1].attitude.comparison.receiver[8].modifier, 9);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("favorite availability checks only the winning pointer rather than promoting a lower-ranked toy", () => {
  const fixture = favoriteCase(); fixture.second();
  fixture.snapshot.foodScene.children = ["toy"];
  const result = fixture.available();
  equal(result.favorite.selected.id, 102);
  equal(result.collection.matches.map(value => value.id), [100]);
  equal(result.selected, null);
});
await test("favorite collection still runs when memory has no keys", () => {
  const fixture = favoriteCase(); fixture.snapshot.personality.associations.spriteKeys = [];
  fixture.world.getGlobalSprites = unexpectedSample;
  const result = fixture.available();
  equal(result.favorite.calls, []);
  equal(result.collection.matches.map(value => value.id), [100]);
  equal(result.selected, null);
});
await test("favorite ranking does not screen deletion but availability does", () => {
  const fixture = favoriteCase(); fixture.second();
  fixture.sprites.support.scene.deleteFlag = 255;
  const result = fixture.available();
  equal(result.favorite.selected.id, 102);
  equal(result.selected, null);
});
await test("extra favorite exclusions preserve normal toy collection while rejecting type thirty-three and adjective eight above ninety-nine", () => {
  const fixture = favoriteCase();
  for (const [type, value, accepted] of [[33, 99, false], [35, 100, false], [35, 99, true], [35, -1, true]]) {
    fixture.sprites.toy.adjectives[2] = type; fixture.sprites.toy.adjectives[8] = value;
    equal(collectSceneToys(null, fixture.world).matches.length, 1);
    equal(collectSceneToys(null, fixture.world, { excludeSpecial: true }).matches.length, accepted ? 1 : 0);
  }
});
await test("recursive toy gathering is preorder and descends through rejected and deleted enabled hosts", () => {
  const fixture = favoriteCase();
  fixture.snapshot.foodScene.children = ["support"];
  fixture.sprites.support.scene.hostEnabled = true; fixture.sprites.support.scene.children = ["toy"];
  equal(collectSceneToys(null, fixture.world).matches, []);
  equal(collectSceneToys(null, fixture.world, { recursive: true }).matches, [fixture.sprites.toy]);
  fixture.sprites.support.scene.deleteFlag = 1;
  equal(fixture.available().selected, fixture.sprites.toy);
});
await test("recursive area gathering can duplicate pet-held toys but the separate pet-host pass stays flat", () => {
  const fixture = favoriteCase(); fixture.snapshot.foodScene.children = ["partner"];
  fixture.sprites.partner.scene.children = ["toy"]; fixture.sprites.partner.scene.hostEnabled = true;
  equal(fixture.available().collection.matches.map(value => value.id), [100, 100]);
  fixture.sprites.partner.scene.hostEnabled = false;
  fixture.sprites.partner.scene.children = ["support"]; fixture.sprites.support.scene.hostEnabled = true;
  fixture.sprites.support.scene.children = ["toy"];
  equal(fixture.available().collection.matches, []);
});
await test("recursive scans skip initial nulls but error if a screen replaces the host slot with null", () => {
  const fixture = favoriteCase();
  equal(scanRecursiveHostChildren([null], unexpectedSample, unexpectedSample).screenings, []);
  const children = [fixture.sprites.toy];
  rejectsFood(() => scanRecursiveHostChildren(children, () => {
    children[0] = null; return { matched: false };
  }, unexpectedSample), "null sprite");
});
await test("recursive scans retain duplicates, traverse unmatched hosts and bound cycles without stack recursion", () => {
  const fixture = favoriteCase(), toy = fixture.sprites.toy, host = fixture.sprites.support;
  const result = scanRecursiveHostChildren([host, toy], value => ({ matched: value === toy }),
    value => value === host ? [toy] : null);
  equal(result.matches, [toy, toy]);
  equal(result.screenings.map(row => row.depth), [0, 1, 0]);
  rejectsFood(() => scanRecursiveHostChildren([host], () => ({ matched: false }), () => [host], 8), "inspection budget");
});
await test("recursive collection shares its aggregate budget with the later flat pet scan", () => {
  const fixture = favoriteCase();
  fixture.world.getAreaChildren = () => Array(32768).fill(null);
  equal(collectSceneToys(null, fixture.world, { recursive: true }).matches, []);
  fixture.world.getAreaChildren = () => Array(32769).fill(null);
  rejectsFood(() => collectSceneToys(null, fixture.world, { recursive: true }), "65536-entry");
});
await test("favorite global search bounds repeated failed class lookups and reached null registry entries", () => {
  const fixture = favoriteCase();
  fixture.world.getGlobalSprites = () => [null];
  rejectsFood(fixture.rank, "null sprite");
  fixture.world.getGlobalSprites = () => Array(65536).fill(fixture.sprites.support);
  rejectsFood(fixture.rank, "inspection budget");
});
await test("favorite projection exposes missing clocks and native empty-link errors rather than inventing preferences", () => {
  const fixture = favoriteCase();
  fixture.world.getEpochSeconds = () => undefined;
  rejectsFood(fixture.rank, "signed integer");
  fixture.world.getEpochSeconds = () => 0;
  fixture.snapshot.personality.associations.spriteKeys[0].indices = [];
  rejectsFood(fixture.rank, "divide by zero");
});
await test("generic favorite probe returns the acquired favorite on the failed twenty-five-percent branch", () => {
  const snapshot = createToyProbeSample(), before = JSON.stringify(snapshot);
  snapshot.match.tests[0].value = 29;
  const result = probeToySearch(snapshot);
  equal(result.reason, "favorite"); equal(result.selected.id, 100);
  equal(result.randomSamples, [100]); equal(result.favorites[0].favorite.score, 50);
  snapshot.match.tests[0].value = 35;
  equal(JSON.stringify(snapshot), before);
});
await test("generic favorite probe continues through normal search on a successful twenty-five-percent branch", () => {
  const snapshot = createToyProbeSample(); snapshot.randomSequence = [96, 200, 0];
  const result = probeToySearch(snapshot);
  equal(result.reason, "random-candidate"); equal(result.randomSamples, [96, 200, 0]);
  equal(result.collections.length, 1);
});
await test("generic favorite probe uses native container gating and skips its favorite chance for rooted toys", () => {
  const snapshot = createToyProbeSample(); snapshot.sprites.toy.scene.rooted = true;
  snapshot.randomSequence = [200];
  const result = probeToySearch(snapshot);
  equal(result.selected, null); equal(result.randomSamples, [200]);
  equal(result.favorites[0].selected.id, 100);
});
await test("generic favorite probe can fall back after its winning favorite is unavailable", () => {
  const fixture = favoriteCase(); fixture.second();
  fixture.snapshot.foodScene.children = ["toy"]; fixture.snapshot.randomSequence = [200, 0];
  const result = probeToySearch(fixture.snapshot);
  equal(result.favorites[0].favorite.selected.id, 102);
  equal(result.favorites[0].selected, null);
  equal(result.selected.id, 100); equal(result.randomSamples, [200, 0]);
});
await test("favorite-disabled probe avoids favorite inputs and reports reached random exhaustion", () => {
  const snapshot = createToyProbeSample();
  snapshot.preferFavorite = false; delete snapshot.globalSprites; delete snapshot.epochSeconds;
  snapshot.randomSequence = [200, 0];
  const result = probeToySearch(snapshot);
  equal(result.favorites, []); equal(result.reason, "random-candidate");
  assert(result.spriteDescriptor !== snapshot.personality.spriteDescriptor, "Output descriptor aliases input");
  snapshot.randomSequence = [200];
  rejectsFood(() => probeToySearch(snapshot), "randomSequence exhausted");
});
await test("native holder and container null paths do not query the world", () => {
  const { context } = worldContextCase();
  equal(context.getSpriteHoldingSprite(null), null);
  equal(context.isSpriteInContainer(null), false);
  equal(context.isSpriteInStrongContainer(null), false);
  equal(context.calls, []);
});
await test("native holder prioritizes cursor identity and rereads the cursor after a grabbing match", () => {
  const fixture = worldContextCase(), { sprites, world, context } = fixture;
  world.getAreaChildren = unexpectedSample;
  equal(context.getSpriteHoldingSprite(sprites.cursor), sprites.cursor);
  equal(context.calls.map(call => call.name), ["getCursor", "getCursor"]);
  context.calls.length = 0;
  const cursors = [sprites.cursor, sprites.case, sprites.support];
  world.getCursor = () => cursors.shift(); world.getGrabbing = () => sprites.case;
  equal(context.getSpriteHoldingSprite(sprites.toy), sprites.support);
  equal(context.calls.map(call => call.name), ["getCursor", "getGrabbing", "getCursor", "getCursor"]);
});
await test("native holder screens all area pets then returns the first matching control pointer", () => {
  const { snapshot, sprites, context } = worldContextCase();
  snapshot.foodScene.children = ["partner", "actor"];
  sprites.actor.scene.controlSprite = "toy"; sprites.partner.scene.controlSprite = "toy";
  equal(context.getSpriteHoldingSprite(sprites.toy), sprites.partner);
  equal(context.calls.filter(call => call.name === "isPet").map(call => call.args[0].id), [2, 1]);
  equal(context.calls.filter(call => call.name === "getControlSprite").map(call => call.args[0].id), [2]);
});
await test("native holder skips deleted pets and does not recurse through host children", () => {
  const { snapshot, sprites, context } = worldContextCase();
  snapshot.foodScene.children = ["partner"]; sprites.partner.scene.deleteFlag = 1;
  sprites.partner.scene.controlSprite = "toy"; sprites.support.scene.children = ["actor"];
  equal(context.getSpriteHoldingSprite(sprites.toy), null);
  equal(context.calls.filter(call => call.name === "getControlSprite"), []);
});
await test("native holder identity is not class equality and a reloaded null pet is an explicit error", () => {
  const { sprites, world, context } = worldContextCase();
  world.getAreaChildren = () => [sprites.partner];
  world.getControlSprite = () => ({ ...sprites.toy });
  equal(context.getSpriteHoldingSprite(sprites.toy), null);
  const children = [sprites.partner];
  world.getAreaChildren = () => children;
  world.isPet = () => { children[0] = null; return true; };
  rejectsFood(() => context.getSpriteHoldingSprite(sprites.toy), "null sprite");
});
await test("pet-held sprites bypass both container checks even when rooted or ungrabbable", () => {
  const { snapshot, sprites, world, context } = worldContextCase();
  snapshot.foodScene.children = ["partner"]; sprites.partner.scene.controlSprite = "toy";
  sprites.toy.scene.rooted = true; sprites.toy.scene.grabable = false;
  world.predicate1c = unexpectedSample; world.getRooted = unexpectedSample;
  equal(context.isSpriteInContainer(sprites.toy), false);
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
});
await test("ordinary containers distinguish nonpet hosts pet hosts and rooted free sprites", () => {
  const { sprites, context } = worldContextCase();
  sprites.toy.scene.hostSprite = "case";
  equal(context.isSpriteInContainer(sprites.toy), true);
  sprites.toy.scene.hostSprite = "partner";
  equal(context.isSpriteInContainer(sprites.toy), false);
  sprites.toy.scene.rooted = true;
  equal(context.isSpriteInContainer(sprites.toy), true);
  sprites.toy.scene.hostSprite = null;
  equal(context.isSpriteInContainer(sprites.toy), true);
});
await test("container host rereads retain native disappearing-pointer errors", () => {
  const { sprites, world, context } = worldContextCase();
  let hosts = [sprites.case, null];
  world.getHostAsSprite = () => hosts.shift();
  rejectsFood(() => context.isSpriteInContainer(sprites.toy), "null sprite");
  hosts = [null, sprites.case, null];
  rejectsFood(() => context.isSpriteInStrongContainer(sprites.toy), "null sprite");
});
await test("strong container special predicate returns state-equals-one without later rooted checks", () => {
  const { sprites, world, context } = worldContextCase();
  sprites.toy.willingness.predicate1c = true; world.getRooted = unexpectedSample;
  for (const state of [-1, 0, 1, 2]) {
    sprites.toy.scene.shelfState = state;
    equal(context.isSpriteInStrongContainer(sprites.toy), state === 1);
  }
});
await test("strong container grabbability uses predicate264 only when required", () => {
  const { sprites, world, context } = worldContextCase();
  world.predicate264 = unexpectedSample;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
  sprites.toy.scene.grabable = false;
  world.predicate264 = () => false;
  equal(context.isSpriteInStrongContainer(sprites.toy), true);
  world.predicate264 = () => true;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
});
await test("strong container type-ten byte is captured early but tested after rooted and shelf checks", () => {
  const { sprites, world, context } = worldContextCase();
  sprites.toy.adjectives[2] = 10; sprites.toy.scene.field3c6c = 0;
  equal(context.isSpriteInStrongContainer(sprites.toy), true);
  assert(context.calls.some(call => call.name === "getRooted"), "Rooted read was incorrectly skipped");
  sprites.toy.scene.field3c6c = 255;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
  world.getField3c6c = () => -1;
  rejectsFood(() => context.isSpriteInStrongContainer(sprites.toy), "byte");
  sprites.toy.adjectives[2] = 35;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
});
await test("strong container checks minimized shelf before rooted and host restrictions", () => {
  const { sprites, world, context } = worldContextCase();
  sprites.toy.scene.hostSprite = "case"; sprites.case.scene.caseState = 0;
  world.getRooted = unexpectedSample;
  equal(context.isSpriteInStrongContainer(sprites.toy), true);
  sprites.case.scene.caseState = 1; world.getRooted = () => false;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
  sprites.case.scene.field353c = 0;
  equal(context.isSpriteInStrongContainer(sprites.toy), true);
});
await test("strong container final type-sixteen test belongs to actor rather than target or container", () => {
  const { sprites, context } = worldContextCase();
  sprites.toy.scene.hostSprite = "case"; sprites.toy.adjectives[2] = 16;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
  sprites.actor.adjectives[2] = 16;
  equal(context.isSpriteInStrongContainer(sprites.toy), true);
  sprites.toy.scene.hostSprite = null;
  equal(context.isSpriteInStrongContainer(sprites.toy), false);
});
await test("alignment involvement examines the other pet and slot zero ignores the priority threshold", () => {
  const { snapshot, sprites, context } = worldContextCase();
  snapshot.registeredGoals = [{ field14: 1 }];
  sprites.partner.goalSlots[0] = { goalIndex: 0, priority: -2147483648, secondary: "partner" };
  equal(context.alreadyInvolvedWith(sprites.partner, 19, false), true);
  equal(context.calls.filter(call => call.name === "getGoalSlot").map(call => call.args[0].id), [2]);
});
await test("alignment later slots require priority ninety-eight and stop at the first inactive slot", () => {
  const { snapshot, sprites, context } = worldContextCase();
  snapshot.registeredGoals = [{ field14: 255 }];
  sprites.partner.goalSlots[0] = { goalIndex: 0, priority: 0, secondary: null };
  sprites.partner.goalSlots[1] = { goalIndex: 0, priority: 97, secondary: "actor" };
  equal(context.isPetInAlignmentGoal(sprites.partner), false);
  sprites.partner.goalSlots[1].priority = 98;
  equal(context.isPetInAlignmentGoal(sprites.partner), true);
  sprites.partner.goalSlots[0].goalIndex = -1;
  equal(context.isPetInAlignmentGoal(sprites.partner), false);
});
await test("alignment requires a flagged registry goal and pet secondary with explicit invalid-registry errors", () => {
  const { snapshot, sprites, world, context } = worldContextCase();
  snapshot.registeredGoals = [{ field14: 0 }];
  sprites.partner.goalSlots[0] = { goalIndex: 0, priority: 98, secondary: "actor" };
  equal(context.isPetInAlignmentGoal(sprites.partner), false);
  snapshot.registeredGoals[0].field14 = 1; sprites.partner.goalSlots[0].secondary = "toy";
  equal(context.isPetInAlignmentGoal(sprites.partner), false);
  sprites.partner.goalSlots[0].goalIndex = 99;
  rejectsFood(() => context.isPetInAlignmentGoal(sprites.partner), "null goal");
  sprites.partner.goalSlots[0].secondary = null;
  equal(context.isPetInAlignmentGoal(sprites.partner), false);
  sprites.partner.goalSlots[0].goalIndex = -2; sprites.partner.goalSlots[0].secondary = "actor";
  world.getRegisteredGoal = () => ({ field14: 1 });
  rejectsFood(() => context.isPetInAlignmentGoal(sprites.partner), "null goal");
});
await test("own involvement scans ten slots through holes and excludes registry index sixty-five", () => {
  const { sprites, context } = worldContextCase();
  sprites.actor.goalSlots[9] = { goalIndex: 123, priority: 98, primary: "partner", secondary: "missing" };
  equal(context.alreadyInvolvedWith(sprites.partner, 19, false), true);
  assert(!context.calls.some(call => call.name === "getGoalTarget" && call.args[1] === "secondary"), "Read bypassed secondary");
  sprites.actor.goalSlots[9].goalIndex = 65;
  equal(context.alreadyInvolvedWith(sprites.partner, 19, false), false);
  sprites.actor.goalSlots[9].goalIndex = 123; sprites.actor.goalSlots[9].priority = 97;
  equal(context.alreadyInvolvedWith(sprites.partner, 19, false), false);
});
await test("own involvement checks secondary identity and ignores eleventh slot", () => {
  const { sprites, context } = worldContextCase();
  sprites.actor.goalSlots[9] = { goalIndex: -2, priority: 98, primary: "toy", secondary: "partner" };
  equal(context.alreadyInvolvedWith(sprites.partner, 19, false), true);
  sprites.actor.goalSlots[10] = sprites.actor.goalSlots[9];
  sprites.actor.goalSlots[9] = { goalIndex: -1 };
  equal(context.alreadyInvolvedWith(sprites.partner, 19, false), false);
});
await test("involvement event exemption and override bypass even target and goal dereferences", () => {
  const { world, context } = worldContextCase(); world.getGoalSlot = unexpectedSample;
  for (const event of [24, 25, 36, 37]) equal(context.alreadyInvolvedWith(null, event, false), false);
  for (const event of [23, 38]) {
    equal(context.alreadyInvolvedWith(null, event, true), false);
    rejectsFood(() => context.alreadyInvolvedWith(null, event, false), "requires a pet");
  }
});
await test("native biorhythm getter reads the target pet but returns fifty for nonpets", () => {
  const { sprites, world, context } = worldContextCase();
  sprites.partner.willingness.biorhythms[8] = 29;
  equal(context.getPetBiorhythm(sprites.partner, 8), 29);
  world.getBiorhythm = unexpectedSample;
  equal(context.getPetBiorhythm(sprites.toy, 8), 50);
  rejectsFood(() => context.getPetBiorhythm(null, 8), "null sprite");
});
await test("world context probe independently replaces supplied container observations", () => {
  const snapshot = createTugProbeSample();
  snapshot.useNativeWorldContext = true; snapshot.observations.strongContainer = true;
  equal(probeTugGoal(snapshot).filterValue, 534);
  snapshot.sprites.toy.scene.rooted = true;
  equal(probeTugGoal(snapshot).reason, "strong-container");
  snapshot.foodScene.children = ["partner"]; snapshot.sprites.partner.scene.controlSprite = "toy";
  equal(probeTugGoal(snapshot).filterValue, 534);
  snapshot.useNativeWorldContext = false;
  equal(probeTugGoal(snapshot).reason, "strong-container");
});
await test("world context and native toy search share the probe without additional random draws", () => {
  const { snapshot } = toySearchCase();
  snapshot.useNativeWorldContext = true; snapshot.observations.alreadyInvolved = true;
  snapshot.observations.actorAge = 100;
  const before = JSON.stringify(snapshot), result = probeTugGoal(snapshot);
  equal(result.filterValue, 85); equal(result.randomSamples, [0, 200, 0]);
  equal(result.worldContextCalls.filter(call => call.name === "getBiorhythm").map(call => call.args[1]), [8, 8]);
  equal(JSON.stringify(snapshot), before);
  snapshot.sprites.actor.willingness.biorhythms[8] = 50;
  equal(probeTugGoal(snapshot).reason, "adult-relationship-range");
});
await test("world context involvement rejects before native toy discovery and preserves only nearby randomness", () => {
  const { snapshot } = toySearchCase(); snapshot.useNativeWorldContext = true;
  snapshot.sprites.actor.goalSlots[9] = { goalIndex: 20, priority: 98, primary: "partner", secondary: "missing" };
  const result = probeTugGoal(snapshot);
  equal(result.reason, "already-involved"); equal(result.randomSamples, [0]); equal(result.toySearchEvaluations, []);
  assert(JSON.stringify(result).length > 0, "Trace serialization evaluated an unused target");
});
await test("world context invalid reached observations are explicit while early rejection skips them", () => {
  const snapshot = createTugProbeSample(); snapshot.useNativeWorldContext = true;
  snapshot.sprites.toy.scene.grabable = 1;
  rejectsFood(() => probeTugGoal(snapshot), "boolean");
  snapshot.age = 5; delete snapshot.foodScene;
  equal(probeTugGoal(snapshot).worldContextCalls, []);
  snapshot.useNativeWorldContext = "true";
  rejectsFood(() => probeTugGoal(snapshot), "must be a boolean");
});
await test("all native tug modes preserve shared state and randomness through discovery memory and food placement", () => {
  const { snapshot: s } = toySearchCase();
  Object.assign(s, { useNativeWorldContext: true, useRelationshipMemory: true,
    useNativeFoodAcceptance: true, useNativeFoodScene: true });
  s.foodScene.children.push("support");
  s.sprites.actor.willingness.finickiness = 51; s.sprites.partner.willingness.finickiness = 51;
  s.sprites.toy.adjectives[7] = 2; s.sprites.toy.adjectives[12] = 1;
  s.personality.spriteDescriptor[7].base = 0; s.personality.spriteDescriptor[40].base = 0;
  s.personality.spriteDescriptor[39].base = 8;
  s.personality.associations.spriteKeys.push({ id: 2, guidHex: "2".repeat(32), indices: [0] });
  Object.assign(s.relationshipPersonalities.partner.associations, {
    spriteKeys: [{ id: 1, guidHex: "1".repeat(32), indices: [0] }], values: [0], timestamps: [0] });
  const before = JSON.stringify(s), result = probeTugGoal(s);
  equal(result.filterValue, 85); equal(result.randomSamples, [0, 200, 0]);
  equal(result.relationshipEvaluations.length, 5); equal(result.foodEvaluations.length, 1);
  equal(result.toySearchEvaluations.length, 1); equal(result.foodSceneEvaluations.length, 1);
  equal(result.worldContextCalls.length, 15);
  equal(JSON.stringify(s), before);
});
await test("toy collection checks type six and excludes types sixteen and twenty-eight in native order", () => {
  for (const [kind, type, accepted, indices] of [[6, 35, true, [0, 2, 2]], [6, 16, false, [0, 2]],
    [6, 28, false, [0, 2, 2]], [0, 35, false, [0]], [6, 33, true, [0, 2, 2]]]) {
    const fixture = toySearchCase();
    fixture.sprites.toy.adjectives[0] = kind; fixture.sprites.toy.adjectives[2] = type;
    fixture.sprites.case.scene.children = ["toy"];
    const result = collectSceneToys(fixture.sprites.case, fixture.world);
    equal(result.matches.length, accepted ? 1 : 0);
    equal(result.scans[0].screenings[0].calls.filter(call => call.name === "getAdjective").map(call => call.args[1]), indices);
    equal(result.calls.map(call => call.name), ["getHostChildren"]);
  }
});
await test("toy collection appends pet-held toys after area toys and retains duplicates without recursive descent", () => {
  const fixture = toySearchCase();
  fixture.sprites.partner.scene.children = ["toy"];
  fixture.sprites.toy.scene.children = ["toy"];
  const before = JSON.stringify(fixture.snapshot);
  const result = collectSceneToys(null, fixture.world);
  equal(result.matches.map(value => value.id), [100, 100]);
  equal(result.scans.map(scan => typeof scan.source === "string" ? scan.source : scan.source.id),
    ["area", "area-pets", 2]);
  equal(result.calls.map(call => call.name), ["getAreaChildren", "getAreaChildren",
    "getShouldIBeDeleted", "isPet", "getShouldIBeDeleted", "isPet", "getHostChildren"]);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("toy collection rereads the area for pet discovery and ignores deleted pet hosts", () => {
  const fixture = toySearchCase();
  fixture.sprites.partner.scene.children = ["toy"];
  let reads = 0;
  fixture.world.getAreaChildren = () => ++reads === 1 ? [] : [fixture.sprites.partner];
  equal(collectSceneToys(null, fixture.world).matches, [fixture.sprites.toy]);
  fixture.sprites.partner.scene.deleteFlag = 255; reads = 0;
  fixture.world.getHostChildren = unexpectedSample;
  equal(collectSceneToys(null, fixture.world).matches, []);
});
await test("toy collection drops nulls reloaded from successful host slots before publication", () => {
  const fixture = toySearchCase(), children = [fixture.sprites.toy];
  fixture.world.getHostChildren = () => children;
  fixture.world.getShouldIBeDeleted = () => { children[0] = null; return false; };
  const result = collectSceneToys(fixture.sprites.case, fixture.world);
  equal(result.scans[0].matches, [null]);
  equal(result.matches, []);
});
await test("generic toy search consumes a shelf coin flip before pruning and a choice even for one survivor", () => {
  const fixture = toySearchCase(), result = fixture.run();
  equal(fixture.consumed, [200, 0]);
  equal(result.selection, { raw: 0, draw: 0, count: 1, index: 0 });
  equal(result.reason, "random-candidate");
  assert(result.selected === fixture.sprites.toy, "Lost selected sprite identity");
  equal(result.collections[0].recursive, false);
  equal(result.collections[0].excludeSpecial, false);
  equal(result.collections[0].append, false);
});
await test("generic toy search empty collection skips the fifty-percent draw but still checks the shelf", () => {
  const fixture = toySearchCase(); fixture.world.getAllToys = () => [];
  const result = fixture.run([]);
  equal(result.reason, "no-unrooted-known-toys");
  equal(fixture.consumed, []);
  equal(result.calls.map(call => call.name), ["getAllToys", "isShelfHere"]);
});
await test("generic toy search appends shelf candidates only after a successful coin flip and open shelf", () => {
  const fixture = toySearchCase(); fixture.world.isShelfHere = () => true;
  const result = fixture.run([196, 4]);
  equal(result.collections.map(item => [item.holder?.id ?? null, item.append]), [[null, false], [103, true]]);
  equal(result.candidates.length, 2);
  equal(result.selection.index, 1);
  fixture.world.isShelfMinimized = () => true;
  equal(fixture.run([196, 0]).collections.length, 1);
  fixture.world.isShelfHere = unexpectedSample;
  equal(fixture.run([200, 0]).collections.length, 1);
});
await test("generic toy search can fall back to shelf without a coin flip and passes a late null case through", () => {
  const fixture = toySearchCase();
  fixture.world.isShelfHere = () => true; fixture.world.getCase = () => null;
  let calls = 0;
  fixture.world.getAllToys = request => {
    calls++; equal(request.holder, null);
    return request.append ? [fixture.sprites.toy] : [];
  };
  const result = fixture.run([0]);
  equal(calls, 2);
  equal(result.selected, fixture.sprites.toy);
  equal(fixture.consumed, [0]);
});
await test("generic toy pruning keeps familiarity before rooted checks and adjective screening", () => {
  const fixture = toySearchCase(), toy = fixture.sprites.toy;
  const unknown = { ...toy, id: 106 }, rooted = { ...toy, scene: { ...toy.scene, rooted: true } };
  fixture.world.getAllToys = () => [unknown, rooted, toy];
  const result = fixture.run();
  equal(result.familiarity.map(item => item.known), [false, true, true]);
  equal(result.rooted.map(item => item.rooted), [true, false]);
  equal(result.screenings.map(item => item.target), [toy]);
  equal(result.selected, toy);
});
await test("generic toy search does not draw a final choice for unknown rooted or mismatched lists", () => {
  for (const reason of ["unknown", "rooted", "mismatch"]) {
    const fixture = toySearchCase();
    if (reason === "unknown") fixture.snapshot.personality.associations.spriteKeys = [];
    if (reason === "rooted") fixture.sprites.toy.scene.rooted = true;
    if (reason === "mismatch") fixture.match.tests[0].value = 29;
    const result = fixture.run([200]);
    equal(result.selected, null);
    equal(result.selection, null);
    equal(result.screenings.length, reason === "mismatch" ? 1 : 0);
    equal(fixture.consumed, [200]);
  }
});
await test("generic toy favorite branch uses strict twenty-five percent and bypasses later matching", () => {
  const fixture = toySearchCase();
  fixture.match.tests[0].value = 29;
  fixture.world.getAllToys = unexpectedSample;
  const result = fixture.run([100], true);
  equal(result.reason, "favorite");
  equal(result.selected, fixture.sprites.toy);
  equal(result.familiarity, []);
  equal(result.selection, null);
  equal(fixture.consumed, [100]);
});
await test("generic toy favorite null or container paths skip the twenty-five-percent sample", () => {
  const fixture = toySearchCase();
  fixture.world.getFavoriteToy = () => null;
  fixture.world.isSpriteInContainer = unexpectedSample;
  equal(fixture.run([200, 0], true).reason, "random-candidate");
  fixture.world.getFavoriteToy = () => fixture.sprites.toy;
  fixture.world.isSpriteInContainer = () => true;
  equal(fixture.run([200, 0], true).reason, "random-candidate");
  fixture.world.isSpriteInContainer = () => false;
  equal(fixture.run([96, 200, 0], true).reason, "random-candidate");
  equal(fixture.consumed, [96, 200, 0]);
});
await test("generic toy selection uses raw shifted by two modulo count rather than a percent bucket", () => {
  const fixture = toySearchCase();
  const toys = [fixture.sprites.toy, { ...fixture.sprites.toy }, { ...fixture.sprites.toy }];
  fixture.world.getAllToys = () => toys;
  for (const raw of [0, 3, 4, 7, 8, 12, 399, 400, 32767]) {
    const result = fixture.run([200, raw]);
    assert(result.selected === toys[(raw >> 2) % 3], `Wrong choice for raw ${raw}`);
  }
  fixture.world.getAllToys = () => Array(8200).fill(fixture.sprites.toy);
  equal(fixture.run([200, 32767]).selection.index, 8191);
});
await test("generic toy errors stay explicit and favorite-only branches do not pre-read unrelated inputs", () => {
  const fixture = toySearchCase();
  fixture.world.getAllToys = () => null;
  rejectsFood(fixture.run, "must return an array");
  fixture.world.getAllToys = () => [fixture.sprites.toy]; fixture.world.getRooted = () => 0;
  rejectsFood(fixture.run, "return a boolean");
  equal(fixture.run([100], true).reason, "favorite");
  fixture.world.getRooted = () => false;
  rejectsFood(() => fixture.run([200]), "random exhausted");
  rejectsFood(() => fixture.run([200, 32768]), "32767");
});
await test("native toy probe replaces supplied search outcomes and shares the ordered random stream", () => {
  const fixture = toySearchCase(); fixture.snapshot.observations.found35 = null;
  const before = JSON.stringify(fixture.snapshot), result = probeTugGoal(fixture.snapshot);
  equal(result.filterValue, 85); equal(result.priority, 98);
  equal(result.randomSamples, [0, 200, 0]);
  equal(result.toySearchEvaluations.length, 1);
  equal(result.toyCollections[0].matches.map(value => value.id), [100]);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("toy collection bounds aggregate inspections including rejected entries and appended lists", () => {
  const fixture = toySearchCase();
  fixture.world.getAreaChildren = () => Array(32768).fill(null);
  equal(collectSceneToys(null, fixture.world).matches, []);
  fixture.world.getAreaChildren = () => Array(32769).fill(null);
  rejectsFood(() => collectSceneToys(null, fixture.world), "65536-entry");
  fixture.world.getAllToys = () => Array(65536).fill(null);
  equal(fixture.run([200]).selected, null);
  fixture.world.getAllToys = () => Array(65537).fill(null);
  rejectsFood(fixture.run, "65536-entry");
  fixture.world.getAllToys = request => Array(request.append ? 32769 : 32768).fill(null);
  fixture.world.isShelfHere = () => true;
  rejectsFood(() => fixture.run([0]), "65536-entry");
  fixture.world.getHostChildren = undefined;
  rejectsFood(() => collectSceneToys(fixture.sprites.case, fixture.world), "getHostChildren");
});
await test("native toy probe reruns collection and shelf randomness before type twenty-nine fallback", () => {
  const fixture = toySearchCase();
  fixture.sprites.toy.adjectives[2] = 29; fixture.snapshot.randomSequence = [0, 200, 200, 0];
  const result = probeTugGoal(fixture.snapshot);
  equal(result.filterValue, 85);
  equal(result.toySearchEvaluations.map(entry => entry.reason), ["no-match", "random-candidate"]);
  equal(result.toyCollections.length, 2);
  equal(result.randomSamples, [0, 200, 200, 0]);
});
await test("native toy probe finds pet-held and open-shelf toys without inventing recursive discovery", () => {
  const fixture = toySearchCase();
  fixture.snapshot.foodScene.children = ["partner"]; fixture.sprites.partner.scene.children = ["toy"];
  equal(probeTugGoal(fixture.snapshot).filterValue, 85);
  fixture.snapshot.foodScene.children = []; fixture.sprites.case.scene.children = ["toy"];
  fixture.snapshot.randomSequence = [0, 0];
  const result = probeTugGoal(fixture.snapshot);
  equal(result.filterValue, 85);
  equal(result.toySearchEvaluations[0].collections.map(entry => entry.append), [false, true]);
  equal(result.randomSamples, [0, 0]);
});
await test("native toy probe retains the found toy through later rejection and rejects unfamiliar targets", () => {
  const fixture = toySearchCase(); fixture.snapshot.observations.actorAge = 50;
  const result = probeTugGoal(fixture.snapshot);
  equal(result.reason, "adult-relationship-range");
  equal(result.primary.id, 100);
  fixture.snapshot.observations.actorAge = 30;
  fixture.snapshot.personality.associations.spriteKeys = [];
  fixture.snapshot.randomSequence = [0, 200, 200];
  equal(probeTugGoal(fixture.snapshot).reason, "no-toy-found");
});
await test("native toy discovery and food placement share the scene without mixing their traces or random draws", () => {
  const fixture = toySearchCase(), snapshot = fixture.snapshot;
  snapshot.useNativeFoodAcceptance = true; snapshot.useNativeFoodScene = true;
  snapshot.foodScene.children.push("support");
  fixture.sprites.actor.willingness.finickiness = 51;
  fixture.sprites.partner.willingness.finickiness = 51;
  fixture.sprites.toy.adjectives[7] = 2; fixture.sprites.toy.adjectives[12] = 1;
  snapshot.personality.spriteDescriptor[7].base = 0;
  snapshot.personality.spriteDescriptor[40].base = 0;
  snapshot.personality.spriteDescriptor[39].base = 8;
  const before = JSON.stringify(snapshot), result = probeTugGoal(snapshot);
  equal(result.passedGates, true);
  equal(result.randomSamples, [0, 200, 0]);
  equal(result.toyCollections[0].matches.map(value => value.id), [100]);
  equal(result.foodSceneEvaluations[0].matches.map(value => value.id), [102]);
  assert(result.foodSpatialCalls.length > 0, "Food geometry was not evaluated");
  equal(result.toySpatialCalls, []);
  equal(JSON.stringify(snapshot), before);
});
await test("native toy probe modes are opt-in and inputs are only read when toy finding is reached", () => {
  const fixture = toySearchCase(); fixture.snapshot.useNativeToySearch = "true";
  rejectsFood(() => probeTugGoal(fixture.snapshot), "must be a boolean");
  fixture.snapshot.useNativeToySearch = true; fixture.snapshot.useNativeWillingness = false;
  rejectsFood(() => probeTugGoal(fixture.snapshot), "requires native willingness");
  fixture.snapshot.useNativeWillingness = true; fixture.snapshot.age = 5;
  delete fixture.snapshot.foodScene;
  equal(probeTugGoal(fixture.snapshot).toySearchEvaluations, []);
  fixture.snapshot.useNativeToySearch = false;
  equal(probeTugGoal(fixture.snapshot).toySearchEvaluations, null);
});
await test("native adjective comparisons retain equality and inclusive ordering", () => {
  for (const [actual, expected] of [[74, 75], [75, 75], [76, 75], [-2147483648, 2147483647]]) {
    equal([0, 1, 2, 3].map(op => testAdjectiveValue(actual, op, expected)),
      [actual === expected, actual >= expected, actual <= expected, actual !== expected]);
  }
});
await test("native adjective near tests keep strict ten and twenty limits with signed overflow", () => {
  for (const [op, limit] of [[4, 10], [5, 20]]) {
    for (const delta of [-limit, -limit + 1, 0, limit - 1, limit]) {
      equal(testAdjectiveValue(50 + delta, op, 50), Math.abs(delta) < limit);
    }
    equal(testAdjectiveValue(-2147483648, op, 0), true);
    equal(testAdjectiveValue(-2147483648, op, 2147483647), true);
    equal(testAdjectiveValue(2147483647, op, 0), false);
  }
  equal(testAdjectiveValue(undefined, 6, undefined), false);
  rejectsFood(() => testAdjectiveValue(0, "1", 0), "signed integer");
  rejectsFood(() => testAdjectiveValue(0, 1, undefined), "signed values");
});
await test("native many-match null and deletion paths skip all adjective reads", () => {
  equal(screenAdjectiveMatch(null, [], 0, {}).calls, []);
  const fixture = spatialCase();
  fixture.sprites.support.scene.deleteFlag = 255;
  fixture.world.getAdjective = unexpectedSample;
  const result = screenAdjectiveMatch(fixture.sprites.support, foodSceneRequest.tests, 0, fixture.world);
  equal(result.matched, false);
  equal(result.calls.map(call => call.name), ["getShouldIBeDeleted"]);
});
await test("native many-match all any and none preserve short-circuit order", () => {
  const fixture = spatialCase();
  const tests = [{ adjective: 8, test: 0, value: 75 }, { adjective: 23, test: 0, value: 74 },
    { adjective: 0, test: 0, value: -1 }];
  for (const [mode, matched, reads] of [[0, false, [8, 23]], [1, true, [8]], [2, false, [8]], [3, false, []]]) {
    const result = screenAdjectiveMatch(fixture.sprites.support, tests, mode, fixture.world);
    equal(result.matched, matched);
    equal(result.calls.filter(call => call.name === "getAdjective").map(call => call.args[1]), reads);
  }
  for (const [mode, matched] of [[0, true], [1, false], [2, true], [-1, false]]) {
    equal(screenAdjectiveMatch(fixture.sprites.support, [], mode, fixture.world).matched, matched);
  }
});
await test("native many-match unknown operations skip the adjective getter rather than coercing values", () => {
  const fixture = spatialCase();
  fixture.world.getAdjective = unexpectedSample;
  const result = screenAdjectiveMatch(fixture.sprites.support, [{ test: 99 }], 2, fixture.world);
  equal(result.matched, true);
  equal(result.tests[0].actual, null);
  fixture.world.getShouldIBeDeleted = () => 1;
  rejectsFood(() => screenAdjectiveMatch(fixture.sprites.support, [], 0, fixture.world), "return a boolean");
});
await test("native food host scan is ordered flat duplicate-preserving and excludes null/deleted entries", () => {
  const fixture = spatialCase();
  const support = fixture.sprites.support, low = fixture.sprites.toy;
  low.children = [support];
  low.adjectives[8] = 74;
  const deleted = { ...support, scene: { ...support.scene, deleteFlag: 1 } };
  const children = [low, null, support, deleted, support], before = JSON.stringify(children);
  const result = findFoodSceneCandidates(children, foodSceneRequest, fixture.world);
  equal(result.matches, [support, support]);
  equal(result.screenings.length, 5);
  equal(result.screenings[0].tests.length, 1);
  equal(result.screenings[3].tests, []);
  equal(JSON.stringify(children), before);
});
await test("native food host scan reloads the original slot after a successful screen", () => {
  const fixture = spatialCase(), children = [fixture.sprites.support];
  fixture.world.getShouldIBeDeleted = () => { children[0] = fixture.sprites.cursor; return false; };
  const result = findFoodSceneCandidates(children, foodSceneRequest, fixture.world);
  assert(result.screenings[0].target === fixture.sprites.support, "Screened the replacement instead of the original");
  assert(result.matches[0] === fixture.sprites.cursor, "Did not reload the selected host slot");
});
await test("native food host scan validates supported flags and the exact inspection budget", () => {
  equal(findFoodSceneCandidates(Array(65536).fill(null), foodSceneRequest, {}).screenings.length, 65536);
  rejectsFood(() => findFoodSceneCandidates(Array(65537).fill(null), foodSceneRequest, {}), "65536");
  for (const args of [[1, 0], [0, 1], [0], [], null]) {
    rejectsFood(() => findFoodSceneCandidates([], { ...foodSceneRequest, searchArguments: args }, {}), "zero/zero");
  }
});
await test("native spatial null location uses the actor while null rectangle uses the cursor", () => {
  const fixture = spatialCase();
  fixture.sprites.actor.scene.point = { x: 7, y: 9 };
  fixture.sprites.cursor.scene.drawRect = { left: 1, top: 2, right: 3, bottom: 4 };
  equal(fixture.readers.getSpriteLocation(null), { x: 7, y: 9 });
  equal(fixture.readers.getSpriteDrawRect(null), { left: 1, top: 2, right: 3, bottom: 4 });
  equal(fixture.readers.calls.map(call => call.name), ["getLocation", "getCursor", "getDrawRect"]);
});
await test("native shelf availability rereads the case and compares cast host identity", () => {
  const fixture = spatialCase();
  equal(fixture.readers.isShelfHere(), true);
  equal(fixture.readers.calls.map(call => call.name), ["getCase", "getCase", "getHostAsArea", "getArea"]);
  fixture.sprites.case.scene.hostArea = "other-room";
  equal(fixture.readers.isShelfHere(), false);
  fixture.sprites.case.scene.hostArea = null; fixture.snapshot.foodScene.area = null;
  equal(fixture.readers.isShelfHere(), true);
});
await test("native shelf availability distinguishes absent case from a disappearing second pointer", () => {
  const fixture = spatialCase();
  fixture.world.getCase = () => null;
  equal(fixture.readers.isShelfHere(), false);
  equal(fixture.readers.calls.length, 1);
  const sequence = [fixture.sprites.case, null];
  fixture.world.getCase = () => sequence.shift();
  rejectsFood(fixture.readers.isShelfHere, "dereference a null sprite");
});
await test("native shelf minimization rereads state and tests exact zero", () => {
  for (const state of [-1, 0, 1, 2]) {
    const fixture = spatialCase();
    fixture.sprites.case.scene.caseState = state;
    equal(fixture.readers.isShelfMinimized(), state === 0);
    equal(fixture.readers.calls.filter(call => call.name === "getCase").length, 3);
  }
});
await test("native shelf special predicate returns its state-one decision without consulting the case", () => {
  for (const state of [-1, 0, 1, 2]) {
    const fixture = spatialCase();
    fixture.sprites.toy.willingness.predicate1c = true;
    fixture.sprites.toy.scene.shelfState = state;
    fixture.world.getCase = unexpectedSample;
    equal(fixture.readers.isSpriteInShelf(fixture.sprites.toy), state === 1);
    equal(fixture.readers.calls.map(call => call.name), ["predicate1c", "getTargetShelfState"]);
  }
});
await test("native ordinary shelf membership uses cast sprite identity after checking shelf presence", () => {
  const fixture = spatialCase();
  fixture.sprites.toy.scene.hostSprite = "case";
  equal(fixture.readers.isSpriteInShelf(fixture.sprites.toy), true);
  equal(fixture.readers.calls.at(-2).name, "getHostAsSprite");
  equal(fixture.readers.calls.at(-1).name, "getCase");
  fixture.sprites.case.scene.hostArea = "other-room";
  fixture.world.getHostAsSprite = unexpectedSample;
  equal(fixture.readers.isSpriteInShelf(fixture.sprites.toy), false);
});
await test("native spatial normal paths keep target geometry without reading shell fields", () => {
  const fixture = spatialCase();
  fixture.sprites.toy.scene.hostSprite = "case";
  fixture.world.getShell = unexpectedSample;
  equal(fixture.readers.getSpriteLocation(fixture.sprites.toy), { x: 50, y: 50 });
  equal(fixture.readers.getSpriteDrawRect(fixture.sprites.toy), { left: 0, top: 0, right: 100, bottom: 100 });
});
await test("native minimized shelf uses the distinct fallback and skips the second shell read when field274 is zero", () => {
  const fixture = spatialCase();
  fixture.sprites.toy.scene.hostSprite = "case";
  fixture.sprites.case.scene.caseState = 0;
  delete fixture.snapshot.relationshipShell.field30;
  equal(fixture.readers.getSpriteLocation(fixture.sprites.toy), { x: 250, y: 250 });
  equal(fixture.readers.calls.filter(call => call.name === "getShell").length, 1);
  equal(fixture.readers.calls.filter(call => call.name === "getCase").length, 6);
  equal(fixture.readers.getSpriteDrawRect(fixture.sprites.toy), { left: 240, top: 240, right: 260, bottom: 260 });
});
await test("native shelf substitution reads the second shell anew and uses case only for two nonzero fields", () => {
  for (const field30 of [0, -1, 1]) {
    const fixture = spatialCase();
    fixture.sprites.toy.scene.hostSprite = "case";
    fixture.sprites.case.scene.caseState = 0;
    const shells = [{ field274: -1 }, { field30 }];
    fixture.world.getShell = () => shells.shift();
    equal(fixture.readers.getSpriteLocation(fixture.sprites.toy),
      field30 === 0 ? { x: 250, y: 250 } : { x: 150, y: 150 });
    equal(shells, []);
  }
});
await test("native substitute rectangles preserve signed overflow and by-value points", () => {
  const fixture = spatialCase();
  fixture.sprites.toy.scene.hostSprite = "case"; fixture.sprites.case.scene.caseState = 0;
  fixture.sprites.shelfFallback.scene.point = { x: 2147483647, y: -2147483648 };
  equal(fixture.readers.getSpriteDrawRect(fixture.sprites.toy),
    { left: 2147483637, top: 2147483638, right: -2147483639, bottom: -2147483638 });
  const result = fixture.readers.getSpriteLocation(fixture.sprites.toy);
  fixture.sprites.shelfFallback.scene.point.x = 0;
  equal(result.x, 2147483647);
  equal(fixture.readers.calls.at(-1).value.x, 2147483647);
});
await test("native spatial reached missing identities states and geometry are explicit errors", () => {
  let fixture = spatialCase(); fixture.world.getHostAsArea = () => undefined;
  rejectsFood(fixture.readers.isShelfHere, "explicit host identity");
  fixture = spatialCase(); fixture.sprites.toy.willingness.predicate1c = 1;
  rejectsFood(() => fixture.readers.getSpriteLocation(fixture.sprites.toy), "return a boolean");
  fixture = spatialCase(); fixture.world.getLocation = () => ({ x: "1", y: 2 });
  rejectsFood(() => fixture.readers.getSpriteLocation(null), "signed x/y");
  fixture = spatialCase(); fixture.world.getCursor = () => null;
  rejectsFood(() => fixture.readers.getSpriteDrawRect(null), "dereference a null sprite");
  fixture = spatialCase(); fixture.sprites.toy.scene.hostSprite = "case"; fixture.sprites.case.scene.caseState = 0;
  fixture.world.getShell = () => null;
  rejectsFood(() => fixture.readers.getSpriteLocation(fixture.sprites.toy), "requires shell field274");
});
await test("native scene probe replaces supplied placement with screened children and native spatial outputs", () => {
  const fixture = foodCase();
  fixture.snapshot.useNativeFoodScene = true; fixture.descriptor[39].base = 8;
  fixture.snapshot.foodPlacementCandidates = [];
  fixture.target.foodLocation = null; fixture.snapshot.sprites.support.foodDrawRect = null;
  const before = JSON.stringify(fixture.snapshot);
  const result = probeTugGoal(fixture.snapshot);
  equal(result.passedGates, true);
  equal(result.foodSceneEvaluations[0].matches.map(value => value.id), [102]);
  equal(result.foodSceneEvaluations[0].screenings[0].tests.map(test => test.actual), [75, 75]);
  equal(result.randomSamples, [40]);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("native scene probe enforces both 75 thresholds deletion flags and flat host membership", () => {
  for (const [first, second, deleted, accepted] of [[74, 75, 0, false], [75, 74, 0, false],
    [75, 75, 0, true], [76, 76, 0, true], [75, 75, 255, false]]) {
    const fixture = foodCase();
    fixture.snapshot.useNativeFoodScene = true; fixture.descriptor[39].base = 8;
    const support = fixture.snapshot.sprites.support;
    support.adjectives[8] = first; support.adjectives[23] = second; support.scene.deleteFlag = deleted;
    const result = probeTugGoal(fixture.snapshot);
    equal(result.passedGates, accepted);
    if (!accepted) equal(result.foodEvaluations[0].placement.rectangles, []);
  }
});
await test("native scene probe minimized-shelf geometry can reject otherwise matching food placement", () => {
  const fixture = foodCase();
  fixture.snapshot.useNativeFoodScene = true; fixture.descriptor[39].base = 8;
  fixture.target.scene.hostSprite = "case";
  fixture.snapshot.sprites.support.scene.hostSprite = "case";
  fixture.snapshot.sprites.case.scene.caseState = 0;
  const result = probeTugGoal(fixture.snapshot);
  equal(result.reason, "primary-finicky");
  equal(result.foodSceneEvaluations[0].matches.length, 1);
  equal(result.foodEvaluations[0].placement.point, { x: 250, y: 250 });
  equal(result.foodEvaluations[0].placement.rectangles[0].inset,
    { left: 260, top: 240, right: 240, bottom: 260 });
  equal(result.randomSamples, []);
});
await test("native scene probe respects opt-in prerequisites lazy input validation and legacy defaults", () => {
  const fixture = foodCase();
  equal(probeTugGoal(fixture.snapshot).foodSceneEvaluations, null);
  fixture.snapshot.useNativeFoodScene = "yes";
  rejectsFood(() => probeTugGoal(fixture.snapshot), "must be a boolean");
  fixture.snapshot.useNativeFoodScene = true; fixture.snapshot.useNativeFoodAcceptance = false;
  rejectsFood(() => probeTugGoal(fixture.snapshot), "requires native food acceptance");
  fixture.snapshot.useNativeFoodAcceptance = true; delete fixture.snapshot.foodScene;
  equal(probeTugGoal(fixture.snapshot).reason, "primary-finicky");
  fixture.descriptor[39].base = 8;
  rejectsFood(() => probeTugGoal(fixture.snapshot), "explicit host children array");
});
await test("native scene food and relationship modes preserve shared decay through successful scoring", () => {
  const fixture = foodCase();
  fixture.snapshot.useNativeFoodScene = true; fixture.snapshot.useRelationshipMemory = true;
  fixture.descriptor[39].base = 8; fixture.snapshot.milliseconds = 1020;
  Object.assign(fixture.descriptor[7], { modifier: 10, period: 1, flag12: 0 });
  Object.assign(fixture.descriptor[40], { modifier: 10, period: 1 });
  Object.assign(fixture.snapshot.personality.associations, {
    spriteKeys: [{ id: 100, guidHex: "0".repeat(32), indices: [0] }], values: [100], timestamps: [0] });
  fixture.snapshot.sprites.cursor.adjectives[2] = 12;
  const before = JSON.stringify(fixture.snapshot), result = probeTugGoal(fixture.snapshot);
  equal(result.passedGates, true);
  equal(result.relationshipEvaluations.length, 2);
  equal(result.foodSceneEvaluations.length, 1);
  equal(result.foodEvaluations[0].copies[0].source.state, result.relationshipEvaluations[0].spriteDescriptor[7]);
  equal(result.spriteDescriptor[40].modifier, 9);
  equal(result.randomSamples, [40]);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("food allele membership uses every bit and masked signed shifts", () => {
  for (let bit = 0; bit < 32; bit++) {
    for (let state = 0; state < 32; state++) equal(alleleHasState(1 << bit, state), bit === state);
    equal(alleleHasState(1 << bit, bit + 32), true);
    equal(alleleHasState(1 << bit, bit - 32), true);
    equal(alleleHasState(-1, bit), true);
    equal(alleleHasState(0, bit), false);
  }
  equal(alleleHasState(-2147483648, 2147483647), true);
  equal(alleleHasState(1, -2147483648), true);
});
await test("food allele selection deterministically picks the lowest set bit and rejects native nontermination", () => {
  equal(allelePickState(-1), -1);
  for (let bit = 0; bit < 32; bit++) {
    equal(allelePickState(1 << bit), bit);
    equal(allelePickState((1 << bit) | -2147483648), bit);
  }
  equal(allelePickState(30), 1);
  rejectsFood(() => allelePickState(0), "would not terminate");
  for (const bad of [null, undefined, "2", 1.2, Infinity, 2147483648, -2147483649]) {
    rejectsFood(() => allelePickState(bad), "signed mask");
    rejectsFood(() => alleleHasState(1, bad), "signed mask and state");
    rejectsFood(() => alleleHasState(bad, 1), "signed mask and state");
  }
});
await test("DataValue assignment updates its source but preserves destination stamp and categorical width", () => {
  const destination = { ...createDefaultDataValue(), stamp: 123, field08: 17 };
  const source = { ...createDefaultDataValue(), base: 8, field08: 99, flag12: 255, field0c: 20,
    flag10: 3, flag11: 4, modifier: 10, period: 1, stamp: 999 };
  const before = JSON.stringify([source, destination]);
  const assigned = assignDataValue(destination, source, unexpectedSample);
  equal(assigned.state, { ...source, field08: 17, stamp: 123 });
  equal(JSON.stringify([source, destination]), before);
  source.flag12 = 0; source.stamp = 0;
  const numeric = assignDataValue(destination, source, () => 1020);
  equal(numeric.source.state.modifier, 9);
  equal(numeric.source.state.stamp, 120);
  equal(numeric.state, { ...source, modifier: 9, stamp: 123 });
});
await test("DataValue self-assignment keeps the updated source stamp", () => {
  const value = { ...createDefaultDataValue(), modifier: 10, period: 1 };
  const result = assignDataValue(value, value, () => 1020);
  equal(result.state, result.source.state);
  equal(result.state.stamp, 120);
  equal(value.stamp, 0);
});
await test("food null target skips all descriptor, clock and primitive reads", () => {
  const fixture = foodCase();
  const result = meetFoodFinickinessRequirement(fixture.actor, null, null, {}, unexpectedSample);
  equal([result.accepted, result.reason, result.calls, result.copies], [false, "null-target", [], []]);
});
await test("food membership always copies record forty before preferred and exempt exits", () => {
  for (const category of [2, 6, 14]) {
    const fixture = foodCase();
    fixture.target.adjectives[7] = category;
    if (category === 2) fixture.descriptor[7].base = 4;
    Object.assign(fixture.descriptor[40], { modifier: 10, period: 1 });
    let clocks = 0;
    const before = JSON.stringify(fixture.snapshot);
    const result = fixture.run(() => { clocks++; return 1020; });
    equal([result.accepted, clocks, result.thresholdUpdate], [true, 1, null]);
    equal(result.copies.map(copy => copy.index), [7, 40]);
    equal(result.copies[1].state.stamp, 0);
    equal(result.spriteDescriptor[40].modifier, 9);
    equal(JSON.stringify(fixture.snapshot), before);
  }
});
await test("food category one follows adjective, Dogginess, Independence and lazy Finickiness order", () => {
  const fixture = foodCase();
  fixture.target.adjectives[7] = 1;
  fixture.target.adjectives[2] = 5;
  fixture.actor.willingness.traits[2] = 49;
  delete fixture.actor.willingness.finickiness;
  const result = fixture.run();
  equal([result.accepted, result.reason], [false, "category-restriction"]);
  equal(result.calls.map(call => [call.name, call.index ?? call.args?.at(-1)]),
    [["getAdjective", 7], ["getSpriteAttitude", 7], ["getSpriteAttitude", 40],
      ["getAdjective", 2], ["getTraitValue", 16], ["getTraitValue", 2]]);
});
await test("food preferred category one still performs the special trait reads", () => {
  const fixture = foodCase();
  fixture.target.adjectives[7] = 1; fixture.target.adjectives[2] = 5;
  fixture.descriptor[7].base = 2;
  const result = fixture.run();
  equal(result.accepted, true);
  equal(result.calls.filter(call => call.name === "getTraitValue").map(call => call.args[1]), [16, 2, 9]);
  delete fixture.actor.willingness.finickiness;
  rejectsFood(fixture.run, "signed integer");
});
await test("food category one exact thresholds and short circuits permit default policy", () => {
  for (const [type, dogginess, independence, finickiness, restricted] of [
    [5, 0, 50, 0, false], [5, 0, 50, 1, true], [5, 0, 49, 0, true],
    [5, 1, 0, 99, false], [5, -1, 0, 99, false], [4, 0, 0, 99, false],
  ]) {
    const fixture = foodCase();
    fixture.target.adjectives[7] = 1; fixture.target.adjectives[2] = type;
    Object.assign(fixture.actor.willingness.traits, { 16: dogginess, 2: independence });
    fixture.actor.willingness.finickiness = finickiness;
    fixture.descriptor[39].base = -1;
    const result = fixture.run();
    equal(result.accepted, !restricted);
    equal(result.reason, restricted ? "category-restriction" : "default-policy");
  }
});
await test("food category seven uses strict Intelligence and Liveliness thresholds", () => {
  for (const [intelligence, liveliness, restricted] of [[90, 80, false], [90, 81, true], [91, undefined, true]]) {
    const fixture = foodCase();
    fixture.target.adjectives[7] = 7; fixture.descriptor[39].base = -1;
    Object.assign(fixture.actor.willingness.traits, { 10: intelligence, 0: liveliness });
    equal(fixture.run().accepted, !restricted);
    fixture.descriptor[7].base = 128;
    const preferred = fixture.run();
    equal(preferred.accepted, true);
    equal(preferred.calls.filter(call => call.name === "getTraitValue").map(call => call.args[1]),
      intelligence > 90 ? [10] : [10, 0]);
  }
});
await test("food need equality accepts while the next integer reaches the policy", () => {
  const fixture = foodCase(); fixture.descriptor[40].base = 50;
  equal(fixture.run().reason, "need-threshold");
  fixture.actor.willingness.biorhythms[1] = 51;
  equal(fixture.run().reason, "policy-reject");
});
await test("food threshold captures signed wrapped base plus modifier", () => {
  const fixture = foodCase();
  Object.assign(fixture.descriptor[40], { base: 2147483647, modifier: 1, flag12: 1 });
  const result = fixture.run();
  equal(result.thresholdUpdate.value, -2147483648);
  equal(result.reason, "policy-reject");
});
await test("food source updates, local threshold update and reused policy stamp remain distinct", () => {
  const fixture = foodCase();
  Object.assign(fixture.descriptor[7], { modifier: 3, period: 1, flag12: 0 });
  Object.assign(fixture.descriptor[40], { modifier: 10, period: 1 });
  Object.assign(fixture.descriptor[39], { modifier: 4, period: 1 });
  const samples = [1020, 1020, 1020, 2040], before = JSON.stringify(fixture.snapshot);
  const result = fixture.run(() => { assert(samples.length, "Extra food clock"); return samples.shift(); });
  equal(samples, []);
  equal(result.spriteDescriptor[7].modifier, 2);
  equal(result.spriteDescriptor[40].modifier, 9);
  equal(result.thresholdUpdate.value, 8);
  equal(result.spriteDescriptor[39].modifier, 2);
  equal(result.spriteDescriptor[39].stamp, 180);
  equal(result.copies[2].state.stamp, 120);
  equal(result.copies[2].state.modifier, 2);
  equal(result.policy, 1);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("food categorical policy assignment keeps the previous local width and stamp", () => {
  const fixture = foodCase();
  Object.assign(fixture.descriptor[40], { modifier: 10, period: 1, field08: 17 });
  Object.assign(fixture.descriptor[39], { flag12: 1, field08: 99, stamp: 999 });
  let clocks = 0;
  const result = fixture.run(() => { clocks++; return 1020; });
  equal(clocks, 2);
  equal([result.copies[2].state.field08, result.copies[2].state.stamp], [17, 120]);
});
await test("food policies minus one, zero and five through thirty-one accept without extra readers", () => {
  for (const state of [-1, 0, ...Array.from({ length: 27 }, (_, i) => i + 5)]) {
    const fixture = foodCase();
    fixture.descriptor[39].base = state === -1 ? -1 : 1 << state;
    const result = fixture.run();
    equal([result.accepted, result.policy, result.reason], [true, state, "default-policy"]);
    equal(result.calls.at(-1).name, "getSpriteAttitude");
  }
});
await test("food adjective-fourteen and biorhythm-four policies use strictly positive observations", () => {
  for (const policy of [2, 4]) for (const value of [-1, 0, 1, 100]) {
    const fixture = foodCase(); fixture.descriptor[39].base = 1 << policy;
    fixture.target.adjectives[14] = value; fixture.actor.willingness.biorhythms[4] = value;
    const result = fixture.run();
    equal(result.accepted, value > 0);
    equal(result.calls.at(-1).name, policy === 2 ? "getAdjective" : "getBiorhythm");
  }
});
await test("food zero-mask error is lazy and never replaced with a default policy", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 0;
  rejectsFood(fixture.run, "would not terminate");
  fixture.descriptor[7].base = -1;
  equal(fixture.run().accepted, true);
});
await test("food placement requests both inclusive adjective thresholds and reads every rectangle", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  fixture.snapshot.foodPlacementCandidates.push("support");
  let reads = 0;
  fixture.world.getSpriteDrawRect = () => { reads++; return { left: 0, top: 0, right: 100, bottom: 100 }; };
  const result = fixture.run();
  equal([result.accepted, reads], [true, 2]);
  equal(result.placement.request, { tests: [{ adjective: 8, test: 1, value: 75 }, { adjective: 23, test: 1, value: 75 }],
    flag: false, mode: 0, searchArguments: [0, 0] });
  equal(result.calls.slice(-4).map(call => call.name),
    ["findFoodPlacementCandidates", "getSpriteLocation", "getSpriteDrawRect", "getSpriteDrawRect"]);
});
await test("food placement empty search still queries the target location", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  fixture.snapshot.foodPlacementCandidates = [];
  const result = fixture.run();
  equal(result.accepted, false);
  equal(result.calls.at(-1).name, "getSpriteLocation");
  delete fixture.target.foodLocation;
  rejectsFood(fixture.run, "signed x/y");
});
await test("food placement location is a by-value observation, not a live target point", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  fixture.world.getSpriteDrawRect = () => {
    fixture.target.foodLocation.x = 80;
    return fixture.snapshot.sprites.support.foodDrawRect;
  };
  const result = fixture.run();
  equal(result.accepted, true);
  equal(result.placement.point.x, 50);
  equal(result.calls.find(call => call.name === "getSpriteLocation").value.x, 50);
});
await test("food placement keeps its returned candidate list across later world changes", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  const candidates = [fixture.snapshot.sprites.support];
  fixture.world.findFoodPlacementCandidates = () => candidates;
  fixture.world.getSpriteLocation = () => { candidates.length = 0; return fixture.target.foodLocation; };
  const result = fixture.run();
  equal(result.accepted, true);
  equal(result.calls.find(call => call.name === "findFoodPlacementCandidates").value.length, 1);
});
await test("food placement insets only horizontal bounds and keeps half-open edges", () => {
  for (const [x, y, expected] of [[19, 50, false], [20, 50, true], [79, 50, true], [80, 50, false],
    [50, -1, false], [50, 0, true], [50, 99, true], [50, 100, false]]) {
    const fixture = foodCase(); fixture.descriptor[39].base = 8;
    fixture.target.foodLocation = { x, y };
    equal(fixture.run().accepted, expected);
  }
});
await test("food placement never normalizes narrow inverted or signed-overflow rectangles", () => {
  for (const [left, right, top, bottom, x, expected] of [
    [0, 40, 0, 100, 20, false], [60, 40, 0, 100, 50, false], [0, 100, 100, 0, 50, false],
    [2147483640, 2147483647, 0, 100, 0, true], [-2147483648, -2147483640, 0, 100, 0, true],
  ]) {
    const fixture = foodCase(); fixture.descriptor[39].base = 8;
    fixture.target.foodLocation = { x, y: 50 };
    fixture.snapshot.sprites.support.foodDrawRect = { left, right, top, bottom };
    equal(fixture.run().accepted, expected);
  }
});
await test("food placement errors after an earlier match are not swallowed", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  fixture.snapshot.foodPlacementCandidates.push("support");
  let reads = 0;
  fixture.world.getSpriteDrawRect = () => ++reads === 1 ? { left: 0, top: 0, right: 100, bottom: 100 } : null;
  rejectsFood(fixture.run, "four signed bounds");
  equal(reads, 2);
});
await test("food missing reached queries and invalid descriptors fail explicitly", () => {
  let fixture = foodCase(); delete fixture.world.getBiorhythm;
  rejectsFood(fixture.run, "world query getBiorhythm");
  fixture = foodCase(); fixture.descriptor.pop();
  rejectsFood(fixture.run, "exactly 41");
  fixture = foodCase(); fixture.descriptor[40].period = 0;
  rejectsFood(fixture.run, "period 1..71582788");
  fixture = foodCase(); fixture.descriptor[39].base = 8;
  fixture.world.findFoodPlacementCandidates = () => null;
  rejectsFood(fixture.run, "ordered candidate array");
  fixture = foodCase(); fixture.target.adjectives[7] = "2";
  rejectsFood(fixture.run, "signed integer");
});
await test("native food probe rejects without random draws and preserves copied source decay", () => {
  const fixture = foodCase(); fixture.snapshot.randomSequence = [];
  fixture.snapshot.milliseconds = 1020;
  Object.assign(fixture.descriptor[40], { modifier: 10, period: 1 });
  const before = JSON.stringify(fixture.snapshot);
  const result = probeTugGoal(fixture.snapshot);
  equal(result.reason, "primary-finicky");
  equal(result.foodEvaluations.length, 1);
  equal(result.randomSamples, []);
  equal(result.relationshipEvaluations, null);
  equal(result.spriteDescriptor[40].modifier, 9);
  equal(result.foodEvaluations[0].thresholdUpdate.value, 8);
  equal(JSON.stringify(fixture.snapshot), before);
});
await test("native food probe placement feeds willingness without consuming a policy draw", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  const result = probeTugGoal(fixture.snapshot);
  equal(result.passedGates, true);
  equal(result.foodEvaluations[0].accepted, true);
  equal(result.randomSamples, [40]);
  equal(result.foodEvaluations[0].placement.rectangles.length, 1);
});
await test("native food probe shares relationship state and stops before later scoring on rejection", () => {
  const fixture = foodCase();
  fixture.snapshot.useRelationshipMemory = true;
  fixture.snapshot.randomSequence = [0];
  fixture.snapshot.milliseconds = 1020;
  Object.assign(fixture.descriptor[7], { modifier: 10, period: 1, flag12: 0 });
  Object.assign(fixture.descriptor[40], { modifier: 10, period: 1 });
  Object.assign(fixture.snapshot.personality.associations, {
    spriteKeys: [{ id: 100, guidHex: "0".repeat(32), indices: [0] }], values: [100], timestamps: [0] });
  const result = probeTugGoal(fixture.snapshot);
  equal(result.reason, "primary-finicky");
  equal(result.relationshipEvaluations.length, 1);
  equal(result.relationshipEvaluations[0].known, true);
  equal(result.relationshipEvaluations[0].spriteDescriptor[7].modifier, 9);
  equal(result.foodEvaluations[0].copies[0].source.state,
    result.relationshipEvaluations[0].spriteDescriptor[7]);
  equal(result.spriteDescriptor[40], result.foodEvaluations[0].spriteDescriptor[40]);
  equal(result.targetMatches, []);
});
await test("native food updates survive successful later tug scoring", () => {
  const fixture = foodCase(); fixture.descriptor[39].base = 8;
  fixture.snapshot.milliseconds = 1020;
  Object.assign(fixture.descriptor[40], { modifier: 10, period: 1 });
  const result = probeTugGoal(fixture.snapshot);
  equal(result.passedGates, true);
  equal(result.targetMatches.length, 2);
  equal(result.spriteDescriptor[40], result.foodEvaluations[0].spriteDescriptor[40]);
  equal(result.spriteDescriptor[40].modifier, 9);
  equal(fixture.descriptor[40].modifier, 10);
});
await test("native food mode preserves legacy observations and lazily validates placement input", () => {
  const fixture = foodCase(); fixture.snapshot.useNativeFoodAcceptance = false;
  fixture.target.willingness.meetsFoodRequirement = true;
  equal(probeTugGoal(fixture.snapshot).foodEvaluations, null);
  fixture.snapshot.useNativeFoodAcceptance = "true";
  rejectsFood(() => probeTugGoal(fixture.snapshot), "must be a boolean");
  fixture.snapshot.useNativeFoodAcceptance = true; fixture.snapshot.useNativeWillingness = false;
  rejectsFood(() => probeTugGoal(fixture.snapshot), "requires native willingness");
  fixture.snapshot.useNativeWillingness = true; delete fixture.snapshot.foodPlacementCandidates;
  equal(probeTugGoal(fixture.snapshot).reason, "primary-finicky");
  fixture.descriptor[39].base = 8;
  rejectsFood(() => probeTugGoal(fixture.snapshot), "explicit foodPlacementCandidates");
});
await test("native random streams match independent system CRT seed vectors", () => {
  const vectors=[
    [0,[38,7719,21238,2437,8855,11797,8365,32285,10450,30612,5853,28100]],
    [1,[41,18467,6334,26500,19169,15724,11478,29358,26962,24464,5705,28145]],
    [0x80000000,[38,7719,21238,2437,8855,11797,8365,32285,10450,30612,5853,28100]],
    [0xffffffff,[35,29739,3374,11141,31308,7870,5253,2445,26706,3992,6001,28056]],
    [252645135,[38,32145,8622,29934,15958,21203,21675,7400,30682,13626,5862,22315]],
  ];
  for(const [seed,expected] of vectors) {
    const random=new NativeRandom(seed);
    equal(expected.map(()=>random.next()),expected);
    random.reseed(seed);
    equal(expected.map(()=>random.next()),expected);
  }
  const first=new NativeRandom(1),second=new NativeRandom(1);
  first.next();first.next();
  equal(second.next(),41);
});
await test("native random state wraps exactly, snapshots resume and failed reseeds retain state", () => {
  const random=new NativeRandom(0xffffffff);
  let exact=0xffffffffn;
  for(let i=0;i<10000;i++) {
    exact=(exact*214013n+2531011n)&0xffffffffn;
    equal(random.next(),Number((exact>>16n)&32767n));
    equal(random.state,Number(exact));
  }
  const resumed=new NativeRandom(random.state);
  for(let i=0;i<32;i++) equal(random.next(),resumed.next());
  const before=random.state;
  for(const invalid of [undefined,null,false,-1,1.5,NaN,Infinity,0x100000000,"1"]) {
    let rejected=false;
    try {random.reseed(invalid);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected && random.state===before,"Bad reseed silently changed the shared stream");
    rejected=false;
    try {new NativeRandom(invalid);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Native stream invented a default seed");
  }
});
await test("native random timer seeding divides unsigned milliseconds by seventeen", () => {
  assert(Object.is(nativeTimerRandomSeed(-0),0) && Object.is(new NativeRandom(-0).state,0),"Native unsigned seed retained a negative zero");
  for(const [milliseconds,seed] of [[0,0],[16,0],[17,1],[33,1],[34,2],[17000,1000],[0xffffffff,252645135]]) {
    equal(nativeTimerRandomSeed(milliseconds),seed);
    equal(new NativeRandom(nativeTimerRandomSeed(milliseconds)).state,seed);
  }
  for(const invalid of [-1,1.5,NaN,Infinity,0x100000000,null,undefined,"17"]) {
    let rejected=false;
    try {nativeTimerRandomSeed(invalid);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Invalid timer sample was converted into a random seed");
  }
});
await test("Back Yard patch slot uses the last identity match and defaults absent or ninth-plus matches to zero", () => {
  for (const [matchedPetIds,slot] of [[[],0],[["other"],0],[["pet","other","pet"],2],
    [[...Array(7).fill("other"),"pet"],7],[["pet",...Array(7).fill("other"),"pet"],0]]) {
    const result=patchBackYardScripts(patchState,{...patchInput,matchedPetIds},patchRequest,()=>17000,()=>true);
    equal([result.slot,result.state.patchedSlot,result.state.patchedPetId],[slot,slot,"pet"]);
    equal(result.state.stamps,patchState.stamps.map((stamp,index)=>index===slot?1000:stamp));
    assert(result.state!==patchState&&result.state.stamps!==patchState.stamps,"Shared patch state");
  }
  equal(patchState.stamps,[0,1,2,3,4,5,6,7]);
});
await test("Back Yard world gates preserve state and consume neither clock nor loader", () => {
  for (const [patch,reason] of [[{downloadedActionCount:1},"downloaded-actions"],
    [{removeDownloadRequested:true},"remove-download-requested"],[{petFlag3e0c:true},"pet-flag-3e0c"],
    [{controllerFlag20:false},"controller-flag-20"]]) {
    equal(patchBackYardScripts(patchState,{...patchInput,...patch},patchRequest,unexpectedSample,unexpectedSample),
      {loaded:false,reason,slot:0,tick:null,stampTick:null,loadAttempted:false,state:patchState});
  }
  equal(patchBackYardScripts(patchState,{...patchInput,downloadedActionCount:-1},patchRequest,()=>3077,()=>true).loaded,true);
});
await test("Back Yard patch delay is strictly greater than 180 ticks, with an independent second sample", () => {
  for (const [milliseconds,tick,allowed] of [[0,0,false],[16,0,false],[3059,179,false],[3060,180,false],
    [3076,180,false],[3077,181,true]]) {
    let clocks=0,loads=0;
    const result=patchBackYardScripts(patchState,patchInput,patchRequest,
      ()=>{clocks++;return clocks===1?milliseconds:3094;},()=>{loads++;return true;});
    equal([result.tick,result.loaded,clocks,loads,result.stampTick],[tick,allowed,allowed?2:1,allowed?1:0,allowed?182:null]);
    equal(result.state.stamps[0],allowed?182:0);
    equal(result.state.patchedPetId,allowed?"pet":"previous");
  }
});
await test("Back Yard patch clock preserves unsigned deadline wrap and accepts a wrapped second sample", () => {
  const state={...patchState,stamps:[0xffffffff,...patchState.stamps.slice(1)]};
  let index=0;
  const samples=[3060,0];
  const result=patchBackYardScripts(state,patchInput,patchRequest,()=>samples[index++],()=>true);
  equal([result.loaded,result.tick,result.stampTick,index],[true,180,0,2]);
  equal(patchBackYardScripts(state,patchInput,patchRequest,()=>3043,unexpectedSample).reason,"patch-delay");
  const wrapped={...state,stamps:[0xffffff4c,...state.stamps.slice(1)]};
  equal(patchBackYardScripts(wrapped,patchInput,patchRequest,()=>17,()=>true).loaded,true);
  const future={...state,stamps:[252645135,...state.stamps.slice(1)]};
  equal(patchBackYardScripts(future,patchInput,patchRequest,()=>0xffffffff,unexpectedSample).reason,"patch-delay");
});
await test("failed Back Yard loads retain their new stamp and old owner, delaying the next attempt", () => {
  let calls=0;
  const failed=patchBackYardScripts(patchState,patchInput,patchRequest,()=>calls++===0?3077:3094,
    request=>{equal(request,patchRequest);request.script="modified";return false;});
  equal([failed.loaded,failed.reason,failed.loadAttempted,failed.state.stamps[0]], [false,"load-failed",true,182]);
  equal([failed.state.patchedPetId,failed.state.patchedSlot],["previous",4]);
  equal(patchRequest.script,"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp");
  const blocked=patchBackYardScripts(failed.state,patchInput,patchRequest,()=>6154,unexpectedSample);
  equal([blocked.reason,blocked.tick,blocked.state.stamps[0]],["patch-delay",362,182]);
  const retry=patchBackYardScripts(failed.state,patchInput,patchRequest,()=>6171,()=>true);
  equal([retry.loaded,retry.state.stamps[0],retry.state.patchedPetId,retry.state.patchedSlot],[true,363,"pet",0]);
});
await test("Back Yard patch gates compose with goal dispatch without installing a plan on failed load", () => {
  for (const loaded of [false,true]) {
    let gate=null;
    const dispatch=distantDogBarkingPlan(0,0,1,request=>{
      gate=patchBackYardScripts(patchState,patchInput,request,()=>3077,()=>loaded);
      return gate.loaded;
    });
    equal([gate.state.stamps[0],dispatch.status,dispatch.plan?.planIndex??null],[181,loaded?0:5,loaded?53:null]);
  }
});
await test("Back Yard patch rejects malformed snapshots and propagates clock and loader errors", async () => {
  for (const state of [null,{...patchState,stamps:[]},{...patchState,stamps:new Array(8)},
    {...patchState,stamps:Array(8).fill(-1)},{...patchState,stamps:Array(8).fill(0x100000000)},
    {...patchState,patchedPetId:undefined},{...patchState,patchedSlot:NaN}]) {
    await rejects(()=>patchBackYardScripts(state,patchInput,patchRequest,unexpectedSample,unexpectedSample),/Back Yard patching/);
  }
  for (const input of [null,{...patchInput,matchedPetIds:new Array(1)},
    {...patchInput,matchedPetIds:Array(4097).fill("pet")},{...patchInput,petId:""},
    {...patchInput,downloadedActionCount:0.5},{...patchInput,removeDownloadRequested:1},
    {...patchInput,controllerFlag20:undefined}]) {
    await rejects(()=>patchBackYardScripts(patchState,input,patchRequest,unexpectedSample,unexpectedSample),/Back Yard patching/);
  }
  for (const request of [null,{script:"",flag:false},{script:"a\0b",flag:false},{script:"test",flag:0}]) {
    await rejects(()=>patchBackYardScripts(patchState,patchInput,request,unexpectedSample,unexpectedSample),/Back Yard patching/);
  }
  equal(patchBackYardScripts(patchState,{...patchInput,matchedPetIds:Array(4096).fill("pet")},
    patchRequest,()=>3077,()=>true).slot,0);
  for (const sample of [-1,0x100000000,1.5,undefined]) {
    await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>sample,unexpectedSample),/clock sample/);
  }
  let samples=0;
  await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>samples++===0?3077:-1,unexpectedSample),/clock sample/);
  for (const value of [undefined,1,Promise.resolve(true)]) {
    await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>3077,()=>value),/explicit boolean/);
  }
  await rejects(()=>patchBackYardScripts(patchState,patchInput,patchRequest,()=>3077,()=>{throw new Error("load exploded");}),/load exploded/);
  equal(patchState.stamps,[0,1,2,3,4,5,6,7]);
});
await test("native copied-trait matching discards modifiers and preserves don't-care and bitset branches", () => {
  for (const [base,expected] of [[0,0],[75,68],[76,69],[80,74],[100,100],[200,0],[-1,50]]) {
    equal(matchBehaviorTrait({...barkingConfidence,base,modifier:900},100,75),expected);
  }
  for (const flag12 of [1,128,255]) {
    equal(matchBehaviorTrait({...barkingConfidence,base:4,flag12},100,75),100);
    equal(matchBehaviorTrait({...barkingConfidence,base:8,flag12},100,75),0);
    equal(matchBehaviorTrait({...barkingConfidence,base:-1,flag12},100,75),50);
  }
  equal(matchBehaviorTrait(barkingConfidence,-1,0),50);
  equal(matchBehaviorTrait({...barkingConfidence,field08:24},100,75),80);
  equal(barkingConfidence.modifier,0);
});
await test("native copied-trait overlap wraps arithmetic and rejects native IDIV faults", async () => {
  equal(matchBehaviorTrait({...barkingConfidence,field08:-77},100,75),2100);
  equal(matchBehaviorTrait({...barkingConfidence,base:-2147483648},0,0),100);
  await rejects(()=>matchBehaviorTrait({...barkingConfidence,field08:-76},100,75),/division/);
  await rejects(()=>matchBehaviorTrait({...barkingConfidence,base:536870912,field08:-2},0,0),/division/);
  for (const trait of [null,{}, {...barkingConfidence,base:1.5},{...barkingConfidence,field08:NaN},
    {...barkingConfidence,flag12:256}]) {
    await rejects(()=>matchBehaviorTrait(trait,100,75),/Trait matching/);
  }
  await rejects(()=>matchBehaviorTrait(barkingConfidence,0x80000000,75),/Trait matching/);
});
await test("distant barking rejects each event gate without touching targets, priority, confidence or random", () => {
  for (const [patch,reason] of [
    [{petField4900:0},"pet-field-4900"],[{age:5},"newborn"],[{age:6},"infant"],[{age:11},"infant"],
    [{searchContext:3},"search-context"],[{adjective1:0},"adjective-1"],
    [{shellFlag2b:true},"shell-flag-2b"],[{shellField30:0},"shell-field-30"],
    [{okayToDoStuff:false},"not-okay-to-do-stuff"],[{eventName:12},"event"],
    [{stimulusName:"distantdog"},"stimulus-name"],[{stimulusName:"DistantDogX"},"stimulus-name"]]) {
    equal(distantDogBarkingFilter({...barkingInput,...patch},barkingConfidence,unexpectedSample,unexpectedSample),
      {eligible:false,filterValue:0,priority:null,clearTargets:false,reason,confidence:barkingConfidence,draw:null});
  }
});
await test("distant barking clears targets and writes priority before strict confidence and random rejection", () => {
  const weak=distantDogBarkingFilter(barkingInput,{...barkingConfidence,base:75},unexpectedSample,unexpectedSample);
  equal([weak.reason,weak.filterValue,weak.priority,weak.clearTargets,weak.draw],["confidence",0,98,true,null]);
  const accepted=distantDogBarkingFilter(barkingInput,barkingConfidence,unexpectedSample,()=>0);
  equal(accepted,{eligible:true,filterValue:74,priority:98,clearTargets:true,reason:null,
    confidence:barkingConfidence,draw:0});
  assert(accepted.confidence!==barkingConfidence,"Shared confidence state");
  for (const age of [12,100]) {
    equal(distantDogBarkingFilter({...barkingInput,age,shellField30:-1},barkingConfidence,unexpectedSample,()=>0).eligible,true);
  }
  const zeroMatch=distantDogBarkingFilter(barkingInput,{...barkingConfidence,base:200},unexpectedSample,()=>0);
  equal([zeroMatch.eligible,zeroMatch.reason,zeroMatch.priority],[false,"confidence-match",98]);
});
await test("distant barking checks every raw random sample with strict mapped-confidence comparison", () => {
  let calls=0;
  for (let sample=0; sample<32768; sample++) {
    const result=distantDogBarkingFilter(barkingInput,barkingConfidence,unexpectedSample,()=>{calls++;return sample;});
    const draw=Math.floor(sample/4)%100;
    equal([result.draw,result.eligible,result.filterValue],[draw,draw<80,draw<80?74:0]);
  }
  equal(calls,32768);
});
await test("distant barking preserves sequential source decay but match uses the unmodified base", () => {
  let calls=0;
  const source=Object.freeze({...barkingConfidence,modifier:12});
  const result=distantDogBarkingFilter(barkingInput,source,()=>{calls++;return 61200;},()=>356);
  equal([calls,result.filterValue,result.confidence.modifier,result.confidence.stamp],[4,74,11,7200]);
  equal(source.modifier,12);
  let index=0;
  const samples=[0,0,61200,0];
  const later=distantDogBarkingFilter(barkingInput,{...source,base:60,modifier:20},
    ()=>samples[index++],()=>316);
  equal([index,later.reason,later.draw,later.confidence.modifier,later.confidence.stamp],[4,"random",79,19,7200]);
  let weakCalls=0;
  const weak=distantDogBarkingFilter(barkingInput,{...source,base:64},()=>{weakCalls++;return 61200;},unexpectedSample);
  equal([weakCalls,weak.reason,weak.confidence.modifier],[2,"confidence",11]);
});
await test("distant barking validates explicit observations and propagates clock and random failures", async () => {
  for (const patch of [{age:101},{age:NaN},{petField4900:32768},{searchContext:0.5},{adjective1:null},
    {shellFlag2b:0},{shellField30:Infinity},{okayToDoStuff:1},{eventName:"13"},{stimulusName:null},
    {stimulusName:"DistantDog\0suffix"}]) {
    await rejects(()=>distantDogBarkingFilter({...barkingInput,...patch},barkingConfidence,unexpectedSample,()=>0),/Distant barking/);
  }
  await rejects(()=>distantDogBarkingFilter(barkingInput,{...barkingConfidence,field08:undefined},unexpectedSample,()=>0),/Distant barking/);
  await rejects(()=>distantDogBarkingFilter(barkingInput,{...barkingConfidence,period:0},unexpectedSample,()=>0),/Behavior value/);
  await rejects(()=>distantDogBarkingFilter(barkingInput,barkingConfidence,unexpectedSample,()=>32768),/rand sample/);
  await rejects(()=>distantDogBarkingFilter(barkingInput,{...barkingConfidence,modifier:1},()=>-1,()=>0),/clock sample/);
});
await test("distant barking execution preserves noninitial status and handles blocked or failed patch requests", () => {
  for (const status of [-2147483648,-1,1,2,3,4,5,2147483647]) {
    equal(distantDogBarkingPlan(status,0,1,unexpectedSample),
      {status:status===3||status===4?5:status,patchRequest:null,plan:null});
  }
  equal(distantDogBarkingPlan(0,1,1,unexpectedSample),{status:5,patchRequest:null,plan:null});
  let calls=0;
  for (const adjective1 of [0,1,2]) {
    const result=distantDogBarkingPlan(0,-1,adjective1,request=>{
      calls++;equal(request,{script:adjective1===1?"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp":"none",flag:false});
      return false;
    });
    equal([result.status,result.plan],[5,null]);
  }
  equal(calls,3);
});
await test("distant barking successful patch projects exact plan and side effects without advancing token status", async () => {
  const result=distantDogBarkingPlan(0,0,1,request=>{request.script="changed";return true;});
  equal(result,{status:0,patchRequest:{script:"\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp",flag:false},
    plan:{planIndex:53,parameters:[100000,0,0],tokenFlag138:1,copyPetField3ce0:true,detachSprites:[-1,666]}});
  result.plan.parameters[0]=1;
  equal(distantDogBarkingPlan(0,0,1,()=>true).plan.parameters[0],100000);
  for (const returned of [undefined,null,1,"true",Promise.resolve(true)]) {
    await rejects(()=>distantDogBarkingPlan(0,0,1,()=>returned),/explicit boolean/);
  }
  await rejects(()=>distantDogBarkingPlan(0,NaN,1,()=>true),/signed/);
  await rejects(()=>distantDogBarkingPlan(0,0,1,()=>{throw new Error("Patch failed");}),/Patch failed/);
});
await test("native behavior name-table order retains all 22 distinct labels", () => {
  equal(BEHAVIOR_TRAIT_NAMES.join(","),
    "Liveliness,Playfulness,Independence,Confidence,Naughtiness,Acrobaticness,Patience,Kindness,Nurturing,Finickiness,Intelligence,Messiness,Quirkiness,Insanity,Constitution,Metabolism,Dogginess,LoveDestiny,Fertility,LoveLoyalty,Libido,OffspringSex");
  equal(new Set(BEHAVIOR_TRAIT_NAMES).size, 22);
  assert(Object.isFrozen(BEHAVIOR_TRAIT_NAMES), "Trait label table is mutable");
});
await test("native DataValue update preserves the 17ms clock and strict stamp boundary", () => {
  for (const [milliseconds, tick, updated, stamp] of [[0,0,false,0],[16,0,false,0],[17,1,true,3601],
    [61199,3599,true,7199],[61200,3600,true,7200]]) {
    const result = stepBehaviorValue(traitState, () => milliseconds);
    equal([result.tick,result.updated,result.state.stamp], [tick,updated,stamp]);
    equal(result.state.modifier, tick >= 3600 ? 11 : 12);
  }
  equal(stepBehaviorValue({...traitState,stamp:3600},()=>61200).updated, false);
  equal(stepBehaviorValue({...traitState,stamp:3600},()=>61217).state.stamp, 7201);
});
await test("native trait modifier decay moves both signs toward zero without clamping the base", () => {
  for (const modifier of [-12,12]) {
    for (const steps of [1,11,12,13,100]) {
      const result = stepBehaviorValue({...traitState,modifier},()=>steps*3600*17);
      const expected = Math.sign(modifier)*Math.max(0,12-steps);
      equal(result.state.modifier, expected);
      equal(result.value, 50+expected);
      equal(result.steps, steps);
    }
  }
  equal(stepBehaviorValue({...traitState,base:100,modifier:12},()=>61200).value,111);
});
await test("trait bypass and zero modifiers do not read the clock or share input state", () => {
  const never = () => { throw new Error("Unexpected clock read"); };
  for (const flag12 of [1,128,255]) {
    const state=Object.freeze({...traitState,flag12});
    const result=stepBehaviorValue(state,never);
    equal(result,{state,value:62,tick:null,steps:0,updated:false});
    assert(result.state!==state,"Returned source object");
  }
  equal(stepBehaviorValue({...traitState,modifier:0},never).tick,null);
  const state=Object.freeze({...traitState});
  const result=stepBehaviorValue(state,()=>61200);
  result.state.modifier=99;
  equal(state.modifier,12);
  equal(stepBehaviorValue(state,()=>61200).state.modifier,11);
});
await test("native zero-step updates advance the stamp rather than accumulating elapsed time", () => {
  const first=stepBehaviorValue(traitState,()=>17);
  equal([first.state.modifier,first.state.stamp,first.steps],[12,3601,0]);
  const held=stepBehaviorValue(first.state,()=>3601*17);
  equal([held.updated,held.state.stamp],[false,3601]);
  const later=stepBehaviorValue(held.state,()=>3602*17);
  equal([later.state.modifier,later.state.stamp,later.steps],[12,7202,0]);
});
await test("native trait update retains unsigned clock/stamp wrap and signed integer edges", () => {
  const last=stepBehaviorValue({...traitState,period:1,stamp:252645134},()=>0xffffffff);
  equal([last.tick,last.state.stamp,last.steps],[252645135,252645195,0]);
  equal(stepBehaviorValue(last.state,()=>0).updated,false);
  equal(stepBehaviorValue({...traitState,period:71582788},()=>1700).state.stamp,84);
  equal(stepBehaviorValue({...traitState,base:0x7fffffff,modifier:1,flag12:1},()=>0).value,-0x80000000);
  equal(stepBehaviorValue({...traitState,modifier:-0x80000000},()=>17).state.modifier,0);
});
await test("trait update clock conversion matches unsigned native multiplication across sample domain", () => {
  for (let milliseconds=0;milliseconds<=100000;milliseconds++) {
    const tick=Number((BigInt(milliseconds)*0xf0f0f0f1n)>>36n);
    equal(stepBehaviorValue({...traitState,stamp:0xffffffff},()=>milliseconds).tick,tick);
  }
});
await test("malformed trait values and clock failures surface without mutating source state", async () => {
  for (const patch of [{base:NaN},{modifier:1.5},{period:0},{period:-1},{period:71582789},
    {stamp:-1},{stamp:0x100000000},{flag12:true},{flag12:256}]) {
    await rejects(()=>stepBehaviorValue({...traitState,...patch},()=>0),/Behavior value/);
  }
  await rejects(()=>stepBehaviorValue(null,()=>0),/Behavior value/);
  await rejects(()=>stepBehaviorValue(traitState,null),/Behavior value/);
  for (const milliseconds of [-1,0x100000000,NaN,1.5]) {
    await rejects(()=>stepBehaviorValue(traitState,()=>milliseconds),/Behavior clock/);
  }
  const failure = new Error("Explicit clock failure");
  let caught;
  try { stepBehaviorValue(traitState,()=>{throw failure;}); } catch (cause) { caught=cause; }
  assert(caught===failure,"Clock error was swallowed");
  equal(traitState,{base:50,modifier:12,period:60,stamp:0,flag12:0});
});
await test("native trait read updates source first and returns the separately updated local value", () => {
  let calls = 0;
  const result = readBehaviorTrait(traitState, () => { calls++; return 61200; });
  equal(result, {
    value: 60, usedDefault: false,
    source: {state: {...traitState,modifier:11,stamp:7200},value:61,tick:3600,steps:1,updated:true},
    local: {state: {...traitState,modifier:10,stamp:7200},value:60,tick:3600,steps:1,updated:true},
  });
  equal(calls, 2);
  for (const modifier of [-12,12]) {
    const signed = readBehaviorTrait({...traitState,modifier},()=>61200);
    equal([signed.source.state.modifier,signed.local.state.modifier],
      [Math.sign(modifier)*11,Math.sign(modifier)*10]);
    equal(signed.value, 50+Math.sign(modifier)*10);
  }
});
await test("trait assignment copies period and value fields but not a held source stamp", () => {
  const state = {...traitState,base:27,modifier:10,period:5,stamp:0xffffffff};
  let calls = 0;
  const result = readBehaviorTrait(state,()=>[0,5100][calls++]);
  equal(result.source,{state,value:37,tick:0,steps:0,updated:false});
  equal(result.local,{state:{...state,modifier:9,stamp:600},value:36,tick:300,steps:1,updated:true});
  equal(calls,2);
});
await test("trait read preserves zero, one and two clock-call gates", () => {
  for (const [modifier,flag12,milliseconds,expectedCalls] of [
    [0,0,61200,0],[12,1,61200,0],[-12,255,61200,0],
    [1,0,61200,1],[-1,0,61200,1],[-0x80000000,0,17,1],
    [12,0,0,2],[12,0,17,2],[12,0,61200,2],
  ]) {
    let calls=0;
    const result=readBehaviorTrait({...traitState,modifier,flag12},()=>{
      assert(++calls<=expectedCalls,"Unexpected extra clock read");
      return milliseconds;
    });
    equal(calls,expectedCalls);
    if (expectedCalls<2) equal([result.local.tick,result.local.state.stamp],[null,0]);
    if (expectedCalls===1) equal([result.source.state.modifier,result.local.state.modifier,result.value],[0,0,50]);
  }
});
await test("explicitly absent descriptor constructs the native default without reading a clock", async () => {
  const result=readBehaviorTrait(null,()=>{throw new Error("Unexpected default clock read");});
  const state={base:50,modifier:0,period:60,stamp:0,flag12:0};
  const update={state,value:50,tick:null,steps:0,updated:false};
  equal(result,{value:50,usedDefault:true,source:update,local:update});
  for (const invalid of [undefined,{},false,0,{...traitState,period:0}]) {
    await rejects(()=>readBehaviorTrait(invalid,()=>0),/Behavior value/);
  }
  await rejects(()=>readBehaviorTrait(null,null),/Behavior value/);
});
await test("trait read consumes distinct clock samples in order including native rollover", () => {
  for (const [samples,expected] of [
    [[17,61200],[12,3601,11,7200,61]],
    [[61200,122400],[11,7200,9,10800,59]],
    [[61200,0],[11,7200,11,0,61]],
    [[0xffffffff,0],[1,252645195,1,0,51]],
  ]) {
    let calls=0;
    const state=samples[0]===0xffffffff ? {...traitState,modifier:1,period:1,stamp:252645134} : traitState;
    const result=readBehaviorTrait(state,()=>samples[calls++]);
    const actual=[result.source.state.modifier,result.source.state.stamp,
      result.local.state.modifier,result.local.state.stamp,result.value];
    equal(actual,expected);
    equal(calls,2);
  }
});
await test("trait reads keep source, local and caller state independent across repeated reads", () => {
  const input=Object.freeze({...traitState});
  const first=readBehaviorTrait(input,()=>61200);
  const repeated=readBehaviorTrait(input,()=>61200);
  equal(first,repeated);
  const subsequent=readBehaviorTrait(first.source.state,()=>61200);
  equal([subsequent.source.state.modifier,subsequent.local.state.modifier,subsequent.value],[11,10,60]);
  first.local.state.modifier=999;
  equal(first.source.state.modifier,11);
  first.source.state.base=1;
  equal(repeated.source.state.base,50);
  equal(input,traitState);
  equal(readBehaviorTrait({...traitState,base:0x7fffffff,modifier:1,flag12:128},()=>0).value,-0x80000000);
});
await test("trait read propagates second-clock failures without partially mutating its caller", async () => {
  const input=Object.freeze({...traitState});
  let calls=0, caught;
  const failure=new Error("Local clock unavailable");
  try {
    readBehaviorTrait(input,()=>{
      if (++calls===2) throw failure;
      return 61200;
    });
  } catch (cause) { caught=cause; }
  assert(caught===failure,"Local clock failure was hidden");
  equal(calls,2);
  equal(input,traitState);
  for (const bad of [-1,NaN,1.5,0x100000000]) {
    let index=0;
    await rejects(()=>readBehaviorTrait(input,()=>[61200,bad][index++]),/Behavior clock/);
  }
});
await test("native range mapping retains endpoint order and does not clamp outlying trait values", () => {
  for (const [value,first,last,expected] of [
    [0,10,30,10],[100,10,30,30],[0,30,10,30],[100,30,10,10],
    [50,1000,0,500],[-25,10,30,5],[125,10,30,35],[125,30,10,5],
    [0x7fffffff,7,7,7],[-0x80000000,-8,-8,-8],
  ]) equal(map0To100ToRange(value,first,last),expected);
});
await test("native 53-bit range mapping keeps truncation quirks instead of simplified interpolation", () => {
  equal(map0To100ToRange(58,0,100),57);
  equal(map0To100ToRange(34,100,0),65);
  equal(map0To100ToRange(35,100,0),64);
  equal(map0To100ToRange(80,100,0),19);
  equal(map0To100ToRange(41,100,0),59);
  equal(map0To100ToRange(29,100,0),71);
});
await test("range mapping wraps the signed span and converts the offset before adding the lower endpoint", () => {
  equal(map0To100ToRange(50,-0x80000000,0x7fffffff),-0x80000000);
  equal(map0To100ToRange(100,-0x80000000,0x7fffffff),0x7fffffff);
  equal(map0To100ToRange(0x7fffffff,1,0x7fffffff),966367641);
  equal(map0To100ToRange(-0x80000000,-0x80000000,0x7fffffff),-2126008812);
});
await test("trait range mapping uses the final local read and preserves clock gates even for equal endpoints", () => {
  const state=Object.freeze({...traitState});
  let calls=0;
  const result=mapTraitToRange(state,2,7,()=>{calls++;return 61200;});
  equal([result.value,result.trait.value,result.trait.source.state.modifier,calls],[5,60,11,2]);
  equal(state,traitState);
  calls=0;
  equal(mapTraitToRange(state,7,7,()=>{calls++;return 61200;}).value,7);
  equal(calls,2);
  calls=0;
  equal(mapTraitToRange({...state,modifier:1},10,30,()=>{calls++;return 61200;}).value,20);
  equal(calls,1);
  const defaulted=mapTraitToRange(null,10,30,()=>{throw new Error("Unexpected default clock read");});
  equal([defaulted.value,defaulted.trait.usedDefault],[20,true]);
});
await test("invalid range inputs fail explicitly without consuming clocks or swallowing read errors", async () => {
  for (const invalid of [null,undefined,NaN,Infinity,"50",1.5,-0x80000001,0x80000000]) {
    for (let index=0;index<3;index++) {
      const args=[50,0,100]; args[index]=invalid;
      await rejects(()=>map0To100ToRange(...args),/Range mapping/);
    }
    for (const endpoints of [[invalid,100],[0,invalid]]) {
      await rejects(()=>mapTraitToRange(traitState,...endpoints,()=>{
        throw new Error("Unexpected clock read");
      }),/Range mapping/);
    }
  }
  await rejects(()=>mapTraitToRange(undefined,0,100,()=>0),/Behavior value/);
  let calls=0,caught;
  const failure=new Error("Mapping local clock failed");
  try {
    mapTraitToRange(traitState,0,100,()=>{
      if (++calls===2) throw failure;
      return 61200;
    });
  } catch (cause) { caught=cause; }
  assert(caught===failure,"Trait read failure was hidden by range mapping");
  equal(calls,2);
});
function rememberSprite(personality, sprite, bias = 0) {
  const matrix = personality.associations, index = matrix.values.length;
  matrix.values.push(bias); matrix.timestamps.push(0);
  matrix.spriteKeys.push({ id: sprite.id, guidHex: sprite.kind === "pet" ? sprite.guidHex : "0".repeat(32), indices: [index] });
}
function relationshipCase(samples = []) {
  const sample = createTugProbeSample();
  let used = 0;
  const world = { getShell: () => null, getAdjective: (sprite, index) => sprite.adjectives[index],
    getEmptySprite: () => sample.sprites.empty, mapTraitToRange: () => 30 };
  const nextRandom = () => { assert(used < samples.length, "Unexpected relationship random draw"); return samples[used++]; };
  return { ...sample, world, nextRandom, run: (sprite, suppress = false) =>
    getSpriteRelationship(sample.personality, sprite, suppress, world, nextRandom, () => sample.milliseconds) };
}
const affinityRow = (guidHex, flag20 = 0) => ({ guidHex, field10: 2, field14: -4, field18: 3, field1c: 7, flag20 });
await test("familiarity matches pets by GUID alone and objects by class alone, without requiring links", () => {
  const value = relationshipCase(), { partner, toy } = value.sprites, matrix = value.personality.associations;
  matrix.spriteKeys.push({ id: 999, guidHex: partner.guidHex, indices: [] });
  equal(knowsSprite(matrix, partner), true);
  equal(knowsSprite(matrix, { ...partner, guidHex: "f".repeat(32) }), false);
  matrix.spriteKeys.push({ id: toy.id, guidHex: "f".repeat(32), indices: [] });
  equal(knowsSprite(matrix, toy), true);
  equal(knowsSprite(matrix, null), false);
  equal(knowsSprite(matrix, { kind: "empty", id: toy.id }), true);
});
await test("affinity alone never makes a sprite familiar and empty-row familiarity does not hide division faults", async () => {
  const value = relationshipCase(), partner = value.sprites.partner, matrix = value.personality.associations;
  matrix.affinities.push(affinityRow(partner.guidHex));
  equal(knowsSprite(matrix, partner), false);
  equal(knowsSprite(matrix, { kind: "empty" }), false);
  matrix.spriteKeys.push({ id: partner.id, guidHex: partner.guidHex, indices: [] });
  await rejects(() => value.run(partner), /divide by zero/);
  await rejects(() => knowsSprite(matrix, { kind: "empty" }), /class ID/);
});
await test("affinity lookup selects the first GUID and switches pairs on any nonzero byte", () => {
  const guid = "ab".repeat(16);
  for (const flag of [0,1,128,255]) {
    const rows = [affinityRow(guid, flag), { ...affinityRow(guid), field10: 99 }], before = JSON.stringify(rows);
    equal(lookupSpriteAffinity(rows, guid.toUpperCase()), { found: true, index: 0,
      type: flag ? 3 : 2, modifier: flag ? 7 : -4, temporary: !!flag });
    equal(JSON.stringify(rows), before);
  }
  equal(lookupSpriteAffinity([], guid), { found: false, index: null, type: 1, modifier: 0, temporary: false });
});
await test("affinity lookup rejects malformed rows and oversized collections instead of defaulting", async () => {
  const guid = "a".repeat(32);
  for (const rows of [undefined, [null], [{ ...affinityRow(guid), flag20: 256 }],
    [{ ...affinityRow(guid), field18: NaN }], Array(65537).fill(affinityRow(guid))]) {
    await rejects(() => lookupSpriteAffinity(rows, guid), /Affinity lookup/);
  }
  await rejects(() => lookupSpriteAffinity([], "invalid"), /Affinity lookup/);
});
await test("sprite attitude projection returns raw preference, not the tug overlap score", () => {
  const value = relationshipCase(), partner = value.sprites.partner;
  rememberSprite(value.personality, partner, -1);
  const raw = projectSpriteAttitude(value.personality.associations, partner, null, unexpectedSample);
  equal([raw.value, raw.similarity, raw.association.value, Object.hasOwn(raw, "score")], [49,50,-1,false]);
  equal(matchSpriteAttitude(value.personality.associations, partner, null, 100, 100, unexpectedSample).score, 50);
  for (const target of [null, { kind: "empty" }]) {
    equal(projectSpriteAttitude(value.personality.associations, target, null, unexpectedSample).value, 50);
  }
});
await test("trainable treats use ordered adjective 11 >=90, adjective 2 !=5, and adjective 12 ==100", () => {
  const toy = createTugProbeSample().sprites.toy;
  for (const [a,b,c,expected,indices] of [[89,35,100,false,[11]],[90,5,100,false,[11,2]],
    [90,35,99,false,[11,2,12]],[90,35,100,true,[11,2,12]],[100,35,101,false,[11,2,12]]]) {
    const reads = [], values = { 11: a, 2: b, 12: c };
    equal(isTrainableTreat(toy, (_sprite, index) => { reads.push(index); return values[index]; }), expected);
    equal(reads, indices);
  }
  equal(isTrainableTreat(null, unexpectedSample), false);
});
await test("unknown pet relationships use neutral defaults without shell, affinity, adjective or random reads", () => {
  const value = relationshipCase(); value.world.getShell = unexpectedSample;
  delete value.personality.associations.affinities;
  const result = value.run(value.sprites.partner);
  equal([result.field00,result.known,result.field08,result.field0c,result.calls,result.events], [50,false,1,0,[],[]]);
});
await test("known pet relationships combine raw association preference with independently selected affinity", () => {
  const value = relationshipCase(), partner = value.sprites.partner;
  rememberSprite(value.personality, partner, 20);
  value.personality.associations.affinities.push(affinityRow(partner.guidHex, 255));
  const result = value.run(partner);
  equal([result.field00,result.known,result.field08,result.field0c,result.affinity.temporary], [70,true,3,7,true]);
  value.personality.associations.spriteKeys[0].id = 999;
  equal(value.run(partner).field00, 50);
});
await test("known object relationships use the sprite descriptor but never pet affinities or novelty chance", () => {
  const value = relationshipCase(), toy = value.sprites.toy;
  rememberSprite(value.personality, toy, 10); delete value.personality.associations.affinities;
  const result = value.run(toy);
  equal([result.field00,result.known,result.field08,result.affinity,result.events], [60,true,1,null,[]]);
  assert(result.attitude.comparison !== null, "Object descriptor was skipped");
});
await test("shell overrides reset values without clearing known status and repeat both pointer reads", () => {
  const value = relationshipCase(), toy = value.sprites.toy;
  rememberSprite(value.personality, toy, 30);
  value.world.getShell = () => ({ flag2b: 1 });
  const result = value.run(toy);
  equal([result.known,result.field00,result.attitude,result.events], [true,50,null,[]]);
  equal(result.calls.map(call => call.name), ["getShell","getShell","getAdjective","getShell","getShell"]);
});
await test("a shell override changing between checks can request novelty even while known remains true", () => {
  const value = relationshipCase([0]), toy = value.sprites.toy;
  rememberSprite(value.personality, toy);
  const shells = [{}, { flag2b: 1 }, {}, { flag2b: 0 }];
  value.world.getShell = () => shells.shift();
  const result = value.run(toy);
  equal([result.known,result.field00,result.events.length,shells.length], [true,50,1,0]);
});
await test("suppressed unknown and null relationships avoid novelty, while unsupported null dereferences fail explicitly", async () => {
  const value = relationshipCase(); value.world.getShell = unexpectedSample;
  equal(value.run(null, true).field00, 50);
  equal(value.run(value.sprites.toy, true).events, []);
  value.world.getShell = () => null;
  await rejects(() => value.run(null), /dereference a null target/);
  value.world.getShell = () => ({ flag2b: 1 });
  equal(value.run(null).events, []);
});
await test("trainable treats and adjective-2 category twelve suppress novelty before any chance draw", () => {
  const value = relationshipCase(), toy = value.sprites.toy;
  Object.assign(toy.adjectives, { 11: 90, 2: 35, 12: 100 });
  value.world.getShell = unexpectedSample;
  equal(value.run(toy).events, []);
  Object.assign(toy.adjectives, { 11: -1, 2: 12 });
  value.world.getShell = () => null;
  equal(value.run(toy).calls.map(call => call.name), ["getAdjective","getShell","getAdjective"]);
});
await test("novelty uses Confidence mapped 50 to 10 and records event 22 without learning or dispatching", () => {
  for (const [raw, count] of [[116,1],[120,0]]) {
    const value = relationshipCase([raw]), before = JSON.stringify(value.personality), toy = value.sprites.toy;
    const result = value.run(toy), mapping = result.calls.find(call => call.name === "mapTraitToRange");
    equal(mapping.args, [3,50,10]); equal(result.events.length, count);
    if (count) {
      equal(result.events[0].eventName, 22);
      assert(result.events[0].primary === toy && result.events[0].secondary === value.sprites.empty, "Event identities changed");
    }
    equal(JSON.stringify(value.personality), before);
  }
});
await test("relationship errors surface missing queries, disappearing shells and invalid event singletons", async () => {
  const value = relationshipCase([0]);
  rememberSprite(value.personality, value.sprites.partner);
  delete value.world.getShell;
  await rejects(() => value.run(value.sprites.partner), /world query getShell/);
  let read = 0; value.world.getShell = () => ++read === 1 ? {} : null;
  await rejects(() => value.run(value.sprites.partner), /second read/);
  value.world.getShell = () => null; value.world.getEmptySprite = () => value.sprites.toy;
  await rejects(() => value.run(value.sprites.toy), /EmptySprite singleton/);
});
await test("relationship-memory probe projects repeated unknown-object events on the shared stream without mutation", () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, useRelationshipMemory: true, randomSequence: [0,0] });
  const before = JSON.stringify(sample), result = probeTugGoal(sample);
  equal([result.filterValue,result.priority,result.randomSamples,result.relationshipEvaluations.length,result.noveltyEvents.length],
    [534,98,[0,0],2,2]);
  equal(result.noveltyEvents.map(event => [event.eventName,event.primary.id,event.secondary.kind]),
    [[22,100,"empty"],[22,101,"empty"]]);
  equal(JSON.stringify(sample), before);
});
await test("nearby memory evaluation uses separate actor and partner personalities before repeated feeling reads", () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, useRelationshipMemory: true, eventName: 19,
    primary: null, secondary: "partner", randomSequence: [0,0] });
  sample.observations.forwardRelationship08 = 3; sample.observations.reverseRelationship08 = 3;
  const result = probeTugGoal(sample);
  equal([result.filterValue,result.randomSamples,result.noveltyEvents.length], [85,[0,0],1]);
  equal(result.relationshipEvaluations.map(entry => [entry.reader,entry.target]), [[1,2],[2,1],[1,2],[1,100],[1,2]]);
});
await test("active affinity pairs affect range gates only after familiarity and preserve a found toy on rejection", () => {
  const sample = createTugProbeSample(), partner = sample.sprites.partner;
  Object.assign(sample, { useNativeWillingness: true, useRelationshipMemory: true, eventName: 19,
    primary: null, secondary: "partner", randomSequence: [0,0] });
  const row = affinityRow(partner.guidHex, 1);
  sample.personality.associations.affinities.push(row);
  equal(probeTugGoal(sample).filterValue, 85);
  rememberSprite(sample.personality, partner);
  let result = probeTugGoal(sample);
  equal([result.reason,result.primary.id,result.priority], ["relationship-field08-range",100,null]);
  row.flag20 = 0; result = probeTugGoal(sample);
  equal(result.passedGates, true);
});
await test("memory willingness reads raw preference 49 rather than its tug score 50", () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, useRelationshipMemory: true, eventName: 19,
    primary: null, secondary: "partner", randomSequence: [0,0] });
  rememberSprite(sample.personality, sample.sprites.partner, -1);
  const result = probeTugGoal(sample);
  equal([result.reason,result.randomSamples,result.relationshipEvaluations[0].field00], ["relationship-not-okay",[0,0],49]);
});
await test("relationship descriptor decay survives rejection before the first tug score comparison", () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, useRelationshipMemory: true, randomSequence: [0], milliseconds: 1020 });
  rememberSprite(sample.personality, sample.sprites.toy, -100);
  Object.assign(sample.personality.spriteDescriptor[8], { base: 50, field08: 99, modifier: 10, period: 1 });
  sample.sprites.toy.adjectives[8] = 100;
  const result = probeTugGoal(sample);
  equal([result.reason,result.targetMatches.length,result.spriteDescriptor[8].modifier,sample.personality.spriteDescriptor[8].modifier],
    ["primary-not-okay",0,9,10]);
});
await test("world factories share owned descriptor state across relationship and tug comparisons in both directions", () => {
  const value = tugCase(20), decays = [];
  rememberSprite(value.personality, value.input.primary); rememberSprite(value.personality, value.input.secondary);
  Object.assign(value.personality.spriteDescriptor[8], { base: 50, field08: 99, modifier: 10, period: 1 });
  value.input.primary.adjectives[8] = 100; value.input.secondary.adjectives[8] = 100;
  let clock = 0; value.nextMilliseconds = () => (clock += 1020);
  const world = value.world;
  value.world = state => ({ ...world, feelOkay: sprite => {
    const result = getSpriteRelationship(state, sprite, false, { getShell: () => null,
      getAdjective: world.getAdjective }, unexpectedSample, value.nextMilliseconds);
    state.spriteDescriptor = result.spriteDescriptor; decays.push(result.spriteDescriptor[8].modifier);
    return true;
  } });
  const result = filterTug(value);
  equal(decays, [9,7]);
  equal(result.targetMatches.map(entry => entry.match.comparison.receiver[8].modifier), [8,6]);
  equal([result.spriteDescriptor[8].modifier,value.personality.spriteDescriptor[8].modifier], [6,10]);
});
await test("memory novelty retains Confidence source updates and rejects missing reverse memories or invalid modes", async () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, useRelationshipMemory: true, randomSequence: [0,0], milliseconds: 1020 });
  Object.assign(sample.personality.confidence, { modifier: 10, period: 1 });
  const result = probeTugGoal(sample);
  equal(result.noveltyReads.map(read => read.trait.source.state.modifier), [9,9]);
  equal(sample.personality.confidence.modifier, 10);
  Object.assign(sample, { eventName: 19, primary: null, secondary: "partner" });
  delete sample.relationshipPersonalities.partner;
  await rejects(() => probeTugGoal(sample), /Missing relationship personality/);
  sample.useNativeWillingness = false;
  await rejects(() => probeTugGoal(sample), /requires native willingness/);
  sample.useRelationshipMemory = "true";
  await rejects(() => probeTugGoal(sample), /boolean/);
  const factory = tugCase(); factory.world = () => null;
  await rejects(() => filterTug(factory), /world factory/);
});
function willingnessCase(samples = []) {
  const { actor, toy, cursor, partner } = createTugProbeSample().sprites;
  const world = { getBiorhythm: (_sprite, index) => index === 3 ? 0 : 50,
    getTraitValue: () => 0, relationshipField00: () => 50, getEmotion: () => 0,
    getCursor: () => cursor, getAdjective: (sprite, index) => sprite.adjectives[index],
    meetsFoodRequirement: () => true, predicate20: () => false, predicate1c: () => false };
  let used = 0;
  const nextRandom = () => {
    assert(used < samples.length, "Unexpected willingness random draw");
    return samples[used++];
  };
  return { actor, toy, cursor, partner, world, gates: createPetWillingness(actor, world, nextRandom) };
}
await test("native percent chance preserves all raw MSVCRT buckets and never skips deterministic thresholds", () => {
  for (const percent of [-1, 0, 10, 25, 50, 90, 99, 100, 101]) {
    let accepted = 0, calls = 0;
    for (let raw = 0; raw < 32768; raw++) {
      const sample = samplePercentChance(percent, () => { calls++; return raw; });
      equal(sample.draw, Math.floor(raw / 4) - 100 * Math.floor(raw / 400));
      accepted += Number(sample.passed);
    }
    const threshold = Math.min(100, Math.max(0, percent));
    equal([accepted, calls], [328 * Math.min(threshold, 92) + 324 * Math.max(0, threshold - 92), 32768]);
  }
});
await test("native percent chance rejects malformed inputs and propagates provider failures", async () => {
  for (const percent of [NaN, 1.5, 2147483648, undefined]) {
    await rejects(() => samplePercentChance(percent, unexpectedSample), /signed threshold/);
  }
  for (const raw of [-1, 32768, 1.5, NaN, undefined]) {
    await rejects(() => samplePercentChance(50, () => raw), /MSVCRT/);
  }
  await rejects(() => samplePercentChance(0, undefined), /provider/);
  await rejects(() => samplePercentChance(100, unexpectedSample), /Unexpected/);
});
await test("general willingness reads biorhythms 0,1,3 before all three independent chance decisions", () => {
  const value = willingnessCase([80, 0, 0]);
  value.world.getBiorhythm = (_sprite, index) => index === 3 ? 50 : 20;
  equal(value.gates.amIOKToDoStuff(), false);
  equal(value.gates.calls.map(call => call.name), ["amIOKToDoStuff", "getBiorhythm", "getBiorhythm", "getBiorhythm",
    "percentChance", "percentChance", "percentChance"]);
  equal(value.gates.calls.filter(call => call.name === "getBiorhythm").map(call => call.args), [["actor",0],["actor",1],["actor",3]]);
  equal(value.gates.calls.filter(call => call.name === "percentChance").map(call => [call.percent, call.passed]),
    [[20,false],[20,true],[50,true]]);
});
await test("general willingness preserves strict 20 and 50 boundaries without short-circuiting later checks", () => {
  for (const [index, input, samples, expected] of [[0,20,[80],false],[0,21,[],true],[1,20,[76],true],
    [1,0,[0],false],[3,49,[],true],[3,50,[200],false],[3,50,[196],true],[3,100,[0],false],
    [3,2147483647,[0],false]]) {
    const value = willingnessCase(samples);
    value.world.getBiorhythm = (_sprite, channel) => channel === index ? input : channel === 3 ? 0 : 50;
    equal(value.gates.amIOKToDoStuff(), expected);
    equal(value.gates.calls.filter(call => call.name === "percentChance").length, samples.length);
  }
});
await test("okay feelings bypass null and EmptySprite but otherwise read relationship field zero with false flag", () => {
  for (const sprite of [null, { kind: "empty" }]) {
    const value = willingnessCase(); value.world.relationshipField00 = unexpectedSample;
    equal(value.gates.feelOkay(sprite), true);
    equal(value.gates.calls, [{ name: "feelOkay" }]);
  }
  const value = willingnessCase();
  equal(value.gates.feelOkay(value.toy), true);
  equal(value.gates.calls[1].args, [{ kind: "object", id: 100 }, false]);
});
await test("okay feelings use the strict relationship threshold and draw before pet emotion queries", () => {
  for (const [attitude, raw, expected] of [[49,200,false],[49,204,true],[0,396,false],
    [50,null,true],[100,null,true],[-2147483648,0,true]]) {
    const value = willingnessCase(raw === null ? [] : [raw]);
    value.world.relationshipField00 = () => attitude;
    equal(value.gates.feelOkay(value.partner), expected);
    const emotions = value.gates.calls.filter(call => call.name === "getEmotion");
    equal(emotions.length, expected ? 5 : 0);
    if (attitude === -2147483648) equal(value.gates.calls[2].percent, -2147483548);
  }
});
await test("okay feelings test emotion channels 2,4,6,8,10 in order and stop only above 50", () => {
  const channels = [2,4,6,8,10];
  for (let index = 0; index < channels.length; index++) {
    const value = willingnessCase();
    value.world.getEmotion = channel => channel === channels[index] ? 51 : 50;
    equal(value.gates.feelOkay(value.partner), false);
    equal(value.gates.calls.filter(call => call.name === "getEmotion").map(call => call.args[0]), channels.slice(0, index + 1));
  }
  const value = willingnessCase(); value.world.getEmotion = () => 50;
  equal(value.gates.feelOkay(value.partner), true);
  value.world.getEmotion = unexpectedSample;
  equal(value.gates.feelOkay(value.toy), true);
});
await test("finicky feelings bypass null but do not treat EmptySprite as null", () => {
  const value = willingnessCase();
  value.world.getTraitValue = unexpectedSample;
  equal(value.gates.feelFinicky(null), false);
  value.world.getTraitValue = () => 50;
  equal(value.gates.feelFinicky({ kind: "empty" }), false);
  equal(value.gates.calls.map(call => call.name), ["feelFinicky","feelFinicky","getTraitValue"]);
});
await test("finicky feelings read trait nine then biorhythm one and cursor even for non-cursor targets", () => {
  const value = willingnessCase();
  value.world.getTraitValue = () => 51;
  equal(value.gates.feelFinicky(value.toy), false);
  equal(value.gates.calls.map(call => call.name), ["feelFinicky","getTraitValue","getBiorhythm","getCursor",
    "getAdjective","predicate20","predicate1c"]);
  equal(value.gates.calls[1].args, ["actor",9]);
  equal(value.gates.calls[2].args, ["actor",1]);
});
await test("cursor finickiness has strict 90, 10 and 25 thresholds and ordered short-circuit draws", () => {
  for (const [need, samples, expected, thresholds] of [[90,[36,96],true,[10,25]],
    [90,[40],false,[10]],[91,[96],true,[25]],[91,[100],false,[25]]]) {
    const value = willingnessCase(samples);
    value.world.getTraitValue = () => 51;
    value.world.getBiorhythm = () => need;
    equal(value.gates.feelFinicky(value.cursor), expected);
    equal(value.gates.calls.filter(call => call.name === "percentChance").map(call => call.percent), thresholds);
  }
});
await test("failed cursor chances continue into food classification and same-ID targets are not cursor pointers", () => {
  const value = willingnessCase([100]);
  value.world.getTraitValue = () => 51; value.world.getBiorhythm = () => 91;
  value.cursor.adjectives[12] = 1; value.world.meetsFoodRequirement = () => false;
  equal(value.gates.feelFinicky(value.cursor), true);
  equal(value.gates.calls.at(-1).name, "meetsFoodRequirement");
  const other = willingnessCase(); other.world.getTraitValue = () => 51;
  equal(other.gates.feelFinicky({ ...other.cursor }), false);
  assert(!other.gates.calls.some(call => call.name === "percentChance"), "Cursor identity was replaced by ID equality");
});
await test("food finickiness negates the requirement and bypasses all later target predicates", () => {
  for (const meets of [false, true]) {
    const value = willingnessCase(); value.world.getTraitValue = () => 51;
    value.toy.adjectives[12] = 1; value.world.meetsFoodRequirement = () => meets;
    value.world.predicate20 = unexpectedSample;
    equal(value.gates.feelFinicky(value.toy), !meets);
  }
});
await test("target predicate 20 checks adjectives 29 then 31 and has precedence over predicate 1c", () => {
  for (const [first, second, samples, expected, indices] of [[1,0,[],false,[12,29]],
    [0,1,[],false,[12,29,31]],[0,0,[196],true,[12,29,31]],[-1,-1,[200],false,[12,29,31]]]) {
    const value = willingnessCase(samples); value.world.getTraitValue = () => 51;
    value.world.predicate20 = () => true; value.world.predicate1c = unexpectedSample;
    value.toy.adjectives[29] = first; value.toy.adjectives[31] = second;
    equal(value.gates.feelFinicky(value.toy), expected);
    equal(value.gates.calls.filter(call => call.name === "getAdjective").map(call => call.args[1]), indices);
  }
});
await test("target predicate 1c uses strict ninety percent and precedes the other-pet trait read", () => {
  for (const [raw, expected] of [[356,true],[360,false]]) {
    const value = willingnessCase([raw]);
    value.world.getTraitValue = sprite => { assert(sprite === value.actor, "Unexpected partner trait read"); return 51; };
    value.world.predicate1c = () => true;
    equal(value.gates.feelFinicky(value.partner), expected);
    equal(value.gates.calls.at(-1).percent, 90);
  }
});
await test("finicky pet comparison uses partner trait nine at most fifty and does not cache repeated reads", () => {
  for (const [other, expected] of [[50,true],[51,false]]) {
    const value = willingnessCase();
    value.world.getTraitValue = sprite => sprite === value.actor ? 51 : other;
    equal(value.gates.feelFinicky(value.partner), expected);
    equal(value.gates.calls.at(-1).args, [{ kind: "pet", id: 2 },9]);
  }
  const value = willingnessCase(); let reads = 0;
  value.world.getTraitValue = () => ++reads === 1 ? 51 : 50;
  equal(value.gates.feelFinicky(value.actor), true);
  equal(reads, 2);
});
await test("willingness validates reached observations without inventing defaults or pre-reading unused queries", async () => {
  const value = willingnessCase();
  value.world.getEmotion = undefined;
  equal(value.gates.feelOkay(value.toy), true);
  await rejects(() => value.gates.feelOkay(value.partner), /world query getEmotion/);
  value.world.getTraitValue = () => NaN;
  await rejects(() => value.gates.feelFinicky(value.toy), /signed integer/);
  value.world.getTraitValue = () => 51; value.world.predicate20 = () => 1;
  await rejects(() => value.gates.feelFinicky(value.toy), /boolean/);
  value.world.getCursor = () => undefined;
  await rejects(() => value.gates.feelFinicky(value.toy), /target/);
});
await test("native willingness probe preserves legacy defaults, scores and input state", () => {
  const sample = createTugProbeSample();
  sample.useNativeWillingness = true; sample.randomSequence = [];
  sample.observations.feelOkay = false; sample.observations.okayToDoStuff = false;
  const before = JSON.stringify(sample), result = probeTugGoal(sample);
  equal([result.filterValue, result.randomSamples], [534, []]);
  equal(JSON.stringify(sample), before);
  sample.eventName = 19; sample.primary = null; sample.secondary = "partner"; sample.randomSequence = [0];
  equal(probeTugGoal(sample).filterValue, 85);
  const legacy = createTugProbeSample(); delete legacy.useNativeWillingness; delete legacy.randomSequence;
  for (const sprite of Object.values(legacy.sprites)) delete sprite.willingness;
  equal([probeTugGoal(legacy).filterValue, probeTugGoal(legacy).willingnessCalls], [534, null]);
});
await test("native tug willingness and direct nearby chance consume a single ordered random stream", () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, eventName: 19, primary: null, secondary: "partner",
    randomSequence: [0,0,0,360] });
  sample.sprites.actor.willingness.biorhythms = { 0: 20, 1: 20, 3: 50 };
  const result = probeTugGoal(sample);
  equal([result.reason, result.draw, result.randomSamples, result.priority], ["nearby-pet-chance",90,[0,0,0,360],null]);
  equal(result.willingnessCalls.filter(call => call.name === "percentChance").map(call => call.percent), [20,20,50]);
});
await test("repeated native partner feelings resample and late rejection retains the found target and descriptor", () => {
  const sample = createTugProbeSample();
  Object.assign(sample, { useNativeWillingness: true, eventName: 19, primary: null, secondary: "partner",
    randomSequence: [0,396,0], milliseconds: 1020 });
  sample.sprites.partner.willingness.relationship00 = 49;
  Object.assign(sample.personality.spriteDescriptor[8], { base: 50, field08: 99, modifier: 10, period: 1 });
  sample.sprites.toy.adjectives[8] = 100;
  const result = probeTugGoal(sample);
  equal([result.reason, result.primary.id, result.targetMatches.length, result.priority, result.spriteDescriptor[8].modifier],
    ["secondary-not-okay",100,1,null,9]);
  equal(result.randomSamples, [0,396,0]);
  equal(result.willingnessCalls.filter(call => call.name === "relationshipField00").map(call => call.args[0].id), [2,100,2]);
});
await test("native cursor finickiness draws even without a direct nearby-pet draw", () => {
  const sample = createTugProbeSample(); sample.useNativeWillingness = true; sample.randomSequence = [96];
  sample.sprites.actor.willingness.finickiness = 51; sample.sprites.actor.willingness.biorhythms[1] = 91;
  const result = probeTugGoal(sample);
  equal([result.reason, result.draw, result.randomSamples, result.priority], ["secondary-finicky",null,[96],null]);
});
await test("native willingness random exhaustion and missing observations are explicit probe errors", async () => {
  const sample = createTugProbeSample(); sample.useNativeWillingness = true; sample.randomSequence = [];
  sample.sprites.actor.willingness.biorhythms[0] = 0;
  await rejects(() => probeTugGoal(sample), /exhausted/);
  sample.randomSequence = [-1];
  await rejects(() => probeTugGoal(sample), /MSVCRT/);
  delete sample.sprites.actor.willingness.biorhythms[0];
  await rejects(() => probeTugGoal(sample), /signed integer/);
  sample.useNativeWillingness = "true";
  await rejects(() => probeTugGoal(sample), /boolean/);
  sample.useNativeWillingness = true; sample.randomSequence = null;
  await rejects(() => probeTugGoal(sample), /randomSequence array/);
});
function tugCase(eventName = 19) {
  const sample = createTugProbeSample(), { actor, toy, cursor, partner } = sample.sprites;
  return { input: { ...sample, eventName, actor, primary: eventName === 19 ? null : toy,
    secondary: eventName === 19 ? partner : cursor }, personality: sample.personality,
  world: { cursor, getAdjective: (sprite, index) => sprite.adjectives[index],
    amIOKToDoStuff: () => true, secondaryPredicate18: () => true, alreadyInvolvedWith: () => false,
    findMatchingToy: () => toy, isSpriteInStrongContainer: () => false,
    getAge: () => 30, relationshipField08: () => 1, feelOkay: () => true, feelFinicky: () => false },
  nextRandom: () => 0, nextMilliseconds: unexpectedSample };
}
function filterTug(value) {
  return tugGoalFilter(value.input, value.personality, value.world, value.nextRandom, value.nextMilliseconds);
}
await test("tug constructor-default common gates short-circuit before world queries and randomness", () => {
  for (const [patch, reason] of [[{ petField4900: 0 }, "pet-field-4900"], [{ age: 0 }, "newborn"],
    [{ age: 5 }, "newborn"], [{ age: 6 }, "infant"], [{ age: 11 }, "infant"], [{ searchContext: 1 }, "search-context"]]) {
    const value = tugCase(); Object.assign(value.input, patch); value.nextRandom = unexpectedSample;
    const result = filterTug(value);
    equal([result.reason, result.filterValue, result.priority, result.calls, result.draw], [reason, 0, null, [], null]);
  }
  equal(filterTug(tugCase()).filterValue, 85);
});
await test("tug world common gates retain order and original-primary adjective reads are independent", () => {
  for (const [name, returned, reason] of [["getAdjective", 0, "actor-adjective-1"],
    ["amIOKToDoStuff", false, "not-okay-to-do-stuff"]]) {
    const value = tugCase(); value.world[name] = () => returned; value.nextRandom = unexpectedSample;
    equal(filterTug(value).reason, reason);
  }
  const shell = tugCase(); shell.input.shellField30 = 0; shell.world.amIOKToDoStuff = unexpectedSample;
  equal(filterTug(shell).reason, "shell-field-30");
  for (const first of [3, 4]) {
    const value = tugCase(20); let reads = 0;
    value.world.getAdjective = (sprite, index) => sprite === value.input.primary && index === 0 ? (++reads === 1 ? first : 5)
      : sprite.adjectives[index];
    equal(filterTug(value).reason, first === 4 ? "primary-adjective-0-four" : "primary-adjective-0-five");
    equal(reads, first === 4 ? 1 : 2);
  }
  const unknown = tugCase(99);
  equal(filterTug(unknown).reason, "event");
});
await test("nonzero tug goal flags independently permit occupied state, newborns or infants", async () => {
  for (const age of [0, 5, 6, 11, 12]) {
    const value = tugCase(20); value.input.age = age; value.input.petField4900 = 0;
    value.input.goalFlags.field19 = 255;
    if (age < 6) value.input.goalFlags.field1a = 128;
    else if (age < 12) value.input.goalFlags.field1b = 1;
    assert(filterTug(value).passedGates, "Independent goal permission was lost");
  }
  const invalid = tugCase();
  invalid.input.goalFlags.field1a = 256;
  await rejects(() => filterTug(invalid), /byte goal flags/);
});
await test("nearby-pet chance has exact signed 600 and 1200 boundaries", async () => {
  for (const [field, chance] of [[-2147483648, 90], [599, 90], [600, 70], [1199, 70], [1200, 40], [2147483647, 40]]) {
    equal(nearbyPetInteractionChance(field), chance);
  }
  for (const field of [null, NaN, 1.5, 2147483648]) await rejects(() => nearbyPetInteractionChance(field), /signed/);
});
await test("all nearby chance buckets use a strict comparison and one direct shifted CRT draw", () => {
  for (const field of [0, 600, 1200]) for (let draw = 0; draw < 100; draw++) {
    const value = tugCase(); let calls = 0;
    value.input.petField3e1c = field;
    value.nextRandom = () => { calls++; return draw * 4; };
    const result = filterTug(value), allowed = draw < nearbyPetInteractionChance(field);
    equal([result.passedGates, result.draw, result.chance, calls], [allowed, draw, nearbyPetInteractionChance(field), 1]);
    if (!allowed) equal(result.reason, "nearby-pet-chance");
  }
  const value = tugCase(); value.nextRandom = () => 32767;
  equal(filterTug(value).draw, 91);
});
await test("pet-event tug checks pet and slot18 before its draw but involvement and occupied primary after it", () => {
  for (const patch of [null, { kind: "empty" }, { kind: "object", id: 4 }]) {
    const value = tugCase(); value.input.secondary = patch; value.nextRandom = unexpectedSample;
    equal(filterTug(value).reason, "secondary-not-pet");
  }
  const predicate = tugCase(); predicate.world.secondaryPredicate18 = () => false; predicate.nextRandom = unexpectedSample;
  equal(filterTug(predicate).reason, "secondary-predicate-18");
  for (const involved of [false, true]) {
    const value = tugCase(20); value.input.eventName = 19; value.input.secondary = value.input.sprites.partner;
    let draws = 0;
    value.nextRandom = () => { draws++; return 0; };
    value.world.alreadyInvolvedWith = (_target, event, flag) => { equal([event, flag], [19, false]); return involved; };
    value.world.findMatchingToy = unexpectedSample;
    equal(filterTug(value).reason, involved ? "already-involved" : "primary-already-present");
    equal(draws, 1);
  }
});
await test("tug toy search tries adjective2 equality35 before29 and stops on any non-null result", async () => {
  const toy = tugCase(20).input.primary;
  for (const first of [toy, { kind: "empty" }, null]) {
    const requests = [];
    const found = findTugToy(request => { requests.push(request); return requests.length === 1 ? first : toy; });
    equal(requests, (first === null ? [35, 29] : [35]).map(value => ({ adjective: 2, test: 0, value, flag: false })));
    assert(found === (first === null ? toy : first), "Search lost result identity");
  }
  equal(findTugToy(() => null), null);
  await rejects(() => findTugToy(() => undefined), /target/);
});
await test("found primary assignment survives failure and is not subjected to the original-primary gates again", () => {
  const value = tugCase(), found = value.input.sprites.toy;
  found.adjectives[0] = 4; found.adjectives[2] = 29;
  value.world.findMatchingToy = request => request.value === 35 ? null : found;
  const success = filterTug(value);
  assert(success.passedGates && success.primary === found && value.input.primary === null, "Found target was rechecked or input changed");
  value.world.getAge = (_reader, sprite) => sprite === value.input.actor ? 50 : 30;
  const rejected = filterTug(value);
  assert(rejected.primary === found && !rejected.passedGates && rejected.priority === null, "Late rejection rolled back the target");
  value.world.findMatchingToy = () => null;
  equal(filterTug(value).reason, "no-toy-found");
});
await test("adult-to-partner exclusion uses inclusive 50 and 30 with directional reader context", () => {
  for (const [age, peer, rejected] of [[49, 30, false], [50, 30, true], [50, 31, false], [30, 50, true], [31, 50, false]]) {
    const value = tugCase(), calls = [];
    value.world.getAge = (reader, sprite) => {
      calls.push([reader === value.input.actor ? "a" : "p", sprite === value.input.actor ? "a" : "p"]);
      return sprite === value.input.actor ? age : peer;
    };
    const result = filterTug(value);
    equal(result.reason, rejected ? "adult-relationship-range" : null);
    if (age === 50 && peer === 30) equal(calls, [["a", "a"], ["a", "p"]]);
    if (age === 30 && peer === 50) equal(calls, [["a", "a"], ["p", "p"], ["p", "a"]]);
  }
});
await test("tug relationship range reads both directions then feeling predicates before inclusive field08 tests", () => {
  for (const forward of [0, 1, 2, 3]) for (const reverse of [0, 1, 2, 3]) {
    const value = tugCase(), calls = [];
    value.world.relationshipField08 = from => { calls.push("relationship"); return from === value.input.actor ? forward : reverse; };
    value.world.feelOkay = () => { calls.push("okay"); return true; };
    value.world.feelFinicky = () => { calls.push("finicky"); return false; };
    const result = filterTug(value);
    equal(calls.slice(0, 4), ["relationship", "relationship", "okay", "finicky"]);
    equal(result.passedGates, [1, 2].includes(forward) && [1, 2].includes(reverse));
  }
});
await test("relationship feeling rejection short-circuits and the later secondary feeling is not cached", () => {
  const value = tugCase(); let calls = 0;
  value.world.feelOkay = sprite => sprite !== value.input.secondary || ++calls === 1;
  const result = filterTug(value);
  equal([result.reason, calls, result.targetMatches.length, result.priority], ["secondary-not-okay", 2, 1, null]);
  value.world.feelOkay = () => false; value.world.feelFinicky = unexpectedSample;
  equal(filterTug(value).reason, "relationship-not-okay");
});
await test("cursor tug has distinct target and container gates, no direct random draw and a 500 bonus", () => {
  const valid = tugCase(20); valid.nextRandom = unexpectedSample;
  const result = filterTug(valid);
  equal([result.filterValue, result.priority, result.draw, result.components],
    [534, 98, null, { primary: 17, secondary: 17, petTraits: 0, userTraits: 0, bonus: 500 }]);
  for (const primary of [null, { kind: "empty", adjectives: Array(37).fill(-1) }]) {
    const value = tugCase(20); value.input.primary = primary;
    equal(filterTug(value).reason, "missing-user-toy");
  }
  const contained = tugCase(20); contained.world.isSpriteInStrongContainer = () => true;
  equal(filterTug(contained).reason, "strong-container");
  const fallback = tugCase(20); fallback.input.primary.adjectives[2] = 29;
  equal(filterTug(fallback).reason, "not-user-tug-toy");
  const wrongCursor = tugCase(20); wrongCursor.input.secondary = { ...wrongCursor.world.cursor };
  equal(filterTug(wrongCursor).reason, "secondary-not-cursor");
});
await test("tug trait order and widths differ by event and discard saved modifiers", () => {
  for (const event of [19, 20]) {
    const value = tugCase(event);
    value.personality.liveliness.modifier = 9999; value.personality.playfulness.modifier = -9999;
    const result = filterTug(value);
    equal(result.traitMatches.map(entry => [entry.index, entry.width]),
      event === 19 ? [[1, 100], [0, 100]] : [[0, 50], [1, 50]]);
    equal(result.filterValue, event === 19 ? 85 : 534);
  }
});
function tugBiases(value, bias) {
  const sprites = [value.input.eventName === 19 ? value.input.sprites.toy : value.input.primary, value.input.secondary];
  value.personality.associations = { spriteKeys: sprites.map((sprite, index) =>
    ({ id: sprite.id, guidHex: sprite.kind === "pet" ? sprite.guidHex : "0".repeat(32), indices: [index] })),
  goalKeys: [], values: [bias, bias], timestamps: [0, 0] };
}
await test("tug score keeps separate thirds and reaches 166 or599 rather than rounded combined scores", () => {
  for (const event of [19, 20]) {
    const value = tugCase(event); tugBiases(value, 50);
    value.personality.liveliness.base = 100; value.personality.playfulness.base = 100;
    equal(filterTug(value).filterValue, event === 19 ? 166 : 599);
    tugBiases(value, -49);
    const result = filterTug(value);
    equal(result.targetMatches.map(match => match.value), [2, 2]);
    equal(result.filterValue, event === 19 ? 100 : 533);
  }
});
await test("empty found sprites contribute zero rather than the neutral matcher score", () => {
  const value = tugCase(); value.world.findMatchingToy = () => ({ kind: "empty" });
  const result = filterTug(value);
  equal([result.filterValue, result.targetMatches[0].value, result.targetMatches[0].match], [68, 0, null]);
});
await test("priority is written after all gates even for a zero filter result", () => {
  const value = tugCase(); tugBiases(value, -50);
  value.personality.liveliness.base = 201; value.personality.playfulness.base = 201;
  const result = filterTug(value);
  equal([result.passedGates, result.filterValue, result.priority, result.reason], [true, 0, 98, null]);
});
await test("tug trait sums wrap before signed division and final score is not clamped", () => {
  const value = tugCase();
  for (const trait of [value.personality.liveliness, value.personality.playfulness]) Object.assign(trait, { base: 10737520, field08: -102 });
  const result = filterTug(value);
  equal(result.traitMatches.map(match => match.value), [1073742100, 1073742100]);
  equal([result.components.petTraits, result.filterValue, result.priority], [-1073741548, -1073741514, 98]);
});
await test("target preferences update one shared cloned descriptor sequentially with no input mutation", () => {
  const value = tugCase(20), clocks = [60, 180, 300, 420];
  Object.assign(value.personality.spriteDescriptor[8], { base: 50, field08: 99, modifier: 10, period: 1 });
  value.input.primary.adjectives[8] = 100; value.input.secondary.adjectives[8] = 100;
  value.nextMilliseconds = () => { assert(clocks.length, "Extra clock sample"); return clocks.shift() * 17; };
  const before = JSON.stringify(value.personality), result = filterTug(value);
  equal(result.targetMatches.map(match => match.match.comparison.receiver[8].modifier), [8, 6]);
  equal([result.spriteDescriptor[8].modifier, clocks], [6, []]);
  equal(JSON.stringify(value.personality), before);
  result.spriteDescriptor[8].base = 999;
  equal(JSON.stringify(value.personality), before);
});
await test("late secondary rejection retains primary descriptor updates but never writes priority", () => {
  const value = tugCase(20);
  Object.assign(value.personality.spriteDescriptor[8], { base: 50, field08: 99, modifier: 10, period: 1 });
  value.input.primary.adjectives[8] = 100;
  value.nextMilliseconds = () => 1020;
  value.world.feelFinicky = sprite => sprite === value.input.secondary;
  const result = filterTug(value);
  equal([result.reason, result.spriteDescriptor[8].modifier, result.targetMatches.length, result.priority],
    ["secondary-finicky", 9, 1, null]);
});
await test("tug missing observations and malformed query results fail explicitly rather than returning ineligible", async () => {
  for (const bad of [undefined, null, 1]) {
    const value = tugCase(); value.world.amIOKToDoStuff = () => bad;
    await rejects(() => filterTug(value), /boolean/);
  }
  const missing = tugCase(); delete missing.world.findMatchingToy;
  await rejects(() => filterTug(missing), /world query/);
  const badAge = tugCase(); badAge.world.getAge = () => NaN;
  await rejects(() => filterTug(badAge), /signed integer/);
  for (const raw of [-1, 32768, NaN, undefined]) {
    const value = tugCase(); value.nextRandom = () => raw;
    await rejects(() => filterTug(value), /MSVCRT/);
  }
  for (const patch of [{ age: 101 }, { petField4900: 32768 }, { searchContext: 1.5 }]) {
    const value = tugCase(); Object.assign(value.input, patch);
    await rejects(() => filterTug(value), /Tug filter requires/);
  }
});
await test("synthetic tug snapshots preserve reference identity, validate inputs and never mutate their template", async () => {
  const sample = createTugProbeSample(), before = JSON.stringify(sample);
  equal(probeTugGoal(sample).filterValue, 534);
  equal(JSON.stringify(sample), before);
  sample.eventName = 19; sample.primary = null; sample.secondary = "partner";
  equal(probeTugGoal(sample).filterValue, 85);
  sample.primary = "absent";
  await rejects(() => probeTugGoal(sample), /reference/);
  sample.primary = null; sample.observations.found35 = "absent";
  await rejects(() => probeTugGoal(sample), /reference/);
  await rejects(() => probeTugGoal({}), /explicit/);
});
const associationFixture = () => ({
  spriteKeys: [{id:7,guidHex:"abcdef0123456789abcdef0123456789",indices:[2,0]}],
  goalKeys: [{id:20000,indices:[0,1,2]}], values:[25,-10,30], timestamps:[100,200,-5],
});
const dataValue = (base, patch = {}) => ({ base, field08: 0, flag12: 0, field0c: 100, flag10: 1,
  flag11: 0, modifier: 0, period: 60, stamp: 0, ...patch });
await test("sprite associations average their row across goal keys with duplicates and first identity match", () => {
  const matrix = associationFixture(), target = matrix.spriteKeys[0];
  matrix.spriteKeys[0].indices = [2, 0, 0];
  matrix.spriteKeys.push({ ...target, indices: [1] });
  matrix.goalKeys = [];
  const before = JSON.stringify(matrix);
  const result = lookupSpriteAssociation(matrix, { ...target, guidHex: target.guidHex.toUpperCase() });
  equal(result, { value: 26, timestamp: 100, indices: [2, 0, 0] });
  result.indices.push(100);
  equal(JSON.stringify(matrix), before);
  equal(lookupSpriteAssociation(matrix, { ...target, id: 8 }), { value: 0, timestamp: 0, indices: [] });
  equal(lookupSpriteAssociation(matrix, { ...target, guidHex: "0".repeat(32) }), { value: 0, timestamp: 0, indices: [] });
});
await test("sprite row sums wrap, timestamps start at zero and signed division does not return negative zero", () => {
  const matrix = associationFixture(), target = matrix.spriteKeys[0];
  target.indices = [0, 1];
  matrix.values = [0x7fffffff, 1, 0];
  matrix.timestamps = [-1, -2, 99];
  equal(lookupSpriteAssociation(matrix, target), { value: -1073741824, timestamp: 0, indices: [0, 1] });
  matrix.values = [-1, 0, 0];
  const result = lookupSpriteAssociation(matrix, target);
  assert(result.value === 0 && !Object.is(result.value, -0), "Incorrect truncated signed zero");
});
await test("sprite lookup rejects malformed inputs and matched empty rows rather than inventing neutral results", async () => {
  const matrix = associationFixture(), target = matrix.spriteKeys[0];
  target.indices = [];
  await rejects(() => lookupSpriteAssociation(matrix, target), /divide by zero/);
  equal(lookupSpriteAssociation(matrix, { ...target, id: 8 }).value, 0);
  for (const bad of [null, undefined, {}, { id: 32768, guidHex: "0".repeat(32) }, { id: 1, guidHex: "bad" }]) {
    await rejects(() => lookupSpriteAssociation(matrix, bad), /Sprite association/);
  }
  await rejects(() => lookupSpriteAssociation({ ...matrix, values: [] }, target), /Association/);
});
await test("sprite descriptor initializes all 41 entries and reads only 37 adjectives with native repeat ordering", () => {
  const reads = [], values = Array(37).fill(-1);
  values[0] = 35; values[1] = 31; values[8] = 75;
  const descriptor = createSpriteDescriptor(index => { reads.push(index); return values[index]; });
  equal(reads, values.flatMap((value, index) => value === -1 ? [index] : [index, index]));
  equal(descriptor.length, 41);
  equal(descriptor[0], dataValue(8, { flag12: 1 }));
  equal(descriptor[1].base, -2147483648);
  equal(descriptor[7], dataValue(-1, { flag12: 1 }));
  equal(descriptor[8], dataValue(75));
  equal(descriptor.slice(37), Array.from({ length: 4 }, () => dataValue(-1)));
  descriptor[37].base = 99;
  equal(descriptor[38].base, -1);
});
await test("descriptor construction uses the second adjective read, including masked negative states", async () => {
  let count = 0;
  const descriptor = createSpriteDescriptor(index => index === 0 ? (++count === 1 ? 1 : -1) : -1);
  equal(descriptor[0].base, -2147483648);
  await rejects(() => createSpriteDescriptor(null), /adjective reader/);
  for (const bad of [undefined, null, 1.5, 2147483648]) {
    await rejects(() => createSpriteDescriptor(() => bad), /signed 32-bit/);
  }
  count = 0;
  await rejects(() => createSpriteDescriptor(() => ++count === 1 ? 1 : NaN), /signed 32-bit/);
});
await test("numeric overlap updates receiver, desired getter and receiver getter in order without mutating inputs", () => {
  const left = dataValue(0, { field08: 100, modifier: 10, period: 1 });
  const right = dataValue(0, { field08: 100, modifier: 20, period: 1 });
  const before = JSON.stringify([left, right]), clocks = [60, 120, 180];
  const result = overlapDataValues(left, right, () => {
    assert(clocks.length, "Extra clock read");
    return clocks.shift() * 17;
  });
  equal([result.value, result.receiver.modifier, result.receiver.stamp,
    result.desired.modifier, result.desired.stamp, clocks], [96, 8, 240, 18, 180, []]);
  equal(JSON.stringify([left, right]), before);
});
await test("overlap preserves self-alias timing and the desired getter's earlier captured value", () => {
  const state = dataValue(0, { modifier: 10, period: 1 }), clocks = [60, 180, 300];
  const result = overlapDataValues(state, state, () => clocks.shift() * 17);
  equal([result.value, result.receiver.modifier, result.receiver.stamp, clocks], [0, 7, 360, []]);
  assert(result.receiver === result.desired && state.modifier === 10, "Self-alias or input preservation changed");
});
await test("don't-care overlap still updates its receiver while categorical overlap avoids numeric getters", () => {
  let clocks = 0;
  const result = overlapDataValues(dataValue(-1, { modifier: 10, period: 1 }),
    dataValue(10, { modifier: 20 }), () => { clocks++; return 60 * 17; });
  equal([result.value, result.receiver.modifier, result.desired.modifier, clocks], [50, 9, 20, 1]);
  for (const [desired, score] of [[8, 100], [16, 0], [-1, 50]]) {
    equal(overlapDataValues(dataValue(8, { flag12: 1, modifier: 5 }),
      dataValue(desired, { modifier: 7 }), unexpectedSample).value, score);
  }
});
await test("stateful overlap shares signed arithmetic with trait matching including faults and unclamped highs", async () => {
  for (const [base, width, desired, desiredWidth] of [
    [0, 0, 100, 100], [50, 0, 100, 100], [99, 0, 100, 100], [-2147483648, 0, 0, 0],
    [2147483647, 0, -2147483648, 100], [0, -3, 1, 0], [-1, 0, 50, -1],
  ]) {
    equal(overlapDataValues(dataValue(base, { field08: width }),
      dataValue(desired, { field08: desiredWidth }), unexpectedSample).value,
    matchBehaviorTrait({ base, field08: width, flag12: 0 }, desired, desiredWidth));
  }
  await rejects(() => overlapDataValues(dataValue(0), dataValue(1, { field08: -1 }), unexpectedSample), /division/);
  await rejects(() => overlapDataValues(dataValue(0, { stamp: undefined }), dataValue(1), unexpectedSample), /Behavior value/);
  await rejects(() => overlapDataValues(dataValue(0, { field08: NaN }), dataValue(1), unexpectedSample), /field08/);
});
await test("similarity weights depend on overlap and mode two complements rather than negates them", () => {
  const right = [dataValue(100, { field08: 99 }), dataValue(100, { field08: 99 })];
  for (const [mode, score, weights] of [[1, 68, [20, 80]], [2, 32, [80, 20]], [255, 68, [20, 80]]]) {
    const result = descriptorSimilarity([dataValue(20, { flag10: mode }), dataValue(80, { flag10: mode })],
      right, unexpectedSample);
    equal([result.value, result.weightSum, result.entries.map(entry => entry.adjustedWeight)], [score, 100, weights]);
  }
});
await test("similarity gates avoid clocks and zero or negative accumulated weights return 50", () => {
  const left = [dataValue(50, { field0c: 0, modifier: 3 }), dataValue(-1, { modifier: 3 }), dataValue(50, { modifier: 3 })];
  const right = [dataValue(50), dataValue(50), dataValue(-1)];
  const result = descriptorSimilarity(left, right, unexpectedSample);
  equal([result.value, result.entries, result.weightSum], [50, [], 0]);
  for (const entry of [dataValue(50, { field0c: -100 }), dataValue(50, { flag10: 2 })]) {
    equal(descriptorSimilarity([entry], [dataValue(50)], unexpectedSample).value, 50);
  }
  equal(descriptorSimilarity([], [], unexpectedSample).value, 50);
});
await test("similarity accumulators retain native signed products and sum wrapping", () => {
  const left = [dataValue(50, { field0c: 0x7fffffff }), dataValue(50, { field0c: 0x7fffffff })];
  const result = descriptorSimilarity(left, [dataValue(50), dataValue(50)], unexpectedSample);
  equal(result.entries.map(entry => entry.adjustedWeight), [-1, -1]);
  equal([result.weightSum, result.weightedSum, result.value], [-2, -200, 50]);
  const wrapped = descriptorSimilarity([dataValue(0, { field08: -3, field0c: 20000000 })], [dataValue(1)], unexpectedSample);
  equal(wrapped.entries[0].overlap, 150);
  equal([wrapped.weightSum, wrapped.weightedSum, wrapped.value], [-12949672, -1942450800, 50]);
});
await test("similarity returns independent updated descriptors and rejects unsafe record shapes", async () => {
  const left = [dataValue(0)], right = [dataValue(0)], before = JSON.stringify([left, right]);
  const result = descriptorSimilarity(left, right, unexpectedSample);
  result.receiver[0].base = 9; result.desired[0].modifier = 9;
  equal(JSON.stringify([left, right]), before);
  for (const [a, b] of [[null, []], [left, []], [new Array(1), right], [Array(42).fill(dataValue(0)), []],
    [[dataValue(0, { field0c: NaN })], right], [[dataValue(0, { flag10: 256 })], right]]) {
    await rejects(() => descriptorSimilarity(a, b, unexpectedSample), /Descriptor|Behavior/);
  }
});
await test("sprite matcher separates neutral, pet and object branches without reading unused descriptors", () => {
  const matrix = associationFixture(), identity = matrix.spriteKeys[0];
  for (const target of [null, { kind: "empty" }]) {
    equal(matchSpriteAttitude(matrix, target, null, 100, 100, unexpectedSample),
      { value: 50, similarity: 50, signedSum: 50, association: null, comparison: null, score: 51 });
  }
  const pet = matchSpriteAttitude(matrix, { ...identity, kind: "pet" }, null, 100, 100, unexpectedSample);
  equal([pet.value, pet.similarity, pet.score, pet.association.indices], [77, 50, 78, [2, 0]]);
  const owner = createSpriteDescriptor(() => -1);
  const object = { kind: "object", id: identity.id, guidHex: identity.guidHex, getAdjective: () => -1 };
  equal(matchSpriteAttitude(matrix, object, owner, 100, 100, unexpectedSample).value, 50);
  matrix.spriteKeys[0].guidHex = "0".repeat(32);
  const result = matchSpriteAttitude(matrix, object, owner, 100, 100, unexpectedSample);
  equal([result.value, result.score], [77, 78]);
});
await test("object matcher applies weighted baseline before association and preserves input state", () => {
  const owner = createSpriteDescriptor(() => -1), matrix = associationFixture();
  owner[8] = dataValue(20, { field08: 99 }); owner[9] = dataValue(80, { field08: 99 });
  matrix.spriteKeys[0].guidHex = "0".repeat(32);
  const before = JSON.stringify([owner, matrix]);
  const target = { kind: "object", id: 7, getAdjective: index => index === 8 || index === 9 ? 100 : -1 };
  const result = matchSpriteAttitude(matrix, target, owner, 100, 100, unexpectedSample);
  equal([result.similarity, result.association.value, result.signedSum, result.value, result.score], [68, 27, 95, 95, 96]);
  result.comparison.receiver[8].modifier = 999;
  equal(JSON.stringify([owner, matrix]), before);
});
await test("all 101 clamped preference inputs produce the verified tug score with signed overflow boundaries", () => {
  for (let preference = 0; preference <= 100; preference++) {
    const matrix = { spriteKeys: [{ id: 7, guidHex: "0".repeat(32), indices: [0] }],
      goalKeys: [], values: [preference - 50], timestamps: [99] };
    const result = matchSpriteAttitude(matrix, { ...matrix.spriteKeys[0], kind: "pet" }, null, 100, 100, unexpectedSample);
    equal([result.value, result.score], [preference, Math.min(100, preference + 1)]);
  }
  for (const [bias, value] of [[-51, 0], [51, 100], [2147483598, 0]]) {
    const matrix = associationFixture();
    matrix.values = [bias, bias, bias]; matrix.spriteKeys[0].indices = [0];
    equal(matchSpriteAttitude(matrix, { ...matrix.spriteKeys[0], kind: "pet" }, null, 100, 100, unexpectedSample).value, value);
  }
});
await test("sprite matcher surfaces invalid classification, missing descriptors and division faults", async () => {
  const matrix = associationFixture(), owner = createSpriteDescriptor(() => -1);
  for (const target of [undefined, {}, { kind: "pet", id: 7, guidHex: "bad" }]) {
    await rejects(() => matchSpriteAttitude(matrix, target, owner, 100, 100, unexpectedSample), /target/);
  }
  await rejects(() => matchSpriteAttitude(matrix, { kind: "object", id: 7 }, null, 100, 100, unexpectedSample), /41/);
  await rejects(() => matchSpriteAttitude(matrix, null, null, NaN, 100, unexpectedSample), /signed desired/);
  await rejects(() => matchSpriteAttitude(matrix, null, null, 100, -1, unexpectedSample), /division/);
  matrix.spriteKeys[0].indices = [];
  await rejects(() => matchSpriteAttitude(matrix, { ...matrix.spriteKeys[0], kind: "pet" }, null, 100, 100, unexpectedSample), /divide by zero/);
});
await test("native goal association distinguishes untargeted mean from first shared targeted entry", () => {
  const matrix=associationFixture();
  equal(lookupGoalAssociation(matrix,20000,null),{value:15,timestamp:200,indices:[0,1,2]});
  equal(lookupGoalAssociation(matrix,20000,{id:7,guidHex:matrix.spriteKeys[0].guidHex.toUpperCase()}),
    {value:30,timestamp:0,indices:[2]});
  for (const [code,target] of [[20001,null],[20000,{...matrix.spriteKeys[0],id:8}],
    [20000,{id:7,guidHex:"0".repeat(32)}]]) {
    equal(lookupGoalAssociation(matrix,code,target),{value:0,timestamp:0,indices:[]});
  }
});
await test("association key order and duplicate links retain native first-match and averaging behavior", () => {
  const matrix=associationFixture();
  matrix.goalKeys[0].indices=[0,0,1];
  matrix.goalKeys.push({id:20000,indices:[2]});
  matrix.spriteKeys.push({...matrix.spriteKeys[0],indices:[1]});
  equal(lookupGoalAssociation(matrix,20000,null),{value:13,timestamp:200,indices:[0,0,1]});
  equal(lookupGoalAssociation(matrix,20000,matrix.spriteKeys[0]),{value:25,timestamp:0,indices:[0]});
  const before=JSON.stringify(matrix);
  const result=lookupGoalAssociation(matrix,20000,null);
  result.indices.push(999);
  equal(JSON.stringify(matrix),before);
});
await test("untargeted associations use signed wrapped sums and signed timestamps without negative zero", () => {
  const matrix={spriteKeys:[],goalKeys:[{id:20000,indices:[0,1]}],values:[0x7fffffff,1],timestamps:[-1,-2]};
  equal(lookupGoalAssociation(matrix,20000,null),{value:-1073741824,timestamp:0,indices:[0,1]});
  matrix.values=[-1,0];
  const result=lookupGoalAssociation(matrix,20000,null);
  equal(result.value,0);
  assert(!Object.is(result.value,-0),"Returned floating negative zero");
});
await test("an empty stored goal key surfaces the native untargeted divide fault but not a missing targeted match", async () => {
  const matrix=associationFixture();
  matrix.goalKeys[0].indices=[];
  await rejects(()=>lookupGoalAssociation(matrix,20000,null),/divide by zero/);
  equal(lookupGoalAssociation(matrix,20000,matrix.spriteKeys[0]),{value:0,timestamp:0,indices:[]});
  equal(lookupGoalAssociation(matrix,20001,null),{value:0,timestamp:0,indices:[]});
});
await test("malformed association matrices and lookup identifiers are rejected before lookup", async () => {
  for (const patch of [{values:[1]},{timestamps:[0,0,NaN]},{values:new Array(3)},
    {spriteKeys:new Array(1)},{spriteKeys:[{id:7,guidHex:"bad",indices:[]}]},
    {goalKeys:[{id:40000,indices:[]}]},{goalKeys:[{id:20000,indices:[-1]}]},
    {goalKeys:[{id:20000,indices:[3]}]},{goalKeys:[{id:20000,indices:new Array(1)}]}]) {
    await rejects(()=>validateGoalAssociations({...associationFixture(),...patch}),/Association/);
  }
  await rejects(()=>validateGoalAssociations(null),/Association/);
  await rejects(()=>validateGoalAssociations({spriteKeys:[],goalKeys:[],
    values:new Array(33000).fill(0),timestamps:new Array(33000).fill(0)}),/budget/);
  for (const target of [undefined,{},false,{id:0,guidHex:"bad"}]) {
    await rejects(()=>lookupGoalAssociation(associationFixture(),20000,target),/Association lookup/);
  }
  await rejects(()=>lookupGoalAssociation(associationFixture(),32768,null),/Association lookup/);
});
await test("goal attitude uses the native don't-care similarity and preserves association details without mutation", () => {
  const matrix=associationFixture(), before=JSON.stringify(matrix);
  equal(projectGoalAttitude(matrix,20000,null),
    {value:65,similarity:50,signedSum:65,association:{value:15,timestamp:200,indices:[0,1,2]}});
  equal(projectGoalAttitude(matrix,20000,matrix.spriteKeys[0]),
    {value:80,similarity:50,signedSum:80,association:{value:30,timestamp:0,indices:[2]}});
  projectGoalAttitude(matrix,20000,null).association.indices.push(999);
  equal(JSON.stringify(matrix),before);
});
await test("goal attitude wraps the signed sum before clamping, including integer extremes", () => {
  for (const [bias,sum,value] of [[-2147483648,-2147483598,0],[-51,-1,0],[-50,0,0],[-49,1,1],
    [0,50,50],[49,99,99],[50,100,100],[51,101,100],
    [2147483597,2147483647,100],[2147483598,-2147483648,0],[2147483647,-2147483599,0]]) {
    const matrix={spriteKeys:[],goalKeys:[{id:20000,indices:[0]}],values:[bias],timestamps:[123]};
    const result=projectGoalAttitude(matrix,20000,null);
    equal(result,{value,similarity:50,signedSum:sum,association:{value:bias,timestamp:123,indices:[0]}});
    assert(!Object.is(result.value,-0),"Returned floating negative zero");
  }
});
await test("native absence contributes zero association, not zero attitude, while ordered duplicate links survive", () => {
  const matrix=associationFixture();
  for (const [code,target] of [[20001,null],[20000,{...matrix.spriteKeys[0],id:8}]]) {
    equal(projectGoalAttitude(matrix,code,target),
      {value:50,similarity:50,signedSum:50,association:{value:0,timestamp:0,indices:[]}});
  }
  matrix.goalKeys[0].indices=[0,0,1];
  matrix.goalKeys.push({id:20000,indices:[2]});
  matrix.spriteKeys.push({...matrix.spriteKeys[0],indices:[1]});
  equal(projectGoalAttitude(matrix,20000,null).value,63);
  equal(projectGoalAttitude(matrix,20000,matrix.spriteKeys[0]).value,75);
});
await test("attitude projection never turns malformed input or native division faults into default 50", async () => {
  await rejects(()=>projectGoalAttitude(null,20000,null),/Association/);
  await rejects(()=>projectGoalAttitude({...associationFixture(),values:[1]},20000,null),/Association/);
  await rejects(()=>projectGoalAttitude(associationFixture(),32768,null),/Association lookup/);
  await rejects(()=>projectGoalAttitude(associationFixture(),20000,undefined),/Association lookup/);
  const matrix=associationFixture();
  matrix.goalKeys[0].indices=[];
  await rejects(()=>projectGoalAttitude(matrix,20000,null),/divide by zero/);
  equal(projectGoalAttitude(matrix,20000,matrix.spriteKeys[0]).value,50);
});
await test("native goal labels preserve class codes and reserved absence rather than registry indices", () => {
  equal(Object.keys(NATIVE_GOAL_LABELS).length,110);
  assert(Object.isFrozen(NATIVE_GOAL_LABELS),"Native labels are mutable");
  equal(NATIVE_GOAL_LABELS[20000],"No specific goal");
  equal(NATIVE_GOAL_LABELS[20045],"GoalIdle");
  equal(NATIVE_GOAL_LABELS[20074],"GoalPropUsed");
  equal(NATIVE_GOAL_LABELS[20085],"GoalSharpenClawsOnSprite");
  equal([20044,20050,20077,20078].map(code=>NATIVE_GOAL_LABELS[code]),
    ["GoalHostPassThrough","GoalJumpThroughHoop","GoalReactToSound","GoalReactToYesNo"]);
  for (const code of [0,44,20109,32767]) equal(NATIVE_GOAL_LABELS[code],undefined);
});
await test("goal tokens resolve explicit registry order, not arithmetic class-code offsets", () => {
  const registry=Object.freeze([20085,20045,-123,20074,20045]);
  for (const [index,code] of [[-1,20000],[0,20085],[1,20045],[2,-123],[3,20074],[4,20045]]) {
    equal(resolveGoalAssociationToken(registry,{goalIndex:index,target:null}),{goalCode:code,target:null});
  }
  equal(resolveGoalAssociationToken([],{goalIndex:-1,target:null}),{goalCode:20000,target:null});
});
await test("native null and EmptySprite take the untargeted branch without reading an identity", () => {
  const empty={kind:"empty",get id(){throw new Error("Read EmptySprite ID");},
    get guidHex(){throw new Error("Read EmptySprite GUID");}};
  for (const target of [null,empty]) {
    const resolved=resolveGoalAssociationToken([],{goalIndex:-1,target});
    equal(resolved,{goalCode:20000,target:null});
    equal(projectGoalAttitude(associationFixture(),resolved.goalCode,resolved.target).value,65);
  }
});
await test("native pet identities preserve GUIDs while non-pets match a zero-GUID class key", () => {
  const matrix=associationFixture();
  matrix.spriteKeys.push({id:7,guidHex:"0".repeat(32),indices:[1]});
  const pet={kind:"pet",id:7,guidHex:matrix.spriteKeys[0].guidHex.toUpperCase()};
  const object={kind:"object",id:7,get guidHex(){throw new Error("Read non-pet GUID");}};
  for (const [target,value,index] of [[pet,80,2],[object,40,1]]) {
    const resolved=resolveGoalAssociationToken([20000],{goalIndex:0,target});
    const result=projectGoalAttitude(matrix,resolved.goalCode,resolved.target);
    equal(result.value,value);
    equal(result.association,{value:value-50,timestamp:0,indices:[index]});
  }
});
await test("token resolution returns independent canonical identity data", () => {
  const target=Object.freeze({kind:"pet",id:-32768,guidHex:"AB".repeat(16)});
  const token=Object.freeze({goalIndex:0,target}), registry=Object.freeze([32767]);
  const resolved=resolveGoalAssociationToken(registry,token);
  equal(resolved,{goalCode:32767,target:{id:-32768,guidHex:"ab".repeat(16)}});
  resolved.target.id=5;
  equal(token.target.id,-32768);
  equal(resolveGoalAssociationToken(registry,token).target.id,-32768);
});
await test("unsupported registry, token and target inputs fail instead of becoming no-specific-goal", async () => {
  for (const registry of [null,{},[32768],[1.5],new Array(1),new Array(65537).fill(20000)]) {
    await rejects(()=>resolveGoalAssociationToken(registry,{goalIndex:-1,target:null}),/Goal registry/);
  }
  for (const token of [null,{}, {goalIndex:-2,target:null},{goalIndex:1,target:null},{goalIndex:0.5,target:null}]) {
    await rejects(()=>resolveGoalAssociationToken([20000],token),/Goal token index/);
  }
  for (const target of [undefined,{},false,{kind:"sprite"},{kind:"pet",id:1,guidHex:"bad"},
    {kind:"pet",id:40000,guidHex:"0".repeat(32)},{kind:"object",id:32768}]) {
    await rejects(()=>resolveGoalAssociationToken([20000],{goalIndex:0,target}),/Goal token target/);
  }
});
await test("the native default registry includes private constructors but omits exported GoalDefendMe", () => {
  const registry=createDefaultGoalRegistry();
  equal(registry.length,107);
  equal(new Set(registry.map(entry=>entry.classId)).size,107);
  assert(Object.isFrozen(NATIVE_DEFAULT_GOAL_CODES),"Default registration order is mutable");
  equal(NATIVE_DEFAULT_GOAL_LIBRARY_ID,0x44454620);
  for (const [index,classId] of [[0,20001],[20,20021],[21,20023],[42,20044],[43,20045],
    [48,20050],[72,20074],[75,20077],[76,20078],[83,20085],[106,20108]]) {
    equal(registry[index],{libraryId:0x44454620,classId});
  }
  assert(!registry.some(entry=>[20000,20022].includes(entry.classId)),"Registered an absent default goal");
  equal(NATIVE_GOAL_LABELS[20022],"GoalDefendMe");
  let registered=[];
  for (const classId of NATIVE_DEFAULT_GOAL_CODES) {
    const result=registerGoalIdentity(registered,{libraryId:0x44454620,classId});
    equal([result.index,result.added],[registered.length,true]);
    registered=result.registry;
  }
  equal(registered,registry);
});
await test("goal registration deduplicates library and class together and never reorders existing entries", () => {
  const original=createDefaultGoalRegistry();
  const duplicate=registerGoalIdentity(original,{libraryId:0x44454620,classId:20045});
  equal([duplicate.index,duplicate.added],[43,false]);
  equal(duplicate.registry,original);
  const otherLibrary=registerGoalIdentity(original,{libraryId:0xffffffff,classId:20045});
  equal([otherLibrary.index,otherLibrary.added],[107,true]);
  equal(otherLibrary.registry.slice(0,107),original);
  const defend=registerGoalIdentity(otherLibrary.registry,{libraryId:0x44454620,classId:20022});
  equal([defend.index,defend.added],[108,true]);
  const token=resolveGoalAssociationToken(defend.registry.map(entry=>entry.classId),{goalIndex:108,target:null});
  equal(token,{goalCode:20022,target:null});
  equal(registerGoalIdentity([{libraryId:0,classId:-1},{libraryId:0,classId:-1}],
    {libraryId:0,classId:-1}).index,0);
});
await test("goal registry projections return independent identities even on duplicate registration", () => {
  const source=Object.freeze(createDefaultGoalRegistry().map(Object.freeze));
  const goal=Object.freeze({libraryId:0x44454620,classId:20045});
  const result=registerGoalIdentity(source,goal);
  result.registry[0].classId=1;
  equal(source[0].classId,20001);
  equal(createDefaultGoalRegistry()[0].classId,20001);
  const added=registerGoalIdentity([],{libraryId:0,classId:-32768});
  equal(added,{registry:[{libraryId:0,classId:-32768}],index:0,added:true});
});
await test("goal registration rejects malformed identity projections without native defaults", async () => {
  const valid={libraryId:0x44454620,classId:20045};
  for (const registry of [null,{},new Array(1),[{}],new Array(65537).fill(valid)]) {
    await rejects(()=>registerGoalIdentity(registry,valid),/Goal registry/);
  }
  for (const goal of [null,{}, {libraryId:-1,classId:0},{libraryId:0x100000000,classId:0},
    {libraryId:1.5,classId:0},{libraryId:0,classId:32768},{libraryId:0,classId:NaN}]) {
    await rejects(()=>registerGoalIdentity([],goal),/Goal registry/);
  }
});
await test("a full registry accepts existing identities but explicitly rejects one more entry", async () => {
  const goal={libraryId:0,classId:1}, registry=new Array(65536).fill(goal);
  const result=registerGoalIdentity(registry,goal);
  equal([result.index,result.added,result.registry.length],[0,false,65536]);
  await rejects(()=>registerGoalIdentity(registry,{libraryId:1,classId:1}),/budget/);
  equal(registry.length,65536);
});
await test("Back Yard's goal-registration event appends its verified identity and repeats retain the index", () => {
  assert(Object.isFrozen(NATIVE_BACK_YARD_GOAL),"Back Yard identity is mutable");
  equal(NATIVE_BACK_YARD_GOAL,{libraryId:0x44454620,classId:20113});
  equal(NATIVE_GOAL_LABELS[20113],"GoalDistantDogBarking");
  const defaults=createDefaultGoalRegistry(), added=registerGoalIdentity(defaults,NATIVE_BACK_YARD_GOAL);
  equal([added.index,added.added,added.registry.length],[107,true,108]);
  equal(added.registry.slice(0,107),defaults);
  const repeated=registerGoalIdentity(added.registry,NATIVE_BACK_YARD_GOAL);
  equal([repeated.index,repeated.added,repeated.registry.length],[107,false,108]);
  equal(repeated.registry,added.registry);
  equal(resolveGoalAssociationToken(repeated.registry.map(entry=>entry.classId),{goalIndex:107,target:null}),
    {goalCode:20113,target:null});
  const matrix=associationFixture();
  matrix.goalKeys[0].id=20113;
  equal(projectGoalAttitude(matrix,20113,null).value,65);
  equal(projectGoalAttitude(matrix,20113,matrix.spriteKeys[0]).value,80);
});
await test("Back Yard registration depends on prior library order without inserting into default indices", () => {
  const defaults=createDefaultGoalRegistry();
  const prior=registerGoalIdentity(defaults,{libraryId:0x44454620,classId:20114}).registry;
  const added=registerGoalIdentity(prior,NATIVE_BACK_YARD_GOAL);
  equal([added.index,added.added],[108,true]);
  equal(added.registry[107].classId,20114);
  const foreign=registerGoalIdentity(defaults,{libraryId:1,classId:20113}).registry;
  equal(registerGoalIdentity(foreign,NATIVE_BACK_YARD_GOAL).index,108);
  equal(registerGoalIdentity(added.registry,{...NATIVE_BACK_YARD_GOAL}).index,108);
  equal(defaults.length,107);
});
await test("native head aim advances with default acceleration and damping without input mutation", () => {
  const initial = [0, 0, 0], target = [64, -64, 0];
  const trace = headAimTrace(initial, target, 80);
  equal(trace.slice(0, 3), [[3, -3, 0], [9, -9, 0], [18, -18, 0]]);
  equal(trace.at(-1), target);
  equal(initial, [0, 0, 0]);
  equal(target, [64, -64, 0]);
  trace[0][0] = 99;
  equal(trace[1], [9, -9, 0]);
  equal(headAimTrace([8, 9, 10], [8, 9, 10], 2), [[8, 9, 10], [8, 9, 10]]);
});
await test("native head yaw crosses the front rather than taking the body-yaw angle shortcut", () => {
  const trace = headAimTrace([120, 120, 120], [-120, -120, -120], 1);
  equal(trace, [[117, 123, 123]]);
  equal(headAimTrace([-120, -120, -120], [120, 120, 120], 1), [[-117, -123, -123]]);
  const yaw = new YawMotion();
  yaw.yaw = 120;
  yaw.enableAim(0, true);
  yaw.setTarget(0, -120);
  equal(yaw.advance().yaw, 123);
});
await test("native head aim validates its finite frame budget and every angle", async () => {
  for (const args of [
    [[0, 0, 0], [0, 0, 0], 0], [[0, 0, 0], [0, 0, 0], 257],
    [[0, 0, 0], [0, 0, 0], 1.5], [new Array(3), [0, 0, 0], 1],
    [[0, 0, 0], [129, 0, 0], 1], [[-129, 0, 0], [0, 0, 0], 1],
    [[0, 0, 0], [0, NaN, 0], 1],
  ]) await rejects(() => headAimTrace(...args), /Head aim requires/);
});
await test("default native idle filter permits infants but excludes newborns, wrong context and real targets", () => {
  for (let age = 0; age <= 100; age++) {
    for (const context of [-1, 0, 1, 2, 3, 4]) {
      for (const primary of [false, true]) for (const secondary of [false, true]) {
        const eligible = age >= 6 && context === 3 && !primary && !secondary;
        const result = idleGoalFilter(age, context, primary, secondary);
        equal([result.eligible, result.filterValue, result.priority], [eligible, eligible ? 50 : 0, eligible ? 75 : null]);
        if (eligible) equal(result.reason, null);
        else assert(typeof result.reason === "string", "Idle rejection had no reason");
      }
    }
  }
  equal(idleGoalFilter(5, 0, true, true).reason, "newborn");
  equal(idleGoalFilter(6, 0, true, true).reason, "search-context");
  equal(idleGoalFilter(6, 3, true, true).reason, "primary-target");
  equal(idleGoalFilter(6, 3, false, true).reason, "secondary-target");
  equal(goalRequestWeight(idleGoalFilter(12, 3, false, false).filterValue, 100), 100);
});
await test("initial idle planning preserves native random consumption and separates species from the shell field", () => {
  let calls = 0;
  for (const shellMode of [-0x80000000, -1, 0, 1, 2, 0x7fffffff]) for (const parameter of [-1, 0, 1, 10]) {
    const plan = initialIdlePlan("dog", shellMode, parameter, () => { calls++; return 0; });
    equal(plan, { planIndex: 53, parameters: [shellMode === 0 ? 601 : parameter === 0 ? 389 : 390,
      parameter === 0 ? 1 : 0, 0] });
  }
  equal(calls, 0);
  for (let sample = 0; sample < 32768; sample++) {
    const plan = initialIdlePlan("cat", 1, 0, () => { calls++; return sample; });
    equal(plan, Math.floor(sample / 4) % 100 < 50
      ? { planIndex: 12, parameters: null } : { planIndex: 53, parameters: [389, 1, 0] });
  }
  equal(calls, 32768);
  equal(initialIdlePlan("cat", 0, -1, () => 200), { planIndex: 53, parameters: [601, 0, 0] });
});
await test("verified idle unified actions map to different species SCP IDs without a fallback", async () => {
  equal([1, 2, 27].map(id => idleActionForSpecies("cat", id)), [210, 146, 13]);
  equal([389, 390, 601].map(id => idleActionForSpecies("cat", id)), [816, 1565, 1148]);
  equal([389, 390, 601].map(id => idleActionForSpecies("dog", id)), [260, 1542, 1235]);
  for (const args of [["cat", 0], ["dog", 1], ["dog", 27], ["dog", 620], ["cat", "389"], ["other", 389], ["__proto__", 389], [["cat"], 389]]) {
    await rejects(() => idleActionForSpecies(...args), /Idle action mapping/);
  }
});
const catMomentViewport = { left: 10, top: 20, right: 30, bottom: 40 };
const catMomentInput = { exiting: false, scriptSkipped: false, scriptResult: 0, offscreenHandled: false };
function catMomentSamples(values) {
  let index = 0;
  return {
    next: () => {
      if (index === values.length) throw new Error("Unexpected CatMoment random draw");
      return values[index++] * 4;
    },
    consumed: () => index,
  };
}
await test("CatMoment entry consumes five native draws and keeps a nonempty local look rectangle", () => {
  const random = catMomentSamples([2,5,6,0,0]);
  equal(createCatMomentState(catMomentViewport, random.next), {
    cycles:0,countdown:0,unifiedAction:1,minimumCycles:3,stopping:false,actorFlag3ea0:true,
    lookRect:{left:15,top:26,right:16,bottom:27},
  });
  equal(random.consumed(),5);
  const zero = catMomentSamples([0,10,20,89,89]);
  const state = createCatMomentState({left:0,top:0,right:0,bottom:0}, zero.next);
  equal(state.lookRect,{left:0,top:0,right:89,bottom:89});
  equal(zero.consumed(),5);
  for (let raw=0;raw<32768;raw++) {
    const result=createCatMomentState(catMomentViewport,()=>raw);
    const draw=raw>>2;
    equal([result.minimumCycles,result.lookRect.left,result.lookRect.top],
      [draw%3+1,10+draw%20,20+draw%20]);
  }
});
await test("CatMoment look, aim-rate and roll commands retain native draw order and bounds", () => {
  const state={...createCatMomentState(catMomentViewport,()=>0),lookRect:{left:10,top:20,right:15,bottom:26}};
  const before=JSON.stringify(state),random=catMomentSamples([39,74,2,3,69,19]);
  const result=stepCatMoment(state,catMomentInput,random.next);
  equal([result.state.cycles,result.state.countdown,random.consumed()],[1,48,6]);
  equal(result.commands,[
    {type:"look-forward"},{type:"head-yaw-aim-rate",value:2500},{type:"head-pitch-aim-rate",value:2500},
    {type:"head-target",point:{x:12,y:23},mode:0},{type:"head-roll-aim-rate",value:2000},
    {type:"head-roll-target",value:9},
  ]);
  equal(JSON.stringify(state),before);
  result.state.lookRect.left=0;
  equal(state.lookRect.left,10);
  const user=catMomentSamples([0,75,70]);
  const other=stepCatMoment(state,catMomentInput,user.next);
  equal([other.state.countdown,user.consumed(),other.commands],[9,3,[{type:"look-at-user"}]]);
});
await test("CatMoment wrapper skips, offscreen handling and exit preserve state and do not consume RNG", () => {
  const state=createCatMomentState(catMomentViewport,()=>0);
  const skipped=stepCatMoment(state,{...catMomentInput,scriptSkipped:true,scriptResult:null},unexpectedSample);
  equal(skipped,{state,commands:[]});
  equal(stepCatMoment(state,{...catMomentInput,offscreenHandled:true},unexpectedSample),
    {state,commands:[{type:"plan-step-status",value:3}]});
  equal(stepCatMoment(state,{...catMomentInput,exiting:true,offscreenHandled:true},unexpectedSample),
    {state,commands:[{type:"stop-social-diversion"},{type:"head-roll-target",value:0},
      {type:"head-roll-reset"},{type:"look-forward"}]});
});
await test("CatMoment countdown advances only after a nongated script call and does not redraw on reaching zero", () => {
  const state={...createCatMomentState(catMomentViewport,()=>0),countdown:1};
  const result=stepCatMoment(state,catMomentInput,unexpectedSample);
  equal([result.state.countdown,result.state.cycles,result.commands],[0,0,[]]);
  const ready=stepCatMoment(state,{...catMomentInput,scriptResult:1},unexpectedSample);
  equal(ready.commands,[{type:"push-action",unifiedAction:1},{type:"pop-script"}]);
});
await test("CatMoment switches action 1 to 2 then toggles 2 and 27 only after five look cycles", () => {
  for(const [action,expected] of [[1,2],[2,27],[27,2]]) {
    const state={...createCatMomentState(catMomentViewport,()=>0),cycles:5,unifiedAction:action};
    const random=catMomentSamples([0,75,70,39]);
    const result=stepCatMoment(state,catMomentInput,random.next);
    equal([result.state.cycles,result.state.unifiedAction,random.consumed()],[6,expected,4]);
    const edge=catMomentSamples([0,75,70,40]);
    equal(stepCatMoment(state,catMomentInput,edge.next).state.unifiedAction,action);
  }
  const random=catMomentSamples([0,75,70]);
  equal(stepCatMoment({...createCatMomentState(catMomentViewport,()=>0),cycles:4},
    catMomentInput,random.next).state.unifiedAction,1);
  equal(random.consumed(),3);
});
await test("CatMoment stopping uses exact 25/90 thresholds and performs a final action before signalling status 3", () => {
  const base={...createCatMomentState(catMomentViewport,()=>0),countdown:2,unifiedAction:27};
  for(const cycles of [2,4,5,6]) for(let raw=0;raw<32768;raw++) {
    let calls=0;
    const result=stepCatMoment({...base,cycles},{...catMomentInput,scriptResult:1},()=>{calls++;return raw;});
    const stop=(raw>>2)%100<(cycles<5?25:90);
    equal([result.state.stopping,calls,result.commands],[
      stop,1,[{type:"push-action",unifiedAction:stop?1:27},{type:"pop-script"}],
    ]);
  }
  const first=stepCatMoment({...base,cycles:2},{...catMomentInput,scriptResult:1},()=>0);
  const last=stepCatMoment(first.state,{...catMomentInput,scriptResult:1},unexpectedSample);
  equal(last.commands,[{type:"plan-step-status",value:3}]);
  equal(stepCatMoment({...base,cycles:1},{...catMomentInput,scriptResult:1},unexpectedSample).state.stopping,false);
  equal(stepCatMoment({...base,stopping:true},{...catMomentInput,scriptResult:2},unexpectedSample).commands,[]);
});
await test("CatMoment retains look updates before checking an already pending stop", () => {
  const state={...createCatMomentState(catMomentViewport,()=>0),cycles:3,stopping:true};
  const random=catMomentSamples([0,75,70]);
  const result=stepCatMoment(state,{...catMomentInput,scriptResult:1},random.next);
  equal(result.commands,[{type:"look-at-user"},{type:"plan-step-status",value:3}]);
  equal([result.state.cycles,random.consumed()],[4,3]);
});
await test("CatMoment rejects missing runtime inputs and propagates RNG failures without mutating state", async () => {
  for(const viewport of [null,{}, {...catMomentViewport,left:31},{...catMomentViewport,bottom:Infinity},
    {...catMomentViewport,right:0x7fffffff}]) {
    await rejects(()=>createCatMomentState(viewport,()=>0),/CatMoment initialization/);
  }
  const state=createCatMomentState(catMomentViewport,()=>0),before=JSON.stringify(state);
  for(const patch of [{countdown:49},{countdown:-1},{minimumCycles:0},{cycles:1.5},{stopping:0},
    {unifiedAction:389},{actorFlag3ea0:false},{lookRect:null}]) {
    await rejects(()=>stepCatMoment({...state,...patch},catMomentInput,()=>0),/CatMoment update/);
  }
  for(const patch of [{scriptSkipped:0},{scriptSkipped:true},{scriptResult:null},{scriptResult:1.5},
    {offscreenHandled:undefined},{exiting:0}]) {
    await rejects(()=>stepCatMoment(state,{...catMomentInput,...patch},()=>0),/CatMoment update/);
  }
  await rejects(()=>stepCatMoment(state,catMomentInput,()=>32768),/rand sample/);
  const failure=Error("CatMoment RNG unavailable");let caught;
  try { stepCatMoment(state,catMomentInput,()=>{throw failure;}); } catch(error) { caught=error; }
  assert(caught===failure,"Random failure was replaced");
  equal(JSON.stringify(state),before);
});
await test("idle primitives reject malformed or unavailable runtime inputs rather than inventing them", async () => {
  for (const args of [[-1, 3, false, false], [101, 3, false, false], [5.5, 3, false, false],
    [12, 3.1, false, false], [12, NaN, false, false], [12, 3, 0, false], [12, 3, false, null]]) {
    await rejects(() => idleGoalFilter(...args), /Idle eligibility/);
  }
  for (const args of [["cat", 0x80000000, 0], ["cat", true, 0], ["dog", 1, NaN], ["bird", 0, 0],
    ["cat", 0, 0x80000000]]) {
    await rejects(() => initialIdlePlan(...args, () => 0), /Idle planning/);
  }
  await rejects(() => initialIdlePlan("dog", 1, 0, null), /Idle planning/);
  await rejects(() => initialIdlePlan("cat", 1, 0, () => 32768), /rand sample/);
});
await test("pet shell callbacks test the actual shell field and ignore the evaluated parameter", () => {
  for(const shellField30 of [-0x80000000,-1,0,1,0x7fffffff]) for(const parameter of [-1,0,1,99]) {
    equal(evaluatePetScriptCallback(2,parameter,{shellField30},unexpectedSample),Number(shellField30===0));
  }
  for(const type of [-0x80000000,-1,3,100,0x7fffffff]) {
    equal(evaluatePetScriptCallback(type,1,null,unexpectedSample),0);
  }
});
await test("pet percent callbacks consume one shifted raw sample even at out-of-range thresholds", () => {
  for(const threshold of [-1,0,1,49,50,99,100,101]) for(let raw=0;raw<32768;raw++) {
    let calls=0;
    equal(evaluatePetScriptCallback(0,threshold,null,()=>{calls++;return raw;}),
      Number(Math.floor(raw/4)%100<threshold));
    equal(calls,1);
  }
});
await test("pet adult-sound callbacks invoke the supplied predicate once without inventing age rules", () => {
  for(const value of [false,true]) {
    let calls=0;
    equal(evaluatePetScriptCallback(1,-1,{canSoundAdult:()=>{calls++;return value;}},unexpectedSample),Number(value));
    equal(calls,1);
  }
});
await test("pet callbacks reject missing facts, asynchronous results and invalid raw samples", async () => {
  for(const [type,parameter] of [[null,0],[1.5,0],[2,NaN],[2,0x80000000]]) {
    await rejects(()=>evaluatePetScriptCallback(type,parameter,{},()=>0),/signed type and parameter/);
  }
  await rejects(()=>evaluatePetScriptCallback(0,50,null,null),/raw random provider/);
  await rejects(()=>evaluatePetScriptCallback(0,50,null,()=>32768),/rand sample/);
  await rejects(()=>evaluatePetScriptCallback(1,0,{},unexpectedSample),/adult-sound predicate/);
  for(const value of [1,null,Promise.resolve(true)]) {
    await rejects(()=>evaluatePetScriptCallback(1,0,{canSoundAdult:()=>value},unexpectedSample),/explicit boolean/);
  }
  for(const shellField30 of [undefined,null,true,1.5]) {
    await rejects(()=>evaluatePetScriptCallback(2,0,{shellField30},unexpectedSample),/explicit signed shellField30/);
  }
});

await test("native goal weights truncate attitude before multiplying the filter result", () => {
  for (let attitude = 0; attitude <= 100; attitude++) {
    for (let filter = 0; filter <= 100; filter++) {
      equal(goalRequestWeight(filter, attitude), filter * (attitude < 50 ? 0 : attitude < 100 ? 1 : 2));
    }
  }
  equal([49, 50, 99, 100].map(attitude => goalRequestWeight(50, attitude)), [0, 50, 50, 100]);
});
await test("native goal choice preserves inclusive boundaries, zero entries and registry order", () => {
  const weights = [0, 50, 0, 100, 0], before = JSON.stringify(weights);
  for (let sample = 0; sample < 32768; sample++) {
    const draw = Math.floor(sample / 4) % 151;
    equal(chooseGoalRequest(weights, () => sample), { index: draw <= 50 ? 1 : 3, total: 150, draw });
  }
  equal(JSON.stringify(weights), before);
  equal(chooseGoalRequest([1, 1], () => 0).index, 0);
  equal(chooseGoalRequest([1, 1], () => 4).index, 0);
  equal(chooseGoalRequest([1, 1], () => 8).index, 1);
});
await test("goal choice consumes exactly one rand result only for a positive total", () => {
  let calls = 0;
  const random = () => { calls++; return 32767; };
  equal(chooseGoalRequest([], random), { index: null, total: 0, draw: null });
  equal(chooseGoalRequest([0, 0], random), { index: null, total: 0, draw: null });
  equal(calls, 0);
  equal(chooseGoalRequest([5], random), { index: 0, total: 5, draw: 1 });
  equal(calls, 1);
  equal(chooseGoalRequest([0, 0x7ffffffe], random), { index: 1, total: 0x7ffffffe, draw: 8191 });
  equal(goalRequestWeight(0x3fffffff, 100), 0x7ffffffe);
});
await test("goal primitives reject unsupported overflow and invalid inputs without drawing randomness", async () => {
  for (const args of [[-1, 50], [1.5, 50], [1, 101], [1, -1], [1, 50.5],
    [0x40000000, 100], [0x7fffffff, 50], [Infinity, 50], [true, 50]]) {
    await rejects(() => goalRequestWeight(...args), /Goal weight/);
  }
  let calls = 0;
  for (const weights of [null, [-1], [1.1], [true], [NaN], Array(2), Array(4097).fill(0),
    [0x7ffffffe, 1], [0x7fffffff]]) {
    await rejects(() => chooseGoalRequest(weights, () => { calls++; return 0; }), /Goal/);
  }
  equal(calls, 0);
  for (const sample of [-1, 32768, .5, NaN, true]) {
    await rejects(() => chooseGoalRequest([1], () => sample), /rand sample/);
  }
  await rejects(() => chooseGoalRequest([1], null), /Goal selection/);
});

const action = (id, from, to, eligible = true) => ({
  id, startState: from, endState: to, transitionEligible: eligible, scriptCount: 1,
});
const stateModel = actions => createTransitionModel({
  stateCount: 20, startState: 19, headerWords: [0, 0], actions,
});
function stateScript(body, descriptor) {
  const result = script(body, descriptor.id);
  result.action.start_state = descriptor.startState;
  result.action.end_state = descriptor.endState;
  return result;
}
async function rejects(work, pattern) {
  try { await work(); } catch (cause) {
    assert(pattern.test(cause.message), cause.message);
    return;
  }
  throw new Error(`Expected rejection: ${pattern}`);
}

await test("inclusive ascending, descending and singleton sequences", async () => {
  equal((await run([op("sequence2", 1, 3), op("sequence2", 3, 1), op("sequence2", 9, 9)])).frameIds, [1, 2, 3, 3, 2, 1, 9]);
});
await test("counted nested loops execute the exact number of iterations", async () => {
  equal((await run([op("startBlockLoop1", 2), op("frame", 1), op("startBlockLoop1", 3),
    op("frame", 2), op("endBlock0"), op("endBlock0"), op("frame", 9)])).frameIds, [1, 2, 2, 2, 1, 2, 2, 2, 9]);
});
await test("zero loop skips its whole nested body", async () => {
  equal((await run([op("startBlockLoop1", 0), op("startBlockLoop1", 3),
    op("frame", 2), op("endBlock0"), op("endBlock0"), op("frame", 9)])).frameIds, [9]);
});
await test("callback blocks retain integer counts, else selection and one invocation per entry", async () => {
  const root=script([op("startBlockCallback2",2,1),op("frame",7),op("endBlock0"),
    op("startBlockElse0"),op("frame",9),op("endBlock0"),op("frame",4)]);
  const before=JSON.stringify(root);
  for(const count of [0,1,3]) {
    const seen=[];
    const trace=await runTrace(root,[],noCalls,1,null,null,(type,parameter)=>{seen.push([type,parameter]);return count;});
    equal(trace.frameIds,[...(count?Array(count).fill(7):[9]),4]);
    equal(seen,[[2,1]]);
    assert(trace.events.includes(`Callback 2(1): ${count} at output boundary 0 (action 1, pool word 1)`),
      "Callback result lost its execution location");
  }
  equal(JSON.stringify(root),before);
});
await test("callback operands resolve in order at every entry rather than during preparation", async () => {
  const root=script([op("startBlockLoop1",2),op("startBlockCallback2",rand(0,1),rand(10,20)),
    op("frame",7),op("endBlock0"),op("endBlock0")]);
  const seen=[];
  const trace=await runTrace(root,[],noCalls,1,null,null,(type,parameter)=>{seen.push([type,parameter]);return 1;});
  equal(seen,[[0,14],[1,17]]);
  equal(trace.frameIds,[7,7]);
});
await test("skipped nested callback blocks consume no operands or callback calls", async () => {
  const body=[op("startBlockLoop1",0),op("startBlockCallback2",rand(0,10),rand(0,10)),
    op("frame",7),op("endBlock0"),op("endBlock0"),rand(10,20)];
  const trace=await runTrace(script(body),[],noCalls,1,null,null,unexpectedSample);
  equal(trace.frameIds,(await run([rand(10,20)])).frameIds);
});
await test("callback block results remain sprite-level across called actions and following else blocks", async () => {
  const root=script([op("playAction2",2,1),op("startBlockElse0"),op("frame",9),op("endBlock0")]);
  const child=script([op("startBlockCallback2",2,0),op("frame",7),op("endBlock0")],2);
  for(const count of [0,2]) {
    const trace=await runTrace(root,[{id:2,scriptCount:1}],async()=>child,1,null,null,()=>count);
    equal(trace.frameIds,count?[7,7]:[9]);
  }
});
await test("callbacks preserve the native 999 nondecrementing sentinel and normal trace budgets", async () => {
  const root=script([op("startBlockCallback2",2,0),op("frame",7),op("endBlock0")]);
  let calls=0;
  await rejects(()=>runTrace(root,[],noCalls,1,null,null,()=>{calls++;return 999;}),/budget|limit/);
  equal(calls,1);
});
await test("callback inputs and provider failures are explicit and unsupported bodies are not bypassed", async () => {
  const root=script([op("startBlockCallback2",2,0),op("frame",7),op("endBlock0")]);
  await rejects(()=>runTrace(root,[],noCalls),/explicit runtime callback resolver/);
  for(const result of [-1,1.5,true,undefined,0x80000000,Promise.resolve(1)]) {
    await rejects(()=>runTrace(root,[],noCalls,1,null,null,()=>result),/block count synchronously/);
  }
  await rejects(()=>runTrace(root,[],noCalls,1,null,null,()=>{throw Error("callback failed");}),
    /Action 1, variant 0, pool word 1: callback failed/);
  await rejects(()=>runTrace(script([op("startBlockCallback2",2,0),op("lookAtUser0"),op("endBlock0")]),
    [],noCalls,1,null,null,unexpectedSample),/Unsupported lookAtUser0.*no effects were skipped/);
  await rejects(()=>runTrace(script([op("startBlockCallback2",2),op("endBlock0")]),
    [],noCalls,1,null,null,()=>1),/Invalid operands/);
});
await test("literal-bound random endpoints and seed replay", async () => {
  equal((await run([rand(10, 13)], 1972)).frameIds, [10]);
  equal((await run([rand(10, 13)], 1500)).frameIds, [13]);
  const body = Array.from({ length: 20 }, () => rand(10, 20));
  equal(await run(body, 42), await run(body, 42));
  assert(JSON.stringify((await run(body, 42)).frameIds) !== JSON.stringify((await run(body, 43)).frameIds), "Seeds must affect choices");
});
await test("sequence randomness is expanded once before loops", async () => {
  const trace = await run([op("startBlockLoop1", 3), op("sequence2", rand(1, 4), 5), op("endBlock0")]);
  const length = trace.frameIds.length / 3;
  equal(trace.frameIds.slice(0, length), trace.frameIds.slice(length, length * 2));
  equal(trace.frameIds.slice(0, length), trace.frameIds.slice(length * 2));
});
await test("calls return to caller, repetitions execute in preparation order", async () => {
  const choices = [];
  const root = script([op("frame", 0), op("playAction2", 2, 3), op("frame", 9)]);
  const result = await runTrace(root, [{ id: 2, scriptCount: 8 }], async (id, variant) => {
    choices.push(variant);
    return script([op("frame", variant + 10)], id, variant);
  }, 1);
  equal(result.frameIds, [0, ...choices.map(i => i + 10), 9]);
  equal(result.calls, 4);
  equal(result.events.filter(event => event.startsWith("Enter")).length, 4);
});
await test("zero and negative call counts do not resolve missing actions", async () => {
  equal((await run([op("playAction2", 123, 0), op("playAction2", 123, -1)])).frameIds, []);
});
await test("random loop count is inclusive and evaluated at entry", async () => {
  equal((await run([op("startBlockLoop1", rand(2, 2)), op("frame", 7), op("endBlock0")])).frameIds, [7, 7]);
});
await test("unsupported effects fail even in a zero-count block", async () => {
  await rejects(() => run([op("startBlockLoop1", 0), op("alignBallToPtSetup3", 0, 0, 0), op("endBlock0")]), /Unsupported alignBallToPtSetup3.*pool word/);
});
await test("screen-target research helpers do not enable world-look commands or skip their effects", async () => {
  for (const command of ["lookAtRandomPt0", "lookAtUser0", "lookFoward0"]) {
    const error = new RegExp(`Unsupported ${command}.*no effects were skipped`);
    await rejects(() => run([op(command), op("frame", 1)]), error);
    await rejects(() => run([op("startBlockChance1", 0), op(command), op("endBlock0")]), error);
    await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
      async () => script([op(command), op("frame", 1)], 2)), error);
  }
});
await test("missing action fails without resource fallback", async () => {
  await rejects(() => run([op("playAction2", 123, 1)]), /missing.*selected resource/);
});
await test("resolver failures remain explicit", async () => {
  await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
    async () => { throw new Error("Network unavailable"); }), /Network unavailable/);
});
await test("wrong resolved variant fails", async () => {
  await rejects(() => runTrace(script([op("playAction2", 2, 1)]), [{ id: 2, scriptCount: 1 }],
    async () => script([], 3)), /does not match/);
});
await test("recursive calls hit the depth bound", async () => {
  const recursive = script([op("playAction2", 1, 1)]);
  await rejects(() => runTrace(recursive, [{ id: 1, scriptCount: 1 }], async () => recursive), /depth limit/);
});
await test("call count is bounded before allocating children", async () => {
  await rejects(() => run([op("playAction2", 1, TRACE_LIMITS.calls)]), /call budget/);
});
await test("native 999 infinite-loop sentinel cannot freeze browser", async () => {
  await rejects(() => run([op("startBlockLoop1", 999), op("endBlock0")]), /Instruction budget/);
});
await test("frame limit is exact including loop-generated frames", async () => {
  equal((await run([op("sequence2", 0, 4095)])).frameIds.length, 4096);
  await rejects(() => run([op("sequence2", 0, 4096)]), /frame limit/);
  await rejects(() => run([op("startBlockLoop1", 4097), op("frame", 1), op("endBlock0")]), /frame limit/);
});
await test("malformed loop nesting and boundary markers fail", async () => {
  await rejects(() => run([op("endBlock0")]), /Unmatched/);
  await rejects(() => run([op("startBlockLoop1", 1)]), /Unclosed/);
  await rejects(() => run([op("endPos")]), /Interior/);
  await rejects(() => run([op("startBlockLoop1", -1), op("endBlock0")]), /Negative/);
});
await test("block nesting bound is enforced", async () => {
  await rejects(() => run([...Array.from({ length: 17 }, () => op("startBlockLoop1", 1)),
    ...Array.from({ length: 17 }, () => op("endBlock0"))]), /nesting limit/);
});
await test("nested/reversed random bounds are rejected rather than guessed", async () => {
  await rejects(() => run([rand(rand(1, 2), 3)]), /literal/);
  await rejects(() => run([rand(3, 1)]), /ordered/);
});
await test("invalid seeds, frame IDs and operand counts fail", async () => {
  for (const seed of [-1, 1.5, 0x100000000, NaN]) await rejects(() => run([], seed), /Seed/);
  await rejects(() => run([op("frame", -1)]), /frame ID/);
  await rejects(() => run([op("frame", 0x40000000)]), /frame ID/);
  await rejects(() => run([op("sequence2", 1)]), /operands/);
});
await test("source scripts remain unchanged", async () => {
  const root = script([op("startBlockLoop1", 2), op("sequence2", 3, 1), op("endBlock0")]);
  const before = JSON.stringify(root);
  await runTrace(root, [], noCalls);
  equal(JSON.stringify(root), before);
});

await test("transition paths prefer the shortest eligible chain up to five actions", async () => {
  for (let length = 1; length <= 5; length++) {
    const actions = Array.from({ length }, (_, i) => action(i + 1, i + 1, i + 2));
    equal(stateModel(actions).plan(1, length + 1).actionIds, actions.map(a => a.id));
  }
  equal(stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 1, 3)]).plan(1, 3).actionIds, [3]);
  await rejects(async () => stateModel(Array.from({ length: 6 }, (_, i) => action(i + 1, i + 1, i + 2))).plan(1, 7), /five actions/);
});
await test("transition eligibility is not inferred from differing states", async () => {
  await rejects(async () => stateModel([action(1, 1, 2, false)]).plan(1, 2), /No eligible transition/);
  await rejects(async () => stateModel([action(0, 1, 2)]).plan(1, 2), /No eligible transition/);
});
await test("duplicate edges retain lowest action ID and report a warning", async () => {
  const model = stateModel([action(5, 1, 2), action(2, 1, 2)]);
  equal(model.plan(1, 2).actionIds, [2]);
  equal(model.warnings.length, 1);
});
await test("native four-step tie order prioritizes the last intermediate before the middle", async () => {
  const model = stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 3, 8), action(4, 8, 10),
    action(5, 2, 4), action(6, 4, 7), action(7, 7, 10)]);
  equal(model.plan(1, 10).actionIds, [1, 5, 6, 7]);
});
await test("native five-step tie order is not ordinary breadth-first order", async () => {
  const model = stateModel([action(1, 1, 2), action(2, 2, 3), action(3, 3, 4), action(4, 4, 9), action(5, 9, 10),
    action(6, 2, 5), action(7, 5, 6), action(8, 6, 8), action(9, 8, 10)]);
  equal(model.plan(1, 10).actionIds, [1, 6, 7, 8, 9]);
});
await test("default and preserve states follow native bypass and state-update rules", async () => {
  const model = stateModel([]);
  equal(model.plan(1, 1), { actionIds: [], state: 1 });
  equal(model.plan(1, 0), { actionIds: [], state: 1 });
  equal(model.plan(0, 2), { actionIds: [], state: 0 });
  equal(model.plan(1, 19), { actionIds: [], state: 19 });
  equal(model.plan(19, 2), { actionIds: [], state: 19 });
  equal(model.advance(3, 0), 3);
  equal(model.advance(3, 5), 5);
  await rejects(async () => model.plan(-1, 2), /Invalid state/);
  await rejects(async () => model.plan(1, 20), /Invalid state/);
});
await test("unsupported downloaded state tables fail explicitly", async () => {
  await rejects(async () => createTransitionModel({ stateCount: 20, startState: 19, headerWords: [0, 2], actions: [] }), /downloaded/);
});
await test("transition search is bounded even with a dense unreachable graph", async () => {
  const actions = [];
  const add = (from, to) => actions.push(action(actions.length + 1, from, to));
  for (let i = 0; i < 40; i++) {
    add(1, 2 + i);
    add(100 + i, 150);
    for (let j = 0; j < 40; j++) {
      add(2 + i, 50 + j);
      add(50 + i, 160 + j);
    }
  }
  const model = createTransitionModel({ stateCount: 256, startState: 255, headerWords: [0, 0], actions });
  await rejects(async () => model.plan(1, 150), /search budget/);
});
await test("automatic bridges execute before the selected root and update final state", async () => {
  const rootAction = action(9, 3, 4, false);
  const actions = [action(1, 1, 2), action(2, 2, 3), rootAction];
  const resolve = async id => stateScript([op("frame", id)], actions.find(a => a.id === id));
  const result = await runTrace(await resolve(9), actions, resolve, 1, { model: stateModel(actions), initialState: 1 });
  equal(result.frameIds, [1, 2, 9]);
  equal([result.initialState, result.finalState, result.transitionCount], [1, 4, 2]);
});
await test("repeated calls plan from preceding declared ends, nested calls from live state", async () => {
  const actions = [action(1, 1, 2), action(2, 3, 2), action(3, 3, 4),
    action(8, 2, 3, false), action(9, 0, 0, false), action(10, 4, 5, false)];
  const resolve = async id => stateScript(id === 9
    ? [op("playAction2", 8, 2), op("playAction2", 10, 1)] : [op("frame", id)], actions.find(a => a.id === id));
  const result = await runTrace(await resolve(9), actions, resolve, 1, { model: stateModel(actions), initialState: 1 });
  equal(result.frameIds, [1, 8, 2, 8, 3, 10]);
  equal([result.finalState, result.transitionCount], [5, 3]);
});
await test("unsupported bridge instructions and absent routes never produce fallback playback", async () => {
  const actions = [action(1, 1, 2), action(2, 2, 3, false)];
  const root = stateScript([op("frame", 2)], actions[1]);
  await rejects(() => runTrace(root, actions, async () => stateScript([op("alignBallToPtSetup3", 0, 0, 0)], actions[0]), 1,
    { model: stateModel(actions), initialState: 1 }), /Unsupported alignBallToPtSetup3/);
  await rejects(() => runTrace(root, actions, noCalls, 1,
    { model: stateModel(actions), initialState: 7 }), /No eligible transition/);
});

await test("chance uses a strict less-than threshold over 0 through 99", async () => {
  const body = threshold => [op("startBlockChance1", threshold), op("frame", 7), op("endBlock0"),
    op("startBlockElse0"), op("frame", 8), op("endBlock0")];
  equal((await run(body(23), 1)).frameIds, [8]);
  equal((await run(body(24), 1)).frameIds, [7]);
  equal((await run(body(0), 1)).frameIds, [8]);
  equal((await run(body(100), 1)).frameIds, [7]);
  equal((await run(body(-1), 1)).frameIds, [8]);
  equal((await run(body(101), 1)).frameIds, [7]);
});
await test("chance evaluates random operands before drawing its probability roll", async () => {
  const trace = await run([op("startBlockChance1", rand(30, 30)), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")], 1);
  equal(trace.frameIds, [2]);
  assert(trace.events.some(event => event.startsWith("Chance 36 < 30: skip")), "Wrong random draw order");
});
await test("nested chance blocks and else do not overwrite their outer block result", async () => {
  equal((await run([op("startBlockChance1", 100), op("startBlockChance1", 0), op("frame", 1),
    op("endBlock0"), op("startBlockElse0"), op("frame", 2), op("endBlock0"), op("endBlock0"),
    op("startBlockElse0"), op("frame", 3), op("endBlock0")])).frameIds, [2]);
});
await test("else uses the original loop count, not its decremented remainder", async () => {
  equal((await run([op("startBlockLoop1", 2), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")])).frameIds, [1, 1]);
  equal((await run([op("startBlockLoop1", 0), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0")])).frameIds, [2]);
});
await test("successive else blocks invert the result each time", async () => {
  equal((await run([op("startBlockChance1", 0), op("endBlock0"),
    op("startBlockElse0"), op("frame", 1), op("endBlock0"),
    op("startBlockElse0"), op("frame", 2), op("endBlock0"),
    op("startBlockElse0"), op("frame", 3), op("endBlock0")])).frameIds, [1, 3]);
});
await test("block results survive calls at the same runtime nesting depth", async () => {
  const child = script([op("startBlockChance1", 0), op("endBlock0")], 2);
  const root = script([op("startBlockChance1", 100), op("endBlock0"), op("playAction2", 2, 1),
    op("startBlockElse0"), op("frame", 9), op("endBlock0")]);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.frameIds, [9]);
});
await test("else without an initialized block result fails rather than inventing state", async () => {
  await rejects(() => run([op("startBlockElse0"), op("frame", 1), op("endBlock0")]), /no previous block result/);
});
await test("runtime block depth is bounded across recursive action calls", async () => {
  const root = script([op("startBlockChance1", 100), op("playAction2", 1, 1), op("endBlock0")]);
  await rejects(() => runTrace(root, [{ id: 1, scriptCount: 1 }], async () => root), /Runtime block nesting/);
});
await test("unselected branches do not resolve calls or emit cues", async () => {
  const trace = await run([op("startBlockChance1", 0), op("playAction2", 999, 1), op("cueCode1", 4),
    op("endBlock0"), op("frame", 1)]);
  equal(trace.cues, []);
  equal(trace.frameCueMasks, [0]);
});
await test("cue bits accumulate idempotently until the next frame, then reset", async () => {
  const trace = await run([op("cueCode1", 0), op("cueCode1", 31), op("cueCode1", 31),
    op("sequence2", 2, 4), op("cueCode1", 5), op("frame", 8)]);
  equal(trace.frameCueMasks, [0x80000001, 0, 0, 32]);
  equal(trace.completionCueMask, 0);
  equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[0, 0], [31, 0], [31, 0], [5, 3]]);
  equal([trace.cues[0].actionId, trace.cues[0].scriptIndex, trace.cues[0].wordOffset], [1, 0, 1]);
});
await test("cues cross calls and returns without becoming action-scoped flags", async () => {
  const child = script([op("frame", 2), op("cueCode1", 3)], 2);
  const trace = await runTrace(script([op("cueCode1", 1), op("playAction2", 2, 1), op("frame", 4)]),
    [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.frameCueMasks, [2, 8]);
  equal(trace.cues.map(cue => cue.actionId), [1, 2]);
});
await test("cues after the final frame remain completion signals, not retroactive frame flags", async () => {
  const trace = await run([op("frame", 2), op("cueCode1", 19)]);
  equal(trace.frameCueMasks, [0]);
  equal(trace.completionCueMask, 1 << 19);
  equal(trace.cues[0].frameIndex, trace.frameIds.length);
  const empty = await run([op("cueCode1", 4)]);
  equal(empty.frameCueMasks, []);
  equal(empty.completionCueMask, 16);
});
await test("cue operands support literal-bound random values and reject invalid IDs", async () => {
  equal((await run([op("cueCode1", rand(7, 7)), op("frame", 0)])).frameCueMasks, [128]);
  for (const code of [-1, 32]) await rejects(() => run([op("cueCode1", code)]), /Cue code/);
});
await test("unsupported effects in false chance branches still fail preflight", async () => {
  await rejects(() => run([op("startBlockChance1", 0), op("alignBallToPtSetup3", 0, 0, 0), op("endBlock0")]), /Unsupported/);
});

await test("native angles use 256 units and preserve signed half-turn endpoints", () => {
  for (const [input, expected] of [[0, 0], [128, 128], [-128, -128], [129, -127],
    [-129, 127], [256, 0], [-256, 0], [384, 128], [-384, -128],
    [0x7fffffff, -1], [-0x80000000, 0]]) equal(normalizePetzAngle(input), expected);
});
await test("yaw starts at zero and advances once per sequence frame, including reverse sequences", async () => {
  const trace = await run([op("frame", 0), op("setFudgerDrift2", 0, 2), op("sequence2", 5, 3)]);
  equal(trace.frameIds, [0, 5, 4, 3]);
  equal(trace.motionFrames, [{ yaw: 0, step: 0 }, { yaw: 2, step: 2 }, { yaw: 4, step: 2 }, { yaw: 6, step: 2 }]);
  equal(trace.finalMotion, { yaw: 6, channelYaw: 6, drift: 2, mode: "drift", target: 0, aimEnabled: false,
    velocity: 0, rate: 10, acceleration: 10 / 3, damping: .9, braking: 0,
    alignment: { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 } });
});
await test("drift wraps both directions and records the commanded step", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 127), op("sequence2", 0, 2),
    op("setFudgerDrift2", 0, -128), op("sequence2", 3, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [127, -2, 125, -3, 125]);
  equal(trace.motionFrames.map(item => item.step), [127, 127, 127, -128, -128]);
});
await test("drift uses signed 32-bit addition before native normalization", () => {
  const motion = new YawMotion();
  motion.set(0, 0x7fffffff);
  equal(motion.advance(), { yaw: -1, step: 0x7fffffff });
  motion.set(0, -0x80000000);
  equal(motion.advance(), { yaw: -1, step: -0x80000000 });
});
await test("zero drift holds yaw; completion directives do not change earlier frames", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 3), op("cueCode1", 19), op("sequence2", 0, 1),
    op("setFudgerDrift2", 0, 0), op("frame", 2), op("setFudgerDrift2", 0, -5)]);
  equal(trace.motionFrames, [{ yaw: 3, step: 3 }, { yaw: 6, step: 3 }, { yaw: 6, step: 0 }]);
  equal(trace.frameCueMasks, [1 << 19, 0, 0]);
  equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [6, -5, "drift"]);
});
await test("yaw and drift persist across calls, repetitions and parent resumption", async () => {
  const root = script([op("setFudgerDrift2", 0, 2), op("playAction2", 2, 2), op("frame", 9)]);
  const child = script([op("startBlockLoop1", 2), op("frame", 1), op("endBlock0")], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4, 6, 8, 10]);
});
await test("motion randomness is reproducible and skipped branches do not set drift", async () => {
  const body = [op("startBlockChance1", 0), op("setFudgerDrift2", 0, 20), op("endBlock0"),
    op("setFudgerDrift2", 0, rand(2, 5)), op("frame", 1)];
  equal((await run(body)).motionFrames, [{ yaw: 3, step: 3 }]);
  equal((await run(body)).motionFrames, (await run(body)).motionFrames);
});
await test("empty traces expose final drift without advancing yaw; runs are isolated", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 5)]);
  equal(trace.motionFrames, []);
  equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [0, 5, "drift"]);
  equal((await run([op("frame", 0)])).motionFrames, [{ yaw: 0, step: 0 }]);
});
await test("other channels, alignment and invalid motion values are rejected", async () => {
  for (const channel of [-1, 1, 58, 59, 72]) {
    await rejects(() => run([op("setFudgerDrift2", channel, 2)]), /Unsupported Fudger channel/);
  }
  await rejects(() => run([op("alignBallToPtSetup3", 0, 0, 0)]), /Unsupported/);
  for (const value of [NaN, 1.5, 0x80000000, -0x80000001]) {
    await rejects(() => new YawMotion().set(0, value), /signed 32-bit/);
    await rejects(() => normalizePetzAngle(value), /signed 32-bit/);
  }
});

await test("native yaw baseline is idle with aiming disabled and recovered rate defaults", () => {
  equal(new YawMotion().snapshot(), { yaw: 0, channelYaw: 0, drift: 0, mode: "idle", target: 0, aimEnabled: false,
    velocity: 0, rate: 10, acceleration: 10 / 3, damping: .9, braking: 0,
    alignment: { target: 0, pending: false, remaining: 0, increment: 0, accumulated: 0 } });
});
await test("setting a target selects aim but does not enable it", async () => {
  const trace = await run([op("setFudgerTarget2", 0, 20), op("sequence2", 0, 2)]);
  equal(trace.motionFrames, Array.from({ length: 3 }, () => ({ yaw: 0, step: 0 })));
  equal([trace.finalMotion.mode, trace.finalMotion.target, trace.finalMotion.aimEnabled], ["aim", 20, false]);
});
await test("aim accelerates, brakes and captures its target in both directions", async () => {
  for (const sign of [1, -1]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, sign * 20), op("enableFudgeAim1", 0), op("sequence2", 0, 6)]);
    equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12, 16, 18, 20, 20].map(yaw => yaw * sign));
    equal(trace.motionFrames.map(item => item.step), [2, 4, 6, 4, 2, 2, 0].map(step => step * sign));
    equal(trace.finalMotion.velocity, 0);
  }
});
await test("aim rounds signed halves away from zero before damping velocity", async () => {
  for (const sign of [1, -1]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 400, 2, 50, 0),
      op("setFudgerTarget2", 0, 30 * sign), op("enableFudgeAim1", 0), op("sequence2", 0, 2)]);
    equal(trace.motionFrames.map(item => item.yaw), [2, 5, 9].map(yaw => yaw * sign));
    equal(trace.finalMotion.velocity, 1.75 * sign);
  }
});
await test("native half-turn ties choose positive rotation even for target -128", async () => {
  for (const target of [-128, 128, 384]) {
    const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, target), op("enableFudgeAim1", 0), op("frame", 0)]);
    equal(trace.motionFrames, [{ yaw: 2, step: 2 }]);
  }
});
await test("wrapped aiming retains native raw-target braking and capture behavior", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 126), op("frame", 0),
    op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0), op("setFudgerTarget2", 0, -126),
    op("enableFudgeAim1", 0), op("sequence2", 1, 6)]);
  equal(trace.motionFrames.map(item => item.yaw), [126, 128, -124, -122, -122, -124, -126]);
  equal(trace.motionFrames.map(item => item.step), [126, 2, 4, 2, 0, -2, -2]);
});
await test("aim disabling freezes velocity; reenabling resumes it without affecting drift", async () => {
  const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("setFudgerTarget2", 0, 20), op("enableFudgeAim1", 0), op("frame", 0),
    op("disableFudgeAim1", 0), op("sequence2", 1, 2), op("enableFudgeAim1", 0), op("frame", 3),
    op("setFudgerDrift2", 0, -3), op("disableFudgeAim1", 0), op("frame", 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 2, 2, 6, 3]);
  equal(trace.finalMotion.velocity, 4);
});
await test("rate and enable commands do not switch idle or drift to aim", async () => {
  const trace = await run([op("enableFudgeAim1", 0), op("setFudgerRate2", 0, 200),
    op("frame", 0), op("setFudgerDrift2", 0, 3), op("setFudgerRate2", 0, 1000), op("frame", 1)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 3]);
  equal(trace.finalMotion.mode, "drift");
});
await test("rate changes scale hundredths, clamp acceleration to one and preserve velocity", () => {
  const motion = new YawMotion();
  motion.setTarget(0, 40); motion.enableAim(0, true); motion.advance();
  const velocity = motion.velocity;
  motion.setRate(0, 50);
  equal([motion.rate, motion.acceleration, motion.velocity], [.5, 1, velocity]);
});
await test("zero rate clamps movement but permits native near-target capture", async () => {
  const trace = await run([op("setFudgerRate2", 0, 0), op("enableFudgeAim1", 0),
    op("setFudgerTarget2", 0, 20), op("frame", 0), op("setFudgerTarget2", 0, 1), op("frame", 1)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 1]);
});
await test("defaults retain negative optional fields and reset restores stored rates only", () => {
  const motion = new YawMotion();
  motion.setDefaults(0, 800, 4, 50, 2);
  motion.setDefaults(0, 400, -1, -1, -1);
  equal([motion.rate, motion.acceleration, motion.damping, motion.braking], [4, 1, .5, 2]);
  motion.setRate(0, 1600); motion.setTarget(0, 40); motion.enableAim(0, true); motion.advance();
  const { yaw, velocity } = motion.snapshot();
  motion.reset(0);
  equal([motion.rate, motion.acceleration, motion.damping, motion.braking], [4, 1, .5, 2]);
  equal([motion.mode, motion.yaw, motion.velocity, motion.aimEnabled, motion.target], ["idle", yaw, velocity, true, 40]);
  equal(motion.advance(), { yaw, step: 0 });
});
await test("braking parameter divides predicted stopping distance", async () => {
  const trace = await run([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 1),
    op("setFudgerTarget2", 0, 20), op("enableFudgeAim1", 0), op("sequence2", 0, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12, 20, 26]);
});
await test("called scripts inherit aim settings and completion targets do not rewrite frames", async () => {
  const root = script([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, 20), op("playAction2", 2, 2),
    op("frame", 9), op("setFudgerTarget2", 0, -20)]);
  const child = script([op("frame", 0)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [2, 6, 12]);
  equal([trace.finalMotion.yaw, trace.finalMotion.target], [12, -20]);
});
await test("random motion operands follow source order and are evaluated only on selected paths", async () => {
  const trace = await run([op("startBlockChance1", 0), op("setFudgerTarget2", 0, rand(-20, 20)),
    op("endBlock0"), op("setFudgeAimDefaults5", rand(0, 0), rand(400, 500), rand(2, 4), rand(50, 100), rand(0, 2)),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, rand(10, 30)), op("cueCode1", 19), op("sequence2", 0, 1)]);
  equal([trace.finalMotion.rate, trace.finalMotion.acceleration, trace.finalMotion.damping,
    trace.finalMotion.braking, trace.finalMotion.target], [4.5, 1.125, .52, 1, 26]);
  equal(trace.motionFrames.map(item => item.yaw), [1, 3]);
  equal(trace.frameCueMasks, [1 << 19, 0]);
});
await test("automatic transitions share the yaw controller with their destination action", async () => {
  const actions = [action(1, 1, 2), action(2, 2, 3, false)];
  const bridge = stateScript([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
    op("setFudgerTarget2", 0, 20), op("frame", 0)], actions[0]);
  const root = stateScript([op("enableFudgeAim1", 0), op("frame", 1)], actions[1]);
  const trace = await runTrace(root, actions, async () => bridge, 1,
    { model: stateModel(actions), initialState: 1 });
  equal(trace.motionFrames, [{ yaw: 0, step: 0 }, { yaw: 2, step: 2 }]);
  equal([trace.finalState, trace.transitionCount, trace.finalMotion.target], [3, 1, 20]);
});
await test("unsupported channel expressions are blocked even inside skipped branches", async () => {
  for (const channel of [1, 59, rand(0, 1)]) {
    await rejects(() => run([op("startBlockChance1", 0), op("setFudgerTarget2", channel, 20), op("endBlock0")]), /Unsupported Fudger channel/);
  }
});
await test("invalid and unverified aim parameters fail explicitly", async () => {
  for (const args of [[0, -1, 3, 90, 0], [0, 1000, 0, 90, 0], [0, 1000, 3, 101, 0],
    [0, 1000, 3, 90, 0x7fffffff]]) {
    await rejects(() => run([op("setFudgeAimDefaults5", ...args)]), /Unsupported aim defaults/);
  }
  await rejects(() => run([op("setFudgerRate2", 0, -1)]), /Negative aim rates/);
  await rejects(() => run([op("setFudgerNow2", 0, 10)]), /Unsupported/);
});
await test("aim stopping prediction shares the VM work budget", async () => {
  await rejects(() => run([op("setFudgeAimDefaults5", 0, 0x7fffffff, 0x7fffffff, 100, 0x7ffffffe),
    op("enableFudgeAim1", 0), op("setFudgerTarget2", 0, 128),
    op("sequence2", 0, TRACE_LIMITS.frames - 1)]), /Instruction budget exceeded/);
});

await test("alignment go without a pending request is an explicit no-op", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 2), op("alignBallToPtGo0"),
    op("rand2", 10, 20), op("alignBallToPtStop0"), op("frame", 0)]);
  equal(trace.frameIds, [12, 0]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4]);
  equal(trace.alignmentRequest, { armed: false, queued: false });
  assert(trace.events.some(event => event.includes("no pending setup")), "Missing no-setup explanation");
});
await test("timed alignment starts after the triggering frame and ends at the counted boundary", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"),
    op("sequence2", 0, 4), op("alignBallToPtStop0"), op("frame", 5)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 2, 4, 6, 8, 8]);
  equal(trace.finalMotion.mode, "idle");
  equal(trace.finalMotion.aimEnabled, false);
  equal(trace.finalMotion.alignment, { target: 8, pending: false, remaining: 0, increment: 2, accumulated: 8 });
});
await test("fractional alignment truncates cumulative changes in both directions", async () => {
  for (const sign of [-1, 1]) {
    const trace = await run([op("alignFudgeBallToPtSetup2", 0, sign * 10), op("alignBallToPtGo0"),
      op("sequence2", 0, 4)]);
    equal(trace.motionFrames.map(item => item.yaw), [0, 2, 5, 7, 10].map(yaw => yaw * sign));
    equal(trace.motionFrames.map(item => item.step), [0, 2, 3, 2, 3].map(step => step * sign));
  }
});
await test("alignment uses the post-frame heading rather than the heading at the go command", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 2), op("alignFudgeBallToPtSetup2", 0, 10),
    op("alignBallToPtGo0"), op("sequence2", 0, 4)]);
  equal(trace.motionFrames.map(item => item.yaw), [2, 4, 6, 8, 10]);
});
await test("alignment wraps by shortest direction with positive half-turn ties", () => {
  const motion = new YawMotion();
  motion.set(0, 126); motion.advance(); motion.setupAlignment(0, -126); motion.beginAlignment(2);
  equal([motion.advance(), motion.advance()], [{ yaw: 128, step: 2 }, { yaw: -126, step: 2 }]);
  for (const target of [-128, 128]) {
    const half = new YawMotion();
    half.setupAlignment(0, target); half.beginAlignment(2);
    equal([half.advance().yaw, half.advance().yaw], [64, 128]);
  }
});
await test("setup does not change mode; zero following frames retain the channel setup", async () => {
  const trace = await run([op("setFudgerDrift2", 0, 3), op("alignFudgeBallToPtSetup2", 0, 20),
    op("frame", 0), op("alignBallToPtGo0"), op("frame", 1), op("alignBallToPtStop0")]);
  equal(trace.motionFrames.map(item => item.yaw), [3, 6]);
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.pending], ["drift", true]);
  equal(trace.alignmentRequest, { armed: false, queued: false });
});
await test("alignment commands without frames report pending state without inventing a pose", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 20), op("alignBallToPtGo0")]);
  equal(trace.motionFrames, []);
  equal(trace.alignmentRequest, { armed: false, queued: true });
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.pending], ["idle", true]);
});
await test("lookahead counts prepared sequence frames but does not expand loops or execute branches", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 12), op("alignBallToPtGo0"), op("frame", 0),
    op("startBlockLoop1", 2), op("sequence2", 1, 2), op("endBlock0"),
    op("startBlockChance1", 0), op("frame", 3), op("endBlock0"), op("alignBallToPtStop0")]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 4, 8, 12, 12]);
  assert(trace.events.some(event => event.includes("3 following frames")), "Lookahead used runtime rather than lexical frame count");
});
await test("stop is a counting delimiter, not immediate cancellation of an active alignment", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"), op("frame", 0),
    op("startBlockChance1", 0), op("sequence2", 1, 4), op("endBlock0"),
    op("alignBallToPtStop0"), op("frame", 5)]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 2]);
  equal([trace.finalMotion.mode, trace.finalMotion.alignment.remaining], ["align", 3]);
});
await test("lookahead consumes random frame draws but not random command operands", async () => {
  const trace = await run([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"), op("frame", 0),
    op("rand2", 10, 20), op("setFudgerRate2", 0, rand(100, 200)), op("alignBallToPtStop0")]);
  equal(trace.frameIds, [0, 14]);
  equal(trace.motionFrames.map(item => item.yaw), [0, 8]);
  equal(trace.finalMotion.rate, 1.5);
});
await test("alignment setup crosses calls and lookahead stays in the current script", async () => {
  const root = script([op("alignFudgeBallToPtSetup2", 0, 8), op("playAction2", 2, 1), op("frame", 9)]);
  const child = script([op("alignBallToPtGo0"), op("sequence2", 0, 2)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [0, 4, 8, 8]);
  equal(trace.finalMotion.alignment.remaining, 0);
});
await test("lookahead skips call operands while child frames still advance an active alignment", async () => {
  const root = script([op("alignFudgeBallToPtSetup2", 0, 8), op("alignBallToPtGo0"),
    op("frame", 0), op("playAction2", 2, 1), op("frame", 9)]);
  const child = script([op("sequence2", 1, 2)], 2);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }], async () => child);
  equal(trace.motionFrames.map(item => item.yaw), [0, 8, 8, 8]);
  assert(trace.events.some(event => event.includes("1 following frames")), "Lookahead expanded a child call");
});
await test("reenabling aim does not override alignment and later targets can switch it to aim", () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 8); motion.beginAlignment(4); motion.enableAim(0, true);
  equal(motion.advance(), { yaw: 2, step: 2 });
  motion.setTarget(0, 20);
  equal(motion.mode, "aim");
  equal(motion.advance(), { yaw: 5, step: 3 });
});
await test("alignment snapshots are detached and invalid channels/targets are rejected", async () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 8); motion.beginAlignment(4);
  const snapshot = motion.snapshot();
  motion.advance();
  equal(snapshot.alignment.remaining, 4);
  for (const target of [-129, 129, 1.5]) {
    await rejects(() => run([op("alignFudgeBallToPtSetup2", 0, target)]), /Alignment targets|Unsupported operand/);
  }
  await rejects(() => run([op("alignFudgeBallToPtSetup2", 1, 8)]), /Unsupported Fudger channel/);
  await rejects(() => run([op("alignBallToPtSetup3", 0, 20, 30)]), /Unsupported alignBallToPtSetup3/);
});
await test("lookahead shares the work budget even when counted future frames are skipped", async () => {
  await rejects(() => run([op("startBlockLoop1", 10), op("alignFudgeBallToPtSetup2", 0, 128),
    op("alignBallToPtGo0"), op("frame", 0), op("startBlockChance1", 0),
    op("sequence2", 1, 4090), op("endBlock0"), op("endBlock0")]), /Instruction budget exceeded/);
});

const glueInfo = (frameIds, headings = [0, 0]) =>
  ({ frameIds, frameHeadings: headings, baseBallCount: 67, defaultGlueBall: 50 });
const runGlue = (body, resolver = async ids => glueInfo(ids)) =>
  runTrace(script(body), [], noCalls, 1, null, resolver);

await test("shared script loader caches calls and glue pairs and honors the saved default anchor", async () => {
  const original = globalThis.fetch;
  const calls = [];
  const root = script([op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1),
    op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1)]);
  try {
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      const result = options ? glueInfo(JSON.parse(options.body).frameIds) : script([op("frame", 1)], 2);
      return new Response(JSON.stringify(result));
    };
    const options = { breedId: "cat-test", source: "species:CAT", defaultGlueBall: 7 };
    const trace = await traceAction(root, [{ id: 2, scriptCount: 1 }], options);
    equal(trace.frameIds, [0, 1, 0, 1]);
    equal(trace.frameGlueBalls, [null, 7, null, 7]);
    equal(calls.length, 2);
    assert(calls.some(call => call.url === "/api/scripts/cat-test?source=species%3ACAT&action=2&script=0"),
      "Wrong source or variant");
    equal(JSON.parse(calls.find(call => call.options).options.body), { frameIds: [0, 1] });
    const stock = await traceAction(root, [{ id: 2, scriptCount: 1 }], { ...options, defaultGlueBall: undefined });
    equal(stock.frameGlueBalls, [null, 50, null, 50]);
    globalThis.fetch = async () => new Response('{"error":"Fixture script unavailable"}', { status: 422 });
    await rejects(() => traceAction(root, [{ id: 2, scriptCount: 1 }], options), /Fixture script unavailable/);
  } finally { globalThis.fetch = original; }
});

await test("shared script loader forwards cancellation through child and glue fetches", async () => {
  const original = globalThis.fetch;
  const root = script([op("frame", 0), op("glueScripts0"), op("playAction2", 2, 1)]);
  try {
    for (const stage of ["child", "glue"]) {
      const controller = new AbortController(), reached = [];
      globalThis.fetch = async (url, options) => {
        assert(options.signal === controller.signal, "Missing shared request signal");
        const current = options.method === "POST" ? "glue" : "child";
        reached.push(current);
        if (current === stage) {
          controller.abort(new Error(`Cancelled ${stage}`));
          options.signal.throwIfAborted();
        }
        return new Response(JSON.stringify(script([op("frame", 1)], 2)));
      };
      await rejects(() => traceAction(root, [{ id: 2, scriptCount: 1 }],
        { breedId: "cat-test", source: "species:CAT", signal: controller.signal }), new RegExp(`Cancelled ${stage}`));
      equal(reached, stage === "child" ? ["child"] : ["child", "glue"]);
    }
    const controller = new AbortController();
    controller.abort(new Error("Already cancelled"));
    globalThis.fetch = () => { throw new Error("Unexpected fetch after cancellation"); };
    await rejects(() => traceAction(root, [], { breedId: "cat-test", source: "species:CAT",
      signal: controller.signal }), /Already cancelled/);
  } finally { globalThis.fetch = original; }
});

await test("glue affects only the next emitted frame, retaining cues and completion requests", async () => {
  const pairs = [];
  const trace = await runGlue([op("sequence2", 10, 12), op("glueScripts0"), op("cueCode1", 22),
    op("sequence2", 20, 22), op("glueScriptsBall1", 6)], async ids => {
    pairs.push(ids); return glueInfo(ids);
  });
  equal(pairs, [[12, 20]]);
  equal(trace.frameGlueBalls, [null, null, null, 50, null, null]);
  equal(trace.frameCueMasks, [0, 0, 0, 1 << 22, 0, 0]);
  equal(trace.completionGlue, 6);
  equal(trace.motionFrames.map(frame => frame.yaw), [0, 0, 0, 0, 0, 0]);
});
await test("last glue wins and invalid explicit indices select the base default", async () => {
  for (const index of [-1, 0, 6, 66, 67, 0x7fffffff]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("glueScriptsBall1", rand(index, index)), op("frame", 1)]);
    equal(trace.frameGlueBalls, [null, index >= 0 && index < 67 ? index : 50]);
  }
});
await test("glue correction threshold excludes both -6 and +6", async () => {
  for (const difference of [-7, -6, 0, 6, 7]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => glueInfo(ids, [0, difference]));
    equal(trace.motionFrames[1].yaw, Math.abs(difference) > 6 ? difference : 0);
    equal(trace.finalMotion.channelYaw, 0);
  }
});
await test("glue compares raw headings across wrap but interpolates the short correction", async () => {
  const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
    async ids => glueInfo(ids, [127, -127]));
  equal(trace.motionFrames[1], { yaw: 2, step: 2 });
});
await test("glue physical correction preserves native signed half-turn endpoints", () => {
  const motion = new YawMotion();
  motion.set(0, 128); motion.advance();
  equal(motion.correctFrameHeading(-256), 0);
  equal([motion.yaw, motion.channelYaw], [-128, 128]);
});
await test("invalid raw frame headings suppress rotation without suppressing anchoring", async () => {
  for (const headings of [[null, 64], [64, null], [null, null]]) {
    const trace = await runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => glueInfo(ids, headings));
    equal(trace.frameGlueBalls, [null, 50]);
    equal(trace.motionFrames[1], { yaw: 0, step: 0 });
  }
});
await test("glue correction follows motion but timed setup reads the pre-glue channel", async () => {
  const trace = await runGlue([op("frame", 0), op("setFudgerDrift2", 0, 2),
    op("alignFudgeBallToPtSetup2", 0, 10), op("alignBallToPtGo0"), op("glueScripts0"),
    op("sequence2", 1, 5)], async ids => glueInfo(ids, [0, 64]));
  equal(trace.motionFrames.map(frame => frame.yaw), [0, 66, 68, 70, 72, 74]);
  equal(trace.finalMotion.alignment.increment, 2);
});
await test("next drift update consumes glue-corrected physical heading", async () => {
  const trace = await runGlue([op("setFudgerDrift2", 0, 2), op("frame", 0),
    op("glueScripts0"), op("sequence2", 1, 2)], async ids => glueInfo(ids, [0, 64]));
  equal(trace.motionFrames.map(frame => frame.yaw), [2, 68, 70]);
  equal(trace.finalMotion.channelYaw, 70);
});
await test("glue crosses call and return boundaries", async () => {
  const root = script([op("frame", 0), op("glueScriptsBall1", 6), op("playAction2", 2, 1), op("frame", 2)]);
  const trace = await runTrace(root, [{ id: 2, scriptCount: 1 }],
    async () => script([op("frame", 1), op("glueScripts0")], 2), 1, null, async ids => glueInfo(ids));
  equal(trace.frameGlueBalls, [null, 6, 50]);
});
await test("glue follows actual loops and skips rather than lexical frames", async () => {
  const pairs = [];
  const trace = await runGlue([op("frame", 0), op("startBlockLoop1", 2), op("glueScripts0"),
    op("startBlockChance1", 0), op("frame", 9), op("endBlock0"),
    op("sequence2", 1, 2), op("endBlock0")], async ids => { pairs.push(ids); return glueInfo(ids); });
  equal(pairs, [[0, 1], [2, 1]]);
  equal(trace.frameGlueBalls, [null, 50, null, 50, null]);
});
await test("initial-pose absence and missing metadata fail without partial playback", async () => {
  await rejects(() => runGlue([op("glueScripts0"), op("frame", 0)]), /preceding emitted pose/);
  await rejects(() => run([op("frame", 0), op("glueScripts0"), op("frame", 1)]), /frame-metadata resolver/);
  await rejects(() => runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
    async () => { throw new Error("Metadata unavailable"); }), /Metadata unavailable/);
});
await test("malformed or mismatched glue metadata is rejected", async () => {
  for (const change of [{ frameIds: [1, 0] }, { frameHeadings: [0, 129] },
    { frameHeadings: [NaN, 0] }, { frameHeadings: [0] }, { baseBallCount: 0 },
    { defaultGlueBall: 67 }, { defaultGlueBall: -1 }]) {
    await rejects(() => runGlue([op("frame", 0), op("glueScripts0"), op("frame", 1)],
      async ids => ({ ...glueInfo(ids), ...change })), /Invalid or mismatched/);
  }
});
await test("unconsumed glue never invents a final pose or resolves geometry", async () => {
  const trace = await runGlue([op("glueScripts0")], noCalls);
  equal(trace.frameGlueBalls, []);
  equal(trace.completionGlue, -1);
});
await test("head-tracking and predictive positioning remain blocked with glue", async () => {
  await rejects(() => runGlue([op("lookAtUser0"), op("glueScripts0")]), /Unsupported lookAtUser0/);
  await rejects(() => runGlue([op("alignBallToPtSetup3", 0, 0, 0), op("glueScripts0")]), /Unsupported alignBallToPtSetup3/);
});

await test("sound play selects one candidate, not all operands", async () => {
  const trace = await run([op("soundPlay5", -1, 10, -1, 20, 30), op("frame", 0)]);
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[10, 0]]);
  equal((await run([op("soundPlay3", 10, 20, 30)], 1500)).sounds.map(event => event.id), [30]);
});
await test("single-candidate sounds still consume the native choice draw", async () => {
  equal((await run([op("soundPlay1", 7), rand(0, 99)])).frameIds, [36]);
  equal((await run([op("soundPlay2", -1, -2), rand(0, 99)])).frameIds, [23]);
});
await test("sound operands resolve before candidate selection", async () => {
  const trace = await run([op("soundPlay2", rand(9, 9), -1), op("frame", 0)]);
  equal(trace.sounds.map(event => event.id), [9]);
});
await test("sound boundaries preserve command order and completion requests", async () => {
  const trace = await run([op("soundPlay1", 1), op("cueCode1", 22), op("sequence2", 0, 2),
    op("soundPlay2", 2, 2), op("soundPlay1", 3)]);
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[1, 0], [2, 3], [3, 3]]);
  equal(trace.frameCueMasks, [1 << 22, 0, 0]);
  equal(trace.completionCueMask, 0);
});
await test("sound events follow calls, returns, repetitions and skipped blocks", async () => {
  const trace = await runTrace(script([op("soundPlay1", 1), op("playAction2", 2, 2), op("soundPlay1", 3)]),
    [{ id: 2, scriptCount: 1 }], async () => script([op("startBlockChance1", 0),
      op("soundPlay1", 99), op("endBlock0"), op("soundPlay1", 2), op("frame", 0)], 2));
  equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[1, 0], [2, 0], [2, 1], [3, 2]]);
});
await test("sound event budget is exact and prevents sound-only infinite loops", async () => {
  equal((await run([op("startBlockLoop1", 256), op("soundPlay1", 1), op("endBlock0")])).sounds.length, 256);
  await rejects(() => run([op("startBlockLoop1", 999), op("soundPlay1", 1), op("endBlock0")]), /Sound event budget/);
});
await test("unimplemented sound controls remain explicit failures", async () => {
  for (const instruction of [op("soundStop0"), op("soundQueue1", 1), op("soundSetPitch1", 20)]) {
    await rejects(() => run([op("startBlockLoop1", 0), instruction, op("endBlock0")]), /Unsupported/);
  }
});

function soundFixture(id) {
  const data = new ArrayBuffer(50), bytes = new Uint8Array(data), view = new DataView(data);
  for (const [offset, text] of [[0, "RIFF"], [8, "WAVEfmt "], [36, "data"]]) {
    bytes.set(new TextEncoder().encode(text), offset);
  }
  for (const [offset, value] of [[4, 42], [16, 16], [24, 22050], [28, 44100], [40, 6]]) view.setUint32(offset, value, true);
  for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16], [44, id], [46, 0], [48, 0]]) view.setInt16(offset, value, true);
  return { metadata: { id, sampleCount: 3, sampleRate: 22050, channels: 1 }, data };
}
function soundContext() {
  const starts = [], sources = [], gains = [];
  return { starts, sources, gains, currentTime: 0, destination: {},
    createGain() {
      const node = { gain: { value: 1, cancelScheduledValues() {},
        setValueAtTime(value) { this.value = value; },
        linearRampToValueAtTime(value, time) { this.value = value; this.rampEnd = time; } },
      connect(target) { this.target = target; } };
      gains.push(node);
      return node;
    },
    createBufferSource() {
      const source = { connect(target) { this.target = target; }, disconnect() { this.disconnected = true; },
        start() { starts.push(Math.round(this.buffer.getChannelData(0)[0] * 32768)); },
        stop() { this.stopped = true; } };
      sources.push(source);
      return source;
    } };
}
await test("sound channels share a context mixer and retain independent volume/mute state", async () => {
  const { SoundPreview, getSoundChannelMixer, SOUND_CHANNELS } = await import("/petz/audio.js");
  const context = soundContext(), first = new SoundPreview(context, "petVoices");
  const mixer = getSoundChannelMixer(context), second = new SoundPreview(context, "effects");
  assert(first.mixer === mixer && second.mixer === mixer);
  equal(context.gains.length, 4);
  for (const name of SOUND_CHANNELS) equal(mixer.getChannel(name), { volume: 1, muted: false });
  mixer.setChannel("petVoices", { volume: 0.25, muted: true });
  equal(mixer.getChannel("petVoices"), { volume: 0.25, muted: true });
  equal(mixer.input("petVoices").gain.value, 0);
  equal(mixer.getChannel("effects"), { volume: 1, muted: false });
  mixer.setChannel("petVoices", { muted: false });
  equal(mixer.input("petVoices").gain.value, 0.25);
  equal(mixer.input("petVoices").gain.rampEnd, 0.015);
  const copy = mixer.getChannel("petVoices"); copy.volume = 1;
  equal(mixer.getChannel("petVoices").volume, 0.25);
  first.stop(); second.stop();
  equal(new SoundPreview(context).mixer.getChannel("petVoices").volume, 0.25);
  equal(getSoundChannelMixer(soundContext()).getChannel("petVoices").volume, 1);
});
await test("sound channel routing keeps muted voices on the original timeline and snapshots event routes", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const context = soundContext(), preview = new SoundPreview(context, "petVoices");
  preview.mixer.setChannel("petVoices", { muted: true });
  const events = [{ id: 1, frameIndex: 0 }, { id: 2, frameIndex: 1, channel: "effects" }];
  await preview.prepare(events, async id => {
    events[1].channel = "unknown";
    return soundFixture(id);
  });
  events[1].channel = "music";
  preview.advance(0); preview.advance(1); preview.advance(1);
  equal(context.starts, [1, 2]);
  assert(context.sources[0].target === preview.mixer.input("petVoices"));
  assert(context.sources[1].target === preview.mixer.input("effects"));
  equal(preview.active.size, 2);
  preview.mixer.setChannel("petVoices", { muted: false });
  equal(context.starts, [1, 2]);
  preview.stop();
});
await test("invalid sound channels and settings fail without partial updates or asset requests", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const preview = new SoundPreview(soundContext());
  for (const settings of [{ volume: -1 }, { volume: 1.1 }, { volume: NaN }, { volume: 0.2, muted: 1 }, { balance: 0 }, null]) {
    await rejects(async () => preview.mixer.setChannel("music", settings), /Sound channel/);
    equal(preview.mixer.getChannel("music"), { volume: 1, muted: false });
  }
  await rejects(async () => preview.mixer.input("unknown"), /Unknown sound channel/);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0, channel: "unknown" }], noCalls), /Unknown sound channel/);
  equal(preview.context.starts, []);
});
await test("real audio channel gains isolate categories and preserve unity defaults", async () => {
  const { getSoundChannelMixer } = await import("/petz/audio.js");
  const context = new OfflineAudioContext(1, 4096, 8000), mixer = getSoundChannelMixer(context);
  mixer.setChannel("petVoices", { volume: 0.25 });
  mixer.setChannel("effects", { muted: true });
  for (const [channel, start] of [["music", 0.05], ["petVoices", 0.15], ["effects", 0.25], ["ambience", 0.35]]) {
    const source = context.createBufferSource(), buffer = context.createBuffer(1, 400, 8000);
    buffer.getChannelData(0).fill(0.5);
    source.buffer = buffer; source.connect(mixer.input(channel)); source.start(start);
  }
  const output = (await context.startRendering()).getChannelData(0);
  for (const [time, expected] of [[0.07, 0.5], [0.17, 0.125], [0.27, 0], [0.37, 0.5]]) {
    assert(Math.abs(output[Math.round(time * 8000)] - expected) < 0.00001, `Channel gain mismatch at ${time}s`);
  }
});
await test("PCM preview preserves source sample rate and dispatches each boundary once", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  const calls = [];
  await preview.prepare([{ id: 3, frameIndex: 0 }, { id: 3, frameIndex: 2 }, { id: 9, frameIndex: 3 }],
    async id => { calls.push(id); return soundFixture(id); });
  equal(calls, [3, 9]);
  preview.advance(0); preview.advance(0); preview.advance(1);
  equal(context.starts, [3]);
  preview.advance(2); preview.advance(3);
  equal(context.starts, [3, 3, 9]);
  equal(preview.buffers.get(3).sampleRate, 22050);
  context.sources[0].onended();
  equal(preview.active.size, 2);
  preview.stop();
  assert(context.sources.every(source => source.disconnected), "Audio nodes were not disconnected");
});
await test("stopping a preview cancels voices and prevents scrub-triggered replay", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  await preview.prepare([{ id: 1, frameIndex: 0 }, { id: 2, frameIndex: 3 }], async id => soundFixture(id));
  preview.advance(0); preview.stop(); preview.advance(3);
  equal(context.starts, [1]);
  assert(context.sources[0].stopped, "Playing voice was not stopped");
});
await test("audio preparation failures never start partial playback", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const context = soundContext(), preview = new SoundPreview(context);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0 }], async () => soundFixture(2)), /metadata/);
  await rejects(() => preview.prepare([{ id: 1, frameIndex: 0 }], async () => { throw new Error("Missing clip"); }), /Missing clip/);
  await rejects(() => preview.prepare(Array.from({ length: 33 }, (_, id) => ({ id, frameIndex: 0 })), noCalls), /32 distinct/);
  equal(context.starts, []);
});
await test("simultaneous sound voices are bounded", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const preview = new SoundPreview(soundContext());
  await preview.prepare(Array.from({ length: 33 }, () => ({ id: 1, frameIndex: 0 })), async id => soundFixture(id));
  await rejects(async () => preview.advance(0), /32 simultaneous/);
  preview.stop();
  equal(preview.active.size, 0);
});

await test("shared sound resolver preserves metadata and rejects both request failure stages", async () => {
  const { resolveSound } = await import("/petz/audio.js");
  const original = globalThis.fetch;
  const calls = [], fixture = soundFixture(3);
  try {
    globalThis.fetch = async url => {
      calls.push(url);
      return url.startsWith("/api/sounds/")
        ? new Response(JSON.stringify({ ...fixture.metadata, url: "/fixture.wav" }))
        : new Response(fixture.data);
    };
    const result = await resolveSound("cat-test", 3);
    equal(calls, ["/api/sounds/cat-test?id=3", "/fixture.wav"]);
    equal([...new Uint8Array(result.data)], [...new Uint8Array(fixture.data)]);
    equal(result.metadata.id, 3);
    globalThis.fetch = async () => new Response('{"error":"Missing native sound"}', { status: 422 });
    await rejects(() => resolveSound("cat-test", 3), /Missing native sound/);
    globalThis.fetch = async url => url.startsWith("/api/sounds/")
      ? new Response('{"url":"/fixture.wav"}') : new Response('{"error":"Missing WAV"}', { status: 404 });
    await rejects(() => resolveSound("cat-test", 3), /Missing WAV/);
  } finally { globalThis.fetch = original; }
});
await test("audio activation reports blocked and rejected resume and always clears its timeout", async () => {
  const { resumeSoundContext } = await import("/petz/audio.js");
  let called = 0;
  await resumeSoundContext({ state: "running", resume() { called++; return Promise.resolve(); } });
  equal(called, 1);
  await rejects(() => resumeSoundContext({ state: "suspended", resume: async () => {} }), /blocked/);
  await rejects(() => resumeSoundContext({ resume: async () => { throw new Error("Resume rejected"); } }), /Resume rejected/);
  const originalSet = globalThis.setTimeout, originalClear = globalThis.clearTimeout;
  let delay, cleared;
  try {
    globalThis.setTimeout = (work, milliseconds) => { delay = milliseconds; queueMicrotask(work); return 42; };
    globalThis.clearTimeout = id => { cleared = id; };
    await rejects(() => resumeSoundContext({ resume: () => new Promise(() => {}) }), /did not start/);
    equal([delay, cleared], [5000, 42]);
  } finally {
    globalThis.setTimeout = originalSet;
    globalThis.clearTimeout = originalClear;
  }
});
await test("a voice which fails to start is disconnected before the error escapes", async () => {
  const { SoundPreview } = await import("/petz/audio.js");
  const context = soundContext(), create = context.createBufferSource.bind(context);
  context.createBufferSource = () => {
    const source = create();
    source.start = () => { throw new Error("Source start rejected"); };
    return source;
  };
  const preview = new SoundPreview(context);
  await preview.prepare([{ id: 1, frameIndex: 0 }], async id => soundFixture(id));
  await rejects(() => preview.advance(0), /Source start rejected/);
  assert(context.sources[0].disconnected && context.sources[0].onended === null, "Failed source leaked");
  equal(preview.active.size, 0);
});

if (new URLSearchParams(location.search).get("installed") === "1") {
  async function read(url, options) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `HTTP ${response.status}`);
    return result;
  }
  await test("installed CatMoment actions preserve native mappings and explicit callback/look requirements", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const base=`/api/scripts/${breed.id}?source=species:CAT`,summary=await read(base);
    const resolve=(id,variant)=>read(`${base}&action=${id}&script=${variant}`);
    for(const [unified,frames] of [[1,21],[2,33]]) {
      const trace=await runTrace(await resolve(idleActionForSpecies("cat",unified),0),summary.actions,resolve,1);
      equal(trace.frameIds.length,frames);
      equal(trace.cues,[]);
    }
    await rejects(async()=>runTrace(await resolve(idleActionForSpecies("cat",27),0),summary.actions,resolve,1),
      /Action 13, variant 0: Callback block.*explicit runtime callback resolver/);
    for(const shellField30 of [0,1]) {
      const seen=[];
      const trace=await traceAction(await resolve(13,0),summary.actions,{
        breedId:breed.id,source:"species:CAT",
        resolveCallback:(type,parameter)=>{
          seen.push([type,parameter]);
          return evaluatePetScriptCallback(type,parameter,{shellField30},unexpectedSample);
        },
      });
      equal(seen,[[2,1]]);
      equal(trace.frameIds,Array.from({length:29},(_,i)=>8810+i));
      equal(trace.calls,shellField30===0?1:2);
      equal(trace.events.some(event=>event.startsWith("Enter action 1348,")),shellField30!==0);
    }
    await rejects(async()=>runTrace(await resolve(idleActionForSpecies("cat",389),0),summary.actions,resolve,1),
      /Action 816, variant 0: Unsupported lookFoward0/);
  });
  await test("installed CatMoment frame actions execute incrementally with completion on their actual last frame", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    for(const [id,first,last] of [[210,0,20],[146,10564,10596]]) {
      const action=await read(`/api/secondary-sequence-action/${breed.id}?source=species:CAT&action=${id}`);
      const prepared=prepareNativePrimaryProgram(action.sequenceVariants[0]);
      equal(prepared.selector,null);
      let state={words:prepared.words,cursor:0,ballState:new Uint8Array(0x134),
        channels:Array(59).fill(null),slots:[],selector:null,look:null,scriptFrameCount:0};
      new DataView(state.ballState.buffer).setInt32(0,-1,true);
      const frames=[];
      for(let frame=first;frame<=last;frame++) {
        const next=stepNativePrimaryCommands(state,null,unexpectedSample);
        frames.push(next.frameId);
        equal([next.complete,next.state.cursor,next.state.scriptFrameCount],[frame===last,frame-first+1,frame-first+1]);
        equal(new DataView(next.state.ballState.buffer).getInt32(0,true),frame);
        state=next.state;
      }
      equal(frames,Array.from({length:last-first+1},(_,i)=>first+i));
      const exhausted=stepNativePrimaryCommands(state,null,unexpectedSample);
      equal([exhausted.frameId,exhausted.complete,exhausted.state.scriptFrameCount],[null,true,frames.length+1]);
      equal(new DataView(exhausted.state.ballState.buffer).getInt32(0,true),last);
    }
  });
  await test("installed CAT 13 executes both native callback paths including its actual child call and return", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const base=`/api/scripts/${breed.id}?source=species:CAT`,summary=await read(base);
    equal([13,1348].map(id=>summary.actions.find(action=>action.id===id).scriptCount),[1,3]);
    const details=await Promise.all([[13,0],[1348,0],[1348,1],[1348,2]]
      .map(([id,variant])=>read(`${base}&action=${id}&script=${variant}`)));
    const actions=[13,1348].map(id=>{
      const variants=details.filter(detail=>detail.action.id===id);
      return {id,metadata:variants[0].action.metadata,scriptVariants:variants.map(detail=>
        detail.script.instructions.flatMap(instruction=>{
          assert(instruction.arguments.every(Number.isInteger),"Fixture requires literal original operands");
          return [instruction.opcode,...instruction.arguments];
        }))};
    });
    for(const dispatch of [false,true]) for(const shellField30 of [0,1]) {
      const prepared=prepareNativeStoredAction(13,{summary,actions,plannedState:116,transitionSuppressed:false,
        selector:{cursor:0,values:Array(150).fill(0)}});
      const channels=dispatch?Array.from({length:59},()=>({fudgeMode:0,mode:"idle",forceTarget:false,
        value:0,previousValue:-77,target:0,min:-0x80000000,max:0x7fffffff,velocity:0,
        rate:20,acceleration:10,damping:.9,braking:0,aimEnabled:true})):Array(59).fill(null);
      channels[0]={...channels[0],aimEnabled:true,value:9,velocity:2,target:42};
      let state={words:prepared.words,cursor:0,selector:prepared.selector,ballState:new Uint8Array(0x134),
        channels,slots:[],look:null,swing:null,scriptFrameCount:777,callStack:[],
        blockState:{stack:[],previousResults:Array(10).fill(0)},
        actionState:{currentAction:-1,liveState:116,plannedState:prepared.plannedState,callDepth:0,
          queueCapacity:6,transitionSuppressed:prepared.transitionSuppressed,field1d8:0,flag3014:true,
          field304c:77,flag3388:false,flag3389:false,field32ec:0,alignmentPending:false}};
      const callbacks=[],events=[],frames=[];
      const input={actionBoundary:{summary,actions,partner:null},resolveCallback:(type,parameter)=>{
        callbacks.push([type,parameter]);
        return evaluatePetScriptCallback(type,parameter,{shellField30},unexpectedSample);
      }};
      if(dispatch) {
        const view=new DataView(state.ballState.buffer);
        view.setInt32(0xa0,-1,true);view.setInt32(0x3c,130,true);view.setInt32(0x14,100,true);
        state.actionState.field304c=-1;
        state.positionalAlignment={active:false};
        state.groups={state:createNativeDepthOrderState(1,1),geometry:{offsets:[],diameters:[],addedActivity:[]}};
        state.geometry={drawRect:{left:100,top:100,right:120,bottom:120},references:{records:[],resource:0},
          reference:{ballState:new Uint8Array(state.ballState),references:{records:[],resource:0}},
          referenceSaved:false,referenceChanged:false};
        state.actorGeometry={drawRect:{...state.geometry.drawRect},
          auxiliaryRect:{left:0,top:0,right:0,bottom:0},
          field137:false,field13c:false,field3665:true,field3bcc:false};
        input.geometry={cache:new NativeFrameBoundsCache(),baseBallCount:1,defaultGlueBall:0,frameHeading:()=>0,
          computeGeometry:()=>({bounds:{left:0,top:0,right:20,bottom:20},points:[[0,0,0]]})};
        input.fudgers={field2d5c:0,scales:{balls:130,points:100},groupDefinitions:[],headBalls:[]};
        input.glueBall=-1;
        input.sceneConstraints={scene:{bounds:{left:0,top:0,right:1000,bottom:1000},groundEligible:false}};
        input.contacts={contactPredicate64:true};
        input.publication={owner:{kind:"area"},
          scene:{matchesActor:false,bounds:{left:0,top:0,right:1000,bottom:1000}}};
      }
      const advance=dispatch?stepNativePrimaryUpdate:stepNativePrimaryCommands;
      const checkFrame=result=>{
        equal(result.events.filter(event=>event.kind==="fudger").map(event=>event.channel),
          [0,1,2,17,18,14,15,16,3,4,5,9,8,7,6,10,11,31,58,19,20]);
        equal(result.state.channels[0].value,0);
        equal(result.events.filter(event=>event.kind==="translation-fudger").map(event=>[event.kind,event.channel,event.value]),
          [["translation-fudger",13,0],["translation-fudger",12,0]]);
        equal(result.state.previousHoldPoint,{x:110,y:110});
        equal(result.events.filter(event=>event.kind==="scene-contact"),[]);
        const publication=result.events.findIndex(event=>event.kind==="actor-rectangle");
        equal(result.events.slice(publication).map(event=>event.kind),
          ["actor-rectangle","actor-invalidation","actor-bounds",...(result.complete?["completion-tail"]:[])]);
        equal(result.state.actorGeometry.drawRect,result.state.geometry.drawRect);
        equal([result.state.actorGeometry.field137,result.state.actorGeometry.field13c,
          result.state.actorGeometry.field3bcc],[true,true,true]);
        if(result.complete) equal([result.state.words,result.state.cursor],[[0x40000003],0]);
      };
      let maxDepth=0;
      for(let index=0;index<29;index++) {
        const step=advance(state,input,unexpectedSample);
        frames.push(step.frameId);events.push(...step.events);
        equal([step.frameId,step.complete,step.state.scriptFrameCount],[8810+index,false,index+1]);
        maxDepth=Math.max(maxDepth,step.state.callStack.length);
        if(dispatch) checkFrame(step);
        state=step.state;
        if(dispatch) equal([state.geometry.bodyAlignment,state.geometry.drawRect.left,state.geometry.drawRect.top],[64,100,100]);
      }
      const done=advance(state,input,unexpectedSample);
      if(dispatch) checkFrame(done);
      events.push(...done.events);
      equal(frames,Array.from({length:29},(_,index)=>8810+index));
      equal(callbacks,[[2,1]]);
      equal([done.frameId,done.complete,done.state.scriptFrameCount],[null,true,30]);
      equal([done.state.callStack.length,done.state.actionState.callDepth,done.state.actionState.currentAction,
        done.state.actionState.liveState,done.state.actionState.plannedState],[0,0,-1,116,116]);
      equal([done.state.selector.cursor,maxDepth],[shellField30===0?1:2,shellField30===0?0:1]);
      equal(events.filter(event=>event.kind==="action-start").map(event=>event.actionId),
        shellField30===0?[13]:[13,1348]);
      equal(events.filter(event=>event.kind==="call-return").length,shellField30===0?0:1);
      equal(done.state.blockState.stack,[]);
      if(dispatch) {
        const repeated=prepareNativeStoredAction(13,{summary,actions,plannedState:done.state.actionState.plannedState,
          transitionSuppressed:done.state.actionState.transitionSuppressed,selector:done.state.selector});
        const next=advance({...done.state,words:repeated.words,cursor:0,selector:repeated.selector},input,unexpectedSample);
        equal([next.frameId,next.state.scriptFrameCount,next.state.actionState.alignmentPending],[8811,1,false]);
        equal(next.events.filter(event=>event.kind==="alignment-frame").map(event=>event.frameId),[8810]);
        equal(new DataView(next.state.geometry.reference.ballState.buffer).getInt32(0,true),8810);
        checkFrame(next);
        equal(next.state.geometry.bodyAlignment,64);
        // Alignment and looping are harness-supplied; CAT 13 supplies the verified frame window.
        let aligned={...done.state,words:[0x40000004,-11,120,120,0x40000005,frames[0],
          0x40000055,2,...frames.slice(1,3),0x40000011,0x40000006],
          cursor:0,actionState:{...done.state.actionState,alignmentPending:false},
          channels:done.state.channels.map(channel=>({...channel,alignment:{pending:false}}))};
        const predicted=advance(aligned,input,unexpectedSample);
        equal(predicted.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(1,3));
        equal(predicted.state.positionalAlignment.increment,[5,5]);
        equal(predicted.state.blockState.stack,[]);
        aligned=advance(predicted.state,input,unexpectedSample).state;
        aligned=advance(aligned,input,unexpectedSample).state;
        equal(aligned.actorGeometry.drawRect,{left:110,top:110,right:130,bottom:130});
        equal(aligned.positionalAlignment.active,false);
        equal(aligned.blockState.stack[0].remaining,2);
        const root={...done.state,words:[0x40000027,13,1,frames[0],frames[1],0x40000006],cursor:0,
          actionState:{...done.state.actionState,alignmentPending:false},deferredAlignment:true,
          positionalAlignment:{active:false,setupPending:false,key:-11,target:{x:120,y:120}},
          channels:done.state.channels.map(channel=>({...channel,alignment:{pending:false}}))};
        const called=stepNativePostPublicationTail(root,unexpectedSample,input);
        equal(called.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(0,2));
        equal([called.state.words,called.state.cursor,called.state.callStack],[root.words,0,[]]);
        equal(called.state.selector.cursor,root.selector.cursor);
        equal(called.state.positionalAlignment.increment,[5,5]);
        const entered=advance({...root,deferredAlignment:false},input,unexpectedSample);
        const childPrediction=stepNativePostPublicationTail({...entered.state,deferredAlignment:true},unexpectedSample,input);
        equal(childPrediction.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(1));
        equal(childPrediction.events.find(event=>event.kind==="prediction-snapshot").depth,shellField30===0?1:2);
        equal([childPrediction.state.words,childPrediction.state.cursor,childPrediction.state.callStack],
          [entered.state.words,entered.state.cursor,entered.state.callStack]);
        equal(childPrediction.state.blockState,entered.state.blockState);
        equal([childPrediction.state.selector.cursor,childPrediction.state.scriptFrameCount,
          childPrediction.state.actionState.callDepth,childPrediction.state.actionState.field32ec],
          [entered.state.selector.cursor,entered.state.scriptFrameCount,entered.state.actionState.callDepth,0]);
        // This combined schedule is harness-supplied; both actions retain their installed scripts.
        const overlay=await read(`/api/secondary-sequence-action/${breed.id}?source=species:CAT&action=1316`);
        const layeredInput={...input,secondary:{actions:[overlay]}},layerEvents=[],primaryFrames=[];
        let layered={...root,words:[0x4000002a,1316,2,0,0x40000027,13,1,...frames.slice(0,4),0x40000006],
          deferredAlignment:false,selector:{cursor:0,values:Array(150).fill(0)},
          slots:[{referenceId:-1,actionId:-1,repeats:0,cursor:0,words:[],flag:0}]};
        for(let tick=0;tick<32;tick++) {
          const updated=advance(layered,layeredInput,unexpectedSample);
          layered=updated.state;
          primaryFrames.push(updated.frameId);
          const phase=updated.events.filter(event=>event.kind.startsWith("secondary-"));
          equal(phase.length,1);
          assert(updated.events.indexOf(phase[0])<updated.events.findIndex(event=>event.kind==="fudger"),
            "Installed overlay advanced after controller work");
          layerEvents.push(...phase);
          if(tick===0) {
            const snapshot={...layered,deferredAlignment:true};
            const predictedLayer=stepNativePostPublicationTail(snapshot,unexpectedSample,layeredInput);
            const predictedFrames=predictedLayer.events.filter(event=>event.kind==="prediction-frame");
            equal(predictedFrames.map(event=>event.frameId),frames.slice(1));
            equal(predictedLayer.events.find(event=>event.kind==="prediction-snapshot").depth,shellField30===0?1:2);
            const secondaryEvents=predictedFrames.flatMap(event=>event.events.filter(item=>item.kind.startsWith("secondary-")));
            equal(secondaryEvents.filter(event=>event.kind==="secondary-frame").map(event=>event.targetId),
              [...Array.from({length:14},(_,index)=>13311+index),...Array.from({length:13},(_,index)=>13310+index)]);
            equal(secondaryEvents.filter(event=>event.kind!=="secondary-frame").map(event=>event.kind),
              ["secondary-restarted"]);
            equal([predictedLayer.state.cursor,predictedLayer.state.callStack,predictedLayer.state.blockState,
              predictedLayer.state.selector.cursor,predictedLayer.state.scriptFrameCount],
              [snapshot.cursor,snapshot.callStack,snapshot.blockState,snapshot.selector.cursor,snapshot.scriptFrameCount]);
            equal(predictedLayer.state.slots[0],{...snapshot.slots[0],cursor:13,pendingBaseFrame:false});
            assert(predictedLayer.state.ballState===snapshot.ballState,"Installed prediction retained speculative overlay pairs");
            const resumed=advance(predictedLayer.state,layeredInput,unexpectedSample);
            equal([resumed.frameId,resumed.events.find(event=>event.kind==="secondary-frame").targetId,
              resumed.state.slots[0].cursor,resumed.state.slots[0].repeats,resumed.state.selector.cursor],
              [8811,13323,14,2,snapshot.selector.cursor]);
          }
        }
        equal(primaryFrames.slice(0,29),frames);
        equal(layerEvents.filter(event=>event.kind==="secondary-frame").map(event=>event.targetId),
          [...Array.from({length:15},(_,index)=>13310+index),...Array.from({length:15},(_,index)=>13310+index)]);
        equal(layerEvents.filter(event=>event.kind!=="secondary-frame").map(event=>event.kind),
          ["secondary-restarted","secondary-completed"]);
        equal([layered.selector.cursor,layered.slots[0].referenceId,layered.slots[0].actionId],
          [shellField30===0?3:4,-1,-1]);
        const layeredView=new DataView(layered.ballState.buffer);
        equal([layeredView.getInt32(0xb4,true),layeredView.getInt32(0xc8,true)],[-1,-1]);
        const trackedInput={...input,geometry:{...input.geometry,neckBall:0},
          look:{context:{reverse:false,trackingMode:1}}};
        const tracked=advance({...root,deferredAlignment:false,
          look:{defaultDistanceDivisor:24,distanceDivisor:24,headMode:0,eyesOnly:false,
            tracked:{holdPoint:{x:76,y:100},drawBottom:300},lookAtUserPending:false}},trackedInput,unexpectedSample);
        const refresh=tracked.events.find(event=>event.kind==="tracked-look");
        equal([tracked.frameId,refresh.refreshed,refresh.neck,refresh.facing,refresh.targets.head.yaw],
          [8810,"head",{x:100,y:100},1,-58]);
        assert(tracked.events.indexOf(refresh)<tracked.events.findIndex(event=>event.kind==="fudger"),
          "Installed tracked refresh ran after easing");
        const trackedPrediction=stepNativePostPublicationTail({...tracked.state,deferredAlignment:true},
          unexpectedSample,trackedInput);
        const trackedFrames=trackedPrediction.events.filter(event=>event.kind==="prediction-frame");
        equal(trackedFrames.map(event=>event.frameId),frames.slice(1));
        assert(trackedFrames.every(frame=>frame.events.some(event=>event.kind==="tracked-look"&&event.refreshed==="head")),
          "Installed prediction skipped tracked refresh");
        equal([trackedPrediction.state.look,trackedPrediction.state.channels[3],trackedPrediction.state.geometry.bodyAlignment],
          [tracked.state.look,tracked.state.channels[3],tracked.state.geometry.bodyAlignment]);
        const swingInput={...trackedInput,swing:{verticalDivisor:2}};
        const swingStart={...root,deferredAlignment:false,
          swing:{target:{holdPoint:{x:30,y:-11}},alternateX:false,alternateY:true,growLength:true,length:7,damping:.1}};
        const swingView=new DataView(swingStart.ballState.slice().buffer);
        swingView.setInt32(0x48,64,true);swingView.setInt32(0x44,-64,true);
        swingStart.ballState=new Uint8Array(swingView.buffer);
        const swung=advance(swingStart,swingInput,unexpectedSample);
        equal([swung.frameId,swung.state.swing.length,swung.state.channels[1].value,
          swung.state.channels[2].value,swung.state.channels[1].swing.velocity],[8810,10,44,-44,-1]);
        const swingPrediction=stepNativePostPublicationTail({...swung.state,deferredAlignment:true},
          unexpectedSample,swingInput);
        equal(swingPrediction.events.filter(event=>event.kind==="prediction-frame").map(event=>event.frameId),frames.slice(1));
        equal([swingPrediction.state.swing,swingPrediction.state.channels[1],swingPrediction.state.channels[2]],
          [swung.state.swing,swung.state.channels[1],swung.state.channels[2]]);
        let movingSwing=swung.state;
        const movingFrames=[swung.frameId];
        for(let tick=1;tick<frames.length;tick++) {
          const prior=movingSwing;
          const point={x:30+tick*3,y:-11-tick*2};
          movingSwing={...prior,swing:{...prior.swing,target:{holdPoint:point}}};
          const before=JSON.stringify(movingSwing);
          const updated=advance(movingSwing,swingInput,unexpectedSample);
          equal(JSON.stringify(movingSwing),before);
          equal(updated.events.find(event=>event.kind==="swing-targets").point,point);
          equal([updated.state.channels[1].swing.previousTarget,updated.state.channels[2].swing.previousTarget],
            [prior.channels[1].target,prior.channels[2].target]);
          equal([updated.state.channels[1].target,updated.state.channels[2].target],
            [-point.x,-Math.trunc(point.y/2)]);
          const pose=new DataView(updated.state.ballState.buffer);
          equal([pose.getInt32(0x48,true),pose.getInt32(0x44,true)],
            [updated.state.channels[1].value,updated.state.channels[2].value]);
          assert([1,2].every(channel=>Number.isFinite(updated.state.channels[channel].swing.velocity)),
            "Installed moving swing produced nonfinite angular history");
          movingFrames.push(updated.frameId);
          movingSwing=updated.state;
        }
        equal(movingFrames,frames);
        // CAT 13 returns to root's two queued frames: the first supplies the
        // pending alignment and the second is emitted before root can finish.
        const swingReturned=advance(movingSwing,swingInput,unexpectedSample);
        equal([swingReturned.frameId,swingReturned.complete,swingReturned.state.actionState.callDepth],
          [frames[1],false,0]);
        equal(swingReturned.events.filter(event=>event.kind==="call-return").map(event=>event.depth),
          shellField30===0?[0]:[1,0]);
        equal(swingReturned.events.filter(event=>event.kind==="alignment-frame").map(event=>event.frameId),[frames[0]]);
        equal([swingReturned.state.words,swingReturned.state.cursor,swingReturned.state.callStack],[root.words,5,[]]);
        const swingDone=advance(swingReturned.state,swingInput,unexpectedSample);
        equal([swingDone.frameId,swingDone.complete,swingDone.state.actionState.callDepth],[null,true,0]);
      }
      equal(done.state.blockState.previousResults[0],Number(shellField30!==0));
      equal(done.state.channels[0],{...channels[0],aimEnabled:false,value:dispatch?0:9});
    }
  });
  await test("installed CAT 15 dispatches native foot contacts on frames 2815 and 2818 without replaying cues", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const detail=await read(`/api/scripts/${breed.id}?source=species:CAT&action=15&script=0`);
    equal(detail.script.instructions.at(-1).command,"endPos");
    const words=detail.script.instructions.slice(0,-1).flatMap(instruction=>
      instruction.command==="frame"?instruction.arguments:[instruction.opcode,...instruction.arguments]);
    const prepared=prepareNativePrimaryProgram(words);
    let state={words:prepared.words,cursor:0,ballState:new Uint8Array(0x134),channels:Array(59).fill(null),
      slots:[],selector:null,look:null,scriptFrameCount:0,
      actionState:{currentAction:-1,liveState:0,plannedState:0,callDepth:0,field1d8:0,flag3014:false,
        field304c:-1,flag3388:false,flag3389:false,field32ec:0,alignmentPending:false}};
    const sprite=await read("/api/foot-sprites/G1"),palette=Array(256).fill("#123456"),rasters=[],placements=[];
    const frames=[],masks=[],contacts=[],effects=[];
    let draws=0;
    const area={surface:{bounds:{left:0,top:0,right:640,bottom:480},width:1,cellSize:640,
      values:new Uint8Array([2])},soundBases:[100,101,102],
      emitSound:event=>{effects.push(event);},emitFootSprite:event=>{
        effects.push(event);equal(event.code,sprite.code);
        const image=rasterNativeFootSprite(sprite.frames[0],palette);
        rasters.push([image.width,image.height,image.data.filter((value,index)=>index%4===3&&value===255).length]);
        const frame=sprite.frames[0],blank={left:0,top:0,right:0,bottom:0};
        const initial={actorGeometry:{drawRect:{...blank},auxiliaryRect:{...blank},
          field137:false,field13c:false,field3665:false,field3bcc:false}};
        const sized=setNativeActorDrawRect(initial,{left:frame.left,top:frame.top,
          right:frame.left+frame.width,bottom:frame.top+frame.height},{owner:null});
        const placed=setNativeActorHoldPoint(sized.state,event.point,{owner:null});
        equal(placed.point,event.point);
        placements.push(placed.state.actorGeometry.drawRect);
      }};
    for(let index=0;index<12;index++) {
      const step=stepNativePrimaryCommands(state,null,unexpectedSample);
      frames.push(step.frameId);masks.push(step.state.cueMask);
      const dispatched=dispatchNativeSceneContacts(step.state,{contactPredicate64:true,species:"cat",
        actorDrawRect:{left:100,top:200,right:140,bottom:240},
        ballPoint:(key,rect)=>({x:rect.left+key,y:rect.top+key}),
        emitContact:event=>{
          contacts.push({frameId:step.frameId,...event});
          consumeNativeDownloadAreaContact(event,area,()=>{draws++;return 4;});
        }});
      state=dispatched.state;
    }
    equal(frames,Array.from({length:12},(_,index)=>2807+index));
    equal(masks,Array.from({length:12},(_,index)=>index===8?1<<19:index===11?1<<20:0));
    equal(contacts,[{frameId:2815,kind:"scene-contact",key:6,point:{x:106,y:206},species:0,contactKind:0,flag:false},
      {frameId:2818,kind:"scene-contact",key:7,point:{x:107,y:207},species:0,contactKind:0,flag:false}]);
    equal(draws,2);
    equal(rasters,[[21,11,106],[21,11,106]]);
    equal(placements,[{left:96,top:201,right:117,bottom:212},{left:97,top:202,right:118,bottom:213}]);
    equal(effects,[
      {kind:"scene-sound",surface:2,id:1021,parameters:[0,100,0,0]},
      {kind:"scene-foot-sprite",surface:2,code:"G1",point:{x:106,y:206},idStart:4000,insertionIndex:-1},
      {kind:"scene-sound",surface:2,id:1021,parameters:[0,100,0,0]},
      {kind:"scene-foot-sprite",surface:2,code:"G1",point:{x:107,y:207},idStart:4000,insertionIndex:-1},
    ]);
    const exhausted=stepNativePrimaryCommands(state,null,unexpectedSample);
    equal([exhausted.frameId,exhausted.complete,exhausted.state.cueMask],[null,true,0]);
    equal(dispatchNativeSceneContacts(exhausted.state,{contactPredicate64:true}).events,[]);
  });
  await test("all installed FootA resources rasterize their exact opaque pixel counts", async () => {
    const palette=Array.from({length:256},(_,index)=>`#${index.toString(16).padStart(2,"0").repeat(3)}`);
    for(const [code,counts] of Object.entries({C1:[29,20,10,6],D1:[139,121,86,49],
      G1:[106,95,69,49,97],S1:[94,81,58,16],W1:[338,547,550,411,312]})) {
      const sprite=await read(`/api/foot-sprites/${code}`);
      equal([sprite.sequence,sprite.flags,sprite.frames.length],["FootA",8,counts.length]);
      for(let index=0;index<sprite.frames.length;index++) {
        const image=rasterNativeFootSprite(sprite.frames[index],palette);
        equal(image.data.filter((value,offset)=>offset%4===3&&value===255).length,counts[index]);
        equal(image.data.length,image.width*image.height*4);
      }
    }
  });
  await test("installed CAT idle variant ends by aiming both eyelid closures without changing slants or current outputs", async () => {
    const catalog = await read("/api/catalog"), breed = catalog.breeds.find(item=>item.species==="cat");
    const idle = await read(`/api/scripts/${breed.id}?source=species:CAT&action=816&script=15`);
    const command = idle.script.instructions.at(-2);
    equal([command.command,command.arguments],["setFudgerTarget2",[59,30]]);
    const channels = Array.from({length:59},(_,index)=>({fudgeMode:0,mode:"drift",target:index,
      value:100,velocity:7,rate:50,acceleration:50/3,damping:.9,braking:0,aimEnabled:false}));
    const result = applyNativeFudgerTarget(channels,[command.opcode,...command.arguments],0,unexpectedSample);
    equal(result.selected,[6,7]);
    equal(result.cursor,3);
    for (let index=0;index<59;index++) equal(result.channels[index],
      [6,7].includes(index)?{...channels[index],mode:"aim",target:30}:channels[index]);
  });
  await test("installed CAT 1348 call targets retain native action boundaries and all three selected variants", async () => {
    const catalog=await read("/api/catalog"),breed=catalog.breeds.find(item=>item.species==="cat");
    const base=`/api/scripts/${breed.id}?source=species:CAT`,summary=await read(base);
    const details=await Promise.all([0,1,2].map(variant=>read(`${base}&action=1348&script=${variant}`)));
    const scriptVariants=details.map(detail=>{
      equal(detail.script.instructions.map(instruction=>instruction.command),["startPos","sequence2","endPos"]);
      equal([detail.action.start_state,detail.action.end_state],[116,116]);
      return detail.script.instructions.flatMap(instruction=>[instruction.opcode,...instruction.arguments]);
    });
    for(const firstVariant of [0,1,2]) {
      let input={summary,actions:[{id:1348,scriptVariants}],plannedState:116,transitionSuppressed:false,
        selector:{cursor:149,values:Array(150).fill(0)}};
      input.selector.values[149]=firstVariant;
      input.selector.values[0]=(firstVariant+1)%3;
      input.selector.values[1]=(firstVariant+2)%3;
      const before=JSON.stringify(input),original=input;
      const channels=Array(59).fill(null);
      channels[0]={aimEnabled:true,value:9,velocity:2,target:42};
      let runtime={ballState:new Uint8Array(0x134),channels,slots:[],look:null,scriptFrameCount:999,
        actionState:{currentAction:-1,liveState:116,plannedState:116,callDepth:0,field1d8:0,flag3014:true,
          field304c:77,flag3388:false,flag3389:false,field32ec:0,alignmentPending:false}};
      const actionBoundary={summary,actions:details.map(detail=>detail.action).slice(0,1),partner:null};
      for(let repeat=0;repeat<3;repeat++) {
        const variant=(firstVariant+repeat)%3,first=[8810,8851,8879][variant];
        const result=prepareNativeStoredAction(1348,input);
        equal(result.words,[0x40000002,1348,0x40000000,
          ...Array.from({length:29},(_,index)=>first+index),0x40000003,0x40000001]);
        equal([result.variantResult,result.plannedState,result.transitionSuppressed,result.selector.cursor],
          [variant,116,false,repeat===0?150:repeat]);
        equal(result.events.filter(event=>event.kind==="selected").map(event=>event.actionId),[1348]);
        runtime={...runtime,words:result.words,cursor:0,selector:result.selector,
          actionState:{...runtime.actionState,plannedState:result.plannedState}};
        for(let index=0;index<29;index++) {
          const frame=stepNativePrimaryCommands(runtime,{actionBoundary},unexpectedSample);
          equal([frame.frameId,frame.complete,frame.state.scriptFrameCount,frame.state.cursor],
            [first+index,false,index+1,index+4]);
          equal([frame.state.actionState.currentAction,frame.state.actionState.liveState,frame.state.actionState.flag3014],
            [1348,116,false]);
          runtime=frame.state;
        }
        const done=stepNativePrimaryCommands(runtime,{actionBoundary},unexpectedSample);
        equal([done.frameId,done.complete,done.state.scriptFrameCount],[null,true,30]);
        equal([done.state.actionState.currentAction,done.state.actionState.plannedState,
          done.state.actionState.alignmentPending,done.state.actionState.flag3014,done.state.actionState.field304c],
          [-1,116,true,true,-2]);
        equal(done.state.channels[0],{aimEnabled:false,value:9,velocity:2,target:42});
        equal(new DataView(done.state.ballState.buffer).getInt32(0,true),first+28);
        runtime=done.state;
        input={...input,...result};
      }
      equal(JSON.stringify(original),before);
    }
  });
  await test("installed idle layer starts every original CAT 1316 variant and repeats through native secondary boundaries", async () => {
    const catalog = await read("/api/catalog"), breed = catalog.breeds.find(item => item.species === "cat");
    const idle = await read(`/api/scripts/${breed.id}?source=species:CAT&action=816&script=15`);
    const command = idle.script.instructions.find(instruction => instruction.command === "playLayeredAction3");
    equal(command.arguments, [1316,rand(2,3),0]);
    const action = await read(`/api/secondary-sequence-action/${breed.id}?source=species:CAT&action=1316`);
    equal(action.sequenceVariants, [[0x40000033,13310,13324],[0x40000033,13280,13310],
      [0x40000033,13250,13280],[0x40000033,13324,13335]]);
    for (let variant = 0; variant < 4; variant++) {
      for (const raw of [0,4]) {
        let draws = 0, selector = { cursor: 0, values: [variant,...Array(149).fill(0)] };
        const started = startNativeLayeredAction(
          [{ referenceId:-1,actionId:-1,repeats:0,cursor:0,words:[],flag:0 }],
          [command.opcode,command.arguments[0],0x4000002f,...command.arguments[1].arguments,command.arguments[2]],
          0, { actions:[action],selector }, () => { draws++; return raw; });
        const repeats = 2 + raw / 4;
        equal(started.slots[0].repeats, repeats);
        equal(started.events[0].variant, variant);
        let slots = started.slots, state = new Uint8Array(0x134);
        selector = started.selector;
        const emitted = [], boundaries = [];
        for (let tick = 0; tick < 150 && slots[0].referenceId >= 0; tick++) {
          const next = stepNativeSecondaryFrames(state, slots, { actions:[action],selector },
            () => { throw new Error("Plain CAT 1316 frames unexpectedly consumed raw RNG"); });
          state = next.state; slots = next.slots; selector = next.selector ?? selector;
          const event = next.events[0];
          if (event.kind === "frame") emitted.push(event.targetId);
          else boundaries.push(event.kind);
        }
        const range = index => {
          const [,first,last] = action.sequenceVariants[index];
          return Array.from({length:last-first+1},(_,i)=>first+i);
        };
        equal(emitted, [...range(variant),...Array.from({length:repeats-1},()=>range(0)).flat()]);
        equal(boundaries, [...Array(repeats-1).fill("restarted"),"completed"]);
        equal([draws,selector.cursor,slots[0].referenceId,slots[0].actionId], [1,repeats,-1,-1]);
        const view = new DataView(state.buffer);
        equal([view.getInt32(0xb4,true),view.getInt32(0xc8,true)],[-1,-1]);
      }
    }
  });
  await test("installed Bulldog DOG 133 resolves and decodes both original sniff requests", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.name === "Bulldog");
    const base = `/api/scripts/${breed.id}?source=species:DOG`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(133, 0), summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 15 }, (_, i) => 2980 + i));
    equal(trace.sounds.map(event => [event.id, event.frameIndex]), [[386, 0], [386, 9]]);
    const { SoundPreview } = await import("/petz/audio.js");
    const context = soundContext(), preview = new SoundPreview(context);
    await preview.prepare(trace.sounds, async id => {
      const metadata = await read(`/api/sounds/${breed.id}?id=${id}`);
      equal([metadata.name, metadata.sampleRate, metadata.sampleCount], ["BD_SNIFF01", 22050, 5538]);
      const response = await fetch(metadata.url);
      assert(response.ok && response.headers.get("Content-Type") === "audio/wav", "Missing PCM audio response");
      return { metadata, data: await response.arrayBuffer() };
    });
    const buffer = preview.buffers.get(386);
    assert(buffer.getChannelData(0).some(sample => Math.abs(sample) > .001), "Decoded original sniff is silent");
    preview.advance(0); preview.advance(8); preview.advance(9);
    equal(context.sources.length, 2);
    preview.stop();
    const response = await fetch(`/api/sounds/${breed.id}?id=429`);
    equal(response.status, 422);
    assert((await response.json()).error.includes("XTRA01"), "Missing original sound was hidden");
  });
  for (const [actionId, firstSequence, secondSequence, glueIndex] of [
    [205, [3461, 3462, 3463, 3464, 3465], [3476, 3477, 3478, 3479, 3480], 5],
    [98, [3519, 3518, 3517, 3516, 3515, 3514, 3513, 3512, 3511], [3496, 3495, 3494, 3493, 3492, 3491], 9],
    [204, [3491, 3492, 3493, 3494, 3495, 3496], [3511, 3512, 3513, 3514, 3515, 3516, 3517, 3518, 3519], 6],
  ]) {
    await test(`installed DOG action ${actionId} joins original poses at the chest anchor`, async () => {
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(item => item.species === "dog");
      const base = `/api/scripts/${breed.id}?source=species:DOG`;
      const summary = await read(base);
      const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
      const geometry = frameIds => read(`/api/frames/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frameIds }),
      });
      const trace = await runTrace(await resolve(actionId, 0), summary.actions, resolve, 1, null, geometry);
      equal(trace.frameIds, [...firstSequence, ...secondSequence]);
      equal(trace.frameGlueBalls, trace.frameIds.map((_, i) => i === glueIndex ? 50 : null));
      if (actionId !== 205) equal(trace.frameCueMasks[glueIndex], 1 << 22);
      const model = await geometry(trace.frameIds);
      if (actionId === 205) equal(model.frameHeadings.slice(4, 6), [61, 59]);
      const { prepareTraceModel, projectModel, drawModel } = await import("/shared/renderer.js");
      const glued = prepareTraceModel(model, trace);
      for (const angle of [-80, -30, 0, 90]) {
        const before = projectModel(glued, (glueIndex - 1) / 15, angle, .9)[50];
        for (let sample = 0; sample <= 20; sample++) {
          const point = projectModel(glued, (glueIndex - 1 + sample / 20) / 15, angle, .9)[50];
          assert(Math.abs(point.x - before.x) < 1e-6 && Math.abs(point.y - before.y) < 1e-6,
            `Chest slid at angle ${angle}, interpolation sample ${sample}`);
        }
      }
      if (actionId === 205) {
        const plain = { ...model, motionFrames: trace.motionFrames };
        const a = projectModel(plain, 4 / 15, -30, 1)[50], b = projectModel(plain, 5 / 15, -30, 1)[50];
        assert(Math.hypot(a.x - b.x, a.y - b.y) > 50, "Fixture must expose the uncorrected jump");
      }
      const ctx = new OffscreenCanvas(640, 480).getContext("2d");
      drawModel(ctx, glued, { time: glueIndex / 15, angle: -30, scale: .9, x: 320, y: 380, centered: true });
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
      assert(visible > 1000, `Glued pet is not visibly rendered: ${visible} pixels`);
    });
  }
  for (const [species, action, count, calls, first, last] of [
    ["cat", 454, 19, 2, 6633, 6651], ["dog", 305, 18, 3, 0, 16],
    ["cat", 583, 99, 4, 10564, 10596], ["dog", 1148, 20, 5, 7638, 7642],
  ]) {
    await test(`installed ${species} action ${action}: calls, loops and frame geometry`, async () => {
      const catalog = await read("/api/catalog");
      const breed = catalog.breeds.find(item => item.species === species);
      assert(breed, `Missing ${species} breed`);
      const base = `/api/scripts/${breed.id}?source=species:${species.toUpperCase()}`;
      const summary = await read(base);
      const cache = new Map();
      const resolve = async (id, variant) => {
        const key = `${id}:${variant}`;
        if (!cache.has(key)) cache.set(key, await read(`${base}&action=${id}&script=${variant}`));
        return cache.get(key);
      };
      const trace = await runTrace(await resolve(action, 0), summary.actions, resolve, 1);
      equal([trace.frameIds.length, trace.calls, trace.frameIds[0], trace.frameIds.at(-1)], [count, calls, first, last]);
      if (action === 454) equal(trace.frameIds, Array.from({ length: 19 }, (_, i) => 6633 + i));
      if (action === 583) equal(trace.frameIds, Array.from({ length: 99 }, (_, i) => 10564 + i % 33));
      if (action === 1148) equal(trace.frameIds, Array.from({ length: 20 }, (_, i) => 7638 + i % 5));
      const model = await read(`/api/frames/${breed.id}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frameIds: trace.frameIds }),
      });
      equal(model.frameIds, trace.frameIds);
      equal(model.frames.length, count);
      equal(model.baseBallCount, 67);
      assert(model.frames.every(frame => frame.length === model.balls.length &&
        frame.every(point => point.length === 3 && point.every(Number.isFinite))), "Incomplete breed frame geometry");
      const { drawModel } = await import("/shared/renderer.js");
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, model, { time: 0, angle: -30, scale: .9, x: 320, y: 380, centered: true });
      const pixels = ctx.getImageData(0, 0, 640, 360).data;
      let visible = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
      assert(visible > 1000, `Pet not visibly rendered above ground: ${visible} pixels`);
    });
  }
  await test("installed CAT action 1 enables aiming without inventing a world target", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const root = await resolve(1, 0);
    const before = JSON.stringify(root);
    const trace = await runTrace(root, summary.actions, resolve);
    equal(trace.frameIds, Array.from({ length: 21 }, (_, i) => 12576 + i));
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[19, 2], [22, 10], [20, 12], [21, 20]]);
    equal(trace.motionFrames, Array.from({ length: 21 }, () => ({ yaw: 0, step: 0 })));
    equal([trace.finalMotion.mode, trace.finalMotion.aimEnabled], ["idle", true]);
    equal(JSON.stringify(root), before);

    // A synthetic caller supplies the target; the installed child script is unchanged.
    const caller = script([op("setFudgeAimDefaults5", 0, 1000, 5, 100, 0),
      op("setFudgerTarget2", 0, 20), op("playAction2", 1, 1)], 99999);
    const aiming = await runTrace(caller, summary.actions, resolve);
    equal(aiming.frameIds, trace.frameIds);
    equal(aiming.frameCueMasks, trace.frameCueMasks);
    equal(aiming.motionFrames.map(item => item.yaw), [2, 6, 12, 16, 18, ...Array(16).fill(20)]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: aiming.frameIds }),
    });
    const { drawModel } = await import("/shared/renderer.js");
    const pixels = motionFrames => {
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, { ...model, motionFrames }, {
        time: 5 / 15, angle: 0, scale: .9, x: 320, y: 380, centered: true,
      });
      return ctx.getImageData(0, 0, 640, 360).data;
    };
    const plain = pixels(trace.motionFrames), turned = pixels(aiming.motionFrames);
    let changed = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (plain[i] !== turned[i] || plain[i + 1] !== turned[i + 1] ||
          plain[i + 2] !== turned[i + 2] || plain[i + 3] !== turned[i + 3]) changed++;
    }
    assert(changed > 1000, `Accelerated target not visibly applied: ${changed} changed pixels`);
  });
  await test("installed DOG action 291 turns during its child's enabled-aim window", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "dog");
    const base = `/api/scripts/${breed.id}?source=species:DOG`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(291, 9), summary.actions, resolve);
    equal(trace.frameIds, Array.from({ length: 21 }, (_, i) => 8175 + i));
    equal(trace.motionFrames.map(item => item.yaw), [...Array(6).fill(0), 3, 9, 18, 28, 38, 48, 58, ...Array(8).fill(58)]);
    equal([trace.finalMotion.target, trace.finalMotion.aimEnabled, trace.finalMotion.yaw], [119, false, 58]);
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[0, 13], [27, 13]]);
    assert(trace.events.some(event => event.includes("no pending setup")), "No-setup alignment not explained");
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    const { projectModel } = await import("/shared/renderer.js");
    const turned = projectModel({ ...model, motionFrames: trace.motionFrames }, 12 / 15, 0, 1);
    const plain = projectModel(model, 12 / 15, 0, 1);
    assert(turned.some((point, i) => Math.abs(point.x - plain[i].x) > 50), "Original dog's turning was not projected");
  });
  await test("installed CAT action 398 performs timed yaw alignment for a synthetic caller", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const child = await resolve(398, 0);
    const before = JSON.stringify(child);
    const caller = script([op("alignFudgeBallToPtSetup2", 0, 128), op("playAction2", 398, 1)], 99999);
    const trace = await runTrace(caller, summary.actions, async () => child);
    equal(trace.frameIds, [...Array.from({ length: 12 }, (_, i) => 1282 + i), 1293, 1294, 1295, 1296, 1297]);
    equal(trace.motionFrames.map(item => item.yaw), [0, 0, 0, 0, 16, 32, 48, 64, 80, 96, 112, 128, 128, 128, 128, 128, 128]);
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[23, 10], [24, 10], [25, 10], [26, 10], [0, 12]]);
    equal([trace.finalMotion.mode, trace.finalMotion.alignment.remaining], ["idle", 0]);
    equal(JSON.stringify(child), before);
    assert(trace.events.some(event => event.includes("after output frame 4: 8 following frames")), "Wrong alignment start/count");
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    const { projectModel } = await import("/shared/renderer.js");
    const turned = projectModel({ ...model, motionFrames: trace.motionFrames }, 7 / 15, 0, 1);
    const plain = projectModel(model, 7 / 15, 0, 1);
    assert(turned.some((point, i) => Math.abs(point.x - plain[i].x) > 50), "Timed yaw was not projected");
  });
  await test("installed CAT action 1244 drives visible yaw drift through all fifteen frames", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const root = await resolve(1244, 0);
    const before = JSON.stringify(root);
    const trace = await runTrace(root, summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 15 }, (_, i) => 2844 + i));
    equal(trace.motionFrames, Array.from({ length: 15 }, (_, i) => ({ yaw: 2 * (i + 1), step: 2 })));
    equal([trace.finalMotion.yaw, trace.finalMotion.drift, trace.finalMotion.mode], [30, 0, "drift"]);
    equal(JSON.stringify(root), before);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frames.length, trace.motionFrames.length);
    const { drawModel } = await import("/shared/renderer.js");
    const pixels = motionFrames => {
      const canvas = new OffscreenCanvas(640, 480);
      const ctx = canvas.getContext("2d");
      drawModel(ctx, { ...model, motionFrames }, {
        time: 14 / 15, angle: 0, scale: .9, x: 320, y: 380, centered: true,
      });
      return ctx.getImageData(0, 0, 640, 360).data;
    };
    const plain = pixels(undefined), turned = pixels(trace.motionFrames);
    let changed = 0, visible = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (turned[i + 3]) visible++;
      if (plain[i] !== turned[i] || plain[i + 1] !== turned[i + 1] ||
          plain[i + 2] !== turned[i + 2] || plain[i + 3] !== turned[i + 3]) changed++;
    }
    assert(visible > 1000 && changed > 1000, `Yaw not visibly applied: ${visible} visible, ${changed} changed pixels`);
  });
  await test("installed CAT action 12 inserts action 10 from state 40", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(12, 0), summary.actions, resolve, 1,
      { model: createTransitionModel(summary), initialState: 40 });
    equal(trace.frameIds, [...Array.from({ length: 8 }, (_, i) => 15258 + i),
      ...Array.from({ length: 15 }, (_, i) => 8796 + i)]);
    equal([trace.finalState, trace.transitionCount], [116, 1]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frameIds, trace.frameIds);
    equal(model.frames.length, 23);
  });
  await test("installed CAT action 15 preserves both cue offsets and frame masks", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(15, 0), summary.actions, resolve, 1);
    equal(trace.frameIds, Array.from({ length: 12 }, (_, i) => 2807 + i));
    equal(trace.cues.map(cue => [cue.code, cue.frameIndex]), [[19, 8], [20, 11]]);
    equal(trace.frameCueMasks, Array.from({ length: 12 }, (_, i) => i === 8 ? 1 << 19 : i === 11 ? 1 << 20 : 0));
    equal(trace.completionCueMask, 0);
  });
  await test("installed CAT action 1250 selects both original chance/else paths reproducibly", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    for (const [seed, first, child] of [[1, 11176, 76], [1500, 11201, 80]]) {
      const trace = await runTrace(await resolve(1250, 1), summary.actions, resolve, seed);
      equal(trace.frameIds, Array.from({ length: 9 }, (_, i) => first + i));
      equal(trace.frameCueMasks, Array(9).fill(0));
      equal(trace.calls, 2);
      assert(trace.events.includes(`Enter action ${child}, variant 0, depth 1`), "Wrong branch action");
    }
  });
  await test("installed cue-bearing transition 525 precedes CAT action 10", async () => {
    const catalog = await read("/api/catalog");
    const breed = catalog.breeds.find(item => item.species === "cat");
    const base = `/api/scripts/${breed.id}?source=species:CAT`;
    const summary = await read(base);
    const resolve = (id, variant) => read(`${base}&action=${id}&script=${variant}`);
    const trace = await runTrace(await resolve(10, 0), summary.actions, resolve, 1,
      { model: createTransitionModel(summary), initialState: 130 });
    equal(trace.frameIds, [...Array.from({ length: 9 }, (_, i) => 2829 + i),
      ...Array.from({ length: 8 }, (_, i) => 15258 + i)]);
    equal(trace.frameCueMasks, Array.from({ length: 17 }, (_, i) => i === 8 ? (1 << 19) | (1 << 20) : 0));
    equal(trace.cues.map(cue => [cue.actionId, cue.code, cue.frameIndex]), [[525, 19, 8], [525, 20, 8]]);
    equal([trace.finalState, trace.transitionCount], [130, 1]);
    const model = await read(`/api/frames/${breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frameIds: trace.frameIds }),
    });
    equal(model.frameIds, trace.frameIds);
    equal(model.frames.length, 17);
  });
}

document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.filter(line => line.startsWith("PASS")).length}/${results.length} passed`;
document.title = results.every(line => line.startsWith("PASS")) ? "PASS: script runner" : "FAIL: script runner";
