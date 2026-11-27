export function restoreNurseryWindows(doc, getStorage) {
  for (const control of doc.querySelectorAll("[data-nursery-window]")) {
    const imported = control.dataset.importedWindow;
    const key = "babyz:Nursery:window:" + control.dataset.nurseryWindow +
      (imported === undefined ? "" : ":import:" + imported);
    control.checked = imported === "1";
    try {
      const choice = getStorage().getItem(key);
      if (choice === "1" || choice === "0") control.checked = choice === "1";
    } catch {
      // Local HTML can run in a browser that disables storage for file origins.
    }
    control.addEventListener("change", () => {
      try {
        getStorage().setItem(key, control.checked ? "1" : "0");
      } catch {
        // The open/close interaction and foley still work for this visit.
      }
    });
  }
}

if (typeof document !== "undefined") restoreNurseryWindows(document, () => window.localStorage);
