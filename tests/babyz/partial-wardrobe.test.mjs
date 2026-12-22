// A stock house can see only part of the wardrobe written by a house with additional garments.
import assert from "node:assert/strict";
import test from "node:test";
import {checkBabyCopy, editCareFields, nativeWardrobe} from "../../web/babyz/care-fields.mjs";
import {babySaveHeaderSum, readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {fullBaby} from "./kept-baby-fixture.mjs";

const suit = ["Left Bubble Hip Pants", "Bubble Pants Center", "Right Bubble Hip Pants"];
const catalog = {"White Diaper": {kind: 1, art: "White"}, "Blue Diaper": {kind: 1, art: "Blue"},
  Jumper: {kind: 3, art: "Jumper"}, Socks: {kind: 7, art: "Socks"}, Hat: {kind: 8, art: "Hat"},
  Bow: {kind: 10, art: "Bow"}, Glasses: {kind: 12, art: "Glasses"}};
suit.forEach((name, index) => { catalog[name] = {kind: 18 + index, art: "Bubble" + index}; });
const extended = {...catalog, Ribbon: {kind: 8, art: "Ribbon"}, Stripes: {kind: 7, art: "Stripes"}};

function dressed(state) {
  const source = fullBaby({role: "source", dependent: true, ancestry: true});
  const {spotLists, wardrobeAt} = savedBabyLayout(source), [slots, names] = wardrobeAt;
  const {bodyEnd} = readBabySaveParts(source);
  const read = (bytes, all = false) => nativeWardrobe(bytes, spotLists, String(wardrobeAt), all ? extended : catalog, !all);
  const original = read(source, true).dress(source, state);
  function checksums(bytes) {
    const view = new DataView(bytes.buffer);
    view.setUint16(0x31e, bytes.subarray(0x435, bodyEnd).reduce((sum, byte) => sum + byte, 0), true);
    view.setUint16(0x31c, babySaveHeaderSum(bytes), true);
    return bytes;
  }
  return {original, read, checksums, spotLists, slots, names};
}

test("an unavailable hat stays intact while clothes, remembered names and other accessories travel", () => {
  const {original, read, checksums, spotLists, slots, names} = dressed({
    worn: ["White Diaper", "Ribbon", "Bow"], diaper: "White Diaper", socks: ""});
  original[slots + 9 * 196 - 1] = 73; // A byte beyond the unknown description's terminator.
  original[names + 127] = 56;
  checksums(original);
  const partial = read(original), full = read(original, true);
  assert.deepEqual(partial.preview.worn, ["White Diaper", "Bow"]);
  assert.match(partial.notice, /unavailable accessories/i);
  const care = editCareFields(original, {fullness: 82}, spotLists);
  const state = {worn: ["Jumper", "Hat", "Glasses"], diaper: "Blue Diaper", socks: "Socks"};
  const copy = partial.dress(care, state);
  assert.deepEqual(full.read(copy), {...state, worn: ["Jumper", "Ribbon", "Glasses"]});
  assert.deepEqual(copy.slice(slots + 8 * 196, slots + 9 * 196), original.slice(slots + 8 * 196, slots + 9 * 196));
  assert.equal(copy[names + 127], 56);
  assert.deepEqual(copy.slice(names + 256), original.slice(names + 256));
  const restored = checkBabyCopy(original, copy, spotLists, partial);
  assert.equal(restored.clothes, undefined);
  assert.deepEqual(restored.save, care);
  // Even a known replacement hat with valid checksums cannot overwrite the protected slot.
  const replacement = full.dress(care, state);
  assert.throws(() => checkBabyCopy(original, replacement, spotLists, partial), /other edits/);
  const altered = copy.slice();
  altered[slots + 9 * 196 - 1] ^= 1;
  assert.throws(() => checkBabyCopy(original, checksums(altered), spotLists, partial), /other edits/);
});

test("unavailable socks under a jumper protect the linked clothes, bath suit and remembered names", () => {
  const before = {worn: ["Jumper", "Hat"], diaper: "Blue Diaper", socks: "Stripes"};
  const {original, read, checksums, slots, names, spotLists} = dressed(before);
  const partial = read(original);
  assert.deepEqual(partial.preview, {...before, socks: ""});
  const copy = partial.dress(original, {worn: [...suit, "Glasses"], diaper: "White Diaper", socks: ""});
  assert.deepEqual(read(copy, true).read(copy), {...before, worn: ["Jumper", "Glasses"]});
  assert.deepEqual(copy.slice(slots, slots + 8 * 196), original.slice(slots, slots + 8 * 196));
  assert.deepEqual(copy.slice(slots + 18 * 196), original.slice(slots + 18 * 196));
  const changed = copy.slice();
  changed.fill(0, names + 128, names + 256);
  assert.throws(() => checkBabyCopy(original, checksums(changed), spotLists, partial), /other edits/);
});

test("a missing accessory still permits the complete suit to come off on arrival", () => {
  const {original, read} = dressed({worn: ["Ribbon", ...suit], diaper: "White Diaper", socks: ""});
  const partial = read(original);
  assert.deepEqual(partial.preview.worn, ["White Diaper"]);
  const copy = partial.dress(original, partial.preview);
  assert.deepEqual(read(copy, true).read(copy).worn, ["White Diaper", "Ribbon"]);
  assert.equal(partial.dress(original, {...partial.preview, worn: [suit[0]]}), null);
});

test("a reserved slot, malformed garment or incomplete bubble suit prevents a partial transfer", () => {
  const {original, read, checksums, slots} = dressed({worn: ["Ribbon", ...suit], diaper: "White Diaper", socks: ""});
  const hat = slots + 8 * 196;
  for (const change of [
    bytes => { bytes[slots] = 1; },
    bytes => { bytes[hat] = 12; },
    bytes => bytes.fill(1, hat + 4, hat + 68),
    bytes => bytes.fill(1, hat + 68, hat + 196),
    bytes => bytes.fill(0, slots + 20 * 196, slots + 21 * 196),
  ]) {
    const damaged = original.slice();
    change(damaged);
    assert.equal(read(checksums(damaged)), null);
  }
});
