import { createNativeCartesianPoseState } from "./native-cartesian-pose-cache.js";
import { createNativeBallStateConstruction } from "./native-ball-state-construction.js";
import { createNativeResourceLibrary, NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE } from './native-resource-library.js';
import { createNativeReferenceLink } from "./native-reference-link.js";
import { createNativeTextureOwnership } from "./native-texture-ownership.js";
import { createNativeLnzFurLifecycle } from "./native-lnz-fur-lifecycle.js";
import { createNativeLnzClothingConstruction, nativeLnzClothingPointerView } from "./native-lnz-clothing-construction.js";
import { nativeLnzAdjustmentAllocationOwner } from "./native-lnz-clothing-loading.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { nativeActorRetainedView } from "./native-actor-storage.js";
import { nativeLnzSectionView, nativeLnzResourceVector, nativeLnzSectionVector, nativeLnzIntegerVector } from "./native-lnz-storage.js";

// Read-only original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// LnZ 46d9c0..46db8b and Reset 46e930..46ebdd; complete bodies and
// reachable helpers are pinned in test_native_lnz_construction.py.
//
// construct(lnz, source) and reset(lnz) return the SAME live 0x1e274 receiver.
// Construction does NOT call Reset. The receiver may also be the aggregate:
// its field1e274/field3c4e8/field5a75c/field5a760 are never touched here.
// Vectors use embedded field0=allocation, field4=count, field8=capacity.
// field8dc is an Array of 512 live 0x14 records, with a vector at each field8.
// field30dc is a live Cartesian pose state (77 Uint32 words); other numeric
// arrays are Int32Array, except field35cc (Uint8Array). 40/12-byte records
// at 37d4/87d4 and 10014/100d4 use flattened signed DWORD arrays.
// Scalar byte fields use their native field<offset> names, as live consumers
// expect (89e,15108 etc). String-head stores accept a Uint8Array and modify
// only its first byte; absent heads are single numeric byte fields.
//
// Required synchronous world ABI (this=world), checked when reached:
// allocateNativePetConstruction(bytes) -> object/Array/null [463ff0].
// Allocation sizes, in order: 0, 512*0, 0x1c, 0, 0x1a4, 0x80, 0xa0, 0.
// A null 0x1a4 skips its three nested allocations. A null 0x1c faults AFTER
// clearing the BallState. A nonnull0x1c uses its actual shared heap token, or
// explicit legacy host-registered nonzero uint32 pointerToken. Its embedded fieldc
// link is constructed in place. This factory remembers these actual objects;
// unknown live tokens require getBallStateRetained(token).
// All other allocations remain opaque until dereferenced; unused capacity
// is not initialized. 0x80/0xa0 hold 4*0x20 / 8*0x14 records respectively.
// freeNativePetConstruction(allocation) [463fe0].
//
// Non-fresh paths retain real, REQUIRED dependencies, never silent stubs:
// invokeNativeLnzSourceVirtual8(source) -> pointer/null (46db61; NOT a
// memcpy/copy-construction assumption about the unknown polymorphic source).
// Optional destroyNativeLnzOwnedEntry(entry,1) overrides42b1ee virtual+0;
// known textures default to native-texture-ownership.js destruction.
// Optional destroyNativeLnzClothing(resource,1) overrides474e50, ENTIRE deleting
// destructor, including 474e90 and allocation release.
// Optional destroyNativeLnzAuxiliary(resource,1) overrides474e70, ENTIRE deleting
// destructor, including 46ab80 and allocation release.
// destroyNativeLnzReferenceResource(resource,1) -> ignored [46db56 virtual+8].
// A host that populates fresh resource vectors during allocation also needs
// resetNativeLnzResourceEntry(entry) [442700], destroyNativeLnzResourceEntry
// (entry,0) [4330c7 virtual+0], and clearNativeLnzResourceListEntry(entry)
// [4c8830]. Normal constructor counts are zero and skip these consumers.
// Nonempty BallState retained data uses existing destroyRetainedReference.
// Errors preserve completed native writes; no SEH unwinding or rollback.
export const NATIVE_LNZ_VTABLES = Object.freeze({
  base: Object.freeze({ address: 0x5aa4c0 }),
  root: Object.freeze({ address: 0x5aa4a0 }),
  reference: Object.freeze({ address: 0x5aa4ac }),
});

