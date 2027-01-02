import { poseFields } from "./editor-pose.js";
import { localPetKind } from "../../web/petz/browser-local-pet-files.js";
import { readBrowserPetSoundFolder } from "../../web/petz/browser-pet-sounds.js";
import { readLocalSavedPet } from "../../web/petz/browser-rehoming-pet-file.js";
import { appendRows } from "../../web/petz/editor/ball-editor.js";
import { changeLnzNumbers, inspectLnzFields } from "../../web/petz/editor/lnz-fields.js";
import { decodeLnzText, encodeLnzText } from "../../web/petz/editor/lnz-text.js";
import { BEHAVIOR_TRAIT_NAMES } from "../../web/petz/goal-selection.js";
import { inspectPetAppearance, inspectPetBehavior, replacePetLnz, sealPetCopy } from "../../web/petz/pet-save.js";
import { paletteFileName, readPaletteFile } from "../../web/shared/browser-palette-file.js";

// The visual editor's seven controls. An absent section starts with the defaults
// from native-lnz-construction.js, including the balance row for head and feet.
const scaleShape = ["Default Scales", ["bodyScale", "ballScale"], [100, 130]];
const shapes = [
  ["Head Enlargement", ["head"], [100, 0]],
  ["Ear Extension", ["ears"], [100]],
  ["Feet Enlargement", ["feet"], [100, 0]],
  ["Leg Extension", ["frontLegs", "hindLegs"], [0, 0]],
  scaleShape,
];
const stages = ["adult", "juvenile"];
const scaleStages = [...stages, "both"];
const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const object = properties => ({ type: "object", properties, additionalProperties: false, minProperties: 1 });
// Newborns subtract up to 24 from each factor. Limit edits to twice the neutral
// factor (256) because the game caps individual ball radii at 64 pixels.
export const scaleFactor = integer(25, 512);
// An exact half, such as 29% of 150, can land one float below the tie.
export function roundedScale(value, ratio) {
  const scaled = value * ratio;
  return Math.round(scaled + scaled * Number.EPSILON);
}
const proportions = object(Object.fromEntries(shapes.flatMap(([, keys]) =>
  keys.map(key => [key, key.endsWith("Legs") ? integer(-50, 100) : key.endsWith("Scale") ? scaleFactor : integer(25, 200)]))));
const personality = object(Object.fromEntries(BEHAVIOR_TRAIT_NAMES.map(key => [key, integer(0, 100)])));
const id = { type: "string", minLength: 1 };
const tools = [
  { name: "pet_traits",
    description: "Read the two life stages' proportions, voice paths, palette, needs and saved personality. bodyScale and ballScale are native factors in units of 1/256. A categorical trait cannot be set as a number.",
    inputSchema: { ...object({ assetId: id }), required: ["assetId"] } },
  { name: "pet_scale",
    description: "Stage a resized pet copy, or pass replace: true to update this pet draft in place. Supply percent (200 doubles body and ball factors) or height in game pixels (e.g. 330). Height fits the chosen pose and reports the measured result. Defaults to both stages measured at saved age. Choose adult or juvenile to edit and measure one stage. Factors round to 25–512 and large balls can reach the game radius cap. Check with pet_measure.",
    inputSchema: { ...object({ ...poseFields, assetId: id, percent: integer(25, 300), height: integer(1, 768),
      stage: { type: "string", enum: scaleStages, default: "both" }, animation: integer(0, 65535), frame: integer(0, 65535),
      yaw: integer(-360, 360), pitch: integer(-360, 360), roll: integer(-360, 360),
      replace: { type: "boolean", description: "Update this pet draft in place instead of staging a new copy." } }),
      required: ["assetId"], oneOf: [{ required: ["percent"] }, { required: ["height"] }] } },
  { name: "pet_set_traits",
    description: "Stage a copy, or pass replace: true to update this pet draft in place. Change adult and juvenile proportions independently. Head, ears and feet use percentages. Legs use offsets. bodyScale and ballScale use absolute native factors in units of 1/256. Use pet_scale for a relative change. Set numeric personality bases by name, preserving modifiers and inherited genes. soundId links a matching voice to both stages. paletteId sets the adult [Palette] used at all ages. Export the linked files with the pet.",
    inputSchema: { ...object({ assetId: id, adult: proportions, juvenile: proportions, personality, soundId: id, paletteId: id,
      replace: { type: "boolean", description: "Update this pet draft in place instead of staging a new copy." } }),
      required: ["assetId"], minProperties: 2 } },
];

