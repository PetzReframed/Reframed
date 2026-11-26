import { createNativePetNewInfo } from "./native-pet-new-info.js";
import { createNativePetLnzLoading } from "./native-pet-lnz-loading.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { NATIVE_PET_CONSTRUCTION_VTABLES } from "./native-pet-construction.js";
import { createNativeBallzAppearance } from "./native-ballz-appearance.js";

// PetSprite virtual90c, 57ea30..57eacc. The registry is66aa10's live
// 16-byte reference rows, shared with LnZ loading. This body selects owned
// PetzInfo, rather than reading a save file. The unmatched virtual44c
// (57e7d0) defaults to native-pet-new-info; initializePetStartupPetzInfo overrides it.
// Optional getPetLnzBreedIndex(actor,0) overrides virtual8fc; unknown actor
// tables require it. adjustPetLnzGeometry(actor,ballz,override) overrides457870.
// Callbacks are synchronous and subsequent native pointer loads stay live.
export function createNativePetStartupInfo(actor, world) {
  const fail = name => { throw new Error(`Native pet startup info requires ${name}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const state = () => record(actor?.execution, "actor.execution");
  const info = () => record(state().field4b64, "PetzInfo");
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function load(mode) {
    const loading = createNativePetLnzLoading(actor, world);
    let index;
    if (world?.getPetLnzBreedIndex !== undefined) index = call("getPetLnzBreedIndex", 0);
    else {
      if (state().field0?.address !== 0x5b7e28) fail("getPetLnzBreedIndex");
      index = loading.getBreedIndex();
    }
    if (!Number.isInteger(index) || index < -0x80000000 || index > 0x7fffffff) fail("signed breed index");
    if (index === -1) {
      if (!world.nativeAdoptionRehome?.startupDescriptor?.(actor)) {
        if (world?.initializePetStartupPetzInfo !== undefined) call("initializePetStartupPetzInfo", mode);
        else createNativePetNewInfo(actor, world).initialize(mode);
        const target = info();
        target.field4c = loading.getSeed(record(target.field1414, "LnZ"));
      }
    } else {
      const rows = call("getPetLnzBreedRecords");
      const reference = record(state().field4b58, "PetzInfo reference");
      const target = record(rows?.[index], "breed reference row").fieldc;
      if (target === undefined) fail("explicit PetzInfo pointer");
      if (target !== reference.fieldc) {
        const links = createNativeReferenceLink(world);
        links.detach(reference);
        reference.fieldc = target;
        if (target !== null && target !== 0) {
          if (reference.field0 === NATIVE_PET_CONSTRUCTION_VTABLES.petzInfoReference) {
            links.link(reference, record(record(target, "PetzInfo").field1408, "PetzInfo head"));
          } else call("linkPetStartupInfoReference", reference, reference.field0,
            record(record(target, "PetzInfo").field1408, "PetzInfo head"));
        }
      }
    }
    const target = info(), ballz = state().field3080;
    const appearance = record(target.field9c0, "appearance override");
    if (world?.adjustPetLnzGeometry !== undefined) call("adjustPetLnzGeometry", ballz, appearance);
    else createNativeBallzAppearance(actor, world).adjust(ballz, appearance);
  }
  return { load };
}
