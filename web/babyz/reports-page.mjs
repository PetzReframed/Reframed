// Online Options, Help > Report a Bug..., and recovered error reporting for Babyz Reframed,
// sharing the report validator, bug dialog, and online options panel with Petz and Oddballz.
import {startBrowserBackupDownload} from "../shared/browser-back-up-now.js";
import {createBrowserErrorReport} from "../shared/browser-error-report.js";
import {babyzPhotoStore, loadShared as defaultLoadShared} from "./photos.mjs";
import {activeBabyzRoom} from "./scene-options.mjs";
import {babyzPreferenceStorage} from "./storage.mjs";
import {babyzTextureStore} from "./textures.mjs";

export const BABYZ_ONLINE_KEYS = Object.freeze([
  "menu.options",
  "menu.options.online_options",
  "menu.online",
  "menu.online.online_options",
  "command.61210",
]);
export const BABYZ_REPORT_BUG_KEYS = Object.freeze(["menu.help.report_a_bug", "command.61312"]);
const BREADCRUMBS = 24;

async function babyzSavedData({storage, indexedDB, houseFirst, load}) {
  const {exportBabyzBackup} = await import("./backup.mjs");
  const canKeepPhotos = Boolean(indexedDB);
  const photos = canKeepPhotos ? babyzPhotoStore({indexedDB, ...(load ? {load} : {})}) : null;
  const textures = canKeepPhotos ? babyzTextureStore({indexedDB, ...(load ? {load} : {})}) : null;
  return (await exportBabyzBackup({storage, photos, textures, houseFirst})).file;
}

