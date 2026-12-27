import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import test from "node:test";

import {writeGameDib} from "../../web/babyz/game-dib.mjs";
import {frameBabySave, hasDependentPortrait, hasStockPortraits, readBabySaveParts, savedBabyCode, savedPortraitDibs}
  from "../../web/babyz/save-copy.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {BABY_NAMES, fullBaby} from "./kept-baby-fixture.mjs";

function parts() {
  const save = fullBaby();
  const body = save.subarray(0x435, readBabySaveParts(save).bodyEnd);
  const portrait = new Uint8Array(1064 + 200 * 150);
  writeGameDib(portrait, 200, 150, new Uint8Array(200 * 150 * 4), new Uint8Array(1024));
  const baby = {name: BABY_NAMES.source, appearance: "AB", seed: 1, initialFatness: 25, loadType: 1};
  return {baby, id: randomBytes(32).toString("hex"), body, portrait, sessionId: 3000};
}

test("a generated solo transfer has the Baby personality, a stable UUID and one framed game portrait", () => {
  const input = parts(), bytes = frameBabySave(input);
  const view = new DataView(bytes.buffer);
  const {name, loadType, bodyEnd} = readBabySaveParts(bytes);
  assert.equal(name, input.baby.name);
  assert.equal(loadType, 1);
  assert.equal(view.getUint16(0, true), 3000);
  assert.equal(Buffer.from(bytes.subarray(0x102, 0x107)).toString("ascii"), "Baby\0");
  assert.ok(bytes.subarray(0x107, 0x308).every(n => !n));
  assert.deepEqual([0x308, 0x30c, 0x310, 0x314].map(at => view.getInt32(at, true)), [-1, -1, 5, 0]);
  assert.equal(bytes[0x327] >> 4, 4);
  assert.equal(bytes[0x328] >> 6, 2);
  assert.equal(bytes[0x430], 1);
  const changed = bytes.slice();
  changed[0x430] = 0;
  assert.throws(() => readBabySaveParts(changed), /header/);
  assert.deepEqual(bytes.slice(0x435, bodyEnd), new Uint8Array(input.body));
  assert.equal(hasDependentPortrait(bytes, bodyEnd), false);
  assert.equal(hasStockPortraits(bytes), true);
  assert.deepEqual(bytes.subarray(bodyEnd + 13), input.portrait);
  assert.ok(savedBabyLayout(bytes));
  const uuid = save => save.slice(0x320, 0x330);
  input.baby.name += " €";
  input.sessionId++;
  const renamed = frameBabySave(input);
  assert.equal(readBabySaveParts(renamed).name, input.baby.name);
  assert.deepEqual(uuid(renamed), uuid(bytes));
  assert.notDeepEqual(uuid(frameBabySave(parts())), uuid(bytes));
});

function withPortraits(...portraits) {
  const save = fullBaby({dependent: portraits.length === 2});
  const prefix = save.subarray(0, readBabySaveParts(save).bodyEnd + 9);
  return Buffer.concat([prefix, ...portraits.flatMap(picture => {
    const size = Buffer.alloc(4);
    size.writeUInt32LE(picture.length);
    return [size, picture];
  })]);
}

test("a correct length cannot stand in for a complete stock headshot on export", () => {
  const input = parts();
  // Fields in the BITMAPINFOHEADER, including both halves of the planes and bit count pair.
  for (const [offset, value] of [[0, 12], [4, 0], [4, 0x7fffffff], [8, -150], [12, 8 << 16], [14, 4],
    [16, 1], [20, 30001], [32, 8], [36, 257]]) {
    const portrait = input.portrait.slice();
    new DataView(portrait.buffer).setInt32(offset, value, true);
    assert.throws(() => frameBabySave({...input, portrait}), /portrait/);
    assert.equal(hasStockPortraits(withPortraits(portrait)), false);
  }
});

