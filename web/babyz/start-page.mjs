// Start page and lazy house loader for Babyz Reframed, using the same frame, Run button, loading indicator and idle
// File menu pattern as Petz Reframed and Oddballz Reframed (shared/browser-game-page.js).
import {startBrowserBackupDownload} from "../shared/browser-back-up-now.js";
import {browserOptionsKept, createBrowserGameFrame, createBrowserGameStatus, suppressBrowserContextMenu} from "../shared/browser-game-page.js";
import {BABYZ_LOADING_TIPS} from "../shared/browser-loading-tips.js";
import {BABYZ_LOADING_PICTURE_KEY, LOADING_SCREEN_FOLDER, readSelectedLoadingScreen} from "../shared/browser-loading-picture.js";
import {openBabyzBundle} from "./bundle.mjs";
import {babyzCaseSkinStore} from "./case-skins.mjs";
import {bindClassicMenubar, hideMenu} from "./classic-menubar.mjs";
import {babyzPhotoStore, bindBabyzPhotoLibrary, loadShared as defaultLoadShared} from "./photos.mjs";
import {hydrateBabyLiveFormFromBundle} from "./raw-poses.mjs";
import {babyzEntries} from "./storage.mjs";
import {babyzTextureStore} from "./textures.mjs";

export const AUTO_START_KEY = "babyz:auto-start";
const NOTICE_KEY = "babyz:restore-notice";
const STORAGE_PROBE_KEY = "babyz:storage-probe";
const IDLE_FILE_IDS = new Set([
  "babyz-local-files-open",
  "babyz-photos-open",
  "babyz-back-up",
  "babyz-restore",
  "babyz-restore-file",
]);
const IDLE_SETTINGS_IDS = new Set(["babyz-online-options"]);

function babyzPreferenceStorage(storage) {
  if (!storage) return null;
  const keyOf = key => "babyz." + key;
  return {
    getItem: key => storage.getItem(keyOf(key)),
    setItem: (key, value) => storage.setItem(keyOf(key), value),
    removeItem: key => storage.removeItem(keyOf(key)),
  };
}

function startText(key) {
  return key === "action.run" ? "Run" : key;
}

function wakeAudio(view) {
  try {
    const AudioCtx = view?.AudioContext ?? view?.webkitAudioContext;
    if (!AudioCtx) return;
    const context = new AudioCtx();
    void context.resume?.();
    void context.close?.();
  } catch {
    // AudioContext can be absent or blocked in headless checks.
  }
}

function loadStylesheet(doc, href) {
  const resolved = new URL(href, doc.baseURI).href;
  for (const existing of doc.querySelectorAll('link[rel="stylesheet"]')) {
    if (existing.href === resolved) return Promise.resolve();
  }
  return new Promise(resolve => {
    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    const done = () => resolve();
    link.addEventListener("load", done, {once: true});
    link.addEventListener("error", done, {once: true});
    doc.head.append(link);
  });
}

function loadClassicScript(doc, src) {
  return new Promise((resolve, reject) => {
    const script = doc.createElement("script");
    script.src = src;
    script.addEventListener("load", () => resolve(), {once: true});
    script.addEventListener("error", () => reject(new Error(`Could not load ${src}`)), {once: true});
    doc.body.append(script);
  });
}

async function readPayload(response, totalBytes, onProgress) {
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  if (typeof response.body?.getReader !== "function") {
    const text = await response.text();
    onProgress(text.length, totalBytes);
    return JSON.parse(text);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    loaded += value.byteLength;
    chunks.push(decoder.decode(value, {stream: true}));
    onProgress(loaded, totalBytes);
  }
  chunks.push(decoder.decode());
  return JSON.parse(chunks.join(""));
}

function backupSummary(result) {
  const parts = [];
  if (result.babies) parts.push(result.babies === 1 ? "1 baby" : `${result.babies} babies`);
  if (result.settings) parts.push("rooms");
  if (result.photos) parts.push(result.photos === 1 ? "1 photo" : `${result.photos} photos`);
  if (result.textures) parts.push(result.textures === 1 ? "1 texture" : `${result.textures} textures`);
  if (result.skins) parts.push(result.skins === 1 ? "1 Case skin" : `${result.skins} Case skins`);
  if (result.splashes) parts.push(result.splashes === 1 ? "1 loading screen" : `${result.splashes} loading screens`);
  return parts.length ? `Backed up ${parts.join(", ")}.` : "Backed up Babyz.";
}

