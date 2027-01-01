// The storage controls of a prepared Babyz page (babyz/storage.md): the baby the page was prepared with, kept in this
// browser as last saved with the room it is in, and the Back Up and Restore buttons of the page's text.
// - On load the page takes its baby from this browser when it keeps one for the page (storage.mjs), or keeps the one it
//   was prepared with, and records that the baby is in this page's room.
// - A babyz-care-fields event, detail {energy, fullness, fatness, lastMealTime} and brain values 3 to 6 by their names
//   in care-fields.mjs (each optional), keeps the baby with those care fields: the feeding loop's way to save what a
//   meal changes, sleep's to save the energy and the illness's to save its values.
// - babyz-room-enter carries the baby along. During a crib stay babyz-house-visit keeps the player's
//   room for a fresh start and leaves the baby in its crib for the rest of the visit.
// - A babyz-diaper event, detail {status}, keeps whether the baby's diaper is dirty under babyz:diaper:<id>, which the
//   next load puts on #held-audio.
// - A babyz-development event keeps the four stages, minutes out today and days out for at least five minutes.
// - A babyz-word-strength event keeps one heard word's changes to the baby's word strengths.
// - A babyz-favorite-food event, detail {concept, time}, keeps the choice and its time. The separate food
//   want lasts only during play (babyz/feeding.md#hunger-and-fatness-over-time).
// - A babyz-favorite-toy event, detail {concept, time}, keeps the toy choice and its time in seconds.
// - A babyz-clothes event, detail the state of the baby's wardrobe (clothing.mjs), keeps what the baby wears under
//   babyz:clothes:<id>, which the next load puts on #baby-live for live-models.mjs. It runs after this module.
// - A babyz-illness event, detail {sick, spots}, keeps the baby's illness under babyz:illness:<id>, which the next load
//   puts on the line of the brain values (babyz/illness.md#on-the-pages). A load after more than 180 minutes away runs
//   the original's rules for the illness and the chicken pox (restedIllness).
// - Download .baby saves the current copy of the page's baby, including care changes made during this visit.
// - Back Up downloads the ZIP of backup.mjs. Restore accepts a ZIP or the prepared or imported baby's own downloaded
//   .baby file. Restoring a single baby leaves the other babies and room settings in place.
//   In the stock house a host file can bring in the original room's loose toys.
// - A page the game's server serves (http or https) with IndexedDB keeps photos (photos.mjs): Back Up and Restore carry
//   them, and the Picture Gallery button opens them. On the house page the bar's camera takes them (camera.mjs) and
//   the Baby Book shows them (book.mjs), and File Manager transfers babies, photos and books
//   (local-files.mjs). A page opened from disk has none of these.
import {bindBabyzBook} from "./book.mjs";
import {bookKey, storedBookKey, typedBookName} from "./book-plan.mjs";
import {bindBabyzCamera} from "./camera.mjs";
import {adoptionFields, checkBabyCopy, editCareFields, nativeWardrobe, nativeWordMemory, readCareFields, readSavedCare,
  restoreFamiliarToys, restoreNewSpots, restorePlaymates, transferFamiliarToys, transferFirstWords, transferNewSpots, transferPlaymates,
  restoreTraitDrifts, transferTraitDrifts, validTraitDrifts,
  validAge, validDevelopment, validDiaperClock, validFoodPreference, validStrength, validToyChoice, validVisits} from "./care-fields.mjs";
import {babyzCaseSkinStore} from "./case-skins.mjs";
import {bindBabyzLocalFiles} from "./local-files.mjs";
import {babyzPhotoStore, bindBabyzPhotoLibrary} from "./photos.mjs";
import {babyzTextureStore} from "./textures.mjs";
import {adoptionUuid, babyDownloadName, parseAdoptionCode, readBabySaveParts, renameBabySave, replaceBabyPortrait,
        savedBabyAppearance, savedBabyCode, separateBabyRetake} from "./save-copy.mjs";
import {compileReframedBabyToBinary, isReframedBabySaveBytes} from "./reframed-baby-save.mjs";
import {savedBabyLayout, savedBabyRelations} from "./save-layout.mjs";
import {adoptionSave} from "./adoption-save.mjs";
import {adoptionLinez} from "./adoption-cache.mjs";
import {bindBabyCreator} from "./baby-creator.mjs";
import {hideMenu, syncSeparators} from "./classic-menubar.mjs";
import {drawRosterPortrait, earlierPictureMaterials, houseHeadshot} from "./live-models.mjs";
import {adoptionClothes, adoptionData, adoptionFile, checkImportLimit, importHouseBaby, portraitNotice, readAdoptionFile}
  from "./house-import.mjs";
import {bindHousePlaymates, selectPlaymates} from "./house-playmates.mjs";
import {adoptionDraws} from "./adoption-traits.mjs";
import {initialWordStrength, knowsWord, topicWord} from "./speech.mjs";
import {bindSoundOptions} from "./sound-options.mjs";
import {watchServerUpdate, showFloatingUpdateNotice} from "../shared/browser-server-update.js";
import {ADOPTION_PREFIX, BABYZ_PREVENT_OFFLINE_DRIFT_KEY, BABYZ_PREVENT_OFFLINE_ILLNESS_KEY, GRANDMA_PREFIX, HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, HOUSE_SAVE_BYTES, HOUSE_SAVE_COUNT, IMPORT_PREFIX, bookOwners, houseBabies, houseBaby, isStockHouseEmpty, keptBabies, babyRecord, babyzBabyKey, babyzBabySettingsKeys, babyzClothesKey, babyzDevelopmentKey, babyzDiaperKey,
  babyzEntries, babyzToyKey, babyzFamiliarKey, validFamiliarToys, babyzFavoriteFoodKey, babyzFavoriteToyKey, babyzIllnessKey, babyzRelations, babyzRelationsKey, babyzWordsKey, decodeBabySave, housePlaymates, keepBaby, newBabyTraits, playmateIds, readAdoption, readBabyRecord, readHouseRecord, readKeptBaby, readMeetings, uniqueImportIdentity}
  from "./storage.mjs";

// Carry the result of a house change across a single reload in this tab.
const NOTICE = "babyz:restore-notice";
const RETURNING = "babyz:grandma-return";
const HOUSE_MINUTE = "babyz:house-minute";
const UNAVAILABLE = "This browser keeps nothing for this page: its storage is not available.";
const UNUSABLE = "The baby this browser keeps for this page cannot be read, so the page shows the baby it was " +
  "prepared with and keeps nothing of it. Restore a backup to replace it.";

// InitBabyTalkWordMemory (0x44db2d–0x44dc05) matches the entire phoneme sequence, assigning the
// last matching dictionary id. GetStrength and SetStrength stop at the first saved token for that id.
// Keep the original ids on disk. Only an initially empty list takes the dictionary's default scores.
function speechDictionary(doc) {
  const data = doc.getElementById("babyz-voice-words");
  if (!data) return;
  const dictionary = new Map(), bySound = new Map(), defaults = [], objects = new Map();
  for (const row of JSON.parse(data.textContent).concepts) {
    if (row.concept >= 88 && row.concept <= 116) objects.set(row.concept, row.entries.flatMap(entry => entry.talk));
    for (const entry of row.entries) {
      for (const [id, phonemes] of entry.talk) {
        dictionary.set(id, phonemes);
        bySound.set(phonemes.join(), id);
        const first = entry === row.entries[0] && id === entry.talk[0][0];
        defaults.push([id, phonemes, initialWordStrength(row.concept, first)]);
      }
    }
  }
  function matches(id, phonemes, strength) {
    const sound = dictionary.get(id);
    return sound && Array.isArray(phonemes) && sound.length === phonemes.length &&
      sound.every((p, i) => p === phonemes[i]) && validStrength(strength);
  }
  // A repeated sound would get a different id when the original remaps the list.
  // Keep changes in browser storage if this dictionary cannot round-trip.
  const unique = defaults.length === dictionary.size && defaults.length === bySound.size;
  function unpack(changes) {
    try {
      const rows = JSON.parse(changes);
      if (Array.isArray(rows) && rows.length && rows.every(row => Array.isArray(row) && row.length === 3 && matches(...row))) return rows;
    } catch {
      // A broken browser list cannot replace a file's words.
    }
  }
  function complete(changes) {
    const rows = unique && unpack(changes);
    if (!rows) return;
    const updates = new Map(rows.map(([id, , strength]) => [id, strength]));
    return defaults.map(([id, sounds, score]) => [id, sounds, updates.get(id) ?? score]);
  }
  function accepts(rows) {
    return unique && rows?.length === defaults.length &&
      rows.every((row, i) => row[0] === defaults[i][0] && matches(...row));
  }
  // PossibleNewObjectWord (0x43536a) adds all missing talk tokens in entry order at strength zero.
  // An unfamiliar sound keeps its old index, so GetWord (0x59969a) can still find it there.
  function partial(saved) {
    const words = new Map(), writable = new Set(), occupied = new Set(), missing = new Map();
    for (const [i, word] of saved.entries()) {
      const id = bySound.get(word[1].join());
      if (id !== undefined && !occupied.has(id)) {
        words.set(id, word);
        writable.add(i);
      }
      occupied.add(id ?? word[0]);
    }
    if (unique) for (const [concept, tokens] of objects) {
      const additions = tokens.filter(([id]) => !occupied.has(id)).map(([id, sounds]) => [id, sounds, 0]);
      if (additions.length) missing.set(concept, additions);
    }
    // Encounters can happen in any order, but each contributes its complete group only once.
    function accepts(rows) {
      if (!rows?.length) return false;
      const remaining = new Map(Array.from(missing.values(), group => [group[0][0], group]));
      for (let i = 0; i < rows.length;) {
        const first = rows[i][0], group = remaining.get(first);
        if (!group) return false;
        remaining.delete(first);
        for (const [id] of group) if (rows[i]?.[0] !== id || !matches(...rows[i++])) return false;
      }
      return true;
    }
    return {words, writable, missing, accepts};
  }
  return {dictionary, matches, complete, accepts, unpack, partial};
}

function bindWordStrengths(doc, section, {dictionary, matches, unpack, partial}, saved, prior, keep,
                           listen = (target, type, fn) => target.addEventListener(type, fn)) {
  const native = saved.length ? partial(saved) : null;
  const words = native?.words ?? new Map(), extra = [];
  if (native) {
    const rows = prior && unpack(prior);
    if (native.accepts(rows)) {
      extra.push(...rows);
      for (const row of rows) words.set(row[0], row);
    }
    section.learnObjectWord = concept => {
      const group = native.missing.get(concept);
      if (!group || words.has(group[0][0])) return;
      for (const row of group) words.set(row[0], row);
      extra.push(...group);
      keep(publish(), false);
      return group;
    };
  } else if (prior) {
    try {
      const list = JSON.parse(prior);
      if (Array.isArray(list)) {
        for (const word of list) {
          if (Array.isArray(word) && matches(word[0], word[1], word[2])) words.set(word[0], word);
        }
      }
    } catch {
      // Unreadable browser scores leave the dictionary defaults intact.
    }
  }
  function publish() {
    const json = JSON.stringify(Array.from(words, ([id, [, phonemes, strength]]) => [id, phonemes, strength]));
    if (native) section.dataset.wordStrengths = json;
    if (!native || extra.length) section.dataset.wordStrengthChanges = native ? JSON.stringify(extra) : json;
    return section.dataset.wordStrengthChanges;
  }
  if (saved.length || words.size) publish();
  listen(doc, "babyz-word-strength", event => {
    const changes = event.detail?.changes;
    if (!Array.isArray(changes) || !changes.length || !changes.every(change => change &&
        matches(change.id, change.phonemes, change.strength) && (!saved.length || words.has(change.id)))) return;
    for (const {id, strength} of changes) {
      if (!words.has(id)) words.set(id, [id, dictionary.get(id), strength]);
      words.get(id)[2] = strength;
    }
    keep(publish(), saved.length > 0);
  });
}

function downloadFile(doc, file) {
  const view = doc.defaultView;
  const url = view.URL.createObjectURL(file);
  const anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  view.setTimeout(() => view.URL.revokeObjectURL(url), 60000);
}

function restored({babies, settings, photos, textures, palettes, skins, splashes, adoptions = []}, adoptionId, house, visiting) {
  const parts = [];
  if (babies) parts.push(babies === 1 ? "1 baby" : babies + " babies");
  const count = adoptions.filter(id => house?.has(id) || visiting.has(id)).length;
  if (count) parts.push(count === 1 ? "the house baby" : count + " house babies");
  const codes = adoptions.length - count;
  if (codes) parts.push(codes === 1 ? "1 code adoption" : codes + " code adoptions");
  if (settings) parts.push(adoptions.length ? "settings" : "the rooms");
  if (photos) parts.push(photos === 1 ? "1 photo" : photos + " photos");
  if (textures) parts.push(textures === 1 ? "1 texture" : textures + " textures");
  if (palettes) parts.push(palettes === 1 ? "1 palette" : palettes + " palettes");
  if (skins) parts.push(skins === 1 ? "1 Case skin" : skins + " Case skins");
  if (splashes) parts.push(splashes === 1 ? "1 loading screen" : splashes + " loading screens");
  if (!parts.length) return "Restored nothing new: this browser already keeps the backup's files.";
  const summary = parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0];
  if (house && codes) return "Restored " + summary + ". Open each code adoption's prepared house to play with that baby.";
  const otherHouse = adoptionId && !count && adoptions.length && !adoptions.includes(adoptionId);
  return "Restored " + summary + "." + (otherHouse ?
    " This baby was absent from the backup. Open the house prepared for the restored adoption to see its progress." : "");
}

// Which of the baby's seventeen spots show, "1" for a spot that shows (entry-playback.mjs chickenPoxSpots).
const SPOTS = /^[01]{17}$/;

// The illness kept for a baby, {sick, spots}, or null when there is none or it cannot be read.
function readIllness(storage, id) {
  try {
    const kept = JSON.parse(storage.getItem(babyzIllnessKey(id)));
    if (typeof kept?.sick === "boolean" && (kept.spots === null || SPOTS.test(kept.spots))) {
      return {sick: kept.sick, spots: kept.spots};
    }
  } catch {
    // A record that cannot be read is left out.
  }
  return null;
}

// LoadBabyBiorhythms (VA 0x58bf8d) after more than 180 minutes away, beside the energy (babyz/illness.md#loading):
// the brain values it changes, from the save's fullness and brain values, the illness kept, {sick, spots}, and whether
// the diaper is dirty, and the illness after it. `random` gives rand().
export function restedIllness({fullness, brains}, {sick, spots}, dirty, random) {
  const chance = percent => (random() >> 2) % 100 < percent;
  // The medicine wears off (0x58c554-0x58c57d). Fullness below 10 and then a dirty diaper, the byte at
  // PetzInfo + 0x9545c, each catch the illness at percentChance(25) (0x58c6e1-0x58c778).
  const changes = {medicine: 0};
  const caught = (fullness < 10 && chance(25)) || (dirty && chance(25));
  // A well baby, value 5 at 0, falls ill at percentChance(1) or when it has caught the illness: value 5 becomes 1 and
  // the byte at PetzInfo + 0x95480 is set (0x58c781-0x58c810). An ill baby whose byte is clear is well again, one whose
  // byte is set clears it at percentChance(95), and either has its fullness set to 50 (0x58c81c-0x58c909).
  if (brains[5] === 0) {
    if (chance(1) || caught) [changes.illness, sick] = [1, true];
  } else if (brains[5] > 0) {
    if (!sick) changes.illness = 0;
    else if (chance(95)) sick = false;
    changes.fullness = 50;
  }
  // The chicken pox, value 6: a baby whose spots are set up catches it at percentChance(1), at level 1. A level below
  // 50 goes to 50, a level of 50 to 51 at percentChance(95), and a higher level to 100 at percentChance(75), else 25
  // higher (0x58c948-0x58cb8d).
  const pox = brains[6];
  if (pox === 0) {
    if (spots && chance(1)) changes.chickenPox = 1;
  } else if (pox < 50) changes.chickenPox = 50;
  else if (pox === 50) {
    if (chance(95)) changes.chickenPox = 51;
  } else changes.chickenPox = chance(75) ? 100 : Math.min(pox + 25, 100);
  return {changes, illness: {sick, spots}};
}

// LoadBabyBiorhythms converts difftime / 60.0 to whole minutes before comparing with 180
// (0x58c413–0x58c433). Ordinary returns skip the energy, illness and countdown changes.
const longAbsence = (now, saved) => Math.trunc((now - saved) / 60) > 180;

// At launch the shell compares local day-of-year values (tm_yday, 0x4cc991-0x4cc9d0).
// Count calendar days in the local year without losing an hour at daylight saving time.
function launchDay(seconds) {
  const date = new Date(seconds * 1000), year = date.getFullYear();
  return (Date.UTC(year, date.getMonth(), date.getDate()) - Date.UTC(year, 0, 1)) / 86400000;
}

const differentDay = (prior, day) => Number.isInteger(prior) && prior >= 0 && prior <= 365 && prior !== day;
const nextAge = age => Math.min(100, age + (age <= 12 ? 3 : 6));

// A failed native write must leave the old launch day available for a retry.
function writeWithProgress(storage, key, value, dayKey, stamp, previous) {
  storage.setItem(dayKey, stamp);
  try {
    storage.setItem(key, value);
  } catch (error) {
    if (storage.getItem(dayKey) === stamp && storage.getItem(key) === previous.get(key)) {
      const prior = previous.get(dayKey);
      if (prior === null) storage.removeItem(dayKey);
      else storage.setItem(dayKey, prior);
    }
    throw error;
  }
}

