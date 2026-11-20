import { createNativeLnzClothingConstruction, nativeLnzClothingAllocationView,
  nativeLnzClothingAllocationOwner } from "./native-lnz-clothing-construction.js";
import { createNativeLnzClothingDescriptors } from "./native-lnz-clothing-descriptors.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Saved clothing rebuild4c7870..4c7a24, not a read-only validity predicate.
// Original EXE908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab;
// body10076f79bebe9964172f6fc06937be7f817e5f9d687e6ccc5b510fd685d3ec1f.
// Adult+3218 and juvenile+3218 alias aggregate+2148c/+3f700. Only those
// owned containers are replaced; root clothing is untouched until age copy.
// Empty vector constructors4c8a30/4c8a70 allocate even at capacity zero.
// Root allocations may be raw0x218-byte storage or constructed record views;
// shared clothing views preserve their exact owner for native deleting frees.
// Only nativeCode exceptions unwind completed constructors; descriptor loading
// runs after adult publication and has no rollback in this outer body.
const fail = name => { throw new Error(`Native pet LnZ clothing requires ${name}.`); };
const nil = value => value === null || value === 0;
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !(nativeRuntimeMemoryFor(value) && value.backing instanceof Uint8Array))) fail("live record");
  return value;
};

export function createNativePetLnzClothing(actor, world) {
  const clothing = createNativeLnzClothingConstruction(world);
  const descriptors = createNativeLnzClothingDescriptors(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const free = value => call("freeNativePetConstruction", nativeLnzClothingAllocationOwner(value));
  function emptyVector(owner, offset) {
    owner[`field${offset.toString(16)}`] = null;
    owner[`field${(offset + 4).toString(16)}`] = 0;
    owner[`field${(offset + 8).toString(16)}`] = 0;
    owner[`field${offset.toString(16)}`] = pointer(call("allocateNativePetConstruction", 0));
  }
  function rebuild(aggregate) {
    record(aggregate);
    const adult = () => record(aggregate.field1e274), juvenile = () => record(aggregate.field3c4e8);
    let previous = pointer(adult().field3218);
    if (!nil(previous)) { clothing.destroy(previous, 1); adult().field3218 = null; }
    previous = pointer(juvenile().field3218);
    if (!nil(previous)) { clothing.destroy(previous, 1); juvenile().field3218 = null; }

    let allocation = pointer(call("allocateNativePetConstruction", 0x218));
    let built = nil(allocation) ? null : nativeLnzClothingAllocationView(allocation), stage = 2;
    let source, species;
    try {
      if (!nil(built)) {
        record(built);
        emptyVector(built, 0); stage = 3;
        emptyVector(built, 0xc); stage = 4;
        if (!(built.field18 instanceof Uint8Array) || built.field18.length < 512) fail("512-byte clothing mask backing");
        built.field18.fill(0, 0, 512);
      }
      // Native captures descriptors before publishing the adult pointer, then
      // reads species afterwards. Juvenile copying later rereads adult pointer.
      source = aggregate.field5a760;
      adult().field3218 = built;
      species = adult().field18;
      stage = -1;
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (stage >= 4) clothing.destroyVector(built, 0xc, "added");
        if (stage >= 3) clothing.destroyVector(built, 0, "flat");
        if (stage >= 2) free(allocation);
      }
      throw error;
    }
    const validity = world?.rebuildPetLnzClothingDescriptors === undefined
      ? descriptors.rebuild(built, source, species)
      : call("rebuildPetLnzClothingDescriptors", actor, built, source, species);
    if (!Number.isInteger(validity) && typeof validity !== "boolean") fail("descriptor result byte");
    const result = Number(validity) & 255;
    allocation = pointer(call("allocateNativePetConstruction", 0x218));
    let copy = null;
    if (!nil(allocation)) {
      try { copy = clothing.copyConstruct(allocation, pointer(adult().field3218)); }
      catch (error) {
        if (Number.isInteger(error?.nativeCode)) free(allocation);
        throw error;
      }
    }
    juvenile().field3218 = copy;
    return result;
  }
  return { rebuild };
}
