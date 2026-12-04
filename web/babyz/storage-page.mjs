// The storage controls of a prepared Babyz page (babyz/storage.md): the baby the page was prepared with, kept in this
// browser as last saved with the room it is in, and the Back Up and Restore buttons of the page's text.
// - On load the page takes its baby from this browser when it keeps one for the page (storage.mjs), or keeps the one it
//   was prepared with, and records that the baby is in this page's room.
// - A babyz-care-fields event, detail {energy, fullness, fatness, lastMealTime} (each optional), keeps the baby with
//   those care fields (care-fields.mjs): the feeding loop's way to save what a meal changes, and sleep's to save the
//   energy.
// - A babyz-room-enter event, detail {room}, keeps the baby in that room: the house page's way to carry it along.
// - Back Up downloads the ZIP of backup.mjs, which is loaded at the first press. Restore checks a chosen ZIP, replaces
//   what this browser keeps of Babyz and loads the page again; the page that starts next says what was restored.
import {editCareFields, readCareFields} from "./care-fields.mjs";
import {readBabySaveParts} from "./save-copy.mjs";
import {decodeBabySave, keepBaby, readKeptBaby} from "./storage.mjs";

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

function restored({babies, settings}) {
  const parts = [];
  if (babies) parts.push(babies === 1 ? "1 baby" : babies + " babies");
  if (settings) parts.push("the rooms");
  return "Restored " + parts.join(" and ") + ".";
}

function sameBaby(kept, own) {
  const a = readBabySaveParts(kept), b = readBabySaveParts(own);
  return a.name === b.name && a.loadType === b.loadType;
}

export function bindBabyzStorage(doc, {getStorage, getSession, loadBackup = () => import("./backup.mjs"),
  reload = () => doc.location.reload(), download = file => downloadFile(doc, file), now = () => Math.floor(Date.now() / 1000)}) {
  const section = doc.getElementById("babyz-storage");
  if (!section) return;
  let room = section.dataset.room;
  const status = doc.getElementById("babyz-storage-status");
  const backUp = doc.getElementById("babyz-back-up"), restore = doc.getElementById("babyz-restore");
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
    if (kept) keepBaby(storage, baby.id, {room, save});
    baby.save = save;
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
  // The Kitchen's care line (meals.mjs) and the Nursery's energy line (entry-playback.mjs) start from the baby this
  // browser keeps rather than the save the page was prepared with, so that the next meal or sleep adds to what the last
  // one left.
  const care = doc.getElementById("baby-care"), rest = doc.getElementById("baby-energy");
  if ((care || rest) && kept && baby) {
    try {
      const fields = readCareFields(baby.save);
      if (care) {
        Object.assign(care.dataset, {fullness: String(fields.fullness), fatness: String(fields.fatness),
          lastMealTime: String(fields.lastMealTime)});
        care.textContent = "Fullness: " + fields.fullness;
      }
      if (rest) {
        Object.assign(rest.dataset, {energy: String(fields.energy), brain3: String(fields.brains[3])});
        rest.textContent = "Energy: " + fields.energy;
      }
    } catch {
      // A kept save whose fields cannot be read leaves the lines as the page was prepared.
    }
  }
  const show = text => { status.textContent = text; };
  const busy = value => { backUp.disabled = restore.disabled = value || !storage; };
  show([notice, said].filter(Boolean).join(" "));
  busy(false);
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
      const result = await exportBabyzBackup({storage});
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
      const result = await restoreBabyzBackup({file, storage});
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
  bindBabyzStorage(document, {getStorage: () => window.localStorage, getSession: () => window.sessionStorage});
}
