import { BROWSER_PET_EDITOR_AGES, BROWSER_PET_EDITOR_SEXES } from "../../web/petz/browser-pet-editor-options.js";
import { readLocalSavedPet } from "../../web/petz/browser-rehoming-pet-file.js";
import { localPetKind } from "../../web/petz/browser-local-pet-files.js";
import { NATIVE_COLOR_GROUP_COUNT, nativeCircleColor, nativeDefinitionColor } from "../../web/petz/color-state.js";
import { inspectCustomBreedFile, readBreedModule } from "../../web/petz/custom-breed-file.js";
import { changeLnzNumbers, inspectLnzFields, overrideColorIndex } from "../../web/petz/editor/lnz-fields.js";
import { encodeLnzText } from "../../web/petz/editor/lnz-text.js";
import { createPreviewModels } from "../../web/petz/editor/preview-model.js";
import { previewDefinitions } from "../../web/petz/editor/saved-appearance.js";
import { individualRenderer } from "../../web/petz/individual-model.js";
import { nativeAdoptionNameAllows } from "../../web/petz/native-adoption-dialogs.js";
import { nativeAnsiByte, nativeAnsiText } from "../../web/petz/native-ansi-text.js";
import { NATIVE_ADOPTED_PET_NAME_MAX } from "../../web/petz/native-pet-save-path.js";
import { clearPetEyelidOverride, inspectPetAppearance, inspectPetBehavior, replacePetLnz, savedBodyFatness, sealPetCopy } from "../../web/petz/pet-save.js";
import { decodeRawFrameDirectory } from "../../web/petz/raw-frame-directory.js";
import {
  appearanceSchema, checkAppearance, editAppearance, inspectAppearance, linkedTextures, outlineToken, remapColors, sections,
} from "./editor-pet-appearance.js";
import { folders } from "./editor-install.js";
import { roundedScale, scaleFactor } from "./editor-traits.js";
import { readPaletteFile } from "../../web/shared/browser-palette-file.js";
import { browserStorageName, canStageBrowserFilename } from "../../web/shared/browser-storage-filename.js";
import { normalizePetzAngle } from "../../web/shared/native-arithmetic.js";
import { ballVisibleAtFrame, projectModel } from "../../web/shared/renderer.js";

const [minAge, maxAge] = BROWSER_PET_EDITOR_AGES;
const stages = ["adult", "juvenile"];
const fields = ["color", "outline", "size", "texture", "colorGroup", "fuzz", "outlineWidth"];
const object = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const assetId = { type: "string", minLength: 1, description: "Staged pet asset ID." };
const name = { type: "string", minLength: 1, maxLength: NATIVE_ADOPTED_PET_NAME_MAX, description: "Pet name without .pet." };
const stage = { type: "string", enum: stages };
const changes = {
  type: "array", minItems: 1, maxItems: 256,
  description: "Edit existing fields by ball number. Color and outline use palette indices 0–255. Size is the signed LNZ value (−128 to 255, positive for Add Ball). Texture is a zero-based index or −1 for none. Fuzz 0–7, colorGroup −1 to 14, outlineWidth −1 to 64. Iris outlines use −1 or 2 and up.",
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
  { name: "pet_breeds", description: "List enabled built-in breeds and their creation indices. For a custom breed, use a draft opened in the editor.", inputSchema: object({}) },
  { name: "pet_create", description: "Generate a staged pet. Supply exactly one of breed (built-in pet_breeds index) or breedAssetId (staged breed). A staged breed and its files stay linked to the new pet.",
    inputSchema: object({ name, breed: integer(0, 65535), breedAssetId: { type: "string", minLength: 1 },
      sex: { type: "string", enum: BROWSER_PET_EDITOR_SEXES }, age: integer(minAge, maxAge) }, ["name", "sex", "age"]) },
  { name: "pet_inspect", description: "Read one stage (default adult). Use anatomy for named groups of base ball IDs or colors for all coat pigments. Inspect balls, addBalls, moves, projections, whiskers, paint and lines in pages. total is the next ball ID. counts gives section lengths. eyes identifies iris edges and pupils. eyelids shows the definition, optional saved override and actual blink color.",
    inputSchema: object({ assetId, stage, section: { type: "string", enum: sections }, offset: integer(0, 65535), limit: integer(1, 128) }, ["assetId"]) },
  { name: "pet_poses", description: "List every numbered Basic Petz Editor clip for this pet. Pass nextOffset as offset for more clips. firstGlobalFrame is the species frame number at frame 0. Skip empty groups. Use pen_play for playback or choose frame 0 through frames-1 in pen_place, pet_measure, pet_views or pet_portrait.",
    inputSchema: object({ assetId, offset: integer(0, 65535), limit: integer(1, 128) }, ["assetId"]) },
  { name: "pet_edit", description: "Stage a separate copy. Use appearance for full coat swaps including blinks, irises, attachments and markings. Individual changes and eyelids apply last. Inspect both stages first. Use pet_portrait to refresh the saved picture.",
    inputSchema: object({ assetId, name, changes, eyelids: eyelidSchema, appearance: appearanceSchema }, ["assetId"]) },
];

