import {isNativeSnowSceneGoalUtilityTable,isNativeSnowSceneGoalUtilityHostTable,nativeSnowSceneTables} from './native-snow-scene-construction.js';
import {createNativePetUpdate,runNativeAlpoUpdate} from './native-pet-update.js';
import {nativeSurpriseKind,nativeSurpriseHostTable} from './native-surprise.js';
import {nativeWeatherParticleKind,NATIVE_WEATHER_PARTICLE_TABLES} from './native-weather-particles.js';
import {nativeEditorOutlineKind,nativeEditorOutlineTables} from './native-editor-outline.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {createNativeEditorPathSprite} from './native-editor-path-sprite.js';
import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeKitchenPropPhases} from './native-kitchen-prop-phases.js';
import {nativeKitchenPropKind,nativeKitchenPropHostKind,nativeScenePropModule,nativeKitchenPropHostTable} from './native-kitchen-prop-tables.js';
import {createNativeEnchantedBoxInput} from './native-enchanted-box-input.js';
import {createNativeEnchantedBoxPhases} from './native-enchanted-box-phases.js';
import {createNativeNurseryPropPhases} from './native-nursery-prop-phases.js';
import {nativeNurseryPropKind,nativeNurseryPropHostKind,nativeNurseryPropTables} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable,isNativeEnchantedBoxHostTable,nativeEnchantedBoxTables} from './native-enchanted-box-construction.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeActorStorage, nativeInteriorActor, nativeInteriorActorOffset } from './native-actor-storage.js';
import {createNativeMouseUpdate} from './native-mouse-update.js';
import {createNativeMouseInput} from './native-mouse-input.js';
import {isNativeFootprintTable,NATIVE_FOOTPRINT_TABLES,createNativeFootprint} from './native-footprint.js';
import {createNativeBannerPhases} from './native-banner-phases.js';
import {getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry} from './native-behavior-registry.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativeLairPhases} from './native-lair-phases.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';
import {isNativeHoleTable,NATIVE_HOLE_TABLES} from './native-sprite-hole.js';
import {isNativePictureFrameTable,isNativePictureFrameHostTable,nativePictureFrameTables} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind,nativeFamilyRoomBackgroundTables,isNativeFamilyRoomBackgroundHostTable} from './native-family-room-background.js';
import {createNativeFamilyRoomInitialization} from './native-family-room-initialization.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {createNativeFrameUpdateVirtuals} from './native-frame-update-virtuals.js';
import {isNativeAdoptionAreaTable,NATIVE_DOWNLOAD_AREA_TABLES} from './native-download-area-construction.js';
import {createNativeAdoptionAreaInitialization} from './native-adoption-area-initialization.js';
import {runNativeAlpoHistoryPhase} from './native-pet-update-phases.js';
import {createNativeWeatherUpdate,nativeWeatherUpdateHostKind} from './native-weather-update.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativeCursorUpdate} from './native-cursor-update.js';
import {createNativeDoorUpdate} from './native-door-update.js';
import {createNativeAdoptionSpriteUpdate} from './native-adoption-sprite-update.js';
import {createNativeMilkUpdate} from './native-milk-update.js';
import {createNativeAutoRollingBall} from './native-auto-rolling-ball.js';
import {createNativeSpriteDirt} from './native-sprite-dirt.js';
import {nativeStarterToyHostKind,nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {runNativeAlpoInputPhase} from './native-alpo-update-phases.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {createNativeHartUpdate} from './native-hart-update.js';
import {nativeAdoptionBackgroundKind,getNativeAdoptionBackgroundTables,isNativeAdoptionBackgroundHostTable,nativeAdoptionBackgroundHostKind} from './native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundUpdate} from './native-adoption-background-update.js';
import {nativeAdoptionBallHostKind,nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAdoptionBallUpdate} from './native-adoption-ball-update.js';
import {createNativeWorldUpdate} from './native-world-update.js';
import { isNativeAdoptionSpriteTable, NATIVE_ADOPTION_SPRITE_TABLES } from './native-adoption-sprite-construction.js';
import { NATIVE_DOOR_TABLES } from './native-adoption-door.js';
import { registerNativeActionReader } from './native-stored-actions.js';
import { createNativeBreedConstruction } from './native-breed-construction.js';
import { createNativeResourceModuleRegistry, loadNativeStartupResources } from './native-texture-resources.js';
import { createNativeResourceLibrary, NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,
  NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE } from './native-resource-library.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from './native-pet-utility-sprites.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { createNativeHostInitialization } from './native-host-initialization.js';
import { nativeStartupNonpetId } from './native-pet-startup-world-references.js';
import { createNativePetStateVirtuals } from './native-pet-state-virtuals.js';
import { createNativeFramePointVirtuals } from './native-frame-point-virtuals.js';
import { createNativeRawFrameHost } from './native-raw-frame-groups.js';
import { createNativeHeapFrameGeometry } from './native-heap-frame-geometry.js';
import { createNativeBallzAlignment } from './native-ballz-alignment.js';
import { createNativeFrameConstraints } from './native-frame-constraints.js';
import { createNativeBallzMorphology } from './native-ballz-morphology.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetTable,isNativeKitchenCabinetHostTable,NATIVE_KITCHEN_CABINET_TABLES} from './native-kitchen-cabinet.js';
import { NATIVE_ALPO_CONSTRUCTION_VTABLES } from './native-alpo-construction.js';
import { NATIVE_SPECIAL_AREA_TABLES } from './native-special-area-construction.js';
import { isNativePlaypenAreaTable } from './native-playpen-area-tables.js';
const NATIVE_SCOPED_WORLD_TARGET = Symbol.for('petz.native.scopedWorldTarget');

// Composition only: callback ABIs and native bodies remain in their recovered
// modules. Factories never overwrite each other or the world's platform/RNG
// services. DLL RVAs alone are not identities. An actor's CURRENT canonical root
// selects virtual callbacks; captured Host tables select their original body.
// Globals, resource libraries, secondary receivers and two-actor relationship
// queries are deliberately separate from the explicit actor-first ABI below.
const actorServices = Object.freeze([
  'initializeNativeBreedNormal', 'initializeNativeBreedVariant', 'loadNativeBreedBanner',
  'initializePetStartupBreedValues', 'getPetStartupPersonality', 'getPetStartupTrickSpecies',
  'getPetStartupSpecies', 'getAdjValue', 'pushPetStartupUAction', 'pushStoredAction',
  'virtualPushStoredAction', 'getPrimaryActionWords', 'pushTransitionToNeutralPos',
  'dispatchPettingGoal', 'dispatchPettingGoalTask', 'dispatchPettingPlan', 'dispatchPettingPlanTask', 'isPetStartupGenomeDog', 'isPetStartupGenomeCat',
  'getPetStartupGenomeBreed', 'invokePetStartupCreateGenome', 'setPetStartupSpriteGene',
  'setPetStartupBehaviorGene', 'percentChance', 'petStartupChance', 'mapPetStartupTraitToRange',
  'initializePetStartupPetzInfo', 'getPetStartupYoungAge', 'loadPetLinezFileStuff',
  'reloadPetLnzGeometry', 'getPetLnzBreedIndex', 'loadPetStartupPetzInfo', 'getPetLnzFlag3e14',
  'queueFrameUpdateAlignment', 'queueStackWords', 'compressStack', 'getStackVerbOperandCount', 'skipStackOperands',
  'resolveStackRand', 'resetStackFudger', 'setAction', 'resetScriptInitialization',
  'loadPetStartupBiorhythms', 'initPetStartupDramaManager', 'computePetStartupMatchmakerID',
  'getPetStartupMatchmakerSpecies', 'getPetStartupMatchmakerTrait', 'isPetStartupMatchmakerMature',
  'isPetStartupRecentlyMated', 'canPetStartupBreed', 'getPetFrameUpdateTick',
  'getFrameUpdateDrawRect', 'saveStackPlaybackReference', 'stepStackCommands',
  'executePrimaryActionCommand',
  'publishFrameUpdateRect', 'getGazeDrawRect', 'stepSecondaryStackCommands',
]);
const specialServices = ['isAlpoInitializationPet', 'getAlpoInitializationId', 'setAdjValue',
  'isPersonalityRelationshipPet', 'getPersonalityRelationshipId',
  'castNativeHost', 'initNativeHostOptions', 'setNativeHostOnceOnly',
  'invokeNativePetStateVirtual', 'invokeNativeStateTargetVirtual', 'dispatchWorldSpriteUpdate', 'dispatchWorldSpriteUpdateTask'];
const pointServices = ['getFrameUpdateHoldPoint', 'frameUpdateCompare58', 'frameUpdateCompare54', 'getFrameUpdateTargetRect', 'frameUpdatePointC0', 'frameUpdatePointC4', 'frameUpdatePointC8'];
const sharedKernelServices = ['updateFrameUpdateFrame','internalUpdateFudger',
  'morphAddedBallz',
  'allocateRawMemory', 'freeRawMemory', 'destroyRawMemory',
  'constrainFrameUpdateRect', 'contactFrameUpdate',
  'getFrameUpdateAlignment', 'getRawFrameNode', 'getFrameDataNode', 'getRawFrameMemory',
  'getRawFrameErrorState', 'getFrameDataErrorState', 'getRawFrameGenerationState', 'lockRawFrameMemory', 'unlockRawFrameMemory',
  'allocateRawFrameGroup', 'loadRawFrameGroup', 'destroyRawFrameGroup', 'touchRawFrameGroup',
  'getRawModificationHeader', 'getRawFramePointer', 'modifyRawBallzData', 'acquireRawFrame', 'releaseRawFrame',
  'copyCartesianPoseRetainedState', 'getCartesianPoseRetainedState', 'linkCartesianPoseRetainedState',
  'computeCartesianPoseGeometry', 'computeCartesianPoseBounds', 'releaseCartesianPoseRawFrame',
  'getFrameGeometryResources', 'getStackPlaybackResources', 'getFrameGeometryBallCount', 'getFrameGeometryDefaultGlueBall',
  'acquireRawOffsetFrame', 'getRawOffsetAlignment', 'getRawOffsetData',
  'releaseRawOffsetRootFrame', 'releaseRawOffsetFrame',
  'getFrameUpdateRawOffset', 'getSpatialRawOffset',
  'getFrameGeometryData', 'loadFrameGeometryRawFrame', 'releaseFrameGeometryRawFrame',
  'getFrameGeometryDrawRect', 'getFrameGeometryPose', 'getPettingCartesianPose', 'getRawFrameAlignment', 'extendCatLegs', 'extendDogLegs',
  'moveRawBallz', 'projectRawBallz', 'updateRawFrameAlignment', 'extendRawBody', 'extendRawLegs',
  'extendRawFace', 'enlargeRawHead', 'extendRawEars', 'enlargeRawFeet', 'getGazeBallOffset',
  'moveStackPlaybackRect', 'checkStackPlaybackAlignment', 'getStackPlaybackGlueBall',
  'moveStackPlaybackRectBall', 'makeFocusRect', 'makeFocusRectBall',
];
//Only constructor-owned identities enter the shared Alpo bodies. A matching
//foreign DLL address is insufficient, including ENV's preferred image address.
const genericAlpoId = actor => {
  const table = actor?.execution?.field0;
  if((isNativeEnchantedBoxTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table))||nativeAdoptionBallKind(table))return (signed(actor.execution.field3692)<<16)>>16;
  return (nativeEditorOutlineKind(table)||nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table)) ? 209 : isNativeFootprintTable(table) ? 205 : table===NATIVE_BANNER_SPRITE_TABLES.root ? 101 : table===NATIVE_MOUSE_SPRITE_TABLES.root ? 300 : isNativeCaseTable(table) ? 201 : nativeFamilyRoomBackgroundKind(table) ? 209 : isNativeLairTable(table) ? 208 : table===NATIVE_CURSOR_TABLES.root ? 100 : table===NATIVE_HART_TABLES.root ? 206 : nativeAdoptionBackgroundKind(table) ? 209 : isNativeUtilitySpriteTable(table) ? 211
    : isNativeAdoptionSpriteTable(table) ? 200 : table === NATIVE_DOOR_TABLES.root ? 204 : null;
};
const fail = name => { throw new Error(`Native shared world routing requires ${name}.`); };
// Family Room toy Host kinds whose update phase runs as a task.
const TASK_TOY_HOST_KINDS = new Set(['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','xmaslight','medicine','dogbed','skateboard','vacuum','carpet','plane','redcar','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled']);
const DONE_RESULT = Object.freeze({ value: undefined, done: true });
const DONE_TASK = Object.freeze({
  next() { return DONE_RESULT; },
  throw(error) { throw error; },
  return(value) { return { value, done: true }; },
  [Symbol.iterator]() { return this; },
});
export function isNativeDoneTask(value) { return value === DONE_TASK; }
function toSyncTask(value) {
  if (value === undefined) return DONE_TASK;
  if (value !== null && typeof value === 'object' && typeof value.next === 'function' && typeof value.throw === 'function') return value;
  let done = false;
  return {
    next() { if (done) return DONE_RESULT; done = true; return { value, done: true }; },
    throw(error) { done = true; throw error; },
    return(v) { done = true; return { value: v, done: true }; },
    [Symbol.iterator]() { return this; },
  };
}
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD');
  return value;
};

