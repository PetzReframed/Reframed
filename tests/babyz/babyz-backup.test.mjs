// Back Up and Restore of what this browser keeps of Babyz (web/babyz/backup.mjs) in the container the games share,
// and the names each game leaves to the others: Petz 5's and Oddballz's resets, settings restores and Restore leave
// Babyz's names, and Babyz's leave theirs. The page's buttons are babyz-storage.test.mjs; the page in Chromium is
// tests/babyz/check_browser_authored_nursery.py --storage-only (babyz/storage.md).
import assert from "node:assert/strict";
import test from "node:test";
import {song} from "./midi-fixture.mjs";
import {addRecord, readRecordLibrary, RECORDS_KEY} from "../../web/babyz/record-library.mjs";
import {BABYZ_BACKUP_FORMAT, BABYZ_BACKUP_LIMITS, exportBabyzBackup, restoreBabyzBackup, restoreRoomToys} from "../../web/babyz/backup.mjs";
import {babyzCaseSkinStore, NATIVE_SKIN_BMP_BYTES} from "../../web/babyz/case-skins.mjs";
import {babyzTextureStore} from "../../web/babyz/textures.mjs";
import {createBrowserPictureKeeper} from "../../web/shared/browser-picture-keep.js";
import {loadBrowserPictureJxl} from "../../web/shared/browser-picture-jxl.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {keepBook} from "../../web/babyz/book-plan.mjs";
import {ADOPTION_PREFIX, BABYZ_ROOMS, GRANDMA_PREFIX, HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, IMPORT_PREFIX, babyzBabyKey,
  babyzEntries, babyzFavoriteFoodKey, babyzRelationsKey, houseBabies, houseBaby, housePlaymates, keepBaby, readMeetings, resetBabyzStorage}
  from "../../web/babyz/storage.mjs";
import {adoptionUuid, babyDownloadName, readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {savedBabyLayout, savedBabyRelations} from "../../web/babyz/save-layout.mjs";
import {transferPlaymates} from "../../web/babyz/care-fields.mjs";
import {importHouseBaby} from "../../web/babyz/house-import.mjs";
import {restoreOddballzBackup} from "../../web/oddballz/backup.js";
import {oddballzSettingsBackupStore, resetOddballzStorage} from "../../web/oddballz/storage.js";
import {resetBrowserGame} from "../../web/petz/browser-game-reset.js";
import {createBrowserSettingsBackupStore, restoreBrowserPlayerBackup} from "../../web/petz/browser-player-backup.js";
import {createBackupSettingsStore} from "../../web/shared/browser-backup-core.js";
import {createBackupArchiveWriter} from "../../web/shared/browser-file-backup.js";
import {unzipSync} from "../../web/vendor/fflate.js";
import {authoredBaby, BABY_NAMES, fullBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";
import {roomRecord, roomFile, toyModel} from "./room-placements-fixture.mjs";

const encoder = new TextEncoder();
const PICTURE = "data:image/png;base64,iVBORw0KGgo=";
// Names of the other games, which no Babyz action may change.
const OTHERS = [["petz-port.language", "en"], ["petz-native.application.v1:registry", "{}"], ["oddballz.sound-output", "{}"]];
const SETTINGS = "Babyz/Settings/storage.json";

// A browser that keeps the baby in the Kitchen, a window open and a framed picture, beside the other games' names.
async function household() {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage([...OTHERS, ["babyz:Nursery:window:NURSERY_L_WIND", "1"], ["babyz:Nursery:picture:red-19", PICTURE]]);
  keepBaby(storage, id, {room: "Kitchen", save});
  return {save, id, storage};
}

// An archive in the shared container with any manifest and members.
function archive(manifest, members = {}) {
  const writer = createBackupArchiveWriter();
  writer.add("backup.json", {bytes: encoder.encode(JSON.stringify(manifest))});
  for (const [path, bytes] of Object.entries(members)) writer.add(path, {bytes});
  return new File(writer.finish(), "backup.zip", {type: "application/zip"});
}

// An independent reader: every member in order, with its bytes.
const unzip = async file => unzipSync(new Uint8Array(await file.arrayBuffer()));
const parsed = bytes => JSON.parse(new TextDecoder().decode(bytes));

test("restoring a house keeps new songs and refuses conflicting recordings without replacing either", async () => {
  const {storage} = await household(), target = memoryStorage();
  addRecord(target, "New.mid", song(77));
  const older = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file: older.file, storage: target});
  const first = {file: "New.mid", bytes: song(77)};
  assert.deepEqual(readRecordLibrary(target.getItem(RECORDS_KEY)), [first]);
  addRecord(storage, "First.mid", song(66));
  const more = await exportBabyzBackup({storage});
  for (let i = 0; i < 2; i++) await restoreBabyzBackup({file: more.file, storage: target});
  assert.deepEqual(readRecordLibrary(target.getItem(RECORDS_KEY)), [{file: "First.mid", bytes: song(66)}, first]);
  const before = babyzEntries(target);
  addRecord(storage, "New.mid", song(71));
  const other = await exportBabyzBackup({storage});
  await assert.rejects(restoreBabyzBackup({file: other.file, storage: target}), /New.mid/);
  assert.deepEqual(babyzEntries(target), before);
});

test("a household backup carries custom records and checks each score before replacing a library", async () => {
  const storage = memoryStorage(), target = memoryStorage(OTHERS);
  addRecord(storage, "Solo.mid", song(65));
  const {file} = await exportBabyzBackup({storage});
  await restoreBabyzBackup({file, storage: target});
  assert.deepEqual(readRecordLibrary(target.getItem(RECORDS_KEY)), [{file: "Solo.mid", bytes: song(65)}]);
  const entries = [[RECORDS_KEY, JSON.stringify([{file: "Missing.mid", data: "AAAA"}])]];
  const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
  const damaged = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
    settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
  await assert.rejects(restoreBabyzBackup({file: damaged, storage: target}), /MIDI/);
  assert.equal(target.getItem(RECORDS_KEY), storage.getItem(RECORDS_KEY));
  await assert.rejects(exportBabyzBackup({storage: memoryStorage(entries)}), /MIDI/);
});

test("windows, faucets, stains and travelling Milk Bottles make a settings-only round trip", async () => {
  const settings = [
    ["babyz:Attic:window:ATTIC_WINDOW", "1"], ["babyz:Family Room:window:FAMILYROOM_WIND", "0"],
    ["babyz:Kitchen:faucet:LFaucet", "1"], ["babyz:Kitchen:faucet:RFaucet", "0"],
    ["babyz:Kitchen:foods", JSON.stringify([
      {id: "milk-bottle", slots: [1], room: [{chest: 0, gravity: 20, floorOffset: -5, elasticity: 85}],
        shelfPhysics: {1: {gravity: 30, floorOffset: 2, elasticity: 77}}},
      {id: "spoon", room: [{at: [300, 150], area: "Back Yard", gravity: 0, floorOffset: 3, elasticity: 80}]},
      {id: "banana-food-jar", rect: [10, 20, 30, 50], gravity: 35, floorOffset: -5, friction: 31, elasticity: 23},
    ])],
    ["babyz:Kitchen:stains", JSON.stringify([{color: 184, floor: false, variant: 0, point: [145, 198]}])],
    ["babyz:Nursery:toy:nursery-milk-bottle", JSON.stringify({rect: [25, 46, 35, 76], elasticity: 84, destination: "Kitchen"})],
    ["babyz:Nursery:window:NURSERY_L_WIND:import:missing", "0"], ["babyz:Playroom:window:PLAYROOM_WIND", "1"],
  ];
  for (const room of ["Attic", "Back Yard", "Clothes Closet", "Family Room", "Nursery", "Playroom"]) {
    const floor = room === "Attic";
    settings.push([`babyz:${room}:stains`, JSON.stringify([{color: 184, floor, variant: 1, point: floor ? [400, 500] : [200, 100]}])]);
  }
  settings.sort(([a], [b]) => a < b ? -1 : 1);
  const {file} = await exportBabyzBackup({storage: memoryStorage(settings)});
  const target = memoryStorage([...OTHERS, ["babyz:Kitchen:faucet:RFaucet", "1"]]);
  assert.deepEqual(await restoreBabyzBackup({file, storage: target}), {babies: 0, settings: settings.length, photos: 0});
  assert.deepEqual(babyzEntries(target), settings);
  for (const [key, value] of OTHERS) assert.equal(target.getItem(key), value);
});

