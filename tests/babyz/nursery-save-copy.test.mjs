import assert from "node:assert/strict";
import test from "node:test";
import {babySaveHeaderSum, bindSaveCopy, readBabySave, renameBabySave, savedBabyAppearance} from "../../web/babyz/save-copy.mjs";
import {savedBabyLayout, savedBabyRelations} from "../../web/babyz/save-layout.mjs";
import {nativeWordMemory, readSavedCare} from "../../web/babyz/care-fields.mjs";
import {authoredBaby, BABY_NAMES, CARE_OFFSETS, fullBaby} from "./kept-baby-fixture.mjs";

function authoredSave(portraitCount = 2) {
  const name = BABY_NAMES.source, renamed = name.slice(0, 2) + "ë Œ";
  const header = Buffer.alloc(0x435, 0xa7);
  header.write(name + "\0", 2, "latin1");
  header.writeUInt32LE(0x0acb0002, 0x318);
  header.writeUInt16LE(0, 0x31c);
  const body = Buffer.from(`pfmagic1\0${name}\0unknown pfmagic2\0 field`, "latin1");
  header.writeUInt16LE(body.reduce((a, b) => a + b, 0) & 0xffff, 0x31e);
  header.writeUInt16LE(header.reduce((a, b) => a + b, 0) & 0xffff, 0x31c);
  const portrait = Buffer.from([3, 0, 0, 0, 99, 98, 97]);
  const original = Buffer.concat([header, body, Buffer.from("pfmagic2\0"), ...Array(portraitCount).fill(portrait)]);
  return {original, name, renamed, filename: name + ".baby"};
}

test("saved adoption forms follow baby.dat order regardless of the child script", () => {
  const forms = ["AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX",
    "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX"];
  // For seed 1 with no outfit and fatness 50, each successive style advances the check by one.
  for (const [i, form] of forms.entries()) {
    const code = "1-" + "bcdefghijkmnopqr"[i] + "baa-aaa" + "rstuvwxyzABCDEFG"[i] + "-gbd";
    const source = authoredBaby({code, loadType: i % 3 + 1});
    const before = source.slice();
    assert.equal(savedBabyAppearance(source), form);
    assert.deepEqual(source, before);
  }
  assert.equal(savedBabyAppearance(authoredBaby({code: "20-rcba-aaaP-eie"})), "WGX");
  assert.equal(savedBabyAppearance(authoredBaby({code: "9-jdbc-daem-dgd"})), "BRB");
});

test("appearance lookup bounds the code field and rejects invalid codes or a damaged save", () => {
  for (const code of [undefined, "", "1", "1-bbaa-aaar-gb", "1-bbaa-aaar-gbd!", "1-bbaa-aaar-gbl",
    "1-bbaa-aaar-gbb", "1-bbaa-aaas-gbd", "1-sbaa-aaaJ-gbd", "1-beaa-aaau-gbd"]) {
    assert.equal(savedBabyAppearance(authoredBaby({code})), null);
  }
  const source = authoredBaby({code: "1-bbaa-aaar-gbd".padEnd(255)});
  assert.equal(savedBabyAppearance(source), "AB");
  source[0x42f] = 32;
  source[0x430] = 0;
  new DataView(source.buffer).setUint16(0x31c, babySaveHeaderSum(source), true);
  assert.equal(savedBabyAppearance(source), null);
  const damaged = authoredBaby({code: "1-bbaa-aaar-gbd"});
  damaged[0x445] ^= 1;
  assert.throws(() => savedBabyAppearance(damaged), /body checksum/);
});

