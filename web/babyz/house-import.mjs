// Import a copy into the stock house. A private page prepared for a specific save
// still owns its own copy, offsets and exact appearance (babyz/storage.md).
import {BOOK_NAME_LIMIT, bookNames, typedBookName} from "./book-plan.mjs";
import {createWardrobe} from "./clothing.mjs";
import {nativeWardrobe, readCareFields, validAge, validDevelopment, validDiaperClock, validFoodPreference, validToyChoice,
  validVisits} from "./care-fields.mjs";
import {BABY_STEM_LIMIT, hasStockPortraits, readBabySaveParts, renameBabySave, savedBabyAppearance, validBabyStem}
  from "./save-copy.mjs";
import {compileReframedBabyToBinary, isReframedBabySaveBytes} from "./reframed-baby-save.mjs";
import {savedBabyLayout} from "./save-layout.mjs";
import {ADOPTION_PREFIX, babyzFamiliarKey, validFamiliarToys, babyzClothesKey, babyzDevelopmentKey, babyzDiaperKey, babyzFavoriteFoodKey,
  babyzFavoriteToyKey, babyzIllnessKey, babyzWordsKey, bookOwners, HOUSE_SAVE_BYTES, HOUSE_SAVE_COUNT,
  keptBabies, readAdoption} from "./storage.mjs";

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

// A Reframed adoption carries one baby's progress. Never enumerate the house here.
// The full backup also holds other babies, relationships, books and room settings.
const FORMAT = "Babyz Reframed adoption";
const LIMIT = 64 * 1024;
const fields = {
  familiar: babyzFamiliarKey, development: babyzDevelopmentKey, diaper: babyzDiaperKey, illness: babyzIllnessKey,
  favoriteFood: babyzFavoriteFoodKey, favoriteToy: babyzFavoriteToyKey, clothes: babyzClothesKey, words: babyzWordsKey,
};

function checkAdoption(data, catalog, matches) {
  const only = (object, keys) => object && typeof object === "object" && !Array.isArray(object) &&
    Object.keys(object).every(key => keys.includes(key));
  if (!only(data, ["format", "version", "id", "baby", ...Object.keys(fields)]) ||
      data.format !== FORMAT || data.version !== 1 || typeof data.id !== "string" || data.baby?.house !== true ||
      typedBookName(data.baby.name) !== data.baby.name) {
    throw new Error("Choose a Babyz Reframed adoption file.");
  }
  const {id, baby, development, diaper, illness, favoriteFood, favoriteToy, clothes, words} = data;
  const record = readAdoption(ADOPTION_PREFIX + id, JSON.stringify(baby));
  if (!only(development, ["stages", "minutes", "days", "age", "visits", "day", "diaperClock"]) ||
      !validDevelopment(development) || !validAge(development.age) || !validVisits(development.visits) ||
      !Number.isInteger(development.day) || development.day < 0 || development.day > 365 ||
      (development.diaperClock !== undefined && (!only(development.diaperClock, ["countdown", "time"]) ||
        !validDiaperClock(development.diaperClock))) ||
      (data.familiar !== undefined && !validFamiliarToys(data.familiar)) ||
      (diaper !== undefined && diaper !== 0 && diaper !== 1) ||
      (illness !== undefined && (!only(illness, ["sick", "spots"]) || typeof illness.sick !== "boolean" ||
        (illness.spots !== null && (typeof illness.spots !== "string" || !/^[01]{17}$/.test(illness.spots))))) ||
      (favoriteFood !== undefined && !validFoodPreference(favoriteFood)) ||
      (favoriteToy !== undefined && (!only(favoriteToy, ["concept", "time"]) || !validToyChoice(favoriteToy)))) {
    throw new Error("This adoption has invalid care or development records.");
  }
  if (clothes !== undefined) {
    const wardrobe = catalog && createWardrobe({garments: JSON.parse(catalog.textContent), worn: []}, 0);
    if (!only(clothes, ["worn", "diaper", "socks"]) || !Array.isArray(clothes.worn) ||
        typeof clothes.diaper !== "string" || typeof clothes.socks !== "string" ||
        !clothes.worn.every(name => typeof name === "string") || !wardrobe?.wear(clothes)) {
      throw new Error("This house cannot use the baby's clothes.");
    }
    const dressed = wardrobe.state();
    if (dressed.diaper !== clothes.diaper || dressed.socks !== clothes.socks ||
        dressed.worn.length !== clothes.worn.length || dressed.worn.some((name, i) => name !== clothes.worn[i])) {
      throw new Error("The clothes in this adoption cannot be worn together.");
    }
  }
  if (words !== undefined) {
    const ids = new Set();
    if (!Array.isArray(words) || !words.every(word => Array.isArray(word) && word.length === 3 && matches?.(...word) &&
        !ids.has(word[0]) && ids.add(word[0]))) {
      throw new Error("The baby's learned words do not match this house.");
    }
  }
  return record;
}

export function adoptionData(storage, source, id, catalog, matches, day, savedTime) {
  const key = ADOPTION_PREFIX + source;
  const baby = {...readAdoption(key, storage.getItem(key)), house: true};
  // A Reframed copy takes its own identity. Never pass the original starter's export id along with it.
  delete baby.nativeId;
  // Only a playing baby gets the time of this transfer. Unopened adoptions keep their last save.
  if (savedTime !== undefined) baby.care.savedTime = savedTime;
  const data = {format: FORMAT, version: 1, id, baby};
  for (const [field, keyOf] of Object.entries(fields)) {
    const value = storage.getItem(keyOf(source));
    if (value !== null) data[field] = JSON.parse(value);
  }
  // File Manager can download a twin before the baby's first visit creates its progress record.
  if (!Object.hasOwn(data, "development")) {
    data.development = {stages: [0, 0, 0, 0], minutes: 0, days: 0, age: 0, visits: 0, day};
  }
  checkAdoption(data, catalog, matches);
  return data;
}

