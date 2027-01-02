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
import {savedPlaymates} from "./save-layout.mjs";
import {adoptionUuid, hasDependentPortrait, readBabySaveParts} from "./save-copy.mjs";
import {fastDecodeBase64, fastEncodeBase64} from "../shared/reframed-byte-rle.js";
import {REFRAMED_BABY_SAVE_FORMAT, compileReframedBabyToBinary, decompileBabySaveToReframedObject} from "./reframed-baby-save.mjs";
export {newBabyTraits} from "./adoption-traits.mjs";
export {validFamiliarToys} from "./adoption-tail.mjs";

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
export const BABYZ_LOCAL_FILES_DATABASE = BABYZ_STORAGE_PREFIX + "local-files.v1";
export const BABYZ_SOUND_KEY = BABYZ_STORAGE_PREFIX + "sound";
export const BABYZ_SOUND_OUTPUT_KEY = BABYZ_STORAGE_PREFIX + "sound-output";
export const BABYZ_NAME_TAGS_KEY = BABYZ_STORAGE_PREFIX + "name-tags";
export const BABYZ_VOICE_FEEDBACK_KEY = BABYZ_STORAGE_PREFIX + "voice-feedback";
export const BABYZ_SKIP_INTRO_KEY = BABYZ_STORAGE_PREFIX + "skip-intro";
export const BABYZ_BACKUP_REMINDERS_KEY = BABYZ_STORAGE_PREFIX + "backup-reminders";
export const BABYZ_BACKUP_REMINDER_SESSION_KEY = "babyz-backup-reminder:started";
export const BABYZ_BEHAVIOR_KEY = BABYZ_STORAGE_PREFIX + "behavior-options";
export const BABYZ_PREVENT_OFFLINE_ILLNESS_KEY = BABYZ_STORAGE_PREFIX + "prevent-offline-illness";
export const BABYZ_PREVENT_OFFLINE_DRIFT_KEY = BABYZ_STORAGE_PREFIX + "prevent-offline-drift";
export const BABYZ_KEYBINDS_KEY = BABYZ_STORAGE_PREFIX + "keybinds";
export const BABYZ_CLEANUP_OPTIONS_KEY = BABYZ_STORAGE_PREFIX + "cleanup-options";
export const BABYZ_FIRST_START_OFFERED_KEY = BABYZ_STORAGE_PREFIX + "first-start-offered";
export const BABYZ_SCENE_BUTTERFLIES_KEY = BABYZ_STORAGE_PREFIX + "scene:disable-butterflies";
export const BABYZ_SCENE_BUNNY_KEY = BABYZ_STORAGE_PREFIX + "scene:disable-bunny";
export const BABYZ_SCENE_YARD_NOISES_KEY = BABYZ_STORAGE_PREFIX + "scene:disable-yard-noises";
export const BABYZ_SCENE_FAUCET_DRIP_KEY = BABYZ_STORAGE_PREFIX + "scene:disable-faucet-drip";
export const BABYZ_SCENE_FRIDGE_HUM_KEY = BABYZ_STORAGE_PREFIX + "scene:disable-fridge-hum";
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
// Current food and choice time (+0x95490 and +0x95494). Older records keep just the concept or -1 for none.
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

const BABY = BABYZ_STORAGE_PREFIX + "baby:";
const ID = /^[0-9a-f]{64}$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

// A playmate can come back in a different room or slot. Remember the house identifier
// across visits, while the behavior code continues to address the other baby's live state.
const validPeer = (id, peer) => peer !== id && typeof peer === "string" && ID.test(peer);

