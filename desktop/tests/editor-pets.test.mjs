import assert from "node:assert/strict";
import test from "node:test";
import { createAssetTools } from "../src/editor-assets.js";
import { createPetTools } from "../src/editor-pets.js";
import { authoredCurrentSave, setupAuthoredSave } from "../../tests/petz/native-authored-save-fixture.mjs";
import { ADOPTION_NAMES, TEST_PETS } from "../../tests/petz/test-pets.js";
import { inspectPetAppearance, replacePetLnz } from "../../web/petz/pet-save.js";
import { readLocalSavedPet } from "../../web/petz/browser-rehoming-pet-file.js";

const role = TEST_PETS.femaleCat;
const request = { breed: 2, sex: role.sex, age: role.age, name: ADOPTION_NAMES.adopted };

function fixture(textureList = "", savedColors) {
  // Use the Adoption Center's 108 × 80, 24-bit portrait instead of the writer fixture's tiny indexed sample.
  const thumbnail = new Uint8Array(4 + 40 + 108 * 80 * 3), view = new DataView(thumbnail.buffer);
  view.setUint32(0, thumbnail.length - 4, true);
  view.setUint32(4, 40, true);
  view.setInt32(8, 108, true); view.setInt32(12, 80, true);
  view.setUint16(16, 1, true); view.setUint16(18, 24, true);
  view.setUint32(24, 108 * 80 * 3, true);
  const original = authoredCurrentSave(role, { breed: role.breed, age: role.age, thumbnail, appearance: savedColors });
  const { appearance } = inspectPetAppearance(original);
  const source = replacePetLnz(original, ["adult", "juvenile"].map(stage => {
    const { offset, byteLength } = appearance[stage];
    const text = textureList + "[Species]\r\n1\r\n[Ballz Info]\r\n52 15 0 0 0 10 0 -1 ; body\r\n[Color Info Override]\r\n0 8 0 -1\r\n";
    return { stage, before: original.subarray(offset, offset + byteLength), after: new TextEncoder().encode(text) };
  }));
  const staged = [], calls = [];
  const breeds = [{ index: request.breed, name: role.breed, kind: role.species }];
  const petEditor = {
    snapshot: async () => ({ ready: true, breeds, pets: [role] }),
    template: async args => { calls.push(args); return { ready: true, made: { name: role.name, bytes: source } }; },
  };
  const editor = createPetTools({
    application: () => ({ petEditor }),
    stage: async asset => ({ assetId: String(staged.push(asset) - 1), name: asset.name }),
    get: async id => staged[id],
  });
  return { ...editor, source, staged, calls, breeds, petEditor };
}

test("pet creation returns only enabled breed rows and stages a named copy with matching family identity", async () => {
  const { call, source, staged, calls, breeds } = fixture(), before = source.slice();
  assert.deepEqual(await call("pet_breeds"), { breeds });
  const { assetId: id, name } = await call("pet_create", request);
  assert.equal(name, request.name + ".pet");
  assert.deepEqual(calls, [{ breed: request.breed, sex: request.sex, age: request.age }]);
  assert.deepEqual(source, before);
  const { bytes, kind } = staged[id];
  assert.equal(kind, "pet");
  assert.equal(readLocalSavedPet(bytes).name, request.name);
  const saved = setupAuthoredSave(bytes);
  try {
    assert.equal(saved.read(false), true);
    const familyName = saved.info.field5bbb4.field8;
    assert.equal(String.fromCharCode(...familyName.subarray(0, familyName.indexOf(0))), request.name);
  } finally { saved.retire(); }
});

