// Classic Windows 2000 presentation for the Babyz house page, sharing the look of Petz Reframed and Oddballz
// Reframed: the menu bar and dropdown menus, the right-end Back up now and Full screen toolbar icons, classic
// draggable Windows dialogs (browser-classic-dialog-layout.js) and the floating status notice over the room
// (browser-game-page.js).
import {classicFlowDialog} from "../shared/browser-classic-dialog-layout.js";
import {installClassicDialogStyle} from "../shared/browser-classic-dialog-style.js";
import {createBrowserGameStatus} from "../shared/browser-game-page.js";
import {bindClassicMenubar, GUIDE_URL, hideMenu, openExternal, syncHelpMenu, syncOptionsMenu} from "./classic-menubar.mjs";
import {bindBabyzHelpDialogs} from "./help-dialogs.mjs";
import {mountBabyzOptionsParity} from "./options-panels.mjs";
import {babyzHouseArea, bindBabyzWelcome} from "./welcome-page.mjs";

const ROUTINE_KEPT = / is kept in this browser, in the |^All Babyz are visiting Grandma's House\.$/;
const ALERT_TEXT = /cannot|could not|not available|another tab|failed|choose a|choose an|check the|already keeps|changed|unsaved|unreadable|blocked|full|make room|must stay|no babyz/i;
const ALERT_DURATION_MS = 8000;

const CLASSIC_DIALOGS = [
  {id: "house-options", heading: "#house-options-title", width: 560, primary: "#house-options-form button[type=submit]"},
  {id: "house-adopt", heading: "#house-adopt-title", width: 340, primary: "#house-adopt button[type=submit]"},
  {id: "babyz-certificate", title: "Adoption Certificate", width: 648, primary: "#adoption-confirm"},
  {id: "house-babies", heading: "#house-babies-title", width: 380, primary: "#babyz-stock-form button[type=submit]"},
  {id: "house-playmates-dialog", heading: "#house-playmates-title", width: 360, primary: "#babyz-playmates button[type=submit]"},
  {id: "house-grandma-dialog", heading: "#house-grandma-title", width: 360},
  {id: "house-code-dialog", heading: "#house-code-title", width: 380, primary: "#babyz-code-form button[type=submit]"},
  {id: "house-speech", heading: "#house-speech-title", width: 420, nonModal: true},
  {id: "house-help", heading: "#house-help-title", width: 480, resizable: true, primary: "#house-help form[method=dialog] button"},
  {id: "house-cleanup", heading: "#house-cleanup-title", width: 360, primary: "#house-cleanup form[method=dialog] button:first-child"},
  {id: "house-toy-case", heading: "#house-toy-case-title", width: 420, primary: "#house-toy-case form[method=dialog] button"},
  {id: "house-web", heading: "#house-web-title", width: 340, primary: "#house-web form[method=dialog] button"},
];

function openDialog(dialog, {nonModal = false, onOpen} = {}) {
  if (!dialog) return;
  if (!dialog.open) {
    if (nonModal) dialog.show?.();
    else dialog.showModal?.();
  }
  onOpen?.();
}