export function readMeetings(id, raw) {
  const peers = new Map();
  try {
    for (const [peer, entry] of Object.entries(JSON.parse(raw) ?? {})) {
      if (validPeer(id, peer) && Number.isInteger(entry?.value) && entry.value >= 0 && entry.value <= 100 &&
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
  return peers;
}

export function babyzRelations(id, raw, save, imported, partnerIds) {
  const peers = readMeetings(id, raw);
  // Keep original impressions out of browser writes until a meeting changes them.
  // Cache misses too so repeated glances only search the file once per playmate.
  const saved = new WeakMap();
  function get(other) {
    const key = other.houseId;
    if (!validPeer(id, key)) return;
    if (peers.has(key)) return peers.get(key);
    const uuid = other.relations?.uuid;
    if (!imported || !uuid) return;
    if (!saved.has(other)) saved.set(other, imported.lookup(uuid));
    // Another copy can join through File Manager after the first glance.
    // A native impression can only identify one partner in this house.
    const entry = saved.get(other);
    if (entry && partnerIds().get(uuid) === key) return entry;
  }
  return {
    uuid: imported?.uuid,
    changes: () => new Map(peers),
    has: other => get(other) !== undefined,
    get,
    set(other, entry) {
      if (!validPeer(id, other.houseId)) return;
      peers.set(other.houseId, entry);
      save(JSON.stringify(Object.fromEntries(peers)));
    },
  };
}

export const babyzStorageKey = key => typeof key === "string" && key.startsWith(BABYZ_STORAGE_PREFIX);
export const BABYZ_KITCHEN_FOODS = "babyz:Kitchen:foods";
export const babyzToyKey = key => babyzStorageKey(key) &&
  (key.endsWith(":toys") || key.endsWith(":stains") || key.includes(":toy:") || key === BABYZ_KITCHEN_FOODS);
export const babyzRoomStateKey = key => babyzStorageKey(key) && !key.startsWith(BABY);
// The id of a baby's name, or null for any other name.
export const babyzBabyId = key => typeof key === "string" && key.startsWith(BABY) && ID.test(key.slice(BABY.length)) ?
  key.slice(BABY.length) : null;

export function babyzBabyKey(id) {
  if (!ID.test(id)) throw new Error("A kept baby is named by a SHA-256 in lower-case hexadecimal.");
  return BABY + id;
}

export function encodeBabySave(bytes) {
  return fastEncodeBase64(bytes);
}

export function decodeBabySave(text) {
  try {
    return fastDecodeBase64(text);
  } catch {
    throw new Error("The kept baby is not a saved file.");
  }
}

export const ADOPTION_PREFIX = BABYZ_STORAGE_PREFIX + "adoption:";
// The original house baby keeps its fixed ID. Only additional house babies carry the house
// flag. A code adoption belongs to a separately prepared page with its own model and scripts.
export const HOUSE_BABY_KEY = BABYZ_STORAGE_PREFIX + "house-baby";
export const HOUSE_PLAYMATES_KEY = BABYZ_STORAGE_PREFIX + "playmates";

// A group belongs to one active baby. The caller checks membership against the
// roster in the same browser or ZIP, before adding any babies from another house.
export function playmateIds(raw, active) {
  let group;
  try {
    group = JSON.parse(raw);
  } catch {
    return null;
  }
  const ids = group?.ids;
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 2 || Object.keys(group).length !== 2 ||
      group.active !== active || typeof active !== "string" || !ID.test(active) ||
      new Set(ids).size !== ids.length || !ids.every(id => validPeer(active, id))) return null;
  return ids;
}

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
  const loadType = record?.loadType, nativeId = record?.nativeId;
  const adoptedTime = record?.adoptedTime, playedAt = record?.playedAt;
  const id = key.slice(ADOPTION_PREFIX.length);
  const fields = (adoptedTime !== undefined ? "adoptedTime," : "") + (selected ? "appearance," : "") +
    "care," + (dislike !== undefined ? "dislikedFood," : "") +
    (record?.house === true ? "house," : "") + (initial !== undefined ? "initialFatness," : "") +
    (loadType !== undefined ? "loadType," : "") + "name," + (nativeId !== undefined ? "nativeId," : "") +
    (playedAt !== undefined ? "playedAt," : "") + "room," + (seed !== undefined ? "seed," : "") + "version";
  if (!key.startsWith(ADOPTION_PREFIX) || !ID.test(id) ||
      record?.version !== 1 || Object.keys(record).sort().join() !== fields ||
      [adoptedTime, playedAt].some(time => time !== undefined &&
        (!Number.isInteger(time) || time < 0 || time > 0x7fffffff)) ||
      (selected && !validAppearance(record.appearance)) ||
      (loadType !== undefined && (record.house !== true || ![1, 2, 3].includes(loadType))) ||
      (seed !== undefined && (record.house !== true || !Number.isInteger(seed) || seed < 1 || seed > 0x7fffffff)) ||
      (initial !== undefined && (record.house !== true || !Number.isInteger(initial) || initial < 0 || initial > 100)) ||
      (dislike !== undefined && (record.house !== true || !Number.isInteger(dislike) || dislike < 109 || dislike > 116)) ||
      !BABYZ_ROOMS.includes(record.room) || typeof record.name !== "string" ||
      !record.name.trim() || record.name.length > 255 || record.name.includes("\0")) {
    throw new Error("The adoption cannot be read.");
  }
  if (nativeId !== undefined) {
    // Only the starter needs a separate identity. Its first four bytes still seed the same traits.
    const shared = adoptionUuid(id);
    if (record.house || typeof nativeId !== "string" || !ID.test(nativeId) || nativeId.slice(0, 8) !== id.slice(0, 8) ||
        adoptionUuid(nativeId).every((byte, index) => byte === shared[index])) throw new Error("Invalid starter identity.");
  }
  adoptionFields(record.care);
  // Older adoptions only have the last save. Keep that time before play or a transfer dates the copy.
  record.adoptedTime ??= record.care.savedTime;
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
    if (!id || storage.getItem(GRANDMA_PREFIX + id) === "1") return null;
    return houseMember(storage, first, id);
  } catch {
    // The storage panel handles inaccessible or damaged records.
  }
  return null;
}

