// Coordinates Babyz Reframed's classic options panels (Sound, Behavior, Keybind, Debug, Online),
// per-room Scene menu, structured General Options groups, Name Tags overlay, FPS/TPS readout,
// Backup Reminders, Voice Command Feedback toast, and Menu Bar visibility shortcut.
import {startBrowserBackupDownload} from "../shared/browser-back-up-now.js";
import {BROWSER_GAME_SPEED_STEPS, browserGameSpeedLabel} from "../shared/browser-game-speed-slider.js";
import {createBrowserMenuBarSwitch} from "../shared/browser-menu-bar-gear.js";
import {drawBrowserNameTags} from "../shared/browser-name-tags.js";
import {buildBabyzBehaviorPanel, createBabyzBehaviorSettings} from "./behavior-options.mjs";
import {hideMenu} from "./classic-menubar.mjs";
import {buildBabyzDebugPanel, createBabyzDebugController} from "./debug-options.mjs";
import {installBabyzSimulationClock} from "./game-speed.mjs";
import {buildBabyzKeybindPanel, createBabyzKeybindSettings} from "./keybind-options.mjs";
import {babyzPhotoStore, loadShared as defaultLoadShared} from "./photos.mjs";
import {createBabyzReports} from "./reports-page.mjs";
import {bindBabyzSceneMenu} from "./scene-options.mjs";
import {BABYZ_SOUND_CHANNELS, createBabyzSoundController} from "./sound-options.mjs";
import {
  BABYZ_BACKUP_REMINDERS_KEY,
  BABYZ_BACKUP_REMINDER_SESSION_KEY,
  BABYZ_NAME_TAGS_KEY,
  BABYZ_SKIP_INTRO_KEY,
  BABYZ_VOICE_FEEDBACK_KEY,
  babyzPreferenceStorage,
} from "./storage.mjs";
import {babyzTextureStore} from "./textures.mjs";

const BACKUP_INTERVAL_KEY = "babyz:backup-reminder-minutes";

function collectVisibleBabyNameTags(doc) {
  const section = doc?.querySelector?.("section.house-room:not([hidden])") ?? doc;
  const scene = section?.querySelector?.(".scene");
  if (!scene) return null;
  const firstSvg = scene.querySelector("svg[viewBox]");
  const vb = firstSvg?.viewBox?.baseVal;
  const logicalWidth = vb?.width > 0 ? vb.width : 1024;
  const logicalHeight = vb?.height > 0 ? vb.height : 768;

  const detail = {toyTargets: true, heads: true};
  const EventCtor = doc?.defaultView?.CustomEvent ?? CustomEvent;
  scene.dispatchEvent(new EventCtor("babyz-draw-order", {detail}));

  const activeName = doc?.getElementById?.("babyz-storage")?.dataset?.adoptionName ??
    doc?.getElementById?.("house-baby-name")?.textContent?.trim() ?? "";

  const tags = [];
  if (detail.babies instanceof Map && detail.babies.size) {
    for (const [svg, entry] of detail.babies.entries()) {
      const rect = entry?.rect;
      if (!Array.isArray(rect) || rect.length !== 4) continue;
      const label = svg?.getAttribute?.("aria-label")?.trim() || activeName;
      if (!label) continue;
      tags.push({
        name: label,
        x: (rect[0] + rect[2]) / 2,
        y: Math.min(rect[1], Number.isFinite(entry.headY) ? entry.headY : rect[1]),
        visible: true,
      });
    }
  } else if (Array.isArray(detail.rect) && detail.rect.length === 4 && activeName) {
    tags.push({
      name: activeName,
      x: (detail.rect[0] + detail.rect[2]) / 2,
      y: Math.min(detail.rect[1], Number.isFinite(detail.headY) ? detail.headY : detail.rect[1]),
      visible: true,
    });
  }
  return {scene, logicalWidth, logicalHeight, tags};
}