test("a backup holds each kept baby as its file and the rooms' states, and Restore puts them back exactly", async () => {
  const {save, id, storage} = await household();
  const made = await exportBabyzBackup({storage});
  assert.deepEqual([made.babies, made.settings, made.leftOut], [1, 2, 0]);
  assert.match(made.file.name, /^babyz-player-backup-\d{8}T\d{6}\.\d{3}Z\.zip$/);
  const members = await unzip(made.file);
  assert.deepEqual(Object.keys(members), ["backup.json", `Babyz/Babies/${id}.baby`, SETTINGS]);
  assert.deepEqual(members[`Babyz/Babies/${id}.baby`], save);
  assert.deepEqual(parsed(members[SETTINGS]), {format: "babyz-browser-settings", version: 1,
    entries: [["babyz:Nursery:picture:red-19", PICTURE], ["babyz:Nursery:window:NURSERY_L_WIND", "1"]]});
  assert.deepEqual(parsed(members["backup.json"]), {format: BABYZ_BACKUP_FORMAT, version: 2,
    babies: [{key: id, id: await sha256(save), size: save.length, room: "Kitchen"}],
    settings: {id: await sha256(members[SETTINGS]), size: members[SETTINGS].length, keys: 2}});
  // Another browser, with another baby and window of its own, gets exactly the backup's.
  const other = authoredBaby({role: "other"});
  const target = memoryStorage([...OTHERS, ["babyz:Nursery:window:NURSERY_R_WIND", "1"]]);
  keepBaby(target, await sha256(other), {room: "Nursery", save: other});
  assert.deepEqual(await restoreBabyzBackup({file: made.file, storage: target}), {babies: 1, settings: 2, photos: 0});
  assert.deepEqual(babyzEntries(target), babyzEntries(storage));
  assert.deepEqual(OTHERS.map(([key]) => target.getItem(key)), OTHERS.map(([, value]) => value));
});

test("Restore refuses another game's backup and an archive that disagrees with itself, before it writes", async () => {
  const {save, id, storage} = await household();
  const members = await unzip((await exportBabyzBackup({storage})).file), manifest = parsed(members["backup.json"]);
  const baby = `Babyz/Babies/${id}.baby`, rest = {[baby]: members[baby], [SETTINGS]: members[SETTINGS]};
  const damaged = Uint8Array.from(save);
  damaged[0x318] ^= 1;
  const settings = async entries => {
    const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
    return [{...manifest, settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {...rest, [SETTINGS]: bytes}];
  };
  const listed = "Player backup files do not match its backup.json list.", malformed = "Babies backup has missing or malformed entries.";
  // A photo entry, checked here for its shape alone: the photo store checks the file (babyz-photos.test.mjs).
  const PHOTO = "Babyz/Photos/babyz0.jxl", photoBytes = Uint8Array.of(1, 2, 3);
  const photo = {id: await sha256(photoBytes), path: "Photos\\babyz0.jxl", size: photoBytes.length, ctime: 0, mtime: 0};
  const cases = [
    [archive({format: "petz-player-backup", version: 1, pets: [], playscenes: [], photos: []}, {"Pets/Other game.pet": Uint8Array.of(1)}),
      "This is a Petz Reframed backup. Open File > Restore... in Petz Reframed."],
    [archive({format: "oddballz-player-backup", version: 1, songs: [], photos: []}),
      "This is a backup of Oddballz, not of Babyz. Restore it in Oddballz, with File > Restore... there."],
    [archive({format: "petz-file-library", version: 1}), "This file is not a Babyz backup."],
    [archive({version: 1, babies: manifest.babies}, {[baby]: save}), "This file is not a Babyz backup."],
    [archive({...manifest, version: 3}, rest), /^This backup was made by a newer Babyz page/],
    [archive({...manifest, version: "1"}, rest), "This file is not a supported Babyz backup."],
    [archive({...manifest, pets: []}, rest), "This file is not a supported Babyz backup."],
    [archive({format: BABYZ_BACKUP_FORMAT, version: 1}), "This backup holds no baby, no room and no photo."],
    // Version 1 has no photos; version 2 lists at least one, and a page without the photo store refuses them.
    [archive({...manifest, version: 1, photos: [photo]}, {...rest, [PHOTO]: photoBytes}), "This file is not a supported Babyz backup."],
    [archive({...manifest, photos: []}, rest), "Photo backup has missing or malformed entries."],
    [archive({...manifest, photos: [{...photo, path: "PetzPix\\babyz0.jxl"}]}, {...rest, [PHOTO]: photoBytes}),
      "Photo backup has missing or malformed entries."],
    [archive({...manifest, photos: [photo]}, rest), listed],
    [archive({...manifest, photos: [photo]}, {...rest, [PHOTO]: photoBytes}),
      "This backup has photos, which this page cannot keep. Open the page from the game's server, then restore again."],
    [archive({...manifest, textures: []}, rest), "Texture backup has missing or malformed entries."],
    [archive({...manifest, textures: [{...photo, path: "PetzPix\\tile.bmp", size: 64}]},
      {...rest, "Babyz/Textures/tile.bmp": new Uint8Array(64)}),
      "Texture backup has missing or malformed entries."],
    [archive({...manifest, textures: [{...photo, path: "Textures\\tile.bmp", size: 64}]}, rest), listed],
    [archive({...manifest, textures: [{...photo, id: await sha256(new Uint8Array(64)), path: "Textures\\tile.bmp", size: 64}]},
      {...rest, "Babyz/Textures/tile.bmp": new Uint8Array(64)}),
      "This backup has textures, which this page cannot keep. Open the page from the game's server, then restore again."],
    [archive(manifest, {...rest, [`Babyz/Babies/${"0".repeat(64)}.baby`]: save}), listed],
    [archive(manifest, {[SETTINGS]: members[SETTINGS]}), listed],
    [archive({...manifest, babies: [{...manifest.babies[0], size: save.length - 1}]}, rest), listed],
    [archive(manifest, {...rest, [baby]: damaged}), listed],
    [archive({...manifest, babies: [{...manifest.babies[0], id: await sha256(damaged)}]}, {...rest, [baby]: damaged}),
      "A baby of this backup is not a save the game can read: Invalid Babyz save header."],
    [archive({...manifest, babies: [{...manifest.babies[0], room: "Garage"}]}, rest), malformed],
    [archive({...manifest, babies: [{...manifest.babies[0], key: "A" + id.slice(1)}]}, rest), malformed],
    [archive({...manifest, babies: [manifest.babies[0], manifest.babies[0]]}, rest), malformed],
    [archive({...manifest, babies: []}, rest), malformed],
    [archive(...await settings([["petz-port.language", "fr"]])), "Settings backup has a malformed, foreign or duplicate key."],
    [archive(...await settings([[babyzBabyKey(id), "x"]])), "Settings backup has a malformed, foreign or duplicate key."],
    [archive(...await settings([["babyz:a", "1"], ["babyz:a", "2"]])), "Settings backup has a malformed, foreign or duplicate key."],
    [new File([Uint8Array.of(1, 2, 3)], "notes.zip"), /^Invalid file library backup: /],
  ];
  const before = [...storage.values];
  for (const [file, said] of cases) {
    await assert.rejects(restoreBabyzBackup({file, storage}), {message: said});
    assert.deepEqual([...storage.values], before);
  }
});

test("a section the backup lacks leaves this browser's as it is, from a version 1 backup too", async () => {
  const {id, storage} = await household();
  const members = await unzip((await exportBabyzBackup({storage})).file), manifest = parsed(members["backup.json"]);
  const baby = `Babyz/Babies/${id}.baby`;
  const babyOnly = archive({format: BABYZ_BACKUP_FORMAT, version: 1, babies: manifest.babies}, {[baby]: members[baby]});
  const roomsOnly = archive({format: BABYZ_BACKUP_FORMAT, version: 1, settings: manifest.settings}, {[SETTINGS]: members[SETTINGS]});
  const other = authoredBaby({role: "other"}), otherKey = babyzBabyKey(await sha256(other));
  const target = memoryStorage([["babyz:Nursery:window:NURSERY_R_WIND", "1"]]);
  keepBaby(target, await sha256(other), {room: "Nursery", save: other});
  // The babies are replaced as one set; the window stays.
  assert.deepEqual(await restoreBabyzBackup({file: babyOnly, storage: target}), {babies: 1, settings: 0, photos: 0});
  assert.deepEqual(babyzEntries(target).map(([key]) => key), [babyzBabyKey(id), "babyz:Nursery:window:NURSERY_R_WIND"].sort());
  assert.equal(target.getItem(otherKey), null);
  // The rooms' states are replaced as one set; the baby stays.
  assert.deepEqual(await restoreBabyzBackup({file: roomsOnly, storage: target}), {babies: 0, settings: 2, photos: 0});
  assert.deepEqual(babyzEntries(target), babyzEntries(storage));
});

test("a selection cannot make a prepared code adoption playable on the stock page", async () => {
  const id = await sha256(authoredBaby()), name = BABY_NAMES.kept;
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const records = [["babyz:adoption:" + id, JSON.stringify({version: 1, name, room: "Kitchen", care})]];
  const storage = memoryStorage(records);
  for (const entries of [[[HOUSE_BABY_KEY, id]], [...records, [HOUSE_BABY_KEY, id]]]) {
    await assert.rejects(exportBabyzBackup({storage: memoryStorage(entries)}), /selected house baby/);
    const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
    const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
      settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
    await assert.rejects(restoreBabyzBackup({file, storage}), /selected house baby/);
    assert.deepEqual(babyzEntries(storage), records);
  }
});

test("Grandma's House rejects missing, active or malformed visitors before replacing any settings", async () => {
  const id = await sha256(authoredBaby()), name = BABY_NAMES.kept;
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const first = ["babyz:adoption:" + id, JSON.stringify({version: 1, name, room: "Kitchen", care})];
  const visit = [GRANDMA_PREFIX + id, "1"];
  const storage = memoryStorage([first]);
  for (const entries of [[visit], [first, visit], [visit, [HOUSE_BABY_KEY, id]], [[visit[0], "true"]],
      [[HOUSE_BABY_KEY, ""]], [first, visit, [HOUSE_BABY_KEY, ""], [HOUSE_PLAYMATES_KEY, JSON.stringify({active: id, ids: [id]})]]]) {
    const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
    const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
      settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
    await assert.rejects(restoreBabyzBackup({file, storage}), /Grandma|selected house baby|Play Together/);
    assert.deepEqual(babyzEntries(storage), [first]);
  }
  const emptyEntries = [first, visit, [HOUSE_BABY_KEY, ""]];
  const emptyBytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries: emptyEntries}));
  const emptyFile = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
    settings: {id: await sha256(emptyBytes), size: emptyBytes.length, keys: emptyEntries.length}}, {[SETTINGS]: emptyBytes});
  const emptyTarget = memoryStorage([first]);
  await restoreBabyzBackup({file: emptyFile, storage: emptyTarget, houseFirst: id});
  assert.equal(emptyTarget.getItem(HOUSE_BABY_KEY), "");
  assert.equal(emptyTarget.getItem(GRANDMA_PREFIX + id), "1");
});

