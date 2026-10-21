import { createNativeGenomeStartup } from "./native-genome-startup.js";
import { createNativeBreedGenome } from "./native-breed-genome.js";
import { createNativeBreedStartupValues } from "./native-breed-startup-values.js";
import { createNativePetLnzLoading } from "./native-pet-lnz-loading.js";
import { createNativePetLnzGeometry } from "./native-pet-lnz-geometry.js";
import { createNativePetTrickSelection } from "./native-pet-trick-selection.js";
import { createNativeTraitMapping } from "./native-trait-mapping.js";
import { createNativePetNewInfo } from "./native-pet-new-info.js";
import { createNativePetStartupInfo } from "./native-pet-startup-info.js";
import { createNativeStackReset } from "./native-stack-reset.js";
import { createNativeAlpoInitialization } from "./native-alpo-initialization.js";
import { randomSample } from "./goal-selection.js";
import { createNativePetBiorhythms } from "./native-pet-biorhythms.js";
import { createNativePetDramaStartup } from "./native-pet-drama-startup.js";
import { createNativePetMatchmaker } from "./native-pet-matchmaker.js";

// Every32-module root vtable/import-thunk chain is independently pinned by
// tests/test_native_breed_dispatch.py. These are EXE targets, not DLL addresses.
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
});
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
  const chance = body((_actor, percentage) => {
    const sample = randomSample(() => {
      if (typeof world?.nextRandom !== "function") fail("nextRandom");
      return world.nextRandom();
    });
    return (sample >> 2) % 100 < signed(percentage);
  });
  const hostServices = Object.freeze({
    initializePetStartupBreedValues: breed.initializePetStartupBreedValues,
    getPetStartupPersonality: breed.getPetStartupPersonality,
    isAlpoInitializationPet: body(() => true),
    getAlpoInitializationId: body(actor => (signed(actor.execution.field3692) << 16) >> 16),
    getPetStartupTrickSpecies: body((actor, index) => signed(actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`])),
    setAdjValue: body((actor, index, value) => {
      actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`] = signed(value); return value;
    }),
    getPetStartupSpecies: body((actor, index) => signed(actor.execution[`field${(0x3ac4 + signed(index) * 4).toString(16)}`])),
    isPetStartupGenomeDog: body(() => Boolean(genome.evidence.dog)),
    isPetStartupGenomeCat: body(() => Boolean(genome.evidence.cat)),
    getPetStartupGenomeBreed: body(actor => (signed(actor.execution.field3692) << 16) >> 16),
    invokePetStartupCreateGenome: body((actor, value) => genome.create(actor, value)),
    setPetStartupSpriteGene: body((actor, ...args) => createNativeGenomeStartup(actor, world).setSpriteGene(...args)),
    setPetStartupBehaviorGene: body((actor, ...args) => createNativeGenomeStartup(actor, world).setBehaviorGene(...args)),
    isPersonalityRelationshipPet: body((_actor, target) => {
      if (target === null || target === 0) return false;
      receiver(target); return true; //420b10 dispatches target virtual10 ->4cfdb0
    }),
    getPersonalityRelationshipId: body(actor => (signed(actor.execution.field3692) << 16) >> 16),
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
    setAction: body((actor, type, flags) => createNativeStackReset(actor, world).resetStack(type, flags)),
    resetScriptInitialization: body(actor => createNativeAlpoInitialization(actor, world).resetScriptInitialization()),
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
  return Object.freeze({ ...breed, slots, hostServices });
}