test("the complete record walk locates only the first baby's care, speech, wardrobe and feeding trait", () => {
  const source = Buffer.from(fullBaby());
  const records = source.indexOf("[Texture List]") + 2 * 20 + 4;
  const wordsAt = records + 21 * 196 + 14; // One tagged four-byte item after the slots.
  const spotLists = wordsAt + 24 + 16 + 9;
  const names = source.indexOf("pfmagic1\0", spotLists) - 256;
  const attitudes = {goals: [{value: 32, range: 8, mask: false, drift: -4, rate: 2},
    ...Array(9).fill({value: 0, range: 0, mask: false, drift: 0, rate: 0})], sprites: [], associations: new Map()};
  const expected = {wordsAt, spotLists, wardrobeAt: [records, names], traitZero: [32, -4, 2], attitudes,
    initialFatness: 50, dislikedFoods: [112]};
  for (const dependent of [false, true]) {
    for (const ancestry of [false, true]) {
      const bytes = fullBaby({dependent, ancestry, code: "9-jdbc-daem-dgd"});
      const save = Buffer.concat([Buffer.alloc(7), bytes]).subarray(7);
      assert.deepEqual(savedBabyLayout(save), expected);
      assert.deepEqual(nativeWordMemory(save, wordsAt, spotLists).read(save), [[4, [7, 2], 3]]);
      const care = readSavedCare(save, spotLists);
      assert.deepEqual(care.development, {stages: [0, 1, 6, 4], minutes: 6, days: 2});
      assert.deepEqual(care.illness, {sick: false, spots: "0".repeat(17)});
      assert.equal(care.favoriteFood, 111);
      assert.deepEqual(save, Buffer.from(bytes));
    }
  }
  const different = savedBabyLayout(fullBaby({matchingCaches: false}));
  // An extra CR in the second cache shifts the slots and remembered names by one.
  assert.deepEqual(different, {...expected, wardrobeAt: [records + 1, names + 1], wordsAt: wordsAt + 1, spotLists: spotLists + 1});
  const unknown = fullBaby({matchingCaches: false, editBody(body) {
    body[Buffer.from(body).indexOf("[Texture List]", records - 24 - 0x435)] = 0x21;
    return body;
  }});
  assert.equal(savedBabyLayout(unknown).wardrobeAt, undefined);
});

test("out-of-range preferences leave the house defaults and current favorite intact", () => {
  for (const initialFatness of [-1, 101]) {
    const save = fullBaby({initialFatness, favoriteToys: [-1, 108], favoriteFoods: [0, 107, 117],
      dislikedToys: [87, 116], dislikedFoods: [0, -1, 117]});
    const layout = savedBabyLayout(save);
    for (const key of ["initialFatness", "favoriteToys", "favoriteFoods", "dislikedFoods", "dislikedToys"]) {
      assert.equal(layout[key], undefined);
    }
    assert.equal(readSavedCare(save, layout.spotLists).favoriteFood, 111);
  }
});

test("a complete save supplies the unsigned variation seed after the saved time", () => {
  for (const savedSeed of [1, 20, 0xffffffff]) {
    const bytes = fullBaby({savedSeed, saved: 42, dependent: true, matchingCaches: false});
    const copy = Buffer.concat([Buffer.alloc(5), bytes]).subarray(5);
    assert.equal(copy.readUInt32LE(0x484), savedSeed);
    assert.equal(savedBabyLayout(copy).variationSeed, savedSeed);
  }
  assert.equal(savedBabyLayout(fullBaby({savedSeed: 0})).variationSeed, undefined);
  assert.equal(savedBabyLayout(authoredBaby({savedSeed: 20})), null);
});

test("imported playmates match by all sixteen identifier bytes in file order", () => {
  const uuid = Buffer.from("00112233445566778899aabbccddeeff", "hex");
  const partner = Buffer.from("0102030405060708090a0b0c0d0e0f10", "hex");
  const record = {uuid: partner, value: 100, lastInteraction: 0x12345678};
  const other = fullBaby({role: "other", uuid: partner, relations: []});
  const peer = savedBabyRelations(other, savedBabyLayout(other));
  assert.equal(peer.uuid, partner.toString("hex"));
  for (const dependent of [false, true]) {
    const source = fullBaby({uuid, relations: [record], dependent, ancestry: true, matchingCaches: false});
    const save = Buffer.concat([Buffer.alloc(7), source]).subarray(7);
    const layout = savedBabyLayout(save);
    const native = savedBabyRelations(save, layout);
    assert.equal(native.uuid, uuid.toString("hex"));
    assert.deepEqual(native.lookup(peer.uuid), {value: 100, lastInteraction: 0x12345678});
    assert.equal(peer.lookup(native.uuid), undefined);
    assert.equal(native.lookup("0403020106050807090a0b0c0d0e0f10"), undefined);
    assert.equal(savedBabyRelations(source, layout), null);
    assert.equal(savedBabyRelations(save, {...layout}), null);
    assert.deepEqual(save, Buffer.from(source));
  }
  // A matching entry in the dependent's list cannot identify a partner for the first baby.
  const bytes = fullBaby({uuid, relations: [record], dependent: true, editBody(body) {
    const first = Buffer.from(body).indexOf(partner);
    assert.ok(first >= 0 && first < Buffer.from(body).lastIndexOf(partner));
    body[first + 15] ^= 1;
    return body;
  }});
  assert.equal(savedBabyRelations(bytes, savedBabyLayout(bytes)).lookup(peer.uuid), undefined);
});

