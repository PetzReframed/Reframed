import { createNativeLnzClothingConstruction, NATIVE_CLOTHING_VTABLES,
  nativeLnzClothingAllocationView, nativeLnzClothingPointerView,
  nativeLnzClothingPointerOwner } from "./native-lnz-clothing-construction.js";
import { createNativeTextureOwnership } from "./native-texture-ownership.js";
import { createNativeGeometryRebuild } from "./native-geometry-rebuild.js";
import { createNativeLnzFlatClothingAttachment } from "./native-lnz-clothing-flat-attachment.js";
import { createNativeLnzAddedClothingAttachment } from "./native-lnz-clothing-added-attachment.js";

// PutOnAllClothing428b80..428e3a / TakeOffAllClothing428e40..429058.
// Original EXE SHA256908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Container vectors retain their actual malloc owners; root LnZ.field8cc is
// the canonical embedded texture vector {field0,field4,field8}. Typed virtuals
// receive the live clothing record after binding/texture publication. These
// bodies have no exception rollback. Successful prefix effects remain live.
const fail = name => { throw new Error(`Native clothing attachment requires ${name}.`); };
const nil = value => value === null || value === 0;
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const pointer = value => {
  if (value === undefined || typeof value === "boolean") fail("explicit pointer or null");
  return value;
};
const indexed = (value, index) => {
  const view = nativeLnzClothingPointerView(value);
  if (!Array.isArray(view) || !Number.isInteger(index) || index < 0 || index >= view.length) fail("allocated texture slot");
  return view;
};