test("a Play Together archive can only select distinct babies at home in the same ZIP", async () => {
  const first = await sha256(authoredBaby()), guest = await sha256(authoredBaby({role: "other"}));
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const lead = ["babyz:adoption:" + first, JSON.stringify({version: 1, name: BABY_NAMES.kept, room: "Kitchen", care})];
  const other = {version: 1, name: BABY_NAMES.other, room: "Playroom", care};
  const child = ["babyz:adoption:" + guest, JSON.stringify({...other, house: true})];
  const group = ids => ({active: first, ids});
  const storage = memoryStorage([lead, child]), before = babyzEntries(storage);
  for (const [choice, records = [child]] of [
    [null], [group([])], [group([first])], [group([guest, guest])], [group([guest, first, guest])],
    [{active: guest, ids: [first]}], [{...group([guest]), extra: true}],
    [group([guest]), []], [group([guest]), [[child[0], JSON.stringify(other)]]],
    [group([guest]), [child, [GRANDMA_PREFIX + guest, "1"]]],
  ]) {
    const entries = [lead, ...records, [HOUSE_PLAYMATES_KEY, JSON.stringify(choice)]];
    const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
    const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
      settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
    await assert.rejects(restoreBabyzBackup({file, storage, houseFirst: first}), /Play Together/);
    assert.deepEqual(babyzEntries(storage), before);
  }
});

test("an imported baby needs its own native file and a valid preview in the same ZIP", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const storage = memoryStorage();
  keepBaby(storage, id, {room: "Kitchen", save});
  const before = babyzEntries(storage);
  const entries = [[IMPORT_PREFIX + id, "AB"], [HOUSE_BABY_KEY, id]];
  const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
  const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
    settings: {id: await sha256(bytes), size: bytes.length, keys: 2}}, {[SETTINGS]: bytes});
  await assert.rejects(restoreBabyzBackup({file, storage}), /imported baby/);
  assert.deepEqual(babyzEntries(storage), before);
  storage.setItem(IMPORT_PREFIX + id, "invalid");
  await assert.rejects(exportBabyzBackup({storage}), /imported baby/);
});

test("restoring another native save also retains a later house import and its preview", async () => {
  const source = memoryStorage(), target = memoryStorage();
  const save = authoredBaby(), first = await sha256(save);
  keepBaby(source, first, {room: "Nursery", save});
  source.setItem("babyz:area", "Nursery");
  const other = authoredBaby({role: "other"}), id = await sha256(other);
  keepBaby(target, id, {room: "Kitchen", save: other});
  target.setItem(IMPORT_PREFIX + id, "BGX");
  const original = target.getItem(babyzBabyKey(id));
  const {file} = await exportBabyzBackup({storage: source});
  await restoreBabyzBackup({file, storage: target});
  assert.equal(target.getItem(babyzBabyKey(id)), original);
  assert.equal(target.getItem(IMPORT_PREFIX + id), "BGX");
  assert.equal((await exportBabyzBackup({storage: target})).babies, 2);
});