function createBabyzNameTagsController(doc, {storage = null, view = doc?.defaultView ?? globalThis} = {}) {
  let enabled = false;
  try {
    enabled = storage?.getItem?.(BABYZ_NAME_TAGS_KEY) === "true";
  } catch {
    enabled = false;
  }

  let canvas = null;
  let rafId = 0;

  function removeCanvas() {
    if (rafId && typeof view?.cancelAnimationFrame === "function") view.cancelAnimationFrame(rafId);
    rafId = 0;
    canvas?.remove();
    canvas = null;
  }

  function renderFrame() {
    rafId = 0;
    if (!enabled) return;
    const found = collectVisibleBabyNameTags(doc);
    if (!found || !found.tags.length) {
      if (canvas) canvas.hidden = true;
    } else {
      const {scene, logicalWidth, tags} = found;
      const rect = scene.getBoundingClientRect?.() ?? {width: logicalWidth, height: found.logicalHeight};
      if (rect.width > 0 && rect.height > 0) {
        const ratio = view?.devicePixelRatio || 1;
        const width = Math.max(1, Math.round(rect.width * ratio));
        const height = Math.max(1, Math.round(rect.height * ratio));
        const scale = width / logicalWidth;
        if (!canvas) {
          canvas = doc.createElement("canvas");
          canvas.dataset.nameTags = "true";
          canvas.setAttribute("aria-hidden", "true");
          Object.assign(canvas.style, {
            position: "absolute",
            inset: "0",
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            zIndex: "997",
          });
        }
        if (canvas.parentElement !== scene) scene.appendChild(canvas);
        canvas.hidden = false;
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        const ctx = canvas.getContext?.("2d");
        if (ctx) {
          ctx.clearRect(0, 0, width, height);
          drawBrowserNameTags(ctx, tags, {width, height, scale});
        }
      }
    }
    if (enabled && typeof view?.requestAnimationFrame === "function") {
      rafId = view.requestAnimationFrame(renderFrame);
    }
  }

  function set(value) {
    const next = Boolean(value);
    enabled = next;
    try {
      storage?.setItem?.(BABYZ_NAME_TAGS_KEY, String(next));
    } catch {
      // Keep session choice when storage throws.
    }
    if (next) {
      if (!rafId) renderFrame();
    } else {
      removeCanvas();
    }
  }

  if (enabled) renderFrame();
  return Object.freeze({
    get enabled() { return enabled; },
    set,
    renderNow: renderFrame,
    dispose: removeCanvas,
  });
}

function createBabyzVoiceToast(doc, {storage = null, view = doc?.defaultView ?? globalThis} = {}) {
  let enabled = false;
  try {
    enabled = storage?.getItem?.(BABYZ_VOICE_FEEDBACK_KEY) === "true";
  } catch {
    enabled = false;
  }
  let element = null;
  let timer = 0;

  function hide() {
    view?.clearTimeout?.(timer);
    timer = 0;
    element?.remove();
    element = null;
  }

  function show(text) {
    if (!enabled || !text) return;
    const container = doc?.getElementById?.("babyz-house") ?? doc?.body;
    if (!container) return;
    view?.clearTimeout?.(timer);
    if (!element) {
      element = doc.createElement("div");
      element.dataset.voiceFeedback = "true";
      element.setAttribute("role", "status");
      Object.assign(element.style, {
        position: "absolute",
        left: "50%",
        top: "30px",
        transform: "translateX(-50%)",
        zIndex: "999",
        pointerEvents: "none",
        maxWidth: "90%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        padding: "3px 10px",
        background: "rgba(0, 0, 0, 0.72)",
        color: "#fff",
        font: "13px Tahoma, sans-serif",
        borderRadius: "3px",
      });
      container.appendChild(element);
    }
    element.textContent = text;
    element.style.transition = "none";
    element.style.opacity = "1";
    if (typeof view?.setTimeout === "function") {
      timer = view.setTimeout(() => {
        if (!element) return;
        element.style.transition = "opacity 400ms";
        element.style.opacity = "0";
        timer = view.setTimeout(hide, 400);
      }, 1600);
    }
  }

  doc?.addEventListener?.("babyz-voice-feedback", event => {
    const line = event?.detail?.text;
    if (typeof line === "string" && line.trim()) show(line.trim());
  });

  return Object.freeze({
    get enabled() { return enabled; },
    set(value) {
      enabled = Boolean(value);
      try {
        storage?.setItem?.(BABYZ_VOICE_FEEDBACK_KEY, String(enabled));
      } catch {
        // Keep session voice feedback setting when storage throws.
      }
      if (!enabled) hide();
    },
    show,
    hide,
  });
}

