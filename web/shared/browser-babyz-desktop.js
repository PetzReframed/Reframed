import {
  DESKTOP_UPDATE_RESTART_COMMAND,
  checkDesktopUpdates,
  restartDesktopUpdate,
} from './browser-desktop-update.js';

const loadShared = name => import(new URL(name, import.meta.url).href);
const boundDocuments = new WeakSet();
const styledDocuments = new WeakSet();

function installRestartStyle(doc, win) {
  if (!doc || styledDocuments.has(doc) || typeof win?.CSSStyleSheet !== 'function') return;
  styledDocuments.add(doc);
  const sheet = new win.CSSStyleSheet();
  sheet.replaceSync(
    `#house-toolbar #babyz-desktop-restart{flex:none;align-self:stretch;margin-left:auto;padding:0 .75rem;background:#183e78;color:#fff;font-weight:700;white-space:nowrap}
#house-toolbar #babyz-desktop-restart:hover:not(:disabled){background:#22539e;color:#fff}
#house-toolbar #babyz-desktop-restart:disabled{opacity:.65;cursor:default}`,
  );
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
}

// Desktop shell controls and lifecycle hooks for the packaged Babyz house:
// File > Exit, Options > Online Options... and Check for Updates, the toolbar
// Restart button for deferred updates, final save flushing on close or update,
// and routing external links in Babyz on the Web through the host browser.
export function bindBabyzDesktop(doc, {win = doc?.defaultView ?? null, load = loadShared} = {}) {
  if (!doc || win?.__REFRAMED_DESKTOP__ !== true) return null;
  if (boundDocuments.has(doc)) return null;
  boundDocuments.add(doc);

  const EventCtor = win.Event ?? Event;
  const CustomEventCtor = win.CustomEvent ?? CustomEvent;

  function report(error) {
    const status = doc.getElementById('babyz-storage-status');
    const message = String(error?.message ?? error);
    if (status && !status.textContent) status.textContent = message;
  }

  function flush(checkBusy = false) {
    const detail = {checkBusy, handled: false, busy: false, error: null};
    doc.dispatchEvent(new CustomEventCtor('babyz-desktop-flush', {detail}));
    if (detail.handled) {
      return {busy: Boolean(detail.busy), error: detail.error ?? null};
    }
    // Fallback for a house page built without the desktop flush hook.
    const status = doc.getElementById('babyz-storage-status')?.textContent ?? '';
    const unavailable = status.includes('storage is not available');
    if (checkBusy && doc.getElementById('babyz-back-up')?.disabled === true && !unavailable) {
      return {busy: true, error: null};
    }
    win.dispatchEvent(new EventCtor('pagehide'));
    return {busy: false, error: null};
  }

  let updatePending = null;
  let updateReady = win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
  let restartButton = null;

  function syncRestartButton() {
    const toolbar = doc.getElementById('house-toolbar');
    if (!toolbar) return;
    if (!updateReady) {
      restartButton?.remove?.();
      return;
    }
    installRestartStyle(doc, win);
    if (!restartButton) {
      restartButton = doc.createElement('button');
      restartButton.type = 'button';
      restartButton.id = 'babyz-desktop-restart';
      restartButton.dataset.portCommand = DESKTOP_UPDATE_RESTART_COMMAND;
      restartButton.textContent = 'Restart';
      const title = 'Restart to install the downloaded update';
      restartButton.title = title;
      restartButton.setAttribute('aria-label', title);
      restartButton.addEventListener('click', () => {
        if (restartButton.disabled || updatePending !== null) return;
        restartButton.disabled = true;
        restartDesktopUpdate(win);
      });
    }
    if (restartButton.parentElement !== toolbar) {
      const roomHeading = doc.getElementById('house-room');
      if (roomHeading && roomHeading.parentElement === toolbar) {
        toolbar.insertBefore(restartButton, roomHeading);
      } else {
        toolbar.appendChild(restartButton);
      }
    }
  }

  let onlinePanel = null;

  function syncDesktopShell() {
    const filesMenu = doc.getElementById('house-files');
    if (filesMenu && !doc.getElementById('babyz-desktop-exit')) {
      const exit = doc.createElement('button');
      exit.type = 'button';
      exit.id = 'babyz-desktop-exit';
      exit.textContent = 'Exit';
      exit.addEventListener('click', () => {
        const {error} = flush(false);
        if (error) {
          report(error);
          return;
        }
        win.location.assign('/__desktop/close');
      });
      filesMenu.appendChild(exit);
    }

    const settingsMenu = doc.getElementById('house-settings');
    if (settingsMenu) {
      if (!doc.getElementById('babyz-desktop-online')) {
        const online = doc.createElement('button');
        online.type = 'button';
        online.id = 'babyz-desktop-online';
        online.textContent = 'Online Options…';
        online.addEventListener('click', () => {
          const currentMenu = doc.getElementById('house-settings');
          if (currentMenu?.matches?.(':popover-open')) currentMenu.hidePopover?.();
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
        settingsMenu.appendChild(online);
      }
      if (!doc.getElementById('babyz-desktop-updates')) {
        const updates = doc.createElement('button');
        updates.type = 'button';
        updates.id = 'babyz-desktop-updates';
        updates.textContent = 'Check for Updates';
        updates.addEventListener('click', () => {
          const currentMenu = doc.getElementById('house-settings');
          if (currentMenu?.matches?.(':popover-open')) currentMenu.hidePopover?.();
          checkDesktopUpdates(win);
        });
        settingsMenu.appendChild(updates);
      }
    }

    const gamesLink = doc.getElementById('house-web-games');
    if (gamesLink) gamesLink.hidden = true;
    const webDialog = doc.getElementById('house-web');
    if (webDialog && webDialog.dataset.desktopBound !== 'true') {
      webDialog.dataset.desktopBound = 'true';
      for (const paragraph of webDialog.querySelectorAll('p')) {
        if (paragraph.textContent.trim() === 'External links open in a new tab.') {
          paragraph.textContent = 'External links open in your browser.';
        }
      }
      for (const anchor of webDialog.querySelectorAll('a[href^="https://"]')) {
        anchor.removeAttribute('target');
      }
      webDialog.addEventListener('click', event => {
        const link = event.target?.closest?.('a[href^="https://"]');
        if (!link) return;
        event.preventDefault();
        win.location.assign(link.href);
      });
    }

    syncRestartButton();
  }

  doc.addEventListener('babyz-house-ready', syncDesktopShell);
  syncDesktopShell();

  win.addEventListener('reframed-prepare-update', event => {
    updatePending ??= Promise.resolve().then(() => {
      let result = false;
      try {
        const {busy, error} = flush(true);
        if (busy) result = 'deferred';
        else if (error) {
          report(error);
          result = false;
        } else {
          result = true;
        }
      } catch (error) {
        report(error);
        result = false;
      } finally {
        if (result !== true) updatePending = null;
      }
      return result;
    });
    event.detail.waitUntil(updatePending);
  });

  win.addEventListener('reframed-update-ready', event => {
    updateReady = event?.detail && typeof event.detail.ready === 'boolean'
      ? event.detail.ready
      : win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
    if (updateReady && restartButton) restartButton.disabled = false;
    syncRestartButton();
  });

  win.addEventListener('reframed-close-request', event => {
    const {error} = flush(false);
    if (error) {
      event.preventDefault();
      report(error);
    }
  });

  return {
    get updatePending() { return updatePending !== null; },
    get updateReady() { return updateReady; },
    flush,
  };
}
