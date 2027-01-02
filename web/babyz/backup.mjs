// Back Up and Restore of what this browser keeps of Babyz (babyz/storage.md), in the container Petz 5 and Oddballz
// back up into (../shared/browser-file-backup.js), opened and checked with the parts the games share
// (../shared/browser-backup-core.js). The hosted stock house loads this module on entry. Other pages load it
// at first use. Only the commands in storage-page.mjs provide access to storage.
//
// The archive, readable with any ZIP tool:
// - backup.json, first: {format: "babyz-player-backup", version: 2, babies, settings, photos}. The format is the game's
//   mark: this Restore refuses Petz 5's and Oddballz's backups and says whose they are.
// - Babyz/Babies/<id>.baby: each native save, with the time of this backup for house babies in play.
//   backup.json lists each by its id, the SHA-256 of the file, its size and the room it is in.
// - Babyz/Settings/storage.json: the rooms' states (storage.mjs babyzRoomStateKey), the Baby Books among them
//   (book-plan.mjs), [key, value] pairs in key order, named in backup.json by SHA-256, size and key count. A book is
//   such a name, so it needs no field of its own and a version 2 Restore that knows no books restores it.
// - Babyz/Photos/<name>: each photo of the Picture Gallery as its file (photos.mjs), listed in photos as Petz 5's and
//   Oddballz's backups list theirs, {id, path: "Photos\<name>", size, ctime, mtime}. A photo's gallery name and star are
//   no part of its file and are not carried.
// A section with nothing in it has no entry and no member. Version 1, the form before photos, is still restored.
//
// Restore checks the whole archive before it writes: backup.json's shape, every member against its entry (size and
// SHA-256), every baby with the save reader's checks, every photo with the photo store's checks and every key; a member
// backup.json does not list refuses the backup, as does one it lists that is missing. Existing photos stay.
// The browser replaces the included sections while the photo transaction can still be aborted.
import {backupArchiveFilename, createBackupArchiveWriter} from "../shared/browser-file-backup.js";
import {GAME_BACKUP_FORMATS, GAME_BACKUP_LIST, backupDigest as digest, backupExactKeys as exactKeys, backupSettingsBytes,
  createBackupSettingsStore, openGameBackupArchive, readBackupSettingsMember} from "../shared/browser-backup-core.js";
import {bookName} from "./book-plan.mjs";
import {BABYZ_PHOTO_PREFIX, BABYZ_PHOTO_LIMIT} from "./photos.mjs";
import {BABYZ_PALETTE_LIMIT, BABYZ_PALETTES_FOLDER, BABYZ_SKIN_BYTES, BABYZ_SKIN_LIMIT, BABYZ_SKINZ_FOLDER,
  BABYZ_SPLASH_BYTES, BABYZ_SPLASH_FOLDER, BABYZ_SPLASH_LIMIT, BABYZ_TEXTURE_BYTES, BABYZ_TEXTURE_LIMIT,
  BABYZ_TEXTURES_FOLDER, NATIVE_SKIN_BMP_BYTES} from "./textures.mjs";
import {readCareFields, validFoodPreference} from "./care-fields.mjs";
import {adoptionProgress} from "./house-import.mjs";
import {roomToyPlan} from "./room-restore.mjs";
import {readBabySaveParts} from "./save-copy.mjs";
import {mergeRecordLibraries, readRecordLibrary, RECORDS_KEY} from "./record-library.mjs";
import {ADOPTION_PREFIX, GRANDMA_PREFIX, HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, BABYZ_ROOMS, babyRecord, babyzBabyId, babyzBabyKey, babyzBabySettingsKeys,
  babyzEntries, babyzFavoriteFoodKey, babyzRelationsKey, babyzRoomStateKey, babyzToyKey, babyzStorageKey, houseBaby, keptBabies, readAdoption, readMeetings,
  BABYZ_KITCHEN_FOODS, HOUSE_SAVE_BYTES, HOUSE_SAVE_COUNT, IMPORT_PREFIX, playmateIds, validAppearance} from "./storage.mjs";

export const BABYZ_BACKUP_FORMAT = GAME_BACKUP_FORMATS.babyz, BABYZ_BACKUP_VERSION = 2;
export const BABYZ_BACKUP_SETTINGS_MEMBER = "Babyz/Settings/storage.json", BABYZ_BACKUP_SETTINGS_FORMAT = "babyz-browser-settings";
// photoBytes is the photo store's own bound on a photo (browser-native-photo-storage.js BROWSER_PHOTO_MAX_BYTES).
// A baby can have twelve entries including care, clothes, words and a book.
// Leave space for 64 such sets alongside 256 room and household settings.
// settingsBytes holds the Baby Books with the rooms: two full books of long captions pass 1 MiB, and 16 MiB hold more
// than ten full books of the longest captions.
export const BABYZ_BACKUP_LIMITS = Object.freeze({babies: HOUSE_SAVE_COUNT, babyBytes: HOUSE_SAVE_BYTES, settingsKeys: 1024, settingsBytes: 16 * 1048576,
  photos: BABYZ_PHOTO_LIMIT, photoBytes: 64 * 1024 * 1024, textures: BABYZ_TEXTURE_LIMIT, textureBytes: BABYZ_TEXTURE_BYTES,
  palettes: BABYZ_PALETTE_LIMIT, paletteBytes: BABYZ_TEXTURE_BYTES,
  skins: BABYZ_SKIN_LIMIT, skinBytes: BABYZ_SKIN_BYTES,
  splashes: BABYZ_SPLASH_LIMIT, splashBytes: BABYZ_SPLASH_BYTES});
const MEMBER = /^(?:backup\.json|Babyz\/Babies\/[0-9a-f]{64}\.baby|Babyz\/Settings\/storage\.json|Babyz\/Photos\/[^/\\\x00-\x1f]+|Babyz\/Textures\/[^/\\\x00-\x1f]+|Babyz\/Palettes\/[^/\\\x00-\x1f]+|Babyz\/Skinz\/[^/\\\x00-\x1f]+|Babyz\/Splash\/[^/\\\x00-\x1f]+)$/;
const ID = /^[0-9a-f]{64}$/;
const babyMember = id => "Babyz/Babies/" + id + ".baby";
const PHOTO_PATHS = "Photos\\", PHOTO_MEMBERS = "Babyz/Photos/", STORE_PHOTO_PATHS = "PetzPix\\";
const TEXTURE_PATHS = "Textures\\", TEXTURE_MEMBERS = "Babyz/Textures/";
const PALETTE_PATHS = "Palettes\\", PALETTE_MEMBERS = "Babyz/Palettes/";
const SKIN_PATHS = "Skinz\\", SKIN_MEMBERS = "Babyz/Skinz/";
const SPLASH_PATHS = "Splash\\", SPLASH_MEMBERS = "Babyz/Splash/";
const LISTED = "Player backup files do not match its backup.json list.";
const MALFORMED_BABIES = "Babies backup has missing or malformed entries.";
const MALFORMED_PHOTOS = "Photo backup has missing or malformed entries.";
const MALFORMED_TEXTURES = "Texture backup has missing or malformed entries.";
const MALFORMED_PALETTES = "Palette backup has missing or malformed entries.";
const MALFORMED_SKINS = "Skin backup has missing or malformed entries.";
const MALFORMED_SPLASHES = "Loading screen backup has missing or malformed entries.";
const encoder = new TextEncoder();

