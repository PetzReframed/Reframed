import { createNativeTextureOwnership } from "./native-texture-ownership.js";
import { nativeLnzClothingPointerView as pointerView, nativeLnzClothingPointerOwner as pointerOwner } from "./native-lnz-clothing-construction.js";

// _LoadTextures454120 and owning-vector reserve42e010, initialize42c620,
// destroy42c660. "clothesOnly" does NOT skip the initial all-ball copy pass.
// Root LnZ controls count/clothing/color; own LnZ controls texture selection.
// Canonical LnZ texture vector is field8cc.{field0,field4,field8}, not flat
// shadow pointers. Per-ball field8dc records supply field0 texture indices.
// Texture clones share counted image data, not their writable prefix/owner.
// Services: native-texture-ownership.js plus shared allocation/free. All
// synchronous and actor-free, this=world; actor is kept for caller symmetry.
const fail = name => { throw new Error(`Native Ballz textures requires ${name}.`); };
const nil = value => value === null || value === 0;
const object = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live node/LnZ");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed count/index");
  return value;
};
const byte = value => {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const slot = (array, index) => {
  if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) ||
    index < 0 || index >= array.length || index >= 1048576) fail("allocated indexed backing");
  return index;
};

export function createNativeBallzTextures(actor, world) {
  const ownership = createNativeTextureOwnership(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const root = node => object(object(node.fieldc).field184);
  const count = lnz => (signed(lnz.fieldc) + signed(lnz.field8)) | 0;
  function initialize(backing, start, length) {
    for (let i = 0; i < length; i++) { const slots = pointerView(backing); slots[slot(slots, start + i)] = 0; }
    for (let i = 0; i < length; i++) { const slots = pointerView(backing); slots[slot(slots, start + i)] = null; }
  }
  function resize(node, requested) {
    const capacity = signed(node.field10e4);
    if (requested > capacity) {
      const old = node.field10dc, grown = Math.max(requested, 1, (capacity * 2) | 0);
      node.field10e4 = grown;
      const allocated = call("allocateNativePetConstruction", (grown * 4) >>> 0);
      const initialCount = signed(node.field10e0);
      node.field10dc = allocated;
      initialize(allocated, 0, initialCount >>> 0);
      const copiedCount = signed(node.field10e0), destination = node.field10dc;
      for (let i = 0; i < copiedCount; i++) ownership.copySlot(pointerView(destination), i, pointerView(old), i);
      const deletedCount = signed(node.field10e0) >>> 0;
      for (let i = 0; i < deletedCount; i++) ownership.clearSlot(pointerView(old), i);
      if (!nil(old)) call("freeNativePetConstruction", pointerOwner(old));
    }
    const previous = signed(node.field10e0), backing = node.field10dc;
    if (requested > previous) initialize(backing, previous, (requested - previous) >>> 0);
    else for (let i = requested; i < previous; i++) ownership.clearSlot(pointerView(backing), i);
    node.field10e0 = requested;
  }
  function loadSlot(node, i) {
    const lnz = object(node.field184);
    const textureIndex = signed(object(lnz.field8dc[slot(lnz.field8dc, i)]).field0);
    if (textureIndex < 0) ownership.clearSlot(pointerView(node.field10dc), i);
    else {
      const source = object(lnz.field8cc).field0;
      if (nil(source) && textureIndex === 0) ownership.clearSlot(pointerView(node.field10dc), i);
      else ownership.copySlot(pointerView(node.field10dc), i, pointerView(source), textureIndex);
    }
  }
  function load(node, clothesOnly) {
    object(node);
    resize(node, count(root(node)));
    for (let i = 0; i < signed(node.field10e0); i++) loadSlot(node, i);
    if (!byte(clothesOnly)) return;
    for (let i = 0, lnz = root(node); i < count(lnz); i++, lnz = root(node)) {
      if (!byte(node.field78e9[slot(node.field78e9, i)])) continue;
      const color = signed(lnz.field74[slot(lnz.field74, i)]);
      if (color === 19 || color === 20) continue;
      const clothing = lnz.field3218;
      if (!nil(clothing) && byte(object(clothing).field18[slot(clothing.field18, i)])) continue;
      const backing = pointerView(node.field10dc), current = backing[slot(backing, i)];
      if (nil(current)) continue;
      if (byte(object(current).field11c) && signed(current.field120) < 0) continue;
      ownership.clearSlot(backing, i);
      const owned = object(object(node.field184).field8cc);
      if (signed(owned.field4) <= 0 || nil(owned.field0)) continue;
      const source = pointerView(owned.field0), first = source[slot(source, 0)];
      if (!nil(first) && byte(object(first).field11c)) ownership.copySlot(pointerView(node.field10dc), i, source, 0);
    }
  }
  return { load, loadSlot };
}