test("restore refuses a native record and an adoption that would share one baby's settings", async () => {
  const save = authoredBaby(), id = await sha256(save);
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const adopted = memoryStorage([["babyz:adoption:" + id, JSON.stringify({
    version: 1, house: true, name: BABY_NAMES.other, room: "Kitchen", care})]]);
  const native = memoryStorage(), imported = memoryStorage([[IMPORT_PREFIX + id, "AB"], [HOUSE_BABY_KEY, id]]);
  for (const store of [native, imported]) keepBaby(store, id, {room: "Kitchen", save});
  for (const [source, storage] of [[adopted, imported], [imported, adopted], [native, imported], [imported, native]]) {
    const {file} = await exportBabyzBackup({storage: source});
    const before = babyzEntries(storage);
    await assert.rejects(restoreBabyzBackup({file, storage}), /identifier/);
    assert.deepEqual(babyzEntries(storage), before);
  }
});

async function unidentifiedStarter() {
  const first = await sha256(authoredBaby()), key = ADOPTION_PREFIX + first;
  const care = {energy: 45, fullness: 68, fatness: 30, sickness: 0, illness: 0,
    medicine: 0, chickenPox: 0, savedTime: 123, lastMealTime: 100};
  const starter = {version: 1, name: BABY_NAMES.kept, room: "Kitchen", care, appearance: "AB"};
  const storage = memoryStorage([[key, JSON.stringify(starter)]]);
  const nativeId = first.slice(0, 8) + (await sha256(authoredBaby({role: "source"}))).slice(8);
  const source = memoryStorage([[key, JSON.stringify({...starter, nativeId})]]);
  const hit = {value: 0, lastInteraction: 100, lastThrow: 0};
  return {first, key, starter, storage, source, nativeId, hit};
}

test("a damaged adoption clock cannot replace the current household", async () => {
  const {key, starter, storage} = await unidentifiedStarter();
  const before = babyzEntries(storage);
  for (const value of [null, -1, 0x80000000, 2.5, "123"]) {
    for (const clock of ["adoptedTime", "playedAt"]) {
      const entries = [[key, JSON.stringify({...starter, [clock]: value})]];
      await assert.rejects(exportBabyzBackup({storage: memoryStorage(entries)}), /adoption/);
      const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
      const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
        settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
      await assert.rejects(restoreBabyzBackup({file, storage}), /adoption/);
      assert.deepEqual(babyzEntries(storage), before);
    }
  }
});

test("an imported visitor cannot carry a meeting with an unidentified first baby to a namesake's UUID", async () => {
  const {first, key, storage, source, nativeId, hit} = await unidentifiedStarter();
  const guest = fullBaby({role: "other", uuid: new Uint8Array(16).fill(27), relations: []});
  const other = fullBaby({role: "visitor", uuid: new Uint8Array(16).fill(33), relations: []});
  const visitor = await sha256(guest), friend = await sha256(other), field = babyzRelationsKey(visitor);
  const meeting = {value: 100, lastInteraction: 31};
  for (const [id, save] of [[visitor, guest], [friend, other]]) {
    keepBaby(storage, id, {save, room: "Playroom"});
    storage.setItem(IMPORT_PREFIX + id, "BG");
  }
  storage.setItem(GRANDMA_PREFIX + visitor, "1");
  storage.setItem(field, JSON.stringify({[friend]: meeting}));
  const {file} = await exportBabyzBackup({storage: source, houseFirst: first});
  // A new browser, the automatic starter and unrelated meetings need no decision.
  for (const target of [memoryStorage(), memoryStorage([[key, storage.getItem(key)]]), memoryStorage(babyzEntries(storage))]) {
    await restoreBabyzBackup({storage: target, file, houseFirst: first});
    assert.equal(target.getItem(key), source.getItem(key));
  }
  storage.setItem(field, JSON.stringify({[first]: hit, [friend]: meeting}));
  const before = babyzEntries(storage), questions = [];
  const restore = accept => restoreBabyzBackup({storage, file, houseFirst: first,
    confirm(message) { questions.push(message); return accept; }});
  await assert.rejects(restore(false), /cancelled/i);
  assert.match(questions[0], /same first baby.*memories/i);
  assert.deepEqual(babyzEntries(storage), before);
  await restore(true);
  assert.equal(storage.getItem(key), source.getItem(key));
  assert.deepEqual(JSON.parse(storage.getItem(field)), {[friend]: meeting});
  assert.equal(storage.getItem(GRANDMA_PREFIX + visitor), "1");
  for (const id of [visitor, friend]) assert.equal(storage.getItem(babyzBabyKey(id)), new Map(before).get(babyzBabyKey(id)));
  const peers = housePlaymates(storage, first), record = readMeetings(visitor, storage.getItem(field));
  const uuid = Buffer.from(adoptionUuid(nativeId)).toString("hex");
  assert.equal(peers.get(uuid), first);
  const {bytes, partial} = transferPlaymates(guest, peers, record, BABYZ_BACKUP_LIMITS.babyBytes);
  const saved = savedBabyRelations(bytes, savedBabyLayout(bytes));
  assert.equal(partial, false);
  assert.equal(saved.lookup(uuid), undefined);
  assert.deepEqual(saved.lookup(savedBabyRelations(other, savedBabyLayout(other)).uuid), meeting);
});

test("a pending introduction to an unidentified starter needs consent even when both houses lack IDs", async () => {
  const {first, key, starter, source, storage, hit} = await unidentifiedStarter();
  source.setItem(key, JSON.stringify({...starter, room: "Attic"}));
  const guest = await sha256(authoredBaby({role: "other"})), field = babyzRelationsKey(guest);
  const entry = JSON.stringify({...starter, name: BABY_NAMES.other, house: true});
  storage.setItem(ADOPTION_PREFIX + guest, entry);
  const liveVisits = new Map([[ADOPTION_PREFIX + guest, pending => pending.set(field, JSON.stringify({[first]: hit}))]]);
  const {file} = await exportBabyzBackup({storage: source, houseFirst: first});
  const before = babyzEntries(storage), options = {storage, file, houseFirst: first, liveVisits};
  await assert.rejects(restoreBabyzBackup(options), /cancelled/i);
  assert.deepEqual(babyzEntries(storage), before);
  await restoreBabyzBackup({...options, confirm: () => true});
  assert.equal(storage.getItem(key), source.getItem(key));
  assert.equal(storage.getItem(ADOPTION_PREFIX + guest), entry);
  assert.deepEqual(JSON.parse(storage.getItem(field)), {});
});

test("a meeting during photo restore cannot silently attach to the incoming first baby", async () => {
  const {first, key, starter, storage, source, hit} = await unidentifiedStarter();
  const guest = await sha256(authoredBaby({role: "other"})), field = babyzRelationsKey(guest);
  storage.setItem(ADOPTION_PREFIX + guest, JSON.stringify({...starter, name: BABY_NAMES.other, house: true}));
  const bytes = Uint8Array.of(1, 2, 3), name = "babyz0.jxl";
  const photo = {key: name, name, bytes, id: await sha256(bytes), stat: {ctime: 0, mtime: 0}};
  const photos = {entries: () => [photo], open: () => ({
    loadFiles: () => [photo], catalog: () => [], close() {},
    restoreFiles(_, {beforeCommit}) {
      storage.setItem(field, JSON.stringify({[first]: hit}));
      beforeCommit();
      return {imported: 1};
    },
  })};
  const {file} = await exportBabyzBackup({storage: source, houseFirst: first, photos});
  await assert.rejects(restoreBabyzBackup({storage, file, houseFirst: first, photos}), /met the first baby/i);
  assert.equal(storage.getItem(key), JSON.stringify(starter));
  assert.deepEqual(JSON.parse(storage.getItem(field)), {[first]: hit});
});

