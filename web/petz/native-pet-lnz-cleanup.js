import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import { createNativeLnzConstruction } from "./native-lnz-construction.js";
import { createNativeLnzResource } from "./native-lnz-resource.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeResourceLibrary } from "./native-resource-library.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// LnzInfo cleanup4c7680..4c7700; member clear46ecc0..46ed59;
// retained section clear433080..433119; header clear4c8830..4c884c.
// This preserves descriptor allocations, fielddcc vectors, section allocations,
// and member identities. It deletes their owned libraries and clears contents.
// Root/adult/juvenile precede the live actor's gated auxiliary aggregates.
// Auxiliary calls have a NULL actor and cannot recurse into its auxiliaries.
// No catch/unwind/rollback exists in these bodies.
//
// Shared synchronous services, this=world, keep their established actor-free ABI:
// deleteRawMemoryLibrary(library,1), resetNativePetzInfoLnz(lnz),
// resetNativeLnzResourceEntry(entry), destroyNativeLnzResourceEntry(entry,0),
// clearNativeLnzResourceListEntry(header) optionally override recovered defaults.
// destroyNativeLnzReferenceResource(resource,1) is required for a reached
// referenced-resource virtual+8 deletion, as in native-lnz-construction.
// Default reset uses native-lnz-construction's allocator/retained-reference and
// owned-resource services; default section cleanup uses native-lnz-resource.
const fail = name => { throw new Error(`Native pet LnZ cleanup requires ${name}.`); };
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
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const entry = (backing, index) => record(backing?.[index]);

export function createNativePetLnzCleanup(actor, world) {
  const libraries = createNativeResourceLibrary(world);
  const construction = createNativeLnzConstruction(world);
  const resources = createNativeLnzResource(world);
  const links = createNativeReferenceLink(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  function deleteLibrary(library) {
    if (world?.deleteRawMemoryLibrary === undefined) libraries.deleteLibrary(library, 1);
    else call("deleteRawMemoryLibrary", library, 1);
  }
  function clearSection(section) {
    record(section);
    const owned = record(section.field170);
    for (let index = (signed(owned.field4) - 1) | 0; index >= 0; index--) {
      const item = entry(owned.field0, index);
      if (world?.resetNativeLnzResourceEntry === undefined) resources.reset(item);
      else call("resetNativeLnzResourceEntry", item);
    }
    const count = signed(owned.field4) >>> 0, allocation = owned.field0;
    for (let index = 0; index < count; index++) {
      const item = entry(allocation, index);
      if (world?.destroyNativeLnzResourceEntry === undefined) resources.destroy(item, 0);
      else call("destroyNativeLnzResourceEntry", item, 0);
    }
    owned.field4 = 0;
    const headers = record(section.field17c);
    const headerCount = signed(headers.field4) >>> 0, headerAllocation = headers.field0;
    headers.fieldc = 0;
    headers.field10 = null;
    headers.field14 = -1;
    for (let index = 0; index < headerCount; index++) {
      const header = entry(headerAllocation, index);
      if (world?.clearNativeLnzResourceListEntry !== undefined) call("clearNativeLnzResourceListEntry", header);
      else {
        const lines = pointer(header.field4);
        if (!nil(lines)) {
          call("freeNativePetConstruction", lines);
          header.field4 = null;
        }
      }
    }
    headers.field4 = 0;
  }
  function clearMember(lnz) {
    record(lnz);
    const library = pointer(lnz.field8b8);
    if (!nil(library)) {
      deleteLibrary(library);
      lnz.field8b8 = null;
    }
    lnz.field8b8 = null;
    if (world?.resetNativePetzInfoLnz === undefined) construction.reset(lnz);
    else call("resetNativePetzInfoLnz", lnz);
    const reference = record(lnz.field8bc), resource = pointer(reference.fieldc);
    if (!nil(resource)) {
      record(resource);
      if (reference.field4 !== reference) {
        resource.field174 = (signed(resource.field174) - 1) | 0;
        links.detach(reference);
      }
      reference.fieldc = null;
      if (signed(resource.field174) <= 0) call("destroyNativeLnzReferenceResource", resource, 1);
    }
    clearSection(lnz.field8b0);
  }
  function clearAggregate(root, owner) {
    if(root instanceof Uint8Array)root=createNativeLnzObjectConstruction(world).view(root);
    record(root);
    // Native captures descriptors+dc8 before deleting, even if the callback
    // replaces root.field5a760. It never clears/frees descriptor.fielddcc.
    const descriptors = record(root.field5a760), library = pointer(descriptors.fielddc8);
    if (!nil(library)) {
      deleteLibrary(library);
      descriptors.fielddc8 = null;
    }
    clearMember(root);
    clearMember(root.field1e274);
    clearMember(root.field3c4e8);
    if (nil(pointer(owner))) return;
    const info = () => record(record(record(owner).execution).field4b64);
    if (nil(pointer(info().field5bb90))) return;
    for (const key of ["field5bba0", "field5bba4", "field5bba8", "field5bbac"]) {
      const extra = pointer(info()[key]);
      if (!nil(extra)) clearAggregate(extra, null);
    }
  }
  return { clear: aggregate => clearAggregate(aggregate, actor), clearSection };
}
