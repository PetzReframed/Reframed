import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { setupAuthoredSave } from "../../tests/petz/native-authored-save-fixture.mjs";
import { playsceneWave } from "../../tests/petz/playscene-fixture.mjs";
import { visitor } from "../../tests/petz/rehoming-install-fixture.mjs";
import { ADOPTION_NAMES } from "../../tests/petz/test-pets.js";
import { createBrowserPetSounds, readBrowserPetSoundFolder } from "../../web/petz/browser-pet-sounds.js";
import { nativeGenomeValueAt } from "../../web/petz/native-genome-startup.js";
import { inspectPetBehavior, sealPetCopy } from "../../web/petz/pet-save.js";
import { createAssetTools } from "../src/editor-assets.js";
import { createPetTools, savedPetFilename } from "../src/editor-pets.js";
import { createSoundTools } from "../src/editor-sounds.js";
import { createTraitTools } from "../src/editor-traits.js";

function fixture() {
  const drafts = new Map(), bytes = visitor();
  const stage = asset => {
    const assetId = "draft-" + (drafts.size + 1);
    drafts.set(assetId, asset);
    return { assetId };
  };
  const { assetId } = stage({ kind: "pet", name: savedPetFilename(bytes), bytes });
  const context = { get: id => drafts.get(id), stage, palette: async () => new Uint8Array(1024) };
  const { call } = createTraitTools(context);
  const voice = (species, name) => createSoundTools(context).call("create_sound_pack", {
    name, species, clips: [{ name: "call.wav", wavBase64: Buffer.from(playsceneWave()).toString("base64") }],
  });
  return { assetId, drafts, context, call, voice };
}

test("proportion edits preserve the other stage and numeric personality bases load through the native reader", async () => {
  const { assetId, drafts, call } = fixture();
  const original = drafts.get(assetId).bytes.slice(), before = inspectPetBehavior(original);
  const change = { head: 125, ears: 105, feet: 80, frontLegs: -5, hindLegs: 15, bodyScale: 95, ballScale: 130 };
  const made = await call("pet_set_traits", { assetId, adult: change, personality: { Playfulness: 92 } });
  const info = await call("pet_traits", made);
  assert.deepEqual(info.adult, change);
  assert.equal(info.personality.Playfulness.base, 92);
  const next = drafts.get(made.assetId).bytes, after = inspectPetBehavior(next);
  assert.equal(after.appearance.juvenile.text, before.appearance.juvenile.text);
  assert.equal(after.extensionHex, before.extensionHex);
  assert.deepEqual(after.biorhythms, before.biorhythms);
  assert.deepEqual(drafts.get(assetId).bytes, original);
  const saved = setupAuthoredSave(next);
  try {
    assert.equal(saved.read(false), true);
    const values = saved.heap.readPointer(saved.info.field5bb84, 4);
    const index = before.behavior.traits.find(row => row.name === "Playfulness").index;
    assert.equal(nativeGenomeValueAt(values, 32, index).field4, 92);
  } finally { saved.retire(); }
});

test("a voice resolves at both ages, and the palette and voice links survive a rename", async () => {
  const { assetId, context, call, voice } = fixture();
  const { assetId: soundId } = await voice("cat", "Chorus");
  const { assetId: paletteId } = await createAssetTools(context).call("create_palette", {
    name: "Lagoon", changes: [{ index: 7, color: "#123456" }],
  });
  const first = await call("pet_set_traits", { assetId, juvenile: { head: 120 }, soundId, paletteId });
  const next = await createPetTools(context).call("pet_edit", { ...first, name: ADOPTION_NAMES.adopted });
  const info = await call("pet_traits", next);
  assert.equal(info.juvenile.head, 120);
  assert.equal(info.adult.head, 100);
  assert.equal(info.palette, "Lagoon");
  assert.equal(info.paletteId, paletteId);
  assert.equal(info.soundId, soundId);
  assert.equal(info.sounds.adult, "\\Resource\\Catz\\Chorus\\Chorussnd.txt");
  assert.equal(info.sounds.juvenile, info.sounds.adult);
  const clips = readBrowserPetSoundFolder(context.get(soundId).bytes);
  clips[0].sha256 = createHash("sha256").update(clips[0].bytes).digest("hex");
  const sounds = createBrowserPetSounds({ folders: [{ id: context.get(soundId).name, clips }] });
  assert.deepEqual(sounds.list(info.sounds.adult), clips.list.bytes);
  const replacement = await voice("cat", "Calls");
  const last = await call("pet_set_traits", { ...next, soundId: replacement.assetId });
  const revised = await call("pet_traits", last);
  assert.equal(revised.soundId, replacement.assetId);
  assert.equal(revised.paletteId, paletteId);
  assert.equal(revised.sounds.adult, "\\Resource\\Catz\\Calls\\Callssnd.txt");
});

test("invalid proportions, categorical changes and wrong voice roots do not stage a pet", async () => {
  const { assetId, drafts, call, voice } = fixture();
  const { assetId: soundId } = await voice("dog", "Calls");
  const bytes = drafts.get(assetId).bytes, pet = inspectPetBehavior(bytes);
  const row = pet.behavior.traits.find(item => item.name === "Liveliness");
  bytes[row.offset + 8] = 1;
  sealPetCopy(bytes, pet.payloadOffset + pet.payloadBytes);
  assert.equal((await call("pet_traits", { assetId })).personality.Liveliness.categorical, true);
  const original = bytes.slice();
  for (const bad of [{ adult: {} }, { juvenile: { frontLegs: -51 } }, { adult: { ears: 201 } },
    { personality: { Liveliness: 45 } }, { personality: { Kindness: -1 } }, { personality: { Unknown: 15 } },
    { soundId }, { paletteId: soundId }, { adult: { head: 125 }, soundId }]) {
    await assert.rejects(call("pet_set_traits", { assetId, ...bad }));
  }
  assert.deepEqual(drafts.get(assetId).bytes, original);
  assert.equal(drafts.size, 2);
});
