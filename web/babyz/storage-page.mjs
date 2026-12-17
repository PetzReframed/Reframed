// The storage controls of a prepared Babyz page (babyz/storage.md): the baby the page was prepared with, kept in this
// browser as last saved with the room it is in, and the Back Up and Restore buttons of the page's text.
// - On load the page takes its baby from this browser when it keeps one for the page (storage.mjs), or keeps the one it
//   was prepared with, and records that the baby is in this page's room.
// - A babyz-care-fields event, detail {energy, fullness, fatness, lastMealTime} (each optional), keeps the baby with
//   those care fields (care-fields.mjs): the feeding loop's way to save what a meal changes, and sleep's to save the
//   energy.
// - A babyz-room-enter event, detail {room}, keeps the baby in that room: the house page's way to carry it along.
// - A babyz-diaper event, detail {status}, keeps whether the baby's diaper is dirty under babyz:diaper:<id>, which the
//   next load puts on #held-audio.
// - A babyz-clothes event, detail the state of the baby's wardrobe (clothing.mjs), keeps what the baby wears under
//   babyz:clothes:<id>, which the next load puts on #baby-live for live-models.mjs. It runs after this module.
// - Download .baby saves the current copy of the page's baby, including care changes made during this visit.
// - Back Up downloads the ZIP of backup.mjs, which is loaded at the first press. Restore checks a chosen ZIP, replaces
//   what this browser keeps of Babyz and loads the page again; the page that starts next says what was restored.
// - A page the game's server serves (http or https) with IndexedDB keeps photos (photos.mjs): Back Up and Restore carry
//   them, and the Picture Gallery button opens them. On the house page the bar's camera takes them (camera.mjs) and
//   the Baby Book shows them (book.mjs), and Local Files takes photos and books in and gives them out
//   (local-files.mjs). A page opened from disk has none of these.
import {bindBabyzBook} from "./book.mjs";
import {bindBabyzCamera} from "./camera.mjs";
import {editCareFields, readCareFields} from "./care-fields.mjs";
import {bindBabyzLocalFiles} from "./local-files.mjs";
import {babyzPhotoStore, bindBabyzPhotoLibrary} from "./photos.mjs";
import {readBabySaveParts} from "./save-copy.mjs";
import {babyzClothesKey, babyzDiaperKey, decodeBabySave, keepBaby, readKeptBaby} from "./storage.mjs";

// What a restore did, kept for this tab alone across its reload.
const NOTICE = "babyz:restore-notice";
const UNAVAILABLE = "This browser keeps nothing for this page: its storage is not available.";
const UNUSABLE = "The baby this browser keeps for this page cannot be read, so the page shows the baby it was " +
  "prepared with and keeps nothing of it. Restore a backup to replace it.";

function downloadFile(doc, file) {
  const view = doc.defaultView;
  const url = view.URL.createObjectURL(file);
  const anchor = doc.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  anchor.click();
  view.setTimeout(() => view.URL.revokeObjectURL(url), 60000);
}

function restored({babies, settings, photos}) {
  const parts = [];
  if (babies) parts.push(babies === 1 ? "1 baby" : babies + " babies");
  if (settings) parts.push("the rooms");
  if (photos) parts.push(photos === 1 ? "1 photo" : photos + " photos");
  if (!parts.length) return "Restored nothing new: this browser already keeps the backup's photos.";
  return "Restored " + (parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0]) + ".";
}

function sameBaby(kept, own) {
  const a = readBabySaveParts(kept), b = readBabySaveParts(own);
  return a.name === b.name && a.loadType === b.loadType;
}

