import { BROWSER_PET_EDITOR_AGES, BROWSER_PET_EDITOR_SEXES } from "../../web/petz/browser-pet-editor-options.js";
import { readLocalSavedPet } from "../../web/petz/browser-rehoming-pet-file.js";
import { localPetKind } from "../../web/petz/browser-local-pet-files.js";
import { NATIVE_COLOR_GROUP_COUNT, nativeCircleColor, nativeDefinitionColor } from "../../web/petz/color-state.js";
import { changeLnzNumbers, inspectLnzFields, overrideColorIndex } from "../../web/petz/editor/lnz-fields.js";
import { createPreviewModels } from "../../web/petz/editor/preview-model.js";
import { individualRenderer } from "../../web/petz/individual-model.js";
import { nativeAdoptionNameAllows } from "../../web/petz/native-adoption-dialogs.js";
import { nativeAnsiByte, nativeAnsiText } from "../../web/petz/native-ansi-text.js";
import { NATIVE_ADOPTED_PET_NAME_MAX } from "../../web/petz/native-pet-save-path.js";
import { clearPetEyelidOverride, inspectPetAppearance, inspectPetBehavior, PET_HEADER_BYTES, replacePetLnz } from "../../web/petz/pet-save.js";
import { readPaletteFile } from "../../web/shared/browser-palette-file.js";
import { normalizePetzAngle } from "../../web/shared/native-arithmetic.js";
import { ballVisibleAtFrame, projectModel } from "../../web/shared/renderer.js";

const [minAge, maxAge] = BROWSER_PET_EDITOR_AGES;
const stages = ["adult", "juvenile"];
const fields = ["color", "outline", "size", "texture"];
const object = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const assetId = { type: "string", minLength: 1, description: "Staged pet asset ID." };
const name = { type: "string", minLength: 1, maxLength: NATIVE_ADOPTED_PET_NAME_MAX, description: "Pet name without .pet." };
const stage = { type: "string", enum: stages };
const changes = {
  type: "array", minItems: 1, maxItems: 256,
  description: "Edit existing fields by ball number. Color and outline use palette indices 0–255. Size is the signed LNZ value (−128 to 255, positive for Add Ball). Texture is a zero-based index or −1 for none.",
  items: object({ stage, ball: integer(0, 65535), field: { type: "string", enum: fields }, value: integer(-128, 255) },
    ["stage", "ball", "field", "value"]),
};
const lidFields = {
  ...object({ color: integer(0, 255), colorGroup: integer(-1, NATIVE_COLOR_GROUP_COUNT - 1) }), minProperties: 1,
};
const eyelidSchema = {
  ...object({ adult: lidFields, juvenile: lidFields }), minProperties: 1,
  description: "When recoloring a coat, check both stages. Both lids share one palette color per stage (0, 8, 9 and 255 are reserved). Setting color clears the shared saved override and preserves the other stage's visible color. Set colorGroup to -1 to detach from coat dyes or 0–14 to follow a group. Omitted groups stay unchanged.",
};
const tools = [
  { name: "pet_breeds", description: "List enabled Petz breeds and their creation indices in the running game.", inputSchema: object({}) },
  { name: "pet_create", description: "Generate a new .pet from a pet_breeds index in memory. The pet stays in staging.",
    inputSchema: object({ name, breed: integer(0, 65535), sex: { type: "string", enum: BROWSER_PET_EDITOR_SEXES },
      age: integer(minAge, maxAge) }, ["name", "breed", "sex", "age"]) },
  { name: "pet_inspect", description: "Read pet details, balls and eyelids for one stage (default adult). Eyelids show the definition color and colorGroup, savedOverride and effectiveColor. A saved override can hide a coat recolor. Null means absent.",
    inputSchema: object({ assetId, stage, offset: integer(0, 65535), limit: integer(1, 128) }, ["assetId"]) },
  { name: "pet_edit", description: "Stage a separate copy with a new name, ball changes or eyelids. Set eyelids explicitly when recoloring the face. Unlisted stages keep their appearance.",
    inputSchema: object({ assetId, name, changes, eyelids: eyelidSchema }, ["assetId"]) },
];

