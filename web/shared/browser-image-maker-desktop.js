import {
  checkDesktopUpdates,
  restartDesktopUpdate,
} from './browser-desktop-update.js';
import {suppressBrowserContextMenu} from './browser-game-page.js';

const loadShared = name => import(new URL(name, import.meta.url).href);
const boundDocuments = new WeakSet();
const DESKTOP_HEADER_NAME = 'X-Reframed-Image-Maker';

// Desktop shell bindings for the packaged Image Maker app:
// hides the web XP window title bar, frame, and Back to Reframed footer so the
// workspace fills the desktop window beneath its native OS menu bar (File, Tools,
// Options), routes native OS menu commands into Image Maker, syncs deferred
// update readiness with the native Options menu, and handles clean exit/updates.
export function bindImageMakerDesktop(doc, {win = doc?.defaultView ?? null, load = loadShared} = {}) {
  suppressBrowserContextMenu(win ?? doc);
  if (!doc || win?.__REFRAMED_DESKTOP__ !== true) return null;
  if (doc.documentElement?.dataset) {
    doc.documentElement.dataset.reframedDesktop = 'true';
  }
  if (boundDocuments.has(doc)) return win.__REFRAMED_IMAGE_MAKER_DESKTOP__ ?? null;
  boundDocuments.add(doc);

  const EventCtor = win.Event ?? Event;
  const CustomEventCtor = win.CustomEvent ?? CustomEvent;

  function report(error) {
    const status = doc.getElementById('export-status')
      ?? doc.getElementById('pose-json-status')
      ?? doc.getElementById('result');
    const message = String(error?.message ?? error);
    if (status) status.textContent = message;
  }

  let updatePending = null;
  let updateReady = win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
  let onlinePanel = null;

  function syncNativeMenuState() {
    if (typeof win.fetch !== 'function') return;
    void Promise.resolve(
      win.fetch('/__desktop/image-maker/menu-state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [DESKTOP_HEADER_NAME]: '1',
        },
        body: JSON.stringify({updateReady}),
      }),
    ).catch(() => {});
  }

  function openOnlineOptions() {
    onlinePanel ??= Promise.all([load('browser-online-options.js'), load('browser-i18n.js')])
      .then(([{createBrowserOnlineOptions}, {createBrowserI18n}]) =>
        createBrowserOnlineOptions({
          container: doc.body,
          i18n: createBrowserI18n(),
          desktopFetch: win.fetch.bind(win),
        }),
      )
      .catch(error => {
        onlinePanel = null;
        report(error);
        return null;
      });
    void onlinePanel.then(panel => panel?.open('online'));
  }

  function runCommand(command) {
    switch (command) {
      case 'open-files':
        doc.getElementById('pet')?.click?.();
        return true;
      case 'import-setups':
        doc.getElementById('import-pose-json')?.click?.();
        return true;
      case 'export-setups': {
        const exportBtn = doc.getElementById('export-pose-json');
        if (exportBtn && !exportBtn.disabled) exportBtn.click?.();
        return true;
      }
      case 'batch-pose': {
        const batchBtn = doc.getElementById('open-batch-pose');
        if (batchBtn) batchBtn.click?.();
        else doc.dispatchEvent?.(new CustomEventCtor('image-maker-open-batch-pose'));
        return true;
      }
      case 'file-manager':
        doc.getElementById('open-setups-manager')?.click?.();
        return true;
      case 'online-options':
        openOnlineOptions();
        return true;
      case 'check-updates':
        checkDesktopUpdates(win);
        return true;
      case 'restart-update':
        if (updateReady && updatePending === null) {
          restartDesktopUpdate(win);
          return true;
        }
        return false;
      case 'exit':
        if (!win.dispatchEvent || win.dispatchEvent(new EventCtor('reframed-close-request', {cancelable: true}))) {
          win.location.assign('/__desktop/close');
          return true;
        }
        return false;
      default:
        return false;
    }
  }

  function syncDesktopShell() {
    const header = doc.querySelector?.('main > header');
    if (header) header.hidden = true;
    const footer = doc.querySelector?.('main > footer');
    if (footer) footer.hidden = true;
    for (const backLink of doc.querySelectorAll?.('main > header > a[href="/"], main > footer > a[href="/"]') ?? []) {
      backLink.hidden = true;
    }
    const batchButton = doc.getElementById?.('open-batch-pose');
    if (batchButton) batchButton.hidden = false;
  }

  syncDesktopShell();
  syncNativeMenuState();

  win.addEventListener('reframed-image-maker-command', event => {
    const command = event?.detail?.command;
    if (typeof command === 'string') runCommand(command);
  });

  win.addEventListener('reframed-prepare-update', event => {
    updatePending ??= Promise.resolve().then(() => {
      if (doc.documentElement?.dataset?.batchPoseRunning === 'true') {
        updatePending = null;
        return 'deferred';
      }
      return true;
    });
    event.detail.waitUntil(updatePending);
  });

  win.addEventListener('reframed-update-ready', event => {
    updateReady = event?.detail && typeof event.detail.ready === 'boolean'
      ? event.detail.ready
      : win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
    syncNativeMenuState();
  });

  const api = {
    get updatePending() { return updatePending !== null; },
    get updateReady() { return updateReady; },
    runCommand,
    syncDesktopShell,
  };
  win.__REFRAMED_IMAGE_MAKER_DESKTOP__ = api;
  return api;
}