function* houseRecords(storage, first) {
  if (!storage) return;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    try {
      const prefix = key?.startsWith(IMPORT_PREFIX) ? IMPORT_PREFIX : ADOPTION_PREFIX;
      if (!key?.startsWith(prefix)) continue;
      const record = houseMember(storage, first, key.slice(prefix.length));
      if (record) yield record;
    } catch {
      // Leave damaged records in storage, but never offer them for play.
    }
  }
}

export function isStockHouseEmpty(storage, first, {emptyFirstStart = false} = {}) {
  if (!storage) return false;
  const selected = storage.getItem(HOUSE_BABY_KEY);
  const group = storage.getItem(HOUSE_PLAYMATES_KEY);
  if (group !== null) return false;
  const visiting = new Map(), atHome = houseBabies(storage, first, visiting);
  const hasStarterRecord = Boolean(
    first && (storage.getItem(ADOPTION_PREFIX + first) !== null || storage.getItem(GRANDMA_PREFIX + first) === "1"),
  );
  if (selected === "") return visiting.size > 0 || atHome.size > 0 || (emptyFirstStart && !hasStarterRecord);
  if (emptyFirstStart && selected === null && !hasStarterRecord && visiting.size === 0 && atHome.size === 0) {
    return true;
  }
  return false;
}

export function houseBabies(storage, first, visiting = null, dependents = null) {
  const babies = new Map();
  for (const {id, name, save} of houseRecords(storage, first)) {
    if (storage.getItem(GRANDMA_PREFIX + id) === "1") visiting?.set(id, name);
    else {
      babies.set(id, name);
      if (dependents && save && hasDependentPortrait(save, readBabySaveParts(save).bodyEnd)) dependents.add(id);
    }
  }
  return babies;
}

// A different name can only be reconciled for one identifiable import.
// Count headers even for saves without readable playmate lists or a place in the current group.
export function uniqueImportIdentity(storage, id, copy) {
  const uuid = copy.subarray(0x320, 0x330);
  if (!uuid.some(Boolean)) return false;
  const matches = other => uuid.every((byte, i) => byte === other[i]);
  let found = false;
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key?.startsWith(BABY)) {
      const {save} = readBabyRecord(storage.getItem(key));
      if (!matches(save.subarray(0x320, 0x330))) continue;
      if (key !== babyzBabyKey(id)) return false;
      found = true;
    } else if (key?.startsWith(ADOPTION_PREFIX)) {
      const {nativeId, house} = readAdoption(key, storage.getItem(key));
      const identity = nativeId ?? (house && key.slice(ADOPTION_PREFIX.length));
      if (identity && matches(adoptionUuid(identity))) return false;
    }
  }
  return found;
}

// A second import of the same file makes its UUID ambiguous, even at Grandma's.
// Keep native relationship lookups bounded independently of the number of settings in a backup.
export function housePlaymates(storage, first) {
  const ids = new Map();
  for (const {id, save, appearance, nativeId} of houseRecords(storage, first)) {
    const identity = id === first ? nativeId : id;
    const bytes = save ? save.subarray(0x320, 0x330) : identity && adoptionUuid(identity);
    if (!bytes || !bytes.some(Boolean)) continue;
    const uuid = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
    // Basic-care imports and adoptions switched to Default keep their IDs.
    // Neither can transfer meetings, but another copy must not inherit them.
    const eligible = !ids.has(uuid) && (save ? savedPlaymates(save) : appearance);
    ids.set(uuid, eligible ? id : null);
    if (ids.size > 256) return new Map();
  }
  return new Map([...ids].filter(([, id]) => id).sort(([a], [b]) => a.localeCompare(b)));
}