function bounded(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(label + " must be an integer from " + min + " to " + max + ".");
  }
  return value;
}

function nameBytes(value) {
  if (typeof value !== "string" || !value || value.length > NATIVE_ADOPTED_PET_NAME_MAX ||
      /^[ .]|[ .]$|\.pet$|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value)) {
    throw new Error("Choose a valid pet name without the file extension.");
  }
  const bytes = Uint8Array.from(value, c => nativeAnsiByte(c.charCodeAt(0)));
  if (nativeAnsiText(bytes) !== value || bytes.some(b => b < 32 || b === 127 || !nativeAdoptionNameAllows(b))) {
    throw new Error("This name contains characters the game cannot use.");
  }
  return bytes;
}

// The family record holds a length-prefixed copy of the name after its marker, field and GUID.
// The behavior reader locates that boundary unambiguously. Keep parents and the portrait intact.
function renamed(bytes, encoded) {
  const { behavior, payloadOffset, payloadBytes } = inspectPetBehavior(bytes);
  const family = behavior.endOffset + behavior.opaqueDescriptorTailBytes;
  const at = family + "PfMaGiCpEtZIII\0".length + 4 + 16;
  const oldLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.length).getUint32(at, true);
  const delta = encoded.length - oldLength;
  const copy = new Uint8Array(bytes.length + delta), view = new DataView(copy.buffer);
  copy.set(bytes.subarray(0, at));
  view.setUint32(at, encoded.length, true);
  copy.set(encoded, at + 4);
  copy.set(bytes.subarray(at + 4 + oldLength), at + 4 + encoded.length);
  copy.fill(0, 2, 0x102);
  copy.set(encoded, 2);
  const sum = (start, end) => copy.subarray(start, end).reduce((a, b) => a + b, 0) & 0xffff;
  view.setUint16(0x31e, sum(payloadOffset, payloadOffset + payloadBytes + delta), true);
  view.setUint16(0x31c, 0, true);
  view.setUint16(0x31c, sum(0, PET_HEADER_BYTES), true);
  return copy;
}

function inspect(asset) {
  if (asset?.kind !== "pet") throw new Error("Choose a staged .pet asset.");
  readLocalSavedPet(asset.bytes);
  return inspectPetAppearance(asset.bytes);
}

function summary(pet, bytes) {
  return { name: pet.name, breed: pet.breedName, species: localPetKind(pet.definitionPath, Number(pet.species === "dog")),
    sex: bytes[pet.appearance.endOffset] ? "female" : "male", age: pet.biorhythms[8].value };
}

function definition(bytes, pet, stage) {
  if (!stages.includes(stage)) throw new Error("Choose adult or juvenile.");
  const { offset, byteLength } = pet.appearance[stage];
  return bytes.subarray(offset, offset + byteLength);
}

const textureName = row => row.text.split(/\s+/)[0].split(/[\\/]/).pop();

function describe(bytes, pet, { stage = "adult", offset = 0, limit = 64 }) {
  bounded(offset, 0, 65535, "Offset");
  bounded(limit, 1, 128, "Limit");
  const lnz = inspectLnzFields(definition(bytes, pet, stage));
  const balls = lnz.balls.slice(offset, offset + limit).map(({ id, section }) => {
    const row = { ball: id, section };
    for (const field of fields) {
      const token = lnz.findBallToken(id, field);
      if (token) row[field] = field === "color" && lnz.overrideToken(id, field) ? overrideColorIndex(token.value) : token.value;
    }
    return row;
  });
  const textures = (lnz.sections.get("texture list") ?? []).map((row, index) =>
    ({ index, name: textureName(row) }));
  const [lid, group] = lnz.sections.get("256 eyelid color")?.[0]?.tokens ?? [];
  const color = lid ? nativeDefinitionColor(lid.value) : null, savedOverride = pet.appearance.eyelidOverride;
  const eyelids = { color, colorGroup: group?.value ?? null, savedOverride,
    effectiveColor: nativeCircleColor(savedOverride ?? color) };
  return { ...summary(pet, bytes), stage, offset, total: lnz.balls.length, textures, balls, eyelids };
}