test("imports from separate houses cannot share an incoming book just because their names match", async () => {
  const save = authoredBaby(), first = await sha256(save), second = await sha256(authoredBaby({loadType: 3}));
  const source = memoryStorage([[IMPORT_PREFIX + first, "AG"]]);
  const storage = memoryStorage([[IMPORT_PREFIX + second, "WG"]]);
  keepBaby(source, first, {room: "Kitchen", save});
  keepBaby(storage, second, {room: "Nursery", save});
  keepBook(source, BABY_NAMES.kept, [{caption: "A first step", photo: null}]);
  const before = babyzEntries(storage);
  const {file} = await exportBabyzBackup({storage: source});
  await assert.rejects(restoreBabyzBackup({file, storage}), /Baby Book/);
  assert.deepEqual(babyzEntries(storage), before);
});

test("a full household keeps each imported baby and visitor, and refuses one more without replacing another", async () => {
  const source = memoryStorage(), ids = [], visiting = new Set();
  const babyFile = bytes => new File([bytes], babyDownloadName(readBabySaveParts(bytes).name).filename);
  // Import chooses distinct names when several files have the same name inside.
  for (let i = 0; i < BABYZ_BACKUP_LIMITS.babies; i++) {
    const copy = authoredBaby({saved: 1_000_000_000 + i});
    const {save, appearance} = await importHouseBaby(babyFile(copy), source, "AG", () => true);
    const id = await sha256(save);
    ids.push(id);
    keepBaby(source, id, {room: BABYZ_ROOMS[i % BABYZ_ROOMS.length], save});
    source.setItem(IMPORT_PREFIX + id, appearance);
    if (i % 3 === 0) {
      visiting.add(id);
      source.setItem(GRANDMA_PREFIX + id, "1");
    }
  }
  source.setItem(HOUSE_BABY_KEY, ids[1]);
  const {file, babies, leftOut} = await exportBabyzBackup({storage: source});
  assert.equal(babies, BABYZ_BACKUP_LIMITS.babies);
  assert.equal(leftOut, 0);
  const storage = memoryStorage(OTHERS), away = new Map();
  await restoreBabyzBackup({storage, file});
  assert.deepEqual(babyzEntries(storage), babyzEntries(source));
  const home = houseBabies(storage, undefined, away);
  assert.deepEqual(new Set(away.keys()), visiting);
  assert.equal(new Set([...home.values(), ...away.values()]).size, babies);
  assert.equal(houseBaby(storage).id, ids[1]);

  const extra = authoredBaby({role: "other"}), id = await sha256(extra);
  const before = [...storage.values];
  await assert.rejects(importHouseBaby(babyFile(extra), storage, null, () => true), /maximum/);
  assert.deepEqual([...storage.values], before);
  const occupied = memoryStorage([[IMPORT_PREFIX + id, "BG"]]);
  keepBaby(occupied, id, {room: "Kitchen", save: extra});
  const existing = babyzEntries(occupied);
  await assert.rejects(restoreBabyzBackup({storage: occupied, file}), /saved baby limit/);
  assert.deepEqual(babyzEntries(occupied), existing);
});

test("too many settings stop both a download and a restore before any changes", async () => {
  const entries = Array.from({length: BABYZ_BACKUP_LIMITS.settingsKeys + 1}, (_, i) => ["babyz:room:" + i, "0"]);
  await assert.rejects(exportBabyzBackup({storage: memoryStorage(entries)}), /more than a backup carries/);
  const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
  const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
    settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
  const storage = memoryStorage([["babyz:area", "Kitchen"]]), before = babyzEntries(storage);
  await assert.rejects(restoreBabyzBackup({file, storage}), /Settings backup holds more/);
  assert.deepEqual(babyzEntries(storage), before);
});

test("a malformed food choice or time cannot replace the household from a valid ZIP", async () => {
  const key = babyzFavoriteFoodKey(await sha256(authoredBaby()));
  const storage = memoryStorage([["babyz:area", "Kitchen"], [key, "116"]]), before = babyzEntries(storage);
  for (const choice of [{concept: 107, time: 1}, {concept: 109, time: -1}, {concept: -1, time: 0x80000000},
    {concept: 108, time: 4, extra: true}]) {
    const entries = [[key, JSON.stringify(choice)]];
    await assert.rejects(exportBabyzBackup({storage: memoryStorage(entries)}), /favorite food/);
    const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
    const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
      settings: {id: await sha256(bytes), size: bytes.length, keys: entries.length}}, {[SETTINGS]: bytes});
    await assert.rejects(restoreBabyzBackup({storage, file}), /favorite food/);
    assert.deepEqual(babyzEntries(storage), before);
  }
});

test("restoring settings cannot leave retained imports too large for the next backup", async () => {
  const source = memoryStorage(), storage = memoryStorage();
  for (let n = 0; n < BABYZ_BACKUP_LIMITS.settingsKeys; n++) source.setItem("babyz:room:" + n, "0");
  const save = authoredBaby(), id = await sha256(save);
  keepBaby(storage, id, {room: "Kitchen", save});
  storage.setItem(IMPORT_PREFIX + id, "BG");
  const before = babyzEntries(storage);
  const {file} = await exportBabyzBackup({storage: source});
  await assert.rejects(restoreBabyzBackup({file, storage}), /more than a backup carries/);
  assert.deepEqual(babyzEntries(storage), before);
});

test("a malformed code adoption in a correctly listed archive cannot replace room state", async () => {
  const entries = [["babyz:adoption:" + "1".repeat(64), JSON.stringify({version: 1, room: "Nursery"})]];
  const bytes = encoder.encode(JSON.stringify({format: "babyz-browser-settings", version: 1, entries}));
  const file = archive({format: BABYZ_BACKUP_FORMAT, version: 2,
    settings: {id: await sha256(bytes), size: bytes.length, keys: 1}}, {[SETTINGS]: bytes});
  const storage = memoryStorage([["babyz:area", "Kitchen"]]);
  await assert.rejects(restoreBabyzBackup({file, storage}), /adoption/);
  assert.equal(storage.getItem("babyz:area"), "Kitchen");
});

test("a write the browser refuses puts the previous names back", async () => {
  const {storage} = await household();
  const made = await exportBabyzBackup({storage});
  const target = memoryStorage([...OTHERS, ["babyz:Nursery:window:NURSERY_R_WIND", "0"]]);
  const before = [...target.values], write = target.setItem;
  let refusals = 0;
  target.setItem = (key, value) => {
    if (key.startsWith("babyz:baby:") && !refusals++) {
      throw Object.assign(new Error("The quota has been exceeded."), {name: "QuotaExceededError"});
    }
    write(key, value);
  };
  await assert.rejects(restoreBabyzBackup({file: made.file, storage: target}), {name: "QuotaExceededError"});
  assert.deepEqual([...target.values], before);
});

