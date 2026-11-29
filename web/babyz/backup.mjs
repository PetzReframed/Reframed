// Back Up and Restore of what this browser keeps of Babyz (babyz/storage.md), in the container Petz 5 and Oddballz
// back up into (../shared/browser-file-backup.js), opened and checked with the parts the games share
// (../shared/browser-backup-core.js). The page loads this module when its Back Up or Restore button is first used
// (storage-page.mjs); it touches no storage but the one it is given.
//
// The archive, readable with any ZIP tool:
// - backup.json, first: {format: "babyz-player-backup", version: 1, babies, settings}. The format is the game's mark:
//   this Restore refuses Petz 5's and Oddballz's backups and says whose they are.
// - Babyz/Babies/<id>.baby: each kept baby as last saved, byte for byte, the file the original game reads. backup.json's
//   babies list each by its id, the SHA-256 of the file, its size and the room it is in.
// - Babyz/Settings/storage.json: the rooms' states (storage.mjs babyzRoomStateKey), [key, value] pairs in key order,
//   named in backup.json by SHA-256, size and key count.
// A section with nothing in it has no entry and no member.
//
// Restore checks the whole archive before it writes: backup.json's shape, every member against its entry (size and
// SHA-256), every baby with the save reader's checks and every key; a member backup.json does not list refuses the
// backup, as does one it lists that is missing. It then replaces this browser's Babyz names as one set: the backup's
// babies, or the ones kept here when the backup has none, and the backup's room states, or the ones kept here when it
// has none. A failed write (the browser's storage quota) puts the previous names back.
import {backupArchiveFilename, createBackupArchiveWriter} from "../shared/browser-file-backup.js";
import {GAME_BACKUP_FORMATS, GAME_BACKUP_LIST, backupDigest as digest, backupExactKeys as exactKeys, backupSettingsBytes,
  createBackupSettingsStore, openGameBackupArchive, readBackupSettingsMember} from "../shared/browser-backup-core.js";
import {readBabySaveParts} from "./save-copy.mjs";
import {BABYZ_ROOMS, babyRecord, babyzBabyKey, babyzRoomStateKey, babyzStorageKey, keptBabies} from "./storage.mjs";

export const BABYZ_BACKUP_FORMAT = GAME_BACKUP_FORMATS.babyz, BABYZ_BACKUP_VERSION = 1;
export const BABYZ_BACKUP_SETTINGS_MEMBER = "Babyz/Settings/storage.json", BABYZ_BACKUP_SETTINGS_FORMAT = "babyz-browser-settings";
export const BABYZ_BACKUP_LIMITS = Object.freeze({babies: 16, babyBytes: 1048576, settingsKeys: 256, settingsBytes: 1048576});
const MEMBER = /^(?:backup\.json|Babyz\/Babies\/[0-9a-f]{64}\.baby|Babyz\/Settings\/storage\.json)$/;
const ID = /^[0-9a-f]{64}$/;
const babyMember = id => "Babyz/Babies/" + id + ".baby";
const LISTED = "Player backup files do not match its backup.json list.";
const MALFORMED_BABIES = "Babies backup has missing or malformed entries.";
const encoder = new TextEncoder();

function foreign(mark) {
  if (mark === BABYZ_BACKUP_FORMAT) return null;
  if (mark === GAME_BACKUP_FORMATS.petz) return "This is a backup of Petz 5, not of Babyz. Restore it in Petz 5, with File > Restore... there.";
  if (mark === GAME_BACKUP_FORMATS.oddballz) return "This is a backup of Oddballz, not of Babyz. Restore it in Oddballz, with File > Restore... there.";
  return "This file is not a Babyz backup.";
}