function checkLidFields(value, schema) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length ||
      Object.keys(value).some(key => !Object.hasOwn(schema.properties, key))) {
    throw new Error("Supply adult or juvenile eyelids with a color, colorGroup or both.");
  }
}

function edited(bytes, pet, { changes, eyelids: lids }) {
  if (changes !== undefined && (!Array.isArray(changes) || !changes.length || changes.length > 256)) {
    throw new Error("Supply 1 to 256 changes.");
  }
  const replacements = new Map();
  function forStage(stage) {
    if (!replacements.has(stage)) {
      const before = definition(bytes, pet, stage);
      replacements.set(stage, { stage, before, lnz: inspectLnzFields(before), edits: [] });
    }
    return replacements.get(stage);
  }
  for (const { stage, ball, field, value } of changes ?? []) {
    const { lnz, edits } = forStage(stage);
    bounded(ball, 0, lnz.balls.length - 1, "Ball");
    if (!fields.includes(field)) throw new Error("Choose color, outline, size or texture.");
    const token = lnz.ballToken(ball, field);
    const textures = lnz.sections.get("texture list")?.length ?? 0;
    const minSize = lnz.balls[ball].section === "add ball" ? 1 : -128;
    bounded(value, field === "size" ? minSize : field === "texture" ? -1 : 0,
      field === "texture" ? Math.min(255, textures - 1) : 255, field);
    if (field === "color" && lnz.overrideToken(ball, field)) {
      if (overrideColorIndex(value) !== value) throw new Error("This color override reserves that index.");
      edits.push({ token, value: overrideColorIndex(token.value) === value ? token.value : value });
    } else edits.push({ token, value });
  }
  let clearOverride = false;
  if (lids !== undefined) {
    checkLidFields(lids, eyelidSchema);
    for (const value of Object.values(lids)) checkLidFields(value, lidFields);
    const saved = pet.appearance.eyelidOverride;
    // A single saved color masks both definitions. Keep its drawn palette index on any unedited stage.
    clearOverride = saved !== null && stages.some(stage => lids[stage]?.color !== undefined);
    for (const stage of stages) {
      const { color = clearOverride ? nativeCircleColor(saved) : undefined, colorGroup } = lids[stage] ?? {};
      if (color === undefined && colorGroup === undefined) continue;
      const { lnz, edits } = forStage(stage);
      const [lid, group] = lnz.sections.get("256 eyelid color")?.[0]?.tokens ?? [];
      if (!lid) throw new Error("No editable " + stage + " eyelid color in [256 Eyelid Color].");
      if (color !== undefined) {
        bounded(color, 0, 255, "Eyelid color");
        if (nativeDefinitionColor(color) !== color) throw new Error("This eyelid palette index is reserved.");
        if (nativeDefinitionColor(lid.value) !== color) edits.push({ token: lid, value: color });
      }
      if (colorGroup !== undefined) {
        if (!group) throw new Error("No editable " + stage + " eyelid color group.");
        bounded(colorGroup, -1, NATIVE_COLOR_GROUP_COUNT - 1, "Eyelid color group");
        edits.push({ token: group, value: colorGroup });
      }
    }
  }
  const result = replacePetLnz(bytes, [...replacements.values()].map(({ stage, before, edits }) =>
    ({ stage, before, after: changeLnzNumbers(before, edits) })));
  return clearOverride ? clearPetEyelidOverride(result) : result;
}

// The actor turns before projection, keeping markings and eyelids on the model. Petz calls the
// screen-plane rotation (XY) pitch and the vertical turn (YZ) roll. The pen uses the camera axes.
function penRotation(yaw, pitch, roll) {
  const turn = (degrees, axis) => normalizePetzAngle(Math.round(bounded(degrees, -360, 360, axis) * 256 / 360));
  const rotation = { yaw: turn(yaw, "Yaw"), pitch: turn(roll, "Roll"), roll: turn(pitch, "Pitch"), tilt: 0 };
  return rotation.yaw || rotation.pitch || rotation.roll ? rotation : null;
}