test("imported game pictures can have row or allocation padding and optional DIB fields", () => {
  const input = parts(), portrait = new Uint8Array(1064 + 200 * 150 + 8);
  portrait.set(input.portrait);
  const view = new DataView(portrait.buffer);
  view.setUint32(20, 0, true);
  view.setUint32(32, 256, true);
  assert.ok(hasStockPortraits(withPortraits(portrait)));
  assert.throws(() => frameBabySave({...input, portrait}), /portrait/);
  assert.throws(() => frameBabySave({...input, portrait: portrait.subarray(0, -8)}), /portrait/);
  // A different width with the same row stride fits the imported DIB, but a new headshot must be 200 wide.
  const narrow = input.portrait.slice();
  new DataView(narrow.buffer).setInt32(4, 199, true);
  assert.ok(hasStockPortraits(withPortraits(narrow)));
  assert.equal(hasStockPortraits(withPortraits(narrow.subarray(0, -1))), false);
  assert.throws(() => frameBabySave({...input, portrait: narrow}), /portrait/);
});

test("both imported portraits are checked even though their bytes lie outside both checksums", () => {
  const {portrait} = parts(), bytes = withPortraits(portrait, portrait);
  const partsBefore = readBabySaveParts(bytes);
  assert.ok(hasDependentPortrait(bytes, partsBefore.bodyEnd));
  assert.ok(hasStockPortraits(bytes));
  bytes[bytes.length - portrait.length + 14] = 0;
  assert.deepEqual(readBabySaveParts(bytes), partsBefore);
  assert.ok(savedBabyLayout(bytes));
  assert.equal(hasStockPortraits(bytes), false);
  assert.equal(hasStockPortraits(fullBaby()), false);
});

test("saved portrait extraction keeps each complete row and excludes the next record and allocation padding", () => {
  const {portrait} = parts();
  new DataView(portrait.buffer).setInt32(4, 199, true);
  portrait[portrait.length - 1] = 37;
  const padded = new Uint8Array(portrait.length + 8);
  padded.set(portrait);
  padded.fill(99, portrait.length);
  const save = withPortraits(padded, portrait), before = Buffer.from(save);
  const images = savedPortraitDibs(save);
  assert.deepEqual(images.map(image => new Uint8Array(image)), [portrait, portrait]);
  assert.deepEqual(save, before);
  const bad = portrait.subarray(0, -1);
  assert.deepEqual(savedPortraitDibs(withPortraits(bad, padded)).map(dib => dib?.length), [undefined, portrait.length]);
  assert.deepEqual(savedPortraitDibs(withPortraits(bad)), [null]);
  save[0x435] ^= 1;
  assert.throws(() => savedPortraitDibs(save), /body/);
});

test("each appearance round-trips through a solo code with empty outfit slots and the starting weight", () => {
  const input = parts();
  for (const appearance of ["AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX",
    "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX"]) {
    for (const [seed, initialFatness, loadType] of [[1, 0, 1], [254, 25, 2], [2147483647, 100, 3]]) {
      Object.assign(input.baby, {appearance, seed, initialFatness, loadType});
      const bytes = frameBabySave(input);
      assert.deepEqual(savedBabyCode(bytes), {appearance, seed, outfit: [], fatness: initialFatness, twins: false});
      assert.equal(readBabySaveParts(bytes).loadType, loadType);
    }
  }
});

test("incomplete identities and names the game cannot represent never result in an altered baby", () => {
  const input = parts();
  input.baby.name = input.baby.name.padEnd(12, "é");
  input.sessionId = 3999;
  assert.equal(readBabySaveParts(frameBabySave(input)).name, input.baby.name);
  for (const name of [input.baby.name + "é", "../", "a\\b", "a:", "?", "CON", "nul.txt", "Lpt1", "COM¹", "x.", "x "]) {
    assert.throws(() => frameBabySave({...input, baby: {...input.baby, name}}), /Rename/);
  }
  for (const change of [{name: "🐣"}, {name: ""}, {name: "a".repeat(256)}, {name: "x\0y"},
    {appearance: "CU"}, {seed: 0}, {seed: 0x80000000}, {loadType: 4}, {initialFatness: 101}]) {
    assert.throws(() => frameBabySave({...input, baby: {...input.baby, ...change}}));
  }
  for (const change of [{id: "123"}, {sessionId: 2999}, {sessionId: 4000}, {portrait: new Uint8Array()}]) {
    assert.throws(() => frameBabySave({...input, ...change}));
  }
});