// Back Up. Answers {file, babies, settings, leftOut}: the ZIP and the number of babies and room-state names it holds;
// leftOut counts the babyz:baby: names that cannot be read, which stay in this browser as they are.
export async function exportBabyzBackup({storage}) {
  const {babies, unreadable} = keptBabies(storage);
  const settings = createBackupSettingsStore(storage, babyzRoomStateKey).loadEntries();
  if (!babies.length && !settings.length) throw new Error("This browser keeps nothing of Babyz to back up.");
  if (babies.length > BABYZ_BACKUP_LIMITS.babies) throw new Error("This browser keeps more babies than a backup carries.");
  const settingBytes = settings.length ? backupSettingsBytes(BABYZ_BACKUP_SETTINGS_FORMAT, settings) : null;
  const listed = [];
  for (const baby of babies) {
    listed.push({key: baby.id, id: await digest(baby.save), size: baby.save.length, room: baby.room});
  }
  const manifest = {format: BABYZ_BACKUP_FORMAT, version: BABYZ_BACKUP_VERSION,
    ...(listed.length ? {babies: listed} : {}),
    ...(settingBytes ? {settings: {id: await digest(settingBytes), size: settingBytes.length, keys: settings.length}} : {})};
  const writer = createBackupArchiveWriter();
  writer.add(GAME_BACKUP_LIST, {bytes: encoder.encode(JSON.stringify(manifest))});
  for (const baby of babies) writer.add(babyMember(baby.id), {bytes: baby.save});
  if (settingBytes) writer.add(BABYZ_BACKUP_SETTINGS_MEMBER, {bytes: settingBytes});
  return {file: new File(writer.finish(), backupArchiveFilename(BABYZ_BACKUP_FORMAT), {type: "application/zip", lastModified: 0}),
    babies: babies.length, settings: settings.length, leftOut: unreadable};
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

// Restore. Answers {babies, settings}: the number of babies and room-state names it wrote from the backup.
export async function restoreBabyzBackup({file, storage}) {
  const {manifest: listed, members} = await openGameBackupArchive(file, MEMBER, foreign);
  const manifest = listed ?? {}, withBabies = Object.hasOwn(manifest, "babies"), withSettings = Object.hasOwn(manifest, "settings");
  if (Number.isSafeInteger(manifest.version) && manifest.version > BABYZ_BACKUP_VERSION) {
    throw new Error("This backup was made by a newer Babyz page than this one. Update the page, then restore again.");
  }
  if (!exactKeys(manifest, ["format", "version", ...(withBabies ? ["babies"] : []), ...(withSettings ? ["settings"] : [])]) ||
      manifest.version !== BABYZ_BACKUP_VERSION) throw new Error("This file is not a supported Babyz backup.");
  if (!withBabies && !withSettings) throw new Error("This backup holds no baby and no room.");
  const entries = withBabies ? listedBabies(manifest.babies) : [];
  const expected = [...entries.map(entry => babyMember(entry.key)), ...(withSettings ? [BABYZ_BACKUP_SETTINGS_MEMBER] : [])];
  if (expected.length !== members.size || expected.some(member => !members.has(member))) throw new Error(LISTED);
  // Every member is small: each is read now, with its SHA-256.
  const ids = new Map(), bytesOf = new Map();
  for (const [member, found] of members) {
    const limit = member === BABYZ_BACKUP_SETTINGS_MEMBER ? BABYZ_BACKUP_LIMITS.settingsBytes : BABYZ_BACKUP_LIMITS.babyBytes;
    if (found.size > limit) throw new Error("This backup holds more than a Babyz page keeps.");
    const bytes = await found.read();
    bytesOf.set(member, bytes);
    ids.set(member, await digest(bytes));
  }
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
  // Nothing was written so far. The Babyz names are now replaced as one set.
  const store = createBackupSettingsStore(storage, babyzStorageKey);
  const current = store.loadEntries();
  store.restoreEntries([
    ...(babies ? babies.map(baby => [babyzBabyKey(baby.id), babyRecord(baby)]) : current.filter(([key]) => !babyzRoomStateKey(key))),
    ...(settings ?? current.filter(([key]) => babyzRoomStateKey(key)))]);
  return {babies: babies?.length ?? 0, settings: settings?.length ?? 0};
}