// LoadAdoptedPets visits every loaded record (0x5fe7a9–0x5fe7dc, 0x5fef38).
// Waiting at home changes age and today's minutes without starting a visit.
function advanceWaitingBaby(storage, id, day) {
  const dayKey = babyzDevelopmentKey(id), prior = storage.getItem(dayKey);
  const native = storage.getItem(IMPORT_PREFIX + id) !== null;
  if (prior === null) {
    // Establish a first launch without assuming when an imported baby last played.
    const initial = native ? {day} : {day, age: 0, visits: 0, minutes: 0, days: 0, stages: [0, 0, 0, 0]};
    storage.setItem(dayKey, JSON.stringify(initial));
    return;
  }
  const progress = JSON.parse(prior);
  if (!differentDay(progress?.day, day)) return;
  progress.day = day;
  if (validDevelopment(progress)) progress.minutes = 0;
  if (!native) {
    if (!validDevelopment(progress) || !validAge(progress.age)) return;
    progress.age = nextAge(progress.age);
    storage.setItem(dayKey, JSON.stringify(progress));
    return;
  }
  const key = babyzBabyKey(id), original = storage.getItem(key);
  const {room, save} = readBabyRecord(original);
  const at = savedBabyLayout(save)?.spotLists, care = readSavedCare(save, at);
  if (!care) {
    // Without a verified layout the browser keeps growth outside the file.
    const age = progress.age ?? readCareFields(save).age;
    if (validAge(age)) progress.age = nextAge(age);
    storage.setItem(dayKey, JSON.stringify(progress));
    return;
  }
  const age = care.age == null ? undefined : nextAge(care.age);
  const development = care.development && {...care.development, minutes: 0};
  const copy = editCareFields(save, {}, at, {age, development});
  const previous = new Map([[dayKey, prior], [key, original]]);
  if (storage.getItem(key) === original && storage.getItem(dayKey) === prior) {
    writeWithProgress(storage, key, babyRecord({room, save: copy}), dayKey, JSON.stringify(progress), previous);
  }
}

const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

function sameBaby(kept, own) {
  const a = readBabySaveParts(kept), b = readBabySaveParts(own);
  return a.name === b.name && a.loadType === b.loadType;
}

// Show each baby's own milestones in Help, including playmates with a separate storage scope.
// Keep the open details and the reader's place when practice or the next minute changes a skill.
// Word concepts 88–116 (tools/babyz/voice_words.py). The labels follow the items in the
// house, including the Bowl of Meat With Gravy at 115 despite the old applesauce word tag.
const PREFERENCES = [
  "a ball", "the teddy bear", "the rattle", "the panda bear", "the clown doll", "the pink rag doll",
  "the brown rag doll", "the rubber ducky", "blocks", "the Floor Piano", "the drum", "the firetruck",
  "a bird", "a butterfly", "the bunny", "a picture book", "the Record Player", "the Red Toy Car",
  "the Dogz plush", "the Catz plush", "milk", "a cracker", "a cookie", "banana", "peas", "carrots",
  "oatmeal", "meat with gravy", "vegetables",
];

function showDevelopment(panel, name, progress, section) {
  const make = tag => panel.ownerDocument.createElement(tag);
  const card = make("details"), title = make("summary"), time = make("p"), skills = make("ul");
  const items = Array.from({length: 4}, () => make("li"));
  skills.append(...items);
  const request = make("p"), likes = make("p");
  request.hidden = likes.hidden = true;
  const vocabulary = make("p");
  vocabulary.hidden = true;
  card.append(title, request, likes, time, skills, vocabulary);
  let speechStage;
  function words() {
    if (!card.open) return;
    const ready = new Set(), practice = new Set();
    const memory = section.liveSpeech?.words;
    if (speechStage && memory) for (let concept = 88; concept <= 116; concept++) {
      const best = topicWord(memory, concept);
      if (!best) continue;
      const entry = memory.concepts.get(concept).entries.find(item => item.talk.some(([id]) => id === best.id));
      const label = entry?.words[0]?.[1];
      if (label) (knowsWord(speechStage, best) ? ready : practice).add(label);
    }
    const lines = [];
    if (ready.size) lines.push((speechStage === 1 ? "Ready to try a syllable of " : "Ready to say words like ") +
      [...ready].join(", ") + ".");
    if (practice.size) lines.push("Practice " + [...practice].join(", ") + " in Voice Rec.");
    vocabulary.textContent = lines.join(" ");
    vocabulary.hidden = !lines.length;
  }
  card.addEventListener("toggle", words);
  panel.append(card);
  function wants(concept) {
    const item = PREFERENCES[concept - 88];
    request.textContent = concept === 31 ? "Your baby wants you to pick them up." :
      item ? "Your baby wants " + item + "." : "";
    request.hidden = !request.textContent;
  }
  function favorites(toy, food) {
    const items = [PREFERENCES[toy - 88], PREFERENCES[food - 88]].filter(Boolean);
    likes.textContent = items.length ? "Your baby likes " + items.join(" and ") + "." : "";
    likes.hidden = !items.length;
  }
  function update({minutes, stages: [move, talk, music, grasp]}) {
    title.textContent = "What can " + name() + " do?";
    speechStage = talk;
    words();
    time.textContent = minutes < 5 ? minutes + " of 5 minutes today. Play for five minutes to help your baby learn new skills." :
      "Today's 5 minutes of play count toward new skills. Keep practicing together.";
    items[0].textContent = move >= 6 ? "Give your baby space to try a few steps." :
      move >= 4 ? "Press and hold on your baby as they try to stand to help them balance." :
      move >= 1 ? "Set a toy a short distance away to encourage a crawl." : "Keep toys within reach until your baby can crawl.";
    items[1].textContent = grasp >= 7 ? "Your baby has a steady grip. Offer a small toy." :
      grasp >= 4 ? "Leave a toy on the high chair tray for your baby to reach for." :
      grasp >= 1 ? "Offer a small toy. Your baby may fumble it." : "Hold up a toy to look at. Grasping comes next.";
    items[2].textContent = talk === 0 ? "Listen for babbling before the first words." :
      talk === 1 ? "Name a toy and listen for a syllable." : "Praise a word to help your baby remember it.";
    items[3].textContent = music >= 7 ? "Try a duet with another baby at the instruments." :
      music >= 4 ? "Let your baby play a solo on the Floor Piano." :
      music >= 1 ? "Try taking turns playing notes on the Floor Piano." : "Tap a note on the Floor Piano for your baby to hear.";
  }
  update(progress);
  return {update, wants, favorites, words, remove: () => card.remove?.()};
}

function resetDataset(node, snapshot) {
  if (!node?.dataset) return;
  for (const key of Object.keys(node.dataset)) delete node.dataset[key];
  if (snapshot) Object.assign(node.dataset, snapshot);
}