function restoreSummary(counts) {
  const parts = [];
  if (counts.babies) parts.push(counts.babies === 1 ? "1 baby" : `${counts.babies} babies`);
  if (counts.settings) parts.push("rooms");
  if (counts.photos) parts.push(counts.photos === 1 ? "1 photo" : `${counts.photos} photos`);
  if (counts.textures) parts.push(counts.textures === 1 ? "1 texture" : `${counts.textures} textures`);
  if (counts.skins) parts.push(counts.skins === 1 ? "1 Case skin" : `${counts.skins} Case skins`);
  if (counts.splashes) parts.push(counts.splashes === 1 ? "1 loading screen" : `${counts.splashes} loading screens`);
  return parts.length ? `Restored ${parts.join(", ")}.` : "Restored Babyz backup.";
}

function buildIdleBar(doc, {canKeepPhotos, canManageFiles, canShowOnline, canShowOptions = canShowOnline, hasStorage}) {
  const bar = doc.createElement("header");
  bar.id = "house-toolbar";
  bar.dataset.idleBar = "true";
  const nav = doc.createElement("nav");
  nav.setAttribute("aria-label", "Game");

  const heading = (target, text, hidden = false) => {
    const button = doc.createElement("button");
    button.type = "button";
    button.setAttribute("popovertarget", target);
    button.textContent = text;
    if (hidden) button.hidden = true;
    nav.append(button);
    return button;
  };

  heading("house-files", "File");
  const optionsHeading = heading("house-settings", "Options", !canShowOptions);
  heading("house-web-menu", "Web");
  bar.append(nav);

  const menu = (id, label) => {
    const node = doc.createElement("div");
    node.id = id;
    node.setAttribute("popover", "");
    node.className = "house-menu";
    node.setAttribute("role", "menu");
    node.setAttribute("aria-label", label);
    return node;
  };

  const files = menu("house-files", "File");
  const localFilesBtn = doc.createElement("button");
  localFilesBtn.type = "button";
  localFilesBtn.id = "babyz-local-files-open";
  localFilesBtn.setAttribute("aria-haspopup", "dialog");
  localFilesBtn.textContent = "File Manager...";
  localFilesBtn.hidden = !canManageFiles;

  const photosBtn = doc.createElement("button");
  photosBtn.type = "button";
  photosBtn.id = "babyz-photos-open";
  photosBtn.setAttribute("aria-haspopup", "dialog");
  photosBtn.setAttribute("aria-controls", "babyz-photos");
  photosBtn.textContent = "Picture Gallery...";
  photosBtn.hidden = !canKeepPhotos;

  const backUpBtn = doc.createElement("button");
  backUpBtn.type = "button";
  backUpBtn.id = "babyz-back-up";
  backUpBtn.textContent = "Back Up...";
  backUpBtn.disabled = !hasStorage;

  const restoreBtn = doc.createElement("button");
  restoreBtn.type = "button";
  restoreBtn.id = "babyz-restore";
  restoreBtn.textContent = "Restore...";
  restoreBtn.disabled = !hasStorage;

  const restoreFile = doc.createElement("input");
  restoreFile.type = "file";
  restoreFile.id = "babyz-restore-file";
  restoreFile.accept = ".zip,application/zip";
  restoreFile.hidden = true;

  files.append(localFilesBtn, photosBtn, backUpBtn, restoreBtn, restoreFile);

  const settings = menu("house-settings", "Options");
  let onlineBtn = null;
  if (canShowOnline) {
    onlineBtn = doc.createElement("button");
    onlineBtn.type = "button";
    onlineBtn.id = "babyz-online-options";
    onlineBtn.setAttribute("role", "menuitem");
    onlineBtn.textContent = "Online Options...";
    settings.append(onlineBtn);
  }
  const web = menu("house-web-menu", "Web");

  const photosDialog = doc.createElement("dialog");
  photosDialog.id = "babyz-photos";
  photosDialog.setAttribute("aria-label", "Picture Gallery");
  const photosStatus = doc.createElement("p");
  photosStatus.id = "babyz-photos-status";
  photosStatus.setAttribute("role", "status");
  const photosClose = doc.createElement("button");
  photosClose.type = "button";
  photosClose.id = "babyz-photos-close";
  photosClose.textContent = "Close";
  photosClose.hidden = true;
  photosDialog.append(photosStatus, photosClose);

  return {
    bar,
    optionsHeading,
    files,
    settings,
    web,
    localFilesBtn,
    photosBtn,
    backUpBtn,
    restoreBtn,
    restoreFile,
    onlineBtn,
    photosDialog,
  };
}

