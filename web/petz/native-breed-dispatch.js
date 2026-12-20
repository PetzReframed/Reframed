import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import { isNativeAdoptionSpriteTable } from './native-adoption-sprite-construction.js';
import { NATIVE_DOOR_TABLES } from './native-adoption-door.js';
import { nativeStarterToyKind } from './native-adoption-starter-toy-construction.js';
import { nativeAdoptionBallKind } from './native-adoption-ball-construction.js';
import { createNativeGenomeStartup } from "./native-genome-startup.js";
import { nativeStartupNonpetId } from "./native-pet-startup-world-references.js";
import { createNativeBreedGenome } from "./native-breed-genome.js";
import { createNativeBreedStartupValues } from "./native-breed-startup-values.js";
import { createNativePetLnzLoading } from "./native-pet-lnz-loading.js";
import { createNativePetLnzGeometry } from "./native-pet-lnz-geometry.js";
import { createNativePetTrickSelection } from "./native-pet-trick-selection.js";
import { createNativeTraitMapping } from "./native-trait-mapping.js";
import { createNativePetNewInfo } from "./native-pet-new-info.js";
import { createNativePetStartupInfo } from "./native-pet-startup-info.js";
import { createNativeScriptQueue } from "./native-script-queue.js";
import { createNativeFudgerSetup } from "./native-fudger-setup.js";
import { createNativePetting } from "./native-petting.js";
import { createNativeStoredActions, registerNativeActionReader } from "./native-stored-actions.js";
import { createNativeActionTransitions } from "./native-action-transitions.js";
import { createNativePetGoalDispatch } from "./native-pet-goal-dispatch.js";
import { createNativePetStateVirtuals } from "./native-pet-state-virtuals.js";
import { nativeStackWords, nativePlaybackWords } from "./native-stack-storage.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativeStackOperands } from "./native-stack-operands.js";
import { createNativeStackRand } from "./native-stack-rand.js";
import { stepNativeStackCommands } from "./native-stack-playback.js";
import { createNativeSecondaryPlayback } from "./native-secondary-playback.js";
import { createNativeFrameReference } from "./native-frame-reference.js";
import { createNativePrimaryActionCommands } from "./native-primary-action-commands.js";
import { createNativeFrameUpdateVirtuals } from "./native-frame-update-virtuals.js";
import { createNativeAlpoDrawPoint } from "./native-alpo-draw-point.js";
import { createNativeFramePointVirtuals } from "./native-frame-point-virtuals.js";
import { createNativeBallzAlignment } from "./native-ballz-alignment.js";
import { createNativeRawFrameHost } from "./native-raw-frame-groups.js";
import { createNativeHeapFrameGeometry } from "./native-heap-frame-geometry.js";
import { createNativeFrameConstraints } from "./native-frame-constraints.js";
import { createNativeBallzMorphology } from "./native-ballz-morphology.js";
import { createNativeBannerLoading } from "./native-banner-loading.js";
import { createNativeAlpoInitialization } from "./native-alpo-initialization.js";
import { randomSample } from "./goal-selection.js";
import { createNativePetBiorhythms } from "./native-pet-biorhythms.js";
import { createNativePetDramaStartup } from "./native-pet-drama-startup.js";
import { createNativePetMatchmaker } from "./native-pet-matchmaker.js";
import { NATIVE_UTILITY_SPRITE_VTABLES } from "./native-pet-utility-sprites.js";
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';

