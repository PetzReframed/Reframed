import { createNativeBallzTextures } from "./native-ballz-textures.js";
import { createNativeTextureOwnership } from "./native-texture-ownership.js";
import { createNativeLnzClothingAttachment } from "./native-lnz-clothing-attachment.js";
import { nativeLnzClothingPointerView } from "./native-lnz-clothing-construction.js";

// Appearance457870..457ab0, override457710..4577a0 and RAII457690..4576a8.
// Native unwind map5d9b30: (-1,595ff0),(0,595ff8),(0,596000).
// The two captured LnZ/restoration scopes must not be merged. Only nativeCode
// exceptions execute C++ cleanup; host-boundary failures retain their prefix.
const fail = name => { throw new Error(`Native Ballz appearance requires ${name}.`); };
const nil = value => value === null || value === 0;
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("live record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const byte = value => {
  if (typeof value === "boolean") return Number(value);
  if (!Number.isInteger(value) || value < 0 || value > 255) fail("byte flag");
  return value;
};
const slot = (array, index) => {
  if ((!Array.isArray(array) && !ArrayBuffer.isView(array)) || index < 0 || index >= array.length) fail("allocated indexed backing");
  return index;
};

// A view over actual PetzInfo+9c0 storage, never an initialized replacement.
export function createNativeBallzAppearanceOverride(backing) {
  if (!(backing instanceof Uint8Array) || backing.length < 0xa44) fail("0xa44 override backing bytes");
  const view = new DataView(backing.buffer, backing.byteOffset, backing.byteLength), result = { backing };
  for (const [name, offset, width] of [["field0", 0, 1], ["field1", 1, 1], ["field4", 4, 4]]) {
    Object.defineProperty(result, name, { get: () => width === 1 ? view.getUint8(offset) : view.getInt32(offset, true),
      set: value => width === 1 ? view.setUint8(offset, value) : view.setInt32(offset, value, true) });
  }
  result.field8 = backing.subarray(8, 0x208);
  // DWORD aliases use accessor arrays to permit unaligned original storage.
  for (const [name, offset, count] of [["field208", 0x208, 15], ["field244", 0x244, 512]]) {
    const values = new Array(count);
    for (let i = 0; i < count; i++) Object.defineProperty(values, i, {
      get: () => view.getInt32(offset + i * 4, true), set: value => view.setInt32(offset + i * 4, value, true) });
    result[name] = values;
  }
  return result;
}

export function createNativeBallzAppearance(actor, world) {
  const ownership = createNativeTextureOwnership(world);
  const clothing = createNativeLnzClothingAttachment(actor, world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const value = world[name].call(world, actor, ...args);
    if (value && typeof value.then === "function") fail(`synchronous ${name}`);
    return value;
  };
  const root = node => record(record(node.fieldc).field184);
  const overrideView = value => value instanceof Uint8Array ? createNativeBallzAppearanceOverride(value) : record(value);
  const detach = value => world?.takeOffAllClothing === undefined ? clothing.detach(value) : call("takeOffAllClothing", value);
  const restore = scope => {
    if (!nil(scope.bound)) {
      const value = scope.lnz.field3218;
      if (world?.putOnAllClothing === undefined) clothing.attach(value, scope.bound, false);
      else call("putOnAllClothing", value, scope.bound, false);
    }
  };
  function applyOverride(node, value) {
    const input = overrideView(value), owner = record(node.fieldc), color = signed(input.field4), lnz = record(owner.field184);
    lnz.field35c0 = color >= 0 ? color : signed(lnz.field35c4);
    const mask = input.field8, destination = node.field78e9;
    for (let i = 0; i < 512; i++) destination[slot(destination, i)] = byte(mask[slot(mask, i)]);
    const categories = input.field208, targetCategories = node.field7aec;
    for (let i = 0; i < 15; i++) targetCategories[slot(targetCategories, i)] = signed(categories[slot(categories, i)]);
    for (let i = 0; i < 512; i++) {
      if (byte(mask[slot(mask, i)])) {
        const color = signed(input.field244[slot(input.field244, i)]), colors = root(node).fieldd7d4;
        colors[slot(colors, i)] = color;
      }
    }
  }
  function adjust(node, value) {
    record(node);
    const outer = { lnz: root(node), bound: null };
    if (!nil(outer.lnz.field3218)) outer.bound = detach(outer.lnz.field3218);
    let stage = 0, inner;
    try {
      inner = { lnz: root(node), bound: null };
      if (!nil(inner.lnz.field3218)) inner.bound = detach(inner.lnz.field3218);
      stage = 1;
      for (let i = 0; i < 512; i++) node.field78e9[slot(node.field78e9, i)] = 0;
      for (let i = 14; i >= 0; i--) node.field7aec[slot(node.field7aec, i)] = -1;
      const own = record(node.field184), colors = own.fieldd7d4, defaults = own.fielddfd4;
      for (let i = 0; i < 512; i++) colors[slot(colors, i)] = signed(defaults[slot(defaults, i)]);
      const fresh = record(node.field184);
      fresh.field35c0 = signed(fresh.field35c4);
      if (world?.loadAppearanceTextures === undefined) createNativeBallzTextures(actor, world).load(node, false);
      else call("loadAppearanceTextures", node, false);
      stage = 0;
      restore(inner);
      const input = overrideView(value);
      if (!byte(input.field1) && byte(input.field0)) {
        applyOverride(node, input);
        for (let i = 0; ; i++) {
          const lnz = root(node), count = (signed(lnz.fieldc) + signed(lnz.field8)) | 0;
          if (i >= count) break;
          if (!byte(node.field78e9[slot(node.field78e9, i)])) continue;
          const backing = nativeLnzClothingPointerView(node.field10dc), current = backing[slot(backing, i)];
          if (nil(current)) continue;
          if (byte(record(current).field11c) && signed(current.field120) < 0) continue;
          ownership.clearSlot(backing, i);
          const owned = record(record(node.field184).field8cc);
          if (signed(owned.field4) <= 0 || nil(owned.field0)) continue;
          const source = nativeLnzClothingPointerView(owned.field0), first = source[slot(source, 0)];
          if (!nil(first) && byte(record(first).field11c)) ownership.copySlot(nativeLnzClothingPointerView(node.field10dc), i, source, 0);
        }
      }
      stage = -1;
      restore(outer);
    } catch (error) {
      if (Number.isInteger(error?.nativeCode)) {
        if (stage === 1) restore(inner);
        if (stage >= 0) restore(outer);
      }
      throw error;
    }
  }
  //4577a0 has no C++ unwind scope: failures preserve the detached prefix.
  function capture(node, value) {
    const scope = { lnz: root(node), bound: null };
    if (!nil(scope.lnz.field3218)) scope.bound = detach(scope.lnz.field3218);
    const output = overrideView(value);
    output.field0 = 1; output.field1 = 0; output.field4 = root(node).field35c0;
    for (let i = 0; i < 512; i++) output.field8[slot(output.field8, i)] = node.field78e9[slot(node.field78e9, i)];
    for (let i = 0; i < 15; i++) output.field208[slot(output.field208, i)] = node.field7aec[slot(node.field7aec, i)];
    const colors = root(node).fieldd7d4;
    for (let i = 0; i < 512; i++) output.field244[slot(output.field244, i)] = colors[slot(colors, i)];
    restore(scope);
  }
  return { adjust, applyOverride, capture };
}