function bindDialogOpeners(doc, view) {
  const babiesDialog = doc.getElementById("house-babies");
  doc.getElementById("house-manage-babies-open")?.addEventListener("click", () => {
    openDialog(babiesDialog, {onOpen: () => babiesDialog?.dispatchEvent(new Event("babyz-dialog-open"))});
  });

  const playmatesDialog = doc.getElementById("house-playmates-dialog");
  const playmatesOpen = doc.getElementById("house-playmates-open");
  const playmatesList = doc.getElementById("babyz-playmates-list");
  if (playmatesOpen && playmatesDialog) {
    const syncPlaymates = () => {
      const hasChoices = Boolean(playmatesList?.querySelector("input[type=checkbox]"));
      playmatesOpen.disabled = !hasChoices;
      playmatesOpen.title = hasChoices ? "" : "Adopt or import another baby to play together.";
    };
    syncPlaymates();
    if (playmatesList && typeof view?.MutationObserver === "function") {
      new view.MutationObserver(syncPlaymates).observe(playmatesList, {childList: true, subtree: true});
    }
    playmatesOpen.addEventListener("click", () => {
      if (!playmatesOpen.disabled) openDialog(playmatesDialog);
    });
  }

  const grandmaDialog = doc.getElementById("house-grandma-dialog");
  doc.getElementById("house-grandma-open")?.addEventListener("click", () => openDialog(grandmaDialog));

  const codeDialog = doc.getElementById("house-code-dialog");
  const codeOpen = doc.getElementById("house-code-open");
  if (codeOpen) {
    if (!codeDialog) codeOpen.hidden = true;
    else codeOpen.addEventListener("click", () => openDialog(codeDialog));
  }

  const importOpen = doc.getElementById("house-import-baby-open");
  const importSource = doc.getElementById("babyz-stock-import");
  if (importOpen && importSource) {
    const syncImport = () => { importOpen.disabled = importSource.disabled; };
    syncImport();
    if (typeof view?.MutationObserver === "function") {
      new view.MutationObserver(syncImport).observe(importSource, {attributes: true, attributeFilter: ["disabled"]});
    }
    importOpen.addEventListener("click", () => {
      if (!importOpen.disabled) importSource.click();
    });
  }

  const adoptOpen = doc.getElementById("house-adopt-open");
  const adoptBar = doc.getElementById("house-adopt-button");
  if (adoptOpen && adoptBar) {
    const syncAdopt = () => { adoptOpen.disabled = adoptBar.disabled; };
    syncAdopt();
    if (typeof view?.MutationObserver === "function") {
      new view.MutationObserver(syncAdopt).observe(adoptBar, {attributes: true, attributeFilter: ["disabled"]});
    }
  }

  const speechDialog = doc.getElementById("house-speech");
  doc.getElementById("house-speech-open")?.addEventListener("click", () => {
    if (!speechDialog) return;
    openDialog(speechDialog, {
      nonModal: true,
      onOpen: () => speechDialog.dispatchEvent(new Event("toggle")),
    });
  });
  if (speechDialog) {
    doc.addEventListener("keydown", event => {
      if (event.key !== "Escape" || !speechDialog.open) return;
      if (doc.querySelector?.("dialog:modal")) return;
      event.preventDefault();
      speechDialog.close?.();
    });
  }

  const voiceCommandsOpen = doc.getElementById("house-voice-commands-open");
  const optionsVoiceOpen = doc.getElementById("babyz-options-voice-commands");
  const voiceOptionsSource = doc.getElementById("babyz-voice-options");
  const voiceLine = doc.getElementById("babyz-voice");
  if ((voiceCommandsOpen || optionsVoiceOpen) && voiceOptionsSource && voiceLine) {
    const syncVoice = () => {
      if (voiceCommandsOpen) voiceCommandsOpen.hidden = voiceLine.hidden;
      if (optionsVoiceOpen) optionsVoiceOpen.hidden = voiceLine.hidden;
    };
    syncVoice();
    if (typeof view?.MutationObserver === "function") {
      new view.MutationObserver(syncVoice).observe(voiceLine, {attributes: true, attributeFilter: ["hidden"]});
    }
    voiceCommandsOpen?.addEventListener("click", () => voiceOptionsSource.click());
    optionsVoiceOpen?.addEventListener("click", () => voiceOptionsSource.click());
  }

  doc.getElementById("house-help-guide")?.addEventListener("click", () => openExternal(view, GUIDE_URL));

  const toyCaseDialog = doc.getElementById("house-toy-case");
  doc.getElementById("house-toy-case-open")?.addEventListener("click", () => {
    openDialog(toyCaseDialog, {onOpen: () => toyCaseDialog?.dispatchEvent(new Event("babyz-dialog-open"))});
  });

  // Cancel / Close push buttons on forms that do not use method="dialog".
  for (const button of doc.querySelectorAll("button[data-close-dialog]")) {
    button.addEventListener("click", () => button.closest("dialog")?.close());
  }
}

