export function checkDesktopUpdates(win) {
  if (win?.__REFRAMED_DESKTOP__ === true) win.location.assign('/__desktop/check-for-updates');
}

// The desktop installer waits for the page's normal save boundary. Keep launch
// locked after a successful handoff until native install or recovery reloads it.
export function bindDesktopUpdate(win,{phase,busy,finish,onError}) {
  let pending = null;
  async function prepare() {
    const state = phase();
    if (['loading','initializing','awaiting-audio','closing'].includes(state)) return 'deferred';
    if (!['idle','closed','playing','stopped'].includes(state)) return false;
    if (busy()) return 'deferred';
    if (state === 'idle' || state === 'closed') return true;
    return await finish() === true;
  }
  if (win?.__REFRAMED_DESKTOP__ === true) win.addEventListener('reframed-prepare-update',event => {
    pending ??= Promise.resolve().then(async () => {
      let ready = false;
      try { ready = await prepare(); }
      catch (error) { onError(error); }
      finally { if (ready !== true) pending = null; }
      return ready;
    });
    event.detail.waitUntil(pending);
  });
  return {get pending() { return pending !== null; }};
}