export function createNativeSharedWorldRouting(world, memory, { moduleRegistry = createNativeResourceModuleRegistry() } = {}) {
  const factories = new WeakMap(), roots = new WeakMap(), hosts = new WeakMap(), actors = new WeakMap(), hostOwners = new WeakMap(), spriteUpdateDispatch = new WeakMap();
  const sharedOperations=new Map();
  // One world update serves the hosts below: building it reads and changes
  // nothing, and it keeps no state between calls.
  let worldUpdateModule,syncPhaseFn,taskPhaseFn;
  const worldUpdate=()=>worldUpdateModule??=createNativeWorldUpdate(null,world);
  const syncPhase=()=>syncPhaseFn??=worldUpdate().updateScenePhase;
  const taskPhase=()=>taskPhaseFn??=(base=>((receiver,n)=>n===8?base.updateScenePhaseTask(receiver,n):base.updateScenePhase(receiver,n)))(worldUpdate());
  let weatherUpdateModule,mouseInput,mouseUpdate,footprint,bannerPhases,cursorUpdate,doorUpdate,hartUpdate,adoptionSpriteUpdate,autoRollingBall,toyUpdateVirtualsModule,spriteDirt,milkUpdate,adoptionBallUpdate,adoptionBallTaskUpdate,casePhases,lairPhases,enchantedBoxInput,enchantedBoxPhases,kitchenCabinet,kitchenPropPhases,nurseryPropPhases,familyRoomToyPhases,familyRoomToyTaskPhases,familyRoomBackgroundPhases,adoptionBackgroundUpdate,petStateVirtuals,goalTargetTypes;
  const toyUpdateVirtuals=()=>toyUpdateVirtualsModule??=createNativeToyUpdateVirtuals(world);
  // Likewise the frame update virtuals: building them reads and changes nothing.
  const frameUpdates=createNativeFrameUpdateVirtuals(world);
  const libraries = new WeakMap(), externalModules = new Map(), externalLeases = new Map();
  const knownServices = new Set([...actorServices, ...specialServices, ...pointServices, ...sharedKernelServices]);
  const own = value => { if (nativeRuntimeMemoryFor(value) !== memory) fail('receiver in this world heap'); return value; };
  const utility = actor => isNativeUtilitySpriteTable(actor?.execution?.field0);
  const area = host => (isNativeNurseryAreaTable(host?.field0)||isNativeSceneAreaTable(host?.field0)) || isNativeEditorAreaTable(host?.field0) || host?.field0 === NATIVE_DOWNLOAD_AREA_TABLES.root || isNativeFamilyRoomAreaTable(host?.field0) || isNativeAdoptionAreaTable(host?.field0) || host?.field0 === NATIVE_AREA_TABLES.root || host?.field0 === NATIVE_AREA_TABLES.crib || isNativePlaypenAreaTable(host?.field0);
  const genericHostTables = [NATIVE_FOOTPRINT_TABLES.host,NATIVE_BANNER_SPRITE_TABLES.host, NATIVE_MOUSE_SPRITE_TABLES.host, NATIVE_CASE_TABLES.host, NATIVE_LAIR_TABLES.host, NATIVE_CURSOR_TABLES.update, NATIVE_HART_TABLES.host, NATIVE_ADOPTION_SPRITE_TABLES.update, NATIVE_DOOR_TABLES.update];
  function embeddedOwner(actor, host) {
    if (actor?.execution?.field3430 !== host || memory.owner(host) !== memory.owner(actor) ||
        memory.bytes(host).byteOffset - memory.bytes(actor).byteOffset !== 0x3430) fail('native Host receiver at owner+3430');
  }
  function genericHost(actor, host, checkActor = false) {
    if(host?.field0===NATIVE_HART_TABLES.host||host?.field0===NATIVE_CURSOR_TABLES.update){if(checkActor)own(actor);embeddedOwner(actor,host);return true;}
    const root = actor?.execution?.field0;
    const particle=nativeWeatherParticleKind(root);
    if(particle!==null){if(checkActor)own(actor);embeddedOwner(actor,host);if(host.field0!==NATIVE_WEATHER_PARTICLE_TABLES[particle].host)fail('canonical weather particle Host table');return true;}
    const ball=nativeAdoptionBallKind(root);
    if(ball!==null){if(checkActor)own(actor);embeddedOwner(actor,host);if(nativeAdoptionBallHostKind(host.field0)!==ball||host.field0.module!==root.module)fail('canonical adoption ball Host table');return true;}
    const starter=nativeStarterToyKind(root);
    if(starter!==null){if(checkActor)own(actor);embeddedOwner(actor,host);if(nativeStarterToyHostKind(host.field0)!==starter||host.field0.module!==root.module)fail('canonical starter toy Host table');return true;}
    const expected = nativeEditorOutlineKind(root) ? nativeEditorOutlineTables(root.module)[nativeEditorOutlineKind(root)].host : nativeNurseryPropKind(root) ? nativeNurseryPropTables(root.module)[nativeNurseryPropKind(root)].host : nativeKitchenPropKind(root) ? nativeKitchenPropHostTable(root) : isNativeKitchenCabinetTable(root) ? NATIVE_KITCHEN_CABINET_TABLES.host : isNativeEnchantedBoxTable(root) ? nativeEnchantedBoxTables(root.module).host : isNativeFootprintTable(root) ? NATIVE_FOOTPRINT_TABLES.host : isNativeSnowSceneGoalUtilityTable(root) ? nativeSnowSceneTables(root.module).goalUtilHost : isNativeUtilitySpriteTable(root) ? NATIVE_UTILITY_SPRITE_VTABLES.update : root===NATIVE_BANNER_SPRITE_TABLES.root ? NATIVE_BANNER_SPRITE_TABLES.host : root===NATIVE_MOUSE_SPRITE_TABLES.root ? NATIVE_MOUSE_SPRITE_TABLES.host : nativeSurpriseKind(root) ? nativeSurpriseHostTable(root) : isNativeHoleTable(root) ? NATIVE_HOLE_TABLES.host : nativeFamilyRoomToyKind(root)==='clot' ? (nativeFamilyRoomToyHostKind(host.field0)==='clot'&&host.field0.module===root.module?host.field0:null) : nativeFamilyRoomToyKind(root) ? nativeFamilyRoomToyTables(root.module,['paintbrush','goldfish','coal','treat','crumb','mist','seed','bfly','xmasornament','xmaslight','ppom'].includes(nativeFamilyRoomToyKind(root))).host : isNativePictureFrameTable(root) ? nativePictureFrameTables(root.module).host : isNativeCaseTable(root) ? NATIVE_CASE_TABLES.host : nativeFamilyRoomBackgroundKind(root) ? nativeFamilyRoomBackgroundTables(root.module,nativeFamilyRoomBackgroundKind(root)).host : isNativeLairTable(root) ? NATIVE_LAIR_TABLES.host : nativeAdoptionBackgroundKind(root) ? getNativeAdoptionBackgroundTables(root).host : isNativeAdoptionSpriteTable(root) ? NATIVE_ADOPTION_SPRITE_TABLES.update
      : root === NATIVE_DOOR_TABLES.root ? NATIVE_DOOR_TABLES.update : null;
    if (expected === null) return false;
    if(checkActor)own(actor);
    embeddedOwner(actor, host);
    if (host.field0 !== expected) fail(`canonical actor Host table for ${root.module?.container ?? nativeFamilyRoomToyKind(root) ?? 'native actor'}`);
    return true;
  }
  function factoryFor(actor) {
    own(actor);
    if (!actors.has(actor)) fail('registered actor owner');
    const factory = roots.get(actor.execution.field0);
    if (!factory) fail('live canonical breed root table');
    return factory;
  }
  // A pet in its destructor holds PetSprite's, CatSprite's or DogSprite's own root table: each destructor stores its
  // class's table first (PetSprite 4d0220, native-pet-destruction.js), so the original's virtual calls on it reach
  // those classes' bodies, not its breed module's. The shared bodies (the executable's script stack, stored action,
  // frame and fudger code) are those bodies, so such a pet takes them as a canonical non-pet does; a breed service
  // still asks for a breed root. Example: PetSprite's destructor deletes a newborn's mother first, and her ~AlpoSprite
  // (4a6bf0) gives the newborn she carries Pet +6c, whose area exit (57e600) resets its script stack.
  const destroyedPet = actor => [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(actor?.execution?.field0?.address);
  function invoke(factory, name, ...args) { return factory.hostServices[name](...args); }
  function nonpet(actor) {
    own(actor);
    return genericAlpoId(actor) ?? nativeStartupNonpetId(actor);
  }
  function libraryProvider(value) { return libraries.get(value); }
  function libraryCall(name, value, ...args) {
    const provider = libraryProvider(value);
    if (provider) {
      const result = provider.hostServices[name].call(world, value, ...args);
      if (result?.then) fail(`synchronous ${name}`);
      if ((name === 'getRawMemoryLibrary' || name === 'cloneNativeResourceLibraryVirtual') && !nil(result)) libraries.set(result, provider);
      if (name === 'deleteRawMemoryLibrary' && (args[0] & 1)) libraries.delete(value);
      return result;
    }
    if (![NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE].includes(value?.field0)) fail('registered library or native library table');
    own(value);
    const operations = createNativeResourceLibrary(world);
    if (name === 'getRawMemoryLibrary') return operations.clone(value);
    if (name === 'getRawMemoryLibraryHandles') return operations.handles(value);
    if (name === 'deleteRawMemoryLibrary') return operations.deleteLibrary(value, ...args);
    fail('foreign-library virtual implementation');
  }
  function dispatchWorldSpriteUpdateBody(actor, host, slot, capturedTable) {
      own(actor); own(host);
      const cached = capturedTable && typeof capturedTable === 'object' ? spriteUpdateDispatch.get(capturedTable) : undefined;
      if (cached !== undefined) return cached(actor, host, slot, capturedTable);
      return dispatchWorldSpriteUpdateSlow(actor, host, slot, capturedTable);
  }
  function dispatchWorldSpriteUpdateSlow(actor, host, slot, capturedTable) {
      let handler;
      if (nativeWeatherUpdateHostKind(capturedTable)) {
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (weatherUpdateModule??=createNativeWeatherUpdate(world,syncPhase())).invoke(a, t, s); };
      } else if (capturedTable===NATIVE_UTILITY_SPRITE_VTABLES.update||isNativeSnowSceneGoalUtilityHostTable(capturedTable)) {
        // Sprite_Util Host5bbdec and Snow GoalUtil Host8944 retain Alpo input/history/update.
        handler = (a, h, s) => {
          embeddedOwner(a, h);
          if(s===0)return runNativeAlpoInputPhase(a,world,syncPhase(),toyUpdateVirtuals());
          if(s===4)return runNativeAlpoHistoryPhase(a,world,syncPhase());
          if(s===8)return createNativePetUpdate(a,world,taskPhase()).runAlpoUpdateTask();
          return fail('Utility update phase0/4/8');
        };
      } else if (capturedTable===NATIVE_MOUSE_SPRITE_TABLES.host) {
        handler = (a, h, s) => {
          embeddedOwner(a, h);
          if(s===0)return (mouseInput??=createNativeMouseInput(world,syncPhase())).run(a);
          if(s===4)return runNativeAlpoHistoryPhase(a,world,syncPhase());
          if(s===8)return (mouseUpdate??=createNativeMouseUpdate(world,syncPhase())).run(a);
          return fail('Mouse update phase0/4/8');
        };
      } else if (capturedTable===NATIVE_FOOTPRINT_TABLES.host) {
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (footprint??=createNativeFootprint(world,syncPhase())).phase(a, t, s); };
      } else if (capturedTable===NATIVE_BANNER_SPRITE_TABLES.host) {
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (bannerPhases??=createNativeBannerPhases(world,syncPhase())).invoke(a, t, s); };
      } else if (capturedTable===NATIVE_CURSOR_TABLES.update) {
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (cursorUpdate??=createNativeCursorUpdate(world,syncPhase())).invoke(a, t, s); };
      } else if (capturedTable===NATIVE_DOOR_TABLES.update) {
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (doorUpdate??=createNativeDoorUpdate(world,syncPhase())).invoke(a, t, s); };
      } else if (capturedTable===NATIVE_HART_TABLES.host) {
        // Sprite_Hart Host 5bb3a4: RunClicks 4e8740, RunAlways 4a7500, RunUpdate 4e8a80.
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (hartUpdate??=createNativeHartUpdate(world,syncPhase())).invoke(a, t, s); };
      } else if (capturedTable===NATIVE_ADOPTION_SPRITE_TABLES.update) {
        handler = (a, h, s, t) => { embeddedOwner(a, h); return (adoptionSpriteUpdate??=createNativeAdoptionSpriteUpdate(world,syncPhase())).invoke(a, t, s); };
      } else {
        const edibleKind = nativeStarterToyHostKind(capturedTable);
        if (edibleKind) {
          handler = (a, h, s) => {
            embeddedOwner(a, h);
            if(s===8&&edibleKind==='autoroll')return (autoRollingBall??=createNativeAutoRollingBall(world,toyUpdateVirtuals())).runUpdate(a,syncPhase()); //module Host +8 100014f0
            if(s===8&&edibleKind==='dirt')return (spriteDirt??=createNativeSpriteDirt(world)).runUpdate(a);
            if(s===8){const update=milkUpdate??=createNativeMilkUpdate(world,syncPhase());return edibleKind==='milk'?update.run(a):update.runEdible(a);}
            if(s!==0&&s!==4)fail('Host phase0/4/8');
            return s===0?runNativeAlpoInputPhase(a,world,syncPhase(),toyUpdateVirtuals()):runNativeAlpoHistoryPhase(a,world,syncPhase());
          };
        } else {
          const ballKind = nativeAdoptionBallHostKind(capturedTable);
          if (ballKind) {
            handler = ballKind === 'snwb'
              ? (a, h, s, t) => { embeddedOwner(a, h); return (adoptionBallTaskUpdate??=createNativeAdoptionBallUpdate(world,taskPhase())).invokeTask(a, t, s); }
              : (a, h, s, t) => { embeddedOwner(a, h); return (adoptionBallUpdate??=createNativeAdoptionBallUpdate(world,syncPhase())).invoke(a, t, s); };
          } else if (capturedTable===NATIVE_CASE_TABLES.host) {
            handler = (a, h, s, t) => { embeddedOwner(a, h); return (casePhases??=createNativeCasePhases(world,syncPhase())).invokeHost(a, t, s); };
          } else if (capturedTable===NATIVE_LAIR_TABLES.host) {
            handler = (a, h, s, t) => { embeddedOwner(a, h); return (lairPhases??=createNativeLairPhases(world,syncPhase())).invokeHost(a, t, s); };
          } else if (isNativeEnchantedBoxHostTable(capturedTable)) {
            handler = (a, h, s) => {
              embeddedOwner(a, h);
              if(s===0)return (enchantedBoxInput??=createNativeEnchantedBoxInput(world,taskPhase())).runClicksTask(a);
              if(s===4)return runNativeAlpoHistoryPhase(a,world,syncPhase());
              if(s===8)return (enchantedBoxPhases??=createNativeEnchantedBoxPhases(world,taskPhase())).updateTask(a);
              return fail('Enchanted Box unrecovered Host phase');
            };
          } else if (isNativeKitchenCabinetHostTable(capturedTable)) {
            handler = (a, h, s, t) => { embeddedOwner(a, h); return (kitchenCabinet??=createNativeKitchenCabinet(world)).hostTask(a, t, s, taskPhase()); }; //Sprite_Cabn Host 5ba1f0: 4df870/4a7500/4dfa60
          } else if (nativeKitchenPropHostKind(capturedTable)) {
            handler = (a, h, s, t) => { embeddedOwner(a, h); return (kitchenPropPhases??=createNativeKitchenPropPhases(world,taskPhase())).invokeHostTask(a, t, s); };
          } else if (nativeNurseryPropHostKind(capturedTable)) {
            handler = (a, h, s, t) => { embeddedOwner(a, h); return (nurseryPropPhases??=createNativeNurseryPropPhases(world,taskPhase())).invokeHostTask(a, t, s); };
          } else {
            const toyKind = nativeFamilyRoomToyHostKind(capturedTable); //a registry lookup: the same kind at each use below
            if (toyKind||isNativePictureFrameHostTable(capturedTable)) {
              const isTaskToy = TASK_TOY_HOST_KINDS.has(toyKind)||(toyKind==='clock'&&capturedTable.module.container==='Toyz/Bird Feeder.toy');
              handler = isTaskToy
                ? (a, h, s, t) => { embeddedOwner(a, h); return (familyRoomToyTaskPhases??=createNativeFamilyRoomToyPhases(world,taskPhase())).invokeHostTask(a, t, s); }
                : (a, h, s, t) => { embeddedOwner(a, h); return (familyRoomToyPhases??=createNativeFamilyRoomToyPhases(world,syncPhase())).invokeHost(a, t, s); };
            } else if (isNativeFamilyRoomBackgroundHostTable(capturedTable)) {
              handler = (a, h, s, t) => { embeddedOwner(a, h); return (familyRoomBackgroundPhases??=createNativeFamilyRoomBackgroundPhases(world,syncPhase())).invokeHost(a, t, s); };
            } else if (nativeAdoptionBackgroundHostKind(capturedTable)) {
              handler = (a, h, s, t) => { embeddedOwner(a, h); return (adoptionBackgroundUpdate??=createNativeAdoptionBackgroundUpdate(world,syncPhase())).invoke(a, t, s); };
            }
          }
        }
      }
      if (handler !== undefined) {
        spriteUpdateDispatch.set(capturedTable, handler);
        return handler(actor, host, slot, capturedTable);
      }
      // Editor outlines' Host 1d91c/1dcac/1e3ac: RunClicks 100025a0,
      // AlpoSprite::RunAlways, RunUpdate 10003210 (RET).
      const editorKind = nativeEditorOutlineKind(actor.execution.field0);
      if (editorKind && capturedTable === nativeEditorOutlineTables(actor.execution.field0.module)[editorKind].host) {
        embeddedOwner(actor, host);
        // The interaction's Sprite_BMP Host 1ff64: AlpoSprite::RunClicks 4a7070, RunAlways, RunUpdate 1000a000.
        // The path's Sprite_StaticBMP Host 1f15c: RunClicks 4a7070, RunAlways and RunUpdate 4a7670.
        if (editorKind === 'bmp' || editorKind === 'staticbmp') {
          const base = syncPhase(), media = createNativeEditorMedia(world);
          if (slot === 0) return runNativeAlpoInputPhase(actor, world, base, (owner, table, n, ...args) => editorKind === 'bmp' ? media.invoke(owner, table, n, ...args) : createNativeEditorPathSprite(world).invoke(owner, table, n, ...args));
          if (slot === 4) return runNativeAlpoHistoryPhase(actor, world, base);
          if (slot === 8 && editorKind === 'staticbmp') return runNativeAlpoUpdate(actor, world, base);
          if (slot === 8) return media.hostUpdate(actor, () => runNativeAlpoUpdate(actor, world, base));
          fail('Editor Sprite_BMP Host phase0/4/8');
        }
        if (slot === 0) return createNativeEditorObjects(world).runClicks(actor);
        if (slot === 4) return runNativeAlpoHistoryPhase(actor, world, syncPhase());
        if (slot === 8) return;
        fail('Editor outline Host phase0/4/8');
      }
      if (hostOwners.get(host) !== actor || actor.execution.field3430 !== host) fail(`registered native update owner (root ${actor.execution.field0?.module?.container??'EXE'}:${(actor.execution.field0?.rva??actor.execution.field0?.address??0).toString(16)}, host ${(capturedTable?.rva??capturedTable?.address??0).toString(16)}, phase ${slot}, id ${actor.execution.field3694})`);
      const factory = hosts.get(capturedTable);
      if (!factory) fail('canonical captured update table');
      // The secondary table selects the imported body even if callbacks have
      // changed the actor root or the live secondary table after capture.
      handler = (a, h, s, t) => {
        if (hostOwners.get(h) !== a || a.execution.field3430 !== h) fail(`registered native update owner (root ${a.execution.field0?.module?.container??'EXE'}:${(a.execution.field0?.rva??a.execution.field0?.address??0).toString(16)}, host ${(t?.rva??t?.address??0).toString(16)}, phase ${s}, id ${a.execution.field3694})`);
        return invoke(factory, 'dispatchWorldSpriteUpdateTask', a, h, s, t);
      };
      spriteUpdateDispatch.set(capturedTable, handler);
      return handler(actor, host, slot, capturedTable);
  }
  const hostServices = {
    // Factory proxies borrow these exact world-owned registries. A proxy is
    // never a second registry owner and must not initialize replacement data.
    ...Object.fromEntries(Object.entries({getNativeGoalRegistry,getNativePlanRegistry,getNativeActionRegistry}).map(([name,get])=>[name,world[name]===undefined?()=>get(world):world[name].bind(world)])),
    ...createNativeFramePointVirtuals(world).hostServices,
    ...createNativeRawFrameHost(world).hostServices,
    ...createNativeHeapFrameGeometry(world).actorHostServices,
    ...createNativeBallzAlignment(world).hostServices,
    ...createNativeFrameConstraints(world).hostServices,
    ...createNativeBallzMorphology(world).hostServices,
    ...Object.fromEntries(actorServices.map(name => [name, (actor, ...args) => {if((nonpet(actor)!==null||destroyedPet(actor))&&sharedOperations.has(name))return sharedOperations.get(name)(actor,...args);return invoke(factoryFor(actor),name,actor,...args);}])),
    internalUpdateFudger(actor,offset,input){own(actor);return frameUpdates.internalUpdate(actor,offset,input);},
    updateFrameUpdateFrame(actor){own(actor);return frameUpdates.updateFrame(actor);},
    dispatchWorldSpriteUpdate(...args) {
      const result = hostServices.dispatchWorldSpriteUpdateTask(...args);
      return result === DONE_TASK ? undefined : runNativeSynchronousTask(result);
    },
    dispatchWorldSpriteUpdateTask(actor, host, slot, capturedTable = host?.field0) {
      return toSyncTask(dispatchWorldSpriteUpdateBody(actor, host, slot, capturedTable));
    },
    invokeNativePetStateVirtual(actor, table, slot, ...args) {
      own(actor); return (petStateVirtuals??=createNativePetStateVirtuals(world)).invoke(actor, table, slot, ...args);
    },
    invokeNativeStateTargetVirtual(actor, slot, ...args) {
      own(actor); return (petStateVirtuals??=createNativePetStateVirtuals(world)).target(actor, slot, ...args);
    },
    isAlpoInitializationPet(actor) {
      own(actor);
      if (genericAlpoId(actor) !== null) return false;
      return invoke(factoryFor(actor), 'isAlpoInitializationPet', actor);
    },
    getAlpoInitializationId(actor) {
      own(actor);
      return genericAlpoId(actor) ?? invoke(factoryFor(actor), 'getAlpoInitializationId', actor);
    },
    setAdjValue(actor, index, value) {
      own(actor);
      if (genericAlpoId(actor) === null) return invoke(factoryFor(actor), 'setAdjValue', actor, index, value);
      actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`] = signed(value);
      return value;
    },
    isPersonalityRelationshipPet(actor, target) {
      if (nil(target)) return false;
      own(target);
      return ((goalTargetTypes??=createNativeGoalTargetTypes(world)).invoke(target, target.execution.field0, 0x26c, target) & 255) !== 0;
    },
    getPersonalityRelationshipId(actor) {
      own(actor);
      return (goalTargetTypes??=createNativeGoalTargetTypes(world)).invoke(actor, actor.execution.field0, 0x188);
    },
    castNativeHost(actor, host, type) {
      own(host);
      if (area(host)) {
        if (type === 'Area') return host;
        if (type === 'AlpoSprite') return null;
        fail('verified Area/AlpoSprite RTTI target');
      }
      // ~Host (4c0620) leaves Host's own table 5b6930, whose COL (5cd7d8) names a bare Host:
      // neither an Area nor an AlpoSprite cast succeeds while its children are removed.
      if (host.field0?.address === 0x5b6930) {
        if (type === 'Area' || type === 'AlpoSprite') return null;
        fail('verified Area/AlpoSprite RTTI target');
      }
      // actor is the calling sprite, not necessarily this Host's owner. The
      // native RTTI input is the Host pointer itself (e.g. Mouse inside Lair).
      const allocation=memory.owner(host),offset=memory.bytes(host).byteOffset-memory.bytes(allocation).byteOffset;
      const interior=nativeInteriorActor(allocation); //a garment's ToySprite at +0x20 has its Host at +3450
      const projected=interior!==null?(offset===0x3430+nativeInteriorActorOffset(interior)?interior:null):offset===0x3430&&memory.bytes(allocation).length>=0x3c6c?createNativeActorStorage(memory,allocation):null;
      if (projected!==null&&genericHost(projected, host)) {
        if (type === 'Area') return null;
        if (type === 'AlpoSprite') return projected;
        fail('verified Area/AlpoSprite RTTI target');
      }
      // ~AlpoSprite stores AlpoSprite's own tables (root 5b5510, Host 5b54dc) before its event 11
      // notice; the COL under 5b54dc (5ccc20) names AlpoSprite at +3430, so any dying sprite, a toy
      // as well as a pet, is still found.
      if (projected !== null && projected.execution.field3430 === host && host.field0 === NATIVE_ALPO_CONSTRUCTION_VTABLES.update && projected.execution.field0 === NATIVE_ALPO_CONSTRUCTION_VTABLES.root) {
        if (type === 'Area') return null;
        if (type === 'AlpoSprite') return projected;
        fail('verified Area/AlpoSprite RTTI target');
      }
      // Area_ScreenSaver 5b5d84 and the two full-screen Areas 5b5ec0/5b7b10 are Area classes, Host at +0.
      if (offset === 0 && (host.field0 === NATIVE_SPECIAL_AREA_TABLES.screenSaver || host.field0 === NATIVE_SPECIAL_AREA_TABLES.fullscreen || host.field0 === NATIVE_SPECIAL_AREA_TABLES.transitory)) {
        if (type === 'Area') return host;
        if (type === 'AlpoSprite') return null;
        fail('verified Area/AlpoSprite RTTI target');
      }
      const owner = hostOwners.get(host);
      if (!owner) fail('registered embedded Host owner');
      own(owner);
      if (owner.execution.field3430 !== host || !hosts.has(host.field0)) fail('canonical owning module Host');
      if (type === 'Area') return null;
      if (type === 'AlpoSprite') return owner;
      fail('verified Area/AlpoSprite RTTI target');
    },
    initNativeHostOptions(actor, host) {
      own(host);
      if (area(host)) return createNativeHostInitialization(actor, world).initOptions(host);
      if (genericHost(actor, host, true)) return createNativeHostInitialization(actor, world).initOptions(host);
      const owner = hostOwners.get(host);
      if (!owner) fail('registered embedded Host owner');
      own(owner);
      if (owner.execution.field3430 !== host || !hosts.has(host.field0)) fail('canonical owning module Host');
      return createNativeHostInitialization(owner, world).initOptions(host);
    },
    setNativeHostOnceOnly(actor, host, value, explicit, capturedTable) {
      own(host);
      if(isNativeNurseryAreaTable(capturedTable))return createNativeNurseryLifecycle(world).onceOnly(host,value,explicit);
      if(isNativeSceneAreaTable(capturedTable))return createNativeSceneAreaVirtuals(world).invoke(host,capturedTable,0x1c,value,explicit);
      if(isNativeFamilyRoomAreaTable(capturedTable))return createNativeFamilyRoomInitialization(world).onceOnly(host,value,explicit);
      if(isNativeAdoptionAreaTable(capturedTable))return createNativeAdoptionAreaInitialization(world).onceOnly(host,value,explicit);
      if (capturedTable === NATIVE_AREA_TABLES.root || capturedTable === NATIVE_AREA_TABLES.crib || capturedTable === NATIVE_DOWNLOAD_AREA_TABLES.root || isNativeEditorAreaTable(capturedTable) || isNativePlaypenAreaTable(capturedTable)) return;
      if (isNativeKitchenCabinetHostTable(capturedTable)) { own(actor); embeddedOwner(actor, host); return (kitchenCabinet??=createNativeKitchenCabinet(world)).fillOnce(host, value, explicit); } //Sprite_Cabn RealFillOnce 4e0430
      if(nativeFamilyRoomToyHostKind(capturedTable)==='paintcan'){own(actor);embeddedOwner(actor,host);return (familyRoomToyPhases??=createNativeFamilyRoomToyPhases(world,syncPhase())).invokeHost(actor,capturedTable,0x1c,value,explicit);}
      if(nativeFamilyRoomToyHostKind(capturedTable)==='surprise'){own(actor);embeddedOwner(actor,host);return (familyRoomToyPhases??=createNativeFamilyRoomToyPhases(world,syncPhase())).invokeHost(actor,capturedTable,0x1c,value,explicit);} //Surprise Pres_W1 RealFillOnce 10002480
      if(nativeKitchenPropHostKind(capturedTable)==='circuswagon'){own(actor);embeddedOwner(actor,host);return nativeScenePropModule('circuswagon').factory(world).fillOnce(host,value,explicit);}
      if ((genericHostTables.includes(capturedTable)||nativeNurseryPropHostKind(capturedTable)||nativeKitchenPropHostKind(capturedTable)||isNativeEnchantedBoxHostTable(capturedTable)||nativeFamilyRoomToyHostKind(capturedTable)||isNativePictureFrameHostTable(capturedTable)||isNativeFamilyRoomBackgroundHostTable(capturedTable)||isNativeAdoptionBackgroundHostTable(capturedTable))) { own(actor); embeddedOwner(actor, host); return; }
      own(actor);
      if (!actors.has(actor) || actor.execution.field3430 !== host) fail('registered owning actor and embedded Host');
      const factory = hosts.get(capturedTable);
      if (!factory) fail('canonical captured Host table');
      return invoke(factory, 'setNativeHostOnceOnly', actor, host, value, explicit, capturedTable);
    },
    ...Object.fromEntries(['cloneNativeResourceLibraryVirtual', 'getNativeResourceLibraryHandlesVirtual',
      'deleteNativeResourceLibraryVirtual', 'getRawMemoryLibrary', 'getRawMemoryLibraryHandles',
      'deleteRawMemoryLibrary'].map(name => [name, (value, ...args) => libraryCall(name, value, ...args)])),
    findResource(module, name, type) {
      return (externalModules.get(module)?.hostServices ?? moduleRegistry.hostServices).findResource(module, name, type);
    },
    sizeofResource(module, resource) {
      return (externalModules.get(module)?.hostServices ?? moduleRegistry.hostServices).sizeofResource(module, resource);
    },
    loadResource(module, resource) {
      const provider = externalModules.get(module);
      const lease = (provider?.hostServices ?? moduleRegistry.hostServices).loadResource(module, resource);
      if (provider) externalLeases.set(lease, provider);
      return lease;
    },
    lockResource(lease) { return (externalLeases.get(lease)?.hostServices ?? moduleRegistry.hostServices).lockResource(lease); },
    freeResource(lease) {
      const result = (externalLeases.get(lease)?.hostServices ?? moduleRegistry.hostServices).freeResource(lease);
      externalLeases.delete(lease); return result;
    },
  };
  registerNativeActionReader(hostServices.getPrimaryActionWords);
  Object.freeze(hostServices);
  function registerActor(actor, factory) {
    if (!nil(actor) && actor.execution) {
      own(actor); actors.set(actor, factory); hostOwners.set(actor.execution.field3430, actor);
    }
    return actor;
  }
  function registerExistingActor(actor) {
    own(actor);
    const factory=roots.get(actor?.execution?.field0);
    if(!factory)fail('registered canonical breed root');
    const host=actor.execution.field3430;
    own(host);
    embeddedOwner(actor,host);
    if(host.field0!==factory.tables.update)fail('canonical breed Host table');
    return registerActor(actor,factory);
  }
  async function registerStartupProvider(provider,onRollback) {
    if (provider?.moduleRegistry !== moduleRegistry || !provider.breedModuleBytes) fail('startup provider using the shared module registry');
    if(!libraries.has(provider.library))onRollback?.(()=>libraries.delete(provider.library));
    libraries.set(provider.library, provider);
    const module = provider.modules[0];
    if (!factories.has(module)) {
      const pending = (async () => {
        let factory;
        const scopedWorld = new Proxy(world, {
          get(target, name, receiver) {
            // Calico/Tabby capture the actual imported setter before chance.
            // Let the recovered dispatcher recognize that exact function and
            // retain its body across a callback that changes the live table.
            if (name === 'setPetStartupBehaviorGene' && factory && target[name] === hostServices[name]) return factory.hostServices[name];
            // The world this scope stands for: world-keyed owners such as the behavior
            // registry (Bunny/Pig initialization registers module goals) resolve it.
            if (name === NATIVE_SCOPED_WORLD_TARGET) return target;
            return Reflect.get(target, name, receiver);
          },
        });
        factory = await createNativeBreedConstruction(module, provider.breedModuleBytes, memory, scopedWorld);
        for (const name of Object.keys(factory.hostServices)) if (!knownServices.has(name)) fail(`explicit ABI classification for ${name}`);
        for(const [name,callback]of Object.entries(factory.sharedHostServices)){if(!actorServices.includes(name)&&!sharedKernelServices.includes(name))fail(`explicit shared actor ABI for ${name}`);if(!sharedOperations.has(name)){onRollback?.(()=>sharedOperations.delete(name));sharedOperations.set(name,callback);}}
        onRollback?.(()=>{roots.delete(factory.tables.root);hosts.delete(factory.tables.update);spriteUpdateDispatch.delete(factory.tables.update);});
        roots.set(factory.tables.root, factory); hosts.set(factory.tables.update, factory);
        return Object.freeze({ ...factory,
          construct: () => registerActor(factory.construct(), factory),
          getSprite: (info, library) => registerActor(factory.getSprite(info, library), factory),
        });
      })();
      factories.set(module, pending);
      onRollback?.(()=>factories.delete(module));
      try { await pending; } catch (error) { factories.delete(module); throw error; }
    }
    return Object.freeze({ provider, factory: await factories.get(module) });
  }
  function registerResourceProvider(provider) {
    if (!provider?.module || !provider.hostServices) fail('explicit resource provider/module');
    for (const name of ['findResource', 'sizeofResource', 'loadResource', 'lockResource', 'freeResource']) {
      if (typeof provider.hostServices[name] !== 'function') fail(`resource provider ${name}`);
    }
    if (externalModules.has(provider.module) && externalModules.get(provider.module) !== provider) fail('unchanging external module owner');
    externalModules.set(provider.module, provider);
  }
  return Object.freeze({ moduleRegistry, hostServices, factoryFor, registerExistingActor, registerStartupProvider, registerResourceProvider,
    install() { Object.assign(world, hostServices); },
    async loadBreed(options) {
      const provider = await loadNativeStartupResources({ ...options, moduleRegistry });
      return registerStartupProvider(provider);
    },
  });
}