function foreign(mark) {
  if (mark === BABYZ_BACKUP_FORMAT) return null;
  if (mark === GAME_BACKUP_FORMATS.petz) return "This is a Petz Reframed backup. Open File > Restore... in Petz Reframed.";
  if (mark === GAME_BACKUP_FORMATS.oddballz) return "This is a backup of Oddballz, not of Babyz. Restore it in Oddballz, with File > Restore... there.";
  return "This file is not a Babyz backup.";
}

// The photos of the gallery's store, read whole. photos: photos.mjs babyzPhotoStore, or null where the page keeps none.
async function keptPhotos(photos) {
  const album = photos ? await photos.open({create: false}) : null;
  if (!album) return [];
  try {
    return await album.loadFiles();
  } finally {
    album.close();
  }
}

async function keptTextures(textures) {
  const store = textures ? await textures.open({create: false}) : null;
  if (!store) return [];
  try {
    const {files} = await store.loadFiles({folders: [BABYZ_TEXTURES_FOLDER]});
    return files;
  } finally {
    store.close();
  }
}

async function keptPalettes(textures) {
  const store = textures ? await textures.open({create: false}) : null;
  if (!store) return [];
  try {
    const {files} = await store.loadFiles({folders: [BABYZ_PALETTES_FOLDER]});
    return files;
  } finally {
    store.close();
  }
}

async function keptSkins(skins) {
  const store = skins ? await skins.open({create: false}) : null;
  if (!store) return [];
  try {
    const {files} = await store.loadFiles({folders: [BABYZ_SKINZ_FOLDER]});
    return files;
  } finally {
    store.close();
  }
}

async function keptSplashes(textures) {
  const store = textures ? await textures.open({create: false}) : null;
  if (!store) return [];
  try {
    const {files} = await store.loadFiles({folders: [BABYZ_SPLASH_FOLDER]});
    return files;
  } finally {
    store.close();
  }
}

// Only a house baby can be selected in the public house. A prepared code adoption needs
// its own page. Check the pointer against this ZIP, never against the receiving browser.
function checkHousehold(settings, babies, houseFirst, unreadableIds) {
  const ids = [];
  const selected = settings.find(([key]) => key === HOUSE_BABY_KEY)?.[1];
  const emptySelection = selected === "";
  const group = settings.find(([key]) => key === HOUSE_PLAYMATES_KEY)?.[1];
  const home = new Set();
  const visiting = new Set();
  let householdCount = 0;
  for (const [key, value] of settings) {
    if (key === RECORDS_KEY) readRecordLibrary(value);
    if (key.startsWith(babyzFavoriteFoodKey("")) && !validFoodPreference(JSON.parse(value))) {
      throw new Error("Invalid favorite food or choice time.");
    }
    if (!key.startsWith(GRANDMA_PREFIX)) continue;
    const id = key.slice(GRANDMA_PREFIX.length);
    if (value !== "1" || id === selected) throw new Error("Invalid visit to Grandma's House.");
    visiting.add(id);
  }
  let included = false;
  for (const [key, value] of settings) {
    if (key.startsWith(IMPORT_PREFIX)) {
      const id = key.slice(IMPORT_PREFIX.length);
      const source = babies.find(baby => baby.id === id);
      if (!source || (value !== "" && !validAppearance(value)) ||
          settings.some(([key]) => key === ADOPTION_PREFIX + id)) {
        if (unreadableIds?.has(id) && id !== (selected ?? houseFirst)) {
          throw new Error("Back Up stopped because an imported baby cannot be read. " +
            "Use File Manager to download individual babies from Babyz or Grandma's House.");
        }
        throw new Error("The imported baby is missing or has invalid settings.");
      }
      readCareFields(source.save);
      if (id !== houseFirst) {
        householdCount++;
        if (!visiting.has(id)) home.add(id);
      }
      visiting.delete(id);
      if (selected === id) included = true;
    }
    if (!key.startsWith(ADOPTION_PREFIX)) continue;
    const record = readAdoption(key, value);
    const id = key.slice(ADOPTION_PREFIX.length);
    if (babies.some(baby => baby.id === id)) throw new Error("Two babies share a save identifier.");
    ids.push(id);
    if (record.house || id === houseFirst || visiting.has(id)) {
      householdCount++;
      if (!visiting.has(id)) home.add(id);
    }
    if (record.house && selected === id) included = true;
    // The first house baby is active when there is no explicit selection.
    if (record.house || selected !== undefined) visiting.delete(id);
  }
  if (visiting.size) throw new Error("A baby visiting Grandma's House is missing or still active.");
  if (emptySelection) {
    if (!householdCount) throw new Error("The selected house baby is missing from the backup.");
    if (group !== undefined) throw new Error("The Play Together group does not match the babies at home in this backup.");
  } else if (selected !== undefined && !included) {
    throw new Error("The selected house baby is missing from the backup.");
  }
  if (group !== undefined) {
    const active = selected ?? houseFirst, guests = playmateIds(group, active);
    if (!home.has(active) || !guests || guests.some(id => !home.has(id))) {
      throw new Error("The Play Together group does not match the babies at home in this backup.");
    }
  }
  return ids;
}

// Apply the backup limits to the merged settings too. Keeping later imports can put
// the browser over a limit even when the ZIP and existing settings each fit.
function checkedSettingsBytes(settings) {
  const bytes = settings.length ? backupSettingsBytes(BABYZ_BACKUP_SETTINGS_FORMAT, settings) : null;
  if (settings.length > BABYZ_BACKUP_LIMITS.settingsKeys || bytes?.length > BABYZ_BACKUP_LIMITS.settingsBytes) {
    throw new Error("The rooms and Baby Books of this browser are more than a backup carries.");
  }
  return bytes;
}

