import assert from "node:assert/strict";
import test from "node:test";
import {bindSaveCopy, readBabySave, renameBabySave} from "../../web/babyz/save-copy.mjs";

function authoredSave(portraitCount = 2) {
  const header = Buffer.alloc(0x435, 0xa7);
  header.write("Baby\0", 2, "latin1");
  header.writeUInt32LE(0x0acb0002, 0x318);
  header.writeUInt16LE(0, 0x31c);
  const body = Buffer.from("pfmagic1\0Baby\0unknown pfmagic2\0 field", "latin1");
  header.writeUInt16LE(body.reduce((a, b) => a + b, 0) & 0xffff, 0x31e);
  header.writeUInt16LE(header.reduce((a, b) => a + b, 0) & 0xffff, 0x31c);
  const portrait = Buffer.from([3, 0, 0, 0, 99, 98, 97]);
  return Buffer.concat([header, body, Buffer.from("pfmagic2\0"), ...Array(portraitCount).fill(portrait)]);
}

test("exports a renamed native copy and preserves opaque fields and portraits", () => {
  for (const count of [1, 2]) {
    const original = authoredSave(count);
    const copy = renameBabySave(original, "Zoë Œ");
    assert.equal(readBabySave(copy), "Zoë Œ");
    assert.equal(readBabySave(original), "Baby");
    assert.equal(copy[6], 0x8c);
    assert.deepEqual(Buffer.from(copy.subarray(8, 0x31c)), original.subarray(8, 0x31c));
    assert.deepEqual(Buffer.from(copy.subarray(0x31e)), original.subarray(0x31e));
    assert.equal(readBabySave(renameBabySave(original, "a".repeat(255))).length, 255);
    for (const name of ["", "A\0B", "a".repeat(256), "猫"]) assert.throws(() => renameBabySave(original, name));
    for (const offset of [0x431, 0x445, original.length - 7]) {
      const damaged = Buffer.from(original);
      damaged[offset] ^= 1;
      assert.throws(() => renameBabySave(damaged, "New"));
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
  file.files = [{name: "sample.baby", arrayBuffer: async () => authoredSave()}];
  await events.change();
  finish(new Uint8Array());
  await pending;
  assert.equal(babyName.value, "Baby");
  assert.equal(save.disabled, false);
  babyName.value = "Renée";
  events.submit({preventDefault() {}});
  assert.deepEqual(downloads, [["Renée", "sample.baby"]]);
  file.files = [{arrayBuffer: async () => new Uint8Array()}];
  await events.change();
  assert.equal(save.disabled, true);
  assert.match(output.textContent, /Invalid Babyz/);
  events.submit({preventDefault() {}});
  assert.equal(downloads.length, 1);
});