function check(value, schema) {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length < schema.minProperties) {
    throw new Error("Supply a pet and at least one change for each edited section.");
  }
  for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) throw new Error("Missing " + key + ".");
  for (const [key, input] of Object.entries(value)) {
    if (!Object.hasOwn(schema.properties, key)) throw new Error("Unknown pet trait or argument: " + key);
    const field = schema.properties[key];
    if (field.type === "object") check(input, field);
    if (field.type === "string" && (typeof input !== "string" || !input)) throw new Error("Choose a staged draft for " + key + ".");
    if (field.type === "boolean" && typeof input !== "boolean") throw new Error("Expected a boolean for " + key + ".");
    if (field.type === "integer" && (!Number.isInteger(input) || input < field.minimum || input > field.maximum)) {
      throw new Error(key + " must be an integer from " + field.minimum + " to " + field.maximum + ".");
    }
  }
}

function traits(asset, pet) {
  const result = { soundId: asset.soundDraft, paletteId: asset.paletteDraft, sounds: {},
    needs: Object.fromEntries(pet.biorhythms.map(row => [row.name, row.value])),
    personality: Object.fromEntries(pet.behavior.traits.map(row =>
      [row.name, { base: row.base, modifier: row.modifier, categorical: row.flag12 !== 0 }])) };
  for (const stage of stages) {
    const { offset, byteLength } = pet.appearance[stage];
    const { sections } = inspectLnzFields(asset.bytes.subarray(offset, offset + byteLength));
    result[stage] = {};
    for (const [title, keys, defaults] of shapes) {
      const rows = sections.get(title.toLowerCase());
      keys.forEach((key, i) => { result[stage][key] = rows?.[i]?.tokens[0]?.value ?? defaults[i]; });
    }
    result.sounds[stage] = sections.get("sounds")?.[0]?.text ?? null;
    if (stage === "adult") result.palette = sections.get("palette")?.[0]?.text ?? null;
  }
  return result;
}

function voicePath(asset, pet) {
  if (asset?.kind !== "sound") throw new Error("Choose a staged sound pack.");
  const species = localPetKind(pet.definitionPath, Number(pet.species === "dog"));
  const dog = species === "dog" || species === "pig", folder = asset.name.slice(0, -8);
  const clips = readBrowserPetSoundFolder(asset.bytes), { list } = clips;
  const root = dog ? "\\ptzfiles\\dog\\" : "\\ptzfiles\\cat\\";
  if (!list || !/^[a-z0-9][a-z0-9_-]*$/i.test(folder) || !/^[a-z0-9_-]*snd\.txt$/i.test(list.name) ||
      list.path !== (root + folder + "\\" + list.name).toLowerCase()) {
    throw new Error("Choose a " + (dog ? "dog" : "cat") + " voice with a matching sound list and a simple folder name.");
  }
  const names = new Set(clips.map(clip => clip.name.toLowerCase()));
  for (const row of list.rows) {
    if (!names.has(row.split("\\").pop().toLowerCase())) throw new Error("Missing recording for " + row + ".");
  }
  // Reframed normalizes both Resource and ptzfiles. Retail voice bundles use Resource.
  return "\\Resource\\" + (dog ? "Dogz" : "Catz") + "\\" + folder + "\\" + list.name;
}