// File > Restore adds room and cabinet placements without replacing
// the rest of the house, the play group or any saved baby.
export async function restoreRoomToys({doc, file, files = [file], storage, confirm, atStart = babyzEntries(storage, babyzToyKey), beforeCommit}) {
  const before = [...atStart];
  const {changes, placed, skipped, extraLists} = await roomToyPlan(doc, files, new Map(before));
  const kitchen = changes.has(BABYZ_KITCHEN_FOODS) ?
    "\n\nChoose all rooms with food and the Kitchen cabinets together. Saved food and shelves take priority over later imports." : "";
  const ignored = extraLists ? "\n\nRestore ignores the Limbo and Toy Closet lists. They have no room placements." : "";
  if (!confirm("Restore " + placed + " and reopen the house? " + skipped +
      (skipped === 1 ? " record" : " records") + " skipped. Saved placements stay unchanged." + ignored + kitchen)) {
    throw new Error("Room restore cancelled.");
  }
  beforeCommit?.();
  const entries = babyzEntries(storage, babyzRoomStateKey);
  if (JSON.stringify(before) !== JSON.stringify(entries.filter(([key]) => babyzToyKey(key)))) {
    throw new Error("The toys changed while you were restoring the room. Please try again.");
  }
  const next = new Map(entries);
  for (const [key, value] of changes) next.set(key, value);
  checkedSettingsBytes([...next]);
  createBackupSettingsStore(storage, key => changes.has(key)).restoreEntries(changes);
  return "Placed " + placed + ".";
}

// Back Up. photos: as above. Answers {file, babies, settings, photos, leftOut}: the ZIP and the number of babies,
// room-state names and photos it holds; leftOut counts the babyz:baby: names that cannot be read, which stay in this
// browser as they are.
export async function exportBabyzBackup({storage, photos = null, textures = null, skins = null, liveVisits = new Map(), houseFirst}) {
  // Date playing babies in the ZIP without advancing local care times. If the
  // store is full, the first change of clothes or first word can be a new key.
  const visits = new Map();
  for (const stage of liveVisits.values()) stage(visits);
  const added = [...visits.keys()].filter(key => storage.getItem(key) === null);
  const count = storage.length;
  const source = {length: count + added.length, key: index => index < count ? storage.key(index) : added[index - count],
    getItem: key => visits.get(key) ?? storage.getItem(key)};
  const unreadableIds = houseFirst ? new Set() : null;
  const {babies, unreadable} = keptBabies(source, unreadableIds);
  const settings = babyzEntries(source, babyzRoomStateKey);
  checkHousehold(settings, babies, houseFirst, unreadableIds);
  if (babies.some(baby => baby.save.length > BABYZ_BACKUP_LIMITS.babyBytes)) {
    throw new Error("Back Up stopped because a saved baby exceeds the 1 MiB limit for Restore.");
  }
  const photoFiles = await keptPhotos(photos);
  const textureFiles = await keptTextures(textures);
  const paletteFiles = await keptPalettes(textures);
  const skinFiles = await keptSkins(skins);
  const splashFiles = await keptSplashes(textures);
  if (!babies.length && !settings.length && !photoFiles.length && !textureFiles.length &&
      !paletteFiles.length && !skinFiles.length && !splashFiles.length) {
    throw new Error("This browser keeps nothing of Babyz to back up.");
  }
  if (babies.length > BABYZ_BACKUP_LIMITS.babies) throw new Error("This browser keeps more babies than a backup carries.");
  if (photoFiles.length > BABYZ_BACKUP_LIMITS.photos) throw new Error("This browser keeps more photos than a backup carries.");
  if (textureFiles.length > BABYZ_BACKUP_LIMITS.textures) {
    throw new Error("This browser keeps more textures than a backup carries.");
  }
  if (paletteFiles.length > BABYZ_BACKUP_LIMITS.palettes) {
    throw new Error("This browser keeps more palettes than a backup carries.");
  }
  if (skinFiles.length > BABYZ_BACKUP_LIMITS.skins) {
    throw new Error("This browser keeps more Case skins than a backup carries.");
  }
  if (splashFiles.length > BABYZ_BACKUP_LIMITS.splashes) {
    throw new Error("This browser keeps more loading screens than a backup carries.");
  }
  const settingBytes = checkedSettingsBytes(settings);
  const listed = [];
  for (const baby of babies) {
    listed.push({key: baby.id, id: await digest(baby.save), size: baby.save.length, room: baby.room});
  }
  const manifest = {format: BABYZ_BACKUP_FORMAT, version: BABYZ_BACKUP_VERSION,
    ...(listed.length ? {babies: listed} : {}),
    ...(settingBytes ? {settings: {id: await digest(settingBytes), size: settingBytes.length, keys: settings.length}} : {}),
    ...(photoFiles.length ? {photos: photoFiles.map(photo => ({id: photo.id, path: PHOTO_PATHS + photo.name,
      size: photo.bytes.length, ctime: photo.stat.ctime, mtime: photo.stat.mtime}))} : {}),
    ...(textureFiles.length ? {textures: textureFiles.map(tex => ({id: tex.id, path: TEXTURE_PATHS + tex.name,
      size: tex.bytes.length, ctime: tex.stat.ctime, mtime: tex.stat.mtime}))} : {}),
    ...(paletteFiles.length ? {palettes: paletteFiles.map(pal => ({id: pal.id, path: PALETTE_PATHS + pal.name,
      size: pal.bytes.length, ctime: pal.stat.ctime, mtime: pal.stat.mtime}))} : {}),
    ...(skinFiles.length ? {skins: skinFiles.map(skin => ({id: skin.id, path: SKIN_PATHS + skin.name,
      size: skin.bytes.length, ctime: skin.stat.ctime, mtime: skin.stat.mtime}))} : {}),
    ...(splashFiles.length ? {splashes: splashFiles.map(splash => ({id: splash.id, path: SPLASH_PATHS + splash.name,
      size: splash.bytes.length, ctime: splash.stat.ctime, mtime: splash.stat.mtime}))} : {})};
  const writer = createBackupArchiveWriter();
  writer.add(GAME_BACKUP_LIST, {bytes: encoder.encode(JSON.stringify(manifest))});
  for (const baby of babies) writer.add(babyMember(baby.id), {bytes: baby.save});
  if (settingBytes) writer.add(BABYZ_BACKUP_SETTINGS_MEMBER, {bytes: settingBytes});
  for (const photo of photoFiles) writer.add(PHOTO_MEMBERS + photo.name, {bytes: photo.bytes});
  for (const tex of textureFiles) writer.add(TEXTURE_MEMBERS + tex.name, {bytes: tex.bytes});
  for (const pal of paletteFiles) writer.add(PALETTE_MEMBERS + pal.name, {bytes: pal.bytes});
  for (const skin of skinFiles) writer.add(SKIN_MEMBERS + skin.name, {bytes: skin.bytes});
  for (const splash of splashFiles) writer.add(SPLASH_MEMBERS + splash.name, {bytes: splash.bytes});
  return {file: new File(writer.finish(), backupArchiveFilename(BABYZ_BACKUP_FORMAT), {type: "application/zip", lastModified: 0}),
    babies: babies.length, settings: settings.length, photos: photoFiles.length,
    ...(textureFiles.length ? {textures: textureFiles.length} : {}),
    ...(paletteFiles.length ? {palettes: paletteFiles.length} : {}),
    ...(skinFiles.length ? {skins: skinFiles.length} : {}),
    ...(splashFiles.length ? {splashes: splashFiles.length} : {}),
    leftOut: unreadable};
}