export function createNativeLnzClothingAttachment(actor, world, bodies = {}) {
  const construction = createNativeLnzClothingConstruction(world);
  const ownership = createNativeTextureOwnership(world);
  const invoke = (fn, name, ...args) => {
    if (typeof fn !== "function") fail(name);
    const result = fn.call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const call = (name, ...args) => invoke(world?.[name], name, ...args);
  const root = node => record(record(record(node).fieldc).field184);
  const vector = node => record(root(node).field8cc);
  function initialize(pointer, first, count) {
    //42c620: memset precedes constructor stores, including live owner views.
    const owner = nativeLnzClothingPointerOwner(pointer);
    const bytes = owner instanceof Uint8Array ? owner : owner?.backing;
    const raw = bytes instanceof Uint8Array ? new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) : null;
    for (let i = first; i < first + count; i++) {
      const target = indexed(pointer, i);
      if (raw) raw.setUint32(i * 4, 0, true);
      target[i] = 0;
    }
    for (let i = first; i < first + count; i++) indexed(pointer, i)[i] = null;
  }
  function reserve(v, requested) {
    const capacity = signed(v.field8);
    if (requested <= capacity) return;
    const old = pointer(v.field0);
    v.field8 = Math.max(requested, 1, (capacity * 2) | 0);
    const allocation = pointer(call("allocateNativePetConstruction", (v.field8 * 4) >>> 0));
    const initial = signed(v.field4);
    v.field0 = allocation;
    initialize(allocation, 0, initial >>> 0);
    const count = signed(v.field4), to = v.field0;
    for (let i = 0; i < count; i++) ownership.copySlot(indexed(to, i), i, indexed(old, i), i);
    const deleted = signed(v.field4) >>> 0;
    for (let i = 0; i < deleted; i++) ownership.clearSlot(indexed(old, i), i);
    if (!nil(old)) call("freeNativePetConstruction", nativeLnzClothingPointerOwner(old));
  }
  function resize(v, requested) {
    reserve(v, requested);
    const previous = signed(v.field4), backing = v.field0;
    if (requested > previous) initialize(backing, previous, (requested - previous) >>> 0);
    else for (let i = requested; i < previous; i++) ownership.clearSlot(indexed(backing, i), i);
    v.field4 = requested;
  }
  function typed(row, operation) {
    const table = row.field0;
    const kind = table === NATIVE_CLOTHING_VTABLES.flat ? "Flat" :
      table === NATIVE_CLOTHING_VTABLES.added ? "Added" : null;
    if (kind === null) return call(`${operation}NativeLnzClothingRecord`, row);
    const supplied = bodies[`${operation}${kind}`];
    if (supplied !== undefined) return invoke(supplied, `${operation}${kind}`, row);
    const implementation = kind === "Flat" ? createNativeLnzFlatClothingAttachment(world) :
      createNativeLnzAddedClothingAttachment(world);
    return implementation[operation](row);
  }
  function resetBinding(row) {
    if (world?.resetNativeLnzClothingBinding !== undefined ||
        !Object.values(NATIVE_CLOTHING_VTABLES).includes(row.field0)) {
      return call("resetNativeLnzClothingBinding", row);
    }
    row.fieldc8 = null; row.fieldcc = -1;
    if (row.field0 === NATIVE_CLOTHING_VTABLES.added) {
      row.field10c = -1; row.field110 = -1; row.field120 = -1; row.field124 = -1;
    }
  }
  function changed(node) {
    if (world?.clothesAddBallzChanged !== undefined) return call("clothesAddBallzChanged", actor, node);
    // 454570 receives the actual XBallz; legacy callers may still map it to a frame key.
    const key = world?.getPetLnzGeometryNodeKey === undefined ? node : call("getPetLnzGeometryNodeKey", actor, node);
    return createNativeGeometryRebuild(actor, world).clothesChanged(key);
  }
  function attach(container, node, reload) {
    container = record(nativeLnzClothingAllocationView(container));
    let any = false;
    for (const [offset, countField, kind] of [[0, "field4", "flat"], [0xc, "field10", "added"]]) {
      for (let i = 0; i < signed(container[countField]); i++) {
        const row = construction.vectorEntry(container, offset, kind, i);
        if (!nil(pointer(row.fieldc8))) continue;
        row.fieldcc = signed(vector(node).field4);
        for (let texture = 0; texture < signed(row.fieldd4); texture++) {
          // Source cell is captured before reserve, but its value is read by
          //42b4f0 only after allocation/initialization of the destination slot.
          const source = row.fieldd0, v = vector(node);
          reserve(v, (signed(v.field4) + 1) | 0);
          const count = (signed(v.field4) + 1) | 0;
          // Added428da9 captures its pointer before the count store; flat
          //428c14 reads it afterwards. A live setter can distinguish these.
          let destination = kind === "added" ? v.field0 : undefined;
          v.field4 = count;
          if (kind === "flat") destination = v.field0;
          const index = (count - 1) | 0;
          initialize(destination, index, 1);
          ownership.copySlot(indexed(destination, index), index, indexed(source, texture), texture);
        }
        row.fieldc8 = node;
        typed(row, "attach");
        any = true;
      }
    }
    if (any) {
      const flag = typeof reload === "boolean" ? Number(reload) : reload;
      if (!Number.isInteger(flag) || flag < -2147483648 || flag > 0xffffffff) fail("reload flag DWORD");
      if (!(flag & 255)) changed(node);
    }
  }
  // ClothingInfo::TakeOff 426e20 (TakeOffAll's body for each bound row): the row's textures
  // cleared from the root LnZ vector, or the vector cut back to them when they are its tail,
  // then the typed detach (+14) and the binding reset (+4).
  function takeOff(row) {
    const v = vector(pointer(row.fieldc8)), start = signed(row.fieldcc);
    if (((start + signed(row.fieldd4)) | 0) >= signed(v.field4)) resize(v, start);
    else {
      for (let t = 0; t < signed(row.fieldd4); t++) {
        const index = (signed(row.fieldcc) + t) | 0;
        ownership.clearSlot(indexed(v.field0, index), index);
      }
    }
    typed(row, "detach");
    resetBinding(row);
  }
  function detach(container) {
    container = record(nativeLnzClothingAllocationView(container));
    const bound = signed(container.field4) > 0 ? construction.vectorEntry(container, 0, "flat", 0).fieldc8 :
      signed(container.field10) > 0 ? construction.vectorEntry(container, 0xc, "added", 0).fieldc8 : null;
    let any = false;
    for (const [offset, countField, kind] of [[0, "field4", "flat"], [0xc, "field10", "added"]]) {
      for (let i = 0; i < signed(container[countField]); i++) {
        const row = construction.vectorEntry(container, offset, kind, i);
        if (nil(pointer(row.fieldc8))) continue;
        takeOff(row);
        any = true;
      }
    }
    if (any) changed(bound);
    if (!(container.field18 instanceof Uint8Array) || container.field18.length < 512) fail("512 clothing mask bytes");
    container.field18.fill(0, 0, 512);
    return bound;
  }
  return { attach, detach, takeOff };
}
