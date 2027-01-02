import { CUSTOM_BREED_LIMITS, readBreedModule, matchBreedProgram, lnzSections } from "../custom-breed-file.js";
import { inspectReframedBreed, isReframedBreedBytes } from "../reframed-breed-format.js";
import { isZipBytes, readReframedZip } from "../../shared/reframed-package-zip.js";
import { PETZ_SPECIES } from "../species.js";
import { PALETTE_FILE_LIMITS, isReframedPaletteJsonBytes, readActPalette, readPaletteFile } from "../../shared/browser-palette-file.js";
import { previewDefinition, previewTextureList, validateTextureBitmap } from "../editor/preview-model.js";

const MiB = 1024 * 1024;
export class HexFileError extends Error {}

async function read(file, limit, decode, hint) {
  try {
    if (file.size > 0 && file.size <= limit) return decode(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof HexFileError) throw error;
  }
  throw new HexFileError("Couldn’t read " + file.name + ". " + hint);
}

function paletteColors(bytes) {
  const table = readPaletteFile(bytes);
  return Array.from({ length: 256 }, (_, i) => "#" + [2, 1, 0]
    .map(channel => table[i * 4 + channel].toString(16).padStart(2, "0")).join(""));
}

// The save already has its individual definitions. Only read the breed's
// pictures, palette declaration and stock parent. Never install the module.
function breedPictures(file, bytes, species) {
  if (isReframedBreedBytes(bytes)) {
  const desc = inspectReframedBreed(file.name, bytes);
  if (desc.species !== species && !(desc.animal === "horse" && species === "cat")) {
    throw new HexFileError("Remove " + file.name + " or choose a breed file for this " + species + ".");
  }
    const pictures = new Map();
    if (isZipBytes(bytes)) {
      const entries = readReframedZip(bytes);
      for (const [path, entryBytes] of entries) {
        const m = /^bitmaps\/([^/]+)\.bmp$/i.exec(path);
        if (m) pictures.set(m[1].toUpperCase(), entryBytes);
      }
    } else {
      const doc = JSON.parse(new TextDecoder().decode(bytes));
      for (const [name, entry] of Object.entries(doc.bitmaps ?? {})) {
        const b64 = typeof entry === "string" ? entry : entry.base64;
        pictures.set(name.toUpperCase(), Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
      }
    }
    return { bytes, parent: desc.parent.slice(0, -4), pictures, palette: desc.palette };
  }
  const module = readBreedModule(bytes);
  const { parent } = matchBreedProgram(module, bytes);
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!parent.name.endsWith("." + species) || !PETZ_SPECIES.some(s => s.extension === ext && s.engine === species)) {
    throw new HexFileError("Remove " + file.name + " or choose a breed file for this " + species + ".");
  }
  const pictures = new Map();
  let adult, total = 0;
  for (const { type, name, offset, size } of module.resources) {
    if (type !== "BMP" && type !== "LNZ") continue;
    if ((total += size) > CUSTOM_BREED_LIMITS.packetBytes) throw new HexFileError("This breed’s pictures and LNZ files are over the 16 MB limit.");
    const data = bytes.subarray(offset, offset + size);
    if (type === "BMP") {
      const key = name.toUpperCase();
      if (pictures.has(key)) throw new HexFileError("The breed has two pictures named " + name + ".");
      pictures.set(key, data);
    } else if (!adult) {
      const sections = lnzSections(data);
      if (sections.has("ballz info")) adult = sections;
    }
  }
  if (!adult) throw new HexFileError("This breed is missing its adult LNZ.");
  return { bytes, parent: parent.name.slice(0, -4), pictures, palette: adult.get("palette")?.[0] };
}

export async function playerHex(
  { adult, species, furSeed },
  { breed, palette, textures = [], texturedIrises, enableTransparency },
  { keepAllTextures = false, suppressPaletteNotice = false } = {},
) {
  const files = [breed, palette, ...textures].filter(Boolean);
  if (files.length > 64 || files.reduce((size, file) => size + file.size, 0) > 32 * MiB) {
    throw new HexFileError("Choose up to 64 hex files, with a combined size of 32 MB or less.");
  }
  const definition = previewDefinition(adult, "adult", species, { loose: true, seed: furSeed });
  const names = new Set(previewTextureList(definition, { looseTextures: true, loose: true }).map(row => row.name).filter(Boolean));
  const custom = breed && await read(breed, CUSTOM_BREED_LIMITS.fileBytes,
    bytes => breedPictures(breed, bytes, species), "Use a Petz breed file no larger than 4 MB.");
  const paletteOverride = palette && await read(palette, PALETTE_FILE_LIMITS.fileBytes, bytes => {
    if (/\.(?:bmp|palette\.json)$/i.test(palette.name) || isReframedPaletteJsonBytes(bytes)) return paletteColors(bytes);
    if (/\.act$/i.test(palette.name)) {
      const table = readActPalette(bytes);
      return Array.from({ length: 256 }, (_, i) => "#" + [2, 1, 0]
        .map(channel => table[i * 4 + channel].toString(16).padStart(2, "0")).join(""));
    }
    throw new HexFileError("Choose a .palette.json, .bmp, or .act file for the palette.");
  }, "Use a Reframed .palette.json file, an 8-bit Windows BMP with all 256 colors, or a 256-color .act palette.");

  const notices = [];
  const requested = definition.get("palette")?.[0] || custom?.palette;
  if (requested && !paletteOverride && !suppressPaletteNotice) {
    notices.push("Add " + requested.replace(/\.bmp$/i, "") + ".bmp under Hex options to use your pet’s own colors.");
  }

  // Explicit choices override embedded and shared bitmaps by basename.
  const pictures = custom?.pictures ? new Map(custom.pictures) : new Map();
  const uploadedByStem = new Map();
  const selected = new Set(), unused = [];
  for (const file of textures) {
    if (!/\.bmp$/i.test(file.name)) throw new HexFileError("Choose .bmp files for textures.");
    const key = file.name.slice(0, -4).toUpperCase();
    if (selected.has(key)) throw new HexFileError("Two textures have the name " + file.name + ". Choose just one.");
    selected.add(key);
    if (!names.has(key) && !keepAllTextures) {
      unused.push(file.name);
      continue;
    }
    const validated = await read(file, 4 * MiB,
      bytes => validateTextureBitmap(bytes),
      "Use an uncompressed 8-bit or 24-bit Windows BMP up to 1024 × 1024 pixels.");
    pictures.set(key, validated);
    uploadedByStem.set(key, file.name);
    if (!names.has(key)) unused.push(file.name);
  }
  if (unused.length && !keepAllTextures) {
    notices.push("This pet doesn’t use " + unused.join(", ") + ".");
  }
  return {
    names,
    custom,
    pictures,
    uploadedByStem,
    requestedPalette: requested || "",
    notices,
    paletteOverride,
    texturedIrises,
    enableTransparency,
  };
}