// Every32-module root vtable/import-thunk chain is independently pinned by
// tests/petz/test_native_breed_dispatch.py. These are EXE targets, not DLL addresses.
// Secondary Host/UpdateInterface/state tables, RTTI and unlisted root slots are
// NOT represented here. Explicit caller registration does not run GetSprite or
// replace those separate constructors/dispatchers.
export const NATIVE_BREED_STARTUP_SLOTS = Object.freeze({
  0x10: 0x4cfdb0, 0x188: 0x492cf0, 0x18c: 0x4206c0, 0x190: 0x4206d0,
  0x2b8: 0x420b90, 0x2ec: 0x4cfde0, 0x410: 0x4b8b40, 0x44c: 0x57e7d0,
  0x488: 0x4cfe30, 0x8ec: 0x57d920, 0x8f0: 0x57da00, 0x8fc: 0x57e3b0,
  0x90c: 0x57ea30, 0x930: 0x4cfe90, 0x84: 0x57f980, 0x88: 0x47ed40,
  0x48c: 0x4cfe40, 0x574: 0x52a000, 0x578: 0x52a0d0, 0x5a0: 0x52ab70,
  0x414: 0x4b8ca0, 0x4d0: 0x4bc160, 0x8e8: 0x57db10,
  0x970: 0x5813e0, 0x974: 0x581510, 0x26c: 0x420b10,
  0xac: 0x480860, 0x8b8: 0x57d400, 0x8bc: 0x57d460,
});
//Only constructor-owned identities enter the shared Alpo bodies. A matching
//foreign DLL address is insufficient, including ENV's preferred image address.
const genericAlpoId = actor => {
  const table = actor?.execution?.field0;
  if ((isNativeEnchantedBoxTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeStarterToyKind(table)) || nativeAdoptionBallKind(table)) return (signed(actor.execution.field3692) << 16) >> 16;
  return table===NATIVE_MOUSE_SPRITE_TABLES.root ? 300 : isNativeCaseTable(table) ? 201 : (nativeFamilyRoomBackgroundKind(table)||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))) ? 209 : isNativeLairTable(table) ? 208 : table===NATIVE_CURSOR_TABLES.root ? 100 : table===NATIVE_HART_TABLES.root ? 206 : nativeAdoptionBackgroundKind(table) ? 209 : isNativeUtilitySpriteTable(table) ? 211
    : isNativeAdoptionSpriteTable(table) ? 200 : table === NATIVE_DOOR_TABLES.root ? 204 : null;
};
const fail = detail => { throw new Error(`Native breed dispatch requires ${detail}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
  return value;
};

// The caller owns world and explicitly registers returned hostServices there;
// the factory does not mutate the world or actor. Methods receive actor first.
export async function createNativeBreedStartupDispatch(moduleOwner, moduleBytes, world) {
  const breed = await createNativeBreedStartupValues(moduleOwner, moduleBytes, world);
  const genome = createNativeBreedGenome(breed, world, (actor, setter) => {
    // Calico/Tabby retain the old vtable across percentChance. Once selected,
    // its imported5813e0 body must not revalidate the actor's later root.
    if (setter === hostServices.setPetStartupBehaviorGene) {
      receiver(actor);
      return (...args) => createNativeGenomeStartup(actor, world).setBehaviorGene(...args);
    }
    return (...args) => setter.call(world, actor, ...args);
  });
  const receiver = actor => {
    if (actor?.execution?.field0 !== breed.vtable) fail("actor with this module-owned root vtable");
    return actor.execution;
  };
  const body = operation => (actor, ...args) => { receiver(actor); return operation(actor, ...args); };
  const sharedOperations=new WeakSet();
  // A pet in its destructor holds PetSprite's, CatSprite's or DogSprite's own root table (each destructor stores its
  // class's table first, native-pet-destruction.js). The shared bodies are those classes' own (the executable's code),
  // so they run for it as for a canonical non-pet; the breed bodies keep their receiver check.
  const destroyedPet = actor => [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(actor?.execution?.field0?.address);
  const sharedBody = operation => {const callback=(actor, ...args) => { if (genericAlpoId(actor) === null && !destroyedPet(actor)) receiver(actor); return operation(actor, ...args); };sharedOperations.add(callback);return callback;};
  const chance = body((_actor, percentage) => {
    const sample = randomSample(() => {
      if (typeof world?.nextRandom !== "function") fail("nextRandom");
      return world.nextRandom();
    });
    return (sample >> 2) % 100 < signed(percentage);
  });
  // Building the frame update virtuals reads and changes nothing; each call
  // reads world itself, so one instance serves every call.
  const frameUpdates = createNativeFrameUpdateVirtuals(world);
  // Gaze callers can retain a live rectangle. Share the dispatcher but
  // give each request its own view of the captured execution record.
  const gazePoints = createNativeFramePointVirtuals(world, false);
  // Goal and plan invocations keep their actor and token in each call's own
  // frame. The shared dispatcher retains only this adapter's live world.
  let goalDispatcher;
  const goals = () => goalDispatcher ??= createNativePetGoalDispatch(world);
  const hostServices = Object.freeze({
    ...createNativeFramePointVirtuals(world).hostServices,
    ...createNativeBallzAlignment(world).hostServices,
    ...createNativeRawFrameHost(world).hostServices,
    ...createNativeHeapFrameGeometry(world).actorHostServices,
    ...createNativeFrameConstraints(world).hostServices,
    ...createNativeBallzMorphology(world).hostServices,
    ...createNativeBannerLoading(world).hostServices,
    initializePetStartupBreedValues: breed.initializePetStartupBreedValues,
    getPetStartupPersonality: breed.getPetStartupPersonality,
    isAlpoInitializationPet: actor => {
      if (genericAlpoId(actor) !== null) return false;
      receiver(actor); return true;
    },
    getAlpoInitializationId: actor => genericAlpoId(actor) ?? ((signed(receiver(actor).field3692) << 16) >> 16),
    getPetStartupTrickSpecies: body((actor, index) => signed(actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`])),
    setAdjValue: (actor, index, value) => {
      if (genericAlpoId(actor) === null) receiver(actor);
      actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`] = signed(value); return value;
    },
    getPetStartupSpecies: body((actor, index) => signed(actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`])),
    getAdjValue: body((actor, index) => signed(actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`])),
    pushPetStartupUAction: body((actor, action) => createNativePetting(actor, world).pushUAction(action)),
    // Primary action calls +ac (480860) on shared ScriptSprites, including Mouse.
    pushStoredAction: sharedBody((actor, ...args) => createNativeStoredActions(actor, world).pushStoredAction(...args)),
    virtualPushStoredAction: sharedBody((actor, ...args) => createNativeStoredActions(actor, world).pushStoredAction(...args)),
    getPrimaryActionWords: registerNativeActionReader(sharedBody((_actor, source, mode) =>
      mode === nativePlaybackWords ? nativePlaybackWords(source) : nativeStackWords(source))),
    pushTransitionToNeutralPos: sharedBody((actor, target) => createNativeActionTransitions(actor, world).pushTransitionToNeutralPos(target)),
    dispatchPettingGoal: body((actor, id, token) => goals().dispatchPettingGoal(actor, id, token)),
    dispatchPettingGoalTask: body((actor, id, token) => goals().dispatchPettingGoalTask(actor, id, token)),
    dispatchPettingPlan: body((actor, token) => goals().dispatchPettingPlan(actor, token)),
    dispatchPettingPlanTask: body((actor, token) => goals().dispatchPettingPlanTask(actor, token)),
    invokeNativePetStateVirtual: (actor, table, slot, ...args) => createNativePetStateVirtuals(world).invoke(actor, table, slot, ...args),
    invokeNativeStateTargetVirtual: (actor, slot, ...args) => createNativePetStateVirtuals(world).target(actor, slot, ...args),
    getPetFrameUpdateTick: body(actor => {
      //4d35d3/4d35ff: each reached getter4783f0 is followed by a live +368 read.
      if (typeof world.getScriptCallbackGlobals !== "function") fail("getScriptCallbackGlobals");
      const shell = world.getScriptCallbackGlobals(actor);
      if (shell?.then) fail("synchronous getScriptCallbackGlobals");
      return signed(shell?.field368);
    }),
    getFrameUpdateDrawRect: sharedBody(actor => {
      //+28/420c10 returns the live RECT at actor+140; PopScript snapshots it.
      // Literal accessors (own, enumerable, left/top/right/bottom order, same
      // live reads and checked stores); only configurable differs.
      return { get left() { return actor.execution.field140; }, set left(value) { actor.execution.field140 = signed(value); },
        get top() { return actor.execution.field144; }, set top(value) { actor.execution.field144 = signed(value); },
        get right() { return actor.execution.field148; }, set right(value) { actor.execution.field148 = signed(value); },
        get bottom() { return actor.execution.field14c; }, set bottom(value) { actor.execution.field14c = signed(value); } };
    }),
    getGazeDrawRect: sharedBody(actor => gazePoints.invoke(actor, actor.execution.field0, 0x28)),
    saveStackPlaybackReference: sharedBody((actor, flag) => createNativeFrameReference(actor, world).advanceToNextBallState((Number(flag) & 255) !== 0)),
    stepStackCommands: sharedBody((actor, context) => stepNativeStackCommands(actor, world, context)),
    stepSecondaryStackCommands: sharedBody((actor, context) => createNativeSecondaryPlayback(actor, world).stepCommands(context)),
    executePrimaryActionCommand: sharedBody((actor, ...args) => createNativePrimaryActionCommands(actor, world).execute(...args)),
    updateFrameUpdateFrame: sharedBody(actor => frameUpdates.updateFrame(actor)),
    internalUpdateFudger: sharedBody((actor, offset, input) => frameUpdates.internalUpdate(actor, offset, input)),
    publishFrameUpdateRect: sharedBody((actor, context) => {
      // setDrawRect reads each field once, live, between its stores.
      const rect = context.drawRect;
      return createNativeAlpoDrawPoint(actor, world).setDrawRect({ get field0() { return rect.left; },
        get field4() { return rect.top; }, get field8() { return rect.right; }, get fieldc() { return rect.bottom; } });
    }),
    isPetStartupGenomeDog: body(() => Boolean(genome.evidence.dog)),
    isPetStartupGenomeCat: body(() => Boolean(genome.evidence.cat)),
    getPetStartupGenomeBreed: body(actor => (signed(actor.execution.field3692) << 16) >> 16),
    invokePetStartupCreateGenome: body((actor, value) => genome.create(actor, value)),
    setPetStartupSpriteGene: body((actor, ...args) => createNativeGenomeStartup(actor, world).setSpriteGene(...args)),
    setPetStartupBehaviorGene: body((actor, ...args) => createNativeGenomeStartup(actor, world).setBehaviorGene(...args)),
    isPersonalityRelationshipPet: (actor, target) => {
      if (target === null || target === 0) return false;
      return (createNativeGoalTargetTypes(world).invoke(target, target.execution.field0, 0x26c, target) & 255) !== 0;
    },
    getPersonalityRelationshipId: actor => createNativeGoalTargetTypes(world).invoke(actor, actor.execution.field0, 0x188),
    percentChance: chance,
    petStartupChance: chance,
    mapPetStartupTraitToRange: body((actor, ...args) => createNativeTraitMapping(actor, world).map(...args)),
    initializePetStartupPetzInfo: body((actor, mode) => createNativePetNewInfo(actor, world).initialize(mode)),
    getPetStartupYoungAge: body(actor => createNativePetTrickSelection(actor, world).youngAge()),
    loadPetLinezFileStuff: body((actor, path) => createNativePetLnzLoading(actor, world).load(path)),
    reloadPetLnzGeometry: body(actor => createNativePetLnzGeometry(actor, world).reload()),
    getPetLnzBreedIndex: body(actor => createNativePetLnzLoading(actor, world).getBreedIndex()),
    loadPetStartupPetzInfo: body((actor, mode) => createNativePetStartupInfo(actor, world).load(mode)),
    getPetLnzFlag3e14: body(actor => actor.execution.flag3e14),
    queueFrameUpdateAlignment: sharedBody((actor, target, ...words) => {
      if (target !== actor) fail("same queued ScriptSprite receiver");
      return createNativeScriptQueue(actor, world).queueStackWords(words);
    }),
    queueStackWords: sharedBody((actor, words) => createNativeScriptQueue(actor, world).queueStackWords(words)),
    compressStack: sharedBody((actor, stack) => createNativeScriptQueue(actor, world).compressStack(stack)),
    getStackVerbOperandCount: sharedBody((_actor, opcode) => createNativeStackOperands(world).getStackVerbOperandCount(opcode)),
    skipStackOperands: sharedBody((_actor, stack, count) => createNativeStackOperands(world).skipStackOperands(stack, count)),
    resolveStackRand: sharedBody((_actor, stack) => createNativeStackRand(() => {
      if (typeof world.nextRandom !== "function") fail("nextRandom");
      return world.nextRandom();
    })(stack)),
    resetStackFudger: sharedBody((actor, offset) => createNativeFudgerSetup(actor, world).resetStackFudger(offset)),
    setAction: sharedBody((actor, type, flags) => createNativeStackReset(actor, world).resetStack(type, flags)),
    resetScriptInitialization: sharedBody(actor =>
      createNativeAlpoInitialization(actor, world).resetScriptInitialization()),
    loadPetStartupBiorhythms: body(actor => createNativePetBiorhythms(actor, world).load()),
    initPetStartupDramaManager: body(actor => createNativePetDramaStartup(actor, world).initialize()),
    computePetStartupMatchmakerID: body(actor => createNativePetMatchmaker(actor, world).compute()),
    getPetStartupMatchmakerSpecies: body(actor => signed(actor.execution.field3ac8)),
    getPetStartupMatchmakerTrait: body((actor, target, index) => createNativeTraitMapping(actor, world).value(index, target)),
    isPetStartupMatchmakerMature: body(actor => createNativePetMatchmaker(actor, world).mature()),
    isPetStartupRecentlyMated: body((actor, target) => createNativePetMatchmaker(actor, world).recentlyMated(target)),
    canPetStartupBreed: body(actor => createNativePetMatchmaker(actor, world).canBreed()),
  });
  const moduleSlot = rva => Object.freeze({ module: moduleOwner, rva });
  const target = value => value < 0x400000 ? moduleSlot(value) : value;
  const slots = Object.freeze({ ...NATIVE_BREED_STARTUP_SLOTS,
    0x14: target(genome.evidence.catTarget), 0x18: target(genome.evidence.dogTarget),
    0x450: moduleSlot(genome.evidence.rva) });
  return Object.freeze({ ...breed, slots, hostServices, sharedHostServices:Object.freeze(Object.fromEntries(Object.entries(hostServices).filter(([,callback])=>sharedOperations.has(callback)))) });
}
