// What this browser keeps of Babyz (babyz/storage.md): every name starts with "babyz:", so neither Petz 5 nor
// Oddballz reads, backs up, restores or resets it, and Babyz touches no other name. The names live in the page's
// localStorage, the Storage each function is given:
// - babyz:baby:<id>, a baby as last saved, {"version":1,"room":"Nursery","save":"<the .baby file in base64>"}. Its
//   id is the SHA-256 of the save its page was prepared with or a random id for a house import. The save is kept whole,
//   every byte the page does not change as it was.
// - babyz:adoption:<id> holds the house baby's or a code adoption's care with the room settings in a backup.
// - Every other babyz: name is a room's state, written by the module that draws it: the windows (window-state.mjs),
//   the diaper genie (diaper-genie.mjs),
//   the picture frames (tools/babyz/picture_frame.mjs), the toys the hand carries (intercom.mjs), the Kitchen's foods
//   (kitchen-fridge.mjs), the colours of the Family Room's records (records.mjs), the Baby Books (book-plan.mjs),
//   what a kept baby wears, its diaper, illness and favorites (storage-page.mjs) and, on the house page,
//   the room the player is in (house-travel.mjs). The Picture Gallery's choices (babyzPreferences), sound
//   settings (BABYZ_SOUND_KEY) and voice option (BABYZ_VOICE_KEY) are kept and backed up with them.
// The photos of the Picture Gallery are in an IndexedDB database of Babyz's own, BABYZ_GALLERY_DATABASE (photos.mjs).
import {adoptionFields, readCareFields} from "./care-fields.mjs";
import {readBabySaveParts} from "./save-copy.mjs";

export const BABYZ_STORAGE_PREFIX = "babyz:";
// The rooms whose prepared pages keep a baby: the seven rooms of the house.
export const BABYZ_ROOMS = Object.freeze(["Nursery", "Kitchen", "Attic", "Back Yard", "Clothes Closet", "Family Room",
  "Playroom"]);
// The room the player is in on the house page, which a reload goes back to, as the original keeps it under
// "Oberon's Area" (babyz/travel.md).
export const BABYZ_AREA_KEY = BABYZ_STORAGE_PREFIX + "area";
export const BABYZ_TIPS_KEY = BABYZ_STORAGE_PREFIX + "tips";
export const BABYZ_BUBBLES_OFF_KEY = BABYZ_STORAGE_PREFIX + "bubbles-off";
export const BABYZ_BAR_KEY = BABYZ_STORAGE_PREFIX + "bar-corner";
export const BABYZ_GALLERY_DATABASE = BABYZ_STORAGE_PREFIX + "gallery.v1";
export const BABYZ_SOUND_KEY = BABYZ_STORAGE_PREFIX + "sound";
// Whether voice commands are on and with which speech engine, in the form browser-voice-capture.js keeps (voice.mjs).
export const BABYZ_VOICE_KEY = BABYZ_STORAGE_PREFIX + "voice";
// Whether the diaper of the baby kept under an id is dirty, "1", or clean, "0", as the original saves its dirty flag
// beside the poop countdown (babyz/autonomous-play.md#poop-on-the-pages).
export const babyzDiaperKey = id => BABYZ_STORAGE_PREFIX + "diaper:" + id;
// What the baby kept under an id wears, the state of its wardrobe in JSON (clothing.mjs).
export const babyzClothesKey = id => BABYZ_STORAGE_PREFIX + "clothes:" + id;
// The illness of the baby kept under an id beside its brain values (babyz/illness.md#on-the-pages), in JSON
// {"sick":true or false,"spots":null or seventeen "0" or "1"}: whether it has caught the illness and which of its
// spots show, as the original keeps a byte and the spots' sizes in the baby's information.
export const babyzIllnessKey = id => BABYZ_STORAGE_PREFIX + "illness:" + id;
// The current favorite food at PetzInfo +0x95490, concept 108 through 116, or -1 for none.
export const babyzFavoriteFoodKey = id => BABYZ_STORAGE_PREFIX + "favorite-food:" + id;
// The current favorite toy and the time that choice was made (PetzInfo +0x95488 and +0x9548c).
export const babyzFavoriteToyKey = id => BABYZ_STORAGE_PREFIX + "favorite-toy:" + id;
// Last launch day for the baby's page. A code adoption also keeps its stages and time out here.
export const babyzDevelopmentKey = id => BABYZ_STORAGE_PREFIX + "development:" + id;
// Learned strengths when the baby has no native word slots. Existing slots stay in the save itself.
export const babyzWordsKey = id => BABYZ_STORAGE_PREFIX + "words:" + id;
export const babyzFamiliarKey = id => BABYZ_STORAGE_PREFIX + "familiar:" + id;
export const babyzRelationsKey = id => BABYZ_STORAGE_PREFIX + "relations:" + id;
// Only a save explicitly imported into the stock house joins its roster. The value
// is the stock appearance to display. The .baby bytes stay in the native saves section.
export const IMPORT_PREFIX = BABYZ_STORAGE_PREFIX + "import:";
// A visit to Grandma changes the roster, leaving the baby's record and book in place.
export const GRANDMA_PREFIX = BABYZ_STORAGE_PREFIX + "grandma:";
export const HOUSE_SAVE_BYTES = 1048576;
export const HOUSE_SAVE_COUNT = 16;
export const validAppearance = value => typeof value === "string" && /^(?:A|B|BR|W)[BG]X?$/.test(value);