test("a persistent refusal cannot erase a saved baby or adoption during Restore", async () => {
  const {storage, save, id} = await household();
  const adoption = "babyz:adoption:" + await sha256(authoredBaby({role: "other"}));
  const care = {savedTime: 1000, lastMealTime: 900, energy: 77, fullness: 80, fatness: 32,
    sickness: 0, medicine: 0, illness: 0, chickenPox: 0};
  const record = room => JSON.stringify({version: 1, name: BABY_NAMES.other, room, care});
  storage.setItem(adoption, record("Kitchen"));
  const {file} = await exportBabyzBackup({storage});
  for (const refused of [babyzBabyKey(id), adoption]) {
    const target = memoryStorage([...OTHERS, [adoption, record("Nursery")], ["babyz:area", "Nursery"]]);
    keepBaby(target, id, {room: "Nursery", save});
    const before = babyzEntries(target), write = target.setItem;
    target.setItem = (key, value) => {
      if (key === refused) throw new Error("Storage refused this baby.");
      write(key, value);
    };
    await assert.rejects(restoreBabyzBackup({file, storage: target}), /Storage refused/);
    assert.deepEqual(babyzEntries(target), before);
    assert.deepEqual([...target.values].filter(([key]) => !key.startsWith("babyz:")), OTHERS);
  }
});

test("Restore cannot overwrite a meal saved while the ZIP is being checked", async () => {
  const {storage, id} = await household();
  const {file} = await exportBabyzBackup({storage});
  const restoring = restoreBabyzBackup({file, storage});
  keepBaby(storage, id, {room: "Kitchen", save: authoredBaby({lastMeal: 100})});
  const newer = babyzEntries(storage);
  await assert.rejects(restoring, /changed/);
  assert.deepEqual(babyzEntries(storage), newer);
});

test("Back Up stops before offering a ZIP with a baby too large for Restore", async () => {
  const storage = memoryStorage();
  const save = authoredBaby({bodyEnd: BABYZ_BACKUP_LIMITS.babyBytes});
  const id = await sha256(save);
  keepBaby(storage, id, {room: "Nursery", save});
  const before = storage.getItem(babyzBabyKey(id));
  await assert.rejects(exportBabyzBackup({storage}), /baby.*1 MiB/i);
  assert.equal(storage.getItem(babyzBabyKey(id)), before);
});

test("Back Up says when there is nothing to keep and leaves out a kept baby it cannot read", async () => {
  await assert.rejects(exportBabyzBackup({storage: memoryStorage(OTHERS)}), {message: "This browser keeps nothing of Babyz to back up."});
  const {id, storage} = await household();
  storage.setItem(babyzBabyKey("f".repeat(64)), "not json");
  const made = await exportBabyzBackup({storage});
  assert.deepEqual([made.babies, made.leftOut], [1, 1]);
  assert.deepEqual(Object.keys(await unzip(made.file)).filter(name => name.endsWith(".baby")), [`Babyz/Babies/${id}.baby`]);
  assert.equal(storage.getItem(babyzBabyKey("f".repeat(64))), "not json");
});

test("each game's reset and settings restore leave the other games' names", async () => {
  const {storage} = await household();
  const babyz = () => babyzEntries(storage), kept = babyz();
  // Petz 5's Reset game removes its own names.
  assert.equal(await resetBrowserGame({scope: "rooms", storage, close: async () => true, reload() {}}), true);
  assert.equal(storage.getItem("petz-native.application.v1:registry"), null);
  assert.deepEqual(babyz(), kept);
  // Oddballz's reset removes its names and deletes its databases by name.
  const deleted = [];
  const indexedDB = {deleteDatabase(name) {
    deleted.push(name);
    const request = {};
    queueMicrotask(() => request.onsuccess());
    return request;
  }};
  await resetOddballzStorage({storage, indexedDB, cacheStorage: null});
  assert.equal(storage.getItem("oddballz.sound-output"), null);
  assert.ok(deleted.length && deleted.every(name => name.startsWith("oddballz.")), deleted);
  assert.deepEqual(babyz(), kept);
  // Each game's settings restore replaces its own set.
  createBrowserSettingsBackupStore(storage).restoreEntries([["petz-port.language", "fr"]]);
  oddballzSettingsBackupStore(createBackupSettingsStore, {storage}).restoreEntries([["oddballz.sound-output", "[]"]]);
  assert.deepEqual(babyz(), kept);
  // Babyz's Restore and reset leave theirs.
  const others = () => [...storage.values].filter(([key]) => !key.startsWith("babyz:")), theirs = others();
  assert.deepEqual(theirs.map(([key]) => key).sort(), ["oddballz.sound-output", "petz-port.language"]);
  await restoreBabyzBackup({file: (await exportBabyzBackup({storage})).file, storage});
  assert.deepEqual(babyz(), kept);
  assert.deepEqual(others(), theirs);
  assert.equal(await resetBabyzStorage(storage), kept.length);
  assert.deepEqual(babyz(), []);
  assert.deepEqual(others(), theirs);
});

test("Petz 5's and Oddballz's Restore refuse a Babyz backup before they write", async () => {
  const {storage} = await household();
  const {file} = await exportBabyzBackup({storage});
  const calls = [];
  const store = kind => ({async loadFiles() { return []; }, async restoreFiles() { calls.push(kind); }});
  await assert.rejects(restoreBrowserPlayerBackup({pets: store("pets"), playscenes: store("playscenes"), photos: store("photos"),
    settings: createBrowserSettingsBackupStore(storage), file,
    beforeRestore: async () => assert.fail("closed the game for a Babyz backup")}),
  {message: "This is a Babyz Reframed backup. Open File > Restore in Babyz Reframed."});
  await assert.rejects(restoreOddballzBackup({file, game: {replace() { calls.push("rows"); }},
    settings: oddballzSettingsBackupStore(createBackupSettingsStore, {storage}),
    beforeRestore: async () => assert.fail("stopped the playpen for a Babyz backup")}),
  {message: "This is a Babyz Reframed backup. Open File > Restore in Babyz Reframed."});
  assert.deepEqual(calls, []);
});

test("room restore separates repeated session IDs, uses the saved page and keeps the rest of the house", async () => {
  const storage = memoryStorage([["babyz:Attic:toys", JSON.stringify({away: ["pillow"], copies: []})],
    ["babyz:Attic:toy:bear-closet-1", "{}"], ["oddballz.audio", "1"], ["petz.audio", "2"]]);
  const drawer = toyModel("Nursery", "alphabet-book", "Alphabet Book", {closetModel: ""});
  const models = [drawer, toyModel("Attic", "bear", "Teddy Bear"), toyModel("Nursery", "rattle", "Rattle")];
  const doc = {getElementById: key => key === "chest-picture-bear" ? {} : null, querySelectorAll: () => models};
  const book = roomRecord("Alphabet Book", [14, 24, 37, 39], {gravity: 29, floorOffset: -2});
  book.setInt32(0x2c0, 4, true);
  const file = roomFile("Nursery", book, roomRecord("Rattle", [100, 110, 100, 110], {gravity: 0, floorOffset: 20}),
    roomRecord("Rattle", [1030, 752, 1052, 800], {gravity: -1, floorOffset: 999}), roomRecord("Teddy Bear", [0, 10, 0, 10]),
    roomRecord("Teddy Bear", [10, 20, 10, 20], {type: 1}), roomRecord("Missing", [0, 0, 10, 10]));
  const confirm = prompt => {
    assert.match(prompt, /Nursery/);
    assert.match(prompt, /4 toy/);
    assert.match(prompt, /2 .*skip/i);
    return true;
  };
  await restoreRoomToys({file, storage, doc, confirm});
  const at = key => JSON.parse(storage.getItem("babyz:" + key));
  assert.deepEqual(at("Nursery:toys"), {copies: ["alphabet-book-closet-1", "rattle-closet-1"], away: []});
  const first = at("Nursery:toy:alphabet-book-closet-1");
  assert.equal(first.page, 4);
  assert.deepEqual([first.gravity, first.floorOffset], [29, -2]);
  assert.deepEqual(first.rect, [14, 24, 37, 39]);
  const rattle = at("Nursery:toy:rattle"), copy = at("Nursery:toy:rattle-closet-1");
  assert.deepEqual([rattle.gravity, rattle.floorOffset], [0, 20]);
  assert.deepEqual([copy.gravity, copy.floorOffset], [undefined, undefined]);
  assert.deepEqual(rattle.rect, [89, 103, 112, 118]);
  assert.deepEqual(copy.rect, [1001, 753, 1024, 768]);
  assert.deepEqual(at("Attic:toys"), {copies: ["bear-closet-2"], away: ["pillow"]});
  assert.equal(at("Attic:toy:bear-closet-2").destination, "Nursery");
  assert.deepEqual(at("Attic:toy:bear-closet-2").rect, [0, 3, 23, 18]);
  assert.equal(storage.getItem("oddballz.audio"), "1");
  assert.equal(storage.getItem("petz.audio"), "2");
  const before = [...storage.values];
  await assert.rejects(restoreRoomToys({file, storage, doc, confirm}), /already|unchanged|saved/);
  assert.deepEqual([...storage.values], before);
  const backup = await exportBabyzBackup({storage}), restored = memoryStorage();
  await restoreBabyzBackup({file: backup.file, storage: restored, confirm: () => true});
  assert.deepEqual(babyzEntries(restored), babyzEntries(storage));
});

