import assert from "node:assert/strict";
import test from "node:test";
import { createAssetTools } from "../src/editor-assets.js";
import { createPetTools, fitPetHeight, savedPetFilename } from "../src/editor-pets.js";
import { makeHexedBreed } from "../../tests/petz/custom-breed-fixture.mjs";
import { gameFiles, gameFilesAvailable } from "../../tests/petz/game-files.mjs";
import { authoredCurrentSave, setupAuthoredSave } from "../../tests/petz/native-authored-save-fixture.mjs";
import { ADOPTION_NAMES, TEST_PETS } from "../../tests/petz/test-pets.js";
import { inspectPetAppearance, replacePetLnz } from "../../web/petz/pet-save.js";
import { readLocalSavedPet } from "../../web/petz/browser-rehoming-pet-file.js";

const role = TEST_PETS.femaleCat;
const request = { breed: 2, sex: role.sex, age: role.age, name: ADOPTION_NAMES.adopted };

function fixture(textureList = "", savedColors, definition, pet = role) {
  // Use the Adoption Center's 108 × 80, 24-bit portrait instead of the writer fixture's tiny indexed sample.
  const thumbnail = new Uint8Array(4 + 40 + 108 * 80 * 3), view = new DataView(thumbnail.buffer);
  view.setUint32(0, thumbnail.length - 4, true);
  view.setUint32(4, 40, true);
  view.setInt32(8, 108, true); view.setInt32(12, 80, true);
  view.setUint16(16, 1, true); view.setUint16(18, 24, true);
  view.setUint32(24, 108 * 80 * 3, true);
  const folder = pet.species === "cat" ? "Catz" : "Dogz";
  const original = authoredCurrentSave(pet, { breed: pet.breed, age: pet.age, thumbnail, appearance: savedColors,
    definitionPath: "\\Resource\\" + folder + "\\" + pet.breed + "." + pet.species });
  const { appearance } = inspectPetAppearance(original);
  const source = replacePetLnz(original, ["adult", "juvenile"].map(stage => {
    const { offset, byteLength } = appearance[stage];
    const text = definition ? definition(stage) : textureList + "[Species]\r\n" + (pet.species === "cat" ? 1 : 2) + "\r\n[Ballz Info]\r\n52 15 0 0 0 10 0 -1 ; body\r\n[Color Info Override]\r\n0 8 0 -1\r\n";
    return { stage, before: original.subarray(offset, offset + byteLength), after: new TextEncoder().encode(text) };
  }));
  const staged = [], calls = [];
  const breeds = [{ index: request.breed, name: pet.breed, kind: pet.species }];
  const petEditor = {
    snapshot: async () => ({ ready: true, breeds, pets: [pet] }),
    template: async args => { calls.push(args); return { ready: true, made: { name: pet.name, bytes: source } }; },
  };
  const editor = createPetTools({
    application: () => ({ petEditor }),
    stage: async asset => ({ assetId: String(staged.push(asset) - 1), name: asset.name }),
    get: async id => staged[id],
    supportFor: draft => Object.values(draft.textureDrafts ?? {}).map(id => staged[id]),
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

test("pet creation requires exactly one installed or staged breed before requesting a template", async () => {
  const { call, calls, staged } = fixture();
  const { name, age, sex } = request;
  staged.push({ kind: "texture" }, { kind: "dog", petz4: true });
  await assert.rejects(call("pet_create", { ...request, breedAssetId: "0" }), /exactly one/);
  await assert.rejects(call("pet_create", { name, age, sex }), /exactly one/);
  for (const breedAssetId of ["0", "1", "2", ""]) {
    await assert.rejects(call("pet_create", { name, age, sex, breedAssetId }), /breed/i);
  }
  assert.equal(calls.length, 0);
  assert.equal(staged.length, 2);
});

test("custom cat and dog templates use private files and keep their breed after editing and unmounting",
  { skip: !gameFilesAvailable }, async () => {
    const [cat, dog] = gameFiles("Resource/Catz/Calico.cat", "Resource/Dogz/Poodle.dog");
    for (const [base, parentName, breed, id, actor, folder] of [
      [cat, "Calico", "Hexcat", 21001, role, "catz"],
      [dog, "Poodle", "Dexdog", 21002, TEST_PETS.maleDog, "dogz"],
    ]) {
      const { call, calls, staged, petEditor, renderPet } = fixture(
        "[Texture List]\r\nCoat.bmp 0 256 256\r\n", undefined, undefined, { ...actor, breed });
      const bytes = makeHexedBreed(base, { parentName, name: breed, id });
      const assets = createAssetTools({ stage: draft => ({ assetId: String(staged.push(draft) - 1) }) });
      const { assetId: coat } = await assets.call("create_texture", { name: "Coat", rows: ["x"], colors: { x: "#236789" } });
      const file = breed + "." + actor.species;
      const breedAssetId = String(staged.push({ kind: actor.species, name: file, bytes, textureDrafts: { COAT: coat } }) - 1);
      const pet = await call("pet_create", { name: request.name, breedAssetId, age: actor.age, sex: actor.sex });
      assert.deepEqual(calls, [{ age: actor.age, sex: actor.sex, draftFiles: [
        { folder, name: file, bytes }, { folder: "textures", name: "Coat.bmp", bytes: staged[coat].bytes },
      ] }]);
      assert.notEqual(calls[0].draftFiles[0].bytes.buffer, bytes.buffer);
      assert.notEqual(calls[0].draftFiles[1].bytes.buffer, staged[coat].bytes.buffer);
      const next = await call("pet_edit", { assetId: pet.assetId, name: actor.name });
      const info = await call("pet_inspect", { assetId: next.assetId });
      assert.equal(info.breedAssetId, breedAssetId);
      assert.equal(info.breed, breed);
      assert.equal(info.textures[0].assetId, coat);
      // A replacement can hide the parent's stock provider. The sibling
      // supplies the same species library, while the draft supplies its palette.
      let visible = parentName;
      petEditor.preview = async value => {
        if (!value) return { breeds: [{ name: visible, species: actor.species, id: "parent", container: file }] };
        assert.equal(value.breed, "parent");
        assert.equal(value.module, false);
        if (value.resources.length === 1) return { resources: [{ bytes: [null, poseDirectory()] }] };
        return { ready: true, resources: value.resources.map(row => ({ ...row, bytes: [null, null, null] })) };
      };
      assert.equal((await call("pet_poses", { assetId: next.assetId })).total, 2);
      visible = "Sibling";
      assert.equal((await call("pet_poses", { assetId: next.assetId })).total, 2);
      await assert.rejects(renderPet(staged[next.assetId]), error => error.code === "model.noResource");
    }
  });

test("pet creation, rename and import agree on safe Windows filenames", async () => {
  const { call, staged, calls } = fixture();
  const { assetId } = await call("pet_create", request);
  for (const name of ["cOn ." + role.name, "LPT\u00b2", "COM\u00b9." + request.name, "CONIN$", "CONOUT$",
    request.name + "\u0081", request.name + ".pet", request.name + " "]) {
    await assert.rejects(call("pet_create", { ...request, name }), /valid pet name/);
    await assert.rejects(call("pet_edit", { assetId, name }), /valid pet name/);
  }
  assert.equal(calls.length, 1);
  assert.equal(staged.length, 1);
  const name = request.name + "\u2019" + role.name;
  const next = await call("pet_edit", { assetId, name });
  assert.equal(next.name, name + ".pet");
  assert.equal(savedPetFilename(staged[next.assetId].bytes), next.name);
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

test("the pen substitutes one texture slot after saved colors shift the texture rows in both stages", async () => {
  // The saved three-digit lid color replaces a two-digit value before the texture list.
  const list = "[Texture List]\r\ncoat.bmp 0 256 256\r\ncoat.bmp 1 256 256\r\nPEN_TEXTURE.bmp 0 256 256\r\n";
  const { call, staged, renderPet, petEditor } = fixture("", { field0: 1, field4: 105 }, stage => coloredDefinition(stage) + list);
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
  for (const stage of [undefined, "juvenile"]) {
    await assert.rejects(renderPet(pet, { stage, palette, texture, textureIndex: 1 }), error => error.code === "model.noResources");
    assert.deepEqual(requests.at(-1).resources.filter(row => row.type === "BMP").map(row => row.name),
      ["COAT", "PEN_TEXTURE1", "PEN_TEXTURE"]);
  }
  assert.deepEqual(pet.bytes, before);
});

// Keep the same palette color on the coat, blinking override and iris edges so
// a mistaken global replacement also changes the eyes in this fixture.
function coloredDefinition(stage) {
  return [
    "[Species]", "1", "[256 Eyelid Color]", "25 2", "[Eyes]", "1 2", "3 4", "[Ballz Info]",
    (stage === "juvenile" ? "32" : "31") + " 105 0 0 2 10 0 -1 ; body",
    "245 0 0 0 2 10 0 -1", "245 0 0 0 2 10 0 -1", "0 105 0 0 3 6 0 -1", "0 105 0 0 3 6 0 -1",
    "[Add Ball]", "0 -5 1 0 31 105 -1 0 0 2 8 0 0 -1 -1 ; tail",
    "[Paint Ballz]", "0 25 0 0 1 105 31 0 2 -1 -1 1 ; spot", "1 20 0 0 -1 31 31 0 2 -1 -1 1 ; highlight",
    "[Linez]", "0 5 0 105 31 -1 80 50", "[Move]", "0 1 1 0 0", "",
  ].join("\r\n");
}

test("a full coat swap changes both stages, markings, attachments, lines and blinking lids while preserving eye detail", async () => {
  const { call, staged } = fixture("", { field0: 1, field4: 105 }, coloredDefinition);
  const { assetId } = await call("pet_create", request);
  const before = staged[assetId].bytes.slice();
  const colors = stage => call("pet_inspect", { assetId, stage, section: "colors" });
  assert.deepEqual((await colors("adult")).colors, [31, 105]);
  assert.deepEqual((await colors("juvenile")).colors, [31, 32, 105]);
  const remap = [{ from: 31, to: 105 }, { from: 105, to: 125 }, { from: 32, to: 126 }];
  const { assetId: id } = await call("pet_edit", { assetId, appearance: { remap, irises: { right: 67, left: 68 } } });
  for (const stage of ["adult", "juvenile"]) {
    const inspect = section => call("pet_inspect", { assetId: id, stage, section });
    const { eyes, eyelids, balls, baseCount, total } = await inspect("balls");
    assert.equal(baseCount, 5);
    assert.equal(total, 6);
    assert.equal(balls[0].color, stage === "adult" ? 105 : 126);
    assert.equal(balls[0].outline, 125);
    assert.equal(balls[1].color, 245);
    assert.equal(balls[5].color, 105);
    assert.equal(balls[5].outline, 125);
    assert.deepEqual(eyes.right, { ball: 1, iris: 3, color: 67, pupil: 244 });
    assert.deepEqual(eyes.left, { ball: 2, iris: 4, color: 68, pupil: 244 });
    assert.equal(eyelids.effectiveColor, 125);
    assert.equal(eyelids.savedOverride, null);
    const { paint } = await inspect("paint");
    assert.deepEqual(paint.map(({ color, outline }) => [color, outline]), [[125, 105], [31, 31]]);
    const { lines } = await inspect("lines");
    assert.deepEqual([lines[0].color, lines[0].leftColor, lines[0].rightColor], [125, 105, -1]);
    assert.deepEqual((await inspect("colors")).colors, stage === "adult" ? [105, 125] : [105, 125, 126]);
  }
  assert.deepEqual(staged[assetId].bytes, before);
  const saved = setupAuthoredSave(staged[id].bytes);
  try { assert.equal(saved.read(false), true); } finally { saved.retire(); }
});

test("a staged BMP and chained additions can be placed, moved and hidden without renumbering existing balls", async () => {
  const { call, staged, petEditor, renderPet } = fixture("", undefined, coloredDefinition);
  const { assetId } = await call("pet_create", request);
  const assets = createAssetTools({ stage: asset => ({ assetId: String(staged.push(asset) - 1) }) });
  const texture = await assets.call("create_texture", { name: "Scale", rows: ["x"], colors: { x: "#8790ab" } });
  const { total, textures } = await call("pet_inspect", { assetId });
  const { assetId: id } = await call("pet_edit", { assetId, appearance: {
    stage: "juvenile", textures: [{ assetId: texture.assetId }],
    addBalls: [{ parent: 5, y: -8, color: 101, size: 10, texture: textures.length },
      { parent: total, x: 5, y: -4, z: 2, color: 100, size: 7 }],
    moves: [{ ball: 0, x: 3 }], lines: [{ start: total, end: total + 1, color: -2 }],
    paint: [{ ball: total + 1, size: 40, x: 0.25, y: 0, z: -1, color: 91, outlineWidth: 0, texture: 0 }], hide: [5],
  } });
  const inspect = (section, extra = {}) => call("pet_inspect", { assetId: id, stage: "juvenile", section, ...extra });
  const info = await inspect("addBalls", { offset: 1, limit: 1 });
  assert.equal(info.total, total + 2);
  assert.deepEqual(info.omitted, [5]);
  assert.deepEqual(info.textures, [{ index: 0, name: staged[texture.assetId].name, mode: 0, assetId: texture.assetId }]);
  assert.equal(info.addBalls.length, 1);
  assert.equal(info.addBalls[0].ball, total);
  assert.equal(info.addBalls[0].texture, 0);
  assert.equal((await inspect("addBalls")).addBalls.at(-1).parent, total);
  assert.equal((await inspect("moves")).moves[1].reference, 0);
  const marking = (await inspect("paint")).paint[2];
  assert.deepEqual([marking.x, marking.outlineWidth], [0.25, 0]);
  assert.equal((await inspect("lines")).lines[1].color, -2);
  assert.equal((await inspect("balls", { stage: "adult" })).total, total);
  const { assetId: next } = await call("pet_edit", { assetId: id, appearance: {
    stage: "juvenile", show: [5], addBalls: [{ ball: 5, x: -8 }],
    lines: [{ index: 0, remove: true }, { index: 1, startWidth: 72 }], moves: [{ index: 1, remove: true }],
    paint: [{ index: 0, color: 64, outlineWidth: 1 }, { index: 2, remove: true }],
  } });
  const revised = await inspect("lines", { assetId: next });
  assert.deepEqual(revised.omitted, []);
  assert.deepEqual(revised.counts, { addBalls: 3, lines: 1, paint: 2, moves: 1, whiskers: 0, projections: 0 });
  assert.deepEqual([revised.lines[0].start, revised.lines[0].end, revised.lines[0].startWidth], [total, total + 1, 72]);
  assert.equal((await inspect("addBalls", { assetId: next })).addBalls[0].x, -8);
  const edited = (await inspect("paint", { assetId: next })).paint[0];
  assert.deepEqual([edited.color, edited.outlineWidth], [64, 1]);
  assert.match(inspectPetAppearance(staged[next].bytes).appearance.juvenile.text, /; tail/);
  const requested = [];
  petEditor.preview = async value => {
    if (!value) return { breeds: [{ name: role.breed, species: role.species, id: "breed" }] };
    requested.push(value.resources.filter(row => row.type === "BMP").map(row => row.name));
    return { refused: { code: "breed" } };
  };
  const preview = options => assert.rejects(renderPet(staged[next], options), error => error.code === "model.noResources");
  await preview({ stage: "adult" });
  await preview({ stage: "juvenile" });
  await preview({ stage: "juvenile", texture: staged[texture.assetId] });
  assert.deepEqual(requested, [[], ["SCALE"], ["PEN_TEXTURE"]]);
});

test("a replaced texture stays linked only while a life stage still uses its filename", async () => {
  const { call, staged } = fixture("", undefined, coloredDefinition);
  const { assetId } = await call("pet_create", request);
  const assets = createAssetTools({ stage: asset => ({ assetId: String(staged.push(asset) - 1) }) });
  const texture = name => assets.call("create_texture", { name, rows: ["x"], colors: { x: "#8790ab" } });
  const first = await texture("Scale"), second = await texture("Spots");
  const linked = await call("pet_edit", { assetId, appearance: { textures: [{ assetId: first.assetId }] } });
  const replace = ({ assetId }, stage) => call("pet_edit", { assetId, appearance: {
    stage, textures: [{ index: 0, assetId: second.assetId }],
  } });
  const adult = await replace(linked, "adult");
  const both = await replace(adult, "juvenile");
  assert.deepEqual(staged[linked.assetId].textureDrafts, { SCALE: first.assetId });
  assert.deepEqual(staged[adult.assetId].textureDrafts, { SCALE: first.assetId, SPOTS: second.assetId });
  assert.deepEqual(staged[both.assetId].textureDrafts, { SPOTS: second.assetId });
  for (const stage of ["adult", "juvenile"]) {
    const info = await call("pet_inspect", { assetId: both.assetId, stage });
    assert.equal(info.textures[0].assetId, second.assetId);
  }
});

test("same-name texture revisions cannot change an untouched stage or neighboring slot", async () => {
  const { call, staged } = fixture("", undefined, coloredDefinition);
  const { assetId } = await call("pet_create", request);
  const assets = createAssetTools({ stage: asset => ({ assetId: String(staged.push(asset) - 1) }) });
  const texture = (name, color) => assets.call("create_texture", { name, rows: ["x"], colors: { x: color } });
  const first = await texture("Coat", "#8790ab"), second = await texture("cOat", "#fff0ab");
  const edit = (id, textures, stage = "both") => call("pet_edit", { assetId: id, appearance: { stage, textures } });
  const old = { assetId: first.assetId }, revised = { assetId: second.assetId, index: 0 };
  const single = await edit(assetId, [old]);
  const shared = await edit(single.assetId, [old]);
  const count = staged.length;
  await assert.rejects(edit(single.assetId, [revised], "juvenile"), /another slot/);
  await assert.rejects(edit(shared.assetId, [revised]), /another slot/);
  await assert.rejects(edit(single.assetId, [{ assetId: second.assetId }]), /another slot/);
  assert.equal(staged.length, count);
  const next = await edit(shared.assetId, [revised, { ...revised, index: 1 }]);
  assert.deepEqual(staged[shared.assetId].textureDrafts, { COAT: first.assetId });
  assert.deepEqual(staged[next.assetId].textureDrafts, { COAT: second.assetId });
});

test("body groups identify attachment points and projection and whisker edits preserve ball numbers", async () => {
  const named = stage => coloredDefinition(stage) + "[Lnz Version]\r\n2\r\n[Tail Balls]\r\n0\r\n";
  const { call, staged } = fixture("", undefined, named);
  const { assetId } = await call("pet_create", request);
  const { anatomy, total } = await call("pet_inspect", { assetId, section: "anatomy" });
  assert.deepEqual(anatomy.tail, [0]);
  const ball = anatomy.tail[0], stage = "adult";
  const { assetId: id } = await call("pet_edit", { assetId, appearance: {
    addBalls: [{ parent: ball, color: 33, x: 3, size: 2, sizeReference: ball }],
    whiskers: [{ start: ball, end: total }], projections: [{ anchor: ball, target: total, percent: 125 }],
  }, changes: [{ stage, ball, field: "outlineWidth", value: 3 }, { stage, ball, field: "fuzz", value: 4 },
    { stage, ball, field: "colorGroup", value: -1 }] });
  const inspect = section => call("pet_inspect", { assetId: id, section });
  const row = (await inspect("balls")).balls[ball];
  assert.deepEqual([row.outlineWidth, row.fuzz, row.colorGroup], [3, 4, -1]);
  assert.equal((await inspect("addBalls")).addBalls.at(-1).sizeReference, ball);
  assert.deepEqual((await inspect("whiskers")).whiskers, [{ index: 0, start: ball, end: total }]);
  assert.deepEqual((await inspect("projections")).projections, [{ index: 0, anchor: ball, target: total, percent: 125 }]);
  const { assetId: next } = await call("pet_edit", { assetId: id, appearance: {
    projections: [{ index: 0, remove: true }], whiskers: [{ index: 0, remove: true }],
  } });
  assert.equal((await call("pet_inspect", { assetId: next })).total, total + 1);
  assert.equal((await call("pet_inspect", { assetId: next })).counts.whiskers, 0);
  await assert.rejects(call("pet_edit", { assetId, changes: [{ stage, ball: 3, field: "outlineWidth", value: 0 }] }));
  assert.equal(staged.length, 3);
});

test("invalid attachment, texture, marking and move references never stage a partial edit", async () => {
  const { call, staged } = fixture("", undefined, coloredDefinition);
  const { assetId } = await call("pet_create", request);
  const original = staged[assetId].bytes.slice();
  for (const appearance of [
    { stage: "juvenile" }, { stage: "other", hide: [0] }, { irises: { color: 12 } },
    { remap: [{ from: 0, to: 24 }, { from: 244, to: 53 }] },
    { addBalls: [{ parent: 6, color: 12, size: 5 }] }, { addBalls: [{ ball: 0, parent: 1 }] },
    { addBalls: [{ parent: 5, color: 12, size: 5, x: -32768 }] }, { addBalls: [{ parent: 0, size: 3 }] },
    { addBalls: [{ ball: 5, texture: 1 }] }, { textures: [{ assetId }] },
    { addBalls: [{ ball: 5, sizeReference: 5 }] }, { projections: [{ anchor: 1, target: 6, percent: 100 }] },
    { whiskers: Array(9).fill({ start: 0, end: 5 }) }, { moves: [{ ball: 5, y: 1 }] }, { moves: [{ ball: 0, reference: 5 }] }, { hide: [6] },
    { lines: [{ start: 0, end: 0 }] }, { lines: [{ start: 0, end: 6 }] }, { lines: Array(32).fill({ start: 0, end: 1 }) },
    { paint: [{ ball: 0, size: 35, color: 35 }] }, { paint: [{ index: 0, remove: true, color: 101 }] },
    { paint: [{ index: 0, color: 41 }, { index: 0, color: 42 }] },
  ]) await assert.rejects(call("pet_edit", { assetId, appearance }), JSON.stringify(appearance));
  assert.equal(staged.length, 1);
  assert.deepEqual(staged[assetId].bytes, original);
});

function poseDirectory() {
  const bytes = new Uint8Array(58), view = new DataView(bytes.buffer);
  for (const [at, value] of [[0, 46], [4, 15], [6, 1], [40, 2], [42, 1], [44, 3]]) view.setUint16(at, value, true);
  return bytes;
}

test("height fitting shrinks oversized poses and keeps usable measurements when a larger probe cannot fit", () => {
  const stage = { points: 256, balls: 256 }, scales = { adult: stage, juvenile: stage };
  const measure = ratio => ratio > 0.8 ? null : { width: Math.round(1200 * ratio), height: Math.round(660 * ratio) };
  const fit = fitPetHeight(scales, 330, measure);
  assert.ok(Math.abs(fit.height - 330) <= 1);
  assert.ok(Math.abs(fit.width - 600) <= 2);
  const limited = fitPetHeight(scales, 700, measure);
  assert.ok(limited.height > 520 && limited.height <= 528);
  assert.throws(() => fitPetHeight(scales, 330, () => null), /exceeds/);
});

test("pet_poses pages through the species animation directory and retains group numbers", async () => {
  const { call, petEditor } = fixture();
  const { assetId } = await call("pet_create", request);
  const bytes = poseDirectory();
  petEditor.preview = async value => {
    if (!value) return { breeds: [{ name: role.breed, species: role.species, id: "breed" }] };
    assert.deepEqual(value, { breed: "breed", module: false, resources: [{ type: "BHD", name: "CAT" }] });
    return { resources: [{ type: "BHD", name: "CAT", bytes: [null, bytes] }] };
  };
  const page = await call("pet_poses", { assetId, limit: 1 });
  assert.equal(page.nextOffset, 1);
  assert.deepEqual(await call("pet_poses", { assetId, offset: page.nextOffset, limit: 1 }),
    { total: 2, poses: [{ animation: 1, frames: 2, firstGlobalFrame: 1 }] });
});

test("pet_create rejects custom breeds opened for preview only", async () => {
  const { call, staged } = fixture();
  staged.push({ kind: "cat", name: "Preview.cat", bytes: new Uint8Array(64), previewOnly: true });
  await assert.rejects(
    call("pet_create", { breedAssetId: "0", sex: role.sex, age: role.age, name: ADOPTION_NAMES.adopted }),
    /preview only/,
  );
});
