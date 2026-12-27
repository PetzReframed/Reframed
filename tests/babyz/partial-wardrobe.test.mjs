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
  const current = {worn: ["White Diaper", "Hat", "Bow"], diaper: "White Diaper", socks: ""};
  const restore = outfit => checkBabyCopy(original, copy, spotLists, partial, undefined, undefined, outfit);
  const merged = restore(current);
  assert.deepEqual(merged.clothes, {...state, worn: ["Hat", "Jumper", "Glasses"]});
  assert.deepEqual(merged.save, care);
  assert.deepEqual(partial.dress(merged.save, merged.clothes), copy);
  assert.deepEqual(restore(merged.clothes), merged);
  assert.match(partial.restoreNotice, /body clothes.*last diaper and socks.*unavailable garments/i);
  // A second browser can leave the protected kind empty. The file cannot put its ribbon there.
  const bare = restore(partial.preview);
  assert.deepEqual(bare.clothes, {...state, worn: ["Jumper", "Glasses"]});
  assert.deepEqual(restore({...current, worn: ["Missing"]}), restored);
  assert.deepEqual(restore({...current, worn: [suit[0]]}), restored);
  // Even a known replacement hat with valid checksums cannot overwrite the protected slot.
  const replacement = full.dress(care, state);
  assert.throws(() => checkBabyCopy(original, replacement, spotLists, partial, undefined, undefined, current), /other edits/);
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
  for (const worn of [["White Diaper", "Socks"], suit]) {
    const current = {worn: [...worn, "Hat"], diaper: "White Diaper", socks: "Socks"};
    const restored = checkBabyCopy(original, copy, spotLists, partial, undefined, undefined, current);
    assert.deepEqual(restored.clothes, {...current, worn: [...worn, "Glasses"]});
    assert.deepEqual(partial.dress(restored.save, restored.clothes), copy);
  }
  const changed = copy.slice();
  changed.fill(0, names + 128, names + 256);
  assert.throws(() => checkBabyCopy(original, checksums(changed), spotLists, partial), /other edits/);
});

test("an empty module or description skips only that garment and preserves its original bytes", () => {
  const before = {worn: ["White Diaper", "Socks", "Hat"], diaper: "White Diaper", socks: "Socks"};
  const {original, read, checksums, slots, spotLists} = dressed(before);
  const changed = {worn: ["Jumper", "Glasses"], diaper: "Blue Diaper", socks: ""};
  for (const kind of [7, 8]) for (const fields of [[4], [68], [4, 68]]) {
    const save = original.slice(), at = slots + kind * 196;
    for (const field of fields) save[at + field] = 0;
    checksums(save);
    assert.equal(read(save, true), null);
    const partial = read(save);
    const worn = before.worn.filter(name => catalog[name].kind !== kind);
    assert.deepEqual(partial.preview, {...before, worn});
    assert.deepEqual(partial.dress(save, partial.preview), save);
    const copy = partial.dress(save, changed);
    assert.deepEqual(copy.slice(at, at + 196), save.slice(at, at + 196));
    assert.deepEqual(partial.read(copy), kind === 7 ? {...before, worn: ["White Diaper", "Glasses"]} : changed);
    const restored = checkBabyCopy(save, copy, spotLists, partial, undefined, undefined, before);
    assert.deepEqual(restored.clothes, kind === 7 ? {...before, worn: ["White Diaper", "Socks", "Glasses"]} :
      {...changed, worn: ["Hat", "Jumper", "Glasses"]});
    assert.deepEqual(partial.dress(restored.save, restored.clothes), copy);
    // The ignored text beyond the NUL still belongs to the original save.
    copy[at + fields[0] + 1] ^= 1;
    assert.throws(() => checkBabyCopy(save, checksums(copy), spotLists, partial), /other edits/);
  }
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
  const {original, read, checksums, slots, names} = dressed({worn: ["Ribbon", ...suit], diaper: "White Diaper", socks: ""});
  const hat = slots + 8 * 196;
  for (const change of [
    bytes => { bytes[slots] = 1; },
    bytes => { bytes[hat] = 12; },
    bytes => { bytes[hat] = 12; bytes[hat + 4] = 0; },
    bytes => { bytes[hat + 4] = 0; bytes.fill(1, hat + 68, hat + 196); },
    bytes => bytes.fill(1, hat + 4, hat + 68),
    bytes => bytes.fill(1, hat + 68, hat + 196),
    bytes => bytes.fill(1, names, names + 128),
    bytes => bytes.fill(1, names + 128, names + 256),
    bytes => { bytes[slots + 20 * 196 + 68] = 0; },
    bytes => bytes.fill(0, slots + 20 * 196, slots + 21 * 196),
  ]) {
    const damaged = original.slice();
    change(damaged);
    assert.equal(read(checksums(damaged)), null);
  }
});
