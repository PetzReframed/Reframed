import { resourceBreed } from "./individual-model.js";

export const ORIGINAL_SAVE_KEY = "petz-online.original-copy.v1";

export function validateOriginalPet(value, catalog) {
  const percent = number => Number.isFinite(number) && number >= 0 && number <= 100;
  const source = value?.original;
  if (!value || value.version !== 1 || value.kind !== "original-copy" ||
      !catalog.breeds.some(breed => breed.id === value.breedId && breed.species === value.species) ||
      !catalog.scenes.some(scene => scene.id === value.sceneId) ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 255 ||
      !["fullness", "happiness", "energy"].every(key => percent(value[key])) ||
      !Number.isFinite(value.x) || value.x < 90 || value.x > 934 ||
      !Number.isFinite(value.y) || value.y < 480 || value.y > 730 ||
      !source || source.formatVersion !== "0x0acb0003" ||
      !["adult", "juvenile"].every(key => typeof source[key] === "string" && source[key].length > 0 &&
        source[key].length <= 262144 && !source[key].includes("\0")) ||
      !Array.isArray(source.brainValues) || source.brainValues.length !== 9 ||
      !source.brainValues.every(number => Number.isInteger(number) && percent(number))) {
    throw new Error("The original-copy save is invalid or its resources are no longer installed.");
  }
  return value;
}

export function originalPetFromInspection(inspection, catalog, sceneId) {
  if (inspection?.scope !== "pet-appearance" || !inspection.payloadChecksumVerified ||
      !inspection.appearance || !Array.isArray(inspection.biorhythms)) {
    throw new Error("Import requires successful whole-file LNZ and checksum inspection.");
  }
  const breed = resourceBreed(catalog, inspection.species, inspection.breedName);
  return validateOriginalPet({
    version: 1, kind: "original-copy", breedId: breed.id, species: inspection.species,
    sceneId, name: inspection.name, x: 512, y: 660,
    fullness: inspection.biorhythms[1]?.value, energy: inspection.biorhythms[0]?.value,
    happiness: 85,
    original: {
      formatVersion: inspection.formatVersion,
      adult: inspection.appearance.adult.text, juvenile: inspection.appearance.juvenile.text,
      brainValues: inspection.biorhythms.map(channel => channel.value),
    },
  }, catalog);
}
