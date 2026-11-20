import { createNativeLnzTextures } from "./native-lnz-textures.js";
import { createNativeLnzLinesPaint } from "./native-lnz-lines-paint.js";
import { createNativeLnzFurLifecycle } from "./native-lnz-fur-lifecycle.js";
import { createNativeLnzClothingConstruction, nativeLnzClothingPointerView, nativeLnzClothingPointerOwner } from "./native-lnz-clothing-construction.js";
import { createNativeLnzAdjustmentStorage, nativeLnzAdjustmentAllocationOwner } from "./native-lnz-clothing-loading.js";
import { createNativeResourceLibrary } from "./native-resource-library.js";
import { createNativePetLnzCleanup } from "./native-pet-lnz-cleanup.js";
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeRetainedVector } from "./native-retained-vector.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { nativeLnzPointerVector } from "./native-lnz-storage.js";

//473100..4734a1 assignment;4734b0..4734f1 section assignment;45aca0
// counted Ballz link;46e310 textures;46e430 paint;4512b0 BallState.
// Copy replaces owned libraries/clothing/adjustment/fur, but retains the
// destination Ballz resource when present. Self-assignment is NOT a no-op.
// Native ErrorType unwind covers only clothing/fur under construction.
//
// getNativeLnzCopyBacking(lnz,0x321c,length) must return the actual writable
// contiguous bytes ALIASING the receiver's numeric fields/arrays. Sparse parsed
// fields cannot supply uninitialized gaps or padding. flag's low byte selects
// length0xe6b8 or0x1b054. No snapshot, zeros, or field-by-field approximation.
// Non-null legacy output streams require getNativeLnzOutputStreamBuffer(stream),
// freezeNativeLnzOutputStreamBuffer(buffer,0), deleteNativeLnzOutputStream(stream,1).
// Those synchronous services own the CRT virtual-base/rdbuf/destructor boundary.
// All other services use the established native allocator/library/retained ABI.
const fail = name => { throw new Error(`Native LnZ copy requires ${name}.`); };
const nil = value => value === null || value === 0;
const key = offset => `field${offset.toString(16)}`;
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !(nativeRuntimeMemoryFor(value) && value.backing instanceof Uint8Array))) fail("live record");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const integer = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 0xffffffff) fail("DWORD");
  return value | 0;
};
function byte(owner, name, value) {
  if (value === undefined) return integer(owner[name] instanceof Uint8Array ? owner[name][0] : owner[name]) & 255;
  if (owner[name] instanceof Uint8Array) {
    if (!owner[name].length) fail("byte backing");
    owner[name][0] = value;
  } else owner[name] = value;
}
function bytes(value) {
  const backing = value instanceof Uint8Array ? value : value?.backing;
  if (!(backing instanceof Uint8Array)) fail("actual byte backing");
  return backing;
}
// REP MOVSD reads a complete DWORD before writing it; overlapping buffers
// therefore differ from both memmove and a forward byte-at-a-time copy.
function copyBytes(destination, source, count) {
  const to = bytes(destination), from = bytes(source);
  const d = new DataView(to.buffer, to.byteOffset, to.byteLength), s = new DataView(from.buffer, from.byteOffset, from.byteLength);
  let i = 0;
  for (; i + 4 <= count; i += 4) d.setUint32(i, s.getUint32(i, true), true);
  for (; i < count; i++) {
    if (i >= from.length || i >= to.length) fail("allocated copy byte");
    to[i] = from[i];
  }
}