// backup.json's babies, checked for their shape alone.
function listedBabies(list) {
  if (!Array.isArray(list) || !list.length || list.length > BABYZ_BACKUP_LIMITS.babies) throw new Error(MALFORMED_BABIES);
  const seen = new Set();
  for (const entry of list) {
    if (!exactKeys(entry, ["key", "id", "size", "room"]) || !ID.test(entry.key) || seen.has(entry.key) || !ID.test(entry.id) ||
        !Number.isSafeInteger(entry.size) || entry.size < 1 || entry.size > BABYZ_BACKUP_LIMITS.babyBytes ||
        !BABYZ_ROOMS.includes(entry.room)) throw new Error(MALFORMED_BABIES);
    seen.add(entry.key);
  }
  return list;
}

// backup.json's photos, checked for their shape alone; each with the member that holds it. The photo store checks the
// names and the files (browserPhotoBackupEntries).
function listedPhotos(list) {
  if (!Array.isArray(list) || !list.length || list.length > BABYZ_BACKUP_LIMITS.photos) throw new Error(MALFORMED_PHOTOS);
  return list.map(entry => {
    const name = typeof entry?.path === "string" && entry.path.startsWith(PHOTO_PATHS) ? entry.path.slice(PHOTO_PATHS.length) : "";
    if (!exactKeys(entry, ["id", "path", "size", "ctime", "mtime"]) || !name || /[\\/]/.test(name) || !ID.test(entry.id) ||
        !Number.isSafeInteger(entry.size) || entry.size < 1 || entry.size > BABYZ_BACKUP_LIMITS.photoBytes) throw new Error(MALFORMED_PHOTOS);
    return {entry, member: PHOTO_MEMBERS + name};
  });
}

function listedTextures(list) {
  if (!Array.isArray(list) || !list.length || list.length > BABYZ_BACKUP_LIMITS.textures) {
    throw new Error(MALFORMED_TEXTURES);
  }
  return list.map(entry => {
    const name = typeof entry?.path === "string" && entry.path.startsWith(TEXTURE_PATHS)
      ? entry.path.slice(TEXTURE_PATHS.length)
      : "";
    if (!exactKeys(entry, ["id", "path", "size", "ctime", "mtime"]) || !name || /[\\/]/.test(name) || !ID.test(entry.id) ||
        !Number.isSafeInteger(entry.size) || entry.size < 54 || entry.size > BABYZ_BACKUP_LIMITS.textureBytes) {
      throw new Error(MALFORMED_TEXTURES);
    }
    return {entry, name, member: TEXTURE_MEMBERS + name};
  });
}

function listedPalettes(list) {
  if (!Array.isArray(list) || !list.length || list.length > BABYZ_BACKUP_LIMITS.palettes) {
    throw new Error(MALFORMED_PALETTES);
  }
  return list.map(entry => {
    const name = typeof entry?.path === "string" && entry.path.startsWith(PALETTE_PATHS)
      ? entry.path.slice(PALETTE_PATHS.length)
      : "";
    if (!exactKeys(entry, ["id", "path", "size", "ctime", "mtime"]) || !name || /[\\/]/.test(name) || !ID.test(entry.id) ||
        !Number.isSafeInteger(entry.size) || entry.size < 2 || entry.size > BABYZ_BACKUP_LIMITS.paletteBytes) {
      throw new Error(MALFORMED_PALETTES);
    }
    return {entry, name, member: PALETTE_MEMBERS + name};
  });
}

function listedSkins(list) {
  if (!Array.isArray(list) || !list.length || list.length > BABYZ_BACKUP_LIMITS.skins) {
    throw new Error(MALFORMED_SKINS);
  }
  return list.map(entry => {
    const name = typeof entry?.path === "string" && entry.path.startsWith(SKIN_PATHS)
      ? entry.path.slice(SKIN_PATHS.length)
      : "";
    if (!exactKeys(entry, ["id", "path", "size", "ctime", "mtime"]) || !name || /[\\/]/.test(name) || !ID.test(entry.id) ||
        !Number.isSafeInteger(entry.size) || entry.size < NATIVE_SKIN_BMP_BYTES || entry.size > BABYZ_BACKUP_LIMITS.skinBytes) {
      throw new Error(MALFORMED_SKINS);
    }
    return {entry, name, member: SKIN_MEMBERS + name};
  });
}

function listedSplashes(list) {
  if (!Array.isArray(list) || !list.length || list.length > BABYZ_BACKUP_LIMITS.splashes) {
    throw new Error(MALFORMED_SPLASHES);
  }
  return list.map(entry => {
    const name = typeof entry?.path === "string" && entry.path.startsWith(SPLASH_PATHS)
      ? entry.path.slice(SPLASH_PATHS.length)
      : "";
    if (!exactKeys(entry, ["id", "path", "size", "ctime", "mtime"]) || !name || /[\\/]/.test(name) || !ID.test(entry.id) ||
        !Number.isSafeInteger(entry.size) || entry.size < 58 || entry.size > BABYZ_BACKUP_LIMITS.splashBytes) {
      throw new Error(MALFORMED_SPLASHES);
    }
    return {entry, name, member: SPLASH_MEMBERS + name};
  });
}