const fail = name => { throw new Error(`Native LnZ construction requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (ArrayBuffer.isView(value) && !(nativeRuntimeMemoryFor(value) && value.backing instanceof Uint8Array))) fail(name);
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const embedded = (owner, offset) => {
  const name = key(offset);
  if (owner[name] === undefined) owner[name] = {};
  return object(owner[name], name);
};
const signed = (value, name) => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(name);
  return value;
};
function array(owner, offset, count, Type = Int32Array) {
  const name = key(offset);
  if (owner[name] === undefined) owner[name] = new Type(count);
  const result = owner[name];
  if (!(result instanceof Type) || result.length < count) fail(`${name} live ${Type.name}(${count})`);
  return result;
}
function fill(owner, offset, count, value, Type = Int32Array) {
  const result = array(owner, offset, count, Type);
  result.fill(value, 0, count);
  return result;
}
function byte(owner, offset, value) {
  const name = key(offset);
  if (owner[name] instanceof Uint8Array) {
    if (owner[name].length === 0) fail(`${name} nonempty byte buffer`);
    owner[name][0] = value;
  } else owner[name] = value;
}
function header(lnz) {
  byte(lnz, 4, 0);
  lnz.field8 = -1;
  lnz.fieldc = 0;
  lnz.field10 = 0;
  lnz.field14 = 1;
  lnz.field18 = 0;
  for (let offset = 0x1c; offset < 0x70; offset += 4) lnz[key(offset)] = 0;
  lnz.field70 = 0;
  fill(lnz, 0x74, 512, 0);
  for (let offset = 0x874; offset < 0x89c; offset += 4) lnz[key(offset)] = -1;
  for (const offset of [0x8a0, 0x8a4, 0x8a8, 0x8ac]) lnz[key(offset)] = -1;
  for (const offset of [0x89c, 0x89d, 0x89e]) byte(lnz, offset, 0);
}
function rows(lnz, create) {
  if (create && lnz.field8dc === undefined) lnz.field8dc = Array(512);
  if (!Array.isArray(lnz.field8dc) || lnz.field8dc.length < 512) fail("field8dc live 512-record Array");
  return lnz.field8dc;
}

export function createNativeLnzConstruction(world) {
  const retained = new Map();
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const allocate = bytes => {
    const value = call("allocateNativePetConstruction", bytes);
    if (value !== null && (!value || typeof value !== "object")) fail("allocation object or null");
    return value;
  };
  const ballState = createNativeBallStateConstruction({
    allocateBallStateRetained(bytes) {
      const value = nativeActorRetainedView(allocate(bytes));
      if (value !== null) {
        object(value, "0x1c retained allocation");
        embedded(value, 0xc);
        const memory = nativeRuntimeMemoryFor(value);
        if (memory && value.pointerToken === undefined) value.pointerToken = memory.token(value);
        const token = value.pointerToken;
        if (!Number.isInteger(token) || token <= 0 || token > 0xffffffff) fail("host uint32 retained pointerToken");
        retained.set(token, value);
      }
      return value;
    },
    allocateRetainedReferences: allocate,
    getBallStateRetained: token => retained.get(token) ?? call(
      world?.getBallStateRetained === undefined && world?.resolveRawMemoryPointer !== undefined
        ? "resolveRawMemoryPointer" : "getBallStateRetained", token),
    destroyRetainedReference: (...args) => call("destroyRetainedReference", ...args),
  });
  const links = createNativeReferenceLink(world);
  function vector(owner, offset, capacity, bytes) {
    const value = embedded(owner, offset);
    value.field0 = null;
    value.field4 = 0;
    value.field8 = capacity;
    const allocation = allocate(bytes);
    value.field0 = offset === 0x170 ? nativeLnzResourceVector(allocation)
      : offset === 0x17c ? nativeLnzSectionVector(allocation)
      : offset === 0x198 ? nativeLnzIntegerVector(allocation) : allocation;
    return value;
  }
  function clearConstructedReference(link) {
    const resource = link.fieldc;
    if (resource === null) return;
    object(resource, "reference resource");
    if (link.field4 !== link) {
      resource.field174 = (signed(resource.field174, "reference count") - 1) | 0;
      links.detach(link);
    }
    link.fieldc = null;
    if (signed(resource.field174, "reference count") <= 0) {
      call("destroyNativeLnzReferenceResource", resource, 1);
    }
  }
  function clearResourceList(list) {
    const count = signed(list.field4, "resource list count") >>> 0;
    const allocation = list.field0;
    byte(list, 0xc, 0);
    list.field10 = 0;
    list.field14 = -1;
    for (let index = 0; index < count; index++) {
      call("clearNativeLnzResourceListEntry", object(allocation?.[index], "resource list entry"));
    }
    list.field4 = 0;
  }
  function clearResource(resource) {
    const list = object(resource.field170, "resource vector");
    for (let index = (signed(list.field4, "resource count") - 1) | 0; index >= 0; index--) {
      call("resetNativeLnzResourceEntry", object(list.field0?.[index], "resource entry"));
    }
    const count = signed(list.field4, "resource count") >>> 0;
    const allocation = list.field0;
    for (let index = 0; index < count; index++) {
      call("destroyNativeLnzResourceEntry", object(allocation?.[index], "resource entry"), 0);
    }
    list.field4 = 0;
    clearResourceList(object(resource.field17c, "resource list"));
  }
  function construct(lnz, source) {
    object(lnz, "LnZ receiver");
    lnz.field0 = NATIVE_LNZ_VTABLES.base;
    header(lnz);
    const reference = embedded(lnz, 0x8bc);
    reference.field8 = reference;
    reference.field4 = reference;
    reference.fieldc = null;
    reference.field0 = NATIVE_LNZ_VTABLES.reference;
    Object.defineProperty(lnz, "field8c8", {
      configurable: true, enumerable: true,
      get: () => reference.fieldc, set: value => { reference.fieldc = value; },
    });
    vector(lnz, 0x8cc, 0, 0);
    const records = rows(lnz, true);
    for (let index = 0; index < 512; index++) {
      if (records[index] === undefined) records[index] = {};
      const row = object(records[index], `row ${index}`);
      row.field0 = -1;
      byte(row, 4, 1);
      vector(row, 8, 0, 0);
    }
    if (lnz.field30dc === undefined) lnz.field30dc = createNativeCartesianPoseState(new Uint32Array(77));
    ballState.construct(lnz.field30dc);
    lnz.field0 = NATIVE_LNZ_VTABLES.root;
    const resource = nativeLnzSectionView(allocate(0x1a4));
    if (resource !== null) {
      object(resource, "0x1a4 resource allocation");
      vector(resource, 0x170, 4, 0x80);
      const list = vector(resource, 0x17c, 8, 0xa0);
      clearResourceList(list);
      vector(resource, 0x198, 0, 0);
      byte(resource, 0, 0);
      resource.field104 = 0;
      clearResource(resource);
    }
    lnz.field8b0 = resource;
    lnz.field8b4 = 0;
    lnz.field3218 = null;
    lnz.field3210 = null;
    lnz.field3214 = null;
    clearConstructedReference(reference);
    if (source === null) lnz.field8b8 = null;
    else {
      object(source, "source object or explicit null");
      const value = world.invokeNativeLnzSourceVirtual8 === undefined &&
        [NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE].includes(source.field0)
        ? createNativeResourceLibrary(world).clone(source) : call("invokeNativeLnzSourceVirtual8", source);
      if (value !== null && (!value || typeof value !== "object")) fail("source virtual +8 pointer or null");
      lnz.field8b8 = value;
    }
    return lnz;
  }
  function availableGroups(lnz, records) {
    const slots = array(lnz, 0xffd8, 15);
    if (lnz.field8 <= 0) {
      lnz.fieldffd4 = 15;
      for (let index = 0; index < 15; index++) slots[index] = index;
      return;
    }
    const counts = new Int32Array(15);
    const countGroup = group => {
      signed(group, "group index");
      if (group < 0) return;
      if (group >= 15) fail("in-bounds native group index");
      counts[group]++;
    };
    for (let index = 0; index < ((lnz.field8 + signed(lnz.field10, "added ball count")) | 0); index++) {
      if (index >= 512) fail("in-bounds native ball inventory");
      countGroup(lnz.fieldf7d4[index]);
      const vector = object(object(records[index], `row ${index}`).field8, "row vector");
      for (let entry = (signed(vector.field4, "row count") - 1) | 0; entry >= 0; entry--) {
        countGroup(object(vector.field0?.[entry], "0x90 row entry").field48);
      }
    }
    lnz.fieldffd4 = 0;
    let group = -1;
    for (let index = 0; index < 15; index++) {
      group++;
      while (group < 15 && counts[group] > 0) group++;
      slots[index] = group < 15 ? group : -1;
      if (group < 15) lnz.fieldffd4++;
    }
  }
  function reset(lnz) {
    object(lnz, "LnZ receiver");
    header(lnz);
    const owned = object(lnz.field8cc, "owned vector");
    const allocation = nativeLnzClothingPointerView(owned.field0);
    const count = signed(owned.field4, "owned vector count") >>> 0;
    for (let index = 0; index < count; index++) {
      const entry = allocation?.[index];
      if (entry !== null) {
        object(entry, `owned entry ${index}`);
        if (world?.destroyNativeLnzOwnedEntry === undefined) createNativeTextureOwnership(world).destroy(entry, 1);
        else call("destroyNativeLnzOwnedEntry", entry, 1);
        allocation[index] = null;
      }
    }
    owned.field4 = 0;
    lnz.field8d8 = 0;
    const records = rows(lnz, false);
    for (let index = 511; index >= 0; index--) {
      const row = object(records[index], `row ${index}`);
      row.field0 = -1;
      byte(row, 4, 1);
      object(row.field8, `row ${index} vector`).field4 = 0;
    }
    ballState.clear(lnz.field30dc);
    for (const [offset, hook] of [[0x3218, "destroyNativeLnzClothing"],
      [0x3210, "freeNativePetConstruction"], [0x3214, "destroyNativeLnzAuxiliary"]]) {
      const value = lnz[key(offset)];
      if (value !== null) {
        if (!value || typeof value !== "object") fail(`${key(offset)} pointer or null`);
        if (offset === 0x3218 && world?.[hook] === undefined) createNativeLnzClothingConstruction(world).destroy(value, 1);
        else if (offset === 0x3214 && world?.[hook] === undefined) createNativeLnzFurLifecycle(world).delete(value, 1);
        else if (offset === 0x3210) call(hook, nativeLnzAdjustmentAllocationOwner(value));
        else call(hook, value, 1);
        lnz[key(offset)] = null;
      }
    }
    const resource = object(lnz.field8bc, "embedded reference").fieldc;
    lnz.field8 = resource === null ? -1 : signed(object(resource, "reference resource").field150, "resource ball count");
    lnz.field3220 = 1;
    for (const offset of [0x3224, 0x3228]) lnz[key(offset)] = 0;
    lnz.field322c = -1;
    for (const offset of [0x3230, 0x3234, 0x3238]) lnz[key(offset)] = 0;
    lnz.field323c = 1;
    for (const offset of [0x3240, 0x3344, 0x33a8, 0x34ac]) byte(lnz, offset, 0);
    for (const [offset, value] of [[0x35b0, -80], [0x35b4, 80], [0x35b8, -75],
      [0x35bc, 75], [0x35c8, -1], [0x35c4, 244], [0x35c0, 244]]) lnz[key(offset)] = value;
    fill(lnz, 0x35cc, 512, 0, Uint8Array);
    lnz.field37cc = 0;
    lnz.field37d0 = 0;
    fill(lnz, 0x37d4, 512 * 10, 0);
    fill(lnz, 0x87d4, 512 * 10, 0);
    fill(lnz, 0x10014, 16 * 3, 0);
    fill(lnz, 0x100d4, 512 * 3, 0);
    for (const [offset, value] of [[0x118d8, 0], [0x118dc, 0], [0x118e0, 100],
      [0x118e4, 0], [0x118e8, 0], [0x118ec, 100], [0x118f0, 0],
      [0x118f4, 100], [0x118f8, 0], [0x118fc, 100], [0x11900, 130]]) lnz[key(offset)] = value;
    fill(lnz, 0x11904, 512, 0);
    fill(lnz, 0x12104, 512, 0);
    lnz.field12904 = 0;
    byte(lnz, 0x15108, 0);
    lnz.field1510c = 0;
    byte(lnz, 0x1b268, 0);
    lnz.field1b26c = 0;
    fill(lnz, 0x1ca70, 512, 1);
    fill(lnz, 0x1d270, 512, 0);
    fill(lnz, 0x1da70, 512, 0);
    const outlines = array(lnz, 0xd7d4, 512);
    const colors = array(lnz, 0xe7d4, 512);
    const widths = array(lnz, 0xefd4, 512);
    for (let index = 0; index < 512; index++) {
      outlines[index] = 248;
      colors[index] = 244;
      widths[index] = 2;
    }
    const alternate = array(lnz, 0xdfd4, 512);
    for (let index = 0; index < 512; index++) alternate[index] = outlines[index];
    fill(lnz, 0xf7d4, 512, -1);
    availableGroups(lnz, records);
    return lnz;
  }
  return { construct, reset };
}