function renderFrame(renderer, width, height, frame) {
  const model = renderer.model;
  bounded(frame, 0, model.frames.length - 1, "Frame");
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { index, x, y } of projectModel(model, 0, 0, 1, frame)) {
    if (!ballVisibleAtFrame(model, index, frame)) continue;
    const r = model.frameRadii?.[frame][index] ?? model.balls[index].radius;
    left = Math.min(left, x - r); right = Math.max(right, x + r);
    top = Math.min(top, y - r); bottom = Math.max(bottom, y + r);
  }
  if (!Number.isFinite(right - left + bottom - top)) throw new Error("The pet has no visible balls in this frame.");
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  const viewScale = Math.min(4, (width - 16) / Math.max(1, right - left), (height - 16) / Math.max(1, bottom - top));
  // drawModel anchors its visible bounds at bottom center.
  renderer.draw(ctx, frame, true, { x: width / 2, y: (height + (bottom - top) * viewScale) / 2, viewScale });
  return ctx.getImageData(0, 0, width, height).data;
}

export function createPetTools(context) {
  async function editor() {
    const provider = (await context.application())?.petEditor;
    if (!provider) throw new Error("Start Petz before generating or previewing a pet.");
    return provider;
  }

  // Drafts are immutable. Keep only the last model and its decoded textures while turning it in the pen.
  let preview = null;
  function clearPreview(assetId) {
    if (assetId === undefined || preview?.asset.assetId === assetId) preview = null;
  }

  async function preparePreview(asset, provider, animation, palette, texture, textureIndex) {
    const pet = inspect(asset);
    const { breeds } = await provider.preview();
    const matches = breeds.filter(b => b.species === pet.species && b.name.toLowerCase() === pet.breedName.toLowerCase());
    if (matches.length !== 1) throw new Error("The preview requires one installed breed matching this pet.");
    let paletteOverride = null;
    if (palette) {
      if (palette.kind !== "palette") throw new Error("Choose a staged palette.");
      const table = readPaletteFile(palette.bytes);
      paletteOverride = Array.from({ length: 256 }, (_, i) => "#" + [2, 1, 0]
        .map(channel => table[4 * i + channel].toString(16).padStart(2, "0")).join(""));
    }
    let adult = pet.appearance.adult.text, slot = "PEN_TEXTURE";
    if (texture) {
      if (texture.kind !== "texture") throw new Error("Choose a staged texture.");
      const lnz = inspectLnzFields(definition(asset.bytes, pet, "adult"));
      const rows = lnz.sections.get("texture list") ?? [];
      if (!rows.length) throw new Error("This pet has no texture slots.");
      const row = rows[bounded(textureIndex, 0, rows.length - 1, "Texture index")];
      // Different indices may share a BMP with different remap modes. Give only the chosen row a preview name.
      const names = new Set(rows.map(row => textureName(row).toUpperCase()));
      for (let i = 1; names.has(slot + ".BMP"); i++) slot = "PEN_TEXTURE" + i;
      adult = adult.slice(0, row.start) + row.sourceText.replace(/^\s*\S+/, slot + ".bmp") + adult.slice(row.end);
    }
    const models = createPreviewModels(async request => {
      const answer = await provider.preview(request);
      if (!texture || !answer?.resources) return answer;
      return { ...answer, resources: answer.resources.map(row =>
        row.type === "BMP" && row.name === slot ? { ...row, bytes: [texture.bytes] } : row) };
    }, { paletteOverride });
    const { base, pixels, textureSources } = await models.load({ breed: matches[0], adult,
      juvenile: pet.appearance.juvenile.text, animation });
    if (texture && !textureSources.has(textureIndex)) throw new Error("This texture index is unused by the pet's appearance.");
    const saved = pet.appearance.eyelidOverride;
    const eyes = saved === null ? base.eyes : { ...base.eyes, colorIndex: saved,
      lidColor: base.palette[bounded(nativeCircleColor(saved), 0, base.palette.length - 1, "Saved eyelid color")] };
    return { base: { ...base, eyes }, pixels, pet };
  }

  async function renderPet(asset, { width = 256, height = 256, animation = 0, frame = 0, eyeClosure = 20,
    yaw = 0, pitch = 0, roll = 0, palette = null, texture = null, textureIndex = 0 } = {}) {
    bounded(width, 32, 1024, "Width"); bounded(height, 32, 1024, "Height");
    bounded(animation, 0, 65535, "Animation");
    bounded(eyeClosure, 0, 100, "Eye closure");
    const actorRotation = penRotation(yaw, pitch, roll);
    const provider = await editor();
    if (!preview || preview.asset !== asset || preview.provider !== provider || preview.animation !== animation ||
        preview.palette !== palette || preview.texture !== texture || preview.textureIndex !== textureIndex) {
      const entry = { asset, provider, animation, palette, texture, textureIndex };
      entry.ready = preparePreview(asset, provider, animation, palette, texture, textureIndex).catch(error => {
        if (preview === entry) preview = null;
        throw error;
      });
      preview = entry;
    }
    const { base, pixels, pet } = await preview.ready;
    const eyelids = { leftClosure: eyeClosure, rightClosure: eyeClosure, leftSlant: 10, rightSlant: 10 };
    const renderer = individualRenderer({ ...base }, pixels, pet.biorhythms[8].value, pet.biorhythms[2].value, null,
      { eyelids, actorRotation, furSeed: pet.lnzVariationSeed });
    try {
      return { width, height, rgba: renderFrame(renderer, width, height, frame), ...summary(pet, asset.bytes) };
    } finally { renderer.dispose(); }
  }

  async function call(tool, args = {}) {
    const schema = tools.find(item => item.name === tool)?.inputSchema;
    if (!schema || !args || typeof args !== "object" || Array.isArray(args) ||
        Object.keys(args).some(key => !Object.hasOwn(schema.properties, key))) throw new Error("Unknown pet tool or argument.");
    if (tool === "pet_breeds") {
      const { ready, breeds } = await (await editor()).snapshot();
      if (!ready) throw new Error("Wait for Petz to finish loading or saving.");
      return { breeds: breeds.map(({ index, name, kind }) => ({ index, name, kind })) };
    }
    let bytes;
    if (tool === "pet_create") {
      const encoded = nameBytes(args.name);
      const { breed, age, sex } = args;
      bounded(breed, 0, 65535, "Breed");
      bounded(age, minAge, maxAge, "Age");
      if (!BROWSER_PET_EDITOR_SEXES.includes(sex)) throw new Error("Choose male or female.");
      const answer = await (await editor()).template({ breed, age, sex });
      if (!answer.made) throw new Error("Cannot generate this pet (" + (answer.refused?.code ?? "game busy") + ").");
      const source = answer.made.bytes;
      readLocalSavedPet(source);
      bytes = renamed(source, encoded);
    } else {
      if (typeof args.assetId !== "string" || !args.assetId) throw new Error("Choose a staged pet ID.");
      const asset = await context.get(args.assetId), pet = inspect(asset);
      if (tool === "pet_inspect") return describe(asset.bytes, pet, args);
      const appearance = args.changes !== undefined || args.eyelids !== undefined;
      if (args.name === undefined && !appearance) throw new Error("Provide a new name or appearance changes.");
      bytes = appearance ? edited(asset.bytes, pet, args) : asset.bytes;
      if (args.name !== undefined) bytes = renamed(bytes, nameBytes(args.name));
    }
    const pet = inspect({ kind: "pet", bytes });
    return context.stage({ kind: "pet", name: pet.name + ".pet", bytes });
  }
  return { tools, call, renderPet, clearPreview };
}