// A kept baby's value; the save must be one the game reads.
export function babyRecord({room, save}) {
  if (!BABYZ_ROOMS.includes(room)) throw new Error("A kept baby is in one of the rooms of the house.");
  return JSON.stringify({version: 2, room, baby: decompileBabySaveToReframedObject(save)});
}

const RECORD_CACHE_LIMIT = 16;
const compiledRecordCache = new Map();

export function readBabyRecord(text) {
  if (typeof text === "string") {
    const cached = compiledRecordCache.get(text);
    if (cached) return {room: cached.room, save: cached.save.slice()};
  }
  let record;
  try {
    record = JSON.parse(text);
  } catch {
    throw new Error("The kept baby is not readable.");
  }
  if (record === null || typeof record !== "object" || Array.isArray(record) || !BABYZ_ROOMS.includes(record.room)) {
    throw new Error("The kept baby is not readable.");
  }
  const keys = Object.keys(record).sort().join();
  if (record.version === 2 && keys === "baby,room,version") {
    if (!record.baby || typeof record.baby !== "object" || record.baby.format !== REFRAMED_BABY_SAVE_FORMAT) {
      throw new Error("The kept baby is not readable.");
    }
    const save = compileReframedBabyToBinary(record.baby);
    if (typeof text === "string") {
      if (compiledRecordCache.size >= RECORD_CACHE_LIMIT) {
        compiledRecordCache.delete(compiledRecordCache.keys().next().value);
      }
      compiledRecordCache.set(text, {room: record.room, save});
    }
    return {room: record.room, save: save.slice()};
  }
  if (record.version === 1 && keys === "room,save,version") {
    const save = decodeBabySave(record.save);
    readBabySaveParts(save);
    return {room: record.room, save};
  }
  throw new Error("The kept baby is not readable.");
}

// The baby kept under an id: {room, save}, or null when there is none. One that cannot be read throws.
export function readKeptBaby(storage, id) {
  const text = storage.getItem(babyzBabyKey(id));
  return text === null ? null : readBabyRecord(text);
}

export function keepBaby(storage, id, baby) {
  storage.setItem(babyzBabyKey(id), babyRecord(baby));
}

// Babyz names of a Storage, in key order, as [key, value] pairs. Filter before
// reading values so Back Up reads each save and Baby Book only once.
export function babyzEntries(storage, include) {
  const keys = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (babyzStorageKey(key) && (!include || include(key))) keys.push(key);
  }
  return keys.sort().map(key => [key, storage.getItem(key)]);
}