test("room restore keeps a visiting book and a copy at home in either order across a ZIP", async () => {
  const book = toyModel("Nursery", "alphabet-book", "Alphabet Book", {closetModel: ""});
  const doc = {getElementById: key => key === "chest-picture-alphabet-book" ? {} : null, querySelectorAll: () => [book]};
  function file(room, x, page) {
    const record = roomRecord("Alphabet Book", [x, 24, x + 23, 39]);
    record.setInt32(0x2c0, page, true);
    return roomFile(room, record);
  }
  const home = file("Nursery", 40, 2), away = file("Attic", 90, 4);
  for (const order of [[away, home], [home, away], [[away, home]], [[home, away]]]) {
    let storage = memoryStorage();
    for (const group of order) {
      const files = Array.isArray(group) ? group : [group];
      await restoreRoomToys({doc, files, storage, confirm: () => true});
      const backup = await exportBabyzBackup({storage}), next = memoryStorage();
      await restoreBabyzBackup({file: backup.file, storage: next});
      storage = next;
    }
    const before = babyzEntries(storage), {copies} = JSON.parse(storage.getItem("babyz:Nursery:toys"));
    assert.equal(copies.length, 2);
    const books = copies.map(id => JSON.parse(storage.getItem("babyz:Nursery:toy:" + id)));
    assert.deepEqual(books.map(({destination, page, rect}) => [destination ?? "Nursery", page, rect[0]]).sort(),
      [["Attic", 4, 90], ["Nursery", 2, 40]]);
    for (const file of order.flat()) {
      await assert.rejects(restoreRoomToys({doc, file, storage, confirm: assert.fail}), /No new toys/);
    }
    assert.deepEqual(babyzEntries(storage), before);
  }
});

test("room restore finds a travelling original and copies from another room after the model order changes", async () => {
  const models = [toyModel("Nursery", "rattle", "Rattle"),
    toyModel("Playroom", "playroom-rattle", "Rattle", {toyKind: "rattle"})];
  const doc = {getElementById: key => key === "chest-picture-rattle" ? {} : null, querySelectorAll: () => models};
  const record = roomRecord("Rattle", [150, 245, 173, 260]), file = roomFile("Attic", record);
  const key = "babyz:Nursery:toy:rattle";
  const storage = memoryStorage([[key, JSON.stringify({rect: [100, 200, 123, 215], destination: "Attic"})]]);
  const before = babyzEntries(storage);
  for (const target of [file, roomFile("Nursery", record)]) {
    await assert.rejects(restoreRoomToys({doc, storage, file: target, confirm: assert.fail}), /No new toys/);
  }
  assert.deepEqual(babyzEntries(storage), before);
  // A toy returned to the closet still has its old record. It no longer occupies the Attic.
  storage.setItem("babyz:Nursery:toys", JSON.stringify({away: ["rattle"], copies: []}));
  await restoreRoomToys({doc, file, storage, confirm: () => true});
  assert.deepEqual(JSON.parse(storage.getItem(key + "-closet-1")).rect, [150, 245, 173, 260]);
  const placed = babyzEntries(storage);
  models.reverse();
  await assert.rejects(restoreRoomToys({doc, file, storage, confirm: assert.fail}), /No new toys/);
  assert.deepEqual(babyzEntries(storage), placed);
});

test("selecting all room files skips the original holding area and closet list without placing duplicates", async () => {
  const model = toyModel("Nursery", "rattle", "Rattle");
  const doc = {getElementById: () => null, querySelectorAll: () => [model]};
  const file = roomFile("Nursery", roomRecord("Rattle", [100, 200, 123, 215]));
  const unused = ["Host Limbo's AlpoInfo.lkv", "TOY CLOSET'S NAMEINFO.LKV"].map(name =>
    ({name, size: 736, arrayBuffer: assert.fail}));
  const storage = memoryStorage();
  await assert.rejects(restoreRoomToys({doc, files: unused, storage, confirm: assert.fail}), /playable room/i);
  await assert.rejects(restoreRoomToys({doc, files: [...unused, file, roomFile("Other")], storage,
    confirm: assert.fail}), /playable room/i);
  assert.equal(storage.length, 0);
  const note = await restoreRoomToys({doc, files: [unused[1], file, unused[0]], storage, confirm(message) {
    assert.match(message, /1 toy in the Nursery/);
    assert.match(message, /0 records skipped/);
    assert.match(message, /Limbo/);
    assert.match(message, /Toy Closet/);
    return true;
  }});
  assert.equal(note, "Placed 1 toy in the Nursery.");
  assert.deepEqual(JSON.parse(storage.getItem("babyz:Nursery:toy:rattle")).rect, [100, 200, 123, 215]);
});

test("room restore never reads an arbitrary module or writes over a changed room", async () => {
  const model = toyModel("Nursery", "rattle", "Rattle");
  const doc = {getElementById: () => null, querySelectorAll: () => [model]};
  const rattle = roomRecord("Rattle", [20, 30, 20, 30]);
  const file = roomFile("Nursery", rattle);
  const confirm = () => true;
  for (const bad of [roomFile("Limbo", rattle), roomFile("Nursery"), roomFile("Nursery", new Uint8Array(735)),
    roomFile("Nursery", roomRecord("../Rattle", [3, 4, 3, 4])),
    roomFile("Nursery", roomRecord("Rattle", [30, 4, 3, 4])),
    roomFile("Nursery", roomRecord("Rattle", [0, 40, 30, 40]))]) {
    const storage = memoryStorage();
    await assert.rejects(restoreRoomToys({doc, file: bad, storage, confirm: assert.fail}));
    assert.equal(storage.length, 0);
  }
  for (const value of ["broken", JSON.stringify({away: ["rattle"], copies: []})]) {
    const storage = memoryStorage([["babyz:Nursery:toys", value]]);
    await assert.rejects(restoreRoomToys({doc, file, storage, confirm: assert.fail}));
    assert.deepEqual([...storage.values], [["babyz:Nursery:toys", value]]);
  }
  // A packed copy or an unreadable destination is not a known trip to another room.
  for (const saved of ["broken", JSON.stringify({destination: "Limbo"}), JSON.stringify({chest: 0})]) {
    const entries = [["babyz:Nursery:toys", JSON.stringify({away: [], copies: ["rattle-closet-1"]})],
      ["babyz:Nursery:toy:rattle-closet-1", saved]];
    const storage = memoryStorage(entries);
    await assert.rejects(restoreRoomToys({doc, file, storage, confirm: assert.fail}), /No new toys/);
    assert.deepEqual([...storage.values], entries);
  }
  const storage = memoryStorage();
  await assert.rejects(restoreRoomToys({doc, file, storage, confirm: () => false}), /cancel/i);
  assert.equal(storage.length, 0);
  const key = "babyz:Nursery:toy:rattle";
  await assert.rejects(restoreRoomToys({doc, file, storage, confirm() {
    storage.setItem(key, "another tab");
    return true;
  }}), /changed/i);
  assert.deepEqual([...storage.values], [[key, "another tab"]]);
  storage.removeItem(key);
  const set = storage.setItem;
  storage.setItem = (key, value) => {
    if (key.includes("closet-1")) throw new Error("No storage");
    set(key, value);
  };
  await assert.rejects(restoreRoomToys({doc, storage, confirm, file: roomFile("Nursery", rattle, rattle)}), /storage/i);
  assert.equal(storage.length, 0);
});