// Include the same settings in stale tab checks and when keeping an adoption absent from a backup.
export const babyzBabySettingsKeys = id => [babyzClothesKey(id), babyzDiaperKey(id), babyzIllnessKey(id),
                                           babyzFavoriteFoodKey(id), babyzFavoriteToyKey(id), babyzDevelopmentKey(id),
                                           babyzWordsKey(id), babyzRelationsKey(id), babyzFamiliarKey(id),
                                           IMPORT_PREFIX + id, GRANDMA_PREFIX + id];

// Toy classes are signed shorts. Keep the house's neutral introductions separate from saved scores.
export function validFamiliarToys(values) {
  return Array.isArray(values) && values.length <= 512 && values.every(id =>
    Number.isInteger(id) && id !== 0 && id >= -32768 && id <= 32767) && new Set(values).size === values.length;
}

const BABY = BABYZ_STORAGE_PREFIX + "baby:";
const ID = /^[0-9a-f]{64}$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

// A playmate can come back in a different room or slot. Remember the house identifier
// across visits, while the behavior code continues to address the other baby's live state.
export function babyzRelations(id, raw, save, imported) {
  const peers = new Map();
  const validPeer = peer => peer !== id && typeof peer === "string" && ID.test(peer);
  try {
    for (const [peer, entry] of Object.entries(JSON.parse(raw) ?? {})) {
      if (validPeer(peer) && Number.isInteger(entry?.value) && entry.value >= 0 && entry.value <= 100 &&
          Number.isSafeInteger(entry.lastInteraction) && entry.lastInteraction >= 0) {
        const record = {value: entry.value, lastInteraction: entry.lastInteraction};
        if (Number.isInteger(entry.lastThrow) && entry.lastThrow >= 0 && entry.lastThrow <= 0x7fffffff) {
          record.lastThrow = entry.lastThrow;
        }
        peers.set(peer, record);
      }
    }
  } catch {
    // An unreadable list leaves this baby free to meet the others again.
  }
  // Keep original impressions out of browser writes until a meeting changes them.
  // Cache misses too so repeated glances only search the file once per playmate.
  const saved = new WeakMap();
  function get(other) {
    const key = other.houseId;
    if (!validPeer(key)) return;
    if (peers.has(key)) return peers.get(key);
    if (!saved.has(other)) saved.set(other, imported?.lookup(other.relations?.uuid));
    return saved.get(other);
  }
  return {
    uuid: imported?.uuid,
    has: other => get(other) !== undefined,
    get,
    set(other, entry) {
      if (!validPeer(other.houseId)) return;
      peers.set(other.houseId, entry);
      save(JSON.stringify(Object.fromEntries(peers)));
    },
  };
}

export const babyzStorageKey = key => typeof key === "string" && key.startsWith(BABYZ_STORAGE_PREFIX);
export const babyzRoomStateKey = key => babyzStorageKey(key) && !key.startsWith(BABY);
// The id of a baby's name, or null for any other name.
export const babyzBabyId = key => typeof key === "string" && key.startsWith(BABY) && ID.test(key.slice(BABY.length)) ?
  key.slice(BABY.length) : null;