function paletteStem(asset) {
  if (asset?.kind !== "palette") throw new Error("Choose a staged palette.");
  const stem = paletteFileName(asset.name);
  if (/[;#\[\]]/.test(stem)) throw new Error("Choose a palette name without LNZ punctuation.");
  readPaletteFile(asset.bytes);
  return stem;
}

function setReference(text, title, value) {
  const rows = inspectLnzFields(encodeLnzText(text)).sections.get(title.toLowerCase());
  if (!rows?.length) return appendRows(text, title, [value]);
  if (rows.length !== 1) throw new Error("Expected a single [" + title + "] reference.");
  const row = rows[0], at = row.start + row.sourceText.indexOf(row.text);
  return text.slice(0, at) + value + text.slice(at + row.text.length);
}

function adjust(before, { values = {}, voice, palette, ratio }) {
  const lnz = inspectLnzFields(before), edits = [], additions = [];
  if (ratio !== undefined) {
    const [title, keys, defaults] = scaleShape, section = title.toLowerCase();
    const rows = lnz.sections.get(section);
    values = Object.fromEntries(keys.map((key, i) => {
      const value = rows?.length ? lnz.token(section, i, 0).value : defaults[i];
      if (!Number.isInteger(value)) throw new Error("Expected a whole number in [Default Scales].");
      return [key, roundedScale(value, ratio)];
    }));
    check(values, proportions);
  }
  for (const [title, keys, defaults] of shapes) {
    if (!keys.some(key => Object.hasOwn(values, key))) continue;
    const rows = lnz.sections.get(title.toLowerCase());
    if (!rows?.length) {
      additions.push([title, defaults.map((n, i) => values[keys[i]] ?? n)]);
      continue;
    }
    if (rows.length !== defaults.length) throw new Error("Unexpected row count in [" + title + "].");
    keys.forEach((key, i) => {
      if (Object.hasOwn(values, key)) edits.push({ token: lnz.token(title.toLowerCase(), i, 0), value: values[key] });
    });
  }
  let text = edits.length ? decodeLnzText(changeLnzNumbers(before, edits)) : lnz.text;
  for (const [title, rows] of additions) text = appendRows(text, title, rows);
  if (voice) text = setReference(text, "Sounds", voice);
  if (palette) text = setReference(text, "Palette", palette);
  return encodeLnzText(text);
}

export function scaledPetBytes(bytes, ratio, stage = "both") {
  if (!Number.isFinite(ratio) || ratio <= 0) throw new Error("Choose a positive size ratio.");
  if (!scaleStages.includes(stage)) throw new Error("Choose adult, juvenile or both.");
  const { appearance } = inspectPetAppearance(bytes);
  return replacePetLnz(bytes, (stage === "both" ? stages : [stage]).map(stage => {
    const { offset, byteLength } = appearance[stage];
    const before = bytes.subarray(offset, offset + byteLength);
    return { stage, before, after: adjust(before, { ratio }) };
  }));
}

export function createTraitTools(context) {
  async function call(name, args) {
    const tool = tools.find(item => item.name === name);
    if (!tool || !args?.assetId) throw new Error("Choose a staged pet.");
    check(args, tool.inputSchema);
    const asset = await context.get(args.assetId, "pet");
    if (asset?.kind !== "pet") throw new Error("Choose a staged pet.");
    readLocalSavedPet(asset.bytes);
    if (name === "pet_scale") {
      const { assetId, stage = "both", percent, height, replace = false, ...pose } = args;
      if ((percent === undefined) === (height === undefined)) throw new Error("Choose either percent or height.");
      if (percent !== undefined && Object.keys(pose).length) throw new Error("Pose options require a target height.");
      const measured = height === undefined ? null : await context.measurePet(asset, {
        ...pose, stage: stage === "both" ? undefined : stage, eyeClosure: 0,
        palette: asset.paletteDraft ? await context.get(asset.paletteDraft, "palette") : null,
      }, height);
      const bytes = scaledPetBytes(asset.bytes, measured?.ratio ?? percent / 100, stage);
      readLocalSavedPet(bytes);
      const next = { ...asset, bytes };
      const result = replace ? (() => {
        if (!context.replace) throw new Error("In-place draft replacement is unavailable.");
        return context.replace(assetId, next);
      })() : context.stage(next);
      return measured ? { ...result, targetHeight: height, ...measured } : result;
    }
    const pet = inspectPetBehavior(asset.bytes);
    if (name === "pet_traits") return traits(asset, pet);

    if (!args.adult && !args.juvenile && !args.personality && !args.soundId && !args.paletteId) {
      throw new Error("Supply a pet and at least one trait, proportion, voice or palette change.");
    }
    const draft = { ...asset };
    if (args.personality) {
      // Match Cheat Options set-trait. writeDataValue stores field4 first.
      // Keep the neighboring fields, temporary modifiers and genome unchanged.
      const copy = new Uint8Array(asset.bytes), view = new DataView(copy.buffer);
      for (const row of pet.behavior.traits) {
        if (!Object.hasOwn(args.personality, row.name)) continue;
        if (row.flag12 !== 0) throw new Error(row.name + " is categorical and cannot be set numerically.");
        view.setInt32(row.offset, args.personality[row.name], true);
      }
      draft.bytes = sealPetCopy(copy, pet.payloadOffset + pet.payloadBytes);
    }

    const voice = args.soundId && voicePath(await context.get(args.soundId, "sound"), pet);
    const palette = args.paletteId && paletteStem(await context.get(args.paletteId, "palette"));
    if (voice) draft.soundDraft = args.soundId;
    if (palette) draft.paletteDraft = args.paletteId;
    const replacements = [];
    for (const stage of stages) {
      const color = stage === "adult" ? palette : undefined;
      if (!args[stage] && !voice && !color) continue;
      const { offset, byteLength } = pet.appearance[stage];
      const before = draft.bytes.subarray(offset, offset + byteLength);
      replacements.push({ stage, before, after: adjust(before, { values: args[stage], voice, palette: color }) });
    }
    if (replacements.length) draft.bytes = replacePetLnz(draft.bytes, replacements);
    readLocalSavedPet(draft.bytes);
    if (args.replace === true) {
      if (!context.replace) throw new Error("In-place draft replacement is unavailable.");
      return context.replace(args.assetId, draft);
    }
    return context.stage(draft);
  }
  return { tools, call };
}
