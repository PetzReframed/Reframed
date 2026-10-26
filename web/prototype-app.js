import { drawModel, prepareTraceModel } from "./renderer.js";
import { readPetAppearance } from "./pet-save.js";
import { individualRenderer, loadIndividualModel, loadIndividualFrames } from "./individual-model.js";
import { ORIGINAL_SAVE_KEY, originalPetFromInspection, validateOriginalPet } from "./original-pet.js";
import { traceAction } from "./script-trace.js";
import { SoundPreview, resumeSoundContext, resolveSound } from "./audio.js";
import { createTransitionModel } from "./transitions.js";
import { SimulationClock } from "./simulation-clock.js";
import { prototypeControlAllowed } from "./prototype-ui-availability.js";

const $ = (id) => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing UI element: ${id}`);
  return element;
};
const canvas = $("world");
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("A browser with Canvas 2D support is required.");
const originalMode = location.pathname === "/original";
const gameWindowMode = new URLSearchParams(location.search).get("view") !== "workbench";
const PROTOTYPE_SAVE_KEY = "petz-online.prototype.v1";
const SAVE_KEY = originalMode ? ORIGINAL_SAVE_KEY : PROTOTYPE_SAVE_KEY;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const controls = ["pet", "feed", "play", "call", "adopt", "breed", "scene", "preview-animation",
  "original-action", "original-action-run", "original-action-audio", "original-transitions", "carry"];
// Verified variant-0 traces: README "Global yaw drift" (CAT 1244) and
// original sound playback (DOG 133, BD_SNIFF01); not the synthetic toy-goal fixtures.
const motionPresets = [
  { key: "cat-turn", species: "cat", action: 1244, label: "Small turn" },
  { key: "dog-sniff", species: "dog", action: 133, label: "Sniff" },
];
const carryMoves = { ArrowLeft: [-65, 0], ArrowRight: [65, 0], ArrowUp: [0, -45], ArrowDown: [0, 45] };
let catalog, model, background, state;
let originalRenderer = null;
let originalAction = null;
let originalAudio = null;
let audioContext = null;
let actionGeneration = 0;
let actionRequest = null;
let hasSavedCopy = false;
let rendering = false;
let busy = true;
let replacementConfirmation = null;
let activeModal = null;
let fileLibrarySession = null;
let libraryRecoveryOnly = false;
const SETTINGS_KEY = "petz-online.ui-settings.v1";
let preferences = { version: 1, uiScale: 100, wideLayout: false, debug: false };
let preferencesError = "";
let gamePanelSession = null;
let fullscreenPending = false;
let toy = null;
let carrying = false;
let carryingPointer = null;
let target = null;
let elapsed = 0;
const clock = new SimulationClock();
let timingBusy = false;
let saveTimer = 0;
let interaction = "";
let interactionUntil = 0;
let storageFailed = false;
let bounds = { x: 512, y: 560, width: 150, height: 230 };

function initializeGameWindow() {
  const link = $("game-view-link");
  link.href = `${location.pathname}${gameWindowMode ? "?view=workbench" : ""}`;
  link.textContent = gameWindowMode ? "Workbench" : "Game view";
  if (!gameWindowMode) return;
  document.body.classList.add("game-window");
  const room = document.querySelector(".playroom");
  const drawer = $("pet-drawer");
  room.append(drawer);
  drawer.hidden = true;
  room.append($("error"));
  const toolbox = $("game-toolbox-content");
  for (const selector of [".room-toolbar", ".interaction-bar", "#carry-controls", ".time-controls", "#original-motions"]) {
    toolbox.append(room.querySelector(selector));
  }
  const setDrawerOpen = open => {
    drawer.hidden = !open;
    $("game-pet-panel").setAttribute("aria-expanded", String(open));
    (open ? $("game-pet-close") : $("game-menu-file")).focus();
  };
  $("game-pet-panel").addEventListener("click", () => {
    if (!activeModal) setDrawerOpen(drawer.hidden);
  });
  $("game-pet-close").addEventListener("click", () => setDrawerOpen(false));
  drawer.addEventListener("keydown", event => {
    if (event.key === "Escape" && !activeModal) {
      event.preventDefault();
      event.stopPropagation();
      setDrawerOpen(false);
    }
  });
  $("game-toolbox-toggle").addEventListener("click", () => {
    if (!activeModal) $("game-toolbox").open = !$("game-toolbox").open;
  });
  $("game-toolbox").addEventListener("toggle", () => {
    $("game-toolbox-toggle").setAttribute("aria-expanded", String($("game-toolbox").open));
  });
  $("game-own-window").addEventListener("click", () => {
    const opened = window.open(location.href, "petz-reframed-playroom", "popup,width=1024,height=820,resizable=yes,scrollbars=yes");
    if (!opened) error("The browser blocked the game window. Allow popups for this local site, or use General Options > Enter fullscreen.");
    else opened.focus();
  });
  initializeGameMenus();
  $("game-toolbox-art-retry").addEventListener("click", () => { void loadToolboxArt(); });
  void loadToolboxArt();
}

async function loadToolboxArt() {
  const art = $("game-suitcase");
  const notice = $("game-toolbox-art-notice");
  const retry = $("game-toolbox-art-retry");
  if (retry.disabled) return;
  retry.disabled = true;
  retry.hidden = true;
  art.hidden = true;
  notice.hidden = false;
  $("game-toolbox-art-status").textContent = "Loading original suitcase artwork…";
  try {
    const manifest = await json("/api/ui/toolbox");
    const resource = manifest.resources?.find(item => item.name === "CASE");
    const parts = [
      { name: "SizeBA", id: "game-suitcase-base", width: 256, height: 222, left: 21, top: 12 },
      { name: "DoorA", id: "game-suitcase-door", width: 85, height: 98, left: 30, top: 124 },
    ];
    const frames = parts.map(part => {
      const frame = resource?.sequences?.find(item => item.name === part.name)?.frames?.[0];
      if (!frame || ["width", "height", "left", "top"].some(key => frame[key] !== part[key])) {
        throw new Error(`Unsupported original CASE/${part.name} frame geometry.`);
      }
      return frame;
    });
    const images = await Promise.all(parts.map(async (part, index) => {
      const image = new Image();
      image.id = part.id;
      image.alt = "";
      image.draggable = false;
      image.src = `/api/ui/toolbox/CASE/${part.name}/0`;
      try {
        await image.decode();
      } catch {
        throw new Error(`Could not load original CASE/${part.name}/0 PNG.`);
      }
      const frame = frames[index];
      if (image.naturalWidth !== frame.width || image.naturalHeight !== frame.height) {
        throw new Error(`Original CASE/${part.name}/0 PNG dimensions do not match its manifest.`);
      }
      // Sprite-local origins share one coordinate space; normalize to SizeBA's crop.
      image.style.left = `${(frame.left - frames[0].left) / frames[0].width * 100}%`;
      image.style.top = `${(frame.top - frames[0].top) / frames[0].height * 100}%`;
      image.style.width = `${frame.width / frames[0].width * 100}%`;
      image.style.height = `${frame.height / frames[0].height * 100}%`;
      return image;
    }));
    art.replaceChildren(...images);
    art.hidden = false;
    notice.hidden = true;
  } catch (cause) {
    $("game-toolbox-art-status").textContent =
      `Original suitcase artwork unavailable: ${cause.message} Playroom controls remain available.`;
    retry.hidden = false;
  } finally {
    retry.disabled = false;
  }
}

function initializeGameMenus() {
  const bar = $("game-menubar");
  const overlay = $("game-menu-overlay");
  const triggers = [...bar.querySelectorAll("button")].filter(prototypeControlAllowed);
  const importTrigger = $("game-import-from");
  const importMenu = $("game-import-items");
  const placements = {
    file: ["game-pet-panel", "game-own-window"],
    options: ["game-settings", "game-toolbox-toggle", "game-debug"],
    help: ["game-view-link"],
  };
  for (const [menu, ids] of Object.entries(placements)) {
    for (const id of ids) {
      const command = $(id);
      command.classList.remove("game-window-only");
      command.setAttribute("role", "menuitem");
      command.tabIndex = -1;
      $(`game-menu-${menu}-items`).append(command);
    }
    $("game-menu-options-items").prepend($("game-settings"));
    $("local-files").setAttribute("role", "menuitem");
    $("local-files").tabIndex = -1;
    $("local-files").textContent = "Local files (browser library)…";
    importMenu.append($("local-files"));
  }
  const toolboxCommand = $("game-toolbox-toggle");
  toolboxCommand.setAttribute("role", "menuitemcheckbox");
  const updateToolboxCommand = () => {
    toolboxCommand.setAttribute("aria-checked", String($("game-toolbox").open));
    toolboxCommand.removeAttribute("aria-expanded");
  };
  $("game-toolbox").addEventListener("toggle", updateToolboxCommand);
  updateToolboxCommand();
  $("game-web-info").addEventListener("click", () => { void openGamePanel("web-info"); });
  $("game-help-info").addEventListener("click", () => { void openGamePanel("help"); });
  let current = null;
  let finish = null;
  let closing = false;
  const items = () => [...(importMenu.hidden ? $(current.getAttribute("aria-controls")) : importMenu).children]
    .filter(item => prototypeControlAllowed(item) && item.matches("[role^='menuitem']") && !item.hidden && !item.matches(":disabled"));
  const selectTrigger = trigger => {
    for (const button of triggers) button.tabIndex = button === trigger ? 0 : -1;
  };
  const positionMenu = () => {
    if (!current) return;
    const panel = $(current.getAttribute("aria-controls"));
    const roomRect = overlay.getBoundingClientRect();
    const triggerRect = current.getBoundingClientRect();
    const menuBottom = bar.getBoundingClientRect().bottom;
    panel.style.top = `${menuBottom - roomRect.top}px`;
    panel.style.left = `${Math.max(0, Math.min(triggerRect.left - roomRect.left, roomRect.width - panel.offsetWidth))}px`;
    panel.style.maxHeight = `${Math.max(0, roomRect.bottom - menuBottom)}px`;
  };
  const showMenu = (trigger, last = false) => {
    if (!prototypeControlAllowed(trigger)) return;
    importMenu.hidden = true;
    importTrigger.setAttribute("aria-expanded", "false");
    current = trigger;
    selectTrigger(trigger);
    for (const button of triggers) {
      const selected = button === trigger;
      button.setAttribute("aria-expanded", String(selected));
      $(button.getAttribute("aria-controls")).hidden = !selected;
    }
    positionMenu();
    (last ? items().at(-1) : items()[0])?.focus();
  };
  const setImportOpen = open => {
    if (open && !prototypeControlAllowed(importTrigger)) return;
    importMenu.hidden = !open;
    importTrigger.setAttribute("aria-expanded", String(open));
    positionMenu();
    (open ? items()[0] : importTrigger)?.focus();
  };
  const closeMenu = (command = null) => {
    if (!finish || closing) return;
    closing = true;
    finish(command);
  };
  const openMenu = async (trigger, last = false) => {
    if (!prototypeControlAllowed(trigger)) return;
    if (closing) return;
    if (current) {
      showMenu(trigger, last);
      return;
    }
    if (activeModal || timingBusy || (busy && !libraryRecoveryOnly) || document.hidden) return;
    trigger.focus();
    selectTrigger(trigger);
    const closed = new Promise(resolve => { finish = resolve; });
    let command;
    try {
      command = await withPlayroomModal(overlay, overlay,
        () => {
          if (!current) showMenu(trigger, last);
          return overlay.contains(document.activeElement) ? document.activeElement : (items()[0] ?? trigger);
        }, () => closeMenu(), () => closed, undefined, [bar]);
    } finally {
      for (const button of triggers) {
        button.setAttribute("aria-expanded", "false");
        $(button.getAttribute("aria-controls")).hidden = true;
      }
      const returnTo = current;
      current = null;
      finish = null;
      closing = false;
      returnTo?.focus();
    }
    // Existing commands run only after the shared modal restores simulation/audio.
    if (command instanceof HTMLElement) command.click();
  };
  bar.addEventListener("click", event => {
    const trigger = event.target.closest("button");
    if (!trigger) return;
    if (current === trigger) closeMenu();
    else void openMenu(trigger);
  });
  bar.addEventListener("pointerover", event => {
    const trigger = event.target.closest("button");
    if (current && !closing && trigger && current !== trigger) showMenu(trigger);
  });
  overlay.addEventListener("click", event => {
    if (!current) return;
    const command = event.target.closest("[role^='menuitem']");
    event.preventDefault();
    event.stopImmediatePropagation();
    if (command === importTrigger) setImportOpen(importMenu.hidden);
    else if (command && !command.matches(":disabled")) closeMenu(command);
    else if (event.target === overlay) closeMenu();
  }, true);
  const onKey = event => {
    const inBar = bar.contains(event.target);
    const index = triggers.indexOf(current ?? event.target);
    if (current && event.key === "ArrowRight" && document.activeElement === importTrigger) {
      event.preventDefault();
      event.stopPropagation();
      setImportOpen(true);
    } else if (current && !importMenu.hidden && ["ArrowLeft", "Escape"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      setImportOpen(false);
    } else if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      const trigger = triggers[(index + (event.key === "ArrowRight" ? 1 : -1) + triggers.length) % triggers.length];
      if (current) showMenu(trigger);
      else { selectTrigger(trigger); trigger.focus(); }
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (inBar && !current && ["Home", "End"].includes(event.key)) {
        const trigger = event.key === "Home" ? triggers[0] : triggers.at(-1);
        selectTrigger(trigger);
        trigger.focus();
      } else if (!current) {
        void openMenu(event.target, event.key === "ArrowUp");
      } else {
        const commands = items();
        const at = commands.indexOf(document.activeElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? commands.length - 1
          : (at + (event.key === "ArrowUp" ? -1 : 1) + commands.length) % commands.length;
        commands[next]?.focus();
      }
    } else if (current && ["Escape", "Tab"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu();
    } else if (current && ["Enter", " "].includes(event.key) && !inBar) {
      event.preventDefault();
      event.stopPropagation();
      if (document.activeElement === importTrigger) setImportOpen(importMenu.hidden);
      else closeMenu(document.activeElement);
    } else if (current && event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const commands = items();
      const at = commands.indexOf(document.activeElement);
      const next = [...commands.slice(at + 1), ...commands.slice(0, at + 1)]
        .find(item => item.textContent.trim().toLowerCase().startsWith(event.key.toLowerCase()));
      if (next) next.focus();
      event.preventDefault();
      event.stopPropagation();
    }
  };
  bar.addEventListener("keydown", onKey);
  overlay.addEventListener("keydown", onKey);
  window.addEventListener("resize", positionMenu);
  document.addEventListener("fullscreenchange", positionMenu);
}

function error(message) {
  $("error").textContent = message;
  $("error").hidden = false;
}

function setBusy(value) {
  busy = value;
  if (value) release();
  updateTimeControls();
}

function finishReplacementConfirmation(accepted) {
  replacementConfirmation?.resolve(accepted);
}

async function withPlayroomModal(overlay, dialog, initialFocus, cancel, work, afterClose, allowedFocus = []) {
  const trigger = document.activeElement;
  const wasBusy = busy;
  const inertElements = [];
  const modal = { dialog, initialFocus, cancel, allowedFocus };
  const runningAudio = audioContext?.state === "running" ? audioContext : null;
  let result = false;
  activeModal = modal;
  setBusy(true);
  clock.reset();
  for (let branch = overlay; branch !== document.body; branch = branch.parentElement) {
    for (const sibling of branch.parentElement.children) {
      if (sibling !== branch && !allowedFocus.includes(sibling)) {
        inertElements.push([sibling, sibling.inert]);
        sibling.inert = true;
      }
    }
  }
  overlay.hidden = false;
  initialFocus().focus();
  try {
    if (runningAudio) {
      await runningAudio.suspend();
      if (runningAudio.state !== "suspended") throw new Error("Browser audio did not pause");
    }
    result = await work();
    return result;
  } catch (cause) {
    error(`Could not complete the dialog: ${cause.message}`);
    return false;
  } finally {
    if (runningAudio && audioContext === runningAudio && !clock.paused && !document.hidden) {
      try {
        await resumeSoundContext(runningAudio);
      } catch (cause) {
        clock.setPaused(true);
        stopOriginalAction("Playback stopped after an audio timing error.");
        if (audioContext?.state === "closed") audioContext = null;
        error(`Game remains paused: ${cause.message}. Use Resume to retry.`);
      }
    }
    overlay.hidden = true;
    activeModal = null;
    for (const [element, inert] of inertElements) element.inert = inert;
    setBusy(wasBusy);
    clock.reset();
    try {
      if (result && !document.hidden) await afterClose?.();
    } finally {
      if (trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches(":disabled")) {
        trigger.focus();
      }
    }
  }
}

async function confirmReplacement(message, replace) {
  if (busy || clock.paused || timingBusy || activeModal) return;
  $("replacement-message").textContent = message;
  const accepted = new Promise(resolve => { replacementConfirmation = { resolve }; });
  try {
    await withPlayroomModal($("replacement-overlay"), $("replacement-dialog"),
      () => $("replacement-cancel"), () => finishReplacementConfirmation(false), () => accepted, replace);
  } finally {
    replacementConfirmation = null;
  }
}

$("replacement-cancel").addEventListener("click", () => finishReplacementConfirmation(false));
$("replacement-confirm").addEventListener("click", () => finishReplacementConfirmation(true));
document.addEventListener("keydown", event => {
  if (!activeModal) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    activeModal.cancel();
  } else if (event.key === "Tab") {
    event.preventDefault();
    const controls = [...activeModal.dialog.querySelectorAll("button, input, select, a[href], [tabindex]")]
      .filter(element => !element.matches(":disabled, [tabindex='-1']") && element.getClientRects().length);
    const index = controls.indexOf(document.activeElement);
    const next = index < 0 ? (event.shiftKey ? controls.length - 1 : 0)
      : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
    (controls[next] ?? activeModal.dialog).focus();
  }
});
document.addEventListener("focusin", event => {
  if (activeModal && !activeModal.dialog.contains(event.target) &&
      !activeModal.allowedFocus.some(element => element.contains(event.target))) {
    activeModal.initialFocus().focus();
  }
});

function libraryStatus(message, failed = false) {
  $("file-library-status").textContent = failed ? "" : message;
  $("file-library-error").textContent = failed ? message : "";
  $("file-library-error").hidden = !failed;
}

function applyPreferences() {
  document.querySelector(".workspace").style.setProperty("--ui-scale", String(preferences.uiScale / 100));
  document.body.dataset.wideLayout = String(preferences.wideLayout);
  $("game-debug").hidden = !preferences.debug;
}

function loadPreferences() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw !== null) {
      const value = JSON.parse(raw);
      if (!value || value.version !== 1 || ![75, 100, 125, 150].includes(value.uiScale) ||
          typeof value.wideLayout !== "boolean" || typeof value.debug !== "boolean") {
        throw new Error("Unsupported or malformed UI settings.");
      }
      preferences = { version: 1, uiScale: value.uiScale, wideLayout: value.wideLayout, debug: value.debug };
    }
  } catch (cause) {
    preferencesError = `Saved settings could not be loaded: ${cause.message} Defaults are in use; the saved value was not changed.`;
    error(preferencesError);
  }
  applyPreferences();
}

function updateDisplayInfo() {
  if (!gamePanelSession?.active || gamePanelSession.kind !== "settings") return;
  const workspace = document.querySelector(".workspace");
  const rect = canvas.getBoundingClientRect();
  const fullscreen = document.fullscreenElement === workspace;
  const available = typeof workspace.requestFullscreen === "function" && document.fullscreenEnabled;
  $("settings-display").textContent =
    `Viewport: ${innerWidth} x ${innerHeight} CSS pixels. Canvas: ${Math.round(rect.width)} x ${Math.round(rect.height)} CSS pixels; backing size ${canvas.width} x ${canvas.height}. Device pixel ratio: ${devicePixelRatio}. ${fullscreen ? "Fullscreen." : "Windowed."}${available ? "" : " Fullscreen is unavailable in this browser or embedding context."}`;
  $("settings-fullscreen").textContent = fullscreen ? "Exit fullscreen" : "Enter fullscreen";
  $("settings-fullscreen").disabled = fullscreenPending || (!fullscreen && !available) ||
    Boolean(document.fullscreenElement && !fullscreen);
}

function refreshDebugSnapshot() {
  if (!preferences.debug || !gamePanelSession?.active || gamePanelSession.kind !== "debug") return;
  $("debug-snapshot").textContent = JSON.stringify({
    mode: originalMode ? "original-copy" : "prototype",
    pet: state ? {
      name: state.name, breedId: state.breedId, sceneId: state.sceneId,
      position: { x: state.x, y: state.y },
      needs: { fullness: state.fullness, happiness: state.happiness, energy: state.energy },
      savedBrainSnapshot: state.original?.brainValues ?? null,
    } : null,
    simulation: { paused: clock.paused, speed: clock.speed, elapsed, dialogFrozen: Boolean(activeModal) },
    movement: { carrying, target: target ? { ...target } : null },
    action: originalAction ? { id: originalAction.id, time: originalAction.time } : null,
    rendering: { individual: Boolean(originalRenderer), frames: model?.frames?.length ?? 0, bounds: { ...bounds } },
    audio: { context: audioContext?.state ?? "not created", activeVoices: originalAudio?.active.size ?? 0 },
    display: { viewport: [innerWidth, innerHeight], canvas: [canvas.width, canvas.height], devicePixelRatio },
  }, null, 2);
}

async function openGamePanel(kind) {
  if ((busy && !libraryRecoveryOnly) || timingBusy || activeModal || document.hidden ||
      (kind === "debug" && !preferences.debug)) return;
  let finish;
  const closed = new Promise(resolve => { finish = resolve; });
  const session = { kind, active: true, finish };
  gamePanelSession = session;
  if (kind === "settings") {
    $("settings-ui-scale").value = String(preferences.uiScale);
    $("settings-wide").checked = preferences.wideLayout;
    $("settings-debug").checked = preferences.debug;
    $("settings-status").textContent = "Changes apply only when you choose Apply settings.";
    $("settings-error").textContent = preferencesError;
    $("settings-error").hidden = !preferencesError;
  }
  try {
    await withPlayroomModal($(`${kind}-overlay`), $(`${kind}-dialog`),
      () => $(`${kind}-close`), finish, async () => {
        if (kind === "settings") updateDisplayInfo();
        else refreshDebugSnapshot();
        await closed;
      });
  } finally {
    session.active = false;
    if (gamePanelSession === session) gamePanelSession = null;
  }
}

$("game-settings").addEventListener("click", () => { void openGamePanel("settings"); });
$("game-debug").addEventListener("click", () => { void openGamePanel("debug"); });
for (const kind of ["settings", "debug", "help", "web-info"]) {
  $(`${kind}-close`).addEventListener("click", () => {
    if (gamePanelSession?.kind === kind) gamePanelSession.finish();
  });
}
$("debug-refresh").addEventListener("click", refreshDebugSnapshot);
$("settings-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!gamePanelSession?.active || gamePanelSession.kind !== "settings") return;
  const uiScale = Number($("settings-ui-scale").value);
  if (![75, 100, 125, 150].includes(uiScale)) {
    $("settings-error").textContent = "Choose a supported interface scale.";
    $("settings-error").hidden = false;
    return;
  }
  preferences = { version: 1, uiScale, wideLayout: $("settings-wide").checked, debug: $("settings-debug").checked };
  applyPreferences();
  preferencesError = "";
  $("settings-status").textContent = "Settings applied and saved in this browser.";
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(preferences));
  } catch (cause) {
    $("settings-status").textContent = "Settings applied for this tab only.";
    preferencesError = `Settings could not be saved: ${cause.message} Keep this tab open or retry Apply settings.`;
  }
  $("settings-error").textContent = preferencesError;
  $("settings-error").hidden = !preferencesError;
  updateDisplayInfo();
});
$("settings-fullscreen").addEventListener("click", async () => {
  const session = gamePanelSession;
  if (!session?.active || session.kind !== "settings" || fullscreenPending) return;
  fullscreenPending = true;
  updateDisplayInfo();
  try {
    const workspace = document.querySelector(".workspace");
    if (document.fullscreenElement === workspace) await document.exitFullscreen();
    else {
      if (document.fullscreenElement) throw new Error("Exit the other fullscreen element first.");
      await workspace.requestFullscreen();
    }
    if (session.active) {
      $("settings-error").textContent = preferencesError;
      $("settings-error").hidden = !preferencesError;
    }
  } catch (cause) {
    const message = `Fullscreen change failed: ${cause.message}`;
    if (session.active) {
      $("settings-error").textContent = message;
      $("settings-error").hidden = false;
    } else error(message);
  } finally {
    fullscreenPending = false;
    updateDisplayInfo();
  }
});
document.addEventListener("fullscreenchange", updateDisplayInfo);
window.addEventListener("resize", updateDisplayInfo);
window.addEventListener("focus", updateDisplayInfo);

async function refreshLibraryStorage(session, requestPersistence = false) {
  if (!session?.active || session.storagePending || session.removal) return;
  session.storagePending = true;
  $("file-library-storage-refresh").disabled = true;
  $("file-library-persist").disabled = true;
  $("file-library-storage-estimate").textContent = "Checking approximate site storage...";
  $("file-library-storage-persistence").textContent = requestPersistence
    ? "Requesting persistent storage..." : "Checking storage protection...";
  let persistent = false;
  let canPersist = false;
  const estimate = async () => {
    let message;
    try {
      if (typeof navigator.storage?.estimate !== "function") {
        message = "Storage estimates are not available in this browser.";
      } else {
        const { usage, quota } = await navigator.storage.estimate();
        if (!Number.isFinite(usage) || usage < 0 || !Number.isFinite(quota) || quota < 0) {
          throw new Error("The browser did not report valid usage and quota.");
        }
        message = `Approximate site storage: ${usage.toLocaleString()} bytes used; ${quota.toLocaleString()} bytes quota.`;
      }
    } catch (cause) {
      message = `Storage estimate unavailable: ${cause.message}`;
    }
    if (session.active) $("file-library-storage-estimate").textContent = message;
  };
  const protection = async () => {
    let message;
    try {
      canPersist = typeof navigator.storage?.persist === "function";
      const method = requestPersistence ? "persist" : "persisted";
      if (typeof navigator.storage?.[method] !== "function") {
        message = requestPersistence ? "Requesting persistent storage is not supported in this browser."
          : "Storage protection status is not available in this browser.";
      } else {
        const result = await navigator.storage[method]();
        if (typeof result !== "boolean") throw new Error("The browser did not report a valid persistence result.");
        persistent = result;
        message = result ? "Persistent storage is enabled. Keep external backups; this is not permanent storage."
          : requestPersistence ? "Persistent storage was not granted. File storage remains best-effort; keep external backups."
            : `Storage is best-effort and may be automatically evicted. ${canPersist
              ? "You can request persistent storage." : "Requesting persistent storage is not supported in this browser."}`;
      }
    } catch (cause) {
      message = `Storage protection ${requestPersistence ? "request failed" : "status unavailable"}: ${cause.message}`;
    }
    if (session.active) $("file-library-storage-persistence").textContent = message;
  };
  await Promise.all([estimate(), protection()]);
  if (session.active) {
    session.storagePending = false;
    $("file-library-storage-refresh").disabled = false;
    $("file-library-persist").disabled = persistent || !canPersist;
  }
}

function updateLibraryControls(session) {
  const blocked = session.pending || !session.service;
  $("file-library-file").disabled = blocked;
  $("file-library-import").disabled = blocked;
  $("file-library-export").disabled = blocked;
  $("file-library-restore-file").disabled = blocked;
  $("file-library-restore").disabled = blocked;
  $("file-library-refresh").disabled = session.pending;
  $("file-library-list").querySelectorAll("button").forEach(button => { button.disabled = blocked; });
  $("file-library-dialog").setAttribute("aria-busy", String(session.pending));
  if (activeModal?.dialog === $("file-library-dialog") && !activeModal.dialog.contains(document.activeElement)) {
    $("file-library-close").focus();
  }
}

function cancelLibraryRemoval() {
  const session = fileLibrarySession;
  if (!session?.removal) return false;
  const trigger = session.removal.trigger;
  session.removal = null;
  $("file-library-confirmation").hidden = true;
  $("file-library-content").hidden = false;
  if (trigger.isConnected) trigger.focus();
  return true;
}

function requestLibraryRemoval(entry, trigger) {
  const session = fileLibrarySession;
  if (!session?.active || session.pending || session.removal) return;
  session.removal = { entry, trigger };
  $("file-library-remove-message").textContent =
    `Remove “${entry.name}” from this browser library only? Your original disk file and currently playable pet are unaffected.`;
  $("file-library-content").hidden = true;
  $("file-library-confirmation").hidden = false;
  $("file-library-remove-cancel").focus();
}

async function refreshLibraryList(session) {
  const entries = await session.service.listFiles();
  if (!session.active) return;
  const rows = entries.map(entry => {
    const row = document.createElement("li");
    row.dataset.fileId = entry.id;
    const name = document.createElement("strong");
    name.textContent = entry.name;
    const detail = document.createElement("span");
    detail.textContent = `${entry.kind.toUpperCase()} · ${entry.size.toLocaleString()} bytes · Stored ${new Date(entry.importedAt).toLocaleString()}`;
    const actions = document.createElement("div");
    actions.className = "file-library-actions";
    const download = document.createElement("button");
    download.type = "button";
    download.textContent = "Download";
    download.dataset.libraryDownload = entry.id;
    download.setAttribute("aria-label", `Download ${entry.name}`);
    download.addEventListener("click", () => downloadLibraryFile(entry));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.dataset.libraryRemove = entry.id;
    remove.setAttribute("aria-label", `Remove ${entry.name} from browser library`);
    remove.addEventListener("click", () => requestLibraryRemoval(entry, remove));
    actions.append(download, remove);
    row.append(name, detail, actions);
    return row;
  });
  $("file-library-list").replaceChildren(...rows);
  $("file-library-empty").hidden = entries.length !== 0;
}

async function performLibraryOperation(session, label, work) {
  if (!session?.active || session.pending || session.removal) return;
  session.pending = true;
  session.committedMessage = "";
  libraryStatus(label);
  updateLibraryControls(session);
  try {
    const message = await work();
    if (session.active) libraryStatus(message);
  } catch (cause) {
    if (session.active) libraryStatus(`${session.committedMessage ? `${session.committedMessage} List refresh failed` : label.replace(/\.\.\.$/, " failed")}: ${cause.message}. Close and reopen Local files to retry; reload the page if the storage module could not load.`, true);
  } finally {
    if (session.active) {
      session.pending = false;
      updateLibraryControls(session);
    }
  }
}

async function connectFileLibrary(session) {
  if (!session.service) {
    const { openBrowserFileLibrary } = await import("./browser-file-library.js");
    if (!session.active) return;
    const service = await openBrowserFileLibrary();
    if (!session.active) {
      closeLibraryService(service);
      return;
    }
    session.service = service;
  }
  await refreshLibraryList(session);
}

function closeLibraryService(service) {
  try {
    service?.close();
  } catch (cause) {
    error(`Could not close browser file storage: ${cause.message}. Reopen Local files to retry.`);
  }
}

function downloadLibraryBlob(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.hidden = true;
  $("file-library-dialog").append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Give the browser time to consume the URL before releasing its Blob.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function downloadLegacyRecovery(slot, name, label) {
  if (!fileLibrarySession?.active || fileLibrarySession.removal) return;
  $("file-library-legacy-status").textContent = "";
  $("file-library-legacy-error").hidden = true;
  try {
    const raw = localStorage.getItem(slot);
    if (raw === null) throw new Error(`No ${label} save exists in this browser profile.`);
    // JSON escaping preserves even malformed text containing lone UTF-16 surrogates.
    const recovery = { format: "petz-legacy-save-recovery", version: 1, slot, raw };
    downloadLibraryBlob(new File([JSON.stringify(recovery)], name, { type: "application/json" }));
    $("file-library-legacy-status").textContent =
      `${label} recovery download prepared. The saved slot was not changed. This is not a complete .pet file or a migrated pet.`;
  } catch (cause) {
    $("file-library-legacy-error").textContent = `Recovery download failed: ${cause.message} No save slots were changed.`;
    $("file-library-legacy-error").hidden = false;
  }
}

function downloadLibraryFile(entry) {
  const session = fileLibrarySession;
  void performLibraryOperation(session, "Preparing download...", async () => {
    const file = await session.service.getFile(entry.id);
    if (!session.active) return "";
    downloadLibraryBlob(file);
    return `Download prepared: ${file.name}. The stored bytes are unchanged.`;
  });
}

$("local-files").addEventListener("click", async () => {
  if ((busy && !libraryRecoveryOnly) || timingBusy || activeModal || document.hidden) return;
  let finish;
  const closed = new Promise(resolve => { finish = resolve; });
  const session = { active: true, pending: false, storagePending: false, service: null, removal: null, finish: () => {
    session.active = false;
    closeLibraryService(session.service);
    session.service = null;
    finish();
  } };
  fileLibrarySession = session;
  $("file-library-list").replaceChildren();
  $("file-library-empty").hidden = true;
  $("file-library-file").value = "";
  $("file-library-restore-file").value = "";
  $("file-library-confirmation").hidden = true;
  $("file-library-content").hidden = false;
  $("file-library-legacy-status").textContent = "";
  $("file-library-legacy-error").hidden = true;
  libraryStatus("Opening browser file storage...");
  updateLibraryControls(session);
  try {
    await withPlayroomModal($("file-library-overlay"), $("file-library-dialog"),
      () => $("file-library-close"), () => {
        if (!cancelLibraryRemoval()) session.finish();
      }, async () => {
        void refreshLibraryStorage(session);
        void performLibraryOperation(session, "Opening browser file storage...", async () => {
          await connectFileLibrary(session);
          return "Browser file storage ready. Stored files are not automatically playable.";
        });
        await closed;
      });
  } finally {
    session.active = false;
    closeLibraryService(session.service);
    if (fileLibrarySession === session) fileLibrarySession = null;
  }
});
$("file-library-close").addEventListener("click", () => fileLibrarySession?.finish());
$("file-library-legacy-original").addEventListener("click", () => {
  downloadLegacyRecovery(ORIGINAL_SAVE_KEY, "petz-original-copy-recovery.json", "Original-copy");
});
$("file-library-legacy-prototype").addEventListener("click", () => {
  downloadLegacyRecovery(PROTOTYPE_SAVE_KEY, "petz-prototype-recovery.json", "Prototype");
});
$("file-library-storage-refresh").addEventListener("click", () => {
  void refreshLibraryStorage(fileLibrarySession);
});
$("file-library-persist").addEventListener("click", () => {
  void refreshLibraryStorage(fileLibrarySession, true);
});
$("file-library-refresh").addEventListener("click", () => {
  const session = fileLibrarySession;
  void performLibraryOperation(session, "Refreshing browser file storage...", async () => {
    await connectFileLibrary(session);
    return "Browser file list refreshed.";
  });
});
$("file-library-form").addEventListener("submit", event => {
  event.preventDefault();
  const session = fileLibrarySession;
  const file = $("file-library-file").files[0];
  if (!file || !session?.service) return;
  void performLibraryOperation(session, "Storing local file...", async () => {
    const { entry, duplicate } = await session.service.importFile(file);
    if (!session.active) return "";
    session.committedMessage = duplicate ? `Already stored: ${entry.name}. No duplicate copy was added.`
      : `Stored ${entry.name} in this browser only.`;
    $("file-library-file").value = "";
    await refreshLibraryList(session);
    return `${session.committedMessage} Your playable pet is unchanged.`;
  });
});
$("file-library-remove-cancel").addEventListener("click", cancelLibraryRemoval);
$("file-library-export").addEventListener("click", () => {
  const session = fileLibrarySession;
  void performLibraryOperation(session, "Preparing library ZIP...", async () => {
    const file = await session.service.exportBackup();
    if (!session.active) return "";
    downloadLibraryBlob(file);
    return `Library ZIP download prepared: ${file.name}. Library files and metadata only; gameplay saves are not included.`;
  });
});
$("file-library-restore-form").addEventListener("submit", event => {
  event.preventDefault();
  const session = fileLibrarySession;
  const file = $("file-library-restore-file").files[0];
  if (!file || !session?.service) return;
  void performLibraryOperation(session, "Restoring library ZIP...", async () => {
    const { imported, duplicates, total } = await session.service.restoreBackup(file);
    if (!session.active) return "";
    session.committedMessage = `Library ZIP restored: ${imported} added, ${duplicates} already stored (${total} backup files). Existing entries were kept.`;
    $("file-library-restore-file").value = "";
    await refreshLibraryList(session);
    return `${session.committedMessage} Your playable pet and gameplay saves are unchanged.`;
  });
});
$("file-library-remove-confirm").addEventListener("click", () => {
  const session = fileLibrarySession;
  if (!session?.active || session.pending || !session.removal) return;
  const { entry } = session.removal;
  cancelLibraryRemoval();
  $("file-library-refresh").focus();
  void performLibraryOperation(session, "Removing browser library copy...", async () => {
    await session.service.deleteFile(entry.id);
    if (!session.active) return "";
    session.committedMessage = `Removed ${entry.name} from this browser library only. Original disk files are unaffected.`;
    await refreshLibraryList(session);
    return session.committedMessage;
  });
});

function selectedMotionPreset() {
  return motionPresets.find(preset => preset.key === $("original-motion").value &&
    preset.species === activePetSpecies());
}

function activePetSpecies() {
  return originalMode ? state?.species : catalog?.breeds.find(breed => breed.id === state?.breedId)?.species;
}

function updateMotionControls(blocked) {
  const species = state && model ? activePetSpecies() : "";
  const picker = $("original-motion");
  const presets = motionPresets.filter(preset => preset.species === species);
  if (picker.dataset.species !== species) {
    picker.dataset.species = species;
    picker.replaceChildren(...(presets.length
      ? presets.map(preset => new Option(preset.label, preset.key))
      : [new Option("Choose a cat or dog first", "")]));
  }
  picker.disabled = blocked || !presets.length;
  $("original-motion-run").disabled = blocked || carrying || !presets.length || !selectedMotionPreset();
}

function updateTimeControls() {
  const blocked = busy || !state || clock.paused || timingBusy;
  controls.forEach((id) => { $(id).disabled = blocked; });
  updateMotionControls(blocked);
  $("carry").textContent = carrying ? "Put down" : "Pick up";
  $("carry").setAttribute("aria-pressed", String(carrying));
  $("carry-controls").querySelectorAll("[data-carry-move]").forEach(button => {
    button.disabled = blocked || !carrying;
  });
  $("original-action-stop").disabled = clock.paused || timingBusy || Boolean(activeModal) ||
    (!actionRequest && (busy || (!originalAction && !originalAudio)));
  $("original-action-stop").textContent = actionRequest ? "Cancel action load" : "Stop original action";
  $("original-start-state").disabled = blocked || !$("original-transitions").checked;
  $("game-pause").disabled = busy || timingBusy || !state;
  $("game-pause").textContent = clock.paused ? "Resume" : "Pause";
  $("game-pause").setAttribute("aria-pressed", String(clock.paused));
  for (const speed of [1, 2, 3]) {
    $(`game-speed-${speed}`).disabled = busy || timingBusy || !state;
    $(`game-speed-${speed}`).setAttribute("aria-pressed", String(clock.speed === speed));
  }
  $("game-time-status").textContent = clock.paused ? `Paused (${clock.speed}x selected)` : `Running at ${clock.speed}x`;
  const menuOpen = activeModal?.dialog === $("game-menu-overlay");
  $("local-files").disabled = !menuOpen && ((busy && !libraryRecoveryOnly) || timingBusy || Boolean(activeModal));
  $("game-settings").disabled = $("game-debug").disabled = $("local-files").disabled;
  if (originalMode) {
    const importBlocked = busy || clock.paused || timingBusy;
    $("original-import-submit").disabled = importBlocked;
    $("original-sample-load").disabled = importBlocked || !$("original-sample").options.length;
    $("original-file").disabled = $("original-sample").disabled = importBlocked;
  }
}

[1, 2, 3].forEach(speed => $(`game-speed-${speed}`).addEventListener("click", () => {
  if (!busy && !timingBusy && state && clock.speed !== speed) clock.setSpeed(speed);
  updateTimeControls();
}));
$("game-pause").addEventListener("click", async () => {
  if (busy || timingBusy || !state) return;
  if (!storageFailed) $("error").hidden = true;
  const paused = !clock.paused;
  timingBusy = true;
  if (paused) {
    release();
    clock.setPaused(true);
  }
  updateTimeControls();
  try {
    if (audioContext) {
      if (paused) {
        await audioContext.suspend();
        if (audioContext.state !== "suspended") throw new Error("Browser audio did not pause");
      } else {
        await resumeSoundContext(audioContext);
      }
    }
    if (!paused) clock.setPaused(false);
  } catch (cause) {
    clock.setPaused(true);
    stopOriginalAction("Playback stopped after an audio timing error.");
    if (audioContext?.state === "closed") audioContext = null;
    error(`Game remains paused: ${cause.message}. Use Resume to retry.`);
  } finally {
    timingBusy = false;
    updateTimeControls();
  }
});

async function json(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}

async function sceneImage(id) {
  const response = await fetch(`/api/scenes/${id}`);
  if (!response.ok) {
    const detail = await response.json();
    throw new Error(detail.error || "Could not load scene.");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function save() {
  if (!state || storageFailed) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    hasSavedCopy = true;
    $("save-status").textContent = originalMode ? "Original copy saved separately in this browser" : "Saved in this browser";
  } catch (cause) {
    storageFailed = true;
    $("save-status").textContent = "Saving unavailable";
    error(`Browser saving failed: ${cause.message}. Keep this tab open to retain your current pet.`);
  }
}

function readSave() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw === null) return null;
  hasSavedCopy = true;
  const value = JSON.parse(raw);
  if (originalMode) return validateOriginalPet(value, catalog);
  if (!value || value.version !== 1 ||
      !catalog.breeds.some((breed) => breed.id === value.breedId) ||
      !catalog.scenes.some((scene) => scene.id === value.sceneId) ||
      typeof value.name !== "string" || !value.name.trim() || value.name.length > 24 ||
      !["fullness", "happiness", "energy"].every((key) => Number.isFinite(value[key]) && value[key] >= 0 && value[key] <= 100) ||
      !Number.isFinite(value.x) || !Number.isFinite(value.y) ||
      value.x < 90 || value.x > 934 || value.y < 480 || value.y > 730) {
    throw new Error("The prototype save is invalid or its breed/scene is no longer installed.");
  }
  return value;
}

function updateStats() {
  if (!state) return;
  for (const key of ["fullness", "happiness", "energy"]) {
    $(key).value = state[key];
    $(`${key}-text`).textContent = `${Math.round(state[key])}%`;
  }
}

function updateIdentity() {
  $("pet-name").textContent = state.name;
  $("breed-name").textContent = model.breed;
  $("name").value = state.name;
  $("breed").value = state.breedId;
  $("scene").value = state.sceneId;
  $("room-name").textContent = catalog.scenes.find((scene) => scene.id === state.sceneId).name;
  $("animation").value = model.animation ?? "";
  $("animation").max = model.animationCount - 1;
  if (originalMode) {
    $("original-identity").textContent = `Saved native age ${state.original.brainValues[8]}, ` +
      `fatness ${state.original.brainValues[2]}. Original definitions retained in a separate browser copy.`;
  }
  $("source").textContent = `${model.baseBallCount} base + ${model.balls.length - model.baseBallCount} added balls · ${model.lines.length} lines · ${model.whiskers?.length ?? 0} whiskers · ${model.frames.length} frames · ${model.animationCount} animations. Source: ${model.source.breed}, LNZ/${model.source.lnz}, ${model.source.skeleton}.`;
  $("fidelity").replaceChildren(...model.limitations.map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  updateStats();
}

function say(text, symbol = "") {
  $("message").textContent = text;
  interaction = symbol;
  interactionUntil = elapsed + 2.5;
}

function act(action) {
  if (inputBlocked()) return;
  stopOriginalAction();
  if (action === "pet") {
    state.happiness = clamp(state.happiness + 12, 0, 100);
    say(`${state.name} enjoys a little attention.`, "♡");
  } else if (action === "feed") {
    state.fullness = clamp(state.fullness + 22, 0, 100);
    state.energy = clamp(state.energy + 5, 0, 100);
    say(`Snack time for ${state.name}!`, "Snack!");
  } else if (action === "play") {
    toy = { x: clamp(state.x + 210, 130, 890), y: 540, floor: 650, velocity: -230 };
    target = { x: toy.x - 25, y: toy.floor };
    say(`${state.name} is chasing the ball.`, "!");
  } else if (action === "call") {
    target = { x: 512, y: 675 };
    say(`Come here, ${state.name}!`);
  }
  updateStats();
  save();
}
["pet", "feed", "play", "call"].forEach((action) => $(action).addEventListener("click", () => act(action)));

function position(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * 1024 / rect.width, y: (event.clientY - rect.top) * 768 / rect.height };
}
function overPet(point) {
  return Math.abs(point.x - bounds.x) < bounds.width / 2 + 15 &&
    point.y > bounds.y - bounds.height && point.y < bounds.y + 15;
}
function inputBlocked() {
  return busy || clock.paused || timingBusy || activeModal || document.hidden || !state;
}
function pickUp() {
  stopOriginalAction();
  carrying = true;
  target = null;
  say(`Gently carrying ${state.name}.`);
  updateTimeControls();
}
function moveCarriedPet(movement) {
  state.x = clamp(state.x + movement[0], 90, 934);
  state.y = clamp(state.y + movement[1], 480, 730);
}
$("carry").addEventListener("click", () => {
  if (inputBlocked()) return;
  if (carrying) release();
  else pickUp();
});
$("carry-controls").querySelectorAll("[data-carry-move]").forEach(button => {
  button.addEventListener("click", () => {
    if (!inputBlocked() && carrying) moveCarriedPet(carryMoves[button.dataset.carryMove]);
  });
});
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
canvas.addEventListener("pointerdown", (event) => {
  if (inputBlocked()) return;
  const point = position(event);
  if (event.button === 2 && overPet(point)) {
    pickUp();
    canvas.setPointerCapture(event.pointerId);
    carryingPointer = event.pointerId;
  } else if (event.button === 0 && !carrying) {
    if (overPet(point)) act("pet");
    else {
      stopOriginalAction();
      target = { x: clamp(point.x, 90, 934), y: clamp(point.y, 480, 730) };
      toy = null;
      say(`${state.name} is on the way.`);
    }
  }
});
canvas.addEventListener("pointermove", (event) => {
  if (!carrying || carryingPointer !== event.pointerId || inputBlocked()) return;
  const point = position(event);
  state.x = clamp(point.x, 90, 934);
  state.y = clamp(point.y + bounds.height / 2, 480, 730);
});
function release() {
  if (carrying) {
    carrying = false;
    const pointer = carryingPointer;
    carryingPointer = null;
    if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    say(`There you go, ${state.name}.`);
    updateTimeControls();
    save();
  }
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, event => {
    if (event.pointerId === carryingPointer) release();
  });
}
window.addEventListener("blur", release);
function playroomKeydown(event) {
  if (inputBlocked() || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.repeat) {
    if (carryMoves[event.key]) event.preventDefault();
    return;
  }
  if (event.key === "Escape" && carrying) {
    event.preventDefault();
    release();
    $("carry").focus();
    return;
  }
  const keys = { p: "pet", f: "feed", b: "play" };
  if (event.target === canvas && keys[event.key.toLowerCase()]) act(keys[event.key.toLowerCase()]);
  const movement = carryMoves[event.key];
  if (movement && carrying) {
    event.preventDefault();
    moveCarriedPet(movement);
  } else if (movement && event.target === canvas) {
    event.preventDefault();
    stopOriginalAction();
    toy = null;
    target = { x: clamp(state.x + movement[0], 90, 934), y: clamp(state.y + movement[1], 480, 730) };
  }
}
canvas.addEventListener("keydown", playroomKeydown);
$("carry-controls").addEventListener("keydown", playroomKeydown);

async function transact(work) {
  if (busy || clock.paused || timingBusy) return;
  setBusy(true);
  if (!storageFailed) $("error").hidden = true;
  try {
    await work();
    updateIdentity();
    save();
  } catch (cause) {
    error(cause.message);
    if (state && model) updateIdentity();
  } finally {
    setBusy(false);
  }
}

$("scene").addEventListener("change", () => {
  const id = $("scene").value;
  void transact(async () => {
    const image = await sceneImage(id);
    background = image;
    state.sceneId = id;
    say(`A change of scenery for ${state.name}.`);
  });
});
$("adopt-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (originalMode || busy || clock.paused || timingBusy) return;
  const name = $("name").value.trim();
  const breedId = $("breed").value;
  if (!name) { error("Please give your pet a name."); return; }
  void confirmReplacement("Replace this browser's prototype pet? Original Petz saves will not be changed.", () => transact(async () => {
    const nextModel = await json(`/api/breeds/${breedId}`);
    stopOriginalAction();
    model = nextModel;
    state = { ...state, breedId, name, x: 512, y: 660, fullness: 80, happiness: 85, energy: 90 };
    target = null;
    toy = null;
    elapsed = 0;
    say(`Welcome home, ${name}. Click the floor to explore!`, "♡");
  }));
});
$("preview-animation").addEventListener("click", () => {
  const input = $("animation");
  if (!input.reportValidity() || input.value === "") return;
  const index = Number(input.value);
  void transact(async () => {
    if (originalMode) {
      const renderer = await rendererFor(state, index);
      stopOriginalAction();
      replaceOriginalRenderer(renderer);
    } else {
      const nextModel = await json(`/api/breeds/${state.breedId}?animation=${index}`);
      stopOriginalAction();
      model = nextModel;
    }
    elapsed = 0;
    say(`Previewing original animation ${index}. Its original behavior mapping is not implemented.`);
  });
});

function drawPet() {
  const scale = 0.64 + (state.y - 480) * 0.0005;
  bounds = originalRenderer
    ? originalRenderer.draw(ctx, originalAction ? Math.min(model.frames.length - 1, Math.floor(originalAction.time * 15))
      : Math.floor(elapsed * 15) % model.frames.length, true, {
      clear: false, x: state.x, y: state.y, angle: Number($("angle").value), viewScale: scale * 2,
    })
    : drawModel(ctx, model, {
      time: elapsed, angle: Number($("angle").value), scale, x: state.x, y: state.y,
      frame: originalAction ? Math.min(model.frames.length - 1, Math.floor(originalAction.time * 15)) : null,
    });
  if (elapsed < interactionUntil && interaction) {
    ctx.font = "bold 22px Segoe UI";
    ctx.textAlign = "center";
    const x = bounds.x, y = Math.max(45, state.y - bounds.height - 30);
    const width = ctx.measureText(interaction).width + 30;
    ctx.fillStyle = "#ffffffed";
    ctx.beginPath(); ctx.roundRect(x - width / 2, y - 25, width, 39, 15); ctx.fill();
    ctx.fillStyle = "#b47156"; ctx.fillText(interaction, x, y + 3);
  }
}

function render(time) {
  const steps = clock.advance(time, !document.hidden && !timingBusy && !activeModal &&
    (!busy || Boolean(originalAction && originalAudio)));
  if (state && model && background && !document.hidden) {
    if (originalAudio && !originalAction && originalAudio.active.size === 0) {
      originalAudio = null;
      $("original-action-stop").disabled = true;
    }
    for (const dt of steps) {
      elapsed += dt;
      if (originalAction) {
        originalAction.time += dt;
        try {
          originalAudio?.advance(Math.min(model.frames.length, Math.floor(originalAction.time * 15)));
          if (originalAction.time >= model.frames.length / 15) {
            const action = originalAction.label ?? `original action ${originalAction.id}`;
            stopOriginalAction(`Completed ${action}.`, true);
            say(`${state.name} completed ${action}. Prototype interactions resumed.`);
          }
        } catch (cause) {
          stopOriginalAction("Original action stopped because audio playback failed.");
          error(`Original audio playback failed: ${cause.message}`);
        }
      } else {
        saveTimer += dt;
        state.fullness = clamp(state.fullness - dt * .035, 0, 100);
        state.happiness = clamp(state.happiness - dt * .012, 0, 100);
        state.energy = clamp(state.energy + dt * (target ? -.08 : .025), 0, 100);
        if (target && !carrying) {
          const dx = target.x - state.x, dy = target.y - state.y;
          const distance = Math.hypot(dx, dy);
          const step = Math.min(distance, dt * 125);
          if (distance > 1) {
            state.x += dx / distance * step; state.y += dy / distance * step;
          } else {
            target = null;
            if (toy) {
              state.happiness = clamp(state.happiness + 14, 0, 100);
              toy = null;
              say(`${state.name} caught the ball!`, "Good pet!");
              save();
            }
          }
        }
        if (toy) {
          toy.velocity += dt * 650;
          toy.y += toy.velocity * dt;
          if (toy.y > toy.floor) { toy.y = toy.floor; toy.velocity *= -.6; }
        }
        if (saveTimer > 5) { saveTimer = 0; save(); updateStats(); }
      }
    }
    ctx.clearRect(0, 0, 1024, 768);
    ctx.drawImage(background, 0, 0, 1024, 768);
    drawPet();
    if (toy) {
      ctx.fillStyle = "#0002"; ctx.beginPath(); ctx.ellipse(toy.x, toy.floor + 12, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e28a5c"; ctx.beginPath(); ctx.arc(toy.x, toy.y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffe8be"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(toy.x, toy.y, 9, -.9, 1.9); ctx.stroke();
    }
  }
  requestAnimationFrame(render);
}

async function start() {
  setBusy(true);
  $("original-motions").hidden = false;
  if (originalMode) {
    document.title = "Petz5Reframed | Original-copy playroom";
    $("playroom-title").textContent = "Your original pet, a separate home.";
    $("original-import").hidden = false;
    $("original-behavior").hidden = false;
    $("original-motions").hidden = false;
    $("prototype-adoption").hidden = true;
    $("original-link").hidden = true;
    $("needs-note").textContent = "Fullness and energy start from saved snapshots. Happiness and all interaction/needs rules remain prototype behavior, not original AI.";
  }
  try {
    catalog = await json("/api/catalog");
    for (const breed of catalog.breeds) $("breed").add(new Option(`${breed.name} · ${breed.species}`, breed.id));
    for (const scene of catalog.scenes) $("scene").add(new Option(scene.name, scene.id));
    let saved = null;
    try { saved = readSave(); }
    catch (cause) {
      storageFailed = true;
      error(originalMode
        ? `${cause.message} The stored copy is retained. Download recovery JSON through Local files before replacing it. Importing another pet requires explicit replacement confirmation.`
        : `${cause.message} Your existing save will not be overwritten. Download recovery JSON through Local files before deliberately clearing the "${SAVE_KEY}" localStorage entry to enable saving again.`);
      $("save-status").textContent = "Existing save unavailable; not overwriting";
    }
    if (originalMode) {
      try {
        const samples = await json("/api/pet-samples");
        for (const sample of samples.pets) $("original-sample").add(new Option(sample.name, sample.id));
      } catch (cause) {
        const message = `Private demo list unavailable: ${cause.message}. You can still import a local .pet file.`;
        error($("error").hidden ? message : `${$("error").textContent} ${message}`);
      }
      $("original-sample-load").disabled = $("original-sample").options.length === 0;
      $("original-import-submit").disabled = false;
      if (!saved) {
        $("loading").hidden = true;
        $("connection").textContent = "Ready for an original pet copy";
        if (!storageFailed) $("save-status").textContent = "No original copy imported";
        $("pet-name").textContent = "Choose Chip, Jester, or a local .pet";
        setBusy(false);
        beginRendering();
        return;
      }
      const [renderer, image] = await originalScene(saved, 1);
      replaceOriginalRenderer(renderer);
      background = image;
      state = saved;
      $("original-action").value = state.species === "cat" ? "1244" : "205";
    } else {
      state = saved || {
        version: 1, breedId: (catalog.breeds.find((breed) => breed.name === "B+W Shorthair") || catalog.breeds[0]).id,
        sceneId: (catalog.scenes.find((scene) => scene.name === "Family Room") || catalog.scenes[0]).id,
        name: "Mochi", x: 512, y: 660, fullness: 80, happiness: 85, energy: 90,
      };
      [model, background] = await Promise.all([json(`/api/breeds/${state.breedId}`), sceneImage(state.sceneId)]);
    }
    updateIdentity();
    $("connection").textContent = `${catalog.breeds.length} breeds · ${catalog.scenes.length} scenes connected`;
    $("loading").hidden = true;
    setBusy(false);
    say(saved ? `Welcome back, ${state.name}.` : `Meet ${state.name}. Click the floor to explore!`);
    save();
    beginRendering();
  } catch (cause) {
    error(`Could not open the playroom: ${cause.message}. Local files remains available for library access and legacy recovery. Check the server and installed game directory, then reload.`);
    $("connection").textContent = "Could not load local assets";
    $("loading").hidden = true;
    $("save-status").textContent = "Playroom not loaded";
    if (originalMode && catalog) {
      setBusy(false);
      $("original-import-submit").disabled = false;
      $("original-sample-load").disabled = $("original-sample").options.length === 0;
    } else {
      libraryRecoveryOnly = true;
      updateTimeControls();
    }
  }
}

function beginRendering() {
  if (rendering) return;
  rendering = true;
  requestAnimationFrame(render);
}

async function rendererFor(pet, animation) {
  const source = pet.original;
  const loaded = await loadIndividualModel(pet.breedId, source.adult, source.juvenile, animation);
  return individualRenderer(loaded.base, loaded.pixels, source.brainValues[8], source.brainValues[2]);
}

async function originalScene(pet, animation) {
  const [renderer, image] = await Promise.allSettled([rendererFor(pet, animation), sceneImage(pet.sceneId)]);
  if (renderer.status === "rejected") throw renderer.reason;
  if (image.status === "rejected") {
    renderer.value.dispose();
    throw image.reason;
  }
  return [renderer.value, image.value];
}

function replaceOriginalRenderer(renderer) {
  const previous = originalRenderer;
  originalRenderer = renderer;
  model = renderer.model;
  if (previous !== renderer) previous?.dispose();
}

function stopOriginalAction(message = "Original action stopped; prototype animation restored.", keepAudio = false) {
  const hadPlayback = originalAction || originalAudio;
  if (!keepAudio) {
    originalAudio?.stop();
    originalAudio = null;
  }
  if (originalAction) {
    if (originalAction.previous) replaceOriginalRenderer(originalAction.previous);
    else model = originalAction.previousModel;
    originalAction = null;
    updateIdentity();
  }
  $("original-action-stop").disabled = busy || !originalAudio;
  if (hadPlayback) $("original-action-status").textContent = message;
}

$("original-action-stop").addEventListener("click", () => {
  if ((!busy || actionRequest) && !clock.paused && !timingBusy && !activeModal) {
    cancelActionRequest("Original action cancelled by Stop. Run a motion again when ready.");
    stopOriginalAction();
  }
});

function cancelActionRequest(message) {
  if (!actionRequest || actionRequest.signal.aborted) return;
  actionGeneration++;
  actionRequest.abort(new Error(message));
  $("original-action-status").textContent = message;
}
$("original-action-audio").addEventListener("change", () => {
  if (busy || clock.paused || timingBusy) return;
  stopOriginalAction("Audio preference changed; run the action again.");
});
$("original-transitions").addEventListener("change", () => {
  updateTimeControls();
});
$("original-action-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!originalMode || busy || clock.paused || timingBusy || !state) return;
  const input = $("original-action");
  if (!input.reportValidity() || input.value === "") return;
  runOriginalAction(Number(input.value));
});
$("original-motion").addEventListener("change", updateTimeControls);
$("original-motion-form").addEventListener("submit", event => {
  event.preventDefault();
  if (inputBlocked()) return;
  const preset = selectedMotionPreset();
  if (!preset) {
    error("Choose a supported motion for this pet's species.");
    updateTimeControls();
    return;
  }
  runOriginalAction(preset.action, { withTransitions: false, label: preset.label });
});

function runOriginalAction(id, { withTransitions = $("original-transitions").checked, label = null } = {}) {
  if (inputBlocked()) return;
  if (carrying) { error("Put your pet down before starting an original action."); return; }
  const generation = ++actionGeneration;
  const request = new AbortController();
  actionRequest = request;
  const signal = request.signal;
  const withAudio = $("original-action-audio").checked;
  const startState = $("original-start-state").value;
  const checkActive = () => {
    signal.throwIfAborted();
    if (generation !== actionGeneration || document.hidden) {
      throw new Error("Original action cancelled because the page was hidden; run it again while visible.");
    }
  };
  void transact(async () => {
    let playback = null;
    let pendingRenderer = null;
    try {
      checkActive();
      if (withAudio) {
        audioContext ??= new AudioContext();
        await resumeSoundContext(audioContext, signal);
        checkActive();
        playback = new SoundPreview(audioContext, "petVoices");
      }
      const species = activePetSpecies();
      if (species !== "cat" && species !== "dog") throw new Error("Original playback requires a supported cat or dog.");
      const source = `species:${species.toUpperCase()}`;
      const query = new URLSearchParams({ source });
      const summary = await json(`/api/scripts/${state.breedId}?${query}`, { signal });
      let transition = null;
      if (withTransitions) {
        const transitionModel = createTransitionModel(summary);
        const initialState = startState === "" ? transitionModel.defaultState : Number(startState);
        transitionModel.validateState(initialState);
        transition = { model: transitionModel, initialState };
      }
      query.set("action", String(id));
      query.set("script", "0");
      const detail = await json(`/api/scripts/${state.breedId}?${query}`, { signal });
      const trace = await traceAction(detail, summary.actions, {
        breedId: state.breedId, source, defaultGlueBall: model.defaultGlueBall, transition, signal,
      });
      checkActive();
      if (trace.frameIds.length === 0) throw new Error("Original action produced no motion frames; current animation retained.");
      let nextModel;
      if (originalMode) {
        const saved = state.original;
        const loaded = await loadIndividualFrames(state.breedId, saved.adult, saved.juvenile, trace.frameIds, signal);
        pendingRenderer = individualRenderer(loaded.base, loaded.pixels, saved.brainValues[8], saved.brainValues[2], trace);
        nextModel = pendingRenderer.model;
      } else {
        const loaded = await json(`/api/frames/${state.breedId}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ frameIds: trace.frameIds }), signal,
        });
        nextModel = prepareTraceModel(loaded, trace);
      }
      if (playback) {
        await playback.prepare(trace.sounds, async soundId => {
          checkActive();
          return resolveSound(state.breedId, soundId, signal);
        }, signal);
      }
      checkActive();
      const previous = originalAction?.previous ?? originalRenderer;
      const previousModel = originalAction?.previousModel ?? model;
      playback?.advance(0);
      originalAudio?.stop();
      originalAudio = playback;
      if (originalAction) originalRenderer?.dispose();
      originalAction = { id, label, previous, previousModel, time: 0 };
      originalRenderer = pendingRenderer;
      model = nextModel;
      pendingRenderer = null;
      target = toy = null;
      $("original-action-status").textContent = `${label ? `${label} · ` : ""}Action ${id}: ${trace.frameIds.length} frames, ${trace.calls} scripts, ` +
        `${trace.cues.length} cue commands, ${trace.sounds.length} sound requests ` +
        `(${playback ? "original audio enabled" : "not played"}). Research seed 1.`;
      $("original-state-status").textContent = transition
        ? `Last trace: state ${trace.initialState} -> ${trace.finalState}; ${trace.transitionCount} automatic transition actions. ` +
          "This numeric script state is not retained as a live pet pose."
        : "State transitions disabled for the last trace.";
      say(`${state.name} is playing ${label ?? `original action ${id}`}. Prototype needs and movement pause until it finishes.`);
    } catch (cause) {
      playback?.stop();
      pendingRenderer?.dispose();
      throw cause;
    } finally {
      if (actionRequest === request) actionRequest = null;
    }
  });
}