// Count unreadable files and let Back Up identify an affected house import
// without reading that file again.
export function keptBabies(storage, unreadableIds) {
  const babies = [];
  let unreadable = 0;
  for (const [key, value] of babyzEntries(storage, key => key.startsWith(BABY))) {
    const id = babyzBabyId(key);
    try {
      if (id === null) throw new Error("name");
      babies.push({id, ...readBabyRecord(value)});
    } catch {
      unreadable++;
      if (id) unreadableIds?.add(id);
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

// Shared port option adapter (Online Options, FPS/TPS overlay, background mute, menu bar switch) stored under
// "babyz:<key>" so backups and resets include them, falling back to earlier "babyz.<key>" entries.
export function babyzPreferenceStorage(storage) {
  if (!storage) return null;
  const legacyKey = key => "babyz." + key;
  return {
    getItem: key => storage.getItem(BABYZ_STORAGE_PREFIX + key) ?? storage.getItem(legacyKey(key)),
    setItem(key, value) {
      storage.setItem(BABYZ_STORAGE_PREFIX + key, value);
      storage.removeItem?.(legacyKey(key));
    },
    removeItem(key) {
      storage.removeItem?.(BABYZ_STORAGE_PREFIX + key);
      storage.removeItem?.(legacyKey(key));
    },
  };
}

// Whether this browser has a named Babyz IndexedDB database, found without making it: the upgrade that would make a
// missing one is aborted.
export function babyzDatabaseExists(indexedDB, name) {
  if (!indexedDB) return Promise.resolve(false);
  return new Promise(resolve => {
    const request = indexedDB.open(name);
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

export function babyzGalleryExists(indexedDB) {
  return babyzDatabaseExists(indexedDB, BABYZ_GALLERY_DATABASE);
}

export function babyzLocalFilesExists(indexedDB) {
  return babyzDatabaseExists(indexedDB, BABYZ_LOCAL_FILES_DATABASE);
}

const KEPT_BABY_PREFIXES = Object.freeze([
  BABY,
  ADOPTION_PREFIX,
  IMPORT_PREFIX,
  GRANDMA_PREFIX,
  BABYZ_STORAGE_PREFIX + "clothes:",
  BABYZ_STORAGE_PREFIX + "diaper:",
  BABYZ_STORAGE_PREFIX + "illness:",
  BABYZ_STORAGE_PREFIX + "favorite-food:",
  BABYZ_STORAGE_PREFIX + "favorite-toy:",
  BABYZ_STORAGE_PREFIX + "development:",
  BABYZ_STORAGE_PREFIX + "words:",
  BABYZ_STORAGE_PREFIX + "relations:",
  BABYZ_STORAGE_PREFIX + "familiar:",
  BABYZ_STORAGE_PREFIX + "book:",
]);
const KEPT_BABY_EXACT = new Set([HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, BABYZ_STORAGE_PREFIX + "record-library"]);

function clearBabyzSession(session) {
  if (!session) return;
  for (const key of [BABYZ_BACKUP_REMINDER_SESSION_KEY, "babyz:house-minute", "babyz:grandma-return"]) {
    try {
      session.removeItem?.(key);
    } catch {
      // Session storage can be inaccessible in private windows.
    }
  }
}

const LEGACY_DESKTOP_ONLINE_KEY = "babyz.petz-port.online-options";

// Resets room state and game settings while keeping adopted/imported babies, their care, wardrobes, Baby Books,
// Picture Gallery photos and Local Files textures. Kept babies return to the Playroom on reload.
export function resetBabyzRoomsAndSettings(storage, {session = globalThis.sessionStorage, defaultRoom = "Playroom"} = {}) {
  clearBabyzSession(session);
  if (!storage) return 0;
  const remove = [];
  const resetRooms = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (typeof key !== "string") continue;
    if (key === LEGACY_DESKTOP_ONLINE_KEY) {
      remove.push(key);
      continue;
    }
    if (!babyzStorageKey(key)) continue;
    if (KEPT_BABY_EXACT.has(key) || KEPT_BABY_PREFIXES.some(prefix => key.startsWith(prefix))) {
      if (key.startsWith(BABY) || key.startsWith(ADOPTION_PREFIX)) resetRooms.push(key);
      continue;
    }
    remove.push(key);
  }
  for (const key of remove) storage.removeItem(key);
  if (BABYZ_ROOMS.includes(defaultRoom)) {
    for (const key of resetRooms) {
      try {
        const raw = storage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.room !== defaultRoom) {
          parsed.room = defaultRoom;
          storage.setItem(key, JSON.stringify(parsed));
        }
      } catch {
        // Leave damaged records untouched rather than overwriting them.
      }
    }
  }
  return remove.length;
}

// Removes Babyz's photo and Local Files databases and every Babyz name; another game's databases and names stay.
// A browser without IndexedDB has no database to remove. Answers how many names were removed.
export async function resetBabyzStorage(storage, {
  indexedDB = globalThis.indexedDB,
  session = globalThis.sessionStorage,
  cacheStorage = (() => { try { return globalThis.caches ?? null; } catch { return null; } })(),
} = {}) {
  clearBabyzSession(session);
  if (indexedDB) {
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(BABYZ_GALLERY_DATABASE);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("The Babyz photos are in use by another tab."));
    });
    if (await babyzLocalFilesExists(indexedDB)) {
      await new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase(BABYZ_LOCAL_FILES_DATABASE);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("The Babyz local files are in use by another tab."));
      });
    }
  }
  try {
    const cache = typeof cacheStorage?.open === "function" ? await cacheStorage.open("reframed-loading-pictures-v1") : null;
    await cache?.delete?.("/__reframed-loading-screen/babyz.bmp");
  } catch {
    // CacheStorage can be unavailable on file origins or in headless checks.
  }
  const entries = babyzEntries(storage);
  const legacy = storage?.getItem?.(LEGACY_DESKTOP_ONLINE_KEY) !== null &&
    storage?.getItem?.(LEGACY_DESKTOP_ONLINE_KEY) !== undefined
    ? [LEGACY_DESKTOP_ONLINE_KEY]
    : [];
  for (const [key] of entries) storage.removeItem(key);
  for (const key of legacy) storage.removeItem(key);
  return entries.length + legacy.length;
}