export function createNativeLnzCopy(world) {
  function call(name, ...args) {
    if (world?.[name] === undefined && name === "getNativeLnzCopyBacking") {
      const memory = nativeRuntimeMemoryFor(args[0]);
      if (memory) return memory.bytes(...args);
    }
    if (world?.[name] === undefined && name === "getBallStateRetained" && world?.resolveRawMemoryPointer !== undefined) {
      return call("resolveRawMemoryPointer", ...args);
    }
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const links = createNativeReferenceLink(world), libraries = createNativeResourceLibrary(world);
  const clothing = createNativeLnzClothingConstruction(world), fur = createNativeLnzFurLifecycle(world);
  const textures = createNativeLnzTextures(world, {
    pointerView: value => nativeRuntimeMemoryFor(value) ? nativeLnzPointerVector(value) : nativeLnzClothingPointerView(value),
    pointerOwner: nativeLnzClothingPointerOwner,
  }), paints = createNativeLnzLinesPaint(world, {});
  const cleanup = createNativePetLnzCleanup(null, world), retained = createNativeRetainedVector(world);
  const allocate = size => pointer(call("allocateNativePetConstruction", size));
  const free = value => call("freeNativePetConstruction", value);
  function assignBallz(link, resource) {
    const previous = pointer(record(link).fieldc);
    if (resource === previous) return resource;
    if (link.field4 !== link) {
      record(previous).field174 = (integer(previous.field174) - 1) | 0;
      links.detach(link);
    }
    link.fieldc = resource;
    if (!nil(resource)) {
      const head = record(record(resource).field168);
      // Known LnZ reference+4 is403300. Other polymorphic receivers dispatch.
      if (link.field0?.address === 0x5aa4ac) links.link(link, head);
      else call("linkNativeLnzBallzReference", link, head);
      resource.field174 = (integer(resource.field174) + 1) | 0;
    }
    if (!nil(previous) && integer(record(previous).field174) <= 0) call("destroyNativeLnzReferenceResource", previous, 1);
    return resource;
  }
  function copyPose(destination, source) {
    const token = destination.fielde4;
    if (!(destination.words instanceof Uint32Array) || !(source.words instanceof Uint32Array) || destination.words.length !== 77 || source.words.length !== 77) fail("77 live pose DWORDs");
    for (let i = 0; i < 77; i++) destination.words[i] = source.words[i];
    destination.fielde4 = token;
    const output = record(call("getBallStateRetained", token));
    const input = record(call("getBallStateRetained", source.fielde4));
    retained.copy(output, input);
    links.assign(record(output.fieldc), pointer(record(input.fieldc).fieldc));
    return destination;
  }
  function copySection(destination, source) {
    cleanup.clearSection(destination);
    const from = bytes(source.field0), length = from.indexOf(0);
    if (length < 0) fail("NUL-terminated section name");
    copyBytes(destination.field0, from, length + 1);
    destination.field104 = integer(source.field104);
    return destination;
  }
  function copy(destination, source, flag) {
    record(destination); record(source);
    const stream = pointer(destination.field8b4);
    if (!nil(stream)) {
      const buffer = pointer(call("getNativeLnzOutputStreamBuffer", stream));
      if (!nil(buffer)) call("freezeNativeLnzOutputStreamBuffer", buffer, 0);
    }
    //474e20 reloads the cell after the CRT calls.
    const deletedStream = pointer(destination.field8b4);
    if (!nil(deletedStream)) { call("deleteNativeLnzOutputStream", deletedStream, 1); destination.field8b4 = 0; }
    byte(destination, "field4", byte(source, "field4"));
    for (let offset = 8; offset <= 0x70; offset += 4) destination[key(offset)] = integer(source[key(offset)]);
    for (let i = 0; i < 512; i++) {
      if (!(destination.field74 instanceof Int32Array) || !(source.field74 instanceof Int32Array) || i >= destination.field74.length || i >= source.field74.length) fail("512 category DWORDs");
      destination.field74[i] = source.field74[i];
    }
    for (let offset = 0x874; offset < 0x89c; offset += 4) destination[key(offset)] = integer(source[key(offset)]);
    for (const offset of [0x89c, 0x89d, 0x89e]) byte(destination, key(offset), byte(source, key(offset)));
    for (let offset = 0x8a0; offset <= 0x8ac; offset += 4) destination[key(offset)] = integer(source[key(offset)]);
    const length = integer(flag) & 255 ? 0x1b054 : 0xe6b8;
    const from = call("getNativeLnzCopyBacking", source, 0x321c, length);
    copyBytes(call("getNativeLnzCopyBacking", destination, 0x321c, length), from, length);
    const reference = record(destination.field8bc);
    assignBallz(reference, nil(pointer(reference.fieldc)) ? pointer(record(source.field8bc).fieldc) : reference.fieldc);
    const previousLibrary = pointer(destination.field8b8), incomingLibrary = pointer(source.field8b8);
    if (!nil(previousLibrary)) {
      if (world?.deleteRawMemoryLibrary === undefined) libraries.deleteLibrary(previousLibrary, 1);
      else call("deleteRawMemoryLibrary", previousLibrary, 1);
      destination.field8b8 = 0;
    }
    destination.field8b8 = nil(incomingLibrary) ? 0 : world?.getRawMemoryLibrary === undefined
      ? libraries.clone(incomingLibrary) : call("getRawMemoryLibrary", incomingLibrary);
    const oldClothing = pointer(destination.field3218);
    if (!nil(oldClothing)) { clothing.destroy(oldClothing, 1); destination.field3218 = 0; }
    let next = null;
    if (!nil(pointer(source.field3218))) {
      next = allocate(0x218);
      if (!nil(next)) try { next = clothing.copyConstruct(next, source.field3218); }
      catch (error) { if (Number.isInteger(error?.nativeCode)) free(next); throw error; }
    }
    destination.field3218 = next;
    const oldAdjustment = pointer(destination.field3210);
    if (!nil(oldAdjustment)) { free(nativeLnzAdjustmentAllocationOwner(oldAdjustment)); destination.field3210 = 0; }
    next = null;
    if (!nil(pointer(source.field3210))) {
      next = allocate(0x1b0);
      if (!nil(next)) {
        copyBytes(next, source.field3210, 0x1b0);
        if (next instanceof Uint8Array) next = createNativeLnzAdjustmentStorage(next, next);
      }
    }
    destination.field3210 = next;
    const oldFur = pointer(destination.field3214);
    if (!nil(oldFur)) { fur.delete(oldFur, 1); destination.field3214 = 0; }
    next = null;
    if (!nil(pointer(source.field3214))) {
      const allocation = allocate(0xb0);
      if (!nil(allocation)) try { next = fur.copyConstruct(allocation, source.field3214, destination); }
      catch (error) { if (Number.isInteger(error?.nativeCode)) free(allocation); throw error; }
    }
    destination.field3214 = next;
    textures.copy(destination, source);
    paints.copyRows(destination, source);
    copyPose(destination.field30dc, source.field30dc);
    copySection(destination.field8b0, source.field8b0);
    return destination;
  }
  return { copy, assignBallz, copyPose, copySection };
}