// getIndexedDB answers the browser's IndexedDB; loadShared(name), a module of the game's server's /shared/ (photos.mjs).
export function bindBabyzStorage(doc, {getStorage, getSession, getIndexedDB = () => null, loadShared,
  loadBackup = () => import("./backup.mjs"), reload = () => {
    try { getSession?.().setItem("babyz:auto-start", "1"); } catch {}
    doc.location.reload();
  }, download = file => downloadFile(doc, file),
  confirm = message => doc.defaultView.confirm(message), bindPlaymates = bindHousePlaymates, bindFiles = bindBabyzLocalFiles,
  playmateId, houseFirst, trackWrite, liveVisits = new Map(), continuing, partnerIds,
  now = () => Math.floor(Date.now() / 1000), random = () => crypto.getRandomValues(new Uint16Array(1))[0] & 0x7fff,
  _services = null, _sessionStart = undefined}) {
  const section = doc.getElementById("babyz-storage");
  const companion = playmateId !== undefined;
  if (!section) return null;
  const bindingAbort = new AbortController();
  const {signal} = bindingAbort;
  const listen = (target, type, handler, opts) => {
    if (!target?.addEventListener) return;
    const guarded = (...args) => {
      if (signal.aborted) return;
      return handler(...args);
    };
    target.addEventListener(type, guarded, opts ? {...opts, signal} : {signal});
  };
  let room = section.dataset.room, cribRoom;
  const status = doc.getElementById("babyz-storage-status");
  const chooser = !companion && doc.getElementById("babyz-restore-file");
  const block = !companion && doc.getElementById("babyz-saved-baby");
  const services = !companion ? (_services ?? {
    boundPageSingletons: false,
    book: null,
    delegates: {
      babyName: () => null,
      bookHouse: null,
      houseFiles: null,
      refreshRosterPreview: null,
    },
    initial: {
      section: {...section.dataset},
      live: doc.getElementById("baby-live")?.dataset ? {...doc.getElementById("baby-live").dataset} : null,
      care: doc.getElementById("baby-care")?.dataset ? {...doc.getElementById("baby-care").dataset} : null,
      careText: doc.getElementById("baby-care")?.textContent,
      rest: doc.getElementById("baby-energy")?.dataset ? {...doc.getElementById("baby-energy").dataset} : null,
      restText: doc.getElementById("baby-energy")?.textContent,
      audio: doc.getElementById("held-audio")?.dataset ? {...doc.getElementById("held-audio").dataset} : null,
      chooserAccept: chooser?.accept,
    },
  }) : null;
  const first = houseFirst ?? section.dataset.adoptionId;
  let adoptionId = companion ? playmateId : first, {adoptionName} = section.dataset;
  const naming = !companion && doc.getElementById("babyz-stock-form");
  let appearance = "", savedMaterials, importedSeed, savedRelations;
  let storage = null;
  try {
    storage = getStorage();
    void storage.length;
  } catch {
    // Local HTML can run in a browser that disables storage for file origins.
    storage = null;
  }
  if (companion && (!storage || !first || !playmateId || typeof playmateId !== "string")) return null;
  const defaultFatness = Number(section.dataset.initialFatness);
  const active = (naming || companion) && houseBaby(storage, first, playmateId);
  if (companion && !active) return null;
  const imported = Boolean(active?.save);
  // The first baby shares a roster key across houses, even while visiting Grandma.
  // A different tab can replace that baby during this visit.
  function starterIdentity() {
    try {
      return readHouseRecord(storage, first)?.nativeId;
    } catch {
      return undefined; // A damaged starter cannot identify a playmate.
    }
  }
  const originalStarter = imported || (naming && active?.id !== first) ? starterIdentity() : undefined;
  const header = imported && readBabySaveParts(active.save);
  if (active) {
    section.dataset.adoptionId = active.id;
    adoptionId = imported ? null : active.id;
    if (imported) {
      if (chooser) chooser.accept += ",.baby";
      section.dataset.loadType = String(header.loadType);
      adoptionName = active.name;
      appearance = active.appearance;
      const layout = savedBabyLayout(active.save);
      savedRelations = savedBabyRelations(active.save, layout);
      const {materials, variationSeed, attitudes, ...fields} = layout ?? {};
      section.attitudes = attitudes;
      section.driftRows = layout?.driftRows;
      // LoadLinezFileStuff prefers the saved draw for an adopted baby (0x58bd6c–0x58bdc7).
      // Keep both the draw and the saved colors off a different preview appearance.
      if (appearance && appearance === savedBabyAppearance(active.save, layout)) {
        importedSeed = variationSeed ?? savedBabyCode(active.save)?.seed;
        savedMaterials = materials;
      }
      for (const [key, value] of Object.entries(fields)) section.dataset[key] = String(value);
    }
    room = active.room;
    if (!companion) section.dataset.room = room;
  }
  let original = null, baby = null, recordKey = null, kept = false, said = storage ? "" : UNAVAILABLE;
  let hasCare = false, illness = null, spotLists, diaper, savedCare = null, favoriteFood, favoriteFoodTime, favoriteToy, development;
  let age, visits, keepProgress, progressRecord, progressCard, priorDrifts, memory, preparedWords = false, rested = false;
  const audio = doc.getElementById("held-audio");
  // A second tab can restore a backup or care for this baby before this page saves again.
  // Remember the bytes actually kept, including the settings outside the .baby file.
  // A refused write leaves this visit ahead of storage. Back Up can retry the
  // latest value of each record under the same cross-tab check.
  const previous = new Map(), pending = new Map();
  let savesDuringRestore, playmates, previousGroup, saveOnHide, nativeLaunch, browserClock;
  const emptyFirstStart = Boolean(doc.getElementById("house-first-start"));
  let recovery, emptyHouse = false, emptyBecauseGrandma = false;
  if (naming && storage && !active) {
    try {
      // Fresh households start with zero babies until the player creates or imports one.
      // An unavailable selection must not start a visit for that baby, who may even be at Grandma's.
      const selected = storage.getItem(HOUSE_BABY_KEY);
      const group = storage.getItem(HOUSE_PLAYMATES_KEY);
      if (isStockHouseEmpty(storage, first, {emptyFirstStart})) {
        const visiting = new Map();
        houseBabies(storage, first, visiting);
        emptyHouse = true;
        emptyBecauseGrandma = visiting.size > 0;
        adoptionId = null;
        previousGroup = null;
      } else if (selected !== null || storage.getItem(ADOPTION_PREFIX + first) !== null ||
          storage.getItem(GRANDMA_PREFIX + first) === "1") {
        recovery = {selected, group};
      }
    } catch {
      storage = null;
      said = UNAVAILABLE;
    }
  }
  const stale = adoptionId ? "Another tab changed this baby. Reload to pick up those changes." :
    "Another tab changed this baby. Download this copy if you want to keep it, then reload.";
  function sameProgress() {
    for (const [name, expected] of previous) {
      if (storage.getItem(name) !== expected) return false;
    }
    return true;
  }
  function written(key, value) {
    previous.set(key, value);
    savesDuringRestore?.set(key, value);
    trackWrite?.(key, value);
    pending.delete(key);
  }
  function write(key, value) {
    pending.set(key, value);
    if (!sameProgress()) {
      kept = false;
      status.textContent = stale;
      return;
    }
    // Save browser-only progress with the native file. A retry needs the latest
    // countdown, even if the day and visit count were ready at launch.
    if ((nativeLaunch || browserClock || section.readDrifts) && key === recordKey) {
      const dayKey = babyzDevelopmentKey(baby.id), stamp = progressRecord();
      if (stamp === previous.get(dayKey)) storage.setItem(key, value);
      else writeWithProgress(storage, key, value, dayKey, stamp, previous);
      written(dayKey, stamp);
      nativeLaunch = false;
    } else storage.setItem(key, value);
    written(key, value);
  }
  const careFields = () => adoptionId ? adoptionFields(baby.care) : readCareFields(baby.save);
  const initialCare = (fatness = defaultFatness) => ({
    energy: 50, fullness: 50, fatness, lastMealTime: 0,
    sickness: 0, medicine: 0, illness: 0, chickenPox: 0, savedTime: now(),
  });
  const adoptionRecord = (name, choice = appearance, nativeId = baby.nativeId) => JSON.stringify({
    version: 1, name, room, care: baby.care, adoptedTime: baby.adoptedTime, playedAt: baby.playedAt, nativeId,
    appearance: choice || undefined, house: adoptionId !== first || undefined, dislikedFood: baby.dislikedFood,
    initialFatness: baby.initialFatness, seed: baby.seed, loadType: baby.loadType});
  function saveBaby(changes, savedTime = now()) {
    if (adoptionId) {
      const care = {...baby.care, ...changes, savedTime};
      adoptionFields(care);
      baby.care = care;
      if (kept) write(recordKey, adoptionRecord(adoptionName));
      if (kept) keepProgress?.();
      return;
    }
    saveNative(hasCare || changes ? {...changes, savedTime} : null);
  }
  // Before the first biorhythm update, only a long return replaces the saved clock.
  function diaperClock() {
    if (!adoptionId && !browserClock && !savedCare?.diaperClock) return;
    const detail = {};
    doc.dispatchEvent?.(new CustomEvent("babyz-diaper-clock", {detail}));
    return validDiaperClock(detail) ? detail : restedClock;
  }
  // A browser can keep a time beyond the signed 32-bit range. Keep the two toy fields together.
  const transferFields = () => ({illness, diaper, diaperClock: savedCare?.diaperClock ? diaperClock() : undefined,
    favoriteFood, favoriteFoodTime, development, age, visits,
    favoriteToy: favoriteToy?.time <= 0x7fffffff ? favoriteToy : null});
  function saveNative(changes, playedAt) {
    if (changes) baby.save = editCareFields(baby.save, changes, spotLists, {...transferFields(), playedAt});
    if (kept) write(recordKey, babyRecord({room, save: baby.save}));
  }
  // The browser's last change takes precedence over an explicit Nursery --diaper-status. Otherwise
  // use the saved byte, with the movement sounds' initial status for a baby without one.
  function initialDiaper(saved, stored) {
    const status = stored ?? section.dataset.diaperStatus;
    return status === undefined ? saved ?? Number(audio?.dataset.diaperStatus === "1") : Number(status === "1");
  }
  // Older pages kept these choices only in browser settings. Carry newer values into the next copy.
  function loadFavorites() {
    try {
      const food = JSON.parse(previous.get(babyzFavoriteFoodKey(baby.id)));
      if (validFoodPreference(food)) {
        favoriteFood = food.concept ?? food;
        favoriteFoodTime = food.time;
      }
    } catch {
      // A damaged food choice must not hide the toy choice.
    }
    try {
      const toy = JSON.parse(previous.get(babyzFavoriteToyKey(baby.id)));
      if (validToyChoice(toy)) favoriteToy = toy;
    } catch {
      // A broken browser record leaves the saved choice intact.
    }
    const oldToy = savedCare?.favoriteToy;
    return (savedCare?.favoriteFood != null && favoriteFood != null && (favoriteFood !== savedCare.favoriteFood ||
      (savedCare.favoriteFoodTime != null && favoriteFoodTime != null && favoriteFoodTime !== savedCare.favoriteFoodTime))) ||
      (oldToy && favoriteToy?.time <= 0x7fffffff &&
       (favoriteToy.concept !== oldToy.concept || favoriteToy.time !== oldToy.time));
  }
  function keepSetting(key, value, copyToSave) {
    try {
      // Update the downloadable copy even without storage, leaving the last care time intact.
      if (copyToSave) saveNative({});
      if (kept) write(key, value);
    } catch {
      // A refused native save can stop us before write() queues the setting. On reload the
      // browser setting takes precedence over the file, so Back Up must retry both.
      if (kept) pending.set(key, value);
    }
  }
  function keepIllness(record) {
    const changed = illness?.sick !== record.sick || illness?.spots !== record.spots;
    illness = record;
    keepSetting(babyzIllnessKey(baby.id), JSON.stringify(record), changed && spotLists !== undefined);
  }
  function readCare() {
    try {
      return careFields();
    } catch {
      // A framed save with a shorter body can still be kept and backed up.
    }
  }
  let restedClock, saveRest;
  function afterAbsence(fields, savedTime) {
    if (!fields || !longAbsence(savedTime, fields.savedTime)) return null;
    rested = true;
    let preventIllness = false;
    let preventDrift = false;
    try {
      preventIllness = storage?.getItem?.(BABYZ_PREVENT_OFFLINE_ILLNESS_KEY) === "true";
      preventDrift = storage?.getItem?.(BABYZ_PREVENT_OFFLINE_DRIFT_KEY) === "true";
    } catch {
      // Fall back to original offline rules when storage is inaccessible.
    }
    // LoadBabyBiorhythms draws the countdown before the illness checks (0x58c5dc–0x58c657).
    // A dirty diaper replaces it afterwards through SetDiaperStatus (0x58cbd5, 0x590bdc).
    if (adoptionId || imported || savedCare?.diaperClock) {
      const high = (random() >> 2) % 100 < 20 ? 5 : 30;
      restedClock = {countdown: (2 + (random() >> 2) % (high - 1)) * 840, time: savedCare?.diaperClock?.time ?? 0};
    }
    const before = illness ?? {sick: false, spots: null};
    const result = restedIllness(fields, before, diaper === 1, random);
    if (restedClock && diaper === 1) restedClock = {countdown: (30 + (random() >> 2) % 61) * 840, time: savedTime};
    if (preventIllness) {
      if (fields.brains[5] === 0) {
        delete result.changes.illness;
        result.illness.sick = before.sick;
      }
      delete result.changes.chickenPox;
    }
    illness = result.illness;
    if (kept && illness.sick !== before.sick) keepIllness(illness);
    const changes = {...result.changes, energy: 100};
    if (preventDrift) {
      delete changes.energy;
      delete changes.fullness;
    }
    return changes;
  }
  const babyLabel = () => adoptionName ?? readBabySaveParts(baby.save).name;
  const keptLine = () => babyLabel() + " is kept in this browser, in the " + (cribRoom ?? room) + "." +
    (cribRoom ? " Play resumes in the " + room + " on reload." : "") +
    (imported ? " Download .baby keeps the original appearance. Use Restore to load an earlier copy." : "");
  if (block || adoptionId || imported) {
    if (adoptionId) {
      recordKey = ADOPTION_PREFIX + adoptionId;
      const care = initialCare();
      baby = {id: adoptionId, care, adoptedTime: care.savedTime};
    } else {
      const supplied = imported ? active : JSON.parse(block.textContent);
      original = imported ? supplied.save : decodeBabySave(supplied.save);
      const {initialSick, initialSpots} = section.dataset;
      if (section.dataset.spotLists !== undefined) {
        const at = Number(section.dataset.spotLists);
        if (!imported) {
          const layout = savedBabyLayout(original);
          section.attitudes = layout?.attitudes;
          // The preparer can supply individual offsets even when the browser cannot
          // verify the whole file. Only a matching layout allows a longer word list.
          preparedWords = layout && layout.wordsAt === Number(section.dataset.wordsAt) && layout.spotLists === at;
        }
        savedCare = readSavedCare(original, at);
        if (savedCare) {
          spotLists = at;
          illness = savedCare.illness;
          memory = nativeWordMemory(original, Number(section.dataset.wordsAt), spotLists);
        }
      }
      if (!illness && (initialSick === "0" || initialSick === "1")) {
        illness = {sick: initialSick === "1", spots: SPOTS.test(initialSpots) ? initialSpots : null};
      }
      baby = {id: supplied.id, save: original};
      recordKey = babyzBabyKey(baby.id);
    }
    diaper = initialDiaper(savedCare?.diaper);
    if (!storage && original) {
      const savedTime = now(), changes = afterAbsence(readCare(), savedTime);
      if (changes) saveBaby(changes, savedTime);
    } else if (storage && !recovery) {
      let found;
      try {
        if (naming) previousGroup = storage.getItem(HOUSE_PLAYMATES_KEY);
        for (const key of [recordKey, ...babyzBabySettingsKeys(baby.id)]) {
          previous.set(key, storage.getItem(key));
        }
        const record = previous.get(recordKey);
        found = record === null ? null : adoptionId ? readAdoption(recordKey, record) : readBabyRecord(record);
        if (companion) {
          // Recheck the roster and track both storage keys. A changed import,
          // a new selection or a visit to Grandma invalidates this actor's writes.
          const other = imported ? ADOPTION_PREFIX + baby.id : babyzBabyKey(baby.id);
          previous.set(other, storage.getItem(other));
          previous.set(HOUSE_BABY_KEY, storage.getItem(HOUSE_BABY_KEY));
          if (!found || previous.get(other) !== null || previous.get(GRANDMA_PREFIX + baby.id) !== null ||
              previous.get(IMPORT_PREFIX + baby.id) !== (imported ? appearance : null) ||
              (previous.get(HOUSE_BABY_KEY) ?? first) === baby.id ||
              (!imported && baby.id !== first && !found.house)) return null;
          // A visit with playmates leaves the baby's own starting room intact.
          room = found.room;
          section.dataset.adoptionName = active.name;
        }
        if (found && (naming || companion) && !imported) {
          adoptionName = found.name;
          appearance = found.appearance ?? "";
          baby.seed = found.seed;
          baby.nativeId = found.nativeId;
          if (found.loadType !== undefined) {
            baby.loadType = found.loadType;
            section.dataset.loadType = String(found.loadType);
          }
          if (found.initialFatness !== undefined) {
            baby.initialFatness = found.initialFatness;
            section.dataset.initialFatness = String(found.initialFatness);
          }
          if (adoptionId !== first && found.dislikedFood !== undefined) {
            baby.dislikedFood = found.dislikedFood;
            section.dataset.dislikedFoods = String(baby.dislikedFood);
          }
        } else if (found && (adoptionId ? found.name !== adoptionName || found.appearance || found.house : !sameBaby(found.save, baby.save))) {
          found = undefined;
        }
        // Never apply the prepared offsets to different records from a ZIP or another page.
        if (found?.save && spotLists !== undefined) {
          savedCare = checkBabyCopy(original, found.save, spotLists, undefined, memory);
          illness = savedCare.illness;
        }
      } catch {
        found = undefined;
      }
      if (found === undefined) said = UNUSABLE;
      else {
        kept = true;
        if (found?.care) {
          baby.care = found.care;
          baby.adoptedTime = found.adoptedTime;
          baby.playedAt = found.playedAt;
        }
        if (found?.save) baby.save = found.save;
        const fields = readCare();
        hasCare = !!fields;
        const savedDiaper = savedCare?.diaper ?? null;
        diaper = initialDiaper(savedDiaper, previous.get(babyzDiaperKey(baby.id)));
        const browser = readIllness(storage, baby.id);
        const updateCopy = loadFavorites() || (savedDiaper !== null && savedDiaper !== diaper) ||
          (spotLists !== undefined && browser && (browser.sick !== illness.sick ||
            (illness.spots && browser.spots && browser.spots !== illness.spots)));
        illness = browser ?? illness;
        try {
          const savedTime = now();
          const changes = afterAbsence(fields, savedTime);
          // A browser clock belongs to the progress record. Save both together once it is ready.
          if (restedClock && !savedCare?.diaperClock) saveRest = () => saveBaby(changes, savedTime);
          else if (!found || found.room !== room || rested) saveBaby(changes, savedTime);
          else if (updateCopy) saveNative({});
          said = kept ? keptLine() : status.textContent;
        } catch (error) {
          said = "This browser could not keep the baby: " + error.message;
        }
      }
    }
  }
  if (companion && !kept) return null;
  // The house teaches from the stock dictionary even when it cannot read
  // the imported baby's words. Keep that practice in the browser alone.
  const speech = (baby || emptyHouse) && (adoptionId || memory || imported || emptyHouse) && speechDictionary(doc);
  const canAddWords = Boolean(baby && speech && memory && (imported || preparedWords));
  if (baby && speech) {
    const key = babyzWordsKey(baby.id), saved = memory ? memory.read(baby.save) : [];
    bindWordStrengths(doc, section, speech, saved, previous.get(key), (json, update) => {
      if (update) {
        try {
          baby.save = memory.write(baby.save, saved);
          saveNative(null);
        } catch {
          // A failed write leaves the learned word with this visit.
        }
      }
      if (json) keepSetting(key, json, false);
      progressCard?.words();
    }, listen);
  }
  // A house import can have readable basic care without a writable set of stages.
  // Keep practice with this baby without guessing offsets or changing unknown values.
  const browserGrowth = imported && !savedCare?.development;
  const browserVisits = imported && savedCare?.visits == null;
  browserClock = imported && !savedCare?.diaperClock;
  const enteredAt = (baby || emptyHouse) ? now() : null;
  const day = enteredAt != null ? launchDay(enteredAt) : null;
  // A starter can acquire its own identity during the visit. Check it at the
  // switch, keeping separate house copies of the same imported baby distinct.
  const careKey = () => recordKey + ":" + (baby.nativeId ?? savedRelations?.uuid ?? "");
  if (naming) {
    section.sessionStart = _sessionStart ?? (Math.floor(doc.defaultView?.performance?.timeOrigin / 1000) || enteredAt);
    try {
      const session = getSession(), pending = session.getItem(HOUSE_MINUTE);
      session.removeItem(HOUSE_MINUTE);
      const next = JSON.parse(pending);
      if (kept && baby && next?.id === baby.id && next.day === day) {
        // Seven minutes repeat both the 840-update care clock and the 98-update Record Player beat.
        if (Number.isInteger(next.frame) && next.frame > 0 && next.frame < 7 * 840) {
          section.minuteOffset = next.frame % 840;
          section.musicOffset = next.frame - section.minuteOffset;
        }
        if (next.first === first) {
          continuing = next.care;
          // A meeting earlier in this visit still counts after Play Together rebuilds the page.
          if (Number.isSafeInteger(next.start) && next.start > 0 && next.start <= section.sessionStart) {
            section.sessionStart = next.start;
          }
        }
      }
    } catch {
      // A blocked session or a damaged handoff starts fresh clocks.
    }
  }
  if (baby && (adoptionId || savedCare || browserGrowth)) {
    const key = babyzDevelopmentKey(baby.id);
    let prior;
    try {
      prior = JSON.parse(previous.get(key) ?? "null");
    } catch {
      // Keep the file's counters when the previous launch day is unknown.
    }
    // Keep the imported limits intact for Restore, even after a trait reaches zero.
    if (validTraitDrifts(section.driftRows, prior?.drifts)) {
      priorDrifts = prior.drifts;
      section.driftRows.forEach(({group, index}, i) => {
        section.attitudes[group][index].drift = priorDrifts[i];
      });
    }
    if (adoptionId || browserGrowth) {
      development = validDevelopment(prior) ? prior : {stages: [0, 0, 0, 0], minutes: 0, days: 0};
    }
    if (adoptionId) {
      // A code adoption starts at age 0 (CreateBaby, 0x610209-0x610235).
      age = validAge(prior?.age) ? prior.age : 0;
    } else if (savedCare) {
      if (!browserGrowth) development = savedCare.development;
      ({age, visits} = savedCare);
    } else {
      const initial = careFields().age;
      if (validAge(initial)) age = validAge(prior?.age) ? prior.age : initial;
    }
    if (saveRest && !diaper && validDiaperClock(prior?.diaperClock)) restedClock.time = prior.diaperClock.time;
    const savedClock = restedClock ?? (adoptionId || browserClock ? prior?.diaperClock : savedCare?.diaperClock);
    if (validDiaperClock(savedClock)) {
      section.dataset.diaperTime = String(savedClock.time);
      section.dataset.diaperCountdown = String(savedClock.countdown);
      // The dirty timer already started. Carry it even through a group switch during entry.
      // The first illness check is still due on the first update.
      if (rested && diaper === 1) section.resumeRhythms = {block: 0, dirty: 0};
    }
    // The shell stores Time Last Launched outside the save. LoadAdoptedPets clears minutes and
    // advances age once on a different launch day, even after several days away (0x5fee09-0x5fef31).
    const reset = differentDay(prior?.day, day);
    if (reset && age != null) age = nextAge(age);
    if (age != null) section.dataset.age = String(age);
    // LoadBabyBiorhythms increments +0x9547c after loading (0x58cbf3-0x58cc0f). Keep this visit
    // with the next save. Opening a second tab alone must not supersede care changes in the first.
    if (adoptionId || browserVisits) visits = validVisits(prior?.visits) ? prior.visits : 0;
    if (visits != null) {
      // CheckForAdoptedBabyz counts the babies already playing, including cribs,
      // and creates only the arrivals (0x60e6ad, 0x60f476). Changing the group
      // must not count another visit for a baby who stayed in play.
      const visit = continuing?.[careKey()];
      const counted = !rested && visits > 0 && prior?.day === day && visit?.count === visits &&
        visit.time === careFields().savedTime;
      if (counted) {
        section.resumeCareAt = visit.due;
        section.resumeRhythms = visit.rhythms;
        section.resumeCrib = visit.crib;
        section.resumeChair = visit.chair;
        section.resumeFloorSleep = visit.floorSleep;
        section.resumeSeat = visit.seat;
      } else visits = Math.min(0x7fffffff, visits + 1);
      section.dataset.continuingVisit = String(counted);
      section.dataset.visits = String(visits);
    }
    if (development) {
      if (reset) development.minutes = 0;
      const panel = doc.getElementById("babyz-progress");
      if (panel) progressCard = showDevelopment(panel, babyLabel, development, section);
      Object.assign(section.dataset, {development: development.stages.join(","), minutesOut: String(development.minutes),
                                      daysOut: String(development.days)});
    }
    progressRecord = (launch = day, drifts = section.readDrifts?.() ?? priorDrifts) => {
      const stamp = {day: launch, visits: adoptionId || browserVisits ? visits : undefined};
      if (drifts?.some((value, i) => value !== section.driftRows[i].drift)) stamp.drifts = drifts;
      if (adoptionId || browserClock) {
        stamp.diaperClock = diaperClock() ?? (validDiaperClock(savedClock) ? savedClock : undefined);
      }
      if (adoptionId) return JSON.stringify({...development, ...stamp, age});
      if (!browserGrowth) return JSON.stringify(stamp);
      const {stages, minutes, days} = development;
      return JSON.stringify({...stamp, stages, minutes, days, age: savedCare ? undefined : age});
    };
    nativeLaunch = Boolean(saveRest) || browserVisits || (savedCare && prior?.day !== day);
    if (saveRest) {
      try {
        saveRest();
      } catch (error) {
        said = "This browser could not keep the baby: " + error.message;
      }
    }
    keepProgress = () => {
      try {
        if (savedCare || browserVisits) {
          if (browserGrowth) nativeLaunch = true;
          saveNative(savedCare ? {} : null);
        } else if (kept) write(key, progressRecord());
      } catch (error) {
        if (nativeLaunch || browserClock) said = status.textContent = "This browser could not keep today's progress. " + error.message;
      }
    };
    if (!saveRest && prior?.day !== day) keepProgress();
    // Keep the last fraction of an in-game minute on a normal exit. Imports without
    // a readable clock may still have a visit to count.
    saveOnHide = () => {
      const pendingVisit = browserVisits && nativeLaunch;
      if (!kept || (!pendingVisit && !section.readDrifts && !diaperClock())) return;
      try {
        section.readDrifts?.(true);
        saveBaby();
      } catch {
        // The last successful care or development save is still available.
      }
    };
    listen(doc.defaultView, "pagehide", saveOnHide);
    listen(doc, "babyz-development", event => {
      if (!development || !validDevelopment(event.detail)) return;
      development = event.detail;
      progressCard?.update(development);
      keepProgress();
    });
    listen(doc, "babyz-age", () => {
      if (age == null || age === 100) return;
      age = Math.min(100, age + 6);
      section.dataset.age = String(age);
      keepProgress();
    });
  }
  // A ZIP can end this visit without a pagehide save. Stage pending changes with
  // the final clock so a failed restore can roll them all back and retry.
  if (baby && kept) liveVisits.set(recordKey, records => {
    const current = kept && previous.get(recordKey) && sameProgress();
    if (!records) return Boolean(current);
    if (!current) return;
    for (const [key, value] of pending) records.set(key, value);
    if (adoptionId || nativeLaunch || browserClock || section.readDrifts) {
      section.readDrifts?.(true);
      records.set(babyzDevelopmentKey(baby.id), progressRecord());
    }
    if (adoptionId) {
      if (naming || companion) {
        const record = readAdoption(recordKey, pending.get(recordKey) ?? previous.get(recordKey));
        record.care.savedTime = now();
        adoptionFields(record.care);
        records.set(recordKey, JSON.stringify(record));
      }
    } else if (imported || savedCare) records.set(recordKey, babyRecord({room, save: nativeVisit()}));
  });
  // The Kitchen shows fullness and the Nursery shows energy. In a standalone room without either line, carry
  // its values on the storage panel for the same updates in entry-playback.mjs.
  const care = doc.getElementById("baby-care"), rest = doc.getElementById("baby-energy");
  if (baby) {
    try {
      const fields = careFields();
      // A walk in a standalone Nursery can lower both values even without the Kitchen's care line.
      Object.assign(care?.dataset ?? section.dataset,
                    {fullness: String(fields.fullness), fatness: String(fields.fatness)});
      if (care) {
        care.dataset.lastMealTime = String(fields.lastMealTime);
        care.textContent = "Fullness: " + fields.fullness;
      }
      Object.assign(rest?.dataset ?? section.dataset, {energy: String(fields.energy), brain3: String(fields.brains[3])});
      if (rest) rest.textContent = "Energy: " + fields.energy;
      // The illness's brain values go with brain value 3, and with them the illness kept (entry-playback.mjs).
      const values = rest?.dataset ?? section.dataset;
      for (const number of [4, 5, 6]) values["brain" + number] = String(fields.brains[number]);
      if (illness) Object.assign(values, {sick: illness.sick ? "1" : "0", ...illness.spots && {spots: illness.spots}});
    } catch {
      // A kept save whose fields cannot be read leaves the lines as the page was prepared.
    }
  }
  // Movement sounds and the first update use the same status as the illness draw. Status 2
  // (no diaper) lasts for this visit only. SetDiaperStatus clears the dirty flag (0x590c33).
  if (audio && baby) audio.dataset.diaperStatus = String(diaper);
  listen(doc, "babyz-diaper", event => {
    if (!baby || ![0, 1, 2].includes(event.detail?.status)) return;
    diaper = Number(event.detail.status === 1);
    if (kept && (adoptionId || (browserClock && spotLists === undefined))) keepProgress();
    keepSetting(babyzDiaperKey(baby.id), String(diaper), spotLists !== undefined);
  });
  // CU has no adoption code. The first baby's roster key is shared by every stock house.
  const transferable = adoptionId && appearance;
  const nativeId = () => adoptionId === first ? baby?.nativeId : adoptionId;
  let roster;
  if (baby && (naming || companion)) {
    if (adoptionId) {
      // A stock baby's identity survives changes of name, appearance, house selection and backup.
      // Keep this MSVCRT sequence separate from the appearance and live play draws.
      section.attitudes = newBabyTraits(adoptionDraws(Number.parseInt(adoptionId.slice(0, 8), 16)));
    }
    const toysKey = babyzFamiliarKey(baby.id);
    const familiar = section.familiarToys = new Set(readFamiliar(previous.get(toysKey)));
    section.rememberToy = id => {
      if (familiar.has(id)) return;
      const ids = [...familiar, id];
      if (!validFamiliarToys(ids)) return;
      familiar.add(id);
      keepSetting(toysKey, JSON.stringify(ids), false);
    };
    const key = babyzRelationsKey(baby.id);
    // Scan the house only on a native match. All babies in this visit share the
    // same identity check, including copies kept at Grandma's House.
    partnerIds ??= () => roster ??= housePlaymates(storage, first);
    if (!companion) listen(doc.defaultView, "storage", ({key}) => {
      if (key === null || key.startsWith(IMPORT_PREFIX) || key.startsWith(ADOPTION_PREFIX)) roster = undefined;
    });
    section.relations = babyzRelations(baby.id, previous.get(key), value => keepSetting(key, value, false),
      savedRelations, partnerIds);
    // A playmate imported from another house may already know this adoption by its export UUID.
    const identity = nativeId();
    if (transferable && identity) section.relations.uuid = hex(adoptionUuid(identity));
  }
  // A stored -1 explicitly clears a prepared favorite. Even an empty toy choice has its own time.
  const food = favoriteFood ?? savedCare?.favoriteFood, toy = favoriteToy ?? savedCare?.favoriteToy;
  if (food != null) section.dataset.favoriteFood = String(food);
  if (toy) {
    section.dataset.favoriteToy = String(toy.concept);
    section.dataset.favoriteToyTime = String(toy.time);
  }
  // Wants belong to the live visit. Only favorites are carried across visits.
  function showFavorites() {
    progressCard?.favorites(favoriteToy?.concept ?? Number(section.dataset.favoriteToy),
                               favoriteFood ?? Number(section.dataset.favoriteFood));
  }
  showFavorites();
  listen(doc, "babyz-request", ({detail}) => progressCard?.wants(detail.concept));
  listen(doc, "babyz-favorite-food", event => {
    const {concept, time} = event.detail ?? {};
    const choice = time === undefined ? concept : {concept, time};
    if (!baby || !Number.isInteger(concept) || !validFoodPreference(choice)) return;
    favoriteFood = concept;
    favoriteFoodTime = time;
    showFavorites();
    keepSetting(babyzFavoriteFoodKey(baby.id), JSON.stringify(choice), savedCare?.favoriteFood != null);
  });
  listen(doc, "babyz-favorite-toy", event => {
    if (!baby || !validToyChoice(event.detail)) return;
    const {concept, time} = event.detail;
    favoriteToy = {concept, time};
    showFavorites();
    keepSetting(babyzFavoriteToyKey(baby.id), JSON.stringify(favoriteToy), savedCare?.favoriteToy && time <= 0x7fffffff);
  });
  // What the baby wears (babyz/clothing.md#in-the-browser) is kept in the same way.
  const live = doc.getElementById("baby-live"), catalog = doc.getElementById("babyz-wardrobe");
  const cache = doc.getElementById("babyz-adoption-cache");
  const savedOutfit = live && catalog && spotLists !== undefined && section.dataset.wardrobeAt ?
    nativeWardrobe(original, spotLists, section.dataset.wardrobeAt, JSON.parse(catalog.textContent), imported) : null;
  const wardrobe = savedOutfit?.preview ? null : savedOutfit;
  let clothes;
  if (live && kept && baby) {
    if (appearance) live.dataset.appearance = appearance;
    const seed = imported ? importedSeed : baby.seed;
    if (seed) live.dataset.seed = String(seed);
    if (savedMaterials) live.savedMaterials = savedMaterials;
    try {
      clothes = JSON.parse(previous.get(babyzClothesKey(baby.id)));
      if (clothes) live.dataset.clothes = JSON.stringify(clothes);
    } catch {
      // Without a readable state the baby wears what the page was prepared with.
    }
  }
  if (savedOutfit) {
    if (imported) clothes ??= savedOutfit.preview ?? wardrobe.read(original);
    if (wardrobe && (section.dataset.continuingVisit !== "true" || room !== "Clothes Closet")) {
      clothes = wardrobe.afterLoad(clothes);
    }
    if (imported && clothes) live.dataset.clothes = JSON.stringify(clothes);
  }
  listen(doc, "babyz-clothes", event => {
    if (!baby) return;
    clothes = event.detail;
    if (!kept) return;
    try {
      write(babyzClothesKey(baby.id), JSON.stringify(clothes));
    } catch {
      // A refused write keeps the clothes for this visit alone.
    }
  });
  listen(doc, "babyz-illness", event => {
    const {sick, spots} = event.detail ?? {};
    if (baby && typeof sick === "boolean" && (spots === null || SPOTS.test(spots))) keepIllness({sick, spots});
  });
  const show = text => { status.textContent = text; };
  // The clocks belong to the individual baby, including a guest. Multiple
  // contacts in one second produce one write, even during a run of piano notes.
  if (savedCare || adoptionId) {
    let playedAt = baby.playedAt ?? -1;
    listen(doc, "babyz-played", () => {
      if (companion && !kept) return;
      const time = now();
      if (time <= playedAt || !Number.isInteger(time) || time > 0x7fffffff) return;
      try {
        if (adoptionId) {
          if (time < baby.adoptedTime) return;
          baby.playedAt = time;
          saveBaby(null, time);
        } else saveNative({savedTime: time}, time);
        playedAt = time;
      } catch (error) {
        show(error.message);
      }
    });
  }
  listen(doc, "babyz-care-fields", event => {
    if (!baby || (companion && !kept)) return;
    try {
      saveBaby(event.detail ?? {});
      if (kept && !companion) show(keptLine());
    } catch (error) {
      show(error.message);
    }
  });
  function flushProgress(endingVisit = false) {
    playmates?.flushProgress(endingVisit);
    if (kept) section.readDrifts?.(true);
    // A house switch stops pagehide saves. Count the quiet part of the visit as play
    // for the 181-minute absence check, without changing the last meal.
    if (kept && endingVisit && (adoptionId || imported)) saveBaby();
    else if (kept) keepProgress?.();
    for (const [key, value] of pending) {
      if (kept) write(key, value);
      if (!kept) throw new Error(stale);
    }
  }
  function flushForDownload() {
    try {
      flushProgress();
      return "";
    } catch (error) {
      if (error.name !== "QuotaExceededError") throw error;
      // One guest's refused write can stop the retry before the other babies
      // are checked. Ask each visit to check its records before copying any.
      if (!kept || !liveVisits.has(recordKey) || (naming && houseBaby(storage, first)?.id !== baby.id)) {
        throw new Error(stale);
      }
      for (const stage of liveVisits.values()) if (!stage()) throw new Error(stale);
      return " Browser storage is full. Keep the download before closing the game. Changes are still unsaved here.";
    }
  }
  const newId = () => hex(crypto.getRandomValues(new Uint8Array(32)));
  // Only the first eight digits seed toy preferences. A copy can have a new identity and the same traits.
  const freshIdentity = source => source.slice(0, 8) + newId().slice(8);
  function liveOutfit() {
    // Arrival can add a diaper or remove a bubble suit without a clothing change event.
    const detail = {};
    doc.dispatchEvent?.(new CustomEvent("babyz-baby-clothes", {detail}));
    return detail.state;
  }
  function adoptionRecords(source) {
    if (source !== adoptionId) return storage;
    const records = new Map();
    if (pending.size) liveVisits.get(recordKey)?.(records);
    const state = liveOutfit();
    if (state !== undefined) records.set(babyzClothesKey(source), JSON.stringify(state));
    return {getItem: name => records.get(name) ?? storage.getItem(name)};
  }
  function copyAdoption(source) {
    const time = now();
    return adoptionFile(adoptionRecords(source), source, freshIdentity(source), catalog, speech?.matches,
                        launchDay(time), source === adoptionId ? time : undefined);
  }
  let stoppedPlace;
  const place = () => ({crib: section.cribStay?.(), chair: section.chairStay?.(),
                        floorSleep: section.floorSleepStay?.(), seat: section.seatStay?.()});
  function visitRecord() {
    return [careKey(), {count: visits, time: careFields().savedTime, due: section.nextCareAt?.(),
                        rhythms: section.biorhythms?.(), ...(stoppedPlace ?? place())}];
  }
  if (companion) {
    function renameRecord(key, value, name, save) {
      if (key !== recordKey || !kept || !sameProgress()) throw new Error(stale);
      // Advance the live visit's baseline too, so its next care update keeps the new name.
      storage.setItem(recordKey, value);
      written(recordKey, value);
      if (save) baby.save = save;
      adoptionName = section.dataset.adoptionName = name;
      progressCard?.update(development);
    }
    return {
      flushProgress,
      currentFile,
      visitRecord,
      renameRecord,
      stop() {
        stoppedPlace ??= place();
        kept = false;
        doc.defaultView?.removeEventListener?.("pagehide", saveOnHide);
      },
      dispose() {
        stoppedPlace ??= place();
        kept = false;
        doc.defaultView?.removeEventListener?.("pagehide", saveOnHide);
        progressCard?.remove?.();
        progressCard = undefined;
        bindingAbort.abort();
      },
    };
  }
  if (!services.boundPageSingletons) bindSoundOptions(doc, storage);
  let indexedDB = null;
  try {
    indexedDB = getIndexedDB();
  } catch {
    // A browser that refuses IndexedDB keeps no photo.
  }
  // The photos need the codec's files from the game's server (photos.mjs), so a page opened from disk keeps none.
  const hosted = /^https?:$/.test(doc.location?.protocol ?? "");
  // Single-baby recovery validates the ZIP without opening a gallery.
  const photoReader = storage && hosted ? babyzPhotoStore({indexedDB, load: loadShared}) : null;
  const photos = indexedDB ? photoReader : null;
  const textureReader = storage && hosted ? babyzTextureStore({indexedDB, load: loadShared}) : null;
  const textures = indexedDB ? textureReader : null;
  const skinReader = storage && hosted ? babyzCaseSkinStore({indexedDB, storage, load: loadShared}) : null;
  const skins = indexedDB ? skinReader : null;
  let refreshRosterPreview = null;
  async function syncHouseTextures() {
    if (!textures) return;
    try {
      const customTextures = await textures.loadMap();
      const CustomEventCtor = doc.defaultView?.CustomEvent ?? CustomEvent;
      doc.dispatchEvent?.(new CustomEventCtor("babyz-textures-changed", {detail: {customTextures}}));
      refreshRosterPreview?.();
    } catch {
      // Leave current textures in place if storage could not be re-read.
    }
  }
  let notice = "";
  try {
    const session = getSession();
    notice = session.getItem(NOTICE) ?? "";
    session.removeItem(NOTICE);
    if (naming) {
      const visitor = session.getItem(RETURNING);
      session.removeItem(RETURNING);
      if (visitor && kept && visitor === baby?.id && visits != null) section.dataset.fromGrandma = "true";
    }
  } catch {
    // A blocked session or a damaged entry cannot stop the house opening.
  }
  // The house shares the shell minute. Each baby keeps its visit count and care deadline.
  const companions = new Map();
  function captureVisitHandoff() {
    let careHandoff = null, frameOffset = null;
    if (baby) {
      try {
        const frame = section.shellFrame?.() % (7 * 840);
        if (Number.isInteger(frame)) frameOffset = frame;
        careHandoff = Object.fromEntries([
          visitRecord(),
          ...Array.from(companions.values(), guest => guest.visitRecord()),
        ]);
      } catch {
        // The household is safe. Start fresh clocks if care cannot be read.
      }
    }
    return {careHandoff, frameOffset, sessionStart: section.sessionStart};
  }
  function continueHouse(id) {
    if (baby && id) {
      try {
        const {careHandoff, frameOffset, sessionStart} = captureVisitHandoff();
        getSession().setItem(HOUSE_MINUTE, JSON.stringify({
          id, day, frame: frameOffset, first, care: careHandoff, start: sessionStart,
        }));
      } catch {
        // The household is safe. Start fresh clocks if the tab cannot pass them on.
      }
    }
    playmates?.stop();
    kept = false;
    doc.defaultView?.removeEventListener?.("pagehide", saveOnHide);
    reload();
  }
  function switchHouseholdInPlace(id, handoff = null) {
    playmates?.dispose ? playmates.dispose() : playmates?.stop?.();
    playmates = undefined;
    for (const handle of companions.values()) handle.dispose ? handle.dispose() : handle.stop?.();
    companions.clear();
    progressCard?.remove?.();
    progressCard = undefined;
    kept = false;
    doc.defaultView?.removeEventListener?.("pagehide", saveOnHide);
    bindingAbort.abort();
    liveVisits.clear();

    const {initial} = services;
    resetDataset(section, initial.section);
    for (const prop of [
      "attitudes", "driftRows", "readDrifts", "sessionStart", "minuteOffset", "musicOffset",
      "resumeCareAt", "resumeRhythms", "resumeCrib", "resumeChair", "resumeFloorSleep", "resumeSeat",
      "familiarToys", "rememberToy", "relations", "shellFrame", "biorhythms", "nextCareAt",
      "cribStay", "chairStay", "floorSleepStay", "seatStay", "liveSpeech", "learnObjectWord",
    ]) {
      delete section[prop];
    }
    if (handoff && Number.isInteger(handoff.frameOffset) && handoff.frameOffset > 0 && handoff.frameOffset < 7 * 840) {
      section.minuteOffset = handoff.frameOffset % 840;
      section.musicOffset = handoff.frameOffset - section.minuteOffset;
    }
    if (live) {
      resetDataset(live, initial.live);
      delete live.savedMaterials;
    }
    if (care) {
      resetDataset(care, initial.care);
      if (initial.careText !== undefined) care.textContent = initial.careText;
    }
    if (rest) {
      resetDataset(rest, initial.rest);
      if (initial.restText !== undefined) rest.textContent = initial.restText;
    }
    if (audio) resetDataset(audio, initial.audio);
    if (chooser && initial.chooserAccept !== undefined) chooser.accept = initial.chooserAccept;

    bindBabyzStorage(doc, {
      getStorage, getSession, getIndexedDB, loadShared, loadBackup, reload, download, confirm,
      bindPlaymates, bindFiles, houseFirst, trackWrite, liveVisits,
      continuing: id ? handoff?.careHandoff : undefined,
      now, random, _services: services, _sessionStart: handoff?.sessionStart,
    });

    const CustomEventCtor = doc.defaultView?.CustomEvent ?? CustomEvent;
    const empty = !id;
    doc.dispatchEvent?.(new CustomEventCtor("babyz-house-reselect", {detail: {empty, room: section.dataset.room}}));
    doc.dispatchEvent?.(new CustomEventCtor("babyz-rebind-live-baby", {detail: {empty}}));
    doc.dispatchEvent?.(new CustomEventCtor("babyz-rebind-entry", {detail: {empty}}));
    if (!empty) doc.dispatchEvent?.(new CustomEventCtor("babyz-playmates-ready"));
  }
  const backUp = doc.getElementById("babyz-back-up"), restore = doc.getElementById("babyz-restore");
  const downloadBaby = doc.getElementById("babyz-download-baby");
  function currentBaby() {
    if (emptyHouse) {
      if (!isStockHouseEmpty(storage, first, {emptyFirstStart})) throw new Error(stale);
      return;
    }
    if (!kept || houseBaby(storage, first)?.id !== baby.id || !sameProgress()) throw new Error(stale);
  }
  const recover = doc.getElementById("babyz-restore-adoption");
  const single = doc.getElementById("babyz-restore-adoption-file");
  const downloadAdoption = doc.getElementById("babyz-download-adoption");
  const exportBaby = doc.getElementById("babyz-export-baby");
  const retake = doc.getElementById("babyz-download-portrait");
  const canRetake = imported && importedSeed != null && wardrobe;
  const canExport = transferable && cache && catalog && live;
  const nameInput = doc.getElementById("babyz-stock-name");
  const renameForm = doc.getElementById("babyz-stock-rename");
  const newName = doc.getElementById("babyz-stock-new-name");
  const appearanceInput = doc.getElementById("babyz-stock-appearance");
  const list = doc.getElementById("babyz-stock-list");
  const add = doc.getElementById("babyz-stock-add");
  const switchBaby = doc.getElementById("babyz-stock-switch");
  const send = doc.getElementById("babyz-grandma-send"), sendAll = doc.getElementById("babyz-grandma-send-all");
  const bring = doc.getElementById("babyz-grandma-bring");
  const home = doc.getElementById("babyz-grandma-home"), away = doc.getElementById("babyz-grandma-list");
  const choiceOf = select => Array.from(select.options).find(item => item.value === select.value);
  function updateSend() {
    const option = choiceOf(home);
    send.disabled = home.disabled || !option || option.disabled;
    send.title = option?.disabled ? "A baby with a dependent must stay home." : "";
    if (sendAll) {
      const options = Array.from(home.options);
      const hasBlocked = options.some(item => item.disabled);
      sendAll.disabled = home.disabled || !options.length || hasBlocked;
      sendAll.title = hasBlocked ? "A baby with a dependent must stay home." : "";
    }
  }
  const codeForm = doc.getElementById("babyz-code-form");
  const center = doc.getElementById("house-adopt-form"), adoptButton = doc.getElementById("house-adopt-button");
  const codeControls = doc.getElementById("babyz-code-controls");
  const importButton = doc.getElementById("babyz-stock-import");
  const importFile = doc.getElementById("babyz-stock-file");
  const editing = doc.getElementById("babyz-stock-editing");
  const renameDialog = doc.getElementById("house-rename-dialog");
  const renameOpen = doc.getElementById("house-rename-baby-open");
  const canLiveSwitch = Boolean(doc.getElementById("babyz-house") && doc.querySelector?.("section.house-room"));
  let editorBusy = false, renameId;
  function updateEditor() {
    // The portrait follows the list. These fields still belong to the active baby's draft.
    const preview = (kept && list.value !== baby.id) || (emptyHouse && Boolean(list.options.length));
    const activeSubmit = naming.querySelector("button[type=submit]");
    const otherSubmit = renameForm?.querySelector("button[type=submit]");
    if (renameForm) {
      renameForm.hidden = !preview;
      newName.disabled = otherSubmit.disabled = editorBusy || !preview;
      if (preview && renameId !== list.value) newName.value = choiceOf(list)?.textContent ?? "";
      renameId = preview ? list.value : null;
    }
    if (renameDialog) {
      naming.hidden = preview;
      activeSubmit?.classList?.toggle?.("nd-default", !preview);
      otherSubmit?.classList?.toggle?.("nd-default", preview);
    }
    nameInput.disabled = appearanceInput.disabled = activeSubmit.disabled =
      add.disabled = editorBusy || !kept || preview;
    if (editing) {
      if (renameDialog) {
        editing.textContent = emptyHouse
          ? (emptyBecauseGrandma
              ? "All Babyz are visiting Grandma's House."
              : "No Babyz are in the house yet.")
          : "";
      } else {
        editing.textContent = emptyHouse
          ? (emptyBecauseGrandma
              ? "All Babyz are visiting Grandma's House."
              : "No Babyz are in the house yet. Choose Create a Baby or Import Baby to add one.")
          : !kept
            ? ""
            : preview
              ? "Switch Baby to change appearance. The fields below are for " + adoptionName + "."
              : "Editing " + adoptionName + ".";
      }
    }
  }
  let activeTransfer = false;
  const busy = value => {
    activeTransfer = Boolean(value);
    backUp.disabled = restore.disabled = value || !storage;
    if (downloadBaby) {
      downloadBaby.hidden = !original;
      downloadBaby.disabled = value || !original;
    }
    if (naming) {
      const disabled = value || !kept;
      const houseDisabled = value || !(kept || emptyHouse);
      if (recover) {
        recover.hidden = !adoptionId;
        recover.disabled = disabled || !adoptionId || !nativeId();
      }
      if (downloadAdoption) {
        downloadAdoption.hidden = !adoptionId;
        downloadAdoption.disabled = disabled || !adoptionId;
      }
      if (retake) {
        retake.hidden = !canRetake;
        retake.disabled = disabled || !canRetake;
      }
      if (exportBaby) {
        exportBaby.hidden = !canExport;
        exportBaby.disabled = disabled || !canExport;
      }
      editorBusy = value;
      updateEditor();
      if (adoptButton) adoptButton.disabled = houseDisabled;
      if (codeControls) codeControls.disabled = houseDisabled || !catalog;
      if (importButton) importButton.disabled = houseDisabled;
      if (renameOpen) renameOpen.disabled = houseDisabled || !list.options.length;
      list.disabled = switchBaby.disabled = (recovery || emptyHouse) ? value || !list.options.length : disabled || (renameDialog ? !list.options.length : list.options.length < 2);
      home.disabled = houseDisabled || !home.options.length;
      updateSend();
      away.disabled = bring.disabled = (recovery ? value : houseDisabled) || !away.options.length;
    }
  };
  let book, houseFiles;
  if (naming) {
    nameInput.value = adoptionName;
    appearanceInput.value = appearance;
    function fill(select, entries, blocked) {
      select.replaceChildren();
      for (const [id, name] of entries) {
        const option = doc.createElement("option");
        option.value = id;
        option.textContent = name;
        if (blocked) option.disabled = blocked.has(id);
        select.append(option);
      }
    }
    const menu = renameDialog ?? doc.getElementById("house-babies"), portrait = doc.getElementById("babyz-stock-portrait");
    const panelOpen = node => Boolean(node && (node.open || node.matches?.(":popover-open")));
    const closePanel = node => {
      if (!node) return;
      if (node.open && typeof node.close === "function") node.close();
      else if (node.matches?.(":popover-open")) node.hidePopover();
    };
    function preview() {
      portrait.hidden = true;
      try {
        if (!(kept || emptyHouse) || !list.value) return;
        if (kept && list.value === baby.id) {
          drawRosterPortrait(doc, portrait, {appearance, seed: imported ? importedSeed : baby.seed,
            materials: savedMaterials, outfit: liveOutfit() ?? clothes, fatness: careFields().fatness, spots: illness?.spots});
          return;
        }
        // Reading a different member must not enter the house, advance a visit or write a new portrait.
        const member = houseBaby(storage, first, list.value);
        if (!member) return;
        const {id, save, appearance: form} = member;
        const options = {appearance: form, seed: member.seed, fatness: member.care?.fatness,
          outfit: JSON.parse(storage.getItem(babyzClothesKey(id))), spots: readIllness(storage, id)?.spots};
        if (save) {
          const layout = savedBabyLayout(save);
          if (form && form === savedBabyAppearance(save, layout)) {
            options.seed = layout?.variationSeed ?? savedBabyCode(save)?.seed;
            options.materials = layout?.materials;
          }
          options.fatness = readCareFields(save).fatness;
          options.spots ??= readSavedCare(save, layout?.spotLists)?.illness.spots;
          if (!options.outfit && layout?.wardrobeAt && catalog) {
            const clothes = nativeWardrobe(save, layout.spotLists, String(layout.wardrobeAt), JSON.parse(catalog.textContent), true);
            options.outfit = clothes?.preview ?? clothes?.read(save);
          }
        }
        drawRosterPortrait(doc, portrait, options);
      } catch {
        // A damaged record or unavailable canvas must not prevent switching babies.
      }
    }
    if (portrait && menu) {
      listen(menu, "beforetoggle", event => { if (event.newState === "open") preview(); });
      listen(menu, "babyz-dialog-open", preview);
    }
    listen(list, "change", () => {
      updateEditor();
      if (portrait) preview();
    });
    const babiesMenu = doc.getElementById("house-babies-menu");
    const quickSep = doc.getElementById("house-babies-quick-sep");
    function syncQuickBabiesMenu(babies) {
      if (!babiesMenu || !quickSep) return;
      for (const old of Array.from(babiesMenu.querySelectorAll("[data-quick-baby-id]"))) {
        old.remove();
      }
      const activeIds = new Set(playing());
      for (const [id, name] of babies) {
        const btn = doc.createElement("button");
        btn.type = "button";
        btn.dataset.quickBabyId = id;
        btn.setAttribute("role", "menuitemcheckbox");
        const isCurrent = Boolean(!emptyHouse && !recovery && baby && id === baby.id);
        const isGuest = !isCurrent && activeIds.has(id);
        btn.setAttribute("aria-checked", String(isCurrent || isGuest));
        btn.textContent = isGuest ? `${name} (playing)` : name;
        btn.addEventListener("click", () => {
          hideMenu(babiesMenu);
          if (editorBusy) return;
          try {
            if (recovery) {
              list.value = id;
              recoverSelection(list, false);
              return;
            }
            if (!emptyHouse && baby && id === baby.id) return;
            checkChoice({value: id, textContent: name}, houseBabies(storage, first));
            playWith(id);
          } catch (error) {
            show(error.message);
          }
        });
        babiesMenu.insertBefore(btn, quickSep);
      }
      syncSeparators(babiesMenu);
    }
    function refreshList() {
      const visiting = new Map(), blocked = new Set();
      const babies = houseBabies(storage, first, visiting, blocked);
      emptyBecauseGrandma = visiting.size > 0 && babies.size === 0;
      fill(list, babies);
      fill(home, babies, blocked);
      fill(away, visiting);
      if (!recovery && !emptyHouse) home.value = list.value = baby.id;
      else {
        if (list.options.length) list.value = list.options[0].value;
        if (home.options.length) home.value = home.options[0].value;
      }
      updateEditor();
      if (portrait && panelOpen(menu)) preview();
      updateSend();
      syncQuickBabiesMenu(babies);
      return babies;
    }
    if (kept || recovery || emptyHouse) {
      const babies = refreshList();
      if (kept || emptyHouse) {
        // Playmates bind after the main room. Leave their visit and day to that path.
        let group = previousGroup;
        if (kept) {
          try {
            group ??= getSession().getItem(HOUSE_PLAYMATES_KEY);
          } catch {
            // Older tabs can pass the selection through session storage only.
          }
        }
        const guests = kept ? (playmateIds(group, baby.id) ?? []) : [];
        for (const id of babies.keys()) {
          if (id === baby?.id || guests.includes(id)) continue;
          try {
            advanceWaitingBaby(storage, id, day);
          } catch (error) {
            said = "This browser could not update progress for a baby at home. " + error.message;
          }
        }
      }
    }
    if (emptyHouse && emptyBecauseGrandma && !said) {
      said = "All Babyz are visiting Grandma's House.";
    }
    if (recovery) {
      const choices = [list.options.length && "Switch Baby", away.options.length && "Bring Home"].filter(Boolean);
      said = "The selected baby cannot be read or is visiting Grandma. The baby on screen is an unsaved preview. " +
        (choices.length ? "Choose " + choices.join(" or ") + " to play with another baby. " : "") +
        "Use Restore with a backup that includes the selected baby.";
    }
    function uniqueName(creating, value = nameInput.value, before = adoptionName, ownKey = recordKey) {
      const name = typedBookName(value);
      if (!name) throw new Error("Enter a name of up to 255 characters without file path symbols.");
      if (!creating && name === before) return name;
      if (book?.busy) throw new Error("Finish the current Baby Book action first.");
      const claimed = "Choose another name so each baby has a separate Baby Book.";
      const target = name.toLowerCase(), current = before.toLowerCase();
      if ((creating || target !== current) && storedBookKey(storage, name)) throw new Error(claimed);
      for (const [key, other] of bookOwners(storage)) {
        if (!creating && key === ownKey) continue;
        if (other.toLowerCase() === target) throw new Error(claimed);
        if (!creating && other.toLowerCase() === current && storedBookKey(storage, before)) {
          throw new Error("Two babies share the old book's name. The book cannot be moved safely.");
        }
      }
      return name;
    }
    function moveBook(before, name, save) {
      const from = name === before ? null : storedBookKey(storage, before);
      const to = bookKey(name);
      const move = from !== null && from !== to;
      // Copy first. If the adoption fails its stale-tab or quota check, the old
      // book is still intact and only the provisional copy needs removing.
      if (move) storage.setItem(to, storage.getItem(from));
      try {
        save();
      } catch (error) {
        if (move) storage.removeItem(to);
        throw error;
      }
      if (move) storage.removeItem(from);
      book?.renamed(before, name);
    }
    function saveName(name, selected) {
      const save = imported && name !== adoptionName ? renameBabySave(baby.save, name) : baby.save;
      // Opening a new stock house also creates a record. Only an explicit Save
      // gives the first baby a separate identity, including the default CU form.
      const identity = adoptionId === first ? baby.nativeId ?? freshIdentity(first) : undefined;
      const choiceKey = IMPORT_PREFIX + baby.id;
      const changing = imported && selected !== appearance;
      try {
        if (changing) write(choiceKey, selected);
        if (kept) write(recordKey, imported ? babyRecord({room, save}) : adoptionRecord(name, selected, identity));
        if (!kept) throw new Error(stale);
        if (imported) baby.save = save;
        if (identity) {
          roster = undefined;
          baby.nativeId = identity;
          if (recover) recover.disabled = false;
          if (selected) section.relations.uuid = hex(adoptionUuid(identity));
        }
      } catch (error) {
        if (changing) {
          pending.delete(choiceKey);
          if (previous.get(choiceKey) === selected) write(choiceKey, appearance);
        }
        throw error;
      }
    }
    function keepChanges(id, additions, returning, guests) {
      // A failed switch must leave the current baby playable, with pending care available to retry.
      if (emptyHouse) currentBaby();
      else {
        flushProgress(id !== null);
        if (!kept) throw new Error(stale);
      }
      // A twin adoption adds two babies and two outfits. Publish the selection last.
      const added = [];
      try {
        for (const [key, value] of additions) {
          if (storage.getItem(key) !== null) throw new Error(stale);
          storage.setItem(key, value);
          added.push(key);
        }
        // File Manager can add several babies without changing the current selection.
        if (id === null) return;
        selectPlaymates({storage, getSession, first, active: emptyHouse ? "" : baby.id, previous: previousGroup, returning}, id, guests);
      } catch (error) {
        for (const key of added) storage.removeItem(key);
        throw error;
      }
    }
    function playing() {
      return baby ? [baby.id, ...(playmates?.guestIds?.() ?? [])] : [];
    }
    function rememberReturn(id) {
      try {
        getSession().setItem(RETURNING, id);
      } catch {
        // The baby is already home. Only the greeting needs session storage.
      }
    }
    function starterChanged(id) {
      return id === first && starterIdentity() !== (kept && baby.id === first ? baby.nativeId : originalStarter);
    }
    function checkChoice(option, roster) {
      if (!option || roster.get(option.value) !== option.textContent || starterChanged(option.value)) {
        throw new Error(stale);
      }
    }
    listen(renameForm, "submit", event => {
      event.preventDefault();
      if (!(kept || emptyHouse) || newName.disabled || list.value !== renameId || renameId === baby?.id) return;
      try {
        currentBaby();
        const option = choiceOf(list), guest = companions.get(renameId);
        // A live visit may have a pending meal. A waiting baby must not start a visit.
        guest?.flushProgress();
        const key = storage.getItem(IMPORT_PREFIX + renameId) === null ? ADOPTION_PREFIX + renameId : babyzBabyKey(renameId);
        const before = storage.getItem(key);
        const member = houseBaby(storage, first, renameId);
        if (!before || !member || member.name !== option?.textContent || starterChanged(renameId)) throw new Error(stale);
        const {id, ...record} = member;
        const name = uniqueName(false, newName.value, record.name, key);
        if (name === record.name) return;
        const save = record.save && renameBabySave(record.save, name);
        const value = save ? babyRecord({room: record.room, save}) : JSON.stringify({...record, name});
        moveBook(record.name, name, () => {
          if (storage.getItem(key) !== before || storage.getItem(GRANDMA_PREFIX + id) !== null) throw new Error(stale);
          if (guest) guest.renameRecord(key, value, name, save);
          else storage.setItem(key, value);
        });
        newName.value = option.textContent = name;
        const atHome = Array.from(home.options).find(item => item.value === id);
        if (atHome) atHome.textContent = name;
        playmates?.rename?.(name, id);
        updateEditor();
        syncQuickBabiesMenu(houseBabies(storage, first));
        show(record.name + " is now called " + name + ".");
        if (renameDialog) closePanel(renameDialog);
      } catch (error) {
        if (editing) editing.textContent = error.message;
        show(error.message);
      }
    });
    function recoverSelection(select, returning) {
      const id = select.value;
      const visiting = new Map(), home = houseBabies(storage, first, visiting);
      checkChoice(choiceOf(select), returning ? visiting : home);
      if (storage.getItem(HOUSE_BABY_KEY) !== recovery.selected || houseBaby(storage, first)) throw new Error(stale);
      selectPlaymates({storage, getSession, first, active: recovery.selected ?? first, previous: recovery.group, returning}, id, []);
      if (returning) rememberReturn(id);
      busy(true);
      // There was no active visit to continue or to include in the new group.
      reload();
    }
    function playWith(id, additions = [], {returning = false, departing = null, guests = [], liveSwitch = canLiveSwitch} = {}) {
      if (returning) {
        // The return dialog counts the babies in the house, including any in a crib (0x517e14).
        guests = playing();
        if (guests.length >= 3) {
          throw new Error("Three babies are playing. Make room in Play Together before bringing another baby home.");
        }
      }
      keepChanges(id, additions, returning, guests);
      if (returning) rememberReturn(id);
      const handoff = liveSwitch ? captureVisitHandoff() : null;
      kept = false;
      emptyHouse = false;
      const guest = liveSwitch && playmates?.prepareDeparture
        ? playmates.prepareDeparture(departing)
        : playmates?.stop(departing);
      busy(true);
      const closeHouseholdDialogs = () => {
        closePanel(menu);
        closePanel(doc.getElementById("house-adopt"));
        closePanel(doc.getElementById("babyz-certificate"));
        closePanel(doc.getElementById("house-grandma-dialog"));
        closePanel(doc.getElementById("house-playmates-dialog"));
        closePanel(doc.getElementById("house-code-dialog"));
        services.localFiles?.close?.();
      };
      const complete = () => {
        if (liveSwitch) {
          closeHouseholdDialogs();
          switchHouseholdInPlace(id, handoff);
        } else {
          continueHouse(id);
        }
      };
      // Save first so a closed tab or an interrupted pickup cannot lose the visit.
      if (departing) {
        const actors = departing instanceof Set
          ? [...(baby && departing.has(baby.id) ? [doc] : []), ...(guest ?? [])]
          : [departing === baby?.id ? doc : guest];
        let remaining = 0;
        const finish = () => { if (--remaining === 0) complete(); };
        for (const actor of actors) {
          if (!actor?.dispatchEvent) continue;
          remaining++;
          const event = new CustomEvent("babyz-grandma-depart", {cancelable: true, detail: {done: finish}});
          if (actor.dispatchEvent(event) !== false) remaining--;
        }
        if (remaining > 0) {
          closeHouseholdDialogs();
          return;
        }
      }
      complete();
    }
    listen(downloadAdoption, "click", () => {
      if (downloadAdoption.disabled || !adoptionId) return;
      try {
        currentBaby();
        const notice = flushForDownload();
        currentBaby();
        const file = copyAdoption(adoptionId);
        download(file);
        show("Downloading " + file.name + ". This adoption leaves books, photos and other babies here." + notice);
      } catch (error) {
        show("Could not download this adoption. " + error.message);
      }
    });
    listen(retake, "click", () => {
      if (!canRetake || retake.disabled) return;
      try {
        currentBaby();
        if (!confirm("Download " + babyLabel() + " with a new picture?\n\n" +
          "Only the downloaded copy gets a new picture. Restore can recover care if this house can redraw " +
          "the picture exactly. Keep a regular .baby download or ZIP backup too.")) return;
        currentBaby();
        const {file, done} = currentFile(true);
        download(file);
        show(done);
      } catch (error) {
        show(error.message);
      }
    });
    listen(exportBaby, "click", () => {
      if (!canExport || exportBaby.disabled) return;
      try {
        currentBaby();
        if (!confirm("Export " + adoptionName + " as an experimental .baby file?\n\n" +
          "Loading in the original game is unverified. Keep a backup and never replace another baby. " +
          "The original game takes the name from the filename.\n\n" +
          "Only this baby travels. For another Reframed house, choose Download adoption instead.")) return;
        currentBaby();
        // An older starter's first export still needs space for its permanent identity.
        let notice = "";
        if (nativeId()) notice = flushForDownload();
        else flushProgress();
        currentBaby();
        const savedTime = now();
        const id = nativeId() ?? freshIdentity(first);
        const data = adoptionData(adoptionRecords(adoptionId), adoptionId, id, catalog, speech?.matches,
                                  launchDay(savedTime), savedTime);
        // A named stock choice uses the house’s prepared seed-one form. Older
        // records also predate the separate starting weight and voice fields.
        const child = data.baby;
        child.seed ??= 1;
        child.initialFatness ??= defaultFatness;
        child.loadType ??= 1;
        const words = data.words?.length ? speech?.complete(JSON.stringify(data.words)) : [];
        if (!words) throw new Error("The baby's words could not be matched to this house.");
        const portrait = houseHeadshot(doc, {appearance: child.appearance, seed: child.seed, outfit: data.clothes,
          fatness: child.care.fatness, spots: data.illness?.spots});
        if (!portrait) throw new Error("The house could not draw the baby's portrait.");
        const save = adoptionSave(data, {cache: JSON.parse(cache.textContent), portrait,
          catalog: JSON.parse(catalog.textContent), words});
        const {bytes, note} = withMeetings(save, section.relations.changes());
        const file = new File([bytes], child.name + ".baby", {type: "application/octet-stream"});
        // An older starter can still lack an identity. A refused write must not leave an
        // untracked download or an identity waiting to be written by a later, unrelated save.
        if (!nativeId()) {
          try {
            write(recordKey, adoptionRecord(adoptionName, appearance, id));
            if (!kept) throw new Error(stale);
          } catch (error) {
            pending.delete(recordKey);
            throw error;
          }
          baby.nativeId = id;
          roster = undefined;
          if (recover) recover.disabled = false;
          section.relations.uuid = hex(adoptionUuid(id));
        }
        download(file);
        show("Downloading " + file.name + ". Keep this experimental copy separate from your saved babies." + note + notice);
      } catch (error) {
        show("Could not export this baby. " + error.message);
      }
    });
    async function importBaby(file, switchToBaby, identify) {
      currentBaby();
      if (importButton.disabled) throw new Error("Finish the current transfer first.");
      busy(true);
      try {
        let id, name, additions;
        if (/\.babyz\.json$/i.test(file.name)) {
          let originalName;
          ({id, name, originalName, additions} = await readAdoptionFile(file, storage, catalog, speech?.matches, identify));
          function available() {
            currentBaby();
            const keys = [ADOPTION_PREFIX + id, babyzBabyKey(id), ...babyzBabySettingsKeys(id)];
            if (id === first || id === readHouseRecord(storage, first)?.nativeId || keys.some(key => storage.getItem(key) !== null)) {
              throw new Error("This browser already has this adoption or its progress.");
            }
            uniqueName(true, name);
          }
          available();
          const ask = switchToBaby ? " and switch to this baby?" : " to this house?";
          const offer = name === originalName ? "Add " + name :
            "A baby or Baby Book already uses the name " + originalName + ". Add this baby as " + name;
          if (!confirm(offer + ask + " This Babyz Reframed adoption brings the baby's " +
                       "appearance, care, development, clothes, favorite things and learned words.")) return null;
          available();
        } else {
          const source = await importHouseBaby(file, storage, appearanceInput.value, confirm, catalog, identify);
          if (!source) return null;
          currentBaby();
          id = newId();
          name = readBabySaveParts(source.save).name;
          uniqueName(true, name);
          // Another tab can take the last place while the confirmation is open.
          checkImportLimit(storage);
          additions = [[babyzBabyKey(id), babyRecord({room, save: source.save})], [IMPORT_PREFIX + id, source.appearance]];
          // File Manager leaves this baby at home. Record the day it joined the house
          // without starting a visit, even if the tab has been open since yesterday.
          if (!switchToBaby) additions.push([babyzDevelopmentKey(id), JSON.stringify({day: launchDay(now())})]);
        }
        if (switchToBaby) return playWith(id, additions);
        keepChanges(null, additions);
        roster = undefined;
        refreshList();
        playmates?.addChoice?.(id, name);
        return {id, name};
      } finally {
        if (kept || emptyHouse) busy(false);
      }
    }
    if (importFile && textures) {
      importFile.accept = ".baby,.baby.json,.babyz.json,.bmp";
      importFile.multiple = true;
    }
    refreshRosterPreview = () => updateEditor();
    if (textures && !doc.getElementById("baby-live")?.liveForm?.customTextures) {
      void syncHouseTextures();
    }
    listen(importButton, "click", () => importFile.click());
    listen(importFile, "change", async () => {
      const files = Array.from(importFile.files ?? []);
      importFile.value = "";
      if (!files.length || !(kept || emptyHouse) || importButton.disabled) return;
      try {
        const bmps = files.filter(item => /\.bmp$/i.test(item.name));
        const babies = files.filter(item => !/\.bmp$/i.test(item.name));
        if (babies.length > 1) {
          throw new Error("Choose one baby (.baby or .babyz.json) at a time, optionally with its .bmp textures.");
        }
        if (bmps.length && !textures) {
          throw new Error("Open the page from the game's server to store custom .bmp textures.");
        }
        if (bmps.length) {
          const entries = await Promise.all(bmps.map(async item => ({
            name: item.name,
            bytes: new Uint8Array(await item.arrayBuffer()),
          })));
          await textures.putFiles(entries);
          await syncHouseTextures();
        }
        if (babies.length) {
          if (await importBaby(babies[0], true) === null) {
            show(bmps.length
              ? `Added ${bmps.length === 1 ? "1 texture" : bmps.length + " textures"}; baby import cancelled.`
              : "Import cancelled.");
          }
        } else if (bmps.length) {
          show(`Added ${bmps.length === 1 ? "1 texture" : bmps.length + " textures"} to Textures.`);
        }
      } catch (error) {
        show("Could not import this baby. " + error.message);
      }
    });
    function members() {
      const visiting = new Map(), home = houseBabies(storage, first, visiting);
      return [...home, ...visiting].map(([id, name]) => ({id, name, away: visiting.has(id), current: baby ? id === baby.id : false,
        native: storage.getItem(IMPORT_PREFIX + id) !== null}));
    }
    function checkMember(member) {
      currentBaby();
      if (importButton.disabled || starterChanged(member.id) || !members().some(row =>
        row.id === member.id && row.away === member.away && row.name === member.name && row.native === member.native)) {
        throw new Error(stale);
      }
    }
    if (kept || emptyHouse) houseFiles = {
      list: members,
      add: (file, identify) => importBaby(file, false, identify),
      play(member) {
        checkMember(member);
        if (member.id !== baby?.id) playWith(member.id, [], {returning: member.away});
      },
      read(member) {
        const notice = emptyHouse ? "" : flushForDownload();
        checkMember(member);
        const playing = baby && member.id === baby.id ? currentFile() : playmates?.currentFile?.(member.id);
        if (playing) {
          if (notice) playing.done = (playing.done ?? "Downloading " + playing.file.name + ".") + notice;
          return playing;
        }
        if (!member.native) return {file: copyAdoption(member.id)};
        const {save} = readHouseRecord(storage, member.id);
        const layout = savedBabyLayout(save);
        const care = readSavedCare(save, layout?.spotLists);
        const state = JSON.parse(storage.getItem(babyzClothesKey(member.id)));
        const outfit = state && layout?.wardrobeAt && catalog ?
          nativeWardrobe(save, layout.spotLists, String(layout.wardrobeAt), JSON.parse(catalog.textContent), true) : null;
        let drifts;
        if (layout?.driftRows) {
          try {
            drifts = JSON.parse(storage.getItem(babyzDevelopmentKey(member.id)))?.drifts;
          } catch {
            // An unreadable launch record leaves the imported adjustments alone.
          }
        }
        return nativeFile(save, state, outfit, storage.getItem(babyzWordsKey(member.id)),
          readFamiliar(storage.getItem(babyzFamiliarKey(member.id))),
          !care?.illness.spots && readIllness(storage, member.id)?.spots,
          readMeetings(member.id, storage.getItem(babyzRelationsKey(member.id))),
          {drifts, localGrowth: !care?.development, localVisits: care?.visits == null, localClock: !care?.diaperClock});
      },
    };
    const certificate = doc.getElementById("babyz-certificate");
    const caretaker = doc.getElementById("adoption-caretaker");
    const pledge = doc.getElementById("adoption-pledge");
    const printed = doc.getElementById("adoption-names");
    const problem = doc.getElementById("adoption-error");
    let application;
    function printPledge() {
      const signer = caretaker.value.trim();
      const format = signer ? pledge.dataset.format : pledge.dataset.format.replace("I, %s,", "I");
      let signing = Boolean(signer);
      pledge.textContent = format.replace(/%s/g, () => {
        if (!signing) return printed.textContent;
        signing = false;
        return signer;
      });
    }
    if (certificate) {
      listen(caretaker, "input", printPledge);
      listen(certificate, "close", () => {
        application = null;
        caretaker.value = printed.textContent = pledge.textContent = problem.textContent = "";
        doc.getElementById("adoption-portraits").replaceChildren();
      });
      listen(doc.getElementById("adoption-confirm"), "click", () => {
        if (!application || !certificate.open || !(kept || emptyHouse)) return;
        try {
          // A different tab could have taken a name while the certificate was open.
          for (const name of application.names) uniqueName(true, name);
          playWith(application.id, application.additions, {guests: application.guests});
        } catch (error) {
          problem.textContent = error.message;
        }
      });
    }
    function adopt(names, code, look = appearanceInput.value, previewSeed, creator = null) {
      const outfit = creator?.outfit ?? (code && adoptionClothes(code, JSON.parse(doc.getElementById("babyz-outfits").textContent),
        JSON.parse(catalog.textContent)));
      const useCompiledSave = Boolean(creator && (creator.customVisual || creator.customCare));
      if (useCompiledSave) {
        if (keptBabies(storage).babies.length + names.length > HOUSE_SAVE_COUNT) {
          throw new Error("This browser already keeps the maximum of " + HOUSE_SAVE_COUNT + " saved babies.");
        }
        if (!cache?.textContent || !catalog?.textContent) {
          throw new Error("This house is missing the appearance or wardrobe catalog needed for custom babies.");
        }
      }
      const parsedCache = useCompiledSave ? JSON.parse(cache.textContent) : null;
      const parsedCatalog = useCompiledSave ? JSON.parse(catalog.textContent) : null;
      const ids = names.map(newId), additions = [], portraits = [];
      for (const [i, id] of ids.entries()) {
        const state = creator?.state;
        // InitNewBabySprite (0x58f574–0x58f5c8) tries one food per baby at 75%. A Milk Bottle adds no dislike.
        const drawnFood = (random() >> 2) % 100 < 75 ? 108 + (random() >> 2) % 9 : 108;
        const dislikedFood = state && state.dislikedFood !== 0
          ? (state.dislikedFood === -1 ? undefined : state.dislikedFood)
          : (drawnFood === 108 ? undefined : drawnFood);
        const appearance = code?.appearance || look || undefined;
        const seed = code ? code.seed || Math.max(1, random()) : previewSeed;
        // PetModule::CreateBaby draws a child script independently for each baby (PickFrom3, 0x6100b7).
        const loadType = state?.loadType >= 1 && state?.loadType <= 3
          ? state.loadType
          : 1 + (random() >> 2) % 3;
        const fatness = creator ? creator.fatness : code?.fatness;
        const baseCare = initialCare(fatness);
        if (state) {
          baseCare.energy = state.energy;
          baseCare.fullness = state.fullness;
        }
        if (useCompiledSave) {
          const savedTime = baseCare.savedTime;
          const dev = {
            stages: state?.stages ?? [0, 0, 0, 0],
            minutes: 0,
            days: 0,
            age: state?.age ?? 0,
            visits: 0,
            day: launchDay(savedTime),
          };
          const favFood = state?.favoriteFood >= 108 && state?.favoriteFood <= 116
            ? {concept: state.favoriteFood, time: savedTime}
            : undefined;
          const favToy = state?.favoriteToy >= 88 && state?.favoriteToy <= 107
            ? {concept: state.favoriteToy, time: savedTime}
            : undefined;
          const portrait = houseHeadshot(doc, {
            appearance,
            seed,
            materials: creator.materials,
            outfit,
            fatness: baseCare.fatness,
          });
          if (!portrait) throw new Error("The house could not draw the custom baby's portrait.");
          const save = adoptionSave({
            id,
            baby: {
              name: names[i],
              room,
              house: true,
              care: baseCare,
              adoptedTime: savedTime,
              initialFatness: baseCare.fatness,
              appearance,
              seed,
              loadType,
              dislikedFood,
            },
            development: dev,
            favoriteFood: favFood,
            favoriteToy: favToy,
            clothes: outfit ?? undefined,
          }, {
            cache: parsedCache,
            sections: creator.sections,
            portrait,
            catalog: parsedCatalog,
            words: [],
            allowLongName: true,
          });
          portraits.push({appearance, seed, materials: creator.materials, outfit, fatness: baseCare.fatness});
          additions.push(
            [babyzBabyKey(id), babyRecord({room, save})],
            [IMPORT_PREFIX + id, appearance],
            [babyzDevelopmentKey(id), JSON.stringify({day: dev.day})],
          );
          if (outfit) additions.push([babyzClothesKey(id), JSON.stringify(outfit)]);
          if (favFood) additions.push([babyzFavoriteFoodKey(id), JSON.stringify(favFood)]);
          if (favToy) additions.push([babyzFavoriteToyKey(id), JSON.stringify(favToy)]);
        } else {
          portraits.push({appearance, seed, outfit, fatness});
          additions.push([ADOPTION_PREFIX + id, JSON.stringify({version: 1, name: names[i], room, house: true,
            care: baseCare, adoptedTime: baseCare.savedTime, initialFatness: fatness,
            appearance, seed, loadType,
            dislikedFood})]);
          if (outfit) additions.push([babyzClothesKey(id), JSON.stringify(outfit)]);
        }
      }
      if (!certificate) return playWith(ids[0], additions, {guests: ids.slice(1)});
      application = {id: ids[0], guests: ids.slice(1), names, additions};
      printed.textContent = names.join(" and ");
      printPledge();
      const date = new Date(now() * 1000), day = date.getDate();
      const suffix = day >= 11 && day <= 13 ? "th" : ["th", "st", "nd", "rd"][day % 10] ?? "th";
      const month = date.toLocaleString("en-US", {month: "long"});
      doc.getElementById("adoption-date").textContent =
        "Adopted this " + day + suffix + " day of " + month + ", " + date.getFullYear() + ".";
      doc.dispatchEvent(new CustomEvent("babyz-adoption-preview", {detail: portraits}));
      certificate.showModal();
    }
    bindBabyCreator(doc, {
      cacheNode: cache,
      outfitsNode: doc.getElementById("babyz-outfits"),
      catalogNode: catalog,
      random,
      defaultFatness,
      signal: bindingAbort.signal,
      onAdopt(submission) {
        if (editorBusy || !(kept || emptyHouse)) return;
        currentBaby();
        const checkedNames = submission.names.map(raw => uniqueName(true, raw));
        if (checkedNames.length === 2 && checkedNames[0].toLowerCase() === checkedNames[1].toLowerCase()) {
          throw new Error("Give the twins different names.");
        }
        adopt(checkedNames, null, submission.appearance, submission.seed, submission);
      },
    });
    if (codeForm) {
      const field = doc.getElementById("babyz-code"), twin = doc.getElementById("babyz-code-twin");
      const info = doc.getElementById("babyz-code-info");
      function preview() {
        const code = parseAdoptionCode(field.value);
        twin.parentElement.hidden = !code?.twins;
        twin.required = Boolean(code?.twins);
        info.textContent = code ? (code.twins ? "Twins" : "One baby") + " (" + code.appearance + ")" : "";
        return code;
      }
      listen(field, "input", preview);
      listen(codeForm, "submit", event => {
        event.preventDefault();
        if (!(kept || emptyHouse) || codeControls.disabled) return;
        try {
          const code = preview();
          if (!code) throw new Error("Check the adoption code, including the capital letters.");
          const names = [uniqueName(true, doc.getElementById("babyz-code-name").value)];
          if (code.twins) {
            names.push(uniqueName(true, twin.value));
            if (names[0].toLowerCase() === names[1].toLowerCase()) throw new Error("Give the twins different names.");
          }
          adopt(names, code);
        } catch (error) {
          info.textContent = error.message;
          show(error.message);
        }
      });
    }
    listen(add, "click", () => {
      if (add.disabled || !kept) return;
      try {
        adopt([uniqueName(true)]);
      } catch (error) {
        show(error.message);
      }
    });
    listen(home, "change", updateSend);
    listen(send, "click", () => {
      if (send.disabled || !(kept || emptyHouse)) return;
      try {
        const id = home.value;
        const chosen = choiceOf(home);
        const chosenName = chosen?.textContent ?? "";
        if (!chosen || chosen.disabled || !confirm("Send " + chosenName + " to Grandma's House?")) return;
        // Other tabs can change the family while the confirmation is open.
        currentBaby();
        const blocked = new Set(), babies = houseBabies(storage, first, null, blocked);
        checkChoice(chosen, babies);
        if (!babies.size || blocked.has(id)) throw new Error(stale);
        const currentPlaying = playing();
        const [next, ...guests] = currentPlaying.filter(other => other !== id && babies.has(other));
        const lead = next ?? [...babies.keys()].find(other => other !== id) ?? "";
        // When the active primary baby stays home, keep it playing uninterrupted.
        if (kept && baby && lead === baby.id) {
          if (!currentPlaying.includes(id)) {
            keepChanges(lead, [[GRANDMA_PREFIX + id, "1"]], false, guests);
            previousGroup = storage.getItem(HOUSE_PLAYMATES_KEY);
            playmates?.setPrevious?.(previousGroup);
            playmates?.removeChoice?.(id);
            refreshList();
            busy(false);
            show(chosenName + " is visiting Grandma's House.");
            return;
          }
          if (typeof playmates?.departGuest === "function") {
            keepChanges(lead, [[GRANDMA_PREFIX + id, "1"]], false, guests);
            previousGroup = storage.getItem(HOUSE_PLAYMATES_KEY);
            playmates.setPrevious?.(previousGroup);
            const departingGuest = playmates.departGuest(id);
            busy(true);
            const finishGuest = () => {
              departingGuest?.dispose?.();
              companions.delete(id);
              refreshList();
              busy(false);
              show(chosenName + " is visiting Grandma's House.");
            };
            if (departingGuest?.actor?.dispatchEvent) {
              const event = new CustomEvent("babyz-grandma-depart", {cancelable: true, detail: {done: finishGuest}});
              if (departingGuest.actor.dispatchEvent(event) === false) {
                closePanel(menu);
                closePanel(doc.getElementById("house-grandma-dialog"));
                return;
              }
            }
            finishGuest();
            return;
          }
        }
        playWith(lead, [[GRANDMA_PREFIX + id, "1"]], {departing: id, guests: lead ? guests : [], liveSwitch: true});
      } catch (error) {
        show(error.message);
      }
    });
    listen(sendAll, "click", () => {
      if (sendAll.disabled || !(kept || emptyHouse)) return;
      try {
        const options = Array.from(home.options);
        if (!options.length || options.some(item => item.disabled)) return;
        const prompt = options.length === 1
          ? "Send " + options[0].textContent + " to Grandma's House?"
          : "Send all " + options.length + " Babyz at home to Grandma's House?";
        if (!confirm(prompt)) return;
        currentBaby();
        const blocked = new Set(), babies = houseBabies(storage, first, null, blocked);
        if (babies.size !== options.length || blocked.size) throw new Error(stale);
        for (const option of options) checkChoice(option, babies);
        const ids = options.map(option => option.value);
        playWith("", ids.map(id => [GRANDMA_PREFIX + id, "1"]), {departing: new Set(ids), guests: [], liveSwitch: true});
      } catch (error) {
        show(error.message);
      }
    });
    listen(bring, "click", () => {
      if (bring.disabled) return;
      try {
        if (recovery) return recoverSelection(away, true);
        if (!(kept || emptyHouse)) return;
        const visiting = new Map();
        houseBabies(storage, first, visiting);
        checkChoice(choiceOf(away), visiting);
        playWith(away.value, [], {returning: true});
      } catch (error) {
        show(error.message);
      }
    });
    listen(switchBaby, "click", () => {
      if (switchBaby.disabled) return;
      try {
        if (recovery) return recoverSelection(list, false);
        if (emptyHouse) {
          if (!list.options.length) return;
          checkChoice(choiceOf(list), houseBabies(storage, first));
          return playWith(list.value);
        }
        if (!kept || list.value === baby.id) return;
        checkChoice(choiceOf(list), houseBabies(storage, first));
        playWith(list.value);
      } catch (error) {
        show(error.message);
      }
    });
    listen(naming, "submit", event => {
      event.preventDefault();
      if (!kept || nameInput.disabled || list.value !== baby.id) return;
      // The Baby Book also uses this name when it creates a book.
      try {
        const name = uniqueName(false), selected = appearanceInput.value;
        if (appearance !== selected) flushProgress(true);
        moveBook(adoptionName, name, () => saveName(name, selected));
        adoptionName = section.dataset.adoptionName = nameInput.value = name;
        progressCard?.update(development);
        playmates?.rename?.(name);
        refreshList();
        if (appearance !== selected) {
          // All seven rooms share one live model, including its collision and clothing geometry.
          appearance = selected;
          if (canLiveSwitch) {
            closePanel(menu);
            switchHouseholdInPlace(baby.id, captureVisitHandoff());
          } else {
            playmates?.stop();
            continueHouse(baby.id);
          }
        } else {
          show(keptLine());
          if (renameDialog) closePanel(renameDialog);
        }
      } catch (error) {
        // A failed rename must not discard a meal that Back Up can still retry.
        pending.set(recordKey, imported ? babyRecord({room, save: baby.save}) : adoptionRecord(adoptionName));
        nameInput.value = adoptionName;
        appearanceInput.value = appearance;
        show("This browser could not save the changes. " + error.message);
      }
    });
  }
  if (baby && doc.getElementById("babyz-voice-words")) section.dataset.adoptionName = babyLabel();
  show([notice, said].filter(Boolean).join(" "));
  if (naming && kept) {
    const selected = active || houseBaby(storage, first);
    if (selected) playmates = bindPlaymates(doc, {
      storage,
      getSession,
      first,
      active: selected,
      reload: canLiveSwitch
        ? () => {
            closePanel(doc.getElementById("house-playmates-dialog"));
            switchHouseholdInPlace(baby.id, captureVisitHandoff());
          }
        : () => continueHouse(baby.id),
      show,
      flushProgress,
      bind(actor, id) {
        if (!id || id === baby.id || houseBaby(storage, first)?.id !== baby.id) return null;
        const panel = actor.getElementById("babyz-storage");
        if (!panel) return null;
        panel.minuteOffset = section.minuteOffset;
        panel.sessionStart = section.sessionStart;
        panel.dataset.initialFatness = String(defaultFatness);
        const handle = bindBabyzStorage(actor, {getStorage, getSession, now, random, playmateId: id, houseFirst: first,
          liveVisits, continuing, partnerIds, trackWrite: (key, value) => savesDuringRestore?.set(key, value)});
        if (handle) companions.set(id, handle);
        return handle;
      },
    });
  }
  busy(false);
  function readFamiliar(value) {
    try {
      const ids = JSON.parse(value ?? "[]");
      if (validFamiliarToys(ids)) return ids;
    } catch {
      // The original associations are still usable if the browser list is broken.
    }
    return [];
  }
  function stockPaints(save) {
    if (!cache || !(naming || companion)) return null;
    const layout = savedBabyLayout(save);
    // The saved variation can differ from the code, including a request for a random draw.
    const form = savedBabyAppearance(save, layout);
    if (!form || !layout?.variationSeed) return null;
    try {
      return adoptionLinez(JSON.parse(cache.textContent), form, layout.variationSeed);
    } catch {
      // A missing or unsupported stock form leaves the original spot lists intact.
      return null;
    }
  }
  function withMeetings(save, meetings) {
    if (!meetings?.size) return {bytes: save, note: ""};
    const {bytes, partial} = transferPlaymates(save, housePlaymates(storage, first), meetings, HOUSE_SAVE_BYTES);
    return {bytes, note: partial ? " Some playmate memories stayed here. Back Up keeps them." : ""};
  }
  function importedPortrait(save, outfit, spots, materials = savedMaterials) {
    return houseHeadshot(doc, {appearance, seed: importedSeed, materials,
      outfit, fatness: readCareFields(save).fatness, spots});
  }
  function nativeFile(save, state, outfit, changes, familiar, browserSpots, meetings,
                      {newPicture, localGrowth, localVisits, localClock, fixedWords, drifts}) {
    const {name} = readBabySaveParts(save);
    const {filename, nameWarning} = babyDownloadName(name);
    const dressed = state && outfit?.dress(save, state);
    // Restore draws overlapping accessories in saved slot order. Read that order
    // before edits to the word list and other sections can shift the slots.
    const pictured = newPicture && dressed && !outfit.preview && outfit.read(dressed);
    if (newPicture && !pictured) {
      throw new Error("This outfit cannot travel with a new picture. Choose Download .baby instead.");
    }
    let bytes = dressed || save, note = "";
    if (drifts) bytes = transferTraitDrifts(bytes, drifts);
    if (changes && changes !== "[]") {
      const layout = !fixedWords && savedBabyLayout(bytes);
      const saved = layout && readSavedCare(bytes, layout.spotLists) &&
        nativeWordMemory(bytes, layout.wordsAt, layout.spotLists)?.read(bytes);
      const words = saved && (saved.length ? speech?.unpack(changes) : speech?.complete(changes));
      const expanded = words && (!saved.length || speech.partial(saved).accepts(words)) &&
        transferFirstWords(bytes, layout, words, HOUSE_SAVE_BYTES, saved.length);
      if (expanded) bytes = expanded;
      else note = " This copy keeps the original word list. Use Back Up to keep new word practice.";
    }
    if (familiar?.length) {
      const expanded = transferFamiliarToys(bytes, familiar, HOUSE_SAVE_BYTES);
      if (expanded) bytes = expanded;
      else note += " This copy keeps the original toy memories. Back Up keeps new introductions.";
    }
    if (browserSpots) {
      const expanded = transferNewSpots(bytes, stockPaints(bytes), browserSpots, HOUSE_SAVE_BYTES);
      if (expanded) bytes = expanded;
      else {
        note += " This copy cannot store the baby's spots.";
        if (storage) note += " Back Up keeps the spots.";
      }
    }
    const local = [];
    if (localGrowth) local.push("new skills", "growth");
    if (localVisits) local.push("visit count");
    if (localClock) local.push("diaper countdown", "last dirty time");
    if (local.length) {
      const last = local.pop();
      note += " Use Back Up to keep the baby's " + (local.length ? local.join(", ") + " and " : "") + last + ".";
    }
    const copy = withMeetings(bytes, meetings);
    if (pictured) {
      // Restore redraws from the download. Browser-only spots cannot be reproduced from it.
      const spots = readSavedCare(copy.bytes, savedBabyLayout(copy.bytes)?.spotLists)?.illness.spots;
      const portrait = importedPortrait(copy.bytes, pictured, spots);
      copy.bytes = replaceBabyPortrait(copy.bytes, portrait, HOUSE_SAVE_BYTES);
    }
    const file = new File([copy.bytes], filename, {type: "application/octet-stream"});
    const warning = portraitNotice(copy.bytes);
    return {file, done: "Started downloading " + filename + "." + (warning ? " " + warning.trimEnd() : "") + note + copy.note + nameWarning +
      (state && !dressed ? " This copy keeps the original outfit. Back Up keeps browser clothes." :
        dressed && outfit.notice ? " " + outfit.notice : "")};
  }
  function nativeVisit() {
    // A quiet visit can cross the 181-minute rest threshold without a care change.
    // Date only the house copy so an immediate import keeps the baby's current energy and illness.
    const changes = imported ? {savedTime: now()} : {};
    return imported || spotLists !== undefined ?
      editCareFields(baby.save, changes, spotLists, transferFields()) : baby.save;
  }
  function currentFile(newPicture = false) {
    if (companion && (!kept || !sameProgress())) throw new Error(stale);
    if (adoptionId) return {file: copyAdoption(adoptionId)};
    const outfit = imported && savedOutfit ? liveOutfit() ?? clothes : clothes;
    const meetings = imported && section.relations.changes();
    const replaced = imported && meetings.has(first) && starterIdentity() !== originalStarter;
    if (replaced) meetings.delete(first);
    const result = nativeFile(nativeVisit(), outfit, savedOutfit, section.dataset.wordStrengthChanges,
      imported && [...section.familiarToys], !savedCare?.illness.spots && illness?.spots, meetings,
      {newPicture, localGrowth: browserGrowth, localVisits: browserVisits, localClock: browserClock, fixedWords: !canAddWords,
        drifts: section.readDrifts?.(true) ?? priorDrifts});
    if (replaced) result.done += " This copy omits playmate memories of the first baby because their identity changed.";
    return result;
  }
  listen(downloadBaby, "click", () => {
    try {
      const {file, done} = currentFile();
      download(file);
      show(done);
    } catch (error) {
      show(error.message);
    }
  });
  services.delegates.babyName = () => {
    try {
      return baby && !recovery ? babyLabel() : null;
    } catch {
      return null;
    }
  };
  services.delegates.bookHouse = naming && kept ? {
    active: baby.id,
    first,
    starterId: () => baby.id === first ? baby.nativeId : originalStarter,
  } : null;
  services.delegates.houseFiles = houseFiles ?? null;
  services.delegates.refreshRosterPreview = refreshRosterPreview;
  if (!services.boundPageSingletons) {
    services.boundPageSingletons = true;
    if (photos) {
      bindBabyzPhotoLibrary(doc, {storage, indexedDB, say: show, load: loadShared});
      services.book = bindBabyzBook(doc, {
        storage,
        indexedDB,
        say: show,
        load: loadShared,
        download,
        babyName: () => services.delegates.babyName(),
        house: naming ? () => services.delegates.bookHouse : null,
      });
    }
    // The hosted camera can still download the current bitmap when browser storage is blocked.
    if (hosted) bindBabyzCamera(doc, {storage, indexedDB, say: show, load: loadShared, book: services.book, download});
    if (photos) {
      const houseProxy = houseFiles ? {
        list: (...args) => services.delegates.houseFiles?.list(...args) ?? [],
        add: (...args) => services.delegates.houseFiles.add(...args),
        play: (...args) => services.delegates.houseFiles.play(...args),
        read: (...args) => services.delegates.houseFiles.read(...args),
      } : undefined;
      services.localFiles = bindFiles(doc, {
        storage,
        indexedDB,
        say: show,
        load: loadShared,
        download,
        confirm,
        books: services.book !== null,
        house: houseProxy,
        onTexturesChanged: () => services.delegates.refreshRosterPreview?.(),
      });
    }
  }
  book = services.book;
  // The stock house starts in the selected baby's saved room. InitOberon uses the
  // player's area there (0x5f2140), with a fresh crib list (0x5dcb10). A visit
  // without the baby changes the next entry room without advancing its care clock.
  function rememberRoom({detail}) {
    room = detail.room;
    if (!companion) section.dataset.room = room;
    cribRoom = detail.babyRoom === room ? undefined : detail.babyRoom;
    if (!kept) return;
    try {
      if (detail.babyRoom) {
        write(recordKey, imported ? babyRecord({room, save: baby.save}) : adoptionRecord(adoptionName));
      } else saveBaby();
      if (kept) show(keptLine());
    } catch (error) {
      show("This browser could not keep the baby: " + error.message);
    }
  }
  listen(doc, "babyz-room-enter", rememberRoom);
  if (naming) {
    listen(doc, "babyz-house-visit", rememberRoom);
    listen(doc, "babyz-crib-resumed", () => {
      cribRoom = "Nursery";
      if (kept) show(keptLine());
    });
  }
  listen(backUp, "click", async () => {
    busy(true);
    show("Preparing the backup…");
    try {
      const {exportBabyzBackup} = await loadBackup();
      const notice = flushForDownload();
      const result = await exportBabyzBackup({storage, photos, textures, skins, liveVisits, houseFirst: chooser.dataset?.houseFirst});
      download(result.file);
      const EventCtor = doc?.defaultView?.Event ?? Event;
      doc?.dispatchEvent?.(new EventCtor("babyz-backup-downloaded"));
      const left = result.leftOut === 1 ? " 1 kept baby cannot be read and was left out." :
        result.leftOut ? ` ${result.leftOut} kept babies cannot be read and were left out.` : "";
      show("The download has started. " + (adoptionId && !naming ? "Keep the prepared house with the backup." :
        "Keep the file outside this browser.") + left + notice);
    } catch (error) {
      show(error.message);
    } finally {
      busy(false);
    }
  });
  // Another tab can switch babies or save new care during the read or confirmation.
  function checkSelectedImport() {
    if (imported && (!kept || storage.getItem(HOUSE_BABY_KEY) !== baby.id || !sameProgress())) {
      kept = false;
      throw new Error(stale);
    }
  }
  if (naming) chooser.multiple = true;
  listen(restore, "click", () => chooser.click());
  listen(chooser, "change", () => loadRestore(chooser));
  listen(recover, "click", () => single.click());
  listen(single, "change", () => loadRestore(single));
  async function loadRestore(input) {
    const files = Array.from(input.files), [file] = files;
    input.value = "";
    if (!file) return;
    busy(true);
    show("Checking the file…");
    try {
      let result;
      const roomFile = /\.lkv$/i.test(file.name);
      if (files.length > 1 && !files.every(item => /\.lkv$/i.test(item.name))) {
        throw new Error("Choose a single backup or baby, or select the original room files together.");
      }
      if (input === single) {
        if (!naming || !adoptionId || !nativeId() || !/\.zip$/i.test(file.name) || files.length !== 1) {
          throw new Error("Choose a household ZIP made after saving this adoption.");
        }
        const {restoreAdoptionFromBackup} = await loadBackup();
        result = await restoreAdoptionFromBackup({file, storage, photos: photoReader, textures: textureReader,
          skins: skinReader, houseFirst: first, id: adoptionId, catalog, matches: speech?.matches, day: launchDay(now()), confirm,
          currentBaby, liveVisits});
      } else if (roomFile) {
        if (!naming || !(kept || emptyHouse)) throw new Error("Open a baby in the stock house before restoring a room.");
        const atStart = babyzEntries(storage, babyzToyKey);
        const {restoreRoomToys} = await loadBackup();
        result = await restoreRoomToys({doc, storage, files, atStart, confirm, beforeCommit() {
          currentBaby();
          if (kept) {
            flushProgress(true);
            if (!kept) throw new Error(stale);
          }
        }});
      } else if (/\.(?:baby|baby\.json)$/i.test(file.name)) {
        if (naming && !imported) throw new Error("Use Import baby to add a saved copy to this house.");
        if (!original) throw new Error("Open the page prepared with this baby to restore a .baby file.");
        const isJsonBaby = /\.baby\.json$/i.test(file.name);
        if (!file.size || file.size > HOUSE_SAVE_BYTES * (isJsonBaby ? 2 : 1)) {
          throw new Error("The file size does not match this page's baby.");
        }
        let rawCopy = new Uint8Array(await file.arrayBuffer()), portrait, learned, familiar, spots, meetings, peers;
        if (rawCopy.length !== file.size) throw new Error("The whole .baby file could not be read.");
        let copy = (isJsonBaby || isReframedBabySaveBytes(rawCopy)) ? compileReframedBabyToBinary(rawCopy) : rawCopy;
        const mayResize = copy.length <= HOUSE_SAVE_BYTES && (canRetake ||
          (copy.length > original.length && (imported || canAddWords)));
        if (copy.length !== original.length && !mayResize) throw new Error("The file size does not match this page's baby.");
        checkSelectedImport();
        const sourceName = readBabySaveParts(copy).name;
        const name = imported ? readBabySaveParts(baby.save).name : sourceName;
        const renamed = name !== sourceName;
        if (renamed) {
          if (typedBookName(sourceName) !== sourceName || !uniqueImportIdentity(storage, baby.id, copy)) {
            throw new Error("This copy has a different name and cannot be matched to just this baby.");
          }
          // Replay only the house rename. The rest of the header and all other bytes still need to match.
          copy = renameBabySave(copy, name, {restoring: baby.save});
        }
        if (canRetake) ({copy, portrait} = separateBabyRetake(original, copy, HOUSE_SAVE_BYTES));
        const larger = imported && copy.length > original.length;
        if (imported) {
          ({copy, changes: meetings} = restorePlaymates(original, copy, () => peers = housePlaymates(storage, first)));
        }
        if (larger) {
          ({copy, familiar} = restoreFamiliarToys(original, copy));
          if (copy.length > original.length && savedCare?.illness.spots === null) {
            const added = restoreNewSpots(original, copy, stockPaints(original));
            if (added) ({copy, spots} = added);
          }
        }
        const partial = memory?.length && speech?.partial(memory.read(original));
        if (copy.length !== original.length) {
          if (!canAddWords || copy.length < original.length) throw new Error("The file size does not match this page's baby.");
          const layout = savedBabyLayout(copy);
          const list = layout && nativeWordMemory(copy, layout.wordsAt, layout.spotLists);
          learned = list?.read(copy).slice(memory.length);
          if (!(partial || speech).accepts(learned)) throw new Error("The word list does not match this house.");
          copy = transferFirstWords(copy, layout, [], HOUSE_SAVE_BYTES, memory.length);
        } else if (imported && partial && (pending.get(babyzWordsKey(baby.id)) ?? previous.get(babyzWordsKey(baby.id)))) {
          // Older prepared pages always left additions in the browser. Only a house
          // import treats an unchanged partial list as a copy from before practice.
          learned = [];
        }
        let drifts;
        if (section.driftRows) ({copy, drifts} = restoreTraitDrifts(original, copy));
        const care = checkBabyCopy(imported ? baby.save : original, copy, spotLists, savedOutfit, memory,
          partial?.writable ?? new Set(), savedOutfit?.preview && (liveOutfit() ?? clothes));
        if (spots) care.illness.spots = spots;
        // Draw only from the checked copy. The clothes and spots in the current room can be different.
        if (portrait) {
          const matches = materials => {
            const picture = care?.clothes && importedPortrait(copy, care.clothes, care.illness.spots, materials);
            return picture?.length === portrait.length && picture.every((byte, i) => byte === portrait[i]);
          };
          // Earlier retakes used the stock tilt reference and, before that, the stock head color.
          const beforeTilt = savedMaterials?.tiltBall !== undefined
            ? {...savedMaterials, tiltBall: undefined} : savedMaterials;
          const beforeSkin = beforeTilt?.lidSkinBall !== undefined
            ? {...beforeTilt, lidSkinBall: undefined} : beforeTilt;
          // One omitted texture used to discard the whole Add Ball list.
          const beforeShort = beforeSkin?.added?.some(row => row.length === 13)
            ? {...beforeSkin, added: undefined} : beforeSkin;
          // Earlier retakes paired the eyes and irises from the stock form.
          const beforeEyes = beforeShort?.eyes ? {...beforeShort, eyes: undefined} : beforeShort;
          // A different rotation reference or a repeated target used to discard the entire Move list.
          const moves = beforeEyes?.moves;
          const beforeMoves = moves && (moves.some(row => row.length === 5) ||
            new Set(moves.map(row => row[0])).size !== moves.length) ? {...beforeEyes, moves: undefined} : beforeEyes;
          // Earlier pictures skipped remapped textures, then also kept the stock mouth
          // and skipped attachments with size references.
          // Older ones also turned every texture or used stock poses and sizes. Still check every pixel.
          const beforeRemap = beforeMoves?.textureModes ? {...beforeMoves,
            textureNames: beforeMoves.textureNames.map((name, i) => beforeMoves.textureModes[i] ? null : name)
          } : beforeMoves;
          const beforeShapes = beforeRemap?.polygons || beforeRemap?.added?.some(row => row[14] >= 0)
            ? {...beforeRemap, polygons: undefined, fixedAttachmentSizes: true} : beforeRemap;
          const prior = earlierPictureMaterials(doc, beforeShapes);
          const turning = prior?.fixedTextures ? {...prior, fixedTextures: undefined} : prior;
          if (!matches(savedMaterials) && !(beforeTilt !== savedMaterials && matches(beforeTilt)) &&
              !(beforeSkin !== beforeTilt && matches(beforeSkin)) &&
              !(beforeShort !== beforeSkin && matches(beforeShort)) &&
              !(beforeEyes !== beforeShort && matches(beforeEyes)) &&
              !(beforeMoves !== beforeEyes && matches(beforeMoves)) &&
              !(beforeRemap !== beforeMoves && matches(beforeRemap)) &&
              !(beforeShapes !== beforeRemap && matches(beforeShapes)) &&
              !(prior !== beforeShapes && matches(prior)) &&
              !(turning !== prior && matches(turning)) &&
              !((turning?.headShot || turning?.enlargement) &&
                matches({...turning, headShot: undefined, enlargement: undefined}))) {
            throw new Error("This house cannot redraw the new picture exactly. Choose a regular .baby download or ZIP backup.");
          }
        }
        // The illness flag is independent of chicken pox. With no writable sizes, only this
        // baby's browser record knows the pattern. Level 0 precedes the pox and 100 ends it.
        const pox = care?.illness.spots === null && illness?.spots ? readCareFields(copy).brains[6] : 0;
        const keepSpots = pox > 0 && pox < 100;
        if (keepSpots) care.illness.spots = illness.spots;
        const choices = [care?.favoriteFood != null && (care.favoriteFoodTime == null ? "favorite food" : "favorite food and its time"),
                         care?.favoriteToy && "favorite toy and its time"]
          .filter(Boolean).join(" and ");
        if (!confirm("Replace the saved care progress for " + name + " with this copy? " +
          (renamed ? "The copy is named " + sourceName + ". The current name and Baby Book will stay here. " : "") +
          (portrait ? "The house will keep the original picture. " : "") +
          (keepSpots ? "This replaces the illness and keeps this baby's spots in the browser. " :
            care ? "This also replaces the illness and spots. Older downloads can carry the original values. " : "") +
          (care?.diaper != null ? "The diaper status comes from the file. " : "") +
          (care?.diaperClock ? "The diaper countdown and last dirty time also come from the file. " : "") +
          (browserClock ? "The diaper countdown and last dirty time stay in the browser. " : "") +
          (care?.development ? "The file sets the skill levels and time out today and on previous days. " : "") +
          (browserGrowth ? "This baby's new skills and play time stay in the browser. " : "") +
          (familiar ? "The file replaces the list of new toys this baby recognizes. " : "") +
          (meetings ? "This updates the baby's memories of the playmates changed in this file. " : "") +
          (memory?.length || learned ? "The file replaces the baby's learned word strengths. " : "") +
          (!learned && section.dataset.wordStrengthChanges ? "New word practice stays in this browser. " : "") +
          (care?.age != null ? "The file sets the age. " : "") +
          (care?.visits != null ? "The visit count starts from the file. " : "") +
          (browserVisits ? "This baby's visit count stays in the browser. " : "") +
          (choices ? "The file also sets the current " + choices + ". " : "") +
          (care?.clothes ? (savedOutfit.restoreNotice ?? "This replaces the outfit, including the last diaper and socks.") +
            " Older downloads can have the original clothes. The room, photos and books will stay as they are." :
            "The room, clothes, photos and books will stay as they are."))) {
          show("Restore cancelled.");
          busy(false);
          return;
        }
        checkSelectedImport();
        if (renamed && !uniqueImportIdentity(storage, baby.id, copy)) throw new Error(stale);
        // Restoring one baby stops the guests' pagehide saves too. Keep their progress before replacing any care.
        playmates?.flushProgress(true);
        // An earlier browser setting must not mask the restored care. Roll back each completed write on failure.
        const savedRoom = readKeptBaby(storage, baby.id)?.room ?? room;
        const settings = [], replaced = [];
        if (meetings) {
          const current = housePlaymates(storage, first);
          for (const [uuid, id] of peers) if (meetings.has(id) && current.get(uuid) !== id) throw new Error(stale);
          const key = babyzRelationsKey(baby.id), saved = JSON.parse(pending.get(key) ?? previous.get(key) ?? "{}");
          if (!saved || typeof saved !== "object" || Array.isArray(saved)) throw new Error("Cannot read playmate memories.");
          settings.push([key, JSON.stringify({...saved, ...Object.fromEntries(meetings)})]);
        }
        if (familiar) settings.push([babyzFamiliarKey(baby.id), JSON.stringify(familiar)]);
        const wordsKey = babyzWordsKey(baby.id);
        if (learned) settings.push([wordsKey, JSON.stringify(learned)]);
        else if (pending.has(wordsKey)) settings.push([wordsKey, pending.get(wordsKey)]);
        if (care) settings.push([babyzIllnessKey(baby.id), JSON.stringify(care.illness)]);
        if (care?.clothes) settings.push([babyzClothesKey(baby.id), JSON.stringify(care.clothes)]);
        if (care?.diaper != null) settings.push([babyzDiaperKey(baby.id), String(care.diaper)]);
        // An imported copy can restore age even when its stages stay in the browser.
        // Keep the earlier launch day only when neither part comes from the file.
        const restoresGrowth = care?.development != null || care?.age != null;
        if (browserGrowth || restoresGrowth) {
          settings.push([babyzDevelopmentKey(baby.id), progressRecord(restoresGrowth ? launchDay(now()) : day, drifts)]);
        }
        if (care?.favoriteFood != null) {
          const food = care.favoriteFoodTime == null ? care.favoriteFood : {concept: care.favoriteFood, time: care.favoriteFoodTime};
          settings.push([babyzFavoriteFoodKey(baby.id), JSON.stringify(food)]);
        }
        if (care?.favoriteToy) settings.push([babyzFavoriteToyKey(baby.id), JSON.stringify(care.favoriteToy)]);
        // A full store can leave browser-only changes in this visit. Save them in
        // the same transaction, giving fields restored from the file precedence.
        if (imported) {
          for (const [key, value] of pending) {
            if (key !== recordKey && !settings.some(([name]) => name === key)) settings.push([key, value]);
          }
        }
        try {
          for (const [key, value] of settings) {
            const before = storage.getItem(key);
            storage.setItem(key, value);
            replaced.push([key, before]);
          }
          keepBaby(storage, baby.id, {room: savedRoom, save: care?.save ?? copy});
        } catch (error) {
          for (const [key, before] of replaced.reverse()) {
            if (before === null) storage.removeItem(key);
            else storage.setItem(key, before);
          }
          throw error;
        }
        result = "Restored care progress for " + name + ".";
      } else {
        // Another tab can save during the first download of the backup module.
        const atStart = new Map(babyzEntries(storage));
        savesDuringRestore = new Map();
        const {restoreBabyzBackup} = await loadBackup();
        const counts = await restoreBabyzBackup({file, storage, photos, textures, skins, atStart, confirm,
          savedHere: savesDuringRestore, houseFirst: chooser.dataset?.houseFirst, liveVisits});
        // Pending toy motion belongs to the outgoing house, including the final steps on pagehide.
        if (counts.settings) section.dataset.roomsRestored = "true";
        const visiting = new Map();
        const home = naming && houseBabies(storage, first, visiting);
        result = restored(counts, adoptionId, home, visiting);
      }
      // The old page can still receive a care event while navigation is pending.
      kept = false;
      playmates?.stop();
      try {
        const session = getSession();
        if (section.dataset.roomsRestored === "true") session.removeItem(HOUSE_PLAYMATES_KEY);
        session.setItem(NOTICE, result);
      } catch {
        // The restored page still shows what it keeps.
      }
      if (roomFile) continueHouse(baby.id);
      else reload();
    } catch (error) {
      show(error.message);
      busy(false);
    } finally {
      savesDuringRestore = undefined;
    }
  }
  listen(doc, "babyz-desktop-flush", event => {
    const detail = event.detail;
    if (!detail || typeof detail !== "object") return;
    detail.handled = true;
    if (detail.checkBusy && activeTransfer) {
      detail.busy = true;
      return;
    }
    try {
      flushProgress(true);
    } catch (error) {
      show(error.message);
      detail.error = error;
    }
  });
}

if (typeof document !== "undefined") {
  bindBabyzStorage(document, {getStorage: () => window.localStorage, getSession: () => window.sessionStorage,
    getIndexedDB: () => window.indexedDB});
  watchServerUpdate({
    view: window,
    game: "babyz",
    onUpdate: () => showFloatingUpdateNotice(document, "A new update is available. Reload the page when you are ready."),
  });
}