function bounded(value, min, max, label) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(label + " must be an integer from " + min + " to " + max + ".");
  }
  return value;
}

// Win32 treats these as device names even before an extension and recognizes superscript 1, 2 and 3.
const reservedName = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9\u00b9\u00b2\u00b3]) *(?:\.|$)/i;

function petFilename(value) {
  if (!canStageBrowserFilename(value) || value.length > NATIVE_ADOPTED_PET_NAME_MAX ||
      /^[ .]|[ .]$|\.pet$/i.test(value) || reservedName.test(value)) {
    throw new Error("Choose a valid pet name without the file extension.");
  }
  return value + ".pet";
}

export function savedPetFilename(bytes) {
  return petFilename(browserStorageName(readLocalSavedPet(bytes).name));
}

function nameBytes(value) {
  petFilename(value);
  const bytes = Uint8Array.from(value, c => nativeAnsiByte(c.charCodeAt(0)));
  if (nativeAnsiText(bytes) !== value || bytes.some(b => !nativeAdoptionNameAllows(b))) {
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
  return sealPetCopy(copy, payloadOffset + payloadBytes + delta);
}

function inspect(asset, options) {
  if (asset?.kind !== "pet") throw new Error("Choose a staged .pet asset.");
  readLocalSavedPet(asset.bytes);
  return inspectPetAppearance(asset.bytes, options);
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
const textureKey = row => textureName(row).slice(0, -4).toUpperCase();

function fieldToken(lnz, id, field) {
  if (field === "outline") return outlineToken(lnz, id);
  const { section, row } = lnz.balls[id], added = section === "add ball";
  const column = { colorGroup: added ? 8 : 6, fuzz: added ? 7 : 3, outlineWidth: added ? 9 : 4 }[field];
  return column === undefined ? lnz.findBallToken(id, field) : lnz.sections.get(section)[row].tokens[column];
}

function describe(bytes, pet, { stage = "adult", section = "balls", offset = 0, limit = 64 }, textureDrafts) {
  bounded(offset, 0, 65535, "Offset");
  bounded(limit, 1, 128, "Limit");
  const lnz = inspectLnzFields(definition(bytes, pet, stage));
  const balls = section !== "balls" ? undefined : lnz.balls.slice(offset, offset + limit).map(({ id, section }) => {
    const row = { ball: id, section };
    for (const field of fields) {
      const token = fieldToken(lnz, id, field);
      if (token) row[field] = field === "color" || field === "outline" ? nativeDefinitionColor(token.value) : token.value;
    }
    return row;
  });
  const textures = (lnz.sections.get("texture list") ?? []).map((row, index) => {
    const name = textureName(row);
    return { index, name, mode: Number(row.text.split(/\s+/)[1]), assetId: textureDrafts?.[name.slice(0, -4).toUpperCase()] };
  });
  const [lid, group] = lnz.sections.get("256 eyelid color")?.[0]?.tokens ?? [];
  const color = lid ? nativeDefinitionColor(lid.value) : null, savedOverride = pet.appearance.eyelidOverride;
  const eyelids = { color, colorGroup: group?.value ?? null, savedOverride,
    effectiveColor: nativeCircleColor(savedOverride ?? color) };
  return { ...summary(pet, bytes), stage, offset, total: lnz.balls.length, textures, balls, eyelids,
    ...inspectAppearance(lnz, section, offset, limit, eyelids.effectiveColor) };
}

function checkLidFields(value, schema) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length ||
      Object.keys(value).some(key => !Object.hasOwn(schema.properties, key))) {
    throw new Error("Supply adult or juvenile eyelids with a color, colorGroup or both.");
  }
}