// Books use the baby's name. Keep the exact key and pages of a baby left in place.
// The chooser compares names without case. A shared name cannot safely identify a book to replace.
function keepBabyBooks(storage, current, next, babies, houseFirst) {
  const books = new Map();
  for (const [key, value] of current) {
    const name = bookName(key)?.toLowerCase();
    if (name) books.set(name, {key, value, owners: 0, retained: false, conflict: books.has(name)});
  }
  // A book arriving from another house must not attach to a namesake who
  // never had a page here. It can be installed if its own baby is the only one.
  for (const key of next.keys()) {
    const name = bookName(key)?.toLowerCase();
    if (name && !books.has(name)) books.set(name, {owners: 0, conflict: true});
  }
  if (!books.size && ![...next.keys()].some(key => key.startsWith(ADOPTION_PREFIX) || key.startsWith(IMPORT_PREFIX))) return;
  // House babies also appear in the chooser before their first page. Count only
  // the final roster, including visitors at Grandma's and excluding private saves.
  const roster = new Set();
  const inHouse = (key, record) => record.house || key === ADOPTION_PREFIX + houseFirst;
  function owner(name, retained, inRoster) {
    const folded = name.toLowerCase();
    if (inRoster) {
      if (!retained && roster.has(folded)) {
        throw new Error("Two babies would share the Baby Book for " + name + ". Rename one baby and try restoring again.");
      }
      roster.add(folded);
    }
    const book = books.get(folded);
    if (!book) return;
    book.owners++;
    book.retained ||= retained;
  }
  for (const [key, value] of current) {
    if (!key.startsWith(ADOPTION_PREFIX)) continue;
    try {
      const record = readAdoption(key, value), retained = !next.has(key);
      owner(record.name, retained, retained && inHouse(key, record));
    } catch {
      // An unreadable adoption supplies no name to the chooser.
    }
  }
  for (const {id, save} of keptBabies(storage).babies) {
    const imported = storage.getItem(IMPORT_PREFIX + id) !== null;
    const retained = !babies || (imported && !next.has(babyzBabyKey(id)));
    owner(readBabySaveParts(save).name, retained, retained && imported);
  }
  for (const {id, save} of babies ?? []) owner(readBabySaveParts(save).name, false, next.has(IMPORT_PREFIX + id));
  for (const [key, value] of next) {
    if (key.startsWith(ADOPTION_PREFIX)) {
      const record = readAdoption(key, value);
      owner(record.name, false, inHouse(key, record));
    }
    const book = books.get(bookName(key)?.toLowerCase());
    if (book && (book.key !== key || book.value !== value)) book.conflict = true;
  }
  for (const book of books.values()) {
    if (!book.retained) continue;
    if (book.owners > 1 || book.conflict) {
      throw new Error("Restore stopped because a Baby Book has a conflicting name or different pages. No book was replaced.");
    }
    next.set(book.key, book.value);
  }
}

// Cameras in different households both start at zero. Keep the existing photographs and reserve
// every incoming name before finding another number for a conflict. Repeated restores reuse
// the identical file already added under that number.
function placePhotos(entries, catalog, records) {
  const current = new Map(catalog.map(item => [item.key, item]));
  const reserved = new Set(entries.map(entry => entry.key));
  const used = new Set([...current.keys(), ...reserved]);
  const moved = new Map();
  for (const entry of entries) {
    const previous = current.get(entry.key);
    // A damaged photo still has its old ID. Preserve that row and recover
    // the backup under a different number so the gallery can open it.
    if (!previous || (previous.id === entry.id && !previous.damaged)) continue;
    const extension = entry.key.slice(entry.key.lastIndexOf("."));
    let key = catalog.find(item => !reserved.has(item.key) && item.id === entry.id &&
      item.key.endsWith(extension) && !item.damaged)?.key;
    for (let n = 0; !key && n < BABYZ_PHOTO_LIMIT; n++) {
      const name = BABYZ_PHOTO_PREFIX + n + extension;
      if (!used.has(name)) key = name;
    }
    if (!key) throw new Error("The Picture Gallery is full. Free space before restoring these photos.");
    moved.set(entry.key, {id: entry.id, key});
    reserved.add(key);
    used.add(key);
    entry.key = entry.name = key;
  }
  if (used.size > BABYZ_PHOTO_LIMIT) throw new Error("The Picture Gallery is full. Free space before restoring these photos.");
  if (!moved.size) return;
  // Only adjust the incoming links. A deleted picture's number can belong to another photo now.
  for (const pair of records) {
    const book = bookName(pair[0]);
    if (!book && !pair[0].includes(":toy:")) continue;
    let record;
    try { record = JSON.parse(pair[1]); } catch { continue; }
    let changed = false;
    for (const page of book && Array.isArray(record?.pages) ? record.pages : [record]) {
      const replacement = moved.get(page?.photo?.key);
      if (replacement && page.photo.id === replacement.id) {
        page.photo.key = replacement.key;
        changed = true;
      }
    }
    if (changed) pair[1] = JSON.stringify(record);
  }
}

