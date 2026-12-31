import {
  DESKTOP_UPDATE_RESTART_COMMAND,
  checkDesktopUpdates,
  installDesktopUpdateStyle,
  restartDesktopUpdate,
} from './browser-desktop-update.js';
import {suppressBrowserContextMenu} from './browser-game-page.js';

const loadShared = name => import(new URL(name, import.meta.url).href);
const boundDocuments = new WeakSet();

// Desktop shell controls and lifecycle hooks for the packaged Babyz house:
// File > Exit, Options > Online Options... and Check for Updates, the toolbar
// Restart button for deferred updates, final save flushing on close or update,
// and routing external links in Babyz on the Web through the host browser.
export function bindBabyzDesktop(doc, {win = doc?.defaultView ?? null, load = loadShared} = {}) {
  suppressBrowserContextMenu(win ?? doc);
  if (!doc || win?.__REFRAMED_DESKTOP__ !== true) return null;
  if (doc.documentElement?.dataset) {
    doc.documentElement.dataset.reframedDesktop = 'true';
  }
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
    installDesktopUpdateStyle(doc);
    if (!restartButton) {
      restartButton = doc.createElement('button');
      restartButton.type = 'button';
      restartButton.id = 'babyz-desktop-restart';
      restartButton.setAttribute('role', 'menuitem');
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
      for (const heading of doc.querySelectorAll?.('button[popovertarget="house-settings"]') ?? []) {
        heading.hidden = false;
      }
      if (!doc.getElementById('babyz-desktop-online')) {
        const online = doc.createElement('button');
        online.type = 'button';
        online.id = 'babyz-desktop-online';
        online.textContent = 'Online Options...';
        online.addEventListener('click', () => {
          const currentMenu = doc.getElementById('house-settings');
          if (currentMenu?.matches?.(':popover-open')) currentMenu.hidePopover?.();
          onlinePanel ??= Promise.all([load('browser-online-options.js'), load('browser-i18n.js')])
            .then(([onlineMod, {createBrowserI18n}]) => {
              const i18n = createBrowserI18n();
              let reports = null;
              if (typeof onlineMod.createBrowserReportSetting === 'function') {
                let rawStorage = null;
                try {
                  rawStorage = win.localStorage ?? null;
                } catch {
                  rawStorage = null;
                }
                const prefStorage = rawStorage
                  ? {
                      getItem: key => rawStorage.getItem('babyz:' + key) ?? rawStorage.getItem('babyz.' + key),
                      setItem(key, value) {
                        rawStorage.setItem('babyz:' + key, value);
                        rawStorage.removeItem?.('babyz.' + key);
                      },
                      removeItem(key) {
                        rawStorage.removeItem?.('babyz:' + key);
                        rawStorage.removeItem?.('babyz.' + key);
                      },
                    }
                  : null;
                reports = onlineMod.createBrowserReportSetting({
                  storage: prefStorage,
                  desktop: true,
                  defaultServer: onlineMod.PUBLIC_REHOME_ORIGIN,
                  i18n,
                });
              }
              return onlineMod.createBrowserOnlineOptions({
                container: doc.getElementById('babyz-house') ?? doc.body,
                i18n,
                ...(reports ? {reports} : {}),
                desktopFetch: win.fetch.bind(win),
              });
            })
            .catch(error => {
              onlinePanel = null;
              report(error);
              return null;
            });
          void onlinePanel.then(panel => panel?.open('online'));
        });
        settingsMenu.appendChild(online);
      }
    }

    const updatesHost = doc.getElementById('house-help-menu') ?? settingsMenu;
    if (updatesHost) {
      let updates = doc.getElementById('babyz-desktop-updates');
      if (!updates) {
        updates = doc.createElement('button');
        updates.type = 'button';
        updates.id = 'babyz-desktop-updates';
        updates.textContent = 'Check for Updates';
        updates.addEventListener('click', () => {
          for (const id of ['house-help-menu', 'house-settings']) {
            const currentMenu = doc.getElementById(id);
            if (currentMenu?.matches?.(':popover-open')) currentMenu.hidePopover?.();
          }
          checkDesktopUpdates(win);
        });
      }
      if (updates.parentElement !== updatesHost) updatesHost.appendChild(updates);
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
