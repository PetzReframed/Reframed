import { checkLocalFile, loadLocalBreedTools } from "../petz/browser-local-files-types.js";
import { rehomingFileReferences } from "../petz/browser-rehoming-files.js";
import { readRehomingPet } from "../petz/browser-rehoming-pet-file.js";
import { NATIVE_BREED_CODE_EVIDENCE } from "../petz/native-breed-code-evidence.js";

const MiB = 1024 * 1024;
const limits = { catz: 4 * MiB, dogz: 4 * MiB, textures: 54 + 3 * MiB, palettes: 8 * MiB, sounds: 32 * MiB };

function encode(bytes) {
  if (bytes.toBase64) return bytes.toBase64();
  // Each block except the last is a multiple of three, so only the end has padding.
  const parts = [];
  for (let i = 0; i < bytes.length; i += 24576) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  }
  return parts.join("");
}

export async function prepareUpload(fileList) {
  const selected = Array.from(fileList ?? []);
  const pets = selected.filter(file => /\.pet$/i.test(file.name));
  if (pets.length !== 1) throw Error("Choose one .pet file together with any custom files it needs.");
  const [pet] = pets;
  if (!pet.size || pet.size > MiB) throw Error("Choose a nonempty .pet file up to 1 MiB.");
  const companions = selected.filter(file => file !== pet);
  if (companions.length > 64 || companions.reduce((total, file) => total + file.size, 0) > 32 * MiB) {
    throw Error("Choose up to 64 companion files totaling at most 32 MiB.");
  }
  const bytes = new Uint8Array(await pet.arrayBuffer());
  readRehomingPet(bytes);
  const refs = rehomingFileReferences(bytes);
  const files = [], seen = new Set();
  for (const file of companions) {
    const lower = file.name.toLowerCase();
    const extension = lower.slice(lower.lastIndexOf("."));
    const name = file.name.slice(0, -extension.length) + extension;
    // An indexed bitmap can also be a palette. Both saved life stages list their loose textures.
    let folder;
    if (extension === ".cat" || extension === ".dog") {
      if (lower !== refs.name) throw Error("The breed file must match the pet's saved breed.");
      folder = refs.folder;
    } else if (extension === ".bmp") {
      folder = refs.textures.has(lower) ? "textures" : "palettes";
    } else if (extension === ".pzsound") {
      folder = "sounds";
    } else {
      throw Error("Choose .cat, .dog, .bmp or .pzsound files alongside your pet.");
    }
    if (!file.size || file.size > limits[folder]) throw Error("A companion file is empty or too large.");
    const key = folder === "textures" ? lower : folder;
    if (seen.has(key)) throw Error("Choose one breed, one palette, one sound pack and distinct textures.");
    seen.add(key);
    const data = new Uint8Array(await file.arrayBuffer());
    if (folder === "catz" || folder === "dogz" || folder === "palettes") await loadLocalBreedTools();
    const { info } = checkLocalFile(folder, name, data);
    if (folder === "textures" && (info.bits !== 8 || info.width > 256 || info.height > 256)) {
      throw Error("Choose 8-bit BMP textures up to 256 by 256 pixels for Petz Reframed Online.");
    }
    files.push({ folder, name, data: encode(data) });
  }
  if (["catz", "dogz"].includes(refs.folder) && !seen.has(refs.folder) &&
      !NATIVE_BREED_CODE_EVIDENCE.some(row => row.name.toLowerCase() === refs.name)) {
    throw Error("Select the matching custom breed file together with this pet.");
  }
  return { pet: encode(bytes), files };
}