// Both restore commands check the entire archive before changing any records.
async function readBabyzBackup(file, photos, houseFirst, textures = null, skins = null) {
  const {manifest: listed, members} = await openGameBackupArchive(file, MEMBER, foreign);
  const manifest = listed ?? {}, withBabies = Object.hasOwn(manifest, "babies"), withSettings = Object.hasOwn(manifest, "settings");
  const withPhotos = Object.hasOwn(manifest, "photos");
  const withTextures = Object.hasOwn(manifest, "textures");
  const withPalettes = Object.hasOwn(manifest, "palettes");
  const withSkins = Object.hasOwn(manifest, "skins");
  const withSplashes = Object.hasOwn(manifest, "splashes");
  if (Number.isSafeInteger(manifest.version) && manifest.version > BABYZ_BACKUP_VERSION) {
    throw new Error("This backup was made by a newer Babyz page than this one. Update the page, then restore again.");
  }
  if (!exactKeys(manifest, ["format", "version", ...(withBabies ? ["babies"] : []), ...(withSettings ? ["settings"] : []),
    ...(withPhotos ? ["photos"] : []), ...(withTextures ? ["textures"] : []),
    ...(withPalettes ? ["palettes"] : []), ...(withSkins ? ["skins"] : []), ...(withSplashes ? ["splashes"] : [])]) ||
      ![1, BABYZ_BACKUP_VERSION].includes(manifest.version) ||
      (withPhotos || withTextures || withPalettes || withSkins || withSplashes) && manifest.version === 1) {
    throw new Error("This file is not a supported Babyz backup.");
  }
  if (!withBabies && !withSettings && !withPhotos && !withTextures && !withPalettes && !withSkins && !withSplashes) {
    throw new Error("This backup holds no baby, no room and no photo.");
  }
  const entries = withBabies ? listedBabies(manifest.babies) : [];
  const photoList = withPhotos ? listedPhotos(manifest.photos) : [];
  const textureList = withTextures ? listedTextures(manifest.textures) : [];
  const paletteList = withPalettes ? listedPalettes(manifest.palettes) : [];
  const skinList = withSkins ? listedSkins(manifest.skins) : [];
  const splashList = withSplashes ? listedSplashes(manifest.splashes) : [];
  const expected = [...entries.map(entry => babyMember(entry.key)), ...(withSettings ? [BABYZ_BACKUP_SETTINGS_MEMBER] : []),
    ...photoList.map(photo => photo.member), ...textureList.map(tex => tex.member),
    ...paletteList.map(pal => pal.member), ...skinList.map(skin => skin.member),
    ...splashList.map(splash => splash.member)];
  if (expected.length !== members.size || expected.some(member => !members.has(member))) throw new Error(LISTED);
  if (photoList.length && !photos) {
    throw new Error("This backup has photos, which this page cannot keep. Open the page from the game's server, then restore again.");
  }
  if (textureList.length && !textures) {
    throw new Error("This backup has textures, which this page cannot keep. Open the page from the game's server, then restore again.");
  }
  if (paletteList.length && !textures) {
    throw new Error("This backup has palettes, which this page cannot keep. Open the page from the game's server, then restore again.");
  }
  if (skinList.length && !skins) {
    throw new Error("This backup has Case skins, which this page cannot keep. Open the page from the game's server, then restore again.");
  }
  if (splashList.length && !textures) {
    throw new Error("This backup has loading screens, which this page cannot keep. Open the page from the game's server, then restore again.");
  }
  // Every member is read now, with its SHA-256: a baby and the settings are small, and a photo, texture, palette or Case skin is
  // within its store's own bound.
  const ids = new Map(), bytesOf = new Map(), files = new Map();
  for (const [member, found] of members) {
    const limit = member === BABYZ_BACKUP_SETTINGS_MEMBER ? BABYZ_BACKUP_LIMITS.settingsBytes :
      member.startsWith(PHOTO_MEMBERS) ? BABYZ_BACKUP_LIMITS.photoBytes :
      member.startsWith(TEXTURE_MEMBERS) ? BABYZ_BACKUP_LIMITS.textureBytes :
      member.startsWith(PALETTE_MEMBERS) ? BABYZ_BACKUP_LIMITS.paletteBytes :
      member.startsWith(SKIN_MEMBERS) ? BABYZ_BACKUP_LIMITS.skinBytes :
      member.startsWith(SPLASH_MEMBERS) ? BABYZ_BACKUP_LIMITS.splashBytes : BABYZ_BACKUP_LIMITS.babyBytes;
    if (found.size > limit) throw new Error("This backup holds more than a Babyz page keeps.");
    const bytes = await found.read(), id = await digest(bytes);
    bytesOf.set(member, bytes);
    ids.set(member, id);
    files.set(id, bytes);
  }
  if (photoList.some(({entry, member}) => ids.get(member) !== entry.id)) throw new Error(LISTED);
  if (textureList.some(({entry, member}) => ids.get(member) !== entry.id)) throw new Error(LISTED);
  if (paletteList.some(({entry, member}) => ids.get(member) !== entry.id)) throw new Error(LISTED);
  if (skinList.some(({entry, member}) => ids.get(member) !== entry.id)) throw new Error(LISTED);
  if (splashList.some(({entry, member}) => ids.get(member) !== entry.id)) throw new Error(LISTED);
  // The photo store's own checks, in the paths below C:\Petz its entries name.
  const photoEntries = photoList.length ? await photos.entries(photoList.map(({entry}) =>
    ({...entry, path: STORE_PHOTO_PATHS + entry.path.slice(PHOTO_PATHS.length)})), files) : [];
  const textureEntries = textureList.length ? await textures.entries(textureList, bytesOf) : [];
  const paletteEntries = paletteList.length ? await textures.paletteEntries(paletteList, bytesOf) : [];
  const skinEntries = skinList.length ? await skins.entries(skinList, bytesOf) : [];
  const splashEntries = splashList.length ? await textures.splashEntries(splashList, bytesOf) : [];
  const babies = withBabies ? entries.map(entry => {
    const member = babyMember(entry.key), save = bytesOf.get(member);
    if (save.length !== entry.size || ids.get(member) !== entry.id) throw new Error(LISTED);
    try {
      readBabySaveParts(save);
    } catch (error) {
      throw new Error("A baby of this backup is not a save the game can read: " + error.message);
    }
    return {id: entry.key, room: entry.room, save};
  }) : null;
  const settings = withSettings ? readBackupSettingsMember(manifest.settings, bytesOf.get(BABYZ_BACKUP_SETTINGS_MEMBER),
    ids.get(BABYZ_BACKUP_SETTINGS_MEMBER), {format: BABYZ_BACKUP_SETTINGS_FORMAT, accepts: babyzRoomStateKey}) : null;
  if (settings && settings.length > BABYZ_BACKUP_LIMITS.settingsKeys) throw new Error("Settings backup holds more than this game keeps.");
  // Code adoptions are small care records in settings, separate from the native saves.
  const adoptions = checkHousehold(settings ?? [], babies ?? [], houseFirst);
  return {babies, settings, adoptions, photoEntries, textureEntries, paletteEntries, skinEntries, splashEntries, withBabies, withSettings};
}

// Restore only the selected adoption. The same roster slot identifies every
// house's starter, so require its permanent id on both sides, even after a rename.
export async function restoreAdoptionFromBackup({file, storage, photos, textures = null, skins = null, houseFirst, id, catalog, matches,
  day, confirm, currentBaby, liveVisits}) {
  const {settings} = await readBabyzBackup(file, photos, houseFirst, textures, skins);
  currentBaby();
  const key = ADOPTION_PREFIX + id, record = settings?.find(([name]) => name === key);
  const here = readAdoption(key, storage.getItem(key)), saved = record && readAdoption(...record);
  if (!saved || (id === houseFirst ? !here.nativeId || saved.nativeId !== here.nativeId : !here.house || !saved.house)) {
    throw new Error("This backup cannot identify the same baby. Choose a ZIP made after saving this adoption.");
  }
  const changes = adoptionProgress(settings, id, catalog, matches, day);
  if (!confirm("Restore progress for " + here.name + " from the backup of " + saved.name + "?\n\n" +
    "This replaces care, growth, clothes, words and preferences. The current name, appearance, " +
    "playmates, rooms, books and photos stay here.")) throw new Error("Restore cancelled.");
  currentBaby();
  // A reload also ends the playmates' visits. Keep their progress and any pending
  // relationships in the same write so a full store can roll back every change.
  const next = new Map();
  for (const stage of liveVisits.values()) {
    if (!stage()) throw new Error("Another tab changed a baby. Reload and try again.");
    stage(next);
  }
  next.set(key, JSON.stringify({...here, care: saved.care, playedAt: saved.playedAt}));
  for (const [name, value] of changes) next.set(name, value);
  const settingsAfter = new Map(babyzEntries(storage, babyzRoomStateKey));
  for (const [name, value] of next) {
    if (!babyzRoomStateKey(name)) continue;
    if (value === null) settingsAfter.delete(name);
    else settingsAfter.set(name, value);
  }
  checkedSettingsBytes([...settingsAfter]);
  const store = createBackupSettingsStore(storage, name => next.has(name));
  store.restoreEntries([...next].filter(([, value]) => value !== null));
  return "Restored progress for " + here.name + ".";
}

