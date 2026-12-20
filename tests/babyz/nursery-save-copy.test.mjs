import assert from "node:assert/strict";
import test from "node:test";
import {bindSaveCopy, readBabySave, renameBabySave} from "../../web/babyz/save-copy.mjs";
import {BABY_NAMES} from "./kept-baby-fixture.mjs";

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
  assert.deepEqual(downloads, [[renamed, filename]]);
  file.files = [{arrayBuffer: async () => new Uint8Array()}];
  await events.change();
  assert.equal(save.disabled, true);
  assert.match(output.textContent, /Invalid Babyz/);
  events.submit({preventDefault() {}});
  assert.equal(downloads.length, 1);
});