test("editing one stage keeps the source, other stage, identity, and portrait intact", async () => {
  const { call, staged } = fixture();
  const { assetId } = await call("pet_create", request);
  const before = staged[assetId].bytes.slice(), original = inspectPetAppearance(before);
  const details = await call("pet_inspect", { assetId });
  assert.equal(details.sex, role.sex);
  assert.equal(details.age, role.age);
  assert.equal(details.balls[0].color, 248);
  const name = ADOPTION_NAMES.secondAdopted + " II";
  const { assetId: id } = await call("pet_edit", { assetId, name, changes: [
    { stage: "adult", ball: 0, field: "color", value: 31 },
    { stage: "adult", ball: 0, field: "size", value: 100 },
  ] });
  const copy = staged[id].bytes, edited = inspectPetAppearance(copy);
  assert.deepEqual(before, staged[assetId].bytes);
  assert.equal(edited.name, name);
  assert.equal(edited.extensionHex, original.extensionHex);
  assert.equal(edited.appearance.juvenile.text, original.appearance.juvenile.text);
  assert.equal(edited.appearance.adult.text, original.appearance.adult.text.replace("10 0 -1", "100 0 -1").replace("0 8 ", "0 31 "));
  assert.deepEqual(copy.subarray(edited.pictureOffset), before.subarray(original.pictureOffset));
});

test("a saved lid color masks both definitions until an eyelid edit, even with no painted balls", async () => {
  const { call, staged } = fixture("[256 Eyelid Color]\r\n224 3\r\n", { field0: 1, field4: 105 });
  const { assetId } = await call("pet_create", request);
  const original = staged[assetId].bytes.slice();
  const lids = async (id, stage) => (await call("pet_inspect", { assetId: id, stage })).eyelids;
  const masked = { color: 224, colorGroup: 3, savedOverride: 105, effectiveColor: 105 };
  assert.deepEqual(await lids(assetId, "adult"), masked);
  const { assetId: single } = await call("pet_edit", { assetId, eyelids: { adult: { color: 224, colorGroup: -1 } } });
  assert.deepEqual(await lids(single, "adult"), { color: 224, colorGroup: -1, savedOverride: null, effectiveColor: 224 });
  assert.deepEqual(await lids(single, "juvenile"), { color: 105, colorGroup: 3, savedOverride: null, effectiveColor: 105 });
  const { assetId: both } = await call("pet_edit", { assetId, eyelids: { adult: { color: 224 }, juvenile: { color: 159 } } });
  assert.equal((await lids(both, "adult")).effectiveColor, 224);
  assert.equal((await lids(both, "juvenile")).effectiveColor, 159);
  const reread = setupAuthoredSave(staged[both].bytes);
  try {
    assert.equal(reread.read(false), true);
    assert.equal(reread.info.field9c0.field4, -1);
    assert.equal(reread.info.field9c0.field0, 1);
  } finally { reread.retire(); }
  const { assetId: group } = await call("pet_edit", { assetId, eyelids: { juvenile: { colorGroup: 7 } },
    changes: [{ stage: "adult", ball: 0, field: "size", value: 12 }] });
  assert.deepEqual(await lids(group, "juvenile"), { ...masked, colorGroup: 7 });
  assert.deepEqual(staged[assetId].bytes, original);
});

test("eyelid editing respects suppressed colors, optional groups and palette bounds", async () => {
  const { call, staged } = fixture("[256 Eyelid Color]\r\n159\r\n", { field0: 1, field1: 1, field4: 105 });
  const { assetId } = await call("pet_create", request);
  const info = await call("pet_inspect", { assetId });
  assert.deepEqual(info.eyelids, { color: 159, colorGroup: null, savedOverride: null, effectiveColor: 159 });
  for (const eyelids of [{}, { adult: {} }, { adult: { colorGroup: 1 } }, { adult: { color: 256 } },
    { adult: { color: 9 } }, { juvenile: { unknown: 0 } }, { other: { color: 123 } }]) {
    await assert.rejects(call("pet_edit", { assetId, eyelids }));
  }
  assert.equal(staged.length, 1);
  const { assetId: id } = await call("pet_edit", { assetId, eyelids: { adult: { color: 224 } } });
  assert.equal((await call("pet_inspect", { assetId: id })).eyelids.effectiveColor, 224);
  assert.equal((await call("pet_inspect", { assetId: id, stage: "juvenile" })).eyelids.effectiveColor, 159);
});