export function mountBabyzStartPage(doc, {
  view = doc?.defaultView ?? globalThis,
  fetch: fetchImpl = (...args) => view.fetch(...args),
  importModule = url => import(url),
  loadBackup = () => import("./backup.mjs"),
  loadLocalFiles = () => import("./local-files.mjs"),
  loadShared,
  unpackBundlePicture,
  getStorage = () => view.localStorage,
  getSession = () => view.sessionStorage,
  getIndexedDB = () => view.indexedDB ?? null,
  reload = () => view.location.reload(),
  download = file => startBrowserBackupDownload(view, file, true),
  confirm = message => view.confirm(message),
  autoStart: requestedAutoStart = false,
} = {}) {
  const marker = doc?.getElementById?.("babyz-start");
  if (!marker) return null;

  const payloadUrl = marker.dataset.payload;
  const payloadBytes = Number(marker.dataset.payloadBytes) || 0;
  const initialBundleRoute = marker.dataset.babyzBundle || "";
  const icon = marker.dataset.icon || doc.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href") ||
    "/babyz/icons/icon-192.png";
  const [roomW, roomH] = (marker.dataset.roomSize || "1024,768").split(",").map(Number);
  const houseFirst = marker.dataset.houseFirst || undefined;
  const paletteData = marker.dataset.palette || "";

  let storage = null;
  try {
    storage = getStorage();
    void storage.length;
  } catch {
    storage = null;
  }
  let session = null;
  try {
    session = getSession();
  } catch {
    session = null;
  }

  let continuing = false;
  try {
    if (session?.getItem(AUTO_START_KEY) === "1") {
      continuing = true;
      session.removeItem(AUTO_START_KEY);
    }
  } catch {
    continuing = false;
  }
  if (doc.documentElement?.dataset) {
    if (continuing) doc.documentElement.dataset.babyzContinuing = "true";
    else delete doc.documentElement.dataset.babyzContinuing;
  }
  const desktop = view.__REFRAMED_DESKTOP__ === true;
  if (desktop && doc.documentElement?.dataset) {
    doc.documentElement.dataset.reframedDesktop = "true";
  }
  const autoStart = Boolean(requestedAutoStart || desktop || continuing);

  const protocol = doc.location?.protocol ?? "";
  const hosted = protocol === "http:" || protocol === "https:";
  const indexedDB = hosted ? getIndexedDB() : null;
  const canKeepPhotos = Boolean(indexedDB);
  const canManageFiles = canKeepPhotos && Boolean(paletteData);
  const canShowOnline = hosted && !desktop;

  const host = doc.createElement("div");
  host.id = "babyz-start-host";
  if (roomW > 0 && roomH > 0) {
    host.style.setProperty("--room-aspect", `${roomW} / ${roomH}`);
    host.style.setProperty("--room-w", String(roomW));
    host.style.setProperty("--room-h", String(roomH));
  }

  let paletteNode = null;
  if (canManageFiles) {
    paletteNode = doc.createElement("div");
    paletteNode.id = "babyz-photo-palette";
    paletteNode.hidden = true;
    paletteNode.dataset.palette = paletteData;
    host.append(paletteNode);
  }

  let phase = "idle";
  let idleBusy = false;
  let startKeeper = null;
  const closeStartKeeper = () => {
    startKeeper?.close?.();
    startKeeper = null;
  };

  const selectedLoadingPicture = hosted ? readSelectedLoadingScreen(storage, BABYZ_LOADING_PICTURE_KEY) : null;
  const customLoading = selectedLoadingPicture && indexedDB
    ? {
        game: "babyz",
        name: selectedLoadingPicture,
        async loadBytes(name) {
          const store = await babyzTextureStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}).open({create: false});
          if (!store) return null;
          try {
            const file = await store.read(LOADING_SCREEN_FOLDER + "\\" + name.toLowerCase());
            return file?.bytes ?? null;
          } finally {
            store.close();
          }
        },
      }
    : null;

  const frame = createBrowserGameFrame(doc, {
    t: startText,
    gameLabel: "Babyz Reframed",
    icon,
    fill: true,
    loadingPicture: hosted ? "/babyz/loading.jxl" : null,
    loadingTips: BABYZ_LOADING_TIPS,
    loadingTipStorage: storage,
    loadingTipKey: "babyz:splash-tip-index",
    customLoading,
    loadPictureKeeper: hosted
      ? async () => {
          if (continuing || phase === "playing") {
            throw new DOMException("Start screen already closed.", "AbortError");
          }
          const mod = await (loadShared ?? defaultLoadShared)("browser-picture-keep.js");
          if (phase === "playing") {
            throw new DOMException("Start screen already closed.", "AbortError");
          }
          if (typeof mod.createBrowserPictureKeeper === "function") {
            startKeeper ??= mod.createBrowserPictureKeeper();
            return startKeeper;
          }
          return mod.browserPictureKeeper();
        }
      : null,
  });
  const {page, viewport, overlay, start, progress, label, setLoading} = frame;
  page.append(viewport);
  host.append(page);

  const statusNode = doc.createElement("p");
  statusNode.hidden = true;
  const gameStatus = createBrowserGameStatus({status: statusNode, viewport});
  gameStatus.hide();

  const idle = buildIdleBar(doc, {
    canKeepPhotos,
    canManageFiles,
    canShowOnline,
    canShowOptions: canShowOnline || desktop,
    hasStorage: Boolean(storage),
  });
  viewport.append(idle.bar, idle.files, idle.settings, idle.web);
  host.append(idle.photosDialog);
  doc.body.append(host);

  // Keep Options visible on desktop builds from initial render and reveal it on web builds when Online Options exists.
  let settingsObserver = null;
  const syncIdleOptions = () => {
    idle.optionsHeading.hidden = !desktop && !Array.from(idle.settings.children).some(node => node.tagName === "BUTTON" && !node.hidden);
  };
  syncIdleOptions();
  if (typeof view?.MutationObserver === "function") {
    settingsObserver = new view.MutationObserver(syncIdleOptions);
    settingsObserver.observe(idle.settings, {childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"]});
  }

  const menubar = bindClassicMenubar(doc, {view, bar: idle.bar, includeGames: false, idle: true});

  let localFilesBound = null, localFilesPending = null, localFilesWantOpen = false;
  let onlinePanel = null, onlineWantOpen = false;

  const closeIdlePanels = (except = null) => {
    if (except !== "local-files") {
      localFilesWantOpen = false;
      localFilesBound?.close?.();
    }
    if (except !== "photos" && idle.photosDialog.open) idle.photosDialog.close();
    if (except !== "online") {
      onlineWantOpen = false;
      void onlinePanel?.then(panel => panel?.close?.());
    }
  };

  if (canManageFiles) {
    idle.localFilesBtn.addEventListener("click", () => {
      if (phase !== "idle" || idleBusy) return;
      hideMenu(idle.files);
      closeIdlePanels("local-files");
      localFilesWantOpen = true;
      if (localFilesBound) return;
      if (localFilesPending) return;
      localFilesPending = loadLocalFiles().then(
        ({bindBabyzLocalFiles}) => {
          localFilesBound = bindBabyzLocalFiles(doc, {
            storage,
            indexedDB,
            load: loadShared ?? defaultLoadShared,
            download,
            say: text => gameStatus.show(text, "alert"),
            books: true,
            textures: true,
            skins: true,
            opener: idle.localFilesBtn,
            layerZIndex: "10000",
            confirm,
          });
          if (localFilesWantOpen && phase === "idle") localFilesBound?.open?.();
        },
        error => {
          localFilesPending = null;
          gameStatus.show("File Manager could not be opened: " + (error?.message ?? String(error)), "alert");
        },
      );
    }, {capture: true});
  }

  if (idle.onlineBtn) {
    idle.onlineBtn.addEventListener("click", () => {
      if (phase !== "idle" || idleBusy) return;
      hideMenu(idle.settings);
      closeIdlePanels("online");
      onlineWantOpen = true;
      const load = loadShared ?? defaultLoadShared;
      onlinePanel ??= Promise.all([load("browser-online-options.js"), load("browser-i18n.js")])
        .then(([{createBrowserOnlineOptions, createBrowserReportSetting, PUBLIC_REHOME_ORIGIN}, {createBrowserI18n}]) => {
          const i18n = createBrowserI18n();
          const reports = createBrowserReportSetting({
            storage: babyzPreferenceStorage(storage),
            defaultServer: view.location?.origin || PUBLIC_REHOME_ORIGIN,
            desktop: false,
            i18n,
          });
          return createBrowserOnlineOptions({container: viewport, i18n, reports});
        })
        .catch(error => {
          onlinePanel = null;
          gameStatus.show(error?.message ?? String(error), "alert");
          return null;
        });
      void onlinePanel.then(panel => {
        if (onlineWantOpen && phase === "idle") panel?.open("online");
      });
    });
  }

  if (canKeepPhotos) {
    idle.photosBtn.addEventListener("click", () => {
      if (phase !== "idle" || idleBusy) return;
      hideMenu(idle.files);
      closeIdlePanels("photos");
    }, {capture: true});
    bindBabyzPhotoLibrary(doc, {
      storage,
      indexedDB,
      say: text => gameStatus.show(text, "alert"),
      ...(loadShared ? {load: loadShared} : {}),
    });
  }

  const syncControls = () => {
    start.hidden = phase !== "idle";
    start.disabled = phase !== "idle" || idleBusy;
    overlay.style.display = start.hidden && progress.hidden ? "none" : "flex";
    const lockFiles = phase !== "idle" || idleBusy || !storage;
    idle.backUpBtn.disabled = lockFiles;
    idle.restoreBtn.disabled = lockFiles;
    if (canManageFiles) idle.localFilesBtn.disabled = phase !== "idle" || idleBusy;
    if (canKeepPhotos) idle.photosBtn.disabled = phase !== "idle" || idleBusy;
    if (idle.onlineBtn) idle.onlineBtn.disabled = phase !== "idle" || idleBusy;
  };

  const showProgress = (text, fraction = null) => {
    setLoading(text, {splash: hosted, fraction});
    syncControls();
  };

  idle.backUpBtn.addEventListener("click", async () => {
    if (phase !== "idle" || idleBusy || !storage) return;
    closeIdlePanels("backup");
    idleBusy = true;
    syncControls();
    try {
      const {exportBabyzBackup} = await loadBackup();
      const photos = canKeepPhotos ? babyzPhotoStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}) : null;
      const textures = canKeepPhotos ? babyzTextureStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}) : null;
      const skins = canKeepPhotos ? babyzCaseSkinStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}) : null;
      const result = await exportBabyzBackup({storage, photos, textures, skins, houseFirst});
      download(result.file);
      gameStatus.show(backupSummary(result), "status", {duration: 6000});
    } catch (error) {
      gameStatus.show(error?.message ?? String(error), "alert");
    } finally {
      idleBusy = false;
      syncControls();
    }
  });

  idle.restoreBtn.addEventListener("click", () => {
    if (phase !== "idle" || idleBusy || !storage) return;
    closeIdlePanels("restore");
    idle.restoreFile.value = "";
    idle.restoreFile.click();
  });

  idle.restoreFile.addEventListener("change", async () => {
    const file = idle.restoreFile.files?.[0];
    if (!file || phase !== "idle" || idleBusy || !storage) return;
    idleBusy = true;
    syncControls();
    try {
      const atStart = new Map(babyzEntries(storage));
      const {restoreBabyzBackup} = await loadBackup();
      const photos = canKeepPhotos ? babyzPhotoStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}) : null;
      const textures = canKeepPhotos ? babyzTextureStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}) : null;
      const skins = canKeepPhotos ? babyzCaseSkinStore({indexedDB, ...(loadShared ? {load: loadShared} : {})}) : null;
      const counts = await restoreBabyzBackup({file, storage, photos, textures, skins, atStart, confirm, houseFirst});
      const summary = restoreSummary(counts);
      try {
        session?.setItem(NOTICE_KEY, summary);
      } catch {
        // Reload still shows the restored household.
      }
      reload();
    } catch (error) {
      gameStatus.show(error?.message ?? String(error), "alert");
      idleBusy = false;
      syncControls();
    }
  });

  if (!autoStart) {
    let restoreNotice = null;
    try {
      restoreNotice = session?.getItem(NOTICE_KEY) ?? null;
      if (restoreNotice) session.removeItem(NOTICE_KEY);
    } catch {
      restoreNotice = null;
    }
    if (typeof restoreNotice === "string" && restoreNotice.length > 0 && restoreNotice.length <= 4000) {
      gameStatus.show(restoreNotice, "status", {duration: 12000});
    } else if (!browserOptionsKept(getStorage, STORAGE_PROBE_KEY)) {
      gameStatus.show("This browser keeps nothing for this page: its storage is not available.", "status", {duration: 12000});
    }
  }

  async function launch({automatic = false} = {}) {
    if (phase !== "idle" || idleBusy) return false;
    closeIdlePanels();
    if (!automatic) wakeAudio(view);
    gameStatus.hide();
    phase = "loading";
    showProgress("Loading game engine and files\u2026");

    let sharedCodec = null;
    const bundleUnpack = unpackBundlePicture ?? (loadShared
      ? async (packed, options = {}) => {
          sharedCodec ??= Promise.all([
            loadShared("browser-picture-jxl.js"),
            loadShared("browser-picture-keep.js"),
          ]);
          const [jxl, keep] = await sharedCodec;
          const info = keep.browserPictureKeptInfo(packed);
          if (info.width > jxl.BROWSER_PICTURE_JXL_LIMITS.side || info.height > jxl.BROWSER_PICTURE_JXL_LIMITS.side) {
            if (options.signal?.aborted) throw options.signal.reason;
            await jxl.loadBrowserPictureJxl();
            if (options.signal?.aborted) throw options.signal.reason;
            return jxl.browserPictureJxlUnpackTurns(jxl.readBrowserPictureJxlPackage(packed), {trusted: true});
          }
          return keep.browserPictureKeeper().unpack(packed, options);
        }
      : undefined);
    const openBundle = route => openBabyzBundle({
      route,
      fetch: fetchImpl,
      ...(bundleUnpack ? {unpack: bundleUnpack} : {}),
    });
    const earlyBundle = initialBundleRoute
      ? openBundle(initialBundleRoute).then(
          bundle => {
            if (bundle.manifest?.animations?.BABY && typeof bundle.animationReader === "function") {
              void bundle.animationReader("BABY").catch(() => {});
            }
            return {bundle, error: null};
          },
          error => ({bundle: null, error}),
        )
      : null;

    let payload;
    try {
      const response = await fetchImpl(payloadUrl);
      payload = await readPayload(response, payloadBytes, (loaded, total) => {
        if (phase !== "loading") return;
        if (total > 0) {
          const ratio = Math.min(1, loaded / total);
          const percent = Math.min(99, Math.round(ratio * 100));
          showProgress(`Loading Babyz Reframed\u2026 ${percent}%`, 0.85 * ratio);
        } else {
          showProgress(`Loading Babyz Reframed\u2026 ${(loaded / 1048576).toFixed(1)} MB`, null);
        }
      });
      if (!payload || payload.format !== "babyz-house-payload-v1" || typeof payload.html !== "string") {
        throw new Error("Invalid Babyz house payload.");
      }
    } catch (error) {
      phase = "idle";
      progress.hidden = true;
      syncControls();
      gameStatus.show(`Babyz Reframed could not be loaded: ${error?.message ?? error}`, "alert");
      return false;
    }

    showProgress("Starting Babyz Reframed\u2026", 0.9);

    try {
      await Promise.all((payload.styles ?? []).map(href => loadStylesheet(doc, href)));

      // Preserve any desktop shell buttons attached to the idle menus before removing the idle controls.
      const desktopFiles = Array.from(idle.files.children).filter(node => node.tagName === "BUTTON" && !IDLE_FILE_IDS.has(node.id));
      const desktopSettings = Array.from(idle.settings.children).filter(node => node.tagName === "BUTTON" && !IDLE_SETTINGS_IDS.has(node.id));
      const desktopRestart = doc.getElementById("babyz-desktop-restart");

      settingsObserver?.disconnect();
      menubar?.dispose();
      // Keep the top menu bar visible on the mounting host until host.remove() reveals the live #house-toolbar.
      idle.bar.id = "";
      idle.bar.removeAttribute("id");
      idle.files.remove();
      idle.settings.remove();
      idle.web.remove();
      idle.photosDialog.remove();
      paletteNode?.remove();
      localFilesBound?.layer?.remove();
      marker.remove();

      // Cover the page while the room scripts bind so layout measurements run on real dimensions without flicker.
      delete doc.documentElement?.dataset?.babyzHouseReady;
      host.dataset.mounting = "true";

      const template = doc.createElement("template");
      template.innerHTML = payload.html;
      doc.body.append(template.content);

      const liveNode = doc.getElementById("baby-live");
      if (liveNode && !liveNode.liveForm) {
        const baseMeta = liveNode.textContent ? JSON.parse(liveNode.textContent) : null;
        const bundleRoute = liveNode.dataset?.babyzBundle || initialBundleRoute;
        if (bundleRoute && !baseMeta?.frames) {
          showProgress("Loading Babyz animations\u2026", 0.9);
          const opened = earlyBundle && bundleRoute === initialBundleRoute
            ? await earlyBundle
            : await openBundle(bundleRoute).then(
                bundle => ({bundle, error: null}),
                error => ({bundle: null, error}),
              );
          if (opened.error) {
            if (!opened.error.missing || baseMeta?.groups?.length) throw opened.error;
          } else {
            const customTextures = canKeepPhotos
              ? await babyzTextureStore({indexedDB, ...(loadShared ? {load: loadShared} : {})})
                  .loadMap()
                  .catch(() => new Map())
              : new Map();
            liveNode.liveForm = await hydrateBabyLiveFormFromBundle(opened.bundle, baseMeta, {customTextures});
          }
        }
      }

      const houseFiles = doc.getElementById("house-files");
      for (const button of desktopFiles) houseFiles?.append(button);
      const houseSettings = doc.getElementById("house-settings");
      for (const button of desktopSettings) houseSettings?.append(button);
      if (desktopRestart) {
        const toolbar = doc.getElementById("house-toolbar");
        const roomHeading = doc.getElementById("house-room");
        if (toolbar) {
          if (roomHeading && roomHeading.parentElement === toolbar) toolbar.insertBefore(desktopRestart, roomHeading);
          else toolbar.append(desktopRestart);
        }
      }

      const scripts = payload.scripts ?? [];
      for (const [index, entry] of scripts.entries()) {
        if (entry.type === "classic") await loadClassicScript(doc, entry.src);
        else if (entry.type === "module") await importModule(new URL(entry.src, doc.baseURI).href);
        showProgress("Starting Babyz Reframed\u2026", 0.9 + 0.08 * ((index + 1) / Math.max(1, scripts.length)));
      }

      const EventCtor = view.Event ?? Event;
      const CustomEventCtor = view.CustomEvent ?? CustomEvent;
      doc.dispatchEvent(new EventCtor("DOMContentLoaded", {bubbles: true}));

      phase = "playing";
      progress.hidden = true;
      closeStartKeeper();
      host.remove();
      doc.dispatchEvent(new CustomEventCtor("babyz-house-ready"));
      if (doc.documentElement?.dataset) doc.documentElement.dataset.babyzHouseReady = "true";
      return true;
    } catch (error) {
      phase = "failed";
      progress.hidden = true;
      delete host.dataset.mounting;
      syncControls();
      gameStatus.show(`Babyz Reframed could not start: ${error?.message ?? error}`, "alert");
      view.console?.error?.(error);
      return false;
    }
  }

  start.addEventListener("click", () => { void launch({automatic: false}); });
  syncControls();
  if (autoStart) void launch({automatic: true});
  suppressBrowserContextMenu(doc);

  return Object.freeze({
    start: opts => launch(opts),
    snapshot: () => ({phase, loading: progress.hidden ? null : label.textContent}),
  });
}

if (typeof document !== "undefined" && document.getElementById("babyz-start")) {
  mountBabyzStartPage(document, {autoStart: true});
}