export function babyzBabyKey(id) {
  if (!ID.test(id)) throw new Error("A kept baby is named by a SHA-256 in lower-case hexadecimal.");
  return BABY + id;
}

export function encodeBabySave(bytes) {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}

export function decodeBabySave(text) {
  if (typeof text !== "string" || !BASE64.test(text)) throw new Error("The kept baby is not a saved file.");
  return Uint8Array.from(atob(text), ch => ch.charCodeAt(0));
}

// ConstructGenome (0x540937) for a baby, whose adjective 1 is 3. Return the
// goal attitudes and the weighted, known toy rows in the form used by savedBabyLayout.
export function newBabyTraits(rand15) {
  const rows = Array(39);
  const draw = count => (rand15() >> 2) % count;
  const chance = percent => draw(100) < percent;
  const mean = (a, b) => Math.trunc((a + b) / 2);
  // EZSetGeneSpriteTrait (0x593ffd) usually gives both alleles the same
  // target but independent ranges. The descriptor averages their ranges.
  function set(i, value, range = mean(draw(51), draw(51)), mode = 1) {
    rows[i] = {value, range, mask: i < 8, weight: 100, mode, drift: 0, rate: 0};
  }
  set(11, 100);
  set(13, 100);
  set(15, chance(50) ? 0 : 100);
  set(16, 0);
  set(17, draw(101));

  // Only 18 and 19 can have distinct targets. Combine them after construction.
  const rangeA = draw(26), a = chance(90) ? 0 : 100;
  const rangeB = draw(26), b = chance(90) ? 0 : 100;
  const low = chance(90) ? 0 : 75;
  const c = low + draw(26), rangeC = draw(26);
  const d = low + draw(26), rangeD = draw(26);
  chance(90); // Both branches for row 20 give a baby zero (0x541438).
  set(20, 0, mean(draw(26), draw(26)));

  set(23, 100);
  set(24, draw(21));
  set(25, 100);
  set(26, 100);
  set(27, draw(21));
  set(30, 0);
  set(28, 30 + draw(41));
  set(31, 0);
  set(32, draw(21));
  set(33, chance(20) ? 0 : 100);
  set(34, 100);
  set(35, 100);
  set(36, (chance(50) ? 80 : 0) + draw(21));
  set(37, chance(75) ? 100 : 0);
  const states = chance(95) ? [4, 5, 2, 3] : [7, 9, 0, 1, 8, 11];
  set(6, 1 << states[draw(states.length)], 0);
  set(7, 1, 0);

  // Finish the non-toy rows before constructing the goal genes (0x541bde).
  function skip(n) {
    for (let i = 0; i < n; i++) rand15();
  }
  if (chance(15)) skip(2); // 39
  if (chance(50)) skip(1); // 40
  skip(2); // 42

  // Both chromosomes get the same target (0x541eb1–0x5422ba). EZSetGeneGoalTrait
  // draws each range independently (0x593e74). Combine keeps the shared target
  // and averages those ranges (0x5b9502, 0x5e14fd).
  function goal(value, range = mean(draw(51), draw(51))) {
    return {value, range, mask: false, drift: 0, rate: 0};
  }
  const goals = Array.from({length: 4}, () => goal(50, 0));
  goals.push(goal(80 + draw(21)), goal(0), goal(30 + draw(41)), goal(draw(21)),
             goal(chance(15) ? draw(21) : 0), goal(30 + draw(41)));

  // Allele::Combine (0x5e1b5e) chooses a mode for every pair and makes two
  // more draws for known numeric pairs. Rand2 skips a singleton interval.
  function combine(first, second) {
    if (chance(50)) return chance(50) ? first : second;
    if (!chance(25) || first === second) return mean(first, second);
    return Math.min(first, second) + draw(1 + Math.abs(first - second));
  }
  skip(8 + 10 * 3); // rows 0 through 7, then 8 through 17 including the zero weights
  set(18, combine(a, b), mean(rangeA, rangeB), 0);
  skip(1); // mode of 18
  set(19, combine(c, d), mean(rangeC, rangeD));
  return {sprites: rows, goals};
}