test("invalid edits, unsupported files and checksum failures never reach staging", async () => {
  const { call, staged, calls } = fixture();
  await assert.rejects(call("pet_create", { ...request, name: "../" + role.name }));
  await assert.rejects(call("pet_create", { ...request, age: 11 }));
  assert.equal(calls.length, 0);
  const { assetId } = await call("pet_create", request);
  const change = { stage: "adult", ball: 0, field: "color", value: 22 };
  for (const changes of [[change, change], [{ ...change, value: 256 }], [{ ...change, field: "texture", value: 0 }],
    [{ ...change, stage: "invalid" }], [{ ...change, ball: 1 }]]) {
    await assert.rejects(call("pet_edit", { assetId, changes }));
  }
  const asset = staged[assetId];
  asset.bytes[inspectPetAppearance(asset.bytes).appearance.adult.offset] ^= 1;
  await assert.rejects(call("pet_edit", { assetId, name: role.name }), /checksum/i);
  asset.kind = "dog";
  await assert.rejects(call("pet_inspect", { assetId }), /staged/);
  assert.equal(staged.length, 1);
});

test("preview requests the staged pet's species and animation through the game editor", async () => {
  const { call, staged, renderPet, petEditor } = fixture();
  const { assetId: id } = await call("pet_create", request);
  const requests = [];
  petEditor.preview = async value => {
    if (!value) return { ready: true, breeds: [{ name: role.breed, species: role.species, id: "breed" }] };
    requests.push(value);
    return { ready: true, refused: { code: "breed" } };
  };
  await assert.rejects(renderPet(staged[id], { eyeClosure: 101 }), /closure/i);
  await assert.rejects(renderPet(staged[id], { width: 99999 }), /Width/);
  await assert.rejects(renderPet(staged[id], { animation: 3 }), error => error.code === "model.noResources");
  assert.deepEqual(requests, [{ breed: "breed", module: true, resources: [
    { type: "BHD", name: "CAT" }, { type: "BDT", name: "CAT3" }, { type: "LNZ", name: "CATMASTER" },
  ] }]);
});

test("the pen can substitute one texture slot and palette without changing either definition", async () => {
  const { call, staged, renderPet, petEditor } = fixture(
    "[Texture List]\r\ncoat.bmp 0 256 256\r\ncoat.bmp 1 256 256\r\nPEN_TEXTURE.bmp 0 256 256\r\n");
  const { assetId } = await call("pet_create", request), pet = staged[assetId], before = pet.bytes.slice();
  const { textures } = await call("pet_inspect", { assetId });
  assert.deepEqual(textures.map(row => row.name), ["coat.bmp", "coat.bmp", "PEN_TEXTURE.bmp"]);
  const previews = [];
  const assets = createAssetTools({ stage: asset => ({ assetId: String(previews.push(asset) - 1) }) });
  await assets.call("create_palette", { name: "Custom", colors: Array(256).fill("#214365") });
  await assets.call("create_texture", { name: "Mark", rows: ["x"], colors: { x: "#8790ab" } });
  const [palette, texture] = previews;
  const requests = [];
  petEditor.preview = async value => {
    if (!value) return { ready: true, breeds: [{ name: role.breed, species: role.species, id: "breed" }] };
    requests.push(value);
    return { ready: true, refused: { code: "breed" } };
  };
  await assert.rejects(renderPet(pet, { texture, textureIndex: 3 }), /Texture index/);
  await assert.rejects(renderPet(pet, { palette: texture }), /staged palette/);
  await assert.rejects(renderPet(pet, { palette, texture, textureIndex: 1 }), error => error.code === "model.noResources");
  assert.deepEqual(requests[0].resources.filter(row => row.type === "BMP").map(row => row.name),
    ["COAT", "PEN_TEXTURE1", "PEN_TEXTURE"]);
  assert.deepEqual(pet.bytes, before);
});