// getIndexedDB answers the browser's IndexedDB; loadShared(name), a module of the game's server's /shared/ (photos.mjs).
export function bindBabyzStorage(doc, {getStorage, getSession, getIndexedDB = () => null, loadShared,
  loadBackup = () => import("./backup.mjs"), reload = () => doc.location.reload(), download = file => downloadFile(doc, file),
  now = () => Math.floor(Date.now() / 1000)}) {
  const section = doc.getElementById("babyz-storage");
  if (!section) return;
  let room = section.dataset.room;
  const status = doc.getElementById("babyz-storage-status");
  const backUp = doc.getElementById("babyz-back-up"), restore = doc.getElementById("babyz-restore");
  const downloadBaby = doc.getElementById("babyz-download-baby");
  const chooser = doc.getElementById("babyz-restore-file");
  const block = doc.getElementById("babyz-saved-baby");
  let storage = null;
  try {
    storage = getStorage();
    void storage.length;
  } catch {
    // Local HTML can run in a browser that disables storage for file origins.
    storage = null;
  }
  let indexedDB = null;
  try {
    indexedDB = getIndexedDB();
  } catch {
    // A browser that refuses IndexedDB keeps no photo.
  }
  // The photos need the codec's files from the game's server (photos.mjs), so a page opened from disk keeps none.
  const photos = storage && indexedDB && /^https?:$/.test(doc.location?.protocol ?? "") ?
    babyzPhotoStore({indexedDB, load: loadShared}) : null;
  let notice = "";
  try {
    const session = getSession();
    notice = session.getItem(NOTICE) ?? "";
    session.removeItem(NOTICE);
  } catch {
    // Without session storage the reload after a restore says nothing.
  }
  let baby = null, kept = false, said = storage ? "" : UNAVAILABLE;
  let hasCare = false;
  function saveBaby(changes, savedTime = now()) {
    const save = hasCare || changes ? editCareFields(baby.save, {...changes, savedTime}) : baby.save;
    // Keep a downloadable copy even if the browser has run out of storage.
    baby.save = save;
    if (kept) keepBaby(storage, baby.id, {room, save});
  }
  const keptLine = () => readBabySaveParts(baby.save).name + " is kept in this browser, in the " + room + ".";
  if (block) {
    const supplied = JSON.parse(block.textContent);
    baby = {id: supplied.id, save: decodeBabySave(supplied.save)};
    if (storage) {
      let found;
      try {
        found = readKeptBaby(storage, baby.id);
        if (found && !sameBaby(found.save, baby.save)) found = undefined;
      } catch {
        found = undefined;
      }
      if (found === undefined) said = UNUSABLE;
      else {
        kept = true;
        if (found) baby.save = found.save;
        let fields;
        try {
          fields = readCareFields(baby.save);
          hasCare = true;
        } catch {
          // A framed save with a shorter body can still be kept and backed up.
        }
        try {
          const savedTime = now();
          // LoadBabyBiorhythms restores energy after more than 180 minutes since SavePetzInfo.
          const rested = fields && savedTime - fields.savedTime > 180 * 60;
          if (!found || found.room !== room || rested) saveBaby(rested ? {energy: 100} : null, savedTime);
          said = keptLine();
        } catch (error) {
          said = "This browser could not keep the baby: " + error.message;
        }
      }
    }
  }
  // The Kitchen shows fullness and the Nursery shows energy. In a standalone room without either line, carry
  // its values on the storage panel for the same updates in entry-playback.mjs.
  const care = doc.getElementById("baby-care"), rest = doc.getElementById("baby-energy");
  if (baby) {
    try {
      const fields = readCareFields(baby.save);
      if (care) {
        Object.assign(care.dataset, {fullness: String(fields.fullness), fatness: String(fields.fatness),
          lastMealTime: String(fields.lastMealTime)});
        care.textContent = "Fullness: " + fields.fullness;
      } else section.dataset.fullness = String(fields.fullness);
      Object.assign(rest?.dataset ?? section.dataset, {energy: String(fields.energy), brain3: String(fields.brains[3])});
      if (rest) rest.textContent = "Energy: " + fields.energy;
    } catch {
      // A kept save whose fields cannot be read leaves the lines as the page was prepared.
    }
  }
  // The baby's diaper (entry-playback.mjs, babyz/autonomous-play.md#poop-on-the-pages): the page's movement sounds and
  // its poop read the status from #held-audio, which starts from what this browser keeps for the baby, and a
  // babyz-diaper event, detail {status}, keeps the new status.
  const audio = doc.getElementById("held-audio");
  if (audio && kept && baby) {
    try {
      const dirty = storage.getItem(babyzDiaperKey(baby.id));
      if (dirty !== null) audio.dataset.diaperStatus = dirty === "1" ? "1" : "0";
    } catch {
      // A browser that refuses the read leaves the status the page was prepared with.
    }
  }
  doc.addEventListener("babyz-diaper", event => {
    if (!kept || !baby) return;
    try {
      storage.setItem(babyzDiaperKey(baby.id), event.detail?.status === 1 ? "1" : "0");
    } catch {
      // A refused write keeps the status for this visit alone.
    }
  });
  // What the baby wears (babyz/clothing.md#in-the-browser) is kept in the same way.
  const live = doc.getElementById("baby-live");
  if (live && kept && baby) {
    try {
      const clothes = JSON.parse(storage.getItem(babyzClothesKey(baby.id)));
      if (clothes) live.dataset.clothes = JSON.stringify(clothes);
    } catch {
      // Without a readable state the baby wears what the page was prepared with.
    }
  }
  doc.addEventListener("babyz-clothes", event => {
    if (!kept || !baby) return;
    try {
      storage.setItem(babyzClothesKey(baby.id), JSON.stringify(event.detail));
    } catch {
      // A refused write keeps the clothes for this visit alone.
    }
  });
  const show = text => { status.textContent = text; };
  const busy = value => {
    backUp.disabled = restore.disabled = value || !storage;
    if (downloadBaby) downloadBaby.disabled = value || !baby;
  };
  show([notice, said].filter(Boolean).join(" "));
  busy(false);
  downloadBaby?.addEventListener("click", () => {
    try {
      const {name} = readBabySaveParts(baby.save);
      // A saved name can include path separators and up to 255 Windows-1252 bytes.
      const filename = "Babyz-" + name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 80) + ".baby";
      download(new File([baby.save], filename, {type: "application/octet-stream"}));
      show("Started downloading " + filename + ".");
    } catch (error) {
      show(error.message);
    }
  });
  if (photos) {
    bindBabyzPhotoLibrary(doc, {storage, indexedDB, say: show, load: loadShared});
    // The Baby Book of the page's baby is kept under the baby's name.
    const babyName = () => {
      try {
        return baby ? readBabySaveParts(baby.save).name : null;
      } catch {
        return null;
      }
    };
    const book = bindBabyzBook(doc, {storage, indexedDB, say: show, load: loadShared, download, babyName});
    bindBabyzCamera(doc, {storage, indexedDB, say: show, load: loadShared, book});
    bindBabyzLocalFiles(doc, {storage, indexedDB, say: show, load: loadShared, download, books: book !== null});
  }
  doc.addEventListener("babyz-care-fields", event => {
    if (!baby) return;
    try {
      saveBaby(event.detail ?? {});
      if (kept) show(keptLine());
    } catch (error) {
      show(error.message);
    }
  });
  // On the house page the baby goes with the player (house-travel.mjs) and is kept in the room it arrives in.
  doc.addEventListener("babyz-room-enter", event => {
    room = event.detail.room;
    if (!kept) return;
    try {
      saveBaby();
      show(keptLine());
    } catch (error) {
      show("This browser could not keep the baby: " + error.message);
    }
  });
  backUp.addEventListener("click", async () => {
    busy(true);
    show("Preparing the backup…");
    try {
      const {exportBabyzBackup} = await loadBackup();
      const result = await exportBabyzBackup({storage, photos});
      download(result.file);
      const left = result.leftOut === 1 ? " 1 kept baby cannot be read and was left out." :
        result.leftOut ? ` ${result.leftOut} kept babies cannot be read and were left out.` : "";
      show("The download has started. Keep the file outside this browser." + left);
    } catch (error) {
      show(error.message);
    } finally {
      busy(false);
    }
  });
  restore.addEventListener("click", () => chooser.click());
  chooser.addEventListener("change", async () => {
    const file = chooser.files[0];
    chooser.value = "";
    if (!file) return;
    busy(true);
    show("Checking the backup…");
    try {
      const {restoreBabyzBackup} = await loadBackup();
      const result = await restoreBabyzBackup({file, storage, photos});
      try {
        getSession().setItem(NOTICE, restored(result));
      } catch {
        // The restored page still shows what it keeps.
      }
      reload();
    } catch (error) {
      show(error.message);
      busy(false);
    }
  });
}

if (typeof document !== "undefined") {
  bindBabyzStorage(document, {getStorage: () => window.localStorage, getSession: () => window.sessionStorage,
    getIndexedDB: () => window.indexedDB});
}