test("the last throw toward a recognized partner is separate from the last meeting", () => {
  const uuid = Buffer.alloc(16, 9), peer = Buffer.alloc(16, 7), other = Buffer.alloc(16, 8);
  const meeting = {value: 0, lastInteraction: 923};
  for (const lastThrow of [0, 0x23456789, -1]) {
    const bytes = fullBaby({uuid, relations: [{uuid: peer, ...meeting}], dependent: true,
      throws: [{uuid: peer, lastThrow: 123}, {uuid: peer, lastThrow}, {uuid: other, lastThrow: 456}]});
    const saved = savedBabyRelations(bytes, savedBabyLayout(bytes));
    assert.deepEqual(saved.lookup(peer.toString("hex")), lastThrow < 0 ? meeting : {...meeting, lastThrow});
    assert.equal(saved.lookup(other.toString("hex")), undefined);
  }
});

test("only a complete layout and a unique valid partner can supply a saved relationship", () => {
  const uuid = Buffer.alloc(16, 1), other = Buffer.alloc(16, 2), nil = Buffer.alloc(16);
  const record = {uuid: other, value: 0, lastInteraction: 0};
  const read = bytes => savedBabyRelations(bytes, savedBabyLayout(bytes));
  assert.equal(read(authoredBaby({uuid})), null);
  assert.equal(read(fullBaby({uuid: nil})), null);
  const complete = read(fullBaby({uuid, relations: [{...record, uuid}, {...record, uuid: nil}, record]}));
  assert.deepEqual(complete.lookup(other.toString("hex")), {value: 0, lastInteraction: 0});
  for (const key of [uuid.toString("hex"), nil.toString("hex"), "1", "xx".repeat(16), undefined]) {
    assert.equal(complete.lookup(key), undefined);
  }
  for (const relations of [[{...record, value: -1}], [{...record, value: 101}], [{...record, lastInteraction: -1}],
                           [record, {...record, value: 100}], [record, record]]) {
    assert.equal(read(fullBaby({uuid, relations})).lookup(other.toString("hex")), undefined);
  }
  const broken = fullBaby({uuid, relations: [record], editBody(body) {
    const index = Buffer.from(body).indexOf(other);
    assert.ok(index >= 4);
    body.fill(0xff, index - 4, index);
    return body;
  }});
  assert.equal(read(broken), null);
});

test("the first goal accepts only bounded values and ignores decay when the trait is fixed", () => {
  for (const [trait, expected] of [
    [[29, 0, 0, 0], [29, 0, 0]], [[25, 1, 7, 60], [25, 7, 0]], [[100, 0, -100, 71582788], [100, -100, 71582788]],
    [[101, 0, 0, 60]], [[25, 2, 0, 60]], [[20, 0, 1, 0]], [[20, 0, 101, 1]], [[20, 0, -4, 71582789]],
  ]) {
    assert.deepEqual(savedBabyLayout(fullBaby({trait})).traitZero, expected);
  }
});

test("a checked file with unknown, truncated or excessive records grants no editable offsets", () => {
  const firstCount = CARE_OFFSETS.brains + 36 + 10 - 0x435;
  const tailBytes = 13 + 3 * 4 + 3 * 24;
  const broken = [
    authoredBaby(), fullBaby({portraits: 2}), fullBaby({dependent: true, portraits: 1}),
    fullBaby({editBody: body => body.subarray(0, -1)}),
    fullBaby({editBody: body => Uint8Array.from([...body, 0])}),
    fullBaby({editBody: body => body.fill(0xff, firstCount, firstCount + 4)}),
    fullBaby({editBody: body => body.fill(0, firstCount, firstCount + 1)}),
    fullBaby({editBody: body => body.fill(2, -tailBytes - 1, -tailBytes)}),
    fullBaby({dependent: true, editBody: body => body.fill(1, -2 * tailBytes - 1, -2 * tailBytes)}),
    fullBaby({editBody: body => {
      body[Buffer.from(body).indexOf("pfmagic3\0")] ^= 1;
      return body;
    }}),
    fullBaby({editBody: body => {
      const at = Buffer.from(body).indexOf("[Texture List]");
      return body.fill(1, at);
    }}),
  ];
  for (const bytes of broken) {
    assert.equal(readBabySave(bytes), BABY_NAMES.kept);
    assert.equal(savedBabyLayout(bytes), null);
  }
  const damaged = fullBaby();
  damaged[0x445] ^= 1;
  assert.throws(() => savedBabyLayout(damaged), /body checksum/);
});

