export function restoreNurseryWindows(doc, getStorage) {
  for (const control of doc.querySelectorAll("[data-nursery-window]")) {
    // Chromium can omit the compatibility click on a window after a baby drag.
    // Activate through the native checkbox once for a single stationary touch.
    let contact = null;
    doc.addEventListener("touchstart", event => {
      contact = event.target === control && !control.disabled && event.touches.length === 1 ? event.touches[0] : null;
    }, {passive: true});
    function isTapPoint(point) {
      return contact && point.identifier === contact.identifier &&
        Math.hypot(point.clientX - contact.clientX, point.clientY - contact.clientY) <= 8;
    }
    control.addEventListener("touchmove", event => {
      if (event.touches.length !== 1 || !isTapPoint(event.touches[0])) contact = null;
    }, {passive: true});
    control.addEventListener("touchcancel", () => { contact = null; });
    control.addEventListener("touchend", event => {
      const point = event.changedTouches[0];
      const activate = !control.disabled && event.cancelable && !event.defaultPrevented &&
        !event.touches.length && isTapPoint(point) && doc.elementFromPoint(point.clientX, point.clientY) === control;
      contact = null;
      if (activate) {
        event.preventDefault();
        control.click();
      }
    }, {passive: false});
    const imported = control.dataset.importedWindow;
    const room = control.closest?.(".scene")?.dataset.room ?? "Nursery";
    const audio = control.dataset.windowAudio;
    const sounds = audio && JSON.parse(doc.getElementById(audio).textContent);
    const key = "babyz:" + room + ":window:" + control.dataset.nurseryWindow +
      (imported === undefined ? "" : ":import:" + imported);
    control.checked = imported === "1";
    try {
      const choice = getStorage().getItem(key);
      if (choice === "1" || choice === "0") control.checked = choice === "1";
    } catch {
      // Local HTML can run in a browser that disables storage for file origins.
    }
    control.addEventListener("change", () => {
      if (sounds) playFoley(sounds, control.checked ? "open" : "close");
      try {
        getStorage().setItem(key, control.checked ? "1" : "0");
      } catch {
        // The open/close interaction and foley still work for this visit.
      }
    });
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("contextmenu", event => event.preventDefault(), {capture: true});
}
if (typeof document !== "undefined") restoreNurseryWindows(document, () => window.localStorage);
