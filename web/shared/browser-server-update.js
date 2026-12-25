// Poll the server's per-game version endpoint and notify open browser tabs when the current game changes.
// Never runs in desktop builds or on local file:// pages, and never reloads the page automatically.
const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_JITTER_MS = 60 * 1000;
const DEFAULT_FOCUS_GAP_MS = 60 * 1000;
const DEFAULT_TIMEOUT_MS = 10 * 1000;
const DEFAULT_NOTICE_DURATION_MS = 15 * 1000;

function unref(timer) {
 if (timer && typeof timer.unref === 'function') timer.unref();
 return timer;
}

export function watchServerUpdate({
 view,
 game,
 onUpdate,
 onReachable,
 fetch,
 endpoint = '/api/version',
 intervalMs = DEFAULT_INTERVAL_MS,
 jitterMs = DEFAULT_JITTER_MS,
 minFocusGapMs = DEFAULT_FOCUS_GAP_MS,
 timeoutMs = DEFAULT_TIMEOUT_MS,
 random = Math.random,
 now = () => Date.now(),
} = {}) {
 const noop = Object.freeze({stop() {}, check: () => Promise.resolve(false)});
 if (!view || view.__REFRAMED_DESKTOP__ === true || typeof game !== 'string' || !game) return noop;
 const protocol = view.location?.protocol;
 if (protocol !== 'http:' && protocol !== 'https:') return noop;
 const request = typeof fetch === 'function' ? fetch : (typeof view.fetch === 'function' ? (...args) => view.fetch(...args) : null);
 if (!request || typeof view.setTimeout !== 'function') return noop;

 const doc = view.document ?? null;
 const Abort = view.AbortController ?? globalThis.AbortController ?? null;
 let stopped = false, baseline = null, inFlight = null, timer = null, lastCheck = -Infinity;

 function clearTimer() {
  if (timer !== null) view.clearTimeout?.(timer);
  timer = null;
 }

 function schedule() {
  clearTimer();
  if (stopped) return;
  const jitter = jitterMs > 0 ? Math.floor(Math.max(0, Math.min(0.999999, random())) * jitterMs) : 0;
  timer = unref(view.setTimeout(() => {
   timer = null;
   void check();
  }, Math.max(0, intervalMs) + jitter));
 }

 function stop() {
  if (stopped) return;
  stopped = true;
  clearTimer();
  doc?.removeEventListener?.('visibilitychange', onVisibility);
  view.removeEventListener?.('online', onOnline);
  view.removeEventListener?.('pagehide', onPageHide);
 }

 function check() {
  if (stopped) return Promise.resolve(false);
  if (inFlight) return inFlight;
  if (doc?.hidden === true || view.navigator?.onLine === false) {
   schedule();
   return Promise.resolve(false);
  }
  clearTimer();
  lastCheck = now();
  const run = (async () => {
   const controller = typeof Abort === 'function' ? new Abort() : null;
   let timeoutId = null;
   if (controller && timeoutMs > 0) {
    timeoutId = unref(view.setTimeout(() => controller.abort(), timeoutMs));
   }
   try {
    const response = await request(endpoint, {
     cache: 'no-store',
     ...(controller ? {signal: controller.signal} : {}),
    });
    if (!response?.ok) return false;
    const data = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
    try { onReachable?.(data); } catch {}
    const version = data[game];
    if (typeof version !== 'string' || !version) return false;
    if (baseline === null) {
     baseline = version;
     return false;
    }
    if (version !== baseline) {
     const from = baseline;
     stop();
     onUpdate?.({game, from, to: version});
     return true;
    }
    return false;
   } catch {
    return false;
   } finally {
    if (timeoutId !== null) view.clearTimeout?.(timeoutId);
    if (inFlight === run) inFlight = null;
    if (!stopped) schedule();
   }
  })();
  inFlight = run;
  return run;
 }

 function onVisibility() {
  if (!stopped && doc?.hidden !== true && now() - lastCheck >= minFocusGapMs) void check();
 }

 function onOnline() {
  if (!stopped && doc?.hidden !== true) void check();
 }

 function onPageHide(event) {
  if (!event?.persisted) stop();
 }

 doc?.addEventListener?.('visibilitychange', onVisibility);
 view.addEventListener?.('online', onOnline);
 view.addEventListener?.('pagehide', onPageHide);
 void check();
 return Object.freeze({stop, check});
}

// Temporary non-interactive floating status notice for pages without createBrowserGameStatus (such as Babyz).
// Uses element style assignments so it complies with style-src 'self'.
const floatingTimers = new WeakMap();
export function showFloatingUpdateNotice(doc, text, {duration = DEFAULT_NOTICE_DURATION_MS} = {}) {
 const view = doc?.defaultView ?? globalThis;
 if (!doc || !doc.body) return Object.freeze({hide() {}});
 let notice = doc.querySelector?.('[data-server-update-notice="true"]') ?? null;
 if (!notice) {
  notice = doc.createElement('p');
  notice.dataset.serverUpdateNotice = 'true';
  notice.setAttribute('role', 'status');
  notice.setAttribute('aria-live', 'polite');
  Object.assign(notice.style, {
   position: 'fixed',
   top: '12px',
   left: '50%',
   transform: 'translateX(-50%)',
   zIndex: '1000',
   margin: '0',
   padding: '10px 16px',
   maxWidth: 'min(90vw, 520px)',
   boxSizing: 'border-box',
   background: '#d4d0c8',
   color: '#000',
   border: '2px outset #fff',
   borderRadius: '0',
   boxShadow: '1px 1px 0 #000',
   font: '15px/20px Tahoma, sans-serif',
   textAlign: 'center',
   overflowWrap: 'anywhere',
   pointerEvents: 'none',
  });
  doc.body.append(notice);
 }
 const previous = floatingTimers.get(notice);
 if (previous !== undefined) view.clearTimeout?.(previous);
 floatingTimers.delete(notice);
 notice.textContent = text;
 notice.hidden = false;
 function hide() {
  const active = floatingTimers.get(notice);
  if (active !== undefined) view.clearTimeout?.(active);
  floatingTimers.delete(notice);
  notice.hidden = true;
 }
 if (duration > 0 && typeof view.setTimeout === 'function') {
  const id = unref(view.setTimeout(hide, duration));
  floatingTimers.set(notice, id);
 }
 return Object.freeze({hide});
}