// A ZIP preserves the household identity. The single adoption download deliberately
// takes a new identity, so it can only add a copy. Validate progress by the same rules.
export function adoptionProgress(settings, id, catalog, matches, day) {
  const records = new Map(settings);
  const data = adoptionData({getItem: key => records.get(key) ?? null}, id, id, catalog, matches, day);
  const progress = new Map();
  for (const [field, keyOf] of Object.entries(fields)) {
    progress.set(keyOf(id), Object.hasOwn(data, field) ? JSON.stringify(data[field]) : null);
  }
  return progress;
}

export function adoptionFile(storage, source, id, catalog, matches, day, savedTime) {
  const data = adoptionData(storage, source, id, catalog, matches, day, savedTime);
  const file = new File([JSON.stringify(data)], "Babyz-" + data.baby.name.slice(0, 80) + ".babyz.json",
                        {type: "application/json"});
  if (file.size > LIMIT) throw new Error("This adoption exceeds 64 KiB. Use Back Up to keep all progress.");
  return file;
}

// Both imports need a separate Baby Book, even when the other baby is at Grandma's.
function importName(storage, base) {
  const taken = new Set(bookNames(storage, [...bookOwners(storage).values()]).map(value => value.toLowerCase()));
  // Keep room for the suffix in a name the original game can still take from the filename.
  const limit = validBabyStem(base) ? BABY_STEM_LIMIT : BOOK_NAME_LIMIT;
  let choice = base;
  for (let i = 2; taken.has(choice.toLowerCase()); i++) {
    const suffix = " " + i;
    // A Reframed name may contain a character that uses two UTF-16 units.
    choice = base.slice(0, limit - suffix.length).replace(/[\ud800-\udbff]$/, "") + suffix;
  }
  return choice;
}

export async function readAdoptionFile(file, storage, catalog, matches, identify) {
  if (!file.size || file.size > LIMIT) throw new Error("Choose a Babyz Reframed adoption file up to 64 KiB.");
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength !== file.size) throw new Error("The whole adoption file could not be read.");
  const data = JSON.parse(new TextDecoder("utf-8", {fatal: true}).decode(bytes));
  if (typeof data?.baby?.name === "string") identify?.(typedBookName(data.baby.name));
  const baby = checkAdoption(data, catalog, matches);
  const {id} = data, name = importName(storage, baby.name);
  const additions = [[ADOPTION_PREFIX + id, JSON.stringify({...baby, name})]];
  for (const [field, keyOf] of Object.entries(fields)) {
    if (Object.hasOwn(data, field)) additions.push([keyOf(id), JSON.stringify(data[field])]);
  }
  return {id, name, originalName: baby.name, additions};
}

export function portraitNotice(save) {
  return hasStockPortraits(save) ? "" :
    "A saved portrait differs from the usual Babyz format. The original game may not open this file. ";
}

export function checkImportLimit(storage) {
  if (keptBabies(storage).babies.length >= HOUSE_SAVE_COUNT) {
    throw new Error("This browser already keeps the maximum of " + HOUSE_SAVE_COUNT + " saved babies.");
  }
}

export async function importHouseBaby(file, storage, selected, confirm, catalog, identify) {
  if (!/\.(?:baby|baby\.json)$/i.test(file.name)) throw new Error("Choose a .baby or .baby.json file.");
  if (!file.size || file.size > HOUSE_SAVE_BYTES * 2) throw new Error("Choose a .baby file up to 1 MiB.");
  const raw = new Uint8Array(await file.arrayBuffer());
  if (raw.length !== file.size) throw new Error("The whole .baby file could not be read.");
  const save = (/\.baby\.json$/i.test(file.name) || isReframedBabySaveBytes(raw))
    ? compileReframedBabyToBinary(raw)
    : raw;
  if (!save.length || save.length > HOUSE_SAVE_BYTES) throw new Error("Choose a .baby file up to 1 MiB.");
  const {name} = readBabySaveParts(save);
  // File Manager must recognize the accompanying book even on a cancelled import.
  const base = typedBookName(name);
  identify?.(base);
  readCareFields(save);
  checkImportLimit(storage);
  if (!base) throw new Error("The saved baby's name cannot be used for a Baby Book.");
  const choice = importName(storage, base);
  const layout = savedBabyLayout(save);
  const form = savedBabyAppearance(save, layout);
  const appearance = form ?? selected;
  const copy = name === choice ? save : renameBabySave(save, choice);
  const outfit = layout?.wardrobeAt && catalog ?
    nativeWardrobe(save, layout.spotLists, String(layout.wardrobeAt), JSON.parse(catalog.textContent), true) : undefined;
  const message = "Keep a copy of " + name + (choice === name ? "" : " as " + choice) + " in this browser? " +
    "The house will use " + (form ? "the " : "the selected appearance ") +
    (appearance || "Default (CU)") + " model. Colors, clothes and movement may differ. " +
    (layout ? "" : "Only basic care can be read from this file. ") +
    portraitNotice(save) + (outfit?.preview ?
      "Some clothes are unavailable. " + outfit.notice + " The original appearance and portraits stay in the file." :
      outfit === null ?
      "Some clothes are unavailable. Download .baby keeps the original outfit, appearance and portraits. " +
      "Use Back Up to keep clothing changes here." :
      "Download .baby keeps the original appearance and portraits. Back Up includes the saved copy.");
  return confirm(message) ? {save: copy, appearance} : null;
}