function dressHouseDialogs(doc, view) {
  if (typeof view?.CSSStyleSheet !== "function" || !Array.isArray(doc.adoptedStyleSheets)) return;
  installClassicDialogStyle(doc);

  const helpToggle = doc.getElementById("house-options-help-toggle");
  const helpNote = doc.getElementById("house-options-help-note");
  if (helpToggle && helpNote) {
    helpToggle.addEventListener("click", () => {
      helpNote.hidden = !helpNote.hidden;
      helpToggle.setAttribute("aria-expanded", String(!helpNote.hidden));
    });
  }

  const chestHolder = doc.getElementById("house-options-chest");
  const styleChestSelect = () => {
    for (const select of chestHolder?.querySelectorAll("select") ?? []) select.classList.add("nd-combo");
  };
  styleChestSelect();
  if (chestHolder && typeof view.MutationObserver === "function") {
    new view.MutationObserver(styleChestSelect).observe(chestHolder, {childList: true, subtree: true});
  }

  for (const spec of CLASSIC_DIALOGS) {
    const dialog = doc.getElementById(spec.id);
    if (!dialog) continue;
    const heading = spec.heading ? dialog.querySelector(spec.heading) : null;
    const buttons = Array.from(dialog.querySelectorAll("button"));
    const combos = Array.from(dialog.querySelectorAll("select"));
    const edits = Array.from(dialog.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea"));
    classicFlowDialog(dialog, {
      heading,
      title: spec.title ?? "",
      closeLabel: "Close window",
      buttons,
      combos,
      edits,
      width: spec.width,
      area: () => babyzHouseArea(doc),
      resizable: spec.resizable === true,
    });
    if (spec.primary) dialog.querySelector(spec.primary)?.classList.add("nd-default");
  }

  // Keep dynamically added call buttons inside Speak to Baby styled as classic push buttons.
  const calls = doc.getElementById("babyz-say-calls");
  if (calls && typeof view.MutationObserver === "function") {
    const styleCalls = () => {
      for (const button of calls.querySelectorAll("button")) button.classList.add("nd-push");
    };
    styleCalls();
    new view.MutationObserver(styleCalls).observe(calls, {childList: true});
  }
}

function bindHouseNotices(doc, view) {
  const house = doc.getElementById("babyz-house");
  if (!house) return null;
  const toast = doc.createElement("p");
  toast.id = "house-status-toast";
  toast.hidden = true;
  const notices = createBrowserGameStatus({status: toast, viewport: house});
  notices.hide();

  let explicitSaveName = null;
  let alertTimer = null;
  let activeSource = null;
  doc.getElementById("babyz-stock-form")?.addEventListener("submit", () => {
    explicitSaveName = doc.getElementById("babyz-stock-name")?.value?.trim() || null;
  }, true);

  function clearAlertTimer() {
    if (alertTimer !== null) {
      view?.clearTimeout?.(alertTimer);
      alertTimer = null;
    }
  }

  function dismissNotice() {
    clearAlertTimer();
    activeSource = null;
    notices.hide();
  }

  function announce(raw, {allowRoutine = false, source = "other"} = {}) {
    const text = (raw ?? "").trim();
    if (!text) {
      if (source === activeSource) dismissNotice();
      return;
    }
    if (!allowRoutine && ROUTINE_KEPT.test(text)) {
      if (explicitSaveName) {
        const saved = explicitSaveName;
        explicitSaveName = null;
        clearAlertTimer();
        activeSource = source;
        notices.show(`Saved changes for ${saved}.`, "status", {duration: 5000});
      } else if (source === activeSource) {
        dismissNotice();
      }
      return;
    }
    explicitSaveName = null;
    clearAlertTimer();
    const isAlert = ALERT_TEXT.test(text);
    activeSource = source;
    notices.show(text, isAlert ? "alert" : "status", {duration: isAlert ? 0 : 6000});
    if (isAlert && typeof view?.setTimeout === "function") {
      alertTimer = view.setTimeout(() => {
        alertTimer = null;
        activeSource = null;
        notices.hide();
      }, ALERT_DURATION_MS);
    }
  }

  const storageStatus = doc.getElementById("babyz-storage-status");
  const cleanupStatus = doc.getElementById("house-cleanup-status");
  if (storageStatus) announce(storageStatus.textContent, {source: "storage"});

  if (typeof view?.MutationObserver === "function") {
    const watch = (node, allowRoutine = false, source = "other") => {
      if (!node) return;
      new view.MutationObserver(() => announce(node.textContent, {allowRoutine, source}))
        .observe(node, {childList: true, characterData: true, subtree: true});
    };
    watch(storageStatus, false, "storage");
    watch(cleanupStatus, true, "cleanup");
    for (const node of doc.querySelectorAll('[id^="picture-status"]')) watch(node, true, "picture");
  }
  doc.addEventListener("babyz-picture-error", ({detail}) => announce(detail, {allowRoutine: true, source: "picture"}));
  doc.addEventListener("babyz-room-enter", dismissNotice);
  doc.addEventListener("babyz-house-visit", dismissNotice);
  doc.addEventListener("keydown", event => {
    if (event.key === "Escape" && !toast.hidden) dismissNotice();
  });
  return notices;
}

export function bindBabyzClassicUi(doc, {
  view = doc?.defaultView ?? globalThis,
  welcome: welcomeOptions = null,
  options: optionsOverrides = null,
} = {}) {
  const menubar = bindClassicMenubar(doc, {view});
  if (!menubar) return null;
  bindDialogOpeners(doc, view);
  dressHouseDialogs(doc, view);
  const notices = bindHouseNotices(doc, view);

  let storage = null;
  let session = null;
  try {
    storage = view?.localStorage ?? null;
    void storage?.length;
  } catch {
    storage = null;
  }
  try {
    session = view?.sessionStorage ?? null;
  } catch {
    session = null;
  }

  const helpDialogs = bindBabyzHelpDialogs(doc, {
    view,
    ...(optionsOverrides?.load ? {load: optionsOverrides.load} : {}),
    ...(optionsOverrides?.fetch ? {fetch: optionsOverrides.fetch} : {}),
    openExternal: url => openExternal(view, url),
  });

  const protocol = doc.location?.protocol ?? "";
  const canLoadShared = Boolean(
    optionsOverrides?.load || view?.__REFRAMED_DESKTOP__ === true || protocol === "http:" || protocol === "https:",
  );
  const optionsReady = canLoadShared
    ? mountBabyzOptionsParity(doc, {
        view,
        storage,
        session,
        closeMenus: () => {
          for (const entry of menubar.entries) hideMenu(entry.menu);
        },
        syncMenubar: () => {
          syncOptionsMenu(doc, doc.getElementById("house-settings"));
          syncHelpMenu(doc, doc.getElementById("house-help-menu"));
        },
        notice: notices ? (text, role) => notices.show(text, role) : null,
        ...optionsOverrides,
      }).catch(() => null)
    : Promise.resolve(null);

  const welcome = bindBabyzWelcome(doc, {view, storage, ...welcomeOptions});
  if (welcome) {
    const startHost = doc.getElementById("babyz-start-host");
    if (startHost && doc.documentElement?.dataset?.babyzHouseReady !== "true") {
      doc.addEventListener("babyz-house-ready", () => { void welcome.open(); }, {once: true});
    } else {
      void welcome.open();
    }
  }
  return {entries: menubar.entries, notices, welcome, helpDialogs, optionsReady};
}

if (typeof document !== "undefined" && document.getElementById("babyz-house")) bindBabyzClassicUi(document);
