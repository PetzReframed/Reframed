import {
  DESKTOP_UPDATE_RESTART_COMMAND,
  checkDesktopUpdates,
  installDesktopUpdateStyle,
  restartDesktopUpdate,
} from './browser-desktop-update.js';
import {suppressBrowserContextMenu} from './browser-game-page.js';

const loadShared = name => import(new URL(name, import.meta.url).href);
const boundDocuments = new WeakSet();

// Desktop shell controls and lifecycle hooks for the packaged Image Maker app:
// Online Options..., Check for Updates, deferred update Restart, Exit, and hiding
// web-only "Back to Reframed" links when running in its standalone window.
export function bindImageMakerDesktop(doc, {win = doc?.defaultView ?? null, load = loadShared} = {}) {
  suppressBrowserContextMenu(win ?? doc);
  if (!doc || win?.__REFRAMED_DESKTOP__ !== true) return null;
  if (doc.documentElement?.dataset) {
    doc.documentElement.dataset.reframedDesktop = 'true';
  }
  if (boundDocuments.has(doc)) return null;
  boundDocuments.add(doc);

  function report(error) {
    const status = doc.getElementById('result') ?? doc.getElementById('export-status');
    const message = String(error?.message ?? error);
    if (status) status.textContent = message;
  }

  let updatePending = null;
  let updateReady = win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
  let toolbar = null;
  let restartButton = null;
  let onlinePanel = null;

  function ensureToolbar() {
    const header = doc.querySelector('main > header');
    if (!header) return null;
    if (toolbar && toolbar.parentElement === header) return toolbar;
    let bar = doc.getElementById?.('image-maker-desktop-bar') ?? null;
    if (!bar) {
      bar = doc.createElement('div');
      bar.id = 'image-maker-desktop-bar';
      Object.assign(bar.style, {
        marginLeft: 'auto',
        display: 'inline-flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '6px',
      });
      header.appendChild(bar);
    }
    toolbar = bar;
    return bar;
  }

  const buttonStyle = {
    minWidth: '0',
    minHeight: '24px',
    padding: '2px 9px',
    fontSize: '12px',
    fontWeight: 'normal',
    textShadow: 'none',
  };

  function makeToolbarButton(id, label, onClick) {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.textContent = label;
    Object.assign(btn.style, buttonStyle);
    btn.addEventListener('click', onClick);
    return btn;
  }

  function syncRestartButton() {
    const bar = ensureToolbar();
    if (!bar) return;
    if (!updateReady) {
      restartButton?.remove?.();
      return;
    }
    installDesktopUpdateStyle(doc);
    if (!restartButton) {
      restartButton = makeToolbarButton('image-maker-desktop-restart', 'Restart', () => {
        if (restartButton.disabled || updatePending !== null) return;
        restartButton.disabled = true;
        restartDesktopUpdate(win);
      });
      restartButton.dataset.portCommand = DESKTOP_UPDATE_RESTART_COMMAND;
      const title = 'Restart to install the downloaded update';
      restartButton.title = title;
      restartButton.setAttribute('aria-label', title);
    }
    if (restartButton.parentElement !== bar) {
      if (typeof bar.insertBefore === 'function') {
        bar.insertBefore(restartButton, bar.firstChild ?? bar.children?.[0] ?? null);
      } else {
        restartButton.remove?.();
        bar.replaceChildren?.(restartButton, ...(bar.children ?? []));
      }
    }
  }

  function syncDesktopShell() {
    for (const backLink of doc.querySelectorAll?.('main > header > a[href="/"], main > footer > a[href="/"]') ?? []) {
      backLink.hidden = true;
    }
    const bar = ensureToolbar();
    if (bar) {
      if (!doc.getElementById('image-maker-desktop-online')) {
        const online = makeToolbarButton('image-maker-desktop-online', 'Online Options…', () => {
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
        });
        bar.appendChild(online);
      }
      if (!doc.getElementById('image-maker-desktop-updates')) {
        const updates = makeToolbarButton('image-maker-desktop-updates', 'Check for Updates', () => {
          checkDesktopUpdates(win);
        });
        bar.appendChild(updates);
      }
      if (!doc.getElementById('image-maker-desktop-exit')) {
        const exit = makeToolbarButton('image-maker-desktop-exit', 'Exit', () => {
          win.location.assign('/__desktop/close');
        });
        bar.appendChild(exit);
      }
    }
    syncRestartButton();
  }

  syncDesktopShell();

  win.addEventListener('reframed-prepare-update', event => {
    updatePending ??= Promise.resolve(true);
    event.detail.waitUntil(updatePending);
  });

  win.addEventListener('reframed-update-ready', event => {
    updateReady = event?.detail && typeof event.detail.ready === 'boolean'
      ? event.detail.ready
      : win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
    if (updateReady && restartButton) restartButton.disabled = false;
    syncRestartButton();
  });

  return {
    get updatePending() { return updatePending !== null; },
    get updateReady() { return updateReady; },
  };
}