async function importOriginal(readFile) {
  if (!originalMode || busy || clock.paused || timingBusy || !catalog) return;
  if (hasSavedCopy || state || storageFailed) {
    return confirmReplacement("Replace this original-copy slot? Your prototype pet and original .pet files will not be changed.",
      () => replaceOriginal(readFile));
  }
  return replaceOriginal(readFile);
}

async function replaceOriginal(readFile) {
  setBusy(true);
  $("original-import-submit").disabled = $("original-sample-load").disabled = true;
  $("original-file").disabled = $("original-sample").disabled = true;
  $("error").hidden = true;
  try {
    const file = await readFile();
    const inspection = await readPetAppearance(file);
    const sceneId = state?.sceneId ??
      (catalog.scenes.find(scene => scene.name === "Family Room") || catalog.scenes[0]).id;
    const next = originalPetFromInspection(inspection, catalog, sceneId);
    const [renderer, image] = await originalScene(next, 1);
    stopOriginalAction();
    state = next;
    replaceOriginalRenderer(renderer);
    background = image;
    target = toy = null;
    carrying = false;
    elapsed = 0;
    $("original-action").value = state.species === "cat" ? "1244" : "205";
    $("original-start-state").value = "";
    $("original-state-status").textContent = "No state-aware action traced.";
    $("original-action-status").textContent = "No original action running.";
    storageFailed = false;
    updateIdentity();
    save();
    say(`${state.name}'s original appearance is here. Interaction rules are still the prototype's.`);
    $("connection").textContent = "Original copy loaded; prototype slot unchanged";
    beginRendering();
    $("original-file").value = "";
  } catch (cause) {
    error(`Original copy was not replaced: ${cause.message}`);
  } finally {
    setBusy(false);
    $("original-import-submit").disabled = false;
    $("original-file").disabled = $("original-sample").disabled = false;
    $("original-sample-load").disabled = $("original-sample").options.length === 0;
  }
}

