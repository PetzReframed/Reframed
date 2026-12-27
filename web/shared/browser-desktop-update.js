export const DESKTOP_UPDATE_RESTART_COMMAND = 'restart-update';

export function checkDesktopUpdates(win) {
  if (win?.__REFRAMED_DESKTOP__ === true) win.location.assign('/__desktop/check-for-updates');
}

export function restartDesktopUpdate(win) {
  if (win?.__REFRAMED_DESKTOP__ === true) win.location.assign('/__desktop/restart-for-update');
}

const styledDocuments = new WeakSet();
export function installDesktopUpdateStyle(doc) {
  const view = doc?.defaultView;
  if (!doc || styledDocuments.has(doc) || typeof view?.CSSStyleSheet !== 'function') return;
  styledDocuments.add(doc);
  const restart = `[data-port-command="${DESKTOP_UPDATE_RESTART_COMMAND}"]`;
  const sheet = new view.CSSStyleSheet();
  sheet.replaceSync(`[role=menubar]>button${restart}{flex:none;align-self:center;height:18px;margin:0 0 0 auto;padding:0 8px;border:0;border-radius:0;background:#000080;color:#fff;font:inherit;font-weight:700;line-height:18px;white-space:nowrap;box-shadow:inset 1px 1px #4060c0,inset -1px -1px #000040}
[role=menubar]>button${restart}:last-child{margin-right:4px}
[role=menubar]>[data-rate-overlay]~button${restart}{margin-left:6px}
[role=menubar]>button${restart}:not([hidden])~button[data-port-command]{margin-left:6px}
[role=menubar]>button${restart}:hover:not(:disabled){background:#1084d0;box-shadow:inset 1px 1px #80c0f0,inset -1px -1px #000080}
[role=menubar]>button${restart}:active:not(:disabled){box-shadow:inset 1px 1px #000040,inset -1px -1px #4060c0;transform:translate(1px,1px)}`);
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
}

// The desktop installer waits for the page's normal save boundary. Keep launch
// locked after a successful handoff until native install or recovery reloads it.
// When an update has been downloaded and deferred, show a Restart button on the
// active menu bar until the player triggers installation or the host clears it.
export function bindDesktopUpdate(win, {phase, busy, finish, onError, menuBar = null, t = null}) {
  let pending = null;
  let ready = win?.__REFRAMED_DESKTOP__ === true && win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
  let button = null;
  let mountedBar = null;
  const label = () => typeof t === 'function' ? t('desktopUpdate.restart') : 'Restart';
  const title = () => typeof t === 'function' ? t('desktopUpdate.restartTitle') : 'Restart to install the downloaded update';

  function sync() {
    if (win?.__REFRAMED_DESKTOP__ !== true || typeof menuBar !== 'function') return;
    const bar = ready ? menuBar() ?? null : null;
    if (!bar || bar.getAttribute?.('role') !== 'menubar') {
      if (mountedBar) {
        button?.remove?.();
        mountedBar = null;
      }
      return;
    }
    const doc = bar.ownerDocument;
    if (!doc) return;
    installDesktopUpdateStyle(doc);
    if (!button || button.ownerDocument !== doc) {
      button?.remove?.();
      mountedBar = null;
      button = doc.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.dataset.portCommand = DESKTOP_UPDATE_RESTART_COMMAND;
      const caption = label(), tooltip = title();
      button.textContent = caption;
      button.title = tooltip;
      button.setAttribute('aria-label', tooltip);
      button.addEventListener('click', () => {
        if (button.disabled || pending !== null) return;
        button.disabled = true;
        restartDesktopUpdate(win);
      });
    }
    if (mountedBar !== bar || button.parentElement !== bar) {
      const firstAction = bar.children
        ? Array.from(bar.children).find(child => child !== button && child.dataset?.portCommand)
        : bar.querySelector?.(':scope > [data-port-command]');
      if (firstAction && typeof bar.insertBefore === 'function') bar.insertBefore(button, firstAction);
      else bar.appendChild(button);
      mountedBar = bar;
    }
  }

  async function prepare() {
    const state = phase();
    if (['loading','initializing','awaiting-audio','closing'].includes(state)) return 'deferred';
    if (!['idle','closed','playing','stopped'].includes(state)) return false;
    if (busy()) return 'deferred';
    if (state === 'idle' || state === 'closed') return true;
    return await finish() === true;
  }

  if (win?.__REFRAMED_DESKTOP__ === true) {
    win.addEventListener('reframed-prepare-update', event => {
      pending ??= Promise.resolve().then(async () => {
        let ready = false;
        try { ready = await prepare(); }
        catch (error) { onError(error); }
        finally { if (ready !== true) pending = null; }
        return ready;
      });
      event.detail.waitUntil(pending);
    });
    win.addEventListener('reframed-update-ready', event => {
      ready = event?.detail && typeof event.detail.ready === 'boolean'
        ? event.detail.ready
        : win.__REFRAMED_DESKTOP_UPDATE_READY__ === true;
      if (ready && button) button.disabled = false;
      sync();
    });
    sync();
  }
  return {get pending() { return pending !== null; }, get ready() { return ready; }, sync};
}