test("shortening a name clears its old letters but keeps the bytes after the old terminator", () => {
  const {original, name} = authoredSave();
  const short = name.slice(0, 1), end = 2 + name.length;
  const shortened = renameBabySave(original, short);
  assert.equal(readBabySave(shortened), short);
  assert.ok(shortened.subarray(2 + short.length, end + 1).every(byte => byte === 0));
  assert.deepEqual(shortened.subarray(end + 1, 0x31c), new Uint8Array(original.subarray(end + 1, 0x31c)));

  // Earlier versions wrote just the new terminator and left the last letters in place.
  const legacy = new Uint8Array(original);
  legacy[2 + short.length] = 0;
  new DataView(legacy.buffer).setUint16(0x31c, babySaveHeaderSum(legacy), true);
  assert.deepEqual(renameBabySave(original, short, {restoring: legacy}), legacy);
  legacy[end + 1] ^= 1;
  assert.deepEqual(renameBabySave(original, short, {restoring: legacy}), shortened);
});

test("exports a renamed native copy and preserves opaque fields and portraits", () => {
  for (const count of [1, 2]) {
    const {original, name, renamed} = authoredSave(count);
    const copy = renameBabySave(original, renamed);
    assert.equal(readBabySave(copy), renamed);
    assert.equal(readBabySave(original), name);
    assert.equal(copy[6], 0x8c);
    assert.deepEqual(Buffer.from(copy.subarray(8, 0x31c)), original.subarray(8, 0x31c));
    assert.deepEqual(Buffer.from(copy.subarray(0x31e)), original.subarray(0x31e));
    assert.equal(readBabySave(renameBabySave(original, name[0].repeat(255))).length, 255);
    for (const invalid of ["", name + "\0", name[0].repeat(256), name + "猫"]) {
      assert.throws(() => renameBabySave(original, invalid));
    }
    for (const offset of [0x431, 0x445, original.length - 7]) {
      const damaged = Buffer.from(original);
      damaged[offset] ^= 1;
      assert.throws(() => renameBabySave(damaged, renamed));
    }
  }
});

test("Nursery file selection enables download only for the latest valid local save", async () => {
  const events = {};
  const file = {files: [], addEventListener: (type, callback) => { events[type] = callback; }};
  const babyName = {}, save = {}, output = {};
  const form = {elements: {file, babyName, save}, querySelector: () => output,
    addEventListener: (type, callback) => { events[type] = callback; }};
  const downloads = [];
  bindSaveCopy({getElementById: () => form}, (_, bytes, filename) => downloads.push([readBabySave(bytes), filename]));
  let finish;
  file.files = [{arrayBuffer: () => new Promise(resolve => { finish = resolve; })}];
  const pending = events.change();
  const {original, name, renamed, filename} = authoredSave();
  file.files = [{name: filename, arrayBuffer: async () => original}];
  await events.change();
  finish(new Uint8Array());
  await pending;
  assert.equal(babyName.value, name);
  assert.equal(save.disabled, false);
  babyName.value = renamed;
  events.submit({preventDefault() {}});
  assert.deepEqual(downloads, [[renamed, renamed + ".baby"]]);
  assert.doesNotMatch(output.textContent, /backup/i);
  const long = renamed.repeat(3);
  babyName.value = long;
  events.submit({preventDefault() {}});
  assert.deepEqual(downloads.pop(), [long, "Babyz-" + long + ".baby"]);
  assert.match(output.textContent, /original game uses the filename/);
  babyName.value = renamed + "/" + name;
  events.submit({preventDefault() {}});
  assert.deepEqual(downloads.pop(), [babyName.value, "Babyz-" + renamed + "_" + name + ".baby"]);
  assert.match(output.textContent, /backup/i);
  file.files = [{arrayBuffer: async () => new Uint8Array()}];
  await events.change();
  assert.equal(save.disabled, true);
  assert.match(output.textContent, /Invalid Babyz/);
  events.submit({preventDefault() {}});
  assert.equal(downloads.length, 1);
});
