// Import a copy into the stock house. A private page prepared for a specific save
// still owns its own copy, offsets and exact appearance (babyz/storage.md).
import {bookNames, typedBookName} from "./book-plan.mjs";
import {createWardrobe} from "./clothing.mjs";
import {readCareFields} from "./care-fields.mjs";
import {readBabySaveParts, renameBabySave, savedBabyAppearance} from "./save-copy.mjs";
import {savedBabyLayout} from "./save-layout.mjs";
import {bookOwners, HOUSE_SAVE_BYTES, HOUSE_SAVE_COUNT, keptBabies} from "./storage.mjs";

// CreateBaby puts on the garments in list order. A jumper can displace socks
// and prevent pants from going on. Use the same checks as a change by hand.
export function adoptionClothes({appearance, outfit}, outfits, garments) {
  const {full, mix} = appearance.endsWith("G") || appearance.endsWith("GX") ? outfits.girl : outfits.boy;
  const worn = createWardrobe({garments, worn: []}, 0);
  for (const [slot, index] of outfit.entries()) {
    if (index < 0) continue;
    const names = outfit.length === 1 ? full[index] : [mix[slot][index]];
    if (!names || names.some(name => !Object.hasOwn(garments, name))) {
      throw new Error("This code needs an outfit or garment missing from this house.");
    }
    for (const name of names) worn.put(name);
  }
  worn.need();
  return worn.state();
}

export async function importHouseBaby(file, storage, selected, confirm) {
  if (!/\.baby$/i.test(file.name)) throw new Error("Choose a .baby file.");
  if (!file.size || file.size > HOUSE_SAVE_BYTES) throw new Error("Choose a .baby file up to 1 MiB.");
  const save = new Uint8Array(await file.arrayBuffer());
  if (save.length !== file.size) throw new Error("The whole .baby file could not be read.");
  const {name} = readBabySaveParts(save);
  readCareFields(save);
  if (keptBabies(storage).babies.length >= HOUSE_SAVE_COUNT) {
    throw new Error("This browser already keeps the maximum of " + HOUSE_SAVE_COUNT + " saved babies.");
  }
  const base = typedBookName(name);
  if (!base) throw new Error("The saved baby's name cannot be used for a Baby Book.");
  const taken = new Set(bookNames(storage, [...bookOwners(storage).values()]).map(value => value.toLowerCase()));
  let choice = base;
  for (let i = 2; taken.has(choice.toLowerCase()); i++) {
    const suffix = " " + i;
    choice = base.slice(0, 255 - suffix.length) + suffix;
  }
  const form = savedBabyAppearance(save);
  const appearance = form ?? selected;
  const copy = name === choice ? save : renameBabySave(save, choice);
  const layout = savedBabyLayout(save);
  const message = "Keep a copy of " + name + (choice === name ? "" : " as " + choice) + " in this browser? " +
    "The house will use " + (form ? "the " : "the selected appearance ") +
    (appearance || "Default (CU)") + " model. Colors, clothes and movement may differ. " +
    (layout ? "" : "Only basic care can be read from this file. ") +
    "Download .baby keeps the original appearance and portraits. Back Up includes the saved copy.";
  return confirm(message) ? {save: copy, appearance} : null;
}