async function edited(bytes, pet, { changes, eyelids: lids, appearance }, get, textureDrafts) {
  if (lids !== undefined) {
    checkLidFields(lids, eyelidSchema);
    for (const value of Object.values(lids)) checkLidFields(value, lidFields);
  }
  if (changes !== undefined && (!Array.isArray(changes) || !changes.length || changes.length > 256)) {
    throw new Error("Supply 1 to 256 changes.");
  }
  const replacements = new Map();
  function forStage(stage) {
    if (!replacements.has(stage)) {
      const before = definition(bytes, pet, stage);
      replacements.set(stage, { stage, before, work: before, lnz: inspectLnzFields(before), edits: [] });
    }
    return replacements.get(stage);
  }
  if (appearance !== undefined) {
    checkAppearance(appearance);
    if (Object.keys(appearance).every(key => key === "stage")) throw new Error("Choose an appearance change.");
    const map = remapColors(appearance), textures = await linkedTextures(appearance, get);
    const changedSlots = new Set(textures.map(file => file.index)), retained = new Set();
    for (const stage of stages) {
      const selected = !appearance.stage || appearance.stage === "both" || appearance.stage === stage;
      const entry = selected ? forStage(stage) : null;
      if (textures.length) {
        // Both ages share the same bitmap directory. Every untouched slot must
        // keep its original binding, including an unlinked stock filename.
        const lnz = entry?.lnz ?? inspectLnzFields(definition(bytes, pet, stage));
        const rows = lnz.sections.get("texture list") ?? [];
        rows.forEach((row, index) => {
          if (!selected || !changedSlots.has(index)) retained.add(textureKey(row));
        });
      }
      if (!selected) continue;
      const lid = entry.lnz.sections.get("256 eyelid color")?.[0]?.tokens[0];
      const visible = nativeCircleColor(pet.appearance.eyelidOverride ?? (lid ? nativeDefinitionColor(lid.value) : null));
      if (map.has(visible)) lids = { ...lids, [stage]: { color: map.get(visible), ...lids?.[stage] } };
      entry.work = editAppearance(entry.before, entry.lnz, appearance, map, textures);
      entry.lnz = inspectLnzFields(entry.work);
    }
    if (textures.length) {
      for (const key of Object.keys(textureDrafts)) if (!retained.has(key)) delete textureDrafts[key];
      for (const { base, assetId } of textures) {
        if (retained.has(base) && textureDrafts[base] !== assetId) {
          throw new Error(base + ".bmp is still used by another slot. Use a distinct filename or replace all its slots together.");
        }
        textureDrafts[base] = assetId;
      }
    }
  }
  for (const { stage, ball, field, value } of changes ?? []) {
    const { lnz, edits } = forStage(stage);
    bounded(ball, 0, lnz.balls.length - 1, "Ball");
    if (!fields.includes(field)) throw new Error("Choose a ball field from the pet_edit schema.");
    const token = fieldToken(lnz, ball, field);
    if (!token) throw new Error("This ball has no editable " + field + ".");
    const textures = lnz.sections.get("texture list")?.length ?? 0;
    const range = {
      size: [lnz.balls[ball].section === "add ball" ? 1 : -128, 255],
      texture: [-1, Math.min(255, textures - 1)], outline: [-1, 255], colorGroup: [-1, NATIVE_COLOR_GROUP_COUNT - 1],
      color: [0, 255], fuzz: [0, 7], outlineWidth: [-1, 64],
    };
    bounded(value, ...range[field], field);
    if (field === "outlineWidth" && (value === 0 || value === 1) &&
        lnz.sections.get("eyes")?.[1]?.tokens.some(t => t.value === ball)) {
      throw new Error("Use iris outlineWidth -1 or 2 and up.");
    }
    if (field === "color" && lnz.overrideToken(ball, field)) {
      if (overrideColorIndex(value) !== value) throw new Error("This color override reserves that index.");
      edits.push({ token, value: overrideColorIndex(token.value) === value ? token.value : value });
    } else edits.push({ token, value });
  }
  if (appearance?.moves) {
    // During growth the native table holds every adult move plus each juvenile
    // move whose (ball, reference) pair is absent from the adult list.
    const keys = stage => (forStage(stage).lnz.sections.get("move") ?? []).map(({ tokens }) =>
      tokens[0].value + ":" + (tokens[4]?.value ?? tokens[0].value));
    const adult = keys("adult"), known = new Set(adult);
    if (adult.length + keys("juvenile").filter(key => !known.has(key)).length > 512) {
      throw new Error("The two stages exceed 512 moves during growth.");
    }
  }
  let clearOverride = false;
  if (lids !== undefined) {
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
  const result = replacePetLnz(bytes, [...replacements.values()].map(({ stage, before, work, edits }) =>
    ({ stage, before, after: changeLnzNumbers(work, edits) })));
  return clearOverride ? clearPetEyelidOverride(result) : result;
}

// The actor turns before projection, keeping markings and eyelids on the model. Petz calls the
// screen-plane rotation (XY) pitch and the vertical turn (YZ) roll. The pen uses the camera axes.
function penRotation(yaw, pitch, roll) {
  const turn = (degrees, axis) => normalizePetzAngle(Math.round(bounded(degrees, -360, 360, axis) * 256 / 360));
  const rotation = { yaw: turn(yaw, "Yaw"), pitch: turn(roll, "Roll"), roll: turn(pitch, "Pitch"), tilt: 0 };
  return rotation.yaw || rotation.pitch || rotation.roll ? rotation : null;
}

function frameBounds(model, frame) {
  bounded(frame, 0, model.frames.length - 1, "Frame");
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const { index, x, y } of projectModel(model, 0, 0, 1, frame)) {
    if (!ballVisibleAtFrame(model, index, frame)) continue;
    const r = model.frameRadii?.[frame][index] ?? model.balls[index].radius;
    left = Math.min(left, x - r); right = Math.max(right, x + r);
    top = Math.min(top, y - r); bottom = Math.max(bottom, y + r);
  }
  if (!Number.isFinite(right - left + bottom - top)) throw new Error("The pet has no visible balls in this frame.");
  return { left, right, top, bottom };
}

function frameCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  return canvas;
}

// The renderer anchors each frame at its own bottom center. Keep the whole
// clip in one coordinate system so jumps and turns retain their displacement.
function frameSurface(renderer, { width, height, nativeView }, poses) {
  const bounds = [...poses.values()].reduce((a, b) => ({
    left: Math.min(a.left, b.left), top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom),
  }));
  const w = Math.max(1, bounds.right - bounds.left), h = Math.max(1, bounds.bottom - bounds.top);
  const canvas = frameCanvas(width, height);
  const native = nativeView && frameCanvas(Math.min(1024, Math.max(80, Math.ceil(w) + 64)), Math.min(1024, Math.ceil(h) + 48));
  function draw(target, frame, viewScale) {
    const pose = poses.get(frame);
    const x = target.width / 2 + (pose.left + pose.right - bounds.left - bounds.right) * viewScale / 2;
    const y = target.height / 2 + (pose.bottom - (bounds.top + bounds.bottom) / 2) * viewScale;
    renderer.draw(target.getContext("2d"), frame, true, { x, y, viewScale });
  }
  return frame => {
    draw(canvas, frame, Math.min(4, (width - 16) / w, (height - 16) / h));
    if (native) draw(native, frame, Math.min(1, (native.width - 64) / w, (native.height - 48) / h));
    return { canvas, width, height, nativeView: native || undefined };
  };
}

// Measure the opaque silhouette at one game pixel per pixel, independent of
// fitted thumbnails, camera zoom and the translucent ground shadow.
function measureFrame(renderer, frame) {
  const { left, right, top, bottom } = frameBounds(renderer.model, frame);
  const width = Math.ceil(right - left) + 64, height = Math.ceil(bottom - top) + 48;
  if (width > 1024 || height > 1024) return null;
  const ctx = frameCanvas(width, height).getContext("2d");
  renderer.draw(ctx, frame, true, { x: width / 2, y: height - 24, viewScale: 1 });
  const { data } = ctx.getImageData(0, 0, width, height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] < 128) continue;
    const x = i % width, y = Math.floor(i / width);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) throw new Error("This frame has no visible pixels.");
  if (!x0 || !y0 || x1 === width - 1 || y1 === height - 1) throw new Error("The pose touches the preview edge.");
  return ctx.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