export const ADOPTION_PREFIX = BABYZ_STORAGE_PREFIX + "adoption:";
// The original house baby keeps its fixed ID. Only additional house babies carry the house
// flag. A code adoption belongs to a separately prepared page with its own model and scripts.
export const HOUSE_BABY_KEY = BABYZ_STORAGE_PREFIX + "house-baby";

export function readAdoption(key, value) {
  let record;
  try {
    record = JSON.parse(value);
  } catch {
    throw new Error("The adoption cannot be read.");
  }
  // Stock house records without an appearance use the original CU model. The other choices are
  // the sixteen adoption forms in baby.dat, one of two variants per outfit and base appearance.
  const selected = record?.appearance !== undefined;
  const dislike = record?.dislikedFood, initial = record?.initialFatness, seed = record?.seed;
  const loadType = record?.loadType;
  const fields = (selected ? "appearance," : "") + "care," + (dislike !== undefined ? "dislikedFood," : "") +
    (record?.house === true ? "house," : "") + (initial !== undefined ? "initialFatness," : "") +
    (loadType !== undefined ? "loadType," : "") + "name,room," + (seed !== undefined ? "seed," : "") + "version";
  if (!key.startsWith(ADOPTION_PREFIX) || !ID.test(key.slice(ADOPTION_PREFIX.length)) ||
      record?.version !== 1 || Object.keys(record).sort().join() !== fields ||
      (selected && !validAppearance(record.appearance)) ||
      (loadType !== undefined && (record.house !== true || ![1, 2, 3].includes(loadType))) ||
      (seed !== undefined && (record.house !== true || !Number.isInteger(seed) || seed < 1 || seed > 0x7fffffff)) ||
      (initial !== undefined && (record.house !== true || !Number.isInteger(initial) || initial < 0 || initial > 100)) ||
      (dislike !== undefined && (record.house !== true || !Number.isInteger(dislike) || dislike < 109 || dislike > 116)) ||
      !BABYZ_ROOMS.includes(record.room) || typeof record.name !== "string" ||
      !record.name.trim() || record.name.length > 255 || record.name.includes("\0")) {
    throw new Error("The adoption cannot be read.");
  }
  adoptionFields(record.care);
  return record;
}

// The Playroom, roster and Baby Book must all resolve an id to the same baby.
// An unrelated prepared .baby file alone never grants a place in the household.
export function readHouseRecord(storage, id) {
  const key = ADOPTION_PREFIX + id, value = storage.getItem(key);
  const appearance = storage.getItem(IMPORT_PREFIX + id);
  if (value !== null) {
    if (appearance !== null || storage.getItem(babyzBabyKey(id)) !== null) return null;
    return {id, ...readAdoption(key, value)};
  }
  if (appearance !== "" && !validAppearance(appearance)) return null;
  const baby = readKeptBaby(storage, id);
  if (!baby || baby.save.length > HOUSE_SAVE_BYTES) return null;
  readCareFields(baby.save);
  return {id, ...baby, name: readBabySaveParts(baby.save).name, appearance};
}

function houseMember(storage, first, id) {
  const record = readHouseRecord(storage, id);
  if (!record || (id === first ? record.save : !record.house && !record.save)) return null;
  return record;
}

// Read the active baby before the travel bar chooses the starting room, or a
// particular playmate by id. Neither can be a visitor at Grandma's House.
export function houseBaby(storage, first, playmate) {
  if (!storage) return null;
  try {
    const id = playmate ?? storage.getItem(HOUSE_BABY_KEY) ?? first;
    if (storage.getItem(GRANDMA_PREFIX + id) === "1") return null;
    return houseMember(storage, first, id);
  } catch {
    // The storage panel handles inaccessible or damaged records.
  }
  return null;
}

export function houseBabies(storage, first, visiting = null) {
  const babies = new Map();
  function include(id, name) {
    if (storage.getItem(GRANDMA_PREFIX + id) === "1") visiting?.set(id, name);
    else babies.set(id, name);
  }
  if (!storage) return babies;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    try {
      const prefix = key?.startsWith(IMPORT_PREFIX) ? IMPORT_PREFIX : ADOPTION_PREFIX;
      if (!key?.startsWith(prefix)) continue;
      const record = houseMember(storage, first, key.slice(prefix.length));
      if (record) include(record.id, record.name);
    } catch {
      // Leave damaged records in storage, but never offer them for play.
    }
  }
  return babies;
}