function skinDatabases() {
  const databases = new Map();
  return {
    open(name, version) {
      const model = databases.get(name) ?? sharedIndexedDB(), inner = model.indexedDB("tab").open(name, version);
      let aborted = false;
      const outer = {transaction: {abort() { aborted = true; }}};
      inner.onupgradeneeded = event => {
        outer.result = inner.result;
        outer.onupgradeneeded?.(event);
      };
      inner.onsuccess = () => {
        if (aborted) {
          outer.error = new DOMException("The upgrade was aborted.", "AbortError");
          outer.onerror?.({preventDefault() {}});
          return;
        }
        databases.set(name, model);
        outer.result = inner.result;
        outer.onsuccess?.();
      };
      return outer;
    },
  };
}

function makeSkinBmp(seed = 1) {
  const bytes = new Uint8Array(NATIVE_SKIN_BMP_BYTES);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 800, true);
  view.setInt32(22, 600, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  for (let i = 54; i < bytes.length; i++) bytes[i] = (i * seed) & 255;
  return bytes;
}

function makeTextureBmp() {
  const bytes = new Uint8Array(54 + 1024 + 16);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4d42, true);
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54 + 1024, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 4, true);
  view.setInt32(22, 4, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  for (let i = 0; i < 16; i++) bytes[54 + 1024 + i] = i + 10;
  return bytes;
}

test("household Back Up and Restore round-trip custom Case skins alongside textures and refuse malformed skin entries",
  async () => {
    await loadBrowserPictureJxl({encoder: true});
    const keeper = createBrowserPictureKeeper({Worker: null, quiet: 0});
    const load = async name => name === "browser-picture-keep.js"
      ? {browserPictureKeeper: () => keeper}
      : import("../../web/shared/" + name);

    const {save, id, storage} = await household();
    const members = await unzip((await exportBabyzBackup({storage})).file);
    const manifest = parsed(members["backup.json"]);
    const baby = `Babyz/Babies/${id}.baby`;
    const rest = {[baby]: members[baby], [SETTINGS]: members[SETTINGS]};
    const validSkin = makeSkinBmp(3);
    const skinDigest = await sha256(validSkin);
    const skinEntry = {id: skinDigest, path: "Skinz\\Meadow.bmp", size: validSkin.length, ctime: 10, mtime: 20};

    const badCases = [
      [archive({...manifest, skins: []}, rest), "Skin backup has missing or malformed entries."],
      [archive({...manifest, skins: [{...skinEntry, path: "Textures\\Meadow.bmp"}]},
        {...rest, "Babyz/Skinz/Meadow.bmp": validSkin}), "Skin backup has missing or malformed entries."],
      [archive({...manifest, skins: [{...skinEntry, size: 100}]},
        {...rest, "Babyz/Skinz/Meadow.bmp": new Uint8Array(100)}), "Skin backup has missing or malformed entries."],
      [archive({...manifest, skins: [skinEntry]}, rest), "Player backup files do not match its backup.json list."],
      [archive({...manifest, skins: [skinEntry]}, {...rest, "Babyz/Skinz/Meadow.bmp": validSkin}),
        "This backup has Case skins, which this page cannot keep. Open the page from the game's server, then restore again."],
    ];
    const before = [...storage.values];
    for (const [badFile, message] of badCases) {
      await assert.rejects(restoreBabyzBackup({file: badFile, storage}), {message});
      assert.deepEqual([...storage.values], before);
    }

    const srcDb = skinDatabases();
    const srcTextures = babyzTextureStore({indexedDB: srcDb, keeper, load});
    const srcSkins = babyzCaseSkinStore({indexedDB: srcDb, keeper, load});
    const texBytes = makeTextureBmp();
    const actBytes = new Uint8Array(768);
    for (let i = 0; i < 256; i++) {
      actBytes[i * 3] = i;
      actBytes[i * 3 + 1] = 255 - i;
      actBytes[i * 3 + 2] = (i * 3) & 255;
    }
    await srcTextures.putFiles([{name: "quilt_tile.bmp", bytes: texBytes}], {time: 100});
    await srcTextures.putPalettes([{name: "sunny.act", bytes: actBytes}], {time: 110});
    await srcSkins.putSkin({name: "Meadow.bmp", bytes: validSkin, time: 120});
    storage.setItem("babyz:petz-case-enabled", "true");
    storage.setItem("babyz:petz-case-skin", "custom:meadow.bmp");

    const exported = await exportBabyzBackup({storage, textures: srcTextures, skins: srcSkins});
    assert.equal(exported.textures, 1);
    assert.equal(exported.palettes, 1);
    assert.equal(exported.skins, 1);
    const unzipped = await unzip(exported.file);
    assert.deepEqual(unzipped["Babyz/Skinz/Meadow.bmp"], validSkin);
    assert.deepEqual(unzipped["Babyz/Textures/quilt_tile.bmp"], texBytes);
    assert.equal(JSON.parse(new TextDecoder().decode(unzipped["Babyz/Palettes/sunny.palette.json"])).format,
      "reframed-palette-v1");

    const dstStorage = memoryStorage(OTHERS);
    const dstDb = skinDatabases();
    const dstTextures = babyzTextureStore({indexedDB: dstDb, keeper, load});
    const dstSkins = babyzCaseSkinStore({indexedDB: dstDb, keeper, load});
    const counts = await restoreBabyzBackup({
      file: exported.file,
      storage: dstStorage,
      textures: dstTextures,
      skins: dstSkins,
    });
    assert.equal(counts.textures, 1);
    assert.equal(counts.palettes, 1);
    assert.equal(counts.skins, 1);
    assert.equal(dstStorage.getItem("babyz:petz-case-enabled"), "true");
    assert.equal(dstStorage.getItem("babyz:petz-case-skin"), "custom:meadow.bmp");
    const restoredSkin = await dstSkins.readSkin("Meadow.bmp");
    assert.deepEqual(restoredSkin.bytes, validSkin);
    const restoredTexMap = await dstTextures.loadMap();
    assert.deepEqual(restoredTexMap.get("QUILT_TILE"), texBytes);
    const restoredPalMap = await dstTextures.loadPalettesMap();
    assert.equal(restoredPalMap.get("SUNNY")?.name, "sunny.palette.json");
    for (const [key, value] of OTHERS) assert.equal(dstStorage.getItem(key), value);
    void save;
  });