export async function createBabyzReports(doc, {
  i18n,
  load = defaultLoadShared,
  win = doc?.defaultView ?? globalThis,
  storage = null,
  indexedDB = win?.indexedDB ?? null,
  houseFirst = undefined,
  area = doc?.getElementById?.("babyz-house") ?? doc?.body ?? null,
  fetch: fetchImpl = (...args) => win.fetch(...args),
  phase = () => "playing",
  notice = null,
  now = () => Date.now(),
  download = ({name, bytes}) => {
    if (typeof win?.File === "function") {
      startBrowserBackupDownload(win, new win.File([bytes], name, {type: "application/octet-stream"}), true);
    }
  },
  backup,
} = {}) {
  const [
    {openBrowserReportWindow, createBrowserRecoveredErrorReporter},
    {createBrowserReportServer},
    {createBrowserReportAttachments},
    {createBrowserReportSetting, createBrowserOnlineOptions, PUBLIC_REHOME_ORIGIN},
    {createUiAvailability, loadUiConfiguration},
  ] = await Promise.all([
    load("browser-recovered-error-report.js"),
    load("browser-report-server.js"),
    load("browser-report-attachments.js"),
    load("browser-online-options.js"),
    load("ui-availability.js"),
  ]);

  const {t} = i18n;
  const desktop = win?.__REFRAMED_DESKTOP__ === true;
  const prefStorage = babyzPreferenceStorage(storage);
  const mounted = now();
  const breadcrumbs = [];

  const configuration = Promise.resolve().then(() => loadUiConfiguration(fetchImpl)).catch(() => null);
  let buildId = null;
  void configuration.then(value => {
    buildId = value?.buildId ?? value?.crashReports?.buildId ?? null;
  });

  const setting = createBrowserReportSetting({
    storage: prefStorage,
    desktop,
    defaultServer: desktop ? PUBLIC_REHOME_ORIGIN : win?.location?.origin || PUBLIC_REHOME_ORIGIN,
    i18n,
  });

  const reports = createBrowserReportServer({
    setting,
    configuration: configuration.then(value => value?.crashReports ?? null),
    desktop,
    fetch: fetchImpl,
    t,
  });

  const timers = {
    setTimeout: (...args) => win.setTimeout(...args),
    clearTimeout: id => win.clearTimeout(id),
    AbortController: win?.AbortController ?? globalThis.AbortController,
  };

  const backupImpl = backup ?? (() => babyzSavedData({storage, indexedDB, houseFirst, load}));
  const attachments = settings => createBrowserReportAttachments({
    document: doc,
    t,
    configuration: settings ?? {},
    backup: backupImpl,
  });

  function breadcrumb(action, fields = {}) {
    breadcrumbs.push({action, ms: now() - mounted, ...fields});
    if (breadcrumbs.length > BREADCRUMBS) breadcrumbs.shift();
  }

  area?.addEventListener?.("pointerdown", event => {
    const rect = area.getBoundingClientRect?.();
    if (rect && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      breadcrumb("pointer", {
        x: Math.round(event.clientX - rect.left),
        y: Math.round(event.clientY - rect.top),
      });
    }
  }, {capture: true});

  function context() {
    const environment = {};
    for (const [key, read] of Object.entries({
      userAgent: () => win.navigator.userAgent,
      platform: () => win.navigator.platform,
      pixelRatio: () => win.devicePixelRatio,
      crossOriginIsolated: () => win.crossOriginIsolated === true,
      wasm: () => typeof win.WebAssembly === "object",
      deviceMemory: () => win.navigator.deviceMemory,
    })) {
      try {
        environment[key] = read();
      } catch {
        // Skip inaccessible environment fields.
      }
    }
    const tick = doc?.babyzSimControl?.tick ?? 0;
    const scene = activeBabyzRoom(doc);
    return {
      phase: phase(),
      runtime: "main",
      snapshot: {scene, tick},
      viewport: win ? {width: win.innerWidth, height: win.innerHeight} : null,
      buildId,
      environment,
      elapsedMs: now() - mounted,
      breadcrumbs: [...breadcrumbs],
    };
  }

  let crashed = false;
  let bugReport = null;
  let online = null;

  const recovered = createBrowserRecoveredErrorReporter({
    document: doc,
    t,
    game: "babyz",
    reports,
    area,
    context,
    crashed: () => crashed,
    download,
    attachments,
    ...timers,
  });

  function fail(error, text) {
    if (crashed) return null;
    crashed = true;
    recovered.close();
    void bugReport?.then(dialog => dialog.close({force: true})).catch(() => {});
    return openBrowserReportWindow({
      document: doc,
      t,
      report: createBrowserErrorReport(error, {...context(), game: "babyz"}),
      description: text,
      game: "babyz",
      reload: () => win.location.reload(),
      reports,
      area,
      download,
      attachments,
      ...timers,
    });
  }

  function reportBug() {
    if (crashed || phase() !== "playing") return;
    const opening = {...context(), now: new Date()};
    bugReport ??= load("browser-bug-report-dialog.js").then(mod =>
      mod.createBrowserBugReportDialog({
        document: doc,
        i18n,
        game: "babyz",
        intro: "bugReport.intro",
        reports,
        area,
        attachments,
        download,
        ...timers,
      }),
    );
    void bugReport
      .then(dialog => {
        if (!crashed && phase() === "playing") dialog.open(opening);
      })
      .catch(reason => {
        bugReport = null;
        notice?.(t("bugReport.openFailed", {message: String(reason?.message ?? reason)}), "alert");
      });
  }

  function openOnline() {
    online ??= createBrowserOnlineOptions({
      container: area ?? doc.body,
      i18n,
      reports: setting,
      desktopFetch: desktop ? (...args) => win.fetch(...args) : null,
    });
    void online.open("online");
  }

  function closeOnline() {
    online?.close();
  }

  function bindMenuRows({changed = () => {}} = {}) {
    const onlineBtn = doc?.getElementById?.("babyz-online-options");
    const bugBtn = doc?.getElementById?.("house-report-bug");
    const protocol = doc?.location?.protocol ?? "";
    const hostedOrDesktop = desktop || protocol === "http:" || protocol === "https:";
    let policy = null;

    function sync() {
      if (onlineBtn) {
        const hasDesktopOnline = desktop && Boolean(doc?.getElementById?.("babyz-desktop-online"));
        onlineBtn.hidden = hasDesktopOnline || !hostedOrDesktop || Boolean(policy && BABYZ_ONLINE_KEYS.some(policy.hidden));
        onlineBtn.disabled = Boolean(policy && !BABYZ_ONLINE_KEYS.every(policy.allowed));
      }
      if (bugBtn) {
        bugBtn.hidden = !hostedOrDesktop || Boolean(policy && BABYZ_REPORT_BUG_KEYS.some(policy.hidden));
        bugBtn.disabled = Boolean(policy && !BABYZ_REPORT_BUG_KEYS.every(policy.allowed));
      }
      changed();
    }

    onlineBtn?.addEventListener("click", () => {
      if (!onlineBtn.hidden && !onlineBtn.disabled) openOnline();
    });
    bugBtn?.addEventListener("click", () => {
      if (!bugBtn.hidden && !bugBtn.disabled) reportBug();
    });

    sync();
    void configuration.then(value => {
      if (value) {
        policy = createUiAvailability(value);
        sync();
      }
    });
    return {sync};
  }

  return Object.freeze({
    setting,
    reports,
    configuration,
    context,
    breadcrumb,
    fail,
    recovered: (error, where) => recovered.report(error, where),
    reportBug,
    openOnline,
    closeOnline,
    bindMenuRows,
  });
}