$("original-import-form").addEventListener("submit", event => {
  event.preventDefault();
  void importOriginal(() => {
    const file = $("original-file").files[0];
    if (!file) throw new Error("Choose a local .pet file.");
    return file;
  });
});
$("original-sample-load").addEventListener("click", () => {
  const id = $("original-sample").value;
  void importOriginal(async () => {
    const response = await fetch(`/api/pet-samples/${encodeURIComponent(id)}`);
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.error || "Could not load the local demo copy.");
    }
    return response.blob();
  });
});
document.addEventListener("visibilitychange", () => {
  clock.reset();
  if (document.hidden) {
    cancelActionRequest("Original action cancelled because the page was hidden; run it again while visible.");
    finishReplacementConfirmation(false);
    actionGeneration++;
    if (originalAudio) stopOriginalAction("Original audio stopped because the page was hidden.");
    release();
    save();
  }
});
window.addEventListener("pagehide", event => {
  cancelActionRequest("Original action cancelled because the page was hidden; run it again while visible.");
  gamePanelSession?.finish();
  fileLibrarySession?.finish();
  finishReplacementConfirmation(false);
  actionGeneration++;
  stopOriginalAction();
  release();
  if (!event.persisted) originalRenderer?.dispose();
  save();
});
initializeGameWindow();
loadPreferences();
void start();