export function bindBabyzMenuBarShortcut(doc, {
  bar = doc?.getElementById?.("house-toolbar"),
  house = doc?.getElementById?.("babyz-house"),
  storage = null,
  keybinds,
  closeMenus = () => {},
} = {}) {
  if (!bar) return null;
  const prefStorage = babyzPreferenceStorage(storage);
  const menuSwitch = createBrowserMenuBarSwitch(bar, {
    storage: prefStorage,
    close: closeMenus,
    shown(visible) {
      if (!house) return;
      if (visible) house.removeAttribute?.("data-toolbar-hidden");
      else house.setAttribute?.("data-toolbar-hidden", "true");
    },
  });
  menuSwitch.show(menuSwitch.kept);

  doc?.addEventListener?.("keydown", event => {
    if (event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    if (!keybinds.matches("menu", event)) return;
    const target = event.target;
    if (target?.closest?.(
      'input, textarea, select, button, [contenteditable]:not([contenteditable="false"]), dialog[open], [aria-modal="true"], [role="menu"]',
    )) {
      return;
    }
    if (doc.querySelector?.("dialog[open], [aria-modal='true'], :popover-open, [data-menu-open='true']")) return;
    event.preventDefault();
    const actuallyVisible = !(house?.hasAttribute?.("data-toolbar-hidden") || bar.hidden || bar.style?.display === "none");
    if (menuSwitch.visible !== actuallyVisible) menuSwitch.show(actuallyVisible);
    menuSwitch.toggle(true);
  });

  return menuSwitch;
}

function syncGeneralOptionsFieldsets(form) {
  for (const group of form?.querySelectorAll?.("fieldset") ?? []) {
    const controls = Array.from(group.querySelectorAll("input, select, button")).filter(node => {
      if (node.hidden) return false;
      const hiddenAncestor = node.closest("[hidden]");
      return !hiddenAncestor || !group.contains(hiddenAncestor);
    });
    group.hidden = controls.length === 0;
  }
}

export async function mountBabyzOptionsParity(doc, {
  view = doc?.defaultView ?? globalThis,
  load = defaultLoadShared,
  storage = null,
  session = null,
  indexedDB = view?.indexedDB ?? null,
  fetch: fetchImpl = (...args) => view.fetch(...args),
  reload = () => view.location.reload(),
  confirm = message => view.confirm(message),
  download = file => startBrowserBackupDownload(view, file, true),
  closeMenus = () => {},
  syncMenubar = () => {},
  notice = null,
} = {}) {
  const house = doc?.getElementById?.("babyz-house");
  if (!house) return null;

  const houseFirst = doc.getElementById("babyz-restore-file")?.dataset?.houseFirst || undefined;
  const sim = installBabyzSimulationClock(doc, view);
  const soundController = doc.babyzSoundController ?? createBabyzSoundController(doc, storage);
  doc.babyzSoundController = soundController;

  const keybinds = doc.babyzKeybinds ?? createBabyzKeybindSettings({storage, doc});
  const behavior = doc.babyzBehaviorSettings ?? createBabyzBehaviorSettings({storage, doc});
  const menuBarSwitch = bindBabyzMenuBarShortcut(doc, {storage, keybinds, closeMenus});

  // Bind the Scene menu synchronously so per-room datasets and menu items exist before first tick.
  let translate = key => key;
  const sceneMenu = bindBabyzSceneMenu(doc, {
    storage,
    t: key => translate(key),
    hideMenu,
  });

  const [
    {createBrowserI18n},
    {createBrowserOptionsPanels, browserLatestWrites},
    {createBrowserRateOverlay, createBrowserRateOverlaySetting},
    {createBrowserBackupReminder, createBackupReminderInterval},
  ] = await Promise.all([
    load("browser-i18n.js"),
    load("browser-options-panels.js"),
    load("browser-rate-overlay.js"),
    load("browser-backup-reminder.js"),
  ]);

  const i18n = createBrowserI18n();
  const {t} = i18n;
  translate = t;
  sceneMenu.retranslate();
  const prefStorage = babyzPreferenceStorage(storage);

  // FPS / TPS rate overlay in #house-toolbar.
  const rateSetting = createBrowserRateOverlaySetting({storage: prefStorage});
  let presentedFrames = 0;
  let frameRaf = 0;
  const stepFrames = () => {
    presentedFrames++;
    if (rateSetting.enabled && typeof view?.requestAnimationFrame === "function") {
      frameRaf = view.requestAnimationFrame(stepFrames);
    } else {
      frameRaf = 0;
    }
  };
  const toolbar = doc.getElementById("house-toolbar");
  const rateOverlay = toolbar
    ? createBrowserRateOverlay({
        container: house,
        menuBar: () => doc.getElementById("house-toolbar"),
        counters: () => ({frames: presentedFrames, ticks: sim.control.tick}),
        i18n,
      })
    : null;
  const syncRateOverlay = on => {
    if (on) {
      if (!frameRaf && typeof view?.requestAnimationFrame === "function") {
        frameRaf = view.requestAnimationFrame(stepFrames);
      }
      rateOverlay?.start();
    } else {
      if (frameRaf && typeof view?.cancelAnimationFrame === "function") view.cancelAnimationFrame(frameRaf);
      frameRaf = 0;
      rateOverlay?.stop();
    }
  };
  rateSetting.subscribe(syncRateOverlay);
  syncRateOverlay(rateSetting.enabled);

  // Name Tags and Voice Command Feedback overlays.
  const nameTags = createBabyzNameTagsController(doc, {storage, view});
  const voiceToast = createBabyzVoiceToast(doc, {storage, view});

  // Backup Reminders.
  let reminderEnabled = true;
  try {
    reminderEnabled = storage?.getItem?.(BABYZ_BACKUP_REMINDERS_KEY) !== "false";
  } catch {
    reminderEnabled = true;
  }
  const reminderListeners = new Set();
  const reminderSetting = Object.freeze({
    get enabled() { return reminderEnabled; },
    set(value) {
      const next = Boolean(value);
      if (next === reminderEnabled) return;
      reminderEnabled = next;
      try {
        storage?.setItem?.(BABYZ_BACKUP_REMINDERS_KEY, String(next));
      } catch {
        // Keep session value when storage throws.
      }
      for (const fn of [...reminderListeners]) fn(next);
    },
    subscribe(fn) {
      reminderListeners.add(fn);
      return () => reminderListeners.delete(fn);
    },
  });
  const reminderInterval = createBackupReminderInterval({storage, key: BACKUP_INTERVAL_KEY});
  const makeBackup = async () => {
    const {exportBabyzBackup} = await import("./backup.mjs");
    const canKeepPhotos = Boolean(indexedDB);
    const photos = canKeepPhotos ? babyzPhotoStore({indexedDB, load}) : null;
    const textures = canKeepPhotos ? babyzTextureStore({indexedDB, load}) : null;
    const result = await exportBabyzBackup({storage, photos, textures, houseFirst});
    return {file: result.file, summary: "Babyz backup"};
  };
  const backupReminder = createBrowserBackupReminder({
    container: house,
    i18n,
    setting: reminderSetting,
    interval: reminderInterval,
    backup: makeBackup,
    allowed: () => Boolean(storage),
    sentence: "babyz.backup.reminder",
    download,
    storage,
    startedKey: BABYZ_BACKUP_REMINDER_SESSION_KEY,
  });
  backupReminder.begin();
  const reminderTimer = typeof view?.setInterval === "function"
    ? view.setInterval(() => backupReminder.sample(), 30000)
    : 0;
  doc.addEventListener("babyz-backup-downloaded", () => backupReminder.restart());

  // Online Options & Crash/Bug Reports.
  const reports = await createBabyzReports(doc, {
    i18n,
    load,
    win: view,
    storage,
    indexedDB,
    houseFirst,
    area: house,
    fetch: fetchImpl,
    notice,
  });
  reports.bindMenuRows({changed: syncMenubar});

  // Classic Options Panels (Sound, Behavior, Keybind, Debug).
  let panels = null;
  const debugController = createBabyzDebugController({
    doc,
    storage,
    session,
    indexedDB,
    houseFirst,
    simControl: sim.control,
    soundController: () => soundController,
    onBackupReminder: () => backupReminder.open(),
    closePanels: () => panels?.close(),
    confirm,
    reload,
    i18n,
  });

  panels = createBrowserOptionsPanels({
    container: house,
    sound: soundController.sound,
    soundChannels: BABYZ_SOUND_CHANNELS,
    panels: {
      behavior: buildBabyzBehaviorPanel({behavior, i18n, browserLatestWrites}),
      keybind: buildBabyzKeybindPanel({keybinds, t}),
      debug: buildBabyzDebugPanel({debug: debugController, i18n}),
    },
    i18n,
  });

  const panelButtons = [
    ["babyz-sound-options", "sound"],
    ["babyz-behavior-options", "behavior"],
    ["babyz-keybind-options", "keybind"],
    ["babyz-debug-options", "debug"],
  ];
  for (const [buttonId, kind] of panelButtons) {
    const btn = doc.getElementById(buttonId);
    btn?.addEventListener("click", () => {
      hideMenu(doc.getElementById("house-settings"));
      void panels.open(kind);
    });
  }

  // Structured General Options wiring (Gameplay, Help, Camera, Display, Intro, Backups, Choose A ToyChest).
  const form = doc.getElementById("house-options-form");
  if (form) {
    const speedHost = doc.getElementById("house-options-speed");
    let selectedSpeed = sim.control.rate;
    let populateSpeed = () => {};
    if (speedHost) {
      speedHost.textContent = "";
      const row = doc.createElement("label");
      row.className = "house-speed-row";
      const titleSpan = doc.createElement("span");
      titleSpan.textContent = t("menu.speed.title");
      const slider = doc.createElement("input");
      slider.type = "range";
      slider.id = "house-game-speed";
      slider.min = "0";
      slider.max = String((BROWSER_GAME_SPEED_STEPS.length - 1) / 2);
      slider.step = "0.5";
      slider.setAttribute("aria-label", t("menu.speed.title"));
      const readout = doc.createElement("span");
      readout.id = "house-game-speed-value";
      const updateReadout = (applyLive = false) => {
        selectedSpeed = BROWSER_GAME_SPEED_STEPS[Math.round(Number(slider.value) * 2)] ?? 1;
        const text = browserGameSpeedLabel(selectedSpeed, t);
        readout.textContent = text;
        slider.setAttribute("aria-valuetext", text);
        if (applyLive) sim.control.setRate(selectedSpeed);
      };
      slider.addEventListener("input", () => updateReadout(true));
      slider.addEventListener("change", () => updateReadout(true));
      populateSpeed = () => {
        const current = sim.control.paused ? 0 : sim.control.rate;
        const index = BROWSER_GAME_SPEED_STEPS.indexOf(current);
        slider.value = String((index >= 0 ? index : 2) / 2);
        updateReadout(false);
      };
      row.append(titleSpan, slider, readout);
      speedHost.appendChild(row);
    }

    const nameTagsBox = doc.getElementById("house-name-tags");
    const voiceFeedbackBox = doc.getElementById("house-voice-feedback");
    const voiceFeedbackRow = doc.getElementById("house-voice-feedback-row");
    const fpsOverlayBox = doc.getElementById("house-fps-overlay");
    const skipIntroBox = doc.getElementById("house-skip-intro");
    const backupRemindersBox = doc.getElementById("house-backup-reminders");
    const desktop = view?.__REFRAMED_DESKTOP__ === true;

    const readSkipIntro = () => {
      try {
        const saved = storage?.getItem?.(BABYZ_SKIP_INTRO_KEY);
        if (saved === "true") return true;
        if (saved === "false") return false;
      } catch {
        // Fall through to platform default.
      }
      return desktop;
    };
    const writeSkipIntro = checked => {
      try {
        storage?.setItem?.(BABYZ_SKIP_INTRO_KEY, String(Boolean(checked)));
      } catch {
        // Keep session preference if storage is read-only.
      }
    };

    let openingSnapshot = null;

    nameTagsBox?.addEventListener("change", () => nameTags.set(nameTagsBox.checked));
    voiceFeedbackBox?.addEventListener("change", () => {
      if (!voiceFeedbackRow?.hidden) voiceToast.set(voiceFeedbackBox.checked);
    });
    fpsOverlayBox?.addEventListener("change", () => rateSetting.set(fpsOverlayBox.checked));
    skipIntroBox?.addEventListener("change", () => writeSkipIntro(skipIntroBox.checked));
    backupRemindersBox?.addEventListener("change", () => reminderSetting.set(backupRemindersBox.checked));

    form.addEventListener("babyz-options-open", () => {
      let rawSkipIntro = null;
      try {
        rawSkipIntro = storage?.getItem?.(BABYZ_SKIP_INTRO_KEY) ?? null;
      } catch {
        rawSkipIntro = null;
      }
      openingSnapshot = {
        speed: sim.control.paused ? 0 : sim.control.rate,
        nameTags: nameTags.enabled,
        voiceFeedback: voiceToast.enabled,
        fpsOverlay: rateSetting.enabled,
        skipIntro: rawSkipIntro,
        skipIntroChecked: readSkipIntro(),
        backupReminders: reminderSetting.enabled,
      };
      populateSpeed();
      if (nameTagsBox) nameTagsBox.checked = nameTags.enabled;
      if (voiceFeedbackRow) voiceFeedbackRow.hidden = !doc.getElementById("babyz-voice-words");
      if (voiceFeedbackBox) voiceFeedbackBox.checked = voiceToast.enabled;
      if (fpsOverlayBox) fpsOverlayBox.checked = rateSetting.enabled;
      if (skipIntroBox) skipIntroBox.checked = openingSnapshot.skipIntroChecked;
      if (backupRemindersBox) backupRemindersBox.checked = reminderSetting.enabled;
      syncGeneralOptionsFieldsets(form);
    });

    form.addEventListener("babyz-options-cancel", () => {
      if (!openingSnapshot) return;
      sim.control.setRate(openingSnapshot.speed);
      nameTags.set(openingSnapshot.nameTags);
      if (!voiceFeedbackRow?.hidden) voiceToast.set(openingSnapshot.voiceFeedback);
      rateSetting.set(openingSnapshot.fpsOverlay);
      try {
        if (openingSnapshot.skipIntro === null) storage?.removeItem?.(BABYZ_SKIP_INTRO_KEY);
        else storage?.setItem?.(BABYZ_SKIP_INTRO_KEY, openingSnapshot.skipIntro);
      } catch {
        // Ignore read-only storage on rollback.
      }
      reminderSetting.set(openingSnapshot.backupReminders);
      populateSpeed();
      if (nameTagsBox) nameTagsBox.checked = openingSnapshot.nameTags;
      if (voiceFeedbackBox) voiceFeedbackBox.checked = openingSnapshot.voiceFeedback;
      if (fpsOverlayBox) fpsOverlayBox.checked = openingSnapshot.fpsOverlay;
      if (skipIntroBox) skipIntroBox.checked = openingSnapshot.skipIntroChecked;
      if (backupRemindersBox) backupRemindersBox.checked = openingSnapshot.backupReminders;
    });

    form.addEventListener("submit", () => {
      sim.control.setRate(selectedSpeed);
      if (nameTagsBox) nameTags.set(nameTagsBox.checked);
      if (voiceFeedbackBox && !voiceFeedbackRow?.hidden) voiceToast.set(voiceFeedbackBox.checked);
      if (fpsOverlayBox) rateSetting.set(fpsOverlayBox.checked);
      if (skipIntroBox && openingSnapshot && skipIntroBox.checked !== openingSnapshot.skipIntroChecked) {
        writeSkipIntro(skipIntroBox.checked);
      }
      if (backupRemindersBox) reminderSetting.set(backupRemindersBox.checked);
    });
  }

  syncMenubar();

  return Object.freeze({
    sim,
    soundController,
    keybinds,
    behavior,
    sceneMenu,
    nameTags,
    voiceToast,
    rateSetting,
    backupReminder,
    reports,
    panels,
    debugController,
    menuBarSwitch,
    dispose() {
      if (reminderTimer) view?.clearInterval?.(reminderTimer);
      syncRateOverlay(false);
      nameTags.dispose();
      voiceToast.hide();
      backupReminder.close();
      panels.dispose();
      debugController.dispose();
    },
  });
}