// A kept baby's value; the save must be one the game reads.
export function babyRecord({room, save}) {
  if (!BABYZ_ROOMS.includes(room)) throw new Error("A kept baby is in one of the rooms of the house.");
  readBabySaveParts(save);
  return JSON.stringify({version: 1, room, save: encodeBabySave(save)});
}

export function readBabyRecord(text) {
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    throw new Error("The kept baby is not readable.");
  }
  if (record === null || typeof record !== "object" || Array.isArray(record) ||
      Object.keys(record).sort().join() !== "room,save,version" || record.version !== 1 ||
      !BABYZ_ROOMS.includes(record.room)) throw new Error("The kept baby is not readable.");
  const save = decodeBabySave(record.save);
  readBabySaveParts(save);
  return {room: record.room, save};
}

// The baby kept under an id: {room, save}, or null when there is none. One that cannot be read throws.
export function readKeptBaby(storage, id) {
  const text = storage.getItem(babyzBabyKey(id));
  return text === null ? null : readBabyRecord(text);
}

export function keepBaby(storage, id, baby) {
  storage.setItem(babyzBabyKey(id), babyRecord(baby));
}

// Every Babyz name of a Storage, in key order, as [key, value] pairs. The shared settings store lists a game's names
// the same way (createBackupSettingsStore); this module does not import it, so that a page loads the backup code
// (backup.mjs) only when Back Up or Restore is used.
export function babyzEntries(storage) {
  const keys = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (babyzStorageKey(key)) keys.push(key);
  }
  return keys.sort().map(key => [key, storage.getItem(key)]);
}

// The babies that can be read, by id, and the number of babyz:baby: names that cannot.
export function keptBabies(storage) {
  const babies = [];
  let unreadable = 0;
  for (const [key, value] of babyzEntries(storage)) {
    if (babyzRoomStateKey(key)) continue;
    const id = babyzBabyId(key);
    try {
      if (id === null) throw new Error("name");
      babies.push({id, ...readBabyRecord(value)});
    } catch {
      unreadable++;
    }
  }
  return {babies, unreadable};
}

// The original book chooser includes all adopted babies, even before the first photo.
// Keep their storage keys so a rename can distinguish the current baby from a namesake.
export function bookOwners(storage) {
  const names = new Map();
  for (const [key, value] of babyzEntries(storage)) {
    try {
      if (key.startsWith(ADOPTION_PREFIX)) names.set(key, readAdoption(key, value).name);
      else if (babyzBabyId(key)) names.set(key, readBabySaveParts(readBabyRecord(value).save).name);
    } catch {
      // Unreadable records cannot supply a name to the chooser.
    }
  }
  return names;
}

// The Picture Gallery panel's choices (its sort, download format and details), each under its name after "babyz:".
export const babyzPreferences = storage => ({get: key => storage.getItem(BABYZ_STORAGE_PREFIX + key),
  set: (key, value) => storage.setItem(BABYZ_STORAGE_PREFIX + key, value)});

// Whether this browser has Babyz's photo database, found without making it: the upgrade that would make a missing one
// is aborted.
export function babyzGalleryExists(indexedDB) {
  return new Promise(resolve => {
    const request = indexedDB.open(BABYZ_GALLERY_DATABASE);
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => {
      request.result.close();
      resolve(true);
    };
    request.onerror = event => {
      event?.preventDefault?.();
      resolve(false);
    };
  });
}

// Removes Babyz's photo database and every Babyz name; another game's databases and names stay. A browser without
// IndexedDB has no database to remove. Answers how many names were removed.
export async function resetBabyzStorage(storage, {indexedDB = globalThis.indexedDB} = {}) {
  if (indexedDB) {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(BABYZ_GALLERY_DATABASE);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("The Babyz photos are in use by another tab."));
    });
  }
  const entries = babyzEntries(storage);
  for (const [key] of entries) storage.removeItem(key);
  return entries.length;
}