// Only a full restore opens the gallery and installs photos and room settings.
export async function restoreBabyzBackup({file, storage, photos = null, textures = null, skins = null, houseFirst, savedHere, confirm,
  atStart = new Map(babyzEntries(storage)), liveVisits = new Map()}) {
  const {babies, settings, adoptions, photoEntries, textureEntries, paletteEntries, skinEntries, splashEntries, withBabies, withSettings} =
    await readBabyzBackup(file, photos, houseFirst, textures, skins);
  // Before Save the starter has no separate ID. A retained baby can already
  // know that starter, including a meeting the browser could not write yet.
  function keepsMeeting(starter) {
    for (const key of atStart.keys()) {
      const id = babyzBabyId(key) ?? (key.startsWith(ADOPTION_PREFIX) ? key.slice(ADOPTION_PREFIX.length) : null);
      if (!id || adoptions.includes(id) || babies?.some(baby => baby.id === id)) continue;
      if (!key.startsWith(ADOPTION_PREFIX) && !atStart.has(IMPORT_PREFIX + id)) continue;
      const field = babyzRelationsKey(id);
      if (readMeetings(id, savedHere?.get(field) ?? atStart.get(field)).has(starter)) return true;
      const stage = liveVisits.get(key);
      if (!stage) continue;
      const pending = new Map();
      stage(pending);
      if (readMeetings(id, pending.get(field)).has(starter)) return true;
    }
    return false;
  }
  // The starter shares a storage key across houses. Two individually saved starters
  // have separate identities even when both households chose the same name.
  const displaced = new Set(), unconfirmed = new Set();
  for (const [key, value] of settings ?? []) {
    if (!key.startsWith(ADOPTION_PREFIX) || !atStart.has(key)) continue;
    const incoming = readAdoption(key, value);
    let local;
    try {
      local = readAdoption(key, atStart.get(key));
    } catch {
      continue; // An unreadable local record can be recovered from the backup.
    }
    const starter = key.slice(ADOPTION_PREFIX.length);
    if (local.nativeId && incoming.nativeId === local.nativeId) continue;
    if (!local.nativeId) {
      if (!incoming.nativeId && starter !== houseFirst) continue;
      if (!keepsMeeting(starter)) {
        unconfirmed.add(starter);
        continue;
      }
    }
    const warning = !local.nativeId ? "This house has no ID to confirm this is the same first baby." :
      incoming.nativeId ? "This backup contains a different first baby." :
      "This backup has no ID to confirm this is the same first baby.";
    if (confirm?.(warning + " Replace " + local.name + " and their progress with " +
        incoming.name + " from the backup? Babies staying here will lose their browser memories of " + local.name +
        ". Cancel to back up this house first.") !== true) {
      throw new Error("Restore cancelled. Your first baby is still here.");
    }
    displaced.add(starter);
  }
  // The last synchronous step of the photo transaction writes the baby's and rooms' records. A localStorage
  // exception aborts the transaction. If IndexedDB then fails to commit, put the previous records back.
  const records = [...(babies ?? []).map(baby => [babyzBabyKey(baby.id), babyRecord(baby)]), ...(settings ?? [])];
  let rollback, added = 0;
  function replaceRecords(result) {
    // A different tab can take a reserved name while a picture is being packed.
    if (result?.kept) throw new Error("The Picture Gallery changed. Try restoring again.");
    if (result?.skipped?.length) throw new Error("Could not restore the photo " + result.skipped[0] + ".");
    const next = new Map(records), visits = new Map();
    // Include a retained baby's visit in the same write and rollback, even when
    // its section is absent. A native section replaces private prepared saves.
    for (const [key, stage] of liveVisits) {
      if (next.has(key)) continue;
      const id = babyzBabyId(key);
      if (withBabies && id && storage.getItem(IMPORT_PREFIX + id) === null) continue;
      stage(visits);
    }
    if (!records.length && !visits.size) return;
    const included = key => babyzStorageKey(key) && (visits.has(key) || (babyzRoomStateKey(key) ? withSettings : withBabies));
    const store = createBackupSettingsStore(storage, included);
    const current = store.loadEntries();
    // An id also identifies wardrobe, development and preferences. Do not
    // merge different kinds of saves into one set of settings.
    const conflict = "A saved baby already uses this identifier for another kind of save.";
    for (const id of adoptions) {
      if (storage.getItem(babyzBabyKey(id)) !== null) throw new Error(conflict);
    }
    for (const {id} of babies ?? []) {
      const imported = storage.getItem(IMPORT_PREFIX + id) !== null;
      if (storage.getItem(ADOPTION_PREFIX + id) !== null ||
          (storage.getItem(babyzBabyKey(id)) !== null && imported !== next.has(IMPORT_PREFIX + id))) {
        throw new Error(conflict);
      }
    }
    if (withSettings) {
      keepBabyBooks(storage, current, next, babies, houseFirst);
      const library = storage.getItem(RECORDS_KEY);
      if (library !== null) next.set(RECORDS_KEY, mergeRecordLibraries(next.get(RECORDS_KEY) ?? null, library));
    }
    // Care that has no place in the native save lives among the settings. Keep
    // it with any baby left in place by a restore of another house.
    function keepSettings(id) {
      for (const name of babyzBabySettingsKeys(id)) {
        const kept = storage.getItem(name);
        if (kept === null) next.delete(name);
        else next.set(name, kept);
      }
      // A retained baby knew the old starter under the shared house key. Include
      // unsaved meetings in the same check so a pending visit cannot put it back.
      if (displaced.size || unconfirmed.size) {
        const key = babyzRelationsKey(id);
        const peers = readMeetings(id, visits.get(key) ?? next.get(key));
        // A meeting during the photo import needs consent before it can be removed.
        for (const starter of unconfirmed) {
          if (peers.has(starter)) throw new Error("A baby met the first baby while restoring. Try restoring again.");
        }
        const count = peers.size;
        for (const starter of displaced) peers.delete(starter);
        if (peers.size !== count) visits.set(key, JSON.stringify(Object.fromEntries(peers)));
      }
    }
    let firstAway = false;
    for (const [key, value] of current) {
      if (!withSettings || !key.startsWith(ADOPTION_PREFIX) || next.has(key)) continue;
      next.set(key, value);
      const id = key.slice(ADOPTION_PREFIX.length);
      keepSettings(id);
      if (next.has(GRANDMA_PREFIX + id) && !readAdoption(key, value).house) firstAway = true;
    }
    // Like a later adoption, a house import absent from an older backup stays
    // playable with its own settings. Private prepared saves keep their replacement rules.
    if (withBabies) {
      for (const [key, value] of current) {
        const id = babyzBabyId(key);
        if (!id || next.has(key) || storage.getItem(IMPORT_PREFIX + id) === null) continue;
        next.set(key, value);
        if (withSettings) keepSettings(id);
      }
      if ([...next.keys()].filter(babyzBabyId).length > BABYZ_BACKUP_LIMITS.babies) {
        throw new Error("Restoring this backup would exceed the saved baby limit.");
      }
    }
    if (withSettings && !withBabies) {
      for (let i = 0; i < storage.length; i++) {
        const id = babyzBabyId(storage.key(i));
        if (id !== null) keepSettings(id);
      }
    }
    // Only a ZIP containing the stock first baby can select it by omitting the key.
    // An adoption prepared for a separate page also has no house flag or selection.
    if (withSettings && !next.has(HOUSE_BABY_KEY) && !adoptions.includes(houseFirst)) {
      if (storage.getItem(HOUSE_BABY_KEY) === "") {
        next.set(HOUSE_BABY_KEY, "");
      } else {
        const active = houseBaby(storage, null);
        if (active && !next.has(GRANDMA_PREFIX + active.id)) next.set(HOUSE_BABY_KEY, active.id);
        else if (firstAway) throw new Error("Restoring this backup would leave the active baby at Grandma's House.");
        // A rooms-only or private-page ZIP leaves the household in play. A stock
        // ZIP without a group opens solo, even if later house babies are retained.
        const group = storage.getItem(HOUSE_PLAYMATES_KEY);
        const guests = playmateIds(group, next.get(HOUSE_BABY_KEY) ?? houseFirst);
        if (guests && !guests.some(id => next.has(GRANDMA_PREFIX + id))) next.set(HOUSE_PLAYMATES_KEY, group);
      }
    }
    for (const [key, value] of visits) next.set(key, value);
    if (withSettings) checkedSettingsBytes([...next].filter(([key]) => babyzRoomStateKey(key)));
    // The ZIP and photos are read asynchronously. An intentional restore may replace the
    // active page’s automatic care updates. Another tab’s newer values still take precedence.
    const before = new Map(current);
    const affected = new Set([...atStart.keys(), ...before.keys(), ...next.keys()]);
    for (const key of affected) {
      if (!included(key)) continue;
      const expected = savedHere?.has(key) ? savedHere.get(key) : atStart.get(key);
      if (before.get(key) !== expected && next.get(key) !== before.get(key)) {
        throw new Error("Babyz changed while the backup was being checked. Review the latest progress and try again.");
      }
    }
    store.restoreEntries(next);
    rollback = () => {
      // A different tab can save between the last gallery request and its commit.
      const undo = new Map(store.loadEntries());
      // A concurrent save keeps the whole baby together. Reverting just its
      // import setting could strand the file outside the house roster.
      const keep = new Set();
      // Applying a group need not write anything to the newly invited baby.
      // Keep the records required by the newer choice, including a solo switch.
      const playing = new Set();
      if (undo.get(HOUSE_BABY_KEY) !== next.get(HOUSE_BABY_KEY) ||
          undo.get(HOUSE_PLAYMATES_KEY) !== next.get(HOUSE_PLAYMATES_KEY)) {
        keep.add(HOUSE_BABY_KEY);
        keep.add(HOUSE_PLAYMATES_KEY);
        const lead = undo.get(HOUSE_BABY_KEY) ?? houseFirst;
        playing.add(lead);
        for (const guest of playmateIds(undo.get(HOUSE_PLAYMATES_KEY), lead) ?? []) playing.add(guest);
      }
      for (const key of new Set([...affected, ...undo.keys()])) {
        const id = babyzBabyId(key) ?? (key.startsWith(ADOPTION_PREFIX) ? key.slice(ADOPTION_PREFIX.length) : null);
        if (!id) continue;
        const group = [key, ...babyzBabySettingsKeys(id)];
        if (playing.has(id) || group.some(name => undo.get(name) !== next.get(name))) {
          for (const name of group) keep.add(name);
        }
      }
      for (const key of affected) {
        if (keep.has(key) || undo.get(key) !== next.get(key)) continue;
        if (before.has(key)) undo.set(key, before.get(key));
        else undo.delete(key);
      }
      store.restoreEntries(undo);
    };
  }
  let localStore = null, skinStore = null, addedTextures = 0, addedPalettes = 0, addedSkins = 0, addedSplashes = 0;
  const babyzStoreEntries = [...textureEntries, ...paletteEntries, ...splashEntries];
  try {
    if (babyzStoreEntries.length) {
      localStore = await textures.open({create: true});
      await localStore.fits(babyzStoreEntries);
    }
    if (skinEntries.length) {
      skinStore = await skins.open({create: true});
      await skinStore.fits(skinEntries);
    }
    if (photoEntries.length) {
      const album = await photos.open({create: true});
      try {
        placePhotos(photoEntries, await album.catalog(), records);
        added = (await album.restoreFiles(photoEntries, {beforeCommit: replaceRecords})).imported;
      } catch (error) {
        rollback?.();
        throw error;
      } finally {
        album.close();
      }
    } else replaceRecords();
    if (localStore || skinStore) {
      try {
        if (textureEntries.length) addedTextures = (await localStore.restoreFiles(textureEntries)).imported;
        if (paletteEntries.length) addedPalettes = (await localStore.restoreFiles(paletteEntries)).imported;
        if (skinEntries.length) addedSkins = (await skinStore.restoreFiles(skinEntries)).imported;
        if (splashEntries.length) addedSplashes = (await localStore.restoreFiles(splashEntries)).imported;
      } catch (error) {
        rollback?.();
        throw error;
      }
    }
  } finally {
    localStore?.close();
    skinStore?.close();
  }
  return {babies: babies?.length ?? 0, settings: settings?.length ?? 0, photos: added,
          ...(addedTextures ? {textures: addedTextures} : {}),
          ...(addedPalettes ? {palettes: addedPalettes} : {}),
          ...(addedSkins ? {skins: addedSkins} : {}),
          ...(addedSplashes ? {splashes: addedSplashes} : {}),
          ...(adoptions.length ? {adoptions} : {})};
}