// Native ball sizes and positions round separately. Compare actual silhouettes
// without creating intermediate drafts. An oversized pose can still be shrunk.
export function fitPetHeight(scales, targetHeight, measure) {
  const factors = [scales.adult.points, scales.adult.balls, scales.juvenile.points, scales.juvenile.balls];
  let low = scaleFactor.minimum / Math.min(...factors), high = scaleFactor.maximum / Math.max(...factors);
  if (!(low > 0 && low <= high)) throw new Error("These proportions cannot fit the supported scale range.");
  let ratio = Math.min(high, Math.max(low, 1)), best;
  for (let i = 0; i < 10; i++) {
    const size = measure(ratio);
    if (size) {
      const { width, height } = size;
      if (!best || Math.abs(height - targetHeight) < Math.abs(best.height - targetHeight)) best = { width, height, ratio };
      if (height === targetHeight) break;
    }
    if (size && size.height < targetHeight) low = ratio;
    else high = ratio;
    if (high - low < 0.0001) break;
    ratio = size && i === 0 ? Math.min(high, Math.max(low, ratio * targetHeight / size.height)) : (low + high) / 2;
  }
  if (!best) throw new Error("The pose exceeds the 1024 pixel preview at every tested scale.");
  return best;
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

  async function stagedBreed(id) {
    if (typeof id !== "string" || !id) throw new Error("Choose a staged breed ID.");
    const draft = await context.get(id);
    if (!["cat", "dog", "pig", "bunny", "horse"].includes(draft?.kind) || draft.petz4) throw new Error("Choose a Petz 5 or Reframed breed.");
    if (draft.previewOnly) throw new Error("Custom breeds opened for preview only cannot be used to create pets.");
    const info = inspectCustomBreedFile(draft.name, draft.bytes);
    if (info.petz4 || info.animal !== draft.kind) throw new Error("Incompatible breed draft.");
    return { draft, info };
  }

  function templateFiles(draft) {
    return [draft, ...context.supportFor(draft)].map(item => {
      if (item !== draft && !["texture", "palette"].includes(item.kind)) throw new Error("Invalid staged breed support file.");
      return { folder: folders[item.kind], name: item.name, bytes: item.bytes.slice(),
        ...(item.transparentIndex === 253 ? { transparentIndex: 253 } : {}) };
    });
  }

  // A temporary breed is unmounted by the time the editor asks for a pose.
  // Its stock parent's provider still supplies the species animation library.
  async function previewBreed(pet, provider, breedDraft) {
    const linked = breedDraft && await stagedBreed(breedDraft);
    const petKind = localPetKind(pet.definitionPath, Number(pet.species === "dog"));
    const isHorse = linked ? linked.draft.kind === "horse" : petKind === "horse";
    const wantSpecies = isHorse ? "horse" : pet.species;
    const name = linked ? (isHorse ? linked.info.breedName : linked.info.parent.slice(0, -4)) : pet.breedName;
    const { breeds } = await provider.preview();
    const matches = breeds.filter(b => b.species === wantSpecies && b.name.toLowerCase() === name.toLowerCase());
    // A replacement may hide the draft's stock parent. The animation library
    // is shared by the species, while the draft supplies the breed resources.
    if ((linked || isHorse) && !matches.length) {
      const parent = breeds.find(b => b.species === wantSpecies);
      if (parent) return { breed: parent, draft: linked?.draft };
    }
    if (matches.length !== 1) throw new Error("The preview requires a built-in breed or a linked breed draft.");
    return { breed: matches[0], draft: linked?.draft };
  }

  async function poses(pet, { offset = 0, limit = 64 }, breedDraft) {
    bounded(offset, 0, 65535, "Offset");
    bounded(limit, 1, 128, "Limit");
    const provider = await editor(), { breed } = await previewBreed(pet, provider, breedDraft);
    const name = breed.species === "horse" ? "HORSE" : pet.species.toUpperCase();
    const answer = await provider.preview({ breed: breed.id, module: false, resources: [{ type: "BHD", name }] });
    const rowBytes = answer?.resources?.[0]?.bytes;
    const bytes = (breed.species === "horse" ? rowBytes?.[0] : undefined) ?? rowBytes?.[1];
    if (!bytes) throw new Error("No animation directory for this species.");
    const { groups, groupEnds } = decodeRawFrameDirectory(bytes);
    return { total: groups.length, ...(offset + limit < groups.length ? { nextOffset: offset + limit } : {}),
      poses: groups.slice(offset, offset + limit)
      .map((group, i) => ({ animation: offset + i, frames: group.length, firstGlobalFrame: groupEnds[offset + i] - group.length })) };
  }

  async function preparePreview(asset, provider, animation, palette, texture, textureIndex, stage) {
    const pet = inspect(asset, { savedColors: true }), definitions = previewDefinitions(pet);
    const { breed, draft } = await previewBreed(pet, provider, asset.breedDraft);
    const embedded = new Map();
    if (draft) for (const row of readBreedModule(draft.bytes).resources) {
      if (row.type === "BMP") embedded.set(row.name.toUpperCase(), draft.bytes.subarray(row.offset, row.offset + row.size));
    }
    let paletteOverride = null;
    if (palette) {
      if (palette.kind !== "palette") throw new Error("Choose a staged palette.");
      const table = readPaletteFile(palette.bytes);
      paletteOverride = Array.from({ length: 256 }, (_, i) => "#" + [2, 1, 0]
        .map(channel => table[4 * i + channel].toString(16).padStart(2, "0")).join(""));
    }
    // The renderer takes materials and markings from its adult definition. For an explicit
    // stage, use that definition for both endpoints to preview its geometry and colors together.
    const selected = stage ?? "adult";
    let adult = definitions[selected], slot = "PEN_TEXTURE";
    const lnz = inspectLnzFields(encodeLnzText(adult));
    const rows = lnz.sections.get("texture list") ?? [];
    const names = rows.map(textureKey);
    if (texture) {
      if (texture.kind !== "texture") throw new Error("Choose a staged texture.");
      if (!rows.length) throw new Error("This pet has no texture slots.");
      const row = rows[bounded(textureIndex, 0, rows.length - 1, "Texture index")];
      // Different indices may share a BMP with different remap modes. Give only the chosen row a preview name.
      for (let i = 1; names.includes(slot); i++) slot = "PEN_TEXTURE" + i;
      names[textureIndex] = slot;
      adult = adult.slice(0, row.start) + row.sourceText.replace(/^\s*\S+/, slot + ".bmp") + adult.slice(row.end);
    }
    const transparent = new Set();
    const models = createPreviewModels(async request => {
      const answer = await provider.preview(draft ? { ...request, module: false } : request);
      if (!answer?.resources || (!draft && !texture && !asset.textureDrafts)) return answer;
      const resources = await Promise.all(answer.resources.map(async row => {
        if (row.type !== "BMP") return row;
        const linked = asset.textureDrafts?.[row.name];
        const source = texture && row.name === slot ? texture : linked ? await context.get(linked, "texture") : null;
        if (!source) {
          if (!draft) return row;
          const bmp = embedded.get(row.name);
          return { ...row, bytes: bmp ? [bmp] : [null, ...row.bytes.slice(1)] };
        }
        if (source.transparentIndex === 253) transparent.add(row.name);
        return { ...row, bytes: [source.bytes] };
      }));
      return { ...answer, resources, module: draft?.bytes ?? answer.module };
    }, { paletteOverride });
    const { base, pixels, textureSources, nativePasses } = await models.load({ breed, adult,
      juvenile: stage ? adult : definitions.juvenile, animation });
    if (transparent.size) for (const [key, image] of pixels) {
      const [index, color] = key.split(":").map(Number);
      if (!transparent.has(names[index])) continue;
      const source = textureSources.get(index);
      source.transparentIndex = 253; // Shading builds more tiles from the indexed source.
      const { indices, remaps } = source;
      for (let i = 0; i < indices.length; i++) {
        if (remaps[(color - 10) * 256 + indices[i]] === 253) image.data[4 * i + 3] = 0;
      }
    }
    if (texture && !textureSources.has(textureIndex)) throw new Error("This texture index is unused by the pet's appearance.");
    return { base, pixels, textureSources, nativePasses, pet, bodyFatness: savedBodyFatness(asset.bytes, pet) };
  }

  async function preparePet(asset, { animation = 0, frame = 0, globalFrame, eyeClosure = 20,
    pose = {}, depthOrder = true, shading = true,
    yaw = 0, pitch = 0, roll = 0, palette = null, texture = null, textureIndex = 0, stage } = {}) {
    if (stage !== undefined && !stages.includes(stage)) throw new Error("Choose adult or juvenile.");
    bounded(animation, 0, 65535, "Animation");
    bounded(eyeClosure, 0, 100, "Eye closure");
    const view = penRotation(yaw, pitch, roll);
    const actorRotation = pose.actorRotation ? { ...pose.actorRotation } : view;
    if (view && pose.actorRotation) {
      for (const axis of ["yaw", "pitch", "roll"]) actorRotation[axis] = normalizePetzAngle(actorRotation[axis] + view[axis]);
    }
    const provider = await editor();
    if (!preview || preview.asset !== asset || preview.provider !== provider || preview.animation !== animation ||
        preview.stage !== stage || preview.palette !== palette || preview.texture !== texture || preview.textureIndex !== textureIndex) {
      const entry = { asset, provider, animation, palette, texture, textureIndex, stage };
      entry.ready = preparePreview(asset, provider, animation, palette, texture, textureIndex, stage).catch(error => {
        if (preview === entry) preview = null;
        throw error;
      });
      preview = entry;
    }
    const { base, pixels, pet, textureSources, nativePasses, bodyFatness } = await preview.ready;
    bounded(frame, 0, base.frames.length - 1, "Frame");
    const id = base.resourceFrameIds[frame];
    if (globalFrame !== undefined && globalFrame !== id) {
      throw Error(`Animation ${animation} frame ${frame} for this ${pet.species} requires globalFrame ${id}.`);
    }
    const passes = pose.headRotation || depthOrder || shading ? nativePasses() : null;
    if (pose.headRotation && passes.headRotation.pivot === null) throw Error("This pet has no neck pivot for head rotation.");
    const eyelids = pose.eyelids ?? { leftClosure: eyeClosure, rightClosure: eyeClosure, leftSlant: 10, rightSlant: 10 };
    const age = stage === "juvenile" ? minAge : stage === "adult" ? maxAge : pet.biorhythms[8].value;
    function renderer(ratio = 1) {
      const scaled = ({ points, balls }) => ({ points: roundedScale(points, ratio), balls: roundedScale(balls, ratio) });
      const adult = scaled(base.ageScales.adult), juvenile = scaled(base.ageScales.juvenile);
      const model = { ...base, ...passes, scales: adult, ageScales: { ...base.ageScales, adult, juvenile } };
      return individualRenderer(model, pixels, age, bodyFatness, null,
        { eyelids, actorRotation, headRotation: pose.headRotation, gaze: pose.gaze,
          depthOrder, shading, textureSources, furSeed: pet.lnzVariationSeed });
    }
    return { renderer, pet, scales: base.ageScales, globalFrame: id, firstGlobalFrame: base.resourceFrameIds[0] };
  }

  async function renderPet(asset, { width = 256, height = 256, nativeView = false, frame = 0, ...options } = {}) {
    bounded(width, 32, 1024, "Width"); bounded(height, 32, 1024, "Height");
    const prepared = await preparePet(asset, { ...options, frame }), renderer = prepared.renderer();
    try {
      const draw = frameSurface(renderer, { width, height, nativeView }, new Map([[frame, frameBounds(renderer.model, frame)]]));
      const { canvas, ...image } = draw(frame);
      return { ...image, globalFrame: prepared.globalFrame, rgba: canvas.getContext("2d").getImageData(0, 0, width, height).data, ...summary(prepared.pet, asset.bytes) };
    } finally { renderer.dispose(); }
  }

  async function prepareClip(asset, options) {
    const prepared = await preparePet(asset, options), renderer = prepared.renderer();
    try {
      const frames = renderer.model.frames.length;
      const poses = new Map(renderer.model.frames.map((_, frame) => [frame, frameBounds(renderer.model, frame)]));
      return { frames, firstGlobalFrame: prepared.firstGlobalFrame, draw: frameSurface(renderer, options, poses), dispose: () => renderer.dispose() };
    } catch (error) { renderer.dispose(); throw error; }
  }

  async function measurePet(asset, { frame = 0, ...options }, targetHeight) {
    const { renderer, scales, globalFrame } = await preparePet(asset, { ...options, frame });
    function measure(ratio) {
      const instance = renderer(ratio);
      try { return measureFrame(instance, frame); } finally { instance.dispose(); }
    }
    if (targetHeight !== undefined) return fitPetHeight(scales, targetHeight, measure);
    const image = measure(1);
    if (!image) throw new Error("The native pose exceeds the 1024 pixel preview.");
    // ImageData exposes its size and pixels through prototype getters.
    return { width: image.width, height: image.height, data: image.data, globalFrame };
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
    let bytes, textureDrafts, source, custom;
    if (tool === "pet_create") {
      const encoded = nameBytes(args.name);
      const { breed, breedAssetId, age, sex } = args;
      if ((breed === undefined) === (breedAssetId === undefined)) throw new Error("Choose exactly one breed index or breedAssetId.");
      if (breed !== undefined) bounded(breed, 0, 65535, "Breed");
      bounded(age, minAge, maxAge, "Age");
      if (!BROWSER_PET_EDITOR_SEXES.includes(sex)) throw new Error("Choose male or female.");
      if (breedAssetId !== undefined) {
        if (context.target === "petz4") throw new Error("Petz 4 generation requires an installed breed index.");
        custom = await stagedBreed(breedAssetId);
        source = { breedDraft: breedAssetId, paletteDraft: custom.draft.paletteDraft };
      }
      const answer = await (await editor()).template(custom
        ? { draftFiles: templateFiles(custom.draft), age, sex } : { breed, age, sex });
      if (!answer.made) throw new Error("Cannot generate this pet (" + (answer.refused?.code ?? "game busy") + ").");
      readLocalSavedPet(answer.made.bytes);
      bytes = renamed(answer.made.bytes, encoded);
    } else {
      if (typeof args.assetId !== "string" || !args.assetId) throw new Error("Choose a staged pet ID.");
      const asset = await context.get(args.assetId), pet = inspect(asset);
      if (tool === "pet_inspect") return { ...describe(asset.bytes, pet, args, asset.textureDrafts),
        ...(asset.breedDraft ? { breedAssetId: asset.breedDraft } : {}) };
      if (tool === "pet_poses") return poses(pet, args, asset.breedDraft);
      textureDrafts = { ...asset.textureDrafts };
      source = asset;
      const appearance = args.changes !== undefined || args.eyelids !== undefined || args.appearance !== undefined;
      if (args.name === undefined && !appearance) throw new Error("Provide a new name or appearance changes.");
      bytes = appearance ? await edited(asset.bytes, pet, args, context.get, textureDrafts) : asset.bytes;
      if (args.name !== undefined) bytes = renamed(bytes, nameBytes(args.name));
    }
    const pet = inspect({ kind: "pet", bytes });
    if (custom) {
      if (pet.species !== custom.info.species || pet.breedName.toLowerCase() !== custom.info.breedName.toLowerCase()) {
        throw new Error("The generated pet did not use the staged breed.");
      }
      if (custom.draft.textureDrafts) {
        const used = new Set(stages.flatMap(stage =>
          (inspectLnzFields(definition(bytes, pet, stage)).sections.get("texture list") ?? []).map(textureKey)));
        textureDrafts = Object.fromEntries(Object.entries(custom.draft.textureDrafts).filter(([key]) => used.has(key)));
      }
    }
    return context.stage({ kind: "pet", name: petFilename(pet.name), bytes,
      ...(source?.breedDraft ? { breedDraft: source.breedDraft } : {}),
      ...(textureDrafts && Object.keys(textureDrafts).length ? { textureDrafts } : {}),
      ...(source?.clothingDrafts ? { clothingDrafts: source.clothingDrafts } : {}),
      ...(source?.paletteDraft ? { paletteDraft: source.paletteDraft } : {}),
      ...(source?.soundDraft ? { soundDraft: source.soundDraft } : {}) });
  }
  return { tools, call, renderPet, prepareClip, measurePet, clearPreview };
}
